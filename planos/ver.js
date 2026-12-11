self.__crVer={"v": "7.19.4", "d": "11 dic", "n": ["⭐ Mail tiene arriba “Para ti”: los correos ligados a tus gotas y los que Gemini ve prioritarios, con “Resolver antes del …” cuando mencionan una fecha. Un punto rojo o amarillo marca la prioridad en la lista.", "👉 Desliza un correo a la derecha para marcarlo no leído (o leído) y a la izquierda para crear una gota en Gotero y asignarla.", "↩️ Responder se abre abajo del hilo, en blanco como en Gmail y sin el correo anterior a la vista (se adjunta citado al enviar). Toca los nombres para cambiar destinatarios y ⤢ para escribir en grande. Ctrl+Enter envía.", "🔤 Los correos se leen siempre en fondo blanco con letra oscura, aunque uses el modo oscuro.", "📎 Los PDF adjuntos se abren dentro de la app. Si parece un submittal te lo sugiere: ábrelo como submittal, fírmalo y toca “Responder al correo” para devolverlo firmado como respuesta, con el PDF ya adjunto.", "📌 En Mail solo se mueven la lista y el correo, la página ya no. El correo abierto queda marcado en rojo y siempre visible en la lista."]};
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

/* what's new: shown once after an update (not on first install) */
(function(){const V=self.__crVer||{};let seen=null;try{seen=localStorage.getItem('cr-ver-seen');localStorage.setItem('cr-ver-seen',V.v||'')}catch(e){return}
  if(!seen||seen===V.v||!(V.n&&V.n.length))return;
  addEventListener('load',()=>setTimeout(()=>{const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));const d=document.createElement('div');d.id='crNews';
    d.innerHTML='<b>✨ Novedades de la versión '+esc(V.v)+'</b><ul>'+V.n.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><button type="button">Entendido</button>';
    const st=document.createElement('style');st.textContent='#crNews{position:fixed;right:14px;bottom:30px;z-index:2147483000;max-width:min(380px,calc(100vw - 28px));background:#0D1F1C;color:#F2EFE9;border-radius:14px;padding:14px 16px;font:14px/1.4 Montserrat,system-ui,sans-serif;box-shadow:0 10px 30px #0006}#crNews ul{margin:8px 0 10px;padding-left:18px}#crNews li{margin:3px 0}#crNews button{background:#8F4F3B;color:#F2EFE9;border:0;border-radius:8px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer}@media print{#crNews{display:none}}';
    document.head.appendChild(st);document.body.appendChild(d);d.querySelector('button').onclick=()=>d.remove()},900))})();
