// The rules as sums: no page, no saving. A function that changes a character gives back a changed copy and leaves the old one alone.
// What an item does (Stopping Power, slots, bonuses, prices) is read from the packs; only the procedure is here.
// Everything a character owns has its own id and a ref, the id of its entry in the book: two of the same jacket are two things.
import { CPR, get, named, rollDice, inSpan, signed } from './data.js';

export const STATS = ['INT', 'REF', 'DEX', 'TECH', 'COOL', 'WILL', 'LUCK', 'MOVE', 'BODY', 'EMP'];
/** Prices from low to high, by the names the packs use. Up to OPEN anybody can buy; above it takes a Fixer or a market. */
export const TIERS = ['Cheap', 'Everyday', 'Costly', 'Premium', 'Expensive', 'Very Expensive', 'Luxury', 'Super Luxury'], OPEN = 'Premium';
const num = (x, d = 0) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : d), list = x => (Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : []), obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? { ...x } : {});
export const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
let last = 0;
/** A short id for something in a character's lists. */
export const uid = () => `${Date.now().toString(36)}${(last = (last + 1) % 1296).toString(36).padStart(2, '0')}`;
const d = (n, rnd) => 1 + Math.floor(rnd() * n), copy = x => structuredClone(x);

/** A whole character out of whatever was saved: every field is there. */
export function fresh(ch = {}) {
  const s = obj(ch.stats), stats = Object.fromEntries(STATS.map(k => [k, num(s[k])]));
  return { ...ch, id: ch.id || '', name: String(ch.name || ''), handle: String(ch.handle || ''), face: ch.face || '', method: ch.method || '', draft: !!ch.draft, camp: ch.camp || '', role: ch.role || '', roles: obj(ch.roles), abil: obj(ch.abil),
    stats, skills: obj(ch.skills), words: obj(ch.words), path: obj(ch.path), lost: num(ch.lost), hum: ch.hum === null || ch.hum === undefined || ch.hum === '' ? null : num(ch.hum), luck: num(ch.luck), dsp: num(ch.dsp), stable: !!ch.stable, out: !!ch.out, dead: !!ch.dead,
    gear: list(ch.gear), cyber: list(ch.cyber), injuries: list(ch.injuries), eb: num(ch.eb), ip: num(ch.ip), rep: num(ch.rep), home: ch.home || '', life: ch.life || '', due: ch.due || '', notes: String(ch.notes || ''), log: list(ch.log).slice(-80) };
}
/** Adds a line to a character's own log. */
export const note = (ch, text, more = {}) => ({ ...ch, log: [...(ch.log || []), { id: uid(), at: Date.now(), text, ...more }].slice(-80) });

// ------------------------------------------------------------------ what a character has now
const piece = c => get('cyberware', c.ref) || {}, count = (ch, ref) => ch.cyber.filter(c => c.ref === ref).length;
/** One wide eye instead of two: whatever is in it counts as a pair by itself. */
const alwaysPair = (ch, c) => { const h = ch.cyber.find(y => y.id === c.in); return !!h && piece(h).givesFor === 'Cyberoptics'; };
/** A whole body of metal, or a set of cyberware bought in one go. What came with it has its id in pkg. */
const WHOLE = 'Full Body Conversion', PACK = 'Exotic package';
export const isBorg = ch => ch.cyber.some(c => piece(c).cat === WHOLE);
/** Does a piece do anything? One that only works as a pair needs its twin in another limb or eye; a chip has to be in a socket; some need a number of them. */
export function works(ch, c) { const x = piece(c); if (x.pair && !alwaysPair(ch, c) && new Set(ch.cyber.filter(y => y.ref === c.ref).map(y => y.in)).size < 2) return false; if (x.cat === 'Chipware' && !c.in) return false; return !(x.bonusFrom && count(ch, c.ref) < x.bonusFrom); }
/** Injuries whose effect counts now: a Quick Fix holds until the day is over. */
const sore = ch => ch.injuries.filter(i => !i.fix).map(i => get('injuries', i.ref)).filter(Boolean), wants = (ch, k) => sore(ch).reduce((a, i) => a + num(i.mods?.[k]), 0);
export const humMost = ch => Math.max(0, ch.stats.EMP * 10 - ch.cyber.reduce((a, c) => a + (num(c.hl) > 0 ? (piece(c).cat === 'Borgware' ? 4 : 2) : 0), 0));
/** The state somebody with these Hit Points is in. */
export const woundOf = (hp, max) => (hp >= max ? 'fine' : hp < 1 ? 'mortal' : hp < Math.ceil(max / 2) ? 'serious' : 'light');
export const WOUND = { fine: { name: 'Unhurt', n: 0 }, light: { name: 'Lightly Wounded', n: 0, dv: 10 }, serious: { name: 'Seriously Wounded', n: -2, dv: 13 }, mortal: { name: 'Mortally Wounded', n: -4, dv: 15 }, dead: { name: 'Dead', n: 0 } };
/** The armor somebody has on in one place: every layer with what it still stops. Only the best one counts. */
export function layers(ch, where) {
  const worn = ch.gear.filter(g => g.list === 'armor' && g.worn && (g.where || 'body') === where).map(g => ({ id: g.id, x: get('armor', g.ref), gone: num(g.gone?.[where]) })), skin = ch.cyber.filter(c => piece(c).sp && piece(c).cat !== WHOLE).map(c => ({ id: c.id, x: piece(c), gone: num(c.gone?.[where]), skin: true }));
  return [...worn, ...skin].filter(l => l.x?.sp).map(l => ({ ...l, name: l.x.name, max: l.x.sp, sp: Math.max(0, l.x.sp - l.gone) })).sort((a, b) => b.sp - a.sp);
}
/**
 * Everything worked out: { stats (as they are now), base, hp, max, sw, state, ds (what a Death Save must stay under), dsp (what's added to it), hum, humMax, luck, luckMax,
 * move, init, initMaybe, armor: { body, head: { sp, max, name, layers } }, penalty, shield, actions (what's added to every Action), dodge (may dodge bullets), punch }
 */
