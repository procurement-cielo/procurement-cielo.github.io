/* Cieloroto: activity stats for the owner (installed app only).
   Counts, per person and day, active time in the app, time per section, buttons used and items saved.
   Nothing is read outside the app: no typed text, no screen, no location. Totals go to the service
   (worker /uso); only the owner's Google account can read them back (Ajustes › Ver uso, PIN). */
(function(){
if(self.__crExt)return;
const P=()=>self.__crPush||{};
const TZ='America/Costa_Rica',IDLE=90e3,TICK=15e3,GAP=30*60e3,FLUSH=60e3;
const OWN_H='ee775b56d13d86b68d784fa190ebb2deefedc316221b48cfc229661767f42137';
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){return null}};
const me=()=>LS('cr-off-auth')?LS('cr-off-me'):null;
const day=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:TZ});
const ver=()=>(self.__crVer||{}).v||'';
const tab=()=>{const h=location.hash.slice(1);
  if(!h)return 'inicio';if(h==='revisiones')return 'lista';if(h==='ajustes')return 'ajustes';if(h==='tareas')return 'gotero';if(h==='mail')return 'mail';
  if(h==='matrices'||h.startsWith('m-'))return 'matrices';if(h==='hojas'||h.startsWith('h-'))return 'hojas';if(h.startsWith('i-'))return 'inspeccion';
  if(h.startsWith('r-')||h.startsWith('ref-'))return 'revision';return 'otro'};

/* pending totals, kept until the service has them: {day:{a,t:{},c:{},l:{},w:{},s:{sid:[a,b]}}} */
let B={};try{B=JSON.parse(LS('cr-ac-b')||'{}')||{}}catch(e){B={}}
const save=()=>LS('cr-ac-b',JSON.stringify(B));
const bk=t=>{const d=day(t);return B[d]||(B[d]={a:0,t:{},c:{},l:{},w:{},s:{}})};
let S=null;try{S=JSON.parse(LS('cr-ac-s')||'null')}catch(e){}
const ses=now=>{if(!S||now-S.b>GAP||day(S.a)!==day(now))S={id:now.toString(36)+Math.random().toString(36).slice(2,5),a:now,b:now};S.b=now;LS('cr-ac-s',JSON.stringify(S));bk(now).s[S.id]=[S.a,S.b]};
let lastIn=Date.now(),tickAt=Date.now();
const vis=()=>document.visibilityState==='visible';
function poke(){const n=Date.now();if(!me())return;if(n-lastIn>=IDLE)tickAt=n;lastIn=n;ses(n)}
['pointerdown','keydown','wheel','touchstart'].forEach(e=>addEventListener(e,poke,{capture:true,passive:true}));
setInterval(()=>{const n=Date.now(),dt=Math.min(n-tickAt,TICK*2);tickAt=n;
  if(!me()||!vis()||n-lastIn>IDLE)return;
  const b=bk(n),s=Math.round(dt/1000),k=tab();b.a+=s;b.t[k]=(b.t[k]||0)+s;ses(n);save()},TICK);

/* buttons: by id / data attribute, with the visible name for the panel */
const clip=(x,n)=>String(x||'').replace(/\s+/g,' ').trim().slice(0,n);
addEventListener('click',e=>{if(!me())return;const el=e.target.closest&&e.target.closest('button,a[href],[data-a],[data-tool],[role=button],.chip,summary');if(!el)return;
  if(el.closest('#crUso'))return;
  const ds=el.dataset||{};let key=el.id?'#'+el.id:ds.tool?'tool:'+ds.tool:ds.a?'a:'+ds.a:'';
  const name=clip(el.getAttribute('aria-label')||el.title||el.textContent,40);
  if(!key){if(!name||name.length>28)return;key='t:'+name}
  key=tab()+'|'+clip(key,60);const b=bk(Date.now());if(!(key in b.c)&&Object.keys(b.c).length>400)return;
  b.c[key]=(b.c[key]||0)+1;if(name)b.l[key]=name;save()},{capture:true,passive:true});

/* saved items: what kind (comments, reviews, tasks…) and whether new, edited or deleted */
addEventListener('cr-w',e=>{if(!me())return;const d=e.detail||{},p=String(d.p||'').split('/');const c=p[0]==='data'?p[1]:p[0];if(!c)return;
  const k=clip(c,30)+':'+(d.k||'e'),b=bk(Date.now());b.w[k]=(b.w[k]||0)+1;save()});

