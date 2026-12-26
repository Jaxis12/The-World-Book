// Making a character, as sums: no page, no saving (maker.js draws it). What somebody chose is kept in ch.make and ch.path; build(ch) works the whole
// character out of that again after every change, so nothing can be paid for twice or left behind. All numbers and lists come from the packs.
//
// ch.make: { row (Streetrat: the template roll), rolls: { INT: 5 } (Edgerunner: a roll for each STAT), pts: { INT: 6 } (Complete Package: bought STATs),
//   lv: { handgun: 4 } (Edgerunner: levels, by the skill's id), own: { 'language:french': 3 } (Complete Package: levels, by key), words: { key: 'French' },
//   word: { 'play-instrument': 'Guitar' } (the choice inside a package skill), tongue: 'French' (the language of the origins),
//   pick: { 'weapons:1': 0 } (the choices in a Role's package), cart: [{ id, list, ref, n, o }] (bought), sell: true (the optional job offer for chrome) }
// ch.path: { '<table>': { i } or { own: 'words' }, friends: [{ '<table>': { i } }], enemies: [...], ... }: a table rolled once, and lists of people.
import { CPR, get, named, nameOf, rollDice, inSpan, money, plural } from './data.js';
import { STATS, fresh, slug, skillKey, skillOf, skillName, install, own, uid, humMost, derived } from './rules.js';
import { priceOf, packOf, wearAt } from './wares.js';
import { fillAbil, abilSays } from './abil.js';

export const STEPS = [['role', 'Role'], ['way', 'Method'], ['story', 'Lifepath'], ['stats', 'STATs'], ['skills', 'Skills'], ['ability', 'Role Ability'], ['gear', 'Gear'], ['chrome', 'Cyberware'], ['name', 'Name']];
export const WAYS = [['streetrat', 'Streetrat'], ['edgerunner', 'Edgerunner'], ['complete', 'Complete Package']];
export const SECTIONS = ['weapons', 'armor', 'ammo', 'gear', 'programs', 'fashion', 'cyberware'];
const n0 = x => Number(x) || 0, any = (l, rnd) => l[Math.floor(rnd() * l.length)], die = (n, rnd) => 1 + Math.floor(rnd() * n), copy = x => structuredClone(x);
/** The numbers of the three methods. */
export const nums = () => get('rules', 'maker-numbers')?.numbers || {};
export const wayOf = ch => nums()[ch.method] || null;
export const isKit = ch => ch.method === 'streetrat' || ch.method === 'edgerunner';
export const blank = (id, more = {}) => ({ ...fresh({ id, draft: true }), make: {}, ...more });
const made = ch => ({ rolls: {}, pts: {}, lv: {}, own: {}, words: {}, word: {}, pick: {}, cart: [], ...(ch.make || {}) });

