// The expansions in a voyage: every expansion is always on (the owner's call), and what each one makes happen, as steps you can play rather than tables
// to read. Exo-Anomaly's roll at the end of a cycle (its conditions, one roll a cycle, kept and logged, its result as buttons); the Atlantis that
// appears once the map is done, and the walk through its sectors; the Minimas-V signal and the laboratories' rooms (along their corridors and
// vents); the Cybersphere (network, Memory Clock, Energy, NetLink, the scar when the clock fills); the fan flagships on the map (alerted,
// roaming, fought, defeated); Wanted contracts and Renown; the story books as steps (tales.js).
// Everyone aboard can press the buttons: whoever runs the voyage changes it at once; a crewmate's page runs the same code (exRun), pays from
// their own sheet and sends it to the ship as an act, which the runner's page replays with the same dice (applyAct). A sheet the page can't
// change gets a gift, collected on its owner's page. A game master's voyage keeps the game master's own steps (the Anomaly Roll, the flagships'
// moves, skipping a story step) to the game master.
// Everything the books set is read from the packs at run time (tables, rules, the numbers in rule texts): nothing from the books is here.
// Saved on the voyage: d.anomaly, d.walk { place: { at, seen, took, vent } }, d.cyber, d.flagships { faction: { s, n, c } | { down: s } },
// d.atlantis, d.genesis, d.stories { book: {...} }, d.wanted, d.renown, d.exdone { row key: { t, ok } }. All objects keyed by id, so two devices' changes merge.
import { esc } from '../../js/shared/text.js';
import { newId } from '../../js/shared/saved.js';
import { AP, get, md, FACTIONS, STATS } from './data.js';
import { onTable, roll, challenge } from './dice.js';
import { hexes, near, ringOf, toward } from './map.js';
import { rulerOf } from './art.js';
import { fightChoices, newFight } from './fight.js';
import { fieldEffect, effectText, isEmpty, scarMarks, empty, rowOffers, both } from './effects.js';
import { statOf } from './crew.js';
import { typeOf, mapDone, isBase, warpHtml } from './campaign.js';
import * as K from './exkit.js';
import * as T from './tales.js';
import * as BN from './banner.js';

const { key, fname, bookTitle, rule, ruleText, ruleNum, ruleLink, unlink, opts } = K;
const whoSel = (list, name = 'who') => K.whoSel(list, name);
const rollBtn = ids => (ids || []).map(id => get('tables', id)).filter(Boolean).map(t => `<button type="button" class="btn small" data-again="${t.id}">Roll: ${esc(t.name)}</button>`).join('');
const fightBtn = (refs, k, label = 'Start the fight', off = false) => (refs?.length ? `<button type="button" class="btn small primary" data-ex-fight='${esc(JSON.stringify({ refs, key: k }))}' ${off ? 'disabled' : ''}>${esc(label)}</button>` : '');
const exBtn = (o, label, cls = 'small', extra = '') => `<button type="button" class="btn ${cls}" data-ex-op='${esc(JSON.stringify(o))}' ${extra}>${esc(label)}</button>`;
const seenOf = (v, s, hx = v.d.hexes) => Object.fromEntries(Object.entries(hx || {}).filter(([k]) => k.startsWith(`${s}:`)).map(([k, e]) => [Number(k.split(':')[1]), e]));

// ------------------------------------------------------------------ which books are on
export const expansionBooks = K.expansionBooks;
/** The books in play: every expansion, always (the owner's call: the game plays better with all of it). Older voyages' d.books is ignored. */
export function expansions() { return expansionBooks().map(b => b.id); }
/** Is a pack entry's book on for this voyage (core and unknown books always are)? For filtering tables, rows, gear: bookOn(v, x.src). */
export const bookOn = (v, src) => !src || src === 'core' || !expansionBooks().some(b => b.id === src) || expansions(v).includes(src);
const on = (v, id) => expansions(v).includes(id);
/** The switches, for whoever runs the voyage (others see the list). */
export function expansionToggles() { return ''; }
/** Fields for a new voyage: every expansion on. */
export function onStart() { const all = expansionBooks().map(b => b.id); return { books: all, booksKnown: all }; }

// ------------------------------------------------------------------ moving: what an expansion makes happen
const settlementsOf = (seen, f) => Object.entries(seen).filter(([, e]) => e && !e.hidden && (rulerOf(e) || e.kind === 'settlement') && (!f || rulerOf(e) === f));
const isSettle = e => !!e && !e.hidden && (e.kind === 'settlement' || !!rulerOf(e));
/** The hexes next to the Star a flagship of faction f may take: no Barrier, no other flagship, no Settlement or Base of another faction. */
export function flagSpots(v, f) {
  const d = v.d, s = d.s || 0, bar = typeOf(v, s)?.barriers || [], taken = Object.entries(d.flagships || {}).filter(([g, x]) => g !== f && x && !x.down && (x.s || 0) === s).map(([, x]) => x.n);
  return near(0).filter(n => !bar.includes(n) && !taken.includes(n) && !(isBase(v, s, n) && d.kind === 'campaign') && !(isSettle(d.hexes?.[key(s, n)]) && rulerOf(d.hexes[key(s, n)]) !== f));
}
/** The closest hex to n that matches test (breadth first; n itself first). */
function closest(n, test) {
  const seen = new Set([n]); let ring = [n];
  while (ring.length) { const hit = ring.filter(test).sort((a, b) => a - b)[0]; if (hit) return hit; const next = []; for (const h of ring) for (const m of near(h)) if (!seen.has(m)) { seen.add(m); next.push(m); } ring = next; }
  return 0;
}
/** One step of a flagship toward hex `to`, by the shortest path, never into the STAR, a Barrier, another faction's Settlement or Base, or another
 *  flagship's hex (it waits outside one). */
export function roamStep(v, s, f, from, to, hx = v.d.hexes) {
  const type = typeOf(v, s), seen = seenOf(v, s, hx), others = Object.entries(v.d.flagships || {}).filter(([g, x]) => g !== f && x?.s === s && x.n && x.down === undefined).map(([, x]) => x.n);
  const blocked = n => (type?.barriers || []).includes(n) || others.includes(n) || (seen[n] && rulerOf(seen[n]) && rulerOf(seen[n]) !== f) || (isBase(v, s, n) && v.d.claims?.[key(s, n)] && v.d.claims[key(s, n)] !== f);
  if (from === to) return from; const prev = { [from]: 0 }, q = [from];
  while (q.length) { const h = q.shift(); for (const m of near(h)) { if (m in prev || (blocked(m) && m !== to)) continue; prev[m] = h; q.push(m); } }
  if (!(to in prev)) return from; let step = to; while (prev[step] !== from) step = prev[step];
  return step === to && blocked(to) ? from : step;
}
/** The fan flagship of a faction (a ship of compartments). */
export const flagshipOf = f => get('ships', `flagship-${f}`) || null;
/** The flagships on the map of system s, for the map's marks: { hex: faction }. (voyage.js draws them with the Bases and Barriers.) */
export function mapMarks(v, s = v.d.s || 0) {
  const out = {}; for (const [f, x] of Object.entries(v.d.flagships || {})) if (x && x.down === undefined && x.s === s && x.n) out[x.n] = f; return out;
}
/** Skills that give Hyperdrive for each Settlement found (the Navigator's): [{ name, n }], read from the roles. */
const compassSkills = () => AP.roles.flatMap(r => (r.skills || []).map(s => ({ name: s.name, n: Number(/\+(\d+) Hyperdrive every time you discover a Settlement/i.exec(s.text || '')?.[1]) || 0 }))).filter(s => s.n);
/** After the ship moved to hex n of system s (v: the voyage before the move; hx: the hexes after the Exploration Roll; o.entry: what is really
 *  there, for a game master's voyage; o.sheets: the Spacefarers aboard). { fields, text, fight: { refs, n } | null, unexplore: 's:n' | '' }.
 *  fields may carry gifts (the Navigator's Hyperdrive for a Settlement found: everyone's page collects their own). */
export function onMove(v, s, n, hx = v.d.hexes, o = {}) {
  const d = v.d, fields = {}, said = [], k = key(s, n), entry = o.entry || hx?.[k], cyc = (d.cycle || 0) + 1, rng = o.rng; let fight = null, unexplore = '';
  // Atlantis Millennium: once every tile is explored (once a game, the first system to be finished)
  if (on(v, 'atlantis-millennium') && get('tables', 'atlantis-sectors') && !d.atlantis && mapDone({ ...v, d: { ...d, hexes: hx } }, s).done) {
    fields.atlantis = { s, pick: true, c: cyc }; said.push(`The ${bookTitle('atlantis-millennium')} appears in the Middle Ring: choose the tile it takes over (not a Settlement), on the expansions panel.`); }
  if (d.atlantis?.n === n && d.atlantis.s === s && !d.atlantis.gone) said.push(`The ship is at the ${bookTitle('atlantis-millennium')}: go in from its panel.`);
  if (d.genesis?.n === n && d.genesis.s === s) said.push(`The ship is at ${rule('minimas-v-signal')?.title || 'the signal'}: the laboratories are open on its panel.`);
  // the Navigator's Mental Compass: a Settlement found for the first time
  const fresh = !d.hexes?.[k] && isSettle(entry), comp = fresh ? compassSkills() : [];
  if (comp.length) { const gifts = []; for (const c of (o.sheets?.length ? o.sheets : K.crewCopies(v)).filter(K.alive)) { const sk = comp.find(x => (c.skills || []).includes(x.name)); if (sk) { gifts.push({ id: newId(), to: String(c.id).slice(0, 12), from: '', item: null, serum: 0, scraps: 0, favor: null, add: { hyper: sk.n }, at: Date.now() }); said.push(`${c.name || 'A Spacefarer'}’s ${sk.name}: +${sk.n} Hyperdrive for finding a Settlement.`); } }
    if (gifts.length) fields.gifts = [...(d.gifts || []), ...gifts].slice(-300); }
  // the flagships roam: 1 hex toward the ship at the end of every 2 cycles
  const flags = { ...(d.flagships || {}) }; let moved = false;
  for (const [f, x] of Object.entries(flags)) {
    if (!on(v, 'flagship') || !x || x.down !== undefined || x.s !== s || !x.n) continue;
    if ((d.cycle || 0) > 0 && (d.cycle || 0) % 2 === 0) { const to = roamStep({ ...v, d: { ...d, flagships: flags } }, s, f, x.n, n, hx); if (to !== x.n) { flags[f] = { ...x, n: to }; moved = true; said.push(`The ${flagshipOf(f)?.name || fname(f)} moved to hex ${to}.`); } }
    if (flags[f].n === n && !fight) { fight = { refs: [flagshipOf(f)?.id].filter(Boolean), n }; said.push(`The ${flagshipOf(f)?.name || fname(f)} is here: the fight begins.`); }
  }
  // a hostile faction encounter with low Favor (or that faction's flagship out): 2d6 on the alert check
  const hostile = (entry?.steps || []).find(x => { const t = get('tables', x.table); return t?.faction && /hostile$/.test(t.id); }), at = get('tables', 'flagship-alert'), low = ruleNum('flagship-alert', /Favor \*\*(-?\d+) or less\*\*/i, -99);
  if (on(v, 'flagship') && hostile && at && !fight) {
    const f = get('tables', hostile.table).faction, fav = Math.min(0, ...(o.sheets || []).map(c => Number(c.favor?.[f]) || 0)), out = flags[f] && flags[f].down === undefined && flags[f].s === s;
    if (flags[f]?.down === undefined && (fav <= low || out)) {
      const r = onTable(at, [], rng);
      if (r.at > 0) { flags[f] = { s, n, c: cyc }; moved = true; unexplore = k; fight = { refs: [flagshipOf(f)?.id].filter(Boolean), n }; said.push(`Flagship alert check for the ${fname(f)}: ${r.n}. The hex counts as unexplored, and the ${flagshipOf(f)?.name || 'flagship'} ${out ? 'moves in' : 'is alerted'}: the fight begins.`); }
      else { const t = get('tables', hostile.table), i = t.rows.findIndex(x => String(x.roll) === String(r.n)); said.push(`Flagship alert check for the ${fname(f)}: ${r.n}, no flagship. Play ${t.name} for ${r.n}${i >= 0 && t.rows[i].name ? `: ${t.rows[i].name}` : ''}.`); }
    }
  }
  if (moved) fields.flagships = flags;
  // arriving at a Settlement: Wanted's hunters (the roll is always in the journal), and the Cloud IX letter
  const settle = isSettle(entry);
  if (settle && on(v, 'wanted') && get('tables', 'wanted-ambush') && rule('renown')) {
    const need = ruleNum('renown', /On \*\*(\d+) or more\*\*/i, 0), ren = d.renown || 0, r = roll('d10', rng), tot = r.total + ren;
    if (need && ren >= 1) {
      if (tot >= need) { const a = onTable(get('tables', 'wanted-ambush'), [], rng); said.push(`Renown check at the Settlement (d10 ${r.total} + Renown ${ren} = ${tot}, ${need} or more): a hunter is after the crew, ${unlink(a.row?.name || a.row?.text || '')}.`); if (!fight && a.row?.fight?.length) fight = { refs: fightChoices(a.row)[0]?.refs || a.row.fight, n }; }
      else said.push(`Renown check at the Settlement (d10 ${r.total} + Renown ${ren} = ${tot}, needs ${need}): no hunters.`);
    }
  }
  if (settle && on(v, 'cloud-ix-casino') && !d.stories?.['cloud-ix-casino']) {
    const l = T.casinoLetter({ ...v, d: { ...d, hexes: hx } }, hx);
    if (l) { fields.stories = l.stories; if (l.hexes) fields.hexes = l.hexes; said.push(`A letter waits at the Settlement: ${bookTitle('cloud-ix-casino')} begins.${l.n ? ` The casino is on hex ${l.n}.` : ''} The story is on the expansions panel.`); }
  }
  if (on(v, 'exo-anomaly') && d.anomaly && d.anomaly.c === (d.cycle || 0) && d.anomaly.name) said.push(`Anomaly this cycle: ${d.anomaly.name}.`);
  return { fields, text: said.join(' '), fight, unexplore };
}

