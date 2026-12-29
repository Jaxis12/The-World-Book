// A pilot's and a mech's sums, and what they may take. No pages, no saving: tests/test_ln_pilot.mjs checks it with made-up books.
//   mechStats(p, m, LN)   every number of a mech, with where it comes from (why)          pilotStats(p, LN)   the same for somebody on foot
//   canTake(kind, p, x, LN, at)   '' when they may, else the reason in words              problems(p, LN)     what's still open and what's wrong, per step
//   perksOf(x)            what an entry changes for good ("your mech gains +5 HP"), read from its own words: no list of bonuses stands in this file
//   kit(p, m, LN)         every weapon and system aboard, those of the frame and of talents too, with uses left and what a mod changes
//   autos(p, LN)          what the pilot's talents do, as data (`auto` in the packs); what's done with it at the table: pilottalent.js
//   mountsFor, slotsFor   the mounts a mech should have, and what fits where              fill(p, LN)         the rest, chosen by dice
// p is a pilot from rules.js (fresh). LN is data.js's, or anything with the same lists.
import { HASE, fresh, freshMech, grit } from './rules.js';
const n0 = v => (Number.isFinite(Number(v)) ? Number(v) : 0), arr = a => (Array.isArray(a) ? a : a === undefined || a === null || a === '' ? [] : [a]), sum = o => Object.values(o || {}).reduce((a, b) => a + n0(b), 0), cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const get = (LN, list, id) => LN.by?.[list]?.[id], called = x => x?.name || '', join = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
/** Words without links and markup. (data.js's plain() also looks up names; here the shown word is enough.) */
export const bare = t => String(t || '').replace(/\[\[([a-z]{1,2}):([^\]|]+)(?:\|([^\]]*(?:\[[^\]]*\])?[^\]]*))?\]\]/g, (m, k, id, w) => w || id.replace(/-/g, ' ')).replace(/\*\*/g, '');
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 }, count = w => NUM[String(w).toLowerCase()] ?? n0(w);

// ------------------------------------------------------------------ levels and points
export const SKILL = { hull: 'Hull', agility: 'Agility', systems: 'Systems', engineering: 'Engineering' }, MOST = 6, CUSTOM = 'x-';
/** What a license level gives in all: skill points, license ranks, talent ranks, core bonuses, points for triggers. */
export function levelOf(ll, LN) { const l = (LN.levels || []).find(x => n0(x.ll) === ll); return l ? { hase: l.hase, license: l.license, talents: l.talents, core: l.core, triggers: l.triggers } : { hase: ll + 2, license: ll, talents: ll + 3, core: Math.floor(ll / 3), triggers: 8 + 2 * ll }; }
export const spent = p => ({ hase: sum(p.skills), license: sum(p.licenses), talents: sum(p.talents), core: p.cores.filter(id => !gave(p, 'corebonuses', id)).length, triggers: sum(p.triggers) });
/** What's still to choose. Below 0: too much. */
export function openPoints(p, LN) { const l = levelOf(p.ll, LN), s = spent(p); return Object.fromEntries(Object.keys(l).map(k => [k, l[k] - s[k]])); }
export const triggerName = (id, LN) => called(get(LN, 'triggers', id)) || cap1(String(id).replace(/^x-/, '').replace(/-/g, ' '));

// ------------------------------------------------------------------ what a game master gave: a reserve, or one of p.gifts (pilotbits.js puts them there), with `gift: '<list>/<id>'`; x: the entry's own words, when it's from a hidden pack
const gifts = p => [...(p?.reserves || []), ...(p?.gifts || [])].filter(r => r.gift);
export const gave = (p, list, id) => gifts(p).some(r => r.gift === `${list}/${id}`);
/** An entry, also one this person only has because it was given to their pilot. */
export const entry = (p, LN, list, id) => get(LN, list, id) || gifts(p).find(r => r.gift === `${list}/${id}`)?.x || null;
export const given = (p, LN, list) => gifts(p).filter(r => r.gift.startsWith(`${list}/`)).map(r => entry(p, LN, list, r.gift.slice(list.length + 1))).filter(Boolean);

// ------------------------------------------------------------------ tags
export const tagName = t => (Array.isArray(t) ? t[0] : String(t)), tagNum = t => (Array.isArray(t) ? t[1] : undefined), tagWords = t => (Array.isArray(t) ? `${t[0]} ${t[1]}` : String(t));
export const tagOf = (x, name) => (x?.tags || []).find(t => tagName(t).toLowerCase() === name.toLowerCase());
export const has = (x, name) => tagOf(x, name) !== undefined;

// ------------------------------------------------------------------ what an entry changes for good, read from its words
const seen = new WeakMap();
/** { hp, armor, evasion, edef, speed, heatcap, save, limited, size, ai, reach: [{ who, energy, stat, n }], acc: { hull: 1 }, over, mount, choose, cheap, whole, immune } */
export function perksOf(x, own = '') {
  if (!x || typeof x !== 'object') return {}; if (seen.has(x)) return seen.get(x); const k = {}, t = bare([x.effect, ...Object.keys(x).filter(f => f.startsWith('trait-')).map(f => x[f])].filter(Boolean).join('\n')), me = String.raw`(?:^|[.!?]\s+|\n)(?:Your mech|You|It also|It|In addition, you) (?:gains?|gets?|has|have) `, ask = (re, f) => { const m = t.match(re); if (m) f(m); };
  // "Your mech gains +5 HP." A line in a list ("- +2 Armor") is something you switch on, so it doesn't count.
  for (const [key, w] of [['hp', 'HP'], ['armor', 'Armor'], ['evasion', 'Evasion'], ['edef', 'E-Defense'], ['speed', 'Speed'], ['heatcap', 'Heat Cap'], ['save', 'to your Save Target']]) ask(new RegExp(String.raw`${me}\+(\d+) ${w}\b(?! (?:until|while|for each|once))`), m => { k[key] = n0(m[1]); });
  ask(/Your Evasion goes up by (\d+)/, m => { k.evasion = n0(m[1]); }); ask(/your Heat Cap goes up by (\d+)/i, m => { k.heatcap = n0(m[1]); }); ask(/Size goes up by one increment/, () => { k.size = 1; });
  ask(/Every Limited (?:system|weapon)[^.]*?(?:gets|has) (\w+) more charges?/i, m => { k.limited = count(m[1]); }); ask(/Every (?:system|weapon)[^.]*Limited[^.]*\+(\d+) charge/i, m => { k.limited = n0(m[1]); });
  k.reach = []; ask(/ranged weapons( that deal any (\w+))? get \+(\d+) Range/i, m => k.reach.push({ who: 'ranged', type: m[2] || '', stat: 'Range', n: n0(m[3]) })); ask(/melee weapons( that do so)? (?:get|gain) \+(\d+) Threat/i, m => k.reach.push({ who: 'melee', type: m[1] ? k.reach[0]?.type || '' : '', stat: 'Threat', n: n0(m[2]) }));
  k.acc = {}; for (const s of t.split(/(?<=[.!?])\s+|\n/)) { const m = s.match(/([+-])1 (Accuracy|Difficulty)/), w = s.match(/\b(Hull|Agility|Systems|Engineering) (?:checks?|saves?)\b/); if (m && w && !/^(?:If|When|While|Until|Characters|Hostile|Allied)/.test(s)) k.acc[w[1].toLowerCase()] = m[2] === 'Accuracy' ? 1 : -1; }
  ask(/room for (\w+) additional AI/i, m => { k.ai = count(m[1]); }); ask(/cost never rises above (\d*d?\d+(?:\+\d+)?) Heat/i, m => { k.over = m[1]; }); ask(/(?:costs|takes) 1 Repair for each 1 structure/i, () => { k.cheap = true; }); ask(/rests, all its HP come back/i, () => { k.whole = true; }); ask(/^(?:You have )Immunity to (\w+)/, m => { k.immune = [m[1].toLowerCase()]; });
  if (!own) { ask(/fewer than (\w+) mounts, not counting integrated mounts, it gains one more: an? (\w+)/i, m => { k.mount = { how: 'extra', under: count(m[1]), type: /^flex/i.test(m[2]) ? 'Flex' : m[2] }; }); ask(/new integrated mount that holds one (\w+)/i, m => { k.mount = { how: 'inside', type: /^aux/i.test(m[1]) ? 'Aux' : m[1] }; }); ask(/Exchange one mount for an? ([\w/]+)/i, m => { k.mount = { how: 'swap', type: m[1] }; }); ask(/^Choose one (mount|weapon)\b.*?(?:has|deal) \+(\d+)(d\d+)? /is, m => { k.choose = { what: m[1], ...(m[3] ? { dice: `${m[2]}${m[3]}` } : { acc: n0(m[2]) }) }; }); }
  seen.set(x, k); return k;
}

