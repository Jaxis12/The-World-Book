// node tests/test_ap_fight4.mjs   Astroprisma fights after playtest 4: the fight record is written before every save (a save that runs the
// fight's sync again, two fights at once: every bill paid once), the action economy on your own turn (and the runner's logged override),
// Hit and Heal only on your own card, ship skills only in space, the numbers the voyage strip and banner read, weapon mods, a stat-swapping
// form, a move's stacking bonus that survives a save, items that give Energy back or pass a roll, loot to a sheet or the Cargo Hold,
// and a won Combat Sim that a real fight replaces. Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/', hostname: 'x' };
globalThis.fetch = () => Promise.reject(new Error('offline in tests'));
const store = {}, KEY = 'worldbook.online.v1';
let onSave = null;
globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); if (k === KEY && onSave) onSave(); }, removeItem: k => { delete store[k]; } };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const ME = 7;
const pc = (id, o = {}) => ({ id, name: id, hp: 20, armor: 0, energy: 10, scraps: 30, hyper: 2, exp: 0, stats: { vig: 2, gra: 3, min: 2, tec: 1 }, weapons: [{ id: 'blaster', name: 'Blaster', mods: [] }], inv: [], cyber: [], memory: [], status: {}, svc: {}, role: 'flyer', ...o });
const item = (c, owner = ME) => ({ owner, rev: 1, data: { game: 'astroprisma', character: c } });
store[KEY] = JSON.stringify({ code: 'x', me: { id: ME, role: 'player', name: 'Ann' }, players: [], mates: [], items: { c1: item(pc('c1', { voyage: 'va' })), c2: item(pc('c2', { voyage: 'vb' })), c3: item(pc('c3'), 9) } });

const { build } = await import('../docs/worlds/astroprisma/data.js');
build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' },
  statuses: [{ id: 'stun', name: 'Dazed', text: 'x' }, { id: 'overheat', name: 'Hot', text: 'x' }, { id: 'immunity', name: 'Ward', text: 'x' }],
  roles: [{ id: 'flyer', name: 'Flyer', skills: [{ name: 'Loop', cost: { fuel: 2 }, text: 'Spend 2 Fuel: the ship’s next gun shot hits harder.' }, { name: 'Brace', text: 'Gain 1 Armor this turn.' }] }],
  enemies: [
    { id: 'dummy', name: 'Dummy', hp: 30, armor: 0, stats: { vig: 1, gra: 1, min: 0, tec: 0 }, diff: 'easy', moves: [{ roll: '1-10', name: 'Wobble', text: '1 damage.' }] },
    { id: 'quick', name: 'Quick One', hp: 30, armor: 0, stats: { vig: 1, gra: 6, min: 0, tec: 0 }, diff: 'easy', moves: [{ roll: '1-10', name: 'Wobble', text: '1 damage.' }] },
    { id: 'shell', name: 'Shell', hp: 30, armor: 4, stats: { vig: 1, gra: 1, min: 0, tec: 0 }, diff: 'easy', moves: [{ roll: '1-10', name: 'Wobble', text: '1 damage.' }] },
    { id: 'morph', name: 'Morph', hp: 30, armor: 0, stats: { vig: 1, gra: 1, min: 5, tec: 4 }, diff: 'boss', moves: [{ roll: '1-10', name: 'Shift', text: 'It ripples. For 2 turns, its MIN and TEC swap with its VIG and GRA. It is Immune; on each of its turns it sprays d4 + VIG at all enemies instead of rolling a move.' }] },
    { id: 'pest', name: 'Pest', hp: 3, armor: 0, stats: { vig: 0, gra: 0, min: 0, tec: 0 }, diff: 'easy', moves: [{ roll: '1-10', name: 'Nip', text: '1 damage.' }] }],
  ships: [{ id: 'skiff', name: 'Skiff', hull: 10, actions: 1, diff: 'easy', moves: [{ roll: '1-10', name: 'Big Gun', text: 'Pew: 2 damage, +1 more each time this move is used again.' }] }],
  gear: [{ id: 'blaster', name: 'Blaster', kind: 'ranged', dmg: 'd6 + GRA', text: 'pew' },
    { id: 'sight', name: 'Peep Sight', kind: 'mod', text: 'Ranged mod. +2 damage per attack while your GRA is higher than the target’s.' },
    { id: 'pierce', name: 'Pin Tip', kind: 'mod', text: 'Ranged mod. This weapon ignores the target\'s Armor.' },
    { id: 'chill', name: 'Hot Coil', kind: 'mod', text: 'Ranged mod. If the base damage die shows 1 or 2, the target is Overheated for 2 turns.' },
    { id: 'twin', name: 'Twin Lens', kind: 'mod', text: 'Ranged mod. Roll the base damage twice and keep the higher result.' },
    { id: 'kick', name: 'Kick Spring', kind: 'mod', text: 'Ranged mod. You get back 1 Energy every time you attack with this weapon.' },
    { id: 'hush', name: 'Hush Cap', kind: 'mod', text: 'Ranged mod. Pay 4 Energy: this attack dazes the target.' },
    { id: 'cell', name: 'Power Puck', kind: 'item', text: 'Side Action. Restores d6 + TEC Energy.' },
    { id: 'fizz', name: 'Fizz Pop', kind: 'item', text: 'Side Action. Pass one VIG or GRA Challenge Roll.' },
    { id: 'booze', name: 'Moon Juice', kind: 'narco', text: 'You get an extra Side Action next turn.' },
    { id: 'kit', name: 'Patch Kit', kind: 'item', text: 'Heals 2.' },
    ...Array.from({ length: 8 }, (_, i) => ({ id: `junk${i}`, name: `Junk ${i}`, kind: 'item', text: 'Rattles.' }))],
  tables: [{ id: 'loot-rewards', name: 'Spoils', group: 'loot', dice: 'd6 / 2d6 / 3d6', rows: Array.from({ length: 18 }, (_, i) => ({ roll: String(i + 1), name: `Box ${i + 1}`, gear: ['kit'] })) }] }]);
