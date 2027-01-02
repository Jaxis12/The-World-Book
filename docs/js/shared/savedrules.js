// What people save besides characters (the story, notes, bookmarks, settings), and who may see what.
// No page code in here: the Worker (cloud/worker.js) uses this same file to decide what each person is sent, and Node can test it.
//
// Everything is an item: { id, owner, kind, up, see, rev, changed, d }
//   owner  0 is the DM, otherwise a player's number. Only the owner can change an item. Kind n is the exception: it belongs to the character's player, and the DM can change it too.
//   kind   b bubble   p something pinned to a board   s a string   m bookmark   k colour names and the story's title   c settings   g a campaign (the DM's)   i something sent to a character   n how a character is right now (Hit Points, slots…)   r a fight that's running
//   up     the bubble it's in: '' is the front of the first campaign, a campaign's id the front of that one, '~' a loose note that isn't pinned anywhere
//   see    'none' the owner only, 'all' everyone in that campaign, 'dm' the owner and the DM, or a list of player numbers
//   d      the rest, cleaned by tidy()
// Places: x, y and r of a bubble are fractions of the bubble it's in. x, y, w and h of a pin are in pixels on its board.
export const KINDS = ['b', 'p', 's', 'm', 'k', 'c', 'g', 'i', 'n', 'r', 'a'];
export const TYPES = { place: 'Place', person: 'Person', group: 'Group', event: 'Event', item: 'Item', quest: 'Quest', lore: 'Lore' };
export const COLORS = { parchment: '#f0dfb8', yellow: '#f7dc6f', orange: '#f3b36b', red: '#e8938a', pink: '#f0b3cf', purple: '#cdb4ea', blue: '#a9c8ef', teal: '#9fd8d0', green: '#b5d99c', grey: '#cfcac0' };
export const PINS = { note: 'Sticky note', list: 'Checklist', picture: 'Picture or map', sheet: 'Character sheet', creature: 'Monster or NPC', spell: 'Spell', music: 'Music', link: 'Web link', bubble: 'Another bubble' };
const LONG = 20000;

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const num = (v, lo, hi, d) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const one = (v, from, d) => (Object.hasOwn(from, v) ? v : d);
const idOk = v => typeof v === 'string' && /^[a-z0-9]{1,24}$/.test(v);
const list = (v, n, f) => (Array.isArray(v) ? v.slice(0, n).map(f).filter(Boolean) : []);
const some = (k, l) => (l.length ? { [k]: l } : {});
export const tagList = v => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[,\n]/)).map(t => String(t).trim().replace(/^#/, '').slice(0, 30)).filter(Boolean))].slice(0, 12);
/** Only web addresses: no scripts, no files. */
export const webLink = v => { try { const u = new URL(String(v).trim()); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href.slice(0, 1000) : ''; } catch { return ''; } };

/** Who's in a campaign: null is everyone with a code, otherwise a list of player numbers. */
/** A campaign's level, when the DM has set one. */
const lv = d => (whole(d?.lv, 20) ? { lv: whole(d.lv, 20) } : {});
const people = v => (Array.isArray(v) ? [...new Set(v.filter(n => Number.isInteger(n) && n > 0))].slice(0, 100) : null);
const refOk = v => str(v, 90).toLowerCase().replace(/[^a-z0-9-]/g, '');
/** A fight that can happen in a bubble. hp, ac and cr are only kept when they differ from the creature's own, or it has no page. */
const fight = f => f && typeof f === 'object' && { name: str(f.name, 80), note: str(f.note, 4000), party: num(f.party, 0, 30, 0), done: f.done === true, ...(f.real && typeof f.real === 'object' ? { real: clock(f.real) } : {}),
  foes: list(f.foes, 40, x => x && typeof x === 'object' && (x.ref || x.name) && { ref: refOk(x.ref), name: str(x.name, 80), n: Math.round(num(x.n, 1, 500, 1)), hp: Math.round(num(x.hp, 0, 99999, 0)), ac: Math.round(num(x.ac, 0, 99, 0)), cr: str(x.cr, 5) }) };
/** What goes along with a thing somebody made (D&D's items/made.js): its own numbers, its picture, and that there's writing on it (wr). Never the words or their language: those are an item of their own that only its readers are sent. Null when there's nothing. */
export const madeOf = m => { if (!m || typeof m !== 'object' || Array.isArray(m)) return null; const w = m.w, a = m.a, c = m.ch, o = {
  ...(idOk(m.id) ? { id: m.id } : {}), ...(idOk(m.pic) ? { pic: m.pic } : {}), ...(num(m.lb, 0, 1e5, 0) ? { lb: num(m.lb, 0, 1e5, 0) } : {}), ...(Math.round(num(m.plus, 0, 3, 0)) ? { plus: Math.round(num(m.plus, 0, 3, 0)) } : {}), ...(idOk(m.wr) ? { wr: m.wr, ...(m.sign ? { sign: str(m.sign, 200) } : {}) } : {}),
  ...(w && typeof w === 'object' && /^(\d{1,2}d\d{1,3}|\d{1,3})$/.test(w.dmg) ? { w: { dmg: w.dmg, type: str(w.type, 20), props: list(w.props, 12, p => str(p, 30)), cat: w.cat === 'simple' ? 'simple' : 'martial', ...(w.mastery ? { mastery: str(w.mastery, 20) } : {}), ...(/^\d{1,2}d\d{1,3}$/.test(w.vers) ? { vers: w.vers } : {}), ...(w.ranged ? { ranged: true } : {}), ...(/^\d{1,4}\/\d{1,4}$/.test(w.range) ? { range: w.range } : {}) } } : {}),
  ...(a && typeof a === 'object' && ['light', 'medium', 'heavy', 'shield'].includes(a.kind) ? { a: { kind: a.kind, base: Math.round(num(a.base, 1, 30, 10)), dex: Math.round(num(a.dex, 0, 99, 0)), ...(num(a.str, 0, 30, 0) ? { str: Math.round(num(a.str, 0, 30, 0)) } : {}), ...(a.noisy ? { noisy: true } : {}) } } : {}),
  ...(c && typeof c === 'object' && num(c.max, 0, 200, 0) >= 1 ? { ch: { max: Math.round(num(c.max, 1, 200, 1)), back: /^(all|\d*d\d+([+-]\d+)?|\d+)$/.test(c.back) ? c.back : '', when: one(c.when, { dawn: 1, dusk: 1, midnight: 1 }, '') } } : {}) }; return Object.keys(o).length ? o : null; };
/** Something from the item library, or like it. */
const thing = i => ({ name: str(i.name, 120), kind: str(i.kind, 80), rarity: str(i.rarity, 40), ...(num(i.gp, 0, 1e8, 0) ? { gp: num(i.gp, 0, 1e8, 0) } : {}), ...(i.attune ? { attune: typeof i.attune === 'string' ? i.attune.slice(0, 120) : true } : {}), ...(i.d ? { d: str(i.d, 3000) } : {}), ...(i.m && madeOf(i.m) ? { m: madeOf(i.m) } : {}) });
/** Something to be found in a bubble. ref is its place in the item library. */
const found = i => i && typeof i === 'object' && i.name && { ...thing(i), how: str(i.how, 1000), ref: refOk(i.ref), n: Math.round(num(i.n, 1, 9999, 1)), got: i.got === true };
/** A shop in a bubble. n: how many are left, 0 for plenty. open: players who see the bubble see what's for sale. */
const shop = s => ({ name: str(s.name, 80), note: str(s.note, 2000), open: s.open === true, stock: list(s.stock, 200, i => i && typeof i === 'object' && i.name && { ...thing(i), n: Math.round(num(i.n, 0, 9999, 0)), ...(i.hid ? { hid: true } : {}), ...(i.out ? { out: true } : {}) }) });
/** A map the site draws itself, from rooms, ways between them and things, all measured in squares. */
export const LOOKS = { dungeon: 'Dungeon', building: 'Building', cave: 'Cave', town: 'Town', wild: 'Land' };
/** How long fights really took, kept on the fight once it's over. */
const clock = r => Object.fromEntries(['rounds', 'ms', 'foeMs', 'foeTurns', 'pcMs', 'pcTurns'].map(k => [k, Math.round(num(r[k], 0, 1e9, 0))]));
/** Things that are counted, by name. Nothing is kept for a zero. */
const counts = (o, ok = /\S/) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => k.length <= 100 && ok.test(k) && Number.isFinite(v) && Math.round(v) > 0).slice(0, 150).map(([k, v]) => [k, Math.min(9999, Math.round(v))]));
const names = v => [...new Set(list(v, 20, x => str(x, 40)))], whole = (v, hi) => Math.round(num(v, 0, hi, 0));
const box = (o, w, h) => ({ x: num(o.x, 0, w, 0), y: num(o.y, 0, h, 0), w: num(o.w, 0.2, w, 1), h: num(o.h, 0.2, h, 1) });
const plan = p => { const w = num(p.w, 6, 120, 30), h = num(p.h, 6, 120, 20);
  return { w, h, scale: str(p.scale, 40), look: one(p.look, LOOKS, 'dungeon'),
    areas: list(p.areas, 150, a => a && typeof a === 'object' && { n: str(String(a.n ?? ''), 6), name: str(a.name, 80), ...box(a, w, h), shape: one(a.shape, { rect: 1, round: 1, cave: 1, point: 1 }, 'rect'), to: idOk(a.to) ? a.to : '' }),
    paths: list(p.paths, 250, x => x && typeof x === 'object' && { a: str(String(x.a ?? ''), 6), b: str(String(x.b ?? ''), 6), kind: str(x.kind, 10).replace(/[^a-z]/g, '') || 'open' }),
    things: list(p.things, 300, t => t && typeof t === 'object' && { kind: str(t.kind, 10).replace(/[^a-z]/g, ''), ...box(t, w, h) }) }; };

