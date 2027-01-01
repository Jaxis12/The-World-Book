// Vehicles, chases and access points of the NET (Cyberpunk RED). This file is public: every number of the book comes in on the vehicles' cards and in '@tables' (cprcards.mjs), never from here.
// A vehicle is a figure without turns. Whoever is aboard has now.ride = { id, seat, lead, on, move, was, ... } and stands on the vehicle's own space; whoever is at the controls (lead) takes its size too, so moving them moves the vehicle.
import { spot } from '../mapformat.js';
import { asking, injure, land } from './cyberpunk.js';
const num = (x, d = 0) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : d), one = (id, n, cost, kind, text = '', more = {}) => ({ id, n, cost, kind, basic: true, self: true, text, ...more }), aimed = { self: false, reach: 2 };
export const KINDS = ['board', 'getout', 'engine', 'wheel', 'ram', 'steer', 'chase', 'net', 'unplug'], AIMED = ['board', 'ram', 'chase'];
const riders = (T, x) => (x.now.aboard || []).map(T.fig).filter(f => f?.now?.ride?.id === x.id), carOf = (T, f) => (f.now?.ride ? T.fig(f.now.ride.id) : null), leadOf = (T, x) => riders(T, x).find(f => f.now.ride.lead);
/** Are two figures in the same vehicle, or is one of them the vehicle? Then they never stand in each other's way. */
export const together = (a, b) => { const p = a.now?.ride?.id, q = b.now?.ride?.id; return !!(p && (p === b.id || p === q) || q && q === a.id); };

// ---------------------------------------------------------------- what somebody aboard can do
export function rideActs(now) {
  const r = now.ride, l = []; if (now.net) l.push(one('unplug', 'Jack out', 'free', 'unplug', 'The safe way: one of your NET Actions this turn.')); if (!r) return l; if (!r.chase) l.push(one('getout', 'Get out', 'free', 'getout', 'Part of moving.')); if (!r.lead) return [...l, one('wheel', 'Take the controls', 'free', 'wheel', 'Only when nobody has them. It takes your movement.')];
  if (!r.chase) l.push(one('engine', r.on ? 'Stop the engine' : 'Start the engine', 'action', 'engine', r.on ? '' : `You go to the top of the turn order, and MOVE is ${r.move} from now on.`)); if (!r.on) return l;
  for (const [i, [n, dv]] of (r.turns || []).entries()) l.push(one(`steer~${i}`, `${n} (DV ${dv})`, 'action', 'steer', 'Takes the Action and the movement. Without success you lose control, and the GM says where it goes.', { dv }));
  if (!r.chase) l.push(one('ram', 'Ram', 'free', 'ram', 'Something right next to the vehicle. Both take the damage, and everybody in the crash is shaken.', aimed)); else for (const m of r.stunts || []) if (m.k !== 'nos' || r.nos) l.push(one(`c~${m.k}`, `${m.n} (DV ${m.dv})`, 'action', 'chase', m.text, { dv: m.dv, stunt: m.k, ...(m.k === 'nos' ? {} : aimed) })); return l;
}
/** Why it can't be done, before anything is paid. */
export function stops(turn, now, act) {
  const r = now.ride; if (act.kind === 'dash' && r) return 'They’re in a vehicle.'; if (act.kind === 'ram' && turn.did.includes('ram')) return 'Once a turn.'; if (act.kind === 'steer' && turn.move > 0 && turn.move >= turn.cap) return 'It takes the movement too, and that’s used.'; if (act.kind === 'unplug' && !turn.did.includes('net')) return 'Jacking out is a NET Action: choose those first.'; if (act.kind === 'net' && r?.lead && r.on) return 'Not while driving.'; return '';
}
export function aimCar(act, x, o, now) {
  const c = o.theirs, red = w => ({ red: w }), ok = { acc: 0, why: [] }; if (act.kind === 'board') return now.ride ? red('Get out first.') : !c?.car ? red(`${x.name} isn’t a vehicle.`) : x.now?.out ? red(`${x.name} is a wreck.`) : o.d > 1 ? red('They have to be right next to it.') : (x.now?.aboard || []).length >= (c.seats || 1) ? red('Every seat is taken.') : ok;
  if (act.kind === 'chase') return !c?.car ? red('Choose one of the vehicles in the chase.') : x.id === now.ride?.id ? red('That’s your own.') : act.stunt !== 'close' && o.gap > 1 ? red('Only right next to it on the chase strip.') : ok; return x.id === now.ride?.id || x.now?.ride?.id === now.ride?.id ? red('That’s your own vehicle.') : o.d > 1 ? red('Drive right up to it first.') : ok;
}

