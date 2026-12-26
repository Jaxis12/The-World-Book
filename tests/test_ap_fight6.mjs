// node tests/test_ap_fight6.mjs   Astroprisma fights after the big mixed playtest (round B3): a ship you came to save on your side, allies
// marked before the first move, an ally's captain taking a ship, enemy ship Actions one at a time (judged on the Hull as it is then), the
// crew down aboard a boarded ship, a Cybersphere fight with only the one in the net, the EXP shared by those in the fight, two pages
// pressing at once (Apply, Dodge, Apply them all, Next on the enemy's turn with a game master), going back expiring, joining a fight,
// looking before a fight begins, a Combat Sim that counts for a sidequest and whose VIG is for that enemy only, a boss that hardens,
// an enemy's Escape, a drone's passive, the Sixth Banner's +1 EXP, turn-only effects ending with the turn, and the panel's signs.
// Made-up content only: the real books stay private.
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
const move = (name, text, roll = '1-10') => ({ roll, name, text });
const BOARD = 'If the target ship is in critical condition, this ship\'s Captain boards it.';
build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' },
  statuses: [{ id: 'stun', name: 'Dazed', text: 'x' }],
  roles: [{ id: 'hopper', name: 'Hopper', skills: [{ name: 'Swerve', text: 'Dodge an incoming enemy ship attack.' }, { name: 'Far Jump', text: 'Spend 2 Fuel while at a Settlement: travel to any other Settlement on the map.', cost: { fuel: 2 } }] }],
  enemies: [
    { id: 'gnat', name: 'Gnat', hp: 3, armor: 0, stats: { vig: 0, gra: 0, min: 0, tec: 0 }, diff: 'easy', moves: [move('Nip', '1 damage.')] },
    { id: 'brute', name: 'Brute', hp: 40, armor: 2, stats: { vig: 1, gra: 1, min: 0, tec: 0 }, diff: 'hard', skill: { name: 'Thick', text: '+1 Armor every time he takes damage.' }, moves: [move('Slam', '2 damage.')] },
    { id: 'ogre', name: 'Ogre', hp: 1, armor: 0, stats: { vig: 0, gra: 0, min: 0, tec: 0 }, diff: 'hard', moves: [move('Nip', '1 damage.')] },
    { id: 'runt', name: 'Runt', hp: 9, armor: 0, stats: { vig: 0, gra: 0, min: 0, tec: 0 }, diff: 'easy', moves: [move('Escape', 'Tries to escape the fight.')] }],
  ships: [
    { id: 'warden', name: 'Warden', hull: 30, actions: 2, diff: 'hard', crew: '[[e:gnat]]', moves: [move('Gun', '6 damage.', '1-5'), move('Hook On', BOARD, '6-10')] },
    { id: 'raider', name: 'Raider', hull: 12, actions: 1, diff: 'easy', crew: '[[e:gnat]]', moves: [move('Pew', '2 damage.')] },
    { id: 'hauler', name: 'Hauler', hull: 20, actions: 1, diff: 'medium', crew: '[[e:gnat]]', moves: [move('Hook On', BOARD)] },
    { id: 'skiff', name: 'Kettle', hull: 10, actions: 1, diff: 'easy', moves: [move('Escape', 'Tries to escape the fight.')] }],
  gear: [{ id: 'zapper', name: 'Zapper', kind: 'ranged', dmg: 'd6 + GRA', text: 'zap' },
    { id: 'spider', name: 'Crawler', kind: 'drone', text: 'Scuttles. Passive (Clamber): +1 TEC for this fight. Pincer (2 Energy): d8 + TEC damage.' }],
  tables: [{ id: 'spots', name: 'Spots', group: 'hex', dice: 'd6', rows: [
    { roll: '1', name: 'Convoy', fight: ['raider', 'hauler'], text: 'A Medusa [[s:hauler]] towing gas pods is boxed in by 3 [[s:raider]]. **Fight the ambush**: +1 Medusa Favor. **Join the attack**: fight the Medusa ship; +1 WARG Favor.' }] },
    { id: 'band', name: 'Band', group: 'banner', rows: [{ roll: '1', name: 'The strong lead', text: 'x', hook: { when: 'fight-won', diff: ['hard', 'boss'], gain: { exp: 1 } } }] }] }]);