export function derived(c) {
  const ch = c.gear && c.cyber && c.injuries ? c : fresh(c), s = { ...ch.stats }, on = ch.cyber.filter(x => works(ch, x)).map(piece), base = { ...s };
  for (const x of on) if (x.body) s.BODY = Math.max(s.BODY, Math.min(num(x.bodyMax, 99), s.BODY + x.body)); for (const x of on) if (x.setBody) s.BODY = Math.max(s.BODY, x.setBody); for (const x of on) for (const [k, v] of Object.entries(x.statsMin || {})) s[k] = Math.max(s[k], num(v));
  const max = 10 + 5 * Math.ceil((s.BODY + s.WILL) / 2), hp = max - ch.lost, state = ch.dead ? 'dead' : woundOf(hp, max), humMax = humMost(ch), hum = ch.hum === null ? ch.stats.EMP * 10 : ch.hum; s.EMP = Math.max(0, Math.min(ch.stats.EMP, Math.floor(hum / 10)));
  const pen = ch.gear.filter(g => g.list === 'armor' && g.worn).map(g => get('armor', g.ref)?.penalty).concat(on.filter(x => x.sp && x.cat !== WHOLE).map(x => x.penalty)).filter(Boolean), penalty = Object.fromEntries(['REF', 'DEX', 'MOVE'].map(k => [k, Math.min(0, ...pen.map(p => num(p[k])))])); for (const k of ['REF', 'DEX', 'MOVE']) s[k] = Math.max(0, s[k] + penalty[k]);
  const slow = wants(ch, 'MOVE') + (state === 'mortal' ? -6 : 0); if (slow) s.MOVE = Math.min(s.MOVE, Math.max(1, s.MOVE + slow));
  const at = where => { const l = layers(ch, where); return { sp: l[0]?.sp || 0, max: l[0]?.max || 0, name: l[0]?.name || '', layers: l }; }, sh = ch.gear.find(g => g.list === 'armor' && g.worn && get('armor', g.ref)?.shieldHp), arm = ch.cyber.some(x => piece(x).base && piece(x).cat === 'Cyberarm');
  return { stats: s, base, hp, max, sw: Math.ceil(max / 2), state, ds: s.BODY, dsp: sore(ch).reduce((a, i) => a + num(i.penalty), 0) + ch.dsp, hum, humMax, emp: s.EMP, luck: Math.max(0, s.LUCK - ch.luck), luckMax: s.LUCK, move: s.MOVE, init: s.REF + on.reduce((a, x) => a + num(x.initiative), 0), initMaybe: on.reduce((a, x) => a + num(x.initiativeActive), 0),
    armor: { body: at('body'), head: at('head') }, penalty, shield: sh ? { id: sh.id, hp: Math.max(0, get('armor', sh.ref).shieldHp - num(sh.lost)), max: get('armor', sh.ref).shieldHp } : null, actions: WOUND[state].n + wants(ch, 'actions'), dodge: s.REF >= 8 && !sore(ch).some(i => i.mods?.noDodge), punch: punch(s.BODY, arm) };
}
/** What bare hands do. */
export const punch = (body, arm = false) => `${Math.max(arm ? 2 : 1, body >= 11 ? 4 : body >= 7 ? 3 : body >= 5 ? 2 : 1)}d6`;

// ------------------------------------------------------------------ skills
/** A skill that needs a choice is kept as "language:street-talk", with the words in ch.words. */
export const skillKey = (id, word = '') => (word ? `${id}:${slug(word)}`.slice(0, 40).replace(/-$/, '') : id);      // 40: a longer field name isn't saved
export const skillOf = key => get('skills', String(key).split(':')[0]);
export const skillName = (ch, key) => { const [id, w] = String(key).split(':'), n = get('skills', id)?.name || id; return w ? `${n} (${ch?.words?.[key] || w.replace(/-/g, ' ')})` : n; };
/** "Language (Street Talk)" as the book prints it: { key, id, word } */
export function skillFrom(printed) { const x = named('skills', printed); if (!x) return null; const w = !x.name.includes('(') && String(printed).match(/\(([^)]+)\)\s*$/)?.[1]; return { key: skillKey(x.id, x.pick && w ? w : ''), id: x.id, word: x.pick && w ? w : '' }; }
const about = (bonus, x) => { const n = skillFrom(bonus[0]); return n && n.id === x.id; };
/**
 * What gets added to the d10: { base: STAT + level, stat, statName, level, name, mods: [{ why, n }] that always count, maybe: [{ why, n, when }] to tick, total }.
 * item: a weapon from ch.gear, or a piece of cyberware with a weapon in it. key: a skill of theirs.
 */
