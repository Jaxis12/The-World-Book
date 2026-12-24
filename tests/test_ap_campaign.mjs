// node tests/test_ap_campaign.mjs   Astroprisma Campaign Mode and the expansions in a voyage: the system type roll sets the type, Base owners
// (rerolling a faction that has one), Strength from Bases held across systems, Barriers, zones of control under fire, members-only Bases,
// the capture steps, the Turf War and its house rules, the jump checklist and the HyperLight upgrade; expansions on and off per voyage,
// the Anomaly Roll's conditions (one a cycle), the Atlantis appearing, walks between sectors, the Cybersphere clock, flagships roaming,
// stories and contracts. Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build } = await import('../docs/worlds/astroprisma/data.js');
const C = await import('../docs/worlds/astroprisma/campaign.js');
const X = await import('../docs/worlds/astroprisma/expand.js');
const S = await import('../docs/worlds/astroprisma/starship.js');
const seq = a => { let i = 0; return () => a[i++ % a.length]; };
const F = ['warg', 'federation', 'medusa', 'corsair', 'synth'], RULER = ['Corsair Syndicate', 'W.A.R.G.', 'Medusa Sector', 'Intersolar Federation', 'Synth Arch'];
const six = f => Array.from({ length: 6 }, (_, i) => ({ roll: String(i + 1), name: `${f} thing ${i + 1}`, text: `A [[e:${f}-bot]].`, fight: [`${f}-bot`] }));
const t = (id, rows, extra = {}) => ({ id, name: `Table ${id}`, dice: 'd6', rows, ...extra });
const r = (roll, name, extra = {}) => ({ roll: String(roll), name, text: `${name}.`, ...extra });

