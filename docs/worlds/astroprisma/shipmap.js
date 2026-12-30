// A map of the crew's own starship. Anybody aboard may draw one in the map builder, or nobody does. It's only to look at: no fights are played on it.
// Unlike the maps a game master saves (js/maps/keep.js), everyone aboard sees all of it. An item of kind 'a', t 'shipmap', v: the voyage, map: as in keep.js.
// Everybody saves a drawing of their own; the newest one is the ship's map, so whoever draws on somebody else's makes the next version of it.
import { esc } from '../../js/shared/text.js';
import { book, newId } from '../../js/shared/saved.js';
import { pack, unpack } from '../../js/maps/keep.js';
import { G, idsOf } from './table.js';

const HOME = 'ship-', PART = 19000, MOST = 105000, pcs = (v, b) => { const ids = idsOf(v); return b.all('a').filter(i => i.d.g === G && i.d.t === 'pc' && ids.includes(i.d.v)).map(i => i.d.owner ?? i.owner); };
const uniq = l => [...new Set(l.filter(n => Number.isInteger(n) && n >= 0))], voyageOf = (id, b) => { const v = b.get(id); return v?.d?.g === G && v.d.t === 'voyage' ? v : null; };
/** Everybody aboard: who runs the voyage, who was asked along, and whose Spacefarers are in it. */
export const aboard = (v, b = book) => uniq([v.owner, ...(v.d.who || []), ...pcs(v, b)]);
const canDraw = (v, b = book) => !!v && !v.d.over && aboard(v, b).includes(b.me());
/** The map of a voyage's ship, or null. */
export const shipMap = (v, b = book) => { const ids = idsOf(v); return b.all('a').filter(i => i.d.g === G && i.d.t === 'shipmap' && ids.includes(i.d.v) && i.d.map).sort((x, y) => (y.d.when || 0) - (x.d.when || 0))[0] || null; };
const seen = (v, b) => uniq([0, ...aboard(v, b)]);
/** Saves a drawing as the ship's map. Resolves as saveMap() in keep.js does. */
export async function saveShip(id, drawing, pic = '', b = book) {
  const v = voyageOf(id, b); if (!canDraw(v, b)) throw new Error('Only the crew can draw a map of their ship.'); const z = await pack({ ...drawing, ready: false }); if (z.join('').length > MOST) throw new Error('This map is too big to save. Save it to a file, or make it smaller.');
  const was = b.all('a').find(i => i.d.t === 'shipmap' && i.owner === b.me() && idsOf(v).includes(i.d.v)), at = was?.id || newId();
  b.put({ id: at, kind: 'a', up: '~', see: seen(v, b), d: { g: G, t: 'shipmap', v: v.id, name: String(drawing.name || 'Our ship').slice(0, 60), did: drawing.id, when: Math.max(Date.now(), (shipMap(v, b)?.d.when || 0) + 1), map: { v: 2, grid: drawing.grid, cols: drawing.cols, rows: drawing.rows, floors: drawing.floors.length, pic: pic.length < PART ? pic : '', z } } }, { undo: false });
  await b.sendAll?.(); const it = b.get(at); if (it?.stuck) { const why = it.stuck; if (!was) b.remove(at, { undo: false }); throw new Error(why); } return { id: at, again: !!was, late: !!it?.dirty };
}
/** Somebody came aboard or left: your drawing goes to who's there now. */
export function shareShip(v, b = book) { const l = b.all('a').filter(i => i.d.t === 'shipmap' && i.owner === b.me() && idsOf(v).includes(i.d.v) && JSON.stringify(i.see) !== JSON.stringify(seen(v, b))); if (l.length) b.put(l.map(i => ({ id: i.id, see: seen(v, b), d: {} })), { undo: false }); }
/** For the map builder (js/maps/builder.js): the ships you may draw, beside the campaigns you run. */
export const mapHomes = {
  list: did => book.all('a').filter(i => i.d.g === G && i.d.t === 'voyage' && canDraw(i)).map(v => { const m = shipMap(v); return { id: HOME + v.id, name: `${v.d.ship?.name || 'The starship'} of ${v.d.name || 'your voyage'}, for everyone aboard to see`, over: false, here: m?.d.did === did, open: true }; }),
  has: id => String(id).startsWith(HOME), save: (id, drawing, pic) => saveShip(id.slice(HOME.length), drawing, pic),
  get: id => { const i = book.get(id); return i?.d?.t === 'shipmap' && i.d.map ? unpack(i.d.map.z) : null; },
};
const safe = p => (/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(p || '') ? p : ''), draw = (v, m) => `#/ap/mapbuilder?${m ? `open=${m.id}&` : ''}camp=${HOME}${v.id}`;
/** The ship's map in the Starship panel. Nothing for somebody who isn't aboard while there's no map. */
export function shipMapPart(v) {
  const m = shipMap(v), can = canDraw(v); if (!m) return can ? `<div class="ap-shipmap"><h3>The ship’s map</h3><p class="hint">Want to know what your ship looks like inside? Any of you can draw it. It’s only to look at, and everyone aboard sees it.</p><p><a class="btn small" href="${draw(v)}">Draw a map of the ship</a></p></div>` : '';
  const pic = safe(m.d.map.pic); return `<div class="ap-shipmap"><h3>The ship’s map</h3><a href="#/ap/v/${v.id}/ship">${pic ? `<img src="${pic}" alt="">` : ''}<b>${esc(m.d.name)}</b></a></div>`;
}
/** A page of its own for it: every floor, large. */
export function shipMapView(id, site) {
  const v = voyageOf(id, book); if (!v) { location.replace('#/ap/voyages'); return; } const here = location.hash, host = site.view; let was = '', floor = '';
  const page = async () => {
    if (location.hash !== here || !host.isConnected) return off(); const m = shipMap(v), can = canDraw(v), key = m ? `${m.id}|${m.d.when}` : 'none'; if (key === was) return undefined; was = key; site.setTitle('The ship’s map');
    host.innerHTML = `<section class="page ap"><p class="ap-crumb"><a href="#/ap/voyages">Voyages</a> · <a href="#/ap/v/${id}">${esc(v.d.name || 'Voyage')}</a></p><h1>${esc(m?.d.name || 'The ship’s map')}</h1>${m ? `<p class="hint">Drawn by ${m.owner === book.me() ? 'you' : esc(book.names?.[m.owner] || (m.owner ? 'a crewmate' : 'the DM'))}. Everyone aboard sees it.</p>` : '<p>Nobody has drawn the ship yet.</p>'}<p>${can ? `<a class="btn small primary" href="${draw(v, m)}">${m ? 'Change it' : 'Draw a map of the ship'}</a>` : ''}${m && book.mine(m) ? ' <button type="button" class="btn small" data-drop>Delete your map</button>' : ''}</p><div class="ap-shipfloors" data-floors></div><div class="ap-shipbig" data-big>${m ? '<p class="hint">Drawing it…</p>' : ''}</div></section>`;
    const x = host.querySelector('[data-drop]'); if (x) x.onclick = async () => { const { ask, say } = await import('../../js/shared/ui.js'); if (await ask('Delete this map?', '<p>It goes away for everyone aboard. If a crewmate drew one before you, that one comes back.</p>', { yes: 'Delete it', danger: true })) { book.remove(m.id, { undo: false }); say('The map is deleted.'); page(); } };
    if (m) try { const pics = await floors(await unpack(m.d.map.z)); if (was !== key || location.hash !== here) return undefined; const big = host.querySelector('[data-big]'), tabs = host.querySelector('[data-floors]'); if (!pics.some(p => p.id === floor)) floor = pics[0].id;
      const show = () => { const p = pics.find(q => q.id === floor); big.replaceChildren(p.pic); tabs.innerHTML = pics.length > 1 ? pics.map(q => `<button type="button" class="btn small" data-floor="${esc(q.id)}" aria-pressed="${q.id === floor}">${esc(q.name)}</button>`).join('') : ''; }; tabs.onclick = e => { const b = e.target.closest('[data-floor]'); if (b) { floor = b.dataset.floor; show(); tabs.querySelector('[aria-pressed=true]').focus(); } }; show();
    } catch (e) { console.error(e); const big = host.querySelector('[data-big]'), p = safe(m.d.map.pic); if (big) big.innerHTML = p ? `<img src="${p}" alt="">` : '<p>This map can’t be shown yet. Open it in the map builder.</p>'; }
    return undefined;
  };
  const off = book.listen(page); shareShip(v); page(); book.fresh?.(3000);
}
/** A drawing as pictures: [{ id, name, pic: canvas }], drawn by the map builder's own code. */
async function floors(d) {
  const base = new URL('../../maps/', import.meta.url), [{ finish }, { ground }, sheet, img] = await Promise.all([import(new URL('maker/studio/convert.js', base).href), import(new URL('maker/studio/draw.js', base).href), fetch(new URL('sheets/basic.json', base)).then(r => r.json()), (async () => { const i = new Image(); i.src = new URL('sheets/basic.webp', base).href; await i.decode(); return i; })()]);
  const { map } = finish(d, new Map(), sheet); return [{ id: '', name: d.floors[0].name || 'Ground floor' }, ...(map.levels || []).map(l => ({ id: l.id, name: l.name }))].map(l => { const { cv } = ground(map, l.id || null, sheet, img); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `The ship: ${l.name}`); return { ...l, pic: cv }; });
}
