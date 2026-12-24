// node tests/test_ap_table.mjs   Astroprisma at the table (playtest 3): a new captain (latest/successors), "wait for me" marks,
// the game master's + and − as gifts, Active Skills outside a fight, blank and fled hexes. Made-up content only.
globalThis.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
const store = {}; globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build } = await import('../docs/worlds/astroprisma/data.js');
build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' },
  factions: [{ id: 'medusa', name: 'Jelly Folk' }, { id: 'federation', name: 'Star League' }, { id: 'warg', name: 'Wolf Pack' }, { id: 'corsair', name: 'Sky Thieves' }, { id: 'synth', name: 'Gear Minds' }],
  gear: [{ id: 'seedling', name: 'Moon Seedling', kind: 'item', text: 'grows' }, { id: 'pan', name: 'Frying Pan', kind: 'melee', text: '+1 Armor when held' }],
  roles: [{ id: 'cook', name: 'Cook', passive: 'Snacks.', gear: ['pan'], stats: { vig: 1, gra: 1, min: 1, tec: 2 }, skills: [
    { name: 'Soup', text: 'Spend 2 Energy: restore 1d4 + MIN HP to yourself or an ally.', cost: { energy: 2 } },
    { name: 'Garden', text: 'Spend 5 Scraps while on a planet: gain a Moon Seedling.', cost: { scraps: 5 } },
    { name: 'Tips', text: 'Spend 1 Energy: gain 7 Scraps for each guest fed this cycle.', cost: { energy: 1 } },
    { name: 'Ladle Smack', text: 'Spend 1 Energy: your next attack this turn deals +2 damage.', cost: { energy: 1 } },
    { name: 'Sous Chef', text: 'Gain +1 Hyperdrive every time you cook.', cost: {} }] }],
  tables: [{ id: 'ring-x', name: 'Ring X', start: true, ring: 'outer', dice: 'd1', rows: [{ roll: '1', name: 'Trouble', then: ['bad-guys'] }] },
    { id: 'bad-guys', name: 'Bad guys', group: 'hostile', dice: 'd1', rows: [{ roll: '1', name: 'Goons', text: 'They attack.', fight: ['goon'] }] }] }]);

// ---- a new captain: the earliest take-over counts, and chains follow on
const { book } = await import('../docs/js/shared/saved.js');
const T = await import('../docs/worlds/astroprisma/table.js');
const V = (id, owner, d = {}) => book.map.set(id, { id, owner, kind: 'a', see: [0], d: { g: 'astroprisma', t: 'voyage', ...d }, changed: 1000 });
V('voyaaa', 1); V('voyabb', 2, { from: 'voyaaa', past: ['voyaaa'], took: { at: 50 } }); V('voyacc', 3, { from: 'voyaaa', past: ['voyaaa'], took: { at: 40 } });
ok(T.latest('voyaaa') === 'voyacc', 'two take-overs at once: the earlier one counts');
ok(T.latest('voyabb') === 'voyacc', 'the one that lost the race points to the one that counts');
V('voyadd', 1, { from: 'voyacc', past: ['voyaaa', 'voyacc'], took: { at: 60 } });
ok(T.latest('voyaaa') === 'voyadd' && T.latest('voyacc') === 'voyadd', 'a voyage handed on twice: everyone follows to the last');
ok(T.latest('voyazz') === 'voyazz', 'a voyage nobody took over is itself');
ok(T.idsOf(book.get('voyadd')).join() === 'voyadd,voyaaa,voyacc', 'its ids: its own first, then the old ones');
ok(T.lastSeen({ changed: 5, d: { here: 9, taker: { at: 7 } } }) === 9, 'last seen: the latest of a heartbeat, a change and taking acts');

