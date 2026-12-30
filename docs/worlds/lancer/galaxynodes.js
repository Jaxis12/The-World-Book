// What stands on a campaign's star map, and who gets to see it. No drawing in here: galaxy.js (pages), galaxymap.js (the hologram), beginnings.js (ready bubbles)
// and galaxytable.js (crew and journal) work through it, and tests/test_ln_galaxy.mjs checks it.
//
// node { name, kind, up (inside which node), x, y (0-100 of its level), text (for the players once it's shown), ref?, pic?, done? }. Missions aren't copied:
// a mission's own item (missionskit.js) is its pin, inside d.node, at d.x and d.y. link { a, b, label, want (who may see it, when both ends are seen), sh (worked out: weave) }.
// secret(node): text (only the game master's words), ref (an entry of a hidden pack), from (the Beginning or adventure it came with),
//   leads: [{ id, to, when: 'now' | 'done' | 'asked' | 'hand', asks? }], fired: [ids of leads that did their work, so that hiding something again lasts].
// THE RULE: everything starts hidden. One press shows one thing: never what's inside it, never what it leads to unless a lead says so, and nothing in or tied to a hidden thing.
import { book, newId } from '../../js/shared/saved.js';
import { G, LINK, LN, get, nameOf, slug } from './data.js';
import { act, campOf, camps, change, chars, isGm, items, me, onAct, removeCamp, saveChar, secret, secretOf, seeFor, settle, share, table } from './store.js';

/** holds: other things can stand inside it, and opening it goes in. */
export const KINDS = {
  world: { one: 'World', many: 'Worlds', holds: true }, theater: { one: 'Theater', many: 'Theaters', holds: true }, place: { one: 'Place', many: 'Places', holds: true },
  person: { one: 'Person', many: 'People' }, faction: { one: 'Faction', many: 'Factions' }, mission: { one: 'Mission', many: 'Missions' }, note: { one: 'Note', many: 'Notes' },
};
export const WHEN = { now: 'as soon as this is shown', done: 'when this is done', asked: 'when the crew writes in the journal that they look for it', hand: 'only when I press Show' };
const list = v => (Array.isArray(v) ? v : []), J = JSON.stringify;

// ------------------------------------------------------------------ reading
/** Whether somebody besides its owner gets it, as things are now. */
export const open = i => Array.isArray(i?.see) && i.see.some(n => n !== i.owner);
const shape = i => { const m = i.d.t === 'mission'; return { id: i.id, owner: i.owner, see: i.see, t: i.d.t, d: i.d, kind: m ? 'mission' : KINDS[i.d.kind] ? i.d.kind : 'note', name: String(i.d.name || (m ? 'A mission' : 'No name yet')), up: String((m && i.d.node) || i.d.up || ''), text: String((m ? i.d.brief : i.d.text) || ''), x: num(i.d.x), y: num(i.d.y), done: m ? i.d.state === 'done' : !!i.d.done }; };
const num = v => (Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : null);
/** The map as one person gets it: { by, kids(id), links, path(id) }. as somebody else: only what the server would send them. A thing whose place they don't have stands among the stars. */
export function mapOf(camp, as = me(), b = book) {
  const got = i => as === b.me() || i.owner === as || (Array.isArray(i.see) && i.see.includes(as)), all = [...items('node', camp.id, b), ...items('mission', camp.id, b).filter(i => !i.d.series)].filter(got).map(shape), by = new Map(all.map(n => [n.id, n])), kids = new Map();
  for (const n of all) if (n.up && !by.has(n.up)) n.up = '';
  for (const n of all) { const seen = new Set([n.id]); let at = n.up; while (at && !seen.has(at)) { seen.add(at); at = by.get(at).up; } if (at === n.id && [...seen].sort()[0] === n.id) n.up = ''; }      // two people put them inside each other: one comes out
  for (const n of all.sort((p, q) => p.id.localeCompare(q.id))) { if (!kids.has(n.up)) kids.set(n.up, []); kids.get(n.up).push(n); }
  for (const l of kids.values()) for (const n of l) if (n.x === null || n.y === null) Object.assign(n, freeSpot(l.filter(o => o !== n && o.x !== null && o.y !== null), n.id));
  const path = id => { const out = []; let n = by.get(id); while (n) { out.unshift(n); n = by.get(n.up); } return out; };
  return { by, all, kids: id => kids.get(id || '') || [], path, links: items('link', camp.id, b).filter(i => got(i) && by.has(i.d.a) && by.has(i.d.b)) };
}
/** Everything inside a node, however deep. */
export const below = (M, id) => M.kids(id).flatMap(k => [k, ...below(M, k.id)]);
/** The strings to draw on a level: from what stands there, or stands in it, to something else there. */
export function linesOn(M, level) {
  const here = new Set(M.kids(level).map(n => n.id)), rep = id => M.path(id).find(n => here.has(n.id))?.id, out = new Map();
  for (const l of M.links) { const a = rep(l.d.a), b = rep(l.d.b); if (!a || !b || a === b) continue; const k = [a, b].sort().join(); if (out.has(k)) out.get(k).l.push(l); else out.set(k, { a, b, l: [l] }); } return [...out.values()];
}
/** The hidden thing a node stands in, if there is one: until that is shown, nobody gets the node either. */
export const hiddenIn = (M, id) => M.path(id).slice(0, -1).reverse().find(n => !open(n)) || null;

