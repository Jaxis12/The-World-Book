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
  gear: [{ id: 'medkit', name: 'Medkit', kind: 'item', text: 'heals' }, { id: 'boom', name: 'Boom Stick', kind: 'item', text: 'pop' }, { id: 'chip', name: 'Brain Chip', kind: 'cyber', text: 'zap' }, { id: 'zap', name: 'Zap', kind: 'hack', text: 'zz' },
    { id: 'orb', name: 'Glow Orb', kind: 'quest', text: 'a job' }, { id: 'cell', name: 'Power Cell', kind: 'item', text: 'juice' }, { id: 'buzz', name: 'Buzz Pill', kind: 'narco', text: 'fizz' }],
  enemies: [{ id: 'grunt', name: 'Grunt', hp: 5, stats: { vig: 1, gra: 2, min: 0, tec: 0 }, moves: [] }],
  tables: [{ id: 'scars', name: 'Scars', group: 'scars', dice: 'd6', rows: [
    { roll: '1', name: 'Tin Body', text: 'TEC becomes 3 and every other stat 0; you get a random cybertech implant installed.' },
    { roll: '2', name: 'Bad Code', text: 'Every HACK costs 1 Energy more.' }, { roll: '3', name: 'Passenger', text: '-1 to all your stats (not below 0), and you can never escape a combat again.' },
    { roll: '4', name: 'Rewind', text: 'You lose all your cybertech and all your EXP.' }, { roll: '5', name: 'Old Wound', text: 'You take 1 damage every time you lose a Challenge Roll.' }, { roll: '6', name: 'Gone', text: 'Dead.' }] },
    { id: 'pick-side', name: 'Which side', dice: 'd1', rows: [{ roll: '1', name: 'Gears', text: 'Roll their friendly list.', then: ['synth-neutral'] }] },
    { id: 'synth-neutral', name: 'Gear Minds friendly', faction: 'synth', dice: 'd1', rows: [{ roll: '1', name: 'Hello', text: 'They wave.' }] },
    { id: 'synth-hostile', name: 'Gear Minds angry', faction: 'synth', dice: 'd1', rows: [{ roll: '1', name: 'Grr', text: 'They shoot.' }] }] }]);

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

