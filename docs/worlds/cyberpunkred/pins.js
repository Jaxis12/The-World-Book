// What hangs on the city map, without drawing any of it: what kinds of pins there are, how an entry of the book becomes pins, where they go,
// who sees what, taking and paying jobs, undo, and handing a campaign to another GM. city.js and camps.js draw with it.
//
// Saved next to the shapes in store.js: node also has { tag, role, pic, fight, run }; beat { at: the gig, name, kind, order, state '' | 'now' | 'done', text };
// fact { at, name, text, when } is one thing the crew can know; note { at, text } is anyone's own; session { name, text, when }; hand { part, of, bits }.
// A node's ref to the book is only in the open for places, gangs and corps on the printed map. For people, gigs and netruns it is in secret(),
// because whoever has it can look the rest up: always ask refOf(node).
import { book, newId } from '../../js/shared/saved.js';
import { sees } from '../../js/shared/savedrules.js';
import { CPR, G, brief, get, nameOf } from './data.js';
import { act, campOf, camps, chars, change, isGm, items, me, onAct, personName, removeCamp, saveChar, secretOf, settle, table, tidyUp } from './store.js';
import { diff, pay } from './rules.js';

/** one, many: what it's called. color: a tube of look.js. d: its sign, drawn in a 24 by 24 box. */
export const KINDS = {
  fixer: { one: 'Fixer', many: 'Fixers', color: 'sodium', d: 'M18 7a7 7 0 1 0 0 10M3 10.5h10M3 13.5h10' },
  gig: { one: 'Gig', many: 'Gigs', color: 'pink', d: 'M5 4h14v16l-3-2-2 2-2-2-2 2-2-2-3 2zM8 8h8M8 12h5' },
  place: { one: 'Place', many: 'Places', color: 'cyan', d: 'M4 20V9l8-5 8 5v11M9 20v-6h6v6M4 20h16' },
  person: { one: 'Person', many: 'People', color: 'sodium', d: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 3-7 8-7s8 2 8 7' },
  gang: { one: 'Gang', many: 'Gangs', color: 'red', d: 'M5 11a7 7 0 0 1 14 0v4l-3 1v4H8v-4l-3-1zM9 11h1M14 11h1M11 20v-3M13 20v-3' },
  corp: { one: 'Corp', many: 'Corps', color: 'violet', d: 'M7 21V6l5-3 5 3v15M4 21h16M10 9h4M10 13h4M10 17h4' },
  netrun: { one: 'Netrun', many: 'Netruns', color: 'green', d: 'M12 3v5M12 16v5M5 7l4 3M15 14l4 3M5 17l4-3M15 10l4-3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
  fight: { one: 'Fight', many: 'Fights', color: 'red', d: 'M5 5l14 14M19 5L5 19M4 15l5 5M20 15l-5 5' },
  note: { one: 'Note', many: 'Notes', color: 'cyan', d: 'M5 4h14v11l-5 5H5zM14 20v-5h5M8 8h8M8 12h5' },
};
export const kindOf = n => KINDS[n?.d?.kind] || KINDS.note;
export const nodes = (camp, b = book) => items('node', camp.id, b);
export const refOf = (n, b = book) => (n ? secretOf(n.id, b)?.ref || n.d.ref || null : null);
/** What hangs on a node, in order: job, beat, fact or note. */
export const on = (t, camp, id, b = book) => items(t, camp.id, b).filter(x => x.d.at === id).sort((x, y) => (x.d.order ?? x.d.when ?? 0) - (y.d.order ?? y.d.when ?? 0));

// ------------------------------------------------------------------ the city
/** Is a point in a shape? */
export function within(shape, x, y) { let odd = false; for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) { const [a, b] = shape[i], [c, d] = shape[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) odd = !odd; } return odd; }
export const zoneAt = (x, y) => (Number.isFinite(x) && CPR.map?.shapes.find(s => within(s.p, x, y))?.id) || '';
/** A group of districts, or the one. */
export const districts = id => { const l = CPR.zones.filter(z => z.in === id).map(z => z.id); return l.length ? l : [id]; };
const middle = id => { const s = districts(id).map(z => CPR.map?.shapes.find(q => q.id === z)).filter(Boolean)[0]; return s ? [s.c[0], s.c[1] + 26] : null; };
const GAP = 17;
/** The nearest free spot to a point, in the same district when it can be. */
export function spotNear([x, y], taken) {
  const home = zoneAt(x, y), free = (a, b) => taken.every(t => Math.hypot(t[0] - a, t[1] - b) >= GAP); let near = null;
  for (let r = 0; r < 160; r += GAP * .75) for (let i = 0, n = Math.max(1, Math.round(r / 5)); i < n; i++) { const t = (i / n) * 2 * Math.PI + r, a = x + Math.cos(t) * r, b = y + Math.sin(t) * r; if (!free(a, b)) continue; if (zoneAt(a, b) === home) return [a, b]; near ||= [a, b]; }
  return near || [x, y];
}
/** Somewhere in the water, for what the book gives no address: the GM drags it to where it belongs. */
export function looseSpot(taken) {
  const w = CPR.map?.w || 870, h = CPR.map?.h || 843, step = GAP * 3, dry = (a, b) => [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]].every(([p, q]) => !zoneAt(a + p, b + q));
  for (let x = 24; x < w; x += step) for (let y = h * .43; y < h - 20; y += step * .8) if (dry(x, y) && taken.every(t => Math.hypot(t[0] - x, t[1] - y) >= GAP * 2)) return [x, y]; return spotNear([w / 2, h / 2], taken);
}

