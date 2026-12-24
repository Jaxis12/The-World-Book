// node tests/test_ap_voyage.mjs   Astroprisma voyages: two people changing one voyage both keep their change (savedrules deep merge),
// what a rolled row gives, costs and asks to roll (effects.js), Take it caps, and Abyssal Scars on a sheet. Made-up content only.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
const store = {}; globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build } = await import('../docs/worlds/astroprisma/data.js');
const { deep, merge } = await import('../docs/js/shared/savedrules.js');
const E = await import('../docs/worlds/astroprisma/effects.js');

build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' },
  factions: [{ id: 'medusa', name: 'Jelly Folk' }, { id: 'federation', name: 'Star League' }, { id: 'warg', name: 'Wolf Pack' }, { id: 'corsair', name: 'Sky Thieves' }, { id: 'synth', name: 'Gear Minds' }],
  gear: [{ id: 'medkit', name: 'Medkit', kind: 'item', text: 'heals' }, { id: 'boom', name: 'Boom Stick', kind: 'item', text: 'pop' }, { id: 'chip', name: 'Brain Chip', kind: 'cyber', text: 'zap' }, { id: 'zap', name: 'Zap', kind: 'hack', text: 'zz' }],
  enemies: [{ id: 'grunt', name: 'Grunt', hp: 5, stats: { vig: 1, gra: 2, min: 0, tec: 0 }, moves: [] }],
  tables: [{ id: 'scars', name: 'Scars', group: 'scars', dice: 'd6', rows: [
    { roll: '1', name: 'Tin Body', text: 'TEC becomes 3 and every other stat 0; you get a random cybertech implant installed.' },
    { roll: '2', name: 'Bad Code', text: 'Every HACK costs 1 Energy more.' }, { roll: '3', name: 'Passenger', text: '-1 to all your stats (not below 0), and you can never escape a combat again.' },
    { roll: '4', name: 'Rewind', text: 'You lose all your cybertech and all your EXP.' }, { roll: '5', name: 'Old Wound', text: 'You take 1 damage every time you lose a Challenge Roll.' }, { roll: '6', name: 'Gone', text: 'Dead.' }] }] }]);

// ---- a clash on one voyage: both people's changes survive
const base = { g: 'astroprisma', t: 'voyage', hexes: { '0:1': { name: 'A' } }, log: [{ at: 1, text: 'start' }], quests: [{ id: 'q1', text: 'find it', done: false }], ship: { hull: 20, fuel: 10, cargo: [] }, cycle: 3 };
const mine = { ...base, hexes: { ...base.hexes, '0:2': { name: 'B' } }, log: [...base.log, { at: 2, text: 'mine' }], quests: [...base.quests, { id: 'q2', text: 'new', done: false }], ship: { ...base.ship, hull: 14 } };
const there = { ...base, hexes: { ...base.hexes, '0:3': { name: 'C' } }, log: [...base.log, { at: 3, text: 'theirs' }], quests: [{ id: 'q1', text: 'find it', done: true }], ship: { ...base.ship, fuel: 8 } };
const m = deep(base, mine, there);
ok(m.hexes['0:2'] && m.hexes['0:3'] && m.hexes['0:1'], 'both new hexes kept');
ok(m.log.length === 3 && m.log.some(l => l.text === 'mine') && m.log.some(l => l.text === 'theirs'), 'both journal lines kept');
ok(m.quests.length === 2 && m.quests[0].done === true, 'quest ticked there and quest added here');
ok(m.ship.hull === 14 && m.ship.fuel === 8, 'ship: hull from here, fuel from there');
const gone = deep({ pins: { a: [1], b: [2] } }, { pins: { a: [1] } }, { pins: { a: [1], b: [2], c: [3] } });
ok(!gone.pins.b && gone.pins.c, 'a removal here and an addition there');
const viaMerge = merge({ kind: 'a', d: base }, { kind: 'a', d: mine }, { kind: 'a', d: there });
ok(viaMerge.d.hexes['0:3'] && viaMerge.d.hexes['0:2'], 'merge() uses the deep merge for Astroprisma items');

