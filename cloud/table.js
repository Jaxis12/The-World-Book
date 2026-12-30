// The live tables: one room for each campaign, kept by a Durable Object. room.js is copied from the table's own folder (to_site.mjs there): don't change it here.
// The way in: the page asks for a pass with the person's code (POST /t/<game>/<campaign>, worker.js says who they are there), and brings that pass along when it connects.
// A pass is good for a minute, for one room and one seat. It travels as a WebSocket protocol, never in an address, and nobody can make one without the server's secret.
import { Room } from './room.js';

const GOOD = 60000, enc = new TextEncoder();
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const key = env => { if (!env.MASTER_CODE) throw new Error('MASTER_CODE is missing'); return crypto.subtle.importKey('raw', enc.encode(`table|${env.MASTER_CODE}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); };
export async function pass(env, room, seat, now = Date.now()) { const t = b64(enc.encode(JSON.stringify({ room, seat, until: now + GOOD }))); return `${t}.${b64(new Uint8Array(await crypto.subtle.sign('HMAC', await key(env), enc.encode(t))))}`; }
async function read(env, room, text, now = Date.now()) {
  const [t, s] = String(text || '').split('.'); if (!t || !s || text.length > 1500) return null;
  try { if (!await crypto.subtle.verify('HMAC', await key(env), un64(s), enc.encode(t))) return null; const o = JSON.parse(new TextDecoder().decode(un64(t))); return o.room === room && o.until > now ? o.seat : null; } catch { return null; }
}
/** Somebody connects. Only from the site itself, and only with a pass: without one no room is even woken. */
export async function enter(req, env, room, fromSite) {
  if (!fromSite) return new Response('Not from here', { status: 403 }); if (req.headers.get('Upgrade') !== 'websocket') return new Response('This is a live table', { status: 426 });
  const said = (req.headers.get('Sec-WebSocket-Protocol') || '').split(',').map(x => x.trim()), seat = said[0] === 'worldbook' ? await read(env, room, said[1]) : null; if (!seat) return new Response('That pass is no good', { status: 401 });
  const h = new Headers(req.headers); h.set('X-Seat', encodeURIComponent(JSON.stringify(seat))); return env.TABLES.get(env.TABLES.idFromName(room)).fetch(new Request(req, { headers: h }));
}
export class Table extends Room { fetch(req) { return super.fetch(req, JSON.parse(decodeURIComponent(req.headers.get('X-Seat'))), { headers: { 'Sec-WebSocket-Protocol': 'worldbook' } }); } }
