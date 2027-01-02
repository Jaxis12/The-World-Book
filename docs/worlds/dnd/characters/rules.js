// Character rules for levels 1 to 20 (2024 rules, SRD 5.2). No page code in here, so Node can test it.
//
// A character only stores what the player decided (class, level, picks...). resolve() walks the rules in
// order and returns every choice they have to make plus the finished numbers, so nothing can go stale.

import { itemFx, readFx, itemKey, MANY } from '../items/itemfx.js';
import { tidyLegend, madeOf } from '../../../js/shared/savedrules.js';
import { coins, cp } from '../items/coins.js';

export const ABIL = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
export const ABIL_NAME = { STR: 'Strength', DEX: 'Dexterity', CON: 'Constitution', INT: 'Intelligence', WIS: 'Wisdom', CHA: 'Charisma' };
export const MAX_LEVEL = 20;
export const STANDARD = [15, 14, 13, 12, 10, 8];
export const COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const STEPS = [['class', 'Class'], ['background', 'Background'], ['species', 'Species'], ['abilities', 'Abilities'],
  ['skills', 'Skills & features'], ['spells', 'Spells'], ['gear', 'Equipment'], ['details', 'Name & details']];
export const mod = s => Math.floor((s - 10) / 2);
export const signed = n => (n >= 0 ? '+' : '−') + Math.abs(n);
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];

// What a class gives when it isn't the first one. Added classes say so themselves (multi in a pack).
const MULTI = { barbarian: { armor: ['shield'], weapons: ['martial'] }, bard: { armor: ['light'], skills: 1, instrument: 1 }, cleric: { armor: ['light', 'medium', 'shield'] }, druid: { armor: ['light', 'shield'] },
  fighter: { armor: ['light', 'medium', 'shield'], weapons: ['martial'] }, paladin: { armor: ['light', 'medium', 'shield'], weapons: ['martial'] }, ranger: { armor: ['light', 'medium', 'shield'], weapons: ['martial'], skills: 1 },
  rogue: { armor: ['light'], tools: ["Thieves' Tools"], skills: 1 }, warlock: { armor: ['light'] }, artificer: { armor: ['light', 'medium', 'shield'], tools: ["Thieves' Tools", "Tinker's Tools"] }, bloodhunter: { armor: ['light', 'medium', 'shield'], weapons: ['simple', 'martial'], tools: ["Alchemist's Supplies"] } };
const CASTER = { paladin: 'half', ranger: 'half', artificer: 'half', warlock: 'pact' };      // the rest of the casting classes are full casters
/** What the kinds of feat are called, in the order they're listed. */
export const FEAT_TYPES = { origin: 'Origin', general: 'General', 'fighting-style': 'Fighting Style', rare: 'Rare', 'very-rare': 'Very Rare', legendary: 'Legendary', 'epic-boon': 'Epic Boon', evolution: 'Evolution', 'skill-tree': 'Skill Tree', 'talent-tree': 'Talent Tree' };
const SLOT_TYPES = ['general', 'rare', 'very-rare', 'legendary', 'evolution', 'skill-tree', 'talent-tree'];
const MARTIAL_5 = ['barbarian', 'fighter', 'monk', 'paladin', 'ranger'];
// Levels with a feat to pick. Level 19 is an Epic Boon.
const FEAT_LEVELS = [4, 8, 12, 16, 19], MORE_FEATS = { fighter: [6, 14], rogue: [10] };
// Subclasses that learn a little magic (a third of the way to a full caster): what they know and their slots, by level.
const THIRD = {
  known: [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13],
  slots: [[], [], [2], [3], [3], [3], [4, 2], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1]],
};
const nine = a => Array.from({ length: 9 }, (_, i) => a[i] || 0);
const MASTERY = { paladin: 2, ranger: 2, rogue: 2 };      // the others are in the class table
const LANDS = {
  Arid: { 3: ['Blur', 'Burning Hands', 'Fire Bolt'], 5: ['Fireball'], 7: ['Blight'], 9: ['Wall of Stone'], resist: 'Fire' }, Polar: { 3: ['Fog Cloud', 'Hold Person', 'Ray of Frost'], 5: ['Sleet Storm'], 7: ['Ice Storm'], 9: ['Cone of Cold'], resist: 'Cold' },
  Temperate: { 3: ['Misty Step', 'Shocking Grasp', 'Sleep'], 5: ['Lightning Bolt'], 7: ['Freedom of Movement'], 9: ['Tree Stride'], resist: 'Lightning' }, Tropical: { 3: ['Acid Splash', 'Ray of Sickness', 'Web'], 5: ['Stinking Cloud'], 7: ['Polymorph'], 9: ['Insect Plague'], resist: 'Poison' },
};
// Safe first picks, marked "good start" and used by "Fill in the rest".
const GOOD = new Set(['Perception', 'Stealth', 'Athletics', 'Persuasion', 'Insight', 'Arcana', 'Survival', 'Investigation',
  'Fire Bolt', 'Sacred Flame', 'Eldritch Blast', 'Vicious Mockery', 'Guidance', 'Mage Hand', 'Light', 'Minor Illusion', 'Starry Wisp', 'Produce Flame', 'Ray of Frost',
  'Magic Missile', 'Cure Wounds', 'Healing Word', 'Shield', 'Mage Armor', 'Bless', 'Guiding Bolt', 'Sleep', 'Hex', 'Hellish Rebuke', 'Detect Magic', 'Thunderwave',
  'Faerie Fire', 'Entangle', 'Goodberry', 'Shield of Faith', 'Ensnaring Strike', 'Dissonant Whispers', 'Find Familiar', 'Chromatic Orb', 'Command',
  'Misty Step', 'Invisibility', 'Scorching Ray', 'Spiritual Weapon', 'Aid', 'Hold Person', 'Suggestion', 'Shatter', 'Lesser Restoration', 'Moonbeam', 'Pass without Trace',
  'Fireball', 'Counterspell', 'Revivify', 'Mass Healing Word', 'Spirit Guardians', 'Hypnotic Pattern', 'Call Lightning', 'Fly', 'Dispel Magic',
  'Polymorph', 'Banishment', 'Greater Invisibility', 'Dimension Door', 'Wall of Fire', 'Death Ward', 'Freedom of Movement', 'Ice Storm', 'Cone of Cold', 'Hold Monster', 'Mass Cure Wounds',
  'Greater Restoration', 'Wall of Force', 'Raise Dead', 'Scrying', 'Heal', 'Disintegrate', 'Chain Lightning', "Heroes' Feast", 'Sunbeam', 'Teleport', 'Resurrection', 'Fire Storm', 'Plane Shift',
  'Regenerate', 'Finger of Death', 'Power Word Stun', 'Maze', 'Holy Aura', 'Dominate Monster', 'Sunburst', 'Wish', 'Meteor Swarm', 'Foresight', 'True Resurrection', 'Mass Heal', 'Shapechange', 'True Polymorph',
  'Thirsting Blade', 'Devouring Blade', 'Lifedrinker', 'boon-of-fate', 'Divine Strike', 'Primal Strike', 'Multiattack Defense',
  'Pact of the Blade', 'Pact of the Tome', 'Agonizing Blast', "Devil's Sight", 'Eldritch Mind', 'Quickened Spell', 'Twinned Spell', 'ability-score-improvement', 'alert', 'skilled', 'Defense', 'Protector', 'Magician']);

export function blank(id) {
  return { v: 1, id, name: '', level: 1, cls: '', subclass: '', multi: [], background: '', species: '', lineage: '', size: '',
    scores: { method: 'array', base: {}, rolled: [] }, hp: { mode: 'average', rolls: {} }, picks: {},
    gear: { cls: 0, bg: 'A', bought: [], found: [] }, adj: {}, details: {}, look: {} };
}

/** The extra classes that fit: level is the whole character's, so the first class has what these leave over, and always at least 1. */
export function fitMulti(level, cls, list) {
  let left = level - 1; const seen = new Set([cls]), out = [];
  for (const m of Array.isArray(list) ? list : []) { const c = String(m?.cls || '').slice(0, 30), l = Math.min(left, Math.round(Number(m?.level)) || 0); if (!c || seen.has(c) || l < 1) continue; seen.add(c); left -= l; out.push({ cls: c, level: l, subclass: String(m.subclass || '').slice(0, 120) }); }
  return out;
}

/** A character from a file or an older save: keep what we know, drop anything odd. */
export function tidy(raw, id) {
  const b = blank(id), out = { ...b };
  if (!raw || typeof raw !== 'object') return out;
  for (const k of ['name', 'cls', 'subclass', 'background', 'species', 'lineage', 'size']) if (typeof raw[k] === 'string') out[k] = raw[k].slice(0, 120);
  if (typeof raw.camp === 'string' && /^[a-z0-9]{1,24}$/.test(raw.camp)) out.camp = raw.camp;      // the campaign it plays in
  const legend = tidyLegend(raw.legend); if (legend) out.legend = legend;      // it's in the Hall of Legends
  // the inventory: things given and found, which gifts have arrived with what was paid for them, and gold added or spent
  if (Array.isArray(raw.bag) && raw.bag.length) out.bag = raw.bag.slice(0, 400).filter(x => x && typeof x === 'object' && typeof x.n === 'string' && x.n.trim()).map((x, i) => ({ id: /^[a-z0-9]{1,24}$/.test(x.id) ? x.id : `x${i}`, n: x.n.slice(0, 120), q: Math.max(1, Math.min(9999, Math.round(Number(x.q)) || 1)), ...Object.fromEntries(Object.entries({ k: 80, r: 40, d: 3000, from: 120, note: 1000 }).filter(([k]) => typeof x[k] === 'string' && x[k]).map(([k, max]) => [k, x[k].slice(0, max)])), ...(x.at ? { at: typeof x.at === 'string' ? x.at.slice(0, 120) : true } : {}), ...(Number(x.gp) > 0 ? { gp: Number(x.gp) } : {}), ...(x.on ? { on: true } : {}), ...(typeof x.use === 'boolean' ? { use: x.use } : {}), ...(x.un ? { un: true } : {}), ...(x.priv ? { priv: true } : {}), ...(Number(x.ch) > 0 ? { ch: Math.min(200, Math.round(Number(x.ch))) } : {}), ...Object.fromEntries(['base', 'pick'].filter(k => typeof x[k] === 'string' && x[k]).map(k => [k, x[k].slice(0, 40)])), ...(x.m && madeOf(x.m) ? { m: madeOf(x.m) } : {}) }));
  if (Array.isArray(raw.got) && raw.got.length) out.got = raw.got.filter(g => Array.isArray(g) && /^[a-z0-9]{1,24}$/.test(g[0])).slice(-1000).map(([id, paid]) => [id, Math.max(0, Number(paid) || 0)]);
  if (Array.isArray(raw.gave) && raw.gave.length) out.gave = raw.gave.filter(g => Array.isArray(g) && /^[a-z0-9]{1,24}$/.test(g[0])).slice(-400).map(([id, took, c]) => [id, (Array.isArray(took) ? took : []).filter(t => Array.isArray(t) && typeof t[0] === 'string').slice(0, 20).map(([t, n]) => [t.slice(0, 90), Math.max(1, Number(n) || 1)]), Math.max(0, Number(c) || 0)]);      // what was given away and is out of the inventory (items/deals.js)
  if (Number.isFinite(raw.coins) && raw.coins) out.coins = Math.max(-1e9, Math.min(1e9, raw.coins));
  if (Array.isArray(raw.sale) && raw.sale.length) out.sale = raw.sale.filter(x => typeof x === 'string' && x).slice(0, 400).map(x => x.slice(0, 130));      // things set aside for sale: still carried
  const n = Math.round(Number(raw.level)); out.level = n >= 1 && n <= MAX_LEVEL ? n : 1;
  for (const k of ['scores', 'hp', 'gear', 'adj', 'details', 'look']) if (raw[k] && typeof raw[k] === 'object' && !Array.isArray(raw[k])) out[k] = { ...b[k], ...raw[k] };
  out.multi = fitMulti(out.level, out.cls, raw.multi);
  const base = {}; for (const a of ABIL) { const v = Number(out.scores.base?.[a]); if (v >= 3 && v <= 18) base[a] = Math.round(v); }
  out.scores = { method: ['array', 'buy', 'roll'].includes(out.scores.method) ? out.scores.method : 'array', base, rolled: (Array.isArray(out.scores.rolled) ? out.scores.rolled : []).map(Number).filter(v => v >= 3 && v <= 18).slice(0, 6) };
  for (const k of ['bought', 'found']) out.gear[k] = (Array.isArray(out.gear[k]) ? out.gear[k] : []).filter(i => Array.isArray(i) && typeof i[0] === 'string').map(([a, q]) => [a.slice(0, 80), Math.max(1, Math.min(999, Number(q) || 1))]);
  const lost = (Array.isArray(out.gear.out) ? out.gear.out : []).filter(i => Array.isArray(i) && typeof i[0] === 'string').slice(0, 200).map(([a, q]) => [a.slice(0, 80), Math.max(1, Math.min(9999, Number(q) || 1))]); if (lost.length) out.gear.out = lost; else delete out.gear.out;      // starting gear that was given away
  for (const k of ['hp', 'ac', 'init', 'speed']) out.adj[k] = Math.max(-99, Math.min(99, Math.round(Number(out.adj[k]) || 0)));
  for (const k of ['details', 'look']) out[k] = Object.fromEntries(Object.entries(out[k]).filter(([, v]) => typeof v === 'string').map(([a, v]) => [a, v.slice(0, 4000)]));
  for (const [k, v] of Object.entries(raw.picks || {})) if (Array.isArray(v)) out.picks[k] = v.filter(x => typeof x === 'string').slice(0, 80);
  return out;
}