const SHAPE = {
  b: d => ({ type: one(d.type, TYPES, 'place'), name: str(d.name, 80), aka: str(d.aka, 200), text: str(d.text, LONG), secret: str(d.secret, LONG), color: one(d.color, COLORS, ''), tags: tagList(d.tags), when: str(d.when, 40), face: idOk(d.face) ? d.face : '',
    ...(d.src ? { src: str(d.src, 60).replace(/[^a-z0-9:-]/g, '') } : {}), ...(d.read ? { read: str(d.read, 6000) } : {}), ...(d.tables?.length ? { tables: list(d.tables, 30, s => str(s, 160)) } : {}), ...(d.purse && typeof d.purse === 'object' ? { purse: { cp: Math.round(num(d.purse.cp ?? num(d.purse.gp, 0, 1e9, 0) * 100, 0, 1e11, 0)), items: list(d.purse.items, 200, x => x && x.n && { n: str(x.n, 120), q: Math.round(num(x.q, 1, 9999, 1)), note: str(x.note, 200) }), log: list(d.purse.log, 100, s => str(s, 300)) } } : {}), ...(d.fights?.length ? { fights: list(d.fights, 20, fight) } : {}), ...(d.loot?.length ? { loot: list(d.loot, 80, found) } : {}), ...(d.shop && typeof d.shop === 'object' ? { shop: shop(d.shop) } : {}), ...(d.party === true ? { party: true } : {}),
    x: num(d.x, -60, 60, 0), y: num(d.y, -60, 60, 0), r: num(d.r, 0.03, 0.9, 0.22) }),
  p: d => {
    const t = one(d.t, PINS, 'note');
    return { t, title: str(d.title, 120), text: str(d.text, LONG), color: one(d.color, COLORS, ''), tags: tagList(d.tags), when: str(d.when, 40),
      x: num(d.x, -1e5, 1e5, 0), y: num(d.y, -1e5, 1e5, 0), w: d.w ? num(d.w, 120, 1600, 0) : 0, h: d.h ? num(d.h, 60, 1600, 0) : 0, z: num(d.z, 0, 1e9, 0),
      ...(t === 'picture' ? { pic: idOk(d.pic) ? d.pic : '', pw: num(d.pw, 1, 20000, 4), ph: num(d.ph, 1, 20000, 3), marks: list(d.marks, 200, m => m && { x: num(m.x, 0, 1, 0.5), y: num(m.y, 0, 1, 0.5), to: idOk(m.to) ? m.to : '', label: str(m.label, 80), hid: m.hid === true }), ...(d.plan && typeof d.plan === 'object' ? { plan: plan(d.plan) } : {}), ...(d.dm ? { dm: str(d.dm, 4000) } : {}) } : {}),
      ...(t === 'list' ? { items: list(d.items, 200, i => i && { t: str(i.t, 300), done: i.done === true }) } : {}),
      ...(t === 'sheet' ? { char: idOk(d.char) ? d.char : '', line: str(d.line, 120) } : {}),
      ...(t === 'creature' || t === 'spell' ? { ref: refOk(d.ref) } : {}),
      ...(t === 'music' || t === 'link' ? { url: webLink(d.url) } : {}),
      ...(t === 'bubble' ? { to: idOk(d.to) ? d.to : '' } : {}), ...(idOk(d.camp) ? { camp: d.camp } : {}) };
  },
  s: d => ({ a: idOk(d.a) ? d.a : '', b: idOk(d.b) ? d.b : '', label: str(d.label, 60), color: one(d.color, COLORS, '') }),
  m: d => ({ t: one(d.t, { spell: 1, creature: 1, book: 1, bubble: 1, class: 1, subclass: 1, species: 1, background: 1, feat: 1, item: 1 }, 'spell'), ref: str(d.ref, 90), name: str(d.name, 90), folder: str(d.folder, 40), note: str(d.note, 2000) }),
  i: d => ({ ...thing(d), to: idOk(d.to) ? d.to : '', n: Math.round(num(d.n, 1, 9999, 1)), from: str(d.from, 120), paid: num(d.paid, 0, 1e8, 0), note: str(d.note, 300), ...(num(d.cp ?? num(d.coins, 0, 1e8, 0) * 100, 0, 1e10, 0) ? { cp: Math.round(num(d.cp ?? num(d.coins, 0, 1e8, 0) * 100, 0, 1e10, 0)) } : {}), ...(d.real && typeof d.real === 'object' && d.real.name ? { real: thing(d.real), known: d.known === true } : {}), ...(d.un ? { un: true } : {}), ...(d.priv ? { priv: true } : {}) }),
  // how: how hurt they look (looks()), the only thing about their health the rest of the party gets. dmg: Hit Points lost, so a higher maximum counts at once. more: added to the maximum for now. slots, used, chg, hd: how many are spent. init: what they rolled in fight f. end: the turn they say they've finished. ask: what they want to do in a fight, until the DM says yes or no; told: the DM's last answers.
  n: d => ({ to: idOk(d.to) ? d.to : '', dmg: whole(d.dmg, 9999), temp: whole(d.temp, 9999), more: Math.round(num(d.more, -999, 999, 0)), pact: whole(d.pact, 20), tired: whole(d.tired, 6), ok: whole(d.ok, 3), bad: whole(d.bad, 3), insp: d.insp === true, ...(d.how ? { how: whole(d.how, 3) } : {}), conc: str(d.conc, 80), conds: names(d.conds),
    slots: counts(d.slots, /^[1-9]$/), used: counts(d.used), chg: counts(d.chg, /^[a-z0-9]{1,24}$/), hd: counts(d.hd, /^\d{1,2}$/), ...(d.init && idOk(d.init.f) ? { init: { f: d.init.f, v: Math.round(num(d.init.v, -50, 99, 0)) } } : {}), ...(d.end ? { end: str(d.end, 60) } : {}),
    ...some('ask', list(d.ask, 8, x => x && typeof x === 'object' && idOk(x.id) && { id: x.id, k: one(x.k, { cast: 1, item: 1, slot: 1, pact: 1, use: 1, chg: 1, say: 1 }, 'say'), n: str(x.n, 120), v: str(x.v, 10), say: str(x.say, 200) })), ...some('told', list(d.told, 5, x => x && typeof x === 'object' && idOk(x.id) && { id: x.id, ok: x.ok === true, say: str(x.say, 200), why: str(x.why, 200) })) }),
  // as: what players call it, when that isn't its name. hid: players don't know it's there. kin: each creature of that kind, with d Hit Points lost and its conditions c.
  r: d => ({ name: str(d.name, 80), from: idOk(d.from) ? d.from : '', at: whole(d.at, 99), on: d.on === true, round: Math.max(1, whole(d.round, 999)), turn: idOk(d.turn) ? d.turn : '', since: num(d.since, 0, 1e15, 0), began: num(d.began, 0, 1e15, 0), held: num(d.held, 0, 1e15, 0), clock: clock(d.clock || {}),
    list: list(d.list, 120, x => x && typeof x === 'object' && idOk(x.id) && { id: x.id, t: one(x.t, { foe: 1, pc: 1 }, 'foe'), name: str(x.name, 80), as: str(x.as, 80), ref: refOk(x.ref), char: idOk(x.char) ? x.char : '', init: Number.isFinite(x.init) ? Math.round(num(x.init, -50, 99, 0)) : null, mod: Math.round(num(x.mod, -20, 50, 0)), hid: x.hid === true, ac: whole(x.ac, 99), hp: whole(x.hp, 99999), xp: whole(x.xp, 1e6), note: str(x.note, 500),
      kin: list(x.kin, 500, k => k && typeof k === 'object' && { d: whole(k.d, 99999), ...(k.t ? { t: whole(k.t, 9999) } : {}), ...(k.c?.length ? { c: names(k.c) } : {}) }) }) }),
  g: d => ({ name: str(d.name, 60) || 'A campaign', who: people(d.who) || [], from: str(d.from, 40), made: num(d.made, 0, 1e15, 0), over: d.over === true, ...lv(d), ...(Number.isInteger(d.dm) && d.dm > 0 ? { dm: d.dm, ...(d.seat === true ? { seat: true } : {}) } : {}), ...(Number.isInteger(d.by) && d.by > 0 ? { by: d.by } : {}), ...(d.snap && typeof d.snap === 'object' ? { snap: { at: num(d.snap.at, 0, 1e15, 0), seen: list(d.snap.seen, 3000, x => (idOk(x) ? x : '')), done: list(d.snap.done, 3000, x => str(x, 40)), lv: Math.round(num(d.snap.lv, 0, 20, 0)), purse: str(d.snap.purse, 300) } } : {}) }),      // snap: where things stood at the last session write-up      // dm: the player who runs it; seat: the DM plays in it
  k: d => ({ title: str(d.title, 60), ...lv(d), ...(people(d.who) ? { who: people(d.who) } : {}), names: Object.fromEntries(Object.keys(COLORS).filter(c => str(d.names?.[c], 40)).map(c => [c, str(d.names[c], 40)])) }),
  a: d => ({ ...plain(d, 0), g: str(d.g, 24).replace(/[^a-z0-9-]/g, ''), t: str(d.t, 24).replace(/[^a-z0-9-]/g, '') }),
  c: d => Object.fromEntries(Object.entries(d).filter(([k, v]) => /^[a-z]{1,20}$/.test(k) && (v === null || typeof v === 'string')).map(([k, v]) => [k, v === null ? null : v.slice(0, 30000)])),
};
/** Another game's saved things (kind 'a': g is the game, t what it is): plain data only, every name and text kept short. Its own pages check the rest. */
const plain = (v, deep) => (deep > 7 ? null : typeof v === 'string' ? v.slice(0, LONG) : typeof v === 'number' ? (Number.isFinite(v) ? v : 0) : typeof v === 'boolean' || v === null ? v
  : Array.isArray(v) ? v.slice(0, 600).map(x => plain(x, deep + 1)) : typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => /^[A-Za-z0-9_:-]{1,40}$/.test(k)).slice(0, 300).map(([k, x]) => [k, plain(x, deep + 1)])) : null);
