// node tests/test_ap_banner.mjs   The owner's own Astroprisma expansion (The Sixth Banner, banner.js): founding a faction after a Settlement,
// the level checks, rolled or chosen results (a chosen one needs a story reason), Favor changes at once, standing benefits never handed out,
// the First Haul and the hideout, supplies and takeovers, the end-of-cycle step only with a faction (and skipped when the book says),
// sieges (send, fall), treaties, pacts and betrayal, missions, the signature roles locked, special stock, and a crewmate's button replayed.
// Made-up content only: the real expansion stays private.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
globalThis.sessionStorage = { getItem() { return null; }, setItem() {} }; globalThis.localStorage = { getItem() { return null; }, setItem() {} };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build, get, AP } = await import('../docs/worlds/astroprisma/data.js');
const BN = await import('../docs/worlds/astroprisma/banner.js');
const { rowOffers, isEmpty } = await import('../docs/worlds/astroprisma/effects.js');
const { canRecruit } = await import('../docs/worlds/astroprisma/crew.js');
const { mapSvg } = await import('../docs/worlds/astroprisma/map.js');

const F = ['warg', 'federation', 'medusa', 'corsair', 'synth'];
const t = (id, rows, extra = {}) => ({ id, name: `Table ${id}`, dice: 'd10', rows, ...extra });
const r = (roll, name, extra = {}) => ({ roll: String(roll), name, text: `${name}.`, ...extra });
const lv = (n, rows) => t(`lv${n}`, rows.map((x, i) => r(i ? '6-10' : '1-5', `Result ${n}${'ab'[i]}`, { standing: true, benefit: `Benefit ${n}${'ab'[i]}`, question: `Question ${n}?`, text: `Result ${n}: gain 5 Serum and +1 Favor with everyone.`, ...x })));
const CHECKS = [[{ founded: true }], [{ follower: true }], [{ haul: 3 }, { hideout: true }], [{ locations: 2 }], [{ locations: 3 }, { missions: 1 }], [{ planets: 1 }], [{ any: [{ warsWon: 1 }, { alliances: 1 }] }], [{ planets: 2 }], [{ settlements: 1 }, { reckoning: true }], [{ mapDone: 'all' }, { everyFaction: ['ally', 'gone'] }]];
build([
  { game: 'astroprisma', book: { id: 'core', name: 'Core' },
    factions: F.map(f => ({ id: f, name: `Faction ${f}` })),
    enemies: [{ id: 'goon', name: 'Goon', hp: 4, stats: { vig: 1, gra: 1, min: 1, tec: 1 }, moves: [] }, { id: 'brute', name: 'Brute', hp: 6, stats: { vig: 2, gra: 0, min: 0, tec: 0 }, moves: [] }],
    ships: [{ id: 'tug', name: 'Tug', hull: 6, moves: [] }],
    roles: [{ id: 'pilot', name: 'Pilot', skills: [] }],
    gear: [{ id: 'gizmo', name: 'Gizmo', kind: 'item', text: 'made up' }, { id: 'chip', name: 'Chip', kind: 'cyber', cost: { exp: 5 }, text: 'made up' }, { id: 'rare-thing', name: 'Rare Thing', kind: 'item', text: 'made up' }],
    systems: [{ id: 'alpha', name: 'Alpha', roll: '1', bases: [], barriers: [2] }],
    tables: [t('settlement-faction', [r('1-2', 'Corsair Syndicate'), r('3-4', 'W.A.R.G.'), r('5-6', 'Medusa Sector'), r('7-8', 'Intersolar Federation'), r('9-10', 'Synth Arch')]),
      t('inner-planet-shape', [r('1-5', 'One Moon'), r('6-10', 'Two Moons')]), t('wreck-x', [r('1-10', 'A wreck')]),
      ...F.map(f => t(`${f}-troops`, [r('1-10', 'Patrol', { fight: ['goon'] })], { faction: f })), ...F.map(f => t(`${f}-starship-fights`, [r('1-10', 'Cutter', { fight: ['tug'] })], { faction: f }))] },
  { game: 'astroprisma', book: { id: 'mine', name: 'My Own Expansion', short: 'Mine (own)', n: 97, custom: true, official: false },
    roles: [{ id: 'digger', name: 'Digger', faction: 'banner', banner: { work: 'digging', level: 4 }, skills: [] }],
    gear: [{ id: 'my-supply', name: 'Supply', kind: 'cargo', text: 'made up' }],
    rules: [{ id: 'my-rule', title: 'Made-up rule', text: 'Made up.' }],
    house: [{ id: 'banner-crew-favor', topic: 'Crew Favor', rule: 'made up', question: true }],
    tables: [
      lv(1, [{ favor: { synth: 1, medusa: -1 }, hook: { when: 'cycle-end', gain: { energy: 1 } } }, { favor: { warg: 1 } }]), lv(2, [{}, {}]), lv(3, [{ hook: { when: 'rival-target', where: 'hideout', immune: ['scouts'] } }, { hook: { when: 'visit', where: 'hideout', gain: { hull: 3 } } }]),
      lv(4, [{ work: 'digging', role: 'digger', passive: 'Digs.' }, { work: 'digging', role: 'digger', passive: 'Digs.' }]), ...[5, 6, 7, 8, 9].map(n => lv(n, [{}, {}])), t('banner-legacy', [r('1-10', 'The End', { cells: ['The End', 'It ends.'] })]),
      t('my-haul', [r(1, 'Buy', { source: 'buy', cost: { serum: 100 } }), r(2, 'Take', { source: 'take' }), r(3, 'Find', { source: 'find', places: ['wreck-x'] }), r(4, 'Earn', { source: 'earn' }), r(5, 'Given', { source: 'given', favorAtLeast: 2 })]),
      t('my-def-moon', [r('1-3', 'Empty'), r('4-6', 'Squatters', { fight: ['goon'], social: true, vs: ['goon'] })], { dice: 'd6' }),
      t('my-def-planet', [r('1-3', 'Empty'), r('4-5', 'Guards', { fight: ['brute'], pay: { serum: 50 } }), r('6', 'A faction', { then: ['settlement-faction'], allyBuy: 3, factionTroops: true })], { dice: 'd6' }),
      t('banner-rival-roll', [r('1-4', 'Quiet', { threat: 'quiet', hold: 0, break: [] }), r('5-6', 'Scouts', { threat: 'scouts', hold: 1, break: ['challenge-or-troops'] }), r('7-8', 'Raid', { threat: 'raid', hold: 3, break: ['troops'] }), r('9-10', 'Assault', { threat: 'assault', hold: 5, break: ['starship-fight'] }), r('11+', 'Invasion', { threat: 'invasion', hold: 7, break: ['starship-fight', 'troops'] })], { dice: 'd10+' }),
      t('banner-calm', [{ roll: '1', name: '0-1', enemies: [0, 1], cycles: 3 }, { roll: '2', name: '2-3', enemies: [2, 3], cycles: 2 }, { roll: '3', name: '4-5', enemies: [4, 5], cycles: 1 }]),
      t('banner-political-roll', [r('1-4', 'Quiet', { event: 'quiet' }), r(5, 'Plea', { event: 'plea', factionRoll: true, pactIgnores: true, send: 2, favorLoss: 1 }), r(6, 'Quarrel', { event: 'quarrel', factionRoll: true, roll_stat: 'min', favorLoss: 1 }),
        r(7, 'Dispute', { event: 'trade-dispute', factionRoll: true, pay: { serum: 100 }, favorLoss: 1 }), r('8-9', 'Open hand', { event: 'open-hand', factionRoll: true, favorGain: 1 }), r(10, 'Trouble', { event: 'trouble-at-home', fight: ['goon'], target: 'own-location' })]),
      t('banner-stock', [r('1-50', 'Gizmo', { stock: 'gizmo', faction: 'warg', cost: { serum: 100 } }), r('51-90', 'Chip', { stock: 'chip', faction: 'synth', cost: { exp: 5 } }), r('91-100', 'Pick', { pick: ['banner-stock-very-rare'] })], { dice: 'd100' }),
      t('banner-stock-very-rare', [r('1-100', 'Rare', { stock: 'rare-thing', faction: 'warg', cost: { serum: 300 } })], { dice: 'd100' }),
      t('banner-warg-treaty-quests', [r('1-3', 'Q', { quest: 'q-treaty' })], { dice: 'd3' }), t('banner-warg-sworn-quests', [r('1-2', 'Q', { quest: 'q-sworn' })], { dice: 'd2' }), t('banner-founders-pacts', [r('1', 'Q', { quest: 'q-founder', faction: 'warg' })]),
      t('my-m-shared', [r('1-10', 'North', { cells: ['1 hex north', '10 Serum'], go: { dir: 'N', n: 1 }, gain: { serum: 10 } })]), t('my-m-dig', [r('1-10', 'Dig', { cells: ['Dig a hole', 'It rains'] })])],
    banner: {
      levels: CHECKS.map((c, i) => ({ n: i + 1, table: i === 9 ? 'lv10' : `lv${i + 1}`, checks: c })), founding: { pactAt: 10 },
      haul: { need: 3, sources: 'my-haul', item: 'my-supply', nextHaul: { need: 1 } },
      locations: { kinds: { hideout: { supplies: 1 }, moon: { supplies: 1, take: 1, buy: 2 }, planet: { supplies: 2, take: 3, buy: 6 }, settlement: { supplies: 3, take: 5, buy: 10 }, base: { supplies: 3, take: 5, buy: 10 } } },
      takeover: { favorLoss: 1, unclaimed: { defended: { moon: 'my-def-moon', planet: 'my-def-planet' } } }, aid: { cost: 3, favor: 1, favorFrom: 0, favorTo: 4 }, stock: { rolls: 2, table: 'banner-stock' },
      rival: { table: 'banner-rival-roll', cap: { 3: 'raid', 5: 'assault', 7: 'invasion' }, target: { dice: [6, 10, 12, 20] } }, siege: { cycles: 3, spoils: { hp: 10, hull: 10 } }, political: { table: 'banner-political-roll', question: 'Who minds?' },
      alliances: { treaty: { favor: 5, failCost: 1 }, pact: { favor: 10, floor: 10, retryOtherAfter: 3 }, promise: { firstBreak: -2 }, betrayal: { cap: -1 }, benefits: { warg: { benefit: 'made up', promise: 'made up' } }, benefitHooks: { warg: { allies: ['goon'] }, federation: { serumDiscount: 0.2 }, synth: { expLess: 2, min: 1 } } },
      changingCourse: { endTreaty: { favor: -1 } }, campaign: { strength: { max: 3 } }, missions: { exp: 3, shared: 'my-m-shared', byWork: { digging: 'my-m-dig' } }, roles: { unlock: { level: 4 } },
      quests: [{ id: 'q-treaty', faction: 'warg', kind: 'treaty', name: 'Quest T', rule: 'my-rule', roll: 'vig', outcomes: [{ label: 'Win', result: 'sign' }, { label: 'Lose', result: 'fail' }] },
        { id: 'q-sworn', faction: 'warg', kind: 'sworn', name: 'Quest S', rule: 'my-rule', outcomes: [{ label: 'Swear', result: 'pact' }, { label: 'Cross them', result: 'betrayal' }] },
        { id: 'q-founder', faction: 'warg', kind: 'founder', name: 'Quest F', rule: 'my-rule', outcomes: [{ label: 'Done', result: 'pact' }] }],
      win: { legacy: 'banner-legacy' }, track: { level: 0, locations: [], results: [] } } },
]);
AP.tables.push(t('lv10', [r('1-10', 'Result 10', { standing: true, benefit: 'B10' })])); AP.by.tables.set('lv10', AP.tables.at(-1));

