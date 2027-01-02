// Trade as sums, without a page: what's for sale at which stall, prices by quality, who can get at what, one deal at the till,
// selling back, and rolling up a Night Market. Names, prices and tables come from the packs; market.js and night.js draw it.
import { CPR, get, nameOf, plain, rollDice, rollOn, LINK } from './data.js';
import { TIERS, OPEN, fresh, derived, skillBase, skillFrom, skillOf, canInstall, install, give, note, uid, reach } from './rules.js';

/** The stalls of the alley, and the lists on each counter. note: what a stall is for, in our own words. */
export const STALLS = [
  { id: 'guns', name: 'Guns and blades', sign: 'GUNS', lists: ['weapons'], color: 'red', note: 'Anything that shoots, cuts or goes off.' },
  { id: 'ammo', name: 'Rounds and rails', sign: 'AMMO', lists: ['ammo', 'attachments'], color: 'sodium', note: 'Ammunition, and what you screw onto a gun.' },
  { id: 'armor', name: 'Armor', sign: 'PLATE', lists: ['armor'], color: 'cyan', note: 'What stops a bullet. Head and body are sold apart.' },
  { id: 'chrome', name: 'Ripperdoc', sign: 'CHROME', lists: ['cyberware'], color: 'violet', note: 'Cyberware. The surgery is in the price, and you walk out with it in you.' },
  { id: 'gear', name: 'Gear', sign: 'GEAR', lists: ['gear'], color: 'green', note: 'Tools, electronics, food, music and the rest of a life.' },
  { id: 'net', name: 'Deck parts', sign: 'NET', lists: ['programs', 'hardware', 'ice', 'demons'], color: 'green', note: 'Programs and hardware for a deck, ICE and Demons to guard a place.' },
  { id: 'drugs', name: 'Street drugs', sign: 'HIGH', lists: ['drugs'], color: 'pink', note: 'By the dose. No refunds.' },
  { id: 'threads', name: 'Threads', sign: 'STYLE', lists: ['fashion'], color: 'pink', note: 'Ten ways to look on the street, piece by piece.' },
  { id: 'wheels', name: 'Wheels and wings', sign: 'RIDES', lists: ['vehicles'], color: 'sodium', note: 'Cars, bikes, boats and things that fly.' },
  { id: 'life', name: 'Beds, meals, favors', sign: 'ROOMS', lists: ['services', 'lifestyle', 'housing'], color: 'cyan', note: 'What you eat, where you sleep and people by the hour.' },
  { id: 'apps', name: 'Apps', sign: 'APPS', lists: ['apps'], color: 'violet', note: 'For your Agent. Nobody checks for a Fixer here.' },
];
const stallOf = Object.fromEntries(STALLS.flatMap(s => s.lists.map(l => [l, s.id]))), num = x => Number(String(x ?? '').replace(/[^\d.]/g, '')) || 0, low = s => String(s || '').toLowerCase();
export const LISTNAME = { weapons: 'Weapons', ammo: 'Ammunition', attachments: 'Weapon attachments', armor: 'Armor', cyberware: 'Cyberware', gear: 'Gear', programs: 'Programs', hardware: 'Deck hardware', ice: 'Black ICE', demons: 'Demons', drugs: 'Street drugs', fashion: 'Fashion', vehicles: 'Vehicles', services: 'Services', lifestyle: 'Lifestyle, by the month', housing: 'Housing, by the month', apps: 'Apps' };
/** Paid for, but nothing goes in the bag. */
const NOBAG = new Set(['services', 'lifestyle', 'housing']);