build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' },
  factions: F.map(f => ({ id: f, name: `Faction ${f}` })),
  enemies: F.map(f => ({ id: `${f}-bot`, name: `${f} bot`, hp: 5, moves: [] })),
  gear: [{ id: 'zap-box', name: 'Zap Box', kind: 'quest', text: 'made up' }, { id: 'pebble', name: 'Pebble', kind: 'item', text: 'made up' }],
  systems: [{ id: 'alpha', name: 'Alpha', roll: '1', bases: [1, 4], barriers: [2] }, { id: 'beta', name: 'Beta', roll: '2', bases: [7, 8, 9], barriers: [3] }],
  rules: [{ id: 'faction-strength', title: 'Strength', text: 'One a Base, up to 3.' },
    { id: 'hyperlight-jumps', title: 'Jumps', text: '1. Find a **Zap Box** and upgrade it to a **Zoom Box** for **40 Scraps**.\n2. Map it all.\n3. Spend **7 Energy** to jump.\n4. Going back costs **4 Fuel**.' },
    { id: 'multiplayer-combat', title: 'Scaling', text: '| Players | Every enemy | Extra | Bosses |\n|---|---|---|---|\n| 2 | +2 HP | none | +1 move |\n| 3 | +4 HP | +1 | +1 move |' },
    { id: 'cybersphere', title: 'Net', text: 'Once a cycle, spend 2 Energy. A 3-cell **Memory Clock**. Losing: lose 4 Energy.' }],
  tables: [t('settlement-faction', RULER.map((n, i) => r(`${i * 2 + 1}-${i * 2 + 2}`, n)), { dice: 'd10', group: 'settlements' }),
    t('system-type-i', [r(1, 'Alpha'), r('2-6', 'Beta')], { group: 'campaign' }), t('system-type-ii', [r('1-6', 'Beta')], { group: 'campaign', dice: 'd10' }),
    t('faction-strength', F.map(f => ({ roll: f, name: f, cells: ['one', 'two', 'three'] })), { cols: ['1', '2', '3'], group: 'campaign' }),
    ...F.flatMap(f => [t(`${f}-starship-fights`, six(f), { faction: f }), t(`${f}-troops`, six(f), { faction: f }), t(`${f}-hostile`, six(f), { faction: f, group: 'factions' })]),
    t('cybersphere-network', [r('1-6', 'Map A', { text: 'Use (`nets` id `net-1`).' })]),
    t('cybersphere-encounters', [r('11-66', 'Static', { text: 'Fizz. CLOCK +1.' })], { dice: 'd66' }),
    t('matrix-node-rewards', [r('11-66', '', { text: '[[g:pebble]].', gear: ['pebble'] })], { dice: 'd66' }),
    t('inner-ring-encounters', [r('1-6', 'Settlement', { then: ['settlement-faction'] })], { group: 'encounters', ring: 'inner' })],
  nets: [{ id: 'net-1', name: 'Map A', nodes: [{ id: 'p1', row: 'top', col: 1, kind: 'port' }, { id: 'n1', row: 'middle', col: 1, kind: 'normal' }, { id: 'm1', row: 'middle', col: 2, kind: 'node' }, { id: 'p2', row: 'bottom', col: 1, kind: 'port' }],
    links: [['p1', 'n1'], ['n1', 'm1'], ['m1', 'p2'], ['n1', 'p2']] }] },
{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'exo-anomaly', name: 'ODD THINGS', n: 7 },
  rules: [{ id: 'anomaly-cycle-mechanics', title: 'How', text: 'Scaled: starts at Easy, one step for every 5 cycles you have completed: Easy, Medium, Hard, Boss.' }],
  tables: [t('anomaly-column', [r(1, 'None rolled', { then: ['anomaly-no-challenge-rolls'] }), r(2, 'Back again', { then: ['anomaly-re-entering-hex'] }), r(3, 'Home', { then: ['anomaly-re-entering-settlement'] }),
    r(4, 'Under 2 found', { then: ['anomaly-under-5-settlements'] }), r(5, 'Fought', { then: ['anomaly-fought-a-combat'] }), r(6, 'Mood', { then: ['anomaly-strange-mood'] })], { cycle: 'every', group: 'travel' }),
    ...['no-challenge-rolls', 're-entering-hex', 're-entering-settlement', 'under-5-settlements', 'fought-a-combat', 'strange-mood'].map(x => t(`anomaly-${x}`, six(x).map(y => ({ ...y, fight: undefined, text: 'Odd.' })))),
    t('anomaly-feelings', [r('1-6', 'Glum')], { group: 'oracle' })] },
{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'atlantis-millennium', name: 'BIG STATION', n: 6 },
  rules: [{ id: 'atlantis-appears', title: 'It comes', text: 'It comes.' }, { id: 'atlantis-traversal', title: 'Walk', text: 'Walk.' }],
  house: [{ id: 'atlantis-crown', rule: '03 connects to 04 and 05; 04 and 05 connect to each other; both connect to 06. Below 03 they run in a line.' }],
  tables: [t('atlantis-sectors', [1, 2, 3, 4, 5, 6].map(n => r(n, `Sector ${n}`, n === 2 ? { gear: ['pebble'] } : {})), { dice: null, group: 'other' })] },
{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'flagship', name: 'Big ships', n: 95, short: 'Big ships (fan)' },
  ships: [{ id: 'flagship-warg', name: 'Iron Hulk', faction: 'warg', hull: 30, moves: [] }] },
{ format: 'world-book-pack', game: 'astroprisma', book: { id: '12gifts', name: 'Presents', n: 96 },
  rules: [{ id: '12gifts', title: 'How it runs', page: 1, text: 'Start on **Tile 19**.' }, { id: '12gifts-map', title: 'Map', page: 2, text: 'm' }, { id: '12gifts-day-0', title: 'Day zero', page: 3, text: 'd' }, { id: '12gifts-day-1', title: 'Day one', page: 4, text: 'd' }] },
{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'arty', name: 'Only pictures', n: 98 }, art: [{ id: 'a1', set: 'x', name: 'pic' }] }]);

const voyage = (d = {}) => ({ id: 'v1', owner: 1, d: { kind: 'campaign', s: 0, at: 0, cycle: 3, hexes: {}, claims: {}, ship: { hull: 20, fuel: 20, cargo: [], crew: [], modules: [] }, sys: [{ name: 'One', type: '', str: {} }, { name: 'Two', type: '', str: {} }, { name: 'Three', type: '', str: {} }], ...d } });
const ruler = i => ({ kind: 'settlement', name: 'A place', steps: [{ table: 'inner-ring-encounters', at: 0 }, { table: 'settlement-faction', at: i }] });   // 0 corsair, 1 warg, 2 medusa, 3 federation, 4 synth

