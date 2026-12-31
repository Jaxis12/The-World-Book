// Areas and cover: which spaces a spell or weapon covers, and what's in the way of a shot. Used by the table and by the page, so both light up the same spaces.
// D&D goes by its grid rules: an area starts from a corner where squares meet and takes a square when it covers the middle of it. Lancer counts hexes: Blast, Burst, Cone, Line.
import { cells, center, corners, footprint, inGrid, key, levels, unkey } from '../mapformat.js';
import { sight } from './sight.js';
const flat = t => String(t || '').replace(/[−–]/g, '-').replace(/[*_]/g, '').replace(/\s+/g, ' ');
/** Reads an area out of a book's words. self: it starts at whoever uses it. Sizes are in the book's own unit (feet, or Lancer's spaces). null when there's none. */
export function shapeOf(text, self = false) {
  const t = flat(text), n = v => Number(v), hit = re => re.exec(t); let m;
  if ((m = hit(/\b(Blast|Burst|Cone|Line) (\d+)\b/))) return { kind: m[1].toLowerCase(), size: n(m[2]), self: m[1] !== 'Blast' };
  if ((m = hit(/(\d+)-foot-long,? (?:and )?(\d+)-foot-? ?wide line/i)) || (m = hit(/line (?:that is |that's )?(\d+) feet long and (\d+) feet wide/i)) || (m = hit(/(\d+)-foot(?:-long)? line that (?:is|’s|'s) (\d+) feet wide/i))) return { kind: 'line', size: n(m[1]), wide: n(m[2]), self: true };
  if ((m = hit(/(\d+)-foot cone/i))) return { kind: 'cone', size: n(m[1]), self: true };
  if ((m = hit(/(\d+)-foot emanation/i))) return { kind: 'burst', size: n(m[1]), self: true };
  if ((m = hit(/(\d+)-foot[- ]radius,? (?:\d+-foot-(?:high|tall) )?(?:sphere|cylinder)/i)) || (m = hit(/(\d+)-foot[- ]radius/i))) return { kind: 'blast', size: n(m[1]), self: self && !/point|within range/i.test(t) };
  if ((m = hit(/(\d+)-foot cube/i)) || (m = hit(/(\d+)[- ]foot[- ]square/i)) || (m = hit(/(\d+) feet (?:square|on (?:a|each) side)/i))) return { kind: 'cube', size: n(m[1]), self };
  return null;
}
/** How much of the book's own unit one space is: feet in D&D, metres in Cyberpunk RED (2 by the book, and a map drawn in feet is turned into metres), spaces in Lancer. */
export const unitOf = m => { const g = m.games?.[0], s = m.grid.space; return g === 'dnd' ? s?.n || 5 : g === 'cyberpunkred' ? (/^(ft|feet)/i.test(s?.unit || '') ? Math.max(1, Math.round((s.n || 5) * .3048)) : s?.n || 2) : 1; };
const EPS = .011;
/** Where an area starts, from where somebody points (in map spaces, not a cell). Squares: the nearest corner for a round area, so that it's as big as the book says. */
export function aimSpot(g, sh, p, ft = 1) {
  if (g.kind === 'hex' || sh.self) return [Math.round(p[0] * 4) / 4, Math.round(p[1] * 4) / 4]; if (sh.kind === 'blast') return [Math.round(p[0]), Math.round(p[1])]; const n = Math.max(1, Math.round(sh.size / ft)), o = n % 2 ? .5 : 0; return [Math.round(p[0] - o) + o, Math.round(p[1] - o) + o];
}
const middleOf = (g, f) => { const l = footprint(g, f.at, f.size).map(k => center(g, ...k)); return [0, 1].map(i => l.reduce((s, k) => s + k[i], 0) / l.length); };
export const cellOf = (g, [x, y]) => { if (g.kind !== 'hex') return [Math.floor(x), Math.floor(y)]; const s = 1.5 / Math.sqrt(3), c0 = Math.round(x / s - 2 / 3); let best = null, d = Infinity; for (let c = c0 - 1; c <= c0 + 1; c++) for (let r = Math.floor(y) - 2; r <= y + 1; r++) { const p = center(g, c, r), n = Math.hypot(p[0] - x, p[1] - y); if (n < d) { d = n; best = [c, r]; } } return best; };
const cube = ([c, r]) => { const z = r - (c - (c & 1)) / 2; return [c, z, -c - z]; }, hexes = (a, b) => { const x = cube(a), y = cube(b); return Math.max(...x.map((v, i) => Math.abs(v - y[i]))); };
/** The spaces an area covers: ["3,4", ...]. f: whoever uses it. at: where it's pointed (aimSpot). ft: how much of the book's unit a space is. Walls and closed doors stop it. */
export function covered(map, f, sh, at, ft = 1, { walls = true } = {}) {
  const g = map.grid, hex = g.kind === 'hex', n = Math.max(1, Math.round(sh.size / ft)), own = new Set(footprint(g, f.at, f.size).map(k => key(...k))), M = middleOf(g, f), S = sight(map, f.level || ''), out = [], pad = Math.max(n, 1) + f.size + 2, C = sh.self ? M : at; if (!at && !sh.self) return [];
  let dx = (at?.[0] ?? M[0] + 1) - M[0], dy = (at?.[1] ?? M[1]) - M[1]; const len = Math.hypot(dx, dy) || 1; dx = len < .01 ? 1 : dx / len; dy = len < .01 ? 0 : dy / len;
  const half = f.size / 2, wide = Math.max(1, (sh.wide || ft) / ft), start = hex ? 0 : Math.abs(dx) > Math.abs(dy) ? half / Math.abs(dx) : half / Math.abs(dy), from = sh.self ? [...own] : hex ? [key(...cellOf(g, at))] : [[-.1, -.1], [.1, -.1], [-.1, .1], [.1, .1]].map(([a, b]) => cellOf(g, [at[0] + a, at[1] + b])).filter(k => inGrid(g, ...k)).map(k => key(...k));
  const lines = new Set(); if (hex && sh.kind === 'line') { const at0 = cellOf(g, M), L = 40, step = L / hexes(at0, cellOf(g, [M[0] + dx * L, M[1] + dy * L])); for (let i = 1; lines.size < n && i < n + 9; i++) { const k = key(...cellOf(g, [M[0] + dx * step * i + 1e-4, M[1] + dy * step * i + 2e-4])); if (!own.has(k)) lines.add(k); } }
  const box = sh.kind === 'cube' && (() => { if (!sh.self) return [at[0] - n / 2, at[1] - n / 2]; if (Math.abs(dx) >= Math.abs(dy)) { const x = dx > 0 ? M[0] + half : M[0] - half - n; return [x, Math.round(M[1] - n / 2 + (n % 2 === f.size % 2 ? 0 : dy > 0 ? .5 : -.5))]; } const y = dy > 0 ? M[1] + half : M[1] - half - n; return [Math.round(M[0] - n / 2 + (n % 2 === f.size % 2 ? 0 : dx > 0 ? .5 : -.5)), y]; })();
  const inside = (c, r, k) => {
    const p = center(g, c, r), x = p[0] - M[0], y = p[1] - M[1], t = x * dx + y * dy, side = Math.abs(x * dy - y * dx);
    if (sh.kind === 'blast') return hex && !sh.self ? hexes(cellOf(g, at), [c, r]) <= n : Math.hypot(p[0] - C[0], p[1] - C[1]) <= n + EPS + (sh.self ? half : 0);
    if (sh.kind === 'burst') { if (own.has(k)) return false; if (hex) return [...own].some(q => hexes(unkey(q), [c, r]) <= n); const a = Math.max(0, Math.abs(x) - half), b = Math.max(0, Math.abs(y) - half); return Math.hypot(a, b) <= n + EPS; }
    if (sh.kind === 'cube') return p[0] > box[0] && p[0] < box[0] + n && p[1] > box[1] && p[1] < box[1] + n; if (own.has(k)) return false;
    if (sh.kind === 'line') return hex ? lines.has(k) : t - start > 0 && t - start <= n + EPS && side <= wide / 2 + EPS;
    if (sh.kind === 'cone') { const v = hex ? t - half + .5 : t - start; return hex ? t > 0 && [...own].some(q => hexes(unkey(q), [c, r]) <= n) && side <= Math.max(.5, (v - 1) / 2 + .3) : v > 0 && v <= n + EPS && side <= v / 2 + EPS; } return false;
  };
  const c0 = hex ? Math.floor(C[0] / .866) : Math.floor(C[0]), r0 = Math.floor(C[1]), wideC = hex ? Math.ceil(pad * 1.2) + 1 : pad; for (let r = r0 - pad; r <= r0 + pad; r++) for (let c = c0 - wideC; c <= c0 + wideC; c++) { const k = key(c, r); if (!inGrid(g, c, r) || !S.floor.has(k) || !inside(c, r, k)) continue; if (!walls || from.some(q => q === k || S.sees(q, k, 400))) out.push(k); } return out;
}
/** Which of these figures stand in an area. */
export const caught = (map, l, area, level = '') => { const s = new Set(area); return l.filter(x => (x.level || '') === level && footprint(map.grid, x.at, x.size).some(k => s.has(key(...k)))); };

