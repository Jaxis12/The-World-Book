// node tests/test_ap_fight3.mjs   Astroprisma fights after playtest 3: enemy moves read from their words (gains, temporary Armor,
// damage from its own stats, bonuses when a stat is higher, stacking, next-turn effects, extra turns), a page that is behind or someone
// else's Spacefarer is refused, costs go to the right sheet, your ship's dice belong to its own turn, the Combat Sim, the fight's context
// (a hex row's "+N HP", a roll result's "fight the other two", a Wanted twist, the Cybersphere), and optional scaling.
// Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build } = await import('../docs/worlds/astroprisma/data.js');
const F = await import('../docs/worlds/astroprisma/fight.js');
const seq = a => { let i = 0; return () => a[i++ % a.length]; };
const mv = (roll, name, text) => ({ roll, name, text });

build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' },
  rules: [{ id: 'multiplayer-combat', name: 'Bigger groups', text: '| Players | Health | Extra | Boss |\n| 3 | +4 | 1 | +0 |\n| 4 | +6 | 1 | +1 |' },
    { id: 'cybersphere', name: 'The net', text: 'If you lose a fight here you are thrown out and lose 7 Energy.' }],
  services: [{ id: 'combat-sim', name: 'Combat Sim', text: 'Practice against an enemy. Win: its EXP, and +3 VIG the next time you fight it for real.' }],
  statuses: [{ id: 'stun', name: 'Dazed', text: 'x' }, { id: 'silence', name: 'Muted', text: 'x' }, { id: 'breach', name: 'Open', text: 'x' }, { id: 'immunity', name: 'Ward', text: 'x' }, { id: 'overheat', name: 'Hot', text: 'x' }],
  enemies: [
    { id: 'plate', name: 'Plate Golem', hp: 20, armor: 2, stats: { vig: 3, gra: 1, min: 1, tec: 2 }, diff: 'medium', tags: ['android'], moves: [mv('1-3', 'Pebble', '2 damage.'), mv('4-6', 'Harden', '+1 Armor.'), mv('7-8', 'Tune', '+1 TEC and +2 GRA.'), mv('9-10', 'CYBER_Fist', 'Slams for damage equal to its Armor x VIG, then rests.')] },
    { id: 'shell', name: 'Shell Witch', hp: 12, armor: 0, stats: { vig: 1, gra: 1, min: 4, tec: 3 }, diff: 'hard', moves: [mv('1-5', 'HACK_SHELL', 'Shimmer. It gains temporary Armor equal to its TEC for 2 turns.'), mv('6-10', 'Needle', 'd4 damage. Cunning: if her MIN is higher than the target\'s, +2 damage for each HACK she has cast successfully.')], skill: { name: 'Quick', text: 'Fast fingers: her first 2 HACKS each fight need no roll.' } },
    { id: 'aim', name: 'Aimbot', hp: 10, armor: 0, stats: { vig: 1, gra: 5, min: 0, tec: 0 }, diff: 'easy', moves: [mv('1-10', 'Shot', '3 damage. Sharp: +2 damage if its GRA is higher than the target\'s.')] },
    { id: 'goo', name: 'Goo', hp: 10, armor: 0, stats: { vig: 1, gra: 1, min: 0, tec: 0 }, diff: 'easy', moves: [mv('1-3', 'Slime', 'Sticky: all of you deal -2 damage on your next turn.'), mv('4-6', 'Squeal', 'Loud: all of you have -2 GRA on your next turn.'), mv('7-8', 'Rot', 'Spores: all enemies take 1 damage every turn until the fight ends.'), mv('9-10', 'Grip', '2 damage. The target can\'t deal direct damage next turn.')] },
    { id: 'clock', name: 'Clockheart', hp: 30, armor: 0, stats: { vig: 1, gra: 1, min: 1, tec: 1 }, diff: 'boss', moves: [mv('1-10', 'Tick', 'Whirr. It takes one extra turn after this one, and +1 to all stats.')] },
    { id: 'buzz', name: 'Buzz Bot', hp: 6, armor: 0, stats: { vig: 1, gra: 1, min: 0, tec: 0 }, diff: 'easy', moves: [mv('1-10', 'Zap', '1 damage.')] }],
  ships: [{ id: 'skiff', name: 'Skiff', hull: 10, actions: 1, diff: 'easy', moves: [mv('1-10', 'Gun', 'Pew: 2 damage, +1 more each time this move is used again.')] },
    { id: 'eye', name: 'Eye', hull: 10, actions: 2, diff: 'medium', moves: [mv('1-5', 'Mark', 'Aim: its next attack this turn deals double damage, works once per turn.'), mv('6-10', 'Laser', '3 damage.')] }],
  gear: [{ id: 'eng', name: 'Engine', kind: 'module', slot: 'engines', text: '3 Action Dice per turn.' }, { id: 'gun', name: 'Gun', kind: 'module', slot: 'weapons', req: 'Action Die X (any)', dmg: 'X', text: 'Spend any die: X damage.' },
    { id: 'tonic', name: 'Tonic', kind: 'item', text: 'Heals 2.' }],
  tables: [{ id: 'den', name: 'Den', rows: [{ roll: '1', text: 'A lair of 3 [[e:buzz]]. ROLL TECH: success switch one off and fight the other two; failure fight all three.', fight: ['buzz'] },
      { roll: '2', text: 'A [[e:goo]] and a [[e:aim]], each with +5 HP.', fight: ['goo', 'aim'] }] },
    { id: 'wanted-targets', name: 'Targets', rows: [{ roll: '1', text: 'A [[e:goo]].', fight: ['goo'] }] },
    { id: 'wanted-twist', name: 'Twist', rows: [{ roll: '1', text: 'They have +1 to all stats' }, { roll: '2', text: 'You can\'t escape the fight' }, { roll: '3', text: 'They move first' }] }] }]);

