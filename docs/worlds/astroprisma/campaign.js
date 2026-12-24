// Campaign Mode: three star systems in a row (core book). Each system's type is rolled and fixes its Bases and Barriers; each Base
// gets an owner from the Settlement faction table; a faction's Strength is the Bases it holds (in this and the earlier systems) and
// widens its zones of control (zones.js); Bases are captured with a starship fight and then the troops; before leaving, the Turf War
// hands the weakest faction's Base to the strongest; the jump to the next system needs a HyperLight Drive, the whole map and Energy.
// Everything the book sets (tables, which hexes, the numbers in the rules) is read from the packs at run time: nothing from the books is here.
// Pure where it can be: functions take the voyage v and give back HTML or the fields to put() on it. Base owners live in d.claims
// ('s:n' → faction), the same place as a hand-set hex, so the map overlay and the hex panel already read them.
import { esc } from '../../js/shared/text.js';
import { AP, get, md, FACTIONS } from './data.js';
import { onTable, roll, fits } from './dice.js';
import { mapSvg, hexes } from './map.js';
import { zonesOf, turf } from './zones.js';
import { rulerOf } from './art.js';
import { fightChoices } from './fight.js';
import { hangarOp, hasHyperlight, hyperName } from './starship.js';
import { scarMarks } from './effects.js';

const key = (s, n) => `${s}:${n}`;
const fname = f => get('factions', f)?.name || f;
const rule = id => get('rules', id);
const ruleLink = (id, label) => (rule(id) ? `<a href="#/ap/rules/${id}">${esc(label || rule(id).title || 'The rule')}</a>` : '');
/** A number the rule's text gives ("**10 Energy**"), or the fallback when the rule isn't in this person's books. */
const ruleNum = (id, re, or = 0) => { const m = re.exec(rule(id)?.text || ''); return m ? Number(m[1]) : or; };
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const sysName = (v, s) => v.d.sys?.[s]?.name || `System ${ROMAN[s] || s + 1}`;
export const typeOf = (v, s) => get('systems', v.d.sys?.[s]?.type) || null;
/** The system type table for the s-th system (0: System I). */
export const typeTable = s => get('tables', `system-type-${(ROMAN[s] || '').toLowerCase()}`) || AP.tables.filter(t => t.group === 'campaign' && /^system-type/.test(t.id))[s] || null;
const factionTable = (f, kind) => get('tables', `${f}-${kind}`) || AP.tables.find(t => t.faction === f && new RegExp(`${kind}$`).test(t.id)) || null;
const MAXSTR = () => ruleNum('faction-strength', /up to (\d+)/i, get('tables', 'faction-strength')?.cols?.length || 3);
const ownerAt = (v, s, n) => { const f = v.d.claims?.[key(s, n)]; return FACTIONS.includes(f) ? f : ''; };
const seenOf = (v, s) => Object.fromEntries(Object.entries(v.d.hexes || {}).filter(([k]) => k.startsWith(`${s}:`)).map(([k, e]) => [Number(k.split(':')[1]), e]));
const handOf = (v, s) => Object.fromEntries(Object.entries(v.d.claims || {}).filter(([k]) => k.startsWith(`${s}:`)).map(([k, f]) => [Number(k.split(':')[1]), f]));

// ------------------------------------------------------------------ Strength
/** Each faction's Strength in system `upTo`: +1 for every Base it holds there and in the earlier systems, up to the rule's maximum.
 *  The Synth Arch at full Strength: Bases in System I no longer count for anyone (its Strength table, read as written). */
export function strength(v, upTo = v.d.s || 0) {
  const max = MAXSTR(), count = skipFirst => { const o = Object.fromEntries(FACTIONS.map(f => [f, 0]));
    for (let i = 0; i <= upTo; i++) { if (skipFirst && i === 0) continue; for (const n of typeOf(v, i)?.bases || []) { const f = ownerAt(v, i, n); if (f) o[f]++; } }
    for (const f of FACTIONS) o[f] = Math.min(max, o[f]); return o; };
  const raw = count(false); return raw.synth >= max && get('tables', 'faction-strength')?.rows?.some(r => r.roll === 'synth') ? count(true) : raw;
}
/** New claims, with every system's Strength worked out again (d.sys[i].str is what the map overlay reads). */
export function withStrength(v, claims) {
  const v2 = { ...v, d: { ...v.d, claims } };
  return { claims, sys: (v.d.sys || []).map((y, i) => ({ ...y, str: strength(v2, i) })) };
}
/** The zones of control in system s (zones.js), from these explored hexes (default: what the voyage shows everyone). */
export function zonesAt(v, s, seen = seenOf(v, s)) {
  const type = typeOf(v, s);
  return zonesOf({ seen, hand: handOf(v, s), str: strength(v, s), campaign: v.d.kind === 'campaign', bases: type?.bases || [], barriers: type?.barriers || [] });
}
/** Fight scaling for the number of players, from the multiplayer rule's table: { hp, extra, boss } (all 0 for one player). */
export function scaling(players) {
  const text = rule('multiplayer-combat')?.text || '', out = { hp: 0, extra: 0, boss: 0 };
  for (const line of text.split('\n')) {
    const c = line.split('|').map(x => x.trim()).filter(Boolean); if (c.length < 4 || Number.parseInt(c[0], 10) !== Number(players)) continue;
    out.hp = Number(/([+-]?\d+)\s*HP/i.exec(c[1])?.[1]) || 0; out.extra = Number(/(\d+)/.exec(c[2])?.[1]) || 0; out.boss = Number(/(\d+)/.exec(c[3])?.[1]) || 0;
  }
  return out;
}

