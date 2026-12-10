// Cieloroto · servicio en la nube (Cloudflare Workers, plan gratis)
//  1) Avisos (Web Push) para Gotero: POST /  → cifra y entrega notificaciones.
//  2) Revisión en vivo: GET /sala/<id> (WebSocket) → todos los que tienen abierta la misma revisión
//     ven cursores, trazos y comentarios de los demás al instante. Cada sala es un Durable Object.
// La llave privada de avisos NO está aquí: se guarda como Secret "VAPID_PRIVATE_JWK" en Cloudflare.
import { DurableObject } from 'cloudflare:workers';
const VAPID_PUBLIC = 'BKSkbU70DUyOnEQSrsSAIjkMwGoYORxaToC-TuQsBKKNf_y-DVTfxlQESqRyMeECOImponLYzG5gnyHL4isBdok';
const APP_ORIGIN = 'https://app.cielorotocr.com';
const OLD_ORIGIN = 'https://procurement-cielo.github.io'; // dirección anterior, mientras todos se mudan
const APP_KEY = 'YuDIqZktTUJGRe7gPGg8BZQf';
const SUBJECT = 'https://app.cielorotocr.com/';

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
const cors = o => ({ 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : 'null', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-CR-Key', 'Access-Control-Max-Age': '86400' });

const ORIGINS = [APP_ORIGIN, OLD_ORIGIN];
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
  async fetch(req, env) {
    ENV = env;
    const u = new URL(req.url), o = req.headers.get('Origin') || '';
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
      if (!ORIGINS.includes(o) || u.searchParams.get('k') !== APP_KEY || !/^[A-Za-z0-9]{20,80}$/.test(st)) return new Response('no', { status: 403, headers: cors(o) });
      const r = await env.SALAS.get(env.SALAS.idFromName('oa-' + st)).fetch(new Request('https://x/oauth/get'));
      return new Response(r.body, { status: r.status, headers: { ...cors(o), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    }
    // Gmail → Gotero: Gemini reads the emails a person sends from their own inbox and proposes tasks
    if (u.pathname === '/ia/correos') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== 'POST' || !ORIGINS.includes(o) || req.headers.get('X-CR-Key') !== APP_KEY) return new Response('no', { status: 403, headers: cors(o) });
      const H = { ...cors(o), 'Content-Type': 'application/json' };
      if (!env.GEMINI_KEY) return new Response(JSON.stringify({ error: 'nokey' }), { status: 503, headers: H });
      let j; try { j = await req.json(); } catch (e) { return new Response('{"error":"bad"}', { status: 400, headers: H }); }
      return new Response(JSON.stringify(await iaCorreos(j, env)), { headers: H });
    }
    const m = u.pathname.match(/^\/sala\/([A-Za-z0-9_-]{1,80})$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
      if (!ORIGINS.includes(o) || u.searchParams.get('k') !== APP_KEY) return new Response('no', { status: 403 });
      return env.SALAS.get(env.SALAS.idFromName(m[1])).fetch(req);
    }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
    if (req.method === 'GET') return new Response('Cieloroto avisos: OK' + (env.VAPID_PRIVATE_JWK ? '' : ' (falta el Secret VAPID_PRIVATE_JWK)'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (req.method !== 'POST' || !ORIGINS.includes(o) || req.headers.get('X-CR-Key') !== APP_KEY) return new Response('no', { status: 403, headers: cors(o) });
    if (!env.VAPID_PRIVATE_JWK) return new Response('falta VAPID_PRIVATE_JWK', { status: 500, headers: cors(o) });
    let j; try { j = await req.json(); } catch (e) { return new Response('bad json', { status: 400, headers: cors(o) }); }
    const subs = (j.subs || []).filter(s => s && /^https:\/\//.test(s.endpoint) && s.keys && s.keys.p256dh && s.keys.auth).slice(0, 20);
    const payload = JSON.stringify({ title: String(j.title || 'Cieloroto').slice(0, 120), body: String(j.body || '').slice(0, 400), tag: String(j.tag || '').slice(0, 80), url: String(j.url || '#tareas').slice(0, 200) });
    const out = await Promise.all(subs.map(s => sendOne(s, payload).catch(() => 0)));
    // 404/410 = that device unsubscribed; the app removes it
    return new Response(JSON.stringify({ ok: true, status: out, gone: subs.filter((s, i) => out[i] === 404 || out[i] === 410).map(s => s.endpoint) }), { headers: { ...cors(o), 'Content-Type': 'application/json' } });
  }
};

// ---------- Correos → tareas (Gemini) ----------
// Google retires models often: ask which ones this key can use and prefer the newest Flash (not Pro: free tier is small)
let MODELS = null, MODELS_AT = 0;
async function geminiModels(env) {
  if (MODELS && Date.now() - MODELS_AT < 6 * 3600e3) return MODELS;
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': env.GEMINI_KEY } });
    const j = await r.json();
    const ok = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => String(m.name).replace(/^models\//, ''))
      .filter(n => /^gemini-[\d.]+-flash/.test(n) && !/image|tts|audio|live|thinking|exp|embedding|8b/.test(n));
    const ver = n => parseFloat((n.match(/^gemini-([\d.]+)/) || [])[1] || 0);
    const score = n => ver(n) * 100 - (/lite/.test(n) ? 30 : 0) - (/preview/.test(n) ? 5 : 0) - (/-\d{3,}$|-\d{2}-\d{4}$/.test(n) ? 1 : 0);
    ok.sort((a, b) => score(b) - score(a));
    if (ok.length) { MODELS = ok; MODELS_AT = Date.now(); return ok; }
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
Proyectos del estudio: ${(j.projects || []).slice(0, 40).map(p => clip(p, 60)).join('; ') || '—'}.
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
  for (const m of L.slice(0, 4)) { r = await call(m); if (r.ok || ![404, 429, 500, 502, 503, 504, 524].includes(r.status)) break; if (r.status === 404) MODELS = null; }
  if (!r) return { error: 'nomodel' };
  if (!r.ok) return { error: 'gemini ' + r.status, detail: clip(await r.text().catch(() => ''), 300) };
  const g = await r.json();
  let out; try { out = JSON.parse(((((g.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('')); } catch (e) { return { error: 'parse' }; }
  const ok = new Set(mails.map(m => m.id));
  return { items: (out.items || []).filter(x => x && ok.has(x.id)).map(x => ({ id: x.id, accion: !!x.accion, tarea: clip(x.tarea, 120), para: ids.includes(String(x.para || '').toLowerCase().trim()) ? String(x.para).toLowerCase().trim() : '', fecha: /^\d{4}-\d{2}-\d{2}$/.test(x.fecha || '') ? x.fecha : '', proyecto: clip(x.proyecto, 80), motivo: clip(x.motivo, 200) })) };
}

// ---------- Revisión en vivo: una sala por revisión ----------
const clip = (s, n) => String(s || '').slice(0, n);
export class Sala extends DurableObject {
  peers() { return this.ctx.getWebSockets().map(w => w.deserializeAttachment()).filter(Boolean); }
  send(msg, except) { const s = typeof msg === 'string' ? msg : JSON.stringify(msg); for (const w of this.ctx.getWebSockets()) { if (w !== except) try { w.send(s); } catch (e) {} } }
  async fetch(req) {
    const u = new URL(req.url);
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
  async alarm() { await this.ctx.storage.deleteAll(); }
  async webSocketClose(ws) { this.leave(ws); try { ws.close(); } catch (e) {} }
  async webSocketError(ws) { this.leave(ws); }
  leave(ws) { this.send({ t: 'peers', list: this.ctx.getWebSockets().filter(w => w !== ws).map(w => w.deserializeAttachment()).filter(Boolean) }, ws); }
}
