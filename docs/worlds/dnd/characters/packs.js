// Content packs: classes, subclasses, spells and so on that aren't part of the public site. No page code, so Node can test it.
// Anything from a file or another player passes through tidyPack() before the builder sees it.
import { Rules, blank, ABIL, FEAT_TYPES } from './rules.js';
import { tidyFx } from '../items/itemfx.js';
import { KIN_CATS } from './kins.js';

export const KINDS = ['classes', 'subclasses', 'backgrounds', 'species', 'feats', 'spells', 'gear', 'items', 'rules'];
/** Kinds of reference entry in a pack's `rules`, with what they're called. */
export const RULES = { condition: 'Condition', variant: 'Condition, changed', counter: 'Counter', companion: 'Companion', 'class-rule': 'Class rule', 'house-rule': 'House rule', skill: 'Skill use', rule: 'Rule' };
const RARITY = ['common', 'uncommon', 'rare', 'very rare', 'legendary', 'artifact', 'varies'];
const KITS = ['artisan', 'instrument', 'game', 'kit'];
const str = (v, n = 8000) => (typeof v === 'string' ? v.slice(0, n) : '');
const strs = (v, n = 40) => (Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, n).map(x => x.slice(0, 80)) : []);
const num = (v, lo, hi, d) => { const n = Math.round(Number(v)); return n >= lo && n <= hi ? n : d; };
export const slug = s => 'mine-' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const abils = v => strs(v).filter(a => ABIL.includes(a));
const ability = v => ([...ABIL, 'KEY'].includes(v) ? v : undefined);
const count = v => (typeof v === 'number' ? num(v, 0, 999, 0) : str(v, 120));      // a number or a sum like "pb+INT": see calc() in rules.js
const features = fs => (Array.isArray(fs) ? fs : []).filter(f => f && typeof f.n === 'string').slice(0, 40).map(f => ({ n: f.n.slice(0, 120), l: num(f.l, 1, 20, 3), d: str(f.d) }));