// ------------------------------------------------------------------ Exo-Anomaly, at the end of the cycle
const COND = [['no-challenge-rolls', 'noRolls'], ['re-entering-hex', 'reHex'], ['re-entering-settlement', 'reSettle'], ['under-5-settlements', 'fewSettle'], ['fought-a-combat', 'fought'], ['strange-mood', 'mood'], ['no-faction-membership', 'noMember'], ['gained-a-crewmember', 'gained']];
const condOf = row => COND.find(([end]) => (row?.then || []).some(t => t.endsWith(end)))?.[1] || 'mood';
const CONDTEXT = { noRolls: 'We made no Challenge Rolls this cycle', fought: 'We fought a combat this cycle', gained: 'We gained a crewmember this cycle', noMember: 'Nobody aboard is a faction member' };
/** The column table for the Anomaly Roll at the end of cycle c: the crewmember one on odd cycles once there's an NPC crewmember. */
export function anomalyColumn(v, c = v.d.cycle || 0) {
  const crew = (v.d.ship?.crew || []).length > 0, odd = (c + 1) % 2 === 1;
  return (crew && odd && get('tables', 'crew-anomaly-column')) || get('tables', 'anomaly-column') || null;
}
/** Did the crew fight this cycle? A fight on now, or one that ended this cycle (fight.js logs "A fight ended" / "A space battle ended"). */
export const foughtThisCycle = v => !!(v.d.fight?.on && !v.d.fight.sim) || (v.d.log || []).some(l => (l.c ?? -1) === (v.d.cycle || 0) && /^A (space battle|fight) ended/.test(String(l.text || '')));
const local = new Map();      // the ticks beside the roll, kept on this device until the roll
/** What the conditions are now: found out where the voyage knows, else from the ticks. o: { sheets, dest } */
export function anomalyConditions(v, o = {}) {
  const d = v.d, s = d.s || 0, here = d.hexes?.[key(s, d.at || 0)], tick = local.get(v.id) || {}, dest = Number(o.dest ?? tick.dest) || 0, there = dest ? d.hexes?.[key(s, dest)] : null;
  const col = anomalyColumn(v), few = Number(/(\d+)/.exec(col?.rows?.find(r => condOf(r) === 'fewSettle')?.name || '')?.[1]) || 0, found = settlementsOf(seenOf(v, s)).length;
  const auto = { fought: foughtThisCycle(v) || !!(here?.fought && here.cycle === d.cycle), gained: (d.ship?.crew || []).some(x => x.c === d.cycle), noMember: o.sheets ? !o.sheets.some(c => c.joined) : false, noRolls: false };
  return { ...auto, ...Object.fromEntries(Object.entries(o.cond || tick).filter(([k2]) => k2 in auto)), ...(auto.fought ? { fought: true } : {}), dest, reHex: !!there, reSettle: !!there && isSettle(there), fewSettle: few ? found < few : false, mood: true };
}
/** The Anomaly Roll: d6 for the column, lowered by 1 until a condition is met (0: the feelings table), then d6 on the column's table.
 *  { anomaly, fields: { anomaly, hexes? }, text }. The under-5 column also places the radio signal's Settlement. */
export function anomalyRoll(v, cond, rng) {
  const d = v.d, s = d.s || 0, col = anomalyColumn(v); if (!col) return null;
  const first = onTable(col, [], rng); let i = first.at; const went = [];
  while (i >= 0 && !cond[condOf(col.rows[i])]) { went.push(col.rows[i].name); i--; }
  const base = { c: d.cycle || 0, s, dest: cond.dest || 0, col: i + 1, colName: i >= 0 ? col.rows[i].name : '', first: first.n, at: Date.now() };
  let anomaly; const fields = {};
  if (i < 0) { const ft = get('tables', col.id.replace(/column$/, 'feelings')), r = ft ? onTable(ft, [], rng) : null; anomaly = { ...base, table: ft?.id || '', row: r?.at ?? -1, name: r?.row?.name || '', text: r?.row?.text || '', feeling: true }; }
  else {
    const t = get('tables', col.rows[i].then?.[0]), r = t ? onTable(t, [], rng) : null; anomaly = { ...base, table: t?.id || '', row: r?.at ?? -1, name: r?.row?.name || '', text: r?.row?.text || '' };
    if (condOf(col.rows[i]) === 'fewSettle') {      // the radio signal: a Settlement on the closest unexplored tile, of a faction with none found yet
      const seen = seenOf(v, s), have = new Set(settlementsOf(seen).map(([, e]) => rulerOf(e)).filter(Boolean)), left = FACTIONS.filter(f => !have.has(f)), type = typeOf(v, s);
      const n = closest(d.at || 0, h => h && h !== d.at && !seen[h] && !(type?.barriers || []).includes(h) && !isBase(v, s, h));
      if (n && left.length) { const f = left[roll(`d${left.length}`, rng).total - 1]; fields.hexes = { ...(d.hexes || {}), [key(s, n)]: { name: `${fname(f)} Settlement`.slice(0, 40), kind: 'settlement', faction: f, placed: true, cycle: d.cycle || 0, at: Date.now() } }; anomaly.signal = { n, f }; }
    }
  }
  fields.anomaly = anomaly; local.delete(v.id);
  const text = `Anomaly Roll for cycle ${(d.cycle || 0) + 1}: column ${first.n}${went.length ? `, lowered past ${went.join(', ')}` : ''}${anomaly.feeling ? ` to 0: a feeling, ${anomaly.name}` : `: ${anomaly.colName}, ${anomaly.name}`}.${anomaly.signal ? ` A radio signal: a ${fname(anomaly.signal.f)} Settlement on hex ${anomaly.signal.n}.` : ''}`;
  return { anomaly, fields, text };
}
/** Scaled difficulty for cycle c, from the Anomaly rules ("Easy, Medium, Hard, Boss", one step every N cycles), or ''. */
export function scaled(c) {
  const t = ruleText('anomaly-cycle-mechanics'), per = Number(/every (\d+) cycles/i.exec(t)?.[1]) || 0, names = /:\s*([A-Z][a-z]+(?:,\s*[A-Z][a-z]+){2,})/.exec(t)?.[1]?.split(/,\s*/) || [];
  return per && names.length ? names[Math.min(names.length - 1, Math.floor(Math.max(0, c - 1) / per))] : '';
}
const yesNo = () => get('tables', 'oracle-yes-no') || get('tables', 'oracle');
/** At the end of cycle c: the Anomaly Roll (once a cycle; the one rolled stays, and is in the journal), for whoever runs the voyage; its result as
 *  buttons for everyone aboard. o: { sheets } */
export function endOfCycleHtml(v, c = v.d.cycle || 0, runs = false, o = {}) {
  if (!on(v, 'exo-anomaly') || !anomalyColumn(v)) return '';
  const d = v.d, a = d.anomaly, now = a && a.c === c, live = a && a.c === c - 1, gm = d.mode === 'gm', who = K.whoList(v, o.sheets, runs), play = runs || (!!who.length && !gm) || !!(o.sheets || []).length;
  const row = r => { if (!r) return ''; const ask = r.ask ? `<p class="ap-rolled">The Oracle: “Do I feel ${esc(String(r.name || '').toLowerCase())}?” ${esc(String(r.ask.n))}: <b>${esc(r.ask.name)}</b></p>` : '';
    return `<p><b>${esc(r.feeling ? `A feeling: ${r.name}` : r.name)}</b>${r.colName ? ` <small>${esc(r.colName)}</small>` : ''}</p>${md(r.text || '')}
    ${r.feeling ? (ask || (play && yesNo() ? `<p>${exBtn({ k: 'feel' }, `Ask the Oracle: do we feel ${String(r.name || '').toLowerCase()}?`)}</p>` : '')) : r.table && r.row >= 0 ? K.rowPlayHtml(v, `anom:${r.c}`, `t|${r.table}|${r.row}`, { who, play }) : ''}
    ${/happens now/i.test(r.text || '') ? '<p class="warn">This happens now, in the cycle you’re in.</p>' : ''}`; };
  const lvl = scaled(c + 1), cond = anomalyConditions(v, o), dests = near(d.at || 0).filter(n => !(typeOf(v, d.s || 0)?.barriers || []).includes(n));
  const col = anomalyColumn(v), needs = [...new Set((col?.rows || []).map(condOf))].filter(k2 => CONDTEXT[k2]), auto = foughtThisCycle(v);
  return `<div class="ap-anomaly"><h3>${esc(bookTitle('exo-anomaly'))}: the Anomaly Roll ${ruleLink('anomaly-rolls', 'How it works')}</h3>
    ${live ? `<div class="ap-anomnow"><p class="hint">In effect this cycle:</p>${row(a)}</div>` : ''}
    ${now ? `<div class="ap-anomnow"><p class="hint">Rolled for the coming cycle${a.dest ? `, heading for hex ${a.dest}` : ''} (one roll a cycle):</p>${row(a)}<p class="hint">You may still change where you go, to another hex next to this one.</p></div>`
    : c >= 1 && runs ? `<p class="hint">First decide where you mean to go; the column’s conditions are checked against it and this cycle.${col?.id === 'crew-anomaly-column' ? ' Odd cycle with NPC crew: the Crewmember Anomalies table.' : ''}</p>
      <p class="ap-add"><label>Heading for hex <select data-ex-dest>${opts(dests.map(n => [n, `${n}${d.hexes?.[key(d.s || 0, n)] ? ` (${d.hexes[key(d.s || 0, n)].name || 'explored'})` : ''}`]), cond.dest, 'Not decided')}</select></label></p>
      <p>${needs.map(k2 => `<label class="tick"><input type="checkbox" data-ex-cond="${k2}" ${cond[k2] ? 'checked' : ''} ${k2 === 'fought' && auto ? 'disabled title="A fight ended this cycle: ticked by itself"' : ''}> ${esc(CONDTEXT[k2])}</label>`).join(' ')}</p>
      <p><button type="button" class="btn small primary" data-ex-anomaly>Roll the Anomaly</button></p>` : c >= 1 && !now ? '<p class="hint">Whoever runs the voyage rolls it at the end of the cycle.</p>' : ''}
    ${lvl ? `<p class="hint">Scaled difficulty now: ${esc(lvl)}.</p>` : ''}</div>`;
}
/** Tables this file rolls itself: leave them out of the generic end-of-cycle buttons. */
export const ownTables = () => ['anomaly-column', 'crew-anomaly-column'].filter(id => get('tables', id));

