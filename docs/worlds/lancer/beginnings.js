// Ready things for a campaign's map: a Beginning as a bubble with its places, people and factions in it and strings between them, and a published adventure with
// everything it names. Built from the entries' own links and fields: nothing is made up, and where the books don't tie two things together, there's no string.
// Everything arrives hidden. Words from hidden packs go in the secrets (galaxynodes.js, pinOf). Only whoever has the hidden packs has any of these.
import { esc } from '../../js/shared/text.js';
import { book, newId } from '../../js/shared/saved.js';
import { ask } from '../../js/shared/ui.js';
import { LN, fleetThing, get, md, nameOf, pageTag } from './data.js';
import { campOf, change, isDm, items, secretOf } from './store.js';
import { freeSpot, lead, linksIn, many, mapOf, moveInto, pinOf, placeOf, proseOf, sync } from './galaxynodes.js';

const ON = ['places', 'people', 'factions'], arr = v => (Array.isArray(v) ? v : []), versions = x => [x, ...arr(x.older)], wordsOf = x => versions(x).map(proseOf).join('\n\n'), key = (k, x) => `${k}/${x.id}`;
/** The places, people and factions an entry names, in the order it names them: [{ k, x }] */
export function thingsIn(x) { const out = new Map(), add = (k, id) => { const e = get(k, id); if (e) out.set(key(k, e), { k, x: e }); }; for (const l of linksIn(proseOf(x))) if (ON.includes(l.list)) add(l.list, l.id); for (const id of arr(x.about)) add('factions', id); return [...out.values()]; }
/** The strings between things: whose faction somebody is, where they are, what a place is in, and what their own pages name. l: [{ k, x }] */
export function tiesOf(l, { names = true } = {}) {
  const out = new Map(), at = (k, id) => { const e = id && get(k, id); return e && l.find(t => t.k === k && t.x === e); }, places = l.filter(t => t.k === 'places').map(t => t.x), put = (a, b, label) => { if (!a || !b || a === b) return; const id = [key(a.k, a.x), key(b.k, b.x)].sort().join(); if (!out.has(id)) out.set(id, { a, b, label }); };
  for (const t of l) { if (t.k === 'people') { for (const v of versions(t.x)) put(t, at('factions', v.faction), 'belongs to'); const p = placeOf(t.x.where, places); if (p) put(t, l.find(o => o.x === p), 'is at'); } if (t.k === 'places') { const p = placeOf(t.x.in, places); if (p) put(t, l.find(o => o.x === p), 'is in'); } }
  if (names) for (const t of l) for (const n of linksIn(wordsOf(t.x))) if (ON.includes(n.list)) put(t, at(n.list, n.id), '');
  return [...out.values()];
}
/** Things with no string yet, tied to the first thing the text names in the same paragraph. */
function together(x, l, ties) { const free = t => !ties.some(s => s.a === t || s.b === t); for (const p of proseOf(x).split(/\n\s*\n/)) { const here = linksIn(p).map(n => l.find(t => t.k === n.list && t.x === get(n.list, n.id))).filter(Boolean), one = here[0]; for (const t of new Set(here)) if (t !== one && (free(t) || free(one)) && !ties.some(s => [s.a, s.b].includes(t) && [s.a, s.b].includes(one))) ties.push({ a: one, b: t, label: '' }); } return ties; }

