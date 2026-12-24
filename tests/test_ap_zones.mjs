// node tests/test_ap_zones.mjs   The faction overlay: a Settlement is its faction's, Campaign Mode Strength claims tiles by kind (book p.133),
// a hex two factions claim stays neutral, Corsair Strength 3 clears the outer ring, and a hand-set hex wins. Made-up tables only.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build } = await import('../docs/worlds/astroprisma/data.js');
const { zonesOf, turf } = await import('../docs/worlds/astroprisma/zones.js');
const row = (name, extra = {}) => ({ roll: '1', name, ...extra });
build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' }, tables: [
  { id: 'settlement-faction', name: 'Ruler', dice: 'd10', rows: ['Corsair Syndicate', 'W.A.R.G.', 'Medusa Sector', 'Intersolar Federation', 'Synth Arch'].map(n => row(n)) },
  { id: 'inner-ring-encounters', name: 'Inner', dice: 'd6', rows: [row('Settlement'), row('Planet'), row('Ring Event'), row('Neutral Encounter')] },
  { id: 'inner-planet-shape', name: 'Shape', dice: 'd6', rows: [row('Small Planet'), row('Void Planet'), row('One Moon')] },
  { id: 'inner-event-type', name: 'Event', dice: 'd6', rows: [row('Helios Farm'), row('Research Outpost')] },
  { id: 'neutral-starship-encounters', name: 'Ships', dice: 'd6', rows: [row('A trader')] },
  { id: 'outer-ring-encounters', name: 'Outer', dice: 'd6', rows: [row('Settlement'), row('Ring Event')] },
  { id: 'outer-event-type', name: 'Outer event', dice: 'd6', rows: [row('Pirate Hideout')] }] }]);
const st = (...p) => ({ steps: p.map(([table, at]) => ({ table, at })) });
const settle = f => ({ kind: 'settlement', ...st(['inner-ring-encounters', 0], ['settlement-faction', f]) });
const seen = {
  1: settle(0),                                                                        // Corsair Settlement
  2: { kind: 'planet', ...st(['inner-ring-encounters', 1], ['inner-planet-shape', 0]) }, // Small Planet: WARG at 1
  3: { kind: 'planet', ...st(['inner-ring-encounters', 1], ['inner-planet-shape', 1]) }, // Void Planet: Synth at 2
  4: { kind: 'event', ...st(['inner-ring-encounters', 2], ['inner-event-type', 1]) },    // Research Outpost: Medusa at 2
  5: { kind: 'neutral', ...st(['inner-ring-encounters', 3], ['neutral-starship-encounters', 0]) }, // neutral starship: ISF at 2
  6: { kind: 'planet', ...st(['inner-ring-encounters', 1], ['inner-planet-shape', 2]) }, // medium planet & one moon: WARG at 2
  19: { kind: 'event', ...st(['outer-ring-encounters', 1], ['outer-event-type', 0]) },   // Pirate Hideout: Corsair at 2
  20: settle(2), 21: { name: 'Explored', kind: 'unknown', hidden: true } };
let z = zonesOf({ seen });
ok(z[1] === 'corsair' && z[20] === 'medusa' && Object.keys(z).length === 2, 'a standard game: only the Settlements');
z = zonesOf({ seen, campaign: true, str: { warg: 1 } });
ok(z[2] === 'warg' && !z[6] && !z[3], 'WARG Strength 1: small and medium planets only');
z = zonesOf({ seen, campaign: true, str: { warg: 2, synth: 2, medusa: 2, federation: 2, corsair: 2 } });
ok(z[6] === 'warg' && z[3] === 'synth' && z[4] === 'medusa' && z[5] === 'federation' && z[19] === 'corsair', 'Strength 2 zones for every faction');
z = zonesOf({ seen: { ...seen, 7: { kind: 'planet', ...st(['inner-ring-encounters', 1], ['inner-planet-shape', 1]) } }, campaign: true, str: { synth: 2, warg: 2 } });
ok(z[7] === 'synth', 'a void planet is the Synth Arch’s, not WARG’s');
z = zonesOf({ seen: { 2: seen[2] }, campaign: true, str: { warg: 1, federation: 1 }, bases: [1], hand: { 1: 'federation' } });
ok(z[2] === 'neutral', 'claimed by WARG and by ISF around its Base: neutral');
z = zonesOf({ seen: { ...seen, 22: settle(1) }, campaign: true, str: { corsair: 3, warg: 2 } });
ok(z[22] === 'neutral' && z[19] === 'corsair' && z[2] === 'warg', 'Corsair Strength 3: other factions’ outer ring tiles go neutral');
z = zonesOf({ seen, hand: { 1: 'synth', 2: 'warg', 20: 'none' } });
ok(z[1] === 'synth' && z[2] === 'warg' && !z[20], 'set by hand wins, and "nobody’s" clears a hex');
ok(!zonesOf({ seen, hand: { 2: 'pirates?' } })[2], 'a hand-set owner that isn’t a faction is ignored');
ok(!zonesOf({ seen }).hasOwnProperty(21), 'a hex the game master hasn’t shared tells nothing');
ok(JSON.stringify(turf({ 1: 'warg', 2: 'warg', 3: 'neutral', 4: 'synth' })) === '{"warg":2,"synth":1}', 'Turf War counts');
console.log(bad ? `${bad} failed` : 'zone tests passed'); process.exit(bad ? 1 : 0);
