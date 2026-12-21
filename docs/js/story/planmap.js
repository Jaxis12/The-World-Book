// Draws a map from a list of rooms, the ways between them and the things in them (savedrules.js says what a plan is). The result is a picture that stays sharp however far you zoom.
const C = 24;      // pixels in one square
const e = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LOOK = {
  dungeon: { back: '#cfc3aa', floor: '#fbf5e6', wall: '#4b3b2c', way: '#fbf5e6', wide: 0.8 }, building: { back: '#dde0cf', floor: '#f8ecd2', wall: '#5a3d26', way: '#efe0bd', wide: 0.8 }, cave: { back: '#a99b86', floor: '#efe5d0', wall: '#40352a', way: '#efe5d0', wide: 1 },
  town: { back: '#dfe5c8', floor: '#f3e3c2', wall: '#6d4a2e', way: '#e8d6ae', wide: 0.7 }, wild: { back: '#e4e8cd', floor: '#f0e7c6', wall: '#77613f', way: '#d9c08f', wide: 0.3 },
};
export const planSize = p => ({ pw: Math.round(p.w * C), ph: Math.round(p.h * C) });
/** The smallest area at a place, given as fractions of the map. */
export const areaAt = (p, fx, fy) => { const x = fx * p.w, y = fy * p.h; return p.areas.filter(a => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h).sort((a, b) => a.w * a.h - b.w * b.h)[0] || null; };

