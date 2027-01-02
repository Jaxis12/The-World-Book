// The film of a fight. While it's fought, every step leaves one small picture: who moved, who was hit, what was said, and what the dice did. Twice over: what the DM saw, and what the players saw at that moment, so a replay never shows more than that.
// Saved as rows "<board>~film:<fight>:<number>", beside the board and not in it: nobody loads them until they watch. An undo goes back to an earlier number, and what's played next writes over what was taken back.
export const FILMS = 10, MOST = 4000;
const nine = n => String(n).padStart(5, '0'), PLAYER = { role: 'player', id: 0, name: 'player' }, DM = { role: 'dm', id: 0, name: 'DM' };
export const filmKey = (board, id, n) => `${board}~film:${id}:${n === undefined ? '' : nine(n)}`;
/** What a picture keeps of a figure: where it is and how it looks. Nothing about health, except what everybody can see anyway. */
export const slim = f => ({ id: f.id, name: f.name, art: f.art, at: f.at, size: f.size, high: Math.round((f.high || 0) * 10) / 10, owner: f.owner, ...(f.deck ? { deck: f.deck } : {}), ...(f.level ? { level: f.level } : {}), ...(f.up ? { up: f.up } : {}), ...(f.conds?.length ? { conds: f.conds } : {}), ...(f.out ? { out: true } : {}), ...(f.ally ? { ally: true } : {}), ...(f.bloodied ? { bloodied: true } : {}), ...(f.rest ? { rest: true } : {}), ...(f.car ? { car: { seats: f.car.seats } } : {}), ...(f.ride ? { ride: f.ride } : {}), ...(f.seen === false ? { seen: false } : {}) });
/** Takes the picture of one step. reel: what the last picture showed (only kept in memory: without it this one shows everything). h: { figsFor, seenBy, zones, blasts }. Answers the picture, or null when nothing happened that can be seen. */
export function shoot(t, c, reel, h) {
  const F = t.fight, o = { w: Date.now(), r: F?.round || 0, now: F?.now || [] }, all = !reel.dm; let some = all || reel.now !== JSON.stringify(o.now);
  for (const [k, who] of [['dm', DM], ['pl', PLAYER]]) {
    const had = all ? new Map() : reel[k], now = new Map(h.figsFor(t, who).map(f => [f.id, slim(f)])), v = {}, f = [], texts = new Map();
    for (const [id, x] of now) { const s = JSON.stringify(x); texts.set(id, s); if (had.get(id) === s) continue; const way = Array.isArray(c.figs?.[id]) && c.figs[id].length > 1 ? h.seenBy(t, who, t.figs[id], c.figs[id])?.path : null; f.push(way ? { ...x, path: way } : x); } const g = [...had.keys()].filter(id => !now.has(id));
    const b = (c.beats || []).filter(q => now.has(q.id)), s = t.log.filter(l => l.n > c.since && (k === 'dm' || l.p)).map(l => (k === 'dm' ? l.d : l.p)); if (f.length) v.f = f; if (g.length) v.g = g; if (b.length) v.b = b; if (s.length) v.s = s; if (f.length || g.length || b.length || s.length) some = true; if (k === 'pl') o.vis = o.now.filter(id => now.has(id)); const z = JSON.stringify(h.zones(t, who)); if (all ? z !== '[]' : reel[`z${k}`] !== z) { v.z = JSON.parse(z); some = true; } reel[`z${k}`] = z; if (c.blast) { const l = h.blasts(t, who, c.blast); if (l.length) v.x = l; } o[k] = v; reel[k] = texts;
  } if (c.tally?.length) { o.e = c.tally; some = true; } if (all) o.all = true; reel.now = JSON.stringify(o.now); return some ? o : null;
}
/** What the fight came to. Players only hear about their own side: what they did and what was done to them, and who fell; nothing about how hurt an enemy is. */
export function sumUp(frames, dm) {
  const by = new Map(), who = (id, n, pc) => { if (!by.has(id)) by.set(id, { id, n, pc, dealt: 0, taken: 0, healed: 0, hits: 0, misses: 0, crits: 0, downs: 0, fell: 0 }); return by.get(id); }; let top = null, big = null, close = null; const fell = [];
  for (const f of frames) for (const e of f.e || []) {
    const mine = dm || e.bp, theirs = dm || e.np, a = mine && e.by ? who(e.by, e.b, e.bp) : null, x = theirs ? who(e.on, e.n, e.np) : null;
    if ('hit' in e && a) { a[e.hit ? 'hits' : 'misses']++; if (e.crit) a.crits++; if (e.d && (!top || e.d > top.d) && (e.bp || dm)) top = { n: e.b, d: e.d, of: e.of }; }
    if ('dmg' in e) { const n = dm || e.np ? e.dmg : e.raw; if (a && e.by !== e.on) { a.dealt += n; if (!big || n > big.v) big = { n: e.b, v: n, on: dm || e.np || e.s ? e.n : '' }; } if (x) { x.taken += e.dmg; if (e.np && e.left > 0 && !e.down && (!close || e.left / e.max < close.left / close.max)) close = { n: e.n, left: e.left, max: e.max }; } if (e.down) { if (x) x.fell++; if (a && e.by !== e.on) a.downs++; if (dm || e.np || e.s) fell.push(e.n); } }
    if (e.heal && a) a.healed += e.heal;
  }
  const first = frames[0], last = frames.at(-1); return { rounds: Math.max(0, ...frames.map(f => f.r)), took: first ? last.w - first.w : 0, who: [...by.values()].sort((p, q) => q.pc - p.pc || q.dealt - p.dealt), top, big: big?.v ? big : null, close, fell };
}
/** The pictures as one person may see them. */
export const cutFor = (frames, dm) => frames.map(f => ({ w: f.w, r: f.r, now: dm ? f.now : f.vis || [], ...(f.all ? { all: true } : {}), ...(dm ? f.dm : f.pl) }));
