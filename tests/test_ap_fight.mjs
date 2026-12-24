// node tests/test_ap_fight.mjs   Astroprisma fights: turn order, damage with Armor and Shields, enemy moves, crew requests (fightAct),
// EXP only for beaten enemies, loot, modules and Action Dice. Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build } = await import('../docs/worlds/astroprisma/data.js');
const F = await import('../docs/worlds/astroprisma/fight.js');
const seq = a => { let i = 0; return () => a[i++ % a.length]; };

build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' },
  statuses: [{ id: 'stun', name: 'Dazed', text: 'made up' }, { id: 'overheat', name: 'Hot', text: 'made up' }, { id: 'shock', name: 'Zap', text: 'made up' }, { id: 'immunity', name: 'Ward', text: 'made up' }],
  enemies: [
    { id: 'gloop', name: 'Gloop', hp: 10, armor: 1, stats: { vig: 2, gra: 1, min: 0, tec: 0 }, diff: 'easy', moves: [{ roll: '1-10', name: 'Slap', text: 'd4 + VIG damage.' }] },
    { id: 'zorb', name: 'Zorb', hp: 30, armor: 0, stats: { vig: 1, gra: 5, min: 3, tec: 0 }, diff: 'hard', moves: [{ roll: '1-5', name: 'Zing', text: 'X damage (X is the roll).' }, { roll: '6-10', name: 'Fizz', text: 'Puts Dazed on the target: stuns the target for 2 turns.' }] }],
  ships: [{ id: 'tug', name: 'Tug', hull: 12, actions: 3, diff: 'medium', moves: [{ roll: '1-10', name: 'Poke', text: '2 damage.' }], skill: { name: 'Bubble', text: 'Starts every space fight with 1 Shield.' } },
    { id: 'wasp', name: 'Wasp', hull: 8, actions: 1, diff: 'easy', moves: [{ roll: '1-10', name: 'Sting', text: 'X damage to every ship on your side.' }] }],
  gear: [{ id: 'zapper', name: 'Zapper', kind: 'ranged', dmg: 'd6 + GRA', text: 'pew' }, { id: 'vest', name: 'Vest', kind: 'armor', wear: 'armor', text: 'Armor set: +2 Armor.' }, { id: 'coat', name: 'Coat', kind: 'armor', text: 'Armor set: +1 Armor.' },
    { id: 'eng', name: 'Engine', kind: 'module', slot: 'engines', text: '2 Action Dice per turn. +1 Action Dice on your first turn.' },
    { id: 'gun', name: 'Gun', kind: 'module', slot: 'weapons', req: 'Action Die 4-6', dmg: '5', text: 'Spend a die of 4-6: 5 damage.' },
    { id: 'beam', name: 'Beam', kind: 'module', slot: 'weapons', req: 'Action Die X (any)', dmg: 'X', text: 'Spend any die (X): X damage that ignores Shields. Once per turn.' },
    { id: 'wall', name: 'Wall', kind: 'module', slot: 'systems', req: 'Action Die 1-2', text: 'Spend a die of 1-2: gain 2 Shields.' }],
  tables: [{ id: 'loot-rewards', name: 'Spoils', group: 'loot', dice: 'd6 / 2d6 / 3d6', rows: Array.from({ length: 18 }, (_, i) => ({ roll: String(i + 1), name: `Prize ${i + 1}` })) },
    { id: 'abyssal-scars', name: 'Scars', group: 'scars', dice: 'd6', rows: [{ roll: '1-6', text: 'ow' }] }] }]);

// what an encounter row asks for
const row = { text: '**Help the blobs**: fight 2 [[e:zorb]]; a prize. **Help the zorbs**: fight three [[e:gloop]].', fight: ['zorb', 'gloop'] };
const ch = F.fightChoices(row);
ok(ch.length === 2 && ch[0].refs.join() === 'zorb,zorb' && ch[1].refs.join() === 'gloop,gloop,gloop' && ch[0].label === 'Help the blobs', 'a two-option row gives one fight per option, with its counts');
ok(F.fightChoices({ text: 'A den of 3 [[e:gloop]].', fight: ['gloop'] })[0].refs.length === 3, 'a count in the text is honoured');
ok(F.fightChoices({ text: 'Two of them.', fight: ['gloop', 'gloop'] })[0].refs.length === 2, 'an id listed twice means two');

