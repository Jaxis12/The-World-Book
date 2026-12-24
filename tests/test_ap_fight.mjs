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
ok(en.log.filter(l => /\*\*Tug\*\* rolls/.test(l)).length === 3 && en.pend.length === 3, 'an enemy ship rolls one move per Action');

// the end: Shields back to 0, Hull back on the starship, the encounter marked done after a win
const won = structuredClone(f4); let saved = null;
F._end({ id: 'v1', d: { ...v.d, fight: won, log: [] } }, d => { saved = d; });
ok(saved && saved.fight.on === false && saved.fight.won && saved.fight.done.includes('0:7') && /1 EXP/.test(saved.log[0].text), 'a won fight ends, says its EXP and marks its hex done');
const sw = structuredClone(sp); sw.list.find(x => x.k === 'myship').hp = 11; sw.list.find(x => x.k === 'myship').sh = 3; sw.fled = true; sw.boost = true; saved = null;
F._end({ id: 'v1', d: { ...v.d, fight: sw, log: [] } }, d => { saved = d; });
ok(saved.ship.hull === 11 && saved.ship.shields === 0 && saved.ship.fuel === 15 && !saved.fight.done.includes('0:7'), 'after a space battle: Hull kept, Shields 0, Boost Escape costs 5 Fuel; fleeing doesn’t mark it done');

F._dice(null);
console.log(bad ? `${bad} failed` : 'fight tests passed');
process.exit(bad ? 1 : 0);