const { book } = await import('../docs/js/shared/saved.js');
const F = await import('../docs/worlds/astroprisma/fight.js');
const CR = await import('../docs/worlds/astroprisma/crew.js');
const seq = a => { let i = 0; return () => a[i++ % a.length]; };
const me = f => f.list.find(x => x.k === 'pc'), foe = (f, ref) => f.list.find(x => x.ref === ref);
const sheet = id => JSON.parse(store[KEY]).items[id].data.character;
const sv = { id: 'vt', owner: book.me(), d: { s: 0, at: 4, ship: { name: 'Kettle', hull: 20, fuel: 10, modules: [], cargo: [{ id: 'junk0', name: 'Junk 0', n: 1 }], crew: [] } } };
/** A fresh fight on foot with the Spacefarer to act. */
const start = (refs, c = pc('c1')) => { F._dice(seq([5])); const f = F.newFight(sv, refs, [c]); f.pend = []; f.turn = f.list.indexOf(me(f)); return f; };
const atk = (f, o = {}) => F.fightAct(f, { do: 'attack', by: me(f).id, tgt: o.tgt || f.list.find(x => x.k === 'foe').id, dice: 'd6 + GRA', stats: { gra: 3 }, label: 'Blaster', mods: o.mods || [], u: ME, ...o.op }, sv, { crew: [pc('c1')], ...o.ctx });

