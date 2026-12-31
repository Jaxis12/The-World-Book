// Cyberpunk RED on the table. Every number of the book (distances, damage, injuries) comes in on the cards and in '@tables' (cards.mjs), never from here: this file is public.
// The sums are the same as on the Cyberpunk book's own fight page (docs/worlds/cyberpunkred/rules.js, soak and check); test_cpr.mjs holds the two side by side.
// Page numbers are the core book's. Dodging (the owner, 2026-12-31): when it costs nothing it just happens; when it costs something (giving up the number of the distance) the player is asked, unless they switch on "auto".
import { roll, sign, sum } from './dice.js';
import { CYBER as E } from './effects.js';
export const id = 'cyberpunkred', order = 'init', initDie = 10, openHp = true;
export const CONDS = Object.fromEntries(Object.entries(E).filter(([, e]) => !e.own).map(([k, e]) => [k, e.n]));
export const ICONS = [['action', 'Action']];
const num = (x, d = 0) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : d), has = (now, ...l) => (now.statuses || []).some(s => l.includes(s.id || s)), drop = (now, k) => { now.statuses = now.statuses.filter(s => (s.id || s) !== k); }, give = (now, k, more = {}) => { if (!has(now, k)) now.statuses.push({ id: k, ...more }); };
export const woundOf = (hp, max) => (hp >= max ? 'fine' : hp < 1 ? 'mortal' : hp < Math.ceil(max / 2) ? 'serious' : 'light'), PAIN = { serious: -2, mortal: -4 }, HEAL = { light: 10, serious: 13, mortal: 15 };
const WORD = { fine: 'unhurt', light: 'lightly wounded', serious: 'seriously wounded', mortal: 'mortally wounded' };
export const fresh = card => { const s = card.start || {}; return { hp: s.hp ?? card.hp, sp: { ...card.sp, ...(s.sp || {}) }, inj: (s.inj || []).map(i => ({ ...i })), dsp: s.dsp || 0, used: { ...(s.used || {}) }, statuses: [], fire: 0, luck: 0, lucky: 0, jam: {}, out: false, ...(card.shield ? { shield: { n: card.shield.n, hp: s.shield ?? card.shield.hp, max: card.shield.hp } } : {}) }; };
const state = (card, now) => woundOf(now.hp, card.hp), hurtBy = (now, k) => sum(now.inj.map(i => num(i.mods?.[k])));
export const speed = (card, now) => { if (now.out || has(now, 'prone', 'held', 'unconscious') || now.rooted) return 0; const slow = hurtBy(now, 'MOVE') + (state(card, now) === 'mortal' ? -6 : 0); return slow ? Math.min(card.speed, Math.max(1, card.speed + slow)) : card.speed; };
const asleep = now => now.out || has(now, 'unconscious');
export const budget = (card, now) => ({ cap: speed(card, now), move: 0, action: asleep(now) || now.stunned ? 0 : 1, hits: 0, bonus: 0, reaction: 0, did: [], trail: [], safe: true });
export const times = () => 1, down = (card, now) => now.out, threat = () => 0, leaving = () => [], passes = () => ({ pass: 'block', stop: false });
/** What everybody rolls with: wounds and injuries on top of the base on the card. what: 'ranged', 'melee' or '' (anything else). */
function mods(card, now, what = '') { const l = [], w = PAIN[state(card, now)]; if (w) l.push([WORD[state(card, now)], w]); for (const i of now.inj) for (const [k, v] of Object.entries(i.mods || {})) if (k === 'actions' || k === what) l.push([i.name, v]); if (has(now, 'held', 'holding')) l.push(['in a grapple', card.grab ?? -2]); return l; }
const plus = l => sum(l.map(x => x[1])), said = l => l.map(([w, n]) => ` ${sign(n)} (${w})`).join('');
/** The number to beat over this many spaces, for the screen. null: too far, or it isn't shot. */
export const dvFor = (act, d, ft) => (act.dvs ? dvAt(act, metres(d, ft)) : null), metresOf = (d, ft) => metres(d, ft);
const canDodge = (card, now) => !!card.dodge && !asleep(now) && !now.inj.some(i => i.mods?.noDodge) && !has(now, 'held');
const dvAt = (act, m) => { const b = (act.dvs || []).find(([to]) => m <= to); return b && b[1] !== null && !(act.far && m > act.far) ? b[1] : null; }, metres = (d, ft) => Math.max(1, d) * ft;

