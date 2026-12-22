/* Cieloroto: revisión con externos.
   A link like https://app.cielorotocr.com/?x=<clave> opens ONE review for someone outside the studio.
   They only type their name. Everything they see and write goes through the Cieloroto service
   (Cloudflare worker, /ext/<clave>/…), never through the studio's Google Drive. The team's app copies
   their comments into the normal team data (see "revisión con externos" in index.html). */
(function(){
'use strict';
const TOK=(location.search.match(/[?&]x=([A-Za-z0-9]{24,64})(?:&|$)/)||[])[1];
/* same short id for a file on both sides (team uploads, guest downloads) */
const hash=s=>{let a=5381,b=52711;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=(a*33)^c;b=(b*31)^c}return 'h'+(a>>>0).toString(36)+(b>>>0).toString(36)};
self.__crExtAid=id=>/^[A-Za-z0-9_.-]{1,100}$/.test(String(id))?String(id):hash(String(id));
if(!TOK)return;

const BASE='https://cieloroto.stephan-6b9.workers.dev/';
const XU=p=>BASE+'ext/'+TOK+'/'+p;
const X=self.__crExt={tok:TOK,rid:null,me:null,name:'',seq:0,names:{},rn:'',bn:'',state:'loading'};
const DOCS=new Map(),L=new Set(),URLS=new Map(),PEND=new Map();
const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
const parent=p=>p.slice(0,p.lastIndexOf('/'));
const leaf=p=>p.slice(p.lastIndexOf('/')+1);
const slug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,30)||'invitado';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function notify(ps){for(const l of [...L])try{l(ps)}catch(e){console.error(e)}}

/* ---------- full-screen messages in the studio colours (name prompt, link off) ---------- */
const LOGO='<svg viewBox="0 0 40 40" width="56" height="56" aria-hidden="true" style="margin:0 auto 10px;display:block"><circle cx="20" cy="20" r="19" fill="none" stroke="#B5533C" stroke-width="2"/><path d="M20 8c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15z" fill="#B5533C"/></svg>';
function screen(html){let w=document.getElementById('extGate');if(!w){w=document.createElement('div');w.id='extGate';w.style.cssText='position:fixed;inset:0;z-index:99999';w.attachShadow({mode:'open'});(document.body||document.documentElement).append(w)}
  w.shadowRoot.innerHTML=`<style>.g{position:fixed;inset:0;background:#0D1F1C;color:#F2EFE9;display:flex;align-items:center;justify-content:center;font-family:Montserrat,system-ui,sans-serif}.bx{max-width:380px;width:90%;text-align:center}h1{font-size:22px;margin:0 0 6px}p{opacity:.8;font-size:14px;margin:0 0 18px;line-height:1.45}input{all:unset;box-sizing:border-box;display:block;width:100%;padding:13px 14px;border-radius:10px;background:#F2EFE9;color:#0D1F1C;font:500 16px Montserrat,system-ui,sans-serif;text-align:left;margin:0 0 10px}button{all:unset;box-sizing:border-box;display:block;width:100%;padding:13px;border-radius:10px;background:#B5533C;color:#fff;font:600 15px Montserrat,system-ui,sans-serif;cursor:pointer;text-align:center}button[disabled]{opacity:.5;cursor:default}.rv{display:inline-block;background:#F2EFE91a;border-radius:8px;padding:6px 10px;margin:0 0 14px;font-size:13px}small{display:block;margin-top:14px;opacity:.6;font-size:12px}</style><div class="g"><div class="bx">${LOGO}${html}</div></div>`;
  return w}
function gone(){X.state='off';screen(`<h1>Este enlace ya no está activo</h1><p>Pide a Cieloroto un enlace nuevo para revisar el plano.</p>`)}

