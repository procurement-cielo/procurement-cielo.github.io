/* Cieloroto offline service worker. Precaches the whole app; fonts are cached on first use. */
const VER='cr-7291croanim01';
const FILES=["./", "act.js", "anim.js", "dropbox.js", "fonts/hamburg-hand-bold.otf", "ext.js", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/badge-96.png", "index.html", "install.js", "lib/fontkit.umd.min.js", "lib/pdf-lib.min.js", "lib/pdfjs/pdf.min.js", "lib/pdfjs/pdf.worker.min.js", "manifest.webmanifest", "move.js", "push.js", "shim.js", "sync.js", "ver.js"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VER).then(c=>Promise.all(FILES.map(f=>fetch(new Request(f,{cache:'reload'})).then(r=>{if(!r.ok)throw new Error(f);return c.put(f,r)})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('cr-')&&k!==VER&&k!=='cr-runtime').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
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
      const net=fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(VER).then(x=>x.put(r,c))}return res}).catch(()=>hit||caches.match('./'));
      return hit||net}));
    return;
  }
  if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)||(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('/cad-data'))){
    e.respondWith(caches.open('cr-runtime').then(c=>c.match(r).then(hit=>hit||fetch(r).then(res=>{c.put(r,res.clone());return res}))));
  }
});
// Gotero alerts: tapping one opens (or focuses) the app on the tasks screen
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(err){d={title:'Cieloroto',body:e.data?e.data.text():''}}
  const ne=x=>String(x||'').replace(/[\p{Extended_Pictographic}️‍]/gu,'').replace(/\s{2,}/g,' ').trim();e.waitUntil(self.registration.showNotification(ne(d.title)||'Cieloroto',{body:ne(d.body),tag:d.tag||undefined,badge:'icons/badge-96.png',data:{url:d.url||'#tareas'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=new URL('./'+((e.notification.data&&e.notification.data.url)||'#tareas'),self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if('focus' in c){c.navigate&&c.navigate(url).catch(()=>{});return c.focus()}}return self.clients.openWindow(url)}))});