/** Who sees another game's thing: like tidySee, and anyone may name the people, the DM (0) too. */
export const seeOf = v => (v === 'all' || v === 'dm' ? v : Array.isArray(v) ? [...new Set(v.filter(n => Number.isInteger(n) && n >= 0))].slice(0, 100) : 'none');
/** The safe version of what's in an item, whatever was saved. */
export const tidy = (kind, d) => (SHAPE[kind] || (() => ({})))(d && typeof d === 'object' ? d : {});
export const tidySee = (v, dm = true) => (v === 'all' || (!dm && v === 'dm') ? v : dm && Array.isArray(v) ? [...new Set(v.filter(n => Number.isInteger(n) && n > 0))].slice(0, 100) : 'none');

/** Things about a bubble that go to nobody but the one who made it. */
const PRIVATE = ['secret', 'read', 'fights', 'loot', 'src', 'tables'];
/** What lies in the middle of a D&D campaign's table and what's said about it (worlds/dnd/items/middle.js), and what its party keeps together (js/together/keep.js): 'all' means everybody in that campaign (d.camp), and only from somebody who's in it. */
const MIDDLE = ['mid', 'say', 'chk', 'tg-thing', 'tg-word', 'tg-string', 'tg-hand', 'tg-mark', 'tg-days', 'tg-event', 'tg-next', 'tg-coming', 'tg-uses'], middle = it => it.kind === 'a' && it.see === 'all' && it.d?.g === 'dnd' && MIDDLE.includes(it.d.t);
/** The items people made that the DM took out of the DIY zone: only their makers and the DM still see them. */
const shutOut = items => { const out = new Set(); for (const it of items) if (it.kind === 'a' && it.owner === 0 && !it.gone && (it.raw === undefined || it.raw.includes('"shut"')) && it.d?.g === 'dnd' && it.d.t === 'shut') for (const id of Array.isArray(it.d.ids) ? it.d.ids : []) out.add(id); return out; };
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
 *  - The DM's tags stay with the DM: “villain” or “weretiger” on a friendly face would give it away.
 *  - The owner's private notes, the words to read out, fights, items to find, colour names, bookmarks and settings go to nobody else.
 *  - What a character has left goes to its player and the DM. A running fight shows players who's there and how they look, never a number.
 *  - Something sent unidentified only says what it looks like, until the DM says what it is.
 *  - A campaign, and all that's in it, is only for the players in it. The first campaign ('') has everyone, unless the DM chose.
 * items: every item, deleted ones too ({gone}), because they say what was inside what.
 */
