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
export default {
  async fetch(req, env) {
    ENV = env;
    const u = new URL(req.url), o = req.headers.get('Origin') || '';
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

// ---------- Revisión en vivo: una sala por revisión ----------
const clip = (s, n) => String(s || '').slice(0, n);
export class Sala extends DurableObject {
  peers() { return this.ctx.getWebSockets().map(w => w.deserializeAttachment()).filter(Boolean); }
  send(msg, except) { const s = typeof msg === 'string' ? msg : JSON.stringify(msg); for (const w of this.ctx.getWebSockets()) { if (w !== except) try { w.send(s); } catch (e) {} } }
  async fetch(req) {
    const u = new URL(req.url);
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
  async webSocketClose(ws) { this.leave(ws); try { ws.close(); } catch (e) {} }
  async webSocketError(ws) { this.leave(ws); }
  leave(ws) { this.send({ t: 'peers', list: this.ctx.getWebSockets().filter(w => w !== ws).map(w => w.deserializeAttachment()).filter(Boolean) }, ws); }
}
