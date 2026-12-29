// What happens to a pilot and their mech at the table, as sums: dice in, a changed pilot and words out. No pages, no saving (tests/test_ln_pilot.mjs).
// Every function takes a pilot and gives { p, said, ... } back; p is new, the one handed in stays as it was, so a press can be undone (rules.js, diff and flip).
import { rollDice, inSpan } from './data.js';
import { fresh } from './rules.js';
import { autos, kit, mechStats, pilotStats, tagName, tagNum, tagOf, bare } from './calc.js';
const n0 = v => (Number.isFinite(Number(v)) ? Number(v) : 0), copy = p => fresh(JSON.parse(JSON.stringify(p))), now = p => p.mechs.find(m => m.id === p.mech) || p.mechs[0], on = (m, s) => { if (!m.statuses.includes(s)) m.statuses.push(s); }, off = (m, ...l) => { m.statuses = m.statuses.filter(s => !l.includes(s)); };
export const MOST = 4, WRECK = 'wreck';      // Structure and Stress; the mark of a destroyed mech among its statuses
export const isWreck = m => m.statuses.includes(WRECK);
const and = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);

// ------------------------------------------------------------------ dealing damage
/** The dice of one source, "2d6+3", with the game's extras. crit: all dice twice, the highest count. overkill: every 1 is heat for you and rolled again. */
export function rollSource(dice, { crit = false, overkill = false, max = false, rnd = Math.random } = {}) {
  const m = String(dice).replace(/\s/g, '').match(/^(\d*)d(\d+)([+-]\d+)?$/i); if (!m) return /^\d+$/.test(String(dice)) ? { rolls: [], kept: [], total: n0(dice), heat: 0 } : null;
  let heat = 0; const n = n0(m[1]) || 1; if (max) { const top = Array(n).fill(n0(m[2])); return { rolls: top, kept: top, total: n * n0(m[2]) + n0(m[3]), heat: 0 }; } const die = () => { for (;;) { const r = rollDice(`1d${m[2]}`, rnd).total; if (!overkill || r !== 1 || heat >= 50) return r; heat++; } }, rolls = Array.from({ length: crit ? n * 2 : n }, die), kept = crit ? [...rolls].sort((a, b) => b - a).slice(0, n) : rolls;
  return { rolls, kept, total: kept.reduce((a, b) => a + b, 0) + n0(m[3]), heat };
}
/**
 * A weapon's damage. list: [[dice, type]]. bonus: more of the same shape, or only dice: then it's the weapon's own kind. max: every die its highest. half: rounded up, for each kind. as, bonusAs: another kind of damage (Burn and Heat stay what they are). reliable: X, also what a miss does.
 * { parts: [{ dice, type, total, rolls }], total, heat, least: Reliable counted, open: sources without dice ("???") }
 */
export function rollDamage(list, { crit = false, overkill = false, reliable = 0, miss = false, bonus = [], max = false, half = false, as = '', bonusAs = '', rnd = Math.random } = {}) {
  const main = as || list.find(([, t]) => !/burn|heat/i.test(t))?.[1] || list[0]?.[1] || 'Kinetic', turn = t => (as && !/burn|heat/i.test(t) ? as : t); if (miss) return { parts: reliable ? [{ dice: '', type: main, total: reliable, rolls: [] }] : [], total: reliable, heat: 0, least: !!reliable, open: [] };
  let heat = 0; const parts = [], open = []; for (const [i, [dice, type]] of [...list.map(([d, t]) => [d, turn(t)]), ...bonus.map(b => (Array.isArray(b) ? [b[0], bonusAs || (b[1] ? turn(b[1]) : main)] : [b, bonusAs || main]))].entries()) { const r = rollSource(dice, { crit, overkill, max, rnd }); if (!r) { open.push(`${dice} ${type}`); continue; } heat += r.heat; parts.push({ dice, type, total: r.total, rolls: r.rolls, ...(i >= list.length ? { bonus: true } : {}) }); }
  const hit = parts.filter(x => !/heat|burn/i.test(x.type)), sum = hit.reduce((a, x) => a + x.total, 0), least = reliable > sum && hit.length > 0; if (least) hit[0].total += reliable - sum; if (half) for (const x of parts) x.total = Math.ceil(x.total / 2); return { parts, total: parts.filter(x => !/heat/i.test(x.type)).reduce((a, x) => a + x.total, 0), heat, least, open };
}
/** The same roll when the attack is aimed at more than one character: its bonus damage is halved. */
export const fewer = d => { const parts = d.parts.map(x => (x.bonus ? { ...x, total: Math.ceil(x.total / 2) } : x)); return { ...d, parts, total: parts.filter(x => !/heat/i.test(x.type)).reduce((a, x) => a + x.total, 0) }; };
/** What a weapon's use costs: a charge, its reload, heat for yourself. fired: how much heat Overkill made. */
export function spendUse(p0, key, LN, { heat = 0, profile } = {}) {
  const p = copy(p0), m = now(p), k = kit(p, m, LN).find(x => x.key === key), said = []; if (!k) return { p, said: '', stress: 0 }; const tags = profile?.tags || k.tags;
  if (k.most) { m.used[key] = Math.min(k.most, n0(m.used[key]) + 1); said.push(`${k.most - m.used[key]} of ${k.most} uses left`); } if (tags.some(t => tagName(t) === 'Loading')) { m.used[`${key}:load`] = 1; said.push('it has to be reloaded'); }
  const self = n0(tagNum(tags.find(t => /^Heat \(Self\)/i.test(tagName(t))))) + heat; if (!self) return { p, said: said.join(', '), stress: 0 }; const h = addHeat(p, LN, self); return { p: h.p, said: [`${self} heat for you`, ...said].join(', '), stress: h.stress };
}

