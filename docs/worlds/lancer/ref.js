// Look up: the way into everything the books hold. #/ln/look (one search, all lists), #/ln/look/<list>, #/ln/look/<list>/<id>, #/ln/look/books/<book>.
// How an entry is drawn: refdraw.js. Lists: reflist.js. Dice: refroll.js. Frames and enemies have fuller pages: gear.js, enemies.js.
import { esc } from '../../js/shared/text.js';
import { LN, LISTS, bookOf, get, grid, href, md, nameOf, pageTag, plural } from './data.js';
import { crumb, empty, page, panel, sheet } from './look.js';
import { GROUPS, INFO, body, factBox, isFleet, match, mentions, readings, sorted, underTitle, usedBy } from './refdraw.js';
import { item, keep, listPage } from './reflist.js';
import { roller, wire } from './refroll.js';
import { inSky, mapOf, others, painting, picFor, stand } from './refpic.js';
import { framePage } from './gear.js';
import { blockPage } from './enemies.js';

const HOME = '#/ln/look', isList = k => k !== 'art' && LISTS.includes(k);
export async function view(parts, params, site) {
  await sheet('ref.css'); if (!location.hash.startsWith(HOME)) return; const [, , k, id] = parts;
  if (!k) return front(site, params); if (k === 'books') return bookPage(site, id);
  if (!isList(k)) return lost(site, 'There’s no such list here.'); if (id === undefined) return listPage(site, { list: k, crumbs: crumb(HOME, 'Look up'), params });
  const x = get(k, id); return x ? entryPage(site, k, x, { params }) : lost(site, `Your books have nothing called “${esc(id.replace(/-/g, ' '))}” in ${esc(INFO[k].name.toLowerCase())}.`, crumb(href(k), INFO[k].name));
}
const lost = (site, words, crumbs = crumb(HOME, 'Look up')) => page(site, { title: 'Not in your books', lede: words, crumbs, sky: 'look' });

/** One search over everything, and all lists in groups. */
function front(site, params) {
  const q0 = new URLSearchParams(params || '').get('q') || '', size = k => { const [l, fleet] = k.split(':'); return LN[l].filter(x => (fleet ? isFleet(x) : !isFleet(x) || INFO[l].sky === 'fleet' || INFO[l].sky === 'missions')).length; };
  const link = k => { const [l, fleet] = k.split(':'), n = size(k); return n ? `<li><a href="${href(l)}${fleet ? '?game=battlegroup' : ''}"><b>${esc(INFO[l].name)}</b> <em>${n}</em><span>${esc(INFO[l].what)}</span></a></li>` : ''; };
  const root = page(site, { title: 'Look up', lede: `Everything in your ${plural(LN.books.length, 'book')}. Search it all at once, or open a list.`, cls: 'ref', sky: 'look', body: `<form class="ref-find ref-big" role="search"><label class="ref-q"><span>Search everything</span><input type="search" name="q" autocomplete="off" value="${esc(q0)}"></label></form><div class="ref-found" role="region" aria-live="polite" aria-label="What was found"></div>
    <div class="ref-index">${GROUPS.map(([name, says, l]) => [name, says, l.map(link).join('')]).filter(g => g[2]).map(([name, says, l]) => `<section><header><h2>${esc(name)}</h2><p>${esc(says)}</p></header><ul>${l}</ul></section>`).join('')}<section><header><h2>By book</h2><p>What each one holds.</p></header><ul>${LN.books.map(b => `<li><a href="${HOME}/books/${b.id}"><b>${esc(b.name)}</b><span>${b.community ? 'Fan-made, by' : 'By'} ${esc(b.maker || 'an unknown maker')}${b.year ? `, ${b.year}` : ''}</span></a></li>`).join('')}</ul></section></div>` });
  const f = root.querySelector('form'), out = root.querySelector('.ref-found'), index = root.querySelector('.ref-index'); let timer = 0, open = new Set();
  const draw = () => {
    if (!root.isConnected) return; const q = f.elements.q.value.trim(); keep(HOME, { q }); index.hidden = q.length > 1; if (q.length < 2) { out.innerHTML = ''; return; }
    const found = LISTS.filter(isList).map(k => { const s = LN[k].map(x => [match(x, q), x]).filter(a => a[0]); return [k, s.sort((a, b) => b[0] - a[0]).map(a => a[1]), Math.max(0, ...s.map(a => a[0]))]; }).filter(a => a[1].length).sort((a, b) => b[2] - a[2]), n = found.reduce((a, b) => a + b[1].length, 0);
    out.innerHTML = n ? `<p class="ref-count">${plural(n, 'thing')} found. Names come first, then what only mentions it.</p>${found.map(([k, l]) => { const all = open.has(k); return `<section class="ref-group"><h2>${esc(INFO[k].name)} <small>${l.length}</small></h2><ul class="ln-rows ref-rows">${l.slice(0, all ? 400 : 6).map(x => item(k, x, { q })).join('')}</ul>${l.length > 6 && !all ? `<button type="button" class="btn small" data-more="${k}">Show all ${l.length}</button>` : ''}</section>`; }).join('')}` : empty(`Nothing in your books says “${esc(q)}”. Try a shorter word.`);
  };
  f.addEventListener('submit', e => { e.preventDefault(); draw(); }); f.addEventListener('input', () => { clearTimeout(timer); open = new Set(); timer = setTimeout(draw, 160); }); out.addEventListener('click', e => { const b = e.target.closest('[data-more]'); if (!b) return; const k = b.dataset.more; open.add(k); draw(); out.querySelectorAll(`a[href^="${href(k)}/"]`)[6]?.focus(); }); draw();
}