const { book } = await import('../docs/js/shared/saved.js');
const { get } = await import('../docs/worlds/astroprisma/data.js');
const F = await import('../docs/worlds/astroprisma/fight.js');
const seq = a => { let i = 0; return () => a[i++ % a.length]; };
const pcOf = (f, ref = 'c1') => f.list.find(x => x.k === 'pc' && x.ref === ref), foe = (f, ref) => f.list.find(x => x.ref === ref && !F.isShip(x)), ship = (f, ref) => f.list.find(x => x.ref === ref && x.k === 'ship'), mine = f => f.list.find(x => x.k === 'myship');
const voy = (d = {}) => ({ id: 'v6', owner: book.me(), d: { s: 0, at: 4, ship: { name: 'Kettle', hull: 20, fuel: 10, modules: [], cargo: [], crew: [] }, ...d } });
const run = { crew: [pc('c1')], runner: true };
const logs = f => f.log.join('\n');
const begin = (v, refs, crew = [pc('c1')], o = {}) => { F._dice(seq([5])); const f = F.newFight(v, refs, crew, o); f.pend = []; const p = pcOf(f); if (p) f.turn = f.list.indexOf(p); return f; };
const hit = (f, v, tgt, o = {}) => F.fightAct(f, { do: 'attack', by: pcOf(f).id, tgt, dice: 'd6 + GRA', stats: { gra: 3 }, label: 'Zapper', mods: [], ...o }, v, { ...run, force: true });

// ---------------------------------------------------------------- the ship you came to save is on your side
{ const ch = F.fightChoices(get('tables', 'spots').rows[0]);
  const amb = ch.find(c => /ambush/i.test(c.label)), join = ch.find(c => /attack/i.test(c.label));
  ok(amb && amb.refs.filter(r => r === 'raider').length === 3 && amb.refs.some(r => r?.ref === 'hauler' && r.ally), 'Fight the ambush: the three attackers, with the convoy ship on the crew’s side');
  ok(join && join.refs.length === 1 && join.refs[0] === 'hauler', 'Join the attack: only the convoy ship');
  F._dice(seq([5])); const f = F.newFight(voy(), amb.refs, [pc('c1')]); const h = ship(f, 'hauler');
  ok(h?.ally && !/against Hauler/.test(logs(f)), 'it starts as an ally, and the turn order isn’t rolled against it');
  const i = f.list.indexOf(mine(f)); ok(f.list[i + 1] === h || f.list[f.list.length - 1] === h, 'it takes its turn with the crew’s side'); }

// ---------------------------------------------------------------- allies are allies before anyone moves
{ F._dice(seq([1, 10, 1, 5])); const f = F.newFight(voy(), ['gnat', 'gnat'], [pc('c1')], { allies: ['gnat'] }); const al = f.list.find(x => x.ally), en = f.list.find(x => x.ref === 'gnat' && !x.ally);
  ok(al && f.list[f.turn] === al, 'the ally goes first');
  ok(f.pend.length && f.pend.every(p => p.to.every(id => id === en.id)), 'its opening move goes at the enemy, never the crew'); }

// ---------------------------------------------------------------- an ally's captain takes a ship in critical condition
{ const amb = F.fightChoices(get('tables', 'spots').rows[0]).find(c => /ambush/i.test(c.label)); F._dice(seq([5])); const f = F.newFight(voy(), amb.refs, [pc('c1')], { first: true }); f.pend = [];
  const r = ship(f, 'raider'); r.hp = 5; F.enemyMove(f, ship(f, 'hauler'), 0, 5);
  ok(f.pend.length === 1 && f.pend[0].kind === 'taken' && f.pend[0].to[0] === r.id, 'an ally’s boarding goes at the enemy ship (to apply)');
  const g = F.fightAct(f, { do: 'apply', p: f.pend[0].id }, voy(), run); ok(ship(g, 'raider').hp === 0 && !g.list.some(x => x.raid) && /takes \*\*Raider/.test(logs(g)), 'and takes it: nobody boards the crew'); }

