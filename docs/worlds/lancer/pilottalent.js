// What a pilot's talents do to their own rolls, numbers and uses. No pages, no saving: tests/test_ln_pilot.mjs checks it with made-up talents.
// Which talent does what is data in the private packs (`auto` on a talent, pack/SCHEMA.md); this file knows only the kinds of effects:
//   on     changes a roll: rows() gives the ticks for a window, damageOf() what they do to the damage, madeRoll() what the roll uses up
//   act    something to use, by itself or after a roll (offers()): whyNot(), ways(), use()
//   pool   a die or dice that go up and down      state  something that's on for a while      pick  chosen until it's changed      note  a line on the sheet
// Kept in p.tal, one flat list: '<key>:round|turn|scene|mission' how often it was used, ':d' how far a pool is from its start, ':s' a state, ':c-...' a choice; turn: 1 in your own turn, -1 after it, nothing: the sheet wasn't told.
import { rollDice } from './data.js';
import { fresh, mechOf } from './rules.js';
import { autos, holds, kit, meant, mechStats, picked, tagWords } from './calc.js';
import { addHeat, nhps, rollSource } from './pilotplay.js';
const n0 = v => (Number.isFinite(Number(v)) ? Number(v) : 0), arr = a => (Array.isArray(a) ? a : a === undefined || a === null || a === '' ? [] : [a]), copy = p => fresh(JSON.parse(JSON.stringify(p)));
const val = (p, key) => n0(p.tal?.[key]), put = (p, key, v) => { if (v) p.tal[key] = v; else delete p.tal[key]; }, list = (p, LN) => (p.mechs.length ? autos(p, LN) : []);
export { autos };

// ------------------------------------------------------------------ pools, states, limits
export const pools = (p, LN) => list(p, LN).filter(e => e.pool);
const sib = (p, LN, e, id, kind) => list(p, LN).find(x => x.t === e.t && x.id === id && x[kind]);
export const poolValue = (p, e) => Math.min(e.max ?? 99, Math.max(e.min ?? 0, n0(e.start) + val(p, `${e.key}:d`)));
/** p is changed. v: a number, or 'start'. */
const setPool = (p, e, v) => put(p, `${e.key}:d`, v === 'start' ? 0 : Math.min(e.max ?? 99, Math.max(e.min ?? 0, v)) - n0(e.start)), held = (p, e) => !!e.hold && val(p, `${e.t}:${e.hold}:s`) > 0;
export function stepPool(p0, LN, key, d) { const p = copy(p0), e = pools(p, LN).find(x => x.key === key); if (e) setPool(p, e, poolValue(p, e) + n0(d)); return p; }
export const states = (p, LN) => list(p, LN).filter(e => e.state && val(p, `${e.key}:s`) > 0);
const isOn = (p, t, id) => val(p, `${t}:${id}:s`) > 0;
function turnOn(p, LN, e, n) { const m = mechOf(p); put(p, `${e.key}:s`, n ?? (arr(e.until).includes('next-end') ? (p.tal.turn === 1 ? 2 : 1) : e.n || 1)); if (e.status && m && !m.statuses.includes(e.status)) { m.statuses.push(e.status); put(p, `${e.key}:o`, 1); } }
function turnOff(p, LN, e) { const m = mechOf(p); delete p.tal[`${e.key}:s`]; if (e.status && val(p, `${e.key}:o`) && m) m.statuses = m.statuses.filter(s => s !== e.status); delete p.tal[`${e.key}:o`]; for (const x of list(p, LN)) if (x.state && x.t === e.t && x.with === e.id && isOn(p, x.t, x.id)) turnOff(p, LN, x); }
export function endState(p0, LN, key) { const p = copy(p0), e = states(p, LN).find(x => x.key === key); if (e && e.n > 1 && val(p, `${key}:s`) > 1) put(p, `${key}:s`, val(p, `${key}:s`) - 1); else if (e) turnOff(p, LN, e); return p; }
const ends = (p, LN, when) => { for (const e of states(p, LN)) if (arr(e.until).includes(when) && !(e.keep && isOn(p, e.t, e.keep)) && isOn(p, e.t, e.id)) turnOff(p, LN, e); };
/** [[how many, 'round']]. 'nhp/round': once for each NHP aboard. */
const limits = (p, LN, f) => arr(f).map(s => String(s).split('/')).map(([n, per]) => [n === 'nhp' ? nhps(p, mechOf(p), LN, true).length : n0(n) || 1, per]);
const spentOut = (p, LN, e, f = e.freq || e.per) => limits(p, LN, f).find(([n, per]) => val(p, `${e.key}:${per}`) >= n)?.[1] || '', count = (p, LN, e, f = e.freq || e.per) => { for (const [, per] of limits(p, LN, f)) put(p, `${e.key}:${per}`, val(p, `${e.key}:${per}`) + 1); };
/** "1 of 2 this round" */
export const usesLeft = (p, LN, e) => limits(p, LN, e.freq).map(([n, per]) => `${Math.max(0, n - val(p, `${e.key}:${per}`))} of ${n} left this ${per}`).join(', ');
/** Uses given back by hand. */
export function giveBack(p0, LN, key) { const p = copy(p0), e = acts(p, LN).find(x => x.key === key); if (e) for (const [, per] of limits(p, LN, e.freq)) put(p, `${key}:${per}`, Math.max(0, val(p, `${key}:${per}`) - 1)); return p; }