/** What one book holds, list by list. */
function bookPage(site, id) {
  const b = LN.books.find(x => x.id === id); if (!b) return lost(site, 'You don’t have that book.');
  const has = LISTS.filter(isList).map(k => [k, sorted(k, LN[k].flatMap(x => (x.src === id ? [x] : (x.older || []).some(o => o.src === id) ? [x] : [])))]).filter(a => a[1].length);
  page(site, { title: b.name, crumbs: crumb(HOME, 'Look up'), sky: 'look', cls: 'ref', lede: `${b.community ? `Fan-made, by ${esc(b.maker)}` : `By ${esc(b.maker || '')}`}${b.year ? `, ${b.year}` : ''}.`, body: `<div class="ln-panel ref-holds">${has.map(([k, l]) => `<details${has.length === 1 ? ' open' : ''}><summary><b>${esc(INFO[k].name)}</b> <span>${l.length}</span></summary><ul>${l.map(x => `<li><a href="${href(k, x.id)}">${esc(nameOf(x))}</a></li>`).join('')}</ul></details>`).join('')}</div>` });
}

const names = (l, k) => `<ul>${l.map(y => `<li><a href="${href(k, y.id)}">${esc(nameOf(y))}</a></li>`).join('')}</ul>`;
const folded = (l, k) => (l.length > 14 ? `<details><summary>Show all ${l.length}</summary>${names(l, k)}</details>` : names(l, k));
const older = (k, x) => (x.older || []).map(o => `<details class="ln-panel ref-older"><summary><b>In ${esc(bookOf(o)?.name || 'another book')}</b> ${esc(nameOf(o) !== nameOf(x) ? `as ${nameOf(o)}` : '')} <span class="ln-page">${esc(pageTag(o))}</span></summary><div class="ref-from">${underTitle(k, o)}</div>${factBox(k, o)}<div class="ref-prose">${k === 'tables' ? grid(o.cols, o.rows) : body(k, o)}</div></details>`).join('');
/** The page of one entry, whatever list it's in. */
export function entryPage(site, k, x, { params } = {}) {
  const back = crumb(href(k) + (isFleet(x) && ['rules', 'tables', 'actions', 'statuses', 'tags', 'stats', 'backgrounds', 'reserves', 'sitreps', 'environments', 'house'].includes(k) ? '?game=battlegroup' : ''), INFO[k].name), tail = older(k, x); let root;
  if (k === 'frames') root = framePage(site, x, { crumbs: back }); else if (k === 'npcs' || k === 'templates') root = blockPage(site, k, x, { params, crumbs: back });
  if (root) { if (tail) root.insertAdjacentHTML('beforeend', tail); return root; }
  const facts = factBox(k, x), odd = readings(k, x), use = usedBy(k, x), said = mentions(k, x.id).filter(m => m[0] !== 'house'), own = painting(k, x), a = own && picFor(k, x), tall = a && a.h > a.w, top = (k === 'beats' ? mapOf(x) : '') + (tall ? '' : own), more = (tall ? own : '') + others(k, x), by = new Map(); for (const [l, y] of said) { if (!by.has(l)) by.set(l, []); by.get(l).push(y); }
  const side = `${more}${facts ? panel('', facts) : ''}${odd.length ? panel('Our readings', names(odd, 'house')) : ''}${use.map(([h, l, e]) => panel(h, folded(sorted(l, e), l))).join('')}${said.length ? panel('', `<details><summary>Mentioned in ${plural(said.length, 'other place')}</summary>${[...by].map(([l, e]) => `<h3>${esc(INFO[l].name)}</h3>${names(sorted(l, e), l)}`).join('')}</details>`) : ''}`;
  const main = k === 'tables' ? `${panel('', `${x.note ? md(x.note) : ''}${roller(x)}`)}` : panel('', `<div class="ref-prose">${body(k, x)}</div>`);
  root = page(site, { title: nameOf(x), lede: underTitle(k, x), crumbs: back, cls: `ref${k === 'tables' ? ' ref-table' : ''}`, sky: ['weapons', 'systems', 'corebonuses'].includes(k) ? x.maker || 'gear' : k === 'makers' && !isFleet(x) ? x.id : INFO[k].sky, fig: inSky(k, x), body: `${top ? `<div class="ref-pics">${top}</div>` : ''}<div class="ref-two${side ? '' : ' alone'}"><div>${main}${tail}${walk(k, x)}</div>${side ? `<aside>${side}</aside>` : ''}</div>` });
  stand(root); if (k === 'tables') wire(root, x); return root;
}
/** On to the next one, where a book is read in order. */
function walk(k, x) {
  if (!['rules', 'beats', 'timeline', 'levels'].includes(k)) return ''; const l = sorted(k, LN[k].filter(y => (k === 'rules' ? y.group === x.group : k === 'beats' ? y.mission === x.mission : true))), i = l.indexOf(x), to = (y, w) => (y ? `<a href="${href(k, y.id)}"><span>${w}</span><b>${esc(nameOf(y))}</b></a>` : '<i></i>');
  return l.length > 1 ? `<nav class="ref-walk" aria-label="Reading on">${to(l[i - 1], 'Before this')}${to(l[i + 1], 'Read on')}</nav>` : '';
}
