// node tests/test_ap_wire.mjs   Astroprisma, where the pieces meet (playtest 3): a crewmate's expansion act folded into what the runner
// collects (gifts and quests merge), docking only when someone aboard may go in, alerted flagships on the star map, the scar picker beside
// its own button, Malware after a failed HACK (and the firewall that stops it), a story fight's key from a crewmate's page, gifts that use
// items up, Renown and Combat Sim bonuses on the sheet, and a new captain's voyage for everything that reads a voyage id.
// Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
const store = {}; globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build } = await import('../docs/worlds/astroprisma/data.js');
build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' },
  factions: [{ id: 'medusa', name: 'Jelly Folk' }, { id: 'federation', name: 'Star League' }, { id: 'warg', name: 'Wolf Pack' }, { id: 'corsair', name: 'Sky Thieves' }, { id: 'synth', name: 'Gear Minds' }],
  rules: [{ id: 'malware', name: 'Bad code', text: 'A failed trick rolls on [[t:malware]]. A [[g:glass-chip]] stops it when your Mind is higher.' }],
  gear: [{ id: 'medkit', name: 'Medkit', kind: 'item', text: 'heals' }, { id: 'zap', name: 'Zap', kind: 'hack', text: 'zz' }, { id: 'pop', name: 'Pop', kind: 'hack', text: 'pp' },
    { id: 'glass-chip', name: 'Glass Chip', kind: 'cyber', text: 'shiny' }],
  enemies: [{ id: 'grunt', name: 'Grunt', hp: 9, armor: 3, stats: { vig: 1, gra: 1, min: 0, tec: 0 }, diff: 'easy', moves: [{ roll: '1-10', name: 'Poke', text: '1 damage.' }] }],
  tables: [{ id: 'malware', name: 'Bad Code', group: 'combat', dice: 'd4', rows: [
      { roll: '1', name: 'Drain', text: 'Lose 2 Energy.', costs: { energy: 2 } }, { roll: '2', name: 'Sparks', text: 'Take 3 damage.' },
      { roll: '3', name: 'Frozen', text: 'You are Stunned for 1 turn.' }, { roll: '4', name: 'Insight', text: 'You pick up a trick.', then: ['tricks'] }] },
    { id: 'tricks', name: 'Tricks', group: 'gear', dice: 'd1', rows: [{ roll: '1', name: 'Pop', text: 'A trick.', gear: ['pop'] }] }] }]);
const { book } = await import('../docs/js/shared/saved.js');
const VY = await import('../docs/worlds/astroprisma/voyage.js');
const F = await import('../docs/worlds/astroprisma/fight.js');
const CR = await import('../docs/worlds/astroprisma/crew.js');
const M = await import('../docs/worlds/astroprisma/map.js');
const seq = a => { let i = 0; return () => a[i++ % a.length]; };

// ---- a crewmate's expansion act: its gifts join this pass's gifts, quests stay in fields, the purse carries on
const acc = { exPatch: {}, ship: { hull: 20 }, gifts: [{ id: 'gl1', to: 'pc1' }], more: {}, lines: [], purse: null, owed: null };
const vOld = { id: 'vw', d: { gifts: [{ id: 'g0', to: 'pc1' }], quests: [] } };
VY.foldAct({ fields: { gifts: [{ id: 'g0' }, { id: 'gx', to: 'pc2' }], quests: [{ id: 'q1', text: 'Find the bell' }], purse: { serum: 5 }, log: [{ text: 'nope' }], fight: { on: true } }, gifts: [{ id: 'gx', to: 'pc2' }], ship: { hull: 15 }, text: 'Ann: logged in.' }, acc, vOld);
ok(acc.gifts.map(g => g.id).join() === 'gl1,gx', 'its new gifts join the ones collected this pass (none lost, none twice)');
ok(!('gifts' in acc.exPatch) && acc.exPatch.quests?.[0]?.text === 'Find the bell' && !acc.exPatch.log && !acc.exPatch.fight, 'quests stay in its fields; an act never sets the log or a fight');
ok(acc.purse?.serum === 5 && acc.purse.scraps === 0 && acc.ship.hull === 15 && acc.lines[0] === 'Ann: logged in.', 'the purse, the ship and its line carry on');
const acc2 = { exPatch: {}, ship: {}, gifts: [], more: {}, lines: [], purse: null, owed: null };
VY.foldAct({ fields: { gifts: [{ id: 'g0' }, { id: 'gy' }] } }, acc2, vOld); ok(acc2.gifts.map(g => g.id).join() === 'gy', 'without a separate list: only the gifts the voyage didn’t have');

