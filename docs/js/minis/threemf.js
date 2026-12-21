// Builds the print files in the browser: a Bambu Studio / OrcaSlicer 3MF with every colour as its
// own part already assigned to AMS slots 1-4, or a zip of plain STLs for any other slicer.
import { BAR, LAYERS, PIXEL_MM, POLE, backGrid, inLayer } from './mini.js';
import { makeZip } from '../shared/zip.js';

const PLATE = 256;   // P1S plate, mm
const GAP = 8;       // between parts on the plate, mm

// ---------------------------------------------------------------- meshing
// Extrude a rectilinear cell mask between z0 and z1. xs/ys are the cell boundaries (ascending),
// filled(ix, iy) says whether a cell is solid. Where two cells touch only at a corner, each gets its
// own copy of the corner vertices so the mesh stays manifold (slicers repair nothing).
export function extrude(xs, ys, filled, z0, z1) {
  const nx = xs.length - 1, ny = ys.length - 1;
  const F = (ix, iy) => ix >= 0 && iy >= 0 && ix < nx && iy < ny && filled(ix, iy);
  const verts = [], tris = [], index = new Map();
  const diag = (cx, cy) => {
    const sw = F(cx - 1, cy - 1), se = F(cx, cy - 1), nw = F(cx - 1, cy), ne = F(cx, cy);
    return (sw && ne && !se && !nw) || (se && nw && !sw && !ne);
  };
  const V = (cx, cy, top, ix, iy) => {
    const k = diag(cx, cy) ? `${cx},${cy},${top},${ix},${iy}` : `${cx},${cy},${top}`;
    let i = index.get(k);
    if (i === undefined) { i = verts.length; index.set(k, i); verts.push([xs[cx], ys[cy], top ? z1 : z0]); }
    return i;
  };
  const quad = (a, b, c, d) => { tris.push([a, b, c], [a, c, d]); };
  for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
    if (!F(ix, iy)) continue;
    const v = (dx, dy, t) => V(ix + dx, iy + dy, t, ix, iy);
    quad(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1));                         // top
    quad(v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0));                         // bottom
    if (!F(ix - 1, iy)) quad(v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0));     // -x
    if (!F(ix + 1, iy)) quad(v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1));     // +x
    if (!F(ix, iy - 1)) quad(v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1));     // -y
    if (!F(ix, iy + 1)) quad(v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0));     // +y
  }
  return { verts, tris };
}

function uniq(a) {
  a.sort((p, q) => p - q);
  return a.filter((v, i) => i === 0 || v - a[i - 1] > 1e-6);
}

// One half (rows as seen when looking at that face), printed face up. Returns its four parts
// (empty layers are left out) in local coordinates: x 0..width, y 0..height, z 0..5. The pole is at
// y 0..8, the stand's bar at y 8..10 across the full width, the art above it.
export function halfParts(rows) {
  const H = rows.length, W = rows[0].length, P = PIXEL_MM;
  const cx = W / 2 * P, art0 = POLE.h + BAR;
  const pixelXs = Array.from({ length: W + 1 }, (_, i) => i * P);
  const pixelYs = Array.from({ length: H + 1 }, (_, j) => art0 + j * P);
  const charAt = (x, y) => {   // physical point -> art char
    const col = Math.floor(x / P), row = H - 1 - Math.floor((y - art0) / P);
    return (col < 0 || col >= W || row < 0 || row >= H) ? '.' : rows[row][col];
  };
  const parts = [];
  LAYERS.forEach((L, k) => {
    let xs = pixelXs, ys = pixelYs;
    if (k === 0) {
      xs = uniq([...pixelXs, cx - POLE.w / 2, cx + POLE.w / 2, Math.min(0, cx - POLE.w / 2), Math.max(W * P, cx + POLE.w / 2)]);
      ys = uniq([0, POLE.h, ...pixelYs]);
    }
    const filled = (ix, iy) => {
      const mx = (xs[ix] + xs[ix + 1]) / 2, my = (ys[iy] + ys[iy + 1]) / 2;
      if (my < POLE.h) return k === 0 && Math.abs(mx - cx) < POLE.w / 2;
      if (my < art0) return k === 0 && mx > 0 && mx < W * P;
      return inLayer(charAt(mx, my), k);
    };
    const mesh = extrude(xs, ys, filled, L.z0, L.z1);
    if (mesh.tris.length) parts.push({ layer: L, extruder: k + 1, ...mesh });
  });
  const width = Math.max(W * P, POLE.w), height = art0 + H * P;
  return { parts, width, height };
}

