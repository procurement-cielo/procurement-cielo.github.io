// Un aparato con la versión anterior (con cambios sin subir) recibe la nueva: no pierde nada. Uso: node pruebas/actualizar.js carpeta-de-la-version-anterior
const H=require('./arnes.js'),{ok,fin}=require('./ok.js');const V=process.argv[2];if(!V){console.log('falta la carpeta de la versión anterior');process.exit(2)}
(async()=>{const b=await H.launch(),D=new H.Drive(),w=H.sleep;const nuevo=await require('./servicio.js')();D.root=V+'/planos';D.wk=null;
const s=await H.dev(b,{drive:D}),m=await H.dev(b,{who:'mariana',drive:D});const R=(d,p)=>d.p.evaluate(p=>__crOffline.DOCS.get(p)??null,p),W=(d,p,x)=>d.p.evaluate(([p,x])=>__crOffline.write(p,x),[p,x]),S=d=>d.p.evaluate(()=>__crSync.sync(false)).catch(()=>{});
const t={title:'Vieja',to:'stephan',by:'stephan',at:1,up:1,due:'',prio:'',project:'',done:false,subs:[],cm:[]};await W(s,'tasks/a',t);await S(s);await w(400);await S(m);await w(400);ok('la versión anterior sincroniza',!!(await R(m,'tasks/a')));
await s.ctx.setOffline(true);await W(s,'tasks/a',{...t,title:'Editada sin subir'});await W(s,'tasks/b',{...t,title:'Nueva sin subir'});
await s.p.evaluate(async()=>{const c=document.createElement('canvas');c.width=60;c.height=60;const bl=await new Promise(r=>c.toBlob(r));const a=await (await claude.use('assets')).upload(bl);await __crOffline.write('tasks/c',{title:'Con foto',to:'stephan',by:'stephan',at:1,up:1,subs:[],cm:[],img:a.id})});await s.ctx.setOffline(false);
D.root=undefined;await s.p.reload();await w(2500);await S(s);await w(500);ok('la nueva no pierde lo pendiente',(await R(s,'tasks/a')).title==='Editada sin subir'&&!!(await R(s,'tasks/b')));
await S(m);await w(500);ok('alguien con la anterior recibe lo de la nueva',(await R(m,'tasks/a')).title==='Editada sin subir'&&!!(await R(m,'tasks/b'))&&!!(await R(m,'tasks/c')));
await W(m,'tasks/a',{...(await R(m,'tasks/a')),done:true});await S(m);await w(400);await S(s);await w(400);const a=await R(s,'tasks/a');ok('y la nueva recibe lo de la anterior',a.done&&a.title==='Editada sin subir',a);
const g=await R(s,'tasks/c');ok('la foto pendiente subió',D.f.some(f=>f.name===g.img||String(f.name).startsWith(g.img)),D.f.map(f=>f.name).slice(-8));
ok('nadie queda fuera de su sesión',await s.p.evaluate(()=>!!localStorage.getItem('cr-off-auth')&&__crSync&&!document.querySelector('.crlogin,#crLogin')));
D.wk=nuevo;await s.p.reload();await w(2500);await S(s);ok('con el servicio nuevo consigue su pase',await s.p.evaluate(()=>!!localStorage.getItem('cr-pase')));
const e=s.errs.filter(x=>!/WebS|ERR_INTERNET|fetch/i.test(x));ok('sin errores',!e.length,e);await b.close();fin()})().catch(e=>{console.error(e);process.exit(1)});