// ------------------------------------------------------------------ what talents do: data in the packs, never read from their words (pack/SCHEMA.md, `auto`)
/** Every effect of the pilot's talents at the ranks they have. The same id at a higher rank goes over the one before; drop takes it away. t: the talent, key: '<talent>:<id>', from: who says so. */
export function autos(p, LN) {
  return Object.entries(p?.talents || {}).flatMap(([t, rank]) => { const x = entry(p, LN, 'talents', t), by = {}; for (const e of [...arr(x?.auto)].filter(o => o?.id && n0(o.r) <= n0(rank)).sort((a, b) => n0(a.r) - n0(b.r))) by[e.id] = { ...by[e.id], ...e, t, key: `${t}:${e.id}`, from: [called(x), called((x.ranks || []).find(r => r.n === e.r))].filter(Boolean).join(': ') }; return Object.values(by).filter(e => !e.drop); });
}
const PART = w => new RegExp(String.raw`\((?:\[\[tg:${w.toLowerCase()}(?:\|[^\]]*)?\]\]|${w}\b)`, 'i');
/** Has this system an effect of that kind ("Mine", "Grenade") among those it lets you choose from? */
export const holds = (x, word) => has(x, word) || PART(word).test(String(x?.effect || ''));
/** Is this weapon or system meant? w: { weapon: type or tag, size, near, tag, part, ref, kind }; what isn't there doesn't matter. */
export const meant = (w, k) => (!w?.weapon || arr(w.weapon).some(v => bare(k.x?.type || '').toLowerCase() === v.toLowerCase() || has(k.x, v))) && (!w?.size || arr(w.size).includes(k.x?.mount)) && (w?.near === undefined || w.near === !!k.near) && (!w?.tag || has(k.x, w.tag)) && (!w?.part || holds(k.x, w.part)) && (!w?.ref || w.ref === (k.ref || k.x?.id)) && (!w?.kind || w.kind === k.kind);
/** Something chosen for good, or until the next Full Repair: '<list>/<id>'. */
export const picked = (p, t, way) => { const [list, id] = way.split('/'); return String(p.tal?.[`${t}:${list}:c-pick`] || '').split(',').includes(id); };

// ------------------------------------------------------------------ frames and licenses
export const baseId = f => f?.variantOf || f?.id;
/** Which rank of a license something needs: 0 is open to everybody. null: it can't be licensed with these books. */
export function rankOf(x, list, LN) {
  if (!x) return null; if (list !== 'frames') return x.exotic || has(x, 'Exotic Gear') || x.integrated ? null : x.from ? n0(x.rank) || 1 : x.rank === 0 ? 0 : null;
  if (x.exotic) return null; const lic = x.license?.length ? x.license : get(LN, 'frames', x.variantOf)?.license; if (lic?.length) return Math.max(1, lic.findIndex(r => r.includes('frame')) + 1); return x.variantOf && !get(LN, 'frames', x.variantOf)?.license ? (x.maker === 'gms' ? 0 : null) : x.maker === 'gms' ? 0 : null;
}
/** The licenses there are: base frames with ranks, never the variants (their license is the base frame's). */
export const licensesOf = LN => (LN.frames || []).filter(f => f.license?.length && !f.variantOf && !f.exotic);
export const makerOf = (id, LN) => get(LN, 'frames', id)?.maker || '';
/** What a rank of a license opens, as entries: [{ list, x }]. The variants come with the frame. */
export const rankGives = (f, rank, LN) => (f.license?.[rank - 1] || []).flatMap(id => (id === 'frame' ? [f, ...(LN.frames || []).filter(v => v.variantOf === f.id)].map(x => ({ list: 'frames', x })) : ['weapons', 'systems'].filter(l => get(LN, l, id)).slice(0, 1).map(list => ({ list, x: get(LN, list, id) }))));
export function ranksWith(p, maker, LN) { return Object.entries(p.licenses).reduce((a, [id, r]) => a + (makerOf(id, LN) === maker ? n0(r) : 0), 0); }