// ------------------------------------------------------------------ the book
/** One person or gang can be in more than one book: everything of them together. x: the entry with numbers, else the newest. */
export function whole(list, id) {
  const one = get(list, id); if (!one) return null; const root = one.same || id, all = (CPR[list] || []).filter(x => x.id === root || x.same === root); if (!all.length) all.push(one);
  const x = all.find(y => y.stats) || all.at(-1); return { x, all, root, where: [...new Set(all.flatMap(y => y.where || []))] };
}
/** A list with everybody in it once. */
export const once = list => (CPR[list] || []).filter(x => whole(list, x.id).x === x);
/** Not an address on the printed map: a place that belongs to an adventure, so its name isn't given away. */
const tucked = id => { const p = get('places', id); return !!p && !p.n; };
export const LISTS = { places: 'place', people: 'person', gangs: 'gang', corps: 'corp', missions: 'gig', archs: 'netrun' };
export const kindFor = (list, x) => (list === 'people' && x.kind === 'fixer' ? 'fixer' : LISTS[list] || 'note');
const ROLE = /rockerboy|solo|netrunner|medtech|tech|media|exec|lawman|fixer|nomad/i;
function look(list, w) {
  const x = w.x, d = { kind: kindFor(list, x), name: nameOf(x), text: '' };
  if (list === 'people') { d.role = (w.all.map(y => String(y.role || '').match(ROLE)?.[0]).find(Boolean) || '').toLowerCase(); d.tag = d.role ? '' : x.role || ''; }
  if (list === 'places') d.tag = x.kind || ''; if (list === 'gangs') d.tag = x.kind || ''; if (list === 'corps') d.tag = x.tag || ''; return d;
}
const open = (list, w) => ['places', 'gangs', 'corps'].includes(list) && !w.where.some(tucked) && !(list === 'places' && tucked(w.x.id));

/** The place on the printed map that carries a corp's name, or ''. */
export const officeOf = c => { const w = String(c.name || '').split(/[\s,]/)[0].toLowerCase(); return (w.length > 4 && CPR.places.find(p => p.n && p.name.toLowerCase().split(/[\s,]+/).includes(w))?.id) || ''; };

/**
 * New things for a campaign, collected and then saved in one go. at: where new pins go when the book gives no address.
 * p.node('people', 'some-id') gives the id of its pin and makes it when it isn't there yet, with who is inside it.
 */