// ------------------------------------------------------------------ system type and Base owners
/** Rolls system s's type on its table and sets it (Base owners of the old type are cleared). { sys, claims, text } or null. */
export function rollType(v, s, rng) {
  const t = typeTable(s); if (!t) return null; const r = onTable(t, [], rng);
  const sy = AP.systems.find(x => x.name === r.row?.name) || AP.systems.find(x => String(x.roll) === String(r.row?.roll)); if (!sy) return null;
  return { ...setType(v, s, sy.id), text: `${sysName(v, s)}: ${t.name}, rolled ${r.n}: ${sy.name}.`, type: sy.id, n: r.n };
}
/** Sets system s's type by hand: { sys, claims }. */
export function setType(v, s, id) {
  const old = typeOf(v, s), claims = { ...(v.d.claims || {}) }, now = get('systems', id);
  for (const n of old?.bases || []) if (!(now?.bases || []).includes(n)) delete claims[key(s, n)];
  const sys = (v.d.sys || []).map((y, i) => (i === s ? { ...y, type: now ? id : '' } : y));
  return withStrength({ ...v, d: { ...v.d, sys } }, claims);
}
/** Rolls an owner for every Base of system s on the Settlement faction table, rerolling a faction that already holds a Base in this
 *  or an earlier system until all of them have one. { claims, sys, text } or null. */
export function rollBases(v, s, rng) {
  const t = get('tables', 'settlement-faction'), type = typeOf(v, s); if (!t || !type?.bases?.length) return null;
  const held = new Set(); for (let i = 0; i < s; i++) for (const n of typeOf(v, i)?.bases || []) { const f = ownerAt(v, i, n); if (f) held.add(f); }
  const claims = { ...(v.d.claims || {}) }, said = [];
  for (const n of type.bases) {
    let f = '', tries = 0; const rolls = [];
    do { const r = onTable(t, [], rng); f = rulerOf({ steps: [{ table: t.id, at: r.at }] }); rolls.push(r.n); tries++; } while ((!f || (held.has(f) && held.size < FACTIONS.length)) && tries < 40);
    if (!f) continue; held.add(f); claims[key(s, n)] = f; said.push(`hex ${n}: ${fname(f)} (rolled ${rolls.join(', then ')})`);
  }
  return { ...withStrength(v, claims), text: `${sysName(v, s)}, the Bases: ${said.join('; ')}.` };
}
/** Is hex n of system s a Base? */
export const isBase = (v, s, n) => (typeOf(v, s)?.bases || []).includes(Number(n));
/** A Base works like a Settlement, but only for members of the faction holding it. joined: the faction ids the crew are members of.
 *  { base, owner, open, why }. */
export function baseOpen(v, s, n, joined = []) {
  if (!isBase(v, s, n)) return { base: false, owner: '', open: true, why: '' };
  const owner = ownerAt(v, s, n), list = Array.isArray(joined) ? joined : [joined];
  if (!owner) return { base: true, owner, open: false, why: 'Nobody holds this Base yet: roll its owner on the Campaign panel.' };
  return list.includes(owner) ? { base: true, owner, open: true, why: '' } : { base: true, owner, open: false, why: `Only members of the ${fname(owner)} may use this Base.` };
}

// ------------------------------------------------------------------ entering a hex
/** The crew's Favor with each faction: the lowest of the Spacefarers aboard (anyone the faction hates draws its fire). */
export function crewFavor(sheets = []) {
  const o = {}; for (const f of FACTIONS) { const l = sheets.filter(Boolean).map(c => Number(c.favor?.[f]) || 0); o[f] = l.length ? Math.min(...l) : 0; } return o;
}
/** May the ship enter hex n of system s? Barriers never; a zone of control (a Base too) of a faction the crew has negative Favor with
 *  is entered under fire: fight is that faction's Starship Fights table id to roll (factionFight). crewFavor: { faction: n } or the sheets.
 *  opts.seen: the explored hexes to read zones from (a game master's own view). { ok, why, fight, faction }. */