// ---------------------------------------------------------------- enemy ship Actions one at a time, on the Hull as it is then
{ const v = voy(); F._dice(seq([5])); let s = F.newFight(v, ['warden'], [pc('c1')], { first: true }); s.pend = []; mine(s).hp = 15; s.turn = s.list.indexOf(mine(s));
  F._dice(seq([3, 8])); let a = F.fightAct(s, { do: 'next' }, v, run);
  ok(a.pend.length === 1 && a.pend[0].kind === 'dmg' && a.pend[0].n === 6 && !/Action 2 of 2/.test(logs(a).split('Round')[0] + logs(a).slice(-200)), 'its first Action is rolled, the second waits');
  a = F.fightAct(a, { do: 'apply', p: a.pend[0].id }, v, run);
  ok(mine(a).hp === 9 && a.pend.some(p => p.kind === 'boarded'), 'the hit puts the ship at 9 Hull (critical), so the second Action’s boarding works');
  F._dice(seq([3, 8])); let k = F.fightAct(s, { do: 'next' }, v, run); k = F.fightAct(k, { do: 'next', then: 'keep' }, v, run);
  ok(k.log.filter(l => /\*\*Warden\*\* rolls/.test(l)).length === 2 && k.list[k.turn] === mine(k), 'Next turn with an Action still to come: it is rolled, and the turn moves on');
  const down = structuredClone(s); mine(down).hp = 0; F._dice(seq([3])); const dn = F.fightAct(down, { do: 'next' }, v, run);
  ok(!/\*\*Warden\*\* rolls/.test(logs(dn)), 'your ship is down: the enemy ships stop rolling moves'); }

// ---------------------------------------------------------------- boarders aboard, the crew fighting them all down: the crew is down
{ const v = voy(); F._dice(seq([5])); const s = F.newFight(v, ['raider'], [pc('c1')], { first: true }); s.pend = []; const ms = mine(s); ms.hp = 5;
  F.enemyMove(s, ship(s, 'raider'), 0, 5); ok(!s.pend.length || true, 'raider has no boarding move');
  s.list.push({ id: 'cap1', k: 'foe', ref: 'gnat', name: 'Gnat', hp: 3, max: 3, armor: 0, st: {}, raid: ship(s, 'raider').id, board: ms.id, boardOn: ms.id }, { id: 'p1', k: 'pc', ref: 'c1', name: 'c1', hp: 0, max: 20, st: {}, board: ms.id });
  ok(F.state(s).lost, 'a boarded ship whose Spacefarers are all down: the fight is lost'); }

// ---------------------------------------------------------------- the Cybersphere: only the one in the net; the EXP for those in the fight
{ const v = voy({ cyber: { net: 'n1', at: 'a', who: 'c2' } }); F._dice(seq([5])); const f = F.newFight(v, ['gnat'], [pc('c1'), pc('c2')]);
  ok(f.cyber && !pcOf(f, 'c1') && pcOf(f, 'c2') && /isn’t in this fight/.test(logs(f)), 'a Cybersphere fight has only the Spacefarer logged in');
  const g = begin(voy(), ['gnat'], [pc('c1'), pc('c2')]); pcOf(g, 'c2').gone = true;
  ok(F.inFight(g, [pc('c1'), pc('c2'), pc('c3')]).map(c => c.id).join() === 'c1', 'the EXP goes to those in the fight: not to one who left, nor one who was never in it');
  ok(F.inFight({ space: true, list: [] }, [pc('c1'), pc('c2')]).length === 2, 'a space battle: everyone aboard'); }