// ------------------------------------------------------------------ everything for sale
let made = null, madeOf = null;
/** Everything for sale: { key, list, id, x, stall, group, name, cost, tier, hay, piece (part of a style), pieces }. Made once for the packs as they are. */
export function wares() {
  if (made && madeOf === CPR.weapons) return made; madeOf = CPR.weapons; made = [];
  for (const s of STALLS) for (const list of s.lists) for (const x of CPR[list]) {
    if (x.same && get(list, x.same)) continue; const cost = x.cost ?? x.buy ?? null, group = list === 'weapons' ? (x.kind === 'explosive' || x.kind === 'thrown' ? 'Grenades and thrown' : x.kind === 'exotic' ? 'Exotic weapons' : x.skill || 'Other weapons') : list === 'fashion' ? (x.pieces ? 'Styles' : x.cat) : list === 'armor' ? (x.maker ? 'With a name on it' : 'Plain armor') : list === 'vehicles' ? { land: 'On the ground', air: 'In the air', sea: 'On the water', acpa: 'Power armor' }[x.kind] || LISTNAME[list] : ['cyberware', 'gear', 'services', 'apps'].includes(list) ? x.cat || LISTNAME[list] : LISTNAME[list];
    made.push({ key: `${list}/${x.id}`, list, id: x.id, x, stall: s.id, group, name: nameOf(x), cost, tier: x.tier || tierOf(cost), piece: !!x.style, pieces: x.pieces ? CPR.fashion.filter(y => y.style === x.id) : null, hay: low([nameOf(x), x.cat, x.type, x.maker, x.skill, x.kind, [x.aka, x.examples].flat().filter(Boolean).join(' '), LISTNAME[list], plain(x.text), plain(x.data)].join(' ')) });
  }
  return made;
}
/** Only some goods, for one seller: 'drugs' (a whole list), 'gear:Tools' (one group), 'gear/skateboard' (one thing). A style's pieces come with its list. */
export const onlyOf = text => String(text || '').split(',').map(t => t.trim()).filter(Boolean).slice(0, 40);
export const among = only => { const s = new Set(only); return w => s.has(w.list) || s.has(`${w.list}:${w.group}`) || s.has(w.key); };
export const wareOf = key => wares().find(w => w.key === key);
/** The price category a price without one falls in: the first whose market price covers it. */
export function tierOf(cost) { if (cost === null || cost === undefined) return ''; const rows = get('tables', 'price-categories')?.rows || []; return rows.find(r => num(r[1]) >= cost)?.[0] || (rows.length ? TIERS.at(-1) : ''); }
/** Wares that fit: { q, stall, tier (that one and cheaper), skill, part, maker, book, group, most (eb) }. Pieces of clothing only turn up when they're searched for. */
export function filter(f = {}, all = wares()) {
  const words = low(f.q).split(/\s+/).filter(Boolean), found = all.filter(w => (!f.stall || w.stall === f.stall) && (words.length ? words.every(t => w.hay.includes(t)) : !w.piece || f.pieces) && (!f.tier || reach(w.tier, f.tier)) && (!f.skill || w.x.skill === f.skill) && (!f.part || w.x.cat === f.part) && (!f.maker || w.x.maker === f.maker) && (!f.book || w.x.src === f.book) && (!f.group || w.group === f.group) && (!(f.most >= 0) || (w.pieces ? w.pieces.some(p => p.cost <= f.most) : w.cost !== null && w.cost <= f.most)));
  const rank = w => (words.length && low(w.name).startsWith(words[0]) ? 0 : words.length && words.every(t => low(w.name).includes(t)) ? 1 : 2);
  if (words.length) found.sort((a, b) => rank(a) - rank(b)); if (f.sort === 'price') found.sort((a, b) => (a.cost ?? 1e9) - (b.cost ?? 1e9)); if (f.sort === 'dear') found.sort((a, b) => (b.cost ?? -1) - (a.cost ?? -1)); if (f.sort === 'name') found.sort((a, b) => a.name.localeCompare(b.name)); return found;
}