/* send */
let busy=false;
async function flush(keep){const u=me(),p=P();if(busy||!u||!p.base||!navigator.onLine)return;const days=Object.keys(B);if(!days.length)return;
  const snap=JSON.stringify(B);busy=true;
  try{const r=await fetch(p.base.replace(/\/?$/,'/')+'uso/put',{method:'POST',keepalive:!!keep,headers:{'Content-Type':'application/json','X-CR-Key':p.key},body:JSON.stringify({u,dev:p.dev?p.dev():'',v:ver(),b:B})});
    if(r.ok){if(JSON.stringify(B)===snap)B={};else{const old=JSON.parse(snap);for(const d in old)sub(B[d],old[d])}save()}}catch(e){}
  busy=false;
  const cut=day(Date.now()-21*864e5);for(const d in B)if(d<cut)delete B[d]}
function sub(a,o){if(!a||!o)return;a.a=Math.max(0,a.a-o.a);for(const f of ['t','c','w'])for(const k in o[f])if(a[f][k]!=null){a[f][k]-=o[f][k];if(a[f][k]<=0)delete a[f][k]}}
setInterval(()=>flush(false),FLUSH);
document.addEventListener('visibilitychange',()=>{if(!vis())flush(true);else{tickAt=Date.now()}});
addEventListener('pagehide',()=>flush(true));