export function skillBase(c, key, item = null) {
  const ch = c.gear && c.cyber && c.injuries ? c : fresh(c), x = skillOf(key) || { id: key, name: key, stat: '' }, v = derived(ch), chip = Math.max(0, ...ch.cyber.filter(y => piece(y).skillAt && y.pick === key && works(ch, y)).map(y => piece(y).skillAt)), level = Math.max(num(ch.skills[key]), chip), stat = num(v.stats[x.stat]), mods = [], maybe = [], seen = new Set();
  if (WOUND[v.state].n) mods.push({ why: WOUND[v.state].name, n: WOUND[v.state].n });
  const w = item && get('weapons', item.weapon || item.ref), kind = w ? (w.kind === 'melee' ? 'melee' : 'ranged') : '';
  for (const i of sore(ch)) for (const [k, n] of Object.entries(i.mods || {})) if (k === 'actions' || k === kind) mods.push({ why: i.name, n }); else if (['melee', 'ranged', 'hand', 'speech', 'vision', 'hearing'].includes(k) && !kind) maybe.push({ why: i.name, n, when: k });
  const add = (y, bonus) => { for (const b of bonus || []) if (about(b, x)) { const id = `${y.id}|${b[2] || ''}`; if (seen.has(id)) continue; seen.add(id); (b[2] ? maybe : mods).push({ why: y.name, n: b[1], ...(b[2] ? { when: b[2] } : {}) }); } };      // the same piece twice doesn't add up
  for (const y of ch.cyber) if (works(ch, y)) { const p = piece(y); add(p, p.bonus); if (p.bonusWith && ch.cyber.some(z => z.ref === p.bonusWith.piece) && p.id < p.bonusWith.piece) add(p, p.bonusWith.bonus); }
  for (const g of ch.gear) if (g.worn || g.list === 'gear') { const p = get(g.list, g.ref); if (p?.bonus) add(p, p.bonus); }
  if (item && (item.quality || w?.quality) === 'Excellent') mods.push({ why: 'Excellent quality', n: 1 });
  const base = stat + level; return { base, stat, statName: x.stat, level, name: skillName(ch, key), mods, maybe, total: base + mods.reduce((a, m) => a + m.n, 0) };
}
/** Every skill a character can roll: the book's list, and the languages and so on they chose. */
export const skillKeys = ch => { const own = Object.keys(ch.skills); return CPR.skills.flatMap(s => { const w = own.filter(k => k.startsWith(`${s.id}:`)); return s.pick ? w : [s.id]; }); };

// ------------------------------------------------------------------ rolling
/** d10 + base + mods + luck against dv: it has to be beaten, a tie isn't enough. A first 10 adds another d10, a first 1 takes one off, once. dv null: only a total. */
export function check({ base = 0, mods = [], dv = null, luck = 0, rnd = Math.random } = {}) {
  const die = d(10, rnd), crit = die === 10 ? 'up' : die === 1 ? 'down' : '', extra = crit ? d(10, rnd) : 0, plus = mods.reduce((a, m) => a + num(typeof m === 'number' ? m : m.n), 0), total = die + (crit === 'down' ? -extra : extra) + base + plus + luck, has = dv !== null && dv !== undefined && dv !== '';
  return { die, extra, crit, base, plus, luck, total, dv: has ? Number(dv) : null, ok: has ? total > Number(dv) : null, by: has ? total - Number(dv) : null };
}
/** Damage dice. times: Autofire multiplies by how much the DV was beaten, up to the weapon's number. crit: two sixes or more. */
export function damage(dice, { times = 1, rnd = Math.random } = {}) { const r = rollDice(dice, rnd); return { dice, rolls: r.rolls, sum: r.total, times, total: r.total * times, crit: r.sides === 6 && r.rolls.filter(x => x === 6).length >= 2 }; }
export const burst = (by, most) => Math.max(1, Math.min(num(most, 1), by));
/** The DV for a weapon at a distance in m/yds, from the pack's ranges: null when it can't reach. row: an entry of CPR.ranges. */
export function rangeDv(row, far, auto = false) { const bands = CPR.ranges.find(r => r.bands)?.bands || [], i = bands.findIndex(b => far <= Number(String(b).split(/\D+/).filter(Boolean).at(-1))); return i < 0 ? null : ((auto ? row?.autofire : row?.dv)?.[i] ?? null); }
/** A Critical Injury from the pack's table, never one they have already. */
export function injuryFor(has, where = 'body', rnd = Math.random) {
  const all = CPR.injuries.filter(i => i.where === where), left = all.filter(i => !has.some(h => h.ref === i.id)); if (!left.length) return null;
  for (let n = 0; n < 300; n++) { const r = d(6, rnd) + d(6, rnd), x = left.find(i => inSpan(i.roll, r)); if (x) return x; } return left[0];
}

// ------------------------------------------------------------------ getting hurt
/**
 * One hit on anybody, as plain numbers. t: { hp, max, sp, injuries: [{ ref }], dsp, headTimes }. hit: { dmg, where: 'body'|'head', aimed, crit, half (melee: half the armor counts), ap (how much armor
 * it wears off, usually 1), less (taken off first), direct (past the armor: fire, poison), attack (false: not a melee or ranged attack), rubber }.
 * Gives { through (past the armor), took (Hit Points lost), hp, worn (Stopping Power lost), injury, dsp, state, was }.
 */