// a fight on foot
const pc = { id: 'p1', name: 'Pip', hp: 18, armor: 0, stats: { vig: 1, gra: 3, min: 2, tec: 0 }, weapons: [{ id: 'zapper', name: 'Zapper', mods: [] }], inv: [{ id: 'vest', n: 1 }, { id: 'coat', n: 1 }], cyber: [], memory: [], status: {} };
ok(F.armorOf(pc) === 2, 'Armor from gear: only the best Armor Set counts');
F._dice(seq([5]));
const v = { id: 'v1', d: { s: 0, at: 7, ship: { name: 'Kettle', hull: 20, modules: ['', 'eng', 'gun', 'beam', 'wall', ''], crew: [] } } };
let f = F.newFight(v, ['gloop', 'gloop'], [pc]);
ok(f.on && !f.space && f.list.length === 3 && f.list.filter(x => x.k === 'foe').map(x => x.name).sort().join() === 'Gloop 1,Gloop 2', 'two enemies, numbered, and the Spacefarer');
ok(f.list[0].k === 'pc' && f.list[0].init === 8, 'turn order: d10 + Grace, highest first');
ok(f.key === '0:7' && f.list.find(x => x.k === 'pc').armor === 2 && f.list.find(x => x.k === 'pc').hp === 18, 'the fight knows its hex, and the Spacefarer’s Health and Armor');
F._dice(seq([3]));
const firstFoot = F.newFight(v, ['gloop'], [pc], { first: true });
ok(firstFoot.list[0].k === 'pc', '“the crew moves first” puts the crew at the top');

// damage
const g1 = f.list.find(x => x.name === 'Gloop 1');
F.hurt(f, g1, 4); ok(g1.hp === 7, 'Armor comes off a hit');
g1.st = { shock: 2 }; F.hurt(f, g1, 2); ok(g1.hp === 5, 'Shocked: no Armor');
g1.st = { immunity: 1 }; F.hurt(f, g1, 9); ok(g1.hp === 5, 'Immune: no direct damage');
g1.st = {};

// a crew member's requests, through fightAct
const me = f.list.find(x => x.k === 'pc');
F._dice(seq([6]));
let f2 = F.fightAct(f, { do: 'attack', by: me.id, tgt: g1.id, dice: 'd6 + GRA', stats: { gra: 3 }, label: 'Zapper' }, v);
ok(f2 && f2.list.find(x => x.id === g1.id).hp === 0 && g1.hp === 5, 'an attack: d6 + Grace, minus Armor; the old fight is left alone');
ok(F.fightAct(f, { do: 'nonsense' }, v) === null && F.fightAct(f, null, v) === null, 'an unknown request is ignored');
ok(F.fightAct(f, { do: 'attack', by: me.id, tgt: g1.id, dice: '99d6', stats: {} }, v) === null, 'silly dice are refused');
ok(F.fightAct(f, { do: 'beaten', id: g1.id }, { d: { mode: 'gm' } }) === null && F.fightAct(f, { do: 'beaten', id: g1.id }, v), 'with a game master, only the GM marks enemies beaten');
const f3 = F.fightAct(f, { do: 'hit', id: me.id, n: 5 }, v);
ok(f3.list.find(x => x.k === 'pc').hp === 15 && f3.list.find(x => x.k === 'pc').hv === 1, 'Hit with a number: one click, Armor off, and the sheet is told');

// beaten vs gone, EXP
let s = F.state(f2); ok(!s.won, 'not won while one is left');
const f4 = F.fightAct(f2, { do: 'gone', id: f2.list.find(x => x.name === 'Gloop 2').id }, v);
s = F.state(f4); ok(s.won && s.exp === 1, '“left the fight” isn’t beaten: only the beaten one gives EXP');
const f5 = F.fightAct(f, { do: 'gone', id: g1.id }, v), f6 = F.fightAct(f5, { do: 'gone', id: f5.list.find(x => x.name === 'Gloop 2').id }, v);
ok(!F.state(f6).won && F.state(f6).exp === 0, 'all gone and none beaten: no win, no EXP');

// loot: the table's dice are "d6 / 2d6 / 3d6", rolled by difficulty
F._dice(seq([4]));
const f7 = F.fightAct(f4, { do: 'loot' }, v);
ok(f7 && f7.loot.length === 1 && f7.loot[0].steps[0].n === 4 && f7.loot[0].steps[0].at === 3, 'loot rolls d6 for an Easy enemy and finds the row');
ok(F.fightAct(f7, { do: 'loot' }, v) === null, 'each enemy’s loot is rolled once');

// enemy moves: damage rolled and waiting to apply, aimed at the next in line
F._dice(seq([2]));
const z = F.newFight(v, ['zorb'], [pc]); const zr = z.list.find(x => x.k === 'foe');
const fz = structuredClone(z); fz.turn = fz.list.indexOf(fz.list.find(x => x.k === 'foe')); fz.pend = [];
F._dice(seq([4])); F.enemyMove(fz, fz.list[fz.turn], 0, 4);
ok(fz.pend.length === 1 && fz.pend[0].n === 4 && fz.pend[0].to[0] === fz.list.find(x => x.k === 'pc').id, '“X damage” uses the d10 it rolled, aimed at the Spacefarer');
F.enemyMove(fz, fz.list[fz.turn], 0, 7);
ok(fz.pend.some(p => p.kind === 'st' && p.s === 'stun' && p.n === 2), 'a move that stuns waits to be applied, with its turns');
const fa = F.fightAct(fz, { do: 'applyall' }, v), pa = fa.list.find(x => x.k === 'pc');
ok(pa.hp === 16 && pa.st.stun === 2 && !fa.pend.length, 'Apply all: 4 damage − 2 Armor, and the Stun');
ok(zr && F.effect('d4 + VIG damage.', 0, { vig: 2 }).dmg.t >= 3, 'damage dice and a stat read from a move');

