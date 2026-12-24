// node tests/test_ap_fight5.mjs   Astroprisma fights after playtest round B2: one opponent at a time (prizes, a rest between), no weapons and
// no escape when the encounter says so, Action Dice rolled once a turn (a double Jam leaves none), an enemy captain boarding a ship in critical
// condition, Health items that refuse a full target and heal the ally picked, an attack at a beaten target, Dodges that hold a hit back,
// a Malware roll that blocks Next turn, a turn ended for an away player, going back a turn, EXP split with the odd point, the Sixth Banner's
// turn order and alien-damage benefits, and a win that counts at once. Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/', hostname: 'x' };
globalThis.fetch = () => Promise.reject(new Error('offline in tests'));
const store = {}, KEY = 'worldbook.online.v1';
globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const ME = 7;
const pc = (id, o = {}) => ({ id, name: id, hp: 20, armor: 0, energy: 10, scraps: 30, hyper: 2, exp: 0, stats: { vig: 2, gra: 3, min: 2, tec: 1 }, weapons: [{ id: 'zapper', name: 'Zapper', mods: [] }], inv: [], cyber: [], memory: [], status: {}, svc: {}, role: 'hopper', ...o });
const item = (c, owner = ME) => ({ owner, rev: 1, data: { game: 'astroprisma', character: c } });
store[KEY] = JSON.stringify({ code: 'x', me: { id: ME, role: 'player', name: 'Ann' }, players: [], mates: [], items: { c1: item(pc('c1')), c2: item(pc('c2'), 9) } });

const { build } = await import('../docs/worlds/astroprisma/data.js');
const move = (name, text) => ({ roll: '1-10', name, text });
build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' },
  statuses: [{ id: 'stun', name: 'Dazed', text: 'x' }],
  roles: [{ id: 'hopper', name: 'Hopper', skills: [{ name: 'Swerve', text: 'Dodge an incoming enemy ship attack.' }, { name: 'Mend', text: 'Heal 3 Health.' }] }],
  enemies: [
    { id: 'gnat', name: 'Gnat', hp: 3, armor: 0, stats: { vig: 0, gra: 0, min: 0, tec: 0 }, diff: 'easy', moves: [move('Nip', '1 damage.')] },
    { id: 'lump', name: 'Lump', hp: 4, armor: 0, stats: { vig: 0, gra: 0, min: 0, tec: 0 }, diff: 'easy', moves: [move('Nip', '1 damage.')] },
    { id: 'blob', name: 'Blob', hp: 30, armor: 0, stats: { vig: 1, gra: 1, min: 0, tec: 0 }, diff: 'easy', tags: ['alien'], moves: [move('Nip', '1 damage.')] }],
  ships: [{ id: 'tub', name: 'Tub', hull: 30, actions: 1, diff: 'easy', crew: '[[e:gnat]]', moves: [move('Hook On', 'If the target ship is in critical condition, this ship\'s Captain boards it.')] }],
  gear: [{ id: 'zapper', name: 'Zapper', kind: 'ranged', dmg: 'd6 + GRA', text: 'zap' }, { id: 'goo', name: 'Goo Pack', kind: 'item', text: 'Heals 5 Health.' }],
  tables: [{ id: 'spots', name: 'Spots', group: 'hex', dice: 'd6', rows: [
    { roll: '1', name: 'Ring', fight: ['gnat', 'lump'], text: 'Fight in order, with Health and Energy fully restored after each win: [[e:gnat]] (40 Serum), then [[e:lump]] (60 Serum).' },
    { roll: '2', name: 'Bare hands', fight: ['blob'], text: 'Lose and you fight the [[e:blob]] without weapons.' },
    { roll: '3', name: 'Doom', fight: ['blob'], text: 'The [[e:blob]] wakes; escaping is hopeless.' }] },
    { id: 'band', name: 'Band', group: 'banner', rows: [{ roll: '1', name: 'Turncoats', text: 'x', hook: { when: 'turn-order', plus: 1 } }, { roll: '2', name: 'Bug hunt', text: 'x', hook: { when: 'fight', damage: 1, vs: 'alien' } }] }] }]);