// ------------------------------------------------------------------ taking it
/**
 * Damage to the mech, or to the pilot on foot (who: 'pilot'). kinds: [[n, type]]; ap: Armor doesn't count; half: Resistance, or bracing; resist: Resistance to these kinds only.
 * Order of the book: Exposed doubles, Armor, Resistance, then Overshield before HP. { p, said, structure: how often it fell to 0, heat, stress, down }
 */
export function hurt(p0, LN, kinds, { ap = false, half = false, resist = [], who = 'mech' } = {}) {
  let p = copy(p0); const m = now(p), said = [], less = t => half || resist.some(r => r.toLowerCase() === String(t).toLowerCase()), pilot = who === 'pilot' || !m, st = pilot ? pilotStats(p, LN) : mechStats(p, m, LN), is = s => !pilot && m.statuses.includes(s); let armor = ap || is('shredded') ? 0 : Math.max(0, st.armor), through = 0, heat = 0, burn = 0;
  for (const [n, type] of kinds) { let d = n0(n); if (d <= 0) continue; if (/heat/i.test(type)) { heat += less(type) && !is('shredded') ? Math.ceil(d / 2) : d; continue; } const b = /burn/i.test(type); if (!b && is('exposed') && /kinetic|explosive|energy/i.test(type)) { d *= 2; said.push('Exposed doubles it'); } if (!b && armor) { const a = Math.min(armor, d); d -= a; armor -= a; said.push(`Armor takes ${a}`); } if (less(type) && !is('shredded')) d = Math.ceil(d / 2); if (b) burn += d; through += d; }
  if (half && !is('shredded')) said.push('halved'); let structure = 0, down = false; if (!pilot && burn) m.burn += burn;
  if (pilot) { p.lost += through; if (p.lost >= st.hp) { p.lost = st.hp; down = true; } said.unshift(`${through} damage to the pilot, ${Math.max(0, st.hp - p.lost)} HP left`); }
  else { const over = Math.min(m.over, through); m.over -= over; m.lost += through - over; if (over) said.push(`Overshield takes ${over}`); while (m.lost >= st.hp && st.hp > 0 && m.structure < MOST) { m.lost -= st.hp; m.structure++; structure++; } if (m.structure >= MOST) { on(m, WRECK); m.lost = 0; } said.unshift(structure ? `${through} damage. ${structure > 1 ? `${structure} times ` : ''}down to 0 HP` : `${through} damage, ${st.hp - m.lost} HP left`); if (burn) said.push(`Burn is now ${m.burn}`); }
  let stress = 0; if (heat && !pilot) { const h = addHeat(p, LN, heat); p = h.p; stress = h.stress; said.push(h.said); } return { p, said: said.join('. '), structure, stress, down };
}
export function addHeat(p0, LN, n) { const p = copy(p0), m = now(p), cap = mechStats(p, m, LN).heatcap; let stress = 0; m.heat += n0(n); while (cap > 0 && m.heat > cap && m.stress < MOST) { m.heat -= cap; m.stress++; stress++; } if (m.stress >= MOST) m.heat = Math.min(m.heat, cap); return { p, stress, said: stress ? `${n} heat: over the Heat Cap` : `${n} heat, ${m.heat} of ${cap}` }; }