// ------------------------------------------------------------------ walk-throughs: the laboratories and the Atlantis
const PLACES = {
  genesis: { book: 'genesis', table: 'empyrean-laboratories-rooms', rule: 'empyrean-laboratories', plan: true, where: d => d.genesis },
  atlantis: { book: 'atlantis-millennium', table: 'atlantis-sectors', rule: 'atlantis-traversal', more: 'atlantis-crown', where: d => (d.atlantis && !d.atlantis.gone && d.atlantis.n ? d.atlantis : null) } };
/** A floor plan's corridors and vents, read from its rule ("- Corridors: A (1) to B (2), to C (5); a corridor from D (12) past E (11) to F (9)"):
 *  { walk: [[a, b]], vent: [rolls] } as the rows' roll numbers. "past" and "joining" run in a line; otherwise the first room leads to each. */
export function floorPlan(ruleId, rows = []) {
  const t = ruleText(ruleId), line = re => (t.split('\n').find(l => re.test(l)) || '').replace(re, ''), walk = [];
  for (const part of line(/^\s*-?\s*Corridors?:\s*/i).split(';')) {
    const ns = [...part.matchAll(/\((\d+)\)/g)].map(m => Number(m[1])); if (ns.length < 2) continue;
    if (/\b(past|joining|through)\b/i.test(part)) for (let i = 1; i < ns.length; i++) walk.push([ns[i - 1], ns[i]]); else for (const b of ns.slice(1)) walk.push([ns[0], b]);
  }
  const vl = line(/^\s*-?\s*Vents?:\s*/i), vent = new Set([...vl.matchAll(/\((\d+)\)/g)].map(m => Number(m[1])));
  const last = r => String(r.name || '').split(/\s+/).pop(), uniq = w => rows.filter(r => last(r) === w).length === 1;
  for (const r of rows) if (vl && (vl.includes(r.name) || (uniq(last(r)) && new RegExp(`\\b${last(r)}\\b`).test(vl)))) vent.add(Number(r.roll));
  return { walk, vent: [...vent] };
}
/** Which rows a place's row i leads to: the next and previous rows, plus the links its house rule spells out ("06 connects to 07 and 08; 07
 *  and 08 connect to each other; both connect to 09"); a place with a floor plan follows its corridors (and its vents, once the crew can use them). */
export function placeLinks(p, i, o = {}) {
  const t = get('tables', p.table); if (!t) return []; const n = t.rows.length, at = r => t.rows.findIndex(x => Number(x.roll) === r);
  if (p.free) return t.rows.map((r, j) => j).filter(j => j !== i);
  if (p.plan) { const fp = floorPlan(p.rule, t.rows), me = Number(t.rows[i]?.roll), out = new Set();
    if (fp.walk.length) { for (const [a, b] of fp.walk) { if (a === me) out.add(at(b)); if (b === me) out.add(at(a)); }
      if (o.vent && fp.vent.includes(me)) for (const r of fp.vent) if (r !== me) out.add(at(r));
      return [...out].filter(j => j >= 0 && j !== i).sort((a, b) => a - b); }
    return t.rows.map((r, j) => j).filter(j => j !== i); }
  const edges = new Set(), add = (a, b) => { const ia = at(a), ib = at(b); if (ia >= 0 && ib >= 0 && ia !== ib) { edges.add(`${ia}-${ib}`); edges.add(`${ib}-${ia}`); } };
  const text = AP.house.find(h => h.id === p.more)?.rule || ''; let pair = [];
  for (const sen of text.split(/[;.]\s*/)) {
    let m = /(\d+) connects? to (\d+) and (\d+)/i.exec(sen); if (m) { add(+m[1], +m[2]); add(+m[1], +m[3]); pair = [+m[2], +m[3]]; continue; }
    m = /(\d+) and (\d+) connect to each other/i.exec(sen); if (m) { add(+m[1], +m[2]); pair = [+m[1], +m[2]]; continue; }
    m = /both connect to (\d+)/i.exec(sen); if (m && pair.length) { for (const a of pair) add(a, +m[1]); }
  }
  const out = new Set([i - 1, i + 1].filter(j => j >= 0 && j < n)); for (const e of edges) { const [a, b] = e.split('-').map(Number); if (a === i) out.add(b); }
  return [...out].sort((a, b) => a - b);
}
const placeTitle = id => (id === 'genesis' ? rule('minimas-v-signal')?.title || bookTitle(PLACES[id].book) : bookTitle(PLACES[id].book));
function walkHtml(v, id, o) {
  const p = PLACES[id], t = get('tables', p.table), d = v.d, w = d.walk?.[id], s = d.s || 0, where = p.where(d), here = where && where.s === s && where.n === d.at, play = o.play;
  if (!t || !where) return '';
  const title = placeTitle(id);
  if (!w || w.out || !here) return `<div class="ap-walk"><h3>${esc(title)} <small>hex ${where.n}${where.s !== s ? ` in system ${where.s + 1}` : ''}</small></h3><p>${ruleLink(p.rule)}</p>${here && play ? `<p>${exBtn({ k: 'walkin', id }, 'Go in', 'small primary')}</p>` : here ? '' : '<p class="hint">Fly there to go in.</p>'}${w ? `<p class="hint">Been to ${Object.keys(w.seen || {}).length} of ${t.rows.length}.</p>` : ''}</div>`;
  const i = w.at, r = t.rows[i], first = !w.took?.[i], links = placeLinks(p, i, { vent: w.vent }), boss = i === t.rows.length - 1 && id === 'atlantis', fp = p.plan ? floorPlan(p.rule, t.rows) : null, hasVent = fp?.vent.includes(Number(r?.roll));
  const rk = `walk:${id}:${i}`;
  return `<div class="ap-walk"><h3>${esc(title)}: ${esc(r?.name || '')} <small>${esc(String(r?.roll || ''))} of ${t.rows.length}</small></h3>${md(r?.text || '')}
    ${first ? `${K.rowPlayHtml(v, rk, `t|${p.table}|${i}`, { who: o.who, play, buyAt: [r?.name] })}${play ? `<p>${exBtn({ k: 'done', id }, `Done with this ${id === 'atlantis' ? 'sector' : 'room'}`)}</p>` : ''}`
    : `<p class="hint">Done here: what happens here happens only the first time.</p>${K.rowPlayHtml(v, `${rk}:shop`, `t|${p.table}|${i}`, { who: o.who, play, buyAt: [r?.name], noFight: true }).match(/<p class="ap-gain ap-buyhere">[\s\S]*?<\/p>/)?.[0] || ''}`}
    ${play ? `<p class="ap-rollbar"><span class="hint">Go to</span>${links.map(j => exBtn({ k: 'go', id, j }, `${t.rows[j].name || t.rows[j].roll}${w.seen?.[j] ? ' ✓' : ''}${fp && w.vent && fp.vent.includes(Number(t.rows[j].roll)) && !fp.walk.some(([a, b]) => (a === Number(r.roll) && b === Number(t.rows[j].roll)) || (b === Number(r.roll) && a === Number(t.rows[j].roll))) ? ' (by the vents)' : ''}`)).join('')}${i === 0 ? exBtn({ k: 'walkout', id }, 'Leave') : ''}</p>` : ''}
    ${id === 'genesis' && play && hasVent && !w.vent ? `<p class="ap-add"><span class="hint">A vent entrance:</span> ${whoSel(o.who, 'ventwho')}${exBtn({ k: 'vent' }, 'Roll GRACE')}</p>` : id === 'genesis' && w.vent ? '<p class="hint">The crew can use the vents.</p>' : ''}
    ${boss && play && !d.atlantis?.gone ? `<p>${exBtn({ k: 'atlgone' }, `${unlink((fightChoices(r)[0]?.refs || r?.fight || []).map(x => get('enemies', x)?.name || x)[0] || 'The boss')} is beaten`, 'small', K.fightWon(v, `x:${rk}`) || o.runs ? '' : 'disabled title="Win the fight first"')}</p>` : ''}
    <details><summary>The map</summary>${md(ruleText(p.rule))}</details></div>`;
}

// ------------------------------------------------------------------ the Cybersphere
const netOf = id => (AP.nets || []).find(x => x.id === id) || null;
const CLOCK = () => ruleNum('cybersphere', /(\d+)-cell/i, 0);
const linked = (net, a) => (net?.links || []).filter(l => l.includes(a)).map(l => (l[0] === a ? l[1] : l[0]));
const KIND = { port: 'Access Port', node: 'Matrix Node', normal: 'Tile' };
const unmarkers = () => AP.gear.map(g => ({ g, n: Number(/Unmark (\d+) cells? of your Cybersphere Memory Clock/i.exec(g.text || '')?.[1]) || 0 })).filter(x => x.n);
/** How many of a piece of gear a reward's words give: "3 [[g:x]]", "2 x or 3 y", "Data Shards equal to your MIN" (that stat), else 1. */
function gearCount(text, id, c) {
  const t = String(text || ''), m = new RegExp(String.raw`\b(\d+)\s+\[\[g:${id}(?:\|[^\]]*)?\]\]`).exec(t); if (m) return Math.max(1, Math.min(20, Number(m[1])));
  const eq = /equal to your (VIGOR|GRACE|MIND|TECH|VIG|GRA|MIN|TEC)\b/i.exec(t), name = String(get('gear', id)?.name || '').replace(/s$/i, '');
  if (eq && (!name || new RegExp(String.raw`${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\s+equal`, 'i').test(t))) { const k = { VIGOR: 'vig', GRACE: 'gra', MIND: 'min', TECH: 'tec' }[eq[1].toUpperCase()] || eq[1].toLowerCase().slice(0, 3); return Math.max(0, Math.min(20, Number(statOf(c, k)) || 0)); }
  return 1;
}
/** A Cybersphere tile's event as it is entered: its roll is made for whoever is logged in (the book rolls it on entering), and its
 *  CLOCK change and what it costs follow the outcome ("ROLL MIND: failure … CLOCK +1"); "CLOCK +1 if your MIN is below 2" checks the stat.
 *  → { ck: the clock change, said, rolled: the roll's words (the tile's buttons then show it as done) }. */