/** What a class, subclass or feat does to the numbers and choices. Each block starts at level l. */
export function tidyMech(list, DATA) {
  const skills = v => strs(v).filter(s => DATA.skills[s]), kinds = v => strs(v).filter(k => KITS.includes(k));
  const some = (o, k, v) => { if (Array.isArray(v) ? v.length : v !== undefined && v !== '' && v !== null) o[k] = v; };
  return (Array.isArray(list) ? list : []).filter(b => b && typeof b === 'object').slice(0, 40).map(b => {
    const o = { l: num(b.l, 1, 20, 1) };
    some(o, 'ability', abils(b.ability)); some(o, 'have', skills(b.have)); some(o, 'grow', skills(b.grow)); some(o, 'exp', skills(b.exp));
    if (b.skills) o.skills = { n: num(b.skills.n, 1, 6, 1), of: skills(b.skills.of), exp: !!b.skills.exp, up: !!b.skills.up };
    if (b.expPick) o.expPick = num(b.expPick, 1, 4, 1);
    some(o, 'tools', strs(b.tools)); if (b.toolPick) o.toolPick = { n: num(b.toolPick.n, 1, 4, 1), kinds: kinds(b.toolPick.kinds), of: strs(b.toolPick.of) };
    if (b.weaponPick && typeof b.weaponPick === 'object') o.weaponPick = { n: count(b.weaponPick.n ?? 1), label: str(b.weaponPick.label, 80), help: str(b.weaponPick.help, 400), melee: !!b.weaponPick.melee, not: strs(b.weaponPick.not), also: strs(b.weaponPick.also) };
    some(o, 'weapons', strs(b.weapons).filter(w => ['simple', 'martial'].includes(w) || DATA.gear.some(g => g.w && g.n === w))); some(o, 'armor', strs(b.armor).filter(a => ['light', 'medium', 'heavy', 'shield'].includes(a)));
    some(o, 'know', strs(b.know)); if (b.langs) o.langs = num(b.langs, 1, 6, 1);
    some(o, 'resist', strs(b.resist)); some(o, 'saves', abils(b.saves)); some(o, 'savePick', abils(b.savePick)); some(o, 'style', strs(b.style));
    for (const k of ['hp', 'speed', 'ac', 'init']) if (b[k] !== undefined) some(o, k, count(b[k]));
    if (b.dark) { o.dark = num(b.dark, 0, 300, 60); if (b.darkMore) o.darkMore = true; }
    if (b.extraAttack) o.extraAttack = num(Number(b.extraAttack), 2, 4, 2);      // attacks with the Attack action
    if (b.saveAdd) o.saveAdd = { of: abils(b.saveAdd.of).length ? abils(b.saveAdd.of) : ABIL, v: count(b.saveAdd.v) };
    if (b.savePlus) o.savePlus = true;     // proficiency in saves with the ability a feat raised
    some(o, 'ab', ability(b.ab)); some(o, 'cantrips', strs(b.cantrips));
    some(o, 'res', (Array.isArray(b.res) ? b.res : []).filter(Array.isArray).slice(0, 10).map(([n, v, note]) => [str(n, 80), count(v), str(note, 300)]));
    some(o, 'spells', (Array.isArray(b.spells) ? b.spells : []).filter(Array.isArray).slice(0, 12).map(([n, free]) => [str(n, 80), str(free, 80)]));
    if (b.acBase) o.acBase = { n: str(b.acBase.n, 80) || 'Unarmored', base: num(b.acBase.base, 8, 20, 10), add: abils(b.acBase.add), shield: !!b.acBase.shield };
    if (b.weaponAb) o.weaponAb = { ab: ability(b.weaponAb.ab) || 'INT', note: str(b.weaponAb.note, 80), melee: !!b.weaponAb.melee };
    some(o, 'attacks', (Array.isArray(b.attacks) ? b.attacks : []).filter(a => a && a.n).slice(0, 8).map(a => ({ n: str(a.n, 80), ab: strs(Array.isArray(a.ab) ? a.ab : [a.ab]).filter(ability), dmg: str(a.dmg, 120), type: str(a.type, 40), plain: !!a.plain, note: str(a.note, 200) })).filter(a => a.ab.length));
    some(o, 'pick', (Array.isArray(b.pick) ? b.pick : []).filter(p => p && Array.isArray(p.opts)).slice(0, 8).map(p => ({ key: str(p.key, 30), label: str(p.label, 80), n: count(p.n ?? 1), help: str(p.help, 400), quiet: !!p.quiet,
      opts: p.opts.filter(x => x && typeof x.n === 'string').slice(0, 60).map(x => ({ n: x.n.slice(0, 80), d: str(x.d, 1500), l: num(x.l, 1, 20, 1) })) })).filter(p => p.key && p.opts.length));
    some(o, 'spellPick', (Array.isArray(b.spellPick) ? b.spellPick : []).filter(p => p && p.key).slice(0, 6).map(p => ({ key: str(p.key, 30), label: str(p.label, 80), n: count(p.n ?? 1), lists: strs(p.lists), lo: num(p.lo, 0, 9, 0), hi: num(p.hi, 0, 9, 0), schools: strs(p.schools), only: strs(p.only), ritual: !!p.ritual, always: !!p.always, free: str(p.free, 80) })));
    return o;
  }).filter(o => Object.keys(o).length > 1);
}

// Ability boosts: one of these goes up by this much, to this at most.
const bumps = v => (Array.isArray(v) ? v : []).filter(b => b && abils(b.of).length).slice(0, 4).map(b => ({ of: abils(b.of), by: num(b.by, 1, 4, 1), top: num(b.top, 20, 30, 20) }));
/** One level of an evolution feat, or one choice in a tree: text, boosts and mechanics. */
const part = (x, DATA) => { const m = tidyMech(x.mech, DATA), b = bumps(x.bump); return { d: str(x.d), ...(b.length ? { bump: b } : {}), ...(m.length ? { mech: m } : {}) }; };

