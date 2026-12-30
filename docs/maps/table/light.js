// Light and eyes, by D&D's rules (2014 and 2024 agree on these): bright and dim light can be seen by anybody; darkness only with darkvision, in its range, or where somebody's light falls;
// magical darkness only with blindsight, truesight or Devil's Sight, and no ordinary light gets into it. Lancer has no rules for darkness: there, line of sight is everything. Distances are in feet, as in the books.
import { beside, cells, center, inGrid, key, levels, lineKey, runs, side, spot, unkey } from '../mapformat.js';
export const KINDS = ['bright', 'dim', 'dark', 'magic'];
/** What somebody can carry: [name, bright, how much further it is dim]. A bullseye lantern shines in a cone and isn't here yet. */
export const LAMPS = { candle: ['Candle', 5, 5], torch: ['Torch or Light spell', 20, 20], lamp: ['Oil lamp', 15, 30], lantern: ['Hooded lantern', 30, 30], hood: ['Hooded lantern, hood down', 0, 5] };
export const byLight = map => map.games?.[0] === 'dnd';
const feet = (v, top) => Math.min(top, Math.max(0, Math.round(Number(v) || 0)));
/** How somebody sees: { dark, blind, truesight: feet, devil: Devil's Sight }. */
export const eyesOf = e => ({ dark: feet(e?.dark, 600), blind: feet(e?.blind, 600), truesight: feet(e?.truesight, 600), devil: !!e?.devil });
const kept = new WeakMap();
/** The light of one floor, { all, bright, dim, dark, magic: runs }: which kind it is on a space, and whether there is any darkness. Never changed in place, so it can be kept. */
export function ambient(l) { if (!l) return { kind: () => 'bright', night: false, magic: new Set() }; if (!kept.has(l)) { const by = new Map(KINDS.flatMap(n => cells(l[n] || []).map(k => [k, n]))), v = [l.all, ...by.values()]; kept.set(l, { kind: k => by.get(k) || l.all, night: v.includes('dark') || v.includes('magic'), only: by, magic: { has: k => (by.get(k) || l.all) === 'magic' } }); } return kept.get(l); }
/** The same floor with other light on these spaces (kind '' : as the rest of the floor), or on all of it. */
export function relight(l, list, kind) { if (!list) return { all: kind }; const m = new Map(ambient(l).only || []); for (const k of list) if (kind) m.set(k, kind); else m.delete(k); const o = { all: l?.all || 'bright' }; for (const n of KINDS) { const r = [...m].filter(x => x[1] === n).map(x => x[0]); if (r.length) o[n] = runs(r); } return o; }
export const apart = (g, a, b) => { const A = center(g, ...unkey(a)), B = center(g, ...unkey(b)); return Math.hypot(A[0] - B[0], A[1] - B[1]); };
/** The spaces that may lie within r of this one. */
export function around(g, [c, r], far) { const n = Math.ceil(far * (g.kind === 'hex' ? 1.16 : 1)), out = []; for (let x = c - n; x <= c + n; x++) for (let y = r - n - 1; y <= r + n + 1; y++) if (inGrid(g, x, y)) out.push(key(x, y)); return out; }
/** Where a light carried by somebody standing here falls: space -> 2 bright, 1 dim. S: from sight(). */
export function shine(S, g, at, lamp, magic) { const l = LAMPS[lamp], out = new Map(), a = key(...at); if (!l || !S.floor.has(a) || magic?.has(a)) return out; const b = l[1] / g.space.n, d = (l[1] + l[2]) / g.space.n; for (const k of around(g, at, d + .5)) if (S.floor.has(k) && !magic?.has(k) && (k === a || S.sees(a, k, d + .5, magic))) out.set(k, l[1] && apart(g, a, k) <= b + .5 ? 2 : 1); return out; }
/** Which spaces this person sees on a floor that has darkness. lit: Map from shine, put together. far: the DM's limit, in spaces. skip: spaces that needn't be looked at. thin: a Set that gets those seen only through a window. */
export function spy(S, g, who, A, lit, far, skip, thin) {
  const a = key(...who.at), e = eyesOf(who.eyes), u = g.space.n, sense = Math.max(e.blind, e.truesight, e.devil ? 120 : 0) / u, dark = e.dark / u, inside = A.magic.has(a), try1 = new Set(around(g, who.at, Math.max(sense, dark) + .5)), out = []; if (!S.floor.has(a)) return out;
  if (!inside) { if (!A.day) A.day = new WeakMap(); if (!A.day.has(S)) A.day.set(S, S.all.filter(k => ['bright', 'dim'].includes(A.kind(k)))); for (const k of A.day.get(S)) try1.add(k); for (const k of lit.keys()) try1.add(k); }
  for (const k of try1) { if (skip.has(k) || !S.floor.has(k)) continue; const d = apart(g, a, k), n = A.kind(k), extra = sense > 0 && d <= sense + .5; if ((extra || (!inside && n !== 'magic' && (n !== 'dark' || lit.has(k) || (dark > 0 && d <= dark + .5)))) ) { const v = S.view(a, k, far, extra ? null : A.magic); if (v) out.push(k); if (v === 1) thin?.add(k); } } return out;
}
/** Feeling the way: from which reached space (can: from reach) somebody can take one step to a space nobody has seen. Only where the floor plainly goes on into the dark. */
export function grope(map, level, can, at) { const L = levels(map).find(l => l.id === level), g = map.grid; if (!L?.haze?.length) return null; const open = new Set(L.haze.map(lineKey)); return (g.kind === 'hex' ? beside(g, ...at) : [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([a, b]) => [at[0] + a, at[1] + b])).find(n => { const l = inGrid(g, ...n) && side(g, n, at); return l && open.has(lineKey(l)) && can.has(spot({ at: n, deck: '', level })); }) || null; }