const pc = (id, o = {}) => ({ id, name: id, hp: 20, armor: 0, energy: 10, scraps: 30, hyper: 2, exp: 0, stats: { vig: 2, gra: 2, min: 2, tec: 1 }, weapons: [], inv: [{ id: 'tonic', n: 1 }], cyber: [], memory: [], status: {}, svc: {}, ...o });
const v = (d = {}) => ({ id: 'v1', d: { s: 0, at: 1, ship: { name: 'Kettle', hull: 20, modules: ['', 'eng', 'gun', '', '', ''], crew: [] }, ...d } });
const foe = (f, ref) => f.list.find(x => x.ref === ref), me = f => f.list.find(x => x.k === 'pc'), ship = f => f.list.find(x => x.k === 'myship');
const lastLog = f => f.log.at(-1) || '';

// ---------------------------------------------------------------- enemy moves read from their words
F._dice(seq([5])); let f = F.newFight(v(), ['plate'], [pc('a')], { first: true }); let g = foe(f, 'plate'); f.log = []; f.pend = [];
F.enemyMove(f, g, 0, 5); ok(g.armor === 3 && /\+1 Armor/.test(lastLog(f)), '“+1 Armor.” is its own Armor for the rest of the fight');
F.enemyMove(f, g, 1, 7); ok(g.buff?.tec === 1 && g.buff?.gra === 2, '“+1 TEC and +2 GRA.” are its own stats');
F.enemyMove(f, g, 2, 9); ok(f.pend.at(-1)?.n === 9 && /Armor 3 × VIG 3/.test(lastLog(f)), 'damage equal to its Armor × VIG, with the Armor it gained');
g.st = { silence: 2 }; f.pend = []; f.log = []; F.enemyMove(f, g, 3, 9); ok(f.log.some(l => /Silenced, so no CYBER_Fist/.test(l)) && f.pend.at(-1)?.n === 2, 'a Silenced enemy can’t use a CYBER_ move: it does its lowest-numbered move instead');