export function canEnter(v, s, n, crewFav = {}, opts = {}) {
  const fav = Array.isArray(crewFav) ? crewFavor(crewFav) : crewFav || {};
  if ((typeOf(v, s)?.barriers || []).includes(Number(n))) return { ok: false, why: `Hex ${n} is a Barrier: no ship can go there.`, fight: '', faction: '' };
  if (v.d.kind !== 'campaign') return { ok: true, why: '', fight: '', faction: '' };
  const f = zonesAt(v, s, opts.seen || seenOf(v, s))[Number(n)];
  if (FACTIONS.includes(f) && (Number(fav[f]) || 0) < 0) {
    const t = factionTable(f, 'starship-fights');
    return { ok: true, fight: t?.id || '', faction: f, why: `Hex ${n} is held by the ${fname(f)}, and the crew has negative Favor with them: the ship is attacked on sight.` };
  }
  return { ok: true, why: '', fight: '', faction: FACTIONS.includes(f) ? f : '' };
}
/** Rolls a faction's table ('starship-fights' or 'troops'), adding plus to the roll; a total past the last row uses the last row.
 *  { table, n, at, row, refs, text } or null. */
export function factionFight(f, kind = 'starship-fights', plus = 0, rng) {
  const t = factionTable(f, kind); if (!t) return null;
  const r = roll(t.dice || 'd6', rng), total = r.total + (Number(plus) || 0); let at = t.rows.findIndex(x => fits(x.roll, total));
  if (at < 0) at = total > 0 ? t.rows.length - 1 : 0; const row = t.rows[at];
  const refs = fightChoices(row)[0]?.refs || row?.fight || [];
  return { table: t.id, n: total, at, row, refs, text: `${t.name}: ${r.total}${plus ? ` + ${plus} = ${total}` : ''}: ${row?.name || String(row?.text || '').replace(/\[\[[a-z]:([^\]|]+)(\|[^\]]*)?\]\]/g, (m, id, l) => (l ? l.slice(1) : get('enemies', id)?.name || get('ships', id)?.name || id))}.` };
}
/** A won fight in a faction's zone: the tile becomes neutral (not a Base, which only changes hands by capture or the Turf War). */
export function zoneWon(v, s, n) {
  if (isBase(v, s, n)) return null;
  return withStrength(v, { ...(v.d.claims || {}), [key(s, n)]: 'neutral' });
}

// ------------------------------------------------------------------ capturing a Base
/** Who may capture this Base for the crew's faction (d.side), or why not. */
export function captureProblem(v, s, n) {
  const side = v.d.side, owner = ownerAt(v, s, n), st = strength(v, s);
  if (!isBase(v, s, n)) return 'That hex isn’t a Base.';
  if (!FACTIONS.includes(side)) return 'First pick the faction your crew fights for.';
  if (!owner) return 'Roll or set who holds this Base first.';
  if (owner === side) return `The ${fname(side)} already hold it.`;
  if (owner === 'medusa' && st.medusa >= 1 && st[side] < MAXSTR() && get('tables', 'faction-strength')?.rows?.some(r => r.roll === 'medusa')) return `While the ${fname('medusa')} have Strength, only a faction at full Strength can capture their Bases.`;
  return '';
}
/** The capture steps. act: 'start' (roll the defender's Starship Fights), 'won' (after the ship fight: roll the Troops, +1 for each Strength
 *  point of your faction; after the troops: the Base is yours), 'lost' (the attempt ends). Without act: where it stands.
 *  Returns { ok, why, step: 'ship'|'troops'|'done'|'', refs (the fight to start), text, fields (to put) }. */
export function captureFlow(v, s, n, act = '', rng) {
  const cap = v.d.capture && v.d.capture.s === s && v.d.capture.n === Number(n) ? v.d.capture : null, owner = ownerAt(v, s, n), side = v.d.side;
  if (!act) return cap ? { ok: true, why: '', step: cap.step, refs: cap.refs || [], text: cap.text || '', fields: {} } : { ok: !captureProblem(v, s, n), why: captureProblem(v, s, n), step: '', refs: [], text: '', fields: {} };
  if (act === 'lost') return { ok: true, why: '', step: '', refs: [], text: `The attack on the ${fname(owner)} Base on hex ${n} failed.`, fields: { capture: null } };
  if (act === 'start') {
    const why = captureProblem(v, s, n); if (why) return { ok: false, why, step: '', refs: [], text: '', fields: {} };
    const r = factionFight(owner, 'starship-fights', 0, rng); if (!r) return { ok: false, why: `There’s no Starship Fights table for the ${fname(owner)} in your books.`, step: '', refs: [], text: '', fields: {} };
    const text = `Attacking the ${fname(owner)} Base on hex ${n}: first get in past its ships. ${r.text}`;
    return { ok: true, why: '', step: 'ship', refs: r.refs, text, fields: { capture: { s, n: Number(n), vs: owner, by: side, step: 'ship', refs: r.refs, text, at: Date.now() } } };
  }
  if (act === 'won' && cap?.step === 'ship') {
    const plus = strength(v, s)[side] || 0, r = factionFight(cap.vs, 'troops', plus, rng);
    if (!r) return { ok: false, why: `There’s no Troops table for the ${fname(cap.vs)} in your books.`, step: 'ship', refs: [], text: '', fields: {} };
    const text = `Inside the Base on hex ${n}: the defenders (+${plus} for the ${fname(side)}’s Strength). ${r.text}`;
    return { ok: true, why: '', step: 'troops', refs: r.refs, text, fields: { capture: { ...cap, step: 'troops', refs: r.refs, text } } };
  }
  if (act === 'won' && cap?.step === 'troops') {
    const got = withStrength(v, { ...(v.d.claims || {}), [key(s, n)]: cap.by }), was = strength(v, s), now = got.sys[s]?.str || {};
    const text = `The Base on hex ${n} now belongs to the ${fname(cap.by)} (Strength ${was[cap.by] || 0} → ${now[cap.by] || 0}; the ${fname(cap.vs)} ${was[cap.vs] || 0} → ${now[cap.vs] || 0}).`;
    return { ok: true, why: '', step: 'done', refs: [], text, fields: { ...got, capture: null } };
  }
  return { ok: false, why: 'Start the attack first.', step: cap?.step || '', refs: [], text: '', fields: {} };
}