// ------------------------------------------------------------------ prices
/** A plain gun or blade of the book comes in three qualities; a named one is what it is. */
export const hasQuality = x => !!x && !x.exotic && !x.maker && ['melee', 'ranged'].includes(x.kind) && x.quality === 'Standard' && !!qualityRow(x.cost);
const qualityRow = cost => get('tables', 'weapon-quality-costs')?.rows.find(r => num(r[0].split('(')[0]) === cost), inCell = c => ({ cost: num(String(c).split('(')[0]), tier: String(c).match(/\(([^)]+)\)/)?.[1] || '' });
export const QUALITIES = ['Poor', 'Standard', 'Excellent'];
/**
 * What one costs with the choices made: { cost, tier }. o: { q: quality, pick (a skill for a chip), rooms (a yacht), own (a home to buy instead of rent) }.
 * price in o (a market's own price) goes before everything.
 */
export function priceOf(list, x, o = {}) {
  if (!x) return { cost: 0, tier: '' }; let r = { cost: x.cost ?? null, tier: x.tier || tierOf(x.cost) };
  if (list === 'weapons' && o.q && o.q !== 'Standard' && hasQuality(x)) r = inCell(qualityRow(x.cost)[o.q === 'Poor' ? 1 : 2]); if (x.costX2 && o.pick && skillOf(o.pick)?.x2) r = { cost: x.costX2, tier: tierOf(x.costX2) }; if (x.costPer && x.minRooms) { const n = Math.max(x.minRooms, Number(o.rooms) || 0); r = { cost: x.cost * n, tier: x.tier }; }
  if (list === 'housing' && o.own) r = { cost: x.buy ?? null, tier: tierOf(x.buy) }; if (Number.isFinite(o.price)) r = { cost: o.price, tier: tierOf(o.price) }; return r;
}
/** How many come in one: ten rounds, one grenade. for: what it's loaded into. */
export const packOf = (list, x, o = {}) => (list === 'ammo' ? (x.single?.includes(o.for) ? 1 : x.per || 1) : list === 'gear' ? x.per || 1 : 1);
/** The kinds of round a box can be bought as, by the names the guns use. */
export function calibers(x) { const all = new Set(CPR.ammo.flatMap(a => a.fits || [])), guns = [...new Set(CPR.weapons.filter(w => !w.exotic && w.kind === 'ranged' && !w.maker).map(w => w.ammo).filter(Boolean))].filter(a => !all.has(a)); return (x?.fits || []).flatMap(f => (f === 'Bullet' ? (guns.length ? guns : [f]) : [f])); }
/** Where armor can go: [['body'], ['head']] to choose from, or [['body', 'head']] when one suit covers both. */
export function wearAt(x) { if (!x || x.shieldHp || !x.sp) return [['body']]; const w = low(x.where); if (x.wholeBody || /&|and/.test(w)) return [['body', 'head']]; return w === 'body' ? [['body']] : w === 'head' ? [['head']] : [['body'], ['head']]; }
/** What has to be chosen before it can be bought: { q: [...], for: [...], where: [...], pick: true, rooms: least, own: true } */
export function choices(list, x) {
  const c = {}; if (list === 'weapons' && hasQuality(x)) c.q = QUALITIES; if (list === 'ammo') c.for = calibers(x); if (list === 'armor' && wearAt(x).length > 1) c.where = wearAt(x).map(w => w[0]); if (x?.choose) c.choose = Object.values(x.choose)[0]; if (x?.pick === 'skill') c.pick = CPR.skills.filter(s => !s.pick); if (x?.costPer && x.minRooms) c.rooms = x.minRooms; if (list === 'housing' && x.buy && x.cost) c.own = true; return c;
}
/** The first answer to every choice, so a price can always be shown. */
export const usual = (list, x) => { const c = choices(list, x); return { ...(c.q ? { q: 'Standard' } : {}), ...(c.for?.length ? { for: c.for[0] } : {}), ...(c.where ? { where: c.where[0] } : {}), ...(c.pick ? { pick: c.pick[0]?.id } : c.choose ? { pick: c.choose[0] } : {}), ...(c.rooms ? { rooms: c.rooms } : {}) }; };
/** The names the book gives a gun in one quality. */
export const brands = (x, q) => (x.examples || []).filter(e => new RegExp(`(^|, )${q}: `).test(e)).map(e => e.replace(new RegExp(`(^|, )${q}: `), (m, a) => (a ? ': ' : ''))).map(e => e.trim());

