// The ten Role Abilities as sums: what a Rank gives, what somebody chose with it, and what it adds to a roll. No page, no saving.
// What each Rank and part does is read from the packs (roles: ranks, parts); only the way it's counted is here.
//
// ch.abil: { solo: { 'precision-attack': 3 }, tech: { 'field-expertise': 2 }, medtech: { surgery: 2 } (points in the parts of a Role), drugs: ['speedheal'] (Pharmaceuticals learned),
//   nomad: [{ id, v: '<vehicle>' } | { id, u: '<upgrade>', on: '<id of a pick>' }], out: '<the ride that's out>', wrecked: ['<id>'] (fightrules.js keeps the garage),
//   exec: [{ id, kind: '<person>', row, name, cover, loyal, lost (HP) }], languages: ['French'] (what a Fixer's Grease brought) }
import { CPR, get, named, nameOf, inSpan, plural, plain } from './data.js';
import { fresh, derived, skillOf, skillKey, uid } from './rules.js';
import * as F from './fightrules.js';

const n0 = x => Number(x) || 0, d = (n, rnd) => 1 + Math.floor(rnd() * n), any = (l, rnd) => l[Math.floor(rnd() * l.length)];
export const role = id => get('roles', id);
export const rankIn = (ch, id) => n0(ch?.roles?.[id]);
/** What the book says of a Rank: { n, text, ... } */
export const rankRow = (id, n) => (role(id)?.ranks || []).find(r => r.n === n) || null;
export const partsOf = id => role(id)?.parts || [];
export const pointsIn = (ch, id, part) => n0(ch?.abil?.[id]?.[part]);

// ------------------------------------------------------------------ Solo
/** The next step up or down for one of a Solo's abilities: how many points it takes then. */
export const soloStep = (p, now, by) => { const l = [0, ...(p.costs || [])], i = l.filter(c => c <= now).length - 1 + by; return l[Math.max(0, Math.min(l.length - 1, i))]; };
export const soloLeft = ch => rankIn(ch, 'solo') - partsOf('solo').reduce((a, p) => a + pointsIn(ch, 'solo', p.id), 0);

// ------------------------------------------------------------------ what gets added to a roll
/** What a Role adds to a skill: [{ why, n }]. attack: it's an Attack. */
export function roleMods(ch, key, { attack = false } = {}) {
  const x = skillOf(key), out = [], has = l => (l || []).some(n => named('skills', n)?.id === x?.id), pts = F.awareness(ch), see = pts.perception; if (attack && pts.attack) out.push({ why: pts.attack.name, n: pts.attack.n }); if (!x) return out; if (x.id === 'perception' && see) out.push({ why: see.name, n: see.n });
  const moto = rankIn(ch, 'nomad'); if (moto && has(role('nomad')?.skills)) out.push({ why: role('nomad').abilityName, n: moto }); const field = partsOf('tech').find(p => p.skills); if (field && rankIn(ch, 'tech') && pointsIn(ch, 'tech', field.id) && has(field.skills)) out.push({ why: field.name, n: pointsIn(ch, 'tech', field.id) }); return out;
}
/** Skills only a Role gives, as they stand: [{ name, level, stat }]. They aren't in the skill list. */
export function roleSkills(ch) { const out = new Map(); if (rankIn(ch, 'medtech')) for (const p of partsOf('medtech')) if (p.gives) { const n = pointsIn(ch, 'medtech', p.id) * n0(p.per); if (n) out.set(p.gives, Math.min(10, (out.get(p.gives) || 0) + n)); } return [...out].map(([name, level]) => ({ name, level, stat: 'TECH' })); }
/** One of those for the roll window: { base, mods, maybe, level, name, stat }; null when they don't have it. */
export const roleSkill = (ch, name) => { const s = roleSkills(ch).find(x => x.name === name); if (!s) return null; const v = derived(ch); return { ...s, base: v.stats[s.stat] + s.level, mods: v.actions ? [{ why: 'Wounds', n: v.actions }] : [], maybe: [] }; };

