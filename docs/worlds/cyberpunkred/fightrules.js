// A fight and a garage as sums: no page, no saving, tested without a browser.
// Every number and every name of the book comes from the packs: weapons, ranges, injuries, vehicles, and the sums of a fight itself as data in
// the pack (rules/combat-time has "fight", rules/vehicles has "garage"). Without those the pages say what's missing.
//
// A fight:  F = { round (0: still setting up), turn: id, list: [fighter], far: { 'a:b': metres }, log: [{ id, who, full: [], pub: [], op }] }
// A fighter: { id, kind: 'pc'|'foe'|'car'|'net', name, as (what players read), see: 'state'|'name'|'none', side: 'crew'|'foe', init, tb,
//   pc: the character's id; their numbers stay on their sheet     ref: a person, vehicle or ICE of the book; hp, max, sp{}, dsp, injuries[] are the fight's own
//   own quick foes: base (what everything is rolled with), attacks[], body, move   did: what this Turn used   cover, shield, fire, prone, out, dead, hold, held, human, doses, fear, inCar }
// S = { F, chars: { id: character } } goes in, play(S, op) gives a changed S back. An op is one thing somebody does, with the dice that were typed or
// rolled in it, so a player's phone can send it and the GM's page works it out; the same op with other dice is how a GM changes a result.
import { CPR, get, named, nameOf, rollDice, inSpan, signed, plural } from './data.js';
import { roleMods } from './abil.js';
import { fresh, derived, skillBase, skillFrom, skillOf, skillKeys, skillName, check, burst, rangeDv, injuryFor, hurt, hurtFoe, stabilize, punch, spendLuck, soak, own, note, WOUND, woundOf, uid } from './rules.js';

export const nums = () => get('rules', 'combat-time')?.fight || null, garage = () => get('rules', 'vehicles')?.garage || null;
const num = (x, d = 0) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : d), arr = x => (Array.isArray(x) ? x : []), keyOf = printed => skillFrom(printed)?.key || '';
/** Dice typed in come first, the rest is rolled. */
const told = (l, sides, rnd) => { const q = arr(l).filter(x => x > 0); return () => (q.length ? (q.shift() - .5) / sides : rnd()); };
export const fighter = (F, id) => F.list.find(f => f.id === id);
/** The queue: vehicles have no Turn of their own, whoever hasn't rolled isn't in it yet. */
export const queue = F => F.list.filter(f => f.kind !== 'car' && f.init !== null && f.init !== undefined).sort((a, b) => b.init - a.init || num(b.tb) - num(a.tb));

// ------------------------------------------------------------------ who can do what
const foeSkills = new WeakMap();
const skillsOf = l => { if (!foeSkills.has(l)) foeSkills.set(l, new Map(l.map(([n, b]) => [keyOf(n) || String(n).toLowerCase(), num(b)]))); return foeSkills.get(l); };
/** A Solo's points: { effect: value } from the role's parts in the pack. Their choice is on the sheet as abil.solo[part] = points. */
export function awareness(ch) { const out = {}; for (const r of CPR.roles) if (ch?.roles?.[r.id]) for (const p of arr(r.parts)) if (p.effect && p.costs) { const pts = num(ch.abil?.[r.id]?.[p.id]), i = p.costs.findLastIndex(c => c <= pts); if (i >= 0 && pts > 0) out[p.effect] = { n: p.values?.[i] ?? 0, name: p.name }; } return out; }
const PART = r => arr(r?.parts).filter(p => p.effect && p.costs);
export const awareParts = ch => CPR.roles.flatMap(r => (ch?.roles?.[r.id] && PART(r).length ? [{ role: r.id, rank: ch.roles[r.id], name: r.abilityName, parts: PART(r) }] : []))[0] || null;
const injuriesOf = f => arr(f.injuries).filter(i => !i.fix).map(i => get('injuries', i.ref)).filter(Boolean), wants = (f, k) => injuriesOf(f).reduce((a, i) => a + num(i.mods?.[k]), 0);
/** The NET Actions somebody has in a Turn, 0 without an Interface. */
export function netActions(ch, x) { const rank = ch ? num(ch.roles?.netrunner) : num(String(x?.rank || '').match(/interface\D*(\d+)/i)?.[1]), per = arr(get('rules', 'net-actions')?.perRank); return rank ? num(per[Math.min(rank, per.length) - 1]) : 0; }

/**
 * One fighter as numbers: { f, name, known, hp, max, state, sp, body, move, ds, dsp, dodge, stat(k), base(key, o), luck, net }.
 * known: false is a foe as a player sees it: no numbers. base(): { base, name, mods: [{ why, n }], maybe }. o: { item, kind: 'melee'|'ranged', attack, to }.
 */
export function unit(S, f) {
  const n = nums() || {}, blank = { base: 0, name: '', mods: [], maybe: [] }; if (!f) return null;
  const more = (key, o, ch) => {      // what a fight adds to anybody's roll
    const out = [], sk = skillOf(key); if (f.hold || f.held) out.push({ why: 'In a grapple', n: num(n.grab) }); if (o.to && arr(f.fear).includes(o.to)) out.push({ why: 'Lost a Facedown to them', n: num(n.fear) }); if (f.plus) out.push({ why: 'Set by the GM', n: num(f.plus) });
    for (const d of arr(f.doses)) { const x = n.drugs?.[d], name = nameOf(get('drugs', d)); if (!x) continue; if (x.stats?.[sk?.stat]) out.push({ why: name, n: x.stats[sk.stat] }); if (arr(x.skills).includes(sk?.id)) out.push({ why: name, n: num(x.n) }); }
    if (ch) out.push(...roleMods(ch, key, { attack: !!o.attack })); return out;
  }, calm = st => (st === 'serious' && arr(f.doses).some(d => n.drugs?.[d]?.calm)), dose = k => arr(f.doses).reduce((a, d) => a + num(n.drugs?.[d]?.stats?.[k]), 0);
  if (f.kind === 'car') return { f, name: f.name, known: f.hp !== undefined, hp: f.hp, max: f.max, state: f.hp === undefined ? f.state : carState(f), sp: { body: num(f.sp?.body), head: num(f.sp?.body) }, body: 0, move: f.move, stat: () => 0, base: () => blank, dodge: false };
  if (f.pc) {
    const ch = S.chars[f.pc]; if (!ch) return { f, name: f.name, known: false, sp: {}, stat: () => 0, base: () => blank, dodge: false }; const v = derived(ch), ref = v.stats.REF + dose('REF');
    return { f, ch, v, name: ch.handle || ch.name || f.name, known: true, hp: v.hp, max: v.max, state: v.state, sp: { body: v.armor.body.sp, head: v.armor.head.sp }, body: v.stats.BODY, move: v.move, ds: v.ds, dsp: v.dsp, dodge: ref >= num(n.dodge, 99) && (v.dodge || dose('REF') > 0 && !ch.injuries.some(i => !i.fix && get('injuries', i.ref)?.mods?.noDodge)), stat: k => v.stats[k] + dose(k), luck: v.luck, rep: ch.rep, net: netActions(ch), fists: v.punch, kicks: punch(v.stats.BODY), arm: ch.cyber.some(c => get('cyberware', c.ref)?.base && get('cyberware', c.ref)?.cat === 'Cyberarm'),
      base(key, o = {}) { const b = skillBase(ch, key, o.item || null), extra = more(key, o, ch).filter(m => !b.mods.some(y => y.why === m.why)); if (calm(v.state)) extra.push({ why: 'Feels no pain (drug)', n: -WOUND.serious.n }); return { base: b.base, name: `${b.statName} ${b.stat} and ${b.name} ${b.level}`, mods: [...b.mods, ...extra].filter(m => m.n), maybe: b.maybe }; } };
  }
  const x = get('people', f.ref) || {}, known = f.hp !== undefined, st = { ...(x.stats || {}), ...(f.stats || {}) }, list = skillsOf(arr(f.skills || x.skills)), cn = f.base ?? list.get('combat number') ?? x.combat ?? null, state = f.dead ? 'dead' : known ? woundOf(f.hp, f.max) : f.state, body = num(f.body ?? st.BODY ?? x.ds), cyber = arr(x.cyber).map(c => get('cyberware', c.id)).filter(Boolean), slow = wants(f, 'MOVE') + (state === 'mortal' ? -6 : 0), mv = num(f.move ?? st.MOVE), ref = st.REF === undefined ? null : num(st.REF) + dose('REF');
  return { f, x, name: f.name, known, hp: f.hp, max: f.max, state, sp: { body: num(f.sp?.body), head: num(f.sp?.head) }, body, move: slow ? Math.min(mv, Math.max(1, mv + slow)) : mv, ds: num(f.body ?? x.ds, body), dsp: num(f.dsp) + injuriesOf(f).reduce((a, i) => a + num(i.penalty), 0), dodge: (f.dodge ?? (ref !== null && ref >= num(n.dodge, 99))) && !injuriesOf(f).some(i => i.mods?.noDodge), stat: k => num(st[k], cn !== null ? Math.round(cn / 2) : 0) + dose(k), moves: (f.move ?? st.MOVE) !== undefined, rep: num(f.rep ?? x.rep), net: netActions(null, x) || (f.kind === 'net' ? 1 : 0), arm: cyber.some(c => c.base && c.cat === 'Cyberarm'), fists: punch(body, cyber.some(c => c.base && c.cat === 'Cyberarm')), kicks: punch(body),
    base(key, o = {}) {
      const s = skillOf(key), has = list.get(key) ?? (key.includes(':') ? undefined : [...list].find(([k]) => k.split(':')[0] === key)?.[1]), b = has ?? cn ?? num(st[s?.stat]), mods = []; if (known && WOUND[state]?.n && !calm(state)) mods.push({ why: WOUND[state].name, n: WOUND[state].n });
      for (const i of injuriesOf(f)) for (const [k, v] of Object.entries(i.mods || {})) if (k === 'actions' || k === o.kind) mods.push({ why: i.name, n: v }); if (o.quality === 'Excellent') mods.push({ why: 'Excellent quality', n: 1 });
      return { base: b, name: has !== undefined ? s?.name || key : cn !== null ? 'Combat Number' : `${s?.stat || ''}, untrained in ${s?.name || key}`, mods: [...mods, ...more(key, o)].filter(m => m.n), maybe: [] };
    } };
}
export const STATE = { fine: 'unhurt', light: 'lightly wounded', serious: 'seriously wounded', mortal: 'dying', dead: 'dead', dented: 'dented', wreck: 'nearly a wreck', destroyed: 'destroyed' };
export const carState = f => (f.hp >= f.max ? 'fine' : f.hp <= 0 ? 'destroyed' : f.hp * 2 < f.max ? 'wreck' : 'dented');
/** The martial arts somebody has: [{ key, name, moves }], with the moves every form shares. */
export function forms(S, f) {
  const n = nums() || {}, u = unit(S, f), id = n.martial, keys = u.ch ? skillKeys(u.ch).filter(k => k.split(':')[0] === id && num(u.ch.skills[k]) > 0) : arr(f.skills || u.x?.skills).map(([s]) => keyOf(s)).filter(k => k.split(':')[0] === id), shared = arr(get('rules', id)?.moves);
  return keys.map(k => { const w = k.split(':')[1] || '', r = get('rules', w); return { key: k, name: r?.title || skillName(u.ch, k), moves: [...arr(r?.moves), ...shared].map(m => ({ ...m, fx: n.moves?.[m.id] || m.fx || {} })) }; });
}
/** Everything somebody can hit with: [{ key, name, skill, dmg, rof, mag, loaded, melee, range, auto, shell, blast, fx... }]. */
export function arms(S, f) {
  const n = nums(), u = unit(S, f); if (!n || !u || f.kind === 'car') return []; const out = [];
  const add = (key, w, m = {}) => { const range = get('ranges', n.range?.[w.type]); out.push({ key, ref: w.id, name: w.name, skill: keyOf(w.skill), dmg: n.ammo?.[m.round]?.none ? '' : w.dmg || '', rof: num(w.rof, 1), mag: num(w.mag), auto: num(w.autofire), shots: w.shotsPerAttack || w.autofireBullets || n.auto?.shots, suppress: !!w.suppressive, shell: !!w.shotgunShell, blast: !!w.explosive, melee: !range && !w.explosive && w.kind !== 'ranged', range, autoOnly: !!w.autofireOnly, noAim: !!w.noAimed, noCrit: !!w.noCrit, noAblate: !!w.noAblate, none: !!w.noDamage, pierce: num(w.ignoresArmorBelow), quality: w.quality || '', hands: num(w.hands, 1), needBody: num(w.body ?? w.minBody), takes: w.ammo || '', reload: num(w.reloadActions, 1), far: num(w.maxRange), grenade: !!w.throwSkill && !!w.explosive, ap: w.armorPiercing ? num(Object.values(n.ammo || {}).find(a => a.ap)?.ap, 1) : 0, fx: n.weapons?.[w.id] || {}, text: w.data || '', ...m }); };
  const modes = (key, w, m) => (arr(w.modes).length ? w.modes.forEach((o, i) => add(i ? `${key}~${i}` : key, { ...w, modes: null, dmg: '', noDamage: false, autofire: 0, suppressive: false, shotgunShell: false, explosive: false, mag: 0, ...o, id: w.id, name: `${w.name}: ${o.name}` }, { fx: n.weapons?.[o.base] || {}, ...m })) : add(key, w, m));
  if (u.ch) {
    for (const g of u.ch.gear) {
      if (g.list === 'weapons') { const w = get('weapons', g.ref); if (!w) continue; const clip = arr(g.atts).map(a => get('attachments', typeof a === 'string' ? a : a.ref)).find(a => a?.clip)?.clip, mag = num(w.clips?.[clip], num(w.mag)); modes(g.id, { ...w, mag, ...(g.quality ? { quality: g.quality } : {}) }, { item: g, loaded: num(g.loaded), round: g.ammo || '', ...(g.name ? { name: g.name } : {}) }); }
      if (g.list === 'ammo' && g.for === 'Grenade' && num(g.n, 1) > 0) { const w = get('weapons', n.throw?.grenade), a = get('ammo', g.ref); if (w) add(g.id, { ...w, name: a?.aka?.[0] || `${nameOf(a)}, thrown`, rof: 1, mag: 0 }, { grenade: true, pile: g, round: g.ref, left: num(g.n, 1) }); }
    }
    for (const c of u.ch.cyber) { const p = get('cyberware', c.ref), w = p?.weapon && get('weapons', p.weapon); if (w) add(c.id, { ...w, ...(p.attack || {}), name: p.name }, { item: { ref: w.id, weapon: w.id }, chrome: c, loaded: num(c.loaded, num(w.mag)) }); }
  } else arr(f.attacks || u.x?.attacks).forEach((a, i) => {
    if (!a.rof && !a.dmg) return; const w = get('weapons', a.weapon) || {}, key = `a${i}`, told = String(a.note || ''), round = CPR.ammo.find(o => { const s = o.name.replace(/\s*ammunition$/i, ''); return s.length > 4 && !/^basic$/i.test(s) && told.toLowerCase().includes(s.toLowerCase()); })?.id || '', mag = num(told.match(/^(\d+)\s/)?.[1], num(w.mag));
    add(key, { kind: a.far ? 'ranged' : 'melee', ...w, name: a.name, dmg: a.dmg || (w.noDamage ? '' : w.dmg) || '', rof: a.rof, mag, skill: a.skill || w.skill || skillOf(n.brawl)?.name, type: w.type || a.type, ...(a.autofire ? { autofire: a.autofire } : {}), ...(a.quality ? { quality: a.quality } : {}) }, { loaded: Math.max(0, mag - num(f.used?.[key])), round, note: told, ...(/martial/i.test(a.name) ? { skill: n.martial, halves: true } : {}) });
  });
  for (const m of forms(S, f)) out.push({ key: `ma:${m.key.split(':')[1] || 'x'}`, name: m.name, skill: m.key, dmg: u.kicks, rof: 2, melee: true, body: true, halves: true, fx: {}, moves: m.moves });
  if (f.kind !== 'net' && (u.ch || u.known && u.body)) out.push({ key: 'brawl', name: skillOf(n.brawl)?.name || 'Bare hands', skill: n.brawl, dmg: u.fists, rof: 2, melee: true, body: true, whole: true, fx: {} });
  const car = f.inCar && fighter(S.F, f.inCar); if (car && u.known) carArms(car).forEach(a => { if (a.by === 'driver' ? car.driver === f.id : car.driver !== f.id) { const w = get('weapons', a.weapon); if (w) add(`car:${a.id}`, { ...w, mag: num(a.mag, num(w.mag)), autofireOnly: a.autoOnly || w.autofireOnly, body: 0 }, { car: car.id, slot: a.id, name: `${car.name}: ${w.name}`, loaded: Math.max(0, num(a.mag, num(w.mag)) - num(car.used?.[a.id])) }); } });
  return out;
}
/** The weapons built into a vehicle: [{ id, weapon, mag, by }]. What's on a mount is typed in or comes with the vehicle. */
export function carArms(car) { const g = garage() || {}, x = get('vehicles', car.ref); let mounts = [...arr(car.mounted), ...arr(x?.with).filter(w => get('weapons', w))]; return arr(car.ups).flatMap((u, i) => { const e = g.ups?.[u] || {}; if (e.mount) { const w = mounts.shift(); return w ? [{ id: `u${i}`, weapon: w, by: 'gunner' }] : []; } return e.weapon ? [{ id: `u${i}`, weapon: e.weapon, mag: e.mag, autoOnly: e.autoOnly, by: e.by }] : []; }); }
const carFx = (car, k) => arr(car?.ups).some(u => garage()?.ups?.[u]?.[k]);

