self.__crVer={"v": "7.5", "d": "10 dic 10:35"};
/* Cieloroto: version label (bottom right) and "new version ready" button */
(function(){
const V=self.__crVer||{v:'?',d:''};
function paint(){let e=document.getElementById('crVer');if(!e){e=document.createElement('button');e.type='button';e.id='crVer';document.body.appendChild(e);
  e.onclick=async()=>{if(e.classList.contains('up')){location.reload();return}e.textContent='Buscando actualización…';try{const r=await navigator.serviceWorker.getRegistration();if(r)await r.update()}catch(err){}setTimeout(()=>{if(!e.classList.contains('up'))e.textContent=lab()},2500)}}
  e.textContent=lab()}
const lab=()=>'Versión '+V.v+(V.d?' · '+V.d:'');
const st=document.createElement('style');st.textContent='#crVer{position:fixed;right:10px;bottom:6px;z-index:8000;background:none;border:0;padding:2px 4px;font:11px/1.2 system-ui,sans-serif;color:#8a8f8c;opacity:.75;cursor:pointer}#crVer.up{background:#1E7A46;color:#fff;opacity:1;border-radius:14px;padding:7px 12px;font-weight:600;box-shadow:0 4px 14px #0004}@media print{#crVer{display:none}}';document.head.appendChild(st);
addEventListener('load',paint);
if('serviceWorker' in navigator){
  // a newer version was installed while the app was open: offer a one-tap update
  let had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had){had=true;return}const e=document.getElementById('crVer');if(e){e.classList.add('up');e.textContent='✨ Nueva versión lista · Toca para actualizar'}});
  // look for updates when the app comes back to the screen
  document.addEventListener('visibilitychange',async()=>{if(document.visibilityState==='visible'){try{const r=await navigator.serviceWorker.getRegistration();if(r)r.update()}catch(e){}}});
}
})();