export function viewFor(items, who, { lite = false } = {}) {
  const by = new Map(), bubble = new Map(), camps = new Map(), out = [], moved = [];
  for (const it of items) by.set(it.id, it);
  // the campaigns this person is in
  let first = true; if (who !== 0) for (const it of by.values()) if (it.kind === 'k' && it.owner === 0 && !it.gone) { const w = tidy('k', it.d).who; first = !w || w.includes(who); }
  for (const it of by.values()) if (it.kind === 'g' && it.owner === 0 && !it.gone && (who === 0 || people(it.d.who)?.includes(who))) camps.set(it.id, it);
  const front = up => (up === '' ? first : camps.has(up)), roots = new Map(), shut = who === 0 ? new Set() : shutOut(by.values());
  const plays = (camp, n) => { if (n === 0) return true; if (camp !== 'main') return !!people(by.get(camp)?.d.who)?.includes(n); const k = [...by.values()].find(i => i.kind === 'k' && i.owner === 0 && !i.gone), w = k && tidy('k', k.d).who; return !w || w.includes(n); };
  const shows = it => it.owner === who || (middle(it) ? (it.d.camp === 'main' ? first : camps.has(it.d.camp)) && plays(it.d.camp, it.owner) : sees(it, who) && !shut.has(it.id));
  /** The campaign something is in, whoever can see it. */
  const rootOf = up => { const path = []; let at = up; while (at && at !== '~' && !roots.has(at)) { const b = by.get(at); if (!b || b.kind === 'g' || path.includes(at)) break; path.push(at); at = b.up; } const g = by.get(at), r = roots.get(at) ?? (at === '~' ? '~' : g?.kind === 'g' && !g.gone ? at : ''); for (const p of path) roots.set(p, r); return r; };
  const inIt = it => it.owner === who || it.up === '~' || front(rootOf(it.up)), lost = first ? '' : [...camps.keys()][0] || '';      // your own things are never lost: they come along to a campaign you're in
  for (const it of by.values()) if (!it.gone && it.kind === 'b' && sees(it, who) && inIt(it)) bubble.set(it.id, it);
  const home = up => { const seen = new Set(); while (up && up !== '~' && !bubble.has(up) && !camps.has(up)) { if (seen.has(up)) return lost; seen.add(up); up = by.get(up)?.up || ''; } return !up || up === '~' ? lost : up; };
  // a loop of bubbles inside each other: one of them comes out
  const done = new Set(), loops = id => { const seen = new Set([id]); let at = home(bubble.get(id).up); while (bubble.has(at) && !seen.has(at) && !done.has(at)) { seen.add(at); at = home(bubble.get(at).up); } if (at !== id && !seen.has(at)) for (const x of seen) done.add(x); return at === id; };
  const loose = new Set(); for (const id of bubble.keys()) if (!done.has(id) && loops(id)) { const ring = []; let at = id; do { ring.push(at); at = home(bubble.get(at).up); } while (at !== id); loose.add(ring.sort()[0]); }
  const give = (it, up, d) => { const mine = it.owner === who; out.push({ id: it.id, owner: it.owner, kind: it.kind, up, ...(mine || who === 0 ? { see: it.see } : {}), rev: it.rev, changed: it.changed, d }); return out[out.length - 1]; };
  const shown = new Set(bubble.keys()), whole = (it, up) => lite && it.owner === who && up === it.up;      // lite: your own things that need no change are named, and the Worker sends them as they were saved
  for (const it of bubble.values()) {
    const up = loose.has(it.id) ? lost : home(it.up), d = whole(it, up) ? null : tidy('b', it.d); if (it.owner !== who) { for (const k of PRIVATE) delete d[k]; if (it.owner === 0) d.tags = []; if (d.shop) { if (d.shop.open) d.shop = { name: d.shop.name, open: true, stock: d.shop.stock.filter(x => !x.hid).map(({ d: text, m: made, ...x }) => x) }; else delete d.shop; } }
    const got = give(it, up, d); if (up !== it.up) moved.push(got);
  }
  const kids = {}, went = new Set(moved); if (moved.length) for (const b of out) if (!went.has(b)) (kids[b.up] ||= []).push(b.d || by.get(b.id).d);
  for (const b of moved) { Object.assign(b.d, spot(kids[b.up] || [], bubble.has(b.up))); (kids[b.up] ||= []).push(b.d); }
  for (const it of by.values()) {
    if (it.gone || it.kind !== 'p' || !sees(it, who)) continue;
    const mine = it.owner === who, ok = it.up === '~' || bubble.has(it.up) || front(it.up);
    if (!ok && !mine) continue; const up = ok ? it.up : home(it.up); if (whole(it, up)) { give(it, up, null); shown.add(it.id); continue; }
    const d = tidy('p', it.d);
    if (d.t === 'bubble' && !bubble.has(d.to) && !mine) continue;
    if (d.marks) d.marks = d.marks.filter(m => mine || (!m.hid && (!m.to || bubble.has(m.to)))).map(m => (mine ? m : { x: m.x, y: m.y, to: m.to, label: m.label }));
    if (!mine) { delete d.dm; if (it.owner === 0) d.tags = []; if (d.plan) d.plan = openPlan(d.plan, bubble); }
    give(it, up, d); shown.add(it.id);
  }
  for (const it of by.values()) {
    if (it.gone) continue;
    if (it.kind === 's' && sees(it, who)) { if (shown.has(it.d.a) && shown.has(it.d.b) && it.d.a !== it.d.b) give(it, it.up, whole(it, it.up) ? null : tidy('s', it.d)); }
    if (it.kind === 'i' && sees(it, who)) { const up = it.owner === who ? it.up : '~', d = whole(it, up) ? null : tidy('i', it.d); if (d && it.owner !== who && d.real && !d.known) { delete d.real; delete d.known; d.un = true; } give(it, up, d); }
    if (it.kind === 'n' && (it.owner === who || who === 0)) give(it, '~', whole(it, '~') ? null : tidy('n', it.d));
    if (it.kind === 'r' && sees(it, who) && (it.owner === who || front(rootOf(it.up)))) give(it, it.up, whole(it, it.up) ? null : it.owner === who ? tidy('r', it.d) : it.d.open ? it.d : openFight(tidy('r', it.d)));      // open: a player's device has it the way they see it already
    if (it.kind === 'a' && shows(it)) give(it, '', whole(it, '') ? null : tidy('a', it.d));
    if (it.kind === 'm' || it.kind === 'c') { if (it.owner === who) give(it, '', whole(it, '') ? null : tidy(it.kind, it.d)); }
    if (it.kind === 'k') { const d = tidy('k', it.d); if (it.owner === who) give(it, '', d); else if (it.owner === 0 && (d.title || d.lv || !first)) give(it, '', { title: first ? d.title : '', names: {}, ...(first ? lv(d) : { who: [] }) }); }
    if (it.kind === 'g' && camps.has(it.id)) { const d = tidy('g', it.d); give(it, '', who === 0 ? d : { name: d.name, over: d.over, who: [who], ...lv(d), ...(d.by ? { by: d.by } : {}) }); }
  }
  return out;
}
/** The campaign (its g item's id) each story item is in, following up: '' for the first campaign or none. A string is where the bubble at its first end is. */
export function rootsOf(items) {
  const by = new Map(), out = new Map(); for (const it of items) by.set(it.id, it);
  const find = id => { const path = []; let at = id; while (at && !out.has(at)) { const it = by.get(at); if (!it || it.kind === 'g' || path.includes(at)) break; path.push(at); at = it.up; } const g = out.has(at) ? out.get(at) : by.get(at)?.kind === 'g' ? at : ''; for (const p of path) out.set(p, g); return g; };
  for (const it of by.values()) if (it.kind !== 'g' && it.kind !== 's') find(it.id);
  for (const it of by.values()) if (it.kind === 's') { const a = it.d?.a; out.set(it.id, by.get(a)?.kind === 'g' ? a : out.get(a) ?? ''); } return out;
}
/**
 * Who runs which campaign. A campaign's Settings and players name a player as its DM (g.d.dm, who must play in it): they see and change all of it
 * as the DM would, and nothing of the others. When the DM also ticks that they play in it (g.d.seat), the DM sees it as a player does.
 * dmOf: the campaigns this player runs. seat: the campaigns the DM plays in.
 * A campaign a player made themself (g.d.by) works the same: the Worker saves it as the DM's, with its maker as the one who runs it.
 */
