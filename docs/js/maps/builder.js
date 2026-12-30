// The map builder as a tab in every World Book: #/mapbuilder in D&D, #/<at>/mapbuilder in the others (not `maps`: Call of Cthulhu has a page of its own there). ?open=<saved map>, ?travel=<travel map>, ?camp=<the campaign it's for>. app.js opens it.
// The builder itself is a page of its own in docs/maps/, shown in a frame so its looks and the book's don't mix. It's made in the owner's private folder and copied from there: don't change docs/maps/ by hand.
// They talk through window.worldbookMaps: what the builder may ask the World Book is all in here.
import { esc } from '../shared/text.js';
import { book } from '../shared/saved.js';
import { cloud } from '../shared/cloud.js';
import { viewing } from '../shared/view.js';
import { data } from '../shared/world.js';
import { view, setTitle } from '../shared/page.js';
import { drawingOf, myMaps, mapsOf, runs, saveMap, settle } from './keep.js';
import { look } from './list.js';
import { library } from './templates.js';
import { dropTravel, saveTravel, settleTravels, travelOf, travelsOf, tripOf, tripsOf } from './travels.js';

/** Where a game's own packs keep its creatures, for the names the builder suggests. */
const FOES = { lancer: ['npcs'], cyberpunkred: ['people'], astroprisma: ['enemies'], cthulhu: ['people'] };
async function creatures(game) {
  if (game === 'dnd') { const l = await data('creatures'), a = Array.isArray(l) ? l : l.creatures || []; return { names: a.map(c => c.name).sort(), book: a.map(c => ({ slug: c.slug, name: c.name, size: c.size })) }; }
  const names = new Set(); for (const { pack: d } of cloud.shared()) if (d.game === game) { for (const k of FOES[game] || []) for (const c of Array.isArray(d[k]) ? d[k] : []) if (c?.name) names.add(c.name); }
  return { names: [...names].sort(), book: [] };
}
const travelsHas = (game, id) => !tripsOf(game).some(i => i.d.did === id || i.id === id);
const at = b => (b.at ? `#/${b.at}/mapbuilder` : '#/mapbuilder');
/** The tab for it in a book's menu. */
export const tab = b => `<a href="${at(b)}" data-nav="mapbuilder">Map builder</a>`;

/** b: the book (shelf/books.js), world: its pages, for the names of its campaigns. */
export async function builderPage(b, world, params) {
  const here = location.hash, say = t => { view.innerHTML = `<section class="page"><h1>Map builder</h1><p>${t}</p></section>`; }; setTitle('Map builder'); await look(); if (location.hash !== here) return;
  if (!cloud.who() || cloud.who().off) return say('Sign in with your code on the <a href="#/">shelf</a> first.');
  if (innerWidth < 900) return say('The map builder needs a computer: this screen is too small to draw on. Your saved maps are waiting in your campaign.');
  await book.ready(); if (location.hash !== here) return; settle(b.id); settleTravels(b.id); const camps = async () => (await world.campaigns()).filter(c => runs(b.id, c.id));
  const open = params.get('open') || '', want = params.get('camp'), ride = params.get('travel') || '', nameOf = async () => new Map((await world.campaigns()).map(c => [c.id, c.name])), own = () => { if (viewing) throw new Error('You’re looking as a player. Go back to your own view to save.'); };
  window.worldbookMaps = {
    game: b.id, me: book.me(), open, library: library(b.id, () => viewing), want: want ?? (open ? book.get(open)?.d?.v : null) ?? null, creatures,
    // a book may have other homes for a map than a campaign somebody runs (mapHomes in its pages.js: { list, has, get, save }): in Astroprisma, the crew's own ship
    /** The campaigns this person runs. here: this drawing is in it already. */
    camps: async did => [...(world.mapHomes?.list(did) || []), ...(await camps()).map(c => ({ id: c.id, name: c.name, over: !!c.over, here: mapsOf(b.id, c.id).some(i => book.mine(i) && i.d.did === did) }))],
    saved: async () => { const l = new Map((await camps()).map(c => [c.id, c.name])), ids = new Set([...l.keys()].flatMap(c => mapsOf(b.id, c).map(i => i.id))); for (const i of myMaps(b.id)) ids.add(i.id); return [...ids].map(id => book.get(id)).sort((x, y) => (y.changed || 0) - (x.changed || 0)).map(i => ({ id: i.id, name: i.d.name, camp: l.get(i.d.v) || 'a campaign that has ended' })); },
    get: async id => (await world.mapHomes?.get(id)) || drawingOf(id), save: (camp, drawing, pic) => { if (viewing) throw new Error('You’re looking as a player. Go back to your own view to save.'); return world.mapHomes?.has(camp) ? world.mapHomes.save(camp, drawing, pic) : saveMap(b.id, camp, drawing, pic); },
  };
  // travel maps (docs/maps/maker/studio/travelstore.js asks for these)
  window.worldbookMaps.travel = {
    open: ride, camps: async () => (await camps()).map(c => ({ id: c.id, name: c.name, over: !!c.over })), list: async () => (await camps()).flatMap(c => travelsOf(b.id, c.id).map(i => ({ id: i.d.did, name: i.d.name, game: b.id, camp: c.name }))),
    get: async id => { const r = await travelOf(b.id, id); return { doc: r.doc, camp: { id: r.camp, name: (await nameOf()).get(r.camp) || 'a campaign', shown: r.shown } }; }, save: async (camp, doc, pic, shown) => { own(); const T = await import(new URL('../../maps/maker/studio/travel.js', import.meta.url).href); return saveTravel(b.id, camp, doc, T.trip(doc), pic, shown); }, drop: async id => { own(); dropTravel(b.id, id); },
    maps: async () => (await camps()).flatMap(c => mapsOf(b.id, c.id).map(i => ({ id: i.id, name: i.d.name, campId: c.id }))), go: id => { location.hash = `${at(b)}?open=${id}`; },
    trips: () => tripsOf(b.id).map(i => ({ id: i.d.did, name: i.d.name, camp: i.d.v })), trip: id => tripOf(b.id, id), watch: fn => { const frame = view.firstElementChild, off = book.listen(() => (frame.isConnected ? fn() : off())), beat = setInterval(() => { if (!frame.isConnected) clearInterval(beat); else if (document.visibilityState === 'visible') book.fresh?.(4000); }, 5000); },
  };
  view.innerHTML = `<iframe class="mb-frame" title="Map builder for ${esc(b.name)}" src="maps/maker/studio/${ride ? `travel.html#${travelsHas(b.id, ride) ? 'id' : 'trip'}=${encodeURIComponent(ride)}` : 'index.html'}"></iframe>`; view.firstElementChild.focus();
  const top = document.querySelector('.top'), fit = () => document.documentElement.style.setProperty('--mb-top', `${Math.round(top.getBoundingClientRect().height)}px`); fit(); new ResizeObserver(fit).observe(top);      // the menu can take two lines
}