export function pile(camp, { at = null, b = book } = {}) {
  const list = [], have = new Map(), taken = [], ties = new Set(), key = (l, id) => `${l}/${whole(l, id)?.root || id}`;
  for (const n of nodes(camp, b)) { const r = refOf(n, b); if (r) have.set(key(r.list, r.id), n.id); if (!n.d.up && Number.isFinite(n.d.x)) taken.push([n.d.x, n.d.y]); }
  for (const l of items('link', camp.id, b)) ties.add([l.d.a, l.d.b].sort().join());
  const p = {
    list, taken, has: (l, id) => have.get(key(l, id)) || '',
    /** A new thing. hide: what only the GM may know of it. It goes out hidden; settle() gives it to whom it's for. */
    add(t, d, { sh = 'none', hide = null } = {}) { const id = newId(); list.push({ id, kind: 'a', see: 'none', d: { ...d, g: G, t, v: camp.id, sh } }); if (hide) list.push({ id: `gm${id}`, kind: 'a', see: 'none', d: { ...hide, g: G, t: 'gm', v: camp.id, of: id, sh: 'none' } }); return id; },
    link(x, y, label = '') { const k = [x, y].sort().join(); if (!x || !y || x === y || ties.has(k)) return ''; ties.add(k); return p.add('link', { a: x, b: y, label }); },
    spot(near) { const s = near ? spotNear(near, taken) : at ? spotNear(at, taken) : looseSpot(taken); taken.push(s); return { x: Math.round(s[0] * 10) / 10, y: Math.round(s[1] * 10) / 10, loose: !near && !at }; },
    /** Where the book says it is, or null. */
    address(l, w) { const spotOf = id => { const q = get('places', id), s = CPR.city?.spot || {}, real = q && [id, ...whole('places', id).all.map(y => y.id)].find(y => s[y]); return real ? s[real] : q ? (q.n && CPR.map?.places?.[q.n]) || (q.zone && middle(q.zone)) || null : middle(id); }; return l === 'places' ? spotOf(w.x.id) : l === 'corps' ? spotOf(officeOf(w.x)) : l === 'missions' ? [...(w.x.places || []), w.x.zone].filter(Boolean).map(spotOf).find(Boolean) || null : w.where.map(spotOf).find(Boolean) || null; },
    node(l, id, { up = '', inside = true } = {}) {
      const w = whole(l, id); if (!w) return ''; const had = p.has(l, id); if (had) return had; if (l === 'missions') return mission(p, w);
      const d = look(l, w), ref = { list: l, id: w.x.id }, home = !up && d.kind === 'person' ? w.where.map(q => (get('places', q) ? p.has('places', q) : '')).find(Boolean) || '' : up;
      const n = p.add('node', { ...d, ...(home ? { up: home, x: 0, y: 0 } : { up: '', ...p.spot(p.address(l, w)) }), ...(open(l, w) ? { ref } : {}) }, { hide: open(l, w) ? null : { ref } }); have.set(key(l, id), n);
      if (l === 'places' && inside) for (const q of once('people')) if (whole('people', q.id).where.includes(id)) { if (q.kind === 'fixer') p.link(p.node('people', q.id), n, 'found at'); else p.node('people', q.id, { up: n }); }
      if (l === 'corps' && p.has('places', officeOf(w.x))) p.link(n, p.has('places', officeOf(w.x)), 'has offices in');
      if (['gangs', 'corps'].includes(l)) for (const q of once('people')) if (q.kind !== 'mook' && q.kind !== 'fixer' && !p.has('people', q.id) && w.all.some(g => g.id === (l === 'gangs' ? q.gang : q.corp))) p.node('people', q.id, { up: n });
      if (['gang', 'fixer', 'corp'].includes(d.kind)) for (const q of w.where) if (p.has('places', q)) p.link(n, p.has('places', q), 'found at');
      if (l === 'gangs') for (const q of once('people')) if (w.all.some(g => g.id === q.gang) && p.has('people', q.id)) p.link(p.has('people', q.id), n, 'runs with'); if (l === 'people' && w.x.gang && p.has('gangs', w.x.gang)) p.link(n, p.has('gangs', w.x.gang), 'runs with'); return n;
    },
    /** Saves the lot. Returns how many things. */
    done() { if (list.length) { b.put(list, { undo: false }); settle(camp, b); } return list.length; },
  };
  return p;
}
const told = s => /^\W*player information/i.test(s || '');
/** What the crew may hear at the start, whichever field the book has it in. */
export const pitch = m => (told(m.background) ? m.background.replace(/^\W*player information\W*/i, '') : m.text || '');
/** A printed mission with everything in it: beats, people, places and architectures, and a job on the wall of whoever offers it. */
function mission(p, w, wall = '') {
  const m = w.x, where = p.address('missions', w), gig = p.add('node', { kind: 'gig', name: m.name, tag: '', text: '', up: '', ...p.spot(where) }, { hide: { ref: { list: 'missions', id: m.id } } });
  for (const [i, b] of CPR.beats.filter(x => x.mission === m.id).sort((x, y) => (x.order || 0) - (y.order || 0)).entries()) p.add('beat', { at: gig, name: b.name, kind: b.kind || '', order: i + 1, state: '', text: '' }, { hide: { ref: { list: 'beats', id: b.id } } });
  if (pitch(m)) p.add('fact', { at: gig, name: 'What you’re told', text: pitch(m), when: 1 }); if (m.news) p.add('fact', { at: gig, name: 'Screamsheet', text: m.news, when: 2 });
  for (const id of m.places || []) { const q = get('places', id); if (!q) continue; if (q.n) p.link(gig, p.node('places', id), 'happens at'); else p.node('places', id, { up: gig }); }
  let boss = wall; for (const id of m.people || []) { const q = whole('people', id)?.x; if (!q) continue; if (q.kind === 'fixer') { const f = p.node('people', id); p.link(f, gig, 'offers'); boss ||= f; } else if (!p.has('people', id)) p.node('people', id, { up: gig }); else p.link(p.has('people', id), gig, 'in it'); }
  for (const a of CPR.archs) if (a.mission === m.id) p.node('archs', a.id, { up: gig }); if (boss) p.add('job', { at: boss, name: m.name, text: brief(pitch(m), 260), pay: String(m.pay || ''), from: '', state: 'open', by: [], when: Date.now() }, { hide: { gig } }); return gig;
}
/** The same, hung on one fixer's wall. */
export const hang = (p, id, fixer) => { const had = p.has('missions', id); if (!had) { const g = mission(p, whole('missions', id), fixer); p.link(fixer, g, 'offers'); return g; } const m = get('missions', id); p.add('job', { at: fixer, name: m.name, text: brief(pitch(m), 260), pay: String(m.pay || ''), from: '', state: 'open', by: [], when: Date.now() }, { hide: { gig: had } }); p.link(fixer, had, 'offers'); return had; };
/** The starter city: every place on the printed map with who's in it, the fixers and the gangs. All of it hidden. */
export function starter(p) { for (const x of CPR.places) if (x.n) p.node('places', x.id); for (const x of once('people')) if (x.kind === 'fixer' && !CPR.missions.some(m => m.people?.some(id => whole('people', id)?.root === whole('people', x.id).root))) p.node('people', x.id); for (const x of once('gangs')) if (open('gangs', whole('gangs', x.id))) p.node('gangs', x.id); for (const x of once('corps')) if (officeOf(x)) p.node('corps', x.id, { up: p.has('places', officeOf(x)) }); }
/** What the book has in a district: [{ list, x, pinned }]. */
export function inZone(p, zone) {
  const up = get('zones', zone)?.in, here = q => q === zone || (up && q === up) || get('places', q)?.zone === zone, out = [];
  for (const l of ['places', 'people', 'gangs', 'corps']) for (const x of once(l)) if (x.kind !== 'defense' && (l === 'places' ? x.n && x.zone === zone : l === 'corps' ? get('places', officeOf(x))?.zone === zone : whole(l, x.id).where.some(here))) out.push({ list: l, x, pinned: p.has(l, x.id) }); return out;
}

