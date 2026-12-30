// Filled-in shapes on a map (`solids`, FORMAT.md): hulls, thick slanted walls, blocks. The spaces decide play; this is only about their true outline, and how much of it a player may have.
import { beside, cells, center, corners, key, runs, side, unkey } from '../mapformat.js'; import { clip } from './stairs.js';
export const outline = q => { if (q.points) return q.points; if (!q.round) return null; const [x, y, w, h] = q.round; return Array.from({ length: 64 }, (_, i) => [x + w / 2 + w / 2 * Math.cos(i * Math.PI / 32), y + h / 2 + h / 2 * Math.sin(i * Math.PI / 32)]); };
const inside = (P, x, y) => { let n = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) n = !n; } return n; }, kept = new WeakMap();
/** How much of each space lies under an outline: space -> 0 to 1. */
export function covered(g, q) {
  if (kept.has(q)) return kept.get(q); const out = new Map(), P = outline(q); kept.set(q, out); if (!P) return out; const xs = P.map(p => p[0]), ys = P.map(p => p[1]), hex = g.kind === 'hex', w = hex ? 1.5 / Math.sqrt(3) : 1, x0 = Math.max(0, Math.floor(Math.min(...xs) / w) - 1), x1 = Math.min(g.cols - 1, Math.ceil(Math.max(...xs) / w)), y0 = Math.max(0, Math.floor(Math.min(...ys)) - 1), y1 = Math.min(g.rows - 1, Math.ceil(Math.max(...ys)));
  const dots = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const a = (i + .5) / 7 - .5, b = (j + .5) / 7 - .5; if (!hex) dots.push([a, b]); else { const u = a * 2 / Math.sqrt(3); if (Math.abs(u) * Math.sqrt(3) + Math.abs(b) <= 1) dots.push([u, b]); } }
  for (let c = x0; c <= x1; c++) for (let r = y0; r <= y1; r++) { const m = center(g, c, r); let n = 0; for (const [a, b] of dots) if (inside(P, m[0] + a, m[1] + b)) n++; if (n) out.set(key(c, r), n / dots.length); } return out;
}
const field = L => !L.floor || !!L.field;
/** The spaces that are really filled: where a room has been found in it since, the floor counts. */
export const own = (L, q) => { const l = cells(q.cells); if (field(L)) return l; const F = new Set(cells(L.floor)); return l.filter(k => !F.has(k)); };
/** A floor as it's drawn: under a solid that stands in a room the floor goes on, and the plain blocks that stand for a solid outdoors are left out. */
const drawn = new WeakMap(); export function under(L, g) {
  if (drawn.has(L)) return drawn.get(L); if (L.ground?.some(q => q.kind === 'area')) { const o = under({ ...L, ground: L.ground.filter(q => q.kind !== 'area') }, g); drawn.set(L, o); return o; } if (!L.solids?.length) return L; const stood = L.floor && !L.field ? [...new Set(L.solids.flatMap(q => { const o = new Set(own(L, q)); return cells(q.on || []).filter(k => o.has(k)); }))] : [], all = new Set(L.solids.flatMap(q => cells(q.cells))), open = L.solids.flatMap(q => q.open || []), o = { ...L };
  if (field(L)) o.ground = (L.ground || []).filter(q => !(q.solid && q.cover === 'all' && L.solids.some(s => s.kind === q.kind) && cells(q.cells).every(k => all.has(k)))); if (stood.length) { o.floor = [...L.floor, ...stood.map(k => [...unkey(k), 1])]; if (L.shapes) o.shapes = L.shapes.map(s => { const c = covered(g, s), had = new Set(cells(s.cells)); return { ...s, cells: [...s.cells, ...stood.filter(k => c.get(k) > .4999 && !had.has(k)).map(k => [...unkey(k), 1])] }; }); }
  if (open.length) o.haze = [...(L.haze || []), ...open]; drawn.set(L, o); return o;
}
const round = p => p.map(q => q.map(v => Math.round(v * 100) / 100)), near = (g, k) => { const [c, r] = unkey(k); return g.kind === 'hex' ? beside(g, c, r) : [-1, 0, 1].flatMap(a => [-1, 0, 1].filter(b => a || b).map(b => [c + a, r + b])); };
/** What a player gets of the solids: only what touches spaces they know. `on`: those spaces. Whole as soon as nothing beside it is hidden; before that in pieces (`bits`), with `open` where it goes on into the unknown, whether that's more of it or a room. */
export function partOf(L, g, on) {
  const F = field(L) ? null : new Set(cells(L.floor)), isFloor = k => { const [c, r] = unkey(k); return c >= 0 && r >= 0 && c < g.cols && r < g.rows && (!F || F.has(k)); };
  return (L.solids || []).map(({ id, ...q }) => {
    const mine = own(L, q), O = new Set(mine), show = mine.filter(k => on.has(k) || near(g, k).some(n => on.has(key(...n)))); if (!show.length) return null; const cut = l => runs(cells(l || []).filter(k => S.has(k))), S = new Set(show);
    if (mine.every(k => beside(g, ...unkey(k)).every(n => { const b = key(...n); return O.has(b) || on.has(b) || !isFloor(b); }))) return { ...q, cells: runs(mine) };
    const P = outline(q), cov = P && covered(g, q), reach = P && F ? [...cov].filter(([k, n]) => n <= .33 && on.has(k) && F.has(k)).map(([k]) => k) : [], bits = [...show, ...reach].map(k => { const c = corners(g, ...unkey(k)); return P ? clip(P, c) : c; }).filter(p => p.length > 2).map(round);
    return { kind: q.kind, cells: runs(show), ...(q.on ? { on: cut(q.on) } : {}), bits, open: show.flatMap(k => beside(g, ...unkey(k)).filter(n => { const b = key(...n); return !S.has(b) && !on.has(b) && (O.has(b) || isFloor(b)); }).map(n => side(g, unkey(k), n))).filter(Boolean) };
  }).filter(Boolean);
}
/** The outline of a mask as short pieces and its inside as triangles, both in spaces (marching squares). a(x, y): how full a dot is, 0 to 255; s: dots in a space. */
export function trace(a, w, h, s, x0, y0) {
  const lines = [], tris = [], T = 127, P = (x, y) => [x0 + (x + .5) / s, y0 + (y + .5) / s], mix = (x, y, X, Y, u, v) => { const t = Math.max(.02, Math.min(.98, (T - u) / (v - u))); return P(x + (X - x) * t, y + (Y - y) * t); };
  for (let y = 0; y + 1 < h; y++) { let from = -1; const flush = x => { if (from >= 0) { const p = [P(from, y), P(x, y), P(x, y + 1), P(from, y + 1)]; tris.push([p[0], p[1], p[2]], [p[0], p[2], p[3]]); from = -1; } };
    for (let x = 0; x + 1 < w; x++) { const C = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], v = C.map(q => a(...q)), n = v.filter(q => q > T).length; if (n === 4) { if (from < 0) from = x; continue; } flush(x); if (!n) continue; const poly = [], cut = []; C.forEach((q, i) => { const j = (i + 1) % 4; if (v[i] > T) poly.push(P(...q)); if (v[i] > T !== v[j] > T) { const m = mix(...q, ...C[j], v[i], v[j]); poly.push(m); cut.push({ m, out: v[i] > T }); } }); for (let i = 1; i + 1 < poly.length; i++) tris.push([poly[0], poly[i], poly[i + 1]]); const k = cut.findIndex(c => c.out); for (let i = 0; i < cut.length; i += 2) lines.push([cut[(k + i) % cut.length].m, cut[(k + i + 1) % cut.length].m]); } flush(w - 1); }
  return { lines, tris };
}