// ------------------------------------------------------------------ who can get at what
/** The Fixer's Role in the packs: the one whose Role Ability has deals in it. */
export const fixerRole = () => CPR.roles.find(r => r.id === 'fixer') || null;
export const rankOf = ch => Number(ch?.roles?.fixer) || 0;
/** The dearest category a Fixer of this rank always finds, read from the rank's own text. */
export function reachAt(rank) {
  let best = ''; for (const r of fixerRole()?.ranks || []) if (r.n <= rank) { const m = String(r.text).match(/always find (?:up to )?([A-Z][A-Za-z ]+?) items for your clients/); const t = m && [...TIERS].sort((a, b) => b.length - a.length).filter(y => m[1].includes(y)).sort((a, b) => TIERS.indexOf(b) - TIERS.indexOf(a))[0]; if (t && (!best || !reach(t, best))) best = t; } return best;
}
/** { tier, by }: what's open on the street, alone or through the best Fixer of the crew. by: that Fixer, when it's more than anybody gets. */
export function streetReach(ch, crew = []) { let tier = OPEN, by = null; for (const f of [ch, ...crew].filter(Boolean)) { const t = reachAt(rankOf(f)); if (t && !reach(t, tier)) { tier = t; by = f; } } return { tier, by }; }
/** The Streetwise DV to turn up somebody who can get it, from the pack's table; null when no table has one. */
export function findDv(tier) { const row = get('tables', 'find-a-fixer-or-tech')?.rows.find(r => inCell(r[0]).tier === tier), dv = row && num(row[1]); return dv || null; }
/** The deals a Fixer of this rank can strike over goods: { id, name, text, rank, cut (percent) | free (how many buy one more) | half (categories) }. Pay for jobs isn't one. */
export function deals(rank) {
  return (fixerRole()?.parts || []).filter(p => p.rank <= rank).map(p => { const t = String(p.text), cut = /buy or sell/i.test(t) && t.match(/(\d+)\s*%/), free = /free/i.test(t) && t.match(/(\d+) or more/), half = /half/i.test(t) && /now/i.test(t); return cut ? { ...p, cut: Number(cut[1]) } : free ? { ...p, free: Number(free[1]) } : half ? { ...p, half: TIERS.slice(TIERS.indexOf([...TIERS].filter(y => t.includes(y)).sort((a, b) => TIERS.indexOf(a) - TIERS.indexOf(b))[0] || TIERS.at(-1))) } : null; }).filter(Boolean);
}
/** What a Fixer adds when haggling: { base, mods, total }. The other side: opponent(person). */
export function haggleBase(ch) { const b = skillBase(ch, 'trading'), rank = rankOf(ch); return { base: b.base, mods: [...(rank ? [{ why: `${fixerRole()?.abilityName || 'Fixer'} Rank`, n: rank }] : []), ...b.mods], maybe: b.maybe }; }
/** The other side of the table: COOL + Trading and rank of somebody in the books. known: false when the book has no numbers for them. */
export function opponent(p) { const t = p?.skills?.find?.(s => skillFrom(s[0])?.id === 'trading'), cool = Number(p?.stats?.COOL) || 0, ability = fixerRole()?.abilityName || 'Operator', rank = Number(String(p?.rank || '').match(new RegExp(`${ability}\\s+(\\d+)`))?.[1]) || 0; return { name: nameOf(p), base: t ? Number(t[1]) : cool, rank, known: !!(t || cool) }; }

// ------------------------------------------------------------------ at the till
/**
 * One transaction. lines: [{ id, list, ref, n, o: { q, for, where, pick, rooms, own, price, at } }]. o: { most (dearest category open), open: keys or categories let through, deal, making, rnd, dry }.
 * Gives { ok, why, ch, lines: [{ id, ok, why, sum, hl, piece, extra }], total, full (before the deal), owes }. Either all of it is bought or nothing.
 * dry: nothing is rolled; to show what will happen.
 */
