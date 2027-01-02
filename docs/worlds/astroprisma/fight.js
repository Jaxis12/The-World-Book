// Fights in a voyage, on foot and in space. Kept on the voyage (d.fight), so the whole crew sees them live. Whoever runs the voyage
// saves them; anyone else's clicks go to the runner as acts ({ op: 'fight', do, ... }) and fightAct() applies them there.
// On foot every combatant rolls d10 + Grace once (ties: the higher base Grace, then a roll-off). In space the pilot makes a Grace
// Challenge Roll against the toughest enemy ship, which adds its Actions; enemy ships go in order of difficulty. An enemy rolls its
// d10 move list once per Action. Everything about the content (moves, modules, skills, loot, rule numbers) is read from AP at run time:
// nothing from the books is written here. Every die is rolled through dice.js, so dice typed in at the table work too.
import { esc } from '../../js/shared/text.js';
import { book } from '../../js/shared/saved.js';
import { cloud } from '../../js/shared/cloud.js';
import { AP, get, md, FACTIONS, STATS } from './data.js';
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
// Silenced: cybertech is off, so a Spacefarer's implant stat bonuses don't count
// A form an enemy's move puts on for some turns, where two of its stats trade places with two others: while it lasts, stat k reads another stat.
const swapK = (y, k) => (y?.form?.t > 0 && y.form.sw?.[k]) || k;
const rowStat = (y, k) => (k === 'armor' ? y?.armor || 0 : Number(y?.stats?.[swapK(y, k)] ?? (k === 'gra' ? y?.gra : 0)) || 0) + (Number(y?.buff?.[k]) || 0) + (k === 'armor' ? 0 : (Number(y?.turnBuff?.[k]) || 0) - (y?.st?.silence > 0 ? Number(y?.cyb?.[k]) || 0 : 0));
/** An enemy's stats now: its stat block, plus what it gained in this fight (its own moves, the encounter, a Wanted twist) and this turn's changes. */
const foeStats = x => { const b = data(x)?.stats || x.stats || {}; return { ...Object.fromEntries(Object.keys(SNAME).map(k => [k, (Number(b[swapK(x, k)]) || 0) + (Number(x.buff?.[k]) || 0) + (Number(x.turnBuff?.[k]) || 0)])), armor: x.armor || 0 }; };
const modText = mods => (mods || []).map(id => get('gear', id)?.text || '').join(' \n ');
/** The words that give a combatant its passive powers: your ship's modules, an enemy ship's skill (and its flagship's), an enemy's skill
 * (switched off while a Counterspell's Silence lasts). */
const skillText = x => (x.noSkill && x.st?.silence > 0 ? '' : x.k === 'myship' ? modText(x.mods) : x.k === 'ship' ? `${data(x)?.skill?.text || ''} \n ${x.of ? get('ships', x.of)?.skill?.text || '' : ''}` : x.k === 'foe' ? data(x)?.skill?.text || '' : '').replace(/\*\*/g, '');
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
const ENERGY_BACK = /\b(?:restores?|regains?|gets?\s+back)\s+(?:\d*d\d+|\d+)(?:\s*\+\s*(?:VIG|GRA|MIN|TEC))?\s+Energy\b/i;
const HEAL = /\b(?:heals?|restores?|regains?)\s+(\d*d\d+|\d+)(?:\s*([+×x*])\s*(VIG|GRA|MIN|TEC|\d+))?\s*(?:(?:HP|Hull|Health)\b|(?=[.;,]|$))/i;
const EQDMG = /\bdamage equal to (?:its|her|his|their|your)\s+(Armor|VIG|GRA|MIN|TEC)(?:\s*([x×*+])\s*(Armor|VIG|GRA|MIN|TEC|\d*d\d+|\d+))?/i;
const DOT = /\btakes?\s+(\d*d\d+|\d+)\s+damage\s+every\s+turn/i;
const SELF = /(?:^|[.;:,]\s*|\band\s+|\bgains?\s+|\bgets?\s+)\+(\d+)\s+(Armor|VIG|GRA|MIN|TEC)\b(?!\s+(?:for\s|on\s+(?:your|its|their)\s+next|damage))/gi;
const TARM = /\bgains?\s+(?:temporary\s+)?(?:Armor\s+equal\s+to\s+(?:its\s+|her\s+|his\s+)?(VIG|GRA|MIN|TEC|\d+)|(VIG|GRA|MIN|TEC|\d+)\s+(?:temporary\s+)?Armor)\s+for\s+(\d+|VIG|GRA|MIN|TEC)\s+turns?/i;
const WORDN = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const moveKey = s => String(s || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 40) || 'move';
const FORM = /\bFor\s+(\d+)\s+turns?,?\s+(?:his|her|its|their)\s+(VIG|GRA|MIN|TEC)\s+and\s+(VIG|GRA|MIN|TEC)\s+swap\s+with\s+(?:his|her|its|their)\s+(VIG|GRA|MIN|TEC)\s+and\s+(VIG|GRA|MIN|TEC)\b/i;
const STW = String.raw`(stun\w*|overheat\w*|shock\w*|breach\w*|silenc\w*)`;
const STRE = new RegExp(String.raw`\b${STW}(?:\s+(?:and|&)\s+${STW})?\s+(?:the\s+target\s+|the\s+enemy\s+|one\s+enemy\s+|an\s+enemy\s+|every\s+enemy\s+|all\s+enemies\s+|you\s+|it\s+|them\s+|target\s+)?for\s+(\d+|X|VIG|GRA|MIN|TEC)\s+turns?`, 'gi');
/** "d8 + TEC", "X", "d6 × GRA", "3d6" as a number: { t, s } (s says how it was made). X is the die already rolled. max: every die at its highest. */
export function amount(base, op, arg, n = 0, stats = {}, max = false) {
  const one = s => {
    if (/^x$/i.test(s)) return { t: n, s: String(n) };
    if (/d/i.test(s)) { if (max) { const [a, b] = String(s).toLowerCase().split('d'), t = (Number(a) || 1) * Number(b); return { t, s: `${s} at its highest = ${t}`, d: Number(b) }; } const r = R(s); return { t: r.total, s: `${s} → ${r.dice.join('+')}`, d: Number(r.dice[0]) || 0 }; }
    const k = STAT[String(s).toUpperCase()] || (/^armor$/i.test(s) ? 'armor' : ''); if (k) return { t: stats[k] || 0, s: `${k === 'armor' ? 'Armor' : s.toUpperCase()} ${stats[k] || 0}` };
    return { t: Number(s) || 0, s: String(s) };
  };
  // d: what the base die showed (a weapon mod's "if the base damage die shows 1 or 2")
  const a = one(base); if (!op) return a; const b = one(arg);
  return op === '+' ? { t: a.t + b.t, s: `${a.s} + ${b.s}`, d: a.d } : { t: a.t * b.t, s: `${a.s} × ${b.s}`, d: a.d };
}
/** A gear damage text ("d8 + TEC", "2d6 + VIG", "d6 × GRA") rolled with these stats, plus a flat bonus. max: the highest it can roll (Hyperdrive). */
export function calc(text, stats = {}, plus = 0, max = false) {
  const m = /^\s*(\d*d\d+|\d+)(?:\s*([+×x*])\s*(VIG|GRA|MIN|TEC|\d*d\d+|\d+))?(?:\s*([+-])\s*(\d+))?/i.exec(String(text || ''));
  if (!m) return null; const a = amount(m[1], m[2], m[3], 0, stats, max); let t = a.t, s = a.s;
  if (m[4]) { t += (m[4] === '-' ? -1 : 1) * Number(m[5]); s += ` ${m[4]} ${m[5]}`; }
  if (plus) { t += plus; s += ` ${plus < 0 ? '−' : '+'} ${Math.abs(plus)}`; }
  return { t: Math.max(0, t), s, d: a.d };
}
/** What a move or module text does, read from its words: damage, hits, healing, Shields, conditions, and the "next turn" effects. n = the die rolled. */
export function effect(text, n = 0, stats = {}) {
  const t = String(text || ''), fx = {}, m = DMG.exec(t), h = HEAL.exec(t), eq = EQDMG.exec(t), dot = DOT.exec(t);
  if (m && !(dot && dot.index <= m.index)) { fx.dmg = amount(m[1], m[2], m[3], n, stats); fx.hits = /\bX times\b/i.test(t) ? n : /\btwice\b(?![^.]*\bkeep)/i.test(t) ? 2 : Number(/\b(\d+) times\b/i.exec(t)?.[1]) || 1; }
  else if (eq) { fx.dmg = amount(eq[1], eq[2] && (eq[2] === '+' ? '+' : '×'), eq[3], n, stats); fx.hits = 1; }
  else { const sd = /\bdeals?\s+(VIG|GRA|MIN|TEC)\s+damage\b/i.exec(t); if (sd) { fx.dmg = amount(sd[1], null, null, n, stats); fx.hits = 1; } }
  if (dot) { fx.dot = dot[1]; fx.dotA = /\bevery turn,?\s+ignoring Armor/i.test(t); }
  // its own gains for the rest of the fight (+N Armor, +N to a stat or to all stats), and Armor that lasts a few turns
  const self = {}, add = (k, v) => { self[k] = (self[k] || 0) + v; };
  const all = /\+(\d+)\s+to\s+all\s+(?:(?:its|his|her|their)\s+)?stats/i.exec(t); if (all) for (const k of Object.keys(SNAME)) add(k, Number(all[1]));
  for (const s of t.matchAll(SELF)) add(/^armor$/i.test(s[2]) ? 'armor' : STAT[s[2].toUpperCase()], Number(s[1]));
  const ta = TARM.exec(t); if (ta) { fx.tarm = { n: amount(ta[1] || ta[2], null, null, n, stats).t, t: amount(ta[3], null, null, n, stats).t }; }
  if (Object.keys(self).length) fx.self = self;
  const ns = /\bhave\s+([+\-−]\d+)\s+(VIG|GRA|MIN|TEC)\s+on\s+(?:your|its|their)\s+next\s+turn/i.exec(t); if (ns) fx.nextStat = { s: STAT[ns[2].toUpperCase()], n: Number(ns[1].replace('−', '-')) };
  fx.noDirect = /\bcan[’']?t deal direct damage (?:on (?:your|its|their) )?next turn/i.test(t);
  const xt = /\btakes?\s+(one|two|three|\d+)\s+extra\s+turns?\s+after\s+this\s+one/i.exec(t); if (xt) fx.extraTurns = WORDN[xt[1].toLowerCase()] || Number(xt[1]) || 0;
  fx.scarOn = Number(/\bIf the die shows (\d+),\s*the target suffers an Abyssal Scar/i.exec(t)?.[1]) || 0;
  fx.breachOnly = /\bdamage to an? Breached (?:target|enemy)\b/i.test(t); fx.breachDbl = /\b(?:an? )?Breached (?:target|enemy) takes? double|\bBreached targets? take double/i.test(t);
  fx.stack = Number(/\+(\d+)\s+more\s+each\s+time\s+this\s+move\s+is\s+used\s+again/i.exec(t)?.[1]) || 0;
  if (h) fx.heal = amount(h[1], h[2], h[3], n, stats);
  const sh = /\bgains?\s+(\d+)\s+Shields?/i.exec(t); if (sh) fx.shield = Number(sh[1]);
  if (/\b(?:destroy|strip|remove)\w*\b[^.]*\bShields\b/i.test(t) && !sh) fx.strip = true;
  fx.sts = [];
  for (const s of t.matchAll(STRE)) { const k = amount(s[3], null, null, n, stats).t; for (const w of [s[1], s[2]].filter(Boolean)) { const id = stId(w); if (id && k > 0) fx.sts.push({ s: id, n: k }); } }
  const im = /\bImmune\s+for\s+(\d+|X|VIG|GRA|MIN|TEC)\s+turns?/i.exec(t); if (im) fx.imm = amount(im[1], null, null, n, stats).t; else if (/\bis\s+Immune\s+(?:this turn|until the start of (?:the|its|your) next turn)/i.test(t)) fx.imm = 1;
  fx.immHit = /\bbecomes?\s+Immune\s+until\s+(?:it|you)\s+deals?\s+direct\s+damage/i.test(t);
  fx.st = fx.sts[0] || (fx.imm ? { s: 'immunity', n: fx.imm } : undefined);
  fx.ignS = /ignor\w*\s+(?:\w+\s+(?:or|and)\s+)?Shields/i.test(t); fx.ignA = /ignor\w*\s+Armor/i.test(fx.dotA ? t.replace(/\bevery turn,?\s+ignoring Armor/ig, '') : t);      // a poison's 'every turn, ignoring Armor' is about its ticks, not the hit
  fx.all = /\b(?:every|all)\s+(?:of\s+you\b|(?:\w+\s+){0,2}?(?:ships?|enem\w*|targets?|crew|allies)\b)/i.test(t) && !/\b(?:every|all)\s+compartments?\b/i.test(t);
  fx.dblNext = /\bnext attack\b[^.]*\bdouble damage/i.test(t); fx.dblTurn = /\bdouble damage next turn/i.test(t); fx.dblAll = /\bevery compartment deals double damage this turn/i.test(t);
  fx.plusAll = Number(/\bevery compartment deals \+(\d+) damage next turn/i.exec(t)?.[1]) || 0;
  fx.more = /\b(?:gets?|has|gains?)\s+(?:one|an|1)\s+extra\s+Actions?\b[^.]*\bnext turn|\bmoves twice on its next turn/i.test(t) ? 1 : 0;
  const jam = /\b(\d+)\s+Action Dic?e\s+less\b|(?:^|\s)-(\d+)\s+Action Dic?e\b/i.exec(t); if (jam) fx.jam = Number(jam[1] || jam[2]);
  const only = /\bonly\s+(\d+)\s+Action Dic?e\s+next turn/i.exec(t); if (only) fx.jamTo = Number(only[1]);
  fx.low = /\btreat its highest Action Die as a 1\b/i.test(t);
  fx.skip = /\bskips?\s+(?:its|their|your)\s+next\s+turn/i.test(t);
  fx.pin = /\bcan'?t escape on (?:its|your|their) next turn/i.test(t);
  const wk = /\bdeals?\s+[-−](\d+)\s+damage\s+(?:on\s+)?(?:your|its|their)?\s*next\s+turn/i.exec(t); if (wk) fx.weak = Number(wk[1]);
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
export const illegal = g => !!g && (/contraband/i.test(`${g.id || ''} ${g.name || ''}`) || /^\s*(?:illegal|contraband)\b|\bis contraband\b/i.test(g.text || ''));      // the same everywhere: also what the market calls contraband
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
    // "A Medusa [[s:a]] … is surrounded by 3 [[s:b]]. **Fight the ambush**: … **Join the attack**: fight the Medusa ship": the option that names
    // a faction's ship fights that ship; the other fights the rest, with that ship on the crew's side ({ ref, ally: true })
    const own = {}; let fac = '';
    for (const m of parts[0].matchAll(/(\b[A-Z][\w.]*)|\[\[[es]:([a-z0-9-]+)(?:\|[^\]]+)?\]\]/g)) { if (m[1]) { fac = words.has(fk(m[1])) ? fk(m[1]) : ''; continue; } if (m[2] && row.fight.includes(m[2])) { if (fac) (own[fac] ||= []).push(m[2]); fac = ''; } }
    const named = labels.map(l => { const w = fk(/\bfight\s+the\s+([A-Z][\w.]*)\s+(?:ship|starship|ships|fighters?)\b/i.exec(l.rest)?.[1]); return w && own[w] ? own[w] : null; });
    if (named.filter(Boolean).length === 1) { const theirs = named.find(Boolean), rest = counted.filter(id => !theirs.includes(id));
      if (rest.length) return labels.map((l, i) => (named[i] ? { label: l.label, refs: [...named[i]] } : { label: l.label, refs: [...rest, ...theirs.map(ref => ({ ref, ally: true }))] })); }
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
    // { ref, ally: true }: that enemy or ship fights on the crew's side (fightChoices: the ship you came to save)
    if (r && typeof r === 'object' && typeof r.ref === 'string') { const rows = foeRows([r.ref]); for (const y of rows) { if (r.ally) y.ally = true; out.push(y); } continue; }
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
  return { id: uid(), k: 'pc', ref: c.id, name: c.name || 'A Spacefarer', hp, h0: hp, e0: Number(c.energy) || 0, max: maxOf(c), armor: armorOf(c), gra: allStats(c).gra, stats: allStats(c), cyb: safe(() => CR.statBonus(c), {}) || {}, role: c.role || '',
    ...(m.symbiote ? { sym: 1 } : {}), ...(m.wound ? { wound: 1 } : {}), ...(heart ? { heart: Number(heart) } : {}), ...(/roll the Player die twice/i.test(cy) ? { esc2: 1 } : {}), ...(/\bEscape\b[^.]*\bonly\s+a\s+Side\s+Action/i.test(cy) ? { escSide: 1 } : {}),
    st: Object.fromEntries(Object.entries(c.status || {}).filter(([, n]) => n > 0)) }; };
const crewRow = (c, i) => { const r = get('roles', c.role); return { id: uid(), k: 'crew', at: i, role: c.role, name: c.name || r?.name || 'Crew', hp: c.hp ?? 20, max: 20, armor: 0, gra: r?.stats?.gra || 0, stats: r?.stats || {}, st: {} }; };
const byInit = (a, b) => b.init - a.init || b.gra - a.gra || b.off - a.off;
const alive = c => !!c && (!c.state || c.state === 'alive');
/** Who is aboard for a space battle: the Spacefarers and the hired or recruited crew, with their stats. */
const aboardOf = (crew, ship) => [...crew.map(c => ({ id: c.id, name: c.name || 'A Spacefarer', role: c.role || '', stats: allStats(c), pc: true })), ...(ship.crew || []).map((c, i) => ({ id: `npc:${i}`, name: c.name || get('roles', c.role)?.name || 'Crew', role: c.role || '', stats: get('roles', c.role)?.stats || {} }))];
const isPilot = p => /\bpilot\b/i.test(get('roles', p.role)?.name || '') || /\bescap\w*\s+space\b/i.test(get('roles', p.role)?.passive || '');
/** The Settlement's Combat Sim service, and the VIG it gives for the next real fight against that enemy (read from its text; 0 without one). */
const simSvc = () => (AP.services || []).find(s => /combat[- ]sim/i.test(`${s.id} ${s.name}`));
export const simVig = () => Number(/\+(\d+)\s+VIG\b/i.exec(simSvc()?.text || '')?.[1]) || 0;
const simKey = ref => `simvig-${String(ref)}`.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 40);
/** What the place a fight starts in says about its enemies, read from the words of the rows it came from: the hex's rolled rows and the
 * roll results the crew took there (a result that says how many to fight), the Cybersphere tile the crew stands on, and an open
 * Wanted contract's twist. { mods: [{ ids, hp, armor, stats, imm, text }], keep: { id: n }, cyber, crewStun, foeFirst, noEsc, noEscWhy, noWeap,
 * gaunt: { order: [{ id, serum }], hp, energy } } (gaunt: "fight in order", one opponent at a time, with a prize and a rest after each win). */
