/* Cieloroto offline runtime: a local stand-in for window.claude (db, assets, user, downloads)
   backed by IndexedDB. Every write is also queued in an outbox for team sync. */
(function(){
if(self.__crExt)return; // external reviewer link (ext.js): none of this runs
'use strict';
const DBN='cieloroto-offline',VER=1;
let idbP=null;
function idb(){return idbP||(idbP=new Promise((ok,no)=>{const r=indexedDB.open(DBN,VER);r.onupgradeneeded=()=>{const d=r.result;['docs','blobs','outbox','meta'].forEach(s=>{if(!d.objectStoreNames.contains(s))d.createObjectStore(s)})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}))}
async function tx(store,mode,fn){const d=await idb();return new Promise((ok,no)=>{const t=d.transaction(store,mode);const s=t.objectStore(store);let out;Promise.resolve(fn(s)).then(v=>{out=v});t.oncomplete=()=>ok(out);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)})}
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function getAll(store){const d=await idb();return new Promise((ok,no)=>{const t=d.transaction(store);const s=t.objectStore(store);const ks=s.getAllKeys(),vs=s.getAll();t.oncomplete=()=>ok(ks.result.map((k,i)=>[k,vs.result[i]]));t.onerror=()=>no(t.error)})}

/* ---------- in-memory mirror of all docs ---------- */
const DOCS=new Map();          // path "coll/id" or "a/b/c/d" -> data
const L=new Set();             // listeners
let ready=null;
const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
const parent=p=>p.slice(0,p.lastIndexOf('/'));
const leaf=p=>p.slice(p.lastIndexOf('/')+1);
const bc=('BroadcastChannel' in self)?new BroadcastChannel('cieloroto-db'):null;

function notify(paths){for(const l of [...L])try{l(paths)}catch(e){console.error(e)}}
if(bc)bc.onmessage=e=>{const m=e.data||{};if(m.t==='put'){for(const [p,v] of m.ch){v==null?DOCS.delete(p):DOCS.set(p,v)}notify(m.ch.map(x=>x[0]))}};

async function load(){const rows=await getAll('docs');rows.forEach(([k,v])=>DOCS.set(k,v.d));await loadBlobs()}

/* write: local store + outbox + listeners + other windows */
async function write(path,data,opts={}){
  const now=Date.now(),was=DOCS.has(path);
  const before=(!opts.remote&&self.__crHist)?clone(DOCS.get(path)):undefined; // undo.js: state before this change
  const rec=data==null?null:clone(data);
  const d=await idb();
  await new Promise((ok,no)=>{const t=d.transaction(['docs','outbox'],'readwrite');
    if(rec==null)t.objectStore('docs').delete(path);else t.objectStore('docs').put({d:rec,at:now},path);
    if(!opts.remote)t.objectStore('outbox').put({p:path,d:rec,at:now,by:WHO()},path);
    t.oncomplete=ok;t.onerror=()=>no(t.error)});
  rec==null?DOCS.delete(path):DOCS.set(path,rec);
  const ch=[[path,rec]];
  notify([path]);if(bc)bc.postMessage({t:'put',ch});
  if(!opts.remote&&self.__crHist)try{self.__crHist(path,before===undefined?null:before,rec)}catch(e){console.error(e)}
  if(!opts.remote){self.dispatchEvent(new CustomEvent('cr-dirty'));self.dispatchEvent(new CustomEvent('cr-w',{detail:{p:path,k:rec==null?'d':was?'e':'n'}}))}
}

/* ---------- Firestore-like API used by the app ---------- */
function snapColl(coll,wh){const docs=[];for(const [p,v] of DOCS){if(parent(p)!==coll)continue;if(wh.some(([f,,val])=>v[f]!==val))continue;docs.push({id:leaf(p),data:()=>clone(v)})}return {docs,metadata:{fromCache:false},size:docs.length,empty:!docs.length}}
function snapDoc(p){const v=DOCS.get(p);return {id:leaf(p),exists:v!==undefined,data:()=>clone(v),metadata:{fromCache:false}}}
function Query(coll,wh=[]){return {
  where:(f,op,v)=>{if(op!=='==')throw new Error('only == supported offline');return Query(coll,[...wh,[f,op,v]])},
  doc:id=>Doc(coll+'/'+id),
  get:async()=>{await ready;return snapColl(coll,wh)},
  onSnapshot:(cb,err)=>{let live=true;const fire=()=>{if(live)try{cb(snapColl(coll,wh))}catch(e){console.error(e)}};const l=ps=>{if(ps.some(p=>parent(p)===coll))fire()};ready.then(()=>{L.add(l);fire()},err);return ()=>{live=false;L.delete(l)}}
}}
function Doc(p){return {
  id:leaf(p),
  set:async(d,o)=>{await ready;const v=o&&o.merge?{...(DOCS.get(p)||{}),...d}:d;return write(p,v)},
  update:async d=>{await ready;return write(p,{...(DOCS.get(p)||{}),...d})},
  delete:async()=>{await ready;return write(p,null)},
  get:async()=>{await ready;return snapDoc(p)},
  onSnapshot:(cb,err)=>{let live=true;const fire=()=>{if(live)try{cb(snapDoc(p))}catch(e){console.error(e)}};const l=ps=>{if(ps.includes(p))fire()};ready.then(()=>{L.add(l);fire()},err);return ()=>{live=false;L.delete(l)}}
}}
const db={collection:n=>Query(n),doc:p=>Doc(p)};
self.__crDocR=p=>clone(DOCS.get(p));self.__crDocW=(p,d)=>ready.then(()=>write(p,d)); // undo.js reads/restores docs

/* ---------- assets: blobs in IndexedDB, object URLs in memory ---------- */
const URLS=new Map();
async function loadBlobs(){const rows=await getAll('blobs');rows.forEach(([k,v])=>{if(v&&v.b)URLS.set(k,URL.createObjectURL(v.b))})}
const assets={
  upload:async(blob,o={})=>{await ready;const id='off-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
    await tx('blobs','readwrite',s=>s.put({b:blob,type:blob.type,name:o.name||blob.name||'',at:Date.now(),synced:false},id));
    URLS.set(id,URL.createObjectURL(blob));self.dispatchEvent(new CustomEvent('cr-dirty'));return {id}},
  url:id=>URLS.get(id)||''
};
async function putRemoteBlob(id,blob){await tx('blobs','readwrite',s=>s.put({b:blob,type:blob.type,at:Date.now(),synced:true},id));if(!URLS.has(id))URLS.set(id,URL.createObjectURL(blob))}
self.__crTeam=[{id:'stephan',name:'Stephan',role:'admin'},{id:'ricardo',name:'Ricardo',role:'admin'},{id:'mariana',name:'Mariana',role:'rev'}];self.__crBoss='stephan';
self.__crURL=id=>URLS.get(id)||'';

/* ---------- user: chosen on first launch, kept on the device ---------- */
const TEAM=[{id:'stephan',name:'Stephan',role:'admin'},{id:'ricardo',name:'Ricardo',role:'admin'},{id:'mariana',name:'Mariana',role:'rev'}];
const slug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'usuario';
let MEID=null;try{MEID=localStorage.getItem('cr-off-auth')?localStorage.getItem('cr-off-me'):null}catch(e){}
const WHO=()=>MEID||'anon';
let pickP=null;function pickUser(){if(MEID)return Promise.resolve(MEID);return pickP||(pickP=new Promise(done=>{
  const w=document.createElement('div');w.id='offWho';w.style.cssText='position:fixed;inset:0;z-index:99999';const sh=w.attachShadow({mode:'open'});
  sh.innerHTML=`<style>#offWho{position:fixed;inset:0;z-index:99999;background:#0D1F1C;color:#F2EFE9;display:flex;align-items:center;justify-content:center;font-family:Montserrat,system-ui,sans-serif}#offWho .bx{max-width:360px;width:90%;text-align:center}#offWho h1{font-size:22px;margin:0 0 6px}#offWho p{opacity:.75;font-size:14px;margin:0 0 20px}#offWho button{display:block;width:100%;margin:8px 0;padding:14px;border-radius:12px;border:1px solid #F2EFE933;background:#F2EFE910;color:inherit;font:600 16px Montserrat,system-ui,sans-serif;cursor:pointer}#offWho input{width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid #F2EFE955;background:transparent;color:inherit;font:16px Montserrat,system-ui,sans-serif;margin-top:8px}</style>
  <div id="offWho"><div class="bx"><svg viewBox="0 0 40 40" width="56" height="56" aria-hidden="true" style="margin:0 auto 10px;display:block"><circle cx="20" cy="20" r="19" fill="none" stroke="#B5533C" stroke-width="2"/><path d="M20 8c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15z" fill="#B5533C"/></svg>
  <h1>Cieloroto</h1><p>Entra con tu cuenta de Google del estudio (@cielorotocr.com). Así la app sabe quién eres y se conecta sola con Drive, Gmail y Calendar.</p>
  <button id="offG" style="background:#F2EFE9;color:#0D1F1C;border-color:#F2EFE9;display:flex;align-items:center;justify-content:center;gap:10px"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.6 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z"/><path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.9-4.7l-7.8-6A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.4 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>Entrar con Google</button>
  <p id="offMsg" style="min-height:20px;margin:14px 0 0;font-size:13px"></p></div></div>`;
  document.body.append(w);
  const msg=t=>{sh.querySelector('#offMsg').textContent=t};
  const fin=async(id,name,email)=>{try{self.__crDrop&&self.__crDrop()}catch(e){}MEID=id;try{localStorage.setItem('cr-off-me',id);localStorage.setItem('cr-off-auth',email||'')}catch(e){}await ready;const p='data/users/'+id+'/perfil';if(!DOCS.get(p))await write(p,{name});w.remove();pickP=null;done(id)};
  sh.addEventListener('click',async e=>{if(!e.target.closest('#offG'))return;const S=self.__crSync;if(!S||!S.signIn){msg('Google no está configurado en esta app.');return}
    const b=sh.querySelector('#offG');b.disabled=true;msg('Abriendo Google…');
    try{const u=await S.signIn();const em=(u.email||'').toLowerCase();const m=em.match(/^([^@]+)@cielorotocr\.com$/);
      if(!m){S.signOut();msg(em?`${em} no es una cuenta del estudio. Usa tu cuenta @cielorotocr.com.`:'No se pudo leer tu cuenta. Intenta de nuevo.');b.disabled=false;return}
      const id=slug(m[1].split(/[._+]/)[0]);const t=TEAM.find(x=>x.id===id);fin(id,t?t.name:(u.name||m[1]),em)}
    catch(err){msg(/popup_closed|access_denied/.test(String(err&&err.message))?'Se cerró la ventana de Google. Toca de nuevo para entrar.':'No se pudo entrar con Google. Revisa tu conexión e intenta de nuevo.');b.disabled=false}});
}))}
function profiles(ids){const out={};for(const i of ids){const v=DOCS.get('data/users/'+i+'/perfil');const t=TEAM.find(x=>x.id===i);if(v&&v.name||t)out[i]={name:(v&&v.name)||t.name}}return out}
const user={
  id:async()=>pickUser(),
  isOwner:async()=>{const id=await pickUser();return (TEAM.find(t=>t.id===id)||{}).role==='admin'},
  canEdit:async()=>false,
  can:async()=>true,
  profiles:async ids=>profiles(ids),
  search:async q=>{const s=new Set(TEAM.map(t=>t.id));for(const p of DOCS.keys()){const m=p.match(/^data\/users\/([^/]+)\/perfil$/);if(m)s.add(m[1])}const pr=profiles([...s]);q=String(q||'').toLowerCase();return [...s].filter(i=>!q||(pr[i]&&pr[i].name||i).toLowerCase().includes(q)).map(i=>({id:i,name:pr[i]&&pr[i].name||i}))},
  switchTo:id=>{try{localStorage.removeItem('cr-off-me');localStorage.removeItem('cr-off-auth');self.__crSync&&self.__crSync.signOut()}catch(e){}MEID=null;location.reload()}
};

/* ---------- downloads: share sheet on iPad/Android, plain download elsewhere ---------- */
const downloads={save:async({filename,data})=>{
  const blob=data instanceof Blob?data:new Blob([data]);
  const type=/\.pdf$/i.test(filename)?'application/pdf':(blob.type||'application/octet-stream');
  const f=new File([blob],filename,{type});
  if(navigator.canShare&&matchMedia('(pointer:coarse)').matches&&navigator.canShare({files:[f]})){
    try{await navigator.share({files:[f],title:filename});return}catch(e){if(e&&e.name==='AbortError'){const x=new Error('declined');x.code='declined';throw x}}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=filename;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
}};

/* ---------- AI (optional): only when an Anthropic API key is configured ---------- */
/* left out on purpose for now: the app hides every AI button when sample is missing */

ready=load();
const caps={db,assets,user,downloads};
self.claude={offline:true,use:async name=>{await ready;if(caps[name])return caps[name];const e=new Error('not available offline');e.code='not_granted';throw e}};
self.__crOffline={idb,tx,getAll,write,DOCS,putRemoteBlob,ready:()=>ready,who:WHO,switchUser:user.switchTo};
})();