/** What an attack hits first when nobody said: the best thing in the way. Somebody held up as a shield doesn't help in melee or against a shot at the head. '' = the body. */
export function inFront(S, f, { melee, head } = {}) { const l = f && f.kind !== 'car' ? covers(S, f) : []; return (melee || head ? l.find(c => c.kind !== 'human') : l[0])?.kind || ''; }
/** What's between somebody and a bullet, best first: [{ kind: 'shield'|'human'|'cover'|'glass', name, hp, max }]. */
export function covers(S, f) {
  const u = unit(S, f), out = [], car = f.inCar && fighter(S.F, f.inCar); if (f.human && f.hold) out.push({ kind: 'human', name: fighter(S.F, f.hold)?.name || 'Whoever they hold', hp: null });
  const sh = f.shield?.hp > 0 ? f.shield : u.v?.shield?.hp > 0 ? { name: nameOf(get('armor', u.ch.gear.find(g => g.id === u.v.shield.id)?.ref)), ...u.v.shield } : null; if (sh) out.push({ kind: 'shield', name: sh.name || 'Shield', hp: sh.hp, max: sh.max });
  if (f.cover && f.cover.hp > 0) out.push({ kind: 'cover', ...f.cover }); if (car?.glass > 0) { const hp = car.glass - num(car.panes?.[f.id]); if (hp > 0) out.push({ kind: 'glass', name: `The glass of ${car.name}`, hp, max: car.glass }); } return out;
}
export const pair = (a, b) => [a, b].sort().join(':');
export const farOf = (F, a, b) => F.far?.[pair(a, b)] ?? null;

// ------------------------------------------------------------------ before the dice: the number, and why
/**
 * What an attack needs: { arm, u, skill, base, mods, maybe, total, dv, dvWhy, contest (their Evasion decides), sure (no roll), dice, times, uses, warn: [], fits: false when it can't be done }.
 * op: { from, to: [ids], arm, how: 'single'|'aim'|'auto'|'shell'|'throw'|'move:<id>', at: 'head'|'leg'|'item'|'weak', far, dv (typed), round (ammunition), moving }
 */
export function plan(S, op) {
  const n = nums(), f = fighter(S.F, op.from), u = unit(S, f), arm = arms(S, f).find(a => a.key === op.arm), t = fighter(S.F, arr(op.to)[0]), warn = []; if (!n || !u || !arm) return null;
  const how = op.how || 'single', move = how.startsWith('move:') ? arm.moves?.find(m => m.id === how.slice(5)) : null, thrown = how === 'throw' || arm.grenade, at = move?.fx.at || op.at, aimed = how === 'aim' || (move && at === 'head'), skill = thrown ? n.throwSkill : how === 'auto' ? n.autoSkill : arm.skill, melee = arm.melee && !thrown, fx = { ...arm.fx, ...(n.ammo?.[op.round ?? arm.round] || {}) };
  const b = u.base(skill, { item: how === 'auto' ? null : arm.item, quality: arm.quality, kind: melee ? 'melee' : 'ranged', attack: true, to: t?.id }), mods = [...b.mods]; if (how === 'auto' && u.ch && arm.quality === 'Excellent') mods.push({ why: 'Excellent quality', n: 1 }); if (aimed) mods.push(move?.fx.at ? { why: move.name, n: num(move.fx.plus) } : { why: 'Aimed', n: num(n.aim?.n) });
  let dv = null, dvWhy = '', contest = false, sure = false; const far = op.far === '' || op.far === undefined || op.far === null ? null : num(op.far);
  if (melee) { if (t?.kind === 'car') { if (op.moving) { dv = num(n.weak?.dv); dvWhy = 'It’s moving'; } else { sure = true; dvWhy = 'It stands still: no roll needed'; } } else { contest = true; dvWhy = `Their ${skillOf(n.evade)?.name || 'defense'}`; } }
  else if (!skill) { sure = true; dvWhy = 'It goes off where it is: no roll'; }
  else if (how === 'shell') { dv = num(n.shell?.dv); dvWhy = 'A shell, at any target close enough'; if (far !== null && far > num(n.shell?.reach)) warn.push(`Shells reach ${n.shell.reach} m/yds.`); }
  else { const row = thrown ? get('ranges', n.throw?.range) : arm.range, most = thrown ? num(n.throw?.reach) : arm.far; if (far !== null) { dv = rangeDv(row, far, how === 'auto'); dvWhy = `${row?.name || 'Range'}${how === 'auto' ? ', Autofire' : ''} at ${far} m/yds`; if (dv === null || (most && far > most)) { dv = null; warn.push(most && far > most ? `It reaches ${most} m/yds.` : 'Too far for this weapon.'); } } else dvWhy = 'How far is it?'; }
  if (op.dv !== undefined && op.dv !== '' && op.dv !== null) { dv = num(op.dv); contest = false; sure = false; dvWhy = 'Typed in'; }
  const uses = melee || thrown ? 0 : how === 'auto' ? arm.shots : arm.mag ? 1 : 0, did = f.did || {}, whole = aimed || how === 'auto' || how === 'shell' || move || arm.rof < 2 || arm.blast; if (uses && arm.loaded < uses) warn.push(arm.loaded ? `Only ${plural(arm.loaded, 'shot')} left in it.` : 'It’s empty: reload first.');
  if (f.jam?.[arm.key]) warn.push('It’s jammed. Clearing it takes an Action.'); if (arm.needBody > u.body && !arm.car) warn.push(`It takes BODY ${arm.needBody}.`); if ((f.hold || f.held) && arm.hands > 1) warn.push('Two-handed weapons don’t work in a grapple.'); if (f.gripped && !melee) warn.push('No Ranged Attacks in this grip.');
  if (S.F.round && (did.act || (whole && did.shots))) warn.push('Their Action this Turn is used already.'); if (melee && t && far !== null && far > num(n.reach) && !move?.fx?.prone) warn.push(`Out of reach: ${n.reach} m/yds.`); for (const [k, v] of Object.entries(move?.fx?.need || {})) if (u.stat(k) < v) warn.push(`It takes ${k} ${v}.`);
  const dice = how === 'auto' ? n.auto?.dice : how === 'shell' ? n.shell?.dice : arm.dmg, all = [...mods, ...arr(op.ticks).map(i => b.maybe[i]).filter(Boolean), ...(num(op.plus) ? [{ why: 'By hand', n: num(op.plus) }] : [])];
  return { arm, f, u, t, how, move, fx, skill, melee, thrown, aimed, whole, uses, base: b.base, baseName: b.name, mods: all, maybe: b.maybe, total: b.base + all.reduce((a, m) => a + m.n, 0), dv, dvWhy, contest, sure, dice: fx.none || arm.none ? '' : dice, times: how === 'auto' ? arm.auto : 1, area: arm.blast || how === 'shell', warn, half: melee && !arm.whole };
}
/** Would somebody rather dodge than trust the distance? auto: when their average roll is better than the DV. */
export function wouldDodge(S, f, dv, dodge = {}) { const u = unit(S, f), n = nums(), say = dodge[f.id]; if (say === false) return false; const car = f.inCar && fighter(S.F, f.inCar); if (!u?.known || f.kind === 'car' || f.out || f.heldAsShield) return false; if (say) return true; if (!u.dodge || (car && !carFx(car, 'dodge') && !op_inside(car, f))) return false; const b = u.base(n.evade); return b.base + b.mods.reduce((a, m) => a + m.n, 0) + 5.5 > num(dv); }
const op_inside = () => true;      // from inside a vehicle you may still dodge what's aimed at you (the vehicle itself can't)

