// The World Book: a static, hash-routed site. This file shows the shelf, or opens a book and turns its pages. Which books there are: shelf/books.js. The pages of a book are in its world (docs/worlds/<id>/pages.js).
import './shared/view.js';      // first: in the player view it puts the browser's storage aside
import { esc } from './shared/text.js';
import { cloud } from './shared/cloud.js';
import { start } from './shared/prefs.js';
import { start as wide } from './shared/emperor.js';
import { view, setTitle, $ } from './shared/page.js';
import { bookOf, mayOpen, onShelf } from './shelf/books.js';
import { shelfPage } from './shelf/shelf.js';
import { campaignsPage } from './shelf/campaigns.js';
import { charactersPage } from './shelf/characters.js';
import { builderPage, tab } from './maps/builder.js';

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = h.split('?');
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), params: new URLSearchParams(query) };
}

const signedIn = () => !cloud.available() || !!(cloud.who() && !cloud.who().off);
const worlds = new Map(), ready = new Set(), NAV = $('.nav')?.innerHTML;
let world = null;
async function route() {
  const { parts, params } = parseHash(), at = location.hash;
  document.body.classList.toggle('at-shelf', onShelf(parts));
  if (onShelf(parts)) { window.scrollTo(0, 0); delete document.body.dataset.book; world = null; return !parts.length || !signedIn() ? shelfPage() : parts[0] === 'characters' ? charactersPage() : campaignsPage(); }      // the shelf wears no book's colours
  const b = bookOf(parts);
  if (!mayOpen(b, cloud.who()) && cloud.available()) { location.hash = '#/'; return; }      // a book the DM hasn't opened for them: back to the shelf
  if (!ready.has(b.id)) {
    view.innerHTML = '<p class="loading">Opening the book…</p>';
    try { if (!worlds.has(b.id)) worlds.set(b.id, await b.world()); } catch { window.again?.(); return; }      // a file didn't arrive: index.html tries again
    try { await worlds.get(b.id).open(); ready.add(b.id); } catch (e) { view.innerHTML = `<p class="error">Could not load the book data: ${esc(e.message)}</p>`; return; }
    if (location.hash !== at) return;      // somebody turned the page meanwhile, and that page is on its way
  }
  if (world !== worlds.get(b.id)) { world = worlds.get(b.id); const n = $('.nav'); if (n) n.innerHTML = (world.nav || NAV) + tab(b); document.body.dataset.book = b.id; }      // each book has its own sections
  if (!await world.prepare(route)) return;
  const maps = (b.at ? parts[1] : parts[0]) === 'mapbuilder', on = maps ? 'mapbuilder' : world.sectionOf(parts);      // the map builder is the same in every book
  document.querySelectorAll('.nav a').forEach(el => el.classList.toggle('active', el.dataset.nav === on));
  for (const n of ['library', 'story', 'mine']) $(`[data-nav=${n}]`)?.toggleAttribute('hidden', !signedIn()); // ?. because a browser can hold an older index.html for a while
  window.scrollTo(0, 0); if (maps) { world.leave?.(); return builderPage(b, world, params); } if (!world.show(parts, params)) notFound();
}
function notFound() {
  setTitle('Not found');
  view.innerHTML = `<section class="page"><h1>Page not found</h1><p>That page isn't in the book. <a href="#/monsters">Browse monsters</a> or <a href="#/cover">go to the cover</a>.</p></section>`;
}

window.addEventListener('hashchange', route);
document.addEventListener('keydown', e => {
  if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) {
    const s = $('input[type=search]'); if (s) { e.preventDefault(); s.focus(); }
  }
});
route();
document.body.classList.toggle('inside', new URLSearchParams(location.search).has('inside')); wide(); start();      // the bookmarks, notes and settings saved under this person's code