export function soak(t, hit, rnd = Math.random) {
  const where = hit.where === 'head' ? 'head' : 'body', attack = hit.attack !== false && !hit.direct, was = woundOf(t.hp, t.max), dmg = Math.max(0, num(hit.dmg) - num(hit.less)), stop = hit.direct ? 0 : hit.half ? Math.ceil(num(t.sp) / 2) : num(t.sp);
  let through = Math.max(0, dmg - stop); const past = through > 0; if (where === 'head' && attack) through *= num(t.headTimes, 2); const dying = attack && was === 'mortal' && past, crit = attack && !hit.rubber && (hit.crit || dying), injury = crit ? injuryFor(t.injuries || [], where, rnd) : null;
  const took = through + (injury ? num(injury.bonus, 5) : 0); let hp = t.hp - took; if (hit.rubber && t.hp > 1 && hp < 1) hp = 1;
  return { through, took: t.hp - hp, hp, worn: past && !hit.direct && !hit.rubber ? Math.min(num(t.sp), num(hit.ap, 1)) : 0, injury, dsp: num(t.dsp) + (dying ? 1 : 0), state: woundOf(hp, t.max), was, where };
}
const headTimes = x => Math.max(2, ...x.map(i => num(i?.mods?.headMultiplier)));
/** A hit on a character: { ch, ...soak } with their armor worn off, the injury written down and their Hit Points lower. */
export function hurt(c, hit, { rnd = Math.random } = {}) {
  let ch = copy(fresh(c)); const v = derived(ch), where = hit.where === 'head' ? 'head' : 'body', r = soak({ hp: v.hp, max: v.max, sp: v.armor[where].sp, injuries: ch.injuries, dsp: ch.dsp, headTimes: headTimes(sore(ch)) }, hit, rnd);
  ch.lost += r.took; ch.dsp = r.dsp; if (r.took) ch.stable = false; if (r.injury) ch.injuries.push({ id: uid(), ref: r.injury.id, at: Date.now() });
  if (r.worn) for (const l of v.armor[where].layers) { const o = [...ch.gear, ...ch.cyber].find(x => x.id === l.id); o.gone = { ...(o.gone || {}), [where]: Math.min(l.max, num(o.gone?.[where]) + num(hit.ap, 1)) }; }      // all the armor there wears off at once
  return { ...r, ch };
}
/** The same for somebody without a sheet, in a fight: f: { hp, max, sp: { body, head }, injuries, dsp }. Gives { foe, ...soak }. */
export function hurtFoe(f, hit, { rnd = Math.random } = {}) {
  const where = hit.where === 'head' ? 'head' : 'body', sp = { body: 0, head: 0, ...(f.sp || {}) }, inj = list(f.injuries), r = soak({ hp: f.hp, max: f.max, sp: sp[where], injuries: inj, dsp: f.dsp, headTimes: headTimes(inj.map(i => get('injuries', i.ref))) }, hit, rnd);
  return { ...r, foe: { ...f, hp: r.hp, dsp: r.dsp, sp: { ...sp, [where]: Math.max(0, num(sp[where]) - r.worn) }, injuries: r.injury ? [...inj, { id: uid(), ref: r.injury.id }] : inj } };
}
/** A Death Save: under BODY on a d10 with the penalty on it; a 10 always fails. It gets harder every time. */
export function deathSave(c, rnd = Math.random) { const ch = copy(fresh(c)), v = derived(ch), die = d(10, rnd), ok = die !== 10 && die + v.dsp < v.ds; ch.dsp++; if (!ok) ch.dead = true; return { die, penalty: v.dsp, need: v.ds, ok, ch }; }
/** Somebody stabilized them: natural healing can begin. From dying they come back at 1 Hit Point, out cold. */
export function stabilize(c) { const ch = copy(fresh(c)), v = derived(ch); if (v.state === 'dead') return ch; if (v.state === 'mortal') { ch.lost = v.max - 1; ch.out = true; } ch.dsp = 0; ch.stable = true; return ch; }
/** Days of rest once stabilized: BODY Hit Points a day. Quick Fixes end with the day. */
export function rest(c, days = 1) { const ch = copy(fresh(c)), v = derived(ch); ch.out = false; for (const i of ch.injuries) delete i.fix; if (ch.stable && v.hp > 0) { ch.lost = Math.max(0, ch.lost - v.ds * days); for (const x of ch.cyber) if (piece(x).mends && x.gone) x.gone = Object.fromEntries(Object.entries(x.gone).map(([k, n]) => [k, Math.max(0, n - piece(x).mends * days)])); } return ch; }
/** 'quick' holds for the day (or for good, when that's all it needs), 'treat' takes the injury away. */
export function treat(c, id, how = 'treat') { const ch = copy(fresh(c)), i = ch.injuries.find(x => x.id === id); if (!i) return ch; if (how === 'quick' && !get('injuries', i.ref)?.quickIsPermanent) i.fix = 'quick'; else ch.injuries = ch.injuries.filter(x => x !== i); return ch; }
/** Puts lost Stopping Power back: a repaired or new piece. */
export function mend(c, id) { const ch = copy(fresh(c)), x = [...ch.gear, ...ch.cyber].find(y => y.id === id); if (x) { delete x.gone; delete x.lost; } return ch; }
export const spendLuck = (c, n) => { const ch = fresh(c), left = derived(ch).luck; return { ...ch, luck: ch.luck + Math.max(0, Math.min(left, n)) }; };
/** A new evening: the LUCK pool is full again. */
export const newSession = c => ({ ...fresh(c), luck: 0 });

