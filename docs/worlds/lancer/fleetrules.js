// Battlegroup's own arithmetic: building a fleet, and what a battle does to it. No pages and no saving, so a test can check it.
// The books are handed in as L (LN in data.js: L.by.ships[id]...): ships, prices and numbers all come from there, only procedures stand here.
//
// A FLEET (what's saved): { name, commander: { name, background, good[], bad[], tired[] }, rep: { ref, adv[] }, medals[], flag: ship id, reserves[{ id, ref, used }],
//   ships: [{ id, hull, name, choose, old[legacies], more: { Wing: 1 } (slots given on top), fit: [{ id, list, ref, at?, off? (points cheaper), loose? (takes no slot), ups?[] }] }] }
// A BATTLE, and the play side of one fleet, are the same thing: { round, phase, start (round the gyre begins to close), more (extra Charge), groups[], boards[], inc[] (damage on its way), due[] (what's left of it, dealt together), turns[], log[] }
//   group: { id, side: 'us'|'them', name, fleet?, who?, band (players only), bol (ends of its turn it stays Bolstered), out, units[], counters[], notes[], used[], bank: { a, d } }
//   unit: { id, kind: 'Capital'|'Escort'|'Wing'|'Ace'|'Vehicle'|'Template', at (the ship it hangs on), list, ref, name, hp[], lost{ 0: n }, def, over, lock, grey, spent, flag, fit['list:ref'], hull }
//   inc: { id, by (group), from (unit), g, u, i (the target; none for an area), area, n, rel, can (Interdiction counts), name }   board: { id, g, u, i (who boards), to, tu (whom), in, ten, cmd }
//   counter: { id, kind: 'charge'|'flight'|'fresh'|'mark', n, from (unit), key, name, idle?, g?, u? (the target), dmg, area, plus, rel, over }
// Everything that happens in a battle goes through apply(d, op): the page of whoever runs it and a player's phone do the same sums.
import { check, rollDice } from './data.js';

export const RULE = { points: 20, ships: 2, most: { Frigate: 3, Carrier: 2, Battleship: 1 }, flag: { hp: 3, dice: 1, System: 1 }, spare: 2, legacies: 2, inside: 8, first: 5, collapse: 6 };
export const SLOTS = ['Superheavy', 'Primary', 'Auxiliary', 'System', 'Escort', 'Wing'];
export const PHASES = ['Stay or go', 'Logistics', 'Impact', 'Action', 'Boarding'];
const arr = a => (Array.isArray(a) ? a : []), obj = o => (o && typeof o === 'object' && !Array.isArray(o) ? o : {}), num = (v, no = 0) => (v !== '' && v !== null && Number.isFinite(Number(v)) ? Number(v) : no), copy = x => JSON.parse(JSON.stringify(x)), up = Math.ceil, clamp = (n, a, b) => Math.min(b, Math.max(a, n)), sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
export const find = (L, list, id) => L.by[list]?.[id];
/** A tag's number (Charge 3: 3, plain Critical: 0), or null when the thing hasn't got it. */
export const tag = (x, name) => { for (const t of arr(x?.tags)) { const [n, v] = [t].flat(); if (n === name) return num(v); } return null; };
const has = (x, name) => tag(x, name) !== null;

// ------------------------------------------------------------------ building
export const freshFleet = (d = {}) => { const c = obj(d.commander), r = obj(d.rep); return { ...d, name: String(d.name || ''), flag: d.flag || '', medals: arr(d.medals), reserves: arr(d.reserves).filter(x => x?.id), commander: { ...c, name: String(c.name || ''), background: c.background || '', good: arr(c.good), bad: arr(c.bad), tired: arr(c.tired) }, rep: { ref: r.ref || '', adv: arr(r.adv) },
  ships: arr(d.ships).filter(s => s?.id).map(s => ({ ...s, hull: s.hull || '', name: String(s.name || ''), choose: s.choose || '', old: arr(s.old), more: obj(s.more), fit: arr(s.fit).filter(f => f?.id) })) }; };
