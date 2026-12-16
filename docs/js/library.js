// The Grand Magic Library, a first look: a book for each school and level, read like a book.
// #/library is the shelf, #/library/conjuration-1 a book, #/library/conjuration-1/goodberry a page in it.
import { esc } from './statblock.js';
import { spellText, shortTime } from './builder.js';
import { bookRules, gate } from './players.js';
import { slug, marks, casters } from './spells.js';

const SHELF = 'Conjuration';      // the one shelf that's built so far
const SAY = { Conjuration: 'Magic that brings things here from somewhere else: creatures, objects, fog, and sometimes you.' };
const NUM = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth'], ROMAN = ['✦', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
const title = l => (l ? `${NUM[l]} Level` : 'Cantrips');
const star = n => { const p = Array.from({ length: n }, (_, i) => { const a = (i * 2 * Math.PI * Math.floor((n - 1) / 2)) / n - Math.PI / 2; return `${(50 + 38 * Math.cos(a)).toFixed(1)},${(50 + 38 * Math.sin(a)).toFixed(1)}`; }); return `<svg class="sigil" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="38"/><polygon points="${p.join(' ')}"/></svg>`; };

export async function libraryRoute([book, at], site) {
  const { view, setTitle } = site, here = location.hash;
  if (gate(site, 'Grand Magic Library')) return;
  let R;
  try { R = await bookRules(() => { view.innerHTML = '<p class="loading">Finding the right shelf…</p>'; }); } catch (e) { view.innerHTML = `<p class="error">Could not load the spells: ${esc(e.message)}</p>`; return; }
  if (location.hash !== here) return;
  const of = l => R.spells.filter(s => s.s === SHELF && s.l === l).sort((a, b) => a.n.localeCompare(b.n));
  const level = /^conjuration-\d$/.test(book || '') ? Number(book.slice(-1)) : null, spells = level === null ? [] : of(level);
  if (!spells.length) {
    setTitle('Grand Magic Library');
    view.innerHTML = `<section class="page library"><h1>The Grand Magic Library</h1><p class="lede small">A first look, with one shelf: ${SHELF}. Each book holds that school’s spells for one level.</p>
      <h2>${SHELF}</h2><div class="shelf">${ROMAN.map((r, l) => { const n = of(l).length; return n ? `<a class="spine" href="#/library/conjuration-${l}" aria-label="${title(l)}, ${n} spells"><b>${r}</b><span>${SHELF}</span><small>${n}</small></a>` : ''; }).join('')}</div>
      <p><a href="#/spells">Back to the spell list</a></p></section>`; return;
  }
  setTitle(`${SHELF}, ${title(level)}`);
  const wide = matchMedia('(min-width: 860px)'), pages = [
    `<div class="bk-title">${star(7)}<h2>${SHELF}</h2><p>${title(level)}</p><p class="hint">${SAY[SHELF]}</p></div>`,
    `<h2>Contents</h2><ol class="bk-toc">${spells.map((s, i) => `<li><button class="linklike" data-p="${i + 2}"><span>${esc(s.n)}</span><i></i><span>${i + 3}</span></button><small>${esc(shortTime(s.t))} · ${esc(s.r || '')}</small></li>`).join('')}</ol>`,
    ...spells.map(s => `<h2>${esc(s.n)}</h2><p>${marks(s)}</p><div class="bk-text">${spellText(s)}</div>${casters(R, s)}`)];
  const found = spells.findIndex(s => slug(s.n) === at);
  let p = found >= 0 ? found + 2 : 0, open = found >= 0;
  view.innerHTML = `<section class="page library"><nav class="crumbs"><a href="#/library">Grand Magic Library</a> › ${SHELF}, ${title(level)}</nav><div class="bk-stage"></div>
    <nav class="pager bk-nav"><button class="btn" data-turn="-1">‹ Back a page</button><span role="status"></span><button class="btn" data-turn="1">Turn the page ›</button></nav>
    <p class="hint">You can also use the arrow keys or swipe.</p></section>`;
  const root = view.firstElementChild, stage = root.querySelector('.bk-stage'), nav = root.querySelector('.bk-nav');
  const draw = (dir = 0) => {
    const two = wide.matches, step = two ? 2 : 1; nav.hidden = !open;
    if (!open) { stage.innerHTML = `<button class="bk-cover" data-opens><span>${star(7)}</span><strong>${SHELF}</strong><em>${title(level)}</em><small>${spells.length} spells · open the book</small></button>`; return; }
    p = Math.max(0, Math.min(pages.length - 1, p)); if (two) p -= p % 2;
    stage.innerHTML = `<div class="bk ${dir > 0 ? 'fwd' : dir < 0 ? 'rev' : ''}">${[p, p + 1].slice(0, step).map(i => `<article class="bk-page">${pages[i] || ''}${pages[i] ? `<footer>${i + 1}</footer>` : ''}</article>`).join('')}</div>`;
    nav.querySelector('[data-turn="-1"]').textContent = p ? '‹ Back a page' : '‹ Close the book';
    nav.querySelector('[data-turn="1"]').disabled = p + step >= pages.length;
    nav.querySelector('span').textContent = `${two && pages[p + 1] ? `Pages ${p + 1} and ${p + 2}` : `Page ${p + 1}`} of ${pages.length}`;
    const s = spells[p - 2]; history.replaceState(null, '', `#/library/${book}${s ? `/${slug(s.n)}` : ''}`);
  };
  const turn = d => { const step = wide.matches ? 2 : 1; if (!open) { if (d > 0) { open = true; draw(1); } return; } if (p + d * step < 0) { open = false; return draw(); } if (p + d * step >= pages.length) return; p += d * step; draw(d); };
  root.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('opens' in b.dataset) { open = true; draw(1); } if (b.dataset.turn) turn(Number(b.dataset.turn)); if (b.dataset.p) { const to = Number(b.dataset.p), d = to - p; p = to; draw(d); stage.scrollIntoView({ block: 'start' }); } });
  let x0 = null;
  stage.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  stage.addEventListener('touchend', e => { if (!x0) return; const dx = e.changedTouches[0].clientX - x0[0], dy = e.changedTouches[0].clientY - x0[1]; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) turn(dx < 0 ? 1 : -1); });
  const key = e => { if (!root.isConnected) return document.removeEventListener('keydown', key); if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); };
  document.addEventListener('keydown', key);
  const size = () => { if (!root.isConnected) return wide.removeEventListener('change', size); draw(); };
  wide.addEventListener('change', size);
  draw();
}