// ------------------------------------------------------------------ does it count now?
const hot = (p, m, LN) => { const { heatcap } = mechStats(p, m, LN); return heatcap > 0 && m.heat * 2 >= heatcap; };
/** true, false, or null: only the table can say. x: { k: the weapon, skill, how, who, lock: Lock On is used up by this attack } */
function fits(p, LN, e, x = {}) {
  const w = e.when; if (!w) return true; const m = mechOf(p); let all = true; const no = v => { if (v === null && all) all = null; return v === false; };
  if (['weapon', 'size', 'near', 'tag', 'part', 'ref', 'kind'].some(k => w[k] !== undefined) && !(x.k && meant(w, x.k))) return false; if (w.basic && !arr(w.basic).includes(x.k?.basic)) return false;
  if (w.skill && !arr(w.skill).includes(x.skill) || w.how && w.how !== x.how || w.who && w.who !== x.who) return false; if (w.danger && !hot(p, m, LN)) return false; if (w.status && !arr(w.status).some(s => m.statuses.includes(s))) return false;
  if (w.state && !arr(w.state).every(s => (s[0] === '!' ? !isOn(p, e.t, s.slice(1)) : isOn(p, e.t, s)))) return false; if (w.picked && !picked(p, e.t, w.picked)) return false; if (w.has && !kit(p, m, LN).some(k => k.kind === 'weapon' && meant({ weapon: w.has }, k))) return false; if (w.works && !kit(p, m, LN).some(k => k.ref === w.works && !k.broken)) return false;
  if (w.lock !== undefined && x.lock !== undefined && w.lock !== !!x.lock) return false; if (w.turn && no(p.tal.turn ? p.tal.turn === 1 : null)) return false; if (w.began && no(p.tal.turn === 1 ? String(p.tal.began || '').split(' ').includes(w.began) : p.tal.turn ? false : null)) return false; return all;
}
/** Words with the pilot's own numbers in them: {save} {speed} {speed2} {sensors} {pool die} */
export function fill(s, p, LN, e) { const m = mechOf(p); if (!/\{/.test(s || '') || !m) return s || ''; const st = mechStats(p, m, LN); return s.replace(/\{(\w+)(?: (\w+))?\}/g, (z, a, b) => (a === 'speed2' ? st.speed * 2 : a === 'pool' ? poolValue(p, sib(p, LN, e, b, 'pool') || {}) : st[a] ?? z)); }

// ------------------------------------------------------------------ rolls
const PER = { round: 'you’ve had it this round', turn: 'you’ve had it this turn', scene: 'you’ve had it this scene', mission: 'you’ve had it this mission' };
const NO = { engaged: 'no Difficulty for being Engaged', cover: 'cover doesn’t count' };
/** "+1 Accuracy", "+1d6 Energy on a critical hit": what a row gives, in words. */
export function gives(e, acc = n0(e.acc)) {
  const crit = e.nat ? '' : e.crit ? ' on a critical hit' : ''; return [acc ? `+${Math.abs(acc)} ${acc > 0 ? 'Accuracy' : 'Difficulty'}` : '', e.damage ? `${e.damage.map(d => d.join(' ')).join(' + ')} damage` : '', e.dice ? `+${e.dice}${e.type ? ` ${e.type}` : ''} bonus damage${crit}` : '', ...(e.dmg || []).map(d => `+${d.join(' ')} on a hit`), ...(e.tags || []).map(t => `${tagWords(t)}${crit}`), e.max ? 'the highest damage there is' : '', e.half ? 'half damage' : '', e.nobonus ? 'no bonus damage' : '', ...arr(e.no).map(k => NO[k] || ''), e.heat ? `${e.heat} heat for you` : '', e.cool ? `clears ${e.cool} heat of yours` : '', (e.clears || []).length ? 'clears more' : '', arr(e.resist).length ? `Resistance to ${arr(e.resist).join(' and ')}` : '', e.zero ? 'it takes all the damage' : ''].filter(Boolean).join(', ');
}
/**
 * The ticks a window shows for the pilot's talents: [{ id, e, on, acc, words, why }]. on: it counts by itself; without: the table or the pilot decides, or it's been had (why).
 * how: 'attack' | 'tech' | 'skill' | 'hurt' | 'stabilize' | 'turn'. Nothing for a pilot on foot: talents are for mechs, except where one says so (who).
 */
export function rows(p, LN, how, x = {}) {
  const out = []; if (!mechOf(p) || x.k?.pilot) return out;
  for (const e of list(p, LN)) {
    for (const [i, b] of (e.pool ? e.by || [] : []).entries()) if (arr(b.on).includes(how) && fits(p, LN, { ...b, t: e.t }, x) !== false && !held(p, e)) { const had = b.per && val(p, `${e.key}:${b.per}`) >= 1; if (!had && !(b.to === 'start' && !val(p, `${e.key}:d`))) out.push({ id: `${e.key}:by${i}`, e, by: b, on: !b.ask, acc: 0, words: `${fill(b.words, p, LN, e)} (now ${poolValue(p, e)})`, why: '', gives: e.pool }); }
    if (!arr(e.on).includes(how) || e.act) continue; const f = fits(p, LN, e, x); if (f === false) continue; if (e.need && Object.entries(e.need).some(([id, v]) => poolValue(p, sib(p, LN, e, id, 'pool') || {}) !== v)) continue;
    const acc = e.acc && typeof e.acc === 'object' ? poolValue(p, sib(p, LN, e, e.acc.pool, 'pool') || {}) : n0(e.acc); if (e.acc && !acc) continue; let on = !e.ask && !e.choice && f === true, why = '';
    if (e.first && p.tal.turn !== 1) { on = false; why = p.tal.turn ? 'it isn’t your turn now' : 'tick it if this is your own turn'; } else if (e.first && val(p, `${e.key}:turn`)) { on = false; why = 'it isn’t your first this turn'; } const gone = spentOut(p, LN, e); if (gone) { on = false; why = PER[gone] || 'used'; }
    out.push({ id: e.key, e, on, acc, words: fill(e.words, p, LN, e), why, gives: gives(e, acc) });
  } return out;
}
/** Ticks or unticks a row; the others that hang on the same fact at the table go along when it's ticked. */
export const tick = (l, id, v) => { const r = l.find(x => x.id === id), same = r && typeof r.e.ask === 'string' && !r.by && r.e.ask; return l.map(x => (x.id === id || (v && same && !x.by && x.e.ask === same && !x.why) ? { ...x, on: v } : x)); };
/** For the same attack on another target: what was decided stays, counters are read again. */
export const again = (old, now) => [...old.filter(r => !r.by && typeof r.e.acc !== 'object'), ...now.filter(r => r.by || typeof r.e.acc === 'object')];
export const lifted = l => new Set((l || []).filter(r => r.on && !r.by).flatMap(r => arr(r.e.no)));
/** What the ticked rows and the ammunition do to an attack: { damage, tags, how: for rollDamage, lines: what follows, with who says so } */
export function damageOf(p, LN, l, w, { how = 'hit', nat = 0, load = null } = {}) {
  const crit = how === 'crit', on = l.filter(r => r.on && !r.by), hits = on.filter(r => (!r.e.crit || crit) && (!r.e.nat || (crit && nat === r.e.nat))), free = on.some(r => r.e.nobonus), swap = on.find(r => r.e.damage), tags = [...w.tags, ...on.filter(r => !r.e.crit).flatMap(r => r.e.tags || []), ...(load?.tags || [])];
  const line = r => { const say = r.e.say && (r.e.at === 'any' || how !== 'miss') ? fill(r.e.say, p, LN, r.e) : '', t = how === 'miss' ? [] : (r.e.tags || []).map(tagWords), sum = [r.e.dice ? gives({ dice: r.e.dice, type: r.e.type }) : '', ...t, r.e.max ? 'the highest damage there is' : '', r.e.half && how !== 'miss' ? 'half damage' : '', how === 'miss' ? '' : (r.e.dmg || []).map(d => `+${d.join(' ')}`).join(', ')].filter(Boolean).join(', '); return [sum, say].filter(Boolean).join('. '); };
  return { damage: [...(swap ? swap.e.damage : w.damage), ...hits.flatMap(r => r.e.dmg || [])], tags, bonus: free ? null : hits.filter(r => r.e.dice).map(r => [r.e.dice, r.e.type || '']), max: hits.some(r => r.e.max), half: how !== 'miss' && hits.some(r => r.e.half), as: load?.type || '', bonusAs: load?.bonus || '', lines: [...hits.map(r => [r.e.from, line(r)]), ...(load && how !== 'miss' ? [[load.from, [load.name, ...(load.tags || []).map(tagWords), load.type ? `${load.type} damage` : '', load.bonus ? `bonus damage is ${load.bonus}` : '', fill(load.say, p, LN, load)].filter(Boolean).join(', ')]] : [])].filter(([, s]) => s) };
}
/** The roll was made: { p, said, stress }. x as for rows, and { how: 'hit'|'crit'|'miss', nth: 0 for the first target }. */
export function madeRoll(p0, LN, kind, l, x = {}) {
  let p = copy(p0), heat = 0; const said = [], m = mechOf(p), nth = n0(x.nth), on = l.filter(r => r.on), fits1 = at => (at === 'any' ? !nth : at === 'hit' ? x.how === 'hit' || x.how === 'crit' : at === x.how); if (!m) return { p, said: '', stress: 0 };
  if (!nth) { if (p.tal.turn === 1) for (const e of list(p, LN)) if (e.first && (arr(e.on).includes(kind) || !Object.keys(e.when || {}).some(k => ['weapon', 'size', 'near', 'tag', 'ref'].includes(k))) && ['attack', 'tech'].includes(kind) && fits(p, LN, { t: e.t, when: Object.fromEntries(Object.entries(e.when || {}).filter(([k]) => ['weapon', 'size', 'near', 'tag', 'ref'].includes(k))) }, x) !== false) put(p, `${e.key}:turn`, val(p, `${e.key}:turn`) + 1);
    for (const r of on.filter(q => !q.by)) { const e = r.e; if (e.per) count(p, LN, e); for (const [id, v] of Object.entries(e.set || {})) { const q = sib(p, LN, e, id, 'pool'); if (q) { setPool(p, q, v); said.push(`${q.pool} back to ${poolValue(p, q)}`); } } heat += n0(e.heat); if (e.cool) { m.heat = Math.max(0, m.heat - e.cool); said.push(`${e.cool} heat cleared`); } if (e.off) { const s = sib(p, LN, e, e.off, 'state'), n = val(p, `${e.t}:${e.off}:s`) - 1; if (s) { if (n > 0) put(p, `${s.key}:s`, n); else turnOff(p, LN, s); } } }
    if (['attack', 'tech'].includes(kind)) ends(p, LN, 'attack'); }
  for (const { e, by } of on.filter(q => q.by)) if (fits1(by.at || 'any')) { setPool(p, e, by.to === 'start' ? 'start' : poolValue(p, e) + n0(by.n)); if (by.per) put(p, `${e.key}:${by.per}`, 1); said.push(`${e.pool}: ${poolValue(p, e)}`); }
  let stress = 0; if (heat) { const h = addHeat(p, LN, heat); p = h.p; stress = h.stress; said.push(`${heat} heat for you`); } return { p, said: said.join(', '), stress };
}

// ------------------------------------------------------------------ ammunition: charges of a system that change an attack
/** [{ id, name, cost, type, bonus, tags, say, from, key, left }] for this weapon, once a hit is there. */
export function loads(p, LN, k) {
  if (k.pilot || !mechOf(p)) return []; return list(p, LN).filter(e => e.ammo && fits(p, LN, e, { k }) !== false).flatMap(e => { const box = kit(p, mechOf(p), LN).find(y => y.ref === e.ammo && !y.broken), gone = spentOut(p, LN, e); return box ? (e.of || []).map(o => ({ ...o, t: e.t, from: e.from, key: e.key, e, box: box.key, left: box.left, why: gone ? PER[gone] : box.left < o.cost ? 'not enough charges' : '' })) : []; });
}
/** Charges spent on a hit. first: the first roll of this attack was a critical hit. */
export function spendLoad(p0, LN, o, first) { const p = copy(p0), m = mechOf(p), free = o.e.free === 'crit' && first; count(p, LN, o.e); if (!free) m.used[o.box] = n0(m.used[o.box]) + o.cost; return { p, said: free ? `${o.name}: a critical hit, so no charges` : `${o.name}: ${o.cost} ${o.cost === 1 ? 'charge' : 'charges'}, ${o.left - o.cost} left` }; }

// ------------------------------------------------------------------ things to use
/** Everything a talent lets the pilot do: its actions as the book lists them, with what the data adds. */
export function acts(p, LN) {
  const l = list(p, LN), out = []; if (!p.mechs.length) return out;
  for (const [t, rank] of Object.entries(p.talents)) { const x = LN.by.talents?.[t], own = l.filter(e => e.t === t && e.act), off = (x?.auto || []).filter(e => e.drop && n0(e.r) <= rank).map(e => e.act), used = new Set(); if (!x) continue;
    for (const r of x.ranks || []) if (r.n <= rank) for (const a of r.actions || []) { if (off.includes(a.name) || used.has(a.name)) continue; used.add(a.name); const e = own.find(o => o.act === a.name); out.push({ ...a, id: a.name, act: a.name, t, r: r.n, from: `${x.name}: ${r.name}`, key: `${t}:${a.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 16)}`, ...e, kind: e?.kind || a.kind, freq: e?.freq || a.freq }); } out.push(...own.filter(e => !used.has(e.act))); } return out;
}
export const actOf = (p, LN, key) => acts(p, LN).find(e => e.key === key);
const DOES = ['freq', 'cost', 'need', 'set', 'step', 'gives', 'ends', 'roll', 'sum', 'heat', 'fix', 'clears', 'open', 'or', 'repairs', 'uses', 'mend'];
/** Is there anything for a button to do? */
export const usable = e => DOES.some(k => e[k] !== undefined);
/** '' when it can be used now, or why not. */
export function whyNot(p, LN, e) {
  const m = mechOf(p); if (!m) return 'You have no mech.'; if (m.statuses.includes('wreck')) return 'Your mech is a wreck.'; if (arr(e.freq).some(f => /^nhp/.test(f)) && !nhps(p, m, LN, true).length) return 'You have no NHP aboard.'; const gone = spentOut(p, LN, e, e.freq); if (gone) return `Used: it comes back ${{ round: 'when your next turn starts', turn: 'next turn', scene: 'in the next scene', mission: 'in the next mission' }[gone] || 'later'}.`;
  const w = e.when || {}, st = arr(w.state).find(s => (s[0] === '!' ? isOn(p, e.t, s.slice(1)) : !isOn(p, e.t, s))); if (st) { const q = sib(p, LN, e, st.replace('!', ''), 'state')?.state || 'something'; return st[0] === '!' ? `Not while this is on: ${q}.` : `Only while this is on: ${q}.`; }
  if (w.has && !kit(p, m, LN).some(k => k.kind === 'weapon' && meant({ weapon: w.has }, k))) return `You have no ${arr(w.has).join(' or ')}.`; if (w.works && !kit(p, m, LN).some(k => k.ref === w.works && !k.broken)) return 'Its system is destroyed, or not aboard.';
  for (const [id, n] of Object.entries(e.cost || {})) { const q = sib(p, LN, e, id, 'pool'); if (q && poolValue(p, q) < (n === 'any' ? 1 : n)) return `No ${q.pool} left.`; } for (const [id, v] of Object.entries(e.need || {})) { const q = sib(p, LN, e, id, 'pool'); if (q && poolValue(p, q) !== v) return `Your ${q.pool} has to show ${v}: it’s at ${poolValue(p, q)}.`; }
  if (e.repairs && mechStats(p, m, LN).repcap - m.repairs < e.repairs) return 'Not enough Repairs left.'; return '';
}
/** The buttons it needs: [{ id, name, e }]. More than one where there's a choice. */
export function ways(p, LN, e) {
  const m = mechOf(p); if (e.or) return e.or.map((o, i) => ({ id: String(i), name: o.name, e: { ...e, or: undefined, ...o, act: e.act, id: e.id } })).filter(o => !whyNot(p, LN, o.e) || !o.e.need); const on = arr(e.clears).filter(s => m.statuses.includes(s));
  if (on.length > 1) return on.map(s => ({ id: s, name: `Use, and clear ${LN.by.statuses?.[s]?.name || s}`, e: { ...e, clears: [s] } })); const any = Object.entries(e.cost || {}).find(([, n]) => n === 'any'); if (any) { const n = poolValue(p, sib(p, LN, e, any[0], 'pool') || {}); return Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: `Use ${i + 1}`, e: { ...e, cost: { [any[0]]: i + 1 }, dice: i + 1 } })); }
  return [{ id: '', name: e.roll ? `Roll ${e.roll}` : 'Use', e }];
}
/** Does it. way: from ways(). { p, said, stress, good: for a roll against a goal } */
export function use(p0, LN, e0, way = '', rnd = Math.random) {
  const why = whyNot(p0, LN, e0), w = !why && (ways(p0, LN, e0).find(x => x.id === String(way)) || ways(p0, LN, e0)[0]); if (!w || whyNot(p0, LN, w.e)) return { p: p0, said: why || 'That isn’t possible now.', stress: 0, no: true }; const e = w.e; let p = copy(p0), heat = 0, good = true; const m = mechOf(p), said = [], words = fill(e.say, p, LN, e); count(p, LN, e, e.freq); const pool = id => sib(p, LN, e, id, 'pool'); if (e.show && pool(e.show)) said.push(`By ${poolValue(p, pool(e.show))}`);
  for (const [id, n] of Object.entries(e.cost || {})) { const q = pool(id); if (q) setPool(p, q, poolValue(p, q) - n0(n)); } for (const [id, v] of Object.entries(e.set || {})) if (pool(id)) setPool(p, pool(id), v); for (const [id, n] of Object.entries(e.step || {})) if (pool(id) && !held(p, pool(id))) setPool(p, pool(id), poolValue(p, pool(id)) + n);
  if (e.dice) { const r = rollDice(`${e.dice}d6`, rnd).rolls; good = r.some(x => x >= e.goal); said.push(`${r.join(', ')} on the dice: ${good ? 'it works' : 'it doesn’t help'}`); } let n = 0; if (e.roll) { n = rollSource(e.roll, { rnd })?.total || 0; said.push(`${n}${e.type ? ` ${e.type}` : ''}${e.unit ? ` ${e.unit}` : ''}`); }
  if (e.sum) { const more = e.sum.state && isOn(p, e.t, e.sum.state) ? n0(e.sum.more) : 0; n = n0(e.sum.base) + n0(e.sum.nhp) * nhps(p, m, LN, true).length + more; said.push(`${n}${e.type ? ` ${e.type}` : ''}${more && e.sum.say ? `, ${e.sum.say}` : ''}`); }
  if (e.heat) heat = e.heat === 'half' ? Math.ceil(n / 2) : e.heat === 'size+1' ? Math.ceil((String(mechStats(p, m, LN).size) === '1/2' ? .5 : n0(mechStats(p, m, LN).size)) + 1) : rollSource(e.heat, { rnd })?.total || 0;
  const clears = arr(e.clears).filter(s => m.statuses.includes(s)); if (clears.length) { m.statuses = m.statuses.filter(s => !clears.includes(s)); said.push(`${clears.map(s => LN.by.statuses?.[s]?.name || s).join(', ')} cleared`); } const fix = e.fix || {}; if (fix.burn !== undefined) { m.burn = 0; said.push('the Burn is out'); } if (fix.over) { m.over = Math.max(m.over, fix.over); said.push(`Overshield ${m.over}`); } if (fix.cool) { m.heat = Math.max(0, m.heat - fix.cool); said.push(`${fix.cool} heat cleared`); }
  if (e.repairs) { m.repairs += e.repairs; said.push(`${e.repairs} Repairs`); } if (e.mend?.structure) m.structure = Math.max(0, m.structure - e.mend.structure); if (e.uses) for (const k of kit(p, m, LN)) if (k.used) m.used[k.key] = Math.max(0, k.used - e.uses);
  for (const id of arr(e.ends)) { const s = sib(p, LN, e, id, 'state'); if (s) turnOff(p, LN, s); } for (const id of arr(e.gives)) { const s = sib(p, LN, e, id, 'state'); if (s) turnOn(p, LN, s, e.keepOn ? 99 : undefined); } if (e.save) ends(p, LN, 'attack');
  let stress = 0; if (heat) { const h = addHeat(p, LN, heat); p = h.p; stress = h.stress; said.push(h.said); } for (const id of new Set(['cost', 'set', 'step'].flatMap(k => Object.keys(e[k] || {})))) { const q = pools(p, LN).find(x => x.t === e.t && x.id === id); if (q) said.push(`${q.pool}: ${poolValue(p, q)}`); }
  return { p, said: said.join('. '), words, stress, good, open: good ? e.open || '' : '', again: e.again || '' };
}
/** What talents add once a roll is there: acts with `after`. x: { k, how: 'hit'|'crit'|'miss', lock, skill }. sure: false when a condition is the table's to say. */
export function offers(p, LN, kind, x) {
  if (x.k?.pilot || !mechOf(p)) return []; const now = { hit: ['any', 'hit'], crit: ['any', 'hit', 'crit'], miss: ['any', 'miss'] }[x.how] || ['any'];
  return acts(p, LN).filter(e => e.after && now.includes(e.after) && arr(e.on || 'attack').includes(kind) && !(e.first && p.tal.turn && val(p, `${e.key}:turn`) !== 1)).map(e => ({ e, f: fits(p, LN, e, { lock: false, ...x }) })).filter(o => o.f !== false).map(o => ({ e: o.e, sure: o.f === true, why: whyNot(p, LN, o.e) }));
}
/** Lines for the sheet: [{ from, words }] */
export const notes = (p, LN) => list(p, LN).filter(e => e.note && fits(p, LN, e) === true).map(e => ({ from: e.from, words: fill(e.note, p, LN, e) }));
export const choices = (p, LN) => list(p, LN).filter(e => e.pick || e.choose || e.optional);
/** Sets a choice: key as in choices(), what: 'pick', 'type', 'damage', 'range' or 'off'. */
export function choose1(p0, LN, key, what, v, most = 0) { const p = copy(p0), k = `${key}:c-${what}`; if (what !== 'pick') { put(p, k, v || 0); return p; } const had = String(p.tal[k] || '').split(',').filter(Boolean), l = had.includes(v) ? had.filter(x => x !== v) : [...had, v].slice(-Math.max(1, most)); put(p, k, l.join(',')); return p; }

