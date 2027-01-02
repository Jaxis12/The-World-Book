// Which spaces have a roof over them and which lie under the open sky, for every floor. One answer for everything that asks: weather, what everybody sees of the open country, and the building from outside.
// A map may say it (FORMAT.md, "Roofs"): `sky` and `roofed` on the map and on a level, as runs. Whatever it doesn't say is guessed here. The DM changes it on the table by clicking a room or painting: t.roofs, laid over the map by lidded().
import { beside, cells, key, lineKey, runs, side, unkey } from '../mapformat.js';
/** Weather that a roof keeps out. Mist, ash and sparks get in everywhere. */
export const FALLS = new Set(['rain', 'storm', 'snow', 'leaves', 'sand']);
export const TOP = /\b(roofs?|battlements?|parapets?|terraces?|pinnacle|decks?|ramparts?|rim|top of|crow.s nest)\b/i;
const UNDER = /cave/, GREEN = new Set(['grass', 'trees', 'snow', 'brush', 'road']), OPEN = new Set([...GREEN, 'water', 'shallows', 'dust', 'hill', 'ice', 'lava', 'bridge']), BASE = new Set([...OPEN, 'stone', 'wood', 'cave', 'rock', 'fungus', 'web']);
const every = (m, L) => (L.floor ? cells(L.floor) : Array.from({ length: m.grid.cols * m.grid.rows }, (_, i) => key(i % m.grid.cols, Math.floor(i / m.grid.cols))));
/** The map with the DM's own word about roofs laid over it. roofs: { level: { sky, roofed } } */
export function lidded(m, roofs) {
  for (const [id, r] of Object.entries(roofs || {})) { const L = id ? (m.levels || []).find(l => l.id === id) : m; if (!L) continue; const sky = new Set(cells(L.sky || [])), roof = new Set(cells(L.roofed || [])); for (const k of cells(r.sky || [])) { sky.add(k); roof.delete(k); } for (const k of cells(r.roofed || [])) { roof.add(k); sky.delete(k); } L.sky = runs([...sky]); L.roofed = runs([...roof]); } return m;
}
/** One more word from the DM about some spaces. how: true open to the sky, false a roof, null what the map says. */
export function setRoof(had = {}, list, how) {
  const sky = new Set(cells(had.sky || [])), roof = new Set(cells(had.roofed || [])); for (const k of list) { sky.delete(k); roof.delete(k); if (how === true) sky.add(k); if (how === false) roof.add(k); } return { sky: runs([...sky]), roofed: runs([...roof]) };
}
/** The spaces under the open sky, floor by floor: Map of level id -> Set. outside: the open country on the ground (rules.mjs). */
export function skies(m, outside) {
  const g = m.grid, out = new Map(), kindsOf = L => { const o = new Map(), roof = new Set(), low = new Set(); for (const q of L.ground || []) { if (q.kind === 'area') continue; for (const k of cells(q.cells)) { if (BASE.has(q.kind)) o.set(k, q.kind); if (/roof/.test(q.kind)) roof.add(k); if (q.z < -.3) low.add(k); } } return { o, roof, low }; };
  const said = (L, on) => { for (const k of cells(L.sky || [])) on.add(k); for (const k of cells(L.roofed || [])) on.delete(k); const all = new Set(every(m, L)); return new Set([...on].filter(k => all.has(k))); };
  { const { o } = kindsOf(m), on = new Set(outside), all = new Set(every(m, m)), under = UNDER.test(m.look || '') || /dungeon/.test(m.look || '') && !(m.levels || []).some(l => l.z > 0), wall = new Set([...(m.walls || []), ...(m.doors || []).map(d => d.line)].map(lineKey)); if (!under) for (const [k, kind] of o) if (GREEN.has(kind)) on.add(k);
    for (const go = [...on]; go.length;) { const a = unkey(go.pop()); for (const b of beside(g, ...a)) { const q = key(...b); if (on.has(q) || !all.has(q) || !OPEN.has(o.get(q))) continue; const e = side(g, a, b); if (e && wall.has(lineKey(e))) continue; on.add(q); go.push(q); } } out.set('', said(m, on)); }      // the pond in the garden
  for (const L of (m.levels || [])) { const on = new Set(), { o, roof, low } = kindsOf(L), deep = L.z < 0 || UNDER.test(L.look || ''), top = !deep && TOP.test(L.name || ''); if (!deep) for (const k of every(m, L)) if (top || roof.has(k) || OPEN.has(o.get(k)) && (!low.has(k) || out.get('').has(k))) on.add(k); out.set(L.id, said(L, on)); }
  return out;
}
