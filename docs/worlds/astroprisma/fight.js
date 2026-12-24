// Fights in a voyage, on foot and in space. Kept on the voyage (d.fight), so the whole crew sees them live. Whoever runs the voyage
// saves them; anyone else's clicks go to the runner as acts ({ op: 'fight', do, ... }) and fightAct() applies them there.
// On foot every combatant rolls d10 + Grace once (ties: the higher base Grace, then a roll-off). In space the pilot makes a Grace
// Challenge Roll against the toughest enemy ship, which adds its Actions; enemy ships go in order of difficulty. An enemy rolls its
// d10 move list once per Action. Everything about the content (moves, modules, loot) is read from AP: nothing from the books is here.
import { esc } from '../../js/shared/text.js';
import { book } from '../../js/shared/saved.js';
import { cloud } from '../../js/shared/cloud.js';
import { AP, get, md, FACTIONS } from './data.js';
import { roll, fits, onTable, challenge } from './dice.js';
import { rollChain, chainHtml } from './chain.js';
import { STATUS, one, save } from './crew.js';
import { actionDice } from './starship.js';
import { art, img } from './art.js';
import { sendAct } from './table.js';

const EXP = { easy: 1, medium: 3, hard: 6, boss: 10 }, RANK = { easy: 1, medium: 2, hard: 3, boss: 4 }, LOOT = { easy: 1, medium: 2, hard: 3, boss: 3 };
const DIFF = { easy: 'Easy', medium: 'Medium', hard: 'Hard', boss: 'Boss' }, STAT = { VIG: 'vig', GRA: 'gra', MIN: 'min', TEC: 'tec' };
let die = n => 1 + Math.floor(Math.random() * n);
const rng = n => die(n), d = n => rng(n), R = t => roll(t, rng);
/** For the tests: fixed dice. */
export const _dice = f => { die = f || (n => 1 + Math.floor(Math.random() * n)); };
const uid = () => Math.random().toString(36).slice(2, 8);
const num = (x, lo = 0, hi = 999) => Math.max(lo, Math.min(hi, Math.round(Number(x)) || 0));
const str = (x, n = 200) => String(x ?? '').slice(0, n);
const okDice = t => { const s = String(t || ''); return s.length <= 30 && /\d/.test(s) && /^[0-9d+\-×x* ]*$/i.test(s.replace(/\b(?:VIG|GRA|MIN|TEC)\b/gi, '')) && (s.match(/\d*d\d+/gi) || []).every(p => (Number(p.split(/d/i)[0]) || 1) <= 20); };