function tidyFeat(f, DATA) {
  const d = { slug: slug(f.name), name: f.name.slice(0, 80), type: f.type, book: str(f.book, 80), d: str(f.d), plus: abils(f.plus) };
  if (abils(f.needs).length) d.needs = abils(f.needs);
  if (f.needsCast) d.needsCast = true;
  if (['light', 'medium', 'heavy', 'shield'].includes(f.needsArmor)) d.needsArmor = f.needsArmor;
  const cls = v => strs(v).filter(c => /^[a-z]+$/.test(c)), c = f.cls || f.clsNeed;
  if (cls(f.first).length) d.first = cls(f.first);
  if (c && cls(c.list).length) d.clsNeed = { list: cls(c.list), lv: num(c.lv, 1, 20, 1), ...(c.all ? { all: true } : {}) };
  if (f.min) d.min = num(f.min, 1, 20, 1); if (f.caster) d.caster = num(f.caster, 1, 20, 1);
  if (strs(f.feats).length) d.feats = strs(f.feats); if (f.also) d.also = str(f.also, 300);
  if (f.by) d.by = str(f.by, 80); if (f.p) d.p = num(f.p, 1, 2000, 1); if (f.swap && f.type === 'origin') d.swap = true;      // p: its page in the book's PDF. swap: can stand in for a background's feat
  if (bumps(f.bump).length) d.bump = bumps(f.bump);
  if (f.type === 'evolution') { d.stages = (Array.isArray(f.stages) ? f.stages : []).filter(x => x && typeof x === 'object').slice(0, 8).map(x => part(x, DATA)); if (!d.stages.length) return null; }
  if (/-tree$/.test(f.type)) {
    const t = (Array.isArray(f.tree) ? f.tree : []).filter(x => x && typeof x.n === 'string' && x.n).slice(0, 40).filter((x, i, a) => a.findIndex(y => y.n === x.n) === i);
    d.tree = t.map(x => ({ n: x.n.slice(0, 80), ...(x.start ? { start: true } : {}), from: strs(x.from).filter(n => t.some(y => y.n === n)), ...part(x, DATA) })); if (!d.tree.some(x => x.start)) return null;
  }
  const m = tidyMech(f.mech, DATA); if (m.length) d.mech = m;
  return d;
}

function tidyGear(g, DATA) {
  const o = { n: g.n.slice(0, 80), gp: Math.max(0, Math.min(1e6, Number(g.gp) || 0)) }, w = g.w;
  if (w && /^\d/.test(w.dmg || '')) o.w = { dmg: str(w.dmg, 20), type: str(w.type, 40), props: strs(w.props), ...(DATA.mastery[w.mastery] ? { mastery: w.mastery } : {}), cat: w.cat === 'simple' ? 'simple' : 'martial', ...(w.vers ? { vers: str(w.vers, 20) } : {}), ...(w.ranged ? { ranged: true } : {}), ...(w.range ? { range: str(w.range, 20) } : {}) };
  if (g.a && ['light', 'medium', 'heavy', 'shield'].includes(g.a.kind)) o.a = { kind: g.a.kind, base: num(g.a.base, 1, 20, 11), ...(g.a.dex !== undefined ? { dex: num(g.a.dex, 0, 10, 0) } : {}), ...(g.a.str ? { str: num(g.a.str, 1, 20, 13) } : {}) };
  if (KITS.includes(g.tool)) o.tool = g.tool;
  if (g.d) o.d = str(g.d, 2000); if (g.book) o.book = str(g.book, 80);
  return o;
}

