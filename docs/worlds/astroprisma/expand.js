// The expansions in a voyage: which books are on (per voyage), and what each one makes happen, as steps you can play rather than tables
// to read. Exo-Anomaly's roll at the end of a cycle (its conditions, one roll a cycle, kept and logged); the Atlantis that appears once the
// map is done, and the walk through its sectors; the Minimas-V signal and the laboratories' rooms; the Cybersphere (network, Memory Clock,
// Energy); the fan flagships on the map (alerted, roaming, defeated); Wanted contracts and Renown; a "Start this story" for the story books.
// Everything the books set is read from the packs at run time (tables, rules, the numbers in rule texts): nothing from the books is here.
// Functions take the voyage v and return HTML, or the fields for the lead's put(). Saved on the voyage: d.books (ids on), d.booksKnown,
// d.anomaly, d.walk { book: { at, seen, took } }, d.cyber, d.flagships { faction: { s, n, c } | { down: s } }, d.atlantis, d.genesis,
// d.stories { book: { step } }, d.wanted, d.renown. All objects keyed by id, so two devices' changes merge.
import { esc } from '../../js/shared/text.js';
import { AP, get, md, FACTIONS } from './data.js';
import { onTable, roll, challenge } from './dice.js';
import { hexes, near, ringOf, toward } from './map.js';
import { rulerOf } from './art.js';
import { fightChoices } from './fight.js';
import { fieldEffect, applyEffect, effectText, isEmpty, scarMarks } from './effects.js';
import { typeOf, mapDone, isBase } from './campaign.js';

