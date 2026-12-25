// Every campaign and voyage from every World Book on one page: by genre, then the one used last on top.  #/campaigns
// Each book gives its own (campaigns() in its pages.js). A new game shows up here by itself, under the `genre` it has in books.js.
import { esc } from '../shared/text.js';
import { book } from '../shared/saved.js';
import { cloud } from '../shared/cloud.js';
import { view, setTitle } from '../shared/page.js';
import { BOOKS, mayOpen, wordOf } from './books.js';

const DAY = 86400000, start = t => new Date(new Date(t).setHours(0, 0, 0, 0)).getTime();
/** When something was last changed, in words. */
export function ago(t, now = Date.now()) {
  if (!t) return 'Not used yet'; const d = Math.round((start(now) - start(t)) / DAY); if (d <= 0) return 'Last used today'; if (d === 1) return 'Last used yesterday'; if (d < 14) return `Last used ${d} days ago`;
  return `Last used ${new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })}`;
}
/** The newest change to a campaign of another game (saved things of kind 'a'): the campaign itself, or anything that names it as `v`. One that changed hands keeps its old ids in `past`. */
export function lastUsed(id, items) {
  const own = items.find(i => i.id === id), ids = new Set([id, ...(Array.isArray(own?.d?.past) ? own.d.past : [])]); return items.reduce((t, i) => (i.id === id || ids.has(i.d?.v) ? Math.max(t, i.changed || 0) : t), 0);
}
/** [{ genre, list }]: genres from A to Z, in each the one used last first, and the finished ones at the end. */
export function byGenre(all) {
  const out = new Map(); for (const c of all) out.set(c.genre, [...(out.get(c.genre) || []), c]);
  return [...out].sort(([a], [b]) => a.localeCompare(b)).map(([genre, l]) => ({ genre, list: l.sort((a, b) => !!a.over - !!b.over || (b.last || 0) - (a.last || 0) || a.name.localeCompare(b.name)) }));
}

let stop = null;
/**
 * A page of the shelf that lists something out of every book: { title, at: its address, foot: the heading over the books' own lists, own(b): a book's own list,
 * look(b, world): resolves with [{ name, last, over, ... }], row(c): its card, none: what to say when there's nothing, thing(b): what it's called, start(again): anything to fetch first }.
 */
export function listing({ title, at, foot, own, look, row, none, thing, start: first }) {
  stop?.(); setTitle(title); const books = BOOKS.filter(b => !b.dark && mayOpen(b, cloud.who())), got = new Map(), failed = new Set(); let shown = '';
  view.innerHTML = `<div class="sh-page sh-all"><header class="sh-top"><h1>${title}</h1><nav aria-label="The shelf">${[['#/campaigns', 'Campaigns'], ['#/characters', 'Your characters'], ['#/', 'Back to the shelf']].map(([h, l]) => `<a class="sh-btn" href="${h}"${h === at ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav></header><div class="sh-list" aria-live="polite"></div>
    <footer class="sh-more"><h2>${foot}</h2><div>${books.map(b => `<a class="sh-btn" href="${own(b)}">${esc(b.name)}</a>`).join('')}</div></footer></div>`;
  const root = view.firstElementChild, host = root.querySelector('.sh-list');
  const draw = () => {
    const all = [...got.values()].flat(), busy = got.size + failed.size < books.length;
    const html = `${byGenre(all).map(g => `<section><h2>${esc(g.genre)}</h2><ul>${g.list.map(c => `<li>${row(c)}</li>`).join('')}</ul></section>`).join('')}${busy ? '<p>Looking…</p>' : all.length ? '' : `<p>${none}</p>`}${failed.size ? `<p>Couldn’t get the ${[...failed].map(i => esc(`${BOOKS[i].name} ${thing(BOOKS[i])}`)).join(' or the ')}. Check your connection and open this page again.</p>` : ''}`;
    if (html === shown) return; const was = host.contains(document.activeElement) ? document.activeElement.dataset : null; host.innerHTML = shown = html; if (was) [...host.querySelectorAll('.sh-camp')].find(x => x.dataset.b === was.b && x.dataset.c === was.c)?.focus();
  };
  const read = b => { const i = BOOKS.indexOf(b); return b.world().then(w => look(b, w)).then(l => { got.set(i, l.map(c => ({ ...c, book: i, genre: b.genre }))); failed.delete(i); }, () => { if (!got.has(i)) failed.add(i); }).then(() => root.isConnected && draw()); }, again = () => root.isConnected && books.forEach(read);
  let t = 0; const off = book.listen(() => { if (!root.isConnected) return stop?.(); clearTimeout(t); t = setTimeout(again, 400); }); stop = () => { off(); clearTimeout(t); stop = null; };      // what's new online arrives while the page is open
  draw(); again(); first?.(again); book.ready().then(() => book.fresh(3000)).catch(() => {}); return host;
}
/** What every card has in common: which one it is, and its book's colours. */
export const mark = c => `class="sh-camp" data-b="${c.book}" data-c="${esc(c.id)}" style="--c:${BOOKS[c.book].cover};--k:${BOOKS[c.book].trim}"`;

export function campaignsPage() {
  const host = listing({ title: 'Campaigns and voyages', at: '#/campaigns', foot: 'Start or manage one', own: b => b.manage || b.story, thing: wordOf, none: 'No campaigns yet. Pick a World Book below to start one.',
    look: async (b, w) => { const l = await w.campaigns(), items = book.all('a'); return l.map(c => ({ ...c, chars: c.chars || [], last: c.last ?? lastUsed(c.id, items) })); },
    row: c => `<button type="button" ${mark(c)}><b>${esc(c.name)}</b><span>${esc(BOOKS[c.book].name)}${c.over ? ' · Finished' : ''}</span><span>${esc(c.chars.join(', ')) || 'No characters yet'}</span><time>${ago(c.last)}</time></button>` });
  host.onclick = async e => { const x = e.target.closest('.sh-camp'); if (!x) return; const b = BOOKS[+x.dataset.b]; (await b.world()).choose(x.dataset.c); location.hash = b.story || '#/story'; };
}