// ---------------------------------------------------------------- fightSync: the record is written before every save
{ const fa = { id: 'fa', on: true, round: 1, turn: 0, list: [], log: [], pend: [], bill: [{ id: 'b1', ch: 'c1', cost: { energy: 3 }, pay: 'r' }] };
  const fb = { id: 'fb', on: true, round: 1, turn: 0, list: [], log: [], pend: [], bill: [{ id: 'b1', ch: 'c2', cost: { energy: 4 }, pay: 'r' }] };
  const va = { id: 'va', owner: book.me(), kind: 'a', d: { g: 'astroprisma', t: 'voyage', fight: fa } }, vb = { id: 'vb', owner: book.me(), kind: 'a', d: { g: 'astroprisma', t: 'voyage', fight: fb } };
  book.map.set('va', va); book.map.set('vb', vb);
  let calls = 0; onSave = () => { calls++; if (calls < 20) { F.fightSync(va); F.fightSync(vb); } };      // a save that runs the sync again (as a page's refresh does)
  F.fightSync(va); F.fightSync(vb); F.fightSync(va); F.fightSync(vb); onSave = null;
  ok(sheet('c1').energy === 7 && sheet('c2').energy === 6, 'each fight’s bill is paid exactly once, even when a save runs the sync again');
  const seen = JSON.parse(store['ap.fightsync'] || '{}'); ok(seen['fa.bill.b1'] && seen['fb.bill.b1'], 'both fights’ records are kept');
  F.fightSync(va); F.fightSync(vb); ok(sheet('c1').energy === 7 && sheet('c2').energy === 6, 'and later syncs pay nothing again');
  book.map.delete('va'); book.map.delete('vb'); }

// ---------------------------------------------------------------- the action economy on your own turn
{ let f = start(['dummy']);
  F._dice(seq([3])); f = atk(f); ok(foe(f, 'dummy').hp === 24, 'an attack on your own turn');
  F._dice(seq([3])); const twice = atk(f); ok(foe(twice, 'dummy').hp === 24 && /Main Action/.test(twice.no?.why || ''), 'a second Main Action in one turn is refused, and says why');
  ok(/1 Side Action/.test(F.actionsLeft(f, me(f))), 'after the Main Action one Side Action is left');
  const it = F.fightAct(f, { do: 'item', by: me(f).id, label: 'Patch Kit', text: 'Heals 2.', u: ME }, sv, { crew: [pc('c1')] }); ok(it && !it.no, 'a Side Action after the Main Action');
  const it2 = F.fightAct(it, { do: 'item', by: me(it).id, label: 'Patch Kit', text: 'Heals 2.', u: ME }, sv, { crew: [pc('c1')] }); ok(/both actions|Side Action/.test(it2.no?.why || ''), 'no third action');
  F._dice(seq([3])); const forced = atk(it, { ctx: { runner: true }, op: { force: true } }); ok(foe(forced, 'dummy').hp === 18 && /allowed it/.test(forced.log.join(' ')), 'whoever runs the voyage may allow one more, and the log says so');
  let g = start(['dummy']); for (let i = 0; i < 2; i++) g = F.fightAct(g, { do: 'item', by: me(g).id, label: 'Patch Kit', text: 'Heals 2.', u: ME }, sv, { crew: [pc('c1')] });
  F._dice(seq([3])); ok(/both actions/.test(atk(g).no?.why || ''), 'two Side Actions use up the turn (the Main swapped for a Side)');
  const off = start(['dummy']); off.turn = off.list.indexOf(foe(off, 'dummy'));
  F._dice(seq([3])); const o1 = atk(off); ok(foe(o1, 'dummy').hp === 30 && /turn/.test(o1.no?.why || ''), 'out of turn: refused');
  F._dice(seq([3])); const o2 = atk(off, { ctx: { runner: true }, op: { force: true } }); ok(foe(o2, 'dummy').hp === 24 && /out of turn/.test(o2.log.join(' ')), 'out of turn, allowed by the runner: done and logged');
  let z = start(['dummy']); z = F.fightAct(z, { do: 'item', by: me(z).id, label: 'Moon Juice', text: 'You get an extra Side Action next turn.', u: ME }, sv, { crew: [pc('c1')] });
  ok(me(z).sideNext === 1, 'an item can give an extra Side Action next turn'); }