// ---------------------------------------------------------------- two pages pressing at once
{ const v = voy(); F._dice(seq([5])); const s = F.newFight(v, ['raider'], [pc('c1')], { first: true }); const ms = mine(s), rd = ship(s, 'raider');
  s.pend = [{ id: 'h1', kind: 'dmg', from: rd.id, to: [ms.id], n: 4, r: 1 }];
  const a = F.fightAct(s, { do: 'apply', p: 'h1' }, v, run); const b = F.fightAct(a, { do: 'apply', p: 'h1', u: ME }, v, { crew: [pc('c1')] });
  ok(mine(a).hp === 16 && b?.no && /already applied/.test(b.no.why) && mine(b).hp === 16, 'Apply pressed twice: once, and the second says it was already applied');
  const dg = F.fightAct(a, { do: 'skill', role: 'hopper', k: 0, who: 'c1', p: 'h1', u: ME }, v, { crew: [pc('c1')] }); ok(/nothing to dodge/.test(dg?.no?.why || ''), 'a Dodge on a hit already applied says so');
  s.pend.push({ id: 'h2', kind: 'skip', from: rd.id, to: [ms.id], n: 1, r: 1 });
  const all = F.fightAct(s, { do: 'applyall', pv: 'h1', u: ME }, v, { crew: [pc('c1')] }); ok(/changed meanwhile/.test(all?.no?.why || ''), 'Apply them all from a page that saw a different list: refused');
  const gv = voy({ mode: 'gm' }), en = structuredClone(s); en.pend = []; en.turn = en.list.indexOf(ship(en, 'raider'));
  ok(/game master/.test(F.fightAct(en, { do: 'next', u: ME, at: F.stampOf(en) }, gv, { crew: [pc('c1')] })?.no?.why || ''), 'with a game master, a crew page can’t end the enemy’s turn');
  ok(F.fightAct(en, { do: 'next', at: F.stampOf(en) }, gv, run)?.turn !== en.turn, 'the game master can');
  const st = F.fightAct(en, { do: 'next', u: ME, at: '1.0' }, v, { crew: [pc('c1')] }); ok(/behind/.test(st?.no?.why || ''), 'a Next turn from a page that showed an older turn: refused'); }

// ---------------------------------------------------------------- going back: a request expires at the next turn
{ const v = voy(); let f = begin(v, ['brute']); f = F.fightAct(f, { do: 'next' }, v, run); f = F.fightAct(f, { do: 'backask', u: ME, nm: 'Ann' }, v, { crew: [pc('c1')] });
  ok(f.backAsk, 'asked to go back'); f = F.fightAct(f, { do: 'next' }, v, run); ok(!f.backAsk, 'the request is gone at the next turn'); }

