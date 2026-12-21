// The World Book: a static, hash-routed site. This file opens the world and switches pages; the pages themselves are in the world (docs/worlds/dnd/pages.js).
import { esc } from './shared/text.js';
import { signedIn } from '../worlds/dnd/characters/players.js';
import { start } from './shared/prefs.js';
import { view, setTitle, $ } from './shared/page.js';
import { open, sectionOf, prepare, show } from '../worlds/dnd/pages.js';

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = h.split('?');
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), params: new URLSearchParams(query) };
}

let ready = null;
async function route() {
  if (!ready) {
    view.innerHTML = '<p class="loading">Opening the book…</p>';
    try { await open(); ready = true; } catch (e) { view.innerHTML = `<p class="error">Could not load the book data: ${esc(e.message)}</p>`; return; }
  }
  if (!await prepare(route)) return;
  const { parts, params } = parseHash(), on = sectionOf(parts);
  document.querySelectorAll('.nav a').forEach(el => el.classList.toggle('active', el.dataset.nav === on));
  for (const n of ['story', 'mine']) $(`[data-nav=${n}]`)?.toggleAttribute('hidden', !signedIn()); // ?. because a browser can hold an older index.html for a while
  window.scrollTo(0, 0); if (!show(parts, params)) notFound();
}
function notFound() {
  setTitle('Not found');
  view.innerHTML = `<section class="page"><h1>Page not found</h1><p>That page isn't in the book. <a href="#/monsters">Browse monsters</a> or <a href="#/">go to the cover</a>.</p></section>`;
}

window.addEventListener('hashchange', route);
document.addEventListener('keydown', e => {
  if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) {
    const s = $('input[type=search]'); if (s) { e.preventDefault(); s.focus(); }
  }
});
route();
start();      // the bookmarks, notes and settings saved under this person's code