function cyEvent(tx, row, c) {
  const t = String(row?.text || ''), clockIn = s0 => Number(/CLOCK\s*([+-]\s*\d+)/i.exec(s0 || '')?.[1]?.replace(/\s/g, '')) || 0;
  const iff = /CLOCK\s*([+-]\s*\d+)\s+if your (VIGOR|GRACE|MIND|TECH|VIG|GRA|MIN|TEC) is below (\d+)/i.exec(t);
  if (iff) { const k = { VIGOR: 'vig', GRACE: 'gra', MIND: 'min', TECH: 'tec' }[iff[2].toUpperCase()] || iff[2].toLowerCase().slice(0, 3), st = c ? Number(statOf(c, k)) || 0 : 0, hit = !!c && st < Number(iff[3]);
    return { ck: hit ? Number(iff[1].replace(/\s/g, '')) : 0, said: c ? `${STATS[k] || k} ${st}${hit ? '' : ', no mark'}` : '', rolled: '' }; }
  const ro = rowOffers(row).rolls[0]; if (!ro) return { ck: clockIn(t), said: '', rolled: '' };
  if (!c) return { ck: 0, said: 'roll it below', rolled: '' };
  const mine = Number(statOf(c, ro.stat)) || 0, r = challenge(mine, 0, 'fail', tx.rng), side = r.win ? ro.success : ro.failure, eff = r.win ? ro.win : ro.lose;
  const marks = scarMarks(c); let e = eff; if (!r.win && marks?.wound) e = both(e || {}, { add: { hp: -1 }, favor: {}, gear: [], fight: [] });
  const got = e && !isEmpty(e) ? tx.give(e, c) : '', rolled = `${STATS[ro.stat] || ro.stat} ${r.a} + ${mine} against ${r.b}: ${r.win ? 'success' : 'failure'}${got ? ` (${got})` : ''}${!r.win && marks?.wound ? ', Lingering Wound: 1 damage' : ''}`;
  return { ck: clockIn(side), said: rolled, rolled };
}
const choicesIn = r => { const e = fieldEffect(r); return e.gear.length > 1 && / or /i.test(r?.text || '') ? e.gear : []; };
function cyberHtml(v, o) {
  const d = v.d, cy = d.cyber, net = netOf(cy?.net), max = CLOCK(), cost = ruleNum('cybersphere', /spend (\d+) Energy/i, 0), r = rule('cybersphere'), play = o.play; if (!r) return '';
  const wiped = cy?.wiped && cy.wiped.c === (d.cycle || 0) ? cy.wiped : null, mine = (o.sheets || []).find(c => String(c.id) === String(wiped?.who)), copy = wiped && K.crewCopies(v).find(c => String(c.id) === String(wiped.who));
  const scarred = copy && (copy.scarList || []).some(x => (x.at || 0) >= (wiped.at || 0));
  const scarBox = wiped && !scarred ? `<div class="ap-found ap-scar"><p><b>The Memory Clock filled:</b> ${esc(copy?.name || 'the Spacefarer logged in')}’s memory is wiped, an Abyssal Scar.</p>${mine ? `<p class="ap-add"><select data-scarwho aria-label="Whose scar">${opts([[mine.id, mine.name || 'A Spacefarer']])}</select><button type="button" class="btn small primary" data-scar="1">Roll the Abyssal Scar</button></p>` : `<p class="hint">${esc(copy?.name || 'Their')} player rolls it on their page.</p>`}</div>` : '';
  if (!cy?.net) {
    const used = cy?.c === (d.cycle || 0);
    return `<div class="ap-cyber"><h3>The Cybersphere ${ruleLink('cybersphere', 'The rules')}</h3>${scarBox}${o.atSettlement ? (used ? '<p class="hint">The crew has been in the network this cycle already.</p>' : play ? `<p class="ap-add">${whoSel(o.who)}${exBtn({ k: 'cyin' }, `Log in at the terminal (${cost} Energy)`, 'small primary')}</p>` : '') : '<p class="hint">Log in once a cycle at a Settlement’s terminal.</p>'}</div>`;
  }
  const row = name => (net.nodes || []).filter(x => x.row === name).sort((a, b) => a.col - b.col), can = cy.at ? linked(net, cy.at) : (net.nodes || []).filter(x => x.kind === 'port').map(x => x.id);
  const cell = x => { const me = cy.at === x.id, ok = play && can.includes(x.id) && !(d.fight?.on && !d.fight.sim), label = `${KIND[x.kind] || x.kind}${cy.seen?.[x.id] !== undefined || cy.got?.[x.id] ? ' ✓' : ''}`;
    return `<button type="button" class="ap-node k-${esc(x.kind)} ${me ? 'here' : ''}" data-ex-op='${esc(JSON.stringify({ k: 'cygo', node: x.id }))}' ${ok ? '' : 'disabled'} aria-label="${esc(label)}${me ? ', you are here' : ''}">${esc(label)}${me ? ' ▲' : ''}</button>`; };
  const enc = cy.show ? get('tables', cy.show.table)?.rows?.[cy.show.at] : null, pend = cy.pend ? get('tables', 'matrix-node-rewards')?.rows?.[cy.pend.at] : null, ek = cy.show ? `cyber:${cy.c}:${cy.at}` : '';
  const who = K.crewCopies(v).find(c => String(c.id) === String(cy.who)), nl = unmarkers().filter(x => K.holds(o.who, x.g.id)), pick = pend ? choicesIn(pend) : [];
  return `<div class="ap-cyber"><h3>The Cybersphere: ${esc(net.name || '')} <small>${esc(who?.name || '')}</small></h3>
    <p class="ap-clock" role="img" aria-label="Memory Clock ${cy.clock} of ${max}">Memory Clock ${Array.from({ length: max }, (_, i) => `<i class="${i < cy.clock ? 'on' : ''}"></i>`).join('')} <b>${cy.clock}</b>/${max}</p>
    <div class="ap-net">${['top', 'middle', 'bottom'].map(n => `<div class="ap-netrow r-${n}">${row(n).map(cell).join('')}</div>`).join('')}</div>
    ${cy.at ? '' : '<p class="hint">Pick the Access Port to log in at.</p>'}
    ${enc ? `<div class="ap-found"><p><b>${esc(enc.name || '')}</b></p>${md(enc.text || '')}${cy.show.rolled ? `<p class="ap-gain done">Rolled on entering: <span class="hint">${esc(cy.show.rolled)}</span></p>` : K.rowPlayHtml(v, ek, `t|${cy.show.table}|${cy.show.at}`, { who: o.who, play, fk: ek })}</div>` : ''}
    ${pend ? `<div class="ap-found"><p><b>A Matrix Node</b></p>${md(pend.text || '')}${play ? `<p class="ap-gain">${whoSel(o.who)}${pick.length ? pick.map((g, i) => exBtn({ k: 'cytake', pick: i }, `Take ${get('gear', g)?.name || g}`, 'small primary')).join('') : exBtn({ k: 'cytake' }, 'Take it', 'small primary')}${exBtn({ k: 'cyskip' }, 'Turn it down')}</p>` : ''}</div>` : ''}
    ${play ? `<p class="ap-rollbar">${cy.at && (net.nodes || []).find(x => x.id === cy.at)?.kind === 'port' && cy.at !== cy.in ? exBtn({ k: 'cyout' }, 'Log out here', 'small primary') : ''}${exBtn({ k: 'cyclock', by: -1 }, 'Clock −1', 'small', 'aria-label="Clear one cell of the Memory Clock"')}${exBtn({ k: 'cyclock', by: 1 }, 'Clock +1', 'small', 'aria-label="Mark one cell of the Memory Clock"')}${exBtn({ k: 'cylost' }, 'Lost a fight here')}</p>
      ${nl.length ? `<p class="ap-add">${whoSel(nl.length ? o.who.filter(c => nl.some(x => K.carries(c, x.g.id))) : o.who)}${nl.map(x => exBtn({ k: 'netlink', g: x.g.id }, `Use ${x.g.name}: unmark ${x.n} cells`)).join('')}</p>` : ''}` : ''}
    <p class="hint">Every move to a new tile marks the clock (going back over explored tiles doesn’t). Log out through a different Access Port than the one you came in by.</p></div>`;
}

// ------------------------------------------------------------------ the flagships (fan)
function flagHtml(v, o) {
  const d = v.d, s = d.s || 0, list = FACTIONS.filter(flagshipOf), gm = o.gm, runs = o.runs, play = o.play; if (!list.length) return '';
  const boss = runs || (!gm && play);
  return `<div class="ap-flags"><h3>Flagships <small>${esc(AP.books.find(b => b.id === 'flagship')?.short || '')}</small> ${ruleLink('flagship-alert', 'How they’re alerted')}</h3><ul>${list.map(f => {
    const x = d.flagships?.[f], ship = flagshipOf(f), down = x && x.down !== undefined, here = x && !down && x.s === s && x.n, mission = rule(`flagship-intel-${f}`), salv = get('tables', `flagship-${f}-salvage`);
    const steps = here ? near(x.n).filter(n => !(typeOf(v, s)?.barriers || []).includes(n)) : [], at = here && x.n === d.at;
    return `<li><b>${esc(ship.name)}</b> <small>${esc(fname(f))}</small> ${down ? `defeated in system ${x.down + 1}.${salv && play ? ` ${rollBtn([salv.id])}` : ''}` : here ? `on hex ${x.n}${at ? ', here' : ''}.` : 'hidden.'}
      ${boss && !down && !here ? `${mission ? ruleLink(mission.id, 'Sabotage mission') : ''} ${exBtn({ k: 'flagup', f }, 'Alerted: it appears here')}` : ''}
      ${here ? `<span class="ap-rollbar">${play ? (at ? fightBtn([ship.id], key(s, x.n), 'Fight it', !!(d.fight?.on && !d.fight.sim)) : `<span class="hint">Fly to hex ${x.n} to fight it.</span>`) : ''}${boss ? `<label>It flees to <select data-ex-flagto="${f}">${opts(steps.map(n => [n, `hex ${n}`]))}</select></label>${exBtn({ k: 'flagmove', f }, 'Move it')}${exBtn({ k: 'flagdown', f }, 'Defeated')}` : ''}</span>` : ''}</li>`; }).join('')}</ul>
    <p class="hint">Outside a fight, a flagship on the map moves 1 hex toward the ship at the end of every 2 cycles. ${ruleLink('flagship-roaming', 'Roaming')}</p></div>`;
}

// ------------------------------------------------------------------ stories and contracts
/** A story book's steps: its opening rule (the one named after the book, else its first), then its places that aren't rolled, in book
 *  order. 12 Gifts goes day by day: its opening rule, then the day chapters. */
export const storySteps = T.storySteps;
const targets = () => get('tables', 'wanted-targets');
const renownGate = () => { const m = /\*\*([^*]+)\*\* can only be taken once you have \*\*Renown (\d+)\*\*/i.exec(ruleText('wanted-contracts')); return m ? { name: m[1].trim(), n: Number(m[2]) } : null; };
const wantedKey = i => `wanted:${i}`;
function wantedHtml(v, o) {
  const t = targets(); if (!t) return ''; const d = v.d, w = d.wanted || {}, gate = renownGate(), done = w.done || {}, open = w.open, play = o.play, ren = d.renown || 0;
  const free = t.rows.map((r, i) => [r, i]).filter(([r, i]) => !done[i] && !(gate && r.name === gate.name && ren < gate.n));
  const head = `<h3>${esc(bookTitle('wanted'))}${open ? `: ${esc(t.rows[open.target]?.name || '')}` : ''} <small>Renown ${ren}</small></h3>`;
  const unlocks = AP.gear.filter(g => /Renown \d+/i.test(g.where || '')).map(g => [g, Number(/Renown (\d+)/i.exec(g.where)[1])]).sort((a, b) => a[1] - b[1]);
  const renLine = unlocks.length ? `<p class="hint">Renown ${ren} opens ${unlocks.filter(([, n]) => n <= ren).map(([g]) => esc(g.name)).join(', ') || 'nothing yet'} in the Settlements’ shops${unlocks.find(([, n]) => n > ren) ? `; next at Renown ${unlocks.find(([, n]) => n > ren)[1]}: ${esc(unlocks.filter(([, n]) => n === unlocks.find(([, m]) => m > ren)[1]).map(([g]) => g.name).join(', '))}` : ''}. ${ruleLink('renown', 'Renown')}</p>` : '';
  if (open) { const r = t.rows[open.target], eff = fieldEffect({ gain: r.gain, favor: r.favor }), fk = wantedKey(open.target), won = K.fightWon(v, fk), atSet = isSettle(d.hexes?.[key(d.s || 0, d.at || 0)]);
    return `<div class="ap-wanted">${head}<p>${esc(unlink(r.text))}</p>
      <ul>${Object.entries(open.rolls || {}).map(([tid, at]) => `<li><b>${esc(get('tables', tid)?.name || '')}:</b> ${esc(unlink(get('tables', tid)?.rows?.[at]?.name || get('tables', tid)?.rows?.[at]?.text || ''))}</li>`).join('')}</ul>
      ${play ? `<p class="ap-rollbar">${won ? '<span class="ok">The target is beaten.</span>' : `${fightBtn(fightChoices(r)[0]?.refs || r.fight, fk, 'Fight the target here', !!d.fight?.on)}<button type="button" class="btn small" data-oracle="ask">Is the target here? Ask the Oracle</button>`}</p>
        <p class="ap-gain"><span class="hint">Delivered to a Settlement:</span> <b>${esc(effectText(eff))}</b> ${won && atSet ? `${whoSel(o.who)}${exBtn({ k: 'wpaid' }, 'Collect the reward', 'small primary')}` : `<span class="hint">${won ? 'Take the target to a Settlement to collect.' : 'Beat the target first.'}</span>`} ${exBtn({ k: 'wdrop' }, 'Give up the contract')}${o.runs && !won ? exBtn({ k: 'wskip' }, `Count it as caught${d.mode === 'gm' ? ' (game master)' : ' (house rule)'}`) : ''}</p>` : ''}${renLine}</div>`; }
  return `<div class="ap-wanted">${head}${play && free.length ? `<p class="ap-add"><label>Target <select data-ex-wtarget>${opts(free.map(([r, i]) => [i, `${r.name}${r.costs?.exp ? ` (${r.costs.exp} EXP)` : ''}`]))}</select></label>${whoSel(o.who)}${exBtn({ k: 'wtake' }, 'Take the contract', 'small primary')}<button type="button" class="btn small" data-ex-wrandom>Roll a target</button></p>` : free.length ? '' : '<p class="hint">Every contract has been taken.</p>'}
    ${renLine}<p class="hint">${free.some(([r]) => r.costs?.exp) ? 'Taking a contract costs the EXP beside its name, from the sheet of who takes it. ' : ''}${ruleLink('wanted-contracts', 'How contracts work')}</p></div>`;
}