// ---- wait for me: marks for this cycle count, old ones don't; at a talky place everyone is reading until ready
const mark = (who, d) => book.map.set(`wtvoyaaa${who}`, { id: `wtvoyaaa${who}`, owner: who, kind: 'a', see: [0], d: { g: 'astroprisma', t: 'note', k: 'wait', v: 'voyaaa', at: Date.now(), live: Date.now(), ...d } });
const vw = { id: 'voyaaa', owner: 1, d: { cycle: 4 } }, crew = [{ owner: 2, name: 'Bo' }, { owner: 3, name: 'Cy' }];
mark(2, { c: 4, wait: true }); mark(3, { c: 3, ready: true });
let rd = T.stillReading(vw, crew, false); ok(rd.length === 1 && rd[0].name === 'Bo' && rd[0].why === 'wait', 'somewhere quiet: only who asked to wait');
rd = T.stillReading(vw, crew, true); ok(rd.length === 2 && rd.find(r => r.name === 'Cy').why === 'reading', 'at a Settlement: a ready mark from an older cycle doesn’t count');
mark(3, { c: 4, ready: true }); ok(T.stillReading(vw, crew, true).length === 1, 'ready this cycle: no longer reading');
// a crewmate whose page is gone (no heartbeat for a while) isn't reading any more; a "wait" runs out after a while
mark(3, { c: 4, live: Date.now() - T.LIVE - 1000 }); ok(!T.stillReading(vw, crew, true).some(r => r.name === 'Cy'), 'page gone: no longer "still reading"');
mark(2, { c: 4, wait: true, at: Date.now() - T.WAIT_FOR - 1000 }); ok(!T.stillReading(vw, crew, false).length, 'a "wait for me" from long ago has run out');
mark(2, { c: 4, wait: true }); ok(T.stillReading(vw, [{ owner: 2, name: 'Bo' }, { owner: 4, name: 'Di' }], true).length === 1, 'someone who never opened the page isn’t counted as reading');


// ---- the game master's + and −: a gift with add, kept inside each number's limits
const CR = await import('../docs/worlds/astroprisma/crew.js');
const c0 = CR.fresh({ id: 'pcaaa', name: 'Ana', hp: 15, energy: 19, exp: 3, serum: 10, scraps: 4, role: 'cook', skills: ['Soup', 'Garden', 'Tips', 'Ladle Smack', 'Sous Chef'], stats: { vig: 0, gra: 0, min: 2, tec: 0 } });
const g = CR.takeGifts(c0, [{ id: 'gift1', to: 'pcaaa', add: { hp: 10, energy: 5, exp: -5, serum: -3, scraps: 6 } }]);
ok(g.taken.length === 1 && g.c.hp === 20 && g.c.energy === 20 && g.c.exp === 0 && g.c.serum === 7 && g.c.scraps === 10, 'add: up to the maximum, never below 0');
ok(/\+10 Health/.test(g.text) && /-3 Serum/.test(g.text), 'the sheet says what changed');
ok(CR.takeGifts(g.c, [{ id: 'gift1', to: 'pcaaa', add: { hp: -5 } }]).taken.length === 0, 'a gift is taken once');

// ---- Active Skills outside a fight
const names = CR.skillsOutside(c0).map(s => s.name);
ok(names.join() === 'Soup,Garden,Tips', 'outside a fight: not the attack one, not the one that fires by itself');
const soup = CR.skillsOutside(c0)[0], r1 = CR.useSkill(c0, soup, { cycle: 2, self: true, rng: n => n });
ok(r1.c && r1.c.energy === 17 && r1.c.hp === 20 && /Soup/.test(r1.text), 'a heal on yourself: paid, rolled, capped');
ok(CR.useSkill(r1.c, soup, { cycle: 2 }).why, 'once a cycle');
ok(CR.useSkill(r1.c, soup, { cycle: 3, corrupted: true }).c.energy === 14, 'a Corrupted scar: 1 Energy more');
const tips = CR.skillsOutside(c0)[2], r2 = CR.useSkill(c0, tips, { cycle: 2, n: 3 }); ok(r2.c.scraps === 4 + 21, 'Scraps for each: times how many');
const garden = CR.skillsOutside(c0)[1], r3 = CR.useSkill({ ...c0, scraps: 9 }, garden, { cycle: 2 }); ok(r3.c.scraps === 4 && r3.c.inv.some(x => x?.id === 'seedling'), 'gains the thing it names');
ok(CR.useSkill(c0, garden, { cycle: 2 }).why, 'can’t pay: says why');

