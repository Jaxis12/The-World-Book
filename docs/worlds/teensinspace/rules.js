// The numbers of Teens in Space: what a character and a ship have, what steps cost, and dice. No page code, so Node can test it.
import { TS, STATS, get, nameOf, signed } from './data.js';

export const START = { ip: 10, credits: 100, heat: 5 };
const num = (n, d = 0) => (Number.isFinite(Number(n)) ? Number(n) : d);

// ------------------------------------------------------------------ what steps cost
/** What step n (1, 2, 3…) of an Improvement or ship part costs in IP. null: there's no such step. */
export function costOf(imp, n) {
  if (!imp || n < 1) return null; const s = imp.steps || [1]; if (n <= s.length) return s[n - 1];
  return imp.more === 'same' ? s[s.length - 1] : imp.more === 'rise' ? n : null;
}
/** Getting a sacrificed step back: half its IP, rounded up. */
export const fixCost = (imp, n) => Math.ceil((costOf(imp, n) || 0) / 2);
/** Whether it can be taken again for another stat or skill. */
export const again = imp => !!imp?.pick;

// ------------------------------------------------------------------ characters
/** A character with everything in place, whatever was saved. */
export function fresh(c = {}) {
  const l = x => (Array.isArray(x) ? x : []), o = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  return { v: 1, name: '', pronouns: '', species: '', two: '', variant: '', trope: '', flaw: '', always: '', look: '', records: '', made: false, camp: '', ...c, order: l(c.order).length === 6 ? c.order : null, answers: o(c.answers), any: l(c.any), off: l(c.off), sym: c.sym && typeof c.sym === 'object' ? c.sym : null,
    imps: l(c.imps).filter(x => x?.id).map(x => ({ ...x, n: Math.max(1, num(x.n, 1)), free: num(x.free), lost: Math.min(num(x.lost), Math.max(1, num(x.n, 1))) })), gifts: l(c.gifts).filter(x => x?.part), fixes: l(c.fixes).filter(x => x?.part), items: l(c.items), hurt: l(c.hurt), ties: l(c.ties), at: Math.max(0, num(c.at)), ip: Math.max(0, num(c.ip, START.ip)), credits: Math.max(0, num(c.credits, START.credits)) };
}
/** Everything a species does, piece by piece, so a Hybrid can mix two. key: what c.off holds when it's left out. */
export function traits(s) {
  if (!s) return []; const g = s.give || {}, out = [], add = (key, good, text, x) => out.push({ key: `${s.id}:${key}`, sp: s.id, good, text, ...x });
  for (const [k, n] of Object.entries(g.stats || {})) add(`s-${k}`, n > 0, `${signed(n)} ${STATS[k]}`, { stat: k, n });
  if (g.any) for (let i = 0; i < g.any.n; i++) add(`any-${i}`, true, `+1 to a stat you pick${g.any.when ? `, ${g.any.when}` : ''}`, { any: i, not: g.any.not || [], n: 1 });
  for (const x of g.imps || []) { const id = x.id || x; add(`i-${id}`, true, `${nameOf('improvements', id)}${x.pick ? ` ${x.pick}` : ''}`, { imp: id, pick: x.pick || '' }); }
  (g.rolls || []).forEach((r, i) => add(`r-${i}`, r.n > 0, `${signed(r.n)}${r.stat ? ` ${STATS[r.stat]}` : ''}: ${r.when}`, { roll: r }));
  for (const [k, n] of Object.entries(g.die || {})) add(`d-${k}`, false, `${STATS[k]} is d${n}`, { die: k, n });
  if (g.hurt) add('hurt', false, `Attacks that hit are ${g.hurt} worse`, { hurt: g.hurt });
  (g.at || []).forEach((a, i) => add(`a-${i}`, true, a.does, { at: a }));
  if (!out.some(t => t.good)) add('bonus', true, s.bonus, {}); if (!out.some(t => !t.good)) add('drawback', false, s.drawback, {});
  return out;
}
/** The species traits a character has. A Hybrid has those of both that aren't left out. */
export function traitsOf(c) {
  const one = get('species', c.species), two = c.variant === 'hybrid' ? get('species', c.two) : null; if (!two) return traits(one);
  return [...traits(one), ...traits(two)].filter(t => !c.off?.includes(t.key));
}
/** Why a Hybrid's mix isn't right yet, or ''. */
export function hybridSays(c) {
  if (c.variant !== 'hybrid') return ''; const a = get('species', c.species), b = get('species', c.two); if (!a || !b) return 'Pick two species.'; if (a === b) return 'Pick two different species.';
  const has = traitsOf(c), all = [...traits(a), ...traits(b)]; for (const s of [a, b]) for (const good of [true, false]) if (!has.some(t => t.sp === s.id && t.good === good)) return `Take at least one ${good ? 'bonus' : 'drawback'} from ${s.name}.`;
  if (all.filter(t => t.good).every(t => has.some(h => h.key === t.key)) && has.length < all.length) return 'With all the bonuses come all the drawbacks.'; return '';
}
/** Puts the species' free Improvements on the sheet. One already bought gives its IP back. */
export function syncSpecies(c) {
  const want = traitsOf(c).filter(t => t.imp), has = (x, t) => x.id === t.imp && (x.pick || '') === (t.pick || '');
  c.imps = c.imps.filter(x => !x.free || want.some(t => has(x, t)) || (x.n -= x.free, x.free = 0, x.n > 0));
  for (const t of want) { const x = c.imps.find(y => has(y, t)), imp = get('improvements', t.imp); if (x?.free) continue; if (x) { c.ip += costOf(imp, 1) || 0; x.free = 1; } else c.imps.unshift({ id: t.imp, n: 1, free: 1, lost: 0, pick: t.pick || '', how: '' }); }
  return c;
}
const nowOf = x => Math.max(0, x.n - (x.lost || 0));
export const levelNow = (c, id) => c.imps.filter(x => x.id === id).reduce((a, x) => Math.max(a, nowOf(x)), 0);
/** A stat: { die, bonus, why: [text], ones: the die always counts as 1 }. */
export function statOf(c, k) {
  const order = c.order || get('tropes', c.trope)?.order || [], at = order.indexOf(k), why = []; let die = at < 0 ? 0 : [20, 12, 10, 8, 6, 4][at], bonus = 0, ones = false;
  for (const t of traitsOf(c)) { if (t.stat === k || (t.any !== undefined && c.any[t.any] === k)) { bonus += t.n; why.push(`${signed(t.n)} ${get('species', t.sp).name}`); } if (t.die === k) { ones = die === 4 && t.n === 4; die = t.n; why.push(`d${t.n} ${get('species', t.sp).name}`); } }
  if (c.sym?.stat === k) { bonus++; why.push('+1 Viscosean'); }
  for (const x of c.imps) if (get('improvements', x.id)?.pick === 'stat' && x.pick === k && nowOf(x)) { bonus += nowOf(x); why.push(`${signed(nowOf(x))} ${nameOf('improvements', x.id)}`); }
  return { die, bonus, why, ones };
}
/** Bonuses that only count sometimes: ticks for the dice. alone: doesn't add up with other Improvements. */
export function extras(c, k) {
  const fits = r => (!r.stat || r.stat === k) && r.not !== k, out = traitsOf(c).filter(t => t.roll && fits(t.roll)).map(t => ({ n: t.roll.n, name: get('species', t.sp).name, when: t.roll.when }));
  for (const x of c.imps) { const i = get('improvements', x.id); if (i?.roll && nowOf(x) && fits(i.roll)) out.push({ n: i.roll.n, name: i.pick === 'text' ? `${i.name.replace('…', '')} ${x.pick || ''}`.trim() : i.name, when: i.roll.when, imp: true, alone: !!i.roll.alone }); }
  if (c.sym) for (const r of get('species', 'viscosean')?.give.rolls || []) out.push({ n: r.n, name: 'Viscosean', when: r.when });
  return out;
}
/** What Adversity Tokens can buy for this character. */
export const tokenUses = c => [...traitsOf(c).filter(t => t.at).map(t => ({ ...t.at, name: get('species', t.sp).name })), ...c.imps.filter(x => nowOf(x) && get('improvements', x.id)?.at).map(x => ({ ...get('improvements', x.id).at, name: nameOf('improvements', x.id) }))];

