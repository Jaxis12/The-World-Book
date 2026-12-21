// How a book in the Grand Library is made: its emblem, its gold work, its back on the shelf, and turning its pages. The spell books and the feat books both use this.
import { esc } from '../../../js/shared/text.js';
import { ribbon } from '../../../js/shared/marks.js';

/** The points of a star or a polygon around the middle of an emblem. Each emblem is drawn for this site, inside a circle of 26 around 50,50. */
export const round = (n, r, skip = 1, turn = -90) => Array.from({ length: n }, (_, i) => { const a = ((i * skip * 360) / n + turn) * (Math.PI / 180); return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`; });
/** A symbol in its ring. mark: the drawing inside it. */
export const sigil = mark => `<svg class="sigil" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="38.5"/>${mark}</svg>`;
export const gem = (x, y, r) => `<g class="gem"><polygon points="${x},${y - r} ${x + r * 0.8},${y} ${x},${y + r} ${x - r * 0.8},${y}"/><path d="M${x - r * 0.8} ${y}h${r * 1.6}M${x} ${y - r}l${-r * 0.3} ${r}l${r * 0.3} ${r}"/></g>`;

/** The gold work on a cover. Every level keeps what the one before had and adds something. */
export function cover(l) {
  const four = art => [['', 0], ['translate(300 0) scale(-1 1)', 1], ['translate(0 420) scale(1 -1)', 2], ['translate(300 420) scale(-1 -1)', 3]].map(([t]) => `<g transform="${t}">${art}</g>`).join('');
  const out = ['<rect x="14" y="14" width="272" height="392" rx="5"/>'];
  if (l >= 1) out.push('<rect x="20" y="20" width="260" height="380" rx="3"/>');
  if (l >= 2) out.push(four('<path d="M20 56h16V20"/>'));
  if (l >= 3) out.push(four('<path d="M42 26c0 14-2 16-16 16M42 26c18 0 26 8 22 18-3 7-12 5-11-1M26 42c0 18 8 26 18 22 7-3 5-12-1-11"/>'));
  if (l >= 4) out.push('<path d="M150 8l9 12-9 12-9-12zM150 388l9 12-9 12-9-12zM20 198l8 12-8 12-8-12zM280 198l8 12-8 12-8-12z"/>', four('<path d="M72 26c18 0 22 9 34 9 10 0 14-9 26-9M26 78c0 22 8 28 8 44 0 18-8 24-8 48"/>'));
  if (l >= 5) out.push(four('<path class="full" d="M14 14h32c-3 14-18 29-32 32z"/>'));
  if (l >= 6) out.push(`<g class="rays">${Array.from({ length: 32 }, (_, i) => { const a = (i * Math.PI) / 16, r = i % 2 ? 98 : 112; return Math.sin(a) > 0.75 ? '' : `<path d="M${(150 + 80 * Math.cos(a)).toFixed(1)} ${(150 + 80 * Math.sin(a)).toFixed(1)}L${(150 + r * Math.cos(a)).toFixed(1)} ${(150 + r * Math.sin(a)).toFixed(1)}"/>`; }).join('')}</g>`);
  if (l >= 7) out.push(gem(28, 28, 9), gem(272, 28, 9), gem(28, 392, 9), gem(272, 392, 9));
  if (l >= 8) out.push('<path class="full" d="M262 96h38v26h-38l-9-13zM262 298h38v26h-38l-9-13z"/>', gem(277, 109, 8), gem(277, 311, 8));
  if (l >= 9) out.push(`<g class="crown">${Array.from({ length: 9 }, (_, i) => { const a = ((i * 27.5 - 200) * Math.PI) / 180, x = 150 + 122 * Math.cos(a), y = 150 + 122 * Math.sin(a); return `<path class="full" style="animation-delay:${-i * 0.7}s" d="M${x.toFixed(1)} ${(y - 7).toFixed(1)}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>`; }).join('')}</g>`);
  // one stud around the symbol for each level
  for (let i = 0; i < l; i++) { const a = ((i * 360) / l - 90) * (Math.PI / 180); out.push(`<circle class="full" cx="${(150 + 73 * Math.cos(a)).toFixed(1)}" cy="${(150 + 73 * Math.sin(a)).toFixed(1)}" r="3.4"/>`); }
  return `<svg class="gold" viewBox="0 0 300 420" preserveAspectRatio="none" aria-hidden="true">${out.join('')}</svg>`;
}
/** A book's back on the shelf. lv: how fine it is, 0 to 9; top: what stands above its name. */
export const spine = ({ href, lv, top, name, sign, say, look = '' }) => `<a class="spine lv${lv} ${look}" href="${href}" aria-label="${esc(`${name}, ${say}`)}" title="${esc(say)}"><b>${top}</b>${lv >= 3 ? sign : ''}<span>${esc(name)}</span>${lv >= 7 ? `<svg class="jewel" viewBox="0 0 20 20" aria-hidden="true">${gem(10, 10, 8)}</svg>` : ''}</a>`;
/** A shelf: its brass plate, its books, and a line about them. */
export const shelf = ({ look = '', sign, name, books, note = '' }) => (books ? `<section class="${look}"><h3 class="plaque">${sign}<span>${esc(name)}</span></h3><div class="shelf">${books}</div>${note ? `<p class="shelf-note">${note}</p>` : ''}</section>` : '');
/** The pages with a list of what's in a book. all: [{ n, tip }]; before: how many pages come before the list. */
export function contents(all, before = 1, PER = 11) {
  const lists = Math.ceil(all.length / PER), first = before + lists;
  return { first, pages: Array.from({ length: lists }, (_, c) => `<h2>Contents${c ? ', continued' : ''}</h2><ol class="bk-toc">${all.slice(c * PER, (c + 1) * PER).map((s, i) => { const to = first + c * PER + i; return `<li><button class="linklike" data-p="${to}"><span>${esc(s.n)}</span><i></i><span>${to + 1}</span></button>${s.tip ? `<small>${esc(s.tip)}</small>` : ''}</li>`; }).join('')}</ol>`) };
}

/** A book you can page through. start: the page to open at, or -1 for the cover. address(page, two pages showing) is its link. */
export function readBook({ view }, { pages, start, look, level, crumb, sign, front, address }) {
  const id = location.hash.split('/')[2];
  const wide = matchMedia('(min-width: 860px)');
  let p = Math.max(0, start), open = start >= 0;
  view.innerHTML = `<section class="page library ${look}"><nav class="crumbs"><a href="#/library?at=${id}">The Grand Library</a> › ${crumb} ${ribbon('book', id, crumb)}</nav><div class="bk-stage"></div>
    <nav class="pager bk-nav"><button class="btn" data-turn="-1">‹ Back a page</button><span role="status"></span><button class="btn" data-turn="1">Turn the page ›</button></nav></section>`;
  const root = view.firstElementChild, stage = root.querySelector('.bk-stage'), nav = root.querySelector('.bk-nav');
  const draw = (dir = 0) => {
    const two = wide.matches, step = two ? 2 : 1; nav.hidden = !open;
    if (!open) { stage.innerHTML = `<button class="bk-cover lv${level}" data-opens>${front}</button>`; return; }
    p = Math.max(0, Math.min(pages.length - 1, p)); if (two) p -= p % 2;
    stage.innerHTML = `<div class="bk lv${level} ${dir > 0 ? 'fwd' : dir < 0 ? 'rev' : ''}">${[p, p + 1].slice(0, step).map(i => `<article class="bk-page">${pages[i] || `<div class="bk-title">${sign}</div>`}${pages[i] ? `<footer>${i + 1}</footer>` : ''}</article>`).join('')}</div>`;
    nav.querySelector('[data-turn="-1"]').textContent = p ? '‹ Back a page' : '‹ Close the book';
    nav.querySelector('[data-turn="1"]').disabled = p + step >= pages.length;
    nav.querySelector('span').textContent = `${two && pages[p + 1] ? `Pages ${p + 1} and ${p + 2}` : `Page ${p + 1}`} of ${pages.length}`;
    history.replaceState(null, '', address(p, two));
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
