// What's in the books. Open packs (game-lancer-<book>-<n>) are for anybody with a code; the published adventures, plot starts and notes for game
// masters are in packs of their own (dm-lancer-<campaign>-<n>), which the server gives only to the DM and to whoever the DM lets run that one
// (store.js, letRun). On a player's page get('beats', ...) finds nothing: what a game master shows carries its own words.
// A thing in several books is one entry: the newest official one on top, the others in its `older`. Fan-made books never go on top.
import { cloud } from '../../js/shared/cloud.js';
import { shelf } from '../../js/shared/saved.js';
import { esc } from '../../js/shared/text.js';
import { world } from './world.js';

export const G = world.id;
/** The letters in [[w:assault-rifle]] and the list each one means. */
export const LINK = { r: 'rules', t: 'tables', ac: 'actions', st: 'statuses', tg: 'tags', bg: 'backgrounds', tr: 'triggers', ta: 'talents', pg: 'pilotgear', f: 'frames', w: 'weapons', s: 'systems', cb: 'corebonuses', mk: 'makers', re: 'reserves', si: 'sitreps', ob: 'objectives', en: 'environments', n: 'npcs', tp: 'templates', bo: 'bonds', fa: 'factions', p: 'places', pe: 'people', sh: 'ships', sw: 'shipweapons', su: 'shipupgrades', es: 'escorts', wi: 'wings', sn: 'shipnpcs', m: 'missions', b: 'beats', be: 'beginnings', ct: 'commandertraits', sk: 'skills', ad: 'advancements', x: 'house' };
export const LISTS = [...Object.values(LINK), 'levels', 'stats', 'features', 'powers', 'burdens', 'timeline', 'art'];
/** LN.<list> is a list, LN.by.<list>[id] one entry. LN.tutorial: what learn.js teaches, a pack that isn't a book. */
export const LN = { books: [], tutorial: null, by: {} };
for (const k of LISTS) { LN[k] = []; LN.by[k] = {}; }