// conditions tick at the start of their own turn; a Stun on a 1 skips it
const ft = structuredClone(fa); ft.turn = ft.list.findIndex(x => x.k === 'pc') - 1; if (ft.turn < 0) ft.turn = ft.list.length - 1;
F._dice(seq([1])); const fn = F.fightAct(ft, { do: 'next' }, v), pn = fn.list.find(x => x.k === 'pc');
ok(fn.list[fn.turn] === pn && pn.st.stun === 1 && fn.log.some(l => /skipped/.test(l)), 'Stun: rolled 1, turn skipped, one turn less');

// reinforcements join next round
const fr = F.fightAct(f, { do: 'add', refs: ['zorb', 'zorb'] }, v);
ok(fr.list.filter(x => x.ref === 'zorb').length === 2 && fr.list.filter(x => x.ref === 'zorb').every(x => x.join === 2), 'Add an enemy works, with a count, joining next round');

// space: turn order by the pilot's Grace against the toughest ship's Actions, Shields, one move per Action
F._dice(seq([9, 2]));
const sp = F.newFight(v, ['wasp', 'tug'], [pc]);
const my = sp.list.find(x => x.k === 'myship'), tug = sp.list.find(x => x.ref === 'tug');
ok(sp.space && sp.list[0] === my && sp.list.indexOf(tug) < sp.list.indexOf(sp.list.find(x => x.ref === 'wasp')), 'space: 9 + Grace 3 beats 2 + 3 Actions, so you go first; enemy ships by difficulty');
ok(tug.sh === 1, 'a ship whose skill gives a Shield at the start has it');
ok(my.dice.length === 3 && my.turns === 1, 'your ship rolls its Engines’ dice, +1 on the first turn (from the module’s words)');
F._dice(seq([4]));
const sd = structuredClone(sp); sd.list.find(x => x.k === 'myship').dice = [{ v: 5, used: false }, { v: 1, used: false }, { v: 3, used: false }];
let s2 = F.fightAct(sd, { do: 'mod', mod: 'gun', i: 0, tgt: tug.id }, v);
ok(s2.list.find(x => x.ref === 'tug').hp === 12 && s2.list.find(x => x.ref === 'tug').sh === 0, 'a Shield stops a whole hit');
s2 = F.fightAct(s2, { do: 'mod', mod: 'beam', i: 2, tgt: tug.id }, v);
ok(s2.list.find(x => x.ref === 'tug').hp === 9, 'X damage = the die spent, ignoring Shields');
ok(F.fightAct(s2, { do: 'mod', mod: 'gun', i: 1, tgt: tug.id }, v).list.find(x => x.k === 'myship').dice[1].used === false, 'a die that doesn’t fit isn’t spent');
s2 = F.fightAct(s2, { do: 'mod', mod: 'wall', i: 1 }, v);
ok(s2.list.find(x => x.k === 'myship').sh === 2, 'a Systems module gives Shields');
ok(F.dieFits({ req: 'Action Die 3-5' }, 4) && !F.dieFits({ req: 'Action Die 3-5' }, 6) && F.dieFits({ req: 'Action Die X (any)' }, 1), 'which die fits which module');
const st2 = structuredClone(sp); st2.turn = st2.list.indexOf(st2.list.find(x => x.ref === 'tug')) - 1;
F._dice(seq([3])); const en = F.fightAct(st2, { do: 'next' }, v);
ok(en.log.filter(l => /\*\*Tug\*\* rolls/.test(l)).length === 1 && en.pend.length === 1, 'an enemy ship rolls its first Action, and waits for it to be applied');
let en2 = F.fightAct(en, { do: 'apply', p: en.pend[0].id }, v); en2 = F.fightAct(en2, { do: 'drop', p: en2.pend[0].id }, v);
ok(en2.log.filter(l => /\*\*Tug\*\* rolls/.test(l)).length === 3 && en2.pend.length === 1, 'then one move per Action, each after the last one is applied or skipped');

// the end: Shields back to 0, Hull back on the starship, the encounter marked done after a win
const won = structuredClone(f4); let saved = null;
F._end({ id: 'v1', d: { ...v.d, fight: won, log: [] } }, d => { saved = d; });
ok(saved && saved.fight.on === false && saved.fight.won && saved.fight.done.includes('0:7') && /1 EXP/.test(saved.log[0].text), 'a won fight ends, says its EXP and marks its hex done');
const sw = structuredClone(sp); sw.list.find(x => x.k === 'myship').hp = 11; sw.list.find(x => x.k === 'myship').sh = 3; sw.fled = true; sw.boost = true; saved = null;
F._end({ id: 'v1', d: { ...v.d, fight: sw, log: [] } }, d => { saved = d; });
ok(saved.ship.hull === 11 && saved.ship.shields === 0 && saved.ship.fuel === 15 && !saved.fight.done.includes('0:7'), 'after a space battle: Hull kept, Shields 0, Boost Escape costs 5 Fuel; fleeing doesn’t mark it done');

