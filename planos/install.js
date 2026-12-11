/* Cieloroto: one-click install screen.
   Opened as .../planos/?instalar  (from the desktop shortcut in the Drive folder).
   Chrome/Edge: catches beforeinstallprompt and shows one big "Instalar" button.
   Other browsers or already installed: shows what to do instead. */
(function(){
if(self.__crExt)return; // external reviewer link (ext.js): none of this runs
  var want=/[?&#]instalar\b/.test(location.search+location.hash);
  var standalone=matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: window-controls-overlay)').matches||navigator.standalone;
  var evt=null,box=null,done=false;
  addEventListener('beforeinstallprompt',function(e){e.preventDefault();evt=e;self.__crInstall=e;if(box)render()});
  addEventListener('appinstalled',function(){done=true;if(box)render()});
  if(!want)return;
  try{history.replaceState(null,'',location.pathname)}catch(_){}
  if(standalone)return;
  var ua=navigator.userAgent,isEdge=/Edg\//.test(ua),isChrome=/Chrome\//.test(ua)&&!isEdge&&!/OPR\/|Brave/.test(ua);
  var isSafari=/Safari\//.test(ua)&&!/Chrome|Chromium|Edg/.test(ua),isMac=/Macintosh/.test(ua);
  var CSS='.o{position:fixed;inset:0;z-index:2147483647;background:#0D1F1Ce6;display:flex;align-items:center;justify-content:center;font:15px/1.45 Montserrat,system-ui,sans-serif;color:#0D1F1C}'
   +'.c{background:#F2EFE9;border-radius:22px;padding:30px 30px 24px;width:min(440px,92vw);box-shadow:0 20px 60px #0008;text-align:center}'
   +'.c img{width:76px;height:76px;border-radius:18px}.c h2{margin:12px 0 4px;font-size:22px}.c p{margin:8px 0;opacity:.85}'
   +'.b{all:unset;box-sizing:border-box;display:block;width:100%;margin-top:16px;padding:14px;border-radius:12px;background:#B5533C;color:#fff;font-weight:700;font-size:16px;cursor:pointer}'
   +'.b:hover{filter:brightness(1.08)}.x{all:unset;cursor:pointer;margin-top:12px;font-size:13px;text-decoration:underline;opacity:.7}.k{font-weight:700}.w{font-size:13px;opacity:.75}';
  function how(){
    if(isEdge)return '<p>En Edge: tocá <span class="k">⋯</span> › <span class="k">Aplicaciones</span> › <span class="k">Instalar Cieloroto</span>.</p>';
    if(isChrome)return '<p>En Chrome: tocá <span class="k">⋮</span> › <span class="k">Transmitir, guardar y compartir</span> › <span class="k">Instalar página como aplicación</span>. O el ícono ⊕ a la derecha de la dirección.</p>';
    if(isSafari&&isMac)return '<p>En Safari: menú <span class="k">Archivo</span> › <span class="k">Agregar al Dock</span>.</p>';
    if(isSafari)return '<p>Tocá <span class="k">Compartir</span> › <span class="k">Agregar a pantalla de inicio</span>.</p>';
    return '<p>Este navegador no instala apps. Abrí este mismo enlace en <span class="k">Chrome</span> o <span class="k">Edge</span>.</p>';
  }
  function render(){
    var r=box.shadowRoot,c=r.querySelector('.c'),h;
    if(done)h='<h2>¡Listo!</h2><p>Cieloroto quedó instalada. La encontrás en el escritorio, en el menú de inicio o en el Dock.</p><button class="b" data-a="x">Cerrar</button>';
    else if(evt)h='<h2>Instalar Cieloroto</h2><p>Queda como app de escritorio, en su propia ventana y funciona sin señal.</p><button class="b" data-a="go">Instalar app</button><br><button class="x" data-a="x">Ahora no</button>';
    else h='<h2>Instalar Cieloroto</h2>'+how()+'<p class="w">Si ya la instalaste, abrila desde el ícono de Cieloroto en tus apps.</p><button class="b" data-a="x">Entendido</button>';
    c.innerHTML='<img src="icons/icon-192.png" alt="">'+h;
  }
  function show(){
    if(box)return;
    box=document.createElement('div');var r=box.attachShadow({mode:'open'});
    r.innerHTML='<style>'+CSS+'</style><div class="o"><div class="c"></div></div>';
    r.addEventListener('click',function(e){var a=e.target.closest('[data-a]');if(!a)return;
      if(a.dataset.a==='x'){box.remove();return}
      if(a.dataset.a==='go'&&evt){var p=evt;evt=null;p.prompt();p.userChoice.then(function(c){if(c&&c.outcome==='accepted')done=true;render()})}});
    document.body.append(box);render();
  }
  // give Chrome a moment to fire beforeinstallprompt before falling back to instructions
  function go(){setTimeout(show,evt?0:1200)}
  document.readyState==='loading'?addEventListener('DOMContentLoaded',go):go();
})();
