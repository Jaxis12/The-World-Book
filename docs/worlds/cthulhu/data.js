// Call of Cthulhu's content: every book is a pack (game-cthulhu-<book>), merged here in book order: the rules first, then campaigns by number.
// A pack: { format: 'world-book-pack', game: 'cthulhu', book: { id, name, short, n }, ...LISTS } (personal/books/cthulhu/pack/SCHEMA.md).
// An entry with an id that's already there is replaced by the later book's. A new book is only a new pack: nothing here changes.
// Rules, monsters, spells and gear are for everyone. Published stories are hidden (2027-01-01): packs with hidden: true, only for the DM and whoever the DM
// lets run one. What a Keeper shows from them reaches the players through reveal.js, which adds it here, marked shown.
import { cloud } from '../../js/shared/cloud.js';
import { shelf } from '../../js/shared/saved.js';
import { esc } from '../../js/shared/text.js';

export const LISTS = ['chapters', 'places', 'people', 'handouts', 'maps', 'timeline', 'rules', 'tables', 'spells', 'tomes', 'artifacts', 'house', 'skills', 'occupations', 'weapons', 'gear', 'art'];
export const COC = { books: [], by: {}, tutorial: null, made: 0 };
for (const k of LISTS) COC[k] = [];
export const CHARS = { str: 'STR', con: 'CON', siz: 'SIZ', dex: 'DEX', int: 'INT', app: 'APP', pow: 'POW', edu: 'EDU' };

const ours = p => p && typeof p === 'object' && p.game === 'cthulhu', isPack = p => ours(p) && !p.tutorial;      // the tutorial's lessons (learn-state.js) come as a pack too, but they're no book
const lessons = got => { const t = got.map(x => x.pack).filter(p => p.tutorial && Array.isArray(p.lessons) && Array.isArray(p.parts)); COC.tutorial = t[t.length - 1] || null; };
let built = null;      // which packs COC was made from
const HID = 'dm-cthulhu-', kept = new Map();
/** The secret stories this person may have, kept in this browser until they change. One that can't be fetched now comes the next time. */
async function hidden() {
  const one = async w => { try {
    let got = kept.get(w.id); if (got?.changed !== w.changed) got = await shelf.get(`pack:${w.id}`).catch(() => null);
    if (got?.changed !== w.changed) { const p = await cloud.call('GET', `/s/${w.id}`); got = { changed: w.changed, pack: JSON.parse(p.data) }; shelf.put(`pack:${w.id}`, got).catch(() => {}); }
    kept.set(w.id, got); return ours(got.pack) ? { id: w.id, changed: got.changed, pack: { ...got.pack, hidden: true } } : null;
  } catch { return null; } };
  return (await Promise.all(cloud.mine().filter(p => p.id.startsWith(HID)).map(one))).filter(Boolean);
}
/** Reads the packs this person has. True when there's any content. */
export async function load() {
  await cloud.packsReady(); let got = cloud.shared().filter(x => ours(x.pack));
  if (!got.some(x => isPack(x.pack)) && cloud.who() && !cloud.who().off) { await cloud.fresh(0).catch(() => {}); got = cloud.shared().filter(x => ours(x.pack)); }
  if (got.length) got = [...got, ...await hidden()];
  const now = got.map(x => `${x.id}@${x.changed}`).sort().join(); if (now !== built) { built = now; build(got.map(x => x.pack)); lessons(got); } return COC.books.length > 0;
}
/** Asks the server what's new, at most once a minute, for a browser that has only some of the packs or old ones. True when the book has changed since it was last read. */
export async function more() {
  if (!cloud.who() || cloud.who().off) return false; const was = built; await cloud.fresh(60000).catch(() => {}); await load(); return built !== was;
}
/** Merges packs in the order of their books. Also used by the tests. */
export function build(packs) {
  for (const k of LISTS) COC[k] = []; COC.books = []; COC.by = {};
  const order = p => (Number.isFinite(p.book?.n) ? p.book.n : 99) * 100 + (Number(p.part) || 0);
  for (const p of [...packs].filter(isPack).sort((a, b) => order(a) - order(b))) {
    const bk = p.book || { id: 'other', name: p.name || 'Another book' }; if (!COC.books.some(b => b.id === bk.id)) COC.books.push(bk);
    for (const k of LISTS) for (const x of p[k] || []) {
      if (!x || (!x.id && k !== 'timeline')) continue; const e = { ...x, src: bk.id, ...(p.hidden ? { hidden: true } : {}) }, i = x.id ? COC[k].findIndex(y => y.id === x.id) : -1;
      if (i < 0) COC[k].push(e); else COC[k][i] = e;
    }
  }
  for (const k of LISTS) COC.by[k] = new Map(COC[k].filter(x => x.id).map(x => [x.id, x]));
  COC.made++; return COC;
}
export const get = (k, id) => COC.by[k]?.get(id);
export const chapterName = id => get('chapters', id)?.name || (id ? id[0].toUpperCase() + id.slice(1) : '');
/** The chapters in the book's order; anything else after them. */
export const chapterAt = id => { const i = COC.chapters.findIndex(c => c.id === id); return i < 0 ? 99 : i; };
const bookOf = id => COC.books.find(b => b.id === id);
export const pageTag = x => { const b = bookOf(x?.src), n = b?.short || b?.name || ''; return n && x?.page ? `<span class="coc-page" title="Where it is in the book">${esc(n)} p.${esc(String(x.page))}</span>` : b?.free ? '<span class="coc-page coc-free" title="From Chaosium’s free rules, not from a book in this World Book">free rules</span>' : ''; };
/** A picture by id. A campaign's own version of a creature (…-masks) uses the bestiary's when it has none. */
export const picOf = id => get('art', id) || get('art', String(id).replace(/-masks$/, ''));
/** Is it ticked in this campaign (list: seen, clues, papers or met)? A saved list keeps 300 things and Masks has more, so a full list goes on in a second one. */
export const ticked = (d, list, key) => !!(d?.[list]?.[key] || d?.[`${list}2`]?.[key]);
export const allTicked = (d, list) => Object.entries({ ...d?.[list], ...d?.[`${list}2`] }).filter(([, v]) => v).map(([k]) => k);
export function setTick(d, list, key, v) { const more = `${list}2`, l = !(key in (d[list] || {})) && (key in (d[more] || {}) || Object.keys(d[list] || {}).length >= 280) ? more : list; d[l] = { ...(d[l] || {}), [key]: v }; }
/** The painting behind a page of the night look (front, or a chapter's), from the packs. Without packs the page is plain dark. */
export const painting = id => { const a = get('art', `bg-${id}`); return a ? `<div class="coc-bg" aria-hidden="true" style="background-image:url(${a.pic})"></div>` : ''; };
/** How far a page of the night look has come apart, 0 to 1: nothing until Sanity is under 45. */
export const fray = san => (Number.isFinite(san) ? Math.max(0, Math.min(1, (45 - san) / 45)) : 0);
const MAD = [['it has seen the board', 72, 16, -9], ['who is writing this', 80, 46, 7], ['the angles are wrong', 66, 78, -5], ['count the doors again', 4, 88, 4]];
export const scrawl = m => (m > 0 ? `<div class="coc-mad" aria-hidden="true">${MAD.slice(0, Math.ceil(m * MAD.length)).map(([t, x, y, r]) => `<span style="left:${x}%;top:${y}%;rotate:${r}deg">${t}</span>`).join('')}</div>` : '');
export async function coverPic() { await load(); return picOf('cover')?.pic || ''; }
export const img = (id, alt = '', cls = '') => { const a = picOf(id); return a ? `<img class="${cls}" src="${a.pic}" width="${a.w}" height="${a.h}" alt="${esc(alt)}" loading="lazy">` : ''; };

