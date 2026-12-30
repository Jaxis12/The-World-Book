// Maps from the map builder, saved to a campaign. Works for every World Book.
// A saved map is an item of kind 'a': { g: the game, t: 'map', v: the campaign ('' is the first D&D one), name, did: the drawing's own id, made,
//   map: { v: 2, grid, cols, rows, floors: how many, pic: a small picture, z: the whole drawing, packed } }
// It holds the DM's secrets (hidden rooms, traps, notes), so THE RULE: it goes only to whoever runs that campaign, never to the players, and there's no button that changes that.
// What the players may see comes out of finish() in docs/maps/maker/studio/convert.js: { map, dm }. Show them only `map`.
import { book, newId } from '../shared/saved.js';

const PART = 19000, MOST = 105000;      // a text in an item is cut at 20000 letters, and an item may have 130000 (savedrules.js, cloud/worker.js)
const pipe = async (bytes, by) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer());
/** A drawing as short pieces of text, and back. */
export async function pack(o) { const b = await pipe(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('gzip')); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); s = btoa(s); return s.match(new RegExp(`.{1,${PART}}`, 'g')) || []; }
export async function unpack(z) { try { return JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(z.join('')), c => c.charCodeAt(0)), new DecompressionStream('gzip')))); } catch { throw new Error('This map can’t be read.'); } }

/** The numbers of the people who run a campaign (0 is the site's DM). D&D's belong to the DM, who can let a player run one; every other game's is run by whoever made it. */
export function runners(game, camp, b = book) {
  if (game === 'dnd') { if (!camp) return [0]; const g = b.get(camp); return g?.kind !== 'g' ? [] : !g.d.dm ? [0] : g.d.seat ? [g.d.dm] : [0, g.d.dm]; }
  const c = b.get(camp); return c?.kind === 'a' && c.d.g === game && c.d.t !== 'map' ? [c.owner] : [];
}
export const runs = (game, camp, b = book) => runners(game, camp, b).includes(b.me());
const seeOf = (game, camp, b) => { const l = runners(game, camp, b).filter(n => n !== b.me()); return l.length ? l : 'none'; };
const all = (game, b) => b.all('a').filter(i => i.d.g === game && i.d.t === 'map' && i.d.map);
/** The maps of a campaign for whoever runs it, the newest first. */
export const mapsOf = (game, camp, b = book) => (runs(game, camp, b) ? all(game, b).filter(i => i.d.v === camp).sort((x, y) => (y.changed || 0) - (x.changed || 0)) : []);
/** Every map somebody saved, in whatever campaign, also one that has ended since. */
export const myMaps = (game, b = book) => all(game, b).filter(i => i.owner === b.me());

/** Saves a drawing to a campaign. The same drawing again replaces the one that's there. Resolves with { id, again: it was there already, late: it's only on this computer so far }. */
export async function saveMap(game, camp, drawing, pic = '', b = book) {
  if (!runs(game, camp, b)) throw new Error('Only whoever runs a campaign can save maps to it.');
  const z = await pack({ ...drawing, ready: false }); if (z.join('').length > MOST) throw new Error('This map is too big to save to a campaign. Save it to a file, or split it in two.');
  const was = mapsOf(game, camp, b).find(i => b.mine(i) && i.d.did === drawing.id), id = was?.id || newId();
  b.put({ id, kind: 'a', up: '~', see: seeOf(game, camp, b), d: { g: game, t: 'map', v: camp, name: String(drawing.name || 'A map').slice(0, 60), did: drawing.id, made: was?.d.made || Date.now(), map: { v: 2, grid: drawing.grid, cols: drawing.cols, rows: drawing.rows, floors: drawing.floors.length, pic: pic.length < PART ? pic : '', z } } }, { undo: false });
  await b.sendAll?.(); const it = b.get(id); if (it?.stuck) { const why = it.stuck; if (!was) b.remove(id, { undo: false }); throw new Error(why); } return { id, again: !!was, late: !!it?.dirty };
}
export async function drawingOf(id, b = book) { const i = b.get(id); if (i?.d?.t !== 'map' || !i.d.map) throw new Error('That map isn’t in the campaign any more.'); return unpack(i.d.map.z); }
export const dropMap = (id, b = book) => b.remove(id, { undo: false });
/** Somebody else runs a D&D campaign now: your maps in it go to them too, or stop going to who ran it. */
export function settle(game, b = book) { const l = myMaps(game, b).flatMap(i => { const see = seeOf(game, i.d.v, b); return JSON.stringify(see) === JSON.stringify(i.see) ? [] : [{ id: i.id, see, d: {} }]; }); if (l.length) b.put(l, { undo: false }); return l.length; }
