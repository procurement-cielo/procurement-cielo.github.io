self.__crVer={"v": "7.73", "d": "19 dic", "n": ["Dibujo: todos los muebles y objetos de la biblioteca ahora son modelos 3D en isométrico (sofás, sillas, mesas, camas, cocina, baño, lavandería, árboles, personas, autos y luces), se giran con la manija redonda o con Girar 90°; puertas y ventanas en isométrico se estiran con sus puntos azules o con medidas exactas (ancho, alto y altura del piso); imán de paredes en isométrico (extremos, bordes y centro); tocar con el dedo la línea de corte vuelve a abrir sus opciones; deshacer guarda muchos más pasos, también en sombras.", "Dibujo: techos paramétricos (Techos en la biblioteca: 2 aguas, 4 aguas, 1 agua o plano, con pendiente y altura del alero; se ven en planta, alzado, corte e isométrico y dan sombra), estudio de sol en GIF (Sol y clima › Estudio de sol en GIF, cada media hora del día elegido), IA: boceto → paredes (lee tu planta dibujada a mano y la convierte en paredes, puertas y ventanas) y Enviar a Revit (DXF en centímetros con capas de muros, puertas, ventanas, mobiliario y recintos).", "Dibujo: el corte se arma solo desde la planta (muros cortados achurados con su dintel donde hay puerta o ventana, paredes en vista con sus ventanas, muebles vinculados y losa; ⋯ › Armar desde la planta lo rehace). Y nuevo ⋯ › Isométrico vinculado en una planta: arma el isométrico con paredes, puertas, ventanas y muebles a una escala donde cabe todo, y se actualiza solo cuando cambias la planta.", "Dibujo: selección múltiple (con la herramienta de muebles arrastra un lazo sobre el papel; luego mueve, gira, alinea, espacia, repite, duplica o borra todo junto), repetir en serie, cotas automáticas de paredes con puertas y ventanas, recintos con nombre, m² y acabado de piso, cuadros de puertas, ventanas, mobiliario y recintos con descarga a Excel, y lámina en PDF a tamaño real con cajetín, escala gráfica y norte (todo en ⋯).", "Dibujo: norte. En ⋯ › Norte pones una flecha de norte clara; gírala con el punto redondo y el sol y las sombras usan ese norte (y si cambias el norte en Sol y clima, la flecha gira sola). Además, las sombras se calculan unas 2–3 veces más rápido y el dibujo libera memoria al cerrarlo, para que la app no se trabe."]};
/* Cieloroto: version label (bottom right) and automatic updates.
   When a new version is published it installs by itself on every device (phone, iPad, PC, Android app):
   the app looks for it on open, when it comes back to the screen, when the signal returns and every 15 min,
   and switches to it at a safe moment: while the app is in the background, or after 20 s without touching it,
   never with a window open, text being typed, a drawing still saving or a live review with others. */
