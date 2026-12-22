// Cieloroto · servicio en la nube (Cloudflare Workers, plan gratis)
//  1) Avisos (Web Push) para Gotero: POST /  → cifra y entrega notificaciones.
//  3) Revisión con externos: /ext/<clave>/… (ver extFetch)
//  2) Revisión en vivo: GET /sala/<id> (WebSocket) → todos los que tienen abierta la misma revisión
//     ven cursores, trazos y comentarios de los demás al instante. Cada sala es un Durable Object.
// La llave privada de avisos NO está aquí: se guarda como Secret "VAPID_PRIVATE_JWK" en Cloudflare.
import { DurableObject } from 'cloudflare:workers';
const VAPID_PUBLIC = 'BKSkbU70DUyOnEQSrsSAIjkMwGoYORxaToC-TuQsBKKNf_y-DVTfxlQESqRyMeECOImponLYzG5gnyHL4isBdok';
const APP_ORIGIN = 'https://app.cielorotocr.com';
const OLD_ORIGIN = 'https://procurement-cielo.github.io'; // dirección anterior, mientras todos se mudan
const APP_KEY = 'YuDIqZktTUJGRe7gPGg8BZQf';
const SUBJECT = 'https://app.cielorotocr.com/';

const GRACIA = Date.parse('2026-12-24T18:00:00Z'); // hasta aquí la app vieja (sin pase) sigue pudiendo usar la IA, la revisión en vivo y los avisos

const enc = new TextEncoder();
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const cat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