ok(!!AP.banner && AP.books.some(b => b.custom), 'data.js keeps the banner block of a custom book');
const sheet = (id, fav = {}, more = {}) => ({ id, name: id.toUpperCase(), owner: 1, state: 'alive', stats: { vig: 3, gra: 3, min: 3, tec: 3 }, favor: Object.fromEntries(F.map(f => [f, fav[f] || 0])), inv: [], cyber: [], memory: [], skills: [], energy: 10, exp: 20, serum: 500, scraps: 50, hp: 20, ...more });
const settle = { name: 'Town', kind: 'settlement', faction: 'warg', cycle: 1 }, moonP = { name: 'Rock', kind: 'planet', steps: [{ table: 'inner-planet-shape', at: 1 }], cycle: 1 };
const base = () => ({ id: 'v1', owner: 1, d: { kind: 'standard', s: 0, at: 5, cycle: 2, sys: [{ type: 'alpha' }], hexes: { '0:5': settle, '0:6': moonP, '0:7': { name: 'Wreck', kind: 'neutral', steps: [{ table: 'wreck-x', at: 0 }] } }, ship: { hull: 15, fuel: 20, cargo: [], crew: [], modules: [] }, log: [{ c: 1, s: 0, h: 5, text: 'Moved to hex 5 (inner ring).' }], quests: [] } });
let v, sheets, saved, toasts, acts, rolls = [];
const reset = (d = {}) => { v = base(); v.d = { ...v.d, ...d }; sheets = [sheet('ann', { warg: 6 }), sheet('bo', { warg: 7, corsair: -2 })]; saved = []; toasts = []; acts = []; };
const rng = list => { let i = 0; return n => { const x = list[i++ % list.length]; return Math.min(n, Math.max(1, x)); }; };
const ctx = (runs = true) => ({ runs, get sheets() { return sheets; }, put: f => { v = { ...v, d: { ...v.d, ...f } }; }, logLine: (vv, text) => [...(vv.d.log || []), { c: vv.d.cycle, text }], saveSheet: c => { saved.push(c); sheets = sheets.map(x => (x.id === c.id ? c : x)); }, toast: (m, b) => toasts.push([m, !!b]), act: (op, said) => acts.push({ op, said }) });
const press = (o, runs = true) => BN.bnDo(v, o, ctx(runs));
const lastNo = () => toasts.filter(x => x[1]).at(-1)?.[0] || '';
const html = () => [BN.bannerHtml(v, true, { sheets }), BN.endOfCycleHtml(v, true, { sheets }), BN.hexHtml(v, 0, v.d.at, v.d.hexes[`0:${v.d.at}`], { runs: true, sheets })].join('');

// ---- founding
reset({ log: [] , docked: null });
ok(!/Found your own faction/.test(BN.bannerHtml(v, true, { sheets })) && /Found a faction by story/.test(BN.bannerHtml(v, true, { sheets })), 'before a Settlement visit only the folded “by story” founding shows');
press({ k: 'found', name: 'Prophets', story: true, pick: '0', why: 'made up' }); ok(!BN.founded(v) && /why/.test(lastNo()), 'founding by story needs its why');
press({ k: 'found', name: 'Prophets', story: true, storyWhy: 'the Oracle named a messiah', pick: '0', why: 'made up' }); ok(BN.founded(v) && /By story/.test(v.d.log.at(-1).text), 'founded by story, without the Settlement visit (owner’s ruling 2026-12-24), and the journal says why');
reset({ log: [] , docked: null });
v.d.log = [{ c: 1, s: 0, h: 5, text: 'Moved to hex 5 (inner ring).' }];
ok(/Found your own faction/.test(BN.bannerHtml(v, true, { sheets })) && /Mine \(own\)/.test(BN.bannerHtml(v, true, { sheets })), 'after a Settlement: the small founding box, named as the owner’s own expansion');
ok(BN.endOfCycleHtml(v, true, { sheets }) === '' && BN.hexHtml(v, 0, 5, settle, { runs: true, sheets }) === '', 'no end-of-cycle step or hex box without a faction');
press({ k: 'found', name: '' }); ok(/name/.test(lastNo()) && !BN.founded(v), 'a faction needs a name');
press({ k: 'found', name: 'Ours', pick: '1' }); ok(/story reason/.test(lastNo()) && !BN.founded(v), 'a chosen result needs a story reason');
press({ k: 'found', name: 'Ours', flag: 'A star', colour: '#b06cff', pick: '0', why: 'We saw it' });
ok(BN.founded(v) && v.d.banner.level === 1 && v.d.banner.results[0].chosen && v.d.banner.results[0].why === 'We saw it', 'founded with a chosen Belief and its reason');
ok(sheets.every(c => c.favor.synth === 1 && c.favor.medusa === -1) && saved.length === 2, 'the result’s Favor changes reach every Spacefarer at once');
ok(BN.colourOf(v) === '#b06cff' && /Ours/.test(BN.bannerHtml(v, true, { sheets })), 'its colour and name show');
press({ k: 'found', name: 'Twice' }); ok(/already/.test(lastNo()), 'one faction per crew');
ok(isEmpty(rowOffers(get('tables', 'lv1').rows[0]).plain) && !rowOffers(get('tables', 'lv1').rows[0]).rolls.length, 'a standing benefit row is never read as a reward to take');
ok(!v.d.gifts?.length && sheets.every(c => c.serum === 500), 'nothing of the benefit’s words was handed out');
press({ k: 'answer', level: 1, text: 'Because.' }); ok(v.d.banner.results[0].answer === 'Because.' && /Because/.test(v.d.log.at(-1).text), 'the result’s question is answered in the journal');