// ---------------------------------------------------------------- what an action costs
export function pay(turn, now, card, act) {
  if (now.out) return 'They’re out of the fight.'; if (has(now, 'unconscious')) return 'They’re unconscious.'; const gun = act.pool || act.id, left = act.max ? act.max - (now.used[gun] || 0) : 0;
  if (act.kind === 'reload') { if (!(now.used[gun] > 0)) return 'It’s fully loaded.'; } else if (act.uses && left < act.uses) return left > 0 ? `Only ${left} left in it: reload first.` : 'It’s empty: reload first.'; else if (act.max && !act.uses && left < 1) return 'None left.';
  if (now.jam[gun] && act.uses) return 'It’s jammed: clear it first.'; if (has(now, 'held', 'holding') && act.hands > 1) return 'Two-handed weapons don’t work in a grapple.'; if (act.kind === 'stand' && !has(now, 'prone')) return 'They’re standing already.'; if (act.kind === 'dash' && has(now, 'prone')) return 'Get up first.';
  if (act.cost === 'action') { const quick = act.kind === 'attack' && act.rof >= 2; if (quick && turn.hits > 0) turn.hits--; else { if (turn.action < 1) return turn.hits > 0 ? 'Only one more quick attack: a weapon that fires twice a turn.' : 'The Action is used.'; turn.action--; if (quick) turn.hits = 1; } }
  turn.did.push(act.id); if (act.uses) now.used[gun] = (now.used[gun] || 0) + act.uses; else if (act.max && act.kind !== 'reload') now.used[gun] = (now.used[gun] || 0) + 1; return '';
}
export function effect(turn, now, card, act) { if (act.kind === 'dash') { turn.cap += speed(card, now); } if (act.kind === 'stand') { drop(now, 'prone'); turn.cap = turn.move + speed(card, now); } if (act.kind === 'reload') delete now.used[act.pool]; }
const me = (id, n, cost, kind, text = '') => ({ id, n, cost, kind, basic: true, self: true, text });
export const extraActs = now => [...(has(now, 'holding') ? [me('choke', 'Choke', 'action', 'choke', 'Their BODY straight to the hit points, past the armor. Three rounds in a row and they’re out cold (p. 177).'), me('slam', 'Throw them down', 'action', 'slam', 'BODY straight to the hit points, and they’re prone. The grapple ends (p. 177).'), me('letgo', 'Let go', 'free', 'letgo')] : []), ...(has(now, 'held') ? [me('escape', 'Break free', 'action', 'escape', 'Another Grab against whoever holds them (p. 177).')] : []), ...(has(now, 'prone') ? [{ id: 'stand', n: 'Get up', cost: 'action', kind: 'stand', basic: true, self: true, text: 'Until then they can’t move (p. 169).' }] : []), ...(now.fire > 0 ? [{ id: 'putout', n: 'Put out the fire', cost: 'action', kind: 'putout', basic: true, self: true, text: `Otherwise it does ${now.fire} at the end of each turn (p. 180).` }] : []), ...Object.keys(now.jam || {}).map(k => ({ id: `clear~${k}`.slice(0, 60), n: `Clear the jam: ${k}`, cost: 'action', kind: 'clear', gun: k, basic: true, self: true, text: '' }))];
export const reachIn = (act, ft = 2) => (act.dvs ? Math.floor(Math.min(act.far || Infinity, act.dvs.filter(b => b[1] !== null).at(-1)?.[0] || 0) / ft) : Math.max(1, Math.floor((act.reach || 2) / ft)));
/** Whether it can be done, and the number the distance asks for: { dv, may (they could dodge), why }. odds is how far an average roll is above it. */
export function aim(card, now, act, target, o) {
  const m = metres(o.d, o.ft); if (act.kind === 'heal') { if (o.d > 1) return { red: `${target.name} is too far away: they have to be next to them.` }; const c = o.theirs, t = target.now; if (!c || !t || t.out) return { red: `${target.name} is past helping.` }; return HEAL[state(c, t)] && !t.stable ? { acc: 0, why: [] } : { red: `${target.name} doesn’t need that.` }; }
  if (act.kind === 'text') return { acc: 0, why: [] }; if (!o.sees && !o.area) return { red: `They can’t see ${target.name}.` }; const l = mods(card, now, act.dvs ? 'ranged' : 'melee'), base = act.bonus + plus(l) + 5.5;
  if (!act.dvs) return o.d > Math.max(1, Math.floor((act.reach || 2) / o.ft)) ? { red: `${target.name} is out of reach.` } : { acc: 0, odds: base - (o.theirs?.evade || 8) - 5.5, contest: true, why: l.map(x => x[0]) };
  const dv = dvAt(act, m); if (dv === null) return { red: `${target.name} is too far away: ${m} m.` }; return { acc: 0, dv, odds: base - dv, may: !!(o.theirs && target.now && canDodge(o.theirs, target.now)), why: l.map(x => x[0]) };
}