let signKey = null, ENV = {};
async function vapidJwt(aud) {
  if (!signKey) signKey = await crypto.subtle.importKey('jwk', JSON.parse(ENV.VAPID_PRIVATE_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const h = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const c = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signKey, enc.encode(h + '.' + c));
  return h + '.' + c + '.' + b64u(sig);
}
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
// RFC 8291 (aes128gcm)
async function encrypt(sub, payload) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(enc.encode('WebPush: info\0'), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(enc.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
async function sendOne(sub, payload) {
  const u = new URL(sub.endpoint);
  const body = await encrypt(sub, payload);
  const jwt = await vapidJwt(u.origin);
  const r = await fetch(sub.endpoint, { method: 'POST', body, headers: {
    'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high',
    Authorization: `vapid t=${jwt}, k=${VAPID_PUBLIC}` } });
  return r.status;
}
// ---------- Pase del equipo ----------
// La clave de la app (APP_KEY) está a la vista en el repositorio: sirve de filtro, no de identidad. Cada aparato cambia su sesión de
// Google por un pase firmado de 7 días (/pase) que dice de quién es, y lo manda en X-CR-Key (o ?k= en las salas y al abrir Google).
const slugOf = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'usuario';
const STUDIO = /^([^@\s]+)@cielorotocr\.com$/;
const uOf = mail => { const m = String(mail || '').trim().toLowerCase().match(STUDIO); return m ? slugOf(m[1].split(/[._+]/)[0]) : ''; }; // la misma regla que usa la app para saber quién es
let PK = null, PKS = '';
async function paseKey(env) { if (!PK || PKS !== env.GOOGLE_CLIENT_SECRET) { PKS = env.GOOGLE_CLIENT_SECRET; PK = await crypto.subtle.importKey('raw', enc.encode('cr-pase|' + PKS), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); } return PK; }
async function paseMake(env, u) { const e = Date.now() + 7 * 864e5, b = b64u(enc.encode(JSON.stringify({ u, e }))); return { p: 'cr1.' + b + '.' + b64u(await crypto.subtle.sign('HMAC', await paseKey(env), enc.encode('cr1.' + b))), e, u }; }
async function paseRead(env, k) {
  const m = String(k || '').match(/^cr1\.([A-Za-z0-9_-]{10,300})\.([A-Za-z0-9_-]{43})$/); if (!m || !env.GOOGLE_CLIENT_SECRET) return null;
  try { if (!(await crypto.subtle.verify('HMAC', await paseKey(env), unb64u(m[2]), enc.encode('cr1.' + m[1])))) return null; const j = JSON.parse(new TextDecoder().decode(unb64u(m[1]))); return j.u && j.e > Date.now() ? j : null; } catch (e) { return null; }
}
// a Google access token given to THIS app -> the studio email it belongs to, or ''
async function gMail(env, t) {
  if (typeof t !== 'string' || t.length < 20 || t.length > 4096) return '';
  const cid = env.GOOGLE_CLIENT_ID || '310535897145-8mmr8gu88rsfo6en4g60pbplrmfekagp.apps.googleusercontent.com';
  try {
    const ti = await fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(t)).then(r => r.ok ? r.json() : null);
    if (!ti || (ti.azp !== cid && ti.aud !== cid)) return '';
    if (ti.email && String(ti.email_verified) === 'true') return String(ti.email).toLowerCase();
    const r = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', { headers: { Authorization: 'Bearer ' + t } }); // tokens without the email permission
    return r.ok ? String(((await r.json()).user || {}).emailAddress || '').toLowerCase() : '';
  } catch (e) { return ''; }
}
const cors = o => ({ 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : 'null', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-CR-Key, X-CR-UKey', 'Access-Control-Max-Age': '86400' });

const ORIGINS = [APP_ORIGIN, OLD_ORIGIN];
const wgCors = o => ORIGINS.includes(o) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' } : {};
const OAUTH_PAGE = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cieloroto</title>
<body style="font:17px/1.5 system-ui,sans-serif;background:#0D1F1C;color:#F2EFE9;display:grid;place-items:center;min-height:90vh;margin:0;text-align:center;padding:20px">
<div id="m">Conectando…</div><script>
(async()=>{const m=document.getElementById('m');const p=new URLSearchParams(location.hash.slice(1));history.replaceState(null,'',location.pathname);
 if(!p.get('access_token')){m.textContent='No se pudo conectar con Google ('+(p.get('error')||'sin permiso')+'). Vuelve a la app e inténtalo de nuevo.';return}
 try{const r=await fetch('/oauth/put',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({state:p.get('state'),t:p.get('access_token'),ex:p.get('expires_in'),sc:p.get('scope')})});if(!r.ok)throw 0;
  m.innerHTML='<div style="font-size:54px">✓</div><b>Listo, Google conectado.</b><br>Cierra esta ventana y vuelve a la app Cieloroto.';setTimeout(()=>{try{window.close()}catch(e){}},1200)}
 catch(e){m.textContent='No se pudo pasar la conexión a la app. Vuelve a la app e inténtalo de nuevo.'}})();
</script></body></html>`;
export default {
  async scheduled(ev, env, ctx) { if (env.GOOGLE_CLIENT_SECRET) ctx.waitUntil(cuentas(env).fetch(new Request('https://x/cu/cron', { method: 'POST', body: '{}' }))); ctx.waitUntil(prBatch(env.SALAS.get(env.SALAS.idFromName('claude-v1')), env, false).catch(() => {})); },
  async fetch(req, env) {
    ENV = env;
    const u = new URL(req.url), o = req.headers.get('Origin') || '';
    // "Mi cuenta de IA": a person's own Gemini key, sent by their device for this one request. Used instead of the
    // studio key, never stored or logged here.
    const ukey = req.headers.get('X-CR-UKey') || '';
    if (u.pathname.startsWith('/ia/') && /^[A-Za-z0-9_-]{30,80}$/.test(ukey)) env = { ...env, GEMINI_KEY: ukey, UKEY: 1 };
    if (u.pathname === '/hora') return new Response(JSON.stringify({ t: Date.now() }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' } });
    if (u.pathname === '/pase') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      const H = { ...cors(o), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
      if (req.method !== 'POST' || !ORIGINS.includes(o)) return new Response('{"error":"no"}', { status: 403, headers: H });
      if (!env.GOOGLE_CLIENT_SECRET) return new Response('{"error":"nosecret"}', { status: 503, headers: H });
      const j = await req.json().catch(() => ({})); const w = uOf(await gMail(env, j.gt));
      if (!w) return new Response('{"error":"auth"}', { status: 401, headers: H });
      return new Response(JSON.stringify(await paseMake(env, w)), { headers: H });
    }
    // who is asking. WHO.u = person of the pass; '' = the old app during the change-over (only for what doesn't touch anybody's data)
    const kk = req.headers.get('X-CR-Key') || (/^\/(sala\/|gauth\/start|oauth\/get)/.test(u.pathname) ? u.searchParams.get('k') : '') || '';
    const PS = kk.startsWith('cr1.') ? await paseRead(env, kk) : null;
    const team = !!PS || (kk === APP_KEY && Date.now() < GRACIA), WHO = PS ? PS.u : '';
    // Google sign-in hand-off for iPad/iPhone home-screen apps: Safari signs in, the app picks the token up here
    if (u.pathname === '/oauth' && req.method === 'GET') return new Response(OAUTH_PAGE, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
    if (u.pathname === '/oauth/put' && req.method === 'POST') {
      let j; try { j = await req.json(); } catch (e) { return new Response('bad', { status: 400 }); }
      if (!/^[A-Za-z0-9]{20,80}$/.test(j.state || '') || typeof j.t !== 'string') return new Response('bad', { status: 400 });
      return env.SALAS.get(env.SALAS.idFromName('oa-' + j.state)).fetch(new Request('https://x/oauth/put', { method: 'POST', body: JSON.stringify(j) }));
    }
    if (u.pathname === '/oauth/get') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      const st = u.searchParams.get('state') || '';
      if (!ORIGINS.includes(o) || (!PS && kk !== APP_KEY) || !/^[A-Za-z0-9]{20,80}$/.test(st)) return new Response('no', { status: 403, headers: cors(o) });
      const r = await env.SALAS.get(env.SALAS.idFromName('oa-' + st)).fetch(new Request('https://x/oauth/get'));
      return new Response(r.body, { status: r.status, headers: { ...cors(o), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    }
    // "Mi cuenta de IA" on all of a person's devices: their own AI key, sealed (AES-GCM) under their Google account.
    // The device proves who it is with its Google sign-in token (checked with Google, must be this app's client).
    if (u.pathname === '/ia/mia') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      const H = { ...cors(o), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
      if (req.method !== 'POST' || !ORIGINS.includes(o) || (!PS && kk !== APP_KEY)) return new Response('no', { status: 403, headers: cors(o) });
      if (!env.GOOGLE_CLIENT_SECRET) return new Response('{"error":"nosecret"}', { status: 503, headers: H });
      let j; try { j = await req.json(); } catch (e) { return new Response('{"error":"bad"}', { status: 400, headers: H }); }
      if (typeof j.gt !== 'string' || j.gt.length > 4000) return new Response('{"error":"auth"}', { status: 401, headers: H });
      const ti = await fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(j.gt)).then(r => r.ok ? r.json() : null).catch(() => null);
      const cid = env.GOOGLE_CLIENT_ID || '310535897145-8mmr8gu88rsfo6en4g60pbplrmfekagp.apps.googleusercontent.com';
      if (!ti || !ti.email || String(ti.email_verified) !== 'true' || (ti.azp !== cid && ti.aud !== cid)) return new Response('{"error":"auth"}', { status: 401, headers: H });
      const D = env.SALAS.get(env.SALAS.idFromName('iak-' + String(ti.email).toLowerCase()));
      if (j.op === 'put') {
        const k = String(j.k || ''), p = j.p === 'openai' ? 'openai' : 'gemini';
        if (!/^(AIza|sk-)[0-9A-Za-z_-]{20,300}$/.test(k)) return new Response('{"error":"bad"}', { status: 400, headers: H });
        await D.fetch(new Request('https://x/iak/put', { method: 'POST', body: JSON.stringify({ s: await seal(env, JSON.stringify({ k, p, im: clip(j.im, 80), all: !!j.all })), at: Date.now() }) }));
        return new Response('{"ok":true}', { headers: H });
      }
      if (j.op === 'del') { await D.fetch(new Request('https://x/iak/del', { method: 'POST' })); return new Response('{"ok":true}', { headers: H }); }
      const v = await D.fetch(new Request('https://x/iak/get')).then(r => r.json()).catch(() => ({}));
      if (!v || !v.s) return new Response('{"none":true}', { headers: H });
      try { return new Response(JSON.stringify({ ...JSON.parse(await unseal(env, v.s)), at: v.at }), { headers: H }); } catch (e) { return new Response('{"none":true}', { headers: H }); }
    }
    // Gmail → Gotero: Gemini reads the emails a person sends from their own inbox and proposes tasks
    if (u.pathname === '/ia/correos') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !team) return new Response('no', { status: 403, headers: cors(o) });
      const H = { ...cors(o), 'Content-Type': 'application/json' };
      if (!env.GEMINI_KEY) return new Response(JSON.stringify({ error: 'nokey' }), { status: 503, headers: H });
      let j; try { j = await req.json(); } catch (e) { return new Response('{"error":"bad"}', { status: 400, headers: H }); }
      return new Response(JSON.stringify(await iaCorreos(j, env)), { headers: H });
    }
    // Mail tab "Para ti": Gemini ranks how urgent each email is for this person and finds a deadline
    if (u.pathname === '/ia/prioridad') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !team) return new Response('no', { status: 403, headers: cors(o) });
      const H = { ...cors(o), 'Content-Type': 'application/json' };
      if (!env.GEMINI_KEY) return new Response(JSON.stringify({ error: 'nokey' }), { status: 503, headers: H });
      let j; try { j = await req.json(); } catch (e) { return new Response('{"error":"bad"}', { status: 400, headers: H }); }
      return new Response(JSON.stringify(await iaPrioridad(j, env)), { headers: H });
    }
    // Gotero task made from an email ("Aclarar a Noelia…"): Gemini asks what it needs to know, then writes the reply
    // Dibujo tab: handwriting → typed text, and handwritten sums ("25 + 5 =") → the expression (the app does the maths)
    if (u.pathname === '/ia/escritura') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !team) return new Response('no', { status: 403, headers: cors(o) });
      const H = { ...cors(o), 'Content-Type': 'application/json' };
      if (!env.GEMINI_KEY) return new Response(JSON.stringify({ error: 'nokey' }), { status: 503, headers: H });
      const txt = await req.text(); if (txt.length > 6e6) return new Response('{"error":"big"}', { status: 413, headers: H });
      let j; try { j = JSON.parse(txt); } catch (e) { return new Response('{"error":"bad"}', { status: 400, headers: H }); }
      return new Response(JSON.stringify(await iaEscritura(j, env)), { headers: H });
    }
    // Dibujo tab: climate of a place (NASA POWER long-term monthly means) and place search (OpenStreetMap)
    if (u.pathname === '/clima') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !team) return new Response('no', { status: 403, headers: cors(o) });
      const H = { ...cors(o), 'Content-Type': 'application/json' };
      let j; try { j = await req.json(); } catch (e) { return new Response('{"error":"bad"}', { status: 400, headers: H }); }
      try { return new Response(JSON.stringify(await clima(j)), { headers: H }); }
      catch (e) { return new Response(JSON.stringify({ error: String(e && e.message || e).slice(0, 200) }), { status: 502, headers: H }); }
    }
    // Dibujo tab: render a plan/elevation sketch into an image (Gemini image model)
    if (u.pathname === '/ia/render') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !team) return new Response('no', { status: 403, headers: cors(o) });
      const H = { ...cors(o), 'Content-Type': 'application/json' };
      if (!env.GEMINI_KEY) return new Response(JSON.stringify({ error: 'nokey' }), { status: 503, headers: H });
      const txt = await req.text(); if (txt.length > 9e6) return new Response('{"error":"big"}', { status: 413, headers: H });
      let j; try { j = JSON.parse(txt); } catch (e) { return new Response('{"error":"bad"}', { status: 400, headers: H }); }
      return new Response(JSON.stringify(await iaRender(j, env)), { headers: H });
    }
    // Equipo › Dirección: short weekly summary for the owner, written from the app's own facts
    if (u.pathname === '/ia/resumen') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !team) return new Response('no', { status: 403, headers: cors(o) });
      const H = { ...cors(o), 'Content-Type': 'application/json' };
      if (!env.GEMINI_KEY) return new Response(JSON.stringify({ error: 'nokey' }), { status: 503, headers: H });
      const txt = await req.text(); if (txt.length > 200000) return new Response('{"error":"big"}', { status: 413, headers: H });
      let j; try { j = JSON.parse(txt); } catch (e) { return new Response('{"error":"bad"}', { status: 400, headers: H }); }
      return new Response(JSON.stringify(await iaResumen(j, env)), { headers: H });
    }
    if (u.pathname === '/ia/respuesta') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !team) return new Response('no', { status: 403, headers: cors(o) });
      const H = { ...cors(o), 'Content-Type': 'application/json' };
      if (!env.GEMINI_KEY) return new Response(JSON.stringify({ error: 'nokey' }), { status: 503, headers: H });
      let j; try { j = await req.json(); } catch (e) { return new Response('{"error":"bad"}', { status: 400, headers: H }); }
      return new Response(JSON.stringify(await iaRespuesta(j, env)), { headers: H });
    }
    // Android widget: the app stores a snapshot (my tasks + meetings) under a random token; the widget reads it with that token
    // Recordatorios de reuniones (30 y 10 min antes) aunque la app esté cerrada: la app manda sus próximas reuniones y sus aparatos;
    // un Durable Object por persona ("rm-<id>") despierta con una alarma a la hora justa y manda el aviso. Con la sesión de Google
    // guardada también relee su Google Calendar cada 15 min, para reuniones nuevas creadas fuera de la app.
    if (u.pathname === '/rm/put') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !PS) return new Response('no', { status: 403, headers: cors(o) });
      const txt = await req.text(); if (txt.length > 80000) return new Response('big', { status: 413, headers: cors(o) });
      let j; try { j = JSON.parse(txt); } catch (e) { return new Response('bad', { status: 400, headers: cors(o) }); }
      if (j.u !== WHO) return new Response('bad', { status: 400, headers: cors(o) });
      const r = await env.SALAS.get(env.SALAS.idFromName('rm-' + j.u)).fetch(new Request('https://x/rm/put', { method: 'POST', body: txt }));
      return new Response(r.body, { status: r.status, headers: { ...cors(o), 'Content-Type': 'application/json' } });
    }
    if (u.pathname === '/wg/put') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !PS) return new Response('no', { status: 403, headers: cors(o) });
      const txt = await req.text(); if (txt.length > 60000) return new Response('big', { status: 413, headers: cors(o) });
      let j; try { j = JSON.parse(txt); } catch (e) { return new Response('bad', { status: 400, headers: cors(o) }); }
      if (!/^[A-Za-z0-9]{24,64}$/.test(j.t || '') || !j.d || typeof j.d !== 'object' || (j.d.u && j.d.u !== WHO)) return new Response('bad', { status: 400, headers: cors(o) });
      const r = await env.SALAS.get(env.SALAS.idFromName('wg-' + j.t)).fetch(new Request('https://x/wg/put', { method: 'POST', body: JSON.stringify(j.d) }));
      return new Response(r.body, { status: r.status, headers: cors(o) });
    }
    // widget "+" (native dialog on the phone): a task or event goes straight into the team's Drive change folder when the person kept their
    // Google session (/gauth/tok), otherwise it waits in a queue that the app picks up (/wg/take) the next time it is open on any device
    // desktop widgets (app.cielorotocr.com/widgets.html, Windows widget window) read and add with the same token, so these two answer CORS too
    if ((u.pathname === '/wg/add' || u.pathname === '/wg/get') && req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...wgCors(o), 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' } });
    if (u.pathname === '/wg/add' && req.method === 'POST') {
      const txt = await req.text(); if (txt.length > 8000) return new Response('big', { status: 413, headers: wgCors(o) });
      let j; try { j = JSON.parse(txt); } catch (e) { return new Response('bad', { status: 400 }); }
      if (!/^[A-Za-z0-9]{24,64}$/.test(j.t || '') || !j.it || typeof j.it !== 'object') return new Response('bad', { status: 400 });
      const m = await (await env.SALAS.get(env.SALAS.idFromName('wg-' + j.t)).fetch(new Request('https://x/wg/meta'))).json().catch(() => ({}));
      if (!m.u) return Response.json({ error: 'Abre la app Cieloroto una vez para conectar el widget.' }, { status: 409, headers: wgCors(o) });
      const doc = wgDoc(j.it, m); if (!doc) return Response.json({ error: 'Falta el título o la fecha.' }, { status: 400, headers: wgCors(o) });
      let via = 'queue';
      if (m.ch && env.GOOGLE_CLIENT_SECRET) {
        try {
          const tk = await (await cuentas(env).fetch(new Request('https://x/cu/tokfor', { method: 'POST', body: JSON.stringify({ u: m.u }) }))).json();
          if (tk.t) {
            const name = new Date().toISOString().replace(/[:.]/g, '-') + '_' + m.u + '_widget.json', bd = 'crwg' + Date.now();
            const body = `--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [m.ch], mimeType: 'application/json' })}\r\n--${bd}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify({ v: 1, by: m.u, ch: [doc] })}\r\n--${bd}--`;
            const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id', { method: 'POST', headers: { Authorization: 'Bearer ' + tk.t, 'Content-Type': 'multipart/related; boundary=' + bd }, body });
            if (r.ok) via = 'drive';
          }
        } catch (e) {}
      }
      if (via === 'queue') await env.SALAS.get(env.SALAS.idFromName('wgq-' + m.u)).fetch(new Request('https://x/wg/q', { method: 'POST', body: JSON.stringify(doc) }));
      return Response.json({ ok: true, via, k: doc.p.split('/')[0] }, { headers: wgCors(o) });
    }
    if (u.pathname === '/wg/take') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !PS) return new Response('no', { status: 403, headers: cors(o) });
      let j; try { j = await req.json(); } catch (e) { return new Response('bad', { status: 400, headers: cors(o) }); }
      if (j.u !== WHO) return new Response('bad', { status: 400, headers: cors(o) });
      const r = await env.SALAS.get(env.SALAS.idFromName('wgq-' + j.u)).fetch(new Request('https://x/wg/take'));
      return new Response(r.body, { headers: { ...cors(o), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    }
    if (u.pathname === '/wg/get' && req.method === 'GET') {
      const t = u.searchParams.get('t') || ''; if (!/^[A-Za-z0-9]{24,64}$/.test(t)) return new Response('bad', { status: 400 });
      const r = await env.SALAS.get(env.SALAS.idFromName('wg-' + t)).fetch(new Request('https://x/wg/get'));
      return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...wgCors(o) } });
    }
    if (u.pathname === '/gauth/start' && req.method === 'GET') {
      const q = u.searchParams; const uid = q.get('u') || '', ds = q.get('ds') || '';
      if (!PS) return page('Actualiza la app Cieloroto (ciérrala y vuelve a abrirla) e inténtalo de nuevo.');
      // solo se vincula el aparato de la persona que ya entró en la app; al volver de Google se comprueba que la cuenta sea la suya
      if (uid !== WHO || !/^[a-z0-9-]{1,40}$/.test(uid) || !/^[A-Za-z0-9]{24,80}$/.test(ds)) return page('Enlace no válido. Vuelve a la app e inténtalo de nuevo.');
      if (!env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_CLIENT_ID) return page('Falta configurar el servicio (GOOGLE_CLIENT_SECRET).');
      const st = b64u(crypto.getRandomValues(new Uint8Array(24)));
      const keep = q.get('keep') === '1';
      await cuentas(env).fetch(new Request('https://x/cu/pend', { method: 'POST', body: JSON.stringify({ st, u: uid, ds, n: clip(q.get('n'), 60), keep }) }));
      const g = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: cbUrl(req), response_type: 'code', access_type: 'offline', prompt: 'consent', scope: keep ? GSCOPE_KEEP : GSCOPE, state: st });
      if (keep) g.set('include_granted_scopes', 'true');
      if (q.get('mail')) g.set('login_hint', q.get('mail'));
      return Response.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + g, 302);
    }
    if (u.pathname === '/gauth/cb' && req.method === 'GET') {
      const code = u.searchParams.get('code'), st = u.searchParams.get('state') || '';
      if (!code) return page('No se conectó (' + esc_(u.searchParams.get('error') || 'sin permiso') + '). Vuelve a la app e inténtalo de nuevo.');
      const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: cbUrl(req), grant_type: 'authorization_code' }) });
      const t = await r.json().catch(() => ({}));
      if (!t.access_token) return page('Google no aceptó la conexión (' + esc_(t.error || r.status) + '). Vuelve a la app e inténtalo de nuevo.');
      if (!String(t.scope || '').includes('gmail.readonly')) return page('Falta marcar la casilla de Gmail. Vuelve a la app y actívalo otra vez marcando esa casilla.');
      let email = ''; try { email = JSON.parse(new TextDecoder().decode(unb64u(t.id_token.split('.')[1]))).email || ''; } catch (e) {}
      const o = await (await cuentas(env).fetch(new Request('https://x/cu/cb', { method: 'POST', body: JSON.stringify({ st, rt: t.refresh_token || '', email }) }))).json();
      if (o.error) return page(esc_(o.error));
      if (o.keep) return page(`<b>Listo: tu sesión de Google queda iniciada</b><br>${esc_(o.email)}<br><br>La app ya no te volverá a pedir que entres a Google, Gmail o el calendario en este aparato.<br>Cierra esta ventana y vuelve a la app Cieloroto.`, true);
      return page(`<b>Listo: revisión automática activada</b><br>${esc_(o.email)}<br><br>Cada hora, de lunes a viernes de 7 a 17, se revisa tu correo y te avisa si hay tareas.<br>Cierra esta ventana y vuelve a la app Cieloroto.`, true);
    }
    if (u.pathname === '/ia/enlace') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !team) return new Response('no', { status: 403, headers: cors(o) });
      const j = await req.json().catch(() => ({})); let t; try { t = new URL(String(j.url || '')); } catch (e) { return new Response('url', { status: 400, headers: cors(o) }); }
      if (t.protocol !== 'https:' || !/^(www\.)?dropbox\.com$/.test(t.hostname)) return new Response('host', { status: 400, headers: cors(o) });
      t.searchParams.set('dl', '1');
      const r = await fetch(t.toString(), { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0' } });
      const fin = new URL(r.url); if (!/(^|\.)(dropbox\.com|dropboxusercontent\.com)$/.test(fin.hostname)) return new Response('host', { status: 400, headers: cors(o) });
      if (!r.ok) return new Response('dropbox ' + r.status, { status: 502, headers: cors(o) });
      const h = { ...cors(o), 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream', 'Access-Control-Expose-Headers': 'Content-Disposition, Content-Length' };
      if (r.headers.get('Content-Disposition')) h['Content-Disposition'] = r.headers.get('Content-Disposition'); if (r.headers.get('Content-Length')) h['Content-Length'] = r.headers.get('Content-Length');
      return new Response(r.body, { status: 200, headers: h });
    }
    if (u.pathname === '/ia/adjunto') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !PS) return new Response('no', { status: 403, headers: cors(o) });
      const r = await cuentas(env).fetch(new Request('https://x/cu/att', { method: 'POST', headers: { 'X-Who': WHO }, body: await req.text() }));
      return new Response(r.body, { status: r.status, headers: { ...cors(o), 'Content-Type': 'application/json' } });
    }
    if (u.pathname === '/ia/cuenta') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || !PS) return new Response('no', { status: 403, headers: cors(o) });
      if (!env.GOOGLE_CLIENT_SECRET) return new Response(JSON.stringify({ on: false, nocfg: true }), { headers: { ...cors(o), 'Content-Type': 'application/json' } });
      const r = await cuentas(env).fetch(new Request('https://x/cu/app', { method: 'POST', headers: { 'X-Who': WHO }, body: await req.text() }));
      return new Response(r.body, { status: r.status, headers: { ...cors(o), 'Content-Type': 'application/json' } });
    }
    // "Mantener la sesión iniciada": a fresh Google token for this person on this device (no tap, no popup)
    if (u.pathname === '/gauth/tok') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || (!PS && kk !== APP_KEY)) return new Response('no', { status: 403, headers: cors(o) });
      if (!env.GOOGLE_CLIENT_SECRET) return new Response('{"on":false}', { headers: { ...cors(o), 'Content-Type': 'application/json' } });
      const r = await cuentas(env).fetch(new Request('https://x/cu/tok', { method: 'POST', headers: { 'X-Who': WHO }, body: await req.text() }));
      return new Response(r.body, { status: r.status, headers: { ...cors(o), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    }
    // "Enviar problema a Claude" (solo el dueño): la app manda el reporte y aquí se despierta la tarea de Claude
    if (u.pathname.startsWith('/claude/')) {
      const H = { 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : 'null', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-CR-Key, Authorization', 'Access-Control-Max-Age': '86400', 'Cache-Control': 'no-store', 'Content-Type': 'application/json' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: H });
      if (!ORIGINS.includes(o) || (!PS && kk !== APP_KEY)) return new Response('{"error":"no"}', { status: 403, headers: H });
      try {
        const S = env.SALAS.get(env.SALAS.idFromName('claude-v1'));
        // testers (probadores): their own code instead of the owner's Google account
        if (u.pathname === '/claude/pr' && req.method === 'POST') { const t = await req.text(); if (t.length > 12e6) return new Response('{"error":"big"}', { status: 413, headers: H }); return new Response(JSON.stringify(await prSend(S, t, env)), { headers: H }); }
        if (u.pathname === '/claude/mine') { const r = await S.fetch(new Request('https://x/cl/mine?c=' + encodeURIComponent(u.searchParams.get('c') || ''))); return new Response(r.body, { status: r.status, headers: H }); }
        if (!(await usoOwner(req.headers.get('Authorization') || '', env))) return new Response('{"error":"owner"}', { status: 403, headers: H });
        const body = req.method === 'POST' ? await req.text() : '';
        if (body.length > 12e6) return new Response('{"error":"big"}', { status: 413, headers: H });
        if (u.pathname === '/claude/st') return new Response((await S.fetch(new Request('https://x/cl/st'))).body, { headers: H });
        if (u.pathname === '/claude/cfg' && req.method === 'POST') { const r = await S.fetch(new Request('https://x/cl/cfg', { method: 'POST', body })); return new Response(r.body, { status: r.status, headers: H }); }
        if (u.pathname === '/claude/send' && req.method === 'POST') return new Response(JSON.stringify(await clSend(S, body, env)), { headers: H });
        if (u.pathname === '/claude/tst' && req.method === 'POST') { const r = await S.fetch(new Request('https://x/cl/tst', { method: 'POST', body })); return new Response(r.body, { status: r.status, headers: H }); }
        if (u.pathname === '/claude/reg') { await prSync(S, env).catch(() => {}); return new Response((await S.fetch(new Request('https://x/cl/reg'))).body, { headers: H }); }
        if (u.pathname === '/claude/cfgp' && req.method === 'POST') { const r = await S.fetch(new Request('https://x/cl/cfgp', { method: 'POST', body })); return new Response(r.body, { status: r.status, headers: H }); }
        if (u.pathname === '/claude/lote' && req.method === 'POST') return new Response(JSON.stringify(await prBatch(S, env, true)), { headers: H });
        if (u.pathname === '/claude/flush' && req.method === 'POST') return new Response(JSON.stringify(await clFlush(S)), { headers: H });
        if (u.pathname === '/claude/drop' && req.method === 'POST') { const r = await S.fetch(new Request('https://x/cl/drop', { method: 'POST', body })); return new Response(r.body, { status: r.status, headers: H }); }
        return new Response('{"error":"404"}', { status: 404, headers: H });
      } catch (e) { return new Response(JSON.stringify({ error: String(e && e.stack || e).slice(0, 500) }), { status: 500, headers: H }); }
    }
    // Uso de la app por persona: cada app manda sus totales; solo la cuenta de Google del dueño los puede leer
    if (u.pathname === '/uso/put' || u.pathname === '/uso/ver') {
      const H = { 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : 'null', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-CR-Key, Authorization', 'Access-Control-Max-Age': '86400', 'Cache-Control': 'no-store' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: H });
      if (!ORIGINS.includes(o) || !team) return new Response('no', { status: 403, headers: H });
      try {
        const S = env.SALAS.get(env.SALAS.idFromName('uso-v1'));
        if (u.pathname === '/uso/put') {
          if (req.method !== 'POST') return new Response('no', { status: 405, headers: H });
          let t = await req.text(); if (t.length > 200000) return new Response('big', { status: 413, headers: H });
          if (PS) try { t = JSON.stringify({ ...JSON.parse(t), u: WHO }); } catch (e) {}
          const r = await S.fetch(new Request('https://x/uso/put', { method: 'POST', body: t }));
          return new Response(r.body, { status: r.status, headers: { ...H, 'Content-Type': 'application/json' } });
        }
        if (!(await usoOwner(req.headers.get('Authorization') || '', env))) return new Response('no', { status: 403, headers: H });
        const r = await S.fetch(new Request('https://x/uso/ver' + u.search));
        return new Response(r.body, { status: r.status, headers: { ...H, 'Content-Type': 'application/json' } });
      } catch (e) { return new Response(JSON.stringify({ error: String(e && e.stack || e).slice(0, 500) }), { status: 500, headers: { ...H, 'Content-Type': 'application/json' } }); }
    }
    // Revisión con externos: un enlace con una clave secreta abre una sola revisión, sin cuenta (solo nombre)
    const xm = u.pathname.match(/^\/ext\/([A-Za-z0-9]{24,64})\/(s|put|init|off|a)(?:\/([A-Za-z0-9_.-]{1,100}))?$/);
    if (xm) {
      const xh = { 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-CR-Key', 'Access-Control-Max-Age': '86400' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: xh });
      const getA = req.method === 'GET' && xm[2] === 'a';
      if (!getA && !ORIGINS.includes(o)) return new Response('no', { status: 403, headers: xh });
      const tm = !!PS;
      if ((xm[2] === 'init' || xm[2] === 'off') && !tm) return new Response('no', { status: 403, headers: xh });
      const r = await env.SALAS.get(env.SALAS.idFromName('ext-' + xm[1])).fetch(new Request('https://x/ext/' + xm[2] + (xm[3] ? '/' + xm[3] : '') + u.search, {
        method: req.method, headers: { 'X-Team': tm ? '1' : '0', 'X-Who': WHO }, body: req.method === 'GET' ? null : req.body }));
      const h = { ...xh }; for (const k of ['Content-Type', 'Content-Length', 'Cache-Control']) if (r.headers.get(k)) h[k] = r.headers.get(k);
      return new Response(r.body, { status: r.status, headers: h });
    }
    const m = u.pathname.match(/^\/sala\/([A-Za-z0-9_-]{1,80})$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
      if (!ORIGINS.includes(o) || !team) return new Response('no', { status: 403 });
      if (PS && m[1].startsWith('dibu-') && m[1] !== 'dibu-' + WHO) return new Response('no', { status: 403 }); // la sala de los aparatos de una persona es solo suya
      if (PS) { const v = new URL(req.url); v.searchParams.set('u', WHO); v.searchParams.delete('k'); return env.SALAS.get(env.SALAS.idFromName(m[1])).fetch(new Request(v, req)); }
      return env.SALAS.get(env.SALAS.idFromName(m[1])).fetch(req);
    }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
    if (req.method === 'GET') return new Response('Cieloroto avisos: OK' + (env.VAPID_PRIVATE_JWK ? '' : ' (falta el Secret VAPID_PRIVATE_JWK)'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (req.method !== 'POST' || !ORIGINS.includes(o) || !team) return new Response('no', { status: 403, headers: cors(o) });
    if (!env.VAPID_PRIVATE_JWK) return new Response('falta VAPID_PRIVATE_JWK', { status: 500, headers: cors(o) });
    let j; try { j = await req.json(); } catch (e) { return new Response('bad json', { status: 400, headers: cors(o) }); }
    const subs = (j.subs || []).filter(s => s && /^https:\/\//.test(s.endpoint) && s.keys && s.keys.p256dh && s.keys.auth).slice(0, 20);
    const payload = JSON.stringify({ title: String(j.title || 'Cieloroto').slice(0, 120), body: String(j.body || '').slice(0, 400), tag: String(j.tag || '').slice(0, 80), url: String(j.url || '#tareas').slice(0, 200), k: String(j.k || '').replace(/[^a-z]/g, '').slice(0, 20) });
    const out = await Promise.all(subs.map(s => sendOne(s, payload).catch(() => 0)));
    // 404/410 = that device unsubscribed; the app removes it
    return new Response(JSON.stringify({ ok: true, status: out, gone: subs.filter((s, i) => out[i] === 404 || out[i] === 410).map(s => s.endpoint) }), { headers: { ...cors(o), 'Content-Type': 'application/json' } });
  }
};

// ---------- Correos → tareas (Gemini) ----------
// Google retires models often: ask which ones this key can use and prefer the newest Flash (not Pro: free tier is small)
let MODELS = null, MODELS_AT = 0;
async function geminiModels(env) {
  if (!env.UKEY && MODELS && Date.now() - MODELS_AT < 6 * 3600e3) return MODELS;
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': env.GEMINI_KEY } });
    const j = await r.json();
    const ok = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => String(m.name).replace(/^models\//, ''))
      .filter(n => /^gemini-[\d.]+-flash/.test(n) && !/image|tts|audio|live|thinking|exp|embedding|8b/.test(n));
    const ver = n => parseFloat((n.match(/^gemini-([\d.]+)/) || [])[1] || 0);
    const score = n => ver(n) * 100 - (/lite/.test(n) ? 30 : 0) - (/preview/.test(n) ? 5 : 0) - (/-\d{3,}$|-\d{2}-\d{4}$/.test(n) ? 1 : 0);
    ok.sort((a, b) => score(b) - score(a));
    if (ok.length) { if (!env.UKEY) { MODELS = ok; MODELS_AT = Date.now(); } return ok; }
  } catch (e) {}
  return ['gemini-flash-latest', 'gemini-flash-lite-latest'];
}
async function iaCorreos(j, env) {
  const team = (j.team || []).slice(0, 12).map(t => ({ id: clip(t.id, 40), name: clip(t.name, 60) }));
  const mails = (j.mails || []).slice(0, 8).map(m => ({ id: clip(m.id, 40), from: clip(m.from, 160), to: clip(m.to, 400), cc: clip(m.cc, 400), date: clip(m.date, 60), subject: clip(m.subject, 200), body: clip(m.body, 1800) }));
  if (!mails.length) return { items: [] };
  const ids = team.map(t => t.id);
  const prompt = `Eres el asistente de Cieloroto, un estudio de arquitectura en Costa Rica. Hoy es ${clip(j.today, 20)}.