/** Which kind of slot a thing goes in. */
export const slotOf = (list, x) => (list === 'escorts' ? 'Escort' : list === 'wings' ? 'Wing' : list === 'shipupgrades' ? (x?.kind === 'System' ? 'System' : '') : x?.slot || '');
export const isAceUp = x => !!x && x.kind !== 'System';
const things = (s, L) => s.fit.map(f => ({ f, x: find(L, f.list, f.ref) })).filter(t => t.x), olds = (s, L) => s.old.map(id => find(L, 'advancements', id)).filter(Boolean);
/** Small vessels that belong to a hull and have slots of their own: [{ at, name, hp, defense, options }] */
export const carried = hull => arr(hull?.carried).flatMap((c, i) => Array.from({ length: c.count || 1 }, (_, n) => ({ ...c, at: `v${i}-${n}`, name: (c.count || 1) > 1 ? `${c.name} ${n + 1}` : c.name })));
/** The slots of a ship: { slots: { Primary: 1... }, any: kinds the modular slot takes, or null }. at: one of its small vessels. */
export function room(s, fleet, L, at = '') {
  const h = find(L, 'ships', s.hull), slots = Object.fromEntries(SLOTS.map(k => [k, 0])); if (!h) return { slots, any: null };
  if (at) { for (const k of SLOTS) slots[k] = num(carried(h).find(c => c.at === at)?.options?.[k]); return { slots, any: null }; }
  for (const k of SLOTS) slots[k] = num(h.options?.[k]) + num(s.more[k]) + (k === 'System' && fleet.flag === s.id ? RULE.flag.System : 0) + sum(things(s, L), t => num(t.x.gives?.[k])); return { slots, any: h.modular ? arr(h.modular) : null };
}
export function filled(s, L, at = '') { const out = Object.fromEntries(SLOTS.map(k => [k, 0])); for (const { f, x } of things(s, L)) if (!f.loose && (f.at || '') === at) { const k = slotOf(f.list, x); if (k) out[k]++; } return out; }
/** What is in too many slots, and how many of its kind may still go in. The modular slot takes one thing of the kinds it knows. */
export function slotsLeft(s, fleet, L, at = '') {
  const { slots, any } = room(s, fleet, L, at), used = filled(s, L, at), over = {}, left = {}; let spare = any ? 1 : 0; for (const k of SLOTS) { let n = used[k] - slots[k]; if (n > 0 && any?.includes(k) && spare) { n--; spare--; } if (n > 0) over[k] = n; }
  for (const k of SLOTS) left[k] = Math.max(0, slots[k] - used[k]) + (any?.includes(k) ? spare : 0); return { slots, used, over, left, any, spare };
}
/** What a thing costs on this ship. */
export function cost(f, s, L) { const x = find(L, f.list, f.ref), k = slotOf(f.list, x), less = num(find(L, 'ships', s.hull)?.discount?.[k]); return x ? Math.max(0, num(x.points) - less - num(f.off)) : 0; }
/** The points: 20 of your own, and the ones that only buy certain things (a carrier's, for any ship of the fleet; a legacy's, for its own ship). Those are spent first; what's left of them is lost. */
export function budget(fleet, L) {
  const need = [], give = []; let hulls = 0, fits = 0;
  for (const s of fleet.ships) {
    const h = find(L, 'ships', s.hull); hulls += num(h?.points);
    for (const { f, x } of things(s, L)) { const n = cost(f, s, L); fits += n; for (let i = 0; i < n; i++) need.push({ s: s.id, k: slotOf(f.list, x) }); }
    if (h?.extraPoints) give.push({ n: h.extraPoints, from: s.id, words: arr(h.extraFor).join(' or '), ok: u => arr(h.extraFor).includes(u.k) });
    for (const o of olds(s, L)) if (o.gives?.points) give.push({ n: num(o.gives.points), from: s.id, words: 'weapons and upgrades of this ship', ok: u => u.s === s.id });
  }
  const seats = give.flatMap((g, gi) => Array.from({ length: g.n }, () => ({ g: gi, ok: g.ok, u: -1 }))), seat = (u, seen) => seats.some((p, i) => { if (seen.has(i) || !p.ok(need[u])) return false; seen.add(i); if (p.u < 0 || seat(p.u, seen)) { p.u = u; return true; } return false; });
  need.forEach((_, u) => seat(u, new Set())); const used = seats.filter(p => p.u >= 0).length, spent = hulls + fits - used, left = RULE.points - spent;
  return { total: RULE.points, hulls, fits, spent, left, extra: seats.length, extraUsed: used, lost: seats.length - used, bank: clamp(left, 0, RULE.spare), pools: give.map((g, i) => ({ from: g.from, n: g.n, words: g.words, used: seats.filter(p => p.g === i && p.u >= 0).length })) };
}
/** Why this can't go on that ship, in plain words, or ''. swap: the fit it would take the place of. */
export function whyNot(fleet, s, list, ref, L, { at = '', swap = '' } = {}) {
  const x = find(L, list, ref), h = find(L, 'ships', s.hull), k = slotOf(list, x); if (!x || !h || !k) return 'This can’t be put on a ship.';
  const less = swap ? { ...s, fit: s.fit.filter(f => f.id !== swap) } : s, all = { ...fleet, ships: fleet.ships.map(y => (y.id === s.id ? less : y)) }; if (!slotsLeft(less, all, L, at).left[k]) return `No ${k} slot is free on this ship.`;
  const w = wrong(h, k, x); if (w) return w; if (has(x, 'Unique') && all.ships.some(y => y.fit.some(f => f.list === list && f.ref === ref))) return 'It’s Unique, and this fleet has one already.'; if (x.perShip && less.fit.filter(f => f.list === list && f.ref === ref).length >= x.perShip) return 'This ship has it already.'; return '';
}
/** The limits a hull itself sets on what goes in its slots. */
function wrong(h, k, x) { const only = h.only?.[k]; if (only && !has(x, only)) return `This ship only takes ${k === 'Escort' || k === 'Wing' ? `${k}s` : `${k} weapons`} with ${only}.`; const no = arr(h.never).find(t => has(x, t)); return no ? `This ship can’t carry anything with ${no}.` : ''; }
/** What a fleet still needs before it can fight, in plain words: [{ ship?, text, tip? }]. A tip is advice, not a mistake. */
export function problems(fleet, L) {
  const out = [], bad = (text, ship, tip) => out.push({ text, ...(ship ? { ship } : {}), ...(tip ? { tip: true } : {}) }), b = budget(fleet, L), n = {}, seen = {}; const called = s => s.name || find(L, 'ships', s.hull)?.name || 'A ship';
  if (fleet.ships.length < RULE.ships) bad(`A fleet needs at least ${RULE.ships} Capital Ships. ${fleet.ships.length ? 'Add one more.' : 'Choose the first.'}`); else if (!fleet.ships.some(s => s.id === fleet.flag)) bad('Name one ship the Flagship: your commander is on board.');
  for (const s of fleet.ships) { const c = find(L, 'ships', s.hull)?.class; if (c) n[c] = (n[c] || 0) + 1; } for (const [c, most] of Object.entries(RULE.most)) if (n[c] > most) bad(`${n[c]} ${c}s, and ${most === 1 ? 'only one is' : `at most ${most} are`} allowed.`);
  if (b.left < 0) bad(`${-b.left} ${b.left === -1 ? 'point' : 'points'} too many spent.`);
  for (const s of fleet.ships) {
    const h = find(L, 'ships', s.hull); if (!h) { bad(`${called(s)} has a hull that isn’t in your books.`, s.id); continue; }
    for (const at of ['', ...carried(h).map(c => c.at)]) { const { over, left, any, spare } = slotsLeft(s, fleet, L, at); for (const [k, m] of Object.entries(over)) bad(`${called(s)}: ${m} too many in the ${k} slots.`, s.id); const free = SLOTS.filter(k => left[k] - (any?.includes(k) ? spare : 0) > 0); if (free.length || spare) bad(`${called(s)}: ${free.length ? `${free.join(', ')}: a slot is still empty.` : 'the modular slot is still empty.'} Every kind has something that costs nothing.`, s.id, true); }
    for (const { f, x } of things(s, L)) {
      const w = wrong(h, slotOf(f.list, x), x); if (w) bad(`${called(s)}: ${x.name}. ${w}`, s.id); const key = `${f.list}:${f.ref}`; seen[key] = (seen[key] || 0) + 1; if (seen[key] === 2 && has(x, 'Unique')) bad(`${x.name} is Unique: only one in a fleet.`, s.id);
      if (x.perShip && s.fit.filter(g => g.ref === f.ref && g.list === f.list).length > x.perShip && s.fit.find(g => g.ref === f.ref) === f) bad(`${called(s)} can’t have ${x.name} twice.`, s.id);
      if (x.upgrades) { const m = arr(f.ups).length; if (new Set(arr(f.ups)).size < m) bad(`${x.name}: no upgrade can be taken twice.`, s.id); if (m > x.upgrades) bad(`${x.name}: ${m} upgrades, and ${x.upgrades} is the most.`, s.id); else if (m < x.upgrades) bad(`${x.name} can still get ${x.upgrades - m} free ${x.upgrades - m === 1 ? 'upgrade' : 'upgrades'}.`, s.id, true); }
    }
    for (const [k, t] of Object.entries(h.needs || {})) if (!things(s, L).some(({ f, x }) => slotOf(f.list, x) === k && has(x, t))) bad(`${called(s)} needs at least one ${k} weapon with ${t}.`, s.id);
    if (arr(h.choose).length && !h.choose.includes(s.choose)) bad(`${called(s)}: choose which of its traits it has.`, s.id);
    if (s.old.length > RULE.legacies) bad(`${called(s)}: at most ${RULE.legacies} legacies.`, s.id); if (new Set(s.old).size < s.old.length) bad(`${called(s)} has the same legacy twice.`, s.id);
  }
  if (new Set(fleet.medals).size < fleet.medals.length) bad('The same commendation twice.'); const c = fleet.commander, more = fleet.rep.ref ? 1 : 0, want = [2 + more, 1 + more];
  if (c.good.length !== want[0] || c.bad.length !== want[1]) bad(`A commander has ${want[0]} positive traits and ${want[1]} negative${more ? ' (one more of each with a reputation)' : ''}. Yours has ${c.good.length} and ${c.bad.length}.`, '', true);
  if (more) { const own = fleet.rep.adv.filter(a => a.split('/')[0] === fleet.rep.ref).length, other = fleet.rep.adv.length - own; if (!own) bad('A reputation starts with one of its advances. Choose it.', '', true); if (other > 1) bad('Only one advance may come from another reputation.'); if (other && own < 3) bad('An advance from another reputation needs three of your own first.'); }
  return out;
}