// ---- hexes: the encounter type to roll again after fleeing
const VY = await import('../docs/worlds/astroprisma/voyage.js');
ok(VY.typeTable({ steps: [{ table: 'ring-x', at: 0 }, { table: 'bad-guys', at: 0 }] }) === 'bad-guys', 'fled: the next visit rolls the same type of encounter');
ok(VY.typeTable({}) === '', 'nothing rolled: nothing to roll again');

// ---- round 4 (made-up content): a planned fight isn't the hex's own fight unless it's the same enemies; The Quiet; a skill paid per ship
// beaten; who may use the 0-Hull skill; the strip during a fight; the game master's item gift; Settlement sidequests
build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' },
  factions: [{ id: 'medusa', name: 'Jelly Folk' }, { id: 'federation', name: 'Star League' }, { id: 'warg', name: 'Wolf Pack' }, { id: 'corsair', name: 'Sky Thieves' }, { id: 'synth', name: 'Gear Minds' }],
  rules: [{ id: 'sidequests', title: 'Odd jobs', text: 'Take one when your Favor with the ruling faction is between 1 and 4 (made up).' }],
  gear: [{ id: 'pan', name: 'Frying Pan', kind: 'melee', text: 'clang' }, { id: 'jam', name: 'Jam Jar', kind: 'item', text: 'sticky' }],
  enemies: [{ id: 'goon', name: 'Goon', hp: 5, moves: [] }, { id: 'ghoul', name: 'Ghoul', hp: 6, moves: [] }],
  roles: [{ id: 'fixer', name: 'Fixer', stats: { vig: 1, gra: 1, min: 1, tec: 2 }, skills: [
    { name: 'Glue Gun', text: 'When the ship hits 0 Hull, pay 9 Scraps to keep flying and restore 2 Hull.', cost: { scraps: 9 } },
    { name: 'Salvage', text: 'Spend 1 Energy: gain 4 Scraps for each enemy ship defeated this cycle.', cost: { energy: 1 } }, { name: 'Hum', text: 'Spend 1 Energy: hum.' }] }],
  tables: [{ id: 'ring-y', name: 'Ring Y', dice: 'd1', rows: [{ roll: '1', name: 'Ambush', text: 'A [[e:goon]] attacks.', fight: ['goon'] }] },
    { id: 'raids', name: 'Raids', group: 'hostile', dice: 'd1', rows: [{ roll: '1', name: 'Raid', text: 'Raiders.' }] },
    { id: 'odd', name: 'Odd', dice: 'd1', rows: [{ roll: '1', name: 'Hush Zone', text: 'Static: the next unexplored hex you enter is a Raid ([[t:raids]]) instead of a normal Exploration Roll.' }] },
    { id: 'warg-sidequests', name: 'Wolf Pack jobs', group: 'sidequests', dice: 'd1', rows: [{ roll: '1', name: null, text: 'Chase off a [[e:ghoul]] near the Settlement.', fight: ['ghoul'], favor: { warg: 1 } }] }] }]);