// ---------------------------------------------------------------- the dice
const one = (label, add) => [{ label, dice: '1d10', keep: 0, add }], actOf = (card, a) => a.own || card.acts.find(x => x.id === a.act);
export function needs(card, a) {
  if (a.kind === 'react') return []; if (a.kind === 'init') return one('Roll 1d10 for initiative', card.init || 0); if (a.kind === 'again') return [{ label: a.first === 10 ? 'A 10! Roll 1d10 more, it’s added' : 'A 1. Roll 1d10 more, it’s taken off', dice: '1d10', keep: 0, add: 0, minus: a.first === 1 }];
  if (a.kind === 'save') return one(`Roll 1d10: with ${a.pen} on it, stay under ${card.ds}. A 10 always fails`, a.pen); if (['hit', 'evade', 'aid', 'calm', 'resist'].includes(a.kind)) return one('Roll 1d10', a.add || 0);
  if (a.kind === 'injury') return [{ label: 'Critical injury! Roll 2d6', dice: '2d6', keep: 0, add: 0 }]; const d = actOf(card, a)?.dmg?.[0]; if (!d?.d) return []; const n = Number(d.d.split('d')[0]); return [{ label: `Roll ${d.d} damage`, dice: d.d, keep: 0, add: d.add || 0 }, { label: 'How many sixes are in there?', dice: '', keep: 0, add: 0, span: [0, n] }];
}
/** LUCK is chosen before the dice (p. 130): "lucky" waits for the next roll that's made. */
const luck = (card, now) => { const n = Math.min(now.lucky || 0, Math.max(0, (card.luck || 0) - now.luck)); now.luck += n; now.lucky = 0; return n; };
/** One d10 with what the book does to a 10 and a 1. Answers null when a second die has to be typed first. */
function tenth(T, f, a, n, hand) { const die = n[0]; let extra = n[1]; if ((die === 10 || die === 1) && extra === undefined) { if (hand) { T.ask({ kind: 'again', fig: a.fig, from: a.from, by: a.by, first: die, was: a, title: a.title }); return null; } extra = T.die(10); } const calm = die === 1 && T.card(f).aware?.ignoreFumble; return { die, extra: calm ? 0 : extra || 0, add: die === 10 ? extra : die === 1 && !calm ? -extra : 0 }; }
function check(T, f, a, n, hand) {
  const card = T.card(f), r = tenth(T, f, a, n, hand); if (!r) return null; const l = a.mods || [], lk = luck(card, f.now), by = a.opt?.mod || 0, total = r.die + r.add + a.base + plus(l) + by + lk; T.touch(f);
  return { ...r, total, words: `${r.die}${r.add ? ` ${sign(r.add)}` : ''} ${sign(a.base)}${said(l)}${by ? ` ${sign(by)} (the GM)` : ''}${lk ? ` + ${lk} LUCK` : ''} = ${total}` };
}
const asking = (T, f, kind, base, what, more) => { const l = mods(T.card(f), f.now, what); return T.ask({ kind, fig: f.id, base, mods: l, add: base + plus(l), why: l.map(x => `${x[0]} ${x[1]}`), ...more }); };