(function(){
const V=self.__crVer||{v:'?',d:''};
let pend=false,newV='',since=0,timer=0,toastT=0,act=Date.now(),down=false;
function paint(){let e=document.getElementById('crVer');if(!e){e=document.createElement('button');e.type='button';e.id='crVer';document.body.appendChild(e);
  e.onclick=async()=>{if(pend){apply(true);return}e.textContent='Buscando actualización…';await check();setTimeout(()=>{if(!pend)e.textContent=lab()},2500)}}
  if(!pend)e.textContent=lab()}
const lab=()=>'Versión '+V.v+(V.d?' · '+V.d:'');
const st=document.createElement('style');st.textContent=`#crVer{position:fixed;right:10px;bottom:6px;z-index:8000;background:none;border:0;padding:2px 4px;font:11px/1.2 system-ui,sans-serif;color:#8a8f8c;opacity:.75;cursor:pointer}#crVer.up{background:#1E7A46;color:#fff;opacity:1;border-radius:14px;padding:7px 12px;font-weight:600;box-shadow:0 4px 14px #0004}@media print{#crVer,#crUpd{display:none}}
#crUpd{position:fixed;left:50%;bottom:22px;z-index:2147483001;transform:translateX(-50%);display:flex;align-items:center;gap:12px;background:#0D1F1C;color:#F2EFE9;border-radius:999px;padding:10px 18px 10px 12px;font:600 14px/1.2 Montserrat,system-ui,sans-serif;box-shadow:0 10px 30px #0006;cursor:pointer;max-width:calc(100vw - 24px);overflow:hidden}
#crUpd small{display:block;font-weight:500;font-size:11px;opacity:.7;margin-top:2px}
#crUpd .cu-ic{position:relative;width:30px;height:30px;flex:none}#crUpd .cu-ic svg{position:absolute;inset:0;width:30px;height:30px}
#crUpd .cu-ring{fill:none;stroke:#F2EFE933;stroke-width:2.5}#crUpd .cu-run{fill:none;stroke:#B5533C;stroke-width:2.5;stroke-linecap:round;stroke-dasharray:82;stroke-dashoffset:82;transform:rotate(-90deg);transform-origin:15px 15px}
#crUpd .cu-drop{fill:#F2EFE9;transform-origin:15px 21px}
#crUpd .cu-bar{position:absolute;left:0;bottom:0;height:3px;background:#B5533C;width:0}
#crVeil{position:fixed;inset:0;z-index:2147483000;background:#0D1F1C;opacity:0;pointer-events:none}
@media (prefers-reduced-motion:no-preference){
#crUpd{animation:cuIn .5s cubic-bezier(.34,1.56,.64,1) both}#crUpd.out{animation:cuOut .3s ease-in both}
#crUpd.go .cu-run{animation:cuRun var(--cu-ms,3s) linear forwards}#crUpd.go .cu-bar{animation:cuBar var(--cu-ms,3s) linear forwards}
#crUpd .cu-drop{animation:cuDrop 1.1s cubic-bezier(.5,0,.5,1) infinite}
#crVeil.on{animation:cuVeil .45s ease-in forwards}
#crVer.up{animation:cuPulse 2.4s ease-in-out infinite}
#crVer.done{animation:cuDone .9s cubic-bezier(.34,1.56,.64,1) both}}
@keyframes cuIn{from{opacity:0;transform:translate(-50%,30px) scale(.9)}to{opacity:1;transform:translate(-50%,0)}}
@keyframes cuOut{to{opacity:0;transform:translate(-50%,20px) scale(.95)}}
@keyframes cuRun{to{stroke-dashoffset:0}}@keyframes cuBar{to{width:100%}}
@keyframes cuDrop{0%{transform:translateY(-9px) scale(.6);opacity:0}35%{opacity:1}70%{transform:translateY(0) scale(1,1)}82%{transform:translateY(0) scale(1.35,.6)}100%{transform:translateY(0) scale(1.6,.2);opacity:0}}
@keyframes cuVeil{to{opacity:.55}}
@keyframes cuPulse{0%,100%{box-shadow:0 4px 14px #0004,0 0 0 0 #1E7A4677}50%{box-shadow:0 4px 14px #0004,0 0 0 8px #1E7A4600}}
@keyframes cuDone{0%{transform:scale(.6);background:#1E7A46;color:#fff;opacity:1}60%{transform:scale(1.08)}100%{transform:none}}`;document.head.appendChild(st);
addEventListener('load',paint);
const reg=async()=>{try{return 'serviceWorker' in navigator?await navigator.serviceWorker.getRegistration():null}catch(e){return null}};
let lastChk=0;
async function check(){if(!navigator.onLine)return;lastChk=Date.now();const r=await reg();if(r)try{await r.update()}catch(e){}}

/* is it safe to restart the app right now? */
const vis=e=>!!(e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
function busy(hard){
  if(down)return true;
  const a=document.activeElement;
  if(a&&(a.isContentEditable||a.tagName==='TEXTAREA'||(a.tagName==='INPUT'&&!/^(button|checkbox|radio|range|color|file|submit|reset)$/i.test(a.type))))return true;
  if([...document.querySelectorAll('.modal:not([hidden]),dialog[open],.drawer:not([hidden])')].some(vis))return true;
  if([...document.querySelectorAll('textarea')].some(t=>t.value!==t.defaultValue&&t.value.trim()))return true;
  try{if(self.__crBusy&&self.__crBusy())return true}catch(e){}
  try{if(self.__crExtBusy&&self.__crExtBusy())return true}catch(e){}
  if(!hard){ // soft: still uploading to the team (the changes are kept on the device either way)
    try{const p=document.getElementById('syncPill'),b=p&&p.shadowRoot&&p.shadowRoot.querySelector('.pill.busy');if(b&&navigator.onLine&&Date.now()-since<6e5)return true}catch(e){}}
  return false}

function apply(now){
  if(!pend)return;
  if(now){go(900);return}
  if(document.visibilityState==='hidden'){if(!busy(true))reload();return}
  if(busy(false)||Date.now()-act<20000)return;
  toast()}
function reload(){try{sessionStorage.setItem('cr-upd-auto',newV||'1')}catch(e){}location.reload()}
function go(ms){const v=document.getElementById('crVeil')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'crVeil'}));v.classList.add('on');setTimeout(reload,ms>400?450:0)}
/* a 3 s heads-up with a little drop; touching anything waits for the next quiet moment */
function toast(){if(document.getElementById('crUpd'))return;
  const ms=3200,d=document.createElement('div');d.id='crUpd';d.setAttribute('role','status');d.style.setProperty('--cu-ms',ms+'ms');
  d.innerHTML=`<span class="cu-ic"><svg viewBox="0 0 30 30" aria-hidden="true"><circle class="cu-ring" cx="15" cy="15" r="13"/><circle class="cu-run" cx="15" cy="15" r="13"/><path class="cu-drop" d="M15 9c2.6 3.1 4 5.3 4 7.2a4 4 0 0 1-8 0c0-1.9 1.4-4.1 4-7.2z"/></svg></span><span>Actualizando la app${newV?' a la versión '+newV.replace(/[<>&]/g,''):''}…<small>Toca para esperar</small></span><span class="cu-bar"></span>`;
  document.body.appendChild(d);requestAnimationFrame(()=>d.classList.add('go'));
  const stop=()=>{clearTimeout(toastT);d.classList.add('out');setTimeout(()=>d.remove(),300);act=Date.now()};
  d.onclick=e=>{e.stopPropagation();stop()};
  toastT=setTimeout(()=>{if(busy(false)||Date.now()-act<ms-200){stop();return}go(ms)},ms)}

