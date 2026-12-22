// What only the DM gets: ready-made campaigns and the monsters in them. The server gives these packs (their ids start with dm-) to nobody else.
import { cloud } from '../shared/cloud.js';
import { setBooks } from '../shared/bookpdf.js';
import { shelf, newId } from '../shared/saved.js';
import { spot, tidy } from '../shared/savedrules.js';
import { planSize } from './planmap.js';
import { lend } from '../../worlds/dnd/monsters/bodies.js';

const ram = new Map();
/** One of the DM's packs, kept in this browser until it changes. Null if there's no such pack. */
export async function dmPack(id) {
  const want = cloud.mine().find(p => p.id === id); if (!want) return null; if (ram.get(id)?.changed === want.changed) return ram.get(id).pack;
  let got = await shelf.get(`pack:${id}`);
  if (got?.changed !== want.changed) { try { const p = await cloud.call('GET', `/s/${id}`); got = { changed: want.changed, pack: JSON.parse(p.data) }; shelf.put(`pack:${id}`, got); } catch (e) { if (!got) throw e; } }
  ram.set(id, got); return got.pack;
}

/** The bosses players can look at while the DM has Spoilers on. Only those with a real stat block, and without what's written for the DM. */
export const bosses = list => list.filter(c => c.boss && c.hp && c.actions?.length);
export const spoilerPack = list => { const l = bosses(list).map(({ how, sure, from, own, boss, page, twin, ...c }) => ({ ...c, boss, shared: true })); return { format: 'world-book-pack', kind: 'spoilers', name: 'Spoilers', monsters: l, uses: Object.fromEntries(l.map(c => [c.slug, [c.boss]])) }; };
const given = () => cloud.shared().find(p => p.id === 'spoilers'), isDm = () => cloud.who()?.me.role === 'dm';
export const spoilersOn = () => !!given();
/** Off takes the bosses off the server, so a player's page drops them the next time it looks. */
export const setSpoilers = (on, DB) => (on ? cloud.share('spoilers', spoilerPack(DB.list)) : cloud.unshare('spoilers'));

let tables_ = [], tablesAt = '';
const plainT = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** The DM's roll and loot tables (the pack dm-tables, which the server gives to nobody else). Empty for everyone but the DM. */
export async function loadTables() {
  const w = isDm() ? cloud.mine().filter(p => p.id === 'dm-tables') : cloud.mine().filter(p => p.id.startsWith('dm-for-')), at = w.map(p => p.changed).join();      // a player who runs a campaign: the tables it links to
  if (!w.length) { tables_ = []; tablesAt = ''; return tables_; }
  if (tablesAt !== at) { tables_ = (await Promise.all(w.map(p => dmPack(p.id)))).flatMap(p => p?.tables || []); tablesAt = at; } return tables_;
}
export const dmTables = () => tables_;
/** Where [[Jungle Encounters]] in a bubble goes when no bubble or creature has that name: the DM's table of that name. */
export const tableLink = n => { const p = plainT(n), t = tables_.find(x => plainT(x.n) === p || (x.alt || []).some(a => plainT(a) === p)); return t ? `#/look?q=${encodeURIComponent(t.n)}&kind=table` : ''; };