/** Collects things to put on the map and saves them all at once. again: what an earlier adventure already pinned is used again (the next one often happens in the same place). */
function pile(camp, b, again = false) {
  const had = new Map(); if (again) for (const s of items('gm', camp.id, b)) if (String(s.d.from).startsWith('missions/') && b.get(s.d.of)) { const r = s.d.ref || b.get(s.d.of).d.ref; if (r) had.set(`${r.list}/${r.id}`, s.d.of); }
  const tied = new Set(items('link', camp.id, b).map(l => [l.d.a, l.d.b].sort().join()));
  const out = [], at = new Map(), spots = new Map(), M = mapOf(camp, b.me(), b), sibs = up => { if (!spots.has(up)) spots.set(up, M.kids(up).map(n => ({ x: n.x, y: n.y }))); return spots.get(up); };
  return { at,
    node(d, gm, up) { const id = newId(), s = freeSpot(sibs(up), d.name); sibs(up).push(s); out.push({ id, t: 'node', d: { ...d, up, ...s } }); if (gm) out.push({ id: `gm${id}`, t: 'gm', d: { ...gm, of: id } }); return id; },
    pin(k, x, up, from) { const was = at.get(key(k, x)) || had.get(key(k, x)); if (was) { at.set(key(k, x), was); return was; } const p = pinOf(k, x.id), id = this.node(p.d, { ...(p.gm || {}), from }, up); at.set(key(k, x), id); return id; },
    tie(l) { for (const t of l) { const p = at.get(key(t.a.k, t.a.x)), q = at.get(key(t.b.k, t.b.x)); if (p && q && !tied.has([p, q].sort().join())) out.push({ id: newId(), t: 'link', d: { a: p, b: q, label: t.label, want: 'none' } }); } },
    done() { many(camp, out, b); sync(camp, b); return out.length; } };
}
/** What was already made from an entry in this campaign: its node. */
export const madeFrom = (camp, k, id, b = book) => { const s = items('gm', camp.id, b).find(i => i.d.whole === `${k}/${id}` && b.get(i.d.of)); return s ? s.d.of : ''; };

/** A Beginning as a ready bubble in `up`. Gives { id, had }: had means it was there already. */
export function paste(camp, id, up = '', b = book) {
  const x = get('beginnings', id); if (!x) return { id: '' }; const had = madeFrom(camp, 'beginnings', x.id, b); if (had) return { id: had, had: true };
  const p = pile(camp, b), l = thingsIn(x), whole = `beginnings/${x.id}`, pin = pinOf('beginnings', x.id), root = p.node({ name: pin.d.name, kind: 'theater', text: '' }, { text: proseOf(x), ref: { list: 'beginnings', id: x.id }, whole }, up);
  for (const t of l) p.pin(t.k, t.x, root, whole); p.tie(together(x, l, tiesOf(l))); p.done(); return { id: root };
}

