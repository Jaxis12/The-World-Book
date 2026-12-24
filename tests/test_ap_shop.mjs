// node tests/test_ap_shop.mjs   Astroprisma sheets, Market, Hangar and faction rewards: the rules the site works out by itself
// (Armor from gear, memory slots, the 8-slot inventory, using items, skills for EXP, recruiting by Favor, selling where allowed,
// crafting grenades, the Hangar's changes, level rewards, tidy table text). Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build, get } = await import('../docs/worlds/astroprisma/data.js');
const crew = await import('../docs/worlds/astroprisma/crew.js');
const { soldAt, sellsAt, sellPrice, isGrenade, licence, SHOPS, STALLS, placeOf, isSettlement, factionOf, gearOf, alive, isSim } = await import('../docs/worlds/astroprisma/market.js');
const { hangarOp, tierTag, startProblem, fuelPrice } = await import('../docs/worlds/astroprisma/starship.js');
const { rewardOf, missionQuest } = await import('../docs/worlds/astroprisma/story.js');
const { clean } = await import('../docs/worlds/astroprisma/ref.js');

const seq = a => { let i = 0; return () => a[i++ % a.length]; };
const mod = (id, slot, tier, cost = { exp: 1, scraps: 10 }) => ({ id, name: id.toUpperCase(), kind: 'module', slot, tier, cost, sell: { scraps: 5 }, text: '' });
build([{ game: 'astroprisma', book: { id: 'core' },
  rules: [{ id: 'roles-and-skills', title: 'Skills', text: 'Unlock more for **7 EXP each**.' }, { id: 'favor', title: 'Favor', text: '| Favor | What |\n|---|---|\n| 4 | Second event. You may also recruit their crew. |' }],
  gear: [
    { id: 'vest', name: 'Padded Vest', kind: 'armor', text: 'Armor set: +1 Armor.' }, { id: 'plate', name: 'Plate Coat', kind: 'armor', text: 'Armor set: +3 Armor.' },
    { id: 'boots', name: 'Clank Boots', kind: 'armor', wear: 'shoewear', text: 'Shoewear: +1 Armor.' },
    { id: 'buckler', name: 'Buckler Gun', kind: 'melee', text: 'Melee weapon. While it is equipped you have +1 Armor.', dmg: 'd6' },
    { id: 'pistol', name: 'Pistol', kind: 'ranged', text: 'Ranged weapon.', dmg: 'd6' },
    { id: 'scope', name: 'Scope', kind: 'mod', req: 'Ranged weapon', text: 'Mod.' }, { id: 'spike', name: 'Spike', kind: 'mod', req: 'Melee weapon', text: 'Mod.' },
    { id: 'ram', name: 'Extra RAM', kind: 'cyber', text: 'Passive. +1 MIN, +1 Memory Slot.' }, { id: 'claw', name: 'Claw Hand', kind: 'cyber', text: 'Passive. +1 GRA while you are first in line.' },
    { id: 'bones', name: 'Steel Bones', kind: 'cyber', text: 'Passive. +1 VIG and +1 Armor.' }, { id: 'cap', name: 'Cap Skin', kind: 'cyber', maker: 'Lab (Experimental)', text: '+1 Armor. **Drawback:** your Armor can’t go above 2.' },
    { id: 'medkit', name: 'Medkit', kind: 'item', cost: { serum: 20 }, text: 'Heals d10 + VIG Health.' }, { id: 'antiburn', name: 'Antiburn', kind: 'item', cost: { serum: 10 }, text: 'Status cure: ends Overheat.' },
    { id: 'boom', name: 'Boom Shell', kind: 'item', cost: { serum: 20 }, text: 'Grenade (Side Action). Every enemy is dazzled.' },
    { id: 'crate', name: 'Hot Crate', kind: 'quest', cost: null, sell: { serum: 90 }, text: 'Illegal. Can only be sold at Corsair Syndicate Settlements.' },
    { id: 'permit', name: 'Permit', kind: 'quest', cost: null, text: "Lets you sell other factions' exclusive items at ISF Settlements (not Narcobiotics), earning 5 Serum extra on each such sale." },
    { id: 'pill', name: 'Pill', kind: 'narco', cost: { serum: 40 }, where: 'Corsair Settlements', text: 'Narcobiotic.' },
    { id: 'gizmo', name: 'Gizmo', kind: 'mod', cost: { serum: 60 }, where: 'WARG Settlements', text: 'Mod.' },
    mod('c1', 'control', 1), mod('e1', 'engines', 1), mod('w1', 'weapons', 1), mod('s2', 'systems', 2), { ...mod('salv', 'weapons', null, null), where: 'Salvage only' }],
  origins: [{ id: 'botling', name: 'Botling', stats: { vig: 1, gra: 1, min: 1, tec: 1 }, start: ['pistol', 'scope', 'medkit', '40 Scraps', '1 Experimental implant of your choice, installed'], text: 'Add +1 to two different stats.' }],
  roles: [{ id: 'fixer', name: 'Fixer', skills: [{ name: 'Wrench' }, { name: 'Tape' }, { name: 'Glue' }, { name: 'Bolt' }], gear: ['boom'] }, { id: 'spy', name: 'Spy', faction: 'medusa', skills: [] }],
  factions: [{ id: 'corsair', name: 'Corsair Syndicate', events: [{ name: 'In', favor: 3, text: 'Your contact pays you 80 Serum and gives you 2 Medkits. -1 ISF.' }] }, { id: 'medusa', name: 'Medusa', events: [] }],
  services: [{ id: 'hangar-refuel', name: 'Hangar: refuel', cost: { serum: 4 }, text: 'Per Fuel.' }, { id: 'hangar-repair', name: 'Hangar: repair', text: 'Hull is fully restored on entering.' }],
  ships: [{ id: 'skiff', name: 'Skiff', price: { serum: 100 }, modules: ['c1', 'e1'] }],
  nets: [{ id: 'net-9', name: 'Map 09', nodes: [{ id: 'a', row: 'top', col: 1, kind: 'port' }], links: [] }] }]);