/* ---------- loading the review and keeping it up to date ---------- */
async function getJ(p){const r=await fetch(XU(p),{cache:'no-store'});if(r.status===410||r.status===404){gone();throw new Error('off')}if(!r.ok)throw new Error('net '+r.status);return r.json()}
function meta(j){if(j.names)X.names=j.names;if(j.rn)X.rn=j.rn;if(j.bn)X.bn=j.bn;if(j.rid)X.rid=j.rid}
async function load(){
  let j;for(let k=0;;k++){try{j=await getJ('s?since=0');break}catch(e){if(X.state==='off')throw e;if(k>4){screen('<h1>Sin conexión</h1><p>No se pudo abrir la revisión. Revisa tu internet y vuelve a cargar la página.</p>');throw e}await new Promise(r=>setTimeout(r,1500*(k+1)))}}
  meta(j);X.seq=j.seq||0;for(const [p,v] of Object.entries(j.docs||{}))DOCS.set(p,v);X.state='ok';
}
const ready=load();
async function poll(){
  if(X.state!=='ok'||document.visibilityState==='hidden')return;
  let j;try{j=await getJ('s?since='+X.seq)}catch(e){return}
  meta(j);if(j.reset){X.seq=0;try{const a=await getJ('s?since=0');DOCS.clear();for(const [p,v] of Object.entries(a.docs||{}))DOCS.set(p,v);X.seq=a.seq||0;notify([...DOCS.keys()])}catch(e){}return}
  const ps=[];for(const c of j.ch||[]){if(PEND.has(c.p))continue;c.d==null?DOCS.delete(c.p):DOCS.set(c.p,c.d);ps.push(c.p)}
  X.seq=j.seq||X.seq;if(ps.length)notify(ps);
}
setInterval(poll,5000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')poll()});

/* ---------- what the guest writes: sent to the service, retried until it arrives ---------- */
let flushing=false,flushT=null;
async function flush(){
  if(flushing||!PEND.size||!X.me)return;flushing=true;clearTimeout(flushT);flushT=null;
  const E=[...PEND.entries()].slice(0,40),ch=E.map(([p,e])=>({p,d:e.d,...(e.k?{k:e.k}:{})}));
  try{const r=await fetch(XU('put'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({by:X.me,ch})});
    if(r.status===410){gone();return}if(!r.ok)throw new Error('put '+r.status);const j=await r.json();
    for(const [p,e] of E)if(PEND.get(p)===e)PEND.delete(p);
    const ok=new Set(j.ok||[]);const bad=ch.filter(c=>!ok.has(c.p)&&/^(marks|items)\//.test(c.p));
    if(bad.length){try{self.toast&&toast('Ese cambio no se puede guardar: solo puedes responder en los comentarios de otros.')}catch(e){}setTimeout(()=>getJ('s?since=0').then(a=>{for(const c of bad){const v=(a.docs||{})[c.p];v==null?DOCS.delete(c.p):DOCS.set(c.p,v)}notify(bad.map(c=>c.p))}).catch(()=>{}),300)}
  }catch(e){flushT=setTimeout(flush,4000)}
  finally{flushing=false;if(PEND.size&&!flushT)flushT=setTimeout(flush,800)}
}
addEventListener('online',flush);
addEventListener('beforeunload',e=>{if(PEND.size){e.preventDefault();e.returnValue=''}});self.__crExtBusy=()=>PEND.size>0;
const SENDS=/^(marks|items)\/[A-Za-z0-9_-]+$|^data\/users\/ext-[a-z0-9-]+\/perfil$/;
async function write(path,data,opts={}){
  const rec=data==null?null:clone(data),old=DOCS.get(path),pd=PEND.get(path);
  // only what this person changed travels, so a reply written by the team at the same time is not lost
  const k=rec&&old&&!(pd&&!pd.k)?[...new Set([...((pd&&pd.k)||[]),...self.__crMerge.diff(old,rec)])]:null;
  rec==null?DOCS.delete(path):DOCS.set(path,rec);notify([path]);
  if(!opts.remote&&SENDS.test(path)){PEND.set(path,{d:rec,k});setTimeout(flush,250)}
}

/* ---------- Firestore-like API, same shape as shim.js ---------- */
function snapColl(coll,wh){const docs=[];for(const [p,v] of DOCS){if(parent(p)!==coll)continue;if(wh.some(([f,,val])=>v[f]!==val))continue;docs.push({id:leaf(p),data:()=>clone(v)})}return {docs,metadata:{fromCache:false},size:docs.length,empty:!docs.length}}
function snapDoc(p){const v=DOCS.get(p);return {id:leaf(p),exists:v!==undefined,data:()=>clone(v),metadata:{fromCache:false}}}
function Query(coll,wh=[]){return {
  where:(f,op,v)=>Query(coll,[...wh,[f,op,v]]),doc:id=>Doc(coll+'/'+id),get:async()=>{await ready;return snapColl(coll,wh)},
  onSnapshot:(cb,err)=>{let live=true;const fire=()=>{if(live)try{cb(snapColl(coll,wh))}catch(e){console.error(e)}};const l=ps=>{if(ps.some(p=>parent(p)===coll))fire()};ready.then(()=>{L.add(l);fire()},err);return ()=>{live=false;L.delete(l)}}}}
function Doc(p){return {id:leaf(p),
  set:async(d,o)=>{await ready;return write(p,o&&o.merge?{...(DOCS.get(p)||{}),...d}:d)},update:async d=>{await ready;return write(p,{...(DOCS.get(p)||{}),...d})},
  delete:async()=>{await ready;return write(p,null)},get:async()=>{await ready;return snapDoc(p)},
  onSnapshot:(cb,err)=>{let live=true;const fire=()=>{if(live)try{cb(snapDoc(p))}catch(e){console.error(e)}};const l=ps=>{if(ps.includes(p))fire()};ready.then(()=>{L.add(l);fire()},err);return ()=>{live=false;L.delete(l)}}}}
const db={collection:n=>Query(n),doc:p=>Doc(p)};

/* files: plans and pictures come from the service; a pasted picture is sent there too */
const CH=1600000;
async function sendBlob(aid,blob){const n=Math.max(1,Math.ceil(blob.size/CH));for(let i=0;i<n;i++){const q=new URLSearchParams({i,n,t:blob.type||'image/png',z:blob.size});
  const r=await fetch(XU('a/'+aid+'?'+q),{method:'POST',body:blob.slice(i*CH,(i+1)*CH)});if(!r.ok)throw new Error('a '+r.status)}}
const assets={upload:async(blob)=>{await ready;if(!/^image\//.test(blob.type||'')||blob.size>6e6){const e=new Error('Solo se pueden adjuntar imágenes (hasta 6 MB).');try{self.toast&&toast(e.message)}catch(x){}throw e}
    const id='off-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);URLS.set(id,URL.createObjectURL(blob));await sendBlob(id,blob);return {id}},
  url:id=>self.__crURL(id)};
self.__crURL=id=>{if(!id)return '';if(URLS.has(id))return URLS.get(id);return XU('a/'+self.__crExtAid(id))};

/* ---------- who the guest is: only a name ---------- */
const LSK='cr-ext-who';
function saved(){try{return JSON.parse(localStorage.getItem(LSK)||'null')}catch(e){return null}}
let pickP=null;
function pickUser(){if(X.me)return Promise.resolve(X.me);return pickP||(pickP=(async()=>{await ready;
  const s=saved();if(s&&s.id&&s.name){X.me=s.id;X.name=s.name;flush();return X.me}
  const by=X.bn?`${esc(X.bn)} te invitó a revisar`:'Te invitaron a revisar';
  const w=screen(`<h1>Hola 👋</h1><p>${by}</p><div class="rv">📐 ${esc(X.rn||'un plano')}</div><p>Escribe tu nombre para entrar. Así el equipo sabe quién comentó.</p><form id="f"><input id="n" autocomplete="name" placeholder="Tu nombre" maxlength="60" required><button id="b" type="submit">Entrar a la revisión</button></form><small>Solo verás este plano. Tus comentarios, respuestas y medidas se comparten con el equipo de Cieloroto.</small>`);
  const sh=w.shadowRoot;setTimeout(()=>{try{sh.getElementById('n').focus()}catch(e){}},50);
  return new Promise(done=>{sh.getElementById('f').addEventListener('submit',async e=>{e.preventDefault();const name=sh.getElementById('n').value.trim().replace(/\s+/g,' ');if(!name)return;
    const id='ext-'+slug(name)+'-'+Math.random().toString(36).slice(2,6);X.me=id;X.name=name;try{localStorage.setItem(LSK,JSON.stringify({id,name}))}catch(err){}
    await write('data/users/'+id+'/perfil',{name});w.remove();done(id)})})})())}
function profiles(ids){const out={};for(const i of ids){const v=DOCS.get('data/users/'+i+'/perfil');const n=(v&&v.name)||X.names[i]||(i===X.me?X.name:'');if(n)out[i]={name:n}}return out}
const user={id:()=>pickUser(),isOwner:async()=>false,canEdit:async()=>false,can:async()=>true,profiles:async ids=>profiles(ids),
  search:async()=>[],switchTo:()=>{try{localStorage.removeItem(LSK)}catch(e){}location.reload()}};
X.rename=()=>user.switchTo();

const downloads={save:async({filename,data})=>{const b=data instanceof Blob?data:new Blob([data]);const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}};
const caps={db,assets,user,downloads};
self.claude={offline:true,ext:true,use:async name=>{await ready;if(caps[name])return caps[name];const e=new Error('not available');e.code='not_granted';throw e}};
self.__crOffline={write,DOCS,ready:()=>ready,who:()=>X.me||'anon',switchUser:user.switchTo};
self.__crTeam=[];
document.documentElement.classList.add('ext');
ready.catch(()=>{});
})();
