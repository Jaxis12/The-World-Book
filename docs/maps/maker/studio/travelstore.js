// Where travel maps are kept: in a campaign (docs/js/maps/travels.js, through the World Book around this page), or in this browser until then.
import { site } from './store.js'; import { checked } from './travel.js';
const P = `worldbook-travel:${site ? `${site.me}:` : ''}`, T = site?.travel || null;
export const camps = T ? () => T.camps() : null, maps = T ? () => T.maps() : async () => [], go = T?.go || null, asked = T?.open || '';
const keys = () => Object.keys(localStorage).filter(k => k.startsWith(P)), read = k => { try { return JSON.parse(localStorage[k]); } catch { return null; } };
/** Every travel map this person draws: { id, name, game, camp: the campaign's name or '' }, and those a game master shows them: trips. */
export async function list() { const here = keys().map(read).filter(Boolean).map(d => ({ id: d.id, name: d.name, game: d.game, camp: '' })).filter(d => !site || d.game === site.game); return { mine: [...(T ? await T.list() : []), ...here], trips: T ? T.trips() : [] }; }
/** { doc, camp: { id, name, shown } or null } */
export async function get(id) { const l = read(P + id); if (l) return { doc: checked(l), camp: null }; if (!T) throw new Error('That map isn’t here any more.'); const r = await T.get(id); return { doc: checked(r.doc), camp: r.camp }; }
export async function put(doc, camp, pic) { if (camp) return T.save(camp.id, doc, pic, camp.shown); try { localStorage[P + doc.id] = JSON.stringify(doc); } catch { throw new Error('This browser has no room left. Save the map to a file.'); } return {}; }
/** From this browser into a campaign. After that it's only there. */
export async function move(doc, camp, pic) { await T.save(camp.id, doc, pic, camp.shown); delete localStorage[P + doc.id]; }
export async function drop(id) { if (localStorage[P + id]) delete localStorage[P + id]; else await T?.drop(id); }
export const trip = async id => checked(await T.trip(id)), watch = fn => T?.watch(fn);