export class Rules {
  /** packs: the player's own content, in the same shape as players.json (see the "My content" page). */
  constructor(data, spells, packs = []) {
    const join = k => [...(data[k] || []), ...packs.flatMap(p => (p[k] || []).map(x => ({ ...x, src: 'mine', pack: p.name })))];
    this.data = { ...data, mastery: Object.assign({}, data.mastery, ...packs.map(p => p.masteries || {})) };
    for (const k of ['classes', 'subclasses', 'backgrounds', 'species', 'feats']) this[k] = join(k);
    this.spells = [...spells, ...packs.flatMap(p => (p.spells || []).map(s => ({ ...s, mine: true })))];
    this.heroes = packs.flatMap(p => p.heroes || []);      // example heroes for classes that came with a pack (heroes.js)
    this.old = packs.flatMap(p => p.old || []);      // older versions of spells, only for reading in the library
    // an added class can use spells that are already here
    const lists = packs.flatMap(p => Object.entries(p.lists || {}).map(([c, names]) => [c, new Set(names)]));
    if (lists.length) this.spells = this.spells.map(s => { const more = lists.filter(([c, n]) => n.has(s.n) && !s.c.includes(c)).map(([c]) => c); return more.length ? { ...s, c: [...s.c, ...new Set(more)] } : s; });
    const by = (list, key) => new Map(list.map(x => [x[key], x]));
    this.cls = by(this.classes, 'slug'); this.sub = by(this.subclasses, 'slug'); this.bg = by(this.backgrounds, 'slug');
    this.gear = [...data.gear, ...join('gear').filter(g => !data.gear.includes(g) && !data.gear.some(x => x.n === g.n)).map(g => ({ ...g, mine: true }))];
    this.items = join('items'); this.texts = new Map(this.items.map(i => [itemKey(i.name), { k: i.kind, at: i.attune, d: i.d, fx: i.fx, plainly: true }])); this.notes = join('rules');      // magic items and rules, for looking up
    this.pdf = new Map(packs.filter(p => p.pdf).map(p => [p.name, p.pdf]));      // books that people have their own PDF of
    this.sp = by(this.species, 'slug'); this.feat = by(this.feats, 'slug'); this.spell = by(this.spells, 'n'); this.item = by(this.gear, 'n');
    // "Alert (2014)" or "Goliath (Multiverse)" from a book is an older version of "Alert" or "Goliath" (or of the name in its "of"): the lists show the newest, its page shows the older one inside (the owner's wish, as with the monsters). Saved picks still find it by its slug.
    const base = x => String(x.of || x.name || x.n || '').replace(/\s*\((?:2014|Multiverse)\)$/, ''), vk = (k, x) => `${k}|${x.cls || ''}|${base(x).toLowerCase().replace(/[^a-z0-9]+/g, '')}`; this.older_ = new Map(); this.folded = new Set();
    for (const k of ['subclasses', 'backgrounds', 'species', 'feats']) { const now = new Set(this[k].filter(x => base(x) === (x.name || x.n)).map(x => vk(k, x))); for (const x of this[k]) if (base(x) !== (x.name || x.n) && now.has(vk(k, x))) { this.folded.add(x); this.older_.set(vk(k, x), [...(this.older_.get(vk(k, x)) || []), x]); } }
    this.olderOf = (k, x) => this.older_.get(vk(k, x)) || [];
    this.skillNames = Object.keys(data.skills);
    this.tools = this.gear.filter(g => g.tool);
    this.full = (this.cls.get('wizard') || this.classes[0])?.levels.map(x => x.slots) || [];      // the slots of a full caster, for mixed casters
  }

  subclassesFor(cls) { return this.subclasses.filter(s => s.cls === cls && !this.folded.has(s)); }
  /** The list without the older versions that are folded into their newest one. */
  shown(list) { return list.filter(x => !this.folded?.has(x)); }

  /** One entry for each class a character has: { cls, sub, L: levels in it, row: its line in the class table, pre: what its picks start with }. */
  /** The open magic items' texts (lookup.json), so the ones a character carries count. */
  addTexts(list) { for (const i of list || []) this.texts.set(itemKey(i.n), { k: i.k, at: i.at, d: i.d }); return this; }
  /** What one thing in an inventory does right now: see itemFx(). */
  gives(x) { const text = this.texts.get(itemKey(x.n)), base = bagPiece(this, x); return { ...itemFx(x, text, base), base, text }; }
  tracks(ch) {
    const extra = (ch.multi || []).filter(m => this.cls.has(m.cls) && m.cls !== ch.cls), one = (c, L, sub, pre) => ({ cls: this.cls.get(c), L, row: this.cls.get(c)?.levels[L - 1] || {}, sub: L >= 3 && this.sub.get(sub)?.cls === c ? this.sub.get(sub) : null, pre });
    return [one(ch.cls, ch.level - extra.reduce((t, m) => t + m.level, 0), ch.subclass, ''), ...(this.cls.has(ch.cls) ? extra.map(m => one(m.cls, m.level, m.subclass, `${m.cls}:`)) : [])];
  }

