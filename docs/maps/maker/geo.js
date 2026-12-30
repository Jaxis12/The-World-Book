// Squares and hexes in one way of speaking, for the map maker and the drawing page. The same shapes as ../mapformat.mjs: one space is 1 wide, hexes have a flat top, odd columns sit half a space lower.
// An edge is named after the two spaces it lies between: '3,4|4,4'. One of them may lie outside the grid.
export const R = 1 / Math.sqrt(3), odd = c => Math.abs(c % 2), key = (c, r) => `${c},${r}`, unkey = k => k.split(',').map(Number), near = (a, b) => Math.abs(a - b) < .01, round3 = v => Math.round(v * 1000) / 1000;
export const center = (kind, c, r) => (kind === 'hex' ? [R + c * 1.5 * R, .5 + r + odd(c) / 2] : [c + .5, r + .5]);
export const corners = (kind, c, r) => { if (kind !== 'hex') return [[c, r], [c + 1, r], [c + 1, r + 1], [c, r + 1]]; const [x, y] = center(kind, c, r); return [0, 1, 2, 3, 4, 5].map(i => [round3(x + R * Math.cos(i * Math.PI / 3)), round3(y + R * Math.sin(i * Math.PI / 3))]); };
export const extent = (kind, cols, rows) => (kind === 'hex' ? [(1.5 * cols + .5) * R, rows + (cols > 1 ? .5 : 0)] : [cols, rows]);
/** The spaces beside this one, in a fixed order: number i lies past the side from corner i to corner i + 1. */
export const beside = (kind, c, r) => { if (kind !== 'hex') return [[c, r - 1], [c + 1, r], [c, r + 1], [c - 1, r]]; const o = odd(c); return [[c + 1, r + o], [c, r + 1], [c - 1, r + o], [c - 1, r - 1 + o], [c, r - 1], [c + 1, r - 1 + o]]; };
export const edge = (a, b) => (a[0] < b[0] || a[0] === b[0] && a[1] < b[1] ? `${key(...a)}|${key(...b)}` : `${key(...b)}|${key(...a)}`), sides = e => e.split('|').map(unkey);
export const edges = (kind, c, r) => beside(kind, c, r).map(q => edge([c, r], q));
const tidy = (p, q) => (p[0] > q[0] + .001 || Math.abs(p[0] - q[0]) <= .001 && p[1] > q[1] ? [...q, ...p] : [...p, ...q]);
/** The line [x1, y1, x2, y2] of an edge. */
export function line(kind, e) { const [a, b] = sides(e), i = beside(kind, ...a).findIndex(q => q[0] === b[0] && q[1] === b[1]); if (i < 0) throw new Error(`${e} are not beside each other`); const p = corners(kind, ...a); return tidy(p[i], p[(i + 1) % p.length]); }
/** The space a point lies in. */
export function hit(kind, x, y) { if (kind !== 'hex') return [Math.floor(x), Math.floor(y)]; const c0 = Math.round((x - R) / (1.5 * R)); let best, d = 9; for (const c of [c0 - 1, c0, c0 + 1]) { const r = Math.round(y - .5 - odd(c) / 2), [u, v] = center(kind, c, r), n = Math.hypot(u - x, v - y); if (n < d) { d = n; best = [c, r]; } } return best; }
/** The two spaces on either side of a line. */
export function sidesOfLine(kind, l) { if (kind !== 'hex') return near(l[0], l[2]) ? [[l[0] - 1, Math.min(l[1], l[3])], [l[0], Math.min(l[1], l[3])]] : [[Math.min(l[0], l[2]), l[1] - 1], [Math.min(l[0], l[2]), l[1]]]; const x = (l[0] + l[2]) / 2, y = (l[1] + l[3]) / 2, n = Math.hypot(l[2] - l[0], l[3] - l[1]), u = (l[3] - l[1]) / n / 2, v = (l[0] - l[2]) / n / 2; return [hit(kind, x - u, y - v), hit(kind, x + u, y + v)]; }
/** Every space between two others, column by column and row by row. round: only those inside the oval that fits. */
export function area(kind, [c, r, w, h], round = false) {
  const l = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) l.push([c + x, r + y]); if (!round) return l; const at = l.map(q => center(kind, ...q)), x0 = Math.min(...at.map(p => p[0])), x1 = Math.max(...at.map(p => p[0])), y0 = Math.min(...at.map(p => p[1])), y1 = Math.max(...at.map(p => p[1])), a = (x1 - x0 + 1) / 2, b = (y1 - y0 + 1) / 2;
  return l.filter((_, i) => Math.hypot((at[i][0] - (x0 + x1) / 2) / a, (at[i][1] - (y0 + y1) / 2) / b) <= 1.02);
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** The corner of the grid nearest to a point. */
export const corner = (kind, x, y) => corners(kind, ...hit(kind, x, y)).sort((a, b) => dist(a, [x, y]) - dist(b, [x, y]))[0];
/** The edges that lead along the grid from one corner to another, without gaps. */
export function walk(kind, from, to) {
  const out = []; let at = from;
  for (let i = 0; i < 500 && dist(at, to) > .05; i++) {
    const near = new Map(); for (let k = 0; k < 12; k++) { const q = hit(kind, at[0] + .2 * Math.cos(k * Math.PI / 6 + .1), at[1] + .2 * Math.sin(k * Math.PI / 6 + .1)); for (const e of edges(kind, ...q)) near.set(e, line(kind, e)); }
    const go = [...near].map(([e, l]) => [e, [l[0], l[1]], [l[2], l[3]]]).flatMap(([e, a, b]) => (dist(a, at) < .05 ? [[e, b]] : dist(b, at) < .05 ? [[e, a]] : [])).sort((a, b) => dist(a[1], to) - dist(b[1], to))[0]; if (!go || out.includes(go[0])) break; out.push(go[0]); at = go[1];
  }
  return out;
}
// ---- outlines: a room that is round, a triangle or slanted. The spaces still say where you can stand; the outline says how the room is drawn.
export const WAYS = ['up', 'down', 'left', 'right', 'nw', 'ne', 'se', 'sw'];
/** A triangle that fills a box. up, down, left, right: where its tip points. nw, ne, se, sw: the corner of the box with its right angle. */
export function triangle(x, y, w, h, way = 'up') { const X = x + w, Y = y + h, a = [x, y], b = [X, y], c = [X, Y], d = [x, Y], t = { up: [[x + w / 2, y], c, d], down: [a, b, [x + w / 2, Y]], left: [[x, y + h / 2], b, c], right: [a, [X, y + h / 2], d], nw: [a, b, d], ne: [a, b, c], se: [b, c, d], sw: [a, c, d] }[way]; if (!t) throw new Error(`a triangle can't point "${way}"`); return t; }
/** What a sheet writes, ['round', x, y, w, h], ['triangle', x, y, w, h, way] or ['poly', [x, y], ...], as the format has it. */
export function shapeOf([kind, ...a]) { if (kind === 'round') return { round: a.slice(0, 4) }; if (kind === 'triangle') return { points: triangle(...a) }; if (kind === 'poly' && a.length > 2) return { points: a }; throw new Error(`can't read the outline ${JSON.stringify([kind, ...a])}`); }
export const outline = s => { if (s.points) return s.points; const [x, y, w, h] = s.round; return Array.from({ length: 96 }, (_, i) => [x + w / 2 + w / 2 * Math.cos(i * Math.PI / 48), y + h / 2 + h / 2 * Math.sin(i * Math.PI / 48)]); };
/** The box round some spaces, in the measure of lines and outlines. */
export function span(kind, l) { const p = l.flatMap(q => corners(kind, ...q)), x = p.map(q => q[0]), y = p.map(q => q[1]), X = Math.min(...x), Y = Math.min(...y); return [X, Y, Math.max(...x) - X, Math.max(...y) - Y]; }
const size = p => { let n = 0; p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % p.length]; n += x * v - u * y; }); return n / 2; };
/** Which spaces an outline touches, and how much of each lies inside it (0 to 1). */
export function covered(kind, s) {
  const p = outline(s), [x0, y0, w, h] = [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))], out = new Map(), step = kind === 'hex' ? 1.5 * R : 1;
  for (let r = Math.max(0, Math.floor(y0) - 1); r <= h; r++) for (let c = Math.max(0, Math.floor(x0 / step) - 1); c * step <= w; c++) {
    const cell = corners(kind, c, r); let l = p;
    cell.forEach((a, i) => { const b = cell[(i + 1) % cell.length], side = q => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]), was = l; l = []; was.forEach((q, j) => { const t = was[(j + 1) % was.length], m = side(q), n = side(t); if (m >= 0) l.push(q); if (m >= 0 !== n >= 0) l.push([q[0] + (t[0] - q[0]) * m / (m - n), q[1] + (t[1] - q[1]) * m / (m - n)]); }); });
    const n = l.length > 2 ? Math.abs(size(l)) / Math.abs(size(cell)) : 0; if (n > .001) out.set(key(c, r), n);
  }
  return out;
}
/** The spaces of a room with this outline: those that lie at least half inside it. */
export const within = (kind, s) => [...covered(kind, s)].filter(([, n]) => n > .4999).map(([k]) => unkey(k));