/** May they? '' = yes, or why not. kind: 'talents' | 'triggers' | 'skills' | 'licenses' | 'corebonuses' | 'frames' | 'weapons' | 'systems' | 'pilotgear'. One more rank, point or copy of it. at: { mech, mount, slot, mod } */
export function canTake(kind, p, x, LN, at = {}) {
  const id = typeof x === 'string' ? x : x?.id, o = openPoints(p, LN);
  if (kind === 'skills') return n0(p.skills[id]) >= MOST ? `${SKILL[id]} can’t go above ${MOST}.` : o.hase < 1 ? 'No points left.' : '';
  if (kind === 'triggers') { const v = n0(p.triggers[id]), top = p.ll ? MOST : 2; return v >= top ? (p.ll ? `A trigger can’t go above +${MOST}.` : 'A new pilot’s triggers start at +2.') : o.triggers < 2 ? 'No points left.' : ''; }
  if (kind === 'talents') { const v = n0(p.talents[id]); return v >= 3 ? 'All three ranks are yours.' : !p.ll && v ? 'A new pilot starts with three different talents at rank 1.' : o.talents < 1 ? 'No talent ranks left.' : ''; }
  if (kind === 'licenses') { const v = n0(p.licenses[id]); return !get(LN, 'frames', id)?.license ? 'There’s no license for this.' : v >= 3 ? 'All three ranks are yours.' : o.license < 1 ? 'No license ranks left.' : ''; }
  if (typeof x === 'string') x = entry(p, LN, kind, id); if (!x) return 'It isn’t in your books.';
  if (kind === 'corebonuses') { if (p.cores.includes(id)) return 'You have it already.'; if (gave(p, kind, id)) return ''; if (x.exotic || x.hid && x.gm) return 'Only a game master can give this.'; if (o.core < 1) return 'No core bonuses left.'; return coreShort(p, x, LN); }
  if (kind === 'pilotgear') { const now = p.gear.filter(g => g.ref !== at.instead).map(g => entry(p, LN, 'pilotgear', g.ref)).filter(Boolean), most = { armor: 1, weapon: 2, gear: 3 }[x.kind] || 3, same = now.filter(g => g.kind === x.kind).length; if ((x.exotic || has(x, 'Exotic Gear')) && !gave(p, kind, id)) return 'Only a game master can give this.'; if (has(x, 'Unique') && now.some(g => g.id === id)) return 'You can carry only one of these.'; return same >= most ? `A pilot carries at most ${most} ${x.kind === 'armor' ? 'suit of armor' : x.kind === 'weapon' ? 'weapons' : 'other things'}.` : ''; }
  const lic = licensed(p, x, kind, LN); if (lic) return lic; if (kind === 'frames') return ''; const m = at.mech && freshMech(at.mech); if (!m) return '';
  const st = mechStats(p, m, LN), all = kit(p, m, LN).filter(k => k.from !== 'frame');
  if (has(x, 'Unique') && all.some(k => k.ref === id && !(k.at && at.mount !== undefined && k.at[0] === at.mount && k.at[1] === at.slot))) return 'Unique: a mech holds only one of these.';
  const was = at.mount !== undefined && !at.mod ? m.mounts[at.mount]?.slots?.[at.slot] : null, freed = was ? n0(entry(p, LN, 'weapons', was.ref)?.sp) + n0(entry(p, LN, 'systems', was.mod)?.sp) : 0;
  if (n0(x.sp) > st.sp - st.spUsed + freed) return `It costs ${x.sp} SP and you have ${Math.max(0, st.sp - st.spUsed + freed)} left.`;
  if (has(x, 'AI') && all.filter(k => k.ai).length >= st.ai) return st.ai > 1 ? `A mech like yours holds at most ${st.ai} AIs.` : 'A mech holds only one AI.';
  if ((x.exotic || has(x, 'Exotic Gear')) && exotics(p, m, LN).length >= 2) return 'No more than two pieces of exotic gear can be installed.';
  if (kind === 'weapons' && at.mount !== undefined) return fits(p, m, x, at.mount, at.slot, LN);
  if (kind === 'systems') { if (x.mod && !at.mod) return 'A mod goes on a weapon: choose the weapon first.'; if (!x.mod && at.mod) return 'This isn’t a mod.'; if (at.mod) return modFits(p, m, x, at.mount, at.slot, LN); }
  return '';
}
/** Why a maker won't give this core bonus yet. */
export function coreShort(p, x, LN) {
  if (!x.maker || x.maker === 'gms') return ''; const others = p.cores.filter(c => c !== x.id && !gave(p, 'corebonuses', c) && get(LN, 'corebonuses', c)?.maker === x.maker).length, need = 3 * (others + 1), have = ranksWith(p, x.maker, LN), mk = get(LN, 'makers', x.maker); return have >= need ? '' : `It takes ${need} license ranks with ${mk?.short || mk?.name || x.maker}${others ? ', three for each of their core bonuses' : ''}. You have ${have}.`;
}
/** Why the pilot isn't licensed for something. */
export function licensed(p, x, list, LN) {
  if (gave(p, list, x.id)) return ''; const r = rankOf(x, list, LN); if (r === 0) return ''; if (r === null) return x.integrated ? `It’s built into the ${called(get(LN, 'frames', x.integrated)) || 'frame'} and can’t be mounted on another.` : x.exotic || has(x, 'Exotic Gear') ? 'Only a game master can give this.' : 'Its license isn’t in your books, so only a game master can give it.';
  const base = list === 'frames' ? baseId(x) : x.from, have = n0(p.licenses[base]); return have >= r ? '' : `It takes rank ${r} of the ${called(get(LN, 'frames', base)) || base} license.${have ? ` You have rank ${have}.` : ''}`;
}

// ------------------------------------------------------------------ the numbers
const SIZES = ['1/2', '1', '2', '3'];
/** On foot. why: { hp: [['From', n], ...] } */
export function pilotStats(p, LN) {
  const g = grit(p), worn = p.gear.map(x => entry(p, LN, 'pilotgear', x.ref)).find(x => x?.kind === 'armor'), v = s => (/grit/i.test(String(s)) ? n0(String(s).match(/\d+/)?.[0]) + g : n0(s)), pick = (k, base) => (worn?.[k] !== undefined ? v(worn[k]) : base), w = called(worn);
  const hp = 6 + g + v(worn?.hp); return { grit: g, attack: g, hp, left: Math.max(0, hp - p.lost), armor: pick('armor', 0), evasion: pick('evasion', 10), edef: pick('edef', 10), speed: pick('speed', 4), size: '1/2', worn, why: { hp: [['Everybody', 6], ['Grit', g], ...(v(worn?.hp) ? [[w, v(worn.hp)]] : [])] } };
}
/** Everything that changes a mech's numbers: its frame, core bonuses, systems that aren't broken, and talents. */
function sources(p, m, LN) { const f = entry(p, LN, 'frames', m.frame); return [...(f ? [[called(f), perksOf(f, 'frame')]] : []), ...p.cores.map(id => entry(p, LN, 'corebonuses', id)).filter(Boolean).map(x => [called(x), perksOf(x)]), ...keyed(m.systems.map(s => s.ref)).filter(([, key]) => !m.broken.includes(key)).map(([ref]) => entry(p, LN, 'systems', ref)).filter(x => x && !x.mod).map(x => [called(x), perksOf(x)]), ...autos(p, LN).filter(e => e.stat).map(e => [e.from, e.stat])]; }
/** Two of the same thing on one mech: 'pistol', then 'pistol:2'. used and broken are kept under these. */
const keyed = (refs, n = {}) => refs.map(r => { n[r] = (n[r] || 0) + 1; return [r, n[r] > 1 ? `${r}:${n[r]}` : r]; });