export function fightContext(v, refs, key) {
  const d = v?.d || {}, ids = new Set((refs || []).filter(r => typeof r === 'string')), out = { mods: [], keep: {} }, rowFor = st => get('tables', st?.table)?.rows?.[st?.at];
  const hits = row => (row?.fight || []).some(id => ids.has(id));
  const read = (text, only, twist) => {
    for (const s0 of String(text || '').replace(/\*\*/g, '').split(/(?<=[.!?])\s+/)) {
      const s = (twist ? s0 : s0.split(/[;:,]?\s*\b(?:win|loot|reward|success|failure)\b/i)[0]).trim(); if (!s) continue;
      if (!twist && (/^(?:win|loot|reward|if you win|on a win|success|failure)\b/i.test(s) || !/\[\[[es]:|\beach\b|\benem|\bit starts|\bthey (?:have|start)|\bstarts? with/i.test(s))) continue;
      const m = { ids: only, text: s.replace(/\[\[[a-z]:([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (a, id, l) => l || get('enemies', id)?.name || get('ships', id)?.name || id) }, st = {};
      const hp = /\+(\d+)\s*(?:HP|Health|Hull)\b/i.exec(s); if (hp) m.hp = Number(hp[1]);
      const ar = /\+(\d+)\s+Armor\b/i.exec(s); if (ar) m.armor = Number(ar[1]);
      const al = /\+(\d+)\s+to\s+all\s+stats/i.exec(s); if (al) for (const k of Object.keys(SNAME)) st[k] = Number(al[1]);
      for (const x of s.matchAll(/\+(\d+)\s+(VIG|GRA|MIN|TEC)\b/gi)) st[STAT[x[2].toUpperCase()]] = (st[STAT[x[2].toUpperCase()]] || 0) + Number(x[1]);
      if (Object.keys(st).length) m.stats = st;
      if (twist) { const im = /\bThey are Immune for (\d+) turns?/i.exec(s); if (im) m.imm = Number(im[1]); const cs = /\bYou are Stunned for (\d+) turns?/i.exec(s); if (cs) out.crewStun = Number(cs[1]);
        if (/\bThey move first\b/i.test(s)) out.foeFirst = true; if (/\bcan'?t escape the fight\b/i.test(s)) { out.noEsc = true; out.noEscWhy = 'the Wanted twist'; } }
      if (m.hp || m.armor || m.stats || m.imm) out.mods.push(m);
    }
  };
  // logged into the Cybersphere: a fight there is a Cybersphere fight
  const cy = d.cyber; if (cy?.net && cy.at) { out.cyber = true; const r = cy.show && rowFor(cy.show); if (r && hits(r)) read(r.text, r.fight); }
  const sec = safe(() => book.get(`gm${v.id}`)?.d?.hexes?.[key], null), e = d.hexes?.[key]?.steps ? d.hexes[key] : sec || d.hexes?.[key];
  // what a row's words say about the whole fight: one opponent at a time (with prizes and a rest between), no weapons, no escape
  const whole = row => { const t = String(row?.text || '').replace(/\*\*/g, '');
    if (/\bfight\s+(?:them\s+)?(?:in\s+order|one\s+at\s+a\s+time)\b/i.test(t)) { const order = [...t.matchAll(/\[\[e:([a-z0-9-]+)(?:\|[^\]]*)?\]\]\s*(?:\(([^)]*)\))?/gi)].filter(m => ids.has(m[1])).map(m => ({ id: m[1], serum: Number(/(\d+)\s+Serum/i.exec(m[2] || '')?.[1]) || 0 }));
      const rest = /\brestored\s+after\s+each\b|\bafter\s+each\s+win\b/i.exec(t), head = rest ? t.slice(Math.max(0, rest.index - 80), rest.index) : '';
      if (order.length > 1) out.gaunt = { order: order.slice(0, 8), hp: !!rest && /\bHealth\b/i.test(head), energy: !!rest && /\bEnergy\b/i.test(head) }; }
    for (const s of t.split(/(?<=[.!?])\s+/)) { if (!/\[\[[es]:/.test(s) || ![...s.matchAll(/\[\[[es]:([a-z0-9-]+)/gi)].some(m => ids.has(m[1]))) continue;
      if (/\bwithout\s+(?:your\s+)?weapons\b/i.test(s)) out.noWeap = true;
      if (/\bescap\w*\s+is\s+hopeless\b|\bno\s+escape\b|\bcan'?t\s+(?:be\s+)?escaped?\b/i.test(s)) { out.noEsc = true; out.noEscWhy = 'the encounter says escaping is hopeless'; } } };
  (e?.steps || []).forEach((st, i) => { const row = rowFor(st); if (!row || !hits(row)) return; read(row.text, row.fight); whole(row);
    const kinds = [...new Set(row.fight || [])]; if (kinds.length !== 1) return;
    safe(() => EF.rowOffers(row).rolls, []).forEach((r2, j) => { const g = (d.gained || []).find(x => String(x).startsWith(`${key}:${i}:${e.at || 0}:r${j}=`)); if (!g) return;
      const won = /:\s*success\b/i.test(g), said = won ? r2.success : r2.failure, c = /\bfight\s+(?:the\s+other\s+|all\s+|only\s+)?(\d+|one|two|three|four|five|six)\b/i.exec(said || '');
      if (c) out.keep[kinds[0]] = { n: Number(c[1]) || WORDN[c[1].toLowerCase()] || 1, why: `${won ? 'success' : 'failure'}: ${said}` }; }); });
  const w = d.wanted?.open, tr = w ? get('tables', 'wanted-targets')?.rows?.[w.target] : null;
  if (tr && hits(tr)) for (const [tid, at] of Object.entries(w.rolls || {})) if (/twist/.test(tid)) { const r = get('tables', tid)?.rows?.[at]; if (r) read(r.text || r.name, tr.fight, true); }
  return out;
}
/** The Sixth Banner's standing benefits the site's own fight rolls can add (stored on the faction by banner.js: v.d.banner.results, each
 *  row's hook). Read here from the voyage data the way banner.js's standing() does (on once a hideout stands and isn't overrun; the
 *  level 9 result only once its Great Work is paid). { init, initName (turn order), sinit, sinitName (space turn order), alien,
 *  alienName (+damage against alien creatures) }; {} without them. */
export function bannerFight(v) {
  const out = {}; const b = safe(() => v?.d?.banner, null); if (!b?.founded || !Array.isArray(b.results)) return out;
  const locs = Array.isArray(b.locations) ? b.locations : [], here = locs.find(l => l?.kind === 'hideout' && (l.s || 0) === (v.d.s || 0));
  if (!locs.some(l => l?.kind === 'hideout') || here?.overrun) return out;
  for (const r of b.results) { if (!r || (r.level === 9 && !((Number(b.greatWork?.paid) || 0) >= 3))) continue; const row = get('tables', r.table)?.rows?.[r.at], h = row?.hook; if (!h || typeof h !== 'object') continue;
    const n = Number(h.plus) || 0, nm = String(row.name || 'your faction').slice(0, 40);
    if (h.when === 'turn-order' && n) { out.init = (out.init || 0) + n; out.initName = nm; }
    if (h.when === 'space-turn-order' && n) { out.sinit = (out.sinit || 0) + n; out.sinitName = nm; }
    if (h.when === 'fight' && h.vs === 'alien' && Number(h.damage)) { out.alien = (out.alien || 0) + Number(h.damage); out.alienName = nm; }
    if (h.when === 'always' && Number(h.cargo)) out.cargo = (out.cargo || 0) + Number(h.cargo);      // the Ark flagship: +2 Cargo Hold slots
    if (h.when === 'fight-won' && Number(h.gain?.exp)) out.winExp = { n: (out.winExp?.n || 0) + Number(h.gain.exp), diff: Array.isArray(h.diff) ? h.diff.map(String) : [], name: nm }; }
  return out;
}
/** The Cargo Hold's slots: 6, more with the crew's own faction's flagship (The Sixth Banner). */
export const cargoCap = v => CARGO + (Number(safe(() => bannerFight(v).cargo, 0)) || 0);
const alienOf = y => y?.k === 'foe' && (data(y)?.tags || []).includes('alien');
/** A new fight (not saved). refs: enemy or ship ids, or made-up enemies { name, hp, armor, vig, gra, min, tec, dmg, diff, ship }.
 * opts: { first, pilot, key, sim } (sim: a Combat Sim, where nobody dies and nothing is lost: Health and Energy go back, items aren't used up). */
export function newFight(v, refs, crew0 = [], opts = {}) {
  // a Combat Sim has no hex key of its own: only a key it was started with (a sidequest's) counts as won by it
  const key = opts.sim ? str(opts.key || '', 120) : opts.key ?? `${v.d.s || 0}:${v.d.at || 0}`, cx = opts.sim ? { mods: [], keep: {} } : fightContext(v, refs, key);
  let crew = (crew0 || []).filter(alive); const ship = v.d.ship || {}, prev = v.d.fight || {}, log = [];
  // a fight in the Cybersphere is the fight of the one logged in: the rest of the crew isn't in the network
  const netWho = cx.cyber ? v.d.cyber?.who : ''; if (netWho && crew.some(c => c.id === netWho) && crew.length > 1) { crew = crew.filter(c => c.id === netWho); log.push(`Only ${crew[0].name || 'the one logged in'} is in the network: the rest of the crew isn’t in this fight.`); }
  let foes = foeRows(refs); const space = foes.some(isShip), bnf = opts.sim ? {} : bannerFight(v);
  // on the crew's side from the start (before anyone's first move): opts.allies, ids of enemies in refs (the Sixth Banner's faction fighters)
  for (const a of (opts.allies || []).filter(r => typeof r === 'string')) { const y = [...foes].reverse().find(z => z.ref === a && !z.ally); if (y) y.ally = true; }
  // one opponent at a time (an encounter that says "fight in order"): the first now, the others wait their turn in the ring
  let queue = [];
  if (cx.gaunt && !space && !opts.sim) { const order = cx.gaunt.order.filter(o => foes.some(y => y.ref === o.id)); if (order.length > 1) {
    const first = foes.find(y => y.ref === order[0].id); first.prize = order[0].serum; queue = order.slice(1); const later = new Set(queue.map(o => o.id)); foes = foes.filter(y => y === first || !later.has(y.ref));
    log.push(`One at a time: ${order.map(o => `${get('enemies', o.id)?.name || o.id}${o.serum ? ` (${o.serum} Serum)` : ''}`).join(', then ')}${cx.gaunt.hp || cx.gaunt.energy ? `, with ${[cx.gaunt.hp && 'Health', cx.gaunt.energy && 'Energy'].filter(Boolean).join(' and ')} fully restored after each win` : ''}.`); } }
  for (const [id, k] of Object.entries(cx.keep)) { let left = k.n; const had = foes.filter(y => y.ref === id).length; foes = foes.filter(y => y.ref !== id || left-- > 0); if (had > k.n) log.push(`Only ${k.n} of the ${had} ${get('enemies', id)?.name || id}s fight (${k.why}).`); }
  for (const m of cx.mods) { const on = foes.filter(y => !m.ids || m.ids.includes(y.ref)); if (!on.length) continue;
    for (const y of on) { if (m.hp) { y.max += m.hp; y.hp += m.hp; } if (m.armor && !isShip(y)) y.armor = (y.armor || 0) + m.armor; if (m.stats) { y.buff = { ...(y.buff || {}) }; for (const [s, n] of Object.entries(m.stats)) { y.buff[s] = (y.buff[s] || 0) + n; if (s === 'gra' && !isShip(y)) y.gra = (y.gra || 0) + n; } } if (m.imm) y.st = { ...(y.st || {}), immunity: m.imm }; }
    log.push(`${[...new Set(on.map(y => y.name))].join(', ')}: ${m.text}`); }
  const f = { id: uid(), on: true, space, round: 1, turn: 0, list: [], log, pend: [], done: prev.done || [], key, first: !!opts.first, exp: { mode: 'split', given: {} }, loot: [],
    roles: [...new Set([...crew.map(c => c.role), ...(ship.crew || []).map(c => c.role)].filter(Boolean))], sym: crew.filter(c => marks(c).symbiote).map(c => c.id), ...(opts.sim ? { sim: true } : {}), ...(cx.cyber && !opts.sim ? { cyber: true } : {}), ...(cx.noEsc ? { noEsc: true, noEscWhy: cx.noEscWhy || 'this fight' } : {}),
    ...(cx.noWeap && !space ? { noWeap: true } : {}), ...(queue.length ? { queue, gaunt: { hp: !!cx.gaunt.hp, energy: !!cx.gaunt.energy } } : {}), ...(Object.keys(bnf).length ? { bn: bnf } : {}),
    ...(prev.carry ? { carry: prev.carry } : {}), ...(prev.pilotPicked ? { pilotPicked: true } : {}) };
  // a Combat Sim the real fight replaces: a won one still pays out (its EXP and VIG, on each Spacefarer's own page); an unfinished one counts for nothing
  if (prev.sim && !opts.sim && prev.list) { const ps = state(prev), won = prev.on ? ps.won : !!prev.won;
    if (won) { const r = prev.on ? simResult(prev) : { simExp: prev.simExp || {}, simVig: prev.simVig || {} }; f.simPay = { id: prev.id, rows: prev.list.filter(x => x.k === 'pc' && x.ref).map(x => ({ id: x.id, ref: x.ref })), ...r, paid: prev.simPaid || {} };
      if (prev.on) log.push(`The Combat Sim was won: its ${ps.exp} EXP${Object.keys(r.simVig).length ? ' and the VIG bonus' : ''} still go on the sheets.`); }
    else if (prev.on) log.push('The Combat Sim was left unfinished: nothing from it counts.'); }
  if (!f.simPay && prev.simPay) f.simPay = prev.simPay;
  // costs and loot the last fight booked on a sheet whose page hasn't taken them yet: still owed (each keeps its own record, so it's never paid twice)
  const owed = (prev.bill || []).filter(b => !b.done).map(b => ({ ...b, fid: b.fid || prev.id })).slice(-30); if (owed.length && prev.id) f.bill = owed;
  if (space) {
    const aboard = aboardOf(crew, ship), pilot = aboard.find(p => p.id === opts.pilot) || (prev.pilotPicked && aboard.find(p => p.id === prev.pilot)) || aboard.find(isPilot) || [...aboard].sort((a, b) => (b.stats?.gra || 0) - (a.stats?.gra || 0))[0], gra = pilot?.stats?.gra || 0;
    const best = Object.fromEntries(Object.keys(SNAME).map(k => [k, Math.max(0, ...aboard.map(p => p.stats?.[k] || 0))])), fl = opts.sim ? flightBonus([]) : flightBonus(crew), flag = flagOf(refs);
    const me = { id: uid(), k: 'myship', name: ship.name || 'Your ship', hp: ship.hull ?? 20, max: 20, armor: 0, gra, stats: best, sh: 0, mods: (ship.modules || []).slice(0, 6), dice: [], turns: 0, adj: 0, once: {}, uses: {}, plus: 0, st: {}, fx: { dice: fl.dice } };
    f.pilot = pilot?.id || '';
    if (fl.used.length) { f.svcUsed = fl.used; log.push(`Test Flight training counts in this battle: ${fl.names.join(', ')}${fl.dice ? ` (+${fl.dice} Action Di${fl.dice === 1 ? 'e' : 'ce'} every turn)` : ''}.`); }
    if (flag) { f.flag = flag;
      for (const x of foes.filter(y => y.of === flag.id)) { const c = prev.carry?.[flag.id]?.[x.pi]; if (c === undefined) continue; if (c <= 0) { x.hp = 0; x.wreck = true; } else x.hp = Math.min(x.max, c + flag.restore); }
      if (flag.restore && prev.carry?.[flag.id]) log.push(`Every active compartment restores ${flag.restore} Hull.`); }
    const theirs = foes.filter(y => !y.ally).map((x, i) => ({ ...x, off: -i })).sort((a, b) => (RANK[diffOf(b)] || 0) - (RANK[diffOf(a)] || 0) || b.off - a.off), top = theirs.find(y => !y.wreck) || theirs[0], pals = foes.filter(y => y.ally);
    // your ship keeps its own name, told apart from an enemy ship of the same design ("Duskwing" against "Duskwing")
    if (foes.some(y => (y.name || '') === me.name)) me.name = `Your ${me.name}`; me.base = me.name;
    let first = !!opts.first || !!flag?.first || fl.first;
    if (cx.foeFirst && !opts.first) { first = false; log.push('The enemy goes first (the Wanted twist).'); }
    else if (!first && top) { const bp = (bnf.init || 0) + (bnf.sinit || 0), bw = [bnf.init ? `${bnf.init} ${bnf.initName}` : '', bnf.sinit ? `${bnf.sinit} ${bnf.sinitName}` : ''].filter(Boolean).map(s => ` + ${s}`).join(''), c = ch(gra + bp, top.acts || 1, 'fail'); first = c.win;
      log.push(`Turn order: ${(pilot?.name || 'the pilot')} rolls d10 ${c.a} + Grace ${gra}${bw} = ${c.a + gra + bp} against ${(top.name)}’s d10 ${c.b} + ${top.acts || 1} Actions = ${c.b + (top.acts || 1)}: ${first ? 'your ship goes first' : 'the enemy goes first'}.`); }
    else log.push(`Your ship goes first${opts.first ? '' : flag?.first ? ' (a flagship fight)' : fl.first ? ' (Speed Race training)' : ''}.`);
    f.list = names(first ? [me, ...pals, ...theirs] : [...theirs, me, ...pals]);
    f.list.forEach((x, i) => { x.init = i + 1; if (x.k === 'ship') x.sh = startShields(data(x)?.skill?.text, i === 0); });
    me.sh = startShields(modText(me.mods), f.list[0] === me);
    for (const x of f.list) if (x.sh) log.push(`${(x.name)} starts with ${x.sh} Shield${x.sh > 1 ? 's' : ''}.`);
  } else {
    const pcs = crew.map(pcRow), list = [...foes, ...pcs];
    (ship.crew || []).forEach((c, i) => list.push(crewRow(c, i)));
    // a Combat Sim win: more VIG the next time that Spacefarer fights that kind of enemy for real (used up by this fight)
    if (!opts.sim) for (const x of pcs) { const c = crew.find(y => y.id === x.ref), got = [...new Set(foes.map(y => y.ref).filter(Boolean))].filter(r => Number(c?.svc?.[simKey(r)]) > 0);
      for (const r of got) { const n = Number(c.svc[simKey(r)]); x.simVs = { ...(x.simVs || {}), [r]: n }; x.simTag = `+${n} VIG against ${get('enemies', r)?.name || r} (Combat Sim)`; (f.simUsed ||= []).push({ ch: c.id, key: simKey(r) }); log.push(`${x.name}: +${n} VIG against ${get('enemies', r)?.name || r} only (won in the Combat Sim).`); } }
    if (cx.crewStun) for (const x of pcs) { x.st = { ...(x.st || {}), stun: (x.st?.stun || 0) + cx.crewStun }; log.push(`${x.name} is Stunned for ${cx.crewStun} turn${cx.crewStun === 1 ? '' : 's'} (the Wanted twist).`); }
    for (const x of list) { x.d10 = d(10); x.init = x.d10 + (x.gra || 0) + ((x.k === 'pc' || x.k === 'crew') && bnf.init ? bnf.init : 0); }
    const tie = x => `${x.init}:${x.gra || 0}`, many = {}; for (const x of list) many[tie(x)] = (many[tie(x)] || 0) + 1; for (const x of list) x.off = many[tie(x)] > 1 ? d(10) : 0;   // a roll-off only for a real tie
    list.sort(byInit); if (opts.first) list.sort((a, b) => ours(b) - ours(a)); else if (cx.foeFirst) list.sort((a, b) => ours(a) - ours(b));
    f.list = names(list);
    log.push(`Turn order (d10 + Grace${bnf.init ? `, +${bnf.init} for the crew from ${bnf.initName}` : ''})${opts.first ? ', the crew first' : cx.foeFirst ? ', the enemy first (the Wanted twist)' : ''}: ${f.list.map(x => `${(x.name)} ${x.init}`).join(', ')}.`);
  }
  if (f.noWeap) log.push('No weapons in this fight (the encounter says so): hacks, cybertech and items still work.');
  if (f.noEsc && f.noEscWhy !== 'the Wanted twist') log.push(`No escape from this fight (${f.noEscWhy}).`);
  for (const x of f.list) { delete x.off; }
  if (f.cyber) log.push('A fight in the Cybersphere: losing it doesn’t kill or scar you. You are thrown out of the network and lose Energy.');
  log.unshift(`**The ${opts.sim ? 'Combat Sim' : space ? 'space battle' : 'fight'} starts.**${opts.sim ? ' A practice fight: nobody can die, items aren’t used up, and Health and Energy go back to what they were when it ends. A win gives its EXP.' : ''}`);
  // the voyage's optional group-size scaling (off unless the voyage turns it on)
  if (v.d.scale === true && !space && !opts.sim && crew.length > 1) scaleFight(f, true);
  // opts.wait: the crew sees who they face before anyone moves, and may back off ("Begin the fight" starts it)
  if (opts.wait && !opts.sim) { f.wait = true; f.log.push('The fight hasn’t begun: look at who you face. “Begin the fight” starts it, or back off by ending it.'); return trim(f); }
  startTurn(f); return trim(f);
}
/** Starts a fight and saves it on the voyage. sim: a Combat Sim. */
export function startFight(id, refs, { put, crew = [], first, pilot, key, sim, allies, wait } = {}) {
  const v = book.get(id); if (!v || !refs?.length) return; put({ fight: newFight(v, refs, crew, { first, pilot, key, sim, allies, wait }) });
}
const trim = f => { f.log = f.log.slice(-80); f.pend = (f.pend || []).slice(-30); return f; };

// ------------------------------------------------------------------ what happens in a fight
function downLine(f, x) {
  const t = scarTable();
  if (x.k === 'foe' || x.k === 'ship') f.log.push(`**${x.name}** is ${x.k === 'ship' ? 'destroyed' : 'beaten'}.`);
  else f.log.push(`**${x.name}** is down at 0 ${isShip(x) ? 'Hull' : 'Health'}${f.sim ? ' (only a simulation: no scar)' : f.cyber && x.k === 'pc' ? ' (in the Cybersphere: no scar, but losing the fight throws you out of the network)' : x.k === 'pc' || x.k === 'myship' ? `: roll for an Abyssal Scar${t ? ` on [[t:${t.id}]]` : ''}` : ''}.`);
}
/** What follows from someone going down: a beaten captain loses its ship, a destroyed flagship compartment makes the flagship flee. */
function afterDown(f, x) {
  if (x.cap) { const caps = f.list.filter(y => y.cap === x.cap), s = rowOf(f, x.cap);
    if (caps.every(y => y.hp <= 0) && s && s.hp > 0) { s.hp = 0; s.hv = (s.hv || 0) + 1; f.log.push(`The captain is beaten: **${s.name}** is taken.`); downLine(f, s); afterDown(f, s);
      for (const y of f.list) if (y.board === x.cap && ours(y) && !y.gone) { y.gone = true; y.back = 1; } f.log.push('The boarding party goes back to the ship.'); } }
  // an enemy captain who boarded your ship: once every one of them is beaten, the crew who fought them aboard go back to their stations
  if (x.raid) { const raid = f.list.filter(y => y.raid === x.raid);
    if (raid.every(y => y.hp <= 0 || y.gone)) { for (const y of f.list) if (y.k === 'pc' && y.board && y.board === x.boardOn && !y.gone) { y.gone = true; y.back = 1; } f.log.push('The boarders are beaten: the crew go back to their stations.'); } }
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
  if (o.direct !== false && !o.noImm && x.st?.immunity > 0) { f.log.push(`${why}${(x.name)} is Immune: no damage.`); return 0; }
  if (isShip(x)) {
    if ((x.sh || 0) > 0 && !o.shields) { x.sh--; f.log.push(`${why}${(x.name)}’s Shield stops ${n} damage (${x.sh} left).`); return 0; }
    const less = o.direct !== false && isCrit(x) ? Number(/critical condition,?\s+(?:enemy\s+)?attacks\s+(?:against\s+it\s+)?deal\s+-?(\d+)\s+(?:less\s+)?damage/i.exec(skillText(x))?.[1]) || 0 : 0;
    if (less && left) { left = Math.max(0, left - less); note = ` (${n} − ${less} in critical condition)`; }
  } else { const a = x.st?.shock > 0 ? 0 : x.armor || 0; if (!o.armor && a && n) { left = Math.max(0, n - a); note = ` (${n} − ${a} Armor)`; } }
  const was = x.hp; x.hp = Math.max(0, x.hp - left); x.hv = (x.hv || 0) + 1;
  f.log.push(`${why}**${(x.name)}** takes ${left} damage${note}: ${x.hp}/${x.max}.`);
  // a skill that hardens with every hit ("+1 Armor every time he takes damage")
  const ga = left > 0 && x.hp > 0 && !isShip(x) ? /\+(\d+)\s+Armor\s+every\s+time\s+(?:he|she|it|they)\s+takes?\s+damage/i.exec(skillText(x)) : null; if (ga) { x.armor = (x.armor || 0) + Number(ga[1]); f.log.push(`${x.name}’s skill: +${ga[1]} Armor (Armor ${x.armor}).`); }
  if (was > 0 && x.hp === 0 && !x.saved) {
    const sk = skillText(x), ship = /\bfirst time[^.]*would be destroyed[^.]*?(\d+)\s+Hull[^.]*?(\d+)\s+Shield/i.exec(sk), back = /\bfirst time[^.]*drops? to 0 HP[^.]*?(?:heals back to (full)|back to (\d+))/i.exec(sk);
    const to = ship ? Number(ship[1]) : back ? (back[1] ? x.max : Number(back[2])) : x.heart || 0;
    if (to) { x.saved = 1; x.hp = Math.min(x.max, to); f.log.push(`${x.name} isn’t ${isShip(x) ? 'destroyed' : 'down'}: back to ${x.hp}${ship ? ` and +${ship[2]} Shield` : ''} (once a fight).`); if (ship) x.sh = (x.sh || 0) + Number(ship[2]); return left; }
  }
  if (isShip(x) && was > crit() && x.hp > 0 && x.hp <= crit() && !x.wasCrit) { x.wasCrit = 1; const g = Number(/\bfirst time[^.]*(?:goes|drops) into critical condition[^.]*?(\d+)\s+Shields?/i.exec(skillText(x))?.[1]) || 0; if (g) addShields(f, x, g, 'Critical condition: '); }
  if (was > 0 && x.hp === 0) { if (x.k === 'pc') x.downs = (x.downs || 0) + 1; downLine(f, x); afterDown(f, x); }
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
 * do, waiting under "To apply" (damage, conditions on you) or done at once (its own Shields, Armor and stats, extra Actions, Lock on).
 * tag: words for the log ("action 2 of 3"). */
export function enemyMove(f, x, k = 0, n, tag = '') {
  const e = data(x); if (n === undefined) n = d(x.wreck ? f.flag?.wreckDie || 6 : 10);
  let m = (e?.moves || []).find(mv => fits(mv.roll, n)); const who = `**${(x.name)}** rolls ${n}${tag}`;
  if (!m) { f.log.push(`${who}: no move for that roll, so it does nothing.`); x.last = `rolled ${n}: nothing`; return; }
  // Silenced: no cybertech, so a CYBER_ move becomes its lowest-numbered move (the core book's Silenced enemies)
  if (/^CYBER_/i.test(m.name || '') && x.st?.silence > 0) { const low = [...(e.moves || [])].sort((a, b) => (parseInt(a.roll, 10) || 0) - (parseInt(b.roll, 10) || 0))[0]; if (low && low !== m) { f.log.push(`${x.name} is Silenced, so no ${m.name}: it does its lowest move, ${low.name}, instead.`); m = low; } }
  x.used ||= [];
  if (/once per turn/i.test(m.text) && x.used.includes(m.name)) { f.log.push(`${who}: **${(m.name)}** again, which works once a turn: nothing happens.`); x.last = `${m.name} again: nothing`; return; }
  // how often it used each move this fight (a move that stacks). Keyed by a slug: a saved key may only hold letters, digits, - _ and :, so a
  // move's name with a space (e.g. "Big Guns") was dropped at every save and its count started again each turn.
  const mk = moveKey(m.name); x.used.push(m.name); x.mu ||= {}; x.mu[mk] = (x.mu[mk] || 0) + 1; x.last = m.name;
  const stats = foeStats(x), text = String(m.text || ''), head = `${who}: **${(m.name)}** ${(text)}`, bits = [], waits = [], later = [];
  // a form for some turns: two stats trade places with two others, maybe Immune, and on its turns one attack instead of a move
  const fm = FORM.exec(text);
  if (fm) { const [a, b, c2, d2] = fm.slice(2, 6).map(s => STAT[s.toUpperCase()]), t = Number(fm[1]), inst = /\bon each of (?:his|her|its|their) turns,?\s+(?:he|she|it|they)\s+(.+?)\s+instead of rolling a move/i.exec(text)?.[1] || '';
    x.form = { t, name: str(m.name, 40), sw: { [a]: c2, [b]: d2, [c2]: a, [d2]: b }, inst: str(inst, 160) };
    if (/\bis Immune\b/i.test(text) && !resists(x, 'immunity')) { x.st ||= {}; x.st.immunity = Math.max(Number(x.st.immunity) || 0, t); }
    f.log.push(`${head} → for its next ${t} turn${t === 1 ? '' : 's'}: ${SNAME[a]} and ${SNAME[b]} trade places with ${SNAME[c2]} and ${SNAME[d2]}${x.st?.immunity > 0 && /\bis Immune\b/i.test(text) ? ', and it is Immune' : ''}${inst ? `; on those turns it ${inst} instead of a move` : ''}.`); return; }
  const other = f.list.filter(y => ours(y) !== ours(x) && up(y) && isShip(y) === isShip(x) && (isShip(y) || (y.board || '') === (x.board || '')));
  const t1 = nextAfter(f, x, other, k), to = effect(text, n, stats).all ? other : [t1].filter(Boolean), nm = to.map(y => y.name).join(', ');
  const say = s => { f.log.push(`${head} → ${s}`); };
  // "If the target ship is in critical condition, this ship's Captain boards it": its captain (its faction's list) comes aboard your ship
  if (x.k === 'ship' && /\bCaptain\s+boards\b/i.test(text)) {
    if (!t1 || !isShip(t1)) return say('there’s no ship to board.');
    if (!isCrit(t1)) { x.last = `${m.name}: nothing`; return say(`${t1.name} isn’t in critical condition, so nothing happens.`); }
    // a ship on the crew's side: its own captain boards the enemy ship and takes it (the crew doesn't fight anyone aboard)
    if (ours(x)) { f.pend.push({ id: uid(), kind: 'taken', from: x.id, to: [t1.id], n: 0, r: f.round }); return say(`to apply: its Captain boards ${t1.name} (in critical condition) and takes it.`); }
    if (f.list.some(y => y.raid === x.id && up(y))) return say(`its captain is already aboard ${t1.name}.`);
    f.pend.push({ id: uid(), kind: 'boarded', from: x.id, to: [t1.id], n: 0, r: f.round }); return say(`to apply: its Captain boards ${t1.name} (${t1.name} is in critical condition). Fight them aboard.`); }
  // "Tries to escape the fight": the book doesn't say how an enemy escapes. House reading: like your own Escape turned round, its d10 + Actions
  // (a ship) or + Grace against the d10 + Grace of the one it would attack (your pilot in space); a tie fails. It leaves, not beaten: no EXP for it
  if (/\btries\s+to\s+escape\s+the\s+fight\b/i.test(text) && t1) {
    const mine = isShip(x) ? x.acts || 1 : rowStat(x, 'gra'), theirs = isShip(t1) ? Number(t1.gra) || 0 : rowStat(t1, 'gra'), c = ch(mine, theirs, 'fail');
    const line = `d10 ${c.a} + ${mine} = ${c.a + mine} against ${t1.name}’s d10 ${c.b} + ${theirs} = ${c.b + theirs}`;
    if (!c.win) { x.last = `${m.name}: failed`; return say(`${line}: it doesn’t get away (house reading: rolled like your own Escape).`); }
    x.gone = true; x.last = `${m.name}: got away`; say(`${line}: **it gets away** and leaves the fight, not beaten (house reading: rolled like your own Escape).`); return; }
  let body = text;
  // a move that only works when the compartment is in critical condition
  const critIf = /^\s*If (?:this compartment|this ship|it) is in critical condition,?\s*/i.exec(body);
  if (critIf) { if (!isCrit(x)) return say('it isn’t in critical condition, so nothing happens.'); body = body.slice(critIf[0].length); }
  const gate = /\bRoll a d(\d+)[:;,]?\s*on\s+(?:a\s+)?(\d+)(\s+or\s+more)?[:,]?\s*/i.exec(body);
  if (gate) { const r = d(Number(gate[1])), hit = gate[3] ? r >= Number(gate[2]) : r === Number(gate[2]); if (!hit) return say(`d${gate[1]} ${r}: nothing happens.`); bits.push(`d${gate[1]} ${r}`); body = body.slice(gate.index + gate[0].length); }
  // extra damage when one of its stats is higher than the target's (flat, or for each of its HACKS that worked this fight)
  const bonus = []; const ST = '(Armor|VIGOR|GRACE|MIND|TECH|VIG|GRA|MIN|TEC)', HER = '(?:its|her|his|their)';
  const B1 = new RegExp(String.raw`\+(\d*d\d+|\d+)\s+damage\s+if\s+${HER}\s+${ST}\s+is\s+higher\s+than\s+the\s+target'?s\.?`, 'i');
  const B2 = new RegExp(String.raw`\bIf\s+${HER}\s+${ST}\s+is\s+higher\s+than\s+the\s+target'?s,?\s*\+(\d*d\d+|\d+)\s+damage(\s+for\s+each\s+HACK\s+\w+\s+(?:has|have)\s+cast\s+successfully(?:\s+this\s+fight)?)?\.?`, 'i');
  let b = B1.exec(body); if (b) { bonus.push({ st: b[2], amt: b[1] }); body = body.replace(b[0], ''); }
  b = B2.exec(body); if (b) { bonus.push({ st: b[1], amt: b[2], per: !!b[3] }); body = body.replace(b[0], ''); }
  const fx0 = effect(body, n, stats);
  if (fx0.breachOnly && t1 && !(t1.st?.breach > 0)) return say(`${t1.name} isn’t Breached, so nothing happens.`);
  // a roll against the target ("The enemy rolls VIGOR against a target; on a success …", a HACK_ move rolls MIND, a flagship's defence roll).
  // A HACK that only works on itself (HACK_AEGIS, HACK_SHADOW, a heal) has no one to roll against: it just works.
  const rs = /\b(?:rolls?|ROLL)\s+(VIGOR|GRACE|MIND|TECH|VIG|GRA|MIN|TEC)\s+against\s+(?:a|the|one)\s+target\b[^;:]*?[;:,.]\s*(?:on\s+a\s+success,?\s*)?/i.exec(body);
  const def = defenseOf(f, x, m), hackMove = /^HACK(?:_|\b)/i.test(m.name || '') && !def, selfHack = hackMove && !/\b(?:target|enem\w*|all of you|you|your)\b/i.test(body);
  if (x.freeN === undefined) x.freeN = Number(/\bfirst (\d+|one|two|three) HACKS? each fight need no roll/i.exec(skillText(x))?.[1]?.replace(/^\D+$/, w => WORDN[w.toLowerCase()] || 0)) || 0;
  if (selfHack) { x.hacked = (x.hacked || 0) + 1; bits.push('a HACK on itself, no roll needed'); }
  else if ((rs || def || hackMove) && t1) {
    if (hackMove && x.freeHack) { x.freeHack = false; x.hacked = (x.hacked || 0) + 1; bits.push('its HACK needs no roll'); }
    else if (hackMove && x.freeN > 0) { x.freeN--; x.hacked = (x.hacked || 0) + 1; bits.push('its skill: this HACK needs no roll'); }
    else if (hackMove && t1.st?.breach > 0) { x.hacked = (x.hacked || 0) + 1; bits.push(`${t1.name} is Breached, so it works`); }
    else {
      const keys = def ? def.keys : [rs ? SW[rs[1].toUpperCase()] : 'min'], key = keys.reduce((a, c) => (rowStat(t1, c) > rowStat(t1, a) ? c : a)), mine = rowStat(t1, key), theirs = (def ? 0 : stats[key] || 0) + (def ? def.plus : 0);
      if (usePass(f, t1, key)) { x.last = `${m.name}: resisted`; return say(`${t1.name} resists without rolling: nothing happens.`); }
      const c = ch(mine, theirs, 'player');
      const line = `${SNAME[key]} roll: ${t1.name} d10 ${c.a} + ${mine} = ${c.a + mine} against d10 ${c.b} + ${theirs} = ${c.b + theirs}`;
      if (c.win) { x.last = `${m.name}: resisted`; return say(`${line}: resisted, nothing happens.`); }
      if (hackMove) x.hacked = (x.hacked || 0) + 1;
      bits.push(`${line}: it works`); later.push(() => woundHit(f, t1));
    }
    if (rs) body = body.slice(0, rs.index) + body.slice(rs.index + rs[0].length);
  }
  // "if its GRA is higher than the target's, …": what follows only counts when that's so
  const cond = new RegExp(String.raw`\bif ${HER} ${ST} is higher than the target'?s,?\s*`, 'i').exec(body);
  let fx = effect(cond ? body.slice(0, cond.index) : body, n, stats);
  const statOf = s => (/armor/i.test(s) ? 'armor' : SW[s.toUpperCase()]);
  if (cond && t1) { const k2 = statOf(cond[1]), a = stats[k2] || 0, bb = rowStat(t1, k2);
    if (a > bb) fx = joinFx(fx, effect(body.slice(cond.index + cond[0].length), n, stats)); else bits.push(`its ${cond[1]} ${a} isn’t higher than ${t1.name}’s ${bb}`); }
  // a status the move puts on itself (it is …), not on the target
  for (const s of body.matchAll(/\bit is (stun|overheat|shock|breach|silenc)\w*\s+for\s+(\d+|VIG|GRA|MIN|TEC)\s+turns?/gi)) { const id = stId(s[1]), k2 = amount(s[2], null, null, n, stats).t; fx.sts = fx.sts.filter(y => !(y.s === id && y.n === k2)); if (k2 > 0 && addSt(f, x, id, k2)) bits.push(`${x.name}: ${stName(id)} for ${k2} turn${k2 === 1 ? '' : 's'}`); }
  const sibs = f.list.filter(y => x.of && y.of === x.of && up(y));
  // a move that also helps its allies of one kind: they share what it gains
  const kin = /\bevery allied (\w+?)s?\b/i.exec(body)?.[1], pals = kin ? f.list.filter(y => y !== x && !ours(y) && up(y) && y.k === x.k && (new RegExp(kin, 'i').test(`${(data(y)?.tags || []).join(' ')} ${y.name}`) || (/robot/i.test(kin) && (data(y)?.tags || []).includes('android')))) : [];
  if (fx.strip && !fx.shield) { const t = other.filter(isShip); if (t.length) { f.pend.push({ id: uid(), kind: 'strip', from: x.id, to: t.map(y => y.id), n: 0, r: f.round }); waits.push(`no Shields left on ${t.map(y => y.name).join(', ')}`); } }
  if (fx.dmg && to.length) {
    let dm = fx.dmg.t; const why = [];
    if (fx.twice) { const b2 = effect(cond ? body.slice(0, cond.index) : body, n, stats).dmg; if (b2 && b2.t > dm) dm = b2.t; why.push(`rolled twice, kept ${dm}`); }
    const flat = (x.plusR?.r === f.round ? x.plusR.n : 0) + (t1 && isCrit(t1) ? Number(/\+(\d+)\s+damage\s+(?:to|against)\s+ships\s+in\s+critical/i.exec(skillText(x))?.[1]) || 0 : 0);
    if (flat) { dm += flat; why.push(`+${flat}`); }
    if (fx.stack && x.mu[mk] > 1) { const s2 = fx.stack * (x.mu[mk] - 1); dm += s2; why.push(`+${s2}: used ${x.mu[mk]} times`); }
    for (const bo of bonus) { if (!t1) continue; const k2 = statOf(bo.st), a = stats[k2] || 0, bb = rowStat(t1, k2), times = bo.per ? x.hacked || 0 : 1;
      if (a <= bb) { why.push(`no bonus: its ${bo.st} ${a} isn’t higher than ${bb}`); continue; } if (!times) { why.push('no HACK has worked yet: no bonus'); continue; }
      let add = 0; const rolls = []; for (let i = 0; i < times; i++) { const r = amount(bo.amt, null, null, n, stats); add += r.t; rolls.push(r.t); } dm += add; why.push(`+${add} (its ${bo.st} is higher${bo.per ? `: ${times} HACK${times === 1 ? '' : 's'}, ${rolls.join('+')}` : ''})`); }
    const dIf = /\bdoubled if ([^.;]*)/i.exec(body)?.[1], tdbl = /\b(Breached|Shocked|Stunned|Overheated|Silenced)\s+targets?\s+take\s+double/i.exec(body);
    if (x.dbl || x.dblR === f.round || (dIf && t1 && doubledIf(f, x, t1, dIf)) || (tdbl && t1?.st?.[stId(tdbl[1])] > 0)) { dm *= 2; why.push(x.dbl ? 'doubled: locked on' : 'doubled'); x.dbl = false; }
    if (x.weakNow) { dm = Math.max(0, dm - x.weakNow); why.push(`−${x.weakNow}`); }
    f.pend.push({ id: uid(), kind: 'dmg', from: x.id, to: to.map(y => y.id), n: dm, hits: fx.hits, ignS: fx.ignS, ignA: fx.ignA, r: f.round });
    const how = [fx.dmg.s !== String(fx.dmg.t) ? fx.dmg.s : '', ...why].filter(Boolean).join(', ');
    waits.push(`${dm} damage${fx.hits > 1 ? ` × ${fx.hits}` : ''} to ${nm}${how ? ` (${how})` : ''}${fx.ignS && isShip(x) ? ', ignoring Shields' : ''}`);
    if (fx.scarOn && Number(/→\s*(\d+)/.exec(fx.dmg.s)?.[1]) === fx.scarOn) waits.push(`the die shows ${fx.scarOn}: **${nm} suffers an Abyssal Scar**${get('rules', 'abyssal-tentacles') ? ' ([[r:abyssal-tentacles]])' : ''}`);
  }
  if (fx.imm || fx.immHit) { const on = /\bevery compartment\b/i.test(body) ? sibs : [x]; for (const y of on) { y.st ||= {}; y.st.immunity = Math.max(y.st.immunity || 0, fx.immHit ? 99 : fx.imm); if (fx.immHit) y.immHit = true; } bits.push(`${on.map(y => y.name).join(', ')} ${on.length > 1 ? 'are' : 'is'} Immune${fx.immHit ? ' until it deals direct damage' : ''}`); }
  if (to.length) for (const s of fx.sts) { f.pend.push({ id: uid(), kind: 'st', from: x.id, to: to.map(y => y.id), s: s.s, n: s.n, r: f.round }); waits.push(`${stName(s.s)} ${s.n} turn${s.n === 1 ? '' : 's'} on ${nm}`); }
  const after = (kind, n0, words, more = {}) => { if (!to.length) return; f.pend.push({ id: uid(), kind, from: x.id, to: to.map(y => y.id), n: n0, r: f.round, ...more }); waits.push(`${words} (${nm})`); };
  if (fx.jam) after('jam', fx.jam, `${fx.jam} Action Di${fx.jam === 1 ? 'e' : 'ce'} less next turn`);
  if (fx.jamTo) after('jamto', fx.jamTo, `only ${fx.jamTo} Action Di${fx.jamTo === 1 ? 'e' : 'ce'} next turn`);
  if (fx.low) after('low', 1, 'the highest Action Die counts as a 1 next turn');
  if (fx.skip) after('skip', 1, 'skips the next turn');
  if (fx.pin) after('pin', 1, 'can’t escape next turn');
  if (fx.weak) after('weak', fx.weak, `deals ${fx.weak} less damage next turn`);
  if (fx.nextStat) after('stat', fx.nextStat.n, `${fx.nextStat.n > 0 ? '+' : ''}${fx.nextStat.n} ${fx.nextStat.s.toUpperCase()} on the next turn`, { s: fx.nextStat.s });
  if (fx.noDirect) after('nodirect', 1, 'can’t deal direct damage next turn');
  if (fx.dot) after('dot', 0, `${fx.dot} damage every turn until the fight ends${fx.dotA ? ', ignoring Armor' : ''}`, { die: fx.dot, ignA: !!fx.dotA });
  if (fx.joins.length) { f.pend.push({ id: uid(), kind: 'join', from: x.id, to: [], refs: fx.joins.slice(0, 4), n: 0, r: f.round }); waits.push(`${fx.joins.map(id => get('enemies', id)?.name || id).join(', ')} joins the fight`); }
  if (fx.heal) { const on = [x, ...pals]; f.pend.push({ id: uid(), kind: 'heal', from: x.id, to: on.map(y => y.id), n: fx.heal.t, r: f.round }); waits.push(`${on.length > 1 ? `${on.map(y => y.name).join(', ')} heal` : 'heals'} ${fx.heal.t}${fx.heal.s !== String(fx.heal.t) ? ` (${(fx.heal.s)})` : ''}`); }
  if (fx.shield) { f.pend.push({ id: uid(), kind: 'shield', from: x.id, to: [x.id], n: fx.shield, r: f.round }); waits.push(`+${fx.shield} Shield`); }
  // a condition the page can't check: what it gains waits under "To apply", so it can be skipped
  const unsure = /^\s*If\b/i.test(body) && !cond ? /^\s*If\s+([^,]+),/i.exec(body)?.[1] || 'it applies' : '';
  if (fx.self) { const on = [x, ...pals];
    if (unsure) { f.pend.push({ id: uid(), kind: 'self', from: x.id, to: on.map(y => y.id), n: 0, self: fx.self, r: f.round }); waits.push(`${gainWords(fx.self)} for the rest of the fight, only if ${unsure}`); }
    else { for (const y of on) selfGain(f, y, fx.self); bits.push(`${on.map(y => y.name).join(', ')}: ${gainWords(fx.self)} for the rest of the fight`); } }
  if (fx.tarm?.n > 0 && fx.tarm.t > 0) { x.tarm = [...(x.tarm || []), { n: fx.tarm.n, t: fx.tarm.t }]; x.armor = (x.armor || 0) + fx.tarm.n; bits.push(`+${fx.tarm.n} Armor for ${fx.tarm.t} turn${fx.tarm.t === 1 ? '' : 's'} (Armor ${x.armor})`); }
  if (fx.more) { const nmd = /(?:^|[.;]\s*)([A-Z][\w.-]*(?:\s+[A-Z][\w.-]*)*)\s+gets?\s+(?:one|an)\s+extra\s+Action/.exec(body)?.[1], y = (nmd && f.list.find(z => z !== x && !ours(z) && String(z.base || z.name).toLowerCase().startsWith(nmd.toLowerCase()))) || x; y.adj = (y.adj || 0) + 1; bits.push(`${y.name}: one extra Action next turn`); }
  if (fx.extraTurns) { if (x.inExtra) bits.push('no more extra turns: it is already taking one'); else { x.moreTurns = (x.moreTurns || 0) + fx.extraTurns; bits.push(`${fx.extraTurns} extra turn${fx.extraTurns === 1 ? '' : 's'} right after this one`); } }
  if (fx.dblNext && !fx.dmg) { x.dbl = true; bits.push(x.lastAct ? 'its next attack this turn deals double damage, but it has no Action left this turn' : 'its next attack this turn deals double damage'); }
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
/** An enemy ship's captain boards your ship (in critical condition): the captain (its faction's Captains list by difficulty) and the
 *  Spacefarers aboard fight on foot aboard your ship (book: "you fight that captain aboard your ship"), right after this turn. */
function boarded(f, from, ship, crew) {
  if (!from || !ship || !isShip(ship)) return;
  if (!isCrit(ship)) { f.log.push(`${from.name}’s captain can’t board: ${ship.name} isn’t in critical condition any more.`); return; }
  const caps = captainOf(from), pcs = (crew || []).filter(alive).filter(c => !f.list.some(y => y.k === 'pc' && y.ref === c.id && up(y) && y.board === ship.id));
  if (!caps.length) { f.log.push(`${from.name}’s captain boards ${ship.name}, but no captain is listed for it: add one with “Add an enemy”.`); return; }
  const rows = [...foeRows(caps).map(y => ({ ...y, board: ship.id, raid: from.id, boardOn: ship.id })), ...pcs.map(c => ({ ...pcRow(c), board: ship.id }))];
  f.list.splice(f.turn + 1, 0, ...rows); names(f.list); f.list.forEach((y, i) => { y.init = i + 1; });
  f.log.push(`**Boarded:** ${rows.filter(y => y.raid).map(y => y.name).join(', ')} from ${from.name} board${rows.filter(y => y.raid).length === 1 ? 's' : ''} ${ship.name}.${pcs.length ? ` ${pcs.map(c => c.name || 'A Spacefarer').join(', ')} fight${pcs.length === 1 ? 's' : ''} them aboard.` : ' Nobody aboard can fight them: add the crew by hand.'}`);
}
function applyPend(f, p, ctx = {}) {
  f.pend = f.pend.filter(y => y.id !== p.id); const from = rowOf(f, p.from), why = from ? `${(from.name)}: ` : '';
  if (p.kind === 'join') { addRows(f, p.refs || []); return; }
  if (p.kind === 'boarded') { boarded(f, from, rowOf(f, p.to[0]), ctx.crew || []); return; }
  if (p.kind === 'taken') { const t = rowOf(f, p.to[0]); if (!t || !up(t)) return; t.hp = 0; t.hv = (t.hv || 0) + 1; f.log.push(`${why}its Captain takes **${t.name}**.`); downLine(f, t); afterDown(f, t); return; }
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
    if (p.kind === 'stat' && STAT[String(p.s || '').toUpperCase()]) { t.nextBuff = { ...(t.nextBuff || {}), [p.s]: (t.nextBuff?.[p.s] || 0) + p.n }; f.log.push(`${why}${t.name} has ${p.n > 0 ? '+' : ''}${p.n} ${String(p.s).toUpperCase()} on the next turn.`); }
    if (p.kind === 'nodirect') { t.noDirectNext = true; f.log.push(`${why}${t.name} can’t deal direct damage on the next turn.`); }
    if (p.kind === 'dot' && okDice(p.die)) { t.dot = [...(t.dot || []), { die: String(p.die), ignA: !!p.ignA }].slice(0, 6); f.log.push(`${why}${t.name} takes ${dotWords(t)} damage every turn until the fight ends.`); }
    if (p.kind === 'self') { selfGain(f, t, p.self || {}); f.log.push(`${why}${t.name}: ${gainWords(p.self || {})} for the rest of the fight.`); }
  }
  if (dealt) dealtDirect(f, from);
}
function rollDice(f, x) {
  const c = diceCount(x), n = x.jamTo ? Math.min(c.n, x.jamTo) : c.n; x.dice = Array.from({ length: n }, () => ({ v: d(6), used: false })); x.turns = (x.turns || 0) + 1; x.adj = 0; x.once = {}; x.dbl = false; x.tb = null; x.burn = null;
  x.rolled = true;      // this turn's dice are rolled (none at all when jammed down to 0): the "Roll" button doesn't come back this turn
  x.rr = bonus(modText(x.mods), /Reroll\s+(one|an?|\d+)\s+Action Dic?e\s+per\s+turn/i);
  const extra = [c.first && `+${c.first} first turn`, c.full && `+${c.full} at full Hull`, c.crit && `+${c.crit} in critical condition`, c.fight && `+${c.fight} from training or skills`, c.adj && `${c.adj > 0 ? '+' : ''}${c.adj} this turn`, x.jamTo && `only ${x.jamTo} this turn`].filter(Boolean);
  if (x.low && x.dice.length) { const hi = x.dice.reduce((a, y) => (y.v > a.v ? y : a)); hi.v = 1; extra.push('the highest counts as a 1'); }
  x.jamTo = 0; x.low = false;
  f.log.push(`**${(x.name)}** rolls ${n} Action Dice${extra.length ? ` (${extra.join(', ')})` : ''}: ${x.dice.map(y => y.v).join(', ')}.`);
}
/** An enemy's Actions for one turn, one move each (each aimed at the next of you in line). */
function enemyTurn(f, x, extra = false) {
  const cm = isCrit(x) && /critical condition[^.]*\bextra Action per turn/i.test(skillText(x)) ? 1 : 0, n = Math.max(0, (x.acts || 1) + (x.adj || 0) + cm); x.adj = 0; x.used = [];
  if (extra) f.log.push(`${x.name} takes an extra turn.`); else if (n !== (x.acts || 1)) f.log.push(`${(x.name)} has ${n} Action${n === 1 ? '' : 's'} this turn.`);
  // a ship's Actions one at a time (the book: each in order): the next is rolled once what the last one does is applied or skipped, so it is
  // judged on the Hull as it is then (a hit that puts your ship in critical condition lets the next move board it)
  if (isShip(x) && n > 1) { x.aq = { i: 0, n, wait: [] }; shipGoOn(f, x); return; }
  for (let i = 0; i < n && (x.hp > 0 || x.wreck); i++) { x.lastAct = i === n - 1; enemyMove(f, x, i, undefined, n > 1 ? ` (Action ${i + 1} of ${n})` : ''); }
  x.lastAct = false;
}
const shipDown = f => f.space && !!myShip(f) && myShip(f).hp <= 0;
/** An enemy ship's next Actions, while nothing the last one did still waits under "To apply" (all: roll every one left, the turn is ending).
 *  When the last is rolled, its extra turns follow. */
function shipGoOn(f, x, all = false) {
  while (x.aq && x.aq.i < x.aq.n) {
    if (!all && (f.pend || []).some(p => x.aq.wait.includes(p.id))) return;
    if (!(x.hp > 0 || x.wreck) || x.gone || (shipDown(f) && !ours(x))) break;
    const i = x.aq.i++, before = new Set((f.pend || []).map(p => p.id)); x.lastAct = i === x.aq.n - 1;
    enemyMove(f, x, i, undefined, ` (Action ${i + 1} of ${x.aq.n})`); x.lastAct = false;
    if (x.aq) x.aq.wait = (f.pend || []).filter(p => !before.has(p.id)).map(p => p.id);
    if (x.aq && x.aq.i < x.aq.n && x.aq.wait.length && !all) f.log.push(`(${x.name}’s Action ${x.aq.i + 1} is rolled once this is applied or skipped.)`);
  }
  delete x.aq;
  if ((x.moreTurns || 0) > 0 && (x.xt || 0) < 4 && (x.hp > 0 || x.wreck) && !x.gone) { x.moreTurns--; x.xt = (x.xt || 0) + 1; x.inExtra = true; enemyTurn(f, x, true); if (!x.aq) { x.inExtra = false; shipGoOn(f, x, all); } return; }
  x.moreTurns = 0; x.inExtra = false; x.xt = 0;
}
/** After something under "To apply" is applied, skipped or dodged: the enemy ship whose turn it is rolls its next Action. */
const goOn = f => { const x = f.list?.[f.turn]; if (x?.aq) shipGoOn(f, x); };
// extra turns a move gives come right after this one; one rolled during an extra turn doesn't add more (house reading: no endless chain)
const extraTurns = (f, x) => { let k = 0; x.inExtra = true; while ((x.moreTurns || 0) > 0 && k++ < 4 && (x.hp > 0 || x.wreck)) { x.moreTurns--; enemyTurn(f, x, true); if (x.aq) return; } x.moreTurns = 0; x.inExtra = false; };
/** The start of a combatant's turn: its conditions trigger and lose a turn, then an enemy moves or your ship rolls its Action Dice. */
function startTurn(f) {
  const x = f.list[f.turn]; if (!x) return; x.skip = false; x.stunR = 0; const st = x.st || (x.st = {}); f.turnAt = Date.now();
  x.weakNow = x.weak || 0; x.weak = 0; x.pinNow = !!x.pin; x.pin = false; if (x.k === 'foe' || x.k === 'ship') x.dbl = false;
  x.turnBuff = x.nextBuff || null; x.nextBuff = null; x.noDirect = !!x.noDirectNext; x.noDirectNext = false;
  if (x.turnBuff) f.log.push(`${x.name} this turn: ${Object.entries(x.turnBuff).map(([s, n]) => `${n > 0 ? '+' : ''}${n} ${s.toUpperCase()}`).join(', ')}.`);
  if (x.noDirect) f.log.push(`${x.name} can’t deal direct damage this turn.`);
  if (x.skipNext) { x.skipNext = false; x.skip = true; f.log.push(`${x.name} skips this turn.`); }
  if (st.overheat > 0) hurt(f, x, R('d6').total, { armor: true, shields: true, direct: false }, 'Overheat: ');
  for (const o of x.dot || []) if (x.hp > 0 && okDice(o.die)) hurt(f, x, R(o.die).total, { direct: false, armor: !!o.ignA }, `${o.die} every turn: `);
  if (st.stun > 0 && x.hp > 0 && !x.skip) { const r = d(6); x.stunR = r; if (r === 1) { x.skip = true; f.log.push(`${(x.name)} is Stunned (rolled 1): this turn is skipped.`); } else f.log.push(`${(x.name)} is Stunned but fights through it (rolled ${r}; only a 1 loses the turn).`); }
  for (const s of Object.keys(st)) { if (s === 'immunity' && x.immHit) continue; st[s] = Math.max(0, (Number(st[s]) || 0) - 1); if (!st[s]) delete st[s]; }
  // a form counts down like a condition: it still works on this turn, and is over after the last one
  const formNow = x.form?.t > 0 ? { ...x.form } : null; if (x.form) { x.form.t--; if (x.form.t <= 0) { delete x.form; if (formNow) f.log.push(`${x.name}’s ${formNow.name || 'form'} ends after this turn.`); } }
  // what a Spacefarer or hired crew member may still do this turn (the book's 1 Main and 1 Side Action, or 2 Side Actions), plus extra Side Actions earned
  if (x.k === 'pc' || x.k === 'crew') { x.eco = { r: f.round, main: 0, side: 0, extra: Number(x.sideNext) || 0 }; x.sideNext = 0; if (x.eco.extra) f.log.push(`${x.name} has ${x.eco.extra} extra Side Action${x.eco.extra === 1 ? '' : 's'} this turn.`); }
  if (x.noSkill && !(st.silence > 0)) x.noSkill = false;
  if (x.tarm?.length) { for (const a of x.tarm) a.t--; const off = x.tarm.filter(a => a.t <= 0).reduce((n, a) => n + a.n, 0); x.tarm = x.tarm.filter(a => a.t > 0); if (off) { x.armor = Math.max(0, (x.armor || 0) - off); f.log.push(`${x.name}’s temporary Armor wears off: Armor ${x.armor}.`); } }
  if (x.immHit && x.immNote && x.hp > 0) f.log.push(`(${x.name} is still Immune: ${x.immNote})`);
  if ((x.hp <= 0 && !x.wreck) || x.skip) return;
  const regen = /\bHeals HP equal to its (VIG|GRA|MIN|TEC) every turn/i.exec(skillText(x)); if (regen && x.hp > 0 && x.hp < x.max) heal(f, x, data(x)?.stats?.[SW[regen[1]]] || 0, 'Its skill: ');
  if (x.k === 'myship') return rollDice(f, x);
  if (x.k === 'ship' && !ours(x) && shipDown(f)) return;      // your ship is down: the enemy ships don't go on rolling moves
  if (x.k === 'foe' || x.k === 'ship') { if (formNow?.inst) formTurn(f, x, formNow); else { enemyTurn(f, x); if (!x.aq) extraTurns(f, x); } }
}
/** A turn in a form that attacks instead of rolling a move ("deals d8 + VIG to all enemies"): read from the form's words, with the form's stats. */
function formTurn(f, x, fm) {
  const was = x.form; x.form = fm; const stats = foeStats(x); x.form = was;
  const m = /(\d*d\d+|\d+)(?:\s*([+×x*])\s*(VIG|GRA|MIN|TEC|\d+))?/i.exec(fm.inst), other = f.list.filter(y => ours(y) !== ours(x) && up(y) && isShip(y) === isShip(x) && (isShip(y) || (y.board || '') === (x.board || '')));
  if (!m || !other.length) { f.log.push(`**${x.name}** (${fm.name || 'its form'}): ${fm.inst}.`); return; }
  const a = amount(m[1], m[2], m[3], 0, stats), to = /\b(?:all|every)\s+(?:of\s+you|enem\w*|targets?)\b/i.test(fm.inst) ? other : [nextAfter(f, x, other, 0)].filter(Boolean);
  let dm = a.t; if (x.weakNow) dm = Math.max(0, dm - x.weakNow);
  f.pend.push({ id: uid(), kind: 'dmg', from: x.id, to: to.map(y => y.id), n: dm, hits: 1, r: f.round });
  f.log.push(`**${x.name}** (${fm.name || 'its form'}, instead of a move): ${a.s} = ${a.t}${x.weakNow ? ` − ${x.weakNow}` : ''} → to apply: ${dm} damage to ${to.map(y => y.name).join(', ')}.`);
}
/** What an enemy gains for the rest of the fight (Armor, stats), and how to say it. */
function selfGain(f, y, self) { for (const [s, v] of Object.entries(self)) { if (s === 'armor') y.armor = (y.armor || 0) + v; else if (SNAME[s]) { y.buff = { ...(y.buff || {}), [s]: (y.buff?.[s] || 0) + v }; if (s === 'gra' && !isShip(y)) y.gra = (y.gra || 0) + v; } } }
const gainWords = self => Object.entries(self).map(([s, v]) => `+${v} ${s === 'armor' ? 'Armor' : s.toUpperCase()}`).join(', ');
const dotWords = x => (x.dot || []).map(o => (typeof o === 'string' ? o : `${o.die}${o.ignA ? ' (no Armor)' : ''}`)).join(' + ');
/** Next in the turn order. Your ship's unspent Action Dice are gone when its turn ends (they belong to that turn). */
function next(f) {
  const n = f.list.length; if (!n) return; let i = f.turn; const cur = f.list[f.turn];
  if (cur?.aq) shipGoOn(f, cur, true);
  // what lasted "this turn" ends with it (a −3 damage on your next turn doesn't stay on the card into the next round)
  if (cur) { cur.weakNow = 0; cur.turnBuff = null; cur.noDirect = false; }
  if (f.backAsk) delete f.backAsk;      // an old "go back" request isn't answered for a later turn
  if (cur?.k === 'myship') { if ((cur.dice || []).some(y => !y.used)) f.log.push(`${cur.name}’s unspent Action Dice are gone with its turn.`); cur.dice = []; cur.tb = null; cur.burn = null; cur.dbl = false; cur.rolled = false; }
  for (let k = 0; k < n; k++) { i = (i + 1) % n; if (i === 0) { f.round++; f.log.push(`**Round ${f.round}.**`); } const y = f.list[i]; if (acts(y) && !(y.join > f.round)) break; }
  f.turn = i; startTurn(f);
}
/** The enemies (a ship made of compartments counts once, but a flagship's compartments each pay out), whether each is beaten, and its EXP.
 * A boarded ship's captain is part of its ship; a compartment wrecked in an earlier fight gives nothing again. A Combat Sim win gives EXP too
 * (the book's Combat Sim service), but no loot. */
export function units(f) {
  const m = new Map(), whole = x => x.of && f.flag?.id !== x.of;
  for (const x of f.list) if (!ours(x) && (x.k === 'foe' || x.k === 'ship') && !x.cap && !x.wreck) { const k = whole(x) ? `of:${x.of}` : x.id; if (!m.has(k)) m.set(k, { key: k, name: whole(x) ? get('ships', x.of)?.name || x.name : x.name, diff: whole(x) ? get('ships', x.of)?.diff || diffOf(x) : diffOf(x), rows: [] }); m.get(k).rows.push(x); }
  return [...m.values()].map(u => { const beaten = u.rows.every(y => y.hp <= 0); return { ...u, beaten, out: beaten || u.rows.every(y => y.hp <= 0 || y.gone), exp: beaten ? expOf(u.diff) : 0 }; });
}
/** { won, lost, fled, left, exp }: won when every enemy is beaten or gone and at least one is beaten. left: they all got away and none was
 *  beaten, so nobody is left to fight. That's no win (the book gives EXP and loot for defeating an enemy), and the crew didn't flee either. */
export function state(f) {
  const u = units(f), us = f.list.filter(x => ours(x) && !x.gone);
  // in space the battle is lost with your ship (a boarding party still standing doesn't keep it going)
  const ms = f.space ? us.find(x => x.k === 'myship') : null;
  // boarders on your ship and every Spacefarer fighting them aboard is down: the crew is down, whatever the ship's Hull
  const aboard = ms ? us.filter(x => x.k === 'pc' && x.board === ms.id) : [], raided = ms && f.list.some(y => y.raid && y.boardOn === ms.id && up(y));
  const won = !f.fled && u.length > 0 && u.every(x => x.out) && u.some(x => x.beaten), lost = !won && !f.fled && (ms ? ms.hp <= 0 || (raided && aboard.length > 0 && aboard.every(x => x.hp <= 0)) : us.length > 0 && us.every(x => x.hp <= 0));
  const left = !won && !lost && !f.fled && u.length > 0 && u.every(x => x.out) && !(f.queue || []).length && !(f.pend || []).some(p => p.kind === 'join');
  // the Sixth Banner's "+1 EXP when you win a Hard or Boss fight" (f.bn.winExp, read when the fight began)
  const we = f.bn?.winExp, bonus = won && we && u.some(x => x.beaten && (!we.diff?.length || we.diff.includes(x.diff))) ? { n: Number(we.n) || 0, name: we.name || '' } : null;
  return { won, lost, fled: !!f.fled, ...(left ? { left } : {}), exp: u.reduce((n, x) => n + x.exp, 0) + (bonus?.n || 0), units: u, sim: !!f.sim, ...(bonus?.n ? { bonus } : {}) };
}
/** Every enemy beaten: the win counts at once, even if a scar roll or anything else ends the fight before "End the fight". It is kept as
 *  fight.result = { won: true, key, at, round } and the fight's key goes into fight.done (what the Sixth Banner's sieges and takeovers,
 *  the hexes and the sidequests read as "that fight is won"). */
function markWon(f) {
  if (!f.on || f.result?.won || f.simWon || (f.queue || []).length) return; const s = state(f); if (!s.won) return;
  // a won Combat Sim counts for a sidequest: the key it was started with, and "sim:<enemy id>" for each kind beaten (a sim from the Services)
  if (f.sim) { f.simWon = true; const ks = [str(f.key, 120), ...new Set(s.units.filter(u => u.beaten).flatMap(u => (u.rows || []).map(y => y.ref)).filter(r => typeof r === 'string').map(r => `sim:${r}`.slice(0, 80)))].filter(Boolean);
    if (ks.length) f.done = [...new Set([...(f.done || []), ...ks])]; f.log.push('**Every enemy in the Combat Sim is beaten: the sim is won.**'); return; }
  // conditions end with the fight (the book): none stays on the crew's cards once it's won
  for (const y of f.list) if ((y.k === 'pc' || y.k === 'crew') && y.st && Object.keys(y.st).length) y.st = {};
  f.result = { won: true, key: str(f.key, 120), at: Date.now(), round: f.round || 1 };
  if (f.key) f.done = [...new Set([...(f.done || []), f.key])];
  f.log.push('**Every enemy is beaten: the fight is won.** The win counts now, whatever ends the fight.');
}
/** How the voyage's fight came out, for other pages: { won, key, at, ... } once it is won (also while it is still open), or how an ended
 *  one ended (won false: lost or fled); null while nothing is decided. */
export function fightResult(v) { const f = v?.d?.fight; if (!f?.list) return null; if (f.result) return f.result; if (f.on && !f.scarred) return null; return { won: !!f.won, lost: !f.won && !f.fled, fled: !!f.fled, key: f.key || '', scarred: !!f.scarred }; }
/** One opponent at a time (an encounter that says "fight in order"): a beaten one's prize goes on the sheet of the Spacefarer who fought, and
 *  once nobody in the ring is left standing, Health and Energy come back (as the encounter says) and the next opponent steps in. */
function ringNext(f, crew) {
  if (!f.on || f.space) return;
  for (const y of f.list) if (y.prize && !y.paid && y.hp <= 0 && !ours(y)) { y.paid = 1; const cur = f.list[f.turn], to = cur?.k === 'pc' && cur.ref ? cur : f.list.find(z => z.k === 'pc' && z.ref && up(z)) || f.list.find(z => z.k === 'pc' && z.ref);
    if (to && !f.sim) { addBill(f, { ch: to.ref, back: { serum: y.prize } }); f.log.push(`${y.name} is beaten: ${y.prize} Serum for ${to.name} (on the sheet).`); } else f.log.push(`${y.name} is beaten: ${y.prize} Serum (no sheet aboard: add it by hand).`); }
  if (!f.queue?.length) return;
  const foes = f.list.filter(y => !ours(y) && y.k === 'foe' && !y.gone); if (!foes.length || foes.some(y => y.hp > 0)) return;
  const nx = f.queue.shift();
  for (const x of f.list.filter(y => ours(y) && (y.k === 'pc' || y.k === 'crew') && !y.gone)) { if (f.gaunt?.hp && x.hp < x.max) { x.hp = x.max; x.hv = (x.hv || 0) + 1; } if (f.gaunt?.energy && x.k === 'pc' && x.ref && !f.sim) addBill(f, { ch: x.ref, back: { energy: 20 } }); }
  if (f.gaunt?.hp || f.gaunt?.energy) f.log.push(`Between the fights: ${[f.gaunt.hp && 'Health', f.gaunt.energy && 'Energy'].filter(Boolean).join(' and ')} fully restored.`);
  const rows = addRows(f, [nx.id], true); for (const y of rows) y.prize = nx.serum;
  f.log.push(`**Next in the ring: ${rows.map(y => y.name).join(', ') || nx.id}**${nx.serum ? ` (${nx.serum} Serum)` : ''}${f.queue.length ? `, then ${f.queue.length} more` : ', the last one'}.`);
}
const topFoe = (f, by, space) => f.list.filter(y => !ours(y) && up(y) && (space ? isShip(y) : !isShip(y)) && (space || (y.board || '') === (by?.board || ''))).sort((a, b) => (RANK[diffOf(b)] || 0) - (RANK[diffOf(a)] || 0))[0];
function escape(f, by, space) {
  const top = topFoe(f, by, space); if (!top) return false;
  if (f.noEsc) { f._nopay = true; f.log.push(`${by.name} can’t escape this fight (${f.noEscWhy || 'the Wanted twist'}).`); return true; }
  const mine = space ? by.gra || 0 : rowStat(by, 'gra'), theirs = space ? top.acts || 1 : rowStat(top, 'gra'), line = c => `d10 ${c.a} + Grace ${mine} = ${c.a + mine} against ${(top.name)}’s d10 ${c.b} + ${theirs}${space ? ' Actions' : ''} = ${c.b + theirs}`;
  if (!space && usePass(f, by, 'gra')) { f.log.push(`**${(by.name)}** escapes: **away!** The whole crew gets out.`); f.fled = true; return true; }
  let c = ch(mine, theirs, 'fail'), txt = line(c);
  const again = space ? /\breroll\b[^.]*\bescap/i.test(rolesText(f)) : !!by.esc2;
  if (!c.win && again) { c = ch(mine, theirs, 'fail'); txt += `; ${space ? 'the Pilot’s reroll' : 'the second try'}: ${line(c)}`; }
  f.log.push(`**${(by.name)}** tries to escape: ${txt}: ${c.win ? '**away!** The whole crew gets out.' : 'caught, the fight goes on.'}`);
  if (c.win) { f.fled = true; for (const y of f.list) if (ours(y) && isShip(y)) y.sh = 0; } else if (!space) woundHit(f, by);
  return true;
}
function useModule(f, x, gid, di, tgt, paid = '') {
  const g = get('gear', gid), dv = x.dice?.[di]; if (!g || !dv || dv.used || !(x.mods || []).includes(gid)) return false;
  if (!dieFits(g, dv.v)) { f._nopay = true; f.log.push(`${(g.name)} doesn’t take a ${dv.v}.`); return true; }
  if (/once per turn/i.test(g.text) && x.once?.[gid]) { f._nopay = true; f.log.push(`${(g.name)} works once a turn: it’s been used.`); return true; }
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
  const en = /(\d+)\s+Energy/i.exec(g.text); if (en) f.log.push(paid ? `(${str(paid, 80)})` : `(It also costs ${en[1]} Energy: pick who pays under “Costs paid by”.)`);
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
function skillDo(f, t, { me, by, stats, tgt: tgt0, p, ally }) {
  // help (healing, Armor, Immunity) goes to the ally picked for it; an attack's target is only used for help when no ally was picked
  const tgt = ally && ours(ally) && !isShip(ally) && !ally.gone ? ally : tgt0;
  const val = s => (SW[String(s).toUpperCase()] ? stats[SW[String(s).toUpperCase()]] || 0 : Number(s) || 0);
  const them = f.list.filter(y => !ours(y) && up(y)), ships = them.filter(isShip), mine = f.list.filter(y => ours(y) && up(y));
  const addDice = k => { if (me.dice?.length && f.list[f.turn] === me) { for (let i = 0; i < k; i++) me.dice.push({ v: d(6), used: false }); return `rolls ${k} more Action Di${k === 1 ? 'e' : 'ce'}: ${me.dice.slice(-k).map(y => y.v).join(', ')}`; } me.adj = (me.adj || 0) + k; return `+${k} Action Di${k === 1 ? 'e' : 'ce'} on the ship’s next roll`; };
  let m;
  if (me) {
    // what works "this turn" (more dice, rerolls, bonuses to this turn's attacks) needs your ship's own turn
    if (f.list[f.turn] !== me && !DODGE.test(t) && !/for this fight/i.test(t) && /\bthis turn\b|\breroll all your Action Dice\b|\bEvery Action Die showing\b/i.test(t)) return 'NOTNOW';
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
  const h = HEAL.exec(t); if (h && (by || tgt)) { const on = tgt && ours(tgt) && !isShip(tgt) ? tgt : by; if (on && !isShip(on) && on.hp >= on.max) return `FULL:${on.name}`; const a = amount(h[1], h[2], h[3], 0, stats); heal(f, on, a.t, `${a.s} = ${a.t}: `); return `heals ${on.name} (${a.t})`; }
  m = /\+(\d+)\s+Armor\b/i.exec(t); if (m && (tgt || by)) { const on = tgt && ours(tgt) && !isShip(tgt) ? tgt : by; if (on && !isShip(on)) { on.armor = (on.armor || 0) + Number(m[1]); return `${on.name} gets +${m[1]} Armor`; } }
  if (/\bRemove all status conditions from all allies\b/i.test(t)) { for (const y of mine) if (y.st) y.st = Object.fromEntries(Object.entries(y.st).filter(([s]) => s === 'immunity')); return 'every ally’s conditions are gone'; }
  m = /\bbecomes? Immune for (\d+) turns?/i.exec(t); if (m && tgt && ours(tgt)) { addSt(f, tgt, 'immunity', Number(m[1])); return `${tgt.name} is Immune`; }
  return '';
}
/** The multiplayer guide's scaling, on (every enemy more Health, extra copies of the toughest, bosses more moves) or off again. Optional:
 * off unless the voyage turns it on (v.d.scale) or the runner ticks it in the fight's first round. */
function scaleFight(f, on) {
  if (on) { const n = f.list.filter(y => y.k === 'pc' && !y.gone).length, s = scaling(n); if (!s) { f.log.push(`The book’s guide has nothing for ${n} player${n === 1 ? '' : 's'}.`); return true; }
    const foes = f.list.filter(y => !ours(y) && y.k === 'foe'); for (const y of foes) { y.max += s.hp; y.hp += s.hp; if (diffOf(y) === 'boss') y.acts = (y.acts || 1) + s.boss; }
    const top = [...foes].sort((a, b) => (RANK[diffOf(b)] || 0) - (RANK[diffOf(a)] || 0))[0], copy = top?.own ? { ...top.own.stats, name: top.own.name, diff: top.own.diff, hp: top.max - s.hp, armor: top.armor, dmg: /^(.*) damage\.$/.exec(top.own.moves?.[0]?.text || '')?.[1] || '' } : top?.ref;
    const extra = copy && s.extra ? addRows(f, Array(s.extra).fill(copy), true) : [];
    for (const y of extra) { y.max += s.hp; y.hp += s.hp; }
    f.scaled = { n, hp: s.hp, boss: s.boss, ids: extra.map(y => y.id) }; f.log.push(`Scaled for ${n} players: every enemy +${s.hp} Health${extra.length ? `, ${extra.length} more` : ''}${s.boss && foes.some(y => diffOf(y) === 'boss') ? `, bosses +${s.boss} move${s.boss === 1 ? '' : 's'} a turn` : ''}.`); return true; }
  if (!f.scaled) return false;
  const now = f.list[f.turn], sc = f.scaled; f.list = f.list.filter(y => !sc.ids.includes(y.id)); for (const y of f.list.filter(z => !ours(z) && z.k === 'foe')) { y.max = Math.max(1, y.max - sc.hp); y.hp = Math.max(0, Math.min(y.max, y.hp - sc.hp)); if (diffOf(y) === 'boss') y.acts = Math.max(1, (y.acts || 1) - sc.boss); }
  f.turn = Math.max(0, f.list.indexOf(now)); f.scaled = null; f.log.push('Back to the book’s numbers (no scaling).'); return true;
}
/** Your ship's dice, modules, repairs and Escape belong to its own turn: false, or true with a line in the log saying so. */
const notShipTurn = (f, me) => { if (f.list[f.turn] === me) return false; f._nopay = true; f.log.push(`Not ${me.name}’s turn: its Action Dice are rolled and spent on its own turn (Boost Escape works any time).`); return true; };
const GM_ONLY = ['move', 'beaten', 'gone', 'ally', 'first', 'add', 'loot', 'expmode', 'drop', 'gave', 'scale', 'begin'];
// ------------------------------------------------------------------ Malware: whoever fails to cast a HACK rolls on the Malware table (read from the packs)
const malTable = () => get('tables', 'malware') || AP.tables.find(t => /malware/i.test(`${t.id} ${t.name}`) && t.dice);
/** The cybertech the Malware rule names as stopping it when your Mind beats the enemy's (its [[g:…]] link), or ''. */
const firewall = () => /\[\[g:([a-z0-9-]+)/i.exec(get('rules', 'malware')?.text || '')?.[1] || '';
const hasGear = (c, id) => !!c && !!id && [...(c.cyber || []), ...(c.memory || []), ...(c.inv || []).map(y => y?.id)].some(y => (y?.id || y) === id);
/** A Spacefarer's (or hired crew's) HACK failed: a Malware roll waits for its button, unless their firewall stops it (Mind higher than the enemy's). */
function malwareDue(f, by, mine, theirs, crew) {
  if (!by || !ours(by) || isShip(by) || !malTable()) return;
  const fw = firewall(), c = by.k === 'pc' ? (crew || []).find(y => y.id === by.ref) : null;
  if (fw && hasGear(c, fw) && mine > theirs) { f.log.push(`${by.name}’s ${get('gear', fw)?.name || 'firewall'}: Mind ${mine} beats ${theirs}, so no Malware.`); return; }
  f.mal = [...(f.mal || []).filter(y => !y.done).slice(-11), { id: uid(), by: by.id, r: f.round }];
}
/** Rolls the Malware table for x and does what the row says: Energy off the sheet (booked like a cost), damage, a condition for some turns,
 *  and a HACK learnt (a table the row points to, its gear onto the sheet). House rule: Armor doesn't stop Malware damage (it's in your own systems). */
function malwareRoll(f, x) {
  const t = malTable(); if (!t) { f.log.push('There’s no Malware table in your books.'); return; }
  const r = onT(t), row = r.row || {}, words = `${row.name || ''}. ${row.text || ''}`, sheetId = x.k === 'pc' ? x.ref : '';
  f.log.push(`**${x.name}** rolls on [[t:${t.id}]]: ${r.n}, **${row.name || 'nothing'}**${row.text && row.text !== row.name ? `: ${row.text}` : '.'}`);
  const en = Number(row.costs?.energy) || Number(/\blose\s+(\d+)\s+Energy/i.exec(words)?.[1]) || 0;
  if (en) { if (sheetId && !f.sim) { addBill(f, { ch: sheetId, cost: { energy: en } }); f.log.push(`${en} Energy comes off ${x.name}’s sheet.`); } else if (!sheetId) f.log.push(`${x.name} has no sheet: the Energy loss is left to you.`); }
  const dmg = Number(/\btakes?\s+(\d+)\s+damage/i.exec(words)?.[1]) || 0; if (dmg && x.hp > 0) hurt(f, x, dmg, { armor: true, direct: false }, 'Malware: ');
  for (const m of words.matchAll(/\b(Stunned|Shocked|Silenced|Breached|Overheated)\s+for\s+(\d+)\s+turns?/gi)) { const s = stId(m[1]); if (s && addSt(f, x, s, Number(m[2]))) f.log.push(`${x.name}: ${stName(s)} for ${m[2]} turn${m[2] === '1' ? '' : 's'}.`); }
  const learnt = [];
  for (const tid of row.then || []) { const t2 = get('tables', tid); if (!t2) continue; const r2 = onT(t2), g = (r2.row?.gear || []).map(id => get('gear', id)).find(Boolean); if (g) learnt.push(g); f.log.push(`${t2.name}: ${r2.n}, **${g?.name || r2.row?.name || 'nothing'}**.`); }
  if (learnt.length) { if (sheetId && !f.sim) { addBill(f, { ch: sheetId, cost: {}, gain: learnt.map(g => g.id) }); f.log.push(`${learnt.map(g => g.name).join(', ')} goes on ${x.name}’s sheet (a free memory slot, else the inventory).`); } else f.log.push(f.sim ? 'Only a Combat Sim: nothing is learnt.' : `${x.name} has no sheet to learn it on.`); }
}
/** Learning gear from a fight (a Malware row's HACK): a free memory slot for a HACK or drone, else the inventory. */
const learn = (c, g) => { if (['hack', 'master', 'drone'].includes(g.kind) && (c.memory || []).filter(Boolean).length < (CR.memorySlots ? CR.memorySlots(c) : 3) && !(c.memory || []).includes(g.id)) { c.memory = [...(c.memory || []).filter(Boolean), g.id]; return true; } return !!CR.addInv?.(c, { id: g.id, name: g.name }); };
const stunnedNow = (f, by) => !!by && f.list[f.turn] === by && by.skip;
/** A Challenge Roll with stat k that an item said to pass without rolling (an item whose text says so): used up, and true. */
function usePass(f, x, k) { if (!x?.pass?.includes(k)) return false; x.pass = null; f.log.push(`${x.name}’s ${SNAME[k]} Challenge Roll is a success without rolling (the item used for it).`); return true; }
// ------------------------------------------------------------------ weapon mods, read from their words: the ones that work by themselves
const modWords = g => String(g?.text || '').replace(/\*\*/g, '');
const paidMod = g => /\b(?:pay|spend)\s+\d+\s+Energy\b/i.test(modWords(g));
/** A weapon's mods that change its attacks by themselves (one you pay Energy for is the player's to do by hand). */
const weaponMods = ids => (Array.isArray(ids) ? ids : []).slice(0, 4).map(id => get('gear', str(id, 60))).filter(g => g && g.kind === 'mod' && !paidMod(g));
/** A weapon attack with its mods, in the book's order for damage: the roll and its stat, flat bonuses, multipliers, then what comes off. */
function modAttack(f, op, by, tgt, label, stats, mods, weak) {
  const plus0 = num(op.plus, -20, 50), notes = [], sts = [], hot = tgt.st?.overheat > 0;
  let r = calc(op.dice, stats, plus0, !!op.max); if (!r) return false;
  if (!op.max && mods.some(g => /\broll\s+the\s+base\s+damage\s+twice\s+and\s+keep\s+the\s+higher/i.test(modWords(g)))) { const r2 = calc(op.dice, stats, plus0); if (r2 && r2.t > r.t) r = r2; notes.push(`rolled twice, kept ${r.t}`); }
  let n = r.t, ignA = false, direct = true, noImm = false, cut = weak;
  for (const g of mods) { const t = modWords(g);
    const hi = /\+(\d+)\s+damage\b[^.]*?\b(?:your|its)\s+(VIG|GRA|MIN|TEC)\s+is\s+higher\s+than\s+the\s+(?:target|enemy)/i.exec(t);
    if (hi) { const k = STAT[hi[2].toUpperCase()], a = stats[k] || 0, b = rowStat(tgt, k); if (a > b) { n += Number(hi[1]); notes.push(`+${hi[1]} ${g.name}: ${hi[2].toUpperCase()} ${a} against ${b}`); } else notes.push(`no ${g.name} bonus: ${hi[2].toUpperCase()} ${a} isn’t higher than ${b}`); }
    if (/\bstat\s+counts\s+double\b/i.test(t)) { const k = /\b(VIG|GRA|MIN|TEC)\b/i.exec(String(op.dice))?.[1]; if (k) { n += stats[STAT[k.toUpperCase()]] || 0; notes.push(`${g.name}: ${k.toUpperCase()} counts twice`); } }
    if (/\bignores?\s+(?:the\s+target'?s|enemy)\s+Armor\b/i.test(t)) { ignA = true; notes.push(`${g.name}: ignores Armor`); }
    if (/\bAgainst\s+Overheated\s+enemies\b/i.test(t) && hot) { if (/\bArmor\b/i.test(t)) ignA = true; if (/\bnegative\s+bonuses\b/i.test(t)) cut = 0; if (/\bImmunity\b/i.test(t)) noImm = true; notes.push(`${g.name}: the target is Overheated`); }
    const s = /\bIf\s+the\s+base\s+damage\s+die\s+shows\s+(\d)(?:\s+or\s+(\d))?,\s*the\s+target\s+is\s+(\w+)\s+for\s+(\d+)\s+turns?/i.exec(t);
    if (s && r.d && [Number(s[1]), Number(s[2] || s[1])].includes(r.d) && stId(s[3])) sts.push({ s: stId(s[3]), n: Number(s[4]), g: g.name });
  }
  const half = mods.find(g => /\bhalf\s+damage\b/i.test(modWords(g)));
  if (half) { n = Math.floor(n / 2); notes.push(`${half.name}: half damage`); if (/\bno\s+longer\s+count\s+as\s+direct|\bnot\s+direct\s+damage/i.test(modWords(half))) direct = false; }
  if (cut) { n = Math.max(0, n - cut); notes.push(`−${cut} this turn`); }
  f.log.push(`**${by.name}** attacks ${tgt.name} with **${label}**: ${r.s} = ${r.t}${op.max ? ' (1 Hyperdrive: at its highest)' : ''}${notes.length ? ` (${notes.join('; ')})` : ''}${n !== r.t ? `, so ${n}` : ''}${direct ? '' : ', not direct damage'}.`);
  if (hurt(f, tgt, n, { armor: ignA, direct, noImm }) > 0 && direct) dealtDirect(f, by);
  for (const s of sts) if (tgt.hp > 0 && addSt(f, tgt, s.s, s.n)) f.log.push(`${s.g}: the base die showed ${r.d}, so ${tgt.name} is ${stName(s.s)} for ${s.n} turn${s.n === 1 ? '' : 's'}.`);
  const back = mods.reduce((a, g) => a + (Number(/\bget\s+back\s+(\d+)\s+Energy\s+every\s+time\s+you\s+attack/i.exec(modWords(g))?.[1]) || 0), 0);
  if (back && by.k === 'pc' && !f.sim) { addBill(f, { ch: by.ref, back: { energy: back } }); f.log.push(`${by.name} gets ${back} Energy back (on the sheet, up to full Energy).`); }
  return true;
}
// ------------------------------------------------------------------ loot: to a sheet, or into the Cargo Hold
const CARGO = 6;      // the Cargo Hold's slots (as the market and the hex rewards count them)
/** One part of the rolled loot: { row, e } (e: what it gives), or null when it gives nothing. k: "<loot>-<step>". */
const lootPart = (f, k) => { const m = /^(\d+)-(\d+)$/.exec(String(k || '')); if (!m) return null; const st = f.loot?.[+m[1]]?.steps?.[+m[2]], row = st ? get('tables', st.table)?.rows?.[st.at] : null, e = row ? safe(() => EF.rowOffers(row).plain, null) : null; return row && e && !EF.isEmpty(e) ? { row, e } : null; };
/** What of a loot part the Cargo Hold can take: its items, money for the crew purse, and the rest (only a Spacefarer can take that). */
const cargoSplit = e => { const rest = [], purse = {}; for (const [k, n] of Object.entries(e.add || {})) { if ((EF.SHIP_KEYS || []).includes(k)) continue; if ((k === 'serum' || k === 'scraps') && typeof n === 'number' && n > 0) purse[k] = n; else rest.push(`${n} ${k}`); }
  if (Object.keys(e.favor || {}).length || e.stats || e.statPick || (e.fill || []).some(k => !(EF.SHIP_KEYS || []).includes(k))) rest.push('Favor, stats or a refill'); if ((e.rand || []).length) rest.push('a random item'); return { gear: e.gear || [], purse, rest }; };
const cargoFree = (f, v) => cargoCap(v) - (v?.d?.ship?.cargo || []).length - (f.cargoIn || []).length;
function toCargoIn(f, e) { const r = cargoSplit(e), sp = splitShip(e).ship; if (sp) f.shipIn = [...(f.shipIn || []), sp].slice(-20); f.cargoIn = [...(f.cargoIn || []), ...r.gear.map(id => ({ id, name: get('gear', id)?.name || id, n: 1 }))].slice(0, CARGO); for (const [k, n] of Object.entries(r.purse)) f.purseIn = { ...(f.purseIn || {}), [k]: (Number(f.purseIn?.[k]) || 0) + n }; }
/** Why a loot act can't be done ('' when it can): after a win only, once, and where it fits (a sheet's free slots, as they'll be once what's booked on it is taken). */
function lootWhy(f, op, v, crew) {
  if (!state(f).won || f.sim) return 'loot can only be taken after a win';
  if (op.do === 'lootrest') return '';
  const k = str(op.k, 12), p = lootPart(f, k); if (!p) return 'that part of the loot isn’t there';
  if (f.taken?.[k]) return `it was already taken (${f.taken[k]})`;
  const to = str(op.to, 24);
  if (to === 'cargo') { const r = cargoSplit(p.e); if (r.rest.length) return `${r.rest.join(', ')} can only go to a Spacefarer: pick one`; if (r.gear.length > cargoFree(f, v)) return `the Cargo Hold is full (${cargoCap(v)} slots): give it to a Spacefarer`; return ''; }
  const c = (crew || []).find(y => y.id === to); if (!c) return 'pick whose sheet it goes to';
  let s = c; for (const b of f.bill || []) if (!b.done && b.ch === to) s = payBillAll(s, b).c;
  if (op.swap) { const sw = str(op.swap, 60); if (!(s.inv || []).some(y => y.id === sw)) return `${c.name || 'That Spacefarer'} hasn’t got that to swap`; if (cargoFree(f, v) < 1) return 'the Cargo Hold is full, so nothing can be swapped into it'; s = { ...s, inv: (s.inv || []).filter(y => y.id !== sw) }; }
  const part = splitShip(p.e).sheet, miss = part ? safe(() => EF.applyEffect(part, { c: s, rng: () => 0.5 }).missed, []) || [] : [];
  return miss.length ? `no room on ${c.name || 'that sheet'} for ${miss.join(', ')}: pick the Cargo Hold, or swap something on the sheet into the Cargo Hold` : '';
}
/** Applies one thing done in a fight to f (a copy). Returns false when it changes nothing. v: the voyage (for the mode). ctx.crew: the sheets aboard. */
export function apply(f, op, v, ctx = {}) {
  ctx = { ...ctx, v };
  const x = op.id ? rowOf(f, String(op.id)) : null, by = op.by ? rowOf(f, String(op.by)) : null, who = op.name ? `${(str(op.name, 40))}: ` : '';
  if (by && stunnedNow(f, by) && ['attack', 'item', 'hack', 'escape', 'deploy', 'drone', 'skill'].includes(op.do)) { f._nopay = true; f.log.push(`${by.name} is Stunned and loses this turn: nothing done.`); return true; }
  switch (op.do) {
    case 'next': { if (op.then === 'apply') for (let k = 0; k < 12; k++) { const was = JSON.stringify(f.pend || []); for (const p of [...(f.pend || [])]) if (op.sure || !dodgeHeld(f, p, ctx)) applyPend(f, p, ctx); goOn(f); if (JSON.stringify(f.pend || []) === was) break; }
      const w = (f.pend || []).length, hd = op.then === 'apply' && !op.sure ? (f.pend || []).filter(p => dodgeHeld(f, p, ctx)).length : 0;
      if (w) f.log.push(`${w} effect${w === 1 ? ' is' : 's are'} still waiting under “To apply”${hd ? ` (${hd} kept for a Dodge: ${dodgeWho(f, ctx)})` : ''}.`); next(f); return true; }
    // a wrongly skipped turn: anyone asks, whoever runs the voyage (or a game master) puts the fight back as it was before the last Next turn
    case 'backask': { if (!f.undo) return false; f.backAsk = { u: str(op.u, 40), nm: str(op.nm || op.name, 40), at: Date.now() }; f.log.push(`${who}asks to go back to ${f.undo.name || 'the last'}’s turn (whoever runs the voyage says yes or no).`); return true; }
    case 'backno': { if (!f.backAsk) return false; delete f.backAsk; f.log.push(`${who}No going back: the fight goes on from here.`); return true; }
    case 'back': { const u = f.undo; if (!u?.list) return false; f.round = u.round; f.turn = u.turn; f.list = u.list; f.pend = u.pend || []; f.mal = u.mal || []; delete f.undo; delete f.backAsk;
      f.turnAt = Date.now(); f.log.push(`**${who}Back to ${u.name || 'the last'}’s turn.** What happened after it was skipped is undone (this log keeps it).`); return true; }
    case 'hit': case 'heal': { if (!x) return false; const n = num(op.n, 0, 999); if (!n) return false; if (op.do === 'heal') heal(f, x, n, who); else hurt(f, x, n, { armor: !!op.pierce, shields: !!op.pierce }, who); return true; }
    case 'beaten': { if (!x) return false; const was = x.hp; x.hp = 0; x.gone = false; downLine(f, x); if (was > 0) afterDown(f, x); return true; }
    case 'gone': if (!x) return false; x.gone = !x.gone; f.log.push(`${(x.name)} ${x.gone ? 'leaves the fight (not beaten)' : 'is back in the fight'}.`); if (x.gone && f.list[f.turn] === x) next(f); return true;
    case 'ally': if (!x || x.k === 'pc' || x.k === 'crew' || x.k === 'myship') return false; x.ally = !x.ally; f.log.push(`${(x.name)} is ${x.ally ? 'on the crew’s side' : 'an enemy again'}.`); return true;
    case 'move': { if (!x || !data(x)) return false; if (f.list[f.turn] === x && x.skip) { f.log.push(`${x.name} skips this turn: no move.`); return true; } enemyMove(f, x, 0, undefined, ' (a move rolled by hand)'); extraTurns(f, x); return true; }
    case 'st': { if (!x || !/^[a-z-]{2,20}$/.test(op.s || '')) return false; x.st ||= {}; const n = num((x.st[op.s] || 0) + num(op.n, -99, 99), 0, 99); if (n) x.st[op.s] = n; else delete x.st[op.s]; return true; }
    case 'sh': { if (!x || !isShip(x)) return false; const k = num(op.by, -9, 9); if (k > 0) addShields(f, x, k); else x.sh = num((x.sh || 0) + k, 0, 20); return true; }
    case 'max': if (!x) return false; x.max = num(op.n, 1, 999); x.hp = Math.min(x.hp, x.max); return true;
    case 'apply': { const p = (f.pend || []).find(y => y.id === op.p); if (!p) return false; applyPend(f, p, ctx); goOn(f); return true; }
    case 'applyall': { if (!f.pend?.length) return false; const held = []; for (const p of [...f.pend]) { if (!op.sure && dodgeHeld(f, p, ctx)) held.push(p); else applyPend(f, p, ctx); }
      if (held.length) f.log.push(`${held.length} hit${held.length === 1 ? '' : 's'} kept waiting: ${dodgeWho(f, ctx)} can still Dodge ${held.length === 1 ? 'it' : 'them'}. Press its own Apply to take ${held.length === 1 ? 'it' : 'them'} without a dodge.`); goOn(f); return true; }
    case 'drop': { const p = (f.pend || []).find(y => y.id === op.p); if (!p) return false; f.pend = f.pend.filter(y => y !== p); f.log.push(`${who}skipped, not applied: ${pendWords(f, p)}.`); goOn(f); return true; }
    case 'first': { const now = f.list[f.turn]; f.list.sort((a, b) => ours(b) - ours(a)); if (f.space) f.list.forEach((y, i) => { y.init = i + 1; }); f.turn = 0; f.pend = []; f.first = true; f.log.push('The crew moves first.'); if (f.list[0] !== now && !f.wait) startTurn(f); return true; }
    case 'begin': { if (!f.wait) return false; delete f.wait; f.log.push(`${who}**The fight begins.**`); startTurn(f); return true; }
    // a Spacefarer who came aboard (or left the fight) joins it: d10 + Grace for the turn order, acting from the next round (house reading)
    case 'join': { if (f.space || f.cyber || f.sim) return false; const c = (ctx.crew || []).find(y => y.id === str(op.ch, 24)); if (!c || !alive(c)) return false;
      const old = f.list.find(y => y.k === 'pc' && y.ref === c.id && !y.board); if (old && !old.gone) return false;
      if (old) { old.gone = false; old.back = 0; old.join = f.round + 1; f.log.push(`${who}**${old.name}** is back in the fight (from the next round).`); return true; }
      const y = pcRow(c); y.d10 = d(10); y.init = y.d10 + (y.gra || 0); y.join = f.round + 1; const at = f.list.findIndex(z => (z.init || 0) < y.init), i = at < 0 ? f.list.length : at; f.list.splice(i, 0, y); if (i <= f.turn) f.turn++; names(f.list);
      f.log.push(`${who}**${y.name}** joins the fight: d10 ${y.d10} + Grace ${y.gra || 0} = ${y.init} in the turn order, acting from the next round (house reading: the book doesn't say).`); return true; }
    case 'attack': case 'item': case 'hack': {
      if (!by) return false; const tgt = rowOf(f, String(op.tgt || '')), label = (str(op.label, 60)), weak = by.weakNow || 0, plus = num(op.plus, -20, 50) - weak, stats = Object.fromEntries(Object.keys(STAT).map(k => [STAT[k], num(op.stats?.[STAT[k]], -5, 20) + (Number(by.buff?.[STAT[k]]) || 0) + (Number(by.turnBuff?.[STAT[k]]) || 0)]));
      if (op.cyber && by.st?.silence > 0) { f._nopay = true; f.log.push(`${by.name} is Silenced: cybertech is switched off.`); return true; }
      const noHit = by.noDirect ? `${by.name} can’t deal direct damage this turn` : '', weakWords = weak ? ` (−${weak} this turn)` : '';
      const them = f.list.filter(y => !ours(y) && up(y) && isShip(y) === isShip(by) && (isShip(y) || (y.board || '') === (by.board || '')));
      if (op.do === 'hack') { const foe = tgt && !ours(tgt) ? tgt : topFoe(f, by, isShip(by)), theirs = rowStat(foe || {}, 'min'), mine = stats.min, text = str(op.text, 400);
        if (foe && hackProof(foe)) { f.log.push(`**${(by.name)}** runs **${label}** on ${foe.name}: HACKS have no effect on it.`); return true; }
        const br = foe?.st?.breach > 0, auto = br || (!!foe && usePass(f, by, 'min')), c = auto ? { a: 0, b: 0, win: true } : ch(mine, theirs, 'fail');
        f.log.push(`**${(by.name)}** runs **${label}**${foe ? ` on ${(foe.name)}` : ''}: ${auto ? (br ? `${foe.name} is Breached, so it works.` : 'no roll needed, it works.') : `d10 ${c.a} + Mind ${mine} = ${c.a + mine} against d10 ${c.b} + ${theirs} = ${c.b + theirs}: ${c.win ? 'it works.' : `it fails${get('tables', 'malware') ? ': roll on [[t:malware]]' : ''}.`}`}${c.win && text ? ` ${(text)}` : ''}`);
        if (!c.win) { woundHit(f, by); malwareDue(f, by, mine, theirs, ctx.crew); return true; }
        const fx = effect(text, 0, stats);
        if (fx.immHit && /\byou\b/i.test(text)) { by.st ||= {}; by.st.immunity = 99; by.immHit = true; by.immNote = /\bCosts?\s+(\d+)\s+Energy\s+each\s+turn[^.]*/i.exec(text)?.[0] || ''; f.log.push(`${by.name} is Immune until dealing direct damage.`); }
        if (fx.sts.length) { const to = fx.all || /\b(?:every|all)\b/i.test(text) ? them : [foe].filter(Boolean), got = []; for (const s of fx.sts) for (const y of to) if (addSt(f, y, s.s, s.n)) got.push(`${y.name}: ${stName(s.s)} for ${s.n} turn${s.n === 1 ? '' : 's'}`); if (got.length) f.log.push(`${got.join('; ')}.`);
          if (/\bswitch off (?:their|its|the enemy'?s?) passive SKILL/i.test(text)) for (const y of to) if (y.st?.silence > 0) { y.noSkill = true; f.log.push(`${y.name}’s skill is switched off while it is Silenced.`); } }
        if (foe && okDice(op.dice)) { if (fx.breachOnly && !(foe.st?.breach > 0)) f.log.push(`${foe.name} isn’t Breached: no damage.`); else if (noHit) f.log.push(`${noHit}: no damage.`);
          else { const ab = f.bn?.alien && alienOf(foe) ? f.bn.alien : 0, r = calc(op.dice, stats, plus + ab, !!op.max); if (ab) f.log.push(`${f.bn.alienName}: +${ab} damage against ${foe.name} (an alien creature).`); if (r) { const two = fx.breachDbl && foe.st?.breach > 0 && !fx.breachOnly, n2 = two ? r.t * 2 : r.t; f.log.push(`Damage: ${(r.s)} = ${r.t}${two ? `, doubled against a Breached target = ${n2}` : ''}${op.max ? ' (1 Hyperdrive: at its highest)' : ''}${weakWords}.`); if (hurt(f, foe, n2) > 0) dealtDirect(f, by); } } }
        return true; }
      if (op.do === 'item') { const t = str(op.text, 400), rs = /\b(VIGOR|GRACE|MIND|TECH|VIG|GRA|MIN|TEC)\s+Challenge\s+Roll\s+against/i.exec(t);
        // healing and Energy go to the ally picked for it (never the attack's target); a heal on someone at full Health uses nothing up
        const al = op.ally ? rowOf(f, String(op.ally)) : null, mate = al && ours(al) && !isShip(al) && !al.gone ? al : null;
        if (!rs && HEAL.exec(t) && !ENERGY_BACK.test(t)) { const on = mate || (tgt && ours(tgt) && !isShip(tgt) ? tgt : by); if (on.hp >= on.max) { f._nopay = true; f.log.push(`${on.name} is already at full Health: ${label} isn’t used.`); return true; } }
        f.log.push(`**${(by.name)}** uses **${label}**${t ? `: ${(t)}` : '.'}`);
        if (rs) { const k = SW[rs[1].toUpperCase()], top = topFoe(f, by, isShip(by)); if (top) { const mine = stats[k] || 0, theirs = rowStat(top, k), free = usePass(f, by, k), c = free ? { a: 0, b: 0, win: true } : ch(mine, theirs, 'fail');
          if (!free) f.log.push(`${SNAME[k]} roll against ${top.name}: d10 ${c.a} + ${mine} = ${c.a + mine} against d10 ${c.b} + ${theirs} = ${c.b + theirs}: ${c.win ? 'a success.' : 'it misses.'}`); if (!c.win) { woundHit(f, by); return true; } } }
        // Energy back ("restores d6 + TEC Energy"): it goes on the sheet of the one it's for (that sheet's page adds it, up to full Energy)
        const en = /\b(?:restores?|regains?|gets?\s+back)\s+(\d*d\d+|\d+)(?:\s*\+\s*(VIG|GRA|MIN|TEC))?\s+Energy\b/i.exec(t);
        if (en) { const a = amount(en[1], en[2] ? '+' : null, en[2], 0, stats), on = (mate?.k === 'pc' ? mate : null) || (tgt && ours(tgt) && tgt.k === 'pc' ? tgt : by);
          if (f.sim) f.log.push(`Energy: ${a.s} = ${a.t} (only a Combat Sim: Energy goes back to what it was anyway).`);
          else if (on.k !== 'pc') f.log.push(`Energy: ${a.s} = ${a.t}. ${on.name} has no sheet: add it by hand.`);
          else { addBill(f, { ch: on.ref, back: { energy: a.t } }); f.log.push(`Energy: ${a.s} = ${a.t}, back on ${on.name}’s sheet (up to full Energy).`); }
          return true; }
        // an extra Side Action next turn
        if (/\bextra\s+Side\s+Actions?\b/i.test(t) && /\bnext\s+turn\b/i.test(t)) { by.sideNext = (Number(by.sideNext) || 0) + 1; f.log.push(`${by.name} gets 1 extra Side Action on their next turn.`); return true; }
        // passing a Challenge Roll without rolling ("pass one VIG or GRA Challenge Roll"): the next such roll in this fight is a success
        const ps = /\bpass\s+one\s+(VIG|GRA|MIN|TEC)(?:\s+or\s+(VIG|GRA|MIN|TEC))?\s+Challenge\s+Roll/i.exec(t);
        if (ps && !/\boutside\s+combat\b/i.test(t)) { by.pass = [ps[1], ps[2]].filter(Boolean).map(s => STAT[s.toUpperCase()]); f.log.push(`${by.name}’s next ${[ps[1], ps[2]].filter(Boolean).join(' or ')} Challenge Roll in this fight is a success without rolling.`); return true; }
        const h = HEAL.exec(t); if (h) { const a = amount(h[1], h[2], h[3], 0, stats), on = mate || (tgt && ours(tgt) && !isShip(tgt) ? tgt : by); f.log.push(`Healing${on !== by ? ` ${on.name}` : ''}: ${(a.s)} = ${a.t}.`); heal(f, on, a.t); return true; }
        const fx = effect(t, 0, stats), to = fx.all ? them : [tgt && !ours(tgt) ? tgt : them[0]].filter(Boolean);
        if (fx.dmg && noHit) f.log.push(`${noHit}: no damage.`);
        else if (fx.dmg) { const dn = Math.max(0, fx.dmg.t - weak); if (rs) { f.log.push(`Damage: ${(fx.dmg.s)} = ${fx.dmg.t}${weak ? ` − ${weak} = ${dn}` : ''}.`); let any = false; for (const y of to) if (hurt(f, y, dn, { armor: fx.ignA }) > 0) any = true; if (any) dealtDirect(f, by); }
          else { f.pend.push({ id: uid(), kind: 'dmg', from: by.id, to: to.map(y => y.id), n: dn, hits: 1, ignA: fx.ignA, r: f.round }); f.log.push(`Rolled ${(fx.dmg.s)} = ${fx.dmg.t}${weak ? ` − ${weak} = ${dn}` : ''} damage for ${to.map(y => (y.name)).join(', ') || 'no one'} (apply it below, if it hits).`); } }
        const got = []; for (const s of fx.sts) for (const y of to) if (addSt(f, y, s.s, s.n)) got.push(`${y.name}: ${stName(s.s)} for ${s.n} turn${s.n === 1 ? '' : 's'}`); if (got.length) f.log.push(`${got.join('; ')}.`);
        return true; }
      if (f.noWeap && !op.cyber) { f._nopay = true; f.log.push(`No weapons in this fight: ${label} can’t be used (hacks, cybertech and items can).`); return true; }
      if (!okDice(op.dice) || (tgt && ours(tgt) === ours(by))) return false;
      // the target picked is down or gone (or none was picked): the attack goes at the next enemy standing, and the log says so
      let tg = tgt; if (!tg || !up(tg)) { tg = them[0]; if (!tg) { f._nopay = true; f.log.push(`${by.name}: there’s no enemy left to attack.`); return true; } f.log.push(`(${tgt ? `${tgt.name} is down` : 'No target picked'}: ${label} goes at ${tg.name}.)`); }
      if (noHit) { f.log.push(`${noHit}: ${label} does nothing.`); return true; }
      const ab = f.bn?.alien && alienOf(tg) ? f.bn.alien : 0; if (ab) f.log.push(`${f.bn.alienName}: +${ab} damage against ${tg.name} (an alien creature).`);
      const sv = Number(by.simVs?.[tg.ref]) || 0; if (sv) { stats.vig = (stats.vig || 0) + sv; f.log.push(`${by.name}: +${sv} VIG against ${tg.name} (won in the Combat Sim).`); }
      const mods = op.cyber ? [] : weaponMods(op.mods);
      if (!mods.length) { const r = calc(op.dice, stats, plus + ab, !!op.max); if (!r) return false;
        f.log.push(`**${(by.name)}** attacks ${(tg.name)} with **${label}**: ${(r.s)} = ${r.t}${op.max ? ' (1 Hyperdrive: at its highest)' : ''}${weakWords}.`); if (hurt(f, tg, r.t) > 0) dealtDirect(f, by); return true; }
      return modAttack(f, { ...op, plus: num(op.plus, -20, 50) + ab }, by, tg, label, stats, mods, weak);
    }
    case 'deploy': { const g = get('gear', str(op.g, 60)); if (!by || g?.kind !== 'drone') return false; if (by.st?.breach > 0) { f.log.push(`${by.name} is Breached: no drones.`); return true; } by.drones ||= []; if (by.drones.includes(g.id)) return false; by.drones.push(g.id);
      const pas = /Passive\s*\(([^)]*)\):\s*([^.]*\.)/i.exec(g.text || ''); f.log.push(`**${by.name}** deploys **${g.name}**${pas ? ` (${pas[1]}: ${pas[2]})` : '.'}`);
      const tb = pas && /\+(\d+)\s+(VIG|GRA|MIN|TEC)\s+for this fight/i.exec(pas[2]); if (tb) by.buff = { ...(by.buff || {}), [SW[tb[2]]]: (by.buff?.[SW[tb[2]]] || 0) + Number(tb[1]) }; return true; }
    case 'drone': { const g = get('gear', str(op.g, 60)), ab = droneAbilities(g)[num(op.k, 0, 9)]; if (!by || !ab || !(by.drones || []).includes(g.id)) return false; if (by.st?.breach > 0) { f.log.push(`${by.name} is Breached: no drones.`); return true; }
      const stats = Object.fromEntries(Object.entries(cleanStats(op.stats)).map(([k, n]) => [k, n + (Number(by.buff?.[k]) || 0) + (Number(by.turnBuff?.[k]) || 0)])), fx = effect(ab.text, 0, stats), tgt = rowOf(f, String(op.tgt || '')), them = f.list.filter(y => !ours(y) && up(y) && !isShip(y)), to = fx.all ? them : [tgt && !ours(tgt) && up(tgt) ? tgt : them[0]].filter(Boolean);
      f.log.push(`**${by.name}**’s **${g.name}**: ${ab.name}: ${ab.text}${op.paid ? ` (${str(op.paid, 60)})` : ''}`);
      if (fx.dmg) { f.log.push(`Damage: ${fx.dmg.s} = ${fx.dmg.t} (not direct damage).`); for (const y of to) for (let i = 0; i < (fx.hits || 1); i++) hurt(f, y, fx.dmg.t, { direct: false, armor: fx.ignA }); }
      for (const s of fx.sts) for (const y of to) if (addSt(f, y, s.s, s.n)) f.log.push(`${y.name}: ${stName(s.s)} for ${s.n} turn${s.n === 1 ? '' : 's'}.`);
      if (fx.heal) { const al = op.ally ? rowOf(f, String(op.ally)) : null; heal(f, al && ours(al) && !isShip(al) ? al : tgt && ours(tgt) ? tgt : by, fx.heal.t); } return true; }
    case 'skill': {
      const r = get('roles', str(op.role, 40)), k = num(op.k, 0, 9), s = r?.skills?.[k]; if (!s || !(f.roles || []).includes(r.id)) return false;
      const key = `${str(op.who, 24)}.${r.id}.${k}`.replace(/[^A-Za-z0-9_:-]/g, '-'); f.usedSk ||= {}; if (f.usedSk[key]) return false;
      const t = String(s.text || ''), fuel = Number(s.cost?.fuel) || Number(/\bSpend (\d+) Fuel\b/i.exec(t)?.[1]) || 0, me = f.space ? myShip(f) : null;
      if (fuel && (Number(v?.d?.ship?.fuel ?? 20) - (f.fuel || 0)) < fuel) { f.log.push(`${s.name} needs ${fuel} Fuel, and the ship hasn’t got it.`); return true; }
      const did = skillDo(f, t, { me, by, stats: cleanStats(op.stats), tgt: rowOf(f, String(op.tgt || '')), p: str(op.p, 20), ally: op.ally ? rowOf(f, String(op.ally)) : null }); if (did === false) return false;
      if (String(did).startsWith('FULL:')) { f._nopay = true; f.log.push(`${String(did).slice(5)} is already at full Health: ${s.name} isn’t used.`); return true; }
      if (did === 'NOTNOW') { f._nopay = true; f.log.push(`${s.name} works on your ship’s own turn: wait for it.`); return true; }
      f.usedSk[key] = 1; if (fuel) f.fuel = (f.fuel || 0) + fuel;
      f.log.push(`**${str(op.name, 40) || r.name}** uses **${s.name}**${fuel ? ` (${fuel} Fuel)` : ''}${op.paid ? ` (${str(op.paid, 60)})` : ''}: ${did || t}`); goOn(f); return true; }
    case 'note': { const t = str(op.text, 300).trim(); if (!t) return false; f.log.push(`${by ? `**${(by.name)}**: ` : who}${(t)}`); return true; }
    case 'roll': { if (!okDice(op.dice)) return false; const r = R(String(op.dice).replace(/[×x*]/g, '')); f.log.push(`${who}rolls ${(r.text)}.`); return true; }
    case 'escape': if (!by) return false; if (f.list[f.turn] !== by && !ctx.force) { f.log.push(`Escape is a Main action: ${by.name} tries it on their own turn.`); return true; } if (by.sym) { f.log.push(`${by.name} can never escape (an Abyssal Scar).`); return true; } return escape(f, by, false);
    case 'pilot': { const me = myShip(f); if (!me) return false; f.pilot = str(op.ch, 20); f.pilotPicked = true; me.gra = num(op.gra, 0, 20); f.log.push(`${(str(op.name, 40))} is the pilot.`); return true; }
    case 'dice': { const me = myShip(f); if (!me) return false; if (notShipTurn(f, me)) return true; if (me.dice?.length) return false;
      if (me.skip) { f._nopay = true; f.log.push(`${me.name} skips this turn: no Action Dice.`); return true; }
      if (me.rolled) { f._nopay = true; f.log.push(`${me.name} has rolled its Action Dice this turn already (none left: jammed or spent).`); return true; } rollDice(f, me); return true; }
    case 'reroll': { const me = myShip(f), dv = me?.dice?.[num(op.i, 0, 20)]; if (me && notShipTurn(f, me)) return true; if (!dv || dv.used) return false;
      if (op.src === 'hyper') { if (!op.paid) return false; } else if ((me.rr || 0) > 0) me.rr--; else return false;
      const was = dv.v; dv.v = d(6); f.log.push(`${me.name} rerolls a ${was}${op.src === 'hyper' ? ` (1 Hyperdrive from ${str(op.paid, 40)})` : ' (the Engines’ reroll this turn)'}: ${dv.v}.`); return true; }
    case 'adj': { const me = myShip(f); if (!me) return false; me.adj = num((me.adj || 0) + num(op.by, -3, 3), -6, 6); return true; }
    case 'plus': { const me = myShip(f); if (!me) return false; me.plus = num(op.n, 0, 20); return true; }
    case 'mod': { const me = myShip(f); if (me && notShipTurn(f, me)) return true; return !!me && useModule(f, me, String(op.mod || ''), num(op.i, 0, 20), String(op.tgt || ''), str(op.paid, 80)); }
    case 'sescape': { const me = myShip(f); if (me && notShipTurn(f, me)) return true; const free = (me?.dice || []).map((y, i) => [y, i]).filter(([y]) => !y.used).sort((a, b) => a[0].v - b[0].v); if (free.length < 2) { f._nopay = true; if (me) f.log.push('Escape takes 2 of your ship’s Action Dice, on its own turn: not enough left.'); return !!me; } if (f.flag?.boostOnly) return false;
      if (me.pinNow) { f.log.push(`${me.name} can’t escape this turn.`); return true; } if ((f.sym || []).includes(f.pilot)) { f.log.push('The pilot can never escape (an Abyssal Scar).'); return true; } if (f.noEsc) { f._nopay = true; f.log.push(`No escape from this fight (${f.noEscWhy || 'the Wanted twist'}).`); return true; }
      free[0][0].used = free[1][0].used = true; return escape(f, me, true); }
    case 'boost': { const me = myShip(f); if (!me) return false; if ((f.sym || []).includes(f.pilot)) { f.log.push('The pilot can never escape (an Abyssal Scar).'); return true; } if (f.noEsc) { f._nopay = true; f.log.push(`No escape from this fight (${f.noEscWhy || 'the Wanted twist'}).`); return true; }
      const cost = f.freeBoost ? 0 : boostCost(); f.fled = true; f.boost = true; f.boostFuel = cost; me.sh = 0; f.log.push(`**Boost Escape:** ${cost ? `${cost} Fuel burned` : 'no Fuel needed'}, and the ship is gone.`); return true; }
    case 'repair': { const me = myShip(f), dv = me?.dice?.[num(op.i, 0, 20)]; if (me && notShipTurn(f, me)) return true; if (!dv || dv.used || me.once?.repair) return false; dv.used = true; (me.once ||= {}).repair = true;
      const big = /d10\s*\+\s*TEC/i.test(rolesText(f)) || !!op.big, tec = me.stats ? rowStat(me, 'tec') : num(op.tec, 0, 20), r = calc(`${big ? 'd10' : 'd6'} + TEC`, { tec });
      // the ship is who acts (the log never names a player's account, which may share a name with a Spacefarer who is gone)
      f.log.push(`**${me.name}** repairs with the ${dv.v} (${repairCost()} Scraps${op.paid ? ` from ${str(op.paid, 40)}` : ': take them from a sheet'}): ${(r.s)} = ${r.t}.`); heal(f, me, r.t); return true; }
    case 'board': { const me = myShip(f), t = rowOf(f, str(op.ship, 20)); if (!me?.boardOk || !t || t.k !== 'ship' || !isCrit(t)) return false;
      if (/\bcan'?t be boarded|cannot be boarded/i.test(`${skillText(t)} ${data(t)?.data || ''}`)) { f.log.push(`${t.name} can’t be boarded.`); return true; }
      const caps = captainOf(t), crew = ctx.crew || [], n = 1 + bonus(rolesText(f), /\bbring\s+(\d+)\s+all(?:y|ies)\b/i), pcs = (op.pcs || []).slice(0, n).map(id => crew.find(c => c.id === id)).filter(alive);
      if (!caps.length || !pcs.length) { f.log.push(caps.length ? 'Pick who boards it.' : `No captain is listed for ${t.name}: add one with “Add an enemy”.`); return true; }
      const rows = [...pcs.map(c => ({ ...pcRow(c), board: t.id })), ...foeRows(caps).map(y => ({ ...y, board: t.id, cap: t.id }))];
      f.list.splice(f.turn + 1, 0, ...rows); names(f.list); f.list.forEach((y, i) => { y.init = i + 1; }); me.boardOk = false;
      f.log.push(`**Boarding ${t.name}:** ${pcs.map(c => c.name).join(', ')} against its captain ${rows.filter(y => y.cap).map(y => y.name).join(', ')}. Beat the captain and the ship is taken.`); return true; }
    case 'add': return addRows(f, op.refs || []).length > 0;
    case 'scale': return !f.space && f.round <= 1 && !!op.on !== !!f.scaled && scaleFight(f, !!op.on);
    case 'endsim': { if (!f.sim) return false; const s = state(f); Object.assign(f, simResult(f)); f.on = false; f.won = s.won; f.pend = []; f.log.push(`${who}The Combat Sim ends${s.won ? ': won' : s.lost ? ': lost' : s.left ? ': the enemy got away' : ''}. Health and Energy go back to what they were${s.won && s.exp ? `, and the win’s ${s.exp} EXP goes on the sheet` : ''}.`); return true; }
    case 'paid': { const b = (f.bill || []).find(y => y.id === str(op.b, 12)); if (!b || b.done) return false; b.done = true; return true; }
    case 'malware': { const m = (f.mal || []).find(y => y.id === str(op.p, 12) && !y.done), x2 = m && rowOf(f, m.by); if (!m || !x2) return false; m.done = true; malwareRoll(f, x2); return true; }
    case 'loot': { const s = state(f); if (!s.won || f.sim) return false; f.looted ||= []; let any = false;
      for (const u of s.units.filter(y => y.beaten && !f.looted.includes(y.key))) { f.looted.push(u.key); any = true; const t = lootTable(), dice = lootDice(u.diff), steps = [];
        if (t && dice) { const r = onT({ ...t, dice }); steps.push({ table: t.id, n: r.n, at: r.at, moved: false, dice: r.roll.text }); for (const nx of r.row?.then || []) rollChain(nx, () => [], 1, steps); }
        const b = bossTable(); if (b && u.diff === 'boss') { const r = onT(b); steps.push({ table: b.id, n: r.n, at: r.at, moved: false, dice: r.roll.text }); for (const nx of r.row?.then || []) rollChain(nx, () => [], 1, steps); }
        f.loot.push({ name: u.name, steps }); f.log.push(`Loot from ${(u.name)}: ${steps.length ? steps.map(st => { const row = get('tables', st.table)?.rows?.[st.at]; return (row?.name || row?.text?.slice(0, 40) || 'nothing'); }).join(', ') : 'no loot table for its difficulty'}.`); }
      return any; }
    // a part of the loot to a Spacefarer's sheet (booked: that sheet's page puts it on, so it's never taken twice) or into the Cargo Hold (when the fight ends)
    case 'tookloot': { if (!state(f).won || f.sim) return false; const k = str(op.k, 12), p = lootPart(f, k); if (!p) return false; f.taken ||= {}; if (f.taken[k]) return false;
      const to = str(op.to, 24), name = p.row.name || EF.effectText(p.e) || 'the loot';
      if (to === 'cargo') { toCargoIn(f, p.e); f.taken[k] = 'the Cargo Hold'; f.log.push(`${who}${name} goes into the Cargo Hold when the fight ends${Object.keys(cargoSplit(p.e).purse).length ? ' (money into the crew purse)' : ''}.`); return true; }
      const c = (ctx.crew || []).find(y => y.id === to); if (!c) return false; let drop = '';
      if (op.swap) { const it = (c.inv || []).find(y => y.id && y.id === str(op.swap, 60)); if (it) { drop = it.id; f.cargoIn = [...(f.cargoIn || []), { id: it.id, name: get('gear', it.id)?.name || it.name || it.id, n: Number(it.n) || 1 }]; f.log.push(`${c.name || 'A Spacefarer'}’s ${get('gear', it.id)?.name || it.name} goes into the Cargo Hold to make room.`); } }
      const sp = splitShip(p.e); if (sp.ship) f.shipIn = [...(f.shipIn || []), sp.ship].slice(-20); if (sp.sheet) addBill(f, { ch: to, loot: sp.sheet, drop }); else if (drop) addBill(f, { ch: to, drop });
      f.taken[k] = c.name || 'taken'; f.log.push(`${who}${name} goes to ${c.name || 'a Spacefarer'}.`); return true; }
    // whatever loot nobody took, into the Cargo Hold (what fits there: items, and money into the crew purse)
    case 'lootrest': { if (!state(f).won || f.sim) return false; f.taken ||= {}; let n = 0; const left = [];
      (f.loot || []).forEach((l, li) => l.steps.forEach((st, si) => { const k = `${li}-${si}`, p = lootPart(f, k); if (!p || f.taken[k]) return; const r = cargoSplit(p.e);
        if (r.rest.length || r.gear.length > cargoFree(f, v)) { left.push(p.row.name || EF.effectText(p.e)); return; } toCargoIn(f, p.e); f.taken[k] = 'the Cargo Hold'; n++; }));
      if (!n && !left.length) return false; f.log.push(`${who}${n ? `${n} part${n === 1 ? '' : 's'} of the loot go${n === 1 ? 'es' : ''} into the Cargo Hold when the fight ends.` : ''}${left.length ? ` Still to give to a Spacefarer: ${left.join(', ')}.` : ''}`); return true; }
    // loot a sheet had no room for after all: into the Cargo Hold if there's room
    case 'lootcargo': { const ids = (Array.isArray(op.ids) ? op.ids : []).slice(0, 6).map(id => str(id, 60)).filter(id => get('gear', id)); if (!ids.length) return false; const room = cargoFree(f, v), put = ids.slice(0, Math.max(0, room));
      f.cargoIn = [...(f.cargoIn || []), ...put.map(id => ({ id, name: get('gear', id).name, n: 1 }))]; f.log.push(`${put.length ? `${put.map(id => get('gear', id).name).join(', ')} go${put.length === 1 ? 'es' : ''} into the Cargo Hold (no room on ${str(op.who, 40) || 'the sheet'}).` : ''}${ids.length > put.length ? ` No room in the Cargo Hold either: ${ids.slice(put.length).map(id => get('gear', id).name).join(', ')} is left behind.` : ''}`); return true; }
    case 'expmode': f.exp = { ...(f.exp || {}), mode: op.mode === 'all' ? 'all' : 'split' }; return true;
    case 'gave': { const per = Object.fromEntries(Object.entries(op.per && typeof op.per === 'object' ? op.per : {}).slice(0, 12).map(([k, n]) => [str(k, 20), num(n)])), odd = Object.values(per).some(n => n !== num(op.each));
      f.exp = { ...(f.exp || {}), shared: true, each: num(op.each), total: num(op.total), ...(Object.keys(per).length ? { per } : {}), given: { ...(f.exp?.given || {}), ...Object.fromEntries(Object.entries(op.given || {}).map(([k, n]) => [str(k, 20), num(n)])) } };
      f.log.push(`EXP shared: ${odd ? Object.entries(per).map(([k, n]) => `${(ctx.crew || []).find(c => c.id === k)?.name || rowOf(f, k)?.name || 'a Spacefarer'} +${n}`).join(', ') : `${num(op.each)} each`}.`); return true; }
    case 'took': { const c = str(op.ch, 20); if (!c || f.exp?.given?.[c] !== undefined) return false; f.exp = { ...(f.exp || {}), given: { ...(f.exp?.given || {}), [c]: num(op.n) } }; return true; }
  }
  return false;
}
/** The Dodge skills (a role skill that dodges an enemy ship's attack) the crew aboard still have in this fight: [{ s, k, r, p }]. */
function dodgeSkills(f, v, crew) {
  if (!f?.space || !myShip(f)) return [];
  return aboardOf(crew || [], v?.d?.ship || {}).flatMap(p => skillsOf(p.pc ? (crew || []).find(c => c.id === p.id) : null, p.role).filter(o => DODGE.test(o.s.text || '') && (f.roles || []).includes(o.r.id) && !f.usedSk?.[skKey(p.id, o.r.id, o.k)]).map(o => ({ ...o, p })));
}
/** A hit on your ship that a Dodge skill could still stop: "Apply them all" and "Apply them, then next turn" keep it waiting unless told to. */
const dodgeable = (f, p) => { const ms = myShip(f); return !!ms && p.kind === 'dmg' && p.to.includes(ms.id); };
const dodgeHeld = (f, p, ctx) => dodgeable(f, p) && dodgeSkills(f, ctx.v, ctx.crew).length > 0;
const dodgeWho = (f, ctx) => [...new Set(dodgeSkills(f, ctx.v, ctx.crew).map(o => `${o.p.name} (${o.s.name})`))].join(', ');
const pendWords = (f, p) => { const to = p.to.map(id => rowOf(f, id)?.name).filter(Boolean).join(', ');
  return p.kind === 'dmg' ? `${p.n} damage${p.hits > 1 ? ` × ${p.hits}` : ''} to ${to}${p.ignS ? ' (ignores Shields)' : ''}${p.ignA ? ' (ignores Armor)' : ''}` : p.kind === 'heal' ? `heals ${p.n}` : p.kind === 'shield' ? `+${p.n} Shield` : p.kind === 'st' ? `${stName(p.s)} ${p.n} turn${p.n === 1 ? '' : 's'} on ${to}`
    : p.kind === 'jam' ? `${p.n} Action Di${p.n === 1 ? 'e' : 'ce'} less next turn for ${to}` : p.kind === 'jamto' ? `only ${p.n} Action Di${p.n === 1 ? 'e' : 'ce'} next turn for ${to}` : p.kind === 'low' ? `${to}: the highest Action Die counts as a 1 next turn`
    : p.kind === 'skip' ? `${to} skips the next turn` : p.kind === 'pin' ? `${to} can’t escape next turn` : p.kind === 'weak' ? `${to} deals ${p.n} less damage next turn` : p.kind === 'join' ? `${(p.refs || []).map(id => get('enemies', id)?.name || id).join(', ')} joins the fight` : p.kind === 'stat' ? `${to}: ${p.n > 0 ? '+' : ''}${p.n} ${String(p.s || '').toUpperCase()} on the next turn` : p.kind === 'nodirect' ? `${to} can’t deal direct damage next turn` : p.kind === 'dot' ? `${to} take${p.to.length > 1 ? '' : 's'} ${p.die} damage every turn until the fight ends${p.ignA ? ' (ignoring Armor)' : ''}` : p.kind === 'self' ? `${to}: ${gainWords(p.self || {})} for the rest of the fight` : p.kind === 'boarded' ? `its Captain boards ${to}` : p.kind === 'taken' ? `its Captain boards ${to} and takes it` : `Shields gone on ${to}`; };
/** Takes Spacefarers out of the fight whose sheet says dead or retired, or is gone. look(id): the sheet, null when it's gone, undefined when unknown. */
export function pruneCrew(f, look) {
  let any = false;
  for (const x of f.list) if (x.k === 'pc' && !x.gone) { const c = look(x.ref); if (c === undefined || (c && alive(c))) continue; x.gone = true; any = true; f.log.push(`${x.name} leaves the fight (${c ? (c.state === 'dead' ? 'dead' : 'retired') : 'the sheet was deleted'}).`); if (f.list[f.turn] === x && f.on) next(f); }
  return any;
}
const prune = (f, v) => { if (!v?.id || !cloud.who() || !(safe(() => cloud.items?.(), []) || []).length) return false; return pruneCrew(f, id => sheet(v, id) || null); };
/** Where the page that sent an act was: the round and whose turn, and (in space) the ship's dice. An act from a page that is behind is refused. */
export const stampOf = f => `${f?.round || 0}.${f?.turn || 0}`;
const diceSig = f => { const me = myShip(f); return me ? `${me.turns || 0}:${(me.dice || []).map(y => `${y.v}${y.used ? 'u' : ''}`).join('')}` : ''; };
/** What waits under "To apply", as the page saw it ("Apply them all" from a page that is behind is refused). */
const pendSig = f => (f?.pend || []).map(p => p.id).join('.').slice(0, 400);
const TURN_OPS = ['back', 'next', 'attack', 'item', 'hack', 'deploy', 'drone', 'skill', 'escape', 'mod', 'sescape', 'reroll', 'repair', 'dice', 'board', 'move'], DICE_OPS = ['mod', 'sescape', 'reroll', 'repair', 'skill', 'dice'];
/** What an act does, in a few words for a refusal ("Repair with the 3", "Next turn"). */
const actWords = op => ({ next: 'Next turn', attack: str(op.label, 40) || 'an attack', item: str(op.label, 40) || 'an item', hack: str(op.label, 40) || 'a hack', skill: 'a skill', escape: 'Escape', mod: 'a module', sescape: 'Escape', reroll: 'a reroll', repair: 'Repair', dice: 'the Action Dice', board: 'boarding', move: 'a move', deploy: 'a drone', drone: 'a drone' }[op.do] || op.do);
/** Who acts for whom: a Spacefarer's buttons are its player's (the one who runs the voyage, or a game master, may act for anyone); hired crew are
 * the runner's. '' when it may, or why not. u: the sender's account. */
/** A bill with something on it (an empty one, a skill that costs nothing, isn't shown as waiting). */
const billReal = b => !!b.item || Object.values(b.cost || {}).some(n => Number(n) > 0);
function ownerWhy(f, op, crew) {
  if (!op.u || op.dm) return '';
  if (awayFor(f, op, crew)) return '';      // the player whose turn it is has been away a while: anyone in the fight may end it, or Escape for them
  if (op.do === 'next') { const cur = f.list?.[f.turn], c = cur?.k === 'pc' ? (crew || []).find(y => y.id === cur.ref) : null; return c?.owner && c.owner !== op.u ? `it’s ${c.name || 'another Spacefarer'}’s turn: only their player (or whoever runs the voyage) ends it. If their player is away, “Skip their turn” works once it has lasted ${Math.round(AWAY / 60e3)} minutes` : ''; }      // two presses can't end two turns
  const row = op.by ? rowOf(f, String(op.by)) : null, wr = op.do === 'skill' && op.who ? rowOf(f, String(op.who)) : null;
  const sid = op.do !== 'skill' ? (row?.k === 'pc' ? row.ref : '') : wr ? (wr.k === 'pc' ? wr.ref : wr.k === 'crew' ? 'npc:' : '') : String(op.who || (row?.k === 'pc' ? row.ref : '') || '');
  if (row?.k === 'crew' || sid.startsWith('npc:')) return `${(wr || row)?.name || 'Hired crew'} is hired crew, run by whoever runs the voyage`;
  const c = sid ? (crew || []).find(y => y.id === sid) : null; return c?.owner && c.owner !== op.u ? `only ${c.name || 'that Spacefarer'}’s player (or whoever runs the voyage) acts for them` : '';
}
/** How long a turn may sit before anyone in the fight may end it (or Escape) for a Spacefarer whose player has left. */
const AWAY = 120e3;
const awayNow = f => Number(f?.turnAt) > 0 && Date.now() - Number(f.turnAt) >= AWAY;
/** The name of the Spacefarer whose turn it is when this act is someone else's doing for them because their player is away ('' otherwise):
 *  Next turn, or Escape and Leaves the fight on their card, once their turn has lasted AWAY. */
function awayFor(f, op, crew) {
  if (!op?.u || !['next', 'escape', 'gone'].includes(op.do) || !awayNow(f)) return '';
  const cur = f.list?.[f.turn]; if (cur?.k !== 'pc') return ''; if (op.do === 'escape' && String(op.by) !== cur.id) return ''; if (op.do === 'gone' && String(op.id) !== cur.id) return '';
  const c = (crew || []).find(y => y.id === cur.ref); return c?.owner && c.owner !== op.u ? c.name || cur.name || 'a Spacefarer' : '';
}
/** "Leaves the fight" with a game master: your own Spacefarer's card, or the one whose turn it is when their player is away. */
const mayLeave = (f, op, crew) => { const x = op.id ? rowOf(f, String(op.id)) : null; if (x?.k !== 'pc') return false; const c = (crew || []).find(y => y.id === x.ref); return !!c && (!op.u || !c.owner || c.owner === op.u || !!awayFor(f, op, crew)); };
/** A cost the act brings ({ ch: a sheet's id or 'purse', cost: { energy, scraps, hyper }, item }): '' when it can be paid, or why not. */
function billWhy(f, b, v, crew) {
  if (!b) return ''; const cost = Object.fromEntries(Object.entries(b.cost || {}).filter(([k, n]) => WORD[k] && num(n, 0, 99) > 0).map(([k, n]) => [k, num(n, 0, 99)]));
  if (b.ch === 'purse') { if (Object.keys(cost).some(k => k !== 'scraps')) return 'the crew purse only pays Scraps'; const left = (Number(v?.d?.purse?.scraps) || 0) - (Number(f.purse?.scraps) || 0); return left < (cost.scraps || 0) ? `the crew purse has ${left} Scraps, and it costs ${cost.scraps}` : ''; }
  const c = (crew || []).find(y => y.id === b.ch); if (!c) return ''; const owed = owing(f, b.ch);
  for (const [k, n] of Object.entries(cost)) { const has = (Number(c[k]) || 0) - (owed[k] || 0); if (has < n) return `${c.name || 'That Spacefarer'} has ${Math.max(0, has)} ${WORD[k]}, and it costs ${n}`; }
  if (b.item && !f.sim && !(c.inv || []).some(x => x.id === b.item && x.n > 0)) return `${c.name || 'That Spacefarer'} hasn’t got it any more`;
  return '';
}
/** Books an act's cost on the fight: the sheet's owner pays it (fightSync), the crew purse when the fight ends. */
function addBill(f, b) {
  const cost = Object.fromEntries(Object.entries(b.cost || {}).filter(([k, n]) => WORD[k] && num(n, 0, 99) > 0).map(([k, n]) => [k, num(n, 0, 99)])), item = !f.sim && b.item ? str(b.item, 60) : '';
  const gain = !f.sim && Array.isArray(b.gain) ? b.gain.map(id => str(id, 60)).filter(id => get('gear', id)).slice(0, 3) : [];
  // back: numbers given back (Energy from an item or a mod); loot: a part of the loot (an effect, put on with applyEffect); drop: an inventory row that went to the Cargo Hold
  const back = Object.fromEntries(Object.entries(b.back || {}).filter(([k, n]) => BACK.includes(k) && num(n, 0, 999) > 0).map(([k, n]) => [k, num(n, 0, 999)]));
  const loot = !f.sim && b.loot && typeof b.loot === 'object' ? tidyLoot(b.loot) : null, drop = !f.sim && b.drop ? str(b.drop, 60) : '';
  if (f.sim || (!Object.keys(cost).length && !item && !gain.length && !Object.keys(back).length && !loot && !drop)) return; const ch = str(b.ch, 24);
  if (ch === 'purse') { f.purse = { scraps: (Number(f.purse?.scraps) || 0) + (cost.scraps || 0) }; return; }
  f.bill = [...(f.bill || []), { id: uid(), ch, cost, ...(item ? { item } : {}), ...(gain.length ? { gain } : {}), ...(Object.keys(back).length ? { back } : {}), ...(loot ? { loot } : {}), ...(drop ? { drop } : {}), pay: mayEdit(ch) ? 'r' : 'o' }].slice(-60);
}
const BACK = ['energy', 'hp', 'serum', 'scraps', 'hyper', 'exp'];
/** A loot part as plain data for a bill (it comes from the pack's own table row, read again here, never from a click). */
const tidyLoot = e => JSON.parse(JSON.stringify({ ...e, fight: [] }));
/** A loot part split in two: what goes on the ship (Fuel, Hull, Shields, named cargo; put on when the fight ends) and what goes on a sheet. */
const splitShip = e => { const add = { ...(e.add || {}) }, ship = { add: {}, fill: [], cargo: e.cargo || [] }; for (const k of EF.SHIP_KEYS || []) if (k in add) { ship.add[k] = add[k]; delete add[k]; }
  const fill = (e.fill || []).filter(k => !(EF.SHIP_KEYS || []).includes(k)); ship.fill = (e.fill || []).filter(k => (EF.SHIP_KEYS || []).includes(k));
  const sheet = { ...e, add, fill, cargo: [] }, has = !!(Object.keys(ship.add).length || ship.fill.length || ship.cargo.length); return { ship: has ? ship : null, sheet: EF.isEmpty(sheet) ? null : sheet }; };
/** A crew member's request, applied by the voyage's runner: the new fight, or null to ignore it. o.runner: the runner's own click (a game master may do everything).
 * A request from a page that is behind (the turn has passed, or the ship's dice changed), for someone else's Spacefarer, or that can't be paid,
 * is refused: the fight's log says so, and nothing else changes. */
export function fightAct(fight, op, v, o = {}) {
  if (!op || typeof op !== 'object') return null;
  if (op.do === 'start') { if ((fight?.on && !fight.sim) || !v) return null; const refs = (op.refs || []).slice(0, 20).filter(r => typeof r === 'string' || (r && typeof r === 'object')); const crew = o.crew || crewOf(v), solo = op.sim && op.by ? crew.filter(c => c.id === op.by) : []; const key = typeof op.key === 'string' ? op.key.replace(/[\u0000-\u001f<>"'`]/g, '').trim().slice(0, 120) : ''; return refs.length ? newFight(v, refs, solo.length ? solo : crew, { sim: !!op.sim, ...(key ? { key } : {}) }) : null; }
  if (!fight?.list || (!fight.on && !['took', 'paid'].includes(op.do))) return null;
  const crew = o.crew || (v?.id ? crewOf(v) : []), who = str(op.nm || op.name, 40) || 'Someone';
  // with a game master, the GM's buttons are the GM's; "Leaves the fight" on your own Spacefarer's card (or for one whose player is away) is yours
  if (v?.d?.mode === 'gm' && !o.runner && GM_ONLY.includes(op.do) && !(op.do === 'gone' && mayLeave(fight, op, crew))) return null;
  const no = why => { const f = structuredClone(fight); f.log.push(`${who}: ${actWords(op)} wasn’t done: ${why}.`); f.no = { t: Date.now(), why: `${actWords(op)}: ${why}`, u: str(op.u, 40) }; return trim(f); };
  if (TURN_OPS.includes(op.do) && op.at !== undefined && String(op.at) !== stampOf(fight)) return no('the page was behind and the turn had already passed. Look again and press it again if it still makes sense');
  if (fight.space && DICE_OPS.includes(op.do) && op.dv !== undefined && String(op.dv) !== diceSig(fight)) return no('the ship’s Action Dice changed meanwhile. Look at them again');
  // two pages pressing at once: an effect already applied or skipped isn't applied again, a Dodge on it says so, "Apply them all" sees the same list
  if (['apply', 'drop'].includes(op.do) && op.p && !(fight.pend || []).some(y => y.id === str(op.p, 20))) return no('it was already applied or skipped (another page was quicker)');
  if (op.do === 'skill' && op.p && !(fight.pend || []).some(y => y.id === str(op.p, 20))) return no('that hit was already applied or skipped, so there is nothing to dodge (the Dodge is still unused)');
  if (op.do === 'applyall' && op.pv !== undefined && String(op.pv) !== pendSig(fight)) return no('what waits under “To apply” changed meanwhile. Look again');
  if (fight.wait && !['begin', 'note', 'roll', 'gone', 'ally', 'beaten', 'add', 'pilot', 'first', 'join', 'hit', 'heal', 'st', 'max', 'sh'].includes(op.do)) return no('the fight hasn’t begun: press “Begin the fight” first (or end it to back off)');
  // with a game master, the enemies' turns are the GM's: a crew page's Next turn doesn't roll their moves
  if (op.do === 'next' && v?.d?.mode === 'gm' && !o.runner && !op.dm) { const cur = fight.list?.[fight.turn]; if (cur && !ours(cur)) return no(`it’s ${cur.name}’s turn: the game master ends the enemies’ turns`); }
  if (op.do === 'join' && !o.runner && !op.dm) { const c = crew.find(y => y.id === str(op.ch, 24)); if (op.u && c?.owner && c.owner !== op.u) return no(`only ${c.name || 'that Spacefarer'}’s player (or whoever runs the voyage) brings them into the fight`); }
  if (!o.runner) { const ow = ownerWhy(fight, op, crew); if (ow) return no(ow); }
  const boss = !!o.runner || !!op.dm, force = boss && !!op.force, away = !boss && awayFor(fight, op, crew);
  // going back a turn: whoever runs the voyage (or a game master) decides; anyone in the fight may ask
  if (['back', 'backno'].includes(op.do) && !boss) return no('only whoever runs the voyage (or a game master) goes back a turn: ask them with “Ask to go back”');
  if (op.do === 'next') { const m = (fight.mal || []).find(y => !y.done && rowOf(fight, y.by) && !rowOf(fight, y.by).gone); if (m) return no(`${rowOf(fight, m.by).name}’s Malware roll is still waiting: roll it first (under “Malware”)`); }
  // Hit, Heal, conditions and the max on your side's cards: the card's own player, whoever runs the voyage, or a game master
  if (!boss && HAND_OPS.includes(op.do)) { const x = rowOf(fight, String(op.id || '')); if (x && ours(x)) { if (x.k !== 'pc') return no(`only whoever runs the voyage (or a game master) changes ${x.name}’s card`); const c = crew.find(y => y.id === x.ref); if (op.u && c?.owner && c.owner !== op.u) return no(`only ${c.name || 'that Spacefarer'}’s player (or whoever runs the voyage) changes their card`); } }
  // an extra enemy move rolled by hand: whoever runs the voyage (each enemy's own moves are rolled when its turn starts)
  if (op.do === 'move' && !boss) return no('only whoever runs the voyage rolls an extra move for an enemy');
  if (op.do === 'skill' && !fight.space) { const s = get('roles', str(op.role, 40))?.skills?.[num(op.k, 0, 9)]; if (s && spaceOnly(s)) return no(`${s.name} works only in a space battle`); }
  if (op.do === 'boost') { const cost = fight.freeBoost ? 0 : boostCost(), left = Number(v?.d?.ship?.fuel ?? 20) - (Number(fight.fuel) || 0); if (cost > left) return no(`Boost Escape needs ${cost} Fuel, and the ship has ${Math.max(0, left)}`); }
  const by0 = op.by ? rowOf(fight, String(op.by)) : null, eco = ecoWhy(fight, op, by0, crew);
  if (eco.why && !force) return no(eco.why);
  if (op.do === 'tookloot' || op.do === 'lootrest') { const lw = lootWhy(fight, op, v, crew); if (lw) return no(lw); }
  const bw = billWhy(fight, op.bill, v, crew); if (bw) return no(bw);
  const f = structuredClone(fight), fresh = freshStats(f, crew), pr = prune(f, v) || fresh;
  // the turn before Next turn, kept once so a wrongly skipped turn can be undone (whoever runs the voyage says yes)
  if (op.do === 'next') f.undo = { at: stampOf(fight), round: fight.round, turn: fight.turn, list: structuredClone(fight.list), pend: structuredClone(fight.pend || []), mal: structuredClone(fight.mal || []), name: fight.list[fight.turn]?.name || '' };
  const before = f.log.length, did = apply(f, op, v, { crew, force }); if (did && op.bill && !f._nopay) addBill(f, op.bill);
  if (did && away) f.log.push(`(${who} did it for ${away}: their player was away for ${Math.round(AWAY / 60e3)} minutes or more.)`);
  if (did && by0 && ECO_OPS.includes(op.do) && f.log.length > before) f.just = { by: by0.id, at: stampOf(f), t: f.log.slice(before).join(' ').slice(0, 700) };
  if (did) { ringNext(f, crew); markWon(f); }
  // the action it took this turn (none when it was refused: Stunned, Silenced, Breached)
  if (did && !f._nopay && eco.kind && by0) { const b = rowOf(f, by0.id);
    if (b) { if (eco.why) f.log.push(`(${who} allowed it: ${eco.out ? 'out of turn' : 'one more action this turn'}.)`); else if (eco.kind === 'grip') b.grip = true; else { const e = b.eco?.r === f.round ? b.eco : (b.eco = { r: f.round, main: 0, side: 0, extra: Number(b.eco?.extra) || 0 }); e[eco.kind] = (e[eco.kind] || 0) + 1; } } }
  delete f._nopay;
  return did || pr ? trim(f) : null;
}
/** A Spacefarer's stats, Armor and most Health on the fight card follow the sheet when the sheet changes mid-fight (an item that adds to
 *  a stat, a hand edit): the card isn't stuck with the numbers from when the fight began. true when a card changed (it's logged). */
function freshStats(f, crew) {
  let any = false; for (const x of f.list || []) { if (x.k !== 'pc') continue; const c = (crew || []).find(y => y.id === x.ref); if (!c) continue;
    const full = Array.isArray(c.inv), st = allStats(c), ar = full ? armorOf(c) : x.armor, mx = full ? maxOf(c) : x.max, was = JSON.stringify([x.stats, x.armor, x.max]); if (JSON.stringify([st, ar, mx]) === was) continue;
    const dif = Object.keys(st).filter(k => (Number(x.stats?.[k]) || 0) !== (Number(st[k]) || 0)).map(k => `${String(STATS[k] || k).slice(0, 3).toUpperCase()} ${st[k]}`);
    x.stats = st; x.gra = st.gra; x.armor = ar; x.max = mx; any = true; f.log.push(`${x.name}’s card follows the sheet: ${[...dif, ar !== undefined ? `Armor ${ar}` : ''].filter(Boolean).join(', ')}.`); }      // the sheet's own copy
  return any;
}
const HAND_OPS = ['hit', 'heal', 'st', 'max', 'sh'], ECO_OPS = ['attack', 'item', 'hack', 'deploy', 'drone', 'skill', 'escape'];
/** A role skill that only works in a space battle: it pays Fuel, or it talks about Action Dice, ships, Hull, Shields, turrets, missiles or modules
 *  (one that counts what happened over the cycle can be used any time). */
export const spaceOnly = s => Number(s?.cost?.fuel) > 0 || !/\bthis\s+cycle\b/i.test(String(s?.text || '')) && /\bAction\s+Dic?e\b|\b(?:star)?ships?\b|\bHull\b|\bShields?\b|\bturrets?\b|\bmissiles?\b|-module\b/i.test(String(s?.text || ''));
/** What an act costs of a Spacefarer's turn on foot: 'main', 'side', or 'grip' (an attack a mod lets go free). Gear says when it's a Side Action. */
function actKind(f, op, by) {
  const gt = id => String(get('gear', str(id, 60))?.text || ''), side = t => /\bSide\s+Action\b/i.test(t) && !/\bMain\s+Action\b/i.test(t);
  if (op.do === 'drone') return 'side';
  if (op.do === 'item') return op.cyber ? (side(gt(op.g)) ? 'side' : 'main') : 'side';
  if (op.do === 'skill') { const s = get('roles', str(op.role, 40))?.skills?.[num(op.k, 0, 9)]; return /\bMain\s+Action\b/i.test(s?.text || '') ? 'main' : 'side'; }      // a skill in a fight on foot: a Side Action unless it says otherwise
  if (op.do === 'escape') return by.escSide ? 'side' : 'main';
  if (op.do === 'attack') { if (op.cyber) return side(gt(op.g)) ? 'side' : 'main'; const mods = (Array.isArray(op.mods) ? op.mods : []).slice(0, 4).map(gt);
    if (op.side && mods.some(t => /\bas\s+a\s+Side\s+Action\s+instead\s+of\s+a\s+Main\s+Action/i.test(t))) return 'side';
    if (!by.grip && f.list.find(y => acts(y)) === by && mods.some(t => /\bfirst\s+in\s+turn\s+order\b[^.]*\bfirst\s+attack\b[^.]*\bnot\s+use\s+up\s+your\s+Main\s+Action/i.test(t))) return 'grip';
    return 'main'; }
  return 'main';      // a hack, deploying a drone
}
/** Whether a Spacefarer (or hired crew) may do this now on foot: { kind, why, out }. The book: on your own turn, 1 Main and 1 Side Action, or 2 Side
 *  Actions (plus any extra Side Actions earned). why: what stops it (whoever runs the voyage may allow it anyway, and the log says so). */
function ecoWhy(f, op, by, crew) {
  if (f.space || !by || !['pc', 'crew'].includes(by.k) || !ECO_OPS.includes(op.do)) return { kind: '' };
  if (op.do === 'skill' && /\bat\s+any\s+time\b/i.test(get('roles', str(op.role, 40))?.skills?.[num(op.k, 0, 9)]?.text || '')) return { kind: '' };      // a skill usable at any time: outside the turn's actions
  const kind = actKind(f, op, by); if (f.list[f.turn] !== by) return { kind, out: true, why: `it isn’t ${by.name}’s turn: they act on their own turn (whoever runs the voyage can allow it out of turn)` };
  if (kind === 'grip') return { kind };
  const e = by.eco?.r === f.round ? by.eco : { main: 0, side: 0, extra: Number(by.eco?.extra) || 0 }, used = (e.main || 0) + (e.side || 0), cap = 2 + (Number(e.extra) || 0);
  const said = `${by.name} has used ${e.main ? 'the Main Action' : 'both actions'}${e.side && e.main ? ' and the Side Action' : ''} this turn (each turn: 1 Main and 1 Side Action, or 2 Side Actions)`;
  if (kind === 'main' && (e.main >= 1 || used >= cap)) return { kind, why: said };
  if (kind === 'side' && used >= cap) return { kind, why: said };
  return { kind };
}
/** What a Spacefarer still has this turn, in words ('' when it isn't their turn or not on foot). */
export function actionsLeft(f, x) {
  if (!f || f.space || !x || f.list[f.turn] !== x || !['pc', 'crew'].includes(x.k)) return '';
  const e = x.eco?.r === f.round ? x.eco : { main: 0, side: 0, extra: Number(x.eco?.extra) || 0 }, cap = 2 + (Number(e.extra) || 0), left = Math.max(0, cap - (e.main || 0) - (e.side || 0));
  if (!left) return 'No actions left this turn: press Next turn.';
  const sa = n => `${n} Side Action${n === 1 ? '' : 's'}`;
  return e.main ? `Left this turn: ${sa(left)}.` : left === 1 ? 'Left this turn: the Main Action or 1 Side Action.' : `Left this turn: the Main Action and ${sa(left - 1)} (or ${sa(left)}).`;
}

// ------------------------------------------------------------------ who's aboard, and keeping sheets up to date
const crewAll = v => { const ids = TB.idsOf(v); return book.all('a').filter(x => x.d.g === 'astroprisma' && x.d.t === 'pc' && ids.includes(x.d.v)).map(x => ({ ...x.d.ch, owner: x.d.owner })); };
const crewOf = v => crewAll(v).filter(alive);
const meId = () => cloud.who()?.me?.id;
const ownSheet = id => { const it = cloud.get(id); return !!it && it.owner === meId(); };
const mayEdit = id => { const it = cloud.get(id), w = cloud.who(); return !!it && !!w && !w.off && (it.owner === w.me.id || w.me.role === 'dm'); };
const sheet = (v, id) => one(id) || crewAll(v).find(c => c.id === id) || null;
let ACT = null, PUT = null, PID = ''; const SEEN = 'ap.fightsync';
const sendFight = (v, op) => (ACT || (o => TB.sendAct(v, o)))({ op: 'fight', ...op });
const readSeen = () => { try { return JSON.parse(localStorage.getItem(SEEN)) || {}; } catch { return {}; } };
/** The Health the fight last put on this sheet (or found there when it started): a sheet that changed since then keeps its own number. */
const lastKnown = (seen, f, x) => seen[`${f.id}.${x.id}.hp`] ?? x.h0;
/** Puts the fight's Health on your own sheets, adds your share of the EXP once it's handed out, pays what your Spacefarers' acts cost, uses up
 * Test Flight training and a Combat Sim's VIG, loses contraband after a lost space battle, and adds a won Combat Sim's EXP. The voyage page
 * calls it on each draw. In the Cybersphere a sheet's Health never goes below 1 (house rule, p. 59: losing there doesn't kill or scar). */
/** Sheets catch up with the fight (Health, EXP, bills...). A save can redraw the voyage page and call this again at once, so it never runs
 * inside itself, and what's been done is written down before each save: a bill is paid once, never again and again. */
let syncing = false;
export function fightSync(v) {
  const f = v?.d?.fight; if (!f?.id || !cloud.who() || typeof localStorage === 'undefined' || syncing) return;
  syncing = true;
  try {
  const seen = readSeen(); let changed = false; const floor = f.cyber ? 1 : 0;
  // Every fight's record is kept (several voyages can have a fight on at once: dropping the others' records made their bills pay again);
  // only the oldest entries go once there are very many. Another fight's newer record written meanwhile is merged in, never lost.
  const flush = () => { const all = { ...readSeen(), ...seen }, ks = Object.keys(all), keep = ks.length > 3000 ? Object.fromEntries(ks.slice(-3000).map(k => [k, all[k]])) : all; localStorage.setItem(SEEN, JSON.stringify(keep)); };
  const saveSeen = (...a) => { flush(); return save(...a); };
  if (!f.sim) for (const x of f.list || []) if (x.k === 'pc' && x.hv && ownSheet(x.ref) && seen[`${f.id}.${x.id}`] !== x.hv) { const c = one(x.ref), was = lastKnown(seen, f, x); seen[`${f.id}.${x.id}`] = x.hv; changed = true; if (!c) continue;
    // going down is never lost: each time the card drops to 0 the sheet goes to 0 too (so the Abyssal Scar box comes up, the second time as well)
    const down = x.hp === 0 && x.downs > 0 && seen[`${f.id}.${x.id}.down`] !== x.downs; if (down) seen[`${f.id}.${x.id}.down`] = x.downs;
    if (c.hp === x.hp) seen[`${f.id}.${x.id}.hp`] = x.hp; else if (down || was === undefined || c.hp === was) { saveSeen({ ...c, hp: Math.max(Math.min(floor, maxOf(c)), Math.min(maxOf(c), x.hp)) }, c.owner); seen[`${f.id}.${x.id}.hp`] = x.hp; } }
  if (f.sim && !f.on) for (const x of f.list || []) if (x.k === 'pc' && ownSheet(x.ref) && !seen[`${f.id}.sim.${x.id}`]) { const c = one(x.ref); if (!c) continue; seen[`${f.id}.sim.${x.id}`] = 1; changed = true;
    const won = f.won && !f.simPaid?.[x.ref] ? simGain(c, f, x.ref) : c, back = { ...won, hp: x.h0 ?? c.hp, energy: x.e0 ?? c.energy };
    if (JSON.stringify(back) !== JSON.stringify(c)) saveSeen(back, c.owner); if (won !== c) CR.toast?.(`${c.name || 'Your Spacefarer'}: +${f.simExp?.[x.ref] || 0} EXP from the Combat Sim${Object.keys(f.simVig || {}).length ? `, +${Object.values(f.simVig)[0]} VIG the next time against that enemy` : ''}.`); }
  if (f.exp?.shared && !book.mine(v)) for (const c of expCrew(v, f)) if (f.exp.given?.[c.id] === undefined && ownSheet(c.id) && !seen[`${f.id}.exp.${c.id}`]) { const s = one(c.id); if (!s) continue; seen[`${f.id}.exp.${c.id}`] = 1; changed = true; const n = expFor(f, c.id); saveSeen({ ...s, exp: s.exp + n }, s.owner); sendFight(v, { do: 'took', ch: c.id, n }); }
  for (const u of f.svcUsed || []) if (ownSheet(u.ch) && !seen[`${f.id}.svc.${u.ch}.${u.id}`]) { const c = one(u.ch); if (!c) continue; seen[`${f.id}.svc.${u.ch}.${u.id}`] = 1; changed = true;
    saveSeen({ ...c, svc: { ...(c.svc || {}), [svcKey('seen', { id: u.id })]: u.won, [svcKey('left', { id: u.id })]: Math.max(0, u.left - 1) } }, c.owner); }
  for (const u of f.simUsed || []) if (ownSheet(u.ch) && !seen[`${f.id}.simvig.${u.ch}.${u.key}`]) { const c = one(u.ch); if (!c) continue; seen[`${f.id}.simvig.${u.ch}.${u.key}`] = 1; changed = true; const svc = { ...(c.svc || {}) }; delete svc[u.key]; saveSeen({ ...c, svc }, c.owner); }
  const runner = book.mine(v), paidHere = [];
  for (const b of f.bill || []) if (!b.done && !seen[`${b.fid || f.id}.bill.${b.id}`] && ((b.pay === 'r' && runner && mayEdit(b.ch)) || (b.pay === 'o' && ownSheet(b.ch)))) { const c = one(b.ch); if (!c) continue; seen[`${b.fid || f.id}.bill.${b.id}`] = 1; changed = true;
    const r = payBillAll(c, b); saveSeen(r.c, cloud.get(b.ch)?.owner || c.owner); if (b.pay === 'o') sendFight(v, { do: 'paid', b: b.id }); else paidHere.push(b.id);
    // loot that didn't fit after all (the inventory filled up meanwhile): it goes to the Cargo Hold while the fight is on
    if (r.missed.length) { const ids = [...(b.loot?.gear || []), ...(b.gain || [])].filter(id => r.missed.includes(get('gear', id)?.name)); if (ids.length && f.on) sendFight(v, { do: 'lootcargo', ids, who: c.name || '' }); CR.toast?.(`No room on ${c.name || 'your sheet'} for ${r.missed.join(', ')}${ids.length && f.on ? ': it goes to the Cargo Hold if there is room' : ''}.`, true); } }
  // a won Combat Sim that a real fight replaced before this page paid it out: its EXP and VIG, once (the same record as the sim's own)
  const sp = f.simPay; if (sp?.id) for (const x of sp.rows || []) if (ownSheet(x.ref) && !seen[`${sp.id}.sim.${x.id}`] && !sp.paid?.[x.ref]) { const c = one(x.ref); if (!c) continue; seen[`${sp.id}.sim.${x.id}`] = 1; changed = true;
    const won = simGain(c, sp, x.ref); if (won !== c) { saveSeen(won, c.owner); CR.toast?.(`${c.name || 'Your Spacefarer'}: +${sp.simExp?.[x.ref] || 0} EXP from the Combat Sim won before this fight.`); } }
  if (f.lostCargo) for (const c of crewOf(v)) if (ownSheet(c.id) && !seen[`${f.id}.cargo.${c.id}`]) { const s = one(c.id); if (!s) continue; seen[`${f.id}.cargo.${c.id}`] = 1; changed = true; const r = dropContraband(s); if (r.lost.length) { saveSeen(r.c, s.owner); CR.toast?.(`Lost with the space battle: ${r.lost.join(', ')}.`, true); } }
  // conditions end with the fight (house reading: they count turns in a fight): an ended fight clears them on your own sheets, once
  if (!f.on && !f.sim && (f.scarred || Date.now() - (Number(f.endedAt) || 0) < 6 * 3600e3)) for (const x of f.list || []) if (x.k === 'pc' && x.ref && ownSheet(x.ref) && !seen[`${f.id}.st.${x.ref}`]) { const c = one(x.ref); seen[`${f.id}.st.${x.ref}`] = 1; changed = true; if (c && hasStatus(c)) saveSeen(noStatus(c), c.owner); }
  if (changed) flush();
  if (paidHere.length && runner && PUT && PID === v.id) setTimeout(() => markPaid(v.id, paidHere), 0);
  } finally { syncing = false; }
}
const hasStatus = c => Object.values(c?.status || {}).some(n => Number(n) > 0);
const noStatus = c => ({ ...c, status: Object.fromEntries(Object.keys(c.status || {}).map(k => [k, 0])) });
/** Bills this runner's page paid (fightSync): marked paid in the fight too, so no page counts them as still owed (a stale Scraps count). */
function markPaid(id, ids) {
  const v = book.get(id); let f = v?.d?.fight; if (!f?.bill || !PUT || !book.mine(v)) return; const was = f;
  for (const b of ids) { const g = fightAct(f, { do: 'paid', b }, v, { runner: true }); if (g) f = g; }
  if (f !== was) PUT({ fight: f });
}
/** A Spacefarer's share of a fight's EXP once it's handed out: its own number (the odd points go to the first in turn order), else the even share. */
const expFor = (f, id) => Number(f.exp?.per ? f.exp.per[id] : f.exp?.each) || 0;
/** Who shares a fight's EXP: the Spacefarers aboard who were in it and didn't leave it (in space, everyone aboard: the ship fought). */
export const inFight = (f, crew) => (crew || []).filter(c => { const rows = (f?.list || []).filter(x => x.k === 'pc' && x.ref === c.id); return rows.length ? rows.some(x => !x.gone || x.back) : !!f?.space; });
const expCrew = (v, f) => inFight(f, crewOf(v));
/** A sheet after paying a bill: its Energy, Scraps or Hyperdrive, and one of the item used. */
export const payBill = (c, b) => payBillAll(c, b).c;
/** The same, and what didn't fit on the sheet ({ c, missed: [names] }): Energy and the rest given back stop at their tracks (the sheet keeps its limits). */
export function payBillAll(c, b) { let o = JSON.parse(JSON.stringify(c)); const missed = []; for (const [k, n] of Object.entries(b.cost || {})) o[k] = Math.max(0, (Number(o[k]) || 0) - (Number(n) || 0));
  for (const id of b.gain || []) { const g = get('gear', id); if (g && !learn(o, g)) missed.push(g.name); }
  if (b.item) { let gone = false; o.inv = (o.inv || []).map(y => { if (!gone && y.id === b.item && y.n > 0) { gone = true; return { ...y, n: y.n - 1 }; } return y; }).filter(y => y.n > 0); }
  for (const [k, n] of Object.entries(b.back || {})) { const top = k === 'energy' ? 20 : k === 'hyper' ? 5 : k === 'hp' ? maxOf(o) : 1e6; o[k] = Math.max(0, Math.min(top, (Number(o[k]) || 0) + (Number(n) || 0))); }
  if (b.drop) o.inv = (o.inv || []).filter(y => y.id !== b.drop);
  if (b.loot) { const r = safe(() => EF.applyEffect(b.loot, { c: o, rng: TEST || undefined }), null); if (r?.c) o = r.c; missed.push(...(r?.missed || [])); }
  return { c: o, missed }; }
/** A won Combat Sim on a sheet: its EXP, and the VIG for the next real fight against those enemies (kept on the sheet until that fight). */
const simGain = (c, f, ref) => { const n = Number(f.simExp?.[ref]) || 0, vig = f.simVig || {}; if (!n && !Object.keys(vig).length) return c;
  const svc = { ...(c.svc || {}) }; for (const [k, m] of Object.entries(vig)) svc[k] = Math.min(30, Math.max(Number(svc[k]) || 0, Number(m) || 0)); return { ...c, exp: (Number(c.exp) || 0) + n, svc }; };
/** What a finished Combat Sim gives: EXP shared among the Spacefarers in it, and the service's VIG against each kind of enemy beaten. */
function simResult(f) {
  const s = state(f), pcs = f.list.filter(x => x.k === 'pc' && !x.gone && x.ref), each = s.won ? Math.floor(s.exp / Math.max(1, pcs.length)) : 0, n = simVig();
  const refs = s.won ? [...new Set(s.units.filter(u => u.beaten).flatMap(u => (u.rows || []).map(y => y.ref)).filter(r => typeof r === 'string'))] : [];
  return { simExp: s.won ? Object.fromEntries(pcs.map(x => [x.ref, each])) : {}, simVig: n ? Object.fromEntries(refs.map(r => [simKey(r), n])) : {} };
}
const WORD = { energy: 'Energy', scraps: 'Scraps', hyper: 'Hyperdrive', serum: 'Serum' };
/** What paying a cost would take: { bill, words } (bill null when there's nothing to pay), or { why } when that sheet (or the crew purse)
 * can't pay it. Costs not yet taken off (waiting for a sheet's player) count as spent. Corrupted (an Abyssal Scar): every Energy cost is 1 more. */
function billFor(v, f, ch, cost, item = '') {
  if (f?.sim) return { bill: null, words: '' };
  const need = Object.fromEntries(Object.entries(cost || {}).filter(([k, n]) => WORD[k] && Number(n) > 0).map(([k, n]) => [k, Number(n)])); if (!Object.keys(need).length && !item) return { bill: null, words: '' };
  if (ch === 'purse') { if (Object.keys(need).some(k => k !== 'scraps') || item) return { why: 'The crew purse only pays Scraps.' }; const left = (Number(v.d.purse?.scraps) || 0) - (Number(f.purse?.scraps) || 0);
    return left < need.scraps ? { why: `The crew purse has ${left} Scraps, and it costs ${need.scraps}.` } : { bill: { ch, cost: need }, words: `${need.scraps} Scraps from the crew purse` }; }
  const c = ch ? sheet(v, ch) : null; if (!c) return { why: 'Pick who pays for it under “Costs paid by”.' };
  if (need.energy && marks(c).corrupted) need.energy += 1;
  const owed = owing(f, ch); for (const [k, n] of Object.entries(need)) { const has = (Number(c[k]) || 0) - (owed[k] || 0); if (has < n) return { why: `${c.name || 'That Spacefarer'} has ${Math.max(0, has)} ${WORD[k]}, and it costs ${n}.` }; }
  return { bill: { ch, cost: need, ...(item ? { item } : {}) }, words: Object.keys(need).length ? `${costWords(need)} from ${c.name || 'a sheet'}` : '', name: c.name || '' };
}
/** What a sheet still owes this fight: costs booked but not yet taken off it. */
const owing = (f, ch) => { const o = {}, seen = readSeen(); for (const b of f?.bill || []) if (b.ch === ch && !b.done && !seen[`${b.fid || f.id}.bill.${b.id}`]) for (const [k, n] of Object.entries(b.cost || {})) o[k] = (o[k] || 0) + n; return o; };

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
    <p class="ap-rollbar"><button type="button" class="btn ${mode === 'add' ? 'small' : 'primary'}" ${mode === 'add' ? 'data-fadd' : 'data-fpick'}>${mode === 'add' ? 'Add them to the fight' : PICKS.length ? esc(`Fight ${PICKS.map(p => `${p.n > 1 ? `${p.n} × ` : ''}${pickName(p)}`).join(', ')}`) : 'Fight the one picked above'}</button><span class="hint">${PICKS.length ? '' : 'Pick one and press it, or add several to the list first.'}</span></p></div>`;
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
const outside = s => /\bwhile\s+(?:docked\s+)?at\s+a\s+Settlement\b|\btravel\s+to\s+any\b|\boutside\s+(?:of\s+)?(?:combat|a\s+fight|fights?)\b/i.test(String(s?.text || ''));
const skillsOf = (c, roleId) => { const r = get('roles', roleId); if (!r?.skills?.length) return []; const known = c?.skills?.length ? c.skills : null; return r.skills.map((s, k) => ({ s, k, r })).filter(o => (!known || known.includes(o.s.name)) && !outside(o.s)); };
/** A sheet's things that can be used in a fight (items and narcobiotics, and things without a page), and how a pick names one. */
const fightItems = c => (c?.inv || []).filter(it => Number(it.n) > 0 && (!get('gear', it.id) || ['item', 'narco'].includes(get('gear', it.id).kind)));
const itemKey = it => (it.id ? it.id : `name:${String(it.name || '').slice(0, 40)}`);
/** Boost Escape: offered only when the ship has the Fuel it costs (otherwise it says why). */
const boostBtn = (cost, left) => (cost > left ? `<span class="hint">Boost Escape needs ${cost} Fuel, and the ship has ${Math.max(0, left)}.</span>` : `<button type="button" class="btn small" data-fdo="boost">Boost Escape <small>${cost ? `${cost} Fuel` : 'free: no Fuel needed'}</small></button>`);
const help = (title, body) => `<details class="ap-fhelp"><summary>${title}</summary>${body}</details>`;
/** Whose sheet pays for the ship's costs (Energy, Scraps, Hyperdrive): any Spacefarer's, or the crew purse for Scraps. The sheet's own player's
 * page takes it off. k 'lootto': where loot goes, a sheet this person may change. */
function payerBox(v, k = 'payer') {
  const loot = k === 'lootto', list = crewOf(v).filter(c => !loot || mayEdit(c.id)); if (!list.length && loot) return '';
  const pick = mem(k, (list.find(c => ownSheet(c.id)) || list[0])?.id || 'purse'), opt = (id, t) => `<option value="${esc(id)}" ${id === pick ? 'selected' : ''}>${esc(t)}</option>`;
  return `<label class="ap-fsmall ap-fpay"><span>${loot ? 'It goes to' : 'Costs paid by'}</span><select data-fk="${k}">${list.map(c => opt(c.id, loot ? c.name || 'A Spacefarer' : `${c.name || 'A Spacefarer'}: ${Number(c.energy) || 0} Energy, ${Number(c.scraps) || 0} Scraps, ${Number(c.hyper) || 0} Hyperdrive`)).join('')}${loot ? '' : opt('purse', `Crew purse: ${Number(v.d.purse?.scraps) || 0} Scraps`)}</select></label>`;
}
/** May this person press a Spacefarer's buttons: its own player, whoever runs the voyage, or a game master. Hired crew: the runner. */
const mayAct = (x, runs, v = null) => { const w = cloud.who()?.me; if (runs || w?.role === 'dm') return true; if (x.k === 'crew') return false; if (x.k !== 'pc') return true; const o = ownerOf(v, x.ref); return !o || o === w?.id; };
/** Whose a sheet is: the cloud's record, or (a crewmate's sheet this device hasn't loaded) the voyage's copy of it. */
const ownerOf = (v, id) => cloud.get(id)?.owner ?? (v ? safe(() => crewAll(v).find(c => c.id === id)?.owner, undefined) : undefined);
/** What a cost really is for this sheet: Corrupted (an Abyssal Scar) makes every Energy cost 1 more (billFor charges it). */
const realCost = (cost, c) => { const o = { ...(cost || {}) }; if (Number(o.energy) > 0 && c && marks(c).corrupted) o.energy = Number(o.energy) + 1; return o; };
const eCost = (n, c) => (n > 0 && c && marks(c).corrupted ? n + 1 : n);
const skillBtn = (f, o, who, by, name, c = null) => { const used = f.usedSk?.[skKey(who, o.r.id, o.k)], cw = costWords(realCost(o.s.cost, c));
  return `<button type="button" class="btn small" data-fdo="skill" data-role="${o.r.id}" data-k="${o.k}" data-who="${esc(who)}" ${by ? `data-by="${by}"` : ''} data-name="${esc(name)}" ${used ? 'disabled' : ''} aria-label="${esc(`${name}: ${o.s.name}${cw ? `, ${cw}` : ''}${used ? ', used this fight' : ''}`)}">${esc(o.s.name)}${cw ? ` <small>${esc(cw)}</small>` : ''}${used ? ' <small>used</small>' : ''}</button>`; };
function pcTools(v, x, f) {
  const c = x.k === 'pc' ? sheet(v, x.ref) : null, role = get('roles', c?.role || x.role), stats = c ? allStats(c) : x.stats || {};
  const them = f.list.filter(y => !ours(y) && up(y) && !isShip(y) && (y.board || '') === (x.board || '')), tk = `tgt.${x.id}`, pals = f.list.filter(y => ours(y) && !y.gone && !isShip(y) && (y.board || '') === (x.board || ''));
  // the attack target is always an enemy still standing (a picked one that went down falls back to the next); help has its own picker
  if (!them.some(y => y.id === MEM[tk])) MEM[tk] = them[0]?.id || ''; const tgt = MEM[tk], ak = `ally.${x.id}`; if (!pals.some(y => y.id === MEM[ak])) MEM[ak] = x.id; const ally = MEM[ak];
  const own = x.k === 'pc' && ownerOf(v, x.ref) === meId(), whose = own ? '' : `${x.name}’s `;
  const weapons = c ? (c.weapons || []).map((w, i) => ({ i, id: w.id, g: get('gear', w.id), name: w.name || get('gear', w.id)?.name, mods: w.mods })).filter(w => w.id || w.name) : (role?.gear || []).map((id, i) => ({ i, g: get('gear', id), name: get('gear', id)?.name })).filter(w => w.g?.dmg);
  const hacks = c ? (c.memory || []).map(id => get('gear', id)).filter(g => g && (g.kind === 'hack' || g.kind === 'master')) : [];
  const cyber = c ? (c.cyber || []).map(id => get('gear', id)).filter(g => g && /\b(?:Main|Side) Action,\s*\d+\s+Energy/i.test(g.text || '')) : [];
  const drones = c ? (c.memory || []).map(id => get('gear', id)).filter(g => g?.kind === 'drone') : [];
  // picked by what it is, not by its place in the list: the place changes when something is used up
  const items = c ? fightItems(c).map(it => ({ key: itemKey(it), g: get('gear', it.id), name: get('gear', it.id)?.name || it.name || it.id, n: it.n })) : [];
  const dmgOf = g => (g?.dmg ? String(g.dmg).replace(/\bArmor\b/i, `Armor ${x.armor || 0}`).replace(/\b(VIG|GRA|MIN|TEC)\b/g, s => `${s} ${stats[STAT[s]] || 0}`) : '');
  // on foot, a skill for the ship (Action Dice, Fuel, Shields, Hull) isn't offered: it only works in a space battle
  const skills = skillsOf(c, role?.id).filter(o => f.space || !spaceOnly(o.s)), hy = c && Number(c.hyper) > 0, silenced = x.st?.silence > 0, br = x.st?.breach > 0, left = actionsLeft(f, x);
  const modNames = w => (w.mods || []).map(id => get('gear', id)?.name).filter(Boolean);
  return `<div class="ap-ftools">${left ? `<p class="ap-fleft">${esc(left)}</p>` : ''}
    ${own ? '' : `<p class="ap-fwho">You act for <b>${esc(x.name)}</b>: these are ${esc(whose)}weapons, items and skills.</p>`}
    <p class="ap-rollbar">${them.length ? `<label class="ap-fsmall">Attack <select data-fk="${tk}" aria-label="Who ${esc(x.name)} attacks">${them.map(y => `<option value="${y.id}" ${y.id === tgt ? 'selected' : ''}>${esc(y.name)}</option>`).join('')}</select></label>` : '<span class="hint">No enemy standing.</span>'}
      ${pals.length > 1 ? `<label class="ap-fsmall">Help or heal <select data-fk="${ak}" aria-label="Who ${esc(x.name)}’s healing and help go to">${pals.map(y => `<option value="${y.id}" ${y.id === ally ? 'selected' : ''}>${esc(y.name)}${y.id === x.id ? ' (self)' : ''} ${y.hp}/${y.max}</option>`).join('')}</select></label>` : ''}
      <label class="ap-fsmall">Flat bonus + <input type="number" data-fk="plus.${x.id}" value="${esc(mem(`plus.${x.id}`, 0))}" style="width:3.2em"></label>
      ${hy ? `<label class="ap-fsmall"><input type="checkbox" data-fk="hyp.${x.id}" ${mem(`hyp.${x.id}`) ? 'checked' : ''}> Spend 1 Hyperdrive: highest damage, or no Energy</label>` : ''}</p>
    <p class="ap-rollbar ap-fweap">${f.noWeap ? '<span class="hint">No weapons in this fight (the encounter says so).</span>' : weapons.map(w => `<button type="button" class="btn small primary" data-fdo="attack" data-by="${x.id}" data-w="${w.i}">${esc(w.name || 'Weapon')} <small>${esc(dmgOf(w.g) || '?')}${modNames(w).length ? ` + ${esc(modNames(w).join(', '))}` : ''}</small></button>`).join('') || '<span class="hint">No weapon with damage on the sheet.</span>'}
      ${hacks.map(g => `<button type="button" class="btn small" data-fdo="hack" data-by="${x.id}" data-g="${g.id}">${esc(g.name)}${energyOf(g.req) ? ` <small>${eCost(energyOf(g.req), c)} Energy</small>` : ''}</button>`).join('')}
      ${silenced ? '' : cyber.map(g => `<button type="button" class="btn small" data-fdo="cyber" data-by="${x.id}" data-g="${g.id}">${esc(g.name)} <small>${g.dmg ? `${esc(dmgOf(g))}, ` : ''}${eCost(energyOf(g.text), c)} Energy</small></button>`).join('')}</p>
    ${drones.length ? `<p class="ap-rollbar">${br ? '<span class="hint">Breached: no drones.</span>' : drones.map(g => (x.drones || []).includes(g.id) ? droneAbilities(g).map((a, k) => `<button type="button" class="btn small" data-fdo="drone" data-by="${x.id}" data-g="${g.id}" data-k="${k}">${esc(g.name)}: ${esc(a.name)} <small>${eCost(a.cost, c)} Energy</small></button>`).join('') : `<button type="button" class="btn small" data-fdo="deploy" data-by="${x.id}" data-g="${g.id}">Deploy ${esc(g.name)}</button>`).join('')}</p>` : ''}
    ${items.length ? `<p class="ap-rollbar"><label class="ap-fsmall">Item <select data-fk="item.${x.id}">${items.map(it => `<option value="${esc(it.key)}" ${it.key === String(mem(`item.${x.id}`)) ? 'selected' : ''}>${esc(it.name)}${it.n > 1 ? ` ×${it.n}` : ''}</option>`).join('')}</select></label><button type="button" class="btn small" data-fdo="item" data-by="${x.id}" aria-label="${esc(`Use ${whose || 'your '}item`)}">${own ? 'Use it' : `Use ${esc(whose)}item`}</button>${pals.length > 1 ? '<span class="hint">Healing goes to “Help or heal”.</span>' : ''}</p>` : ''}
    ${skills.length ? `<p class="ap-rollbar"><span class="ap-fsmall">${esc(own ? role.name : `${whose}${role.name}`)} skills</span>${skills.map(o => skillBtn(f, o, x.id, x.id, x.name, c)).join('')}</p>` : ''}
    <p class="ap-rollbar"><input data-fk="note.${x.id}" value="${esc(mem(`note.${x.id}`))}" placeholder="Anything else you do" aria-label="What ${esc(x.name)} does"><button type="button" class="btn small" data-fdo="note" data-by="${x.id}">Log it</button>${x.k === 'pc' && !x.sym ? (f.noEsc ? `<span class="hint">No escape from this fight (${esc(f.noEscWhy || 'the Wanted twist')}).</span>` : `<button type="button" class="btn small" data-fdo="escape" data-by="${x.id}">Escape</button>`) : ''}</p>
    ${help('What these do', `<p>A weapon’s damage is rolled for you; the target’s Armor comes off. A hack is a Mind Challenge Roll against the target first. Energy, Hyperdrive and items come off ${c ? `${esc(c.name || 'the')}’s own sheet` : 'the sheet'}, whoever presses them${f.sim ? ' (not in a Combat Sim: nothing is used up there)' : ''}.</p>${x.k === 'pc' ? `<p>${x.sym ? 'An Abyssal Scar: this Spacefarer can never escape.' : 'Escape: a Grace Challenge Roll against the toughest enemy. On a success the whole crew gets out.'}</p>` : ''}${[...weapons.map(w => w.g), ...hacks, ...cyber, ...drones].filter(Boolean).map(g => `<p><b>${esc(g.name)}</b> ${md(g.text || '').replace(/<\/?p>/g, '')}</p>`).join('')}${skills.map(o => `<p><b>${esc(o.s.name)}</b> ${md(o.s.text || '').replace(/<\/?p>/g, '')}</p>`).join('')}`)}</div>`;
}
function shipTools(v, x, f, now = true, runs = false) {
  const them = f.list.filter(y => !ours(y) && up(y) && isShip(y)), tgt = mem(`tgt.${x.id}`, them[0]?.id || ''), mods = (x.mods || []).map(id => get('gear', id)).filter(g => g && ['weapons', 'systems'].includes(g.slot));
  const free = (x.dice || []).filter(y => !y.used).length, crew = crewOf(v), c = diceCount(x), aboard = aboardOf(crew, v.d.ship || {}), canPay = crew.some(p => mayEdit(p.id));
  const fuelLeft = Number(v.d.ship?.fuel ?? 20) - (f.fuel || 0), boost = f.freeBoost ? 0 : boostCost(), noEsc = (f.sym || []).includes(f.pilot) || !!f.noEsc, crits = them.filter(isCrit).filter(y => y.k === 'ship');
  const dieBtns = (y, i) => (y.used ? '' : `${x.rr > 0 ? `<button type="button" data-fdo="reroll" data-src="free" data-i="${i}" aria-label="Reroll the ${y.v} (the Engines’ free reroll)">↻</button>` : ''}${canPay ? `<button type="button" data-fdo="reroll" data-src="hyper" data-i="${i}" aria-label="Reroll the ${y.v} for 1 Hyperdrive">H</button>` : ''}`);
  const skills0 = aboard.flatMap(p => skillsOf(p.pc ? crew.find(cc => cc.id === p.id) : null, p.role).map(o => ({ ...o, p }))).filter(o => !DODGE.test(o.s.text || '')), skills = skills0.filter(o => mayAct(o.p.pc ? { k: 'pc', ref: o.p.id } : { k: 'crew' }, runs, v)), others = skills0.length - skills.length;
  const pilotSel = aboard.length ? `<label class="ap-fsmall">Pilot <select data-fk="pilot" data-fdo-change="pilot">${aboard.map(p => `<option value="${esc(p.id)}" data-gra="${p.stats?.gra || 0}" ${p.id === f.pilot ? 'selected' : ''}>${esc(p.name)} (Grace ${p.stats?.gra || 0})</option>`).join('')}</select></label>` : '';
  // out of its turn: only what works any moment (Boost Escape), and the pilot
  const noEscWords = f.noEsc ? `<span class="hint">No escape from this fight (${esc(f.noEscWhy || 'the Wanted twist')}).</span>` : '<span class="hint">The pilot can never escape (an Abyssal Scar): pick another pilot.</span>';
  if (!now) return `<div class="ap-ftools"><p class="hint">Its Action Dice are rolled and spent on its own turn.</p><p class="ap-rollbar ap-fesc">${noEsc ? noEscWords : `${boostBtn(boost, fuelLeft)}`}${pilotSel}</p></div>`;
  return `<div class="ap-ftools">
    <p class="ap-rollbar"><span class="ap-fsmall">Action Dice</span>${(x.dice || []).map((y, i) => `<span class="ap-fdie ${y.used ? 'used' : ''}">${y.v}${dieBtns(y, i)}</span>`).join('') || '<span class="hint">none rolled yet</span>'}
      ${x.dice?.length ? '' : x.rolled ? '<span class="hint">No Action Dice this turn (jammed or all spent).</span>' : x.skip ? '<span class="hint">It skips this turn.</span>' : `<button type="button" class="btn small" data-fdo="dice">Roll ${c.n} Action Dice</button>`}
      <span class="ap-fsmall">Next roll <button type="button" class="btn tiny" data-fdo="adj" data-by="-1" aria-label="One die fewer next roll">−</button><b>${x.adj > 0 ? '+' : ''}${x.adj || 0}</b><button type="button" class="btn tiny" data-fdo="adj" data-by="1" aria-label="One die more next roll">+</button></span></p>
    <p class="hint ap-fsmall">${c.base} from the Engines${c.first ? `, +${c.first} first turn` : ''}${c.crit ? `, +${c.crit} in critical condition` : ''}${c.fight ? `, +${c.fight} from training or skills` : ''}.${x.rr > 0 ? ` ↻: ${x.rr} free reroll${x.rr === 1 ? '' : 's'} left this turn.` : ''}${canPay ? ' H: reroll a die for 1 Hyperdrive.' : ''}</p>
    <p class="ap-rollbar"><label class="ap-fsmall">Target <select data-fk="tgt.${x.id}">${them.map(y => `<option value="${y.id}" ${y.id === tgt ? 'selected' : ''}>${esc(y.name)}</option>`).join('')}</select></label>
      <label class="ap-fsmall">+ damage each attack <input type="number" data-fk="plusship" value="${x.plus || 0}" min="0" style="width:3.2em"></label>${x.dbl ? '<span class="ap-ftag">next attack doubled</span>' : ''}${x.next ? `<span class="ap-ftag">next attack +${x.next}</span>` : ''}${payerBox(v)}</p>
    <div class="ap-fmods">${mods.map(g => { const fitsAny = (x.dice || []).map((y, i) => [y, i]).filter(([y]) => !y.used && dieFits(g, y.v)), once = /once per turn/i.test(g.text) && x.once?.[g.id];
      return `<div class="ap-fmod ${fitsAny.length && !once ? 'can' : ''}">${img(art('module', g.id), 'ap-fmodpic', '')}<div><b>${esc(g.name)}</b>${g.req ? ` <span class="ap-req">${esc(String(g.req).replace(/^Action Die\s*/i, ''))}</span>` : ''}<small>${esc(g.text)}</small>
        <span class="ap-rollbar">${once ? '<span class="hint">used this turn</span>' : fitsAny.map(([y, i]) => `<button type="button" class="btn tiny primary" data-fdo="mod" data-g="${g.id}" data-i="${i}" aria-label="${esc(g.name)}: spend the ${y.v}">Spend the ${y.v}</button>`).join('')}</span></div></div>`; }).join('') || '<p class="hint">No Weapons or Systems modules on the ship.</p>'}</div>
    <p class="ap-rollbar">${free && !x.once?.repair ? (x.dice || []).map((y, i) => (y.used ? '' : `<button type="button" class="btn small" data-fdo="repair" data-i="${i}">Repair with the ${y.v} <small>${repairCost()} Scraps</small></button>`)).join('') : x.once?.repair ? '<span class="hint">Repaired this turn.</span>' : ''}</p>
    <p class="ap-rollbar ap-fesc">${noEsc ? noEscWords : `${!f.flag?.boostOnly ? (free >= 2 ? `<button type="button" class="btn small" data-fdo="sescape" ${x.pinNow || f.noEsc ? 'disabled' : ''}>Escape <small>2 dice</small></button>` : '<span class="hint">Escape needs 2 unspent Action Dice.</span>') : ''}${boostBtn(boost, fuelLeft)}`}
      ${pilotSel}</p>
    ${skills.length ? `<p class="ap-rollbar ap-fcrew"><span class="ap-fsmall">The crew’s skills</span>${skills.map(o => skillBtn(f, o, o.p.id, '', o.p.name, o.p.pc ? crew.find(cc => cc.id === o.p.id) : null)).join('')}</p>` : ''}${others ? `<p class="hint">${others} more skill${others === 1 ? '' : 's'} of other Spacefarers: their players press them on their own pages.</p>` : ''}
    ${x.boardOk && crits.length ? `<div class="ap-fboard"><p class="ap-rollbar"><label class="ap-fsmall">Board <select data-fk="bship">${crits.map(y => `<option value="${y.id}">${esc(y.name)}</option>`).join('')}</select></label>${crew.map(p => `<label class="ap-fsmall"><input type="checkbox" data-fk="bpc.${p.id}" ${mem(`bpc.${p.id}`) ? 'checked' : ''}> ${esc(p.name || 'A Spacefarer')}</label>`).join('')}<button type="button" class="btn small primary" data-fdo="board">Board it</button></p></div>` : ''}
    ${help('What these do', `<p>Each module takes a die with the number shown on it. Escape: 2 dice, and the pilot’s Grace Challenge Roll against the toughest ship’s Actions${/\breroll\b[^.]*\bescap/i.test(rolesText(f)) ? ' (the Pilot rerolls a failed try once)' : ''}. Boost Escape: no roll, ${boost ? `${boost} Fuel come off when the fight ends` : 'no Fuel needed'}${f.flag?.boostOnly ? ' (the only way out of this fight)' : ''}. Repair: once a turn, one die and ${repairCost()} Scraps for ${/d10\s*\+\s*TEC/i.test(rolesText(f)) ? 'd10' : 'd6'} + Tech Hull. Each Shield stops the next hit that comes in (the book’s order: apply the hits under “To apply” in the order they came).</p>${skills.map(o => `<p><b>${esc(o.s.name)}</b> (${esc(o.p.name)}) ${md(o.s.text || '').replace(/<\/?p>/g, '')}</p>`).join('')}`)}</div>`;
}
const statLine = (x, e) => { const s = x.k === 'foe' ? foeStats(x) : x.own?.stats || e?.stats || x.stats; if (!s || isShip(x)) return ''; return `<p class="ap-fstats">${Object.entries(SNAME).map(([k, n]) => `<span>${n.slice(0, 3).toUpperCase()} <b>${Number(s[k]) || 0}</b></span>`).join('')}<span>Armor <b>${x.armor || 0}</b></span><span>Health <b>${x.max}</b></span></p>`; };
function card(v, f, x, i, runs, gm, done) {
  const now = i === f.turn && !done && !f.wait, e = data(x), me = meId(), mineRow = x.k === 'pc' && ownerOf(v, x.ref) === me, enemyCtl = runs || !gm, side = ours(x), boss = runs || cloud.who()?.me?.role === 'dm';
  // another player's Spacefarer, seen by whoever runs a voyage without a game master: their buttons are folded away (pressed only when asked)
  const other = x.k === 'pc' && !mineRow && !!ownerOf(v, x.ref) && !gm && cloud.who()?.me?.role !== 'dm';
  // Hit, Heal and the rest on a card of your side: its own player, whoever runs the voyage, or a game master (the runner checks it too)
  const hand = x.k === 'pc' ? boss || mineRow || !x.ref || !cloud.get(x.ref) && !cloud.who() : side ? boss : enemyCtl;
  const link = e && x.ref ? `<a href="#/ap/${x.k === 'ship' ? 's' : 'e'}/${x.of || x.ref}">${esc(x.name)}</a>` : esc(x.name), diff = diffOf(x), turnTag = x.k === 'myship' || mineRow ? 'Your turn' : x.k === 'crew' ? 'The crew’s turn' : 'Their turn';
  const st = Object.entries(x.st || {}).filter(([, n]) => n > 0), canSt = !done;
  const life = `${bar(x)}<b class="ap-fhp">${x.hp}/${x.max}</b> <span class="ap-fsmall">${isShip(x) ? `Hull${isCrit(x) ? ' (critical)' : ''}` : 'Health'}</span>${!isShip(x) ? ` · <span class="ap-fsmall">Armor ${x.st?.shock > 0 ? '0 (Shocked)' : x.armor || 0}</span>` : ''}
    ${isShip(x) ? ` · <span class="ap-fsmall">Shields</span> ${canSt ? `<button type="button" class="btn tiny" data-fdo="sh" data-id="${x.id}" data-by="-1" aria-label="${esc(x.name)}: one Shield less">−</button>` : ''}<b>${x.sh || 0}</b>${canSt ? `<button type="button" class="btn tiny" data-fdo="sh" data-id="${x.id}" data-by="1" aria-label="${esc(x.name)}: one Shield more">+</button>` : ''}` : ''}
    ${x.k === 'ship' ? ` · <span class="ap-fsmall">${x.acts || 1} Action${(x.acts || 1) === 1 ? '' : 's'}${x.adj ? ` (${x.adj > 0 ? '+' : ''}${x.adj} next turn)` : ''}</span>` : ''}${x.k === 'myship' ? (() => { const lv = liveNumbers(v); return lv ? ` · <span class="ap-fsmall">Fuel</span> <b>${lv.fuel}</b>${lv.fuelDue ? ` <small>(${lv.fuelDue} spent already counted here; the ship’s own Fuel is changed once, when the fight ends)</small>` : ''}` : ''; })() : ''}`;
  const moves = e?.moves?.length ? `<details class="ap-fmoves" ${open(`mv.${x.id}`)}><summary>Moves${e.skill ? ` · ${esc(e.skill.name)}` : ''}</summary>${e.skill ? `<p><b>${esc(e.skill.name)}</b> ${md(e.skill.text).replace(/<\/?p>/g, '')}</p>` : ''}<ol>${e.moves.map(m => `<li><b>${esc(m.roll)}</b> ${esc(m.name || '')} <small>${md(m.text).replace(/<\/?p>/g, '')}</small></li>`).join('')}</ol></details>` : '';
  const stunned = i === f.turn && x.skip, may = mayAct(x, runs, v);
  const acting = done || stunned ? '' : (x.k === 'pc' || x.k === 'crew') && !may ? `<p class="hint">${x.k === 'crew' ? `${esc(x.name)} is hired crew: whoever runs the voyage acts for them.` : `${esc(x.name)}’s player acts for them on their own page.`}</p>` : x.k === 'pc' || x.k === 'crew' ? pcTools(v, x, f) : x.k === 'myship' ? shipTools(v, x, f, now, runs) : '';
  const last = e && x.last && !done ? `<p class="ap-fsmall ap-flast">Last move: ${esc(x.last)}</p>` : '';
  // out of its turn a Spacefarer waits (the book: you act on your own turn); whoever runs the voyage may still let them act, and the log says so
  const outOfTurn = boss ? `<details class="ap-fact" data-force ${open(`act.${x.id}`)}><summary>Act out of turn (you allow it: it’s logged)</summary>${acting}</details>` : `<p class="hint">${mineRow ? 'Not your turn yet: you act when it comes round.' : `${esc(x.name)} acts on their own turn.`}</p>`;
  const forThem = `<details class="ap-fact ap-ffor"${now ? '' : ' data-force'}><summary>Act for ${esc(x.name)}${now ? '' : ' out of turn'} (their player’s buttons: only if they ask you to; it’s logged)</summary>${acting}</details>`;
  const tools0 = done ? '' : stunned ? `<p class="hint">${esc(x.name)} is Stunned and skips this turn${x.stunR ? ' (rolled a 1)' : ''}.</p>` : !up(x) ? '' : acting && other && may && (x.k === 'pc') ? `${now ? `<p class="hint">${esc(x.name)}’s turn: their player acts on their own page.</p>` : ''}${forThem}` : acting ? (now || x.k === 'myship' || !may || f.space ? acting : outOfTurn) : last;
  // another player's Spacefarer whose turn it is: if their player has left, anyone in the fight can end the turn, Escape or take them out of it
  const left = Math.max(0, Math.ceil((AWAY - (Date.now() - (Number(f.turnAt) || Date.now()))) / 1000));
  const awayBox = now && x.k === 'pc' && !may && !boss && up(x) ? `<details class="ap-faway" ${open(`away.${x.id}`)}><summary>Is ${esc(x.name)}’s player away?</summary><p class="hint">${left ? `These work once the turn has lasted ${Math.round(AWAY / 60e3)} minutes (in ${left} s): a player who is still there takes their own turn.` : 'Their turn has lasted long enough: anyone in the fight may do this for them (it’s logged).'}</p>
    <p class="ap-rollbar"><button type="button" class="btn small" data-fdo="next" data-away="1">Skip their turn</button>${x.sym || f.noEsc ? '' : `<button type="button" class="btn small" data-fdo="escape" data-by="${x.id}">Escape for them</button>`}<button type="button" class="btn small" data-fdo="gone" data-id="${x.id}">They leave the fight</button></p></details>` : '';
  const just = now && f.just?.by === x.id && f.just.at === stampOf(f) && !done ? `<p class="ap-fjust" role="status"><b>Just now:</b> ${md(f.just.t).replace(/<\/?p>/g, '')}</p>` : '', tools = `${just}${tools0}${awayBox}`;
  const ctl = enemyCtl || side;
  const more = done ? '' : `<details class="ap-fmore" ${open(`more.${x.id}`)}><summary aria-label="More for ${esc(x.name)}: conditions, beaten, leaves">More</summary><p class="ap-rollbar">${ctl && (x.k === 'foe' || x.k === 'ship') ? `<button type="button" class="btn tiny" data-fdo="beaten" data-id="${x.id}">Beaten</button><button type="button" class="btn tiny" data-fdo="ally" data-id="${x.id}">${x.ally ? 'Make it an enemy' : 'On our side'}</button>` : ''}${boss && e?.moves?.length && up(x) ? `<button type="button" class="btn tiny" data-fdo="move" data-id="${x.id}" title="Its moves are rolled by themselves when its turn starts">Roll an extra move (logged)</button>` : ''}
    ${ctl ? `<button type="button" class="btn tiny" data-fdo="gone" data-id="${x.id}">${x.gone ? 'Back in the fight' : 'Leaves the fight'}</button>` : ''}
    <label class="ap-fsmall">Condition <select data-fk="sts.${x.id}">${(AP.statuses.length ? AP.statuses.map(s => s.id) : STATUS).map(s => `<option value="${s}" ${mem(`sts.${x.id}`) === s ? 'selected' : ''}>${esc(get('statuses', s)?.name || s)}</option>`).join('')}</select></label><label class="ap-fsmall">Turns <input type="number" data-fk="stn.${x.id}" min="1" max="20" value="${esc(mem(`stn.${x.id}`, 1))}" style="width:3em"></label><button type="button" class="btn tiny" data-fdo="st" data-id="${x.id}">Add the condition</button>
    ${ctl ? `<label class="ap-fsmall">Max <input type="number" data-fk="max.${x.id}" value="${x.max}" min="1" style="width:3.5em"></label><button type="button" class="btn tiny" data-fdo="max" data-id="${x.id}">Set the max</button>` : ''}</p></details>`;
  const label = `${x.name}${diff ? `, ${DIFF[diff]}` : ''}: ${x.hp} of ${x.max} ${isShip(x) ? 'Hull' : 'Health'}${now ? `, ${turnTag.toLowerCase()}` : ''}${x.hp <= 0 ? (side ? ', down' : ', beaten') : ''}`;
  return `<li class="ap-fc k-${x.k}${now ? ' now' : ''}${up(x) ? '' : ' out'}${x.ally ? ' ally' : ''}${mineRow ? ' mine' : ''}" data-row="${x.id}" aria-label="${esc(label)}">
    <div class="ap-fc-pic">${pic(x)}<span class="ap-init">${x.init ?? ''}</span></div>
    <div class="ap-fc-main"><p class="ap-fc-head"><b>${link}</b>${diff ? ` <span class="ap-ftag d-${diff}">${DIFF[diff]}</span>` : ''}${x.ally ? ' <span class="ap-ftag ally">ally</span>' : ''}${mineRow ? ' <span class="ap-ftag ally">you</span>' : ''}${now ? ` <span class="ap-ftag now">${turnTag}</span>` : ''}${x.gone ? ' <span class="ap-ftag">left</span>' : x.hp <= 0 ? ` <span class="ap-ftag">${side ? 'down' : 'beaten'}</span>` : ''}${x.join > f.round ? ' <span class="ap-ftag">joins next round</span>' : ''}${x.cap ? ' <span class="ap-ftag">captain</span>' : ''}${x.stunR > 1 && i === f.turn ? ` <span class="ap-ftag">Stun roll ${x.stunR}: acts</span>` : ''}${x.simTag ? ` <span class="ap-ftag ally">${esc(x.simTag)}</span>` : ''}${x.turnBuff ? ` <span class="ap-ftag">${esc(Object.entries(x.turnBuff).map(([s, n]) => `${n > 0 ? '+' : ''}${n} ${s.toUpperCase()}`).join(', '))} this turn</span>` : ''}${x.weakNow ? ` <span class="ap-ftag">−${x.weakNow} damage this turn</span>` : ''}${x.noDirect ? ' <span class="ap-ftag">no direct damage this turn</span>' : ''}${x.dot?.length ? ` <span class="ap-ftag">${esc(dotWords(x))} damage every turn</span>` : ''}${x.noSkill ? ' <span class="ap-ftag">skill off</span>' : ''}${x.form?.t > 0 ? ` <span class="ap-ftag">${esc(x.form.name || 'a form')}: ${x.form.t} turn${x.form.t === 1 ? '' : 's'}</span>` : ''}${x.pass?.length ? ` <span class="ap-ftag ally">next ${esc(x.pass.map(k => k.toUpperCase()).join(' or '))} roll passes</span>` : ''}${x.sideNext ? ` <span class="ap-ftag ally">+${x.sideNext} Side Action next turn</span>` : ''}</p>
      <p class="ap-fc-life">${life}</p>${statLine(x, e)}
      ${st.length ? `<p class="ap-fc-st">${st.map(([s, n]) => chip(x, s, n, canSt)).join('')}</p>` : ''}
      ${moves || tools ? `<div class="ap-fc-bot">${moves}${tools}</div>` : ''}
      ${!done && hand ? `<div class="ap-fc-dmg"><label class="ap-fsmall">Amount <input type="number" min="0" max="999" data-fk="n.${x.id}" value="${esc(mem(`n.${x.id}`))}" placeholder="0"></label><button type="button" class="btn tiny bad" data-fdo="hit" data-id="${x.id}" aria-label="Hit ${esc(x.name)}">Hit</button><button type="button" class="btn tiny good" data-fdo="heal" data-id="${x.id}" aria-label="Heal ${esc(x.name)}">Heal</button><label class="ap-fsmall"><input type="checkbox" data-fk="pierce.${x.id}" ${mem(`pierce.${x.id}`) ? 'checked' : ''}> ignore ${isShip(x) ? 'Shields' : 'Armor'}</label>${more}</div>` : ''}</div></li>`;
}
/** The loot rolled for a beaten enemy, with a "Take it" for each part that gives something. */
function lootBox(v, f, l, li) {
  const crew = crewOf(v), mineC = crew.find(c => ownSheet(c.id)), free = Math.max(0, cargoFree(f, v));
  const parts = l.steps.map((st, si) => { const k = `${li}-${si}`, p = lootPart(f, k); if (!p) return ''; const words = EF.effectText(p.e), took = f.taken?.[k], name = p.row.name || words;
    const head = `${esc(name)}${p.row.name && words && words !== p.row.name ? ` <small>${esc(words)}</small>` : ''}`;
    if (took) return `<li>${head} <span class="ap-ftag ally">${esc(took === 'taken' ? 'taken' : took === 'the Cargo Hold' ? 'into the Cargo Hold' : `to ${took}`)}</span></li>`;
    const cs = cargoSplit(p.e), canCargo = !cs.rest.length, pick = String(mem(`lootto.${k}`, mineC?.id || crew[0]?.id || (canCargo ? 'cargo' : ''))), c = crew.find(y => y.id === pick);
    const opts = `${crew.map(y => `<option value="${esc(y.id)}" ${y.id === pick ? 'selected' : ''}>${esc(y.name || 'A Spacefarer')}${y.id === mineC?.id ? ' (you)' : ''}</option>`).join('')}${canCargo ? `<option value="cargo" ${pick === 'cargo' ? 'selected' : ''}>The Cargo Hold (${free} of ${CARGO} free)</option>` : ''}`;
    // no room on that sheet: swap something from it into the Cargo Hold, or put the loot in the Cargo Hold
    const full = c && noRoom(f, c, p.e), inv = full ? (c.inv || []).filter(y => y.id && get('gear', y.id)) : [];
    const swap = full ? `<span class="ap-fswap"><span class="hint">No room on ${esc(c.name || 'that sheet')}.${canCargo ? ' Pick the Cargo Hold, or swap:' : free && inv.length ? ' Swap something into the Cargo Hold:' : ' Make room on the sheet first.'}</span>${free && inv.length ? `<label class="ap-fsmall">Swap out <select data-fk="lootswap.${k}">${inv.map(y => `<option value="${esc(y.id)}" ${mem(`lootswap.${k}`) === y.id ? 'selected' : ''}>${esc(get('gear', y.id).name)}${y.n > 1 ? ` ×${y.n}` : ''}</option>`).join('')}</select></label><button type="button" class="btn tiny" data-fdo="takeloot" data-k="${k}" data-swap="1">Swap and take it</button>` : ''}</span>` : '';
    return `<li>${head} <span class="ap-ftakebar"><label class="ap-fsmall">To <select data-fk="lootto.${k}" data-fdo-change="lootto" data-li="${li}" aria-label="Where ${esc(name)} goes">${opts}</select></label>${full ? '' : `<button type="button" class="btn tiny primary" data-fdo="takeloot" data-k="${k}">${pick === 'cargo' ? 'Put it in the Cargo Hold' : pick && pick === mineC?.id ? 'Take it' : 'Give it'}</button>`}</span>${swap}</li>`; }).filter(Boolean);
  return `<div class="ap-floot" data-loot="${li}"><h4>Loot from ${esc(l.name)}</h4>${l.steps.length ? chainHtml(l.steps) : '<p class="hint">No loot table for it.</p>'}${parts.length ? `<ul class="ap-ftake">${parts.join('')}</ul><p class="hint">Something given to another Spacefarer goes on their sheet when their page is open. The Cargo Hold gets its things when the fight ends.</p>` : ''}</div>`;
}
/** Whether a loot part doesn't fit on a sheet (as the sheet will be once what's booked on it is taken). */
const noRoom = (f, c, e) => { const part = splitShip(e).sheet; if (!part) return false; let s = c; for (const b of f.bill || []) if (!b.done && b.ch === c.id) s = payBillAll(s, b).c; return (safe(() => EF.applyEffect(part, { c: s, rng: () => 0.5 }).missed, []) || []).length > 0; };
/** The EXP each Spacefarer gets: all of it each, or split evenly with the odd points going one each to the first in the turn order (so 1 EXP
 *  for two isn't "+0 each"). { id: n } */
export function expShares(f, crew, total, mode = f?.exp?.mode || 'split') {
  const at = id => { const i = (f?.list || []).findIndex(x => x.k === 'pc' && x.ref === id); return i < 0 ? 1e3 : i; };
  const order = [...(crew || [])].sort((a, b) => at(a.id) - at(b.id)), n = order.length; if (!n) return {};
  if (mode === 'all') return Object.fromEntries(order.map(c => [c.id, total]));
  const each = Math.floor(total / n), odd = total - each * n; return Object.fromEntries(order.map((c, i) => [c.id, each + (i < odd ? 1 : 0)]));
}
function winBox(v, f, runs, s) {
  const crew = expCrew(v, f), n = crew.length, mode = f.exp?.mode || 'split', per = expShares(f, crew, s.exp, mode), each = mode === 'all' ? s.exp : Math.floor(s.exp / Math.max(1, n)), rest = 0, given = f.exp?.given || {};
  if (f.sim) { const r = simResult(f), vig = Object.values(r.simVig)[0], pcs = f.list.filter(x => x.k === 'pc' && !x.gone), foes = [...new Set(s.units.filter(u => u.beaten).map(u => u.name.replace(/\s+\d+$/, '')))].join(', ');
    return `<div class="ap-fwin"><h3>Won the Combat Sim!</h3><p>The win counts: <b>${s.exp} EXP</b>${pcs.length > 1 ? `, ${Object.values(r.simExp)[0] || 0} each` : ''}${vig ? `, and <b>+${vig} VIG</b> the next time ${pcs.length > 1 ? 'they fight' : `${esc(pcs[0]?.name || 'they')} fights`} ${esc(foes)} for real` : ''}. No loot, and Health and Energy go back to what they were.${simSvc() ? ' (the Settlement’s Combat Sim)' : ''}</p>${simEnd(f, runs)}</div>`; }
  return `<div class="ap-fwin"><h3>Won!</h3><ul class="ap-funits">${s.units.map(u => `<li>${esc(u.name)} <span class="ap-ftag d-${u.diff}">${DIFF[u.diff] || '?'}</span> ${u.beaten ? `<b>+${u.exp} EXP</b>` : '<small>left, not beaten: no EXP</small>'}</li>`).join('')}</ul>
    ${s.bonus ? `<p class="hint">+${s.bonus.n} EXP from ${esc(s.bonus.name || 'your faction')} (a Hard or Boss fight won): counted in the ${s.exp}.</p>` : ''}${crewOf(v).length > n ? `<p class="hint">Only those who were in the fight share it: ${esc(crew.map(c => c.name).join(', ') || 'nobody')}.</p>` : ''}
    <p><b>${s.exp} EXP</b> for the crew.${n > 1 ? ` <label class="ap-fsmall">Share <select data-fk="expmode" data-fdo-change="expmode" ${runs ? '' : 'disabled'}><option value="split" ${mode === 'split' ? 'selected' : ''}>Split it: ${Math.floor(s.exp / n)} each${s.exp % n ? ` (the odd ${s.exp % n === 1 ? 'point goes' : 'points go'} to the first in turn order)` : ''}</option><option value="all" ${mode === 'all' ? 'selected' : ''}>Everyone gets all ${s.exp}</option></select></label>` : ''}${rest ? ` <small>${rest} left over: give it to someone by hand.</small>` : ''}</p>
    ${n ? `<ul class="ap-fgiven">${crew.map(c => `<li>${esc(c.name)}: ${given[c.id] !== undefined ? `+${given[c.id]} added to the sheet ✓` : f.exp?.shared ? `+${expFor(f, c.id)} waiting (it’s added when they open the voyage, or add it on the sheet)` : `+${per[c.id] ?? each}`}</li>`).join('')}</ul>` : '<p class="hint">No Spacefarer is aboard: add the EXP on a sheet by hand.</p>'}
    <p class="ap-rollbar">${runs && n && !f.exp?.shared ? '<button type="button" class="btn primary" data-fdo="share">Share the EXP</button>' : ''}${(runs || v.d.mode !== 'gm') && s.units.some(u => u.beaten && !(f.looted || []).includes(u.key)) ? '<button type="button" class="btn" data-fdo="loot">Roll the loot</button>' : ''}</p>
    ${(f.loot || []).map((l, li) => lootBox(v, f, l, li)).join('')}${endBox(f, runs, v, s)}</div>`;
}
/** Parts of the rolled loot that give something and nobody has taken yet. */
const lootLeft = f => (f.loot || []).reduce((n, l, li) => n + l.steps.filter((st, si) => !!lootPart(f, `${li}-${si}`) && !f.taken?.[`${li}-${si}`]).length, 0);
/** "End the fight", asked inline first, with what's still to do: EXP not shared, loot not rolled or not taken (with a button to do it first). */
function endBox(f, runs, v, s) {
  if (!runs) return `<p class="hint">Whoever runs the voyage${v?.d?.mode === 'gm' ? ' (the game master)' : ''} ends the fight for everyone: until then it stays open here.</p>`; const crew = v ? expCrew(v, f) : [], warn = [];
  if (s?.won && !f.sim) { if (s.exp && crew.length && !f.exp?.shared) warn.push({ op: 'share', t: `the ${s.exp} EXP isn’t shared yet`, b: 'Share the EXP first' });
    if (s.units.some(u => u.beaten && !(f.looted || []).includes(u.key))) warn.push({ op: 'loot', t: 'the loot isn’t rolled yet', b: 'Roll the loot first' });
    const left = lootLeft(f); if (left) warn.push({ op: 'lootrest', t: `${left} part${left === 1 ? '' : 's'} of the loot ${left === 1 ? 'is' : 'are'} not taken (give ${left === 1 ? 'it' : 'them'} above)`, b: 'Put the rest in the Cargo Hold' }); }
  const waits = f.pend?.length ? ` ${f.pend.length} effect${f.pend.length === 1 ? ' is' : 's are'} still waiting under “To apply” and won’t be put on.` : '';
  return `<p class="ap-rollbar"><button type="button" class="btn${s?.left ? ' primary' : ''}" data-fask="end">End the fight</button></p><div class="ap-fask" data-fasked="end" hidden><p><b>End the fight for everyone?</b>${warn.length ? ` Still to do: ${warn.map(w => w.t).join('; ')}.` : ''}${waits} It can’t be undone.</p>
    <p class="ap-rollbar">${warn.filter(w => w.op).map(w => `<button type="button" class="btn primary" data-fdo="${w.op}">${w.b}</button>`).join('')}<button type="button" class="btn${warn.length ? '' : ' primary'}" data-fdo="end">${warn.length ? 'End it anyway' : 'Yes, end it'}</button><button type="button" class="btn" data-fback>Back</button></p></div>`;
}
/** Finishing a Combat Sim: whoever runs the voyage, or a Spacefarer in it (on their own page). */
const simEnd = (f, runs) => { const u = meId(), mine = !!u && f.list.some(x => x.k === 'pc' && cloud.get(x.ref)?.owner === u); if (!runs && !mine) return '<p class="hint">Whoever runs the voyage, or a Spacefarer in it, finishes the Combat Sim.</p>';
  return `<p class="ap-rollbar"><button type="button" class="btn primary" data-fdo="${runs ? 'end' : 'endsim'}">Finish the Combat Sim</button></p>`; };
/** Losing in the Cybersphere: no death and no Abyssal Scar; thrown out of the network, and the Energy the rule says is lost. */
function cyLost(v, runs) {
  const r = get('rules', 'cybersphere'), n = Number(/lose (\d+) Energy/i.exec(r?.text || '')?.[1]) || 0, who = v.d.cyber?.who ? sheet(v, v.d.cyber.who)?.name : '';
  return `<p>Lost in the Cybersphere: nobody dies and there’s no Abyssal Scar. ${esc(who || 'The one logged in')} is thrown out of the network${n ? ` and loses ${n} Energy` : ''}${r ? ` (${md('[[r:cybersphere]]').replace(/<\/?p>/g, '')})` : ''}. Health lost in the fight stays, but not below 1 (house rule).</p>
    ${runs ? `<p class="ap-rollbar"><button type="button" class="btn primary" data-fdo="end" data-ex-cylost>End it: thrown out of the network${n ? `, −${n} Energy` : ''}</button></p>` : '<p class="hint">Whoever runs the voyage ends it.</p>'}`;
}
/** Buttons whose act is on the way to the runner: "sending…". */
function markBusy(html, v) {
  let ops = []; try { ops = (TB.waiting?.(v) || []).map(a => a.d?.op).filter(o => o?.op === 'fight'); } catch { ops = []; } if (!ops.length) return html;
  const keys = ['p', 'i', 'id', 'g', 'by', 'k', 'role', 'who', 'ch'];
  // a sign until the runner's page has put it on: what was sent, and that it's on its way
  const sent = [...new Set(ops.map(o => actWords(o)))].slice(0, 4).join(', '), sign = `<p class="ap-fsent" role="status">Sent: ${esc(sent)}. Waiting for the page of whoever runs the voyage to put it on${ops.length > 1 ? ` (${ops.length} presses)` : ''}.</p>`;
  html = html.replace('</h2>', `</h2>${sign}`);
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
  const gm = v.d.mode === 'gm', now = f.wait ? null : f.list[f.turn], s = state(f), me = meId(), simMine = f.sim && !!me && f.list.some(x => x.k === 'pc' && cloud.get(x.ref)?.owner === me), mine = now?.k === 'pc' && cloud.get(now.ref)?.owner === me, done = s.won || s.fled || s.lost, over = done || !!s.left, ctl = runs || !gm;      // over: also when the enemies got away; what still waits can be applied, and a card can bring one back
  // your ship's turn is the whole crew's: everyone aboard with a Spacefarer of their own sees the sign
  const shipMine = now?.k === 'myship' && !over && (runs || crewOf(v).some(c => ownSheet(c.id))), unspent = now?.k === 'myship' ? (now.dice || []).filter(y => !y.used).map(y => y.v) : [];
  // a Spacefarer aboard who isn't in this fight on foot (came aboard later, or left it): "Join the fight"
  const joiners = !f.space && !f.cyber && !f.sim && !over ? crewOf(v).filter(c => (runs || ownSheet(c.id) || cloud.who()?.me?.role === 'dm') && !f.list.some(y => y.k === 'pc' && y.ref === c.id && !y.gone && !y.board)) : [];
  const enemyTurn = gm && !runs && cloud.who()?.me?.role !== 'dm' && now && !ours(now);
  // Dodge skills: every one still open holds a hit on your ship back from "Apply them all"; the buttons only for whoever may press them
  const dodgeAll = f.space && !done ? dodgeSkills(f, v, crewOf(v)) : [], dodges = dodgeAll.filter(o => mayAct(o.p.pc ? { k: 'pc', ref: o.p.id } : { k: 'crew' }, runs, v)), ms = myShip(f);
  const heldN = dodgeAll.length ? (f.pend || []).filter(p => dodgeable(f, p)).length : 0, dodgeNames = [...new Set(dodgeAll.map(o => `${o.p.name} (${o.s.name})`))].join(', ');
  const shLeft = Object.fromEntries(f.list.filter(isShip).map(y => [y.id, y.sh || 0])), stops = new Set();
  for (const p of f.pend || []) if (p.kind === 'dmg' && !p.ignS) for (const id of p.to) if (shLeft[id] > 0) { shLeft[id] -= Math.min(shLeft[id], p.hits || 1); stops.add(p.id); }
  const pend = (f.pend || []).map(p => { const dg = dodgeAll.length && dodgeable(f, p), mine = dg ? dodges : [];
    return `<li${dg ? ' class="ap-fdodgeable"' : ''}><span class="ap-fpw">${esc(rowOf(f, p.from)?.name || '')}: ${esc(pendWords(f, p))}${stops.has(p.id) ? ' <span class="ap-ftag">a Shield stops this hit</span>' : ''}${dg && !mine.length ? ` <span class="ap-ftag">Dodge waiting: ${esc(dodgeNames)}</span>` : ''}</span>
      ${mine.length ? `<span class="ap-fdodge">${mine.map(o => { const cc = o.p.pc ? crewOf(v).find(y => y.id === o.p.id) : null; return `<button type="button" class="btn tiny good" data-fdo="skill" data-role="${o.r.id}" data-k="${o.k}" data-who="${esc(o.p.id)}" data-name="${esc(o.p.name)}" data-p="${p.id}">Dodge: ${esc(o.s.name)}${dodges.length > 1 || !o.p.pc || ownerOf(v, o.p.id) !== me ? ` (${esc(o.p.name)})` : ''} <small>${esc(costWords(realCost(o.s.cost, cc)))}</small></button>`; }).join('')}</span>` : ''}
      ${ctl ? `<span class="ap-fpbtns"><button type="button" class="btn tiny primary" data-fdo="apply" data-p="${p.id}">${dg ? 'Apply (no dodge)' : 'Apply'}</button><button type="button" class="btn tiny" data-fdo="drop" data-p="${p.id}">Skip it</button></span>` : ''}</li>`; }).join('');
  const scale = runs && !f.space && !f.sim && f.round === 1 && !over && get('rules', 'multiplayer-combat') ? `<label class="ap-fsmall ap-fscale"><input type="checkbox" data-fk="scale" data-fdo-change="scale" ${f.scaled ? 'checked' : ''}> Optional: scale the enemies for ${f.list.filter(y => y.k === 'pc' && !y.gone).length} players (the book’s guide; off unless ticked)</label>` : '';
  const waits = (f.pend || []).length;
  const mal = (f.mal || []).filter(m => !m.done).map(m => ({ m, x: rowOf(f, m.by) })).filter(o => o.x).map(({ m, x }) => `<li>${esc(x.name)}’s HACK failed: Malware. ${mayAct(x, runs, v) ? `<button type="button" class="btn tiny primary" data-fdo="malware" data-p="${m.id}" data-by="${x.id}">Roll on the Malware table</button>` : '<span class="hint">their player rolls it</span>'}</li>`).join('');
  const html = `<div class="ap-panel ap-fight${f.space ? ' space' : ''}${mine || shipMine ? ' ap-fmine' : ''}" data-fat="${esc(stampOf(f))}" data-fdv="${esc(f.space ? diceSig(f) : '')}" data-fpv="${esc(pendSig(f))}"><h2>${f.sim ? 'Combat Sim' : f.space ? 'Space battle' : 'Fight'} <small>round ${f.round}${now && !over ? ` · ${esc(now.name)}’s turn` : ''}</small></h2>
    ${f.sim ? '<p class="hint">A Combat Sim: a practice fight that doesn’t hold up the voyage. Nobody dies, no loot, nothing is used up, and Health and Energy go back when it ends. A win gives its EXP and a VIG bonus for the next real fight against that enemy.</p>' : ''}${f.cyber ? '<p class="hint">A fight in the Cybersphere: losing it doesn’t kill or scar. You are thrown out of the network and lose Energy.</p>' : ''}
    ${f.no?.u && f.no.u === me && Date.now() - (f.no.t || 0) < 120e3 ? `<p class="ap-fno" role="alert">Not done: ${esc(f.no.why)}</p>` : ''}${(f.bill || []).some(b => !b.done && b.pay === 'o' && billReal(b)) ? `<p class="hint">Costs waiting to come off a sheet (its player’s page takes them off): ${esc((f.bill || []).filter(b => !b.done && b.pay === 'o' && billReal(b)).map(b => `${sheet(v, b.ch)?.name || 'a Spacefarer'}: ${[costWords(b.cost), b.item ? get('gear', b.item)?.name || 'an item' : ''].filter(Boolean).join(' + ')}`).join('; '))}.</p>` : ''}${f.purse?.scraps ? `<p class="hint">${f.purse.scraps} Scraps from the crew purse, taken when the fight ends.</p>` : ''}
    ${heldN && dodges.length ? `<p class="ap-fdodgewait" role="alert"><b>Dodge waiting:</b> ${esc([...new Set(dodges.map(o => `${o.p.name} (${o.s.name})`))].join(', '))} can stop ${heldN === 1 ? 'a hit' : `one of ${heldN} hits`} on ${esc(ms?.name || 'the ship')}. Press “Dodge” under “To apply” below.</p>` : ''}
    ${f.backAsk && (runs || cloud.who()?.me?.role === 'dm') && f.undo && !done ? `<div class="ap-fback" role="alert"><p><b>${esc(f.backAsk.nm || 'A crewmate')} asks to go back to ${esc(f.undo.name || 'the last')}’s turn</b> (a turn skipped by mistake). What happened since would be undone.</p><p class="ap-rollbar"><button type="button" class="btn primary" data-fdo="back">Yes, go back</button><button type="button" class="btn" data-fdo="backno">No</button></p></div>` : ''}
    ${f.wait ? `<div class="ap-fwait" role="alert"><p><b>The fight hasn’t begun.</b> Look at who you face below. ${ctl ? 'Begin it, or back off by ending it.' : 'The game master begins it.'}</p>${ctl ? `<p class="ap-rollbar"><button type="button" class="btn primary" data-fdo="begin">Begin the fight</button>${runs ? '<button type="button" class="btn" data-fask="end">Back off (end it)</button>' : ''}</p>` : ''}</div>` : ''}
    ${shipMine ? `<p class="ap-fyour" role="status">It’s your ship’s turn: ${now.dice?.length ? `${unspent.length} Action Di${unspent.length === 1 ? 'e' : 'ce'} left to spend${unspent.length ? ` (${unspent.join(', ')})` : ''}` : 'roll the Action Dice'}, then press <b>Next turn</b>.</p>` : ''}
    ${joiners.length ? `<p class="ap-rollbar ap-fjoin"><span class="hint">Aboard but not in this fight:</span>${joiners.map(c => `<button type="button" class="btn small" data-fdo="join" data-ch="${esc(c.id)}">Join the fight: ${esc(c.name || 'a Spacefarer')}</button>`).join('')}</p>` : ''}
    ${mine && !over ? `<p class="ap-fyour">It’s your turn${f.space ? '' : ' (one Main and one Side Action, or two Side Actions)'}: attack, use something, or Escape, then press <b>Next turn</b>.${actionsLeft(f, now) ? ` ${esc(actionsLeft(f, now))}` : ''}</p>` : ''}
    <details class="ap-fhow" ${open('how')}><summary>How a turn works</summary>${f.space ? '<p>Your ship rolls its Action Dice at the start of its turn. Spend each die on a module that takes that number (shown on each module), escape with 2 dice, or repair with 1. Each Shield stops one whole hit. Enemy ships roll a move for each of their Actions. Everyone aboard can use their role’s skills from the ship’s card.</p>' : '<p>On your turn: one Main action (a weapon attack, a hack, launching a drone, most cybertech, or Escape) and one Side action (an item or a grenade, a role’s skill, an order to your drone), or two Side actions. Weapons always hit: roll the damage, the target’s Armor comes off. Hacks, grenades and Escape are Challenge Rolls and can fail. Enemies roll a d10 on their move list and go for the next of you in the turn order.</p>'}<p>Damage and conditions waiting under “To apply” are only put on when someone presses Apply, so a dodge or a resisted move can be skipped. Conditions count down at the start of each one’s own turn.</p></details>
    ${s.won ? winBox(v, f, runs, s) : s.fled ? `<div class="ap-fwin"><h3>You got away.</h3><p>${f.boost ? (f.boostFuel ?? boostCost()) ? `Boost Escape: ${f.boostFuel ?? boostCost()} Fuel (taken once, when the fight ends). ` : 'Boost Escape, no Fuel needed. ' : ''}${f.space ? 'Shields go back to 0. ' : ''}${f.sim ? 'Only a Combat Sim: nothing won, nothing lost.' : f.cyber ? 'Out of the fight; you are still in the network.' : 'A hex explored this cycle stays unexplored when you flee it (book p.30); one explored before stays as it is.'}</p>${f.sim ? simEnd(f, runs) : endBox(f, runs, v, s)}</div>` : s.left ? `<div class="ap-fwin"><h3>They got away.</h3><p>Nobody is left to fight, and nobody was beaten: <b>no EXP and no loot</b> (the book gives those for beating an enemy). ${f.sim ? '' : `You didn’t flee, so the hex stays explored.${waits ? ' Apply what still waits below first.' : ''}${runs ? ` Press <b>End the fight</b>${f.space ? ', and the ship can move again' : ''}.` : ''}`}</p>${f.sim ? simEnd(f, runs) : endBox(f, runs, v, s)}</div>` : s.lost ? `<div class="ap-fwin lost"><h3>The crew is down.</h3>${f.sim ? `<p>Only a Combat Sim: nobody dies and there are no scars.</p>${simEnd(f, runs)}` : f.cyber ? cyLost(v, runs) : `<p>Roll for an Abyssal Scar${scarTable() ? ` on ${md(`[[t:${scarTable().id}]]`).replace(/<\/?p>/g, '')}` : ''}.${f.space && f.list.some(y => y.k === 'myship') ? ' Contraband in the Cargo Hold and on the sheets is lost when it ends.' : ''}</p>${endBox(f, runs, v, s)}`}</div>` : ''}
    <ol class="ap-fcards" aria-label="Who is in the fight, in turn order">${f.list.map((x, i) => card(v, f, x, i, runs, gm, done || (over && ours(x)))).join('')}</ol>
    ${mal ? `<div class="ap-fpend ap-fmal"><h3>Malware</h3><ul>${mal}</ul><p class="hint">Roll it before Next turn.</p></div>` : ''}${pend && !done ? `<div class="ap-fpend"><h3>To apply</h3><ul>${pend}</ul>${ctl && waits > 1 ? `<p class="ap-rollbar ap-fapplyall">${heldN ? '<button type="button" class="btn small" data-fask="applyall">Apply them all</button>' : '<button type="button" class="btn small" data-fdo="applyall">Apply them all</button>'}</p>${heldN ? `<div class="ap-fask" data-fasked="applyall" hidden><p><b>${heldN === 1 ? 'A hit' : `${heldN} hits`} on ${esc(ms?.name || 'the ship')} can still be dodged</b> by ${esc(dodgeNames)}.</p><p class="ap-rollbar"><button type="button" class="btn primary" data-fdo="applyall">Apply the others, keep ${heldN === 1 ? 'that one' : 'those'} for a Dodge</button><button type="button" class="btn bad" data-fdo="applyall" data-sure="1">Apply all, no dodge</button><button type="button" class="btn" data-fback>Back</button></p></div>` : ''}` : ''}</div>` : ''}
    ${!over && unspent.length ? `<div class="ap-fask" data-fasked="nextdice" hidden><p><b>${esc(now.name)} still has ${unspent.length} unspent Action Di${unspent.length === 1 ? 'e' : 'ce'} (${unspent.join(', ')}).</b> They are gone when its turn ends.</p><p class="ap-rollbar"><button type="button" class="btn bad" data-fdo="next" data-then="keep">Next turn anyway</button><button type="button" class="btn" data-fback>Back</button></p></div>` : ''}
    ${s.left && runs && !f.sim ? `<details class="ap-fadd" ${open('add')}><summary>Add an enemy or ship</summary>${fightPicker('add')}</details>` : ''}${!over ? `<div class="ap-fask" data-fasked="next" hidden><p><b>${waits} effect${waits === 1 ? ' is' : 's are'} still waiting under “To apply”.</b></p>${unspent.length ? `<p>${esc(now.name)} also has ${unspent.length} unspent Action Di${unspent.length === 1 ? 'e' : 'ce'} (${unspent.join(', ')}): gone when its turn ends.</p>` : ''}${heldN ? `<p>${heldN === 1 ? 'A hit' : `${heldN} hits`} on ${esc(ms?.name || 'the ship')} can still be dodged by ${esc(dodgeNames)}: “Apply them” keeps ${heldN === 1 ? 'it' : 'them'} waiting for the Dodge.</p>` : ''}<p class="ap-rollbar"><button type="button" class="btn primary" data-fdo="next" data-then="apply">Apply them${heldN ? ' (not the dodgeable hits)' : ''}, then next turn</button>${heldN ? '<button type="button" class="btn bad" data-fdo="next" data-then="apply" data-sure="1">Apply all, no dodge, then next turn</button>' : ''}<button type="button" class="btn" data-fdo="next" data-then="keep">Keep them waiting, next turn</button><button type="button" class="btn" data-fback>Back</button></p></div>
      <p class="ap-rollbar ap-fnext">${f.wait ? '' : enemyTurn ? `<span class="hint">${esc(now.name)}’s turn: the game master ends it.</span>` : `<button type="button" class="btn primary" ${waits ? 'data-fask="next"' : unspent.length ? 'data-fask="nextdice"' : 'data-fdo="next"'}>Next turn</button>`}${f.undo ? (runs || cloud.who()?.me?.role === 'dm' ? `<button type="button" class="btn small" data-fask="back">Back one turn</button>` : f.backAsk ? '<span class="hint">Asked to go back: waiting for whoever runs the voyage.</span>' : `<button type="button" class="btn small" data-fdo="backask">Ask to go back to ${esc(f.undo.name || 'the last')}’s turn</button>`) : ''}${f.round === 1 && !f.first && ctl ? '<button type="button" class="btn small" data-fdo="first">Crew moves first</button>' : ''}
      <span class="ap-froll"><label class="ap-fsmall">Dice <input data-fk="roll" value="${esc(mem('roll', '2d6'))}" style="width:5em"></label><button type="button" class="btn small" data-fdo="roll">Roll</button></span>${(runs || cloud.who()?.me?.role === 'dm') && !f.space ? `<label class="ap-fsmall ap-fforce"><input type="checkbox" data-fk="force" ${mem('force') ? 'checked' : ''}> Allow the next action anyway (out of turn, or one more this turn; it’s logged)</label>` : ''}${runs || simMine ? `<button type="button" class="btn small" data-fask="end">${f.sim ? 'Stop the Combat Sim' : 'End the fight'}</button>` : ''}</p>
      ${f.undo && (runs || cloud.who()?.me?.role === 'dm') ? `<div class="ap-fask" data-fasked="back" hidden><p><b>Go back to ${esc(f.undo.name || 'the last')}’s turn?</b> Everything since the last Next turn is undone (the log keeps it). For a turn skipped by mistake.</p><p class="ap-rollbar"><button type="button" class="btn primary" data-fdo="back">Yes, go back</button><button type="button" class="btn" data-fback>Back</button></p></div>` : ''}
      ${runs || simMine ? `<div class="ap-fask" data-fasked="end" hidden><p><b>${f.sim ? 'Stop the Combat Sim?' : 'End the fight for everyone?'}</b> Nobody has won yet${waits ? `, and ${waits} effect${waits === 1 ? ' is' : 's are'} still waiting under “To apply”` : ''}. It can’t be undone.</p><p class="ap-rollbar"><button type="button" class="btn primary" data-fdo="${runs ? 'end' : 'endsim'}">Yes, ${f.sim ? 'stop it' : 'end it'}</button><button type="button" class="btn" data-fback>Back</button></p></div>` : ''}
      ${scale}${runs ? `<details class="ap-fadd" ${open('add')}><summary>Add an enemy or ship</summary>${fightPicker('add')}</details>` : ''}` : ''}
    <ol class="ap-flog" reversed aria-label="Fight log">${[...f.log].reverse().map(l => `<li>${md(l).replace(/<\/?p>/g, '')}</li>`).join('')}</ol></div>`;
  return markBusy(html, v);
}

// ------------------------------------------------------------------ the buttons
let TAP = { k: '', t: 0 }, CLICK = null;
/** The fight's buttons (and the picker's), for the voyage page. put saves the voyage (the runner); act sends a crew member's request. */
export function fightEvents(root, id, { put, act } = {}) {
  ACT = act || null; PUT = put || null; PID = id;
  const voyage = () => book.get(id);
  // every act says where its page was (the turn, the ship's dice) and who sent it, so the runner can refuse one from a page that is behind
  // the turn and the dice are read from the panel the button was on (what this person saw), not from the data, which may be newer than the screen
  const stamp = (v, op) => { const f = v?.d?.fight, w = cloud.who()?.me, ds = CLICK?.closest?.('.ap-fight')?.dataset; CLICK = null; if (!f?.list) return op;
    return { ...op, at: ds?.fat ?? stampOf(f), ...(f.space ? { dv: ds?.fdv ?? diceSig(f) } : {}), ...(op.do === 'applyall' ? { pv: ds?.fpv ?? pendSig(f) } : {}), ...(w?.id ? { u: w.id } : {}), ...(w?.role === 'dm' ? { dm: true } : {}), nm: w?.name || '' }; };
  const send = op0 => { const v = voyage(); if (!v) return false; const op = stamp(v, op0); if (book.mine(v)) { if (!v.d.fight?.list) return false; const f = fightAct(v.d.fight, op, v, { runner: true, crew: crewOf(v) }); if (f) put({ fight: f }); return false; } (act || (o => TB.sendAct(v, o)))({ op: 'fight', ...op }); return true; };
  const myName = () => cloud.who()?.me?.name || '';
  const bad = t => { CR.toast?.(t, true); };
  root.addEventListener('input', e => { const k = e.target.dataset?.fk; if (!k) return; MEM[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; if (k === 'fpq') { const box = e.target.closest('[data-fpicker]'); const sel = box?.querySelector('[data-fk="fpsel"]'); if (sel) { const q = e.target.value.toLowerCase(); let first = null; for (const o of sel.querySelectorAll('option')) { const show = !q || o.textContent.toLowerCase().includes(q); o.hidden = !show; if (show && !first) first = o; } for (const g of sel.querySelectorAll('optgroup')) g.hidden = ![...g.children].some(o => !o.hidden); if (first) { sel.value = first.value; MEM.fpsel = first.value; } } } });
  root.addEventListener('change', e => {
    const t = e.target, k = t.dataset?.fk; if (!k) return; MEM[k] = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.fdoChange === 'expmode') send({ do: 'expmode', mode: t.value });
    if (t.dataset.fdoChange === 'pilot') { const o = t.selectedOptions[0]; send({ do: 'pilot', ch: t.value, gra: Number(o?.dataset.gra) || 0, name: o?.textContent.replace(/\s*\(.*$/, '') || '' }); }
    if (t.dataset.fdoChange === 'scale') send({ do: 'scale', on: t.checked });
    if (k === 'plusship') send({ do: 'plus', n: Number(t.value) || 0 });
    // where a loot part goes: its box is drawn again (a full sheet offers a swap or the Cargo Hold)
    if (t.dataset.fdoChange === 'lootto') { const v = voyage(), f = v?.d?.fight, li = Number(t.dataset.li), box = t.closest('[data-loot]'); if (v && box && f?.loot?.[li]) box.outerHTML = lootBox(v, f, f.loot[li], li); }
  });
  root.addEventListener('click', e => {
    const sm = e.target.closest('summary'), dt = sm?.parentElement; if (dt?.dataset?.fo) MEM[`open.${dt.dataset.fo}`] = !dt.open;
    const b = e.target.closest('button'); if (!b || !root.contains(b) || b.disabled) return; const x = b.dataset, v = voyage(); if (!v) return; CLICK = b;
    if (x.fask !== undefined) { const box = root.querySelector(`[data-fasked="${x.fask}"]`); if (box) { for (const o of root.querySelectorAll('[data-fasked]')) o.hidden = o !== box; box.hidden = false; box.querySelector('button')?.focus(); } return; }
    if (x.fback !== undefined) { const box = b.closest('[data-fasked]'); if (box) box.hidden = true; return; }
    const tap = `${x.fdo || ''}|${x.id || ''}|${x.i || ''}|${x.p || ''}|${x.g || ''}|${x.k || ''}|${x.by || ''}`, nowT = Date.now(); if (x.fdo && !['sh', 'adj', 'st'].includes(x.fdo) && TAP.k === tap && nowT - TAP.t < 700) return; TAP = { k: tap, t: nowT };
    const busy = sent => { if (sent) { b.disabled = true; b.setAttribute('aria-busy', 'true'); } };
    // the runner's (or a game master's) "allow it anyway": a button inside an "Act out of turn" box, or the tick box for the next action
    const go = op => { if (ECO_OPS.includes(op.do) && (b.closest('[data-force]') || MEM.force)) { op.force = true; if (MEM.force) { MEM.force = false; const fb = root.querySelector('[data-fk="force"]'); if (fb) fb.checked = false; } } return busy(send(op)); };
    if (x.fpick !== undefined || x.fadd !== undefined) { const refs = picked(b.closest('[data-fpicker]')); if (!refs.length) return; if (x.fadd !== undefined) return go({ do: 'add', refs }); if (book.mine(v)) startFight(id, refs, { put, crew: crewOf(v) }); else go({ do: 'start', refs }); return; }
    const op = x.fdo; if (!op) return; const f = v.d.fight;
    if (op === 'fpadd') { const ref = b.closest('[data-fpicker]')?.querySelector('[data-fk="fpsel"]')?.value; if (ref) PICKS.push({ ref, n: num(mem('fpn', 1), 1, 12) }); MEM.fpq = ''; return rerender(root, b); }
    if (op === 'fpown') { const o = { name: mem('own.name') || 'An enemy', hp: mem('own.hp', 10), armor: mem('own.armor', 0), vig: mem('own.vig', 1), gra: mem('own.gra', 1), min: mem('own.min', 1), tec: mem('own.tec', 1), dmg: mem('own.dmg', 'd6'), diff: mem('own.diff', 'easy'), ship: !!mem('own.ship') }; PICKS.push({ ref: o, n: 1 }); return rerender(root, b); }
    if (op === 'fpdel') { PICKS.splice(Number(x.i), 1); return rerender(root, b); }
    if (!f?.list) return;
    const val = k => mem(k, root.querySelector(`[data-fk="${k}"]`)?.value ?? '');
    const payer = () => val('payer') || (crewOf(v).find(c => ownSheet(c.id)) || crewOf(v)[0])?.id || '';
    const billed = (ch, cost, item) => { const r = billFor(v, f, ch, cost, item); if (r.why) { bad(r.why); return null; } return r; };
    if (op === 'hit' || op === 'heal') { go({ do: op, id: x.id, n: Number(val(`n.${x.id}`)) || 0, pierce: !!mem(`pierce.${x.id}`), name: myName() }); MEM[`n.${x.id}`] = ''; return; }
    if (op === 'st') { if (x.s) return go({ do: 'st', id: x.id, s: x.s, n: Number(x.n) || -1 }); const s = val(`sts.${x.id}`) || STATUS[0]; return go({ do: 'st', id: x.id, s, n: Number(val(`stn.${x.id}`)) || 1 }); }
    if (op === 'max') return go({ do: 'max', id: x.id, n: Number(val(`max.${x.id}`)) || 1 });
    if (op === 'next') { for (const o of root.querySelectorAll('[data-fasked]')) o.hidden = true; return go({ do: 'next', then: x.then || 'keep', ...(x.sure ? { sure: true } : {}), name: myName() }); }
    if (op === 'join') return go({ do: 'join', ch: x.ch, name: myName() });
    if (['first', 'applyall', 'dice', 'boost', 'sescape', 'loot', 'endsim', 'lootrest', 'back', 'backask', 'backno', 'begin'].includes(op)) { for (const o of root.querySelectorAll('[data-fasked]')) o.hidden = true; return go({ do: op, ...(x.sure ? { sure: true } : {}), name: myName() }); }
    if (['beaten', 'gone', 'ally', 'move'].includes(op)) return go({ do: op, id: x.id });
    if (op === 'malware') return go({ do: 'malware', p: x.p, by: x.by, name: myName() });
    if (op === 'sh') return go({ do: 'sh', id: x.id, by: Number(x.by) });
    if (op === 'apply' || op === 'drop') return go({ do: op, p: x.p, name: myName() });
    if (op === 'adj') return go({ do: 'adj', by: Number(x.by) });
    if (op === 'reroll') { if (x.src === 'hyper') { const r = billed(payer(), { hyper: 1 }); if (!r) return; return go({ do: 'reroll', i: Number(x.i), src: 'hyper', paid: r.name || 'a sheet', bill: r.bill, name: myName() }); } return go({ do: 'reroll', i: Number(x.i), src: 'free', name: myName() }); }
    if (op === 'roll') return go({ do: 'roll', dice: val('roll') || '2d6', name: myName() });
    const me = myShip(f);
    if (op === 'mod') { const g = get('gear', x.g), en = Number(/(\d+)\s+Energy/i.exec(g?.text || '')?.[1]) || 0, r = en ? billed(payer(), { energy: en }) : { bill: null, words: '' }; if (!r) return;
      return go({ do: 'mod', mod: x.g, i: Number(x.i), tgt: val(`tgt.${me?.id}`), paid: r.words ? `${r.words}` : '', bill: r.bill }); }
    if (op === 'repair') { const r = billed(payer(), { scraps: repairCost() }); if (!r) return; return go({ do: 'repair', i: Number(x.i), tec: me?.stats?.tec || 0, paid: payer() === 'purse' ? 'the crew purse' : r.name, bill: r.bill, name: myName() }); }
    if (op === 'board') { const pcs = crewOf(v).filter(c => mem(`bpc.${c.id}`)).map(c => c.id); if (!pcs.length) return bad('Tick who boards it.'); return go({ do: 'board', ship: val('bship'), pcs }); }
    if (op === 'takeloot') { if (!state(f).won || f.sim) return bad('Loot can only be taken after a win.'); const to = val(`lootto.${x.k}`); if (!to) return bad('Pick whose sheet it goes to, or the Cargo Hold.');
      const sw = x.swap ? val(`lootswap.${x.k}`) : ''; if (x.swap && !sw) return bad('Pick what goes into the Cargo Hold to make room.'); return go({ do: 'tookloot', k: x.k, to, ...(sw ? { swap: sw } : {}), name: myName() }); }
    const by = rowOf(f, x.by || ''), c = by?.k === 'pc' ? sheet(v, by.ref) : null, cut = by?.st?.silence > 0 ? safe(() => CR.statBonus(c), {}) || {} : {}, stats = c ? Object.fromEntries(Object.entries(allStats(c)).map(([k, n]) => [k, n - (cut[k] || 0)])) : by?.stats || {};
    // a Spacefarer's costs come off that Spacefarer's own sheet (a hired crew member's, off the one picked under "Costs paid by")
    if (op === 'skill') { const r = get('roles', x.role), s = r?.skills?.[Number(x.k)]; if (!s) return; const cost = { energy: Number(s.cost?.energy) || 0, scraps: Number(s.cost?.scraps) || 0 }, who = crewOf(v).find(cc => cc.id === x.who);
      const sh = who || c, st = sh ? allStats(sh) : get('roles', r.id)?.stats || {}; const pr = billed(sh ? sh.id : payer(), cost); if (!pr) return;
      return go({ do: 'skill', role: r.id, k: Number(x.k), who: x.who, by: x.by || '', name: x.name || myName(), stats: st, tgt: by ? val(`tgt.${by.id}`) : '', ...(by ? { ally: val(`ally.${by.id}`) || by.id } : {}), p: x.p || '', paid: pr.words, bill: pr.bill }); }
    if (op === 'escape' && by) return go({ do: 'escape', by: by.id });
    if (op === 'note' && by) { const t = val(`note.${by.id}`); if (!t.trim()) return; MEM[`note.${by.id}`] = ''; return go({ do: 'note', by: by.id, text: t }); }
    if (!by) { if (op === 'share' && book.mine(v)) return share(v, f, send); if (op === 'end' && book.mine(v)) return endFight(v, put); return; }
    const hyp = !!mem(`hyp.${by.id}`), base = { by: by.id, tgt: val(`tgt.${by.id}`), ally: val(`ally.${by.id}`) || by.id, plus: Number(val(`plus.${by.id}`)) || 0, stats };
    const spend = energy => { if (!c) return { words: '', bill: null }; if (hyp) { const r = billed(c.id, { hyper: 1 }); if (!r) return null; MEM[`hyp.${by.id}`] = false; return { ...r, words: `1 Hyperdrive instead of Energy${r.name ? ` from ${r.name}` : ''}` }; } return billed(c.id, { energy }); };
    if (op === 'attack') { const w = c ? c.weapons[Number(x.w)] : null, g = c ? get('gear', w?.id) : get('gear', get('roles', by.role)?.gear?.[Number(x.w)]); if (!g?.dmg) return;
      let max = false, bill = null, side = false; const mods = (w?.mods || []).filter(Boolean).slice(0, 4);
      // the Main Action is used this turn, and a mod lets this weapon attack as a Side Action for some Energy: it does
      const ar = !f.space && c && by.eco?.r === f.round && by.eco.main >= 1 ? mods.map(id => get('gear', id)).find(m => /\bas\s+a\s+Side\s+Action\s+instead\s+of\s+a\s+Main\s+Action/i.test(m?.text || '')) : null, arE = Number(/(?:pay|spend)\s+(\d+)\s+Energy/i.exec(ar?.text || '')?.[1]) || 0;
      if (hyp && c) max = true;
      if (c && (max || arE)) { const r = billed(c.id, { ...(max ? { hyper: 1 } : {}), ...(arE ? { energy: arE } : {}) }); if (!r) return; bill = r.bill; side = !!arE; if (max) MEM[`hyp.${by.id}`] = false; }
      return go({ do: 'attack', ...base, dice: String(g.dmg), label: w?.name || g.name, max, bill, mods, ...(side ? { side: true } : {}) }); }
    if (op === 'hack') { const g = get('gear', x.g); if (!g) return; const r = spend(energyOf(g.req || g.text)); if (!r) return; return go({ do: 'hack', ...base, dice: g.dmg ? String(g.dmg) : '', label: g.name, text: g.text, bill: r.bill }); }
    if (op === 'cyber') { const g = get('gear', x.g); if (!g) return; const r = spend(energyOf(/\bAction,\s*([^:]*):/i.exec(g.text || '')?.[1] || g.text)); if (!r) return;
      const after = String(g.text || '').split(/\bEnergy[^:]*:\s*/i).slice(1).join(' ') || g.text;
      if (g.dmg) return go({ do: 'attack', ...base, dice: String(g.dmg).replace(/\bArmor\b/i, String(by.armor || 0)), label: g.name, cyber: true, g: g.id, bill: r.bill });
      return go({ do: 'item', ...base, label: g.name, text: after, cyber: true, g: g.id, bill: r.bill }); }
    if (op === 'deploy') return go({ do: 'deploy', by: by.id, g: x.g });
    if (op === 'drone') { const g = get('gear', x.g), a = droneAbilities(g)[Number(x.k)]; if (!a) return; const r = spend(a.cost); if (!r) return; return go({ do: 'drone', by: by.id, g: x.g, k: Number(x.k), tgt: base.tgt, ally: base.ally, stats, paid: r.words || '', bill: r.bill }); }
    if (op === 'item' && c) { const key = String(val(`item.${by.id}`) || ''), list = fightItems(c), it = key ? list.find(y => itemKey(y) === key) : list[0];
      if (!it) { MEM[`item.${by.id}`] = ''; return bad(`${c.name || 'Your Spacefarer'} hasn’t got that any more: pick the item again.`); }
      const g = get('gear', it.id), r = billed(c.id, {}, it.id); if (!r) return;
      return go({ do: 'item', ...base, label: g?.name || it.name || it.id, text: g?.text || '', bill: r.bill }); }
  });
}
function share(v, f, send) {
  const s = state(f), crew = expCrew(v, f), n = crew.length; if (!s.won || !n || f.sim) return; const each = f.exp?.mode === 'all' ? s.exp : Math.floor(s.exp / n), given = {}, per = expShares(f, crew, s.exp);
  for (const c of crew) if (f.exp?.given?.[c.id] === undefined && mayEdit(c.id)) { const sh = one(c.id); if (sh) { save({ ...sh, exp: sh.exp + per[c.id] }, cloud.get(c.id)?.owner); given[c.id] = per[c.id]; } }
  send({ do: 'gave', given, each, per, total: s.exp });
}
/** While a real fight is on, the numbers it holds until it ends, for the voyage's strip: the ship's Hull and Shields, its Fuel with what's still to come off
 *  (Boost Escape, skills), and each Spacefarer's Health. null when no real fight is on. */
export function liveNumbers(v) {
  const f = v?.d?.fight; if (!f?.on || f.sim || !Array.isArray(f.list)) return null; const sh = myShip(f), due = (f.boost ? Number(f.boostFuel ?? boostCost()) || 0 : 0) + (Number(f.fuel) || 0);
  return { space: !!f.space, hull: sh ? sh.hp : undefined, shields: sh ? sh.sh || 0 : undefined, fuelDue: due, fuel: Math.max(0, Number(v.d.ship?.fuel ?? 20) - due), hp: id => f.list.find(x => x.k === 'pc' && x.ref === id && !x.gone)?.hp };
}
/** Whose turn it is in a voyage's fight, for a banner on another page: null when no fight is on. mine: it's this person's Spacefarer (or, for whoever
 *  runs the voyage, the ship or hired crew); key changes with every turn (so a banner closed on one turn shows again on the next). */
export function turnOf(v) {
  const f = v?.d?.fight; if (!f?.on || !Array.isArray(f.list)) return null; const s = state(f), round = f.round || 1;
  if (s.won || s.lost || s.fled || s.left) return { on: true, done: true, mine: false, who: '', round, key: `${round}.end`, sim: !!f.sim, space: !!f.space };
  const x = f.list[f.turn]; if (!x) return null; const me = meId(), runs = !!v && safe(() => book.mine(v), false);
  const mine = x.k === 'pc' ? !!me && cloud.get(x.ref)?.owner === me : x.k === 'myship' ? runs || safe(() => crewOf(v).some(c => ownSheet(c.id)), false) : x.k === 'crew' ? runs : false;
  const dw = dodgesWaiting(v), dodge = dw.length ? { n: dw.length, who: [...new Set(dw.flatMap(o => o.who))], mine: dw.some(o => o.mine), key: `${round}.${f.turn || 0}.d${dw.map(o => o.p).join('.')}` } : null;
  return { on: true, done: false, mine, who: x.name || '', ship: x.k === 'myship', round, key: `${round}.${f.turn || 0}`, sim: !!f.sim, space: !!f.space, ...(dodge ? { dodge } : {}) };
}
/** Hits on your ship still waiting for a Dodge, for the crew pages (a "Dodge waiting" signal): [{ p (the hit's id), n (damage), who: names
 *  that can dodge it, mine: this person may press one of those Dodges }]. [] when none (or no Dodge skill is left). */
export function dodgesWaiting(v) {
  const f = v?.d?.fight; if (!f?.on || !f.space || !Array.isArray(f.pend)) return []; const crew = safe(() => crewOf(v), []), ds = dodgeSkills(f, v, crew); if (!ds.length) return [];
  const me = meId(), runs = !!v && safe(() => book.mine(v), false), mine = ds.some(o => (o.p.pc ? ownerOf(v, o.p.id) === me || !ownerOf(v, o.p.id) || runs : runs));
  return f.pend.filter(p => dodgeable(f, p)).map(p => ({ p: p.id, n: p.n, who: [...new Set(ds.map(o => o.p.name))], mine }));
}
export const _end = (v, put) => endFight(v, put);
/** A fight other than a Combat Sim is on (a sim never holds up the voyage: a real fight replaces it, the Cybersphere goes on). */
export const realFight = v => !!(v?.d?.fight?.on && !v.d.fight.sim);
const rerender = (root, b) => { const box = b.closest('[data-fpicker]'); if (box) box.outerHTML = fightPicker(box.dataset.fpicker); };
/** Ends the fight: the journal says what happened, your ship's Hull goes back on the starship (Shields to 0), hired crew keep their Health,
 * Fuel spent (Boost Escape, skills) comes off, a lost space battle loses the contraband, and fleeing leaves the hex unexplored
 * (the ended fight carries unexplored: the hex's key). Costs still owed by sheets this device may change are paid, and the crew purse's Scraps
 * come off. A Combat Sim puts Health and Energy back; a win there adds its EXP and the next real fight's VIG. A lost Cybersphere fight
 * leaves everyone at 1 Health or more (no scar). */
export function endFight(v, put) {
  const f = structuredClone(v.d.fight), s = state(f), crew = expCrew(v, v.d.fight), me = myShip(f), d = v.d, seen = readSeen(), floor = f.cyber ? 1 : 0;
  for (const b of f.bill || []) if (!b.done && !seen[`${b.fid || f.id}.bill.${b.id}`] && mayEdit(b.ch)) { const c = one(b.ch); if (!c) continue; seen[`${b.fid || f.id}.bill.${b.id}`] = 1; b.done = true; safe(() => localStorage.setItem(SEEN, JSON.stringify({ ...readSeen(), ...seen })), null); save(payBill(c, b), cloud.get(b.ch)?.owner || c.owner); }   // written down before the save: the save may run the catch-up at once
  safe(() => localStorage.setItem(SEEN, JSON.stringify({ ...readSeen(), ...seen })), null);
  if (f.sim) { Object.assign(f, simResult(f)); const paid = {};
    for (const x of f.list) if (x.k === 'pc' && mayEdit(x.ref)) { const c = one(x.ref); if (!c) continue; const won = s.won ? simGain(c, f, x.ref) : c; if (won !== c) paid[x.ref] = 1; const back = { ...won, hp: x.h0 ?? c.hp, energy: x.e0 ?? c.energy }; if (JSON.stringify(back) !== JSON.stringify(c)) save(back, cloud.get(x.ref)?.owner); }
    const gain = s.won ? ` The win gives ${s.exp} EXP${Object.keys(f.simVig).length ? ` and +${Object.values(f.simVig)[0]} VIG for the next real fight against ${[...new Set(s.units.filter(u => u.beaten).map(u => u.name.replace(/\s+\d+$/, '')))].join(', ')}` : ''}.` : '';
    put({ fight: { ...f, on: false, won: s.won, fled: s.fled, pend: [], simPaid: paid }, log: [...(d.log || []), { c: d.cycle || 0, s: d.s || 0, h: d.at || 0, text: `A Combat Sim ended${s.won ? ': won' : s.lost ? ': lost' : s.left ? ': the enemy got away' : ''}. Health and Energy went back to what they were.${gain}`, at: Date.now() }].slice(-400) }); return; }
  for (const x of f.list) if (x.k === 'pc' && x.hv && mayEdit(x.ref)) { const c = one(x.ref), was = lastKnown(seen, f, x); if (c && c.hp !== x.hp && (was === undefined || c.hp === was || (x.hp === 0 && x.downs > 0))) save({ ...c, hp: Math.max(Math.min(floor, maxOf(c)), Math.min(maxOf(c), x.hp)) }, cloud.get(x.ref)?.owner); }
  // conditions end with the fight: none carries over into the next one (house reading)
  for (const x of f.list) if (x.k === 'pc' && x.ref && mayEdit(x.ref) && !seen[`${f.id}.st.${x.ref}`]) { seen[`${f.id}.st.${x.ref}`] = 1; const c = one(x.ref); if (c && hasStatus(c)) save(noStatus(c), cloud.get(x.ref)?.owner); }
  safe(() => localStorage.setItem(SEEN, JSON.stringify({ ...readSeen(), ...seen })), null);
  const given = f.exp?.given || {}, lootNames = (f.loot || []).flatMap(l => l.steps.map(st => { const row = get('tables', st.table)?.rows?.[st.at]; return row?.name || row?.text || ''; })).filter(Boolean);
  const ship = { ...(d.ship || {}) }; let shipChanged = false; const fuel = (f.boost ? f.boostFuel ?? boostCost() : 0) + (f.fuel || 0), lost = [];
  if (me && !f.scarred) { ship.hull = me.hp; ship.shields = 0; shipChanged = true; }      // after an Abyssal Scar the ship already went back to 10 Hull
  if (fuel) { ship.fuel = Math.max(0, (ship.fuel ?? 20) - fuel); shipChanged = true; }
  if (s.lost && f.space) { const keep = (ship.cargo || []).filter(x => { const g = get('gear', x.id); if (illegal(g) || /contraband/i.test(x.name || '')) { lost.push(x.name || g?.name || x.id); return false; } return true; }); if (lost.length) { ship.cargo = keep; shipChanged = true; }
    for (const c of crewOf(v)) if (mayEdit(c.id)) { const sh = one(c.id); if (!sh) continue; const r = dropContraband(sh); if (r.lost.length) { save(r.c, cloud.get(c.id)?.owner); lost.push(...r.lost.map(n => `${n} (${sh.name || 'a sheet'})`)); } } }
  for (const x of f.list) if (x.k === 'crew' && ship.crew?.[x.at]) { ship.crew = ship.crew.map((c, i) => (i === x.at ? { ...c, hp: x.hp } : c)); shipChanged = true; }
  const carry = f.flag ? { ...(f.carry || {}), [f.flag.id]: Object.fromEntries(f.list.filter(y => y.of === f.flag.id).map(y => [y.pi, y.hp])) } : f.carry;
  // loot for the ship (Fuel, Hull, Shields, named cargo), then what was put into the Cargo Hold during the fight, and the money from it into the crew purse
  for (const e of f.shipIn || []) { const r = safe(() => EF.applyEffect({ add: {}, favor: {}, gear: [], rand: [], drop: [], ...e }, { ship, rng: TEST || undefined }), null); if (r?.ship) { Object.assign(ship, r.ship); shipChanged = true; } }
  const into = (f.cargoIn || []).filter(x => x?.id && get('gear', x.id)), room = Math.max(0, cargoCap(v) - (ship.cargo || []).length), stowed = into.slice(0, room), leftBehind = into.slice(room).map(x => x.name);
  if (stowed.length) { ship.cargo = [...(ship.cargo || []), ...stowed.map(x => ({ id: x.id, name: x.name || get('gear', x.id).name, n: Number(x.n) || 1 }))]; shipChanged = true; }
  const pIn = f.purseIn || {}, purse = f.purse?.scraps || pIn.serum || pIn.scraps ? { ...(d.purse || {}), scraps: Math.max(0, (Number(d.purse?.scraps) || 0) - (Number(f.purse?.scraps) || 0) + (Number(pIn.scraps) || 0)), serum: Math.max(0, (Number(d.purse?.serum) || 0) + (Number(pIn.serum) || 0)) } : null;
  const text = [`A ${f.cyber ? 'Cybersphere fight' : f.space ? 'space battle' : 'fight'} ended${s.won ? ': won' : s.fled ? ': the crew got away' : s.left ? ': the enemy got away, nobody was beaten' : s.lost ? (f.cyber ? ': lost, thrown out of the network' : ': the crew went down') : ''}.`, `${s.units.map(u => `${u.name}${u.beaten ? ' (beaten)' : ''}`).join(', ')}.`,
    s.won && s.exp ? `${s.exp} EXP${crew.length ? `: ${crew.map(c => `${c.name} ${given[c.id] !== undefined ? `+${given[c.id]}` : 'still to add'}`).join(', ')}` : ' to add by hand'}.` : '',
    lootNames.length ? `Loot: ${lootNames.join(', ')}.` : s.won ? 'Loot not rolled.' : '', stowed.length ? `Into the Cargo Hold: ${stowed.map(x => x.name).join(', ')}.` : '', leftBehind.length ? `No room in the Cargo Hold for ${leftBehind.join(', ')}: left behind.` : '', fuel ? `${fuel} Fuel spent${f.boost ? ' (Boost Escape' : ' ('}${f.fuel ? `${f.boost ? ', ' : ''}skills` : ''}).` : '', lost.length ? `Contraband lost: ${lost.join(', ')}.` : '', f.purse?.scraps ? `${f.purse.scraps} Scraps from the crew purse.` : '', pIn.serum || pIn.scraps ? `Into the crew purse: ${costWords(pIn)}.` : '', s.fled && !f.cyber && !f.sim ? 'If the hex was explored this cycle, it stays unexplored.' : ''].filter(Boolean).join(' ');
  const doneKeys = (s.won || f.result?.won) && f.key ? [...new Set([...(f.done || []), f.key])] : f.done || [];
  const result = f.result?.won ? f.result : { won: s.won, ...(s.won ? {} : { lost: s.lost, fled: s.fled, ...(s.left ? { left: true } : {}) }), key: str(f.key, 120), at: Date.now(), round: f.round || 1 };
  put({ fight: { ...f, on: false, won: s.won || !!f.result?.won, fled: s.fled, done: doneKeys, pend: [], result, endedAt: Date.now(), ...(carry ? { carry } : {}), ...(s.fled && f.key ? { unexplored: f.key } : {}), ...(s.lost && f.space ? { lostCargo: true } : {}) }, ...(shipChanged ? { ship } : {}), ...(purse ? { purse } : {}), log: [...(d.log || []), { c: d.cycle || 0, s: d.s || 0, h: d.at || 0, text, at: Date.now() }].slice(-400) });
}
