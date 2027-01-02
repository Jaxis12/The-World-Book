// Astroprisma's content: the core book and each expansion are packs (game-astroprisma-<book>), merged here in book order.
// A pack: { format: 'world-book-pack', game: 'astroprisma', book: { id, name, n, short }, rules, origins, roles, gear, statuses, tables,
// enemies, ships, factions, services, systems, achievements, house, nets, map, sheet } (personal/books/astroprisma/pack/SCHEMA.md).
// An entry with an id that's already there replaces it (an expansion changing the core); a table with `add: true` adds its rows.
// Adding an expansion is only sending its pack: nothing here changes.
import { cloud } from '../../js/shared/cloud.js';
import { esc } from '../../js/shared/text.js';

export const LISTS = ['rules', 'origins', 'roles', 'gear', 'statuses', 'tables', 'enemies', 'ships', 'factions', 'services', 'systems', 'achievements', 'house', 'nets', 'art'];
export const AP = { books: [], map: null, sheet: null, by: {}, banner: null };
for (const k of LISTS) AP[k] = [];
export const STATS = { vig: 'Vigor', gra: 'Grace', min: 'Mind', tec: 'Tech' };
export const FACTIONS = ['warg', 'federation', 'medusa', 'corsair', 'synth'];
export const GEAR = { ranged: 'Ranged weapons', melee: 'Melee weapons', mod: 'Weapon mods', armor: 'Armor sets', accessory: 'Accessories', shoewear: 'Shoewear', item: 'Items', narco: 'Narcobiotics', cyber: 'Cybertech', hack: 'Hacks', master: 'Master hacks', drone: 'Drones', module: 'Starship modules', quest: 'Quest items' };
export const MONEY = { serum: 'Serum', scraps: 'Scraps', exp: 'EXP', energy: 'Energy', fuel: 'Fuel', health: 'Health', hull: 'Hull', vyen: 'V-Yen' };

const isPack = p => p && typeof p === 'object' && p.game === 'astroprisma' && !p.tutorial;      // the tutorial's own pack isn't a book: learn.js reads it
let built = '';
/** Reads the packs this person has, again only when they changed. True when there's any content. */
export async function load() {
  await cloud.packsReady(); let got = cloud.shared().filter(x => isPack(x.pack));
  if (!got.length && cloud.who() && !cloud.who().off) { await cloud.fresh(0).catch(() => {}); got = cloud.shared().filter(x => isPack(x.pack)); }
  const now = got.map(x => `${x.id}@${x.changed}`).sort().join(); if (now !== built) { built = now; build(got.map(x => x.pack)); } return AP.books.length > 0;
}
/** Asks the server what's new, at most once a minute. True when the book changed since it was last read. */
export async function more() { if (!cloud.who() || cloud.who().off) return false; const was = built; await cloud.fresh(60000).catch(() => {}); await load(); return built !== was; }
/** Merges packs (in book order: the core book first, then the expansions by number; a book sent in parts is joined). Also used by the tests. */
export function build(packs) {
  for (const k of LISTS) AP[k] = []; AP.books = []; AP.map = null; AP.sheet = null; AP.by = {}; AP.banner = null;
  const order = p => (p.book?.id === 'core' ? -1 : Number(p.book?.n) || 99) * 100 + (Number(p.part) || 0);
  for (const p of [...packs].filter(isPack).sort((a, b) => order(a) - order(b))) {
    const bk = p.book || { id: 'core', name: 'Core book' }; if (!AP.books.some(b => b.id === bk.id)) AP.books.push(bk);
    if (p.map) AP.map = p.map; if (p.sheet) AP.sheet = p.sheet;
    if (p.banner && typeof p.banner === 'object') AP.banner = p.banner; // the owner's own expansion (The Sixth Banner): its rules for banner.js
    for (const k of LISTS) for (const x of p[k] || []) {
      if (!x || !x.id) continue; const e = { ...x, src: bk.id }, i = AP[k].findIndex(y => y.id === x.id);
      if (i < 0) AP[k].push(e); else if (x.add && k === 'tables') AP[k][i] = { ...AP[k][i], rows: [...AP[k][i].rows, ...(x.rows || []).map(r => ({ ...r, src: bk.id }))] }; else AP[k][i] = e;
    }
  }
  for (const k of LISTS) AP.by[k] = new Map(AP[k].map(x => [x.id, x]));
  return AP;
}
export const get = (k, id) => AP.by[k]?.get(id);
export const bookName = id => AP.books.find(b => b.id === id)?.short || AP.books.find(b => b.id === id)?.name || '';
/** "Core p.17", for an entry. */
export const pageOf = x => (x?.page ? `${bookName(x.src) || 'Core'} ${/^\d/.test(String(x.page)) ? 'p.' : '· '}${x.page}` : bookName(x?.src));
export const pageTag = x => (pageOf(x) ? `<span class="ap-page" title="Where it is in the book">${esc(pageOf(x))}</span>` : '');

