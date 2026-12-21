// Which creatures of the book are one entry in the lists: the versions of different years, the forms of one creature, and its kinds that print the same mini.
// tests/test_kinds.mjs checks it. Different creatures that only borrow a mini keep an entry of their own.
// who: somebody with a name of their own (from a campaign) is never one of a kind.
import { called } from './fights.js';
import { BODIES } from './bodies.js';

const words = t => ` ${t.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(w => (w.length > 3 ? w.replace(/s$/, '') : w)).join(' ')} `;
/** Its name without the year and without the form: “Werewolf, Wolf Form” is a werewolf. */
export const kindName = c => called(c).replace(/, [^,]* Form$/, '');
const APART = new Set(['x-shadow-demon', 'x-beholder-zombie']);      // named after another creature, but no kind of it
/** The year of its rules, or '' for one that only a campaign has. */
export const yearOf = c => (c.srd === '5.2' ? '2024' : c.srd === '5.1' || c.twin || /\(2014\)/.test(c.book || '') ? '2014' : '');

/** The list with the older pages of the free rules, which the site otherwise leaves out because a newer one took their place. */
export const everyone = DB => [...DB.list, ...Object.keys(DB.doubles || {}).map(s => DB.bySlug[s]).filter(c => c && DB.bySlug[DB.doubles[c.slug]] && !DB.list.includes(c))];

/** Every creature with its family: Map of slug to a number, the same for all of one family. */
export function families(DB, all = everyone(DB)) {
  const up = new Map(all.map(c => [c.slug, c.slug])), top = s => { while (up.get(s) !== s) s = up.get(s); return s; }, join = (a, b) => { if (up.has(a) && up.has(b)) up.set(top(b), top(a)); };
  const same = new Map(), body = new Map(), put = (m, k, c) => m.get(k)?.push(c) || m.set(k, [c]);
  for (const c of all) { put(same, words(kindName(c)), c); if (c.twin) join(c.twin, c.slug); }
  for (const l of same.values()) for (const c of l) if (!c.who === !l[0].who) join(l[0].slug, c.slug);
  // those that print the same mini, and are named as a kind of one of them
  const alike = new Map(all.map(c => [c.slug, c.slug])), at = s => { while (alike.get(s) !== s) s = alike.get(s); return s; }, tie = (a, b) => { if (alike.has(a) && alike.has(b)) alike.set(at(b), at(a)); };
  for (const c of all) { const a = DB.art?.[c.slug]; for (const s of a?.same || []) tie(s, c.slug); if (a?.lent) tie(a.lent, c.slug); else if (!a) for (const s of (c.own ? c.mini : BODIES[c.slug]) || []) { if (alike.has(s)) { tie(s, c.slug); break; } } if (c.twin) tie(c.twin, c.slug); }
  for (const [a, b] of Object.entries(DB.doubles || {})) { join(b, a); tie(b, a); }
  for (const c of all) put(body, at(c.slug), c);
  for (const l of body.values()) if (l.length > 1) for (const a of l) { const w = words(kindName(a)); for (const b of l) if (a !== b && !a.who && !b.who && !APART.has(b.slug) && words(kindName(b)).includes(w)) join(a.slug, b.slug); }
  // a special kind without a mini of its own will print as the plain one, so it belongs there already. Giants and swarms get their own.
  const plain = all.filter(c => !c.who && kindName(c).split(' ').length < 3).map(c => [words(kindName(c)), c]);
  for (const b of all) if (b.own && !b.who && !b.twin && !DB.art?.[b.slug] && !b.mini?.length && !APART.has(b.slug) && !/^giant | swarm/i.test(b.name)) { const w = words(kindName(b)), a = plain.filter(([k, a]) => a !== b && a.type === b.type && k !== w && w.includes(k)).sort((x, y) => y[0].length - x[0].length)[0]; if (a) join(a[1].slug, b.slug); }
  return new Map(all.map(c => [c.slug, top(c.slug)]));
}
/** A list of creatures as entries, in the order of the list: {title, list}. The title is the shortest name in it, and that one comes first. */
export function entries(DB, rows, of = families(DB)) {
  const got = new Map(); for (const c of rows) { const k = of.get(c.slug) ?? c.slug; if (got.has(k)) got.get(k).list.push(c); else got.set(k, { list: [c] }); }
  for (const e of got.values()) {
    if (e.list.length === 1) { e.title = called(e.list[0]); continue; }
    e.title = e.list.map(kindName).sort((a, b) => a.length - b.length || a.localeCompare(b))[0]; e.title = e.list.map(kindName).find(n => n.includes('/')) || e.title; const first = c => (kindName(c) === e.title ? 0 : 1);
    e.list.sort((a, b) => first(a) - first(b) || called(a).localeCompare(called(b)) || yearOf(b).localeCompare(yearOf(a)));
  }
  return [...got.values()];
}