const key = (s, n) => `${s}:${n}`;
const fname = f => get('factions', f)?.name || f;
const tcase = s => (/[a-z]/.test(s || '') ? s : String(s || '').split(' ').map(w => (/^[IVX]+$/.test(w) ? w : w.toLowerCase().replace(/(^|[/-])(\w)/g, (m, a, b) => a + b.toUpperCase()))).join(' '));      // a title in capitals, as words (Roman numerals stay)
const bookTitle = id => tcase(AP.books.find(b => b.id === id)?.name || '');
const rule = id => get('rules', id);
const ruleText = id => rule(id)?.text || '';
const ruleNum = (id, re, or = 0) => { const m = re.exec(ruleText(id)); return m ? Number(m[1]) : or; };
const ruleLink = (id, label) => (rule(id) ? `<a href="#/ap/rules/${id}">${esc(label || rule(id).title)}</a>` : '');
const unlink = t => String(t || '').replace(/\[\[[a-z]:([^\]|]+)(\|([^\]]*))?\]\]/g, (m, id, b, l) => l || get('enemies', id)?.name || get('ships', id)?.name || get('gear', id)?.name || get('tables', id)?.name || get('rules', id)?.title || id).replace(/\*\*/g, '');
const opts = (list, at, none) => `${none !== undefined ? `<option value="">${esc(none)}</option>` : ''}${list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(at) ? 'selected' : ''}>${esc(l)}</option>`).join('')}`;
const whoSel = (sheets, name = 'who') => (sheets?.length ? `<select data-ex-${name} aria-label="Who">${opts(sheets.map(c => [c.id, c.name || 'A Spacefarer']))}</select>` : '<span class="hint">(no Spacefarer of yours aboard)</span>');
const fightBtn = (refs, n, label = 'Start the fight') => (refs?.length ? `<button type="button" class="btn small primary" data-fight='${esc(JSON.stringify(refs))}' data-fhex="${n}">${esc(label)}</button>` : '');
const rollBtn = ids => (ids || []).map(id => get('tables', id)).filter(Boolean).map(t => `<button type="button" class="btn small" data-again="${t.id}">Roll: ${esc(t.name)}</button>`).join('');
const seenOf = (v, s, hx = v.d.hexes) => Object.fromEntries(Object.entries(hx || {}).filter(([k]) => k.startsWith(`${s}:`)).map(([k, e]) => [Number(k.split(':')[1]), e]));

// ------------------------------------------------------------------ which books are on
const PLAY = ['rules', 'tables', 'enemies', 'ships', 'gear', 'origins', 'roles', 'services', 'systems'];
/** The expansion books this person has that add something to play (art-only packs aren't listed). */
export const expansionBooks = () => AP.books.filter(b => b.id !== 'core' && PLAY.some(k => AP[k].some(x => x.src === b.id)));
/** The books on for this voyage: d.books (the ids on); a book bought after the list was saved (not in d.booksKnown) is on. */
export function expansions(v) {
  const all = expansionBooks().map(b => b.id), d = v?.d || {};
  return Array.isArray(d.books) ? all.filter(id => d.books.includes(id) || !(d.booksKnown || []).includes(id)) : all;
}
/** Is a pack entry's book on for this voyage (core and unknown books always are)? For filtering tables, rows, gear: bookOn(v, x.src). */
export const bookOn = (v, src) => !src || src === 'core' || !expansionBooks().some(b => b.id === src) || expansions(v).includes(src);
const on = (v, id) => expansions(v).includes(id);
/** The switches, for whoever runs the voyage (others see the list). */
export function expansionToggles(v, runs) {
  const list = expansionBooks(), now = expansions(v); if (!list.length) return '';
  return `<details class="ap-expand"><summary>Expansions in this voyage <small>${now.length} of ${list.length} on</small></summary><ul class="ap-books">${list.map(b => `<li><label class="tick"><input type="checkbox" data-ex-book="${esc(b.id)}" ${now.includes(b.id) ? 'checked' : ''} ${runs ? '' : 'disabled'}> ${esc(tcase(b.name))}${b.short ? ` <small>${esc(b.short)}</small>` : ''}</label></li>`).join('')}</ul>
    <p class="hint">A book switched off adds nothing to this voyage: no rolls, places or stories from it.</p></details>`;
}
/** Fields for a new voyage: every expansion on. */
export function onStart() { const all = expansionBooks().map(b => b.id); return { books: all, booksKnown: all }; }

// ------------------------------------------------------------------ moving: what an expansion makes happen
const settlementsOf = (seen, f) => Object.entries(seen).filter(([, e]) => e && !e.hidden && (rulerOf(e) || e.kind === 'settlement') && (!f || rulerOf(e) === f));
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
/** After the ship moved to hex n of system s (v: the voyage before the move; hx: the hexes after the Exploration Roll; o.entry: what is really
 *  there, for a game master's voyage; o.sheets: the Spacefarers aboard). { fields, text, fight: { refs, n } | null, unexplore: 's:n' | '' }. */
export function onMove(v, s, n, hx = v.d.hexes, o = {}) {
  const d = v.d, fields = {}, said = [], k = key(s, n), entry = o.entry || hx?.[k], cyc = (d.cycle || 0) + 1; let fight = null, unexplore = '';
  // Atlantis Millennium: once every tile is explored (once a game, the first system to be finished)
  if (on(v, 'atlantis-millennium') && get('tables', 'atlantis-sectors') && !d.atlantis && mapDone({ ...v, d: { ...d, hexes: hx } }, s).done) {
    fields.atlantis = { s, pick: true, c: cyc }; said.push(`The ${bookTitle('atlantis-millennium')} appears in the Middle Ring: choose the tile it takes over (not a Settlement).`); }
  if (d.atlantis?.n === n && d.atlantis.s === s && !d.atlantis.gone) said.push(`The ship is at the ${bookTitle('atlantis-millennium')}: go in from its panel.`);
  if (d.genesis?.n === n && d.genesis.s === s) said.push(`The ship is at ${rule('minimas-v-signal')?.title || 'the signal'}: the laboratories are open on its panel.`);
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
      const r = onTable(at, [], o.rng);
      if (r.at > 0) { flags[f] = { s, n, c: cyc }; moved = true; unexplore = k; fight = { refs: [flagshipOf(f)?.id].filter(Boolean), n }; said.push(`Flagship alert check for the ${fname(f)}: ${r.n}. The hex counts as unexplored, and the ${flagshipOf(f)?.name || 'flagship'} ${out ? 'moves in' : 'is alerted'}: the fight begins.`); }
      else { const t = get('tables', hostile.table), i = t.rows.findIndex(x => String(x.roll) === String(r.n)); said.push(`Flagship alert check for the ${fname(f)}: ${r.n}, no flagship. Play ${t.name} for ${r.n}${i >= 0 && t.rows[i].name ? `: ${t.rows[i].name}` : ''}.`); }
    }
  }
  if (moved) fields.flagships = flags;
  // arriving at a Settlement: Wanted's hunters, and the Cloud IX letter
  const settle = entry && (entry.kind === 'settlement' || rulerOf(entry));
  if (settle && on(v, 'wanted') && (d.renown || 0) >= 1 && get('tables', 'wanted-ambush')) {
    const need = ruleNum('renown', /On \*\*(\d+) or more\*\*/i, 0), r = roll('d10', o.rng), tot = r.total + (d.renown || 0);
    if (need && tot >= need) { const a = onTable(get('tables', 'wanted-ambush'), [], o.rng); said.push(`A hunter is after the crew (d10 ${r.total} + Renown ${d.renown} = ${tot}): ${unlink(a.row?.name || a.row?.text || '')}.`); if (!fight && a.row?.fight?.length) fight = { refs: fightChoices(a.row)[0]?.refs || a.row.fight, n }; }
  }
  if (settle && on(v, 'cloud-ix-casino') && !d.stories?.['cloud-ix-casino'] && storySteps('cloud-ix-casino').length) {
    fields.stories = { ...(d.stories || {}), 'cloud-ix-casino': { step: 0, c: cyc } }; said.push(`A letter waits at the Settlement: ${bookTitle('cloud-ix-casino')} begins. The story is on the expansions panel.`); }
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
const local = new Map();      // the ticks beside the roll, kept on this device until the roll
/** What the conditions are now: found out where the voyage knows, else from the ticks. o: { sheets, dest } */
export function anomalyConditions(v, o = {}) {
  const d = v.d, s = d.s || 0, here = d.hexes?.[key(s, d.at || 0)], tick = local.get(v.id) || {}, dest = Number(o.dest ?? tick.dest) || 0, there = dest ? d.hexes?.[key(s, dest)] : null;
  const col = anomalyColumn(v), few = Number(/(\d+)/.exec(col?.rows?.find(r => condOf(r) === 'fewSettle')?.name || '')?.[1]) || 0, found = settlementsOf(seenOf(v, s)).length;
  const auto = { fought: !!(here?.fought && (here.cycle === d.cycle || d.fight?.key === key(s, d.at))), gained: (d.ship?.crew || []).some(x => x.c === d.cycle), noMember: o.sheets ? !o.sheets.some(c => c.joined) : false, noRolls: false };
  return { ...auto, ...Object.fromEntries(Object.entries(tick).filter(([k2]) => k2 in auto)), dest, reHex: !!there, reSettle: !!there && (there.kind === 'settlement' || !!rulerOf(there)), fewSettle: few ? found < few : false, mood: true };
}
/** The Anomaly Roll: d6 for the column, lowered by 1 until a condition is met (0: the feelings table), then d6 on the column's table.
 *  { anomaly, fields: { anomaly, hexes? }, text }. The under-5 column also places the radio signal's Settlement. */
export function anomalyRoll(v, cond, rng) {
  const d = v.d, s = d.s || 0, col = anomalyColumn(v); if (!col) return null;
  const first = onTable(col, [], rng); let i = first.at; const went = [];
  while (i >= 0 && !cond[condOf(col.rows[i])]) { went.push(col.rows[i].name); i--; }
  const base = { c: d.cycle || 0, s, dest: cond.dest || 0, col: i + 1, colName: i >= 0 ? col.rows[i].name : '', first: first.n, at: Date.now() };
  let anomaly, fields = {};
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
/** At the end of cycle c: the Anomaly Roll (once a cycle; the one rolled stays, and is in the journal), for whoever runs the voyage. o: { sheets } */
export function endOfCycleHtml(v, c = v.d.cycle || 0, runs = false, o = {}) {
  if (!on(v, 'exo-anomaly') || !anomalyColumn(v)) return '';
  const d = v.d, a = d.anomaly, now = a && a.c === c, live = a && a.c === c - 1, row = r => (r ? `<p><b>${esc(r.feeling ? `A feeling: ${r.name}` : r.name)}</b>${r.colName ? ` <small>${esc(r.colName)}</small>` : ''}</p>${md(r.text || '')}${r.feeling ? '<p><button type="button" class="btn small" data-oracle="ask">Ask the Oracle</button></p>' : ''}${/happens now/i.test(r.text || '') ? '<p class="warn">This happens now, in the cycle you’re in.</p>' : ''}` : '');
  const lvl = scaled(c + 1), cond = anomalyConditions(v, o), dests = near(d.at || 0).filter(n => !(typeOf(v, d.s || 0)?.barriers || []).includes(n));
  const col = anomalyColumn(v), needs = [...new Set((col?.rows || []).map(condOf))].filter(k2 => CONDTEXT[k2]);
  return `<div class="ap-anomaly"><h3>${esc(bookTitle('exo-anomaly'))}: the Anomaly Roll ${ruleLink('anomaly-rolls', 'How it works')}</h3>
    ${live ? `<div class="ap-anomnow"><p class="hint">In effect this cycle:</p>${row(a)}</div>` : ''}
    ${now ? `<div class="ap-anomnow"><p class="hint">Rolled for the coming cycle${a.dest ? `, heading for hex ${a.dest}` : ''} (one roll a cycle):</p>${row(a)}<p class="hint">You may still change where you go, to another hex next to this one.</p></div>`
    : c >= 1 && runs ? `<p class="hint">First decide where you mean to go; the column’s conditions are checked against it and this cycle.${col?.id === 'crew-anomaly-column' ? ' Odd cycle with NPC crew: the Crewmember Anomalies table.' : ''}</p>
      <p class="ap-add"><label>Heading for hex <select data-ex-dest>${opts(dests.map(n => [n, `${n}${d.hexes?.[key(d.s || 0, n)] ? ` (${d.hexes[key(d.s || 0, n)].name || 'explored'})` : ''}`]), cond.dest, 'Not decided')}</select></label></p>
      <p>${needs.map(k2 => `<label class="tick"><input type="checkbox" data-ex-cond="${k2}" ${cond[k2] ? 'checked' : ''}> ${esc(CONDTEXT[k2])}</label>`).join(' ')}</p>
      <p><button type="button" class="btn small primary" data-ex-anomaly>Roll the Anomaly</button></p>` : ''}
    ${lvl ? `<p class="hint">Scaled difficulty now: ${esc(lvl)}.</p>` : ''}</div>`;
}
/** Tables this file rolls itself: leave them out of the generic end-of-cycle buttons. */
export const ownTables = () => ['anomaly-column', 'crew-anomaly-column'].filter(id => get('tables', id));

// ------------------------------------------------------------------ walk-throughs: the laboratories and the Atlantis
const PLACES = {
  genesis: { book: 'genesis', table: 'empyrean-laboratories-rooms', rule: 'empyrean-laboratories', free: true, where: d => d.genesis },
  atlantis: { book: 'atlantis-millennium', table: 'atlantis-sectors', rule: 'atlantis-traversal', more: 'atlantis-crown', where: d => (d.atlantis && !d.atlantis.gone ? d.atlantis : null) } };
/** Which rows a place's row i leads to: the next and previous rows, plus the links its house rule spells out ("06 connects to 07 and 08; 07
 *  and 08 connect to each other; both connect to 09"). A place you move about freely leads everywhere. */
export function placeLinks(p, i) {
  const t = get('tables', p.table); if (!t) return []; const n = t.rows.length;
  if (p.free) return t.rows.map((r, j) => j).filter(j => j !== i);
  const edges = new Set(), add = (a, b) => { const ia = t.rows.findIndex(r => Number(r.roll) === a), ib = t.rows.findIndex(r => Number(r.roll) === b); if (ia >= 0 && ib >= 0 && ia !== ib) { edges.add(`${ia}-${ib}`); edges.add(`${ib}-${ia}`); } };
  const text = AP.house.find(h => h.id === p.more)?.rule || ''; let pair = [];
  for (const sen of text.split(/[;.]\s*/)) {
    let m = /(\d+) connects? to (\d+) and (\d+)/i.exec(sen); if (m) { add(+m[1], +m[2]); add(+m[1], +m[3]); pair = [+m[2], +m[3]]; continue; }
    m = /(\d+) and (\d+) connect to each other/i.exec(sen); if (m) { add(+m[1], +m[2]); pair = [+m[1], +m[2]]; continue; }
    m = /both connect to (\d+)/i.exec(sen); if (m && pair.length) { for (const a of pair) add(a, +m[1]); }
  }
  const out = new Set([i - 1, i + 1].filter(j => j >= 0 && j < n)); for (const e of edges) { const [a, b] = e.split('-').map(Number); if (a === i) out.add(b); }
  return [...out].sort((a, b) => a - b);
}
function walkHtml(v, id, runs, o) {
  const p = PLACES[id], t = get('tables', p.table), d = v.d, w = d.walk?.[id], s = d.s || 0, where = p.where(d), here = where && where.s === s && where.n === d.at;
  if (!t || !where) return '';
  const title = id === 'genesis' ? rule('minimas-v-signal')?.title || bookTitle(p.book) : bookTitle(p.book);
  if (!w || w.out || !here) return `<div class="ap-walk"><h3>${esc(title)} <small>hex ${where.n}</small></h3><p>${ruleLink(p.rule)}</p>${here && runs ? `<p><button type="button" class="btn small primary" data-ex-walkin="${id}">Go in</button></p>` : here ? '' : '<p class="hint">Fly there to go in.</p>'}${w ? `<p class="hint">Been to ${Object.keys(w.seen || {}).length} of ${t.rows.length}.</p>` : ''}</div>`;
  const i = w.at, r = t.rows[i], first = !w.took?.[i], eff = fieldEffect(r), links = placeLinks(p, i), boss = i === t.rows.length - 1 && id === 'atlantis';
  return `<div class="ap-walk"><h3>${esc(title)}: ${esc(r?.name || '')} <small>${esc(String(r?.roll || ''))} of ${t.rows.length}</small></h3>${md(r?.text || '')}
    ${first ? `<p class="ap-rollbar">${fightBtn(fightChoices(r)[0]?.refs || r?.fight, d.at)}${rollBtn(r?.then)}</p>${!isEmpty(eff) && runs ? `<p class="ap-gain"><b>${esc(effectText(eff))}</b> ${whoSel(o.sheets)}<button type="button" class="btn small primary" data-ex-take="${id}">Take it</button></p>` : ''}${runs ? `<p><button type="button" class="btn small" data-ex-done="${id}">Done with this ${id === 'atlantis' ? 'sector' : 'room'}</button></p>` : ''}`
    : '<p class="hint">Done here: what happens here happens only the first time.</p>'}
    ${runs ? `<p class="ap-rollbar"><span class="hint">Go to</span>${links.map(j => `<button type="button" class="btn small" data-ex-go="${id}|${j}">${esc(t.rows[j].name || t.rows[j].roll)}${w.seen?.[j] ? ' ✓' : ''}</button>`).join('')}${i === 0 ? `<button type="button" class="btn small" data-ex-walkout="${id}">Leave</button>` : ''}</p>` : ''}
    ${id === 'genesis' && runs ? `<p class="ap-add"><span class="hint">A vent entrance:</span> ${whoSel(o.sheets, 'ventwho')}<button type="button" class="btn small" data-ex-vent>Roll GRACE</button>${w.vent ? ' <span class="hint">The crew can use the vents.</span>' : ''}</p>` : ''}
    ${boss && runs && !d.atlantis?.gone ? `<p><button type="button" class="btn small" data-ex-atlgone>${esc(unlink((fightChoices(r)[0]?.refs || r?.fight || []).map(x => get('enemies', x)?.name || x)[0] || 'The boss'))} is beaten</button></p>` : ''}
    <details><summary>The map</summary>${md(ruleText(p.rule))}</details></div>`;
}

// ------------------------------------------------------------------ the Cybersphere
const netOf = id => (AP.nets || []).find(x => x.id === id) || null;
const CLOCK = () => ruleNum('cybersphere', /(\d+)-cell/i, 0);
const linked = (net, a) => (net?.links || []).filter(l => l.includes(a)).map(l => (l[0] === a ? l[1] : l[0]));
const KIND = { port: 'Access Port', node: 'Matrix Node', normal: 'Tile' };
function cyberHtml(v, runs, o) {
  const d = v.d, cy = d.cyber, net = netOf(cy?.net), max = CLOCK(), cost = ruleNum('cybersphere', /spend (\d+) Energy/i, 0), r = rule('cybersphere'); if (!r) return '';
  if (!cy?.net) {
    const used = cy?.c === (d.cycle || 0);
    return `<div class="ap-cyber"><h3>The Cybersphere ${ruleLink('cybersphere', 'The rules')}</h3>${o.atSettlement ? (used ? '<p class="hint">The crew has been in the network this cycle already.</p>' : runs ? `<p class="ap-add">${whoSel(o.sheets)}<button type="button" class="btn small primary" data-ex-cyin>Log in at the terminal (${cost} Energy)</button></p>` : '') : '<p class="hint">Log in once a cycle at a Settlement’s terminal.</p>'}</div>`;
  }
  const row = name => (net.nodes || []).filter(x => x.row === name).sort((a, b) => a.col - b.col), can = cy.at ? linked(net, cy.at) : (net.nodes || []).filter(x => x.kind === 'port').map(x => x.id);
  const cell = x => { const me = cy.at === x.id, ok = runs && can.includes(x.id), label = `${KIND[x.kind] || x.kind}${cy.seen?.[x.id] !== undefined || cy.got?.[x.id] ? ' ✓' : ''}`;
    return `<button type="button" class="ap-node k-${esc(x.kind)} ${me ? 'here' : ''}" data-ex-cygo="${esc(x.id)}" ${ok ? '' : 'disabled'} aria-label="${esc(label)}${me ? ', you are here' : ''}">${esc(label)}${me ? ' ▲' : ''}</button>`; };
  const enc = cy.show ? get('tables', cy.show.table)?.rows?.[cy.show.at] : null, pend = cy.pend ? get('tables', 'matrix-node-rewards')?.rows?.[cy.pend.at] : null;
  return `<div class="ap-cyber"><h3>The Cybersphere: ${esc(net.name || '')}</h3>
    <p class="ap-clock" role="img" aria-label="Memory Clock ${cy.clock} of ${max}">Memory Clock ${Array.from({ length: max }, (_, i) => `<i class="${i < cy.clock ? 'on' : ''}"></i>`).join('')} <b>${cy.clock}</b>/${max}</p>
    <div class="ap-net">${['top', 'middle', 'bottom'].map(n => `<div class="ap-netrow r-${n}">${row(n).map(cell).join('')}</div>`).join('')}</div>
    ${cy.at ? '' : '<p class="hint">Pick the Access Port to log in at.</p>'}
    ${enc ? `<div class="ap-found"><p><b>${esc(enc.name || '')}</b></p>${md(enc.text || '')}<p class="ap-rollbar">${fightBtn(fightChoices(enc)[0]?.refs || enc.fight, d.at)}</p></div>` : ''}
    ${pend ? `<div class="ap-found"><p><b>A Matrix Node</b></p>${md(pend.text || '')}${runs ? `<p class="ap-gain">${whoSel(o.sheets)}<button type="button" class="btn small primary" data-ex-cytake>Take it</button><button type="button" class="btn small" data-ex-cyskip>Turn it down</button></p>` : ''}</div>` : ''}
    ${runs ? `<p class="ap-rollbar">${cy.at && (net.nodes || []).find(x => x.id === cy.at)?.kind === 'port' && cy.at !== cy.in ? '<button type="button" class="btn small primary" data-ex-cyout>Log out here</button>' : ''}<button type="button" class="btn small" data-ex-cyclock="-1" aria-label="Clear one cell of the Memory Clock">Clock −1</button><button type="button" class="btn small" data-ex-cyclock="1" aria-label="Mark one cell of the Memory Clock">Clock +1</button><button type="button" class="btn small" data-ex-cylost>Lost a fight here</button></p>` : ''}
    <p class="hint">Every move marks the clock. Log out through a different Access Port than the one you came in by.</p></div>`;
}

// ------------------------------------------------------------------ the flagships (fan)
function flagHtml(v, runs, o) {
  const d = v.d, s = d.s || 0, list = FACTIONS.filter(flagshipOf); if (!list.length) return '';
  return `<div class="ap-flags"><h3>Flagships <small>${esc(AP.books.find(b => b.id === 'flagship')?.short || '')}</small> ${ruleLink('flagship-alert', 'How they’re alerted')}</h3><ul>${list.map(f => {
    const x = d.flagships?.[f], ship = flagshipOf(f), down = x && x.down !== undefined, here = x && !down && x.s === s && x.n, mission = rule(`flagship-intel-${f}`), salv = get('tables', `flagship-${f}-salvage`);
    const steps = here ? near(x.n).filter(n => !(typeOf(v, s)?.barriers || []).includes(n)) : [];
    return `<li><b>${esc(ship.name)}</b> <small>${esc(fname(f))}</small> ${down ? `defeated in system ${x.down + 1}.${salv && runs ? ` ${rollBtn([salv.id])}` : ''}` : here ? `on hex ${x.n}.` : 'hidden.'}
      ${runs && !down && !here ? `${mission ? ruleLink(mission.id, 'Sabotage mission') : ''} <button type="button" class="btn small" data-ex-flagup="${f}">Alerted: it appears here</button>` : ''}
      ${runs && here ? `<span class="ap-rollbar">${x.n === d.at && !d.fight?.on ? fightBtn([ship.id], x.n, 'Fight it') : ''}<label>It flees to <select data-ex-flagto="${f}">${opts(steps.map(n => [n, `hex ${n}`]))}</select></label><button type="button" class="btn small" data-ex-flagmove="${f}">Move it</button><button type="button" class="btn small" data-ex-flagdown="${f}">Defeated</button></span>` : ''}</li>`; }).join('')}</ul>
    <p class="hint">Outside a fight, a flagship on the map moves 1 hex toward the ship at the end of every 2 cycles. ${ruleLink('flagship-roaming', 'Roaming')}</p></div>`;
}

// ------------------------------------------------------------------ stories and contracts
/** A story book's steps: its opening rule (the one named after the book, else its first), then its places that aren't rolled, in book
 *  order. 12 Gifts goes day by day: its opening rule, then the day chapters. */
export function storySteps(id) {
  const rules = AP.rules.filter(r => r.src === id).map(r => ({ id: r.id, kind: 'r', title: r.title || r.id }));
  if (id === '12gifts') return rules.filter((r, i) => /day/.test(r.id) || i === 0);
  const first = rules.find(r => r.id === id) || rules[0], places = AP.tables.filter(t => t.src === id && !t.dice && (t.group === 'other' || t.group === 'sidequests')).map(t => ({ id: t.id, kind: 't', title: t.name }));
  return [...(first ? [first] : []), ...places];
}
const STORIES = ['12gifts', 'cloud-ix-casino', 'sea-of-neon', 'vapor-space-3000'];
function storyHtml(v, id, runs) {
  const steps = storySteps(id), st = v.d.stories?.[id]; if (!steps.length) return '';
  const cur = st ? steps[Math.min(st.step, steps.length - 1)] : null, href = x => (x.kind === 'r' ? `#/ap/rules/${x.id}` : `#/ap/tables/${x.id}`);
  const tile = id === '12gifts' ? Number(/\*\*Tile (\d+)\*\*/i.exec(ruleText(steps[0]?.id))?.[1]) || 0 : 0;
  return `<div class="ap-story"><h3>${esc(bookTitle(id))}</h3>${cur ? `<p>Step ${Math.min(st.step, steps.length - 1) + 1} of ${steps.length}: <a href="${href(cur)}">${esc(cur.title)}</a>${st.step >= steps.length - 1 ? ' (the last)' : ''}</p>
    ${runs ? `<p class="ap-rollbar">${st.step < steps.length - 1 ? `<button type="button" class="btn small primary" data-ex-next="${id}">Next: ${esc(steps[st.step + 1].title)}</button>` : ''}${tile && (v.d.cycle || 0) < 1 && v.d.at !== tile ? `<button type="button" class="btn small" data-ex-tile="${tile}">Put the ship on hex ${tile}</button>` : ''}</p>` : ''}`
    : runs ? `<p><button type="button" class="btn small primary" data-ex-story="${id}">Start this story</button> <span class="hint">It goes in the quest log, one step at a time.</span></p>` : '<p class="hint">Not started.</p>'}</div>`;
}
const targets = () => get('tables', 'wanted-targets');
const renownGate = () => { const m = /\*\*([^*]+)\*\* can only be taken once you have \*\*Renown (\d+)\*\*/i.exec(ruleText('wanted-contracts')); return m ? { name: m[1].trim(), n: Number(m[2]) } : null; };
function wantedHtml(v, runs, o) {
  const t = targets(); if (!t) return ''; const d = v.d, w = d.wanted || {}, gate = renownGate(), done = w.done || {}, open = w.open;
  const free = t.rows.map((r, i) => [r, i]).filter(([r, i]) => !done[i] && !(gate && r.name === gate.name && (d.renown || 0) < gate.n));
  if (open) { const r = t.rows[open.target], eff = fieldEffect({ gain: r.gain, favor: r.favor });
    return `<div class="ap-wanted"><h3>${esc(bookTitle('wanted'))}: ${esc(r.name)} <small>Renown ${d.renown || 0}</small></h3><p>${esc(unlink(r.text))}</p>
      <ul>${Object.entries(open.rolls || {}).map(([tid, at]) => `<li><b>${esc(get('tables', tid)?.name || '')}:</b> ${esc(unlink(get('tables', tid)?.rows?.[at]?.name || get('tables', tid)?.rows?.[at]?.text || ''))}</li>`).join('')}</ul>
      ${runs ? `<p class="ap-rollbar">${fightBtn(fightChoices(r)[0]?.refs || r.fight, d.at, 'Fight the target here')}<button type="button" class="btn small" data-oracle="ask">Is the target here? Ask the Oracle</button></p>
        <p class="ap-gain"><span class="hint">Delivered to a Settlement:</span> <b>${esc(effectText(eff))}</b> ${whoSel(o.sheets)}<button type="button" class="btn small primary" data-ex-wpaid>Collect the reward</button> <button type="button" class="btn small" data-ex-wdrop>Give up the contract</button></p>` : ''}</div>`; }
  return `<div class="ap-wanted"><h3>${esc(bookTitle('wanted'))} <small>Renown ${d.renown || 0}</small></h3>${runs && free.length ? `<p class="ap-add"><label>Target <select data-ex-wtarget>${opts(free.map(([r, i]) => [i, r.name]))}</select></label>${whoSel(o.sheets)}<button type="button" class="btn small primary" data-ex-wtake>Take the contract${t.rows[free[0][1]]?.costs?.exp ? ` (${t.rows[free[0][1]].costs.exp} EXP)` : ''}</button><button type="button" class="btn small" data-ex-wrandom>Roll a target</button></p>` : free.length ? '' : '<p class="hint">Every contract has been taken.</p>'}
    <p class="hint">${ruleLink('wanted-contracts', 'How contracts work')}</p></div>`;
}