/* any touch, click or key counts as "someone is using it" */
const poke=()=>{act=Date.now();const t=document.getElementById('crUpd');if(t&&!t.classList.contains('out')){clearTimeout(toastT);t.classList.add('out');setTimeout(()=>t.remove(),300)}};
['keydown','wheel','input'].forEach(k=>addEventListener(k,poke,{capture:true,passive:true}));
addEventListener('pointerdown',e=>{down=true;if(!(e.target.closest&&e.target.closest('#crUpd')))poke()},{capture:true,passive:true});
['pointerup','pointercancel'].forEach(k=>addEventListener(k,()=>{down=false;act=Date.now()},{capture:true,passive:true}));

if('serviceWorker' in navigator){
  // the new version took over (sw.js skipWaiting + clients.claim): switch to it at the next safe moment
  let had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',async()=>{if(!had){had=true;return}if(pend)return;pend=true;since=Date.now();
    try{const t=await (await fetch('ver.js',{cache:'no-store'})).text();const m=t.match(/"v"\s*:\s*"([^"]+)"/);if(m&&m[1]!==V.v)newV=m[1]}catch(e){}
    const e=document.getElementById('crVer');if(e){e.classList.add('up');e.textContent='✨ Nueva versión'+(newV?' '+newV:'')+' · se instala sola'}
    clearInterval(timer);timer=setInterval(()=>apply(false),4000);apply(false)});
  // look for updates: on open, when the app comes back, when the signal returns, and every 15 minutes
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(pend&&!busy(true))return reload();check()}else if(pend)apply(false)});
  addEventListener('pageshow',e=>{if(e.persisted)check()});
  addEventListener('online',check);addEventListener('focus',()=>{if(Date.now()-lastChk>6e4)check()});
  addEventListener('load',()=>setTimeout(check,8000));
  setInterval(()=>{if(document.visibilityState==='visible')check()},15*60000);
}
/* just updated by itself: the version label pops in green for a moment */
let was=null;try{was=sessionStorage.getItem('cr-upd-auto');sessionStorage.removeItem('cr-upd-auto')}catch(e){}
if(was)addEventListener('load',()=>setTimeout(()=>{const e=document.getElementById('crVer');if(!e)return;e.textContent='✓ App actualizada · '+V.v;e.classList.add('up','done');setTimeout(()=>{e.classList.remove('up','done');e.textContent=lab()},4000)},300));
})();

/* what's new popup removed (Stephan, 17 dic): updates install silently; keep marking the version as seen */
try{localStorage.setItem('cr-ver-seen',(self.__crVer||{}).v||'')}catch(e){}