/** Buys the next step. c is changed. Returns what went wrong, or ''. */
export function buy(c, id, pick = '') {
  const imp = get('improvements', id); if (!imp) return 'That isn’t in the book.'; if (imp.pick && !pick) return imp.pick === 'stat' ? 'Pick a stat.' : 'Say what it’s for.';
  const x = c.imps.find(y => y.id === id && (y.pick || '') === pick), n = (x?.n || 0) + 1, price = costOf(imp, n);
  if (x?.lost) return 'Restore what you sacrificed first.'; if (price === null) return 'You already have all of it.'; if (price > c.ip) return `That costs ${price} IP and you have ${c.ip}.`;
  c.ip -= price; if (x) x.n = n; else c.imps.push({ id, pick, n: 1, free: 0, lost: 0, how: '' }); return '';
}
/** Takes back the last bought step while the character is being made: the IP return. */
export function giveBack(c, i) { const x = c.imps[i]; if (!x || x.n <= x.free) return false; c.ip += costOf(get('improvements', x.id), x.n) || 0; x.n--; if (!x.n) c.imps.splice(i, 1); return true; }
export function sacrifice(c, i) { const x = c.imps[i]; if (!x || !nowOf(x)) return false; x.lost = (x.lost || 0) + 1; return true; }
export function restore(c, i) {
  const x = c.imps[i]; if (!x?.lost) return 'Nothing to restore.'; const price = fixCost(get('improvements', x.id), nowOf(x) + 1); if (price > c.ip) return `That costs ${price} IP and you have ${c.ip}.`;
  c.ip -= price; x.lost--; return '';
}