// ------------------------------------------------------------------ the rules read from the pack's words (a second made-up pack)
const { AP } = await import('../docs/worlds/astroprisma/data.js');
build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' },
  statuses: [{ id: 'stun', name: 'Dazed', text: 'made up' }, { id: 'immunity', name: 'Ward', text: 'made up' }],
  rules: [{ id: 'multiplayer-combat', name: 'More players', text: '| Players | Health | Extra | Boss |\n|---|---|---|---|\n| 2 | +4 | 1 | +1 |' },
    { id: 'ship-repair', text: 'Spend 7 Scraps and one die.' }, { id: 'space-escape', text: 'Or pay **4 Fuel** to flee.' },
    { id: 'big-ships', text: 'Your ship takes its turn first. Once any compartment gets wrecked, the whole flagship flees. You can only leave by Boost Escape.' }],
  roles: [{ id: 'ace', name: 'Pilot', passive: 'Gets a second reroll on any failed escaping try.', stats: { gra: 2 }, skills: [{ name: 'Loop', text: 'Kick the thrusters (2 Fuel): +2 Action Dice this turn.', cost: { fuel: 2 } }, { name: 'Swerve', text: 'Swerve hard: dodge a ship attack aimed at you.', cost: { fuel: 1 } }] },
    { id: 'shooter', name: 'Gunner', passive: 'Weapons modules in the crew’s hands get +1 damage.', stats: {}, skills: [] }],
  services: [{ id: 'drill', name: 'Test Flight: Drill', text: 'Pass the GRA roll. Success: +1 Action Dice for the next 2 space battles.' }, { id: 'race', name: 'Test Flight: Race', text: 'Pass the GRA roll. Success: your ship goes first in one space battle.' }],
  enemies: [
    { id: 'aimer', name: 'Aimer', hp: 10, armor: 0, stats: { vig: 1, gra: 1, min: 0, tec: 0 }, diff: 'easy', moves: [{ roll: '1-5', name: 'Aim', text: 'Takes aim: the next attack it makes deals double damage.' }, { roll: '6-10', name: 'Hit', text: '3 damage.' }] },
    { id: 'shover', name: 'Shover', hp: 10, armor: 0, stats: { vig: 2, gra: 0, min: 0, tec: 0 }, diff: 'easy', moves: [{ roll: '1-10', name: 'Shove', text: 'Shoves: it rolls VIG against one target, on a success 5 damage.' }] },
    { id: 'blob', name: 'Blob', hp: 10, armor: 0, stats: { vig: 0, gra: 0, min: 1, tec: 0 }, diff: 'easy', moves: [{ roll: '1-10', name: 'Ooze', text: '1 damage.' }] },
    { id: 'bossy', name: 'Bossy', hp: 20, armor: 0, stats: { vig: 0, gra: 0, min: 0, tec: 0 }, diff: 'boss', moves: [{ roll: '1-10', name: 'Stomp', text: '2 damage.' }] }],
  ships: [{ id: 'clog', name: 'Clog', hull: 10, actions: 1, diff: 'easy', moves: [{ roll: '1-10', name: 'Clog', text: 'Gums up the works: 1 Action Die less next turn for the target.' }] },
    { id: 'mother', name: 'Mother', parts: ['m1', 'm2'], diff: 'boss', skill: { name: 'Core', text: 'Each fight begins with every active compartment getting 3 Hull back.' } },
    { id: 'm1', name: 'Bow', hull: 10, actions: 1, diff: 'hard', part_of: 'mother', moves: [{ roll: '1-10', name: 'Pew', text: '1 damage.' }] },
    { id: 'm2', name: 'Stern', hull: 10, actions: 1, diff: 'hard', part_of: 'mother', moves: [{ roll: '1-10', name: 'Pew', text: '1 damage.' }] }],
  gear: [{ id: 'zapper', name: 'Zapper', kind: 'ranged', dmg: 'd6 + GRA', text: 'pew' },
    { id: 'hov', name: 'Hover', kind: 'module', slot: 'engines', text: 'Engines: 2 Action Dice per turn; you may reroll one Action Die per turn for free.' },
    { id: 'gun', name: 'Gun', kind: 'module', slot: 'weapons', req: 'Action Die 4-6', dmg: '5', text: 'Spend a die of 4-6: 5 damage.' },
    { id: 'ray', name: 'Ray', kind: 'module', slot: 'weapons', req: 'Action Die 1-3', dmg: '2 +1 per earlier use', text: 'Spend a die of 1-3: 2 damage, more each use. Once per turn.' },
    { id: 'bomb', name: 'Bomb', kind: 'item', text: 'Side Action: VIG Challenge Roll against the target: 6 damage.' },
    { id: 'veil', name: 'Veil', kind: 'hack', req: '2 Energy', text: 'Fade from sight; you become Immune until you deal direct damage again.' },
    { id: 'crate', name: 'Crate', kind: 'item', text: 'Illegal cargo: sells well.' },
    { id: 'bot', name: 'Bot', kind: 'drone', text: 'Drone. Zap (2 Energy): 3 damage to one enemy.' }],
  tables: [{ id: 'enemy-difficulty', name: 'Difficulty', rows: [{ name: 'Easy', gain: { exp: 2 }, text: 'roll d6 for loot' }, { name: 'Hard', gain: { exp: 7 }, text: 'roll 3d6 for loot' }] },
    { id: 'loot-rewards', name: 'Spoils', group: 'loot', dice: 'd6 / 2d6 / 3d6', rows: Array.from({ length: 18 }, (_, i) => ({ roll: String(i + 1), name: `Prize ${i + 1}`, gain: { scraps: 5 } })) }] }]);