// ------------------------------------------------------------------ where things stand. Ours: the books print no positions
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return (h ^ (h >>> 15)) >>> 0; };
/** Always the same spot for the same id. */
export const homeOf = id => ({ x: 6 + (hash(id) % 1000) / 1000 * 84, y: 6 + (hash(`${id}/y`) % 1000) / 1000 * 88 });
/** A free spot among what's already on a level. Names are wide, so a step sideways counts for less than one up or down. */
export function freeSpot(sibs, seed = '') {
  let best = null, top = -Infinity; const n = hash(seed);
  for (let x = 8; x <= 84; x += 4) for (let y = 10; y <= 90; y += 5) { const near = sibs.length ? Math.min(...sibs.map(s => Math.hypot((s.x - x) * .55, s.y - y))) : 30, s = Math.min(near, 26) - Math.hypot((x - 46) * .5, y - 45) * .12 + ((n ^ (x * 977 + y * 131)) % 97) / 97 * 1.5; if (s > top) { top = s; best = { x, y }; } }
  return best;
}
/** Puts names beside their dots so that they don't run into each other, by moving things a little. l: [{ id, x, y (0-100), w, h (the name, in pixels) }].
 *  Gives { id: { x, y (pixels), side: 'r' | 'l' | 'b' } }. The same l and size always give the same answer. */
export function fit(l, W, H, { under = false, dot = 44, gap = 7 } = {}) {
  const half = dot / 2, box = p => (under ? { l: p.x - Math.max(half, p.w / 2), r: p.x + Math.max(half, p.w / 2), t: p.y - half, b: p.y + half + p.h } : p.side === 'l' ? { l: p.x - half - p.w, r: p.x + half, t: p.y - Math.max(half, p.h / 2), b: p.y + Math.max(half, p.h / 2) } : { l: p.x - half, r: p.x + half + p.w, t: p.y - Math.max(half, p.h / 2), b: p.y + Math.max(half, p.h / 2) });
  const ps = [...l].sort((a, b) => a.id.localeCompare(b.id)).map(n => ({ id: n.id, w: n.w, h: n.h, x: n.x / 100 * W, y: n.y / 100 * H, side: under ? 'b' : 'r' }));
  const keep = p => { const b = box(p); if (b.l < 2) p.x += 2 - b.l; else if (b.r > W - 2) p.x -= b.r - W + 2; if (b.t < 2) p.y += 2 - b.t; else if (b.b > H - 2) p.y -= b.b - H + 2; };
  const over = (p, q) => { const a = box(p), b = box(q), x = Math.min(a.r, b.r) - Math.max(a.l, b.l) + gap, y = Math.min(a.b, b.b) - Math.max(a.t, b.t) + gap; return x > 0 && y > 0 ? [x, y] : null; }, load = p => ps.reduce((s, q) => { const o = q !== p && over(p, q); return s + (o ? o[0] * o[1] : 0); }, 0) + (() => { const b = box(p); return Math.max(0, 2 - b.l, b.r - W + 2) * 60; })();
  if (!under) for (let i = 0; i < 2; i++) for (const p of ps) { p.side = 'r'; const r = load(p); if (r) { p.side = 'l'; if (load(p) >= r) p.side = 'r'; } }
  for (const p of ps) keep(p);
  for (let i = 0, hit = true; hit && i < 400; i++) { hit = false; for (let j = 0; j < ps.length; j++) for (let k = j + 1; k < ps.length; k++) { const p = ps[j], q = ps[k], o = over(p, q); if (!o) continue; hit = true; const a = box(p), b = box(q); if (o[1] <= o[0] || i > 250) { const s = (a.t + a.b <= b.t + b.b ? 1 : -1) * (o[1] / 2 + .5); p.y -= s; q.y += s; } else { const s = (a.l + a.r <= b.l + b.r ? 1 : -1) * (o[0] / 2 + .5); p.x -= s; q.x += s; } keep(p); keep(q); } }
  return Object.fromEntries(ps.map(p => [p.id, { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, side: p.side }]));
}

