// The World Book: a static, hash-routed site. This file shows the shelf, or opens a book and turns its pages. Which books there are: shelf/books.js. The pages of a book are in its world (docs/worlds/<id>/pages.js).
import './shared/view.js';      // first: in the player view it puts the browser's storage aside
import { esc } from './shared/text.js';
import { cloud } from './shared/cloud.js';
import { start } from './shared/prefs.js';
import { view, setTitle, $ } from './shared/page.js';
import { bookOf } from './shelf/books.js';
import { shelfPage } from './shelf/shelf.js';

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = h.split('?');
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), params: new URLSearchParams(query) };
}

const signedIn = () => !cloud.available() || !!(cloud.who() && !cloud.who().off);
let world = null, ready = false;
async function route() {
  const { parts, params } = parseHash(), at = location.hash;
  document.body.classList.toggle('at-shelf', !parts.length);
  if (!parts.length) { window.scrollTo(0, 0); return shelfPage(); }
  if (!ready) {
    view.innerHTML = '<p class="loading">Opening the book…</p>';
    try { world ||= await bookOf(parts).world(); } catch { window.again?.(); return; }      // a file didn't arrive: index.html tries again
    try { await world.open(); ready = true; } catch (e) { view.innerHTML = `<p class="error">Could not load the book data: ${esc(e.message)}</p>`; return; }
    if (location.hash !== at) return;      // somebody turned the page meanwhile, and that page is on its way
  }
  if (!await world.prepare(route)) return;
  const on = world.sectionOf(parts);
  document.querySelectorAll('.nav a').forEach(el => el.classList.toggle('active', el.dataset.nav === on));
  for (const n of ['library', 'story', 'mine']) $(`[data-nav=${n}]`)?.toggleAttribute('hidden', !signedIn()); // ?. because a browser can hold an older index.html for a while
  window.scrollTo(0, 0); if (!world.show(parts, params)) notFound();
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
start();      // the bookmarks, notes and settings saved under this person's code
