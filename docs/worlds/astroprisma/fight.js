// Fights in a voyage, on foot and in space. Kept on the voyage (d.fight), so the whole crew sees them live. Whoever runs the voyage
// saves them; anyone else's clicks go to the runner as acts ({ op: 'fight', do, ... }) and fightAct() applies them there.
// On foot every combatant rolls d10 + Grace once (ties: the higher base Grace, then a roll-off). In space the pilot makes a Grace
// Challenge Roll against the toughest enemy ship, which adds its Actions; enemy ships go in order of difficulty. An enemy rolls its
// d10 move list once per Action. Everything about the content (moves, modules, skills, loot, rule numbers) is read from AP at run time:
// nothing from the books is written here. Every die is rolled through dice.js, so dice typed in at the table work too.
import { esc } from '../../js/shared/text.js';
import { book } from '../../js/shared/saved.js';
import { cloud } from '../../js/shared/cloud.js';
import { AP, get, md, FACTIONS } from './data.js';
import { roll, fits, onTable, challenge } from './dice.js';
import { rollChain, chainHtml } from './chain.js';
import { STATUS, one, save } from './crew.js';
import * as CR from './crew.js';
import * as EF from './effects.js';
import { actionDice } from './starship.js';
import { art, img } from './art.js';
import * as TB from './table.js';

// Fallbacks only, for packs that don't carry the Enemy Difficulty table or the combat rules' numbers.
const EXP = { easy: 1, medium: 3, hard: 6, boss: 10 }, RANK = { easy: 1, medium: 2, hard: 3, boss: 4 }, LOOT = { easy: 1, medium: 2, hard: 3, boss: 3 };
const DODGE = /\bdodge\s+(?:an?\s+)?(?:incoming\s+)?(?:enemy\s+)?ship\s+attack/i;
const DIFF = { easy: 'Easy', medium: 'Medium', hard: 'Hard', boss: 'Boss' }, STAT = { VIG: 'vig', GRA: 'gra', MIN: 'min', TEC: 'tec' };
const SW = { VIGOR: 'vig', GRACE: 'gra', MIND: 'min', TECH: 'tec', VIG: 'vig', GRA: 'gra', MIN: 'min', TEC: 'tec' }, SNAME = { vig: 'Vigor', gra: 'Grace', min: 'Mind', tec: 'Tech' };
let TEST = null;
const rng = n => (TEST ? TEST(n) : roll(`d${n}`).total), d = n => rng(n), R = t => (TEST ? roll(t, TEST) : roll(t));
const ch = (mine, theirs, tie = 'fail') => (TEST ? challenge(mine, theirs, tie, TEST) : challenge(mine, theirs, tie));
const onT = (t, opt) => (TEST ? onTable(t, [], TEST, opt) : onTable(t, [], undefined, opt));
/** For the tests: fixed dice (null: back to dice.js). */
export const _dice = f => { TEST = f || null; };
const uid = () => Math.random().toString(36).slice(2, 8);
const num = (x, lo = 0, hi = 999) => Math.max(lo, Math.min(hi, Math.round(Number(x)) || 0));
const str = (x, n = 200) => String(x ?? '').slice(0, n);
const okDice = t => { const s = String(t || ''); return s.length <= 30 && /\d/.test(s) && /^[0-9d+\-×x* ]*$/i.test(s.replace(/\b(?:VIG|GRA|MIN|TEC)\b/gi, '')) && (s.match(/\d*d\d+/gi) || []).every(p => (Number(p.split(/d/i)[0]) || 1) <= 20); };
const ruleNum = (id, re, dflt) => { const m = re.exec(String(get('rules', id)?.text || '').replace(/\*\*/g, '')); return m ? Number(m[1]) : dflt; };
const crit = () => ruleNum('critical-condition', /(\d+)\s+Hull or less/i, 10);
const repairCost = () => ruleNum('ship-repair', /(\d+)\s+Scraps/i, 20);
const boostCost = () => ruleNum('space-escape', /pay\s+(\d+)\s+Fuel/i, 5);
const safe = (f, dflt) => { try { return f(); } catch { return dflt; } };
const allStats = c => Object.fromEntries(Object.keys(SNAME).map(k => [k, safe(() => CR.statOf(c, k), c?.stats?.[k] || 0)]));
const marks = c => safe(() => EF.scarMarks?.(c), null) || {};
const maxOf = c => safe(() => CR.maxHealth?.(c), 0) || safe(() => EF.maxHp?.(c), 0) || 20;

