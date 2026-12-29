// What's in the books. Bought content is never in this repo: it arrives as private packs (game-<id>-<book>) for anybody signed in with a code, and
// what gives a story away as dm-<id>-<campaign>, which only the site's DM gets and whoever the DM lets run it (store.js, letRun).
// Why and how: systems/foundation.md, "Private packs and expansions". A full example with links, versions and pictures: worlds/cyberpunkred/data.js.
import { cloud } from '../../js/shared/cloud.js';
import { shelf } from '../../js/shared/saved.js';
import { esc } from '../../js/shared/text.js';
import { world } from './world.js';

export const G = world.id;
/** The lists a pack may have. A new kind of entry: a word here, and a line in KIND in pages.js. */
export const LISTS = ['rules', 'tables', 'items', 'creatures', 'people', 'places'];
/** BOOK.<list> is a list, BOOK.by.<list>[id] one entry. */
export const BOOK = { books: [], by: {} };
for (const k of LISTS) { BOOK[k] = []; BOOK.by[k] = {}; }

const isPack = p => p && typeof p === 'object' && p.game === G, HID = `dm-${G}-`, kept = new Map(); let built = null;
/** The hidden packs this person may have, kept in this browser until they change. One that can't be fetched now comes the next time. */
async function hidden() {
  const out = [];
  for (const w of cloud.mine().filter(p => p.id.startsWith(HID))) try {
    let got = kept.get(w.id); if (got?.changed !== w.changed) got = await shelf.get(`pack:${w.id}`).catch(() => null);
    if (got?.changed !== w.changed) { const p = await cloud.call('GET', `/s/${w.id}`); got = { changed: w.changed, pack: JSON.parse(p.data) }; shelf.put(`pack:${w.id}`, got).catch(() => {}); }
    kept.set(w.id, got); out.push({ id: w.id, ...got });
  } catch { /* the next time */ }
  return out;
}
/** Reads the packs this person has. True when there's any content. */
export async function load() {
  await cloud.packsReady(); let got = cloud.shared().filter(x => isPack(x.pack));
  if (!got.length && cloud.who() && !cloud.who().off) { await cloud.fresh(0).catch(() => {}); got = cloud.shared().filter(x => isPack(x.pack)); }
  if (got.length) got = [...got, ...(await hidden()).filter(x => isPack(x.pack))];
  const now = got.map(x => `${x.id}@${x.changed}`).sort().join(); if (now !== built) { built = now; build(got.map(x => x.pack)); } return BOOK.books.length > 0;
}
/** Asks the server what's new, at most once a minute. True when the content changed. */
export async function more() { if (!cloud.who() || cloud.who().off) return false; const was = built; await cloud.fresh(60000).catch(() => {}); await load(); return built !== was; }
/** Puts the packs together, the core book first. A newer book's entry goes on top; the older ones stay in its `older`, each with its book and page (nothing is ever dropped). */
export function build(packs) {
  BOOK.books = []; for (const k of LISTS) BOOK[k] = []; const order = p => (p.book?.id === 'core' ? 0 : Number(p.book?.n) || 99) * 100 + (Number(p.part) || 0);
  for (const p of [...packs].filter(isPack).sort((a, b) => order(a) - order(b))) {
    const bk = p.book || { id: 'core', name: 'Core' }; if (!BOOK.books.some(b => b.id === bk.id)) BOOK.books.push(bk);
    for (const k of LISTS) for (const x of Array.isArray(p[k]) ? p[k] : []) {
      if (!x || typeof x !== 'object' || !x.id) continue; const e = { ...x, src: bk.id }, i = BOOK[k].findIndex(y => y.id === x.id), had = BOOK[k][i];
      if (!had) BOOK[k].push(e); else if (k === 'tables' && x.add) BOOK[k][i] = { ...had, rows: [...(had.rows || []), ...(x.rows || [])] }; else { const { older = [], ...was } = had; BOOK[k][i] = { ...e, older: [was, ...older] }; }
    }
  }
  for (const k of LISTS) BOOK.by[k] = Object.assign(Object.create(null), Object.fromEntries(BOOK[k].map(x => [x.id, x]))); return BOOK;
}
export const get = (list, id) => BOOK.by[list]?.[id];
export const nameOf = x => x?.name || x?.title || '';
/** Where an entry is in the book: "Core p. 12". Every entry shows it (the owner's rule). */
export const pageTag = x => { const b = BOOK.books.find(y => y.id === x?.src); return x?.page ? `${b?.short || b?.name || 'Core'} p. ${x.page}` : ''; };
/** A little markdown as HTML: paragraphs, lists, headings, **bold**. */
export function md(t) {
  const line = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  return String(t || '').split(/\n{2,}/).map(p => p.trim()).filter(Boolean).map(p => { const l = p.split('\n'); return l.every(x => /^[-*] /.test(x)) ? `<ul>${l.map(x => `<li>${line(x.slice(2))}</li>`).join('')}</ul>` : /^#+ /.test(p) ? `<h3>${line(p.replace(/^#+ /, ''))}</h3>` : `<p>${l.map(line).join('<br>')}</p>`; }).join('');
}