const LINK = { t: ['tables', '#/ap/tables/'], g: ['gear', '#/ap/gear/'], e: ['enemies', '#/ap/e/'], s: ['ships', '#/ap/s/'], r: ['rules', '#/ap/rules/'] };
/** A cost like { serum: 50, exp: 3 } as words. */
export const cost = c => (c && typeof c === 'object' ? Object.entries(c).filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== 0).map(([k, v]) => `${v} ${MONEY[k] || k}`).join(' + ') : '');
/** What people read: the text written out in full where the pack has it, otherwise the short one. The short one is what the site's own sums read. */
export const long = (x, k = 'text') => x?.[k === 'text' ? 'full' : `${k}Full`] || x?.[k] || '';
/** One column of a row that is made of columns (a mission). */
export const longCell = (row, i) => { const l = row?.full?.split(' | '); return l && l.length === row.cells?.length ? l[i] : row?.cells?.[i] || ''; };
/** Book text (a little markdown, and [[t:id]] links) as HTML. */
export function md(t) {
  const inline = s => esc(s).replace(/\[\[([tgesr]):([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m, k, id, label) => { let [list, at] = LINK[k], x = get(list, id); if (!x) for (const o of Object.keys(LINK)) { const [l2, a2] = LINK[o], y = get(l2, id); if (y) { [list, at, x] = [l2, a2, y]; break; } }      // a link to the wrong kind (a rule written as a table) still opens
    return `<a href="${at}${id}">${label || esc(x?.name || x?.title || id)}</a>`; })
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|\W)\*([^*\s][^*]*)\*(?=\W|$)/g, '$1<i>$2</i>');
  const out = []; let list = null, table = null;
  const close = () => { if (list) { out.push(`<${list.t}>${list.rows.map(r => `<li>${r}</li>`).join('')}</${list.t}>`); list = null; } if (table) { out.push(`<table class="ap-tab">${table.map((r, i) => `<tr>${r.map(c => (i ? `<td>${inline(c)}</td>` : `<th>${inline(c)}</th>`)).join('')}</tr>`).join('')}</table>`); table = null; } };
  for (const line of String(t || '').split('\n')) {
    const l = line.trim(), li = l.match(/^([-*]|\d+[.)])\s+(.*)/);
    if (/^\|/.test(l)) { if (list) close(); if (!/^\|[\s:|-]+\|$/.test(l)) (table ||= []).push(l.replace(/^\||\|$/g, '').split('|').map(c => c.trim())); continue; }
    if (li) { const tag = /\d/.test(li[1]) ? 'ol' : 'ul'; if (table || (list && list.t !== tag)) close(); (list ||= { t: tag, rows: [] }).rows.push(inline(li[2])); continue; }
    close(); if (!l) continue; const h = l.match(/^(#{2,4})\s+(.*)/); out.push(h ? `<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>` : `<p>${inline(l)}</p>`);
  }
  close(); return out.join('');
}
/** Short text for a list: the first sentence or so. */
export const brief = (t, n = 140) => { const s = String(t || '').replace(/\[\[[a-z]:([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m, id, l) => l || id.replace(/-/g, ' ')).replace(/[*#|]/g, '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1).replace(/\s\S*$/, '')}…` : s; };
