// Dos aparatos y un Drive de mentira: ningún cambio se pierde y los dos terminan iguales.
const H=require('./arnes.js'),{ok,fin}=require('./ok.js');(async()=>{const b=await H.launch();const D=new H.Drive();D.wk=await require('./servicio.js')();
const s=await H.dev(b,{drive:D}),m=await H.dev(b,{who:'mariana',drive:D});const w=H.sleep;
const W=(d,p,v)=>d.p.evaluate(([p,v])=>__crOffline.write(p,v),[p,v]);const R=(d,p)=>d.p.evaluate(p=>__crOffline.DOCS.get(p)??null,p);
const S=async d=>{for(let i=0;i<40;i++){const r=await d.p.evaluate(async()=>{const q=document.querySelector('#syncPill').shadowRoot.querySelector('.pill').title;if(/Sincronizando/.test(q))return 0;await __crSync.sync(false);return 1});if(r)return;await w(150)}};
const all=async()=>{await S(s);await S(m);await S(s);await S(m)};const eq=async p=>{const a=await R(s,p),c=await R(m,p);return [await s.p.evaluate(x=>__crMerge.cj(x[0])===__crMerge.cj(x[1]),[a,c]),a,c]};
await all();ok('pase del equipo guardado',await s.p.evaluate(()=>JSON.parse(localStorage.getItem('cr-pase')||'{}').u)==='stephan');
// D2
await W(s,'tasks/a',{title:'Plano',to:'mariana',by:'stephan',notes:'',done:false,cm:[]});await all();
await W(s,'tasks/a',{...(await R(s,'tasks/a')),notes:'NOTA',cm:[{by:'stephan',at:100,t:'uno'}]});await w(20);await W(m,'tasks/a',{...(await R(m,'tasks/a')),done:true,cm:[{by:'mariana',at:90,t:'dos'}]});
await S(s);await S(m);await S(s);let e=await eq('tasks/a');ok('dos cambios a la vez en la misma tarea: quedan los dos',e[0]&&e[1].notes==='NOTA'&&e[1].done&&e[1].cm.map(x=>x.t).join()==='dos,uno',e);
await W(s,'tasks/a',{...(await R(s,'tasks/a')),title:'De Stephan'});await w(20);await W(m,'tasks/a',{...(await R(m,'tasks/a')),title:'De Mariana'});await S(s);await S(m);await S(s);e=await eq('tasks/a');
ok('lo mismo a la vez: gana el último y al otro se le avisa',e[0]&&e[1].title==='De Mariana',e);
const ch=await s.p.evaluate(()=>__crOffline.tx('meta','readonly',q=>new Promise(r=>{const x=q.get('choques');x.onsuccess=()=>r(x.result)})));ok('queda guardado lo que se había puesto',ch&&ch[0].v==='De Stephan'&&ch[0].by==='Mariana',ch);
// sin choque cuando se edita después de verlo
await W(s,'tasks/a',{...(await R(s,'tasks/a')),title:'Tercero'});await all();ok('editar después de verlo no cuenta como choque',(await m.p.evaluate(()=>__crOffline.tx('meta','readonly',q=>new Promise(r=>{const x=q.get('choques');x.onsuccess=()=>r(x.result)}))))===undefined);
// D6
await W(s,'tasks/b',{title:'B',by:'stephan'});await all();await W(m,'tasks/b',{title:'B vieja',by:'stephan'});await w(20);await W(s,'tasks/b',null);await S(s);await S(m);await S(s);e=await eq('tasks/b');ok('borrado después de una edición: borrado para los dos',e[1]===null&&e[2]===null,e);
await W(s,'tasks/b2',{title:'B',by:'stephan'});await all();await W(s,'tasks/b2',null);await w(20);await W(m,'tasks/b2',{title:'B seguía en uso',by:'stephan'});await S(s);await S(m);await S(s);e=await eq('tasks/b2');ok('editado después del borrado: sigue para los dos',e[0]&&e[1]&&e[1].title==='B seguía en uso',e);
// D5
const cf=D.f.find(x=>x.name==='cambios').id;await W(m,'tasks/c',{title:'C'});await S(m);D.add('zz_roto.json',[cf],'application/json','{"v":1,"ch":[');await W(m,'tasks/d',{title:'D'});await S(m);await S(s);ok('un archivo dañado no detiene lo demás',!!(await R(s,'tasks/c'))&&!!(await R(s,'tasks/d')));
ok('y la nube no queda en error',!/No se pudo/.test(await s.p.evaluate(()=>document.querySelector('#syncPill').title||document.querySelector('#syncPill').shadowRoot.querySelector('.pill').title)));
// versión anterior de la app: archivos sin la lista de campos
D.add('2026_viejo.json',[cf],'application/json',JSON.stringify({v:1,by:'ricardo',ch:[{p:'tasks/d',d:{title:'D de la app vieja'},at:Date.now()+5,by:'ricardo'}]}));await w(30);await all();e=await eq('tasks/d');ok('entiende los cambios de la versión anterior',e[0]&&e[1].title==='D de la app vieja',e);
// D7
await m.ctx.close();const m2=await H.dev(b,{who:'mariana',drive:D});await S(m2);
await m2.p.evaluate(()=>{const n=Date.now;Date.now=()=>n()+600000});await m2.p.evaluate(()=>__crSync.sync(false));await W(m2,'tasks/e',{title:'v1',x:1});await S(m2);await S(s);await w(20);await W(s,'tasks/e',{title:'v2',x:1});await S(s);await S(m2);const a=await R(s,'tasks/e'),c=await R(m2,'tasks/e');ok('reloj 10 min adelantado: se ve el cambio más nuevo',a.title==='v2'&&c&&c.title==='v2',[a,c]);
// D3
const id=await s.p.evaluate(async()=>{const as=await claude.use('assets');const r=await as.upload(new Blob(['foto'],{type:'image/png'}));const n=Date.now;Date.now=()=>n()+11*60000;await __crSync.sync(false);Date.now=n;return r.id});
await W(s,'marks/z',{rv:'q',shots:[id],at:1});await S(s);ok('una foto usada mucho después también sube',D.f.some(x=>x.name===id));await S(m2);ok('y llega al otro aparato',await m2.p.evaluate(id=>!!__crURL(id),id));
const id2=await s.p.evaluate(async()=>{const as=await claude.use('assets');const r=await as.upload(new Blob(['f2'],{type:'image/png'}));await __crOffline.tx('blobs','readwrite',q=>q.put({b:new Blob(['f2']),type:'image/png',at:1,synced:true,skip:1},r.id));await __crOffline.tx('docs','readwrite',q=>q.put({d:{rv:'q',shots:[r.id]},at:5},'marks/y'));return r.id});
await s.p.reload();await w(1500);await S(s);ok('las que se habían quedado atrás suben solas',D.f.some(x=>x.name===id2));
// las fotos que nadie usa salen del aparato a los 5 días; las que se usan, nunca
const tz=await s.p.evaluate(async()=>{const as=await claude.use('assets'),O=__crOffline;const a=await as.upload(new Blob(['suelta'])),c=await as.upload(new Blob(['usada']));await O.write('marks/z',{rv:'q',shots:[c.id],at:6});const M=(k,v)=>O.tx('meta','readwrite',q=>q.put(v,k));const v={[a.id]:Date.now()-6*864e5,[c.id]:Date.now()-6*864e5};await M('sinuso',v);await M('tidyAt',0);await M('copiaChk',0);await __crSync.sync(false);for(let i=0;i<30&&O.BL.has(a.id);i++){await M('tidyAt',0);await __crSync.sync(false);await new Promise(r=>setTimeout(r,100))}return [O.BL.has(a.id),O.BL.has(c.id)]});ok('limpieza de fotos sin uso',!tz[0]&&tz[1],tz);
// V1: un aparato nuevo arranca de la copia
await s.p.evaluate(()=>{self.__crCopiaMin=3;return __crOffline.tx('meta','readwrite',q=>q.delete('copiaChk'))});await S(s);ok('se guardó una copia completa',D.f.some(x=>/^copia_.*gz$/.test(x.name)));
const N=D.f.filter(x=>x.parents.includes(cf)).length;D.f.filter(x=>x.parents.includes(cf)).forEach(x=>{x.createdTime=new Date(Date.parse(x.createdTime)-36e5).toISOString()});
const cp=D.f.find(x=>/^copia_/.test(x.name));cp.body=require('zlib').gzipSync(JSON.stringify({...JSON.parse(require('zlib').gunzipSync(cp.body)),until:new Date(Date.now()-60000).toISOString()}));D.gets=0;
const n=await H.dev(b,{who:'ricardo',drive:D});await S(n);const g0=await s.p.evaluate(()=>[...__crOffline.DOCS.keys()].filter(k=>/^(tasks|marks)/.test(k)).sort().join()),g1=await n.p.evaluate(()=>[...__crOffline.DOCS.keys()].filter(k=>/^(tasks|marks)/.test(k)).sort().join());ok(`aparato nuevo igual al resto sin repetir los ${N} archivos`,g0===g1&&D.gets<N,[g0,g1,D.gets,N]);
const er=[s,m2,n].flatMap(d=>d.errs).filter(x=>!/WebSocket/.test(x));ok('sin errores',!er.length,er);await b.close();fin()})().catch(e=>{console.error(e);process.exit(1)});