// ------------------------------------------------------------------ the ship
export const startParts = () => Object.fromEntries(TS.shipimps.filter(p => p.start).map(p => [p.id, p.start]));
export const freshShip = (d = {}) => ({ name: '', cls: '', size: '', type: '', style: '', ftl: '', text: '', heat: 0, notes: '', ...d, parts: d.parts || {}, lost: d.lost || {}, answers: d.answers || {}, done: d.done || [] });
/**
 * The ship's parts: what it started with (d.parts), what crew members paid for (their gifts: { part, ip, by }), less what was sacrificed.
 * Several people can pay for one step; it's there once it's paid in full. fixes: { part, n } steps restored.
 */
export function shipParts(d, gifts = [], fixes = []) {
  const out = []; for (const p of TS.shipimps) {
    const mine = gifts.filter(g => g.part === p.id); let n = num(d.parts?.[p.id]), paid = mine.reduce((a, g) => a + num(g.ip), 0), next = costOf(p, n + 1);
    while (next !== null && paid >= next) { paid -= next; n++; next = costOf(p, n + 1); }
    if (!n && !paid) continue; const lost = Math.max(0, Math.min(n, num(d.lost?.[p.id]) - fixes.filter(f => f.part === p.id).reduce((a, f) => a + num(f.n), 0))), now = n - lost, by = {}; for (const g of mine) by[g.by] = (by[g.by] || 0) + num(g.ip);
    out.push({ id: p.id, part: p, n, lost, now, die: p.dice && now ? p.dice[now - 1] : 0, heat: Array.isArray(p.heat) ? p.heat[now - 1] || 0 : now ? p.heat || 0 : 0, paid: next === null ? 0 : paid, next, by });
  }
  return out;
}
/** The first crew member who spent the most on the ship is its pilot: [{ by, ip }], most first. */
export function spenders(gifts) { const m = new Map(); for (const g of gifts) m.set(g.by, (m.get(g.by) || 0) + num(g.ip)); return [...m].map(([by, ip]) => ({ by, ip })).sort((a, b) => b.ip - a.ip); }
export const heatMax = parts => START.heat + (parts.find(p => p.id === 'engine')?.now || 0);
/** Heat after what others did since the ship's keeper last saved: [{ id, k: 'heat' | 'off', n, at }]. */
export function heatNow(d, acts, max) { let h = Math.min(max, num(d.heat)); for (const a of acts.filter(x => !(d.done || []).includes(x.id)).sort((x, y) => x.at - y.at)) h = a.k === 'off' ? 0 : a.k === 'heat' ? Math.max(0, Math.min(max, h + num(a.n))) : h; return h; }
export const lostNow = (d, acts) => { const lost = { ...d.lost }; for (const a of acts) if (a.k === 'lose' && !(d.done || []).includes(a.id)) lost[a.part] = num(lost[a.part]) + 1; return lost; };

// ------------------------------------------------------------------ dice
export const die = (n, rng = Math.random) => 1 + Math.floor(rng() * n);
/**
 * Rolls dice together and lets them explode: a die on its highest rolls again while the total is still short of target (null: always).
 * dice: [{ sides, name, half, ones }]. half: takes half instead of rolling. Returns { dice: [{ …, rolls, sum }], total }.
 */
export function rollDice(dice, target = null, rng = Math.random) {
  const out = dice.map(d => { const n = d.ones ? 1 : d.half ? d.sides / 2 : die(d.sides, rng); return { ...d, rolls: [n], sum: n }; }), total = () => out.reduce((a, d) => a + d.sum, 0);
  for (let go = true, guard = 0; go && guard < 200; guard++) { go = false; for (const d of out) if (!d.half && !d.ones && d.rolls[d.rolls.length - 1] === d.sides && (target === null || total() < target)) { const n = die(d.sides, rng); d.rolls.push(n); d.sum += n; go = true; } }
  return { dice: out, total: total() };
}
/** How an attack ends: attacker's total less the defender's. tough: 3 less, but it still hits by 1. worse: Reptilnae. hot: the ship's meter is full. softer: levels taken off by Heat. */
export function hit(attack, defence, { tough = 0, worse = 0, hot = false, softer = 0, sacrificed = false } = {}) {
  let by = attack - defence; if (by <= 0) return { by, level: 0 }; by += worse; if (tough) by = Math.max(1, by - tough); if (sacrificed) by = 1;
  let level = TS.wounds.findIndex(w => (w.from ?? -Infinity) <= by && by <= (w.to ?? Infinity)); if (level < 0) level = by < 5 ? 1 : by < 9 ? 2 : by < 13 ? 3 : 4;
  if (hot && !sacrificed) level = Math.min(4, level + 1); else level = Math.max(0, level - softer); return { by, level };
}
