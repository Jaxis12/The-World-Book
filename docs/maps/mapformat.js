// The battle map format, version 1: the sums and the checks. FORMAT.md says what everything means. No page in here, no saving, nothing imported.
// A map is two things: `map`, which players may be sent whole, and `dm`, which never leaves the DM's side until something in it is revealed.
export const VERSION = 1, MAP = 'world-book-map', DM = 'world-book-map-dm';
export const COVER = ['', 'some', 'most', 'all'], PLACES = { start: 'Where the party starts', exit: 'A way off the map', pcs: 'Players’ deployment', foes: 'Enemy deployment', control: 'Control zone', extraction: 'Extraction zone', ingress: 'Way in' }, LINKS = ['stairs', 'ladder', 'ramp', 'shaft', 'portal'];
const R = 1 / Math.sqrt(3), near = (a, b) => Math.abs(a - b) < 1e-6;
export const key = (c, r) => `${c},${r}`, unkey = k => k.split(',').map(Number);

// ---------------------------------------------------------------- cells: saved as runs [column, row, how many to the right]
export const cells = runs => (runs || []).flatMap(([c, r, n = 1]) => Array.from({ length: n }, (_, i) => key(c + i, r)));
export function runs(list) {
  const rows = new Map(); for (const k of new Set(list)) { const [c, r] = unkey(k); if (!rows.has(r)) rows.set(r, []); rows.get(r).push(c); }
  return [...rows].sort((a, b) => a[0] - b[0]).flatMap(([r, cs]) => { const out = []; for (const c of cs.sort((a, b) => a - b)) { const l = out.at(-1); if (l && l[0] + l[2] === c) l[2]++; else out.push([c, r, 1]); } return out; });
}

// ---------------------------------------------------------------- the grid. One space is 1 wide; a hex is 1 from flat side to flat side, flat top, odd columns half a space lower
export const inGrid = (g, c, r) => c >= 0 && r >= 0 && c < g.cols && r < g.rows;
export const center = (g, c, r) => (g.kind === 'hex' ? [R + c * 1.5 * R, .5 + r + (c % 2 ? .5 : 0)] : [c + .5, r + .5]);
export const corners = (g, c, r) => { const [x, y] = center(g, c, r); return g.kind === 'hex' ? [0, 1, 2, 3, 4, 5].map(i => [x + R * Math.cos(i * Math.PI / 3), y + R * Math.sin(i * Math.PI / 3)]) : [[c, r], [c + 1, r], [c + 1, r + 1], [c, r + 1]]; };
export const extent = g => (g.kind === 'hex' ? [(1.5 * g.cols + .5) * R, g.rows + (g.cols > 1 ? .5 : 0)] : [g.cols, g.rows]);
export const beside = (g, c, r) => (g.kind === 'hex' ? [[c, r - 1], [c, r + 1], ...[c - 1, c + 1].flatMap(x => (c % 2 ? [[x, r], [x, r + 1]] : [[x, r - 1], [x, r]]))] : [[c, r - 1], [c + 1, r], [c, r + 1], [c - 1, r]]).filter(([a, b]) => inGrid(g, a, b));
const around = (g, c, r) => (g.kind === 'hex' ? beside(g, c, r) : [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => [c + x, r + y])).filter(([a, b]) => (a !== c || b !== r) && inGrid(g, a, b)));
/** The side two neighbours share, as a line. */
export function side(g, a, b) { const B = corners(g, ...b), p = corners(g, ...a).filter(q => B.some(w => near(w[0], q[0]) && near(w[1], q[1]))); p.sort((u, v) => (near(u[0], v[0]) ? u[1] - v[1] : u[0] - v[0])); return p.length === 2 ? [...p[0], ...p[1]].map(v => Math.round(v * 1000) / 1000) : null; }
export const lineKey = l => { const p = [[l[0], l[1]], [l[2], l[3]]].map(q => q.map(v => v.toFixed(2)).join(',')); return p.sort().join('|'); };
function cross([a, b], [c, d], [x1, y1, x2, y2]) {
  const o = (px, py, qx, qy, rx, ry) => { const v = (qx - px) * (ry - py) - (qy - py) * (rx - px); return Math.abs(v) < 1e-7 ? 0 : Math.sign(v); }, on = (px, py, qx, qy, rx, ry) => rx >= Math.min(px, qx) - 1e-7 && rx <= Math.max(px, qx) + 1e-7 && ry >= Math.min(py, qy) - 1e-7 && ry <= Math.max(py, qy) + 1e-7;
  const s = o(a, b, c, d, x1, y1), t = o(a, b, c, d, x2, y2), u = o(x1, y1, x2, y2, a, b), v = o(x1, y1, x2, y2, c, d); if (s !== t && u !== v) return true;
  return (!s && on(a, b, c, d, x1, y1)) || (!t && on(a, b, c, d, x2, y2)) || (!u && on(x1, y1, x2, y2, a, b)) || (!v && on(x1, y1, x2, y2, c, d));
}