const hero = (id, more = {}) => ({ id, name: id, hp: 12, armor: 0, stats: { vig: 1, gra: 3, min: 2, tec: 1 }, weapons: [{ id: 'zapper', name: 'Zapper', mods: [] }], inv: [], cyber: [], memory: [], status: {}, ...more });
const sv = { id: 'v2', d: { s: 0, at: 4, ship: { name: 'Kettle', hull: 20, fuel: 20, modules: ['hov', '', 'gun', 'ray', '', ''], cargo: [{ id: 'crate', name: 'Crate', n: 1 }], crew: [] } } };
const foe = (fx, ref) => fx.list.find(x => x.ref === ref), pcOf = fx => fx.list.find(x => x.k === 'pc'), shipOf = fx => fx.list.find(x => x.k === 'myship');

// Lock on: the next attack this turn is doubled
F._dice(seq([5])); let q = F.newFight(sv, ['aimer'], [hero('a1')]); q.pend = [];
F.enemyMove(q, foe(q, 'aimer'), 0, 2); F.enemyMove(q, foe(q, 'aimer'), 1, 8);
ok(q.pend.length === 1 && q.pend[0].n === 6, 'Lock on: the next attack deals double damage');
// a roll against the target: resisted, or it works
F._dice(seq([9, 1])); q = F.newFight(sv, ['shover'], [hero('a1')]); q.pend = []; q.turn = q.list.indexOf(pcOf(q));   // the Spacefarer's own turn (they act on their turn)
F._dice(seq([9, 1])); F.enemyMove(q, foe(q, 'shover'), 0, 3); ok(!q.pend.length && /resisted/.test(q.log.at(-1)), 'an enemy’s VIGOR roll the target wins does nothing');
F._dice(seq([1, 9])); F.enemyMove(q, foe(q, 'shover'), 0, 3); ok(q.pend.length === 1 && q.pend[0].n === 5, 'an enemy’s VIGOR roll that works brings its damage');
// a grenade must make its Challenge Roll
F._dice(seq([1, 9])); let q2 = F.fightAct(q, { do: 'item', by: pcOf(q).id, label: 'Bomb', text: 'Side Action: VIG Challenge Roll against the target: 6 damage.', stats: { vig: 1 } }, sv);
ok(q2 && foe(q2, 'shover').hp === 10 && /misses/.test(q2.log.join(' ')), 'a grenade that loses its Challenge Roll does no damage');
F._dice(seq([9, 1])); q2 = F.fightAct(q, { do: 'item', by: pcOf(q).id, label: 'Bomb', text: 'Side Action: VIG Challenge Roll against the target: 6 damage.', stats: { vig: 1 } }, sv);
ok(foe(q2, 'shover').hp === 4, 'a grenade that wins it hits');
// own side, Stun, Hyperdrive
ok(F.fightAct(q, { do: 'attack', by: pcOf(q).id, tgt: pcOf(q).id, dice: 'd6', stats: {} }, sv) === null, 'an attack can’t target your own side');
const qs = structuredClone(q); qs.turn = qs.list.indexOf(pcOf(qs)); pcOf(qs).skip = true;
{ const st = F.fightAct(qs, { do: 'attack', by: pcOf(qs).id, tgt: foe(qs, 'shover').id, dice: 'd6', stats: {} }, sv); ok(st && foe(st, 'shover').hp === foe(qs, 'shover').hp && /Stunned/.test(st.log.at(-1)), 'Stunned on its turn: no attack, and the log says why'); }
F._dice(seq([1])); q2 = F.fightAct(q, { do: 'attack', by: pcOf(q).id, tgt: foe(q, 'shover').id, dice: 'd6 + GRA', stats: { gra: 3 }, max: true }, sv);
ok(foe(q2, 'shover').hp === 1, 'Hyperdrive: the attack deals its highest damage');
// Skip, and Next turn with effects still waiting
const qp = structuredClone(q); qp.pend = [{ id: 'pp', kind: 'dmg', from: foe(qp, 'shover').id, to: [pcOf(qp).id], n: 3, hits: 1, r: 1 }];
ok(F.fightAct(qp, { do: 'drop', p: 'pp' }, { d: { mode: 'gm' } }) === null, 'a crewmate can’t skip with a game master');
q2 = F.fightAct(qp, { do: 'drop', p: 'pp' }, { d: { mode: 'gm' } }, { runner: true });
ok(q2 && !q2.pend.length && /skipped, not applied/.test(q2.log.at(-1)) && pcOf(q2).hp === 12, 'Skip under “To apply” works for the game master, and the log says it wasn’t applied');
q2 = F.fightAct(qp, { do: 'next', then: 'keep' }, sv); ok(q2.pend.some(p => p.id === 'pp') && q2.log.some(l => /still waiting/.test(l)), 'Next turn keeps what wasn’t applied, and says so');
q2 = F.fightAct(qp, { do: 'next', then: 'apply' }, sv); ok(!q2.pend.some(p => p.id === 'pp') && pcOf(q2).hp === 9, 'Next turn can apply them first');
// Shadow: Immune until it deals direct damage
F._dice(seq([9, 1])); q2 = F.fightAct(q, { do: 'hack', by: pcOf(q).id, tgt: foe(q, 'shover').id, label: 'Veil', text: 'Fade from sight; you become Immune until you deal direct damage again.', stats: { min: 2 } }, sv);
ok(pcOf(q2).st.immunity > 0 && pcOf(q2).immHit, 'a hack can make you Immune until you deal direct damage');
F.hurt(q2, pcOf(q2), 5); ok(pcOf(q2).hp === 12, 'Immune: no damage');
pcOf(q2).eco = null; F._dice(seq([3])); q2 = F.fightAct(q2, { do: 'attack', by: pcOf(q2).id, tgt: foe(q2, 'shover').id, dice: 'd6', stats: {} }, sv);
ok(!pcOf(q2).st.immunity, 'dealing direct damage ends that Immunity');
// scars: a symbiote can't escape, a lingering wound hurts on a lost roll
F._dice(seq([5])); q2 = F.newFight(sv, ['blob'], [hero('s1', { scarList: [{ name: 'Symbiote' }] })]);
q2 = F.fightAct(q2, { do: 'escape', by: pcOf(q2).id }, sv); ok(q2 && !q2.fled && /never escape/.test(q2.log.at(-1)), 'a symbiote scar: no escape');
F._dice(seq([5])); q2 = F.newFight(sv, ['blob'], [hero('w1', { scarList: [{ name: 'Lingering wound' }] })]);
F._dice(seq([1, 9])); q2 = F.fightAct(q2, { do: 'escape', by: pcOf(q2).id }, sv); ok(pcOf(q2).hp === 11, 'a lingering wound: 1 damage on a lost Challenge Roll');
// made-up enemies: EXP and stats by their difficulty; loot only after a win
F._dice(seq([5])); q2 = F.newFight(sv, [{ name: 'Brute', hp: 5, diff: 'hard', vig: 3, dmg: 'd4' }], [hero('a1')]);
const br = q2.list.find(x => x.k === 'foe'); ok(br.stats.vig === 3 && br.own.diff === 'hard', 'a made-up enemy keeps its stats and difficulty');
ok(/after a win/.test(F.fightAct(q2, { do: 'tookloot', k: '0-0', to: 'cargo', who: 'a1' }, sv)?.no?.why || ''), 'no loot before a win (and it says why)');
F.hurt(q2, br, 9); ok(F.state(q2).won && F.state(q2).exp === 7, 'a made-up Hard enemy gives the difficulty table’s EXP');
F._dice(seq([2])); q2 = F.fightAct(q2, { do: 'loot' }, sv); ok(q2.loot[0].steps[0].dice === '3d6' || /3d6/.test(q2.loot[0].steps[0].dice), 'its loot dice come from the difficulty table');
q2 = F.fightAct(q2, { do: 'tookloot', k: '0-0', to: 'cargo', who: 'a1' }, sv); ok(q2?.taken?.['0-0'] && /already taken/.test(F.fightAct(q2, { do: 'tookloot', k: '0-0', to: 'cargo', who: 'a1' }, sv)?.no?.why || ''), 'each part of the loot is taken once, after the win');
// a Combat Sim: its EXP (the book's Combat Sim service), but no loot
F._dice(seq([5])); q2 = F.newFight(sv, ['blob'], [hero('a1')], { sim: true }); F.hurt(q2, q2.list.find(x => x.k === 'foe'), 20);
ok(q2.sim && F.state(q2).won && F.state(q2).exp > 0 && F.fightAct(q2, { do: 'loot' }, sv) === null, 'a Combat Sim win gives EXP but no loot');
// the player-count guide: off by default, on and off again
F._dice(seq([5])); q2 = F.newFight(sv, ['blob', 'bossy'], [hero('a1'), hero('a2')]);
ok(foe(q2, 'blob').hp === 10 && !q2.scaled, 'no scaling unless it’s ticked');
const sc = F.fightAct(q2, { do: 'scale', on: true }, sv);
ok(foe(sc, 'blob').hp === 14 && sc.list.filter(x => x.ref === 'bossy').length === 2 && foe(sc, 'bossy').acts === 2, 'scaled for 2 players: +Health, one more enemy, bosses one more move');
const un = F.fightAct(sc, { do: 'scale', on: false }, sv); ok(foe(un, 'blob').hp === 10 && un.list.filter(x => x.ref === 'bossy').length === 1, 'and back to the book’s numbers');
ok(F.scaling(2)?.hp === 4 && F.scaling(5) === null, 'scaling() reads the guide’s table');
// dead or retired sheets leave the fight
F._dice(seq([5])); q2 = F.newFight(sv, ['blob'], [hero('a1'), hero('d1', { state: 'dead' })]);
ok(q2.list.filter(x => x.k === 'pc').length === 1, 'a dead Spacefarer doesn’t join a fight');
ok(F.pruneCrew(q2, () => ({ state: 'retired' })) && pcOf(q2).gone, 'a sheet retired during the fight leaves it');
ok(F.dropContraband({ inv: [{ id: 'crate', n: 1 }, { id: 'bomb', n: 1 }] }).lost.join() === 'Crate', 'contraband is found by its text');