// ---- docking: a Settlement turns the ship away only when nobody aboard may go in
const vd = { id: 'vdock', owner: 1, kind: 'a', see: [0], d: { g: 'astroprisma', t: 'voyage', s: 0, at: 4, hexes: { '0:4': { name: 'Cog Town', kind: 'settlement', faction: 'synth' } } }, changed: 1 };
book.map.set('vdock', vd);
const sheetIn = (id, favor) => book.map.set(`apc${id}`, { id: `apc${id}`, owner: 1, kind: 'a', see: [0], d: { g: 'astroprisma', t: 'pc', v: 'vdock', owner: 1, ch: { id, name: id, state: 'alive', favor } } });
sheetIn('ann', { synth: -1 }); sheetIn('bo', { synth: -2 });
ok(/negative Favor/.test(VY.dockWhy(book.get('vdock'), 0, 4)), 'everyone barred: the ship can’t dock, and it says why');
sheetIn('bo', { synth: 0 }); ok(VY.dockWhy(book.get('vdock'), 0, 4) === '', 'one Spacefarer may go in: the ship docks (the other stays aboard)');
ok(VY.dockWhy(book.get('vdock'), 0, 5) === '', 'not a Settlement: nothing to refuse');

// ---- alerted flagships on the star map
const svg = M.mapSvg({ seen: { 3: { name: 'Rock', kind: 'planet' } }, flags: { 3: 'synth' } });
ok(/class="flag f-synth"/.test(svg) && /Gear Minds flagship, alerted/.test(svg), 'a flag on its hex, and the screen reader says whose');
ok(!/class="flag/.test(M.mapSvg({ seen: {} })), 'no flagship, no flag');

// ---- the scar picker beside the pressed button, not the first on the page
const sel = v => ({ value: v }), box = (s, parent) => ({ querySelector: q => (q === '[data-scarwho]' ? s : null), parentElement: parent });
const root = box(sel('first')), panelA = box(sel('ann'), root), btnA = { parentElement: panelA }, loose = { parentElement: box(null, root) };
ok(VY.whoNear(root, btnA, 'scarwho') === 'ann', 'the picker in the button’s own box');
ok(VY.whoNear(root, loose, 'scarwho') === 'first', 'none in its box: the page’s');

// ---- Malware after a failed HACK
const pcs = (o = {}) => ({ id: 'ann', name: 'Ann', hp: 20, armor: 0, energy: 10, exp: 0, hyper: 0, stats: { vig: 1, gra: 1, min: 2, tec: 1 }, weapons: [], inv: [], cyber: [], memory: ['zap'], svc: {}, state: 'alive', ...o });
const vf = { id: 'vfight', d: { s: 0, at: 1, ship: { hull: 20, crew: [] } } };
const hackFail = (sheet, dice = [1, 9]) => { F._dice(seq([5])); const f0 = F.newFight(vf, ['grunt'], [sheet], { first: true }), me = f0.list.find(x => x.k === 'pc'), foe = f0.list.find(x => x.ref === 'grunt');
  F._dice(seq(dice)); return { f: F.fightAct(f0, { do: 'hack', by: me.id, tgt: foe.id, label: 'Zap', text: '2 damage.', stats: sheet.stats }, vf, { runner: true, crew: [sheet] }), me }; };
let { f, me } = hackFail(pcs());
ok(f.mal?.length === 1 && f.mal[0].by === me.id && !f.mal[0].done, 'a failed HACK: a Malware roll waits for its button');
const roll = (f1, n) => { F._dice(seq([n, 1])); return F.fightAct(f1, { do: 'malware', p: f1.mal[0].id, by: f1.mal[0].by }, vf, { runner: true, crew: [pcs()] }); };
let f2 = roll(f, 1); ok(f2.mal[0].done && f2.bill?.some(b => b.ch === 'ann' && b.cost.energy === 2), 'Energy lost: booked on the sheet like a cost');
ok(roll(f2, 1) === null, 'rolled once only');
f2 = roll(f, 2); const meHp = f2.list.find(x => x.id === me.id).hp; ok(meHp === 17, 'damage on the one who failed');
f2 = roll(f, 3); ok(f2.list.find(x => x.id === me.id).st?.stun === 1, 'a condition for the turns it says');
f2 = roll(f, 4); const gb = f2.bill?.find(b => b.gain?.includes('pop')); ok(gb, 'a trick learnt: it goes on the sheet');
ok(F.payBill(pcs(), gb).memory.join() === 'zap,pop', 'into a free memory slot');
({ f } = hackFail(pcs({ cyber: ['glass-chip'], stats: { vig: 1, gra: 1, min: 5, tec: 1 } }), [1, 9]));
ok(!f.mal?.length && f.log.some(l => /Glass Chip: Mind 5 beats 0, so no Malware/.test(l)), 'the firewall the rule names: no Malware when your Mind is higher');

// ---- a story fight started from a crewmate's page keeps its key
const fs = F.fightAct(null, { do: 'start', refs: ['grunt'], key: 'tale:boss<x>' }, vf, { crew: [pcs()] });
ok(fs?.key === 'tale:bossx', 'the fight’s key comes with it (cleaned), so its reward waits for that win');
ok(F.fightAct(null, { do: 'start', refs: ['grunt'] }, vf, { crew: [] })?.key === '0:1', 'no key: the hex');

// ---- gifts that use items up; Renown and the Combat Sim's bonus on the sheet
const c0 = CR.fresh({ id: 'pcwww', name: 'Wes', inv: [{ id: 'medkit', name: 'Medkit', n: 2 }], memory: ['zap'] });
const tg = CR.takeGifts(c0, [{ id: 'gt1', to: 'pcwww', take: [{ id: 'medkit', n: 1 }, { id: 'zap', n: 1 }] }]);
ok(tg.c.inv.find(x => x.id === 'medkit')?.n === 1 && !tg.c.memory.includes('zap') && /used up/.test(tg.text), 'take: used up on another page, gone here too');
ok(CR.renownOf({ d: { renown: 3 } }) === 3 && CR.renownOf({ d: {} }) === null, 'Renown: the voyage’s, or none');
const sv = CR.simVigs({ svc: { 'simvig-grunt': 3, 'seen-x': 1 } }); ok(sv.length === 1 && sv[0].n === 3 && sv[0].name === 'Grunt', 'a Combat Sim bonus waiting for the next real fight, by enemy name');

// ---- a new captain: the sheet's voyage is the one that counts now
const T = await import('../docs/worlds/astroprisma/table.js');
book.map.set('voyold', { id: 'voyold', owner: 1, kind: 'a', see: [0], d: { g: 'astroprisma', t: 'voyage' }, changed: 1 });
book.map.set('voynew', { id: 'voynew', owner: 2, kind: 'a', see: [0], d: { g: 'astroprisma', t: 'voyage', from: 'voyold', past: ['voyold'], took: { at: 5 } }, changed: 2 });
ok(T.latest('voyold') === 'voynew', 'an old voyage id leads to the new captain’s copy');
book.map.set('apcpcold', { id: 'apcpcold', owner: 3, kind: 'a', see: [0], d: { g: 'astroprisma', t: 'pc', v: 'voyold', owner: 3, ch: { id: 'pcold', name: 'Old Timer', state: 'alive' } } });
const K = await import('../docs/worlds/astroprisma/exkit.js');
ok(K.crewCopies(book.get('voynew')).some(c => c.id === 'pcold') && VY.crewOf(book.get('voynew')).some(c => c.id === 'pcold'), 'a crewmate whose sheet still names the old id is aboard the new captain’s voyage');

F._dice(null);
console.log(bad ? `${bad} failed` : 'all ok'); process.exit(bad ? 1 : 0);
