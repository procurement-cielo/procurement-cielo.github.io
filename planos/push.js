/* Cieloroto: push alerts (installed app only). The sending service is a small Cloudflare Worker. */
(function(){
const URL_='https://cieloroto.stephan-6b9.workers.dev/',VAPID='BKSkbU70DUyOnEQSrsSAIjkMwGoYORxaToC-TuQsBKKNf_y-DVTfxlQESqRyMeECOImponLYzG5gnyHL4isBdok',KEY='YuDIqZktTUJGRe7gPGg8BZQf';
/* the team pass (sync.js, pase) when this device has one; the plain key only opens what is needed to sign in */
const key=()=>{try{const j=JSON.parse(localStorage.getItem('cr-pase')||'null');if(j&&j.p&&j.e>Date.now())return j.p}catch(e){}return KEY};
const ok=()=>/^https:\/\//.test(URL_)&&'serviceWorker' in navigator&&'PushManager' in window;
const unb=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
const dev=()=>{let d=localStorage.getItem('cr-dev');if(!d){d=Date.now().toString(36)+Math.random().toString(36).slice(2,6);localStorage.setItem('cr-dev',d)}return d};
async function subscribe(){if(!ok()||Notification.permission!=='granted')return null;const r=await navigator.serviceWorker.ready;let s=await r.pushManager.getSubscription();
  if(!s)s=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:unb(VAPID)});return s.toJSON()}
async function send(subs,msg){if(!ok()||!navigator.onLine||!subs||!subs.length)return null;
  const r=await fetch(URL_,{method:'POST',headers:{'Content-Type':'application/json','X-CR-Key':key()},body:JSON.stringify({subs,...msg})});return r.ok?r.json():null}
self.__crPush={ok,subscribe,send,dev,base:URL_,get key(){return key()}};
})();