export function rolesOf(items, who) {
  const dmOf = new Set(), seat = new Set();
  for (const it of items) if (it.kind === 'g' && it.owner === 0 && !it.gone) { const d = tidy('g', it.d); if (who > 0 && d.dm === who && d.who.includes(who)) dmOf.add(it.id); if (who === 0 && d.dm && d.seat) seat.add(it.id); }
  return { dmOf, seat };
}
/**
 * viewFor() with the campaign roles. For a player who runs a campaign, what's in it that's the DM's (owner 0) comes as theirs, so they see and
 * change it whole, and what players shared with the DM comes to them; what characters have left, for those who play there.
 * In a campaign a player made, being named in it isn't enough for that: only the characters their players put in it (opts.chars, their ids; the Worker looks them up).
 * For the DM sitting in a campaign as a player, what's in it is nobody's (owner -1): they see only what the players see.
 */
export function viewAs(items, who, opts = {}) {
  const list = [...items], { dmOf, seat } = rolesOf(list, who); if (!dmOf.size && !seat.size) return viewFor(list, who, opts);
  const root = rootsOf(list), by = new Map(list.map(i => [i.id, i])), plays = new Set([...dmOf].flatMap(g => { const d = tidy('g', by.get(g).d); return d.by ? [] : d.who; })), as = (it, o) => Object.create(it, Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v, enumerable: true }])));
  const out = viewFor(list.map(it => {
    if (it.kind === 'g' || it.gone) return it; const g = root.get(it.id) || '';
    if (who > 0 && it.kind === 'n') return it.owner !== who && (plays.has(it.owner) || opts.chars?.has(it.d.to)) ? as(it, { owner: who }) : it;
    if (who > 0 && dmOf.has(g)) return it.owner === 0 ? as(it, { owner: who }) : it.see === 'dm' ? as(it, { see: [who] }) : it;
    if (who === 0 && seat.has(g)) return it.owner === 0 ? as(it, { owner: -1 }) : it.see === 'dm' ? as(it, { see: 'none' }) : it;
    return it;
  }), who, opts);
  for (const i of out) if (i.kind === 'g' && dmOf.has(i.id)) i.d = tidy('g', by.get(i.id).d);      // its whole settings, to the one who runs it
  return out;
}

