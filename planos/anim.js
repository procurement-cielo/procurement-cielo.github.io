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
body.an-enter .tkrow,body.an-enter .mlrow,body.an-enter .rvlist>*,body.an-enter .tkgrp,body.an-enter .card{animation:anRow .42s var(--an-out) both}
${Array.from({length:14},(_,i)=>`body.an-enter :is(.tkrow,.mlrow,.rvlist>*,.tkgrp,.card):nth-child(${i+2}){animation-delay:${(i+1)*28}ms}`).join('')}
body.an-enter :is(.tkrow,.mlrow,.rvlist>*,.tkgrp,.card):nth-child(n+16){animation-delay:420ms}
@keyframes anRow{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
/* detalle que se abre al tocar (tarea, correo) */
body.an-open .tkdet,body.an-open .mlview{animation:anSide .36s var(--an-out) both}
@keyframes anSide{from{opacity:0;transform:translateX(14px)}to{opacity:1;transform:none}}
/* filas: al pasar el mouse se levantan un pelo */
.tkrow{transition:transform .3s var(--an-pop),box-shadow .2s,border-color .2s,background-color .2s}
@media (hover:hover){.tkrow:hover{transform:translateY(-1px);box-shadow:0 3px 10px #0001}}
/* píldora de la pestaña activa */
.nav{position:relative}
.nav.an-pill a[aria-current=page]{background:transparent}
.an-pill-b{position:absolute;left:0;top:0;height:0;width:0;border-radius:8px;background:#ffffff14;pointer-events:none;z-index:0;opacity:0;transition:opacity .2s}
.nav a{position:relative;z-index:1}
.nav .nvi,#navSet svg,#themeBtn svg,#findBtn svg{transform-box:fill-box}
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
  navTasks(a,ic){const {c,r}=fly(ic);
    c.animate([{transform:`translate(${r.left}px,${r.top}px)`,opacity:1},
      {transform:`translate(${r.left}px,${r.top+r.height*.9}px) scale(.85,1.2)`,opacity:.9,offset:.75},
      {transform:`translate(${r.left}px,${r.top+r.height*1.15}px) scale(1.5,.25)`,opacity:0}],{duration:430,easing:'cubic-bezier(.55,0,1,.45)'}).onfinish=()=>c.remove();
    splash(r.left+r.width/2,r.bottom+r.height*.2,getComputedStyle(ic).color,330);
    sp(ic,p=>({transform:`translateY(${lerp(-4,0,Math.min(p,1.2))}px) scale(${Math.max(0,p)})`,transformOrigin:'50% 15%',opacity:Math.min(1,p*1.4)}),{k:260,c:13,delay:300,fill:'backwards'})},
  /* Mail: el sobre sale volando y vuelve */
  navMail(a,ic){ic.animate([{transform:'none'},{transform:'translate(9px,-7px) rotate(-14deg) scale(.7)',opacity:0,offset:.4},{transform:'translate(-8px,4px) scale(.7)',opacity:0,offset:.41},{transform:'none',opacity:1}],{duration:560,easing:'cubic-bezier(.3,.7,.3,1.2)'})},
  /* Matrices: la cuadrícula gira un cuarto */
  navMtx(a,ic){sp(ic,p=>({transform:`rotate(${lerp(-90,0,p)}deg) scale(${lerp(.7,1,p)})`}),{k:240,c:15})},
  /* Hojas: la hoja se voltea */
  navSh(a,ic){sp(ic,p=>({transform:`perspective(60px) rotateY(${lerp(180,0,p)}deg)`}),{k:200,c:15})},
  /* Calendario: brinca la hoja del día */
  navCal(a,ic){sp(ic,p=>({transform:`translateY(${lerp(-6,0,p)}px) rotate(${lerp(-12,0,p)}deg)`}),{k:300,c:11})},
  /* Revisiones: la lupa revisa */
  navList(a,ic){ic.animate([{transform:'none'},{transform:'rotate(-14deg) scale(1.1)'},{transform:'rotate(10deg) scale(1.1)'},{transform:'rotate(-5deg)'},{transform:'none'}],{duration:520,easing:'ease-in-out'})},
  /* Ajustes: el engrane gira */
  navSet(a,ic){sp(ic,p=>({transform:`rotate(${lerp(-120,0,p)}deg)`}),{k:180,c:12})},
  /* claro/oscuro: el sol/luna da la vuelta */
  themeBtn(a,ic){sp(ic,p=>({transform:`rotate(${lerp(-200,0,p)}deg) scale(${lerp(.4,1,p)})`}),{k:200,c:14})},
  findBtn(a,ic){ic.animate([{transform:'none'},{transform:'translate(-2px,-2px) scale(1.15)'},{transform:'translate(2px,1px) scale(1.15)'},{transform:'none'}],{duration:420,easing:'ease-in-out'})},
  /* Inicio (texto): rebote suave */
  navHome(a){sp(a,p=>({transform:`translateY(${lerp(-4,0,p)}px)`}),{k:320,c:12})},
};
function splash(x,y,col,delay){if(!on())return;for(let i=0;i<5;i++){const d=document.createElement('i');d.className='an-fly';
  const s=2+Math.random()*2.5;d.style.cssText+=`width:${s}px;height:${s}px;border-radius:50%;background:${col}`;document.body.appendChild(d);
  const ang=Math.PI*(1+(i+.5)/5),v=10+Math.random()*10,dx=Math.cos(ang)*v,dy=Math.sin(ang)*v;
  d.animate([{transform:`translate(${x}px,${y}px)`,opacity:0},{transform:`translate(${x}px,${y}px)`,opacity:1,offset:.01},{transform:`translate(${x+dx}px,${y+dy}px)`,opacity:1,offset:.5},{transform:`translate(${x+dx*1.4}px,${y+dy*.2+8}px)`,opacity:0}],{duration:520,delay,easing:'cubic-bezier(.2,.7,.4,1)',fill:'both'}).onfinish=()=>d.remove()}}
document.addEventListener('pointerdown',e=>{if(!on()||e.button>0)return;const a=e.target.closest&&e.target.closest('#navTasks,#navMail,#navMtx,#navSh,#navCal,#navList,#navSet,#themeBtn,#findBtn,#navHome');if(!a)return;
  const ic=a.querySelector('svg.nvi,svg');if(a.id!=='navHome'&&!ic)return;try{G[a.id](a,ic)}catch(err){}},true);

/* ---------- píldora que se desliza a la pestaña activa ---------- */
let pill=null,pillAt=null;
function pillMove(){const nav=document.querySelector('.top .nav');if(!nav||!on())return;
  if(!pill||!pill.isConnected){pill=document.createElement('span');pill.className='an-pill-b';nav.prepend(pill);nav.classList.add('an-pill')}
  const a=nav.querySelector('a[aria-current=page]');if(!a||a.offsetParent===null){pill.style.opacity='0';pillAt=null;return}
  const to={x:a.offsetLeft,y:a.offsetTop,w:a.offsetWidth,h:a.offsetHeight};
  const fr=pillAt;pillAt=to;pill.style.opacity='1';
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

/* ---------- Gotero: marcar una tarea hecha ---------- */
document.addEventListener('change',e=>{const c=e.target;if(!on()||!(c instanceof HTMLInputElement)||c.type!=='checkbox')return;
  if(!c.classList.contains('tkck')){sp(c,p=>({transform:`scale(${lerp(.6,1,p)})`}),{k:320,c:12});return}
  if(!c.checked)return;
  const r=c.getBoundingClientRect(),col=getComputedStyle(c).getPropertyValue('--pc').trim()||'#1E7A46';
  // anillo
  const ring=document.createElement('i');ring.className='an-fly';ring.style.cssText+=`width:${r.width}px;height:${r.height}px;border-radius:7px;border:2px solid ${col}`;document.body.appendChild(ring);
  ring.animate([{transform:`translate(${r.left}px,${r.top}px) scale(1)`,opacity:.9},{transform:`translate(${r.left}px,${r.top}px) scale(2.3)`,opacity:0}],{duration:520,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=()=>ring.remove();
  // gotitas
  for(let i=0;i<7;i++){const d=document.createElement('i');d.className='an-fly';const s=3+Math.random()*3;d.style.cssText+=`width:${s}px;height:${s*1.25}px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:${col}`;document.body.appendChild(d);
    const x=r.left+r.width/2,y=r.top+r.height/2,ang=-Math.PI/2+(i-3)*.42+(Math.random()-.5)*.2,v=18+Math.random()*14,dx=Math.cos(ang)*v,dy=Math.sin(ang)*v;
    d.animate([{transform:`translate(${x}px,${y}px) scale(.4)`,opacity:1},{transform:`translate(${x+dx}px,${y+dy}px) scale(1)`,opacity:1,offset:.45},{transform:`translate(${x+dx*1.3}px,${y+dy*.3+14}px) scale(.6)`,opacity:0}],{duration:640,easing:'cubic-bezier(.2,.7,.4,1)'}).onfinish=()=>d.remove()}
  const row=c.closest('.tkrow');if(row)sp(row,p=>({transform:`scale(${lerp(.97,1,p)})`}),{k:300,c:12})},true);

ready(()=>{
  mo.observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
  new MutationObserver(pillSoon).observe(document.querySelector('.top .nav')||document.body,{subtree:true,attributes:true,attributeFilter:['aria-current'],childList:true});
  addEventListener('resize',pillSoon);setTimeout(pillSoon,300);setTimeout(pillSoon,1500);
  enter();
  if(window.__crAnimTag){const t=document.createElement('div');t.id='anTag';t.textContent='Prueba · animaciones';document.body.appendChild(t)}
});
})();