// ---------------------------------------------------------------- doing it
export function use(T, f, act, l, opt, aimed) {
  const card = T.card(f), who = T.name(f), x = l[0]; if (f.turn) effect(f.turn, f.now, card, act); const o = opt?.at ? { at: opt.at } : {};
  if (act.kind === 'attack') return act.shape ? spread(T, f, act, l, o) : x ? shoot(T, f, act, x, aimed[0]) : undefined;
  if (act.kind === 'dash') return T.say(`${who.p} runs.`, null, [f]); if (act.kind === 'stand') return T.say(`${who.p} gets up.`, null, [f]); if (act.kind === 'reload') return T.say(`${who.p} reloads: ${act.gun}.`, null, [f]);
  if (act.kind === 'putout') { f.now.fire = 0; T.touch(f); return T.say(`${who.p} puts out the flames.`, null, [f]); } if (act.kind === 'clear') { delete f.now.jam[act.gun]; T.touch(f); return T.say(`${who.p} clears the jam.`, null, [f]); }
  if (act.kind === 'escape') { const y = T.fig(f.now.with); return y?.now ? evading(T, { k: 'shot', from: f.id, to: y.id, own: { ...act, bonus: card.brawl || 0, how: 'escape' }, dv: null }) : loose(T, f); } if (act.kind === 'letgo') { T.say(`${who.p} lets go.`, null, [f]); return loose(T, f); }
  if (act.kind === 'choke' || act.kind === 'slam') { const y = T.fig(f.now.with); if (!y?.now) return loose(T, f); const round = T.t.fight?.round || 0, was = y.now.choked; if (act.kind === 'slam') { T.say(`${who.p} throws ${T.name(y).p} to the ground.`, null, [f, y]); direct(T, y, card.body, 'thrown'); give(y.now, 'prone'); T.touch(y); return loose(T, f); } T.say(`${who.p} chokes ${T.name(y).p}.`, null, [f, y]); const run = was && round - was.round === 1 ? was.n + 1 : 1, had = y.now.hp; y.now.choked = { round, n: run }; direct(T, y, card.body, 'choked'); if (had > 1 && y.now.hp < 0 || run >= (T.table('fight')?.choke || 3)) { if (had > 1 && y.now.hp < 0) y.now.hp = 1; give(y.now, 'unconscious'); T.say(`${T.name(y).p} is out cold.`, null, [y]); loose(T, f); } return T.touch(y); }
  if (act.kind === 'heal' && x) { const dv = HEAL[state(T.card(x), x.now)]; if (!dv) return undefined; return asking(T, f, 'aid', act.bonus, '', { on: [x.id], act: act.id, dv, title: `Stabilize ${x.name}: beat ${dv}` }); }
  return T.say(`${who.p}: ${act.n}${l.length ? `, ${l.map(y => T.name(y).p).join(', ')}` : ''}.`, null, [f, ...l]);
}
/** A grapple ends for everybody in it. */
function loose(T, f) { for (const x of [f, T.fig(f.now.with)]) if (x?.now) { drop(x.now, 'held'); drop(x.now, 'holding'); delete x.now.with; delete x.now.choked; T.touch(x); } }
/** One attack at one target. The defender comes first: by hand everybody may defend, a bullet only those quick enough (REF 8, p. 172). */
function shoot(T, f, act, x, a = {}) {
  const c = T.card(x), who = T.name(f), t = T.name(x), dv = act.dvs ? a.dv ?? dvAt(act, metres(T.apart(f, x), T.ft)) : null, next = { k: 'shot', from: f.id, to: x.id, act: act.id, own: act, dv }, guard = x.now.shield?.hp > 0 && !asleep(x.now) && !act.how?.startsWith('grab'); T.say(`${who.p}: ${act.n}, at ${t.p}.`, `${who.d}: ${act.n}, at ${t.d}${dv ? ` (${metres(T.apart(f, x), T.ft)} m, DV ${dv})` : ''}.`, [f, x]);
  if (!act.dvs) return asleep(x.now) ? hitting(T, next, null, c.evade) : evading(T, next); if (dv === null) return T.say('Too far.', null, [f]); const dodge = canDodge(c, x.now); if (!dodge && !guard) return hitting(T, next, dv);
  const mine = c.evade + plus(mods(c, x.now)) + 5.5, better = mine > dv; if (x.owner === null || x.now.quiet) return guard ? hitting(T, { ...next, shield: true }, dv) : better ? evading(T, next) : hitting(T, next, dv);
  return T.ask({ kind: 'react', fig: x.id, by: f.id, ev: 'dodge', title: `${t.p === x.name ? who.p : who.d} is shooting at you`, note: `From here the shot has to beat ${dv}.${dodge ? ` A dodge replaces that number with your roll: on average ${Math.floor(mine)}.` : ''}`, choices: [...(guard ? [{ id: 'shield', n: `Use the ${x.now.shield.n.toLowerCase()} (${x.now.shield.hp} HP)`, text: 'If the shot hits, the shield takes all of it. You can’t dodge then (p. 183).' }] : []), ...(dodge ? [{ id: 'dodge', n: better ? 'Dodge (likely better)' : 'Dodge (likely worse)', text: `1d10 ${sign(c.evade + plus(mods(c, x.now)))} in place of ${dv}` }] : [])], rest: [], then: next });
}
const evading = (T, q) => { const x = T.fig(q.to), f = T.fig(q.from); const grab = ['grab', 'grab-item', 'escape'].includes(q.own.how); return asking(T, x, 'evade', grab ? T.card(x).brawl || 0 : T.card(x).evade, grab ? 'melee' : '', { from: f.id, by: f.id, then: q, title: `${grab ? 'Hold off' : 'Dodge'} ${T.name(f).p}` }); };
const hitting = (T, q, dv, over = null) => { const f = T.fig(q.from), x = T.fig(q.to), act = q.own; return asking(T, f, 'hit', act.bonus, act.dvs ? 'ranged' : 'melee', { act: act.id, own: act, on: x ? [x.id] : [], vs: over ?? dv, evade: over !== null, ...(q.shield ? { shield: true } : {}), title: `${act.n}: attack ${x?.name || ''}` }); };
/** Something that reaches several at once: explosives, shells, suppressive fire. One roll, against the distance to the spot. */
function spread(T, f, act, l, opt) {
  const who = T.name(f), at = opt.at, m = at && !act.shape.self ? metres(Math.max(Math.abs(Math.floor(at[0]) - f.at[0]), Math.abs(Math.floor(at[1]) - f.at[1])), T.ft) : T.ft, dv = act.how === 'suppress' ? 0 : act.dv || dvAt(act, m); T.say(`${who.p}: ${act.n}.`, `${who.d}: ${act.n}${dv ? `, DV ${dv}` : ''}.`, [f]); if (dv === null) return T.say('Too far.', null, [f]);
  return asking(T, f, 'hit', act.bonus, 'ranged', { act: act.id, own: act, on: l.map(x => x.id), area: true, vs: dv, opt, title: act.n });
}
/** Whoever is in the blast and quick enough dodges the roll itself. That costs nothing, so it just happens. */
function ducking(T, f, act, todo, got, over) {
  while (todo.length) { const x = T.fig(todo[0]), rest = todo.slice(1); if (x?.now && !x.now.out && canDodge(T.card(x), x.now)) return asking(T, x, 'evade', T.card(x).evade, '', { from: f.id, by: f.id, wide: { rest, got, over, act: act.id, own: act }, title: `Get clear of ${act.n}: beat ${over}` }); if (x?.now && !x.now.out) got = [...got, x.id]; todo = rest; }
  return got.length ? wounding(T, f, act, got, 1) : T.say('Nobody is hit.', null, [f]);
}
const wounding = (T, f, act, on, by, shield = false) => { if (act.fx?.none || !act.dmg?.length) { for (const i of on) resist(T, f, T.fig(i), act); return undefined; } return T.ask({ kind: 'dmg', fig: f.id, act: act.id, own: act, on, by, ...(shield ? { shield } : {}), title: `${act.n}: damage to ${on.map(i => T.fig(i)?.name).join(', ')}` }); };
function resist(T, f, x, act) { const fx = act.fx || {}; if (!x?.now || x.now.out) return undefined; if (fx.says) T.say(null, `${act.n}: ${fx.says}`, [f]); return fx.dv ? asking(T, x, 'resist', fx.skill === 'cybertech' ? T.card(x).cybertech || 0 : T.card(x).resist || 0, '', { from: f.id, fx, dv: fx.dv, title: `Resist ${act.n}: beat ${fx.dv}` }) : undefined; }
export function react(T, a, pick) {
  const q = a.then || {}; if (a.ev === 'dodge') return pick === 'dodge' ? evading(T, q) : pick === 'shield' ? hitting(T, { ...q, shield: true }, q.dv) : hitting(T, q, q.dv);
  if (a.ev === 'miss') { const f = T.fig(a.fig), act = q.own, by = { n: [0, -2], e: [2, 0], s: [0, 2], w: [-2, 0], ne: [2, -2], se: [2, 2], sw: [-2, 2], nw: [-2, -2] }[pick]; if (!f || !by) return T.say(null, `${act?.n || 'It'} does no harm.`); const at = [q.at[0] + by[0], q.at[1] + by[1]], A = T.inArea(f, act, at); T.say('It goes off next to where it was meant to.', null, [f]); if (!A) return undefined; T.c.blast = [...(T.c.blast || []), { cells: A.cells, level: f.level || '', type: 'fire' }]; return ducking(T, f, act, A.on.map(x => x.id), [], q.total); } return undefined;
}
export const offer = () => undefined;
const WAYS = [['n', 'North'], ['ne', 'Northeast'], ['e', 'East'], ['se', 'Southeast'], ['s', 'South'], ['sw', 'Southwest'], ['w', 'West'], ['nw', 'Northwest']];