let shown = '', mine = [];
/** Items from the ready-made campaigns, which would give things away to players. */
export const dmItems = () => mine;
/** Puts the DM's own monsters in the list of creatures, or a player's spoilers, or takes them out after signing out. True if the list is different now. */
export async function dmMonsters(DB) {
  loadTables().catch(() => { /* the next time */ });
  if (isDm() && cloud.mine().some(p => p.id === 'dm-pdfs')) await dmPack('dm-pdfs').then(p => setBooks(p?.books)).catch(() => { /* the next time */ }); else setBooks([]);      // the pages of the DM's own PDFs
  const books = cloud.mine().filter(p => (isDm() ? /^dm-(book|full)-/ : /^dm-(book|full|for)-/).test(p.id)).map(p => p.id).sort(),      // book-: the DM's; full-: the rules books, also for players with full access; for-: the creatures of a campaign a player runs
    key = ['dm-monsters', 'dm-items', ...books].map(k => cloud.mine().find(p => p.id === k)?.changed || '').join(), see = isDm() ? '' : given()?.changed || ''; if (key + see === shown) return false;
  let list = [], items = [], uses = {}, more = []; if (key !== ',') { try { [[list, uses], items, more] = await Promise.race([Promise.all([dmPack('dm-monsters').then(p => [p?.monsters || [], p?.uses || {}]), dmPack('dm-items').then(p => p?.items || []), Promise.all(books.map(dmPack))]), new Promise((_, no) => setTimeout(no, 6000))]); } catch { return false; } }      // no connection yet: try again on the next page
  if (see) { const p = given().pack; list = Array.isArray(p.monsters) ? p.monsters : []; uses = p.uses || {}; }
  items = [...items, ...more.flatMap(p => p?.items || [])]; uses = { ...Object.fromEntries(more.flatMap(p => Object.entries(p?.uses || {}))), ...uses };      // a campaign a player runs brings its own items and uses
  shown = key + see; mine = items; DB.uses = uses; for (const c of DB.list) if (c.own) { delete DB.bySlug[c.slug]; if (DB.art?.[c.slug]?.lent) delete DB.art[c.slug]; } DB.list = DB.list.filter(c => !c.own); for (const c of DB.list) { delete c.at; delete c.old; delete c.lair; }
  for (const c of [...list, ...more.flatMap(p => p?.monsters || [])]) if (!DB.bySlug[c.slug]) { c.own = true; DB.bySlug[c.slug] = c; DB.list.push(c); }
  for (const c of DB.list) if (c.twin && DB.bySlug[c.twin]) { DB.bySlug[c.twin].old = c.slug; c.npc = DB.bySlug[c.twin].npc; }
  for (const p of more) for (const [s, page] of Object.entries(p?.pages || {})) if (DB.bySlug[s]) DB.bySlug[s].at = [p.name, page];      // where the DM's own copy has a creature of the free rules
  for (const p of more) for (const [s, lair] of Object.entries(p?.lairs || {})) if (DB.bySlug[s]) Object.assign(DB.bySlug[s], Array.isArray(lair) ? { lair } : { lair: lair.lair || [], region: lair.region || [] });      // a list of lair actions, or {lair, region} with the effects around the lair
  lend(DB, DB.list.filter(c => c.own));
  if (isDm() && list.length && given()) { const p = spoilerPack(DB.list); if (JSON.stringify(p) !== JSON.stringify(given().pack)) cloud.share('spoilers', p).catch(() => { /* the next time */ }); }      // the bosses were corrected since
  return true;
}

