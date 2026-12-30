// Templates from the map builder: rooms, buildings and other parts somebody kept to use again. Each belongs to one person's account, not to a campaign or a book.
// An item of kind 'a': { g: the book it was made in, t: 'tpl', name, made, shared, tpl: { v: 1, grid, w, h, floors: how many, pic: a small picture, z: the part, packed } } (the part itself: docs/maps/maker/studio/parts.js)
// Who gets it: whoever made it and the owner of the site (number 0), always; with "Add to shared" everybody with a code. The builder says so to whoever saves one.
import { book, newId } from '../shared/saved.js';
import { pack, unpack } from './keep.js';

const PART = 19000, MOST = 105000;
const seeOf = (shared, b) => (shared ? 'all' : b.me() === 0 ? 'none' : [0]);
const all = b => b.all('a').filter(i => i.d.t === 'tpl' && i.d.tpl);
const nameOf = (n, b) => (n === 0 ? 'the DM' : b.names[n] || 'a player');
const own = (id, b) => { const i = b.get(id); if (i?.d?.t !== 'tpl' || !b.mine(i)) throw new Error('Only whoever made a template can change it.'); return i; };
/** What went wrong while sending, in words, or nothing. */
const sent = async (id, b) => { await b.sendAll?.(); return b.get(id)?.stuck; };

/** Every template this person may use, the newest first. mine: they made it. who, by: the number and name of who did. */
export const templates = (b = book) => all(b).map(i => ({ id: i.id, name: i.d.name || 'A template', game: i.d.g, shared: !!i.d.shared, mine: b.mine(i), who: i.owner, by: nameOf(i.owner, b), made: i.d.made || 0, grid: i.d.tpl.grid === 'hex' ? 'hex' : 'square', pic: /^data:image\/(webp|png|jpeg);base64,[\w+/=]*$/.test(i.d.tpl.pic || '') ? i.d.tpl.pic : '' })).sort((x, y) => y.made - x.made);
/** The players who have templates, for the owner's drop-down. Nobody else gets such a list. */
export const people = (b = book) => (b.me() !== 0 ? [] : [...new Set(all(b).map(i => i.owner))].filter(n => n !== 0).map(id => ({ id, name: nameOf(id, b) })).sort((x, y) => x.name.localeCompare(y.name)));
export async function partOf(id, b = book) { const i = b.get(id); if (i?.d?.t !== 'tpl' || !i.d.tpl) throw new Error('That template isn’t there any more.'); return unpack(i.d.tpl.z); }
export async function keepTemplate(game, { name, shared = false, part, pic = '' }, b = book) {
  const z = await pack(part); if (z.join('').length > MOST) throw new Error('This is too big for a template. Choose a smaller part.'); const id = newId();
  b.put({ id, kind: 'a', up: '~', see: seeOf(shared, b), d: { g: game, t: 'tpl', name: String(name || 'A template').slice(0, 60), made: Date.now(), shared: !!shared, tpl: { v: 1, grid: part.grid, w: part.w, h: part.h, floors: part.floors.length, pic: pic.length < PART ? pic : '', z } } }, { undo: false });
  const why = await sent(id, b); if (why) { b.remove(id, { undo: false }); throw new Error(why); } return id;
}
export async function shareTemplate(id, shared, b = book) { own(id, b); b.put({ id, see: seeOf(shared, b), d: { shared: !!shared } }, { undo: false }); const why = await sent(id, b); if (why) throw new Error(why); }
export async function dropTemplate(id, b = book) { own(id, b); b.remove(id, { undo: false }); await b.sendAll?.(); }
/** What the builder gets (its store.mjs: `library`). viewing: the owner is looking as a player, so nothing is changed. */
export function library(game, viewing) { const free = f => async (...a) => { if (viewing()) throw new Error('You’re looking as a player. Go back to your own view first.'); return f(...a); }; return { people: () => people(), list: async () => templates(), get: id => partOf(id), keep: free(o => keepTemplate(game, o)), share: free(shareTemplate), drop: free(dropTemplate) }; }
