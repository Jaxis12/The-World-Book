// Dice that roll over the table: real solid shapes, turned and shaded here, drawn on one flat canvas. They only show what the server has already rolled, so nobody can cheat with them.
// roll([[sides, value], ...], { color, says }): an unknown number of sides is left out. With still() they lie there at once, without moving.
const PHI = (1 + Math.sqrt(5)) / 2, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const n = Math.hypot(...a) || 1; return a.map(v => v / n); }, sub = (a, b) => a.map((v, i) => v - b[i]), mid = l => [0, 1, 2].map(i => l.reduce((n, p) => n + p[i], 0) / l.length);
const both = f => [1, -1].flatMap(a => [1, -1].map(b => f(a, b))), ring = p => [p, [p[2], p[0], p[1]], [p[1], p[2], p[0]]];
const POINTS = { 4: () => [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], 6: () => [1, -1].flatMap(a => both((b, c) => [a, b, c])), 8: () => [1, -1].flatMap(a => ring([a, 0, 0])), 10: () => [[0, 0, 1], [0, 0, -1], ...Array.from({ length: 10 }, (_, i) => [Math.cos(i * Math.PI / 5), Math.sin(i * Math.PI / 5), (i % 2 ? -1 : 1) * .1056])],
  12: () => [...[1, -1].flatMap(a => both((b, c) => [a, b, c])), ...both((a, b) => [0, a / PHI, b * PHI]).flatMap(ring)], 20: () => both((a, b) => [0, a, b * PHI]).flatMap(ring) };