// ---------------------------------------------------------------- Hit and Heal: your own card, or whoever runs the voyage
{ const f = start(['dummy']), crew = [{ ...pc('c1'), owner: ME }];
  ok(/player/.test(F.fightAct(f, { do: 'hit', id: me(f).id, n: 3, u: 9 }, sv, { crew })?.no?.why || ''), 'another player can’t press Hit on your card');
  ok(F.fightAct(f, { do: 'hit', id: me(f).id, n: 3, u: ME }, sv, { crew }) && me(F.fightAct(f, { do: 'hit', id: me(f).id, n: 3, u: ME }, sv, { crew })).hp === 17, 'its own player can');
  { const hurtF = F.fightAct(f, { do: 'hit', id: me(f).id, n: 3, u: ME }, sv, { crew }); ok(/player/.test(F.fightAct(hurtF, { do: 'heal', id: me(f).id, n: 2, u: 9 }, sv, { crew })?.no?.why || '') && me(F.fightAct(hurtF, { do: 'heal', id: me(f).id, n: 2, u: 9 }, sv, { crew, runner: true })).hp === 19, 'Heal: not another player, but the runner can'); }
  ok(me(F.fightAct(f, { do: 'hit', id: me(f).id, n: 2, u: 9 }, sv, { crew, runner: true })).hp === 18, 'the runner can (Hit)'); }

// ---------------------------------------------------------------- ship skills only in space
{ const f = start(['dummy']);
  ok(F.spaceOnly({ cost: { fuel: 2 }, text: 'x' }) && F.spaceOnly({ text: 'Reroll your Action Dice.' }) && !F.spaceOnly({ text: 'Gain 1 Armor this turn.' }) && !F.spaceOnly({ text: 'Gain 5 Scraps for each ship beaten this cycle.' }), 'which skills are for space battles');
  const r = F.fightAct(f, { do: 'skill', role: 'flyer', k: 0, by: me(f).id, u: ME, bill: { ch: 'c1', cost: { energy: 0, scraps: 5 } } }, sv, { crew: [pc('c1')] });
  ok(/space battle/.test(r?.no?.why || '') && !(r.bill || []).length, 'a ship skill on foot is refused before anything is paid'); }

{ const v0 = { ...sv, d: { ...sv.d, ship: { ...sv.d.ship, fuel: 0 } } }; F._dice(seq([5])); const s = F.newFight(v0, ['skiff'], [pc('c1')]);
  ok(s.space && /needs \d+ Fuel/.test(F.fightAct(s, { do: 'boost' }, v0, { runner: true })?.no?.why || ''), 'Boost Escape without the Fuel for it: refused, and says why'); }

// ---------------------------------------------------------------- what the voyage strip and the banner read
{ const f = start(['dummy']); f.fuel = 3; const vv = { ...sv, d: { ...sv.d, fight: f } };
  const lv = F.liveNumbers(vv); ok(lv && lv.fuelDue === 3 && lv.fuel === 7 && lv.hp('c1') === 20, 'liveNumbers: Fuel still to come off, and Health from the fight');
  ok(F.liveNumbers({ d: { fight: { ...f, sim: true } } }) === null, 'nothing from a Combat Sim');
  store[KEY] = JSON.stringify({ ...JSON.parse(store[KEY]), items: { ...JSON.parse(store[KEY]).items, c1: item(pc('c1')) } });
  const t = F.turnOf(vv); ok(t?.mine && t.who === 'c1' && t.key === `1.${f.turn}`, 'turnOf: it’s your turn (your Spacefarer acts), with a key per turn');
  f.turn = f.list.indexOf(foe(f, 'dummy')); ok(F.turnOf(vv)?.mine === false, 'and not on an enemy’s turn'); }