export function till(c, lines, { most = OPEN, open = [], deal = null, making = false, rnd = Math.random, dry = false } = {}) {
  let ch = fresh(c), full = 0, total = 0, owes = 0; const out = [], names = [];
  for (const l of lines) {
    const x = get(l.list, l.ref), o = l.o || {}, r = { id: l.id, ok: true, why: '', sum: 0, hl: [], extra: 0 }; out.push(r); const no = why => { r.ok = false; r.why ||= why; }; if (!x) { no('It isn’t in the books.'); continue; }
    const p = priceOf(l.list, x, o), n = Math.max(1, Math.round(l.n || 1)); if (p.cost === null) { no('It isn’t sold: it comes with a job.'); continue; } r.sum = p.cost * n; r.tier = p.tier; full += r.sum;
    if (p.tier && !reach(p.tier, most) && !open.includes(`${l.list}/${l.ref}`)) no(`${p.tier} goods take a Fixer or a Night Market.`);
    const now = deal?.half?.includes(p.tier) ? Math.ceil(r.sum / 2) : r.sum; owes += r.sum - now; total += now; if (deal?.free && n >= deal.free) r.extra = 1; const get1 = n + r.extra, word = `${get1 > 1 ? `${get1} × ` : ''}${nameOf(x)}`; names.push(word);
    if (!r.ok) continue;
    if (l.list === 'cyberware') for (let i = 0; i < get1; i++) { const s = install(ch, l.ref, { making, at: i ? undefined : o.at, pick: o.pick || '', rnd, ...(dry ? { hl: 0 } : {}) }); if (!s.ok) { no(s.why); break; } ch = s.ch; r.hl.push(s.hl); r.piece = s.piece.id; }
    else if (l.list === 'lifestyle') ch = { ...ch, life: x.id }; else if (l.list === 'housing') ch = { ...ch, home: x.id, homeOwned: !!o.own };
    else if (!NOBAG.has(l.list)) ch = bag(ch, l.list, x, get1, o);
  }
  if (deal?.cut) total = Math.round(total * (100 - deal.cut) / 100); const bad = out.find(r => !r.ok), short = total - ch.eb; let why = bad ? bad.why : short > 0 ? `That’s ${short.toLocaleString('en-US')}eb more than there is.` : '';
  if (!lines.length) why = 'Nothing picked yet.'; if (why) return { ok: false, why, short: Math.max(0, short), ch: fresh(c), lines: out, total, full, owes };
  ch = { ...ch, eb: ch.eb - total }; if (owes) ch.owes = [...(ch.owes || []), { id: uid(), eb: owes, what: names.join(', ').slice(0, 200), at: Date.now() }];
  return { ok: true, why: '', short: 0, ch: note(ch, `Bought ${names.join(', ')}${deal ? `, ${deal.name.toLowerCase()}` : ''}`.slice(0, 400), { eb: -total }), lines: out, total, full, owes };
}
/** Puts n of something in the bag. What's counted goes on a pile; guns, armor and rides are single things. */
function bag(ch, list, x, n, o) {
  const per = packOf(list, x, o); if (list === 'ammo') return give(ch, list, x.id, { n: n * per, for: o.for || '' }); if (['gear', 'drugs', 'fashion'].includes(list)) return give(ch, list, x.id, { n: n * per });
  for (let i = 0; i < n; i++) { if (list === 'armor') { const at = wearAt(x), places = at.length > 1 ? [o.where || at[0][0]] : at[0], set = places.length > 1 ? { set: uid() } : {}; for (const where of places) ch = give(ch, list, x.id, { where, worn: false, ...set }); } else ch = give(ch, list, x.id, { ...(o.q && o.q !== 'Standard' ? { quality: o.q } : {}), ...(o.rooms ? { rooms: Number(o.rooms) } : {}) }); } return ch;
}
/** Pays what's left of a half-now deal. */
export function settleDebt(c, id) { const ch = fresh(c), d = (ch.owes || []).find(x => x.id === id); if (!d || ch.eb < d.eb) return null; return note({ ...ch, eb: ch.eb - d.eb, owes: ch.owes.filter(x => x !== d) }, `Paid the second half: ${d.what}`, { eb: -d.eb }); }

