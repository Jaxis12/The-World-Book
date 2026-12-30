// The battle maps of the ready-made D&D campaigns, for whoever runs one. They're on the server, beside the campaign's own pack, and go to nobody else (getMaps() in cloud/worker.js).
// Which fight of the book is on which map: the row 'fights' of each campaign, [{ bubble, fight, map: '<campaign or areas>/<map>', wave, stand, note }], made in the map maker's folder.
import { cloud } from '../shared/cloud.js';
import { shelf } from '../shared/saved.js';
import { templates } from '../story/dm.js';

let list = null, when = 0; const kept = new Map();
/** Every map this person may have: [{ camp, id, changed, info }]. Asked again after ten minutes. */
async function all() { if (!list || Date.now() - when > 600000) { when = Date.now(); list = cloud.call('GET', '/m').then(o => o.maps.map(m => ({ ...m, info: JSON.parse(m.info) }))).catch(e => { list = null; throw e; }); } return list; }
/** For the table's list: this campaign first, then the shared places, then the other campaigns. */
export async function mapsFor(slug) {
  const [l, names] = await Promise.all([all(), templates().catch(() => [])]), by = new Map(); for (const m of l) if (m.id !== 'fights') { if (!by.has(m.camp)) by.set(m.camp, []); by.get(m.camp).push({ id: m.id, ...m.info }); }
  const first = c => (c === slug ? 0 : c === 'areas' ? 1 : 2), name = c => (c === 'areas' ? 'Places any campaign can use' : names.find(n => n.slug === c)?.name || c[0].toUpperCase() + c.slice(1)); return [...by].map(([id, maps]) => ({ id, name: name(id), maps })).sort((a, b) => first(a.id) - first(b.id) || a.name.localeCompare(b.name));
}
/** The fights of a campaign that have a map, kept in this browser until they change. [] when there are none, or no connection. */
export async function fightsOf(slug) {
  if (!slug) return []; if (kept.has(slug)) return kept.get(slug); const p = (async () => {
    const m = (await all()).find(x => x.camp === slug && x.id === 'fights'); if (!m) return []; const key = `maps:${slug}`, was = await shelf.get(key).catch(() => null); if (was?.changed === m.changed) return was.list;
    const o = await cloud.call('GET', `/m/${slug}/fights`); shelf.put(key, { changed: o.changed, list: o.data }).catch(() => {}); return o.data;
  })().catch(() => { kept.delete(slug); return []; }); kept.set(slug, p); return p;
}
const plain = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** The entry of one fight of a bubble. A bubble knows where in the book it's from (d.src); a fight goes by its name, or by its place when the names were never changed. */
export function entry(l, b, i) { const id = String(b?.d.src || '').split(':')[0], f = b?.d.fights?.[i], here = id && f ? l.filter(x => x.bubble === id) : []; return here.find(x => plain(x.fight) === plain(f.name)) || null; }
/** The map of that fight and how to set it up: { camp, id, name, waves, say, what }, or null. */
export async function fightOf(b, i, slug) { const e = entry(await fightsOf(slug), b, i); if (!e) return null; const [camp, id] = e.map.includes('/') ? e.map.split('/') : [slug, e.map]; return { camp, id, name: e.fight || b.d.name, waves: e.wave ? [e.wave] : [], what: camp === 'areas' ? 'A map of our own that fits this fight, with everybody who’s in it.' : 'The map of this place, with everybody who’s in this fight.', say: [e.note, e.waves?.length > 1 && `Some of them only come later in this fight. When they do, put them on under “Other fights on this map” in your panel: number ${e.waves.filter(w => w && w !== e.wave).join(' and ')}.`, e.also?.length && `This fight goes on on ${e.also.length === 1 ? 'another map' : `${e.also.length} more maps`}: ${await names(e.also.map(a => a.map), slug)}.`].filter(Boolean).map(String) }; }
const names = async (l, slug) => { const maps = await all(); return l.map(m => { const [c, id] = m.includes('/') ? m.split('/') : [slug, m]; return maps.find(x => x.camp === c && x.id === id)?.info.name || id; }).join(', '); };