// ---------------------------------------------------------------- moving
/** The map's floors one by one. The map itself is the first, called ''. Those in map.levels are above or below it, each with a floor, walls, doors, ground and decks of its own. */
export const levels = map => [{ ...map, id: '' }, ...(map.levels || [])];
/** A place to stand: { at: [c, r], deck, level }. deck: on that bridge or balcony; without it, on the ground. As one word: "3,4", "3,4@bridge", "3,4#cellar". */
export const spot = p => (Array.isArray(p) ? key(...p) : `${key(...p.at)}${p.deck ? `@${p.deck}` : ''}${p.level ? `#${p.level}` : ''}`);
export const unspot = k => { const [, at, deck = '', level = ''] = /^([^@#]+)(?:@([^#]+))?(?:#(.+))?$/.exec(k); return { at: unkey(at), deck, level }; };
export const STEP = .5;      // a step this high needs no climbing (2.5 feet in D&D)
/** Everything needed to ask about many cells of one level quickly. doors: 'open' treats every door as open, otherwise closed ones block. */
export function ready(map, { doors = '', level = '' } = {}) {
  const k = `${doors}|${level}`, had = settled.get(map); if (!had) return workOut(map, doors, level); if (!had.has(k)) had.set(k, workOut(map, doors, level)); return had.get(k);
}
/** Says that this map object won't be changed any more, so what's worked out about it is kept. For the live table, which asks thousands of times. */
const settled = new WeakMap(); export const settle = map => { if (!settled.has(map)) settled.set(map, new Map()); return map; };
function workOut(map, doors, level) {
  const g = map.grid, L = levels(map).find(l => l.id === level) || map, floor = L.floor ? new Set(cells(L.floor)) : null, solid = new Map(), slow = new Set(), high = new Map(), slope = new Set(), climb = new Set(), wall = new Map(), decks = new Map(), deck = new Map((L.decks || []).map(d => [d.id, d]));
  for (const x of L.ground || []) for (const k of cells(x.cells)) { if (x.solid) solid.set(k, Math.max(solid.get(k) || 0, (x.z || 0) + (x.tall || 0))); if (x.slow) slow.add(k); if (x.z !== undefined) high.set(k, x.z); if (x.slope) slope.add(k); if (x.climb) climb.add(k); }
  for (const d of L.decks || []) for (const k of cells(d.cells)) { if (!decks.has(k)) decks.set(k, []); decks.get(k).push(d); }
  const rails = new Map(), add = (l, wall0 = wall) => { for (let x = Math.floor(Math.min(l[0], l[2])) - 1; x <= Math.max(l[0], l[2]) + 1; x++) for (let y = Math.floor(Math.min(l[1], l[3])) - 1; y <= Math.max(l[1], l[3]) + 1; y++) { const k = key(x, y); if (!wall0.has(k)) wall0.set(k, []); wall0.get(k).push(l); } };
  for (const l of L.walls || []) add(l); for (const d of L.doors || []) if (d.rail) add(d.line, rails); else if (d.kind === 'window' || (doors !== 'open' && !d.open)) add(d.line);
  const free = (c, r) => inGrid(g, c, r) && (!floor || floor.has(key(c, r))) && !solid.has(key(c, r)), on = (c, r, d) => (d ? (decks.get(key(c, r)) || []).some(x => x.id === d) && !(solid.get(key(c, r)) > deck.get(d).z) : free(c, r));
  const z = (c, r, d) => (d ? deck.get(d).z || 0 : high.get(key(c, r)) || 0), any = (c, r) => free(c, r) || decks.has(key(c, r)), up = (k, d) => (d ? deck.get(d) : { slope: slope.has(k), climb: climb.has(k) });
  /** What the step costs, or 0 if it can't be made. climb: climbing is allowed anywhere, not only where the map says so. */
  const step = (a, da, b, db, { climb: c = false } = {}) => {
    if (!on(...b, db)) return 0; const p = center(g, ...a), q = center(g, ...b);
    if (g.kind !== 'hex' && a[0] !== b[0] && a[1] !== b[1] && (!any(a[0], b[1]) || !any(b[0], a[1]))) return 0;      // no cutting a corner that's filled
    const mid = key(Math.floor((p[0] + q[0]) / 2), Math.floor((p[1] + q[1]) / 2)), over = m => (m.get(mid) || []).some(w => cross(p, q, w)); if (over(wall)) return 0; const rail = rails.size && over(rails) ? 1 : 0;      // climbing over a railing takes one space more
    const d = Math.abs(z(...a, da) - z(...b, db)), A = up(key(...a), da), B = up(key(...b), db), n = !db && slow.has(key(...b)) || db && deck.get(db).slow ? 2 : 1; if (d <= STEP || A.slope || B.slope) return n + rail; return c || A.climb || B.climb ? n + 2 * d + rail : 0;
  };
  return { g, free, on, z, step, decks: (c, r) => (decks.get(key(c, r)) || []).map(d => d.id) };
}
/** The spots somebody who fills one space can get to, with what each costs, in spaces. from: [c, r] or a spot. Stairs, ladders and shafts (map.links) lead on. o.via: a Map that gets the spot before each spot, to walk the way back. o.until: the spot to stop at, once it's reached. */
export function reach(map, from, most = Infinity, o = {}) {
  const of = new Map(), lev = l => { if (!of.has(l)) of.set(l, ready(map, { ...o, level: l })); return of.get(l); }, start = Array.isArray(from) ? { at: from, deck: '', level: '' } : { deck: '', level: '', ...from }, best = new Map([[spot(start), 0]]), line = [[0, start]], links = new Map(), quick = most === Infinity; let first = 0;
  for (const l of map.links || []) for (const [a, b] of l.oneway ? [[l.a, l.b]] : [[l.a, l.b], [l.b, l.a]]) { if (!links.has(spot(a))) links.set(spot(a), []); links.get(spot(a)).push([{ deck: '', level: '', ...b }, l.cost ?? 1]); }
  while (line.length > first) {
    let i = first; if (!quick) for (let j = 1; j < line.length; j++) if (line[j][0] < line[i][0]) i = j; const [n, s] = quick ? line[first++] : line.splice(i, 1)[0], here = spot(s); if (here === o.until) break; if (n > best.get(here)) continue; const m = lev(s.level);
    const go = (b, cost) => { const k = spot(b), t = n + (most < Infinity ? cost : 1); if (cost && t <= most && t < (best.get(k) ?? Infinity)) { best.set(k, t); o.via?.set(k, here); line.push([t, b]); } };
    for (const b of around(m.g, ...s.at)) for (const d of ['', ...m.decks(...b)]) go({ at: b, deck: d, level: s.level }, m.step(s.at, s.deck, b, d, o)); for (const [b, cost] of links.get(here) || []) if (lev(b.level).on(...b.at, b.deck)) go(b, cost);
  }
  return best;
}
/** How high a spot is, in spaces, counted from the map's own floor. up: how far above it somebody flies. */
export const height = (map, p, up = 0) => { const s = Array.isArray(p) ? { at: p } : p, l = (map.levels || []).find(x => x.id === s.level); return (l?.z || 0) + ready(map, { level: s.level || '' }).z(...s.at, s.deck || '') + up; };
/** How many spaces somebody falls who goes over the side of a spot: to the nearest thing to stand on below. What that does is up to the game. */
export function fall(map, p, up = 0) { const s = { deck: '', level: '', ...(Array.isArray(p) ? { at: p } : p) }, m = ready(map, { level: s.level }), z = m.z(...s.at, s.deck) + up, below = [...(m.free(...s.at) ? [m.z(...s.at)] : []), ...m.decks(...s.at).map(d => m.z(...s.at, d))].filter(v => v < z); return below.length ? z - Math.max(...below) : 0; }
/** The spaces a creature of this size fills, from its top left one. On hexes a size 2 is three hexes in a triangle, a size 3 seven in a ring. */
export function footprint(g, [c, r], size = 1) {
  const n = Math.max(1, Math.ceil(size)); if (n === 1) return [[c, r]]; if (g.kind !== 'hex') return Array.from({ length: n * n }, (_, i) => [c + (i % n), r + Math.floor(i / n)]);
  if (n === 2) return [[c, r], [c, r + 1], [c + 1, c % 2 ? r + 1 : r]]; let l = [[c, r]]; for (let i = 1; i < n - 1; i++) l = [...new Set(l.flatMap(x => [x, ...beside(g, ...x)]).map(x => key(...x)))].map(unkey); return l;
}

// ---------------------------------------------------------------- revealing
/** The players' map after something was found. x.level: on which floor. x.levels: whole floors nobody knew of. Doing it twice changes nothing more, in any order: a wall never closes a door that was found already. */
export function reveal(map, x) {
  const m = structuredClone(map), more = (o, k, l) => { if (!l?.length) return; o[k] ||= []; const h = new Set(o[k].map(i => i.id)); o[k].push(...l.filter(i => !h.has(i.id))); }; more(m, 'levels', x.levels); more(m, 'links', x.links);
  const t = x.level ? (m.levels || []).find(l => l.id === x.level) : m; if (!t) return m; const gone = new Set((x.drops || []).map(lineKey));
  if (t.floor && x.floor) t.floor = runs([...cells(t.floor), ...cells(x.floor)]); t.walls = (t.walls || []).filter(l => !gone.has(lineKey(l))); const w = new Set([...t.walls, ...(t.doors || []).map(d => d.line)].map(lineKey)); t.walls.push(...(x.walls || []).filter(l => !w.has(lineKey(l))));
  for (const k of ['doors', 'ground', 'decks', 'pictures', 'shapes', 'solids', 'zones']) more(t, k, x[k]); for (const k of ['sky', 'roofed']) if (x[k]?.length) t[k] = runs([...cells(t[k] || []), ...cells(x[k])]); return m;
}

// ---------------------------------------------------------------- something that changes during play: a bridge collapses, a room floods. dm.changes, FORMAT.md, "Changes"
/** The map with this change made (on) or taken back (off): { map, lost }. x: the entry itself, because the players' half has no list of them. On the players' half: after the finds, and only when x.find (if it has one) was found. lost: the spots nobody can stand on any more. */
export function change(map, x, on = true) {
  const m = structuredClone(map), lv = x.level || '', t = lv ? (m.levels || []).find(l => l.id === lv) : m, [out, into] = on ? [x.was, x.then] : [x.then, x.was]; if (!t) return { map: m, lost: [] };
  const take = (o, n) => { if (!o[n] || !out[n]?.length) return; const by = new Map(out[n].map(i => [i.id, i])); o[n] = o[n].flatMap(i => { const q = by.get(i.id); if (!q) return [i]; if (n !== 'ground') return []; const gone = new Set(cells(q.cells)), left = cells(i.cells).filter(k => !gone.has(k)); return left.length ? [{ ...i, cells: runs(left) }] : []; }); };
  const lay = (o, n, l = into[n]) => { if (!l?.length) return; o[n] ||= []; for (const i of l) { const had = o[n].find(q => q.id === i.id); if (had) { if (n === 'ground') had.cells = runs([...cells(had.cells), ...cells(i.cells)]); continue; } const after = into.after?.[i.id], p = after === undefined ? -1 : after === '' ? 0 : o[n].findIndex(q => q.id === after) + 1 || -1; o[n].splice(p < 0 ? o[n].length : p, 0, structuredClone(i)); } };
  if (t.floor) { const gone = new Set(cells(out.floor)); if (gone.size || into.floor?.length) t.floor = runs([...cells(t.floor).filter(k => !gone.has(k)), ...cells(into.floor)]); }
  { const gone = new Set((out.walls || []).map(lineKey)); t.walls = (t.walls || []).filter(l => !gone.has(lineKey(l))); const has = new Set(t.walls.map(lineKey)); t.walls.push(...(into.walls || []).filter(l => !has.has(lineKey(l)))); }
  for (const n of ['doors', 'ground', 'decks', 'shapes', 'solids', 'zones']) { take(t, n); lay(t, n); if (['shapes', 'solids', 'zones'].includes(n) && t[n] && !t[n].length) delete t[n]; } const there = new Set(levels(m).map(l => l.id)); take(m, 'links'); lay(m, 'links', into.links?.filter(l => [l.a, l.b].every(e => there.has(e.level || ''))));
  const a = ready(map, { level: lv }), b = ready(m, { level: lv }), lost = []; for (const k of new Set([...cells(x.cells), ...[...(out.decks || []), ...(into.decks || [])].flatMap(d => cells(d.cells))])) { const at = unkey(k); for (const d of ['', ...a.decks(...at)]) if (a.on(...at, d) && !b.on(...at, d)) lost.push({ at, level: lv, deck: d }); } return { map: m, lost };
}

/** Are two maps the same, whatever order their walls are in? */
export function sameMap(a, b) { const t = o => JSON.stringify(o, (k, v) => (k === 'walls' && Array.isArray(v) ? v.map(lineKey).sort() : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v)); return t(a) === t(b); }

// ---------------------------------------------------------------- the small coloured grid: one letter for each space, the way a map maker writes a map
/** rows: strings of one length. key: { letter: { kind, slow, solid, cover, danger, z, tall } }, '.' is bare floor and ' ' is nothing at all. Where floor meets nothing is a wall already, so `walls` is only for walls between two floors. */
export function fromGrid(rows, legend) {
  const floor = [], by = new Map(); rows.forEach((l, r) => [...l].forEach((x, c) => { if (x === ' ') return; floor.push(key(c, r)); if (x === '.') return; if (!legend[x]) throw new Error(`"${x}" at ${c},${r} isn't in the key`); if (!by.has(x)) by.set(x, []); by.get(x).push(key(c, r)); }));
  return { floor: runs(floor), walls: [], ground: [...by].map(([x, l]) => ({ id: `${legend[x].kind}-${unkey(l[0]).join('-')}`, ...legend[x], cells: runs(l) })) };
}
/** The other way: what is on top in each space. Good for looking at a map as text, or as a picture of one dot for each space. */
export function toGrid(map, letters = {}) {
  const g = map.grid, at = Array.from({ length: g.rows }, () => Array(g.cols).fill(map.floor ? ' ' : '.')), used = new Map(), pool = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789']; for (const k of cells(map.floor)) { const [c, r] = unkey(k); at[r][c] = '.'; }
  for (const x of map.ground || []) { const { id, cells: l, ...rest } = x, t = JSON.stringify(rest); if (!used.has(t)) used.set(t, letters[x.kind] || pool.shift()); for (const k of cells(l)) { const [c, r] = unkey(k); at[r][c] = used.get(t); } }
  return { rows: at.map(l => l.join('')), key: Object.fromEntries([...used].map(([t, l]) => [l, JSON.parse(t)])) };
}

// ---------------------------------------------------------------- checking
const LIST = 600, ITEM = 130000, PIC = 1500000, PACKED = 400000;      // what the site saves: docs/js/shared/savedrules.js (plain) and cloud/worker.js (MAX)
export function check(map, dm = null, { known = null, sheet = null } = {}) {
  const wrong = [], look = [], g = map.grid || {}, no = t => wrong.push(t), hm = t => look.push(t); const text = JSON.stringify({ ...map, name: '', about: '', source: 0 });
  if (map.format !== MAP) no('not a battle map'); if (map.version > VERSION) no(`made by a newer version (${map.version})`);
  if (!['square', 'hex'].includes(g.kind) || !(g.cols > 0 && g.rows > 0)) { no('the grid needs a kind, columns and rows'); return { wrong, look }; } if (!(g.px > 0)) no('the grid needs px, the size of a space on the picture'); if (!g.space?.n || !g.space?.unit) no('the grid needs what one space measures');
  if (!map.pictures?.length && !map.sheet) no('it needs a texture sheet or a picture'); if (!map.source?.from) no('no source'); const [W, H] = extent(g);
  for (const p of map.pictures || []) if (p.id === 'base' && (Math.abs(p.w - W * g.px - (g.at?.[0] || 0)) > g.px || Math.abs(p.h - H * g.px - (g.at?.[1] || 0)) > g.px)) hm(`the picture is ${p.w} x ${p.h}, the grid covers ${Math.round(W * g.px)} x ${Math.round(H * g.px)}`);
  for (const p of map.pictures || []) if (p.bytes > PIC) no(`picture ${p.id} is ${(p.bytes / 1e6).toFixed(1)} MB; the site takes ${PIC / 1e6}`);
  const ids = new Set(), one = (x, what) => { if (!x.id) no(`${what} without an id`); else if (ids.has(x.id)) no(`two things are called ${x.id}`); ids.add(x.id); };
  const same = new Map(), twice = (x, what) => { const t = JSON.stringify(x); if (same.get(x.id) !== t) one(x, what); same.set(x.id, t); };      // two secret ways to one room find the same things
  const onGrid = (r, what) => { for (const [c, y, n = 1] of r || []) if (!inGrid(g, c, y) || !inGrid(g, c + n - 1, y)) return no(`${what} goes off the grid at ${c},${y}`); }, onMap = (l, what) => { if (l?.length !== 4 || l.some((v, i) => !Number.isFinite(v) || v < -.01 || v > (i % 2 ? H : W) + .01)) no(`${what} isn't a line on the map: ${l}`); };
  const num = (v, what) => { if (v !== undefined && !Number.isFinite(v)) no(`${what} should be a number, in spaces`); };
  const part = (x, what) => { onGrid(x.sky, `${what} sky`); onGrid(x.roofed, `${what} roofed`); { const s = new Set(cells(x.sky || [])); if (cells(x.roofed || []).some(k => s.has(k))) no(`${what}: a space is both under a roof and under the open sky`); } for (const d of x.doors || []) { twice(d, 'a door'); if (d.bars !== undefined && (d.bars !== true || d.kind !== 'door')) no(`door ${d.id}: bars is true on a door of bars, and left out on every other one`); if (d.rail !== undefined && (d.rail !== true || d.kind !== 'window')) no(`door ${d.id}: rail is true on a railing (kind window), and left out on every other one`); onMap(d.line, `${what} door ${d.id}`); } for (const q of x.ground || []) { twice(q, 'ground'); onGrid(q.cells, q.id); if (sheet && !sheet.kinds[q.kind]) no(`${q.id}: the texture sheet has no "${q.kind}"`); if (!COVER.includes(q.cover || '')) no(`${q.id}: unknown cover "${q.cover}"`); num(q.z, `${q.id}: z`); num(q.tall, `${q.id}: tall`); }
    for (const d of x.decks || []) { twice(d, 'a deck'); onGrid(d.cells, d.id); if (!Number.isFinite(d.z)) no(`${d.id} needs z, how high it is`); if (/[@#]/.test(d.id)) no(`${d.id}: no @ or # in a name`); if (sheet && !sheet.kinds[d.kind]) no(`${d.id}: the texture sheet has no "${d.kind}"`); }
    for (const q of x.zones || []) { onGrid(q.cells, q.id); if (typeof q.rule !== 'string' || !/^[a-z][a-z-]{1,30}$/.test(q.rule) || !q.cells?.length) no(`${q.id}: a special area needs a rule and spaces`); if (q.cover !== undefined && !COVER.includes(q.cover)) no(`${q.id}: unknown cover "${q.cover}"`); const h = q.harm; if (h && (!/^\d{1,3}(d\d{1,3})?([+-]\d{1,3})?$/.test(h.d) || !Array.isArray(h.when) || !h.when.length || !h.when.every(w => ['enter', 'start', 'end'].includes(w)) || h.save && !(h.save.a && h.save.dc > 0))) no(`${q.id}: harm needs dice, when, and for a save what to roll and how high`); }
    for (const q of x.solids || []) { onGrid(q.cells, q.id); if (!q.kind || !q.cells?.length) no(`${q.id}: something filled in needs a kind and spaces`); if (q.round ? q.round.length !== 4 || !q.round.every(Number.isFinite) : q.points && !(q.points.length > 2 && q.points.every(p => p.length === 2 && p.every(Number.isFinite)))) no(`${q.id}: the outline needs round [x, y, w, h] or three points or more`); }
    for (const q of x.shapes || []) { twice(q, 'an outline'); onGrid(q.cells, q.id); if (!q.cells?.length) no(`${q.id}: an outline without spaces`); if (q.round ? q.round.length !== 4 || !q.round.every(Number.isFinite) || !(q.round[2] > 0 && q.round[3] > 0) : !(q.points?.length > 2) || !q.points.every(p => p.length === 2 && p.every(Number.isFinite))) no(`${q.id}: the outline needs round [x, y, w, h] or three points or more`); }
    onGrid(x.floor, `${what || 'the'} floor`); for (const l of x.walls || []) onMap(l, `${what} wall`); for (const l of x.levels || []) { twice(l, 'a level'); if (/[@#]/.test(l.id)) no(`${l.id}: no @ or # in a name`); num(l.z, `${l.id}: z`); if (!l.floor) no(`level ${l.id} needs a floor`); part(l, l.id); } for (const l of x.links || []) { twice(l, 'a link'); num(l.cost, `${l.id}: cost`); if (!LINKS.includes(l.kind)) no(`${l.id}: unknown kind of link "${l.kind}"`); } }; part(map, '');
  const ends = (m, who) => { const l = new Set(levels(m).map(x => x.id)); for (const x of m.links || []) for (const e of [x.a, x.b]) if (!l.has(e.level || '') || !ready(m, { level: e.level || '' }).on(...e.at, e.deck || '')) no(`${x.id}: nothing to stand on at ${spot(e)}${who}`); }; ends(map, ' on the players’ map');
  for (const p of map.places || []) { one(p, 'a place'); onGrid(p.cells, p.id); if (!PLACES[p.kind]) no(`${p.id}: unknown kind of place "${p.kind}"`); }
  const start = (map.places || []).filter(p => ['start', 'pcs'].includes(p.kind)); if (!start.length) hm('nowhere for the party to start');
  // nothing secret in the players' half
  for (const w of ['secret', 'trap', 'hidden', 'creatures', 'reveals', 'locks', 'notes', 'waves']) if (new RegExp(w === 'waves' ? '"waves"' : `"[^"]*${w}[^"]*"`, 'i').test(text)) no(`the players' half has "${w}" in it`);
  let all = map;
  if (dm) {
    if (dm.format !== DM || dm.map !== map.id) no('the DM half belongs to another map');
    const seen = map.floor && new Set(cells(map.floor));
    for (const x of dm.reveals || []) { one(x, 'something to find'); part(x, x.id); if (x.level && !(all.levels || []).some(l => l.id === x.level)) no(`${x.id}: there is no level ${x.level} yet`); if (!['floor', 'drops', 'walls', 'doors', 'ground', 'decks', 'levels', 'links'].some(k => x[k]?.length)) no(`${x.id} changes nothing`); if (!x.level && x.floor && cells(x.floor).some(k => seen?.has(k))) no(`${x.id}: part of it is on the players' map already`); all = reveal(all, x); }
    ends(all, ''); const doors = new Set(levels(all).flatMap(l => l.doors || []).map(d => d.id)); for (const l of dm.locks || []) if (!doors.has(l.door)) no(`a lock on a door that isn't there: ${l.door}`);
    for (const t of dm.traps || []) { one(t, 'a trap'); onGrid(t.cells, t.id); } part({ zones: dm.zones }, ''); for (const z of dm.zones || []) one(z, 'a special area');
    const finds = new Set((dm.reveals || []).map(x => x.id));
    for (const x of dm.changes || []) { one(x, 'a change'); onGrid(x.cells, x.id); if (!x.was || !x.then || !x.cells?.length) { no(`${x.id}: a change needs was, then and spaces`); continue; } if (x.level && !(all.levels || []).some(l => l.id === x.level)) no(`${x.id}: there is no level ${x.level}`); if ([x.find || []].flat().some(f => !finds.has(f))) no(`${x.id}: there is no find ${x.find}`); const after = change(all, x).map; part({ zones: x.then.zones }, ''); for (const l of levels(after)) for (const w of [...(l.walls || []), ...(l.doors || []).map(d => d.line)]) onMap(w, `${x.id}: a wall`); ends(after, ` after ${x.id}`); if (!sameMap(change(after, x, false).map, all)) no(`${x.id} can't be taken back exactly`); }
    const of = new Map(levels(all).map(l => [l.id, ready(all, { doors: 'open', level: l.id })])), m = of.get(''), from = start[0] && cells(start[0].cells).map(unkey).find(k => m.free(...k)), can = from && reach(all, from, Infinity, { doors: 'open', climb: true }), taken = new Map();
    for (const x of dm.creatures || []) {
      one(x, 'a creature'); num(x.up, `${x.id}: up`); num(x.hp, `${x.id}: hp`); num(x.ac, `${x.id}: ac`); if (known && x.ref && !known(x.ref)) no(`${x.id}: nobody called ${x.ref} in the book`); const l = of.get(x.level || ''); if (!l) { no(`${x.id}: there is no level ${x.level}`); continue; } const at = footprint(g, x.at, x.size), name = k => spot({ at: k, deck: x.deck, level: x.level });
      if (at.some(k => !l.on(...k, x.deck || ''))) no(`${x.id} stands in something solid or off the floor`); else if (can && !x.up && !at.some(k => can.has(name(k)))) no(`${x.id} can't be reached from the start`);
      if (!x.wave) for (const k of at) { const w = `${name(k)}^${x.up || 0}`, o = taken.get(w); if (o) no(`${x.id} and ${o} stand on the same space`); taken.set(w, x.id); }
    }
    if (can) for (const l of levels(all)) if (l.floor) { const lost = cells(l.floor).filter(k => of.get(l.id).free(...unkey(k)) && !can.has(spot({ at: unkey(k), level: l.id }))).length; if (lost) hm(`${lost} spaces of floor can't be reached from the start${l.id ? ` (${l.id})` : ''}`); }
  }
  const long = (o, at) => { if (Array.isArray(o) && o.length > LIST) hm(`${at} has ${o.length} entries: save it as text, or the site cuts it after ${LIST}`); if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) long(v, k); }; long(map, 'map'); if (dm) long(dm, 'dm');
  for (const [n, o] of [['players’', map], ['DM', dm]]) { const size = o ? JSON.stringify(o).length : 0; if (size > PACKED) no(`the ${n} half is ${size} characters; at most ${PACKED}`); else if (size > ITEM) hm(`the ${n} half is ${size} characters: save it packed (docs/js/maps/keep.js), one saved item takes ${ITEM}`); }
  return { wrong, look };
}
