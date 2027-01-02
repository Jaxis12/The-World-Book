// A saved map in the story: a bubble keeps only the map's id, in what just the game master has, so a map drawn on later is new there too.
// Playing on it: the drawing becomes a finished map (finish() in the builder's convert.js) and goes to the live table (docs/maps/table/), which makes a copy of its own for that fight.
// The table is a page of its own, one room for each campaign. Who somebody is there, the server decides, not this file.
// When the table opens a board to the players, the campaign gets a small item (t: 'table') that says so, and everybody who plays in it gets "Join map" (watchTable).
import { esc } from '../shared/text.js';
import { book, newId } from '../shared/saved.js';
import { cloud } from '../shared/cloud.js';
import { drawingOf, mapsOf, runners, runs } from './keep.js';
import { look } from './list.js';

/** The games the live table is for. Astroprisma has only its ship's map (the owner, 2026-12-30). */
export const TABLES = ['dnd', 'lancer', 'cyberpunkred', 'cthulhu', 'teensinspace'];
/** The address of a campaign's live table. more: { map } a saved map to set up, { fight: '<bubble>.<which>' } a fight of a ready-made campaign, { join: 1 } a player who joins. */
export const tableUrl = (game, camp, more = {}) => new URL(`../../maps/table/index.html?${new URLSearchParams({ game, camp: camp || 'main', ...more })}`, import.meta.url).href;
/** A link to it, for whoever runs the campaign: it always opens in the same second tab. '' where there's no table. */
export const tableLink = (game, camp, words = 'Open the live table', more = {}, look1 = '') => (TABLES.includes(game) && runs(game, camp) ? `<a class="btn small ${look1}" target="worldbook-table" href="${esc(tableUrl(game, camp, more))}">${esc(words)}</a>` : '');
/** The map a bubble keeps: its item, null when it keeps none, or { gone: true } when the map was deleted. */
export const mapOn = (game, camp, id, b = book) => (id ? mapsOf(game, camp, b).find(i => i.id === id) || { gone: true } : null);
/** A game the table has no creatures of: everybody the drawing names stands on the board all the same. A number for each, so a name never travels with a mini. */
export function anyone(drawing) { const names = [...new Set(drawing.floors.flatMap(f => f.marks || []).filter(m => m.kind === 'creature').map(m => String(m.text || '').trim()).filter(Boolean))]; return new Map(names.map((name, i) => [`x${i + 1}`, { name, slug: `x${i + 1}` }])); }
/** A drawing as the table wants it: { name, map, dm, say }. foes: Map of id -> { name, slug }, the creatures the table knows; null: it knows none of this game's. */
export async function ready(id, foes = new Map(), b = book) {
  const drawing = await drawingOf(id, b), [{ finish }, kinds] = await Promise.all([import(new URL('../../maps/maker/studio/convert.js', import.meta.url).href), fetch(new URL('../../maps/sheets/basic.json', import.meta.url)).then(r => { if (!r.ok) throw new Error('The map builder’s pictures couldn’t be read.'); return r.json(); })]);
  const all = foes || anyone(drawing), r = finish(drawing, all, kinds); if (r.wrong.length) throw new Error(`This map can’t be played on yet: ${r.wrong[0]}`); return { name: drawing.name || 'My map', map: r.map, dm: r.dm, say: [...r.say, ...r.strangers.map(s => `${s.name} isn’t in this game’s list, so it’s only in the notes. Add it at the table.`)] };
}
/** Opens the live table with this saved map ready to set up. Call it straight from a press, or the browser stops the new page. */
export function toTable(id, game, camp) { if (!window.open(tableUrl(game, camp, { map: id }), 'worldbook-table')) throw new Error('The browser stopped the new page. Allow pop-ups for this site, then try again.'); }
const DAY = 12 * 3600000, live = i => i.d.t === 'table', mainOf = id => (id === 'main' ? '' : id), campItem = (game, id, b) => (game === 'dnd' && !id ? { id: '', owner: 0, d: {} } : b.get(id));
/** Who plays in a campaign, in order: their places at the table go by it. D&D's first campaign has everyone, unless the DM chose. */
function playersOf(game, camp, b) {
  const run = runners(game, camp, b), c = campItem(game, camp, b), l = game === 'dnd' && !camp ? b.all('k').find(k => k.owner === 0)?.d.who || (cloud.who()?.players || []).map(p => p.id) : c?.d.who || []; return [...new Set([...l, ...(c?.d.seat ? [0] : [])])].filter(n => !run.includes(n));
}
/** The table says which board its players see now. from: '<game>:<campaign>', as given to toTable(). Only whoever runs that campaign can say so. */
export function opened({ board = '', name = '', from = '' }, b = book) {
  const [game, at = ''] = String(from).split(':'), camp = game === 'dnd' ? mainOf(at) : at, ok = !!board && runs(game, camp, b), id = `tb${b.me()}x${camp || 'main'}`.slice(0, 24);
  const gone = b.all('a').filter(i => live(i) && i.owner === b.me() && !(ok && i.id === id)).map(i => i.id); if (gone.length) b.remove(gone, { undo: false }); if (!ok) return;
  const who = playersOf(game, camp, b), see = [...new Set([0, b.me(), ...who])]; b.put({ id, kind: 'a', up: '~', see, d: { g: game, t: 'table', v: camp, name: String(name).slice(0, 80), board: String(board).slice(0, 20), when: Date.now(), who, sh: 'crew' } }, { undo: false });
}
/** The open map this person plays on, or null: { name, board, when, seat }. Not for whoever runs it, not after the campaign, and forgotten after half a day. */
export function openFor(game, b = book, now = Date.now()) {
  for (const i of b.all('a')) {
    if (i.d.g !== game || !live(i) || i.owner === b.me() || now - i.d.when >= DAY) continue; const c = campItem(game, i.d.v, b); if (!c || c.d.over || (game !== 'dnd' && c.owner !== i.owner)) continue;
    const seat = ((game === 'dnd' ? i.d.who : c.d.who) || []).indexOf(b.me()); if (seat >= 0) return { name: i.d.name, board: i.d.board, when: i.d.when, seat, camp: i.d.v };      // a D&D player isn't told who else is in the campaign, so the item says their places
  } return null;
}
/** Shows "Join map" on this game's pages while a map is open; asking again changes nothing. inBook: () => is one of its pages open? */
const watched = new Set();
export function watchTable(game, inBook = () => document.body.dataset.book === game, b = book) {
  if (!TABLES.includes(game) || watched.has(game) || new URLSearchParams(location.search).has('inside')) return; watched.add(game); let card = null, was = ''; const small = k => { try { return sessionStorage.getItem('worldbook.join') === k; } catch { return false; } };
  const draw = () => {
    const o = inBook() ? openFor(game, b) : null, k = o ? `${o.board}|${o.when}|${o.name}` : '', now = k && `${k}|${small(k)}`; if (now === was) return; was = now; card?.remove(); card = null; if (!k) return; look();
    card = document.createElement('div'); card.className = `mb-join${small(k) ? ' small' : ''}`; card.setAttribute('role', 'status'); card.innerHTML = `<p>${small(k) ? 'The map is open' : 'Your game master has opened a map'}</p>${small(k) ? '' : `<b>${esc(o.name)}</b>`}<div><a class="btn primary" target="worldbook-join" href="${esc(tableUrl(game, o.camp, { join: 1 }))}">Join map</a>${small(k) ? '' : '<button type="button" class="btn">Not now</button>'}</div>`;
    card.onclick = e => { if (!e.target.closest('a, button')) return; try { sessionStorage.setItem('worldbook.join', k); } catch { /* it stays big */ } setTimeout(draw, 50); }; document.body.append(card);
  };
  b.listen(draw); addEventListener('hashchange', () => { draw(); setTimeout(draw, 700); }); draw(); setInterval(() => { draw(); if (inBook() && document.visibilityState === 'visible') b.fresh?.(9000); }, 10000);
}
/** The map's part of a bubble's panel, for whoever runs the campaign. btn: the book's own button, (verb, words, look) -> html. at: that book's map builder. */
/** scene: this book can show a place without a map as its picture. */
export function mapPart({ game, camp, map, btn, at, node, scene = false }) {
  const bare = scene ? `<p>${btn(`look:${node}`, 'Open location', 'primary')} <small class="hint">It has no map, so players see its picture.</small></p>` : '';
  look(); const it = mapOn(game, camp, map); if (!it) return mapsOf(game, camp).length ? `<h3>Location</h3>${bare}<p>${btn(`map:${node}`, 'Give it a saved map')}</p>` : `<h3>Location</h3>${bare}<p class="hint">Draw one in the <a href="${at}?camp=${esc(camp)}">map builder</a> and save it to this campaign. Then you can put it here.</p>`;
  if (it.gone) return `<h3>Location</h3>${bare}<p class="hint">The map that was here has been deleted.</p><p>${btn(`map:${node}`, 'Choose another')}</p>`; const m = it.d.map;
  return `<h3>Location</h3>${/^data:image\/(webp|png|jpeg);base64,/.test(m.pic || '') ? `<img class="mb-on" src="${esc(m.pic)}" alt="">` : ''}<p><b>${esc(it.d.name)}</b><span class="hint"> ${m.cols} × ${m.rows}${m.floors > 1 ? `, ${m.floors} floors` : ''}. Only you see this.</span></p><p class="ln-g-do">${btn(`play:${node}`, 'Open location', 'primary')}<a class="btn small" href="${at}?open=${esc(it.id)}">Change the map</a>${btn(`map:${node}`, 'Another map')}</p>`;
}
export const mapChoice = (game, camp, on) => `<fieldset><legend>Which one?</legend>${mapsOf(game, camp).map((i, n) => `<label class="tick"><input type="radio" name="map" value="${esc(i.id)}" ${i.id === on || (!n && !mapsOf(game, camp).some(x => x.id === on)) ? 'checked' : ''}> ${esc(i.d.name)}</label>`).join('')}${on ? '<label class="tick"><input type="radio" name="map" value=""> No map</label>' : ''}</fieldset><p class="hint">Only you see it. If you change the map later, it changes here too.</p>`;