// Armor from gear: one armor set counts (the best), plus shoewear, an equipped weapon, implants; a cap from a drawback
const base = () => crew.fresh({ name: 'Tess', inv: [], weapons: [], cyber: [], scraps: 0 });
let c = base(); c.inv = [{ id: 'vest', n: 1 }, { id: 'plate', n: 1 }, { id: 'boots', n: 1 }]; c.weapons = [{ id: 'buckler', mods: [] }];
ok(crew.armorOf(c).total === 5 && crew.armorOf(c).from.length === 3, 'Armor: best set + shoewear + an equipped weapon that gives Armor');
c.cyber = ['bones']; ok(crew.armorOf(c).total === 6, 'an implant adds Armor'); c.cyber = ['bones', 'cap']; ok(crew.armorOf(c).total === 2, 'a drawback caps Armor');
c.status.silence = 2; ok(crew.armorOf(c).total === 5, 'Silenced implants give nothing');
ok(crew.fresh({ inv: [{ id: 'plate', n: 1 }] }).armor === 3 && crew.fresh({ inv: [{ id: 'plate', n: 1 }], armor: 9, armorHand: true }).armor === 9, 'the sheet follows the gear unless set by hand');
ok(crew.fresh({ cyc: 4, scars: 2 }).cyc === 4 && crew.fresh({}).cyc === undefined && crew.fresh({}).scars === 0, 'cycle mark and Abyssal Scars kept');

// memory slots and implant stats
c = base(); c.cyber = ['claw', 'ram']; ok(crew.memorySlots(c) === 4, 'only implants that give a memory slot open one');
ok(crew.statBonus(c).min === 1 && !crew.statBonus(c).gra && crew.statOf(c, 'min') === 1, 'always-on stat bonuses only');

// inventory: 8 slots, copies stack, Scraps take one
c = base(); c.scraps = 10; for (let i = 0; i < 7; i++) crew.addInv(c, { id: '', name: `thing ${i}` });
ok(crew.invSlots(c) === 8 && !crew.addInv(c, { id: 'medkit', name: 'Medkit' }) && crew.addInv(c, { id: '', name: 'thing 3' }) && c.inv[3].n === 2, '8 slots: full refuses a new kind, a copy stacks');
c = base(); c.hp = 5; c.stats.vig = 2; c.inv = [{ id: 'medkit', name: 'Medkit', n: 2 }, { id: 'antiburn', name: 'Antiburn', n: 1 }]; c.status.overheat = 3;
let u = crew.useItem(c, 0, seq([6])); ok(u.c.hp === 13 && u.c.inv[0].n === 1 && u.text.includes('13'), 'using a Medkit rolls d10 + VIG and takes one');
u = crew.useItem(u.c, 1); ok(u.c.status.overheat === 0 && u.c.inv.length === 1, 'a status cure ends it');
c.hp = 18; ok(crew.useItem(c, 0, seq([10])).c.hp === 20, 'healing stops at 20');
const tc = crew.toCargo(c, 0); ok(tc.item.id === 'medkit' && tc.item.n === 2 && tc.c.inv.length === 1 && c.inv.length === 2, 'moving a stack to the Cargo Hold');

