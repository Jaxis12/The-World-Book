// Faction space for the map's faction overlay. Every faction holds the hexes of its own Settlements (and Bases). In Campaign Mode its
// Strength adds zones the book lists (p.133): WARG takes planets, ISF the tiles around its Bases and neutral starships, Medusa Research
// Outposts and Star Cruisers, Corsairs Pirate Hideouts and Asteroid Seas, the Synth Arch Helios Farms, Void and Ringed Planets. A hex
// two factions claim stays neutral. Whoever runs the voyage can set any hex by hand (a capture, a story event): that wins.
import { FACTIONS } from './data.js';
import { tileNames, rulerOf } from './art.js';
import { near, ringOf } from './map.js';

const has = (names, re) => re.test(names[0] || '');      // the most specific tile only (a Void Planet is also a "Planet")
/** Which factions claim a found hex by the Strength rules (Campaign Mode). */
function claims(e, n, str, isfBases) {
  const names = tileNames(e), out = [], st = f => Number(str?.[f]) || 0, ship = (e.steps || []).some(x => /starship/.test(x.table));
  if (st('warg') >= 1 && has(names, /^(small|medium) planet$/i)) out.push('warg');
  if (st('warg') >= 2 && has(names, /^giant planet$|moon/i)) out.push('warg');
  if (st('federation') >= 1 && isfBases.some(b => near(b).includes(n))) out.push('federation');
  if (st('federation') >= 2 && e.kind === 'neutral' && ship) out.push('federation');
  if (st('federation') >= 3 && e.kind === 'hostile' && ship && e.fought) out.push('federation');
  if (st('medusa') >= 2 && has(names, /^(research station|star cruiser|colony ship)$/i)) out.push('medusa');
  if (st('corsair') >= 2 && has(names, /^(pirate hideout|asteroid sea)$/i)) out.push('corsair');
  if (st('synth') >= 2 && has(names, /^(helios farm|void planet|ringed planet)$/i)) out.push('synth');
  return [...new Set(out)];
}
/** The overlay: { hex number: faction id | 'neutral' } for the hexes that belong to someone (or are contested), from what this viewer sees.
 *  seen: { n: entry }; hand: { n: faction | 'neutral' } set by hand; str: { faction: 0–3 }; campaign: Campaign Mode; bases, barriers: hex numbers. */
export function zonesOf({ seen = {}, hand = {}, str = {}, campaign = false, bases = [], barriers = [] } = {}) {
  const out = {}, owner = n => (FACTIONS.includes(hand[n]) ? hand[n] : seen[n] && !seen[n].hidden ? rulerOf(seen[n]) : '');
  const isfBases = campaign ? bases.filter(b => owner(b) === 'federation') : [];
  for (const [k, e] of Object.entries(seen)) {
    const n = Number(k); if (!e || e.hidden || e.kind === 'unknown') continue;
    const own = rulerOf(e); if (own) { out[n] = own; continue; }      // a Settlement is its faction's
    if (!campaign || barriers.includes(n)) continue;
    const c = claims(e, n, str, isfBases); if (c.length) out[n] = c.length > 1 ? 'neutral' : c[0];
  }
  if (campaign && (Number(str.corsair) || 0) >= 3) for (const [n, f] of Object.entries(out)) if (f !== 'corsair' && ringOf(Number(n)) === 'outer' && !bases.includes(Number(n))) out[n] = 'neutral';
  for (const [n, f] of Object.entries(hand)) { if (f === 'none') delete out[n]; else if (f === 'neutral' || FACTIONS.includes(f)) out[n] = f; }      // anything else is ignored
  return out;
}
/** Turf War counts: { faction: hexes held }. */
export const turf = zones => Object.values(zones).reduce((t, f) => (FACTIONS.includes(f) ? { ...t, [f]: (t[f] || 0) + 1 } : t), {});