// ------------------------------------------------------------------ doing it
const nm = f => f?.name || 'Somebody', pubName = f => (!f ? 'Somebody' : f.pc || f.side === 'crew' ? f.name : f.see === 'none' ? 'Someone unseen' : f.as || f.name), sum = l => l.reduce((a, b) => a + b, 0);
const showRoll = (r, b) => `${r.die}${r.crit === 'up' ? ` + ${r.extra}` : r.crit === 'down' && r.extra ? ` − ${r.extra}` : ''} on the die, ${b.name || b.baseName} (${b.base})${b.mods.map(m => `, ${m.why} ${signed(m.n)}`).join('')}${r.luck ? `, LUCK +${r.luck}` : ''}: ${r.total}`;
class Table {
  constructor(S, rnd) { this.F = structuredClone(S.F); this.chars = { ...S.chars }; this.rnd = rnd; this.full = []; this.pub = []; this.out = {}; }
  get S() { return { F: this.F, chars: this.chars }; }
  /** A line in the log. pub: what the players read, null: nothing. */
  say(full, pub = null) { this.full.push(full); if (pub) this.pub.push(pub); }
  f(id) { return fighter(this.F, id); }
  u(f) { return unit(this.S, f); }
  roll(b, { dv = null, die, luck = 0, plus = 0, calm = false } = {}) { const mods = [...b.mods, ...(plus ? [{ why: 'By hand', n: num(plus) }] : [])], r = check({ base: b.base, mods, dv, luck: num(luck), rnd: told(die, 10, this.rnd) }); if (calm && r.crit === 'down') { r.total += r.extra; r.extra = 0; if (r.dv !== null) { r.ok = r.total > r.dv; r.by = r.total - r.dv; } } return { ...r, said: showRoll(r, { ...b, mods }) }; }
  dice(dice, typed) { const l = arr(typed).filter(x => x > 0); if (l.length) return { rolls: l, total: sum(l) + num(String(dice).match(/[+-]\d+$/)?.[0]), sixes: /d6/.test(dice) ? l.filter(x => x === 6).length : 0 }; const r = rollDice(dice, this.rnd); return { rolls: r.rolls, total: r.total, sixes: r.sides === 6 ? r.rolls.filter(x => x === 6).length : 0 }; }
  luck(f, n) { if (n && f.pc && this.chars[f.pc]) this.chars[f.pc] = spendLuck(this.chars[f.pc], n); }
  act(f, whole = true) { f.did ||= {}; if (whole) f.did.act = true; else { f.did.shots = num(f.did.shots) + 1; if (f.did.shots >= 2) f.did.act = true; } }
  state(f, was) { const u = this.u(f), now = u.state; return now !== was ? `, ${STATE[now] || now} now` : ''; }
  /** Hit Points straight off, past the armor. floor: they stop at 1 and pass out. */
  direct(f, n, why, { floor = false } = {}) {
    if (f.kind === 'car') return this.carHit(f, n, { direct: true, why }); const was = this.u(f), dmg = floor && was.hp > 1 && was.hp - n < 1 ? was.hp - 1 : n, out = dmg !== n; if (f.pc) this.chars[f.pc] = hurt(this.chars[f.pc], { dmg, direct: true }).ch; else f.hp -= dmg; if (out) f.out = true; if (out && f.pc) this.chars[f.pc] = { ...this.chars[f.pc], out: true };
    this.say(`${nm(f)} loses ${dmg} HP: ${why}. ${was.hp} to ${was.hp - dmg}${out ? ', out cold at 1' : ''}.`, `${pubName(f)} takes it: ${why}${f.pc || f.see === 'state' ? this.state(f, was.state) : ''}${out ? ', and passes out' : ''}.`); this.after(f);
  }
  /** A Critical Injury by name. bonus: with its extra damage. */
  injure(f, id, bonus = true) { const x = get('injuries', id), has = f.pc ? this.chars[f.pc]?.injuries : f.injuries; if (!x || arr(has).some(i => i.ref === id)) return false; const n = bonus ? num(x.bonus) : 0, one = { id: uid(), ref: id }; if (f.pc) { const ch = structuredClone(this.chars[f.pc]); ch.injuries.push(one); ch.lost += n; this.chars[f.pc] = ch; } else { f.injuries = [...arr(f.injuries), one]; f.hp -= n; } this.say(`${nm(f)}: ${x.name}${n ? `, and ${n} HP more` : ''}. ${x.effect}`, `${pubName(f)}: ${x.name}.`); this.hurtMore(f, x); return true; }
  hurtMore(f, x) { const n = nums(); if (arr(n.drops).includes(x.id)) this.say(`${nm(f)} drops what that hand was holding.`, `${pubName(f)} drops something.`); if (arr(n.noAction).includes(x.id)) f.stunned = true; }
  after(f) { const u = this.u(f); if (u.state === 'dead' && !f.dead) f.dead = true; if (f.dead && f.held) { const h = this.f(f.held); if (h?.human) { h.shield = { name: `${nm(f)}, dead`, hp: u.body, max: u.body }; this.say(`${nm(f)} is a shield of ${u.body} HP now.`); } this.free(f); } }
  free(f) { for (const x of [f, this.f(f.held), this.f(f.hold)]) if (x) { delete x.held; delete x.hold; delete x.human; delete x.gripped; delete x.choked; delete x.heldAsShield; } }
  carHit(car, dmg, { weak = false, direct = false, why = '', ap = 1 } = {}) { const w = nums().weak || {}, sp = direct ? 0 : num(car.sp?.body), through = Math.max(0, dmg - sp) * (weak ? num(w.times, 1) : 1), was = car.hp, st = carState(car); car.hp = Math.max(0, car.hp - through); if (through && sp && ap) car.sp = { ...car.sp, body: Math.max(0, sp - ap) }; this.say(`${car.name}: ${dmg} damage${sp ? `, armor stops ${Math.min(sp, dmg)}` : ''}${weak && through ? `, × ${w.times} at the weak spot` : ''}: ${was} to ${car.hp} SDP${why ? ` (${why})` : ''}.`, `${pubName(car)} is hit${car.side === 'crew' || car.see === 'state' ? `${carState(car) !== st ? `, ${STATE[carState(car)]} now` : ''}` : ''}.`); if (was > 0 && car.hp <= 0) this.say(`${car.name} is destroyed. It’s no cover any more and won’t move.`, `${pubName(car)} is destroyed.`); this.keep(car); return { through }; }
  /** A vehicle somebody has keeps its dents. */
  keep(car) { const ch = car.of && this.chars[car.of]; if (ch) this.chars[car.of] = setRide(ch, car.gear, { lost: Math.max(0, car.max - car.hp), gone: { body: Math.max(0, num(car.spMax) - num(car.sp?.body)) } }); if (ch && car.hp <= 0 && arr(ch.abil?.nomad).some(p => p.id === car.gear)) { const c = this.chars[car.of]; c.abil.wrecked = [...new Set([...arr(c.abil.wrecked), car.gear])]; } }