// ------------------------------------------------------------------ the Turf War
const hostileShip = e => e?.kind === 'hostile' && (e.steps || []).some(x => /starship/.test(x.table));
/** Before leaving system s: count each faction's Settlements and zones of control; the highest takes the Base of the lowest that has one
 *  here (house rules: a tie for the most changes nothing; a tie for the least, or several Bases, lets the winner pick: pass opts.pick).
 *  Strength effects: Medusa at full Strength (others' Settlements don't count), Corsair 1 in System I (hostile starship tiles count for it),
 *  Synth 1 in System III (Barriers count for it). opts.seen: the explored hexes (a game master's own view).
 *  { counts, winner, loser, base, choices, text, claims, sys } (claims and sys only when a Base changes hands). */
export function turfWar(v, s, opts = {}) {
  const seen = opts.seen || seenOf(v, s), type = typeOf(v, s), st = strength(v, s), max = MAXSTR(), zones = { ...zonesAt(v, s, seen) }, eff = id => get('tables', 'faction-strength')?.rows?.some(r => r.roll === id);
  if (st.medusa >= max && eff('medusa')) for (const [n, f] of Object.entries(zones)) { const e = seen[n]; if (f !== 'medusa' && e && rulerOf(e) && !isBase(v, s, n)) delete zones[n]; }
  if (s === 0 && st.corsair >= 1 && eff('corsair')) for (const [n, e] of Object.entries(seen)) if (hostileShip(e) && !isBase(v, s, n)) zones[n] = 'corsair';
  const counts = { ...Object.fromEntries(FACTIONS.map(f => [f, 0])), ...turf(zones) };
  if (s === 2 && st.synth >= 1 && eff('synth')) counts.synth += (type?.barriers || []).length;
  const top = Math.max(...FACTIONS.map(f => counts[f])), best = FACTIONS.filter(f => counts[f] === top), list = FACTIONS.map(f => `${fname(f)} ${counts[f]}`).join(', ');
  const out = { counts, winner: '', loser: '', base: 0, choices: [], text: '', claims: null, sys: null };
  if (best.length > 1 || !top) return { ...out, text: `Turf War in ${sysName(v, s)}: ${list}. ${best.length > 1 ? 'A tie for the most territory' : 'Nobody holds any territory'}: no Base changes hands.` };
  const winner = best[0], bases = (type?.bases || []).filter(n => ownerAt(v, s, n) && ownerAt(v, s, n) !== winner);
  if (!bases.length) return { ...out, winner, text: `Turf War in ${sysName(v, s)}: ${list}. The ${fname(winner)} have the most, but no other faction holds a Base here.` };
  const low = Math.min(...bases.map(n => counts[ownerAt(v, s, n)])), choices = bases.filter(n => counts[ownerAt(v, s, n)] === low);
  const pick = choices.includes(Number(opts.pick)) ? Number(opts.pick) : choices.length === 1 ? choices[0] : 0, losers = [...new Set(choices.map(n => ownerAt(v, s, n)))];
  if (!pick) return { ...out, winner, choices, loser: losers.length === 1 ? losers[0] : '', text: `Turf War in ${sysName(v, s)}: ${list}. The ${fname(winner)} win and pick which Base to take: ${choices.map(n => `hex ${n} (${fname(ownerAt(v, s, n))})`).join(' or ')}.` };
  const loser = ownerAt(v, s, pick), got = withStrength(v, { ...(v.d.claims || {}), [key(s, pick)]: winner });
  return { ...out, winner, loser, base: pick, choices, ...got, text: `Turf War in ${sysName(v, s)}: ${list}. The ${fname(winner)} take the ${fname(loser)} Base on hex ${pick}.` };
}