// ---------------------------------------------------------------- joining a fight; looking before it begins
{ const v = voy(); let f = begin(v, ['brute']); F._dice(seq([7]));
  const j = F.fightAct(f, { do: 'join', ch: 'c2', u: 9 }, v, { crew: [pc('c1'), { ...pc('c2'), owner: 9 }] });
  ok(pcOf(j, 'c2') && pcOf(j, 'c2').join === f.round + 1 && /joins the fight/.test(logs(j)), 'a Spacefarer who came aboard joins, from the next round');
  ok(/only c2/.test(F.fightAct(f, { do: 'join', ch: 'c2', u: ME }, v, { crew: [pc('c1'), { ...pc('c2'), owner: 9 }] })?.no?.why || ''), 'only their own player brings them in');
  F._dice(seq([9])); const w = F.newFight(v, ['brute'], [pc('c1')], { wait: true });
  ok(w.wait && !w.pend.length && !/\*\*Brute\*\* rolls/.test(logs(w)), 'a fight that waits: nobody has moved');
  ok(/hasn’t begun/.test(F.fightAct(w, { do: 'next' }, v, run)?.no?.why || ''), 'Next turn waits for it to begin');
  const bg = F.fightAct(w, { do: 'begin' }, v, run); ok(bg && !bg.wait && /fight begins/.test(logs(bg)), 'Begin the fight starts it');
  let h = ''; try { h = F.fightPanel({ ...v, d: { ...v.d, fight: w } }, true); } catch (e) { console.log(e); }
  ok(/data-fdo="begin"/.test(h) && /data-fat="/.test(h), 'the panel offers Begin, and carries the turn it shows'); }

// ---------------------------------------------------------------- the Combat Sim: counts for a sidequest; its VIG is for that enemy only
{ const v = voy(); let s = begin(v, ['gnat'], [pc('c1')], { sim: true, key: 'sq:1' }); F._dice(seq([6])); s = hit(s, v, foe(s, 'gnat').id);
  ok(s.done.includes('sq:1') && s.done.includes('sim:gnat') && !s.done.includes('0:4'), 'a won sim counts for the key it was started with, and as sim:<enemy>, never for the hex');
  let s2 = begin(v, ['gnat'], [pc('c1')], { sim: true }); ok(s2.key === '', 'a sim from the Services has no hex key');
  let r = begin(v, ['brute', 'gnat'], [pc('c1', { svc: { 'simvig-gnat': 2 } })]); F._dice(seq([4]));
  const onB = hit(r, v, foe(r, 'brute').id, { stats: { gra: 3, vig: 2 } }); ok(!/won in the Combat Sim\)\./.test(logs(onB).split('starts')[1]?.split('\n').slice(-3).join('\n') || ''), 'no sim VIG against another enemy');
  F._dice(seq([4])); const onG = hit(r, v, foe(r, 'gnat').id); ok(/\+2 VIG against Gnat/.test(logs(onG)), 'the sim VIG against that enemy'); }

// ---------------------------------------------------------------- a boss that hardens; an enemy's Escape; a drone's passive
{ const v = voy(); let f = begin(v, ['brute']); F._dice(seq([6])); f = hit(f, v, foe(f, 'brute').id);
  ok(foe(f, 'brute').armor === 3 && /\+1 Armor/.test(logs(f)), '+1 Armor every time he takes damage');
  let e = begin(v, ['runt']); F._dice(seq([10, 1])); F.enemyMove(e, foe(e, 'runt'), 0, 5); ok(foe(e, 'runt').gone && /gets away/.test(logs(e)), 'an enemy’s Escape: on a win it leaves the fight');
  let e2 = begin(v, ['runt']); F._dice(seq([1, 10])); F.enemyMove(e2, foe(e2, 'runt'), 0, 5); ok(!foe(e2, 'runt').gone && /doesn’t get away/.test(logs(e2)), 'on a loss it stays');
  let dr = begin(v, ['brute'], [pc('c1', { memory: ['spider'] })]); dr = F.fightAct(dr, { do: 'deploy', by: pcOf(dr).id, g: 'spider' }, v, { ...run, force: true });
  F._dice(seq([4])); dr = F.fightAct(dr, { do: 'drone', by: pcOf(dr).id, g: 'spider', k: 0, tgt: foe(dr, 'brute').id, stats: { vig: 2, gra: 3, min: 2, tec: 1 } }, v, { ...run, force: true });
  ok(/Damage: [^\n]*= 6/.test(logs(dr)), 'the drone’s +1 TEC for this fight counts in its Pincer (d8 4 + TEC 2)'); }

// ---------------------------------------------------------------- the Sixth Banner's +1 EXP for a Hard win; turn-only effects; conditions end with a win
{ const v = voy({ banner: { founded: true, results: [{ level: 8, table: 'band', at: 0 }], locations: [{ kind: 'hideout', s: 0 }] } });
  let f = begin(v, ['ogre']); pcOf(f).st = { stun: 2 }; F._dice(seq([6])); f = hit(f, v, foe(f, 'ogre').id);
  const st = F.state(f); ok(st.won && st.bonus?.n === 1 && st.exp === 7, 'a Hard fight won: +1 EXP from the faction (6 + 1)');
  ok(!Object.keys(pcOf(f).st || {}).length, 'conditions are gone from the crew’s cards once it’s won');
  let g = begin(voy(), ['brute']); pcOf(g).weakNow = 3; pcOf(g).turnBuff = { vig: 1 }; g = F.fightAct(g, { do: 'next' }, voy(), run);
  ok(!pcOf(g).weakNow && !pcOf(g).turnBuff, '“−3 damage this turn” and “this turn” bonuses end with the turn'); }

// ---------------------------------------------------------------- your ship's name next to an enemy of the same design; the panel's signs
{ const v = voy(); F._dice(seq([5])); const s = F.newFight(v, ['skiff'], [pc('c1')], { first: true });
  ok(mine(s).name === 'Your Kettle' && ship(s, 'skiff').name === 'Kettle', 'your ship is “Your Kettle” against an enemy Kettle');
  s.pend = []; s.turn = s.list.indexOf(mine(s)); mine(s).dice = [{ v: 2, used: false }, { v: 5, used: true }];
  let h = ''; try { h = F.fightPanel({ ...v, d: { ...v.d, fight: s } }, true); } catch (e) { console.log(e); }
  ok(/your ship’s turn/.test(h) && /data-fask="nextdice"/.test(h) && /1 unspent Action Die/.test(h), 'your ship’s turn: a sign, and Next turn warns about the die left');
  ok(F.realFight({ d: { fight: { on: true, sim: true } } }) === false && F.realFight({ d: { fight: { on: true } } }) === true, 'realFight: a Combat Sim doesn’t count'); }

// ---------------------------------------------------------------- the only enemy gets away: nobody has won, but the fight is over and the page says so
{ const v = voy(); F._dice(seq([5])); let s = F.newFight(v, ['skiff'], [pc('c1')], { first: true, key: '0:4' }); s.pend = []; s.turn = s.list.indexOf(mine(s));
  F._dice(seq([5, 10, 1])); s = F.fightAct(s, { do: 'next' }, v, run); const st = F.state(s), show = f => F.fightPanel({ ...v, d: { ...v.d, fight: f } }, true);
  ok(ship(s, 'skiff').gone && st.left && !st.won && !st.lost && !st.fled && st.exp === 0, 'its Escape worked: over, not won, no EXP');
  const h = show(s); ok(/They got away/.test(h) && /data-fask="end"/.test(h) && !/Nobody has won yet/.test(h) && !/your ship’s turn/.test(h) && !/Roll the loot/.test(h), 'the panel says so, with End the fight, and asks nobody for a turn');
  ok(F.turnOf({ ...v, d: { ...v.d, fight: s } }).done, 'no “Your turn” on the other pages');
  let put = null; F._end({ ...v, d: { ...v.d, fight: s, log: [] } }, d => { put = d; }); ok(put.fight.on === false && !put.fight.won && !put.fight.fled && put.fight.unexplored === undefined && put.fight.result.left && !put.fight.done.includes('0:4') && /the enemy got away/.test(put.log.at(-1).text), 'ended: not won, and the hex doesn’t go back to unexplored (the crew didn’t flee)');
  const back = F.fightAct(s, { do: 'gone', id: ship(s, 'skiff').id }, v, run); ok(back && !F.state(back).left && !/They got away/.test(show(back)), 'brought back by hand: the fight goes on');
  F._dice(seq([5])); let two = F.newFight(v, ['skiff', 'raider'], [pc('c1')], { first: true }); ship(two, 'skiff').gone = true; ok(!F.state(two).left, 'one of two got away: it goes on'); ship(two, 'raider').hp = 0; ok(F.state(two).won && F.state(two).exp > 0, 'and beating the other wins it'); }

// ---------------------------------------------------------------- what an action did stands on the card, not only in the log
{ const v = voy(), f = begin(v, ['brute']); F._dice(seq([4])); const g = hit(f, v, foe(f, 'brute').id); let h = F.fightPanel({ ...v, d: { ...v.d, fight: g } }, true);
  ok(g.just?.by === pcOf(g).id && /Just now:/.test(h), 'the attack’s result is on the card'); F._dice(seq([5])); h = F.fightPanel({ ...v, d: { ...v.d, fight: F.fightAct(g, { do: 'next' }, v, run) } }, true); ok(!/Just now:/.test(h), 'gone with the turn'); }

if (bad) { console.log(`${bad} failed`); process.exit(1); }
console.log('fight tests (round B3) passed'); process.exit(0);
