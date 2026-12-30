// Turns a floor plan from a campaign (docs/js/story/planmap.js: rooms, ways between them, things) into a battle map in two halves.
// Rooms you can only get to through a secret way are left out of the players' half. What the plan doesn't say and this fills in is listed in source.filled.
import { MAP, DM, VERSION, beside, cells, footprint, inGrid, key, lineKey, reach, ready, reveal, runs, side, unkey } from './mapformat.js';

// what each thing on a plan means in a fight. cover: some, most, all. The plans don't say, so these are our guesses, for the DM to change
const THING = {
  water: { slow: true }, lava: { danger: 'Lava' }, pit: { danger: 'A drop' }, trees: { slow: true, cover: 'some' }, rocks: { slow: true, cover: 'some' }, rubble: { slow: true }, web: { slow: true, danger: 'Webs' }, fire: { danger: 'Fire' },
  pillar: { solid: true, cover: 'most' }, statue: { solid: true, cover: 'most' }, wall: { solid: true, cover: 'all' }, table: { slow: true, cover: 'some' }, bed: { slow: true, cover: 'some' }, altar: { slow: true, cover: 'some' }, chest: {}, stairs: {}, boat: {},
};
/** How many 5-foot squares one square of the plan is, or 0 if it can't be a battle map as it is. */
export const fold = p => { const m = /(\d+)\s*(?:feet|foot|ft)/i.exec(p.scale || ''); return !m || /not to scale/i.test(p.scale) || !['dungeon', 'building', 'cave'].includes(p.look) ? 0 : { 5: 1, 10: 2 }[m[1]] || 0; };