// ---------------------------------------------------------------- weapon mods
{ let f = start(['dummy']); F._dice(seq([4])); f = atk(f, { mods: ['sight'] }); ok(foe(f, 'dummy').hp === 21, 'a stat-higher mod: +2 when your GRA is higher (4 + 3 + 2)');
  f = start(['quick']); F._dice(seq([4])); f = atk(f, { mods: ['sight'] }); ok(foe(f, 'quick').hp === 23 && /isn’t higher/.test(f.log.join(' ')), 'and nothing when the target’s is higher');
  f = start(['shell']); F._dice(seq([4])); f = atk(f, { mods: ['pierce'] }); ok(foe(f, 'shell').hp === 23, 'a mod that ignores Armor');
  f = start(['dummy']); F._dice(seq([2])); f = atk(f, { mods: ['chill'] }); ok(foe(f, 'dummy').st?.overheat === 2, 'a mod that gives a condition on a low base die');
  f = start(['dummy']); F._dice(seq([5])); f = atk(f, { mods: ['chill'] }); ok(!(foe(f, 'dummy').st?.overheat > 0), 'but not on a high one');
  f = start(['dummy']); F._dice(seq([2, 6])); f = atk(f, { mods: ['twin'] }); ok(foe(f, 'dummy').hp === 21, 'roll twice, keep the higher');
  f = start(['dummy']); F._dice(seq([1])); f = atk(f, { mods: ['kick'] }); ok((f.bill || []).some(b => b.ch === 'c1' && b.back?.energy === 1), 'a mod that gives Energy back books it on the sheet');
  f = start(['dummy']); F._dice(seq([1])); f = atk(f, { mods: ['hush'] }); ok(foe(f, 'dummy').hp === 26 && !(foe(f, 'dummy').st?.stun > 0), 'a mod you pay for is left to the player');
  ok(F.payBill({ ...pc('c1'), energy: 19 }, { back: { energy: 5 } }).energy === 20, 'Energy given back stops at the track'); }

// ---------------------------------------------------------------- a form that swaps stats, and stacking that survives a save
{ let f = start(['morph']); const m = foe(f, 'morph'); F.enemyMove(f, m, 0, 5);
  ok(m.form?.t === 2 && m.st?.immunity === 2, 'the form: two turns, and Immune');
  f.turn = f.list.indexOf(me(f)); F._dice(seq([4])); const a = atk(f, { mods: ['sight'] }); ok(/isn’t higher than 4/.test(a.log.join(' ')), 'while it lasts its GRA is its old TEC');
  const keys = o => (Array.isArray(o) ? o.map(keys) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => /^[A-Za-z0-9_:-]{1,40}$/.test(k)).map(([k, v]) => [k, keys(v)])) : o);
  F._dice(seq([5])); let s = F.newFight(sv, ['skiff'], [pc('c1')], { first: true }); s.pend = []; const sk = foe(s, 'skiff');
  F.enemyMove(s, sk, 0, 5); s = keys(JSON.parse(JSON.stringify(s))); s.pend = []; F.enemyMove(s, foe(s, 'skiff'), 0, 5);
  ok(s.pend[0]?.n === 3, 'a move that grows each use still grows after the fight is saved (its count survives the save’s key rules)'); }

// ---------------------------------------------------------------- items: Energy back, a roll that passes
{ let f = start(['dummy']); F._dice(seq([3])); f = F.fightAct(f, { do: 'item', by: me(f).id, label: 'Power Puck', text: 'Side Action. Restores d6 + TEC Energy.', stats: { tec: 1 }, u: ME }, sv, { crew: [pc('c1')] });
  ok((f.bill || []).some(b => b.ch === 'c1' && b.back?.energy === 4), 'an item that restores Energy books it on the sheet (d6 + TEC)');
  let g = start(['dummy']); g = F.fightAct(g, { do: 'item', by: me(g).id, label: 'Fizz Pop', text: 'Side Action. Pass one VIG or GRA Challenge Roll.', u: ME }, sv, { crew: [pc('c1')] });
  ok(me(g).pass?.includes('gra'), 'an item that passes a roll is kept for the next one');
  F._dice(seq([1, 10])); g = F.fightAct(g, { do: 'escape', by: me(g).id, u: ME }, sv, { crew: [pc('c1')] }); ok(g.fled && !me(g).pass, 'the escape passes without rolling, once'); }