  /** Damage on its way to somebody: through cover first, then armor. */
  land(f, hit, { fx = {}, block = '', blast = false, arm = {} } = {}) {
    const n = nums(), c = block && covers(this.S, f).find(x => x.kind === block);
    if (c?.kind === 'human') { const h = this.f(f.hold); this.say(`${nm(f)} puts ${nm(h)} in the way.`, `${pubName(f)} puts ${pubName(h)} in the way.`); return this.land(h, { ...hit, where: 'body' }, { fx, arm }); }
    if (c) {
      const left = Math.max(0, c.hp - hit.dmg), gone = left <= 0; if (c.kind === 'cover') f.cover = gone ? null : { ...f.cover, hp: left }; else if (c.kind === 'glass') { const car = this.f(f.inCar); car.panes = { ...(car.panes || {}), [f.id]: car.glass - left }; } else if (f.shield?.hp > 0) f.shield = { ...f.shield, hp: left }; else { const ch = this.chars[f.pc], id = this.u(f).v.shield.id; this.chars[f.pc] = { ...ch, gear: ch.gear.map(g => (g.id === id ? { ...g, lost: num(g.lost) + Math.min(c.hp, hit.dmg) } : g)) }; }
      this.say(`${c.name} takes ${hit.dmg}: ${c.hp} to ${left} HP${gone ? ', and it’s gone' : ''}.${gone && !blast ? ' What was left over is lost.' : ''}`, `${c.kind === 'human' ? '' : `${pubName(f)}’s cover `}${gone ? 'is shot to pieces' : 'holds'}.`); if (!gone || !blast) return null;
    }
    if (f.kind === 'car') return this.carHit(f, hit.dmg, { weak: hit.where === 'weak', ap: fx.ap || arm.ap || 1 });
    const u = this.u(f), where = hit.where === 'head' ? 'head' : 'body', sp = num(u.sp[where]), stop = hit.half ? Math.ceil(sp / 2) : sp, pierce = arm.pierce && sp < arm.pierce, soft = fx.rubber || fx.stun, h = { dmg: hit.dmg, where, crit: hit.crit && !arm.noCrit, half: hit.half, ap: arm.noAblate ? 0 : fx.ap || arm.ap || 1, rubber: soft, less: pierce ? -stop : 0, ...(hit.attack === false ? { attack: false } : {}) };
    const aw = u.ch ? awareness(u.ch).firstDamageTaken : null; if (aw && f.took !== this.F.round && hit.dmg > (pierce ? 0 : stop)) { h.less -= num(aw.n); f.took = this.F.round; this.say(`${aw.name}: ${Math.abs(aw.n)} less.`); }
    const r = f.pc ? hurt(this.chars[f.pc], h, { rnd: this.rnd }) : hurtFoe(f, h, { rnd: this.rnd }); if (f.pc) this.chars[f.pc] = r.ch; else Object.assign(f, r.foe); const cold = fx.stun && u.hp > 1 && r.hp === 1 && r.through >= u.hp; if (cold) { f.out = true; if (f.pc) this.chars[f.pc].out = true; }
    this.say(`${nm(f)}: ${hit.dmg} damage, ${pierce ? 'straight through the armor' : `SP${sp}${hit.half ? ` counts half, ${stop}` : ''} stops ${Math.min(stop, hit.dmg)}`}${where === 'head' && r.through ? ', and what’s left counts more at the head' : ''}: ${r.through} through${r.injury ? ` and ${num(r.injury.bonus)} more for the injury` : ''}. ${u.hp} to ${r.hp} HP${r.worn ? `, armor down to SP${sp - r.worn}` : ''}${this.state(f, u.state)}${cold ? ', out cold' : ''}.`,
      `${pubName(f)} is hit${f.see === 'name' && !f.pc ? '' : !r.took ? ', and the armor holds' : f.pc || f.see === 'state' ? `${f.pc ? ` for ${r.took}` : ''}${this.state(f, u.state)}` : ''}${cold ? ', and goes down' : ''}.`);
    if (r.injury) { this.say(`Critical Injury: ${r.injury.name}. ${r.injury.effect}`, `${pubName(f)}: ${r.injury.name}.`); this.hurtMore(f, r.injury); if (fx.twice === r.injury.id) { const has = f.pc ? this.chars[f.pc].injuries : f.injuries, x = injuryFor(has, where, this.rnd); if (x) this.injure(f, x.id, false); } }
    if (fx.fire && r.through) { if (num(f.fire) < fx.fire) f.fire = fx.fire; this.say(`${nm(f)} is on fire: ${f.fire} HP at the end of each Turn, until an Action puts it out.`, `${pubName(f)} is on fire.`); } this.after(f); return r;
  }
  /** Ammunition that asks for a roll in place of damage. */
  resist(f, fx, typed) {
    const n = nums(), s = fx.skill || n.resist; if (!fx.dv) { if (fx.says) this.say(fx.says, fx.says); return; } if (f.kind === 'car') return; const b = this.u(f).base(s), r = this.roll(b, { dv: fx.dv, die: typed }); this.say(`${nm(f)} resists with ${skillOf(s)?.name || s} against DV${fx.dv}. ${r.said}. ${r.ok ? 'It does nothing.' : 'It works.'}`, `${pubName(f)} ${r.ok ? 'shrugs it off' : 'doesn’t resist it'}.`); if (r.ok) return;
    if (fx.direct) this.direct(f, this.dice(fx.direct).total, 'straight into the blood'); for (const i of arr(fx.injuries)) this.injure(f, i, false); if (fx.prone) f.prone = true; if (fx.out) { f.out = true; if (f.pc) this.chars[f.pc] = { ...this.chars[f.pc], out: true }; } if (fx.says) this.say(fx.says, fx.says);
  }
  spend(p, op) {      // bullets and grenades
    const { arm, f, uses } = p; if (arm.car) { if (uses) { const c = this.f(arm.car); c.used = { ...(c.used || {}), [arm.slot]: num(c.used?.[arm.slot]) + uses }; } return; } if (arm.pile) { const ch = this.chars[f.pc]; this.chars[f.pc] = { ...ch, gear: ch.gear.map(g => (g.id === arm.pile.id ? { ...g, n: num(g.n, 1) - 1 } : g)).filter(g => g.id !== arm.pile.id || g.n > 0) }; return; }
    if (!uses) return; if (f.pc) { const id = arm.key.split('~')[0], ch = this.chars[f.pc], less = x => (x.id === id ? { ...x, loaded: Math.max(0, arm.loaded - uses) } : x); this.chars[f.pc] = arm.chrome ? { ...ch, cyber: ch.cyber.map(less) } : { ...ch, gear: ch.gear.map(less) }; } else f.used = { ...(f.used || {}), [arm.key]: num(f.used?.[arm.key]) + uses };
  }
  /** One attack, at one target or an area. op as in plan(), with die: [d10, second], dmg: [dice], dodge: { id: false | true | [d10, second] }, block: { id: 'cover'... }, luck. */
  strike(op) {
    const n = nums(), p = plan(this.S, op); if (!p) { this.say('That weapon isn’t there any more.'); return; } const { arm, f, u, fx } = p; if (p.move?.fx.at) op = { ...op, at: p.move.fx.at }; const all = arr(op.to).map(id => this.f(id)).filter(Boolean), aw = u.ch ? awareness(u.ch) : {}, first = all[0], w = op.how === 'auto' ? ', Autofire' : op.how === 'shell' ? ', a shell' : p.thrown ? ', thrown' : p.move ? `, ${p.move.name}` : p.aimed ? `, aimed at the ${{ item: 'thing they hold', weak: 'weak spot' }[op.at] || op.at || 'body'}` : '';
    this.act(f, p.whole); this.spend(p, op); this.luck(f, op.luck); if (op.far !== undefined && op.far !== '' && first) this.F.far = { ...(this.F.far || {}), [pair(f.id, first.id)]: num(op.far) }; const title = `${nm(f)}: ${arm.name}${w}${first ? ` at ${all.map(nm).join(', ')}` : ''}.`; this.say(title, `${pubName(f)}: ${arm.name}${w}${first ? ` at ${all.map(pubName).join(', ')}` : ''}.`);
    const b = { base: p.base, name: p.baseName, mods: p.mods }, roll = dv => this.roll(b, { dv, die: op.die, luck: op.luck, calm: !!aw.ignoreFumble });
    const guard = (t, over) => { const d = op.dodge?.[t.id], e = this.u(t).base(n.evade, { to: f.id }), r = this.roll(e, { dv: over, die: arr(d) }); this.say(`${nm(t)} defends. ${r.said}.`); return r; };
    // the roll to hit
    let r = null, hits = [], over = p.dv; if (p.sure) { hits = all; this.say(p.dvWhy + '.'); }
    else if (p.area) { if (p.dv === null) { this.say('It can’t reach that far.', 'Too far.'); return; } r = roll(p.dv); this.say(`${r.said}, against DV${p.dv}: ${r.ok ? 'on the spot' : 'a miss'}.`, r.ok ? 'On the spot.' : 'It misses the spot.'); if (r.ok || (op.scatter && arm.blast)) hits = all.filter(t => { if (!wouldDodge(this.S, t, r.total, op.dodge)) return true; const g = guard(t, r.total); if (g.ok) this.say(`${nm(t)} gets out of the way.`, `${pubName(t)} gets out of the way.`); return !g.ok; }); else if (arm.blast) this.say(`It comes down somewhere within the ${n.blast?.scatter} by ${n.blast?.scatter} m/yds around it. Pick who is in there and use “It lands here”.`); }
    else {
      const t = first, dodges = t && (p.contest || wouldDodge(this.S, t, p.dv, op.dodge)); if (!dodges && p.dv === null) { this.say('It can’t reach that far.', 'Too far.'); return; }
      const defend = () => { const g = this.roll(this.u(t).base(n.evade, { to: f.id }), { die: arr(op.dodge?.[t.id]) }); this.say(`${nm(t)} ${p.contest ? 'defends' : 'dodges'}. ${g.said}.`); return g.total; }; if (dodges) over = defend(); r = roll(over); this.say(`${r.said}, against ${dodges ? `their ${over}` : `DV${over}`}: ${r.ok ? `a hit, by ${r.by}` : r.by ? 'a miss' : 'a tie, which misses'}.`, r.ok ? 'A hit.' : 'A miss.');
      if (!r.ok && fx.again && !p.aimed && p.how === 'single' && p.dv !== null && p.dv - r.total <= fx.again) { const g = wouldDodge(this.S, t, p.dv, op.dodge) ? defend() : p.dv; r = this.roll({ base: num(fx.plus), name: 'Smart round', mods: [] }, { dv: g }); this.say(`The round turns around for another try. ${r.said}: ${r.ok ? 'a hit' : 'gone'}.`, r.ok ? 'The round turns around, and hits.' : 'The round turns around and misses again.'); } if (r.ok) hits = [t];
    }
    if (r) { this.out = { total: r.total, ok: r.ok, crit: r.crit, by: r.by }; if (r.crit === 'down' && arm.quality === 'Poor' && !p.melee) { f.jam = { ...(f.jam || {}), [arm.key]: true }; this.say(`${arm.name} jams. An Action clears it.`, `${arm.name} jams.`); } } if (!hits.length) { if (p.contest && first && !r?.ok) first.dodged = [...arr(first.dodged), f.id].slice(-6); return; }
    f.did.hit = { ...(f.did.hit || {}), [first?.id || 'x']: [...arr(f.did.hit?.[first?.id]), arm.body && arm.halves ? 'ma' : arm.key === 'brawl' ? 'brawl' : 'arm'] };
    // the damage, once for everybody
    if (!p.dice) { for (const t of hits) { if (arm.fx.fire || !fx.dv) { if (fx.says) this.say(fx.says, fx.says); } else this.resist(t, fx, op.save?.[t.id]); } return; }
    const d = this.dice(p.dice, op.dmg), x = p.times > 1 ? burst(r?.by ?? 1, p.times) : 1; let dmg = d.total * x, why = `${d.rolls.join(' + ')}${x > 1 ? `, × ${x} for beating it by ${r.by}` : ''}`; if (aw.firstHitDamage && f.spot !== this.F.round) { dmg += num(aw.firstHitDamage.n); f.spot = this.F.round; why += `, ${aw.firstHitDamage.name} ${signed(aw.firstHitDamage.n)}`; } if (num(op.more)) { dmg = Math.max(0, dmg + num(op.more)); why += `, by hand ${signed(num(op.more))}`; }
    const crit = d.sixes >= 2; this.out = { ...this.out, dmg, crit6: crit }; this.say(`Damage: ${why === String(dmg) ? '' : `${why} = `}${dmg}${crit && !arm.noCrit && !fx.rubber ? '. Two sixes: a Critical Injury' : ''}.`, f.pc ? `${dmg} damage.` : null);
    for (const t of hits) {
      const hit = { dmg, crit, half: p.half, where: p.aimed && ['head', 'weak'].includes(op.at) ? op.at : 'body' }, res = this.land(t, hit, { fx, arm, block: op.block?.[t.id] ?? inFront(this.S, t, { melee: p.melee, head: p.aimed && op.at === 'head' }), blast: arm.blast }), through = res?.through > 0;
      if (p.move) { if (p.move.fx.prone) { t.prone = true; if (t.inCar) this.leave(t); this.say(`${nm(t)} is on the ground.`, `${pubName(t)} is on the ground.`); } let i = op.at === 'head' ? p.move.fx.head : p.move.fx.injury; if (i === '@body') for (let k = 0; k < 20 && (i === '@body' || i === p.move.fx.not); k++) i = injuryFor(arr(t.pc ? this.chars[t.pc].injuries : t.injuries), 'body', this.rnd)?.id; if (i && res) this.injure(t, i); }      // @body: whichever the table gives, but one
      else if (p.aimed && through && t.kind !== 'car') { if (op.at === 'leg') this.injure(t, n.aim.leg); if (op.at === 'item') this.say(`${nm(t)} drops one thing ${nm(f)} picks.`, `${pubName(t)} drops what they were holding.`); }
    }
  }
  leave(f) { const car = this.f(f.inCar); if (car) { car.aboard = arr(car.aboard).filter(x => x !== f.id); if (car.driver === f.id) { car.driver = ''; if (car.on) car.wild = true; } } delete f.inCar; }
  /** Two people against each other. A tie goes to whoever defends. */
  versus(a, ka, b, kb, op, more = 0) { const A = this.u(a).base(ka, { to: b.id, kind: 'melee' }), B = this.u(b).base(kb, { to: a.id, kind: 'melee' }), two = this.roll(B, { die: op.die2 }), one = this.roll(A, { dv: two.total, die: op.die, luck: op.luck, plus: num(op.plus) + more }); this.luck(a, op.luck); this.say(`${nm(a)}: ${one.said}. ${nm(b)}: ${two.said}.`); this.out = { total: one.total, ok: one.ok }; return one.ok; }
  begin(f) {
    f.did = {}; delete f.waits; f.dodged = arr(f.dodged); const u = this.u(f); if (f.stunned) { f.did.act = true; delete f.stunned; this.say(`${nm(f)} can’t take an Action this Turn, only move.`); } if (f.rooted) { f.did.move = 9; delete f.rooted; this.say(`${nm(f)} has no Move Action this Turn.`); } if (u.state === 'mortal' && u.ds > 0) f.save = true; else delete f.save;
  }
  end(f) {
    const n = nums(); if (f.fire && !f.dead) this.direct(f, f.fire, 'the fire'); if (f.did?.walked) { const has = f.pc ? this.chars[f.pc]?.injuries.filter(i => !i.fix) : arr(f.injuries); for (const i of has || []) { if (arr(n.walk?.hurt).includes(i.ref)) this.direct(f, num(get('injuries', i.ref)?.bonus), `walking with ${get('injuries', i.ref)?.name}`); if (arr(n.walk?.stay).includes(i.ref)) f.rooted = true; } } f.dodged = []; const car = f.inCar && this.f(f.inCar); if (car?.driver === f.id) { car.wild = false; car.boost = false; }
  }
  next() {
    const F = this.F, q = queue(F); if (!q.length) return; const at = q.findIndex(f => f.id === F.turn); if (F.round && at >= 0) this.end(this.f(F.turn)); let i = at; for (let k = 0; k < q.length; k++) { i++; if (i >= q.length) { i = 0; F.round++; } const f = this.f(q[i].id), u = this.u(f); if (f.dead || f.away || u.state === 'dead' || (f.out && u.state !== 'mortal') || (f.kind === 'net' && f.hp <= 0)) continue; F.turn = f.id; this.begin(f); this.say(`Round ${F.round}. ${nm(f)}.`, f.see === 'none' ? null : `Round ${F.round}. ${pubName(f)}.`); return; } F.turn = '';
  }
  top(f) { f.init = Math.max(f.init ?? 0, ...queue(this.F).map(x => x.init)) + 1; }
}