// ------------------------------------------------------------------ the tracker: everything an expansion has going on
/** May this person press the buttons? Whoever runs the voyage, and anyone with a Spacefarer aboard. */
const playOf = (v, runs, sheets) => runs || (sheets || []).some(K.alive);
/** The expansions panel: what each book that's on has going: places to walk through, the Cybersphere, flagships, stories and contracts.
 *  o: { sheets (Spacefarers whose sheets this person can change), atSettlement } */
export function trackerHtml(v, runs = false, o = {}) {
  const d = v.d, parts = [], play = playOf(v, runs, o.sheets), who = K.whoList(v, o.sheets, runs), gm = d.mode === 'gm', oo = { ...o, play, runs, gm, who, all: K.crewCopies(v) };
  if (on(v, 'genesis') && rule('minimas-v-signal')) parts.push(d.genesis ? walkHtml(v, 'genesis', oo) : play ? `<div class="ap-walk"><h3>${esc(rule('minimas-v-signal').title)}</h3><p class="hint">At the start of any cycle the crew may pick up the signal. ${ruleLink('minimas-v-signal', 'The signal')}</p><p>${exBtn({ k: 'signal' }, 'Pick up the signal')}</p></div>` : '');
  if (on(v, 'atlantis-millennium') && d.atlantis?.pick && !d.atlantis.n) {
    const mid = atlantisTiles(v);
    parts.push(`<div class="ap-walk"><h3>${esc(bookTitle('atlantis-millennium'))}</h3><p>${esc(unlink(ruleText('atlantis-appears').split('\n')[0] || ''))}</p>${(runs || (!gm && play)) ? (mid.length ? `<p class="ap-add"><label>It takes over hex <select data-ex-atlhex>${opts(mid.map(n => [n, `${n}${d.hexes?.[key(d.atlantis.s, n)] ? ` (${d.hexes[key(d.atlantis.s, n)].name})` : ''}`]))}</select></label>${exBtn({ k: 'atlput' }, 'Put it there', 'small primary')}</p><p class="hint">Whatever was on that tile is lost.</p>` : '<p class="warn">There’s no Middle Ring tile it can take.</p>') : '<p class="hint">The game master chooses the tile it takes over.</p>'}</div>`);
  } else if (on(v, 'atlantis-millennium')) parts.push(walkHtml(v, 'atlantis', oo));
  if (rule('cybersphere') && (o.atSettlement || d.cyber?.net || d.cyber?.wiped)) parts.push(cyberHtml(v, oo));
  if (on(v, 'flagship')) parts.push(flagHtml(v, oo));
  parts.push(warpHtml(v, { sheets: o.sheets, play }));
  if (on(v, 'wanted')) parts.push(wantedHtml(v, oo));
  for (const id of T.TALES) if (on(v, id)) parts.push(T.taleHtml(v, id, oo));
  const body = parts.filter(Boolean).join('');
  return body ? `<div class="ap-panel ap-expansions"><h2>Expansions</h2>${body}</div>` : '';
}
const atlantisTiles = v => { const d = v.d, s = d.atlantis?.s ?? d.s ?? 0; return hexes().map(h => h.n).filter(n => ringOf(n) === 'middle' && !(typeOf(v, s)?.barriers || []).includes(n) && !isBase(v, s, n) && !isSettle(d.hexes?.[key(s, n)])); };

// ------------------------------------------------------------------ one button, on any page: exRun
const WORD = { serum: 'Serum', scraps: 'Scraps', energy: 'Energy', exp: 'EXP', hp: 'Health', hyper: 'Hyperdrive' };
/** Steps only a game master does in a game master's voyage. */
const GM_ONLY = new Set(['anomaly', 'flagup', 'flagmove', 'flagdown', 'wskip', 'tile']);
const OPS = new Set(['anomaly', 'feel', 'signal', 'atlput', 'atlgone', 'walkin', 'walkout', 'go', 'done', 'vent', 'row', 'buy', 'cyin', 'cygo', 'cytake', 'cyskip', 'cyout', 'cyclock', 'cylost', 'netlink', 'flagup', 'flagmove', 'flagdown', 'wtake', 'wpaid', 'wdrop', 'wskip', 'tale', 'tile']);
/** A transaction: what a button changes, collected (voyage fields, sheets, the journal line, a fight to start), so the same code runs on the
 *  runner's page and replays on it from a crewmate's act. env: { runs, sheets (editable), paid (sheet ids already saved on the crewmate's page), rng } */