/** The flat sides of a solid, each { p: its corners in order, n: the way it looks, c: its middle, up: towards its first corner }. */
export function solid(sides) {
  const P = POINTS[sides]().map(v => v.map(q => q / Math.max(...POINTS[sides]().map(w => Math.hypot(...w))))), out = []; for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) for (let c = b + 1; c < P.length; c++) { let n = unit(cross(sub(P[b], P[a]), sub(P[c], P[a]))), d = dot(n, P[a]); if (Math.hypot(...n) < .5 || Math.abs(d) < 1e-6) continue; if (d < 0) { n = n.map(v => -v); d = -d; } if (P.some(q => dot(n, q) > d + 1e-3) || out.some(f => dot(f.n, n) > .9999)) continue;
    const on = P.filter(q => Math.abs(dot(n, q) - d) < 1e-3), m = mid(on), u = unit(sub(on.reduce((x, q) => (Math.hypot(...sub(q, m)) > Math.hypot(...sub(x, m)) + 1e-4 ? q : x)), m)), v = cross(n, u), ang = q => Math.atan2(dot(sub(q, m), v), dot(sub(q, m), u)); out.push({ p: on.sort((x, y) => ang(x) - ang(y)), n, c: m, up: sides === 6 ? unit(sub(mid([on[0], on[1]]), m)) : u }); } return out;
}
const made = new Map(), shape = n => { if (!made.has(n)) made.set(n, solid(n)); return made.get(n); };
/** What lies on the table for one roll: a d100 is two ten-sided dice. */
export const pieces = l => l.flatMap(([n, v]) => (n === 100 ? [{ n: 10, v: Math.floor(v / 10) % 10, tens: true }, { n: 10, v: v % 10 }] : POINTS[n] && v >= 1 && v <= n ? [{ n, v: n === 10 ? v % 10 : v }] : [])).slice(0, 14);
const labels = d => (d.n === 10 ? Array.from({ length: 10 }, (_, i) => i) : Array.from({ length: d.n }, (_, i) => i + 1)), word = (d, v) => (d.tens ? (v ? `${v}0` : '00') : d.n > 6 && (v === 6 || v === 9) ? `${v}.` : `${v}`);
// turning: three rows; the last turn puts the rolled side towards you with its number upright
const mul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), put = (M, p) => M.map(r => dot(r, p)), spin = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a), k = 1 - c; return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]]; };
export const facing = f => { const right = cross(f.up, f.n); return [right, f.up, f.n]; }, tilt = spin([1, 0, 0], .32), ROLL = 1150, LIE = 2300, FADE = 400;
const shade = (hex, k) => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return `rgb(${v.map(c => Math.round(Math.min(255, k > 1 ? c + (255 - c) * (k - 1) : c * k))).join()})`; };
export function dice3d(canvas, { still = () => false } = {}) {
  let list = [], at = 0, going = 0, says = ''; const x = canvas.getContext('2d'), now = () => performance.now();
  function one(d, t, calm, w, h) {
    const s = shape(d.n), k = calm ? 1 : Math.min(1, Math.max(0, (t - d.late) / ROLL)), e = 1 - (1 - k) ** 3, M = mul(tilt, mul(spin(d.axis, (1 - e) * d.turns), facing(s[d.side]))), R = d.r, X = d.x + (1 - e) * d.from * w, Y = d.y + (1 - e) * h * .5 - Math.abs(Math.sin(k * Math.PI * 2.5)) * (1 - k) * R * 3; if (!calm && t < d.late) return;
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(d.x + (X - d.x), d.y + (1 - e) * h * .5 + R * .82, R * .9, R * .3, 0, 0, 7); x.fill(); const P = p => { const q = put(M, p); return [X + q[0] * R, Y - q[1] * R]; }, L = unit([-.35, .6, .75]);
    s.forEach((f, i) => { const n = put(M, f.n); if (n[2] <= .01) return; const pts = f.p.map(P); x.beginPath(); pts.forEach((p, j) => (j ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.fillStyle = shade(d.color, .42 + .78 * Math.max(0, dot(n, L))); x.fill(); x.lineWidth = Math.max(1, R * .035); x.lineJoin = 'round'; x.strokeStyle = 'rgba(0,0,0,.45)'; x.stroke();
      const c = P(f.c), u = put(M, cross(f.up, f.n)), v = put(M, f.up), big = { 4: .6, 6: .95, 8: .62, 10: .5, 12: .56, 20: .42 }[d.n] * R; x.save(); x.transform(u[0], -u[1], -v[0], v[1], ...c); x.font = `800 ${big}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = d.ink; x.globalAlpha *= Math.min(1, n[2] * 1.6); x.fillText(word(d, d.face[i]), 0, big * .05); x.restore(); });
  }
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight, p = devicePixelRatio || 1, t = now() - at, calm = still(), end = (calm ? 0 : ROLL + 300) + LIE; if (!list.length) return; if (t > end + FADE) { list = []; canvas.hidden = true; going = 0; return; } if (canvas.width !== Math.round(w * p) || canvas.height !== Math.round(h * p)) { canvas.width = Math.round(w * p); canvas.height = Math.round(h * p); }
    x.setTransform(p, 0, 0, p, 0, 0); x.clearRect(0, 0, w, h); x.globalAlpha = calm ? 1 : Math.max(0, Math.min(1, 1 - (t - end) / FADE)); for (const d of list) one(d, t, calm, w, h);
    if (says && (calm || t > ROLL)) { const last = list.at(-1); x.font = '600 15px system-ui, sans-serif'; const n = x.measureText(says).width; x.fillStyle = 'rgba(0,0,0,.72)'; x.beginPath(); x.roundRect(w / 2 - n / 2 - 12, last.y + last.r * 1.35, n + 24, 30, 8); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(says, w / 2, last.y + last.r * 1.35 + 15.5); }
    if (calm) { clearTimeout(going); going = setTimeout(draw, Math.max(60, end + FADE + 20 - t)); } else going = requestAnimationFrame(draw);
  }
  function roll(l, { color = '#b33a3a', ink = '#ffffff', text = '' } = {}) {
    const p = pieces(l); if (!p.length || document.hidden) return false; canvas.hidden = false; const w = canvas.clientWidth, h = canvas.clientHeight, row = Math.min(7, p.length), R = Math.max(22, Math.min(46, w / row / 3)), rows = Math.ceil(p.length / row);
    list = p.map((d, i) => { const r = Math.floor(i / row), here = Math.min(row, p.length - r * row), face = labels(d), side = Math.floor(Math.random() * face.length), j = face.indexOf(d.v); [face[side], face[j]] = [face[j], face[side]]; return { ...d, face, side, r: R, x: w / 2 + (i % row - (here - 1) / 2) * R * 2.5, y: h * .45 + (r - (rows - 1) / 2) * R * 2.5, color, ink, axis: unit([Math.random() - .5, Math.random() - .5, Math.random() * .6 - .3]), turns: 9 + Math.random() * 6, from: (Math.random() - .5) * .5, late: i * 45 }; });
    says = text.length > 90 ? `${text.slice(0, 88)}…` : text; at = now(); cancelAnimationFrame(going); clearTimeout(going); draw(); return true;
  }
  return { roll, get list() { return list; }, stop() { list = []; canvas.hidden = true; } };
}