const LINK = { p: ['places', 'p'], n: ['people', 'people'], h: ['handouts', 'papers'], s: ['spells', 's'], t: ['tomes', 't'], a: ['artifacts', 'a'], r: ['rules', 'rules'], x: ['tables', 'tables'], m: ['maps', 'maps'] };
export const href = (kind, id) => `#/coc/${LINK[kind][1]}/${id}`;
/** What an id is called, whatever list it's in: { kind, x }. */
export function find(id, kind) { for (const k of [kind, ...Object.keys(LINK)]) { const x = LINK[k] && get(LINK[k][0], id); if (x) return { kind: k, x }; } return null; }
export const nameOf = x => x?.name || x?.title || '';
/** A link to an entry by id, or its name as plain text when no book has it. */
export function link(id, kind, label = '') { const f = find(id, kind); return f ? `<a href="${href(f.kind, f.x.id)}">${esc(label || nameOf(f.x))}</a>` : esc(label || String(id).replace(/-/g, ' ')); }
/** Book text (a little markdown and [[p:id]] links) as HTML. Dice and "Sanity 1/1D6" stay text. */
export function md(t) {
  const inline = s => String(s).split(/(\[\[[a-z]:[a-z0-9-]+(?:\|[^\]]+)?\]\])/g).map(part => { const m = part.match(/^\[\[([a-z]):([a-z0-9-]+)(?:\|([^\]]+))?\]\]$/); return m ? link(m[2], m[1], m[3]) : esc(part); }).join('')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s).,;:]|$)/g, '$1<i>$2</i>');
  const out = []; let list = null, table = null;
  const close = () => { if (list) { out.push(`<${list.t}>${list.rows.map(r => `<li>${r}</li>`).join('')}</${list.t}>`); list = null; } if (table) { out.push(grid(table[0], table.slice(1), inline)); table = null; } };
  for (const line of String(t || '').split('\n')) {
    const l = line.trim(), li = l.match(/^([-*•]|\d+[.)])\s+(.*)/);
    if (/^\|/.test(l)) { if (list) close(); if (!/^\|[\s:|-]+\|$/.test(l)) (table ||= []).push(l.replace(/^\||\|$/g, '').split('|').map(c => c.trim())); continue; }
    if (li) { const tag = /\d/.test(li[1]) ? 'ol' : 'ul'; if (table || (list && list.t !== tag)) close(); (list ||= { t: tag, rows: [] }).rows.push(inline(li[2])); continue; }
    close(); if (!l) continue; const h = l.match(/^(#{1,4})\s+(.*)/); out.push(h ? `<h4>${inline(h[2])}</h4>` : `<p>${inline(l)}</p>`);
  }
  close(); return out.join('');
}
/** A table that scrolls sideways by itself on a phone. */
export const grid = (head, rows, f = esc, hit = -1) => `<div class="coc-scroll"><table class="coc-tab">${head?.length ? `<thead><tr>${head.map(c => `<th scope="col">${f(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${rows.map((r, i) => `<tr${i === hit ? ' class="hit"' : ''}>${r.map(c => `<td>${f(c ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export const plain = t => String(t || '').replace(/\[\[[a-z]:([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m, id, l) => l || nameOf(find(id)?.x) || id.replace(/-/g, ' ')).replace(/^\|[\s:|-]+\|$/gm, '').replace(/[*#]/g, '').replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').trim();
export const brief = (t, n = 130) => { const s = plain(t); return s.length > n ? `${s.slice(0, n - 1).replace(/\s\S*$/, '')}…` : s; };