// ------------------------------------------------------------------ the tracker: everything an expansion has going on
/** The expansions panel: what each book that's on has going: places to walk through, the Cybersphere, flagships, stories and contracts.
 *  o: { sheets (Spacefarers whose sheets this person can change), atSettlement } */
export function trackerHtml(v, runs = false, o = {}) {
  const d = v.d, parts = [];
  if (on(v, 'genesis') && rule('minimas-v-signal')) parts.push(d.genesis ? walkHtml(v, 'genesis', runs, o) : runs ? `<div class="ap-walk"><h3>${esc(rule('minimas-v-signal').title)}</h3><p class="hint">At the start of any cycle the crew may pick up the signal. ${ruleLink('minimas-v-signal', 'The signal')}</p><p><button type="button" class="btn small" data-ex-signal>Pick up the signal</button></p></div>` : '');
  if (on(v, 'atlantis-millennium') && d.atlantis?.pick && runs) {
    const mid = hexes().map(h => h.n).filter(n => ringOf(n) === 'middle' && !(typeOf(v, d.atlantis.s)?.barriers || []).includes(n) && !isBase(v, d.atlantis.s, n) && !(d.hexes?.[key(d.atlantis.s, n)] && (d.hexes[key(d.atlantis.s, n)].kind === 'settlement' || rulerOf(d.hexes[key(d.atlantis.s, n)]))));
    parts.push(`<div class="ap-walk"><h3>${esc(bookTitle('atlantis-millennium'))}</h3><p>${esc(unlink(ruleText('atlantis-appears').split('\n')[0] || ''))}</p><p class="ap-add"><label>It takes over hex <select data-ex-atlhex>${opts(mid.map(n => [n, `${n}${d.hexes?.[key(d.atlantis.s, n)] ? ` (${d.hexes[key(d.atlantis.s, n)].name})` : ''}`]))}</select></label><button type="button" class="btn small primary" data-ex-atlput>Put it there</button></p><p class="hint">Whatever was on that tile is lost.</p></div>`);
  } else if (on(v, 'atlantis-millennium')) parts.push(walkHtml(v, 'atlantis', runs, o));
  if (rule('cybersphere') && (o.atSettlement || d.cyber?.net)) parts.push(cyberHtml(v, runs, o));
  if (on(v, 'flagship')) parts.push(flagHtml(v, runs, o));
  if (on(v, 'wanted')) parts.push(wantedHtml(v, runs, o));
  for (const id of STORIES) if (on(v, id) && !(id === 'cloud-ix-casino' && !d.stories?.[id])) parts.push(storyHtml(v, id, runs));
  const body = parts.filter(Boolean).join('');
  return body ? `<div class="ap-panel ap-expansions"><h2>Expansions</h2>${body}</div>` : '';
}

