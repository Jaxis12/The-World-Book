// Which book a creature is from, and the books somebody switched off so their creatures stay out of the lists.
const KEY = 'worldbook.books.v1', esc = t => String(t).replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[x]);
export const FREE = { 5.1: 'Free rules, 2014 only', 5.2: 'Free rules, 2024' };
/** The book a creature's stat block is from. */
export const bookOf = c => (c.own ? (c.twin ? `${c.book}: older versions` : c.book || c.from || 'Campaigns') : FREE[c.srd] || 'Free rules');
/** The names of the books that are off. */
export function off() { try { const l = JSON.parse(localStorage.getItem(KEY)); return new Set(Array.isArray(l) ? l.filter(x => typeof x === 'string') : []); } catch { return new Set(); } }
export function setOff(names) { try { const l = [...names].sort(); if (l.length) localStorage.setItem(KEY, JSON.stringify(l)); else localStorage.removeItem(KEY); } catch { /* it just won't be remembered */ } }
const order = (a, b) => /^Free/.test(b[0]) - /^Free/.test(a[0]) || a[0].localeCompare(b[0]);
/** The books in a list of creatures, with how many each has, the free rules first: [[name, n]] */
export function booksIn(list) { const n = new Map(); for (const c of list) n.set(bookOf(c), (n.get(bookOf(c)) || 0) + 1); return [...n].sort(order); }
/** The campaigns that use creatures of a list: [[name, n]]. uses: { slug: [campaign] } */
export function campaignsIn(list, uses = {}) { const n = new Map(); for (const c of list) for (const g of uses[c.slug] || []) n.set(g, (n.get(g) || 0) + 1); return [...n].sort(order); }
/** The choices for a "where it's from" list. Nothing if there's nothing to choose. */
export function options(list, uses) {
  const b = booksIn(list), g = campaignsIn(list, uses), opt = (l, k) => l.map(([n, c]) => `<option value="${k}:${esc(n)}">${esc(n)} (${c})</option>`).join(''); if (b.length < 2 && !g.length) return '';
  return `<option value="">Any book</option><optgroup label="From the book">${opt(b, 'b')}</optgroup>${g.length ? `<optgroup label="Used in the campaign">${opt(g, 'g')}</optgroup>` : ''}`;
}
/** Whether a creature fits the choice. With no choice, a book that's off counts as no, unless everything is asked for. */
export function fits(c, choice, uses = {}, gone = off(), everything = false) {
  if (!choice) return everything || !gone.has(bookOf(c)); const name = choice.slice(2);
  return choice[0] === 'b' ? bookOf(c) === name : !!uses[c.slug]?.includes(name);
}
/** The switches, one for each book. */
export function switches(list, gone = off()) {
  const b = booksIn(list); if (b.length < 3) return ''; const n = b.filter(([k]) => gone.has(k)).length;
  return `<details class="books"><summary>Which books to show <span>${n ? `(${n} off)` : '(all on)'}</span></summary><div><p>Creatures from a book that’s off stay out of this list and out of the search when you build a fight. Fights that already use them keep working, and Look up still finds them.</p>
    <div class="books-all"><button type="button" class="linklike" data-books="on">All on</button> <button type="button" class="linklike" data-books="off">All off</button></div>
    ${b.map(([k, c]) => `<label class="check"><input type="checkbox" data-book="${esc(k)}" ${gone.has(k) ? '' : 'checked'}> <span>${esc(k)} <small>${c}</small></span></label>`).join('')}</div></details>`;
}