// Lay out `copies` front/back pairs on the plate: each pair side by side, pairs in rows.
export function buildPlate(art, name, copies = 1) {
  const halves = [['front', art.front], ['back', backGrid(art)]];
  const built = halves.map(([label, rows]) => ({ label, ...halfParts(rows) }));
  const pairW = built[0].width + GAP + built[1].width, pairH = Math.max(built[0].height, built[1].height);
  const perRow = Math.max(1, Math.floor((PLATE - 10 + GAP) / (pairW + GAP)));
  const rowsN = Math.ceil(copies / perRow);
  const totalW = Math.min(copies, perRow) * (pairW + GAP) - GAP, totalH = rowsN * (pairH + GAP) - GAP;
  const x0 = (PLATE - totalW) / 2, y0 = (PLATE - totalH) / 2;
  const objects = [];
  for (let n = 0; n < copies; n++) {
    const col = n % perRow, row = Math.floor(n / perRow);
    let x = x0 + col * (pairW + GAP);
    const y = y0 + (rowsN - 1 - row) * (pairH + GAP);
    for (const h of built) {
      objects.push({ name: `${name} ${h.label}${copies > 1 ? ' ' + (n + 1) : ''}`, parts: h.parts, x, y });
      x += h.width + GAP;
    }
  }
  return { objects, fits: totalW <= PLATE - 4 && totalH <= PLATE - 4, totalW, totalH };
}

// ---------------------------------------------------------------- 3MF
const num = v => (Math.round(v * 10000) / 10000).toString();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function threeMFFiles(plate, title) {
  let id = 0;
  const res = [], items = [], cfg = [];
  for (const obj of plate.objects) {
    const partIds = [];
    for (const p of obj.parts) {
      const pid = ++id;
      partIds.push([pid, p]);
      const v = p.verts.map(([x, y, z]) => `<vertex x="${num(x)}" y="${num(y)}" z="${num(z)}"/>`).join('');
      const t = p.tris.map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join('');
      res.push(`<object id="${pid}" type="model"><mesh><vertices>${v}</vertices><triangles>${t}</triangles></mesh></object>`);
    }
    const oid = ++id;
    res.push(`<object id="${oid}" type="model"><components>${partIds.map(([pid]) => `<component objectid="${pid}"/>`).join('')}</components></object>`);
    items.push(`<item objectid="${oid}" transform="1 0 0 0 1 0 0 0 1 ${num(obj.x)} ${num(obj.y)} 0"/>`);
    cfg.push(`  <object id="${oid}">\n    <metadata key="name" value="${esc(obj.name)}"/>\n    <metadata key="extruder" value="1"/>\n` +
      partIds.map(([pid, p]) => `    <part id="${pid}" subtype="normal_part">\n      <metadata key="name" value="${p.layer.name}"/>\n      <metadata key="extruder" value="${p.extruder}"/>\n    </part>\n`).join('') +
      `  </object>`);
  }
  const model = `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n` +
    `<metadata name="Title">${esc(title)}</metadata>\n<metadata name="Designer">The World Book</metadata>\n` +
    `<resources>\n${res.join('\n')}\n</resources>\n<build>\n${items.join('\n')}\n</build>\n</model>\n`;
  const config = `<?xml version="1.0" encoding="UTF-8"?>\n<config>\n${cfg.join('\n')}\n</config>\n`;
  return [
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>\n' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>\n' },
    { name: '3D/3dmodel.model', data: model },
    { name: 'Metadata/model_settings.config', data: config },
  ];
}

export async function make3MF(art, name, copies = 1) {
  const plate = buildPlate(art, name, copies);
  return { bytes: await makeZip(threeMFFiles(plate, name)), plate };
}

// ---------------------------------------------------------------- STL
export function stl(parts, dx = 0, dy = 0) {
  const n = parts.reduce((s, p) => s + p.tris.length, 0);
  const buf = new DataView(new ArrayBuffer(84 + 50 * n));
  buf.setUint32(80, n, true);
  let o = 84;
  for (const p of parts) for (const t of p.tris) {
    const [a, b, c] = t.map(i => p.verts[i]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(...nn) || 1;
    nn.forEach((v, i) => buf.setFloat32(o + 4 * i, v / len, true)); o += 12;
    for (const q of [a, b, c]) { buf.setFloat32(o, q[0] + dx, true); buf.setFloat32(o + 4, q[1] + dy, true); buf.setFloat32(o + 8, q[2], true); o += 12; }
    o += 2;
  }
  return new Uint8Array(buf.buffer);
}

export async function makeSTLZip(art, slug, name) {
  const plate = buildPlate(art, name, 1);
  const files = [];
  for (const obj of plate.objects) for (const p of obj.parts) {
    const half = obj.name.endsWith('back') ? 'back' : 'front';
    files.push({ name: `${slug}-${half}-${p.extruder}-${p.layer.name}.stl`, data: stl([p], obj.x, obj.y) });
  }
  files.push({ name: 'README.txt', data: `${name}: one STL per colour per half, already positioned.\r\nImport each half's four files together as ONE object with parts (answer "yes" to "load as a single object with multiple parts").\r\nAssign filaments: 1 outline, 2 dark, 3 mid, 4 light. Print face up, glue the flat backs together.\r\n` });
  return makeZip(files);
}