  resolve(ch) {
    const R = this, tracks = R.tracks(ch), { cls, sub } = tracks[0], many = tracks.length > 1, bg = R.bg.get(ch.background), sp = R.sp.get(ch.species);
    const lv = c => tracks.find(t => t.cls?.slug === c)?.L || 0, rowOf = c => tracks.find(t => t.cls?.slug === c)?.row || {}, subLv = s => tracks.find(t => t.sub?.slug === s)?.L || 0;
    const lin = sp?.lineage?.options.find(o => o.n === ch.lineage) || null;
    const L = ch.level, pb = 2 + Math.floor((L - 1) / 4);
    const choices = [], problems = [];
    const need = (step, msg) => problems.push({ step, msg });
    const st = { skills: new Map(), expert: new Set(), tools: new Map(), langs: new Map([['Common', 'Everyone']]), feats: [], spells: [],
      weapons: new Set(cls?.weapons || []), armor: new Set(cls?.armor || []), features: [], resist: [], saves: new Set(cls?.saves || []), after: [], on: [] };

    // One choice. options: {id, name, note, off}. off says why it can't be picked. Returns the valid picks.
    const add = (key, step, label, n, options, extra = {}) => {
      const seen = new Set(), ok = new Map(options.map(o => [o.id, o]));
      const picked = (ch.picks[key] || []).filter(id => ok.has(id) && !ok.get(id).off && !seen.has(id) && seen.add(id)).slice(0, n);
      const free = options.filter(o => !o.off).length;
      const want = Math.min(n, free);
      for (const o of options) if (GOOD.has(o.id)) o.good = true;
      choices.push({ key, step, label, n: want, options, picked, ...extra });
      if (picked.length < want && !extra.optional) need(step, `${label}: pick ${want - picked.length}${picked.length ? ' more' : ''}`);
      return picked;
    };
    const has = name => st.spells.some(s => s.n === name);
    const addSkill = (s, why) => { if (!st.skills.has(s)) st.skills.set(s, why); };
    const skillOpts = list => list.map(s => ({ id: s, name: s, note: ABIL_NAME[R.data.skills[s]], off: st.skills.has(s) ? `You have it from ${st.skills.get(s)}` : '' }));
    const pickSkills = (key, label, n, list, why, step = 'skills', exp = false) => add(key, step, label, n, skillOpts(list), { kind: 'skill' }).forEach(s => { addSkill(s, why); if (exp) st.expert.add(s); });
    const toolOpts = (kinds, of = []) => R.tools.filter(t => (of.length ? of.includes(t.n) : !kinds || kinds.includes(t.tool))).map(t => ({ id: t.n, name: t.n, off: st.tools.has(t.n) ? `You have it from ${st.tools.get(t.n)}` : '' }));
    const addSpell = (n, why, ab, x = {}) => { if (!has(n)) st.spells.push({ n, l: R.spell.get(n)?.l ?? x.l ?? null, why, ab, ...x }); };
    const spellOpts = list => list.map(s => ({ id: s.n, name: s.n, spell: s, level: s.l, off: has(s.n) ? 'You already have it' : '' }));
    const pickSpells = (key, label, n, list, why, ab, x = {}) => {
      const got = add(key, 'spells', label, n, spellOpts(list), { kind: 'spell', help: x.help });
      got.forEach(s => addSpell(s, why, ab, x));
      return got;
    };
    const listOf = (c, lo, hi) => { const more = tracks.find(t => t.cls?.slug === c)?.sub?.lists; return R.spells.filter(s => (c === '*' || s.c.includes(c) || more?.some(x => s.c.includes(x))) && s.l >= lo && s.l <= hi); };
    const choiceAb = (key, step, label) => add(key, step, label, 1, ['INT', 'WIS', 'CHA'].map(a => ({ id: a, name: ABIL_NAME[a], note: cls?.casting === a ? 'Same as your class' : '' })))[0] || cls?.casting || 'INT';

    const langOpts = rare => [...R.data.languages, ...(rare ? R.data.rareLanguages : [])].map(l => ({ id: l, name: l, off: st.langs.has(l) ? 'You already know it' : '' }));
    let keyAb = '';
    const styles = [];
    // t: the class a sum belongs to, so "L" is the level in that class. A feat has none, and uses the whole character's level.
    const keyOf = t => t?.key || keyAb || 'INT';
    const calc = (e, t) => sum(e, { L: t ? t.L : L, pb, lv: c => (R.cls.has(c) ? lv(c) : NaN), m: a => mod(scores[a === 'KEY' ? keyOf(t) : a === 'CAST' ? (t || tracks[0]).cls?.casting || 'INT' : a]) });
    const whole = (e, t) => { const v = Number(calc(e, t)); return Number.isFinite(v) ? v : 0; };
    const fill = (x, t) => String(x || '').replace(SUM, (_, e) => calc(e, t));
    // ---- what added classes, subclasses and feats do (see tidyMech in packs.js). Numbers and spells come later, from st.on.
    const apply = (x, why, key, step = 'skills', t = null) => (x?.mech || []).forEach((b, i) => {
      const L = t ? t.L : ch.level;
      if ((b.l || 1) > L) return;
      const k = `${key}.${i}`, to = (b.ability || [])[0] && (add(`${key}.ability`, step, `${why}: main ability`, 1, b.ability.map(a => ({ id: a, name: ABIL_NAME[a], note: signed(mod(scores[a])) })))[0] || b.ability[0]);
      if (to) { if (t) t.key = to; if (!t || !many) keyAb = to; else keyAb ||= to; }
      st.on.push({ ...b, why, k, step, plus: st.plus, t });
      if (b.savePlus && st.plus) st.saves.add(st.plus);
      (b.have || []).forEach(v => addSkill(v, why)); (b.exp || []).forEach(v => { addSkill(v, why); st.expert.add(v); });
      (b.grow || []).forEach(v => { if (st.skills.has(v)) st.expert.add(v); else addSkill(v, why); });
      if (b.skills?.up) add(`${k}.sk`, step, `${why}: skill`, b.skills.n, b.skills.of.map(v => ({ id: v, name: v, note: st.skills.has(v) ? 'Expertise' : ABIL_NAME[R.data.skills[v]], off: st.expert.has(v) ? 'You already have Expertise' : '' })), { kind: 'skill' })
        .forEach(v => (st.skills.has(v) ? st.expert.add(v) : addSkill(v, why)));
      else if (b.skills) pickSkills(`${k}.sk`, `${why}: skill${b.skills.n > 1 ? 's' : ''}`, b.skills.n, b.skills.of.length ? b.skills.of : R.skillNames, why, step, b.skills.exp);
      (b.tools || []).forEach(t => { if (!st.tools.has(t)) st.tools.set(t, why); });
      if (b.toolPick) add(`${k}.tool`, step, `${why}: tool`, b.toolPick.n, toolOpts(b.toolPick.kinds.length ? b.toolPick.kinds : null, b.toolPick.of)).forEach(t => st.tools.set(t, why));
      if (b.weaponPick) {      // training with a few weapons, not a whole group
        const q = b.weaponPick; add(`${k}.weapon`, step, q.label || `${why}: weapon`, whole(q.n, t), R.gear.filter(g => g.w && (q.also.includes(g.n) || (!(q.melee && g.w.ranged) && !q.not.some(p => g.w.props.includes(p)))))
          .map(g => ({ id: g.n, name: g.n, note: `${g.w.ranged ? 'ranged' : 'melee'} · ${g.w.dmg} ${g.w.type.toLowerCase()}` })), { help: q.help }).forEach(n => st.weapons.add(n));
      }
      (b.weapons || []).forEach(w => st.weapons.add(w)); (b.armor || []).forEach(a => st.armor.add(a)); (b.resist || []).forEach(r => st.resist.push(r));
      (b.know || []).forEach(l => st.langs.set(l, why)); if (b.langs) add(`${k}.langs`, step, `${why}: languages`, b.langs, langOpts(true)).forEach(l => st.langs.set(l, why));
      (b.saves || []).forEach(a => st.saves.add(a));
      if (b.savePick) add(`${k}.save`, step, `${why}: saving throw`, 1, b.savePick.map(a => ({ id: a, name: ABIL_NAME[a], off: st.saves.has(a) ? 'You already have it' : '' }))).forEach(a => st.saves.add(a));
      if (b.style) { const f = add(`${k}.style`, step, 'Fighting Style', 1, R.feats.filter(v => v.type === 'fighting-style' && b.style.includes(v.name)).map(v => ({ id: v.name, name: v.name, note: plainSums(v.d) })))[0]; if (f) styles.push(f); }
      for (const c of b.pick || []) add(`${k}.${c.key}`, step, c.label, whole(c.n, t), c.opts.map(o => ({ id: o.n, name: o.n, desc: plainSums(o.d), off: (o.l || 1) > L ? `Needs level ${o.l}` : '' })), { help: c.help })
        .forEach(n => { if (!c.quiet) st.features.push({ n, d: c.opts.find(o => o.n === n).d, src: c.label, t }); });
    });

    // ---- the big four
    if (!cls) need('class', 'Pick a class');
    for (const t of tracks) if (t.cls && t.L >= 3 && !t.sub) need('class', many ? `Pick a subclass for ${t.cls.name}` : 'Pick a subclass');
    if (!bg) need('background', 'Pick a background');
    if (!sp) need('species', 'Pick a species');
    if (sp?.lineage && !lin) need('species', `Pick your ${sp.lineage.label.toLowerCase()}`);
    const size = sp ? (sp.sizes.includes(ch.size) ? ch.size : sp.sizes[0]) : 'Medium';

    // ---- background
    if (bg) {
      bg.skills.forEach(s => addSkill(s, bg.name));
      (bg.choose || []).forEach((c, i) => pickSkills(`bgSkill${i}`, `${bg.name} skill${c.n > 1 ? 's' : ''}`, c.n, c.of, bg.name, 'background'));
      for (const t of bg.tools ? (/ or /.test(bg.tools) ? [bg.tools] : bg.tools.split(', ')) : []) {
        st.tools.set(R.tools.find(x => x.n.toLowerCase() === t.toLowerCase())?.n || cap(t), bg.name);
      }
      if (bg.toolPick) add('bgTool', 'background', 'Gaming set', 1, toolOpts(bg.toolPick)).forEach(t => st.tools.set(t, bg.name));
    }

    // ---- ability scores
    const scores = {}, base = ch.scores.base || {};
    for (const a of ABIL) scores[a] = base[a] || 10;
    const complete = ABIL.every(a => base[a]);
    const valid = scoresOk(ch.scores);
    if (!complete) need('abilities', 'Set your ability scores');
    else if (!valid) need('abilities', ch.scores.method === 'buy' ? 'You have spent too many points' : 'Use each score once');
    const abOpts = (list, plus, top = 20) => list.map(a => ({ id: a, name: ABIL_NAME[a], note: `${scores[a]} → ${scores[a] + plus}`, off: scores[a] + plus > top ? `Can’t go above ${top}` : '' }));
    if (bg) {
      const of = bg.abil || ABIL;
      const mode = add('bgMode', 'abilities', `${bg.name} ability boost`, 1, [{ id: '21', name: '+2 to one, +1 to another' }, { id: '111', name: '+1 to three' }])[0];
      if (mode === '21') {
        const two = add('bg2', 'abilities', '+2 to', 1, abOpts(of, 2))[0];
        if (two) scores[two] += 2;
        const one = add('bg1', 'abilities', '+1 to', 1, abOpts(of.filter(a => a !== two), 1))[0];
        if (one) scores[one] += 1;
      } else if (mode === '111') {
        (of.length === 3 ? of : add('bg111', 'abilities', '+1 to three', 3, abOpts(of, 1))).forEach(a => { scores[a] += 1; });
      }
    }

    // ---- feats. Their spells wait until the class spells are picked.
    /** What a character still needs before they can take a feat; '' if nothing. at: the class and level the feat is taken at. */
    const lacks = (f, at) => {
      const name = c => R.cls.get(c)?.name || cap(c), lvAt = c => (at && at.t.cls?.slug === c ? at.n : lv(c)), now = at ? at.n + L - at.t.L : L;
      if (f.first && !f.first.includes(ch.cls)) return `Only if your first class is ${f.first.map(name).join(' or ')}`;
      if (f.min > now) return `Needs level ${f.min}`;
      if (f.clsNeed) { const { list, lv: n, all } = f.clsNeed; if (!(all ? list.every(c => lvAt(c) >= n) : list.some(c => lvAt(c) >= n))) return `Needs level ${n} in ${list.map(name).join(all ? ' and ' : ' or ')}`; }
      if (f.caster && tracks.reduce((t, x) => t + (x.cls?.casting || x.sub?.third ? lvAt(x.cls.slug) : 0), 0) < f.caster) return `Needs ${f.caster} levels in classes that cast spells`;
      const before = (f.feats || []).filter(n => !st.feats.some(x => x.base === n || x.name === n)); if (before.length) return `Needs the feat ${before.join(' and ')}`;
      return '';
    };
    const needsMore = f => (f.needs && !f.needs.some(a => scores[a] >= 13) ? `Needs ${f.needs.map(a => ABIL_NAME[a]).join(' or ')} 13` : f.needsCast && !tracks.some(x => x.cls?.casting || x.sub?.third) ? 'Needs spells' : f.needsArmor && !st.armor.has(f.needsArmor) ? `Needs training with ${f.needsArmor === 'shield' ? 'shields' : `${f.needsArmor} armour`}` : '');
    /** For looking through the feats: {} if this character could take it now, { later } if only levels are missing, { no } if something else is in the way. */
    const featCan = f => {
      if (!ch.cls) return { no: 'This character has no class yet' }; const had = st.feats.find(x => x.slug === f.slug), mine = tracks.map(t => t.cls?.slug), names = l => l.map(c => R.cls.get(c)?.name || cap(c)).join(' or ');
      if (f.type === 'fighting-style') return styles.includes(f.name) ? { no: 'You already have it' } : f.lists?.length || mine.some(c => ['fighter', 'paladin', 'ranger'].includes(c)) ? {} : { no: 'Comes with a Fighting Style feature' };
      if (had && !['ability-score-improvement', 'skilled', 'magic-initiate'].includes(f.slug) && !(f.stages && had.stage < f.stages.length)) return { no: 'You already have it' };
      if (f.first && !f.first.includes(ch.cls)) return { no: `Only if your first class is ${names(f.first)}` };
      if (f.clsNeed && !(f.clsNeed.all ? f.clsNeed.list.every(c => mine.includes(c)) : f.clsNeed.list.some(c => mine.includes(c)))) return { no: `Only for ${names(f.clsNeed.list)}` };
      if (f.caster && !tracks.some(x => x.cls?.casting || x.sub?.third)) return { no: 'Only for classes that cast spells' };
      const more = (f.slug === 'grappler' && Math.max(scores.STR, scores.DEX) < 13 && 'Needs Strength or Dexterity 13') || needsMore(f) || (f.feats || []).filter(n => !st.feats.some(x => x.base === n || x.name === n)).map(n => `Needs the feat ${n}`)[0]; if (more) return { no: more };
      const least = Math.max(f.min || 0, f.type === 'epic-boon' ? 19 : SLOT_TYPES.includes(f.type) ? 4 : 0), soon = least > L ? `From level ${least}` : lacks(f); return soon ? { later: soon } : {};
    };
    const originFeats = at => R.feats.filter(f => f.type === 'origin').map(f => ({ id: f.slug, name: f.name, feat: f, off: lacks(f, at) || (!['skilled', 'magic-initiate'].includes(f.slug) && st.feats.some(x => x.slug === f.slug) ? 'You already have it' : '') }));
    // Ability boosts: { of, by, top }. With one ability there's nothing to pick.
    const bump = (list, key, step, who) => (list || []).forEach((b, i) => {
      const got = b.of.length === 1 ? b.of : add(`${key}.ab${i || ''}`, step, `${who}: +${b.by} to`, 1, abOpts(b.of, b.by, b.top));
      got.forEach(a => { scores[a] = Math.max(scores[a], Math.min(b.top, scores[a] + b.by)); st.plus = a; });
    });
    const miLists = new Set();
    const takeNode = (n, key, step, why) => {
      const { f, got } = st.tree, x = f.tree.find(y => y.n === n); got.add(n);
      st.feats.push({ slug: f.slug, base: f.name, node: n, name: `${f.name}: ${n}`, d: x.d, why });
      bump(x.bump, `${key}.node`, step, n); apply(x, n, `${key}.node`, step); st.plus = '';
    };
    const takeFeat = (slug, key, step, why, fixedList) => {
      const f = R.feat.get(slug); if (!f) return;
      if (f.stages) {      // taken again, it goes up a level
        const had = st.feats.find(x => x.slug === slug), i = had ? had.stage : 0, s = f.stages[i]; if (!s) return;
        const it = had || { slug, base: f.name, d: '', why }; it.stage = i + 1; it.name = `${f.name} (level ${i + 1})`; it.d += `${i ? '\n' : ''}**Level ${i + 1}:** ${s.d}`;
        if (!had) st.feats.push(it);
        bump(s.bump, key, step, it.name); apply(s, f.name, `${key}.${slug}`, step); st.plus = ''; return;
      }
      if (f.tree) {        // every later feat is the next step in the tree
        st.tree = { f, got: new Set() };
        const n = add(`${key}.node`, step, `${f.name}: where you start`, 1, f.tree.filter(x => x.start).map(x => ({ id: x.n, name: x.n, desc: plainSums(x.d) })), { tree: f, got: [] })[0];
        if (n) takeNode(n, key, step, why); else st.feats.push({ slug, base: f.name, name: f.name, d: f.d, why });
        return;
      }
      st.feats.push({ slug, base: f.name, name: f.name + (fixedList ? ` (${cap(fixedList)})` : ''), d: f.d, why });
      if (slug === 'skilled') {
        add(`${key}.skilled`, step, 'Skilled: any three skills or tools', 3, [...skillOpts(R.skillNames), ...toolOpts()], { kind: 'skill' })
          .forEach(x => (R.data.skills[x] ? addSkill(x, 'Skilled') : st.tools.set(x, 'Skilled')));
      } else if (slug === 'magic-initiate') {
        const list = fixedList || add(`${key}.list`, step, 'Magic Initiate: spell list', 1, ['cleric', 'druid', 'wizard'].map(c => ({ id: c, name: cap(c), off: miLists.has(c) ? 'You already used this list' : '' })))[0];
        if (!list) return;
        miLists.add(list);
        const ab = choiceAb(`${key}.ab`, step, 'Magic Initiate: casting ability');
        st.after.push(() => {
          pickSpells(`${key}.cantrips`, `Magic Initiate cantrips (${cap(list)})`, 2, listOf(list, 0, 0), 'Magic Initiate', ab);
          pickSpells(`${key}.spell`, `Magic Initiate 1st level spell (${cap(list)})`, 1, listOf(list, 1, 1), 'Magic Initiate', ab, { always: true, free: 'once per Long Rest' });
        });
      } else if (slug === 'grappler') {
        add(`${key}.ab`, step, 'Grappler: +1 to', 1, abOpts(['STR', 'DEX'], 1)).forEach(a => { scores[a] += 1; });
      } else if (f.plus?.length) {
        add(`${key}.ab`, step, `${f.name}: +1 to`, 1, abOpts(f.plus, 1, f.type === 'epic-boon' ? 30 : 20).map(o => (f.mech?.some(b => b.savePlus) && st.saves.has(o.id) ? { ...o, off: 'You already have that save' } : o))).forEach(a => { scores[a] += 1; st.plus = a; });
      }
      bump(f.bump, key, step, f.name);
      apply(f, f.name, `${key}.${slug}`, step); st.plus = '';
    };
    if (bg?.feat) {
      const swap = originFeats().filter(o => o.feat.swap), f = swap.length && add('bgSwap', 'background', `Swap ${R.feat.get(bg.feat)?.name || 'the feat'} for another (if you like)`, 1, swap, { optional: true, kind: 'feat' })[0];
      if (f) takeFeat(f, 'bgSwap', 'background', bg.name); else takeFeat(bg.feat, 'bgFeat', 'background', bg.name, bg.featList);
    }
    else if (bg) { const f = add('bgFeat', 'background', 'Starting feat', 1, originFeats(), { kind: 'feat' })[0]; if (f) takeFeat(f, 'bgFeat', 'background', bg.name); }

    // ---- species
    if (sp) {
      for (const t of sp.traits) if ((t.l || 1) <= L) st.features.push({ ...t, src: sp.name });
      if (lin?.resist) st.resist.push(lin.resist);
      if (sp.slug === 'dwarf') st.resist.push('Poison');
      if (sp.slug === 'elf') pickSkills('elfSkill', 'Keen Senses skill', 1, ['Insight', 'Perception', 'Survival'], 'Keen Senses', 'species');
      if (sp.slug === 'human') {
        pickSkills('humanSkill', 'Human skill', 1, R.skillNames, 'Human', 'species');
        const f = add('humanFeat', 'species', 'Human feat', 1, originFeats(), { kind: 'feat' })[0];
        if (f) takeFeat(f, 'humanFeat', 'species', 'Human');
      }
      if (lin?.spells || sp.slug === 'tiefling') {
        const ab = choiceAb('spAb', 'species', `${sp.name} casting ability`);
        if (sp.slug === 'tiefling') addSpell('Thaumaturgy', 'Tiefling', ab);
        for (const [lv, names] of Object.entries(lin?.spells || {})) if (lv <= L) names.forEach(n => addSpell(n, lin.n, ab, R.spell.get(n)?.l ? { always: true, free: n === 'Speak with Animals' ? `${pb} times per Long Rest` : 'once per Long Rest' } : {}));
      }
    }

    // ---- class
    const mastered = []; let invocations = [];
    for (const t of tracks) if (t.cls) {
      const { cls, sub, L, row, pre } = t, c = cls.slug, at = n => L >= n, K = k => pre + k;      // the first class's picks keep their old names, so saved characters still open
      let order = '', strike = '';
      if (!pre) pickSkills('clsSkills', `${cls.name} skills`, cls.skills.n, cls.skills.of, cls.name);
      const more = pre ? cls.multi || MULTI[c] || {} : { tools: cls.tools?.fixed };
      if (pre) {
        (more.armor || []).forEach(x => st.armor.add(x)); (more.weapons || []).forEach(x => st.weapons.add(x));
        if (more.skills) pickSkills(K('clsSkills'), `${cls.name} skill${more.skills > 1 ? 's' : ''}`, more.skills, c === 'bard' ? R.skillNames : cls.skills.of, cls.name);
        if (more.instrument) add(K('clsTools'), 'skills', 'Musical instrument', 1, toolOpts(['instrument'])).forEach(x => st.tools.set(x, cls.name));
      }
      for (const x of more.tools || []) if (!st.tools.has(x)) st.tools.set(x, cls.name);
      if (!pre && cls.tools?.kind) add('clsTools', 'skills', cls.tools.n > 1 ? 'Musical instruments' : 'Artisan’s tools or instrument', cls.tools.n, toolOpts(cls.tools.kind)).forEach(t => st.tools.set(t, cls.name));
      for (const f of cls.features) if (f.l <= L) st.features.push({ ...f, src: `${cls.name} ${f.l}`, t });
      for (const f of sub?.features || []) if (f.l <= L) st.features.push({ ...f, src: `${sub.name} ${f.l}`, t });

      if (c === 'cleric') {
        order = add(K('order'), 'skills', 'Divine Order', 1, [{ id: 'Protector', name: 'Protector', note: 'Martial weapons and Heavy armor' }, { id: 'Thaumaturge', name: 'Thaumaturge', note: 'One more cantrip, and better Arcana and Religion checks' }])[0];
        if (order === 'Protector') { st.weapons.add('martial'); st.armor.add('heavy'); }
      }
      if (c === 'druid') {
        order = add(K('order'), 'skills', 'Primal Order', 1, [{ id: 'Magician', name: 'Magician', note: 'One more cantrip, and better Arcana and Nature checks' }, { id: 'Warden', name: 'Warden', note: 'Martial weapons and Medium armor' }])[0];
        if (order === 'Warden') { st.weapons.add('martial'); st.armor.add('medium'); }
        st.langs.set('Druidic', 'Druid'); addSpell('Speak with Animals', 'Druidic', 'WIS', { always: true });
      }
      if (c === 'fighter' || (at(2) && (c === 'paladin' || c === 'ranger'))) {
        const o = R.feats.filter(f => f.type === 'fighting-style').map(f => ({ id: f.name, name: f.name, note: plainSums(f.d), off: styles.includes(f.name) ? 'You already have it' : '' }));
        if (c === 'paladin') o.push({ id: 'Blessed Warrior', name: 'Blessed Warrior', note: 'Two Cleric cantrips instead' });
        if (c === 'ranger') o.push({ id: 'Druidic Warrior', name: 'Druidic Warrior', note: 'Two Druid cantrips instead' });
        styles.push(...add(K('style'), 'skills', 'Fighting Style', 1, o));
        if (sub?.slug === 'champion' && at(7)) styles.push(...add(K('style2'), 'skills', 'Champion: second Fighting Style', 1, o.map(x => ({ ...x, off: styles.includes(x.id) ? 'You already have it' : '' }))));
      }
      if (at(7) && (c === 'cleric' || c === 'druid')) {
        const hit = c === 'cleric' ? ['Divine Strike', 'Necrotic or Radiant'] : ['Primal Strike', 'Cold, Fire, Lightning or Thunder'];
        strike = add(K('strikes'), 'skills', c === 'cleric' ? 'Blessed Strikes' : 'Elemental Fury', 1, [{ id: hit[0], name: hit[0], note: `Once a turn, a weapon hit does +${at(c === 'cleric' ? 14 : 15) ? 2 : 1}d8 ${hit[1]}` }, { id: 'Potent Spellcasting', name: 'Potent Spellcasting', note: `Add your Wisdom modifier to ${cls.name} cantrip damage` }])[0];
      }
      if (c === 'rogue' && at(15)) { st.saves.add('WIS'); st.saves.add('CHA'); }
      if (c === 'monk' && at(14)) ABIL.forEach(a => st.saves.add(a));
      if (sub?.slug === 'draconic-sorcery' && at(6)) st.resist.push(...add(K('affinity'), 'skills', 'Elemental Affinity', 1, ['Acid', 'Cold', 'Fire', 'Lightning', 'Poison'].map(t => ({ id: t, name: t, note: 'Resist it, and add Charisma to your spells of that type' }))));
      if (c === 'barbarian' && at(3)) pickSkills(K('primal'), 'Primal Knowledge skill', 1, cls.skills.of, 'Primal Knowledge');
      apply(cls, cls.name, K('clsMech'), 'skills', t); if (sub) apply(sub, sub.name, K('subMech'), 'skills', t);
      Object.assign(t, { order, strike });
      if (sub?.slug === 'college-of-lore') pickSkills(K('lore'), 'College of Lore skills', 3, R.skillNames, 'College of Lore');
      const own = cls.mastery, nm = row.weapon_mastery || MASTERY[c] || (own && whole(own.n, t));
      if (nm) mastered.push(...add(K('mastery'), 'skills', 'Weapon Mastery', nm, R.gear.filter(g => g.w && canUse(st.weapons, g.w, g.n) && (c !== 'barbarian' || !g.w.ranged) && (!own?.ranged || g.w.ranged || sub?.slug === own.all) && R.data.mastery[g.w.mastery])
        .map(g => ({ id: g.n, name: g.n, note: `${g.w.mastery} · ${g.w.dmg} ${g.w.type.toLowerCase()}`, tip: R.data.mastery[g.w.mastery], own: ownedNames(R, ch, tracks[0].cls, bg).includes(g.n), off: mastered.includes(g.n) ? 'You already have it' : '' })), { help: 'Mastery gives a weapon an extra effect. Pick ones you plan to carry; you can change them after a Long Rest.' }));
      if (c === 'sorcerer' && at(2)) add(K('metamagic'), 'skills', 'Metamagic', at(17) ? 6 : at(10) ? 4 : 2, R.data.metamagic.map(o => ({ id: o.n, name: o.n, desc: o.d })))
        .forEach(n => st.features.push({ n, d: R.data.metamagic.find(o => o.n === n).d, src: 'Metamagic' }));
      if (c === 'warlock') {
        const raw = ch.picks[K('invocations')] || [];
        invocations = add(K('invocations'), 'skills', 'Eldritch Invocations', row.eldritch_invocations, R.data.invocations.map(o => ({ id: o.n, name: o.n, desc: o.d,
          off: (o.l || 1) > L ? `Needs level ${o.l}` : o.needs && !raw.includes(o.needs) ? `Needs ${o.needs}` : '' })));
        invocations.forEach(n => st.features.push({ n, d: R.data.invocations.find(o => o.n === n).d, src: 'Eldritch Invocation' }));
        if (invocations.includes('Lessons of the First Ones')) { const f = add(K('lessons'), 'skills', 'Lessons of the First Ones: feat', 1, originFeats(), { kind: 'feat' })[0]; if (f) takeFeat(f, K('lessons'), 'skills', 'Lessons of the First Ones'); }
      }
      if (sub?.slug === 'hunter') add(K('prey'), 'skills', 'Hunter’s Prey', 1, [{ id: 'Colossus Slayer', name: 'Colossus Slayer', note: '+1d8 once a turn against a wounded target' }, { id: 'Horde Breaker', name: 'Horde Breaker', note: 'One more attack against a second creature nearby' }]);
      if (sub?.slug === 'hunter' && at(7)) add(K('tactics'), 'skills', 'Defensive Tactics', 1, [{ id: 'Escape the Horde', name: 'Escape the Horde', note: 'Opportunity Attacks against you have Disadvantage' }, { id: 'Multiattack Defense', name: 'Multiattack Defense', note: 'A creature that hits you has Disadvantage on its other attacks against you this turn' }]);
      for (const n of [...FEAT_LEVELS, ...(MORE_FEATS[c] || cls.moreFeats || [])].sort((a, b) => a - b).filter(at)) {
        const boon = n === 19, tag = n === 4 ? '' : `${n}`, who = many ? `${cls.name} level ${n}` : `Level ${n}`, lvl = n === 4 && !many ? '' : `${who}: `, key = K(`feat${n}`), slot = { t, n }, label = boon ? `${who} Epic Boon` : `${who} feat`, why = many ? `${cls.name} ${n}` : `Level ${n}`;      // level 4 keeps its old names, so saved characters still open
        if (st.tree) {
          const { f, got } = st.tree, o = f.tree.filter(x => !x.start && !got.has(x.n)).map(x => ({ id: `>${x.n}`, name: x.n, desc: plainSums(x.d), off: x.from.some(y => got.has(y)) ? '' : `Needs ${x.from.join(' or ')}` }));
          if (o.some(x => !x.off)) { const p = add(key, 'skills', `${label}: next step in ${f.name}`, 1, o, { tree: f, got: [...got], help: 'A tree replaces every feat you’d get after it.' })[0]; if (p) takeNode(p.slice(1), key, 'skills', why); continue; }
        }
        const f = add(key, 'skills', label, 1, [...(boon ? ['epic-boon', ...SLOT_TYPES] : SLOT_TYPES).flatMap(k => R.feats.filter(x => x.type === k)).map(x => { const had = st.feats.find(y => y.slug === x.slug); return { id: x.slug, name: x.stages && had ? `${x.name} (level ${had.stage + 1})` : x.name, feat: x,
          off: x.slug === 'grappler' && Math.max(scores.STR, scores.DEX) < 13 ? 'Needs Strength or Dexterity 13' : x.slug !== 'ability-score-improvement' && had && !(x.stages && had.stage < x.stages.length) ? 'You already have it' : lacks(x, slot) || needsMore(x) }; }), ...originFeats(slot)], { kind: 'feat' })[0];
        if (f === 'ability-score-improvement') {
          const top2 = Math.max(...ABIL.filter(a => scores[a] <= 18).map(a => scores[a]), 0);
          const m = add(K(`asiMode${tag}`), 'skills', `${lvl}Ability Score Improvement`, 1, [{ id: '2', name: '+2 to one', off: top2 ? '' : 'Your scores are too high for this' }, { id: '11', name: '+1 to two' }])[0];
          if (m === '2') add(K(`asi2${tag && '.'}${tag}`), 'skills', `${lvl}+2 to`, 1, abOpts(ABIL, 2)).forEach(a => { scores[a] += 2; });
          if (m === '11') add(K(`asi11${tag && '.'}${tag}`), 'skills', `${lvl}+1 to two`, 2, abOpts(ABIL, 1)).forEach(a => { scores[a] += 1; });
        } else if (f) takeFeat(f, key, 'skills', why);
      }
      if (at(20)) for (const a of { barbarian: ['STR', 'CON'], monk: ['DEX', 'WIS'] }[c] || []) scores[a] = Math.max(scores[a], Math.min(25, scores[a] + 4));
      // expertise last, once every skill is known
      const nx = { rogue: at(6) ? 4 : 2, bard: at(9) ? 4 : at(2) ? 2 : 0, ranger: at(9) ? 3 : at(2) ? 1 : 0, wizard: at(2) ? 1 : 0 }[c] || 0;
      if (nx) {
        const only = c === 'wizard' ? ['Arcana', 'History', 'Investigation', 'Medicine', 'Nature', 'Religion'] : null;
        const o = [...st.skills.keys()].filter(s => !only || only.includes(s)).sort().map(s => ({ id: s, name: s }));
        if (o.length) add(K('expertise'), 'skills', c === 'wizard' ? 'Scholar: Expertise' : 'Expertise', nx, o, { kind: 'skill', help: 'Doubles your Proficiency Bonus for that skill.' }).forEach(s => st.expert.add(s));
      }
    }
    for (const b of st.on) if (b.expPick) {
      const o = [...st.skills.keys()].filter(v => !st.expert.has(v)).sort().map(v => ({ id: v, name: v }));
      if (o.length) add(`${b.k}.exp`, b.step, `${b.why}: Expertise`, b.expPick, o, { kind: 'skill', help: 'Doubles your Proficiency Bonus for that skill.' }).forEach(v => st.expert.add(v));
    }
    add('langs', 'skills', 'Languages', 2, langOpts(false)).forEach(l => st.langs.set(l, 'Everyone'));
    if (lv('rogue')) { st.langs.set("Thieves' Cant", 'Rogue'); add('langRogue', 'skills', 'Thieves’ Cant: one more language', 1, langOpts(true)).forEach(l => st.langs.set(l, 'Rogue')); }
    if (lv('ranger') >= 2) add('langRanger', 'skills', 'Deft Explorer: two more languages', 2, langOpts(true)).forEach(l => st.langs.set(l, 'Ranger'));

    // ---- spells
    // What magic items change (itemfx.js). Two of the same item don't add up. The scores before that are kept for what a class asks.
    const own = { ...scores }, things = (ch.bag || []).map(x => ({ x, ...R.gives(x) })), twice = new Set(), magic = things.filter(o => o.on && o.says.length && !twice.has(o.x.n) && twice.add(o.x.n));
    for (const o of magic) for (const [a, b] of Object.entries(o.fx.plus)) scores[a] = Math.max(scores[a], Math.min(b.top, scores[a] + b.by));
    for (const o of magic) for (const [a, n] of Object.entries(o.fx.set)) scores[a] = Math.max(scores[a], n);
    const gain = k => magic.reduce((t, o) => t + (o.fx[k] || 0), 0); for (const o of magic) { st.resist.push(...o.fx.resist); if (o.fx.bows) ['Longbow', 'Shortbow'].forEach(w => st.weapons.add(w)); }
    const m = Object.fromEntries(ABIL.map(a => [a, mod(scores[a])]));
    for (const t of tracks) {
      const third = t.sub?.third; t.slots = nine((third ? third.slots?.[t.L - 1] || THIRD.slots[t.L - 1] : t.row.slots) || []);
      t.castAb = t.cls?.casting || (third?.ability === 'KEY' ? keyOf(t) : third?.ability) || '';
      t.kind = third ? (third.pact ? 'pact' : 'third') : t.cls?.casting ? t.cls.caster || CASTER[t.cls.slug] || 'full' : '';
    }
    // One class uses its own table. More than one add up to a level on the full caster's table. Pact Magic stays apart.
    const mix = tracks.filter(t => t.kind && t.kind !== 'pact' && t.slots.some(Boolean)), pacts = tracks.filter(t => t.kind === 'pact' && t.slots.some(Boolean)).sort((x, y) => y.L - x.L);
    const mixLv = mix.reduce((n, t) => n + (t.kind === 'full' ? t.L : t.kind === 'half' ? Math.ceil(t.L / 2) : Math.floor(t.L / 3)), 0);
    const slots = mix.length > 1 ? nine(R.full[Math.max(1, mixLv) - 1]) : (mix[0] || pacts[0])?.slots || nine([]), pactSlots = mix.length && pacts.length ? pacts[0].slots : null;
    const castAb = tracks.find(t => t.castAb)?.castAb || '';
    for (const t of tracks) if (t.cls) {
      const { cls, sub, L, row, pre, castAb, order } = t, c = cls.slug, K = k => pre + k, top = t.slots.reduce((x, n, i) => (n ? i + 1 : x), 0), always = (n, why) => addSpell(n, why, castAb || 'WIS', { always: true });
      if (c === 'paladin' && L >= 2) st.spells.push({ n: 'Divine Smite', l: 1, why: 'Paladin’s Smite', ab: 'CHA', always: true, free: 'once per Long Rest' });
      if (c === 'paladin' && L >= 5) addSpell('Find Steed', 'Faithful Steed', 'CHA', { always: true, free: 'once per Long Rest' });
      if (c === 'ranger') addSpell("Hunter's Mark", 'Favored Enemy', 'WIS', { always: true, free: `${row.favored_enemies} times per Long Rest` });
      for (const [lv, names] of Object.entries(sub?.spells?.always || {})) if (lv <= L) names.forEach(n => always(n, sub.name));
      if (sub?.slug === 'circle-of-the-land') {
        const land = add(K('land'), 'spells', 'Land (change it after any Long Rest)', 1, Object.entries(LANDS).map(([k, v]) => ({ id: k, name: k, note: [3, 5, 7, 9].filter(x => x <= L).flatMap(x => v[x]).join(', ') })))[0];
        if (land) for (const lv of [3, 5, 7, 9]) if (lv <= L) LANDS[land][lv].forEach(n => always(n, `${land} land`));
        if (land && L >= 10) st.resist.push(LANDS[land].resist);
      }
      if (c === 'warlock' && invocations.includes('Pact of the Chain')) addSpell('Find Familiar', 'Pact of the Chain', 'CHA', { always: true, free: 'any time' });

      const extra = (sub?.spells?.extra || []).filter(([lv]) => lv <= top).map(([lv, n]) => R.spell.get(n) || { n, l: lv, c: [], desc: 'This spell is from the same book as your subclass and isn’t in the open spell list. Ask your DM for its text.' });
      const withExtra = list => [...list, ...extra.filter(s => !list.includes(s))].sort((a, b) => a.l - b.l || a.n.localeCompare(b.n));
      if (c === 'bard' && L >= 20) ['Power Word Heal', 'Power Word Kill'].forEach(n => always(n, 'Words of Creation'));
      if (c === 'warlock' && L >= 9) addSpell('Contact Other Plane', 'Contact Patron', 'CHA', { always: true, free: 'once per Long Rest' });
      if (sub?.slug === 'draconic-sorcery' && L >= 18) { const d = st.spells.find(x => x.n === 'Summon Dragon'); if (d) d.free = 'once per Long Rest'; }
      const nc = (row.cantrips || 0) + (['Thaumaturge', 'Magician'].includes(order) ? 1 : 0);
      if (nc) pickSpells(K('cantrips'), 'Cantrips', nc, listOf(c, 0, 0), cls.name, castAb, { help: 'Cantrips are free to cast, as often as you like.' });
      if (c === 'paladin' && styles.includes('Blessed Warrior')) pickSpells(K('styleCantrips'), 'Blessed Warrior cantrips', 2, listOf('cleric', 0, 0), 'Blessed Warrior', 'CHA');
      if (c === 'ranger' && styles.includes('Druidic Warrior')) pickSpells(K('styleCantrips'), 'Druidic Warrior cantrips', 2, listOf('druid', 0, 0), 'Druidic Warrior', 'WIS');
      if (c === 'wizard') {
        const opts = spellOpts(listOf('wizard', 1, top)), book = ch.picks[K('book')] || [];
        // Two spells join the book per level, so only the newest pages can hold the highest spells.
        const room = nine([]).map((_, i) => Math.max(0, (L - 2 * i) * 2));      // room[1] is for 2nd level and higher, and so on
        for (let lv = 2; lv <= top; lv++) { const high = book.filter(n => R.spell.get(n)?.l >= lv); if (high.length >= room[lv - 1]) opts.forEach(o => { if (o.level >= lv && !high.slice(0, room[lv - 1]).includes(o.id)) o.off ||= `Your book has room for ${room[lv - 1]} of ${ORD[lv]} level or higher`; }); }
        const inBook = add(K('book'), 'spells', 'Spellbook', 6 + (L - 1) * 2, opts, { kind: 'spell', help: 'The spells written in your book. You prepare some of these each day.' });
        const school = sub?.slug === 'evoker' ? 'Evocation' : sub?.savant;
        const free = school ? add(K('evocation'), 'spells', `${school} Savant: free spells for your book`, top, spellOpts(listOf('wizard', 1, top).filter(s => s.s === school)).map(o => ({ ...o, off: o.off || (inBook.includes(o.id) ? 'Already in your book' : '') })), { kind: 'spell' }) : [];
        st.book = [...inBook, ...free];
        const fromBook = (l, quick) => R.spells.filter(s => st.book.includes(s.n) && s.l === l && (!quick || /^action/i.test(s.t)));
        if (L >= 18) for (const l of [1, 2]) pickSpells(K(`atWill${l}`), `Spell Mastery: ${ORD[l]} level spell`, 1, fromBook(l, true), 'Spell Mastery', castAb, { always: true, free: 'any time', help: 'From your spellbook, with a casting time of an action. Cast it as often as you like.' });
        if (L >= 20) pickSpells(K('signature'), 'Signature Spells', 2, fromBook(3), 'Signature Spells', castAb, { always: true, free: 'once per Short or Long Rest', help: '3rd level spells from your spellbook.' });
        pickSpells(K('prepared'), 'Prepared spells', row.prepared, R.spells.filter(s => st.book.includes(s.n)), cls.name, castAb, { help: 'Picked from your spellbook. You can change these after every Long Rest.' });
      } else if (row.prepared) {
        pickSpells(K('prepared'), 'Prepared spells', Math.max(1, whole(row.prepared, t)), withExtra(c === 'bard' && L >= 10 ? R.spells.filter(s => s.l >= 1 && s.l <= top && ['bard', 'cleric', 'druid', 'wizard'].some(x => s.c.includes(x))) : listOf(c, 1, top)), cls.name, castAb,
          { help: c === 'bard' && L >= 10 ? 'You can swap one each time you gain a level. Magical Secrets lets spells you learn from level 10 on come from the Cleric, Druid and Wizard lists too.' : ['cleric', 'druid'].includes(c) ? 'You can change these after every Long Rest.' : ['paladin', 'ranger'].includes(c) ? 'You can change one after every Long Rest.' : 'You can swap one each time you gain a level.' });
      }
      if (sub?.slug === 'college-of-lore' && L >= 6) pickSpells(K('discoveries'), 'Magical Discoveries', 2, R.spells.filter(s => s.l <= top && ['cleric', 'druid', 'wizard'].some(x => s.c.includes(x))), 'Magical Discoveries', 'CHA', { always: true, help: 'Any two from the Cleric, Druid or Wizard lists. They’re always prepared.' });
      if (c === 'warlock') for (const [l, from] of [[6, 11], [7, 13], [8, 15], [9, 17]]) if (L >= from) pickSpells(K(`arcanum${l}`), `Mystic Arcanum: ${ORD[l]} level spell`, 1, [...listOf(c, l, l), ...(sub?.spells?.extra || []).filter(x => x[0] === l).map(x => R.spell.get(x[1])).filter(x => x && !x.c.includes(c))], 'Mystic Arcanum', 'CHA', { always: true, free: 'once per Long Rest' });
      if (sub?.third) {
        if (sub.slug.endsWith('eldritch-trickster')) addSpell('Mage Hand', sub.name, castAb);
        pickSpells(K('thirdCantrips'), `${sub.name} cantrips`, sub.third.cantrips + (L >= 10 ? 1 : 0), listOf(sub.third.list, 0, 0), sub.name, castAb);
        pickSpells(K('thirdSpells'), `${sub.name} spells`, (sub.third.known || THIRD.known)[L - 1], listOf(sub.third.list, 1, top), sub.name, castAb);
      }
      if (c === 'warlock' && invocations.includes('Pact of the Tome')) {
        pickSpells(K('tomeCantrips'), 'Pact of the Tome cantrips', 3, listOf('*', 0, 0), 'Pact of the Tome', 'CHA', { help: 'From any class.' });
        pickSpells(K('tomeRituals'), 'Pact of the Tome rituals', 2, listOf('*', 1, 1).filter(s => s.rit), 'Pact of the Tome', 'CHA', { always: true, help: 'From any class.' });
      }
    }
    for (const b of st.on) {
      const ab = b.ab === 'KEY' ? keyOf(b.t) : b.ab || (['INT', 'WIS', 'CHA'].includes(b.plus) ? b.plus : b.t?.castAb || castAb || 'WIS');
      (b.cantrips || []).forEach(n => addSpell(n, b.why, ab, { l: 0 }));
      (b.spells || []).forEach(([n, free]) => addSpell(n, b.why, ab, { always: true, ...(free ? { free: fill(free, b.t) } : {}) }));
      for (const q of b.spellPick || []) {
        const any = !q.lists.length, from = R.spells.filter(v => (any || q.lists.some(c => v.c.includes(c))) && v.l >= q.lo && v.l <= q.hi && (!q.schools.length || q.schools.includes(v.s)) && (!q.ritual || v.rit) && (!q.only.length || q.only.includes(v.n)));
        pickSpells(`${b.k}.${q.key}`, `${b.why}: ${q.label}`, whole(q.n, b.t), from, b.why, ab, { ...(q.always ? { always: true } : {}), ...(q.free ? { free: fill(q.free, b.t) } : {}) });
      }
    }
    st.after.forEach(f => f());
    const blasts = ['Agonizing Blast', 'Repelling Blast', 'Eldritch Spear'].filter(n => invocations.includes(n));
    const blast = {};
    for (const n of blasts) {
      const o = st.spells.filter(s => s.l === 0 && s.why === 'Warlock' && damaging(R.spell.get(s.n)) && (n !== 'Repelling Blast' || R.spell.get(s.n).atk)).map(s => ({ id: s.n, name: s.n }));
      if (o.length) blast[n] = add(`blast.${n}`, 'spells', `${n}: which cantrip`, 1, o)[0]; else need('spells', `${n} needs a damaging Warlock cantrip`);
    }

    // ---- gear
    const inv = new Map(), put = (n, q) => inv.set(n, (inv.get(n) || 0) + q), texts = [];
    let gp = 0;      // in whole copper until the end
    const kit = cls?.gear[ch.gear.cls] || cls?.gear[0];
    if (kit) { gp += cp(kit.gp); kit.items.forEach(([n, q]) => put(named(n, ch), q)); }
    if (bg) {
      if (ch.gear.bg === 'G') gp += 5000;
      else { gp += cp(bg.gear?.gp); (bg.gear?.items || []).forEach(([n, q]) => put(named(n, ch), q)); if (bg.gear?.text) texts.push(bg.gear.text); }
    }
    for (const [n, q] of ch.gear.bought) { put(n, q); gp -= cp(R.item.get(n)?.gp) * q; }
    for (const [n, q] of ch.gear.found) put(n, q); for (const [n, q] of ch.gear.out || []) if (inv.has(n)) { const left = inv.get(n) - q; if (left > 0) inv.set(n, left); else inv.delete(n); }
    gp += cp(ch.coins) - (ch.got || []).reduce((t, g) => t + cp(g[1]), 0);
    gp /= 100;      // back to gold pieces, for the rest of the sheet
    if (gp < 0) need('gear', `You’ve spent ${coins(-gp)} more than you have`);
    const items = [...inv].map(([n, q]) => ({ n, q, ...(R.item.get(n) || {}) }));
    // from the inventory: weapons count unless they're put away, armour once it's worn
    const bag = ch.bag || [], held = things.filter(({ x, base: p }) => p && (x.use ?? !!p.w)).map(({ x, base: p, fx, on }) => ({ n: x.n, q: x.q, base: p.base, plus: Math.max(p.plus, on ? (p.a ? fx.ac : fx.wpn) : 0), w: p.w, a: p.a })), used = [...items, ...held], bows = gain('bows'); if (bows) for (const i of used) if (['Longbow', 'Shortbow'].includes(i.base || i.n)) i.more = bows;

    // ---- numbers
    const adj = ch.adj || {}, hd = cls?.hd || 8;
    let hp = Math.max(1, hd + m.CON);
    for (const t of tracks) for (let n = t.pre ? 1 : 2; n <= t.L; n++) {      // rolls: { 2: 5 } in the first class, { 'wizard:1': 3 } in another
      const hd = t.cls?.hd || 8, avg = hd / 2 + 1, r = ch.hp.mode === 'rolled' ? Number(ch.hp.rolls?.[t.pre + n]) : avg;
      if (ch.hp.mode === 'rolled' && !(r >= 1 && r <= hd)) need('abilities', `Roll your Hit Points for ${many ? `${t.cls.name} ` : ''}level ${n}`);
      hp += Math.max(1, (r >= 1 && r <= hd ? r : avg) + m.CON);
    }
    if (sp?.slug === 'dwarf') hp += L;
    hp += subLv('draconic-sorcery');
    if (st.feats.some(f => f.name === 'Tough')) hp += L * 2;      // not in the SRD; only from a private pack
    const total = k => st.on.reduce((t, b) => t + (b[k] !== undefined ? whole(b[k], b.t) : 0), 0);
    hp = Math.max(1, hp + total('hp') + gain('hp') + gain('hpLv') * L + (adj.hp || 0));

    const ac = armourClass({ items: used, trained: st.armor, m, is: lv, subLv, styles, worn: ch.gear.worn, noShield: ch.gear.noShield, more: [...st.on.filter(b => b.acBase).map(b => b.acBase), ...magic.filter(o => o.fx.acBase).map(o => ({ n: o.x.n, base: o.fx.acBase, add: ['DEX'], shield: true }))] });
    if (ac.armour?.a.str && scores.STR < ac.armour.a.str) ac.slow = true;
    const acOf = magic.filter(o => o.fx.ac && !o.base?.a && !(o.fx.bare && (ac.armour || ac.shield))); ac.value += total('ac') + acOf.reduce((t, o) => t + o.fx.ac, 0) + (adj.ac || 0); for (const o of acOf) ac.how += ` + ${o.fx.ac} ${o.x.n}`;
    if (has('Mage Armor') || invocations.includes('Armor of Shadows')) ac.notes.push(`${13 + m.DEX + (ac.shield ? 2 : 0)} with Mage Armor`);
    let speed = (lin?.speed || sp?.speed || 30) + total('speed') + gain('speed') + (adj.speed || 0);
    if (ac.slow) speed -= 10;
    if (lv('monk') >= 2 && !ac.armour && !ac.shield) speed += rowOf('monk').unarmored_movement_bonus || 10;
    if (ac.armour?.a.kind !== 'heavy') speed += (lv('barbarian') >= 5 ? 10 : 0) + (lv('ranger') >= 6 ? 10 : 0);
    speed = Math.max(speed, ...magic.map(o => o.fx.least));

    const alert = st.feats.some(f => f.slug === 'alert'), jack = lv('bard') >= 2, orders = tracks.map(t => t.order);
    const skills = R.skillNames.map(n => {
      const ab = R.data.skills[n], prof = st.skills.has(n), exp = st.expert.has(n);
      let v = m[ab] + (exp ? pb * 2 : prof ? pb : jack ? Math.floor(pb / 2) : 0);
      if ((orders.includes('Thaumaturge') && ['Arcana', 'Religion'].includes(n)) || (orders.includes('Magician') && ['Arcana', 'Nature'].includes(n))) v += Math.max(1, m.WIS);
      v += gain('checks');
      return { n, ab, v, prof, exp, why: st.skills.get(n), dis: n === 'Stealth' && ac.armour?.a.noisy };
    });
    const aura = lv('paladin') >= 6 ? Math.max(1, m.CHA) : 0;
    const saves = ABIL.map(a => ({ a, v: m[a] + (st.saves.has(a) ? pb : 0) + aura + st.on.reduce((t, b) => t + (b.saveAdd?.of.includes(a) ? whole(b.saveAdd.v, b.t) : 0), 0), prof: st.saves.has(a) })); for (const x of saves) x.v += gain('saves') + magic.reduce((t, o) => t + (o.fx.saveOf[x.a] || 0), 0);
    const usual = Math.max(lv('fighter') >= 20 ? 4 : lv('fighter') >= 11 ? 3 : 1, MARTIAL_5.some(c => lv(c) >= 5) ? 2 : 1, ...st.on.map(b => b.extraAttack || 1));
    const pactAttacks = invocations.includes('Devouring Blade') ? 3 : invocations.includes('Thirsting Blade') ? 2 : 1, extraAttack = Math.max(usual, pactAttacks);
    const attacks = weaponAttacks({ items: used, guns: lv('gunslinger') >= 11, st, m, pb, monkRow: lv('monk') ? rowOf('monk') : null, styles, mastered, invocations, data: R.data, monkFree: !ac.armour && !ac.shield, swaps: st.on.filter(b => b.weaponAb).map(b => ({ ...b.weaponAb, ab: b.weaponAb.ab === 'KEY' ? keyOf(b.t) : b.weaponAb.ab })) });
    for (const [a, t] of st.on.flatMap(b => (b.attacks || []).map(x => [x, b.t]))) {
      const ab = a.ab.map(x => (x === 'KEY' ? keyOf(t) : x)).sort((x, y) => m[y] - m[x])[0];
      attacks.unshift({ n: a.n, hit: signed(m[ab] + pb), dmg: `${fill(a.dmg, t)}${!a.plain && m[ab] ? signed(m[ab]) : ''} ${a.type}`, note: fill(a.note, t) });
    }
    const plus = n => (n ? signed(n) : '');
    const spellNums = ab => ({ atk: m[ab] + pb + gain('spellAtk'), dc: 8 + m[ab] + pb + gain('spellDc') });
    for (const s of st.spells) {
      const d = s.l === 0 && R.spell.get(s.n); if (!d || !damaging(d)) continue;
      const tier = L >= 17 ? 3 : L >= 11 ? 2 : L >= 5 ? 1 : 0, grows = /levels? 5 \((\d+)d(\d+)\)/.exec(`${d.up || ''} ${d.desc}`), dice = /((\d+)d\d+) (\w+) damage/.exec(d.desc);
      if (!dice) continue;
      const beams = s.n === 'Eldritch Blast' ? tier + 1 : 1, { atk, dc } = spellNums(s.ab);
      const save = /(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) sav/.exec(d.desc);
      attacks.push({ n: s.n, hit: d.atk ? signed(atk) : `DC ${dc}${save ? ' ' + save[1].slice(0, 3).toUpperCase() : ''}`, dmg: `${tier && grows ? `${+dice[2] + tier * (grows[1] - dice[2])}d${grows[2]}` : dice[1]}${plus(blast['Agonizing Blast'] === s.n ? m.CHA : tracks.some(t => t.strike === 'Potent Spellcasting' && s.why === t.cls.name) ? m.WIS : 0)} ${dice[3].toLowerCase()}`, note: [`Cantrip, ${d.r}`, beams > 1 ? `${['', '', 'two', 'three', 'four'][beams]} beams, roll each` : '', blast['Repelling Blast'] === s.n ? 'can push 10 feet' : ''].filter(Boolean).join(' · ') });
    }

    const res = [], r = (n, v, note) => res.push({ n, v, note });
    for (const t of tracks) if (t.cls) {
      const { cls, sub, L, row, strike } = t, c = cls.slug;
      if (c === 'barbarian') { r('Rage', row.rage_count, `+${row.rage_damage_bonus} damage while raging; regain one on a Short Rest`); if (sub?.slug === 'path-of-the-berserker') r('Frenzy', `${row.rage_damage_bonus}d6`, 'with Reckless Attack while raging'); }
      if (c === 'bard') r('Bardic Inspiration', Math.max(1, m.CHA), `d${row.bardic_inspiration_die}; back on a ${L >= 5 ? 'Short or Long' : 'Long'} Rest`);
      if (row.channel_divinity_charges) r(lv('cleric') >= 2 && lv('paladin') >= 3 ? `Channel Divinity (${cls.name})` : 'Channel Divinity', row.channel_divinity_charges, 'regain one on a Short Rest, all on a Long Rest');
      if (c === 'druid' && L >= 2) r('Wild Shape', row.wild_shape_uses, 'regain one on a Short Rest');
      if (c === 'fighter') { r('Second Wind', row.second_wind_uses, `heal 1d10 + ${L}; regain one on a Short Rest`); if (L >= 2) r('Action Surge', L >= 17 ? 2 : 1, 'per Short or Long Rest'); if (L >= 9) r('Indomitable', L >= 17 ? 3 : L >= 13 ? 2 : 1, `per Long Rest: reroll a failed save with +${L}`); }
      if (c === 'cleric' && L >= 10) r('Divine Intervention', 1, 'per Long Rest');
      if (['Divine Strike', 'Primal Strike'].includes(strike)) r(strike, `${L >= (c === 'cleric' ? 14 : 15) ? 2 : 1}d8`, 'once a turn on a weapon hit');
      if (c === 'paladin' && L >= 11) r('Radiant Strikes', '1d8', 'radiant, on every melee hit');
      if (c === 'ranger' && L >= 10) r('Tireless', Math.max(1, m.WIS), `1d8${plus(m.WIS)} Temporary Hit Points, per Long Rest`);
      if (c === 'ranger' && L >= 14) r('Nature’s Veil', Math.max(1, m.WIS), 'per Long Rest');
      if (c === 'rogue' && L >= 20) r('Stroke of Luck', 1, 'per Short or Long Rest');
      if (c === 'monk' && L >= 2) r('Focus Points', row.focus_points, 'back on a Short or Long Rest');
      if (c === 'paladin') r('Lay On Hands', L * 5, 'Hit Points per Long Rest');
      if (c === 'rogue') r('Sneak Attack', `${row.sneak_attack.dice_count}d6`, 'once per turn');
      if (c === 'sorcerer') { r('Innate Sorcery', 2, 'per Long Rest'); if (L >= 2) r('Sorcery Points', row.sorcery_points, 'per Long Rest'); }
      if (c === 'warlock' && L >= 2) r('Magical Cunning', 1, 'per Long Rest');
      if (c === 'wizard') r('Arcane Recovery', 1, `per Long Rest, ${Math.ceil(L / 2)} level${L > 2 ? 's' : ''} of slots`);
      const own = { 'warrior-of-the-open-hand': [[6, 'Wholeness of Body', Math.max(1, m.WIS)]], 'fiend-patron': [[6, 'Dark One’s Own Luck', Math.max(1, m.CHA)], [14, 'Hurl Through Hell', 1]],
      'circle-of-the-land': [[6, 'Natural Recovery', 1]], 'path-of-the-berserker': [[14, 'Intimidating Presence', 1]], 'oath-of-devotion': [[20, 'Holy Nimbus', 1]] }[sub?.slug] || [];
      for (const [l, n, v] of own) if (L >= l) r(n, v, 'per Long Rest');
    }
    for (const b of st.on) for (const [n, v, note] of b.res || []) {
      const x = calc(v, b.t), had = typeof x === 'number' && res.find(o => o.n === n && typeof o.v === 'number');
      if (had && b.why === had.of) had.v = x; else if (had) had.v += x; else { r(n, typeof x === 'number' ? Math.max(1, x) : x, fill(note, b.t)); if (R.feats.some(f => f.stages && f.name === b.why)) res[res.length - 1].of = b.why; }     // the same name twice adds up
    }
    if (sp?.slug === 'dragonborn') r('Breath Weapon', pb, `${L >= 17 ? 4 : L >= 11 ? 3 : L >= 5 ? 2 : 1}d10 ${(lin?.resist || '').toLowerCase()}, DC ${8 + m.CON + pb}; per Long Rest`);
    if (sp?.slug === 'goliath' && lin) r(lin.n, pb, 'per Long Rest');
    if (sp?.slug === 'orc') r('Adrenaline Rush', pb, 'per Short or Long Rest');
    if (sp?.slug === 'dwarf') r('Stonecunning', pb, 'per Long Rest');

    if (many) for (const { cls: c } of tracks) if (!multiNeeds(c).every(g => g.some(a => own[a] >= 13))) need('class', `${c.name} with another class needs ${needsText(c)}`);
    if (!ch.name.trim()) need('details', 'Give your character a name');
    const steps = STEPS.filter(([id]) => id !== 'spells' || choices.some(c => c.step === 'spells') || st.spells.length);
    return {
      choices, problems, steps, cls, sub, tracks: tracks.map(t => ({ cls: t.cls, sub: t.sub, level: t.L, hd: t.cls?.hd || 8, pre: t.pre })), classLine: classLine(R, ch), bg, sp, lin, size, level: L, pb, scores, own, mods: m, hp, hd, ac, speed, darkvision: darkOf(lin?.darkvision || sp?.darkvision || 0, [...st.on, ...magic.map(o => o.fx)]),
      effects: magic.map(o => ({ id: o.x.id, n: o.x.n, says: o.says })), immune: [...new Set(magic.flatMap(o => o.fx.immune))], moves: magic.flatMap(o => o.fx.moves).map(([n, v]) => [n, v || speed]), adv: [...new Set(magic.flatMap(o => o.fx.adv))], charges: things.filter(o => o.charges && !o.x.un && (!o.attune || o.x.on)).map(o => o.charges),
      init: m.DEX + (alert ? pb : 0) + total('init') + gain('init') + gain('checks') + (adj.init || 0), passive: 10 + skills.find(s => s.n === 'Perception').v, skills, saves, attacks, extraAttack, attackWith: pactAttacks > usual ? 'with your pact weapon' : 'with the Attack action', resources: res,
      slots, pact: (!mix.length && pacts.length > 0) || (ch.cls === 'warlock' && !many), pactSlots, castings: tracks.filter(t => t.castAb).map(t => ({ n: t.cls.name, ab: t.castAb, ...spellNums(t.castAb) })), castAb, keyAb, casting: castAb ? { ab: castAb, ...spellNums(castAb) } : null, spellNums,
      spells: st.spells.sort((a, b) => (a.l ?? 9) - (b.l ?? 9) || a.n.localeCompare(b.n)), book: st.book || null,
      features: st.features.map(({ t, ...f }) => ({ ...f, d: fill(f.d, t) })), feats: [...st.feats.map(({ base, stage, ...f }) => ({ ...f, d: fill(f.d) })), ...styles.map(n => ({ name: n, d: fill(R.feats.find(f => f.name === n)?.d), why: 'Fighting Style' }))],
      featCan, tools: [...st.tools.keys()], langs: [...st.langs.keys()], resist: [...new Set(st.resist)], weapons: [...st.weapons], armor: [...st.armor],
      items, bag, itemTexts: texts, gp, mastered, order: orders.find(Boolean) || '', later: tracks.flatMap(t => [...(t.cls?.later || []), ...(t.sub?.later || [])]).sort((a, b) => a[0] - b[0]),
    };
  }

