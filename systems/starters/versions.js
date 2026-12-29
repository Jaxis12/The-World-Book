// STARTER: the same thing from several books as one entry, and several kinds of one thing under one heading. Copy to docs/worlds/<id>/versions.js.
// Imports nothing. The full version, which also uses shared art, is D&D's; how it works and its traps: systems/library.md, "Versions and kinds in one entry".
//
// An entry: { id, name, year, book, twin, group, who, level }     twin: id of the newer version when it got another name. group: a heading the book itself gives.
//                                                                who: true for a named person, who is never one of a kind.
// Two different ideas: a VERSION is the same thing again (another book or year), a KIND is a different thing of the same sort.

/** The name without what only tells versions apart: "Moss Beasts (2014)" and "Moss Beast" are one. */
export const plainName = n => String(n).toLowerCase().replace(/\s*\(\d{4}\)/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/([^s])s$/, '$1');
/** Who belongs with whom. Work this out over ALL entries once, and filter afterwards: otherwise the groups change while somebody types a search.
    rules: [[pattern, heading]], the most telling first. Print your whole real list with them before you build on it. */
export function group(all, rules = []) {
  const up = new Map(all.map(e => [e.id, e.id])), top = id => { while (up.get(id) !== id) id = up.get(id); return id; }, join = (a, b) => { if (up.has(a) && up.has(b)) up.set(top(a), top(b)); };
  const named = new Map();
  for (const e of all) { if (!e.who) { const k = plainName(e.name); if (named.has(k)) join(e.id, named.get(k)); else named.set(k, e.id); } if (e.twin) join(e.id, e.twin); }
  const heading = new Map(); for (const e of all) { const t = top(e.id), h = e.who ? '' : e.group || rules.find(([p]) => p.test(e.name))?.[1] || ''; if (h && !heading.has(t)) heading.set(t, h); }
  return new Map(all.map(e => { const t = top(e.id); return [e.id, { version: t, heading: heading.get(t) || '' }]; }));
}
const newest = (a, b) => (b.year || 0) - (a.year || 0) || String(a.book || '').localeCompare(String(b.book || ''));
/** What to draw for the rows left after filtering: [{ key, title, kinds: [{ title, list: [newest, older...] }] }]. One kind keeps its own name; more get the heading. */
export function entries(rows, groups) {
  const out = new Map();
  for (const e of rows) { const g = groups.get(e.id), key = g.heading ? `h:${g.heading}` : `v:${g.version}`; if (!out.has(key)) out.set(key, new Map()); const kinds = out.get(key); if (!kinds.has(g.version)) kinds.set(g.version, []); kinds.get(g.version).push(e); }
  return [...out].map(([key, kinds]) => {
    const list = [...kinds.values()].map(v => { v.sort(newest); return { title: v[0].name, list: v }; }).sort((a, b) => (a.list[0].level || 0) - (b.list[0].level || 0) || a.title.localeCompare(b.title));
    return { key, title: list.length > 1 ? key.slice(2) : list[0].title, kinds: list };
  }).sort((a, b) => a.title.localeCompare(b.title));
}
/** The button's words for one version: its year, else its book. If two would read the same, both. */
export function versionName(e, list) { const short = x => String(x.year || x.book || x.name); return list.filter(x => short(x) === short(e)).length > 1 ? [e.year, e.book, e.name].filter(Boolean).join(' · ') : short(e); }