function way(a, b) {      // as planmap.js draws it: straight where they face each other, otherwise round one corner
  const x0 = Math.max(a.x, b.x), x1 = Math.min(a.x + a.w, b.x + b.w), y0 = Math.max(a.y, b.y), y1 = Math.min(a.y + a.h, b.y + b.h), ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2;
  if (x1 - x0 >= .8) { const x = (x0 + x1) / 2; return [[x, ay], [x, by]]; } if (y1 - y0 >= .8) { const y = (y0 + y1) / 2; return [[ax, y], [bx, y]]; } return [[ax, ay], [bx, ay], [bx, by]];
}
const gridOf = (p, f) => ({ kind: 'square', cols: Math.ceil(p.w * f), rows: Math.ceil(p.h * f) });
function lay(p, f, rooms) {      // which room each space belongs to
  const g = gridOf(p, f), own = new Map();
  for (const a of [...rooms].sort((x, y) => y.w * y.h - x.w * x.h)) {
    const X = a.x * f, Y = a.y * f, w = a.w * f, h = a.h * f;
    for (let r = Math.floor(Y); r < Y + h; r++) for (let c = Math.floor(X); c < X + w; c++) { const dx = Math.abs((c + .5 - X - w / 2) / (w / 2)), dy = Math.abs((r + .5 - Y - h / 2) / (h / 2)), n = a.shape === 'round' ? 2 : a.shape === 'cave' ? 3.2 : 0; if (inGrid(g, c, r) && c + .5 > X && c + .5 < X + w && r + .5 > Y && r + .5 < Y + h && (!n || dx ** n + dy ** n <= 1.02)) own.set(key(c, r), a.n); }
  }
  return own;
}
/** The spaces each way runs over, from the last one in its first room to the first in its other. As drawn on the plan, unless that cuts through something else: then round it. */
function routes(p, f, rooms, ways) {
  const g = gridOf(p, f), own = lay(p, f, rooms), taken = new Set(), out = new Map(); let cut = 0;
  for (const x of ways) {
    const a = rooms.find(r => r.n === x.a), b = rooms.find(r => r.n === x.b); if (!a || !b || a === b) continue; const line = [], pts = way(a, b).map(q => q.map(v => v * f));
    const at = v => Math.floor(v - 1e-9), put = q => { const c = [Math.min(g.cols - 1, Math.max(0, at(q[0]))), Math.min(g.rows - 1, Math.max(0, at(q[1])))], l = line.at(-1); if (l && l[0] === c[0] && l[1] === c[1]) return; if (l && l[0] !== c[0] && l[1] !== c[1]) line.push([c[0], l[1]]); line.push(c); };
    for (let k = 1; k < pts.length; k++) { const n = Math.ceil(Math.max(Math.abs(pts[k][0] - pts[k - 1][0]), Math.abs(pts[k][1] - pts[k - 1][1])) * 4) || 1; for (let j = 0; j <= n; j++) put(pts[k].map((v, d) => pts[k - 1][d] + (v - pts[k - 1][d]) * j / n)); }
    let s = 0, t = line.findIndex(q => own.get(key(...q)) === b.n); if (t < 0) t = line.length - 1; for (let k = 0; k < t; k++) if (own.get(key(...line[k])) === a.n) s = k; let run = line.slice(s, t + 1);
    const inRoom = l => l.slice(1, -1).some(q => own.has(key(...q))), round = no => {      // the shortest way over nothing but rock
      const from = new Map(), q = [...own].filter(([, o]) => o === a.n).map(([k]) => k); q.forEach(k => from.set(k, null)); for (let i = 0; i < q.length; i++) for (const c of beside(g, ...unkey(q[i]))) { const k = key(...c); if (from.has(k)) continue; if (own.get(k) === b.n) { const l = [c]; for (let y = q[i]; y; y = from.get(y)) l.unshift(unkey(y)); return l; } if (own.has(k) || no.has(k)) continue; from.set(k, q[i]); q.push(k); } return null; };
    if (inRoom(run)) { run = round(taken) || round(new Set()) || run; if (inRoom(run)) cut++; } run.slice(1, -1).forEach(q => taken.add(key(...q))); out.set(x, run);
  }
  return { out, cut };
}
function build(p, f, rooms, ways, things, lines) {
  const g = gridOf(p, f), own = lay(p, f, rooms), open = new Set(), doors = [], pair = (a, b) => [key(...a), key(...b)].sort().join('|');
  ways.forEach((x, i) => {
    const run = lines.get(x), kind = { door: 'door', locked: 'door', secret: 'door' }[x.kind]; if (!run) return;
    const gap = run.slice(1, -1).filter(q => !own.has(key(...q))); for (const q of gap) own.set(key(...q), `way${i}`); for (let k = 1; k < run.length; k++) open.add(pair(run[k - 1], run[k]));
    if (kind && run.length > 1) { const put2 = (u, v) => { const l = side(g, u, v), id = `door-${(l[0] + l[2]) / 2}-${(l[1] + l[3]) / 2}`; if (!doors.some(d => d.id === id)) doors.push({ id, kind, line: l, way: x }); }; put2(run[0], run[1]); if (gap.length > 1) put2(run.at(-2), run.at(-1)); }
  });
  const walls = new Map(), set = new Set(doors.map(d => lineKey(d.line)));
  for (const [k, o] of own) { const [c, r] = k.split(',').map(Number); for (const b of beside(g, c, r)) { const q = own.get(key(...b)); if (q === undefined || q === o || open.has(pair([c, r], b))) continue; const l = side(g, [c, r], b); if (!set.has(lineKey(l))) walls.set(lineKey(l), l); } }
  const ground = things.map(t => { const l = []; for (let r = Math.floor(t.y * f); r < (t.y + t.h) * f; r++) for (let c = Math.floor(t.x * f); c < (t.x + t.w) * f; c++) if (own.has(key(c, r))) l.push(key(c, r)); return { id: `${t.kind}-${t.x * f}-${t.y * f}`, kind: t.kind, cells: runs(l), ...(THING[t.kind] || {}) }; }).filter(t => t.cells.length);
  return { g, own, doors, walls, ground };
}
export function fromPlan(p, { id, name = p.title || 'A map', from = 'A campaign’s floor plan', px = 70, start = '' } = {}) {
  const f = fold(p); if (!f) return null; const rooms = p.areas.filter(a => a.shape !== 'point'), has = new Set(rooms.map(a => a.n)), ways = p.paths.filter(x => has.has(x.a) && has.has(x.b) && x.kind !== 'river'), secret = ways.filter(x => x.kind === 'secret'), plain = ways.filter(x => x.kind !== 'secret');
  // everything joined to the first room without a secret way is in sight; a part that only a secret way leads to is not. Loose parts with no way at all stay in sight
  const join = (s, w) => { const l = new Set(s); for (let n = -1; n !== l.size;) { n = l.size; for (const x of w) if (l.has(x.a) || l.has(x.b)) { l.add(x.a); l.add(x.b); } } return l; }, first = start || rooms[0]?.n, open = join([first], plain);
  const hid = new Set(rooms.map(a => a.n).filter(n => !open.has(n) && [...join([n], plain)].some(m => secret.some(x => x.a === m || x.b === m))));
  const inside = (t, l) => l.some(a => t.x < a.x + a.w && t.x + t.w > a.x && t.y < a.y + a.h && t.y + t.h > a.y), see = rooms.filter(a => !hid.has(a.n)), traps = p.things.filter(t => t.kind === 'trap'), things = p.things.filter(t => t.kind !== 'trap'), shown = things.filter(t => inside(t, see));
  const strip = d => ({ id: d.id, kind: d.kind, line: d.line, open: false }), { out: lines, cut } = routes(p, f, rooms, [...plain, ...secret]), A = build(p, f, see, plain.filter(x => !hid.has(x.a) && !hid.has(x.b)), shown, lines), { cols, rows } = A.g;
  const deep = [...new Set([...(p.note || '').matchAll(/(\d+) feet deep/gi)].map(m => +m[1]))], pits = things.filter(t => t.kind === 'pit'), z = deep.length === 1 ? -deep[0] / 5 : 0;      // only when the plan's own note gives one depth
  const map = { format: MAP, version: VERSION, id, name, games: ['dnd'], about: '', look: p.look, grid: { kind: 'square', cols, rows, space: { n: 5, unit: 'ft' }, px, at: [0, 0] }, sheet: 'basic', floor: runs(A.own.keys()), walls: [...A.walls.values()], doors: A.doors.map(strip), ground: A.ground,
    places: [{ id: 'start', kind: 'start', cells: runs([...A.own].filter(([, o]) => o === first).map(([k]) => k)) }], source: { from, by: 'World Book', licence: 'Private', filled: ['What each thing does in a fight (cover, slow ground, dangers)', 'That the party starts in the first room'] } };
  const reveals = secret.map((x, i) => {
    const more = join([x.a, x.b].filter(n => hid.has(n)), plain), list = rooms.filter(a => !hid.has(a.n) || more.has(a.n)), old = new Set(shown), B = build(p, f, list, [...plain.filter(y => list.some(a => a.n === y.a) && list.some(a => a.n === y.b)), x], [...shown, ...things.filter(t => !old.has(t) && inside(t, list))], lines);
    const was = new Set(A.doors.map(d => d.id)), gr = new Set(A.ground.map(t => t.id)); return { id: `find-${i + 1}`, name: `The secret way between ${[x.a, x.b].map(n => rooms.find(a => a.n === n).name || n).join(' and ')}`, floor: runs([...B.own.keys()].filter(k => !A.own.has(k))), walls: [...B.walls].filter(([k]) => !A.walls.has(k)).map(([, l]) => l), drops: [...A.walls].filter(([k]) => !B.walls.has(k)).map(([, l]) => l), doors: B.doors.filter(d => !was.has(d.id)).map(strip), ground: B.ground.filter(t => !gr.has(t.id)) };
  });
  const C = build(p, f, rooms, ways, traps, lines), dm = { format: DM, version: VERSION, map: id, rooms: rooms.map(a => ({ n: a.n, name: a.name, ...(a.to ? { to: a.to } : {}), cells: runs([...C.own].filter(([, o]) => o === a.n).map(([k]) => k)) })), locks: A.doors.filter(d => d.way.kind === 'locked').map(d => ({ door: d.id, note: 'Locked' })), traps: C.ground.map(t => ({ id: t.id, cells: t.cells, name: 'A trap', note: '' })), creatures: [], reveals, notes: [...(p.note ? [{ text: p.note }] : []), ...(cut ? [{ text: 'Check: a way on this plan runs through another room.' }] : [])] };
  if (z) for (const l of [A.ground, ...reveals.map(r => r.ground)]) for (const x of l) if (x.kind === 'pit') { x.z = z; delete x.danger; }
  if (pits.length && !z) dm.notes.push({ text: 'Check: the plan doesn’t say how deep the drops are.' }); return { map, dm };
}

