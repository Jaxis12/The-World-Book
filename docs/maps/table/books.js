// The books for the live table's numbers (cards.js and bible.js), from the site's own data and packs. On the owner's computer the table has a file of its own with the same names, which reads files.
// It works in the browser of whoever runs the game: only they set up boards.
import { cloud } from '../../js/shared/cloud.js';
import { data } from '../../js/shared/world.js';
import { shelf } from '../../js/shared/saved.js';
import * as packs from '../../worlds/dnd/characters/packs.js';
import { Rules } from '../../worlds/dnd/characters/rules.js';
import { heroAt } from '../../worlds/dnd/characters/heroes.js';
import { bookRules } from '../../worlds/dnd/characters/players.js';
import { openRules } from '../../worlds/dnd/rules/look.js';
import { dmMonsters } from '../../js/story/dm.js';
import { load } from '../../worlds/dnd/monsters/load.js';

let R, D, SP, heroes, DB, free = [], book1 = { spells: {}, abilities: {} }, beasts1 = new Map(), ln;
export let party = null; /** fn(game): the campaign's own sheets (site.js). */ export const partyFrom = fn => { party = fn; };
/** Everything the numbers of this game need, read once: cards.js asks for it before it works anything out. */
const got = {}; export const ready = game => (got[game] ||= (game === 'dnd' ? dnd() : Promise.resolve()).catch(e => { delete got[game]; throw e; }));
async function dnd() {
  await cloud.packsReady(); const [rules, d, sp, h, db, texts] = await Promise.all([bookRules(() => {}), data('players'), data('spells'), data('heroes'), load(), openRules().catch(() => null), reading()]);
  R = rules; if (texts?.items) R.addTexts(texts.items); D = d; SP = sp; heroes = h; DB = db; free = db.list.slice(); await dmMonsters(DB); beasts1 = new Map(Object.entries(DB.bySlug));
}
/** How the spells and abilities of the books work at the table: in parts beside the maps, kept in this browser until they change. */
async function readBible() {
  const was = await shelf.get('table:bible').catch(() => null); let first; try { first = await cloud.call('GET', '/m/bible/part-1'); } catch (e) { if (was) return was.book; throw e; }
  const rest = await Promise.all(Array.from({ length: (first.data.of || 1) - 1 }, (_, i) => cloud.call('GET', `/m/bible/part-${i + 2}`))), all = [first, ...rest].map(p => p.data), out = Object.assign({}, first.data.rest); for (const p of all) for (const k of ['spells', 'abilities']) out[k] = { ...out[k], ...p[k] };
  shelf.put('table:bible', { book: out }).catch(() => {}); return out;
}
const reading = async () => { book1 = await readBible(); }; export const bible = () => book1;
export async function sheetRules() { await ready('dnd'); return { Rules, D, SP, heroes, heroAt, packs, R }; }
export const allRules = async () => (await sheetRules()).R;
export const beasts = () => beasts1, creatures = () => free, everyBeast = () => DB.list, saved = () => [];
/** The item library of the D&D book, for filling a shop (site.js). */
export async function itemsFrom() { await ready('dnd'); return DB; }
/** What a place of the city sells: keepers.js, once whoever runs the game has the list of who sells what (site.js puts it there). */
let cy; export async function cyberBook() {
  if (cy) return cy; const [D, R1, F] = await Promise.all(['data', 'rules', 'fightrules'].map(n => import(`../../worlds/cyberpunkred/${n}.js`))); if (!await D.load() && !D.CPR.people.length) throw new Error('The Cyberpunk RED book isn’t here. Open Cyberpunk RED once and try again.'); return (cy = { ...D, R: R1, F, making: () => import('../../worlds/cyberpunkred/making.js') });
}
export async function lancerBook() {
  if (ln) return ln; const [L, C, P, F] = await Promise.all(['data', 'calc', 'rules', 'fightrules'].map(n => import(`../../worlds/lancer/${n}.js`))); if (!await L.load()) throw new Error('The Lancer book isn’t here. Open Lancer once and try again.'); return (ln = { ...L, C, P, F });
}
