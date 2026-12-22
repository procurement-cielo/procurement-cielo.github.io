/* Cieloroto: "Enviar problema a Claude" (only the owner, installed app).
   A small tab on the right edge (or Ctrl+Shift+E) takes a screenshot, keeps the last taps, errors and
   a replay of the last ~10–20 s of the app (rrweb, loaded only for the owner), and sends it with a
   written or spoken note. Files go to the owner's Google Drive › "Reportes para Claude"; the service
   (worker /claude/*) transcribes the voice note and wakes Claude ("Aplicar ya") or keeps it in a
   pending list ("Guardar para después") until "Aplicar pendientes". */
(function(){
if(self.__crExt)return;
const DEF_URL='https://api.anthropic.com/v1/claude_code/routines/trig_01BfTRGktkwBKe8JJNb2k77K/fire';
const OWN_H='ee775b56d13d86b68d784fa190ebb2deefedc316221b48cfc229661767f42137';
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){return null}};
const me=()=>LS('cr-off-auth')?LS('cr-off-me'):null;
const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clip=(x,n)=>String(x==null?'':x).replace(/\s+/g,' ').trim().slice(0,n);
const P=()=>self.__crPush||{};
const calm=()=>LS('cr-anim')==='0'||matchMedia('(prefers-reduced-motion: reduce)').matches;
async function sha(t){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
let own=false;
/* testers (probadores): a code from the owner's link (?probador=CODE) or set by the host app (self.__crTester) */
const tcode=()=>(self.__crTester||LS('cr-rep-code')||'').trim();const tester=()=>!own&&/^[a-z0-9]{8,40}$/.test(tcode());
{const q=new URLSearchParams(location.search).get('probador');if(q&&/^[a-z0-9]{8,40}$/.test(q)){LS('cr-rep-code',q);const u=new URL(location.href);u.searchParams.delete('probador');history.replaceState(history.state,'',u.pathname+u.search+u.hash)}}
async function chkOwn(){const m=(LS('cr-off-auth')||LS('cr-off-mail')||'').trim().toLowerCase();own=!!m&&me()===(self.__crBoss||'stephan')&&await sha(m).catch(()=>'')===OWN_H;return own}

/* ---------- what happened lately (cheap, always on for the owner) ---------- */
const LOG=[],ERR=[],T0=Date.now();
const now=()=>((Date.now()-T0)/1000).toFixed(1);
const hm=t=>new Date(t).toLocaleTimeString('es-CR',{timeZone:'America/Costa_Rica',hour:'numeric',minute:'2-digit',second:'2-digit'});
function push(arr,max,x){arr.push(x);if(arr.length>max)arr.splice(0,arr.length-max)}
function desc(el){if(!el||!el.tagName)return '';let s=el.tagName.toLowerCase();if(el.id)s+='#'+el.id;
  const c=typeof el.className==='string'?el.className.trim().split(/\s+/).filter(Boolean).slice(0,3):[];if(c.length)s+='.'+c.join('.');
  const ds=el.dataset||{};for(const k of Object.keys(ds).slice(0,3))s+=`[data-${k}=${clip(ds[k],24)}]`;
  const nm=/^(BODY|HTML)$/.test(el.tagName)?'':clip(el.getAttribute&&(el.getAttribute('aria-label')||el.title)||(el.tagName!=='INPUT'&&el.tagName!=='TEXTAREA'?el.textContent:''),40);if(nm)s+=` "${nm}"`;
  const p=el.parentElement&&el.parentElement.closest&&el.parentElement.closest('[id]');if(p&&p!==el)s+=` en #${p.id}`;return s}
function log(k,d){push(LOG,80,{at:Date.now(),k,d:clip(d,220)})}
function hook(){
  addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('#crBug,#crRep'))return;const t=e.target.closest&&e.target.closest('button,a,[data-a],[data-tool],input,select,textarea,label,[role=button],canvas,svg')||e.target;
    log(e.pointerType==='touch'?'toque':e.pointerType==='pen'?'lápiz':'clic',`${desc(t)} @${Math.round(e.clientX)},${Math.round(e.clientY)}${e.button>0?' botón '+e.button:''}`)},{capture:true,passive:true});
  addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('#crRep'))return;const typing=/INPUT|TEXTAREA/.test(e.target.tagName)||e.target.isContentEditable;
    const mod=(e.ctrlKey?'Ctrl+':'')+(e.metaKey?'Cmd+':'')+(e.altKey?'Alt+':'')+(e.shiftKey&&e.key.length>1?'Shift+':'');
    if(/^(Control|Shift|Alt|Meta|CapsLock)$/.test(e.key)||(typing&&!mod&&e.key.length===1))return;log('tecla',mod+e.key+(typing?' (escribiendo en '+desc(e.target)+')':''))},{capture:true,passive:true});
  addEventListener('hashchange',()=>log('pantalla',location.hash||'#inicio'));
  addEventListener('cr-w',e=>{const d=e.detail||{};log('guardado',(d.k||'e')+' '+clip(d.p,80))});
  addEventListener('error',e=>{const m=e.message?`${e.message} (${clip(e.filename,80)}:${e.lineno}:${e.colno})`:'recurso no cargó: '+desc(e.target)+' '+clip(e.target&&(e.target.src||e.target.href),120);push(ERR,40,{at:Date.now(),k:'error',d:clip(m+(e.error&&e.error.stack?'\n'+e.error.stack:''),900)})},true);
  addEventListener('unhandledrejection',e=>{const r=e.reason;push(ERR,40,{at:Date.now(),k:'promesa',d:clip(r&&(r.stack||r.message)||String(r),900)})});
  for(const k of ['error','warn']){const o=console[k];console[k]=function(...a){try{push(ERR,40,{at:Date.now(),k:'console.'+k,d:clip(a.map(x=>x instanceof Error?x.stack||x.message:typeof x==='object'?(()=>{try{return JSON.stringify(x)}catch(e){return String(x)}})():String(x)).join(' '),900)})}catch(e){}return o.apply(this,a)}}
  const f0=self.fetch;self.fetch=function(i,o){const u=String(i&&i.url||i||'').split('?')[0];const p=f0.apply(this,arguments);
    p.then(r=>{if(!r.ok&&r.status!==304)push(ERR,40,{at:Date.now(),k:'red',d:`${(o&&o.method)||'GET'} ${clip(u,160)} → ${r.status}`})},e=>{push(ERR,40,{at:Date.now(),k:'red',d:`${(o&&o.method)||'GET'} ${clip(u,160)} → ${clip(e&&e.message,80)}${navigator.onLine?'':' (sin señal)'}`})});return p};
}

/* ---------- replay of the last seconds (rrweb), owner only ---------- */
let SEG=[[]],rec=null,lastCk=0,down=0;
function loadJs(src){return new Promise((ok,no)=>{const amd=self.define&&self.define.amd?self.define:null;if(amd)self.define=undefined;
  const s=document.createElement('script');s.src=src;s.onload=()=>{if(amd)self.define=amd;ok()};s.onerror=()=>{if(amd)self.define=amd;no(new Error('no cargó '+src))};document.head.append(s)})}
