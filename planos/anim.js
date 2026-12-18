/* Cieloroto: animaciones (versión de prueba).
   Una sola capa encima de la app: no cambia cómo funciona nada, solo cómo se mueve.
   - pestañas de arriba: cada ícono tiene su gesto (la gota cae y sale otra, el sobre se va y vuelve…)
   - píldora que se desliza a la pestaña activa
   - pantallas, ventanas, menús, paneles y avisos entran y salen con suavidad
   - deslizar un correo: al soltarlo vuelve con rebote; si lo mandas al Gotero, una gota vuela a la pestaña
   - marcar una tarea hecha: el cuadro salta y salpican gotitas
   Respeta "reducir movimiento" del sistema. Se apaga con localStorage cr-anim=0. */
(function(){
'use strict';
if(window.__crAnim)return;window.__crAnim=1;
let off=false;try{off=localStorage.getItem('cr-anim')==='0'}catch(e){}
const RM=matchMedia('(prefers-reduced-motion: reduce)');
if(off)return;
const on=()=>!RM.matches;

/* ---------- resorte: genera la curva de un resorte real (con rebote) ---------- */
const SPR={};
function spring(k,c){const key=k+'/'+c;if(SPR[key])return SPR[key];
  let x=0,v=0,t=0;const dt=1/240,pts=[0];
  while(t<2.5){const a=-k*(x-1)-c*v;v+=a*dt;x+=v*dt;t+=dt;pts.push(x);if(t>.25&&Math.abs(x-1)<.0015&&Math.abs(v)<.02)break}
  const n=Math.min(48,pts.length-1),out=[];for(let i=0;i<=n;i++)out.push(pts[Math.round(i*(pts.length-1)/n)]);out[n]=1;
  return SPR[key]={p:out,ms:Math.round(t*1000)}}
/* anima el elemento con un resorte: f(p) devuelve el estilo para el progreso p (0→1, puede pasarse) */
function sp(el,f,o){if(!el||!el.animate||!on())return null;o=o||{};const s=spring(o.k||220,o.c||16);
  try{return el.animate(s.p.map(p=>f(p)),{duration:s.ms*(o.slow||1),delay:o.delay||0,easing:'linear',fill:o.fill||'none'})}catch(e){return null}}
const lerp=(a,b,p)=>a+(b-a)*p;

/* ---------- estilos ---------- */
const css=`
@media (prefers-reduced-motion:no-preference){
:root{--an-out:cubic-bezier(.2,.8,.2,1);--an-pop:cubic-bezier(.34,1.56,.64,1)}
/* pantallas al cambiar de pestaña */
main:not([hidden]):not(#rv){animation:anView .32s var(--an-out) both}
main#rv:not([hidden]){animation:anFade .25s ease-out both}
@keyframes anView{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes anFade{from{opacity:0}to{opacity:1}}
/* ventanas */
.modal:not([hidden]){animation:anFade .2s ease-out both}
.modal:not([hidden])>.mbox{animation:anBox .42s var(--an-pop) both}
@keyframes anBox{from{opacity:0;transform:translateY(18px) scale(.94)}to{opacity:1;transform:none}}
.an-out.modal{animation:anFadeOut .22s ease-in both!important}
.an-out.modal>.mbox{animation:anBoxOut .22s ease-in both!important}
@keyframes anFadeOut{to{opacity:0}}
@keyframes anBoxOut{to{opacity:0;transform:translateY(10px) scale(.96)}}
/* paneles laterales */
.drawer:not([hidden]){animation:anDrawer .45s var(--an-out) both}
@keyframes anDrawer{from{transform:translateX(105%)}to{transform:none}}
.an-out.drawer{animation:anDrawerOut .26s ease-in both!important}
@keyframes anDrawerOut{to{transform:translateX(105%)}}
/* menús */
.memenu:not([hidden]),.lmenu:not([hidden]),.ctxm{animation:anMenu .26s var(--an-pop) both;transform-origin:top right}
.ctxm{transform-origin:top left}
@keyframes anMenu{from{opacity:0;transform:scale(.9) translateY(-6px)}to{opacity:1;transform:none}}
.an-out.memenu,.an-out.lmenu{animation:anMenuOut .16s ease-in both!important}
@keyframes anMenuOut{to{opacity:0;transform:scale(.95) translateY(-4px)}}
/* aviso de abajo */
#toast:not([hidden]){animation:anToast .5s var(--an-pop) both}
@keyframes anToast{from{opacity:0;transform:translateX(-50%) translateY(24px) scale(.92)}to{opacity:1;transform:translateX(-50%)}}
.an-out#toast{animation:anToastOut .22s ease-in both!important}
@keyframes anToastOut{to{opacity:0;transform:translateX(-50%) translateY(14px) scale(.96)}}
#crNews,.tut:not([hidden]){animation:anBox .5s var(--an-pop) both}
/* botones: se hunden un poquito al tocarlos y vuelven con rebote */
.btn,.tb,.chip,.nav a,.sugbtn,#crVer{transition:transform .35s var(--an-pop),background-color .2s,box-shadow .2s,color .2s}
.btn:active:not(:disabled),.tb:active,.chip:active,.sugbtn:active{transform:scale(.94);transition-duration:.08s}
.btn.pri:hover:not(:disabled){box-shadow:0 4px 14px #0002}
/* listas: entran en cascada solo al cambiar de pantalla */
body.an-enter .tkrow,body.an-enter .mlrow,body.an-enter .rvlist>*,body.an-enter .tkgrp,body.an-enter .card,body.an-enter .dbcard{animation:anRow .42s var(--an-out) both}
${Array.from({length:14},(_,i)=>`body.an-enter :is(.tkrow,.mlrow,.rvlist>*,.tkgrp,.card,.dbcard):nth-child(${i+2}){animation-delay:${(i+1)*28}ms}`).join('')}
body.an-enter :is(.tkrow,.mlrow,.rvlist>*,.tkgrp,.card,.dbcard):nth-child(n+16){animation-delay:420ms}
@keyframes anRow{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
/* detalle que se abre al tocar (tarea, correo) */
body.an-open .tkdet,body.an-open .mlview{animation:anSide .36s var(--an-out) both}
@keyframes anSide{from{opacity:0;transform:translateX(14px)}to{opacity:1;transform:none}}

/* Inicio: puerta y luz */
#navHome svg path{transform-box:view-box}
#navHome .hdoor{transform-origin:6.8px 13.6px;transition:transform .5s var(--an-pop)}
#navHome .an-light{opacity:0;transition:opacity .4s .15s}
#navHome.an-open .hdoor{transform:scaleX(.35) skewY(-8deg)}
#navHome.an-open .an-light{opacity:.35}
/* Equipo: las dos personas se saludan; adentro las tarjetas entran en cascada, los anillos se llenan y los semáforos laten */
#navEq svg *{transform-box:fill-box}
#navEq .an-p1,#navEq .an-p2{transform-origin:50% 100%;transition:transform .45s var(--an-pop)}
#navEq.an-open .an-p2{transform:translateX(-.6px) rotate(-6deg)}
@media (prefers-reduced-motion:no-preference){
.eqtabs a{transition:color .2s,border-color .3s var(--an-out),transform .3s var(--an-pop)}.eqtabs a:active{transform:scale(.94)}
.eqfresh .eqcard,.eqfresh .eqtbl,.eqfresh .crempty{animation:anRow .42s var(--an-out) both;animation-delay:calc(min(var(--i,0),12) * 40ms)}
.eqfresh .eqgrid>.eqcard:nth-child(2){--i:1}.eqfresh .eqgrid>.eqcard:nth-child(3){--i:2}.eqfresh .eqgrid>.eqcard:nth-child(4){--i:3}
.eqfresh .eqpr,.eqfresh .eqtm,.eqfresh .eqdec,.eqfresh .eqalr,.eqfresh .eqtk,.eqfresh .eqcob,.eqfresh tbody tr,.eqfresh .eqac{animation:anRow .36s var(--an-out) both;animation-delay:calc(140ms + min(var(--i,0),20) * 30ms)}
.eqfresh .eqring{animation:eqRing .9s var(--an-out) .25s both}
.eqfresh .eqbar i{animation:eqGrow .8s var(--an-out) .3s both;transform-origin:left}
.eqfresh .eqsumg div{animation:anRow .4s var(--an-pop) both}.eqfresh .eqsumg div:nth-child(2){animation-delay:50ms}.eqfresh .eqsumg div:nth-child(3){animation-delay:100ms}.eqfresh .eqsumg div:nth-child(4){animation-delay:150ms}.eqfresh .eqsumg div:nth-child(5){animation-delay:200ms}
.eqfresh .eqcheck{animation:eqPop .6s var(--an-pop) .2s both}
.eqdot.r{animation:eqBeat 1.6s ease-in-out infinite}.eqdot.y{animation:eqBeat 2.6s ease-in-out infinite}
.eqtick,.eqck input{transition:transform .3s var(--an-pop),background-color .2s}.eqtick:active{transform:scale(.8)}
.eqtick.on{animation:eqPop .45s var(--an-pop)}
.eqck label{transition:background-color .2s}.eqck label.on{animation:eqFlash .7s ease}
.eqsumt{animation:anRow .5s var(--an-out) both}
.eqbadge{animation:eqPop .5s var(--an-pop) both}
}
@keyframes eqRing{from{--p:0}}
@keyframes eqGrow{from{transform:scaleX(0)}}
@keyframes eqPop{0%{transform:scale(.4);opacity:0}100%{transform:none;opacity:1}}
@keyframes eqBeat{0%,100%{box-shadow:0 0 0 3px currentColor}50%{box-shadow:0 0 0 7px transparent}}
@keyframes eqFlash{0%{background:light-dark(#dff0e5,#1d4a35)}100%{background:transparent}}
/* Cronogramas: las barras del ícono se dibujan; adentro las barras crecen, los hitos brincan */
#navCro svg *{transform-box:view-box}
#navCro .an-gb{stroke-dasharray:1;stroke-dashoffset:0}
#navCro.an-open .an-gb3{animation:anGbIdle 2.6s ease-in-out infinite}
@keyframes anGbIdle{0%,100%{stroke-dashoffset:0}50%{stroke-dashoffset:.35}}
@media (prefers-reduced-motion:no-preference){
.crfresh .crr{animation:anRow .38s var(--an-out) both;animation-delay:calc(min(var(--i,0),24) * 16ms)}
.crfresh .crbr,.crfresh .crsum,.crfresh .crseg,.crfresh .crks{animation:anReveal .7s var(--an-out) both;animation-delay:calc(120ms + min(var(--i,0),24) * 22ms)}
.crfresh .crms b,.crfresh .crmd,.crfresh .crkm{animation:anDia .55s var(--an-pop) both;animation-delay:calc(260ms + min(var(--i,0),24) * 22ms)}
.crfresh .crtoday{animation:anToday .6s var(--an-out) .1s both;transform-origin:top}
.crfresh .crdeps{animation:anFade .5s ease .55s both}
.crfresh .crgate,.crfresh .crcard,.crfresh .crmsl,.crfresh .crbld>*{animation:anRow .42s var(--an-out) both;animation-delay:calc(min(var(--i,0),16) * 40ms)}
.crfresh .crreg tbody tr{animation:anRow .36s var(--an-out) both;animation-delay:calc(min(var(--i,0),30) * 14ms)}
.crfresh .crring{animation:anRing .9s var(--an-out) .2s both}
.crfresh .crpb i{animation:anGrow .8s var(--an-out) .15s both;transform-origin:left}
.crimr{animation:anRow .32s var(--an-out) both;animation-delay:calc(min(var(--i,0),20) * 22ms)}
.crplr.ch{animation:anFlash 1s ease both}
.crcard{transition:transform .35s var(--an-pop),border-color .2s,box-shadow .2s}.crcard:active{transform:scale(.97);transition-duration:.08s}
@media (hover:hover){.crcard:hover{transform:translateY(-2px);box-shadow:0 6px 18px #0002}}
.crbr,.crms{transition:box-shadow .2s,filter .2s}.crbr.drag,.crms.drag{box-shadow:0 8px 20px #0005;filter:brightness(1.12);transition:none}
.crck{transition:transform .3s var(--an-pop),background-color .2s}.crck:active{transform:scale(.8)}
.crring{transition:--p .7s var(--an-out)}
.crtw{transition:transform .25s var(--an-pop)}.crtw:active{transform:scale(.7)}
}
@property --p{syntax:'<number>';inherits:true;initial-value:0}
@keyframes anReveal{from{clip-path:inset(-12px 100% -12px -12px)}to{clip-path:inset(-12px -600px -12px -12px)}}
@keyframes anGrow{from{transform:scaleX(0);opacity:.3}to{transform:none;opacity:1}}
@keyframes anDia{from{transform:rotate(45deg) scale(0)}60%{transform:rotate(45deg) scale(1.25)}to{transform:rotate(45deg) scale(.8)}}
.crfresh .crmd{animation-name:anDia2}@keyframes anDia2{from{transform:rotate(45deg) scale(0)}60%{transform:rotate(45deg) scale(1.3)}to{transform:rotate(45deg) scale(1)}}
@keyframes anToday{from{transform:scaleY(0)}to{transform:none}}
@keyframes anFade{from{opacity:0}}
@keyframes anRing{from{--p:0}}
@keyframes anFlash{0%{background:color-mix(in srgb,var(--accent) 35%,transparent)}}
/* Dibujo: trazo del lápiz */
#navDib svg *{transform-box:view-box}
#navDib .an-pen{transform-origin:2.4px 13.6px}
#navDib .an-trace{fill:none;stroke:currentColor;stroke-width:1.2;stroke-dasharray:1;stroke-dashoffset:1;opacity:.85;transition:stroke-dashoffset .25s ease-in,opacity .25s}
#navDib.an-open .an-trace{stroke-dashoffset:0;transition:stroke-dashoffset .8s ease-in-out .08s}
/* Dibujo: editor, paneles y barras */
.dbed{animation:anEd .38s var(--an-out) both}
@keyframes anEd{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:none}}
.dbpop:not([hidden]){animation:anMenu .28s var(--an-pop) both;transform-origin:top center}
#dbFbar:not([hidden]){animation:anFbar .4s var(--an-pop) both}
@keyframes anFbar{from{opacity:0;translate:0 18px}to{opacity:1;translate:0 0}}
.dbtb,.dbsw button,.dbcard,.dbla button,.dbgseg button{transition:transform .35s var(--an-pop),background-color .2s,box-shadow .2s,color .2s}
.dbtb:active:not(:disabled),.dbsw button:active,.dbla button:active,.dbcard:active{transform:scale(.9);transition-duration:.08s}
.dbcard:active{transform:scale(.97)}
/* filas: al pasar el mouse se levantan un pelo */
.tkrow{transition:transform .3s var(--an-pop),box-shadow .2s,border-color .2s,background-color .2s}
@media (hover:hover){.tkrow:hover{transform:translateY(-1px);box-shadow:0 3px 10px #0001}}
/* píldora de la pestaña activa */
.nav{position:relative}
.nav.an-pill a[aria-current=page]{background:transparent}
.nav.an-pill a[aria-current=page]:not(.an-cur){color:var(--mist)}
.an-pill-b{position:absolute;left:0;top:0;height:0;width:0;border-radius:8px;background:#ffffff14;pointer-events:none;z-index:0;opacity:0;transition:opacity .2s}
.nav a{position:relative;z-index:1}
.nav .nvi,#navSet svg,#themeBtn svg,#findBtn svg{transform-box:fill-box}
.an-env{overflow:visible}.an-env path{transform-box:view-box}
.an-env .an-flap{transform-origin:8px 3.8px;transition:transform .45s var(--an-pop)}
.an-env .an-let{opacity:0;transform:translateY(4px);transition:transform .5s var(--an-pop),opacity .15s}
.an-env .an-pock{opacity:0;transition:opacity .2s}
#navMail.an-open .an-flap{transform:scaleY(-.8)}
#navMail.an-open .an-let{opacity:1;transform:translateY(-1.6px);transition-delay:.18s}
#navMail.an-open .an-pock{opacity:1}
#themeBtn.an-sky{position:relative;overflow:hidden}
#themeBtn .an-sky-old{position:absolute;left:50%;top:50%;pointer-events:none}
.tkempty{animation:anBreath 3.2s ease-in-out infinite}
@keyframes anBreath{50%{transform:translateY(-2px)}}
}
.an-fly{position:fixed;pointer-events:none;z-index:2147483600;margin:0;left:0;top:0}
.an-out{pointer-events:none!important}
#anTag{position:fixed;right:150px;bottom:4px;z-index:8000;font:600 11px/1 system-ui,sans-serif;background:#8F4F3B;color:#F2EFE9;border-radius:10px;padding:4px 8px;opacity:.85;pointer-events:none}
@media print{#anTag{display:none}}
`;
const st=document.createElement('style');st.id='anCss';st.textContent=css;(document.head||document.documentElement).appendChild(st);

const ready=f=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',f):f();

/* ---------- salida suave de ventanas, paneles, menús y avisos ----------
   la app los esconde con [hidden] de golpe; dejamos una copia que se desvanece */
const EXIT='.modal,.drawer,.memenu,.lmenu,#toast';
function ghostOut(el){if(!on()||!el.isConnected)return;
  const g=el.cloneNode(true);g.removeAttribute('hidden');g.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));
  g.setAttribute('aria-hidden','true');g.inert=true;g.classList.add('an-out');g.dataset.noico='1';
  el.after(g);const kill=()=>g.remove();g.addEventListener('animationend',e=>{if(e.target===g)kill()});setTimeout(kill,600)}