// ---- the system type and the Bases
let v = voyage();
let x = C.rollType(v, 0, seq([1]));
ok(x && x.sys[0].type === 'alpha' && x.type === 'alpha', 'the system type roll sets the type');
ok(C.typeTable(1)?.id === 'system-type-ii', 'System II uses its own table');
v = voyage({ sys: x.sys });
x = C.rollBases(v, 0, seq([1, 2, 3]));
ok(x.claims['0:1'] === 'corsair' && x.claims['0:4'] === 'warg', 'Base owners: a faction that holds a Base already is rolled again');
v = voyage({ sys: x.sys, claims: x.claims });
ok(C.strength(v, 0).corsair === 1 && C.strength(v, 0).warg === 1 && x.sys[0].str.corsair === 1, 'each Base held gives +1 Strength, written to the system');
v = voyage({ sys: [{ type: 'alpha' }, { type: 'beta' }, { type: '' }], claims: { '0:1': 'warg', '0:4': 'warg', '1:7': 'warg', '1:8': 'warg', '1:9': 'synth' } });
ok(C.strength(v, 0).warg === 2 && C.strength(v, 1).warg === 3, 'Strength carries over from the earlier systems, up to the maximum');
v = voyage({ sys: [{ type: 'alpha' }, { type: 'beta' }, { type: '' }], claims: { '0:1': 'synth', '0:4': 'warg', '1:7': 'synth', '1:8': 'synth', '1:9': 'warg' } });
ok(C.strength(v, 1).synth === 2 && C.strength(v, 1).warg === 1, 'a Synth Arch at full Strength: System I Bases no longer count');
x = C.setType(voyage({ sys: [{ type: 'alpha' }, {}, {}], claims: { '0:1': 'warg', '0:9': 'medusa' } }), 0, 'beta');
ok(!x.claims['0:1'] && x.claims['0:9'] === 'medusa' && x.sys[0].type === 'beta', 'a new type clears the owners of Bases that are gone');

// ---- entering hexes
v = voyage({ sys: [{ type: 'alpha' }, {}, {}], claims: { '0:1': 'medusa', '0:4': 'warg' } });
ok(!C.canEnter(v, 0, 2, {}).ok, 'a Barrier can’t be entered');
let e = C.canEnter(v, 0, 1, { medusa: -1 });
ok(e.ok && e.fight === 'medusa-starship-fights' && e.faction === 'medusa', 'a zone of a faction with negative Favor: entered under fire, its Starship Fights table');
ok(!C.canEnter(v, 0, 1, { medusa: 0 }).fight, '0 Favor is enough');
ok(C.canEnter(v, 0, 1, [{ favor: { medusa: 3 } }, { favor: { medusa: -2 } }]).fight, 'with the sheets: the lowest Favor aboard counts');
ok(!C.canEnter({ ...v, d: { ...v.d, kind: 'standard', sys: [{ type: '' }] } }, 0, 1, { medusa: -5 }).fight, 'no zones of control outside Campaign Mode');
ok(C.baseOpen(v, 0, 4, ['warg']).open && !C.baseOpen(v, 0, 4, ['medusa']).open && C.baseOpen(v, 0, 5, []).open, 'a Base is for its faction’s members only');
ok(C.zoneWon(v, 0, 5).claims['0:5'] === 'neutral' && C.zoneWon(v, 0, 4) === null, 'a won zone fight makes the tile neutral (not a Base)');

// ---- capturing a Base
v = voyage({ side: 'federation', sys: [{ type: 'alpha' }, {}, {}], claims: { '0:1': 'medusa', '0:4': 'warg' } });
ok(/Strength/.test(C.captureProblem({ ...v, d: { ...v.d, claims: { ...v.d.claims } } }, 0, 1)), 'Medusa Bases need a full-Strength attacker once Medusa has Strength');
let c1 = C.captureFlow(v, 0, 4, 'start', seq([3]));
ok(c1.ok && c1.step === 'ship' && c1.refs.join() === 'warg-bot' && c1.fields.capture.vs === 'warg', 'capture, step 1: the defender’s Starship Fights');
v = voyage({ ...v.d, capture: c1.fields.capture });
let c2 = C.captureFlow(v, 0, 4, 'won', seq([6]));
ok(c2.step === 'troops' && /Table warg-troops: 6/.test(c2.text), 'step 2: the Troops roll (+0 Strength), over the last row uses the last row');
v = voyage({ ...v.d, capture: c2.fields.capture });
let c3 = C.captureFlow(v, 0, 4, 'won');
ok(c3.step === 'done' && c3.fields.claims['0:4'] === 'federation' && c3.fields.sys[0].str.federation === 1 && c3.fields.sys[0].str.warg === 0 && c3.fields.capture === null, 'step 3: the Base changes hands, +1 and -1 Strength');
ok(C.captureFlow(voyage({ ...v.d, claims: { ...v.d.claims, '0:1': 'federation' }, capture: { s: 0, n: 4, vs: 'warg', by: 'federation', step: 'ship' } }), 0, 4, 'won', seq([5])).text.includes('+1'), 'the Troops roll adds +1 for each Strength point');

