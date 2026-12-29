// The library's words and pieces: what every list is called, how its entries are put on a page, and what uses what. No page and no DOM here.
// ref.js draws the pages, reflist.js the lists, refroll.js rolls on tables, gear.js the frames, enemies.js the stat blocks.
// A new field in the packs: a line in FACTS (short) or PROSE (long). A field nobody planned for still shows, under its own name (rest).
import { esc } from '../../js/shared/text.js';
import { LN, LISTS, LINK, brief as cut, get, href, inline, linkTo, md, nameOf, pageTag, plain, plural, signed, slug, sourceTag } from './data.js';
import { kv } from './look.js';
/** The start of a text for a list: without its headings and list marks. */
const brief = (t, n) => cut(String(t || '').replace(/^#+ .*$/gm, '').replace(/^\s*(?:[-*]|\d+\.) /gm, ''), n).replace(/[.,:;]+…$/, '…');

const arr = v => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]), cap = s => s.charAt(0).toUpperCase() + s.slice(1);
export const pretty = s => { const t = String(s); return /^[a-z0-9]+([-_][a-z0-9]+)*$/.test(t) ? cap(t.replace(/[-_]/g, ' ')) : /^[a-z]+([A-Z][a-z]+)+$/.test(t) ? cap(t.replace(/([A-Z])/g, ' $1').toLowerCase()) : t; };
/** Things of the fleet game carry this mark; factions and places from that book are part of the setting like any other. */
export const isFleet = x => x?.game === 'battlegroup';
const join = (l, last = 'and') => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${last} ${l.at(-1)}`);

// ------------------------------------------------------------------ the lists
const ACT = { quick: 'Quick action', full: 'Full action', reaction: 'Reaction', protocol: 'Protocol', free: 'Free action', move: 'Movement', tech: 'Tech action', invade: 'Invasion option', downtime: 'Downtime action', pilot: 'Pilot on foot', narrative: 'Narrative action', ship: 'Fleet action' };
export const actWord = k => ACT[k] || cap(String(k || ''));
const POWER = { power: 'Bond power', veteran: 'Veteran power', boon: 'Boon', master: 'Master power' }, OF = { pilot: 'Pilot', mech: 'Mech', ship: 'Ship' };
export const makerName = id => { const m = get('makers', id); return m ? nameOf(m) : id ? pretty(id) : ''; };
const makerShort = id => get('makers', id)?.short || makerName(id), inTheBook = x => [LN.books.findIndex(b => b.id === x.src), x.order ?? 0, x.page ?? 0];
/** 6000 before Union comes before 5016 after it. */
export const yearOf = w => { const m = String(w ?? '').match(/\d+/); return m ? (/\dbu|before/i.test(w) ? -m[0] : +m[0]) : 1e6; };
const book = { key: 'src', label: 'Book', of: x => [x.src], word: id => LN.books.find(b => b.id === id)?.name || id };
const maker = { key: 'maker', label: 'Manufacturer', of: x => arr(x.maker), word: makerName }, kind = (label = 'Kind', word = v => cap(String(v))) => ({ key: 'kind', label, of: x => arr(x.kind), word });
const tag = { key: 'tag', label: 'Tag', of: x => tagNames(x) }, num = v => String(v);
const RULES = ['Start here', 'Pilots and mechs', 'Missions and downtime', 'Mech combat', 'Gear rules', 'Running the game', 'Solo play', 'Battlegroup: playing', 'Battlegroup: running', 'History', 'Union and its neighbors', 'Life in the galaxy', 'Long Rim', 'Karrakin history', 'Karrakin Trade Baronies', 'Fiction'];
const SIZES = ['Aux', 'Main', 'Heavy', 'Superheavy', 'Drone'];
/** name, one: in the plural and of one; what: a line for who has never seen it; sky; line: under the name in a list; kind: under the title of its page;
    by and groups: headings in the list, and their order; sort: other than by name; filters: { key, label, of(x) => values, word(v) } */
export const INFO = {
  rules: { name: 'Rules', one: 'Rule', what: 'The rules and the background, in the order the books tell them.', by: x => x.group, groups: RULES, sort: inTheBook, kind: x => esc(x.group || ''), filters: [{ key: 'group', label: 'Part', of: x => arr(x.group) }] },
  tables: { name: 'Tables', one: 'Table', what: 'Everything to roll or draw on, and the overviews.', by: x => x.group || 'Other tables', groups: RULES, kind: x => esc(['Table', x.group].filter(Boolean).join(', ')), line: x => [x.dice ? `Roll ${esc(x.dice)}` : x.draw ? `Draw a card: ${esc(x.draw)}` : 'An overview', plural((x.rows || []).length, 'row')].join(', '), filters: [{ key: 'group', label: 'Part', of: x => arr(x.group) }, { key: 'use', label: 'Use', of: x => [x.dice ? 'Roll dice' : x.draw ? 'Draw a card' : 'Overview'] }] },
  actions: { name: 'Actions', one: 'Action', what: 'What a pilot, a mech or a ship can do.', by: x => actWord(x.kind), groups: Object.values(ACT), kind: x => esc(actWord(x.kind)), filters: [kind('Kind', actWord)] },
  statuses: { name: 'Statuses and conditions', one: 'Status', what: 'What each one does to whoever has it.', by: x => (x.kind === 'condition' ? 'Conditions' : 'Statuses'), kind: x => cap(x.kind || ''), filters: [kind()] },
  tags: { name: 'Tags', one: 'Tag', what: 'The words on weapons, systems and enemies, explained.', kind: () => 'Tag' },
  stats: { name: 'Statistics', one: 'Statistic', what: 'Every number on the sheet, and how to work it out.', by: x => OF[x.of], groups: ['Pilot', 'Mech', 'Ship'], kind: x => `${OF[x.of] || ''} statistic`, filters: [{ key: 'of', label: 'Of', of: x => arr(x.of), word: v => OF[v] || v }] },
  skills: { name: 'Mech skills', one: 'Mech skill', what: 'Hull, Agility, Systems and Engineering.', sort: () => [0], kind: () => 'Mech skill' },
  levels: { name: 'License levels', one: 'License level', what: 'What a pilot has at each level.', sort: x => [x.ll], kind: () => 'License level', line: x => `Grit ${x.grit}, ${plural(x.license, 'license point')}, ${plural(x.talents, 'talent point')}, ${plural(x.core, 'core bonus', 'core bonuses')}` },
  sitreps: { name: 'Sitreps', one: 'Sitrep', what: 'What a fight is about, and who wins it.', kind: () => 'Sitrep', line: x => [x.complexity && `${esc(x.complexity)} complexity`, x.rounds && plural(x.rounds, 'round')].filter(Boolean).join(', ') || esc(brief(x.text, 110)), filters: [{ key: 'complexity', label: 'Complexity', of: x => arr(x.complexity) }, { key: 'rounds', label: 'Rounds', of: x => arr(x.rounds).map(num) }] },
  objectives: { name: 'Bonus objectives', one: 'Bonus objective', what: 'Something extra to win in a fight.', kind: () => 'Bonus objective' },
  environments: { name: 'Environments', one: 'Environment', what: 'Places that make a fight harder.', by: x => x.kind || '', kind: x => esc(x.kind || 'Environment'), filters: [kind()] },
  reserves: { name: 'Reserves', one: 'Reserve', what: 'Help and supplies to bring along on a mission.', by: x => x.kind, sort: x => [LN.books.findIndex(b => b.id === x.src), x.n ?? (parseInt(x.roll, 10) || 99)], kind: x => (x.kind === 'Numbered list' ? 'Reserve' : `Reserve: ${esc(x.kind || '')}`), filters: [kind()] },
  backgrounds: { name: 'Backgrounds', one: 'Background', what: 'Who a pilot was before the mech.', kind: x => (x.for === 'commander' ? 'Background for a commander' : 'Background for a pilot') },
  triggers: { name: 'Pilot triggers', one: 'Pilot trigger', what: 'What a pilot is good at outside the mech.', kind: () => 'Pilot trigger' },
  talents: { name: 'Talents', one: 'Talent', what: 'A way of fighting, in three ranks.', kind: () => 'Talent in three ranks', line: x => esc((x.ranks || []).map(r => r.name).join(', ')) },
  pilotgear: { name: 'Pilot gear', one: 'Pilot gear', what: 'Weapons, armor and tools for a pilot on foot.', by: x => ({ weapon: 'Weapons', armor: 'Armor' })[x.kind] || 'Gear', groups: ['Weapons', 'Armor', 'Gear'], kind: x => ({ weapon: 'Pilot weapon', armor: 'Pilot armor' })[x.kind] || 'Pilot gear', line: x => esc(gunWords(x)) || esc(brief(x.effect || x.flavor, 110)), filters: [kind(), tag] },
  bonds: { name: 'Bonds', one: 'Bond', what: 'What drives a pilot, and the powers it gives.', kind: () => 'Bond' },
  powers: { name: 'Bond powers', one: 'Bond power', what: 'All powers of all bonds.', by: x => nameOf(get('bonds', x.bond)) || pretty(x.bond), kind: x => `${POWER[x.kind] || ''} of ${linkTo('bonds', x.bond)}`, filters: [{ key: 'bond', label: 'Bond', of: x => arr(x.bond), word: v => nameOf(get('bonds', v)) || pretty(v) }, kind('Kind', v => POWER[v] || v)] },
  burdens: { name: 'Burdens', one: 'Burden', what: 'What weighs on a pilot, and its clock.', kind: x => ({ example: 'An example of a burden' })[x.kind] || 'Burden' },
  frames: { name: 'Frames', one: 'Frame', what: 'Every mech, with its license.', sky: 'gear', by: x => makerName(x.maker), kind: x => `${esc((x.role || []).join(' and '))} by ${linkTo('makers', x.maker)}`, line: x => esc([(x.role || []).join(', '), `Size ${x.size}`, `${x.hp} HP`].filter(Boolean).join(', ')), filters: [maker, { key: 'role', label: 'Role', of: x => arr(x.role) }, { key: 'size', label: 'Size', of: x => [num(x.size)] }] },
  weapons: { name: 'Mech weapons', one: 'Mech weapon', what: 'Every gun, blade and launcher that goes on a mount.', sky: 'gear', by: x => (x.mount ? `${x.mount} weapons` : 'Other'), groups: [...SIZES.map(s => `${s} weapons`), 'Other'], kind: x => `${esc([x.mount, x.type].filter(Boolean).join(' '))}${x.maker ? ` by ${linkTo('makers', x.maker)}` : ''}`, line: x => esc(gunWords(x)),
    filters: [{ key: 'size', label: 'Size', of: x => arr(x.mount), order: SIZES }, { key: 'type', label: 'Type', of: x => arr(x.type) }, { key: 'range', label: 'Range', of: x => rangesOf(x).filter(r => typeof r[0] === 'string').map(r => r[0]) }, { key: 'damage', label: 'Damage', of: x => damagesOf(x).flatMap(d => String(d[1] ?? '').split(/,\s*|\s+or\s+/)).filter(Boolean) }, tag, maker] },
  systems: { name: 'Mech systems', one: 'Mech system', what: 'Everything that costs system points.', sky: 'gear', by: x => makerName(x.maker) || 'No manufacturer', kind: x => `${x.mod ? 'Weapon mod' : 'System'}${x.maker ? ` by ${linkTo('makers', x.maker)}` : ''}`, line: x => esc([`${x.sp} SP`, ...arr(x.tags).map(tagWord)].join(', ')), filters: [{ key: 'sp', label: 'System points', of: x => arr(x.sp).map(num), word: v => `${v} SP` }, maker, tag] },
  corebonuses: { name: 'Core bonuses', one: 'Core bonus', what: 'A lasting improvement at LL3, 6, 9 and 12.', sky: 'gear', by: x => makerName(x.maker) || 'No manufacturer', kind: x => `Core bonus${x.maker ? ` by ${linkTo('makers', x.maker)}` : ''}`, filters: [maker] },
  makers: { name: 'Manufacturers', one: 'Manufacturer', what: 'Who builds the mechs, and what they sell.', sky: 'gear', kind: () => 'Manufacturer', line: x => esc(x.tagline || brief(x.text, 110)) },
  npcs: { name: 'Enemy classes', one: 'Enemy class', what: 'Stat blocks for three tiers.', sky: 'enemies', by: roleOf, groups: ['Artillery', 'Controller', 'Defender', 'Striker', 'Support', 'Biological', 'One of a kind'], kind: x => esc(x.role || 'Enemy'), filters: [{ key: 'role', label: 'Role', of: x => String(x.role || '').split('/').filter(Boolean) }] },
  templates: { name: 'Enemy templates', one: 'Enemy template', what: 'What to lay over a class to make it something else.', sky: 'enemies', kind: () => 'Template for an enemy' },
  features: { name: 'Enemy features', one: 'Enemy feature', what: 'Every weapon, system and trait of an enemy.', sky: 'enemies', by: x => nameOf(ownerOf(x)), kind: x => `${esc(x.kind)} of ${ownerOf(x) ? `<a href="${href(ownerList(x), x.of)}">${esc(nameOf(ownerOf(x)))}</a>` : esc(pretty(x.of))}, ${x.base === false ? 'optional' : 'always has it'}`, line: x => esc([x.kind, x.base === false ? 'optional' : '', brief(x.effect, 90)].filter(Boolean).join(', ')), filters: [kind(), { key: 'of', label: 'Enemy', of: x => arr(x.of), word: v => nameOf(get('npcs', v) || get('templates', v)) || pretty(v) }, tag] },
  ships: { name: 'Capital ships', one: 'Capital ship', what: 'The hulls a commander can take.', sky: 'fleet', by: x => ({ Frigate: 'Frigates', Carrier: 'Carriers', Battleship: 'Battleships' })[x.class] || x.class, groups: ['Frigates', 'Carriers', 'Battleships'], kind: x => `${esc(x.title || x.class)} by ${linkTo('makers', x.maker)}`, line: x => esc([plural(x.points, 'point'), `${x.hp} HP`, `Defense ${x.defense}`, options(x.options)].filter(Boolean).join(', ')), filters: [{ key: 'class', label: 'Class', of: x => arr(x.class) }, maker] },
  shipweapons: { name: 'Ship weapons', one: 'Ship weapon', what: 'Superheavy, primary and auxiliary guns.', sky: 'fleet', by: x => x.slot, groups: ['Superheavy', 'Primary', 'Auxiliary'], kind: x => `${esc(x.slot)} ship weapon`, line: x => esc([plural(x.points, 'point'), gunWords(x)].filter(Boolean).join(', ')), filters: [{ key: 'slot', label: 'Slot', of: x => arr(x.slot) }, tag] },
  shipupgrades: { name: 'Ship systems and upgrades', one: 'Ship system', what: 'What else a ship or a squadron can carry.', sky: 'fleet', by: x => x.kind, kind: x => esc(x.kind || ''), filters: [kind(), tag] },
  escorts: { name: 'Escorts', one: 'Escort', what: 'Smaller ships that guard a battlegroup.', sky: 'fleet', kind: () => 'Escort' },
  wings: { name: 'Wings', one: 'Wing', what: 'Fighters, bombers and mechs in formation.', sky: 'fleet', kind: () => 'Wing' },
  shipnpcs: { name: 'Enemy ships', one: 'Enemy ship', what: 'Flagships, escorts and aces on the other side.', sky: 'fleet', by: x => (x.template ? 'Templates' : { Capital: 'Capital ships', Escort: 'Escorts', Ace: 'Aces' }[x.kind] || x.kind), groups: ['Capital ships', 'Escorts', 'Templates', 'Aces'], kind: x => `Enemy ${({ Capital: 'capital ship', Escort: 'escort', Ace: 'ace' })[x.kind] || ''}`, filters: [kind(), tag] },
  commandertraits: { name: 'Commander traits', one: 'Commander trait', what: 'The good and the bad sides of a commander.', sky: 'fleet', by: x => cap(x.kind || ''), groups: ['Positive', 'Negative'], kind: x => `${cap(x.kind || '')} trait of a commander`, filters: [kind()] },
  advancements: { name: 'Advancements', one: 'Advancement', what: 'What ships and commanders earn over a campaign.', sky: 'fleet', by: x => x.kind, kind: x => esc(x.kind || ''), filters: [kind()] },
  factions: { name: 'Factions', one: 'Faction', what: 'States, houses, companies, faiths and gangs.', sky: 'galaxy', kind: x => esc(cap(x.kind || '')), filters: [kind()] },
  places: { name: 'Places', one: 'Place', what: 'Worlds, moons, stations and cities.', sky: 'galaxy', kind: x => esc(cap(x.kind || '')) + (x.in ? `, ${at(x.in)}` : ''), filters: [kind(), { key: 'in', label: 'Where', of: x => arr(x.in).map(v => nameOf(where(v)) || v) }] },
  people: { name: 'People', one: 'Person', what: 'Who’s who, from admirals to pirates.', sky: 'galaxy', kind: x => [x.callsign && `Callsign ${esc(x.callsign)}`, x.faction && linked('factions', x.faction)].filter(Boolean).join(', '), filters: [{ key: 'faction', label: 'Faction', of: x => arr(x.faction), word: v => nameOf(get('factions', v)) || pretty(v) }] },
  timeline: { name: 'Timeline', one: 'Event', what: 'History by the year, before and after Union.', sky: 'galaxy', sort: x => [yearOf(x.when)], kind: x => esc(x.when || ''), line: x => `${esc(x.when || '')}. ${esc(brief(x.text, 100))}` },
  missions: { name: 'Missions', one: 'Mission', what: 'Published missions, only for whoever runs them.', sky: 'missions', sort: inTheBook, kind: x => (x.ll !== undefined ? `Mission from LL${x.ll}` : 'Mission') },
  beats: { name: 'Beats', one: 'Beat', what: 'The scenes and fights of those missions, in order.', sky: 'missions', by: x => nameOf(get('missions', x.mission)) || pretty(x.mission), sort: x => [LN.missions.findIndex(m => m.id === x.mission), x.order], kind: x => `${esc(x.kind)} in ${linkTo('missions', x.mission)}`, line: x => esc(x.kind || ''), filters: [{ key: 'mission', label: 'Mission', of: x => arr(x.mission), word: v => nameOf(get('missions', v)) || pretty(v) }, kind()] },
  beginnings: { name: 'Beginnings', one: 'Beginning', what: 'Openings and plot hooks to start a story with.', sky: 'missions', sort: inTheBook, kind: () => 'A beginning for a story' },
  house: { name: 'Our readings', one: 'Our reading', what: 'Where a book is unclear or misprinted: what it says, what we use and why.', by: x => LN.books.find(b => b.id === x.src)?.name, kind: () => 'Our reading of the book' },
};
for (const k of LISTS) if (k !== 'art') { INFO[k] ??= { name: cap(k), one: cap(k), what: '', kind: () => '' }; (INFO[k].filters ||= []).push(book); INFO[k].sky ??= 'look'; }
const PILOT = ['backgrounds', 'triggers', 'talents', 'pilotgear', 'bonds', 'powers', 'burdens']; for (const k of PILOT) INFO[k].sky = 'pilot';
/** The way in: [heading, a line, lists]. A list with :fleet shows only what belongs to the fleet game. */
export const GROUPS = [
  ['Playing the game', 'What to do, and what the dice say.', ['rules', 'tables', 'actions', 'statuses', 'tags', 'stats', 'skills', 'levels', 'reserves', 'sitreps', 'objectives', 'environments']],
  ['Pilots', 'Who sits in the mech.', PILOT], ['Mechs', 'What they sit in.', ['frames', 'weapons', 'systems', 'corebonuses', 'makers']], ['Enemies', 'What stands on the other side.', ['npcs', 'templates', 'features']],
  ['The setting', 'Where it all happens.', ['factions', 'places', 'people', 'timeline']],
  ['Battlegroup', 'A game of its own about fleets, with its own rules.', ['rules:fleet', 'ships', 'shipweapons', 'shipupgrades', 'escorts', 'wings', 'shipnpcs', 'commandertraits', 'advancements', 'actions:fleet', 'statuses:fleet', 'tags:fleet', 'stats:fleet', 'tables:fleet', 'backgrounds:fleet', 'reserves:fleet', 'sitreps:fleet', 'environments:fleet', 'house:fleet']],
  ['Running a story', 'Only you and whoever may run it can read these.', ['missions', 'beats', 'beginnings']], ['Our readings', 'Where the books leave a question open.', ['house']]];
/** Lists that both games write in: there the two are kept apart. */
export const twoGames = k => ['rules', 'actions', 'statuses', 'tags', 'stats', 'tables', 'backgrounds', 'reserves', 'sitreps', 'environments', 'house'].includes(k) && LN[k].some(isFleet) && LN[k].some(x => !isFleet(x));
const less = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return (a[i] ?? 0) - (b[i] ?? 0); return 0; };
export const sorted = (k, l) => { const s = INFO[k]?.sort, by = new Intl.Collator('en', { numeric: true }).compare; return s ? l.map(x => [s(x), x]).sort((a, b) => less(a[0], b[0])).map(a => a[1]) : [...l].sort((a, b) => by(nameOf(a), nameOf(b))); };
export const lineOf = (k, x) => (INFO[k]?.line ? INFO[k].line(x) : esc(brief(x.effect || x.text || x.flavor || '', 110)));

// ------------------------------------------------------------------ who belongs to whom
export const ownerOf = f => get('npcs', f.of) || get('templates', f.of), ownerList = f => (get('npcs', f.of) ? 'npcs' : 'templates');
export function roleOf(x) { const r = String(x.role || '').split('/')[0]; return x.unique || !['Artillery', 'Controller', 'Defender', 'Striker', 'Support', 'Biological'].includes(r) ? 'One of a kind' : r; }
const where = v => get('places', v) || get('places', slug(v)); const at = v => { const p = where(v); return p ? linkTo('places', p.id) : esc(pretty(v)); };
const linked = (k, v) => { const x = get(k, v) || get(k, slug(v)); return x ? linkTo(k, x.id) : esc(pretty(v)); }, all = k => l => arr(l).map(v => linked(k, v)).join(', ');

// ------------------------------------------------------------------ tags, ranges, damage, dice per tier
const TRI = /(?<![\w/.])([+−-]?)(\d[\dd+]*)\/[+−-]?(\d[\dd+]*)\/[+−-]?(\d[\dd+]*)(?![\w/])/g;
/** "4/6/8" as printed (tier 0), or the number of one tier (1 to 3). Links stay whole. */
export const atTier = (s, t) => (!t || typeof s !== 'string' ? s : s.split(/(\[\[[^\]|]*)/).map(p => (p.startsWith('[[') ? p : p.replace(TRI, (m, sign, ...v) => sign + v[t - 1]))).join(''));
export const tagWord = t => { if (!Array.isArray(t)) return String(t); const [n, v] = t, m = String(n).match(/^(.*?)\s*(\(.+\))$/); return v === undefined ? String(n) : m ? `${m[1]} ${v} ${m[2]}` : `${n} ${v}`; };
export function tagLink(t, x) {
  const n = String(Array.isArray(t) ? t[0] : t), id = slug(n), words = tagWord(t), end = isFleet(x) ? '-battlegroup' : x?.src === 'enhancedcombat' ? '-ec' : '';
  const hit = (end && get('tags', id + end) && ['tags', id + end]) || (get('tags', id) && ['tags', id]) || (/^\d+\/(round|turn)$/i.test(n) && get('tags', 'x-turn-or-x-round') && ['tags', 'x-turn-or-x-round']) || (get('actions', id) && ['actions', id]) || (get('templates', id) && ['templates', id]) || (get('rules', id) && ['rules', id]);
  return hit ? `<a class="ln-chip" href="${href(...hit)}">${esc(words)}</a>` : `<span class="ln-chip">${esc(words)}</span>`;
}
export const tagRow = (l, x) => (arr(l).length ? `<span class="ref-tags">${arr(l).map(t => tagLink(t, x)).join('')}</span>` : '');
const OPTION = /\*\*[^*\n]+\*\*[^\n([]{0,3}\(\[\[tg:([a-z-]+)/g;
/** Every tag of a thing, also of its profiles, what it deploys, and the options written out in its text (a grenade or a mine). */
export function tagNames(x) {
  const out = [], put = l => { for (const t of arr(l)) out.push(String(Array.isArray(t) ? t[0] : t)); }; put(x.tags); for (const k of ['profiles', 'deploy', 'traits', 'commands', 'parts', 'wings']) for (const p of arr(x[k])) if (p && typeof p === 'object') { put(p.tags); put(p.weapon?.tags); for (const c of arr(p.commands)) put(c.tags); }
  for (const m of String(x.effect || '').matchAll(OPTION)) out.push(nameOf(get('tags', m[1])) || cap(m[1])); return [...new Set(out)];
}
const rangesOf = x => [x, ...arr(x.profiles)].flatMap(p => arr(p.range).filter(Array.isArray)), damagesOf = x => [x, ...arr(x.profiles)].flatMap(p => arr(p.damage).filter(Array.isArray));
/** [["Range",10],["Blast",1]], 5, or range bands [4,1] */
export const rangeWords = r => (Array.isArray(r) ? (Array.isArray(r[0]) ? r.map(p => p.join(' ')).join(', ') : r.join(' to ')) : String(r ?? ''));
export const damageWords = d => (Array.isArray(d) ? d.map(p => (Array.isArray(p) ? p.join(' ') : p)).join(' + ') : String(d ?? ''));
const gunWords = x => [x.type && x.type !== x.kind ? x.type : '', x.threat && `Threat ${x.threat}`, x.range !== undefined && (typeof x.range === 'number' || isFleet(x) ? `Range ${rangeWords(x.range)}` : rangeWords(x.range)), x.line && `Line ${x.line}`, x.blast && `Blast ${x.blast}`, damageWords(x.damage), x.armor !== undefined && `Armor ${x.armor}`, ...arr(x.tags).map(tagWord)].filter(Boolean).join(', ');
const NUM = { size: 'Size', hp: 'HP', armor: 'Armor', evasion: 'Evasion', edef: 'E-Defense', defense: 'Defense', speed: 'Speed', tenacity: 'Tenacity' };
/** 1, -1, or one per tier: "-1/0/1" */
const lean = n => (n > 0 ? `+${n} Accuracy` : n < 0 ? `+${-n} Difficulty` : 'no Accuracy');
const leaning = (v, t) => { if (!v) return ''; const l = String(v).replace(/−/g, '-').split('/').map(Number); return l.length === 1 ? lean(l[0]) : t ? (l[t - 1] ? lean(l[t - 1]) : '') : l.every(n => n >= 0) ? `+${l.map(n => n).join('/+')} Accuracy` : l.every(n => n <= 0) ? `+${l.map(n => -n).join('/+')} Difficulty` : l.map(lean).join(', '); };
/** What a weapon does, on one line, with its tags. t: a tier. */
export const specs = (w, x, t = 0) => { const l = [[w.mount, w.type].filter(Boolean).join(' '), w.attack && `${atTier(String(w.attack), t)} to attack`, leaning(w.accuracy, t), rangeWords(w.range), damageWords(arr(w.damage).map(p => (Array.isArray(p) ? p.map(v => atTier(v, t)) : p)))].filter(Boolean); return l.length || arr(w.tags).length ? `<p class="ref-spec">${l.map(s => `<b>${esc(s)}</b>`).join('')}${tagRow(w.tags, x)}</p>` : ''; };
export const deploys = (l, x, t = 0) => arr(l).map(d => `<p class="ref-spec">${d.name ? `<b>${esc(d.name)}</b>` : ''}${Object.entries(NUM).filter(([k]) => d[k] !== undefined).map(([k, w]) => `<span>${w} ${esc(atTier(String(d[k]), t))}</span>`).join('')}${tagRow(d.tags, x)}</p>`).join('');
const acts = l => (arr(l).length ? `<ul class="ref-acts">${arr(l).map(a => `<li><b>${esc(a.name)}</b> <span>${esc([actWord(a.kind), a.freq].filter(Boolean).join(', '))}</span></li>`).join('')}</ul>` : '');
const profiles = (l, x) => (arr(l).length ? `<div class="ln-scroll" tabindex="0"><table class="ln-tab"><thead><tr><th scope="col">Profile</th><th scope="col">Range</th><th scope="col">Damage</th><th scope="col">Tags</th></tr></thead><tbody>${l.map(p => `<tr><td><b>${esc(p.name)}</b></td><td>${esc(rangeWords(p.range))}</td><td>${esc(damageWords(p.damage))}</td><td>${tagRow(p.tags, x)}</td></tr>`).join('')}</tbody></table></div>` : '');
const options = o => Object.entries(o || {}).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(', ');

// ------------------------------------------------------------------ the short facts
const GAIN = { hp: 'HP', points: n => (n === 1 ? 'point' : 'points'), defense: 'Defense', overshield: 'Overshield' }, gain = o => Object.entries(o).map(([k, n]) => `+${n} ${typeof GAIN[k] === 'function' ? GAIN[k](n) : GAIN[k] || k}`).join(', ');
const perSlot = o => Object.entries(o).map(([k, v]) => `${k} with ${v}`).join(', '), yes = words => v => (v ? words : ''), hpWords = v => (Array.isArray(v) ? (new Set(v).size === 1 ? `${v[0]} for each of ${v.length} ships` : v.join(', ')) : v);
/** field: [name on the page, words (html) from its value]. In this order. */
const FACTS = {
  when: ['When'], kind: ['Kind', v => esc(cap(String(v)))], class: ['Class'], callsign: ['Callsign'], faction: ['Belongs to', v => linked('factions', v)], where: ['Where', at], in: ['Where', at], side: ['The players fight for'], ll: ['License level', v => `LL${v}`], follows: ['Comes after', v => linked('missions', v)], after: ['Comes after', v => linked('missions', v)],
  roll: ['Roll'], n: ['Number'], cost: ['Costs'], freq: ['How often'], points: ['Points'], sp: ['System points'], mount: ['Size'], slot: ['Slot'], type: ['Type'], threat: ['Threat'], range: ['Range', v => esc(rangeWords(v))], line: ['Line'], blast: ['Blast'], attack: ['Attack'], accuracy: ['Accuracy', v => esc(signed(v))], damage: ['Damage', v => esc(damageWords(v))],
  hp: ['HP', (v, x, k) => esc(k === 'pilotgear' ? signed(v) : hpWords(v))], defense: ['Defense'], armor: ['Armor'], evasion: ['Evasion'], edef: ['E-Defense'], speed: ['Speed'], tenacity: ['Tenacity'], interdiction: ['Interdiction'], options: ['Can carry', v => esc(options(v)) || 'Nothing'], modular: ['Modular slot', v => esc(v.join(' or '))], only: ['May only carry', v => esc(perSlot(v))], needs: ['Needs', v => (typeof v === 'object' ? esc(perSlot(v)) : plural(v, 'other power from this bond', 'powers from this bond'))], never: ['Can’t carry', v => esc(v.join(', '))], discount: ['Cheaper', v => esc(Object.entries(v).map(([k, n]) => `${k}, ${plural(n, 'point')} less`).join(', '))],
  extraPoints: ['Extra points', (v, x) => `${v} for ${esc(join(arr(x.extraFor).map(s => `${s}s`), 'or'))}`], choose: ['Choose one', (v, x) => esc(v.map(id => arr(x.traits).find(t => t.id === id)?.name || pretty(id)).join(' or '))], carried: ['Comes with', v => esc(v.map(c => `${c.count} × ${c.name} (${c.hp} HP, Defense ${c.defense}${options(c.options) ? `, ${options(c.options)}` : ''})`).join(', '))], perShip: ['At most', v => `${v} on a ship`], gives: ['Gives', v => esc(Array.isArray(v) ? v.join(', ') : gain(v))], upgrades: ['Upgrades', v => `${v} to choose`], models: ['Models', v => esc(v.join(', '))],
  wings: ['Wings', (v, x) => v.map(w => `${w.count} × ${esc(w.name)}, ${w.hp} HP${w.range ? `, Range ${esc(rangeWords(w.range))}` : ''}${w.tenacity ? `, Tenacity ${w.tenacity}` : ''} ${tagRow(w.tags, x)}`).join('<br>')], starred: ['Marked with a star', (v, x) => esc(arr(x.parts).find(p => p.id === v)?.name || pretty(v))],
  maker: ['Manufacturer', v => linked('makers', v)], madeBy: ['Built by', v => linked('factions', v)], from: ['License', (v, x) => `${linked('frames', v)}${x.rank ? `, rank ${'I'.repeat(x.rank)}` : ''}`], integrated: ['Built into', v => linked('frames', v)], fromTalent: ['From the talent', v => linked('talents', v)], variantOf: ['Variant of', v => linked('frames', v)],
  bond: ['Bond', v => linked('bonds', v)], times: ['Can be used', v => `${plural(v, 'time')}`], usesEver: ['Uses', v => `${v} in all`], auto: ['Works by itself', yes('the first time each session')], perBurden: ['Uses', yes('once for each burden')], stressMax: ['Maximum Stress', v => signed(v)], stressMaxPerBurden: ['Maximum Stress', v => `${signed(v)} for each burden`],
  slots: ['Room for', v => String(v)], segments: ['Clock', v => `${v.join(' or ')} segments`], xp: ['XP'], clock: ['Clock', v => `${v.segments} segments, starts at ${v.start}`], complexity: ['Complexity'], rounds: ['Rounds'],
  short: ['In short'], politics: ['Politics'], world: ['World', at], demonym: ['Its people'], color: ['Color'], sign: ['Sign'], population: ['Population', v => esc(cap(v))], nobles: ['Nobles', v => esc(cap(v))], minorHouses: ['Minor houses', v => esc(v.join(', '))], company: ['Company', v => linked('factions', v)], alias: ['Also called', v => esc(arr(v).join(', '))],
  about: ['About', all('factions')], factions: ['Factions', all('factions')], people: ['People', all('people')], places: ['Places', all('places')], npcs: ['Enemies', (v, x) => arr(v).map(id => linked(isFleet(x) ? 'shipnpcs' : 'npcs', id)).join(', ')], npc: ['Stat block', v => linked('npcs', v)], sitrep: ['Sitrep', v => linked('sitreps', v)], environments: ['Environment', all('environments')], tables: ['Tables', all('tables')], table: ['Notes to roll', v => linked('tables', v)],
  objective: ['Objective', v => esc(thing(v))], objectives: ['Objectives', v => esc(v.map(thing).join(', '))], gm: ['Belongs to', v => (v.includes('any') ? 'Whoever runs a campaign' : all('missions')(v))],
};
const thing = o => `${o.count ? `${o.count} × ` : ''}${o.name}${o.size !== undefined ? `, Size ${o.size}` : ''}${o.hp !== undefined ? `, ${o.hp} HP` : ''}`;
/** What another part of the page already says (its title line, its blocks), so it isn't said twice. */
const SAID = { '*': ['id', 'name', 'page', 'src', 'older', 'hid', 'game', 'order', 'extraFor', 'rank', 'tags', 'actions', 'deploy', 'profiles', 'traits', 'commands', 'optional', 'exotic', 'mod', 'special', 'unique', 'template', 'group', 'map', 'title'], rules: [], tables: ['dice', 'cols', 'rows', 'perColumn', 'times', 'columnDice', 'draw', 'scale', 'note'], actions: ['kind'], statuses: ['kind'], stats: ['of'], people: ['callsign', 'faction'], places: ['kind', 'in'], factions: ['kind'], backgrounds: ['for'], talents: ['ranks', 'rank1', 'rank2', 'rank3'], powers: ['kind', 'bond'], burdens: ['kind'], bonds: ['ideals', 'powers'], pilotgear: ['kind'], reserves: ['kind'], timeline: ['when'], levels: ['ll'], frames: ['role', 'license', 'core', 'core-active', 'core-passive', 'mounts'],
  makers: ['tagline'], npcs: ['role', 'tiers', 'base', 'optional'], templates: ['features'], features: ['of', 'kind', 'base', 'weapon'], weapons: ['mount', 'type', 'maker'], systems: ['maker'], corebonuses: ['maker'], ships: ['class', 'maker'], shipweapons: ['slot'], shipupgrades: ['kind'], shipnpcs: ['kind', 'parts'], commandertraits: ['kind'], advancements: ['kind'], environments: ['kind'], missions: ['ll', 'parts'], beats: ['mission', 'kind', 'leads', 'enemies'], beginnings: ['kind'] };
const LL = { grit: 'Grit', hase: 'Points in mech skills', license: 'License points', talents: 'Talent points', core: 'Core bonuses', triggers: 'Points in pilot triggers' };
/** [field, heading ('' = none)]. In this order. */
const PROSE = [['quote', ''], ['look', ''], ['text', ''], ['briefing', 'Briefing'], ['stakes', 'What’s at stake'], ['opening', 'How it opens'], ['flavor', ''], ['effect', ''], ['note', ''], ['victory', 'Who wins'], ['want', 'What they want'], ['history', 'History'], ['tactics', 'How to play them'], ['hook', 'Hook'], ['tips', 'Tips'], ['ending', 'How it ends']], LONG = new Set(PROSE.map(p => p[0]));
const known = (k, f) => SAID['*'].includes(f) || (SAID[k] || []).includes(f) || LONG.has(f) || /^(trait|part|core)-/.test(f);
/** The facts of an entry as [name, html]. */
export function facts(k, x) {
  const out = []; if (k === 'levels') { for (const [f, w] of Object.entries(LL)) if (x[f] !== undefined) out.push([w, esc(x[f])]); return out; }
  if (k === 'backgrounds' && x.triggers) out.push(['Triggers that fit', x.triggers.map(t => linked('triggers', t)).join(', ')]);
  for (const [f, [w, how]] of Object.entries(FACTS)) { const v = x[f]; if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || known(k, f)) continue; const s = how ? how(v, x, k) : esc(typeof v === 'object' ? odd(v) : v); if (s) out.push([w, s]); }
  for (const f of Object.keys(x)) if (!FACTS[f] && !known(k, f) && !(k === 'backgrounds' && f === 'triggers') && x[f] !== '' && x[f] !== null) out.push([pretty(f), inline(odd(x[f]))]); return out;
}
/** A field nobody planned for, in words. */
const odd = v => (v === true ? 'Yes' : v === false ? 'No' : Array.isArray(v) ? v.map(odd).join(', ') : v && typeof v === 'object' ? Object.entries(v).map(([a, b]) => `${pretty(a)} ${odd(b)}`).join(', ') : String(v));
const FLAG = { exotic: 'Exotic gear', mod: 'Weapon mod', special: 'Special enemy', unique: 'One of a kind', optional: 'Optional rule', template: 'Template for another ship' };
export const flags = (k, x) => Object.entries(FLAG).filter(([f]) => x[f] === true).map(([, w]) => `<span class="ln-chip">${w}</span>`).join('') + (x.hid ? '<span class="ln-chip">Hidden from players</span>' : '');
/** The line under a title: what it is, its book, its page. */
export const underTitle = (k, x) => `${INFO[k]?.kind?.(x) || ''}<span class="ref-from">${sourceTag(x)}<span class="ln-page">${esc(pageTag(x))}</span>${flags(k, x)}</span>`;

// ------------------------------------------------------------------ the body
const prose = (x, not = []) => PROSE.filter(([f]) => typeof x[f] === 'string' && x[f] && !not.includes(f)).map(([f, h]) => (f === 'quote' ? `<blockquote class="ref-quote">${md(x[f])}</blockquote>` : `${h ? `<h2>${h}</h2>` : ''}<div${f === 'flavor' ? ' class="ref-flavor"' : ''}>${md(x[f])}</div>`)).join('');
/** Traits of ships and the like, each with its words. pre: trait- or part- */
const pieces = (l, x, pre) => arr(l).map(t => `<section class="ref-piece"><h3>${esc(t.name)}</h3><p class="ref-spec">${[t.kind, t.freq, t.range && `Range ${rangeWords(t.range)}`, t.damage && `${damageWords(t.damage)} damage`, t.tenacity && `Tenacity ${t.tenacity}`].filter(Boolean).map(s => `<b>${esc(s)}</b>`).join('')}${tagRow(t.tags, x)}${t.page && t.page !== x.page ? `<span class="ln-page">${esc(pageTag({ ...x, page: t.page }))}</span>` : ''}</p>${t.weapon ? `<p class="ref-spec"><b>${esc(t.weapon.name)}</b><b>${esc([t.weapon.slot, t.weapon.range && `Range ${rangeWords(t.weapon.range)}`, t.weapon.damage && `${damageWords(t.weapon.damage)} damage`].filter(Boolean).join(', '))}</b>${tagRow(t.weapon.tags, x)}</p>` : ''}${commands(t.commands, x)}${md(x[pre + t.id] || '')}</section>`).join('');
const commands = (l, x) => (arr(l).length ? `<ul class="ref-acts">${l.map(c => `<li><b>${esc(c.name)}</b> ${tagRow(c.tags, x)}</li>`).join('')}</ul>` : '');
/** A weapon, a system or a feature in full, to stand on somebody else's page. t: the tier. */
export function inFull(k, x, { t = 0, extra = '', h = 'h3', flavor = true } = {}) {
  const w = x.weapon || (k === 'weapons' ? x : { attack: x.attack, accuracy: x.accuracy }), what = k === 'features' ? x.kind : k === 'systems' ? `${x.sp} SP` : '';
  return `<section class="ref-piece"><${h}><a href="${href(k, x.id)}">${esc(nameOf(x))}</a>${what ? ` <small>${esc(what)}</small>` : ''}${extra}</${h}>${specs({ ...w, tags: x.tags }, x, t)}${acts(x.actions)}${profiles(x.profiles, x)}${deploys(x.deploy, x, t)}${md(atTier(x.effect, t))}${flavor && x.flavor ? `<details class="ref-flavor"><summary>Its story</summary>${md(x.flavor)}</details>` : ''}</section>`;
}
const NOTE = { mission: 'In this mission' };
const enemies = (l, x) => { // the forces of a fight, by wave and by how many players there are
  const waves = new Map(); for (const e of l) { const w = e.wave || ''; if (!waves.has(w)) waves.set(w, []); waves.get(w).push(e); }
  const name = e => { if (!e.npc) return esc([e.join, e.kind].filter(Boolean).join(' ')); if (isFleet(x)) return [linked('shipnpcs', e.npc), ...arr(e.templates).map(t => linked('shipnpcs', t))].join(' with '); const n = get('npcs', e.npc), q = new URLSearchParams(); if (arr(e.templates).length) q.set('tp', e.templates.join()); if (arr(e.options).length) q.set('o', e.options.join()); const words = [...arr(e.templates).map(t => nameOf(get('templates', t)) || pretty(t)), nameOf(n) || pretty(e.npc)].join(' '); return n ? `<a href="${href('npcs', n.id)}${String(q) ? `?${q}` : ''}">${esc(words)}</a>` : esc(words); };
  const more = e => [e.name && !e.person ? esc(e.name) : '', e.person && linked('people', e.person), e.frame && `${linked('frames', e.frame)} frame`, e.size !== undefined && `Size ${esc(e.size)}`, arr(e.options).length && `With ${arr(e.options).map(o => linked('features', o)).join(', ')}`, arr(e.replaces).length && `instead of ${arr(e.replaces).map(o => linked('features', o)).join(', ')}`, e.skill && `+1 Accuracy on ${esc(cap(e.skill))}`, e.side && `On the side of the ${esc(e.side)}`, e.if && `Only if: ${esc(e.if)}`, e.asPrinted && `The book prints “${esc(e.asPrinted)}”`, e.printed && `In the book: ${esc(e.printed)}`].filter(Boolean).map(s => `<li>${s}</li>`).join('');
  return `<h2>Who’s fighting</h2>${l.some(e => e.pcs > 3) ? '<p>For three players. With more of them, the lines that say so come on top.</p>' : ''}${[...waves].map(([w, g]) => `${w ? `<h3>${esc(w)}</h3>` : ''}<ul class="ref-foes">${g.map(e => `<li><b>${e.change ? 'Change' : esc(e.count || '')}</b><div><strong>${name(e)}</strong>${e.pcs > 3 ? ` <span>${`with ${e.pcs} or more players`}</span>` : ''}${more(e) ? `<ul>${more(e)}</ul>` : ''}</div></li>`).join('')}</ul>`).join('')}`;
};
/** Everything about an entry that isn't a short fact, as html. Frames and enemies have pages of their own (gear.js, enemies.js); tables get their dice in ref.js. */
export function body(k, x) {
  const top = `${tagRow(x.tags, x)}${acts(x.actions)}${profiles(x.profiles, x)}${deploys(x.deploy, x)}`, tail = [];
  if (k === 'features') return `${specs({ ...(x.weapon || {}), tags: x.tags }, x)}${deploys(x.deploy, x)}${prose(x)}${x.group ? `<p>${esc(x.group)}</p>` : ''}`;
  if (k === 'makers') return `${x.tagline ? `<blockquote>${esc(x.tagline)}</blockquote>` : ''}${prose(x)}`;
  if (k === 'talents') return `${prose(x)}${arr(x.ranks).map(r => `<section class="ref-piece"><h2>Rank ${'I'.repeat(r.n)}: ${esc(r.name)}</h2>${acts(r.actions)}${md(x[`rank${r.n}`] || '')}</section>`).join('')}`;
  if (k === 'bonds') { const ideals = kd => arr(x.ideals).filter(i => i.kind === kd), l = LN.powers.filter(p => p.bond === x.id); tail.push(['major', 'minor'].filter(kd => ideals(kd).length).map(kd => `<h2>${cap(kd)} ideals</h2><ul>${ideals(kd).map(i => `<li>${inline(i.text)}</li>`).join('')}</ul>`).join(''), Object.entries(POWER).filter(([kd]) => l.some(p => p.kind === kd)).map(([kd, w]) => `<h2>${kd === 'power' ? 'Powers' : w}</h2>${l.filter(p => p.kind === kd).map(p => `<section class="ref-piece"><h3><a href="${href('powers', p.id)}">${esc(p.name)}</a>${p.freq ? ` <small>${esc(p.freq)}</small>` : ''}</h3>${md(p.effect)}</section>`).join('')}`).join('')); }
  if (x.traits) tail.push(pieces(x.traits, x, 'trait-')); if (x.commands) tail.push(commands(x.commands, x)); if (x.parts && k === 'shipnpcs') tail.push(pieces(x.parts, x, 'part-'));
  if (k === 'missions') { const b = sorted('beats', LN.beats.filter(y => y.mission === x.id)); if (arr(x.parts).length) tail.push(`<h2>Its missions</h2><ol>${x.parts.map(p => `<li>${linked('missions', p)}</li>`).join('')}</ol>`); if (b.length) tail.push(`<h2>${NOTE.mission}</h2><ol>${b.map(y => `<li>${linkTo('beats', y.id)} <span class="ln-page">${esc(y.kind)}</span></li>`).join('')}</ol>`); }
  if (k === 'beats') { if (arr(x.enemies).length) tail.push(enemies(x.enemies, x)); if (arr(x.leads).length) tail.push(`<h2>Where it leads</h2><ul>${x.leads.map(b => `<li>${linked('beats', b)}</li>`).join('')}</ul>`); }
  return `${top}${prose(x)}${tail.join('')}`;
}
export const factBox = (k, x) => { const f = facts(k, x); return f.length ? kv(f) : ''; };

// ------------------------------------------------------------------ what uses what, and the search
let made = null, back, hay; const fresh = () => { if (made !== LN.rules) { made = LN.rules; back = null; hay = new Map(); } };
const strings = (v, f, k = '') => { if (typeof v === 'string') { if (!['id', 'src', 'pic', 'map'].includes(k)) f(v); } else if (v && typeof v === 'object') for (const [a, b] of Object.entries(v)) strings(b, f, a); };
/** Everything whose text links to this entry: [[list, entry]] */
export function mentions(k, id) {
  fresh(); if (!back) { back = new Map(); for (const l of LISTS) if (l !== 'art') for (const x of LN[l]) { const seen = new Set(); strings(x, s => { for (const m of s.matchAll(/\[\[([a-z]{1,2}):([^\]|]+)/g)) { const to = get(LINK[m[1]], m[2]); if (!to || to === x) continue; const key = `${LINK[m[1]]}/${to.id}`; if (seen.has(key)) continue; seen.add(key); if (!back.has(key)) back.set(key, []); back.get(key).push([l, x]); } }); } }
  return back.get(`${k}/${id}`) || [];
}
/** Our readings that name an entry. A feature gets those of its enemy that say its name. */
export function readings(k, x) { const l = mentions(k, x.id).filter(m => m[0] === 'house').map(m => m[1]); if (k === 'features') { const n = nameOf(x).toLowerCase(); for (const h of readings(ownerList(x), { id: x.of })) if (!l.includes(h) && plain(h.text).toLowerCase().includes(n)) l.push(h); } return l; }
/** Who has, carries or sells it: [[heading, list, entries]] */
export function usedBy(k, x) {
  const f = (l, how) => LN[l].filter(how), out = [], put = (h, l, e) => { if (e.length) out.push([h, l, e]); };
  if (k === 'tags') { const has = y => tagNames(y).some(n => tagLink(n, y).includes(`href="${href('tags', x.id)}"`)); for (const l of ['weapons', 'systems', 'pilotgear', 'features', 'reserves', 'shipweapons', 'shipupgrades', 'escorts', 'wings', 'shipnpcs']) put(INFO[l].name, l, f(l, y => isFleet(y) === isFleet(x) && has(y))); }
  if (k === 'makers') { for (const l of ['frames', 'weapons', 'systems', 'corebonuses', 'ships']) put(INFO[l].name, l, f(l, y => y.maker === x.id)); }
  if (k === 'weapons' || k === 'systems') { put('On the license of', 'frames', f('frames', y => arr(y.license).flat().includes(x.id) && y.id !== x.from)); }
  if (k === 'corebonuses' || k === 'talents') return out;
  if (k === 'factions') { put('Its people', 'people', f('people', y => y.faction === x.id)); put('Openings with them', 'beginnings', f('beginnings', y => arr(y.about).includes(x.id))); }
  if (k === 'places') { put('Inside it', 'places', f('places', y => y !== x && y.in && where(y.in) === x)); put('Who’s there', 'people', f('people', y => y.where && where(y.where) === x)); put('From here', 'factions', f('factions', y => y.world === x.id)); }
  if (k === 'triggers') put('Backgrounds that fit', 'backgrounds', f('backgrounds', y => arr(y.triggers).some(t => slug(t) === x.id)));
  if (k === 'sitreps' || k === 'environments') put('Fought in', 'beats', f('beats', y => y.sitrep === x.id || arr(y.environments).includes(x.id)));
  if (k === 'npcs' || k === 'templates' || k === 'shipnpcs') { put('What it looks like', 'rules', f('rules', y => y.npc === x.id)); put('Fights with it', 'beats', f('beats', y => arr(y.enemies).some(e => (k === 'shipnpcs') === isFleet(y) && (k === 'templates' ? arr(e.templates).includes(x.id) : e.npc === x.id || (k === 'shipnpcs' && arr(e.templates).includes(x.id)))))); }
  if (k === 'people' || k === 'places') { put('Missions', 'missions', f('missions', y => arr(y[k]).includes(x.id))); put('Beats', 'beats', f('beats', y => arr(y[k]).includes(x.id))); }
  if (k === 'tables') put('Rolled by', 'backgrounds', f('backgrounds', y => y.table === x.id));
  return out;
}
const textOf = x => { fresh(); let t = hay.get(x); if (t === undefined) { const l = []; strings(x, s => l.push(s)); t = plain(l.join(' · ')); hay.set(x, t); } return t; };
const wordsIn = q => String(q || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/).filter(Boolean), flat = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** 3 the name begins with it, 2 it's in the name, 1 in the text, 0 nowhere. Nothing asked: 1. */
export function match(x, q) { const w = wordsIn(q); if (!w.length) return 1; const n = flat(nameOf(x)); if (w.every(s => n.includes(s))) return n.startsWith(w[0]) ? 3 : 2; return w.join('').length > 2 && w.every(s => flat(textOf(x)).includes(s)) ? 1 : 0; }
/** The words around the first hit. */
export function around(x, q, n = 120) { const t = textOf(x), i = flat(t).indexOf(wordsIn(q)[0] || ''); if (i < 0) return ''; const a = Math.max(0, i - 45), end = a + n < t.length, s = t.slice(a, a + n); return `${a ? '…' : ''}${(a ? s.replace(/^\S*\s/, '') : s).replace(end ? /\s\S*$/ : /$/, '').replace(/[.,:;]+$/, end ? '' : '$&')}${end ? '…' : ''}`; }