const { book } = await import('../docs/js/shared/saved.js');
const F = await import('../docs/worlds/astroprisma/fight.js');
const seq = a => { let i = 0; return () => a[i++ % a.length]; };
const pcOf = (f, ref = 'c1') => f.list.find(x => x.k === 'pc' && x.ref === ref), foe = (f, ref) => f.list.find(x => x.ref === ref && x.k === 'foe');
const voy = (d = {}) => ({ id: 'v5', owner: book.me(), d: { s: 0, at: 4, ship: { name: 'Kettle', hull: 20, fuel: 10, modules: [], cargo: [], crew: [] }, ...d } });
const onHex = row => voy({ hexes: { '0:4': { steps: [{ table: 'spots', at: row }] } } });
const begin = (v, refs, crew = [pc('c1')]) => { F._dice(seq([5])); const f = F.newFight(v, refs, crew); f.pend = []; f.turn = f.list.indexOf(pcOf(f)); return f; };
const hit = (f, v, tgt, o = {}) => F.fightAct(f, { do: 'attack', by: pcOf(f).id, tgt, dice: 'd6 + GRA', stats: { gra: 3 }, label: 'Zapper', mods: [], ...o }, v, { crew: [pc('c1')], runner: true, force: true });
const logs = f => f.log.join('\n');

// ---------------------------------------------------------------- one at a time, with a prize and a rest between
{ const v = onHex(0); let f = begin(v, ['gnat', 'lump']);
  ok(foe(f, 'gnat') && !foe(f, 'lump') && f.queue?.length === 1, 'fight in order: only the first opponent is in the ring');
  pcOf(f).hp = 9; F._dice(seq([6])); f = hit(f, v, foe(f, 'gnat').id, { force: true });
  ok((f.bill || []).some(b => b.ch === 'c1' && b.back?.serum === 40), 'the first prize goes on the sheet of who fought');
  ok(foe(f, 'lump') && pcOf(f).hp === 20 && (f.bill || []).some(b => b.back?.energy), 'the next steps in, with Health and Energy restored');
  ok(!f.result && F.state(f).won === false, 'not won while one is still waiting');
  f.turn = f.list.indexOf(pcOf(f)); F._dice(seq([6])); f = hit(f, v, foe(f, 'lump').id, { force: true });
  ok(f.result?.won && f.done.includes(f.key) && (f.bill || []).some(b => b.back?.serum === 60), 'the last one beaten: its prize, and the fight is won'); }

// ---------------------------------------------------------------- no weapons, no escape
{ const v = onHex(1); let f = begin(v, ['blob']); ok(f.noWeap, 'without weapons: read from the encounter');
  const r = hit(f, v, foe(f, 'blob').id); ok(foe(r, 'blob').hp === 30 && /No weapons/.test(logs(r)), 'a weapon attack is refused');
  const c = hit(f, v, foe(f, 'blob').id, { cyber: true }); ok(foe(c, 'blob').hp < 30, 'cybertech still works');
  const g = onHex(2); let h = begin(g, ['blob']); ok(h.noEsc && /hopeless/.test(h.noEscWhy), 'escaping is hopeless: read from the encounter');
  F._dice(seq([10])); const e = F.fightAct(h, { do: 'escape', by: pcOf(h).id }, g, { crew: [pc('c1')], runner: true }); ok(!e.fled && /hopeless/.test(logs(e)), 'and Escape is refused'); }

// ---------------------------------------------------------------- an attack at a target that went down goes at the next enemy
{ const v = voy(); let f = begin(v, ['gnat', 'lump']); foe(f, 'gnat').hp = 0; F._dice(seq([1]));
  f = hit(f, v, foe(f, 'gnat').id); ok(foe(f, 'lump').hp < 4 && /goes at Lump/.test(logs(f)), 'a beaten target: the attack goes at the next one standing, and says so'); }

// ---------------------------------------------------------------- Health items: not on a full target; the ally picked gets it
{ const v = voy(); const goo = [{ id: 'goo', name: 'Goo Pack', n: 2 }], crew = [pc('c1', { inv: goo }), pc('c2')]; let f = begin(v, ['blob'], crew);
  const full = F.fightAct(f, { do: 'item', by: pcOf(f).id, label: 'Goo Pack', text: 'Heals 5 Health.', stats: {}, bill: { ch: 'c1', cost: {}, item: 'goo' } }, v, { crew });
  ok(full && !full.no && !(full.bill || []).length && /already at full Health/.test(logs(full)), 'a heal on someone at full Health: refused, the item kept');
  pcOf(f, 'c2').hp = 10;
  const al = F.fightAct(f, { do: 'item', by: pcOf(f).id, tgt: foe(f, 'blob').id, ally: pcOf(f, 'c2').id, label: 'Goo Pack', text: 'Heals 5 Health.', stats: {}, bill: { ch: 'c1', cost: {}, item: 'goo' } }, v, { crew });
  ok(pcOf(al, 'c2').hp === 15 && foe(al, 'blob').hp === 30 && (al.bill || []).length === 1, 'the ally picked is healed, never the enemy the attack picker points at'); }

