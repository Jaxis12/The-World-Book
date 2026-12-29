// The city street by street, for whoever looks at the campaign map on a computer: a canvas under the pins (city.js), drawn live from numbers, so it's sharp at every size.
// It comes in the pack cyberpunkred-city (CPR.city): the coast, the streets with their names, the borders and the numbered places are the book's; the buildings along the streets are ours.
//   const s = streets(canvas, CPR.city);  s.draw({ k, x, y }, w, h, { day, dim, pinned })  the same camera as the map: a point is drawn at k * point + (x, y)
//   s.at(x, y) -> the id of the place marker under the mouse   s.zoneAt(x, y) -> the district at a point of the map   s.box -> the outer edge of what's drawn
// Houses lean away from the middle of the window, as seen from a flying car. Colours: NIGHT and DAY.
const NIGHT = { sea: '#071a33', shore: ['#0b2747', '#0e3560', '#2f86b8'], land: '#150a10', ring: '#3b1420', dots: '#ff4a3d', road: { main: ['#0a2a52', '#1f8fe0'], wide: ['#0a2342', '#1b6fb0'], side: ['#0a1c34', '#174f80'] }, name: '#d8f3ff', roof: [[58, 14, 20], [190, 44, 44]], sheds: [[44, 20, 22], [112, 46, 34]], ruin: [[34, 18, 22], [70, 34, 34]], wall: .5, side: .28, edge: 'rgba(255,92,76,.55)', lit: ['#ffd98a', '#7ff0ff', '#ff9b7a', '#ffe9c4'], neon: ['#ff2e63', '#25e6ff', '#fcee0a', '#c06bff'], mark: '#fcee0a', markInk: '#140a0c', text: '#ffffff', halo: 'rgba(12,4,8,.88)', glow: ['#ff8a2b66', '#d8391f4d', '#7a1a1c33', '#150a1000'], walk: '#2a141b', cars: ['#fff3c4', '#ff4a3d'] };
const DAY = { sea: '#bfe0ec', shore: ['#a9d3e4', '#8fc4da', '#2b7f9e'], land: '#efe9e6', ring: '#cfa9a4', dots: '#d2231a', road: { main: ['#ffffff', '#4aa3c7'], wide: ['#ffffff', '#86c0d8'], side: ['#ffffff', '#b3d6e4'] }, name: '#0b2f42', roof: [[255, 255, 255], [255, 236, 232]], sheds: [[240, 230, 224], [250, 240, 232]], ruin: [[214, 203, 199], [228, 216, 211]], wall: .86, side: .72, edge: 'rgba(200,34,26,.6)', lit: ['#7fb5c8', '#9cc9d8', '#c98f88', '#8fb0ba'], neon: ['#d2231a', '#0c7c92', '#b88a00', '#7a3fb0'], mark: '#c2170f', markInk: '#ffffff', text: '#2a0b08', halo: 'rgba(255,255,255,.92)', glow: ['#ff8a2b88', '#ffb07066', '#ffd9c044', '#efe9e600'], walk: '#dcd2ce', cars: ['#2b3a44', '#d2231a'] };
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), CELL = 48, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** [n, x, y, x, y..., n, ...] -> one path */
function lines(s, u, shut) { const a = new Int16Array(bytes(s).buffer), p = new Path2D(); for (let i = 0; i < a.length;) { const n = a[i++]; for (let j = 0; j < n; j++, i += 2) p[j ? 'lineTo' : 'moveTo'](a[i] / u, a[i + 1] / u); if (shut) p.closePath(); } return p; }
/** The letters of the street names, put into tiles so only those in the window are drawn. */
function letters(s, u, f) {
  const b = bytes(s), v = new DataView(b.buffer), tiles = new Map(); let i = 0;
  while (i < b.length) { const loops = b[i]; i += 2; let t = null; for (let l = 0; l < loops; l++) { const x0 = v.getInt16(i, true) / u, y0 = v.getInt16(i + 2, true) / u, n = v.getUint16(i + 4, true); i += 6; if (!t) { const key = `${Math.floor(x0 / CELL)},${Math.floor(y0 / CELL)}`; t = tiles.get(key); if (!t) tiles.set(key, t = new Path2D()); } let x = x0, y = y0; t.moveTo(x, y); for (let j = 0; j < n; j++, i += 2) t.lineTo(x += v.getInt8(i) / f, y += v.getInt8(i + 1) / f); t.closePath(); } }
  return tiles;
}
const mix = ([a, b], t, by = 1) => `rgb(${a.map((v, i) => Math.round((v + (b[i] - v) * t) * by)).join()})`;