// ------------------------------------------------------------------ humanity and cyberware
export const loseHum = (c, n) => { const ch = fresh(c); return { ...ch, hum: (ch.hum === null ? ch.stats.EMP * 10 : ch.hum) - n }; };
/** Therapy never gives back more than the cyberware allows. */
export const gainHum = (c, n) => { const ch = fresh(c), now = ch.hum === null ? ch.stats.EMP * 10 : ch.hum; return { ...ch, hum: Math.max(now, Math.min(humMost(ch), now + n)) }; };
const FREE = { Fashionware: 7, Internal: 7, External: 7 }, LIMBS = { Cyberarm: 2, Cyberleg: 2, Cyberoptics: 2, Neuralware: 1, Cyberaudio: 1 };
const MORE = { Cyberarm: 'extraArms', Cyberoptics: 'extraEyes' }, limbs = (ch, cat) => LIMBS[cat] + ch.cyber.reduce((a, c) => a + num(piece(c)[MORE[cat]]), 0);
/**
 * Where cyberware sits: [{ id, cat, name, has (slots, null: none to count), used, free, pieces, base? }]. id is the category for Fashionware, Internal, External and
 * Borgware; the foundation's own id for what's built in one; a socket's id for a chip; "meat:Cyberarm" for what sits in a flesh arm; "loose" for chips not plugged in.
 */
export function slots(c) {
  const ch = c.gear && c.cyber && c.injuries ? c : fresh(c), take = l => l.reduce((a, x) => a + num(piece(x).slots, 1), 0), out = [], group = (id, cat, name, has, pieces, more = {}) => { const used = take(pieces) + num(more.also); out.push({ id, cat, name, has, used, free: has === null ? null : has - used, pieces, ...more }); };
  const twice = isBorg(ch) ? 2 : 1;      // a body of metal has double the room
  for (const [cat, has] of Object.entries(FREE)) group(cat, cat, cat, has * (cat === 'Fashionware' ? 1 : twice), ch.cyber.filter(x => piece(x).cat === cat));
  for (const b of ch.cyber.filter(x => piece(x).base)) { const p = piece(b), n = ch.cyber.filter(x => x.ref === b.ref).indexOf(b) + 1; group(b.id, p.cat, `${p.name}${count(ch, b.ref) > 1 ? ` ${n}` : ''}`, num(p.gives) * twice + (p.cat === 'Cyberaudio' ? ch.cyber.reduce((a, x) => a + num(piece(x).extraAudio), 0) : 0), ch.cyber.filter(x => x.in === b.id), { base: b, also: p.cat === 'Neuralware' ? ch.cyber.reduce((a, x) => a + num(piece(x).neuralSlots), 0) : 0 }); }
  for (const b of ch.cyber.filter(x => piece(x).givesFor)) group(b.id, piece(b).givesFor, piece(b).name, num(piece(b).gives) * (piece(b).givesFor === 'Cyberoptics' ? twice : 1), ch.cyber.filter(x => x.in === b.id), { base: b });      // a hand with room for fingers
  for (const s of ch.cyber.filter(x => piece(x).chips)) { const l = ch.cyber.filter(x => x.in === s.id); out.push({ id: s.id, cat: 'Chipware', name: piece(s).name, has: piece(s).chips, used: l.length, free: piece(s).chips - l.length, pieces: l, socket: s }); }
  for (const cat of ['Cyberarm', 'Cyberleg']) { const l = ch.cyber.filter(x => x.in === `meat:${cat}`); if (l.length) out.push({ id: `meat:${cat}`, cat, name: cat === 'Cyberarm' ? 'Flesh arms' : 'Flesh legs', has: null, used: l.length, free: null, pieces: l }); }
  for (const [id, name, l] of [['Borgware', 'Borgware', ch.cyber.filter(x => piece(x).cat === 'Borgware')], ['loose', 'Not plugged in', ch.cyber.filter(x => piece(x).cat === 'Chipware' && !x.in)], ...[WHOLE, PACK, 'Cyberchair'].map(k => [k, k, ch.cyber.filter(x => piece(x).cat === k)])]) if (l.length) out.push({ id, cat: id === 'loose' ? 'Chipware' : id, name, has: null, used: l.length, free: null, pieces: l });
  return out;
}
/** Where a piece can go now: ids of slots() groups, best first. A twin for a pair goes in the other limb. Empty: nowhere. */
export function placesFor(c, x) {
  const ch = fresh(c), all = slots(ch), need = num(x.slots, 1); if (x.base) return ch.cyber.filter(y => y.ref === x.id).length + ch.cyber.filter(y => y.in === `meat:${x.cat}`).length < limbs(ch, x.cat) ? [''] : [];
  if (FREE[x.cat]) return all.find(g => g.id === x.cat).free >= need ? [x.cat] : []; if (x.cat === 'Borgware') return num(x.slots) ? all.filter(g => g.base && x.needs?.includes(g.base.ref) && g.free >= x.slots).map(g => g.id) : ['Borgware']; if ([WHOLE, PACK, 'Cyberchair'].includes(x.cat)) return [x.cat]; if (x.cat === 'Chipware') return [...all.filter(g => g.socket && g.free > 0).map(g => g.id), 'loose'];
  const homes = all.filter(g => g.base && (x.needsAny ? x.needsAny.includes(g.base.ref) : g.cat === x.cat) && g.free >= need && !(x.pair && g.pieces.some(p => p.ref === x.id))).map(g => g.id);
  if (x.meat && LIMBS[x.cat]) { const used = ch.cyber.filter(y => (piece(y).base && piece(y).cat === x.cat) || y.in === `meat:${x.cat}`).length; if (used < 2) homes.push(`meat:${x.cat}`); } return homes;
}
/** Can they have it put in, and if not, why? { ok, why, places } */
export function canInstall(c, x) {
  const ch = fresh(c), no = why => ({ ok: false, why, places: [] }); if (!x) return no('It isn’t in the books.'); if (x.needsFbc && !isBorg(ch)) return no('Only a Full Body Conversion can have it.'); if (x.max && count(ch, x.id) >= x.max) return no('One is the most anybody can have.');
  if (x.speedware && ch.cyber.some(y => piece(y).speedware)) return no('Only one piece of speedware fits.'); if (x.needsBody && derived(ch).stats.BODY < x.needsBody) return no(`It takes BODY ${x.needsBody}.`);
  for (const r of new Set(x.needs || [])) { const n = x.needs.filter(y => y === r).length; if (isBorg(ch) && r === 'grafted-muscle-and-bone-lace') continue; if (count(ch, r) < n) return no(`It needs ${n > 1 ? `${n} times ` : ''}${get('cyberware', r)?.name || r}.`); }
  if (x.needsAny && !x.needsAny.some(r => count(ch, r))) return no(`It needs ${x.needsAny.map(r => get('cyberware', r)?.name || r).join(' or ')}.`); if (x.neuralSlots && !slots(ch).some(g => g.cat === 'Neuralware' && g.free >= x.neuralSlots)) return no('There’s no Option Slot left for it in the Neuralware.');
  if (x.cat === PACK) { const left = putSet(copy(ch), x).left; if (left.length) return no(`There’s no room for all of it. This won’t fit: ${[...new Set(left)].map(r => get('cyberware', r)?.name || r).join(', ')}.`); }
  const places = placesFor(ch, x); return places.length ? { ok: true, why: '', places } : no(x.base ? 'There’s no place left for another.' : 'There’s no Option Slot left for it.');
}
/** What therapy can't win back for one piece. */
const mark = x => (num(x.hl) > 0 ? (x.cat === 'Borgware' ? 4 : 2) : 0);
/**
 * Everything a set or a whole body comes with goes in: what others are built into first. Changes ch. A set skips what somebody has already, unless more of it adds up,
 * and then takes less Humanity. { ch, piece, spared (Humanity), left (what found no place) }
 */
