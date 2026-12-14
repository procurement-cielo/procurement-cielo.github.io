self.__crVer={"v": "7.23", "d": "14 dic", "n": ["📅 Nueva pestaña Calendario (al final): ves todo el mes de un vistazo, y también semana, día o agenda. Toca un día para programar una visita, reunión o entrega.", "👥 Invita al equipo y a externos: les llega el aviso en la app y, si quieres, la invitación por Gmail que se agrega a su calendario.", "💧 Las tareas de Gotero con fecha salen en el calendario; arrástralas a otro día para cambiarles la fecha. Un evento puede crear su tarea y la tarea sigue al evento si lo mueves.", "✉️ En Mail, el botón “Agendar” arma el evento desde el correo (asunto, fecha, hora y personas).", "📆 Tus reuniones de Google Calendar también aparecen, y los eventos del equipo salen en “Reuniones de hoy” y en el calendario de Gotero.", "📱 Widget para Android: tus tareas de Gotero y reuniones de hoy en la pantalla de inicio (app Cieloroto para Android).", "🔐 La sesión de Google puede quedar iniciada: la app deja de pedirte entrar a Drive, Gmail y el calendario."]};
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