// ---- the Turf War
const hx = { '0:3': ruler(1), '0:5': ruler(1), '0:6': ruler(1), '0:10': ruler(3) };
v = voyage({ hexes: hx, sys: [{ type: 'alpha' }, {}, {}], claims: { '0:1': 'medusa', '0:4': 'federation' } });
let tw = C.turfWar(v, 0);
ok(tw.winner === 'warg' && tw.loser === 'medusa' && tw.base === 1 && tw.claims['0:1'] === 'warg', 'Turf War: the most territory takes the Base of the least (that has one)');
tw = C.turfWar(voyage({ ...v.d, hexes: { '0:3': ruler(1), '0:6': ruler(3) }, claims: { '0:1': 'medusa', '0:4': 'corsair' } }), 0);
ok(!tw.winner && !tw.claims, 'a tie for the most: no Base changes hands');
tw = C.turfWar(voyage({ ...v.d, hexes: { '0:3': ruler(1), '0:5': ruler(1) }, claims: { '0:1': 'medusa', '0:4': 'corsair' } }), 0);
ok(tw.winner === 'warg' && tw.choices.length === 2 && !tw.claims, 'a tie for the least: the winner picks');
ok(C.turfWar(voyage({ ...v.d, hexes: { '0:3': ruler(1), '0:5': ruler(1) }, claims: { '0:1': 'medusa', '0:4': 'corsair' } }), 0, { pick: 4 }).claims['0:4'] === 'warg', '…and the pick is taken');
tw = C.turfWar(voyage({ ...v.d, s: 1, hexes: { '1:10': ruler(1), '1:11': ruler(1), '1:12': ruler(0) }, sys: [{ type: 'alpha' }, { type: 'beta' }, {}], claims: { '0:1': 'medusa', '0:4': 'medusa', '1:7': 'medusa', '1:8': 'medusa', '1:9': 'corsair' } }), 1);
ok(tw.counts.warg === 0 && tw.counts.medusa === 2 && tw.counts.corsair === 1, 'Medusa at full Strength: the others’ Settlements don’t count (their Bases do)');