function putSet(ch, x, choice = '') {
  const had = {}, whole = x.cat === WHOLE; if (!whole) for (const c of ch.cyber) had[c.ref] = (had[c.ref] || 0) + 1;
  const top = { id: uid(), ref: x.id, in: '', hl: 0 }, swap = r => (x.choose?.[r]?.includes(choice) ? choice : r), add = (r, at, hl) => ch.cyber.push({ id: uid(), ref: r, in: ['loose', ...Object.keys(FREE), 'Borgware'].includes(at) ? '' : at, hl, pkg: top.id }); let spared = 0; ch.cyber.push(top);
  let left = [...(x.includes || []).map(r => [r, !whole]), ...(x.includesHl || []).map(r => [r, true])].map(([r, costs]) => ({ r: swap(r), costs })).filter(({ r }) => { const y = get('cyberware', r); if (!y) return false; if (had[r] > 0 && !y.stacks) { had[r]--; spared += mark(y); return false; } return true; });
  for (let n = -1; left.length && left.length !== n;) { n = left.length; left = left.filter(({ r, costs }) => { const y = get('cyberware', r), can = canInstall(ch, y); if (!can.ok) return true; add(r, can.places.find(p => !p.startsWith('meat:')) ?? can.places[0], costs ? mark(y) : 0); return false; }); }
  if (whole) { for (const { r, costs } of left) { const y = get('cyberware', r), g = slots(ch).filter(q => q.base && (y.needsAny ? y.needsAny.includes(q.base.ref) : q.cat === y.cat)).sort((a, b) => b.free - a.free)[0]; add(r, g?.id || '', costs ? mark(y) : 0); } left = []; }      // its makers fitted it: a full slot doesn't keep it out
  return { ch, piece: top, spared, left: left.map(l => l.r) };
}
/** Dice for Humanity, also several kinds in a row: "2d6/2+15d6". */
const lossOf = (x, rnd) => String(x.hlDice).split('+').reduce((a, d1) => a + (x.hlRound === 'down' && /\/2$/.test(d1) ? Math.floor(rollDice(d1.slice(0, -2), rnd).total / 2) : rollDice(d1, rnd).total), 0);
/** Puts a piece in. making: a new character loses the printed Humanity, afterwards it's rolled. at: one of placesFor(). hl: a number rolled at the table. { ok, why, ch, hl, piece } */
export function install(c, ref, { making = false, at, hl, pick = '', rnd = Math.random } = {}) {
  const ch = copy(fresh(c)), x = get('cyberware', ref), can = canInstall(ch, x); if (!can.ok) return { ...can, ch }; const cost = Math.max(0, hl ?? (making || !x.hlDice ? num(x.hl) : lossOf(x, rnd)));
  if (x.cat === WHOLE || x.cat === PACK) { if (x.cat === WHOLE) ch.cyber = ch.cyber.filter(c1 => x.needs?.includes(c1.ref)); const s = putSet(ch, x, pick), lost = hl === undefined ? Math.max(0, cost - s.spared) : cost; s.piece.took = lost; return { ok: true, why: '', hl: lost, piece: s.piece, ch: lost ? loseHum(s.ch, lost) : s.ch }; }      // a new body: the old one stays behind with everything in it
  const place = at !== undefined && can.places.includes(at) ? at : can.places[0];
  const p = { id: uid(), ref, in: ['loose', ...Object.keys(FREE), 'Borgware'].includes(place) ? '' : place, hl: cost, ...(pick ? { pick } : {}) }; ch.cyber.push(p); return { ok: true, why: '', hl: cost, piece: p, ch: cost ? loseHum(ch, cost) : ch };
}
/** Takes a piece out, with everything built into it. The Humanity isn't given back; it only can be won back further. */
export function uninstall(c, id) { const ch = copy(fresh(c)), gone = new Set([id]); let n = 0; while (n !== gone.size) { n = gone.size; for (const x of ch.cyber) if (gone.has(x.in) || gone.has(x.pkg)) gone.add(x.id); } ch.cyber = ch.cyber.filter(x => !gone.has(x.id) || (piece(x).cat === 'Chipware' && x.id !== id && !gone.has(x.pkg))).map(x => (gone.has(x.in) ? { ...x, in: '' } : x)); return ch; }
export { uninstall as remove };
/** Plugs a chip into a socket, or takes it out (socket ''). */
export function plug(c, id, socket = '') { const ch = copy(fresh(c)), x = ch.cyber.find(y => y.id === id), g = slots(ch).find(y => y.id === socket && y.socket); if (x && piece(x).cat === 'Chipware' && (!socket || g?.free > 0)) x.in = socket; return ch; }