El equipo: ${team.map(t => `${t.name} (id: ${t.id})`).join(', ')}. Quien lee estos correos es ${clip(j.me, 60)}.
Proyectos del estudio: ${(j.projects || []).slice(0, 40).map(p => clip(p, 60)).join('; ') || '—'}.${j.manual ? '\nIMPORTANTE: la persona eligió estos correos a mano porque SÍ tienen una tarea. Marca accion=true en todos y escribe la mejor tarea posible.' + (j.hint ? ' Indicación de la persona: ' + clip(j.hint, 300) : '') : ''}
Para cada correo decide si alguien del estudio tiene que hacer algo: responder una pregunta o solicitud, dar una opinión, revisar o aprobar un submittal, plano o cotización, enviar información o documentos, pagar o facturar, coordinar una visita o reunión, corregir algo, o cumplir un plazo. Una persona escribiendo directamente al estudio casi siempre espera respuesta: en caso de duda, márcalo como tarea (accion=true).
No son tareas solo: boletines, publicidad, notificaciones automáticas de sistemas, confirmaciones sin pregunta, o un simple "gracias" o "recibido".
Si es tarea: escribe un título corto en español que empiece con un verbo (máx. 80 caracteres); elige "para" con el id de la persona a quien le toca si el correo la nombra o es claramente de su área, o "" si no está claro; pon "fecha" (AAAA-MM-DD) solo si el correo menciona un plazo; "proyecto" con el nombre exacto de la lista si se reconoce, o ""; y "motivo" con una frase breve de por qué.
Correos (JSON):
${JSON.stringify(mails)}`;
  const schema = { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
    id: { type: 'STRING' }, accion: { type: 'BOOLEAN' }, tarea: { type: 'STRING' }, para: { type: 'STRING', description: 'id de la persona del equipo, o vacío' },
    fecha: { type: 'STRING' }, proyecto: { type: 'STRING' }, motivo: { type: 'STRING' } }, required: ['id', 'accion', 'tarea', 'para', 'fecha', 'proyecto', 'motivo'] } } }, required: ['items'] };
  const call = model => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.2, thinkingConfig: /^gemini-[3-9]/.test(model) ? { thinkingLevel: 'low' } : /^gemini-2\.5/.test(model) ? { thinkingBudget: 0 } : undefined } }) });
  const L = env.GEMINI_MODEL ? [env.GEMINI_MODEL] : await geminiModels(env);
  let r = null;
  for (const m of L.slice(0, 4)) { r = await call(m); if (r.ok || ![404, 429, 500, 502, 503, 504, 524].includes(r.status)) break; if (r.status === 404 && !env.UKEY) MODELS = null; }
  if (!r) return { error: 'nomodel' };
  if (!r.ok) return { error: 'gemini ' + r.status, detail: clip(await r.text().catch(() => ''), 300) };
  const g = await r.json();
  let out; try { out = JSON.parse(((((g.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('')); } catch (e) { return { error: 'parse' }; }
  const ok = new Set(mails.map(m => m.id));
  return { items: (out.items || []).filter(x => x && ok.has(x.id)).map(x => ({ id: x.id, accion: !!x.accion, tarea: clip(x.tarea, 120), para: ids.includes(String(x.para || '').toLowerCase().trim()) ? String(x.para).toLowerCase().trim() : '', fecha: /^\d{4}-\d{2}-\d{2}$/.test(x.fecha || '') ? x.fecha : '', proyecto: clip(x.proyecto, 80), motivo: clip(x.motivo, 200) })) };
}

// ---------- Mail "Para ti" (Gemini) ----------
async function iaPrioridad(j, env) {
  const mails = (j.mails || []).slice(0, 10).map(m => ({ id: clip(m.id, 40), from: clip(m.from, 160), to: clip(m.to, 400), cc: clip(m.cc, 400), date: clip(m.date, 60), subject: clip(m.subject, 200), body: clip(m.body, 1600) }));
  if (!mails.length) return { items: [] };
  const prompt = `Eres el asistente de correo de ${clip(j.me, 60)} (${clip(j.mail, 120)}) en Cieloroto, un estudio de arquitectura en Costa Rica. Hoy es ${clip(j.today, 20)}.
Equipo: ${(j.team || []).slice(0, 15).map(t => clip(t, 60)).join(', ') || '—'}. Proyectos: ${(j.projects || []).slice(0, 40).map(p => clip(p, 60)).join('; ') || '—'}.
Para cada correo decide qué tan prioritario es PARA ESA PERSONA:
- "alta": alguien (cliente, consultor, contratista, proveedor o el equipo) le pide o espera algo: responder, decidir, aprobar o revisar planos/submittals/cotizaciones, pagar, enviar documentos, coordinar visita o reunión, o hay un plazo cercano o un problema en obra.
- "media": trabajo relevante para leer pronto pero sin acción clara ni plazo.
- "baja": informativo, copia sin pedido, agradecimientos, notificaciones automáticas, boletines o publicidad.
"fecha": si el correo menciona un plazo, entrega, reunión o fecha para resolverlo, ponla como AAAA-MM-DD (calcula fechas relativas como "el viernes" a partir de hoy y de la fecha del correo); si no, "".
"accion": qué tiene que hacer, frase corta en español que empiece con verbo (máx. 70 caracteres), o "" si nada.
"motivo": por qué esa prioridad, máx. 90 caracteres.
Correos (JSON):
${JSON.stringify(mails)}`;
  const schema = { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
    id: { type: 'STRING' }, prio: { type: 'STRING', enum: ['alta', 'media', 'baja'] }, fecha: { type: 'STRING' }, accion: { type: 'STRING' }, motivo: { type: 'STRING' } }, required: ['id', 'prio', 'fecha', 'accion', 'motivo'] } } }, required: ['items'] };
  const call = model => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.1, thinkingConfig: /^gemini-[3-9]/.test(model) ? { thinkingLevel: 'low' } : /^gemini-2\.5/.test(model) ? { thinkingBudget: 0 } : undefined } }) });
  const L = env.GEMINI_MODEL ? [env.GEMINI_MODEL] : await geminiModels(env);
  let r = null;
  for (const m of L.slice(0, 4)) { r = await call(m); if (r.ok || ![404, 429, 500, 502, 503, 504, 524].includes(r.status)) break; if (r.status === 404 && !env.UKEY) MODELS = null; }
  if (!r) return { error: 'nomodel' };
  if (!r.ok) return { error: 'gemini ' + r.status, detail: clip(await r.text().catch(() => ''), 300) };
  const g = await r.json();
  let out; try { out = JSON.parse(((((g.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('')); } catch (e) { return { error: 'parse' }; }
  const ok = new Set(mails.map(m => m.id));
  return { items: (out.items || []).filter(x => x && ok.has(x.id)).map(x => ({ id: x.id, prio: ['alta', 'media', 'baja'].includes(x.prio) ? x.prio : 'media', fecha: /^\d{4}-\d{2}-\d{2}$/.test(x.fecha || '') ? x.fecha : '', accion: clip(x.accion, 90), motivo: clip(x.motivo, 120) })) };
}

// ---------- Respuesta desde una tarea de Gotero ----------
// step "preguntas": what the email asks + 1-5 short questions (with likely answers) the person must answer before replying
// step "borrador": the reply text, written with those answers, in the language of the thread
async function geminiJSON(env, prompt, schema, temp) {
  const call = model => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: temp, thinkingConfig: /^gemini-[3-9]/.test(model) ? { thinkingLevel: 'low' } : /^gemini-2\.5/.test(model) ? { thinkingBudget: 0 } : undefined } }) });
  const L = env.GEMINI_MODEL ? [env.GEMINI_MODEL] : await geminiModels(env);
  let r = null;
  for (const m of L.slice(0, 4)) { r = await call(m); if (r.ok || ![404, 429, 500, 502, 503, 504, 524].includes(r.status)) break; if (r.status === 404 && !env.UKEY) MODELS = null; }
  if (!r) return { error: 'nomodel' };
  if (!r.ok) return { error: 'gemini ' + r.status, detail: clip(await r.text().catch(() => ''), 300) };
  const g = await r.json();
  try { return { out: JSON.parse(((((g.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('')) }; } catch (e) { return { error: 'parse' }; }
}
async function iaEscritura(j, env) {
  const img = String(j.img || '');
  if (!/^[A-Za-z0-9+/=]{100,}$/.test(img)) return { error: 'noimg' };
  if (j.mode === 'material') return iaMaterial(img, j, env);
  if (j.mode === 'paredes') return iaParedes(img, j, env);
  const mate = j.mode === 'mate';
  const prompt = mate
    ? 'The image shows a handwritten arithmetic expression, usually followed by an equals sign. Transcribe ONLY the expression to the left of "=" as plain text using digits, decimal point, + - * / ^ ( ) and sqrt( ). Write × or x (multiplication) as *, ÷ or a fraction bar as / with parentheses where needed, a superscript as ^. If it is not a maths expression, return an empty string.'
    : `Transcribe the handwritten text in this image exactly as written (it is usually ${j.lang === 'en' ? 'English' : 'Spanish'}, sometimes English; architecture notes). Keep line breaks between lines and keep numbers, units and symbols. Do not add anything. If nothing is legible, return an empty string.`;
  const schema = mate ? { type: 'OBJECT', properties: { expr: { type: 'STRING' } }, required: ['expr'] } : { type: 'OBJECT', properties: { texto: { type: 'STRING' } }, required: ['texto'] };
  const call = model => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/png', data: img } }, { text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0, thinkingConfig: /^gemini-[3-9]/.test(model) ? { thinkingLevel: 'low' } : /^gemini-2\.5/.test(model) ? { thinkingBudget: 0 } : undefined } }) });
  const L = env.GEMINI_MODEL ? [env.GEMINI_MODEL] : await geminiModels(env);
  let r = null;
  for (const m of L.slice(0, 4)) { r = await call(m); if (r.ok || ![404, 429, 500, 502, 503, 504, 524].includes(r.status)) break; if (r.status === 404 && !env.UKEY) MODELS = null; }
  if (!r) return { error: 'nomodel' };
  if (!r.ok) return { error: 'gemini ' + r.status, detail: clip(await r.text().catch(() => ''), 300) };
  const g = await r.json();
  let out; try { out = JSON.parse(((((g.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('')); } catch (e) { return { error: 'parse' }; }
  return mate ? { expr: clip(out.expr, 200) } : { texto: clip(out.texto, 4000) };
}
// image models this key can use (gemini-*-image*), cheapest Flash first
let IMODELS = null, IMODELS_AT = 0;
async function geminiImageModels(env) {
  if (!env.UKEY && IMODELS && Date.now() - IMODELS_AT < 6 * 3600e3) return IMODELS;
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': env.GEMINI_KEY } });
    const j = await r.json();
    const ok = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => String(m.name).replace(/^models\//, ''))
      .filter(n => /^gemini-[\d.]+-.*image/.test(n) && !/tts|audio|live|embedding/.test(n));
    const ver = n => parseFloat((n.match(/^gemini-([\d.]+)/) || [])[1] || 0);
    const score = n => ver(n) * 100 + (/flash/.test(n) ? 20 : 0) - (/preview/.test(n) ? 5 : 0);
    ok.sort((a, b) => score(b) - score(a));
    if (ok.length) { if (!env.UKEY) { IMODELS = ok; IMODELS_AT = Date.now(); } return ok; }
  } catch (e) {}
  return ['gemini-2.5-flash-image'];
}
async function iaRender(j, env) {
  const img = String(j.img || '');
  if (!/^[A-Za-z0-9+/=]{100,}$/.test(img)) return { error: 'noimg' };
  const prompt = clip(j.prompt, 6000);
  const refs = (Array.isArray(j.refs) ? j.refs : []).slice(0, 4).map(String).filter(r => /^[A-Za-z0-9+/=]{100,}$/.test(r) && r.length < 2e6);
  const call = model => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/png', data: img } }, ...refs.map(r => ({ inline_data: { mime_type: 'image/jpeg', data: r } })), { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
  const L = env.GEMINI_IMAGE_MODEL ? [env.GEMINI_IMAGE_MODEL] : await geminiImageModels(env);
  let r = null;
  for (const m of L.slice(0, 3)) { r = await call(m); if (r.ok || ![404, 429, 500, 502, 503, 504, 524].includes(r.status)) break; if (r.status === 404 && !env.UKEY) IMODELS = null; }
  if (!r) return { error: 'nomodel' };
  if (!r.ok) return { error: 'gemini ' + r.status, detail: clip(await r.text().catch(() => ''), 300) };
  const g = await r.json();
  const parts = ((((g.candidates || [])[0] || {}).content || {}).parts || []);
  const im = parts.find(p => p.inlineData || p.inline_data);
  if (!im) return { error: 'noimage', detail: clip(parts.map(p => p.text || '').join(' '), 300) };
  const d = im.inlineData || im.inline_data;
  return { img: d.data, mime: d.mimeType || d.mime_type || 'image/png' };
}
async function iaResumen(j, env) {
  const F = JSON.stringify(j.facts || {}).slice(0, 60000), en = j.lang === 'en';
  const prompt = `Eres el asistente de ${clip(j.me, 60)}, dueño de Cieloroto, un estudio de arquitectura e interiorismo en Costa Rica. Estos son los datos de su app de los últimos 7 días y de esta semana (JSON):