// skills for EXP, from the rules' number
c = base(); c.skills = ['Wrench']; c.exp = 10;
let l = crew.learnSkill(c, 'Tape'); ok(l.c.exp === 3 && l.c.skills.length === 2 && l.price === 7, 'a second skill costs the rules’ EXP');
ok(crew.learnSkill(l.c, 'Glue').why && crew.learnSkill({ ...l.c, exp: 50, skills: ['a', 'b', 'c'] }, 'Glue').why && !crew.learnSkill({ ...c, skills: [] }, 'Tape').price, 'not enough EXP, at most 3, the first free');

// Favor: joining and recruiting
ok(crew.joinFavor('corsair') === 3 && crew.roleFavor() === 4, 'Favor numbers come from the packs');
ok(crew.canRecruit('fixer', []).ok && !crew.canRecruit('spy', [{ favor: { medusa: 3 } }]).ok && crew.canRecruit('spy', [{ favor: { medusa: 1 } }, { favor: { medusa: 4 } }]).ok, 'faction crew need the Favor, from anyone aboard');

// a new sheet: the starting mod goes on the weapon, money texts count, choices are picked, stats boosted
const s0 = crew.startSheet({ name: 'Bo', origin: 'botling', role: 'fixer', skill: 'Wrench', picks: ['cap'], boost: ['vig', 'tec'] });
ok(s0.weapons[0].id === 'pistol' && s0.weapons[0].mods.join() === 'scope' && !s0.inv.some(x => x.id === 'scope'), 'the starting mod is fitted');
ok(s0.cyber.join() === 'cap' && !s0.inv.some(x => /choice|Scraps/.test(x.name)) && s0.scraps === 50 && s0.stats.vig === 2 && s0.stats.tec === 2, 'the origin’s choice is installed and stats raised');
ok(s0.inv.find(x => x.id === 'medkit')?.n === 1 && s0.inv.find(x => x.name === 'Health Pack')?.n === 2 && s0.inv.some(x => x.id === 'boom'), 'starting items');
ok(crew.choicesOf(get('origins', 'botling')).picks[0].from.join() === 'cap', 'a choice is narrowed to the maker it names');
ok(crew.fitsMod(get('gear', 'scope'), 'pistol') && !crew.fitsMod(get('gear', 'spike'), 'pistol'), 'mods fit their weapons');

// the market: selling where allowed, contraband, a licence, grenades crafted
ok(sellPrice(get('gear', 'crate')) === 90 && sellPrice(get('gear', 'medkit')) === 10, 'sell prices: its own, else half the cost');
ok(sellsAt(get('gear', 'crate'), 'corsair').ok && !sellsAt(get('gear', 'crate'), 'warg').ok && !sellsAt(get('gear', 'permit'), 'corsair').ok, 'contraband sells only where its text says; no price, no sale');
const lic = { inv: [{ id: 'permit', n: 1 }] };
ok(licence(lic)?.f === 'federation' && licence(lic).extra === 5 && sellsAt(get('gear', 'gizmo'), 'federation', lic).price === 35 && !sellsAt(get('gear', 'pill'), 'federation', lic).ok && !sellsAt(get('gear', 'gizmo'), 'federation', {}).ok, 'a licence sells other factions’ goods at its faction, not narcobiotics');
ok(!soldAt({ where: 'Salvage only' }, '') && soldAt({ where: 'Settlement Hangar' }, 'warg'), 'special places don’t sell at Settlements');
ok(isGrenade(get('gear', 'boom')) && !isGrenade(get('gear', 'medkit')) && SHOPS.find(s => s.id === 'gear').craft(get('gear', 'boom')), 'any grenade can be crafted');
ok(STALLS.map(s => s.id).join() === 'sell,services,hangar' && new Set(SHOPS.flatMap(s => s.kinds)).size === SHOPS.flatMap(s => s.kinds).length, 'the extra stalls');

