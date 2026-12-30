// Walking in a fight: how far somebody gets, what stands in the way, and how far apart two figures are. Used by the table and by the page, so both light up the same spaces.
import { footprint, height, ready, spot, unspot } from '../mapformat.js';
import { near, sight } from './sight.js';
const cube = ([c, r]) => { const z = r - (c - (c & 1)) / 2; return [c, z, -c - z]; };
/** How many spaces apart, from edge to edge, height included. */
export function apart(map, a, b) {
  const g = map.grid, up = Math.abs(height(map, a, a.up || 0) - height(map, b, b.up || 0)); let d = Infinity; for (const p of footprint(g, a.at, a.size)) for (const q of footprint(g, b.at, b.size)) { let n; if (g.kind === 'hex') { const x = cube(p), y = cube(q); n = Math.max(...x.map((v, i) => Math.abs(v - y[i]))); } else n = Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])); d = Math.min(d, n); } return Math.max(d, Math.round(up));
}
/** Can one see the other, as far as walls and closed doors go? */
export function clear(map, a, b) { if ((a.level || '') !== (b.level || '')) return false; const S = sight(map, a.level || ''), k = ([c, r]) => `${c},${r}`; return footprint(map.grid, a.at, a.size).some(p => footprint(map.grid, b.at, b.size).some(q => k(p) === k(q) || S.sees(k(p), k(q), 400))); }
const cellsOf = (map, f) => footprint(map.grid, f.at, f.size).map(at => spot({ at, deck: f.deck || '', level: f.level || '' }));
/** What others mean for somebody's way: blocked spaces, slow ones, taken ones (you can't stop there), and ones where you have to stop. how: the game's own rule, (mover, other) -> 'block' | 'slow' | '' and whether coming next to them stops you. */
export function ways(map, f, others, how) {
  const o = { blocked: new Set(), slow: new Set(), taken: new Set(), stops: new Set() }; for (const x of others) {
    if (x.id === f.id) continue; const h = how(f, x), l = cellsOf(map, x); for (const k of l) { o.taken.add(k); if (h.pass === 'block') o.blocked.add(k); if (h.pass === 'slow') o.slow.add(k); }
    if (h.stop && apart(map, f, x) > 1) for (const p of footprint(map.grid, x.at, x.size)) for (const n of near(map.grid, ...p)) { const m = ready(map, { level: x.level || '' }); for (const deck of ['', ...m.decks(...n)]) o.stops.add(spot({ at: n, deck, level: x.level || '' })); }
  } return o;
}
/** Every spot within reach and what it costs. o: ways() and times (2 when every space costs double). Answers { best, via }. */
export function walk(map, f, most, o = {}) {
  const of = new Map(), lev = l => { if (!of.has(l)) of.set(l, ready(map, { level: l })); return of.get(l); }, from = { at: f.at, deck: f.deck || '', level: f.level || '' }, start = spot(from), best = new Map([[start, 0]]), len = new Map([[start, 0]]), via = new Map(), g = map.grid, k = o.times || 1, buckets = new Map([[0, [from]]]), links = new Map(), big = f.size > 1; let left = 1;
  for (const l of map.links || []) for (const [a, b] of l.oneway ? [[l.a, l.b]] : [[l.a, l.b], [l.b, l.a]]) { const s = spot({ deck: '', level: '', ...a }); if (!links.has(s)) links.set(s, []); links.get(s).push([{ deck: '', level: '', ...b }, l.cost ?? 1]); }
  const go = (s, here, n, cost) => { const q = spot(s), t = n + cost, had = best.get(q) ?? Infinity, a = unspot(here).at, far = len.get(here) + Math.hypot(a[0] - s.at[0], a[1] - s.at[1]); if (!cost || t > most + 1e-9 || t > had) return; if (t === had) { if (far < len.get(q) - 1e-9) { len.set(q, far); via.set(q, here); } return; }      // as cheap, but straighter
    const l = big ? footprint(g, s.at, f.size).map(at => ({ ...s, at })) : [s]; if (l.some(p => o.blocked?.has(spot(p)))) return; if (big && !l.every(p => lev(s.level).on(...p.at, s.deck))) return; best.set(q, t); len.set(q, far); via.set(q, here); if (!buckets.has(t)) buckets.set(t, []); buckets.get(t).push(s); left++; };
  while (left) { const n = Math.min(...buckets.keys()), l = buckets.get(n), s = l.pop(); if (!l.length) buckets.delete(n); left--; const here = spot(s); if (n > best.get(here) || (here !== start && o.stops && footprint(g, s.at, f.size).some(at => o.stops.has(spot({ ...s, at }))))) continue; const m = lev(s.level);
    for (const b of near8(g, s.at)) for (const d of ['', ...m.decks(...b)]) { const c = m.step(s.at, s.deck, b, d, { climb: true }); if (c) { const q = { at: b, deck: d, level: s.level }, slow = o.slow?.has(spot(q)) ? 1 : 0; go(q, here, n, (c + slow) * k); } } for (const [b, c] of links.get(here) || []) if (lev(b.level).on(...b.at, b.deck)) go(b, here, n, c * k);
  } return { best, via };
}
const near8 = (g, at) => near(g, ...at);
/** The way to a spot, from a walk. */
export function pathTo(w, f, to) { const end = spot(to), start = spot({ at: f.at, deck: f.deck || '', level: f.level || '' }); if (!w.best.has(end)) return null; const l = [end]; while (l[0] !== start) l.unshift(w.via.get(l[0])); return l; }
export { unspot };