${F}
Escribe su resumen del lunes, ${en ? 'in English' : 'en español'}, para leerlo en 1 minuto: 4 a 7 líneas cortas, cada una empieza con un guion. Primero lo que requiere su atención (atrasos, hitos de esta semana con entregables pendientes, decisiones que esperan, cobros viejos), después lo que se logró, y al final la reunión del equipo del miércoles a las 2 pm. Usa nombres y fechas concretas de los datos. No inventes nada que no esté en los datos, no des consejos genéricos, no hables de horas trabajadas. Solo texto plano.`;
  const r = await geminiJSON(env, prompt, { type: 'OBJECT', properties: { texto: { type: 'STRING' } }, required: ['texto'] }, 0.3);
  if (r.error) return r;
  return { texto: clip(r.out.texto, 3000) };
}
async function iaRespuesta(j, env) {
  const th = (j.thread || []).slice(-6).map(m => ({ de: clip(m.from, 200), para: clip(m.to, 400), cc: clip(m.cc, 400), fecha: clip(m.date, 40), texto: clip(m.body, 3000) }));
  const tk = { tarea: clip(j.task && j.task.title, 200), notas: clip(j.task && j.task.notes, 800) };
  const who = `${clip(j.me, 60)} (${clip(j.mail, 120)})`;
  const head = `Eres el asistente de ${who} en Cieloroto, un estudio de arquitectura e interiorismo en Costa Rica. Hoy es ${clip(j.today, 20)}.
${who} creó esta tarea a partir de un correo: ${JSON.stringify(tk)}
Hilo de correo (del más viejo al más nuevo, JSON):
${JSON.stringify(th)}
`;
  if (j.step === 'borrador') {
    const ans = (j.answers || []).slice(0, 8).map(a => ({ pregunta: clip(a.q, 200), respuesta: clip(a.a, 1200) })).filter(a => a.respuesta.trim());
    const tono = { formal: 'formal y cortés', cercano: 'cercano y cálido, pero profesional', breve: 'muy breve y directo' }[j.tone] || 'profesional, claro y amable, como escribe un arquitecto a su cliente o consultor';
    const prompt = head + `Escribe la respuesta que ${clip(j.me, 60)} va a mandar en ese hilo para cumplir la tarea.
Destinatarios principales: ${clip((j.to || []).join(', '), 300) || 'quien corresponda según el hilo'}.
Lo que ${clip(j.me, 60)} contestó a tus preguntas (es la fuente de verdad; no inventes datos, fechas, montos ni compromisos que no estén aquí o en el hilo):
${JSON.stringify(ans)}
${clip(j.extra, 1200) ? 'Además quiere decir: ' + clip(j.extra, 1200) + '\n' : ''}Tono: ${tono}.
Reglas: escribe en el mismo idioma del último correo del hilo. Saluda por el nombre de pila del destinatario principal. Ve al punto, usa párrafos cortos y viñetas solo si hay varios puntos. Si falta un dato, deja un espacio entre corchetes como [fecha] para que lo complete. No repitas el correo citado. Termina con un cierre corto ("Saludos,") y el nombre ${clip(j.me, 60)}. Solo texto plano, sin asunto.`;
    const r = await geminiJSON(env, prompt, { type: 'OBJECT', properties: { cuerpo: { type: 'STRING' } }, required: ['cuerpo'] }, 0.4);
    if (r.error) return r;
    return { cuerpo: clip(r.out.cuerpo, 6000) };
  }
  const prompt = head + `Antes de redactar la respuesta, ${clip(j.me, 60)} tiene que decirte lo que tú no puedes saber.
1. "resumen": en una frase (máx. 160 caracteres), qué le piden o qué hay que aclarar en ese correo.
2. "para": correos (direcciones exactas que aparecen en el hilo) de a quién va dirigida la respuesta; si la tarea nombra a alguien (por ejemplo "aclarar a Noelia"), esa persona. Nunca ${clip(j.mail, 120)}.
3. "preguntas": de 1 a 5 preguntas cortas, en español, solo las necesarias para poder escribir la respuesta completa: decisiones, datos, fechas, montos, aprobaciones, documentos a adjuntar. No preguntes lo que ya dice el hilo ni cosas de estilo. Para cada una da "opciones": 0 a 4 respuestas probables muy cortas (máx. 40 caracteres), como "Sí, aprobado" o "La próxima semana".`;
  const schema = { type: 'OBJECT', properties: { resumen: { type: 'STRING' }, para: { type: 'ARRAY', items: { type: 'STRING' } },
    preguntas: { type: 'ARRAY', items: { type: 'OBJECT', properties: { q: { type: 'STRING' }, opciones: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['q', 'opciones'] } } }, required: ['resumen', 'para', 'preguntas'] };
  const r = await geminiJSON(env, prompt, schema, 0.2);
  if (r.error) return r;
  const o = r.out || {};
  return { resumen: clip(o.resumen, 240), para: (o.para || []).filter(x => /^[^@\s]+@[^@\s]+$/.test(x || '')).slice(0, 6).map(x => clip(x, 120)),
    preguntas: (o.preguntas || []).slice(0, 5).map(p => ({ q: clip(p.q, 200), opciones: (p.opciones || []).slice(0, 4).map(x => clip(x, 60)) })).filter(p => p.q) };
}

// ---------- Revisión automática de Gmail (con la app cerrada) ----------
// Cada persona conecta su Gmail una vez (solo lectura). El permiso permanente (refresh token) se guarda
// cifrado en el Durable Object "cuentas". Cada hora, lunes a viernes de 7 a 17 (Costa Rica), el servicio
// lee lo nuevo, Gemini propone tareas y se avisa al celular de esa persona. Las tareas las asigna cada uno en Gotero.
const GSCOPE = 'openid email https://www.googleapis.com/auth/gmail.readonly';
// "Mantener la sesión iniciada": everything the app asks Google for, once; the service keeps the refresh token and hands the app fresh tokens
const GSCOPE_KEEP = GSCOPE + ' https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.compose https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/contacts.readonly https://www.googleapis.com/auth/contacts.other.readonly';
const cbUrl = req => new URL(req.url).origin + '/gauth/cb';
const page = (t, ok) => new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cieloroto</title><body style="font:17px/1.5 system-ui,sans-serif;background:#0D1F1C;color:#F2EFE9;display:grid;place-items:center;min-height:90vh;margin:0;text-align:center;padding:20px"><div>${ok ? '<div style="font-size:54px">✓</div>' : ''}${t}</div></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
const esc_ = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function sha(s) { return b64u(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
async function rtKey(env) { return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode('cr-rt|' + env.GOOGLE_CLIENT_SECRET)), 'AES-GCM', false, ['encrypt', 'decrypt']); }
async function seal(env, s) { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64u(iv) + '.' + b64u(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await rtKey(env), enc.encode(s))); }
async function unseal(env, s) { const [a, b] = String(s).split('.'); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(a) }, await rtKey(env), unb64u(b))); }
const cuentas = env => env.SALAS.get(env.SALAS.idFromName('cuentas-gmail'));
const crNow = () => { const d = new Date(Date.now() - 6 * 3600e3); return { day: d.getUTCDay(), h: d.getUTCHours(), date: d.toISOString().slice(0, 10) }; };

// widget "+": the doc the app itself would write (same fields as tkNew / calSaveForm)
function wgDoc(it, m) {
  const title = clip(it.title, 300).trim(), day = /^\d{4}-\d{2}-\d{2}$/.test(it.day || '') ? it.day : '', time = /^\d{2}:\d{2}$/.test(it.time || '') ? it.time : '';
  if (!title) return null; const now = Date.now(), id = now.toString(36) + Math.random().toString(36).slice(2, 8) + 'w', u = m.u;
  if (it.k === 'event') {
    if (!day) return null; let etime = ''; if (time) { const x = Math.min(1439, +time.slice(0, 2) * 60 + +time.slice(3) + 60); etime = String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); }
    return { p: 'events/' + id, at: now, by: u, d: { title, day, end: '', allDay: !time, time, etime, rep: '', rem: '', who: [u], guests: [], project: '', loc: '', notes: clip(it.notes, 2000), color: m.cal0 || '#8F4F3B', by: u, at: now, up: now, seq: 0, src: 'widget' } };
  }
  const to = /^[a-z0-9._-]{1,40}$/i.test(it.to || '') ? it.to : u;
  return { p: 'tasks/' + id, at: now, by: u, d: { title, notes: clip(it.notes, 2000), to, by: u, at: now, up: now, due: day, time, prio: '', project: '', done: false, subs: [], cm: [], ...(to !== u ? { toBy: u, toAt: now } : {}), src: 'widget' } };
}
async function gAccess(env, rec) {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: await unseal(env, rec.rt), grant_type: 'refresh_token' }) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw Object.assign(new Error(j.error || 'token'), { gone: j.error === 'invalid_grant' });
  return j.access_token;
}
// links to plans inside the email text (Dropbox, Drive, WeTransfer)
const LINK_RE = /https?:\/\/(?:www\.)?(?:dropbox\.com\/(?:s|sh|scl\/fi|scl\/fo)\/|drive\.google\.com\/(?:file\/d|drive\/(?:u\/\d+\/)?folders|open\?id)|docs\.google\.com\/[a-z]+\/d\/|we\.tl\/|wetransfer\.com\/downloads\/)[^\s<>"')\]]+/gi;
function mailLinks(p) {
  const dec = d => { try { return new TextDecoder().decode(unb64u(String(d || ''))); } catch (e) { return ''; } };
  let all = ''; const walk = pt => { if (!pt) return; if (/^text\/(plain|html)$/.test(pt.mimeType || '') && pt.body && pt.body.data) all += '\n' + dec(pt.body.data).replace(/&amp;/g, '&'); (pt.parts || []).forEach(walk); }; walk(p);
  const seen = new Set(), out = [];
  for (const m of all.match(LINK_RE) || []) { const url = m.replace(/[.,;]+$/, ''); const key = url.replace(/[?#].*$/, ''); if (seen.has(key)) continue; seen.add(key);
    const kind = /dropbox/.test(url) ? 'dbx' : /we\.tl|wetransfer/.test(url) ? 'wt' : 'g'; const folder = /\/scl\/fo\/|\/sh\/|folders/.test(url);
    let name = ''; try { name = decodeURIComponent((url.match(/\/(?:s|scl\/fi\/[^/]+)\/([^/?#]+\.[a-z0-9]{2,4})(?:[?#]|$)/i) || [])[1] || ''); } catch (e) {}
    out.push({ url: url.slice(0, 600), kind, folder, name: clip(name, 160) }); if (out.length >= 6) break; }
  return out;
}
function mailText(p, lim) {
  const dec = d => { try { return new TextDecoder().decode(unb64u(String(d || ''))); } catch (e) { return ''; } };
  let txt = '', html = '';
  const walk = pt => { if (!pt) return; if (pt.mimeType === 'text/plain' && pt.body && pt.body.data && !txt) txt = dec(pt.body.data); else if (pt.mimeType === 'text/html' && pt.body && pt.body.data && !html) html = dec(pt.body.data); (pt.parts || []).forEach(walk); };
  walk(p);
  if (!txt && html) txt = html.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<br\s*\/?>|<\/p>|<\/div>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  return txt.split(/\n(?:El .{5,120} escribió:|On .{5,120} wrote:|-----Original Message|De: .{3,200}\nEnviado)/)[0].replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, lim || 1800);
}
const ATT_MIN = 500 * 1024;
function mailAtts(p) { const out = []; const walk = pt => { if (!pt) return; if (pt.filename && pt.body && pt.body.attachmentId) { const inl = (pt.headers || []).some(h => /^content-id$/i.test(h.name) || (/^content-disposition$/i.test(h.name) && /^\s*inline/i.test(h.value))); const pdf = /\.pdf$/i.test(pt.filename), img = /\.(png|jpe?g)$/i.test(pt.filename); const sz = pt.body.size || 0;
    if (pdf || (img && !inl && sz >= ATT_MIN)) out.push({ aid: pt.body.attachmentId, name: clip(pt.filename, 160), mime: pt.mimeType || '', size: sz }); } (pt.parts || []).forEach(walk); }; walk(p); return out.slice(0, 12); }
const hdrOf = (m, n) => (((m.payload || {}).headers || []).find(h => h.name.toLowerCase() === n.toLowerCase()) || {}).value || '';
const fmtCR = ms => { const d = new Date(ms - 6 * 3600e3); const M = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']; let h = d.getUTCHours(); const ap = h < 12 ? 'a. m.' : 'p. m.'; h = h % 12 || 12; return `${d.getUTCDate()} ${M[d.getUTCMonth()]}, ${h}:${String(d.getUTCMinutes()).padStart(2, '0')} ${ap}`; };

// one person's check: new inbox mail since the last check → Gemini → suggestions + push
async function scanUser(env, rec, force) {
  const at = await gAccess(env, rec);
  const gm = async p => { const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/' + p, { headers: { Authorization: 'Bearer ' + at } }); if (!r.ok) throw new Error('gmail ' + r.status); return r.json(); };
  const since = force ? 'newer_than:14d' : rec.last ? 'after:' + Math.floor(rec.last / 1000 - 600) : 'newer_than:2d';
  const list = await gm('messages?' + new URLSearchParams({ q: since + ' in:inbox -category:promotions -category:social', maxResults: force ? '40' : '30' }));
  const seen = new Set(rec.seen || []), have = new Set((rec.sug || []).map(s => s.tid)), done = new Set(rec.done || []);
  const ids = (list.messages || []).filter(m => (force || !seen.has(m.id)) && !have.has(m.threadId) && !done.has(m.threadId)).slice(0, 40);
  const mails = [];
  for (const mm of ids) {
    try { const m = await gm(`messages/${mm.id}?format=full`); const ts = +m.internalDate || 0;
      mails.push({ id: m.id, tid: m.threadId, from: hdrOf(m, 'From'), to: hdrOf(m, 'To'), cc: hdrOf(m, 'Cc'), subject: hdrOf(m, 'Subject') || '(sin asunto)', ts, date: ts ? fmtCR(ts) : '', snippet: String(m.snippet || '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').slice(0, 180), body: mailText(m.payload), atts: mailAtts(m.payload), links: mailLinks(m.payload) });
    } catch (e) {}
  }
  const add = [];
  for (let i = 0; i < mails.length; i += 6) {
    const part = mails.slice(i, i + 6);
    const out = await iaCorreos({ me: rec.name, today: crNow().date, team: rec.team || [], projects: rec.projects || [], mails: part }, env);
    if (out.error) { rec.err = 'Gemini: ' + out.error; break; }
    for (const x of out.items || []) { const m = part.find(y => y.id === x.id); if (m && x.accion && !have.has(m.tid)) { have.add(m.tid);
      add.push({ id: m.id, tid: m.tid, from: m.from.replace(/<.*>/, '').replace(/"/g, '').trim(), subject: m.subject, date: m.date, ts: m.ts, snippet: m.snippet, url: `https://mail.google.com/mail/u/0/#all/${m.tid}`, tarea: x.tarea || m.subject, para: x.para || '', fecha: x.fecha || '', proyecto: x.proyecto || '', motivo: x.motivo || '', atts: m.atts || [], links: m.links || [] }); } }
    part.forEach(m => seen.add(m.id));
    if (i === 0) rec.err = '';
  }
  if (!mails.length) rec.err = '';
  rec.seen = [...seen].slice(-600); rec.sug = [...(rec.sug || []), ...add].slice(-80); rec.last = Date.now(); rec.stat = { at: Date.now(), n: (list.messages || []).length, a: mails.length, t: add.length };
  if (add.length && (rec.subs || []).length && env.VAPID_PRIVATE_JWK) {
    ENV = env;
    const payload = JSON.stringify({ title: `📧 ${add.length} ${add.length === 1 ? 'correo con tarea' : 'correos con tareas'} por asignar`, body: add.slice(0, 3).map(a => '• ' + a.tarea).join('\n').slice(0, 380), tag: 'correos', url: '#tareas' });
    const st = await Promise.all(rec.subs.map(s => sendOne(s, payload).catch(() => 0)));
    rec.subs = rec.subs.filter((s, i) => st[i] !== 404 && st[i] !== 410);
  }
  return add.length;
}