/** How hurt something looks: 0 fine, 1 hurt, 2 badly hurt (half its Hit Points or less), 3 down. */
export const looks = (lost, hp) => (!hp ? 0 : lost >= hp ? 3 : lost * 2 >= hp ? 2 : lost ? 1 : 0);

/** What the Hall of Legends says about a character: how they left, and words to remember them by. Null if they're still playing. */
export const tidyLegend = l => (l && typeof l === 'object' && !Array.isArray(l) ? { how: l.how === 'retired' ? 'retired' : 'fallen', at: num(l.at, 0, 1e15, 0), when: str(l.when, 60), where: str(l.where, 80), line: str(l.line, 160), player: str(l.player, 40), ...lv(l), by: str(l.by, 120), end: str(l.end, 400), gear: str(l.gear, 2000), words: str(l.words, 6000), pic: idOk(l.pic) ? l.pic : '' } : null);
/**
 * A character as the others at the table may see it: what they can do, never how many Hit Points they have.
 * Left out: Hit Points, gold, backstory and notes, where things came from, what's marked private, and what an unidentified thing says.
 */
export function openChar(data) {
  const l = tidyLegend(data?.character?.legend), c = atLevel(data?.character || {}, l?.lv), out = { id: c.id }; for (const k of ['v', 'name', 'level', 'cls', 'subclass', 'multi', 'background', 'species', 'lineage', 'size', 'picks', 'camp']) if (c[k] !== undefined) out[k] = c[k];
  const part = (o, keys) => Object.fromEntries(keys.filter(k => o?.[k] !== undefined).map(k => [k, o[k]]));
  Object.assign(out, { scores: part(c.scores, ['method', 'base']), gear: part(c.gear, ['cls', 'bg', 'bought', 'found', 'out']), adj: part(c.adj, ['ac', 'init', 'speed']), details: part(c.details, ['pronouns', 'looks']), look: part(c.look, ['mini']) });
  const bag = (Array.isArray(c.bag) ? c.bag : []).filter(x => x && typeof x === 'object' && !x.priv).map((x, i) => ({ id: `x${i}`, ...part(x, ['n', 'q', 'k', 'r', 'at', 'on', 'use', 'un', 'ch', 'base', 'pick']), ...(x.un ? {} : part(x, ['d', 'm'])) })); if (bag.length) out.bag = bag;
  if (l) out.legend = l; return { character: out, ...(data?.pack ? { pack: data.pack } : {}) };
}
/** The campaigns whose party this player may look at: those where the DM shows them a party bubble. Maps 'main' or the campaign's id to who plays there (null: everyone). */
export function partiesOf(items, who) {
  const by = new Map(), out = new Map(), show = []; let first = null; for (const it of items) { by.set(it.id, it); if (it.gone || it.owner !== 0) continue; if (it.kind === 'k') first = tidy('k', it.d).who || null; else if (it.kind === 'b' && sees(it, who) && (it.raw === undefined || it.raw.includes('"party":true')) && it.d?.party === true) show.push(it); }
  for (const b of show) { const seen = new Set(); let at = b.up; while (at && !seen.has(at) && by.get(at)?.kind === 'b') { seen.add(at); at = by.get(at).up; } if (at === '~') continue; const g = by.get(at), camp = g?.kind === 'g' && !g.gone && g.owner === 0 ? g.id : '', in_ = camp ? people(g.d.who) || [] : first; if (!in_ || in_.includes(who)) out.set(camp || 'main', in_); }
  return out;
}
/**
 * The campaign whose level holds for a character: { id, name, lv }, or null when nothing does. owner: its player's number.
 * That's the campaign the character plays in. One that isn't in any counts for all of its player's campaigns, so the highest level holds, and none if one of them has no level.
 */
