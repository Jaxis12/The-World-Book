// A list of the library: a search box, the filters that say something, and the entries under headings. What's asked stands in the address
// (?q=...&type=...), so a link can open a list already filtered and the Back button finds it again.
import { esc } from '../../js/shared/text.js';
import { LN, brief, href, nameOf, pageTag, plural } from './data.js';
import { empty, page } from './look.js';
import { INFO, around, isFleet, lineOf, match, sorted, twoGames } from './refdraw.js';

const order = new Intl.Collator('en', { numeric: true }).compare;
/** Keeps the address in step without opening the page anew. */
export function keep(base, o) { const q = new URLSearchParams(Object.entries(o).filter(([, v]) => v)), to = `${base}${String(q) ? `?${q}` : ''}`; if (location.hash !== to) history.replaceState(history.state, '', to); }
/** The values of a filter with how many entries have each: [[value, words, count]] */
export function choices(f, l) { const m = new Map(); for (const x of l) for (const v of new Set(f.of(x))) m.set(v, (m.get(v) || 0) + 1); const at = v => { const i = f.order ? f.order.indexOf(v) : -1; return i < 0 ? 99 : i; }; return [...m].map(([v, n]) => [v, f.word ? f.word(v) : v, n]).sort((a, b) => at(a[0]) - at(b[0]) || order(a[1], b[1])); }
/** The entries that fit: o = { q, <filter key>: value } */
export function pick(k, l, o) { const on = (INFO[k].filters || []).filter(f => o[f.key]); let hit = l.filter(x => on.every(f => f.of(x).includes(o[f.key]))); if (!o.q) return sorted(k, hit); const s = new Map(hit.map(x => [x, match(x, o.q)])); hit = hit.filter(x => s.get(x)); return sorted(k, hit).sort((a, b) => s.get(b) - s.get(a)); }
export const item = (k, x, { base = href(k), q = '' } = {}) => { const inText = q && match(x, q) === 1; return `<li><a href="${esc(`${base}/${encodeURIComponent(x.id)}`)}"><b>${esc(nameOf(x))}</b><span>${inText ? esc(around(x, q)) : lineOf(k, x)}</span><em class="ln-page">${x.hid ? 'Hidden from players<br>' : ''}${esc(pageTag(x))}</em></a></li>`; };
/** o: { list, title, lede, crumbs, sky, tabs (html), base: this page's address, to: where entries open, params, only(x), keepAlso: { name: value }, above: html } */
export function listPage(site, o) {
  const k = o.list, I = INFO[k], two = !o.only && twoGames(k), ask = new URLSearchParams(o.params || ''), st = Object.fromEntries(['q', ...I.filters.map(f => f.key)].map(n => [n, ask.get(n) || ''])); let fleet = two && (ask.get('game') === 'battlegroup' || /^Battlegroup/.test(st.group || ''));
  const mine = () => LN[k].filter(x => (!o.only || o.only(x)) && (!two || isFleet(x) === fleet)), root = page(site, { title: o.title || I.name, lede: o.lede ?? esc(I.what), crumbs: o.crumbs, sky: o.sky ?? I.sky, cls: 'ref', body: `${o.tabs || ''}${two ? `<div class="ln-tabs" role="group" aria-label="Which game">${[['', 'Mechs and pilots'], ['1', 'Battlegroup']].map(([v, w]) => `<button type="button" data-game="${v}">${w}</button>`).join('')}</div>` : ''}${o.above || ''}
    <form class="ref-find" role="search"><label class="ref-q"><span>Search</span><input type="search" name="q" autocomplete="off" value="${esc(st.q)}"></label><span class="ref-filters"></span></form><p class="ref-count" role="status"></p><div class="ref-list"></div>` });
  const f = root.querySelector('form'), out = root.querySelector('.ref-list'), box = root.querySelector('.ref-filters'), count = root.querySelector('.ref-count');
  const filters = () => { const l = mine(); box.innerHTML = I.filters.map(g => [g, choices(g, l)]).filter(([g, c]) => c.length > 1 || st[g.key]).map(([g, c]) => `<label><span>${esc(g.label)}</span><select name="${g.key}"><option value="">All</option>${c.map(([v, w, n]) => `<option value="${esc(v)}"${v === st[g.key] ? ' selected' : ''}>${esc(w)} (${n})</option>`).join('')}</select></label>`).join(''); for (const b of root.querySelectorAll('[data-game]')) b.setAttribute('aria-pressed', String(!!b.dataset.game === fleet)); };
  const draw = () => {
    const l = mine(), hit = pick(k, l, st), opts = { base: o.to || href(k), q: st.q }, by = !st.q && I.by, some = st.q || I.filters.some(g => st[g.key]); keep(o.base || href(k), { ...o.keepAlso, ...(two && fleet ? { game: 'battlegroup' } : {}), ...st });
    count.innerHTML = some ? `${hit.length} of ${plural(l.length, 'entry', 'entries')} <button type="button" class="btn small" data-clear>Show all</button>` : plural(l.length, 'entry', 'entries'); if (!hit.length) { out.innerHTML = empty(l.length ? 'Nothing fits that. Take a filter off, or try another word.' : 'Your books have nothing for this list yet.'); return; }
    if (!by) { out.innerHTML = `<ul class="ln-rows ref-rows">${hit.map(x => item(k, x, opts)).join('')}</ul>`; return; }
    const m = new Map(); for (const x of hit) { const g = I.by(x) || ''; if (!m.has(g)) m.set(g, []); m.get(g).push(x); } const at = g => { const i = (I.groups || []).indexOf(g); return i < 0 ? 99 : i; }, gs = [...m].sort((a, b) => at(a[0]) - at(b[0]));
    out.innerHTML = gs.length > 1 ? gs.map(([g, x], i) => `<section class="ref-group"><h2 id="g${i}">${esc(g || 'Others')} <small>${x.length}</small></h2><ul class="ln-rows ref-rows">${x.map(y => item(k, y, opts)).join('')}</ul></section>`).join('') : `<ul class="ln-rows ref-rows">${hit.map(x => item(k, x, opts)).join('')}</ul>`;
  };
  f.addEventListener('submit', e => e.preventDefault()); f.addEventListener('input', e => { st[e.target.name] = e.target.value; draw(); });
  root.addEventListener('click', e => { const g = e.target.closest('[data-game]'); if (g) { fleet = !!g.dataset.game; for (const n of Object.keys(st)) if (n !== 'q') st[n] = ''; filters(); draw(); } if (e.target.closest('[data-clear]')) { for (const n of Object.keys(st)) st[n] = ''; f.elements.q.value = ''; filters(); draw(); f.elements.q.focus(); } });
  filters(); draw(); return root;
}