  /** Suggested scores for the class, and the background boost that suits it. */
  suggestScores(ch) {
    const cls = this.cls.get(ch.cls), bg = this.bg.get(ch.background); if (!cls) return;
    ch.scores = { ...ch.scores, method: 'array', base: Object.fromEntries(ABIL.map((a, i) => [a, cls.array[i]])) };
    if (!bg) return;
    const rank = (bg.abil || ABIL).slice().sort((a, b) => ch.scores.base[b] - ch.scores.base[a]);
    Object.assign(ch.picks, { bgMode: ['21'], bg2: [rank[0]], bg1: [rank[1]] });
  }

  /** Fill every open choice with a sensible pick. Never changes what the player already picked. want: what to take first, { choice: [ids], spells: [names] }. */
  autofill(ch, onlyStep = null, want = null) {
    if (!onlyStep || onlyStep === 'abilities') if (!scoresOk(ch.scores) || !ABIL.every(a => ch.scores.base[a])) this.suggestScores(ch);
    if (!onlyStep || onlyStep === 'class') for (const t of this.tracks(ch)) if (t.cls && t.L >= 3 && !t.sub) { const to = t.pre ? ch.multi.find(x => x.cls === t.cls.slug) : ch; if (!to.subclass) to.subclass = this.subclassesFor(t.cls.slug)[0]?.slug || ''; }
    if (this.sp.get(ch.species)?.lineage && !ch.lineage && (!onlyStep || onlyStep === 'species')) ch.lineage = this.sp.get(ch.species).lineage.options[0].n;
    for (let i = 0; i < 400; i++) {
      const s = this.resolve(ch), c = s.choices.find(x => x.picked.length < x.n && !x.optional && (!onlyStep || x.step === onlyStep));
      if (!c) return s;
      const main = [...(s.cls?.primary || []), 'CON'], high = s.slots.reduce((t, n, i) => (n ? i + 1 : t), 0), had = {};
      for (const n of c.picked) { const l = this.spell.get(n)?.l; if (l) had[l] = (had[l] || 0) + 1; }
      const score = o => (o.own ? 4 : 0) + (o.good ? 3 : 0) + (ABIL.includes(o.id) ? (main.includes(o.id) ? 6 - main.indexOf(o.id) + (s.scores[o.id] % 2) : 0) : 0) + (o.id === s.castAb && !main.includes(o.id) ? 5 : 0) + (/asiMode/.test(c.key) && o.id === '11' && (want?.abilities || s.cls?.primary || []).some(a => s.scores[a] === 19) ? 9 : 0)
        + (!['prepared', 'book', 'thirdSpells'].includes(c.key.split(':').pop()) ? 0 : high <= 3 ? o.level * .5 : o.level * .1 - 2 * (had[o.level] || 0));      // a spread of levels
      const first = o => { const i = (want?.[c.key] || (c.kind === 'spell' ? want?.spells : ABIL.includes(o.id) && want?.abilities) || []).indexOf(o.id); return i < 0 ? 0 : 1000 - i + (o.level || 0) * 60; };      // the highest spells first
      const best = c.options.filter(o => !o.off && !c.picked.includes(o.id)).sort((a, b) => first(b) - first(a) || score(b) - score(a));
      ch.picks[c.key] = [...c.picked, best[0].id];     // one at a time: a pick can close off others
    }
    return this.resolve(ch);
  }
}