// ------------------------------------------------------------------ published adventures
/** The adventures there are: those in parts, and those told from one side. What only introduces others comes along with them. */
export function adventures() { const inside = new Set(LN.missions.flatMap(m => arr(m.parts))), told = new Set(LN.beats.map(x => x.mission)); return LN.missions.filter(m => !inside.has(m.id) && (m.parts?.length || told.has(m.id))); }
const introOf = m => LN.missions.find(x => x.src === m.src && !x.parts?.length && x.id !== m.id && fleetThing(x) === fleetThing(m) && !LN.beats.some(b => b.mission === x.id) && !LN.missions.some(y => arr(y.parts).includes(x.id)));
/** Everything an adventure names: its own lists and its parts', its beats', and what its packs hold for it. */
export function castOf(m) {
  const all = [m, ...arr(m.parts).map(id => get('missions', id)).filter(Boolean)], ids = new Set(all.map(x => x.id)), beats = LN.beats.filter(x => ids.has(x.mission)), out = new Map(), add = (k, id) => { const e = get(k, id); if (e) out.set(key(k, e), { k, x: e }); };
  for (const x of [...all, ...beats]) for (const k of ON) for (const id of arr(x[k])) add(k, id); for (const k of ON) for (const e of LN[k]) if (versions(e).some(v => arr(v.gm).some(g => ids.has(g)))) add(k, e.id);
  for (const t of [...out.values()]) if (t.k === 'places' && t.x.in) { const p = placeOf(t.x.in); if (p) add('places', p.id); } for (const t of [...out.values()]) if (t.k === 'people') for (const v of versions(t.x)) if (v.faction) add('factions', v.faction); return { all, things: [...out.values()] };
}
/** Puts a published adventure on the map, and its missions on the mission board. Gives { id: the place it's fought in, missions, had, late: the board's file wasn't there }. */
export async function adventure(camp, id, up = '', b = book) {
  const m = get('missions', id); if (!m) return { id: '', missions: [] }; const whole = `missions/${m.id}`, had = madeFrom(camp, 'missions', m.id, b); if (had) return { id: b.get(had).d.up || had, missions: [], had: true };
  if (fleetThing(m) && !camp.d.fleet) { change(camp.id, { fleet: true }, { b }); camp = campOf(camp.id, b); }
  const { all, things } = castOf(m), p = pile(camp, b, true), places = things.filter(t => t.k === 'places').map(t => t.x), inOf = new Map(places.map(x => [x, placeOf(x.in, places.filter(o => o !== x))])), chain = x => { const out = [x]; let a = inOf.get(x); while (a && !out.includes(a)) { out.push(a); a = inOf.get(a); } return out; };
  const size = new Map(places.map(x => [x, places.filter(o => chain(o).includes(x)).length])), tops = places.filter(x => !inOf.get(x)), main = tops.sort((a, z) => size.get(z) - size.get(a))[0];
  const place = x => p.at.get(key('places', x)) || p.pin('places', x, chain(x).length > 1 ? place(inOf.get(x)) : up, whole); if (main) place(main); for (const x of places) place(x);
  const root = main ? p.at.get(key('places', main)) : p.node({ name: nameOf(m), kind: 'theater', text: '' }, { whole }, up);
  for (const t of things) if (t.k === 'factions') p.pin('factions', t.x, root, whole); for (const t of things) if (t.k === 'people') { const x = placeOf(t.x.where, places); p.pin('people', t.x, x ? place(x) : root, whole); }
  const intro = introOf(m); p.node({ name: `About ${nameOf(m)}`, kind: 'note', text: '' }, { text: [m.parts?.length ? proseOf(m) : '', intro ? `## ${nameOf(intro)}\n${proseOf(intro)}` : ''].filter(Boolean).join('\n\n').slice(0, 19000), ref: { list: 'missions', id: m.id }, whole }, root);
  p.tie(tiesOf(things, { names: false }).filter(t => t.label === 'belongs to')); p.done();
  let made = []; try { const kit = await import('./missions.js'); for (const x of m.parts?.length ? all : [m]) { const got = await kit.setUp(camp, x.id, { node: root }); if (got) made.push(got); } } catch (e) { console.warn('The mission board isn’t there yet', e?.message); return { id: root, missions: [], late: true }; }
  made = [...new Set(made)].filter(i => b.get(i) && !b.get(i).d.series); for (const i of made) moveInto(camp, i, root, null, b);
  made.forEach((i, n) => { if (made[n + 1]) lead(camp, i, made[n + 1], 'done', '', b); });      // the parts come in the book's own order
  return { id: root, missions: made };
}