const rowFor = (t, dice, low) => { const ones = dice.filter(d => d === 1).length, l = t?.rows || []; return ones > 1 ? l.find(r => /multiple/i.test(r[0])) || l.at(-1) : l.find(r => inSpan(r[0], low)); };
/** NHPs aboard that can cascade: AIs whose own words don't rule it out. may: also those a talent holds back, because their pilot may let them. */
export const nhps = (p, m, LN, may = false) => (!may && autos(p, LN).some(e => e.calm) ? [] : kit(p, m, LN).filter(k => (k.x?.tags || []).some(t => tagName(t) === 'AI') && !k.broken && (may && k.x.cascade !== undefined || (k.x.cascade ?? !/can.t enter cascade|comp\/con/i.test(`${bare(k.x.effect)} ${k.name}`)))));
/**
 * The check after losing Structure (kind: 'structure') or Stress ('stress'): one die for each point lost, the lowest counts, two or more 1s are the end.
 * { p, dice, low, row, left, next } next: what follows: 'trauma' (a mount or a system is destroyed), 'hull' or 'engineering' (a check decides), 'wreck', 'meltdown', ''. ai: a d20 when an NHP is aboard; 1 is a cascade.
 */
export function crisis(p0, LN, kind, { rnd = Math.random, dice } = {}) {
  const p = copy(p0), m = now(p), S = kind === 'structure', lost = S ? m.structure : m.stress, left = MOST - lost; dice ||= rollDice(`${Math.max(1, lost)}d6`, rnd).rolls; const low = Math.min(...dice), ones = dice.filter(d => d === 1).length, row = rowFor(LN.by.tables?.[S ? 'structure-damage-table' : 'overheating-table'], dice, low); let next = '', immune = mechStats(p, m, LN).immune;
  if (left <= 0) { next = S ? 'wreck' : 'meltdown'; } else if (ones > 1) next = S ? 'wreck' : 'meltdown'; else if (low >= 5) { if (!immune.includes('impaired')) on(m, 'impaired'); } else if (low >= 2) { if (S) next = 'trauma'; else on(m, 'exposed'); } else ({ next } = direct(m, S, left));
  if (next === 'wreck') on(m, WRECK); if (next === 'meltdown') m.melt = 1; const ai = nhps(p, m, LN).length ? rollDice('1d20', rnd).total : 0; return { p, dice, low, row, left, next, ai };
}
/** A 1 on the table: what it does hangs on how much is left. */
function direct(m, S, left) { if (left >= 3) { on(m, S ? 'stunned' : 'exposed'); return { next: '' }; } if (left === 2) return { next: S ? 'hull' : 'engineering' }; return { next: S ? 'wreck' : 'meltdown' }; }
/** System Trauma with nothing left to destroy counts as a Direct Hit. */
export function directHit(p0) { const p = copy(p0), m = now(p), { next } = direct(m, true, MOST - m.structure); if (next === 'wreck') on(m, WRECK); return { p, next }; }
/** How the Hull or Engineering check after a 1 came out. turns: rolled by the game master, 1d6. */
export function afterCheck(p0, kind, good, rnd = Math.random) { const p = copy(p0), m = now(p); if (kind === 'hull') { if (good) { on(m, 'stunned'); return { p, said: 'The mech holds, but it’s Stunned until the end of your next turn.' }; } on(m, WRECK); return { p, said: 'The mech is destroyed.' }; } on(m, 'exposed'); if (good) return { p, said: 'The reactor holds, but the mech is Exposed.' }; off(m, 'exposed'); m.melt = rollDice('1d6', rnd).total; return { p, said: `The reactor melts down after ${m.melt} ${m.melt === 1 ? 'turn' : 'turns'} of yours. As a full action you can roll on the table again to stop it.` }; }
/** What System Trauma may destroy: weapons by mount, and systems. Used-up Limited ones and broken ones don't count. */
export function targets(p, m, LN) { const ok = kit(p, m, LN).filter(k => !k.broken && !(k.most && !k.left)); const by = {}; for (const k of ok.filter(x => x.kind === 'weapon' && x.from === 'mount')) (by[k.at[0]] ??= []).push(k); return { mounts: Object.entries(by).map(([i, l]) => ({ i: n0(i), name: m.mounts[i].type, list: l })), systems: ok.filter(k => k.kind === 'system' && !/isn.t a valid target when a system/i.test(bare(k.x?.effect))) }; }
export function breakThem(p0, keys) { const p = copy(p0), m = now(p); m.broken = [...new Set([...m.broken, ...keys])]; return p; }
/** A pilot at 0 HP: 6 back on their feet, 2 to 5 Down and Out, 1 dead. */
export function lastBreath(p0, LN, rnd = Math.random) { const p = copy(p0), roll = rollDice('1d6', rnd).total, hp = pilotStats(p, LN).hp; if (roll === 6) { p.lost = Math.max(0, hp - 1); return { p, roll, said: 'Barely a scratch after all: back up with 1 HP.' }; } p.lost = hp; if (roll === 1) { p.dead = true; return { p, roll, said: 'Your pilot dies.' }; } return { p, roll, said: 'Down and Out: unconscious. Any more damage kills them. They wake up with half their HP after a rest.' }; }