// ------------------------------------------------------------------ a ship's numbers
export const shipHp = (s, fleet, L) => num(find(L, 'ships', s.hull)?.hp) + (fleet.flag === s.id ? RULE.flag.hp : 0) + sum(things(s, L), t => num(t.x.gives?.hp)) + sum(olds(s, L), o => num(o.gives?.hp));
export const shipDef = (s, L) => clamp(num(find(L, 'ships', s.hull)?.defense) + sum(things(s, L), t => num(t.x.gives?.defense)) + sum(olds(s, L), o => num(o.gives?.defense)), 6, 20);
const words = x => String(x?.effect || '').replace(/\[\[[a-z]+:[^\]|]+\|([^\]]+)\]\]/g, '$1');
/** "+1 Interdiction for each of these, up to +4" has no field of its own in the books: read from the words. */
export function each(x) { const t = words(x), most = t.match(/maximum of \+(\d+) Interdiction/), one = t.match(/\+(\d+) Interdiction/); return most && one ? { n: +one[1], most: +most[1] } : null; }
const dice = v => { const m = String(v ?? '').replace(/\s/g, '').match(/^(?:(\d+)d6)?([+-]?\d+)?$/); return { d: num(m?.[1]), n: num(m?.[2]) }; };
export const inRange = (range, band) => !arr(range).length || (band <= Math.max(...range) && band >= Math.min(...range));

