/* Cieloroto team sync through a folder in the RANCHO CIELO shared drive.
   Each device uploads its own change files and reads everyone else's. Works whenever there is signal. */
(function(){
if(self.__crExt)return; // external reviewer link (ext.js): none of this runs
'use strict';
const CFG={
  clientId:'310535897145-8mmr8gu88rsfo6en4g60pbplrmfekagp.apps.googleusercontent.com',          // OAuth client (Google Cloud, type "Internal")
  driveId:'0AFRaxL6Da6WhUk9PVA',            // RANCHO CIELO shared drive
  folder:'APP CIELOROTO - datos (no tocar)',
  scope:'https://www.googleapis.com/auth/drive'
};
const O=()=>self.__crOffline;
const API='https://www.googleapis.com/drive/v3',UP='https://www.googleapis.com/upload/drive/v3';
let token=null,tokenExp=0,tc=null,busy=false,last=0,err='';
const meta=async(k,v)=>{const {tx}=O();if(v===undefined)return tx('meta','readonly',s=>new Promise(ok=>{const r=s.get(k);r.onsuccess=()=>ok(r.result)}));return tx('meta','readwrite',s=>s.put(v,k))};
const configured=()=>CFG.clientId&&!CFG.clientId.startsWith('%%');

/* ---------- Google sign-in (token only, nothing stored on a server) ---------- */
function gis(){return new Promise((ok,no)=>{if(self.google&&google.accounts&&google.accounts.oauth2)return ok();const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>no(new Error('offline'));document.head.append(s)})}
/* remember the short-lived token on this device, so a reload doesn't ask again; and the account, so Google doesn't show the chooser */
const TK=k=>{try{const j=JSON.parse(localStorage.getItem(k)||'null');return j&&Date.now()<j.e-60000?j:null}catch(e){return null}};
const TKset=(k,t,sec)=>{try{localStorage.setItem(k,JSON.stringify({t,e:Date.now()+sec*1000}))}catch(e){}};
/* iPad/iPhone home-screen apps can't use Google's popup (it gets stuck), so there we sign in by going to Google and coming back */
const IOSPWA=(()=>{try{const st=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);return st&&ios}catch(e){return false}})();
function redirAuth(scope,kind,prompt){const st=Math.random().toString(36).slice(2)+Date.now().toString(36);
  localStorage.setItem('cr-oa',JSON.stringify({st,kind,back:location.hash}));const hint=localStorage.getItem('cr-off-mail');
  const q=new URLSearchParams({client_id:CFG.clientId,redirect_uri:location.origin+location.pathname,response_type:'token',scope,include_granted_scopes:'true',state:st});
  if(hint)q.set('login_hint',hint);if(prompt)q.set('prompt',prompt);location.href='https://accounts.google.com/o/oauth2/v2/auth?'+q;return new Promise(()=>{})}
/* better on iPad: sign in inside Safari (works there), and the Cieloroto service hands the token back to the app */
function relayAuth(scope,kind,prompt){const P=self.__crPush;if(!P||!P.base||!P.key)return redirAuth(scope,kind,prompt);
  const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',r=crypto.getRandomValues(new Uint8Array(32));let st='';for(const x of r)st+=A[x%62];
  const hint=localStorage.getItem('cr-off-mail');const q=new URLSearchParams({client_id:CFG.clientId,redirect_uri:P.base.replace(/\/?$/,'/')+'oauth',response_type:'token',scope,include_granted_scopes:'true',state:st});
  if(hint)q.set('login_hint',hint);if(prompt)q.set('prompt',prompt);
  const gu='https://accounts.google.com/o/oauth2/v2/auth?'+q;
  // x-safari-https:// opens the real Safari app (iOS 17+), where Google sign-in works; the in-app sheet is what hangs
  const iv=(navigator.userAgent.match(/OS (\d+)_/)||[])[1];if(!iv||+iv>=17){location.href='x-safari-'+gu}else{const w=window.open(gu,'_blank');if(!w)return redirAuth(scope,kind,prompt)}
  try{localStorage.setItem('cr-oa-relay',JSON.stringify({st,kind,t0:Date.now()}))}catch(e){}
  try{self.toast&&toast('Se abre Safari para conectar Google. Cuando diga “Listo”, vuelve a esta app.')}catch(e){}
  return relayPoll(st,kind,Date.now())}
function relayPoll(st,kind,t0){const P=self.__crPush;const B=P.base.replace(/\/?$/,'/');
  return new Promise((ok,no)=>{const tick=async()=>{if(Date.now()-t0>600000){localStorage.removeItem('cr-oa-relay');return no(new Error('popup_closed'))}
    try{const res=await fetch(B+'oauth/get?state='+st+'&k='+encodeURIComponent(P.key),{cache:'no-store'});
      if(res.status===200){const j=await res.json();if(j&&j.t){const ex=+j.ex||3600;localStorage.removeItem('cr-oa-relay');
        if(kind==='d'||kind==='all'){token=j.t;tokenExp=Date.now()+ex*1000;TKset('cr-off-tok',j.t,ex);localStorage.setItem('cr-off-google','1');rememberMail(j.t)}
        if(kind==='all'){gtok=j.t;gexp=Date.now()+ex*1000;gsc=j.sc||'';TKset('cr-off-gtok',j.t,ex);try{localStorage.setItem('cr-off-gsc',gsc)}catch(e){}}
        else if(kind!=='d'){gtok=j.t;gexp=Date.now()+ex*1000;gsc=j.sc||'';TKset('cr-off-gtok',j.t,ex);try{localStorage.setItem('cr-off-gsc',gsc)}catch(e){}}
        try{self.toast&&toast('✓ Google conectado')}catch(e){}return ok(j.t)}}}catch(e){}
    setTimeout(tick,document.hidden?3000:1500)};setTimeout(tick,1500)})}
// if iPad reloaded the app while Safari was signing in, pick the connection up when it comes back
setTimeout(()=>{let o=null;try{o=JSON.parse(localStorage.getItem('cr-oa-relay')||'null')}catch(e){}if(!o||!self.__crPush||!self.__crPush.base)return;
  if(Date.now()-o.t0>600000){localStorage.removeItem('cr-oa-relay');return}relayPoll(o.st,o.kind,o.t0).then(()=>{if(o.kind==='d')sync(false)}).catch(()=>{})},1500);
(function(){const h=location.hash;if(!/(^#|&)(access_token|error)=/.test(h))return;const p=new URLSearchParams(h.slice(1));let o=null;try{o=JSON.parse(localStorage.getItem('cr-oa')||'null')}catch(e){}localStorage.removeItem('cr-oa');
  const back=(o&&o.back)||'';history.replaceState(null,'',location.pathname+location.search+back);if(!o||p.get('state')!==o.st)return;
  const t=p.get('access_token'),ex=+p.get('expires_in')||3600;if(!t)return;
  if(o.kind==='d'){TKset('cr-off-tok',t,ex);localStorage.setItem('cr-off-google','1');setTimeout(()=>rememberMail(t),2000)}
  else{TKset('cr-off-gtok',t,ex);try{localStorage.setItem('cr-off-gsc',p.get('scope')||'')}catch(e){}}})();
{const j=TK('cr-off-tok');if(j){token=j.t;tokenExp=j.e}}
const gesture=()=>!navigator.userActivation||navigator.userActivation.isActive;
async function rememberMail(t){if(localStorage.getItem('cr-off-mail'))return;try{const r=await fetch(API+'/about?fields=user(emailAddress)',{headers:{Authorization:'Bearer '+t}});const j=await r.json();if(j.user&&j.user.emailAddress)localStorage.setItem('cr-off-mail',j.user.emailAddress)}catch(e){}}
async function getToken(interactive){
  if(token&&Date.now()<tokenExp-60000)return token;
  {const kt=await keepTok();if(kt)return kt}
  if(!interactive&&!gesture())keepOffer();
  // without a tap, a phone would open Google's account chooser on every reload: wait for the next tap instead
  if(!interactive&&!gesture())throw new Error('needtap');
  if(IOSPWA){const h=localStorage.getItem('cr-off-mail');return relayAuth(CFG.scope,'d',interactive&&!h?'select_account':undefined)}
  await gis();
  const hint=localStorage.getItem('cr-off-mail')||undefined;
  return new Promise((ok,no)=>{
    tc=google.accounts.oauth2.initTokenClient({client_id:CFG.clientId,scope:CFG.scope,hint,login_hint:hint,callback:r=>{if(r.error)return no(new Error(r.error));token=r.access_token;tokenExp=Date.now()+r.expires_in*1000;TKset('cr-off-tok',token,r.expires_in);localStorage.setItem('cr-off-google','1');rememberMail(token);ok(token)},error_callback:e=>no(new Error(e&&e.type||'auth'))});
    tc.requestAccessToken({prompt:interactive&&!hint?'select_account':''});
  });
}
// the next tap anywhere renews the sign-in quietly (same account, no chooser)
addEventListener('pointerup',()=>{if(!IOSPWA&&err==='needtap'&&!busy&&localStorage.getItem('cr-off-google'))sync(false)},true);
async function g(url,opt={}){const t=await getToken(false);const r=await fetch(url,{...opt,headers:{...(opt.headers||{}),Authorization:'Bearer '+t}});if(r.status===401){token=null;localStorage.removeItem('cr-off-tok');throw new Error('auth')}if(!r.ok)throw new Error('drive '+r.status);return r}
const qs=o=>new URLSearchParams({supportsAllDrives:'true',includeItemsFromAllDrives:'true',...o}).toString();
async function list(q,fields='files(id,name,createdTime,size)'){let out=[],pt='';do{const r=await g(`${API}/files?${qs({q,corpora:'drive',driveId:CFG.driveId,pageSize:'1000',fields:'nextPageToken,'+fields,orderBy:'createdTime',...(pt?{pageToken:pt}:{})})}`);const j=await r.json();out=out.concat(j.files||[]);pt=j.nextPageToken||''}while(pt);return out}
async function mkdir(name,parent){const r=await g(`${API}/files?${qs({fields:'id'})}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,mimeType:'application/vnd.google-apps.folder',parents:[parent]})});return (await r.json()).id}
async function folders(){
  let f=await meta('folders');if(f)return f;
  const q=n=>`name='${n.replace(/'/g,"\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  let root=(await list(q(CFG.folder)+` and '${CFG.driveId}' in parents`))[0];const rootId=root?root.id:await mkdir(CFG.folder,CFG.driveId);
  const sub={};for(const n of ['cambios','archivos']){const x=(await list(q(n)+` and '${rootId}' in parents`))[0];sub[n]=x?x.id:await mkdir(n,rootId)}
  f={root:rootId,ch:sub.cambios,bl:sub.archivos};await meta('folders',f);return f;
}
async function upload(name,parent,blob,type){
  const b='crb'+Math.random().toString(36).slice(2);
  const head=`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name,parents:[parent]})}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`;
  const body=new Blob([head,blob,`\r\n--${b}--`]);
  const r=await g(`${UP}/files?${qs({uploadType:'multipart',fields:'id'})}`,{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body});return (await r.json()).id;
}

/* run fn over items, n at a time */
async function pool(items,n,fn){let i=0;const run=async()=>{while(i<items.length){const it=items[i++];await fn(it)}};await Promise.all(Array.from({length:Math.min(n,items.length)},run))}
/* the service's clock: a device with the wrong time would lose or hide changes. off = how far this device is */
let clkAt=0,clkD=0;
async function clock(){const dr=Date.now()-performance.now();if(Math.abs(dr-clkD)>30000)clkAt=0;clkD=dr; // somebody moved the clock: measure again
  if(Date.now()-clkAt<30*60000||!keepBase())return;const a=Date.now();
  try{const c=new AbortController();const t=setTimeout(()=>c.abort(),4000);const r=await fetch(keepBase()+'hora',{cache:'no-store',signal:c.signal});clearTimeout(t);if(!r.ok)return;const j=await r.json(),b=Date.now();
    if(!(+j.t>1.7e12)||b-a>4000)return;const off=Math.round(+j.t-(a+b)/2);clkAt=b;await O().reclock(Math.abs(off)>30000?off:0)}catch(e){}}

/* ---------- push: local outbox -> one change file per batch ---------- */
const REF=/off-[a-z0-9]{10,}/g;
const refs=(v,set)=>{const m=JSON.stringify(v).match(REF);if(m)for(const id of m)set.add(id);return set};
let rescued=false;
async function push(f){
  const {getAll,tx,who,DOCS,BL}=O();
  // files first, so a change never points at a missing photo or PDF. Only files a change points at go up (a drawing autosaves
  // new layer files every few seconds; the old ones are garbage). The first time after opening, every document is checked, so
  // a photo that was left behind on this device goes up too.
  const ob=await getAll('outbox');const ref=new Set();for(const [,v] of ob)refs(v.d,ref);if(!rescued)for(const v of DOCS.values())refs(v,ref);
  const up=[...ref].filter(id=>BL.has(id)&&!BL.get(id).s);
  await pool(up,4,async id=>{const v=await tx('blobs','readonly',s=>new Promise((ok,no)=>{const r=s.get(id);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));if(!v||!v.b)return;
    await upload(id,f.bl,v.b,v.type||'application/octet-stream');const {skip,...w}=v;await tx('blobs','readwrite',s=>s.put({...w,synced:true},id));BL.set(id,{...BL.get(id),s:true})});
  rescued=true;
  if(!ob.length)return 0;
  const ch=ob.map(([,v])=>{const {z,...c}=v;return c});
  const name=`${new Date(O().now()).toISOString().replace(/[:.]/g,'-')}_${who()}_${Math.random().toString(36).slice(2,6)}.json`;
  await upload(name,f.ch,new Blob([JSON.stringify({v:2,by:who(),ch})]),'application/json');
  await tx('outbox','readwrite',s=>{for(const [k,v] of ob){const r=s.get(k);r.onsuccess=()=>{if(r.result&&r.result.at===v.at)s.delete(k)}}});
  await meta('seen:'+name,1);
  return ch.length;
}

/* ---------- pull: combine everyone else's change files with what is here, field by field (merge.js) ---------- */
const WANT=new Set();let wantAll=true,wantAt=0,skipN=0;
async function readCh(fl){ // one change file; a damaged one is skipped so it can't stop everybody
  for(let k=0;k<2;k++){let r;try{r=await g(`${API}/files/${fl.id}?${qs({alt:'media'})}`)}catch(e){if(/drive 404/.test(e.message))return [];throw e}
    const t=await r.text();try{const j=JSON.parse(t);const mx=(Date.parse(fl.createdTime)||Infinity)+30000; // nothing can have been changed after its file was created
      return (Array.isArray(j.ch)?j.ch:[]).filter(c=>c&&typeof c.p==='string'&&/^[^/]+\/.+/.test(c.p)&&+c.at>0&&(c.d==null||typeof c.d==='object')).map(c=>({...c,at:Math.min(+c.at,mx),by:c.by||j.by||''}))}catch(e){}}
  return null}
async function pull(f){
  const {tx,DOCS,BL,putRemoteBlob,applyRemote}=O();
  let since=await meta('pulledUntil');if(!since)since=await fromCopy(f)||'1970-01-01T00:00:00Z';
  const seenK=new Set(await tx('meta','readonly',s=>new Promise(ok=>{const r=s.getAllKeys(IDBKeyRange.bound('seen:','seen:\uffff'));r.onsuccess=()=>ok(r.result)})));
  const files=await list(`'${f.ch}' in parents and trashed=false and createdTime > '${since}'`);
  const nw=files.filter(x=>!seenK.has('seen:'+x.name));let n=0,maxT=since;const lost=[];
  const until=t=>new Date(Date.parse(t)-300000).toISOString();     // 5 min overlap so files created during a slow upload are not skipped (seen: guards repeats)
  for(let i=0;i<nw.length;i+=60){const part=nw.slice(i,i+60),got=new Map();
    await pool(part,6,async fl=>{got.set(fl,await readCh(fl))});
    const L=[];for(const fl of part){const c=got.get(fl);if(c)L.push(...c);else{skipN++;console.warn('archivo dañado, se salta',fl.name)}}
    const r=await applyRemote(L);n+=r.ch.length;lost.push(...r.lost);
    if(!wantAll)for(const p of r.ch){const v=DOCS.get(p);if(v)for(const id of refs(v,new Set()))if(!BL.has(id))WANT.add(id),wantAt=0}
    await tx('meta','readwrite',s=>{for(const fl of part)s.put(got.get(fl)?1:'roto','seen:'+fl.name)});
    const t=part[part.length-1].createdTime;if(t>maxT){maxT=t;if(nw.length>60)await meta('pulledUntil',until(t))}}
  for(const fl of files)if(fl.createdTime>maxT)maxT=fl.createdTime;
  if(maxT>since)await meta('pulledUntil',until(maxT));
  const old=[...seenK].filter(k=>k.slice(5,15)<new Date(Date.parse(maxT)-3*864e5).toISOString().slice(0,10));if(old.length&&maxT>'2000')await tx('meta','readwrite',s=>{old.slice(0,2000).forEach(k=>s.delete(k))});
  if(lost.length)clash(lost);
  // download photos and PDFs other people added
  if(wantAll){for(const v of DOCS.values())for(const id of refs(v,new Set()))if(!BL.has(id))WANT.add(id);wantAll=false}
  for(const id of [...WANT])if(BL.has(id))WANT.delete(id);
  // ask Drive only for the files we miss (by name, 25 per query) instead of listing the whole folder, then download 4 at a time. The ones that are not there yet are asked for again every 10 min
  if(WANT.size&&Date.now()-wantAt>600000){wantAt=Date.now();const W=[...WANT],rem=[];for(let i=0;i<W.length;i+=25){const part=W.slice(i,i+25);rem.push(...await list(`'${f.bl}' in parents and trashed=false and (${part.map(n=>`name='${n}'`).join(' or ')})`,'files(id,name)'))}
    let got=0;await pool(rem.filter(r=>WANT.has(r.name)),4,async r=>{if(!WANT.delete(r.name))return;try{const b=await (await g(`${API}/files/${r.id}?${qs({alt:'media'})}`)).blob();await putRemoteBlob(r.name,b)}catch(e){WANT.add(r.name);if(/drive 404/.test(e.message))return;throw e}if(++got%8===0)dispatchEvent(new HashChangeEvent('hashchange'))});if(got)dispatchEvent(new HashChangeEvent('hashchange'))}
  return n;
}
/* two people changed the same thing at almost the same time: the later one stays, and the other person is told what theirs was */
const FL={title:'el título',name:'el nombre',text:'el texto',notes:'las notas',due:'la fecha',day:'la fecha',time:'la hora',to:'el responsable',done:'si está hecha',prio:'la prioridad',status:'el estado',project:'el proyecto',loc:'el lugar'};
async function clash(L){const out=[];for(const x of L){const d=x.d||{},w=(self.__crTeam||[]).find(t=>t.id===x.by);
    for(const y of x.L){const k=__crMerge.field(y.p);if(!FL[k])continue;out.push({at:Date.now(),by:w?w.name:x.by,q:String(d.title||d.name||d.text||'').slice(0,60),k:FL[k],v:typeof y.v==='string'?y.v.slice(0,300):y.v===true?'sí':y.v===false?'no':''})}}
  if(!out.length)return;const old=(await meta('choques'))||[];await meta('choques',[...out,...old].slice(0,30));
  const o=out[0];try{self.toast&&toast(`${o.by} y tú cambiaron ${o.k}${o.q?' de «'+o.q+'»':''} casi a la vez. Quedó lo de ${o.by}. Lo tuyo está en la nube › Cambios que chocaron.`)}catch(e){}}

/* ---------- full copy: a new device starts from the latest copy instead of replaying every change since day one.
   Any device that is up to date makes one (once a day at most, when there are enough new changes). The change files stay. ---------- */
const gz=async(b,un)=>new Response(b.stream().pipeThrough(un?new DecompressionStream('gzip'):new CompressionStream('gzip'))).blob();
async function copyDir(f,mk){let id=await meta('copias');if(id)return id;const x=(await list(`name='copias' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${f.root}' in parents`))[0];
  id=x?x.id:mk?await mkdir('copias',f.root):null;if(id)await meta('copias',id);return id}
const copies=async id=>(await list(`'${id}' in parents and trashed=false`)).filter(x=>/^copia_.*\.json\.gz$/.test(x.name)).sort((a,b)=>a.createdTime<b.createdTime?1:-1);
async function fromCopy(f){if(!('DecompressionStream' in self))return '';
  try{const id=await copyDir(f);if(!id)return '';for(const c of (await copies(id)).slice(0,2)){try{
      const j=JSON.parse(await (await gz(await (await g(`${API}/files/${c.id}?${qs({alt:'media'})}`)).blob(),true)).text());if(j.v!==1||!j.until||!Array.isArray(j.rows))continue;
      const {tx,DOCS,applyRemote}=O();const mine=new Set(await tx('docs','readonly',s=>new Promise(ok=>{const r=s.getAllKeys();r.onsuccess=()=>ok(r.result)})));
      const put=j.rows.filter(([p,r])=>typeof p==='string'&&r&&!mine.has(p)),mix=j.rows.filter(([p,r])=>r&&mine.has(p));
      await tx('docs','readwrite',s=>{for(const [p,r] of put)s.put(r,p)});for(const [p,r] of put)if(r.d!=null)DOCS.set(p,r.d);
      await applyRemote(mix.map(([p,r])=>({p,d:r.d??null,at:r.at,by:r.ab||''})));O().told(put.map(x=>x[0]));wantAll=true;
      await meta('pulledUntil',j.until);return j.until}catch(e){if(/auth|needtap|Failed to fetch/.test(e.message))throw e;console.warn('copia',e)}}}
  catch(e){if(/auth|needtap|Failed to fetch/.test(e.message))throw e;console.warn('copia',e)}return ''}
async function makeCopy(f){if(!('CompressionStream' in self))return;const last=(await meta('copiaChk'))||0;if(Date.now()-last<6*36e5)return;
  const {getAll,tx}=O();if((await getAll('outbox')).length)return;const until=await meta('pulledUntil');if(!until)return;await meta('copiaChk',Date.now());
  const id=await copyDir(f,true),C=await copies(id);
  const c0=C[0]?C[0].createdTime:'1970-01-01T00:00:00Z';if(Date.now()-Date.parse(c0)<20*36e5||(await list(`'${f.ch}' in parents and trashed=false and createdTime > '${c0}'`,'files(id)')).length<(self.__crCopiaMin||60))return;
  const lim=Date.now()-60*864e5;const rows=(await getAll('docs')).filter(([,r])=>r&&(r.d!=null||r.at>lim));
  await upload(`copia_${new Date().toISOString().replace(/[:.]/g,'-')}_${O().who()}.json.gz`,id,await gz(new Blob([JSON.stringify({v:1,until,rows})])),'application/gzip');
  for(const c of C.slice(6))try{await g(`${API}/files/${c.id}?${qs({})}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:'{"trashed":true}'})}catch(e){break}}

/* ---------- once a day: photos and drawing layers nothing points at for 5 days leave this device ---------- */
async function tidy(){const last=(await meta('tidyAt'))||0;if(Date.now()-last<864e5)return;const {DOCS,BL,getAll,dropBlobs}=O();
  const ref=new Set();for(const v of DOCS.values())refs(v,ref);for(const [,v] of await getAll('outbox'))refs(v.d,ref);
  for(let i=0;i<localStorage.length;i++){const m=(localStorage.getItem(localStorage.key(i))||'').match(REF);if(m)m.forEach(x=>ref.add(x))}
  const old=(await meta('sinuso'))||{},now=Date.now(),nx={},gone=[];for(const id of BL.keys()){if(ref.has(id))continue;const t=old[id]||now;if(now-t>5*864e5)gone.push(id);else nx[id]=t}
  await dropBlobs(gone);await meta('sinuso',nx);await meta('tidyAt',now)}

/* ---------- private resources (example sheets, licensed font) from the shared drive, cached for offline ---------- */
const RES={'ours.pdf':'demo/','sj.pdf':'demo/','onp.pdf':'demo/','sjorig.pdf':'demo/','hamburg-hand-bold.otf':'fonts/'};
async function resources(f){
  if(localStorage.getItem('cr-off-demo'))return;
  const q=`name='recursos' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${f.root}' in parents`;
  const d=(await list(q))[0];if(!d)return;
  const fs=await list(`'${d.id}' in parents and trashed=false`,'files(id,name)');
  const c=await caches.open('cr-runtime');let got=0;
  for(const x of fs){if(!RES[x.name])continue;const b=await (await g(`${API}/files/${x.id}?${qs({alt:'media'})}`)).blob();
    const type=x.name.endsWith('.pdf')?'application/pdf':'font/otf';
    await c.put(new URL(RES[x.name]+x.name,location.href).href,new Response(b,{headers:{'Content-Type':type}}));got++}
  if(got>=Object.keys(RES).length){localStorage.setItem('cr-off-demo','1');self.__crNoDemo=false;try{self.toast&&toast('Láminas de ejemplo listas. Abre el tutorial de nuevo para verlo completo.')}catch(e){}}
}
async function checkRes(){if(!localStorage.getItem('cr-off-demo'))return;try{const c=await caches.open('cr-runtime');if(!(await c.match(new URL('demo/ours.pdf',location.href).href))){localStorage.removeItem('cr-off-demo');self.__crNoDemo=true}}catch(e){}}
checkRes();

async function sync(interactive){
  if(!configured()){err='nocfg';paint();return}
  if(busy)return;if(!navigator.onLine){paint();return}
  busy=true;err='';paint();
  try{if(interactive)await getToken(true);const f=await folders();
    const go=async()=>{await clock();await push(f);await pull(f);pase();try{await resources(f)}catch(e){console.warn('recursos',e)}
      try{await makeCopy(f);if(!pend)await tidy()}catch(e){console.warn('copia',e)}};
    // two open windows of the app never upload the same changes at the same time
    if(navigator.locks)await navigator.locks.request('cr-sync',{ifAvailable:true},l=>l?go():null);else await go();last=Date.now()}
  catch(e){err=String(e&&e.message||e);if(/auth|popup|access_denied/.test(err))token=null}
  busy=false;paint();
}

/* ---------- little status pill ---------- */
let host=null,root=null,pill=null,pend=0,STATUS='';
const CSS=`:host{all:initial}
.pill{all:unset;box-sizing:border-box;display:grid;place-items:center;width:42px;height:42px;border-radius:50%;border:1px solid #0D1F1C22;background:#F2EFE9;color:#0D1F1C;box-shadow:0 2px 10px #0002;cursor:pointer;position:relative}
.pill svg{width:24px;height:24px;display:block}.pill .bd{position:absolute;right:3px;bottom:4px;width:16px;height:16px;border-radius:50%;display:grid;place-items:center;color:#fff;font:700 10px/1 system-ui,sans-serif;border:2px solid #F2EFE9}
.ok .bd{background:#2E7D4F}.bad .bd{background:#C0392B}.busy .bd{background:#0D1F1C;border-top-color:#B5533C;animation:sp 1s linear infinite}@keyframes sp{to{transform:rotate(360deg)}}
.menu .st{margin:8px 10px 4px;color:#0D1F1C;font-weight:700;font-size:13px}
.svc{display:flex;align-items:center;gap:10px;padding:8px 10px}.svc div{flex:1;display:grid}.svc b{font-size:14px}.svc small{font-size:11px;color:#666}.ck{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;color:#fff;font:700 11px system-ui}.ck.y{background:#2E7D4F}.ck.n{background:#C0392B}.menu .mini{all:unset;cursor:pointer;font:600 11px Montserrat,system-ui,sans-serif;padding:4px 8px;border-radius:6px;background:#0D1F1C;color:#fff;width:auto;display:inline-block}.menu hr{border:0;border-top:1px solid #0001;margin:4px 6px}
.menu{position:absolute;left:0;bottom:44px;background:#fff;color:#0D1F1C;border-radius:12px;box-shadow:0 6px 24px #0003;padding:6px;font:13px Montserrat,system-ui,sans-serif;min-width:240px}
.menu button{all:unset;box-sizing:border-box;display:block;width:100%;padding:10px;border-radius:8px;cursor:pointer;color:#0D1F1C;font:500 14px Montserrat,system-ui,sans-serif}
.menu button:hover{background:#0D1F1C12}
.menu p{margin:6px 10px;color:#555;font-size:12px}`;
async function count(){try{pend=await O().tx('outbox','readonly',s=>new Promise(ok=>{const r=s.count();r.onsuccess=()=>ok(r.result)}))}catch(e){}}
async function paint(){
  if(!host){host=document.createElement('div');host.id='syncPill';
    const st=document.createElement('style');st.textContent='#syncPill{position:fixed;left:12px;bottom:12px;z-index:9000}body:has(#qbar:not([hidden])) #syncPill{bottom:80px}';document.head.append(st);
    root=host.attachShadow({mode:'open'});root.innerHTML=`<style>${CSS}</style><button class="pill" type="button"></button>`;pill=root.querySelector('.pill');
    document.body.append(host);pill.onclick=menu;
    // tap or click anywhere else closes the cloud menu
    const shut=e=>{const m=root.querySelector('.menu');if(m&&!(e.composedPath&&e.composedPath().includes(host)))m.remove()};
    document.addEventListener('pointerdown',shut,true);document.addEventListener('keydown',e=>{if(e.key==='Escape'){const m=root.querySelector('.menu');if(m)m.remove()}})}
  await count();
  const on=navigator.onLine;
  let t,w=false;
  if(busy)t='⟳ Sincronizando…';
  else if(!configured())t=pend?`● ${pend} cambios guardados en este aparato`:'● Guardado en este aparato';
  else if(!on)t=pend?`✈︎ Sin señal · ${pend} por subir`:'✈︎ Sin señal · todo guardado';
  else if(err==='needtap'&&IOSPWA)t='☁︎ Toca la nube › Sincronizar ahora para renovar Google',w=!!pend;
  else if(err==='needtap')t=pend?'☁︎ Toca la pantalla para subir tus cambios':'☁︎ Al día · se renueva al tocar la pantalla';
  else if(err)t=/auth|popup|access_denied/.test(err)?'☁︎ Entrar con Google para sincronizar':'⚠︎ No se pudo sincronizar',w=true;
  else if(!localStorage.getItem('cr-off-google'))t='☁︎ Conectar con el equipo',w=true;
  else t=pend?`⟳ ${pend} por subir`:'☁︎ Al día con el equipo';
  const k=busy||(pend&&on&&configured()&&!err&&localStorage.getItem('cr-off-google'))?'busy':(w||!on)?'bad':'ok';STATUS=t;
  pill.className='pill '+k;pill.title=t;pill.setAttribute('aria-label',t);
  pill.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 19a5 5 0 0 1-.9-9.9A6.5 6.5 0 0 1 18.6 9 4.6 4.6 0 0 1 18 19z"/></svg><span class="bd">${k==='ok'?'✓':k==='bad'?'✕':''}</span>`;
  const m=root.querySelector('.menu .st');if(m)m.textContent=t;
}
function menu(){
  let m=root.querySelector('.menu');if(m){m.remove();return}
  m=document.createElement('div');m.className='menu';
  const who=O().who();
  const gOk=configured()&&!!localStorage.getItem('cr-off-google')&&!err&&navigator.onLine,dOk=!!(self.__crDbx&&__crDbx.ok());
  const row=(ic,name,ok,sub,act)=>`<div class="svc">${ic}<div><b>${name}</b><small>${sub}</small></div><span class="ck ${ok?'y':'n'}">${ok?'✓':'✕'}</span>${act&&!ok?`<button class="mini" data-a="${act}">Conectar</button>`:''}</div>`;
  m.innerHTML=`<div class="st">${STATUS}</div>
  ${row('<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#0F9D58" d="M8 3h8l7 12h-8z"/><path fill="#FBBC04" d="M8 3 1 15l4 7 7-12z"/><path fill="#4285F4" d="M5 22h15l3-7H9z"/></svg>','Google Drive',gOk,gOk?(pend?pend+' cambios por subir':'Al día con el equipo'):!configured()?'No activado':!navigator.onLine?'Sin señal':err?'No se pudo sincronizar':'Sin conectar','g')}
  ${self.__crDbx?row('<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#0061FF" d="M6 2 0 6l6 4 6-4zm12 0-6 4 6 4 6-4zM0 14l6 4 6-4-6-4zm18-4-6 4 6 4 6-4zM6 19.5l6 4 6-4-6-4z"/></svg>','Dropbox',dOk,dOk?'Conectado (solo lectura)':'Sin conectar','dbx'):''}
  <hr>${configured()?`<button data-a="sync">☁︎ Sincronizar ahora</button>`:''}
  ${configured()&&keepBase()?(keepState()==='on'?`<button data-a="keepoff">🔓 Ya no mantener la sesión de Google</button>`:`<button data-a="keep">🔒 Mantener la sesión de Google iniciada</button>`):''}
  <button data-a="user">👤 Cerrar sesión (${(localStorage.getItem('cr-off-auth')||who).replace(/[<>&]/g,'')})</button>
  <button data-a="cl" hidden>⚖ Cambios que chocaron</button>
  <p>${skipN?`Se saltó ${skipN===1?'un archivo dañado':skipN+' archivos dañados'}; lo demás está al día.<br>`:''}${last?'Última sincronización: '+new Date(last).toLocaleTimeString('es-CR',{hour:'numeric',minute:'2-digit'}):''}${err&&err!=='nocfg'?'<br>Error: '+err.replace(/[<>&]/g,''):''}</p>`;
  root.append(m);meta('choques').then(L=>{const b=m.querySelector('[data-a=cl]');if(b&&L&&L.length)b.hidden=false});
  m.onclick=e=>{const a=e.target.closest('[data-a]');if(!a)return;if(a.dataset.a==='cl'){clashes(m);return}m.remove();if(a.dataset.a==='sync'||a.dataset.a==='g')sync(true);if(a.dataset.a==='user')O().switchUser();if(a.dataset.a==='dbx')self.__crDbx.connect();if(a.dataset.a==='keep')keepStart();if(a.dataset.a==='keepoff')keepStop().then(paint)};
}

async function clashes(m){const L=(await meta('choques'))||[];const x=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  m.innerHTML=`<div class="st">Cambios que chocaron</div><p>Dos personas cambiaron lo mismo casi a la vez y quedó lo más reciente. Aquí está lo que tú habías puesto.</p><div style="max-height:44vh;overflow:auto">${L.map(o=>`<p><b>${x(o.q||'Sin título')}</b><br>${x(o.by)} cambió ${x(o.k)}${o.v?`. Lo tuyo: “${x(o.v)}”`:''}<br><small>${new Date(o.at).toLocaleString('es-CR',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}</small></p>`).join('')}</div>`}

addEventListener('cr-dirty',()=>{paint();clearTimeout(self.__crSyncT);self.__crSyncT=setTimeout(()=>{if(localStorage.getItem('cr-off-google'))sync(false)},4000)});
addEventListener('online',()=>{paint();if(localStorage.getItem('cr-off-google'))sync(false)});
addEventListener('offline',paint);
addEventListener('load',()=>{paint();if(localStorage.getItem('cr-off-google'))setTimeout(()=>sync(false),1500);setInterval(()=>{if(localStorage.getItem('cr-off-google')&&document.visibilityState==='visible')sync(false)},120000)});
/* Drive browsing for the project menu */
const FIELDS='files(id,name,mimeType,modifiedTime,size,webViewLink)';
const mapF=f=>({id:f.id,name:f.name,folder:f.mimeType==='application/vnd.google-apps.folder',mod:f.modifiedTime||'',size:+f.size||0,view:f.webViewLink||''});
const drv={
  children:async(id,fo)=>{if(!navigator.onLine)throw new Error('offline');await getToken(false);markG();return (await list(`'${id}' in parents and trashed=false${fo?" and mimeType='application/vnd.google-apps.folder'":''}`,FIELDS)).map(mapF)},
  recent:async id=>{if(!navigator.onLine)throw new Error('offline');await getToken(false);markG();const out=[];let lvl=[id];for(let d=0;d<5&&lvl.length;d++){const nx=[];for(const p of lvl){for(const f of (await list(`'${p}' in parents and trashed=false`,FIELDS)).map(mapF)){if(f.folder)nx.push(f.id);else if(/\.(pdf|png|jpe?g)$/i.test(f.name))out.push(f)}}lvl=nx.slice(0,60)}return out.sort((a,b)=>String(b.mod).localeCompare(String(a.mod))).slice(0,80)},
  bytes:async id=>new Uint8Array(await (await g(`${API}/files/${id}?${qs({alt:'media'})}`)).arrayBuffer()),
  put:(file,onp)=>putFile(file,onp),
  tok:()=>getToken(true),
  putTo:(file,parent,onp)=>putFile(file,onp,parent),
  mkdir:async(name,parent)=>{await getToken(true);return mkdir(name,parent)}
};
/* upload a dropped plan to the app folder › "para revisión" (resumable, with progress), so the reviewer opens it from Drive */
async function revFolder(){const f=await folders();let id=await meta('revFolder');if(id)return id;
  const x=(await list(`name='para revisión' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${f.root}' in parents`))[0];id=x?x.id:await mkdir('para revisión',f.root);await meta('revFolder',id);return id}
async function putFile(file,onp,par){if(!navigator.onLine)throw new Error('offline');await getToken(true);markG();const parent=par||await revFolder();
  const type=file.type||'application/octet-stream';
  const r=await g(`${UP}/files?${qs({uploadType:'resumable',fields:'id,webViewLink'})}`,{method:'POST',headers:{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':type,'X-Upload-Content-Length':String(file.size)},body:JSON.stringify({name:file.name,parents:[parent]})});
  const loc=r.headers.get('Location');
  if(!loc){const b='crb'+Math.random().toString(36).slice(2);const body=new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name:file.name,parents:[parent]})}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`,file,`\r\n--${b}--`]);
    const j=await (await g(`${UP}/files?${qs({uploadType:'multipart',fields:'id,webViewLink'})}`,{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body})).json();onp&&onp(1);return {id:j.id,view:j.webViewLink||''}}
  return new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('PUT',loc);x.setRequestHeader('Content-Type',type);
    x.upload.onprogress=e=>{if(e.lengthComputable&&onp)onp(e.loaded/e.total)};
    x.onload=()=>{if(x.status>=200&&x.status<300){let j={};try{j=JSON.parse(x.responseText)}catch(e){}ok({id:j.id,view:j.webViewLink||''})}else no(new Error('drive '+x.status))};
    x.onerror=()=>no(new Error('offline'));x.send(file)})}
function markG(){if(!localStorage.getItem('cr-off-google')){localStorage.setItem('cr-off-google','1');paint()}}
/* Gmail for Gotero (search an email to link it to a task, send to TickTick). Asked only when used. */
const SC={read:'https://www.googleapis.com/auth/gmail.readonly',send:'https://www.googleapis.com/auth/gmail.send',cal:'https://www.googleapis.com/auth/calendar.readonly',calw:'https://www.googleapis.com/auth/calendar.events',compose:'https://www.googleapis.com/auth/gmail.compose',modify:'https://www.googleapis.com/auth/gmail.modify',contacts:'https://www.googleapis.com/auth/contacts.readonly https://www.googleapis.com/auth/contacts.other.readonly'};
// one token that grows: each feature asks only for its own permission, the first time it's used
let gtok=null,gexp=0,gsc='';{const j=TK('cr-off-gtok');if(j){gtok=j.t;gexp=j.e;gsc=localStorage.getItem('cr-off-gsc')||''}}
const gHas=k=>!!gtok&&Date.now()<gexp-60000&&(SC[k].split(' ').every(x=>gsc.split(' ').includes(x))||(/^(read|send|compose)$/.test(k)&&gsc.split(' ').includes(SC.modify)));
async function gToken(k){if(gHas(k))return gtok;if(await keepTok()&&gHas(k))return gtok;if(!configured())throw Object.assign(new Error('nocfg'),{code:'gmail_off'});if(IOSPWA)return relayAuth(SC[k],'g');await gis();
  const hint=localStorage.getItem('cr-off-mail')||undefined;
  return new Promise((ok,no)=>{const c=google.accounts.oauth2.initTokenClient({client_id:CFG.clientId,scope:SC[k],include_granted_scopes:true,hint,login_hint:hint,
    callback:r=>{if(r.error)return no(Object.assign(new Error(r.error),{code:'gmail_scope'}));gtok=r.access_token;gexp=Date.now()+r.expires_in*1000;gsc=r.scope||'';TKset('cr-off-gtok',gtok,r.expires_in);try{localStorage.setItem('cr-off-gsc',gsc)}catch(e){}
      if(!google.accounts.oauth2.hasGrantedAllScopes(r,...SC[k].split(' ')))return no(Object.assign(new Error('scope'),{code:'gmail_scope'}));ok(gtok)},
    error_callback:e=>no(Object.assign(new Error(e&&e.type||'auth'),{code:'gmail_scope'}))});c.requestAccessToken({prompt:''})})}
const LINK_RE=/https?:\/\/(?:www\.)?(?:dropbox\.com\/(?:s|sh|scl\/fi|scl\/fo)\/|drive\.google\.com\/(?:file\/d|drive\/(?:u\/\d+\/)?folders|open\?id)|docs\.google\.com\/[a-z]+\/d\/|we\.tl\/|wetransfer\.com\/downloads\/)[^\s<>"')\]]+/gi;
function gDec(d){try{const s2=atob(String(d||'').replace(/-/g,'+').replace(/_/g,'/'));return decodeURIComponent(escape(s2))}catch(e){return ''}}
function mailLinks(p){let all='';const walk=pt=>{if(!pt)return;if(/^text\/(plain|html)$/.test(pt.mimeType||'')&&pt.body&&pt.body.data)all+='\n'+gDec(pt.body.data).replace(/&amp;/g,'&');(pt.parts||[]).forEach(walk)};walk(p);
  const seen=new Set(),out=[];for(const m of all.match(LINK_RE)||[]){const url=m.replace(/[.,;]+$/,'');const key=url.replace(/[?#].*$/,'');if(seen.has(key))continue;seen.add(key);
    let name='';try{name=decodeURIComponent((url.match(/\/(?:s|scl\/fi\/[^/]+)\/([^/?#]+\.[a-z0-9]{2,4})(?:[?#]|$)/i)||[])[1]||'')}catch(e){}
    out.push({url:url.slice(0,600),kind:/dropbox/.test(url)?'dbx':/we\.tl|wetransfer/.test(url)?'wt':'g',folder:/\/scl\/fo\/|\/sh\/|folders/.test(url),name:name.slice(0,160)});if(out.length>=6)break}return out}
function mailBody(p,lim){let txt='',html='';const walk=pt=>{if(!pt)return;if(pt.mimeType==='text/plain'&&pt.body&&pt.body.data&&!txt)txt=gDec(pt.body.data);else if(pt.mimeType==='text/html'&&pt.body&&pt.body.data&&!html)html=gDec(pt.body.data);(pt.parts||[]).forEach(walk)};walk(p);
  if(!txt&&html)txt=html.replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<br\s*\/?>|<\/p>|<\/div>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
  return txt.replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim().slice(0,lim||12000)}
async function gm(path,opt={},k='read'){const t=await gToken(k);const r=await fetch(/^https:/.test(path)?path:'https://gmail.googleapis.com/gmail/v1/users/me/'+path,{...opt,headers:{...(opt.headers||{}),Authorization:'Bearer '+t}});
  if(r.status===401){gtok=null;localStorage.removeItem('cr-off-gtok');throw Object.assign(new Error('auth'),{code:'gmail_scope'})}
  if(r.status===403&&!/accessNotConfigured|has not been used|SERVICE_DISABLED/.test(await r.clone().text().catch(()=>''))){gsc=gsc.split(' ').filter(x=>!SC[k].split(' ').includes(x)).join(' ');throw Object.assign(new Error('scope'),{code:'gmail_scope'})}
  if(!r.ok){const tx=await r.text().catch(()=>'');throw Object.assign(new Error('gmail '+r.status),{code:/accessNotConfigured|has not been used|SERVICE_DISABLED/.test(tx)?'gmail_off':'gmail_err'})}return r.json()}
const hdr=(m,n)=>((m.payload&&m.payload.headers)||[]).find(h=>h.name.toLowerCase()===n.toLowerCase())?.value||'';
const b64u=s=>btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
// one Google consent for everything (Drive + Gmail read/send + Calendar): used to sign in and by Settings › Permisos
const ALLSC=()=>[CFG.scope,SC.read,SC.send,SC.cal,SC.calw].join(' ');
function storeAll(t,ex,sc){setTimeout(()=>pase(),0);token=t;tokenExp=Date.now()+ex*1000;TKset('cr-off-tok',t,ex);localStorage.setItem('cr-off-google','1');
  gtok=t;gexp=tokenExp;gsc=sc||'';TKset('cr-off-gtok',t,ex);try{localStorage.setItem('cr-off-gsc',gsc)}catch(e){}}
async function grantAll(hint){if(!configured())throw new Error('nocfg');
  if(IOSPWA){if(hint)localStorage.setItem('cr-off-mail',hint);return relayAuth(ALLSC(),'all',hint?undefined:'select_account')}
  await gis();
  return new Promise((ok,no)=>{const c=google.accounts.oauth2.initTokenClient({client_id:CFG.clientId,scope:ALLSC(),include_granted_scopes:true,hint,login_hint:hint,
    callback:r=>{if(r.error)return no(new Error(r.error));storeAll(r.access_token,r.expires_in,r.scope||'');ok(r.access_token)},
    error_callback:e=>no(new Error(e&&e.type||'auth'))});c.requestAccessToken({prompt:hint?'':'select_account'})})}
/* ---------- the team pass: proves to the Cieloroto service who this device belongs to. The service checks the Google sign-in once
   and signs a pass for 7 days; it is renewed by itself. push.js sends it with every request. ---------- */
const paseJ=()=>{try{return JSON.parse(localStorage.getItem('cr-pase')||'null')}catch(e){return null}};
let paseP=null,paseF=0;
function pase(force){const j=paseJ();if(j&&j.u===O().who()&&j.e-Date.now()>5*864e5&&!force)return Promise.resolve(true);
  const ok=!!(j&&j.u===O().who()&&j.e>Date.now()+60000);
  const t=token&&Date.now()<tokenExp-30000?token:gtok&&Date.now()<gexp-30000?gtok:null;if(!t||!keepBase()||!navigator.onLine||(!force&&Date.now()-paseF<60000))return Promise.resolve(ok);
  if(paseP)return paseP;
  return paseP=(async()=>{try{const r=await fetch(keepBase()+'pase',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({gt:t})});const k=await r.json().catch(()=>({}));
      if(k.p){localStorage.setItem('cr-pase',JSON.stringify({p:k.p,e:k.e,u:k.u}));return k.u===O().who()}paseF=Date.now();return ok}
    catch(e){paseF=Date.now();return ok}finally{paseP=null}})()}
/*KEEP*/
/* ---------- "Mantener la sesión iniciada": one Google sign-in on the service (refresh token kept there, sealed); after that this device gets
   fresh tokens for Drive, Gmail and Calendar with no tap and no popup. localStorage cr-keep: '1' on, 'p<time>' waiting for the Google page. ---------- */
const KEEP={p:null,last:0,fail:0};
const keepDs=()=>{let d=localStorage.getItem('cr-keep-ds');if(!d){const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';d='';for(const x of crypto.getRandomValues(new Uint8Array(32)))d+=A[x%62];localStorage.setItem('cr-keep-ds',d)}return d};
const keepState=()=>{const v=localStorage.getItem('cr-keep')||'';return v==='1'?'on':v[0]==='p'&&Date.now()-(+v.slice(1)||0)<15*60000?'wait':''};
const keepBase=()=>self.__crPush&&__crPush.base?__crPush.base.replace(/\/?$/,'/'):'';
function keepTok(){if(!keepState()||!keepBase()||!navigator.onLine)return Promise.resolve(null);if(KEEP.p)return KEEP.p;
  if(Date.now()-KEEP.fail<20000)return Promise.resolve(null);
  KEEP.p=(async()=>{try{const r=await fetch(keepBase()+'gauth/tok',{method:'POST',headers:{'Content-Type':'application/json','X-CR-Key':__crPush.key},body:JSON.stringify({u:O().who(),ds:keepDs()})});
      const j=await r.json().catch(()=>({}));
      if(j.t){storeAll(j.t,j.ex||3600,j.sc||'');if(localStorage.getItem('cr-keep')!=='1'){localStorage.setItem('cr-keep','1');try{self.toast&&toast('🔒 Listo: tu sesión de Google queda iniciada en este aparato.')}catch(e){}}
        if(j.email&&!localStorage.getItem('cr-off-mail'))localStorage.setItem('cr-off-mail',j.email);if(err==='needtap'||err==='auth')err='';return j.t}
      if(j.pase){KEEP.fail=Date.now();return null} // the next Google tap confirms this device
      if(j.on===false&&keepState()==='on'){localStorage.removeItem('cr-keep');try{self.toast&&toast('Google cerró la sesión guardada. Toca la nube › Mantener la sesión iniciada para activarla otra vez.')}catch(e){}}
      KEEP.fail=Date.now();return null}
    catch(e){KEEP.fail=Date.now();return null}finally{setTimeout(()=>{KEEP.p=null},0)}})();
  return KEEP.p}
async function keepStart(){if(!keepBase())return;
  // the service only links this device to the person who is signed in here
  if(!await pase()){try{await getToken(true)}catch(e){}if(!await pase(true)){try{self.toast&&toast('No se pudo confirmar tu cuenta de Google. Revisa tu conexión e intenta de nuevo.')}catch(e){}return}}
  localStorage.setItem('cr-keep','p'+Date.now());KEEP.fail=0;
  const q=new URLSearchParams({u:O().who(),ds:keepDs(),n:O().who(),k:__crPush.key,keep:'1'});const m=localStorage.getItem('cr-off-mail');if(m)q.set('mail',m);
  const url=keepBase()+'gauth/start?'+q;if(IOSPWA)location.href='x-safari-'+url;else if(!window.open(url,'_blank')){localStorage.removeItem('cr-keep');try{self.toast&&toast('Listo, tu cuenta está confirmada. Toca otra vez “Mantener la sesión” para terminar.')}catch(e){}return}
  try{self.toast&&toast('Entra a Google, deja marcadas todas las casillas y toca Continuar. Luego vuelve aquí.')}catch(e){}
  let n=0;const t=setInterval(async()=>{n++;if(keepState()!=='wait'||n>60){clearInterval(t);return}KEEP.fail=0;if(await keepTok()){clearInterval(t);paint();sync(false)}},5000)}
async function keepStop(){const ds=localStorage.getItem('cr-keep-ds');localStorage.removeItem('cr-keep');
  if(ds&&keepBase())try{await fetch(keepBase()+'gauth/tok',{method:'POST',headers:{'Content-Type':'application/json','X-CR-Key':__crPush.key},keepalive:true,body:JSON.stringify({u:O().who(),ds,off:1})})}catch(e){}}
addEventListener('focus',()=>{if(keepState()==='wait'){KEEP.fail=0;keepTok().then(t=>{if(t){paint();sync(false)}})}});
/* the first time this device would have to ask for Google again, offer to keep the session (once a day at most) */
function keepOffer(){try{if(keepState()||!keepBase()||!localStorage.getItem('cr-off-google'))return;const k='cr-keep-ask',d=new Date().toDateString();if(localStorage.getItem(k)===d||document.getElementById('keepAsk'))return;localStorage.setItem(k,d);
  const b=document.createElement('div');b.id='keepAsk';b.setAttribute('role','dialog');
  b.style.cssText='position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;max-width:min(440px,calc(100vw - 24px));background:#0D1F1C;color:#F2EFE9;border:1px solid #A5ADA7;border-radius:14px;padding:12px 14px;box-shadow:0 8px 30px rgba(0,0,0,.35);font:14px/1.4 system-ui,sans-serif;display:flex;gap:10px;align-items:center;flex-wrap:wrap';
  b.innerHTML='<span style="flex:1 1 220px">🔒 ¿Dejar tu sesión de Google iniciada? Así la app no te vuelve a pedir que entres a Drive, Gmail o el calendario.</span><button data-k="y" style="background:#F2EFE9;color:#0D1F1C;border:0;border-radius:9px;padding:7px 12px;font-weight:600;cursor:pointer">Sí, mantenerla</button><button data-k="n" style="background:none;color:#A5ADB0;border:0;padding:7px 6px;cursor:pointer">Ahora no</button>';
  b.onclick=e=>{const x=e.target.closest('[data-k]');if(!x)return;b.remove();if(x.dataset.k==='y')keepStart()};document.body.append(b)}catch(e){}}
async function whoAmI(t){const r=await fetch(API+'/about?fields=user(emailAddress,displayName)',{headers:{Authorization:'Bearer '+t}});const j=await r.json();const u=j.user||{};
  if(u.emailAddress)localStorage.setItem('cr-off-mail',u.emailAddress);return {email:(u.emailAddress||'').toLowerCase(),name:u.displayName||''}}
async function signIn(){const t=await grantAll(undefined);return whoAmI(t)}
const perms=()=>({drive:!!token&&Date.now()<tokenExp-60000||!!localStorage.getItem('cr-off-google'),read:gsc.split(' ').includes(SC.read),send:gsc.split(' ').includes(SC.send),cal:gsc.split(' ').includes(SC.cal),modify:gsc.split(' ').includes(SC.modify)});
const gmail={
  // v7.19 Mail tab: raw Gmail REST call (scope key, default modify) and permission check
  api:(p,o,k)=>gm(p,o||{},k||'modify'),has:k=>gHas(k),
  ready:()=>gHas('read')||keepState()==='on',
  search:async q=>{const j=await gm('threads?'+new URLSearchParams({q,maxResults:'15'}));const L=j.threads||[];
    return Promise.all(L.map(async th=>{const t=await gm(`threads/${th.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`);const m=(t.messages||[])[0]||{};const d=Date.parse(hdr(m,'Date'))||+m.internalDate||0;
      return {tid:th.id,subject:hdr(m,'Subject')||'(sin asunto)',from:hdr(m,'From').replace(/<.*>/,'').replace(/"/g,'').trim(),date:d?new Date(d).toLocaleString('es-CR',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'',snippet:(th.snippet||m.snippet||'').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').slice(0,180),url:`https://mail.google.com/mail/u/0/#all/${th.id}`}}))},
  // emails with PDF or image attachments, and the attachment bytes
  attSearch:async q=>{const qq=((q||'').trim()||'newer_than:60d')+' has:attachment (filename:pdf OR filename:png OR filename:jpg OR filename:jpeg)';
    const j=await gm('messages?'+new URLSearchParams({q:qq,maxResults:'20'}));
    return (await Promise.all((j.messages||[]).map(async mm=>{const m=await gm(`messages/${mm.id}?format=full`);const atts=[];
      const walk=pt=>{if(!pt)return;if(pt.filename&&pt.body&&pt.body.attachmentId&&/\.(pdf|png|jpe?g)$/i.test(pt.filename))atts.push({name:pt.filename,mime:pt.mimeType,aid:pt.body.attachmentId,size:pt.body.size||0,inline:(pt.headers||[]).some(h=>/^content-id$/i.test(h.name)||(/^content-disposition$/i.test(h.name)&&/^\s*inline/i.test(h.value)))});(pt.parts||[]).forEach(walk)};walk(m.payload);
      const d=+m.internalDate||0;return {mid:m.id,subject:hdr(m,'Subject')||'(sin asunto)',from:hdr(m,'From').replace(/<.*>/,'').replace(/"/g,'').trim(),date:d?new Date(d).toLocaleString('es-CR',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'',atts}}))).filter(x=>x.atts.length)},
  // recent inbox emails with their text, for the AI that turns emails into Gotero tasks
  recent:async(q,max=15)=>{const j=await gm('messages?'+new URLSearchParams({q,maxResults:String(max)}));
    const dec=d=>{try{const s2=atob(String(d||'').replace(/-/g,'+').replace(/_/g,'/'));return decodeURIComponent(escape(s2))}catch(e){return ''}};
    return Promise.all((j.messages||[]).map(async mm=>{const m=await gm(`messages/${mm.id}?format=full`);let txt='',html='';
      const atts=[];const walk=pt=>{if(!pt)return;if(pt.filename&&pt.body&&pt.body.attachmentId){const inl=(pt.headers||[]).some(h=>/^content-id$/i.test(h.name)||(/^content-disposition$/i.test(h.name)&&/^\s*inline/i.test(h.value)));const sz=pt.body.size||0;if(/\.pdf$/i.test(pt.filename)||(/\.(png|jpe?g)$/i.test(pt.filename)&&!inl&&sz>=500*1024))atts.push({aid:pt.body.attachmentId,name:pt.filename,mime:pt.mimeType||'',size:sz})}if(pt.mimeType==='text/plain'&&pt.body&&pt.body.data&&!txt)txt=dec(pt.body.data);else if(pt.mimeType==='text/html'&&pt.body&&pt.body.data&&!html)html=dec(pt.body.data);(pt.parts||[]).forEach(walk)};walk(m.payload);
      if(!txt&&html)txt=html.replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<br\s*\/?>|<\/p>|<\/div>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
      txt=txt.split(/\n(?:El .{5,120} escribió:|On .{5,120} wrote:|-----Original Message|De: .{3,200}\nEnviado)/)[0].replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
      const d=+m.internalDate||0;return {id:m.id,tid:m.threadId,from:hdr(m,'From'),to:hdr(m,'To'),cc:hdr(m,'Cc'),subject:hdr(m,'Subject')||'(sin asunto)',ts:d,date:d?new Date(d).toLocaleString('es-CR',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'',snippet:(m.snippet||'').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').slice(0,180),body:txt.slice(0,3000),atts:atts.slice(0,12),links:mailLinks(m.payload),url:`https://mail.google.com/mail/u/0/#all/${m.threadId}`}}))},
  // for older tasks made from an email: which attachments that thread has (PDF, or images of 500 KB+ that aren't inline)
  threadAtts:async tid=>{const t=await gm(`threads/${tid}?format=full`);let best={mid:'',atts:[]};
    for(const m of t.messages||[]){const atts=[];const walk=pt=>{if(!pt)return;if(pt.filename&&pt.body&&pt.body.attachmentId){const inl=(pt.headers||[]).some(h=>/^content-id$/i.test(h.name)||(/^content-disposition$/i.test(h.name)&&/^\s*inline/i.test(h.value)));const sz=pt.body.size||0;if(/\.pdf$/i.test(pt.filename)||(/\.(png|jpe?g)$/i.test(pt.filename)&&!inl&&sz>=500*1024))atts.push({aid:pt.body.attachmentId,name:pt.filename,mime:pt.mimeType||'',size:sz})}(pt.parts||[]).forEach(walk)};walk(m.payload);
      if(atts.length)best={mid:m.id,atts:atts.slice(0,12)}}
    if(!best.mid&&(t.messages||[]).length)best.mid=t.messages[t.messages.length-1].id;
    const ls=[],sn=new Set();for(const m of (t.messages||[]).slice().reverse())for(const l of mailLinks(m.payload)){const k=l.url.replace(/[?#].*$/,'');if(!sn.has(k)&&ls.length<6){sn.add(k);ls.push(l)}}best.links=ls;return best},
  msg:async mid=>{const m=await gm(`messages/${mid}?format=full`);const h=n=>(((m.payload||{}).headers||[]).find(x=>x.name.toLowerCase()===n)||{}).value||'';return {from:h('from'),to:h('to'),subject:h('subject'),ts:+m.internalDate||0,text:mailBody(m.payload),links:mailLinks(m.payload)}},
  thread:async tid=>{const t=await gm(`threads/${tid}?format=full`);return (t.messages||[]).map(m=>{const h=n=>(((m.payload||{}).headers||[]).find(x=>x.name.toLowerCase()===n)||{}).value||'';return {id:m.id,from:h('from'),to:h('to'),subject:h('subject'),ts:+m.internalDate||0,text:mailBody(m.payload),links:mailLinks(m.payload)}})},
  attBytes:async(mid,aid)=>{const j=await gm(`messages/${mid}/attachments/${aid}`);const s2=atob(j.data.replace(/-/g,'+').replace(/_/g,'/'));const u=new Uint8Array(s2.length);for(let i=0;i<s2.length;i++)u[i]=s2.charCodeAt(i);return u},
  // v7.18: a Gmail DRAFT (never sent) with a PDF attached; asks for the "compose" permission the first time
  draft:async(to,cc,subject,body,att)=>{const bd='crb'+Math.random().toString(36).slice(2);const enc=x=>'=?UTF-8?B?'+btoa(unescape(encodeURIComponent(x)))+'?=';
    const b64=u=>{let x='';for(let i=0;i<u.length;i+=0x8000)x+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(x).replace(/.{76}/g,'$&\r\n')};
    const L=['To: '+to.join(', ')];if(cc&&cc.length)L.push('Cc: '+cc.join(', '));L.push('Subject: '+enc(subject),'MIME-Version: 1.0');const txt=b64(new TextEncoder().encode(body));
    if(att)L.push(`Content-Type: multipart/mixed; boundary="${bd}"`,'','--'+bd,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',txt,'--'+bd,`Content-Type: application/pdf; name="${att.name}"`,`Content-Disposition: attachment; filename="${att.name}"`,'Content-Transfer-Encoding: base64','',b64(att.bytes),'--'+bd+'--');
    else L.push('Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',txt);
    const j=await gm('https://gmail.googleapis.com/upload/gmail/v1/users/me/drafts?uploadType=media',{method:'POST',headers:{'Content-Type':'message/rfc822'},body:L.join('\r\n')},'compose');
    const mid=j&&j.message&&j.message.id;return {id:j&&j.id,url:mid?'https://mail.google.com/mail/u/0/#drafts?compose='+mid:'https://mail.google.com/mail/u/0/#drafts'}},
  // v7.18.1: Google Contacts (saved + "other contacts" Gmail collects) and contact labels, for distribution lists
  contacts:async()=>{const P='https://people.googleapis.com/v1/';const L=new Map(),G=[];const put=(p,grp)=>{const n=((p.names||[])[0]||{}).displayName||'';const o=((p.organizations||[])[0]||{}).name||'';const g=grp?(p.memberships||[]).map(m=>(m.contactGroupMembership||{}).contactGroupResourceName).filter(Boolean):[];
      for(const em of p.emailAddresses||[]){const e=String(em.value||'').trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))continue;const k=e.toLowerCase();const c=L.get(k);if(c){if(!c.n&&n)c.n=n;if(!c.o&&o)c.o=o;c.g=[...new Set([...c.g,...g])]}else L.set(k,{e,n,o,g})}};
    let pt='';do{const j=await gm(P+'people/me/connections?'+new URLSearchParams({personFields:'names,emailAddresses,organizations,memberships',pageSize:'1000',...(pt?{pageToken:pt}:{})}),{},'contacts');(j.connections||[]).forEach(p=>put(p,true));pt=j.nextPageToken||''}while(pt);
    pt='';do{const j=await gm(P+'otherContacts?'+new URLSearchParams({readMask:'names,emailAddresses',pageSize:'1000',...(pt?{pageToken:pt}:{})}),{},'contacts');(j.otherContacts||[]).forEach(p=>put(p,false));pt=j.nextPageToken||''}while(pt);
    try{const j=await gm(P+'contactGroups?pageSize=200',{},'contacts');(j.contactGroups||[]).forEach(g=>{if(g.groupType==='USER_CONTACT_GROUP')G.push({id:g.resourceName,n:g.formattedName||g.name})})}catch(e){}
    return {L:[...L.values()].sort((a,b)=>(a.n||a.e).localeCompare(b.n||b.e)),G}},
  send:async(to,subject,body)=>{const raw=['To: '+to,'Subject: =?UTF-8?B?'+btoa(unescape(encodeURIComponent(subject)))+'?=','MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: 8bit','',body].join('\r\n');
    return gm('messages/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({raw:b64u(raw)})},'send')}
};
const gcal={
  ready:()=>gHas('cal')||keepState()==='on',
  events:async(from,to)=>{const q=new URLSearchParams({timeMin:new Date(from).toISOString(),timeMax:new Date(to).toISOString(),singleEvents:'true',orderBy:'startTime',maxResults:'250'});
    try{let out=[],pt='',n=0;do{if(pt)q.set('pageToken',pt);const j=await gm('https://www.googleapis.com/calendar/v3/calendars/primary/events?'+q,{},'cal');out=out.concat(j.items||[]);pt=j.nextPageToken||''}while(pt&&++n<8);return out}catch(e){if(e.code==='gmail_off')e.code='cal_off';throw e}},
  /*MEET*/ save:async(body,id)=>{const q=new URLSearchParams({conferenceDataVersion:'1',sendUpdates:'all'});
    try{return await gm('https://www.googleapis.com/calendar/v3/calendars/primary/events'+(id?'/'+encodeURIComponent(id):'')+'?'+q,{method:id?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)},'calw')}catch(e){if(e.code==='gmail_off')e.code='cal_off';throw e}},
  del:async id=>{try{return await gm('https://www.googleapis.com/calendar/v3/calendars/primary/events/'+encodeURIComponent(id)+'?sendUpdates=all',{method:'DELETE'},'calw')}catch(e){if(e instanceof SyntaxError)return {};if(e.code==='gmail_off')e.code='cal_off';throw e}}
};
self.__crSync={sync,CFG,drv,gmail,gcal,signIn,grantAll:()=>grantAll(localStorage.getItem('cr-off-mail')||undefined).then(()=>{sync(false)}),perms,keep:{on:()=>keepState()==='on',start:keepStart,stop:keepStop,tok:keepTok},pase,signOut:()=>{const w=keepStop();['cr-pase','cr-off-tok','cr-off-gtok','cr-off-gsc','cr-off-mail','cr-off-google'].forEach(k=>localStorage.removeItem(k));token=null;gtok=null;gsc='';return w}};
})();