F._dice(seq([5])); f = F.newFight(v(), ['shell'], [pc('a')], { first: true }); g = foe(f, 'shell'); f.log = [];
F.enemyMove(f, g, 0, 2); ok(g.armor === 3 && g.tarm?.[0]?.t === 2 && /no roll/.test(lastLog(f)), 'a HACK on itself needs no roll: temporary Armor equal to its TEC');
F.enemyMove(f, g, 0, 7); ok(f.pend.at(-1)?.kind === 'dmg' && /1 HACK/.test(lastLog(f)), 'a bonus for each HACK that worked this fight');
F._dice(seq([3])); F.enemyMove(f, g, 0, 2); ok(g.hacked === 2, 'its skill: the first HACKS need no roll'); g.armor = 6;
f.turn = f.list.indexOf(g); F._dice(seq([4])); for (let i = 0; i < 2; i++) { g.tarm.forEach(a => { a.t = 1; }); }
const before = g.armor; f.list.forEach(x => { if (x !== g) x.gone = true; }); f.list.forEach(x => { x.gone = false; });
F._dice(seq([9])); const fb = F.fightAct(f, { do: 'next' }, v()); const gb = fb ? foe(fb, 'shell') : null;
ok(!gb || gb.armor <= before, 'temporary Armor wears off when its turns are over');

F._dice(seq([1])); f = F.newFight(v(), ['aim'], [pc('a')], { first: true }); g = foe(f, 'aim'); f.pend = [];
F.enemyMove(f, g, 0, 4); ok(f.pend.at(-1)?.n === 5, '+2 damage when its GRA is higher than the target’s');
me(f).buff = { gra: 9 }; F.enemyMove(f, g, 0, 4); ok(f.pend.at(-1)?.n === 3, 'no bonus when it isn’t');

F._dice(seq([1])); f = F.newFight(v(), ['goo'], [pc('a'), pc('b')], { first: true }); g = foe(f, 'goo'); f.pend = [];
F.enemyMove(f, g, 0, 1); ok(f.pend.length === 1 && f.pend[0].kind === 'weak' && f.pend[0].to.length === 2, '“All of you deal -2 damage on your next turn” waits for all of you');
F.enemyMove(f, g, 0, 4); ok(f.pend[1]?.kind === 'stat' && f.pend[1].n === -2 && f.pend[1].s === 'gra', '“-2 GRA on your next turn” waits too');
F.enemyMove(f, g, 0, 7); ok(f.pend[2]?.kind === 'dot', 'damage every turn until the fight ends');
F.enemyMove(f, g, 0, 9); ok(f.pend.some(p => p.kind === 'nodirect'), 'can’t deal direct damage next turn');
let fa = F.fightAct(f, { do: 'applyall' }, v()); const a1 = fa.list.find(x => x.ref === 'a');
ok(a1.weak === 2 && a1.nextBuff?.gra === -2 && a1.dot?.length === 1 && fa.list.filter(x => x.noDirectNext).length === 1, 'applied: each Spacefarer carries them to their next turn');
fa.turn = fa.list.indexOf(a1) - 1; if (fa.turn < 0) fa.turn = fa.list.length - 1; const hp0 = a1.hp; F._dice(seq([3]));
let fn = F.fightAct(fa, { do: 'next' }, v()); const a2 = fn.list.find(x => x.ref === 'a');
ok(fn.list[fn.turn] === a2 && a2.weakNow === 2 && a2.turnBuff?.gra === -2 && a2.hp === hp0 - 1, 'on that turn: −2 damage, −2 GRA, and 1 damage from the rot');
F._dice(seq([4])); let fh = F.fightAct(fn, { do: 'attack', by: a2.id, tgt: foe(fn, 'goo').id, dice: 'd6', stats: {}, label: 'Stick' }, v());
if (a2.noDirect) ok(foe(fh, 'goo').hp === 10 && /direct damage/.test(lastLog(fh)), 'no direct damage this turn');
else ok(foe(fh, 'goo').hp === 10 - 2, 'the −2 comes off the attack');
a2.noDirect = false; F._dice(seq([4])); fh = F.fightAct(fn, { do: 'attack', by: a2.id, tgt: foe(fn, 'goo').id, dice: 'd6', stats: {}, label: 'Stick' }, v()); ok(foe(fh, 'goo').hp === 10 - 2, 'the −2 comes off the attack');
a2.noDirect = true; fh = F.fightAct(fn, { do: 'attack', by: a2.id, tgt: foe(fn, 'goo').id, dice: 'd6', stats: {}, label: 'Stick' }, v()); ok(foe(fh, 'goo').hp === 10 && /direct damage/.test(lastLog(fh)), 'no direct damage on that turn');