const prev=new WeakMap();
const mo=new MutationObserver(ms=>{for(const m of ms){const el=m.target;if(!(el instanceof Element)||!el.matches(EXIT)||el.classList.contains('an-out'))continue;
  const was=m.oldValue!==null,now=el.hasAttribute('hidden');if(!was&&now)ghostOut(el)}});

/* ---------- gestos de los íconos de arriba ---------- */
function fly(src){const r=src.getBoundingClientRect();const c=src.cloneNode(true);c.classList.add('an-fly');c.removeAttribute('id');
  c.style.width=r.width+'px';c.style.height=r.height+'px';c.style.transform=`translate(${r.left}px,${r.top}px)`;c.style.color=getComputedStyle(src).color;
  document.body.appendChild(c);return {c,r}}
const G={
  /* Gotero: la gota cae, salpica, y sale otra nueva arriba */
  navTasks(a,ic){const {c,r}=fly(ic);const bar=(document.querySelector('header.top')||a).getBoundingClientRect();
    const fall=Math.max(r.height*.8,bar.bottom-r.bottom+r.height*.05),col=getComputedStyle(ic).color;
    // cae con gravedad hasta la barra, se aplasta y salpica
    c.animate([{transform:`translate(${r.left}px,${r.top}px)`,opacity:1},
      {transform:`translate(${r.left}px,${r.top+fall*.35}px) scale(.92,1.08)`,opacity:1,offset:.45},
      {transform:`translate(${r.left}px,${r.top+fall}px) scale(.8,1.25)`,opacity:1,offset:.86},
      {transform:`translate(${r.left}px,${r.top+fall+r.height*.35}px) scale(1.7,.2)`,opacity:0}],{duration:470,easing:'cubic-bezier(.5,0,.9,.6)'}).onfinish=()=>c.remove();
    const yb=bar.bottom-1,xb=r.left+r.width/2;
    splash(xb,yb,col,400);ripple(xb,yb,col,410);
    // la nueva gota se forma despacio arriba
    sp(ic,p=>({transform:`translateY(${lerp(-3,0,Math.min(p,1.1))}px) scale(${Math.max(0,p)})`,transformOrigin:'50% 12%',opacity:Math.min(1,p*1.3)}),{k:90,c:9,delay:650,fill:'backwards'})},
  /* Mail: el sobre sale volando y vuelve */
  navMail(){},
  /* Matrices: la cuadrícula gira un cuarto */
  navMtx(a,ic){sp(ic,p=>({transform:`rotate(${lerp(-90,0,p)}deg) scale(${lerp(.7,1,p)})`}),{k:240,c:15})},
  /* Hojas: la hoja se voltea */
  navSh(a,ic){sp(ic,p=>({transform:`perspective(60px) rotateY(${lerp(180,0,p)}deg)`}),{k:200,c:15})},
  /* Calendario: se arranca la hoja y aparece la siguiente */
  navCal(a,ic){const {c,r}=fly(ic);c.style.transformOrigin='15% 20%';
    c.animate([{transform:`translate(${r.left}px,${r.top}px)`,opacity:1},{transform:`translate(${r.left+2}px,${r.top-1}px) rotate(-10deg)`,opacity:1,offset:.25},
      {transform:`translate(${r.left+14}px,${r.top+26}px) rotate(58deg) scale(.85)`,opacity:0}],{duration:620,easing:'cubic-bezier(.4,0,.8,.5)'}).onfinish=()=>c.remove();
    sp(ic,p=>({transform:`translateY(${lerp(3,0,p)}px) scale(${lerp(.82,1,p)})`,opacity:Math.min(1,p*2)}),{k:260,c:16,delay:120,fill:'backwards'})},
  /* Revisiones: la lupa recorre la hoja (la app redibuja este ícono al tocarlo: animamos el nuevo) */
  navList(a){const t0=performance.now();
    const go=()=>{const ic=a.querySelector('svg');if(!ic)return;const el=performance.now()-t0;if(el>1000)return;
      const L=[...ic.querySelectorAll('circle')];const h=ic.querySelectorAll('path');if(h.length)L.push(h[h.length-1]);
      const k=[{transform:'none'},{transform:'translate(-5px,-6px)',offset:.22},{transform:'translate(-7px,-1px)',offset:.45},{transform:'translate(-3px,-8px)',offset:.68},{transform:'translate(-6px,-4px)',offset:.84},{transform:'none'}];
      L.forEach(e=>{e.style.transformBox='view-box';const an=e.animate(k,{duration:1100,easing:'ease-in-out'});an.currentTime=el})};
    // si la vuelve a redibujar mientras se mueve, seguimos con la nueva donde iba
    const mo=new MutationObserver(()=>requestAnimationFrame(go));mo.observe(a,{childList:true});setTimeout(()=>mo.disconnect(),1100);
    go()},
  /* Ajustes: el engrane gira */
  navSet(a,ic){sp(ic,p=>({transform:`rotate(${lerp(-120,0,p)}deg)`}),{k:180,c:12})},
  themeBtn(){},
  findBtn(a,ic){ic.animate([{transform:'none'},{transform:'translate(-2px,-2px) scale(1.15)'},{transform:'translate(2px,1px) scale(1.15)'},{transform:'none'}],{duration:420,easing:'ease-in-out'})},
  /* Inicio: la casita da un brinco, el techo se levanta y sale humito de la chimenea */
  navHome(a,ic){if(!ic)return;const roof=ic.querySelector('.hroof'),body=ic.querySelector('.hbody');
    sp(ic,p=>({transform:`translateY(${lerp(-5,0,p)}px) scale(${lerp(1.08,1,p)},${lerp(.9,1,p)})`,transformOrigin:'50% 100%'}),{k:300,c:11});
    if(roof){roof.style.transformBox='view-box';roof.animate([{transform:'none'},{transform:'translateY(-2.6px) rotate(-6deg)',offset:.3},{transform:'translateY(.4px)',offset:.65},{transform:'none'}],{duration:560,easing:'ease-out'})}
    const r=ic.getBoundingClientRect();for(let i=0;i<3;i++){const d=document.createElement('i');d.className='an-fly';const z=3+i;d.style.cssText+=`width:${z}px;height:${z}px;border-radius:50%;background:currentColor;color:${getComputedStyle(ic).color}`;document.body.appendChild(d);
      const x=r.left+r.width*.74,y=r.top+r.height*.22;d.animate([{transform:`translate(${x}px,${y}px) scale(.4)`,opacity:0},{transform:`translate(${x+2}px,${y-6}px) scale(1)`,opacity:.55,offset:.35},{transform:`translate(${x+5+i*2}px,${y-16-i*3}px) scale(1.6)`,opacity:0}],{duration:900,delay:120+i*140,easing:'ease-out',fill:'both'}).onfinish=()=>d.remove()}},
  /* Cronogramas: las tres barras se vuelven a dibujar una tras otra y el eje rebota */
  navCro(a,ic){stateFix();const B=[...ic.querySelectorAll('.an-gb')];B.forEach((b,i)=>b.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:420,delay:90+i*120,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'}));
    const ax=ic.querySelector('.an-ax');if(ax)sp(ax,p=>({transform:`scale(${lerp(.86,1,p)})`,transformOrigin:'2px 14px'}),{k:260,c:12})},
  /* Equipo: la persona de adelante brinca y la de atrás le contesta */
  navEq(a,ic){const p1=ic.querySelector('.an-p1'),p2=ic.querySelector('.an-p2');
    if(p1)p1.animate([{transform:'none'},{transform:'translateY(-3px) scale(1.06,.94)',offset:.3},{transform:'translateY(.5px) scale(.97,1.03)',offset:.6},{transform:'none'}],{duration:520,easing:'ease-out',composite:'add'});
    if(p2)p2.animate([{transform:'none'},{transform:'translateY(-2.4px) rotate(-10deg)',offset:.35},{transform:'rotate(5deg)',offset:.7},{transform:'none'}],{duration:560,delay:180,easing:'ease-out',composite:'add'});stateFix()},
  /* Dibujo: el lápiz hace un trazo (que se queda mientras estás en Dibujo) */
  navDib(a,ic){const pen=ic&&ic.querySelector('.an-pen');if(!pen)return;a.classList.remove('an-open');void a.offsetWidth;
    pen.animate([{transform:'none'},{transform:'translate(-1px,1px) rotate(-8deg)',offset:.12},{transform:'translate(2px,.4px) rotate(-4deg)',offset:.35},{transform:'translate(5px,1.2px) rotate(-6deg)',offset:.58},{transform:'translate(8px,.3px) rotate(-3deg)',offset:.8},{transform:'none'}],{duration:900,easing:'ease-in-out'});
    stateFix()},
};
function splash(x,y,col,delay){if(!on())return;for(let i=0;i<5;i++){const d=document.createElement('i');d.className='an-fly';
  const s=2+Math.random()*2.5;d.style.cssText+=`width:${s}px;height:${s}px;border-radius:50%;background:${col}`;document.body.appendChild(d);
  const ang=Math.PI*(1+(i+.5)/5),v=10+Math.random()*10,dx=Math.cos(ang)*v,dy=Math.sin(ang)*v;
  d.animate([{transform:`translate(${x}px,${y}px)`,opacity:0},{transform:`translate(${x}px,${y}px)`,opacity:1,offset:.01},{transform:`translate(${x+dx}px,${y+dy}px)`,opacity:1,offset:.5},{transform:`translate(${x+dx*1.4}px,${y+dy*.2+8}px)`,opacity:0}],{duration:520,delay,easing:'cubic-bezier(.2,.7,.4,1)',fill:'both'}).onfinish=()=>d.remove()}}
document.addEventListener('pointerdown',e=>{if(!on()||e.button>0)return;const a=e.target.closest&&e.target.closest('#navTasks,#navMail,#navMtx,#navSh,#navCal,#navList,#navSet,#themeBtn,#findBtn,#navHome,#navDib,#navCro,#navEq');if(!a)return;
  const ic=a.querySelector('svg.nvi,svg');if(!ic)return;try{G[a.id](a,ic)}catch(err){}},true);


function ripple(x,y,col,delay){if(!on())return;const d=document.createElement('i');d.className='an-fly';d.style.cssText+=`width:24px;height:6px;border-radius:50%;border:1.5px solid ${col}`;document.body.appendChild(d);
  d.animate([{transform:`translate(${x-12}px,${y-3}px) scale(.2)`,opacity:0},{transform:`translate(${x-12}px,${y-3}px) scale(.3)`,opacity:.9,offset:.01},{transform:`translate(${x-12}px,${y-3}px) scale(1.6,1.2)`,opacity:0}],{duration:620,delay,easing:'cubic-bezier(.2,.7,.3,1)',fill:'both'}).onfinish=()=>d.remove()}

/* ---------- Mail: el sobre se abre mientras estás en Mail y se cierra al salir ---------- */
const ENV='<svg class="nvi an-env" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" overflow="visible"><path d="M2 3.8H14"/><path class="an-flap" d="M2 3.8 8 8.3 14 3.8"/><g class="an-let"><rect x="4.2" y="2" width="7.6" height="7" rx=".6" fill="var(--an-envbg,#0D1F1C)" stroke-width="1.2"/><path stroke-width="1.1" d="M5.9 4.2h4.2M5.9 6h2.8"/></g><path d="M2 3.8V12.2H14V3.8"/><path class="an-pock" stroke-width="1.2" d="M2.3 11.9 6.7 8.6M13.7 11.9 9.3 8.6"/></svg>';
function envFix(){const a=document.getElementById('navMail');if(!a)return;const sv=a.querySelector('svg.nvi');if(sv&&!sv.classList.contains('an-env')){const t=document.createElement('template');t.innerHTML=ENV;sv.replaceWith(t.content.firstChild)}
  a.classList.toggle('an-open',location.hash==='#mail');
  // el papel de la carta tapa la solapa: mismo color que el fondo de la pestaña activa
  const h=document.querySelector('header.top');if(h){const m=getComputedStyle(h).backgroundColor.match(/\d+(\.\d+)?/g);if(m){const [r,g,b]=m.map(Number),f=c=>Math.round(c+(255-c)*.078);a.style.setProperty('--an-envbg',`rgb(${f(r)},${f(g)},${f(b)})`)}}}
function stateFix(){envFix();const h=location.hash;
  // Inicio: la puerta se abre y hay luz adentro mientras estás en Inicio
  const H=document.getElementById('navHome'),hs=H&&H.querySelector('svg');
  if(hs&&!hs.querySelector('.an-light')){const L=document.createElementNS('http://www.w3.org/2000/svg','path');L.setAttribute('class','an-light');L.setAttribute('d','M6.8 13.6V10.2h2.4v3.4z');L.setAttribute('fill','currentColor');L.setAttribute('stroke','none');hs.insertBefore(L,hs.firstChild)}
  if(H)H.classList.toggle('an-open',h===''||h==='#');
  // Dibujo: el trazo debajo del lápiz
  const Dn=document.getElementById('navDib'),ds=Dn&&Dn.querySelector('svg');
  if(ds&&!ds.querySelector('.an-pen')){const g=document.createElementNS('http://www.w3.org/2000/svg','g');g.setAttribute('class','an-pen');[...ds.children].forEach(c=>g.appendChild(c));ds.appendChild(g);
    const t=document.createElementNS('http://www.w3.org/2000/svg','path');t.setAttribute('class','an-trace');t.setAttribute('d','M2.6 15.2c1.3-1.4 2.4 1 3.6-.2s2.2-1.5 3.3-.2 2 .9 3.3-.4');t.setAttribute('pathLength','1');ds.insertBefore(t,g);ds.setAttribute('overflow','visible')}
  if(Dn)Dn.classList.toggle('an-open',h==='#dibujo'||h.startsWith('#dib-'));
  // Cronogramas: cada barra del ícono es su propio trazo (para dibujarlas una por una)
  const Cn=document.getElementById('navCro'),cs=Cn&&Cn.querySelector('svg');
  if(cs&&!cs.querySelector('.an-gb')){const P=[...cs.querySelectorAll('path')];if(P.length>=2){P[0].classList.add('an-ax');const NS='http://www.w3.org/2000/svg';
    ['M4.5 5h4.5','M6.5 8h5','M9 11h3.5'].forEach((d,i)=>{const q=document.createElementNS(NS,'path');q.setAttribute('d',d);q.setAttribute('pathLength','1');q.setAttribute('class','an-gb an-gb'+(i+1));cs.appendChild(q)});P[1].remove()}}
  if(Cn)Cn.classList.toggle('an-open',h==='#cronogramas'||h.startsWith('#cro-'));
  const En=document.getElementById('navEq');if(En)En.classList.toggle('an-open',h==='#equipo'||h.startsWith('#eq-'))}
addEventListener('hashchange',stateFix);
/* ---------- claro/oscuro: baja el sol y sale la luna ---------- */
let thOld=null;
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('#themeBtn');if(!b||!on())return;const sv=b.querySelector('svg');thOld=sv?sv.cloneNode(true):null},true);
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#themeBtn');if(!b||!on())return;const old=thOld;thOld=null;
  setTimeout(()=>{envFix();const nw=b.querySelector('svg');if(!nw)return;b.classList.add('an-sky');const toDark=document.documentElement.dataset.theme!=='light';
    if(old){old.classList.add('an-sky-old');b.appendChild(old);old.animate([{transform:'translate(-50%,-50%)',opacity:1},{transform:'translate(-50%,-50%) translate(0,70%) rotate(30deg)',opacity:.7,offset:.6},{transform:'translate(-50%,-50%) translate(0,110%) rotate(40deg)',opacity:0}],{duration:520,easing:'cubic-bezier(.5,0,.75,0)'}).onfinish=()=>old.remove()}
    sp(nw,p=>({transform:`translateY(${lerp(18,0,p)}px) rotate(${lerp(toDark?0:-40,0,p)}deg)`,opacity:Math.min(1,p*1.6)}),{k:120,c:13,delay:260,fill:'backwards'})},20)});