// ------------------------------------------------------------------ writing
/** Saves many things of a campaign at once, all hidden. l: [{ id, t, d }] */
export const many = (camp, l, b = book) => { if (l.length) b.put(l.map(({ id, t, d }) => ({ id, kind: 'a', see: 'none', d: { ...d, g: G, t, v: camp.id, sh: 'none' } })), { undo: false }); };
/** A new node, hidden. text: for the players once it's shown, gm: only for you. Returns its id. */
export function addNode(camp, d, gm = '', b = book) { const id = newId(), up = d.up || '', spot = num(d.x) === null ? freeSpot(mapOf(camp, b.me(), b).kids(up), id) : {}; many(camp, [{ id, t: 'node', d: { kind: 'place', text: '', ...d, up, ...spot } }], b); if (gm) secret(camp, id, { text: gm }, b); return id; }
/** Puts a node or a mission inside another ('' = among the stars), never inside itself. */
export function moveInto(camp, id, up, spot = null, b = book) {
  const M = mapOf(camp, b.me(), b), n = M.by.get(id); if (!n || n.owner !== b.me() || id === up || (up && (!M.by.has(up) || M.by.get(up).kind === 'mission')) || below(M, id).some(k => k.id === up)) return false;
  change(id, { [n.t === 'mission' ? 'node' : 'up']: up, ...(n.t === 'mission' && n.d.up ? { up: '' } : {}), ...(spot || freeSpot(M.kids(up).filter(k => k.id !== id), id)) }, { b }); sync(camp, b); return true;
}
/** Ties two things together, or changes a string there already is between them. want: 'none', 'crew' or people's numbers. */
export function tie(camp, a, b_, label = '', want = 'none', b = book) { if (a === b_) return ''; const had = items('link', camp.id, b).find(l => l.owner === b.me() && ((l.d.a === a && l.d.b === b_) || (l.d.a === b_ && l.d.b === a))), id = had?.id || newId(); if (had) change(id, { label, want }, { b }); else many(camp, [{ id, t: 'link', d: { a, b: b_, label, want } }], b); sync(camp, b); return id; }
/** A string goes to whoever sees both its ends, and only if it was shown itself. */
function weave(camp, b = book) {
  const all = table(camp), at = id => { const i = b.get(id); return i?.d?.v === camp.id ? i : null; }, gets = (i, n) => i.owner === n || (Array.isArray(i.see) && i.see.includes(n)), late = [];
  for (const l of items('link', camp.id, b)) { if (l.owner !== b.me()) continue; const want = l.d.want ?? l.d.sh, a = at(l.d.a), z = at(l.d.b), who = a && z && want !== 'none' ? all.filter(n => (want === 'crew' || list(want).includes(n) || n === camp.owner) && gets(a, n) && gets(z, n)) : [], sh = !who.some(n => n !== camp.owner) ? 'none' : who.length === all.length ? 'crew' : who.filter(n => n !== camp.owner); if (J(sh) !== J(l.d.sh) || l.d.want === undefined) late.push({ id: l.id, see: seeFor(camp, sh), d: { sh, want } }); }
  if (late.length) b.put(late, { undo: false });
}
/** Works out again who gets what. Call it after anything that shows, hides, moves or ties. */
export function sync(camp, b = book) { const c = campOf(camp.id, b) || camp; settle(c, b); weave(c, b); }
/** Shows a thing to the table ('crew') or to some, or hides it ('none'). What it leads to follows (sweep). Returns the names of what else came into view. */
export function show(camp, id, sh = 'crew', b = book) { share(camp, id, sh, b); sync(camp, b); return sh === 'none' ? [] : sweep(camp, b); }
/** A node is finished, or not after all. Missions are finished on the mission board. */
export function finish(camp, id, done = true, b = book) { change(id, { done }, { b }); return done ? sweep(camp, b) : []; }
/** Takes a node away. all: with everything inside it; otherwise that moves out to where the node stood. Missions are never deleted from here: they move out. */
export function removeNode(camp, id, all = false, b = book) {
  const M = mapOf(camp, b.me(), b), n = M.by.get(id); if (!n || n.t !== 'node' || n.owner !== b.me()) return; const gone = new Set([id, ...(all ? below(M, id).filter(k => k.t === 'node').map(k => k.id) : [])]), sibs = M.kids(n.up).filter(k => !gone.has(k.id)).map(k => ({ x: k.x, y: k.y }));
  for (const k of M.all) if (!gone.has(k.id) && gone.has(k.up) && k.owner === b.me()) { const s = freeSpot(sibs, k.id); sibs.push(s); change(k.id, { [k.t === 'mission' ? 'node' : 'up']: n.up, ...s }, { b }); }
  const l = [...gone, ...b.all('a').filter(i => i.owner === b.me() && i.d.g === G && i.d.v === camp.id && ((i.d.t === 'link' && (gone.has(i.d.a) || gone.has(i.d.b))) || (i.d.t === 'gm' && gone.has(i.d.of)))).map(i => i.id)];
  for (const i of b.all('a')) if (i.owner === b.me() && i.d.g === G && i.d.t === 'gm' && i.d.v === camp.id && list(i.d.leads).some(x => gone.has(x.to))) b.put({ id: i.id, d: { leads: i.d.leads.filter(x => !gone.has(x.to)) } }, { undo: false });
  if (gone.has(camp.d.theater)) change(camp.id, { theater: '' }, { b }); b.remove(l, { undo: false }); sync(camp, b);
}