// ---------------------------------------------------------------- doing it
const wheels = T => T.table('wheels') || {}, lose = (T, f, why) => { if (f.turn) f.turn.cap = f.turn.move; T.say(`${T.name(f).p} loses control.`, `${T.name(f).d} loses control${why ? ` (${why})` : ''}: move the vehicle wherever it goes this turn. If it hits something, that’s ramming.`, [f]); };
/** Puts somebody into a vehicle. The first one in is at the controls. */
export function seat(T, f, x) {
  const c = T.card(x), W = wheels(T); if (f.now.ride) unseat(T, f, true); const used = new Set(riders(T, x).map(y => y.now.ride.seat)), lead = !leadOf(T, x); let n = 0; while (used.has(n)) n++; x.now.aboard = [...riders(T, x).map(y => y.id), f.id];
  f.now.ride = { id: x.id, seat: n, lead, on: !!x.now.on, move: num(c.move), was: f.size, kind: c.kind, turns: (W.moves || []).filter(m => (c.kind === 'air') === /\(air/i.test(m[0])), stunts: W.stunts || [], nos: !!c.nos, ...(T.t.chase?.sq?.[x.id] ? { chase: true } : {}) }; if (lead) f.size = x.size; T.drag(f, spot(x)); T.touch(f); T.touch(x); if (f.turn) f.turn.cap = f.turn.move + (lead && x.now.on && !f.now.ride.chase ? num(c.move) : 0);
}
/** Out again, next to it if there's room. quiet: only the bookkeeping. */
export function unseat(T, f, quiet) { const r = f.now?.ride, x = r && T.fig(r.id); if (!r) return true; const size = f.size, to = quiet ? null : x ? T.beside({ ...f, size: r.was }, x) : null; if (!quiet && x && !to) return false; f.size = r.was || size; delete f.now.ride; if (x?.now) { x.now.aboard = (x.now.aboard || []).filter(i => i !== f.id); T.touch(x); } if (to) T.drag(f, to); T.touch(f); return true; }
export function use(T, f, act, x, own) {
  const who = T.name(f), r = f.now.ride, car = carOf(T, f);
  if (act.kind === 'net') { const a = T.jack(f); if (!a && !f.now.net) return T.say(null, `${f.name}: there’s no access point within reach.`, [f]); if (!f.now.net) { f.now.net = a.id; T.say(`${who.p} jacks in.`, `${who.d} jacks in at “${a.name || 'the access point'}”.`, [f]); } T.touch(f); return T.say(`${who.p} takes ${act.times1} NET Actions.`, `${who.d} takes ${act.times1} NET Actions: play them in the NET window.`, [f]); }
  if (act.kind === 'unplug') { delete f.now.net; T.touch(f); return T.say(`${who.p} jacks out safely.`, null, [f]); }
  if (act.kind === 'board') { if (!x?.now || !T.card(x)?.car) return undefined; seat(T, f, x); return T.say(`${who.p} gets into ${T.name(x).p}${f.now.ride.lead ? ', at the controls' : ''}.`, null, [f]); }
  if (!r || !car?.now) return undefined; if (act.kind === 'getout') { const on = r.lead && car.now.on; if (!unseat(T, f)) return T.say(null, `${f.name} can’t get out: there’s no room next to it.`, [f]); if (f.turn) f.turn.cap = Math.max(f.turn.move, num(own)); return T.say(`${who.p} gets out.`, `${who.d} gets out${on ? ', and it’s still moving with nobody at the controls' : ''}.`, [f]); }
  if (act.kind === 'wheel') { if (leadOf(T, car)) return T.say(null, `${f.name}: somebody has the controls already.`, [f]); r.lead = true; f.size = car.size; if (f.turn) f.turn.cap = f.turn.move; T.drag(f, spot(car)); T.touch(f); return T.say(`${who.p} takes the controls.`, null, [f]); }
  if (act.kind === 'engine') { const on = !car.now.on; car.now.on = on; for (const y of riders(T, car)) { y.now.ride.on = on; T.touch(y); } T.touch(car); if (f.turn) f.turn.cap = f.turn.move + (on ? r.move : 0); T.say(`${who.p} ${on ? 'starts' : 'stops'} ${T.name(car).p}.`, null, [f]); if (on) T.top(f); return undefined; }
  if (act.kind === 'steer') { if (f.turn) f.turn.move = f.turn.cap; return steer(T, f, act.dv, 'maneuver', act.n); }
  if (act.kind === 'chase') return steer(T, f, act.dv, act.stunt, act.n, x ? { on: [x.id] } : {});
  if (act.kind === 'ram' && x?.now) return ram(T, f, x); return undefined;
}
const skill = (T, f) => num(T.card(f).steer?.[f.now.ride?.kind || 'land']);
export const steer = (T, f, dv, what, title, more = {}) => asking(T, f, 'steer', skill(T, f), '', { on: [], ...more, dv, what, title: `${title}: beat ${dv}` });
const ram = (T, f, x) => { const n = T.table('fight')?.ram; if (!n) return T.say(null, 'The numbers for ramming aren’t here.'); return T.ask({ kind: 'ram', fig: f.id, on: [x.id], dice: n.dice, title: `Ram ${x.name}` }); };
/** The damage of a crash is rolled: whoever is on foot may still jump aside. */
export function rammed(T, f, x, dmg) { if (!x?.now) return undefined; T.say(`${T.name(f).p} rams ${T.name(x).p}.`, `${T.name(f).d} rams ${T.name(x).d}: ${dmg}.`, [f, x]); if (T.card(x).car || x.now.ride || T.helpless(x)) return crash(T, f, x, dmg); return asking(T, x, 'evade', num(T.card(x).evade), '', { from: f.id, by: f.id, ram: dmg, dv: num(T.table('fight').ram.dv), title: `Jump clear: beat ${T.table('fight').ram.dv}` }); }
export function crash(T, f, x, dmg) {
  const id = T.table('fight').ram.injury, shake = y => { if (y?.now && !y.now.out) injure(T, y, '', 0, true, {}, id); }, own = carOf(T, f), other = T.card(x).car ? x : carOf(T, x);
  if (other) { hitCar(T, other, dmg); riders(T, other).forEach(shake); } else { land(T, f, x, dmg, { act: { noCrit: true } }); shake(x); } if (own?.now && own !== other) { if (!T.card(own).plow) { hitCar(T, own, dmg); riders(T, own).forEach(shake); } if (other && !other.now.out) halt(T, own, 'has to stop there'); }
}
function halt(T, x, why) { x.now.on = false; for (const y of riders(T, x)) { y.now.ride.on = false; if (y.turn) y.turn.cap = y.turn.move; T.touch(y); } T.touch(x); T.say(`${T.name(x).p} ${why}.`, null, [x]); }
/** Damage to a vehicle: its armor, then its SDP. weak: an aimed attack at a weak point. direct: past the armor. */
export function hitCar(T, x, dmg, { weak = false, direct = false, ap = 1 } = {}) {
  const c = T.card(x), now = x.now, t = T.name(x), sp = direct ? 0 : num(now.sp.body), times = weak ? num(T.table('fight')?.weak?.times, 1) : 1, past = Math.max(0, dmg - sp) * times, was = now.hp; now.hp = Math.max(0, now.hp - past); if (past && sp && ap) now.sp.body = Math.max(0, sp - ap); T.beat(x, 'hit', past); T.touch(x);
  T.say(past ? `${t.p} takes ${past}.` : `${t.p}’s armor holds.`, `${t.d}: ${dmg}${sp ? ` − ${sp} armor` : ''}${times > 1 && past ? ` × ${times} at the weak point` : ''} = ${past}. ${was} to ${now.hp} of ${c.hp} SDP.`, [x]); if (was > 0 && !now.hp) { now.out = true; halt(T, x, 'is destroyed'); } return past;
}
/** The dice at the controls are in. */
export function steered(T, f, a, total) {
  const ok = total > a.dv, t = T.name(f), car = carOf(T, f), x = a.on?.[0] && T.fig(a.on[0]), sq = T.t.chase?.sq; if (!car?.now) return undefined; if (a.what === 'basic' || a.what === 'maneuver') return ok ? T.say(`${t.p} keeps control.`, null, [f]) : lose(T, f);
  if (!sq) return undefined; if (a.what === 'place') return ok ? shift(T, car, 1) : T.say(`${T.name(car).p} stays where it is.`, null, [car]); if (a.what === 'nos') { shift(T, car, 1); return ok ? undefined : lose(T, f); }
  if (!ok) return a.what === 'ahead' ? lose(T, f, 'or it rams something') : T.say(`It doesn’t work.`, null, [f]); if (a.what === 'pit') { x.now.pit = true; T.touch(x); return T.say(`${T.name(x).p} starts to wobble.`, null, [x]); } if (a.what === 'ahead') { sq[car.id] = sq[x.id] + 1; T.say(`${T.name(car).p} gets past ${T.name(x).p}.`, null, [car, x]); return level(T); } if (a.what === 'close') { car.now.close = x.id; T.touch(car); return T.say(`${T.name(car).p} pulls in close to ${T.name(x).p}: near enough to jump across or to hit by hand, until the round ends.`, null, [car, x]); } return a.what === 'ram' ? ram(T, f, x) : undefined;
}

// ---------------------------------------------------------------- the chase: squares on a strip instead of the map
const inCar = f => f.now?.ride?.id || (f.now?.car ? f.id : '');
/** How many metres apart two are in a chase, or null when the map decides. The far end of the band, as the book has it. */
export function gap(t, a, b) { const sq = t.chase?.sq, p = inCar(a), q = inCar(b); if (!sq || !p || !q || !sq[p] || !sq[q]) return null; if (p === q) return { sq: 0, m: 0 }; const n = Math.abs(sq[p] - sq[q]), near = t.figs[p]?.now?.close === q || t.figs[q]?.now?.close === p, l = t.cards?.['@tables']?.wheels?.grid || []; return { sq: n, m: near ? 0 : l[Math.min(l.length, Math.max(1, n)) - 1] || 0, close: near }; }
const level = T => { const sq = T.t.chase.sq, low = Math.min(...Object.values(sq)); if (low !== 1) for (const k of Object.keys(sq)) sq[k] += 1 - low; const n = Math.max(...Object.values(sq)) - 1, far = wheels(T).grid?.length || 8; if (n > far) T.say(`More than ${far} squares between them: that’s far enough to disappear.`); T.c.fight = true; };
function shift(T, x, n) { T.t.chase.sq[x.id] += n; T.say(`${T.name(x).p} ${n > 0 ? 'gains a square' : 'drops back a square'}.`, null, [x]); level(T); }
export function chase(T, m, no) {
  const t = T.t; if (m.op === 'start') { const l = (Array.isArray(m.ids) ? m.ids : []).map(T.fig).filter(x => x?.now?.car && !x.now.out); if (l.length < 2) no('A chase needs two vehicles.'); const bare = l.find(x => !leadOf(T, x)); if (bare) no(`Nobody is at the controls of ${bare.name}.`); if (!wheels(T).grid?.length) no('The chase rules aren’t in the books here.'); const lead = Math.max(0, Math.min(8, Math.round(num(m.lead, 3)))); t.chase = { sq: Object.fromEntries(l.map((x, i) => [x.id, i ? 1 : 1 + lead])) }; for (const x of l) { x.now.on = true; for (const y of riders(T, x)) { Object.assign(y.now.ride, { on: true, chase: true }); if (y.turn) y.turn.cap = y.turn.move; T.touch(y); } T.touch(x); } return T.say(`A chase! ${T.name(l[0]).p} is ${lead} ${lead === 1 ? 'square' : 'squares'} ahead.`); }
  if (!t.chase) no('There’s no chase.'); if (m.op === 'end') { done(T); return T.say('The chase is over.'); } if (m.op === 'set') { if (!t.chase.sq[m.id]) no('That vehicle isn’t in the chase.'); return shift(T, T.fig(m.id), m.n < 0 ? -1 : 1); }
  if (m.op !== 'check') no('The table doesn’t know that.'); for (const id of Object.keys(t.chase.sq)) { const x = T.fig(id), f = x?.now && !x.now.out && leadOf(T, x); if (!x?.now) { delete t.chase.sq[id]; continue; } const close = x.now.close; if (close) { delete x.now.close; T.touch(x); } if (!f || f.now.out) { T.say(null, `Nobody is driving ${x.name}: move it yourself.`); continue; } const dv = place(T, x), pit = x.now.pit; if (pit) { delete x.now.pit; T.touch(x); } if (!dv) { halt(T, x, 'spins out of control and crashes'); continue; }
    T.ask({ kind: 'react', fig: f.id, ev: 'place', title: `${x.name}: the end of the round`, note: '', choices: [{ id: 'go', n: `Try to gain a square (DV ${dv})`, text: 'A roll with the skill for this vehicle.' }, { id: 'hold', n: 'Hold your speed', text: 'You stay where you are.' }, { id: 'slow', n: 'Slow down', text: 'One square back.' }], rest: [], then: { dv, car: id } }); } return undefined;
}
/** The number for gaining a square: by speed, one step slower when it's badly damaged and when somebody tapped it. 0: too slow to stay on the road. */
function place(T, x) { const l = wheels(T).dvs || [], c = T.card(x); let i = l.findIndex(([mv]) => num(c.move) >= mv); if (i < 0) return 0; i += (x.now.hp * 2 < c.hp ? 1 : 0) + (x.now.pit ? 1 : 0); return l[i]?.[1] || 0; }
export function placed(T, a, pick) { const x = T.fig(a.then.car), f = T.fig(a.fig); if (!x?.now || !f?.now || !T.t.chase?.sq[x.id]) return undefined; return pick === 'go' ? steer(T, f, a.then.dv, 'place', 'Gain a square') : pick === 'slow' ? shift(T, x, -1) : T.say(`${T.name(x).p} holds its speed.`, null, [x]); }
export function done(T) { for (const f of Object.values(T.t.figs)) if (f.now?.ride?.chase || f.now?.close || f.now?.pit) { if (f.now.ride) delete f.now.ride.chase; delete f.now.close; delete f.now.pit; T.touch(f); } T.t.chase = null; T.c.fight = true; }
/** At the start of a turn: whoever hardly knows how to drive has to roll for it (the Action), and a wheel nobody holds is told to the DM. */
export function begin(T, f) { const r = f.now.ride, d = T.table('fight')?.drive; if (r?.lead && r.on && d && skill(T, f) <= num(d.free) && f.turn && !f.now.out) { f.turn.action = 0; steer(T, f, num(d.dv), 'basic', 'Keep it on the road'); } }
/** Puts right what no longer fits: a vehicle that's gone, somebody the DM lifted out, an access point left behind. */
export function tidy(T) {
  for (const f of Object.values(T.t.figs)) { const r = f.now?.ride, x = r && T.fig(r.id); if (r && !x?.now) unseat(T, f, true); else if (r && spot(f) !== spot(x)) { unseat(T, f, true); T.say(null, `${f.name} is out of ${x.name}.`, [f]); }
    if (f.now?.net && !T.jack(f, f.now.net)) { delete f.now.net; T.touch(f); T.say(`${T.name(f).p} is too far from the access point and is thrown out of the NET.`, `${T.name(f).d} is thrown out of the NET. Every Black ICE they met in there and didn’t destroy still hits them: play that in the NET window.`, [f]); } }
  const sq = T.t.chase?.sq; if (sq) { for (const k of Object.keys(sq)) if (!T.fig(k)?.now || T.fig(k).now.out) delete sq[k]; if (Object.keys(sq).length < 2) { done(T); T.say('The chase is over.'); } }
}
/** Whoever drives takes the vehicle and everybody in it along. */
export function carry(T, f, to) { const x = f.now.ride?.lead && carOf(T, f); if (!x) return; for (const y of [x, ...riders(T, x).filter(q => q !== f)]) T.drag(y, to); }
/** The DM moved the vehicle itself. */
export function moved(T, x) { for (const f of riders(T, x)) T.drag(f, spot(x)); }
/** The chase as squares in a row: whoever is ahead is on the right. l: [{ id, n, sq }]. */
export function chaseStrip(l, esc, extra) { const top = Math.max(...l.map(x => x.sq), 1) + 1; return Array.from({ length: top }, (_, i) => `<span class="sq"><small>${i + 1}</small>${l.filter(x => x.sq === i + 1).map(x => `<span class="car"><button data-who="${esc(x.id)}" title="${esc(x.n)}">${esc(x.n)}</button>${extra(x)}</span>`).join('')}</span>`).join(''); }
