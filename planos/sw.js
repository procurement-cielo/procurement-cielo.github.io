/* Cieloroto offline service worker. Precaches the whole app; fonts are cached on first use. */
const VER='cr-5d6d147bab';
const FILES=["./", "dropbox.js", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "index.html", "install.js", "lib/fontkit.umd.min.js", "lib/pdf-lib.min.js", "lib/pdfjs/pdf.min.js", "lib/pdfjs/pdf.worker.min.js", "manifest.webmanifest", "shim.js", "sync.js"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VER).then(c=>Promise.all(FILES.map(f=>fetch(new Request(f,{cache:'reload'})).then(r=>{if(!r.ok)throw new Error(f);return c.put(f,r)})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('cr-')&&k!==VER&&k!=='cr-runtime').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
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
  if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.open('cr-runtime').then(c=>c.match(r).then(hit=>hit||fetch(r).then(res=>{c.put(r,res.clone());return res}))));
  }
});
