/* Cieloroto: number pad for measurements on phone/iPad.
   Number fields (type=number or inputmode decimal/numeric) open this pad instead of the system keyboard on touch
   screens: digits, point, minus, erase and, when the field has a unit (aria-label or the <small> after it is
   mm / cm / m), unit keys to type in another unit and convert. A hardware keyboard still types as usual.
   The field gets 'input' while typing and 'change' on Listo, like a normal edit. */
(function(){
const coarse=()=>matchMedia('(pointer:coarse)').matches;
const calm=()=>{try{return localStorage.getItem('cr-anim')==='0'||matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
const SEL='input[type=number],input[inputmode=decimal],input[inputmode=numeric]';
const U={mm:.1,cm:1,m:100};
const isNum=el=>el&&el.matches&&el.matches(SEL)&&!el.readOnly&&!el.disabled&&!el.closest('[data-nopad]')&&el.dataset.nopad==null;
function unitOf(el){const a=(el.getAttribute('aria-label')||'').trim().toLowerCase();if(U[a])return a;
  const n=el.nextElementSibling;const t=n&&/^(SMALL|SPAN|B)$/.test(n.tagName)?n.textContent.trim().toLowerCase():'';if(U[t])return t;
  if(el.name==='mm')return 'mm';return ''}
function labelOf(el){const a=el.getAttribute('aria-label')||'';if(a&&!U[a.trim().toLowerCase()])return a;
  const l=el.closest('label');if(l){const t=[...l.childNodes].filter(n=>n!==el&&!(n.nodeType===1&&n.matches(SEL))).map(n=>n.textContent).join(' ').replace(/\s+/g,' ').trim();if(t)return t.slice(0,40)}
  const p=el.previousElementSibling;if(p&&/^(SMALL|SPAN|B|LABEL)$/.test(p.tagName)&&p.textContent.trim().length<30)return p.textContent.trim();
  return el.placeholder||''}
const css=`#crPad{position:fixed;left:0;right:0;bottom:0;z-index:2147481800;background:var(--card,#15302b);color:var(--ink,#F2EFE9);border-top:1px solid var(--line,#28433d);box-shadow:0 -10px 30px #0006;padding:8px 8px calc(8px + env(safe-area-inset-bottom));font:16px Montserrat,system-ui,sans-serif;touch-action:manipulation;user-select:none;-webkit-user-select:none;animation:crPadIn .32s cubic-bezier(.2,1.25,.4,1)}
@keyframes crPadIn{from{transform:translateY(100%)}}#crPad.out{animation:crPadOut .2s ease-in forwards}@keyframes crPadOut{to{transform:translateY(100%)}}
#crPad .pw{max-width:360px;margin:0 auto}#crPad .pd{display:flex;align-items:baseline;gap:8px;padding:0 4px 6px}#crPad .pl{flex:1;font-size:13px;opacity:.7;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#crPad .pv{font:600 21px/1.1 Montserrat,system-ui,sans-serif;min-width:40px;text-align:right}#crPad .pv.fresh{background:color-mix(in srgb,var(--terra,#8F4F3B) 45%,transparent);border-radius:6px;padding:0 4px}#crPad .pu{font-size:15px;opacity:.75;min-width:22px}
#crPad .pc{font-size:11px;opacity:.65;text-align:right;padding:0 4px 4px}#crPad .pc:empty{display:none}
#crPad .pun{display:flex;gap:5px;margin-bottom:6px}#crPad .pun button{flex:1;height:30px;border-radius:10px;border:1px solid var(--line,#28433d);background:transparent;color:inherit;font:600 14px Montserrat,system-ui,sans-serif}
#crPad .pun button[aria-pressed=true]{background:var(--terra,#8F4F3B);border-color:var(--terra,#8F4F3B);color:#F2EFE9}
#crPad .pk{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}#crPad .pk button{height:42px;border-radius:10px;border:0;background:color-mix(in srgb,var(--ink,#F2EFE9) 9%,transparent);color:inherit;font:500 19px Montserrat,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;transition:transform .08s}
#crPad .pk button:active,#crPad .pk button.hit{transform:scale(.92);background:color-mix(in srgb,var(--ink,#F2EFE9) 20%,transparent)}#crPad .pk .ok{background:var(--terra,#8F4F3B);color:#F2EFE9;font-size:16px;font-weight:600}#crPad .pk .z,#crPad .pk .ok{grid-column:span 2}#crPad .pk svg{width:21px;height:21px}
@media (min-width:700px){#crPad{left:50%;right:auto;width:330px;transform:translateX(-50%);border:1px solid var(--line,#28433d);border-radius:16px 16px 0 0;animation:crPadInW .32s cubic-bezier(.2,1.25,.4,1)}@keyframes crPadInW{from{transform:translate(-50%,100%)}}#crPad.out{animation:crPadOutW .2s ease-in forwards}@keyframes crPadOutW{to{transform:translate(-50%,100%)}}}
@media (prefers-reduced-motion:reduce){#crPad,#crPad *{animation:none!important;transition:none!important}}`;
/* the bar or box holding the field rises above the pad, so you see what you are typing (Stephan 22 dic) */
let LH=null;
function lift(t){drop();const top=innerHeight-P.offsetHeight-10;const r=t.getBoundingClientRect();if(r.bottom<=top)return;
  let h=t.parentElement;while(h&&h!==document.body){const ps=getComputedStyle(h).position;if(ps==='fixed'||ps==='absolute'||ps==='sticky')break;h=h.parentElement}
  if(!h||h===document.body){try{t.scrollIntoView({block:'center'})}catch(e){}return}
  const hb=h.getBoundingClientRect();if(hb.height>innerHeight*.6){try{t.scrollIntoView({block:'center'})}catch(e){}return}
  const d=Math.round(Math.max(r.bottom,hb.bottom)-top);LH={h,tr:h.style.translate,tn:h.style.transition};
  h.style.transition=(LH.tn?LH.tn+',':'')+'translate .28s cubic-bezier(.2,1.1,.4,1)';h.style.translate='0 '+(-d)+'px';h.classList.add('crPadUp')}
function drop(later){if(!LH)return;const L=LH;LH=null;const go=()=>{if(LH&&LH.h===L.h)return;L.h.style.translate=L.tr;L.h.classList.remove('crPadUp');setTimeout(()=>{if(!LH||LH.h!==L.h)L.h.style.transition=L.tn},300)};
  if(later){L.h.addEventListener('click',()=>setTimeout(go,0),{once:true,capture:true});setTimeout(go,600)}else go()}
let dropLater=false;
let P=null,el=null,s='',fresh=true,fu='',tu='',orig='';
const fmt=v=>{if(!isFinite(v))return '';const r=Math.round(v*10000)/10000;return String(r)};
function val(){if(s===''||s==='-'||s==='.')return null;const v=parseFloat(s);if(!isFinite(v))return null;return fu&&tu&&fu!==tu?v*U[tu]/U[fu]:v}
function push(){if(!el)return;const v=val();const nv=v==null?'':fmt(v);if(el.value!==nv){el.value=nv;el.dispatchEvent(new Event('input',{bubbles:true}))}paint()}
function paint(){if(!P)return;const pv=P.querySelector('.pv');pv.textContent=s===''?'0':s.replace('.',',');pv.classList.toggle('fresh',fresh&&s!=='');P.querySelector('.pu').textContent=tu||'';
  const v=val();P.querySelector('.pc').textContent=fu&&tu!==fu&&v!=null?'= '+fmt(v).replace('.',',')+' '+fu:'';
  P.querySelectorAll('.pun [data-u]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.u===tu)))}
const BS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5h11v14H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/></svg>';
function open(t){if(P&&el===t)return;close(false);el=t;fu=unitOf(t);tu=fu;s=String(t.value||'');orig=s;fresh=true;
  if(!document.getElementById('crPadCss')){const st=document.createElement('style');st.id='crPadCss';st.textContent=css;document.head.append(st)}
  const neg=!(t.min!==''&&+t.min>=0);const dec=!(t.inputMode==='numeric'||(t.step&&/^\d+$/.test(t.step)&&t.type==='number'&&t.step!=='any'&&+t.step>=1));
  P=document.createElement('div');P.id='crPad';P.setAttribute('role','dialog');P.setAttribute('aria-label','Teclado de números');
  P.innerHTML=`<div class="pw"><div class="pd"><span class="pl"></span><span class="pv"></span><span class="pu"></span></div><div class="pc"></div>
   ${fu?`<div class="pun">${['mm','cm','m'].map(u=>`<button type="button" data-u="${u}">${u}</button>`).join('')}</div>`:''}
   <div class="pk">${['7','8','9','bs','4','5','6',neg?'-':'','1','2','3',dec?'.':'','0z','ok'].map(k=>k==='bs'?`<button type="button" data-k="bs" aria-label="Borrar">${BS}</button>`:k==='ok'?`<button type="button" class="ok" data-k="ok">Listo</button>`:k==='0z'?`<button type="button" class="z" data-k="0">0</button>`:k===''?'<span></span>':`<button type="button" data-k="${k}">${k==='.'?',':k==='-'?'−':k}</button>`).join('')}</div></div>`;
  P.querySelector('.pl').textContent=labelOf(t);document.body.append(P);paint();
  lift(t);
  P.addEventListener('pointerdown',e=>{e.preventDefault();const b=e.target.closest('button');if(!b)return;if(!calm()){b.classList.remove('hit');void b.offsetWidth;b.classList.add('hit');setTimeout(()=>b.classList.remove('hit'),120)}
    if(b.dataset.u){tu=b.dataset.u;push();return}const k=b.dataset.k;
    if(k==='ok'){close(true);return}
    if(k==='bs'){s=fresh?'':s.slice(0,-1);fresh=false;push();return}
    if(fresh){s='';fresh=false}
    if(k==='-'){s=s.startsWith('-')?s.slice(1):'-'+s}else if(k==='.'){if(!s.includes('.'))s=(s===''||s==='-'?s+'0':s)+'.'}else{if(s.replace(/[-.]/g,'').length<10)s=(s==='0'?'':s==='-0'?'-':s)+k}
    push()})}
function close(commit){if(!P)return;const p=P,t=el;P=null;el=null;drop(dropLater);dropLater=false;
  if(t&&commit!==null&&t.value!==orig)t.dispatchEvent(new Event('change',{bubbles:true}));
  if(t&&document.activeElement===t)t.blur();
  if(calm()){p.remove()}else{p.classList.add('out');setTimeout(()=>p.remove(),210)}}
/* before focus: no system keyboard for number fields on touch screens */
document.addEventListener('pointerdown',e=>{const t=e.target;if(P&&!P.contains(t)&&t!==el&&!(t.closest&&t.closest('#crBug,#crRep'))&&!(LH&&LH.h.contains(t)&&t.matches&&t.matches(SEL))){dropLater=!!(LH&&LH.h.contains(t));close(true)}
  if(!coarse()||!isNum(t))return;if(t.dataset.crIm==null)t.dataset.crIm=t.getAttribute('inputmode')||'';t.setAttribute('inputmode','none')},true);
document.addEventListener('focusin',e=>{const t=e.target;if(!coarse()||!isNum(t))return;if(t.getAttribute('inputmode')!=='none'){if(t.dataset.crIm==null)t.dataset.crIm=t.getAttribute('inputmode')||'';t.setAttribute('inputmode','none')}open(t)});
/* typing on a hardware keyboard: keep the pad in step, Enter = Listo */
document.addEventListener('input',e=>{if(P&&e.target===el&&e.isTrusted){s=el.value;fresh=false;paint()}},true);
document.addEventListener('keydown',e=>{if(P&&e.target===el){if(e.key==='Enter'){e.preventDefault();close(true)}else if(e.key==='Escape'){el.value=orig;el.dispatchEvent(new Event('input',{bubbles:true}));close(null)}}},true);
/* the field went away (its bar re-rendered) */
setInterval(()=>{if(P&&el&&!el.isConnected)close(null)},400);
self.__crPad={open,close};
})();

/* Text fields on iPad/phone (Stephan 22 dic: "tengo que hacer varios pasos para ver el teclado"): iOS only opens the
   keyboard when a field gets focus from a real tap. When the app focused a field by itself (a window opening, a list
   re-drawing), the field sat focused with no keyboard, and tapping it again did nothing until you tapped away first.
   On touch screens the app now leaves a field alone unless the keyboard is already up (typing in a box that
   re-draws keeps working) or the focus comes straight from a tap; and a tap on a field that is already focused
   without a keyboard re-focuses it so the keyboard opens. */
(function(){
const touch=()=>matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1;
const TXT=/^(text|search|email|url|tel|password|)$/i;
const isTxt=el=>el&&((el.tagName==='TEXTAREA')||(el.tagName==='INPUT'&&TXT.test(el.getAttribute('type')||'')&&!/^(none|decimal|numeric)$/.test(el.getAttribute('inputmode')||''))||el.isContentEditable)&&!el.readOnly&&!el.disabled;
let kbAt=0,tapAt=0;
document.addEventListener('focusout',e=>{if(isTxt(e.target))kbAt=Date.now()},true);
['input','keydown'].forEach(k=>document.addEventListener(k,e=>{if(isTxt(e.target))kbAt=Date.now()},true));
document.addEventListener('pointerup',()=>{tapAt=Date.now()},true);
const F=HTMLElement.prototype.focus;
HTMLElement.prototype.focus=function(o){
  if(touch()&&isTxt(this)&&document.activeElement!==this){
    const a=document.activeElement,up=isTxt(a)||Date.now()-kbAt<1500,ua=navigator.userActivation?navigator.userActivation.isActive:Date.now()-tapAt<800;
    if(!up&&!ua&&!this.dataset.crForce)return}
  return F.call(this,o)};
/* iPad/phone keyboard covering the field (Stephan 22 dic, iPad landscape: the report box sat under the keyboard): the
   panel or bar holding the field moves up until the field shows above the keyboard, and comes back when it closes */
let KL=null,kbR=0;
function kbDrop(){if(!KL)return;const L=KL;KL=null;L.h.style.translate=L.tr;setTimeout(()=>{if(!KL||KL.h!==L.h)L.h.style.transition=L.tn},260)}
function kbFix(){const vv=window.visualViewport;if(!vv)return;const a=document.activeElement;
  if(!touch()||!isTxt(a)||innerHeight-vv.height<120){kbDrop();return}
  if(KL&&KL.el!==a)kbDrop();
  const top=vv.offsetTop+8,bottom=vv.offsetTop+vv.height-10,r=a.getBoundingClientRect();
  const need=r.bottom-bottom;if(need<=0&&r.top>=top)return;
  let h=a.parentElement;while(h&&h!==document.body){const ps=getComputedStyle(h).position;if(ps==='fixed'||ps==='absolute')break;h=h.parentElement}
  if(!h||h===document.body){try{a.scrollIntoView({block:'center'})}catch(e){}return}
  if(!KL)KL={h,el:a,tr:h.style.translate,tn:h.style.transition,d:0};
  const d=Math.max(0,KL.d+Math.min(need,r.top-top));if(Math.abs(d-KL.d)<2)return;KL.d=d;
  h.style.transition=(KL.tn?KL.tn+',':'')+'translate .22s ease-out';h.style.translate='0 '+(-d)+'px'}
const kbSoon=()=>{cancelAnimationFrame(kbR);kbR=requestAnimationFrame(kbFix)};
if(window.visualViewport){visualViewport.addEventListener('resize',kbSoon);visualViewport.addEventListener('scroll',kbSoon)}
document.addEventListener('focusin',e=>{if(isTxt(e.target)){setTimeout(kbFix,320);setTimeout(kbFix,700)}},true);
document.addEventListener('focusout',()=>setTimeout(()=>{if(!isTxt(document.activeElement))kbDrop()},120),true);
document.addEventListener('input',e=>{if(KL&&e.target===KL.el)kbSoon()},true);
/* focused by the app with no keyboard: the next finger tap on it blurs and re-focuses inside the tap, which iOS honours */
let downOn=null,dT=0;document.addEventListener('pointerdown',e=>{downOn=e.target;clearTimeout(dT);dT=setTimeout(()=>downOn=null,1500)},true);
document.addEventListener('focusin',e=>{const t=e.target;if(isTxt(t))t.__crProg=touch()&&downOn!==t&&!(downOn&&downOn.closest&&downOn.closest('label')&&downOn.closest('label').contains(t))&&Date.now()-kbAt>=1500},true);
document.addEventListener('touchend',e=>{const t=e.target;if(!touch()||!isTxt(t)||document.activeElement!==t||!t.__crProg)return;
  t.__crProg=false;if(e.changedTouches&&e.changedTouches[0]&&e.changedTouches[0].touchType==='stylus')return;
  try{t.blur();F.call(t)}catch(err){}},true);
})();