// ---------------------------------------------------------------- cover
const kept = new WeakMap(), WORTH = { some: 1, most: 2, all: 3 };
function things(map, level) { if (!kept.has(map)) kept.set(map, new Map()); const had = kept.get(map); if (had.has(level)) return had.get(level); const L = levels(map).find(l => l.id === level) || map, o = new Map(); for (const x of L.ground || []) { const v = WORTH[x.cover] || 0; if (v) for (const k of cells(x.cells)) if (!(o.get(k)?.v >= v)) o.set(k, { v, solid: !!x.solid, tall: x.tall, area: x.kind === 'area' }); } had.set(level, o); return o; }
/** The railings right beside these spaces: over one of those somebody has some cover. */
const railsBy = (map, lv, g, f) => ((levels(map).find(l => l.id === lv) || map).doors || []).filter(d => d.rail && f.some(k => { const m = center(g, ...k); return Math.hypot((d.line[0] + d.line[2]) / 2 - m[0], (d.line[1] + d.line[3]) / 2 - m[1]) < .62; })).map(d => d.line);
const over = (p, q, l) => { const s = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]), A = [l[0], l[1]], B = [l[2], l[3]]; return s(p, q, ...A) * s(p, q, ...B) < 1e-9 && s(A, B, ...p) * s(A, B, ...q) < 0; };
const passes = (g, a, b, skip) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .2), l = new Map(); for (let i = 1; i < n; i++) { const k = key(...cellOf(g, [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n])); if (!skip.has(k)) l.set(k, (l.get(k) || 0) + 1); } return l; };
/** D&D: 0 none, 1 half (+2), 2 three-quarters (+5). The attacker picks the corner that suits them best; the more of the target's corners are blocked from there, the better the cover. bodies: others standing around, who give half cover at most. */
export function cover(map, a, b, bodies = []) {
  if ((a.level || '') !== (b.level || '')) return 0; const g = map.grid, lv = a.level || '', S = sight(map, lv), T = things(map, lv), fa = footprint(g, a.at, a.size), fb = footprint(g, b.at, b.size), skip = new Set([...fa, ...fb].map(k => key(...k))), man = new Set(bodies.filter(x => x.id !== a.id && x.id !== b.id && (x.level || '') === lv && (x.deck || '') === (b.deck || '')).flatMap(x => footprint(g, x.at, x.size)).map(k => key(...k)));
  const rail = railsBy(map, lv, g, fb), tuck = (k, p) => { const m = center(g, ...k); return [p[0] + (m[0] - p[0]) * .12, p[1] + (m[1] - p[1]) * .12]; }; let best = 9; for (const q of fb) { const under = T.get(key(...q)), floor = under && !under.solid ? (under.area ? Math.min(2, under.v) : 1) : 0; for (const k of fa) for (const c of corners(g, ...k)) { const p = tuck(k, c); let blocked = 0, most = 0; for (const d of corners(g, ...q)) { const e = tuck(q, d); if (!S.ray(...p, ...e, key(...k), key(...q))) { blocked++; most = 2; continue; } let v = 0; for (const [w, n] of passes(g, p, e, skip)) if (n > 1) { const x = T.get(w); if (x) v = Math.max(v, Math.min(2, x.v)); else if (man.has(w)) v = Math.max(v, 1); } if (!v && rail.some(l => over(p, e, l))) v = 1; if (v) { blocked++; most = Math.max(most, v); } } const got = Math.max(floor, !blocked ? 0 : Math.min(most, blocked >= 3 ? 2 : 1)); if (got < best) best = got; if (!best) return 0; } } return best === 9 ? 0 : best;
}
/** Lancer: 0 none, 1 soft, 2 hard. Hard cover counts when the target is right behind it and no line around it is free; further away it's soft. */
export function lancerCover(map, a, b) {
  if ((a.level || '') !== (b.level || '')) return 0; const g = map.grid, lv = a.level || '', T = things(map, lv), S = sight(map, lv), fa = footprint(g, a.at, a.size), fb = footprint(g, b.at, b.size), skip = new Set([...fa, ...fb].map(k => key(...k))), near = k => fb.some(q => hexes(unkey(k), q) <= 1); let hard = true, soft = fb.some(k => { const x = T.get(key(...k)); return x && !x.solid; });
  const one = (p, q, o) => { const A = center(g, ...p), B = center(g, ...q), l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, u = [(A[1] - B[1]) / l * o, (B[0] - A[0]) / l * o], e = [A, B].map(m => [m[0] + u[0], m[1] + u[1]]); let h = !S.ray(...e[0], ...e[1], key(...p), key(...q)), s = h; for (const [k, n] of passes(g, ...e, skip)) { const x = n > 1 && T.get(k); if (!x) continue; s = true; if (x.solid && x.v >= 2 && near(k) && !(x.tall < b.size)) h = true; } return { h, s }; }, look = (p, q) => { const x = one(p, q, .03), y = one(p, q, -.03); return { h: x.h && y.h, s: x.s || y.s }; };      // a line right along the edge between two spaces goes past both
  for (const p of fa) for (const q of fb) { const r = look(p, q); if (!r.h) hard = false; } const mid = l => l[Math.floor(l.length / 2)]; if (look(mid(fa), mid(fb)).s || railsBy(map, lv, g, fb).some(l => over(center(g, ...mid(fa)), center(g, ...mid(fb)), l))) soft = true; return hard || fb.every(k => { const x = T.get(key(...k)); return x?.area && x.v >= 2; }) ? 2 : soft ? 1 : 0;
}