const campPages = new Map();
/** The page of the book a ready-made bubble comes from (src: its 'id:mark'), once its campaign has been read; again() when it has. */
export function bubblePage(slug, src, again) {
  if (!slug || !src || !isDm()) return 0; const m = campPages.get(slug);
  if (m === undefined) { campPages.set(slug, null); dmPack(`dm-camp-${slug}`).then(C => { campPages.set(slug, new Map((C?.bubbles || []).filter(b => b.page).map(b => [b.id, b.page]))); again?.(); }).catch(() => campPages.delete(slug)); return 0; }
  return m?.get(String(src).split(':')[0]) || 0;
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
/** A short mark of what a bubble says, to tell later whether anybody changed it. */
const SAYS = ['type', 'name', 'aka', 'when', 'text', 'secret', 'read'], what = d => JSON.stringify([...SAYS.map(k => d[k] || ''), (d.fights || []).map(f => [f.name || '', f.note || '', (f.foes || []).map(x => [x.ref || '', x.name || '', x.n || 1, x.hp || 0])]), (d.loot || []).map(x => [x.name, x.how || '', x.d || ''])]);
const mark = d => { let h = 7; for (const c of what(tidy('b', d))) h = (h * 31 + c.codePointAt(0)) >>> 0; return h.toString(36); };
/** What a campaign that was set up earlier lacks compared to the ready-made one as it is now: { add, change, kept, items }. Whatever the DM changed stays theirs.
    all: every item of the story by id; camp: the campaign's item. */
export function corrections(C, all, camp) {
  const { items } = fromTemplate(C, { name: '', who: [] }), fresh = new Map(), tid = d => (d.src || '').split(':')[0], g = items[0].id, mine = new Map(), kids = new Map(); for (const x of items) if (x.kind === 'b') fresh.set(tid(x.d), x);
  const live = [...all.values()].filter(x => !x.gone), into = (m, k, v) => { if (m.has(k)) m.get(k).push(v); else m.set(k, [v]); }; for (const x of live) if (x.kind === 'b') into(kids, x.up, x);
  const here = []; (function walk(up) { for (const b of kids.get(up) || []) { here.push(b); walk(b.id); } })(camp.id); const by = new Map(), old = new Map(Object.entries(C.renamed || {})); for (const b of here) { if (tid(b.d) && fresh.has(tid(b.d))) mine.set(tid(b.d), b); else into(by, b.d.name.toLowerCase(), b); }      // a mark the newer version no longer has (its ids were renamed): match that bubble by name
  for (const [t, x] of fresh) if (!mine.has(t)) { const hit = [x.d.name, ...[...old].filter(([, to]) => to === t).map(([n]) => n)].map(n => by.get(n.toLowerCase())).find(l => l?.length); if (hit) mine.set(t, hit.shift()); }
  const out = [], add = [], change = [], kept = [], id = new Map([[g, camp.id]]), early = x => (x.rev || 0) <= 1 && Math.abs((x.changed || 0) - (camp.d.made || 0)) < 300000; for (const [t, x] of fresh) id.set(x.id, mine.get(t)?.id || x.id);
  for (const [t, x] of fresh) {
    const had = mine.get(t), up = id.get(x.up); if (!had) { const sibs = kids.get(up) || [], n = { ...x, up }; Object.assign(n.d, spot(sibs.map(s => s.d), up !== camp.id)); into(kids, up, n); out.push(n); add.push(x.d.name); continue; }
    const same = what(tidy('b', had.d)) === what(tidy('b', x.d)), own = had.d.src ? had.d.src.split(':')[1] !== mark(had.d) : !early(had); if (same) { if (!had.d.src) out.push({ id: had.id, d: { src: x.d.src } }); continue; } if (own) { kept.push(had.d.name); continue; }
    const d = { src: x.d.src }; for (const k of [...SAYS, 'fights', 'loot']) d[k] = x.d[k]; if (had.d.fights?.some(f => f.done)) d.fights = (x.d.fights || []).map(f => ({ ...f, ...(had.d.fights.some(o => o.done && o.name === f.name) ? { done: true } : {}) })); if (had.d.loot?.some(i => i.got)) d.loot = (x.d.loot || []).map(i => ({ ...i, got: had.d.loot.some(o => o.got && o.name === i.name) }));
    out.push({ id: had.id, d }); change.push(x.d.name);
  }
  const lines = new Map(live.filter(x => x.kind === 's').map(x => [[x.d.a, x.d.b].sort().join(), x])); for (const x of items) if (x.kind === 's') { const a = id.get(x.d.a), b = id.get(x.d.b), had = lines.get([a, b].sort().join()); if (!had) out.push({ ...x, d: { ...x.d, a, b } }); else if (early(had) && (had.d.label !== tidy('s', x.d).label || had.d.a !== a)) out.push({ id: had.id, d: { a, b, label: x.d.label } }); }
  // notes, lists and maps on the boards, by their title
  const pins = new Map(); for (const x of live) if (x.kind === 'p') into(pins, x.up, x); const swap = p => (p ? { ...p, areas: p.areas.map(a => ({ ...a, to: a.to ? id.get(a.to) || '' : '' })) } : p), says = d => JSON.stringify([d.text || '', d.dm || '', (d.items || []).map(i => i.t), d.ref || '', d.plan || 0]), used = new Set(); let boards = 0;      // two on one board may share a title: each is matched once
  for (const x of items) if (x.kind === 'p') { const up = id.get(x.up), d = { ...x.d, ...(x.d.plan ? { plan: swap(x.d.plan) } : {}) }, t = tidy('p', d), l = pins.get(up) || [], named = l.filter(p => !used.has(p) && p.d.t === t.t && (p.d.title || p.d.ref || '') === (t.title || t.ref || '')), had = named.find(p => says(tidy('p', p.d)) === says(t)) || named[0]; used.add(had); if (!had) { const low = l.reduce((y, p) => Math.max(y, p.d.y + 320), 0); out.push({ ...x, up, d: { ...d, x: 0, y: l.length ? low : d.y } }); into(pins, up, { d: { ...t, y: l.length ? low : d.y } }); boards++; } else if (early(had) && says(tidy('p', had.d)) !== says(t)) { out.push({ id: had.id, d: { text: d.text, dm: d.dm, items: d.items, plan: d.plan, pw: d.pw, ph: d.ph } }); boards++; } }
  const over = (C.removed || []).filter(n => by.get(n.toLowerCase())?.length);      // in the older version, and not in this one
  return { add, change, kept, over, boards, items: out };
}

/** A ready-made campaign as items of the story: everything new, and hidden from every player. into: put it in this bubble or campaign that's there already (inside: it's a bubble; sibs: what's in it) instead of making a campaign. */
export function fromTemplate(C, { name, who, into = null, inside = false, sibs = [] }) {
  const g = into ?? newId(), ids = new Map(C.bubbles.map(b => [b.id, newId()])), to = id => (id ? ids.get(id) || '' : ''), up = id => to(id) || g, out = into === null ? [{ id: g, kind: 'g', up: '', see: 'none', d: { name, who, from: C.slug, made: Date.now() } }] : [], kids = new Map(), pins = new Map(), loot = new Map(), many = [];
  for (const b of C.bubbles) { if (!kids.has(b.up || '')) kids.set(b.up || '', []); kids.get(b.up || '').push(b); }
  for (const i of C.items) { const where = [...new Set(i.where || [])].filter(w => ids.has(w)); if (where.length > 6 || !where.length) { many.push(i); continue; } for (const w of where) { if (!loot.has(w)) loot.set(w, []); loot.get(w).push({ name: i.name, kind: i.kind, rarity: i.rarity, ref: i.ref, ...(i.d ? { d: i.d } : {}), how: [i.how, where.length > 1 && 'It’s in one of several places.'].filter(Boolean).join(' ') }); } }
  for (const [at, list] of kids) { const taken = [...sibs], spots = at || into === null ? places(list.length, !!at) : list.map(() => { const p = spot(taken, inside); taken.push(p); return p; }); list.forEach((b, i) => out.push({ id: ids.get(b.id), kind: 'b', up: up(b.up), see: b.known && into === null ? 'all' : 'none', d: { type: b.type, name: b.name, aka: b.aka, when: b.when, tags: b.tags, color: b.color, text: b.text, secret: b.secret, read: b.read, fights: b.fights, loot: loot.get(b.id), shop: b.shop, ...spots[i] } })); }
  if (into === null) for (const [tid, id] of ids) { const o = out.find(x => x.id === id); o.d.src = `${tid}:${mark(o.d)}`; }
  const pin = (at, d) => { const p = { id: newId(), kind: 'p', up: up(at), see: 'none', d }; if (!pins.has(p.up)) pins.set(p.up, []); pins.get(p.up).push(p); out.push(p); };
  for (const m of C.maps) pin(m.up, { t: 'picture', title: m.title, dm: m.note, ...planSize(m), plan: { w: m.w, h: m.h, scale: m.scale, look: m.look, areas: m.areas.map(a => ({ ...a, to: to(a.to) })), paths: m.paths, things: m.things } });
  for (const p of C.pins) pin(p.up, { t: p.t, title: p.title, text: p.text, color: p.color, tags: p.tags, ref: p.ref, url: p.url, char: p.char, line: p.line, dm: p.dm, ...(p.t === 'bubble' ? { to: to(p.to) || p.out || '' } : {}), ...(p.t === 'picture' ? { pic: p.pic, pw: p.pw, ph: p.ph, marks: (p.marks || []).map(m => ({ x: m.x, y: m.y, label: m.label, hid: m.hid, to: to(m.to) || m.out || '' })) } : {}), items: (p.items || []).map(t => ({ t: typeof t === 'string' ? t : t.t })) });
  if (many.length) pin('', { t: 'list', title: 'Items without one fixed place', color: 'orange', items: many.map(i => ({ t: `${i.name}${i.how ? `: ${i.how}` : ''}`.slice(0, 300) })) });
  if (C.gaps.length) pin('', { t: 'note', title: 'Check these in your own copy', color: 'red', text: `This write-up is in our own words, with our own maps and read-aloud text. These parts couldn’t be confirmed:\n\n${C.gaps.map(x => `- ${x}`).join('\n')}` });
  for (const list of pins.values()) board(list);
  for (const s of C.strings) if (ids.has(s.a) && ids.has(s.b)) out.push({ id: newId(), kind: 's', up: '', see: 'none', d: { a: to(s.a), b: to(s.b), label: s.label } });
  return { id: g, items: out, ids };
}