export const isShip = x => x.k === 'ship' || x.k === 'myship';
/** On the crew's side: Spacefarers, hired crew, your ship, and anyone marked as an ally. */
export const ours = x => x.k === 'pc' || x.k === 'crew' || x.k === 'myship' || !!x.ally;
const up = x => !x.gone && x.hp > 0;
const data = x => x.own || (x.k === 'foe' ? get('enemies', x.ref) : x.k === 'ship' ? get('ships', x.ref) : null);
const diffOf = x => x.own?.diff || (x.of ? get('ships', x.of)?.diff : data(x)?.diff) || '';
const rowOf = (f, id) => f.list.find(y => y.id === id);
const scarTable = () => get('tables', 'abyssal-scars') || AP.tables.find(t => t.group === 'scars');
const lootTable = () => get('tables', 'loot-rewards') || AP.tables.find(t => t.group === 'loot' && /\//.test(t.dice || ''));
const bossTable = () => get('tables', 'boss-rewards');

// ------------------------------------------------------------------ reading numbers out of a move or module's own text
const DMG = /(?<![+\-−\w])(\d*d\d+|\d+|X)(?:\s*([+×x*])\s*(VIG|GRA|MIN|TEC|\d*d\d+|\d+))?\s+damage\b/i;
const HEAL = /\b(?:heals?|restores?|regains?)\s+(\d*d\d+|\d+)(?:\s*([+×x*])\s*(VIG|GRA|MIN|TEC|\d+))?\s*(?:HP|Hull|Health)\b/i;
/** "d8 + TEC", "X", "d6 × GRA", "3d6" as a number: { t, s } (s says how it was made). X is the die already rolled. */
export function amount(base, op, arg, n = 0, stats = {}) {
  const one = s => {
    if (/^x$/i.test(s)) return { t: n, s: String(n) };
    if (/d/i.test(s)) { const r = R(s); return { t: r.total, s: `${s} → ${r.dice.join('+')}` }; }
    const k = STAT[String(s).toUpperCase()]; if (k) return { t: stats[k] || 0, s: `${s.toUpperCase()} ${stats[k] || 0}` };
    return { t: Number(s) || 0, s: String(s) };
  };
  const a = one(base); if (!op) return a; const b = one(arg);
  return op === '+' ? { t: a.t + b.t, s: `${a.s} + ${b.s}` } : { t: a.t * b.t, s: `${a.s} × ${b.s}` };
}
/** A gear damage text ("d8 + TEC", "2d6 + VIG", "d6 × GRA") rolled with these stats, plus a flat bonus. */
export function calc(text, stats = {}, plus = 0) {
  const m = /^\s*(\d*d\d+|\d+)(?:\s*([+×x*])\s*(VIG|GRA|MIN|TEC|\d*d\d+|\d+))?(?:\s*([+-])\s*(\d+))?/i.exec(String(text || ''));
  if (!m) return null; const a = amount(m[1], m[2], m[3], 0, stats); let t = a.t, s = a.s;
  if (m[4]) { t += (m[4] === '-' ? -1 : 1) * Number(m[5]); s += ` ${m[4]} ${m[5]}`; }
  if (plus) { t += plus; s += ` + ${plus}`; }
  return { t: Math.max(0, t), s };
}
/** What a move or module text does, read from its words: damage, hits, healing, Shields, and what it ignores. n = the die rolled. */
export function effect(text, n = 0, stats = {}) {
  const t = String(text || ''), fx = {}, m = DMG.exec(t), h = HEAL.exec(t);
  if (m) { fx.dmg = amount(m[1], m[2], m[3], n, stats); fx.hits = /\bX times\b/i.test(t) ? n : /\btwice\b/i.test(t) ? 2 : Number(/\b(\d+) times\b/i.exec(t)?.[1]) || 1; }
  if (h) fx.heal = amount(h[1], h[2], h[3], n, stats);
  const sh = /\bgains?\s+(\d+)\s+Shields?/i.exec(t); if (sh) fx.shield = Number(sh[1]);
  if (/\b(?:destroy|strip|remove)\w*\b[^.]*\bShields\b/i.test(t) && !sh) fx.strip = true;
  const st = /\b(stun|overheat|shock|breach|silence|immun)\w*\s+(?:the\s+target|the\s+enemy|one\s+enemy|every\s+enemy|all\s+enemies|you|it|them|target)?\s*for\s+(\d+|X|VIG|GRA|MIN|TEC)\s+turns?/i.exec(t);
  if (st) fx.st = { s: st[1].toLowerCase().replace(/^immun$/, 'immunity'), n: amount(st[2], null, null, n, stats).t };
  fx.ignS = /ignor\w*\s+(?:\w+\s+(?:or|and)\s+)?Shields/i.test(t); fx.ignA = /ignor\w*\s+Armor/i.test(t);
  fx.all = /\b(?:every|all)\s+(?:of\s+you\b|(?:\w+\s+){0,2}?(?:ships?|enem\w*|targets?|crew|allies)\b)/i.test(t) && !/\b(?:every|all)\s+compartments?\b/i.test(t);
  return fx;
}
/** Whether an Action Die showing v can pay for a module ("Action Die 3-5", "Spend a 6", "any die"). */
export function dieFits(g, v) {
  const req = String(g?.req || ''), text = String(g?.text || '');
  if (/\bX\b|\bany\b/i.test(req) || /\bspend any die\b/i.test(text)) return true;
  const m = /(?:Action Die|die of|Spend an?)\s+(?:showing\s+)?(\d)(?:\s*-\s*(\d))?/i.exec(`${req} ${text}`); if (!m) return true;
  const a = Number(m[1]), b = m[2] ? Number(m[2]) : a; return v >= a && v <= b;
}
const startShields = (text, first) => { const m = /start\w*\s+(?:every\s+|a\s+|each\s+)?(?:space\s+)?fight\s+with\s+(\d+)\s+Shields?([^.]*)/i.exec(text || ''); return !m ? 0 : /not first/i.test(m[2]) && first ? 0 : Number(m[1]); };
const modText = mods => (mods || []).map(id => get('gear', id)?.text || '').join(' \n ');
const bonus = (text, re) => (text.match(new RegExp(re.source, 'gi')) || []).reduce((n, s) => n + (Number(re.exec(s)?.[1]) || 0), 0);
/** Action Dice for your ship this turn: its Engines, and the bonuses its modules name. */
export function diceCount(x) {
  const t = modText(x.mods), base = actionDice(x.mods) || 2;
  const first = x.turns ? 0 : bonus(t, /\+(\d+)\s+Action Dic?e\s+on\s+your\s+first\s+(?:combat\s+)?turn/i);
  const full = x.hp >= x.max ? bonus(t, /\+(\d+)\s+Action Dic?e\s+while\s+your\s+ship\s+is\s+at\s+20\s+Hull/i) : 0;
  const crit = x.hp <= 10 ? bonus(t, /\+(\d+)\s+Action Dic?e\s+while\s+in\s+critical/i) : 0;
  return { n: Math.max(0, base + first + full + crit + (x.adj || 0)), base, first, full, crit, adj: x.adj || 0 };
}
/** Armor from the gear carried: the best Armor Set (only one counts), plus equipped weapons and installed cybertech that give Armor. */
export function gearArmor(c) {
  let set = 0, more = 0; const n = g => Number(/\+(\d+)\s*Armor\b/i.exec(g?.text || '')?.[1] || 0);
  for (const x of c.inv || []) { const g = get('gear', x.id); if (g && (g.kind === 'armor' || g.wear === 'armor')) set = Math.max(set, n(g)); }
  for (const id of [...(c.weapons || []).map(w => w.id), ...(c.cyber || [])]) more += n(get('gear', id));
  return set + more;
}
export const armorOf = c => Math.max(Number(c.armor) || 0, gearArmor(c));

// ------------------------------------------------------------------ setting up
/** What an encounter row asks you to fight: one choice per option the text names in bold (**Side with…**: fight 2 X), each with its
 * enemies repeated by the count in front of them ("3 [[e:id]]", "two"), or one choice with everything the row lists. */
export function fightChoices(row) {
  if (!row?.fight?.length) return [];
  const WORD = { a: 1, an: 1, the: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  const refsIn = s => { const out = []; for (const m of String(s).matchAll(/(?:\b(\d+|a|an|the|one|two|three|four|five|six)\s+)?\[\[([es]):([a-z0-9-]+)(?:\|[^\]]+)?\]\]/gi)) { if (!row.fight.includes(m[3])) continue; const k = Math.min(12, Number(m[1]) || WORD[String(m[1] || '').toLowerCase()] || 1); for (let i = 0; i < k; i++) out.push(m[3]); } return out; };
  const text = String(row.text || ''), parts = text.split(/\*\*([^*]+)\*\*:?/), opts = [];
  for (let i = 1; i < parts.length; i += 2) { const refs = refsIn(parts[i + 1] || ''); if (refs.length) opts.push({ label: parts[i].trim(), refs }); }
  if (opts.length > 1) return opts;
  const all = refsIn(text), counted = [...new Set(row.fight)].flatMap(id => { const k = Math.max(row.fight.filter(x => x === id).length, all.filter(x => x === id).length, 1); return Array(k).fill(id); });
  return [{ label: opts[0]?.label || '', refs: counted }];
}
const shipRow = (s, of) => ({ id: uid(), k: 'ship', ref: s.id, ...(of ? { of } : {}), name: s.name, hp: s.hull ?? 20, max: s.hull ?? 20, armor: 0, gra: 0, acts: s.actions || 1, sh: 0, st: {} });
function ownRow(r) {
  const ship = !!r.ship, hp = num(r.hp || (ship ? 20 : 10), 1, 999), dmg = okDice(r.dmg) ? String(r.dmg) : '';
  const own = { name: str(r.name || 'An enemy', 60), diff: RANK[r.diff] ? r.diff : '', stats: { gra: num(r.gra, 0, 9) }, moves: dmg ? [{ roll: '1-10', name: 'Attack', text: `${dmg} damage.` }] : [] };
  return ship ? { id: uid(), k: 'ship', own, name: own.name, hp, max: hp, armor: 0, gra: 0, acts: num(r.acts || 1, 1, 6), sh: 0, st: {} }
    : { id: uid(), k: 'foe', own, name: own.name, hp, max: hp, armor: num(r.armor, 0, 20), gra: own.stats.gra, st: {} };
}
/** Enemy rows for these ids (enemies, ships; a ship made of compartments brings each one and its escorts) or made-up enemies. */
export function foeRows(refs) {
  const out = [];
  for (const r of refs || []) {
    if (r && typeof r === 'object') { out.push(ownRow(r)); continue; }
    const e = get('enemies', r), s = get('ships', r);
    if (e) out.push({ id: uid(), k: 'foe', ref: e.id, name: e.name, hp: e.hp, max: e.hp, armor: e.armor || 0, gra: e.stats?.gra || 0, st: {} });
    else if (s) { const parts = (s.parts || []).map(p => get('ships', p)).filter(Boolean); for (const p of parts.length ? parts : [s]) out.push(shipRow(p, parts.length ? s.id : null)); for (const es of (s.escorts || []).map(p => get('ships', p)).filter(Boolean)) out.push(shipRow(es)); }
  }
  return out;
}
/** Numbers twins: "Automaton Bot 1", "Automaton Bot 2". */
function names(list) {
  const base = x => x.base || (x.base = x.name), seen = {};
  for (const x of list) seen[base(x)] = (seen[base(x)] || 0) + 1;
  const at = {}; for (const x of list) if (seen[base(x)] > 1) { at[x.base] = (at[x.base] || 0) + 1; x.name = `${x.base} ${at[x.base]}`; }
  return list;
}
const pcRow = c => ({ id: uid(), k: 'pc', ref: c.id, name: c.name || 'A Spacefarer', hp: Number.isFinite(c.hp) ? c.hp : 20, max: 20, armor: armorOf(c), gra: c.stats?.gra || 0, st: Object.fromEntries(Object.entries(c.status || {}).filter(([, n]) => n > 0)) });
const byInit = (a, b) => b.init - a.init || b.gra - a.gra || b.off - a.off;
/** A new fight (not saved). refs: enemy or ship ids, or made-up enemies { name, hp, armor, gra, dmg, diff, ship }. opts: { first, pilot, key }. */
export function newFight(v, refs, crew = [], opts = {}) {
  const ship = v.d.ship || {}, foes = foeRows(refs), space = foes.some(isShip), prev = v.d.fight || {}, log = [];
  const f = { id: uid(), on: true, space, round: 1, turn: 0, list: [], log, pend: [], done: prev.done || [], key: opts.key ?? `${v.d.s || 0}:${v.d.at || 0}`, first: !!opts.first, exp: { mode: 'split', given: {} }, loot: [] };
  if (space) {
    const pilot = crew.find(c => c.id === opts.pilot) || [...crew].sort((a, b) => (b.stats?.gra || 0) - (a.stats?.gra || 0))[0], gra = pilot?.stats?.gra || 0;
    const me = { id: uid(), k: 'myship', name: ship.name || 'Your ship', hp: ship.hull ?? 20, max: 20, armor: 0, gra, sh: 0, mods: (ship.modules || []).slice(0, 6), dice: [], turns: 0, adj: 0, once: {}, uses: {}, plus: 0, st: {} };
    f.pilot = pilot?.id || '';
    const theirs = foes.map((x, i) => ({ ...x, off: -i })).sort((a, b) => (RANK[diffOf(b)] || 0) - (RANK[diffOf(a)] || 0) || b.off - a.off), top = theirs[0];
    let first = !!opts.first;
    if (!first && top) { const c = challenge(gra, top.acts || 1, 'fail', rng); first = c.win; log.push(`Turn order: ${(pilot?.name || 'the pilot')} rolls d10 ${c.a} + Grace ${gra} = ${c.a + gra} against ${(top.name)}’s d10 ${c.b} + ${top.acts || 1} Actions = ${c.b + (top.acts || 1)}: ${first ? 'your ship goes first' : 'the enemy goes first'}.`); }
    else log.push('Your ship goes first.');
    f.list = names(first ? [me, ...theirs] : [...theirs, me]);
    f.list.forEach((x, i) => { x.init = i + 1; if (x.k === 'ship') x.sh = startShields(data(x)?.skill?.text, i === 0); });
    me.sh = startShields(modText(me.mods), f.list[0] === me);
    for (const x of f.list) if (x.sh) log.push(`${(x.name)} starts with ${x.sh} Shield${x.sh > 1 ? 's' : ''}.`);
  } else {
    const list = [...foes, ...crew.map(pcRow)];
    (ship.crew || []).forEach((c, i) => { const r = get('roles', c.role); list.push({ id: uid(), k: 'crew', at: i, role: c.role, name: c.name || r?.name || 'Crew', hp: c.hp ?? 20, max: 20, armor: 0, gra: r?.stats?.gra || 0, stats: r?.stats || {}, st: {} }); });
    for (const x of list) { x.d10 = d(10); x.init = x.d10 + (x.gra || 0); x.off = d(1000); }
    list.sort(byInit); if (opts.first) list.sort((a, b) => ours(b) - ours(a));
    f.list = names(list);
    log.push(`Turn order (d10 + Grace)${opts.first ? ', the crew first' : ''}: ${f.list.map(x => `${(x.name)} ${x.init}`).join(', ')}.`);
  }
  for (const x of f.list) { delete x.off; }
  log.unshift(`**The ${space ? 'space battle' : 'fight'} starts.**`);
  startTurn(f); return trim(f);
}
/** Starts a fight and saves it on the voyage. */
export function startFight(id, refs, { put, crew = [], first, pilot, key } = {}) {
  const v = book.get(id); if (!v || !refs?.length) return; put({ fight: newFight(v, refs, crew, { first, pilot, key }) });
}
const trim = f => { f.log = f.log.slice(-80); f.pend = (f.pend || []).slice(-12); return f; };

// ------------------------------------------------------------------ what happens in a fight
function downLine(f, x) {
  const t = scarTable();
  if (x.k === 'foe' || x.k === 'ship') f.log.push(`**${x.name}** is ${x.k === 'ship' ? 'destroyed' : 'beaten'}.`);
  else f.log.push(`**${x.name}** is down at 0 ${isShip(x) ? 'Hull' : 'Health'}${x.k === 'pc' || x.k === 'myship' ? `: roll for an Abyssal Scar${t ? ` on [[t:${t.id}]]` : ''}` : ''}.`);
}
/** Damage to one combatant: Shields stop a whole hit (ships), Armor comes off each hit (unless Shocked), Immunity stops direct damage. */
export function hurt(f, x, n, o = {}, why = '') {
  n = Math.max(0, Math.round(n)); let left = n, note = '';
  if (isShip(x)) { if ((x.sh || 0) > 0 && !o.shields) { x.sh--; f.log.push(`${why}${(x.name)}’s Shield stops ${n} damage (${x.sh} left).`); return 0; } }
  else { if (o.direct !== false && x.st?.immunity > 0) { f.log.push(`${why}${(x.name)} is Immune: no damage.`); return 0; }
    const a = x.st?.shock > 0 ? 0 : x.armor || 0; if (!o.armor && a && n) { left = Math.max(0, n - a); note = ` (${n} − ${a} Armor)`; } }
  const was = x.hp; x.hp = Math.max(0, x.hp - left); x.hv = (x.hv || 0) + 1;
  f.log.push(`${why}**${(x.name)}** takes ${left} damage${note}: ${x.hp}/${x.max}.`); if (was > 0 && x.hp === 0) downLine(f, x);
  return left;
}
export function heal(f, x, n, why = '') { const was = x.hp; x.hp = Math.min(x.max, x.hp + Math.max(0, Math.round(n))); if (x.hp === was) { f.log.push(`${why}${x.name} is already at full ${isShip(x) ? 'Hull' : 'Health'}.`); return; } x.hv = (x.hv || 0) + 1; f.log.push(`${why}**${(x.name)}** gets ${x.hp - was} back: ${x.hp}/${x.max}.`); }
/** The k-th combatant on the other side after x in the turn order (enemies hit the one next in line). */
function nextAfter(f, x, cands, k = 0) {
  if (!cands.length) return null; const at = f.list.indexOf(x), n = f.list.length, line = [];
  for (let i = 1; i <= n; i++) { const y = f.list[(at + i) % n]; if (cands.includes(y)) line.push(y); }
  return line[k % line.length];
}
/** An enemy's move: d10 on its list, then what it would do (damage rolled) waiting to be applied. */
export function enemyMove(f, x, k = 0, n = d(10)) {
  const e = data(x), m = (e?.moves || []).find(mv => fits(mv.roll, n)), who = `**${(x.name)}** rolls ${n}`;
  if (!m) { f.log.push(`${who}: no move for that roll, so it does nothing.`); return; }
  x.used ||= [];
  if (/once per turn/i.test(m.text) && x.used.includes(m.name)) { f.log.push(`${who}: **${(m.name)}** again, which works once a turn: nothing happens.`); return; }
  x.used.push(m.name);
  const fx = effect(m.text, n, e?.stats || {}), other = f.list.filter(y => ours(y) !== ours(x) && up(y) && isShip(y) === isShip(x)), bits = [];
  const to = fx.all ? other : [nextAfter(f, x, other, k)].filter(Boolean);
  if (fx.dmg && to.length) { const p = { id: uid(), kind: 'dmg', from: x.id, to: to.map(y => y.id), n: fx.dmg.t, hits: fx.hits, ignS: fx.ignS, ignA: fx.ignA };
    f.pend.push(p); bits.push(`${fx.dmg.t} damage${fx.hits > 1 ? ` × ${fx.hits}` : ''} to ${to.map(y => (y.name)).join(', ')}${fx.dmg.s !== String(fx.dmg.t) ? ` (${(fx.dmg.s)})` : ''}${fx.ignS && isShip(x) ? ', ignoring Shields' : ''}`); }
  if (fx.st?.n && to.length) { f.pend.push({ id: uid(), kind: 'st', from: x.id, to: to.map(y => y.id), s: fx.st.s, n: fx.st.n }); bits.push(`${(get('statuses', fx.st.s)?.name || fx.st.s)} ${fx.st.n} turn${fx.st.n === 1 ? '' : 's'} on ${to.map(y => (y.name)).join(', ')}`); }
  if (fx.heal) { f.pend.push({ id: uid(), kind: 'heal', from: x.id, to: [x.id], n: fx.heal.t }); bits.push(`heals ${fx.heal.t}${fx.heal.s !== String(fx.heal.t) ? ` (${(fx.heal.s)})` : ''}`); }
  if (fx.shield) { f.pend.push({ id: uid(), kind: 'shield', from: x.id, to: [x.id], n: fx.shield }); bits.push(`+${fx.shield} Shield`); }
  if (fx.strip && !fx.shield) { const t = other.filter(isShip); if (t.length) { f.pend.push({ id: uid(), kind: 'strip', from: x.id, to: t.map(y => y.id), n: 0 }); bits.push(`no Shields left on ${t.map(y => (y.name)).join(', ')}`); } }
  f.log.push(`${who}: **${(m.name)}** ${(m.text)}${bits.length ? ` → ${bits.join('; ')}` : ''}`);
}
function applyPend(f, p) {
  f.pend = f.pend.filter(y => y.id !== p.id); const from = rowOf(f, p.from), why = from ? `${(from.name)}: ` : '';
  for (const t of p.to.map(id => rowOf(f, id)).filter(Boolean)) {
    if (p.kind === 'dmg') for (let i = 0; i < (p.hits || 1) && t.hp > 0; i++) hurt(f, t, p.n, { shields: p.ignS, armor: p.ignA }, why);
    if (p.kind === 'heal') heal(f, t, p.n, why);
    if (p.kind === 'shield') { t.sh = (t.sh || 0) + p.n; f.log.push(`${why}${(t.name)} has ${t.sh} Shield${t.sh === 1 ? '' : 's'}.`); }
    if (p.kind === 'st') { t.st ||= {}; t.st[p.s] = (t.st[p.s] || 0) + p.n; f.log.push(`${why}${(t.name)}: ${(get('statuses', p.s)?.name || p.s)} for ${t.st[p.s]} turn${t.st[p.s] === 1 ? '' : 's'}.`); }
    if (p.kind === 'strip') { t.sh = 0; f.log.push(`${why}${(t.name)} loses its Shields.`); }
  }
}
function rollDice(f, x) {
  const c = diceCount(x); x.dice = Array.from({ length: c.n }, () => ({ v: d(6), used: false })); x.turns = (x.turns || 0) + 1; x.adj = 0; x.once = {}; x.dbl = false;
  const extra = [c.first && `+${c.first} first turn`, c.full && `+${c.full} at full Hull`, c.crit && `+${c.crit} in critical condition`, c.adj && `${c.adj > 0 ? '+' : ''}${c.adj} this turn`].filter(Boolean);
  f.log.push(`**${(x.name)}** rolls ${c.n} Action Dice${extra.length ? ` (${extra.join(', ')})` : ''}: ${x.dice.map(y => y.v).join(', ')}.`);
}
/** The start of a combatant's turn: its conditions trigger and lose a turn, then an enemy moves or your ship rolls its Action Dice. */
function startTurn(f) {
  const x = f.list[f.turn]; if (!x) return; x.skip = false; const st = x.st || (x.st = {});
  if (st.overheat > 0) hurt(f, x, R('d6').total, { armor: true, shields: true, direct: false }, 'Overheat: ');
  if (st.stun > 0 && x.hp > 0) { const r = d(6); if (r === 1) { x.skip = true; f.log.push(`${(x.name)} is Stunned (rolled 1): this turn is skipped.`); } else f.log.push(`${(x.name)} fights through the Stun (rolled ${r}).`); }
  for (const s of Object.keys(st)) { st[s] = Math.max(0, (Number(st[s]) || 0) - 1); if (!st[s]) delete st[s]; }
  if (x.hp <= 0 || x.skip) return;
  if (x.k === 'myship') return rollDice(f, x);
  if (x.k === 'foe' || x.k === 'ship') { const n = Math.max(0, (x.acts || 1) + (x.adj || 0)); x.adj = 0; x.used = []; if (n !== (x.acts || 1)) f.log.push(`${(x.name)} has ${n} Action${n === 1 ? '' : 's'} this turn.`); for (let i = 0; i < n; i++) enemyMove(f, x, i); }
}
function next(f) {
  const n = f.list.length; if (!n) return; let i = f.turn;
  for (let k = 0; k < n; k++) { i = (i + 1) % n; if (i === 0) { f.round++; f.log.push(`**Round ${f.round}.**`); } const y = f.list[i]; if (up(y) && !(y.join > f.round)) break; }
  f.turn = i; startTurn(f);
}
/** The enemies (a ship made of compartments counts once), whether each is beaten, and its EXP. */
export function units(f) {
  const m = new Map();
  for (const x of f.list) if (!ours(x) && (x.k === 'foe' || x.k === 'ship')) { const k = x.of ? `of:${x.of}` : x.id; if (!m.has(k)) m.set(k, { key: k, name: x.of ? get('ships', x.of)?.name || x.name : x.name, diff: diffOf(x), rows: [] }); m.get(k).rows.push(x); }
  return [...m.values()].map(u => { const beaten = u.rows.every(y => y.hp <= 0); return { ...u, beaten, out: beaten || u.rows.every(y => y.hp <= 0 || y.gone), exp: beaten ? EXP[u.diff] || 0 : 0 }; });
}
/** { won, lost, fled, exp }: won when every enemy is beaten or gone and at least one is beaten. */
export function state(f) {
  const u = units(f), us = f.list.filter(x => ours(x) && !x.gone);
  const won = !f.fled && u.length > 0 && u.every(x => x.out) && u.some(x => x.beaten), lost = !won && !f.fled && us.length > 0 && us.every(x => x.hp <= 0);
  return { won, lost, fled: !!f.fled, exp: u.reduce((n, x) => n + x.exp, 0), units: u };
}
function escape(f, by, space) {
  const them = f.list.filter(y => !ours(y) && up(y)).sort((a, b) => (RANK[diffOf(b)] || 0) - (RANK[diffOf(a)] || 0)), top = them[0]; if (!top) return;
  const mine = by.gra || 0, theirs = space ? top.acts || 1 : top.gra || 0, c = challenge(mine, theirs, 'fail', rng);
  f.log.push(`**${(by.name)}** tries to escape: d10 ${c.a} + Grace ${mine} = ${c.a + mine} against ${(top.name)}’s d10 ${c.b} + ${theirs}${space ? ' Actions' : ''} = ${c.b + theirs}: ${c.win ? '**away!** The whole crew gets out.' : 'caught, the fight goes on.'}`);
  if (c.win) f.fled = true;
}
function useModule(f, x, gid, di, tgt) {
  const g = get('gear', gid), dv = x.dice?.[di]; if (!g || !dv || dv.used || !(x.mods || []).includes(gid)) return false;
  if (!dieFits(g, dv.v)) { f.log.push(`${(g.name)} doesn’t take a ${dv.v}.`); return true; }
  if (/once per turn/i.test(g.text) && x.once?.[gid]) { f.log.push(`${(g.name)} works once a turn: it’s been used.`); return true; }
  dv.used = true; (x.once ||= {})[gid] = true; x.uses ||= {}; x.uses[gid] = (x.uses[gid] || 0) + 1;
  const v = dv.v, fx = effect(g.text, v), them = f.list.filter(y => !ours(y) && up(y) && isShip(y)), bits = [], head = `**${(x.name)}** spends a ${v} on **${(g.name)}**`;
  let dmg = null;
  if (g.dmg != null && g.dmg !== '') { const m = /^\s*(\d+|X)/i.exec(String(g.dmg)); if (m) { dmg = /x/i.test(m[1]) ? v : Number(m[1]); dmg += (Number(/\+(\d+)\s+per earlier use/i.exec(g.dmg)?.[1]) || 0) * (x.uses[gid] - 1); dmg += (Number(/\+\s*(\d+)\s+per Shield/i.exec(g.dmg)?.[1]) || 0) * (x.sh || 0); } }
  else if (fx.dmg) dmg = fx.dmg.t;
  if (dmg !== null && g.slot !== 'systems') {
    dmg += x.plus || 0; if (x.dbl) { dmg *= 2; x.dbl = false; bits.push('doubled'); }
    const t = rowOf(f, tgt), to = fx.all ? them : [t && up(t) && !ours(t) && isShip(t) ? t : them[0]].filter(Boolean);
    f.log.push(`${head}: ${dmg} damage${fx.ignS ? ', ignoring Shields' : ''}${bits.length ? ` (${bits.join(', ')})` : ''}.`);
    if (fx.strip) for (const y of them) y.sh = 0;
    for (const y of to) hurt(f, y, dmg, { shields: fx.ignS, armor: true });
  } else {
    if (fx.heal) { bits.push(`+${fx.heal.t} Hull`); } if (fx.shield) bits.push(`+${fx.shield} Shield${fx.shield > 1 ? 's' : ''}`); if (fx.strip) bits.push('every enemy ship loses its Shields');
    if (/double damage/i.test(g.text)) { x.dbl = true; bits.push('the next attack this turn deals double'); }
    if (/extra (?:d6 )?Action Die next turn/i.test(g.text)) { x.adj = (x.adj || 0) + 1; bits.push('+1 Action Die next turn'); }
    if (/Actions? less on its next turn|-1 Action next turn/i.test(g.text)) { for (const y of them) y.adj = (y.adj || 0) - 1; bits.push('every enemy ship has 1 Action less next turn'); }
    f.log.push(`${head}: ${bits.length ? bits.join(', ') : (g.text)}.`);
    if (fx.heal) heal(f, x, fx.heal.t); if (fx.shield) x.sh = (x.sh || 0) + fx.shield; if (fx.strip) for (const y of them) y.sh = 0;
  }
  const en = /(\d+)\s+Energy/i.exec(g.text); if (en) f.log.push(`(It also costs ${en[1]} Energy: take it from a Spacefarer’s sheet.)`);
  return true;
}
const GM_ONLY = ['move', 'beaten', 'gone', 'ally', 'first', 'add', 'loot', 'expmode', 'drop', 'gave'];
/** Applies one thing done in a fight to f (a copy). Returns false when it changes nothing. v: the voyage (for the mode). */
export function apply(f, op, v) {
  const x = op.id ? rowOf(f, String(op.id)) : null, by = op.by ? rowOf(f, String(op.by)) : null, who = op.name ? `${(str(op.name, 40))}: ` : '';
  switch (op.do) {
    case 'next': next(f); return true;
    case 'hit': case 'heal': { if (!x) return false; const n = num(op.n, 0, 999); if (!n) return false; if (op.do === 'heal') heal(f, x, n, who); else hurt(f, x, n, { armor: !!op.pierce, shields: !!op.pierce }, who); return true; }
    case 'beaten': if (!x) return false; x.hp = 0; x.gone = false; downLine(f, x); return true;
    case 'gone': if (!x) return false; x.gone = !x.gone; f.log.push(`${(x.name)} ${x.gone ? 'leaves the fight (not beaten)' : 'is back in the fight'}.`); if (x.gone && f.list[f.turn] === x) next(f); return true;
    case 'ally': if (!x || x.k === 'pc' || x.k === 'crew' || x.k === 'myship') return false; x.ally = !x.ally; f.log.push(`${(x.name)} is ${x.ally ? 'on the crew’s side' : 'an enemy again'}.`); return true;
    case 'move': if (!x || !data(x)) return false; enemyMove(f, x, 0); return true;
    case 'st': { if (!x || !/^[a-z-]{2,20}$/.test(op.s || '')) return false; x.st ||= {}; const n = num((x.st[op.s] || 0) + num(op.n, -99, 99), 0, 99); if (n) x.st[op.s] = n; else delete x.st[op.s]; return true; }
    case 'sh': if (!x || !isShip(x)) return false; x.sh = num((x.sh || 0) + num(op.by, -9, 9), 0, 20); return true;
    case 'max': if (!x) return false; x.max = num(op.n, 1, 999); x.hp = Math.min(x.hp, x.max); return true;
    case 'apply': { const p = (f.pend || []).find(y => y.id === op.p); if (!p) return false; applyPend(f, p); return true; }
    case 'applyall': if (!f.pend?.length) return false; for (const p of [...f.pend]) applyPend(f, p); return true;
    case 'drop': f.pend = (f.pend || []).filter(y => y.id !== op.p); return true;
    case 'first': { const now = f.list[f.turn]; f.list.sort((a, b) => ours(b) - ours(a)); if (f.space) f.list.forEach((y, i) => { y.init = i + 1; }); f.turn = 0; f.pend = []; f.first = true; f.log.push('The crew moves first.'); if (f.list[0] !== now) startTurn(f); return true; }
    case 'attack': case 'item': case 'hack': {
      if (!by) return false; const tgt = rowOf(f, String(op.tgt || '')), label = (str(op.label, 60)), plus = num(op.plus, -20, 50), stats = Object.fromEntries(Object.keys(STAT).map(k => [STAT[k], num(op.stats?.[STAT[k]], -5, 20)]));
      if (op.do === 'hack') { const foe = tgt && !ours(tgt) ? tgt : f.list.find(y => !ours(y) && up(y)), theirs = data(foe || {})?.stats?.min || 0, mine = stats.min, c = challenge(mine, theirs, 'fail', rng);
        f.log.push(`**${(by.name)}** runs **${label}**${foe ? ` on ${(foe.name)}` : ''}: d10 ${c.a} + Mind ${mine} = ${c.a + mine} against d10 ${c.b} + ${theirs} = ${c.b + theirs}: ${c.win ? 'it works.' : `it fails${get('tables', 'malware') ? ': roll on [[t:malware]]' : ''}.`}${c.win && op.text ? ` ${(str(op.text, 300))}` : ''}`);
        const fx = c.win ? effect(op.text, 0, stats) : {}; if (fx.st?.n) { const to = /every|all/i.test(String(op.text)) ? f.list.filter(y => !ours(y) && up(y)) : [foe].filter(Boolean); for (const y of to) { y.st ||= {}; y.st[fx.st.s] = (y.st[fx.st.s] || 0) + fx.st.n; } f.log.push(`${to.map(y => (y.name)).join(', ')}: ${(get('statuses', fx.st.s)?.name || fx.st.s)} for ${fx.st.n} turns.`); }
        if (c.win && foe && okDice(op.dice)) { const r = calc(op.dice, stats, plus); if (r) { f.log.push(`Damage: ${(r.s)} = ${r.t}.`); hurt(f, foe, r.t); } }
        return true; }
      if (op.do === 'item') { const t = str(op.text, 300); f.log.push(`**${(by.name)}** uses **${label}**${t ? `: ${(t)}` : '.'}`);
        const h = HEAL.exec(t); if (h) { const a = amount(h[1], h[2], h[3], 0, stats), on = tgt && ours(tgt) ? tgt : by; f.log.push(`Healing: ${(a.s)} = ${a.t}.`); heal(f, on, a.t); }
        else { const fx = effect(t, 0, stats); if (fx.dmg) { const them = f.list.filter(y => !ours(y) && up(y)), to = fx.all ? them : [tgt && !ours(tgt) ? tgt : them[0]].filter(Boolean); f.pend.push({ id: uid(), kind: 'dmg', from: by.id, to: to.map(y => y.id), n: fx.dmg.t, hits: 1, ignA: fx.ignA }); f.log.push(`Rolled ${(fx.dmg.s)} = ${fx.dmg.t} damage for ${to.map(y => (y.name)).join(', ') || 'no one'} (apply it below, if it hits).`); } }
        return true; }
      if (!okDice(op.dice) || !tgt) return false; const r = calc(op.dice, stats, plus); if (!r) return false;
      f.log.push(`**${(by.name)}** attacks ${(tgt.name)} with **${label}**: ${(r.s)} = ${r.t}.`); hurt(f, tgt, r.t); return true;
    }
    case 'note': { const t = str(op.text, 300).trim(); if (!t) return false; f.log.push(`${by ? `**${(by.name)}**: ` : who}${(t)}`); return true; }
    case 'roll': { if (!okDice(op.dice)) return false; const r = R(String(op.dice).replace(/[×x*]/g, '')); f.log.push(`${who}rolls ${(r.text)}.`); return true; }
    case 'escape': if (!by) return false; escape(f, by, false); return true;
    case 'pilot': { const me = f.list.find(y => y.k === 'myship'); if (!me) return false; f.pilot = str(op.ch, 20); me.gra = num(op.gra, 0, 20); f.log.push(`${(str(op.name, 40))} is the pilot.`); return true; }
    case 'dice': { const me = f.list.find(y => y.k === 'myship'); if (!me) return false; rollDice(f, me); return true; }
    case 'reroll': { const me = f.list.find(y => y.k === 'myship'), dv = me?.dice?.[num(op.i, 0, 20)]; if (!dv || dv.used) return false; const was = dv.v; dv.v = d(6); f.log.push(`${who}rerolls a ${was}: ${dv.v}.`); return true; }
    case 'adj': { const me = f.list.find(y => y.k === 'myship'); if (!me) return false; me.adj = num((me.adj || 0) + num(op.by, -3, 3), -6, 6); return true; }
    case 'plus': { const me = f.list.find(y => y.k === 'myship'); if (!me) return false; me.plus = num(op.n, 0, 20); return true; }
    case 'mod': { const me = f.list.find(y => y.k === 'myship'); return !!me && useModule(f, me, String(op.mod || ''), num(op.i, 0, 20), String(op.tgt || '')); }
    case 'sescape': { const me = f.list.find(y => y.k === 'myship'), free = (me?.dice || []).map((y, i) => [y, i]).filter(([y]) => !y.used).sort((a, b) => a[0].v - b[0].v); if (free.length < 2) return false; free[0][0].used = free[1][0].used = true; escape(f, me, true); return true; }
    case 'boost': { const me = f.list.find(y => y.k === 'myship'); if (!me) return false; f.fled = true; f.boost = true; f.log.push('**Boost Escape:** 5 Fuel burned, and the ship is gone.'); return true; }
    case 'repair': { const me = f.list.find(y => y.k === 'myship'), dv = me?.dice?.[num(op.i, 0, 20)]; if (!dv || dv.used || me.once?.repair) return false; dv.used = true; (me.once ||= {}).repair = true; const r = calc(`${op.big ? 'd10' : 'd6'} + TEC`, { tec: num(op.tec, 0, 20) }); f.log.push(`${who}repairs with a ${dv.v} and 20 Scraps (take them from a sheet): ${(r.s)} = ${r.t}.`); heal(f, me, r.t); return true; }
    case 'add': { const rows = foeRows((op.refs || []).slice(0, 20)); if (!rows.length) return false;
      for (const y of rows) { y.join = f.round + 1; if (f.space) { f.list.push(y); y.init = f.list.length; } else { y.init = d(10) + (y.gra || 0); const at = f.list.findIndex(z => z.init < y.init); const i = at < 0 ? f.list.length : at; f.list.splice(i, 0, y); if (i <= f.turn) f.turn++; } }
      names(f.list); f.log.push(`${rows.map(y => (y.name)).join(', ')} join${rows.length === 1 ? 's' : ''} the fight from the next round${f.space ? '' : ` (turn order ${rows.map(y => y.init).join(', ')})`}.`); return true; }
    case 'loot': { const s = state(f); if (!s.won) return false; f.looted ||= []; let any = false;
      for (const u of s.units.filter(y => y.beaten && !f.looted.includes(y.key))) { f.looted.push(u.key); any = true; const t = lootTable(), k = LOOT[u.diff], steps = [];
        if (t && k) { const r = onTable({ ...t, dice: `${k}d6` }, [], rng); steps.push({ table: t.id, n: r.n, at: r.at, moved: false, dice: r.roll.text }); for (const nx of r.row?.then || []) rollChain(nx, () => [], 1, steps); }
        const b = bossTable(); if (b && u.diff === 'boss') { const r = onTable(b, [], rng); steps.push({ table: b.id, n: r.n, at: r.at, moved: false, dice: r.roll.text }); for (const nx of r.row?.then || []) rollChain(nx, () => [], 1, steps); }
        f.loot.push({ name: u.name, steps }); f.log.push(`Loot from ${(u.name)}: ${steps.length ? steps.map(st => { const row = get('tables', st.table)?.rows?.[st.at]; return (row?.name || row?.text?.slice(0, 40) || 'nothing'); }).join(', ') : 'no loot table for its difficulty'}.`); }
      return any; }
    case 'expmode': f.exp = { ...(f.exp || {}), mode: op.mode === 'all' ? 'all' : 'split' }; return true;
    case 'gave': f.exp = { ...(f.exp || {}), shared: true, each: num(op.each), total: num(op.total), given: { ...(f.exp?.given || {}), ...Object.fromEntries(Object.entries(op.given || {}).map(([k, n]) => [str(k, 20), num(n)])) } }; f.log.push(`EXP shared: ${num(op.each)} each.`); return true;
    case 'took': { const ch = str(op.ch, 20); if (!ch || f.exp?.given?.[ch] !== undefined) return false; f.exp = { ...(f.exp || {}), given: { ...(f.exp?.given || {}), [ch]: num(op.n) } }; return true; }
  }
  return false;
}
/** A crew member's request, applied by the voyage's runner: the new fight, or null to ignore it. */
export function fightAct(fight, op, v) {
  if (!op || typeof op !== 'object') return null;
  if (op.do === 'start') { if (fight?.on || !v) return null; const refs = (op.refs || []).slice(0, 20).filter(r => typeof r === 'string' || (r && typeof r === 'object')); return refs.length ? newFight(v, refs, crewOf(v), {}) : null; }
  if (!fight?.list || (!fight.on && op.do !== 'took')) return null;
  if (v?.d?.mode === 'gm' && GM_ONLY.includes(op.do)) return null;
  const f = structuredClone(fight); return apply(f, op, v) ? trim(f) : null;
}

// ------------------------------------------------------------------ who's aboard, and keeping sheets up to date
const crewOf = v => book.all('a').filter(x => x.d.g === 'astroprisma' && x.d.t === 'pc' && x.d.v === v.id).map(x => ({ ...x.d.ch, owner: x.d.owner }));
const meId = () => cloud.who()?.me?.id;
const ownSheet = id => { const it = cloud.get(id); return !!it && it.owner === meId(); };
const mayEdit = id => { const it = cloud.get(id), w = cloud.who(); return !!it && !!w && !w.off && (it.owner === w.me.id || w.me.role === 'dm'); };
const sheet = (v, id) => one(id) || crewOf(v).find(c => c.id === id) || null;
let ACT = null; const SEEN = 'ap.fightsync';
const sendFight = (v, op) => (ACT || (o => sendAct(v, o)))({ op: 'fight', ...op });
/** Puts the fight's Health on your own sheets, and adds your share of the EXP once it's handed out. The voyage page calls it on each draw. */
export function fightSync(v) {
  const f = v?.d?.fight; if (!f?.id || !cloud.who() || typeof localStorage === 'undefined') return;
  let seen; try { seen = JSON.parse(localStorage.getItem(SEEN)) || {}; } catch { seen = {}; } let changed = false;
  for (const x of f.list || []) if (x.k === 'pc' && x.hv && ownSheet(x.ref) && seen[`${f.id}.${x.id}`] !== x.hv) { const c = one(x.ref); seen[`${f.id}.${x.id}`] = x.hv; changed = true; if (c && c.hp !== x.hp) save({ ...c, hp: x.hp }, c.owner); }
  if (f.exp?.shared && !book.mine(v)) for (const c of crewOf(v)) if (f.exp.given?.[c.id] === undefined && ownSheet(c.id) && !seen[`${f.id}.exp.${c.id}`]) { const s = one(c.id); if (!s) continue; seen[`${f.id}.exp.${c.id}`] = 1; changed = true; save({ ...s, exp: s.exp + (f.exp.each || 0) }, s.owner); sendFight(v, { do: 'took', ch: c.id, n: f.exp.each || 0 }); }
  if (changed) { const keep = Object.fromEntries(Object.entries(seen).filter(([k]) => k.startsWith(f.id))); localStorage.setItem(SEEN, JSON.stringify(keep)); }
}

// ------------------------------------------------------------------ the picker: a fight with anyone
let PICKS = []; const MEM = {};
const mem = (k, dflt = '') => (MEM[k] ?? dflt);
const open = k => `data-fo="${k}" ${MEM[`open.${k}`] ? 'open' : ''}`;
const optLabel = x => `${x.name} (${[DIFF[x.diff], x.hp ? `${x.hp} HP` : '', x.actions ? `${x.actions} Action${x.actions === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ')})`;
const pickName = p => (typeof p.ref === 'string' ? (get('enemies', p.ref) || get('ships', p.ref))?.name || p.ref : p.ref.name);
/** Starting a fight with any enemy or ship, or one you make up. mode 'add' adds them to the running fight. */
export function fightPicker(mode = 'start') {
  const fac = id => (id ? get('factions', id)?.name || id : 'No faction'), sort = (a, b) => (RANK[a.diff] || 0) - (RANK[b.diff] || 0) || a.name.localeCompare(b.name);
  const group = (label, list) => (list.length ? `<optgroup label="${esc(label)}">${list.sort(sort).map(x => `<option value="${x.id}" ${mem('fpsel') === x.id ? 'selected' : ''}>${esc(optLabel(x))}</option>`).join('')}</optgroup>` : '');
  const facs = [...FACTIONS, null], q = String(mem('fpq')).toLowerCase(), hit = x => !q || x.name.toLowerCase().includes(q);
  const opts = [...facs.map(fa => group(`On foot · ${fac(fa)}`, AP.enemies.filter(e => (e.faction || null) === fa && hit(e)))), ...facs.map(fa => group(`Ships · ${fac(fa)}`, AP.ships.filter(s => !s.part_of && (s.faction || null) === fa && hit(s))))].join('');
  return `<div class="ap-fpick" data-fpicker="${mode}">
    <p class="ap-rollbar"><input type="search" data-fk="fpq" value="${esc(mem('fpq'))}" placeholder="Search enemies and ships" aria-label="Search enemies and ships">
      <select data-fk="fpsel" aria-label="Enemy or ship">${opts || '<option value="">Nothing by that name</option>'}</select>
      <label class="ap-fsmall">How many <input type="number" data-fk="fpn" min="1" max="12" value="${esc(mem('fpn', 1))}"></label><button type="button" class="btn small" data-fdo="fpadd">Add</button></p>
    <details class="ap-fown" ${open(`own.${mode}`)}><summary>Or make up your own enemy</summary><p class="ap-rollbar">
      <input data-fk="own.name" value="${esc(mem('own.name'))}" placeholder="Name" aria-label="Name"><label class="ap-fsmall">Health <input type="number" data-fk="own.hp" min="1" value="${esc(mem('own.hp', 10))}"></label>
      <label class="ap-fsmall">Armor <input type="number" data-fk="own.armor" min="0" value="${esc(mem('own.armor', 0))}"></label><label class="ap-fsmall">Grace <input type="number" data-fk="own.gra" min="0" value="${esc(mem('own.gra', 1))}"></label>
      <label class="ap-fsmall">Damage <input data-fk="own.dmg" value="${esc(mem('own.dmg', 'd6'))}" placeholder="d8+2" style="width:5em"></label>
      <select data-fk="own.diff" aria-label="Difficulty">${Object.entries(DIFF).map(([k, n]) => `<option value="${k}" ${mem('own.diff', 'easy') === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label class="ap-fsmall"><input type="checkbox" data-fk="own.ship" ${mem('own.ship') ? 'checked' : ''}> a ship</label><button type="button" class="btn small" data-fdo="fpown">Add</button></p></details>
    ${PICKS.length ? `<ul class="ap-fplist">${PICKS.map((p, i) => `<li>${p.n} × ${esc(pickName(p))} <button type="button" data-fdo="fpdel" data-i="${i}" aria-label="Take off the list">×</button></li>`).join('')}</ul>` : ''}
    <p class="ap-rollbar"><button type="button" class="btn ${mode === 'add' ? 'small' : 'primary'}" ${mode === 'add' ? 'data-fadd' : 'data-fpick'}>${mode === 'add' ? 'Add them to the fight' : 'Start the fight'}</button><span class="hint">${PICKS.length ? '' : 'Pick one and press it, or Add several first.'}</span></p></div>`;
}
const picked = box => { if (!PICKS.length) { const id = box?.querySelector('[data-fk="fpsel"]')?.value; if (id) PICKS = [{ ref: id, n: num(mem('fpn', 1), 1, 12) }]; } const out = PICKS.flatMap(p => Array(p.n).fill(p.ref)); PICKS = []; return out; };

// ------------------------------------------------------------------ the panel
const chip = (x, s, n, can) => { const st = get('statuses', s); return `<span class="ap-fchip" tabindex="0" data-tip="${esc(st?.text || '')}" title="${esc(st?.text || '')}">${esc(st?.name || s)} <b>${n}</b>${can ? `<button type="button" data-fdo="st" data-id="${x.id}" data-s="${s}" data-n="-1" aria-label="One turn less">−</button>` : ''}</span>`; };
const bar = x => `<span class="ap-fbar" aria-hidden="true"><i style="width:${Math.round(100 * Math.max(0, x.hp) / Math.max(1, x.max))}%"></i></span>`;
function pic(x) {
  const a = x.ref ? art('token', x.ref) || (x.of ? art('token', x.of) : null) : null, e = data(x);
  if (a) return img(a, 'ap-ftok', '');
  const fa = e?.faction ? art('faction', e.faction) : null; if (fa) return img(fa, 'ap-ftok fac', '');
  return `<span class="ap-ftok none">${esc((x.name || '?').trim()[0] || '?')}</span>`;
}
function pcTools(v, x, f, gm) {
  const c = x.k === 'pc' ? sheet(v, x.ref) : null, role = x.k === 'crew' ? get('roles', x.role) : null, stats = c?.stats || x.stats || {};
  const them = f.list.filter(y => !ours(y) && up(y)), tk = `tgt.${x.id}`, tgt = mem(tk, them[0]?.id || '');
  const weapons = c ? c.weapons.filter(w => w.id || w.name).map((w, i) => ({ i, g: get('gear', w.id), name: w.name || get('gear', w.id)?.name, mods: w.mods })) : (role?.gear || []).map((id, i) => ({ i, g: get('gear', id), name: get('gear', id)?.name })).filter(w => w.g?.dmg);
  const hacks = c ? (c.memory || []).map(id => get('gear', id)).filter(g => g && (g.kind === 'hack' || g.kind === 'master')) : [];
  const items = c ? c.inv.map((it, i) => ({ i, g: get('gear', it.id), name: it.name || get('gear', it.id)?.name || it.id, n: it.n })).filter(it => it.n > 0 && (!it.g || ['item', 'narco'].includes(it.g.kind))) : [];
  const dmgOf = g => g?.dmg ? String(g.dmg).replace(/\b(VIG|GRA|MIN|TEC)\b/g, s => `${s} ${stats[STAT[s]] || 0}`) : '';
  return `<div class="ap-ftools">
    <p class="ap-rollbar"><label class="ap-fsmall">Target <select data-fk="${tk}">${them.map(y => `<option value="${y.id}" ${y.id === tgt ? 'selected' : ''}>${esc(y.name)}</option>`).join('')}${f.list.filter(y => ours(y) && up(y)).map(y => `<option value="${y.id}" ${y.id === tgt ? 'selected' : ''}>${esc(y.name)} (crew)</option>`).join('')}</select></label>
      <label class="ap-fsmall" title="A flat bonus to add (a mod, a skill, Under Pressure…)">+ <input type="number" data-fk="plus.${x.id}" value="${esc(mem(`plus.${x.id}`, 0))}" style="width:3.2em"></label></p>
    <p class="ap-rollbar ap-fweap">${weapons.map(w => `<button type="button" class="btn small primary" data-fdo="attack" data-by="${x.id}" data-w="${w.i}" title="${esc([w.g?.text, ...(w.mods || []).map(m => get('gear', m)?.name)].filter(Boolean).join(' · '))}">${esc(w.name || 'Weapon')} <small>${esc(dmgOf(w.g) || '?')}</small></button>`).join('') || '<span class="hint">No weapon with damage on the sheet.</span>'}
      ${hacks.map(g => `<button type="button" class="btn small" data-fdo="hack" data-by="${x.id}" data-g="${g.id}" title="${esc(g.text)}">${esc(g.name)}${g.req && /(\d+)\s+Energy/i.test(g.req) ? ` <small>${esc(/(\d+)\s+Energy/i.exec(g.req)[0])}</small>` : ''}</button>`).join('')}</p>
    ${items.length ? `<p class="ap-rollbar"><select data-fk="item.${x.id}" aria-label="Item">${items.map(it => `<option value="${it.i}" ${String(it.i) === String(mem(`item.${x.id}`)) ? 'selected' : ''}>${esc(it.name)}${it.n > 1 ? ` ×${it.n}` : ''}</option>`).join('')}</select><button type="button" class="btn small" data-fdo="item" data-by="${x.id}">Use it</button></p>` : ''}
    <p class="ap-rollbar"><input data-fk="note.${x.id}" value="${esc(mem(`note.${x.id}`))}" placeholder="A skill or anything else you do" aria-label="What you do"><button type="button" class="btn small" data-fdo="note" data-by="${x.id}">Log it</button>${x.k === 'pc' ? `<button type="button" class="btn small" data-fdo="escape" data-by="${x.id}" title="Grace Challenge Roll against the toughest enemy; it gets the whole crew out">Escape</button>` : ''}</p></div>`;
}
function shipTools(v, x, f) {
  const them = f.list.filter(y => !ours(y) && up(y) && isShip(y)), tgt = mem(`tgt.${x.id}`, them[0]?.id || ''), mods = (x.mods || []).map(id => get('gear', id)).filter(g => g && ['weapons', 'systems'].includes(g.slot));
  const free = (x.dice || []).filter(y => !y.used).length, crew = crewOf(v), c = diceCount(x);
  const big = crew.some(p => /d10\s*\+\s*TEC/i.test(get('roles', p.role)?.passive || '')), tec = Math.max(0, ...crew.map(p => p.stats?.tec || 0));
  return `<div class="ap-ftools">
    <p class="ap-rollbar"><span class="ap-fsmall">Action Dice</span>${(x.dice || []).map((y, i) => `<span class="ap-fdie ${y.used ? 'used' : ''}">${y.v}${y.used ? '' : `<button type="button" data-fdo="reroll" data-i="${i}" title="Reroll this die (a module, a skill or Hyperdrive)" aria-label="Reroll">↻</button>`}</span>`).join('') || '<span class="hint">none rolled yet</span>'}
      ${x.dice?.length ? '' : `<button type="button" class="btn small" data-fdo="dice" title="Roll ${c.n} dice: ${c.base} from the Engines${c.first ? `, +${c.first} on the first turn` : ''}${c.adj ? `, ${c.adj} this turn` : ''}">Roll ${c.n} Action Dice</button>`}
      <span class="ap-fsmall">Next roll <button type="button" class="btn tiny" data-fdo="adj" data-by="-1" aria-label="One die fewer">−</button><b>${x.adj > 0 ? '+' : ''}${x.adj || 0}</b><button type="button" class="btn tiny" data-fdo="adj" data-by="1" aria-label="One die more">+</button></span></p>
    <p class="ap-rollbar"><label class="ap-fsmall">Target <select data-fk="tgt.${x.id}">${them.map(y => `<option value="${y.id}" ${y.id === tgt ? 'selected' : ''}>${esc(y.name)}</option>`).join('')}</select></label>
      <label class="ap-fsmall" title="Extra damage on each attack this turn (Gunner, Barrel Roll…)">+ damage <input type="number" data-fk="plusship" value="${x.plus || 0}" min="0" style="width:3.2em"></label>${x.dbl ? '<span class="ap-ftag">next attack doubled</span>' : ''}</p>
    <div class="ap-fmods">${mods.map(g => { const fitsAny = (x.dice || []).map((y, i) => [y, i]).filter(([y]) => !y.used && dieFits(g, y.v)), once = /once per turn/i.test(g.text) && x.once?.[g.id];
      return `<div class="ap-fmod ${fitsAny.length && !once ? 'can' : ''}">${img(art('module', g.id), 'ap-fmodpic', '')}<div><b>${esc(g.name)}</b>${g.req ? ` <span class="ap-req">${esc(String(g.req).replace(/^Action Die\s*/i, ''))}</span>` : ''}<small>${esc(g.text)}</small>
        <span class="ap-rollbar">${once ? '<span class="hint">used this turn</span>' : fitsAny.map(([y, i]) => `<button type="button" class="btn tiny primary" data-fdo="mod" data-g="${g.id}" data-i="${i}">Spend the ${y.v}</button>`).join('')}</span></div></div>`; }).join('') || '<p class="hint">No Weapons or Systems modules on the ship.</p>'}</div>
    <p class="ap-rollbar">${free >= 2 ? '<button type="button" class="btn small" data-fdo="sescape" title="Spend 2 Action Dice: the pilot’s Grace Challenge Roll against the enemy’s Actions">Escape (2 dice)</button>' : ''}<button type="button" class="btn small" data-fdo="boost" title="Flee at once, no roll: 5 Fuel come off when the fight ends">Boost Escape (5 Fuel)</button>
      ${(x.dice || []).some(y => !y.used) && !x.once?.repair ? `<button type="button" class="btn small" data-fdo="repair" data-i="${(x.dice || []).findIndex(y => !y.used)}" data-big="${big ? 1 : ''}" data-tec="${tec}" title="One die and 20 Scraps: ${big ? 'd10' : 'd6'} + Tech Hull, once a turn">Repair (1 die, 20 Scraps)</button>` : ''}
      ${crew.length ? `<label class="ap-fsmall">Pilot <select data-fk="pilot" data-fdo-change="pilot">${crew.map(p => `<option value="${p.id}" data-gra="${p.stats?.gra || 0}" ${p.id === f.pilot ? 'selected' : ''}>${esc(p.name)} (Grace ${p.stats?.gra || 0})</option>`).join('')}</select></label>` : ''}</p></div>`;
}
function card(v, f, x, i, runs, gm) {
  const now = i === f.turn, e = data(x), me = meId(), mineRow = x.k === 'pc' && cloud.get(x.ref)?.owner === me, enemyCtl = runs || !gm;
  const link = e && x.ref ? `<a href="#/ap/${x.k === 'ship' ? 's' : 'e'}/${x.of || x.ref}">${esc(x.name)}</a>` : esc(x.name), diff = diffOf(x);
  const st = Object.entries(x.st || {}).filter(([, n]) => n > 0), canSt = true;
  const life = `${bar(x)}<b class="ap-fhp">${x.hp}/${x.max}</b> <span class="ap-fsmall">${isShip(x) ? 'Hull' : 'Health'}</span>${!isShip(x) ? ` · <span class="ap-fsmall" title="Comes off every hit">Armor ${x.st?.shock > 0 ? `0 (Shocked)` : x.armor || 0}</span>` : ''}
    ${isShip(x) ? ` · <span class="ap-fsmall">Shields</span> ${canSt ? `<button type="button" class="btn tiny" data-fdo="sh" data-id="${x.id}" data-by="-1" aria-label="One Shield less">−</button>` : ''}<b>${x.sh || 0}</b>${canSt ? `<button type="button" class="btn tiny" data-fdo="sh" data-id="${x.id}" data-by="1" aria-label="One Shield more">+</button>` : ''}` : ''}
    ${x.k === 'ship' ? ` · <span class="ap-fsmall">${x.acts || 1} Action${(x.acts || 1) === 1 ? '' : 's'}${x.adj ? ` (${x.adj > 0 ? '+' : ''}${x.adj} next turn)` : ''}</span>` : ''}`;
  const moves = e?.moves?.length ? `<details class="ap-fmoves" ${open(`mv.${x.id}`)}><summary>Moves${e.skill ? ` · ${esc(e.skill.name)}` : ''}</summary>${e.skill ? `<p><b>${esc(e.skill.name)}</b> ${md(e.skill.text).replace(/<\/?p>/g, '')}</p>` : ''}<ol>${e.moves.map(m => `<li><b>${esc(m.roll)}</b> ${esc(m.name || '')} <small>${md(m.text).replace(/<\/?p>/g, '')}</small></li>`).join('')}</ol></details>` : '';
  const acting = x.k === 'pc' || x.k === 'crew' ? pcTools(v, x, f, gm) : x.k === 'myship' ? shipTools(v, x, f) : '';
  const tools = !up(x) ? '' : acting ? (now ? acting : `<details class="ap-fact" ${open(`act.${x.id}`)}><summary>Act now</summary>${acting}</details>`) : e && enemyCtl ? `<p class="ap-rollbar"><button type="button" class="btn small ${now ? 'primary' : ''}" data-fdo="move" data-id="${x.id}">${now ? 'Roll its move again' : 'Roll a move'}</button></p>` : '';
  const ctl = enemyCtl || ours(x);
  const more = `<details class="ap-fmore" ${open(`more.${x.id}`)}><summary aria-label="More" title="Conditions, Beaten, Leaves the fight…">⋯</summary><p class="ap-rollbar">${ctl && (x.k === 'foe' || x.k === 'ship') ? `<button type="button" class="btn tiny" data-fdo="beaten" data-id="${x.id}">Beaten</button><button type="button" class="btn tiny" data-fdo="ally" data-id="${x.id}">${x.ally ? 'Make it an enemy' : 'On our side'}</button>` : ''}
    ${ctl ? `<button type="button" class="btn tiny" data-fdo="gone" data-id="${x.id}">${x.gone ? 'Back in the fight' : 'Leaves the fight'}</button>` : ''}
    <select data-fk="sts.${x.id}" aria-label="Add a condition">${(AP.statuses.length ? AP.statuses.map(s => s.id) : STATUS).map(s => `<option value="${s}" ${mem(`sts.${x.id}`) === s ? 'selected' : ''}>${esc(get('statuses', s)?.name || s)}</option>`).join('')}</select><input type="number" data-fk="stn.${x.id}" min="1" max="20" value="${esc(mem(`stn.${x.id}`, 1))}" style="width:3em" aria-label="Turns"><button type="button" class="btn tiny" data-fdo="st" data-id="${x.id}">Add the condition</button>
    ${ctl ? `<label class="ap-fsmall">Max <input type="number" data-fk="max.${x.id}" value="${x.max}" min="1" style="width:3.5em"></label><button type="button" class="btn tiny" data-fdo="max" data-id="${x.id}">Set</button>` : ''}</p></details>`;
  return `<li class="ap-fc k-${x.k}${now ? ' now' : ''}${up(x) ? '' : ' out'}${x.ally ? ' ally' : ''}${mineRow ? ' mine' : ''}" data-row="${x.id}">
    <div class="ap-fc-pic">${pic(x)}<span class="ap-init" title="${f.space ? 'Place in the turn order' : `Turn order: d10 ${x.d10 ?? '?'} + Grace ${x.gra || 0}`}">${x.init ?? ''}</span></div>
    <div class="ap-fc-main"><p class="ap-fc-head"><b>${link}</b>${diff ? ` <span class="ap-ftag d-${diff}">${DIFF[diff]}</span>` : ''}${x.ally ? ' <span class="ap-ftag ally">ally</span>' : ''}${mineRow ? ' <span class="ap-ftag ally">you</span>' : ''}${now ? ` <span class="ap-ftag now">${mineRow ? 'Your turn' : 'Their turn'}</span>` : ''}${x.gone ? ' <span class="ap-ftag">left</span>' : x.hp <= 0 ? ` <span class="ap-ftag">${ours(x) ? 'down' : 'beaten'}</span>` : ''}${x.join > f.round ? ' <span class="ap-ftag">joins next round</span>' : ''}</p>
      <p class="ap-fc-life">${life}</p>
      ${st.length ? `<p class="ap-fc-st">${st.map(([s, n]) => chip(x, s, n, canSt)).join('')}</p>` : ''}
      ${up(x) || x.hp <= 0 ? `<div class="ap-fc-dmg"><input type="number" min="0" max="999" data-fk="n.${x.id}" value="${esc(mem(`n.${x.id}`))}" placeholder="0" aria-label="How much"><button type="button" class="btn tiny bad" data-fdo="hit" data-id="${x.id}" title="${isShip(x) ? 'A Shield stops the whole hit' : 'Armor comes off'}">Hit</button><button type="button" class="btn tiny good" data-fdo="heal" data-id="${x.id}">Heal</button><label class="ap-fsmall" title="Ignores Armor and Shields"><input type="checkbox" data-fk="pierce.${x.id}" ${mem(`pierce.${x.id}`) ? 'checked' : ''}> ignore ${isShip(x) ? 'Shields' : 'Armor'}</label>${more}</div>` : ''}
      ${moves || tools ? `<div class="ap-fc-bot">${moves}${tools}</div>` : ''}</div></li>`;
}
function winBox(v, f, runs, s) {
  const crew = crewOf(v), n = crew.length, mode = f.exp?.mode || 'split', each = mode === 'all' ? s.exp : Math.floor(s.exp / Math.max(1, n)), rest = mode === 'all' ? 0 : s.exp - each * n, given = f.exp?.given || {};
  return `<div class="ap-fwin"><h3>Won!</h3><ul class="ap-funits">${s.units.map(u => `<li>${esc(u.name)} <span class="ap-ftag d-${u.diff}">${DIFF[u.diff] || '?'}</span> ${u.beaten ? `<b>+${u.exp} EXP</b>` : '<small>left, not beaten: no EXP</small>'}</li>`).join('')}</ul>
    <p><b>${s.exp} EXP</b> for the crew.${n > 1 ? ` <select data-fk="expmode" data-fdo-change="expmode" ${runs ? '' : 'disabled'}><option value="split" ${mode === 'split' ? 'selected' : ''}>Split it: ${Math.floor(s.exp / n)} each</option><option value="all" ${mode === 'all' ? 'selected' : ''}>Everyone gets all ${s.exp}</option></select>` : ''}${rest ? ` <small>${rest} left over: give it to someone by hand.</small>` : ''}</p>
    ${n ? `<ul class="ap-fgiven">${crew.map(c => `<li>${esc(c.name)}: ${given[c.id] !== undefined ? `+${given[c.id]} added to the sheet ✓` : f.exp?.shared ? `+${f.exp.each} waiting (it’s added when they open the voyage, or add it on the sheet)` : `+${each}`}</li>`).join('')}</ul>` : '<p class="hint">No Spacefarer is aboard: add the EXP on a sheet by hand.</p>'}
    <p class="ap-rollbar">${runs && n && !f.exp?.shared ? `<button type="button" class="btn primary" data-fdo="share">Share the EXP</button>` : ''}${(runs || v.d.mode !== 'gm') && s.units.some(u => u.beaten && !(f.looted || []).includes(u.key)) ? '<button type="button" class="btn" data-fdo="loot">Roll the loot</button>' : ''}${runs ? '<button type="button" class="btn" data-fdo="end">End the fight</button>' : ''}</p>
    ${(f.loot || []).map(l => `<div class="ap-floot"><h4>Loot from ${esc(l.name)}</h4>${l.steps.length ? chainHtml(l.steps) : '<p class="hint">No loot table for it.</p>'}</div>`).join('')}</div>`;
}
/** The fight, for the voyage page. runs: this person runs the voyage (their clicks save; everyone else's are sent to them). */
export function fightPanel(v, runs) {
  const f = v.d.fight; if (!f?.list) return '';
  setTimeout(() => fightSync(v), 0);
  const gm = v.d.mode === 'gm', now = f.list[f.turn], s = state(f), me = meId(), mine = now?.k === 'pc' && cloud.get(now.ref)?.owner === me;
  const pend = (f.pend || []).map(p => { const from = rowOf(f, p.from), to = p.to.map(id => rowOf(f, id)?.name).filter(Boolean).join(', ');
    return `<li>${esc(from?.name || '')}: ${p.kind === 'dmg' ? `${p.n} damage${p.hits > 1 ? ` × ${p.hits}` : ''} to ${esc(to)}${p.ignS ? ' (ignores Shields)' : ''}${p.ignA ? ' (ignores Armor)' : ''}` : p.kind === 'heal' ? `heals ${p.n}` : p.kind === 'shield' ? `+${p.n} Shield` : p.kind === 'st' ? `${esc(get('statuses', p.s)?.name || p.s)} ${p.n} turn${p.n === 1 ? '' : 's'} on ${esc(to)}` : `Shields gone on ${esc(to)}`}
      ${runs || !gm ? `<button type="button" class="btn tiny primary" data-fdo="apply" data-p="${p.id}">Apply</button><button type="button" class="btn tiny" data-fdo="drop" data-p="${p.id}" aria-label="Don’t apply">Skip</button>` : ''}</li>`; }).join('');
  const done = s.won || s.fled || s.lost;
  return `<div class="ap-panel ap-fight${f.space ? ' space' : ''}"><h2>${f.space ? 'Space battle' : 'Fight'} <small>round ${f.round}${now && !done ? ` · ${esc(now.name)}’s turn` : ''}</small></h2>
    ${mine && !done ? '<p class="ap-fyour">It’s your turn: attack, use something, or Escape, then press <b>Next turn</b>.</p>' : ''}
    <details class="ap-fhow" ${open('how')}><summary>How a turn works</summary>${f.space ? '<p>Your ship rolls its Action Dice at the start of its turn. Spend each die on a module that takes that number (shown on each module), escape with 2 dice, or repair with 1. Each Shield stops one whole hit. Enemy ships roll a move for each of their Actions.</p>' : '<p>On your turn: one Main action (a weapon attack, a hack, cybertech or Escape) and one Side action (an item), or two Side actions. Hits always land: roll the damage, the target’s Armor comes off. Enemies roll a d10 on their move list and go for the next of you in the turn order.</p>'}<p>Damage waiting under “To apply” is only put on when someone presses Apply, so a dodge or a missed grenade can be skipped. Conditions count down at the start of each one’s own turn.</p></details>
    ${s.won ? winBox(v, f, runs, s) : s.fled ? `<div class="ap-fwin"><h3>You got away.</h3><p>${f.boost ? 'Boost Escape: 5 Fuel come off when the fight ends. ' : ''}A hex you flee from stays unexplored.</p>${runs ? '<p class="ap-rollbar"><button type="button" class="btn primary" data-fdo="end">End the fight</button></p>' : ''}</div>` : s.lost ? `<div class="ap-fwin lost"><h3>The crew is down.</h3><p>Roll for an Abyssal Scar${scarTable() ? ` on ${md(`[[t:${scarTable().id}]]`).replace(/<\/?p>/g, '')}` : ''}.</p>${runs ? '<p class="ap-rollbar"><button type="button" class="btn" data-fdo="end">End the fight</button></p>' : ''}</div>` : ''}
    <ol class="ap-fcards">${f.list.map((x, i) => card(v, f, x, i, runs, gm)).join('')}</ol>
    ${pend ? `<div class="ap-fpend"><h3>To apply</h3><ul>${pend}</ul>${(runs || !gm) && f.pend.length > 1 ? '<button type="button" class="btn small" data-fdo="applyall">Apply them all</button>' : ''}</div>` : ''}
    ${!done ? `<p class="ap-rollbar ap-fnext"><button type="button" class="btn primary" data-fdo="next">Next turn</button>${f.round === 1 && !f.first && (runs || !gm) ? '<button type="button" class="btn small" data-fdo="first" title="An Anomaly or a story reason: the crew acts first this fight">Crew moves first</button>' : ''}
      <span class="ap-froll"><input data-fk="roll" value="${esc(mem('roll', '2d6'))}" aria-label="Dice to roll" style="width:5em"><button type="button" class="btn small" data-fdo="roll">Roll</button></span>${runs ? '<button type="button" class="btn small" data-fdo="end">End the fight</button>' : ''}</p>
      ${runs ? `<details class="ap-fadd" ${open('add')}><summary>Add an enemy or ship</summary>${fightPicker('add')}</details>` : ''}` : ''}
    <ol class="ap-flog" reversed aria-label="Fight log">${[...f.log].reverse().map(l => `<li>${md(l).replace(/<\/?p>/g, '')}</li>`).join('')}</ol></div>`;
}

// ------------------------------------------------------------------ the buttons
/** The fight's buttons (and the picker's), for the voyage page. put saves the voyage (the runner); act sends a crew member's request. */
export function fightEvents(root, id, { put, act } = {}) {
  ACT = act || null;
  const voyage = () => book.get(id);
  const send = op => { const v = voyage(); if (!v) return; if (book.mine(v)) { if (!v.d.fight?.list) return; const f = fightAct(v.d.fight, op, v); if (f) put({ fight: f }); } else (act || (o => sendAct(v, o)))({ op: 'fight', ...op }); };
  const myName = () => cloud.who()?.me?.name || '';
  root.addEventListener('input', e => { const k = e.target.dataset?.fk; if (!k) return; MEM[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; if (k === 'fpq') { const box = e.target.closest('[data-fpicker]'); const sel = box?.querySelector('[data-fk="fpsel"]'); if (sel) { const q = e.target.value.toLowerCase(); let first = null; for (const o of sel.querySelectorAll('option')) { const show = !q || o.textContent.toLowerCase().includes(q); o.hidden = !show; if (show && !first) first = o; } for (const g of sel.querySelectorAll('optgroup')) g.hidden = ![...g.children].some(o => !o.hidden); if (first) { sel.value = first.value; MEM.fpsel = first.value; } } } });
  root.addEventListener('change', e => {
    const t = e.target, k = t.dataset?.fk; if (!k) return; MEM[k] = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.fdoChange === 'expmode') send({ do: 'expmode', mode: t.value });
    if (t.dataset.fdoChange === 'pilot') { const o = t.selectedOptions[0]; send({ do: 'pilot', ch: t.value, gra: Number(o?.dataset.gra) || 0, name: o?.textContent.replace(/\s*\(.*$/, '') || '' }); }
    if (k === 'plusship') send({ do: 'plus', n: Number(t.value) || 0 });
  });
  root.addEventListener('click', e => {
    const sm = e.target.closest('summary'), dt = sm?.parentElement; if (dt?.dataset?.fo) MEM[`open.${dt.dataset.fo}`] = !dt.open;
    const b = e.target.closest('button'); if (!b || !root.contains(b)) return; const x = b.dataset, v = voyage(); if (!v) return;
    if (x.fpick !== undefined || x.fadd !== undefined) { const refs = picked(b.closest('[data-fpicker]')); if (!refs.length) return; if (x.fadd !== undefined) return send({ do: 'add', refs }); if (book.mine(v)) startFight(id, refs, { put, crew: crewOf(v) }); else send({ do: 'start', refs }); return; }
    const op = x.fdo; if (!op) return; const f = v.d.fight;
    if (op === 'fpadd') { const ref = b.closest('[data-fpicker]')?.querySelector('[data-fk="fpsel"]')?.value; if (ref) PICKS.push({ ref, n: num(mem('fpn', 1), 1, 12) }); MEM.fpq = ''; return rerender(root, b); }
    if (op === 'fpown') { const o = { name: mem('own.name') || 'An enemy', hp: mem('own.hp', 10), armor: mem('own.armor', 0), gra: mem('own.gra', 1), dmg: mem('own.dmg', 'd6'), diff: mem('own.diff', 'easy'), ship: !!mem('own.ship') }; PICKS.push({ ref: o, n: 1 }); return rerender(root, b); }
    if (op === 'fpdel') { PICKS.splice(Number(x.i), 1); return rerender(root, b); }
    if (!f?.list) return;
    const val = k => mem(k, root.querySelector(`[data-fk="${k}"]`)?.value ?? '');
    if (op === 'hit' || op === 'heal') { send({ do: op, id: x.id, n: Number(val(`n.${x.id}`)) || 0, pierce: !!mem(`pierce.${x.id}`), name: myName() }); MEM[`n.${x.id}`] = ''; return; }
    if (op === 'st') { if (x.s) return send({ do: 'st', id: x.id, s: x.s, n: Number(x.n) || -1 }); const s = val(`sts.${x.id}`) || STATUS[0]; return send({ do: 'st', id: x.id, s, n: Number(val(`stn.${x.id}`)) || 1 }); }
    if (op === 'max') return send({ do: 'max', id: x.id, n: Number(val(`max.${x.id}`)) || 1 });
    if (['next', 'first', 'applyall', 'dice', 'boost', 'sescape', 'loot'].includes(op)) return send({ do: op, name: myName() });
    if (['beaten', 'gone', 'ally', 'move'].includes(op)) return send({ do: op, id: x.id });
    if (op === 'sh') return send({ do: 'sh', id: x.id, by: Number(x.by) });
    if (op === 'apply' || op === 'drop') return send({ do: op, p: x.p });
    if (op === 'adj') return send({ do: 'adj', by: Number(x.by) });
    if (op === 'reroll') return send({ do: 'reroll', i: Number(x.i), name: myName() });
    if (op === 'roll') return send({ do: 'roll', dice: val('roll') || '2d6', name: myName() });
    const me = f.list.find(y => y.k === 'myship');
    if (op === 'mod') return send({ do: 'mod', mod: x.g, i: Number(x.i), tgt: val(`tgt.${me?.id}`) });
    if (op === 'repair') return send({ do: 'repair', i: Number(x.i), big: !!x.big, tec: Number(x.tec) || 0, name: myName() });
    const by = rowOf(f, x.by || '');
    if (op === 'escape' && by) return send({ do: 'escape', by: by.id });
    if (op === 'note' && by) { const t = val(`note.${by.id}`); if (!t.trim()) return; MEM[`note.${by.id}`] = ''; return send({ do: 'note', by: by.id, text: t }); }
    if ((op === 'attack' || op === 'hack' || op === 'item') && by) {
      const c = by.k === 'pc' ? sheet(v, by.ref) : null, stats = c?.stats || by.stats || {}, base = { by: by.id, tgt: val(`tgt.${by.id}`), plus: Number(val(`plus.${by.id}`)) || 0, stats };
      if (op === 'attack') { const w = c ? c.weapons[Number(x.w)] : null, g = c ? get('gear', w?.id) : get('gear', get('roles', by.role)?.gear?.[Number(x.w)]); if (!g?.dmg) return; return send({ do: 'attack', ...base, dice: String(g.dmg), label: w?.name || g.name }); }
      if (op === 'hack') { const g = get('gear', x.g); if (!g) return; const cost = Number(/(\d+)\s+Energy/i.exec(g.req || g.text || '')?.[1]) || 0; if (c && cost && mayEdit(c.id)) save({ ...one(c.id), energy: Math.max(0, (one(c.id)?.energy ?? 0) - cost) }, cloud.get(c.id)?.owner);
        return send({ do: 'hack', ...base, dice: g.dmg ? String(g.dmg) : '', label: g.name, text: g.text }); }
      if (op === 'item' && c) { const i = Number(val(`item.${by.id}`) || 0), it = c.inv[i]; if (!it) return; const g = get('gear', it.id);
        if (mayEdit(c.id)) { const s = one(c.id); if (s) { const inv = s.inv.map((y, k) => (k === i ? { ...y, n: y.n - 1 } : y)).filter(y => y.n > 0); save({ ...s, inv }, cloud.get(c.id)?.owner); } }
        return send({ do: 'item', ...base, label: it.name || g?.name || it.id, text: g?.text || '' }); }
    }
    if (op === 'share' && book.mine(v)) { const s = state(f), crew = crewOf(v), n = crew.length; if (!s.won || !n) return; const each = f.exp?.mode === 'all' ? s.exp : Math.floor(s.exp / n), given = {};
      for (const c of crew) if (f.exp?.given?.[c.id] === undefined && mayEdit(c.id)) { const sh = one(c.id); if (sh) { save({ ...sh, exp: sh.exp + each }, cloud.get(c.id)?.owner); given[c.id] = each; } }
      return send({ do: 'gave', given, each, total: s.exp }); }
    if (op === 'end' && book.mine(v)) return endFight(v, put);
  });
}
export const _end = (v, put) => endFight(v, put);
const rerender = (root, b) => { const box = b.closest('[data-fpicker]'); if (box) box.outerHTML = fightPicker(box.dataset.fpicker); };
/** Ends the fight: the journal says what happened, your ship's Hull goes back on the starship (Shields to 0), hired crew keep their Health. */
export function endFight(v, put) {
  const f = structuredClone(v.d.fight), s = state(f), crew = crewOf(v), me = f.list.find(x => x.k === 'myship'), d = v.d;
  for (const x of f.list) if (x.k === 'pc' && x.hv && mayEdit(x.ref)) { const c = one(x.ref); if (c && c.hp !== x.hp) save({ ...c, hp: x.hp }, cloud.get(x.ref)?.owner); }
  const given = f.exp?.given || {}, lootNames = (f.loot || []).flatMap(l => l.steps.map(st => { const row = get('tables', st.table)?.rows?.[st.at]; return row?.name || row?.text || ''; })).filter(Boolean);
  const text = [`A ${f.space ? 'space battle' : 'fight'} ended${s.won ? ': won' : s.fled ? ': the crew got away' : s.lost ? ': the crew went down' : ''}.`, `${s.units.map(u => `${u.name}${u.beaten ? ' (beaten)' : ''}`).join(', ')}.`,
    s.won && s.exp ? `${s.exp} EXP${crew.length ? `: ${crew.map(c => `${c.name} ${given[c.id] !== undefined ? `+${given[c.id]}` : 'still to add'}`).join(', ')}` : ' to add by hand'}.` : '',
    lootNames.length ? `Loot: ${lootNames.join(', ')}.` : s.won ? 'Loot not rolled.' : '', f.boost ? '5 Fuel spent on a Boost Escape.' : ''].filter(Boolean).join(' ');
  const ship = { ...(d.ship || {}) }; let shipChanged = false;
  if (me) { ship.hull = me.hp; ship.shields = 0; shipChanged = true; }
  if (f.boost) { ship.fuel = Math.max(0, (ship.fuel ?? 20) - 5); shipChanged = true; }
  for (const x of f.list) if (x.k === 'crew' && ship.crew?.[x.at]) { ship.crew = ship.crew.map((c, i) => (i === x.at ? { ...c, hp: x.hp } : c)); shipChanged = true; }
  const doneKeys = s.won && f.key ? [...new Set([...(f.done || []), f.key])] : f.done || [];
  put({ fight: { ...f, on: false, won: s.won, fled: s.fled, done: doneKeys, pend: [] }, ...(shipChanged ? { ship } : {}), log: [...(d.log || []), { c: d.cycle || 0, s: d.s || 0, h: d.at || 0, text, at: Date.now() }].slice(-400) });
}