// ------------------------------------------------------------------ the lifepath
const ordered = l => [...l].sort((a, b) => n0(a.order) - n0(b.order)), groupOf = t => slug(t.timesOf || '');
export const pathOf = role => [...ordered(CPR.paths.filter(p => !p.role)), ...ordered(CPR.paths.filter(p => role && p.role === role))];
/** The parts of the story: single tables, and people of whom there can be none or several: { id, name, tables, times, many }. */
export function chapters(role) {
  const out = []; for (const t of pathOf(role)) { if (!t.timesOf) { out.push({ id: t.id, role: t.role || '', tables: [t] }); continue; } const id = groupOf(t), had = out.find(c => c.many && c.id === id); if (had) had.tables.push(t); else out.push({ id, many: true, of: t.timesOf, times: t.times, tables: [t] }); } return out;
}
/** Does a table count now? Some only follow a certain answer to another one. */
export const asked = (path, t) => { if (!t.needs) return true; const p = get('paths', t.needs.path), a = path?.[t.needs.path]; return !!p && asked(path, p) && a?.i >= 0 && (t.needs.rolls || []).map(String).includes(String(p.rows[a.i]?.roll)); };
export const answer = (t, a) => (a?.own ? a.own : a?.i >= 0 ? t?.rows[a.i]?.text || '' : '');
export const rollRow = (t, rnd = Math.random) => { if (!t.dice) return { i: Math.floor(rnd() * t.rows.length) }; const r = rollDice(t.dice, rnd).total, i = t.rows.findIndex(x => inSpan(x.roll, r)); return { i: Math.max(0, i), roll: r }; };
const people = (c, rnd) => { const r = rollDice(c.times || '1d1-1', rnd); return Math.max(0, r.total); };
/** Rolls the tables that are still open (all: every table again). only: one chapter. */
export function rollPath(ch, { all = false, only = '', rnd = Math.random } = {}) {
  const path = copy(ch.path || {}); let tongue = ch.make?.tongue || '';
  for (const c of chapters(ch.role)) {
    if (only && c.id !== only) continue;
    if (c.many) { if (all || !Array.isArray(path[c.id])) path[c.id] = Array.from({ length: people(c, rnd) }, () => ({})); for (const p of path[c.id]) for (const t of c.tables) if (all || !p[t.id]) p[t.id] = rollRow(t, rnd); continue; }
    const t = c.tables[0]; if (!asked(path, t)) { delete path[t.id]; continue; } if (all || !path[t.id]) { path[t.id] = rollRow(t, rnd); if (t.rows.some(r => r.langs)) tongue = ''; }
    const langs = t.rows[path[t.id].i]?.langs; if (langs?.length && !tongue) tongue = any(langs, rnd);
  }
  return { ...ch, path, make: { ...made(ch), tongue } };
}
/** The languages of the origins somebody has, or every one there is. */
export const tongues = ch => { const t = CPR.paths.find(p => p.rows?.some(r => r.langs)), a = t && ch.path?.[t.id]; return [...new Set(a?.i >= 0 ? t.rows[a.i].langs || [] : (t?.rows || []).flatMap(r => r.langs || []))]; };
const openTables = ch => { let n = 0; for (const c of chapters(ch.role)) { if (c.many) { const l = ch.path?.[c.id]; if (!Array.isArray(l)) n++; else for (const p of l) n += c.tables.filter(t => !p[t.id]).length; } else if (asked(ch.path, c.tables[0]) && !ch.path?.[c.id]) n++; } return n; };
/** The whole story as lines: [{ name, text, more, who? }] for the sheet. */
export function storyOf(ch) {
  const out = []; for (const c of chapters(ch.role)) { if (c.many) (Array.isArray(ch.path?.[c.id]) ? ch.path[c.id] : []).forEach((p, i, l) => out.push({ who: `${c.of.replace(/^./, x => x.toUpperCase()).replace(/ies$/, 'y').replace(/s$/, '')}${l.length > 1 ? ` ${i + 1}` : ''}`, lines: c.tables.map(t => ({ name: t.name, text: answer(t, p[t.id]), more: t.rows[p[t.id]?.i]?.more || '' })).filter(x => x.text) })); else if (asked(ch.path, c.tables[0])) { const t = c.tables[0], a = ch.path?.[t.id], text = answer(t, a); if (text) out.push({ name: t.name, text, more: t.rows[a.i]?.more || '' }); } } return out;
}

// ------------------------------------------------------------------ STATs
const tableOf = ch => get('roles', ch.role)?.templates || [], order = () => nums().order || STATS;
export function statsOf(ch) {
  const m = made(ch), rows = tableOf(ch), o = order(), at = (row, k) => n0(rows[row - 1]?.[o.indexOf(k)]);
  return Object.fromEntries(STATS.map(k => [k, ch.method === 'streetrat' ? at(m.row, k) : ch.method === 'edgerunner' ? at(m.rolls[k], k) : ch.method === 'complete' ? m.pts[k] ?? evenly() : 0]));
}
const evenly = () => { const w = nums().complete || {}; return Math.max(n0(w.statMin), Math.min(n0(w.statMax) || 8, Math.floor(n0(w.statPoints) / STATS.length))); };
export const statCost = ch => Object.values(statsOf(ch)).reduce((a, b) => a + b, 0);