async function startRec(){if(rec||LS('cr-rep-rec')==='0')return;
  try{await loadJs('lib/rrweb-record.min.js');const R=self.rrwebRecord;const record=R&&(R.record||R);if(!record)return;
    rec=record({emit(ev,ck){if(ck&&ev.type===4){SEG.push([]);if(SEG.length>2)SEG.shift()}SEG[SEG.length-1].push(ev)},
      recordCanvas:false,collectFonts:false,inlineImages:false,maskInputOptions:{password:true},
      blockSelector:'#crRep,#crBug,#crRepFx',sampling:{mousemove:120,scroll:200,media:800,input:'last'}});
    lastCk=Date.now();self.__crRec=record}catch(e){push(ERR,40,{at:Date.now(),k:'reporte',d:'grabación no inició: '+(e&&e.message)})}}
addEventListener('pointerdown',()=>down++,true);addEventListener('pointerup',()=>down=Math.max(0,down-1),true);addEventListener('pointercancel',()=>down=0,true);
/* a fresh starting point every ~10 s, only while the app is quiet, so a full copy never stutters a stroke */
setInterval(()=>{if(!rec||down||document.visibilityState!=='visible'||Date.now()-lastCk<10000)return;
  (self.requestIdleCallback||setTimeout)(()=>{if(down)return;try{self.__crRec.takeFullSnapshot(true);lastCk=Date.now()}catch(e){}},{timeout:2000})},2500);
function stopRec(){if(rec){try{rec()}catch(e){}rec=null;SEG=[[]]}}

/* ---------- screenshot ---------- */
async function shot(){try{if(!self.html2canvas)await loadJs('lib/html2canvas-pro.min.js');const h=self.html2canvas&&(self.html2canvas.default||self.html2canvas);
  const c=await Promise.race([h(document.body,{x:scrollX,y:scrollY,width:innerWidth,height:innerHeight,windowWidth:innerWidth,windowHeight:innerHeight,scale:Math.min(2,devicePixelRatio||1),useCORS:true,logging:false,backgroundColor:getComputedStyle(document.body).backgroundColor||'#0D1F1C',
    ignoreElements:el=>el.id==='crBug'||el.id==='crRep'||el.id==='crRepFx'}),new Promise((_,no)=>setTimeout(()=>no(new Error('tardó demasiado')),12000))]);return c}
  catch(e){push(ERR,40,{at:Date.now(),k:'reporte',d:'captura falló: '+(e&&e.message)});return null}}

