/* Cieloroto: Deshacer / Rehacer en toda la app (v7.37).
   Every change you save (comments, Gotero tasks, Cronogramas, Calendario, Hojas, Matrices, Equipo, ajustes…)
   is kept as a step for this session. Ctrl+Z (Cmd+Z) undoes it, Ctrl+Shift+Z or Ctrl+Y redoes it, and on
   phone/tablet a small "Deshacer" pill shows up after each change.
   Hooks into shim.js write(): it hands us the document before and after each local change.
   Text fields keep the browser's own Ctrl+Z, and Dibujo keeps its own undo. Changes from teammates
   and background saves are never undone. */
(function(){
if(self.__crExt)return;
const MAXST=80;
const U=[],R=[];                 // undo / redo stacks: {id,t,act,typ,e:[{p,b,a}]}
const APPLY=new Set();           // paths we are restoring right now (not recorded)
let act=0,lastIn=0,inTyp=false,gid=0;

/* what not to record: presence/live sessions, Dibujo (own undo), clipboard and private bookkeeping */
const SKIP=p=>/^(live|sketches|brushes)\//.test(p)||/\/(clip|rvstate)$/.test(p)||/^_/.test(p);
const LAB={marks:'Comentario',reviews:'Revisión',items:'Pendiente',notes:'Nota',suggestions:'Sugerencia',tasks:'Tarea de Gotero',events:'Calendario',
  crono:'Cronograma',obj:'Objetivos semanales',sheets:'Hoja',shr:'Hoja',mtx:'Matriz',mxv:'Matriz',mxp:'Matriz',handoffs:'Entrega',insp:'Inspección',obs:'Inspección',
  dec:'Decisión',ccli:'Cambio del cliente',cobros:'Cobro',crit:'Crit',cierre:'Cierre',chk:'Checklist',config:'Ajustes del equipo',data:'Tu perfil'};
const collOf=p=>String(p).split('/')[0];
const lab=g=>{const c=[...new Set(g.e.map(x=>LAB[collOf(x.p)]||'Cambio'))];return c.length>2?c.slice(0,2).join(', ')+'…':c.join(' y ')};
const verb=g=>{const e=g.e;if(e.length===1){if(e[0].b==null)return 'Creaste';if(e[0].a==null)return 'Borraste'}return 'Cambiaste'};
const norm=o=>{if(o==null)return 'null';const {up,upBy,...r}=o;return JSON.stringify(r)};
const same=(x,y)=>norm(x)===norm(y);
const isText=t=>!!(t&&t.closest&&(t.closest('textarea,select,[contenteditable=""],[contenteditable="true"]')||(t.matches&&t.matches('input')&&!/^(checkbox|radio|button|submit|reset|range|color|file|image)$/i.test(t.type||''))));

/* user activity: a change is undoable only if it follows something the user did */
addEventListener('pointerdown',e=>{if(!e.isTrusted||(e.target.closest&&e.target.closest('#crUndo')))return;act++;lastIn=Date.now();inTyp=false},true);
addEventListener('keydown',e=>{if(!e.isTrusted)return;const k=(e.key||'').toLowerCase();if((e.ctrlKey||e.metaKey)&&(k==='z'||k==='y'))return;
  const t=isText(e.target);if(!(t&&inTyp))act++;inTyp=t;lastIn=Date.now()},true);
addEventListener('input',()=>{lastIn=Date.now()},true);addEventListener('change',()=>{lastIn=Date.now()},true);addEventListener('drop',()=>{act++;lastIn=Date.now()},true);

self.__crHist=(p,b,a)=>{
  if(APPLY.has(p)||SKIP(p))return;
  const now=Date.now();if(now-lastIn>3500)return;          // background save, sync, timers
  if(same(b,a))return;                                      // only a timestamp changed
  if(b==null&&/^config\//.test(p))return;                  // team settings created on first launch
  const top=U[U.length-1];
  const join=top&&(top.act===act||(top.typ&&inTyp&&now-top.t<4000&&top.e.some(x=>x.p===p)))&&now-top.t<15000;
  if(join){const x=top.e.find(z=>z.p===p);if(x)x.a=a;else top.e.push({p,b,a});top.t=now;if(x&&same(x.b,x.a)){top.e.splice(top.e.indexOf(x),1);if(!top.e.length){U.pop();pill(null);return}}}
  else{U.push({id:++gid,t:now,act,typ:inTyp,e:[{p,b,a}]});if(U.length>MAXST)U.shift()}
  R.length=0;pill('did',U[U.length-1]);
};

async function apply(g,dir){  // dir 'u' goes back to the "before" values, 'r' to the "after" ones. Only the pieces this step changed are touched
  const M=self.__crMerge,O=self.__crOffline,cl=o=>JSON.parse(JSON.stringify(o));
  const L=dir==='u'?[...g.e].reverse():g.e;let skipped=0;
  for(const x of L){const want=dir==='u'?x.b:x.a,expect=dir==='u'?x.a:x.b;
    let cur=self.__crDocR?self.__crDocR(x.p):undefined;if(cur===undefined)cur=null;
    let next;
    if(want==null){                                        // take back something that was created: not if somebody else already worked on it
      if(cur==null)continue;if(!same(cur,expect)&&((O&&O.REM&&O.REM.get(x.p))||0)>g.t){skipped++;continue}next=null}
    else if(cur==null){if(expect!=null){skipped++;continue}next=cl(want)}   // somebody deleted it: leave it deleted
    else if(expect==null||same(cur,expect))next=cl(want);
    else{const W=M.flat(want),E=M.flat(expect),C=M.flat(cur);let miss=0,n=0;
      for(const p of M.diff(expect,want)){const f=M.field(p);const now=C.has(p)===E.has(p)&&M.cj(C.get(p))===M.cj(E.get(p));
        if(!now&&!/^(up|upBy)$/.test(f)&&!p.endsWith('[]')){miss++;continue}
        M.put(C,p,W.get(p),W.has(p));if(!/^(up|upBy)$/.test(f))n++}
      if(miss)skipped++;if(!n)continue;next=cl(M.build(C))}
    APPLY.add(x.p);try{await self.__crDocW(x.p,next)}catch(e){console.error(e);skipped++}finally{APPLY.delete(x.p)}}
  return skipped;
}
let busy=false;
const settle=async()=>{const w=900-(Date.now()-lastIn);if(w>0)await new Promise(r=>setTimeout(r,w))};  // let debounced saves (Cronogramas waits 0.5 s) land first
async function undo(){if(busy)return;busy=true;try{await settle()}finally{busy=false}const g=U.pop();if(!g){pill('none');return}busy=true;try{const s=await apply(g,'u');R.push(g);after();pill('undone',g,s)}finally{busy=false}}
async function redo(){if(busy)return;const g=R.pop();if(!g){pill('nore');return}busy=true;try{const s=await apply(g,'r');U.push(g);after();pill('redone',g,s)}finally{busy=false}}
self.__crUndo={undo,redo,stack:()=>({u:U.length,r:R.length,list:U.map(g=>g.e.map(x=>x.p+(x.b==null?"+":x.a==null?"-":"~")).join(","))})};

/* refresh views that hold their own copy (e.g. an open editor window) */
function after(){setTimeout(()=>{try{dispatchEvent(new CustomEvent('cr-undo'))}catch(e){console.error(e)}},30)}  // index.html redraws the open view

addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||e.altKey||e.isComposing)return;const k=(e.key||'').toLowerCase();if(k!=='z'&&k!=='y')return;
  if(isText(e.target))return;                                             // the browser undoes the text you are typing
  if(document.body.classList.contains('dbOn'))return;                     // Dibujo has its own undo/redo
  const re=k==='y'||e.shiftKey;
  if(!(re?R.length:U.length)&&!busy)return;                               // nothing here: the review's own Ctrl+Z (demo) still works
  e.preventDefault();e.stopImmediatePropagation();
  if(re)redo();else undo();
},true);

