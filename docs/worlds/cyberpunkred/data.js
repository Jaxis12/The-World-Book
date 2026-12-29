// What's in the books: packs (game-cyberpunkred-<book>) merged in book order. A later book's entry replaces one with the same id; two parts of the
// same book that describe the same thing are joined. A table with add: true adds its rows. Whoever may open this book may read all of that.
// The printed missions are in packs of their own (dm-cyberpunkred-<mission>), which the server gives only to the DM and to whoever the DM lets run
// that one (store.js, letRun). On anybody else's page get('missions', ...) finds nothing: what a GM shows carries its own words (pins.js).
import { cloud } from '../../js/shared/cloud.js';
import { shelf } from '../../js/shared/saved.js';
import { esc } from '../../js/shared/text.js';

export const G = 'cyberpunkred';
export const LISTS = ['rules', 'tables', 'roles', 'stats', 'skills', 'paths', 'weapons', 'ranges', 'attachments', 'ammo', 'armor', 'gear', 'fashion', 'cyberware', 'programs', 'ice', 'demons', 'hardware', 'archs', 'drugs', 'injuries', 'vehicles', 'upgrades', 'services', 'housing', 'lifestyle', 'apps', 'zones', 'places', 'people', 'gangs', 'corps', 'encounters', 'missions', 'beats', 'markets', 'words', 'timeline', 'house', 'art'];
/** CPR.<list> is a list, CPR.by.<list>[id] one entry. CPR.map is the city's shapes, CPR.city its streets, houses and exact addresses (streets.js; spot[place id] = [x, y]). CPR.tutorial is what learn.js teaches: a pack of its own that isn't a book. */
export const CPR = { books: [], map: null, city: null, tutorial: null, by: {} };
for (const k of LISTS) { CPR[k] = []; CPR.by[k] = {}; }