// ---------------------------------------------------------------- loot: to a sheet, a full sheet, the Cargo Hold
{ const c1 = { ...pc('c1'), owner: ME }, full = { ...pc('cf'), owner: ME, scraps: 0, inv: Array.from({ length: 8 }, (_, i) => ({ id: `junk${i}`, name: `Junk ${i}`, n: 1 })) };
  let f = start(['pest']); F.hurt(f, foe(f, 'pest'), 9); F._dice(seq([2])); f = F.fightAct(f, { do: 'loot' }, sv);
  ok(f.loot?.length === 1, 'loot is rolled after the win');
  const toFull = F.fightAct(f, { do: 'tookloot', k: '0-0', to: 'cf' }, sv, { crew: [c1, full] }); ok(/no room/.test(toFull?.no?.why || ''), 'a full sheet: refused, with the Cargo Hold or a swap offered');
  const sw = F.fightAct(f, { do: 'tookloot', k: '0-0', to: 'cf', swap: 'junk3' }, sv, { crew: [c1, full] });
  const sb = (sw?.bill || []).find(b => b.ch === 'cf'); ok(sb?.drop === 'junk3' && sw.cargoIn?.some(x => x.id === 'junk3'), 'a swap: the sheet’s item goes into the Cargo Hold to make room');
  const paid = F.payBillAll(full, sb); ok(!paid.missed.length && paid.c.inv.some(y => y.id === 'kit') && !paid.c.inv.some(y => y.id === 'junk3'), 'and the loot lands on the sheet');
  const give = F.fightAct(f, { do: 'tookloot', k: '0-0', to: 'c1' }, sv, { crew: [c1, full] }); ok(give?.taken?.['0-0'] && (give.bill || []).some(b => b.ch === 'c1' && b.loot), 'given to a Spacefarer: booked on their sheet');
  const hold = F.fightAct(f, { do: 'tookloot', k: '0-0', to: 'cargo' }, sv, { crew: [c1] }); ok(hold?.cargoIn?.some(x => x.id === 'kit'), 'or into the Cargo Hold');
  let put = null; F._end({ ...sv, d: { ...sv.d, fight: hold } }, p => { put = p; }); ok(put?.ship?.cargo?.some(x => x.id === 'kit') && put.ship.cargo.length === 2, 'which gets it when the fight ends'); }

// ---------------------------------------------------------------- a won Combat Sim that a real fight replaces still pays out
{ F._dice(seq([5])); const sim = F.newFight(sv, ['pest'], [pc('c1')], { sim: true }); F.hurt(sim, foe(sim, 'pest'), 9);
  F._dice(seq([5])); const real = F.newFight({ ...sv, d: { ...sv.d, fight: sim } }, ['dummy'], [pc('c1')]);
  ok(real.simPay?.id === sim.id && real.simPay.simExp?.c1 > 0 && /still go on the sheets/.test(real.log.join(' ')), 'its EXP is kept for the sheets, and the log says so');
  F._dice(seq([5])); const lost = F.newFight(sv, ['pest'], [pc('c1')], { sim: true }); F._dice(seq([5])); const r2 = F.newFight({ ...sv, d: { ...sv.d, fight: lost } }, ['dummy'], [pc('c1')]);
  ok(!r2.simPay && /nothing from it counts/.test(r2.log.join(' ')), 'an unfinished one counts for nothing'); }

// ---------------------------------------------------------------- initiative: the higher GRA goes first
{ F._dice(seq([5])); const f = F.newFight(sv, ['pest'], [pc('c1', { stats: { vig: 1, gra: 6, min: 1, tec: 1 } })]);
  ok(f.list[0].k === 'pc', 'a Spacefarer with the higher GRA acts before a slower enemy');
  ok(/extra move/.test(F.fightAct(f, { do: 'move', id: foe(f, 'pest').id }, sv)?.no?.why || ''), 'only whoever runs the voyage rolls an extra move'); }

console.log(bad ? `${bad} failed` : 'fight tests (playtest 4) passed');
process.exit(bad ? 1 : 0);
