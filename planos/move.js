/* Cieloroto: the app moved to app.cielorotocr.com. Shown only on the old address. */
(function(){
if(location.hostname!=='procurement-cielo.github.io')return;
const NEW='https://app.cielorotocr.com/?instalar';
function show(){
  if(sessionStorage.getItem('cr-move-later')||document.getElementById('crMove'))return;
  const d=document.createElement('div');d.id='crMove';
  d.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:99999;width:min(460px,calc(100vw - 24px));background:#F2EFE9;color:#0B1F29;border-radius:14px;box-shadow:0 10px 40px #0007;padding:16px 18px;font:15px/1.45 system-ui,sans-serif';
  d.innerHTML='<b style="font-size:17px">📦 La app se mudó a app.cielorotocr.com</b>'+
   '<ol style="margin:8px 0 12px;padding-left:20px"><li>Toca <b>Sincronizar</b> y espera el ✓ en la nube, así tus cambios quedan en el Drive del equipo.</li><li>Abre la dirección nueva e instálala. Entras con tu misma cuenta y aparece todo.</li><li>Después puedes desinstalar esta.</li></ol>'+
   '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="crMvSync" style="padding:9px 14px;border-radius:9px;border:1px solid #0B1F2944;background:#fff;font-weight:600">☁︎ Sincronizar</button>'+
   '<a href="'+NEW+'" style="padding:9px 14px;border-radius:9px;background:#9A4E3A;color:#fff;font-weight:600;text-decoration:none">Abrir la nueva →</a>'+
   '<button type="button" id="crMvLater" style="padding:9px 14px;border:0;background:none;color:#0B1F29aa">Luego</button></div>';
  document.body.appendChild(d);
  d.querySelector('#crMvSync').onclick=()=>{try{self.__crSync&&__crSync.sync(true)}catch(e){}};
  d.querySelector('#crMvLater').onclick=()=>{sessionStorage.setItem('cr-move-later','1');d.remove()};
}
addEventListener('load',()=>setTimeout(show,2500));
})();