function txOf(v, env = {}) {
  const d = v.d, s = d.s || 0, cyc = d.cycle || 0, fields = {}, said = [], changed = new Map(), base = new Map(), paid = new Set((env.paid || []).map(String));
  const mine = (env.sheets || []).filter(K.alive), copies = [...K.crewCopies(v), ...(env.as || []).filter(c => paid.has(String(c?.id)))], pool = () => { const m = new Map(); for (const c of copies) m.set(String(c.id), c); for (const c of mine) m.set(String(c.id), c); return [...m.values()]; };
  const tx = {
    v, d, s, cyc, runs: !!env.runs, rng: env.rng || K.recorder(), fields, said, changed, base, paid, why: '', fight: null, scar: '', atSettle: env.atSettle,
    all: () => pool().map(c => changed.get(String(c.id)) || c),
    who: id => { const k = String(id && typeof id === 'object' ? id.id : id ?? ''); if (!k) return null; return changed.get(k) || pool().find(c => String(c.id) === k) || null; },
    change: c2 => { const k = String(c2.id); if (!base.has(k)) base.set(k, pool().find(c => String(c.id) === k) || c2); changed.set(k, c2); },
    charge: (c, cost) => { const c0 = tx.who(c) || c; if (!paid.has(String(c0.id))) for (const [k, n] of Object.entries(cost)) if (n && (Number(c0[k]) || 0) < n) return `${c0.name || 'They'} need${c0.name ? 's' : ''} ${n} ${WORD[k] || k}.`;
      const c2 = { ...c0 }; for (const [k, n] of Object.entries(cost)) if (n) c2[k] = Math.max(0, (Number(c2[k]) || 0) - n); tx.change(c2); return ''; },
    ship: () => fields.ship || d.ship || {},
    give: (e, c) => { const c0 = c ? tx.who(c) || c : null, g = K.give(e, c0, tx.ship(), tx.rng); if (c0 && g.c) tx.change(g.c); if (g.ship && JSON.stringify(g.ship) !== JSON.stringify(tx.ship())) fields.ship = g.ship;
      for (const [k, n] of Object.entries(g.pool)) { if (k === 'vyen') tx.story('sea-of-neon', { vyen: Math.max(0, (tx.st('sea-of-neon')?.vyen || 0) + n) }); if (k === 'hearts') tx.story('vapor-space-3000', { hearts: Math.max(0, (tx.st('vapor-space-3000')?.hearts || 0) + n) }); }
      return `${g.text}${g.missed?.length ? ` (not taken: ${g.missed.join(', ')})` : ''}`; },
    hexes: () => fields.hexes || d.hexes || {},
    place: (n, entry) => { fields.hexes = { ...tx.hexes(), [key(s, n)]: entry }; },
    pin: (n, text) => { const k = key(s, n), p = fields.pins || d.pins || {}; if ((p[k] || []).some(x => x.text === text)) return; fields.pins = { ...p, [k]: [...(p[k] || []), { text, by: '' }] }; },
    st: id => (fields.stories || d.stories || {})[id],
    story: (id, patch) => { const all = fields.stories || d.stories || {}; fields.stories = { ...all, [id]: { ...(all[id] || {}), ...patch } }; },
    quest: (text, done = false) => { const q = fields.quests || d.quests || [], t = String(text).slice(0, 300), i = q.findIndex(x => x.text === t || (done && x.text.startsWith(t)));
      fields.quests = i >= 0 ? q.map((x, j) => (j === i ? { ...x, done: done || x.done } : x)) : [...q, { id: newId(), text: t, by: '', at: Date.now(), done }]; },
    questDone: text => { const q = fields.quests || d.quests || []; fields.quests = q.map(x => (x.text === String(text).slice(0, 300) ? { ...x, done: true } : x)); },
    get: k => (k in fields ? fields[k] : d[k]), set: (k, val) => { fields[k] = val; },
    mark: (k, rec) => { fields.exdone = { ...(tx.get('exdone') || {}), [k]: { ...rec, at: Date.now() } }; },
    say: t => { if (t) said.push(t); return true; }, no: why => { tx.why = why; return true; },
    startFight: (refs, k) => { tx.fight = { refs, key: k }; },
  };
  return tx;
}
const hereEntry = tx => tx.hexes()[key(tx.s, tx.d.at || 0)];
/** Runs one button (o: { k, … }) in tx: true when it's this file's, with tx holding what changes, or tx.why. */
function runOp(tx, o) {
  const d = tx.d, s = tx.s, cyc = tx.cyc, walk = (id, w) => tx.set('walk', { ...(tx.get('walk') || {}), [id]: w });
  switch (o.k) {
    case 'anomaly': {
      if (d.anomaly?.c === cyc) return tx.no('This cycle’s Anomaly has been rolled already.');
      { let ok = true; try { ok = typeof BN.bannerStepsDone !== 'function' || BN.bannerStepsDone(tx.v); } catch { ok = true; } if (!ok) return tx.no('First finish your faction’s Banner steps for this cycle (the Banner panel), then roll the Anomaly.'); } if (!Number(o.dest)) return tx.no('First pick the hex you mean to go to.');
      const r = anomalyRoll(tx.v, anomalyConditions(tx.v, { sheets: tx.all(), dest: Number(o.dest), cond: o.cond || {} }), tx.rng); if (!r) return tx.no('The Anomaly tables aren’t in your books.');
      Object.assign(tx.fields, r.fields); return tx.say(r.text); }
    case 'feel': { const a = d.anomaly, t = yesNo(); if (!a?.feeling) return tx.no('There’s no feeling to ask about.'); if (a.ask) return tx.no('The Oracle has answered already.'); if (!t) return tx.no('The Oracle isn’t in your books.');
      const r = onTable(t, [], tx.rng); tx.set('anomaly', { ...a, ask: { n: r.n, name: r.row?.name || '' } }); return tx.say(`The Oracle, asked “Do we feel ${String(a.name).toLowerCase()}?”: ${r.n}, ${r.row?.name || ''}.`); }
    case 'signal': {
      if (d.genesis) return tx.no('The signal has been picked up already.');
      const t = ruleText('minimas-v-signal'), m = /\*\*(\d+) tiles? (north-east|north-west|south-east|south-west|north|south)\*\*/i.exec(t), dir = m ? { north: 'N', south: 'S', 'north-east': 'NE', 'north-west': 'NW', 'south-east': 'SE', 'south-west': 'SW' }[m[2].toLowerCase()] : '';
      const type = typeOf(tx.v, s), free = n => n && !tx.hexes()[key(s, n)] && !(type?.barriers || []).includes(n) && !isBase(tx.v, s, n);
      let n = dir ? toward(d.at || 0, dir, Number(m[1])) : 0; if (!free(n)) n = closest(n || d.at || 0, free); if (!n) return tx.no('There’s no free tile for it.');
      const name = (rule('minimas-v-signal')?.title || 'The signal').slice(0, 40);
      tx.set('genesis', { s, n, c: cyc }); tx.place(n, { name, kind: 'planet', placed: true, genesis: true, cycle: cyc, at: Date.now() }); return tx.say(`A signal: ${name}, on hex ${n}.`); }
    case 'atlput': { const a = d.atlantis, n = Number(o.n); if (!a?.pick) return tx.no('The Atlantis isn’t waiting for a tile.'); if (a.n) return tx.no('Its tile is chosen already.');
      if (!atlantisTiles(tx.v).includes(n)) return tx.no('Pick a Middle Ring tile that isn’t a Settlement, Base or Barrier.'); const name = bookTitle('atlantis-millennium').slice(0, 40);
      tx.set('atlantis', { s: a.s, n, c: cyc }); fields(tx).hexes = { ...tx.hexes(), [key(a.s, n)]: { name, kind: 'event', placed: true, atlantis: true, cycle: cyc, at: Date.now() } }; return tx.say(`The ${name} warped in on hex ${n}.`); }
    case 'atlgone': { const a = d.atlantis; if (!a?.n) return tx.no('The Atlantis isn’t on the map.'); const last = (get('tables', 'atlantis-sectors')?.rows || []).length - 1;
      if (!tx.runs && !K.fightWon(tx.v, `x:walk:atlantis:${last}`)) return tx.no('Win the fight first.');
      tx.set('atlantis', { ...a, gone: true }); walk('atlantis', { ...(d.walk?.atlantis || {}), out: true }); fields(tx).hexes = { ...tx.hexes(), [key(a.s, a.n)]: { name: 'Empty space', kind: 'event', placed: true, site: true, cycle: cyc, at: Date.now() } };
      return tx.say(`The ${bookTitle('atlantis-millennium')} is beaten and vanishes: its tile is empty space.`); }
    case 'walkin': { const id = o.id, p = PLACES[id], where = p?.where(d), w = d.walk?.[id]; if (!where) return tx.no('It isn’t on the map.'); if (where.s !== s || where.n !== d.at) return tx.no(`Fly to hex ${where.n} first.`);
      walk(id, { ...(w || {}), at: 0, out: false, seen: { ...(w?.seen || {}), 0: true }, took: { ...(w?.took || {}) } }); return tx.say(`The crew went into the ${placeTitle(id)}: ${get('tables', p.table)?.rows?.[0]?.name || ''}.`); }
    case 'walkout': { const id = o.id, w = d.walk?.[id]; if (!w) return tx.no('The crew isn’t inside.'); if (w.at !== 0) return tx.no('Leave from the way in.'); walk(id, { ...w, out: true }); return tx.say('The crew went back to the ship.'); }
    case 'go': { const id = o.id, j = Number(o.j), w = d.walk?.[id], t = get('tables', PLACES[id]?.table); if (!w || w.out || !t?.rows[j]) return tx.no('The crew isn’t inside.');
      if (!placeLinks(PLACES[id], w.at, { vent: w.vent }).includes(j)) return tx.no('No corridor leads there from here.');
      walk(id, { ...w, at: j, seen: { ...(w.seen || {}), [j]: true } }); return tx.say(`${t.rows[j].name || ''}.`); }
    case 'done': { const id = o.id, w = d.walk?.[id]; if (!w) return tx.no('The crew isn’t inside.'); walk(id, { ...w, took: { ...(w.took || {}), [w.at]: true } }); return tx.say(`Done with ${get('tables', PLACES[id].table)?.rows?.[w.at]?.name || 'it'}.`); }
    case 'vent': { const c = tx.who(o.who); if (!c) return tx.no('Pick who tries.'); const st = statOf(c, 'gra'), r = challenge(st, 0, 'fail', tx.rng);
      if (r.win) walk('genesis', { ...(d.walk?.genesis || {}), vent: true }); return tx.say(`${c.name || 'A Spacefarer'} tried the vent: GRACE ${r.a} + ${st} against ${r.b}: ${r.win ? 'success, the vents are open to the crew' : 'failure, they stay in the room'}.`); }
    case 'row': return rowOp(tx, o);
    case 'buy': return buyOp(tx, o);
    // the Cybersphere
    case 'cyin': {
      const c = tx.who(o.who), t = get('tables', 'cybersphere-network'), cy = d.cyber; if (!c) return tx.no('Pick who logs in.');
      if (!(tx.atSettle ?? isSettle(hereEntry(tx)))) return tx.no('Log in at a Settlement’s terminal.'); if (cy?.net) return tx.no('The crew is in the network already.'); if (cy?.c === cyc) return tx.no('Once a cycle: the crew has been in the network this cycle.');
      const cost = ruleNum('cybersphere', /spend (\d+) Energy/i, 0) + (scarMarks(c)?.corrupted ? 1 : 0); if (!t) return tx.no('The network table isn’t in your books.');
      const r = onTable(t, [], tx.rng), nid = /`?(net-\d+)`?/.exec(r.row?.text || '')?.[1], net = netOf(nid) || (AP.nets || [])[r.at]; if (!net) return tx.no('The network maps aren’t in your books.');
      const why = tx.charge(c, { energy: cost }); if (why) return tx.no(why);
      tx.set('cyber', { net: net.id, at: '', in: '', clock: 0, seen: {}, got: {}, vis: {}, c: cyc, who: c.id }); return tx.say(`${c.name || 'A Spacefarer'} logged into the Cybersphere (${cost} Energy): ${net.name}.`); }
    case 'cygo': {
      const cy = d.cyber, net = netOf(cy?.net), node = (net?.nodes || []).find(z => z.id === o.node); if (!node) return tx.no('Not in the network.'); const max = CLOCK();
      if (d.fight?.on && !d.fight.sim) return tx.no('Finish the fight first.');
      if (!cy.at) { if (node.kind !== 'port') return tx.no('Start at an Access Port.'); tx.set('cyber', { ...cy, at: node.id, in: node.id, show: null, pend: null, vis: { ...(cy.vis || {}), [node.id]: 1 } }); return tx.say('Logged in at an Access Port.'); }
      if (!linked(net, cy.at).includes(node.id)) return tx.no('That isn’t linked to where you are.');
      // the book marks one cell per move to a NEW tile (and whenever an event says CLOCK +1): walking back over explored tiles is free
      const seen = { ...(cy.seen || {}) }, got = { ...(cy.got || {}) }, vis = { ...(cy.vis || {}), ...(cy.in ? { [cy.in]: 1 } : {}), ...Object.fromEntries(Object.keys(cy.seen || {}).map(k2 => [k2, 1])), ...Object.fromEntries(Object.keys(cy.got || {}).map(k2 => [k2, 1])) }, isNew = !vis[node.id]; vis[node.id] = 1;
      let clock = cy.clock + (isNew ? 1 : 0), show = null, pend = null, text = `Moved to a${node.kind === 'port' ? 'n Access Port' : node.kind === 'node' ? ' Matrix Node' : ' Tile'} (${isNew ? '' : 'explored already, no mark: '}Memory Clock ${clock}/${max}).`;
      if (node.kind === 'normal' && seen[node.id] === undefined) { const t = get('tables', 'cybersphere-encounters'), r = t ? onTable(t, [], tx.rng) : null; if (r) { seen[node.id] = r.at; show = { table: t.id, at: r.at }; const ev = cyEvent(tx, r.row, tx.who(cy.who)); clock = Math.max(0, clock + ev.ck); if (ev.rolled) show.rolled = ev.rolled; text += ` ${unlink(r.row?.name || '')}${ev.said ? `: ${ev.said}` : ''}${ev.ck ? ` (Clock ${ev.ck > 0 ? '+' : ''}${ev.ck})` : ''}.`; } }
      if (node.kind === 'node' && !got[node.id]) { const t = get('tables', 'matrix-node-rewards'), r = t ? onTable(t, [], tx.rng) : null; if (r) pend = { node: node.id, at: r.at }; }
      if (max && clock >= max) return wipe(tx, cy, `${text} The Memory Clock is full: memory wiped, an Abyssal Scar.`);
      tx.set('cyber', { ...cy, at: node.id, clock, seen, got, vis, show, pend }); return tx.say(text); }
    case 'cytake': case 'cyskip': {
      const cy = d.cyber, r = get('tables', 'matrix-node-rewards')?.rows?.[cy?.pend?.at]; if (!r) return tx.no('There’s nothing to take.'); const got = { ...(cy.got || {}), [cy.pend.node]: true };
      if (o.k === 'cyskip') { tx.set('cyber', { ...cy, got, pend: null }); return tx.say('Turned down the Matrix Node’s reward.'); }
      const c = tx.who(o.who), ck = Number(/CLOCK\s*\+\s*(\d+)/i.exec(r.text || '')?.[1]) || 0, max = CLOCK(); if (!c) return tx.no('Pick who takes it.');
      const e = fieldEffect(r), alt = choicesIn(r); if (alt.length) e.gear = [alt[Math.min(alt.length - 1, Math.max(0, Number(o.pick) || 0))]];
      e.gear = [...new Set(e.gear)].flatMap(id => Array(gearCount(r.text, id, c)).fill(id));
      const said = tx.give(e, c), clock = cy.clock + ck;
      if (max && clock >= max) return wipe(tx, cy, `${c.name || 'A Spacefarer'} took ${said}; the Memory Clock is full: memory wiped, an Abyssal Scar.`);
      tx.set('cyber', { ...cy, got, pend: null, clock }); return tx.say(`${c.name || 'A Spacefarer'} took ${said || 'the reward'}${ck ? ` (Clock +${ck})` : ''}.`); }
    case 'cyout': { const cy = d.cyber, net = netOf(cy?.net); if (!net) return tx.no('Not in the network.'); if ((net.nodes || []).find(x => x.id === cy.at)?.kind !== 'port' || cy.at === cy.in) return tx.no('Log out through a different Access Port than the one you came in by.');
      tx.set('cyber', { c: cy.c ?? cyc }); return tx.say(`Logged out of the Cybersphere with ${cy.clock || 0} cells of the Memory Clock marked.`); }
    case 'cyclock': { const cy = d.cyber; if (!cy?.net) return tx.no('Not in the network.'); const clock = Math.max(0, cy.clock + (Number(o.by) < 0 ? -1 : 1)), max = CLOCK();
      if (max && clock >= max) return wipe(tx, cy, 'The Memory Clock is full: memory wiped, an Abyssal Scar.'); tx.set('cyber', { ...cy, clock }); return tx.say(`Memory Clock ${clock}/${max}.`); }
    case 'netlink': { const cy = d.cyber, u = unmarkers().find(x => x.g.id === o.g), c = tx.who(o.who); if (!cy?.net) return tx.no('Not in the network.'); if (!u) return tx.no('That doesn’t unmark the clock.'); if (!c || !K.carries(c, u.g.id)) return tx.no(`${c?.name || 'Nobody picked'} has no ${u.g.name}.`);
      const c2 = K.useUp(c, u.g.id); if (!c2) return tx.no(`The ${u.g.name} isn’t in ${c.name || 'their'} inventory.`); tx.change(c2); const clock = Math.max(0, cy.clock - u.n); tx.set('cyber', { ...cy, clock });
      return tx.say(`${c.name || 'A Spacefarer'} used a ${u.g.name}: Memory Clock ${clock}/${CLOCK()}.`); }
    case 'cylost': { const cy = d.cyber; if (!cy?.net) return tx.no('Not in the network.'); const c = tx.who(cy.who), lose = ruleNum('cybersphere', /lose (\d+) Energy/i, 0);
      if (c && lose) tx.change({ ...c, energy: Math.max(0, (Number(c.energy) || 0) - lose) });
      tx.set('cyber', { c: cy.c ?? cyc }); return tx.say(`Lost a fight in the Cybersphere: thrown out of the network${c && lose ? `, ${c.name || 'they'} lost ${lose} Energy` : ''}. No Abyssal Scar for that.`); }
    // the flagships
    case 'flagup': { const f = o.f, to = ruleNum(`flagship-intel-${f}`, /drops to \*\*(-?\d+)\*\*/i, NaN); if (!flagshipOf(f)) return tx.no('There’s no flagship for them.');
      if (Number.isFinite(to)) for (const c of tx.all()) if ((Number(c.favor?.[f]) || 0) > to) tx.change({ ...c, favor: { ...(c.favor || {}), [f]: to } });
      // it appears where the ship is; a flagship never enters the Star, so with the ship at the Star it takes a hex next to it
      // (house rule: the book has no case for it; rule flagship-roaming)
      let at = d.at || 0, star = '';
      if (!at) { const spots = flagSpots(tx.v, f); if (!spots.length) return tx.no('No hex next to the Star can hold it. Alert it when the ship has moved.'); at = spots[roll(`d${spots.length}`, tx.rng).total - 1]; star = ' (the ship is at the Star, which no flagship enters: it waits next to it, a house rule)'; }
      tx.set('flagships', { ...(d.flagships || {}), [f]: { s, n: at, c: cyc } }); return tx.say(`The ${flagshipOf(f)?.name || fname(f)} appeared on hex ${at}${star}${Number.isFinite(to) ? `; Favor with the ${fname(f)} is at most ${to}` : ''}.`); }
    case 'flagmove': { const f = o.f, n = Number(o.n), x = d.flagships?.[f]; if (!x || x.down || x.n === undefined) return tx.no('It isn’t on the map.');      // one left at the Star (hex 0) by an older version can still move off it
      if (!near(x.n).includes(n)) return tx.no('One hex at a time.');
      tx.set('flagships', { ...d.flagships, [f]: { ...x, n } }); return tx.say(`The ${flagshipOf(f)?.name || fname(f)} moved to hex ${n}.`); }
    case 'flagdown': {
      const f = o.f, t = ruleText('flagship-defeated'), set = Number(/set to \*\*(-?\d+)\*\*/i.exec(t)?.[1]), plus = Number(/\*\*\+(\d+) Favor with every other faction\*\*/i.exec(t)?.[1]) || 0; if (!d.flagships?.[f]) return tx.no('It isn’t on the map.');
      for (const c of tx.all()) tx.change({ ...c, favor: Object.fromEntries(FACTIONS.map(g => [g, g === f ? (Number.isFinite(set) ? set : c.favor?.[g] || 0) : (Number(c.favor?.[g]) || 0) + plus])) });
      tx.set('hexes', Object.fromEntries(Object.entries(tx.hexes()).filter(([k2, e]) => !(k2.startsWith(`${s}:`) && rulerOf(e) === f))));
      tx.set('flagships', { ...(d.flagships || {}), [f]: { down: s, c: cyc } }); return tx.say(`The ${flagshipOf(f)?.name || fname(f)} is defeated: the ${fname(f)} fall in this system and their Settlements here are gone.${Number.isFinite(set) ? ` Favor with them: ${set}` : ''}${plus ? `; +${plus} with every other faction` : ''}.`); }
    // Wanted
    case 'wtake': {
      const t = targets(), i = Number(o.i), r = t?.rows?.[i], c = tx.who(o.who), gate = renownGate(); if (!r) return tx.no('Pick a target.'); if (d.wanted?.open) return tx.no('One open contract at a time.'); if (d.wanted?.done?.[i]) return tx.no('That contract is done.');
      if (gate && r.name === gate.name && (d.renown || 0) < gate.n) return tx.no(`${r.name} needs Renown ${gate.n}.`);
      const price = r.costs?.exp || 0; if (price && !c) return tx.no('Pick who pays the EXP.'); if (price) { const why = tx.charge(c, { exp: price }); if (why) return tx.no(why); }
      const rolls = {}; for (const tid of r.then || []) { const tt = get('tables', tid); if (tt) rolls[tid] = onTable(tt, [], tx.rng).at; }
      const spot = Object.entries(rolls).find(([tid]) => /hiding/.test(tid)), where = spot ? unlink(get('tables', spot[0]).rows[spot[1]]?.name || get('tables', spot[0]).rows[spot[1]]?.text || '') : '';
      tx.set('wanted', { ...(d.wanted || {}), open: { target: i, rolls, c: cyc } }); tx.quest(`Wanted: ${r.name}${where ? `, hiding: ${where}` : ''}`); return tx.say(`${c?.name || 'The crew'} took a Wanted Contract on ${r.name}${price ? ` (${price} EXP)` : ''}.`); }
    case 'wpaid': case 'wskip': { const w = d.wanted?.open, r = targets()?.rows?.[w?.target]; if (!r) return tx.no('There’s no open contract.');
      if (o.k === 'wskip') { if (!tx.runs) return tx.no('Only whoever runs the voyage can do that.'); tx.mark(`wanted:${w.target}:caught`, { t: 'caught', ok: true }); tx.set('wanted', { ...d.wanted, caught: w.target }); return tx.say(`${r.name}: counted as caught by the game master, without the fight.`); }
      const c = tx.who(o.who); if (!c) return tx.no('Pick who collects.'); if (!K.fightWon(tx.v, wantedKey(w.target)) && d.wanted?.caught !== w.target) return tx.no('Beat the target first.');
      if (!(tx.atSettle ?? isSettle(hereEntry(tx)))) return tx.no('Deliver the target at a Settlement.');
      const got = tx.give(fieldEffect({ gain: r.gain, favor: r.favor }), c);
      tx.set('wanted', { ...d.wanted, open: null, caught: null, done: { ...(d.wanted.done || {}), [w.target]: true } }); tx.set('renown', (d.renown || 0) + 1); tx.quest(`Wanted: ${r.name}`, true);
      return tx.say(`${r.name} delivered: ${c.name || 'a Spacefarer'} took ${got}. Renown ${(d.renown || 0) + 1}.`); }
    case 'wdrop': { if (!d.wanted?.open) return tx.no('There’s no open contract.'); tx.set('wanted', { ...d.wanted, open: null }); return tx.say('The crew gave up the Wanted Contract.'); }
    case 'tale': return T.taleRun(tx, o);
    case 'tile': { const n = Number(o.n); if ((d.cycle || 0) >= 1) return tx.no('Only before the first cycle.'); if (!n) return tx.no('Pick a tile.'); tx.set('at', n); return tx.say(`The ship starts on hex ${n}.`); }
    default: return false;
  }
}
const fields = tx => tx.fields;
function wipe(tx, cy, text) { tx.set('cyber', { c: cy.c, wiped: { who: cy.who, c: tx.cyc, at: Date.now() } }); tx.scar = cy.who || ''; return tx.say(text); }
/** A part of a book row (row play): checked, done once, kept in d.exdone. */
function rowOp(tx, o) {
  const k = String(o.key || '').slice(0, 120), part = String(o.part || ''), row = K.rowAt(o.src); if (!k || !row) return tx.no('That isn’t in your books.');
  const dk = `${k}:${/^c\d+$/.test(part) ? 'c' : /^u\d+$/.test(part) ? 'pay' : part}`, had = (tx.get('exdone') || {})[dk]; if (had) return tx.no('That’s done already.');
  const c = tx.who(o.who), fk = String(o.fk || `x:${k}`), chose = (tx.get('exdone') || {})[`${k}:c`]?.i;
  const r = K.rowPart(tx.v, row, part, c, { renown: tx.d.renown || 0, rng: tx.rng, fk, chose, noFight: !!o.noFight }); if (r.why) return tx.no(r.why);
  let got = '';
  if (r.use?.gear) { const c2 = K.useUp(c, r.use.gear); if (!c2) return tx.no(`${c.name || 'They'} carr${c.name ? 'ies' : 'y'} no ${get('gear', r.use.gear)?.name || 'such thing'} in the inventory.`); tx.change(c2); }
  else if (r.use?.k && ['serum', 'scraps', 'energy', 'exp'].includes(r.use.k)) { const why = tx.charge(c, { [r.use.k]: r.use.n }); if (why) return tx.no(why); r.e = empty(); }
  if (r.e && !isEmpty(r.e)) got = tx.give(r.e, c);
  tx.mark(dk, { t: [r.text, got].filter(Boolean).join(': '), ok: r.ok, ...(Number.isInteger(r.i) ? { i: r.i } : {}) });
  return tx.say(`${c?.name || 'The crew'}${row.name ? ` (${row.name})` : ''}: ${r.text}${got ? `, ${got}` : ''}.`);
}
/** Where the crew is that sells something its gear's "where" names: the room of the laboratory they're in, the Sea of Neon district and its
 *  places, a Fairy Song Online SPAWN tile (for Digital Hearts). */
