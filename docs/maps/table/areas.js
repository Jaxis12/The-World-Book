// Special areas on the table (fire, darkness, hard-to-cross ground...): those of the map, those only the DM knows of, and those the DM puts down during play. FORMAT.md, "Zones".
// What each rule does: light-* changes the light (D&D), slow, no-entry and cover become part of the ground, smoke stops looking, harm with dice hurts by itself (fight.mjs). The rest only shows its name and note, and the DM decides.
// A hidden one does nothing, except hurt: then it goes off like a trap, and players see it from there on.
import { cells, levels, runs } from '../mapformat.js'; import { HARMS, RULES as DRAWN, WHEN, harmOf } from '../maker/studio/zones.js';
/** Travel points are only for the live table: the map builder doesn't offer them. */
export const RULES = { ...DRAWN, travel: { group: 'For the party', name: 'Travel point', color: '#6fe3d2', say: 'The whole party has to stand here to leave.' } }, known = r => Object.hasOwn(RULES, r);
export { HARMS, WHEN };
export const nameOf = z => z.name || RULES[z.rule]?.name || 'Special area';
/** What players read about a rule: the builder's words without its hints for whoever draws it. */
export const tells = z => { const s = (RULES[z.rule]?.say || '').replace(/\s*(Say|Write)\b[^.]*\./g, '').trim(); return s || (z.hurts || z.harm || HARMS.includes(z.rule) ? 'It hurts whoever is in it.' : ''); };
const LIGHT = { 'light-bright': 'bright', 'light-dim': 'dim', 'light-dark': 'dark', 'light-magic-dark': 'magic' }, MECH = new Set([...Object.keys(LIGHT), 'slow', 'no-entry', 'smoke', 'cover', 'safe', 'travel']); export const lightRule = r => LIGHT[r] || '';
/** Does the table do everything about it by itself? If not, the DM hears when somebody walks into it. */
export const byItself = (z, game) => (lightRule(z.rule) ? game === 'dnd' : MECH.has(z.rule) || rolls(z, game));
/** Dice it can roll by itself: it has some, this game has fight rules, and what to roll against it is something this game has. */
const rolls = (z, game) => !!z.harm && ['dnd', 'lancer', 'cyberpunkred'].includes(game) && (!z.harm.save || !!saveOf(z.harm.save.a, game));
/** All of them, each with { level, from: 'map' | 'dm' | 'own', on, seen }. all, known: the whole truth and what players could know, before anything is put into them. */
export function listAreas(t, all, known1) {
  const had = new Set(levels(known1).flatMap(L => (L.zones || []).map(z => `${L.id}|${z.id}`))), out = [], add = (z, level, seen, from) => { const s = t.areaIs?.[z.id] || {}; out.push({ ...z, level, from, on: !s.off, seen: s.seen ?? seen, ...(s.does !== undefined || z.does ? { does: s.does !== undefined ? s.does : z.does } : {}), ...(s.fired ? { fired: true } : {}) }); };
  for (const L of levels(all)) for (const z of L.zones || []) add(z, L.id, had.has(`${L.id}|${z.id}`), 'map'); for (const z of t.dm.zones || []) add(z, z.level || '', false, 'dm'); for (const z of t.areas || []) add(z, z.level || '', !!z.seen, 'own'); return out;
}
/** Puts them into a map nobody else holds yet. players: without the hidden ones. What changes walking and cover becomes a piece of ground of the kind 'area', which is never drawn (solids.mjs, under). */
export function bake(m, list, players) {
  for (const L of [m, ...(m.levels || [])]) { const id = L === m ? '' : L.id, l = list.filter(z => z.on && z.level === id && (z.seen || !players)); if (!l.length) { delete L.zones; continue; } L.zones = l.map(z => (z.seen ? z : { ...z, hid: true }));
    const g = l.filter(z => z.seen).flatMap(z => (z.rule === 'slow' ? [{ slow: true }] : z.rule === 'no-entry' ? [{ solid: true }] : z.rule === 'cover' ? [{ cover: z.cover || 'some' }] : []).map(o => ({ id: `area:${z.id}`, kind: 'area', cells: z.cells, ...o }))); if (g.length) L.ground = [...(L.ground || []), ...g]; } return m;
}
/** Those that hurt or hide, in the shape a lasting spell has, for the fight's own rules. */
export const asSpells = (list, game) => list.filter(z => z.on && (rolls(z, game) || z.rule === 'smoke' && z.seen)).map(z => ({ id: `area:${z.id}`, area: z.id, n: nameOf(z), by: '', level: z.level, cells: cells(z.cells), ...(z.rule === 'smoke' ? { veil: true } : {}), ...(z.seen ? {} : { hid: true }), ...(z.once ? { once: true } : {}), ...(rolls(z, game) ? harmFor(z, game) : {}) }));
const D_TYPE = { fire: 'fire', cold: 'cold', acid: 'acid', poison: 'poison', electric: 'lightning' }, L_TYPES = ['Kinetic', 'Energy', 'Explosive', 'Burn', 'Heat'], ABILITY = { str: 'STR', dex: 'DEX', con: 'CON', int: 'INT', wis: 'WIS', cha: 'CHA' }, SKILL = { hul: 'hull', agi: 'agility', sys: 'systems', eng: 'engineering' };
/** What to roll against it, in the game's own words, or '' when this game has no such roll. */
export const saveOf = (a, game) => (game === 'lancer' ? SKILL : game === 'cyberpunkred' ? {} : ABILITY)[String(a || '').trim().toLowerCase().slice(0, 3)] || '';
function harmFor(z, game) { const h = z.harm, [, d = '', add] = /^(\d+d\d+)?([+-]?\d+)?$/.exec(h.d) || [], said = String(h.type || '').trim().toLowerCase(), type = game === 'lancer' ? L_TYPES.find(x => x.toLowerCase() === said) || (z.rule === 'hurt' ? 'Kinetic' : 'Energy') : said || D_TYPE[z.rule] || '', a = h.save && saveOf(h.save.a, game); return { when: h.when, dmg: [{ d, add: Number(add) || 0, type }], ...(a ? { save: { a, dc: h.save.dc, half: !!h.save.half } } : {}) }; }
export { cells, harmOf, runs };