/** What they own that somebody would buy: [{ g, x, name, n (sold at a time), of, price (market price for that many) }] */
export function sellable(c) {
  const ch = fresh(c), sets = new Set(); return ch.gear.filter(g => { if (!g.set) return true; if (sets.has(g.set)) return false; sets.add(g.set); return true; }).map(g => { const x = get(g.list, g.ref), p = priceOf(g.list, x, { q: g.quality, rooms: g.rooms }), n = Math.min(Number(g.n) || 1, packOf(g.list, x || {}, { for: g.for })); return { g, x, name: g.name || nameOf(x) || g.ref, n, of: Number(g.n) || 1, price: p.cost && x ? Math.round(p.cost * n / packOf(g.list, x, { for: g.for })) : 0 }; }).filter(s => s.x);
}
/** Sells n of one thing for a price; a suit goes whole. */
export function sellOne(c, id, n, price, deal = null) { const ch = fresh(c), g = ch.gear.find(x => x.id === id); if (!g) return ch; const eb = Math.max(0, Math.round(price * (100 + (deal?.cut || 0)) / 100)), left = (Number(g.n) || 1) - n; return note({ ...ch, eb: ch.eb + eb, gear: ch.gear.flatMap(x => (x === g ? (left > 0 ? [{ ...x, n: left }] : []) : g.set && x.set === g.set ? [] : [x])) }, `Sold ${n > 1 ? `${n} × ` : ''}${g.name || nameOf(get(g.list, g.ref)) || 'something'}`, { eb }); }

/** What a character should know before buying: [{ ok, text }]. Short, only what matters. */
export function fits(c, list, x, o = {}) {
  if (!c || !x) return []; const ch = fresh(c), v = derived(ch), out = [], say = (ok, text) => out.push({ ok, text });
  if (list === 'weapons') { const s = x.skill && skillFrom(x.skill); if (s) { const b = skillBase(ch, s.key, { ref: x.id, quality: o.q }); say(b.level > 0, `${b.name}: d10 + ${b.total}${b.level ? '' : ', without any training'}`); } const need = x.minBody || x.body; if (need) say(v.stats.BODY >= need, `Takes BODY ${need}, they have ${v.stats.BODY}`); }
  if (list === 'armor' && x.sp) { const at = wearAt(x).length > 1 ? [o.where || 'body'] : wearAt(x)[0]; for (const w of at) say(x.sp > v.armor[w].max, `${w === 'head' ? 'Head' : 'Body'}: SP ${x.sp}, now ${v.armor[w].max || 'nothing'}`); const pen = Object.entries(x.penalty || {}).filter(([, n]) => n); if (pen.length) say(false, `Slows them: ${pen.map(([k, n]) => `${k} ${n}`).join(', ')}`); }
  if (list === 'cyberware') { const can = canInstall(ch, x); say(can.ok, can.ok ? 'There’s room for it' : can.why); if (can.ok && x.cat === 'Full Body Conversion' && ch.cyber.some(y => !x.needs?.includes(y.ref))) say(false, 'A new body: all the cyberware they have now is left behind with the old one'); }
  if (list === 'gear' && x.needs) for (const r of new Set(x.needs)) { const n = x.needs.filter(y => y === r).length, has = ch.cyber.filter(y => y.ref === r).length + ch.gear.filter(y => y.ref === r).length, y = get('cyberware', r) || get('gear', r); say(has >= n, `Needs ${n > 1 ? `${n} × ` : ''}${nameOf(y) || r}`); }
  if (list === 'attachments') { const guns = ch.gear.filter(g => g.list === 'weapons' && get('weapons', g.ref)?.slots); say(guns.length > 0, guns.length ? `Fits ${plain(x.fits)}` : 'They have no gun with a slot for it'); }
  if (list === 'ammo') { const n = ch.gear.filter(g => g.list === 'weapons' && get('weapons', g.ref)?.ammo === o.for).length; if (o.for) say(n > 0, n ? `For ${n > 1 ? `${n} guns` : 'a gun'} they carry` : 'None of their guns takes it'); }
  if (['programs', 'hardware'].includes(list)) say(ch.gear.some(g => g.list === 'gear' && /deck/i.test(get('gear', g.ref)?.cat || '')), ch.gear.some(g => g.list === 'gear' && /deck/i.test(get('gear', g.ref)?.cat || '')) ? 'They have a deck for it' : 'They have no deck yet'); return out;
}