// Rough edges that come out the same every time.
const rough = seed => { let s = 7; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
function blob(x, y, w, h, seed) {
  const r = rough(seed), n = Math.max(10, Math.min(26, Math.round((w + h) / C) * 2)), pts = [], sq = v => Math.sign(v) * Math.abs(v) ** 0.62;
  for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, k = 0.9 + r() * 0.12; pts.push([x + w / 2 + (w / 2) * sq(Math.cos(a)) * k, y + h / 2 + (h / 2) * sq(Math.sin(a)) * k]); }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], f = p => p.map(v => v.toFixed(1)).join(' '); let d = `M${f(mid(pts[n - 1], pts[0]))}`; pts.forEach((p, i) => { d += `Q${f(p)} ${f(mid(p, pts[(i + 1) % n]))}`; }); return `${d}Z`;
}
/** The way between two areas: straight where they face each other, otherwise round one corner. Ends at their edges. */
function way(a, b, others, straight) {
  const A = { x0: a.x, x1: a.x + a.w, y0: a.y, y1: a.y + a.h }, B = { x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h }, cx = q => (q.x0 + q.x1) / 2, cy = q => (q.y0 + q.y1) / 2;
  const x0 = Math.max(A.x0, B.x0), x1 = Math.min(A.x1, B.x1), y0 = Math.max(A.y0, B.y0), y1 = Math.min(A.y1, B.y1), edge = (q, p) => { const dx = p[0] - cx(q), dy = p[1] - cy(q), k = Math.min(dx ? (q.x1 - q.x0) / 2 / Math.abs(dx) : 9, dy ? (q.y1 - q.y0) / 2 / Math.abs(dy) : 9, 1); return [cx(q) + dx * k, cy(q) + dy * k]; };
  if (straight) return [edge(A, [cx(B), cy(B)]), edge(B, [cx(A), cy(A)])];
  if (x1 - x0 >= 0.8) { const x = (x0 + x1) / 2; return cy(A) < cy(B) ? [[x, A.y1], [x, B.y0]] : [[x, A.y0], [x, B.y1]]; }
  if (y1 - y0 >= 0.8) { const y = (y0 + y1) / 2; return cx(A) < cx(B) ? [[A.x1, y], [B.x0, y]] : [[A.x0, y], [B.x1, y]]; }
  const corner = [[cx(B), cy(A)], [cx(A), cy(B)]], bad = c => { let n = 0; for (const o of others) for (const [p, q] of [[[cx(A), cy(A)], c], [c, [cx(B), cy(B)]]]) if (Math.min(p[0], q[0]) < o.x + o.w && Math.max(p[0], q[0]) > o.x && Math.min(p[1], q[1]) < o.y + o.h && Math.max(p[1], q[1]) > o.y) n++; return n; }, c = bad(corner[0]) <= bad(corner[1]) ? corner[0] : corner[1];
  return [edge(A, c), c, edge(B, c)];
}
const THING = {
  water: (x, y, w, h, s) => `<path d="${blob(x, y, w, h, s)}" fill="#a9cfe0" stroke="#5f93ab"/>`, lava: (x, y, w, h, s) => `<path d="${blob(x, y, w, h, s)}" fill="#f0954e" stroke="#b1461f"/>`, pit: (x, y, w, h) => `<rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" rx="3" fill="#3a2f28"/>`,
  trees: (x, y, w, h, s) => { const r = rough(s), n = Math.min(80, Math.max(1, Math.round((w * h) / C / C / 1.4))); let o = ''; for (let i = 0; i < n; i++) o += `<circle cx="${(x + 6 + r() * Math.max(1, w - 12)).toFixed(1)}" cy="${(y + 6 + r() * Math.max(1, h - 12)).toFixed(1)}" r="${(6 + r() * 5).toFixed(1)}" fill="#8fb070" stroke="#5a7a44"/>`; return o; },
  rocks: (x, y, w, h, s) => { const r = rough(s), n = Math.min(40, Math.max(2, Math.round((w * h) / C / C / 2))); let o = ''; for (let i = 0; i < n; i++) { const a = x + 4 + r() * Math.max(1, w - 14), b = y + 6 + r() * Math.max(1, h - 14); o += `<path d="M${a} ${b + 7}l4-8 6-1 4 7-3 4h-9z" fill="#b3aa9b" stroke="#776d60"/>`; } return o; },
  rubble: (x, y, w, h, s) => { const r = rough(s), n = Math.min(90, Math.max(4, Math.round((w * h) / C / C) * 3)); let o = ''; for (let i = 0; i < n; i++) o += `<rect x="${(x + r() * (w - 5)).toFixed(1)}" y="${(y + r() * (h - 5)).toFixed(1)}" width="${(3 + r() * 4).toFixed(1)}" height="${(3 + r() * 3).toFixed(1)}" fill="#a3988a"/>`; return o; },
  pillar: (x, y, w, h) => `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${Math.min(w, h) * 0.36}" fill="#8d8071" stroke="#4b3b2c" stroke-width="2"/>`, table: (x, y, w, h) => `<rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" rx="3" fill="#b98a57" stroke="#6b4726"/>`,
  bed: (x, y, w, h) => `<rect x="${x + 3}" y="${y + 2}" width="${w - 6}" height="${h - 4}" rx="2" fill="#d9c5ae" stroke="#6b4726"/><rect x="${x + 5}" y="${y + 4}" width="${w - 10}" height="6" fill="#fff"/>`, altar: (x, y, w, h) => `<rect x="${x + 2}" y="${y + 4}" width="${w - 4}" height="${h - 8}" fill="#c9bda9" stroke="#4b3b2c" stroke-width="2"/><path d="M${x + w / 2} ${y + 7}v${h - 14}M${x + w / 2 - 4} ${y + h / 2}h8" stroke="#7b2d1e" stroke-width="2"/>`,
  statue: (x, y, w, h) => `<path d="M${x + w / 2} ${y + 2}l${w * 0.12} ${h * 0.28} ${w * 0.3} 0-${w * 0.24} ${h * 0.2} ${w * 0.1} ${h * 0.32}-${w * 0.28}-${h * 0.2}-${w * 0.28} ${h * 0.2} ${w * 0.1}-${h * 0.32}-${w * 0.24}-${h * 0.2} ${w * 0.3} 0z" fill="#998d7d" stroke="#4b3b2c"/>`, chest: (x, y, w, h) => `<rect x="${x + 4}" y="${y + 6}" width="${w - 8}" height="${h - 11}" rx="2" fill="#d49a3d" stroke="#6b4312" stroke-width="1.500"/><path d="M${x + 4} ${y + h / 2}h${w - 8}" stroke="#6b4312"/>`,
  fire: (x, y, w, h) => `<path d="M${x + w / 2} ${y + 3}c5 6 7 8 7 12a7 7 0 0 1-14 0c0-4 4-6 7-12z" fill="#ef7f32" stroke="#a53a12"/>`, trap: (x, y, w, h) => `<path d="M${x + 5} ${y + 5}L${x + w - 5} ${y + h - 5}M${x + w - 5} ${y + 5}L${x + 5} ${y + h - 5}" stroke="#c0271a" stroke-width="3"/>`,
  stairs: (x, y, w, h) => { let o = `<rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" fill="#e6dac1" stroke="#4b3b2c"/>`; const up = h >= w, n = Math.max(3, Math.round((up ? h : w) / 6)); for (let i = 1; i < n; i++) { const p = 2 + ((up ? h : w) - 4) * (i / n); o += up ? `<path d="M${x + 2} ${y + p}h${w - 4}" stroke="#4b3b2c"/>` : `<path d="M${x + p} ${y + 2}v${h - 4}" stroke="#4b3b2c"/>`; } return o; },
  wall: (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#4b3b2c"/>`, boat: (x, y, w, h) => `<path d="M${x + 2} ${y + h / 2}q${w / 2 - 2}-${h * 0.7} ${w - 4} 0q-${w / 2 - 2} ${h * 0.7}-${w - 4} 0z" fill="#b98a57" stroke="#6b4726" stroke-width="1.500"/>`,
  web: (x, y, w, h) => { const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2 - 1; let o = ''; for (let i = 0; i < 8; i++) o += `M${cx} ${cy}l${(r * Math.cos((i * Math.PI) / 4)).toFixed(1)} ${(r * Math.sin((i * Math.PI) / 4)).toFixed(1)}`; return `<path d="${o}" stroke="#8a8a8a" fill="none"/><circle cx="${cx}" cy="${cy}" r="${r * 0.45}" fill="none" stroke="#8a8a8a"/><circle cx="${cx}" cy="${cy}" r="${r * 0.8}" fill="none" stroke="#8a8a8a"/>`; },
};
const GROUND = new Set(['water', 'lava', 'pit', 'trees', 'rocks', 'rubble', 'web']);

export function planSvg(p) {
  const L = LOOK[p.look] || LOOK.dungeon, W = p.w * C, H = p.h * C, over = p.look === 'wild' || p.look === 'town', by = new Map(p.areas.map(a => [a.n, a])), thing = t => (THING[t.kind] ? THING[t.kind](t.x * C, t.y * C, t.w * C, t.h * C, `${t.kind}${t.x},${t.y}`) : ''), inRoom = t => p.areas.some(a => a.shape !== 'point' && t.x >= a.x - 0.1 && t.y >= a.y - 0.1 && t.x + t.w <= a.x + a.w + 0.1 && t.y + t.h <= a.y + a.h + 0.1);
  const line = pts => pts.map((q, i) => `${i ? 'L' : 'M'}${(q[0] * C).toFixed(1)} ${(q[1] * C).toFixed(1)}`).join(''), roads = p.paths.map(x => { const a = by.get(x.a), b = by.get(x.b); return a && b && a !== b ? { ...x, pts: way(a, b, p.areas.filter(o => o !== a && o !== b && o.shape !== 'point'), over || p.look === 'cave') } : null; }).filter(Boolean);
  const shape = a => { const x = a.x * C, y = a.y * C, w = a.w * C, h = a.h * C; return a.shape === 'cave' ? `<path d="${blob(x, y, w, h, a.n + a.name)}"/>` : a.shape === 'round' ? `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`; };
  const rooms = p.areas.filter(a => a.shape !== 'point'), dash = { trail: '3 7', secret: '5 6' }, out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Georgia, serif"><defs><pattern id="g" width="${C}" height="${C}" patternUnits="userSpaceOnUse"><path d="M${C} 0H0V${C}" fill="none" stroke="#7a6a50" stroke-opacity=".22"/></pattern></defs><rect width="${W}" height="${H}" fill="${L.back}"/>`);
  if (over) { const r = rough(W + H); for (let i = 0; i < (W * H) / 9000; i++) out.push(`<path d="M${(r() * W).toFixed(0)} ${(r() * H).toFixed(0)}q4-5 8 0" fill="none" stroke="#6f8452" stroke-opacity=".28"/>`); }
  out.push(...p.things.filter(t => GROUND.has(t.kind) && !inRoom(t)).map(thing));
  for (const x of roads) if (x.kind === 'river') out.push(`<path d="${line(x.pts)}" fill="none" stroke="#5f93ab" stroke-width="13" stroke-linecap="round"/><path d="${line(x.pts)}" fill="none" stroke="#a9cfe0" stroke-width="10" stroke-linecap="round"/>`);
  if (over) for (const x of roads) { if (x.kind === 'river') continue; out.push(dash[x.kind] ? `<path d="${line(x.pts)}" fill="none" stroke="${x.kind === 'secret' ? '#7b2d1e' : '#8a6d45'}" stroke-width="3" stroke-dasharray="${dash[x.kind]}" stroke-linecap="round"/>` : `<path d="${line(x.pts)}" fill="none" stroke="#a98a5c" stroke-width="8" stroke-linecap="round"/><path d="${line(x.pts)}" fill="none" stroke="${L.way}" stroke-width="5" stroke-linecap="round"/>`); }
  else {
    const open = roads.filter(x => !['river', 'secret'].includes(x.kind)), hid = roads.filter(x => x.kind === 'secret');
    out.push(...hid.map(x => `<path d="${line(x.pts)}" fill="none" stroke="#7b2d1e" stroke-width="${C * 0.5}" stroke-opacity=".28"/><path d="${line(x.pts)}" fill="none" stroke="#7b2d1e" stroke-width="2" stroke-dasharray="5 5"/>`));
    out.push(...open.map(x => `<path d="${line(x.pts)}" fill="none" stroke="${L.wall}" stroke-width="${C * L.wide + 5}" stroke-linejoin="round"/>`), ...open.map(x => `<path d="${line(x.pts)}" fill="none" stroke="${x.kind === 'bridge' ? '#c79a62' : L.way}" stroke-width="${C * L.wide}" stroke-linejoin="round" stroke-linecap="square"/>`));
  }
  out.push(`<g fill="${L.floor}" stroke="${L.wall}" stroke-width="${over ? 2.5 : 4}" stroke-linejoin="round">${rooms.map(shape).join('')}</g>`, p.look === 'wild' ? '' : `<g fill="url(#g)">${rooms.map(shape).join('')}</g>`);
  // where a way meets a room: an opening, a door, a lock or a hidden door
  if (!over) for (const x of roads) if (x.kind !== 'river') for (const [q, o] of x.pts.length === 2 && Math.hypot(x.pts[0][0] - x.pts[1][0], x.pts[0][1] - x.pts[1][1]) < 1.6 ? [[x.pts[0].map((v, i) => (v + x.pts[1][i]) / 2), x.pts[1]]] : [[x.pts[0], x.pts[1]], [x.pts.at(-1), x.pts.at(-2)]]) {
    const a = by.get(x.a), b = by.get(x.b), near = Math.min(...[a, b].flatMap(r => [Math.abs(q[0] - r.x), Math.abs(q[0] - r.x - r.w)])) < Math.min(...[a, b].flatMap(r => [Math.abs(q[1] - r.y), Math.abs(q[1] - r.y - r.h)])), turn = near ? 90 : 0, at = `translate(${(q[0] * C).toFixed(1)} ${(q[1] * C).toFixed(1)}) rotate(${turn})`, w = C * L.wide;
    if (x.kind === 'secret') out.push(`<g transform="translate(${(q[0] * C).toFixed(1)} ${(q[1] * C).toFixed(1)})"><circle r="8" fill="#fff" stroke="#7b2d1e" stroke-width="1.500"/><text y="4" text-anchor="middle" font-size="12" font-weight="700" fill="#7b2d1e">S</text></g>`);
    else { out.push(`<rect transform="${at}" x="${-w / 2}" y="-4" width="${w}" height="8" fill="${L.way}"/>`); if (x.kind === 'door' || x.kind === 'locked') out.push(`<rect transform="${at}" x="${-w / 2}" y="-3" width="${w}" height="6" fill="${x.kind === 'locked' ? '#c0271a' : '#b98a57'}" stroke="#4b2f17"/>`); if (x.kind === 'stairs') out.push(`<g transform="${at}" stroke="#4b3b2c" stroke-width="1.500">${[-6, -2, 2, 6].map(v => `<path d="M${-w / 2} ${v}h${w}"/>`).join('')}</g>`); }
  }
  out.push(...p.things.filter(t => !GROUND.has(t.kind) || inRoom(t)).map(thing));
  // numbers and names: bigger on a bigger map, as far as the room has space for it
  const f = Math.min(1.8, Math.max(1, W / 560));
  const wrap = (t, n) => { const o = ['']; for (const w of t.split(/\s+/)) { const l = o.at(-1); if (l && (l + ' ' + w).length > n) o.push(w); else o[o.length - 1] = l ? `${l} ${w}` : w; } return o; };
  const words = (t, x, y, size, link, n) => wrap(t, n).map((l, i) => `<text x="${x.toFixed(1)}" y="${(y + i * size * 1.12).toFixed(1)}" text-anchor="middle" font-size="${size}" fill="${link ? '#7b2d1e' : '#3b2d20'}" ${link ? 'text-decoration="underline"' : ''} stroke="#fffaf0" stroke-width="3.500" stroke-linejoin="round" paint-order="stroke">${e(l)}</text>`).join('');
  for (const a of p.areas) {
    const x = (a.x + a.w / 2) * C, y = (a.y + a.h / 2) * C;
    const half = Math.max(...wrap(a.name || '', 16).map(l => l.length)) * 13 * f * 0.27 + 4;
    if (a.shape === 'point') { out.push(`<circle cx="${x}" cy="${y}" r="7" fill="#7b2d1e" stroke="#fffaf0" stroke-width="2"/>`, a.name ? words(a.name, Math.min(W - half, Math.max(half, x)), y + 8 + 13 * f > H - 4 ? y - 13 : y + 8 + 13 * f, 13 * f, a.to, 16) : words(a.n, x, y + 8 + 13 * f, 13 * f, false, 9)); continue; }
    const least = over ? 13 : 11.5; let size = 13 * f + 1, k, chars, rows, lines, tall, fits;
    do { size = Math.max(least, size - 1); k = Math.min(f, size / least); chars = Math.max(5, Math.floor((a.w * C - 6) / (size * 0.52))); rows = a.name ? wrap(a.name, chars) : []; lines = rows.length; tall = 20 * k + lines * size * 1.12; fits = tall < a.h * C - 4 && rows.every(l => l.length <= chars); } while (!fits && size > least);
    const top = fits ? y - tall / 2 + 10 * k : y - (a.h * C > 40 && lines ? 8 : 0);
    out.push(`<circle cx="${x}" cy="${top}" r="${(a.n.length > 2 ? 12 : 9.5) * k}" fill="#3b2d20"/><text x="${x}" y="${top + 4 * k}" text-anchor="middle" font-size="${11.5 * k}" font-weight="700" fill="#fffaf0">${e(a.n)}</text>`, a.name ? words(a.name, x, top + 10 * k + size * 0.95, size, a.to, chars) : '');
  }
  if (p.scale) out.push(`<g transform="translate(10 ${H - 12})"><rect x="-5" y="-17" width="${C + 16 + p.scale.length * 6.6}" height="24" rx="4" fill="#fffaf0" fill-opacity=".85"/><path d="M0 0h${C}M0-5v10M${C}-5v10" stroke="#3b2d20" stroke-width="2"/><text x="${C + 6}" y="4" font-size="12" fill="#3b2d20">${e(p.scale)}</text></g>`);
  return `${out.join('')}</svg>`;
}
const urls = new Map();
/** The picture's address. The same plan is only drawn once. */
export function planUrl(p) { const k = JSON.stringify(p); if (!urls.has(k)) { if (urls.size > 200) { for (const [o, u] of [...urls].slice(0, 50)) { URL.revokeObjectURL(u); urls.delete(o); } } urls.set(k, URL.createObjectURL(new Blob([planSvg(p)], { type: 'image/svg+xml' }))); } return urls.get(k); }
