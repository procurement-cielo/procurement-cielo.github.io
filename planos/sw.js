/* Cieloroto offline service worker. Precaches the whole app; fonts are cached on first use. */
const VER='cr-799dibvistas01';
const FILES=["act.js", "reporte.js", "teclado.js", "anim.js", "dibsym.js", "pinceles.png", "dropbox.js", "fonts/hamburg-hand-bold.otf", "fonts/architects-daughter.woff2", "ext.js", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/badge-96.png", "icons/notif/n-gotero.png", "icons/notif/b-gotero.png", "icons/notif/n-hecha.png", "icons/notif/b-hecha.png", "icons/notif/n-comentario.png", "icons/notif/b-comentario.png", "icons/notif/n-revision.png", "icons/notif/b-revision.png", "icons/notif/n-envivo.png", "icons/notif/b-envivo.png", "icons/notif/n-calendario.png", "icons/notif/b-calendario.png", "icons/notif/n-correo.png", "icons/notif/b-correo.png", "icons/notif/n-dibujo.png", "icons/notif/b-dibujo.png", "icons/notif/n-aviso.png", "icons/notif/b-aviso.png", "ia.js", "index.html", "install.js", "lib/fontkit.umd.min.js", "lib/pdf-lib.min.js", "lib/pdfjs/pdf.min.js", "lib/pdfjs/pdf.worker.min.js", "manifest.webmanifest", "merge.js", "move.js", "push.js", "shim.js", "undo.js", "sync.js", "ver.js"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VER).then(c=>Promise.all(FILES.map(f=>fetch(new Request(f,{cache:'no-cache'})).then(r=>{if(!r.ok)throw new Error(f);return Promise.all([f==='index.html'&&c.put('./',r.clone()),c.put(f,r)])})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('cr-')&&k!==VER&&k!=='cr-runtime'&&k!=='cr-share').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;
  // files shared into the app (Android share sheet): keep them for the page, then open it
  if(r.method==='POST'&&new URL(r.url).pathname.endsWith('/share-target')){e.respondWith((async()=>{try{const fd=await r.formData();const c=await caches.open('cr-share');let i=0;
    for(const f of fd.getAll('file')){if(f&&f.size)await c.put(new Request('./shared/'+(i++)+'-'+Date.now()),new Response(f,{headers:{'content-type':f.type||'application/pdf','x-name':encodeURIComponent(f.name||'archivo.pdf')}}))}}catch(err){}
    return Response.redirect(new URL('./#compartido',self.registration.scope).href,303)})());return}
  if(r.method!=='GET')return;
  const u=new URL(r.url);
  // Google sign-in and Drive API always go to the network
  if(/googleapis\.com$|accounts\.google\.com$|gstatic\.com$/.test(u.hostname)&&!/fonts\./.test(u.hostname))return;
  if(u.origin===location.origin){
    // app files: cache first, refresh the copy in the background
    e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>{
      const net=fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(VER).then(x=>x.put(r,c))}return res}).catch(()=>hit||(r.mode==='navigate'?caches.match('./'):Response.error()));
      return hit||net}));
    return;
  }
  if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)||(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('/cad-data'))){
    e.respondWith(caches.open('cr-runtime').then(c=>c.match(r).then(hit=>hit||fetch(r).then(res=>{c.put(r,res.clone());return res}))));
  }
});
// Alerts: each kind of notice shows its own icon (drop for Gotero, envelope for Mail...). Kind = d.k, or guessed from the tag.
const NK=(k,t)=>{if(k)return k;t=String(t||'');const m=t.match(/^cr-test-([a-z]+)-/);if(m)return m[1];return /^tkd-/.test(t)?'hecha':/^tkc-/.test(t)?'comentario':/^tk/.test(t)?'gotero':/^ho-/.test(t)?'revision':/^lvs-/.test(t)?'envivo':/^cal-/.test(t)?'calendario':/^(correos|ml-|mail)/.test(t)?'correo':/^dib-/.test(t)?'dibujo':'aviso'};
const NKS=['gotero','hecha','comentario','revision','envivo','calendario','correo','dibujo','aviso'];
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(err){d={title:'Cieloroto',body:e.data?e.data.text():''}}
  const ne=x=>String(x||'').replace(/[\p{Extended_Pictographic}️‍]/gu,'').replace(/\s{2,}/g,' ').trim();let k=NK(d.k,d.tag);if(!NKS.includes(k))k='aviso';
  e.waitUntil(Promise.all([self.registration.showNotification(ne(d.title)||'Cieloroto',{body:ne(d.body),tag:d.tag||undefined,icon:'icons/notif/n-'+k+'.png',badge:'icons/badge-96.png',data:{url:d.url||'#tareas',k,join:/^https:\/\//.test(d.join||'')?d.join:''},...(d.ri?{requireInteraction:true,renotify:!!d.tag,vibrate:[200,100,200,100,400]}:{}),...(/^https:\/\//.test(d.join||'')?{actions:[{action:'join',title:'Unirse'},{action:'cal',title:'Ver calendario'}]}:{})}),
    // if the app is open, its tab icon does a little "you have something" animation
    self.clients.matchAll({type:'window'}).then(cs=>cs.forEach(c=>c.postMessage({crNotif:k}))).catch(()=>{})]))});
self.addEventListener('notificationclick',e=>{e.notification.close();const jn=e.notification.data&&e.notification.data.join;if(jn&&e.action!=='cal'){e.waitUntil(self.clients.openWindow(jn));return}const url=new URL('./'+((e.notification.data&&e.notification.data.url)||'#tareas'),self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if('focus' in c){c.navigate&&c.navigate(url).catch(()=>{});return c.focus()}}return self.clients.openWindow(url)}))});