// ------------------------------------------------------------------ who sees it
/** In words, and what still hides it: { said, open, waits }. */
export function shown(camp, it, b = book) {
  const sh = it.d.sh, some = Array.isArray(sh) && sh.length, said = sh === 'crew' ? 'Everyone' : sh === 'gm' ? 'You and the GM' : some ? sh.map(personName).join(', ') : 'Hidden', want = sh === 'crew' || some; let waits = '';
  if (want) for (const id of it.d.t === 'link' ? [it.d.a, it.d.b] : [it.d.up, it.d.at]) { const x = id && b.get(id); if (!x) continue; const s = shown(camp, x, b); if (!s.open || s.waits) waits ||= s.waits || x.d.name; } return { said, open: want, waits };
}
/** What one person's browser has of a campaign. */
export const seenBy = (camp, who, b = book) => b.all('a').filter(i => i.d.g === G && i.d.v === camp.id && sees(i, who));

// ------------------------------------------------------------------ jobs
onAct('job', (d, a) => { const by = d.by || []; if (a.k === 'take' && d.state !== 'done' && a.ch && !by.includes(a.ch)) return { by: [...by, a.ch], state: 'taken' }; if (a.k === 'drop' && by.includes(a.ch)) { const l = by.filter(x => x !== a.ch); return { by: l, state: d.state === 'done' ? 'done' : l.length ? 'taken' : 'open' }; } });
/** "1,000eb each" -> 1000 */
export const ebIn = s => { const m = String(s || '').match(/(\d[\d,. ]*)\s*(?:eb\b|eurobucks?|€)/i); return m ? Number(m[1].replace(/\D/g, '')) || 0 : 0; };
/** Pays a character, whoever's it is. */
export function payOut(camp, ch, n, why) { if (!n) return; const after = pay(ch, n, why); if (ch.copy) act(camp, ch, { k: 'patch', p: diff(ch, after) }); else saveChar({ ...after, owner: ch.owner }); }