export const isShip = x => x.k === 'ship' || x.k === 'myship';
/** On the crew's side: Spacefarers, hired crew, your ship, and anyone marked as an ally. */
export const ours = x => x.k === 'pc' || x.k === 'crew' || x.k === 'myship' || !!x.ally;
const up = x => !x.gone && x.hp > 0;
const acts = x => (up(x) || (x.wreck && !x.gone));
const data = x => x.own || (x.k === 'foe' ? get('enemies', x.ref) : x.k === 'ship' ? get('ships', x.ref) : null);
const diffOf = x => x.own?.diff || (x.of && x.pi === undefined ? get('ships', x.of)?.diff : data(x)?.diff) || '';
const rowOf = (f, id) => f.list.find(y => y.id === id);
const myShip = f => f.list.find(y => y.k === 'myship');
const isCrit = x => isShip(x) && x.hp > 0 && x.hp <= crit();
const scarTable = () => get('tables', 'abyssal-scars') || AP.tables.find(t => t.group === 'scars');
const lootTable = () => get('tables', 'loot-rewards') || AP.tables.find(t => t.group === 'loot' && /\//.test(t.dice || ''));
const bossTable = () => get('tables', 'boss-rewards');
/** A stat of a combatant: its own, a Spacefarer's (with implants), or your ship's (the best of the crew aboard). */
const rowStat = (y, k) => (k === 'armor' ? y?.armor || 0 : Number(y?.stats?.[k] ?? (k === 'gra' ? y?.gra : 0)) || 0) + (Number(y?.buff?.[k]) || 0);
const modText = mods => (mods || []).map(id => get('gear', id)?.text || '').join(' \n ');
/** The words that give a combatant its passive powers: your ship's modules, an enemy ship's skill (and its flagship's), an enemy's skill. */
const skillText = x => (x.k === 'myship' ? modText(x.mods) : x.k === 'ship' ? `${data(x)?.skill?.text || ''} \n ${x.of ? get('ships', x.of)?.skill?.text || '' : ''}` : x.k === 'foe' ? data(x)?.skill?.text || '' : '').replace(/\*\*/g, '');
const rolesText = f => (f.roles || []).map(id => get('roles', id)?.passive || '').join(' \n ');
const stId = w => { const s = String(w || '').toLowerCase(); return s.startsWith('stun') ? 'stun' : s.startsWith('overheat') ? 'overheat' : s.startsWith('shock') ? 'shock' : s.startsWith('breach') ? 'breach' : s.startsWith('silenc') ? 'silence' : s.startsWith('immun') ? 'immunity' : ''; };
/** The conditions a combatant's skill says it can't get ("Can't be Stunned", "Shock has no effect on it"). */
const resists = (x, s) => [...skillText(x).matchAll(/\b(?:can'?t|cannot)\s+be\s+(\w+)|\b(\w+)\s+has\s+no\s+effect\s+on\s+it/gi)].some(m => stId(m[1] || m[2]) === s);
const hackProof = x => /\bHACKS?\s+have\s+no\s+effect/i.test(skillText(x));
const stName = s => get('statuses', s)?.name || s;
/** Difficulty, read from the Enemy Difficulty table: EXP and the loot dice. */
const diffRow = k => { const t = get('tables', 'enemy-difficulty') || AP.tables.find(y => /difficulty/i.test(y.name || '') && (y.rows || []).some(r => /^easy$/i.test(r.name || ''))); return (t?.rows || []).find(r => String(r.name || '').toLowerCase() === k) || null; };
const expOf = k => { const r = diffRow(k), n = Number(r?.gain?.exp ?? /\+(\d+)\s*EXP/i.exec(r?.text || '')?.[1]); return r && Number.isFinite(n) ? n : EXP[k] || 0; };
const lootDice = k => /roll\s+(\d*d\d+)\s+for loot/i.exec(diffRow(k)?.text || '')?.[1] || (LOOT[k] ? `${LOOT[k]}d6` : '');

// ------------------------------------------------------------------ reading numbers out of a move or module's own text
const DMG = /(?<![+\-−\w])(\d*d\d+|\d+|X)(?:\s*([+×x*])\s*(VIG|GRA|MIN|TEC|\d*d\d+|\d+))?\s+damage\b/i;
const HEAL = /\b(?:heals?|restores?|regains?)\s+(\d*d\d+|\d+)(?:\s*([+×x*])\s*(VIG|GRA|MIN|TEC|\d+))?\s*(?:HP|Hull|Health)\b/i;
const STW = String.raw`(stun\w*|overheat\w*|shock\w*|breach\w*|silenc\w*)`;
const STRE = new RegExp(String.raw`\b${STW}(?:\s+(?:and|&)\s+${STW})?\s+(?:the\s+target\s+|the\s+enemy\s+|one\s+enemy\s+|an\s+enemy\s+|every\s+enemy\s+|all\s+enemies\s+|you\s+|it\s+|them\s+|target\s+)?for\s+(\d+|X|VIG|GRA|MIN|TEC)\s+turns?`, 'gi');
/** "d8 + TEC", "X", "d6 × GRA", "3d6" as a number: { t, s } (s says how it was made). X is the die already rolled. max: every die at its highest. */
export function amount(base, op, arg, n = 0, stats = {}, max = false) {
  const one = s => {
    if (/^x$/i.test(s)) return { t: n, s: String(n) };
    if (/d/i.test(s)) { if (max) { const [a, b] = String(s).toLowerCase().split('d'), t = (Number(a) || 1) * Number(b); return { t, s: `${s} at its highest = ${t}` }; } const r = R(s); return { t: r.total, s: `${s} → ${r.dice.join('+')}` }; }
    const k = STAT[String(s).toUpperCase()]; if (k) return { t: stats[k] || 0, s: `${s.toUpperCase()} ${stats[k] || 0}` };
    return { t: Number(s) || 0, s: String(s) };
  };
  const a = one(base); if (!op) return a; const b = one(arg);
  return op === '+' ? { t: a.t + b.t, s: `${a.s} + ${b.s}` } : { t: a.t * b.t, s: `${a.s} × ${b.s}` };
}
/** A gear damage text ("d8 + TEC", "2d6 + VIG", "d6 × GRA") rolled with these stats, plus a flat bonus. max: the highest it can roll (Hyperdrive). */
export function calc(text, stats = {}, plus = 0, max = false) {
  const m = /^\s*(\d*d\d+|\d+)(?:\s*([+×x*])\s*(VIG|GRA|MIN|TEC|\d*d\d+|\d+))?(?:\s*([+-])\s*(\d+))?/i.exec(String(text || ''));
  if (!m) return null; const a = amount(m[1], m[2], m[3], 0, stats, max); let t = a.t, s = a.s;
  if (m[4]) { t += (m[4] === '-' ? -1 : 1) * Number(m[5]); s += ` ${m[4]} ${m[5]}`; }
  if (plus) { t += plus; s += ` ${plus < 0 ? '−' : '+'} ${Math.abs(plus)}`; }
  return { t: Math.max(0, t), s };
}
/** What a move or module text does, read from its words: damage, hits, healing, Shields, conditions, and the "next turn" effects. n = the die rolled. */
export function effect(text, n = 0, stats = {}) {
  const t = String(text || ''), fx = {}, m = DMG.exec(t), h = HEAL.exec(t);
  if (m) { fx.dmg = amount(m[1], m[2], m[3], n, stats); fx.hits = /\bX times\b/i.test(t) ? n : /\btwice\b(?![^.]*\bkeep)/i.test(t) ? 2 : Number(/\b(\d+) times\b/i.exec(t)?.[1]) || 1; }
  if (h) fx.heal = amount(h[1], h[2], h[3], n, stats);
  const sh = /\bgains?\s+(\d+)\s+Shields?/i.exec(t); if (sh) fx.shield = Number(sh[1]);
  if (/\b(?:destroy|strip|remove)\w*\b[^.]*\bShields\b/i.test(t) && !sh) fx.strip = true;
  fx.sts = [];
  for (const s of t.matchAll(STRE)) { const k = amount(s[3], null, null, n, stats).t; for (const w of [s[1], s[2]].filter(Boolean)) { const id = stId(w); if (id && k > 0) fx.sts.push({ s: id, n: k }); } }
  const im = /\bImmune\s+for\s+(\d+|X|VIG|GRA|MIN|TEC)\s+turns?/i.exec(t); if (im) fx.imm = amount(im[1], null, null, n, stats).t; else if (/\bis\s+Immune\s+(?:this turn|until the start of (?:the|its|your) next turn)/i.test(t)) fx.imm = 1;
  fx.immHit = /\bbecomes?\s+Immune\s+until\s+(?:it|you)\s+deals?\s+direct\s+damage/i.test(t);
  fx.st = fx.sts[0] || (fx.imm ? { s: 'immunity', n: fx.imm } : undefined);
  fx.ignS = /ignor\w*\s+(?:\w+\s+(?:or|and)\s+)?Shields/i.test(t); fx.ignA = /ignor\w*\s+Armor/i.test(t);
  fx.all = /\b(?:every|all)\s+(?:of\s+you\b|(?:\w+\s+){0,2}?(?:ships?|enem\w*|targets?|crew|allies)\b)/i.test(t) && !/\b(?:every|all)\s+compartments?\b/i.test(t);
  fx.dblNext = /\bnext attack\b[^.]*\bdouble damage/i.test(t); fx.dblTurn = /\bdouble damage next turn/i.test(t); fx.dblAll = /\bevery compartment deals double damage this turn/i.test(t);
  fx.plusAll = Number(/\bevery compartment deals \+(\d+) damage next turn/i.exec(t)?.[1]) || 0;
  fx.more = /\b(?:gets?|has|gains?)\s+(?:one|an|1)\s+extra\s+Actions?\b[^.]*\bnext turn|\bmoves twice on its next turn/i.test(t) ? 1 : 0;
  const jam = /\b(\d+)\s+Action Dic?e\s+less\b|(?:^|\s)-(\d+)\s+Action Dic?e\b/i.exec(t); if (jam) fx.jam = Number(jam[1] || jam[2]);
  const only = /\bonly\s+(\d+)\s+Action Dic?e\s+next turn/i.exec(t); if (only) fx.jamTo = Number(only[1]);
  fx.low = /\btreat its highest Action Die as a 1\b/i.test(t);
  fx.skip = /\bskips?\s+(?:its|their|your)\s+next\s+turn/i.test(t);
  fx.pin = /\bcan'?t escape on (?:its|your|their) next turn/i.test(t);
  const wk = /\bdeals?\s+-(\d+)\s+damage\s+(?:on\s+)?(?:your|its|their)?\s*next\s+turn/i.exec(t); if (wk) fx.weak = Number(wk[1]);
  fx.twice = /\broll\w*\s+(?:the\s+)?damage\s+twice\s+and\s+keeps?\s+the\s+higher/i.test(t);
  fx.freeHack = /\bnext HACK needs no (?:MIN|MIND) roll/i.test(t);
  fx.joins = [...t.matchAll(/\[\[e:([a-z0-9-]+)(?:\|[^\]]*)?\]\]\s+joins the fight/gi)].map(x => x[1]);
  return fx;
}
const joinFx = (a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b)) if (v && (!Array.isArray(v) || v.length) && !out[k]) out[k] = v; out.sts = [...(a.sts || []), ...(b.sts || [])]; if (!a.dmg && b.dmg) out.hits = b.hits; return out; };
/** Whether an Action Die showing v can pay for a module ("Action Die 3-5", "Spend a 6", "any die"). */
export function dieFits(g, v) {
  const req = String(g?.req || ''), text = String(g?.text || '');
  if (/\bX\b|\bany\b/i.test(req) || /\bspend any die\b/i.test(text)) return true;
  const m = /(?:Action Die|die of|Spend an?)\s+(?:showing\s+)?(\d)(?:\s*-\s*(\d))?/i.exec(`${req} ${text}`); if (!m) return true;
  const a = Number(m[1]), b = m[2] ? Number(m[2]) : a; return v >= a && v <= b;
}
const startShields = (text, first) => { const m = /start\w*\s+(?:every\s+|a\s+|each\s+)?(?:space\s+)?fight\s+with\s+(\d+)\s+Shields?([^.]*)/i.exec(text || ''); return !m ? 0 : /not first/i.test(m[2]) && first ? 0 : Number(m[1]); };
const bonus = (text, re) => (text.match(new RegExp(re.source, 'gi')) || []).reduce((n, s) => { const v = re.exec(s)?.[1]; return n + (/^(one|an?)$/i.test(v || '') ? 1 : Number(v) || 0); }, 0);
/** Action Dice for your ship this turn: its Engines, and the bonuses its modules, training and the crew name. */
export function diceCount(x) {
  const t = modText(x.mods), base = actionDice(x.mods) || 2;
  const first = x.turns ? 0 : bonus(t, /\+(\d+)\s+Action Dic?e\s+on\s+your\s+first\s+(?:combat\s+)?turn/i);
  const full = x.hp >= x.max ? bonus(t, /\+(\d+)\s+Action Dic?e\s+while\s+your\s+ship\s+is\s+at\s+20\s+Hull/i) : 0;
  const crt = x.hp > 0 && x.hp <= crit() ? bonus(t, /\+(\d+)\s+Action Dic?e\s+while\s+(?:your\s+ship\s+is\s+)?in\s+critical/i) : 0;
  const fight = Number(x.fx?.dice) || 0;
  return { n: Math.max(0, base + first + full + crt + fight + (x.adj || 0)), base, first, full, crit: crt, fight, adj: x.adj || 0 };
}
/** Armor from the gear carried: the best Armor Set (only one counts), plus equipped weapons and installed cybertech that give Armor. */
export function gearArmor(c) {
  let set = 0, more = 0; const n = g => Number(/\+(\d+)\s*Armor\b/i.exec(g?.text || '')?.[1] || 0);
  for (const x of c.inv || []) { const g = get('gear', x.id); if (g && (g.kind === 'armor' || g.wear === 'armor')) set = Math.max(set, n(g)); }
  for (const id of [...(c.weapons || []).map(w => w.id), ...(c.cyber || [])]) more += n(get('gear', id));
  return set + more;
}
export const armorOf = c => Math.max(Number(c.armor) || 0, gearArmor(c));
/** A drone's abilities from its text: "Name (2 Energy): what it does." */
export const droneAbilities = g => [...String(g?.text || '').matchAll(/([A-Z][\w' -]{1,30}?)\s*\((\d+)\s+Energy\):\s*([^.]*\.)/g)].map(m => ({ name: m[1].trim(), cost: Number(m[2]), text: m[3].trim() }));

// ------------------------------------------------------------------ Test Flight training (kept on the sheet's svc), contraband, the player-count guide
/** How many space battles a Test Flight success lasts ("your next 2 space battles"), from its text. */
export const flightBattles = s => Number(/\bnext\s+(\d+)\s+space\s+(?:battles|fights)/i.exec(s?.text || '')?.[1]) || 1;
const svcKey = (p, s) => `${p}-${s.id}`.slice(0, 40);
/** Space battles a Test Flight success still gives this sheet. market.js keeps the success as svc['won-<service id>'] = the cycle; a fight
 * that uses it writes svc['seen-<id>'] = that cycle and svc['left-<id>'] = what's left (fightSync, on the sheet owner's device). */
export function flightLeft(c, s) {
  const won = c?.svc?.[svcKey('won', s)]; if (won === undefined || won === null || !Number.isFinite(Number(won))) return 0;
  return c.svc[svcKey('seen', s)] === won ? Math.max(0, Number(c.svc[svcKey('left', s)]) || 0) : flightBattles(s);
}
/** The training the crew still has for a space battle: { first, dice, used: [{ ch, id, won, left }], names }. */
export function flightBonus(crew) {
  const out = { first: false, dice: 0, used: [], names: [] };
  for (const s of AP.services || []) {
    const ok = /\bsuccess[,:]?\s*([^.]*)/i.exec(s.text || '')?.[1] || ''; if (!/space\s+(?:battle|fight)/i.test(ok)) continue; let got = false;
    for (const c of crew || []) { const left = flightLeft(c, s); if (left > 0) { out.used.push({ ch: c.id, id: s.id, won: c.svc[svcKey('won', s)], left }); got = true; } }
    if (!got) continue; out.names.push(String(s.name || '').split(':').pop().trim());
    if (/\b(?:moves?|goes|go)\s+first\b/i.test(ok)) out.first = true; out.dice += Number(/\+(\d+)\s+Action Dic?e/i.exec(ok)?.[1]) || 0;
  }
  return out;
}
const illegal = g => !!g && (/contraband/i.test(g.name || '') || /^\s*(?:illegal|contraband)\b/i.test(g.text || ''));
/** A sheet without its contraband (lost with a space battle): { c, lost: [names] }. */
export function dropContraband(c) {
  const lost = [], inv = (c.inv || []).filter(x => { const g = get('gear', x.id); if (illegal(g) || /contraband/i.test(x.name || '')) { lost.push(x.name || g?.name || x.id); return false; } return true; });
  return { c: { ...c, inv }, lost };
}
/** The multiplayer guide's row for this many players: { hp, extra, boss } (more Health for every enemy, extra enemies, more moves for bosses). */
export function scaling(n) {
  for (const line of String(get('rules', 'multiplayer-combat')?.text || '').split('\n')) {
    const c = line.split('|').map(s => s.trim()).filter(Boolean); if (parseInt(c[0], 10) !== n || c.length < 4) continue;
    return { hp: Number(/\+(\d+)/.exec(c[1])?.[1]) || 0, extra: Number(/(\d+)/.exec(c[2])?.[1]) || 0, boss: Number(/\+(\d+)/.exec(c[3])?.[1]) || 0 };
  }
  return null;
}
/** A flagship (fan rules): a ship made of compartments whose book has a rule that compartments flee. Its rules, read from that text. */
function flagOf(refs) {
  for (const r of refs || []) {
    const s = typeof r === 'string' ? get('ships', r) : null; if (!s?.parts?.length) continue;
    const rule = (AP.rules || []).find(x => (x.src || '') === (s.src || '') && /compartment/i.test(x.text || '') && /\bflees\b/i.test(x.text || '')); if (!rule) continue;
    const rt = String(rule.text).replace(/\*\*/g, ''), sk = String(s.skill?.text || '').replace(/\*\*/g, '');
    return { id: s.id, first: /\btakes?\s+(?:your|its)\s+turn\s+first\b/i.test(rt) && !/\b(?:it|the flagship) (?:goes|acts) first\b/i.test(sk), flee: /\bcompartment\b[^.]*\b(?:destroyed|wrecked)\b[^.]*\bflees\b/i.test(rt) && !/\bdoes not flee\b/i.test(sk),
      boostOnly: /\bonly\b[^.]*\bBoost Escape\b/i.test(rt), freeBoost: /Boost Escape without spending Fuel/i.test(sk), restore: Number(/\b(?:start of every fight|every fight|each fight)\b[^.]*?(\d+)\s+Hull/i.exec(sk)?.[1]) || 0, wreckDie: Number(/roll a d(\d+) instead of a d10/i.exec(rt)?.[1]) || 0 };
  }
  return null;
}

// ------------------------------------------------------------------ setting up
/** What an encounter row asks you to fight: one choice per option the text names in bold (**Side with…**: fight 2 X), each with its
 * enemies repeated by the count in front of them ("3 [[e:id]]", "two"), or one choice with everything the row lists. When the options
 * only say whom they favour ("**Fight the two fighters**: +2 ISF, -1 WARG"), the side you fight is the one that loses Favor. */
export function fightChoices(row) {
  if (!row?.fight?.length) return [];
  const WORD = { a: 1, an: 1, the: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  const refsIn = s => { const out = []; for (const m of String(s).matchAll(/(?:\b(\d+|a|an|the|one|two|three|four|five|six)\s+(?:[A-Z][\w.-]*\s+)?)?\[\[([es]):([a-z0-9-]+)(?:\|[^\]]+)?\]\]/gi)) { if (!row.fight.includes(m[3])) continue; const k = Math.min(12, Number(m[1]) || WORD[String(m[1] || '').toLowerCase()] || 1); for (let i = 0; i < k; i++) out.push(m[3]); } return out; };
  const text = String(row.text || ''), parts = text.split(/\*\*([^*]+)\*\*:?/), opts = [];
  for (let i = 1; i < parts.length; i += 2) { const refs = refsIn(parts[i + 1] || ''); if (refs.length) opts.push({ label: parts[i].trim(), refs }); }
  if (opts.length > 1) return opts;
  const all = refsIn(text), counted = [...new Set(row.fight)].flatMap(id => { const k = Math.max(row.fight.filter(x => x === id).length, all.filter(x => x === id).length, 1); return Array(k).fill(id); });
  // sides: "WARG [[s:a]] and [[s:b]] raid an ISF [[s:c]]", with options that say which side loses Favor
  const labels = []; for (let i = 1; i < parts.length; i += 2) labels.push({ label: parts[i].trim(), rest: parts[i + 1] || '' });
  if (labels.length > 1 && !opts.length) {
    const fk = w => String(w || '').replace(/\./g, '').toLowerCase(), words = new Set(labels.flatMap(l => [...l.rest.matchAll(/[+-]\d+\s+([A-Z][\w.]*)/g)].map(m => fk(m[1])))), side = {};
    let now = '', cnt = 0; for (const m of parts[0].matchAll(/(\b[A-Z][\w.]*)|\b(\d+|a|an|one|two|three|four|five|six)\b|\[\[[es]:([a-z0-9-]+)(?:\|[^\]]+)?\]\]/g)) {
      if (m[1]) { if (words.has(fk(m[1]))) now = fk(m[1]); continue; } if (m[2]) { cnt = Number(m[2]) || WORD[m[2].toLowerCase()] || 1; continue; }
      if (m[3] && row.fight.includes(m[3])) { const k = Math.min(12, cnt || 1); cnt = 0; (side[now] ||= []).push(...Array(k).fill(m[3])); }
    }
    const picks = labels.map(l => { const lose = fk(/-\d+\s+([A-Z][\w.]*)/.exec(l.rest)?.[1]); return { label: l.label, refs: (lose && side[lose]) || [] }; });
    if (picks.length > 1 && picks.every(p => p.refs.length)) return picks;
  }
  return [{ label: opts[0]?.label || '', refs: counted }];
}
const shipRow = (s, of, pi) => ({ id: uid(), k: 'ship', ref: s.id, ...(of ? { of, pi } : {}), name: s.name, hp: s.hull ?? 20, max: s.hull ?? 20, armor: 0, gra: 0, acts: s.actions || 1, sh: 0, st: {} });
function ownRow(r) {
  const ship = !!r.ship, hp = num(r.hp || (ship ? 20 : 10), 1, 999), dmg = okDice(r.dmg) ? String(r.dmg) : '';
  const own = { name: str(r.name || 'An enemy', 60), diff: RANK[r.diff] ? r.diff : 'easy', stats: { vig: num(r.vig, 0, 9), gra: num(r.gra, 0, 9), min: num(r.min, 0, 9), tec: num(r.tec, 0, 9) }, moves: dmg ? [{ roll: '1-10', name: 'Attack', text: `${dmg} damage.` }] : [] };
  return ship ? { id: uid(), k: 'ship', own, name: own.name, hp, max: hp, armor: 0, gra: 0, acts: num(r.acts || 1, 1, 6), sh: 0, st: {} }
    : { id: uid(), k: 'foe', own, name: own.name, hp, max: hp, armor: num(r.armor, 0, 20), gra: own.stats.gra, stats: own.stats, st: {} };
}
/** Enemy rows for these ids (enemies, ships; a ship made of compartments brings each one and its escorts) or made-up enemies. */
export function foeRows(refs) {
  const out = [];
  for (const r of refs || []) {
    if (r && typeof r === 'object') { out.push(ownRow(r)); continue; }
    const e = get('enemies', r), s = get('ships', r);
    if (e) out.push({ id: uid(), k: 'foe', ref: e.id, name: e.name, hp: e.hp, max: e.hp, armor: e.armor || 0, gra: e.stats?.gra || 0, stats: e.stats || {}, st: {} });
    else if (s) { const parts = (s.parts || []).map(p => get('ships', p)).filter(Boolean); parts.forEach((p, i) => out.push(shipRow(p, s.id, i))); if (!parts.length) out.push(shipRow(s)); for (const es of (s.escorts || []).map(p => get('ships', p)).filter(Boolean)) out.push(shipRow(es)); }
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
const cyberText = c => (c.cyber || []).map(id => get('gear', id)?.text || '').join(' \n ');
const pcRow = c => { const m = marks(c), cy = cyberText(c), heart = /first time you drop to 0 HP[^.]*?(\d+)/i.exec(cy)?.[1], hp = Number.isFinite(c.hp) ? c.hp : 20;
  return { id: uid(), k: 'pc', ref: c.id, name: c.name || 'A Spacefarer', hp, h0: hp, e0: Number(c.energy) || 0, max: maxOf(c), armor: armorOf(c), gra: allStats(c).gra, stats: allStats(c), role: c.role || '',
    ...(m.symbiote ? { sym: 1 } : {}), ...(m.wound ? { wound: 1 } : {}), ...(heart ? { heart: Number(heart) } : {}), ...(/roll the Player die twice/i.test(cy) ? { esc2: 1 } : {}),
    st: Object.fromEntries(Object.entries(c.status || {}).filter(([, n]) => n > 0)) }; };
const crewRow = (c, i) => { const r = get('roles', c.role); return { id: uid(), k: 'crew', at: i, role: c.role, name: c.name || r?.name || 'Crew', hp: c.hp ?? 20, max: 20, armor: 0, gra: r?.stats?.gra || 0, stats: r?.stats || {}, st: {} }; };
const byInit = (a, b) => b.init - a.init || b.gra - a.gra || b.off - a.off;
const alive = c => !!c && (!c.state || c.state === 'alive');
/** Who is aboard for a space battle: the Spacefarers and the hired or recruited crew, with their stats. */
const aboardOf = (crew, ship) => [...crew.map(c => ({ id: c.id, name: c.name || 'A Spacefarer', role: c.role || '', stats: allStats(c), pc: true })), ...(ship.crew || []).map((c, i) => ({ id: `npc:${i}`, name: c.name || get('roles', c.role)?.name || 'Crew', role: c.role || '', stats: get('roles', c.role)?.stats || {} }))];
const isPilot = p => /\bpilot\b/i.test(get('roles', p.role)?.name || '') || /\bescap\w*\s+space\b/i.test(get('roles', p.role)?.passive || '');
/** A new fight (not saved). refs: enemy or ship ids, or made-up enemies { name, hp, armor, vig, gra, min, tec, dmg, diff, ship }.
 * opts: { first, pilot, key, sim } (sim: a Combat Sim, where nobody dies and nothing is won or used up). */
export function newFight(v, refs, crew0 = [], opts = {}) {
  const crew = (crew0 || []).filter(alive), ship = v.d.ship || {}, foes = foeRows(refs), space = foes.some(isShip), prev = v.d.fight || {}, log = [];
  const f = { id: uid(), on: true, space, round: 1, turn: 0, list: [], log, pend: [], done: prev.done || [], key: opts.key ?? `${v.d.s || 0}:${v.d.at || 0}`, first: !!opts.first, exp: { mode: 'split', given: {} }, loot: [],
    roles: [...new Set([...crew.map(c => c.role), ...(ship.crew || []).map(c => c.role)].filter(Boolean))], sym: crew.filter(c => marks(c).symbiote).map(c => c.id), ...(opts.sim ? { sim: true } : {}), ...(prev.carry ? { carry: prev.carry } : {}), ...(prev.pilotPicked ? { pilotPicked: true } : {}) };
  if (space) {
    const aboard = aboardOf(crew, ship), pilot = aboard.find(p => p.id === opts.pilot) || (prev.pilotPicked && aboard.find(p => p.id === prev.pilot)) || aboard.find(isPilot) || [...aboard].sort((a, b) => (b.stats?.gra || 0) - (a.stats?.gra || 0))[0], gra = pilot?.stats?.gra || 0;
    const best = Object.fromEntries(Object.keys(SNAME).map(k => [k, Math.max(0, ...aboard.map(p => p.stats?.[k] || 0))])), fl = opts.sim ? flightBonus([]) : flightBonus(crew), flag = flagOf(refs);
    const me = { id: uid(), k: 'myship', name: ship.name || 'Your ship', hp: ship.hull ?? 20, max: 20, armor: 0, gra, stats: best, sh: 0, mods: (ship.modules || []).slice(0, 6), dice: [], turns: 0, adj: 0, once: {}, uses: {}, plus: 0, st: {}, fx: { dice: fl.dice } };
    f.pilot = pilot?.id || '';
    if (fl.used.length) { f.svcUsed = fl.used; log.push(`Test Flight training counts in this battle: ${fl.names.join(', ')}${fl.dice ? ` (+${fl.dice} Action Di${fl.dice === 1 ? 'e' : 'ce'} every turn)` : ''}.`); }
    if (flag) { f.flag = flag;
      for (const x of foes.filter(y => y.of === flag.id)) { const c = prev.carry?.[flag.id]?.[x.pi]; if (c === undefined) continue; if (c <= 0) { x.hp = 0; x.wreck = true; } else x.hp = Math.min(x.max, c + flag.restore); }
      if (flag.restore && prev.carry?.[flag.id]) log.push(`Every active compartment restores ${flag.restore} Hull.`); }
    const theirs = foes.map((x, i) => ({ ...x, off: -i })).sort((a, b) => (RANK[diffOf(b)] || 0) - (RANK[diffOf(a)] || 0) || b.off - a.off), top = theirs.find(y => !y.wreck) || theirs[0];
    let first = !!opts.first || !!flag?.first || fl.first;
    if (!first && top) { const c = ch(gra, top.acts || 1, 'fail'); first = c.win; log.push(`Turn order: ${(pilot?.name || 'the pilot')} rolls d10 ${c.a} + Grace ${gra} = ${c.a + gra} against ${(top.name)}’s d10 ${c.b} + ${top.acts || 1} Actions = ${c.b + (top.acts || 1)}: ${first ? 'your ship goes first' : 'the enemy goes first'}.`); }
    else log.push(`Your ship goes first${opts.first ? '' : flag?.first ? ' (a flagship fight)' : fl.first ? ' (Speed Race training)' : ''}.`);
    f.list = names(first ? [me, ...theirs] : [...theirs, me]);
    f.list.forEach((x, i) => { x.init = i + 1; if (x.k === 'ship') x.sh = startShields(data(x)?.skill?.text, i === 0); });
    me.sh = startShields(modText(me.mods), f.list[0] === me);
    for (const x of f.list) if (x.sh) log.push(`${(x.name)} starts with ${x.sh} Shield${x.sh > 1 ? 's' : ''}.`);
  } else {
    const list = [...foes, ...crew.map(pcRow)];
    (ship.crew || []).forEach((c, i) => list.push(crewRow(c, i)));
    for (const x of list) { x.d10 = d(10); x.init = x.d10 + (x.gra || 0); }
    const tie = x => `${x.init}:${x.gra || 0}`, many = {}; for (const x of list) many[tie(x)] = (many[tie(x)] || 0) + 1; for (const x of list) x.off = many[tie(x)] > 1 ? d(10) : 0;   // a roll-off only for a real tie
    list.sort(byInit); if (opts.first) list.sort((a, b) => ours(b) - ours(a));
    f.list = names(list);
    log.push(`Turn order (d10 + Grace)${opts.first ? ', the crew first' : ''}: ${f.list.map(x => `${(x.name)} ${x.init}`).join(', ')}.`);
  }
  for (const x of f.list) { delete x.off; }
  log.unshift(`**The ${opts.sim ? 'Combat Sim' : space ? 'space battle' : 'fight'} starts.**${opts.sim ? ' Nobody can die, nothing is won or used up, and Health and Energy go back to what they were when it ends.' : ''}`);
  startTurn(f); return trim(f);
}
/** Starts a fight and saves it on the voyage. sim: a Combat Sim. */
export function startFight(id, refs, { put, crew = [], first, pilot, key, sim } = {}) {
  const v = book.get(id); if (!v || !refs?.length) return; put({ fight: newFight(v, refs, crew, { first, pilot, key, sim }) });
}
const trim = f => { f.log = f.log.slice(-80); f.pend = (f.pend || []).slice(-30); return f; };

// ------------------------------------------------------------------ what happens in a fight
function downLine(f, x) {
  const t = scarTable();
  if (x.k === 'foe' || x.k === 'ship') f.log.push(`**${x.name}** is ${x.k === 'ship' ? 'destroyed' : 'beaten'}.`);
  else f.log.push(`**${x.name}** is down at 0 ${isShip(x) ? 'Hull' : 'Health'}${f.sim ? ' (only a simulation: no scar)' : x.k === 'pc' || x.k === 'myship' ? `: roll for an Abyssal Scar${t ? ` on [[t:${t.id}]]` : ''}` : ''}.`);
}
/** What follows from someone going down: a beaten captain loses its ship, a destroyed flagship compartment makes the flagship flee. */
function afterDown(f, x) {
  if (x.cap) { const caps = f.list.filter(y => y.cap === x.cap), s = rowOf(f, x.cap);
    if (caps.every(y => y.hp <= 0) && s && s.hp > 0) { s.hp = 0; s.hv = (s.hv || 0) + 1; f.log.push(`The captain is beaten: **${s.name}** is taken.`); downLine(f, s); afterDown(f, s);
      for (const y of f.list) if (y.board === x.cap && ours(y) && !y.gone) { y.gone = true; y.back = 1; } f.log.push('The boarding party goes back to the ship.'); } }
  if (x.of && f.flag?.id === x.of && !x.wreck) {
    if (f.flag.freeBoost) f.freeBoost = true;
    if (f.flag.flee) { const rest = f.list.filter(y => y.of === x.of && y !== x && !y.gone && (y.hp > 0 || y.wreck)); if (rest.length) { for (const y of rest) y.gone = true; f.log.push(`**The flagship flees** (${get('ships', x.of)?.name || 'its compartments'} moves 1 hex away). ${x.name}’s reward is yours.`); } }
  }
}
/** Shields gained, and the skills that heal each time one is gained. */
function addShields(f, x, n, why = '') {
  if (!n) return; x.sh = (x.sh || 0) + n; f.log.push(`${why}${x.name} has ${x.sh} Shield${x.sh === 1 ? '' : 's'}.`);
  const per = Number(/\b(?:heal|restores?)\s+(\d+)\s+Hull\s+each\s+time\s+(?:you|it)\s+gains?\s+a\s+(?:new\s+)?Shield/i.exec(skillText(x))?.[1]) || 0; if (per) heal(f, x, per * n, `${why}(a Shield gained) `);
}
const woundHit = (f, x) => { if (x?.wound && x.hp > 0) hurt(f, x, 1, { armor: true, shields: true, direct: false }, 'A lingering wound (a lost Challenge Roll): '); };
const addSt = (f, y, s, n, why = '') => { if (!y || !s || !n) return false; if (resists(y, s)) { f.log.push(`${why}${y.name}: ${stName(s)} has no effect on it.`); return false; } y.st ||= {}; y.st[s] = (y.st[s] || 0) + n; return true; };
const dealtDirect = (f, x) => { if (x?.immHit) { delete x.st.immunity; x.immHit = false; delete x.immNote; f.log.push(`${x.name} dealt direct damage: no longer Immune.`); } };
/** Damage to one combatant: Shields stop a whole hit (ships), Armor comes off each hit (unless Shocked), Immunity stops direct damage. */
export function hurt(f, x, n, o = {}, why = '') {
  n = Math.max(0, Math.round(n)); let left = n, note = '';
  if (o.direct !== false && x.st?.immunity > 0) { f.log.push(`${why}${(x.name)} is Immune: no damage.`); return 0; }
  if (isShip(x)) {
    if ((x.sh || 0) > 0 && !o.shields) { x.sh--; f.log.push(`${why}${(x.name)}’s Shield stops ${n} damage (${x.sh} left).`); return 0; }
    const less = o.direct !== false && isCrit(x) ? Number(/critical condition,?\s+(?:enemy\s+)?attacks\s+(?:against\s+it\s+)?deal\s+-?(\d+)\s+(?:less\s+)?damage/i.exec(skillText(x))?.[1]) || 0 : 0;
    if (less && left) { left = Math.max(0, left - less); note = ` (${n} − ${less} in critical condition)`; }
  } else { const a = x.st?.shock > 0 ? 0 : x.armor || 0; if (!o.armor && a && n) { left = Math.max(0, n - a); note = ` (${n} − ${a} Armor)`; } }
  const was = x.hp; x.hp = Math.max(0, x.hp - left); x.hv = (x.hv || 0) + 1;
  f.log.push(`${why}**${(x.name)}** takes ${left} damage${note}: ${x.hp}/${x.max}.`);
  if (was > 0 && x.hp === 0 && !x.saved) {
    const sk = skillText(x), ship = /\bfirst time[^.]*would be destroyed[^.]*?(\d+)\s+Hull[^.]*?(\d+)\s+Shield/i.exec(sk), back = /\bfirst time[^.]*drops? to 0 HP[^.]*?(?:heals back to (full)|back to (\d+))/i.exec(sk);
    const to = ship ? Number(ship[1]) : back ? (back[1] ? x.max : Number(back[2])) : x.heart || 0;
    if (to) { x.saved = 1; x.hp = Math.min(x.max, to); f.log.push(`${x.name} isn’t ${isShip(x) ? 'destroyed' : 'down'}: back to ${x.hp}${ship ? ` and +${ship[2]} Shield` : ''} (once a fight).`); if (ship) x.sh = (x.sh || 0) + Number(ship[2]); return left; }
  }
  if (isShip(x) && was > crit() && x.hp > 0 && x.hp <= crit() && !x.wasCrit) { x.wasCrit = 1; const g = Number(/\bfirst time[^.]*(?:goes|drops) into critical condition[^.]*?(\d+)\s+Shields?/i.exec(skillText(x))?.[1]) || 0; if (g) addShields(f, x, g, 'Critical condition: '); }
  if (was > 0 && x.hp === 0) { downLine(f, x); afterDown(f, x); }
  return left;
}
export function heal(f, x, n, why = '') { const was = x.hp; x.hp = Math.min(x.max, x.hp + Math.max(0, Math.round(n))); if (x.hp === was) { f.log.push(`${why}${x.name} is already at full ${isShip(x) ? 'Hull' : 'Health'}.`); return; } x.hv = (x.hv || 0) + 1; f.log.push(`${why}**${(x.name)}** gets ${x.hp - was} back: ${x.hp}/${x.max}.`); }
/** The k-th combatant on the other side after x in the turn order (enemies hit the one next in line). */
function nextAfter(f, x, cands, k = 0) {
  if (!cands.length) return null; const at = f.list.indexOf(x), n = f.list.length, line = [];
  for (let i = 1; i <= n; i++) { const y = f.list[(at + i) % n]; if (cands.includes(y)) line.push(y); }
  return line[k % line.length];
}
/** A flagship's defence roll against one kind of its moves ("HACK defense: … ROLL MIN or TEC …; +1 for each active compartment"). */
function defenseOf(f, x, m) {
  if (!x.of) return null; const sk = String(get('ships', x.of)?.skill?.text || '').replace(/\*\*/g, '');
  for (const dm of sk.matchAll(/\b([A-Z]{3,})\s+defen[cs]e:([^.]*)/g)) {
    if (!new RegExp(`^${dm[1]}\\b`, 'i').test(m.name || '')) continue; const r = /ROLL\s+([A-Z]+)(?:\s+or\s+([A-Z]+))?/i.exec(dm[2]); if (!r) continue;
    const per = Number(/\+(\d+)\s+for\s+each\s+active\s+compartment/i.exec(dm[2])?.[1]) || 0, active = f.list.filter(y => y.of === x.of && up(y)).length;
    return { keys: [r[1], r[2]].filter(Boolean).map(s => SW[s.toUpperCase()]).filter(Boolean), plus: per * active };
  }
  return null;
}
function doubledIf(f, x, t, s) {
  const hull = /\bat\s+(\d+)\s+Hull/i.exec(s), gone = /\bthe\s+(.+?)\s+is\s+destroyed/i.exec(s);
  if (hull) return t.hp >= Number(hull[1]); if (/\bno\s+Shields\b/i.test(s)) return !(t.sh > 0); if (/\bfirst in the turn order\b/i.test(s)) return f.list[0] === x;
  if (gone) return f.list.some(y => y.hp <= 0 && String(y.base || y.name).toLowerCase().includes(gone[1].toLowerCase()));
  return false;
}
/** An enemy's move: d10 on its list (a d6 for a wrecked flagship compartment), its roll against the target if it has one, then what it would
 * do, waiting under "To apply" (damage, conditions on you) or done at once (its own Shields, extra Actions, Lock on). */
export function enemyMove(f, x, k = 0, n) {
  const e = data(x); if (n === undefined) n = d(x.wreck ? f.flag?.wreckDie || 6 : 10);
  const m = (e?.moves || []).find(mv => fits(mv.roll, n)), who = `**${(x.name)}** rolls ${n}`;
  if (!m) { f.log.push(`${who}: no move for that roll, so it does nothing.`); return; }
  x.used ||= [];
  if (/once per turn/i.test(m.text) && x.used.includes(m.name)) { f.log.push(`${who}: **${(m.name)}** again, which works once a turn: nothing happens.`); return; }
  x.used.push(m.name);
  const stats = e?.stats || {}, text = String(m.text || ''), head = `${who}: **${(m.name)}** ${(text)}`, bits = [], waits = [], later = [];
  const other = f.list.filter(y => ours(y) !== ours(x) && up(y) && isShip(y) === isShip(x) && (isShip(y) || (y.board || '') === (x.board || '')));
  const t1 = nextAfter(f, x, other, k), to = effect(text, n, stats).all ? other : [t1].filter(Boolean), nm = to.map(y => y.name).join(', ');
  const say = s => f.log.push(`${head} → ${s}`);
  let body = text;
  const gate = /\bRoll a d(\d+)[:;,]?\s*on\s+(?:a\s+)?(\d+)(\s+or\s+more)?[:,]?\s*/i.exec(body);
  if (gate) { const r = d(Number(gate[1])), hit = gate[3] ? r >= Number(gate[2]) : r === Number(gate[2]); if (!hit) return say(`d${gate[1]} ${r}: nothing happens.`); bits.push(`d${gate[1]} ${r}`); body = body.slice(gate.index + gate[0].length); }
  // a roll against the target ("The enemy rolls VIGOR against a target; on a success …", a HACK_ move rolls MIND, a flagship's defence roll)
  const rs = /\b(?:rolls?|ROLL)\s+(VIGOR|GRACE|MIND|TECH|VIG|GRA|MIN|TEC)\s+against\s+(?:a|the|one)\s+target\b[^;:]*?[;:,.]\s*(?:on\s+a\s+success,?\s*)?/i.exec(body);
  const def = defenseOf(f, x, m), hackMove = /^HACK\b/i.test(m.name || '') && !def;
  if ((rs || def || hackMove) && t1) {
    if (hackMove && x.freeHack) { x.freeHack = false; bits.push('its HACK needs no roll'); }
    else if (hackMove && t1.st?.breach > 0) bits.push(`${t1.name} is Breached, so it works`);
    else {
      const keys = def ? def.keys : [rs ? SW[rs[1].toUpperCase()] : 'min'], key = keys.reduce((a, b) => (rowStat(t1, b) > rowStat(t1, a) ? b : a)), mine = rowStat(t1, key), theirs = (def ? 0 : stats[key] || 0) + (def ? def.plus : 0), c = ch(mine, theirs, 'player');
      const line = `${SNAME[key]} roll: ${t1.name} d10 ${c.a} + ${mine} = ${c.a + mine} against d10 ${c.b} + ${theirs} = ${c.b + theirs}`;
      if (c.win) return say(`${line}: resisted, nothing happens.`);
      bits.push(`${line}: it works`); later.push(() => woundHit(f, t1));
    }
    if (rs) body = body.slice(0, rs.index) + body.slice(rs.index + rs[0].length);
  }
  // "if its GRA is higher than the target's, …": what follows only counts when that's so
  const cond = /\bif its (Armor|VIGOR|GRACE|MIND|TECH|VIG|GRA|MIN|TEC) is higher than the target'?s,?\s*/i.exec(body);
  let fx = effect(cond ? body.slice(0, cond.index) : body, n, stats);
  if (cond && t1) { const k2 = /armor/i.test(cond[1]) ? 'armor' : SW[cond[1].toUpperCase()], a = k2 === 'armor' ? x.armor || 0 : stats[k2] || 0, b = rowStat(t1, k2);
    if (a > b) fx = joinFx(fx, effect(body.slice(cond.index + cond[0].length), n, stats)); else bits.push(`its ${cond[1]} ${a} isn’t higher than ${t1.name}’s ${b}`); }
  const sibs = f.list.filter(y => x.of && y.of === x.of && up(y));
  if (fx.strip && !fx.shield) { const t = other.filter(isShip); if (t.length) { f.pend.push({ id: uid(), kind: 'strip', from: x.id, to: t.map(y => y.id), n: 0, r: f.round }); waits.push(`no Shields left on ${t.map(y => y.name).join(', ')}`); } }
  if (fx.dmg && to.length) {
    let dm = fx.dmg.t; const why = [];
    if (fx.twice) { const b2 = effect(cond ? body.slice(0, cond.index) : body, n, stats).dmg; if (b2 && b2.t > dm) dm = b2.t; why.push(`rolled twice, kept ${dm}`); }
    const flat = (x.plusR?.r === f.round ? x.plusR.n : 0) + (t1 && isCrit(t1) ? Number(/\+(\d+)\s+damage\s+(?:to|against)\s+ships\s+in\s+critical/i.exec(skillText(x))?.[1]) || 0 : 0);
    if (flat) { dm += flat; why.push(`+${flat}`); }
    const dIf = /\bdoubled if ([^.;]*)/i.exec(body)?.[1], tdbl = /\b(Breached|Shocked|Stunned|Overheated|Silenced)\s+targets?\s+take\s+double/i.exec(body);
    if (x.dbl || x.dblR === f.round || (dIf && t1 && doubledIf(f, x, t1, dIf)) || (tdbl && t1?.st?.[stId(tdbl[1])] > 0)) { dm *= 2; why.push(x.dbl ? 'doubled: locked on' : 'doubled'); x.dbl = false; }
    if (x.weakNow) { dm = Math.max(0, dm - x.weakNow); why.push(`−${x.weakNow}`); }
    f.pend.push({ id: uid(), kind: 'dmg', from: x.id, to: to.map(y => y.id), n: dm, hits: fx.hits, ignS: fx.ignS, ignA: fx.ignA, r: f.round });
    const how = [fx.dmg.s !== String(fx.dmg.t) ? fx.dmg.s : '', ...why].filter(Boolean).join(', ');
    waits.push(`${dm} damage${fx.hits > 1 ? ` × ${fx.hits}` : ''} to ${nm}${how ? ` (${how})` : ''}${fx.ignS && isShip(x) ? ', ignoring Shields' : ''}`);
  }
  if (fx.imm || fx.immHit) { const on = /\bevery compartment\b/i.test(body) ? sibs : [x]; for (const y of on) { y.st ||= {}; y.st.immunity = Math.max(y.st.immunity || 0, fx.immHit ? 99 : fx.imm); if (fx.immHit) y.immHit = true; } bits.push(`${on.map(y => y.name).join(', ')} ${on.length > 1 ? 'are' : 'is'} Immune${fx.immHit ? ' until it deals direct damage' : ''}`); }
  if (to.length) for (const s of fx.sts) { f.pend.push({ id: uid(), kind: 'st', from: x.id, to: to.map(y => y.id), s: s.s, n: s.n, r: f.round }); waits.push(`${stName(s.s)} ${s.n} turn${s.n === 1 ? '' : 's'} on ${nm}`); }
  const after = (kind, n0, words) => { if (!to.length) return; f.pend.push({ id: uid(), kind, from: x.id, to: to.map(y => y.id), n: n0, r: f.round }); waits.push(`${words} (${nm})`); };
  if (fx.jam) after('jam', fx.jam, `${fx.jam} Action Di${fx.jam === 1 ? 'e' : 'ce'} less next turn`);
  if (fx.jamTo) after('jamto', fx.jamTo, `only ${fx.jamTo} Action Di${fx.jamTo === 1 ? 'e' : 'ce'} next turn`);
  if (fx.low) after('low', 1, 'the highest Action Die counts as a 1 next turn');
  if (fx.skip) after('skip', 1, 'skips the next turn');
  if (fx.pin) after('pin', 1, 'can’t escape next turn');
  if (fx.weak) after('weak', fx.weak, `deals ${fx.weak} less damage next turn`);
  if (fx.joins.length) { f.pend.push({ id: uid(), kind: 'join', from: x.id, to: [], refs: fx.joins.slice(0, 4), n: 0, r: f.round }); waits.push(`${fx.joins.map(id => get('enemies', id)?.name || id).join(', ')} joins the fight`); }
  if (fx.heal) { f.pend.push({ id: uid(), kind: 'heal', from: x.id, to: [x.id], n: fx.heal.t, r: f.round }); waits.push(`heals ${fx.heal.t}${fx.heal.s !== String(fx.heal.t) ? ` (${(fx.heal.s)})` : ''}`); }
  if (fx.shield) { f.pend.push({ id: uid(), kind: 'shield', from: x.id, to: [x.id], n: fx.shield, r: f.round }); waits.push(`+${fx.shield} Shield`); }
  if (fx.more) { const nmd = /(?:^|[.;]\s*)([A-Z][\w.-]*(?:\s+[A-Z][\w.-]*)*)\s+gets?\s+(?:one|an)\s+extra\s+Action/.exec(body)?.[1], y = (nmd && f.list.find(z => z !== x && !ours(z) && String(z.base || z.name).toLowerCase().startsWith(nmd.toLowerCase()))) || x; y.adj = (y.adj || 0) + 1; bits.push(`${y.name}: one extra Action next turn`); }
  if (fx.dblNext && !fx.dmg) { x.dbl = true; bits.push('its next attack this turn deals double damage'); }
  if (fx.dblTurn) { x.dblR = f.round + 1; bits.push('double damage next turn'); }
  if (fx.dblAll) { for (const y of sibs) y.dblR = f.round; bits.push('every compartment deals double damage this turn'); }
  if (fx.plusAll) { for (const y of sibs) y.plusR = { r: f.round + 1, n: fx.plusAll }; bits.push(`every compartment deals +${fx.plusAll} damage next turn`); }
  if (fx.freeHack) { x.freeHack = true; bits.push('its next HACK needs no roll'); }
  f.log.push(`${head}${bits.length ? ` → ${bits.join('; ')}` : ''}${waits.length ? ` → to apply: ${waits.join('; ')}` : ''}`);
  for (const fn of later) fn();
}
function addRows(f, refs, now = false) {
  const rows = foeRows((refs || []).slice(0, 20)); if (!rows.length) return [];
  for (const y of rows) { if (!now) y.join = f.round + 1; if (f.space) { f.list.push(y); y.init = f.list.length; } else { y.init = d(10) + (y.gra || 0); const at = f.list.findIndex(z => z.init < y.init); const i = at < 0 ? f.list.length : at; f.list.splice(i, 0, y); if (i <= f.turn) f.turn++; } }
  names(f.list); f.log.push(`${rows.map(y => (y.name)).join(', ')} join${rows.length === 1 ? 's' : ''} the fight${now ? '' : ' from the next round'}${f.space ? '' : ` (turn order ${rows.map(y => y.init).join(', ')})`}.`);
  return rows;
}
function applyPend(f, p) {
  f.pend = f.pend.filter(y => y.id !== p.id); const from = rowOf(f, p.from), why = from ? `${(from.name)}: ` : '';
  if (p.kind === 'join') { addRows(f, p.refs || []); return; }
  let dealt = false;
  for (const t of p.to.map(id => rowOf(f, id)).filter(Boolean)) {
    if (p.kind === 'dmg') for (let i = 0; i < (p.hits || 1) && t.hp > 0; i++) if (hurt(f, t, p.n, { shields: p.ignS, armor: p.ignA }, why) > 0) dealt = true;
    if (p.kind === 'heal') heal(f, t, p.n, why);
    if (p.kind === 'shield') addShields(f, t, p.n, why);
    if (p.kind === 'st' && addSt(f, t, p.s, p.n, why)) f.log.push(`${why}${(t.name)}: ${stName(p.s)} for ${t.st[p.s]} turn${t.st[p.s] === 1 ? '' : 's'}.`);
    if (p.kind === 'strip') { t.sh = 0; f.log.push(`${why}${(t.name)} loses its Shields.`); }
    if (p.kind === 'jam') { t.adj = (t.adj || 0) - p.n; f.log.push(`${why}${t.name} rolls ${p.n} Action Di${p.n === 1 ? 'e' : 'ce'} less next turn.`); }
    if (p.kind === 'jamto') { t.jamTo = p.n; f.log.push(`${why}${t.name} gets only ${p.n} Action Di${p.n === 1 ? 'e' : 'ce'} next turn.`); }
    if (p.kind === 'low') { t.low = true; f.log.push(`${why}${t.name}’s highest Action Die counts as a 1 next turn.`); }
    if (p.kind === 'skip') { t.skipNext = true; f.log.push(`${why}${t.name} skips the next turn.`); }
    if (p.kind === 'pin') { t.pin = true; f.log.push(`${why}${t.name} can’t escape on the next turn.`); }
    if (p.kind === 'weak') { t.weak = (t.weak || 0) + p.n; f.log.push(`${why}${t.name} deals ${t.weak} less damage next turn.`); }
  }
  if (dealt) dealtDirect(f, from);
}
function rollDice(f, x) {
  const c = diceCount(x), n = x.jamTo ? Math.min(c.n, x.jamTo) : c.n; x.dice = Array.from({ length: n }, () => ({ v: d(6), used: false })); x.turns = (x.turns || 0) + 1; x.adj = 0; x.once = {}; x.dbl = false; x.tb = null; x.burn = null;
  x.rr = bonus(modText(x.mods), /Reroll\s+(one|an?|\d+)\s+Action Dic?e\s+per\s+turn/i);
  const extra = [c.first && `+${c.first} first turn`, c.full && `+${c.full} at full Hull`, c.crit && `+${c.crit} in critical condition`, c.fight && `+${c.fight} from training or skills`, c.adj && `${c.adj > 0 ? '+' : ''}${c.adj} this turn`, x.jamTo && `only ${x.jamTo} this turn`].filter(Boolean);
  if (x.low && x.dice.length) { const hi = x.dice.reduce((a, y) => (y.v > a.v ? y : a)); hi.v = 1; extra.push('the highest counts as a 1'); }
  x.jamTo = 0; x.low = false;
  f.log.push(`**${(x.name)}** rolls ${n} Action Dice${extra.length ? ` (${extra.join(', ')})` : ''}: ${x.dice.map(y => y.v).join(', ')}.`);
}
/** The start of a combatant's turn: its conditions trigger and lose a turn, then an enemy moves or your ship rolls its Action Dice. */
function startTurn(f) {
  const x = f.list[f.turn]; if (!x) return; x.skip = false; const st = x.st || (x.st = {});
  x.weakNow = x.weak || 0; x.weak = 0; x.pinNow = !!x.pin; x.pin = false; if (x.k === 'foe' || x.k === 'ship') x.dbl = false;
  if (x.skipNext) { x.skipNext = false; x.skip = true; f.log.push(`${x.name} skips this turn.`); }
  if (st.overheat > 0) hurt(f, x, R('d6').total, { armor: true, shields: true, direct: false }, 'Overheat: ');
  if (st.stun > 0 && x.hp > 0 && !x.skip) { const r = d(6); if (r === 1) { x.skip = true; f.log.push(`${(x.name)} is Stunned (rolled 1): this turn is skipped.`); } else f.log.push(`${(x.name)} fights through the Stun (rolled ${r}).`); }
  for (const s of Object.keys(st)) { if (s === 'immunity' && x.immHit) continue; st[s] = Math.max(0, (Number(st[s]) || 0) - 1); if (!st[s]) delete st[s]; }
  if (x.immHit && x.immNote && x.hp > 0) f.log.push(`(${x.name} is still Immune: ${x.immNote})`);
  if ((x.hp <= 0 && !x.wreck) || x.skip) return;
  const regen = /\bHeals HP equal to its (VIG|GRA|MIN|TEC) every turn/i.exec(skillText(x)); if (regen && x.hp > 0 && x.hp < x.max) heal(f, x, data(x)?.stats?.[SW[regen[1]]] || 0, 'Its skill: ');
  if (x.k === 'myship') return rollDice(f, x);
  if (x.k === 'foe' || x.k === 'ship') { const cm = isCrit(x) && /critical condition[^.]*\bextra Action per turn/i.test(skillText(x)) ? 1 : 0, n = Math.max(0, (x.acts || 1) + (x.adj || 0) + cm); x.adj = 0; x.used = []; if (n !== (x.acts || 1)) f.log.push(`${(x.name)} has ${n} Action${n === 1 ? '' : 's'} this turn.`); for (let i = 0; i < n; i++) enemyMove(f, x, i); }
}
function next(f) {
  const n = f.list.length; if (!n) return; let i = f.turn;
  for (let k = 0; k < n; k++) { i = (i + 1) % n; if (i === 0) { f.round++; f.log.push(`**Round ${f.round}.**`); } const y = f.list[i]; if (acts(y) && !(y.join > f.round)) break; }
  f.turn = i; startTurn(f);
}
/** The enemies (a ship made of compartments counts once, but a flagship's compartments each pay out), whether each is beaten, and its EXP.
 * A boarded ship's captain is part of its ship; a compartment wrecked in an earlier fight gives nothing again; a Combat Sim gives no EXP. */
export function units(f) {
  const m = new Map(), whole = x => x.of && f.flag?.id !== x.of;
  for (const x of f.list) if (!ours(x) && (x.k === 'foe' || x.k === 'ship') && !x.cap && !x.wreck) { const k = whole(x) ? `of:${x.of}` : x.id; if (!m.has(k)) m.set(k, { key: k, name: whole(x) ? get('ships', x.of)?.name || x.name : x.name, diff: whole(x) ? get('ships', x.of)?.diff || diffOf(x) : diffOf(x), rows: [] }); m.get(k).rows.push(x); }
  return [...m.values()].map(u => { const beaten = u.rows.every(y => y.hp <= 0); return { ...u, beaten, out: beaten || u.rows.every(y => y.hp <= 0 || y.gone), exp: beaten && !f.sim ? expOf(u.diff) : 0 }; });
}
/** { won, lost, fled, exp }: won when every enemy is beaten or gone and at least one is beaten. */
export function state(f) {
  const u = units(f), us = f.list.filter(x => ours(x) && !x.gone);
  const won = !f.fled && u.length > 0 && u.every(x => x.out) && u.some(x => x.beaten), lost = !won && !f.fled && us.length > 0 && us.every(x => x.hp <= 0);
  return { won, lost, fled: !!f.fled, exp: u.reduce((n, x) => n + x.exp, 0), units: u, sim: !!f.sim };
}
const topFoe = (f, by, space) => f.list.filter(y => !ours(y) && up(y) && (space ? isShip(y) : !isShip(y)) && (space || (y.board || '') === (by?.board || ''))).sort((a, b) => (RANK[diffOf(b)] || 0) - (RANK[diffOf(a)] || 0))[0];
function escape(f, by, space) {
  const top = topFoe(f, by, space); if (!top) return false;
  const mine = space ? by.gra || 0 : rowStat(by, 'gra'), theirs = space ? top.acts || 1 : top.gra || 0, line = c => `d10 ${c.a} + Grace ${mine} = ${c.a + mine} against ${(top.name)}’s d10 ${c.b} + ${theirs}${space ? ' Actions' : ''} = ${c.b + theirs}`;
  let c = ch(mine, theirs, 'fail'), txt = line(c);
  const again = space ? /\breroll\b[^.]*\bescap/i.test(rolesText(f)) : !!by.esc2;
  if (!c.win && again) { c = ch(mine, theirs, 'fail'); txt += `; ${space ? 'the Pilot’s reroll' : 'the second try'}: ${line(c)}`; }
  f.log.push(`**${(by.name)}** tries to escape: ${txt}: ${c.win ? '**away!** The whole crew gets out.' : 'caught, the fight goes on.'}`);
  if (c.win) { f.fled = true; for (const y of f.list) if (ours(y) && isShip(y)) y.sh = 0; } else if (!space) woundHit(f, by);
  return true;
}
function useModule(f, x, gid, di, tgt) {
  const g = get('gear', gid), dv = x.dice?.[di]; if (!g || !dv || dv.used || !(x.mods || []).includes(gid)) return false;
  if (!dieFits(g, dv.v)) { f.log.push(`${(g.name)} doesn’t take a ${dv.v}.`); return true; }
  if (/once per turn/i.test(g.text) && x.once?.[gid]) { f.log.push(`${(g.name)} works once a turn: it’s been used.`); return true; }
  dv.used = true; (x.once ||= {})[gid] = true; x.uses ||= {}; x.uses[gid] = (x.uses[gid] || 0) + 1;
  const v = dv.v, fx = effect(g.text, v), them = f.list.filter(y => !ours(y) && up(y) && isShip(y)), bits = [], head = `**${(x.name)}** spends a ${v} on **${(g.name)}**`;
  let dmg = null;
  if (g.dmg != null && g.dmg !== '') { const m = /^\s*(\d+|X)/i.exec(String(g.dmg)); if (m) { dmg = /x/i.test(m[1]) ? v : Number(m[1]); const per = Number(/\+(\d+)\s+per earlier use/i.exec(g.dmg)?.[1] || /\beach later attack with it deals\s+\+(\d+)/i.exec(g.text || '')?.[1]) || 0; if (per && x.uses[gid] > 1) { dmg += per * (x.uses[gid] - 1); bits.push(`+${per * (x.uses[gid] - 1)} for earlier uses`); } dmg += (Number(/\+\s*(\d+)\s+per Shield/i.exec(g.dmg)?.[1]) || 0) * (x.sh || 0); } }
  else if (fx.dmg) dmg = fx.dmg.t;
  if (dmg !== null && g.slot !== 'systems') {
    const crew = bonus(rolesText(f), /\bWeapons?\s+modules?\b[^.]*?\+(\d+)\s+damage/i); if (crew) { dmg += crew; bits.push(`+${crew} from the crew`); }
    if (x.plus) { dmg += x.plus; bits.push(`+${x.plus}`); }
    if (x.next) { dmg += x.next; bits.push(`+${x.next} from a skill`); x.next = 0; }
    if (x.tb && new RegExp(`\\b${x.tb.w}`, 'i').test(g.name)) { dmg += x.tb.n; bits.push(`+${x.tb.n} this turn`); }
    if (x.dbl) { dmg *= 2; x.dbl = false; bits.push('doubled'); }
    if (x.weakNow) { dmg = Math.max(0, dmg - x.weakNow); bits.push(`−${x.weakNow}`); }
    const t = rowOf(f, tgt), to = fx.all ? them : [t && up(t) && !ours(t) && isShip(t) ? t : them[0]].filter(Boolean), sd = bonus(modText(x.mods), /\+(\d+)\s+damage\s+(?:to|against)\s+ships\s+in\s+critical/i);
    f.log.push(`${head}: ${dmg} damage${fx.ignS ? ', ignoring Shields' : ''}${bits.length ? ` (${bits.join(', ')})` : ''}.`);
    if (fx.strip) for (const y of them) y.sh = 0;
    for (const y of to) { const more = sd && isCrit(y) ? sd : 0; hurt(f, y, dmg + more, { shields: fx.ignS, armor: true }, more ? `(+${more} against a ship in critical condition) ` : ''); if (x.burn && new RegExp(`\\b${x.burn.w}`, 'i').test(g.name) && addSt(f, y, x.burn.s, x.burn.n)) f.log.push(`${y.name}: ${stName(x.burn.s)} for ${y.st[x.burn.s]} turn${y.st[x.burn.s] === 1 ? '' : 's'}.`); }
  } else {
    if (fx.heal) { bits.push(`+${fx.heal.t} Hull`); } if (fx.shield) bits.push(`+${fx.shield} Shield${fx.shield > 1 ? 's' : ''}`); if (fx.strip) bits.push('every enemy ship loses its Shields');
    if (/double damage/i.test(g.text)) { x.dbl = true; bits.push('the next attack this turn deals double'); }
    if (/extra (?:d6 )?Action Die next turn/i.test(g.text)) { x.adj = (x.adj || 0) + 1; bits.push('+1 Action Die next turn'); }
    if (/Actions? less on its next turn|-1 Action next turn/i.test(g.text)) { for (const y of them) y.adj = (y.adj || 0) - 1; bits.push('every enemy ship has 1 Action less next turn'); }
    if (/\bteleport\b[^.]*\bboard/i.test(g.text)) { x.boardOk = true; bits.push('pick who boards an enemy ship in critical condition'); }
    f.log.push(`${head}: ${bits.length ? bits.join(', ') : (g.text)}.`);
    if (fx.heal) heal(f, x, fx.heal.t); if (fx.shield) addShields(f, x, fx.shield); if (fx.strip) for (const y of them) y.sh = 0;
  }
  const en = /(\d+)\s+Energy/i.exec(g.text); if (en) f.log.push(`(It also costs ${en[1]} Energy: take it from a Spacefarer’s sheet.)`);
  return true;
}
/** A captain for a boarded ship: the compartment's own crew, or its faction's Captains list by its difficulty. */
function captainOf(t) {
  const e = data(t), own = String(e?.crew || ''), out = [];
  for (const m of own.matchAll(/(?:(\d+)\s*[×x]\s*)?\[\[e:([a-z0-9-]+)/g)) for (let i = 0; i < Math.min(6, Number(m[1]) || 1); i++) out.push(m[2]);
  if (out.length) return out;
  const fac = e?.faction || (t.of ? get('ships', t.of)?.faction : null) || null, df = diffOf(t) === 'boss' ? 'hard' : diffOf(t);
  const tb = AP.tables.find(y => /captain/i.test(`${y.id} ${y.name}`) && (y.faction || null) === fac && (y.rows || []).some(r => String(r.roll).toLowerCase() === df));
  return (tb?.rows.find(r => String(r.roll).toLowerCase() === df)?.fight || []).slice(0, 4);
}
const cleanStats = s => Object.fromEntries(Object.keys(SNAME).map(k => [k, num(s?.[k], -5, 20)]));
/** What a role's Active Skill does in a fight, read from its words. Returns words for the log, '' (just log its text) or false (it can't now). */
function skillDo(f, t, { me, by, stats, tgt, p }) {
  const val = s => (SW[String(s).toUpperCase()] ? stats[SW[String(s).toUpperCase()]] || 0 : Number(s) || 0);
  const them = f.list.filter(y => !ours(y) && up(y)), ships = them.filter(isShip), mine = f.list.filter(y => ours(y) && up(y));
  const addDice = k => { if (me.dice?.length && f.list[f.turn] === me) { for (let i = 0; i < k; i++) me.dice.push({ v: d(6), used: false }); return `rolls ${k} more Action Di${k === 1 ? 'e' : 'ce'}: ${me.dice.slice(-k).map(y => y.v).join(', ')}`; } me.adj = (me.adj || 0) + k; return `+${k} Action Di${k === 1 ? 'e' : 'ce'} on the ship’s next roll`; };
  let m;
  if (me) {
    if (DODGE.test(t)) { const q = (f.pend || []).find(y => y.id === p && y.kind === 'dmg' && y.to.includes(me.id)); if (!q) return false; f.pend = f.pend.filter(y => y !== q); return `dodges ${q.n} damage from ${rowOf(f, q.from)?.name || 'the enemy'}`; }
    m = /\+(\d+|X)\s+Action Dic?e\s+for this fight,?\s+where X is the number of enemy ships/i.exec(t); if (m) { const k = ships.length; me.fx = { ...(me.fx || {}), dice: (me.fx?.dice || 0) + k }; return `+${k} Action Di${k === 1 ? 'e' : 'ce'} every turn this fight (${addDice(k)})`; }
    m = /\+(\d+)\s+Action Dic?e\s+this turn/i.exec(t); if (m) return addDice(Number(m[1]));
    m = /\bnext starship weapon attack deals\s+\+(VIG|GRA|MIN|TEC|\d+)\s+damage/i.exec(t); if (m) { const k = val(m[1]); me.next = (me.next || 0) + k; return `the next ship weapon attack deals +${k}`; }
    m = /\bThis turn,\s+(\w+)(?:-module)?\s+(?:weapons|attacks)[^.]*?\bdeal\s+\+(VIG|GRA|MIN|TEC|\d+)\s+damage/i.exec(t); if (m) { me.tb = { w: m[1].replace(/s$/i, ''), n: val(m[2]) }; return `${m[1]} attacks deal +${me.tb.n} this turn`; }
    m = /\bThis turn,\s+(\w+)(?:-module)?\s+attacks\s+also\s+give\s+the\s+enemy\s+ship\s+(\w+)\s+for\s+(\d+)\s+turns?/i.exec(t); if (m && stId(m[2])) { me.burn = { w: m[1].replace(/s$/i, ''), s: stId(m[2]), n: Number(m[3]) }; return `${m[1]} attacks also give ${stName(me.burn.s)} this turn`; }
    if (/\breroll all your Action Dice\b/i.test(t)) { const free = (me.dice || []).filter(y => !y.used); if (!free.length) return false; for (const y of free) y.v = d(6); return `rerolls the Action Dice: ${free.map(y => y.v).join(', ')}`; }
    m = /\bEvery Action Die showing (\d) or (\d) becomes a (\d)/i.exec(t); if (m) { const free = (me.dice || []).filter(y => !y.used && (y.v === Number(m[1]) || y.v === Number(m[2]))); for (const y of free) y.v = Number(m[3]); return `${free.length} Action Di${free.length === 1 ? 'e' : 'ce'} become ${m[3]}s`; }
    m = /\bWhen the ship hits 0 Hull\b[^.]*?\brestore (\d+) Hull/i.exec(t); if (m) { if (me.hp > 0) return false; me.hp = Math.min(me.max, Number(m[1])); me.hv = (me.hv || 0) + 1; return `the ship is back at ${me.hp} Hull`; }
  }
  m = /\+(X|\d+)\s+(VIG|GRA|MIN|TEC)\s+for this fight/i.exec(t);
  if (m && by) { const k = /^x$/i.test(m[1]) ? them.filter(y => !isShip(y)).length : Number(m[1]), s = SW[m[2].toUpperCase()]; by.buff = { ...(by.buff || {}), [s]: (by.buff?.[s] || 0) + k }; return `+${k} ${m[2].toUpperCase()} for this fight`; }
  const h = HEAL.exec(t); if (h && (by || tgt)) { const a = amount(h[1], h[2], h[3], 0, stats), on = tgt && ours(tgt) ? tgt : by; heal(f, on, a.t, `${a.s} = ${a.t}: `); return `heals ${on.name}`; }
  m = /\+(\d+)\s+Armor\b/i.exec(t); if (m && (tgt || by)) { const on = tgt && ours(tgt) && !isShip(tgt) ? tgt : by; if (on && !isShip(on)) { on.armor = (on.armor || 0) + Number(m[1]); return `${on.name} gets +${m[1]} Armor`; } }
  if (/\bRemove all status conditions from all allies\b/i.test(t)) { for (const y of mine) if (y.st) y.st = Object.fromEntries(Object.entries(y.st).filter(([s]) => s === 'immunity')); return 'every ally’s conditions are gone'; }
  m = /\bbecomes? Immune for (\d+) turns?/i.exec(t); if (m && tgt && ours(tgt)) { addSt(f, tgt, 'immunity', Number(m[1])); return `${tgt.name} is Immune`; }
  return '';
}
const GM_ONLY = ['move', 'beaten', 'gone', 'ally', 'first', 'add', 'loot', 'expmode', 'drop', 'gave', 'scale'];
const stunnedNow = (f, by) => !!by && f.list[f.turn] === by && by.skip;
/** Applies one thing done in a fight to f (a copy). Returns false when it changes nothing. v: the voyage (for the mode). ctx.crew: the sheets aboard. */
export function apply(f, op, v, ctx = {}) {
  const x = op.id ? rowOf(f, String(op.id)) : null, by = op.by ? rowOf(f, String(op.by)) : null, who = op.name ? `${(str(op.name, 40))}: ` : '';
  if (by && stunnedNow(f, by) && ['attack', 'item', 'hack', 'escape', 'deploy', 'drone', 'skill'].includes(op.do)) return false;
  switch (op.do) {
    case 'next': { if (op.then === 'apply') for (const p of [...(f.pend || [])]) applyPend(f, p); const w = (f.pend || []).length; if (w) f.log.push(`${w} effect${w === 1 ? ' is' : 's are'} still waiting under “To apply”.`); next(f); return true; }
    case 'hit': case 'heal': { if (!x) return false; const n = num(op.n, 0, 999); if (!n) return false; if (op.do === 'heal') heal(f, x, n, who); else hurt(f, x, n, { armor: !!op.pierce, shields: !!op.pierce }, who); return true; }
    case 'beaten': { if (!x) return false; const was = x.hp; x.hp = 0; x.gone = false; downLine(f, x); if (was > 0) afterDown(f, x); return true; }
    case 'gone': if (!x) return false; x.gone = !x.gone; f.log.push(`${(x.name)} ${x.gone ? 'leaves the fight (not beaten)' : 'is back in the fight'}.`); if (x.gone && f.list[f.turn] === x) next(f); return true;
    case 'ally': if (!x || x.k === 'pc' || x.k === 'crew' || x.k === 'myship') return false; x.ally = !x.ally; f.log.push(`${(x.name)} is ${x.ally ? 'on the crew’s side' : 'an enemy again'}.`); return true;
    case 'move': if (!x || !data(x)) return false; enemyMove(f, x, 0); return true;
    case 'st': { if (!x || !/^[a-z-]{2,20}$/.test(op.s || '')) return false; x.st ||= {}; const n = num((x.st[op.s] || 0) + num(op.n, -99, 99), 0, 99); if (n) x.st[op.s] = n; else delete x.st[op.s]; return true; }
    case 'sh': { if (!x || !isShip(x)) return false; const k = num(op.by, -9, 9); if (k > 0) addShields(f, x, k); else x.sh = num((x.sh || 0) + k, 0, 20); return true; }
    case 'max': if (!x) return false; x.max = num(op.n, 1, 999); x.hp = Math.min(x.hp, x.max); return true;
    case 'apply': { const p = (f.pend || []).find(y => y.id === op.p); if (!p) return false; applyPend(f, p); return true; }
    case 'applyall': if (!f.pend?.length) return false; for (const p of [...f.pend]) applyPend(f, p); return true;
    case 'drop': { const p = (f.pend || []).find(y => y.id === op.p); if (!p) return false; f.pend = f.pend.filter(y => y !== p); f.log.push(`${who}skipped, not applied: ${pendWords(f, p)}.`); return true; }
    case 'first': { const now = f.list[f.turn]; f.list.sort((a, b) => ours(b) - ours(a)); if (f.space) f.list.forEach((y, i) => { y.init = i + 1; }); f.turn = 0; f.pend = []; f.first = true; f.log.push('The crew moves first.'); if (f.list[0] !== now) startTurn(f); return true; }
    case 'attack': case 'item': case 'hack': {
      if (!by) return false; const tgt = rowOf(f, String(op.tgt || '')), label = (str(op.label, 60)), plus = num(op.plus, -20, 50), stats = Object.fromEntries(Object.keys(STAT).map(k => [STAT[k], num(op.stats?.[STAT[k]], -5, 20) + (Number(by.buff?.[STAT[k]]) || 0)]));
      const them = f.list.filter(y => !ours(y) && up(y) && isShip(y) === isShip(by) && (isShip(y) || (y.board || '') === (by.board || '')));
      if (op.do === 'hack') { const foe = tgt && !ours(tgt) ? tgt : topFoe(f, by, isShip(by)), theirs = rowStat(foe || {}, 'min'), mine = stats.min, text = str(op.text, 400);
        if (foe && hackProof(foe)) { f.log.push(`**${(by.name)}** runs **${label}** on ${foe.name}: HACKS have no effect on it.`); return true; }
        const auto = foe?.st?.breach > 0, c = auto ? { a: 0, b: 0, win: true } : ch(mine, theirs, 'fail');
        f.log.push(`**${(by.name)}** runs **${label}**${foe ? ` on ${(foe.name)}` : ''}: ${auto ? `${foe.name} is Breached, so it works.` : `d10 ${c.a} + Mind ${mine} = ${c.a + mine} against d10 ${c.b} + ${theirs} = ${c.b + theirs}: ${c.win ? 'it works.' : `it fails${get('tables', 'malware') ? ': roll on [[t:malware]]' : ''}.`}`}${c.win && text ? ` ${(text)}` : ''}`);
        if (!c.win) { woundHit(f, by); return true; }
        const fx = effect(text, 0, stats);
        if (fx.immHit && /\byou\b/i.test(text)) { by.st ||= {}; by.st.immunity = 99; by.immHit = true; by.immNote = /\bCosts?\s+(\d+)\s+Energy\s+each\s+turn[^.]*/i.exec(text)?.[0] || ''; f.log.push(`${by.name} is Immune until dealing direct damage.`); }
        if (fx.sts.length) { const to = fx.all || /\b(?:every|all)\b/i.test(text) ? them : [foe].filter(Boolean), got = []; for (const s of fx.sts) for (const y of to) if (addSt(f, y, s.s, s.n)) got.push(`${y.name}: ${stName(s.s)} for ${s.n} turn${s.n === 1 ? '' : 's'}`); if (got.length) f.log.push(`${got.join('; ')}.`); }
        if (foe && okDice(op.dice)) { const r = calc(op.dice, stats, plus, !!op.max); if (r) { f.log.push(`Damage: ${(r.s)} = ${r.t}${op.max ? ' (1 Hyperdrive: at its highest)' : ''}.`); if (hurt(f, foe, r.t) > 0) dealtDirect(f, by); } }
        return true; }
      if (op.do === 'item') { const t = str(op.text, 400), rs = /\b(VIGOR|GRACE|MIND|TECH|VIG|GRA|MIN|TEC)\s+Challenge\s+Roll\s+against/i.exec(t);
        f.log.push(`**${(by.name)}** uses **${label}**${t ? `: ${(t)}` : '.'}`);
        if (rs) { const k = SW[rs[1].toUpperCase()], top = topFoe(f, by, isShip(by)); if (top) { const mine = stats[k] || 0, theirs = rowStat(top, k), c = ch(mine, theirs, 'fail');
          f.log.push(`${SNAME[k]} roll against ${top.name}: d10 ${c.a} + ${mine} = ${c.a + mine} against d10 ${c.b} + ${theirs} = ${c.b + theirs}: ${c.win ? 'a success.' : 'it misses.'}`); if (!c.win) { woundHit(f, by); return true; } } }
        const h = HEAL.exec(t); if (h) { const a = amount(h[1], h[2], h[3], 0, stats), on = tgt && ours(tgt) ? tgt : by; f.log.push(`Healing: ${(a.s)} = ${a.t}.`); heal(f, on, a.t); return true; }
        const fx = effect(t, 0, stats), to = fx.all ? them : [tgt && !ours(tgt) ? tgt : them[0]].filter(Boolean);
        if (fx.dmg) { if (rs) { f.log.push(`Damage: ${(fx.dmg.s)} = ${fx.dmg.t}.`); let any = false; for (const y of to) if (hurt(f, y, fx.dmg.t, { armor: fx.ignA }) > 0) any = true; if (any) dealtDirect(f, by); }
          else { f.pend.push({ id: uid(), kind: 'dmg', from: by.id, to: to.map(y => y.id), n: fx.dmg.t, hits: 1, ignA: fx.ignA, r: f.round }); f.log.push(`Rolled ${(fx.dmg.s)} = ${fx.dmg.t} damage for ${to.map(y => (y.name)).join(', ') || 'no one'} (apply it below, if it hits).`); } }
        const got = []; for (const s of fx.sts) for (const y of to) if (addSt(f, y, s.s, s.n)) got.push(`${y.name}: ${stName(s.s)} for ${s.n} turn${s.n === 1 ? '' : 's'}`); if (got.length) f.log.push(`${got.join('; ')}.`);
        return true; }
      if (!okDice(op.dice) || !tgt || ours(tgt) === ours(by) || !up(tgt)) return false; const r = calc(op.dice, stats, plus, !!op.max); if (!r) return false;
      f.log.push(`**${(by.name)}** attacks ${(tgt.name)} with **${label}**: ${(r.s)} = ${r.t}${op.max ? ' (1 Hyperdrive: at its highest)' : ''}.`); if (hurt(f, tgt, r.t) > 0) dealtDirect(f, by); return true;
    }
    case 'deploy': { const g = get('gear', str(op.g, 60)); if (!by || g?.kind !== 'drone') return false; if (by.st?.breach > 0) { f.log.push(`${by.name} is Breached: no drones.`); return true; } by.drones ||= []; if (by.drones.includes(g.id)) return false; by.drones.push(g.id);
      const pas = /Passive\s*\(([^)]*)\):\s*([^.]*\.)/i.exec(g.text || ''); f.log.push(`**${by.name}** deploys **${g.name}**${pas ? ` (${pas[1]}: ${pas[2]})` : '.'}`);
      const tb = pas && /\+(\d+)\s+(VIG|GRA|MIN|TEC)\s+for this fight/i.exec(pas[2]); if (tb) by.buff = { ...(by.buff || {}), [SW[tb[2]]]: (by.buff?.[SW[tb[2]]] || 0) + Number(tb[1]) }; return true; }
    case 'drone': { const g = get('gear', str(op.g, 60)), ab = droneAbilities(g)[num(op.k, 0, 9)]; if (!by || !ab || !(by.drones || []).includes(g.id)) return false; if (by.st?.breach > 0) { f.log.push(`${by.name} is Breached: no drones.`); return true; }
      const stats = cleanStats(op.stats), fx = effect(ab.text, 0, stats), tgt = rowOf(f, String(op.tgt || '')), them = f.list.filter(y => !ours(y) && up(y) && !isShip(y)), to = fx.all ? them : [tgt && !ours(tgt) && up(tgt) ? tgt : them[0]].filter(Boolean);
      f.log.push(`**${by.name}**’s **${g.name}**: ${ab.name}: ${ab.text}${op.paid ? ` (${str(op.paid, 60)})` : ''}`);
      if (fx.dmg) { f.log.push(`Damage: ${fx.dmg.s} = ${fx.dmg.t} (not direct damage).`); for (const y of to) for (let i = 0; i < (fx.hits || 1); i++) hurt(f, y, fx.dmg.t, { direct: false, armor: fx.ignA }); }
      for (const s of fx.sts) for (const y of to) if (addSt(f, y, s.s, s.n)) f.log.push(`${y.name}: ${stName(s.s)} for ${s.n} turn${s.n === 1 ? '' : 's'}.`);
      if (fx.heal) heal(f, tgt && ours(tgt) ? tgt : by, fx.heal.t); return true; }
    case 'skill': {
      const r = get('roles', str(op.role, 40)), k = num(op.k, 0, 9), s = r?.skills?.[k]; if (!s || !(f.roles || []).includes(r.id)) return false;
      const key = `${str(op.who, 24)}.${r.id}.${k}`.replace(/[^A-Za-z0-9_:-]/g, '-'); f.usedSk ||= {}; if (f.usedSk[key]) return false;
      const t = String(s.text || ''), fuel = Number(s.cost?.fuel) || Number(/\bSpend (\d+) Fuel\b/i.exec(t)?.[1]) || 0, me = f.space ? myShip(f) : null;
      if (fuel && (Number(v?.d?.ship?.fuel ?? 20) - (f.fuel || 0)) < fuel) { f.log.push(`${s.name} needs ${fuel} Fuel, and the ship hasn’t got it.`); return true; }
      const did = skillDo(f, t, { me, by, stats: cleanStats(op.stats), tgt: rowOf(f, String(op.tgt || '')), p: str(op.p, 20) }); if (did === false) return false;
      f.usedSk[key] = 1; if (fuel) f.fuel = (f.fuel || 0) + fuel;
      f.log.push(`**${str(op.name, 40) || r.name}** uses **${s.name}**${fuel ? ` (${fuel} Fuel)` : ''}${op.paid ? ` (${str(op.paid, 60)})` : ''}: ${did || t}`); return true; }
    case 'note': { const t = str(op.text, 300).trim(); if (!t) return false; f.log.push(`${by ? `**${(by.name)}**: ` : who}${(t)}`); return true; }
    case 'roll': { if (!okDice(op.dice)) return false; const r = R(String(op.dice).replace(/[×x*]/g, '')); f.log.push(`${who}rolls ${(r.text)}.`); return true; }
    case 'escape': if (!by) return false; if (by.sym) { f.log.push(`${by.name} can never escape (an Abyssal Scar).`); return true; } return escape(f, by, false);
    case 'pilot': { const me = myShip(f); if (!me) return false; f.pilot = str(op.ch, 20); f.pilotPicked = true; me.gra = num(op.gra, 0, 20); f.log.push(`${(str(op.name, 40))} is the pilot.`); return true; }
    case 'dice': { const me = myShip(f); if (!me) return false; rollDice(f, me); return true; }
    case 'reroll': { const me = myShip(f), dv = me?.dice?.[num(op.i, 0, 20)]; if (!dv || dv.used) return false;
      if (op.src === 'hyper') { if (!op.paid) return false; } else if ((me.rr || 0) > 0) me.rr--; else return false;
      const was = dv.v; dv.v = d(6); f.log.push(`${who}rerolls a ${was}${op.src === 'hyper' ? ` (1 Hyperdrive from ${str(op.paid, 40)})` : ' (the Engines’ reroll this turn)'}: ${dv.v}.`); return true; }
    case 'adj': { const me = myShip(f); if (!me) return false; me.adj = num((me.adj || 0) + num(op.by, -3, 3), -6, 6); return true; }
    case 'plus': { const me = myShip(f); if (!me) return false; me.plus = num(op.n, 0, 20); return true; }
    case 'mod': { const me = myShip(f); return !!me && useModule(f, me, String(op.mod || ''), num(op.i, 0, 20), String(op.tgt || '')); }
    case 'sescape': { const me = myShip(f), free = (me?.dice || []).map((y, i) => [y, i]).filter(([y]) => !y.used).sort((a, b) => a[0].v - b[0].v); if (free.length < 2 || f.flag?.boostOnly) return false;
      if (me.pinNow) { f.log.push(`${me.name} can’t escape this turn.`); return true; } if ((f.sym || []).includes(f.pilot)) { f.log.push('The pilot can never escape (an Abyssal Scar).'); return true; }
      free[0][0].used = free[1][0].used = true; return escape(f, me, true); }
    case 'boost': { const me = myShip(f); if (!me) return false; if ((f.sym || []).includes(f.pilot)) { f.log.push('The pilot can never escape (an Abyssal Scar).'); return true; }
      const cost = f.freeBoost ? 0 : boostCost(); f.fled = true; f.boost = true; f.boostFuel = cost; me.sh = 0; f.log.push(`**Boost Escape:** ${cost ? `${cost} Fuel burned` : 'no Fuel needed'}, and the ship is gone.`); return true; }
    case 'repair': { const me = myShip(f), dv = me?.dice?.[num(op.i, 0, 20)]; if (!dv || dv.used || me.once?.repair) return false; dv.used = true; (me.once ||= {}).repair = true;
      const big = /d10\s*\+\s*TEC/i.test(rolesText(f)) || !!op.big, tec = me.stats ? rowStat(me, 'tec') : num(op.tec, 0, 20), r = calc(`${big ? 'd10' : 'd6'} + TEC`, { tec });
      f.log.push(`${who}repairs with the ${dv.v} (${repairCost()} Scraps${op.paid ? ` from ${str(op.paid, 40)}` : ': take them from a sheet'}): ${(r.s)} = ${r.t}.`); heal(f, me, r.t); return true; }
    case 'board': { const me = myShip(f), t = rowOf(f, str(op.ship, 20)); if (!me?.boardOk || !t || t.k !== 'ship' || !isCrit(t)) return false;
      if (/\bcan'?t be boarded|cannot be boarded/i.test(`${skillText(t)} ${data(t)?.data || ''}`)) { f.log.push(`${t.name} can’t be boarded.`); return true; }
      const caps = captainOf(t), crew = ctx.crew || [], n = 1 + bonus(rolesText(f), /\bbring\s+(\d+)\s+all(?:y|ies)\b/i), pcs = (op.pcs || []).slice(0, n).map(id => crew.find(c => c.id === id)).filter(alive);
      if (!caps.length || !pcs.length) { f.log.push(caps.length ? 'Pick who boards it.' : `No captain is listed for ${t.name}: add one with “Add an enemy”.`); return true; }
      const rows = [...pcs.map(c => ({ ...pcRow(c), board: t.id })), ...foeRows(caps).map(y => ({ ...y, board: t.id, cap: t.id }))];
      f.list.splice(f.turn + 1, 0, ...rows); names(f.list); f.list.forEach((y, i) => { y.init = i + 1; }); me.boardOk = false;
      f.log.push(`**Boarding ${t.name}:** ${pcs.map(c => c.name).join(', ')} against its captain ${rows.filter(y => y.cap).map(y => y.name).join(', ')}. Beat the captain and the ship is taken.`); return true; }
    case 'add': return addRows(f, op.refs || []).length > 0;
    case 'scale': { if (f.space || f.round > 1 || !!op.on === !!f.scaled) return false;
      if (op.on) { const n = f.list.filter(y => y.k === 'pc' && !y.gone).length, s = scaling(n); if (!s) { f.log.push(`The book’s guide has nothing for ${n} player${n === 1 ? '' : 's'}.`); return true; }
        const foes = f.list.filter(y => !ours(y) && y.k === 'foe'); for (const y of foes) { y.max += s.hp; y.hp += s.hp; if (diffOf(y) === 'boss') y.acts = (y.acts || 1) + s.boss; }
        const top = [...foes].sort((a, b) => (RANK[diffOf(b)] || 0) - (RANK[diffOf(a)] || 0))[0], copy = top?.own ? { ...top.own.stats, name: top.own.name, diff: top.own.diff, hp: top.max - s.hp, armor: top.armor, dmg: /^(.*) damage\.$/.exec(top.own.moves?.[0]?.text || '')?.[1] || '' } : top?.ref;
        const extra = copy && s.extra ? addRows(f, Array(s.extra).fill(copy), true) : [];
        for (const y of extra) { y.max += s.hp; y.hp += s.hp; }
        f.scaled = { n, hp: s.hp, boss: s.boss, ids: extra.map(y => y.id) }; f.log.push(`Scaled for ${n} players: every enemy +${s.hp} Health${extra.length ? `, ${extra.length} more` : ''}${s.boss && foes.some(y => diffOf(y) === 'boss') ? `, bosses +${s.boss} move${s.boss === 1 ? '' : 's'} a turn` : ''}.`); return true; }
      const now = f.list[f.turn], sc = f.scaled; f.list = f.list.filter(y => !sc.ids.includes(y.id)); for (const y of f.list.filter(z => !ours(z) && z.k === 'foe')) { y.max = Math.max(1, y.max - sc.hp); y.hp = Math.max(0, Math.min(y.max, y.hp - sc.hp)); if (diffOf(y) === 'boss') y.acts = Math.max(1, (y.acts || 1) - sc.boss); }
      f.turn = Math.max(0, f.list.indexOf(now)); f.scaled = null; f.log.push('Back to the book’s numbers (no scaling).'); return true; }
    case 'loot': { const s = state(f); if (!s.won || f.sim) return false; f.looted ||= []; let any = false;
      for (const u of s.units.filter(y => y.beaten && !f.looted.includes(y.key))) { f.looted.push(u.key); any = true; const t = lootTable(), dice = lootDice(u.diff), steps = [];
        if (t && dice) { const r = onT({ ...t, dice }); steps.push({ table: t.id, n: r.n, at: r.at, moved: false, dice: r.roll.text }); for (const nx of r.row?.then || []) rollChain(nx, () => [], 1, steps); }
        const b = bossTable(); if (b && u.diff === 'boss') { const r = onT(b); steps.push({ table: b.id, n: r.n, at: r.at, moved: false, dice: r.roll.text }); for (const nx of r.row?.then || []) rollChain(nx, () => [], 1, steps); }
        f.loot.push({ name: u.name, steps }); f.log.push(`Loot from ${(u.name)}: ${steps.length ? steps.map(st => { const row = get('tables', st.table)?.rows?.[st.at]; return (row?.name || row?.text?.slice(0, 40) || 'nothing'); }).join(', ') : 'no loot table for its difficulty'}.`); }
      return any; }
    case 'tookloot': { if (!state(f).won || f.sim) return false; const k = str(op.k, 12); if (!/^\d+-\d+$/.test(k)) return false; f.taken ||= {}; if (f.taken[k]) return false; f.taken[k] = str(op.who, 40) || 'taken'; f.log.push(`${str(op.who, 40) || 'Someone'} took ${str(op.text, 160) || 'the loot'}.`); return true; }
    case 'expmode': f.exp = { ...(f.exp || {}), mode: op.mode === 'all' ? 'all' : 'split' }; return true;
    case 'gave': f.exp = { ...(f.exp || {}), shared: true, each: num(op.each), total: num(op.total), given: { ...(f.exp?.given || {}), ...Object.fromEntries(Object.entries(op.given || {}).map(([k, n]) => [str(k, 20), num(n)])) } }; f.log.push(`EXP shared: ${num(op.each)} each.`); return true;
    case 'took': { const c = str(op.ch, 20); if (!c || f.exp?.given?.[c] !== undefined) return false; f.exp = { ...(f.exp || {}), given: { ...(f.exp?.given || {}), [c]: num(op.n) } }; return true; }
  }
  return false;
}
const pendWords = (f, p) => { const to = p.to.map(id => rowOf(f, id)?.name).filter(Boolean).join(', ');
  return p.kind === 'dmg' ? `${p.n} damage${p.hits > 1 ? ` × ${p.hits}` : ''} to ${to}${p.ignS ? ' (ignores Shields)' : ''}${p.ignA ? ' (ignores Armor)' : ''}` : p.kind === 'heal' ? `heals ${p.n}` : p.kind === 'shield' ? `+${p.n} Shield` : p.kind === 'st' ? `${stName(p.s)} ${p.n} turn${p.n === 1 ? '' : 's'} on ${to}`
    : p.kind === 'jam' ? `${p.n} Action Di${p.n === 1 ? 'e' : 'ce'} less next turn for ${to}` : p.kind === 'jamto' ? `only ${p.n} Action Di${p.n === 1 ? 'e' : 'ce'} next turn for ${to}` : p.kind === 'low' ? `${to}: the highest Action Die counts as a 1 next turn`
    : p.kind === 'skip' ? `${to} skips the next turn` : p.kind === 'pin' ? `${to} can’t escape next turn` : p.kind === 'weak' ? `${to} deals ${p.n} less damage next turn` : p.kind === 'join' ? `${(p.refs || []).map(id => get('enemies', id)?.name || id).join(', ')} joins the fight` : `Shields gone on ${to}`; };
/** Takes Spacefarers out of the fight whose sheet says dead or retired, or is gone. look(id): the sheet, null when it's gone, undefined when unknown. */
export function pruneCrew(f, look) {
  let any = false;
  for (const x of f.list) if (x.k === 'pc' && !x.gone) { const c = look(x.ref); if (c === undefined || (c && alive(c))) continue; x.gone = true; any = true; f.log.push(`${x.name} leaves the fight (${c ? (c.state === 'dead' ? 'dead' : 'retired') : 'the sheet was deleted'}).`); if (f.list[f.turn] === x && f.on) next(f); }
  return any;
}
const prune = (f, v) => { if (!v?.id || !cloud.who() || !(safe(() => cloud.items?.(), []) || []).length) return false; return pruneCrew(f, id => sheet(v, id) || null); };
/** A crew member's request, applied by the voyage's runner: the new fight, or null to ignore it. o.runner: the runner's own click (a game master may do everything). */
export function fightAct(fight, op, v, o = {}) {
  if (!op || typeof op !== 'object') return null;
  if (op.do === 'start') { if (fight?.on || !v) return null; const refs = (op.refs || []).slice(0, 20).filter(r => typeof r === 'string' || (r && typeof r === 'object')); const crew = o.crew || crewOf(v), solo = op.sim && op.by ? crew.filter(c => c.id === op.by) : []; return refs.length ? newFight(v, refs, solo.length ? solo : crew, { sim: !!op.sim }) : null; }
  if (!fight?.list || (!fight.on && op.do !== 'took')) return null;
  if (v?.d?.mode === 'gm' && !o.runner && GM_ONLY.includes(op.do)) return null;
  const f = structuredClone(fight), pr = prune(f, v), did = apply(f, op, v, { crew: o.crew || (v?.id ? crewOf(v) : []) }); return did || pr ? trim(f) : null;
}

// ------------------------------------------------------------------ who's aboard, and keeping sheets up to date
const crewAll = v => book.all('a').filter(x => x.d.g === 'astroprisma' && x.d.t === 'pc' && x.d.v === v.id).map(x => ({ ...x.d.ch, owner: x.d.owner }));
const crewOf = v => crewAll(v).filter(alive);
const meId = () => cloud.who()?.me?.id;
const ownSheet = id => { const it = cloud.get(id); return !!it && it.owner === meId(); };
const mayEdit = id => { const it = cloud.get(id), w = cloud.who(); return !!it && !!w && !w.off && (it.owner === w.me.id || w.me.role === 'dm'); };
const sheet = (v, id) => one(id) || crewAll(v).find(c => c.id === id) || null;
let ACT = null; const SEEN = 'ap.fightsync';
const sendFight = (v, op) => (ACT || (o => TB.sendAct(v, o)))({ op: 'fight', ...op });
const readSeen = () => { try { return JSON.parse(localStorage.getItem(SEEN)) || {}; } catch { return {}; } };
/** The Health the fight last put on this sheet (or found there when it started): a sheet that changed since then keeps its own number. */
const lastKnown = (seen, f, x) => seen[`${f.id}.${x.id}.hp`] ?? x.h0;
/** Puts the fight's Health on your own sheets, adds your share of the EXP once it's handed out, uses up Test Flight training, loses
 * contraband after a lost space battle, and puts Health and Energy back after a Combat Sim. The voyage page calls it on each draw. */
export function fightSync(v) {
  const f = v?.d?.fight; if (!f?.id || !cloud.who() || typeof localStorage === 'undefined') return;
  const seen = readSeen(); let changed = false;
  if (!f.sim) for (const x of f.list || []) if (x.k === 'pc' && x.hv && ownSheet(x.ref) && seen[`${f.id}.${x.id}`] !== x.hv) { const c = one(x.ref), was = lastKnown(seen, f, x); seen[`${f.id}.${x.id}`] = x.hv; changed = true; if (!c) continue;
    if (c.hp === x.hp) seen[`${f.id}.${x.id}.hp`] = x.hp; else if (was === undefined || c.hp === was) { save({ ...c, hp: Math.min(maxOf(c), x.hp) }, c.owner); seen[`${f.id}.${x.id}.hp`] = x.hp; } }
  if (f.sim && !f.on) for (const x of f.list || []) if (x.k === 'pc' && ownSheet(x.ref) && !seen[`${f.id}.sim.${x.id}`]) { const c = one(x.ref); if (!c) continue; seen[`${f.id}.sim.${x.id}`] = 1; changed = true; if (c.hp !== x.h0 || c.energy !== x.e0) save({ ...c, hp: x.h0 ?? c.hp, energy: x.e0 ?? c.energy }, c.owner); }
  if (f.exp?.shared && !book.mine(v)) for (const c of crewOf(v)) if (f.exp.given?.[c.id] === undefined && ownSheet(c.id) && !seen[`${f.id}.exp.${c.id}`]) { const s = one(c.id); if (!s) continue; seen[`${f.id}.exp.${c.id}`] = 1; changed = true; save({ ...s, exp: s.exp + (f.exp.each || 0) }, s.owner); sendFight(v, { do: 'took', ch: c.id, n: f.exp.each || 0 }); }
  for (const u of f.svcUsed || []) if (ownSheet(u.ch) && !seen[`${f.id}.svc.${u.ch}.${u.id}`]) { const c = one(u.ch); if (!c) continue; seen[`${f.id}.svc.${u.ch}.${u.id}`] = 1; changed = true;
    save({ ...c, svc: { ...(c.svc || {}), [svcKey('seen', { id: u.id })]: u.won, [svcKey('left', { id: u.id })]: Math.max(0, u.left - 1) } }, c.owner); }
  if (f.lostCargo) for (const c of crewOf(v)) if (ownSheet(c.id) && !seen[`${f.id}.cargo.${c.id}`]) { const s = one(c.id); if (!s) continue; seen[`${f.id}.cargo.${c.id}`] = 1; changed = true; const r = dropContraband(s); if (r.lost.length) { save(r.c, s.owner); CR.toast?.(`Lost with the space battle: ${r.lost.join(', ')}.`, true); } }
  if (changed) { const keep = Object.fromEntries(Object.entries(seen).filter(([k]) => k.startsWith(f.id))); localStorage.setItem(SEEN, JSON.stringify(keep)); }
}
/** Pays a cost from a sheet the person may change: '' or why it can't. Corrupted (an Abyssal Scar): every Energy cost is 1 more. */
const WORD = { energy: 'Energy', scraps: 'Scraps', hyper: 'Hyperdrive', serum: 'Serum' };
function payFrom(id, cost) {
  const c = id && mayEdit(id) ? one(id) : null; if (!c) return { why: 'Pick whose sheet pays for it (one you can change).' };
  const need = Object.fromEntries(Object.entries(cost).filter(([, n]) => n > 0)); if (need.energy && marks(c).corrupted) need.energy += 1;
  for (const [k, n] of Object.entries(need)) if ((Number(c[k]) || 0) < n) return { why: `${c.name || 'That Spacefarer'} has ${Number(c[k]) || 0} ${WORD[k] || k}, and it costs ${n}.` };
  if (Object.keys(need).length) save({ ...c, ...Object.fromEntries(Object.entries(need).map(([k, n]) => [k, (Number(c[k]) || 0) - n])) }, cloud.get(id)?.owner);
  return { text: Object.keys(need).length ? `${Object.entries(need).map(([k, n]) => `${n} ${WORD[k] || k}`).join(' + ')} from ${c.name || 'a sheet'}` : '', name: c.name || '' };
}

// ------------------------------------------------------------------ the picker: a fight with anyone
let PICKS = []; const MEM = {};
const mem = (k, dflt = '') => (MEM[k] ?? dflt);
const open = k => `data-fo="${k}" ${MEM[`open.${k}`] ? 'open' : ''}`;
const optLabel = x => `${x.name} (${[DIFF[x.diff], x.hp ? `${x.hp} HP` : '', x.actions ? `${x.actions} Action${x.actions === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ')})`;
const pickName = p => (typeof p.ref === 'string' ? (get('enemies', p.ref) || get('ships', p.ref))?.name || p.ref : p.ref.name);
const numIn = (k, label, dflt, min = 0) => `<label class="ap-fsmall">${label} <input type="number" data-fk="${k}" min="${min}" value="${esc(mem(k, dflt))}"></label>`;
/** Starting a fight with any enemy or ship, or one you make up. mode 'add' adds them to the running fight. */
export function fightPicker(mode = 'start') {
  const fac = id => (id ? get('factions', id)?.name || id : 'No faction'), sort = (a, b) => (RANK[a.diff] || 0) - (RANK[b.diff] || 0) || a.name.localeCompare(b.name);
  const group = (label, list) => (list.length ? `<optgroup label="${esc(label)}">${list.sort(sort).map(x => `<option value="${x.id}" ${mem('fpsel') === x.id ? 'selected' : ''}>${esc(optLabel(x))}</option>`).join('')}</optgroup>` : '');
  const facs = [...FACTIONS, null], q = String(mem('fpq')).toLowerCase(), hit = x => !q || x.name.toLowerCase().includes(q);
  const opts = [...facs.map(fa => group(`On foot · ${fac(fa)}`, AP.enemies.filter(e => (e.faction || null) === fa && hit(e)))), ...facs.map(fa => group(`Ships · ${fac(fa)}`, AP.ships.filter(s => !s.part_of && (s.faction || null) === fa && hit(s))))].join('');
  return `<div class="ap-fpick" data-fpicker="${mode}">
    <p class="ap-rollbar"><input type="search" data-fk="fpq" value="${esc(mem('fpq'))}" placeholder="Search enemies and ships" aria-label="Search enemies and ships">
      <select data-fk="fpsel" aria-label="Enemy or ship">${opts || '<option value="">Nothing by that name</option>'}</select>
      ${numIn('fpn', 'How many', 1, 1)}<button type="button" class="btn small" data-fdo="fpadd">Add to the list</button></p>
    <details class="ap-fown" ${open(`own.${mode}`)}><summary>Or make up your own enemy</summary><p class="ap-rollbar">
      <input data-fk="own.name" value="${esc(mem('own.name'))}" placeholder="Name" aria-label="Name">${numIn('own.hp', 'Health', 10, 1)}${numIn('own.armor', 'Armor', 0)}
      ${numIn('own.vig', 'Vigor', 1)}${numIn('own.gra', 'Grace', 1)}${numIn('own.min', 'Mind', 1)}${numIn('own.tec', 'Tech', 1)}
      <label class="ap-fsmall">Damage <input data-fk="own.dmg" value="${esc(mem('own.dmg', 'd6'))}" placeholder="d8+2" style="width:5em"></label>
      <label class="ap-fsmall">Difficulty <select data-fk="own.diff">${Object.entries(DIFF).map(([k, n]) => `<option value="${k}" ${mem('own.diff', 'easy') === k ? 'selected' : ''}>${n} (${expOf(k)} EXP)</option>`).join('')}</select></label>
      <label class="ap-fsmall"><input type="checkbox" data-fk="own.ship" ${mem('own.ship') ? 'checked' : ''}> a ship</label><button type="button" class="btn small" data-fdo="fpown">Add to the list</button></p>
      <p class="hint">Its difficulty decides the EXP and the loot dice, as for the book’s enemies.</p></details>
    ${PICKS.length ? `<ul class="ap-fplist">${PICKS.map((p, i) => `<li>${p.n} × ${esc(pickName(p))} <button type="button" data-fdo="fpdel" data-i="${i}" aria-label="Take ${esc(pickName(p))} off the list">×</button></li>`).join('')}</ul>` : ''}
    <p class="ap-rollbar"><button type="button" class="btn ${mode === 'add' ? 'small' : 'primary'}" ${mode === 'add' ? 'data-fadd' : 'data-fpick'}>${mode === 'add' ? 'Add them to the fight' : 'Start the fight'}</button><span class="hint">${PICKS.length ? '' : 'Pick one and press it, or add several to the list first.'}</span></p></div>`;
}
const picked = box => { if (!PICKS.length) { const id = box?.querySelector('[data-fk="fpsel"]')?.value; if (id) PICKS = [{ ref: id, n: num(mem('fpn', 1), 1, 12) }]; } const out = PICKS.flatMap(p => Array(p.n).fill(p.ref)); PICKS = []; return out; };

// ------------------------------------------------------------------ the panel
const chip = (x, s, n, can) => { const st = get('statuses', s), nm = st?.name || stName(s);
  return `<span class="ap-fchip"><details><summary aria-label="${esc(nm)}, ${n} turn${n === 1 ? '' : 's'}: what it does">${esc(nm)} <b>${s === 'immunity' && x.immHit ? '∞' : n}</b></summary>${st?.text ? `<span class="ap-fchiptext">${md(st.text).replace(/<\/?p>/g, '')}</span>` : ''}</details>${can ? `<button type="button" data-fdo="st" data-id="${x.id}" data-s="${s}" data-n="-1" aria-label="${esc(nm)}: one turn less">−</button>` : ''}</span>`; };
const bar = x => `<span class="ap-fbar" aria-hidden="true"><i style="width:${Math.round(100 * Math.max(0, x.hp) / Math.max(1, x.max))}%"></i></span>`;
function pic(x) {
  const a = x.ref ? art('token', x.ref) || (x.of ? art('token', x.of) : null) : null, e = data(x);
  if (a) return img(a, 'ap-ftok', '');
  const fa = e?.faction ? art('faction', e.faction) : null; if (fa) return img(fa, 'ap-ftok fac', '');
  return `<span class="ap-ftok none" aria-hidden="true">${esc((x.name || '?').trim()[0] || '?')}</span>`;
}
const energyOf = t => Number(/(\d+)\s+Energy/i.exec(t || '')?.[1]) || 0;
const costWords = o => Object.entries(o || {}).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${WORD[k] || k[0].toUpperCase() + k.slice(1)}`).join(' + ');
const skKey = (who, role, k) => `${String(who).slice(0, 24)}.${role}.${k}`.replace(/[^A-Za-z0-9_:-]/g, '-');
const skillsOf = (c, roleId) => { const r = get('roles', roleId); if (!r?.skills?.length) return []; const known = c?.skills?.length ? c.skills : null; return r.skills.map((s, k) => ({ s, k, r })).filter(o => !known || known.includes(o.s.name)); };
const help = (title, body) => `<details class="ap-fhelp"><summary>${title}</summary>${body}</details>`;
/** Whose sheet pays (Energy, Scraps, Hyperdrive): a sheet this person may change. */
function payerBox(v, k = 'payer') {
  const list = crewOf(v).filter(c => mayEdit(c.id)); if (!list.length) return '';
  const pick = mem(k, (list.find(c => ownSheet(c.id)) || list[0]).id);
  return `<label class="ap-fsmall">Costs paid by <select data-fk="${k}">${list.map(c => `<option value="${c.id}" ${c.id === pick ? 'selected' : ''}>${esc(c.name || 'A Spacefarer')} (${Number(c.energy) || 0} Energy, ${Number(c.scraps) || 0} Scraps, ${Number(c.hyper) || 0} Hyperdrive)</option>`).join('')}</select></label>`;
}
const skillBtn = (f, o, who, by, name) => { const used = f.usedSk?.[skKey(who, o.r.id, o.k)], cw = costWords(o.s.cost);
  return `<button type="button" class="btn small" data-fdo="skill" data-role="${o.r.id}" data-k="${o.k}" data-who="${esc(who)}" ${by ? `data-by="${by}"` : ''} data-name="${esc(name)}" ${used ? 'disabled' : ''} aria-label="${esc(`${name}: ${o.s.name}${cw ? `, ${cw}` : ''}${used ? ', used this fight' : ''}`)}">${esc(o.s.name)}${cw ? ` <small>${esc(cw)}</small>` : ''}${used ? ' <small>used</small>' : ''}</button>`; };
function pcTools(v, x, f) {
  const c = x.k === 'pc' ? sheet(v, x.ref) : null, role = get('roles', c?.role || x.role), stats = c ? allStats(c) : x.stats || {};
  const them = f.list.filter(y => !ours(y) && up(y) && !isShip(y) && (y.board || '') === (x.board || '')), tk = `tgt.${x.id}`, tgt = mem(tk, them[0]?.id || ''), pals = f.list.filter(y => ours(y) && up(y) && !isShip(y));
  const weapons = c ? (c.weapons || []).filter(w => w.id || w.name).map((w, i) => ({ i, g: get('gear', w.id), name: w.name || get('gear', w.id)?.name, mods: w.mods })) : (role?.gear || []).map((id, i) => ({ i, g: get('gear', id), name: get('gear', id)?.name })).filter(w => w.g?.dmg);
  const hacks = c ? (c.memory || []).map(id => get('gear', id)).filter(g => g && (g.kind === 'hack' || g.kind === 'master')) : [];
  const cyber = c ? (c.cyber || []).map(id => get('gear', id)).filter(g => g && /\b(?:Main|Side) Action,\s*\d+\s+Energy/i.test(g.text || '')) : [];
  const drones = c ? (c.memory || []).map(id => get('gear', id)).filter(g => g?.kind === 'drone') : [];
  const items = c ? (c.inv || []).map((it, i) => ({ i, g: get('gear', it.id), name: it.name || get('gear', it.id)?.name || it.id, n: it.n })).filter(it => it.n > 0 && (!it.g || ['item', 'narco'].includes(it.g.kind))) : [];
  const dmgOf = g => (g?.dmg ? String(g.dmg).replace(/\bArmor\b/i, `Armor ${x.armor || 0}`).replace(/\b(VIG|GRA|MIN|TEC)\b/g, s => `${s} ${stats[STAT[s]] || 0}`) : '');
  const skills = skillsOf(c, role?.id), hy = c && Number(c.hyper) > 0, silenced = x.st?.silence > 0, br = x.st?.breach > 0;
  return `<div class="ap-ftools">
    <p class="ap-rollbar"><label class="ap-fsmall">Target <select data-fk="${tk}">${them.map(y => `<option value="${y.id}" ${y.id === tgt ? 'selected' : ''}>${esc(y.name)}</option>`).join('')}${pals.length ? `<optgroup label="Your side (healing, help)">${pals.map(y => `<option value="${y.id}" ${y.id === tgt ? 'selected' : ''}>${esc(y.name)}</option>`).join('')}</optgroup>` : ''}</select></label>
      <label class="ap-fsmall">Flat bonus + <input type="number" data-fk="plus.${x.id}" value="${esc(mem(`plus.${x.id}`, 0))}" style="width:3.2em"></label>
      ${hy ? `<label class="ap-fsmall"><input type="checkbox" data-fk="hyp.${x.id}" ${mem(`hyp.${x.id}`) ? 'checked' : ''}> Spend 1 Hyperdrive: highest damage, or no Energy</label>` : ''}</p>
    <p class="ap-rollbar ap-fweap">${weapons.map(w => `<button type="button" class="btn small primary" data-fdo="attack" data-by="${x.id}" data-w="${w.i}">${esc(w.name || 'Weapon')} <small>${esc(dmgOf(w.g) || '?')}</small></button>`).join('') || '<span class="hint">No weapon with damage on the sheet.</span>'}
      ${hacks.map(g => `<button type="button" class="btn small" data-fdo="hack" data-by="${x.id}" data-g="${g.id}">${esc(g.name)}${energyOf(g.req) ? ` <small>${energyOf(g.req)} Energy</small>` : ''}</button>`).join('')}
      ${silenced ? '' : cyber.map(g => `<button type="button" class="btn small" data-fdo="cyber" data-by="${x.id}" data-g="${g.id}">${esc(g.name)} <small>${g.dmg ? `${esc(dmgOf(g))}, ` : ''}${energyOf(g.text)} Energy</small></button>`).join('')}</p>
    ${drones.length ? `<p class="ap-rollbar">${br ? '<span class="hint">Breached: no drones.</span>' : drones.map(g => (x.drones || []).includes(g.id) ? droneAbilities(g).map((a, k) => `<button type="button" class="btn small" data-fdo="drone" data-by="${x.id}" data-g="${g.id}" data-k="${k}">${esc(g.name)}: ${esc(a.name)} <small>${a.cost} Energy</small></button>`).join('') : `<button type="button" class="btn small" data-fdo="deploy" data-by="${x.id}" data-g="${g.id}">Deploy ${esc(g.name)}</button>`).join('')}</p>` : ''}
    ${items.length ? `<p class="ap-rollbar"><label class="ap-fsmall">Item <select data-fk="item.${x.id}">${items.map(it => `<option value="${it.i}" ${String(it.i) === String(mem(`item.${x.id}`)) ? 'selected' : ''}>${esc(it.name)}${it.n > 1 ? ` ×${it.n}` : ''}</option>`).join('')}</select></label><button type="button" class="btn small" data-fdo="item" data-by="${x.id}">Use it</button></p>` : ''}
    ${skills.length ? `<p class="ap-rollbar"><span class="ap-fsmall">${esc(role.name)} skills</span>${skills.map(o => skillBtn(f, o, x.id, x.id, x.name)).join('')}</p>` : ''}
    <p class="ap-rollbar"><input data-fk="note.${x.id}" value="${esc(mem(`note.${x.id}`))}" placeholder="Anything else you do" aria-label="What ${esc(x.name)} does"><button type="button" class="btn small" data-fdo="note" data-by="${x.id}">Log it</button>${x.k === 'pc' && !x.sym ? `<button type="button" class="btn small" data-fdo="escape" data-by="${x.id}">Escape</button>` : ''}</p>
    ${help('What these do', `<p>A weapon’s damage is rolled for you; the target’s Armor comes off. A hack is a Mind Challenge Roll against the target first. Energy, Hyperdrive and items come off ${c ? `${esc(c.name || 'the')}’s sheet` : 'the sheet'} when you press them.</p>${x.k === 'pc' ? `<p>${x.sym ? 'An Abyssal Scar: this Spacefarer can never escape.' : 'Escape: a Grace Challenge Roll against the toughest enemy. On a success the whole crew gets out.'}</p>` : ''}${[...weapons.map(w => w.g), ...hacks, ...cyber, ...drones].filter(Boolean).map(g => `<p><b>${esc(g.name)}</b> ${md(g.text || '').replace(/<\/?p>/g, '')}</p>`).join('')}${skills.map(o => `<p><b>${esc(o.s.name)}</b> ${md(o.s.text || '').replace(/<\/?p>/g, '')}</p>`).join('')}`)}</div>`;
}
function shipTools(v, x, f) {
  const them = f.list.filter(y => !ours(y) && up(y) && isShip(y)), tgt = mem(`tgt.${x.id}`, them[0]?.id || ''), mods = (x.mods || []).map(id => get('gear', id)).filter(g => g && ['weapons', 'systems'].includes(g.slot));
  const free = (x.dice || []).filter(y => !y.used).length, crew = crewOf(v), c = diceCount(x), aboard = aboardOf(crew, v.d.ship || {}), canPay = crew.some(p => mayEdit(p.id));
  const fuelLeft = Number(v.d.ship?.fuel ?? 20) - (f.fuel || 0), boost = f.freeBoost ? 0 : boostCost(), noEsc = (f.sym || []).includes(f.pilot), crits = them.filter(isCrit).filter(y => y.k === 'ship');
  const dieBtns = (y, i) => (y.used ? '' : `${x.rr > 0 ? `<button type="button" data-fdo="reroll" data-src="free" data-i="${i}" aria-label="Reroll the ${y.v} (the Engines’ free reroll)">↻</button>` : ''}${canPay ? `<button type="button" data-fdo="reroll" data-src="hyper" data-i="${i}" aria-label="Reroll the ${y.v} for 1 Hyperdrive">H</button>` : ''}`);
  const skills = aboard.flatMap(p => skillsOf(p.pc ? crew.find(cc => cc.id === p.id) : null, p.role).map(o => ({ ...o, p }))).filter(o => !DODGE.test(o.s.text || ''));
  return `<div class="ap-ftools">
    <p class="ap-rollbar"><span class="ap-fsmall">Action Dice</span>${(x.dice || []).map((y, i) => `<span class="ap-fdie ${y.used ? 'used' : ''}">${y.v}${dieBtns(y, i)}</span>`).join('') || '<span class="hint">none rolled yet</span>'}
      ${x.dice?.length ? '' : `<button type="button" class="btn small" data-fdo="dice">Roll ${c.n} Action Dice</button>`}
      <span class="ap-fsmall">Next roll <button type="button" class="btn tiny" data-fdo="adj" data-by="-1" aria-label="One die fewer next roll">−</button><b>${x.adj > 0 ? '+' : ''}${x.adj || 0}</b><button type="button" class="btn tiny" data-fdo="adj" data-by="1" aria-label="One die more next roll">+</button></span></p>
    <p class="hint ap-fsmall">${c.base} from the Engines${c.first ? `, +${c.first} first turn` : ''}${c.crit ? `, +${c.crit} in critical condition` : ''}${c.fight ? `, +${c.fight} from training or skills` : ''}.${x.rr > 0 ? ` ↻: ${x.rr} free reroll${x.rr === 1 ? '' : 's'} left this turn.` : ''}${canPay ? ' H: reroll a die for 1 Hyperdrive.' : ''}</p>
    <p class="ap-rollbar"><label class="ap-fsmall">Target <select data-fk="tgt.${x.id}">${them.map(y => `<option value="${y.id}" ${y.id === tgt ? 'selected' : ''}>${esc(y.name)}</option>`).join('')}</select></label>
      <label class="ap-fsmall">+ damage each attack <input type="number" data-fk="plusship" value="${x.plus || 0}" min="0" style="width:3.2em"></label>${x.dbl ? '<span class="ap-ftag">next attack doubled</span>' : ''}${x.next ? `<span class="ap-ftag">next attack +${x.next}</span>` : ''}${payerBox(v)}</p>
    <div class="ap-fmods">${mods.map(g => { const fitsAny = (x.dice || []).map((y, i) => [y, i]).filter(([y]) => !y.used && dieFits(g, y.v)), once = /once per turn/i.test(g.text) && x.once?.[g.id];
      return `<div class="ap-fmod ${fitsAny.length && !once ? 'can' : ''}">${img(art('module', g.id), 'ap-fmodpic', '')}<div><b>${esc(g.name)}</b>${g.req ? ` <span class="ap-req">${esc(String(g.req).replace(/^Action Die\s*/i, ''))}</span>` : ''}<small>${esc(g.text)}</small>
        <span class="ap-rollbar">${once ? '<span class="hint">used this turn</span>' : fitsAny.map(([y, i]) => `<button type="button" class="btn tiny primary" data-fdo="mod" data-g="${g.id}" data-i="${i}" aria-label="${esc(g.name)}: spend the ${y.v}">Spend the ${y.v}</button>`).join('')}</span></div></div>`; }).join('') || '<p class="hint">No Weapons or Systems modules on the ship.</p>'}</div>
    <p class="ap-rollbar">${free && !x.once?.repair ? (x.dice || []).map((y, i) => (y.used ? '' : `<button type="button" class="btn small" data-fdo="repair" data-i="${i}">Repair with the ${y.v} <small>${repairCost()} Scraps</small></button>`)).join('') : x.once?.repair ? '<span class="hint">Repaired this turn.</span>' : ''}</p>
    <p class="ap-rollbar ap-fesc">${noEsc ? '<span class="hint">The pilot can never escape (an Abyssal Scar): pick another pilot.</span>' : `${free >= 2 && !f.flag?.boostOnly ? `<button type="button" class="btn small" data-fdo="sescape" ${x.pinNow ? 'disabled' : ''}>Escape <small>2 dice</small></button>` : ''}<button type="button" class="btn small" data-fdo="boost" ${boost > fuelLeft ? 'disabled' : ''}>Boost Escape <small>${boost ? `${boost} Fuel` : 'no Fuel'}</small></button>`}
      ${aboard.length ? `<label class="ap-fsmall">Pilot <select data-fk="pilot" data-fdo-change="pilot">${aboard.map(p => `<option value="${esc(p.id)}" data-gra="${p.stats?.gra || 0}" ${p.id === f.pilot ? 'selected' : ''}>${esc(p.name)} (Grace ${p.stats?.gra || 0})</option>`).join('')}</select></label>` : ''}</p>
    ${skills.length ? `<p class="ap-rollbar ap-fcrew"><span class="ap-fsmall">The crew’s skills</span>${skills.map(o => skillBtn(f, o, o.p.id, '', o.p.name)).join('')}</p>` : ''}
    ${x.boardOk && crits.length ? `<div class="ap-fboard"><p class="ap-rollbar"><label class="ap-fsmall">Board <select data-fk="bship">${crits.map(y => `<option value="${y.id}">${esc(y.name)}</option>`).join('')}</select></label>${crew.map(p => `<label class="ap-fsmall"><input type="checkbox" data-fk="bpc.${p.id}" ${mem(`bpc.${p.id}`) ? 'checked' : ''}> ${esc(p.name || 'A Spacefarer')}</label>`).join('')}<button type="button" class="btn small primary" data-fdo="board">Board it</button></p></div>` : ''}
    ${help('What these do', `<p>Each module takes a die with the number shown on it. Escape: 2 dice, and the pilot’s Grace Challenge Roll against the toughest ship’s Actions${/\breroll\b[^.]*\bescap/i.test(rolesText(f)) ? ' (the Pilot rerolls a failed try once)' : ''}. Boost Escape: no roll, ${boost ? `${boost} Fuel come off when the fight ends` : 'no Fuel needed'}${f.flag?.boostOnly ? ' (the only way out of this fight)' : ''}. Repair: once a turn, one die and ${repairCost()} Scraps for ${/d10\s*\+\s*TEC/i.test(rolesText(f)) ? 'd10' : 'd6'} + Tech Hull. Shields stop one whole hit each.</p>${skills.map(o => `<p><b>${esc(o.s.name)}</b> (${esc(o.p.name)}) ${md(o.s.text || '').replace(/<\/?p>/g, '')}</p>`).join('')}`)}</div>`;
}
const statLine = (x, e) => { const s = x.own?.stats || e?.stats || x.stats; if (!s || isShip(x)) return ''; return `<p class="ap-fstats">${Object.entries(SNAME).map(([k, n]) => `<span>${n.slice(0, 3).toUpperCase()} <b>${Number(s[k]) || 0}</b></span>`).join('')}<span>Armor <b>${x.armor || 0}</b></span><span>Health <b>${x.max}</b></span></p>`; };
function card(v, f, x, i, runs, gm, done) {
  const now = i === f.turn && !done, e = data(x), me = meId(), mineRow = x.k === 'pc' && cloud.get(x.ref)?.owner === me, enemyCtl = runs || !gm, side = ours(x);
  const link = e && x.ref ? `<a href="#/ap/${x.k === 'ship' ? 's' : 'e'}/${x.of || x.ref}">${esc(x.name)}</a>` : esc(x.name), diff = diffOf(x), turnTag = x.k === 'myship' || mineRow ? 'Your turn' : x.k === 'crew' ? 'The crew’s turn' : 'Their turn';
  const st = Object.entries(x.st || {}).filter(([, n]) => n > 0), canSt = !done;
  const life = `${bar(x)}<b class="ap-fhp">${x.hp}/${x.max}</b> <span class="ap-fsmall">${isShip(x) ? `Hull${isCrit(x) ? ' (critical)' : ''}` : 'Health'}</span>${!isShip(x) ? ` · <span class="ap-fsmall">Armor ${x.st?.shock > 0 ? '0 (Shocked)' : x.armor || 0}</span>` : ''}
    ${isShip(x) ? ` · <span class="ap-fsmall">Shields</span> ${canSt ? `<button type="button" class="btn tiny" data-fdo="sh" data-id="${x.id}" data-by="-1" aria-label="${esc(x.name)}: one Shield less">−</button>` : ''}<b>${x.sh || 0}</b>${canSt ? `<button type="button" class="btn tiny" data-fdo="sh" data-id="${x.id}" data-by="1" aria-label="${esc(x.name)}: one Shield more">+</button>` : ''}` : ''}
    ${x.k === 'ship' ? ` · <span class="ap-fsmall">${x.acts || 1} Action${(x.acts || 1) === 1 ? '' : 's'}${x.adj ? ` (${x.adj > 0 ? '+' : ''}${x.adj} next turn)` : ''}</span>` : ''}`;
  const moves = e?.moves?.length ? `<details class="ap-fmoves" ${open(`mv.${x.id}`)}><summary>Moves${e.skill ? ` · ${esc(e.skill.name)}` : ''}</summary>${e.skill ? `<p><b>${esc(e.skill.name)}</b> ${md(e.skill.text).replace(/<\/?p>/g, '')}</p>` : ''}<ol>${e.moves.map(m => `<li><b>${esc(m.roll)}</b> ${esc(m.name || '')} <small>${md(m.text).replace(/<\/?p>/g, '')}</small></li>`).join('')}</ol></details>` : '';
  const stunned = i === f.turn && x.skip;
  const acting = done || stunned ? '' : x.k === 'pc' || x.k === 'crew' ? pcTools(v, x, f) : x.k === 'myship' ? shipTools(v, x, f) : '';
  const tools = done ? '' : stunned ? `<p class="hint">${esc(x.name)} is Stunned and skips this turn.</p>` : !up(x) ? '' : acting ? (now ? acting : `<details class="ap-fact" ${open(`act.${x.id}`)}><summary>Act now (out of turn)</summary>${acting}</details>`) : e && enemyCtl ? `<p class="ap-rollbar"><button type="button" class="btn small ${now ? 'primary' : ''}" data-fdo="move" data-id="${x.id}">${now ? 'Roll its move again' : 'Roll a move'}</button></p>` : '';
  const ctl = enemyCtl || side;
  const more = done ? '' : `<details class="ap-fmore" ${open(`more.${x.id}`)}><summary aria-label="More for ${esc(x.name)}: conditions, beaten, leaves">More</summary><p class="ap-rollbar">${ctl && (x.k === 'foe' || x.k === 'ship') ? `<button type="button" class="btn tiny" data-fdo="beaten" data-id="${x.id}">Beaten</button><button type="button" class="btn tiny" data-fdo="ally" data-id="${x.id}">${x.ally ? 'Make it an enemy' : 'On our side'}</button>` : ''}
    ${ctl ? `<button type="button" class="btn tiny" data-fdo="gone" data-id="${x.id}">${x.gone ? 'Back in the fight' : 'Leaves the fight'}</button>` : ''}
    <label class="ap-fsmall">Condition <select data-fk="sts.${x.id}">${(AP.statuses.length ? AP.statuses.map(s => s.id) : STATUS).map(s => `<option value="${s}" ${mem(`sts.${x.id}`) === s ? 'selected' : ''}>${esc(get('statuses', s)?.name || s)}</option>`).join('')}</select></label><label class="ap-fsmall">Turns <input type="number" data-fk="stn.${x.id}" min="1" max="20" value="${esc(mem(`stn.${x.id}`, 1))}" style="width:3em"></label><button type="button" class="btn tiny" data-fdo="st" data-id="${x.id}">Add the condition</button>
    ${ctl ? `<label class="ap-fsmall">Max <input type="number" data-fk="max.${x.id}" value="${x.max}" min="1" style="width:3.5em"></label><button type="button" class="btn tiny" data-fdo="max" data-id="${x.id}">Set the max</button>` : ''}</p></details>`;
  const label = `${x.name}${diff ? `, ${DIFF[diff]}` : ''}: ${x.hp} of ${x.max} ${isShip(x) ? 'Hull' : 'Health'}${now ? `, ${turnTag.toLowerCase()}` : ''}${x.hp <= 0 ? (side ? ', down' : ', beaten') : ''}`;
  return `<li class="ap-fc k-${x.k}${now ? ' now' : ''}${up(x) ? '' : ' out'}${x.ally ? ' ally' : ''}${mineRow ? ' mine' : ''}" data-row="${x.id}" aria-label="${esc(label)}">
    <div class="ap-fc-pic">${pic(x)}<span class="ap-init">${x.init ?? ''}</span></div>
    <div class="ap-fc-main"><p class="ap-fc-head"><b>${link}</b>${diff ? ` <span class="ap-ftag d-${diff}">${DIFF[diff]}</span>` : ''}${x.ally ? ' <span class="ap-ftag ally">ally</span>' : ''}${mineRow ? ' <span class="ap-ftag ally">you</span>' : ''}${now ? ` <span class="ap-ftag now">${turnTag}</span>` : ''}${x.gone ? ' <span class="ap-ftag">left</span>' : x.hp <= 0 ? ` <span class="ap-ftag">${side ? 'down' : 'beaten'}</span>` : ''}${x.join > f.round ? ' <span class="ap-ftag">joins next round</span>' : ''}${x.cap ? ' <span class="ap-ftag">captain</span>' : ''}</p>
      <p class="ap-fc-life">${life}</p>${statLine(x, e)}
      ${st.length ? `<p class="ap-fc-st">${st.map(([s, n]) => chip(x, s, n, canSt)).join('')}</p>` : ''}
      ${!done ? `<div class="ap-fc-dmg"><label class="ap-fsmall">Amount <input type="number" min="0" max="999" data-fk="n.${x.id}" value="${esc(mem(`n.${x.id}`))}" placeholder="0"></label><button type="button" class="btn tiny bad" data-fdo="hit" data-id="${x.id}" aria-label="Hit ${esc(x.name)}">Hit</button><button type="button" class="btn tiny good" data-fdo="heal" data-id="${x.id}" aria-label="Heal ${esc(x.name)}">Heal</button><label class="ap-fsmall"><input type="checkbox" data-fk="pierce.${x.id}" ${mem(`pierce.${x.id}`) ? 'checked' : ''}> ignore ${isShip(x) ? 'Shields' : 'Armor'}</label>${more}</div>` : ''}
      ${moves || tools ? `<div class="ap-fc-bot">${moves}${tools}</div>` : ''}</div></li>`;
}
/** The loot rolled for a beaten enemy, with a "Take it" for each part that gives something. */
function lootBox(v, f, l, li) {
  const can = crewOf(v).filter(c => mayEdit(c.id));
  const parts = l.steps.map((st, si) => { const row = get('tables', st.table)?.rows?.[st.at], e = row ? EF.rowOffers(row).plain : null, k = `${li}-${si}`, took = f.taken?.[k];
    if (!row || EF.isEmpty(e)) return ''; const words = EF.effectText(e);
    return `<li>${esc(row.name || words)}${row.name && words ? ` <small>${esc(words)}</small>` : ''} ${took ? `<span class="ap-ftag ally">${esc(took === 'taken' ? 'taken' : `taken by ${took}`)}</span>` : can.length ? `<button type="button" class="btn tiny primary" data-fdo="takeloot" data-k="${k}">Take it</button>` : ''}</li>`; }).filter(Boolean);
  return `<div class="ap-floot"><h4>Loot from ${esc(l.name)}</h4>${l.steps.length ? chainHtml(l.steps) : '<p class="hint">No loot table for it.</p>'}${parts.length ? `<ul class="ap-ftake">${parts.join('')}</ul>${can.length ? payerBox(v, 'lootto').replace('Costs paid by', 'It goes to') : ''}` : ''}</div>`;
}
function winBox(v, f, runs, s) {
  const crew = crewOf(v), n = crew.length, mode = f.exp?.mode || 'split', each = mode === 'all' ? s.exp : Math.floor(s.exp / Math.max(1, n)), rest = mode === 'all' ? 0 : s.exp - each * n, given = f.exp?.given || {};
  if (f.sim) return `<div class="ap-fwin"><h3>Won the Combat Sim!</h3><p>Only a simulation: no EXP, no loot, and Health and Energy go back to what they were when it ends.</p>${endBox(f, runs)}</div>`;
  return `<div class="ap-fwin"><h3>Won!</h3><ul class="ap-funits">${s.units.map(u => `<li>${esc(u.name)} <span class="ap-ftag d-${u.diff}">${DIFF[u.diff] || '?'}</span> ${u.beaten ? `<b>+${u.exp} EXP</b>` : '<small>left, not beaten: no EXP</small>'}</li>`).join('')}</ul>
    <p><b>${s.exp} EXP</b> for the crew.${n > 1 ? ` <label class="ap-fsmall">Share <select data-fk="expmode" data-fdo-change="expmode" ${runs ? '' : 'disabled'}><option value="split" ${mode === 'split' ? 'selected' : ''}>Split it: ${Math.floor(s.exp / n)} each</option><option value="all" ${mode === 'all' ? 'selected' : ''}>Everyone gets all ${s.exp}</option></select></label>` : ''}${rest ? ` <small>${rest} left over: give it to someone by hand.</small>` : ''}</p>
    ${n ? `<ul class="ap-fgiven">${crew.map(c => `<li>${esc(c.name)}: ${given[c.id] !== undefined ? `+${given[c.id]} added to the sheet ✓` : f.exp?.shared ? `+${f.exp.each} waiting (it’s added when they open the voyage, or add it on the sheet)` : `+${each}`}</li>`).join('')}</ul>` : '<p class="hint">No Spacefarer is aboard: add the EXP on a sheet by hand.</p>'}
    <p class="ap-rollbar">${runs && n && !f.exp?.shared ? '<button type="button" class="btn primary" data-fdo="share">Share the EXP</button>' : ''}${(runs || v.d.mode !== 'gm') && s.units.some(u => u.beaten && !(f.looted || []).includes(u.key)) ? '<button type="button" class="btn" data-fdo="loot">Roll the loot</button>' : ''}</p>
    ${(f.loot || []).map((l, li) => lootBox(v, f, l, li)).join('')}${endBox(f, runs)}</div>`;
}
/** "End the fight", asked inline first, with what's still waiting. */
const endBox = (f, runs) => (runs ? `<p class="ap-rollbar"><button type="button" class="btn" data-fask="end">End the fight</button></p><div class="ap-fask" data-fasked="end" hidden><p><b>End the fight for everyone?</b>${f.pend?.length ? ` ${f.pend.length} effect${f.pend.length === 1 ? ' is' : 's are'} still waiting under “To apply” and won’t be put on.` : ''} It can’t be undone.</p><p class="ap-rollbar"><button type="button" class="btn primary" data-fdo="end">Yes, end it</button><button type="button" class="btn" data-fback>Back</button></p></div>` : '');
/** Buttons whose act is on the way to the runner: "sending…". */
function markBusy(html, v) {
  let ops = []; try { ops = (TB.waiting?.(v) || []).map(a => a.d?.op).filter(o => o?.op === 'fight'); } catch { ops = []; } if (!ops.length) return html;
  const keys = ['p', 'i', 'id', 'g', 'by', 'k', 'role', 'who'];
  return html.replace(/<button([^>]*?)data-fdo="([a-z]+)"([^>]*)>/g, (all, a, op, b) => {
    const attrs = `${a} ${b}`, get1 = k => new RegExp(`data-${k}="([^"]*)"`).exec(attrs)?.[1];
    const hit = ops.some(o => o.do === op && keys.every(k => { const mine = get1(k); return mine === undefined || o[k] === undefined || String(o[k]) === mine; }));
    return hit ? `<button${a}data-fdo="${op}"${b} disabled aria-busy="true">` : all;
  });
}
/** The fight, for the voyage page. runs: this person runs the voyage (their clicks save; everyone else's are sent to them). */
export function fightPanel(v, runs) {
  const f = v.d.fight; if (!f?.list) return '';
  setTimeout(() => fightSync(v), 0);
  const gm = v.d.mode === 'gm', now = f.list[f.turn], s = state(f), me = meId(), mine = now?.k === 'pc' && cloud.get(now.ref)?.owner === me, done = s.won || s.fled || s.lost, ctl = runs || !gm;
  const dodges = f.space ? aboardOf(crewOf(v), v.d.ship || {}).flatMap(p => skillsOf(p.pc ? crewOf(v).find(c => c.id === p.id) : null, p.role).filter(o => DODGE.test(o.s.text || '') && !f.usedSk?.[skKey(p.id, o.r.id, o.k)]).map(o => ({ ...o, p }))) : [], ms = myShip(f);
  const pend = (f.pend || []).map(p => `<li>${esc(rowOf(f, p.from)?.name || '')}: ${esc(pendWords(f, p))}
      ${ctl ? `<button type="button" class="btn tiny primary" data-fdo="apply" data-p="${p.id}">Apply</button><button type="button" class="btn tiny" data-fdo="drop" data-p="${p.id}">Skip it</button>` : ''}${p.kind === 'dmg' && ms && p.to.includes(ms.id) ? dodges.map(o => `<button type="button" class="btn tiny" data-fdo="skill" data-role="${o.r.id}" data-k="${o.k}" data-who="${esc(o.p.id)}" data-name="${esc(o.p.name)}" data-p="${p.id}">Dodge: ${esc(o.s.name)} <small>${esc(costWords(o.s.cost))}</small></button>`).join('') : ''}</li>`).join('');
  const scale = runs && !f.space && f.round === 1 && !done && get('rules', 'multiplayer-combat') ? `<label class="ap-fsmall ap-fscale"><input type="checkbox" data-fk="scale" data-fdo-change="scale" ${f.scaled ? 'checked' : ''}> Scale the enemies for ${f.list.filter(y => y.k === 'pc' && !y.gone).length} players (the book’s guide)</label>` : '';
  const waits = (f.pend || []).length;
  const html = `<div class="ap-panel ap-fight${f.space ? ' space' : ''}"><h2>${f.sim ? 'Combat Sim' : f.space ? 'Space battle' : 'Fight'} <small>round ${f.round}${now && !done ? ` · ${esc(now.name)}’s turn` : ''}</small></h2>
    ${f.sim ? '<p class="hint">A Combat Sim: nobody dies, nothing is won or used up, and Health and Energy go back when it ends.</p>' : ''}
    ${mine && !done ? '<p class="ap-fyour">It’s your turn: attack, use something, or Escape, then press <b>Next turn</b>.</p>' : ''}
    <details class="ap-fhow" ${open('how')}><summary>How a turn works</summary>${f.space ? '<p>Your ship rolls its Action Dice at the start of its turn. Spend each die on a module that takes that number (shown on each module), escape with 2 dice, or repair with 1. Each Shield stops one whole hit. Enemy ships roll a move for each of their Actions. Everyone aboard can use their role’s skills from the ship’s card.</p>' : '<p>On your turn: one Main action (a weapon attack, a hack, cybertech or Escape) and one Side action (an item, a drone), or two Side actions. Hits always land: roll the damage, the target’s Armor comes off. Enemies roll a d10 on their move list and go for the next of you in the turn order.</p>'}<p>Damage and conditions waiting under “To apply” are only put on when someone presses Apply, so a dodge or a resisted move can be skipped. Conditions count down at the start of each one’s own turn.</p></details>
    ${s.won ? winBox(v, f, runs, s) : s.fled ? `<div class="ap-fwin"><h3>You got away.</h3><p>${f.boost ? (f.boostFuel ?? boostCost()) ? `Boost Escape: ${f.boostFuel ?? boostCost()} Fuel come off when the fight ends. ` : 'Boost Escape, no Fuel needed. ' : ''}${f.space ? 'Shields go back to 0. ' : ''}The hex you flee from stays unexplored.</p>${endBox(f, runs)}</div>` : s.lost ? `<div class="ap-fwin lost"><h3>The crew is down.</h3><p>${f.sim ? 'Only a simulation: no scars.' : `Roll for an Abyssal Scar${scarTable() ? ` on ${md(`[[t:${scarTable().id}]]`).replace(/<\/?p>/g, '')}` : ''}.${f.space && f.list.some(y => y.k === 'myship') ? ' Contraband in the Cargo Hold and on the sheets is lost when it ends.' : ''}`}</p>${endBox(f, runs)}</div>` : ''}
    <ol class="ap-fcards" aria-label="Who is in the fight, in turn order">${f.list.map((x, i) => card(v, f, x, i, runs, gm, done)).join('')}</ol>
    ${pend ? `<div class="ap-fpend"><h3>To apply</h3><ul>${pend}</ul>${ctl && waits > 1 ? '<button type="button" class="btn small" data-fdo="applyall">Apply them all</button>' : ''}</div>` : ''}
    ${!done ? `<div class="ap-fask" data-fasked="next" hidden><p><b>${waits} effect${waits === 1 ? ' is' : 's are'} still waiting under “To apply”.</b></p><p class="ap-rollbar"><button type="button" class="btn primary" data-fdo="next" data-then="apply">Apply them, then next turn</button><button type="button" class="btn" data-fdo="next" data-then="keep">Keep them waiting, next turn</button><button type="button" class="btn" data-fback>Back</button></p></div>
      <p class="ap-rollbar ap-fnext"><button type="button" class="btn primary" ${waits ? 'data-fask="next"' : 'data-fdo="next"'}>Next turn</button>${f.round === 1 && !f.first && ctl ? '<button type="button" class="btn small" data-fdo="first">Crew moves first</button>' : ''}
      <span class="ap-froll"><label class="ap-fsmall">Dice <input data-fk="roll" value="${esc(mem('roll', '2d6'))}" style="width:5em"></label><button type="button" class="btn small" data-fdo="roll">Roll</button></span>${runs ? '<button type="button" class="btn small" data-fask="end">End the fight</button>' : ''}</p>
      ${runs ? `<div class="ap-fask" data-fasked="end" hidden><p><b>End the fight for everyone?</b> Nobody has won yet${waits ? `, and ${waits} effect${waits === 1 ? ' is' : 's are'} still waiting under “To apply”` : ''}. It can’t be undone.</p><p class="ap-rollbar"><button type="button" class="btn primary" data-fdo="end">Yes, end it</button><button type="button" class="btn" data-fback>Back</button></p></div>` : ''}
      ${scale}${runs ? `<details class="ap-fadd" ${open('add')}><summary>Add an enemy or ship</summary>${fightPicker('add')}</details>` : ''}` : ''}
    <ol class="ap-flog" reversed aria-label="Fight log">${[...f.log].reverse().map(l => `<li>${md(l).replace(/<\/?p>/g, '')}</li>`).join('')}</ol></div>`;
  return markBusy(html, v);
}

// ------------------------------------------------------------------ the buttons
let TAP = { k: '', t: 0 };
/** The fight's buttons (and the picker's), for the voyage page. put saves the voyage (the runner); act sends a crew member's request. */
export function fightEvents(root, id, { put, act } = {}) {
  ACT = act || null;
  const voyage = () => book.get(id);
  const send = op => { const v = voyage(); if (!v) return false; if (book.mine(v)) { if (!v.d.fight?.list) return false; const f = fightAct(v.d.fight, op, v, { runner: true, crew: crewOf(v) }); if (f) put({ fight: f }); return false; } (act || (o => TB.sendAct(v, o)))({ op: 'fight', ...op }); return true; };
  const myName = () => cloud.who()?.me?.name || '';
  const bad = t => { CR.toast?.(t, true); };
  root.addEventListener('input', e => { const k = e.target.dataset?.fk; if (!k) return; MEM[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; if (k === 'fpq') { const box = e.target.closest('[data-fpicker]'); const sel = box?.querySelector('[data-fk="fpsel"]'); if (sel) { const q = e.target.value.toLowerCase(); let first = null; for (const o of sel.querySelectorAll('option')) { const show = !q || o.textContent.toLowerCase().includes(q); o.hidden = !show; if (show && !first) first = o; } for (const g of sel.querySelectorAll('optgroup')) g.hidden = ![...g.children].some(o => !o.hidden); if (first) { sel.value = first.value; MEM.fpsel = first.value; } } } });
  root.addEventListener('change', e => {
    const t = e.target, k = t.dataset?.fk; if (!k) return; MEM[k] = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.fdoChange === 'expmode') send({ do: 'expmode', mode: t.value });
    if (t.dataset.fdoChange === 'pilot') { const o = t.selectedOptions[0]; send({ do: 'pilot', ch: t.value, gra: Number(o?.dataset.gra) || 0, name: o?.textContent.replace(/\s*\(.*$/, '') || '' }); }
    if (t.dataset.fdoChange === 'scale') send({ do: 'scale', on: t.checked });
    if (k === 'plusship') send({ do: 'plus', n: Number(t.value) || 0 });
  });
  root.addEventListener('click', e => {
    const sm = e.target.closest('summary'), dt = sm?.parentElement; if (dt?.dataset?.fo) MEM[`open.${dt.dataset.fo}`] = !dt.open;
    const b = e.target.closest('button'); if (!b || !root.contains(b) || b.disabled) return; const x = b.dataset, v = voyage(); if (!v) return;
    if (x.fask !== undefined) { const box = root.querySelector(`[data-fasked="${x.fask}"]`); if (box) { for (const o of root.querySelectorAll('[data-fasked]')) o.hidden = o !== box; box.hidden = false; box.querySelector('button')?.focus(); } return; }
    if (x.fback !== undefined) { const box = b.closest('[data-fasked]'); if (box) box.hidden = true; return; }
    const tap = `${x.fdo || ''}|${x.id || ''}|${x.i || ''}|${x.p || ''}|${x.g || ''}|${x.k || ''}|${x.by || ''}`, nowT = Date.now(); if (x.fdo && !['sh', 'adj', 'st'].includes(x.fdo) && TAP.k === tap && nowT - TAP.t < 700) return; TAP = { k: tap, t: nowT };
    const busy = sent => { if (sent) { b.disabled = true; b.setAttribute('aria-busy', 'true'); } };
    const go = op => busy(send(op));
    if (x.fpick !== undefined || x.fadd !== undefined) { const refs = picked(b.closest('[data-fpicker]')); if (!refs.length) return; if (x.fadd !== undefined) return go({ do: 'add', refs }); if (book.mine(v)) startFight(id, refs, { put, crew: crewOf(v) }); else go({ do: 'start', refs }); return; }
    const op = x.fdo; if (!op) return; const f = v.d.fight;
    if (op === 'fpadd') { const ref = b.closest('[data-fpicker]')?.querySelector('[data-fk="fpsel"]')?.value; if (ref) PICKS.push({ ref, n: num(mem('fpn', 1), 1, 12) }); MEM.fpq = ''; return rerender(root, b); }
    if (op === 'fpown') { const o = { name: mem('own.name') || 'An enemy', hp: mem('own.hp', 10), armor: mem('own.armor', 0), vig: mem('own.vig', 1), gra: mem('own.gra', 1), min: mem('own.min', 1), tec: mem('own.tec', 1), dmg: mem('own.dmg', 'd6'), diff: mem('own.diff', 'easy'), ship: !!mem('own.ship') }; PICKS.push({ ref: o, n: 1 }); return rerender(root, b); }
    if (op === 'fpdel') { PICKS.splice(Number(x.i), 1); return rerender(root, b); }
    if (!f?.list) return;
    const val = k => mem(k, root.querySelector(`[data-fk="${k}"]`)?.value ?? '');
    const payer = () => val('payer') || (crewOf(v).find(c => ownSheet(c.id)) || crewOf(v).find(c => mayEdit(c.id)))?.id || '';
    if (op === 'hit' || op === 'heal') { go({ do: op, id: x.id, n: Number(val(`n.${x.id}`)) || 0, pierce: !!mem(`pierce.${x.id}`), name: myName() }); MEM[`n.${x.id}`] = ''; return; }
    if (op === 'st') { if (x.s) return go({ do: 'st', id: x.id, s: x.s, n: Number(x.n) || -1 }); const s = val(`sts.${x.id}`) || STATUS[0]; return go({ do: 'st', id: x.id, s, n: Number(val(`stn.${x.id}`)) || 1 }); }
    if (op === 'max') return go({ do: 'max', id: x.id, n: Number(val(`max.${x.id}`)) || 1 });
    if (op === 'next') { for (const o of root.querySelectorAll('[data-fasked]')) o.hidden = true; return go({ do: 'next', then: x.then || 'keep', name: myName() }); }
    if (['first', 'applyall', 'dice', 'boost', 'sescape', 'loot'].includes(op)) return go({ do: op, name: myName() });
    if (['beaten', 'gone', 'ally', 'move'].includes(op)) return go({ do: op, id: x.id });
    if (op === 'sh') return go({ do: 'sh', id: x.id, by: Number(x.by) });
    if (op === 'apply' || op === 'drop') return go({ do: op, p: x.p, name: myName() });
    if (op === 'adj') return go({ do: 'adj', by: Number(x.by) });
    if (op === 'reroll') { if (x.src === 'hyper') { const r = payFrom(payer(), { hyper: 1 }); if (r.why) return bad(r.why); return go({ do: 'reroll', i: Number(x.i), src: 'hyper', paid: r.name || 'a sheet', name: myName() }); } return go({ do: 'reroll', i: Number(x.i), src: 'free', name: myName() }); }
    if (op === 'roll') return go({ do: 'roll', dice: val('roll') || '2d6', name: myName() });
    const me = myShip(f);
    if (op === 'mod') return go({ do: 'mod', mod: x.g, i: Number(x.i), tgt: val(`tgt.${me?.id}`) });
    if (op === 'repair') { const r = payFrom(payer(), { scraps: repairCost() }); if (r.why) return bad(r.why); return go({ do: 'repair', i: Number(x.i), tec: me?.stats?.tec || 0, paid: r.name, name: myName() }); }
    if (op === 'board') { const pcs = crewOf(v).filter(c => mem(`bpc.${c.id}`)).map(c => c.id); if (!pcs.length) return bad('Tick who boards it.'); return go({ do: 'board', ship: val('bship'), pcs }); }
    if (op === 'takeloot') return takeLoot(v, f, x.k, val('lootto'), put, go, bad);
    const by = rowOf(f, x.by || ''), c = by?.k === 'pc' ? sheet(v, by.ref) : null, stats = c ? allStats(c) : by?.stats || {};
    if (op === 'skill') { const r = get('roles', x.role), s = r?.skills?.[Number(x.k)]; if (!s) return; const cost = { energy: Number(s.cost?.energy) || 0, scraps: Number(s.cost?.scraps) || 0 }, who = crewOf(v).find(cc => cc.id === x.who);
      const sh = who || c, st = sh ? allStats(sh) : get('roles', r.id)?.stats || {}; let paid = '';
      if (cost.energy || cost.scraps) { const pr = payFrom(sh && mayEdit(sh.id) ? sh.id : payer(), cost); if (pr.why) return bad(pr.why); paid = pr.text; }
      return go({ do: 'skill', role: r.id, k: Number(x.k), who: x.who, by: x.by || '', name: x.name || myName(), stats: st, tgt: by ? val(`tgt.${by.id}`) : '', p: x.p || '', paid }); }
    if (op === 'escape' && by) return go({ do: 'escape', by: by.id });
    if (op === 'note' && by) { const t = val(`note.${by.id}`); if (!t.trim()) return; MEM[`note.${by.id}`] = ''; return go({ do: 'note', by: by.id, text: t }); }
    if (!by) { if (op === 'share' && book.mine(v)) return share(v, f, send); if (op === 'end' && book.mine(v)) return endFight(v, put); return; }
    const hyp = !!mem(`hyp.${by.id}`), base = { by: by.id, tgt: val(`tgt.${by.id}`), plus: Number(val(`plus.${by.id}`)) || 0, stats };
    const spend = energy => { if (!c) return { text: '' }; if (hyp) { const r = payFrom(c.id, { hyper: 1 }); if (!r.why) MEM[`hyp.${by.id}`] = false; return r.why ? r : { text: '1 Hyperdrive instead of Energy', max: false }; } if (!energy) return { text: '' }; if (!mayEdit(c.id)) return { text: '' }; return payFrom(c.id, { energy }); };
    if (op === 'attack') { const w = c ? c.weapons[Number(x.w)] : null, g = c ? get('gear', w?.id) : get('gear', get('roles', by.role)?.gear?.[Number(x.w)]); if (!g?.dmg) return;
      let max = false; if (hyp && c) { const r = payFrom(c.id, { hyper: 1 }); if (r.why) return bad(r.why); max = true; MEM[`hyp.${by.id}`] = false; }
      return go({ do: 'attack', ...base, dice: String(g.dmg), label: w?.name || g.name, max }); }
    if (op === 'hack') { const g = get('gear', x.g); if (!g) return; const r = spend(energyOf(g.req || g.text)); if (r.why) return bad(r.why); return go({ do: 'hack', ...base, dice: g.dmg ? String(g.dmg) : '', label: g.name, text: g.text }); }
    if (op === 'cyber') { const g = get('gear', x.g); if (!g) return; const r = spend(energyOf(/\bAction,\s*([^:]*):/i.exec(g.text || '')?.[1] || g.text)); if (r.why) return bad(r.why);
      const after = String(g.text || '').split(/\bEnergy[^:]*:\s*/i).slice(1).join(' ') || g.text;
      if (g.dmg) return go({ do: 'attack', ...base, dice: String(g.dmg).replace(/\bArmor\b/i, String(by.armor || 0)), label: g.name });
      return go({ do: 'item', ...base, label: g.name, text: after }); }
    if (op === 'deploy') return go({ do: 'deploy', by: by.id, g: x.g });
    if (op === 'drone') { const g = get('gear', x.g), a = droneAbilities(g)[Number(x.k)]; if (!a) return; const r = spend(a.cost); if (r.why) return bad(r.why); return go({ do: 'drone', by: by.id, g: x.g, k: Number(x.k), tgt: base.tgt, stats, paid: r.text || '' }); }
    if (op === 'item' && c) { const i = Number(val(`item.${by.id}`) || 0), it = c.inv[i]; if (!it) return; const g = get('gear', it.id);
      if (mayEdit(c.id)) { const s = one(c.id); if (s) { const inv = s.inv.map((y, k) => (k === i ? { ...y, n: y.n - 1 } : y)).filter(y => y.n > 0); save({ ...s, inv }, cloud.get(c.id)?.owner); } }
      return go({ do: 'item', ...base, label: it.name || g?.name || it.id, text: g?.text || '' }); }
  });
}
function share(v, f, send) {
  const s = state(f), crew = crewOf(v), n = crew.length; if (!s.won || !n || f.sim) return; const each = f.exp?.mode === 'all' ? s.exp : Math.floor(s.exp / n), given = {};
  for (const c of crew) if (f.exp?.given?.[c.id] === undefined && mayEdit(c.id)) { const sh = one(c.id); if (sh) { save({ ...sh, exp: sh.exp + each }, cloud.get(c.id)?.owner); given[c.id] = each; } }
  send({ do: 'gave', given, each, total: s.exp });
}
/** Takes one part of the loot (only after a win): what it gives goes on the chosen sheet through applyEffect (which keeps the caps), ship things on the ship. */
function takeLoot(v, f, k, to, put, go, bad) {
  if (!state(f).won || f.sim) return bad('Loot can only be taken after a win.'); if (f.taken?.[k]) return;
  const [li, si] = String(k).split('-').map(Number), st = f.loot?.[li]?.steps?.[si], row = st ? get('tables', st.table)?.rows?.[st.at] : null; if (!row) return;
  const c = to && mayEdit(to) ? one(to) : null; if (!c) return bad('Pick whose sheet it goes to (one you can change).');
  const mine = book.mine(v), e = EF.rowOffers(row).plain, r = EF.applyEffect(e, { c, ship: mine ? { ...(v.d.ship || {}) } : null, rng: TEST || undefined });
  if (r.c) save(r.c, cloud.get(c.id)?.owner);
  if (mine && r.ship && JSON.stringify(r.ship) !== JSON.stringify(v.d.ship || {})) put({ ship: r.ship });
  if (r.missed?.length) bad(`Not added: ${r.missed.join(', ')}${mine ? '' : ' (the one who runs the voyage adds ship things)'}.`);
  go({ do: 'tookloot', k, who: c.name || 'Someone', text: `${row.name || ''}${r.text ? ` (${r.text})` : ''}`.trim() });
}
export const _end = (v, put) => endFight(v, put);
const rerender = (root, b) => { const box = b.closest('[data-fpicker]'); if (box) box.outerHTML = fightPicker(box.dataset.fpicker); };
/** Ends the fight: the journal says what happened, your ship's Hull goes back on the starship (Shields to 0), hired crew keep their Health,
 * Fuel spent (Boost Escape, skills) comes off, a lost space battle loses the contraband, and fleeing leaves the hex unexplored
 * (the ended fight carries unexplored: the hex's key). A Combat Sim changes nothing and puts Health and Energy back. */
export function endFight(v, put) {
  const f = structuredClone(v.d.fight), s = state(f), crew = crewOf(v), me = myShip(f), d = v.d, seen = readSeen();
  if (f.sim) { for (const x of f.list) if (x.k === 'pc' && mayEdit(x.ref)) { const c = one(x.ref); if (c && (c.hp !== x.h0 || c.energy !== x.e0)) save({ ...c, hp: x.h0 ?? c.hp, energy: x.e0 ?? c.energy }, cloud.get(x.ref)?.owner); }
    put({ fight: { ...f, on: false, won: s.won, fled: s.fled, pend: [] }, log: [...(d.log || []), { c: d.cycle || 0, s: d.s || 0, h: d.at || 0, text: `A Combat Sim ended${s.won ? ': won' : s.lost ? ': lost' : ''}. Health and Energy went back to what they were.`, at: Date.now() }].slice(-400) }); return; }
  for (const x of f.list) if (x.k === 'pc' && x.hv && mayEdit(x.ref)) { const c = one(x.ref), was = lastKnown(seen, f, x); if (c && c.hp !== x.hp && (was === undefined || c.hp === was)) save({ ...c, hp: Math.min(maxOf(c), x.hp) }, cloud.get(x.ref)?.owner); }
  const given = f.exp?.given || {}, lootNames = (f.loot || []).flatMap(l => l.steps.map(st => { const row = get('tables', st.table)?.rows?.[st.at]; return row?.name || row?.text || ''; })).filter(Boolean);
  const ship = { ...(d.ship || {}) }; let shipChanged = false; const fuel = (f.boost ? f.boostFuel ?? boostCost() : 0) + (f.fuel || 0), lost = [];
  if (me) { ship.hull = me.hp; ship.shields = 0; shipChanged = true; }
  if (fuel) { ship.fuel = Math.max(0, (ship.fuel ?? 20) - fuel); shipChanged = true; }
  if (s.lost && f.space) { const keep = (ship.cargo || []).filter(x => { const g = get('gear', x.id); if (illegal(g) || /contraband/i.test(x.name || '')) { lost.push(x.name || g?.name || x.id); return false; } return true; }); if (lost.length) { ship.cargo = keep; shipChanged = true; }
    for (const c of crew) if (mayEdit(c.id)) { const sh = one(c.id); if (!sh) continue; const r = dropContraband(sh); if (r.lost.length) { save(r.c, cloud.get(c.id)?.owner); lost.push(...r.lost.map(n => `${n} (${sh.name || 'a sheet'})`)); } } }
  for (const x of f.list) if (x.k === 'crew' && ship.crew?.[x.at]) { ship.crew = ship.crew.map((c, i) => (i === x.at ? { ...c, hp: x.hp } : c)); shipChanged = true; }
  const carry = f.flag ? { ...(f.carry || {}), [f.flag.id]: Object.fromEntries(f.list.filter(y => y.of === f.flag.id).map(y => [y.pi, y.hp])) } : f.carry;
  const text = [`A ${f.space ? 'space battle' : 'fight'} ended${s.won ? ': won' : s.fled ? ': the crew got away' : s.lost ? ': the crew went down' : ''}.`, `${s.units.map(u => `${u.name}${u.beaten ? ' (beaten)' : ''}`).join(', ')}.`,
    s.won && s.exp ? `${s.exp} EXP${crew.length ? `: ${crew.map(c => `${c.name} ${given[c.id] !== undefined ? `+${given[c.id]}` : 'still to add'}`).join(', ')}` : ' to add by hand'}.` : '',
    lootNames.length ? `Loot: ${lootNames.join(', ')}.` : s.won ? 'Loot not rolled.' : '', fuel ? `${fuel} Fuel spent${f.boost ? ' (Boost Escape' : ' ('}${f.fuel ? `${f.boost ? ', ' : ''}skills` : ''}).` : '', lost.length ? `Contraband lost: ${lost.join(', ')}.` : '', s.fled ? 'The hex stays unexplored.' : ''].filter(Boolean).join(' ');
  const doneKeys = s.won && f.key ? [...new Set([...(f.done || []), f.key])] : f.done || [];
  put({ fight: { ...f, on: false, won: s.won, fled: s.fled, done: doneKeys, pend: [], ...(carry ? { carry } : {}), ...(s.fled && f.key ? { unexplored: f.key } : {}), ...(s.lost && f.space ? { lostCargo: true } : {}) }, ...(shipChanged ? { ship } : {}), log: [...(d.log || []), { c: d.cycle || 0, s: d.s || 0, h: d.at || 0, text, at: Date.now() }].slice(-400) });
}