// ------------------------------------------------------------------ leaving the system
/** The hexes of system s that must be explored before the jump: all but Barriers and Bases (the STAR isn't a tile). */
export function mapDone(v, s) {
  const type = typeOf(v, s), need = hexes().map(h => h.n).filter(n => !(type?.barriers || []).includes(n) && !(type?.bases || []).includes(n));
  const have = need.filter(n => v.d.hexes?.[key(s, n)]); return { need: need.length, have: have.length, left: need.filter(n => !v.d.hexes?.[key(s, n)]), done: have.length === need.length };
}
/** Where the ship may arrive in system s: any tile without a Barrier, a Base or something already found. */
export const landing = (v, s) => hexes().map(h => h.n).filter(n => !(typeOf(v, s)?.barriers || []).includes(n) && !isBase(v, s, n) && !v.d.hexes?.[key(s, n)]);
/** An Energy cost for one Spacefarer: a Corrupted scar adds 1 to every one. */
const energyFor = (c, n) => n + (n && scarMarks(c || {})?.corrupted ? 1 : 0);
const jumpEnergy = () => ruleNum('hyperlight-jumps', /\*\*(\d+)\s*Energy\*\*/i, ruleNum('hyperlight-jumps', /(\d+)\s*Energy/i));
const backFuel = () => ruleNum('hyperlight-jumps', /\*\*(\d+)\s*Fuel\*\*/i, ruleNum('hyperlight-jumps', /(\d+)\s*Fuel/i));
/** The checklist before the jump from the current system: [{ ok, text }], ok when all are met. sheets: the Spacefarers aboard. */
export function jumpCheck(v, sheets = []) {
  const d = v.d, s = d.s || 0, next = s + 1, m = mapDone(v, s), en = jumpEnergy(), ship = d.ship || {}, able = sheets.filter(c => (Number(c.energy) || 0) >= energyFor(c, en) && (c.state || 'alive') === 'alive');
  const items = [
    { ok: !!typeOf(v, s), text: `${sysName(v, s)}’s type has been rolled` },
    { ok: m.done, text: `Every tile explored (${m.have} of ${m.need}${m.left.length && m.left.length <= 8 ? `; still to go: ${m.left.join(', ')}` : ''})` },
    { ok: !!d.sys?.[s]?.turf, text: 'The Turf War has been held' },
    { ok: hasHyperlight(ship), text: `${hyperName() || 'The upgraded drive'} is aboard (upgraded at a Settlement’s Hangar)` },
    { ok: able.length > 0, text: `A Spacefarer with ${en} Energy to make the jump` },
    { ok: !!typeOf(v, next), text: `${sysName(v, next)}’s type has been rolled` }];
  return { items, ok: next < (d.sys || []).length && items.every(x => x.ok), able, next, energy: en };
}

// ------------------------------------------------------------------ the panel
const opts = (list, at, none) => `${none !== undefined ? `<option value="">${esc(none)}</option>` : ''}${list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(at) ? 'selected' : ''}>${esc(l)}</option>`).join('')}`;
const factionOpts = (at, none) => opts(FACTIONS.map(f => [f, fname(f)]), at, none);
const tick = (ok, text) => `<li class="${ok ? 'ok' : 'no'}"><span aria-hidden="true">${ok ? '✓' : '○'}</span> ${esc(text)}<span class="sr-only">${ok ? ' (done)' : ' (not yet)'}</span></li>`;
/** One system's map, small and read-only, for looking back at it. */
function miniMap(v, i) {
  const type = typeOf(v, i), marks = Object.fromEntries([...(type?.bases || []).map(n => [n, 'base']), ...(type?.barriers || []).map(n => [n, 'barrier'])]);
  return `<div class="ap-minimap">${mapSvg({ seen: seenOf(v, i), ship: (v.d.s || 0) === i ? v.d.at || 0 : -1, marks, style: v.d.style })}</div>`;
}
function strengthHtml(v, s) {
  const st = strength(v, s), t = get('tables', 'faction-strength'), max = MAXSTR();
  return `<div class="ap-strength"><h3>Faction Strength <small>${esc(sysName(v, s))}, from the Bases held so far</small></h3><ul>${FACTIONS.map(f => { const row = t?.rows?.find(r => r.roll === f), on = (row?.cells || []).slice(0, st[f]);
    return `<li><b>${esc(fname(f))}</b> <span class="ap-meter" role="img" aria-label="Strength ${st[f]} of ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < st[f] ? 'on' : ''}"></i>`).join('')}</span> ${st[f]}${on.length ? `<small>${on.map(x => esc(x)).join(' ')}</small>` : ''}</li>`; }).join('')}</ul></div>`;
}
/** The Campaign panel, for everyone on the voyage (only whoever runs it gets the buttons). o: { runs, s (the system shown; default the
 *  ship's), sheets (the Spacefarers aboard, for the jump), players (for the fight scaling line), joined (the crew's faction memberships) }. */