// ---------------------------------------------------------------- a space fight: dice once a turn, boarding, Dodge holds a hit
{ const v = voy(); F._dice(seq([5])); let s = F.newFight(v, ['tub'], [pc('c1')], { first: true }); s.pend = []; const ms = s.list.find(x => x.k === 'myship');
  const j = structuredClone(s), jm = j.list.find(x => x.k === 'myship'); j.turn = j.list.indexOf(jm); jm.dice = []; jm.rolled = false; jm.adj = -9;
  F._dice(seq([3])); const r = F.fightAct(j, { do: 'dice' }, v, { crew: [pc('c1')], runner: true }), rm = r?.list.find(x => x.k === 'myship');
  ok(rm?.rolled && rm.dice.length === 0, 'jammed twice: the ship rolls no Action Dice this turn');
  const again = F.fightAct(r, { do: 'dice' }, v, { crew: [pc('c1')], runner: true }); ok(/already/.test(again ? logs(again) : '') && !again.list.find(x => x.k === 'myship').dice.length, 'and can’t roll them again that turn');
  // boarding
  const b = structuredClone(s); const bs = b.list.find(x => x.k === 'myship'); bs.hp = 5; const tub = b.list.find(x => x.ref === 'tub');
  F.enemyMove(b, tub, 0, 5); ok(b.pend.some(p => p.kind === 'boarded'), 'a ship in critical condition: its captain boards (to apply)');
  const bo = F.fightAct(b, { do: 'apply', p: b.pend.find(p => p.kind === 'boarded').id }, v, { crew: [pc('c1')], runner: true });
  ok(bo.list.some(x => x.ref === 'gnat' && x.raid) && bo.list.some(x => x.k === 'pc' && x.board === bs.id), 'the captain and the Spacefarers fight aboard');
  const nb = structuredClone(s); F.enemyMove(nb, nb.list.find(x => x.ref === 'tub'), 0, 5); ok(!nb.pend.some(p => p.kind === 'boarded'), 'not in critical condition: nothing happens');
  // Dodge
  const d = structuredClone(s); d.pend = [{ id: 'h1', kind: 'dmg', from: tub.id, to: [ms.id], n: 4, r: 1 }, { id: 'h2', kind: 'skip', from: tub.id, to: [ms.id], n: 1, r: 1 }];
  const all = F.fightAct(d, { do: 'applyall' }, v, { crew: [pc('c1')], runner: true });
  ok(all.pend.length === 1 && all.pend[0].id === 'h1' && /can still Dodge/.test(logs(all)), 'Apply them all keeps a hit a Dodge can still stop');
  const sure = F.fightAct(d, { do: 'applyall', sure: true }, v, { crew: [pc('c1')], runner: true }); ok(!sure.pend.length, 'unless told to apply it anyway');
  ok(Array.isArray(F.dodgesWaiting({ d: {} })) && !F.dodgesWaiting({ d: { fight: d } }).length, 'dodgesWaiting: none without a crew aboard'); }

// ---------------------------------------------------------------- Malware blocks Next turn; an away player's turn; going back a turn
{ const v = voy(); const crew = [{ ...pc('c1'), owner: 9 }]; let f = begin(v, ['blob'], crew);
  f.mal = [{ id: 'm1', by: pcOf(f).id, done: false }];
  ok(/Malware/.test(F.fightAct(f, { do: 'next' }, v, { crew, runner: true })?.no?.why || ''), 'Next turn waits for a Malware roll');
  f.mal = [];
  ok(/their player/.test(F.fightAct(f, { do: 'next', u: ME, at: F.stampOf(f) }, v, { crew })?.no?.why || ''), 'another player’s turn: refused at first');
  f.turnAt = Date.now() - 300e3; const sk = F.fightAct(f, { do: 'next', u: ME, at: F.stampOf(f), nm: 'Ann' }, v, { crew });
  ok(sk && !sk.no && sk.turn !== f.turn && /away/.test(logs(sk)), 'after a while anyone may end it, and the log says so');
  const lv = F.fightAct(f, { do: 'gone', id: pcOf(f).id, u: ME }, { ...v, d: { ...v.d, mode: 'gm' } }, { crew }); ok(lv && pcOf(lv).gone, 'with a game master, “They leave the fight” works for an away player');
  const own = F.fightAct(f, { do: 'gone', id: pcOf(f).id, u: 9 }, { ...v, d: { ...v.d, mode: 'gm' } }, { crew }); ok(own && pcOf(own).gone, 'and on your own card');
  ok(/whoever runs/.test(F.fightAct(sk, { do: 'back', u: ME }, v, { crew })?.no?.why || ''), 'going back a turn: not for a crewmate');
  const ask = F.fightAct(sk, { do: 'backask', u: ME, nm: 'Ann' }, v, { crew }); ok(ask?.backAsk, 'but they can ask');
  const bk = F.fightAct(ask, { do: 'back' }, v, { crew, runner: true }); ok(bk && bk.turn === f.turn && !bk.undo && !bk.backAsk, 'whoever runs the voyage goes back to the skipped turn'); }