// ---- leaving the system, and the HyperLight upgrade
ok(S.hyperPrice() === 40 && S.hyperName() === 'Zoom Box', 'the upgrade’s price and name come from the rule');
let ship = { hull: 20, fuel: 20, cargo: [{ id: 'zap-box', name: 'Zap Box', n: 1 }], modules: ['', '', '', '', '', ''] };
ok(S.canHyperlight(ship) && !S.hasHyperlight(ship), 'a Zap Box in the hold can be upgraded');
ok(/Scraps/.test(S.hangarOp(ship, { k: 'hyperlight' }, { name: 'Ann', scraps: 10 }).why || ''), 'not enough Scraps: refused');
let hop = S.hangarOp(ship, { k: 'hyperlight' }, { name: 'Ann', scraps: 50 });
ok(hop.c.scraps === 10 && S.hasHyperlight(hop.ship) && hop.ship.cargo[0].name === 'Zoom Box' && hop.ship.cargo[0].id === 'zap-box', 'the upgrade costs the Scraps and keeps the item, upgraded');
ok(S.hangarOp(hop.ship, { k: 'hyperlight' }).why, 'only once');
ok(S.hangarOp({ cargo: [] }, { k: 'hyperlight' }).why, 'nothing to upgrade without the drive');
const all = Array.from({ length: 36 }, (_, i) => i + 1).filter(n => ![1, 2, 4].includes(n));
v = voyage({ hexes: Object.fromEntries(all.map(n => [`0:${n}`, { name: 'x', kind: 'event' }])), sys: [{ type: 'alpha', turf: { text: 'done' } }, { type: '' }, {}], claims: { '0:1': 'warg' }, ship: hop.ship });
let chk = C.jumpCheck(v, [{ id: 'a', name: 'Ann', energy: 6 }]);
ok(!chk.ok && chk.items.filter(i => !i.ok).length === 2, 'the checklist: a Spacefarer with the Energy, and the next system’s type, still missing');
v = voyage({ ...v.d, sys: [{ type: 'alpha', turf: { text: 'done' } }, { type: 'beta' }, {}] });
chk = C.jumpCheck(v, [{ id: 'a', name: 'Ann', energy: 7 }]);
ok(chk.ok && chk.energy === 7 && chk.next === 1, 'all met: the jump is allowed');
ok(!C.jumpCheck(voyage({ ...v.d, hexes: { ...v.d.hexes, '0:36': undefined } }), [{ id: 'a', energy: 9 }]).ok, 'one tile left: no jump');
ok(C.mapDone(v, 0).need === 33, 'Barriers and Bases aren’t tiles to explore');
ok(!C.landing(v, 1).includes(3) && !C.landing(v, 1).includes(7), 'the ship can’t arrive on a Barrier or a Base');
let html = C.campaignHtml(v, { runs: true, sheets: [{ id: 'a', name: 'Ann', energy: 7 }], players: 3 });
ok(html.includes('data-cm-jump="1"') && !html.includes('+4 Health') && html.includes('Faction warg'), 'the panel: the Jump button once ready, names from the packs; no fight scaling unless the voyage turns it on');
ok(C.campaignHtml(voyage({ ...v.d, scale: true }), { runs: true, sheets: [{ id: 'a', name: 'Ann', energy: 7 }], players: 3 }).includes('+4 Health'), 'the fight scaling, when it is on');
ok(!C.campaignHtml(v, { runs: false, sheets: [] }).includes('data-cm-jump') && !C.campaignHtml(v, { runs: false }).includes('data-cm-type'), 'players see it without the buttons');
ok(C.campaignHtml(voyage({ ...v.d, s: 1 }), { runs: false }).includes('<details class="ap-cmsys">'), 'after the jump the earlier system stays viewable');
ok(JSON.stringify(C.scaling(2)) === '{"hp":2,"extra":0,"boss":1}', 'fight scaling read from the rule');

// a jump, clicked: two steps, Energy paid, the ship in the new system
let put = null, saved = null; const ctx = { runs: true, put: f => { put = f; }, logLine: (vv, text) => [...(vv.d.log || []), { text }], sheets: [{ id: 'a', name: 'Ann', energy: 7 }], saveSheet: c => { saved = c; }, toast() {} };
const fields = vals => ({ closest: () => ({ querySelector: q => { const k = Object.keys(vals).find(n => q.includes(n)); return k ? { value: vals[k] } : null; }, querySelectorAll: () => [] }) });
const button = (data, vals = {}) => ({ dataset: { ...data }, disabled: false, textContent: '', classList: { add() {} }, ...fields(vals) });
let b = button({ cmJump: '1' }, { 'cm-jumper': 'a', 'cm-land': '10' });
C.campaignClick(b, v, ctx); ok(!put && b.dataset.cmArmed, 'the jump asks again first');
C.campaignClick(b, v, ctx); ok(put?.s === 1 && put.at === 10 && saved?.energy === 0, 'the jump: Energy spent, the ship in the next system');

// ---- the expansions
v = voyage({ kind: 'standard', sys: [{ type: '' }] });
ok(X.expansionBooks().map(x => x.id).join() === 'atlantis-millennium,exo-anomaly,flagship,12gifts', 'expansion books: only the ones that add something to play');
ok(X.expansions(v).length === 4 && X.bookOn(v, 'exo-anomaly') && X.bookOn(v, 'core'), 'every expansion is on by default');
let off = voyage({ books: ['flagship'], booksKnown: ['exo-anomaly', 'flagship', 'atlantis-millennium'] });
ok(X.expansions(off).length === 4 && X.bookOn(off, 'exo-anomaly'), 'every expansion is always on, even on a voyage saved with some off');
ok(X.expansionToggles(v, true) === '', 'no switches');