function tidyClass(c, DATA) {
  const s = str(c.slug, 30);
  if (!/^[a-z]+$/.test(s) || DATA.classes.some(x => x.slug === s)) return null;
  const rows = Array.isArray(c.levels) ? c.levels : [], gear = Array.isArray(c.gear) ? c.gear : [];
  const of = strs(c.skills?.of).filter(x => DATA.skills[x]), arr = Array.isArray(c.array) && c.array.slice().sort((a, b) => b - a).join() === '15,14,13,12,10,8' ? c.array.map(Number) : [14, 13, 15, 12, 10, 8];
  const saves = abils(c.saves), primary = abils(c.primary);
  if (rows.length < 5 || !of.length) return null;
  const out = { slug: s, name: c.name.slice(0, 60), book: str(c.book, 80), good: str(c.good, 300), hard: num(c.hard, 1, 3, 2), hd: [6, 8, 10, 12].includes(c.hd) ? c.hd : 8, primary: primary.length ? primary : ['STR'], either: !!c.either,
    saves, weapons: strs(c.weapons).filter(w => ['simple', 'martial'].includes(w)), armor: strs(c.armor).filter(a => ['light', 'medium', 'heavy', 'shield'].includes(a)), array: arr,
    skills: { n: num(c.skills?.n, 1, 5, 2), of }, features: features(c.features),
    levels: Array.from({ length: 20 }, (_, i) => rows[Math.min(i, rows.length - 1)]).map(r => ({ slots: Array.from({ length: 9 }, (_, i) => i).map(i => num(r?.slots?.[i], 0, 4, 0)), cantrips: num(r?.cantrips, 0, 6, 0), ...(r?.prepared ? { prepared: count(r.prepared) } : {}) })),
    gear: gear.slice(0, 4).map(g => ({ items: (Array.isArray(g?.items) ? g.items : []).filter(i => Array.isArray(i) && typeof i[0] === 'string').slice(0, 20).map(([n, q]) => [n.slice(0, 80), num(q, 1, 999, 1)]), gp: num(g?.gp, 0, 999, 0) })),
    mech: tidyMech(c.mech, DATA) };
  if (!out.gear.length) out.gear = [{ items: [], gp: 100 }];
  if (c.tools) out.tools = { fixed: strs(c.tools.fixed), ...(c.tools.n ? { n: num(c.tools.n, 1, 3, 1), kind: strs(c.tools.kind).filter(k => KITS.includes(k)) } : {}) };
  if (ABIL.includes(c.casting)) out.casting = c.casting;
  if (['full', 'half', 'third', 'pact'].includes(c.caster)) out.caster = c.caster;      // how its levels count towards spell slots with another class
  if (c.multi && typeof c.multi === 'object') out.multi = { armor: strs(c.multi.armor).filter(a => ['light', 'medium', 'heavy', 'shield'].includes(a)), weapons: strs(c.multi.weapons).filter(w => ['simple', 'martial'].includes(w)), tools: strs(c.multi.tools), ...(c.multi.skills ? { skills: num(c.multi.skills, 1, 4, 1) } : {}) };
  const groups = (Array.isArray(c.multi?.needs) ? c.multi.needs : []).map(abils).filter(g => g.length).slice(0, 6); if (groups.length) out.multi.needs = groups;      // 13 in one ability of each group
  const more = (Array.isArray(c.moreFeats) ? c.moreFeats : []).filter(n => Number.isInteger(n) && n > 1 && n < 20).slice(0, 4); if (more.length) out.moreFeats = more;      // levels with a feat besides 4, 8, 12, 16 and 19
  if (c.mastery?.n) out.mastery = { n: count(c.mastery.n), ranged: !!c.mastery.ranged, ...(c.mastery.all ? { all: slug(`${s} ${c.mastery.all}`) } : {}) };      // Weapon Mastery: how many, only ranged weapons, and the subclass that may pick any
  const later = (Array.isArray(c.later) ? c.later : []).filter(x => Array.isArray(x)).map(([l, n]) => [num(l, 6, 20, 6), str(n, 80)]); if (later.length) out.later = later;
  return out;
}