const isPack = p => p && typeof p === 'object' && p.game === G;
let built = null;
const kept = new Map(), HID = `dm-${G}-`;
/** The hidden packs this person may have, kept in this browser until they change: [{ id, changed, pack }]. One that can't be fetched now comes the next time. */
async function hidden() {
  const out = []; for (const w of cloud.mine().filter(p => p.id.startsWith(HID))) try {
    let got = kept.get(w.id); if (got?.changed !== w.changed) got = await shelf.get(`pack:${w.id}`).catch(() => null);
    if (got?.changed !== w.changed) { const p = await cloud.call('GET', `/s/${w.id}`); got = { changed: w.changed, pack: JSON.parse(p.data) }; shelf.put(`pack:${w.id}`, got).catch(() => {}); } kept.set(w.id, got); out.push({ id: w.id, ...got });
  } catch { /* the next time */ } return out;
}
/** Reads the packs this person has. True when there's any content. */
export async function load() {
  await cloud.packsReady(); let got = cloud.shared().filter(x => isPack(x.pack));
  if (!got.length && cloud.who() && !cloud.who().off) { await cloud.fresh(0).catch(() => {}); got = cloud.shared().filter(x => isPack(x.pack)); }
  if (got.length) got = [...got, ...(await hidden()).filter(x => isPack(x.pack))];
  const now = got.map(x => `${x.id}@${x.changed}`).sort().join(); if (now !== built) { built = now; build(got.map(x => x.pack)); } return CPR.books.length > 0;
}
/** Asks the server what's new, at most once a minute. True when the book changed since it was last read. */
export async function more() { if (!cloud.who() || cloud.who().off) return false; const was = built; await cloud.fresh(60000).catch(() => {}); await load(); return built !== was; }
/** Two parts of one book about the same thing: every field of both, and both texts when they differ. */
function join(a, b) { const out = { ...a, ...b }; for (const k of ['text', 'data', 'ability']) if (typeof a[k] === 'string' && typeof b[k] === 'string' && a[k] !== b[k]) out[k] = `${a[k]}\n\n${b[k]}`; out.page = a.page ?? b.page; return out; }
export function build(packs) {
  for (const k of LISTS) CPR[k] = []; CPR.books = []; CPR.map = CPR.city = CPR.tutorial = null; const order = p => (p.book?.id === 'core' ? 0 : Number(p.book?.n) || 99) * 100 + (Number(p.part) || 0), at = {}; for (const k of LISTS) at[k] = new Map();
  for (const p of [...packs].filter(isPack).sort((a, b) => order(a) - order(b))) {
    const bk = p.book || { id: 'core', name: 'Core' }; if (p.tutorial?.lessons) CPR.tutorial = p.tutorial; if (bk.id === 'tutorial') continue; if (bk.id !== 'art' && !CPR.books.some(b => b.id === bk.id)) CPR.books.push(bk); if (p.map) CPR.map = [p.map].flat()[0]; if (p.city) CPR.city = { ...p.city, spot: Object.fromEntries((p.city.places || []).map(([id, , x, y]) => [id, [x, y]])) };
    for (const k of LISTS) for (const x of Array.isArray(p[k]) ? p[k] : []) {
      if (!x || typeof x !== 'object' || !x.id) continue; const e = { ...x, src: bk.id }, i = at[k].get(x.id), had = CPR[k][i];
      if (!had) { at[k].set(x.id, CPR[k].length); CPR[k].push(e); } else CPR[k][i] = k === 'tables' && x.add ? { ...had, rows: [...(had.rows || []), ...(x.rows || [])] } : had.src === bk.id ? join(had, e) : e;
    }
  }
  for (const s of CPR.skills) { const more = CPR.rules.filter(r => r.moves && r.id !== s.id && !r.same).map(r => r.title); if (s.pick === 'form' && more.length) s.options = [...new Set([...(s.options || []), ...more])].sort(); }      // a book that brings a new form brings it to the skill
  for (const k of LISTS) CPR.by[k] = Object.assign(Object.create(null), Object.fromEntries(CPR[k].map(x => [x.id, x]))); return CPR;
}
export const get = (list, id) => CPR.by[list]?.[id];
export const nameOf = x => x?.name || x?.title || x?.topic || x?.when || '';
const plainName = s => String(s || '').toLowerCase().replace(/[®™’']/g, '').trim();
/** An entry by its printed name, as kits and skill lists write it. "Language (Streetslang)" finds Language. */
export const named = (list, name) => { const n = plainName(name), all = CPR[list] || []; return all.find(x => plainName(nameOf(x)) === n || x.aka?.some?.(a => plainName(a) === n)) || all.find(x => plainName(nameOf(x)) === n.replace(/\s*\([^)]*\)$/, '')); };
/** Where an entry is in the book: "Core p.12". */
export const pageTag = x => { const b = CPR.books.find(y => y.id === x?.src); return x?.page ? `<span class="cpr-page" title="Where it is in the book">${esc(b?.short || b?.name || 'Core')} p.${esc(x.page)}</span>` : ''; };
/** The picture of an entry: { pic, w, h, cap }. One that shares another's says { same }. */
export const picOf = id => { const a = get('art', id); if (!a) return null; if (a.pic) return a; const b = a.same && get('art', a.same); return b?.pic ? { ...b, id: a.id, cap: a.cap } : null; };
export const img = (id, alt = '', cls = '') => { const a = picOf(id); return a ? `<img class="${cls}" src="${a.pic}" width="${a.w}" height="${a.h}" alt="${esc(alt)}" loading="lazy">` : ''; };
/** The book's cover, for the shelf: only there once the pack is. */
export async function coverPic() { await load(); return picOf('cover')?.pic || null; }
/** 1500 -> "1,500eb" */
export const money = n => (Number.isFinite(Number(n)) && n !== null && n !== '' ? `${Number(n).toLocaleString('en-US')}eb` : '');
export const signed = n => (n > 0 ? `+${n}` : String(n));
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ------------------------------------------------------------------ links and text
/** The letters in [[w:heavy-pistol]] and the list each one means. */
export const LINK = { r: 'rules', t: 'tables', ro: 'roles', s: 'skills', w: 'weapons', at: 'attachments', am: 'ammo', ar: 'armor', g: 'gear', f: 'fashion', c: 'cyberware', pr: 'programs', ic: 'ice', de: 'demons', h: 'hardware', dr: 'drugs', v: 'vehicles', u: 'upgrades', se: 'services', ho: 'housing', a: 'apps', in: 'injuries', z: 'zones', p: 'places', n: 'people', ga: 'gangs', co: 'corps', e: 'encounters', m: 'missions', x: 'house' };
export const href = (list, id) => `#/cpr/look/${list}${id ? `/${encodeURIComponent(id)}` : ''}`;
/** An id in the list it should be in, or in any other: { list, x }. */
export function find(id, list) { for (const k of [list, ...Object.values(LINK)]) { const x = k && get(k, id); if (x) return { list: k, x }; } return null; }
/** A link to an entry, or its name as plain text when no book has it. */
export function linkTo(list, id, words = '') { const f = find(id, list); return f ? `<a href="${href(f.list, f.x.id)}">${esc(words || nameOf(f.x))}</a>` : esc(words || String(id).replace(/-/g, ' ')); }
const LINKS = /(\[\[[a-z]{1,2}:[a-z0-9-]+(?:\|[^\]]+)?\]\])/g, ONE = /^\[\[([a-z]{1,2}):([a-z0-9-]+)(?:\|([^\]]+))?\]\]$/;
/** One line of book text: links, **bold** and *italic*. */
export const inline = s => String(s ?? '').split(LINKS).map(p => { const m = p.match(ONE); return m ? linkTo(LINK[m[1]], m[2], m[3]) : esc(p); }).join('').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s).,;:!?]|$)/g, '$1<i>$2</i>');
/** The cells of a "| a | b |" line. A | inside a link isn't a wall between cells. */
export const cells = l => l.trim().replace(/^\||\|$/g, '').split(/\|(?![^[\]]*\]\])/).map(c => c.trim());
/** A little markdown and [[c:neural-link]] links as HTML. */
export function md(t) {
  const out = []; let list = null, tab = null;
  const close = () => { if (list) out.push(`<${list.t}>${list.rows.map(r => `<li>${inline(r)}</li>`).join('')}</${list.t}>`); if (tab) out.push(grid(tab[0], tab.slice(1))); list = tab = null; };
  for (const raw of String(t || '').split('\n')) {
    const l = raw.trim(), li = l.match(/^([-*•]|\d+[.)])\s+(.*)/), h = l.match(/^#{1,4}\s+(.*)/);
    if (l.startsWith('|')) { if (list) close(); if (!/^\|[\s:|-]+\|$/.test(l)) (tab ||= []).push(cells(l)); continue; }
    if (li) { const k = /\d/.test(li[1]) ? 'ol' : 'ul'; if (tab || (list && list.t !== k)) close(); (list ||= { t: k, rows: [] }).rows.push(li[2]); continue; }
    close(); if (h) out.push(`<h4>${inline(h[1])}</h4>`); else if (l) out.push(`<p>${inline(l)}</p>`);
  }
  close(); return out.join('');
}
/** A table that scrolls sideways by itself on a phone. hit: the row that was rolled. */
export const grid = (cols, rows, hit = -1) => `<div class="cpr-scroll" tabindex="0"><table class="cpr-tab">${cols?.length ? `<thead><tr>${cols.map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${(rows || []).map((r, i) => `<tr${i === hit ? ' class="hit"' : ''}>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export const plain = t => String(t || '').replace(/\[\[[a-z]{1,2}:([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m, id, l) => l || nameOf(find(id)?.x) || id.replace(/-/g, ' ')).replace(/^\|[\s:|-]+\|$/gm, '').replace(/[*#]/g, '').replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').trim();
/** The first words of a text, on one line. */
export const brief = (t, n = 130) => { const s = plain(t); return s.length > n ? `${s.slice(0, n - 1).replace(/\s\S*$/, '')}…` : s; };

// ------------------------------------------------------------------ dice and tables
/** "4d6", "1d6/2" (rounds up), "2d10+3", "5". { rolls, total, sides } */
export function rollDice(dice, rnd = Math.random) {
  const m = String(dice ?? '').replace(/\s/g, '').match(/^(\d*)d(\d+)(?:\/(\d+))?([+-]\d+)?$/i); if (!m) { const n = Number(dice) || 0; return { rolls: [], total: n, sides: 0 }; }
  const sides = Number(m[2]), rolls = Array.from({ length: Math.min(100, Number(m[1]) || 1) }, () => 1 + Math.floor(rnd() * sides)), sum = rolls.reduce((a, b) => a + b, 0); return { rolls, total: (m[3] ? Math.ceil(sum / Number(m[3])) : sum) + Number(m[4] || 0), sides };
}
/** Does a roll fall in "3", "2-4", "2 to 4", "09–12" or "10+"? On d100, "00" is 100. */
export function inSpan(cell, n) { const s = String(cell ?? '').trim(), v = x => (x === '00' ? 100 : Number(x)), m = s.match(/^(\d+)\s*(?:(?:-|–|to)\s*(\d+)|(\+|or (?:more|higher)))?$/i); return !!m && (m[2] !== undefined ? n >= v(m[1]) && n <= v(m[2]) : m[3] ? n >= v(m[1]) : n === v(m[1])); }
/** Rolls on a table of the book (tables, or a lifepath's paths) with its own dice. { roll, i, row } or null when it has no dice. */
export function rollOn(table, rnd = Math.random) { if (!table?.dice || !table.rows?.length) return null; const roll = rollDice(table.dice, rnd).total, i = table.rows.findIndex(r => inSpan(Array.isArray(r) ? r[0] : r.roll, roll)); return { roll, i, row: table.rows[i] ?? null }; }