/** Everything somebody can do. Each gets the table and the op; op.id or op.from is who does it. */
const DO = {
  // ---- running it: the GM's
  add(t, op) { for (const f of arr(op.list)) { const x = { id: uid(), side: 'foe', see: 'state', init: null, ...structuredClone(f) }; if (t.f(x.id)) continue; const same = t.F.list.filter(y => y.plain === x.name); if (!x.pc && !x.of && (same.length || op.count)) { x.plain = x.name; for (const y of same) if (y.name === y.plain) y.name = `${y.plain} 1`; x.name = `${x.name} ${same.length + 1}`; } else x.plain = x.name; t.F.list.push(x); if (t.F.round && x.kind !== 'car') { if (op.top) t.top(x); else rollInit(t, x); } t.say(`${x.name} joins.`, x.see === 'none' ? null : `${pubName(x)} joins.`); } },
  drop(t, op) { const f = t.f(op.id); if (!f) return; if (t.F.turn === f.id) t.next(); t.free(f); t.leave(f); for (const x of t.F.list) if (x.inCar === f.id) delete x.inCar; t.F.list = t.F.list.filter(x => x.id !== f.id); t.say(`${nm(f)} is out of the fight.`); },
  init(t, op) { const f = t.f(op.id); if (!f) return; if (op.init === '' || op.init === null) f.init = null; else if (op.init !== undefined) { f.init = num(op.init); f.tb = t.rnd(); } else rollInit(t, f, op.die); },
  start(t) { for (const f of t.F.list) if (f.kind !== 'car' && (f.init === null || f.init === undefined)) rollInit(t, f); t.F.round = 0; t.F.turn = ''; const q = queue(t.F); if (!q.length) return; delete t.F.over; t.F.round = 1; t.F.turn = q[0].id; t.begin(t.f(q[0].id)); t.say('Everybody has rolled. Round 1.', 'The fight is on. Round 1.'); },
  next(t) { t.next(); }, turn(t, op) { const f = t.f(op.id); if (f) { t.F.round ||= 1; t.F.turn = f.id; t.begin(f); t.say(`${nm(f)} goes now.`); } },
  stop(t, op) { t.F.round = 0; t.F.turn = ''; for (const f of t.F.list) { f.init = null; f.did = {}; if (!op.again) { f.cover = null; delete f.pinned; } } if (op.again) return; t.F.over = true; t.say('The fight is over.', 'The fight is over.'); },
  /** Typing over anything. For a character, hp, sp and injuries go to the sheet. */
  set(t, op) {
    const f = t.f(op.id), s = { ...op.set }; if (!f) return; if (f.pc) { let ch = structuredClone(t.chars[f.pc]); const v = derived(ch); if (s.hp !== undefined) ch.lost = Math.max(0, v.max - num(s.hp)); if (s.dsp !== undefined) ch.dsp = Math.max(0, num(s.dsp) - (v.dsp - ch.dsp)); if (s.injuries) ch.injuries = s.injuries; for (const k of ['out', 'dead', 'stable']) if (s[k] !== undefined) ch[k] = !!s[k]; if (s.sp) for (const w of ['body', 'head']) if (s.sp[w] !== undefined) { const l = v.armor[w].layers[0], o = l && [...ch.gear, ...ch.cyber].find(x => x.id === l.id); if (o) o.gone = { ...(o.gone || {}), [w]: Math.max(0, l.max - num(s.sp[w])) }; } t.chars[f.pc] = ch; for (const k of ['hp', 'max', 'sp', 'dsp', 'injuries']) delete s[k]; }
    for (const [k, v] of Object.entries(s)) if (v === null) delete f[k]; else f[k] = v; if (f.kind === 'car') t.keep(f); if (op.say) t.say(op.say, op.pub || null);
  },
  far(t, op) { t.F.far = { ...(t.F.far || {}), [pair(op.a, op.b)]: num(op.far) }; },
  say(t, op) { t.say(String(op.text || '').slice(0, 400), op.pub ? String(op.text).slice(0, 400) : null); },
  // ---- a Turn
  strike(t, op) { t.strike(op); },
  move(t, op) { const f = t.f(op.id); f.did ||= {}; f.did.move = num(f.did.move) + 1; if (op.walked) f.did.walked = true; t.say(`${nm(f)} moves${op.walked ? ', far' : ''}.`, f.see === 'none' ? null : `${pubName(f)} moves.`); const h = f.hold && t.f(f.hold); if (h) t.say(`${nm(h)} is dragged along.`); },
  run(t, op) { const f = t.f(op.id); t.act(f); t.say(`${nm(f)} runs: one more Move Action.`, f.see === 'none' ? null : `${pubName(f)} runs.`); f.did.move = num(f.did.move) + 1; if (op.walked) f.did.walked = true; },
  stand(t, op) { const f = t.f(op.id), m = op.move && forms(t.S, f).flatMap(x => x.moves.map(y => ({ ...y, key: x.key }))).find(y => y.id === op.move); if (m) { const r = t.roll(t.u(f).base(m.key), { dv: m.dv, die: op.die, luck: op.luck }); t.say(`${m.name}: ${r.said} against DV${m.dv}.`); if (!r.ok) t.act(f); } else t.act(f); delete f.prone; t.say(`${nm(f)} gets up.`, `${pubName(f)} gets up.`); },
  reload(t, op) {
    const f = t.f(op.id), a = arms(t.S, f).find(x => x.key === op.arm); if (!a) return; t.act(f); const name = op.round ? nameOf(get('ammo', op.round)) : ''; t.say(`${nm(f)} reloads the ${a.name}${name ? ` with ${name}` : ''}.${a.reload > 1 ? ` It takes ${a.reload} Actions.` : ''}`, `${pubName(f)} reloads.`); if (a.car) { const c = t.f(a.car); c.used = { ...(c.used || {}), [a.slot]: 0 }; return; } if (!f.pc) { f.used = { ...(f.used || {}), [a.key]: 0 }; return; }
    const ch = structuredClone(t.chars[f.pc]), id = a.key.split('~')[0], it = [...ch.gear, ...ch.cyber].find(x => x.id === id), fits = g => g.list === 'ammo' && (g.for || '') === a.takes, pile = ref => ch.gear.find(g => fits(g) && g.ref === ref), was = it.ammo && num(it.loaded) ? pile(it.ammo) : null; if (!it) return;
    let p = op.round ? pile(op.round) : ch.gear.find(fits); if (it.ammo && num(it.loaded)) { if (was) was.n = num(was.n, 1) + num(it.loaded); else ch.gear.push({ ...own('ammo', it.ammo), for: a.takes, n: num(it.loaded) }); p = op.round ? pile(op.round) : p; } if (p) { const n = Math.min(a.mag, num(p.n, 1)); it.loaded = n; it.ammo = p.ref; p.n = num(p.n, 1) - n; if (p.n <= 0) ch.gear = ch.gear.filter(g => g !== p); if (n < a.mag) t.say(`Only ${n} left to load.`); } else { it.loaded = a.mag; if (op.round) it.ammo = op.round; if (a.takes) t.say(`There are no ${a.takes} rounds on the sheet, so nothing was taken off it.`); } t.chars[f.pc] = ch;
  },
  clear(t, op) { const f = t.f(op.id); t.act(f); if (f.jam) delete f.jam[op.arm]; t.say(`${nm(f)} clears the jam.`, `${pubName(f)} clears a jam.`); },
  grab(t, op) { const n = nums(), f = t.f(op.from), g = t.f(op.to); t.act(f); const ok = t.versus(f, n.brawl, g, n.brawl, op); if (!ok) { t.say(`${nm(g)} slips away.`, `${pubName(f)} grabs at ${pubName(g)} and misses.`); return; } if (op.want === 'item') { t.say(`${nm(f)} takes something out of ${nm(g)}’s hands.`, `${pubName(f)} takes something out of ${pubName(g)}’s hands.`); return; } t.free(f); f.hold = g.id; g.held = f.id; t.say(`${nm(f)} holds ${nm(g)}: both have ${n.grab} to every Action.`, `${pubName(f)} has ${pubName(g)} in a hold.`); },
  escape(t, op) { const n = nums(), f = t.f(op.from), who = t.f(f.held) ? f : t.f(op.to), h = t.f(who?.held); if (!h) return; t.act(f); const ok = t.versus(f, n.brawl, h, n.brawl, op, f.gripped ? num(f.gripped) : 0); t.say(ok ? `${nm(who)} is free.` : `${nm(h)} holds on.`, ok ? `${pubName(who)} is free.` : `${pubName(h)} holds on.`); if (ok) t.free(who); },
  release(t, op) { const f = t.f(op.id); t.say(`${nm(f)} lets go.`, `${pubName(f)} lets go.`); t.free(f); },
  choke(t, op) { const n = nums(), f = t.f(op.from), g = t.f(f.hold); if (!g) return; t.act(f); const c = g.choked, run = c && t.F.round - c.round === 1 ? c.n + 1 : c?.round === t.F.round ? c.n : 1; g.choked = { n: run, round: t.F.round }; t.direct(g, t.u(f).body, 'choked', { floor: true }); if (run >= n.chokeRounds && !g.out) { g.out = true; if (g.pc) t.chars[g.pc] = { ...t.chars[g.pc], out: true }; t.say(`${run} Rounds in a row: ${nm(g)} passes out.`, `${pubName(g)} passes out.`); } },
  slam(t, op) { const f = t.f(op.from), g = t.f(op.to || f.hold); if (!g) return; t.act(f); t.say(`${nm(f)} throws ${nm(g)}.`, `${pubName(f)} throws ${pubName(g)} to the ground.`); t.direct(g, t.u(f).body, 'thrown'); g.prone = true; t.free(g); },
  human(t, op) { const f = t.f(op.id), g = t.f(f.hold); if (!g) return; t.act(f); f.human = true; g.heldAsShield = true; t.say(`${nm(f)} holds ${nm(g)} up as a shield.`, `${pubName(f)} holds ${pubName(g)} up as a shield.`); },
  /** A martial arts move that beats a DV in place of an attack. */
  trick(t, op) {
    const f = t.f(op.from), g = t.f(op.to), m = forms(t.S, f).flatMap(x => x.moves.map(y => ({ ...y, key: x.key }))).find(y => y.id === op.move); if (!m) return; const fx = m.fx, open = !m.dv, r = t.roll(t.u(f).base(m.key, { attack: true, kind: 'melee', to: g?.id }), { dv: m.dv, die: op.die, luck: op.luck, plus: op.plus }); t.luck(f, op.luck); if (fx.act) t.act(f); t.out = { total: r.total, ...(open ? {} : { ok: r.ok }) }; if (open) return t.say(`${nm(f)}: ${m.name}. ${r.said}. The other side’s roll decides.`, `${pubName(f)}: ${m.name}.`); t.say(`${nm(f)}: ${m.name}. ${r.said}, against DV${m.dv}: ${r.ok ? 'it works' : 'no'}.`, `${pubName(f)}: ${m.name}. ${r.ok ? 'It works.' : 'It doesn’t work.'}`); if (!r.ok || !g) return; if (fx.hurt) t.injure(g, fx.hurt, false);
    if (fx.drop) t.say(`${nm(g)} loses one thing they hold: ${nm(f)} has it now, or it’s on the floor.`, `${pubName(g)} is disarmed.`); if (fx.grip) { g.gripped = fx.grip; t.say(`${nm(g)}: ${fx.grip} more to get loose, and no Ranged Attacks.`); } if (fx.ablate) { if (g.pc) { const ch = structuredClone(t.chars[g.pc]), v = derived(ch); for (const w of ['body', 'head']) for (const l of v.armor[w].layers) { const o = [...ch.gear, ...ch.cyber].find(x => x.id === l.id); o.gone = { ...(o.gone || {}), [w]: Math.min(l.max, num(o.gone?.[w]) + fx.ablate) }; } t.chars[g.pc] = ch; } else g.sp = Object.fromEntries(['body', 'head'].map(w => [w, Math.max(0, num(g.sp?.[w]) - fx.ablate)])); t.say(`All of ${nm(g)}’s armor is worn down by ${fx.ablate}.`, `${pubName(g)}’s armor cracks.`); } if (fx.throw) { t.direct(g, t.u(f).body, 'thrown'); g.prone = true; } if (fx.free) { t.free(f); if (fx.injury) t.injure(g, fx.injury); }
  },
  suppress(t, op) {
    const n = nums(), f = t.f(op.from), a = arms(t.S, f).find(x => x.key === op.arm), b = t.u(f).base(n.autoSkill, { attack: true, kind: 'ranged' }); if (!a) return; t.act(f); t.spend({ arm: a, f, uses: n.suppress.shots }, op); t.luck(f, op.luck); const r = t.roll(b, { die: op.die, luck: op.luck, plus: op.plus }); t.out = { total: r.total }; t.say(`${nm(f)}: Suppressive Fire. ${r.said}.`, `${pubName(f)} lays down Suppressive Fire.`);
    for (const id of arr(op.to)) { const g = t.f(id); if (!g || g.kind === 'car') continue; const s = t.roll(t.u(g).base(n.calm), { dv: r.total, die: arr(op.save?.[id]) }); if (!s.ok) g.pinned = true; t.say(`${nm(g)}: ${s.said}. ${s.ok ? 'Stays.' : 'Has to use the next Move Action to get into cover, and Run if that isn’t enough.'}`, `${pubName(g)} ${s.ok ? 'stands their ground' : 'has to run for cover'}.`); }
  },
  cover(t, op) { const f = t.f(op.id), c = op.cover; f.cover = c && num(c.hp) > 0 ? { name: String(c.name || 'Cover').slice(0, 60), hp: num(c.hp), max: num(c.max, num(c.hp)) } : null; delete f.pinned; t.say(f.cover ? `${nm(f)} is behind: ${f.cover.name}, ${f.cover.hp} HP.` : `${nm(f)} leaves cover.`, f.see === 'none' ? null : f.cover ? `${pubName(f)} takes cover.` : `${pubName(f)} leaves cover.`); },
  shield(t, op) { const f = t.f(op.id); t.act(f); if (f.shield) { delete f.shield; t.say(`${nm(f)} drops the shield.`, `${pubName(f)} drops the shield.`); return; } if (f.pc) { const ch = structuredClone(t.chars[f.pc]), g = ch.gear.find(x => x.list === 'armor' && get('armor', x.ref)?.shieldHp); if (g) { g.worn = !g.worn; t.chars[f.pc] = ch; t.say(`${nm(f)} ${g.worn ? 'raises' : 'drops'} a shield.`, `${nm(f)} ${g.worn ? 'raises' : 'drops'} a shield.`); } } else { const s = get('armor', op.ref) || CPR.armor.find(a => a.shieldHp); if (s) f.shield = { name: s.name, hp: s.shieldHp, max: s.shieldHp }; t.say(`${nm(f)} raises a shield.`, `${pubName(f)} raises a shield.`); } },
  putout(t, op) { const f = t.f(op.id); t.act(f); delete f.fire; t.say(`${nm(f)} puts out the flames.`, `${pubName(f)} puts out the flames.`); },
  stabilize(t, op) {
    const n = nums(), f = t.f(op.from), g = t.f(op.to), u = t.u(g), dv = WOUND[u.state]?.dv; if (!dv) return; t.act(f); const best = arr(n.aid).map(k => ({ k, b: t.u(f).base(k) })).sort((a, b) => b.b.base - a.b.base)[0], r = t.roll(best.b, { dv, die: op.die, luck: op.luck, plus: op.plus }); t.luck(f, op.luck); t.out = { total: r.total, ok: r.ok }; t.say(`${nm(f)} works on ${nm(g)}, DV${dv} for ${WOUND[u.state].name}. ${r.said}: ${r.ok ? 'stabilized' : 'it doesn’t hold'}.`, `${pubName(f)} ${r.ok ? 'stabilizes' : 'can’t stop the bleeding of'} ${pubName(g)}.`); if (!r.ok) return;
    if (g.pc) t.chars[g.pc] = stabilize(t.chars[g.pc]); else { g.stable = true; g.dsp = 0; if (u.state === 'mortal') g.hp = 1; } if (u.state === 'mortal') { g.out = true; delete g.save; t.say(`${nm(g)} is back at 1 HP, and out cold for a minute (${n.down} Rounds).`); }
  },
  save(t, op) { const f = t.f(op.id), u = t.u(f), die = arr(op.die)[0] || 1 + Math.floor(t.rnd() * 10), ok = die !== 10 && die + u.dsp < u.ds; delete f.save; if (f.pc) { const ch = structuredClone(t.chars[f.pc]); ch.dsp++; if (!ok) ch.dead = true; t.chars[f.pc] = ch; } else f.dsp = num(f.dsp) + 1; t.out = { total: die + u.dsp, ok }; t.say(`${nm(f)}: Death Save. ${die}${u.dsp ? ` + ${u.dsp}` : ''}, it has to stay under ${u.ds}${die === 10 ? ' and a 10 always fails' : ''}: ${ok ? 'still alive' : 'dead'}.`, `${pubName(f)} ${ok ? 'hangs on' : 'dies'}.`); if (!ok) { f.dead = true; t.after(f); } },
  face(t, op) { const f = t.f(op.from), g = t.f(op.to), side = (x, die, more) => { const u = t.u(x); return t.roll({ base: u.stat('COOL'), name: 'COOL', mods: num(u.rep) ? [{ why: 'Reputation', n: num(u.rep) }] : [] }, { die, ...more }); }, a = side(f, op.die, { luck: op.luck, plus: op.plus }), b = side(g, op.die2); t.luck(f, op.luck); const win = a.total === b.total ? null : a.total > b.total ? f : g, lose = win && (win === f ? g : f); t.out = { total: a.total, ok: win ? win === f : null }; t.say(`Facedown. ${nm(f)}: ${a.said}. ${nm(g)}: ${b.said}. ${win ? `${nm(lose)} backs down, or has ${nums().fear} against ${nm(win)} from now on.` : 'Nobody blinks.'}`, `Facedown between ${pubName(f)} and ${pubName(g)}: ${win ? `${pubName(win)} wins` : 'nobody blinks'}.`); if (win) lose.lostTo = win.id; },
  fear(t, op) { const f = t.f(op.id); f.fear = op.off ? arr(f.fear).filter(x => x !== op.of) : [...new Set([...arr(f.fear), op.of])]; delete f.lostTo; const o = t.f(op.of); t.say(op.off ? `${nm(f)} isn’t afraid of ${nm(o)} any more.` : `${nm(f)} stays, and has ${nums().fear} against ${nm(o)}.`, op.off ? null : `${pubName(f)} stays, shaken.`); },
  back(t, op) { const f = t.f(op.id); delete f.lostTo; f.away = true; t.say(`${nm(f)} backs down.`, `${pubName(f)} backs down.`); },
  dose(t, op) { const f = t.f(op.id), x = get('drugs', op.ref); if (!x) return; t.act(f); f.doses = [...new Set([...arr(f.doses), x.id])]; if (f.pc) { const ch = structuredClone(t.chars[f.pc]), g = ch.gear.find(y => y.list === 'drugs' && y.ref === x.id); if (g) { g.n = num(g.n, 1) - 1; if (g.n <= 0) ch.gear = ch.gear.filter(y => y !== g); t.chars[f.pc] = ch; } } t.say(`${nm(f)} takes ${x.name}${x.hours ? `: it works for ${plural(x.hours, 'hour')}` : ''}. When it wears off: a roll against DV${x.dv}.`, `${pubName(f)} takes something.`); },
  sober(t, op) { const f = t.f(op.id); f.doses = arr(f.doses).filter(d => d !== op.ref); t.say(`${nameOf(get('drugs', op.ref))} wears off.`); },
  aware(t, op) { const f = t.f(op.id); if (t.F.round) t.act(f); if (f.pc) t.chars[f.pc] = { ...t.chars[f.pc], abil: { ...(t.chars[f.pc].abil || {}), [awareParts(t.chars[f.pc])?.role || 'solo']: op.pts || {} } }; t.say(`${nm(f)} divides their points anew.`, `${pubName(f)} takes a breath and looks again.`); },
  net(t, op) { const f = t.f(op.id); t.act(f); t.say(`${nm(f)} uses NET Actions.`, `${pubName(f)} is in the NET.`); },
  wait(t, op) { const f = t.f(op.id); t.act(f); f.waits = String(op.text || '').slice(0, 160); t.say(`${nm(f)} waits: ${f.waits}`, f.pc ? `${nm(f)} waits: ${f.waits}` : null); },
  now(t, op) { const f = t.f(op.id); t.say(`${nm(f)} does it now: ${f.waits}`, f.pc ? `${nm(f)} does it now.` : null); delete f.waits; f.did = { ...(f.did || {}), act: false, shots: 0 }; },
  other(t, op) { const f = t.f(op.id); if (op.act !== false) t.act(f); t.say(`${nm(f)}: ${String(op.text || 'something else').slice(0, 200)}`, f.see === 'none' ? null : `${pubName(f)}: ${f.pc ? String(op.text || 'something else').slice(0, 200) : 'something else'}`); },
  // ---- vehicles
  enter(t, op) { const f = t.f(op.id), c = t.f(op.car); if (!c) return; if (t.F.round) t.act(f); t.leave(f); f.inCar = c.id; c.aboard = [...arr(c.aboard), f.id]; if (op.drive || !c.driver) c.driver = f.id; t.say(`${nm(f)} gets into ${c.name}${c.driver === f.id ? ', at the controls' : ''}.`, `${pubName(f)} gets into ${pubName(c)}.`); },
  exit(t, op) { const f = t.f(op.id), c = t.f(f.inCar); t.leave(f); t.say(`${nm(f)} gets out${c?.on ? ', and it’s moving' : ''}.`, `${pubName(f)} gets out.`); },
  engine(t, op) { const f = t.f(op.id), c = t.f(f.inCar); if (!c) return; t.act(f); if (c.on) { c.on = false; t.say(`${nm(f)} stops ${c.name}.`, `${pubName(c)} stops.`); return; } c.on = true; t.top(f); t.say(`${nm(f)} starts ${c.name}: MOVE ${c.move} from now on, and first in the queue.`, `${pubName(c)} starts.`); },
  drive(t, op) { const f = t.f(op.id), c = t.f(f.inCar), key = driveKey(c), m = op.move, dv = num(m ? m.dv : nums().drive.dv), r = t.roll(t.u(f).base(key), { dv, die: op.die, luck: op.luck, plus: op.plus }); t.act(f); t.luck(f, op.luck); if (m) f.did.move = num(f.did.move) + 1; if (!r.ok) c.wild = true; t.out = { total: r.total, ok: r.ok }; t.say(`${nm(f)}: ${m?.name || 'keeps it on the road'}, DV${dv}. ${r.said}: ${r.ok ? 'done' : 'control is gone, and the GM says where it goes this Turn'}.`, `${pubName(f)}: ${m?.name || 'driving'}. ${r.ok ? 'Done.' : 'They lose control.'}`); },
  nos(t, op) { const f = t.f(op.id), c = t.f(f.inCar); t.act(f); c.tanks = num(c.tanks) + 1; c.boost = true; f.did.move = Math.max(0, num(f.did.move) - 1); t.say(`${nm(f)} opens a tank of nitrous: one more Move Action.`, `${pubName(c)} leaps ahead.`); },
  ram(t, op) {
    const n = nums(), f = t.f(op.from), c = t.f(op.car || f?.inCar); if (!c) return; if (f) { f.did ||= {}; f.did.move = num(f.did.move) + 1; } const plow = carFx(c, 'plow'), more = plow && c.boost ? arr(c.ups).map(u => garage()?.ups?.[u]?.nosDice).find(Boolean) : '', d = t.dice(n.ram.dice, op.dmg), x = more ? t.dice(more).total : 0, dmg = d.total + x, whip = g => t.injure(g, n.ram.injury), hit = arr(op.to).map(id => t.f(id)).filter(Boolean); t.say(`${c.name} rams ${hit.map(nm).join(', ') || op.thing?.name || 'something'}. ${d.rolls.join(' + ')}${x ? ` + ${x} for the nitrous` : ''} = ${dmg}.`, `${pubName(c)} rams ${hit.map(pubName).join(', ') || 'something'}.`); let stop = false, crash = false;
    for (const g of hit) { if (g.kind !== 'car') { const e = t.roll(t.u(g).base(n.evade), { dv: n.ram.dv, die: arr(op.dodge?.[g.id]) }); t.say(`${nm(g)} jumps aside against DV${n.ram.dv}. ${e.said}: ${e.ok ? 'clear, or on top of it if they like' : 'too late'}.`, `${pubName(g)} ${e.ok ? 'jumps clear' : 'is run over'}.`); if (e.ok) continue; t.land(g, { dmg, attack: false }); whip(g); } else { t.carHit(g, dmg); if (g.hp > 0) stop = true; for (const id of arr(g.aboard)) if (t.f(id)) whip(t.f(id)); } crash = true; }
    if (op.thing) { const left = num(op.thing.hp) - dmg; if (left > 0) stop = true; crash = true; t.say(`${op.thing.name || 'It'}: ${op.thing.hp} HP, ${left > 0 ? `${left} left` : 'smashed'}.`, `${op.thing.name || 'It'} ${left > 0 ? 'holds' : 'is smashed'}.`); for (const g of t.F.list) if (left <= 0 && g.cover && g.cover.name === op.thing.name) g.cover = null; } if (!crash) return;
    if (plow) t.say(`${c.name} takes nothing, and nobody in it is shaken: that’s what the plow is for.`); else { t.carHit(c, dmg); for (const id of arr(c.aboard)) if (t.f(id)) whip(t.f(id)); } if (stop) { c.on = false; t.say(`${c.name} has to stop there.`, `${pubName(c)} comes to a stop.`); }
  },
  spikes(t, op) { const f = t.f(op.id), c = t.f(f.inCar), i = arr(c?.ups).findIndex(u => garage()?.ups?.[u]?.spikes), s = garage()?.ups?.[c?.ups?.[i]]?.spikes; if (!s) return; t.act(f); c.used = { ...(c.used || {}), [`s${i}`]: num(c.used?.[`s${i}`]) + 1 }; t.say(`${nm(f)} drops a spike strip.`, `${pubName(c)} drops a spike strip.`); for (const id of arr(op.to)) { const g = t.f(id), dr = t.f(g?.driver); if (!g) continue; const r = dr ? t.roll(t.u(dr).base(driveKey(g)), { dv: s.dv }) : { ok: false, said: 'Nobody at the controls' }; t.say(`${g.name}, DV${s.dv}: ${r.said}. ${r.ok ? 'Around it.' : 'Right over it.'}`, `${pubName(g)} ${r.ok ? 'swerves around it' : 'goes right over it'}.`); if (!r.ok) t.carHit(g, t.dice(s.dice).total, { weak: true }); } },
};
export const driveKey = car => { const g = garage() || {}, x = get('vehicles', car?.ref); return x?.skill ? keyOf(x.skill) : g.drive?.[carFlies(car)] || g.drive?.[x?.kind || car?.air || 'land'] || ''; };
const carFlies = car => (car?.flying ? arr(car.ups).map(u => garage()?.ups?.[u]?.flies).find(Boolean) : '');
/** Rolls for the queue: REF + 1d10. Whoever has no REF in the book (drones, ICE, a rescue team) goes on top. */
function rollInit(t, f, die) { const u = t.u(f); f.tb = t.rnd(); if (f.pc) { const a = awareness(u.ch).initiative, r = arr(die)[0] || 1 + Math.floor(t.rnd() * 10); f.init = u.v.init + arr(f.doses).reduce((s, d) => s + num(nums()?.drugs?.[d]?.stats?.REF), 0) + num(a?.n) + num(f.quick) + r; return; } const st = u.x?.stats?.REF ?? f.stats?.REF ?? (f.base !== undefined ? Math.round(num(f.base) / 2) : null); if (st === null) { t.top(f); return; } f.init = num(st) + arr(u.x?.cyber).reduce((s, c) => s + num(get('cyberware', c.id)?.initiative), 0) + (arr(die)[0] || 1 + Math.floor(t.rnd() * 10)); }

