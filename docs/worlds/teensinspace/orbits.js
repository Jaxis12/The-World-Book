// Where the story's bubbles go in space: the campaign is a sun, its bubbles are planets, and what's inside a bubble are its moons.
// A bubble is saved with x, y and r as in every storyboard. Here only three things are read from them: the direction (where on its orbit it is),
// the order of the distances (the nearest gets the innermost orbit) and r (how big it is). So old stories need no changing, and nothing can overlap.
// No page and no clock in this file: node tests/test_teensinspace.mjs checks it.

// Older stories have a first bubble right in the middle (0, 0): that one has no direction yet, and counts as very near.
const TAU = Math.PI * 2, GOLD = 2.399963, none = d => Math.hypot(d.x || 0, d.y || 0) < 1e-6, far = d => (none(d) ? 0.04 : Math.hypot(d.x, d.y)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** How big a body is beside the one it goes round (whose radius is 1). */
export const sizeOf = (r, moon) => (moon ? clamp(0.1 + 0.6 * r, 0.12, 0.46) : clamp(0.4 + 1.9 * r, 0.44, 1.4));
/** How many bodies each orbit holds, from the inside out: one each while there are few, and the outer ones fill up first. */
export function shares(n, moon) {
  const rings = moon ? Math.ceil(n / 5) : n <= 3 ? n : Math.min(5, Math.ceil(n / 3) + 1), out = Array(rings).fill(Math.floor(n / (rings || 1)));
  for (let i = rings - 1, left = n - out.reduce((a, b) => a + b, 0); left > 0; i--, left--) out[i]++; return out;
}
const inOrder = list => [...list].sort((a, b) => far(a) - far(b) || (a.id < b.id ? -1 : 1));

/**
 * One body's surroundings. list: [{ id, x, y, r, reach }], reach is how far that one's own moons go, in its own radius.
 * flat: how much the orbits are squashed (1 is round). Returns { rings: [{ a, t, ids }], at: Map id → { ring, th, r }, reach, flat }; the body itself has radius 1.
 */
export function system(list, { moon = false, flat = 1 } = {}) {
  const sorted = inOrder(list), at = new Map(), rings = [], tight = Math.min(1, flat), gap = moon ? 0.16 : 0.24; let n = 0, edge = 1;      // edge: what's taken, along the short side
  for (const many of shares(sorted.length, moon)) {
    const ring = sorted.slice(n, n + many).map((b, i) => { const r = sizeOf(b.r, moon); return { id: b.id, r, t: r * (b.reach || 1), th: none(b) ? -2.2 + (n + i) * GOLD : Math.atan2(b.y, b.x) }; }); n += many;
    const t = Math.max(...ring.map(b => b.t)), around = ring.reduce((s, b) => s + 2 * b.t + gap, 0) * 1.06, a = Math.max((edge + gap + t) / tight, many > 1 ? around / TAU / tight : 0);
    apart(ring, (b, c) => (b.t + c.t + gap) / (a * tight)); for (const b of ring) at.set(b.id, { ring: rings.length, th: b.th, r: b.r }); rings.push({ a, t, ids: ring.map(b => b.id) }); edge = a * tight + t;
  }
  const last = rings[rings.length - 1]; return { rings, at, flat, reach: last ? last.a + last.t : 1 };
}
/** Moves the bodies on one orbit along it until none touch, and no further. */
function apart(ring, need) {
  if (ring.length < 2) return; ring.sort((a, b) => a.th - b.th);
  for (let turn = 0; turn < 200; turn++) {
    let ok = true; for (let i = 0; i < ring.length; i++) { const b = ring[i], c = ring[(i + 1) % ring.length], d = c.th - b.th + (i + 1 === ring.length ? TAU : 0), miss = need(b, c) - d; if (miss > 1e-4) { ok = false; b.th -= miss / 2; c.th += miss / 2; } }
    if (ok) return;
  }
}
export const reachOf = (kids, id, seen = new Set()) => { if (seen.has(id)) return 1; const s = new Set(seen).add(id), list = kids(id); return list.length ? system(list.map(k => ({ id: k.id, ...pick(k.d), reach: reachOf(kids, k.id, s) })), { moon: true }).reach : 1; };
export const pick = d => ({ x: d.x, y: d.y, r: d.r });

/** The x and y to save so a body lands on orbit `ring` at angle th. sibs: the others there. */
export function landing(sibs, ring, th, moon) {
  const s = inOrder(sibs), sizes = shares(s.length + 1, moon), g = clamp(ring, 0, sizes.length - 1), k = sizes.slice(0, g).reduce((a, b) => a + b, 0) + (g === sizes.length - 1 ? sizes[g] - 1 : 0);
  const lo = k ? far(s[k - 1]) : 0, d = k < s.length ? (lo + far(s[k])) / 2 : beyond(lo, moon); return { x: Math.cos(th) * Math.max(d, 1e-4), y: Math.sin(th) * Math.max(d, 1e-4) };
}
const beyond = (lo, moon) => (moon ? lo + Math.max((0.96 - lo) * 0.3, 1e-4) : lo + 0.2);
/** A free place for a new body, or for one that moves here: the outermost, a good way round from the one before. */
export function spot(sibs, moon = true, r = 0) {
  const s = inOrder(sibs), last = s[s.length - 1], th = last ? (none(last) ? -2.2 : Math.atan2(last.y, last.x)) + GOLD : -2.2, d = beyond(last ? far(last) : 0, moon);
  return { x: Math.cos(th) * d, y: Math.sin(th) * d, r: r || (moon ? 0.24 : 0.2) };
}