/* ---------- claro/oscuro: salpicón de tinta (blanca hacia claro, negra hacia oscuro) ----------
   La tinta es un fluido que se recalcula en cada cuadro: el cuerpo crece muy rápido al principio y luego se frena,
   su borde ondula, salen chorros que se adelgazan y gotas que vuelan y luego la mancha alcanza y se traga. Dura 3 s. */
let inkPass=false,inkBusy=false;const INK_MS=2600,INK_FADE=400;   // 3 s en total
function inkSim(x,y,W,H){const R=Math.random,D=Math.hypot(Math.max(x,W-x),Math.max(y,H-y)),TAU=Math.PI*2,N=96;
  const harm=[];for(let k=3;k<=13;k++)if(R()<.75)harm.push({k,a:(.5+R())*.045/Math.sqrt(k/3),ph:R()*TAU,sp:(R()-.5)*1.6});
  const jets=[];const nj=6+(R()*4|0);for(let i=0;i<nj;i++)jets.push({a:R()*TAU,w:.035+R()*.05,L:D*(.25+R()*.45),k:7+R()*8});
  const drops=[];for(let i=0;i<34;i++){const j=R()<.6?jets[i%nj]:null,a=j?j.a+(R()-.5)*j.w*2:R()*TAU;
    drops.push({a,v:D*(.35+R()*.8)*(j?1.15:.8),k:3+R()*5,r:2+R()*R()*13,t0:R()*.12})}
  const blobs=[];for(let i=0;i<5;i++)blobs.push({a:R()*TAU,d:D*(.35+R()*.5),r:D*(.04+R()*.06),t0:.05+R()*.2});
  const ease=t=>1-Math.pow(1-t,1.7);
  const Z={cx:x,cy:y,rx:0,ry:0,rot:0};
  return t=>{const base=D*1.22*ease(t)+6*Math.min(1,t*30),pts=[];
    for(let i=0;i<N;i++){const th=i/N*TAU;let w=0;for(const h of harm)w+=h.a*Math.sin(h.k*th+h.ph+h.sp*t*6);
      let r=base*(1+w*(1.4-t));
      for(const j of jets){let d=Math.abs(th-j.a);d=Math.min(d,TAU-d);const g=Math.exp(-((d/j.w)**2));if(g>.002)r+=g*j.L*(1-Math.exp(-t*j.k))*Math.pow(1-t,1.3)}
      pts.push([x+Math.cos(th)*r,y+Math.sin(th)*r])}
    const el=[];   // siempre la misma cantidad de piezas, para poder interpolar la forma
    for(const d of drops){if(t<d.t0){el.push(Z);continue}const u=t-d.t0,dist=d.v*(1-Math.exp(-u*d.k))+base*.35,rr=d.r*(1+u*.6),st=Math.max(1,3.2-u*14);   // al salir se estiran en la dirección del vuelo
      el.push({cx:x+Math.cos(d.a)*dist,cy:y+Math.sin(d.a)*dist,rx:rr*st,ry:rr,rot:d.a})}
    for(const b of blobs){const u=Math.max(0,Math.min(1,(t-b.t0)*4)),rr=t<b.t0?0:b.r*ease(u)*(1+t);el.push({cx:x+Math.cos(b.a)*b.d,cy:y+Math.sin(b.a)*b.d,rx:rr,ry:rr,rot:0})}
    return {pts,el}}}