// the Anomaly Roll
v = voyage({ kind: 'standard', at: 7, cycle: 3, sys: [{ type: '' }], hexes: { '0:8': ruler(1), '0:9': ruler(2) } });
let a = X.anomalyRoll(v, X.anomalyConditions(v, { dest: 8 }), seq([5, 2]));
ok(a.anomaly.col === 3 && a.anomaly.colName === 'Home' && a.anomaly.table === 'anomaly-re-entering-settlement' && a.anomaly.c === 3, 'the column drops past conditions not met (no fight, fewer than 2 Settlements false) to one that is');
a = X.anomalyRoll(v, X.anomalyConditions(v, { dest: 10 }), seq([3, 1]));
ok(a.anomaly.feeling && a.anomaly.table === 'anomaly-feelings' && a.anomaly.name === 'Glum', 'down to 0: a feeling to ask the Oracle about');
const v0 = voyage({ ...v.d, hexes: {} }); a = X.anomalyRoll(v0, X.anomalyConditions(v0, { dest: 10 }), seq([4, 1, 1]));
ok(a.anomaly.signal?.n !== 7, 'the signal is never the ship’s own hex');
ok(a.anomaly.colName === 'Under 2 found' && a.anomaly.signal && a.fields.hexes[`0:${a.anomaly.signal.n}`]?.kind === 'settlement', 'the few-Settlements column also places the radio signal’s Settlement');
ok(X.endOfCycleHtml(voyage({ ...v.d, anomaly: { c: 3, name: 'Odd', text: 'x' } }), 3, true).includes('one roll a cycle') && !X.endOfCycleHtml(voyage({ ...v.d, anomaly: { c: 3, name: 'Odd' } }), 3, true).includes('data-ex-anomaly'), 'one roll a cycle: kept, not rolled again');
ok(X.endOfCycleHtml(voyage({ ...v.d, anomaly: { c: 2, name: 'Odd', text: 'x' } }), 3, true).includes('In effect this cycle'), 'the active Anomaly is shown');
ok(X.endOfCycleHtml(off, 3, true) !== '', 'the anomaly roll shows even on a voyage saved with the book off');
ok(X.scaled(1) === 'Easy' && X.scaled(6) === 'Medium' && X.scaled(99) === 'Boss', 'scaled difficulty from the rule');
ok(X.ownTables().join() === 'anomaly-column', 'tables this file rolls itself');

// the Atlantis, walks
const done = Object.fromEntries(Array.from({ length: 36 }, (_, i) => [`0:${i + 1}`, { name: 'x', kind: 'event' }]));
let m = X.onMove(voyage({ kind: 'standard', sys: [{ type: '' }] }), 0, 5, done);
ok(m.fields.atlantis?.pick && /Middle Ring/.test(m.text), 'the Atlantis appears once the last tile is explored');
ok(!X.onMove(voyage({ kind: 'standard', sys: [{ type: '' }], atlantis: { s: 0, n: 9 } }), 0, 5, done).fields.atlantis, 'only once a game');
const P = { table: 'atlantis-sectors', more: 'atlantis-crown' };
ok(X.placeLinks(P, 2).join() === '1,3,4' && X.placeLinks(P, 4).join() === '2,3,5' && X.placeLinks(P, 0).join() === '1', 'the sectors: a line, then the links its house rule spells out');
ok(X.placeLinks({ ...P, free: true }, 0).length === 5, 'a place to move about freely leads everywhere');

// flagships roam and fight
v = voyage({ kind: 'standard', sys: [{ type: '' }], cycle: 2, at: 0, flagships: { warg: { s: 0, n: 19, c: 1 } }, hexes: { '0:7': ruler(0) } });
const step = X.roamStep(v, 0, 'warg', 19, 1);
ok(step !== 19 && step !== 7, 'a flagship moves 1 hex toward the ship, never into another faction’s Settlement');
m = X.onMove(v, 0, 1, v.d.hexes);
ok(m.fields.flagships.warg.n !== 19, 'at the end of every 2 cycles the flagships move');
m = X.onMove(voyage({ ...v.d, cycle: 3, flagships: { warg: { s: 0, n: 1 } } }), 0, 1, v.d.hexes);
ok(m.fight?.refs.join() === 'flagship-warg' && !m.fields.flagships, 'moving into its hex starts the fight (and an odd cycle doesn’t move it)');