export function streets(canvas, city) {
  const c = canvas.getContext('2d', { alpha: false }), u = city.u, coast = lines(city.coast, u, true), rings = lines(city.rings, u, true), roads = city.roads.map(([w, s, k]) => ({ w, k, p: lines(s, u) })).reverse(), names = letters(city.names, u, city.f), dots = new Int16Array(bytes(city.dots).buffer);
  const raw = new Int16Array(bytes(city.homes).buffer), N = raw.length / 7, H = new Float32Array(N * 12), grid = new Map(), DOTS = new Path2D(); let marks = [];
  for (let i = 0; i < dots.length; i += 2) { DOTS.moveTo(dots[i] / u + .55, dots[i + 1] / u); DOTS.arc(dots[i] / u, dots[i + 1] / u, .55, 0, 7); }
  for (let i = 0; i < N; i++) {      // x, y, height, kind, then the four corners
    const o = i * 7, x = raw[o] / u, y = raw[o + 1] / u, w = raw[o + 2] / u, d = raw[o + 3] / u, a = raw[o + 4] / 1e4, C = Math.cos(a), S = Math.sin(a), j = i * 12; H[j] = x; H[j + 1] = y; H[j + 2] = raw[o + 5] / u; H[j + 3] = raw[o + 6];
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([p, q], n) => { H[j + 4 + n * 2] = x + p * w * C - q * d * S; H[j + 5 + n * 2] = y + p * w * S + q * d * C; }); const key = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(i);
  }
  const zone = city.zones.map(([id, x, y, s]) => ({ id, x, y, p: lines(s, u, true) })), hot = zone.find(z => z.id === 'hot-zone');
  const places = city.places.map(([id, n, x, y]) => ({ id, n, x, y })), shade = i => (Math.imul(i + 1, 2654435761) >>> 0) / 4294967296;
  const tone = (P, i) => { const k = H[i * 12 + 3], h = H[i * 12 + 2]; return [k === 2 || k === 4 ? P.sheds : k === 3 ? P.ruin : P.roof, clamp(h / 34, 0, .8) + shade(i) * .2]; };

  function houses(P, k, x0, y0, x1, y1, detail) {
    const list = []; for (let gx = Math.floor((x0 - 20) / CELL); gx <= Math.floor((x1 + 20) / CELL); gx++) for (let gy = Math.floor((y0 - 20) / CELL); gy <= Math.floor((y1 + 20) / CELL); gy++) { const g = grid.get(`${gx},${gy}`); if (g) for (const i of g) list.push(i); }
    if (k < 3.6) {      // far away: roofs in a few colours, all at once
      const box = new Map(); for (const i of list) { const [t, v] = tone(P, i), key = `${P.roof === t ? 0 : P.sheds === t ? 1 : 2}${v * 5 | 0}`; let q = box.get(key); if (!q) box.set(key, q = { f: mix(t, (v * 5 | 0) / 5), p: new Path2D() }); const j = i * 12 + 4; q.p.moveTo(H[j], H[j + 1]); q.p.lineTo(H[j + 2], H[j + 3]); q.p.lineTo(H[j + 4], H[j + 5]); q.p.lineTo(H[j + 6], H[j + 7]); q.p.closePath(); }
      for (const q of box.values()) { c.fillStyle = q.f; c.fill(q.p); } return;
    }
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, up = Math.max((x1 - x0) * 1.05, 130), ease = clamp((k - 3.6) / 2, 0, 1), far = i => (H[i * 12] - mx) ** 2 + (H[i * 12 + 1] - my) ** 2; list.sort((a, b) => far(b) - far(a)); const R = new Float32Array(8);
    for (const i of list) {
      const j = i * 12, h = H[j + 2] * ease, lean = 1 / (1 - Math.min(.62, h / up)), kind = H[j + 3], [t, v] = tone(P, i), r = shade(i * 7 + 3);
      for (let n = 0; n < 8; n += 2) { R[n] = mx + (H[j + 4 + n] - mx) * lean; R[n + 1] = my + (H[j + 5 + n] - my) * lean - h * .12; }
      for (let n = 0; n < 4; n++) {
        const a = n * 2, b = (n * 2 + 2) % 8, ax = H[j + 4 + a], ay = H[j + 5 + a], bx = H[j + 4 + b], by = H[j + 5 + b], nx = by - ay, ny = ax - bx; if (nx * (ax - mx) + ny * (ay - my - h * .6) > 0) continue;      // its back
        c.fillStyle = mix(t, v, Math.abs(nx) > Math.abs(ny) ? P.side : P.wall); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.lineTo(R[b], R[b + 1]); c.lineTo(R[a], R[a + 1]); c.closePath(); c.fill();
        if (!detail || kind === 3) continue; const tall = Math.hypot(R[a] - ax, R[a + 1] - ay) * k; if (tall < 9) continue; const floors = Math.min(24, Math.max(1, H[j + 2] / 1.35 | 0), tall / 4 | 0), wide = Math.hypot(bx - ax, by - ay);
        c.strokeStyle = P.lit[(r * 97 + n) % 4 | 0]; c.lineWidth = clamp(tall / floors * .3 / k, .06, .34); c.setLineDash([.34, .3 + r * .5, .34, .3, .34, .9 + r]); c.beginPath();
        for (let f = 1; f <= floors; f++) { const s = (f - .45) / floors, e = .07; const px = ax + (R[a] - ax) * s, py = ay + (R[a + 1] - ay) * s, qx = bx + (R[b] - bx) * s, qy = by + (R[b + 1] - by) * s; c.moveTo(px + (qx - px) * (e + ((f * 37 + i) % 7) / 40), py + (qy - py) * (e + ((f * 37 + i) % 7) / 40)); c.lineTo(qx + (px - qx) * e, qy + (py - qy) * e); } c.stroke(); c.setLineDash([]);
      }
      c.beginPath(); c.moveTo(R[0], R[1]); c.lineTo(R[2], R[3]); c.lineTo(R[4], R[5]); c.lineTo(R[6], R[7]); c.closePath(); c.fillStyle = mix(t, v); c.fill(); const neon = kind === 0 && h > 9 && r > .72; c.strokeStyle = neon ? P.neon[r * 1000 % 4 | 0] : P.edge; c.lineWidth = (neon ? 1.8 : .8) / k; c.stroke();
      if (!detail) continue; const at = (a, b) => [R[0] + (R[2] - R[0]) * a + (R[6] - R[0]) * b, R[1] + (R[3] - R[1]) * a + (R[7] - R[1]) * b], quad = (a, b, a2, b2) => { c.beginPath(); c.moveTo(...at(a, b)); c.lineTo(...at(a2, b)); c.lineTo(...at(a2, b2)); c.lineTo(...at(a, b2)); c.closePath(); };      // what stands on the roof
      if (kind === 1) { c.beginPath(); c.moveTo(...at(0, .5)); c.lineTo(...at(1, .5)); c.stroke(); } else if (kind === 2) { c.beginPath(); for (const s of [.2, .4, .6, .8]) { c.moveTo(...at(s, 0)); c.lineTo(...at(s, 1)); } c.stroke(); } else if (kind === 4) { quad(.08, .1, .92, .9); c.stroke(); } else if (kind === 3) { c.beginPath(); c.moveTo(...at(.1, .2)); c.lineTo(...at(.5, .6)); c.lineTo(...at(.35, .95)); c.moveTo(...at(.5, .6)); c.lineTo(...at(.95, .4)); c.stroke(); }
      else { quad(.1, .12, .9, .88); c.lineWidth = .5 / k; c.stroke(); c.fillStyle = mix(t, v, P.wall); quad(.16 + r * .2, .2, .4 + r * .2, .45); c.fill(); if (r > .5) { quad(.6, .58, .82, .78); c.fill(); } if (h > 14 && r < .3) { const [x, y] = at(.62, .5); c.strokeStyle = P.neon[1]; c.lineWidth = 1.4 / k; c.beginPath(); c.arc(x, y, Math.hypot(R[2] - R[0], R[3] - R[1]) * .17, 0, 7); c.stroke(); } }
    }
  }
  /** The numbered places: the marker always, the name when there's room. */
  function signs(P, cam, w, h, pinned) {
    marks = []; if (cam.k < 3) return; const boxes = [], big = cam.k > 7, r = big ? 11 : 8, clear = b => boxes.every(o => b[0] > o[2] || b[2] < o[0] || b[1] > o[3] || b[3] < o[1]); c.textAlign = 'center'; c.textBaseline = 'middle'; const l = [];
    for (const p of places) { if (pinned?.has(p.id)) continue; const x = p.x * cam.k + cam.x, y = p.y * cam.k + cam.y; if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue; const b = [x - r - 5, y - r, x + r + 5, y + r]; if (!clear(b)) continue; boxes.push(b); marks.push({ ...p, b }); l.push([p, x, y]); }
    for (const [p, x, y] of l) { c.font = `700 ${big ? 13 : 10}px Rajdhani, sans-serif`; const s = String(p.n), hw = Math.max(r, c.measureText(s).width / 2 + 5); c.fillStyle = P.mark; c.beginPath(); c.moveTo(x - hw, y - r * .8); c.lineTo(x + hw - 4, y - r * .8); c.lineTo(x + hw, y - r * .8 + 4); c.lineTo(x + hw, y + r * .8); c.lineTo(x - hw, y + r * .8); c.closePath(); c.fill(); c.fillStyle = P.markInk; c.fillText(s, x, y + 1); }
    if (cam.k > 5.5) for (const [p, x, y] of l) { if (!p.name) continue; c.font = '600 15px Rajdhani, sans-serif'; const half = c.measureText(p.name).width / 2, b = [x - half - 3, y + r + 1, x + half + 3, y + r + 19]; if (!clear(b)) continue; boxes.push(b); marks.push({ ...p, b }); c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = P.halo; c.strokeText(p.name, x, y + r + 10); c.fillStyle = P.text; c.fillText(p.name, x, y + r + 10); }
  }
  return {
    box: city.box, zones: zone, named(f) { for (const p of places) p.name = f(p.id); },
    /** Which district a point of the map is in. */
    zoneAt(x, y) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const z = zone.find(q => c.isPointInPath(q.p, x, y)); c.restore(); return z?.id || ''; },
    at(x, y) { return marks.find(m => x >= m.b[0] && x <= m.b[2] && y >= m.b[1] && y <= m.b[3])?.id || ''; },
    draw(cam, w, h, { day = false, dim = null, pinned = null, moving = false } = {}) {
      const P = day ? DAY : NIGHT, dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(w * dpr), T = Math.round(h * dpr); if (canvas.width !== W || canvas.height !== T) { canvas.width = W; canvas.height = T; }
      const k = cam.k, x0 = -cam.x / k, y0 = -cam.y / k, x1 = x0 + w / k, y1 = y0 + h / k, world = () => c.setTransform(k * dpr, 0, 0, k * dpr, cam.x * dpr, cam.y * dpr); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = P.land; c.fillRect(0, 0, W, T); world(); c.lineJoin = c.lineCap = 'round';
      c.fillStyle = P.sea; c.fill(coast, 'evenodd'); c.save(); c.clip(coast, 'evenodd'); [[9, 0], [4.5, 1], [1.2, 2]].forEach(([q, i]) => { c.strokeStyle = P.shore[i]; c.lineWidth = q; c.stroke(coast); }); c.restore(); c.fillStyle = P.ring; c.fill(rings, 'evenodd');
      if (hot) { const g = c.createRadialGradient(hot.x, hot.y, 4, hot.x, hot.y, 78); P.glow.forEach((q, i) => g.addColorStop(i / (P.glow.length - 1), q)); c.fillStyle = g; c.fill(hot.p); c.fillStyle = P.ring; c.fill(rings, 'evenodd'); }
      if (k > 5) for (const r of roads) { c.strokeStyle = P.walk; c.lineWidth = r.w * 1.16 + 1.3; c.stroke(r.p); }      // the sidewalks
      for (const e of [0, 1]) for (const r of roads) { c.strokeStyle = P.road[r.k][e]; c.lineWidth = Math.max(r.w * (e ? .82 : 1.16), (r.k === 'main' ? 1.8 : .7) / k); c.stroke(r.p); }
      if (k > 5) {      // traffic: lamps on both sides of the middle, then the street's own colour over the middle
        c.lineCap = 'butt'; for (const r of roads) { if (r.w < 2.5) continue; for (const [i, q] of P.cars.entries()) { c.setLineDash(i ? [.5, 5.3, .5, 13.1, .5, 8.7] : [.6, 9.2, .6, 4.1, .6, 15.7]); c.lineDashOffset = i * 3.1; c.strokeStyle = q; c.lineWidth = r.w * (i ? .3 : .62); c.stroke(r.p); if (!i) { c.setLineDash([]); c.strokeStyle = P.road[r.k][1]; c.lineWidth = r.w * .4; c.stroke(r.p); } } c.setLineDash([]); c.strokeStyle = P.road[r.k][1]; c.lineWidth = r.w * .1; c.stroke(r.p); }
        c.setLineDash([]); c.lineCap = 'round';
      }
      if (k > 1.5) { c.fillStyle = P.dots; c.globalAlpha = .75; c.fill(DOTS); c.globalAlpha = 1; }
      houses(P, k, x0, y0, x1, y1, k > 6 && !moving); if (k > 4.2) { c.fillStyle = P.name; for (let gx = Math.floor(x0 / CELL) - 1; gx <= x1 / CELL; gx++) for (let gy = Math.floor(y0 / CELL) - 1; gy <= y1 / CELL; gy++) { const t = names.get(`${gx},${gy}`); if (t) c.fill(t, 'evenodd'); } } if (dim) { const z = this.zones.filter(q => dim.has(q.id)); if (z.length) { c.lineWidth = 2.5 / k; c.strokeStyle = P.neon[1]; for (const q of z) c.stroke(q.p); } }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); signs(P, cam, w, h, pinned);
    },
  };
}