/* forma → path() de CSS (mismo número de comandos en todos los cuadros) */
function inkPath(g){const f=n=>n.toFixed(1),P=g.pts,N=P.length,K=.5523;
  let s=`M${f((P[N-1][0]+P[0][0])/2)} ${f((P[N-1][1]+P[0][1])/2)}`;
  for(let i=0;i<N;i++){const p=P[i],q=P[(i+1)%N];s+=`Q${f(p[0])} ${f(p[1])} ${f((p[0]+q[0])/2)} ${f((p[1]+q[1])/2)}`}s+='Z';
  for(const e of g.el){const c=Math.cos(e.rot),sn=Math.sin(e.rot),pt=(a,b)=>f(e.cx+a*c-b*sn)+' '+f(e.cy+a*sn+b*c),X=e.rx,Y=e.ry;
    s+=`M${pt(X,0)}C${pt(X,K*Y)} ${pt(K*X,Y)} ${pt(0,Y)}C${pt(-K*X,Y)} ${pt(-X,K*Y)} ${pt(-X,0)}C${pt(-X,-K*Y)} ${pt(-K*X,-Y)} ${pt(0,-Y)}C${pt(K*X,-Y)} ${pt(X,-K*Y)} ${pt(X,0)}Z`}
  return `path('${s}')`}