function buyPlaces(v) {
  const d = v.d, s = d.s || 0, out = [], w = d.walk?.genesis, gen = d.genesis, son = d.stories?.['sea-of-neon'], vap = d.stories?.['vapor-space-3000'];
  if (w && !w.out && gen?.s === s && gen.n === d.at) out.push(get('tables', PLACES.genesis.table)?.rows?.[w.at]?.name);
  if (son?.place === d.at && (son.s || 0) === s && son.district) { const t = get('tables', son.district); out.push(t?.name, ...(t?.rows || []).map(r => r.name)); }
  if (vap?.in) out.push('SPAWN');
  return out.filter(Boolean).map(x => String(x).toLowerCase());
}
function buyOp(tx, o) {
  const g = get('gear', String(o.g || '')), c = tx.who(o.who); if (!g?.cost) return tx.no('That isn’t for sale.'); if (!c) return tx.no('Pick who buys it.');
  const here = buyPlaces(tx.v), where = String(g.where || '').toLowerCase(), hearts = Number(g.cost.hearts) || 0, vyen = Number(g.cost.vyen) || 0;
  if (!(hearts ? here.includes('spawn') && /spawn/.test(where) : here.some(p => where.includes(p)))) return tx.no(`${g.name} isn’t sold here.`);
  if (hearts) { const h = tx.st('vapor-space-3000')?.hearts || 0; if (h < hearts) return tx.no(`${g.name} costs ${hearts} Digital Heart${hearts > 1 ? 's' : ''}; the crew has ${h}.`); }
  if (vyen) { const y = tx.st('sea-of-neon')?.vyen || 0; if (y < vyen) return tx.no(`${g.name} costs ${vyen} V-Yen; the crew has ${y}.`); }
  const cost = Object.fromEntries(Object.entries(g.cost).filter(([k, n]) => ['serum', 'scraps', 'exp', 'energy'].includes(k) && n)), why = tx.charge(c, cost); if (why) return tx.no(why);
  const c2 = JSON.parse(JSON.stringify(tx.who(c))), put = K.stow(c2, g); if (!put) return tx.no(`${c.name || 'They'} ha${c.name ? 's' : 've'} no room for it.`); tx.change(c2);
  if (hearts) tx.story('vapor-space-3000', { hearts: (tx.st('vapor-space-3000')?.hearts || 0) - hearts }); if (vyen) tx.story('sea-of-neon', { vyen: (tx.st('sea-of-neon')?.vyen || 0) - vyen });
  const paid = [...Object.entries(cost).map(([k, n]) => `${n} ${WORD[k] || k}`), hearts ? `${hearts} Digital Heart${hearts > 1 ? 's' : ''}` : '', vyen ? `${vyen} V-Yen` : ''].filter(Boolean).join(' and ');
  return tx.say(`${c.name || 'A Spacefarer'} bought ${g.name} for ${paid} (${put}).`);
}
/** What a transaction changes on sheets: saved here when this page may (editable), else gifts for the owner's page to collect. */
function settleSheets(tx, editable, save, from = '') {
  const gifts = [], saved = [];
  for (const [id, c2] of tx.changed) { if (tx.paid.has(id)) continue; if (editable.has(id) && save) { save(c2); saved.push(id); } else gifts.push(...K.giftsFor(tx.base.get(id), c2, from)); }
  return { gifts, saved };
}
const lineOf = tx => tx.said.join(' ').slice(0, 1200);
/** Runs a button and does what it changes: whoever runs the voyage puts it (and starts a fight it calls for); a crewmate's page pays from their
 *  own sheet and sends the rest to the ship (ctx.act), with the dice it rolled. ctx: { runs, put, logLine, sheets, saveSheet, toast, act, atSettlement }.
 *  Returns true, or { scar: true, who } when the Memory Clock filled on a sheet this page can change. */