const hv = { id: 'voyhex', owner: 1, d: { g: 'astroprisma', t: 'voyage', s: 0, at: 1, cycle: 2, hexes: { '0:1': { name: 'Ambush', steps: [{ table: 'ring-y', at: 0 }], at: 5 } } } };
ok(VY.isHexFight(hv, '0:1', ['goon']), 'a planned fight with the hex’s own enemies is the hex’s fight');
ok(!VY.isHexFight(hv, '0:1', ['ghoul']) && !VY.isHexFight(hv, '0:2', ['goon']), 'other enemies, or another hex: a fight of its own (its win doesn’t unlock the hex’s rewards)');
ok(VY.nextTableOf([{ table: 'odd', at: 0 }])?.t === 'raids' && VY.nextTableOf([{ table: 'odd', at: 0 }]).why === 'Hush Zone', 'The Quiet: the next unexplored hex rolls on the table it names');
ok(VY.nextTableOf([{ table: 'ring-y', at: 0 }]) === null, 'a row that says nothing of the next hex: no change');
const lg = c => ({ d: { cycle: 4, log: [{ c: 4, text: 'A space battle ended: won. Tug (beaten), Barge (beaten).' }, { c: 4, text: 'A space battle ended: the crew got away. Raider.' }, { c: 3, text: 'A space battle ended: won. Old (beaten).' }, { c: 4, text: 'A fight ended: won. Goon (beaten).' }, ...(c || [])] } });
ok(VY.shipsBeaten(lg()) === 2, 'ships beaten this cycle: only the space battles of this cycle, not a ship the crew fled from or a ground fight');
ok(VY.canZeroHull({ role: 'fixer', skills: ['Glue Gun'] }) && !VY.canZeroHull({ role: 'fixer', skills: ['Salvage'] }), 'the 0-Hull skill: only for who chose it');
ok(VY.canZeroHull({ role: 'fixer' }) && !VY.canZeroHull({ role: 'cook' }), 'hired crew of that role (no skill list kept) may; another role may not');
const lv = VY.liveFight({ d: { ship: { fuel: 9 }, fight: { on: true, space: true, boost: true, boostFuel: 3, fuel: 2, list: [{ k: 'myship', hp: 7, sh: 2 }, { k: 'pc', ref: 'pcx', hp: 4 }] } } });
ok(lv && lv.hull === 7 && lv.shields === 2 && lv.fuelDue === 5 && lv.hp('pcx') === 4, 'the strip during a battle: Hull and Shields from the fight, the Fuel still to come off, Health in the fight');
ok(VY.liveFight({ d: { fight: { on: true, sim: true, list: [] } } }) === null && VY.liveFight({ d: { fight: { on: false } } }) === null, 'no real fight: the strip shows the voyage’s own numbers');
const gi = VY.giftOf('pcaaa', 'jam'), gt = CR.takeGifts(CR.fresh({ id: 'pcaaa', name: 'Ana' }), [gi]);
ok(gi.item.id === 'jam' && gt.taken.includes(gi.id) && gt.c.inv.some(x => x.id === 'jam'), 'the game master gives an item: it reaches the sheet as a gift');
const sv = { id: 'voyside', owner: 1, d: { g: 'astroprisma', t: 'voyage', s: 0, at: 3, cycle: 5, hexes: { '0:3': { name: 'Den', kind: 'settlement', faction: 'warg', placed: true } }, quests: [] } };
ok(VY.sideHere(sv)?.t.id === 'warg-sidequests' && VY.sideHere(sv).f === 'warg', 'a Settlement’s sidequests: its ruling faction’s list');
ok(/1 to 4/.test(VY.sideWhy(sv, { name: 'Bo', favor: { warg: 5 } })) && /1 to 4/.test(VY.sideWhy(sv, { name: 'Bo', favor: { warg: 0 } })) && VY.sideWhy(sv, { name: 'Bo', favor: { warg: 2 } }) === '', 'a sidequest needs the Favor its rule names with the ruling faction');
const sq = { f: 'warg', t: 'warg-sidequests', at: 0, c: 5, n: 1, key: '0:3:side1', at0: 9 }, sv2 = { ...sv, d: { ...sv.d, side: sq } };
ok(VY.sideOpen(sv2) && /unfinished/.test(VY.sideWhy(sv2, { favor: { warg: 2 } })), 'one unfinished sidequest at a time');
const sql = VY.sideQuests(sv2, sq); ok(sql.length === 1 && /^Hex 3/.test(sql[0]), 'its quest-log line, on the Settlement’s hex');
ok(!VY.sideOpen({ ...sv2, d: { ...sv2.d, quests: [{ id: 'q', text: sql[0], done: true }] } }), 'its quest ticked: finished, another can be taken');
ok(!VY.sideOpen({ ...sv2, d: { ...sv2.d, side: { ...sq, gone: true } } }), 'given up: no longer open');

console.log(bad ? `${bad} failed` : 'all ok'); process.exit(bad ? 1 : 0);