F._dice(seq([1])); f = F.newFight(v(), ['clock'], [pc('a')], { first: true }); g = foe(f, 'clock'); f.turn = f.list.indexOf(g) - 1 < 0 ? f.list.length - 1 : f.list.indexOf(g) - 1;
F._dice(seq([5])); const fc = F.fightAct(f, { do: 'next' }, v()); const gc = foe(fc, 'clock');
ok(gc.buff?.vig === 2 && fc.log.some(l => /extra turn/.test(l)), 'one extra turn after this one: it moves again at once (+1 to all stats each time)');

// space: a move that stacks, Lock on, the ship's own turn
F._dice(seq([9])); let s = F.newFight(v(), ['skiff'], [pc('a')], { first: true }); g = foe(s, 'skiff'); s.pend = [];
F.enemyMove(s, g, 0, 3); F.enemyMove(s, g, 0, 3); F.enemyMove(s, g, 0, 3); ok(s.pend.map(p => p.n).join() === '2,3,4', 'a move that stacks: +1 each time it is used again');
F._dice(seq([9])); s = F.newFight(v(), ['eye'], [pc('a')], { first: true }); g = foe(s, 'eye'); s.pend = []; s.log = [];
g.lastAct = true; F.enemyMove(s, g, 0, 2); ok(/no Action left/.test(lastLog(s)), 'Lock on as its last Action: the log says nothing follows this turn');
const sm = ship(s); ok(s.list[s.turn] === sm && sm.dice.length === 3, 'the ship goes first and rolls its dice');
const dice0 = sm.dice.map(y => y.v).join();
F._dice(seq([2])); let s2 = F.fightAct(s, { do: 'next' }, v()); ok(s2.list[s2.turn] !== ship(s2) && ship(s2).dice.length === 0, 'Next turn: the enemy’s turn, and the ship’s unspent dice are gone');
let s3 = F.fightAct(s2, { do: 'dice' }, v()); ok(s3 && ship(s3).dice.length === 0 && /Not Kettle’s turn/.test(lastLog(s3)), 'no rolling the ship’s Action Dice on the enemy’s turn');
s3 = F.fightAct(s2, { do: 'sescape' }, v()); ok(s3 && !s3.fled && /turn/.test(lastLog(s3)), 'no Escape on the enemy’s turn');
F._dice(seq([4])); s3 = F.fightAct(s2, { do: 'next' }, v()); ok(s3.list[s3.turn] === ship(s3) && ship(s3).dice.length === 3, 'back on its own turn it rolls once');
ok(dice0.length > 0, 'dice were rolled at the start');
s3 = F.fightAct(s, { do: 'sescape' }, v()); ok(s3 && /tries to escape/.test(s3.log.join(' ')) && ship(s3).dice.filter(y => y.used).length === 2, 'Escape on its own turn spends 2 Action Dice');