export function exDo(v, o, ctx = {}) {
  const say = (t, bad) => ctx.toast?.(t, bad), runs = !!ctx.runs;
  if (!OPS.has(o.k)) { say('That button isn’t known here.', true); return true; }
  if (!runs && v.d.mode === 'gm' && GM_ONLY.has(o.k)) { say('Only the game master can do that.', true); return true; }
  if (!runs && !ctx.act) { say('Only whoever runs the voyage can do that here.', true); return true; }
  const rng = K.recorder(), tx = txOf(v, { runs, sheets: ctx.sheets, rng, atSettle: o.k === 'cyin' && ctx.atSettlement !== undefined ? !!ctx.atSettlement || !!o.terminal : undefined });
  runOp(tx, o); if (tx.why) { say(tx.why, true); return 'no'; }      // refused: the button stays pressable
  const editable = new Set((ctx.sheets || []).map(c => String(c.id))), st = settleSheets(tx, editable, ctx.saveSheet, '');
  if (runs) {
    const after = { ...v, d: { ...v.d, ...tx.fields } };
    ctx.put({ ...tx.fields, ...(st.gifts.length ? { gifts: [...(v.d.gifts || []), ...st.gifts].slice(-300) } : {}), ...(tx.fight && !(v.d.fight?.on && !v.d.fight.sim) ? { fight: newFight(after, tx.fight.refs, fightCrew(v, ctx.sheets), { key: tx.fight.key }) } : {}), ...(tx.said.length ? { log: (ctx.logLine || ((v2, t2) => [...(v2.d.log || []), { c: v2.d.cycle || 0, s: v2.d.s || 0, h: v2.d.at || 0, text: t2, at: Date.now() }].slice(-400)))(v, lineOf(tx)) } : {}) });
  } else {
    ctx.act({ op: 'ex', ...o, rolls: rng.log, paid: st.saved, as: st.saved.map(id => snap(tx.base.get(id))).filter(Boolean) }, lineOf(tx)); say('Sent to the ship.');
  }
  if (tx.scar && editable.has(String(tx.scar)) && runs) return { scar: true, who: tx.scar };
  return true;
}
/** What the runner's page needs of a crewmate's own sheet to replay their button the same way (the sheet as it was before it). */
const SNAP = ['id', 'name', 'stats', 'favor', 'inv', 'cyber', 'memory', 'skills', 'energy', 'exp', 'serum', 'scraps', 'hp', 'hpLoss', 'hyper', 'joined', 'role', 'origin', 'scars', 'scarList', 'state'];
const snap = c => (c ? Object.fromEntries(SNAP.filter(k => c[k] !== undefined).map(k => [k, c[k]])) : null);
const fightCrew = (v, sheets) => { const m = new Map(); for (const c of K.crewCopies(v)) m.set(String(c.id), c); for (const c of (sheets || []).filter(K.alive)) m.set(String(c.id), c); return [...m.values()]; };
/** On the runner's page: a crewmate's expansion button (o.op 'ex'), replayed with their dice. Their own sheet was paid on their page (o.paid);
 *  any other sheet it changes gets a gift. → { fields, ship, text, gifts } or null when it isn't one. */
export function applyAct(v, o, { who = '', from = '' } = {}) {
  if (!o || o.op !== 'ex' || !OPS.has(o.k)) return null; const name = who || 'A crewmate';
  if (v.d.mode === 'gm' && GM_ONLY.has(o.k)) return { fields: {}, text: `${name} pressed a game master’s button: nothing changed.` };
  const as = (Array.isArray(o.as) ? o.as : []).slice(0, 6).filter(c => c && typeof c === 'object' && c.id).map(c => ({ inv: [], cyber: [], memory: [], favor: {}, stats: {}, ...snap(c) }));
  const tx = txOf(v, { runs: false, paid: o.paid, rng: K.recorder(o.rolls), as });
  if (!runOp(tx, o)) return null;
  if (tx.why) return { fields: {}, text: `${name} tried, but: ${tx.why}` };
  const st = settleSheets(tx, new Set(), null, from), { ship, ...rest } = tx.fields;
  return { fields: { ...rest, ...(st.gifts.length ? { gifts: [...(v.d.gifts || []), ...st.gifts].slice(-300) } : {}) }, ...(ship ? { ship } : {}), gifts: st.gifts, text: `${name}: ${lineOf(tx)}` };
}

// ------------------------------------------------------------------ clicks and changes
const pickIn = (btn, name) => (btn.closest?.('.ap-gain, .ap-add, .ap-choices, .ap-rollbar, p, li') || btn).querySelector?.(`[data-ex-${name}]`) || (btn.closest?.('.ap-anomaly, .ap-walk, .ap-cyber, .ap-flags, .ap-wanted, .ap-story, .ap-panel') || btn.ownerDocument)?.querySelector?.(`[data-ex-${name}]`);
const two = (btn, label) => { if (btn.dataset.exArmed) return true; btn.dataset.exArmed = '1'; btn.textContent = label; btn.classList.add('danger'); return false; };
const parse = s => { try { const o = JSON.parse(s); return o && typeof o === 'object' ? o : null; } catch { return null; } };
/** Handles a click on a data-ex-… button (all of this file's panels and tales.js). ctx: { put, logLine(v, text), runs, sheets, saveSheet(c), toast,
 *  atSettlement, act(op, said) }. Returns false when it isn't ours, true when handled, or { scar: true, who } when the Memory Clock filled (run the scar). */
export function expandClick(btn, v, ctx = {}) {
  const x = btn?.dataset || {}; if (!Object.keys(x).some(k2 => /^ex[A-Z]/.test(k2))) return false;
  const d = v.d, say = (t, bad) => ctx.toast?.(t, bad), who = () => pickIn(btn, 'who')?.value || '';
  // a lost Cybersphere fight's "End it" (fight.js ends the fight itself): thrown out of the network, the Energy the rule names; no scar
  if (x.exCylost !== undefined) { if (d.cyber?.net) exDo(v, { k: 'cylost' }, ctx); return true; }
  // a fight a story or room calls for: started here by whoever runs the voyage, else asked of the ship
  if (x.exFight !== undefined) { const f = parse(x.exFight); if (!f?.refs?.length) return true; if (d.fight?.on && !d.fight.sim) { say('A fight is on already.', true); return true; }
    const refs = f.refs.filter(r => typeof r === 'string' && (get('enemies', r) || get('ships', r))).slice(0, 20); if (!refs.length) { say('Those foes aren’t in your books.', true); return true; }
    if (ctx.runs) { btn.disabled = true; ctx.put({ fight: newFight(v, refs, fightCrew(v, ctx.sheets), { key: String(f.key || '').slice(0, 120) || undefined, ...(f.sim ? { sim: true } : {}) }) }); return true; }
    if (!ctx.act) { say('Only whoever runs the voyage can start it.', true); return true; }
    btn.disabled = true; ctx.act({ op: 'fight', do: 'start', refs, key: String(f.key || '').slice(0, 120), ...(f.sim ? { sim: true } : {}) }, f.sim ? 'Started a Combat Sim.' : 'Started a fight.'); say('Sent to the ship: the fight starts there.'); return true; }
  if (x.exWrandom !== undefined) { const t = targets(), sel = pickIn(btn, 'wtarget'); if (!t || !sel) return true; const r = onTable(t, Object.keys(d.wanted?.done || {}).map(Number)), ok = [...sel.options].some(o => Number(o.value) === r.at);
    if (ok) sel.value = String(r.at); say(ok ? `Rolled ${r.n}: ${r.row?.name}.` : `Rolled ${r.n}: that target can’t be taken yet. Pick one.`); return true; }
  let o = null;
  if (x.exAnomaly !== undefined) { const box = btn.closest?.('.ap-anomaly'), t = { ...(local.get(v.id) || {}) }; if (box) { t.dest = Number(box.querySelector('[data-ex-dest]')?.value) || 0; for (const i of box.querySelectorAll('[data-ex-cond]')) t[i.dataset.exCond] = i.checked; } local.set(v.id, t);
    o = { k: 'anomaly', dest: t.dest, cond: Object.fromEntries(Object.entries(t).filter(([k2]) => k2 !== 'dest')) }; }
  else if (x.exRow !== undefined) { const r = parse(x.exRow); if (!r) return true; o = { k: 'row', key: r.key, src: r.src, part: r.part, fk: r.fk, who: who() }; }
  else if (x.exBuy !== undefined) o = { k: 'buy', g: x.exBuy, who: who() };
  else if (x.exTale !== undefined) { const r = parse(x.exTale); if (!r) return true; o = { k: 'tale', ...r, who: who(), n: r.do === 'place' && r.id === 'sea-of-neon' ? Number(pickIn(btn, 'neonhex')?.value) || 0 : r.n }; }
  else if (x.exTile !== undefined) o = { k: 'tile', n: Number(x.exTile) };
  else if (x.exOp !== undefined) { const r = parse(x.exOp); if (!r?.k) return true; o = { ...r };
    if (['cyin', 'cytake', 'netlink', 'wtake', 'wpaid'].includes(o.k)) o.who = who(); if (o.k === 'vent') o.who = pickIn(btn, 'ventwho')?.value || '';
    if (o.k === 'wtake') o.i = Number(pickIn(btn, 'wtarget')?.value); if (o.k === 'atlput') o.n = Number(pickIn(btn, 'atlhex')?.value) || 0;
    if (o.k === 'flagmove') o.n = Number(btn.parentElement?.querySelector?.(`[data-ex-flagto="${o.f}"]`)?.value || pickIn(btn, `flagto="${o.f}"`)?.value) || 0;
    if (['flagdown', 'atlgone', 'wdrop'].includes(o.k) && !two(btn, o.k === 'flagdown' ? `Really? The ${fname(o.f)} fall` : o.k === 'wdrop' ? 'Really give it up?' : 'Really? The station vanishes')) return true; }
  if (!o) return true;
  const r = exDo(v, o, ctx); if (btn && r && r !== 'no') btn.disabled = true; return r === 'no' ? true : r;
}
/** Handles a change on a data-ex-… field: the ticks beside the Anomaly Roll. True when handled. */
export function expandChange(el, v, ctx = {}) {
  const x = el?.dataset || {}; if (!Object.keys(x).some(k2 => /^ex[A-Z]/.test(k2))) return false;
  if (x.exCond !== undefined || x.exDest !== undefined) { const t = { ...(local.get(v.id) || {}) }; if (x.exCond !== undefined) t[x.exCond] = el.checked; else t.dest = Number(el.value) || 0; local.set(v.id, t); ctx.draw?.(); return true; }
  return true;
}
/** For the market: may a buyer log into the Cybersphere from this Settlement now (nobody in it, not this cycle)? '' or why not. */
export function cyberProblem(v) {
  const cy = v?.d?.cyber; if (!rule('cybersphere')) return 'The Cybersphere isn’t in your books.'; if (cy?.net) return 'The crew is in the network already.'; if (cy?.c === (v.d.cycle || 0)) return 'Once a cycle: the crew has been in the network this cycle.'; return '';
}