/* ---------- owner panel ---------- */
async function sha(t){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
let own=false;
async function chkOwn(){const m=(LS('cr-off-auth')||LS('cr-off-mail')||'').trim().toLowerCase();own=!!m&&me()===(self.__crBoss||'stephan')&&await sha(m).catch(()=>'')===OWN_H;return own}
function link(){const st=document.getElementById('set');if(!st||!own||st.querySelector('#crUsoL'))return;
  const a=document.createElement('p');a.id='crUsoL';a.innerHTML='<button type="button">Ver uso</button>';st.append(a);a.querySelector('button').onclick=pin}
addEventListener('load',async()=>{await chkOwn();const st=document.getElementById('set');if(st){new MutationObserver(link).observe(st,{childList:true});link()}});

const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const css=`#crUsoL{margin:40px 0 8px;text-align:center}#crUsoL button{background:none;border:0;color:var(--line,#28433d);font:12px Montserrat,system-ui,sans-serif;cursor:pointer;opacity:.7}
#crUso{position:fixed;inset:0;z-index:2147482000;background:var(--bg,#0f2420);color:var(--ink,#F2EFE9);overflow:auto;font:14px/1.45 Montserrat,system-ui,sans-serif}
#crUso .w{max-width:1100px;margin:0 auto;padding:18px 16px 60px}#crUso h1{font-size:22px;margin:0}#crUso .hd{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px}
#crUso .hd .sp{flex:1}#crUso button,#crUso select{font:inherit;border-radius:9px;border:1px solid var(--line,#28433d);background:var(--card,#15302b);color:inherit;padding:7px 12px;cursor:pointer}
#crUso button.x{background:#8F4F3B;border-color:#8F4F3B;color:#F2EFE9}#crUso .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px}
#crUso .c{background:var(--card,#15302b);border:1px solid var(--line,#28433d);border-radius:14px;padding:14px}#crUso .c h2{font-size:17px;margin:0 0 2px}
#crUso .m{color:#8a8f8c;font-size:12px}#crUso .k{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:10px 0}#crUso .k b{display:block;font-size:18px}
#crUso .bars{display:flex;align-items:flex-end;gap:2px;height:60px;margin:8px 0 2px;border-bottom:1px solid var(--line,#28433d)}#crUso .bars i{flex:1;background:#8F4F3B;border-radius:2px 2px 0 0;min-height:1px}#crUso .bars i.z{background:var(--line,#28433d)}
#crUso table{width:100%;border-collapse:collapse;font-size:13px;margin-top:6px}#crUso td{padding:3px 0;border-top:1px solid var(--line,#28433d)}#crUso td:last-child{text-align:right;white-space:nowrap}
#crUso details{margin-top:8px}#crUso summary{cursor:pointer;font-weight:600}#crUso .pin{max-width:280px;margin:18vh auto;text-align:center}#crUso .pin input{font:22px monospace;letter-spacing:8px;width:150px;text-align:center;padding:8px;border-radius:10px;border:1px solid var(--line,#28433d);background:var(--card,#15302b);color:inherit}
#crUso .er{color:#e98a6f;margin-top:10px}`;
function shell(){let o=document.getElementById('crUso');if(o)o.remove();if(!document.getElementById('crUsoCss')){const s=document.createElement('style');s.id='crUsoCss';s.textContent=css;document.head.append(s)}
  o=document.createElement('div');o.id='crUso';document.body.append(o);
  const k=e=>{if(e.key==='Escape'){o.remove();removeEventListener('keydown',k)}};addEventListener('keydown',k);return o}
function pin(){const o=shell();o.innerHTML='<div class="pin"><p>PIN</p><input type="password" inputmode="numeric" maxlength="8" autocomplete="off"><div style="margin-top:12px;display:flex;gap:8px;justify-content:center"><button type="button" data-c>Cancelar</button><button type="button" class="x" data-ok>Entrar</button></div><div class="er"></div></div>';
  const i=o.querySelector('input');i.focus();const go=()=>{if(i.value==='1234')panel(o,30);else{o.querySelector('.er').textContent='PIN incorrecto';i.value='';i.focus()}};
  o.querySelector('[data-ok]').onclick=go;i.onkeydown=e=>{if(e.key==='Enter')go()};o.querySelector('[data-c]').onclick=()=>o.remove()}

const SEC={inicio:'Inicio',lista:'Lista de revisiones',revision:'Revisión de planos',gotero:'Gotero',mail:'Mail',matrices:'Matrices',hojas:'Hojas',inspeccion:'Inspección',ajustes:'Ajustes',otro:'Otro'};
const COL={marks:'Marcas y comentarios',items:'Comentarios',reviews:'Revisiones',tasks:'Tareas Gotero',notes:'Notas',obs:'Observaciones',insp:'Inspecciones',handoffs:'Envíos',suggestions:'Sugerencias',sheets:'Hojas',shr:'Filas de hojas',mtx:'Matrices',mxv:'Matrices (valores)',mxp:'Matrices (proyectos)',users:'Perfil',live:'Revisión en vivo'};
const KND={n:'Creó',e:'Editó',d:'Borró'};
const hrs=s=>{s=Math.round(s/60);return s<60?s+' min':Math.floor(s/60)+' h '+String(s%60).padStart(2,'0')};
const nameOf=id=>{try{const p=self.__crOffline&&__crOffline.DOCS.get('data/users/'+id+'/perfil');if(p&&p.name)return p.name}catch(e){}const t=(self.__crTeam||[]).find(x=>x.id===id);return t?t.name:id};
const when=t=>t?new Date(t).toLocaleString('es-CR',{timeZone:TZ,weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'—';

async function panel(o,n){
  o.innerHTML='<div class="w"><div class="hd"><h1>Uso de la app</h1><span class="sp"></span><select data-r><option value="7">Últimos 7 días</option><option value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option><option value="365">Último año</option></select><button type="button" class="x" data-c>Cerrar</button></div><div data-b class="m">Cargando…</div></div>';
  const r=o.querySelector('[data-r]');r.value=String(n);r.onchange=()=>panel(o,+r.value);o.querySelector('[data-c]').onclick=()=>o.remove();
  const box=o.querySelector('[data-b]');
  try{await flush(false)}catch(e){}
  let j;try{const p=P(),sy=self.__crSync;if(!sy||!sy.drv||!sy.drv.tok)throw new Error('Abre la app instalada con tu cuenta de Google.');
    const t=await sy.drv.tok();const from=day(Date.now()-(n-1)*864e5),to=day(Date.now());
    const res=await fetch(p.base.replace(/\/?$/,'/')+'uso/ver?'+new URLSearchParams({from,to}),{headers:{'X-CR-Key':p.key,Authorization:'Bearer '+t}});
    if(res.status===403)throw new Error('Esta cuenta de Google no tiene acceso.');if(!res.ok)throw new Error('El servicio no respondió ('+res.status+').');j=await res.json()}
  catch(e){box.innerHTML='<div class="er">'+esc(e.message||e)+'</div>';return}
  const days=[];for(let i=n-1;i>=0;i--)days.push(day(Date.now()-i*864e5));
  const U={};for(const x of j.rows||[]){const u=U[x.u]||(U[x.u]={a:0,d:{},t:{},c:{},l:{},w:{},s:0,sl:0,last:0,v:''});const r=x.r;
    u.a+=r.a||0;u.d[x.day]=(u.d[x.day]||0)+(r.a||0);for(const f of ['t','c','w'])for(const k in r[f]||{})u[f][k]=(u[f][k]||0)+r[f][k];Object.assign(u.l,r.l||{});
    for(const k in r.s||{}){const [a,b]=r.s[k];u.s++;u.sl+=Math.max(0,b-a);(u.ss||(u.ss=[])).push([a,b])}if((r.last||0)>u.last){u.last=r.last;u.v=r.v||''}}
  for(const x of j.users||[])if(U[x.u]&&x.last>U[x.u].last){U[x.u].last=x.last;U[x.u].v=x.v||U[x.u].v}
  const ids=Object.keys(U).sort((a,b)=>U[b].a-U[a].a);
  if(!ids.length){box.innerHTML='<p class="m">Todavía no hay datos en este periodo. Se empiezan a juntar desde que cada persona abre la versión nueva de la app.</p>';return}
  const top=(m,lab,k=8)=>Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,k).map(([x,v])=>`<tr><td>${esc(lab(x))}</td><td>${typeof v==='string'?v:v}</td></tr>`).join('');
  const actLab=(u,k)=>{const [s,b]=k.split('|');return (u.l[k]||b.replace(/^(#|t:|a:|tool:)/,''))+' · '+(SEC[s]||s)};
  box.className='';box.innerHTML='<div class="g">'+ids.map(id=>{const u=U[id],da=days.filter(d=>u.d[d]>0).length,mx=Math.max(...days.map(d=>u.d[d]||0),1);
    const secT=Object.fromEntries(Object.entries(u.t).map(([k,v])=>[k,v]));
    return `<div class="c"><h2>${esc(nameOf(id))}</h2><div class="m">Última vez: ${esc(when(u.last))}${u.v?' · v'+esc(u.v):''}</div>
    <div class="k"><div><b>${hrs(u.a)}</b><span class="m">activo</span></div><div><b>${da}</b><span class="m">días de ${n}</span></div><div><b>${u.s}</b><span class="m">sesiones</span></div><div><b>${da?hrs(u.a/da):'—'}</b><span class="m">por día usado</span></div></div>
    <div class="bars" title="Tiempo activo por día">${days.map(d=>`<i class="${u.d[d]?'':'z'}" style="height:${Math.round(100*(u.d[d]||0)/mx)}%" title="${d}: ${hrs(u.d[d]||0)}"></i>`).join('')}</div><div class="m" style="display:flex;justify-content:space-between"><span>${days[0]}</span><span>${days[days.length-1]}</span></div>
    <details open><summary>Dónde pasa el tiempo</summary><table>${Object.entries(secT).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<tr><td>${esc(SEC[k]||k)}</td><td>${hrs(v)} · ${Math.round(100*v/Math.max(u.a,1))}%</td></tr>`).join('')}</table></details>
    <details><summary>Sesiones recientes</summary><table>${(u.ss||[]).sort((x,y)=>y[0]-x[0]).slice(0,12).map(([a,b])=>`<tr><td>${esc(when(a))} – ${esc(new Date(b).toLocaleTimeString('es-CR',{timeZone:TZ,hour:'numeric',minute:'2-digit'}))}</td><td>${hrs((b-a)/1000)}</td></tr>`).join('')||'<tr><td class="m">Nada</td><td></td></tr>'}</table><div class="m">Una sesión = desde que abre la app hasta que la deja más de 30 min sin usar.</div></details>
    <details><summary>Lo que guardó</summary><table>${top(u.w,k=>{const [c,t]=k.split(':');return (KND[t]||t)+': '+(COL[c]||c).toLowerCase()},12)||'<tr><td class="m">Nada</td><td></td></tr>'}</table></details>
    <details><summary>Botones que más usa</summary><table>${top(u.c,k=>actLab(u,k),15)||'<tr><td class="m">Nada</td><td></td></tr>'}</table></details></div>`}).join('')+'</div><p class="m" style="margin-top:14px">Tiempo activo = la app abierta en pantalla y con uso (toque, clic, teclado o desplazamiento) en el último minuto y medio. Horario de Costa Rica.</p>'}

self.__crAct={flush,own:()=>own};
})();
