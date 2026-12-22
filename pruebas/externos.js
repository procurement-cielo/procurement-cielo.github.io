// Revisión con externos, Deshacer y marcas con código, en la app.
const H=require('./arnes.js'),{ok,fin}=require('./ok.js');(async()=>{const b=await H.launch();const D=new H.Drive();D.wk=await require('./servicio.js')();const w=H.sleep;
const s=await H.dev(b,{drive:D});const S=d=>d.p.evaluate(()=>__crSync.sync(false));const R=(d,p)=>d.p.evaluate(p=>__crOffline.DOCS.get(p)??null,p);
await s.p.evaluate(async()=>{const c=document.createElement('canvas');c.width=1200;c.height=800;const bl=await new Promise(r=>c.toBlob(r));const as=await claude.use('assets');const a=await as.upload(bl);
 await __crOffline.write('reviews/rx',{type:'rev',status:'open',name:'P',project:'X',main:{asset:a.id,type:'img',name:'p.png'},by:'stephan',at:1,up:1});await __crOffline.write('marks/m1',{rv:'rx',kind:'note',pts:[[.2,.2]],page:1,color:'#D0342C',by:'stephan',at:2,text:'Revisar puerta'});location.hash='r-rx'});await w(1500);
await s.p.evaluate(()=>__ev('xCreate(curRv())'));const rv=await R(s,'reviews/rx');ok('enlace creado',!!(rv.ext&&rv.ext.tok));const t=rv.ext.tok;await S(s);
// el externo abre el enlace de verdad
const g=await b.newContext({serviceWorkers:'block',viewport:{width:1200,height:800}});const gp=await H.guest(g,D,t);
await gp.evaluate(()=>localStorage.setItem('cr-ext-who',JSON.stringify({id:'ext-ana-1234',name:'Ana'})));await gp.reload();await w(2500);
const seen=await gp.evaluate(()=>[...__crOffline.DOCS.keys()].join());ok('el externo ve la revisión',/marks\/m1/.test(seen),seen);
const gm=await gp.evaluate(()=>__crOffline.DOCS.get('marks/m1'));
await gp.evaluate(m=>__crOffline.write('marks/m1',{...m,rep:[{by:'ext-ana-1234',at:3,text:'De acuerdo'}]}),gm);await w(900);
await s.p.evaluate(()=>__ev("XT.pollAt={};xPull(curRv())"));await w(500);ok('el equipo recibe su respuesta',((await R(s,'marks/m1')).rep||[]).length===1);
await s.p.evaluate(()=>__ev(`(async()=>{const x=D.marks.find(m=>m.id==='m1');await put('marks','m1',{...strip(x),done:true,doneBy:ME,rep:[...x.rep,{by:'stephan',at:4,text:'Listo, corregido'}]})})()`));await w(1200);await S(s);
const m=await H.dev(b,{who:'mariana',drive:D});await S(m);await w(4500);await m.p.evaluate(()=>__ev("(async()=>{for(const r of D.reviews)if(xOn(r))await xPull(r)})()"));await S(m);await S(s);
const a=await R(s,'marks/m1'),c=await R(m,'marks/m1');ok('otra persona abre después: la respuesta y el cierre siguen',a.done&&a.rep.length===2&&c.done&&c.rep.length===2,[a,c]);
await w(5200);const e=await gp.evaluate(()=>__crOffline.DOCS.get('marks/m1'));ok('el externo ve el cierre',e.done&&e.rep.length===2,e);
// marca con código
await s.p.evaluate(()=>__crOffline.write('marks/m9',{rv:'rx',kind:'rect',pts:[[.2,.2],[.4,.4]],page:1,color:'red"/><image href="x" onerror="window.__pwn=1"/><path d="',by:'ext-ana-1234',at:2,text:'hola'},{remote:true}));await w(1500);ok('una marca con código no se ejecuta',!(await s.p.evaluate(()=>window.__pwn)));
// deshacer
await s.p.evaluate(()=>__crOffline.write('tasks/u1',{title:'Ventanas',to:'mariana',by:'stephan',at:1,up:1,due:'',prio:'',project:'',done:false,subs:[],cm:[]},{remote:true}));await s.p.evaluate(()=>location.hash='tareas');await w(600);await s.p.mouse.click(700,560);
await s.p.evaluate(()=>__ev("tkPut(D.tasks.find(t=>t.id==='u1'),{prio:'3'})"));await w(200);const n0=await R(s,'tasks/u1');
await s.p.evaluate(()=>__crOffline.write('tasks/u1',{...__crOffline.DOCS.get('tasks/u1'),cm:[{by:'mariana',at:5,t:'Faltan 2'}],done:true},{remote:true}));await s.p.evaluate(()=>__crUndo.undo());await w(1300);const u=await R(s,'tasks/u1');ok('Deshacer quita solo lo propio',n0.prio==='3'&&u.prio===''&&u.done&&u.cm.length===1,u);
await s.p.evaluate(()=>__crUndo.redo());await w(400);const r=await R(s,'tasks/u1');ok('Rehacer también',r.prio==='3'&&r.done,r);
const er=[s,m].flatMap(d=>d.errs).filter(x=>!/WebSocket/.test(x));ok('sin errores',!er.length,er);await b.close();fin()})().catch(e=>{console.error(e);process.exit(1)});