function inkDraw(c,g,W,H){c.clearRect(0,0,W,H);const P=g.pts,N=P.length;c.beginPath();c.moveTo((P[N-1][0]+P[0][0])/2,(P[N-1][1]+P[0][1])/2);
  for(let i=0;i<N;i++){const p=P[i],q=P[(i+1)%N];c.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2)}c.fill();
  for(const e of g.el)if(e.rx>.1){c.beginPath();c.ellipse(e.cx,e.cy,e.rx,e.ry,e.rot,0,Math.PI*2);c.fill()}}
/* Con View Transitions (Chrome, Android, Safari 18): la app en el modo nuevo aparece DENTRO de la tinta, que se recorta con clip-path
   en cuadros calculados antes (rápido también en Android). Sin View Transitions: la tinta del color nuevo se dibuja en un lienzo,
   cambia el modo debajo y el lienzo se desvanece. */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#themeBtn');if(!b||inkPass||!on())return;
  e.stopImmediatePropagation();e.preventDefault();if(inkBusy)return;
  const r=b.getBoundingClientRect(),x=e.clientX||r.left+r.width/2,y=e.clientY||r.top+r.height/2,W=innerWidth,H=innerHeight;
  const flip=()=>{inkPass=true;try{b.click()}finally{inkPass=false}};
  const sim=inkSim(x,y,W,H);inkBusy=true;
  if(document.startViewTransition&&window.CSS&&CSS.supports('clip-path',"path('M0 0Z')")){
    const st=document.createElement('style');st.textContent=`::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}::view-transition-new(root){clip-path:${inkPath(sim(0))}}`;
    document.head.appendChild(st);const done=()=>{inkBusy=false;st.remove()};
    const F=48,kf=[];for(let i=0;i<=F;i++)kf.push({clipPath:inkPath(sim(i/F))});
    let vt;try{vt=document.startViewTransition(()=>new Promise(res=>{flip();setTimeout(res,0)}))}catch(x){done();flip();return}
    vt.finished.then(done,done);
    vt.ready.then(()=>{document.documentElement.animate(kf,{duration:INK_MS+INK_FADE,easing:'linear',fill:'forwards',pseudoElement:'::view-transition-new(root)'})}).catch(done);return}
  const toLight=document.documentElement.dataset.theme!=='light';
  const cv=document.createElement('canvas'),dpr=Math.min(devicePixelRatio||1,1.5);cv.className='an-fly';cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
  cv.style.cssText+=`left:0;top:0;width:${W}px;height:${H}px`;const c=cv.getContext('2d');
  if(!c){inkBusy=false;flip();return}
  c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle=toLight?(getComputedStyle(document.documentElement).getPropertyValue('--bone').trim()||'#F2EFE9'):'#0f2420';
  document.body.appendChild(cv);const t0=performance.now();
  const step=now=>{const t=Math.min(1,(now-t0)/INK_MS);inkDraw(c,sim(t),W,H);if(t<1){requestAnimationFrame(step);return}
    c.clearRect(0,0,W,H);c.fillRect(0,0,W,H);flip();
    requestAnimationFrame(()=>{const a=cv.animate([{opacity:1},{opacity:0}],{duration:INK_FADE,easing:'ease-out',fill:'forwards'});a.onfinish=()=>{cv.remove();inkBusy=false}})};
  requestAnimationFrame(step)},true);