// ---- the same for every book whose storyboard is made of bubbles, papers or pins
// Which map a bubble has is a small item of its own (t: 'mapat', at: the bubble, map: the saved map) that goes to nobody but those who run the campaign.
const spots = (game, camp, node, b) => b.all('a').filter(i => i.d.g === game && i.d.t === 'mapat' && i.d.v === camp && i.d.at === node).sort((x, y) => (y.d.when || 0) - (x.d.when || 0));
export const linkOf = (game, camp, node, b = book) => (runs(game, camp, b) && spots(game, camp, node, b)[0]?.d.map) || '';
export function putLink(game, camp, node, map, b = book) {
  if (!runs(game, camp, b)) return; const l = spots(game, camp, node, b), mine = l.find(i => i.owner === b.me()), others = runners(game, camp, b).filter(n => n !== b.me());
  b.put({ id: mine?.id || newId(), kind: 'a', up: '~', see: others.length ? others : 'none', d: { g: game, t: 'mapat', v: camp, at: node, map, when: Math.max(Date.now(), (l[0]?.d.when || 0) + 1) } });
}
/** The Map part of a bubble's page, or '' for anybody who doesn't run the campaign. Its buttons go to spotPress(). */
export function spotPart({ game, camp, node, at }) {
  if (!runs(game, camp)) return ''; return `<section class="mb-spot">${mapPart({ game, camp, scene: true, map: linkOf(game, camp, node), at, node, btn: (verb, words, look = '') => `<button type="button" class="btn small ${look}" data-spot="${esc(verb)}">${words}</button>` })}</section>`;
}
/** A press on one of those buttons: false if it was another button. name: the bubble's. foes: not used any more, the table looks them up itself. done: draws the page again. */
export async function spotPress(button, { game, camp, name = 'this', done = () => {} }) {
  const said = button?.dataset?.spot; if (!said) return false; const { ask, say } = await import('../shared/ui.js'); const cut = said.indexOf(':'), verb = said.slice(0, cut), node = said.slice(cut + 1), on = linkOf(game, camp, node);
  if (verb === 'map') { const f = await ask(`A map for ${name}`, mapChoice(game, camp, on)); if (f) { putLink(game, camp, node, String(f.get('map') || '')); done(); } }
  else if (verb === 'look') { if (!window.open(tableUrl(game, camp, { place: 'picture', spot: node }), 'worldbook-table')) say('The browser stopped the new page. Allow pop-ups for this site, then try again.'); }
  else if (verb === 'play') try { toTable(on, game, camp); } catch (e) { say(e.message); }
  return true;
}
