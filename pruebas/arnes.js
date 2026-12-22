// Arnés de pruebas: abre la app real de planos/ en Chrome sin tocar internet. Drive es de mentira (en memoria) y, si se pide,
// el servicio de servicio/worker.js corre aquí mismo (servicio.js). Nada sale de esta máquina.
let PW;try{PW=require('playwright')}catch(e){PW=require('/opt/node22/lib/node_modules/playwright')}const {chromium}=PW;
const fs=require('fs'),path=require('path');
const ROOT=process.env.ROOT||path.join(__dirname,'..','planos');const ORG='https://app.cielorotocr.com';
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.otf':'font/otf','.css':'text/css','.pdf':'application/pdf'};
// mock Drive
class Drive{constructor(){this.f=[];this.n=0;this.clock=Date.now()-864e5}
 add(name,parents,mime,body){const id='F'+(++this.n);this.clock+=1000;const t=this.now?this.now():new Date().toISOString();this.f.push({id,name,parents,mimeType:mime,createdTime:t,modifiedTime:t,body,size:String(body?body.length:0)});return id}
 list(q){return this.f.filter(x=>{const p=q.match(/'([^']+)' in parents/);if(p&&!x.parents.includes(p[1]))return false;if(/mimeType='application\/vnd.google-apps.folder'/.test(q)&&x.mimeType!=='application/vnd.google-apps.folder')return false;const ns=[...q.matchAll(/name='([^']+)'/g)].map(m=>m[1]);if(ns.length&&!ns.includes(x.name))return false;const c=q.match(/createdTime > '([^']+)'/);if(c&&!(x.createdTime>c[1]))return false;return true})}
}
async function route(ctx,D,log){
 await ctx.route('**/*',async r=>{const q=r.request(),u=new URL(q.url());
  if(u.origin===ORG){let p=decodeURIComponent(u.pathname);if(p.endsWith('/'))p+='index.html';const f=path.join((D&&D.root)||ROOT,p);if(!fs.existsSync(f))return r.fulfill({status:404,body:'no'});let b=fs.readFileSync(f);
    if(p==='/index.html'){let s=b.toString();const i=s.indexOf('</script>\n<script>if(\'serviceWorker\'');if(i<0)throw Error('mark');const k=s.lastIndexOf('}',i);s=s.slice(0,k)+';window.__ev=x=>eval(x);'+s.slice(k);b=Buffer.from(s)}
    return r.fulfill({status:200,body:b,contentType:MIME[path.extname(f)]||'application/octet-stream'})}
  if(D&&/googleapis\.com$/.test(u.hostname)&&u.pathname.includes('drive/v3')){
    if(u.pathname.endsWith('/about'))return r.fulfill({json:{user:{emailAddress:'stephan@cielorotocr.com',displayName:'S'}}});
    const m=u.pathname.match(/files\/([^/]+)$/);
    if(m&&q.method()==='GET'){const x=D.f.find(z=>z.id===m[1]);if(!x)return r.fulfill({status:404,body:'{}'});D.gets=(D.gets||0)+1;return r.fulfill({status:200,body:x.body,contentType:x.mimeType})}
    if(q.method()==='GET')return r.fulfill({json:{files:D.list(u.searchParams.get('q')||'').map(({body,...x})=>x)}});
    if(q.method()==='PATCH'){const x=D.f.find(z=>z.id===m[1]);if(x)D.f.splice(D.f.indexOf(x),1);return r.fulfill({json:{}})}
    if(q.method()==='POST'){const buf=q.postDataBuffer();if(u.pathname.includes('/upload/')){const s=buf.toString('latin1');const b=s.match(/^--(\S+)/)[1];const parts=s.split('--'+b);const h=JSON.parse(Buffer.from(parts[1].split('\r\n\r\n')[1].trim(),'latin1').toString());const ix=parts[2].indexOf('\r\n\r\n');const body=Buffer.from(parts[2].slice(ix+4,-2),'latin1');const ct=(parts[2].slice(0,ix).match(/Content-Type: (\S+)/)||[])[1];D.up=(D.up||0)+1;return r.fulfill({json:{id:D.add(h.name,h.parents,ct,body)}})}
      const j=JSON.parse(buf.toString());return r.fulfill({json:{id:D.add(j.name,j.parents,j.mimeType)}})}
  }
  if(D&&D.wk&&/workers\.dev$/.test(u.hostname)){try{const h={...q.headers()};h.origin=ORG;delete h['content-length'];delete h.host;const b=q.postDataBuffer();const x=await D.wk.fetch(q.url(),{method:q.method(),headers:h,...(b?{body:b,duplex:'half'}:{})});return r.fulfill({status:x.status,headers:Object.fromEntries(x.headers),body:Buffer.from(await x.arrayBuffer())})}catch(e){console.log('wk',e.message);return r.abort()}}
  log&&log.push(q.method()+' '+u.origin+u.pathname);
  return r.abort();
 })}
async function dev(b,{who='stephan',drive=null,vp={width:1366,height:820},mobile=false,theme}={}){
 const ctx=await b.newContext({viewport:vp,serviceWorkers:'block',locale:'es-CR',timezoneId:'America/Costa_Rica',...(mobile?{hasTouch:true,isMobile:true,deviceScaleFactor:2}:{})});
 const net=[];await route(ctx,drive,net);
 await ctx.addInitScript(([w,g,th])=>{if(!localStorage.getItem('cr-off-auth')){localStorage.setItem('cr-off-auth',w+'@cielorotocr.com');localStorage.setItem('cr-off-me',w);localStorage.setItem('cr-off-mail',w+'@cielorotocr.com');localStorage.setItem('cr-tut','1');if(g){localStorage.setItem('cr-off-google','1');localStorage.setItem('cr-off-tok',JSON.stringify({t:'google-token-de-prueba-'+w,e:Date.now()+9e6}))}if(th)localStorage.setItem('cr-theme',th)}},[who,!!drive,theme]);
 // las salas en vivo no se conectan a ningún lado en las pruebas
 await ctx.addInitScript(()=>{self.WebSocket=class extends EventTarget{constructor(){super();this.readyState=3;setTimeout(()=>{const e=new CloseEvent('close');this.onclose&&this.onclose(e)},50)}send(){}close(){}}});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+(e.stack||e.message).slice(0,400)));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|Failed to load/.test(m.text()))errs.push('CONSOLE '+m.text().slice(0,300))});
 await p.goto(ORG+'/',{waitUntil:'load'});await p.waitForTimeout(1500);return {ctx,p,errs,net}}
async function guest(ctx,D,tok){await route(ctx,D,[]);const p=await ctx.newPage();await p.goto(ORG+'/?x='+tok,{waitUntil:'load'});return p}
module.exports={guest,chromium,Drive,dev,ORG,launch:()=>chromium.launch({...(fs.existsSync('/usr/bin/google-chrome')?{executablePath:'/usr/bin/google-chrome'}:{}),args:['--no-sandbox']}),sleep:ms=>new Promise(r=>setTimeout(r,ms))};
