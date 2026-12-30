// Travel maps saved to a campaign (docs/maps/maker/studio/travel.js). Two items of kind 'a', so that nothing the players may not know ever leaves for them:
//   t: 'travel', v: the campaign, did: the map's own id, name, shown, map: { grid, cols, rows, pic, z: all of it, packed }      only for whoever runs the campaign
//   t: 'trip', v, did, name, map: { z: trip(map), packed }      for the campaign's players, there only while the game master lets them open it
import { book, newId } from '../shared/saved.js';
import { cloud } from '../shared/cloud.js';
import { pack, runners, runs, unpack } from './keep.js';
const MOST = 105000, PART = 19000, all = (game, t, b) => b.all('a').filter(i => i.d.g === game && i.d.t === t && i.d.map).sort((x, y) => (y.changed || 0) - (x.changed || 0)), one = l => [...new Map([...l].reverse().map(i => [`${i.d.v}|${i.d.did}`, i])).values()].reverse();
const others = (game, camp, b) => { const l = runners(game, camp, b).filter(n => n !== b.me()); return l.length ? l : 'none'; };
/** Everybody who plays in it: for D&D also the DM, when they let somebody else run it to play along. */
export function players(game, camp, b = book) { const run = runners(game, camp, b), c = camp ? b.get(camp) : null, l = game === 'dnd' && !camp ? b.all('k').find(k => k.owner === 0)?.d.who || (cloud.who()?.players || []).map(p => p.id) : c?.d.who || []; return [...new Set([...l, ...(game === 'dnd' && c?.d.seat ? [0] : [])])].filter(n => !run.includes(n)); }
/** The travel maps of a campaign, for whoever runs it. */
export const travelsOf = (game, camp, b = book) => (runs(game, camp, b) ? one(all(game, 'travel', b).filter(i => i.d.v === camp)) : []);
/** The travel maps this person's game masters show them. A map only counts when it comes from somebody who runs that campaign. */
export const tripsOf = (game, b = book) => one(all(game, 'trip', b).filter(i => i.owner !== b.me() && (game === 'dnd' ? i.owner === 0 || runners(game, i.d.v, b).includes(i.owner) || b.get(i.d.v)?.d.dm === i.owner : b.get(i.d.v)?.owner === i.owner) && !runs(game, i.d.v, b)));
export async function saveTravel(game, camp, doc, trip, pic = '', shown = false, b = book) {
  if (!runs(game, camp, b)) throw new Error('Only whoever runs a campaign can save maps to it.'); const z = await pack(doc), y = shown ? await pack(trip) : []; if (Math.max(z.join('').length, y.join('').length) > MOST) throw new Error('This map is too big to save to a campaign. Make it smaller in Settings.');
  const mine = t => all(game, t, b).find(i => i.d.v === camp && i.d.did === doc.id && b.mine(i)), was = mine('travel'), old = mine('trip'), id = was?.id || newId(), name = String(doc.name || 'A travel map').slice(0, 60), see = players(game, camp, b);
  b.put({ id, kind: 'a', up: '~', see: others(game, camp, b), d: { g: game, t: 'travel', v: camp, did: doc.id, name, shown: !!shown, made: was?.d.made || Date.now(), map: { grid: doc.grid, cols: doc.cols, rows: doc.rows, pic: pic.length < PART ? pic : '', z } } }, { undo: false });
  if (shown) b.put({ id: old?.id || newId(), kind: 'a', up: '~', see: see.length ? see : 'none', d: { g: game, t: 'trip', v: camp, did: doc.id, name, map: { z: y } } }, { undo: false }); else if (old) b.remove(old.id, { undo: false });
  await b.sendAll?.(); const it = b.get(id); if (it?.stuck) { const why = it.stuck; if (!was) b.remove(id, { undo: false }); throw new Error(why); } return { id, late: !!it?.dirty };
}
const find = (list, id) => list.find(i => i.id === id || i.d.did === id);
export async function travelOf(game, id, b = book) { const i = find(one(all(game, 'travel', b)).filter(x => runs(game, x.d.v, b)), id); if (!i) throw new Error('That map isn’t in the campaign any more.'); return { doc: await unpack(i.d.map.z), camp: i.d.v, shown: !!i.d.shown }; }
export async function tripOf(game, id, b = book) { const i = find(tripsOf(game, b), id); if (!i) throw new Error('Your game master has closed this map.'); return unpack(i.d.map.z); }
/** Deletes a travel map, and what the players had of it. */
export function dropTravel(game, id, b = book) { const i = find(all(game, 'travel', b), id); if (!i) return; b.remove(all(game, 'travel', b).concat(all(game, 'trip', b)).filter(x => x.d.did === i.d.did && x.d.v === i.d.v && b.mine(x)).map(x => x.id), { undo: false }); }
/** Somebody joined, left, or runs it now: the right people get the maps again. */
export function settleTravels(game, b = book) { const l = [...all(game, 'travel', b), ...all(game, 'trip', b)].filter(i => b.mine(i)).flatMap(i => { const w = players(game, i.d.v, b), see = !runs(game, i.d.v, b) ? 'none' : i.d.t === 'travel' ? others(game, i.d.v, b) : w.length ? w : 'none'; return JSON.stringify(see) === JSON.stringify(i.see) ? [] : [{ id: i.id, see, d: {} }]; }); if (l.length) b.put(l, { undo: false }); return l.length; }