// inside the "cuentas" Durable Object
async function cuentasFetch(obj, u, req) {
  const S = obj.ctx.storage, env = obj.env;
  const users = async () => [...(await S.list({ prefix: 'u:' })).values()];
  if (u.pathname === '/cu/pend') { const j = await req.json(); await S.put('p:' + j.st, { ...j, at: Date.now() }); return new Response('ok'); }
  if (u.pathname === '/cu/cb') {
    const j = await req.json(); const p = await S.get('p:' + j.st); if (!p || Date.now() - p.at > 15 * 60000) return Response.json({ error: 'caducó' });
    await S.delete('p:' + j.st);
    if (uOf(j.email) !== p.u) return Response.json({ error: 'Esa cuenta de Google no es la tuya en la app Cieloroto. Vuelve a la app e inténtalo con tu cuenta del estudio.' });
    const k = 'u:' + p.u; const rec = (await S.get(k)) || { u: p.u, ds: [] };
    if (p.keep) { if (!j.rt) return Response.json({ error: 'Google no dio permiso permanente. Inténtalo otra vez.' }); rec.krt = await seal(env, j.rt); rec.kemail = j.email || rec.kemail; }
    else if (j.rt) rec.rt = await seal(env, j.rt); else if (!rec.rt) return Response.json({ error: 'Google no dio permiso permanente. Inténtalo otra vez.' });
    rec.email = j.email || rec.email; rec.name = p.n || rec.name; const h = await sha(p.ds); if (!rec.ds.includes(h)) rec.ds = [...rec.ds, h].slice(-8); if (!(rec.dv || []).includes(h)) rec.dv = [...(rec.dv || []), h].slice(-12);
    if (!p.keep) rec.err = ''; await S.put(k, rec); return Response.json({ ok: true, email: p.keep ? rec.kemail : rec.email, keep: !!p.keep });
  }
  if (u.pathname === '/cu/app') {
    const j = await req.json(); if (j.u !== req.headers.get('X-Who')) return Response.json({ on: false }); const k = 'u:' + j.u; const rec = await S.get(k);
    if (!rec || !rec.rt || !rec.ds.includes(await sha(j.ds || ''))) return Response.json({ on: false });
    if (j.team) rec.team = j.team.slice(0, 12).map(t => ({ id: clip(t.id, 40), name: clip(t.name, 60) }));
    if (j.projects) rec.projects = j.projects.slice(0, 40).map(p => clip(p, 60));
    if (j.me) rec.name = clip(j.me, 60);
    if (j.sub && j.sub.endpoint && /^https:\/\//.test(j.sub.endpoint)) rec.subs = [...(rec.subs || []).filter(s => s.endpoint !== j.sub.endpoint), j.sub].slice(-6);
    if (j.del && j.del.length) { const d = new Set(j.del); const gone = (rec.sug || []).filter(s => d.has(s.id)).map(s => s.tid); rec.sug = (rec.sug || []).filter(s => !d.has(s.id)); rec.done = [...(rec.done || []), ...gone].slice(-600); rec.shared = [...(rec.shared || []), ...j.del].slice(-600); }
    if (j.done && j.done.length) rec.done = [...new Set([...(rec.done || []), ...j.done])].slice(-600);
    let err = '';
    if (j.scan) { try { await scanUser(env, rec, true); } catch (e) { rec.err = e.gone ? 'reconectar' : String(e.message || e); err = rec.err; } }
    if (j.off) { try { await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(await unseal(env, rec.rt)), { method: 'POST' }); } catch (e) {} await S.delete(k); return Response.json({ on: false }); }
    await S.put(k, rec);
    return Response.json({ on: true, email: rec.email, last: rec.last || 0, err: rec.err || err, stat: rec.stat || null, items: rec.sug || [] });
  }
  if (u.pathname === '/cu/tok') {
    const j = await req.json(); const k = 'u:' + j.u; const rec = await S.get(k);
    const h = await sha(j.ds || ''); if (!rec || !rec.krt || !rec.ds.includes(h) || (rec.kemail && uOf(rec.kemail) !== rec.u)) return Response.json({ on: false });
    // dv = aparatos comprobados. Uno vinculado antes de esa comprobación tiene que mostrar una vez el pase de esa misma persona
    if (!(rec.dv || []).includes(h)) { if (j.off) { rec.ds = rec.ds.filter(x => x !== h); await S.put(k, rec); return Response.json({ on: false }); } if (req.headers.get('X-Who') !== rec.u) return Response.json({ on: true, pase: true }); rec.dv = [...(rec.dv || []), h].slice(-12); await S.put(k, rec); }
    if (j.off) { try { await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(await unseal(env, rec.krt)), { method: 'POST' }); } catch (e) {} delete rec.krt; await S.put(k, rec); return Response.json({ on: false }); }
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: await unseal(env, rec.krt), grant_type: 'refresh_token' }) });
    const t = await r.json().catch(() => ({}));
    if (!t.access_token) { if (t.error === 'invalid_grant') { delete rec.krt; await S.put(k, rec); return Response.json({ on: false, gone: true }); } return Response.json({ on: true, error: t.error || 'token' }, { status: 502 }); }
    return Response.json({ on: true, t: t.access_token, ex: +t.expires_in || 3600, sc: t.scope || '', email: rec.kemail || '' });
  }
  if (u.pathname === '/cu/tokfor') { // internal only (widget "+"): token from the kept session, no device check
    const j = await req.json(); const k = 'u:' + j.u; const rec = await S.get(k); if (!rec || !rec.krt || (rec.kemail && uOf(rec.kemail) !== rec.u)) return Response.json({});
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: await unseal(env, rec.krt), grant_type: 'refresh_token' }) });
    const t = await r.json().catch(() => ({})); return Response.json(t.access_token ? { t: t.access_token } : {});
  }
  if (u.pathname === '/cu/att') {
    const j = await req.json(); if (j.u !== req.headers.get('X-Who')) return Response.json({ error: 'activar' }, { status: 403 }); const me = await S.get('u:' + j.u);
    if (!me || !me.ds.includes(await sha(j.ds || ''))) return Response.json({ error: 'activar' }, { status: 403 });
    const own = await S.get('u:' + clip(j.owner, 40)); if (!own || !own.rt) return Response.json({ error: 'dueño' }, { status: 404 });
    if (!(own.shared || []).includes(j.mid) && !(own.sug || []).some(x => x.id === j.mid)) return Response.json({ error: 'no' }, { status: 403 });
    if (j.msg) { try { const at = await gAccess(env, own); const r = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(j.mid)}?format=full`, { headers: { Authorization: 'Bearer ' + at } });
      if (!r.ok) return Response.json({ error: 'gmail ' + r.status }, { status: 502 }); const m = await r.json();
      return Response.json({ from: hdrOf(m, 'From'), to: hdrOf(m, 'To'), subject: hdrOf(m, 'Subject'), ts: +m.internalDate || 0, text: mailText(m.payload, 12000), links: mailLinks(m.payload), atts: mailAtts(m.payload) }); }
      catch (e) { return Response.json({ error: String(e.message || e) }, { status: 502 }); } }
    try { const at = await gAccess(env, own); const r = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(j.mid)}/attachments/${encodeURIComponent(j.aid)}`, { headers: { Authorization: 'Bearer ' + at } });
      if (!r.ok) return Response.json({ error: 'gmail ' + r.status }, { status: 502 }); const g = await r.json(); return Response.json({ data: g.data || '' }); }
    catch (e) { return Response.json({ error: String(e.message || e) }, { status: 502 }); }
  }
  if (u.pathname === '/cu/cron') {
    const c = crNow(); const j = await req.json().catch(() => ({}));
    if (!j.force && (c.day === 0 || c.day === 6 || c.h < 7 || c.h > 17)) return new Response('fuera de horario');
    for (const rec of await users()) {
      if (!rec.rt || rec.err === 'reconectar') continue;
      try { await scanUser(env, rec, false); } catch (e) { rec.err = e.gone ? 'reconectar' : String(e.message || e); }
      await S.put('u:' + rec.u, rec);
    }
    for (const [k, v] of await S.list({ prefix: 'p:' })) if (Date.now() - v.at > 3600e3) await S.delete(k);
    return new Response('ok');
  }
  return new Response('no', { status: 404 });
}

// ---------- Revisión con externos (una sala "ext-<clave>" por enlace) ----------
// d:<ruta> = documento actual · l:<n> = registro de cambios · a:<id>:<i> = trozos de archivo · am:<id> = datos del archivo
const EXT_DAYS = 90, EXT_CHUNK = 1600000, XK = ['rep', 'up', 'upBy', 'sh']; // XK: lo único que un externo puede cambiar en un comentario ajeno (sus respuestas)
const pad9 = n => String(n).padStart(9, '0');
const sinKeys = (o, ks) => { const c = { ...(o || {}) }; for (const k of ks) delete c[k]; return JSON.stringify(c, Object.keys(c).sort()); };
// Combinar campo por campo: copia de planos/merge.js (mantener iguales)
const SP = '\u0001';                                        // separates levels inside a path
const isO=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const keyOf=x=>!isO(x)?null:(typeof x.id==='string'||typeof x.id==='number')&&x.id!==''?'i'+x.id:x.by&&typeof x.at==='number'?'a'+String(x.at).padStart(15,'0')+'_'+x.by:null;
function keysOf(a){if(!a.length)return [];const K=[];const s=new Set();for(const x of a){const k=keyOf(x);if(k==null||s.has(k))return null;s.add(k);K.push(k)}return K}
const cj=v=>isO(v)?'{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+cj(v[k])).join(',')+'}':Array.isArray(v)?'['+v.map(x=>x===undefined?'null':cj(x)).join(',')+']':JSON.stringify(v===undefined?null:v);
/* document -> Map(path -> value). '{}' marks "this is an object", '[]' "this is a list with ids" (its value is the order) */
function flat(d){const m=new Map();
  const go=(p,v,lv)=>{
    if(isO(v)&&lv<4){m.set(p+SP+'{}',1);for(const k of Object.keys(v))if(v[k]!==undefined)go(p+SP+'k'+k,v[k],lv+1);return}
    if(Array.isArray(v)&&lv<4){const K=keysOf(v);if(K){m.set(p+SP+'[]',K);v.forEach((x,i)=>m.set(p+SP+'e'+K[i],x));return}}
    m.set(p,v)};
  if(isO(d))for(const k of Object.keys(d))if(d[k]!==undefined)go('k'+k,d[k],1);
  return m}
/* paths that are different between two documents */
function diff(a,b){const A=flat(a),B=flat(b),out=[];for(const [p,v] of B)if(!A.has(p)||(A.get(p)!==v&&cj(A.get(p))!==cj(v)))out.push(p);for(const p of A.keys())if(!B.has(p)&&!B.has(p+SP+'{}')&&!B.has(p+SP+'[]'))out.push(p);return out}
/* Map(path -> value) -> document */
function build(m){const root={n:null,ch:new Map()};
  for(const [p,v] of m){let t=root;for(const s of p.split(SP)){let c=t.ch.get(s);if(!c)t.ch.set(s,c={ch:new Map()});t=c}t.v=v;t.has=1}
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
  const i=p.lastIndexOf(SP);if(i>0){let q=p;while((q=q.slice(0,Math.max(0,q.lastIndexOf(SP)))))m.delete(q)}
  const l=p.slice(i+1);if(l!=='[]'&&l!=='{}'){for(const k of [...m.keys()])if(k.startsWith(p+SP))m.delete(k)}
  m.set(p,v)}