// ------------------------------------------------------------------ clicks and changes
const sheetOf = (ctx, id) => (ctx.sheets || []).find(c => String(c.id) === String(id));
const pickIn = (btn, name) => (btn.closest('.ap-anomaly, .ap-walk, .ap-cyber, .ap-flags, .ap-wanted, .ap-story, .ap-panel') || btn.ownerDocument)?.querySelector?.(`[data-ex-${name}]`);
const two = (btn, label) => { if (btn.dataset.exArmed) return true; btn.dataset.exArmed = '1'; btn.textContent = label; btn.classList.add('danger'); return false; };
/** Handles a click on a data-ex-… button (all of this file's panels). ctx: { put, logLine(v, text), runs, sheets, saveSheet(c), toast,
 *  atSettlement }. Returns false when it isn't ours, true when handled, or { scar: true, who } when the Memory Clock filled (run the scar). */
export function expandClick(btn, v, ctx = {}) {
  const x = btn?.dataset || {}; if (!Object.keys(x).some(k2 => /^ex[A-Z]/.test(k2))) return false;
  if (!ctx.runs) return true;
  const d = v.d, s = d.s || 0, cyc = d.cycle || 0, say = (t, bad) => ctx.toast?.(t, bad);
  const done = (fields, text) => { btn.disabled = true; ctx.put({ ...fields, ...(text ? { log: ctx.logLine(v, text) } : {}) }); return true; };
  const walk = (id, w) => ({ walk: { ...(d.walk || {}), [id]: w } });
  // Exo-Anomaly
  if (x.exAnomaly !== undefined) {
    if (d.anomaly?.c === cyc) { say('This cycle’s Anomaly has been rolled already.', true); return true; }
    const box = btn.closest('.ap-anomaly'), t = { ...(local.get(v.id) || {}) }; if (box) { t.dest = Number(box.querySelector('[data-ex-dest]')?.value) || 0; for (const i of box.querySelectorAll('[data-ex-cond]')) t[i.dataset.exCond] = i.checked; } local.set(v.id, t);
    if (!t.dest) { say('First pick the hex you mean to go to.', true); return true; }
    const r = anomalyRoll(v, anomalyConditions(v, { sheets: ctx.sheets })); if (!r) return true; return done(r.fields, r.text);
  }
  // Genesis
  if (x.exSignal !== undefined) {
    const t = ruleText('minimas-v-signal'), m = /\*\*(\d+) tiles? (north-east|north-west|south-east|south-west|north|south)\*\*/i.exec(t), dir = m ? { north: 'N', south: 'S', 'north-east': 'NE', 'north-west': 'NW', 'south-east': 'SE', 'south-west': 'SW' }[m[2].toLowerCase()] : '';
    const type = typeOf(v, s), free = n => n && !d.hexes?.[key(s, n)] && !(type?.barriers || []).includes(n) && !isBase(v, s, n);
    let n = dir ? toward(d.at || 0, dir, Number(m[1])) : 0; if (!free(n)) n = closest(n || d.at || 0, free); if (!n) { say('There’s no free tile for it.', true); return true; }
    const name = (rule('minimas-v-signal')?.title || 'The signal').slice(0, 40);
    return done({ genesis: { s, n, c: cyc }, hexes: { ...(d.hexes || {}), [key(s, n)]: { name, kind: 'planet', placed: true, genesis: true, cycle: cyc, at: Date.now() } } }, `A signal: ${name}, on hex ${n}.`);
  }
  // Atlantis
  if (x.exAtlput !== undefined) { const n = Number(pickIn(btn, 'atlhex')?.value), a = d.atlantis; if (!n || !a) return true; const name = bookTitle('atlantis-millennium').slice(0, 40);
    return done({ atlantis: { s: a.s, n, c: cyc }, hexes: { ...(d.hexes || {}), [key(a.s, n)]: { name, kind: 'event', placed: true, atlantis: true, cycle: cyc, at: Date.now() } } }, `The ${name} warped in on hex ${n}.`); }
  if (x.exAtlgone !== undefined) { const a = d.atlantis; if (!a) return true; if (!two(btn, 'Really? The station vanishes')) return true;
    return done({ atlantis: { ...a, gone: true }, walk: { ...(d.walk || {}), atlantis: { ...(d.walk?.atlantis || {}), out: true } }, hexes: { ...(d.hexes || {}), [key(a.s, a.n)]: { name: 'Empty space', kind: 'event', placed: true, cycle: cyc, at: Date.now() } } }, `The ${bookTitle('atlantis-millennium')} is beaten and vanishes: its tile is empty space.`); }
  // walking through a place
  if (x.exWalkin !== undefined) { const id = x.exWalkin, w = d.walk?.[id]; return done(walk(id, { ...(w || {}), at: 0, out: false, seen: { ...(w?.seen || {}), 0: true }, took: { ...(w?.took || {}) } }), `The crew went into the ${id === 'genesis' ? rule('minimas-v-signal')?.title || '' : bookTitle(PLACES[id].book)}: ${get('tables', PLACES[id].table)?.rows?.[0]?.name || ''}.`); }
  if (x.exWalkout !== undefined) { const id = x.exWalkout; return done(walk(id, { ...(d.walk?.[id] || {}), out: true }), 'The crew went back to the ship.'); }
  if (x.exGo !== undefined) { const [id, j] = x.exGo.split('|'), w = d.walk?.[id], t = get('tables', PLACES[id]?.table); if (!w || !t?.rows[Number(j)]) return true;
    return done(walk(id, { ...w, at: Number(j), seen: { ...(w.seen || {}), [j]: true } }), `${t.rows[Number(j)].name || ''}.`); }
  if (x.exDone !== undefined) { const id = x.exDone, w = d.walk?.[id]; if (!w) return true; return done(walk(id, { ...w, took: { ...(w.took || {}), [w.at]: true } })); }
  if (x.exTake !== undefined) { const id = x.exTake, w = d.walk?.[id], r = get('tables', PLACES[id]?.table)?.rows?.[w?.at], c = sheetOf(ctx, pickIn(btn, 'who')?.value); if (!r || !c) { say('Pick who takes it.', true); return true; }
    const got = applyEffect(fieldEffect(r), { c, ship: d.ship }); ctx.saveSheet?.(got.c); return done({ ...walk(id, { ...w, took: { ...(w.took || {}), [w.at]: true } }), ...(got.ship ? { ship: got.ship } : {}) }, `${c.name || 'A Spacefarer'} took ${got.text}${got.missed.length ? ` (no room for ${got.missed.join(', ')})` : ''}.`); }
  if (x.exVent !== undefined) { const c = sheetOf(ctx, pickIn(btn, 'ventwho')?.value); if (!c) { say('Pick who tries.', true); return true; } const st = Number(c.stats?.gra) || 0, r = challenge(st, 0);
    return done(r.win ? walk('genesis', { ...(d.walk?.genesis || {}), vent: true }) : {}, `${c.name || 'A Spacefarer'} tried the vent: GRACE ${r.a} + ${st} against ${r.b}: ${r.win ? 'success, the vents are open to the crew' : 'failure, they stay in the room'}.`); }
  // the Cybersphere
  if (x.exCyin !== undefined) {
    const c = sheetOf(ctx, pickIn(btn, 'who')?.value), cost = ruleNum('cybersphere', /spend (\d+) Energy/i, 0) + (scarMarks(c || {})?.corrupted ? 1 : 0), t = get('tables', 'cybersphere-network');
    if (!c) { say('Pick who logs in.', true); return true; } if ((Number(c.energy) || 0) < cost) { say(`${c.name || 'They'} need${c.name ? 's' : ''} ${cost} Energy.`, true); return true; } if (!t) return true;
    const r = onTable(t, []), nid = /`?(net-\d+)`?/.exec(r.row?.text || '')?.[1], net = netOf(nid) || (AP.nets || [])[r.at]; if (!net) { say('The network maps aren’t in your books.', true); return true; }
    ctx.saveSheet?.({ ...c, energy: c.energy - cost }); return done({ cyber: { net: net.id, at: '', in: '', clock: 0, seen: {}, got: {}, c: cyc, who: c.id } }, `${c.name || 'A Spacefarer'} logged into the Cybersphere (${cost} Energy): ${net.name}.`);
  }
  if (x.exCygo !== undefined) {
    const cy = d.cyber, net = netOf(cy?.net), node = (net?.nodes || []).find(z => z.id === x.exCygo); if (!node) return true; const max = CLOCK();
    if (!cy.at) return done({ cyber: { ...cy, at: node.id, in: node.id, show: null, pend: null } }, `Logged in at an Access Port.`);
    let clock = cy.clock + 1, show = null, pend = null, text = `Moved to a${node.kind === 'port' ? 'n Access Port' : node.kind === 'node' ? ' Matrix Node' : ' Tile'} (Memory Clock ${clock}/${max}).`;
    const seen = { ...(cy.seen || {}) }, got = { ...(cy.got || {}) };
    if (node.kind === 'normal' && seen[node.id] === undefined) { const t = get('tables', 'cybersphere-encounters'), r = t ? onTable(t, []) : null; if (r) { seen[node.id] = r.at; show = { table: t.id, at: r.at }; const ck = Number(/CLOCK\s*([+-]\s*\d+)/i.exec(r.row?.text || '')?.[1]?.replace(/\s/g, '')) || 0; clock = Math.max(0, clock + ck); text += ` ${unlink(r.row?.name || '')}${ck ? ` (Clock ${ck > 0 ? '+' : ''}${ck})` : ''}.`; } }
    if (node.kind === 'node' && !got[node.id]) { const t = get('tables', 'matrix-node-rewards'), r = t ? onTable(t, []) : null; if (r) pend = { node: node.id, at: r.at }; }
    const full = max && clock >= max;
    if (full) { ctx.put({ cyber: { c: cy.c }, log: ctx.logLine(v, `${text} The Memory Clock is full: memory wiped, an Abyssal Scar.`) }); btn.disabled = true; return { scar: true, who: cy.who }; }
    return done({ cyber: { ...cy, at: node.id, clock, seen, got, show, pend } }, text);
  }
  if (x.exCytake !== undefined || x.exCyskip !== undefined) {
    const cy = d.cyber, r = get('tables', 'matrix-node-rewards')?.rows?.[cy?.pend?.at]; if (!r) return true; const got = { ...(cy.got || {}), [cy.pend.node]: true };
    if (x.exCyskip !== undefined) return done({ cyber: { ...cy, got, pend: null } }, 'Turned down the Matrix Node’s reward.');
    const c = sheetOf(ctx, pickIn(btn, 'who')?.value), ck = Number(/CLOCK\s*\+\s*(\d+)/i.exec(r.text || '')?.[1]) || 0, max = CLOCK(); if (!c) { say('Pick who takes it.', true); return true; }
    const e = fieldEffect(r); if (e.gear.length > 1 && / or /i.test(r.text || '')) e.gear = e.gear.slice(0, 1);      // "A or B": the first; swap on the sheet if you'd rather the other
    const a = applyEffect(e, { c, ship: d.ship }); ctx.saveSheet?.(a.c); const clock = cy.clock + ck;
    if (max && clock >= max) { ctx.put({ cyber: { c: cy.c }, log: ctx.logLine(v, `${c.name || 'A Spacefarer'} took ${a.text}; the Memory Clock is full: memory wiped, an Abyssal Scar.`) }); btn.disabled = true; return { scar: true, who: c.id }; }
    return done({ cyber: { ...cy, got, pend: null, clock } }, `${c.name || 'A Spacefarer'} took ${a.text || 'the reward'}${ck ? ` (Clock +${ck})` : ''}.`);
  }
  if (x.exCyout !== undefined) { const cy = d.cyber; return done({ cyber: { c: cy?.c ?? cyc } }, `Logged out of the Cybersphere with ${cy?.clock || 0} cells of the Memory Clock marked.`); }
  if (x.exCyclock !== undefined) { const cy = d.cyber; if (!cy?.net) return true; const clock = Math.max(0, cy.clock + Number(x.exCyclock)), max = CLOCK();
    if (max && clock >= max) { ctx.put({ cyber: { c: cy.c }, log: ctx.logLine(v, 'The Memory Clock is full: memory wiped, an Abyssal Scar.') }); return { scar: true, who: cy.who }; }
    return done({ cyber: { ...cy, clock } }); }
  if (x.exCylost !== undefined) { const cy = d.cyber, c = sheetOf(ctx, cy?.who), lose = ruleNum('cybersphere', /lose (\d+) Energy/i, 0); if (c && lose) ctx.saveSheet?.({ ...c, energy: Math.max(0, (Number(c.energy) || 0) - lose) });
    return done({ cyber: { c: cy?.c ?? cyc } }, `Lost a fight in the Cybersphere: thrown out of the network${c && lose ? `, ${c.name || 'they'} lost ${lose} Energy` : ''}.`); }
  // the flagships
  if (x.exFlagup !== undefined) { const f = x.exFlagup, to = ruleNum(`flagship-intel-${f}`, /drops to \*\*(-?\d+)\*\*/i, NaN);
    if (Number.isFinite(to)) for (const c of ctx.sheets || []) if ((Number(c.favor?.[f]) || 0) > to) ctx.saveSheet?.({ ...c, favor: { ...(c.favor || {}), [f]: to } });
    return done({ flagships: { ...(d.flagships || {}), [f]: { s, n: d.at || 0, c: cyc } } }, `The ${flagshipOf(f)?.name || fname(f)} appeared on hex ${d.at || 0}${Number.isFinite(to) ? `; Favor with the ${fname(f)} is at most ${to}` : ''}.`); }
  if (x.exFlagmove !== undefined) { const f = x.exFlagmove, n = Number(pickIn(btn, `flagto="${f}"`)?.value || btn.parentElement?.querySelector?.(`[data-ex-flagto="${f}"]`)?.value); if (!n) return true;
    return done({ flagships: { ...(d.flagships || {}), [f]: { ...d.flagships[f], n } } }, `The ${flagshipOf(f)?.name || fname(f)} moved to hex ${n}.`); }
  if (x.exFlagdown !== undefined) {
    const f = x.exFlagdown; if (!two(btn, `Really? The ${fname(f)} fall`)) return true; const t = ruleText('flagship-defeated'), set = Number(/set to \*\*(-?\d+)\*\*/i.exec(t)?.[1]), plus = Number(/\*\*\+(\d+) Favor with every other faction\*\*/i.exec(t)?.[1]) || 0;
    for (const c of ctx.sheets || []) ctx.saveSheet?.({ ...c, favor: Object.fromEntries(FACTIONS.map(g => [g, g === f ? (Number.isFinite(set) ? set : c.favor?.[g] || 0) : (Number(c.favor?.[g]) || 0) + plus])) });
    const hx = Object.fromEntries(Object.entries(d.hexes || {}).filter(([k2, e]) => !(k2.startsWith(`${s}:`) && rulerOf(e) === f)));
    return done({ flagships: { ...(d.flagships || {}), [f]: { down: s, c: cyc } }, hexes: hx }, `The ${flagshipOf(f)?.name || fname(f)} is defeated: the ${fname(f)} fall in this system and their Settlements here are gone.${Number.isFinite(set) ? ` Favor with them: ${set}` : ''}${plus ? `; +${plus} with every other faction` : ''}.`);
  }
  // stories
  if (x.exStory !== undefined) { const id = x.exStory, st = storySteps(id)[0]; if (!st) return true;
    return done({ stories: { ...(d.stories || {}), [id]: { step: 0, c: cyc } }, quests: [...(d.quests || []), { text: `${bookTitle(id)}: ${st.title}`.slice(0, 300), done: false }] }, `Started ${bookTitle(id)}: ${st.title}.`); }
  if (x.exNext !== undefined) { const id = x.exNext, steps = storySteps(id), st = d.stories?.[id]; if (!st || st.step >= steps.length - 1) return true; const nx = steps[st.step + 1], title = `${bookTitle(id)}: ${steps[st.step].title}`.slice(0, 300);
    return done({ stories: { ...d.stories, [id]: { ...st, step: st.step + 1 } }, quests: [...(d.quests || []).map(q => (q.text === title ? { ...q, done: true } : q)), { text: `${bookTitle(id)}: ${nx.title}`.slice(0, 300), done: false }] }, `${bookTitle(id)}: ${nx.title}.`); }
  if (x.exTile !== undefined) return done({ at: Number(x.exTile) }, `The ship starts on hex ${x.exTile}.`);
  // Wanted
  if (x.exWrandom !== undefined) { const t = targets(), sel = pickIn(btn, 'wtarget'); if (!t || !sel) return true; const r = onTable(t, Object.keys(d.wanted?.done || {}).map(Number)), ok = [...sel.options].some(o => Number(o.value) === r.at);
    if (ok) sel.value = String(r.at); say(ok ? `Rolled ${r.n}: ${r.row?.name}.` : `Rolled ${r.n}: that target can’t be taken yet. Pick one.`); return true; }
  if (x.exWtake !== undefined) {
    const t = targets(), i = Number(pickIn(btn, 'wtarget')?.value), r = t?.rows?.[i], c = sheetOf(ctx, pickIn(btn, 'who')?.value); if (!r) return true; if (d.wanted?.open) { say('One open contract at a time.', true); return true; }
    const price = r.costs?.exp || 0; if (price && !c) { say('Pick who pays the EXP.', true); return true; } if (price && (Number(c.exp) || 0) < price) { say(`${c.name || 'They'} need${c.name ? 's' : ''} ${price} EXP.`, true); return true; }
    if (price) ctx.saveSheet?.({ ...c, exp: c.exp - price }); const rolls = {}; for (const tid of r.then || []) { const tt = get('tables', tid); if (tt) rolls[tid] = onTable(tt, []).at; }
    const spot = Object.entries(rolls).find(([tid]) => /hiding/.test(tid)), where = spot ? unlink(get('tables', spot[0]).rows[spot[1]]?.name || get('tables', spot[0]).rows[spot[1]]?.text || '') : '';
    return done({ wanted: { ...(d.wanted || {}), open: { target: i, rolls, c: cyc } }, quests: [...(d.quests || []), { text: `Wanted: ${r.name}${where ? `, hiding: ${where}` : ''}`.slice(0, 300), done: false }] }, `${c?.name || 'The crew'} took a Wanted Contract on ${r.name}${price ? ` (${price} EXP)` : ''}.`);
  }
  if (x.exWpaid !== undefined) { const w = d.wanted?.open, r = targets()?.rows?.[w?.target], c = sheetOf(ctx, pickIn(btn, 'who')?.value); if (!r) return true; if (!c) { say('Pick who collects.', true); return true; }
    const a = applyEffect(fieldEffect({ gain: r.gain, favor: r.favor }), { c, ship: d.ship }); ctx.saveSheet?.(a.c);
    return done({ wanted: { ...d.wanted, open: null, done: { ...(d.wanted.done || {}), [w.target]: true } }, renown: (d.renown || 0) + 1, quests: (d.quests || []).map(q => (q.text.startsWith(`Wanted: ${r.name}`) ? { ...q, done: true } : q)) }, `${r.name} delivered: ${c.name || 'a Spacefarer'} took ${a.text}. Renown ${(d.renown || 0) + 1}.`); }
  if (x.exWdrop !== undefined) { if (!two(btn, 'Really give it up?')) return true; return done({ wanted: { ...d.wanted, open: null } }, 'The crew gave up the Wanted Contract.'); }
  return true;
}
/** Handles a change on a data-ex-… field: the book switches, and the ticks beside the Anomaly Roll. True when handled. */
export function expandChange(el, v, ctx = {}) {
  const x = el?.dataset || {}; if (!Object.keys(x).some(k2 => /^ex[A-Z]/.test(k2))) return false;
  if (x.exCond !== undefined || x.exDest !== undefined) { const t = { ...(local.get(v.id) || {}) }; if (x.exCond !== undefined) t[x.exCond] = el.checked; else t.dest = Number(el.value) || 0; local.set(v.id, t); ctx.draw?.(); return true; }
  if (!ctx.runs) return true;
  if (x.exBook !== undefined) { const all = expansionBooks().map(b => b.id), now = new Set(expansions(v)); if (el.checked) now.add(x.exBook); else now.delete(x.exBook);
    ctx.put({ books: all.filter(id => now.has(id)), booksKnown: all, log: ctx.logLine(v, `${tcase(AP.books.find(b => b.id === x.exBook)?.name || '')} is ${el.checked ? 'on' : 'off'} for this voyage.`) }); return true; }
  return true;
}