/* ---------- easter eggs ---------- */
/* lluvia de gotas: tocar el logo 5 veces seguidas, escribir "gota" fuera de un campo, o terminar todo lo pendiente */
function rain(n){if(!on())return;n=n||40;const col=getComputedStyle(document.documentElement).getPropertyValue('--terra').trim()||'#C8643C';
  for(let i=0;i<n;i++){const d=document.createElement('i');d.className='an-fly';const s=6+Math.random()*8;
    d.innerHTML=`<svg viewBox="0 0 16 16" width="${s}" height="${s*1.2}"><path fill="${Math.random()<.5?col:'#7FB7C9'}" d="M8 1.9C6 4.8 3.8 7.5 3.8 10.1a4.2 4.2 0 0 0 8.4 0C12.2 7.5 10 4.8 8 1.9z"/></svg>`;document.body.appendChild(d);
    const x=Math.random()*innerWidth,dur=900+Math.random()*900,del=Math.random()*900;
    d.animate([{transform:`translate(${x}px,-30px)`,opacity:.95},{transform:`translate(${x+(Math.random()-.5)*30}px,${innerHeight+20}px)`,opacity:.95}],{duration:dur,delay:del,easing:'cubic-bezier(.45,0,.9,.6)',fill:'both'}).onfinish=()=>d.remove()}}
window.__crRain=rain;
let brandN=0,brandT=0;
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('.top .brand');if(!b||!on())return;const sv=b.querySelector('svg');
  sp(sv,p=>({transform:`scale(${lerp(.92,1,p)},${lerp(1.08,1,p)})`}),{k:300,c:9});
  brandN=Date.now()-brandT<600?brandN+1:1;brandT=Date.now();if(brandN>=5){brandN=0;rain(60)}},true);
let typed='';document.addEventListener('keydown',e=>{const t=e.target;if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;typed=(typed+(e.key||'')).slice(-4).toLowerCase();if(typed==='gota'){typed='';rain(50)}});
/* estrella de Mail: chispas al destacar */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-mlstar]');if(!b||!on())return;const was=b.classList.contains('on');if(was)return;
  const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;for(let i=0;i<8;i++){const d=document.createElement('i');d.className='an-fly';d.style.cssText+='width:4px;height:4px;border-radius:50%;background:#E8B23A';document.body.appendChild(d);
    const ang=i/8*Math.PI*2,v=14+Math.random()*6;d.animate([{transform:`translate(${x-2}px,${y-2}px) scale(1)`,opacity:1},{transform:`translate(${x-2+Math.cos(ang)*v}px,${y-2+Math.sin(ang)*v}px) scale(.3)`,opacity:0}],{duration:520,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=()=>d.remove()}},true);