// Sums in added content: "pb+INT", "L*5", "^CHA" (at least 1), "+INT" (with its sign), or "1:d4|5:d6|11:d8" for a value that changes at those levels.
const SUM = /\{([^{}]{1,120})\}/g;
const NAMES = { pb: 'Proficiency Bonus', L: 'level', HL: 'half your level', KEY: 'ability modifier', CAST: 'spellcasting modifier' };
const nameOf = w => NAMES[w] || (/^[a-z]{4,}$/.test(w) ? `${cap(w)} level` : w);      // a class's slug stands for the level in it
// The first packs had one value per level instead ("d4|d4|d4|d4|d6"); the last one then holds for every level after it.
const stages = t => { const p = t.split('|').map(x => x.trim()); return p.every(x => /^\d+:/.test(x)) ? p.map(x => [parseInt(x, 10), x.slice(x.indexOf(':') + 1).trim()]) : p.map((x, i) => [i + 1, x]).filter(([, x], i, a) => !i || x !== a[i - 1][1]); };
export const plainSums = t => String(t || '').replace(SUM, (_, e) => (e.includes('|') ? stages(e).filter(([, x], i) => i || (x && x !== '0')).map(([l, x], i) => (i ? `${x} at level ${l}` : x)).join(', ') : e.replace(/^[\^+]/, '').replace(/[+*]/g, c => (c === '+' ? ' + ' : ' × ')).replace(/[A-Za-z]+/g, nameOf)));
export function sum(e, { L, pb, m, lv }) {
  if (typeof e === 'number') return e;
  let t = String(e || '').trim();
  if (t.includes('|')) t = stages(t).filter(([l]) => l <= L).pop()?.[1] ?? '0';
  const least = t[0] === '^', sign = t[0] === '+', body = t.replace(/^[\^+]/, '');
  const one = w => (/^\d+$/.test(w) ? Number(w) : w === 'pb' ? pb : w === 'L' ? L : w === 'HL' ? Math.floor(L / 2) : ABIL.includes(w) || w === 'KEY' || w === 'CAST' ? m(w) : lv && /^[a-z]{4,}$/.test(w) ? lv(w) : NaN);
  const v = body.split('+').reduce((a, part) => a + part.split('*').reduce((b, w) => b * one(w.trim()), 1), 0);
  return Number.isNaN(v) ? t : least ? Math.max(1, v) : sign ? signed(v) : v;
}