const isPack = p => p && typeof p === 'object' && p.game === G, HID = `dm-${G}-`, kept = new Map(); let built = null;
/** The hidden packs this person may have, kept in this browser until they change. One that can't be fetched now comes the next time. */
async function hidden() {
  const out = [];
  for (const w of cloud.mine().filter(p => p.id.startsWith(HID))) try {
    let got = kept.get(w.id); if (got?.changed !== w.changed) got = await shelf.get(`pack:${w.id}`).catch(() => null);
    if (got?.changed !== w.changed) { const p = await cloud.call('GET', `/s/${w.id}`); got = { changed: w.changed, pack: JSON.parse(p.data) }; shelf.put(`pack:${w.id}`, got).catch(() => {}); }
    kept.set(w.id, got); out.push({ id: w.id, ...got });
  } catch { /* the next time */ }
  return out;
}
/** Reads the packs this person has. True when there's any content. */
export async function load() {
  await cloud.packsReady(); let got = cloud.shared().filter(x => isPack(x.pack));
  if (!got.length && cloud.who() && !cloud.who().off) { await cloud.fresh(0).catch(() => {}); got = cloud.shared().filter(x => isPack(x.pack)); }
  if (got.length) got = [...got, ...(await hidden()).filter(x => isPack(x.pack)).map(x => ({ ...x, hid: true }))];
  const now = got.map(x => `${x.id}@${x.changed}`).sort().join(); if (now !== built) { built = now; build(got.map(x => (x.hid ? { ...x.pack, hid: true } : x.pack))); } return LN.books.length > 0;
}
/** Asks the server what's new, at most once a minute. True when the content changed. */
export async function more() { if (!cloud.who() || cloud.who().off) return false; const was = built; await cloud.fresh(60000).catch(() => {}); await load(); return built !== was; }
/** Puts the packs together, book by book. hid: true on an entry = it came from a hidden pack: only whoever runs a game has it, never show it to the table by itself. */
export function build(packs) {
  LN.books = []; LN.tutorial = null; const at = {}; for (const k of LISTS) { LN[k] = []; at[k] = new Map(); }
  // newest on top; Battlegroup is a game of its own, so what it says of a maker or faction goes under the mech books' own page
  const order = p => (p.book?.community ? 1e6 : p.book?.id === 'battlegroup' ? -1e6 : 0) + (Number(p.book?.n) || 99) * 1000 + (Number(p.part) || 0) + (p.hid ? .5 : 0);
  for (const p of [...packs].filter(isPack).sort((a, b) => order(a) - order(b))) {
    const bk = p.book || { id: 'core', name: 'Core' }; if (p.tutorial) LN.tutorial = p.tutorial; if (!['tutorial', 'art'].includes(bk.id) && !LN.books.some(b => b.id === bk.id)) LN.books.push(bk);
    for (const k of LISTS) for (const x of Array.isArray(p[k]) ? p[k] : []) {
      if (!x || typeof x !== 'object' || !x.id) continue; const e = { ...x, src: bk.id, ...(p.hid ? { hid: true } : {}) }, i = at[k].get(x.id), had = LN[k][i];
      if (!had) { at[k].set(x.id, LN[k].length); LN[k].push(e); continue; }
      if (had.src === bk.id && had.page === x.page) continue;      // one hidden thing in the packs of two adventures
      const { older = [], ...was } = had; LN[k][i] = bk.community || (e.hid && !had.hid) ? { ...had, older: [...older, e] } : { ...e, older: [was, ...older] };
    }
  }
  LN.books.sort((a, b) => a.n - b.n); for (const k of LISTS) LN.by[k] = Object.assign(Object.create(null), Object.fromEntries(LN[k].map(x => [x.id, x])));
  for (const k of LISTS) for (const x of LN[k]) for (const a of [x.alias || []].flat()) LN.by[k][slug(a)] ??= x;
  LN.by.makers['harrison-armory'] ??= LN.by.makers.ha; return LN;
}
export const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const get = (list, id) => LN.by[list]?.[id];
export const nameOf = x => x?.name || x?.title || '';
export const bookOf = x => LN.books.find(b => b.id === x?.src);
/** "Core p. 12". Every entry shows it (the owner's rule). */
export const pageTag = x => (x?.page ? `${bookOf(x)?.short || 'Core'} p. ${x.page}` : '');
/** The small tag on an entry's own page that says which book it's from (the owner's wish): every book but the core one; a fan-made one also names its maker. */
export const sourceTag = x => { const b = bookOf(x); return !b || b.id === 'core' ? '' : `<span class="ln-src${b.community ? ' fan' : ''}">${b.community ? `Fan-made: ${esc(b.name)}, by ${esc(b.maker)}` : `From ${esc(b.name)}`}</span>`; };
/** Battlegroup is a game of its own: its rules, actions and reserves never show up among the mech ones. */
export const fleetThing = x => x?.game === 'battlegroup' || x?.src === 'battlegroup';
/** A picture from the private art packs: { pic, w, h, rim, wrap }. rim and wrap are masks of light for the night (look.js, fig).
    list: the entry's list, because two lists can share an id ('frames', 'ships'): the picture may be kept under 'frames:<id>'. */