/** What a player may do with their own fighter. Everything else is the GM's. */
export const MINE = new Set(['strike', 'move', 'run', 'stand', 'reload', 'clear', 'grab', 'escape', 'release', 'choke', 'slam', 'human', 'trick', 'suppress', 'cover', 'shield', 'putout', 'stabilize', 'save', 'face', 'dose', 'aware', 'net', 'wait', 'now', 'other', 'enter', 'exit', 'engine', 'drive', 'nos', 'ram', 'spikes', 'init', 'next']);
/** Does the GM's page take this op from this person? owner(id): whose character it is. */
export const mayDo = (F, op, by, owner) => { const id = op.from || op.id, f = op.k === 'next' ? fighter(F, F.turn) : fighter(F, id); return MINE.has(op.k) && !!f?.pc && owner(f.pc) === by; };
/** Does one thing. Gives { F, chars, out: { total, ok, dmg }, entry } and leaves what it got alone. */
export function play(S, op, rnd = Math.random) {
  const t = new Table(S, rnd), f = DO[op.k], who = op.from || op.id; if (!f || !nums() || (MINE.has(op.k) && op.k !== 'next' && !t.f(who))) return { ...S, out: { no: true }, entry: null }; f(t, op); const entry = t.full.length ? { id: op.log || uid(), who: who || '', full: t.full, pub: t.pub, ...(op.k === 'strike' ? { op } : {}) } : null;
  if (entry) t.F.log = [...arr(t.F.log), entry].slice(-40); return { F: t.F, chars: t.chars, out: t.out, entry };
}
/** Fills in the dice of an attack on the device of whoever rolls, so what they saw is what counts. */
export function withDice(S, op, rnd = Math.random) { const p = op.k === 'strike' ? plan(S, op) : null, die = arr(op.die).filter(Boolean), one = () => 1 + Math.floor(rnd() * 10); if (!die[0]) die[0] = one(); if ((die[0] === 10 || die[0] === 1) && !die[1]) die[1] = one(); return { ...op, die, ...(p?.dice && !arr(op.dmg).length ? { dmg: rollDice(p.dice, rnd).rolls } : {}) }; }