// ------------------------------------------------------------------ choosing one
const byOrder = (a, z) => (LN.books.findIndex(x => x.id === a.src) - LN.books.findIndex(x => x.id === z.src)) || (a.order || 0) - (z.order || 0);
export const beginnings = () => [...LN.beginnings].sort(byOrder);
export const has = () => LN.beginnings.length + adventures().length > 0;
export const noneYet = () => (isDm() ? 'The hidden packs aren’t here yet. Once they are, the Beginnings and the published adventures stand here.' : 'The Beginnings and the published adventures are secret from players. The site’s DM can open them for you, to run in a campaign of your own.');
const follows = x => { const f = get('missions', x.after || x.follows); return f ? `Comes after ${nameOf(f)}.` : ''; };
const says = (k, x) => (k === 'missions' ? [x.ll !== undefined ? `For license level ${x.ll}` : '', fleetThing(x) ? 'Fleet battles (Battlegroup)' : '', x.parts?.length ? `${x.parts.length} missions` : '', x.side || ''].filter(Boolean).join('. ') : [...new Set(thingsIn(x).map(t => nameOf(t.x)))].join(', '));
/** The templates box: what there is, with a search and a category, and what's in the chosen one. Resolves with { k, id }, or null. */
export async function choose(title = 'Templates', yes = 'Put it on the map') {
  const all = [...beginnings().map(x => ({ k: 'beginnings', x })), ...adventures().map(x => ({ k: 'missions', x }))]; if (!all.length) { await ask(title, `<p>${noneYet()}</p>`, { yes: '' }); return null; }
  const about = [...new Map(LN.beginnings.flatMap(x => arr(x.about).map(id => get('factions', id)).filter(Boolean)).map(f => [f.id, f])).values()].sort((a, z) => nameOf(a).localeCompare(nameOf(z)));
  const f = await ask(title, `<div class="ln-g-pick"><div><label>Search <input type="search" name="q" placeholder="A name, a place, a faction"></label><label>Category <select name="cat"><option value="">Everything</option><option value="beginnings">Beginnings</option><option value="missions">Published adventures</option></select></label><label>With <select name="who"><option value="">Anyone</option>${about.map(x => `<option value="${esc(x.id)}">${esc(nameOf(x))}</option>`).join('')}</select></label><label>Which one? <select name="one" size="9" required></select></label></div><div class="ln-g-peek" tabindex="0" aria-live="polite"></div></div>`, { yes, wide: true, ready: (x, d) => {
    d.classList.add('ln-g-wide'); const s = x.elements.one, peek = x.querySelector('.ln-g-peek'), go = x.querySelector('[value=yes]');
    const tell = () => { const t = all.find(o => `${o.k}/${o.x.id}` === s.value); go.disabled = !t; peek.innerHTML = t ? `<h3>${esc(nameOf(t.x))}</h3><p class="hint">${[pageTag(t.x), follows(t.x), says(t.k, t.x)].filter(Boolean).map(esc).join('. ').replace(/\.\./g, '.')}</p>${md(proseOf(t.x))}` : '<p>Nothing fits. Try fewer words.</p>'; peek.scrollTop = 0; };
    const fill = () => { const q = x.elements.q.value.trim().toLowerCase(), was = s.value, l = all.filter(o => (!x.elements.cat.value || o.k === x.elements.cat.value) && (!x.elements.who.value || thingsIn(o.x).some(t => t.k === 'factions' && t.x.id === x.elements.who.value)) && (!q || `${nameOf(o.x)} ${says(o.k, o.x)} ${proseOf(o.x)}`.toLowerCase().includes(q))); s.innerHTML = ['beginnings', 'missions'].map(k => { const g = l.filter(o => o.k === k); return g.length ? `<optgroup label="${k === 'beginnings' ? 'Beginnings' : 'Published adventures'}">${g.map(o => `<option value="${k}/${esc(o.x.id)}">${esc(nameOf(o.x))}</option>`).join('')}</optgroup>` : ''; }).join(''); s.value = was; if (s.selectedIndex < 0 && s.options.length) s.selectedIndex = 0; tell(); };
    x.addEventListener('input', e => (e.target === s ? tell() : fill())); s.addEventListener('change', tell); s.addEventListener('dblclick', () => go.click()); fill(); } });
  const v = f && String(f.get('one') || ''); if (!v) return null; const i = v.indexOf('/'); return { k: v.slice(0, i), id: v.slice(i + 1) };
}
/** Puts whatever was chosen on the map. */
export const place = (camp, one, up = '', b = book) => (one.k === 'missions' ? adventure(camp, one.id, up, b) : Promise.resolve(paste(camp, one.id, up, b)));