// stories
ok(X.storySteps('12gifts').map(s => s.title).join() === 'How it runs,Day zero,Day one', 'a story’s steps, in order');
put = null; X.expandClick(button({ exTale: JSON.stringify({ id: '12gifts', do: 'start' }) }), voyage({ quests: [] }), ctx);
ok(put.stories['12gifts'].step === 0 && put.quests[0].text === 'Presents: How it runs' && !put.quests[0].done, 'Start this story: its first step goes in the quest log');
ok(X.trackerHtml(voyage({ stories: { '12gifts': { step: 0 } }, cycle: 0 }), true).includes('data-ex-tile="19"'), 'the story’s starting tile, from its rule');

// the Cybersphere
let cv = voyage({ cycle: 4 }); put = null; saved = null;
X.expandClick(button({ exOp: JSON.stringify({ k: 'cyin' }) }, { 'ex-who': 'a' }), cv, { ...ctx, atSettlement: true, sheets: [{ id: 'a', name: 'Ann', energy: 5 }] });
ok(put.cyber.net === 'net-1' && put.cyber.clock === 0 && saved.energy === 3, 'logging in costs the rule’s Energy and picks a network');
cv = voyage({ cycle: 4, cyber: put.cyber });
X.expandClick(button({ exOp: JSON.stringify({ k: 'cygo', node: 'p1' }) }), cv, ctx); cv = voyage({ cycle: 4, cyber: put.cyber });
ok(cv.d.cyber.at === 'p1' && cv.d.cyber.in === 'p1' && cv.d.cyber.clock === 0, 'log in at an Access Port');
X.expandClick(button({ exOp: JSON.stringify({ k: 'cygo', node: 'n1' }) }), cv, ctx); cv = voyage({ cycle: 4, cyber: put.cyber });
ok(cv.d.cyber.clock === 2 && cv.d.cyber.seen.n1 === 0, 'a move marks the clock; a new tile rolls an encounter, and its CLOCK +1 counts');
const sc = X.expandClick(button({ exOp: JSON.stringify({ k: 'cygo', node: 'm1' }) }), cv, ctx);
ok(sc?.scar === true && put.cyber.net === undefined && put.cyber.wiped?.who === 'a', 'the Memory Clock full: memory wiped, the scar is run');
ok(X.trackerHtml(voyage({ cyber: { c: 4 }, cycle: 4 }), true, { atSettlement: true }).includes('this cycle already'), 'once a cycle');

// round 4: a refused Anomaly Roll leaves its button pressable; a flagship alerted with the ship at the Star waits next to it; the system type
// isn't rolled twice by accident
{ let said = ''; const b0 = button({ exAnomaly: '' }); X.expandClick(b0, voyage({ kind: 'standard', at: 7, cycle: 3, sys: [{ type: '' }] }), { ...ctx, toast: t2 => { said = t2; } });
  ok(!b0.disabled && /First pick/.test(said), 'the Anomaly Roll without a hex: says why, and the button can be pressed again'); }
put = null; X.exDo(voyage({ kind: 'standard', sys: [{ type: '' }], at: 0, cycle: 2, hexes: { '0:1': ruler(0) } }), { k: 'flagup', f: 'warg' }, ctx);
ok(put?.flagships?.warg && put.flagships.warg.n >= 2 && put.flagships.warg.n <= 6, 'alerted at the Star: it takes a hex next to the Star (never the Star, never another faction’s Settlement)');
ok(X.flagSpots(voyage({ kind: 'standard', sys: [{ type: '' }], hexes: { '0:1': ruler(1) } }), 'warg').includes(1), 'its own faction’s Settlement is no bar');
{ let said = ''; put = null; const tv = voyage({ sys: [{ name: 'One', type: 'alpha', str: {} }, {}, {}] }); C.campaignClick(button({ cmType: '0' }), tv, { ...ctx, toast: t2 => { said = t2; } });
  ok(put === null, 'a system that has its type: the first press of Roll it again only asks');
  const b2 = button({ cmType: '0' }); b2.dataset.cmArmed = '1'; C.campaignClick(b2, tv, { ...ctx, toast: t2 => { said = t2; } });
  ok(put?.sys?.[0]?.type && /rolled again; it was/.test(JSON.stringify(put.log || [])), 'the second press rolls it again, and the journal says it was rolled again'); }

console.log(bad ? `${bad} failed` : 'campaign and expansion tests passed'); process.exit(bad ? 1 : 0);