// ------------------------------------------------------------------ undo
const flat = (camp, b) => new Map(b.all('a').filter(i => i.owner === b.me() && i.d.g === G && i.d.v === camp.id && !['act', 'roll', 'pc'].includes(i.d.t)).map(i => [i.id, JSON.stringify(i.d)]));
/** Remembers what you do in a campaign, so one press takes one whole thing back, however many items it touched. */
export class Steps {
  constructor(camp, b = book) { this.camp = camp; this.b = b; this.past = []; this.next = []; }
  do(said, f) { const was = flat(this.camp, this.b), out = f(), now = flat(this.camp, this.b), l = []; for (const id of new Set([...was.keys(), ...now.keys()])) if (was.get(id) !== now.get(id)) l.push([id, was.get(id) ?? null, now.get(id) ?? null]); if (l.length) { this.past.push({ said, l }); this.next = []; if (this.past.length > 60) this.past.shift(); } return out; }
  /** back: true undoes, false does it again. Only what the step changed is put back. Returns what it was. */
  go(back = true) {
    const s = (back ? this.past : this.next).pop(); if (!s) return ''; const put = [], gone = [];
    for (const [id, a, z] of s.l) { const from = JSON.parse((back ? z : a) || 'null'), to = JSON.parse((back ? a : z) || 'null'); if (!to) { gone.push(id); continue; } const d = {}; for (const k of new Set([...Object.keys(from || {}), ...Object.keys(to)])) if (JSON.stringify(from?.[k]) !== JSON.stringify(to[k])) d[k] = to[k] ?? null; put.push({ id, kind: 'a', d }); }
    if (put.length) this.b.put(put, { undo: false }); if (gone.length) this.b.remove(gone.filter(id => this.b.get(id)), { undo: false }); settle(this.camp, this.b); (back ? this.next : this.past).push(s); return s.said;
  }
}