// ------------------------------------------------------------------ skills
export const costOf = id => (get('skills', id)?.x2 ? n0(nums().x2Cost) || 2 : 1);
/** The word inside a skill of the Role's list: the printed one, or what somebody chose. '' while it has to be chosen. */
const wordOf = (ch, s) => { const x = get('skills', s.id), w = made(ch).word[s.id]; return !x?.pick ? '' : w || (s.choose ? '' : s.pick || ''); };
/** The Role's skills: [{ s, x, key, word, level, min, needs (what to choose) }] */
export const listOf = ch => (get('roles', ch.role)?.packageSkills || []).map(s => { const x = get('skills', s.id), word = wordOf(ch, s), lv = made(ch).lv; return { s, x, word, key: skillKey(s.id, word), level: ch.method === 'streetrat' ? s.level : lv[s.id] ?? n0(nums().edgerunner?.skillMin), needs: s.choose && !word ? x?.pick || 'one' : '' }; });
const basics = () => (nums().basicSkills || []).map(n => { const x = named('skills', n), w = x?.pick && n.match(/\(([^)]+)\)\s*$/)?.[1]; return x && { id: x.id, key: skillKey(x.id, w || ''), word: w || '' }; }).filter(Boolean);
/** The skills nobody goes without, by key, with the words to show: Local Expert keeps its key whatever place it's about. */
export const basicKeys = () => basics();
const tongueKey = ch => (made(ch).tongue ? skillKey('language', made(ch).tongue) : '');
/** Every level a Complete Package has: the basics at their minimum, and what was bought. */
export const ownLevels = ch => { const o = { ...made(ch).own }, min = n0(nums().basicSkillMin); for (const b of basics()) o[b.key] ??= min; return o; };
/** { skills, words } of the character as chosen so far. The language of the origins comes on top, free. */
export function skillsOf(ch) {
  const m = made(ch), skills = {}, words = {}, free = n0(nums().freeLanguageLevel) || 4;
  if (isKit(ch)) for (const l of listOf(ch)) { if (l.needs) continue; skills[l.key] = l.level; if (l.word) words[l.key] = l.word; }
  if (ch.method === 'complete') { for (const [k, v] of Object.entries(ownLevels(ch))) if (v > 0) skills[k] = v; for (const b of basics()) if (b.word) words[b.key] = m.word[b.id] || b.word; for (const k of Object.keys(skills)) if (m.words[k]) words[k] = m.words[k]; }
  const t = tongueKey(ch); if (t) { skills[t] = Math.max(free, n0(skills[t])); words[t] = m.tongue; } if (ch.role === 'fixer') for (const l of ch.abil?.languages || []) { const k = skillKey('language', l); skills[k] = Math.max(free, n0(skills[k])); words[k] = l; } return { skills, words };
}
export function skillCost(ch) { if (ch.method === 'edgerunner') return listOf(ch).reduce((a, l) => a + l.level * costOf(l.s.id), 0); if (ch.method !== 'complete') return 0; const t = tongueKey(ch), free = n0(nums().freeLanguageLevel); return Object.entries(ownLevels(ch)).reduce((a, [k, v]) => a + Math.max(0, v - (k === t ? free : 0)) * costOf(k.split(':')[0]), 0); }

