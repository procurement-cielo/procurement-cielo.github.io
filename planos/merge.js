/* Cieloroto: combinar cambios campo por campo.
   A document is seen as a set of small pieces ("paths"): each field, each entry of a nested object and each item of a
   list whose items have an id (or who + when, like comments). Two people can change different pieces of the same
   document and both changes stay; when they change the same piece, the later one wins on every device.
   servicio/worker.js has a copy of flat/diff/build for guest links: keep both the same. */
(function(){
'use strict';
const S='\u0001';                                        // separates levels inside a path
const isO=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const keyOf=x=>!isO(x)?null:(typeof x.id==='string'||typeof x.id==='number')&&x.id!==''?'i'+x.id:x.by&&typeof x.at==='number'?'a'+String(x.at).padStart(15,'0')+'_'+x.by:null;
function keysOf(a){if(!a.length)return [];const K=[];const s=new Set();for(const x of a){const k=keyOf(x);if(k==null||s.has(k))return null;s.add(k);K.push(k)}return K}
const cj=v=>isO(v)?'{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+cj(v[k])).join(',')+'}':Array.isArray(v)?'['+v.map(x=>x===undefined?'null':cj(x)).join(',')+']':JSON.stringify(v===undefined?null:v);
/* document -> Map(path -> value). '{}' marks "this is an object", '[]' "this is a list with ids" (its value is the order) */
function flat(d){const m=new Map();
  const go=(p,v,lv)=>{
    if(isO(v)&&lv<4){m.set(p+S+'{}',1);for(const k of Object.keys(v))if(v[k]!==undefined)go(p+S+'k'+k,v[k],lv+1);return}
    if(Array.isArray(v)&&lv<4){const K=keysOf(v);if(K){m.set(p+S+'[]',K);v.forEach((x,i)=>m.set(p+S+'e'+K[i],x));return}}
    m.set(p,v)};
  if(isO(d))for(const k of Object.keys(d))if(d[k]!==undefined)go('k'+k,d[k],1);
  return m}
/* paths that are different between two documents */
function diff(a,b){const A=flat(a),B=flat(b),out=[];for(const [p,v] of B)if(!A.has(p)||(A.get(p)!==v&&cj(A.get(p))!==cj(v)))out.push(p);for(const p of A.keys())if(!B.has(p)&&!B.has(p+S+'{}')&&!B.has(p+S+'[]'))out.push(p);return out}
/* Map(path -> value) -> document */
function build(m){const root={n:null,ch:new Map()};
  for(const [p,v] of m){let t=root;for(const s of p.split(S)){let c=t.ch.get(s);if(!c)t.ch.set(s,c={ch:new Map()});t=c}t.v=v;t.has=1}
  const val=t=>{const ks=[...t.ch.keys()];const obj=ks.filter(k=>k[0]==='k'),el=ks.filter(k=>k[0]==='e');
    if(el.length){const M=new Map(el.map(k=>[k.slice(1),t.ch.get(k).v]));const or=t.ch.get('[]');const ord=(or&&Array.isArray(or.v)?or.v:[]).filter(k=>M.has(k));const inn=new Set(ord);
      const ex=[...M.keys()].filter(k=>!inn.has(k)).sort();const all=ord.concat(ex);
      if(ex.length&&all.every(k=>k[0]==='a'))all.sort();                       // comments and replies: by time
      return all.map(k=>M.get(k))}
    if(obj.length){const o={};for(const k of obj){const x=val(t.ch.get(k));if(x!==undefined)o[k.slice(1)]=x}return o}
    if(t.ch.has('[]'))return [];if(t.has)return t.v;if(t.ch.has('{}'))return {};return undefined};
  const o={};for(const [k,t] of root.ch){const x=val(t);if(x!==undefined)o[k.slice(1)]=x}return o}
/* puts value v (undefined = removed) at path p; a plain value and pieces below it can't live together */
function put(m,p,v,has){if(has===undefined?v===undefined:!has){m.delete(p);return}
  const i=p.lastIndexOf(S);if(i>0){let q=p;while((q=q.slice(0,Math.max(0,q.lastIndexOf(S)))))m.delete(q)}
  const l=p.slice(i+1);if(l!=='[]'&&l!=='{}'){for(const k of [...m.keys()])if(k.startsWith(p+S))m.delete(k)}
  m.set(p,v)}
/* row = {d, at last change, a0 creation, ab creator, f:{path:[at,by]}, or:{path:order of a list}} */
/* time and author of the last change of a path. r = {at,a0,ab,f:{path:[at,by]}} */
const tsOf=(r,p)=>(r&&r.f&&r.f[p])||[r?(r.a0??r.at??0):0,(r&&r.ab)||''];
const wins=(t,by,o)=>t>o[0]||(t===o[0]&&String(by)>String(o[1]));
/* a field that turned from a plain value into an object (or back) also has to beat the pieces above and below it */
function clear(r,f,M,p,c,by){let q=p;while((q=q.slice(0,Math.max(0,q.lastIndexOf(S)))))if(f[q]&&!wins(c.at,by,f[q])&&!(f[q][0]===c.at&&f[q][1]===by))return false;
  for(const k in f)if(k.startsWith(p+S)&&!wins(c.at,by,f[k])&&!(f[k][0]===c.at&&f[k][1]===by))return false;return true}
/* a change made here: r = stored row or undefined, d = new document or null -> {row,k,o} (k changed paths, o when they had changed before) */
function local(r,d,now,by){
  let at=Math.max(now,((r&&r.at)||0)+1);
  if(d==null)return {row:{d:null,del:1,at,a0:at,ab:by},k:null,o:null};
  if(!r||r.del||r.d==null)return {row:{d,at,a0:at,ab:by},k:null,o:null};
  const k=diff(r.d,d);const o={};const f={...(r.f||{})},or={...(r.or||{})},N=flat(d);for(const p of k){o[p]=tsOf(r,p)[0];f[p]=[at,by];if(p.endsWith('[]'))N.has(p)?or[p]=N.get(p):delete or[p]}
  return {row:{d,at:k.length?at:r.at||at,a0:r.a0??r.at??0,ab:r.ab||'',f,or},k,o}}
/* a change that arrives: c={p,d,at,by,k?,o?} -> {row,ch,lost,over} or null when it brings nothing. lost: values of "me" that were replaced without the other person having seen them */
function apply(r,c,me){
  const by=c.by||'';
  if(c.d==null){if(r&&((r.at||0)>c.at||(r.at===c.at&&r.d==null)))return null;return {row:{d:null,del:1,at:c.at,a0:c.at,ab:by},ch:!!(r&&r.d!=null)}}
  if(!r)return {row:{d:c.d,at:c.at,a0:c.at,ab:by},ch:true};
  if(r.del||r.d==null){if((r.at||0)>=c.at)return null;return {row:{d:c.d,at:c.at,a0:c.at,ab:by},ch:true}}
  const M=flat(r.d),N=flat(c.d);const or={...(r.or||{})};for(const p in or)if(M.has(p))M.set(p,or[p]);const K=c.k||diff(r.d,c.d);let ch=false,meta=false;const lost=[],kp=[];const f={...(r.f||{})};
  for(const p of K){const o=tsOf(r,p);if(!wins(c.at,by,o)||(N.has(p)&&!clear(r,f,M,p,c,by)))continue;
    const same=M.has(p)===N.has(p)&&cj(M.get(p))===cj(N.get(p));f[p]=[c.at,by];meta=true;kp.push(p);if(p.endsWith('[]'))N.has(p)?or[p]=N.get(p):delete or[p];if(same)continue;
    if(me&&c.o&&o[1]===me&&by!==me&&o[0]>(c.o[p]||0)&&M.has(p))lost.push({p,v:M.get(p),n:N.get(p)});
    put(M,p,N.get(p),N.has(p));ch=true}
  if(!ch&&!meta)return null;
  return {row:{d:ch?build(M):r.d,at:Math.max(r.at||0,c.at),a0:r.a0??r.at??0,ab:r.ab||'',f,or},ch,lost,kp}}
/* readable name of the field a path belongs to */
const field=p=>p.split(S)[0].slice(1);
self.__crMerge={flat,diff,build,put,local,apply,cj,field,tsOf};
})();