export function answer(T, a, n, hand, rolls) {
  if (a.kind === 'again') return answer(T, a.was, [a.first, n[0]], hand, rolls); const f = T.fig(a.fig), card = T.card(f), who = T.name(f), act = actOf(card, a), mark = { hand };
  if (a.kind === 'init') return T.placed(f, n[0] + (card.init || 0), hand);
  if (a.kind === 'save') return saved(T, f, n[0], a.pen, mark);
  if (a.kind === 'injury') { const x = T.fig(a.on[0]); return x ? injure(T, x, a.where, n[0], true, mark) : undefined; }
  if (a.kind === 'dmg') return harm(T, f, act, a, n, hand, rolls, mark);
  const r = check(T, f, a, n, hand); if (!r) return undefined; const open = f.owner !== null;
  if (a.kind === 'evade') { if (a.wide) { const w = a.wide, clear = r.total > w.over; T.say(`${who.p} ${clear ? 'gets clear' : 'doesn’t get clear'}${open ? `: ${r.words}` : ''}.`, `${who.d}: Evasion ${r.words} against ${w.over}, ${clear ? 'gets clear' : 'doesn’t get clear'}.`, [f], mark); return ducking(T, T.fig(a.from), w.own, w.rest, clear ? w.got : [...w.got, f.id], w.over); } T.say(open ? `${who.p} dodges: ${r.words}.` : `${who.p} dodges.`, `${who.d} dodges: ${r.words}.`, [f], mark); return hitting(T, a.then, null, r.total); }
  if (a.kind === 'aid') { const x = T.fig(a.on[0]), ok = r.total > a.dv, was = x?.now && state(T.card(x), x.now); T.say(`${who.p} works on ${T.name(x).p}${open ? `: ${r.words} against ${a.dv}` : ''}, ${ok ? 'and it holds' : 'but it doesn’t hold'}.`, `${who.d} works on ${T.name(x).d}: ${r.words} against ${a.dv}, ${ok ? 'stabilized' : 'no'}.`, [f, x], mark); if (!ok) return undefined; x.now.stable = true; x.now.dsp = 0; if (was === 'mortal') { x.now.hp = 1; give(x.now, 'unconscious'); T.say(`${T.name(x).p} is back at 1 HP, and out cold for a minute.`, null, [x]); } T.touch(x); return undefined; }
  if (a.kind === 'calm') { const ok = r.total > a.dv; if (!ok) give(f.now, 'pinned'); T.touch(f); return T.say(`${who.p} ${ok ? 'stands their ground' : 'has to use the next Move Action to get to cover, and Run if that isn’t enough'}.`, `${who.d}: Concentration ${r.words} against ${a.dv}, ${ok ? 'stands their ground' : 'has to run for cover'}.`, [f], mark); }
  if (a.kind === 'resist') { const ok = r.total > a.dv, fx = a.fx; T.say(`${who.p} ${ok ? 'shrugs it off' : 'doesn’t resist it'}.`, `${who.d}: ${r.words} against ${a.dv}, ${ok ? 'nothing happens' : 'it works'}.`, [f], mark); if (ok) return undefined; if (fx.direct) direct(T, f, sum(roll(fx.direct)), 'straight into the blood'); for (const i of fx.injuries || []) injure(T, f, '', 0, false, mark, i); if (fx.prone) give(f.now, 'prone'); if (fx.out) give(f.now, 'unconscious'); return T.touch(f); }
  // a.kind === 'hit'
  if (a.area) {
    if (act.how === 'suppress') { T.say(`${who.p} lays down suppressive fire.`, `${who.d}: ${r.words}.`, [f], mark); for (const i of a.on) { const x = T.fig(i); if (x?.now && !x.now.out) asking(T, x, 'calm', T.card(x).calm || 0, '', { from: f.id, dv: r.total, title: `Suppressive fire: beat ${r.total}` }); } return undefined; }
    const ok = r.total > a.vs; T.say(`${who.p}: ${open ? `${r.words} against ${a.vs}, ` : ''}${ok ? 'on the spot' : 'a miss'}.`, `${who.d}: ${r.words} against ${a.vs}, ${ok ? 'on the spot' : 'a miss'}.`, [f], mark); jam(T, f, act, r); if (ok) return ducking(T, f, act, a.on, [], r.total);
    return act.how === 'shell' || !a.opt?.at ? undefined : T.ask({ kind: 'react', fig: f.id, for: 0, by: f.id, ev: 'miss', title: `${act.n} missed: where does it land?`, note: 'You choose, within the area around the spot (p. 174).', choices: WAYS.map(([i, w]) => ({ id: i, n: w, text: '' })), rest: [], then: { own: act, at: a.opt.at, total: r.total } });
  }
  const x = T.fig(a.on[0]); if (!x?.now) return undefined; const by = r.total - a.vs, ok = by > 0, t = T.name(x), end = ok ? 'a hit' : by ? 'a miss' : 'a tie, so a miss'; T.beat(x, ok ? 'hit' : 'miss'); T.say(`${who.p}: ${open ? `${r.words} against ${a.vs}, ` : ''}${end}.`, `${who.d}: ${r.words} against ${a.evade ? 'their dodge' : 'DV'} ${a.vs}, ${end}.`, [f, x], mark); jam(T, f, act, r); if (!ok) return undefined;
  if (act.how === 'escape') { T.say(`${who.p} breaks free.`, null, [f, x]); return loose(T, f); } if (act.how === 'grab-item') return T.say(`${who.p} takes something out of ${t.p}’s hands.`, null, [f, x]);
  if (act.how === 'grab') { loose(T, x); loose(T, f); give(f.now, 'holding'); give(x.now, 'held'); f.now.with = x.id; x.now.with = f.id; T.touch(f); T.touch(x); return T.say(`${who.p} has hold of ${t.p}.`, null, [f, x]); } return wounding(T, f, act, [x.id], by, a.shield);
}
function jam(T, f, act, r) { if (r.die === 1 && act.quality === 'Poor' && act.uses) { f.now.jam[act.pool || act.id] = true; T.touch(f); T.say(`${act.gun || act.n} jams.`, null, [f]); } }
function harm(T, f, act, a, n, hand, rolls, mark) {
  const d = act.dmg[0], sixes = hand ? n[1] || 0 : rolls[0].filter(v => v === 6).length, x = act.times ? Math.max(1, Math.min(act.times, a.by)) : 1, card = T.card(f), round = T.t.fight?.round || 0; let dmg = (n[0] + (d.add || 0)) * x, more = ''; if (card.aware?.firstHitDamage && f.now.spot !== round) { dmg += card.aware.firstHitDamage; f.now.spot = round; more = ` + ${card.aware.firstHitDamage} for the first hit`; }
  T.say(f.owner !== null ? `${dmg} damage${sixes > 1 && !act.noCrit ? ', and a critical injury' : ''}.` : null, `${T.name(f).d}: ${n[0]}${d.add ? ` ${sign(d.add)}` : ''}${x > 1 ? ` × ${x}` : ''}${more} = ${dmg} damage${sixes > 1 && !act.noCrit ? ', two sixes: a critical injury' : ''}.`, [f], mark); T.touch(f);
  if (a.shield) { const y = T.fig(a.on[0]), s = y?.now?.shield; if (s) { s.hp = Math.max(0, s.hp - dmg); T.touch(y); T.say(`${T.name(y).p}’s ${s.n.toLowerCase()} takes it${s.hp ? '' : ' and breaks'}.`, `${T.name(y).d}’s ${s.n.toLowerCase()} takes ${dmg}: ${s.hp} HP left.`, [y]); return; } }
  for (const i of a.on) { const y = T.fig(i); if (y?.now && !y.now.out) land(T, f, y, dmg, { crit: sixes > 1, act, where: act.at === 'head' ? 'head' : 'body' }); }
}
/** Damage on its way through the armor (p. 186). It answers how much got through. */
export function land(T, f, x, dmg, { crit = false, act = {}, where = 'body' } = {}) {
  const c = T.card(x), now = x.now, was = state(c, now), fx = act.fx || {}, sp = num(now.sp[where]), stop = act.pierce && sp < act.pierce ? 0 : act.half ? Math.ceil(sp / 2) : sp, round = T.t.fight?.round || 0; let less = 0; if (c.aware?.firstDamageTaken && now.took !== round && dmg > stop) { less = Math.abs(c.aware.firstDamageTaken); now.took = round; }
  const past = Math.max(0, Math.max(0, dmg - less) - stop), through = where === 'head' ? past * Math.max(2, ...now.inj.map(i => num(i.mods?.headMultiplier))) : past, soft = !!(fx.rubber || fx.stun), dying = was === 'mortal' && past > 0, had = now.hp; now.hp -= through; const cold = soft && had > 1 && now.hp < 1; if (cold) now.hp = 1; if (cold && fx.stun) give(now, 'unconscious');
  if (dying) now.dsp++; if (past && !soft && !act.noAblate) now.sp[where] = Math.max(0, sp - (fx.ap || act.ap || 1)); if (had !== now.hp) now.stable = false; if (fx.fire && past && now.fire < fx.fire) now.fire = fx.fire; if (act.at === 'item' && past) T.say(`${T.name(x).p} drops what they were holding.`, null, [x]);
  T.beat(x, 'hit', had - now.hp, fx.fire ? 'fire' : ''); const t = T.name(x); T.say(had - now.hp ? `${t.p} takes ${had - now.hp} damage${where === 'head' ? ' to the head' : ''}${tell(c, now, was)}.` : `${t.p}’s armor holds.`, `${t.d}: ${dmg}${less ? ` − ${less}` : ''} − ${stop} armor${act.half ? ' (half)' : ''}${where === 'head' && past ? `, × ${through / past} at the head` : ''} = ${through}. ${had} to ${now.hp} HP${sp !== now.sp[where] ? `, armor down to ${now.sp[where]}` : ''}${tell(c, now, was)}.`, [x]);
  if (fx.fire && past) T.say(`${t.p} is on fire: ${now.fire} at the end of every turn, until an Action puts it out.`, null, [x]); T.touch(x); if (act.at === 'leg' && past) injure(T, x, '', 0, true, {}, T.table('fight')?.leg); if (!soft && (crit && !act.noCrit || dying)) T.ask({ kind: 'injury', fig: f.id, on: [x.id], where, title: `Critical injury: ${x.name}` }); return through;
}
const tell = (c, now, was) => (state(c, now) !== was ? `, now ${WORD[state(c, now)]}` : '');
/** A critical injury off the table: one they don't have yet (p. 187). bonus: with its damage straight to the hit points. */
function injure(T, x, where, r, bonus, mark, id1 = '') {
  const all = T.table('injuries') || [], left = all.filter(i => i.where === where && !x.now.inj.some(h => h.id === i.id)); let i = id1 ? all.find(q => q.id === id1 && !x.now.inj.some(h => h.id === q.id)) : left.find(q => q.roll.includes(r)); for (let k = 0; !id1 && !i && left.length && k < 300; k++) { const v = T.die(6) + T.die(6); i = left.find(q => q.roll.includes(v)); } if (!i) return; const n = bonus ? num(i.bonus) : 0, c = T.card(x), was = state(c, x.now); x.now.inj.push({ id: i.id, name: i.name, mods: i.mods || {}, pen: num(i.penalty), bonus: num(i.bonus) }); x.now.hp -= n; T.touch(x);
  T.say(`${T.name(x).p}: ${i.name}${n ? `, and ${n} damage more` : ''}${tell(c, x.now, was)}.`, `${T.name(x).d}: ${i.name}${n ? `, and ${n} more straight to the hit points: ${x.now.hp} HP` : ''}${tell(c, x.now, was)}. ${i.effect}`, [x], mark); if (T.table('fight')?.noAction?.includes(i.id)) x.now.stunned = true;
}
/** Past the armor: fire, poison. */
function direct(T, x, n, why) { const c = T.card(x), was = state(c, x.now); x.now.hp -= n; x.now.stable = false; T.beat(x, 'hit', n, 'fire'); T.touch(x); T.say(`${T.name(x).p} takes ${n}: ${why}${tell(c, x.now, was)}.`, `${T.name(x).d} takes ${n}: ${why}. ${x.now.hp} HP${tell(c, x.now, was)}.`, [x]); }
/** The death save (p. 188): under BODY on a d10 with the penalty on it. A 10 always fails, and one failure is the end. Enemies roll it too (p. 170 has one who does). */
const penalty = now => now.dsp + sum(now.inj.map(i => num(i.pen)));
function saved(T, f, die, pen, mark) { const c = T.card(f), ok = die !== 10 && die + pen < c.ds, t = T.name(f); f.now.dsp++; T.touch(f); T.say(`${t.p}: death save${f.owner !== null ? ` ${die}${pen ? ` + ${pen}` : ''}, under ${c.ds}` : ''}: ${ok ? 'still alive' : 'dead'}.`, `${t.d}: death save ${die}${pen ? ` + ${pen}` : ''}, it has to stay under ${c.ds}: ${ok ? 'still alive' : 'dead'}.`, [f], mark); if (!ok) { f.now.out = true; f.plan = null; loose(T, f); } }