export function mechStats(p, mech, LN) {
  const m = freshMech(mech), f = entry(p, LN, 'frames', m.frame), g = grit(p), s = p.skills, half = k => Math.floor(n0(s[k]) / 2), why = {}, src = f ? sources(p, m, LN) : [], ex = m.extra || {};
  const add = (key, base, ...more) => { const l = [[called(f) || 'Frame', n0(base)], ...more, ...src.filter(([, k]) => k[key]).map(([w, k]) => [w, k[key]]), ...(n0(ex[key]) ? [['Added by hand', n0(ex[key])]] : [])].filter(([, n], i) => !i || n); why[key] = l; return l.reduce((a, [, n]) => a + n, 0); }; const v = f || {};
  const out = { frame: f, grit: g, attack: g, hp: add('hp', v.hp, ['Grit', g], ['Hull', 2 * n0(s.hull)]), armor: Math.min(4, add('armor', v.armor) - n0(ex.armor)) + n0(ex.armor), evasion: add('evasion', v.evasion, ['Agility', n0(s.agility)]), speed: add('speed', v.speed, ['Agility', half('agility')]), edef: add('edef', v.edef, ['Systems', n0(s.systems)]), tech: add('tech', v.techattack, ['Systems', n0(s.systems)]), sp: add('sp', v.sp, ['Grit', g], ['Systems', half('systems')]), heatcap: add('heatcap', v.heatcap, ['Engineering', n0(s.engineering)]), repcap: add('repcap', v.repcap, ['Hull', half('hull')]), save: add('save', v.save, ['Grit', g]), sensors: add('sensors', v.sensors), structure: 4, stress: 4 };
  const at = SIZES.indexOf(String(v.size ?? 1)), big = src.reduce((a, [, k]) => a + n0(k.size), 0); out.size = SIZES[Math.min(SIZES.length - 1, Math.max(0, at) + big)]; if (at < 0 && !big) out.size = String(v.size);
  out.limited = add('limited', 0, ['Engineering', half('engineering')]); why.limited = why.limited.filter(([, n]) => n); out.ai = 1 + src.reduce((a, [, k]) => a + n0(k.ai), 0); out.over = src.map(([, k]) => k.over).find(Boolean) || ''; out.cheap = src.some(([, k]) => k.cheap); out.whole = src.some(([, k]) => k.whole); out.immune = src.flatMap(([, k]) => k.immune || []);
  out.reach = src.flatMap(([w, k]) => (k.reach || []).map(r => ({ ...r, from: w }))); out.acc = Object.fromEntries(HASE.map(k => [k, src.reduce((a, [, y]) => a + n0(y.acc?.[k]), 0)])); out.spUsed = [...m.systems.map(x => entry(p, LN, 'systems', x.ref)), ...m.mounts.flatMap(t => (t.slots || []).flatMap(x => [entry(p, LN, 'weapons', x?.ref), entry(p, LN, 'systems', x?.mod)]))].reduce((a, x) => a + n0(x?.sp), 0); out.why = why;
  return out;
}