/* ---------- pill: "Deshacer" button for touch + feedback for the keyboard ---------- */
const ICO='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
const st=document.createElement('style');st.textContent=`
#crUndo{position:fixed;left:66px;bottom:22px;z-index:61;display:flex;align-items:center;gap:10px;background:#0D1F1C;color:#F2EFE9;border-radius:999px;padding:6px 6px 6px 14px;font:600 13px/1.2 Montserrat,system-ui,sans-serif;box-shadow:0 10px 28px #0005;max-width:calc(100vw - 32px);overflow:hidden;user-select:none}
#crUndo[hidden]{display:none}
#crUndo .cz-ic{display:grid;place-items:center;width:18px;height:18px;flex:none;color:#E9B8A8}
#crUndo .cz-t{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
#crUndo .cz-t small{font-weight:500;opacity:.6;margin-left:6px}
#crUndo button{flex:none;border:0;border-radius:999px;background:#B5533C;color:#fff;font:700 13px/1 Montserrat,system-ui,sans-serif;padding:9px 14px;cursor:pointer;display:flex;align-items:center;gap:6px}
#crUndo button.alt{background:#F2EFE91f}
#crUndo button:active{transform:scale(.94)}
#crUndo .cz-x{background:none;color:#F2EFE9aa;padding:9px 8px;font-weight:500}
#crUndo .cz-bar{position:absolute;left:0;bottom:0;height:2px;background:#B5533C;width:100%;transform-origin:left;opacity:.8}
.cz-rip{position:fixed;z-index:60;border-radius:50%;pointer-events:none;border:2px solid #B5533C;opacity:0}
@media (max-width:700px){#crUndo{left:50%;transform:translateX(-50%);bottom:84px;font-size:12.5px}}
@media (hover:none){#crUndo .cz-t small{display:none}}
@media print{#crUndo{display:none}}
html:not(.cr-noanim) #crUndo.in{animation:czIn .5s cubic-bezier(.34,1.56,.64,1) both}
html:not(.cr-noanim) #crUndo.out{animation:czOut .28s ease-in both}
html:not(.cr-noanim) #crUndo.run .cz-bar{animation:czBar var(--cz-ms,6s) linear forwards}
html:not(.cr-noanim) #crUndo.spinU .cz-ic svg{animation:czSpinU .6s cubic-bezier(.34,1.56,.64,1)}
html:not(.cr-noanim) #crUndo.spinR .cz-ic svg{animation:czSpinR .6s cubic-bezier(.34,1.56,.64,1)}
html:not(.cr-noanim) #crUndo.shake{animation:czShake .4s ease}
html:not(.cr-noanim) .cz-rip.go{animation:czRip .7s ease-out forwards}
@keyframes czIn{from{opacity:0;translate:0 26px;scale:.9}to{opacity:1;translate:0 0;scale:1}}
@keyframes czOut{to{opacity:0;translate:0 16px;scale:.95}}
@keyframes czBar{from{transform:scaleX(1)}to{transform:scaleX(0)}}
@keyframes czSpinU{from{transform:rotate(0)}to{transform:rotate(-360deg)}}
@keyframes czSpinR{from{transform:scaleX(-1) rotate(0)}to{transform:scaleX(-1) rotate(360deg)}}
@keyframes czShake{0%,100%{translate:0}25%{translate:-6px}75%{translate:6px}}
@keyframes czRip{from{opacity:.7;transform:scale(.2)}to{opacity:0;transform:scale(1)}}
@media (prefers-reduced-motion:reduce){#crUndo,#crUndo *,.cz-rip{animation:none!important}}`;
document.head.appendChild(st);
const noAnim=()=>{try{return localStorage.getItem('cr-anim')==='0'}catch(e){return false}};
let el=null,hideT=0;
const MAC=/Mac|iP(hone|ad|od)/.test(navigator.platform||'');const KZ=MAC?'⌘Z':'Ctrl+Z',KR=MAC?'⇧⌘Z':'Ctrl+Y';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function box(){if(el)return el;el=document.createElement('div');el.id='crUndo';el.hidden=true;el.setAttribute('role','status');el.setAttribute('aria-live','polite');document.body.appendChild(el);
  el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.stopPropagation();if(b.dataset.cz==='u')undo();else if(b.dataset.cz==='r')redo();else hide()});
  el.addEventListener('pointerenter',()=>{clearTimeout(hideT);el.classList.remove('run')});el.addEventListener('pointerleave',()=>arm(4000));return el}
