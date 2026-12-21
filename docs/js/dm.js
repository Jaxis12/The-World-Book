// What only the DM gets: ready-made campaigns and the monsters in them. The server gives these packs (their ids start with dm-) to nobody else.
import { cloud } from './cloud.js';
import { shelf, newId } from './items.js';
import { spot } from './itemrules.js';
import { planSize } from './planmap.js';

const ram = new Map();
/** One of the DM's packs, kept in this browser until it changes. Null if there's no such pack. */
export async function dmPack(id) {
  const want = cloud.mine().find(p => p.id === id); if (!want) return null; if (ram.get(id)?.changed === want.changed) return ram.get(id).pack;
  let got = await shelf.get(`pack:${id}`);
  if (got?.changed !== want.changed) { try { const p = await cloud.call('GET', `/s/${id}`); got = { changed: want.changed, pack: JSON.parse(p.data) }; shelf.put(`pack:${id}`, got); } catch (e) { if (!got) throw e; } }
  ram.set(id, got); return got.pack;
}

let shown = '', mine = [];
/** Items from the ready-made campaigns, which would give things away to players. */
export const dmItems = () => mine;
/** Puts the DM's own monsters in the list of creatures, or takes them out after signing out. */
export async function dmMonsters(DB) {
  const key = ['dm-monsters', 'dm-items'].map(k => cloud.mine().find(p => p.id === k)?.changed || '').join(); if (key === shown) return;
  let list = [], items = []; if (key !== ',') { try { [list, items] = await Promise.race([Promise.all([dmPack('dm-monsters').then(p => p?.monsters || []), dmPack('dm-items').then(p => p?.items || [])]), new Promise((_, no) => setTimeout(no, 6000))]); } catch { return; } }      // no connection yet: try again on the next page
  shown = key; mine = items; for (const c of DB.list) if (c.own) delete DB.bySlug[c.slug]; DB.list = DB.list.filter(c => !c.own);
  for (const c of list) if (!DB.bySlug[c.slug]) { c.own = true; DB.bySlug[c.slug] = c; DB.list.push(c); }
}

/** The ready-made campaigns there are: [{slug, name, levels, from, blurb, bubbles, fights, maps}] */
export async function templates() { return (await dmPack('dm-index'))?.campaigns || []; }

/** Places for n bubbles in one, all the same size and as big as fits. */
function places(n, inside) {
  for (let r = inside ? Math.min(0.42, Math.sqrt(0.46 / n)) : 0.24; ; r *= 0.94) { const out = []; while (out.length < n) { const p = spot(out, inside, r); if (p.r < r - 1e-9 && r > 0.06) break; out.push(p); } if (out.length === n) return out; }
}
const lines = (t, w) => String(t || '').split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / w)), 0);
/** Where the pins of one board go: maps in rows at the top, the rest in columns under them. */
function board(pins) {
  let x = 0, y = 0, tall = 0; const maps = pins.filter(p => p.d.t === 'picture'), rest = pins.filter(p => p.d.t !== 'picture');
  for (const p of maps) { const w = 460, h = (w * p.d.ph) / p.d.pw + 90 + (p.d.dm ? lines(p.d.dm, 62) * 21 : 0); if (x > 900) { x = 0; y += tall + 40; tall = 0; } Object.assign(p.d, { x, y, w }); x += w + 40; tall = Math.max(tall, h); }
  const from = maps.length ? y + tall + 40 : 0, w = 300, tallOf = p => p.d.t === 'list' ? 100 + p.d.items.reduce((n, l) => n + lines(l.t, 36) * 25, 0) : p.d.t === 'note' ? 80 + lines(p.d.text, 40) * 25 : 160, all = rest.reduce((n, p) => n + tallOf(p) + 36, 0), cols = Array(Math.max(maps.length ? 3 : 1, Math.min(8, Math.round(Math.sqrt((all * 1.6) / (w + 36)))))).fill(from);      // about as wide as a screen
  for (const p of rest) { const i = cols.indexOf(Math.min(...cols)); Object.assign(p.d, { x: i * (w + 36), y: cols[i], w }); cols[i] += tallOf(p) + 36; }
}
/** A ready-made campaign as items of the story: everything new, and hidden from every player. */
export function fromTemplate(C, { name, who }) {
  const g = newId(), ids = new Map(C.bubbles.map(b => [b.id, newId()])), to = id => (id ? ids.get(id) || '' : ''), up = id => to(id) || g, out = [{ id: g, kind: 'g', up: '', see: 'none', d: { name, who, from: C.slug, made: Date.now() } }], kids = new Map(), pins = new Map(), loot = new Map(), many = [];
  for (const b of C.bubbles) { if (!kids.has(b.up || '')) kids.set(b.up || '', []); kids.get(b.up || '').push(b); }
  for (const i of C.items) { const where = [...new Set(i.where || [])].filter(w => ids.has(w)); if (where.length > 6 || !where.length) { many.push(i); continue; } for (const w of where) { if (!loot.has(w)) loot.set(w, []); loot.get(w).push({ name: i.name, kind: i.kind, rarity: i.rarity, ref: i.ref, ...(i.d ? { d: i.d } : {}), how: [i.how, where.length > 1 && 'It’s in one of several places.'].filter(Boolean).join(' ') }); } }
  for (const [at, list] of kids) { const spots = places(list.length, !!at); list.forEach((b, i) => out.push({ id: ids.get(b.id), kind: 'b', up: up(b.up), see: 'none', d: { type: b.type, name: b.name, aka: b.aka, when: b.when, tags: b.tags, color: b.color, text: b.text, secret: b.secret, read: b.read, fights: b.fights, loot: loot.get(b.id), ...spots[i] } })); }
  const pin = (at, d) => { const p = { id: newId(), kind: 'p', up: up(at), see: 'none', d }; if (!pins.has(p.up)) pins.set(p.up, []); pins.get(p.up).push(p); out.push(p); };
  for (const m of C.maps) pin(m.up, { t: 'picture', title: m.title, dm: m.note, ...planSize(m), plan: { w: m.w, h: m.h, scale: m.scale, look: m.look, areas: m.areas.map(a => ({ ...a, to: to(a.to) })), paths: m.paths, things: m.things } });
  for (const p of C.pins) pin(p.up, { t: p.t, title: p.title, text: p.text, color: p.color, tags: p.tags, ref: p.ref, items: (p.items || []).map(t => ({ t: typeof t === 'string' ? t : t.t })) });
  if (many.length) pin('', { t: 'list', title: 'Items without one fixed place', color: 'orange', items: many.map(i => ({ t: `${i.name}${i.how ? `: ${i.how}` : ''}`.slice(0, 300) })) });
  if (C.gaps.length) pin('', { t: 'note', title: 'Check these in your own copy', color: 'red', text: `This write-up is in our own words, with our own maps and read-aloud text. These parts couldn’t be confirmed:\n\n${C.gaps.map(x => `- ${x}`).join('\n')}` });
  for (const list of pins.values()) board(list);
  for (const s of C.strings) if (ids.has(s.a) && ids.has(s.b)) out.push({ id: newId(), kind: 's', up: '', see: 'none', d: { a: to(s.a), b: to(s.b), label: s.label } });
  return { id: g, items: out };
}