/* avatar, Sugerencias y versión: rebotan al tocarlos */
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('#meBtn,#sugBtn,#crVer');if(!b||!on())return;
  sp(b,p=>({transform:`scale(${lerp(.86,1,p)})`}),{k:340,c:11})},true);
/* herramientas del plano: el ícono elegido da un saltito */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-tool]');if(!b||!on()||b.disabled)return;const k=b.dataset.tool;
  requestAnimationFrame(()=>{const n=document.querySelector(`[data-tool="${CSS.escape(k)}"][aria-pressed=true]`)||b;const ic=n.querySelector('svg')||n;sp(ic,p=>({transform:`scale(${lerp(.6,1,p)}) rotate(${lerp(-12,0,p)}deg)`}),{k:300,c:12})})},true);
/* agregar tarea: una gotita cae del botón a la lista */
document.addEventListener('submit',e=>{const f=e.target;if(!on()||!f.classList||!f.classList.contains('tkadd'))return;const i=f.querySelector('input');if(!i||!i.value.trim())return;
  const b=f.querySelector('button')||f;const r=b.getBoundingClientRect();const d=document.createElement('i');d.className='an-fly';d.innerHTML='<svg viewBox="0 0 16 16" width="12" height="14"><path fill="currentColor" d="M8 1.9C6 4.8 3.8 7.5 3.8 10.1a4.2 4.2 0 0 0 8.4 0C12.2 7.5 10 4.8 8 1.9z"/></svg>';
  d.style.color=getComputedStyle(b).backgroundColor;document.body.appendChild(d);const x=r.left+r.width/2-6;
  d.animate([{transform:`translate(${x}px,${r.top}px) scale(.3)`,opacity:0},{transform:`translate(${x}px,${r.bottom-2}px) scale(1)`,opacity:1,offset:.3},{transform:`translate(${x}px,${r.bottom+46}px) scale(.8,1.2)`,opacity:0}],{duration:560,easing:'cubic-bezier(.4,0,.9,.6)'}).onfinish=()=>d.remove()},true);


/* ---------- Dibujo: el botón que tocas da un saltito, aunque la barra se redibuje ---------- */
function ipath(el,root){const p=[];while(el&&el!==root){const pa=el.parentElement;if(!pa)return null;p.unshift([...pa.children].indexOf(el));el=pa}return el===root?p:null}
document.addEventListener('click',e=>{if(!on())return;const b=e.target.closest&&e.target.closest('#dbTop button,#dbSide button,#dbSTools button,#dbPop button,#dbFbar button');if(!b||b.disabled)return;
  const root=b.closest('#dbTop,#dbSide,#dbSTools,#dbPop,#dbFbar');const rid=root.id,path=ipath(b,root);if(!path)return;
  const und=b.id==='dbUndo'?-1:b.id==='dbRedo'?1:0;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{const R=document.getElementById(rid);if(!R)return;let n=R;for(const i of path){n=n&&n.children[i]}if(!n)n=b.isConnected?b:null;if(!n)return;
    const ic=n.querySelector('svg')||n;
    if(und)sp(ic,p=>({transform:`rotate(${lerp(-und*70,0,p)}deg)`}),{k:240,c:13});
    else sp(ic,p=>({transform:`scale(${lerp(.72,1,p)})`}),{k:320,c:12})}))},true);

/* ---------- píldora que se desliza a la pestaña activa ---------- */
let pill=null,pillAt=null,pillId=null;
function pillMove(){const nav=document.querySelector('.top .nav');if(!nav||!on())return;
  if(!pill||!pill.isConnected){pill=document.createElement('span');pill.className='an-pill-b';nav.prepend(pill);nav.classList.add('an-pill')}
  // a veces quedan dos pestañas marcadas (Mail se queda marcada al salir): gana la que coincide con la dirección
  const cs=[...nav.querySelectorAll('a[aria-current=page]')],h=location.hash||'#';
  const a=cs.length>1?(cs.find(x=>x.getAttribute('href')===h)||cs[cs.length-1]):cs[0];
  nav.querySelectorAll('a.an-cur').forEach(x=>{if(x!==a)x.classList.remove('an-cur')});if(a)a.classList.add('an-cur');
  if(!a||a.offsetParent===null){pill.style.opacity='0';pillAt=null;pillId=null;return}
  const to={x:a.offsetLeft,y:a.offsetTop,w:a.offsetWidth,h:a.offsetHeight};
  const fr=pillId===a.id?null:pillAt;pillAt=to;pillId=a.id;pill.style.opacity='1';
  const tf=q=>`translate(${q.x}px,${q.y}px)`;
  pill.style.transform=tf(to);pill.style.width=to.w+'px';pill.style.height=to.h+'px';
  if(fr&&(fr.x!==to.x||fr.w!==to.w)&&pill.animate){const s=spring(260,22);
    pill.animate(s.p.map(p=>({transform:`translate(${lerp(fr.x,to.x,p)}px,${lerp(fr.y,to.y,p)}px)`,width:Math.max(4,lerp(fr.w,to.w,p))+'px'})),{duration:s.ms,easing:'linear'})}}
let pillQ=0;const pillSoon=()=>{cancelAnimationFrame(pillQ);pillQ=requestAnimationFrame(pillMove)};

/* ---------- listas en cascada al cambiar de pantalla; detalle al tocar ---------- */
let enT=0,usT=0;
function enter(){document.body.classList.add('an-enter');clearTimeout(enT);enT=setTimeout(()=>document.body.classList.remove('an-enter'),900)}
addEventListener('hashchange',()=>{enter();pillSoon()});
document.addEventListener('pointerdown',e=>{if(!(e.target.closest&&e.target.closest('.tkrow,.mlrow')))return;document.body.classList.add('an-open');clearTimeout(usT);usT=setTimeout(()=>document.body.classList.remove('an-open'),700)},true);

/* ---------- correo: al soltar vuelve con rebote; al Gotero, una gota vuela a la pestaña ---------- */
let sw=null;
addEventListener('pointerup',e=>{const r=e.target.closest&&e.target.closest('#mlp .mlrow');const row=r&&r.classList.contains('mlsw')?r:document.querySelector('#mlp .mlrow.mlsw');
  if(!row||!on())return;const m=/translateX\((-?[\d.]+)px\)/.exec(row.style.transform||'');if(!m)return;
  sw={row,d:+m[1],go:row.classList.contains('go'),x:e.clientX,y:e.clientY};
  setTimeout(()=>{const s=sw;sw=null;if(!s)return;const R=s.row;R.style.transition='none';
    sp(R,p=>({transform:`translateX(${lerp(s.d,0,p)}px)`}),{k:s.go?240:300,c:s.go?15:18});
    if(s.go&&s.d<0)dropToGotero(R);
    else if(s.go&&s.d>0)R.animate([{boxShadow:'inset 4px 0 0 #2563C9'},{boxShadow:'inset 0 0 0 transparent'}],{duration:700})},0)},true);
