// How the lists put creatures together. A creature can have several versions (2014 and 2024, or forms such as a werewolf's): one line, and a choice of version.
// Several kinds of one thing are a category: all black dragons by age, all goblins, all golems. tests/test_kinds.mjs checks it.
// who: somebody with a name of their own (from a campaign) is never one of a kind.
import { called } from '../combat/fights.js';
import { BODIES } from './bodies.js';

const memo = new Map(), words = t => memo.get(t) || memo.set(t, ` ${t.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(w => (w.length > 3 ? w.replace(/s$/, '') : w)).join(' ')} `).get(t);
/** Its name without the year and without the form: “Werewolf, Wolf Form” is a werewolf. */
export const kindName = c => called(c).replace(/, [^,]* Form$/, '');
const APART = new Set(['x-shadow-demon']);
const SUMMON = /^(Steel Defender|Homunculus Servant|Wildfire Spirit|Primal Companion|Drake Companion|Eldritch Cannon|(Aberrant|Bestial|Celestial|Construct|Draconic|Elemental|Fey|Fiendish|Shadow|Undead) Spirit)( \(2014\))?$/;
export const apart = c => (c.group || c.type === 'object' ? c.group || 'Objects and vehicles' : SUMMON.test(c.name) ? 'Summons' : '');      // named after another creature, but no kind of it
/** The year of its rules, or '' for one that only a campaign has. */
export const yearOf = c => (c.srd === '5.2' || /\(2024\)/.test(c.book || '') ? '2024' : c.srd === '5.1' || c.twin || /\(2014\)/.test(c.book || '') ? '2014' : '');
const crOf = c => { const m = /^(\d+)(?:\/(\d+))?/.exec(c.crLabel || ''); return m ? m[1] / (m[2] || 1) : 99; };

// The categories that can't be told from a shared mini. The first that fits a name counts. A fire snake is no snake.
const CATEGORIES = [
  [/^(?:Adult |Ancient |Young )?(Black|Blue|Brass|Bronze|Copper|Gold|Green|Red|Silver|White) Dragon(?: Wyrmling)?$/, m => `${m[1]} Dragon`],
  [/^Swarm of /, 'Swarm'], [/ Golem$/, 'Golem'], [/ Elemental$/, 'Elemental'], [/ Mephit$/, 'Mephit'], [/ Slaad$|^Slaad /, 'Slaad'], [/ Naga$/, 'Naga'], [/ Hag$/, 'Hag'], [/^(Twig|Needle|Vine|Tree) Blight/, 'Blight'],
  [/^(Cloud|Fire|Frost|Hill|Stone|Storm) Giant$/, 'Giant'], [/sphinx/i, 'Sphinx'], [/^Star Spawn /, 'Star Spawn'], [/^Myconid /, 'Myconid'], [/^Yuan-ti /, 'Yuan-ti'], [/^Githyanki /, 'Githyanki'], [/^Githzerai /, 'Githzerai'],
  [/^(Rogue )?(Mono|Duo|Tri|Qua|Penta)drone$/, 'Modron'], [/^(Dao|Djinni|Efreeti|Marid)$/, 'Genie'], [/^(Water|Wine) Weird$/, 'Weird'], [/^Drowned /, 'Drowned'], [/\bZombie$/, 'Zombie'], [/\bSkeleton$/, 'Skeleton'], [/^Vampire\b/, 'Vampire'], [/^Mummy/, 'Mummy'], [/\bGargoyle$/, 'Gargoyle'], [/^Succubus|^Incubus$/, 'Succubus/Incubus'],
  [/^Lizardfolk|^Lizard (King|Queen)/, 'Lizardfolk'], [/^Orog$|^Orc\b/, 'Orc'], [/^Treant/, 'Treant'], [/\bTroll$|^Troll\b/, 'Troll'], [/^(Black|Brown|Polar|Cave) Bear$/, 'Bear'], [/ Shark$/, 'Shark'], [/^(?!Fire).* Snake$/, 'Snake'], [/^(Draft|Riding) Horse$|^Warhorse$/, 'Horse'],
  [/^(Dire |Winter )?Wolf$/, 'Wolf'], [/^(Blood )?Hawk$/, 'Hawk'], [/\bTiger$/, 'Tiger'], [/^(Giant |Giant Wolf |Phase )?Spider$/, 'Spider'], [/^(Giant |Giant Subterranean )?Lizard$/, 'Lizard'], [/^Giant (Ice )?Toad$/, 'Toad'], [/^The Great Crab$/, 'Crab'],
  [/^Bandit\b/, 'Bandit'], [/^Pirate\b/, 'Pirate'], [/^Guard( Captain)?$/, 'Guard'], [/^Cultist\b/, 'Cultist'], [/^Tough\b/, 'Tough'], [/^Warrior /, 'Warrior'],
];
const named = n => { for (const [re, to] of CATEGORIES) { const m = re.exec(n); if (m) return typeof to === 'string' ? to : to(m); } return ''; };