// ------------------------------------------------------------------ actions with sums
/** The heat of each Overcharge, from the action's own words. */
export function overSteps(p, m, LN) { const l = String(LN.by.actions?.overcharge?.cost || '').match(/\d*d\d+(?:\+\d+)?|\b\d+\b/g) || ['1'], top = mechStats(p, m, LN).over, i = l.indexOf(top); return i >= 0 ? l.slice(0, i + 1) : l; }
export function overcharge(p0, LN, rnd = Math.random) { const l = overSteps(p0, now(p0), LN), p1 = copy(p0), m = now(p1), dice = l[Math.min(m.charge, l.length - 1)], n = rollDice(dice, rnd).total; m.charge++; const h = addHeat(p1, LN, n); return { ...h, dice, n }; }
/** first: 'cool' | 'fix'. second: 'reload' | 'burn' | a condition's id | ''. more: spend 2 Repairs for 1 Stress, when a core bonus allows it. */
export function stabilize(p0, LN, first, second) { const p = copy(p0), m = now(p), st = mechStats(p, m, LN), said = []; if (first === 'fix') { if (m.repairs >= st.repcap) return { p: p0, said: 'No Repairs left.' }; m.repairs++; m.lost = 0; said.push('full HP for 1 Repair'); } else { m.heat = 0; off(m, 'exposed'); said.push('heat and Exposed are gone'); } if (second === 'reload') { reload(m); said.push('everything is loaded'); } else if (second === 'burn') { m.burn = 0; said.push('the Burn is out'); } else if (second) { off(m, second); said.push(`${second.replace(/-/g, ' ')} is over`); } return { p, said: and(said) }; }
const reload = m => { for (const k of Object.keys(m.used)) if (k.endsWith(':load')) delete m.used[k]; };
export function reloadAll(p0) { const p = copy(p0); reload(now(p)); return p; }
/** The end of your turn: Burn goes out on 10+, or hurts again without Armor. */
export function burnOn(p0, LN, good, how = {}) { const p = copy(p0), m = now(p); if (good) { m.burn = 0; return { p, said: 'The Burn is out.', structure: 0 }; } const had = m.burn, h = hurt(p, LN, [[had, 'Burn']], how); now(h.p).burn = had; return { ...h, said: `${had} Burn again` }; }
export function shutDown(p0) { const p = copy(p0), m = now(p); m.heat = 0; off(m, 'exposed', 'lock-on'); on(m, 'shut-down'); on(m, 'stunned'); return p; }
export function bootUp(p0) { const p = copy(p0); off(now(p), 'shut-down', 'stunned'); return p; }
export function eject(p0) { const p = copy(p0), m = now(p); m.ejected = true; on(m, 'impaired'); return p; }
export function coreOn(p0, LN, rnd = Math.random) { const p = copy(p0), m = now(p), out = []; m.core = true; const all = p.cores.map(c => LN.by.corebonuses?.[c]).find(x => /activate a Core System/i.test(bare(x?.effect)) && /restores all your HP/i.test(bare(x?.effect))); if (all) { const r = rollDice('1d20', rnd).total; out.push({ name: all.name, roll: r }); m.lost = 0; m.heat = 0; if (r === 20) m.core = false; } return { p, free: out[0] || null }; }