// ------------------------------------------------------------------ from a fleet, or the enemy's pieces, to the board
/** A fleet ready to fight. Its numbers go along, so nothing changes under a battle. */
export function muster(fleet, L, { id = 'g1', who, from = '' } = {}) {
  const units = [], counters = [];
  for (const s of fleet.ships) {
    const h = find(L, 'ships', s.hull); if (!h) continue; const list = things(s, L), flag = fleet.flag === s.id;
    units.push({ id: s.id, kind: 'Capital', at: '', list: 'ships', ref: s.hull, name: s.name || h.name, hp: [shipHp(s, fleet, L)], lost: { 0: 0 }, def: shipDef(s, L), over: sum(olds(s, L), o => num(o.gives?.overshield)), ...(flag ? { flag: true } : {}), ...(s.choose ? { choose: s.choose } : {}), old: s.old, fit: list.filter(t => !t.f.at && !['escorts', 'wings'].includes(t.f.list)).map(t => `${t.f.list}:${t.f.ref}`) });
    for (const c of carried(h)) units.push({ id: `${s.id}-${c.at}`, kind: 'Vehicle', at: s.id, list: 'ships', ref: s.hull, name: c.name, hp: [num(c.hp)], lost: { 0: 0 }, def: num(c.defense), over: 0, fit: list.filter(t => t.f.at === c.at).map(t => `${t.f.list}:${t.f.ref}`) });
    for (const { f, x } of list) {
      if (['escorts', 'wings'].includes(f.list)) units.push({ id: f.id, kind: x.upgrades ? 'Ace' : slotOf(f.list, x), at: s.id, list: f.list, ref: f.ref, name: x.name, hp: x.hp ? [num(x.hp) + sum(arr(f.ups).map(u => find(L, 'shipupgrades', u)), u => num(u?.gives?.hp))] : [], lost: x.hp ? { 0: 0 } : {}, def: null, over: 0, fit: arr(f.ups).map(u => `shipupgrades:${u}`) });
      const c = tag(x, 'Charge'); if (c) counters.push({ id: `c${f.id}`, kind: 'charge', n: c, from: f.at ? `${s.id}-${f.at}` : s.id, key: `${f.list}:${f.ref}`, name: x.name, ...(/doesn.t start removing/i.test(x.effect || '') ? { idle: true } : {}) });
    }
  }
  return { id, side: 'us', name: fleet.name || 'A fleet', ...(from ? { fleet: from } : {}), ...(who !== undefined ? { who } : {}), band: null, bol: 0, out: '', units, counters, notes: [], used: [], bank: { a: 0, d: 0 } };
}
/** An enemy battlegroup from its pieces: { capital, escorts[], ace, name }. mk makes ids. */
export function enlist(spec, L, mk, id = 'e1') {
  const units = [], counters = [], h = find(L, 'shipnpcs', spec.capital); if (!h) return null; const main = mk(), tpl = arr(spec.escorts).map(e => find(L, 'shipnpcs', e)).filter(x => x?.template);
  const add = (x, kind, uid) => {
    const list = Array.isArray(x.hp) ? x.hp : kind === 'Template' ? [] : [num(x.hp)];
    units.push({ id: uid, kind, at: uid === main ? '' : main, list: 'shipnpcs', ref: x.id, name: uid === main && spec.name ? `${spec.name} (${x.name})` : x.name, hp: uid === main ? [num(x.hp) + sum(tpl, t => num(t.hp))] : list, lost: Object.fromEntries((uid === main ? [0] : list).map((_, i) => [i, 0])), def: ['Ace', 'Template'].includes(kind) ? null : uid === main ? clamp(num(x.defense) + sum(tpl, t => num(t.defense)), 6, 20) : num(x.defense), over: 0, fit: [], ...(uid === main ? { flag: true } : {}) });
    arr(x.wings).forEach(w => units.push({ id: mk(), kind: 'Wing', at: uid, list: 'shipnpcs', ref: x.id, name: w.name, hp: Array(w.count || 1).fill(num(w.hp)), lost: Object.fromEntries(Array(w.count || 1).fill(0).map((_, i) => [i, 0])), def: null, over: 0, fit: [], own: true }));
    for (const p of arr(x.parts)) { const c = tag(p, 'Charge'), odd = c === null && p.kind === 'Charge'; if (c || odd) counters.push({ id: mk(), kind: odd ? 'mark' : 'charge', n: c || 0, from: uid, key: `shipnpcs:${x.id}:${p.id}`, name: p.name }); }
  };
  add(h, 'Capital', main); for (const e of arr(spec.escorts)) { const x = find(L, 'shipnpcs', e); if (x) add(x, x.template ? 'Template' : 'Escort', mk()); } const a = spec.ace && find(L, 'shipnpcs', spec.ace); if (a) add(a, 'Ace', mk());
  return { id, side: 'them', name: spec.name || h.name, band: null, bol: 0, out: '', units, counters, notes: [], used: [], bank: { a: 0, d: 0 } };
}
/** What the book asks of an enemy battlegroup, in plain words. all: the other enemy groups. */
export function foeProblems(spec, all, L) {
  const x = arr(spec.escorts).map(e => find(L, 'shipnpcs', e)).filter(Boolean), out = []; if (x.length > 3) out.push('A Capital Ship has at most three Escorts.'); if (!x.length) out.push('The book gives every Capital Ship one to three Escorts.'); if (x.filter(e => e.template).length > 1) out.push('Only one Template on a ship.');
  for (const e of new Set(x)) if (has(e, 'Unique') && x.filter(y => y === e).length > 1) out.push(`${e.name} is Unique: only one in a battlegroup.`); if (spec.ace && all.some(g => g.units.some(u => u.kind === 'Ace' && u.ref === spec.ace && u.list === 'shipnpcs'))) out.push('This Ace is in the enemy fleet already.'); return out;
}

