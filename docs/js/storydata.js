// What the story notebook holds and who may see what. No page code in here, so Node can test it,
// and the online save can use the same rules later.
//   bubbles: { id: {id, up: the bubble it sits inside ('' = none), type, name, text, secret, stat, see, x, y, r} }
//   see: 'none' (the DM only), 'all', or a list of player ids. x, y and r are fractions of the bubble it sits inside.
//   strings: [{a, b, label, see: players may see it}]
const TYPES = ['place', 'person', 'group', 'event', 'item'];
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const num = (v, lo, hi, d) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);

/** A clean copy of a saved story, or null if it isn't one. */
export function tidyStory(o) {
  if (!o || typeof o !== 'object' || !o.bubbles || typeof o.bubbles !== 'object') return null;
  const bubbles = {};
  for (const [id, b] of Object.entries(o.bubbles)) {
    if (!/^[a-z0-9]{1,12}$/.test(id) || !b || typeof b !== 'object') continue;
    bubbles[id] = { id, up: str(b.up, 12), type: TYPES.includes(b.type) ? b.type : 'place', name: str(b.name, 80), text: str(b.text, 20000), secret: str(b.secret, 20000), stat: str(b.stat, 80),
      see: b.see === 'all' ? 'all' : Array.isArray(b.see) ? b.see.filter(Number.isInteger) : 'none', x: num(b.x, -4, 4, 0), y: num(b.y, -4, 4, 0), r: num(b.r, 0.04, 0.6, 0.22) };
  }
  for (const b of Object.values(bubbles)) {      // nothing sits inside itself or inside something that's gone
    const seen = new Set([b.id]); let at = b.up;
    while (at && bubbles[at] && !seen.has(at)) { seen.add(at); at = bubbles[at].up; }
    if (at) b.up = '';
  }
  const strings = (Array.isArray(o.strings) ? o.strings : []).filter(t => t && bubbles[t.a] && bubbles[t.b] && t.a !== t.b).map(t => ({ a: t.a, b: t.b, label: str(t.label, 40), see: t.see === true }));
  return { v: 1, bubbles, strings };
}

export const seenBy = (b, who) => who === 'dm' || b.see === 'all' || (Array.isArray(b.see) && b.see.includes(who));

/** A free place for a bubble among the ones already there. inside: it has to fit in a circle. */
export function spot(sibs, inside = true) {
  for (let r = inside ? 0.24 : 0.2; ; r *= 0.85) {
    const free = (x, y) => sibs.every(s => Math.hypot(s.x - x, s.y - y) > s.r + r + 0.03) && (!inside || Math.hypot(x, y + 0.95) > r + 0.2);      // the name is written at the top
    for (let d = 0; d <= (inside ? 0.95 - r : 3); d += 0.08) for (let i = 0, n = Math.max(1, Math.round(d * 40)); i < n; i++) {
      const a = (i / n) * 2 * Math.PI + d * 3, x = d * Math.cos(a), y = d * Math.sin(a) + (inside ? 0.05 : 0);
      if ((!inside || Math.hypot(x, y) + r < 0.97) && free(x, y)) return { x, y, r };
    }
    if (r < 0.05) return { x: 0, y: 0.05, r: 0.05 };
  }
}

/**
 * The story as one person sees it. A shared bubble inside a hidden one moves out to the nearest bubble they can see,
 * without saying it did. A string shows only if it's shared and they can see both ends. Players never get the DM's notes or stat blocks.
 */
export function storyFor(S, who) {
  const by = {}, kids = {}, list = [], moved = [];
  const put = b => { by[b.id] = b; list.push(b); (kids[b.up] ||= []).push(b); };
  for (const b of Object.values(S.bubbles)) {
    if (!seenBy(b, who)) continue;
    if (who === 'dm') { put({ ...b }); continue; }
    let up = b.up; while (up && !seenBy(S.bubbles[up], who)) up = S.bubbles[up].up;
    const { id, type, name, text, x, y, r } = b, mine = { id, up, type, name, text, x, y, r };
    if (up === b.up) put(mine); else moved.push(mine);
  }
  for (const b of moved) { Object.assign(b, spot(kids[b.up] || [], !!b.up)); put(b); }
  const strings = S.strings.filter(t => by[t.a] && by[t.b] && (who === 'dm' || t.see));
  return { by, kids, list, strings };
}
