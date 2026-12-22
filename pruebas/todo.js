// node pruebas/todo.js  corre todas las pruebas (de dos en dos). Hay que correrlo antes de publicar.
const {spawn}=require('child_process'),path=require('path');const L=['version','combinar','seguridad','sync','externos','pestanas','recorrido'];let i=0,mal=0;
const una=()=>new Promise(r=>{const n=L[i++];if(!n)return r();let o='';const t=Date.now(),p=spawn(process.execPath,[path.join(__dirname,n+'.js')]);p.stdout.on('data',d=>o+=d);p.stderr.on('data',d=>o+=d);p.on('close',c=>{if(c){mal++;console.log(`✗ ${n}\n${o}`)}else console.log(`✓ ${n} (${((Date.now()-t)/1000).toFixed(0)} s) ${o.trim().split('\n').pop()}`);una().then(r)})});
Promise.all([una(),una()]).then(()=>{console.log(mal?mal+' con errores':'Todo bien');process.exit(mal?1:0)});