// ------------------------------------------------------------------ the table: leaving, and another GM
onAct('camp', (d, a, by) => (a.k === 'leave' ? { who: (d.who || []).filter(x => x !== by) } : undefined));
/** Your campaigns go to exactly the people in them, also after somebody left by themselves. */
export function seats() { for (const c of camps()) if (isGm(c)) { const see = table(c); if (JSON.stringify([...see].sort()) !== JSON.stringify([...(Array.isArray(c.see) ? c.see : [])].sort())) { book.put({ id: c.id, see, d: {} }, { undo: false }); settle(c); } } tidyUp(); }
export const left = c => items('act', c.id).some(a => a.owner === me() && a.d.on === 'camp' && a.d.k === 'leave' && !(c.d.done || []).includes(a.id));
export function leave(camp) { for (const c of chars()) if (c.camp === camp.id && c.owner === me()) saveChar({ ...c, camp: '' }); act(camp, camp, { k: 'leave' }); }
const CUT = 9000, SOME = 8;      // letters in a piece, pieces in an item: well under what one saved item may hold
/** Offers a campaign to one of its players. Nothing changes hands until they say yes: an item can't change owner, so they get a copy of everything. */
export function handOver(camp, who) {
  callBack(camp); const all = book.all('a').filter(i => i.owner === me() && i.d.g === G && i.d.v === camp.id && !['act', 'pc', 'roll', 'hand'].includes(i.d.t)).map(i => ({ id: i.id, d: i.d })), text = JSON.stringify(all), bits = []; for (let i = 0; i < text.length; i += CUT) bits.push(text.slice(i, i + CUT));
  const of = Math.ceil(bits.length / SOME), when = Date.now(); book.put([...Array.from({ length: of }, (_, i) => ({ id: newId(), kind: 'a', see: [who], d: { g: G, t: 'hand', v: camp.id, sh: [who], part: i, of, when, bits: bits.slice(i * SOME, (i + 1) * SOME) } })), { id: camp.id, d: { heir: who } }], { undo: false });
}
export function callBack(camp) { const l = items('hand', camp.id).filter(i => i.owner === me()).map(i => i.id); if (l.length) book.remove(l, { undo: false }); if (camp.d.heir) change(camp.id, { heir: 0 }); }
/** The parts have all arrived and are for you. */
export function offered(camp) { const l = items('hand', camp.id).filter(i => i.owner === camp.owner).sort((a, b) => a.d.part - b.d.part); return camp.d.heir === me() && camp.owner !== me() && l.length > 0 && l.length === l[0].d.of ? l : null; }
const moved = id => `${id}x`, AT = ['up', 'at', 'a', 'b', 'of', 'gig', 'fight', 'run', 'node'];
/** You run it from now on. Returns the new campaign's id. */
export function takeOver(camp) {
  const l = offered(camp); if (!l) return ''; let all; try { all = JSON.parse(l.flatMap(i => i.d.bits).join('')); } catch { return ''; } const id = newId(), here = new Set(all.map(i => i.id)), to = x => (here.has(x) ? moved(x) : x);
  const who = [...new Set([...(camp.d.who || []), camp.owner])].filter(x => x !== me()), d = { g: G, t: 'camp', name: camp.d.name, who, made: camp.d.made || Date.now(), over: false, from: camp.id };
  book.put([{ id, kind: 'a', see: table({ owner: me(), d }), d }, ...all.filter(i => i.d?.g === G && /^[a-z0-9]{6,23}$/.test(i.id)).map(i => ({ id: moved(i.id), kind: 'a', see: 'none', d: { ...i.d, v: id, ...Object.fromEntries(AT.filter(k => typeof i.d[k] === 'string').map(k => [k, to(i.d[k])])), ...(Array.isArray(i.d.to) ? { to: i.d.to.map(to) } : {}), ...(Array.isArray(i.d.sh) ? { sh: i.d.sh.map(n => (n === me() ? camp.owner : n)) } : {}) } }))], { undo: false }); settle(campOf(id)); follow(); return id;
}
/** Was the old campaign really offered to whoever runs this one? */
const given = c => { const old = campOf(c.d.from); return !old || old.d.heir === c.owner; };
/** When a campaign went to another GM: your characters, notes and pins go along, and the old one is cleared away by whoever had it. */
export function follow() {
  let n = 0; for (const c of camps()) { const was = c.d.from; if (!was || !given(c)) continue; const old = campOf(was);
    for (const ch of chars()) if (ch.camp === was && ch.owner === me()) { saveChar({ ...ch, camp: c.id }); n++; }
    if (old && old.owner === me()) { if (c.owner !== me()) { removeCamp(old); n++; } }
    else { const mine = book.all('a').filter(i => i.d.g === G && i.d.v === was && i.owner === me() && !['act', 'pc'].includes(i.d.t)); if (mine.length) { const own = new Set(mine.map(i => i.id)), at = x => (own.has(x) ? x : moved(x)); book.put(mine.map(i => ({ id: i.id, d: { v: c.id, ...Object.fromEntries(['up', 'at', 'a', 'b'].filter(k => i.d[k]).map(k => [k, at(i.d[k])])) } })), { undo: false }); settle(c); n += mine.length; } } }
  return n;
}
/** The campaigns to show: not the ones you just left, nor one that has moved on. */
export const mine = () => { const all = camps(), gone = new Set(all.filter(c => c.d.from && given(c)).map(c => c.d.from)); return all.filter(c => !gone.has(c.id) && !left(c)); };
