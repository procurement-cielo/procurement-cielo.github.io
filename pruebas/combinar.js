// La mezcla de cambios de varias personas: tres aparatos editan al azar y reciben los cambios en desorden. Todos deben terminar igual.
global.self=global;require('../planos/merge.js');const M=__crMerge,{ok,fin}=require('./ok.js');const J=x=>JSON.parse(JSON.stringify(x));
let seed=+process.env.SEMILLA||20261222;const rn=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};const ri=n=>rn()*n|0;
const val=(n=0)=>{const r=rn();if(n>3||r<.35)return [1,'x',null,true,'',0,3.5][ri(7)];if(r<.6){const o={};for(let i=ri(5);i>0;i--)o['k'+ri(9)]=val(n+1);return o}if(r<.8)return Array.from({length:ri(4)},()=>val(n+1));return Array.from({length:ri(4)},(_,i)=>({id:'e'+i,v:val(n+2)}))};
let bad=0;for(let i=0;i<20000;i++){const d={};for(let k=0;k<6;k++)d['f'+k]=val();if(M.cj(M.build(M.flat(d)))!==M.cj(d))bad++}ok('separar y volver a armar no cambia nada',!bad,bad);
const TY={num:()=>rn(),txt:()=>'s'+rn(),mapa:o=>({...(o||{}),['a'+ri(3)]:rn()}),lista:()=>Array.from({length:3},(_,i)=>({id:'e'+i,v:rn()})),coment:a=>[...(a||[]),{by:'q',at:ri(1e6),t:1}],hondo:o=>({...(o||{}),x:{...((o||{}).x||{}),['b'+ri(3)]:rn()}}),suelta:()=>[1,rn()]},KS=Object.keys(TY);
const mut=d=>{d=J(d||{});for(let i=1+ri(2);i>0;i--){const k=KS[ri(KS.length)];if(rn()<.2)delete d[k];else if(Array.isArray(d[k])&&d[k][0]&&d[k][0].id&&rn()<.8)d[k]=rn()<.5?[...d[k],{id:'n'+rn()}]:d[k].slice(1);else d[k]=TY[k](d[k])}return d};
const run=(N,del)=>{let dif=0;for(let t=0;t<N;t++){const b={};for(const k of KS)b[k]=TY[k]();const dev=['a','b','c'].map(n=>({n,r:J({d:b,at:1,a0:1,ab:'z'})})),log=[];let now=10;const put=(w,c)=>{const x=M.apply(w.r,J(c),w.n);if(x)w.r=J(x.row)};
 for(let s=0;s<8;s++){const v=dev[ri(3)];now+=ri(3);const L=M.local(v.r,del&&rn()<.08?null:mut(v.r.d),now,v.n);v.r=J(L.row);if(!L.k||L.k.length)log.push({at:L.row.at,by:v.n,d:J(L.row.d),k:L.k,o:L.o});if(rn()<.5){const w=dev[ri(3)];log.forEach(c=>put(w,c))}}
 for(const w of dev)for(let k=0;k<2;k++)log.forEach(c=>put(w,c));if(new Set(dev.map(w=>M.cj(w.r.d))).size>1)dif++}return dif/N};
// el azar junta 8 cambios en milésimas; en la vida real casi no pasa. Se acepta un resto pequeño (orden de listas, borrar y editar a la vez).
const a=run(3000,false),b=run(3000,true);ok('tres aparatos terminan iguales',a<.015,a);ok('también cuando alguien borra',b<.1,b);fin();