// ---------------------------------------------------------------- turns
export function start(T, f) {
  const c = T.card(f), now = f.now; f.turn = budget(c, now); if (now.stunned) { T.say(`${T.name(f).p} can’t take an Action this turn.`, null, [f]); delete now.stunned; } delete now.rooted; if (state(c, now) !== 'mortal' || now.out) return zones(T, f, 'start');
  if (!c.ds) T.say(null, `${f.name} is mortally wounded, but the book gives no BODY for a death save. You decide.`, [f]); else T.ask({ kind: 'save', fig: f.id, pen: penalty(now), title: 'Death save' }); return zones(T, f, 'start');
}
export function end(T, f) {
  const now = f.now, F = T.table('fight') || {}; if (now.fire > 0 && !now.out) direct(T, f, now.fire, 'the fire'); if ((f.turn?.move || 0) * T.ft > (F.walk?.far ?? 4)) { for (const i of [...now.inj]) if (F.walk?.hurt?.includes(i.id)) direct(T, f, i.bonus, `walking with ${i.name}`); if (now.inj.some(i => F.walk?.stay?.includes(i.id))) now.rooted = true; } if (now.lucky) now.lucky = 0; zones(T, f, 'end'); T.touch(f);
}
const zones = (T, f, w) => { for (const z of [...T.t.zones || []]) if (z.when?.includes(w) && T.inZone(z).includes(f)) zoneHit(T, z, f); };
/** A special area hurts whoever is in it, at most once a turn. Fire and poison go past the armor (p. 186). */
export function zoneHit(T, z, x) { if (!z.dmg || x.now?.out || z.did[x.id] === T.moment()) return; z.did[x.id] = T.moment(); T.c.zones = true; T.say(`${T.name(x).p} is in ${z.n}.`, null, [x]); const n = sum(z.dmg.map(d => (d.d ? sum(roll(d.d)) : 0) + (d.add || 0))); if (/fire|poison|acid|necrotic|radi/i.test(z.dmg[0]?.type || '')) direct(T, x, n, z.n); else land(T, x, x, n, {}); }
export const bars = (card, now) => [['HP', Math.max(0, now.hp), card.hp], ['Armor', now.sp.body, Math.max(card.sp.body, now.sp.body)], ['Head', now.sp.head, Math.max(card.sp.head, now.sp.head)]].concat(now.shield ? [[now.shield.n, now.shield.hp, now.shield.max]] : []).filter((b, i) => !i || b[2] > 0);
export const marks = (card, now) => [...(now.fire > 0 ? ['burning'] : []), ...(now.out ? [] : { serious: ['serious'], mortal: ['mortal'] }[state(card, now)] || []), ...(now.inj.length ? ['injured'] : [])];
export const calm = f => { if (!f.now) return; f.now.statuses = f.now.statuses.filter(s => !['pinned', 'held', 'holding'].includes(s.id || s)); f.now.lucky = 0; delete f.now.took; delete f.now.spot; delete f.now.stunned; delete f.now.rooted; delete f.now.with; delete f.now.choked; };
export const byHand = k => ({ id: k });
/** What can be typed over by hand. Answers what to write in the log, '' for nothing, undefined when it isn't one of these. */
export function edit(card, now, k, v) {
  const n = (lo, hi) => Math.max(lo, Math.min(hi, Math.round(num(v)))); if (k === 'hp') { now.hp = n(-99, card.hp); if (now.hp > 0) now.out = false; return `HP ${now.hp}`; } if (k === 'spbody' || k === 'sphead') { now.sp[k.slice(2)] = n(0, 30); return `${k === 'spbody' ? 'body' : 'head'} armor ${n(0, 30)}`; } if (k === 'fire') { now.fire = n(0, 20); return now.fire ? `on fire, ${now.fire} a turn` : 'not on fire'; }
  if (k === 'luck') { now.luck = Math.max(0, (card.luck || 0) - n(0, 20)); return `LUCK ${n(0, 20)}`; } if (k === 'lucky') { now.lucky = Math.max(0, Math.min((card.luck || 0) - now.luck, n(0, 20))); return ''; } if (k === 'auto') { now.auto = !!v; return ''; } if (k.startsWith('inj:')) { const i = now.inj.find(q => q.id === k.slice(4)); if (!i) return ''; now.inj = now.inj.filter(q => q !== i); return `no longer: ${i.name}`; } return undefined;
}
export { roll };