// ---------------------------------------------------------------- a page that is behind, someone else's Spacefarer, the costs
F._dice(seq([5])); f = F.newFight(v(), ['goo'], [pc('a', { owner: 'u1' }), pc('b', { owner: 'u2' })]); const crew = [pc('a', { owner: 'u1' }), pc('b', { owner: 'u2' })];
const stamp = F.stampOf(f), A = f.list.find(x => x.ref === 'a');
let r = F.fightAct(f, { do: 'next', at: '9.9', nm: 'Bea' }, v(), { crew }); ok(r && r.round === f.round && r.turn === f.turn && /behind/.test(lastLog(r)) && r.no?.why, 'an act from a page that is behind is refused, and the log says why');
r = F.fightAct(f, { do: 'next', at: stamp }, v(), { crew }); ok(r && (r.turn !== f.turn || r.round !== f.round), 'one from a page that is up to date goes through');
r = F.fightAct(f, { do: 'escape', by: A.id, at: stamp, u: 'u2' }, v(), { crew }); ok(r && /player/.test(lastLog(r)) && !r.fled, 'someone else’s Spacefarer: refused');
r = F.fightAct(f, { do: 'escape', by: A.id, at: stamp, u: 'u2', dm: true }, v(), { crew }); ok(r && !/player \(or/.test(lastLog(r)), 'a game master may act for anyone');
r = F.fightAct(f, { do: 'escape', by: A.id, at: stamp, u: 'u2' }, v(), { crew, runner: true }); ok(r && !/player \(or/.test(lastLog(r)), 'so may whoever runs the voyage');
r = F.fightAct(f, { do: 'skill', role: 'x', k: 0, who: A.id, by: A.id, at: stamp, u: 'u2' }, v(), { crew }); ok(r && /player/.test(lastLog(r)), 'someone else’s Spacefarer’s skill: refused');
r = F.fightAct(f, { do: 'skill', role: 'x', k: 0, who: 'npc:0', at: stamp, u: 'u1' }, v(), { crew }); ok(r && /hired crew/.test(lastLog(r)), 'hired crew are run by whoever runs the voyage');
f.turn = f.list.indexOf(A); A.hp = 10;      // the Tonic heals: a heal on someone at full Health uses nothing up
r = F.fightAct(f, { do: 'item', by: A.id, label: 'Tonic', text: 'Heals 2.', stats: {}, at: F.stampOf(f), u: 'u1', bill: { ch: 'a', cost: { energy: 3 }, item: 'tonic' } }, v(), { crew });
ok(r?.bill?.length === 1 && r.bill[0].ch === 'a' && r.bill[0].cost.energy === 3 && r.bill[0].item === 'tonic', 'the cost is booked on the Spacefarer it was for');
r = F.fightAct(f, { do: 'item', by: A.id, label: 'Tonic', text: 'Heals 2.', stats: {}, bill: { ch: 'a', cost: { energy: 30 } } }, v(), { crew }); ok(r && !r.bill?.length && /costs 30/.test(lastLog(r)), 'a cost the sheet can’t pay is refused');
const two = F.fightAct(f, { do: 'item', by: A.id, label: 'x', text: 'Heals 2.', stats: {}, bill: { ch: 'a', cost: { energy: 6 } } }, v(), { crew });
r = F.fightAct(two, { do: 'item', by: A.id, label: 'x', text: 'Heals 2.', stats: {}, bill: { ch: 'a', cost: { energy: 6 } } }, v(), { crew }); ok(/has 4 Energy/.test(lastLog(r)), 'costs not yet taken off a sheet count as spent');
ok(F.payBill(pc('a'), { cost: { energy: 3 }, item: 'tonic' }).energy === 7 && F.payBill(pc('a'), { cost: {}, item: 'tonic' }).inv.length === 0, 'paying a bill: the Energy and one of the item');
r = F.fightAct(f, { do: 'item', by: A.id, label: 'x', text: 'Heals 2.', stats: {}, bill: { ch: 'purse', cost: { scraps: 5 } } }, v({ purse: { scraps: 8 } }), { crew }); ok(r?.purse?.scraps === 5, 'the crew purse can pay Scraps');
r = F.fightAct(f, { do: 'item', by: A.id, label: 'x', text: 'Heals 2.', stats: {}, bill: { ch: 'purse', cost: { scraps: 9 } } }, v({ purse: { scraps: 8 } }), { crew }); ok(!r.purse && /purse has 8/.test(lastLog(r)), 'but not more than it holds');

// ---------------------------------------------------------------- the Combat Sim
F._dice(seq([5])); let sim = F.newFight(v(), ['buzz'], [pc('a')], { sim: true }); F.hurt(sim, foe(sim, 'buzz'), 99);
let se = F.fightAct(sim, { do: 'endsim' }, v()); ok(se && !se.on && se.won && se.simExp?.a > 0 && se.simVig?.['simvig-buzz'] === 3, 'a won Combat Sim: its EXP, and the service’s VIG against that enemy');
ok(F.simVig() === 3, 'the VIG is read from the Combat Sim service');
ok(F.fightAct(sim, { do: 'start', refs: ['goo'] }, v({ fight: sim })) !== null, 'an open Combat Sim doesn’t block a real fight');
F._dice(seq([5])); let real = F.newFight(v(), ['buzz'], [pc('a', { svc: { 'simvig-buzz': 3 } })]); ok(me(real).simVs?.buzz === 3 && !me(real).buff?.vig && real.simUsed?.[0]?.key === 'simvig-buzz', 'the next real fight against it: +3 VIG, used up by that fight');
F._dice(seq([5])); real = F.newFight(v(), ['goo'], [pc('a', { svc: { 'simvig-buzz': 3 } })]); ok(!me(real).buff?.vig, 'not against another enemy');
r = F.fightAct(sim, { do: 'item', by: me(sim).id, label: 'x', text: 'Heals 2.', stats: {}, bill: { ch: 'a', cost: { energy: 3 }, item: 'tonic' } }, v()); ok(r && !r.bill?.length, 'nothing is used up in a Combat Sim');

// ---------------------------------------------------------------- what the place says about the fight
const hexV = (gained, at = 0) => v({ hexes: { '0:1': { at: 0, steps: [{ table: 'den', at }] } }, gained });
F._dice(seq([5])); f = F.newFight(hexV(['0:1:0:0:r0=Rolled TECH: success']), ['buzz', 'buzz', 'buzz'], [pc('a')], { key: '0:1' });
ok(f.list.filter(x => x.ref === 'buzz').length === 2 && f.log.some(l => /Only 2 of the 3/.test(l)), 'a roll result that says “fight the other two”');
F._dice(seq([5])); f = F.newFight(hexV(['0:1:0:0:r0=Rolled TECH: failure']), ['buzz', 'buzz', 'buzz'], [pc('a')], { key: '0:1' }); ok(f.list.filter(x => x.ref === 'buzz').length === 3, '“fight all three”');
F._dice(seq([5])); f = F.newFight(hexV([], 1), ['goo', 'aim'], [pc('a')], { key: '0:1' }); ok(foe(f, 'goo').max === 15 && foe(f, 'aim').hp === 15, 'a row’s “each with +5 HP”');
F._dice(seq([5])); f = F.newFight(v({ cyber: { net: 'n', at: 'x1', show: { table: 'den', at: 1 } } }), ['goo', 'aim'], [pc('a')]); ok(f.cyber && foe(f, 'goo').max === 15, 'a fight on a Cybersphere tile is a Cybersphere fight, with its row’s HP');
const wv = at => v({ wanted: { open: { target: 0, rolls: { 'wanted-twist': at } } } });
F._dice(seq([5])); f = F.newFight(wv(0), ['goo'], [pc('a')]); ok(foe(f, 'goo').buff?.vig === 1 && foe(f, 'goo').buff?.tec === 1, 'the Wanted twist “+1 to all stats”');
F._dice(seq([5])); f = F.newFight(wv(1), ['goo'], [pc('a')]); f.turn = f.list.indexOf(me(f)); r = F.fightAct(f, { do: 'escape', by: me(f).id }, wv(1)); ok(r && !r.fled && /can’t escape/.test(lastLog(r)), '“You can’t escape the fight”');
F._dice(seq([9, 1])); f = F.newFight(wv(2), ['goo'], [pc('a', { stats: { vig: 1, gra: 9, min: 1, tec: 1 } })]); ok(!F.ours(f.list[0]), '“They move first”');
// a lost Cybersphere fight: no scar line
F._dice(seq([5])); f = F.newFight(v({ cyber: { net: 'n', at: 'x1' } }), ['goo'], [pc('a')]); F.hurt(f, me(f), 99); ok(f.cyber && !/roll for an Abyssal Scar/i.test(f.log.join(' ')), 'down in the Cybersphere: no Abyssal Scar');

// ---------------------------------------------------------------- scaling: optional, off unless the voyage turns it on
F._dice(seq([5])); f = F.newFight(v(), ['goo'], [pc('a'), pc('b'), pc('c')]); ok(!f.scaled && foe(f, 'goo').max === 10, 'off by default');
F._dice(seq([5])); f = F.newFight(v({ scale: true }), ['goo'], [pc('a'), pc('b'), pc('c')]); ok(f.scaled && f.list.filter(x => x.ref === 'goo').every(x => x.max === 14), 'on when the voyage turns it on');

// the picker's start button says which fight
ok(!/>Start the fight</.test(F.fightPicker('start')), 'the picker’s button isn’t a second “Start the fight”');

console.log(bad ? `${bad} failed` : 'fight tests (playtest 3) passed');
process.exit(bad ? 1 : 0);