// ------------------------------------------------------------------ comparing guns
/** The row of range DVs a weapon follows. */
export const rangeOf = x => (x && x.kind !== 'melee' && x.kind !== 'explosive' ? CPR.ranges.find(r => low(x.type || x.name).includes(r.id.split('-')[0])) || null : null);
export const average = dice => { const m = String(dice || '').match(/^(\d*)d(\d+)/); return m ? (Number(m[1]) || 1) * (Number(m[2]) + 1) / 2 : 0; };

// ------------------------------------------------------------------ rolling up a Night Market
const slug = s => low(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), LINKS = /\[\[([a-z]{1,2}):([a-z0-9-]+)/g, one = (l, rnd) => l[Math.floor(rnd() * l.length)];
/** The kinds of goods the market tables know: [{ name, table, text }] */
export const kindsOfGoods = () => (get('tables', 'night-market-goods')?.rows || []).map(r => ({ roll: r[0], name: r[1], text: r[2], table: `night-market-${slug(r[1])}` })).filter(k => get('tables', k.table));
/** What a cybereye option and the like belong to. */
const catsOf = word => { const w = low(word).replace(/s$/, ''), base = CPR.cyberware.find(x => x.base && low(x.name) === w); return base ? [base.cat] : [...new Set(CPR.cyberware.map(x => x.cat))].filter(c => low(c).startsWith(w) || (w === 'cyberlimb' && ['Cyberarm', 'Cyberleg'].includes(c))); };
/** One line of a market table as goods: { goods: [{ list, ref }], choice (the GM's to change), pool }. books: take price lines from every book, not only the first. */
export function stockOf(cell, { rnd = Math.random, books = false } = {}) {
  const t = String(cell || ''), links = [...t.matchAll(LINKS)].map(m => ({ list: LINK[m[1]], ref: m[2] })).filter(g => get(g.list, g.ref));
  if (links.length) return { goods: links.flatMap(whole), choice: false, pool: [] };
  const src = l => CPR[l].filter(x => x.cost > 0 && (books || x.src === (CPR.books[0]?.id || 'core'))), money = t.match(/(exactly\s+)?([\d,]+)\s*eb(?:\s+or\s+(less|lower|higher|more))?/i), pay = money ? num(money[2]) : null, right = x => pay === null || (money[3] ? (/less|lower/i.test(money[3]) ? x.cost <= pay : x.cost >= pay) : x.cost === pay), what = t.split(/\s+of\s+/)[0]; let pool = [];
  const add = (list, f = () => true) => { for (const x of src(list)) if (f(x) && right(x)) pool.push({ list, ref: x.id }); };
  if (/drug/i.test(what)) add('drugs'); if (/program/i.test(what)) { add('programs'); add('ice'); } if (/hardware/i.test(what)) add('hardware'); if (/ammunition/i.test(what)) add('ammo'); if (/attachment/i.test(what)) add('attachments'); else if (/exotic/i.test(what)) add('weapons', x => x.kind === 'exotic' || x.exotic); if (/^armor/i.test(what)) add('armor');
  if (/cyberware|fashionware|borgware|option/i.test(what)) { const opt = /option/i.test(what), any = /^any/i.test(what), cats = any ? null : catsOf(what.split(' ')[0]); add('cyberware', x => (any || cats.includes(x.cat)) && !(opt && x.base)); }
  const choice = /choice|single/i.test(t); return { goods: (choice && pool.length ? [one(pool, rnd)] : pool).flatMap(whole), choice, pool };
}
/** A thing with what comes along: a deck in all its qualities, a style with its pieces, an option with the foundation it needs. */
function whole(g) {
  const x = get(g.list, g.ref); if (g.list === 'gear' && x.quality) return CPR.gear.filter(y => y.quality && y.cat === x.cat).map(y => ({ list: 'gear', ref: y.id }));
  if (g.list === 'cyberware') return [g, ...new Set([...(x.needs || []), ...(x.needsAny || []).slice(0, x.needs ? 0 : 1)])].map(r => (typeof r === 'string' ? { list: 'cyberware', ref: r } : r)).filter(y => get('cyberware', y.ref)); return [g];
}
const unique = (goods, seen = new Set()) => goods.filter(g => { const k = `${g.list}/${g.ref}`; if (seen.has(k)) return false; seen.add(k); return true; });
/** One stall of a kind: how many d10 says, that often on its table, never the same line twice. { id, name, table, count, rolls: [{ roll, text }], goods } */
export function rollStall(kind, { rnd = Math.random, books = false } = {}) {
  const t = get('tables', kind.table), count = rollDice('1d10', rnd).total, got = new Set(), rolls = [], goods = [];
  for (let i = 0; i < 400 && rolls.length < count; i++) { const r = rollOn(t, rnd); if (!r?.row || got.has(r.row[1])) continue; got.add(r.row[1]); let s = stockOf(r.row[1], { rnd, books }); if (!s.goods.length) s = stockOf(r.row[1], { rnd, books: true }); if (!s.goods.length) continue; rolls.push({ roll: r.roll, text: plain(r.row[1]) }); goods.push(...s.goods.map(g => ({ ...g, ...(s.choice ? { choice: true } : {}) }))); }
  return { id: uid(), name: kind.name, table: kind.table, count, rolls, goods: unique(goods).map(g => ({ id: uid(), ...g })) };
}
/** Two different kinds of goods and a stall for each. kinds: names chosen by hand instead of rolled. */
export function rollMarket({ rnd = Math.random, books = false, kinds = null } = {}) {
  const all = kindsOfGoods(), t = get('tables', 'night-market-goods'); let pick = kinds ? all.filter(k => kinds.includes(k.name)) : []; if (!kinds) for (let i = 0; i < 200 && pick.length < Math.min(2, all.length); i++) { const r = rollOn(t, rnd), k = r?.row && all.find(y => y.name === r.row[1]); if (k && !pick.includes(k)) pick.push(k); }
  return pick.map(k => rollStall(k, { rnd, books }));
}
/** A Midnight Market's table: 1d10 + 5 rare things, from the dearest categories. */
export function rollMidnight({ rnd = Math.random } = {}) { const pool = wares().filter(w => w.cost && !w.piece && !NOBAG.has(w.list) && w.list !== 'demons' && TIERS.indexOf(w.tier) >= TIERS.indexOf('Very Expensive')), n = Math.min(pool.length, rollDice('1d10', rnd).total + 5), goods = []; while (goods.length < n) { const [w] = pool.splice(Math.floor(rnd() * pool.length), 1); goods.push({ id: uid(), list: w.list, ref: w.id }); } return goods; }
/** The goods of one booth of a printed market, from the booth each item names ("B1/F4"). */
export const boothGoods = booth => wares().filter(w => String(w.x.booth || '').split('/').includes(booth)).map(w => ({ id: w.key, list: w.list, ref: w.id }));