// ------------------------------------------------------------------ what the players get
const tagsOf = f => [f.fire && 'on fire', f.prone && 'on the ground', f.out && 'out cold', f.held && 'held', f.hold && 'holding someone', f.cover && 'in cover', f.shield && 'behind a shield', f.pinned && 'pinned down', f.away && 'gone'].filter(Boolean);
/**
 * The fight as it goes to the players' devices. Hidden foes aren't in it at all, of the others only a name, or a name and how they look: never a number,
 * and never which entry of the book it is. When somebody hidden has the Turn, it looks as if the one before is still busy.
 */
export function project(F, chars = {}) {
  const S = { F, chars }, seen = f => f.pc || f.side === 'crew' || f.see !== 'none', ids = new Set(F.list.filter(seen).map(f => f.id)), inOut = id => (ids.has(id) ? id : ''), q = queue(F), at = q.findIndex(f => f.id === F.turn);
  let turn = ''; if (F.round && q.length) for (let k = 0; k < q.length && !turn; k++) { const f = q[(at - k + q.length) % q.length]; if (seen(f)) turn = f.id; }
  const spot = new Map(q.filter(seen).map((f, i) => [f.id, i])), list = F.list.filter(seen).map(f => {
    if (f.pc || f.side === 'crew') { const { jot, ...o } = structuredClone(f); for (const k of ['held', 'hold', 'inCar', 'lostTo']) if (o[k] && !ids.has(o[k])) o[k] = 'x'; if (o.fear) o.fear = o.fear.filter(x => ids.has(x)); if (o.aboard) o.aboard = o.aboard.filter(x => ids.has(x)); if (o.driver && !ids.has(o.driver)) o.driver = 'x'; if (o.dodged) o.dodged = o.dodged.filter(x => ids.has(x)); if (o.did?.hit) o.did.hit = Object.fromEntries(Object.entries(o.did.hit).filter(([k]) => ids.has(k))); if (o.init !== null && o.init !== undefined) o.place = spot.get(f.id); return o; }
    const o = { id: f.id, kind: f.kind, side: 'foe', see: f.see, name: f.as || f.name, ...(spot.has(f.id) ? { place: spot.get(f.id) } : {}) }; if (f.inCar && ids.has(f.inCar)) o.inCar = f.inCar; if (f.kind === 'car') { o.aboard = arr(f.aboard).map(inOut).filter(Boolean); o.on = !!f.on; }
    if (f.see === 'state') { o.state = unit(S, f).state; o.tags = tagsOf(f); if (f.held && ids.has(f.held)) o.held = f.held; if (f.hold && ids.has(f.hold)) o.hold = f.hold; } else if (f.dead) o.state = 'dead'; return o; });
  const hid = F.list.filter(f => !seen(f)).flatMap(f => [f.name, f.as]).filter(Boolean);      // what was written about them while they could be seen goes too
  return { round: F.round, over: !!F.over, turn, list, far: Object.fromEntries(Object.entries(F.far || {}).filter(([k]) => k.split(':').every(x => ids.has(x)))), log: arr(F.log).map(l => ({ id: l.id, who: inOut(l.who), pub: arr(l.pub).filter(p => !hid.some(h => p.includes(h))) })).filter(l => l.pub.length).slice(-30) };
}
export const tags = f => f.tags || tagsOf(f);
/** The queue as a player has it: places in place of numbers. */
export const publicQueue = F => F.list.filter(f => f.place !== undefined).sort((a, b) => a.place - b.place);