function hide(){if(!el||el.hidden)return;clearTimeout(hideT);if(noAnim()){el.hidden=true;return}el.classList.remove('in');el.classList.add('out');setTimeout(()=>{if(el.classList.contains('out')){el.hidden=true;el.classList.remove('out')}},280)}
function arm(ms){clearTimeout(hideT);el.style.setProperty('--cz-ms',ms+'ms');el.classList.remove('run');void el.offsetWidth;el.classList.add('run');hideT=setTimeout(hide,ms)}
function ripple(){if(noAnim()||!el)return;const r=el.getBoundingClientRect(),d=Math.max(innerWidth,innerHeight)*.5;const c=document.createElement('div');c.className='cz-rip';
  c.style.cssText=`left:${r.left+22-d/2}px;top:${r.top+r.height/2-d/2}px;width:${d}px;height:${d}px`;document.body.appendChild(c);requestAnimationFrame(()=>c.classList.add('go'));setTimeout(()=>c.remove(),800)}
function pill(kind,g,skipped){
  if(!document.body)return;box();
  if(kind==null){hide();return}
  if(document.body.classList.contains('dbOn'))return;
  let t,btn='',spin='';
  if(kind==='did'){t=`${verb(g)}: ${esc(lab(g))}<small>${KZ}</small>`;btn=`<button type="button" data-cz="u">${ICO}Deshacer</button>`}
  else if(kind==='undone'){t=`Deshecho: ${esc(lab(g))}${skipped?` <small>(${skipped} lo cambió alguien más)</small>`:`<small>${KR}</small>`}`;btn=`<button type="button" class="alt" data-cz="r">Rehacer</button>${U.length?`<button type="button" data-cz="u">${ICO}</button>`:''}`;spin='spinU'}
  else if(kind==='redone'){t=`Rehecho: ${esc(lab(g))}`;btn=`<button type="button" data-cz="u">${ICO}Deshacer</button>`;spin='spinR'}
  else if(kind==='none'){t='No hay nada más que deshacer';btn=''}
  else if(kind==='nore'){t='No hay nada que rehacer';btn=''}
  const wasOpen=!el.hidden&&!el.classList.contains('out');
  el.innerHTML=`<span class="cz-ic">${ICO}</span><span class="cz-t">${t}</span>${btn}<button type="button" class="cz-x" aria-label="Cerrar">✕</button><i class="cz-bar"></i>`;
  el.hidden=false;el.classList.remove('out','spinU','spinR','shake');
  if(!noAnim()){if(!wasOpen){el.classList.remove('in');void el.offsetWidth;el.classList.add('in')}
    if(spin){void el.offsetWidth;el.classList.add(spin);ripple()}
    if(kind==='none'||kind==='nore'){void el.offsetWidth;el.classList.add('shake')}}
  arm(kind==='did'?6000:kind==='none'||kind==='nore'?2200:5000);
}
})();