// ------------------------------------------------------------------ money
export const reach = (tier, most = OPEN) => TIERS.indexOf(tier) <= TIERS.indexOf(most);
/** One thing of the book as something somebody owns. Ammo is counted, a gun comes with an empty magazine unless loaded is given. */
export const own = (kind, ref, more = {}) => ({ id: uid(), list: kind, ref, n: 1, ...(kind === 'weapons' && get('weapons', ref)?.mag ? { loaded: 0 } : {}), ...more });
/** Puts something in their bag; the same ammo, or plain gear, goes on the pile that's there. */
export function give(c, kind, ref, more = {}) { const ch = copy(fresh(c)), x = own(kind, ref, more), pile = ['ammo', 'gear', 'drugs', 'fashion'].includes(kind) && ch.gear.find(g => g.list === kind && g.ref === ref && (g.for || '') === (x.for || '') && !g.worn && !g.name && !x.name); if (pile) pile.n = num(pile.n, 1) + x.n; else ch.gear.push(x); return ch; }
/** Buys n of something. price: for one (a pack of ammo counts as one). most: the dearest price category open to them. { ok, why, ch, paid } */
export function buy(c, kind, ref, { n = 1, price, most = OPEN, more = {}, ...inst } = {}) {
  const ch = fresh(c), x = get(kind, ref), no = why => ({ ok: false, why, ch, paid: 0 }); if (!x) return no('It isn’t in the books.'); const paid = num(price ?? x.cost) * n; if (x.tier && !reach(x.tier, most)) return no(`${x.tier} goods take a Fixer or a Night Market.`); if (paid > ch.eb) return no(`That’s ${paid - ch.eb}eb more than they have.`);
  let out = { ...ch, eb: ch.eb - paid }; if (kind === 'cyberware') { const r = install(out, ref, inst); if (!r.ok) return no(r.why); out = r.ch; return { ok: true, why: '', ch: note(out, `Had ${x.name} put in`, { eb: -paid }), paid, hl: r.hl, piece: r.piece }; }
  return { ok: true, why: '', ch: note(give(out, kind, ref, { ...more, n: n * (kind === 'ammo' ? num(x.per, 1) : 1) }), `Bought ${n > 1 ? `${n} × ` : ''}${x.name}`, { eb: -paid }), paid };
}
export function sell(c, id, price = 0, n = 1) { const ch = copy(fresh(c)), g = ch.gear.find(x => x.id === id); if (!g) return ch; g.n = num(g.n, 1) - n; ch.gear = ch.gear.filter(x => x !== g || g.n > 0); ch.eb += price; return note(ch, `Sold ${g.name || get(g.list, g.ref)?.name || 'something'}`, { eb: price }); }
export const pay = (c, n, why = '') => note({ ...fresh(c), eb: fresh(c).eb + n }, why || (n < 0 ? 'Paid' : 'Earned'), { eb: n });
/** A week's work, from the pack's table for the role: { roll, text, eb } or null. */
export function hustle(role, rank, rnd = Math.random) {
  const t = get('tables', `hustle-${role}`); if (!t) return null; const roll = rollDice(t.dice || '1d6', rnd).total, row = t.rows.find(r => inSpan(r[0], roll)), i = t.cols.findIndex(x => { const m = String(x).match(/(\d+)\D+(\d+)\s*$/); return m && /rank/i.test(x) && rank >= m[1] && rank <= m[2]; }); return row && i > 0 ? { roll, text: row[1], eb: Number(String(row[i]).replace(/[^\d]/g, '')) || 0 } : null;
}

