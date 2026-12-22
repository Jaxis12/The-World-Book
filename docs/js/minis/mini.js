// The physical model of a World Book standee, shared by the previews and the 3MF exporter.
//
// Art is a grid of characters, one per pixel:  O outline/black   D dark   M mid   L light   . empty
// Each half (front, back) prints face-up as four stacked layers, darkest lowest:
//   layer 0  outline colour  0-2 mm  every art pixel, plus the pole
//   layer 1  dark            2-3 mm  every D, M and L pixel
//   layer 2  mid             3-4 mm  every M and L pixel
//   layer 3  light           4-5 mm  every L pixel
// So black pixels are recesses, light pixels stand highest, there are no overhangs and only
// three filament swaps. The two halves are glued flat side to flat side: 10 mm thick.

export const PX_PER_INCH = 32;
export const PIXEL_MM = 25.4 / PX_PER_INCH;
export const LAYERS = [
  { key: 'O', name: 'outline', z0: 0, z1: 2 },
  { key: 'D', name: 'dark', z0: 2, z1: 3 },
  { key: 'M', name: 'mid', z0: 3, z1: 4 },
  { key: 'L', name: 'light', z0: 4, z1: 5 },
];
export const POLE = { w: 6, h: 8, d: 4 };          // mm; d = both outline layers glued together
// The stand, added to every mini here rather than stored in the art (so it can change later): a bar
// BAR mm tall and as wide as the model, directly under its lowest pixels, in the outline colour and
// layer, with the pole hanging from its dead centre so every mini's pole lines up.
export const BAR = 2;                              // mm
export const RANK = { O: 0, D: 1, M: 2, L: 3 };
export const HALF_MM = 5;

export function frontGrid(art) { return art.front; }

// The back as seen from behind. Default: the mirror of the front (what the creature's silhouette
// looks like from behind). Drawn backs are stored already seen from behind.
export function backGrid(art) {
  return art.back || art.front.map(r => [...r].reverse().join(''));
}

// The pole hangs from the dead centre of the model, on both faces.
export function poleCenterPx(art) { return art.w / 2; }

export function sizeMM(art) {
  return { w: Math.max(art.w * PIXEL_MM, POLE.w), h: art.h * PIXEL_MM + BAR + POLE.h, d: 2 * HALF_MM };
}

// layer mask: does pixel char c get material in layer k?
export function inLayer(c, k) { return c !== '.' && RANK[c] >= k; }

export function counts(rows) {
  const n = { O: 0, D: 0, M: 0, L: 0 };
  for (const r of rows) for (const c of r) if (c in n) n[c]++;
  return n;
}

// ---------------------------------------------------------------- colours
export function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = [...h].map(c => c + c).join('');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}
export function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => {
    v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
// A theme is three colours in any order; the darkest goes to D, the lightest to L.
export function palette(theme, outline) {
  const [d, m, l] = [...theme.colors].sort((a, b) => luminance(a) - luminance(b));
  return { O: outline, D: d, M: m, L: l };
}
function shade(hex, f) { return rgbToHex(hexToRgb(hex).map(v => v * f)); }
function mix(hex, toward, t) {
  const a = hexToRgb(hex), b = hexToRgb(toward);
  return rgbToHex(a.map((v, i) => v + (b[i] - v) * t));
}

// ---------------------------------------------------------------- flat preview
export function drawFlat(canvas, rows, pal, { scale = 6, relief = true, stand = true } = {}) {
  const h = rows.length, w = rows[0].length;
  const barPx = stand ? Math.round(BAR / PIXEL_MM * scale) : 0;
  canvas.width = w * scale; canvas.height = h * scale + barPx;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (barPx) { g.fillStyle = pal.O; g.fillRect(0, h * scale, w * scale, barPx); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = rows[y][x];
    if (c === '.') continue;
    g.fillStyle = pal[c];
    g.fillRect(x * scale, y * scale, scale, scale);
  }
  if (!relief || scale < 4) return;
  // light from the top-left: a step up catches light, a step down casts a thin shadow
  const t = Math.max(1, Math.round(scale / 6));
  const H = (x, y) => (y < 0 || y >= h || x < 0 || x >= w || rows[y][x] === '.') ? -1 : RANK[rows[y][x]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = rows[y][x]; if (c === '.') continue;
    const me = RANK[c];
    if (H(x, y - 1) < me) { g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(x * scale, y * scale, scale, t); }
    if (H(x - 1, y) < me) { g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x * scale, y * scale, t, scale); }
    if (H(x, y + 1) < me && H(x, y + 1) >= 0) { g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(x * scale, (y + 1) * scale - t, scale, t); }
    if (H(x + 1, y) < me && H(x + 1, y) >= 0) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect((x + 1) * scale - t, y * scale, t, scale); }
  }
}