// ------------------------------------------------------------------ mounts
/** The mounts this mech should have: the frame's, and what core bonuses add. A stored mount says where it's from in `core` (the bonus's id). */
export function mountsFor(p, m, LN) {
  const f = entry(p, LN, 'frames', m.frame), out = arr(f?.mounts).map(type => ({ type, slots: [] })), own = out.length;
  for (const id of p.cores) { const k = perksOf(entry(p, LN, 'corebonuses', id)).mount; if (!k) continue; if (k.how === 'extra' && out.filter(t => t.type !== 'Integrated').length < k.under) out.push({ type: k.type, slots: [], core: id }); if (k.how === 'inside') out.push({ type: 'Integrated', takes: k.type, slots: [], core: id }); if (k.how === 'swap') { const i = (m.mounts || []).findIndex(t => t.core === id), at = i >= 0 && i < own ? i : -1; if (at >= 0) out[at] = { type: k.type, was: out[at].type, slots: [], core: id }; } }
  return out;
}
/** Puts what's stored into the mounts there should be. What no longer fits stays out: { mounts, lost: [names] }. */
export function refit(p, m, LN) {
  const want = mountsFor(p, m, LN), had = m.mounts || [], left = [...had], out = [], lost = []; const same = (a, b) => a.type === b.type && (a.core || '') === (b.core || '');
  for (const [i, w] of want.entries()) { let j = left.indexOf(had[i]); if (j < 0 || !same(had[i], w)) j = left.findIndex(x => same(x, w)); const x = j >= 0 ? left.splice(j, 1)[0] : null; out.push({ ...w, slots: (x?.slots || []).filter(s => s?.ref), ...(x?.steady ? { steady: true } : {}), ...(x?.brace ? { brace: true } : {}) }); }
  for (const x of left) for (const s of x.slots || []) if (s?.ref) lost.push(called(entry(p, LN, 'weapons', s.ref)) || s.ref);
  if (!out.some(t => t.slots.some(s => entry(p, LN, 'weapons', s.ref)?.mount === 'Superheavy'))) for (const t of out) delete t.brace; return { mounts: out, lost };
}
/** The places of a mount: for each, the sizes that fit now. */
export function slotsFor(t, sizeOf = () => '') {
  const a = sizeOf(t.slots?.[0]), b = sizeOf(t.slots?.[1]); switch (t.type) {
    case 'Main': return [['Main', 'Aux']]; case 'Heavy': return [['Heavy', 'Main', 'Aux', 'Superheavy']]; case 'Superheavy': return [['Superheavy']]; case 'Aux/Aux': return [['Aux'], ['Aux']]; case 'Aux': return [['Aux']];
    case 'Main/Aux': return b === 'Main' ? [['Aux'], ['Main', 'Aux']] : [['Main', 'Aux'], a === 'Main' ? ['Aux'] : ['Aux', 'Main']]; case 'Flex': return a === 'Main' ? [['Main', 'Aux']] : b ? [['Aux'], ['Aux']] : [['Main', 'Aux'], ['Aux']]; case 'Integrated': return [[t.takes || 'Aux']]; default: return [[t.type]]; }
}
const words = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} or ${l.at(-1)}`);
function fits(p, m, x, i, j = 0, LN) {
  const t = m.mounts[i]; if (!t) return 'There’s no such mount.'; if (t.brace) return 'This mount helps to carry the Superheavy weapon.'; const takes = slotsFor(t, s => entry(p, LN, 'weapons', s?.ref)?.mount)[j]; if (!takes) return 'This mount is full.'; if (!takes.includes(x.mount)) return `This mount takes ${words(takes.filter(w => w !== 'Superheavy' || t.type === 'Superheavy' || t.type === 'Heavy'))}. This weapon is ${x.mount || 'of no size'}.`;
  if (x.mount === 'Superheavy' && !braceFor(p, m, i, LN).length) return 'A Superheavy weapon needs a second mount with nothing on it, besides this one.'; return '';
}
/** Which mounts can help to carry a Superheavy weapon on mount i. On a Superheavy mount a Heavy mount has to be the one, if there is one. */
export function braceFor(p, m, i, LN) { const rest = m.mounts.map((t, j) => [t, j]).filter(([t, j]) => j !== i && t.type !== 'Integrated'), need = m.mounts[i]?.type === 'Superheavy' && rest.some(([t]) => t.type === 'Heavy') ? rest.filter(([t]) => t.type === 'Heavy') : rest; return need.filter(([t]) => t.brace || !(t.slots || []).some(s => s?.ref)).map(([, j]) => j); }
const kinds = x => bare(x?.type || ''), DOES = /(?:Choose|Pick) (?:a|one)\s+(?:weapon that is\s+)?(.*?)(?:\.|, as long|$)/i;
/** What a mod may go on, from its own words: "Choose one CQB weapon, Cannon, or Rifle". Empty: any weapon. */
export function modFor(x) { const s = bare(x?.effect).match(DOES)?.[1] || ''; return ['Melee', 'CQB', 'Rifle', 'Cannon', 'Launcher', 'Nexus'].filter(k => new RegExp(`\\b${k}\\b`, 'i').test(s)); }
function modFits(p, m, x, i, j = 0, LN) {
  const t = m.mounts[i], s = t?.slots?.[j], w = s && entry(p, LN, 'weapons', s.ref); if (!w) return 'There’s no weapon there.'; if (t.type === 'Integrated') return 'A weapon on an integrated mount can’t be modified.'; if (s.mod && s.mod !== x.id) return 'This weapon has a mod already.'; const ok = modFor(x); if (ok.length && !ok.includes(kinds(w))) return `It goes on: ${words(ok)}.`;
  const sizes = ['Auxiliary', 'Main', 'Heavy'].filter(k => new RegExp(`^(?:Choose|Pick) one [^.]*\\b${k}\\b[^.]*weapon`, 'i').test(bare(x.effect))); return sizes.length && !sizes.some(k => k.startsWith(w.mount)) ? `It goes on a weapon of this size: ${words(sizes)}.` : '';
}
/** Exotic gear that counts for the limit of two: what's aboard the mech, and exotic armor on the pilot. */
export const exotics = (p, m, LN) => [...m.mounts.flatMap(t => (t.slots || []).map(s => entry(p, LN, 'weapons', s?.ref))), ...m.mounts.flatMap(t => (t.slots || []).map(s => entry(p, LN, 'systems', s?.mod))), ...m.systems.map(s => entry(p, LN, 'systems', s.ref)), ...p.gear.map(g => entry(p, LN, 'pilotgear', g.ref)).filter(x => x?.kind === 'armor'), ...p.cores.map(c => entry(p, LN, 'corebonuses', c))].filter(x => x && (x.exotic || has(x, 'Exotic Gear')));

// ------------------------------------------------------------------ gear that talents bring
const SIZE = 'Superheavy|Heavy|Main|Aux(?:iliary)?', KNOWN = ['Unique', 'AI', 'Overkill', 'AP', 'Smart', 'Accurate', 'Inaccurate', 'Loading', 'Arcing', 'Seeking', 'Ordnance'];
/** Gear a talent gives, from its data. gear: { name, mount, type, tags, range, damage, free, cascade, choose: { type, damage, range }, optional }, text: the ranks whose words belong to it. */
function gearOf(p, t) {
  return autos(p, { by: { talents: { [t.id]: t } } }).filter(e => e.gear && e.t === t.id && !(e.optional && p.tal?.[`${e.key}:c-off`])).map(e => { const own = k => p.tal?.[`${e.key}:c-${k}`], r = (e.choose?.range || []).find(o => o.join(' ') === own('range')), d = own('damage');
    return { id: `t-${t.id}`, name: e.gear, page: t.page, src: t.src, talent: t.id, rank: e.text?.[0] ?? e.r, mount: e.mount || '', type: own('type') || e.type || '', sp: 0, tags: e.tags || [], effect: (e.text || [e.r]).filter(n => n <= n0(p.talents[t.id])).map(n => t[`rank${n}`]).filter(Boolean).join('\n\n'), free: !!e.free, ...(e.cascade === undefined ? {} : { cascade: e.cascade }), ...(e.damage ? { damage: d ? [[e.damage[0][0], d]] : e.damage } : {}), ...(e.mount ? { range: r ? [r] : e.range || [] } : {}), ...(e.choose ? { choose: e.choose } : {}) }; });
}
/** For talents without data: a talent's text often hands over a weapon or system: a bold name, and under it a line that says what it is. Later ranks replace or change it. */
export function talentGear(p, LN) {
  const out = []; for (const [id, rank] of Object.entries(p.talents)) { const t = entry(p, LN, 'talents', id); if (!t) continue; if (Array.isArray(t.auto)) { out.push(...gearOf(p, t)); continue; } let last = null;
    for (let r = 1; r <= Math.min(3, n0(rank)); r++) { const raw = String(t[`rank${r}`] || ''), b = bare(raw);
      for (const m of raw.matchAll(/(?:^|\n)\*\*([^*\n:]+)\*\*\n([^\n]+)((?:\n(?!\*\*[^*\n:]+\*\*\n)[^\n]*)*)/g)) { const line = bare(m[2]), rest = bare(m[3]), gun = line.match(new RegExp(`^(${SIZE})\\b[^,]*`)); if (!gun && !/\b0 SP\b/.test(line)) continue;
        const lim = line.match(/Limited \[?(\d*d\d+(?:\+\d+)?|\d+)\]?/), dmg = `${line}\n${rest}`.match(/damage:? (\d*d?\d+(?:\+\d+)?) (\w+(?:, \w+)*(?: or \w+)?)/i), rng = [...`${line}\n${rest}`.matchAll(/\b(Range|Threat|Line|Cone|Blast|Burst) (\d+)/g)].map(x => [x[1], n0(x[2])]).filter(([k], i, l) => l.findIndex(z => z[0] === k) === i), type = ['Melee', 'CQB', 'Rifle', 'Cannon', 'Launcher', 'Nexus'].filter(k => gun && !/[(]/.test(gun[0]) && gun[0].includes(k));
        const x = { id: `t-${id}`, name: m[1].trim(), page: t.page, src: t.src, talent: id, rank: r, mount: gun ? (/^Aux/.test(gun[1]) ? 'Aux' : gun[1]) : '', type: type.length === 1 ? type[0] : '', sp: 0, tags: [...KNOWN.filter(k => new RegExp(`(^|[ ,])${k}($|,)`).test(line)), ...(lim ? [['Limited', /d/.test(lim[1]) ? lim[1] : n0(lim[1])]] : [])], effect: raw, free: /isn.t counted/.test(b), ...(dmg ? { damage: [[dmg[1], dmg[2].replace(/, /g, ' or ')]] } : {}), ...(rng.length && gun ? { range: /either/.test(rest) ? [] : rng } : {}) };
        if (last && !gun) out.splice(out.indexOf(last), 1); out.push(last = x); }
      if (last && last.rank < r) { const l = b.match(/Limited \[?(\d*d\d+(?:\+\d+)?|\d+)\]?/), d = b.match(/damage it deals is (\d*d\d+(?:\+\d+)?)/); if (l && last.tags.some(q => tagName(q) === 'Limited') && /from now on/i.test(b)) last.tags = last.tags.map(q => (tagName(q) === 'Limited' ? ['Limited', /d/.test(l[1]) ? l[1] : n0(l[1])] : q)); if (d && last.damage) last.damage = [[d[1], last.damage[0][1]]]; last.effect += `\n\n${raw}`; } } }
  return out;
}

// ------------------------------------------------------------------ everything aboard
/** What a mod gives its weapon: tags its words name ("gets Smart and Seeking"), more Range or Threat. Only what's always on. */
export function modGives(x) { const s = String(x?.effect || '').split('\n\n').slice(0, 1).join(' ').split(/(?<=[.!?])\s+/).filter(l => !/^(?:When|If|Whenever|You can|In exchange|1\/)/.test(bare(l))), tags = s.filter(l => /\b(?:gets|gains|added)\b/.test(l)).flatMap(l => [...l.matchAll(/\[\[tg:([a-z-]+)(?:\|([^\]]+))?\]\]/g)].map(m => { const w = m[2] || cap1(m[1].replace(/-/g, ' ')), n = w.match(/^(.*?) \+?(\d+)$/); return n ? [n[1], n0(n[2])] : m[1] === 'ap' ? 'AP' : w; })), r = bare(s.join(' ')).match(/(Range|Threat) goes up by (\d+)/); return { tags, reach: r ? [r[1], n0(r[2])] : null }; }
const stack = (tags, more) => { const out = [...tags]; for (const t of more) { const i = out.findIndex(o => tagName(o) === tagName(t)); if (i < 0) out.push(t); else if (Array.isArray(t) && Array.isArray(out[i]) && tagName(t) === 'Knockback') out[i] = [out[i][0], n0(out[i][1]) + n0(t[1])]; } return out; };
/**
 * Weapons and systems aboard: { key, ref, x, name, kind: 'weapon'|'system', from: 'mount'|'system'|'frame'|'talent', at: [mount, slot], mod, tags, range, damage, profiles, most (uses, or 0), used, left, dice, broken, unloaded, ai, acc, extra }
 * notes: what talents change about it, in words. most counts Engineering and what else gives charges. dice: uses that are rolled on every Full Repair (m.rolled[key]).
 */
export function kit(p, mech, LN) {
  const m = freshMech(mech), f = entry(p, LN, 'frames', m.frame), st = { ...mechStats(p, m, LN), tal: autos(p, LN).filter(e => e.kit) }, out = [], n = {}, put = (ref, x, o) => { const [, key] = keyed([ref], n)[0]; out.push(dress(p, m, st, { key, ref, x, name: called(x) || cap1(String(ref).replace(/-/g, ' ')), ...o }, LN)); };
  m.mounts.forEach((t, i) => (t.slots || []).forEach((s, j) => { if (s?.ref) put(s.ref, entry(p, LN, 'weapons', s.ref), { kind: 'weapon', from: 'mount', at: [i, j], mod: entry(p, LN, 'systems', s.mod), steady: !!t.steady, chosen: !!s.chosen, built: t.type === 'Integrated' }); }));
  for (const w of LN.weapons || []) if (f && w.integrated === f.id) put(w.id, w, { kind: 'weapon', from: 'frame' });
  const pas = f?.core?.passive; if (pas && tagOf(pas, 'Limited')) put(`${f.id}-core`, { ...pas, id: `${f.id}-core`, name: pas.name || f.core.name, effect: f['core-passive'], page: f.page, src: f.src }, { kind: 'system', from: 'frame' });
  for (const s of m.systems) put(s.ref, entry(p, LN, 'systems', s.ref), { kind: 'system', from: 'system', id: s.id }); for (const x of talentGear(p, LN)) put(x.id, x, { kind: x.mount ? 'weapon' : 'system', from: 'talent' }); return out;
}
/** Tags a talent gives: a number goes up to theirs, it isn't added. */
const most1 = (tags, more) => { const out = [...tags]; for (const t of more) { const i = out.findIndex(o => tagName(o) === tagName(t)); if (i < 0) out.push(t); else if (Array.isArray(t)) out[i] = [tagName(t), Math.max(n0(t[1]), n0(tagNum(out[i])))]; } return out; };
const melee = x => (x?.type ? /melee/i.test(x.type) : (x?.range || []).every(([k]) => k === 'Threat'));
function dress(p, m, st, k, LN) {
  const x = k.x || {}, near = melee(x), more = st.tal.filter(e => meant(e.when, { ...k, near }) && (!e.when?.picked || picked(p, e.t, e.when.picked))), give = k.mod ? modGives(k.mod) : { tags: [], reach: null }, energy = d => d.some(([, t]) => /energy/i.test(t)), far = (range, dmg) => { const r = (range || []).map(([a, b]) => [a, b]); for (const w of [...st.reach, ...(give.reach ? [{ who: near ? 'melee' : 'ranged', stat: give.reach[0], n: give.reach[1] }] : [])]) { if ((w.who === 'melee') !== near || (w.type && !(dmg || []).some(([, t]) => new RegExp(w.type, 'i').test(t)))) continue; const i = r.findIndex(([a]) => a === w.stat); if (i >= 0 && Number.isFinite(Number(r[i][1]))) r[i][1] = n0(r[i][1]) + w.n; } return r; };
  const prof = o => ({ name: o.name, tags: most1(stack(o.tags || [], give.tags), more.flatMap(e => e.kit.tags || [])), range: k.kind === 'weapon' ? far(o.range, o.damage || x.damage) : o.range, damage: o.damage || x.damage || [] }), one = prof(x), lim = tagNum([...(x.tags || []), ...(x.profiles || []).flatMap(o => o.tags || [])].find(t => tagName(t) === 'Limited')), rolled = /d/.test(String(lim ?? '')), base = rolled ? n0(m.rolled?.[k.key]) : n0(lim), most = lim === undefined ? ((x.actions || []).some(o => o.freq === '1/mission') ? 1 : 0) : rolled && !base ? 0 : base + st.limited, used = Math.min(most, n0(m.used[k.key]));
  const pick = p.cores.map(c => entry(p, LN, 'corebonuses', c)).map(c => perksOf(c).choose).filter(Boolean);
  const notes = more.map(e => ({ from: e.from, words: [e.kit.hp ? join((x.deploy || []).map(d => `${d.name} ${n0(d.hp) + e.kit.hp} HP`)) || `+${e.kit.hp} HP` : '', e.kit.say || '', ...(e.kit.tags || []).map(tagWords)].filter(Boolean).join(', ') }));
  return { ...k, ...one, name: k.name, notes, tagsPrinted: x.tags || [], profiles: (x.profiles || []).map(prof), near, most, used, left: Math.max(0, most - used), dice: rolled ? String(lim) : '', broken: m.broken.includes(k.key), unloaded: !!m.used[`${k.key}:load`], ai: (x.tags || []).some(t => tagName(t) === 'AI') && !x.free, energy: energy(one.damage), acc: k.steady ? pick.find(c => c.what === 'mount')?.acc || 0 : 0, extra: k.chosen ? pick.find(c => c.what === 'weapon')?.dice || '' : '' };
}

// ------------------------------------------------------------------ what's open, what's wrong
/** [{ step, text, bad, mech? }]. bad: against the rules; else only still to do. step: background triggers skills talents licenses cores gear mech name */
export function problems(p0, LN) {
  const p = fresh(p0), out = [], say = (step, text, bad = false, more = {}) => out.push({ step, text, bad, ...more }), o = openPoints(p, LN), pts = (step, n, one, many, over) => { if (n > 0) say(step, `${n} ${n === 1 ? one : many} left to choose.`); if (n < 0) say(step, `${-n} ${-n === 1 ? one : many} too many${over || ''}.`, true); };
  if (!p.background) say('background', 'No background yet.'); pts('triggers', o.triggers / 2, 'step of +2 for your triggers', 'steps of +2 for your triggers'); for (const [k, v] of Object.entries(p.triggers)) if (v > MOST || v % 2) say('triggers', `${triggerName(k, LN)} is +${v}: a trigger is +2, +4 or +6.`, true);
  if (!p.ll) for (const [k, v] of Object.entries(p.triggers)) if (v > 2) say('triggers', `${triggerName(k, LN)}: a new pilot’s triggers start at +2.`, true); pts('skills', o.hase, 'mech skill point', 'mech skill points');
  pts('talents', o.talents, 'talent rank', 'talent ranks'); for (const [k, v] of Object.entries(p.talents)) { const t = get(LN, 'talents', k); if (v > 3) say('talents', `${called(t) || k} has only three ranks.`, true); if (!p.ll && v > 1) say('talents', `${called(t) || k}: a new pilot starts with three different talents at rank 1.`, true); if (!t && LN.talents?.length) say('talents', `A talent (${k}) isn’t in your books.`, true); }
  pts('licenses', o.license, 'license rank', 'license ranks'); for (const [k, v] of Object.entries(p.licenses)) if (v > 3) say('licenses', `The ${called(get(LN, 'frames', k)) || k} license has only three ranks.`, true);
  pts('cores', o.core, 'core bonus', 'core bonuses'); for (const id of p.cores) { const x = entry(p, LN, 'corebonuses', id), r = x && !gave(p, 'corebonuses', id) ? (x.exotic ? 'Only a game master can give this.' : coreShort(p, x, LN)) : ''; if (r) say('cores', `${called(x)}: ${r}`, true); }
  const worn = p.gear.map(g => entry(p, LN, 'pilotgear', g.ref)).filter(Boolean); for (const [k, most, w] of [['armor', 1, 'suit of armor'], ['weapon', 2, 'weapons'], ['gear', 3, 'other things']]) { const n = worn.filter(x => x.kind === k).length; if (n > most) say('gear', `${n} of ${most} ${w}: that’s too many.`, true); } if (!worn.length) say('gear', 'No pilot gear yet: one suit of armor, two weapons and three other things at most.');
  for (const x of worn) if ((x.exotic || has(x, 'Exotic Gear')) && !gave(p, 'pilotgear', x.id)) say('gear', `${x.name}: only a game master can give this.`, true);
  if (!p.mechs.length) say('mech', 'No mech yet.'); for (const m of p.mechs) out.push(...mechProblems(p, m, LN)); const bases = {}; for (const m of p.mechs) { const f = entry(p, LN, 'frames', m.frame); if (f?.license && (bases[baseId(f)] ??= f.id) !== f.id) say('mech', `${called(f)}: with one license you use either the frame itself or one variant of it. You can swap them when your license level goes up.`, true, { mech: m.id }); }
  if (!p.callsign.trim()) say('name', 'No callsign yet.'); if (!p.name.trim()) say('name', 'No name yet.'); return out;
}
export function mechProblems(p, m0, LN) {
  const m = freshMech(m0), out = [], say = (text, bad = false) => out.push({ step: 'mech', text, bad, mech: m.id }), f = entry(p, LN, 'frames', m.frame); if (!f) { say(m.frame ? 'Its frame isn’t in your books.' : 'Choose a frame.', !!m.frame && !!LN.frames?.length); return out; }
  const lic = licensed(p, f, 'frames', LN); if (lic) say(`${f.name}: ${lic}`, true); const st = mechStats(p, m, LN), want = mountsFor(p, m, LN), all = kit(p, m, LN), mine = all.filter(k => k.from === 'mount' || k.from === 'system');
  for (const id of p.cores) { const x = entry(p, LN, 'corebonuses', id), k = perksOf(x); if (k.mount && k.mount.how !== 'swap' && want.every(t => t.core !== id)) say(`${called(x)} does nothing on this mech: it has enough mounts already.`); if (k.mount?.how === 'swap' && !m.mounts.some(t => t.core === id) && m.mounts.some(t => !t.core && t.type !== k.mount.type)) say(`${called(x)}: choose the mount to change.`); if (k.choose?.what === 'mount' && !m.mounts.some(t => t.steady)) say(`${called(x)}: choose a mount.`); if (k.choose?.what === 'weapon' && !m.mounts.some(t => (t.slots || []).some(s => s?.chosen))) say(`${called(x)}: choose a weapon.`); }
  if (JSON.stringify(m.mounts.map(t => t.type).sort()) !== JSON.stringify(want.map(t => t.type).sort())) { if (m.mounts.some(t => (t.slots || []).length)) say('Its mounts have changed. Look them over.', true); else say(`${want.length} ${want.length === 1 ? 'mount' : 'mounts'} without a weapon.`); } else { const none = m.mounts.filter(t => !t.brace && !(t.slots || []).some(s => s?.ref)).length; if (none) say(`${none} ${none === 1 ? 'mount' : 'mounts'} without a weapon.`); }
  m.mounts.forEach((t, i) => { const size = s => entry(p, LN, 'weapons', s?.ref)?.mount, places = slotsFor(t, size); (t.slots || []).forEach((s, j) => { if (!s?.ref) return; const w = entry(p, LN, 'weapons', s.ref), mod = entry(p, LN, 'systems', s.mod); if (!w) return; if (t.brace) say(`${w.name}: its mount helps to carry the Superheavy weapon.`, true); else if (!places[j]?.includes(w.mount)) say(`${w.name} (${w.mount}) doesn’t fit on a ${t.type} mount there.`, true); if (w.mount === 'Superheavy' && !m.mounts.some((b, z) => z !== i && b.brace && !(b.slots || []).some(q => q?.ref))) say(`${w.name}: a Superheavy weapon needs a second mount besides its own.`, true); if (s.mod && mod) { const r = modFits(p, m, mod, i, j, LN); if (r) say(`${mod.name}: ${r}`, true); } }); });
  for (const k of mine) for (const [x, list] of [[k.x, k.kind === 'weapon' ? 'weapons' : 'systems'], [k.mod, 'systems']]) { if (!x) continue; const r = licensed(p, x, list, LN); if (r) say(`${x.name}: ${r}`, true); }
  for (const s of m.systems) { const x = entry(p, LN, 'systems', s.ref); if (x?.mod) say(`${x.name} is a mod: put it on a weapon.`, true); } const n = {}; for (const k of mine) for (const x of [k.x, k.mod]) if (x) n[x.id] = [(n[x.id]?.[0] || 0) + 1, x]; for (const [c, x] of Object.values(n)) if (c > 1 && has(x, 'Unique')) say(`${x.name} is Unique: a mech holds only one.`, true);
  if (st.spUsed > st.sp) say(`${st.spUsed} SP used, and there are only ${st.sp}.`, true); else if (st.spUsed < st.sp) say(`${st.sp - st.spUsed} SP left.`); const ais = all.filter(k => k.ai); if (ais.length > st.ai) say(`Too many AIs: ${join(ais.map(k => k.name))}. ${st.ai === 1 ? 'A mech holds one' : `This one holds ${st.ai}`}.`, true); const ex = exotics(p, m, LN); if (ex.length > 2) say(`Too much exotic gear: ${join(ex.map(called))}. Two pieces at most.`, true); return out;
}

// ------------------------------------------------------------------ levels: up, and the one thing you may change about before
export const MARK = 'level', keep = p => JSON.parse(JSON.stringify({ skills: p.skills, triggers: p.triggers, talents: p.talents, licenses: p.licenses, cores: p.cores }));
/** What the pilot had when this level began: { ll, was, swapped }. It sits in the log, so it travels like everything else. null: nothing's fixed yet. */
export const levelMark = p => p.log.find(l => l.id === MARK) || null;
/** The choices up to now are settled. Called when a pilot is finished. */
export const settle = (p, when) => ({ ...p, log: [...p.log.filter(l => l.id !== MARK), { id: MARK, when, text: `License level ${p.ll}`, ll: p.ll, was: keep(p), swapped: false }] });
export const levelUp = (p, when) => (p.ll >= 12 ? p : settle({ ...p, ll: p.ll + 1 }, when));
/** Back to before the last level up, choices and all. */
export function levelBack(p, when) { const l = levelMark(p); if (!l || !p.ll) return p; return settle({ ...p, ...JSON.parse(JSON.stringify(l.was)), ll: p.ll - 1 }, when); }
/** What can't be taken back: chosen before this level. field: 'talents', id. How many ranks are settled. */
export function settled(p, field, id) { const l = levelMark(p); if (!l) return 0; return field === 'cores' ? (l.was.cores.includes(id) ? 1 : 0) : n0(l.was[field]?.[id]); }
/** All ranks of one talent or license to another, or one core bonus for another: once per level. '' and a new pilot, or the reason. { p, why } */
export function reassign(p, field, from, to, LN) {
  const l = levelMark(p); if (l?.swapped) return { p, why: 'You have already changed one thing at this level.' }; if (from === to) return { p, why: 'That’s the same one.' }; const q = JSON.parse(JSON.stringify(p)), mark = q.log.find(x => x.id === MARK);
  if (field === 'cores') { q.cores = q.cores.filter(c => c !== from); const why = canTake('corebonuses', q, to, LN); if (why) return { p, why }; q.cores = p.cores.map(c => (c === from ? to : c)); if (mark) mark.was.cores = mark.was.cores.map(c => (c === from ? to : c)); }
  else { const n = n0(q[field][from]); if (!n) return { p, why: 'You have no ranks in it.' }; if (n0(q[field][to]) + n > 3) return { p, why: `All ranks move together, and that would make ${n0(q[field][to]) + n}. Three is the most.` }; for (const o of [q, mark?.was].filter(Boolean)) { const r = n0(o[field][from]); delete o[field][from]; if (r) o[field][to] = n0(o[field][to]) + r; } }
  if (mark) mark.swapped = true; return { p: q, why: '' };
}

// ------------------------------------------------------------------ the rest, chosen by dice
const one = (l, rnd) => l[Math.floor(rnd() * l.length)];
/** Fills in whatever is still open, by the rules. only: a list of steps. What's chosen stays. */
export function fill(p0, LN, { rnd = Math.random, only, id = () => `n${Math.floor(rnd() * 1e9)}` } = {}) {
  const p = JSON.parse(JSON.stringify(fresh(p0))), want = s => !only || only.includes(s), some = l => (l || []).filter(x => !x.game && !x.hid && !x.exotic), more = (list, kind, take, prefer = () => false, skip = () => false) => { for (let i = 0; i < 60; i++) { const ok = list.filter(x => !canTake(kind, p, x.id ?? x, LN) && !skip(x)); if (!ok.length) return; const good = ok.filter(prefer); take(one(good.length && rnd() < .75 ? good : ok, rnd)); } };
  if (want('background') && !p.background) p.background = one(some(LN.backgrounds).filter(b => b.for !== 'commander'), rnd)?.id || '';
  if (want('triggers')) more(some(LN.triggers), 'triggers', x => { p.triggers[x.id] = n0(p.triggers[x.id]) + 2; }); if (want('skills')) more(HASE, 'skills', k => { p.skills[k] += 1; }, k => p.skills[k] > 0);
  if (want('talents')) more(some(LN.talents), 'talents', x => { p.talents[x.id] = n0(p.talents[x.id]) + 1; }, x => p.talents[x.id]); if (want('licenses')) more(licensesOf(LN).filter(x => !x.hid), 'licenses', x => { p.licenses[x.id] = n0(p.licenses[x.id]) + 1; }, x => p.licenses[x.id]);
  const fr = entry(p, LN, 'frames', (p.mechs.find(m => m.id === p.mech) || p.mechs[0])?.frame), idle = x => { const k = perksOf(x).mount; return k?.how === 'extra' && !mountsFor({ ...p, cores: [...p.cores, x.id] }, { frame: fr?.id }, LN).some(t => t.core === x.id); };
  if (want('cores')) more(some(LN.corebonuses), 'corebonuses', x => { p.cores.push(x.id); }, undefined, idle);
  if (want('gear')) for (const [k, n] of [['armor', 1], ['weapon', 2], ['gear', 3]]) for (let i = p.gear.filter(g => entry(p, LN, 'pilotgear', g.ref)?.kind === k).length; i < n; i++) { const x = one(some(LN.pilotgear).filter(y => y.kind === k && !p.gear.some(g => g.ref === y.id) && !canTake('pilotgear', p, y, LN)), rnd); if (x) p.gear.push({ id: id(), list: 'pilotgear', ref: x.id }); }
  if (want('mech')) { if (!p.mechs.length) { const f = one(some(LN.frames).filter(x => !canTake('frames', p, x, LN)), rnd); if (f) { p.mechs.push(freshMech({ id: id(), name: '', frame: f.id })); p.mech = p.mechs[0].id; } } p.mechs = p.mechs.map((m, i) => ((p.mech ? m.id === p.mech : !i) ? fillMech(p, m, LN, rnd, id) : m)); } return p;
}
export function fillMech(p, m0, LN, rnd = Math.random, id = () => `n${Math.floor(rnd() * 1e9)}`) {
  let m = freshMech(JSON.parse(JSON.stringify(m0))); for (const c of p.cores) { const k = perksOf(entry(p, LN, 'corebonuses', c)).mount; if (k?.how === 'swap' && !m.mounts.some(t => t.core === c)) { m.mounts = refit(p, m, LN).mounts; const i = m.mounts.findIndex(t => !t.core && t.type !== k.type); if (i >= 0) m.mounts[i] = { type: k.type, slots: [], core: c }; } } m.mounts = refit(p, m, LN).mounts;
  for (const i of m.mounts.map((t, z) => z).sort((a, b) => (m.mounts[b].type === 'Superheavy') - (m.mounts[a].type === 'Superheavy'))) for (let j = 0; j < 2; j++) { const t = m.mounts[i]; if (t.brace || t.slots[j]) continue; const ok = (LN.weapons || []).filter(w => !w.hid && !canTake('weapons', p, w, LN, { mech: m, mount: i, slot: j })), big = { Superheavy: 0, Heavy: 3, Main: 2, Aux: 1 }, top = Math.max(...ok.map(w => big[w.mount] || 0)), l = ok.filter(w => t.type === 'Superheavy' || (big[w.mount] || 0) === top); if (!l.length) continue; const w = one(l, rnd); t.slots[j] = { ref: w.id }; if (w.mount === 'Superheavy') { const b = braceFor(p, m, i, LN)[0]; if (b !== undefined) m.mounts[b].brace = true; } }
  for (let i = 0; i < 40; i++) { const ok = (LN.systems || []).filter(s => !s.hid && !s.mod && n0(s.sp) > 0 && !m.systems.some(y => y.ref === s.id) && !canTake('systems', p, s, LN, { mech: m })); if (!ok.length) break; m.systems.push({ id: id(), ref: one(ok, rnd).id }); }
  for (const c of p.cores) { const k = perksOf(entry(p, LN, 'corebonuses', c)).choose; if (k?.what === 'mount' && !m.mounts.some(t => t.steady)) { const t = m.mounts.find(y => y.slots.length); if (t) t.steady = true; } if (k?.what === 'weapon' && !m.mounts.some(t => t.slots.some(s => s.chosen))) { const s = m.mounts.flatMap(t => t.slots).find(y => y?.ref); if (s) s.chosen = true; } } return m;
}
