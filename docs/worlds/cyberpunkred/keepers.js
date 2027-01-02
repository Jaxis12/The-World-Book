// Who sells what in Night City, and where they stand on a battle map. The list itself is the book's, so it's private: the row 'places' beside the maps, keepers: { people: [{ who, at: [place], name, only: [goods] }], kinds: { bar: { name, only } } }.
// Goods: 'drugs' (a whole list), 'gear:Tools' (one group of it) or 'gear/skateboard' (one thing); wares.js reads the same. Plain sums, without a page.
import { cells, levels, ready, unkey } from '../../maps/mapformat.js';
import { goodsOf, useOf } from './placemaps.js';

/** The people who sell at one of these places (a place has an id in every book it's in). */
export const keepersAt = (k, ids) => (k?.people || []).filter(x => x.at.some(a => ids.includes(a)));
export const keeperOf = (k, who) => (k?.people || []).find(x => x.who === who) || null;
/** Shops as the live table knows them: 'keeper:<person>', 'kind:<kind>'. -> { name, only } */
export const shopBy = (k, id) => { const [a, b] = id.split(':'), x = a === 'keeper' ? keeperOf(k, b) : a === 'kind' ? k?.kinds?.[b] : null; return x?.only?.length ? x : null; };
/** What a place sells when nobody in the book is named for it: { id, name } by what kind of place it is, or null. A market is the whole street. */
export function sellsAt(k, place) {
  const kind = String(place.kind || '').toLowerCase(), use = useOf(kind); if (use === 'shop' && /market/.test(kind)) return { id: 'stall:', name: 'the market' };
  const key = /ripper|\bclinic|body bank/.test(kind) ? 'clinic' : /car dealer|\bgarage\b(?! and housing)/.test(kind) ? 'wheels' : use === 'bar' && !/food|caf|coffee|brothel/.test(kind) ? 'bar' : use === 'restaurant' || (use === 'bar' && /food/.test(kind)) ? 'restaurant' : use === 'shop' ? Object.keys(k?.kinds || {}).find(n => goodsOf(place)?.[0].source.includes(n)) : '';
  const x = key && k?.kinds?.[key]; return x ? { id: `kind:${key}`, name: x.name } : null;
}

const COUNTER = [/counter/, /\bbar\b|-bar$/, /stall|booth|cart/, /desk|labbench|operating|medbed/, /gunrack|shelf|rack/, /stove|oven|grill/, /table/];
/** Where n sellers stand: beside a counter, on the side away from the way in, each at another one while there are enough. The ground floor goes first. [{ at, level }] */
export function spots(map, n, taken = []) { const pick = []; for (const s of counters(map, taken)) { if (pick.length >= n) break; if (!near(pick, s)) pick.push(s); } return pick.map(({ at, level }) => ({ at, level })); }
const near = (l, s) => l.some(p => p.level === s.level && Math.abs(p.at[0] - s.at[0]) + Math.abs(p.at[1] - s.at[1]) < 2);
/** Every place to sell from, the best first. */
function counters(map, taken) {
  const out = [], used = new Set(taken.map(f => `${f.level || ''}|${f.at}`)), way = (map.places || []).filter(p => ['start', 'pcs'].includes(p.kind)).flatMap(p => cells(p.cells));
  for (const L of levels(map)) {
    const m = ready(map, { level: L.id, doors: 'open' }), links = (map.links || []).flatMap(l => [l.a, l.b]).filter(e => (e.level || '') === L.id && !e.deck).map(e => `${e.at}`), from = (L.id ? links : way).filter(k => m.free(...unkey(k))), dist = new Map(from.map(k => [k, 0])), line = [...from];
    for (let i = 0; i < line.length; i++) { const [c, r] = unkey(line[i]); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${c + x},${r + y}`; if (!dist.has(k) && m.step([c, r], '', [c + x, r + y], '')) { dist.set(k, dist.get(line[i]) + 1); line.push(k); } } }
    const stairs = new Set(links), busy = new Set((L.ground || []).filter(g => g.solid || g.slow || /stair/.test(g.kind)).flatMap(g => cells(g.cells))), ok = k => dist.has(k) && m.free(...unkey(k)) && !busy.has(k) && !stairs.has(k) && !used.has(`${L.id}|${k}`);
    for (const [rank, rx] of COUNTER.entries()) for (const g of (L.ground || []).filter(x => rx.test(x.kind))) {
      const own = cells(g.cells), by = [...new Set(own.flatMap(k => { const [c, r] = unkey(k); return [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].map(String); }))].filter(ok).sort((a, b) => dist.get(b) - dist.get(a)); if (by.length) out.push({ at: unkey(by[0]), level: L.id, rank });
    }
    if (!L.id && !out.length) { const far = [...dist.keys()].filter(ok).sort((a, b) => dist.get(b) - dist.get(a))[0]; if (far) out.push({ at: unkey(far), level: '', rank: 9 }); }
  }
  const late = s => s.rank + (s.level ? 4.5 : 0); return out.sort((a, b) => late(a) - late(b));
}
/** Where nobody has a shop, when there's anything better. */
const BACK = /stair|toilet|bath|security|loading|closet|stor(?:e|age) ?(?:room|$)|stock|storage|staff|elevator|hallway|bedroom|freezer|back room|quarters|management|apartment|ambulance|utility|office/i;
/** Is this room theirs: does it carry a word of the shop's name, or say what they do? */
const OWN = [[/^services\/drink/, /\bbar\b|liquor/i], [/^gear:Food$/, /bodega|grocer/i], [/^fashion$/, /cloth/i], [/^vehicles/, /garage|showroom|\blot\b/i], [/^cyberware$/, /clinic|ripper|medbay|surgery|doc\b/i], [/^drugs$/, /drug|pharmac/i]];
const theirs = (x, room) => { const t = ` ${room.name.toLowerCase()} `, w = (x.name || '').toLowerCase().replace(/[’']s\b/g, '').split(/[^a-z0-9]+/).filter(a => a.length > 4 && a !== 'hope' && a !== 'forlorn'); return w.some(a => t.includes(a)) ? 2 : OWN.some(([g, r]) => x.only.some(o => g.test(o)) && r.test(t)) ? 1 : 0; };
/** The sellers of a place as creatures of its map, in sight from the start: they're no secret. Whoever the map has already stays where they are. */
export function standing(k, ids, { map, dm }, nameOf) {
  const here = new Set((dm.creatures || []).filter(c => !c.wave).map(c => c.ref)), l = keepersAt(k, ids).filter(x => !here.has(x.who)), at = [], rooms = (dm.rooms || []).map(r => ({ ...r, in: new Set(cells(r.cells)) })), roomAt = s => rooms.find(r => (r.level || '') === s.level && r.in.has(String(s.at)));
  const odd = s => { const r = roomAt(s); return rooms.length && (!r || BACK.test(r.name)) ? 1 : 0; }, all = counters(map, dm.creatures || []).map((s, i) => [odd(s), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
  for (const x of l) { const best = rooms.map(r => [theirs(x, r), r]).filter(r => r[0]).sort((a, b) => b[0] - a[0]), free = all.filter(s => !near(at.filter(Boolean), s)), own = best.map(([, r]) => free.find(s => s.level === (r.level || '') && r.in.has(String(s.at)))).find(Boolean); at.push(own || free[0]); }
  return l.map((x, i) => [x, i]).filter(([, i]) => at[i]).map(([x, i]) => ({ id: `keeper-${i + 1}`, ref: x.who, name: nameOf(x.who) || x.name, at: at[i].at, ...(at[i].level ? { level: at[i].level } : {}), size: 1, aside: true, seen: true }));
}