export function levelOf(items, ch, owner) {
  if (!owner || !ch || ch.legend) return null; let main = { id: '', name: '', lv: 0 }, out = false; const mine = [];
  for (const it of items) {
    if (it.gone || it.owner !== 0) continue; if (it.kind === 'k') { const d = tidy('k', it.d); main = { id: '', name: d.title, lv: d.lv || 0 }; out = !!d.who && !d.who.includes(owner); }
    else if (it.kind === 'g') { const d = tidy('g', it.d); if (d.who.includes(owner)) mine.push({ id: it.id, name: d.name, lv: d.lv || 0, over: d.over, by: d.by }); }
  }
  const at = ch.camp === 'main' ? (out ? null : main) : ch.camp && mine.find(c => c.id === ch.camp), dms = mine.filter(c => !c.by), all = at ? [at] : [...dms.filter(c => !c.over), ...(!out && (main.lv || !dms.length) ? [main] : [])];      // a campaign another player made only counts for characters that were put in it
  return all.length && all.every(c => c.lv) ? all.reduce((a, b) => (b.lv > a.lv ? b : a)) : null;
}
/** The character as it plays at a level: a copy when it has more than that, with what it gained last left out. Only for showing and playing, never for saving. */
export function atLevel(ch, top) {
  if (!top || !(ch?.level > top)) return ch; const multi = Array.isArray(ch.multi) ? ch.multi : []; let left = Math.max(0, top - Math.max(1, ch.level - multi.reduce((a, m) => a + (Number(m.level) || 0), 0)));
  return { ...ch, level: top, multi: multi.flatMap(m => { const l = Math.min(left, Number(m.level) || 0); left -= l; return l > 0 ? [{ ...m, level: l }] : []; }) };
}
/** Who plays in a campaign: the characters put in it, and for a player with none there, the ones they haven't put anywhere. key: 'main' or its id. all: [{ owner, ch }] */
export function crewOf(all, key, in_) {
  const list = all.filter(x => x.owner && !x.ch.legend && (!in_ || in_.includes(x.owner))), at = list.filter(x => x.ch.camp === key); return [...at, ...list.filter(x => !x.ch.camp && !at.some(y => y.owner === x.owner))];
}
/** A running fight as players see it: no numbers, no notes, and nothing about what they don't know is there. */
function openFight(d) {
  // while something hidden has its turn, it looks as if the one before it is still busy
  let i = d.list.findIndex(x => x.id === d.turn), round = d.round, turn = d.turn; if (d.list[i]?.hid) { turn = ''; for (let n = 1; n < d.list.length; n++) { if (--i < 0) { if (round === 1) break; round--; i = d.list.length - 1; } if (!d.list[i].hid && d.list[i].init !== null) { turn = d.list[i].id; break; } } if (!turn) round = 1; }
  return { open: true, name: '', on: d.on, round, turn, since: d.since, began: d.began, held: d.held,
    list: d.list.filter(x => !x.hid).map(x => ({ id: x.id, t: x.t, name: x.as || x.name, ...(x.t === 'pc' ? { char: x.char } : { ...(x.as && x.as !== x.name ? {} : { ref: x.ref }), kin: x.kin.map(k => ({ how: looks(k.d, x.hp), ...(k.c ? { c: k.c } : {}) })) }), ...(x.init === null ? { wait: true } : {}) })) };
}
/** A drawn map as players see it: no names of rooms, except those they have the bubble of, and nothing secret. */
function openPlan(p, bubble) {
  const secret = new Set(), reached = new Set(); for (const x of p.paths) for (const e of [x.a, x.b]) (x.kind === 'secret' ? secret : reached).add(e);
  const areas = p.areas.filter(a => !secret.has(a.n) || reached.has(a.n) || bubble.has(a.to)).map(a => ({ ...a, name: bubble.has(a.to) ? a.name : '', to: bubble.has(a.to) ? a.to : '' })), has = new Set(areas.map(a => a.n)), inside = (t, a) => t.x < a.x + a.w && t.x + t.w > a.x && t.y < a.y + a.h && t.y + t.h > a.y, hidden = p.areas.filter(a => !has.has(a.n));
  return { ...p, areas, paths: p.paths.filter(x => x.kind !== 'secret' && has.has(x.a) && has.has(x.b)).map(x => (x.kind === 'locked' ? { ...x, kind: 'door' } : x)), things: p.things.filter(t => t.kind !== 'trap' && !hidden.some(a => inside(t, a))) };
}