// a Settlement marked on the map by hand trades like a rolled one; things typed into a sheet by their book name are priced
const marked = { name: 'Frost ISF Settlement', kind: 'settlement', placed: true, cycle: 2 };
ok(placeOf(marked).kind === 'settlement' && isSettlement(marked) && factionOf(marked) === 'federation', 'a hand-marked Settlement is a Settlement, run by the faction in its name');
ok(!isSettlement({ name: 'Rock', kind: 'planet', placed: true }) && !isSettlement({ name: 'Explored', kind: 'unknown', hidden: true }) && !isSettlement(null) && placeOf(null) === null, 'other marked places, and a hex the game master hasn’t shown, aren’t');
ok(factionOf({ name: 'Somewhere', kind: 'settlement', placed: true, faction: 'corsair' }) === 'corsair' && factionOf({ name: 'Frost ISF Settlement', held: 'medusa' }) === 'medusa', 'a faction given when marking, or a capture’s new owner, wins');
ok(gearOf({ id: '', name: '  medKIT ' })?.id === 'medkit' && gearOf({ id: 'boom', name: 'whatever' })?.id === 'boom' && !gearOf({ id: '', name: 'Medkit deluxe' }) && !gearOf({ name: '' }), 'a typed-in item is found by its exact name, any case');
ok(sellsAt(gearOf({ name: 'hot crate' }), 'corsair').price === 90 && sellPrice(gearOf({ name: 'Antiburn' })) === 5, 'and priced like the book’s own');
ok(alive({}) && alive({ state: 'alive' }) && !alive({ state: 'dead' }) && !alive({ state: 'retired' }) && !alive(null), 'the dead and the retired can’t shop');
ok(isSim({ id: 'combat-sim', name: 'Combat Sim', text: '' }) && isSim({ id: 'x', name: 'Practice', text: 'fight a simulated enemy' }) && !isSim({ id: 'hire-crew', name: 'Hire crew', text: '' }), 'the Combat Sim service is found');

// the Hangar: refuel at the pack's price, free repair, buying into a slot, selling, a ship
const ship = { hull: 12, fuel: 15, modules: ['c1', 'e1', '', '', '', ''], cargo: [] }, payer = { name: 'Bo', serum: 30, scraps: 40, exp: 5 };
let h = hangarOp(ship, { k: 'refuel', n: 9 }, payer); ok(fuelPrice() === 4 && h.ship.fuel === 20 && h.c.serum === 10 && ship.fuel === 15, 'refuel fills to 20 at the pack’s price, and changes nothing in place');
ok(hangarOp(ship, { k: 'refuel', n: 9 }, { ...payer, serum: 3 }).why && hangarOp({ ...ship, fuel: 20 }, { k: 'refuel', n: 2 }, payer).why, 'can’t pay, or a full tank');
ok(hangarOp(ship, { k: 'repair' }).ship.hull === 20, 'free repair');
h = hangarOp(ship, { k: 'buy', id: 'w1', into: '' }, payer); ok(h.ship.modules[2] === 'w1' && h.c.scraps === 30 && h.c.exp === 4, 'buying a module into a free slot');
ok(hangarOp(ship, { k: 'buy', id: 'salv', into: '' }, payer).why, 'salvage modules aren’t sold');
h = hangarOp({ ...ship, modules: ['c1', 'e1', 'w1', '', '', ''] }, { k: 'sell', i: 2 }, payer); ok(h.ship.modules[2] === '' && h.c.scraps === 45, 'selling a module');
ok(hangarOp(ship, { k: 'buy', id: 'w1', into: '' }, null).ship.modules[2] === 'w1', 'an act already paid for applies without a sheet');
ok(hangarOp(ship, { k: 'ship', id: 'skiff' }, { ...payer, serum: 100 }).c.serum === 0, 'buying a ship');
ok(tierTag(get('gear', 'salv')) === '' && tierTag(get('gear', 's2')) === 'T2' && startProblem(['c1', 'e1', 'w1', 'salv']).includes('none'), 'no "Tnull"; untiered modules aren’t a starting ship');

// faction rewards: read from the text, ready to take
const r = rewardOf(get('factions', 'corsair').events[0]);
ok(r.serum === 80 && r.gear[0]?.id === 'medkit' && r.gear[0].n === 2 && r.favor.federation === -1, 'a level’s reward from its text');
ok(rewardOf({ text: 'x', gain: { scraps: 5 }, gear: ['boom', 'boom'] }).scraps === 5 && rewardOf({ text: 'x', gear: ['boom', 'boom'] }).gear[0].n === 2, 'structured rewards win');
const mq = missionQuest({ id: 'corsair', name: 'Corsair Syndicate' }, { id: 'c9', name: 'Bo' }, { mid: 'm1', cells: ['Steal [[g:crate]]', 'Tile 4'] }, ['Target', 'Where']);
ok(mq.mid === 'm1' && mq.text.includes('Hot Crate') && mq.text.includes('Where: Tile 4') && !mq.done, 'a mission as a quest');

// table and rule text: wrapped lines joined, numbered runs split, internal ids and code marks gone
const tidy = clean('Go one of: **N, NE,\nS, SW**.\n\nTry:\n1. here; 2. **N**; 3. NE.\nUse map 6 (`nets` id `net-6`). The `favor` counts.');
ok(tidy.includes('**N, NE, S, SW**') && tidy.includes('\n2. **N**') && !tidy.includes('nets') && !tidy.includes('`'), 'clean text');

if (bad) { console.log(`${bad} failed`); process.exit(1); } else { console.log('ok: Astroprisma sheets, market, hangar and rewards'); process.exit(0); }      // the loaded pages keep timers going
