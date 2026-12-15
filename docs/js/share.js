// Character codes: the whole character squeezed into text, so it opens anywhere with no server.
// A code is a snapshot: after a change the character has a new code.
const HEAD = 'WB1-', LIMIT = 200000;
const ABIL = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
const FIELDS = ['id', 'name', 'level', 'cls', 'subclass', 'background', 'species', 'lineage', 'size'];

const toText = b => btoa(Array.from(b, x => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const toBytes = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pipe(bytes, through) {
  const reader = new Blob([bytes]).stream().pipeThrough(through).getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length; if (n > LIMIT) throw new Error('too big');
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

/** choices: from Rules.resolve(), so picks that no longer count are left out. short: leave out the long texts. */
export async function encode(ch, choices, { short = false } = {}) {
  const filled = o => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => v && !(short && String(v).length > 60)));
  const s = ch.scores, g = ch.gear;
  const data = [FIELDS.map(k => ch[k]), [s.method, ABIL.map(a => s.base[a] || 0), s.method === 'roll' ? s.rolled : []],
    ch.hp.mode === 'rolled' ? ch.hp.rolls : 0, Object.fromEntries(choices.filter(c => c.picked.length).map(c => [c.key, c.picked])),
    [g.cls, g.bg, g.bought, g.found, g.worn || 0, g.noShield ? 1 : 0], filled(ch.adj), filled(ch.details), filled(ch.look)];
  return HEAD + toText(await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('deflate-raw')));
}

/** The character in a code (or in a link that has one). Still needs tidy(). */
export async function decode(text) {
  const m = /WB1-([\w-]+)/.exec(String(text).replace(/\s+/g, ''));
  if (!m) throw new Error('That doesn’t look like a character code. Codes start with WB1-.');
  try {
    const d = JSON.parse(new TextDecoder().decode(await pipe(toBytes(m[1]), new DecompressionStream('deflate-raw'))));
    const ch = Object.fromEntries(FIELDS.map((k, i) => [k, d[0][i]]));
    ch.scores = { method: d[1][0], base: Object.fromEntries(ABIL.map((a, i) => [a, d[1][1][i]]).filter(([, v]) => v)), rolled: d[1][2] };
    ch.hp = d[2] ? { mode: 'rolled', rolls: d[2] } : { mode: 'average', rolls: {} };
    ch.picks = d[3];
    const [cls, bg, bought, found, worn, noShield] = d[4];
    ch.gear = { cls, bg, bought, found, ...(worn ? { worn } : {}), ...(noShield ? { noShield: true } : {}) };
    [ch.adj, ch.details, ch.look] = [d[5], d[6], d[7]];
    return ch;
  } catch { throw new Error('Part of that code is missing or changed. Copy the whole thing and try again.'); }
}

// ---------------------------------------------------------------- QR
// Byte mode, error correction L, smallest size that fits. Follows ISO/IEC 18004.
const ECC = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
const BLOCKS = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];
const rawModules = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; } return r; };
const gf = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };

function reedSolomon(data, degree) {
  const div = new Array(degree).fill(0); div[degree - 1] = 1;
  for (let i = 0, root = 1; i < degree; i++, root = gf(root, 2)) for (let j = 0; j < degree; j++) { div[j] = gf(div[j], root); if (j + 1 < degree) div[j] ^= div[j + 1]; }
  const rem = new Array(degree).fill(0);
  for (const b of data) { const f = b ^ rem.shift(); rem.push(0); div.forEach((c, i) => { rem[i] ^= gf(c, f); }); }
  return rem;
}

/** Rows of true (dark) and false. Throws if the text is too long for any QR. */
export function qr(text) {
  const bytes = new TextEncoder().encode(text);
  let v = 1, room = 0;
  for (; v <= 40; v++) { room = Math.floor(rawModules(v) / 8) - ECC[v] * BLOCKS[v]; if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= room * 8) break; }
  if (v > 40) throw new Error('too long for a QR code');
  const bits = [], put = (n, len) => { for (let i = len - 1; i >= 0; i--) bits.push((n >>> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
  put(0, Math.min(4, room * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const words = []; for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0xec; words.length < room; p ^= 0xec ^ 0x11) words.push(p);

  // split into blocks, add error correction, interleave
  const total = Math.floor(rawModules(v) / 8), nb = BLOCKS[v], short = nb - (total % nb), len = Math.floor(total / nb), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) { const n = len - ECC[v] + (i < short ? 0 : 1), dat = words.slice(k, k + n); k += n; blocks.push({ dat, ecc: reedSolomon(dat, ECC[v]) }); }
  const out = [];
  for (let i = 0; i <= len - ECC[v]; i++) for (const b of blocks) if (i < b.dat.length) out.push(b.dat[i]);
  for (let i = 0; i < ECC[v]; i++) for (const b of blocks) out.push(b.ecc[i]);

  const size = v * 4 + 17, m = Array.from({ length: size }, () => new Array(size).fill(false)), fixed = m.map(r => r.map(() => false));
  const set = (x, y, d) => { if (x >= 0 && y >= 0 && x < size && y < size) { m[y][x] = !!d; fixed[y][x] = true; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  if (v > 1) {
    const n = Math.floor(v / 7) + 2, step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, at = [6];
    for (let p = size - 7; at.length < n; p -= step) at.splice(1, 0, p);
    at.forEach((cx, i) => at.forEach((cy, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return;
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
    }));
  }
  const format = mask => {
    const d = (1 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, bit = i => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  format(0);
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), c = Math.floor(i / 3), d = (b >>> i) & 1; set(a, c, d); set(c, a, d); }
  }
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < size; k++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - k : k;
      if (!fixed[y][x] && i < out.length * 8) { m[y][x] = !!((out[i >>> 3] >>> (7 - (i & 7))) & 1); i++; }
    }
  }
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
    (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
  const flip = n => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[n](x, y) === 0) m[y][x] = !m[y][x]; };
  const penalty = () => {
    let p = 0, dark = 0;
    for (const get of [(a, b) => m[a][b], (a, b) => m[b][a]]) for (let a = 0; a < size; a++) {
      let run = 0, line = '';
      for (let b = 0; b < size; b++) { const c = get(a, b); line += c ? 1 : 0; run = b && c === get(a, b - 1) ? run + 1 : 1; if (run === 5) p += 3; else if (run > 5) p++; }
      for (const f of ['10111010000', '00001011101']) for (let q = line.indexOf(f); q >= 0; q = line.indexOf(f, q + 1)) p += 40;
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = m[y][x]; dark += c; if (x && y && c === m[y - 1][x] && c === m[y][x - 1] && c === m[y - 1][x - 1]) p += 3; }
    return p + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
  };
  let best = 0, low = Infinity;
  for (let n = 0; n < 8; n++) { flip(n); format(n); const p = penalty(); if (p < low) { low = p; best = n; } flip(n); }
  flip(best); format(best);
  return m;
}

export function qrSvg(text, label) {
  const m = qr(text), n = m.length + 8;
  const d = m.map((r, y) => r.map((c, x) => (c ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('');
  return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