export function campaignHtml(v, o = {}) {
  const d = v.d, runs = !!o.runs, s = o.s ?? d.s ?? 0, type = typeOf(v, s), tt = typeTable(s), dis = runs ? '' : 'disabled', sheets = o.sheets || [];
  const head = `<h2>Campaign <small>${esc(sysName(v, s))} of ${(d.sys || []).length}</small></h2><p class="hint">Join a faction and help it to full Strength across the three systems. ${ruleLink('campaign-mode', 'How Campaign Mode works')}</p>`;
  const side = `<p class="ap-add"><label>Our crew fights for <select data-cm-side ${dis}>${factionOpts(d.side, 'Not decided yet')}</select></label>${o.joined?.length && !d.side ? ` <span class="hint">Members aboard: ${o.joined.map(f => esc(fname(f))).join(', ')}</span>` : ''}</p>`;
  // 1. the system's type
  const typeBox = `<div class="ap-cmstep"><h3>1. The system’s type</h3>${type ? `<p><b>${esc(type.name)}</b> ${esc(type.text || '')}</p>` : `<p>Not rolled yet. Roll it before exploring.</p>`}
    ${runs ? `<p class="ap-add">${tt ? `<button type="button" class="btn small ${type ? '' : 'primary'}" data-cm-type="${s}">${type ? 'Roll it again' : `Roll ${esc(tt.dice || '')} on ${esc(tt.name)}`}</button>` : ''}<label>or set it <select data-cm-settype="${s}">${opts(AP.systems.map(x => [x.id, x.name]), d.sys?.[s]?.type, 'Not set')}</select></label></p>` : ''}</div>`;
  // 2. the Bases
  const cap = d.capture && d.capture.s === s ? d.capture : null;
  const baseRows = (type?.bases || []).map(n => { const f = ownerAt(v, s, n), why = captureProblem(v, s, n);
    return `<li><b>Hex ${n}</b> ${runs ? `<select data-cm-base="${n}" aria-label="Who holds the Base on hex ${n}">${factionOpts(f, 'Not rolled')}</select>` : esc(f ? fname(f) : 'not rolled')}
      ${runs && !why && !cap ? `<button type="button" class="btn small" data-cm-capture="${n}">Capture it for the ${esc(fname(d.side))}</button>` : ''}</li>`; }).join('');
  const capBox = cap ? `<div class="ap-cmcapture" role="status"><h4>Capturing the Base on hex ${cap.n}: ${cap.step === 'ship' ? 'getting in' : 'the defenders'}</h4><p>${esc(cap.text || '')}</p>
    ${runs ? `<p class="ap-rollbar">${cap.refs?.length && !d.fight?.on ? `<button type="button" class="btn small primary" data-fight='${esc(JSON.stringify(cap.refs))}' data-fhex="${cap.n}">Start the fight</button>` : ''}<button type="button" class="btn small" data-cm-capwon="${cap.n}">We won</button><button type="button" class="btn small" data-cm-caplost="${cap.n}">We lost or fled</button></p>` : ''}
    ${AP.books.some(b => b.id === 'flagship') ? `<p class="hint">With the flagships in play, getting in alerts the Base faction’s flagship: ${ruleLink('flagship-campaign')}</p>` : ''}</div>` : '';
  const basesBox = `<div class="ap-cmstep"><h3>2. The Bases</h3>${type?.bases?.length ? `<ul class="ap-bases">${baseRows}</ul>${runs ? `<p><button type="button" class="btn small ${(type.bases || []).every(n => ownerAt(v, s, n)) ? '' : 'primary'}" data-cm-bases="${s}">Roll the owners</button> <span class="hint">On the Settlement faction table; a faction that already holds a Base is rolled again until all of them have one.</span></p>` : ''}${capBox}` : '<p class="hint">Roll the type first: it places the Bases and Barriers.</p>'}
    <p class="hint">Bases work like Settlements, but only for the holding faction’s members. ${ruleLink('capturing-bases', 'Capturing a Base')}</p></div>`;
  // 3. the Turf War
  const tw = d.sys?.[s]?.turf, pre = runs && !tw ? turfWar(v, s, { seen: o.seen }) : null;
  const turfBox = `<div class="ap-cmstep"><h3>3. The Turf War</h3>${tw ? `<p>${esc(tw.text)}</p>` : `<p class="hint">Before leaving: the faction with the most Settlements and zones of control takes the Base of the one with the least. ${ruleLink('turf-war', 'The rule')}</p>`}
    ${pre ? `<p class="hint">Right now: ${esc(pre.text)}</p><p class="ap-add">${pre.choices.length > 1 && !pre.base ? `<label>Base to take <select data-cm-turfpick>${opts(pre.choices.map(n => [n, `hex ${n} (${fname(ownerAt(v, s, n))})`]))}</select></label>` : ''}<button type="button" class="btn small ${mapDone(v, s).done ? 'primary' : ''}" data-cm-turf="${s}">Hold the Turf War</button>${mapDone(v, s).done ? '' : ' <span class="hint">Usually once every tile is explored.</span>'}</p>` : ''}
    ${runs && tw ? '<p><button type="button" class="btn small" data-cm-returf>Hold it again</button></p>' : ''}</div>`;
  // 4. leaving
  const chk = jumpCheck(v, sheets), last = s >= (d.sys || []).length - 1, nt = typeTable(chk.next), land = last ? [] : landing(v, chk.next);
  const gate = (d.s || 0) !== s ? '' : `<div class="ap-cmstep ap-gate"><h3>4. Jump to the next system</h3>${last ? '<p>This is the campaign’s last system: there is nowhere further to jump.</p>' : `<ul class="ap-check">${chk.items.map(x => tick(x.ok, x.text)).join('')}</ul>
    ${runs && !typeOf(v, chk.next) && nt ? `<p><button type="button" class="btn small" data-cm-type="${chk.next}">Roll ${esc(sysName(v, chk.next))}’s type</button></p>` : ''}
    ${runs && chk.ok ? `<p class="ap-add"><label>Who jumps (${chk.energy} Energy) <select data-cm-jumper>${opts(chk.able.map(c => [c.id, `${c.name || 'A Spacefarer'} (${c.energy} Energy)`]))}</select></label><label>Arrive on hex <select data-cm-land>${opts(land.map(n => [n, `${n}`]))}</select></label>
      <button type="button" class="btn primary" data-cm-jump="${chk.next}">Jump to ${esc(sysName(v, chk.next))}</button></p>` : ''}`}
    ${ruleLink('hyperlight-jumps', 'The jump')}</div>`;
  // the other systems: always there to look back at
  const others = (d.sys || []).map((y, i) => [y, i]).filter(([, i]) => i !== s && (i < (d.s || 0) || Object.keys(v.d.hexes || {}).some(k => k.startsWith(`${i}:`))));
  const back = runs && hasHyperlight(d.ship) && (d.s || 0) === s ? others.filter(([, i]) => i !== (d.s || 0)) : [];
  const othersBox = others.length ? `<div class="ap-cmstep"><h3>The other systems</h3>${others.map(([y, i]) => { const t = typeOf(v, i), tw2 = y.turf;
    return `<details class="ap-cmsys"><summary>${esc(sysName(v, i))}${t ? `: ${esc(t.name)}` : ''} <small>${mapDone(v, i).have} tiles explored</small></summary>${miniMap(v, i)}
      <p>${(t?.bases || []).map(n => `Base on hex ${n}: ${esc(fname(ownerAt(v, i, n)) || 'nobody')}`).join(' · ')}</p>${tw2 ? `<p>${esc(tw2.text)}</p>` : ''}
      ${back.some(([, j]) => j === i) ? `<p class="ap-add"><label>Arrive on hex <select data-cm-backland="${i}">${opts(hexes().map(h => h.n).filter(n => !(t?.barriers || []).includes(n)).map(n => [n, `${n}`]))}</select></label><button type="button" class="btn small" data-cm-back="${i}">Fly back (${backFuel()} Fuel)</button></p>` : ''}</details>`; }).join('')}</div>` : '';
  const sc = o.players > 1 ? scaling(o.players) : null;
  const scale = sc && (sc.hp || sc.extra || sc.boss) ? `<p class="hint">Fights for ${o.players} players: every enemy +${sc.hp} Health${sc.extra ? `, ${sc.extra} more enemies` : ''}${sc.boss ? `, Bosses +${sc.boss} moves a turn` : ''}. ${ruleLink('multiplayer-combat', 'Scaling')}</p>` : '';
  return `<div class="ap-panel ap-campaign">${head}${side}${typeBox}${basesBox}${strengthHtml(v, s)}${turfBox}${gate}${othersBox}${scale}</div>`;
}