// ------------------------------------------------------------------ the quest line
export const leadsOf = (id, b = book) => list(secretOf(id, b)?.leads);
/** "This leads to": one more, or another time for one there is. */
export function lead(camp, id, to, when = 'hand', asks = '', b = book) { const l = leadsOf(id, b), had = l.find(x => x.to === to), one = { id: newId(6), to, when, ...(asks ? { asks } : {}) }; if (id === to) return []; secret(camp, id, { leads: had ? l.map(x => (x === had ? one : x)) : [...l, one] }, b); return sweep(camp, b); }
export const unlead = (camp, id, to, b = book) => secret(camp, id, { leads: leadsOf(id, b).filter(x => x.to !== to) }, b);
const words = s => ` ${String(s || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
/** Does what's written ask for it? By its whole name, or one of the words the game master chose, never by a part of a word. */
export const asksFor = (said, name, asks = '') => { const t = words(said); return (asks ? asks.split(',') : [name, String(name).replace(/^the /i, '')]).some(a => words(a).trim().length > 2 && t.includes(words(a))); };
/** Shows what is due along the quest lines: only ever on the game master's own page, because the line is a secret. Each lead works once. Returns the names it showed. */
export function sweep(camp, b = book) {
  if (camp.owner !== b.me()) return []; const names = [], ear = secretOf(camp.id, b), heard = new Set(list(ear?.heard)), fresh = items('journal', camp.id, b).filter(i => i.d.sh !== 'none' && !heard.has(i.id)), said = fresh.map(i => `${i.d.name || ''}\n${i.d.text || ''}`).join('\n');
  for (let round = 0; round < 40; round++) {
    const at = new Map([...items('node', camp.id, b), ...items('mission', camp.id, b)].map(i => [i.id, i])), due = [];
    for (const s of items('gm', camp.id, b)) { const from = at.get(s.d.of), done = list(s.d.fired); if (!from || !list(s.d.leads).length) continue; const seen = open(from), now = s.d.leads.filter(l => !done.includes(l.id) && at.has(l.to) && ((l.when === 'now' && seen) || (l.when === 'done' && shape(from).done) || (l.when === 'asked' && !round && seen && said && asksFor(said, at.get(l.to).d.name, l.asks)))); if (now.length) due.push([s, now, seen ? from.d.sh : 'crew']); }
    if (!due.length) break;
    for (const [s, now, sh] of due) { b.put({ id: s.id, d: { fired: [...list(s.d.fired), ...now.map(l => l.id)].slice(-300) } }, { undo: false }); for (const l of now) { const to = b.get(l.to); if (to.owner === b.me() && to.d.sh === 'none') { share(camp, l.to, sh, b); names.push(shape(to).name); } } } sync(camp, b);
  }
  if (fresh.length) secret(camp, camp.id, { heard: [...heard, ...fresh.map(i => i.id)].slice(-500) }, b); return [...new Set(names)];
}

// ------------------------------------------------------------------ undo. A step is everything one press changed, with what followed from it
const WATCH = ['node', 'link', 'gm', 'mission', 'beat', 'clock'];
export class Steps {
  constructor(camp, b = book) { this.camp = camp; this.b = b; this.past = []; }
  snap() { const o = new Map(); for (const i of this.b.all('a')) if (i.owner === this.b.me() && i.d.g === G && (i.id === this.camp || (i.d.v === this.camp && WATCH.includes(i.d.t)))) o.set(i.id, J(i.d)); return o; }
  keep(said, a) { const z = this.snap(), l = [...new Set([...a.keys(), ...z.keys()])].filter(id => a.get(id) !== z.get(id)).map(id => [id, a.get(id), z.get(id)]); if (l.length) { this.past.push({ said, l }); if (this.past.length > 60) this.past.shift(); } }
  step(said, f) { const a = this.snap(), out = f(); this.keep(said, a); return out; }
  async long(said, f) { const a = this.snap(); try { return await f(); } finally { this.keep(said, a); } }
  /** Puts back only what the last step changed. Returns what it was, '' when there's nothing. */
  undo() {
    const s = this.past.pop(); if (!s) return ''; const put = [], gone = [];
    for (const [id, was, is] of s.l) { if (!was) { gone.push(id); continue; } const a = JSON.parse(was), z = JSON.parse(is || 'null'), d = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(z || {})])) if (J(a[k]) !== J(z?.[k])) d[k] = a[k] ?? null; put.push({ id, kind: 'a', ...(is ? {} : { see: 'none' }), d }); }
    if (put.length) this.b.put(put, { undo: false }); if (gone.length) this.b.remove(gone.filter(id => this.b.get(id)), { undo: false }); const c = campOf(this.camp, this.b); if (c) sync(c, this.b); return s.said;
  }
}

// ------------------------------------------------------------------ entries of the books as nodes
const LINKS = /\[\[([a-z]{1,2}):([^\]|]+)(?:\|([^\]]+))?\]\]/g, versions = x => [x, ...list(x?.older)], isOpen = (k, id) => versions(get(k, id)).some(v => v && !v.hid);
/** Words for the players: links to hidden entries become plain words, because the address alone would tell. */
export const openWords = t => String(t || '').replace(LINKS, (m, k, id, w) => (LINK[k] && isOpen(LINK[k], id) ? m : w || nameOf(get(LINK[k], id)) || id.split('--').pop().replace(/-/g, ' ')));
export const linksIn = t => [...String(t || '').matchAll(LINKS)].map(m => ({ list: LINK[m[1]], id: m[2] })).filter(l => l.list);
const PROSE = [['quote', ''], ['text', ''], ['look', 'Looks'], ['want', 'Wants'], ['effect', ''], ['flavor', ''], ['history', 'History'], ['politics', 'Politics'], ['opening', 'Opening'], ['briefing', 'Briefing'], ['stakes', 'Stakes'], ['tactics', 'Tactics']];
export const proseOf = v => PROSE.filter(([k]) => typeof v[k] === 'string' && v[k]).map(([k, h]) => (k === 'quote' ? `> ${v[k].replace(/\n+/g, ' ')}` : h ? `### ${h}\n${v[k]}` : v[k])).join('\n\n');
const KIND = { places: x => (/\b(world|planet|moon|system)\b/i.test(x.kind || '') ? 'world' : /\b(region|shore|space)\b/i.test(x.kind || '') ? 'theater' : 'place'), people: () => 'person', factions: () => 'faction', beginnings: () => 'theater' };
/** What a pin of an entry holds: { d } goes on the node, { gm } in its secret. Words from a hidden pack are only ever in gm: the game master chooses what the players read. */
export function pinOf(k, id) {
  const x = get(k, id); if (!x) return null; const v = versions(x), seen = v.find(i => !i.hid), hid = v.filter(i => i.hid);
  return { d: { name: nameOf(x), kind: (KIND[k] || (() => 'note'))(x), text: seen ? openWords(proseOf(seen)).slice(0, 19000) : '', ...(seen ? { ref: { list: k, id: x.id } } : {}) }, gm: hid.length ? { text: hid.map(proseOf).join('\n\n').slice(0, 19000), ref: { list: k, id: x.id } } : null };
}
/** The entry behind a node, if this person's books have it. A hidden one only shows on its game master's page. */
export const refOf = (n, b = book) => { const r = (n.owner === b.me() && secretOf(n.id, b)?.ref) || n.d.ref; return r && get(r.list, r.id) ? r : null; };
/** The entry a place is in. The books say it with an id or with a name, sometimes with the bigger place behind it. */
export function placeOf(says, from = LN.places) { for (const s of String(says || '').split(',')) { const w = slug(s), x = w && (from.find(p => p.id === w) || from.find(p => slug(p.name) === w || slug(p.name) === `the-${w}` || `the-${slug(p.name)}` === w)); if (x) return x; } const y = says && get('places', slug(says)); return y && from.includes(y) ? y : null; }