// ---------------------------------------------------------------- EXP split; the Sixth Banner's benefits
{ const f = { list: [{ k: 'pc', ref: 'b' }, { k: 'pc', ref: 'a' }] }, sh = F.expShares(f, [{ id: 'a' }, { id: 'b' }], 3);
  ok(sh.b === 2 && sh.a === 1, 'an odd EXP point goes to the first in turn order (no +0)');
  ok(F.expShares(f, [{ id: 'a' }, { id: 'b' }], 1).b === 1, '1 EXP for two: the first gets it');
  const v = voy({ banner: { founded: true, results: [{ level: 6, table: 'band', at: 0 }, { level: 8, table: 'band', at: 1 }], locations: [{ kind: 'hideout', s: 0 }] } });
  const bn = F.bannerFight(v); ok(bn.init === 1 && bn.alien === 1, 'the faction’s turn order and alien damage, read from the voyage');
  ok(!Object.keys(F.bannerFight({ d: { banner: { founded: true, results: [{ level: 6, table: 'band', at: 0 }], locations: [] } } })).length, 'nothing without a hideout');
  let g = begin(v, ['blob']); F._dice(seq([1])); g = hit(g, v, foe(g, 'blob').id); ok(foe(g, 'blob').hp === 30 - (1 + 3 + 1) && /Bug hunt/.test(logs(g)), '+1 damage against an alien'); }

// ---------------------------------------------------------------- a win counts at once, even if something else ends the fight
{ const v = voy(); let f = begin(v, ['gnat']); F._dice(seq([6])); f = hit(f, v, foe(f, 'gnat').id);
  ok(f.result?.won && f.done.includes(f.key), 'every enemy beaten: the win is recorded at once');
  const scar = { ...v, d: { ...v.d, fight: { ...f, on: false, scarred: true } } }; ok(F.fightResult(scar)?.won, 'and still reads as won after a scar ends the fight');
  let put = null; F._end({ ...v, d: { ...v.d, fight: f, log: [] } }, p => { put = p; }); ok(put?.fight?.result?.won && put.fight.done.includes(f.key), 'End the fight keeps the result'); }

// ---------------------------------------------------------------- Serum loot given to a crewmate lands on their sheet; a paid bill isn't counted twice
{ const r = F.payBillAll({ ...pc('c2'), serum: 5 }, { ch: 'c2', loot: { add: { serum: 60 }, favor: {}, gear: [], rand: [], drop: [] } }); ok(r.c.serum === 65 && !r.missed.length, 'Serum loot for a crewmate: on their sheet when their page takes it');
  const r2 = F.payBillAll({ ...pc('c2'), serum: 5 }, { ch: 'c2', loot: { add: { serum: 60 } } }); ok(r2.c.serum === 65, 'also when the loot names only the Serum'); }

// ---------------------------------------------------------------- the panel draws (foot fight on another player's turn, a space fight with a hit waiting)
{ const v = voy(); const f = begin(v, ['blob'], [pc('c1'), pc('c2')]); f.turn = f.list.indexOf(pcOf(f, 'c2')); f.turnAt = Date.now() - 300e3; f.noEsc = true; f.noEscWhy = 'a test';
  f.undo = { at: '1.0', round: 1, turn: 0, list: f.list, pend: [], mal: [], name: 'c1' }; f.backAsk = { u: 9, nm: 'Bo', at: Date.now() };
  let h = ''; try { h = F.fightPanel({ ...v, d: { ...v.d, fight: f } }, true); } catch (e) { console.log(e); }
  ok(/Help or heal/.test(h) && /data-fdo="back"/.test(h) && !/data-fdo="escape" data-by="[^"]*">Escape</.test(h), 'the foot panel draws: the help picker, going back, no Escape when there’s none');
  F._dice(seq([5])); const s = F.newFight(v, ['tub'], [pc('c1')], { first: true }); s.pend = [{ id: 'h1', kind: 'dmg', from: s.list.find(x => x.ref === 'tub').id, to: [s.list.find(x => x.k === 'myship').id], n: 4, r: 1 }, { id: 'h2', kind: 'skip', from: s.list.find(x => x.ref === 'tub').id, to: [s.list.find(x => x.k === 'myship').id], n: 1, r: 1 }];
  let sh = ''; try { sh = F.fightPanel({ ...v, d: { ...v.d, fight: s } }, true); } catch (e) { console.log(e); }
  ok(/To apply/.test(sh) && /Apply them all/.test(sh), 'the space panel draws with hits waiting'); }

if (bad) { console.log(`${bad} failed`); process.exit(1); }
console.log('fight tests (round B2) passed'); process.exit(0);