// ------------------------------------------------------------------ how things stand
export const left = (u, i = 0) => num(u.hp[i]) - num(u.lost[i]);
const own = u => u.hp.length > 0 && u.hp.every((_, i) => left(u, i) <= 0);
/** Destroyed: no HP left, or the ship it hung on is. An Ace Squadron outlives its ship, and what becomes of an enemy's Escorts is up to the table. */
export const down = (g, u) => own(u) || !!u.gone || (!!u.at && u.kind !== 'Ace' && !(g.side === 'them' && u.kind === 'Escort') && (p => !!p && down(g, p))(g.units.find(p => p.id === u.at)));
export const half = u => !own(u) && u.hp.length > 0 && 2 * sum(u.hp, x => x) - 2 * sum(u.hp.map((_, i) => Math.max(0, left(u, i))), x => x) >= sum(u.hp, x => x);
/** Aboard an enemy ship: out of play, so nothing hits it. */
export const aboard = (d, u, i) => arr(d.boards).find(b => b.u === u.id && (i === undefined || b.i === undefined || b.i === i));
export const beaten = g => !!g.out || !g.units.some(u => u.kind === 'Capital' && !down(g, u));
export const defence = (g, u) => (u.def === null || u.def === undefined ? null : clamp(u.def + (g.bol ? 2 : 0) + num(u.plus), 6, 20));
/** A battlegroup's Interdiction: { d, n, parts: [[words, 'value']] }. extra: typed in for this roll. */
export function interdiction(g, L) {
  const parts = [], add = (w, v) => { const x = dice(v); if (x.d || x.n) parts.push([w, v, x]); }, live = g.units.filter(u => !down(g, u)); const many = new Map();
  for (const u of live) {
    const x = find(L, u.list, u.ref); if (u.kind === 'Capital' && g.side === 'us' && u.flag) add('Flagship', `${RULE.flag.dice}d6`); if (u.kind === 'Capital') add(u.name, x?.interdiction); if (u.own) continue;
    for (const [k, y] of [...u.fit.map(k => [k, find(L, ...k.split(':'))]), ...(['Escort', 'Wing', 'Ace'].includes(u.kind) && u.list !== 'shipnpcs' ? [[`${u.list}:${u.ref}`, x]] : [])]) { if (!y) continue; if (y.gives?.interdiction) add(y.name, String(y.gives.interdiction)); const e = each(y); if (e && (g.band === null || !y.slot || inRange(y.range, g.band))) many.set(k, { ...e, x: y, c: (many.get(k)?.c || 0) + 1 }); }
  }
  for (const m of many.values()) add(m.c > 1 ? `${m.x.name}, ${m.c} of them` : m.x.name, `+${Math.min(m.most, m.n * m.c)}`); if (g.bol) add('Bolstered', '1d6'); for (const n of arr(g.notes)) if (n.int) add(n.text, n.int);
  return { d: sum(parts, p => p[2].d), n: sum(parts, p => p[2].n), parts: parts.map(([w, v]) => [w, String(v)]) };
}
export const diceWords = ({ d, n }) => [d ? `${d}d6` : '', n ? `${d && n > 0 ? '+' : ''}${n}` : ''].join('') || '0';
/** One roll takes away from everything that comes in together: whoever defends divides it. */
export function rollInterdiction(i, rnd = Math.random) { const { rolls } = i.d ? rollDice(`${i.d}d6`, rnd) : { rolls: [] }; return { rolls, total: Math.max(0, sum(rolls, x => x) + i.n) }; }