// ------------------------------------------------------------------ when things come back
const wipe = (p, ...ends) => { for (const k of Object.keys(p.tal)) if (ends.some(e => k.endsWith(`:${e}`))) delete p.tal[k]; }, resetPools = (p, LN, when) => { for (const e of pools(p, LN)) if (arr(e.reset).includes(when)) setPool(p, e, 'start'); };
/** Your turn starts: reactions and what's "1/round" come back (the book: reactions, at the start of your next turn). */
export function turnStart(p0, LN) { const p = copy(p0), m = mechOf(p); wipe(p, 'round', 'turn'); p.tal.turn = 1; delete p.tal.began; if (m?.statuses.length) p.tal.began = m.statuses.join(' '); ends(p, LN, 'start'); for (const e of list(p, LN)) if (e.state && e.begins === 'start') turnOn(p, LN, e); return p; }
export function turnEnd(p0, LN) { const p = copy(p0); wipe(p, 'turn'); p.tal.turn = -1; delete p.tal.began; for (const e of states(p, LN)) if (arr(e.until).includes('next-end')) { const n = val(p, `${e.key}:s`); if (n < 50) { if (n > 1) put(p, `${e.key}:s`, n - 1); else turnOff(p, LN, e); } } ends(p, LN, 'end'); return p; }
export function sceneEnd(p0, LN) { const p = copy(p0); for (const e of states(p, LN)) if (isOn(p, e.t, e.id)) turnOff(p, LN, e); wipe(p, 'round', 'turn', 'scene'); delete p.tal.turn; delete p.tal.began; resetPools(p, LN, 'scene'); return p; }
/** After an hour's rest: the scene is over too. */
export function rested(p0, LN) { const p = sceneEnd(p0, LN); resetPools(p, LN, 'rest'); for (const e of pools(p, LN)) if (e.rest && !poolValue(p, e)) setPool(p, e, e.rest); return p; }
/** After a Full Repair. mission: a new one starts. Choices stay. */
export function repaired(p0, LN, mission = false) { const p = rested(p0, LN); resetPools(p, LN, 'full'); if (mission) wipe(p, 'mission'); return p; }
/** Is there anything that ends with a scene, or a turn? */
export const hasScene = (p, LN) => list(p, LN).some(e => arr(e.reset).includes('scene') || arr(e.freq).some(f => /scene/.test(f)) || e.state || arr(e.on).includes('scene'));
/** Limited systems that get a charge back for each thing of theirs still lying about when the scene ends: [{ k, from }] */
export const sceneBack = (p, LN) => { const e = list(p, LN).find(x => arr(x.on).includes('scene') && x.refund), m = mechOf(p); return e && m ? kit(p, m, LN).filter(k => k.used && k.most && holds(k.x, e.refund)).map(k => ({ k, from: e.from, what: e.refund })) : []; };