/** "Paladin", or "Paladin 5 / Wizard 2". */
export function classLine(R, ch) { const t = R.tracks(ch).filter(x => x.cls); return t.length > 1 ? t.map(x => `${x.cls.name} ${x.L}`).join(' / ') : t[0]?.cls.name || ''; }

export const cap = s => s[0].toUpperCase() + s.slice(1);
const damaging = s => !!s && /\d+d\d+ \w+ damage/.test(s.desc);

export function scoresOk({ method, base }) {
  const v = ABIL.map(a => base[a]);
  if (v.some(x => !x)) return false;
  if (method === 'buy') return v.every(x => x in COST) && pointsSpent(base) <= 27;
  if (method === 'array') return v.slice().sort((a, b) => b - a).join() === STANDARD.join();
  return true;
}
export function pointsSpent(base) { return ABIL.reduce((t, a) => t + (COST[base[a] || 8] ?? 0), 0); }

/** Some features set a distance, others (darkMore) add it to the Darkvision a species has. */
function darkOf(own, on) { const more = on.filter(b => b.dark && b.darkMore).reduce((t, b) => t + b.dark, 0); return Math.max(own + more, ...on.filter(b => !b.darkMore).map(b => b.dark || 0)); }
function canUse(weapons, w, name) {
  if (weapons.has(w.cat) || weapons.has(name)) return true;
  if (w.cat !== 'martial') return false;
  const light = w.props.includes('Light'), finesse = w.props.includes('Finesse');
  return (weapons.has('martial-light') && light && !w.ranged) || (weapons.has('martial-finesse-light') && (light || finesse));
}