// ------------------------------------------------------------------ range, attacks and damage
/** What a range band does. It's the player's band that counts, whoever shoots. */
export const bandRules = b => ({ charge: b >= 4 ? 1 : 0, other: b >= 4 ? -1 : b <= 1 ? 1 : 0, half: b === 5, plus: b === 1 ? 2 : b === 0 ? 4 : 0, instant: b === 0, stops: b !== 0 });
/** Flight Counters of a Payload fired now. At Point-Blank none: it hits at once. */
export const flight = (band, x = 0) => (band === 0 ? 0 : Math.max(1, band + num(x)));
/** Everything a battlegroup can shoot with: [{ key, from, name, x, slot, tags, range, damage, area, charge, payload }] */
export function weapons(g, L) {
  const out = [], add = (u, key, x, own = x) => (out.find(w => w.key === key && w.from === u.id) || {}).key ? out.find(w => w.key === key && w.from === u.id).count++ : out.push({ count: 1, key, from: u.id, unit: u, name: x.name, x: own, slot: x.slot || ['Superheavy', 'Primary', 'Auxiliary'].find(k => has(x, k)) || '', tags: arr(x.tags), range: arr(x.range), damage: x.damage ?? '', area: has(x, 'Area-Target'), charge: tag(x, 'Charge'), payload: tag(x, 'Payload') });
  for (const u of g.units) {
    if (down(g, u) || u.own) continue; const e = find(L, u.list, u.ref); if (!e) continue;
    for (const k of u.fit) { const x = find(L, ...k.split(':')); if (k.startsWith('shipweapons:') && x) add(u, k, x); } if (u.list === 'ships' && u.kind === 'Capital') for (const t of arr(e.traits)) if (t.weapon && (!arr(e.choose).includes(t.id) || u.choose === t.id)) add(u, `ships:${e.id}:${t.id}`, { ...t.weapon }, { ...t.weapon, id: t.id, effect: e[`trait-${t.id}`] });
    if (u.list === 'shipnpcs') for (const p of arr(e.parts)) if (p.range && (p.damage || has(p, 'Single-Target') || has(p, 'Area-Target') || has(p, 'Payload'))) add(u, `shipnpcs:${e.id}:${p.id}`, p, { ...p, effect: e[`part-${p.id}`] });
  }
  return out;
}
/** Everything else a battlegroup can do or has: [{ key, unit, kind, name, range, tags, text, list, ref }]. kind: Maneuver, Tactic, Trait... */
export function kit(g, L) {
  const out = [], guns = new Set(weapons(g, L).map(w => w.key)), add = (u, list, x, t, text) => { const key = `${list}:${x.id}:${t.id}`; if (!guns.has(key) && !out.some(k => k.key === key && k.unit === u)) out.push({ key, unit: u, kind: t.kind || 'Trait', name: t.name, range: arr(t.range), tags: arr(t.tags), text, list, ref: x.id }); };
  for (const u of g.units) {
    if (down(g, u) || u.own || u.kind === 'Vehicle') continue; const e = find(L, u.list, u.ref); if (!e) continue; for (const p of arr(e.parts)) add(u, u.list, e, p, e[`part-${p.id}`]);
    if (u.list !== 'shipnpcs') for (const [list, x] of [[u.list, e], ...u.fit.map(k => [k.split(':')[0], find(L, ...k.split(':'))]), ...arr(u.old).map(o => ['advancements', find(L, 'advancements', o)])]) if (x) { const t = arr(x.traits).filter(y => list !== 'ships' || !arr(x.choose).includes(y.id) || u.choose === y.id); for (const y of t) add(u, list, x, y, x[`trait-${y.id}`]); if (x.effect && list !== 'shipweapons') add(u, list, x, { id: 'self', name: x.name, kind: 'Trait', tags: x.tags }, x.effect); }
  }
  return out;
}
const counterOf = (g, kind, w) => g.counters.filter(c => c.kind === kind && c.key === w.key && c.from === w.from);
/** Why a weapon can't fire now, in plain words, or ''. band: the one that counts (the attacker's for players, the target's for an enemy). */
export function whyWait(g, w, band) {
  if (band !== null && band !== undefined && !inRange(w.range, band)) return 'out of range'; const same = w.count || 1, f = counterOf(g, 'fresh', w).filter(x => x.n > 0); if (f.length >= same) return `reloading, ${Math.min(...f.map(x => x.n))} to go`;
  const c = counterOf(g, 'charge', w); if (c.length >= same && c.every(x => x.idle || x.n > 0)) return c.every(x => x.idle) ? 'not charging yet' : `charging, ${Math.min(...c.filter(x => !x.idle).map(x => x.n))} to go`;
  if (w.payload !== null && counterOf(g, 'flight', w).length >= same) return 'its last salvo is still in flight'; const lim = tag(w, 'Limited'); if (lim && uses(g, `${w.from}/${w.key}`) >= lim * same) return 'used up'; return '';
}
export const uses = (g, id) => num(arr(g.used).find(x => x.id === id)?.n);
/** Is it this weapon's moment? Charge weapons fire in the Impact Phase, all others in the Action Phase. '' or why not. */
export const whyLater = (d, w) => (!d.round ? 'the battle hasn’t begun' : w.charge !== null ? (d.phase === 2 ? '' : 'it fires in the Impact Phase') : d.phase === 3 ? '' : 'it fires in the Action Phase');
/** What helps and hinders an attack roll: [{ id, text, n (+1 Accuracy, -1 Difficulty), on, may (your choice) }] */
export function factors(w, { g, foe = null, u = null, band }) {
  const out = [], add = (id, text, n, may) => n && out.push({ id, text, n, on: !may, ...(may ? { may: true } : {}) }), b = band === null || band === undefined ? null : bandRules(band);
  if (b) add('band', w.charge !== null ? 'A Charge weapon from far off' : b.other < 0 ? 'Far off' : 'Close by', w.charge !== null ? b.charge : b.other); add('accurate', 'Accurate', has(w, 'Accurate') ? 1 : 0); add('inaccurate', 'Inaccurate', has(w, 'Inaccurate') ? -1 : 0);
  if (w.slot === 'Superheavy' && u?.kind === 'Escort' && u.list === 'shipnpcs') add('small', 'A Superheavy weapon against an Escort', -1); for (const n of arr(g?.notes)) if (n.acc) add(`n${n.id}`, n.text, n.acc); if (u?.lock) add('lock', 'Consume its Lock On', 1, true); if (g?.bank?.a) add('bank', 'Spend a banked Accuracy die', 1, true); if (foe?.bank?.d) add('foebank', 'They spend a banked Difficulty die', -1, true); return out;
}
/** The attack roll. defense null: it hits without one. */
export function strike(list, defense, { critical = false, bonus = 0, rnd = Math.random } = {}) {
  const on = list.filter(f => f.on), r = check({ bonus, accuracy: sum(on.filter(f => f.n > 0), f => f.n), difficulty: -sum(on.filter(f => f.n < 0), f => f.n), rnd }); const hit = defense === null || r.total >= defense; return { ...r, defense, hit, crit: hit && critical && r.total >= 20 };
}
/** The damage: rolled (Overkill rolls every 1 again), doubled by a critical hit, and changed by the band when it's for an area. A Reliable weapon always does its number. */
export function harm(w, { band = null, crit = false, miss = false, plus = 0, rnd = Math.random } = {}) {
  const rel = num(tag(w, 'Reliable')); if (miss) return { rolls: [], total: rel, rel }; const text = String(w.damage ?? ''), r = rollDice(text, rnd); let rolls = r.rolls;
  if (has(w, 'Overkill')) rolls = rolls.map(n => { for (let i = 0; n === 1 && i < 50; i++) n = 1 + Math.floor(rnd() * r.sides); return n; }); let total = r.total + sum(rolls, x => x) - sum(r.rolls, x => x) + num(plus); const b = band === null ? null : bandRules(band);
  if (w.area && b) total = (b.half ? up(total / 2) : total) + b.plus; if (crit) total *= 2; return { rolls, total: Math.max(total, rel), rel };
}
/** What's left after Interdiction. Reliable damage always gets through. */
export const after = (dmg, less, rel = 0) => Math.max(num(rel), dmg - Math.max(0, less), 0);
/** Whom an area attack hits: every ship with HP except Wings: [{ u, i }] */
export const inArea = (d, g) => g.units.filter(u => !['Wing', 'Ace', 'Template'].includes(u.kind) && !down(g, u) && !aboard(d, u)).flatMap(u => u.hp.map((_, i) => ({ u: u.id, i })).filter(x => left(u, x.i) > 0));