/** The list with the older pages of the free rules, which the site otherwise leaves out because a newer one took their place. */
export const everyone = DB => [...DB.list, ...Object.keys(DB.doubles || {}).map(s => DB.bySlug[s]).filter(c => c && DB.bySlug[DB.doubles[c.slug]] && !DB.list.includes(c))];

const union = all => { const up = new Map(all.map(c => [c.slug, c.slug])), top = s => { while (up.get(s) !== s) s = up.get(s); return s; }; return { has: s => up.has(s), top, join: (a, b) => { if (up.has(a) && up.has(b)) up.set(top(b), top(a)); } }; };
const shortest = l => l.map(kindName).find(n => n.includes('/')) || l.map(kindName).sort((a, b) => a.length - b.length || a.localeCompare(b))[0];
/** Every creature with its category: Map of slug to a key, the same for all of one category. Its .kind says the same for the versions of one creature, and its .label has the names of categories. */
export function families(DB, all = everyone(DB)) {
  const put = (m, k, c) => m.get(k)?.push(c) || m.set(k, [c]), kind = union(all), group = union(all), mini = union(all), same = new Map(), body = new Map(), kinds = new Map(), label = new Map(), first = new Map();
  for (const c of all) { put(same, `${c.who ? c.slug : ''}${words(kindName(c))}`, c); if (c.twin) kind.join(c.twin, c.slug); }
  for (const l of same.values()) for (const c of l) kind.join(l[0].slug, c.slug);
  for (const [a, b] of Object.entries(DB.doubles || {})) { kind.join(b, a); mini.join(b, a); }
  for (const c of all) { put(kinds, kind.top(c.slug), c); group.join(kind.top(c.slug), c.slug); }
  const fit = (a, b) => { const x = named(kindName(b)); return !b.who && !APART.has(b.slug) && (!x || x === named(kindName(a))); };      // one that has a category already isn't drawn into another
  // those that print the same mini, and are named as a kind of one of them
  for (const c of all) { const a = DB.art?.[c.slug]; for (const s of a?.same || []) mini.join(s, c.slug); if (a?.lent) mini.join(a.lent, c.slug); else if (!a) for (const s of (c.own ? c.mini : BODIES[c.slug]) || []) { if (mini.has(s)) { mini.join(s, c.slug); break; } } if (c.twin) mini.join(c.twin, c.slug); }
  for (const c of all) put(body, mini.top(c.slug), c);
  for (const l of body.values()) if (l.length > 1) for (const a of l) if (!a.who) { const w = words(kindName(a)); for (const b of l) if (a !== b && fit(a, b) && words(kindName(b)).includes(w)) group.join(a.slug, b.slug); }
  // a special kind without a mini of its own will print as the plain one, so it belongs there already
  const plain = all.filter(c => !c.who && kindName(c).split(' ').length < 3).map(c => [words(kindName(c)), c]);
  for (const b of all) if (b.own && !b.who && !b.twin && !DB.art?.[b.slug] && !b.mini?.length && fit(b, b) && !named(kindName(b)) && !/^giant | swarm/i.test(b.name)) { const w = words(kindName(b)), a = plain.filter(([k, a]) => a !== b && a.type === b.type && k !== w && w.includes(k)).sort((x, y) => y[0].length - x[0].length)[0]; if (a) group.join(a[1].slug, b.slug); }
  // the categories, and the giant version of a creature with that creature
  const titles = new Map([...kinds].filter(([, l]) => !l[0].who).map(([k, l]) => [k, shortest(l)])), names = new Set(titles.values()), big = n => { const x = /^Giant (.+)$/.exec(n)?.[1]; return names.has(x) ? x : ''; }, bases = new Set([...names].map(big).filter(Boolean));
  for (const [k, l] of kinds) { const t = titles.get(k); if (!t) continue; const n = l.map(c => named(kindName(c))).find(Boolean) || big(t) || (bases.has(t) ? t : ''); if (!n) continue; if (first.has(n)) group.join(first.get(n), k); else first.set(n, k); }
  for (const [n, k] of first) label.set(group.top(k), n);
  // ships, siege engines and the creatures a spell or a class feature calls up: a group of their own (the owner's wish), not mixed in with the monsters
  const own = new Map(); for (const c of all) { const n = apart(c); if (!n) continue; if (own.has(n)) group.join(own.get(n), c.slug); else own.set(n, c.slug); }
  for (const [n, s] of own) label.set(group.top(s), n);
  return Object.assign(new Map(all.map(c => [c.slug, group.top(c.slug)])), { kind: new Map(all.map(c => [c.slug, kind.top(c.slug)])), label });
}
// Two campaigns can bring the very same creature. The lists show it once (the same page of the same book, with the same numbers); both pages stay.
const sameAs = c => (c.own && c.page ? JSON.stringify([called(c), c.book, c.page, c.hp, c.ac, c.crLabel, c.who && c.slug]) : c.slug);
export const once = l => { const seen = new Set(); return l.filter(c => { const k = sameAs(c); return !seen.has(k) && seen.add(k); }); };
/** A list of creatures as entries, in the order of the list: {title, list, kinds: [{title, list}]}. One kind means one creature, in all its versions; more make a category, the plain one first and then by challenge. */
export function entries(DB, rows, of = families(DB)) {
  const got = new Map(); for (const c of rows) { const k = of.get(c.slug) ?? c.slug, v = of.kind.get(c.slug) ?? c.slug; if (!got.has(k)) got.set(k, new Map()); const m = got.get(k); if (m.has(v)) m.get(v).push(c); else m.set(v, [c]); }
  return [...got].map(([k, m]) => {
    const kinds = [...m.values()].map(list => ({ title: list.length > 1 ? shortest(list) : kindName(list[0]), list: once(list).sort((a, b) => yearOf(b).localeCompare(yearOf(a)) || called(a).localeCompare(called(b))) }));
    if (kinds.length === 1) return { key: k, title: kinds[0].list.length > 1 ? kinds[0].title : called(kinds[0].list[0]), kinds, list: kinds[0].list };
    const title = of.label.get(k) || kinds.map(x => x.title).sort((a, b) => a.length - b.length || a.localeCompare(b))[0], plain = x => (x.title === title ? 0 : 1); kinds.sort((a, b) => plain(a) - plain(b) || Math.min(...a.list.map(crOf)) - Math.min(...b.list.map(crOf)) || a.title.localeCompare(b.title));
    return { key: k, title, kinds, list: kinds.flatMap(x => x.list) };
  });
}
/** What to call one version of a creature: its year, or its book, and its form or other name if it has one. */
export function versionName(c, k, book = c => c.book || '') {
  const say = x => { const n = called(x), form = /, ([^,]* Form)$/.exec(n)?.[1]; return [yearOf(x) || book(x), form || (kindName(x) !== k.title ? n : '')].filter(Boolean).join(' · ') || n; }, t = say(c), twice = k.list.filter(x => say(x) === t).length > 1;
  return twice && c.own ? `${t} · ${c.from || book(c)}` : t;
}