// ---------------------------------------------------------------- 3D preview
// Painter's algorithm over voxels: each art pixel is a column of 1 mm slots (two for the outline
// layer), both halves, plus the pole. Only faces that are exposed and point at the camera are drawn.
export function drawIso(canvas, art, pal, { az = 34, el = 16, pxPerMM = 6, backRows = null } = {}) {
  const front = art.front, back = backRows || backGrid(art);
  const H = front.length, W = front[0].length, P = PIXEL_MM;
  const A = az * Math.PI / 180, E = el * Math.PI / 180;
  const view = [Math.sin(A) * Math.cos(E), Math.cos(A) * Math.cos(E), Math.sin(E)];
  const right = [-Math.cos(A), Math.sin(A), 0];
  const up = [view[1] * right[2] - view[2] * right[1], view[2] * right[0] - view[0] * right[2], view[0] * right[1] - view[1] * right[0]];
  const proj = (x, y, z) => [(x * right[0] + y * right[1] + z * right[2]) * pxPerMM, -(x * up[0] + y * up[1] + z * up[2]) * pxPerMM];
  // slots along the depth axis y (mm): front 0..5, back -5..0; slot s covers [s, s+1)
  const slotCol = s => (s < 2 ? 'O' : 'DML'[s - 2]);
  const cells = new Map();
  const key = (i, s, k) => i + ',' + s + ',' + k;
  const addHalf = (rows, sign) => {
    for (let r = 0; r < H; r++) for (let x = 0; x < W; x++) {
      const c = rows[r][x]; if (c === '.') continue;
      // viewer looks along -y, so world +x appears on screen-left: mirror the column index
      const i = sign > 0 ? W - 1 - x : x;   // back rows are stored as seen from behind
      const k = H - 1 - r, top = 1 + RANK[c];
      for (let s = 0; s <= top; s++) cells.set(key(i, sign > 0 ? s : -1 - s, k), slotCol(s));
    }
  };
  addHalf(front, 1); addHalf(back, -1);
  const faces = [];
  const quad = (pts, col, f, depth) => faces.push([depth, pts.map(p => proj(...p)), shade(col, f)]);
  // pole first: it sits below everything
  const cx = (W - poleCenterPx(art)) * P;   // front columns are mirrored in world x
  {
    const x0 = cx - POLE.w / 2, x1 = cx + POLE.w / 2, y0 = -POLE.d / 2, y1 = POLE.d / 2, z0 = 0, z1 = POLE.h;
    quad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], pal.O, 0.95, -1e9);
    quad([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], pal.O, 0.7, -1e9);
  }
  {   // the bar, as deep as the two outline layers
    const x0 = 0, x1 = W * P, y0 = -2, y1 = 2, z0 = POLE.h, z1 = POLE.h + BAR;
    quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], pal.O, 1.12, -1e8);
    quad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], pal.O, 0.96, -1e8);
    quad([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], pal.O, 0.7, -1e8);
  }
  for (const [kk, col] of cells) {
    const [i, s, k] = kk.split(',').map(Number);
    const x0 = i * P, x1 = x0 + P, y0 = s, y1 = s + 1, z0 = k * P + POLE.h + BAR, z1 = z0 + P;
    const d = i + s + k, c = pal[col];
    if (!cells.has(key(i, s, k + 1))) quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c, 1.12, d);
    if (!cells.has(key(i, s + 1, k))) quad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], c, 0.96, d);
    if (!cells.has(key(i + 1, s, k))) quad([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], c, 0.70, d);
  }
  faces.sort((a, b) => a[0] - b[0]);
  let mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity;
  for (const f of faces) for (const [x, y] of f[1]) { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); }
  const pad = 8;
  canvas.width = Math.ceil(mxx - mnx) + 2 * pad; canvas.height = Math.ceil(mxy - mny) + 2 * pad;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  for (const [, pts, col] of faces) {
    g.beginPath();
    pts.forEach(([x, y], n) => (n ? g.lineTo : g.moveTo).call(g, x - mnx + pad, y - mny + pad));
    g.closePath(); g.fillStyle = col; g.fill();
    g.strokeStyle = col; g.lineWidth = 0.6; g.stroke();   // hide hairline seams
  }
}

// Outline colours offered in Settings (planning only; the slicer decides the real filament)
export const OUTLINE_PRESETS = [
  ['Black', '#141416'], ['Charcoal', '#3a3a3e'], ['Dark brown', '#3b2a1e'], ['Navy', '#1b2440'],
  ['Forest', '#1f3322'], ['Oxblood', '#3e1418'], ['White', '#f2f2ee'],
];
export { mix };

// grams of filament per slot: (pixels in that layer x pixel area x thickness) + pole, both halves
export function filament(a, back, copies) {
  const P2 = PIXEL_MM * PIXEL_MM, PLA = 1.24 / 1000;
  return LAYERS.map((L, k) => {
    let px = 0;
    for (const rows of [a.front, back]) for (const r of rows) for (const ch of r) if (ch !== '.' && RANK[ch] >= k) px++;
    const pole = k === 0 ? 2 * (POLE.w * POLE.h + a.w * PIXEL_MM * BAR) * 2 : 0;
    return (px * P2 * (L.z1 - L.z0) + pole) * PLA * copies;
  });
}
/** Grams of filament for one whole mini, both halves and the pole. */
export const gramsOf = a => filament(a, backGrid(a), 1).reduce((s, g) => s + g, 0);
