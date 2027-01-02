// The sound board on the server: which boards and files a campaign has, what is going on now, and who may change it. The sounds and the page: sounds.mjs.
import { No } from './rules.js'; import { SKIES } from './sky.js'; import { SOUNDS, STARTERS, TONES } from './sounds.js';
export const NOISE = new Set(['noise', 'loop', 'hush', 'decks', 'soundfile', 'soundgone', 'soundbody']);
const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), no = t => { throw new No(t); }, AUDIO = /^data:audio\/[a-z0-9.+-]{1,30}(;codecs=[a-z0-9.]{1,20})?;base64,[A-Za-z0-9+/=]+$/, lim = v => Math.max(0, Math.min(1, Number.isFinite(Number(v)) ? Number(v) : 1));
export const freshSound = () => ({ decks: structuredClone(STARTERS), files: [], on: {} });
const known = (q, s) => Object.hasOwn(SOUNDS, s) || q.files.some(f => f.id === s);
/** A deck as it may be kept. What a button can't do is left out. */
export function deckOf(q, d) {
  const step = x => { const k = x?.k, s = x?.s; return ['play', 'on', 'off'].includes(k) ? (known(q, s) ? { k, s } : null) : k === 'hush' ? { k } : k === 'sky' ? (s === '' || Object.hasOwn(SKIES, s) ? { k, s } : null) : k === 'wait' ? { k, s: Math.max(.5, Math.min(30, Number(s) || 1)) } : k === 'line' ? (str(s, 300) ? { k, s: str(s, 300) } : null) : null; };
  return { id: str(d?.id, 20).replace(/[^\w-]/g, '') || no('That isn’t a sound board.'), name: str(d.name, 40) || 'Sound board', pads: Array.from({ length: 12 }, (_, i) => { const p = d.pads?.[i]; return p ? { n: str(p.n, 30), i: str(p.i, 12), c: TONES.includes(p.c) ? p.c : TONES[6], d: (Array.isArray(p.d) ? p.d : []).slice(0, 8).map(step).filter(Boolean) } : null; }) };
}
/** One message, on the server. api: { keep, get, tell, all(o): to everybody }. Answers whether what stays has changed. */
export function noise(q, who, m, api) {
  if (m.t === 'soundbody') { const f = q.files.find(x => x.id === m.id) || no('That sound isn’t there any more.'); api.tell({ t: 'soundbody', id: f.id, src: api.get(`snd:${f.id}`).src || '' }); return false; }
  if (who.role !== 'dm') no('Only the DM can do that.'); const s = String(m.s ?? '');
  if (m.t === 'noise') { if (!known(q, s)) no('That sound isn’t there any more.'); api.all({ t: 'noise', s }); return false; }
  if (m.t === 'loop') { if (!known(q, s)) no('That sound isn’t there any more.'); if (!!m.on === Object.hasOwn(q.on, s)) return false; if (m.on) { if (Object.keys(q.on).length >= 8) no('Eight sounds are going already. Stop one first.'); q.on[s] = lim(m.v ?? 1); } else delete q.on[s]; return true; }
  if (m.t === 'hush') { q.on = {}; api.all({ t: 'noise', s: '' }); return true; }
  if (m.t === 'decks') { const l = Array.isArray(m.decks) ? m.decks : []; if (!l.length) no('Keep at least one sound board.'); if (l.length > 12) no('That’s 12 sound boards. Take one away first.'); const d = l.map(x => deckOf(q, x)); if (new Set(d.map(x => x.id)).size !== d.length) no('That didn’t come through. Try again.'); q.decks = d; return true; }
  if (m.t === 'soundfile') { const src = String(m.src ?? ''), name = str(m.name, 40) || 'My sound'; if (src.length > 1.4e6) no('That sound is too big. Keep it under 1 MB.'); if (!AUDIO.test(src)) no('That isn’t a sound I can play.'); if (q.files.length >= 24) no('That’s 24 sounds of your own. Take one away first.'); const id = `f${crypto.randomUUID().slice(0, 8)}`; api.keep(`snd:${id}`, { src }); q.files.push({ id, name, ...(m.long ? { long: true } : {}) }); return true; }
  if (m.t === 'soundgone') { const f = q.files.find(x => x.id === m.id) || no('That sound isn’t there any more.'); q.files = q.files.filter(x => x !== f); delete q.on[f.id]; api.keep(`snd:${f.id}`, undefined); q.decks = q.decks.map(d => deckOf(q, d)); return true; }
  return false;
}
/** What one person gets of it: players only what is going on now. */
export const soundFor = (q, who) => ({ t: 'sound', on: q.on, ...(who.role === 'dm' ? { decks: q.decks, files: q.files } : {}) });