// ------------------------------------------------------------------ clicks and changes
const box = el => el.closest('.ap-campaign') || el.ownerDocument;
const sheetOf = (ctx, id) => (ctx.sheets || []).find(c => String(c.id) === String(id));
/** Leaving a system takes any flagship on its map off it (fan flagships, Campaign Mode); defeated ones stay recorded. */
const leftBehind = d => Object.fromEntries(Object.entries(d.flagships || {}).filter(([, x]) => x && x.down !== undefined));
const two = (btn, label) => { if (btn.dataset.cmArmed) return true; btn.dataset.cmArmed = '1'; btn.textContent = label; btn.classList.add('danger'); return false; };
/** Handles a click on a data-cm-… button. ctx: { put, logLine(v, text), runs, sheets, saveSheet(c), atSettlement (optional) }. True when handled. */
export function campaignClick(btn, v, ctx = {}) {
  const x = btn?.dataset || {}; if (!Object.keys(x).some(k => k.startsWith('cm'))) return false;
  if (!ctx.runs) return true; const d = v.d, s = d.s || 0;
  const done = (fields, text) => { btn.disabled = true; ctx.put({ ...fields, ...(text ? { log: ctx.logLine(v, text) } : {}) }); return true; };
  if (x.cmType !== undefined) { const r = rollType(v, Number(x.cmType)); if (!r) return true; const { text, type, n, ...f } = r; return done(f, text); }
  if (x.cmBases !== undefined) { const r = rollBases(v, Number(x.cmBases)); if (!r) return true; const { text, ...f } = r; return done(f, text); }
  if (x.cmCapture !== undefined) { const r = captureFlow(v, s, Number(x.cmCapture), 'start'); if (!r.ok) { ctx.toast?.(r.why, true); return true; } return done(r.fields, r.text); }
  if (x.cmCapwon !== undefined) { const r = captureFlow(v, s, Number(x.cmCapwon), 'won'); if (!r.ok) { ctx.toast?.(r.why, true); return true; } return done(r.fields, r.text); }
  if (x.cmCaplost !== undefined) { const r = captureFlow(v, s, Number(x.cmCaplost), 'lost'); return done(r.fields, r.text); }
  if (x.cmTurf !== undefined || x.cmReturf !== undefined) {
    const pick = box(btn).querySelector?.('[data-cm-turfpick]')?.value, r = turfWar(v, s, { pick, seen: ctx.seen }); if (r.choices.length > 1 && !r.base) { ctx.toast?.('Pick the Base the winner takes.', true); return true; }
    const sys = (r.sys || d.sys || []).map((y, i) => (i === s ? { ...y, turf: { text: r.text, winner: r.winner, loser: r.loser, base: r.base, counts: r.counts, c: d.cycle || 0 } } : y));
    return done({ sys, ...(r.claims ? { claims: r.claims } : {}) }, r.text);
  }
  if (x.cmJump !== undefined) {
    const chk = jumpCheck(v, ctx.sheets || []), c = sheetOf(ctx, box(btn).querySelector?.('[data-cm-jumper]')?.value) || chk.able[0], land = Number(box(btn).querySelector?.('[data-cm-land]')?.value) || landing(v, chk.next)[0];
    if (!chk.ok || !c || !land) { ctx.toast?.('Not everything on the list is ready yet.', true); return true; }
    const en = energyFor(c, chk.energy); if ((Number(c.energy) || 0) < en) { ctx.toast?.(`${c.name || 'They'} need ${en} Energy.`, true); return true; }
    if (!two(btn, `Really jump? ${c.name || 'They'} spend${c.name ? 's' : ''} ${en} Energy`)) return true;
    ctx.saveSheet?.({ ...c, energy: (Number(c.energy) || 0) - en });
    return done({ s: chk.next, at: land, capture: null, flagships: leftBehind(d), jumps: { ...(d.jumps || {}), [chk.next]: { c: d.cycle || 0, by: c.id, at: Date.now() } } }, `${c.name || 'A Spacefarer'} spent ${en} Energy and the ship jumped to ${sysName(v, chk.next)}, arriving on hex ${land}.`);
  }
  if (x.cmBack !== undefined) {
    const i = Number(x.cmBack), fuel = backFuel(), ship = { ...(d.ship || {}) }, land = Number(box(btn).querySelector?.(`[data-cm-backland="${i}"]`)?.value);
    if (!hasHyperlight(ship)) { ctx.toast?.('The ship needs its upgraded drive for that.', true); return true; }
    if ((Number(ship.fuel) || 0) < fuel) { ctx.toast?.(`That takes ${fuel} Fuel; the tank has ${ship.fuel || 0}.`, true); return true; }
    if (!two(btn, `Really fly back? ${fuel} Fuel`)) return true;
    return done({ s: i, at: land || 0, capture: null, flagships: leftBehind(d), ship: { ...ship, fuel: ship.fuel - fuel } }, `The ship travelled back to ${sysName(v, i)} for ${fuel} Fuel${land ? `, arriving on hex ${land}` : ''}.`);
  }
  if (x.cmHyper !== undefined) {
    if (ctx.atSettlement === false) { ctx.toast?.('That’s done at a Settlement’s Hangar. Fly to a Settlement first.', true); return true; }
    const c = sheetOf(ctx, box(btn).querySelector?.('[data-sypayer]')?.value || btn.closest('.ap-hangar')?.querySelector('[data-sypayer]')?.value) || (ctx.sheets || [])[0];
    const r = hangarOp(d.ship, { k: 'hyperlight' }, c || null); if (r.why) { ctx.toast?.(r.why, true); return true; }
    if (r.c && c) ctx.saveSheet?.(r.c); return done({ ship: r.ship }, r.text);
  }
  return true;
}
/** Handles a change on a data-cm-… field. True when handled. */
export function campaignChange(el, v, ctx = {}) {
  const x = el?.dataset || {}; if (!Object.keys(x).some(k => k.startsWith('cm'))) return false;
  if (!ctx.runs) return true; const s = v.d.s || 0;
  if (x.cmSide !== undefined) { ctx.put({ side: el.value || '', log: ctx.logLine(v, el.value ? `The crew fights for the ${fname(el.value)}.` : 'The crew hasn’t picked a side.') }); return true; }
  if (x.cmSettype !== undefined) { const i = Number(x.cmSettype); ctx.put(setType(v, i, el.value)); return true; }
  if (x.cmBase !== undefined) { const claims = { ...(v.d.claims || {}) }, k = key(s, Number(x.cmBase)); if (FACTIONS.includes(el.value)) claims[k] = el.value; else delete claims[k]; ctx.put(withStrength(v, claims)); return true; }
  return true;      // the pickers beside a button (who jumps, where to land, which Base) are read when the button is pressed
}