// ------------------------------------------------------------------ getting better
const steps = { skill: 'typical-skill-improvement', hard: 'difficult-x2-skill-improvement', role: 'role-ability-rank-improvement' };
/** What the next level costs, from the pack's tables: null at the top, or without the book. what: { skill: key } or { role: id }. */
export function ipFor(c, what) { const ch = fresh(c), now = num(what.role ? ch.roles[what.role] : ch.skills[what.skill]), t = get('tables', steps[what.role ? 'role' : skillOf(what.skill)?.x2 ? 'hard' : 'skill']), row = t?.rows.find(r => Number(r[0]) === now + 1); return row ? { to: now + 1, cost: Number(String(row[1]).replace(/\D/g, '')) } : null; }
/** Spends Improvement Points on one level. A second role takes rank 4 in the newest one. { ok, why, ch, to, cost } */
export function spendIP(c, what) {
  const ch = copy(fresh(c)), s = ipFor(ch, what), no = why => ({ ok: false, why, ch }); if (!s) return no('That can’t go any higher.'); if (what.role && !ch.roles[what.role] && ch.role && num(ch.roles[ch.role]) < 4) return no('A new Role takes at least Rank 4 in the one they have now.'); if (s.cost > ch.ip) return no(`That takes ${s.cost - ch.ip} more Improvement Points.`);
  ch.ip -= s.cost; if (what.role) { if (!ch.roles[what.role]) ch.role = what.role; ch.roles[what.role] = s.to; } else ch.skills[what.skill] = s.to; return { ok: true, why: '', ...s, ch: note(ch, `${what.role ? get('roles', what.role)?.abilityName || what.role : skillName(ch, what.skill)} to ${s.to}`, { ip: -s.cost }) };
}
export const earnIP = (c, n, why = 'Improvement Points') => note({ ...fresh(c), ip: fresh(c).ip + n }, why, { ip: n });

// ------------------------------------------------------------------ what changed, small enough to send to its owner
const SUM = ['lost', 'dsp', 'luck', 'eb'], SET = ['stable', 'out', 'dead', 'hum', 'abil'], BAGS = ['gear', 'cyber', 'injuries'], alike = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), empty = o => !Object.keys(o).length;
/** The difference between two copies of one character, or null: { sum: { lost: 5 }, set: { out: [false, true] }, gear: { g1: { sum: { loaded: -1 }, gone: { body: 1 }, set: {} } | { add } | { del } } }. Numbers are kept as steps, so two changes at once both count. */
export function diff(a, b) {
  const step = (x, y, keys) => Object.fromEntries(keys.map(k => [k, num(y?.[k]) - num(x?.[k])]).filter(e => e[1])), swap = (x, y, keys) => Object.fromEntries(keys.filter(k => !alike(x[k], y[k])).map(k => [k, [x[k] ?? null, y[k] ?? null]])), out = { sum: step(a, b, SUM), set: swap(a, b, SET) };
  for (const bag of BAGS) { const l = {}, was = new Map(a[bag].map(x => [x.id, x])), now = new Map(b[bag].map(x => [x.id, x])); for (const [id, y] of now) { const x = was.get(id); if (!x) { l[id] = { add: y }; continue; } const one = { sum: step(x, y, ['n', 'loaded', 'lost']), gone: step(x.gone, y.gone, ['body', 'head']), set: swap(x, y, ['ammo', 'worn', 'fix']) }; if (Object.values(one).some(o => !empty(o))) l[id] = one; } for (const [id, x] of was) if (!now.has(id)) l[id] = { del: x }; if (!empty(l)) out[bag] = l; }
  return empty(out.sum) && empty(out.set) && !BAGS.some(k => out[k]) ? null : out;
}
/** Puts a difference into a character, also when something else changed meanwhile. */
export function patch(c, p) {
  const ch = copy(fresh(c)), sum = (o, s) => { for (const [k, n] of Object.entries(s || {})) o[k] = num(o[k], k === 'n' ? 1 : 0) + num(n); }, set = (o, s) => { for (const [k, v] of Object.entries(s || {})) if (v?.[1] === null) delete o[k]; else o[k] = v?.[1]; }; if (!p) return ch;
  sum(ch, Object.fromEntries(Object.entries(p.sum || {}).filter(([k]) => SUM.includes(k)))); ch.lost = Math.max(0, ch.lost); ch.luck = Math.max(0, ch.luck); set(ch, Object.fromEntries(Object.entries(p.set || {}).filter(([k]) => SET.includes(k))));
  for (const bag of BAGS) for (const [id, x] of Object.entries(p[bag] || {})) { const i = ch[bag].findIndex(y => y.id === id); if (x.add) { if (i < 0) ch[bag].push(x.add); } else if (x.del) { if (i >= 0) ch[bag].splice(i, 1); } else if (i >= 0) { const o = ch[bag][i]; sum(o, x.sum); if (x.gone && !empty(x.gone)) { o.gone = { ...(o.gone || {}) }; sum(o.gone, x.gone); for (const k in o.gone) o.gone[k] = Math.max(0, o.gone[k]); } set(o, x.set); } }
  return fresh(ch);
}
/** The same difference the other way round: Undo. */
export function flip(p) { const no = o => Object.fromEntries(Object.entries(o || {}).map(([k, n]) => [k, -n])), turn = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, [v[1], v[0]]])), out = { sum: no(p.sum), set: turn(p.set) }; for (const bag of BAGS) if (p[bag]) out[bag] = Object.fromEntries(Object.entries(p[bag]).map(([id, x]) => [id, x.add ? { del: x.add } : x.del ? { add: x.del } : { sum: no(x.sum), gone: no(x.gone), set: turn(x.set) }])); return out; }
export { signed };
