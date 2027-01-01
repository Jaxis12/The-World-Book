// Cover that breaks (Cyberpunk RED): what an object is made of, what stands between a shot and its target, and what is gone from the map afterwards.
// How much each material takes comes from the book, in '@tables' (cprcards.mjs). Which object is made of what is our own choice, because the maps don't say it.
import { cells, center, footprint, key, levels, runs, unkey } from '../mapformat.js';
import { cellOf } from './area.js';
const MADE = {
  'steel thick': 'engine reactor turret bunker mechwall boiler escapepod dropship', 'steel thin': 'car carb cary oldcar oldtruck van truck container dumpster vending locker cargo bunk console blue aerocar rover craft server computer filing stove fridge tank barrels cage weaponrack motorcycle wreck arcade pinball washer gunrack autoturret girder pickup freezershelf powergen radar cryo teleporter ac oven medbed',
  'stone thick': 'rock cave boulder rocks tomb sarcophagus altar stone mountain', 'stone thin': 'statue gravestone well fountain stalagmite fireplace hearth idol crystals bridge rubble',
  'concrete thick': 'pillar wall building barrier paving concrete', 'concrete thin': 'crater heap sandbags', 'wood thick': 'oak pine trees log stump fallen counter crates crate', 'wood thin': 'pooltable drums amp table desk bookcase books shelf wardrobe closet rack boat cart wagon chest piano clock coffin barricade workbench wood stall dining bed bed2',
  'glass thick': 'optable vat museumcase mummycase', 'plaster thick': 'booth sofa armchair plaster', 'plaster thin': 'tent hay sacks bush brush',
}, OF = new Map(Object.entries(MADE).flatMap(([m, l]) => l.split(' ').map(k => [k, m.split(' ')])));
/** These hide a whole person who ducks, whatever the map says about them. */
const WHOLE = new Set('car carb cary oldcar oldtruck van truck pickup container dumpster vending arcade counter barrier crate cargo server sandbags barricade'.split(' ')), PLAIN = { car: 'car', carb: 'car', cary: 'car', oldcar: 'car', aerocar: 'aerocar', oldtruck: 'truck', counter: 'counter', vending: 'vending machine', pooltable: 'pool table', pinball: 'pinball machine', arcade: 'arcade machine', drums: 'drum kit', amp: 'amplifier', washer: 'washing machine', gunrack: 'gun rack', autoturret: 'turret', pickup: 'pickup truck', freezershelf: 'freezer shelf', cargo: 'cargo', rocks: 'rocks', oak: 'tree', pine: 'tree', trees: 'trees', books: 'bookcase', optable: 'operating table', carB: 'car' };
const base = kind => String(kind).split('-').at(-1), plainOf = k => PLAIN[k] || k;
/** ['steel', 'thin'], or null: nothing we know that stops a bullet. */
export const madeOf = kind => OF.get(base(kind)) || null;
/** The book counts cover in pieces of 2 by 2 metres. */
const span = ft => Math.max(1, Math.round(2 / ft)), part = (lv, [c, r], ft) => `${lv}|${Math.floor(c / span(ft))},${Math.floor(r / span(ft))}`;
const lists = new WeakMap(); function standing(map, lv) { let m = lists.get(map); if (!m) lists.set(map, m = new Map()); if (m.has(lv)) return m.get(lv); const L = levels(map).find(l => l.id === lv) || map, o = new Map(); for (const g of L.ground || []) { const b = base(g.kind), made = madeOf(b); if (!made || g.kind === 'area' || !(['most', 'all'].includes(g.cover) || WHOLE.has(b))) continue; for (const k of cells(g.cells)) o.set(k, { n: plainOf(b), made }); } m.set(lv, o); return o; }
const full = (made, hp) => hp?.[made[0]]?.[made[1] === 'thick' ? 0 : 1] || 0;
/** What a shot from a to b hits first: { k, n, hp, max }, or null. It has to stand right beside the target, on the line between them. Somebody who's right beside it themself shoots over it. from: a spot in map spaces, for an explosion. */
export function shelter(map, a, b, hp, wreck, ft = 2, from = null, cars = []) {
  hp ||= {}; if ((a.level || '') !== (b.level || '')) return null; const g = map.grid, lv = b.level || '', o = standing(map, lv); if (!o.size && !cars.length) return null; const wheels = new Map(cars.flatMap(c => c.cells.map(k => [key(...k), c]))); const mid = f => { const l = footprint(g, f.at, f.size).map(k => center(g, ...k)); return [0, 1].map(i => l.reduce((s, k) => s + k[i], 0) / l.length); }, fb = footprint(g, b.at, b.size), fa = from ? [] : footprint(g, a.at, a.size), by = (l, k) => l.some(q => Math.max(Math.abs(q[0] - k[0]), Math.abs(q[1] - k[1])) <= 1);
  const A = from || mid(a), B = mid(b), own = new Set([...fa, ...fb].map(k => key(...k))), n = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / .1), on = new Map(); for (let i = 1; i < n; i++) { const k = key(...cellOf(g, [A[0] + (B[0] - A[0]) * i / n + 1e-4, A[1] + (B[1] - A[1]) * i / n + 2e-4])); if (!own.has(k)) on.set(k, (on.get(k) || 0) + 1); }
  for (const [k, times] of on) { const x = o.get(k), q = unkey(k), car = wheels.get(k); if (car && times >= 4 && by(fb, q) && !by(fa, q)) return { k: `car:${car.id}`, car: car.id, n: car.n, hp: car.hp, max: car.max }; if (!x || times < 4 || !by(fb, q) || by(fa, q)) continue; const max = full(x.made, hp), id = part(lv, q, ft), lost = wreck?.[id] || 0; if (max > 0 && lost !== 'x' && lost < max) return { k: id, n: x.n, hp: max - lost, max }; } return null;
}
/** Takes damage off a piece. Answers what is left; at 0 it's gone from the map. */
export function strain(wreck, s, dmg) { const left = Math.max(0, s.hp - dmg); return { left, wreck: { ...wreck, [s.k]: left ? s.max - left : 'x' } }; }
export const goneIn = wreck => Object.keys(wreck || {}).filter(k => wreck[k] === 'x');
/** The map without what's broken. Whoever stood behind it stands in the open. */
export function broken(map, wreck, ft = 2) {
  const gone = new Set(goneIn(wreck)); if (!gone.size) return map; const one = (L, lv) => ({ ...L, ground: (L.ground || []).flatMap(g => { const b = base(g.kind); if (!madeOf(b) || !(['most', 'all'].includes(g.cover) || WHOLE.has(b))) return [g]; const all = cells(g.cells), left = all.filter(k => !gone.has(part(lv, unkey(k), ft))); return left.length === all.length ? [g] : left.length ? [{ ...g, cells: runs(left) }] : []; }) });
  return { ...one(map, ''), ...(map.levels ? { levels: map.levels.map(l => one(l, l.id)) } : {}) };
}
