// Playing together: pointing, measuring, emoji, a raised hand, who is talking, the music link, clocks, drawings and what somebody is thinking of playing. room.mjs keeps it and passes it on.
// Two kinds: a sign is seen once and never saved (signal), the rest stays until somebody takes it away (settle, ink).
import { No } from './rules.js'; import { COLORS, EMOJI, PENS } from './signs.js';
export const SIGNS = new Set(['ping', 'ruler', 'emoji', 'aim']), KEPT = new Set(['hand', 'cast', 'uncast', 'speak', 'jam', 'clock', 'unclock', 'tick', 'pens', 'castpic']), INK = new Set(['draw', 'undraw']);
export { COLORS, EMOJI, PENS };
const no = t => { throw new No(t); }, str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), id8 = () => crypto.randomUUID().slice(0, 8), isDm = w => w.role === 'dm', num = Number.isFinite, whole = Number.isInteger, PIC = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const points = (l, most) => (Array.isArray(l) && l.length >= 2 && l.length <= most && l.length % 2 === 0 && l.every(v => num(v) && v > -50 && v < 1000) ? l.map(v => Math.round(v * 100) / 100) : no('That didn’t come through. Try again.'));
export const freshParty = () => ({ hands: [], cast: [], now: null, jam: '', clocks: [], pens: true });
/** A Spotify link and nothing else: players will click it. Answers the address, '' for none. */
export function jamOf(t) {
  const s = String(t ?? '').trim(); if (!s) return ''; let u; try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return no('That isn’t a link.'); }
  if (!['open.spotify.com', 'spotify.link', 'spotify.app.link'].includes(u.hostname.toLowerCase()) || u.username || u.password || u.port) no('That isn’t a Spotify link. In Spotify: start a Jam, then copy its link.'); u.protocol = 'https:'; return u.href.slice(0, 400);
}
/** Seen once. api: { fig(id): the figure or nothing, seen(f): do the players see it, floors(): the floors the players know }. Answers { o: the message, dm: only for the DM }. */
export function signal(who, m, api) {
  const from = { by: who.id, name: who.name, ...(isDm(who) ? { dm: true } : {}) }, level = str(m.level, 60), hid = isDm(who) && !api.floors().includes(level);
  if (m.t === 'ping') return { o: { t: 'ping', ...from, at: points(m.at, 2), level, ...(m.pull && isDm(who) ? { pull: true } : {}) }, dm: hid };
  if (m.t === 'ruler') return { o: { t: 'ruler', ...from, p: points(m.p, 40), level }, dm: hid };
  const f = m.id ? api.fig(String(m.id)) : null; if (f && !isDm(who) && f.owner !== who.id) no('That isn’t your figure.');
  if (m.t === 'emoji') { if (!EMOJI.includes(m.e)) no('There’s no such picture.'); return { o: { t: 'emoji', ...from, e: m.e, ...(f ? { id: f.id } : {}) }, dm: !!f && !api.seen(f) }; }
  if (!f || isDm(who)) return null;      // what the DM is thinking of stays with the DM
  return { o: { t: 'aim', ...from, id: f.id, ...(m.what ? { what: str(m.what, 60), cost: str(m.cost, 40), text: str(m.text, 400) } : {}) }, dm: !!f.plan?.hide };      // whoever hides their plan hides this too
}
/** Something that stays. api: { keep(k, v), get(k), tell(o) }. Answers whether it changed. */
export function settle(p, who, m, api) {
  const boss = () => { if (!isDm(who)) no('Only the DM can do that.'); }, one = l => l.find(x => x.id === m.id) || no('That isn’t there any more.');
  if (m.t === 'hand') { const id = isDm(who) && whole(m.of) ? m.of : who.id, was = p.hands.some(x => x.id === id), on = m.on && id === who.id; if (on === was) return false; p.hands = on ? [...p.hands, { id, name: who.name }] : p.hands.filter(x => x.id !== id); return true; }
  if (m.t === 'castpic') { if (!isDm(who) && p.now !== m.id) no('That isn’t there any more.'); const c = one(p.cast); api.tell({ t: 'castpic', id: c.id, pic: api.get(`cast:${c.id}`).pic || '' }); return false; }
  boss();
  if (m.t === 'cast') {
    const name = str(m.name, 60) || no('Give them a name first.'), pic = m.pic ? String(m.pic) : ''; if (pic && (pic.length > 60000 || !PIC.test(pic))) no('That picture is too big.'); const old = p.cast.find(x => x.key && x.key === str(m.key, 120)), c = old || { id: id8(), key: str(m.key, 120) }; c.name = name; if (m.shop !== undefined) { const at = str(m.shop?.page, 1500); if (at.startsWith('#/')) c.shop = { name: str(m.shop.name, 80) || 'The shop', page: at }; else delete c.shop; } if (pic || !old) { c.pic = !!pic; c.v = (c.v || 0) + 1; api.keep(`cast:${c.id}`, pic ? { pic } : undefined); } if (!old) { if (p.cast.length >= 60) no('That’s 60 people. Take somebody away first.'); p.cast.push(c); } if (m.speak) p.now = c.id; return true;
  }
  if (m.t === 'uncast') { const c = one(p.cast); p.cast = p.cast.filter(x => x !== c); if (p.now === c.id) p.now = null; api.keep(`cast:${c.id}`, undefined); return true; }
  if (m.t === 'speak') { const to = m.id ? one(p.cast).id : null; if (p.now === to) return false; p.now = to; return true; }
  if (m.t === 'jam') { const u = jamOf(m.url); if (u === p.jam) return false; p.jam = u; return true; }
  if (m.t === 'pens') { p.pens = !!m.on; return true; }
  if (m.t === 'clock') {      // a clock with parts to fill, or a timer that runs down
    const secs = Number(m.secs) || 0, of = Number(m.of) || 0, name = str(m.name, 60) || (secs ? 'Timer' : 'Clock'); if (secs ? !(whole(secs) && secs >= 5 && secs <= 86400) : !(whole(of) && of >= 2 && of <= 20)) no(secs ? 'A timer runs from 5 seconds to a day.' : 'A clock has 2 to 20 parts.'); if (p.clocks.length >= 12) no('That’s 12 clocks. Take one away first.');
    p.clocks.push({ id: id8(), name, ...(secs ? { secs, left: secs } : { of, n: 0 }), ...(m.hid ? { hid: true } : {}) }); return true;
  }
  if (m.t === 'unclock') { const c = one(p.clocks); p.clocks = p.clocks.filter(x => x !== c); return true; }
  if (m.t === 'tick') {
    const c = one(p.clocks), now = Date.now(); if ('hid' in m) { if (m.hid) c.hid = true; else delete c.hid; return true; } if (c.of) { const n = Math.max(0, Math.min(c.of, c.n + (m.by < 0 ? -1 : 1))); if (n === c.n) return false; c.n = n; return true; }
    if (m.do === 'start' && !c.end) { c.end = now + (c.left || c.secs) * 1000; delete c.left; return true; } if (m.do === 'stop' && c.end) { c.left = Math.max(0, Math.round((c.end - now) / 1000)); delete c.end; return true; } if (m.do === 'again') { c.left = c.secs; delete c.end; return true; } return false;
  }
  return false;
}
/** What one person gets of all that. */
export const partyFor = (p, who) => { const c = p.cast.find(x => x.id === p.now); return { t: 'party', at: Date.now(), hands: p.hands, now: c ? { id: c.id, name: c.name, pic: c.pic, v: c.v, ...(c.shop ? { shop: c.shop } : {}) } : null, jam: p.jam, pens: p.pens, clocks: p.clocks.filter(x => isDm(who) || !x.hid), ...(isDm(who) ? { cast: p.cast } : {}) }; };
/** Drawing on one board. l: its strokes, changed in place. Answers what changed: { add, gone }. */
export function ink(l, who, m, pens) {
  if (m.t === 'draw' && m.k === 'flag') {      // a marked spot with a few words, for everybody; the pens have nothing to do with it
    const text = str(m.text, 120) || no('Write a few words for the flag first.'), s = { id: id8(), by: who.id, name: str(who.name, 40), k: 'flag', c: COLORS[0], w: 2, level: str(m.level, 60), p: points(m.p, 2), text, ...(m.own && isDm(who) ? { own: true } : {}) }; if (l.filter(x => x.k === 'flag').length >= 40) no('That’s 40 flags on this map. Take one away first.'); l.push(s); return { add: [s], gone: [] };
  }
  if (m.t === 'draw') {
    if (!isDm(who) && !pens) no('The DM has put the pens away for now.'); const k = PENS.includes(m.k) ? m.k : no('There’s no such pen.'), s = { id: id8(), by: who.id, k, c: COLORS.includes(m.c) ? m.c : COLORS[0], w: [1, 2, 4].includes(m.w) ? m.w : 2, level: str(m.level, 60), p: points(m.p, k === 'pen' ? 600 : 4), ...(m.own && isDm(who) ? { own: true } : {}) }; if (s.p.length < 4) no('That was too short to draw.'); l.push(s); return { add: [s], gone: l.length > 300 ? l.filter(x => x.k !== 'flag').slice(0, l.length - 300).map(x => { l.splice(l.indexOf(x), 1); return x.id; }) : [] };
  }
  const mine = x => isDm(who) || x.by === who.id, off = m.all ? l.filter(x => x.k !== 'flag' && (isDm(who) || x.by === who.id) && (!('level' in m) || x.level === str(m.level, 60))) : l.filter(x => x.id === m.id); if (!m.all && off.length && !off.every(mine)) no('Somebody else drew that.'); for (const x of off) l.splice(l.indexOf(x), 1); return { add: [], gone: off.map(x => x.id) };
}
/** The strokes one person may have: the DM's private ones, and floors nobody has found, stay away from players. */
export const inkFor = (l, who, floors) => l.filter(s => isDm(who) || !s.own && floors.includes(s.level));