// ---- what a row gives
const o1 = E.rowOffers({ text: 'Wreckage: gain 60 Scraps, a [[g:medkit]] and 2 [[g:boom]]. +1 Jelly Folk Favor.' });
ok(o1.plain.add.scraps === 60 && o1.plain.gear.filter(x => x === 'boom').length === 2 && o1.plain.gear.includes('medkit'), 'gains and gear read from words');
ok(o1.plain.favor.medusa === 1, 'Favor read from a faction name');
const o2 = E.rowOffers({ text: 'Fire! ROLL GRACE: success +1 Hyperdrive; failure lose 3 Fuel and 4 Hull.' });
ok(o2.rolls.length === 1 && o2.rolls[0].stat === 'gra' && o2.rolls[0].win.add.hyper === 1 && o2.rolls[0].lose.add.fuel === -3 && o2.rolls[0].lose.add.hull === -4, 'a stat roll with both outcomes');
ok(E.isEmpty(o2.plain), 'nothing given outside the roll');
const o3 = E.rowOffers({ text: 'A deal. **Help them**: gain a [[g:medkit]], +1 Star League Favor. **Rob them**: gain 100 Serum, -2 Star League Favor.' });
ok(o3.choices.length === 2 && o3.choices[1].eff.add.serum === 100 && o3.choices[1].eff.favor.federation === -2, 'choices with their own effects');
const o4 = E.rowOffers({ text: 'Loot.', gain: { serum: 40 }, costs: { energy: 2 }, gear: ['medkit'], favor: { warg: -1 } });
ok(o4.plain.add.serum === 40 && o4.plain.add.energy === -2 && o4.plain.favor.warg === -1 && o4.plain.gear[0] === 'medkit', 'the row’s own fields');
const o5 = E.rowOffers({ text: 'ROLL GRACE against a [[e:grunt]] at the door. Success: you slip past.' });
ok(o5.rolls[0]?.vs === 'grunt', 'a roll against an enemy');

// ---- taking it: caps, ship numbers to the ship, dice
const r1 = E.applyEffect({ add: { energy: 8, fuel: 6, hull: -25 }, favor: { synth: 2 }, gear: ['medkit'], fight: [] }, { c: { energy: 15, favor: {}, inv: [], scraps: 0 }, ship: { fuel: 10, hull: 20 } });
ok(r1.c.energy === 20 && r1.ship.fuel === 16 && r1.ship.hull === 0 && r1.c.favor.synth === 2 && r1.c.inv[0]?.id === 'medkit', 'Energy capped at 20, Fuel on the ship, Hull not below 0');
const r2 = E.applyEffect({ add: { hull: '-d4' }, favor: {}, gear: [], fight: [] }, { c: null, ship: { hull: 20 }, rng: () => 3 });
ok(r2.ship.hull === 17 && /d4/.test(r2.text), 'a d4 in an effect is rolled');

const r3 = E.applyEffect({ add: {}, favor: {}, gear: [], fight: [], fill: ['energy'], rand: ['cyber'] }, { c: { energy: 4, favor: {}, inv: [], memory: [], cyber: [] }, rng: () => 0 });
ok(r3.c.energy === 20 && r3.c.inv[0]?.id === 'chip', 'to full, and a random implant');
const r4 = E.applyEffect({ add: {}, favor: {}, gear: ['zap', 'medkit'], fight: [] }, { c: { favor: {}, inv: [], memory: [], cyber: [] } });
ok(r4.c.memory[0] === 'zap' && r4.c.inv[0]?.id === 'medkit', 'a rewarded hack goes into a free memory slot');
// ---- Abyssal Scars
const sheet = { stats: { vig: 2, gra: 1, min: 3, tec: 0 }, cyber: [], exp: 12, scarList: [] };
const s1 = E.scarOnSheet(sheet, { text: 'TEC becomes 3 and every other stat 0; you get a random cybertech implant installed.' }, () => 1);
ok(s1.c.stats.tec === 3 && s1.c.stats.vig === 0 && s1.c.cyber[0] === 'chip', 'Tin Body: stats set and an implant installed');
const s3 = E.scarOnSheet(sheet, { text: '-1 to all your stats (not below 0), and you can never escape a combat again.' });
ok(s3.c.stats.vig === 1 && s3.c.stats.tec === 0, 'minus one to every stat, never below 0');
const s4 = E.scarOnSheet({ ...sheet, cyber: ['chip'] }, { text: 'You lose all your cybertech and all your EXP.' });
ok(!s4.c.cyber.length && s4.c.exp === 0, 'Rewind: cybertech and EXP gone');
const marks = E.scarMarks({ scarList: [{ name: 'Passenger', text: 'never escape' }, { name: 'Old Wound', text: 'lose a Challenge' }, { name: 'Bad Code', text: 'costs 1 Energy more' }] });
ok(marks.symbiote && marks.wound && marks.corrupted && !marks.android, 'scar marks');

console.log(bad ? `${bad} failed` : 'voyage tests passed'); process.exit(bad ? 1 : 0);
