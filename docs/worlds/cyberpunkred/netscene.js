// What a Netrunner sees: you stand on a floor of glass in a shaft of falling code, look down into it, and everything in there is built out of glyphs.
// Only drawing: net.js says what is where. The alphabet and every creature are our own, drawn here out of a few lines each.
//   const s = scene(canvas); s.set({ floors, actors, wall, stage }); s.fx('strike', id); s.spots() -> where each actor stands; s.stop()
//   floors: [{ id, n, down (floors below you, 0: yours), side, marks: [shape], dim }]   actors: [{ id, shape, mood: 'idle' | 'hunt' | 'mine' | 'gone' | 'dim' }]
//   wall: 'shut' | 'open' | ''   stage: the part of the canvas the floor is in { x, y, w, h }
//   portrait(canvas, shape)   one of them, standing still or slowly turning      drizzle(canvas)   only the falling code
import { still } from './look.js';

// ---- the alphabet: strokes between nine points, the same every time
const GLYPHS = 40, CELL = 32, SHADES = ['#f4fff7', '#a8ffc4', '#38ff7a', '#1fbf58', '#0f7a37', '#ff5238', '#a82a18']; let atlas = null;
function letters() {
  if (atlas) return atlas; atlas = document.createElement('canvas'); atlas.width = GLYPHS * CELL; atlas.height = SHADES.length * CELL; const g = atlas.getContext('2d'); let n = 4711; const r = k => { n = (n * 16807) % 2147483647; return n % k; }, P = [[9, 6], [16, 6], [23, 6], [9, 16], [16, 16], [23, 16], [9, 26], [16, 26], [23, 26]];
  const signs = Array.from({ length: GLYPHS }, () => { const s = []; for (let i = 0, a = r(9); i < 3 + r(2); i++) { let b = r(9); if (b === a) b = (b + 4) % 9; s.push([P[a], P[b]]); a = r(3) ? b : r(9); } return { s, dot: r(4) === 0 ? P[r(9)] : null }; });
  SHADES.forEach((c, row) => signs.forEach((q, i) => { g.save(); g.translate(i * CELL, row * CELL); g.beginPath(); g.rect(0, 0, CELL, CELL); g.clip(); g.strokeStyle = g.fillStyle = c; g.lineWidth = 3.1; g.lineCap = 'round'; if (row === 0 || row === 5) { g.shadowColor = row ? '#ff3b1f' : '#38ff7a'; g.shadowBlur = 9; } g.beginPath(); for (const [a, b] of q.s) { g.moveTo(...a); g.lineTo(...b); } g.stroke(); if (q.dot) { g.beginPath(); g.arc(...q.dot, 2.6, 0, 7); g.fill(); } g.restore(); })); return atlas;
}
const put = (g, sign, shade, x, y, s) => g.drawImage(atlas, (sign % GLYPHS) * CELL, shade * CELL, CELL, CELL, x - s / 2, y - s / 2, s, s);

