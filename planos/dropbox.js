/* Studio Dropbox for the installed app: READ ONLY.
   The Dropbox app "Cieloroto Planos" only has the scopes account_info.read, files.metadata.read and files.content.read,
   and this file only calls list, search, temporary link and download. Nothing can be uploaded, moved or deleted. */
(function(){
if(self.__crExt)return; // external reviewer link (ext.js): none of this runs
'use strict';
const KEY='n77q9eg8kxmevro';
if(!KEY||KEY.startsWith('%%'))return;
const REDIR=location.origin+location.pathname.replace(/[^/]*$/,'');
const LS='cr-dbx',PK='cr-dbx-pkce';
const st=()=>{try{return JSON.parse(localStorage.getItem(LS)||'null')||{}}catch(e){return {}}};
const save=o=>localStorage.setItem(LS,JSON.stringify(o));
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const rnd=n=>b64u(crypto.getRandomValues(new Uint8Array(n)));
const err=(code,msg)=>Object.assign(new Error(msg||code),{code});
// Dropbox-API-Arg must be ASCII: escape everything above 0x7F
const hdrJSON=o=>JSON.stringify(o).replace(/[\u007f-￿]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));

async function connect(){const v=rnd(48),state=rnd(16);const ch=b64u(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));
  sessionStorage.setItem(PK,JSON.stringify({v,state,back:location.hash||''}));localStorage.setItem(PK,JSON.stringify({v,state,back:location.hash||''}));
  const q=new URLSearchParams({client_id:KEY,response_type:'code',code_challenge:ch,code_challenge_method:'S256',redirect_uri:REDIR,token_access_type:'offline',state});
  location.href='https://www.dropbox.com/oauth2/authorize?'+q}
async function tokenCall(body){const r=await fetch('https://api.dropboxapi.com/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:KEY,...body})});if(!r.ok)throw err('dbx_auth',await r.text());return r.json()}
async function finish(){const u=new URL(location.href);const code=u.searchParams.get('code'),state=u.searchParams.get('state');if(!code&&!u.searchParams.get('error'))return;
  let p=null;try{p=JSON.parse(sessionStorage.getItem(PK)||localStorage.getItem(PK)||'null')}catch(e){}
  history.replaceState(null,'',REDIR+((p&&p.back)||''));sessionStorage.removeItem(PK);localStorage.removeItem(PK);
  if(!code||!p||p.state!==state){note('No se pudo conectar Dropbox. Intenta de nuevo.');return}
  try{const t=await tokenCall({grant_type:'authorization_code',code,code_verifier:p.v,redirect_uri:REDIR});
    const o={rt:t.refresh_token,at:t.access_token,exp:Date.now()+(t.expires_in||14400)*1000};save(o);await account(true);note('✓ Dropbox del estudio conectado (solo lectura).')}
  catch(e){note('No se pudo conectar Dropbox. Intenta de nuevo.')}}
function note(t){const show=()=>{try{if(typeof toast==='function')return toast(t)}catch(e){}const d=document.createElement('div');d.textContent=t;d.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#0D1F1C;color:#fff;padding:10px 16px;border-radius:10px;font:14px system-ui;z-index:99';document.body.append(d);setTimeout(()=>d.remove(),5000)};document.readyState==='complete'?setTimeout(show,800):addEventListener('load',()=>setTimeout(show,1200))}
async function access(){const o=st();if(!o.rt)throw err('dbx_auth');if(!navigator.onLine)throw err('offline');if(o.at&&Date.now()<o.exp-60000)return o.at;
  const t=await tokenCall({grant_type:'refresh_token',refresh_token:o.rt}).catch(e=>{save({});throw e});o.at=t.access_token;o.exp=Date.now()+(t.expires_in||14400)*1000;save(o);return o.at}
async function account(force){const o=st();if(o.root!==undefined&&!force)return o;const r=await rpc('users/get_current_account',null,true);const ri=r.root_info||{};
  const n=st();n.root=ri.root_namespace_id&&ri.root_namespace_id!==ri.home_namespace_id?ri.root_namespace_id:null;n.name=(r.name&&r.name.display_name)||r.email||'';save(n);return n}
async function rpc(ep,args,noRoot,host='api',again){const tok=await access();const h={Authorization:'Bearer '+tok};
  if(!noRoot){const a=await account();if(a.root)h['Dropbox-API-Path-Root']=hdrJSON({'.tag':'root',root:a.root})}
  let r;if(host==='content'){h['Dropbox-API-Arg']=hdrJSON(args);r=await fetch('https://content.dropboxapi.com/2/'+ep,{method:'POST',headers:h})}
  else{h['Content-Type']='application/json';r=await fetch('https://api.dropboxapi.com/2/'+ep,{method:'POST',headers:h,body:args==null?'null':JSON.stringify(args)})}
  if(r.status===401&&!again){const o=st();o.at=null;save(o);return rpc(ep,args,noRoot,host,true)}
  if(r.status===401){save({});throw err('dbx_auth')}
  if(!r.ok){const t=await r.text();throw err(/not_found/.test(t)?'not_found':'tool_error',t.slice(0,300))}
  return host==='content'?r.arrayBuffer():r.json()}
const ent=m=>({name:m.name,path:m.path_display,path_display:m.path_display,object_type:m['.tag']==='folder'?'folder':'file',file_id:m.id,size:m.size||0,client_modified:m.client_modified||m.server_modified||''});
// Emulates the read-only subset of the Dropbox connector the app already uses
async function tool(name,a){a=a||{};
  if(name==='list_folder'){const r=a.cursor?await rpc('files/list_folder/continue',{cursor:a.cursor}):await rpc('files/list_folder',{path:a.path==='/'?'':(a.path||''),recursive:!!a.recursive,limit:Math.min(2000,a.max_results||400)});
    let E=(r.entries||[]).filter(m=>m['.tag']!=='deleted').map(ent);if(a.object_types&&a.object_types.length)E=E.filter(x=>a.object_types.includes(x.object_type));return {entries:E,has_more:r.has_more,cursor:r.cursor}}
  if(name==='search'){const r=a.cursor?await rpc('files/search/continue_v2',{cursor:a.cursor}):await rpc('files/search_v2',{query:a.query,options:{...(a.path?{path:a.path}:{}),max_results:Math.min(1000,a.max_results||60),file_status:'active'}});
    let E=(r.matches||[]).map(x=>x.metadata&&x.metadata.metadata).filter(Boolean).map(ent);if(a.include_folders===false)E=E.filter(x=>x.object_type!=='folder');return {results:E,has_more:r.has_more,cursor:r.cursor}}
  if(name==='download_link'){const out=[];for(const p of a.entries||[]){const r=await rpc('files/get_temporary_link',{path:p});out.push({download_url:r.link})}return {entries:out}}
  throw err('not_in_manifest')}
async function bytes(p){return new Uint8Array(await rpc('files/download',{path:p},false,'content'))}
self.__crDbx={ok:()=>!!st().rt,who:()=>st().name||'',connect,tool,bytes,disconnect:()=>save({})};
finish();
})();