// ---- round 3: fights first, later steps, requirements, counts (made-up rows)
const won1 = E.rowOffers({ text: 'A raider in a [[s:tug]] comes for you. Win: a [[g:medkit]].', gear: ['medkit'], fight: ['tug'] });
ok(won1.afterFight && won1.plain.gear[0] === 'medkit', 'a fight row: its reward waits for the win');
const free1 = E.rowOffers({ text: 'A bar: you get a free [[g:medkit]], then a [[e:grunt]] comes for you.', gear: ['medkit'], fight: ['grunt'] });
ok(!free1.afterFight, 'given before the fight: no wait');
const del = E.rowOffers({ text: 'A wreck still carries a Glow Orb. Finish its run by taking it to the nearest Settlement: 2 Power Cells and +1 Gear Minds.', gear: ['cell'], favor: { synth: 1 } });
ok(del.plain.gear.join() === 'orb' && !del.plain.favor.synth, 'a delivery: you carry the thing now, nothing paid yet');
const dl = del.plain.later?.[0]?.alts?.[0]?.eff;
ok(dl && dl.gear.filter(x => x === 'cell').length === 2 && dl.favor.synth === 1 && dl.drop?.[0] === 'orb', 'paid on delivery: 2 cells, Favor, and the thing handed over');
const ret = E.rowOffers({ text: 'A lab restores your Health if you need it. Take 3 Glow Orbs, then return for 110 Serum and +1 Star League.', gear: ['orb'] });
ok(ret.plain.fill.includes('hp') && ret.plain.gear.length === 3 && ret.plain.later[0].alts[0].eff.add.serum === 110 && ret.plain.later[0].alts[0].eff.favor.federation === 1, 'now: heal and 3 orbs; on return: Serum and Favor');
const tt = E.rowOffers({ text: 'ROLL GRACE: success +1 Hyperdrive and 5 Energy; failure lose 6 Health and 3 Energy.' });
ok(tt.rolls[0].win.add.hyper === 1 && tt.rolls[0].win.add.energy === 5, '"+1 Hyperdrive and 5 Energy": both');
const lc = E.rowOffers({ text: 'A hauler lost its cargo. ROLL GRACE: success they give you 30 Scraps and 70 Serum.' });
ok(lc.rolls[0].win.add.scraps === 30 && lc.rolls[0].win.add.serum === 70, '"they give you" is a gain');
const cs = E.rowOffers({ text: 'A holed ship: 2 random narcobiotics and a hidden 100 Serum.', gain: { serum: 100 } });
ok(cs.plain.add.serum === 100 && cs.plain.rand.filter(k => k === 'narco').length === 2, 'random gear kept beside the row’s own fields');
const sur = E.rowOffers({ text: 'A pirate stops you. **Surrender**: hand over 3 inventory items or 100 Serum. **Attack**: fight it; if you win, take 2 [[g:boom]].', gear: ['boom'], fight: ['grunt'] });
ok(sur.choices.length === 3 && sur.choices.some(c => c.eff.add.serum === -100) && sur.choices.some(c => /3 inventory items/.test((c.eff.hand || []).join())) && sur.choices.find(c => c.label === 'Attack').afterFight, 'Surrender: two ways to pay; Attack waits for the win');
const rr = E.rowOffers({ text: 'Robot arms. ROLL TECH. **Success:** +1 Hyperdrive and 30 Scraps for each cybertech implant you have.', gain: { hyperdrive: 1 } });
ok(rr.rolls.length === 1 && rr.rolls[0].win.add.hyper === 1 && rr.rolls[0].win.per?.[0]?.n === 30 && E.isEmpty(rr.plain), 'a bold Success roll, Scraps per implant, nothing given without the roll');
const rp = E.applyEffect(rr.rolls[0].win, { c: { scraps: 0, hyper: 0, favor: {}, inv: [], cyber: ['chip', 'x'] } });
ok(rp.c.scraps === 60 && rp.c.hyper === 1, '30 Scraps for each of 2 implants');
const bot = E.rowOffers({ text: 'A STARLINE Helper Bot drifts in space. ROLL TECH. Success: keep it in your cargo hold; at any time spend 3 Energy to have it repair 4 Hull.' });
ok(!bot.rolls[0].win.add.energy && /Helper Bot/.test(bot.rolls[0].win.cargo?.[0]?.name || ''), 'the bot goes in the Cargo Hold; its 3 Energy is for later use');
const hold = E.applyEffect(bot.rolls[0].win, { c: { favor: {}, inv: [] }, ship: { cargo: [] } });
ok(hold.ship.cargo.length === 1 && /Helper Bot/.test(hold.ship.cargo[0].name), 'into the ship’s Cargo Hold');
const pp = E.rowOffers({ text: 'A prism: +1 to a stat of your choice, for good.' });
ok(pp.choices.length === 4 && pp.choices[0].eff.stats.vig === 1, 'one button per stat');
ok(E.applyEffect(pp.choices[3].eff, { c: { stats: { vig: 1, gra: 1, min: 1, tec: 2 }, favor: {}, inv: [] } }).c.stats.tec === 3, '+1 TECH on the sheet');
const jl = E.rowOffers({ text: 'Fight 2 [[e:grunt]] and take their [[g:boom]]: hand it in at a Star League Settlement for +1 Star League Favor, or sell it at a Sky Thieves Settlement for 200 Serum.', gear: ['boom'], fight: ['grunt'] });
const ja = jl.plain.later?.[0]?.alts || [];
ok(jl.afterFight && jl.plain.gear.join() === 'boom' && !jl.plain.favor.federation && ja.length === 2 && ja[0].eff.favor.federation === 1 && ja[1].eff.add.serum === 200 && ja.every(a => a.eff.drop?.[0] === 'boom'), 'one of two ways later, each handing the loot over');
const ds = E.rowOffers({ text: 'A server. With +3 Jelly Folk Favor: they send the password and you take a Medkit. Or ROLL VIGOR to force the door: success gives a Medkit and +1 Hyperdrive.', gear: ['medkit'] });
ok(!ds.plain.favor.medusa && E.isEmpty(ds.plain) && ds.ifs.length === 1 && ds.ifs[0].eff.need.favor.medusa === 3 && ds.ifs[0].eff.gear[0] === 'medkit' && ds.ifs[0].orRoll, 'a Favor requirement, not a gain');
ok(ds.rolls[0].win.gear[0] === 'medkit' && ds.rolls[0].win.add.hyper === 1, 'the roll gives the named gear too');
ok(/Favor 3 or more/.test(E.needProblem(ds.ifs[0].eff, { name: 'Ann', favor: { medusa: 1 } })) && !E.needProblem(ds.ifs[0].eff, { favor: { medusa: 3 } }), 'the need is checked against the taker');
ok(E.isEmpty(E.rowOffers({ text: 'A bar: buy [[g:medkit]] or [[g:boom]].', gear: ['medkit', 'boom'] }).plain), 'gear for sale is not free');
const or2 = E.rowOffers({ text: '1 [[g:medkit]] or 2 [[g:boom]].', gear: ['medkit', 'boom'] });
ok(or2.choices.length === 2 && or2.choices[1].eff.gear.length === 2 && E.isEmpty(or2.plain), '"A or B": a choice, not both');
ok(E.readEffect('You gain 1,250 Serum.').add.serum === 1250 && E.readEffect('Reward 1,250 Serum.').later[0].alts[0].eff.add.serum === 1250, 'a number with a comma; a Reward is paid later');
ok(E.rowOffers({ text: 'Defeat a [[e:grunt]] nearby.', favor: { warg: 1 }, fight: ['grunt'] }, { quest: true }).plain.later[0].alts[0].eff.favor.warg === 1, 'a job’s reward is a quest step');
const { rollChain, chainFavor } = await import('../docs/worlds/astroprisma/chain.js');
chainFavor(f => (f === 'synth' ? -1 : 0)); ok(rollChain('pick-side').at(-1).table === 'synth-hostile', 'Favor -1: the faction’s hostile list');
chainFavor(() => 0); ok(rollChain('pick-side').at(-1).table === 'synth-neutral', 'Favor 0: the neutral list');
chainFavor(null); ok(rollChain('pick-side').at(-1).table === 'synth-neutral', 'no voyage open: as the row says');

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

// round 4: a reward that waits at a place ("going there gives …") is a quest step, not something to take at once
const gth = E.rowOffers({ text: 'A note points to a crate 2 tiles south; going there gives a [[g:medkit]] and 9 Serum.', gear: ['medkit'], gain: { serum: 9 } });
ok(!gth.plain.gear.length && !gth.plain.add.serum && gth.plain.later?.[0]?.alts?.[0]?.eff?.add?.serum === 9 && gth.plain.later[0].alts[0].eff.gear.includes('medkit'), '"going there gives": paid once the crew gets there (Collect after its quest is ticked)');
console.log(bad ? `${bad} failed` : 'voyage tests passed'); process.exit(bad ? 1 : 0);