// ------------------------------------------------------------------ the Roles that choose something at every Rank
/** Points of a Tech or Medtech: { has, spent, left, max(part) } */
export function points(ch, id) { const rank = rankIn(ch, id), has = n0(rankRow(id, rank)?.points), spent = partsOf(id).reduce((a, x) => a + pointsIn(ch, id, x.id), 0); return { has, spent, left: has - spent, max: x => Math.min(n0(x.max) || 10, id === 'tech' ? rank : 10) }; }
/** Upgrades a Nomad may put on a Family vehicle with a pick now. */
export const upgradesFor = (ch, it) => CPR.upgrades.filter(u => n0(u.rank) && u.rank <= rankIn(ch, 'nomad') && F.fits(it.ref, it, u.id).ok);
/** How many languages a Fixer's Grease has given by now. */
export const greaseLanguages = ch => (role('fixer')?.ranks || []).filter(r => r.n <= rankIn(ch, 'fixer')).map(r => plain(r.text).split('Grease').at(-1)).filter(t => /language/i.test(t)).reduce((n, t) => Math.max(n, n0(t.match(/\((\d+) in total/)?.[1] || t.match(/at least (\d+)/)?.[1] || 1)), 0);

/** What's still to choose for the Roles somebody has: [{ bad?, text, role }] */
export function abilSays(ch) {
  const out = [], say = (r, text, bad) => out.push({ role: r, text, ...(bad ? { bad } : {}) }), pool = F.motorpool(ch);
  if (rankIn(ch, 'solo')) { const n = soloLeft(ch); if (n > 0) say('solo', `${plural(n, 'point')} to spread.`); if (n < 0) say('solo', `${plural(-n, 'point')} too many.`, true); }
  for (const id of ['tech', 'medtech']) if (rankIn(ch, id)) { const p = points(ch, id); if (p.left > 0) say(id, `${plural(p.left, 'point')} to give to your Specialties.`); if (p.left < 0) say(id, `${plural(-p.left, 'point')} too many.`, true); for (const x of partsOf(id)) if (pointsIn(ch, id, x.id) > p.max(x)) say(id, `${x.name} can’t be over ${p.max(x)}.`, true); }
  if (rankIn(ch, 'medtech')) { const ph = partsOf('medtech').find(p => p.options), n = ph ? pointsIn(ch, 'medtech', ph.id) - (ch.abil?.drugs || []).length : 0; if (n > 0) say('medtech', `Choose ${plural(n, 'drug')} you can make.`); if (n < 0) say('medtech', 'More drugs than you have points for.', true); }
  if (pool) { if (pool.left > 0) say('nomad', `${plural(pool.left, 'pick')} left: a ride or an upgrade each.`); if (pool.used > pool.rank) say('nomad', `${plural(pool.used - pool.rank, 'pick')} too many.`, true); }
  if (rankIn(ch, 'exec')) { const n = n0(rankRow('exec', rankIn(ch, 'exec'))?.members) - (ch.abil?.exec || []).length; if (n > 0) say('exec', `Hire ${plural(n, 'Team Member')}.`); if (n < 0) say('exec', `${plural(-n, 'Team Member')} too many.`, true); }
  if (rankIn(ch, 'fixer')) { const n = greaseLanguages(ch) - (ch.abil?.languages || []).length; if (n > 0) say('fixer', `Choose ${plural(n, 'language')} from the cultures you get along with.`); if (n < 0) say('fixer', 'More languages than your Rank gives.', true); } return out;
}
/** Chooses what's still open, legally. tongues: languages to pick from. */
export function fillAbil(c, { rnd = Math.random, tongues = [] } = {}) {
  let ch = { ...c, abil: structuredClone(c.abil || {}) }; const a = ch.abil;
  if (rankIn(ch, 'solo')) { a.solo = soloLeft(ch) < 0 ? {} : { ...(a.solo || {}) }; for (let i = 0; i < 40 && soloLeft(ch) > 0; i++) { const l = partsOf('solo').filter(p => { const more = soloStep(p, pointsIn(ch, 'solo', p.id), 1) - pointsIn(ch, 'solo', p.id); return more > 0 && more <= soloLeft(ch); }); if (!l.length) break; const p = any(l, rnd); a.solo[p.id] = soloStep(p, pointsIn(ch, 'solo', p.id), 1); } }
  for (const id of ['tech', 'medtech']) if (rankIn(ch, id)) { a[id] = { ...(a[id] || {}) }; const p = points(ch, id); for (const x of partsOf(id)) if (a[id][x.id]) a[id][x.id] = Math.min(a[id][x.id], p.max(x)); if (points(ch, id).left < 0) a[id] = {}; for (let i = 0; i < 40 && points(ch, id).left > 0; i++) { const l = partsOf(id).filter(x => pointsIn(ch, id, x.id) < p.max(x)); if (!l.length) break; const x = any(l, rnd); a[id][x.id] = pointsIn(ch, id, x.id) + 1; } }
  if (rankIn(ch, 'medtech')) { const ph = partsOf('medtech').find(p => p.options), n = ph ? pointsIn(ch, 'medtech', ph.id) : 0; a.drugs = (a.drugs || []).slice(0, n); while (ph && a.drugs.length < n) { const l = ph.options.filter(o => !a.drugs.includes(o.id)); if (!l.length) break; a.drugs.push(any(l, rnd).id); } }
  if (rankIn(ch, 'exec')) { const n = n0(rankRow('exec', rankIn(ch, 'exec'))?.members); a.exec = (a.exec || []).slice(0, n); while (a.exec.length < n) { const l = partsOf('exec').filter(p => get('people', p.id)); if (!l.length) break; a.exec.push(hire(any(l, rnd).id, { rnd })); } }
  if (rankIn(ch, 'fixer')) { const n = greaseLanguages(ch), had = new Set(Object.keys(ch.skills || {})); a.languages = (a.languages || []).slice(0, n); while (a.languages.length < n) { const l = tongues.filter(t => !a.languages.includes(t) && !had.has(skillKey('language', t))); if (!l.length) break; a.languages.push(any(l, rnd)); } }
  if (F.motorpool(ch)?.used > F.motorpool(ch)?.rank) a.nomad = [];
  for (let i = 0, pool; i < 20 && (pool = F.motorpool(ch))?.left > 0; i++) { const it = pool.cars.length && any(pool.cars, rnd), ups = it ? upgradesFor(ch, it) : [], open = pool.open.filter(v => !pool.cars.some(y => y.ref === v.id)), r = ups.length && (rnd() < .6 || !open.length) ? F.fitUp(ch, it.id, any(ups, rnd).id, 'pick') : open.length ? F.takeFamily(ch, any(open, rnd).id) : { ok: false }; if (!r.ok) break; ch = { ...ch, abil: r.ch.abil }; }
  return ch;
}

// ------------------------------------------------------------------ Exec
/** Somebody HR sends: a d6 for their STATs, Loyalty d6 + 1; whoever comes in place of somebody lost starts at 1. */
export const hire = (kind, { rnd = Math.random, instead = false, name = '' } = {}) => ({ id: uid(), kind, row: d(6, rnd), name, cover: get('roles', 'exec')?.parts?.find(p => p.id === kind)?.cover?.[0] || '', loyal: instead ? 1 : d(6, rnd) + 1, lost: 0 });
/** A Team Member's sheet: { x, name, stats, max, hp, sw, ds, skills: [[name, base]], sp } */
export function member(m) { const x = get('people', m.kind); if (!x) return null; const row = x.statRows?.[m.row - 1], stats = row ? Object.fromEntries(x.statCols.map((k, i) => [k, row[i]])) : x.stats, max = 10 + 5 * Math.ceil((stats.BODY + stats.WILL) / 2), hp = max - n0(m.lost); return { x, name: m.name || nameOf(x), stats, max, hp, sw: Math.ceil(max / 2), ds: stats.BODY, sp: x.sp, skills: (x.skillLevels || []).map(([n, lv]) => [n, lv, n0(stats[named('skills', n)?.stat]) + lv]) }; }
/** Does a Team Member do what they're told? Under their Loyalty on a d6. */
export const loyaltySave = (m, rnd = Math.random) => { const die = d(6, rnd); return { die, need: m.loyal, ok: die < m.loyal }; };

// ------------------------------------------------------------------ Lawman, Media
/** The d10 for an answer, the d6 for the Rounds; a 6 brings the next group up, or two at the top Rank. */
export function callBackup(rank, rnd = Math.random) { const die = d(10, rnd); if (die > rank) return { die, ok: false }; const rounds = d(6, rnd), l = partsOf('lawman'), i = l.findIndex(p => rank >= p.from && rank <= p.to), up = rounds === 6, top = i === l.length - 1, group = l[up && !top ? i + 1 : i]; return { die, ok: true, rounds, up, group, groups: up && top ? 2 : 1 }; }
/** How likely people are to believe a story: { need (at most this on a d10) } */
export function belief(ch, { evidence = false, hard = false } = {}) { const p = Object.fromEntries(partsOf('media').map(x => [x.id, n0(x.bonus)])); return n0(rankRow('media', rankIn(ch, 'media'))?.believability) + (evidence ? n0(p.evidence) : 0) + (hard ? n0(p['hard-evidence']) : 0); }
export const publish = (need, rnd = Math.random) => { const die = d(10, rnd); return { die, need, ok: die <= need }; };
/** The best rumor a roll brings in: a row of the table, or null. */
export const rumor = (total, col = 1) => (get('tables', 'rumors')?.rows || []).filter(r => total > n0(r[col])).at(-1) || null;

/** DV and time for a price category, from the Tech's table. */
export const makerRow = tier => { const l = get('tables', 'maker-dvs')?.rows || []; return l.find(r => r[0] === tier) || l.find(r => String(r[0]).split(/ or |, /).includes(tier)) || null; };
export { inSpan };