// space: the Pilot by role, Test Flight training, the Gunner, Hover rerolls, growing damage, repair, Jam, escape
const pilotA = hero('pa', { role: 'shooter', stats: { vig: 1, gra: 5, min: 0, tec: 2 } }), pilotB = hero('pb', { role: 'ace', stats: { vig: 0, gra: 1, min: 0, tec: 0 }, svc: { 'won-drill': 3, 'won-race': 3 } });
F._dice(seq([4])); let sq = F.newFight(sv, ['clog'], [pilotA, pilotB]);
ok(sq.pilot === 'pb' && shipOf(sq).gra === 1, 'the Pilot box starts on the crew member with the Pilot role');
ok(sq.list[0].k === 'myship' && shipOf(sq).fx.dice === 1 && shipOf(sq).dice.length === 3 && sq.svcUsed.length === 2, 'Test Flight training: the ship goes first and rolls one more die');
ok(F.flightLeft(pilotB, AP.services.find(x => x.id === 'drill')) === 2 && F.flightLeft({ svc: { 'won-drill': 3, 'seen-drill': 3, 'left-drill': 0 } }, AP.services.find(x => x.id === 'drill')) === 0, 'training lasts the battles its text says');
shipOf(sq).dice = [{ v: 5, used: false }, { v: 2, used: false }, { v: 2, used: false }];
let s3 = F.fightAct(sq, { do: 'mod', mod: 'gun', i: 0, tgt: foe(sq, 'clog').id }, sv); ok(foe(s3, 'clog').hp === 4, 'the hired Gunner’s +1 on a ship weapon');
s3 = F.fightAct(s3, { do: 'mod', mod: 'ray', i: 1, tgt: foe(s3, 'clog').id }, sv); ok(foe(s3, 'clog').hp === 1, 'a growing weapon: its first use');
const ray2 = structuredClone(s3); shipOf(ray2).once = {}; const r2 = F.fightAct(ray2, { do: 'mod', mod: 'ray', i: 2, tgt: foe(ray2, 'clog').id }, sv);
ok(r2 && /\+1 for earlier uses/.test(r2.log.join(' ')), 'a growing weapon: +1 for each earlier use');
const tw = F.fightAct(s3, { do: 'mod', mod: 'ray', i: 2, tgt: foe(s3, 'clog').id }, sv); ok(tw && /once a turn/.test(tw.log.at(-1)) && !shipOf(tw).dice[2].used, 'a module that says “once per turn” fires once a turn');
F._dice(seq([6])); let rr = F.fightAct(sq, { do: 'reroll', i: 1, src: 'free' }, sv); ok(rr && shipOf(rr).dice[1].v === 6, 'Hover: one free reroll');
ok(F.fightAct(rr, { do: 'reroll', i: 2, src: 'free' }, sv) === null, '…only once a turn');
ok(F.fightAct(rr, { do: 'reroll', i: 2, src: 'hyper' }, sv) === null && F.fightAct(rr, { do: 'reroll', i: 2, src: 'hyper', paid: 'pb' }, sv), 'a Hyperdrive reroll needs it paid');
const rp = structuredClone(sq); shipOf(rp).hp = 10; F._dice(seq([4])); const rp2 = F.fightAct(rp, { do: 'repair', i: 1 }, sv);
ok(shipOf(rp2).hp === 16 && shipOf(rp2).dice[1].used && /7 Scraps/.test(rp2.log.join(' ')) && F.fightAct(rp2, { do: 'repair', i: 2 }, sv) === null, 'Repair: the die picked, d6 + Tech, the rule’s Scraps, once a turn');
const sk = F.fightAct(sq, { do: 'skill', role: 'ace', k: 0, who: 'pb', name: 'pb' }, sv);
ok(sk && shipOf(sk).dice.length === 5 && sk.fuel === 2 && F.fightAct(sk, { do: 'skill', role: 'ace', k: 0, who: 'pb' }, sv) === null, 'a Pilot skill from its text: +2 Action Dice, its Fuel, once');
const jm = structuredClone(sq); jm.pend = []; F.enemyMove(jm, foe(jm, 'clog'), 0, 3); const jm2 = F.fightAct(jm, { do: 'applyall' }, sv);
ok(jm.pend[0]?.kind === 'jam' && shipOf(jm2).adj === -1 && F.diceCount(shipOf(jm2)).n === 2, 'Jam: one Action Die less next turn');
const dg = structuredClone(sq); dg.pend = [{ id: 'hit1', kind: 'dmg', from: foe(dg, 'clog').id, to: [shipOf(dg).id], n: 4, hits: 1, r: 1 }];
const dg2 = F.fightAct(dg, { do: 'skill', role: 'ace', k: 1, who: 'pb', p: 'hit1' }, sv); ok(dg2 && !dg2.pend.length && shipOf(dg2).hp === 20, 'a dodge skill takes an attack off “To apply”');
F._dice(seq([1, 9, 9, 1])); const es = F.fightAct(sq, { do: 'sescape' }, sv); ok(es.fled && /Pilot’s reroll/.test(es.log.at(-1)) && shipOf(es).sh === 0, 'the Pilot rerolls a failed escape once; Shields go to 0');
const bo = F.fightAct(sq, { do: 'boost' }, sv); let sav = null; F._end({ id: 'v2', d: { ...sv.d, fight: bo, log: [] } }, d => { sav = d; });
ok(sav.ship.fuel === 16 && sav.fight.unexplored === '0:4' && !sav.fight.done.includes('0:4'), 'Boost Escape costs the rule’s Fuel and leaves the hex unexplored');
const ls = structuredClone(sq); shipOf(ls).hp = 0; sav = null; F._end({ id: 'v2', d: { ...sv.d, fight: ls, log: [] } }, d => { sav = d; });
ok(sav.ship.cargo.length === 0 && sav.fight.lostCargo && /Contraband lost/.test(sav.log[0].text), 'a lost space battle loses the contraband in the Cargo Hold');

