/* Cieloroto: "Mi cuenta de IA" (v7.47).
   Each person can link their own AI key (Google Gemini from AI Studio, or OpenAI) to use the heavy AI features
   with their own quota, for example Render in Dibujo.
   - On the device the key lives in localStorage cr-ia-mia. To reach the person's other devices it is saved SEALED
     (AES-GCM) on the studio service under their Google account (worker /ia/mia); never in Drive or in the team data.
   - Render goes straight from this device to Google / OpenAI with the key.
   - The other AI features (handwriting, mail priority, replies, weekly summary) keep using the studio key. If the studio
     key has no quota, they retry with this person's Gemini key, sent to the studio service for that one request only
     (header X-CR-UKey, not stored). With "use it for everything" on, they always use it. */
(function(){
const LS='cr-ia-mia',GB='https://generativelanguage.googleapis.com/v1beta/',OB='https://api.openai.com/v1/';
const es=()=>{try{return (localStorage.getItem('cr-lang')||'es')!=='en'}catch(e){return true}};
const tt=(en,s)=>es()?s:en;
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let C={};try{C=JSON.parse(localStorage.getItem(LS)||'{}')||{}}catch(e){C={}}
function save(){try{localStorage.setItem(LS,JSON.stringify(C))}catch(e){}paintAll()}
const prov=k=>/^AIza[0-9A-Za-z_-]{30,}$/.test(k)?'gemini':/^sk-[0-9A-Za-z_-]{20,}$/.test(k)?'openai':'';
const has=()=>!!(C.k&&C.p);
const pname=p=>p==='openai'?'OpenAI':'Google Gemini';
const mask=k=>k?k.slice(0,4)+'…'+k.slice(-4):'';
const F0=window.fetch.bind(window);

/* ---------- model lists ---------- */
const ver=n=>parseFloat((n.match(/^gemini-([\d.]+)/)||[])[1]||0);
async function gemList(key,signal){
  const r=await F0(GB+'models?pageSize=200',{headers:{'x-goog-api-key':key},signal});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){const m=(j.error&&j.error.message)||('HTTP '+r.status);throw new Error(/API key not valid|API_KEY_INVALID/i.test(m)?tt('That key is not valid. Copy it again from AI Studio.','Esa clave no es válida. Cópiala otra vez de AI Studio.'):m)}
  const all=(j.models||[]).filter(m=>(m.supportedGenerationMethods||[]).includes('generateContent')).map(m=>String(m.name).replace(/^models\//,''));
  const img=all.filter(n=>/^gemini-[\d.]+-.*image/.test(n)&&!/tts|audio|live|embedding/.test(n));
  const sc=n=>ver(n)*100+(/flash/.test(n)?100:0)-(/preview/.test(n)?5:0);img.sort((a,b)=>sc(b)-sc(a));
  return {img,txt:all.filter(n=>/^gemini-[\d.]+-flash/.test(n)&&!/image|tts|audio|live|embedding/.test(n))};
}
async function oaList(key,signal){
  const r=await F0(OB+'models',{headers:{Authorization:'Bearer '+key},signal});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){const m=(j.error&&j.error.message)||('HTTP '+r.status);throw new Error(r.status===401?tt('That key is not valid. Copy it again from platform.openai.com.','Esa clave no es válida. Cópiala otra vez de platform.openai.com.'):m)}
  const img=(j.data||[]).map(m=>m.id).filter(n=>/^gpt-image/.test(n));
  const sc=n=>parseFloat((n.match(/gpt-image-([\d.]+)/)||[])[1]||1)*10-(/mini/.test(n)?5:0);img.sort((a,b)=>sc(b)-sc(a));
  return {img,txt:[]};
}
const imgModel=()=>C.im&&(C.ims||[]).includes(C.im)?C.im:(C.ims||[])[0]||(C.p==='openai'?'gpt-image-1':'gemini-2.5-flash-image');

/* ---------- render straight from this device ---------- */
const J=(o,st)=>new Response(JSON.stringify(o),{status:st||200,headers:{'Content-Type':'application/json'}});
function why(p,st,msg){msg=String(msg||'');
  if(st===429||/quota|RESOURCE_EXHAUSTED|billing|insufficient_quota/i.test(msg))return p==='gemini'
    ?tt('your Gemini key has no quota for images. Turn on billing for that key’s project in AI Studio (Settings › My AI account › how to).','tu clave de Gemini no tiene cupo para imágenes. Activa la facturación del proyecto de esa clave en AI Studio (Ajustes › Mi cuenta de IA › paso a paso).')
    :tt('your OpenAI account has no credit. Add credit at platform.openai.com › Billing.','tu cuenta de OpenAI no tiene saldo. Agrega saldo en platform.openai.com › Billing.');
  if(st===401||st===403||/API key not valid|invalid_api_key/i.test(msg))return tt('your AI key was rejected. Check it in Settings › My AI account.','tu clave de IA fue rechazada. Revísala en Ajustes › Mi cuenta de IA.');
  if(/organization must be verified|verify/i.test(msg)&&p==='openai')return tt('OpenAI asks you to verify your organization before using its image model (platform.openai.com › Settings › Organization).','OpenAI pide verificar tu organización antes de usar su modelo de imágenes (platform.openai.com › Settings › Organization).');
  return msg.slice(0,300)||('HTTP '+st)}
async function renderOwn(init){
  let b={};try{b=JSON.parse(init.body)}catch(e){return J({error:'bad'})}
  const signal=init.signal;
  try{
    if(!C.ims||!C.ims.length||Date.now()-(C.lt||0)>864e5){const L=C.p==='openai'?await oaList(C.k,signal):await gemList(C.k,signal);C.ims=L.img;C.lt=Date.now();save()}
    let out;
    if(C.p==='openai'){
      const fd=new FormData();fd.append('model',imgModel());fd.append('prompt',String(b.prompt||'').slice(0,30000));
      const bl=(d,t)=>new Blob([Uint8Array.from(atob(d),c=>c.charCodeAt(0))],{type:t});
      fd.append('image[]',bl(b.img,'image/png'),'boceto.png');(b.refs||[]).slice(0,4).forEach((r,i)=>fd.append('image[]',bl(r,'image/jpeg'),'ref'+(i+1)+'.jpg'));
      fd.append('size','auto');fd.append('n','1');
      const r=await F0(OB+'images/edits',{method:'POST',headers:{Authorization:'Bearer '+C.k},body:fd,signal});
      const j=await r.json().catch(()=>({}));if(!r.ok)return J({error:why('openai',r.status,j.error&&j.error.message)});
      const d=(j.data||[])[0];if(!d||!d.b64_json)return J({error:tt('OpenAI sent no image','OpenAI no devolvió imagen')});
      out={img:d.b64_json,mime:'image/png'};
    }else{
      const parts=[{inline_data:{mime_type:'image/png',data:b.img}},...(b.refs||[]).slice(0,4).map(r=>({inline_data:{mime_type:'image/jpeg',data:r}})),{text:String(b.prompt||'')}];
      const L=C.im&&C.ims.includes(C.im)?[C.im]:C.ims.slice(0,3);if(!L.length)L.push('gemini-2.5-flash-image');
      let r=null,j={};
      for(const m of L){r=await F0(GB+'models/'+m+':generateContent',{method:'POST',signal,headers:{'Content-Type':'application/json','x-goog-api-key':C.k},body:JSON.stringify({contents:[{role:'user',parts}],generationConfig:{responseModalities:['TEXT','IMAGE']}})});
        j=await r.json().catch(()=>({}));if(r.ok||![404,500,502,503,504].includes(r.status))break}
      if(!r.ok)return J({error:why('gemini',r.status,j.error&&j.error.message)});
      const ps=((((j.candidates||[])[0]||{}).content||{}).parts||[]);const im=ps.find(p=>p.inlineData||p.inline_data);
      if(!im)return J({error:tt('Gemini sent no image','Gemini no devolvió imagen'),detail:ps.map(p=>p.text||'').join(' ').slice(0,300)});
      const d=im.inlineData||im.inline_data;out={img:d.data,mime:d.mimeType||d.mime_type||'image/png'};
    }
    count('r');return J(out);
  }catch(e){if(e&&e.name==='AbortError')throw e;return J({error:String(e&&e.message||e)})}
}
function count(k){const m=new Date().toISOString().slice(0,7);if(!C.u||C.u.m!==m)C.u={m};C.u[k]=(C.u[k]||0)+1;save()}

/* ---------- every AI call of the app passes here ---------- */
const AI=/\/ia\/(render|escritura|prioridad|respuesta|resumen|correos)(?:[?#]|$)/;
window.fetch=async function(input,init){
  const url=typeof input==='string'?input:(input&&input.url)||'';const m=AI.exec(url);
  if(!m||!has()||!init||String(init.method||'').toUpperCase()!=='POST')return F0(input,init);
  if(m[1]==='render')return renderOwn(init);
  if(C.p!=='gemini')return F0(input,init);
  const mine=()=>{count('t');return F0(input,{...init,headers:{...(init.headers||{}),'X-CR-UKey':C.k}})};
  if(C.all)return mine();
  const r=await F0(input,init);
  try{const j=await r.clone().json();if(j&&j.error&&/gemini 4(29|03)|nokey|nomodel/.test(j.error))return mine()}catch(e){}
  return r};

/* ---------- the same key on all of this person's devices ----------
   Saved sealed on the studio service under the person's Google account (worker /ia/mia). Another device signed in with
   the same Google account picks it up by itself. Nothing goes to Drive or to the shared team data. */
async function gt(inter){const S=window.__crSync;
  try{const j=JSON.parse(localStorage.getItem('cr-off-tok')||'null');if(j&&Date.now()<j.e-60000)return j.t}catch(e){}
  try{if(S&&S.keep&&S.keep.on&&S.keep.on()){const t=await S.keep.tok();if(t)return typeof t==='string'?t:t.t||''}}catch(e){}
  if(inter&&S&&S.drv&&S.drv.tok){try{return await S.drv.tok()}catch(e){}}return ''}
async function cloud(op,extra,inter){const P=window.__crPush;if(!P||!P.base||!P.key)throw new Error('off');const g=await gt(inter);if(!g)throw new Error('google');
  const r=await F0(P.base.replace(/\/?$/,'/')+'ia/mia',{method:'POST',headers:{'Content-Type':'application/json','X-CR-Key':P.key},body:JSON.stringify({op,gt:g,...(extra||{})})});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('http '+r.status));return j}
const push=inter=>has()?cloud('put',{k:C.k,p:C.p,im:C.im||'',all:!!C.all},inter).then(()=>{C.cl=Date.now();C.sy=1;save()}).catch(()=>{C.sy=0;save()}):Promise.resolve();
let pulling=0,lastPull=0;
async function pull(force){if(pulling||(!force&&Date.now()-lastPull<10*60000)||!navigator.onLine)return;pulling=1;lastPull=Date.now();
  try{const j=await cloud('get');
    if(j.none){if(C.k&&C.cl){const tab=C.tab;C={tab};save();toastIA(tt('Your AI account was unlinked on another device.','Tu cuenta de IA se desvinculó desde otro aparato.'))}else if(C.k&&!C.cl)push()}
    else if(j.k&&(j.k!==C.k||(j.at||0)>(C.cl||0))){const nw=j.k!==C.k;C={...C,k:j.k,p:j.p,im:j.im||'',all:!!j.all,cl:j.at||Date.now(),sy:1,ims:nw?[]:C.ims,lt:nw?0:C.lt};save();if(nw)toastIA(tt('Your AI account is linked on this device too.','Tu cuenta de IA ya quedó vinculada también en este aparato.'))}}
  catch(e){}finally{pulling=0}}
function toastIA(m){const t=document.getElementById('toast');if(t){t.textContent=m;t.hidden=false;setTimeout(()=>t.hidden=true,4200)}}
setTimeout(()=>pull(true),4000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()});addEventListener('online',()=>pull(true));

/* ---------- window: a step-by-step guide that ends with the key linked ---------- */
const L_={studio:'https://aistudio.google.com/apikey',bill:'https://console.cloud.google.com/billing',usage:'https://aistudio.google.com/usage',dev:'https://developers.google.com/program',oaKeys:'https://platform.openai.com/api-keys',oaBill:'https://platform.openai.com/settings/organization/billing/overview'};
const STEPS_=()=>({gemini:[
  {t:tt('Open Google AI Studio','Abre Google AI Studio'),b:tt('Sign in with the Google account that has your Gemini Pro plan (your personal one, not the work one). If another account opens, change it with the round picture at the top right.','Entra con la cuenta de Google que tiene tu plan Gemini Pro (la personal, no la del trabajo). Si se abre otra cuenta, cámbiala con la foto redonda de arriba a la derecha.'),a:[[L_.studio,tt('Open AI Studio','Abrir AI Studio')]]},
  {t:tt('Create the key','Crea la clave'),b:tt('Press “Create API key”. If it asks for a project, choose “Create project” with any name (e.g. Cieloroto). Then press the copy icon beside the key (it starts with AIza…).','Toca “Create API key” (Crear clave de API). Si te pide un proyecto, elige “Create project” con cualquier nombre (por ejemplo Cieloroto). Después toca el ícono de copiar junto a la clave (empieza con AIza…).'),a:[[L_.studio,tt('Open the keys page','Abrir la página de claves')]]},
  {t:tt('Turn on billing (for images)','Activa la facturación (para imágenes)'),b:tt('The Gemini Pro subscription doesn’t include API use: Google bills the API apart. For renders, the key’s project needs billing: beside the key press “Set up billing”, or open Google Cloud Billing, link a card to that project. Each render costs a few cents and Google charges only what you use.','La suscripción Gemini Pro no incluye el uso por API: Google la cobra aparte. Para renders, el proyecto de la clave necesita facturación: junto a la clave toca “Set up billing”, o abre Google Cloud Billing y liga una tarjeta a ese proyecto. Cada render cuesta unos centavos y Google cobra solo lo que uses.'),a:[[L_.bill,tt('Open billing','Abrir facturación')],[L_.usage,tt('See my usage','Ver mi uso')]]},
  {t:tt('Optional: free monthly credits','Opcional: créditos gratis cada mes'),b:tt('With Google AI Pro you can join the Google Developer Program and claim monthly Google Cloud credits; they pay for the API. Skip this if you don’t want to.','Con Google AI Pro puedes entrar al Google Developer Program y reclamar créditos mensuales de Google Cloud; esos pagan la API. Sáltate esto si no quieres.'),a:[[L_.dev,tt('Open Developer Program','Abrir Developer Program')]],opt:1}],
 openai:[
  {t:tt('Open OpenAI keys','Abre las claves de OpenAI'),b:tt('Sign in at platform.openai.com, press “Create new secret key” and copy it (it starts with sk-…).','Entra a platform.openai.com, toca “Create new secret key” y cópiala (empieza con sk-…).'),a:[[L_.oaKeys,tt('Open OpenAI','Abrir OpenAI')]]},
  {t:tt('Add credit','Agrega saldo'),b:tt('In Billing add some credit. OpenAI may ask you to verify your organization before using its image model. With OpenAI only Render uses your account; the rest stays with Gemini.','En Billing agrega saldo. OpenAI puede pedirte verificar tu organización antes de usar su modelo de imágenes. Con OpenAI solo Render usa tu cuenta; lo demás sigue con Gemini.'),a:[[L_.oaBill,tt('Open billing','Abrir facturación')]]}]});
let W={p:'gemini',i:-1};
const ext=u=>`<a class="btn sm pri iam-go" href="${E(u[0])}" target="_blank" rel="noopener">${E(u[1])} ↗</a>`;
function dots(n,i){return `<div class="iam-dots" aria-hidden="true">${Array.from({length:n},(_,k)=>`<i class="${k<i?'d':k===i?'c':''}"></i>`).join('')}</div>`}
function wizHTML(){const S=STEPS_()[W.p],n=S.length+1;
  if(W.i<0)return `<p class="small muted" style="margin:0">${E(tt('Link your own AI account to use the heavy features (Render in Dibujo) with your own quota. You do it once: it turns on by itself on your other devices with the same Google account. The key isn’t shared with the team or saved in the studio’s Drive.','Vincula tu propia cuenta de IA para usar las funciones pesadas (Render en Dibujo) con tu propio cupo. Lo haces una vez: se activa sola en tus otros aparatos con la misma cuenta de Google. La clave no se comparte con el equipo ni se guarda en el Drive del estudio.'))}</p>
   <div class="iam-pick"><button type="button" class="iam-opt" data-iam="start:gemini"><b>Google Gemini</b><span class="small muted">${E(tt('Recommended · AI Studio key','Recomendado · clave de AI Studio'))}</span></button><button type="button" class="iam-opt" data-iam="start:openai"><b>OpenAI</b><span class="small muted">${E(tt('Render only','Solo Render'))}</span></button></div>
   <button type="button" class="lnk small" data-iam="have">${E(tt('I already have my key','Ya tengo mi clave'))}</button>`;
  if(W.i<S.length){const s=S[W.i];return `${dots(n,W.i)}<div class="iam-step" data-k="${W.p}${W.i}"><div class="iam-num">${W.i+1}</div><div><b>${E(s.t)}</b>${s.opt?` <span class="small muted">· ${E(tt('optional','opcional'))}</span>`:''}<p class="small" style="margin:6px 0 10px">${E(s.b)}</p><div class="row" style="gap:8px;flex-wrap:wrap">${s.a.map(ext).join('')}</div></div></div>
   <div class="mact"><button type="button" class="btn sm ghost" data-iam="back">${E(tt('Back','Atrás'))}</button><button type="button" class="btn sm" data-iam="next">${E(s.opt?tt('Skip / next','Saltar / siguiente'):tt('Done, next','Listo, siguiente'))}</button></div>`}
  return `${dots(n,S.length)}<div class="iam-step" data-k="${W.p}k"><div class="iam-num">${S.length+1}</div><div style="flex:1;min-width:0"><b>${E(tt('Paste your key here','Pega tu clave aquí'))}</b>
   <div class="row" style="gap:6px;margin-top:8px"><input class="inp" id="iamKey" type="password" autocomplete="off" spellcheck="false" style="flex:1;min-width:0" placeholder="${W.p==='openai'?'sk-…':'AIza…'}"><button type="button" class="btn sm" data-iam="paste">${E(tt('Paste','Pegar'))}</button><button type="button" class="btn sm ghost" data-iam="show" aria-label="${E(tt('Show','Mostrar'))}">👁</button></div>
   <p class="small muted" style="margin:6px 0 0">${E(tt('It is checked with '+(W.p==='openai'?'OpenAI':'Google')+' and then turns on in all your devices.','Se revisa con '+(W.p==='openai'?'OpenAI':'Google')+' y después se activa en todos tus aparatos.'))}</p></div></div>
   <div class="mact"><button type="button" class="btn sm ghost" data-iam="back">${E(tt('Back','Atrás'))}</button><button type="button" class="btn sm pri" data-iam="link">${E(tt('Connect','Conectar'))}</button></div>`}
function linkedHTML(){const u=C.u&&C.u.m===new Date().toISOString().slice(0,7)?C.u:{};
  return `<div class="iam-card"><div style="min-width:0"><b>${E(pname(C.p))}</b> <span class="small muted">· ${E(mask(C.k))}</span><div class="small muted">${E(tt('Render with','Render con'))} <b>${E(imgModel())}</b>${u.r?` · ${E(tt(u.r+' renders this month',u.r+' renders este mes'))}`:''}${u.t?` · ${E(tt(u.t+' other uses',u.t+' otros usos'))}`:''}</div>
   <div class="small ${C.sy?'muted':''}">${C.sy?'☁︎ '+E(tt('On all your devices with this Google account','En todos tus aparatos con esta cuenta de Google')):'⚠︎ '+E(tt('Only on this device for now (sign in to Google to share it with your devices).','Por ahora solo en este aparato (entra a Google para pasarla a tus aparatos).'))+` <button type="button" class="lnk" data-iam="sync">${E(tt('Retry','Reintentar'))}</button>`}</div></div><span class="iam-ok">✓ ${E(tt('Linked','Vinculada'))}</span></div>
   ${(C.ims||[]).length>1?`<label class="fld">${E(tt('Image model','Modelo de imagen'))}<select class="sel" id="iamIm">${C.ims.map(m=>`<option value="${E(m)}"${m===imgModel()?' selected':''}>${E(m)}${/pro/.test(m)?' · '+E(tt('best quality','mejor calidad')):/flash/.test(m)?' · '+E(tt('fast, cheaper','rápido, más barato')):''}</option>`).join('')}</select></label>`:''}
   ${C.p==='gemini'?`<label class="row small" style="gap:8px;align-items:flex-start"><input type="checkbox" id="iamAll" ${C.all?'checked':''}><span>${E(tt('Use it for ALL the AI in the app (handwriting, mail, replies). Off: only Render, and the rest when the studio key runs out.','Usarla para TODA la IA de la app (escritura, correo, respuestas). Apagado: solo Render, y lo demás cuando a la clave del estudio se le acabe el cupo.'))}</span></label>`:''}
   <div class="mact" style="justify-content:flex-start"><button type="button" class="btn sm" data-iam="test">${E(tt('Test','Probar'))}</button><button type="button" class="btn sm ghost" data-iam="guide">${E(tt('See the steps again','Ver los pasos otra vez'))}</button><button type="button" class="btn sm ghost" data-iam="off">${E(tt('Unlink','Desvincular'))}</button></div>`}
function boxHTML(){return `<h2 class="iam-h"><span class="iam-orb${has()?' on':''}" aria-hidden="true"><i></i><i></i><i></i></span>${E(tt('My AI account','Mi cuenta de IA'))}</h2>
  ${has()&&!W.g?linkedHTML():wizHTML()}<p class="iam-msg small" id="iamMsg" hidden></p>`}
function paintAll(){document.querySelectorAll('.iam-box').forEach(b=>{const x=b.querySelector('.iam-x');b.innerHTML=boxHTML();if(x)b.prepend(x)})}
function msg(b,t,ok){b=b&&b.isConnected?b:document.querySelector('.iam-box');const m=b&&b.querySelector('#iamMsg');if(!m)return;m.textContent=t;m.hidden=!t;m.className='iam-msg small '+(ok?'ok':ok===false?'bad':'')}
function open(){W={p:C.tab||'gemini',i:-1};let w=document.getElementById('iamMod');if(w)w.remove();w=document.createElement('div');w.className='modal iam-mod';w.id='iamMod';
  w.innerHTML=`<div class="mbox iam-box" role="dialog" aria-modal="true"></div>`;document.body.append(w);w.firstChild.innerHTML=boxHTML();
  const close=document.createElement('button');close.type='button';close.className='iam-x';close.setAttribute('aria-label',tt('Close','Cerrar'));close.textContent='✕';w.firstChild.prepend(close);
  w.addEventListener('click',e=>{if(e.target===w||e.target.closest('.iam-x'))w.remove()});pull(true)}
function setHTML(){return `<section class="sec iam-box" id="iamSec">${boxHTML()}</section>`}
async function link(b,key){key=String(key||'').trim();const p=prov(key);
  if(!p){msg(b,tt('That doesn’t look like a Gemini (AIza…) or OpenAI (sk-…) key. Copy it again.','Eso no parece una clave de Gemini (AIza…) ni de OpenAI (sk-…). Cópiala otra vez.'),false);return}
  msg(b,tt('Checking the key…','Revisando la clave…'));
  try{const L=p==='openai'?await oaList(key):await gemList(key);
    if(!L.img.length&&p==='openai'){msg(b,tt('This OpenAI account has no image model available yet (it may need organization verification).','Esta cuenta de OpenAI todavía no tiene modelo de imágenes (puede pedir verificar la organización).'),false);return}
    C={...C,k:key,p,ims:L.img,lt:Date.now(),im:'',tab:p,sy:0};W.g=0;save();spark();msg(b,tt('Linked. Passing it to your other devices…','Listo, vinculada. Pasándola a tus otros aparatos…'),true);
    await push(true);msg(b,C.sy?tt('Linked on all your devices. Render in Dibujo now uses your account.','Vinculada en todos tus aparatos. Render en Dibujo ya usa tu cuenta.'):tt('Linked on this device. It couldn’t reach your other devices yet; it retries by itself.','Vinculada en este aparato. Todavía no se pudo pasar a tus otros aparatos; lo reintenta sola.'),true)}
  catch(e){msg(b,String(e&&e.message||e),false)}}
async function test(b){msg(b,tt('Testing…','Probando…'));
  try{if(C.p==='openai'){const L=await oaList(C.k);C.ims=L.img;C.lt=Date.now();save();msg(b,tt('The key works. ','La clave funciona. ')+(L.img.length?tt('Image model: ','Modelo de imagen: ')+imgModel():tt('No image model yet.','Todavía sin modelo de imagen.')),!!L.img.length);return}
    const L=await gemList(C.k);C.ims=L.img;C.lt=Date.now();save();
    const m=L.txt[0]||'gemini-flash-latest';const r=await F0(GB+'models/'+m+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':C.k},body:JSON.stringify({contents:[{role:'user',parts:[{text:'Reply with OK'}]}],generationConfig:{maxOutputTokens:5}})});
    if(r.ok)msg(b,tt('The key works. If Render says “no quota”, turn on billing for its project (step 3).','La clave funciona. Si Render dice “sin cupo”, activa la facturación de su proyecto (paso 3).'),true);
    else{const j=await r.json().catch(()=>({}));msg(b,why('gemini',r.status,j.error&&j.error.message),false)}}
  catch(e){msg(b,String(e&&e.message||e),false)}}
function spark(){const h=document.querySelector('.iam-box .iam-orb');if(!h||matchMedia('(prefers-reduced-motion: reduce)').matches||localStorage.getItem('cr-anim')==='0')return;
  for(let i=0;i<12;i++){const s=document.createElement('span');s.className='iam-spk';const a=i/12*Math.PI*2;s.style.setProperty('--dx',Math.cos(a)*30+'px');s.style.setProperty('--dy',Math.sin(a)*30+'px');s.style.animationDelay=(i%3)*40+'ms';h.append(s);setTimeout(()=>s.remove(),1000)}}
function step(d){paintAll();document.querySelectorAll('.iam-step').forEach(x=>x.style.setProperty('--iamdx',(d<0?-24:24)+'px'))}
document.addEventListener('click',async e=>{const t=e.target instanceof Element&&e.target.closest('[data-iam]');if(!t)return;const b=t.closest('.iam-box');const [k,v]=t.dataset.iam.split(':');
  if(k==='open'){open();return}
  if(k==='start'){W.p=v;W.i=0;C.tab=v;step(1)}
  else if(k==='have'){W.i=STEPS_()[W.p].length;step(1)}
  else if(k==='next'){W.i++;step(1)}
  else if(k==='back'){W.i=W.i<=0?-1:W.i-1;step(-1)}
  else if(k==='guide'){W={p:C.p||'gemini',i:0,g:1};step(1)}
  else if(k==='link')link(b,(b.querySelector('#iamKey')||{}).value);
  else if(k==='paste'){try{const x=await navigator.clipboard.readText();const i=b.querySelector('#iamKey');if(i&&x){i.value=x.trim();i.classList.add('iam-flash');setTimeout(()=>i.classList.remove('iam-flash'),600)}}catch(x){msg(b,tt('Paste it with a long press (or Ctrl+V).','Pégala con presión larga (o Ctrl+V).'))}}
  else if(k==='show'){const i=b.querySelector('#iamKey');if(i)i.type=i.type==='password'?'text':'password'}
  else if(k==='off'){const tab=C.tab,was=C.k;C={tab};W={p:tab||'gemini',i:-1};save();msg(b,tt('Unlinking on all your devices…','Desvinculando en todos tus aparatos…'));
    try{if(was)await cloud('del',null,true);msg(b,tt('Unlinked on all your devices.','Desvinculada en todos tus aparatos.'),true)}catch(x){msg(b,tt('Unlinked here. Your other devices will follow when they can reach the service.','Desvinculada aquí. Tus otros aparatos la quitan cuando se conecten.'),true)}}
  else if(k==='test')test(b);
  else if(k==='sync'){await push(true);paintAll()}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='iamKey'){e.preventDefault();link(e.target.closest('.iam-box'),e.target.value)}if(e.key==='Escape'){const w=document.getElementById('iamMod');if(w)w.remove()}});
document.addEventListener('change',e=>{const t=e.target;if(t.id==='iamAll'){C.all=t.checked;save();push()}else if(t.id==='iamIm'){C.im=t.value;save();push()}});
const st=document.createElement('style');st.textContent=`
.iam-mod{z-index:9000}.iam-mod .mbox{position:relative;animation:iamIn .32s cubic-bezier(.2,1.3,.4,1)}
@keyframes iamIn{from{opacity:0;transform:translateY(14px) scale(.96)}}
.iam-x{position:absolute;top:10px;right:12px;background:none;border:0;color:inherit;opacity:.6;font-size:18px;cursor:pointer}
.iam-h{display:flex;align-items:center;gap:10px;margin:0}
.iam-orb{position:relative;width:26px;height:26px;flex:none;display:inline-block}
.iam-orb i{position:absolute;inset:0;border:1.6px solid currentColor;border-radius:50%;opacity:.55}
.iam-orb i:nth-child(2){inset:5px;opacity:.75}.iam-orb i:nth-child(3){inset:10px;background:currentColor;opacity:.9}
.iam-orb.on{color:#1E7A46}.iam-orb.on i:nth-child(1){animation:iamPulse 2.6s ease-out infinite}.iam-orb.on i:nth-child(2){animation:iamPulse 2.6s ease-out .5s infinite}
@keyframes iamPulse{0%{transform:scale(.7);opacity:.8}70%,100%{transform:scale(1.35);opacity:0}}
.iam-spk{position:absolute;left:50%;top:50%;width:5px;height:5px;margin:-2.5px;border-radius:50%;background:#B5533C;animation:iamSpk .8s cubic-bezier(.2,.7,.3,1) forwards}
@keyframes iamSpk{to{transform:translate(var(--dx),var(--dy)) scale(.3);opacity:0}}
.iam-card{display:flex;justify-content:space-between;align-items:center;gap:10px;border:1px solid var(--line,#3334);border-radius:12px;padding:10px 12px;animation:iamIn .3s ease}
.iam-ok{color:#1E7A46;font-weight:600;font-size:13px;white-space:nowrap}
.iam-msg{margin:0;padding:8px 10px;border-radius:10px;background:#8881;animation:iamIn .25s ease}.iam-msg.ok{background:#1E7A4622}.iam-msg.bad{background:#B5533C22}
.iam-dots{display:flex;gap:6px}.iam-dots i{height:4px;flex:1;border-radius:4px;background:#8884;transition:background .3s}.iam-dots i.d{background:#1E7A46}.iam-dots i.c{background:#B5533C}
.iam-step{display:flex;gap:12px;align-items:flex-start;animation:iamSlide .32s cubic-bezier(.2,.9,.3,1)}
@keyframes iamSlide{from{opacity:0;transform:translateX(var(--iamdx,24px))}}
.iam-num{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#B5533C;color:#fff;font-weight:700}
.iam-go{text-decoration:none}
.iam-pick{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.iam-opt{display:grid;gap:3px;text-align:left;padding:14px;border-radius:14px;border:1px solid var(--line,#8884);background:none;color:inherit;cursor:pointer;transition:transform .18s,border-color .18s}
.iam-opt:hover{transform:translateY(-2px);border-color:#B5533C}.iam-opt:active{transform:scale(.97)}
.dbrnacc{display:flex;align-items:center;gap:10px;width:100%;margin-top:4px;padding:8px 10px;border-radius:12px;border:1px dashed #8886;background:none;color:inherit;font:inherit;font-size:13px;text-align:left;cursor:pointer;transition:border-color .2s,transform .15s}.dbrnacc:hover{border-color:#B5533C}.dbrnacc:active{transform:scale(.98)}.dbrnacc .iam-orb{width:20px;height:20px}.dbrnacc .iam-orb i:nth-child(2){inset:4px}.dbrnacc .iam-orb i:nth-child(3){inset:8px}
.iam-flash{animation:iamFlash .6s ease}@keyframes iamFlash{30%{box-shadow:0 0 0 3px #1E7A4666}}
@media (prefers-reduced-motion:reduce){.iam-mod .mbox,.iam-card,.iam-msg,.iam-step,.iam-opt,.iam-orb.on i{animation:none!important}}`;
document.head.append(st);
window.__crIA={has,open,setHTML,provider:()=>C.p||'',_renderOwn:renderOwn};
})();
