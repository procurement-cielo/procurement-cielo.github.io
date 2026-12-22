// Corre el servicio real (servicio/worker.js) en node, con Durable Objects en memoria y un Google de mentira.
const path=require('path'),os=require('os');
const fs=require('fs');const src=fs.readFileSync(path.join(__dirname,'..','servicio','worker.js'),'utf8').replace(/import \{ DurableObject \} from 'cloudflare:workers';/,'const Request=class extends globalThis.Request{constructor(u,i){super(u,i&&i.body?{...i,duplex:"half"}:i)}};class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}');
const TMP=path.join(os.tmpdir(),'cr_worker_'+process.pid+'.mjs');fs.writeFileSync(TMP,src);process.on('exit',()=>{try{fs.unlinkSync(TMP)}catch(e){}});
const c=o=>o===undefined?undefined:structuredClone(o);
class St{constructor(){this.m=new Map();this.al=null}
 async get(k){return c(this.m.get(k))} async put(k,v){this.m.set(k,c(v))} async delete(k){(Array.isArray(k)?k:[k]).forEach(x=>this.m.delete(x))} async deleteAll(){this.m.clear()} async setAlarm(t){this.al=t} async deleteAlarm(){this.al=null}
 async list({prefix='',start,end,limit=1e9,reverse}={}){let ks=[...this.m.keys()].filter(k=>k.startsWith(prefix)&&(!start||k>=start)&&(!end||k<end)).sort();if(reverse)ks.reverse();return new Map(ks.slice(0,limit).map(k=>[k,c(this.m.get(k))]))}}
// el Google de mentira: 'google-token-de-prueba-ana' es la sesión de ana@cielorotocr.com
const G={cal:[],push:[]};globalThis.fetch=async(u,i={})=>{u=String(u.url||u);const H=new Headers(i.headers||{});
 if(u.includes('/tokeninfo')){const t=new URL(u).searchParams.get('access_token')||'';const m=t.match(/^google-token-de-prueba-([a-z]+)(@otra)?$/);if(!m)return Response.json({error:'invalid'},{status:400});return Response.json({aud:m[2]?'otra-app':'c',azp:m[2]?'otra-app':'c',email:m[1]==='extrano'?'extrano@gmail.com':m[1]+'@cielorotocr.com',email_verified:'true'})}
 if(u.includes('oauth2.googleapis.com/token')){const b=new URLSearchParams(String(i.body));if(b.get('grant_type')==='authorization_code'){const e=b.get('code');return Response.json({access_token:'at-'+e,refresh_token:'rt-'+e,scope:'gmail.readonly',id_token:'a.'+Buffer.from(JSON.stringify({email:e+'@cielorotocr.com'})).toString('base64url')+'.c'})}return Response.json({access_token:'TOKEN-DE-'+b.get('refresh_token'),expires_in:3600,scope:'drive gmail.modify gmail.send'})}
 if(u.includes('oauth2.googleapis.com/revoke'))return new Response('');
 if(u.includes('calendar/v3'))return Response.json({items:G.cal});
 if(u.includes('push.prueba')){G.push.push(u);return new Response('',{status:201})}
 throw Error('red bloqueada en las pruebas: '+u)};
module.exports=async(env={})=>{const M=await import('file://'+TMP);const O=new Map();env={GOOGLE_CLIENT_SECRET:'s',GOOGLE_CLIENT_ID:'c',...env};
 env.SALAS={idFromName:n=>n,get:n=>{if(!O.has(n)){const st=new St();const o=new M.Sala({storage:st,getWebSockets:()=>[]},env);o.st=st;O.set(n,o)}return O.get(n)}};
 return {fetch:(u,i={})=>M.default.fetch(new Request(u,{...i,...(i.body?{duplex:'half'}:{})}),env),O,env,G}};