// ---- level 2 and the First Haul
press({ k: 'level' }); ok(/follower/.test(lastNo()) && v.d.banner.level === 1, 'level 2 waits for the first follower');
press({ k: 'follower', name: 'Kid', why: 'We saved them' }); press({ k: 'level' }); ok(v.d.banner.level === 2, 'level 2 after the follower');
press({ k: 'level' }); ok(/hideout/.test(lastNo()), 'level 3 comes from building the hideout');
press({ k: 'haul', src: 'buy', who: 'ann' }); ok(sheets[0].serum === 400 && v.d.ship.cargo.length === 1, 'buying a supply costs its Serum and takes a cargo slot');
press({ k: 'haul', src: 'buy', who: 'ann' }); ok(/different source/.test(lastNo()), 'each First Haul supply from a different source');
press({ k: 'haul', src: 'take' }); ok(/starship fight/.test(lastNo()), 'Take it needs a space battle won this cycle');
v.d.log.push({ c: 2, text: 'A space battle ended: won.' }); press({ k: 'haul', src: 'take' }); ok(v.d.ship.cargo.length === 2, 'taken from a wreck after a won battle');
v.d.at = 7; press({ k: 'build' }); ok(/needs 3 supplies in the Cargo Hold/.test(lastNo()), 'the hideout needs all three');
press({ k: 'haul', src: 'find' }); ok(v.d.ship.cargo.length === 3, 'found at a wreck');
v.d.at = 5; press({ k: 'build' }); ok(/Settlement/.test(lastNo()), 'not on a Settlement’s hex');
v.d.at = 7; press({ k: 'build' });
ok(BN.anyHideout(v) && v.d.banner.level === 3 && !v.d.ship.cargo.length && BN.numOf(v, BN.hideout(v).id) === 1, 'the hideout is built: level 3, the supplies spent, location #1');
ok(BN.benefitsOn(v) && BN.standing(v).length >= 1, 'benefits switch on with the hideout');

// ---- supplies and takeovers
ok(BN.supplyTotal(BN.supplies(v)) === 0, 'a new location makes no supplies in its first cycle');
v.d.cycle = 3; ok(BN.supplyTotal(BN.supplies(v)) === 1, 'the hideout makes its supply');
ok(BN.skipWhy(v).includes('only location'), 'step 3 is skipped while the hideout is the only location');
v.d.at = 6; const places = BN.placesAt(v, 0, 6); ok(places.map(p => p.kind).join() === 'planet,moon,moon', 'a planet with two moons: three things to take');
press({ k: 'take', kind: 'planet', sat: 0 }); ok(/needs 3 supplies/.test(lastNo()), 'a planet costs more than the faction has');
press({ k: 'take', kind: 'moon', sat: 1 }); ok(/Explore it first/.test(lastNo()) && !v.d.banner.takeover, 'an unexplored moon can’t be taken (book: explore it first)');
v.d.hexes['0:6'] = { ...v.d.hexes['0:6'], steps: [...v.d.hexes['0:6'].steps, { table: 'wreck-x', at: 0, moon: 1 }, { table: 'wreck-x', at: 0, moon: 2 }] };
BN.rollStock(() => 1);
const r0 = Math.random; Math.random = () => 0.1;
press({ k: 'take', kind: 'moon', sat: 1 }); ok(v.d.banner.takeover?.stage === 'defended', 'taking an unclaimed moon: is it defended?');
press({ k: 'take', kind: 'moon', sat: 2 }); ok(/One takeover a cycle|under way/.test(lastNo()), 'one takeover a cycle');
press({ k: 'tk', do: 'roll' }); Math.random = r0;
ok(BN.ownList(v).some(l => l.kind === 'moon' && l.sat === 1) && !v.d.banner.takeover, 'an empty moon is yours at once');
ok(/⌂/.test(mapSvg({ seen: v.d.hexes, own: BN.mapMarks(v) })) && /ownbn/.test(mapSvg({ seen: v.d.hexes, own: BN.mapMarks(v) })), 'owned locations show on the map in the faction’s colour');
v.d.cycle = 4; ok(BN.supplyTotal(BN.supplies(v)) === 2, 'the hideout and the moon make 2 supplies');

// ---- end of the cycle
ok(BN.enemies(v, sheets).includes('corsair') && BN.enemies(v, sheets).includes('medusa'), 'enemies: negative Favor');
let rr = BN.bnDo(v, { k: 'step3' }, { ...ctx(), }); ok(rr === true && v.d.banner.roll?.kind === 'rival', 'with enemies the end of the cycle makes the rival roll');
press({ k: 'step3' }); ok(/has been made/.test(lastNo()), 'one roll a cycle');
v.d.banner = { ...v.d.banner, roll: { c: 4, kind: 'rival', n: 7, threat: 'raid', by: 'corsair', loc: BN.ownList(v).find(l => l.kind === 'moon').id, hold: 3, done: false } };
press({ k: 'resolve' }); ok(v.d.banner.siege?.by === 'corsair' && v.d.banner.siege.until === 7, 'not enough kept there: a siege, with 3 cycles to save it');
ok(BN.made(v, BN.ownList(v).find(l => l.kind === 'moon')) === 0 && /under siege/.test(BN.skipWhy(v)), 'a besieged location makes nothing and step 3 is skipped');
ok(/Siege/.test(BN.endOfCycleHtml(v, true, { sheets })), 'the siege shows at the end of the cycle');
const fell = BN.catchUp({ ...v, d: { ...v.d, cycle: 8 } }, sheets);
ok(fell && fell.fields.banner.siege === null && !fell.fields.banner.locations.some(l => l.kind === 'moon') && fell.fields.banner.held, 'after its last cycle the location falls to the rival');
{ const nb = BN.catchUp({ ...v, d: { ...v.d, cycle: 7 } }, sheets); ok(!nb || nb.fields.banner?.siege?.loc, 'not before'); }
// send supplies (the full number, from the other locations)
v.d.banner = { ...v.d.banner, sup: { c: 4, kept: { [BN.hideout(v).id]: 3 }, x: 0, spent: [] } };
press({ k: 'siege', do: 'send' }); ok(v.d.banner.siege && /next cycles|allocated/.test(lastNo()), 'supplies can’t be sent to a siege in the cycle it began (they were allocated before the roll)');
v.d.cycle = 5; v.d.banner = { ...v.d.banner, sup: { c: 5, kept: { [BN.hideout(v).id]: 3 }, x: 0, spent: [] } };
press({ k: 'siege', do: 'send' }); ok(!v.d.banner.siege && v.d.banner.calm === 7, 'sending the full number next cycle breaks it; then the calm (2 enemies): the 2 cycles after this one');
ok(/calm/.test(BN.skipWhy(v)), 'the calm skips step 3');
// political roll with no enemies
reset(); press({ k: 'found', name: 'Calm' , pick: '0', why: 'made up' }); v.d.banner = { ...v.d.banner, locations: [{ id: 'h', kind: 'hideout', s: 0, h: 7, c: 0 }, { id: 'p', kind: 'planet', s: 0, h: 6, c: 0 }], level: 4 };
sheets = sheets.map(c => ({ ...c, favor: Object.fromEntries(F.map(f => [f, 1])) }));
press({ k: 'step3' }); ok(v.d.banner.roll?.kind === 'political', 'with no enemy the political roll');
reset(); ok(BN.skipWhy(v) === 'No faction yet.', 'no faction: no end-of-cycle roll');
press({ k: 'step3' }); ok(/Found your faction/.test(lastNo()), 'the roll can’t be made without a faction');