// "Musical instrument" and friends in a starting kit stand for what the player picked.
function named(n, ch) {
  if (n === 'Musical instrument' || n === 'Your chosen tool or instrument') return ch.picks.clsTools?.[0] || n;
  if (n === 'Gaming set') return ch.picks.bgTool?.[0] || n;
  return n;
}
function ownedNames(R, ch, cls, bg) {
  return [...(cls?.gear[ch.gear.cls]?.items || []), ...(ch.gear.bg === 'G' ? [] : bg?.gear?.items || []), ...ch.gear.bought, ...ch.gear.found].map(i => i[0]);
}

function armourClass({ items, trained, m, is, subLv, styles, worn, noShield, more = [] }) {
  const shieldItem = items.filter(i => i.a?.kind === 'shield' && trained.has('shield')).sort((a, b) => (b.plus || 0) - (a.plus || 0))[0], sh = 2 + (shieldItem?.plus || 0);
  const opts = [{ name: 'No armour', v: 10 + m.DEX, shield: true, how: `10 + ${m.DEX} Dex` }];
  if (is('barbarian')) opts.push({ name: 'Unarmored Defense', v: 10 + m.DEX + m.CON, shield: true, how: `10 + ${m.DEX} Dex + ${m.CON} Con` });
  if (is('monk')) opts.push({ name: 'Unarmored Defense', v: 10 + m.DEX + m.WIS, shield: false, how: `10 + ${m.DEX} Dex + ${m.WIS} Wis` });
  if (subLv('draconic-sorcery')) opts.push({ name: 'Draconic Resilience', v: 10 + m.DEX + m.CHA, shield: true, how: `10 + ${m.DEX} Dex + ${m.CHA} Cha` });
  for (const o of more) opts.push({ name: o.n, v: o.add.reduce((t, a) => t + m[a], o.base), shield: o.shield, how: `${o.base}${o.add.map(a => ` + ${m[a]} ${cap(a.toLowerCase())}`).join('')}` });
  for (const i of items) if (i.a && i.a.kind !== 'shield' && trained.has(i.a.kind)) {
    const dex = i.a.dex ? Math.min(m.DEX, i.a.dex) : 0, d = styles.includes('Defense') ? 1 : 0;
    opts.push({ name: i.n, item: i, v: i.a.base + (i.plus || 0) + dex + d, shield: true, how: `${i.a.base + (i.plus || 0)}${i.a.dex ? ` + ${dex} Dex` : ''}${d ? ' + 1 Defense' : ''}` });
  }
  for (const o of opts) { o.useShield = !!(shieldItem && o.shield && !noShield); o.total = o.v + (o.useShield ? sh : 0); }
  const best = (worn && opts.find(o => o.name === worn)) || opts.slice().sort((a, b) => b.total - a.total)[0];
  const untrained = items.filter(i => i.a && !trained.has(i.a.kind)).map(i => i.n);
  return { value: best.total, name: best.name, armour: best.item || null, shield: best.useShield, how: best.how + (best.useShield ? ` + ${sh} Shield` : ''), options: opts.map(o => o.name), hasShield: !!shieldItem, untrained, notes: [] };
}