// ------------------------------------------------------------------ leaving a campaign, and another game master
onAct('camp', (d, a, by) => (a.k === 'leave' ? { who: list(d.who).filter(x => x !== by), ...(d.heir === by ? { heir: 0 } : {}) } : a.k === 'nothanks' && d.heir === by ? { heir: 0 } : undefined));
/** Your campaigns go to exactly the people in them, also after somebody left by themselves. */
export function seats() { for (const c of camps()) if (isGm(c) && J([...table(c)].sort()) !== J([...list(c.see)].sort())) { book.put({ id: c.id, see: table(c), d: {} }, { undo: false }); sync(c); }
  const over = items('hand').filter(i => i.owner === me() && !campOf(i.d.v)?.d.heir).map(i => i.id); if (over.length) book.remove(over, { undo: false }); }      // they said no: the pieces go
const left = c => items('act', c.id).some(a => a.owner === me() && a.d.on === 'camp' && a.d.k === 'leave' && !list(c.d.done).includes(a.id));
export function leaveCamp(camp) { for (const c of chars()) if (c.camp === camp.id && c.owner === me()) saveChar({ ...c, camp: '' }); act(camp, camp, { k: 'leave' }); }
const CUT = 9000, SOME = 8, STAY = ['act', 'pc', 'roll', 'hand', 'table'], moved = id => `${id}x`;
/** Every id that is in `here`, wherever it stands in saved data, gets its new form. */
const renamed = (x, here) => JSON.parse(J(x).replace(/"([a-z0-9]{6,23})"(?!:)/g, (m, id) => (here.has(id) ? `"${moved(id)}"` : m)));
/** Offers a campaign to one of its players. An item can't change owner, so they get a copy of everything, in pieces, and nothing changes until they say yes. */
export function handOver(camp, who) {
  callBack(camp); const all = book.all('a').filter(i => i.owner === me() && i.d.g === G && i.d.v === camp.id && !STAY.includes(i.d.t)).map(i => ({ id: i.id, d: i.d })), text = J(all), bits = []; for (let i = 0; i < text.length; i += CUT) bits.push(text.slice(i, i + CUT));
  const of = Math.ceil(bits.length / SOME), when = Date.now(); book.put([...Array.from({ length: of }, (_, i) => ({ id: newId(), kind: 'a', see: [who], d: { g: G, t: 'hand', v: camp.id, sh: [who], part: i, of, when, bits: bits.slice(i * SOME, (i + 1) * SOME) } })), { id: camp.id, d: { heir: who } }], { undo: false });
}
export function callBack(camp) { const l = items('hand', camp.id).filter(i => i.owner === me()).map(i => i.id); if (l.length) book.remove(l, { undo: false }); if (camp.d.heir) change(camp.id, { heir: 0 }); }
/** No thanks. The offer goes from both pages. */
export const refuse = camp => act(camp, camp, { k: 'nothanks', at: camp.d.heir });
const refused = camp => items('act', camp.id).some(a => a.owner === me() && a.d.k === 'nothanks' && !list(camp.d.done).includes(a.id));
/** The pieces, once they have all arrived and are for you. */
export function offered(camp) { if (refused(camp)) return null; const l = items('hand', camp.id).filter(i => i.owner === camp.owner).sort((a, b) => a.d.part - b.d.part); return camp.d.heir === me() && camp.owner !== me() && l.length > 0 && l.length === l[0].d.of ? l : null; }
/** You run it from now on. Returns the new campaign's id. */
export function takeOver(camp) {
  const l = offered(camp); if (!l) return ''; let all; try { all = JSON.parse(l.flatMap(i => i.d.bits).join('')); } catch { return ''; } all = all.filter(i => i.d?.g === G && /^[a-z0-9]{6,23}$/.test(i.id)); const here = new Set([camp.id, ...all.map(i => i.id)]), id = moved(camp.id), { heir, done, ...old } = camp.d;
  const d = { ...renamed(old, here), who: [...new Set([...list(old.who), camp.owner])].filter(x => x !== me()), from: camp.id }, put = all.map(i => { const x = renamed(i.d, here); if (Array.isArray(x.sh)) x.sh = x.sh.map(n => (n === me() ? camp.owner : n)); if (Array.isArray(x.want)) x.want = x.want.map(n => (n === me() ? camp.owner : n)); return { id: moved(i.id), kind: 'a', see: 'none', d: x }; });
  book.put([{ id, kind: 'a', see: table({ owner: me(), d }), d }, ...put], { undo: false }); if (campOf(id)?.owner !== me()) return ''; sync(campOf(id)); follow(); return id;
}
/** Was the old campaign really offered to whoever runs this one? */
const given = c => { const old = campOf(c.d.from); return !old || old.d.heir === c.owner; };
/** When a campaign went to another game master: your pilots, notes and journal go along, and whoever had the old one clears it away. */
export function follow() {
  let n = 0; for (const c of camps()) { const was = c.d.from, old = was && campOf(was); if (!was || !given(c)) continue;
    for (const ch of chars()) if (ch.camp === was && ch.owner === me()) { saveChar({ ...ch, camp: c.id }); n++; }
    if (old?.owner === me()) { if (c.owner !== me()) { removeCamp(old); n++; } continue; }
    const mine = book.all('a').filter(i => i.d.g === G && i.d.v === was && i.owner === me() && !['act', 'pc'].includes(i.d.t)); if (!mine.length) continue; const own = new Set(mine.map(i => i.id)), theirs = new Set(book.all('a').filter(i => i.d.v === was && !own.has(i.id)).map(i => i.id)); book.put(mine.map(i => ({ id: i.id, d: { ...renamed(i.d, theirs), v: c.id } })), { undo: false }); settle(c); n += mine.length; }
  return n;
}
/** The campaigns to show: not one you just left, nor one that has moved on. */
export const mine = () => { const all = camps(), gone = new Set(all.filter(c => c.d.from && given(c)).map(c => c.d.from)); return all.filter(c => !gone.has(c.id) && !left(c)); };
