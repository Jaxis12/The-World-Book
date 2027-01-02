// The pages of the D&D book, and what opens each address. A new section: add a line to PAGES, and a link in docs/index.html.
import { playersRoute, signedIn, store, playing } from './characters/players.js';
import { book } from '../../js/shared/saved.js';
import { rootsOf } from '../../js/shared/savedrules.js';
import { Story, pickCampaign } from '../../js/story/storycore.js';
import { libraryRoute } from './library/library.js';
import { storyRoute } from '../../js/story/story.js';
import { spellsRoute } from './spells/spells.js';
import { mineRoute } from '../../js/shared/mine.js';
import { lookRoute } from './rules/look.js';
import { browseRoute } from './items/browse.js';
import { dmMonsters } from '../../js/story/dm.js';
import { cloud } from '../../js/shared/cloud.js';
import { peopleRoute } from '../../js/story/people.js';
import { view, setTitle } from '../../js/shared/page.js';
import { home } from './pages/home.js';
import { settingsView } from './pages/settings.js';
import { themesView } from './pages/themes.js';
import { creditsView } from './pages/credits.js';
import { listView } from './monsters/list.js';
import { creatureView } from './monsters/page.js';
import { printView } from './monsters/print.js';
import { load } from './monsters/load.js';
import { dress } from './pages/dark.js';
import { useArt, thumb } from './monsters/thumb.js';
import { learnRoute } from './tutorial/learn.js';
import { walk } from './tutorial/guide.js';
import './items/middle.js';      // adds its pages to the story, as does the inbox
import './items/asks.js';
import { watchTable } from '../../js/maps/play.js';

let DB = null;
const PAGES = {
  monsters: (p, q, site) => listView('monsters', q, site),
  npcs: (p, q, site) => listView('npcs', q, site),
  players: (p, q, site) => playersRoute(p.slice(1), site),
  spells: (p, q, site) => spellsRoute(p.slice(1), q, site),
  library: (p, q, site) => libraryRoute(p.slice(1), q, site),
  feats: (p, q, site) => browseRoute('feats', q, site),
  items: (p, q, site) => browseRoute('items', q, site),
  look: (p, q, site) => lookRoute(q, site),
  story: (p, q, site) => storyRoute(site),
  mine: (p, q, site) => mineRoute(p.slice(1), site),
  learn: (p, q, site) => learnRoute(p.slice(1), site),
  settings: (p, q, site) => settingsView(site),
  cover: (p, q, site) => home(site),
  credits: (p, q, site) => creditsView(site),
};
/** What the shelf needs from this book. */
export { signIn, signOut, signedIn, randomCode, showCode } from './characters/players.js';
/** When a campaign was last used: the newest change on its map and boards, to a fight in it, or to what its characters have left. */
function lastIn(camp, chars, roots) {
  const its = i => (i.kind === 'n' ? chars.includes(i.d.to) : 'bpsr'.includes(i.kind) && i.up !== '~' && (roots.get(i.id) ?? '') === camp && !(i.kind === 'r' && i.up && !book.get(i.up))); return book.all().reduce((t, i) => (its(i) ? Math.max(t, i.changed || 0) : t), 0) || (camp && book.get(camp)?.changed) || 0;
}
/** The campaigns of whoever is signed in: [{ id, name, lv, over, who (null: everyone), chars: [name], last: when it was last used }] */
export async function campaigns() {
  if (!signedIn()) return []; await book.ready(); if (cloud.available()) await Promise.race([book.fresh(book.seq < 0 ? 0 : 10000), new Promise(r => setTimeout(r, book.seq < 0 ? 6000 : 1500))]);
  const S = new Story(book, { DB: { bySlug: {} }, thumb }, cloud.who()?.players || []), real = c => c.id || c.name || [...S.where.values()].includes('');
  const roots = rootsOf(book.all()); return S.camps.filter(real).map(c => { const p = S.party(c.id); return { ...c, name: c.name || 'The first campaign', chars: p.map(x => x.ch.name || 'No name yet'), last: lastIn(c.id, p.map(x => x.ch.id), roots) }; });
}
/** The characters of whoever is signed in, not their players', for the shelf: also those that are only in this browser. */
export async function characters() {
  if (!signedIn()) return []; await book.ready(); const me = cloud.who()?.me.id ?? 0;
  return store.all().filter(ch => (cloud.get(ch.id)?.owner ?? me) === me).map(ch => ({ ch: playing(ch), last: Math.max(cloud.get(ch.id)?.changed || ch.saved || 0, ...book.all('n').filter(i => i.d.to === ch.id).map(i => i.changed || 0)), end: ch.legend ? 'In the Hall of Legends' : '' }));
}
/** Which campaign the story opens with. */
export const choose = id => pickCampaign(id);
/** Puts a player in a campaign, or takes them out. */
export function putIn(camp, player, on, everyone) {
  const who = (camp.who || everyone).filter(id => id !== player).concat(on ? [player] : []), k = camp.id ? null : book.all('k').find(x => x.owner === 0);
  book.put(camp.id ? { id: camp.id, d: { who } } : { id: k?.id || 'colours0', kind: 'k', see: 'all', d: { who } }, { undo: false }); return who;
}
/** Everything the pages of this world need, read once. */
export async function open() { [DB] = await Promise.all([load(), dress()]); useArt(DB); return DB; }
/** Which section a page belongs to, for the menu. */
export const sectionOf = ([a, b]) => (a === 'm' ? (DB.bySlug[b]?.npc ? 'npcs' : 'monsters') : a === 'themes' ? 'settings' : a || '');
/** Brings in what only the DM or the players get. False if somebody turned the page meanwhile. again() draws the page once more. */
export async function prepare(again) {
  if (signedIn()) book.ready().then(() => watchTable('dnd'));
  const at = location.hash; await dmMonsters(DB); if (location.hash !== at) return false;
  if (/^#\/(monsters|npcs(?!\/)|m\/)/.test(at)) cloud.fresh(20000).then(async diff => { if (diff && await dmMonsters(DB) && location.hash === at) again(); });      // the DM may have switched Spoilers on or off
  return true;
}
/** Opens a page. False if this world has no such page. */
export function show(parts, params) {
  const [a, b, c] = parts, site = { view, setTitle, DB, thumb }; walk();      // the tutorial's card goes along
  if (a === 'npcs' && b === 'in' && c) return peopleRoute(parts.slice(2), params, site), true;
  if (a === 'm' && DB.bySlug[b]) return (c === 'print' ? printView : creatureView)(DB.bySlug[b], site), true;
  if (a === 'themes' || (a === 'settings' && b === 'themes')) return themesView(site), true;      // #/themes is the older address
  if (!Object.hasOwn(PAGES, a)) return false; PAGES[a](parts, params, site); return true;
}