/* ---------- Google Drive (owner's My Drive › "Reportes para Claude") ---------- */
const DAPI='https://www.googleapis.com/drive/v3',DUP='https://www.googleapis.com/upload/drive/v3';
async function tok(){const s=self.__crSync;if(!s||!s.drv)throw new Error('Google no está conectado');return s.drv.tok()}
async function dj(t,url,opt={}){const r=await fetch(url,{...opt,headers:{...(opt.headers||{}),Authorization:'Bearer '+t}});if(!r.ok)throw new Error('Drive '+r.status);return r.json()}
async function dir(t){let id=LS('cr-rep-dir');if(id){try{const f=await dj(t,`${DAPI}/files/${id}?fields=id,trashed`);if(!f.trashed)return id}catch(e){}}
  const q=encodeURIComponent("name='Reportes para Claude' and mimeType='application/vnd.google-apps.folder' and 'root' in parents and trashed=false");
  const l=await dj(t,`${DAPI}/files?q=${q}&spaces=drive&fields=files(id)`);id=l.files&&l.files[0]&&l.files[0].id;
  if(!id)id=(await dj(t,`${DAPI}/files?fields=id`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Reportes para Claude',mimeType:'application/vnd.google-apps.folder',parents:['root']})})).id;
  LS('cr-rep-dir',id);return id}
async function up(t,parent,name,blob){const type=blob.type||'application/octet-stream';const meta=JSON.stringify({name,parents:[parent]});
  if(blob.size>4.5e6){const r=await fetch(`${DUP}/files?uploadType=resumable&fields=id`,{method:'POST',headers:{Authorization:'Bearer '+t,'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':type},body:meta});
    const loc=r.ok&&r.headers.get('Location');if(loc){const p=await fetch(loc,{method:'PUT',headers:{'Content-Type':type},body:blob});if(!p.ok)throw new Error('Drive '+p.status);return (await p.json()).id}}
  const b='crr'+Math.random().toString(36).slice(2);
  const body=new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`,blob,`\r\n--${b}--`]);
  return (await dj(t,`${DUP}/files?uploadType=multipart&fields=id`,{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body})).id}
async function gz(str){try{const s=new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));return new Blob([await new Response(s).arrayBuffer()],{type:'application/gzip'})}catch(e){return null}}

/* ---------- service ---------- */
async function svc(path,body){const p=P();if(!p.base)throw new Error('sin servicio');const t=await tok();
  const r=await fetch(p.base.replace(/\/?$/,'/')+'claude/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-CR-Key':p.key,Authorization:'Bearer '+t},body:body?JSON.stringify(body):undefined});
  let j={};try{j=await r.json()}catch(e){}if(!r.ok&&!j.error)j.error='servicio '+r.status;return j}

/* ---------- context of the moment ---------- */
function ctx(){const v=self.__crVer||{};const sa=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  const open=[...document.querySelectorAll('.modal,.drawer,[role=dialog],.memenu,.lmenu')].filter(x=>x.offsetParent&&!x.closest('#crRep')).map(desc).slice(0,4);
  const m=performance.memory?` · memoria JS ${Math.round(performance.memory.usedJSHeapSize/1048576)}/${Math.round(performance.memory.jsHeapSizeLimit/1048576)} MB`:'';
  return [`Versión: ${v.v||'?'} (${v.d||''})`,`Pantalla: ${location.hash||'#inicio'} · título "${clip(document.title,60)}"`,
    open.length?'Abierto: '+open.join(' | '):'',`Foco: ${desc(document.activeElement)}`,
    `Aparato: ${navigator.userAgent}`,`Ventana: ${innerWidth}×${innerHeight} @${devicePixelRatio}x · ${sa?'app instalada':'navegador'} · ${document.referrer.startsWith('android-app://')?'Android (APK) · ':''}${navigator.onLine?'con señal':'SIN SEÑAL'} · tema ${document.documentElement.className.match(/\blight\b/)?'claro':'oscuro'}${m}`].filter(Boolean).join('\n')}

/* ---------- UI ---------- */
const ICB='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 8.5a4 4 0 0 1 8 0"/><rect x="7" y="8.5" width="10" height="11" rx="5"/><path d="M12 12v7.5M7 13H3.5M17 13h3.5M7.4 17.4 4.5 19.5M16.6 17.4l2.9 2.1M8 9.6 5 7M16 9.6 19 7M10 5.2 9 3.4M14 5.2l1-1.8"/></svg>';
const ICM='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>';
const ICA='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.2-8.2a3.4 3.4 0 0 1 4.8 4.8l-8.2 8.2a1.7 1.7 0 0 1-2.4-2.4l7.5-7.5"/></svg>';
const ICP='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg>';
const ICS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
const ICPEN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4-1L19 8l-3-3L5 16z"/></svg>';
const css=`#crBug{position:fixed;right:0;z-index:2147481500;width:30px;height:40px;border-radius:12px 0 0 12px;border:1px solid var(--line,#28433d);border-right:0;background:color-mix(in srgb,var(--card,#15302b) 88%,transparent);color:var(--ink,#F2EFE9);display:grid;place-items:center;padding:0;cursor:pointer;opacity:.5;touch-action:none;box-shadow:-2px 2px 10px #0003;transition:opacity .2s,width .2s,transform .25s cubic-bezier(.3,1.6,.5,1)}
#crBug:hover,#crBug.rp-on{opacity:1;width:36px}#crBug svg{width:19px;height:19px}#crBug .rp-n{position:absolute;top:-5px;left:-6px;min-width:16px;height:16px;border-radius:8px;background:var(--terra,#8F4F3B);color:#F2EFE9;font:700 10px/16px Montserrat,system-ui,sans-serif;text-align:center;padding:0 4px}
#crBug.rp-wig svg{animation:crBugW .55s ease}@keyframes crBugW{20%{transform:rotate(-16deg)}45%{transform:rotate(13deg)}70%{transform:rotate(-7deg)}100%{transform:none}}
#crBug.rp-walk{opacity:1;width:36px;animation:crBugTrek 2.4s ease-in-out infinite}#crBug.rp-walk svg{animation:crBugStep .36s steps(2) infinite}
@keyframes crBugTrek{0%,100%{margin-top:0}50%{margin-top:-26px}}@keyframes crBugStep{0%{transform:rotate(-9deg) translateY(1px)}100%{transform:rotate(9deg) translateY(-1px)}}
#crBug.rp-err{opacity:1;color:#ff8a80;border-color:#d9534f}#crBug.rp-err::after{content:'';position:absolute;top:4px;left:4px;width:7px;height:7px;border-radius:50%;background:#d9534f}
#crBug.rp-ok{opacity:1;color:#7fd99a;animation:crBugOk 1.2s ease}@keyframes crBugOk{0%{transform:translateX(0)}20%{transform:translateX(-6px) scale(1.12)}45%{transform:none}}
#crBug .rp-n.rp-pop{animation:crRepPop .5s cubic-bezier(.3,1.8,.5,1)}@keyframes crRepPop{0%{transform:scale(.2)}100%{transform:none}}
#crRepFx{position:fixed;inset:0;z-index:2147481900;pointer-events:none;background:#fff;opacity:0;animation:crRepFl .45s ease-out}@keyframes crRepFl{0%{opacity:.7}100%{opacity:0}}
#crRep{position:fixed;inset:0;z-index:2147482000;background:#0D1F1C88;display:flex;align-items:center;justify-content:center;padding:12px;font:14px/1.45 Montserrat,system-ui,sans-serif;color:var(--ink,#F2EFE9);animation:crRepBg .25s ease}
@keyframes crRepBg{from{background:#0D1F1C00}}
#crRep .rp-bx{width:min(720px,100%);max-height:calc(100vh - 24px);overflow:auto;background:var(--card,#15302b);border:1px solid var(--line,#28433d);border-radius:16px;box-shadow:0 20px 60px #0007;padding:14px 16px 16px;transform-origin:var(--ox,100%) var(--oy,50%);animation:crRepIn .42s cubic-bezier(.25,1.35,.45,1)}
@keyframes crRepIn{0%{transform:scale(.25);opacity:0}100%{transform:none;opacity:1}}
#crRep.rp-out .rp-bx{animation:crRepOut .3s ease forwards}@keyframes crRepOut{to{transform:scale(.6);opacity:0}}
#crRep.rp-fly .rp-bx{animation:crRepFly .7s cubic-bezier(.5,-.3,.7,.4) forwards}@keyframes crRepFly{30%{transform:translate(-8px,6px) rotate(-3deg)}100%{transform:translate(120vw,-40vh) rotate(18deg) scale(.3);opacity:0}}
#crRep.rp-keep .rp-bx{animation:crRepKeep .6s cubic-bezier(.6,-.2,.8,.5) forwards}@keyframes crRepKeep{100%{transform:translate(48vw,0) scale(.05);opacity:.2}}
#crRep h2{margin:0;font-size:17px;display:flex;align-items:center;gap:8px}#crRep h2 svg{width:20px;height:20px}#crRep .rp-hd{display:flex;align-items:center;gap:8px;margin-bottom:10px}#crRep .rp-sp{flex:1}
#crRep button{font:inherit;border-radius:10px;border:1px solid var(--line,#28433d);background:transparent;color:inherit;padding:8px 12px;cursor:pointer;display:inline-flex;align-items:center;gap:6px}#crRep button svg{width:17px;height:17px}
#crRep button.rp-pri{background:var(--terra,#8F4F3B);border-color:var(--terra,#8F4F3B);color:#F2EFE9}#crRep button:disabled{opacity:.5;cursor:default}#crRep .rp-x{padding:6px 10px}
#crRep .rp-shot{position:relative;border-radius:10px;overflow:hidden;border:1px solid var(--line,#28433d);background:#0003;animation:crRepSh .5s .1s both ease}@keyframes crRepSh{from{transform:scale(1.06);filter:brightness(2)}}
#crRep .rp-shot canvas{display:block;width:100%;height:auto;max-height:42vh;object-fit:contain;touch-action:none;cursor:crosshair}#crRep .rp-shot .rp-tip{position:absolute;left:8px;bottom:8px;background:#0D1F1Ccc;border-radius:8px;padding:3px 8px;font-size:12px;display:flex;gap:5px;align-items:center;pointer-events:none}#crRep .rp-shot .rp-tip svg{width:14px;height:14px}
#crRep .rp-shot .rp-clr{position:absolute;right:8px;bottom:8px;font-size:12px;padding:3px 8px;background:#0D1F1Ccc}
#crRep textarea{width:100%;box-sizing:border-box;min-height:86px;margin:10px 0 8px;font:inherit;font-size:16px;border-radius:10px;border:1px solid var(--line,#28433d);background:var(--bg,#0f2420);color:inherit;padding:9px 11px;resize:vertical}
#crRep textarea.rp-live{border-color:#d9534f;box-shadow:0 0 0 3px #d9534f33;transition:box-shadow .3s,border-color .3s}#crRep .rp-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}#crRep .rp-mic.rp-rec{border-color:#d9534f;color:#ff8a80;position:relative}#crRep .rp-mic.rp-rec::after{content:'';position:absolute;inset:-4px;border-radius:13px;border:2px solid #d9534f;animation:crRepPu 1.2s infinite}
@keyframes crRepPu{0%{opacity:.9;transform:scale(.95)}100%{opacity:0;transform:scale(1.12)}}#crRep audio{height:34px;max-width:220px}
#crRep .rp-m{color:#8a8f8c;font-size:12px}#crRep label.rp-ck{display:inline-flex;gap:6px;align-items:center;font-size:13px;cursor:pointer}
#crRep .rp-acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:12px;padding-top:12px;border-top:1px solid var(--line,#28433d)}
#crRep .rp-pend{margin-top:10px;font-size:13px}#crRep .rp-pend li{display:flex;gap:6px;align-items:center;padding:3px 0;animation:crRepRow .3s both ease}#crRep .rp-pend li:nth-child(2){animation-delay:.04s}#crRep .rp-pend li:nth-child(3){animation-delay:.08s}#crRep .rp-pend li:nth-child(n+4){animation-delay:.12s}
@keyframes crRepRow{from{opacity:0;transform:translateY(5px)}}#crRep .rp-pend ul{list-style:none;margin:4px 0;padding:0}#crRep .rp-pend li span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#crRep .rp-pend li button{padding:1px 8px;font-size:12px}
#crRep .rp-st{margin-top:8px;font-size:13px;min-height:18px}#crRep .rp-st.rp-er{color:#e98a6f}#crRep .rp-st .rp-bar{height:3px;border-radius:2px;background:var(--line,#28433d);overflow:hidden;margin-top:6px}#crRep .rp-st .rp-bar i{display:block;height:100%;width:40%;background:var(--terra,#8F4F3B);animation:crRepBar 1s infinite ease-in-out}
@keyframes crRepBar{0%{transform:translateX(-100%)}100%{transform:translateX(260%)}}
#crRep .rp-cfg input{width:100%;box-sizing:border-box;font:13px monospace;padding:8px 10px;border-radius:9px;border:1px solid var(--line,#28433d);background:var(--bg,#0f2420);color:inherit;margin:4px 0 8px}#crRep .rp-cfg ol{padding-left:20px;margin:6px 0 10px}#crRep a{color:inherit}
@media (max-width:600px){#crRep{padding:0;align-items:stretch}#crRep .rp-bx{border-radius:0;max-height:none;height:100%}#crRep .rp-acts button{flex:1 1 auto;justify-content:center}}
@media (prefers-reduced-motion:reduce){#crBug,#crBug *,#crRep,#crRep *,#crRepFx{animation:none!important;transition:none!important}}
html.cr-calm #crBug,html.cr-calm #crBug *,html.cr-calm #crRep,html.cr-calm #crRep *{animation:none!important}`;

let bug=null,ST={on:null,pend:[]};
function cssOnce(){if(document.getElementById('crRepCss'))return;const s=document.createElement('style');s.id='crRepCss';s.textContent=css;document.head.append(s)}
function badge(){if(!bug)return;let n=bug.querySelector('.rp-n');const k=ST.pend.length;if(!k){if(n)n.remove();return}
  if(!n){n=document.createElement('span');n.className='rp-n';bug.append(n)}if(n.textContent!==String(k)){n.textContent=k;n.classList.remove('rp-pop');void n.offsetWidth;n.classList.add('rp-pop')}}
function mkBug(){if(bug)return;cssOnce();bug=document.createElement('button');bug.id='crBug';bug.type='button';bug.title='Enviar problema a Claude (Ctrl+Shift+E)';bug.setAttribute('aria-label','Enviar problema a Claude');bug.innerHTML=ICB;
  const y=+LS('cr-rep-y');bug.style.top=(y>0&&y<1?y*100:58)+'%';document.body.append(bug);
  let sy=0,st=0,moved=false;
  bug.addEventListener('pointerdown',e=>{e.preventDefault();sy=e.clientY;st=bug.getBoundingClientRect().top;moved=false;bug.setPointerCapture(e.pointerId)});
  bug.addEventListener('pointermove',e=>{if(!bug.hasPointerCapture(e.pointerId))return;const d=e.clientY-sy;if(Math.abs(d)>6)moved=true;if(moved){const t=Math.max(50,Math.min(innerHeight-50,st+d));bug.style.top=t+'px'}});
  bug.addEventListener('pointerup',e=>{if(moved){const r=bug.getBoundingClientRect();LS('cr-rep-y',String((r.top/innerHeight).toFixed(3)));bug.style.top=(r.top/innerHeight*100)+'%'}});
  bug.addEventListener('click',e=>{if(moved){moved=false;return}open()});
  badge()}

let busy=false;
async function open(){if(busy||document.getElementById('crRep'))return;busy=true;
  const snap=SEG.flat().slice(),errs=ERR.slice(),logs=LOG.slice(),where=ctx(),at=Date.now();
  if(bug){bug.classList.remove('rp-wig');void bug.offsetWidth;bug.classList.add('rp-wig','rp-on')}
  const c=await shot();
  /* the capture already has the number pad / focused field; now put them away */
  try{self.__crPad&&self.__crPad.close(true)}catch(e){}try{const a=document.activeElement;if(a&&a!==document.body&&a.blur)a.blur()}catch(e){}
  if(!calm()){const f=document.createElement('div');f.id='crRepFx';document.body.append(f);setTimeout(()=>f.remove(),500)}
  busy=false;if(bug)bug.classList.remove('rp-on');panel({c,snap,errs,logs,where,at})}

function panel(R){cssOnce();const o=document.createElement('div');o.id='crRep';
  const br=bug&&bug.getBoundingClientRect();
  o.innerHTML=`<div class="rp-bx" role="dialog" aria-label="Enviar problema a Claude"><div class="rp-hd"><h2>${ICB}${tester()?'Reportar un problema':'Enviar problema a Claude'}</h2><span class="rp-sp"></span><button class="rp-x" data-a="x" aria-label="Cerrar">✕</button></div>
  <div class="rp-main">${R.c?`<div class="rp-shot"><canvas></canvas><span class="rp-tip">${ICPEN}Marca el problema con el dedo</span><button class="rp-clr" data-a="clr" hidden>Borrar marcas</button></div>`:'<p class="rp-m">No se pudo tomar la captura; igual se manda lo demás.</p>'}
  <textarea inputmode="text" enterkeyhint="enter" autocapitalize="sentences" placeholder="¿Qué intentabas hacer y qué pasó? (o díctalo con el micrófono)"></textarea>
  <div class="rp-row"><button class="rp-mic" data-a="mic">${ICM}<span>${(self.SpeechRecognition||self.webkitSpeechRecognition)?'Dictar':'Grabar voz'}</span></button><span class="rp-aud"></span>${tester()?'':`<button class="rp-mic" data-a="att">${ICA}<span>Adjuntar foto o video</span></button><input type="file" class="rp-file" accept="image/*,video/*" multiple hidden><span class="rp-atl rp-m"></span>`}<span class="rp-sp"></span>
  <label class="rp-ck"><input type="checkbox" data-a="rr" ${SEG.flat().length?'checked':''} ${R.snap.length?'':'disabled'}> Repetición de los últimos segundos${R.snap.length?'':' (no disponible)'}</label></div>
  <div class="rp-st" aria-live="polite"></div>
  <div class="rp-acts">${tester()?`<button data-a="mine">Mis reportes</button><button class="rp-pri" data-a="now">${ICP}Enviar</button>`:`<button data-a="prv">Probadores</button><button data-a="later">${ICS}Guardar para después</button><button class="rp-pri" data-a="now">${ICP}Aplicar ya</button>`}</div>
  <div class="rp-pend"></div></div></div>`;
  if(br){o.style.setProperty('--ox','100%');o.style.setProperty('--oy',Math.round(br.top+20)+'px')}
  document.body.append(o);
  const $=s=>o.querySelector(s),stt=(t,er,wait)=>{const s=$('.rp-st');s.className='rp-st'+(er?' rp-er':'');s.innerHTML=esc(t)+(wait?'<div class="rp-bar"><i></i></div>':'')};
  /* marking on the screenshot */
  let cv=null,cx=null;if(R.c){cv=$('.rp-shot canvas');cv.width=R.c.width;cv.height=R.c.height;cx=cv.getContext('2d');cx.drawImage(R.c,0,0);
    let dn=false,lp=null;const pt=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]};
    cv.onpointerdown=e=>{dn=true;lp=pt(e);cv.setPointerCapture(e.pointerId);$('.rp-tip').hidden=true;$('.rp-clr').hidden=false};
    cv.onpointermove=e=>{if(!dn)return;const p=pt(e);cx.strokeStyle='#ff3b30';cx.lineWidth=Math.max(4,cv.width/220);cx.lineCap='round';cx.beginPath();cx.moveTo(lp[0],lp[1]);cx.lineTo(p[0],p[1]);cx.stroke();lp=p};
    cv.onpointerup=cv.onpointercancel=()=>{dn=false}}
  /* voice */
  let mr=null,chunks=[],audio=null,amime='',t0=0,tick=null;
  /* live dictation (Stephan 22 dic): with the system speech recognizer (Chrome on Android, Safari on iPad) the words appear in the box while he talks,
     so he can fix them before sending. If the recognizer is missing or fails, it falls back to the audio recording and keeps what was already written. */
  const SR=self.SpeechRecognition||self.webkitSpeechRecognition;let sr=null;
  function dictStop(){const d=sr;if(!d)return;sr=null;d.on=false;try{d.rec.stop()}catch(e){}dictEnd(d)}
  function dictEnd(d){const b=$('.rp-mic');clearInterval(d.tick);b.classList.remove('rp-rec');b.querySelector('span').textContent='Dictar de nuevo';const ta=$('textarea');ta.value=(d.base+d.fin+d.mid).replace(/\s+$/,'')+(d.fin||d.mid?' ':'');d.fin=d.mid='';ta.classList.remove('rp-live')}
  function dictate(){const b=$('.rp-mic'),ta=$('textarea');const d={on:true,base:ta.value?ta.value.replace(/\s*$/,' '):'',fin:'',mid:'',got:false,t0:Date.now(),fails:0};
    const show=()=>{ta.value=d.base+d.fin+d.mid;ta.scrollTop=ta.scrollHeight};
    const go=()=>{const r=new SR();d.rec=r;r.lang=(navigator.language||'').toLowerCase().startsWith('es')?navigator.language:'es-CR';r.continuous=!/Android/i.test(navigator.userAgent);r.interimResults=true;
      r.onresult=e=>{let f='',m='';for(let i=0;i<e.results.length;i++){const t=e.results[i][0].transcript;if(e.results[i].isFinal)f+=t;else m+=t}d.got=true;d.fails=0;d.fin=f?f.replace(/\s*$/,' '):'';d.mid=m;show()};
      r.onerror=e=>{d.err=e.error};
      /* Android ends the session after a pause: keep the text and listen again until he taps Detener */
      r.onend=()=>{if(sr!==d)return;d.base+=d.fin;d.fin='';d.mid='';show();
        if(!d.got&&d.err&&d.err!=='no-speech'&&d.err!=='aborted'){sr=null;dictEnd(d);stt('El dictado no funcionó aquí ('+d.err+'); grabando audio en su lugar.',true);mic(true);return}
        if(++d.fails>8||Date.now()-d.t0>6e5){dictStop();return}d.err=null;try{go()}catch(e){dictStop()}};
      r.start()};
    try{go()}catch(e){mic(true);return}
    sr=d;ta.classList.add('rp-live');b.classList.add('rp-rec');const sp=b.querySelector('span');sp.textContent='Detener dictado';
    d.tick=setInterval(()=>{const s_=Math.round((Date.now()-d.t0)/1000);sp.textContent=`Detener ${Math.floor(s_/60)}:${String(s_%60).padStart(2,'0')}`},400)}
  async function mic(audioOnly){const b=$('.rp-mic');if(sr){dictStop();return}if(mr){mr.stop();return}if(SR&&!audioOnly){dictate();return}
    try{const s=await navigator.mediaDevices.getUserMedia({audio:true});amime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(m=>self.MediaRecorder&&MediaRecorder.isTypeSupported(m))||'';
      mr=new MediaRecorder(s,amime?{mimeType:amime,audioBitsPerSecond:32000}:undefined);chunks=[];mr.ondataavailable=e=>e.data.size&&chunks.push(e.data);
      mr.onstop=()=>{s.getTracks().forEach(t=>t.stop());clearInterval(tick);audio=new Blob(chunks,{type:(mr.mimeType||amime||'audio/webm')});mr=null;b.classList.remove('rp-rec');b.querySelector('span').textContent='Grabar de nuevo';
        const u=URL.createObjectURL(audio);$('.rp-aud').innerHTML=`<audio controls src="${u}"></audio>`};
      mr.start(1000);t0=Date.now();b.classList.add('rp-rec');const sp=b.querySelector('span');tick=setInterval(()=>{const s=Math.round((Date.now()-t0)/1000);sp.textContent=`Detener ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;if(s>=180)mr&&mr.stop()},300);sp.textContent='Detener 0:00'}
    catch(e){stt('No se pudo usar el micrófono: '+(e&&e.message||e),true)}}
  const close=(how)=>{if(sr)dictStop();if(mr)try{mr.stop()}catch(e){}if(calm()||!how){o.remove();return}o.classList.add('rp-'+how);setTimeout(()=>o.remove(),how==='out'?300:720)};
  o.onclick=async e=>{const a=e.target.closest('[data-a]');if(e.target===o){close('out');return}if(!a)return;const k=a.dataset.a;
    if(k==='att'){$('.rp-file').click();return}
    if(k==='x')close('out');else if(k==='mic')mic(false);else if(k==='clr'){cx.drawImage(R.c,0,0);$('.rp-clr').hidden=true}
    else if(k==='now'||k==='later')send(k==='later');else if(k==='flush')flush();else if(k==='drop')drop(a.dataset.id);else if(k==='cfg')cfgView();else if(k==='mine')mineView();else if(k==='prv')prView();else if(k==='tadd')tAdd();else if(k==='toff'||k==='ton')tSet(k,a.dataset.c);else if(k==='tcp')tCopy(a.dataset.c);else if(k==='lote')lote();else if(k==='savecfgp')saveCfgp();else if(k==='savecfg')saveCfg()};
  o.addEventListener('keydown',e=>{if(e.key==='Escape')close('out')});
  let att=[];const fi=$('.rp-file');if(fi)fi.onchange=()=>{att=att.concat([...fi.files]).slice(0,6);fi.value='';const l=$('.rp-atl');l.textContent=att.length?att.length+' adjunto'+(att.length>1?'s':'')+' · '+(att.reduce((a,f)=>a+f.size,0)/1e6).toFixed(1)+' MB':''};
  if(!matchMedia('(pointer:coarse)').matches)setTimeout(()=>$('textarea')&&$('textarea').focus({preventScroll:true}),150);
  /* state from the service: connected? pending list */
  if(!tester())refresh();
  async function refresh(){try{const j=await svc('st');if(j.error)throw new Error(j.error);ST={on:j.on,pend:j.pend||[],hint:j.hint};badge();pend();if(!j.on)cfgView()}catch(e){stt('No se pudo hablar con el servicio: '+e.message+'. Igual puedes intentar enviar.',true)}}
  function pend(){const p=$('.rp-pend');if(!p)return;const L=ST.pend;
    p.innerHTML=L.length?`<b>Guardados para aplicar (${L.length})</b><ul>${L.map(x=>`<li><span>${esc(new Date(x.at).toLocaleString('es-CR',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}))} · ${esc(x.t||'(sin texto)')}</span><button data-a="drop" data-id="${esc(x.id)}" aria-label="Quitar">✕</button></li>`).join('')}</ul><button class="rp-pri" data-a="flush">${ICP}Aplicar pendientes (${L.length})</button>`
      :(ST.on?`<span class="rp-m">Token conectado ${esc(ST.hint||'')} · <a href="#" data-a="cfg">cambiar</a></span>`:'')}
  async function drop(id){try{await svc('drop',{ids:[id]});ST.pend=ST.pend.filter(x=>x.id!==id);pend();badge()}catch(e){stt(e.message,true)}}
  async function flush(){stt('Despertando a Claude con todos los pendientes…',false,true);o.querySelectorAll('button').forEach(b=>b.disabled=true);
    try{const j=await svc('flush',{});if(j.error)throw new Error(j.error==='nocfg'?'Falta conectar el token':j.error+(j.detail?' · '+j.detail:''));ST.pend=[];badge();toast(`Listo: ${j.n} reporte(s) enviados a Claude para aplicar`);close('fly')}
    catch(e){stt('No se pudo: '+e.message,true);o.querySelectorAll('button').forEach(b=>b.disabled=false)}}
  function cfgView(){const m=$('.rp-main');m.dataset.html=m.dataset.html||'1';const box=document.createElement('div');box.className='rp-cfg';
    box.innerHTML=`<p><b>Conectar con Claude (una sola vez)</b></p><p class="rp-m">Pegá el token de la tarea "Problemas enviados desde la app" (empieza con sk-ant-oat01-). Si no lo tenés: <a href="https://claude.ai/code/routines" target="_blank" rel="noopener">claude.ai/code/routines</a> › esa tarea › Add another trigger › API › Generate token.</p>
    <label class="rp-m">Token</label><input data-k="tok" placeholder="sk-ant-oat01-…" autocomplete="off" type="password">
    <details><summary class="rp-m">URL (ya viene puesta)</summary><input data-k="url" value="${esc(DEF_URL)}" autocomplete="off"></details>
    <div class="rp-row"><span class="rp-sp"></span><button class="rp-pri" data-a="savecfg">Conectar</button></div>`;
    const old=m.querySelector('.rp-cfg');if(old)old.remove();m.prepend(box)}
  async function saveCfg(){const url=$('.rp-cfg [data-k=url]').value.trim(),tk=$('.rp-cfg [data-k=tok]').value.trim();stt('Conectando…',false,true);
    try{const j=await svc('cfg',{url,tok:tk});if(j.error)throw new Error(j.error==='url'?'La URL no se ve bien (debe terminar en /fire)':j.error==='tok'?'El token debe empezar con sk-ant-oat01-':j.error);
      ST.on=true;$('.rp-cfg').remove();stt('Conectado. Ya puedes enviar.');refresh()}catch(e){stt(e.message,true)}}
  const stN={nuevo:'Recibido','en lote':'En revisión',corregido:'Corregido',sugerencia:'Sugerencia (lo decide el dueño)','no es error':'No era un error',duplicado:'Ya reportado','no se pudo':'No se pudo corregir aún'};
  const stRow=x=>`<li><span><b>${esc(stN[x.st]||x.st)}</b>${x.v?' · v'+esc(x.v):''} · ${esc(new Date(x.at).toLocaleString('es-CR',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}))}${x.who?' · '+esc(x.who):''}<br><small>${esc(x.title||'')}${x.nota?' — '+esc(x.nota):''}</small></span></li>`;
  async function mineView(){const p=$('.rp-pend');p.innerHTML='<span class="rp-m">Cargando…</span>';
    try{const P_=P();const r=await fetch(P_.base.replace(/\/?$/,'/')+'claude/mine?c='+encodeURIComponent(tcode()),{headers:{'X-CR-Key':P_.key}});const j=await r.json();if(j.error)throw new Error(j.error==='code'?'tu enlace de probador ya no está activo':j.error);
      p.innerHTML=`<b>Mis reportes (${j.reg.length})</b><ul>${j.reg.map(stRow).join('')||'<li class="rp-m">Todavía no enviaste ninguno.</li>'}</ul>`}catch(e){p.innerHTML='<span class="rp-m">'+esc(e.message)+'</span>'}}
  async function prView(){const p=$('.rp-pend');p.innerHTML='<span class="rp-m">Cargando…</span>';
    try{const [t,r]=await Promise.all([svc('tst',{}),svc('reg')]);if(t.error)throw new Error(t.error);const base=location.origin+location.pathname;
      p.innerHTML=`<b>Probadores</b><ul>${t.testers.map(x=>`<li><span>${esc(x.n)}${x.on?'':' (apagado)'}</span>${x.on?`<button data-a="tcp" data-c="${esc(x.c)}">Copiar enlace</button><button data-a="toff" data-c="${esc(x.c)}">Apagar</button>`:`<button data-a="ton" data-c="${esc(x.c)}">Prender</button>`}</li>`).join('')||'<li class="rp-m">Ninguno todavía.</li>'}</ul>
      <div class="rp-row"><input class="rp-tn" placeholder="Nombre y oficina del probador" style="flex:1;font:inherit;padding:7px 10px;border-radius:9px;border:1px solid var(--line,#28433d);background:var(--bg,#0f2420);color:inherit"><button data-a="tadd">Agregar</button></div>
      <p class="rp-m">Cada probador usa su enlace (${esc(base)}?probador=…). Sus reportes se juntan y se aplican en un lote cada 3 horas, solo en horario de trabajo y solo si hay algo nuevo. Ideas y cambios de diseño quedan como sugerencia para vos.</p>
      ${t.lote?`<p class="rp-m">Lote conectado${t.last?' · último: '+esc(new Date(t.last).toLocaleString('es-CR',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})):''} · <a href="#" data-a="lote">Correr lote ahora</a></p>`:`<div class="rp-cfg"><p class="rp-m">Para los lotes hace falta el token de la tarea de lotes (otra tarea programada, distinta de la tuya).</p><input data-k="purl" placeholder="URL …/fire"><input data-k="ptok" type="password" placeholder="sk-ant-oat01-…"><div class="rp-row"><span class="rp-sp"></span><button class="rp-pri" data-a="savecfgp">Conectar lotes</button></div></div>`}
      <b>Registro (${(r.reg||[]).length})</b><ul>${(r.reg||[]).slice(0,60).map(stRow).join('')||'<li class="rp-m">Sin reportes de probadores.</li>'}</ul>`}catch(e){p.innerHTML='<span class="rp-m">'+esc(e.message)+'</span>'}}
  async function tAdd(){const n=($('.rp-tn')||{}).value||'';if(!n.trim())return;await svc('tst',{add:n.trim()});prView()}
  async function tSet(k,c){await svc('tst',k==='toff'?{off:c}:{on:c});prView()}
  function tCopy(c){const l=location.origin+location.pathname+'?probador='+c;(navigator.clipboard?navigator.clipboard.writeText(l):Promise.reject()).then(()=>toast('Enlace copiado'),()=>prompt('Enlace del probador',l))}
  async function lote(){stt('Corriendo lote…',false,true);const j=await svc('lote',{});stt(j.ok?`Lote enviado (${j.n})`:j.skip==='vacio'?'No hay reportes nuevos':(j.error||j.skip||'?'),!j.ok&&!j.skip)}
  async function saveCfgp(){const j=await svc('cfgp',{url:($('[data-k=purl]')||{}).value||'',tok:($('[data-k=ptok]')||{}).value||''});if(j.error)stt(j.error==='url'?'La URL debe terminar en /fire':j.error==='tok'?'El token empieza con sk-ant-oat01-':j.error,true);else prView()}
  async function send(later){if(sr)dictStop();/* still recording: stop it and send with the audio (Stephan 22 dic) */if(mr){const r=mr;await new Promise(ok=>{const prev=r.onstop;r.onstop=ev=>{try{prev&&prev.call(r,ev)}finally{ok()}};try{r.stop()}catch(e){ok()}});await new Promise(ok=>setTimeout(ok,0))}const txt=$('textarea').value.trim();
    if(!txt&&!audio&&!att.length){stt('Escribí o grabá qué pasó',true);$('textarea').focus();return}
    o.querySelectorAll('.rp-acts button,.rp-pend button').forEach(b=>b.disabled=true);stt('Preparando…');
    const id=new Date(R.at).toLocaleString('sv-SE',{timeZone:'America/Costa_Rica'}).replace(/[-: ]/g,'').slice(0,12)+'_'+Math.random().toString(36).slice(2,5);
    try{const it={id,tester:tester()?tcode():'',later:!!later,txt,at:R.at,where:R.where,logs:R.logs.slice(-50),errs:R.errs.slice(-25),F:{},tries:0};
      if(cv)it.png=await new Promise(ok=>cv.toBlob(ok,'image/png'));
      if($('[data-a=rr]')&&$('[data-a=rr]').checked&&R.snap.length){it.secs=Math.round((R.snap[R.snap.length-1].timestamp-R.snap[0].timestamp)/1000);it.rr=await gz(JSON.stringify({v:1,at:R.at,w:innerWidth,h:innerHeight,events:R.snap}))}
      if(audio)it.audio=audio;
      if(att.length)it.att=att.map(f=>({n:f.name||'adjunto',b:f}));
      await qPut(it);close(later?'keep':'fly');toast(later?'Guardando en segundo plano…':'Enviando a Claude en segundo plano…');pump()}
    catch(e){stt('No se pudo preparar: '+(e&&e.message||e),true);o.querySelectorAll('.rp-acts button,.rp-pend button').forEach(b=>b.disabled=false)}}
}
/* ---------- background sending: reports wait in IndexedDB until they are fully sent ---------- */
const QDB='cr-rep-q';let qdb=null;
function qOpen(){return qdb||(qdb=new Promise((ok,no)=>{const r=indexedDB.open(QDB,1);r.onupgradeneeded=()=>r.result.createObjectStore('out',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}))}
async function qTx(mode,fn){const db=await qOpen();return new Promise((ok,no)=>{const t=db.transaction('out',mode);const st=t.objectStore('out');let out;const r=fn(st);if(r)r.onsuccess=()=>{out=r.result};t.oncomplete=()=>ok(out);t.onerror=()=>no(t.error)})}
const qPut=it=>qTx('readwrite',st=>st.put(it)),qDel=id=>qTx('readwrite',st=>st.delete(id)),qAll=()=>qTx('readonly',st=>st.getAll());
const b64=blob=>new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.readAsDataURL(blob)});
let pumping=false,lastErr='';
function walk(on,err){if(!bug)return;bug.classList.toggle('rp-walk',!!on);bug.classList.toggle('rp-err',!!err);bug.title=err?'No se pudo enviar: '+err+' (se reintenta solo; tocá para abrir)':on?'Enviando reporte en segundo plano…':'Enviar problema a Claude (Ctrl+Shift+E)'}
function done(){if(!bug||calm())return;bug.classList.remove('rp-ok');void bug.offsetWidth;bug.classList.add('rp-ok');setTimeout(()=>bug&&bug.classList.remove('rp-ok'),1300)}
async function sendOne(it){if(it.tester)return sendTester(it);const t=await tok();const d=await dir(t);const F=it.F||(it.F={});const ext=b=>/mp4/.test(b.type)?'m4a':/ogg/.test(b.type)?'ogg':'webm';
  if(it.png&&!F.captura){F.captura=await up(t,d,it.id+'_captura.png',it.png);await qPut(it)}
  if(it.rr&&!F.repeticion){F.repeticion=await up(t,d,it.id+'_repeticion.json.gz',it.rr);await qPut(it)}
  if(it.audio&&!F.voz){F.voz=await up(t,d,it.id+'_voz.'+ext(it.audio),it.audio);await qPut(it)}
  for(let i=0;i<(it.att||[]).length;i++){const k='adjunto'+(i+1);if(F[k])continue;const a=it.att[i],x=(/\.([a-z0-9]{2,5})$/i.exec(a.n)||[,(a.b.type||'').split('/')[1]||'bin'])[1];F[k]=await up(t,d,it.id+'_'+k+'.'+x.toLowerCase(),a.b);await qPut(it)}
  const text=[`REPORTE ${it.id} · ${it.later?'GUARDADO PARA APLICAR CON CONFIRMACIÓN':'APLICAR YA'} · ${new Date(it.at).toLocaleString('es-CR',{timeZone:'America/Costa_Rica'})}`,'',
    'Lo que escribió Stephan:',it.txt||'(nada escrito)','','Nota de voz (transcrita):','{{VOZ}}','','Dónde estaba:',it.where,'',
    `Archivos en Google Drive de Stephan › "Reportes para Claude" (carpeta ${d}): `+Object.entries(F).map(([k,v])=>`${k}=${v}`).join(' · ')+(F.repeticion?` (repetición rrweb de ~${it.secs||0}s, json gzip)`:''),'',
    'Últimos toques y teclas (hora CR, más reciente al final):',...it.logs.map(x=>`${hm(x.at)} ${x.k}: ${x.d}`),'',
    'Errores recientes:',...(it.errs.length?it.errs.map(x=>`${hm(x.at)} ${x.k}: ${x.d}`):['(ninguno)'])].join('\n');
  if(!it.sent){const j=await svc('send',{text,title:clip(it.txt,140)||'(nota de voz)',later:it.later,audio:it.audio?await b64(it.audio):undefined,amime:it.audio?it.audio.type:undefined});
    if(j.error)throw new Error(j.error==='nocfg'?'falta conectar el token':j.error==='full'?'hay 40 guardados; aplicá los pendientes':j.error+(j.detail?' · '+j.detail:''));
    it.sent=1;it.voz=j.voz||'';it.queued=j.queued||0;await qPut(it)}
  await up(t,d,it.id+'_reporte.txt',new Blob([text.replace('{{VOZ}}',it.voz||(it.audio?'(ver audio)':'(sin nota de voz)'))],{type:'text/plain'})).catch(()=>{});
  return it}
async function sendTester(it){const P_=P();if(!P_.base)throw new Error('sin servicio');
  const text=[`REPORTE ${it.id} · PROBADOR · ${new Date(it.at).toLocaleString('es-CR',{timeZone:'America/Costa_Rica'})}`,'','Lo que escribió:',it.txt||'(nada escrito)','','Nota de voz (transcrita):','{{VOZ}}','','Dónde estaba:',it.where,'',
    'Archivos en Drive › "Reportes de probadores" ({{ARCHIVOS}})'+(it.rr?` (repetición rrweb de ~${it.secs||0}s, json gzip)`:''),'','Últimos toques y teclas:',...it.logs.map(x=>`${hm(x.at)} ${x.k}: ${x.d}`),'','Errores recientes:',...(it.errs.length?it.errs.map(x=>`${hm(x.at)} ${x.k}: ${x.d}`):['(ninguno)'])].join('\n');
  const r=await fetch(P_.base.replace(/\/?$/,'/')+'claude/pr',{method:'POST',headers:{'Content-Type':'application/json','X-CR-Key':P_.key},body:JSON.stringify({code:it.tester,id:it.id,title:clip(it.txt,140),text,png:it.png?await b64(it.png):undefined,rr:it.rr?await b64(it.rr):undefined,audio:it.audio?await b64(it.audio):undefined,amime:it.audio?it.audio.type:undefined})});
  const j=await r.json().catch(()=>({error:'servicio '+r.status}));if(j.error)throw new Error(j.error==='code'?'tu enlace de probador ya no está activo':j.error==='drive'?'el servicio no puede guardar ahora':j.error);it.tested=1;return it}
async function pump(){if(pumping||!(own||tester()))return;pumping=true;let L=[];
  try{L=(await qAll()).sort((a,b)=>a.at-b.at);if(L.length)walk(true);
    for(const it of L){if(!navigator.onLine)throw new Error('sin señal');
      try{const r=await sendOne(it);await qDel(it.id);lastErr='';done();
        if(r.tested)toast('Reporte enviado. Gracias: lo vas a ver en "Mis reportes".');else if(r.later){toast(`Guardado para después (${r.queued||'+1'})`);refreshBadge()}else toast('Enviado a Claude. Te responde en el hilo del proyecto.')}
      catch(e){it.tries=(it.tries||0)+1;it.err=String(e&&e.message||e);await qPut(it).catch(()=>{});throw e}}
    walk(false)}
  catch(e){lastErr=String(e&&e.message||e);walk(false,lastErr)}
  pumping=false}
setInterval(()=>{if((own||tester())&&navigator.onLine)qAll().then(L=>{if(L.length)pump()}).catch(()=>{})},60000);
addEventListener('online',()=>{if(own||tester())pump()});
document.addEventListener('visibilitychange',()=>{if((own||tester())&&document.visibilityState==='visible')setTimeout(pump,800)});
function toast(t){const s=document.createElement('div');s.textContent=t;s.style.cssText='position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147482100;background:var(--card,#15302b);color:var(--ink,#F2EFE9);border:1px solid var(--line,#28433d);border-radius:12px;padding:10px 16px;font:14px Montserrat,system-ui,sans-serif;box-shadow:0 10px 30px #0006;transition:opacity .3s,transform .3s';
  document.body.append(s);if(!calm())s.animate([{transform:'translate(-50%,20px)',opacity:0},{transform:'translate(-50%,0)',opacity:1}],{duration:320,easing:'cubic-bezier(.3,1.5,.5,1)'});setTimeout(()=>{s.style.opacity='0';setTimeout(()=>s.remove(),350)},3800)}
async function refreshBadge(){try{const j=await svc('st');if(!j.error){ST={on:j.on,pend:j.pend||[],hint:j.hint};badge()}}catch(e){}}

addEventListener('keydown',e=>{if((own||tester())&&e.ctrlKey&&e.shiftKey&&!e.altKey&&(e.key==='E'||e.key==='e')){e.preventDefault();open()}},true);
async function boot(){if(!(await chkOwn())&&!tester()){if(bug){bug.remove();bug=null}stopRec();return}if(tester()){mkBug();startRec();setTimeout(pump,6000);return}
  mkBug();startRec();setTimeout(refreshBadge,4000);setTimeout(pump,6000)}
hook();
addEventListener('load',()=>setTimeout(boot,1200));
addEventListener('storage',e=>{if(e.key==='cr-off-auth'||e.key==='cr-off-me')boot()});
self.__crRep={open,boot,stopRec,startRec,events:()=>SEG.flat()};
})();