// lo que escribe un externo: texto solo donde va texto; en lo demás (colores, tipos, claves) nada que parezca código
const limpio = (o, k) => typeof o === 'string' ? (/^(text|t|title|name|label)$/.test(k || '') ? o : o.replace(/[<>"'`&]/g, '')) : Array.isArray(o) ? o.map(x => limpio(x, k === 'rep' ? '' : k)) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([q]) => /^[\w$.-]{1,60}$/.test(q)).map(([q, v]) => [q, limpio(v, q)])) : o;
async function extFetch(so, u, req) {
  const S = so.ctx.storage, team = req.headers.get('X-Team') === '1', who = req.headers.get('X-Who') || '';
  const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  const op = u.pathname.split('/')[2], arg = u.pathname.split('/')[3] || '';
  const keep = () => S.setAlarm(Date.now() + EXT_DAYS * 864e5);
  let meta = await S.get('meta');
  if (op === 'init') {
    const j = await req.json().catch(() => ({}));
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(j.rid || '')) return J({ error: 'bad' }, 400);
    if (meta && meta.rid !== j.rid) return J({ error: 'taken' }, 409);
    const names = {}; for (const [k, v] of Object.entries(j.names || {}).slice(0, 80)) if (/^[A-Za-z0-9_.-]{1,60}$/.test(k)) names[k] = clip(v, 60);
    meta = { rid: j.rid, by: clip(j.by, 40), at: (meta && meta.at) || Date.now(), names, rn: clip(j.rn, 160), bn: clip(j.bn, 60) };
    await S.put('meta', meta); await keep(); return J({ ok: true });
  }
  if (!meta) return J({ error: 'off' }, 410);
  if (op === 'off') { await S.deleteAlarm(); await S.deleteAll(); return J({ ok: true }); }
  if (op === 'a') {
    if (!/^[A-Za-z0-9_.-]{1,100}$/.test(arg)) return J({ error: 'bad' }, 400);
    if (req.method === 'GET') {
      const am = await S.get('am:' + arg); if (!am) return new Response('no', { status: 404 });
      let i = 0;
      const body = new ReadableStream({ async pull(c) { if (i >= am.n) { c.close(); return; } const b = await S.get('a:' + arg + ':' + i++); if (!b) { c.error(new Error('falta')); return; } c.enqueue(new Uint8Array(b)); } });
      return new Response(body, { headers: { 'Content-Type': am.type || 'application/octet-stream', 'Content-Length': String(am.size), 'Cache-Control': 'private, max-age=31536000, immutable' } });
    }
    const i = +u.searchParams.get('i') || 0, n = +u.searchParams.get('n') || 1, type = clip(u.searchParams.get('t'), 80) || 'application/octet-stream', size = +u.searchParams.get('z') || 0;
    if (!team && (n > 4 || !/^image\//.test(type) || !arg.startsWith('off-') || (await S.get('am:' + arg)))) return J({ error: 'no' }, 403);
    if (i < 0 || i >= n || n > 400) return J({ error: 'bad' }, 400);
    const b = await req.arrayBuffer(); if (b.byteLength > EXT_CHUNK + 1000) return J({ error: 'big' }, 413);
    await S.put('a:' + arg + ':' + i, b);
    if (i === n - 1) { await S.put('am:' + arg, { n, type, size: size || (i * EXT_CHUNK + b.byteLength) }); await keep(); }
    return J({ ok: true });
  }
  if (op === 's') {
    const since = Math.max(0, +u.searchParams.get('since') || 0), seq = (await S.get('seq')) || 0;
    const out = { rid: meta.rid, names: meta.names, rn: meta.rn, bn: meta.bn, seq };
    if (team) out.as = [...(await S.list({ prefix: 'am:' })).keys()].map(k => k.slice(3));
    if (!since && !u.searchParams.get('log')) { out.docs = {}; for (const [k, v] of await S.list({ prefix: 'd:' })) out.docs[k.slice(2)] = v; return J(out); }
    if (since > seq) { out.reset = true; return J(out); }
    out.ch = [...(await S.list({ prefix: 'l:', start: 'l:' + pad9(since + 1), limit: 300 })).values()];
    if (out.ch.length) out.seq = out.ch[out.ch.length - 1].s;
    return J(out);
  }
  if (op === 'put' && req.method === 'POST') {
    const t = await req.text(); if (t.length > 2e6) return J({ error: 'big' }, 413);
    let j; try { j = JSON.parse(t); } catch (e) { return J({ error: 'bad' }, 400); }
    const by = String(j.by || ''), ch = Array.isArray(j.ch) ? j.ch.slice(0, 60) : [];
    if (team ? by !== who : !/^ext-[a-z0-9-]{1,60}$/.test(by)) return J({ error: 'who' }, 403);
    let seq = (await S.get('seq')) || 0; const ok = [], at = Date.now();
    for (const c of ch) {
      const p = String(c && c.p || ''); let d = c && c.d != null && typeof c.d === 'object' ? c.d : null; if (d && !team) d = limpio(d);
      if (d && JSON.stringify(d).length > 400000) continue;
      const pf = p.match(/^data\/users\/([A-Za-z0-9_-]{1,64})\/perfil$/), dm = p.match(/^(marks|items|reviews)\/[A-Za-z0-9_-]{1,100}$/);
      if (!pf && !dm) continue;
      const old = await S.get('d:' + p);
      // k = lo que cambió esa persona: se pone sobre lo que hay ahora, para no borrar una respuesta que llegó mientras tanto
      let k = d && old && dm && Array.isArray(c.k) ? c.k.filter(x => typeof x === 'string' && x[0] === 'k').slice(0, 2000) : null;
      if (d && old && !k && dm) k = diff(old, d);
      if (k) { const M = flat(old), N = flat(d);
        if (!team && old.by !== by) k = k.filter(x => XK.includes(x.split(SP)[0].slice(1))).filter(x => { const f = x.split(SP); if (f[0] !== 'krep') return true; if (f.length < 2 || f[1] === '[]') return true; const e = N.get(x) || M.get(x); return !!e && e.by === by; }); // de las respuestas, solo las suyas
        if (!k.length) continue; for (const x of k) put(M, x, N.get(x), N.has(x)); d = build(M); }
      if (!team) {
        if (pf) { if (pf[1] !== by || !d) continue; }
        else if (dm[1] === 'reviews') continue;
        else if (d) {
          if (d.rv !== meta.rid) continue;
          if (old ? (old.by !== by && sinKeys(old, XK) !== sinKeys(d, XK)) : d.by !== by) continue;
        } else if (!old || old.by !== by) continue;
      } else if (d && dm && dm[1] !== 'reviews' && d.rv !== meta.rid) continue;
      else if (dm && dm[1] === 'reviews' && p !== 'reviews/' + meta.rid) continue;
      if (!d && !old) continue;
      const doc = pf && !team ? { name: clip(d.name, 60) } : d;
      seq++;
      if (doc) await S.put('d:' + p, doc); else await S.delete('d:' + p);
      await S.put('l:' + pad9(seq), { s: seq, p, d: doc, by, at, ...(k ? { k } : {}) });
      ok.push(p);
    }
    if (ok.length) { await S.put('seq', seq); await keep(); }
    return J({ ok, seq });
  }
  return J({ error: 'no' }, 404);
}

// ---------- Revisión en vivo: una sala por revisión ----------
const clip = (s, n) => String(s || '').slice(0, n);
// ---------- Enviar problema a Claude (solo el dueño) ----------
// Durable Object "claude-v1": cfg = {url, tok} of the Claude Code scheduled task (API trigger), r:<ts> = last reports (text only)
const CL_URL = /^https:\/\/api\.anthropic\.com\/v1\/claude_code\/routines\/trig_[A-Za-z0-9]{10,60}\/fire$/;
async function clFetch(S, u, req) {
  const st = S.ctx.storage;
  if (u.pathname === '/cl/st') { const c = await st.get('cfg'); const last = await st.list({ prefix: 'r:', reverse: true, limit: 5 });
    const q = await st.list({ prefix: 'q:' });
    return Response.json({ on: !!(c && c.tok), hint: c && c.tok ? '…' + c.tok.slice(-4) : '', last: [...last.values()].map(x => ({ at: x.at, ok: x.ok, t: clip(x.t, 120) })),
      pend: [...q].map(([k, x]) => ({ id: k.slice(2), at: x.at, t: clip(x.title, 120) })) }); }
  if (u.pathname === '/cl/q') { const j = await req.json(); const q = await st.list({ prefix: 'q:' }); if (q.size >= 40) return new Response('{"error":"full"}', { status: 400 });
    await st.put('q:' + String(Date.now()).padStart(15, '0'), { at: Date.now(), title: clip(j.title, 300), text: clip(j.text, 64000) }); return Response.json({ ok: true, n: q.size + 1 }); }
  if (u.pathname === '/cl/qall') return Response.json([...(await st.list({ prefix: 'q:' }))].map(([k, x]) => ({ id: k.slice(2), ...x })));
  if (u.pathname === '/cl/drop') { let j; try { j = await req.json(); } catch (e) { return new Response('{"error":"bad"}', { status: 400 }); }
    const ids = (Array.isArray(j.ids) ? j.ids : []).filter(x => /^\d{15}$/.test(x)).slice(0, 60); if (ids.length) await st.delete(ids.map(x => 'q:' + x)); return Response.json({ ok: true }); }
  if (u.pathname === '/cl/cfg') { let j; try { j = await req.json(); } catch (e) { return new Response('{"error":"bad"}', { status: 400 }); }
    if (j.off) { await st.delete('cfg'); return Response.json({ ok: true }); }
    const url = String(j.url || '').trim(), tok = String(j.tok || '').trim();
    if (!CL_URL.test(url)) return new Response('{"error":"url"}', { status: 400 });
    if (!/^sk-ant-oat01-[A-Za-z0-9_-]{20,300}$/.test(tok)) return new Response('{"error":"tok"}', { status: 400 });
    await st.put('cfg', { url, tok, at: Date.now() }); return Response.json({ ok: true }); }
  if (u.pathname === '/cl/get') return Response.json((await st.get('cfg')) || {});
  if (u.pathname === '/cl/getp') return Response.json((await st.get('cfgp')) || {});
  if (u.pathname === '/cl/cfgp') { let j; try { j = await req.json(); } catch (e) { return new Response('{"error":"bad"}', { status: 400 }); }
    if (j.off) { await st.delete('cfgp'); return Response.json({ ok: true }); }
    const url = String(j.url || '').trim(), tok = String(j.tok || '').trim();
    if (!CL_URL.test(url)) return new Response('{"error":"url"}', { status: 400 });
    if (!/^sk-ant-oat01-[A-Za-z0-9_-]{20,300}$/.test(tok)) return new Response('{"error":"tok"}', { status: 400 });
    await st.put('cfgp', { url, tok, at: Date.now() }); return Response.json({ ok: true }); }
  // testers: t:<code> = {n, on, at}
  if (u.pathname === '/cl/tst') { let j; try { j = await req.json(); } catch (e) { return new Response('{"error":"bad"}', { status: 400 }); }
    if (j.add) { const code = [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(36).padStart(2, '0')).join('').slice(0, 20); await st.put('t:' + code, { n: clip(j.add, 60), on: true, at: Date.now() }); }
    if (j.off && /^[a-z0-9]{8,40}$/.test(j.off)) { const t = await st.get('t:' + j.off); if (t) { t.on = false; await st.put('t:' + j.off, t); } }
    if (j.on && /^[a-z0-9]{8,40}$/.test(j.on)) { const t = await st.get('t:' + j.on); if (t) { t.on = true; await st.put('t:' + j.on, t); } }
    const L = []; for (const [k, v] of await st.list({ prefix: 't:' })) L.push({ c: k.slice(2), ...v });
    const cp = await st.get('cfgp'); return Response.json({ testers: L, lote: !!(cp && cp.tok), last: (await st.get('lastBatch')) || 0 }); }
  if (u.pathname === '/cl/who') { const c = u.searchParams.get('c') || ''; const t = /^[a-z0-9]{8,40}$/.test(c) ? await st.get('t:' + c) : null; return Response.json(t && t.on ? t : {}); }
  // registry: g:<id> = {id, c, who, at, title, st, v, nota, files}
  if (u.pathname === '/cl/regput') { const j = await req.json(); await st.put('g:' + j.id, j); return new Response('ok'); }
  if (u.pathname === '/cl/reg') { const L = []; for (const [, v] of await st.list({ prefix: 'g:', reverse: true, limit: 500 })) L.push(v); return Response.json({ reg: L, last: (await st.get('lastBatch')) || 0 }); }
  if (u.pathname === '/cl/mine') { const c = u.searchParams.get('c') || ''; if (!/^[a-z0-9]{8,40}$/.test(c)) return Response.json({ error: 'code' }, { status: 403 });
    const t = await st.get('t:' + c); if (!t || !t.on) return Response.json({ error: 'code' }, { status: 403 });
    const L = []; for (const [, v] of await st.list({ prefix: 'g:', reverse: true, limit: 500 })) if (v.c === c) L.push({ id: v.id, at: v.at, title: v.title, st: v.st, v: v.v || '', nota: v.nota || '' });
    return Response.json({ n: t.n, reg: L }); }
  if (u.pathname === '/cl/kv') { const j = await req.json(); if (j.set) { await st.put(j.k, j.v); return new Response('ok'); } return Response.json({ v: (await st.get(j.k)) ?? null }); }
  if (u.pathname === '/cl/log') { const j = await req.json(); await st.put('r:' + String(Date.now()).padStart(15, '0'), j);
    const all = await st.list({ prefix: 'r:' }); if (all.size > 60) await st.delete([...all.keys()].slice(0, all.size - 60)); return new Response('ok'); }
  return new Response('no', { status: 404 });
}
// ---------- Probadores: reports from testers, kept in the owner's Drive, applied in batches every 3 h ----------
const PR_DIR = 'Reportes de probadores', PR_STATE = 'estado_reportes.json', PR_EVERY = 3 * 3600e3;
async function prTok(env) { if (!env.GOOGLE_CLIENT_SECRET) return ''; const r = await cuentas(env).fetch(new Request('https://x/cu/tokfor', { method: 'POST', body: JSON.stringify({ u: env.CL_OWNER_U || 'stephan' }) })); const j = await r.json().catch(() => ({})); return j.t || ''; }
async function prDir(S, t) {
  let id = (await (await S.fetch(new Request('https://x/cl/kv', { method: 'POST', body: JSON.stringify({ k: 'prDir' }) }))).json()).v;
  if (id) { const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=id,trashed`, { headers: { Authorization: 'Bearer ' + t } }); const f = r.ok ? await r.json() : null; if (f && !f.trashed) return id; }
  const q = encodeURIComponent(`name='${PR_DIR}' and mimeType='application/vnd.google-apps.folder' and 'root' in parents and trashed=false`);
  const l = await (await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&fields=files(id)`, { headers: { Authorization: 'Bearer ' + t } })).json();
  id = l.files && l.files[0] && l.files[0].id;
  if (!id) id = (await (await fetch('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: PR_DIR, mimeType: 'application/vnd.google-apps.folder', parents: ['root'] }) })).json()).id;
  await S.fetch(new Request('https://x/cl/kv', { method: 'POST', body: JSON.stringify({ set: 1, k: 'prDir', v: id }) })); return id;
}
async function prUp(t, parent, name, mime, data) {
  const b = 'crp' + Math.random().toString(36).slice(2);
  const head = enc.encode(`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [parent] })}\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`), tail = enc.encode(`\r\n--${b}--`);
  const bytes = typeof data === 'string' ? enc.encode(data) : data; const body = new Uint8Array(head.length + bytes.length + tail.length); body.set(head, 0); body.set(bytes, head.length); body.set(tail, head.length + bytes.length);
  const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'multipart/related; boundary=' + b }, body });
  if (!r.ok) throw new Error('drive ' + r.status); return (await r.json()).id;
}
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function prSend(S, body, env) {
  let j; try { j = JSON.parse(body); } catch (e) { return { error: 'bad' }; }
  const who = await (await S.fetch(new Request('https://x/cl/who?c=' + encodeURIComponent(j.code || '')))).json();
  if (!who.n) return { error: 'code' };
  const t = await prTok(env); if (!t) return { error: 'drive' };
  const d = await prDir(S, t); const id = clip(String(j.id || ''), 30).replace(/[^A-Za-z0-9_]/g, '') || String(Date.now());
  const F = {}; const ok64 = x => typeof x === 'string' && /^[A-Za-z0-9+/=]{50,}$/.test(x);
  if (ok64(j.png)) F.captura = await prUp(t, d, id + '_captura.png', 'image/png', unb64(j.png));
  if (ok64(j.rr)) F.repeticion = await prUp(t, d, id + '_repeticion.json.gz', 'application/gzip', unb64(j.rr));
  let voz = '';
  if (ok64(j.audio)) { const mime = /^audio\/[a-z0-9.+-]{2,30}/.test(j.amime || '') ? j.amime.split(';')[0] : 'audio/webm'; F.voz = await prUp(t, d, id + '_voz.' + (/mp4/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm'), mime, unb64(j.audio)); voz = await clVoz(env, j.audio, mime).catch(() => ''); }
  const text = String(j.text || '').replace('{{VOZ}}', voz || (j.audio ? '(no se pudo transcribir)' : '(sin nota de voz)')).replace('{{ARCHIVOS}}', `carpeta ${d}: ` + Object.entries(F).map(([k, v]) => `${k}=${v}`).join(' · ')).slice(0, 20000);
  const txt = await prUp(t, d, id + '_reporte.txt', 'text/plain', `PROBADOR: ${who.n}\n` + text);
  await S.fetch(new Request('https://x/cl/regput', { method: 'POST', body: JSON.stringify({ id, c: j.code, who: who.n, at: Date.now(), title: clip(j.title, 160) || '(nota de voz)', st: 'nuevo', files: { ...F, reporte: txt }, text }) }));
  return { ok: true, id, voz };
}
// the Claude batch session writes estado_reportes.json ([{id, st, v, nota}]) in the folder; read it back into the registry
async function prSync(S, env) {
  const t = await prTok(env); if (!t) return; const d = await prDir(S, t);
  const q = encodeURIComponent(`name='${PR_STATE}' and '${d}' in parents and trashed=false`);
  const l = await (await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,modifiedTime)&orderBy=modifiedTime desc`, { headers: { Authorization: 'Bearer ' + t } })).json();
  const f = l.files && l.files[0]; if (!f) return;
  const seen = (await (await S.fetch(new Request('https://x/cl/kv', { method: 'POST', body: JSON.stringify({ k: 'prStateAt' }) }))).json()).v;
  if (seen === f.modifiedTime) return;
  let arr = []; try { arr = await (await fetch(`https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`, { headers: { Authorization: 'Bearer ' + t } })).json(); } catch (e) { return; }
  const reg = (await (await S.fetch(new Request('https://x/cl/reg'))).json()).reg || []; const by = Object.fromEntries(reg.map(x => [x.id, x]));
  for (const x of Array.isArray(arr) ? arr : []) { const r = by[x.id]; if (!r) continue; const st = ['nuevo', 'en lote', 'corregido', 'sugerencia', 'no es error', 'duplicado', 'no se pudo'].includes(x.st) ? x.st : r.st;
    if (st !== r.st || (x.v || '') !== (r.v || '') || (x.nota || '') !== (r.nota || '')) await S.fetch(new Request('https://x/cl/regput', { method: 'POST', body: JSON.stringify({ ...r, st, v: clip(x.v, 20), nota: clip(x.nota, 400) }) })); }
  await S.fetch(new Request('https://x/cl/kv', { method: 'POST', body: JSON.stringify({ set: 1, k: 'prStateAt', v: f.modifiedTime }) }));
}
async function prBatch(S, env, force) {
  await prSync(S, env).catch(() => {});
  const cfg = await (await S.fetch(new Request('https://x/cl/getp'))).json(); if (!cfg.tok) return { error: 'nocfg' };
  const last = (await (await S.fetch(new Request('https://x/cl/kv', { method: 'POST', body: JSON.stringify({ k: 'lastBatch' }) }))).json()).v || 0;
  if (!force && Date.now() - last < PR_EVERY - 5 * 60e3) return { skip: 'pronto' };
  const reg = (await (await S.fetch(new Request('https://x/cl/reg'))).json()).reg || []; const L = reg.filter(x => x.st === 'nuevo').reverse().slice(0, 25);
  if (!L.length) return { skip: 'vacio' };
  const d = (await (await S.fetch(new Request('https://x/cl/kv', { method: 'POST', body: JSON.stringify({ k: 'prDir' }) }))).json()).v || '';
  let text = `LOTE DE PROBADORES: ${L.length} reporte(s) nuevos. Carpeta de Drive "${PR_DIR}" (id ${d}). Al terminar, escribe/actualiza ${PR_STATE} en esa carpeta con [{"id","st","v","nota"}] para cada reporte (st: corregido | sugerencia | no es error | duplicado | no se pudo).\n\n`;
  const per = Math.floor(60000 / L.length);
  L.forEach((x, i) => { text += `==================== ${i + 1}/${L.length} · id ${x.id} · ${x.who} ====================\n` + clip(x.text, per) + '\n\n'; });
  const f = await clFire(S, cfg, text.slice(0, 64000), `Lote probadores (${L.length})`);
  if (!f.ok) return f;
  await S.fetch(new Request('https://x/cl/kv', { method: 'POST', body: JSON.stringify({ set: 1, k: 'lastBatch', v: Date.now() }) }));
  for (const x of L) await S.fetch(new Request('https://x/cl/regput', { method: 'POST', body: JSON.stringify({ ...x, st: 'en lote' }) }));
  return { ok: true, n: L.length };
}
async function clVoz(env, b64, mime) {
  if (!env.GEMINI_KEY || !/^[A-Za-z0-9+/=]{100,}$/.test(b64)) return '';
  const call = model => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(40000),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data: b64 } }, { text: 'Transcribe this voice note exactly as spoken (usually Costa Rican Spanish, sometimes English; it describes a problem found in an architecture review app). Keep the speaker\'s words, no summary, no additions. If nothing is audible return an empty string.' }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { texto: { type: 'STRING' } }, required: ['texto'] }, temperature: 0, thinkingConfig: /^gemini-[3-9]/.test(model) ? { thinkingLevel: 'low' } : /^gemini-2\.5/.test(model) ? { thinkingBudget: 0 } : undefined } }) });
  const L = env.GEMINI_MODEL ? [env.GEMINI_MODEL] : await geminiModels(env);
  const t0 = Date.now();
  for (const m of L.slice(0, 3)) { if (Date.now() - t0 > 50000) break; let r; try { r = await call(m); } catch (e) { continue; } if (r.ok) { try { const g = await r.json(); return clip(JSON.parse(((((g.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('')).texto, 8000); } catch (e) { return ''; } }
    if (![404, 429, 500, 502, 503, 504, 524].includes(r.status)) break; }
  return '';
}
async function clSend(S, body, env) {
  let j; try { j = JSON.parse(body); } catch (e) { return { error: 'bad' }; }
  const cfg = await (await S.fetch(new Request('https://x/cl/get'))).json();
  if (!cfg.tok) return { error: 'nocfg' };
  let voz = '';
  if (j.audio) { const mime = /^audio\/[a-z0-9.+-]{2,30}$/.test(j.amime || '') ? j.amime.split(';')[0] : 'audio/webm'; voz = await clVoz(env, String(j.audio), mime).catch(() => ''); }
  let text = String(j.text || '');
  if (voz) text = text.replace('{{VOZ}}', voz); else text = text.replace('{{VOZ}}', j.audio ? '(no se pudo transcribir; escuchar el audio en Drive)' : '(sin nota de voz)');
  text = text.slice(0, 64000);
  if (j.later) { const r = await S.fetch(new Request('https://x/cl/q', { method: 'POST', body: JSON.stringify({ title: j.title || '', text }) })); const o = await r.json(); return o.error ? o : { ok: true, queued: o.n, voz }; }
  const f = await clFire(S, cfg, text, j.title || text);
  return f.ok ? { ...f, voz } : f;
}
async function clFlush(S) {
  const cfg = await (await S.fetch(new Request('https://x/cl/get'))).json();
  if (!cfg.tok) return { error: 'nocfg' };
  const q = await (await S.fetch(new Request('https://x/cl/qall'))).json();
  if (!q.length) return { error: 'empty' };
  let text = `APLICAR PENDIENTES: Stephan guardó ${q.length} reporte(s) para aplicar con confirmación y ahora pide aplicarlos todos juntos. Trabájalos en una sola tanda y publica una sola versión.\n\n`;
  const per = Math.floor(62000 / q.length);
  q.forEach((x, i) => { text += `==================== REPORTE ${i + 1} de ${q.length} ====================\n` + clip(x.text, per) + '\n\n'; });
  const f = await clFire(S, cfg, text.slice(0, 64000), `Aplicar ${q.length} pendientes`);
  if (f.ok) await S.fetch(new Request('https://x/cl/drop', { method: 'POST', body: JSON.stringify({ ids: q.map(x => x.id) }) }));
  return f.ok ? { ...f, n: q.length } : f;
}
async function clFire(S, cfg, text, title) {
  const r = await fetch(cfg.url, { method: 'POST', headers: { Authorization: 'Bearer ' + cfg.tok, 'anthropic-version': '2023-06-01', 'anthropic-beta': 'experimental-cc-routine-2026-04-01', 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
  const out = await r.json().catch(() => ({}));
  const ok = r.ok && !!out.claude_code_session_id;
  await S.fetch(new Request('https://x/cl/log', { method: 'POST', body: JSON.stringify({ at: Date.now(), ok, st: r.status, t: clip(title, 300) }) }));
  if (!ok) return { error: 'fire ' + r.status, detail: clip(((out.error || {}).message) || '', 300), retry: r.headers.get('Retry-After') || '' };
  return { ok: true, url: out.claude_code_session_url || '' };
}

// ---------- Uso de la app ----------
// SHA-256 of the owner's Google email (lowercase); env.USO_OWNERS can add more hashes, comma separated
const USO_OWNER_H = 'ee775b56d13d86b68d784fa190ebb2deefedc316221b48cfc229661767f42137';
const USO_DAYS = 400;
async function usoOwner(auth, env) {
  const m = auth.match(/^Bearer ([A-Za-z0-9._~+/=-]{20,4096})$/); if (!m) return false;
  try {
    const r = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', { headers: { Authorization: 'Bearer ' + m[1] } });
    if (!r.ok) return false;
    const e = String(((await r.json()).user || {}).emailAddress || '').trim().toLowerCase(); if (!e) return false;
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(e)))].map(x => x.toString(16).padStart(2, '0')).join('');
    return [USO_OWNER_H, ...String(env.USO_OWNERS || '').split(',').map(x => x.trim())].includes(h);
  } catch (e) { return false; }
}
const usoNum = (x, max) => { x = Math.round(+x); return Number.isFinite(x) && x > 0 ? Math.min(x, max) : 0; };
function usoMap(dst, src, max, lim) { if (!src || typeof src !== 'object') return; for (const k of Object.keys(src).slice(0, lim)) { const kk = String(k).slice(0, 80), v = usoNum(src[k], max); if (!v) continue; if (!(kk in dst) && Object.keys(dst).length >= lim) continue; dst[kk] = (dst[kk] || 0) + v; } }
async function usoFetch(S, u, req) {
  const st = S.ctx.storage;
  if (u.pathname === '/uso/put') {
    let j; try { j = await req.json(); } catch (e) { return new Response('{"error":"bad"}', { status: 400 }); }
    const who = String(j.u || ''); if (!/^[a-z0-9._-]{1,40}$/i.test(who) || !j.b || typeof j.b !== 'object') return new Response('{"error":"bad"}', { status: 400 });
    const now = Date.now(), v = clip(j.v, 20), dev = clip(j.dev, 30);
    for (const d of Object.keys(j.b).slice(0, 30)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue; const x = j.b[d] || {}, k = 'd:' + d + ':' + who;
      const r = (await st.get(k)) || { a: 0, t: {}, c: {}, l: {}, w: {}, s: {}, dv: {} };
      r.a = Math.min(86400, r.a + usoNum(x.a, 86400));
      usoMap(r.t, x.t, 86400, 30); usoMap(r.c, x.c, 100000, 600); usoMap(r.w, x.w, 100000, 200);
      if (x.l && typeof x.l === 'object') for (const kk of Object.keys(x.l).slice(0, 600)) if (kk in r.c) r.l[kk.slice(0, 80)] = clip(x.l[kk], 40);
      if (x.s && typeof x.s === 'object') for (const sid of Object.keys(x.s).slice(0, 50)) { const p = x.s[sid]; if (!Array.isArray(p)) continue; const a = +p[0], b = +p[1]; if (!(a > 0 && b >= a && b - a < 864e5)) continue;
        const id = String(sid).slice(0, 20), o = r.s[id]; r.s[id] = o ? [Math.min(o[0], a), Math.max(o[1], b)] : [a, b]; }
      const sk = Object.keys(r.s); if (sk.length > 200) for (const id of sk.slice(0, sk.length - 200)) delete r.s[id];
      if (dev) r.dv[dev] = v; r.last = now; if (v) r.v = v;
      await st.put(k, r);
    }
    const pu = (await st.get('u:' + who)) || {}; await st.put('u:' + who, { last: now, v: v || pu.v || '', dev: dev || pu.dev || '' });
    if (Math.random() < 0.03) { const cut = new Date(now - USO_DAYS * 864e5).toISOString().slice(0, 10); const old = await st.list({ prefix: 'd:', end: 'd:' + cut, limit: 500 }); if (old.size) await st.delete([...old.keys()].slice(0, 128)); }
    return Response.json({ ok: true });
  }
  if (u.pathname === '/uso/ver') {
    const re = /^\d{4}-\d{2}-\d{2}$/; const from = u.searchParams.get('from') || '', to = u.searchParams.get('to') || '';
    if (!re.test(from) || !re.test(to)) return new Response('{"error":"bad"}', { status: 400 });
    const rows = []; const m = await st.list({ start: 'd:' + from, end: 'd:' + to + ':~' });
    for (const [k, r] of m) { const [, day, who] = k.match(/^d:([^:]+):(.+)$/) || []; if (day) rows.push({ day, u: who, r }); }
    const users = []; for (const [k, r] of await st.list({ prefix: 'u:' })) users.push({ u: k.slice(2), ...r });
    return Response.json({ rows, users });
  }
  return new Response('no', { status: 404 });
}

// ---------- Recordatorios de reuniones (Durable Object "rm-<persona>") ----------
const RM_SKEW = 45000, RM_LIVE = 20 * 60000;
function rmItem(x) { const at = +x.at || 0; if (!at) return null; return { id: clip(x.id, 140), t: clip(x.t, 140), at, loc: clip(x.loc, 120), join: /^https:\/\//.test(x.join || '') ? clip(x.join, 300) : '', src: x.src === 'g' ? 'g' : 'a' }; }
function rmGoogleItem(e) {
  const st = e.start || {}; if (!st.dateTime || e.status === 'cancelled') return null;
  const me = (e.attendees || []).find(a => a.self); if (me && me.responseStatus === 'declined') return null;
  if (/^(workingLocation|outOfOffice|focusTime|birthday)$/.test(e.eventType || '')) return null;
  const at = Date.parse(st.dateTime); const cr = ((e.extendedProperties || {}).shared || {}).cr;
  const v = ((e.conferenceData && e.conferenceData.entryPoints) || []).find(x => x.entryPointType === 'video');
  const day = st.dateTime.slice(0, 10);
  return rmItem({ id: cr ? 'ce:' + cr + ':' + day : 'g:' + e.id, t: e.summary || '(sin título)', at, loc: e.location || '', join: (v && v.uri) || e.hangoutLink || '', src: 'g' });
}
const rmHM = ms => new Date(ms).toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Costa_Rica' });
async function rmPlan(S) {
  const st = S.ctx.storage; const now = Date.now();
  const items = (await st.get('items')) || []; const mins = (await st.get('mins')) || [30, 10]; const sent = (await st.get('sent')) || {};
  let next = Infinity;
  for (const it of items) { for (const m of mins) { const f = it.at - m * 60000; if (sent[it.id + '|' + it.at + '|' + m]) continue; if (f > now) next = Math.min(next, f); }
    if (!sent[it.id + '|' + it.at + '|start'] && it.at + RM_LIVE > now) next = Math.min(next, Math.max(it.at, now + 1000)); }
  if ((await st.get('gk')) && (await st.get('on')) !== false) next = Math.min(next, now + 15 * 60000);
  if (next < Infinity) await st.setAlarm(Math.max(now + 1000, next)); else await st.deleteAlarm();
  return next;
}
async function rmGoogle(S, env) {
  const st = S.ctx.storage; const u = await st.get('u'); if (!u || !env.GOOGLE_CLIENT_SECRET) return;
  try {
    const tk = await (await cuentas(env).fetch(new Request('https://x/cu/tokfor', { method: 'POST', body: JSON.stringify({ u }) }))).json();
    if (!tk.t) { await st.put('gk', false); return; }
    const q = new URLSearchParams({ timeMin: new Date().toISOString(), timeMax: new Date(Date.now() + 2 * 864e5).toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '100' });
    const r = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events?' + q, { headers: { Authorization: 'Bearer ' + tk.t } });
    if (!r.ok) return; const j = await r.json();
    const g = (j.items || []).map(rmGoogleItem).filter(Boolean);
    const keep = ((await st.get('items')) || []).filter(x => x.src !== 'g' || x.at < Date.now() - 36e5);
    const ids = new Set(keep.map(x => x.id)); await st.put('items', keep.concat(g.filter(x => !ids.has(x.id))).slice(0, 300));
    await st.put('gk', true);
  } catch (e) {}
}
async function rmFetch(S, u, req) {
  const st = S.ctx.storage;
  if (u.pathname === '/rm/put') {
    const j = await req.json(); const now = Date.now();
    const subs = (j.subs || []).filter(s => s && /^https:\/\//.test(s.endpoint) && s.keys && s.keys.p256dh && s.keys.auth).slice(0, 12);
    const app = (j.items || []).map(rmItem).filter(x => x && x.at > now - 36e5 && x.at < now + 15 * 864e5).slice(0, 250);
    const old = ((await st.get('items')) || []).filter(x => x.src === 'g' && x.at > now - 36e5);
    const ids = new Set(app.map(x => x.id));
    await st.put('u', clip(j.u, 60)); await st.put('subs', subs); await st.put('on', j.on !== false);
    await st.put('mins', (Array.isArray(j.mins) ? j.mins : [30, 10]).map(Number).filter(m => m > 0 && m <= 1440).slice(0, 4));
    await st.put('items', j.on === false ? [] : app.concat(old.filter(x => !ids.has(x.id))));
    if (j.gk !== false && (await st.get('gk')) === undefined) await st.put('gk', true);
    const next = await rmPlan(S);
    return Response.json({ ok: true, n: app.length, subs: subs.length, next: next < Infinity ? next : 0 });
  }
  return new Response('no', { status: 404 });
}
async function rmAlarm(S, env) {
  const st = S.ctx.storage; const now = Date.now();
  if ((await st.get('on')) === false) return;
  if (await st.get('gk')) { const last = (await st.get('gat')) || 0; if (now - last > 14 * 60000) { await st.put('gat', now); await rmGoogle(S, env); } }
  const items = (await st.get('items')) || []; const mins = (await st.get('mins')) || [30, 10]; const subs = (await st.get('subs')) || [];
  const sent = (await st.get('sent')) || {}; const out = [];
  for (const it of items) {
    // only the closest reminder that is due (if the 30-min one was missed, don't send it 5 minutes before)
    const due = mins.filter(m => it.at - m * 60000 <= now + RM_SKEW && now < it.at && !sent[it.id + '|' + it.at + '|' + m]).sort((a, b) => a - b);
    // meeting in progress: during its first 20 minutes one notice that stays, with a "Unirse" button
    const sk = it.id + '|' + it.at + '|start';
    if (!sent[sk] && now + RM_SKEW >= it.at && now < it.at + RM_LIVE) { sent[sk] = now; mins.forEach(x => { sent[it.id + '|' + it.at + '|' + x] = now; });
      const ago = Math.round((now - it.at) / 60000);
      out.push({ title: ('Reunión en curso: ' + it.t).slice(0, 120), body: [ago > 0 ? 'Empezó hace ' + ago + ' min (' + rmHM(it.at) + ')' : 'Empieza ahora · ' + rmHM(it.at), it.loc, it.join ? 'Toca para unirte' : ''].filter(Boolean).join(' · ').slice(0, 400), tag: 'cal-rm-' + it.id.slice(0, 60), url: '#calendario', k: 'calendario', join: it.join, ri: 1, until: it.at + RM_LIVE });
      continue; }
    if (!due.length) continue; const m = due[0]; mins.forEach(x => { if (x >= m) sent[it.id + '|' + it.at + '|' + x] = now; });
    const left = Math.max(1, Math.round((it.at - now) / 60000));
    out.push({ title: `En ${left} min: ${it.t}`.slice(0, 120), body: [rmHM(it.at), it.loc, it.join ? 'Toca para ver la reunión y unirte' : ''].filter(Boolean).join(' · ').slice(0, 400), tag: 'cal-rm-' + it.id.slice(0, 60), url: '#calendario', k: 'calendario' });
  }
  for (const k of Object.keys(sent)) if (now - sent[k] > 3 * 864e5) delete sent[k];
  await st.put('sent', sent); await st.put('items', items.filter(x => x.at > now - 36e5));
  if (out.length && subs.length && env.VAPID_PRIVATE_JWK) {
    const gone = new Set();
    for (const p of out) { const res = await Promise.all(subs.map(s => sendOne(s, JSON.stringify(p)).catch(() => 0))); res.forEach((c, i) => { if (c === 404 || c === 410) gone.add(subs[i].endpoint); }); }
    if (gone.size) await st.put('subs', subs.filter(s => !gone.has(s.endpoint)));
  }
  await rmPlan(S);
}
export class Sala extends DurableObject {
  peers() { return this.ctx.getWebSockets().map(w => w.deserializeAttachment()).filter(Boolean); }
  send(msg, except) { const s = typeof msg === 'string' ? msg : JSON.stringify(msg); for (const w of this.ctx.getWebSockets()) { if (w !== except) try { w.send(s); } catch (e) {} } }
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname.startsWith('/cu/')) return cuentasFetch(this, u, req);
    if (u.pathname.startsWith('/ext/')) return extFetch(this, u, req);
    if (u.pathname.startsWith('/uso/')) return usoFetch(this, u, req);
    if (u.pathname.startsWith('/cl/')) return clFetch(this, u, req);
    if (u.pathname.startsWith('/rm/')) return rmFetch(this, u, req);
    if (u.pathname === '/wg/put') { const t = await req.text(); await this.ctx.storage.put('d', t);
      try { const d = JSON.parse(t); if (d.u) await this.ctx.storage.put('m', { u: clip(d.u, 40), ch: clip(d.ch, 80), cal0: clip(d.cal0, 9) }); } catch (e) {}
      return new Response('ok'); }
    if (u.pathname === '/iak/put') { await this.ctx.storage.put('iak', await req.json()); return new Response('ok'); }
    if (u.pathname === '/iak/get') return Response.json((await this.ctx.storage.get('iak')) || {});
    if (u.pathname === '/iak/del') { await this.ctx.storage.delete('iak'); return new Response('ok'); }
    if (u.pathname === '/wg/meta') return Response.json((await this.ctx.storage.get('m')) || {});
    if (u.pathname === '/wg/q') { const q = (await this.ctx.storage.get('q')) || []; q.push(await req.json()); await this.ctx.storage.put('q', q.slice(-100)); return new Response('ok'); }
    if (u.pathname === '/wg/take') { const q = (await this.ctx.storage.get('q')) || []; if (q.length) await this.ctx.storage.delete('q'); return Response.json(q); }
    if (u.pathname === '/wg/get') { const d = await this.ctx.storage.get('d'); return new Response(d || '{}'); }
    if (u.pathname === '/oauth/put') { const j = await req.json(); await this.ctx.storage.put('tok', { t: j.t, ex: +j.ex || 3600, sc: String(j.sc || ''), at: Date.now() }); await this.ctx.storage.setAlarm(Date.now() + 5 * 60000); return new Response('ok'); }
    if (u.pathname === '/oauth/get') { const v = await this.ctx.storage.get('tok'); if (!v || Date.now() - v.at > 5 * 60000) return new Response('{}', { status: 202 }); await this.ctx.storage.deleteAll(); return new Response(JSON.stringify(v)); }
    const [client, server] = Object.values(new WebSocketPair());
    const me = { s: crypto.randomUUID().slice(0, 8), id: clip(u.searchParams.get('u'), 60), n: clip(u.searchParams.get('n'), 60), c: clip(u.searchParams.get('c'), 9) };
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(me);
    server.send(JSON.stringify({ t: 'me', s: me.s }));
    this.send({ t: 'peers', list: this.peers() });
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 400000) return;
    const me = ws.deserializeAttachment(); let j; try { j = JSON.parse(msg); } catch (e) { return; }
    if (!j || typeof j.t !== 'string') return;
    j.f = me.s; this.send(j, ws);
  }
  async alarm() { if (await this.ctx.storage.get('mins')) { ENV = this.env; return rmAlarm(this, this.env); } await this.ctx.storage.deleteAll(); }
  async webSocketClose(ws) { this.leave(ws); try { ws.close(); } catch (e) {} }
  async webSocketError(ws) { this.leave(ws); }
  leave(ws) { this.send({ t: 'peers', list: this.ctx.getWebSockets().filter(w => w !== ws).map(w => w.deserializeAttachment()).filter(Boolean) }, ws); }
}

// ---------- Dibujo: climate and place search ----------
async function cachedJSON(url, init, days) {
  const cache = caches.default; const key = new Request(url);
  let r = await cache.match(key);
  if (!r) {
    const f = await fetch(url, init);
    if (!f.ok) throw new Error('http ' + f.status);
    r = new Response(await f.text(), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=' + Math.round(days * 86400) } });
    try { await cache.put(key, r.clone()); } catch (e) {}
  }
  return r.json();
}
async function clima(j) {
  const UA = { headers: { 'User-Agent': 'cieloroto-planos/1.0 (+https://app.cielorotocr.com)', 'Accept': 'application/json' } };
  if (j.op === 'geo') {
    const q = String(j.q || '').slice(0, 120).trim(); if (!q) return { list: [] };
    const lang = j.lang === 'en' ? 'en' : 'es';
    try {
      const a = await cachedJSON('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=' + lang + '&q=' + encodeURIComponent(q), UA, 30);
      return { list: (a || []).map(p => ({ n: p.display_name, lat: +p.lat, lon: +p.lon })) };
    } catch (e) {
      const a = await cachedJSON('https://photon.komoot.io/api/?limit=8&q=' + encodeURIComponent(q), UA, 30);
      return { list: ((a && a.features) || []).map(f => { const p = f.properties || {}; const c = (f.geometry || {}).coordinates || [0, 0]; return { n: [p.name, p.city, p.state, p.country].filter(Boolean).join(', '), lat: +c[1], lon: +c[0] }; }) };
    }
  }
  const lat = Math.round(+j.lat * 10) / 10, lon = Math.round(+j.lon * 10) / 10;
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('bad point');
  const P = ['T2M', 'T2M_MAX', 'T2M_MIN', 'PRECTOTCORR', 'RH2M', 'WS10M', 'WD10M', 'ALLSKY_SFC_SW_DWN'];
  const d = await cachedJSON(`https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=${P.join(',')}&community=RE&longitude=${lon}&latitude=${lat}&format=JSON`, UA, 90);
  const p = d && d.properties && d.properties.parameter; if (!p) throw new Error('no data');
  const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC', 'ANN'];
  const m = {};
  for (const k of P) { const v = p[k]; if (!v) continue; const arr = MON.map((n, i) => v[n] != null ? +v[n] : v[String(i + 1)] != null ? +v[String(i + 1)] : v[String(i + 1).padStart(2, '0')] != null ? +v[String(i + 1).padStart(2, '0')] : null); if (arr.slice(0, 12).every(x => x != null && x > -900)) m[k] = arr; }
  if (!Object.keys(m).length) throw new Error('no data');
  return { lat, lon, src: 'NASA POWER', m };
}

// Dibujo: a photo of a material -> a recipe for a hand-drawn hatch pattern at real size
async function iaParedes(img, j, env) {
  const prompt = `The image is a hand-drawn architectural floor plan sketch (pen or pencil, maybe rough). Find the WALLS and return them as polylines following the CENTRE of each wall, in image coordinates scaled 0..1000 on both axes (x to the right, y down; 0,0 is the top-left corner of the image, 1000,1000 the bottom-right).
Rules:
- One polyline per continuous run of wall; a closed room outline can be one polyline that ends where it starts.
- Straighten lines: architects mean straight walls and mostly right angles, so snap nearly horizontal/vertical segments to exactly horizontal/vertical.
- Ignore furniture, text, dimensions, hatching, arrows, grid and stray marks.
- t: estimated wall thickness class, "ext" for thick outer walls, "int" for thin inner walls.
- ops: door and window openings that sit in a wall: centre point (0..1000), kind "door" or "window", and width in the same 0..1000 units.
If you see no walls, return empty lists.`;
  const schema = { type: 'OBJECT', properties: {
    walls: { type: 'ARRAY', items: { type: 'OBJECT', properties: { p: { type: 'ARRAY', items: { type: 'NUMBER' } }, t: { type: 'STRING', enum: ['ext', 'int'] } }, required: ['p'] } },
    ops: { type: 'ARRAY', items: { type: 'OBJECT', properties: { x: { type: 'NUMBER' }, y: { type: 'NUMBER' }, k: { type: 'STRING', enum: ['door', 'window'] }, w: { type: 'NUMBER' } }, required: ['x', 'y', 'k'] } } }, required: ['walls'] };
  const call = model => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/png', data: img } }, { text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.1 } }) });
  const L = env.GEMINI_MODEL ? [env.GEMINI_MODEL] : await geminiModels(env);
  let r = null;
  for (const m of L.slice(0, 4)) { r = await call(m); if (r.ok || ![404, 429, 500, 502, 503, 504, 524].includes(r.status)) break; if (r.status === 404 && !env.UKEY) MODELS = null; }
  if (!r) return { error: 'nomodel' };
  if (!r.ok) return { error: 'gemini ' + r.status, detail: clip(await r.text().catch(() => ''), 300) };
  const g = await r.json();
  let o; try { o = JSON.parse(((((g.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('')); } catch (e) { return { error: 'parse' }; }
  const n = v => Math.max(0, Math.min(1000, +v || 0));
  const walls = (o.walls || []).slice(0, 120).map(w => ({ p: (w.p || []).slice(0, 200).map(n), t: w.t === 'int' ? 'int' : 'ext' })).filter(w => w.p.length >= 4 && w.p.length % 2 === 0);
  const ops = (o.ops || []).slice(0, 80).map(q => ({ x: n(q.x), y: n(q.y), k: q.k === 'window' ? 'window' : 'door', w: Math.max(5, Math.min(400, +q.w || 40)) }));
  return { walls, ops };
}
async function iaMaterial(img, j, env) {
  const K = ['stack', 'bond', 'third', 'herring', 'basket', 'plank', 'stone', 'pebble', 'hex', 'terrazzo', 'lines'];
  const D = ['none', 'grain', 'dots', 'speckle', 'veins'];
  const prompt = `You help an architect turn a photo of a building material or surface into a hand-drawn hatch pattern for plan and elevation sketches.
Look at the photo and describe the repeating pattern of the material. Answer with:
- n: short ${j.lang === 'en' ? 'English' : 'Spanish'} name of the material (e.g. "Ladrillo rojo", "Deck de teca", "Piedra laja", "Porcelanato 60x60").
- k: the layout, one of: stack (pieces in a straight grid), bond (running bond, rows offset by half), third (rows offset by a third), herring (herringbone), basket (basket weave), plank (long boards with random end joints), stone (irregular stones / flagstone / rubble), pebble (round river stones / cobbles), hex (hexagonal tiles), terrazzo (chips in a matrix / granite / gravel), lines (parallel lines: siding, battens, corrugated, slats).
- w and h: typical real size in centimetres of one piece (w the long side, h the short side). For lines, w is the typical length of a piece and h the spacing between lines.
- j: joint or gap between pieces in centimetres (0 if none visible).
- rot: rotation of the pattern in degrees (0, 45, 90 or 135) as it would be laid.
- v: irregularity from 0 (perfectly regular) to 1 (very irregular).
- d: detail drawn inside each piece: none, grain (wood grain), dots, speckle (granite/terrazzo grains), veins (marble).
- why: one short sentence (${j.lang === 'en' ? 'English' : 'Spanish'}) about what you saw.
Use realistic construction sizes.`;
  const schema = { type: 'OBJECT', properties: { n: { type: 'STRING' }, k: { type: 'STRING', enum: K }, w: { type: 'NUMBER' }, h: { type: 'NUMBER' }, j: { type: 'NUMBER' }, rot: { type: 'NUMBER' }, v: { type: 'NUMBER' }, d: { type: 'STRING', enum: D }, why: { type: 'STRING' } }, required: ['n', 'k', 'w', 'h', 'j', 'rot', 'v', 'd'] };
  const call = model => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/png', data: img } }, { text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.2 } }) });
  const L = env.GEMINI_MODEL ? [env.GEMINI_MODEL] : await geminiModels(env);
  let r = null;
  for (const m of L.slice(0, 4)) { r = await call(m); if (r.ok || ![404, 429, 500, 502, 503, 504, 524].includes(r.status)) break; if (r.status === 404 && !env.UKEY) MODELS = null; }
  if (!r) return { error: 'nomodel' };
  if (!r.ok) return { error: 'gemini ' + r.status, detail: clip(await r.text().catch(() => ''), 300) };
  const g = await r.json();
  let o; try { o = JSON.parse(((((g.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('')); } catch (e) { return { error: 'parse' }; }
  const num = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
  return { mat: { n: clip(o.n, 40), k: K.includes(o.k) ? o.k : 'bond', w: num(o.w, 1, 400, 30), h: num(o.h, .5, 400, 15), j: num(o.j, 0, 10, 1), rot: num(o.rot, 0, 359, 0), v: num(o.v, 0, 1, .2), d: D.includes(o.d) ? o.d : 'none', why: clip(o.why || '', 160) } };
}
