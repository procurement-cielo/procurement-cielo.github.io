// El servicio solo entrega datos de una persona a los aparatos de esa persona.
const {ok,fin}=require('./ok.js');
(async()=>{const B='https://w.test',O='https://app.cielorotocr.com',VIEJA=require('fs').readFileSync(__dirname+'/../servicio/worker.js','utf8').match(/APP_KEY = '([^']+)'/)[1];
const W=await require('./servicio.js')({VAPID_PRIVATE_JWK:JSON.stringify(await crypto.subtle.exportKey('jwk',(await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign'])).privateKey))});
const post=(p,k,b)=>W.fetch(B+p,{method:'POST',headers:{Origin:O,'X-CR-Key':k,'Content-Type':'application/json'},body:JSON.stringify(b)});
const pase=async w=>(await (await post('/pase','',{gt:'google-token-de-prueba-'+w})).json());
const S=(await pase('stephan')),M=(await pase('mariana')),X=await pase('extrano'),A=await pase('stephan@otra');
ok('pase para una cuenta del estudio',S.p&&S.u==='stephan'&&M.u==='mariana');ok('sin pase para una cuenta de fuera',!X.p);ok('sin pase con un token de otra app',!A.p);
const start=async(k,u,ds)=>{const r=await W.fetch(`${B}/gauth/start?u=${u}&ds=${ds}&k=${encodeURIComponent(k)}&keep=1`,{redirect:'manual'});const l=r.headers.get('location');return l?new URL(l).searchParams.get('state'):null};
const cb=(st,code)=>W.fetch(`${B}/gauth/cb?code=${code}&state=${encodeURIComponent(st)}`).then(r=>r.text());
const tok=(k,u,ds)=>post('/gauth/tok',k,{u,ds}).then(r=>r.json());
const DS='S'.repeat(32),DM='M'.repeat(32),DX='X'.repeat(32);
await cb(await start(S.p,'stephan',DS),'stephan');ok('el dueño recibe su sesión, también sin pase vigente',(await tok(VIEJA,'stephan',DS)).t==='TOKEN-DE-rt-stephan');
ok('no se puede pedir la vinculación de otra persona',(await start(M.p,'stephan',DM))===null);ok('ni con la clave de antes',(await start(VIEJA,'stephan',DM))===null);
await cb(await start(M.p,'mariana',DM),'stephan');ok('la vinculación solo le sirve a su dueño',!(await tok(M.p,'mariana',DM)).t&&!(await tok(M.p,'stephan',DM)).t);
// aparato vinculado antes de este cambio
const cu=W.O.get('cuentas-gmail').st;const rec=await cu.get('u:stephan');const h=Buffer.from(await crypto.subtle.digest('SHA-256',Buffer.from(DX))).toString('base64url');rec.ds.push(h);await cu.put('u:stephan',rec);
const v=await tok(VIEJA,'stephan',DX);ok('un aparato de antes no recibe nada sin pase',!v.t&&v.pase,v);ok('ni con el pase de otra persona',!(await tok(M.p,'stephan',DX)).t);ok('con el pase de su dueño queda comprobado',!!(await tok(S.p,'stephan',DX)).t&&!!(await tok(VIEJA,'stephan',DX)).t);
const kp=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);const sub={endpoint:'https://push.prueba/x',keys:{p256dh:Buffer.from(await crypto.subtle.exportKey('raw',kp.publicKey)).toString('base64url'),auth:Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url')}};
const rm=(k,u)=>post('/rm/put',k,{u,mins:[10],items:[],subs:[sub]}).then(r=>r.status);
ok('recordatorios: no con la clave de antes',await rm(VIEJA,'stephan')!==200);ok('recordatorios: no de otra persona',await rm(M.p,'stephan')!==200);ok('recordatorios: sí los propios',await rm(S.p,'stephan')===200);
W.G.cal.push({id:'e1',summary:'Reunión',start:{dateTime:new Date(Date.now()+9*60000).toISOString()}});await W.O.get('rm-stephan').alarm();ok('y llegan al aparato',W.G.push.length===1,W.G.push);
for(const [p,b] of [['/wg/take',{u:'stephan'}],['/ia/cuenta',{u:'stephan',ds:DS}],['/ia/adjunto',{u:'stephan',ds:DS}],['/wg/put',{t:'a'.repeat(32),d:{u:'stephan'}}]])ok(p+' cerrado con la clave de antes y con otro pase',(await post(p,VIEJA,b)).status>=400&&(r=>r.status>=400||r.on===false||r.error)(await post(p,M.p,b).then(async r=>r.status>=400?r:r.json())));
ok('/wg/put propio',(await post('/wg/put',S.p,{t:'a'.repeat(32),d:{u:'stephan'}})).status===200);
ok('un pase alterado no vale',(await post('/wg/take',S.p.slice(0,-2)+'AA',{u:'stephan'})).status===403);
// después del cambio de versión la clave de antes ya no abre la IA
const D0=Date.now;Date.now=()=>D0()+30*864e5;ok('IA cerrada con la clave de antes al terminar el cambio',(await post('/ia/correos',VIEJA,{})).status===403);Date.now=D0;ok('IA abierta con pase',(await post('/ia/correos',S.p,{})).status!==403);
ok('la sala propia no es de otros',(await W.fetch(B+'/sala/dibu-stephan?k='+M.p,{headers:{Origin:O,Upgrade:'websocket'}})).status===403);
ok('hora del servicio',Math.abs((await (await W.fetch(B+'/hora')).json()).t-Date.now())<2000);
// externos
const T='t'.repeat(32);const ext=(p,b,k)=>W.fetch(B+'/ext/'+T+'/'+p,{method:b?'POST':'GET',headers:{Origin:O,...(k?{'X-CR-Key':k}:{})},body:b?JSON.stringify(b):undefined}).then(async r=>({st:r.status,...await r.json().catch(()=>({}))}));
ok('la clave de antes no crea enlaces',(await ext('init',{rid:'r1'},VIEJA)).st===403);await ext('init',{rid:'r1',by:'stephan',names:{}},S.p);
const m1={rv:'r1',kind:'rect',by:'stephan',at:2,text:'Revisar',color:'#D0342C',rep:[{by:'stephan',at:3,text:'¿Ya?'}]};await ext('put',{by:'stephan',ch:[{p:'marks/m1',d:m1}]},S.p);
ok('nadie escribe a nombre de otra persona del equipo',(await ext('put',{by:'mariana',ch:[]},S.p)).st===403);
await ext('put',{by:'ext-ana-1',ch:[{p:'marks/m2',d:{rv:'r1',kind:'rect',by:'ext-ana-1',at:5,text:'5 < 6 "cm"',color:'red"/><image onerror="x"/>'}}]});
let d=(await ext('s?since=0')).docs;ok('la marca del externo llega sin código y con su texto',d['marks/m2']&&!/[<>"]/.test(d['marks/m2'].color)&&d['marks/m2'].text==='5 < 6 "cm"',d['marks/m2']);
// el equipo responde mientras el externo tenía la versión vieja
await ext('put',{by:'stephan',ch:[{p:'marks/m1',d:{...m1,done:true,rep:[...m1.rep,{by:'stephan',at:7,text:'Corregido'}]},k:['kdone','krep\u0001[]','krep\u0001ea000000000000007_stephan']}]},S.p);
const x=await ext('put',{by:'ext-ana-1',ch:[{p:'marks/m1',d:{...m1,rep:[...m1.rep,{by:'ext-ana-1',at:6,text:'De acuerdo'}]},k:['krep\u0001[]','krep\u0001ea000000000000006_ext-ana-1']}]});
d=(await ext('s?since=0')).docs;ok('quedan las dos respuestas y el cierre',d['marks/m1'].done&&d['marks/m1'].rep.map(r=>r.text).join()==='¿Ya?,De acuerdo,Corregido',d['marks/m1']);
await ext('put',{by:'ext-ana-1',ch:[{p:'marks/m1',d:{...m1,text:'OTRA COSA',rep:[]}}]});d=(await ext('s?since=0')).docs;ok('un externo no cambia ni borra lo del equipo',d['marks/m1'].text==='Revisar'&&d['marks/m1'].rep.some(r=>r.text==='Corregido'),d['marks/m1']);
fin()})().catch(e=>{console.error(e);process.exit(1)});