/** Puts a campaign's own fights on its map. fights: [{ to: the bubble, name, note, foes: [{ ref, name, n }] }]. big(ref): how many spaces across. Nobody is made up; only where they stand is ours. */
export function place({ map, dm }, fights, big = () => 1, called = r => r) {
  const all = dm.reveals.reduce(reveal, map), m = ready(all, { doors: 'open' }), at0 = unkey(cells(map.places[0].cells)[0]), can = reach(all, at0, Infinity, { doors: 'open' }), used = new Set(), rough = new Set((all.ground || []).filter(x => x.slow || x.danger || x.kind === 'chest').flatMap(x => cells(x.cells))), left = []; let id = 0;
  fights.forEach((f, i) => {
    const rooms = dm.rooms.filter(r => r.to === f.to), words = `${f.name} ${f.note || ''}`.toLowerCase(), room = rooms.find(r => words.includes(r.name.toLowerCase())) || rooms.find(r => r.name.toLowerCase().split(/\W+/).some(w => w.length > 4 && words.includes(w))) || [...rooms].sort((a, b) => cells(b.cells).length - cells(a.cells).length)[0]; if (!room) { left.push(f.name); return; }
    if (rooms.length > 1) dm.notes.push({ text: `Check: "${f.name}" was put in ${room.name}, one of ${rooms.length} rooms it could belong to.` }); const c = cells(room.cells).map(unkey), mid = [0, 1].map(j => c.reduce((n, k) => n + k[j], 0) / c.length), spots = c.sort((a, b) => Math.hypot(a[0] - mid[0], a[1] - mid[1]) - Math.hypot(b[0] - mid[0], b[1] - mid[1]));
    for (const x of f.foes) for (let n = 1; n <= (x.n || 1); n++) {
      const size = big(x.ref), ok = gap => spots.find(k => { const l = footprint(map.grid, k, size); return (!gap || !l.some(q => rough.has(key(...q)))) && l.every(q => m.free(...q) && !used.has(key(...q))) && l.some(q => can.has(key(...q))) && (!gap || l.every(([a, b]) => ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => used.has(key(a + u, b + v))))); }), at = ok(true) || ok(false), name = (x.name || called(x.ref)) + ((x.n || 1) > 1 ? ` ${n}` : '');
      if (!at) { left.push(`${name} (${f.name})`); continue; } footprint(map.grid, at, size).forEach(k => used.add(key(...k))); dm.creatures.push({ id: `foe-${++id}`, ref: x.ref, name, at, size, seen: false, group: `fight-${i + 1}` });
    }
  });
  map.source.filled.push('Where in each room the monsters stand'); return left;
}