// ------------------------------------------------------------------ the package, and shopping
/** A Role's package: [{ key, section, item } or { key, section, of: [items], at (the chosen one, or -1) }] */
export function kitOf(ch) { const kit = get('roles', ch.role)?.kit || {}, pick = made(ch).pick; return SECTIONS.flatMap(section => (kit[section] || []).map((x, i) => { const key = `${section}:${i}`; return x.of ? { key, section, of: x.of, at: x.of[pick[key]] ? pick[key] : -1 } : { key, section, item: x }; })); }
const chosen = k => k.item || k.of[k.at] || null;
/** What fits between what was chosen and the ammunition on offer: the same gun's rounds. -1: no hint. */
export function fitting(ch, k) { const guns = kitOf(ch).filter(x => x.section === 'weapons').map(chosen).filter(i => i?.list === 'weapons').map(i => get('weapons', i.id)?.ammo).filter(Boolean), shot = guns.includes('Slug') ? [...guns, 'Shotgun Shell'] : guns; return k.section === 'ammo' && k.of ? k.of.findIndex(i => shot.includes(i.for)) : -1; }
/** What there is to spend: { cash, style (only for looks), chrome (only for cyberware) }. */
export function purses(ch) { const w = wayOf(ch) || {}, s = nums().sellOut || {}; return { cash: n0(w.cash), style: n0(w.fashionCash), chrome: made(ch).sell ? n0(s.cyberwareCash) : 0 }; }
const forStyle = l => l.list === 'fashion' || (l.list === 'cyberware' && get('cyberware', l.ref)?.cat === 'Fashionware'), linePrice = l => n0(priceOf(l.list, get(l.list, l.ref), l.o || {}).cost) * Math.max(1, n0(l.n) || 1);
/** Where the money goes: { cash, style, chrome: { has, spent }, left (cash), over } */
export function money4(ch) {
  const p = purses(ch), cart = made(ch).cart; let looks = 0, chrome = 0, rest = 0, both = 0; for (const l of cart) { const c = linePrice(l); if (forStyle(l)) { if (l.list === 'cyberware') both += c; else looks += c; } else if (l.list === 'cyberware') chrome += c; else rest += c; }
  const style = Math.min(p.style, looks + both), more = looks + both - style, metal = Math.min(p.chrome, chrome + Math.min(more, both)), cash = rest + more + chrome - metal; return { style: { has: p.style, spent: style }, chrome: { has: p.chrome, spent: metal }, cash: { has: p.cash, spent: cash }, left: p.cash - cash, over: Math.max(0, cash - p.cash) };
}
/** What one more thing would do: fits in the money? */
export const affords = (ch, l) => money4({ ...ch, make: { ...made(ch), cart: [...made(ch).cart, l] } }).over === 0;
function bag(item, id, worn = true) {
  const x = get(item.list, item.ref || item.id), o = item.o || {}, n = Math.max(1, n0(item.n) || 1), ref = item.ref || item.id; if (!x) return []; const one = more => ({ ...own(item.list, ref, more), id: more.id || id });
  if (item.list === 'armor') { if (x.shieldHp) return [one({ worn: false })]; const at = item.where ? [item.where] : (w => (w.length > 1 ? [o.where || w[0][0]] : w[0]))(wearAt(x)); return at.map((where, i) => one({ id: `${id}${i ? 'b' : ''}`, where, worn, ...(at.length > 1 ? { set: id } : {}) })); }
  if (item.list === 'weapons' || item.list === 'vehicles') return Array.from({ length: n }, (y, i) => one({ id: `${id}${i || ''}`, ...(o.q && o.q !== 'Standard' ? { quality: o.q } : {}) }));
  return [one({ n: item.shop ? n * packOf(item.list, x, o) : n, ...(item.for || o.for ? { for: item.for || o.for } : {}) })];
}
/**
 * The character as it stands: STATs, skills, gear, cyberware, Humanity and money worked out from what was chosen. bad: [{ id, why }] what didn't fit.
 */
export function build(c) {
  let ch = { ...fresh(c), make: made(c) }; const m = ch.make, r = get('roles', ch.role), num = nums(), bad = [], gear = []; const { skills, words } = skillsOf(ch), rank = n0(num.roleAbilityRank) || 4;
  ch = { ...ch, stats: statsOf(ch), skills, words, roles: ch.role ? { [ch.role]: rank } : {}, gear: [], cyber: [], hum: null, lost: 0, luck: 0 };
  const metal = [], got = isKit(ch) ? kitOf(ch) : []; got.forEach((k, i) => { const x = chosen(k); if (!x?.id) return; if (x.list === 'cyberware') metal.push({ id: `k${i}`, ref: x.id }); else gear.push(...bag(x, `k${i}`)); });
  if (m.sell) for (const [i, n] of (num.sellOut?.freeCyberware || []).entries()) { const x = named('cyberware', n); if (x && !metal.some(y => y.ref === x.id)) metal.unshift({ id: `free${i}`, ref: x.id }); }
  for (const l of m.cart) { if (l.list === 'cyberware') for (let i = 0; i < Math.max(1, n0(l.n) || 1); i++) metal.push({ id: `c${l.id}${i || ''}`, ref: l.ref, at: i ? undefined : l.o?.at, pick: l.o?.pick || '', line: l.id }); else gear.push(...bag({ ...l, shop: true }, `c${l.id}`, !gear.some(g => g.list === 'armor' && g.worn && g.where === (l.o?.where || 'body')))); }
  let left = metal, n = -1; while (left.length && left.length !== n) { n = left.length; left = left.filter(x => { const was = ch.cyber.length, s = install(ch, x.ref, { making: true, at: x.at, pick: x.pick || '' }); if (!s.ok) { x.why = s.why; return true; } ch = s.ch; const p = ch.cyber[was]; p.id = x.id; return false; }); }      // a foundation goes in before what's built into it, in whatever order they were picked
  for (const x of left) bad.push({ id: x.line || x.id, why: `${nameOf(get('cyberware', x.ref)) || x.ref}: ${x.why}` });
  const w = num.firstMonth?.[ch.role] || num.firstMonth?.others || {}; ch = { ...ch, gear, eb: Math.max(0, money4(ch).left), home: named('housing', w.housing)?.id || '', life: named('lifestyle', w.lifestyle)?.id || '', due: '' }; return { ch, bad };
}