// a flagship (fan rules): the player first, a destroyed compartment makes it flee and pays out, only a Boost Escape, Hull back next fight
F._dice(seq([5])); let fq = F.newFight(sv, ['mother'], [hero('a1')]);
ok(fq.flag && fq.list[0].k === 'myship' && !fq.log.some(l => /Turn order/.test(l)), 'a flagship fight: the player goes first');
shipOf(fq).dice = [{ v: 1, used: false }, { v: 2, used: false }];
ok(F.fightAct(fq, { do: 'sescape' }, sv) === null, 'only a Boost Escape gets out of a flagship fight');
F.hurt(fq, foe(fq, 'm1'), 20); ok(foe(fq, 'm2').gone && F.state(fq).won && F.state(fq).exp === 7, 'a compartment destroyed: the flagship flees, that compartment pays out');
sav = null; F._end({ id: 'v2', d: { ...sv.d, fight: fq, log: [] } }, d => { sav = d; });
F._dice(seq([5])); const fq2 = F.newFight({ id: 'v2', d: { ...sv.d, fight: sav.fight } }, ['mother'], [hero('a1')]);
ok(foe(fq2, 'm1').wreck && foe(fq2, 'm2').hp === 10 && F.units(fq2).length === 1, 'next time: the wrecked compartment stays wrecked and pays nothing again');

// faction battles: the side you fight is the one that loses Favor
const fb = F.fightChoices({ text: 'ALPHA [[s:clog]] and [[s:clog]] hit a BETA [[s:m1]]. **Join ALPHA**: +1 ALPHA, -1 BETA. **Join BETA**: +1 BETA, -1 ALPHA.', fight: ['clog', 'm1'] });
ok(fb.length === 2 && fb[0].refs.join() === 'm1' && fb[1].refs.join() === 'clog,clog', 'a faction battle lets the crew pick a side');
F._dice(null); F._dice(null); const real = F.newFight(sv, ['blob'], [hero('a1')]); ok(real.list.every(x => Number.isFinite(x.init)), 'dice through dice.js work without fixed dice');

F._dice(null);
console.log(bad ? `${bad} failed` : 'fight tests passed');
process.exit(bad ? 1 : 0);