function dropToGotero(row){const t=document.getElementById('navTasks');const ic=t&&t.querySelector('svg');if(!ic)return;
  const a=row.getBoundingClientRect(),b=ic.getBoundingClientRect();if(!b.width)return;
  const d=document.createElement('div');d.className='an-fly';d.innerHTML=ic.outerHTML;const s=22;d.style.cssText+=`width:${s}px;height:${s}px;color:#C8643C`;
  const sv=d.firstElementChild;sv.removeAttribute('class');sv.setAttribute('width',s);sv.setAttribute('height',s);sv.querySelectorAll('path').forEach(x=>{x.setAttribute('fill','currentColor')});document.body.appendChild(d);
  const x0=a.right-40,y0=a.top+a.height/2-s/2,x1=b.left+b.width/2-s/2,y1=b.top+b.height/2-s/2,N=28,kf=[];
  for(let i=0;i<=N;i++){const t=i/N,e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2,x=lerp(x0,x1,e),y=lerp(y0,y1,e)-Math.sin(Math.PI*t)*Math.min(160,Math.abs(y0-y1)*.5+60),sc=1-.45*t;kf.push({transform:`translate(${x}px,${y}px) scale(${sc})`,opacity:t>.92?(1-t)/.08:1})}
  d.animate(kf,{duration:720,easing:'linear'}).onfinish=()=>{d.remove();sp(ic,p=>({transform:`scale(${lerp(1.6,1,p)})`}),{k:300,c:10});splash(b.left+b.width/2,b.bottom,getComputedStyle(ic).color,0)}}

/* ---------- Gotero: marcar una tarea hecha: el cuadrito se vuelve gota y cae (con el sonido) ---------- */
function boxToDrop(c){const r=c.getBoundingClientRect();if(!r.width)return;const col=getComputedStyle(c).getPropertyValue('--pc').trim()||'#1E7A46';
  const d=document.createElement('i');d.className='an-fly';const S=r.width;d.style.cssText+=`width:${S}px;height:${S}px;background:${col};border-radius:6px`;document.body.appendChild(d);
  const x=r.left,y=r.top,fall=Math.min(90,innerHeight-r.bottom-10);
  d.animate([
    {transform:`translate(${x}px,${y}px) rotate(0deg) scale(1)`,borderRadius:'6px'},
    {transform:`translate(${x}px,${y-4}px) rotate(45deg) scale(.62)`,borderRadius:'0 50% 50% 50%',offset:.28},
    {transform:`translate(${x}px,${y+fall*.25}px) rotate(45deg) scale(.55,.6)`,borderRadius:'0 50% 50% 50%',offset:.55},
    {transform:`translate(${x}px,${y+fall}px) rotate(45deg) scale(.5,.62)`,borderRadius:'0 50% 50% 50%',opacity:1,offset:.9},
    {transform:`translate(${x}px,${y+fall+2}px) rotate(45deg) scale(.9,.2)`,borderRadius:'50%',opacity:0}],{duration:620,easing:'cubic-bezier(.45,0,.85,.55)'}).onfinish=()=>d.remove();
  splash(x+S/2,y+fall+S*.6,col,560);ripple(x+S/2,y+fall+S*.6,col,560);
  const row=c.closest('.tkrow');if(row)sp(row,p=>({transform:`scale(${lerp(.97,1,p)})`}),{k:300,c:12});
  setTimeout(()=>{const T=document.querySelector('#tasks:not([hidden]) .tkempty');if(T&&!document.querySelector('#tasks .tkck:not(:checked):not([disabled])'))rain(36)},900)}
document.addEventListener('change',e=>{const c=e.target;if(!on()||!(c instanceof HTMLInputElement)||c.type!=='checkbox')return;
  if(!c.classList.contains('tkck')){sp(c,p=>({transform:`scale(${lerp(.6,1,p)})`}),{k:320,c:12});return}
  if(c.checked)boxToDrop(c)},true);

ready(()=>{
  mo.observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
  new MutationObserver(pillSoon).observe(document.querySelector('.top .nav')||document.body,{subtree:true,attributes:true,attributeFilter:['aria-current'],childList:true});
  addEventListener('resize',pillSoon);try{const ro=new ResizeObserver(pillSoon);document.querySelectorAll('.top .nav a').forEach(x=>ro.observe(x));ro.observe(document.querySelector('.top .nav'))}catch(e){}
  try{new MutationObserver(()=>{const H=document.getElementById('navHome');if(H&&H.querySelector('svg')&&!H.querySelector('.an-light'))stateFix()}).observe(document.getElementById('navHome'),{childList:true})}catch(e){}
  new MutationObserver(pillSoon).observe(document.querySelector('header.top')||document.body,{attributes:true,attributeFilter:['class']});setTimeout(pillSoon,300);setTimeout(pillSoon,1500);
  enter();stateFix();new MutationObserver(envFix).observe(document.getElementById('navMail')||document.body,{childList:true});
  if(window.__crAnimTag){const t=document.createElement('div');t.id='anTag';t.textContent='Prueba · animaciones';document.body.appendChild(t)}
});

/* Avisos que llegan con la app abierta: el ícono de su pestaña hace su gesto, se sacude y suelta una onda (gota para Gotero, sobre para Mail…) */
const NK_TAB={gotero:'navTasks',hecha:'navTasks',comentario:'navTasks',revision:'navList',envivo:'navList',calendario:'navCal',correo:'navMail',dibujo:'navDib'};
let nkLast=0;
function notifAnim(k){if(!on()||document.visibilityState!=='visible')return;const now=Date.now();if(now-nkLast<1200)return;nkLast=now;
  const a=document.getElementById(NK_TAB[k]||'');const ic=a&&!a.hidden&&a.querySelector('svg.nvi,svg');if(!ic||!ic.getBoundingClientRect().width)return;
  try{if(k!=='correo'&&G[a.id])G[a.id](a,ic)}catch(e){}
  if(k==='correo'){const f=ic.querySelector('.an-flap');if(f)f.animate([{transform:'none'},{transform:'scaleY(-1)',offset:.35},{transform:'scaleY(-1)',offset:.65},{transform:'none'}],{duration:900,easing:'ease-in-out'})}
  ic.animate([{transform:'none'},{transform:'rotate(-14deg)',offset:.15},{transform:'rotate(11deg)',offset:.32},{transform:'rotate(-7deg)',offset:.5},{transform:'rotate(4deg)',offset:.68},{transform:'none'}],{duration:760,delay:k==='gotero'||k==='hecha'||k==='comentario'?900:0,easing:'ease-in-out',composite:'add'});
  const r=ic.getBoundingClientRect(),col=getComputedStyle(ic).color,z=Math.max(r.width,r.height)+6;
  for(let i=0;i<2;i++){const d=document.createElement('i');d.className='an-fly';d.style.cssText+=`width:${z}px;height:${z}px;border-radius:50%;border:1.5px solid ${col}`;document.body.appendChild(d);
    const x=r.left+r.width/2-z/2,y=r.top+r.height/2-z/2;
    d.animate([{transform:`translate(${x}px,${y}px) scale(.6)`,opacity:.9},{transform:`translate(${x}px,${y}px) scale(2.1)`,opacity:0}],{duration:900,delay:i*260,easing:'cubic-bezier(.2,.7,.3,1)',fill:'backwards'}).onfinish=()=>d.remove()}}
window.__crNotifAnim=notifAnim;
try{navigator.serviceWorker&&navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.crNotif)notifAnim(e.data.crNotif)})}catch(e){}
})();