// ---- the creatures, on a field of 100 by 100: [how bright, path, width of the line if it's one]. 'x' glows hot.
const eyes = (a, b, y, r = 4) => ['x', `M${a - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0M${b - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`];
const ART = {
  wolf: [[.32, 'M14 100Q18 70 32 60H68Q82 70 86 100Z'], [.55, 'M22 4L38 24H62L78 4L82 38L68 62L59 82H41L32 62L18 38Z'], [.8, 'M39 46H61L58 78H42Z'], [1, 'M43 64H57L50 73ZM42 80l3 11 4-11zM51 80l4 11 3-11z'], ['x', 'M25 35L43 43L41 50L27 45ZM75 35L57 43L59 50L73 45Z']],
  cat: [[.32, 'M8 100Q12 62 30 54H70Q88 62 92 100Z'], [.55, 'M17 16Q26 2 37 15Q50 10 63 15Q74 2 83 16L87 44Q82 66 63 72H37Q18 66 13 44Z'], [.8, 'M37 42H63L67 64H33Z'], [1, 'M32 60H41L37 99ZM68 60H59L63 99ZM45 48H55L50 55Z'], ['x', 'M23 32L43 39L40 46L26 42ZM77 32L57 39L60 46L74 42Z']],
  cobra: [[.5, 'M50 2Q78 6 84 34Q86 58 64 70Q62 84 72 100H28Q38 84 36 70Q14 58 16 34Q22 6 50 2Z'], [.85, 'M50 8Q63 10 63 26L57 42H43L37 26Q37 10 50 8Z'], [1, 'M45 42h3l-1 15zM52 42h3l-2 15zM40 62h20v3H40zM39 71h22v3H39zM37 80h26v3H37zM34 89h32v3H34z'], eyes(43, 57, 25)],
  feet: [[.5, 'M12 0H40L43 58Q47 82 45 98H2Q2 80 11 62ZM60 0H88L89 62Q98 80 98 98H55Q53 82 57 58Z'], [.95, 'M3 84h9v14H2zM14 82h8v16h-8zM24 82h8v16h-8zM34 84h10v14H34zM56 84h10v14H56zM68 82h8v16h-8zM78 82h8v16h-8zM88 84h9v14h-9zM11 36H42v5H11zM58 36H89v5H58z'], ['x', 'M24 0L30 14L24 30L32 30M74 0L70 14L76 30', 2.6]],
  tentacles: [[.45, 'M50 100C38 78 8 84 6 58S22 44 7 24', 9], [.45, 'M50 100C62 78 92 84 94 58S78 44 93 24', 9], [.62, 'M46 100C46 62 18 70 22 40S46 24 28 3', 10], [.62, 'M54 100C54 62 82 70 78 40S54 24 72 3', 10], [.8, 'M50 100C46 74 55 56 50 34S46 16 52 4', 10], [1, 'M22 40h4M27 54h4M36 20h4M78 40h-4M73 54h-4M64 20h-4M50 46h4M50 30h4M48 60h4', 4], ['x', 'M41 80a9 7 0 1 0 18 0a9 7 0 1 0 -18 0']],
  skeleton: [[.36, 'M50 2Q82 6 84 42L98 100H2L16 42Q18 6 50 2Z'], [.92, 'M50 16Q70 16 70 38Q70 50 61 54V68H39V54Q30 50 30 38Q30 16 50 16Z'], [.15, 'M43 58h2v9h-2zM49 58h2v9h-2zM55 58h2v9h-2zM47 46h6l-3 6z'], eyes(41, 59, 37, 5.5), [1, 'M14 76L30 72L36 82M86 76L70 72L64 82', 4]],
  raven: [[.48, 'M50 32L0 8Q4 50 32 66L40 100H60L68 66Q96 50 100 8Z'], [.72, 'M32 66L50 54L68 66L60 92H40ZM36 26Q50 2 64 26L60 42H40Z'], [1, 'M45 32H55L50 58ZM10 24L30 48M90 24L70 48M20 22L36 44M80 22L64 44', 2], eyes(42, 58, 26, 3.6)],
  scorpion: [[.62, 'M50 78C84 74 88 40 70 26S42 24 46 12', 9], [1, 'M38 2H54L44 20Z'], [.72, 'M34 62H66L74 92Q50 104 26 92Z'], [.55, 'M32 72L8 80M30 82L6 94M68 72L92 80M70 82L94 94', 4], [.9, 'M36 66L16 56L8 38L20 44M64 66L84 56L92 38L80 44', 6], eyes(43, 57, 72, 3.6)],
  skunk: [[.5, 'M62 100C104 88 104 30 72 8C58 0 50 14 64 24C80 44 72 70 54 84Z'], [1, 'M74 20C92 44 88 72 68 90', 5], [.55, 'M22 100Q18 62 38 54Q58 58 60 100Z'], [1, 'M35 54h8v46h-8z'], [.72, 'M14 22L24 26Q38 14 52 26L62 22L58 46Q40 66 20 46Z'], [1, 'M36 14h5v26h-5zM34 50h9l-4 6z'], eyes(28, 49, 38, 3.6)],
  orb: [[.4, 'M14 50a36 36 0 1 0 72 0a36 36 0 1 0 -72 0'], [.75, 'M24 50a26 26 0 1 0 52 0a26 26 0 1 0 -52 0', 4], [1, 'M50 2L46 14L54 20M4 40L16 44L12 54M96 58L84 56L88 46M40 98L46 86L38 82M80 10L74 22L82 26', 3], ['x', 'M43 50a7 7 0 1 0 14 0a7 7 0 1 0 -14 0']],
  dragon: [[.35, 'M0 52L28 40L20 100H80L72 40L100 52L88 76L96 100H4L12 76Z'], [.58, 'M8 0L34 24H66L92 0L80 40L65 70L57 92H43L35 70L20 40Z'], [.9, 'M40 50H60L56 86H44Z'], [1, 'M50 22V48M38 26L43 46M62 26L57 46', 3], ['x', 'M27 36L43 45L41 51L29 45ZM73 36L57 45L59 51L71 45ZM45 78h3v4h-3zM52 78h3v4h-3z']],
  samurai: [[.42, 'M4 100L14 66H86L96 100Z'], [.7, 'M18 42Q20 12 50 10Q80 12 82 42L96 60H4Z'], [1, 'M50 14L16 0L38 20ZM50 14L84 0L62 20ZM4 60H96V63H4Z'], [.55, 'M30 46H70L64 76H36Z'], [1, 'M40 66h20v3H40zM43 72h14v2H43z'], ['x', 'M32 50L47 54V58L34 55ZM68 50L53 54V58L66 55Z'], [1, 'M97 10L78 98', 3]],
  imp: [[.6, 'M20 56a30 30 0 1 0 60 0a30 30 0 1 0 -60 0'], [.9, 'M34 50a16 14 0 1 0 32 0'], ['x', 'M28 34Q16 22 22 6Q28 22 40 28ZM72 34Q84 22 78 6Q72 22 60 28Z'], eyes(40, 60, 54, 4), [1, 'M38 68Q50 78 62 68', 3]],
  gent: [[.45, 'M6 100Q12 66 38 60H62Q88 66 94 100Z'], [1, 'M42 62L50 100L58 62Z'], [.78, 'M34 30H66V46Q64 62 50 64Q36 62 34 46Z'], [1, 'M36 4H64L68 28H32ZM64 6L78 12V26', 0], eyes(43, 57, 42, 3.2), [1, 'M76 60L90 84', 4]],
  titan: [[.4, 'M2 100L10 52L34 40H66L90 52L98 100Z'], [.7, 'M34 14Q50 0 66 14L64 40Q50 48 36 40Z'], [.75, 'M10 52L34 42L30 66L8 70ZM90 52L66 42L70 66L92 70Z'], [1, 'M20 100C8 70 44 74 40 58S14 46 6 20M80 100C92 70 56 74 60 58S86 46 94 20', 4], ['x', 'M39 22H61V27H39Z']],
  person: [[.42, 'M6 100Q8 66 36 60V52H64V60Q92 66 94 100Z'], [.72, 'M32 28Q32 6 50 6Q68 6 68 28V40Q64 58 50 60Q36 58 32 40Z'], ['x', 'M30 26H70V37H30Z'], [1, 'M70 32L84 38V62M44 48H56', 2.4]],
  slab: [[.4, 'M22 6H78V94H22Z'], [1, 'M22 6H78V94H22Z', 3], [.95, 'M31 18H62M31 28H69M31 38H54M31 48H69M31 58H66M31 68H48', 4], [1, 'M58 76H70V86H58Z']],
  machine: [[.34, 'M20 100L28 82H72L80 100Z'], [.5, 'M14 46a36 36 0 1 0 72 0a36 36 0 1 0 -72 0'], [1, 'M16 46a34 34 0 1 0 68 0a34 34 0 1 0 -68 0', 4], [.1, 'M29 46a21 21 0 1 0 42 0a21 21 0 1 0 -42 0'], [.9, 'M34 46a16 16 0 1 0 32 0a16 16 0 1 0 -32 0', 4], [1, 'M50 2V14M50 78V90M6 46H18M82 46H94M19 15L27 23M81 15L73 23M19 77L27 69M81 77L73 69', 5], [1, 'M44 46a6 6 0 1 0 12 0a6 6 0 1 0 -12 0']],
  thing: [[.5, 'M50 2L94 50L50 98L6 50Z'], [1, 'M50 2L94 50L50 98L6 50Z', 3], ['x', 'M36 50Q50 34 64 50Q50 66 36 50Z']],
};
/** Which drawing fits a program's icon as the book describes it. */
const LOOKS = [[/raven|bird|crow/i, 'raven'], [/wolf|dog|hound/i, 'wolf'], [/cobra|snake|serpent/i, 'cobra'], [/feet|foot|ankle/i, 'feet'], [/armou?r.*tentacle/i, 'titan'], [/tentacle|squid/i, 'tentacles'], [/skeleton|skull/i, 'skeleton'], [/scorpion|insect|spider/i, 'scorpion'], [/skunk/i, 'skunk'], [/dragon/i, 'dragon'], [/samurai|knight/i, 'samurai'], [/\bcat\b|tiger|tusk/i, 'cat'], [/horn/i, 'imp'], [/fez|evening/i, 'gent'], [/orb|eye|light/i, 'orb'], [/man\b|woman|person/i, 'person']];
export const shapeOf = icon => LOOKS.find(([r]) => r.test(icon || ''))?.[1] || 'thing';
const made = new Map();
/** A drawing as glyphs: { u, v (-.5 to .5), d (how far it bulges), s (shade) } */
function cells(shape, n) {
  const key = `${shape}${n}`; if (made.has(key)) return made.get(key); const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(n / 100, n / 100); g.lineCap = g.lineJoin = 'round';
  for (const [l, d, w] of ART[shape] || ART.thing) { const p = new Path2D(d); g.fillStyle = g.strokeStyle = l === 'x' ? '#f00' : `rgb(0,${Math.round(l * 255)},${Math.round(l * 255)})`; if (w) { g.lineWidth = Math.max(w, 90 / n); g.stroke(p); } else g.fill(p); }
  const px = g.getImageData(0, 0, n, n).data, out = []; for (let y = 0; y < n; y++) { let a = -1, b = -1; for (let x = 0; x < n; x++) if (px[(y * n + x) * 4 + 3] > 90) { if (a < 0) a = x; b = x; } for (let x = a; x >= 0 && x <= b; x++) { const i = (y * n + x) * 4; if (px[i + 3] < 90) continue; const hot = px[i] > 110, l = px[i + 1] / 255, half = Math.max(1, (b - a) / 2), t = (x - (a + b) / 2) / half; if (!hot && l < .2) continue; out.push({ u: (x + .5) / n - .5, v: (y + .5) / n - .5, d: Math.sqrt(Math.max(0, 1 - t * t)) * Math.min(.26, half / n * .8), s: hot ? 5 : l > .9 ? 0 : l > .68 ? 1 : l > .5 ? 2 : l > .38 ? 3 : 4, k: (x * 7 + y * 13) % GLYPHS }); } }
  made.set(key, out); return out;
}
/** Draws one: x, y the middle of its feet, h its height in pixels, turn in radians, burst 0 to 1: falling to pieces. */
function being(g, shape, n, x, y, h, { turn = 0, now = 0, burst = 0, dim = 0, lit = 0 } = {}) {
  const list = cells(shape, n), s = (h / n) * 1.42, ca = Math.cos(turn), sa = Math.sin(turn), t = (now / 130) | 0;
  for (const c of list) { const px = c.u * ca + c.d * sa, near = c.d * ca - c.u * sa; let xx = x + px * h, yy = y + (c.v - .5) * h; if (burst) { const q = ((c.k * 37) % 23) / 23; xx += (q - .5) * burst * h * 1.3; yy += burst * burst * h * (.5 + q); if (q < burst * .9) continue; }
    let sh = c.s; if (sh < 5) sh = Math.min(4, Math.max(0, sh + (near < -.03 ? 2 : near < .05 ? 1 : 0) + dim - lit)); else if (dim > 1) sh = 6; put(g, (c.k * 11 + t * (c.k % 5 === 0 ? 7 : 0)) % GLYPHS, sh, xx, yy, s * (1 + near * .5)); }
}
const ease = t => 1 - (1 - t) ** 3, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function scene(canvas) {
  letters(); const g = canvas.getContext('2d'); let id = 0, over = false, then = 0, last = 0, S = { floors: [], actors: [], wall: '' }, places = [], cols = [], shift = null, W = 0, H = 0, wallAt = 0; const born = new Map(), hits = new Map(), GAP = 1.9, YAW = Math.sin(.72), PIT = Math.cos(.72); let small = false, cam = { f: 500, x: 0, y: 0 };
  let AX = 2, ZB = 3.6; const CAM = { y: 1.62, z: -2.15 };
  const at = (x, y, z) => { const dy = y - CAM.y, dz = z - CAM.z, d = dz * PIT - dy * YAW, u = dy * PIT + dz * YAW; return d < .25 ? null : { x: cam.x + (cam.f * x) / d, y: cam.y - (cam.f * u) / d, d }; };
  const fit = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; const px = Math.min(1.5, devicePixelRatio || 1); canvas.width = W * px; canvas.height = H * px; g.setTransform(px, 0, 0, px, 0, 0); small = W < 700; const st = S.stage || { x: 0, y: 0, w: W, h: H }; cam = { f: Math.max(st.h * 1.1, Math.min(st.w, 900) * .5), x: st.x + st.w / 2, y: st.y + st.h * .93 };
    AX = clamp((st.w / cam.f) * 1.15, 1.25, 2.6); const wide = W / cam.f + 2, n = small ? 34 : 74; cols = Array.from({ length: n }, (_, i) => { const back = i % 3 < 2; return { x: back ? ((i + Math.random()) / n - .5) * wide * 4.2 : (i % 2 ? 1 : -1) * (AX + .35 + Math.random() * wide), z: back ? ZB + .2 + Math.random() * 2.4 : Math.random() * ZB, y: 5 - Math.random() * 12, v: 1.1 + Math.random() * 2.1, l: 12 + ((Math.random() * 20) | 0), k: (Math.random() * 999) | 0 }; });
  };
  const line = (l, c, w = 1.5) => { const p = l.map(q => at(...q)); if (p.some(q => !q)) return; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); g.lineWidth = w; g.strokeStyle = c; g.stroke(); return p; };
  function plate(f, y, x0, o) {
    const a = AX * .86, z0 = .1, z1 = ZB - .15, box = [[x0 - a, y, z0], [x0 + a, y, z0], [x0 + a, y, z1], [x0 - a, y, z1]], p = box.map(q => at(...q)); if (p.some(q => !q)) return; g.globalAlpha = o; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); g.fillStyle = f.down ? '#001a0c' : '#00160ad0'; g.globalAlpha = o * (f.down ? .72 : .6); g.fill(); g.globalAlpha = o * .32; for (let i = 1; i < 8; i++) { const x = x0 - a + (2 * a * i) / 8, z = z0 + ((z1 - z0) * i) / 8; line([[x, y, z0], [x, y, z1]], '#38ff7a', 1); line([[x0 - a, y, z], [x0 + a, y, z]], '#38ff7a', 1); }
    g.globalAlpha = o; g.shadowColor = '#38ff7a'; g.shadowBlur = f.down ? 8 : 18; line(box, f.dim ? '#1fbf58' : f.down ? '#38ff7a' : '#c9ffdb', f.down ? 1.6 : 2.6); g.shadowBlur = 0; const q = at(x0 - a + .1, y, z0 + .05); if (q) { g.fillStyle = f.down ? '#8dffb4' : '#fff'; g.font = `700 ${Math.max(13, (cam.f * .3) / q.d) | 0}px "Big Shoulders", sans-serif`; g.textBaseline = 'bottom'; g.fillText(f.n, q.x + 4, q.y - 2); }
    if (f.down && f.marks?.length) { const n = small ? 16 : 20; f.marks.slice(0, 4).forEach((m, i, l) => { const b = at(x0 + (i - (l.length - 1) / 2) * .8, y, 1.7); if (b) being(g, m, n, b.x, b.y, (cam.f * .95) / b.d, { dim: 1, now: last }); }); } g.globalAlpha = 1;
  }
  function draw(now) {
    if (over) return; if (!canvas.isConnected) { over = true; return; } if (canvas.clientWidth !== W || canvas.clientHeight !== H) fit(); const calm = still(); if (!calm) id = requestAnimationFrame(draw); if (now - last < 30 && !calm) return; const dt = Math.min(.06, (now - then) / 1000 || 0); then = last = now;
    let my = 0, mx = 0, rush = 0; if (shift) { const t = calm ? 1 : clamp((now - shift.t) / 780, 0, 1), e = 1 - ease(t); my = shift.y * e; mx = shift.x * e; rush = e * (shift.y < 0 ? 1 : -1) * 9; if (t >= 1) shift = null; }
    g.globalAlpha = 1; g.fillStyle = '#000a04'; g.fillRect(0, 0, W, H);
    for (const c of cols) { c.y -= (c.v - rush) * dt; if (c.y + c.l * .2 < -9) c.y = 5; if (c.y > 6) c.y = -8; for (let i = 0; i < c.l; i++) { const p = at(c.x, c.y + i * .2, c.z); if (!p || p.y < -20 || p.y > H + 20 || p.x < -20 || p.x > W + 20) continue; const far = clamp(5.2 / p.d, .22, 1); g.globalAlpha = far * (i ? 1 - i / c.l : 1); put(g, c.k + i * 3 + ((c.k + i) % 9 === 0 ? (now / 160) | 0 : 0), i === 0 ? 0 : i < 3 ? 1 : i < c.l * .5 ? 2 : 3, p.x, p.y, Math.max(6, (cam.f * .23) / p.d)); } } g.globalAlpha = 1;
    for (const f of [...S.floors].filter(f => f.down).sort((a, b) => b.down - a.down)) plate(f, -f.down * GAP + my, f.side * AX * 2 + mx, clamp(1 - (f.down - 1) * .17, .25, .95));
    const mineF = S.floors.find(f => !f.down); if (mineF) { plate(mineF, my, mx, 1); if (S.wall) barrier(now, my, mx, calm); }
    places = []; const n = S.actors.length, room = Math.min(AX * 1.45, .62 * n), size = Math.min(1.8, (AX * 1.9) / Math.max(1, n) * 1.12);
    S.actors.map((a, i) => ({ a, i })).forEach(({ a, i }) => {
      const x = n > 1 ? ((i / (n - 1)) * 2 - 1) * room * (n > 2 ? .82 : .62) : 0, near = a.mood === 'hunt' && !small, p = at(x + mx, my, near ? .5 : S.wall === 'shut' ? 1.15 : 1.55); if (!p) return; const b = born.get(a.id) || 0, age = calm ? 9 : (now - b) / 1000, hit = hits.get(a.id), ht = hit && !calm ? (now - hit.t) / 1000 : 9; let h = Math.min((cam.f * size * (near ? 1.12 : 1)) / p.d, near ? p.y - 6 : 9999), turn = 0, burst = 0, y = p.y, lit = 0, dim = 0;
      if (a.mood === 'hunt') { turn = age < .7 ? 1.45 * (1 - ease(age / .7)) : Math.sin(now / 620 + i) * .16; y += Math.sin(now / 420 + i * 2) * h * .012; } else if (a.mood === 'idle') turn = Math.sin(now / 1500 + i) * .55; else if (a.mood === 'mine') { turn = Math.sin(now / 700) * .9; lit = 1; } else if (a.mood === 'dim') { dim = 1; turn = 1; } else if (a.mood === 'gone') { burst = hit?.k === 'derezz' && ht < .9 ? .1 + ht * .7 : .72; dim = 2; }
      if (calm) turn = a.mood === 'dim' ? .8 : 0; if (hit?.k === 'strike' && ht < .55) { const q = Math.sin((ht / .55) * Math.PI); h *= 1 + q * .75; y += q * h * .2; lit = q > .5 ? 2 : 1; turn = 0; } if (hit?.k === 'mine' && ht < .45) { burst = Math.sin((ht / .45) * Math.PI) * .22; lit = 2; } if (hit?.k === 'pulse' && ht < .5) lit = 2;
      const gl = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, h * .5); gl.addColorStop(0, a.mood === 'hunt' ? '#ff3b1f55' : '#38ff7a44'); gl.addColorStop(1, 'transparent'); g.save(); g.translate(0, p.y * .72); g.scale(1, .28); g.fillStyle = gl; g.fillRect(p.x - h, p.y - h, 2 * h, 2 * h); g.restore(); being(g, a.shape, small ? 30 : 40, p.x, y, h, { turn, now: calm ? 0 : now, burst, dim, lit }); places.push({ id: a.id, x: p.x, y: p.y, h });
    });
    if (S.flash && !calm) { const t = (now - S.flash.t) / 1000; if (t < .5) { g.fillStyle = S.flash.c; g.globalAlpha = (.5 - t) * .55; g.fillRect(0, 0, W, H); g.globalAlpha = 1; } else S.flash = null; } S.drawn?.(places);
  }
  function barrier(now, my, mx, calm) {
    const nx = small ? 24 : 36, ny = small ? 13 : 17, a = AX * .86, open = S.wall === 'open' ? (calm ? 1 : clamp((now - wallAt) / 900, 0, 1)) : 0; if (open >= 1) return; const top = 1.75; g.shadowBlur = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (i * 17 + j * 31) % 97, seam = j % 4 === 0 || (i + (((j / 4) | 0) % 2) * 3) % 6 === 0, x = -a + (2 * a * (i + .5)) / nx, p = at(x * (1 + open * .8) + mx, (top * (ny - j - .5)) / ny + my - open * open * 2 * ((k % 10) / 6), 2.35); if (!p || k / 97 < open) continue; g.globalAlpha = seam ? .4 : .92; put(g, k + ((k % 6 === 0 ? now / 200 : now / 2600 + j) | 0), seam ? 4 : (k + ((now / 300) | 0)) % 23 === 0 ? 0 : (k % 3) ? 2 : 1, p.x, p.y, (cam.f * ((2 * a) / nx) * 1.5) / p.d); } g.globalAlpha = 1;
  }
  id = requestAnimationFrame(draw);
  return {
    set(o) {
      const now = performance.now(), had = S.floors.find(f => !f.down), to = o.floors?.find(f => !f.down), was = had && to && had.id !== to.id ? S.floors.find(f => f.id === to.id) : null; if (had && to && had.id !== to.id) shift = { t: now, y: to.n >= had.n ? -GAP : GAP, x: was ? was.side * AX * 2 : 0 }; else if (!had && to) shift = { t: now, y: -GAP * 1.5, x: 0 };
      if (S.wall === 'shut' && o.wall === 'open' && !shift) wallAt = now; for (const a of o.actors || []) { const b = S.actors.find(x => x.id === a.id); if (!b || b.mood !== a.mood) born.set(a.id, now); } const refit = JSON.stringify(o.stage) !== JSON.stringify(S.stage); S = { ...S, ...o }; if (refit) W = 0; cancelAnimationFrame(id); id = requestAnimationFrame(draw);
    },
    /** 'strike' it lunges at you, 'mine' you hit it, 'derezz' it falls apart, 'pulse' it lights up; 'hurt' and 'good' colour the whole view for a moment. */
    fx(k, who) { const t = performance.now(); if (k === 'hurt' || k === 'good') S.flash = { t, c: k === 'hurt' ? '#ff3b1f' : '#38ff7a' }; else if (who) hits.set(who, { k, t }); },
    spots: () => places, stop() { over = true; cancelAnimationFrame(id); },
  };
}
export function portrait(canvas, shape, { turn = true, size = 44 } = {}) { letters(); const g = canvas.getContext('2d'); let last = 0; const draw = now => { if (!canvas.isConnected) return; const move = turn && !still(); if (move) requestAnimationFrame(draw); if (now - last < 45 && last) return; last = now || 1; const w = canvas.width = canvas.clientWidth * 1.5, h = canvas.height = canvas.clientHeight * 1.5; being(g, shape, size, w / 2, h * .97, Math.min(w, h) * .94, { turn: move ? Math.sin(now / 1400) * .6 : .15, now: move ? now : 0 }); }; requestAnimationFrame(draw); }
/** Falling code, flat, behind words. */
export function drizzle(canvas) { letters(); const g = canvas.getContext('2d'); let D = [], last = 0; const draw = now => { if (!canvas.isConnected) return; if (!still()) requestAnimationFrame(draw); if (now - last < 45 && last) return; const dt = Math.min(.1, (now - last) / 1000), w = canvas.clientWidth, h = canvas.clientHeight; last = now || 1; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; D = Array.from({ length: Math.ceil(w / 17) }, (_, i) => ({ x: i * 17 + 8, y: Math.random() * h * 1.6, v: 50 + Math.random() * 120, l: 8 + ((Math.random() * 16) | 0), k: (Math.random() * 99) | 0 })); } g.clearRect(0, 0, w, h); for (const c of D) { c.y += c.v * dt; if (c.y - c.l * 17 > h) c.y = -10; const row = Math.floor(c.y / 17); for (let i = 0; i < c.l; i++) { const y = (row - i) * 17; if (y < -17 || y > h + 17) continue; g.globalAlpha = 1 - i / c.l; put(g, c.k + (row - i) * 7, i ? (i < 3 ? 1 : i < 9 ? 2 : 3) : 0, c.x, y, 19); } } g.globalAlpha = 1; }; requestAnimationFrame(draw); }