// ------------------------------------------------------------------ rounds
/** The farthest band that's still open, from the round the gyre starts to close. */
export const farthest = (round, start = RULE.collapse) => (round < start ? 5 : [4, 2][round - start] ?? 0);
/** May this group jump away now? '' or why not. Players at Point-Blank must fall back first, once the gyre closes. */
export function stuck(g, round, start = RULE.collapse) { if (round < RULE.first) return `The drives are ready from round ${RULE.first} on.`; if (round >= start + 2) return 'It’s too late to jump away.'; return g.side === 'us' && g.band === 0 && round >= start ? 'At Point-Blank nobody can jump away. Fall back first.' : ''; }
/** Whose turn it is: players first, then by turns, until one side has nobody left. first: 'them' in an ambush. */
export function nextSide(d) { const open = s => d.groups.some(g => g.side === s && !beaten(g) && !arr(d.turns).includes(g.id)), last = d.groups.find(g => g.id === arr(d.turns).at(-1))?.side, want = last ? (last === 'us' ? 'them' : 'us') : d.first || 'us'; return open(want) ? want : open(want === 'us' ? 'them' : 'us') ? (want === 'us' ? 'them' : 'us') : ''; }
export const freshBattle = (d = {}) => ({ ...d, round: num(d.round), phase: num(d.phase), start: num(d.start, RULE.collapse) || RULE.collapse, more: num(d.more), groups: arr(d.groups).filter(g => g?.id), boards: arr(d.boards), inc: arr(d.inc), due: arr(d.due), turns: arr(d.turns), log: arr(d.log) });
const hurt = (u, i, n, skip) => { if (n > 0 && !skip) { const o = Math.min(num(u.over), n); u.over = num(u.over) - o; n -= o; } if (n) u.lost[i] = Math.max(0, num(u.lost[i]) + n); };
/** Incoming damage at one group, after what its Interdiction took off each attack (cut: { attack's id: number }). */
const settle = (d, g, cut = {}) => { for (const e of d.inc.filter(x => x.g === g.id)) { const n = after(num(e.n), e.can ? num(cut[e.id]) : 0, e.rel); if (n) d.due.push(...(e.area ? inArea(d, g) : [{ u: e.u, i: e.i || 0 }]).map(t => ({ g: g.id, ...t, n }))); } d.inc = d.inc.filter(x => x.g !== g.id); };
const deal = d => { for (const x of d.due) { const u = d.groups.find(g => g.id === x.g)?.units.find(y => y.id === x.u); if (u) hurt(u, x.i || 0, x.n); } d.due = []; };
function logistics(d) { for (const g of d.groups) { if (g.out) continue; for (const c of g.counters) if (c.kind !== 'mark' && !c.idle) c.n = Math.max(0, c.n - 1); g.counters = g.counters.filter(c => c.kind !== 'fresh' || c.n > 0); for (const u of g.units) u.spent = false; } }
function endImpact(d) { for (const g of d.groups) settle(d, g); d.inc = []; deal(d); for (const g of d.groups) for (const u of g.units) { if (u.grey && !down(g, u)) { hurt(u, 0, u.grey, true); u.grey--; } u.lock = false; } }
/** On to the next phase. The steps that need no choice are done: counters, Escorts and Wings readied, damage that waits, Greywash, Lock On, the closing gyre. */
export function forward(was) {
  const d = freshBattle(copy(was)); if (d.phase === 2) endImpact(d);
  if (!d.round || d.phase >= 4) { d.round++; d.turns = []; const far = farthest(d.round, d.start); for (const g of d.groups) if (g.side === 'us' && g.band !== null && !g.out) g.band = Math.min(g.band, far); d.phase = d.round >= Math.min(RULE.first, d.start) ? 0 : 1; } else d.phase++;
  if (d.phase === 1) logistics(d); if (d.phase === 4) for (const b of d.boards) b.in = true; d.now = ''; return d;
}
/** What a player may do to their own group from their own phone. The rest is for whoever runs the battle. */
const PLAYER = ['hurt', 'over', 'set', 'band', 'bolster', 'count', 'counter', 'uncount', 'note', 'unnote', 'use', 'bank', 'board', 'unboard', 'inc', 'did', 'lock'];
export const mayDo = (d, op, by) => (op.k === 'all' ? arr(op.ops).length > 0 && op.ops.every(o => mayDo(d, o, by)) : PLAYER.includes(op.k) && (op.k !== 'inc' || arr(op.list).every(x => x.by === op.g)) && !!d.groups.find(g => g.id === op.g && g.side === 'us' && g.who === by));
const logged = (d, op) => { d.log = [...d.log, { id: `${num(d.log.at(-1)?.id?.split('-')[0]) + 1}-${Math.floor(num(op.when) % 1e7)}`, r: d.round, text: String(op.say).slice(0, 300) }].slice(-80); return d; };
/** One thing that happens. op: { k, g (group), u (unit), ... }. Gives the new battle; an op that fits nothing changes nothing. */
export function apply(was, op) {
  if (op.k === 'all') { const d = freshBattle(copy(arr(op.ops).reduce(apply, was))); return op.say ? logged(d, op) : d; } if (op.k === 'next') return forward(was); const d = freshBattle(copy(was)), g = d.groups.find(x => x.id === op.g), u = g?.units.find(x => x.id === op.u);
  switch (op.k) {
    case 'hurt': if (u && u.hp.length) hurt(u, num(op.i), num(op.n), op.skip); break; case 'over': if (u) u.over = op.set ? Math.max(0, num(op.n)) : Math.max(num(u.over), num(op.n)); break;
    case 'set': if (u && ['lock', 'grey', 'spent', 'gone', 'plus', 'at', 'name'].includes(op.f)) u[op.f] = op.f === 'grey' ? Math.max(0, num(op.v)) : op.v; break;
    case 'band': if (g && g.side === 'us') g.band = op.v === null ? null : clamp(num(op.v), 0, farthest(d.round, d.start)); break; case 'bolster': if (g) g.bol = num(op.n); break;
    case 'counter': if (g && op.c?.id) g.counters.push(op.c); break; case 'count': { const c = g?.counters.find(x => x.id === op.c); if (c) { if (op.set !== undefined) c.n = Math.max(0, num(op.set)); else c.n = Math.max(0, c.n + num(op.n)); if (op.idle !== undefined) c.idle = op.idle; if (op.to) { c.g = op.to.g; c.u = op.to.u || ''; } } break; }
    case 'uncount': if (g) g.counters = g.counters.filter(x => x.id !== op.c); break; case 'note': if (g && op.note?.id) g.notes = [...arr(g.notes), op.note]; break; case 'unnote': if (g) g.notes = arr(g.notes).filter(n => n.id !== op.id); break;
    case 'use': if (g) { const x = arr(g.used).find(y => y.id === op.id); if (x) x.n = Math.max(0, x.n + num(op.n, 1)); else if (num(op.n, 1) > 0) g.used = [...arr(g.used), { id: op.id, n: num(op.n, 1) }]; } break;
    case 'bank': if (g) for (const k of ['a', 'd']) g.bank = { ...g.bank, [k]: Math.max(0, num(g.bank?.[k]) + num(op[k])) }; break;
    case 'board': if (op.b?.id) d.boards.push({ ...op.b, g: op.g }); break; case 'unboard': d.boards = d.boards.filter(b => b.id !== op.b || (b.g !== op.g && b.to !== op.g)); break;
    case 'did': { const b = d.boards.find(x => x.id === op.b && x.g === op.g), t = d.groups.find(x => x.id === b?.to); if (b) b.did = d.round; if (t && op.note?.id) t.notes = [...arr(t.notes), op.note]; break; }
    case 'lock': { const t = d.groups.find(x => x.id === op.t && x.side !== g?.side)?.units.find(x => x.id === op.u); if (t) t.lock = !!op.v; break; }
    case 'due': d.due.push(...arr(op.list)); break; case 'deal': deal(d); break;
    case 'inc': d.inc.push(...arr(op.list)); break; case 'drop': d.inc = d.inc.filter(e => e.id !== op.id); break; case 'settle': if (g) { settle(d, g, op.cut); if (op.now) deal(d); } break; case 'now': d.now = op.g || ''; break; case 'round': logistics(d); d.round++; break;
    case 'turn': if (g && !d.turns.includes(g.id)) { d.now = ''; d.turns.push(g.id); g.bol = Math.max(0, num(g.bol) - 1); g.notes = arr(g.notes).map(n => ({ ...n, left: num(n.left, 1) - 1 })).filter(n => n.left > 0); } break;
    case 'out': if (g) { g.out = op.v; if (op.v) { g.counters = g.counters.filter(c => c.kind !== 'flight'); d.boards = d.boards.filter(b => b.g !== g.id && b.to !== g.id); if (op.v === 'gone') for (const o of d.groups) o.counters = o.counters.filter(c => c.kind !== 'flight' || c.g !== g.id); } } break;
    case 'join': if (op.group?.id && !d.groups.some(x => x.id === op.group.id)) { const n = copy(op.group); if (d.more) for (const c of n.counters) if (c.kind === 'charge') c.n += d.more; d.groups.push(n); } break; case 'leave': d.groups = d.groups.filter(x => x.id !== op.g); d.boards = d.boards.filter(b => b.g !== op.g && b.to !== op.g); break;
    case 'score': d.score = { us: Math.max(0, num(d.score?.us) + num(op.us)), them: Math.max(0, num(d.score?.them) + num(op.them)) }; break; case 'log': break; default: return was;
  }
  return op.say ? logged(d, op) : d;
}
/** "Until the end of its next turn", as a number of turn ends: two when it's doing this in its own turn, else one. */
export const untilNext = (d, g) => (d.phase === 3 && !arr(d.turns).includes(g.id) && d.now === g.id ? 2 : 1);
/** Every boarder on this group's ships rolls against its Tenacity as the turn ends: [{ b, die, off }] */
export const repel = (d, g, rnd = Math.random) => arr(d.boards).filter(b => b.to === g.id && b.in).map(b => { const die = 1 + Math.floor(rnd() * 20); return { b, die, off: die >= num(b.ten) }; });
/** The commander's roll before a battle: d20, with a die for each trait that fits. */
export const uptime = ({ good = 0, bad = 0, spare = 0, rnd = Math.random } = {}) => { const r = check({ accuracy: num(good) + num(spare), difficulty: num(bad), rnd }); return { ...r, step: r.total >= 20 ? 2 : r.total >= 10 ? 1 : 0 }; };