// ------------------------------------------------------------------ people, vehicles and so on, ready to add
/** A person of the book, or a thing that fights: ready for op add. */
export function foeOf(id) { const x = get('people', id); if (!x) return null; const sp = x.sp || {}; return { kind: 'foe', ref: id, name: x.name, hp: num(x.hp, 1), max: num(x.hp, 1), sp: { body: num(sp.body ?? sp), head: num(sp.head ?? 0) }, dsp: 0, injuries: [] }; }
export const pcOf = ch => ({ id: `p${ch.id}`.slice(0, 24), kind: 'pc', pc: ch.id, name: ch.handle || ch.name || 'No name yet', side: 'crew', see: 'state' });
export const iceOf = (list, id) => { const x = get(list, id); return x ? { kind: 'net', ref: id, list, name: x.name, hp: num(x.rez, 1), max: num(x.rez, 1), sp: {}, injuries: [], attacks: x.atk ? [{ name: x.name, rof: 1, dmg: '' }] : [], base: num(x.atk ?? x.combat) } : null; };
/** Whoever has something to fight with, for the search. */
export const fightable = () => CPR.people.filter(p => arr(p.attacks).length || p.hp);

// ------------------------------------------------------------------ the garage
const upId = u => get('upgrades', u)?.id || named('upgrades', u)?.id || '', classOf = x => garage()?.classes?.[x?.base || x?.id] || '';
/** A vehicle with what was fitted to it: { x, sdp, sp, seats, move, glass, ups: [ids, the built-in ones first], built, lost, hp, gone }. it: something on a sheet { ref, ups: [{ id, ref }], lost, gone }, or nothing. */
export function vehicle(ref, it = {}) {
  const x = get('vehicles', ref), g = garage() || {}; if (!x) return null; const built = arr(x.upgrades).map(upId).filter(Boolean), added = arr(it.ups).map(u => u.ref), ups = [...built, ...added], e = k => ups.map(u => g.ups?.[u]?.[k]).filter(Boolean), panes = ups.filter(u => g.ups?.[u]?.glass).length, glass = e('glass')[0], rooms = num(it.rooms, num(x.minRooms));
  const suit = x.kind === 'acpa', sdp = num(x.sdp ?? x.hp) + added.reduce((a, u) => a + num(get('upgrades', u)?.sdp), 0), extra = added.reduce((a, u) => a + num(get('upgrades', u)?.seats), 0), sp = Math.max(num(x.sp), ...e('sp'), 0), gone = num(it.gone?.body);
  return { x, suit, sdp, sp, seats: typeof x.seats === 'number' ? x.seats + extra : rooms && /^\d+/.test(x.seats) ? parseInt(x.seats, 10) * rooms + extra : x.seats, rooms, move: num(x.move), glass: panes ? num(glass?.[Math.min(panes, glass.length) - 1]) : 0, ups, built, added: arr(it.ups), lost: num(it.lost), hp: Math.max(0, sdp - num(it.lost)), armor: Math.max(0, sp - gone), family: !!it.family, cls: classOf(x) };
}
/** Ready to drive into a fight. from: { of: character id, gear: item id } or { item } keeps its dents afterwards. */
export function carOf(ref, it = {}, from = {}) { const v = vehicle(ref, it); return v ? { kind: 'car', ref, name: it.name || v.x.name, hp: v.hp, max: v.sdp, sp: { body: v.armor }, spMax: v.sp, move: v.move, glass: v.glass, ups: v.ups, mounted: arr(it.mounted), aboard: [], driver: '', on: false, init: null, ...from } : null; }
/** May this upgrade go on? { ok, why }. */
export function fits(ref, it, up) {
  const v = vehicle(ref, it), g = garage(), e = g?.ups?.[up], x = v?.x, no = why => ({ ok: false, why }); if (!v || !e || !get('upgrades', up)) return no('The book says nothing about it.'); const name = u => nameOf(get('upgrades', u)) || u, c = v.cls, n = v.ups.filter(u => u === up).length; if (x.noUpgrades || v.suit) return no('Nothing can be fitted to this one.'); if (arr(x.not).map(upId).includes(up)) return no('It can’t be fitted to this model.');
  if ((e.kinds && !e.kinds.includes(x.kind)) || arr(e.not).includes(c) || (e.only && !e.only.includes(c))) return no(`It goes on: ${get('upgrades', up).for || 'other vehicles'}.`); for (const r of [...arr(get('upgrades', up).needs), e.needsFor?.[x.base || x.id]].filter(Boolean)) if (!v.ups.includes(r)) return no(`${name(r)} has to go on first.`);
  if (n) { const many = e.many === true ? !arr(e.manyNot).includes(c) : typeof e.many === 'number' ? n < e.many : arr(e.many).includes(c) || (!!e.manyWith?.[c] && v.ups.includes(e.manyWith[c])); if (!many) return no(n > 1 ? `It has ${n} already, the most there can be.` : 'It has this already.'); } return { ok: true, why: '' };
}
/**
 * Every vehicle somebody has, in one shape: { id, ref, name, family, pick, ups: [{ id, ref, via }], lost, gone, out, wrecked, x }. Bought ones are gear. A family's are the
 * picks of a Nomad (ch.abil.nomad, as abil.js has them: { id, v } a vehicle, { id, u, on } an upgrade); what else was fitted to a pick, and its dents, are kept on it.
 */
export function rides(c) {
  const ch = fresh(c), picks = arr(ch.abil?.nomad), out = ch.abil?.out, gone = arr(ch.abil?.wrecked);
  return [...picks.filter(p => p.v && get('vehicles', p.v)).map(p => ({ id: p.id, ref: p.v, name: p.name || '', family: true, pick: true, ups: [...picks.filter(u => u.u && u.on === p.id).map(u => ({ id: u.id, ref: u.u, via: 'pick' })), ...arr(p.ups)], lost: num(p.lost), gone: p.gone, mounted: p.mounted, rooms: p.rooms, out: out === p.id, wrecked: gone.includes(p.id) })), ...ch.gear.filter(g => g.list === 'vehicles' && get('vehicles', g.ref)).map(g => ({ ...g, ups: arr(g.ups) }))].map(r => ({ ...r, x: get('vehicles', r.ref) }));
}
/** Changes a vehicle somebody has: set holds lost, gone, name, ups (the ones that aren't picks), mounted, rooms. null takes a field off. */
export function setRide(c, id, set) { const ch = structuredClone(fresh(c)), it = arr(ch.abil?.nomad).find(p => p.id === id && p.v) || ch.gear.find(g => g.id === id && g.list === 'vehicles'); if (it) for (const [k, v] of Object.entries(set)) if (v === null) delete it[k]; else it[k] = v; return ch; }
/** A Nomad's family motorpool: { rank, name, picks, used, left, leader, cars (theirs), open: [vehicles their rank gives] }, or null for anybody else. Every rank is one pick: a vehicle, or an upgrade on one of theirs. */
export function motorpool(c) { const ch = fresh(c), g = garage(), rank = num(ch.roles[g?.role]); if (!rank) return null; const cars = rides(ch).filter(x => x.family), used = arr(ch.abil?.nomad).length; return { rank, name: get('roles', g.role)?.abilityName || '', picks: rank, used, left: Math.max(0, rank - used), leader: rank >= num(g.leader?.rank, 99), cars, open: CPR.vehicles.filter(x => { const r = rankOf(x); return r && r <= rank; }) }; }
export const rankOf = x => x?.rank ?? x?.access ?? null;
/** Takes a family vehicle with one pick. */
export function takeFamily(c, ref) { const ch = structuredClone(fresh(c)), m = motorpool(ch), x = get('vehicles', ref), no = why => ({ ok: false, why, ch }); if (!m || !x) return no('Only a Nomad has a family motorpool.'); if (!m.left) return no('Every pick is used. The next rank brings another.'); if (!m.open.includes(x)) return no(rankOf(x) ? `It takes rank ${rankOf(x)}.` : 'No family lends this one out.'); const id = uid(), a = ch.abil ||= {}; a.nomad = [...arr(a.nomad), { id, v: ref }]; if (!m.cars.some(y => y.out)) a.out = id; return { ok: true, why: '', id, ch: note(ch, `The family lends them: ${x.name}`) }; }
/** Fits an upgrade. how: 'pick' (a Nomad's rank, on a family vehicle), 'pay' (its price, or what a leader of a family pays), 'free' (the GM says so). */
export function fitUp(c, id, up, how = 'pay', price) {
  let ch = structuredClone(fresh(c)); const it = rides(ch).find(x => x.id === id), u = get('upgrades', up), m = motorpool(ch), no = why => ({ ok: false, why, ch }); if (!it || !u) return no('It isn’t there any more.'); const f = fits(it.ref, it, up); if (!f.ok) return no(f.why); if (how === 'pick') { if (!it.pick) return no('Picks are for the vehicles the family lends.'); if (!m?.left) return no('Every pick is used. The next rank brings another.'); if (num(u.rank) > m.rank) return no(`It takes rank ${u.rank}.`); }
  const cost = how === 'pay' ? num(price, upPrice(ch, it, up)) : 0, name = it.name || it.x.name; if (cost > ch.eb) return no(`That’s ${cost - ch.eb}eb more than they have.`); if (how === 'pick') ch.abil.nomad.push({ id: uid(), u: up, on: id }); else ch = setRide(ch, id, { ups: [...it.ups.filter(x => x.via !== 'pick'), { id: uid(), ref: up, via: how }] }); ch.eb -= cost; return { ok: true, why: '', paid: cost, ch: note(ch, `Had ${u.name} fitted to ${name}`, cost ? { eb: -cost } : {}) };
}
export const upPrice = (c, it, up) => { const m = motorpool(c), g = garage(); return m?.leader && it?.family ? num(g.leader?.upgrade) : num(get('upgrades', up)?.cost); };
/** Off again, with whatever can't stay without it. A pick comes back. */
export function unfit(c, id, upg) { let ch = structuredClone(fresh(c)); for (let off = [upg]; off.length;) { const it = rides(ch).find(x => x.id === id); if (!it) return ch; if (ch.abil?.nomad) ch.abil.nomad = ch.abil.nomad.filter(p => !(p.u && off.includes(p.id))); ch = setRide(ch, id, { ups: it.ups.filter(u => u.via !== 'pick' && !off.includes(u.id)) }); const left = rides(ch).find(x => x.id === id); off = left.ups.filter(u => !fits(left.ref, { ...left, ups: left.ups.filter(y => y !== u) }, u.ref).ok).map(u => u.id).slice(0, 1); } return ch; }
/** A vehicle goes: sold, given back to the family (its picks come back) or gone. */
export function dropRide(c, id) { const ch = structuredClone(fresh(c)); if (ch.abil?.nomad) ch.abil.nomad = ch.abil.nomad.filter(p => p.id !== id && p.on !== id); if (ch.abil?.out === id) delete ch.abil.out; if (ch.abil?.wrecked) ch.abil.wrecked = ch.abil.wrecked.filter(x => x !== id); ch.gear = ch.gear.filter(g => !(g.id === id && g.list === 'vehicles')); return ch; }
/** One family vehicle is out at a time; whoever leads the family has them all at once. */
export function bringOut(c, id) { const ch = structuredClone(fresh(c)); ch.abil ||= {}; ch.abil.out = ch.abil.out === id ? '' : id; return ch; }
/** Everything mended. */
export function mendRide(c, id) { const ch = setRide(c, id, { lost: null, gone: null }); if (ch.abil?.wrecked) ch.abil.wrecked = ch.abil.wrecked.filter(x => x !== id); return ch; }
/** What mending takes: { row, dv, time, skill }, or null when nothing is wrong. Under half its SDP counts as major damage. */
export function repair(ref, it) { const v = vehicle(ref, it), g = garage(), rows = arr(get('tables', v?.suit ? 'acpa-repair-time' : g?.repair)?.rows); if (!v || (!v.lost && v.armor >= v.sp) || rows.length < 3) return null; const r = rows[v.hp <= 0 ? 2 : v.hp * 2 < v.sdp ? 1 : 0]; const [dv, time] = r.slice(-2); return { name: r[0], dv: num(String(dv).replace(/\D/g, '')), time, skill: v.suit ? 'weaponstech' : g.tech?.[v.x.kind] || '', broken: v.hp <= 0 }; }
/** What a wrecked family vehicle costs: the family repairs it. */
export const familyRepair = () => garage()?.destroyed || {};
export { WOUND, woundOf, inSpan, soak };