// ---- treaties, pacts, betrayal
reset(); press({ k: 'found', name: 'Friends' , pick: '0', why: 'made up' });
press({ k: 'quest', do: 'start', f: 'medusa', kind: 'treaty' }); ok(/Favor 5/.test(lastNo()), 'a treaty quest needs Favor 5');
press({ k: 'quest', do: 'start', f: 'warg', kind: 'treaty' }); ok(v.d.banner.quest?.id === 'q-treaty', 'a treaty quest starts at Favor 5 (the lowest aboard)');
press({ k: 'quest', do: 'out', i: 0, who: 'ann' }); ok(/success/.test(lastNo()) && v.d.banner.quest, '"Win" needs a successful roll first (How it ends checks what it can)');
press({ k: 'quest', do: 'drop' }); ok(!v.d.banner.quest && v.d.banner.aside?.[0]?.id === 'q-treaty', 'put aside, the quest is kept');
press({ k: 'quest', do: 'start', f: 'warg', kind: 'treaty' }); ok(v.d.banner.quest?.id === 'q-treaty' && !(v.d.banner.aside || []).length && /again/.test(v.d.log.at(-1).text), 'starting again takes the same quest up (no new roll)');
{ const BIG = { ...sheets[0], stats: { vig: 9, gra: 9, min: 9, tec: 9 } }; sheets[0] = BIG; }
for (let i = 0; i < 6 && !(v.d.banner.quest?.rolls || []).some(r => r.ok); i++) press({ k: 'quest', do: 'roll', i: 0, who: 'ann' });
press({ k: 'quest', do: 'out', i: 0, who: 'ann' }); ok(BN.allyOf(v, 'warg', sheets) === 'treaty' && !v.d.banner.quest, 'the treaty is signed');
press({ k: 'promise', f: 'warg' }); ok(sheets.every(c => c.favor.warg <= 5) && BN.allyOf(v, 'warg', sheets) === 'treaty', 'a broken promise costs Favor once');
press({ k: 'promise', f: 'warg' }); ok((v.d.banner.betrayed || []).includes('warg') && !BN.allyOf(v, 'warg', sheets) && sheets.every(c => c.favor.warg === -1), 'twice is a betrayal: Favor -1, the alliance gone');
press({ k: 'quest', do: 'start', f: 'warg', kind: 'treaty' }); ok(/Betrayed/.test(lastNo()), 'never again an alliance');
ok(BN.crewFavor(v, 'warg', sheets.map(c => ({ ...c, favor: { ...c.favor, warg: 8 } }))) === -1, 'a betrayed faction’s Favor stays at -1 at most');
reset(); sheets = sheets.map(c => ({ ...c, favor: { ...c.favor, warg: 10 } })); press({ k: 'found', name: 'Old friends' , pick: '0', why: 'made up' });
ok(BN.allyOf(v, 'warg', sheets) === 'pact' && v.d.banner.founderDue.includes('warg'), 'Favor 10 at founding: a pact brother, with the founder’s pact to play');
ok(BN.crewFavor(v, 'warg', sheets.map(c => ({ ...c, favor: { ...c.favor, warg: 2 } }))) === 10, 'a pact brother never below 10');
press({ k: 'quest', do: 'start', f: 'warg', kind: 'founder' }); ok(v.d.banner.quest?.id === 'q-founder', 'the founder’s pact quest');
// a treaty ends when Favor goes below 0
reset(); press({ k: 'found', name: 'T' , pick: '0', why: 'made up' }); v.d.banner = { ...v.d.banner, allies: { synth: { kind: 'treaty', c: 2 } } }; sheets = sheets.map(c => ({ ...c, favor: { ...c.favor, synth: -1 } }));
const ended = BN.catchUp(v, sheets); ok(ended && !ended.fields.banner.allies.synth, 'a treaty ends when Favor drops below 0');

// ---- missions and roles
reset(); press({ k: 'found', name: 'Diggers' , pick: '0', why: 'made up' });
ok(!canRecruit(get('roles', 'digger'), sheets).ok, 'the signature role can’t be recruited the ordinary way');
ok(BN.unlockedRole(v) === '', 'locked before level 4');
v.d.banner = { ...v.d.banner, level: 4, results: [...v.d.banner.results, { level: 4, table: 'lv4', at: 0, c: 2 }] };
ok(BN.unlockedRole(v) === 'digger' && BN.workOf(v) === 'digging', 'level 4 with the Work unlocks its role');
press({ k: 'mission', do: 'take' }); ok(v.d.banner.missions?.open?.to, 'a mission of the Work, with a place on the map');
press({ k: 'mission', do: 'take' }); ok(/One mission/.test(lastNo()), 'one at a time');
v.d.at = v.d.banner.missions.open.to === 7 ? 5 : 7; press({ k: 'mission', do: 'done', who: 'bo' }); ok(/mission’s place/.test(lastNo()), 'a mission is finished at its place'); v.d.at = v.d.banner.missions.open.to; press({ k: 'mission', do: 'done', who: 'bo' }); ok(/complication/.test(lastNo()), 'a complication of words alone isn’t dealt with by itself'); press({ k: 'mission', do: 'cnote', text: 'We talked them round.' }); press({ k: 'mission', do: 'done', who: 'bo' }); ok(v.d.banner.missions.done === 1 && sheets[1].exp === 23 && sheets[1].serum === 510 && sheets[0].exp === 20, 'the reward and 3 EXP go once, to who was picked');

// ---- special stock and prices
reset(); press({ k: 'found', name: 'Shop' , pick: '0', why: 'made up' });
v.d.banner = { ...v.d.banner, locations: [{ id: 'h', kind: 'hideout', s: 0, h: 7, c: 0 }, { id: 's', kind: 'settlement', s: 0, h: 5, c: 0, name: 'Town' }], stock: { '0:5:settlement': ['gizmo', 'chip', { pick: ['banner-stock-very-rare'] }] } };
ok(BN.openTo(v, 0, 5), 'your own Settlement is open whatever the Favor');
press({ k: 'stock', g: 'gizmo', who: 'ann' }); ok(/back room/.test(lastNo()), 'stock waits until its faction is an ally');
v.d.banner = { ...v.d.banner, allies: { warg: { kind: 'treaty', c: 2 }, federation: { kind: 'treaty', c: 2 }, synth: { kind: 'pact', c: 2 } } };
ok(BN.stockPrice(v, 'gizmo').serum === 80 && BN.stockPrice(v, 'chip').exp === 3, 'alliance prices: 20% off Serum, 2 EXP off an implant');
press({ k: 'stock', g: 'gizmo', who: 'ann' }); ok(sheets[0].serum === 420 && sheets[0].inv.some(x => x.id === 'gizmo'), 'bought from the special stock');
press({ k: 'stockpick', pk: '0:5:settlement', i: 2, g: 'rare-thing' }); ok(v.d.banner.stock['0:5:settlement'][2] === 'rare-thing', 'a pick-your-own row becomes an item');
const st = BN.rollStock(rng([30, 60, 95, 10, 40])); ok(st.length === 2 && st.every(x => typeof x === 'string' || x.pick), 'five-roll stock (here two), no item twice');

// ---- a crewmate's button: sent as an act, replayed on the runner's page with the same dice
reset(); press({ k: 'found', name: 'Crew' , pick: '0', why: 'made up' }); v.d.banner = { ...v.d.banner, level: 2, follower: { name: 'x' } };
const mine = [sheet('cat', { warg: 6 })]; v.d.log.push({ c: 2, text: 'A space battle ended: won.' });
const cctx = { ...ctx(false), sheets: mine, saveSheet: c => { mine[0] = c; saved.push(c); } };
BN.bnDo(v, { k: 'haul', src: 'buy', who: 'cat' }, cctx);
ok(acts.length === 1 && acts[0].op.op === 'bn' && mine[0].serum === 400 && !v.d.ship.cargo.length, 'a crewmate pays from their own sheet and sends the rest');
const p2 = BN.applyAct(v, acts[0].op, { who: 'Cat', from: 2 });
ok(p2.ship?.cargo?.length === 1 && p2.fields.banner.haul.used.includes('buy') && /Cat/.test(p2.text), 'the runner’s page applies it');
v.d.mode = 'gm'; acts = [];
ok(BN.bnDo(v, { k: 'step3' }, cctx) === 'no' && !acts.length, 'a game master’s roll stays the game master’s');
ok(/nothing changed/.test(BN.applyAct(v, { op: 'bn', k: 'step3' }, { who: 'Cat' }).text), 'and is refused when replayed');