/** The player and the DM both changed what a character has left: both count, so 5 damage here and 3 there is 8. */
function nowMerge(was, mine, d) {
  for (const k of ['ask', 'told']) { const old = was[k] || [], own = mine[k] || [], there = d[k] || [], has = (l, x) => l.some(y => y.id === x.id); d[k] = [...there.filter(x => has(own, x) || !has(old, x)), ...own.filter(x => !has(old, x) && !has(there, x))]; }
  const add = (a, b, c) => Math.max(0, (c || 0) + (b || 0) - (a || 0));
  for (const k of ['dmg', 'temp', 'pact', 'tired', 'ok', 'bad']) d[k] = add(was[k], mine[k], d[k]); d.more = (d.more || 0) + (mine.more || 0) - (was.more || 0);
  for (const k of ['slots', 'used', 'chg', 'hd']) d[k] = Object.fromEntries([...new Set([...Object.keys(d[k] || {}), ...Object.keys(mine[k] || {}), ...Object.keys(was[k] || {})])].map(n => [n, add(was[k]?.[n], mine[k]?.[n], d[k]?.[n])]));
  d.conds = [...(d.conds || []).filter(c => mine.conds.includes(c) || !was.conds.includes(c)), ...mine.conds.filter(c => !was.conds.includes(c) && !d.conds?.includes(c))];
  for (const k of ['insp', 'how', 'conc', 'init', 'end']) if (JSON.stringify(mine[k]) !== JSON.stringify(was[k])) d[k] = mine[k];
}

/** An Astroprisma voyage keeps everything in one item (the map, the ship, the journal), so two people changing different parts of it
 *  must both keep their change: merged field by field, all the way down. Lists of things with an id (quests, connections, crew) merge
 *  by id; other lists (the journal's lines) keep the other device's and add this one's new entries. A field both changed: this one's. */
export function deep(base, mine, there) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), obj = x => x && typeof x === 'object' && !Array.isArray(x);
  if (same(mine, base)) return there; if (same(there, base) || same(mine, there)) return mine;
  if (obj(mine) && obj(there)) {
    const b = obj(base) ? base : {}, out = { ...there };
    for (const k of new Set([...Object.keys(mine), ...Object.keys(b)])) {
      if (!(k in mine)) { if (k in there && same(there[k], b[k])) delete out[k]; continue; }      // this device removed it, the other didn't change it
      out[k] = deep(b[k], mine[k], there[k]);
    }
    return out;
  }
  if (Array.isArray(mine) && Array.isArray(there)) {
    const b = Array.isArray(base) ? base : [], key = x => (x && typeof x === 'object' && x.id !== undefined ? `id:${x.id}` : JSON.stringify(x));
    if ([...mine, ...there].every(x => x && typeof x === 'object' && x.id !== undefined)) {
      const was = new Map(b.map(x => [key(x), x])), mineBy = new Map(mine.map(x => [key(x), x])), out = [];
      for (const x of there) { const k = key(x); if (was.has(k) && !mineBy.has(k)) continue; out.push(mineBy.has(k) ? deep(was.get(k), mineBy.get(k), x) : x); }
      for (const x of mine) if (!was.has(key(x)) && !there.some(y => key(y) === key(x))) out.push(x);
      return out;
    }
    const had = new Set(b.map(key)), gone = new Set(b.map(key).filter(k => !mine.some(x => key(x) === k)));
    return [...there.filter(x => !gone.has(key(x))), ...mine.filter(x => !had.has(key(x)) && !there.some(y => key(y) === key(x)))];
  }
  return mine;
}

/** Two devices changed the same item. Each keeps what it changed; if both rewrote the same text, both texts are kept. */
export function merge(base, mine, there) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), d = { ...there.d };
  if (mine.kind === 'n') { nowMerge(base?.d || tidy('n', {}), mine.d, d); return { up: there.up, see: there.see, d: tidy('n', d) }; }
  if (mine.kind === 'a' && (mine.d?.g === 'astroprisma' || (mine.d?.g === 'cthulhu' && ['case', 'foes'].includes(mine.d.t)) || (mine.d?.g === 'teensinspace' && !['b', 'p', 'gm', 'note'].includes(mine.d.t)) || (mine.d?.g === 'cyberpunkred' && ['camp', 'run', 'fight', 'pc'].includes(mine.d.t)) || (mine.d?.g === 'lancer' && ['camp', 'fight', 'fleet', 'pc'].includes(mine.d.t)))) return { up: same(mine.up, base?.up) ? there.up : mine.up, see: same(mine.see, base?.see) ? there.see : mine.see, d: deep(base?.d || {}, mine.d, there.d || {}) };
  for (const k of Object.keys(mine.d)) {
    if (same(mine.d[k], base?.d?.[k]) || same(mine.d[k], there.d[k])) continue;
    const both = !same(there.d[k], base?.d?.[k]);
    d[k] = both && (['text', 'secret', 'note', 'read'].includes(k)) && there.d[k] && mine.d[k] ? `${there.d[k]}\n\n(Also written on another device:)\n${mine.d[k]}` : mine.d[k];
  }
  return { up: same(mine.up, base?.up) ? there.up : mine.up, see: same(mine.see, base?.see) ? there.see : mine.see, d };
}