/** The weapon or armour something in the inventory is, with its bonus: { n, w, a, plus }. Null for anything else. */
export function bagPiece(R, x) {
  if (!x.base && !x.un) { const like = readFx({ n: x.n, k: x.k, d: R.texts?.get(itemKey(x.n))?.d || '' }).base; if (like) x = { ...x, base: like }; }      // a staff that can be fought with
  const t = `${x.k || ''} ${x.n}`.toLowerCase().replace(/\bcrossbow, (hand|heavy|light)\b/, '$1 crossbow'), it = (x.base && R.item.get(x.base)) || R.item.get(x.n), g = it?.w || it?.a ? it : /potion|scroll|^ring|wand|ammunition|wondrous|poison|book/.test((x.k || '').toLowerCase()) ? null : R.gear.filter(i => (i.w || i.a) && new RegExp(`\\b${i.n.toLowerCase().replace(/ armor$/, '')}\\b`).test(t)).sort((a, b) => b.n.length - a.n.length)[0];
  if (!x.un && (x.m?.w || x.m?.a)) return { base: g && !g.w === !x.m.w ? g.n : x.n, w: x.m.w, a: x.m.a, plus: x.at && !x.on ? 0 : x.m.plus || 0 };      // somebody made it, with numbers of its own (items/made.js). What it's like still says who is trained with it
  return g ? { base: g.n, w: g.w, a: g.a, plus: x.at && !x.on || MANY.test(x.n) ? 0 : Number((/\+([1-3])\b/.exec(x.n) || [])[1]) || 0 } : null;
}

/** What a class needs to be mixed with another: 13 in one ability of each group. */
export const multiNeeds = c => c.multi?.needs || (c.either ? [c.primary] : c.primary.map(a => [a]));
export const needsText = c => { const g = multiNeeds(c); return g.length === 3 && g.every(x => x.length === 2) ? `13 in two of ${[...new Set(g.flat())].map(a => ABIL_NAME[a]).join(', ')}` : `${g.map(x => x.map(a => ABIL_NAME[a]).join(' or ')).join(' and ')} 13`; };

function weaponAttacks({ items, st, m, pb, monkRow, styles, mastered, invocations, data, monkFree, swaps = [], guns = false }) {
  const out = [], die = d => Number(String(d).split('d')[1] || 1) * Number(String(d).split('d')[0] || 1);
  const bonus = n => (n ? signed(n) : '');
  for (const i of items) {
    const w = i.w; if (!w) continue;
    const name = i.base || i.n, plus = i.plus || 0, more = i.more || 0, prof = canUse(st.weapons, w, name), pact = !w.ranged && invocations.includes('Pact of the Blade');
    const monk = monkRow && monkFree && (st.weapons.has(name) || (!w.ranged && (w.cat === 'simple' || w.props.includes('Light'))));      // a weapon picked by name counts as a Monk weapon
    let ab = w.ranged && !w.props.includes('Finesse') ? 'DEX' : 'STR';
    if ((w.props.includes('Finesse') || monk) && m.DEX > m[ab]) ab = 'DEX';
    if (pact && m.CHA > m[ab]) ab = 'CHA';
    const swap = swaps.find(x => (!x.melee || !w.ranged) && m[x.ab] > m[ab]); if (swap) ab = swap.ab;
    const duel = styles.includes('Dueling') && !w.ranged && !w.props.includes('Two-Handed') ? 2 : 0;
    const md = `1d${monkRow?.martial_arts_die}`, dmg = monk && die(md) > die(w.dmg) ? md : w.dmg;
    const isRanged = w.ranged;
    const hit = m[ab] + (prof || pact ? pb : 0) + (styles.includes('Archery') && isRanged ? 2 : 0) + plus;
    const notes = swap?.note ? [swap.note] : [];
    if (w.vers) notes.push(`${monk && die(md) > die(w.vers) ? md : w.vers}${bonus(m[ab] + plus)} two-handed`);
    if (w.range) notes.push(`${w.ranged && !w.props.includes('Thrown') ? 'range' : 'thrown'} ${w.range}`);
    for (const p of ['Finesse', 'Light', 'Heavy', 'Reach', 'Two-Handed', 'Loading']) if (w.props.includes(p)) notes.push(p.toLowerCase());
    if (!prof && !pact) notes.push('not proficient');
    out.push({ n: i.n, q: i.q, hit: signed(hit), dmg: `${dmg}${bonus((w.props.includes('Firearm') && !guns ? 0 : m[ab]) + duel + plus + more)} ${w.type.toLowerCase()}`, note: notes.join(', '), mastery: mastered.includes(name) ? w.mastery : '', masteryText: mastered.includes(name) ? data.mastery[w.mastery] : '' });
  }
  if (monkRow) { const ab = m.DEX > m.STR ? 'DEX' : 'STR'; out.unshift({ n: 'Unarmed Strike', hit: signed(m[ab] + pb), dmg: `1d${monkRow.martial_arts_die}${bonus(m[ab])} bludgeoning`, note: 'one more as a Bonus Action' }); }
  else out.push({ n: 'Unarmed Strike', hit: signed(m.STR + pb), dmg: `${Math.max(0, 1 + m.STR)} bludgeoning`, note: 'or grapple or shove' });
  return out;
}

/** The look step as one plain description, in the style art/descriptions.json uses. No weapons: they garble at 32 pixels. */
export function miniText(ch, s) {
  const k = ch.look || {}, t = x => (x || '').trim().replace(/[.\s]+$/, '');
  const who = [t(k.body), s.size === 'Small' ? 'small' : '', [s.lin && s.sp?.slug === 'elf' ? s.lin.n : s.sp?.name, s.tracks.map(x => x.cls?.name).filter(Boolean).join(' and ')].filter(Boolean).join(' ').toLowerCase()].filter(Boolean).join(' ');
  const out = [`A ${who || 'person'}${t(k.pose) ? `, ${t(k.pose)}` : ', standing and facing forward'}.`.replace(/^A ([aeiou])/i, 'An $1')];
  const has = [t(k.hair), t(k.skin), t(k.head)].filter(Boolean);
  if (has.length) out.push(cap(`${has.join(', ')}.`));
  if (t(k.outfit)) out.push(cap(`wearing ${t(k.outfit)}.`));
  if (t(k.detail)) out.push(cap(`${t(k.detail)}.`));
  if (t(k.colours)) out.push(`Colours: ${t(k.colours)}.`);
  return out.join(' ');
}