export const picOf = (id, list) => (list && get('art', `${list}:${id}`)) || get('art', id) || null;
/** The other pictures of an entry. */
export const morePics = id => LN.art.filter(a => a.of === id);
export async function coverPic() { await load(); return picOf('cover')?.pic || null; }
export const signed = n => (Number(n) > 0 ? `+${n}` : String(n));
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ------------------------------------------------------------------ links and text
export const href = (list, id) => `#/ln/look/${list}${id ? `/${encodeURIComponent(id)}` : ''}`;
/** An id in the list it should be in, or in any other: { list, x }. */
export function find(id, list) { for (const k of [list, ...Object.values(LINK)]) { const x = k && get(k, id); if (x) return { list: k, x }; } return null; }
/** A link to an entry, or its name as plain text when this person's books don't have it. */
export function linkTo(list, id, words = '') { const x = get(list, id); return x ? `<a href="${href(list, x.id)}">${esc(words || nameOf(x))}</a>` : esc(words || String(id).split('--').pop().replace(/-/g, ' ')); }
const LINKS = /(\[\[[a-z]{1,2}:[^\]|]+(?:\|[^\]]+)?\]\])/g, ONE = /^\[\[([a-z]{1,2}):([^\]|]+)(?:\|([^\]]+))?\]\]$/;
export const inline = s => String(s ?? '').split(LINKS).map(p => { const m = p.match(ONE); return m ? linkTo(LINK[m[1]], m[2], m[3]) : esc(p); }).join('').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(“"])\*([^*\s][^*]*)\*(?=[\s).,;:!?”"]|$)/g, '$1<i>$2</i>');
export const cells = l => l.trim().replace(/^\||\|$/g, '').split(/\|(?![^[\]]*\]\])/).map(c => c.trim());
/** A table that scrolls sideways by itself on a phone. hit: the row that was rolled. */
export const grid = (cols, rows, hit = -1) => `<div class="ln-scroll" tabindex="0"><table class="ln-tab">${cols?.length ? `<thead><tr>${cols.map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${(rows || []).map((r, i) => `<tr${i === hit ? ' class="hit"' : ''}>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
/** A little markdown and [[st:exposed]] links as HTML. */
export function md(t) {
  const out = []; let list = null, tab = null;
  const close = () => { if (list) out.push(`<${list.t}>${list.rows.map(r => `<li>${inline(r)}</li>`).join('')}</${list.t}>`); if (tab) out.push(grid(tab[0], tab.slice(1))); list = tab = null; };
  for (const raw of String(t || '').split('\n')) {
    const l = raw.trim(), li = l.match(/^([-*•]|\d+[.)])\s+(.*)/), h = l.match(/^#{1,4}\s+(.*)/);
    if (l.startsWith('|')) { if (list) close(); if (!/^\|[\s:|-]+\|$/.test(l)) (tab ||= []).push(cells(l)); continue; }
    if (li) { const k = /\d/.test(li[1]) ? 'ol' : 'ul'; if (tab || (list && list.t !== k)) close(); (list ||= { t: k, rows: [] }).rows.push(li[2]); continue; }
    close(); if (h) out.push(`<h3>${inline(h[1])}</h3>`); else if (l.startsWith('> ')) out.push(`<blockquote>${inline(l.slice(2))}</blockquote>`); else if (l) out.push(`<p>${inline(l)}</p>`);
  }
  close(); return out.join('');
}
export const plain = t => String(t || '').replace(/\[\[([a-z]{1,2}):([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, a, id, l) => l || nameOf(get(LINK[a], id)) || id.replace(/-/g, ' ')).replace(/^\|[\s:|-]+\|$/gm, '').replace(/[*#]/g, '').replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').trim();
/** The first words of a text, on one line. */
export const brief = (t, n = 130) => { const s = plain(t); return s.length > n ? `${s.slice(0, n - 1).replace(/\s\S*$/, '')}…` : s; };

// ------------------------------------------------------------------ dice and tables
/** "2d6+3", "1d3", "5": { rolls, total, sides } */
export function rollDice(dice, rnd = Math.random) {
  const m = String(dice ?? '').replace(/\s/g, '').match(/^(\d*)d(\d+)([+-]\d+)?$/i); if (!m) return { rolls: [], total: Number(dice) || 0, sides: 0 };
  const sides = Number(m[2]), rolls = Array.from({ length: Math.min(100, Number(m[1]) || 1) }, () => 1 + Math.floor(rnd() * sides)); return { rolls, total: rolls.reduce((a, b) => a + b, 0) + Number(m[3] || 0), sides };
}
/** The game's own check: d20 + bonus, Accuracy and Difficulty cancel out, and of the d6s that are left only the highest counts. net > 0 is Accuracy. */
export function check({ bonus = 0, accuracy = 0, difficulty = 0, rnd = Math.random } = {}) {
  const die = 1 + Math.floor(rnd() * 20), net = accuracy - difficulty, extra = rollDice(`${Math.abs(net)}d6`, rnd).rolls.slice(0, Math.abs(net)), top = net ? Math.max(...extra) * Math.sign(net) : 0;
  return { die, net, extra, top, bonus, total: die + bonus + top };
}
/** Does a roll fall in "3", "2-4", "2 to 4" or "10+"? */
export function inSpan(cell, n) { const m = String(cell ?? '').trim().match(/^(\d+)\s*(?:(?:-|–|to)\s*(\d+)|(\+|or (?:more|higher)))?$/i); return !!m && (m[2] !== undefined ? n >= +m[1] && n <= +m[2] : m[3] ? n >= +m[1] : n === +m[1]); }
/** Rolls on a table with its own dice: { roll, i, row }, or null when it has none. perColumn tables: ref.js. */
export function rollOn(table, rnd = Math.random) { if (!table?.dice || !table.rows?.length) return null; const { total: roll } = rollDice(table.dice, rnd), i = table.rows.findIndex(r => inSpan(r[0], roll)); return { roll, i, row: table.rows[i] ?? null }; }
