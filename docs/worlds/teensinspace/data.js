// What's in the book: packs (game-teensinspace-<book>) merged in book order. An entry with an id that's already there replaces it.
// Whoever may open this book may read all of it, the GM's chapter too. Only what people write in a campaign can be hidden.
import { cloud } from '../../js/shared/cloud.js';
import { esc } from '../../js/shared/text.js';

export const G = 'teensinspace';
export const LISTS = ['rules', 'stats', 'dice', 'difficulties', 'bands', 'wounds', 'species', 'variants', 'tropes', 'improvements', 'shipimps', 'shipclasses', 'shipsizes', 'shiptypes', 'shipstyles', 'ftl', 'questions', 'gear', 'house', 'art'];
export const TS = { books: [], prices: null, by: {} };
for (const k of LISTS) { TS[k] = []; TS.by[k] = new Map(); }
/** The six stats: the rules of the site need their names even before the book is there. */
export const STATS = { brains: 'Brains', brawn: 'Brawn', fight: 'Fight', flight: 'Flight', charm: 'Charm', grit: 'Grit' };
export const DICE = [20, 12, 10, 8, 6, 4];

/** The tutorial's lessons are a pack of this game too, but not a book: learn.js reads those. */
const isPack = p => p && typeof p === 'object' && p.game === G && !p.tutorial;
let built = '';
/** Reads the packs this person has, again only when they changed. True when there's any content. */
export async function load() {
  await cloud.packsReady(); let got = cloud.shared().filter(x => isPack(x.pack));
  if (!got.length && cloud.who() && !cloud.who().off) { await cloud.fresh(0).catch(() => {}); got = cloud.shared().filter(x => isPack(x.pack)); }
  const now = got.map(x => `${x.id}@${x.changed}`).sort().join(); if (now !== built) { built = now; build(got.map(x => x.pack)); } return TS.books.length > 0;
}
/** Asks the server what's new, at most once a minute. True when the book changed since it was last read. */
export async function more() { if (!cloud.who() || cloud.who().off) return false; const was = built; await cloud.fresh(60000).catch(() => {}); await load(); return built !== was; }
export function build(packs) {
  for (const k of LISTS) TS[k] = []; TS.books = []; TS.prices = null; const order = p => (p.book?.id === 'core' ? 0 : Number(p.book?.n) || 99) * 100 + (Number(p.part) || 0);
  for (const p of [...packs].filter(isPack).sort((a, b) => order(a) - order(b))) {
    const bk = p.book || { id: 'core', name: 'Core Rulebook' }; if (!TS.books.some(b => b.id === bk.id)) TS.books.push(bk); if (p.prices) TS.prices = p.prices;
    for (const k of LISTS) for (const x of p[k] || []) { if (!x?.id) continue; const e = { ...x, src: bk.id }, i = TS[k].findIndex(y => y.id === x.id); if (i < 0) TS[k].push(e); else TS[k][i] = e; }
  }
  for (const k of LISTS) TS.by[k] = new Map(TS[k].map(x => [x.id, x])); return TS;
}
export const get = (k, id) => TS.by[k]?.get(id);
export const nameOf = (k, id) => get(k, id)?.name || id || '';
/** What people read: the text written out in full where the pack has it, otherwise the short one. at: 'text', 'questions.0.t'... */
export const long = (x, at = 'text') => x?.full?.[at] || at.split('.').reduce((o, k) => o?.[k], x) || '';
/** The same as HTML, without a paragraph around a single line. */
export const longIn = (x, at = 'text') => { const h = md(long(x, at)); return h.indexOf('<p>', 1) < 0 && !/<[uo]l>/.test(h) ? h.replace(/^<p>|<\/p>$/g, '') : h; };
const short = id => TS.books.find(b => b.id === id)?.short || 'Core';
/** Where it is in the book. */
export const pageTag = x => (x?.page ? `<span class="ts-page" title="Where it is in the book">${esc(short(x.src))} p.${x.page}</span>` : '');
/** The book's cover, for the shelf: only there once the pack is. */
export async function coverPic() { await load(); return TS.art.find(a => a.set === 'cover')?.pic || null; }

/** One of the book's paintings behind the ship's glass, where a page has one. Nothing when the pack isn't there. */
export const windowPic = set => { const a = TS.art.find(x => x.set === set); return a ? `<div class="ts-window w-${set}"><img src="${a.pic}" width="${a.w}" height="${a.h}" alt=""></div>` : ''; };
/** The painting a campaign's pages fade out of. */
export const sky = () => { const a = TS.art.find(x => x.set === 'space'); return a ? `<div class="ts-sky" aria-hidden="true"><img src="${a.pic}" alt=""></div>` : ''; };

/** A little markdown as HTML: **bold**, - lists, 1. lists, # headings. */
export function md(t) {
  const line = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|\W)\*([^*\s][^*]*)\*(?=\W|$)/g, '$1<i>$2</i>'), out = []; let list = null;
  const close = () => { if (list) out.push(`<${list.t}>${list.rows.map(r => `<li>${r}</li>`).join('')}</${list.t}>`); list = null; };
  for (const raw of String(t || '').split('\n')) {
    const l = raw.trim(), li = l.match(/^([-*]|\d+[.)])\s+(.*)/), h = l.match(/^#{1,4}\s+(.*)/);
    if (li) { const tag = /\d/.test(li[1]) ? 'ol' : 'ul'; if (list && list.t !== tag) close(); (list ||= { t: tag, rows: [] }).rows.push(line(li[2])); continue; }
    close(); if (h) out.push(`<h4>${line(h[1])}</h4>`); else if (l) out.push(`<p>${line(l)}</p>`);
  }
  close(); return out.join('');
}
export const signed = n => (n > 0 ? `+${n}` : String(n));
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "+5 to +9", "20 or more". */
export const span = (from, to, sign = false) => { const s = n => (sign ? signed(n) : n); return from === null || from === undefined ? `${s(to)} or less` : to === null || to === undefined ? `${s(from)} or more` : from === to ? `${s(from)}` : `${s(from)} to ${s(to)}`; };
export const within = (list, n) => list.find(b => (b.from ?? -Infinity) <= n && n <= (b.to ?? Infinity));