/** Check a pack from a file, the form or online, and keep only what the builder understands. */
export function tidyPack(p, DATA, SPELLS) {
  if (!p || p.format !== 'world-book-pack') throw new Error('That isn’t a World Book content pack.');
  const list = k => (Array.isArray(p[k]) ? p[k] : []).filter(x => x && typeof x.name === 'string' && x.name.trim()).slice(0, 1500);
  const mech = (d, x) => { const m = tidyMech(x.mech, DATA); if (m.length) d.mech = m; return d; };
  const out = { format: 'world-book-pack', version: 1, name: str(p.name, 60) || 'My content' };
  out.masteries = Object.fromEntries(Object.entries(p.masteries && typeof p.masteries === 'object' ? p.masteries : {}).slice(0, 20).map(([n, d]) => [n.slice(0, 30), str(d, 500)]).filter(([, d]) => d));
  DATA = { ...DATA, mastery: { ...DATA.mastery, ...out.masteries } };
  out.gear = (Array.isArray(p.gear) ? p.gear : []).filter(g => g && typeof g.n === 'string' && g.n.trim()).slice(0, 300).map(g => tidyGear(g, DATA));
  DATA = { ...DATA, gear: [...DATA.gear, ...out.gear] };      // the pack's own weapons and tools can be used by the rest of it
  out.classes = list('classes').slice(0, 12).map(c => tidyClass(c, DATA)).filter(Boolean);
  out.subclasses = list('subclasses').filter(s => /^[a-z]+$/.test(s.cls || '')).map(s => {
    const fs = features(s.features), kept = (Array.isArray(s.later) ? s.later : []).filter(Array.isArray).map(([l, n]) => ({ l: num(l, 6, 20, 6), n: str(n, 120) }));
    const d = { slug: slug(`${s.cls} ${s.name}`), name: s.name.slice(0, 80), cls: s.cls, book: str(s.book, 80), blurb: str(s.blurb), features: fs.filter(f => f.d || f.l <= 5).map(f => ({ ...f, l: Math.max(3, f.l) })), later: [...fs.filter(f => !f.d && f.l > 5), ...kept].map(f => [f.l, f.n]) };
    const always = {}; for (const lv of [3, 5, 7, 9, 11, 13, 15, 17]) { const v = strs(s.spells?.always?.[lv]); if (v.length) always[lv] = v; }
    const extra = (Array.isArray(s.spells?.extra) ? s.spells.extra : []).filter(Array.isArray).map(([l, n]) => [num(l, 0, 9, 1), str(n, 80)]);
    if (Object.keys(always).length || extra.length) d.spells = { ...(Object.keys(always).length ? { always } : {}), ...(extra.length ? { extra } : {}) };
    if (s.third) d.third = { ...(s.third.slots?.length === 20 ? { slots: s.third.slots.map(r => [0, 1, 2, 3, 4].map(i => num(Array.isArray(r) ? r[i] : i ? 0 : r, 0, 4, 0))) } : {}), ...(s.third.known?.length === 20 ? { known: s.third.known.map(n => num(n, 0, 20, 0)) } : {}), cantrips: num(s.third.cantrips, 0, 5, 2), list: str(s.third.list, 30), ability: ability(s.third.ability) || 'INT', pact: !!s.third.pact };
    if (strs(s.lists).length) d.lists = strs(s.lists);      // spell lists this subclass adds to its class's own
    if (s.savant) d.savant = str(s.savant, 30);             // a school with free spellbook pages
    return mech(d, s);
  });
  out.backgrounds = list('backgrounds').map(b => {
    const d = { slug: slug(b.name), name: b.name.slice(0, 80), book: str(b.book, 80), blurb: str(b.blurb), skills: strs(b.skills).filter(s => DATA.skills[s]).slice(0, 4), gear: { text: str(b.gear?.text, 600), gp: num(b.gear?.gp, 0, 5000, 0) } };
    const ab = abils(b.abil); if (ab.length === 3) d.abil = ab;
    if (/^[a-z0-9-]{1,80}$/.test(b.feat || '')) d.feat = b.feat;       // Rules ignores it if the feat isn't there
    if (d.feat === 'magic-initiate' && ['cleric', 'druid', 'wizard'].includes(b.featList)) d.featList = b.featList;
    if (b.tools) d.tools = str(b.tools, 120);
    if (b.feature?.n) d.feature = { n: str(b.feature.n, 120), d: str(b.feature.d) };
    if (d.skills.length < 2) d.choose = [{ n: 2 - d.skills.length, of: Object.keys(DATA.skills) }];
    return d;
  });
  const sizes = s => strs(s.sizes).filter(x => ['Small', 'Medium'].includes(x));
  out.species = list('species').map(s => ({ slug: slug(s.slug || s.name), name: s.name.slice(0, 80), ...(s.of ? { of: str(s.of, 80) } : {}), book: str(s.book, 80), good: str(s.good, 200), speed: num(s.speed, 10, 60, 30), darkvision: num(s.darkvision, 0, 300, 0),
    sizes: sizes(s).length ? sizes(s) : ['Medium'], traits: features(s.traits).map((t, i) => ({ ...t, l: num(s.traits[i]?.l, 1, 20, 1) })),
    ...(str(s.kin, 40) ? { kin: str(s.kin, 40) } : {}), ...(KIN_CATS.includes(s.cat) ? { cat: s.cat } : {}) }));      // "kin": the people it's a kind of ("Elf"), "cat": common, magic, beast, monster or other (kins.js)
  out.feats = list('feats').filter(f => FEAT_TYPES[f.type]).map(f => tidyFeat(f, DATA)).filter(Boolean);
  out.items = list('items').map(x => ({ slug: slug(x.name), name: x.name.slice(0, 80), rarity: RARITY.includes(String(x.rarity).toLowerCase()) ? x.rarity.toLowerCase() : '', ...(x.attune ? { attune: typeof x.attune === 'string' ? x.attune.slice(0, 120) : true } : {}), ...(x.kind ? { kind: str(x.kind, 80) } : {}), ...(Number(x.gp) > 0 ? { gp: Number(x.gp) } : {}), ...(x.plain ? { plain: true } : {}), ...(x.fan ? { fan: true } : {}), ...(x.sure === false ? { sure: false } : {}), ...(/^https:\/\/www\.dndbeyond\.com\/[\w/-]+$/.test(x.url) ? { url: x.url } : {}), ...(Number(x.top) > 0 ? { top: num(x.top, 1, 999, 999), topBy: str(x.topBy, 300) } : {}), book: str(x.book, 80), d: str(x.d), ...(tidyFx(x.fx) ? { fx: tidyFx(x.fx) } : {}) }));
  out.rules = list('rules').map(x => ({ slug: slug(`${x.name} ${x.kind || ''}`), name: x.name.slice(0, 80), kind: RULES[x.kind] ? x.kind : 'rule', d: str(x.d), ...(strs(x.alt).length ? { alt: strs(x.alt) } : {}), ...(x.p ? { p: num(x.p, 1, 2000, 1) } : {}), ...(x.cls ? { cls: str(x.cls, 40) } : {}), ...(x.tag ? { tag: str(x.tag, 60) } : {}), ...(x.book ? { book: str(x.book, 80) } : {}) }));
  if (p.pdf && typeof p.pdf === 'object' && str(p.pdf.name, 120)) out.pdf = { name: str(p.pdf.name, 120), pages: num(p.pdf.pages, 1, 5000, 1) };      // the book its page numbers belong to, for people who have their own copy
  const spell = s => ({ n: s.n.slice(0, 80), l: Math.round(s.l), c: strs(s.c), s: str(s.s, 30), t: str(s.t, 60), r: str(s.r, 60), comp: str(s.comp, 40), d: str(s.d, 60), conc: !!s.conc, rit: !!s.rit, atk: s.atk ? 1 : 0, desc: str(s.desc), up: str(s.up), ...(strs(s.aim).length ? { aim: strs(s.aim).filter(a => ['self', 'one', 'several', 'area', 'other'].includes(a)) } : {}), ...(s.book ? { book: str(s.book, 80) } : {}) });
  out.spells = (Array.isArray(p.spells) ? p.spells : []).filter(s => s && typeof s.n === 'string' && s.n && s.l >= 0 && s.l <= 9).slice(0, 600).filter(s => !SPELLS.some(x => x.n === s.n))
    .map(spell);
  // older versions of spells: the same, with what changed (ch), whether it matters much (big) and today's name if it's new (now)
  out.old = (Array.isArray(p.old) ? p.old : []).filter(s => s && typeof s.n === 'string' && s.n && s.l >= 0 && s.l <= 9).slice(0, 600).map(s => ({ ...spell(s), ch: str(s.ch, 600), big: !!s.big, ...(s.now ? { now: str(s.now, 80) } : {}) }));
  // example heroes: see heroes.js and data/heroes.json
  const words = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 60).map(([k, v]) => [k.slice(0, 60), strs(v, 60)]));
  out.heroes = list('heroes').slice(0, 60).map(h => ({ ...Object.fromEntries(['cls', 'name', 'subclass', 'species', 'lineage', 'size', 'background', 'mini', 'pronouns'].map(k => [k, str(h[k], 80)])), ...Object.fromEntries(['hook', 'how', 'turn', 'looks', 'personality', 'ideal', 'flaw', 'story'].map(k => [k, str(h[k], 1200)])),
    want: words(h.want), spells: (Array.isArray(h.spells) ? h.spells : []).slice(0, 10).map(x => strs(x)), ...(abils(h.boost).length === 2 ? { boost: abils(h.boost) } : {}), ...(ABIL.every(a => h.scores?.[a] >= 3 && h.scores[a] <= 18) ? { scores: Object.fromEntries(ABIL.map(a => [a, num(h.scores[a], 3, 18, 10)])) } : {}) }));
  out.lists = {};
  for (const [c, names] of Object.entries(p.lists && typeof p.lists === 'object' ? p.lists : {}).slice(0, 12)) if (/^[a-z]+$/.test(c)) out.lists[c] = strs(names, 400);
  return out;
}

/** Try every class in a pack, so a broken one is caught here and not while someone is playing. */
export function checkPack(p, DATA, SPELLS) {
  const R = new Rules(DATA, SPELLS, [p]);
  for (const c of p.classes) for (const level of [1, 5, 20]) {
    const ch = Object.assign(blank('x'), { cls: c.slug, level, background: DATA.backgrounds[0].slug, species: DATA.species[0].slug });
    try { R.autofill(ch); } catch { throw new Error(`Something in ${c.name} doesn’t work.`); }
  }
  return p;
}

/** Several packs as one set, the first mention of a thing winning. */
export function withoutRepeats(packs) {
  const seen = new Set();
  return packs.map(p => ({ ...p, ...Object.fromEntries(KINDS.map(k => [k, (p[k] || []).filter(x => { const id = `${k} ${x.slug || x.n}`; return !seen.has(id) && seen.add(id); })])) }));
}