// ------------------------------------------------------------------ what's missing, and what's against the rules
/** { step: [{ bad, text }] }: bad is against the rules, the rest is still open. An empty list: that step is done. */
export function says(c) {
  const { ch, bad } = build(c), m = ch.make, out = Object.fromEntries(STEPS.map(s => [s[0], []])), todo = (k, text) => out[k].push({ text }), no = (k, text) => out[k].push({ text, bad: true }), w = wayOf(ch), num = nums(), r = get('roles', ch.role);
  if (!r) todo('role', 'Pick a Role.'); if (!w) todo('way', 'Pick a method.'); const open = openTables(ch); if (open) todo('story', `${plural(open, 'question')} still open.`); if (!m.tongue) todo('story', 'Pick the language you grew up with.');
  if (!w || !r) for (const k of ['stats', 'skills', 'gear', 'chrome']) todo(k, !w ? 'Pick a method first.' : 'Pick a Role first.');
  else {
    if (ch.method === 'streetrat' && !m.row) todo('stats', 'Roll once for all your STATs.'); if (ch.method === 'edgerunner') { const l = STATS.filter(k => !m.rolls[k]); if (l.length) todo('stats', l.length === STATS.length ? 'Roll for every STAT.' : `Roll for ${l.join(', ')}.`); }
    if (ch.method === 'complete') { const left = w.statPoints - statCost(ch); for (const [k, v] of Object.entries(ch.stats)) if (v < w.statMin || v > w.statMax) no('stats', `${k} has to be ${w.statMin} to ${w.statMax}.`); if (left > 0) todo('stats', `${plural(left, 'point')} left to spend.`); if (left < 0) no('stats', `${plural(-left, 'point')} too many spent.`); }
    if (isKit(ch)) for (const l of listOf(ch)) if (l.needs) todo('skills', `Say which ${l.needs} for ${skillOf(l.s.id)?.name || l.s.name}.`);
    if (ch.method !== 'streetrat') {
      const left = w.skillPoints - skillCost(ch), low = n0(num.basicSkillMin), levels = ch.method === 'edgerunner' ? listOf(ch).map(l => [skillOf(l.s.id)?.name || l.s.name, l.level, w.skillMin]) : Object.entries(ownLevels(ch)).map(([k, v]) => [skillName(ch, k), v, basics().some(b => b.key === k) ? low : 0]);
      for (const [n, v, min] of levels) { if (v < min) no('skills', `${n} has to be at least ${min}.`); if (v > w.skillMax) no('skills', `${n} can’t be over ${w.skillMax}.`); } if (left > 0) todo('skills', `${plural(left, 'point')} left to spend.`); if (left < 0) no('skills', `${plural(-left, 'point')} too many spent.`);
    }
    if (isKit(ch)) for (const k of kitOf(ch)) if (k.of && k.at < 0) todo(k.section === 'cyberware' ? 'chrome' : 'gear', `Choose ${k.of.map(i => i.name).join(' or ')}.`);
    const cash = money4(ch); if (cash.over) no('gear', `That’s ${money(cash.over)} more than you have.`); if (ch.method === 'complete' && !m.cart.some(l => l.list !== 'cyberware')) todo('gear', `You have ${money(cash.left)} and nothing in your bag yet.`);
    for (const b of bad) no('chrome', b.why); const v = derived(ch); if (v.hum < 0) no('chrome', 'Humanity below zero is cyberpsychosis: take something out.');
  }
  for (const t of abilSays(ch)) out.ability.push(t); if (!r) todo('ability', 'Pick a Role first.'); if (!ch.name.trim() && !ch.handle.trim()) todo('name', 'Give your character a name or a handle.'); return out;
}
export const done = c => Object.values(says(c)).every(l => !l.length);