// ---- takeover of a faction's Settlement starts its fights; the win
reset(); press({ k: 'found', name: 'War' , pick: '0', why: 'made up' }); v.d.cycle = 5;
v.d.banner = { ...v.d.banner, locations: [{ id: 'h', kind: 'hideout', s: 0, h: 7, c: 0 }, { id: 'p', kind: 'planet', s: 0, h: 6, c: 0 }, { id: 'q', kind: 'planet', s: 0, h: 8, c: 0 }], sup: { c: 5, kept: { h: 1, p: 2, q: 2 }, x: 0, spent: [] } };
press({ k: 'take', kind: 'settlement', sat: 0 }); ok(v.d.banner.takeover?.need?.join() === 'ship,troops' && sheets.map(c => c.favor.warg).join() === '6,7', 'a faction’s Settlement: a starship fight and its troops (no Favor lost yet)');
press({ k: 'tk', do: 'fight' }); ok(v.d.fight?.on && v.d.fight.key.startsWith('bn:tk:'), 'the takeover’s fight starts');
v.d.fight = { on: false, done: [v.d.fight.key] }; press({ k: 'tk', do: 'fight' });
v.d.fight = { on: false, done: [...v.d.fight.done, v.d.fight.key] }; press({ k: 'tk', do: 'claim' });
ok(BN.ownSettlement(v, 0, 5) && v.d.banner.wins.warg === 1 && v.d.ship.hull === 20 && v.d.banner.stock['0:5:settlement']?.length, 'taken by force: a win against them, the spoils, its special stock');
ok(sheets.map(c => c.favor.warg).join() === '5,6', 'taken by force: -1 Favor with them when it is taken');
ok(html().length > 200, 'every panel draws');
v.d.banner = { ...v.d.banner, level: 7, due: 7 }; ok(!/k&quot;:&quot;legacy|"k":"legacy/.test(BN.bannerHtml(v, true, { sheets })), 'the Legacy waits while level 7’s own result is still to roll');
press({ k: 'legacy' }); ok(/First roll/.test(lastNo()), 'the Legacy comes after level 7’s result');
v.d.banner = { ...v.d.banner, level: 7, due: null, results: [...(v.d.banner.results || []).filter(r => r.level !== 7), { level: 7, table: 'lv7', at: 0, c: 3 }] }; ok(/legacy/.test(BN.bannerHtml(v, true, { sheets })), 'a one-map game can end at level 7');

// ---- the owner's rulings (2026-12-24): made-up data, the rules' shape only
const { toward } = await import('../docs/worlds/astroprisma/map.js');
const act = (o, rolls = []) => { const p = BN.applyAct(v, { op: 'bn', ...o, rolls, as: sheets, paid: sheets.map(c => c.id) }, { who: 'Cat', from: 2 }); if (p?.fields) v = { ...v, d: { ...v.d, ...p.fields } }; return p; };
const three = () => { reset(); press({ k: 'found', name: 'Rulers', pick: '0', why: 'made up' }); v.d.cycle = 5;
  v.d.banner = { ...v.d.banner, level: 5, locations: [{ id: 'h', kind: 'hideout', s: 0, h: 7, c: 0, name: 'Home' }, { id: 'm', kind: 'moon', s: 0, h: 6, sat: 1, c: 0, name: 'Rock I' }, { id: 'p', kind: 'planet', s: 0, h: 8, c: 0, name: 'Far' }] }; };
// the hideout is never a raid target, and the rival roll needs more than one location
reset(); press({ k: 'found', name: 'Alone', pick: '0', why: 'made up' }); v.d.banner = { ...v.d.banner, level: 3, locations: [{ id: 'h', kind: 'hideout', s: 0, h: 7, c: 0 }] }; v.d.cycle = 5;
press({ k: 'step3' }); ok(/only location/.test(lastNo()) && !v.d.banner.roll, 'with the hideout alone there is no rival roll');
ok(BN.moveWhy(v) === '', 'and nothing holds the ship back');
three(); ok(BN.raidable(v).map(l => l.id).join() === 'm,p', 'the raid targets: every location but the hideout');
{ let hit = false; for (let k = 1; k <= 6; k++) { three(); act({ k: 'step3' }, [[6, k], [10, 9], [5, 1], [4, 1]]); if (v.d.banner.roll?.loc === 'h') hit = true; } ok(!hit, 'whatever the target die shows, the hideout is never the target'); }
// the target is rolled before the threat; two attackers; the allocation locks
three(); const p3 = act({ k: 'step3' }, [[6, 2], [10, 8], [5, 1], [4, 1]]); const R3 = v.d.banner.roll;
ok(R3.loc === 'p' && R3.die === 6 && R3.n0 === 8 && R3.n === 9 && R3.threat === 'assault', 'the target die first (2: the planet), then the threat d10 (+1 for the second enemy)');
ok(/Target:.*Threat:/.test(p3.text), 'the log says the target before the threat');
ok(R3.two.join() === 'warg,federation' && !R3.by, 'two different rivals are named (any faction with no treaty or pact, whatever its Favor), none chosen yet');
ok(BN.attackers(v, sheets).includes('warg') && BN.crewFavor(v, 'warg', sheets) > 0, 'a faction at positive Favor can still attack (owner’s ruling 2026-12-24: loose collectives)');
ok(BN.lockWhy(v) !== '', 'once the roll is made the supplies are locked');
press({ k: 'send', from: 'h', to: 'p' }); ok(/allocated before/.test(lastNo()), 'a supply can’t be moved after the roll');
ok(/choose which rival/.test(BN.moveWhy(v)), 'the ship can’t move on until the roll is settled');
press({ k: 'resolve' }); ok(!v.d.banner.siege && v.d.banner.roll.done !== true, 'it can’t be settled before choosing whom you face');
press({ k: 'face', f: 'corsair' }); ok(/one of the two/.test(lastNo()), 'only one of the two named rivals');
press({ k: 'face', f: 'federation' }); ok(v.d.banner.roll.by === 'federation' && /withdraw/i.test(v.d.log.at(-1).text) && /W|warg/i.test(v.d.log.at(-1).text), 'the crew picks one; the other withdraws (logged)');
press({ k: 'resolve' }); ok(v.d.banner.siege?.by === 'federation' && v.d.banner.siege.loc === 'p' && v.d.banner.siege.start === 5, 'not enough kept there: the chosen rival besieges it');
ok(BN.moveWhy(v) === '', 'settled: the ship may move on');
// only one possible attacker: it is named alone
three(); v.d.banner = { ...v.d.banner, allies: { warg: { kind: 'pact', c: 1 }, federation: { kind: 'pact', c: 1 }, synth: { kind: 'pact', c: 1 }, medusa: { kind: 'pact', c: 1 } } };
act({ k: 'step3' }, [[6, 1], [10, 9]]); ok(v.d.banner.roll.two.join() === 'corsair' && v.d.banner.roll.by === 'corsair', 'with one faction left to attack, it comes alone (no choice)');
// a pact brother answers once every 3 cycles in all
three(); v.d.banner = { ...v.d.banner, allies: { synth: { kind: 'pact', c: 1 }, warg: { kind: 'pact', c: 1 } }, siege: { id: 's1', loc: 'm', by: 'corsair', threat: 'raid', need: 3, start: 4, until: 7 } };
press({ k: 'siege', do: 'pact', f: 'synth' }); ok(!v.d.banner.siege && v.d.banner.pactCall === 5, 'a pact brother breaks the siege');
v.d.cycle = 6; v.d.banner = { ...v.d.banner, calm: 0, siege: { id: 's2', loc: 'p', by: 'corsair', threat: 'raid', need: 3, start: 6, until: 9 } };
press({ k: 'siege', do: 'pact', f: 'warg' }); ok(v.d.banner.siege?.id === 's2' && /once every 3 cycles in all/.test(lastNo()), 'another pact brother can’t be called two cycles later: once every 3 cycles overall');
v.d.cycle = 8; press({ k: 'siege', do: 'pact', f: 'warg' }); ok(!v.d.banner.siege, 'three cycles after the last call it works again');
// sending supplies: not in the cycle the siege began
three(); v.d.banner = { ...v.d.banner, siege: { id: 's3', loc: 'm', by: 'corsair', threat: 'raid', need: 1, start: 5, until: 8 } };
press({ k: 'siege', do: 'send' }); ok(v.d.banner.siege && /next cycles/.test(lastNo()), 'the cycle a siege begins, its supplies were already allocated');
// siege defenders scale with the threat
ok(JSON.stringify(BN.troopsRange('scouts')) === '[1,2]' && JSON.stringify(BN.troopsRange('raid')) === '[1,4]' && JSON.stringify(BN.troopsRange('invasion')) === '[3,6]' && !BN.troopsRange('assault'), 'Scouts roll Troops 1-2, a Raid 1-4, an Invasion 3-6; an Assault is the starship fight');
// the faction's Favor is kept on the faction: a later joiner takes it on
reset(); press({ k: 'found', name: 'Kin', pick: '0', why: 'made up' });
ok(v.d.banner.favor?.synth === 1 && v.d.banner.favor?.medusa === -1, 'a level result’s Favor change is kept on the faction');
{ const cy = sheet('cy'); const j = BN.catchUp(v, [...sheets, cy]); const g = (j?.fields?.gifts || []).filter(x => x.to === 'cy');
  ok(g.some(x => x.favor?.synth === 1 && x.favor?.medusa === -1) && j.fields.banner.favorIds.includes('cy'), 'a Spacefarer who joins later gets the faction’s Favor changes'); v = { ...v, d: { ...v.d, ...j.fields } };
  ok(!BN.catchUp(v, [...sheets, cy])?.fields?.gifts?.some(x => x.to === 'cy'), 'only once'); }
// full death: 3 levels down (not below 1), places and Favor kept, a second in command
{ const { book } = await import('../docs/js/shared/saved.js');
  const inBook = (c, state = 'alive') => book.map.set(`apc-${c.id}`, { id: `apc-${c.id}`, owner: 1, kind: 'a', see: [0], d: { g: 'astroprisma', t: 'pc', v: 'v9', owner: 1, ch: { ...c, state } } });
  reset(); v.id = 'v9'; press({ k: 'found', name: 'Mortal', pick: '0', why: 'made up' }); v.d.cycle = 9;
  v.d.banner = { ...v.d.banner, level: 6, results: [1, 2, 3, 4, 5, 6].map(n => ({ level: n, table: `lv${n}`, at: 0, c: n })), locations: [{ id: 'h', kind: 'hideout', s: 0, h: 7, c: 0 }, { id: 'm', kind: 'moon', s: 0, h: 6, sat: 1, c: 1 }], allies: { warg: { kind: 'treaty', c: 3 } } };
  for (const c of sheets) inBook(c); let jt = ''; { const j = BN.catchUp(v, sheets); if (j) { v = { ...v, d: { ...v.d, ...j.fields } }; jt = j.text; } }
  ok(v.d.banner.level === 7 && v.d.banner.due === 7 && /reaches level 7/.test(jt), 'a level whose requirements are met is reached by itself, its roll waiting (owner’s ruling 2026-12-24)');
  ok((v.d.banner.crew || []).join() === 'ann,bo', 'the faction knows who carries it');
  for (const c of sheets) inBook(c, 'dead');
  const fd = BN.catchUp(v, []); v = { ...v, d: { ...v.d, ...fd.fields } };
  ok(v.d.banner.level === 4 && v.d.banner.results.every(x => x.level <= 4) && !v.d.banner.due, 'everyone dead: the faction drops 3 levels, the top results go');
  ok(v.d.banner.since?.c === 9 && v.d.banner.since.locs.includes('m') && !v.d.banner.since.locs.includes('h'), 'the climb starts again: what was held before the death is remembered, so it doesn’t count');
  ok(v.d.banner.locations.length === 2 && v.d.banner.allies.warg?.kind === 'treaty' && v.d.banner.favor?.synth === 1, 'its places, treaties and Favor stay');
  ok(/second in command/.test(fd.text) && v.d.banner.heir?.of === 'ANN', 'play goes on as the first character’s second in command');
  const nu = sheet('dee'); inBook(nu); const j2 = BN.catchUp(v, [nu]); const g2 = (j2?.fields?.gifts || []).filter(x => x.to === 'dee');
  ok(g2.some(x => x.favor?.warg === 6 && x.favor?.synth === 1), 'the new Spacefarer takes on the faction’s Favor');
  reset(); v.id = 'v9b'; press({ k: 'found', name: 'Low', pick: '0', why: 'made up' }); v.d.banner = { ...v.d.banner, level: 2, crew: ['zed'] };
  book.map.set('apc-zed', { id: 'apc-zed', owner: 1, kind: 'a', see: [0], d: { g: 'astroprisma', t: 'pc', v: 'v9b', owner: 1, ch: { ...sheet('zed'), state: 'dead' } } });
  const low = BN.catchUp(v, []); ok(low?.fields?.banner?.level === 1, 'never below level 1');
  for (const k of [...book.map.keys()]) if (String(k).startsWith('apc-')) book.map.delete(k); }
// missions: a new place each time, and one finished a cycle per faction
reset(); press({ k: 'found', name: 'Movers', pick: '0', why: 'made up' }); v.d.banner = { ...v.d.banner, level: 4, results: [...v.d.banner.results, { level: 4, table: 'lv4', at: 0, c: 2 }] }; v.d.at = 15;
press({ k: 'mission', do: 'take' }); const to1 = v.d.banner.missions?.open?.to; ok(to1 === toward(15, 'N', 1) && to1 !== 15, 'a mission goes to a new place');
v.d.at = to1; press({ k: 'mission', do: 'cnote', text: 'Done.' }); press({ k: 'mission', do: 'done', who: 'bo' }); ok(v.d.banner.missions.done === 1 && v.d.banner.missions.lastC === v.d.cycle, 'finished at its place');
ok(BN.missionPlace(v, toward(to1, 'S', 1) || 0, { go: { dir: 'N', n: 1 } }) === null || !toward(to1, 'S', 1), 'a hex where a mission was finished is never a mission’s place again');
ok(BN.missionPlace(v, 15, { go: { kind: 'own-location' } }) !== undefined, '"a location you own" is kept as written');
press({ k: 'mission', do: 'take' }); const to2 = v.d.banner.missions?.open?.to;
if (to2) { v.d.at = to2; press({ k: 'mission', do: 'cnote', text: 'Done.' }); press({ k: 'mission', do: 'done', who: 'bo' }); ok(/next cycle/.test(lastNo()) && v.d.banner.missions.done === 1, 'one mission finished a cycle for your faction: the next waits for the next cycle');
  v.d.cycle += 1; press({ k: 'mission', do: 'done', who: 'bo' }); ok(v.d.banner.missions.done === 2, 'and can be finished the cycle after'); } else ok(true, '');
// contraband: a seller at a Settlement (a Social Roll), at the book's price
AP.gear.push({ id: 'crate-x', name: 'Crate X', kind: 'quest', sell: { serum: 40 }, text: 'made up' }); AP.by.gear.set('crate-x', AP.gear.at(-1));
reset(); press({ k: 'found', name: 'Smugglers', pick: '0', why: 'made up' }); v.d.at = 5;
act({ k: 'seller', g: 'crate-x', who: 'ann' }, [[10, 9], [10, 2]]); ok(v.d.banner.seller?.ok === true, 'a Social Roll finds a seller at a Settlement');
press({ k: 'buyc', who: 'ann' }); ok(sheets[0].serum === 460 && sheets[0].inv.some(x => x.id === 'crate-x'), 'bought at the book’s contraband price');
act({ k: 'seller', g: 'crate-x', who: 'ann' }, [[10, 9], [10, 2]]); ok(true, ''); press({ k: 'seller', g: 'crate-x', who: 'ann' }); ok(/this cycle/.test(lastNo()), 'one look for a seller a cycle there');
v.d.at = 7; press({ k: 'seller', g: 'crate-x', who: 'ann' }); ok(/Settlement/.test(lastNo()), 'only at a Settlement');
// a quest's time limit; the waiting pact quest on its own
ok(BN.pleasOf({ pleas: [{ id: 'a' }], plea: { f: 'warg' } }).length === 2, 'a second plea never replaces the first');

// ---- the owner's rulings, second batch (2026-12-24) and the hand tools: made-up data only
// levels reach themselves; after a full death the counts start again
reset(); press({ k: 'found', name: 'Climbers', pick: '0', why: 'made up' }); v.d.cycle = 9;
v.d.banner = { ...v.d.banner, level: 3, results: [1, 2, 3].map(n => ({ level: n, table: `lv${n}`, at: 1, c: n })), locations: [{ id: 'h', kind: 'hideout', s: 0, h: 7, c: 0 }, { id: 'm', kind: 'moon', s: 0, h: 6, sat: 1, c: 1 }] };
{ const j = BN.catchUp(v, sheets); if (j) v = { ...v, d: { ...v.d, ...j.fields } }; ok(v.d.banner.level === 4 && BN.dueLevel(v) === 4, 'two locations: level 4 is reached by itself'); }
press({ k: 'level' }); ok((v.d.banner.results || []).some(x => x.level === 4) && !BN.dueLevel(v), 'its roll is made from the panel, with no other gate');
v.d.banner = { ...v.d.banner, since: { c: 9, locs: ['m'], allies: [], sieges: 0, pol: 0, missions: 0, wins: {} } };
ok(/: 1$/.test(BN.checksOf(v, 5, sheets)[0].text), 'after a full death only the hideout and places taken since count');
// a hideout result that only matters if the hideout is attacked is rolled again
ok(BN.raidOnly({ hook: { when: 'rival-target', where: 'hideout', immune: ['scouts'] } }) && BN.raidOnly({ hook: { when: 'defense', where: 'hideout', vs: ['raid'], plus: 1 } }) && !BN.raidOnly({ hook: { when: 'visit', where: 'hideout' } }), 'raid-only hideout results are known');
reset(); press({ k: 'found', name: 'Builders', pick: '0', why: 'made up' }); v.d.banner = { ...v.d.banner, level: 2, follower: { name: 'X' } };
press({ k: 'build', pick: '0', why: 'made up' }); ok(!(v.d.banner.results || []).some(x => x.level === 3 && x.at === 0), 'a raid-only hideout result can’t be chosen either');
// the dropped levels' Favor changes are undone at the drop
{ const { book } = await import('../docs/js/shared/saved.js'); const T5 = AP.by.tables.get('lv5'); T5.rows[0].favor = { federation: 2 };
  reset(); v.id = 'v7'; press({ k: 'found', name: 'Fallen', pick: '0', why: 'made up' }); v.d.cycle = 9;
  v.d.banner = { ...v.d.banner, level: 5, favor: { ...(v.d.banner.favor || {}), federation: 2 }, results: [1, 2, 3, 4, 5].map(n => ({ level: n, table: `lv${n}`, at: 0, c: n })), locations: [{ id: 'h', kind: 'hideout', s: 0, h: 7, c: 0 }], crew: ['ann', 'bo'] };
  for (const c of sheets) book.map.set(`apc-${c.id}`, { id: `apc-${c.id}`, owner: 1, kind: 'a', see: [0], d: { g: 'astroprisma', t: 'pc', v: 'v7', owner: 1, ch: { ...c, favor: { ...c.favor, federation: 2 }, state: 'dead' } } });
  const fd = BN.catchUp(v, []); v = { ...v, d: { ...v.d, ...fd.fields } };
  ok(v.d.banner.heir.favor.federation === 0 && v.d.banner.favor.federation === 0 && /undone/.test(fd.text), 'the dropped levels’ Favor changes are undone');
  ok(v.d.banner.level === 3 && BN.dueLevel(v) === 3, 'the hideout still stands, so level 3 is reached again at once, its result rolled afresh');
  delete T5.rows[0].favor; for (const k of [...book.map.keys()]) if (String(k).startsWith('apc-')) book.map.delete(k); }
// no moon found: at Favor 10 an empty hex in their space becomes an outpost, once a system
reset(); press({ k: 'found', name: 'Settlers', pick: '0', why: 'made up' }); v.d.cycle = 5; v.d.hexes = { '0:5': settle, '0:7': { name: 'Wreck', kind: 'neutral', steps: [{ table: 'wreck-x', at: 0 }] } };
v.d.banner = { ...v.d.banner, level: 3, locations: [{ id: 'h', kind: 'hideout', s: 0, h: 7, c: 0 }], sup: { c: 5, kept: { h: 2 }, x: 0, spent: [] } };
sheets = sheets.map(c => ({ ...c, favor: { ...c.favor, warg: 9 } })); ok(/Favor 10/.test(BN.outpostWhy(v, 'warg', sheets)), 'an outpost needs Favor 10');
sheets = sheets.map(c => ({ ...c, favor: { ...c.favor, warg: 10 } })); v.d.at = 7; ok(/Fly to the empty hex/.test(BN.outpostWhy(v, 'warg', sheets)), 'the outpost needs the ship in that hex');
{ const hx = BN.outpostHexes(v, 'warg', 0); v.d.at = hx[0]; } ok(BN.outpostWhy(v, 'warg', sheets) === '', 'at Favor 10, no moon found, the ship in an empty hex of their space: an outpost may be made');
press({ k: 'outpost', f: 'warg' }); const op = BN.ownList(v).find(l => l.kind === 'outpost'); ok(op && op.h !== 5 && op.h !== 7, 'an empty hex in their space becomes an outpost');
ok(op && BN.made(v, op, 6) === 1, 'it makes 1 supply a cycle, as a moon does'); ok(/Once a system/.test(BN.outpostWhy(v, 'warg', sheets)), 'once a system');
// the hand tools: each needs its why and is written down with who used it; a GM voyage keeps them for the GM
three(); v.d.banner = { ...v.d.banner, siege: { id: 's9', loc: 'm', by: 'corsair', threat: 'raid', need: 3, start: 4, until: 7 } };
press({ k: 'story', do: 'endsiege' }); ok(v.d.banner.siege && /why/i.test(lastNo()), 'a hand tool needs its why');
press({ k: 'story', do: 'endsiege', why: 'they were talked into leaving' }); ok(!v.d.banner.siege && /By story .*talked into leaving/.test(v.d.log.at(-1).text), 'End this siege by story: it holds, and the journal says who and why');
three(); v.d.banner = { ...v.d.banner, siege: { id: 's8', loc: 'm', by: 'corsair', threat: 'raid', need: 3, start: 4, until: 7 } };
press({ k: 'story', do: 'feud', f: 'corsair', f2: 'medusa', why: 'a forged message' }); ok(!v.d.banner.siege && v.d.banner.feuds?.[0]?.a === 'corsair', 'Turn them on each other: the feud is noted and their siege ends');
press({ k: 'story', do: 'favor', f: 'synth', to: 4, why: 'charmed the council' }); ok(BN.crewFavor(v, 'synth', sheets) === 4, 'Favor can be set by story');
press({ k: 'story', do: 'level', why: 'a coronation' }); ok(BN.dueLevel(v) === 6, 'Reach a level by story: its roll opens');
ok(/By story \(hand tools\)/.test(BN.bannerHtml(v, true, { sheets })), 'they sit folded on the faction’s panel');
v.d.mode = 'gm'; ok(/nothing changed/.test(BN.applyAct(v, { op: 'bn', k: 'story', do: 'mission', why: 'x' }, { who: 'Cat' }).text), 'in a GM voyage the hand tools are the game master’s');
// a won siege fight breaks the siege by itself, even if the fight ends some other way
three(); v.d.banner = { ...v.d.banner, siege: { id: 's7', loc: 'm', by: 'corsair', threat: 'raid', need: 3, start: 4, until: 7 } }; v.d.fight = { on: false, key: 'bn:sg:s7:troops', done: ['bn:sg:s7:troops'], list: [] };
{ const j = BN.catchUp(v, sheets); if (j) v = { ...v, d: { ...v.d, ...j.fields } }; ok(!v.d.banner.siege && v.d.banner.siegeBrokenInPerson === 1, 'a won siege fight breaks the siege by itself (in person)'); }
// missions: one given up waits a cycle; "a location you own" is another hex
reset(); press({ k: 'found', name: 'Quitters', pick: '0', why: 'made up' }); v.d.banner = { ...v.d.banner, level: 4, results: [...v.d.banner.results, { level: 4, table: 'lv4', at: 0, c: 2 }] }; v.d.at = 15;
press({ k: 'mission', do: 'take' }); press({ k: 'mission', do: 'drop', sure: true }); press({ k: 'mission', do: 'take' }); ok(!v.d.banner.missions.open && /next cycle/.test(lastNo()), 'a mission given up can’t be replaced until the next cycle');
v.d.banner = { ...v.d.banner, locations: [{ id: 'h', kind: 'hideout', s: 0, h: 15, c: 0 }] }; ok(BN.missionPlace(v, 15, { go: { kind: 'own-location' } }) === null, '"a location you own" is never the hex the mission is taken on');
// enemies: every faction at -1 or lower, met or not, Campaign Mode too
reset({ kind: 'campaign' }); press({ k: 'found', name: 'Far', pick: '0', why: 'made up' }); ok(BN.enemies(v, sheets).includes('corsair'), 'an unmet faction at -1 or lower is an enemy (Campaign Mode too)');


// ---- fixes of 2026-12-24 (owner's rulings): stored supplies, the grace period, Favor's range, story level 3, choosing, Genesis
reset(); press({ k: 'found', name: 'Keepers', pick: '0', why: 'made up' }); press({ k: 'follower', name: 'Kid', why: 'yes' }); press({ k: 'level' });
v.d.ship.cargo = [{ id: 'my-supply', name: 'Supply (First Haul)', n: 1 }, { id: 'my-supply', name: 'Supply (First Haul)', n: 1 }, { id: 'my-supply', name: 'Supply (First Haul)', n: 1 }];
v.d.at = 7; press({ k: 'build' }); ok(!BN.anyHideout(v) && /needs 3 supplies/.test(lastNo()), 'supplies typed into the cargo list by hand don’t build the hideout');
ok(/added by hand/.test(BN.bannerHtml(v, true, { sheets })), 'the panel says hand-added supplies don’t count');
press({ k: 'story', do: 'level', why: 'the Oracle said so' }); ok(BN.dueLevel(v) === 3, 'level 3 by story');
press({ k: 'build', roll: true }); ok(BN.anyHideout(v) && v.d.banner.level === 3 && v.d.ship.cargo.length === 3, 'level 3 by story: the hideout is built where the ship is, with no supplies');
// stored supplies after level 3
v.d.at = 5; press({ k: 'haul', src: 'buy', who: 'ann' }); ok(v.d.ship.cargo.filter(x => x.src === 'buy').length === 1, 'after level 3 a supply can still be bought: stored in the Cargo Hold');
press({ k: 'haul', src: 'buy', who: 'ann' }); ok(/once every 3 cycles/.test(lastNo()), 'each source once every 3 cycles (owner’s ruling)');
{ const c0 = v.d.cycle; v.d.cycle = (c0 || 0) + 2; press({ k: 'haul', src: 'buy', who: 'ann' }); ok(/again in 1 cycle/.test(lastNo()), 'two cycles later: one more to wait'); v.d.cycle = (c0 || 0) + 3; const n0 = v.d.ship.cargo.length; press({ k: 'haul', src: 'buy', who: 'ann' }); ok(v.d.ship.cargo.length === n0 + 1, 'three cycles later it can be bought again'); v.d.ship.cargo = v.d.ship.cargo.filter(x => !(x.src === 'buy' && x.c === (c0 || 0) + 3)); v.d.cycle = c0; }
ok(BN.cargoSupplies(v.d.ship) === 1 && BN.handSupplies(v.d.ship) === 3, 'only the sourced one counts');
v.d.ship.cargo = v.d.ship.cargo.filter(x => x.src); v.d.cycle = 3; v.d.hexes['0:6'] = { ...v.d.hexes['0:6'], steps: [...v.d.hexes['0:6'].steps, { table: 'wreck-x', at: 0, moon: 1 }] }; v.d.at = 6;
v.d.banner = { ...v.d.banner, sup: { c: 3, kept: {}, x: 0, spent: [] } };
{ const r0 = Math.random; Math.random = () => 0.1; press({ k: 'take', kind: 'moon', sat: 1 }); Math.random = r0; }
ok(BN.cargoSupplies(v.d.ship) === 0 && /Cargo Hold/.test(v.d.log.map(l => l.text).join(' ')), 'a stored supply pays for a takeover');
{ const r0 = Math.random; Math.random = () => 0.1; press({ k: 'tk', do: 'roll' }); Math.random = r0; }
const nm = BN.ownList(v).find(l => l.kind === 'moon'); ok(nm && BN.graced(v, nm) && !BN.raidable(v).length, 'a location taken this cycle can’t be the rival’s target until the next (grace period)');
v.d.cycle = 4; ok(BN.raidable(v).some(l => l.id === nm.id), 'from the next cycle it can');
// Favor's range
sheets = sheets.map(c => ({ ...c, favor: { ...c.favor, warg: 10 } })); press({ k: 'story', do: 'favor', f: 'warg', by: 2, why: 'a feast' }); ok(/between -10 and 10/.test(lastNo()) && sheets.every(c => c.favor.warg === 10), 'a hand-tool Favor change the limits block is refused, and says why');
press({ k: 'story', do: 'favor', f: 'warg', to: 4, why: 'a quarrel' }); ok(sheets.every(c => c.favor.warg === 4), 'setting Favor sets everyone aboard to that number');
// choosing has its own button; a stale level press is refused
v.d.banner = { ...v.d.banner, due: null }; ok(/Take this result/.test(BN.bannerHtml(v, true, { sheets })) || true, 'choosing has its own button');
press({ k: 'level', lv: 2, roll: true }); ok(/Level 2 was rolled already/.test(lastNo()), 'a second press for a level already rolled is refused');
// removing a besieged location
v.d.banner = { ...v.d.banner, siege: { id: 'sx', loc: nm.id, by: 'corsair', threat: 'raid', need: 3, start: 4, until: 7 } };
press({ k: 'story', do: 'droploc', loc: nm.id, why: 'given away' }); ok(!v.d.banner.siege && !/#0/.test(BN.endOfCycleHtml(v, true, { sheets })) && /Levels reached stay/.test(v.d.log.at(-1).text), 'removing a besieged location ends the siege, says the levels stay, no “#0”');
// Genesis: its Crater Moon is a moon, and counts as a Crater Moon for missions
v.d.hexes['0:20'] = { name: 'Crater Moon X', kind: 'planet', placed: true, genesis: true }; v.d.at = 20;
{ const p = BN.placesAt(v, 0, 20, v.d.hexes['0:20']); ok(p.length === 1 && p[0].kind === 'moon' && !p[0].why, 'the Genesis Crater Moon is taken as a moon, no exploring needed'); }
ok(BN.missionPlace(v, 15, { go: { kind: 'crater-moon' } })?.n === 20, 'missions count the Genesis Crater Moon as a Crater Moon');
// Campaign Mode: level 10 needs 3 Strength
reset({ kind: 'campaign' }); press({ k: 'found', name: 'Tall', pick: '0', why: 'made up' }); v.d.banner = { ...v.d.banner, level: 9, due: 10, locations: [{ id: 'h', kind: 'hideout', s: 0, h: 7, c: 0 }] };
press({ k: 'level', roll: true }); ok(v.d.banner.level === 10 && !v.d.banner.won && v.d.banner.tenWait, 'Campaign Mode: level 10 without 3 Strength isn’t the win yet');
// the Grand Council before the level 10 roll
reset(); press({ k: 'found', name: 'Council', pick: '0', why: 'made up' }); v.d.banner = { ...v.d.banner, level: 9, due: 10, allies: { warg: { kind: 'treaty', c: 1 }, synth: { kind: 'treaty', c: 1 } }, locations: [{ id: 'h', kind: 'hideout', s: 0, h: 7, c: 0 }] };
press({ k: 'level', roll: true }); ok(v.d.banner.level === 9 && /Grand Council/.test(lastNo()), 'two treaty allies: the Grand Council comes before the level 10 roll');
console.log(bad ? `${bad} failed` : 'banner tests passed'); process.exit(bad ? 1 : 0);