// ------------------------------------------------------------------ resting
/** An hour's rest. Repairs are spent one by one, with mend(). */
export function rest(p0, LN) { const p = copy(p0), m = now(p), hp = pilotStats(p, LN).hp; p.lost = Math.max(0, p.lost - Math.ceil(hp / 2)); if (m) { const w = isWreck(m); m.heat = 0; m.burn = 0; m.over = 0; m.statuses = [...(w ? [WRECK] : []), ...(m.ejected ? ['impaired'] : [])]; delete m.melt; reload(m); if (mechStats(p, m, LN).whole && !w) m.lost = 0; } return p; }
/** What Repairs can buy now: [[what, cost, words, key?]] */
export function mends(p, m, LN) { const st = mechStats(p, m, LN), left = st.repcap - m.repairs, out = []; if (isWreck(m)) return m.melted ? [] : [['wreck', 4, 'The mech from its wreck: 1 Structure, 1 Stress, full HP']]; if (m.lost) out.push(['hp', 1, 'Full HP']); for (const k of kit(p, m, LN).filter(x => x.broken)) out.push(['gear', 1, `${k.name}, destroyed`, k.key]); if (m.structure) out.push(['structure', st.cheap ? 1 : 2, '1 Structure']); if (m.stress) out.push(['stress', 2, '1 Stress']); return out.map(o => Object.assign(o, { can: o[1] <= left })); }
/** help: Repairs others give; only a wreck can take them. */
export function mend(p0, LN, what, cost, key, help = 0) { const p = copy(p0), m = now(p); m.repairs += Math.max(0, cost - help); if (what === 'hp') m.lost = 0; if (what === 'gear') m.broken = m.broken.filter(k => k !== key); if (what === 'structure') m.structure = Math.max(0, m.structure - 1); if (what === 'stress') m.stress = Math.max(0, m.stress - 1); if (what === 'wreck') { off(m, WRECK); m.structure = MOST - 1; m.stress = MOST - 1; m.lost = 0; m.heat = 0; delete m.melt; } return p; }
/** Ten hours in a safe place. Uses that are rolled (a prototype's) are rolled again. The whole hangar? No: the mech in play. */
export function fullRepair(p0, LN, rnd = Math.random) { const p = copy(p0), m = now(p); p.lost = 0; if (m) { Object.assign(m, { lost: 0, heat: 0, structure: 0, stress: 0, repairs: 0, core: false, burn: 0, over: 0, charge: 0, statuses: [], used: {}, broken: [] }); for (const k of ['ejected', 'melt', 'melted', 'dice']) delete m[k]; for (const k of kit(p, m, LN).filter(x => x.dice)) m.rolled = { ...m.rolled, [k.key]: rollDice(k.dice, rnd).total }; } return p; }
export const tagX = (x, name) => n0(tagNum(tagOf(x, name)));

// ------------------------------------------------------------------ bonds: the optional rules for narrative play
export const freshBond = (b = {}) => ({ ref: '', xp: 0, stress: 0, powers: [], minor: '', used: {}, burdens: [], ...b });
export const stressMost = (b, LN) => 8 + b.powers.reduce((a, id) => { const x = LN.by.powers?.[id]; return a + n0(x?.stressMax) + n0(x?.stressMaxPerBurden) * b.burdens.length; }, 0);
/** How many powers a pilot starts with who takes a bond at this license level. */
export const firstPowers = ll => (ll >= 10 ? 5 : ll >= 5 ? 3 : 1);
/** The clocks a bond sheet has room for, from the burdens in the books: [{ kind, size, xp }] */
export const burdenRooms = LN => (LN.burdens || []).filter(x => x.segments?.length).flatMap(x => x.segments.map(size => ({ kind: x.kind, size, xp: n0(x.xp) || 1 })));
/** Taking Stress. Full and one more: broken, everything cleared, and a new burden (with three already: only 2 cleared, and everybody there takes 1). */
export function takeStress(b0, n, LN) { const b = freshBond(JSON.parse(JSON.stringify(b0))), most = stressMost(b, LN); if (n < 0) { b.stress = Math.max(0, b.stress + n); return { b, broke: false }; } if (b.stress >= most && n > 0) { const full = b.burdens.length >= Math.max(1, burdenRooms(LN).length); b.stress = full ? Math.max(0, b.stress - 2) : 0; return { b, broke: true, full }; } b.stress = Math.min(most, b.stress + n); return { b, broke: false }; }
/** May they take this power? '' or why not. */
export function powerWhy(b, x, LN) {
  if (b.powers.filter(id => id === x.id).length >= (x.times || 1)) return 'You have it already.'; if (x.kind === 'boon') return 'It comes by itself with the first Veteran Power.'; const own = b.powers.map(id => LN.by.powers?.[id]).filter(y => y?.bond === b.ref), vets = own.filter(y => y.kind === 'veteran').length;
  if (x.bond !== b.ref) { const out = b.powers.map(id => LN.by.powers?.[id]).filter(y => y && y.bond !== b.ref).length; return x.kind !== 'power' ? 'Only ordinary powers can come from another bond.' : out < vets + (b.kept ? 1 : 0) ? '' : 'It’s from another bond: a Veteran Power opens one of those.'; } if (x.needs && own.filter(y => y.kind !== 'boon').length < x.needs) return `You need ${x.needs} powers from this bond first.`; return x.kind === 'master' && !vets ? 'You need the Veteran Power first.' : '';
}