// ------------------------------------------------------------------ fill in the rest
const HANDLES = ['Ash', 'Static', 'Bricks', 'Vesper', 'Kilowatt', 'Mags', 'Tin', 'Juno', 'Switch', 'Halo', 'Rook', 'Sable', 'Fuse', 'Cricket', 'Dutch', 'Lark', 'Copper', 'Nines', 'Moth', 'Patch'], FIRST = ['Ada', 'Tomas', 'Imani', 'Lev', 'Noor', 'Mateo', 'Suki', 'Ines', 'Kofi', 'Rhea', 'Dmitri', 'Anya', 'Omar', 'Lena', 'Jules', 'Priya'], LAST = ['Moss', 'Vega', 'Okafor', 'Sato', 'Lindqvist', 'Reyes', 'Novak', 'Haddad', 'Cole', 'Ferreira', 'Kaur', 'Doyle', 'Ivanova', 'Mbeki', 'Tran', 'Wolfe'];
/** Moves whole numbers up and down until they cost what there is. want(k): how gladly a number goes up. */
function balance(now, total, { min, max, cost = () => 1, want = () => 1, rnd }) {
  const v = Object.fromEntries(Object.entries(now).map(([k, n]) => [k, Math.max(min(k), Math.min(max, n))])), sum = () => Object.entries(v).reduce((a, [k, n]) => a + n * cost(k), 0);
  for (let i = 0; i < 2000; i++) {
    const left = total - sum(); if (!left) break; const l = Object.keys(v).filter(k => (left < 0 ? v[k] > min(k) : v[k] < max && cost(k) <= left)); if (!l.length) { const odd = left > 0 && Object.keys(v).find(k => v[k] > min(k) && cost(k) > 1); if (!odd) break; v[odd]--; continue; }
    const best = l.map(k => [k, (left < 0 ? -want(k, v[k]) : want(k, v[k])) + rnd()]).sort((a, b) => b[1] - a[1])[0][0]; v[best] += left < 0 ? -1 : 1;
  } return v;
}
/** Answers everything that's still open and mends what's against the rules; what was chosen stays where it can. Always gives a legal character. */
export function fillRest(c, rnd = Math.random) {
  let ch = { ...fresh(c), make: copy(made(c)) }; if (!get('roles', ch.role)) ch.role = any(CPR.roles, rnd).id; if (!wayOf(ch)) ch.method = 'streetrat'; ch = rollPath(ch, { rnd }); const m = ch.make, w = wayOf(ch), num = nums(), r = get('roles', ch.role); if (!m.tongue) m.tongue = any(tongues(ch), rnd) || 'English';
  if (ch.method === 'streetrat') m.row ||= die(tableOf(ch).length || 10, rnd); if (ch.method === 'edgerunner') for (const k of STATS) m.rolls[k] ||= die(tableOf(ch).length || 10, rnd);
  const row = any(tableOf(ch), rnd) || STATS.map(() => 6), like = Object.fromEntries(STATS.map(k => [k, n0(row[order().indexOf(k)])]));
  if (ch.method === 'complete') m.pts = balance(Object.keys(m.pts).length ? statsOf(ch) : like, w.statPoints, { min: () => w.statMin, max: w.statMax, want: (k, v) => like[k] - v, rnd });
  for (const s of r.packageSkills || []) if (s.choose && !m.word[s.id]) m.word[s.id] = any(get('skills', s.id)?.options || ['Guitar'], rnd);
  const aim = Object.fromEntries((r.packageSkills || []).map(s => [s.id, s.level]));
  if (ch.method === 'edgerunner') m.lv = balance(Object.keys(m.lv).length ? Object.fromEntries(listOf(ch).map(l => [l.s.id, l.level])) : aim, w.skillPoints, { min: () => w.skillMin, max: w.skillMax, cost: costOf, want: (k, v) => aim[k] - v, rnd });
  if (ch.method === 'complete') {
    const base = new Set(basics().map(b => b.key)), t = tongueKey(ch), free = n0(num.freeLanguageLevel), lv = ownLevels(ch), goal = {}; for (const s of r.packageSkills || []) { const b = basics().find(x => x.id === s.id), word = b ? '' : wordOf(ch, s), key = b?.key || skillKey(s.id, word); goal[key] = s.level; lv[key] ??= 0; if (word) m.words[key] = word; }
    const extra = t in lv ? Math.min(lv[t], free) * costOf('language') : 0; m.own = balance(lv, w.skillPoints + extra, { min: k => (base.has(k) ? n0(num.basicSkillMin) : 0), max: w.skillMax, cost: k => costOf(k.split(':')[0]), want: (k, v) => (goal[k] ?? 0) - v, rnd }); if (t in m.own && m.own[t] < free) { m.own[t] = free; m.own = balance(m.own, w.skillPoints + free * costOf('language'), { min: k => (k === t ? free : base.has(k) ? n0(num.basicSkillMin) : 0), max: w.skillMax, cost: k => costOf(k.split(':')[0]), want: (k, v) => (goal[k] ?? 0) - v, rnd }); } for (const k of Object.keys(m.own)) if (!m.own[k]) delete m.own[k];
  }
  if (isKit(ch) || !m.cart.length) for (const k of kitOf(ch)) if (k.of && k.at < 0) { const f = fitting(ch, k); m.pick[k.key] = f >= 0 ? f : Math.floor(rnd() * k.of.length); }
  if (ch.method === 'complete' && !m.cart.length) shop(ch, rnd);
  for (let i = 0; i < 200; i++) { const b = build(ch), v = derived(b.ch), cash = money4(ch); if (!b.bad.length && !cash.over && v.hum >= 0) break; const at = b.bad.length ? m.cart.findIndex(l => l.id === b.bad[0].id) : v.hum < 0 ? m.cart.findLastIndex(l => l.list === 'cyberware') : m.cart.length - 1; if (at < 0) { if (b.bad.length || !m.cart.length) break; m.cart.pop(); } else m.cart.splice(at, 1); }      // too dear, too much chrome, or no place for it: the last one goes back
  ch.abil = fillAbil(build(ch).ch, { rnd, tongues: [...new Set((CPR.paths.find(p => p.rows?.some(r => r.langs))?.rows || []).flatMap(r => r.langs || []))] }).abil; if (!ch.name.trim() && !ch.handle.trim()) { ch.name = `${any(FIRST, rnd)} ${any(LAST, rnd)}`; ch.handle = any(HANDLES, rnd); } return ch;
}
/** A shopping list for a Complete Package: what the Role's package would hold, as far as the money goes. */
function shop(ch, rnd) {
  const m = ch.make, sorted = [...kitOf(ch)].sort((a, b) => rank(a) - rank(b)); function rank(k) { const x = chosen(k), y = x && get(x.list, x.id); return k.section === 'armor' ? 0 : k.section === 'weapons' ? 1 : k.section === 'ammo' ? 2 : k.section === 'cyberware' ? (y?.base ? 3 : 4) : k.section === 'programs' ? 6 : 5; }
  for (const k of sorted) { const x = chosen(k); if (!x?.id || !get(x.list, x.id)) continue; const o = { ...(x.where ? { where: x.where } : {}), ...(x.for ? { for: x.for } : {}) }, per = packOf(x.list, get(x.list, x.id), o), l = { id: uid(), list: x.list, ref: x.id, n: Math.max(1, Math.ceil(n0(x.n || 1) / per)), o }; while (l.n > 1 && !affords(ch, l)) l.n--; if (!affords(ch, l)) continue; m.cart.push(l); const b = build(ch); if (b.bad.length || derived(b.ch).hum < 10) m.cart.pop(); }
}
/** The finished character: no draft any more, guns loaded from their own ammunition, the first month paid. */
export function finish(c) {
  const { ch } = build(c), { make, ...out } = ch; out.draft = false; out.gear = copy(out.gear);
  for (const g of out.gear) { const w = g.list === 'weapons' && get('weapons', g.ref); if (!w?.mag) continue; const a = out.gear.find(x => x.list === 'ammo' && x.n > 0 && (x.for === w.ammo || (w.shotgunShell && x.for === 'Shotgun Shell'))); if (a) { const n = Math.min(w.mag, a.n); g.loaded = n; g.ammo = a.ref; if (a.for !== w.ammo) g.round = a.for; a.n -= n; } }
  out.gear = out.gear.filter(g => g.list !== 'ammo' || g.n > 0); out.log = [{ id: uid(), at: Date.now(), text: 'Hit the Street for the first time' }]; return out;
}
export { humMost, money4 as moneyOf };
