// What people save besides characters (the story, notes, bookmarks, settings), and who may see what.
// No page code in here: the Worker (cloud/worker.js) uses this same file to decide what each person is sent, and Node can test it.
//
// Everything is an item: { id, owner, kind, up, see, rev, changed, d }
//   owner  0 is the DM, otherwise a player's number. Only the owner can change an item.
//   kind   b bubble   p something pinned to a board   s a string   m bookmark   k colour names and the story's title   c settings
//   up     the bubble it's in: '' is the front board, '~' a loose note that isn't pinned anywhere
//   see    'none' the owner only, 'all' everyone with a code, 'dm' the owner and the DM, or a list of player numbers
//   d      the rest, cleaned by tidy()
// Places: x, y and r of a bubble are fractions of the bubble it's in. x, y, w and h of a pin are in pixels on its board.
export const KINDS = ['b', 'p', 's', 'm', 'k', 'c'];
export const TYPES = { place: 'Place', person: 'Person', group: 'Group', event: 'Event', item: 'Item', quest: 'Quest', lore: 'Lore' };
export const COLORS = { parchment: '#f0dfb8', yellow: '#f7dc6f', orange: '#f3b36b', red: '#e8938a', pink: '#f0b3cf', purple: '#cdb4ea', blue: '#a9c8ef', teal: '#9fd8d0', green: '#b5d99c', grey: '#cfcac0' };
export const PINS = { note: 'Sticky note', list: 'Checklist', picture: 'Picture or map', sheet: 'Character sheet', creature: 'Monster or NPC', spell: 'Spell', music: 'Music', link: 'Web link', bubble: 'Another bubble' };
const LONG = 20000;

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const num = (v, lo, hi, d) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const one = (v, from, d) => (Object.hasOwn(from, v) ? v : d);
const idOk = v => typeof v === 'string' && /^[a-z0-9]{1,24}$/.test(v);
const list = (v, n, f) => (Array.isArray(v) ? v.slice(0, n).map(f).filter(Boolean) : []);
export const tagList = v => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[,\n]/)).map(t => String(t).trim().replace(/^#/, '').slice(0, 30)).filter(Boolean))].slice(0, 12);
/** Only web addresses: no scripts, no files. */
export const webLink = v => { try { const u = new URL(String(v).trim()); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href.slice(0, 1000) : ''; } catch { return ''; } };

const SHAPE = {
  b: d => ({ type: one(d.type, TYPES, 'place'), name: str(d.name, 80), aka: str(d.aka, 200), text: str(d.text, LONG), secret: str(d.secret, LONG), color: one(d.color, COLORS, ''), tags: tagList(d.tags), when: str(d.when, 40), face: idOk(d.face) ? d.face : '',
    x: num(d.x, -60, 60, 0), y: num(d.y, -60, 60, 0), r: num(d.r, 0.03, 0.9, 0.22) }),
  p: d => {
    const t = one(d.t, PINS, 'note');
    return { t, title: str(d.title, 120), text: str(d.text, LONG), color: one(d.color, COLORS, ''), tags: tagList(d.tags), when: str(d.when, 40),
      x: num(d.x, -1e5, 1e5, 0), y: num(d.y, -1e5, 1e5, 0), w: d.w ? num(d.w, 120, 1600, 0) : 0, h: d.h ? num(d.h, 60, 1600, 0) : 0, z: num(d.z, 0, 1e9, 0),
      ...(t === 'picture' ? { pic: idOk(d.pic) ? d.pic : '', pw: num(d.pw, 1, 20000, 4), ph: num(d.ph, 1, 20000, 3), marks: list(d.marks, 200, m => m && { x: num(m.x, 0, 1, 0.5), y: num(m.y, 0, 1, 0.5), to: idOk(m.to) ? m.to : '', label: str(m.label, 80), hid: m.hid === true }) } : {}),
      ...(t === 'list' ? { items: list(d.items, 200, i => i && { t: str(i.t, 300), done: i.done === true }) } : {}),
      ...(t === 'sheet' ? { char: idOk(d.char) ? d.char : '', line: str(d.line, 120) } : {}),
      ...(t === 'creature' || t === 'spell' ? { ref: str(d.ref, 90).toLowerCase().replace(/[^a-z0-9-]/g, '') } : {}),
      ...(t === 'music' || t === 'link' ? { url: webLink(d.url) } : {}),
      ...(t === 'bubble' ? { to: idOk(d.to) ? d.to : '' } : {}) };
  },
  s: d => ({ a: idOk(d.a) ? d.a : '', b: idOk(d.b) ? d.b : '', label: str(d.label, 60), color: one(d.color, COLORS, '') }),
  m: d => ({ t: one(d.t, { spell: 1, creature: 1, book: 1, bubble: 1 }, 'spell'), ref: str(d.ref, 90), name: str(d.name, 90), folder: str(d.folder, 40), note: str(d.note, 2000) }),
  k: d => ({ title: str(d.title, 60), names: Object.fromEntries(Object.keys(COLORS).filter(c => str(d.names?.[c], 40)).map(c => [c, str(d.names[c], 40)])) }),
  c: d => Object.fromEntries(Object.entries(d).filter(([k, v]) => /^[a-z]{1,20}$/.test(k) && (v === null || typeof v === 'string')).map(([k, v]) => [k, v === null ? null : v.slice(0, 30000)])),
};
/** The safe version of what's in an item, whatever was saved. */
export const tidy = (kind, d) => SHAPE[kind](d && typeof d === 'object' ? d : {});
export const tidySee = (v, dm = true) => (v === 'all' || (!dm && v === 'dm') ? v : dm && Array.isArray(v) ? [...new Set(v.filter(n => Number.isInteger(n) && n > 0))].slice(0, 100) : 'none');

export const sees = (it, who) => it.owner === who || it.see === 'all' || (who === 0 && it.see === 'dm') || (Array.isArray(it.see) && it.see.includes(who));

/** A free place for a bubble among the ones already there. inside: it has to fit in a circle. */
export function spot(sibs, inside = true, want = 0) {
  for (let r = want || (inside ? 0.24 : 0.2); ; r *= 0.85) {
    const free = (x, y) => sibs.every(s => Math.hypot(s.x - x, s.y - y) > s.r + r + 0.03) && (!inside || Math.hypot(x, y + 0.95) > r + 0.2);      // the name is written at the top
    for (let d = 0; d <= (inside ? 0.95 - r : 3); d += 0.08) for (let i = 0, n = Math.max(1, Math.round(d * 40)); i < n; i++) {
      const a = (i / n) * 2 * Math.PI + d * 3, x = d * Math.cos(a) * (inside ? 1 : 1.5), y = d * Math.sin(a) + (inside ? 0.05 : 0);
      if ((!inside || Math.hypot(x, y) + r < 0.97) && free(x, y)) return { x, y, r };
    }
    if (r < 0.05) return { x: 0, y: 0.05, r: 0.05 };
  }
}

/**
 * Everything one person may see, as they see it.
 *  - A bubble in one they can't see moves out to the nearest one they can, and nothing says it did.
 *  - What's pinned in a hidden bubble stays hidden. Their own pins move out instead, so nobody loses their notes.
 *  - A string needs both its ends. A marker on a map and a card for a bubble need that bubble.
 *  - The owner's private notes, colour names, bookmarks and settings go to nobody else.
 * items: every item, deleted ones too ({gone}), because they say what was inside what.
 */
export function viewFor(items, who) {
  const by = new Map(), bubble = new Map(), out = [], moved = [];
  for (const it of items) by.set(it.id, it);
  for (const it of by.values()) if (!it.gone && it.kind === 'b' && sees(it, who)) bubble.set(it.id, it);
  const home = up => { const seen = new Set(); while (up && up !== '~' && !bubble.has(up)) { if (seen.has(up)) return ''; seen.add(up); up = by.get(up)?.up || ''; } return up === '~' ? '' : up; };
  // a loop of bubbles inside each other: one of them comes out
  const loops = id => { const seen = new Set([id]); let at = home(bubble.get(id).up); while (at && !seen.has(at)) { seen.add(at); at = home(bubble.get(at).up); } return at === id; };
  const loose = new Set(); for (const id of bubble.keys()) if (loops(id)) { const ring = []; let at = id; do { ring.push(at); at = home(bubble.get(at).up); } while (at !== id); loose.add(ring.sort()[0]); }
  const give = (it, up, d) => { const mine = it.owner === who; out.push({ id: it.id, owner: it.owner, kind: it.kind, up, ...(mine || who === 0 ? { see: it.see } : {}), rev: it.rev, changed: it.changed, d }); return out[out.length - 1]; };
  const shown = new Set(bubble.keys());
  for (const it of bubble.values()) {
    const up = loose.has(it.id) ? '' : home(it.up), d = tidy('b', it.d); if (it.owner !== who) delete d.secret;
    const got = give(it, up, d); if (up !== it.up) moved.push(got);
  }
  const kids = {}; for (const b of out) if (!moved.includes(b)) (kids[b.up] ||= []).push(b.d);
  for (const b of moved) { Object.assign(b.d, spot(kids[b.up] || [], !!b.up)); (kids[b.up] ||= []).push(b.d); }
  for (const it of by.values()) {
    if (it.gone || it.kind !== 'p' || !sees(it, who)) continue;
    const mine = it.owner === who, d = tidy('p', it.d), ok = !it.up || it.up === '~' || bubble.has(it.up);
    if (!ok && !mine) continue;
    if (d.t === 'bubble' && !bubble.has(d.to) && !mine) continue;
    if (d.marks) d.marks = d.marks.filter(m => mine || (!m.hid && (!m.to || bubble.has(m.to)))).map(m => (mine ? m : { x: m.x, y: m.y, to: m.to, label: m.label }));
    give(it, ok ? it.up : home(it.up), d); shown.add(it.id);
  }
  for (const it of by.values()) {
    if (it.gone) continue;
    if (it.kind === 's' && sees(it, who)) { const d = tidy('s', it.d); if (shown.has(d.a) && shown.has(d.b) && d.a !== d.b) give(it, it.up, d); }
    if (it.kind === 'm' || it.kind === 'c') { if (it.owner === who) give(it, '', tidy(it.kind, it.d)); }
    if (it.kind === 'k') { const d = tidy('k', it.d); if (it.owner === who) give(it, '', d); else if (it.owner === 0 && d.title) give(it, '', { title: d.title, names: {} }); }
  }
  return out;
}

/** Two devices changed the same item. Each keeps what it changed; if both rewrote the same text, both texts are kept. */
export function merge(base, mine, there) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), d = { ...there.d };
  for (const k of Object.keys(mine.d)) {
    if (same(mine.d[k], base?.d?.[k]) || same(mine.d[k], there.d[k])) continue;
    const both = !same(there.d[k], base?.d?.[k]);
    d[k] = both && (k === 'text' || k === 'secret' || k === 'note') && there.d[k] && mine.d[k] ? `${there.d[k]}\n\n(Also written on another device:)\n${mine.d[k]}` : mine.d[k];
  }
  return { up: same(mine.up, base?.up) ? there.up : mine.up, see: same(mine.see, base?.see) ? there.see : mine.see, d };
}
