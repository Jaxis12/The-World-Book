// node tests/test_ap_expansions.mjs   Astroprisma expansions played by the whole crew: a crewmate's button runs on their page, pays from their own
// sheet and replays on the runner's page with the same dice (applyAct); game master steps stay the game master's; gifts for sheets a page can't
// change; book rows as buttons (rolls, choices, fights first, buying where the gear is sold); the stories as steps with state (the casino
// placed by its letter, Devil's Dice read by faces, the metro and V-Yen, the Server Map as a grid, 12 Gifts' tiles and ending); the
// laboratories' corridors; Renown in the shops; contraband and the casino's Lounge; Bases and the Warp Drive at the Favor the rule names.
// Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
globalThis.sessionStorage = { getItem() { return null; }, setItem() {} };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build, get } = await import('../docs/worlds/astroprisma/data.js');
const X = await import('../docs/worlds/astroprisma/expand.js');
const C = await import('../docs/worlds/astroprisma/campaign.js');
const T = await import('../docs/worlds/astroprisma/tales.js');
const K = await import('../docs/worlds/astroprisma/exkit.js');
const M = await import('../docs/worlds/astroprisma/market.js');
const { drawingHtml } = await import('../docs/worlds/astroprisma/ref.js');
const { ringOf } = await import('../docs/worlds/astroprisma/map.js');

const F = ['warg', 'federation', 'medusa', 'corsair', 'synth'];
const t = (id, rows, extra = {}) => ({ id, name: `Table ${id}`, dice: 'd6', rows, ...extra });
const r = (roll, name, extra = {}) => ({ roll: String(roll), name, text: `${name}.`, ...extra });
build([
  { game: 'astroprisma', book: { id: 'core', name: 'Core' },
    factions: F.map(f => ({ id: f, name: `Faction ${f}` })),
    enemies: [{ id: 'goon', name: 'Goon', hp: 5, stats: { vig: 1, gra: 1, min: 1, tec: 1 }, moves: [] }, { id: 'bad-boss', name: 'Bad Boss', hp: 9, moves: [] }, { id: 'bit-bot', name: 'Bit Bot', hp: 3, moves: [] }],
    roles: [{ id: 'scout', name: 'Scout', skills: [{ name: 'Nose', text: 'Gain +2 Hyperdrive every time you discover a Settlement.' }, { name: 'Other', text: 'x' }] }],
    gear: [{ id: 'pebble', name: 'Pebble', kind: 'item', text: 'made up' }, { id: 'gizmo', name: 'Gizmo', kind: 'item', cost: { serum: 5 }, text: 'Unmark 2 cells of your Cybersphere Memory Clock.' },
      { id: 'hot-box', name: 'Contraband Box', kind: 'quest', sell: { serum: 80 }, text: 'Can only be sold at Corsair Syndicate Settlements.' },
      { id: 'zapper', name: 'Zapper', kind: 'ranged', cost: { serum: 10 }, where: 'Settlements, with Renown 2', text: 'made up' },
      { id: 'warp-drive', name: 'Warp Drive', kind: 'quest', text: 'Teleports. Only in the Cargo Hold.' }, { id: 'weird-implant', name: 'Weird Implant', kind: 'cyber', cost: { exp: 5 }, where: 'Vat', text: 'made up' },
      { id: 'pass', name: 'Ride Pass', kind: 'item', text: 'made up' }, { id: 'vip', name: 'VIP Chip', kind: 'item', text: 'made up' }, { id: 'heart-hack', name: 'Heart Hack', kind: 'hack', cost: { hearts: 1 }, where: 'Any SPAWN tile', text: 'made up' }],
    rules: [{ id: 'cybersphere', title: 'Net', text: 'Once a cycle, spend 2 Energy. A 3-cell **Memory Clock**. Losing: lose 4 Energy.' },
      { id: 'hyperlight-jumps', title: 'Jumps', text: 'Find a **Warp Drive**, then upgrade it to a **Jump Drive** for 40 Scraps.' },
      { id: 'favor', title: 'Favor', text: '| Favor | What |\n|---|---|\n| 6 | You get a Warp Drive if you don’t have one yet. |' }],
    systems: [{ id: 'alpha', name: 'Alpha', roll: '1', bases: [1, 4], barriers: [2] }],
    tables: [t('cybersphere-network', [r('1-6', 'Map A', { text: 'Use (`nets` id `net-1`).' })]), t('cybersphere-encounters', [r('11-66', 'Static', { text: 'Fizz.' })], { dice: 'd66' }),
      t('matrix-node-rewards', [r('11-66', '', { text: '[[g:pebble]].', gear: ['pebble'] })], { dice: 'd66' }), t('odd-finds', [r('1-6', 'A drive', { gear: ['warp-drive'] })]),
      t('oracle-yes-no', [r('1-3', 'No'), r('4-6', 'Yes')], { group: 'oracle' })],
    nets: [{ id: 'net-1', name: 'Map A', nodes: [{ id: 'p1', row: 'top', col: 1, kind: 'port' }, { id: 'n1', row: 'middle', col: 1, kind: 'normal' }, { id: 'p2', row: 'bottom', col: 1, kind: 'port' }], links: [['p1', 'n1'], ['n1', 'p2']] }] },
  { game: 'astroprisma', book: { id: 'wanted', name: 'HUNT', n: 1 },
    rules: [{ id: 'wanted-contracts', title: 'Contracts', text: 'Take one.' }, { id: 'renown', title: 'Renown', text: 'At a Settlement roll **d10 + your Renown**. On **9 or more** a hunter attacks.' }],
    tables: [t('wanted-targets', [{ roll: '1', name: 'Big Bad', text: 'A [[e:bad-boss]].', fight: ['bad-boss'], gain: { serum: 50 }, costs: { exp: 2 }, then: ['wanted-hiding'] }]),
      t('wanted-hiding', [r('1-6', 'In a ditch')]), t('wanted-ambush', [r('1-6', 'Hunters', { fight: ['goon'], text: 'Two [[e:goon]].' })])] },
  { game: 'astroprisma', book: { id: 'genesis', name: 'LABS', n: 4 },
    rules: [{ id: 'minimas-v-signal', title: 'The Signal', text: 'A planet **2 tiles north**.' },
      { id: 'empyrean-laboratories', title: 'Labs', text: 'The plan.\n- Corridors: Gate (1) to Shed (2), to Booth (4); a corridor from Shed (2) past Lab (3) to Vat (5).\n- Vents: the Vent Room beside Lab; a branch into Booth (4).' }],
    tables: [t('empyrean-laboratories-rooms', [r(1, 'Gate'), r(2, 'Shed', { text: 'A crate. **Grab it:** gain a [[g:pebble]]. **Leave it:** nothing happens.', gear: ['pebble'] }),
      r(3, 'Lab', { text: 'Arms whirr. ROLL TECH. **Success:** +1 Hyperdrive.' }), r(4, 'Booth', { text: 'A [[e:goon]] guards 20 Serum. Beat it to take the Serum.', fight: ['goon'], gain: { serum: 20 } }), r(5, 'Vat', { text: 'You may buy Weird implants.' })], { dice: null, group: 'other' })] },
  { game: 'astroprisma', book: { id: 'cloud-ix-casino', name: 'CASINO', n: 3 },
    rules: [{ id: 'cloud-ix-casino', title: 'The letter', text: 'Steal the [[g:shiny]].' }, { id: 'cloud-ix-casino-floor', title: 'Floor', text: 'A guest [[e:goon]] has one.' }, { id: 'blind-roulette', title: 'Roulette', text: 'Pay **6 Serum**. Right: gain **5 Serum**, then double.' }, { id: 'cloud-ix-bar', title: 'The bar', text: 'A quiet bar. Drinks: [[g:pebble]] 3 Serum (made up).' }],
    gear: [{ id: 'shiny', name: 'Shiny', kind: 'narco', cost: { serum: 30 }, where: 'Lounge, Cloud IX Casino', text: 'made up' }],
    tables: [t('devils-dice', [{ roll: '666', name: 'Jackpot', text: 'Win.', gain: { serum: 100 } }, { roll: '111', name: 'Snake', text: 'Win.', gain: { serum: 10 } }, { roll: 'pair', name: 'Pair', text: 'Stake back.', gain: { serum: 4 } }, { roll: 'run', name: 'Run', text: 'Double.', gain: { serum: 8 } }], { dice: '3d6', note: 'pay 4 Serum and roll 3d6. Don’t add them up.' }),
      t('cloud-ix-blockade', [r(1, 'Sneak', { text: 'ROLL GRA. **Success:** you slip by. **Failure:** spotted.' }), r(2, 'Shoot', { text: 'Fight a [[e:goon]].', fight: ['goon'] })], { dice: null, group: 'other' }),
      t('cloud-ix-entrance', [r(1, 'Talk', { text: 'ROLL MIN. **Success:** in. **Failure:** out.' })], { dice: null, group: 'other' }),
      t('cloud-ix-turn-of-events', [r(1, 'Side A', { fight: ['goon'] }), r(2, 'Side B', { fight: ['goon'] })], { dice: null, group: 'other' }),
      t('cloud-ix-grand-finale', [r(1, 'End A', { text: 'The casino becomes a **Corsair Settlement**.' }), r(2, 'End B')], { dice: null, group: 'other' })] },
  { game: 'astroprisma', book: { id: 'sea-of-neon', name: 'NEON', n: 5 },
    rules: [{ id: 'sea-of-neon', title: 'Neon', text: 'Districts: [[t:neon-a]], [[t:neon-b]], [[t:neon-c]].' },
      { id: 'neon-metro', title: 'Metro', text: '**Red Line** (red): Alpha Ward, Beta Docks.\n**Blue Line** (blue): Beta Docks, Gamma Heights.\nA trip costs **3 Serum**. A [[g:pass]] holds 2 trips. Gamma Heights only lets in people holding a [[g:vip]].' },
      { id: 'v-yen', title: 'V-Yen', text: '1 V-Yen = **50 Serum**.' }],
    tables: [t('neon-a', [r(1, 'Shop', { text: 'Money is exchanged here.' })], { name: 'Alpha Ward', dice: null, group: 'other' }), t('neon-b', [r(1, 'Pier')], { name: 'Beta Docks', dice: null, group: 'other' }), t('neon-c', [r(1, 'Tower')], { name: 'Gamma Heights', dice: null, group: 'other' })] },
  { game: 'astroprisma', book: { id: 'vapor-space-3000', name: 'VAPOR', n: 2 },
    rules: [{ id: 'server-map', title: 'Server Map', text: 'The map.\n```\nLayer 1  Vale\nS . K\nW G .\n. a T\nLayer 2  Peak\nS . H\n```\na = [[e:bit-bot]]. A Heart: restore 2 HP, 1 Energy and gain a Digital Heart.' },
      { id: 'fairy-song-online', title: 'The game', text: 'To go back in, pay **2 Energy**.' }] },
  { game: 'astroprisma', book: { id: '12gifts', name: 'GIFTS', n: 96 },
    rules: [{ id: '12gifts', title: 'How', text: 'Start on **Tile 19**. **10 Serum per delivery**.' }, { id: '12gifts-map', title: 'Map', text: '| Tile | What is there | Day |\n|---|---|---|\n| 5 | Ice Shack | 1 |\n| 7 | Corsair Settlement: Port | 1, 2 |' },
      { id: '12gifts-day-0', title: 'Day zero', text: 'd' }, { id: '12gifts-day-1', title: 'Day one', text: 'd' }],
    tables: [t('12gifts-deliveries', [r(1, 'Gift A'), r(2, 'Gift B', { gear: ['pebble'] })], { dice: null }), t('12gifts-endings', [r('0-1', 'Sad'), r('2', 'Happy')], { dice: null })] }]);

const voyage = (d = {}) => ({ id: 'v1', owner: 1, d: { kind: 'standard', s: 0, at: 0, cycle: 3, hexes: {}, ship: { hull: 20, fuel: 20, cargo: [], crew: [], modules: [] }, sys: [{ type: 'alpha' }], log: [], ...d } });
const settle = { name: 'Port', kind: 'settlement', steps: [] };
const ann = () => ({ id: 'ann', owner: 'u1', name: 'Ann', energy: 10, exp: 9, serum: 100, scraps: 0, hp: 20, hyper: 0, stats: { vig: 1, gra: 2, min: 1, tec: 2 }, favor: {}, inv: [], cyber: [], memory: [], skills: [] });
let put = null, saved = [], acts = [], toasts = [];
const ctxOf = (runs, sheets, extra = {}) => ({ runs, sheets, put: f => { put = f; }, logLine: (v, text) => [...(v.d.log || []), { text }], saveSheet: c => saved.push(c), toast: (m, b) => toasts.push([m, b]), act: (op, said) => acts.push({ op, said }), ...extra });
const reset = () => { put = null; saved = []; acts = []; toasts = []; };

// ---- a crewmate logs into the Cybersphere: paid on their page, the same network on the runner's
let v = voyage({ at: 9, hexes: { '0:9': settle } });
reset(); X.exDo(v, { k: 'cyin', who: 'ann' }, ctxOf(false, [ann()], { atSettlement: true }));
ok(!put && acts.length === 1 && acts[0].op.op === 'ex' && acts[0].op.paid.join() === 'ann' && saved[0]?.energy === 8, 'a crewmate’s login: their own sheet pays, the rest goes to the ship as an act');
const back = X.applyAct(v, acts[0].op, { who: 'Ann', from: 'u1' });
ok(back.fields.cyber?.net === 'net-1' && back.fields.cyber.who === 'ann' && !back.fields.gifts && /^Ann: /.test(back.text), 'the runner’s page replays it: the network, no second payment');
ok(X.applyAct(v, { op: 'ex', k: 'nonsense' }) === null && X.applyAct(v, { op: 'cm', k: 'cyin' }) === null, 'other acts aren’t this file’s');
reset(); X.exDo(voyage(), { k: 'cyin', who: 'ann' }, ctxOf(false, [ann()], { atSettlement: false }));
ok(!acts.length && toasts[0]?.[1] && /Settlement/.test(toasts[0][0]), 'no silent failure: away from a Settlement it says why');
// the game master's own steps
reset(); X.exDo(voyage({ mode: 'gm' }), { k: 'flagup', f: 'warg' }, ctxOf(false, [ann()]));
ok(!acts.length && /game master/.test(toasts[0][0]), 'a game master’s step stays the game master’s');
ok(/game master/.test(X.applyAct(voyage({ mode: 'gm' }), { op: 'ex', k: 'anomaly', dest: 3 }).text), 'and an act for one changes nothing');
// the runner changes a sheet it can't save: gifts its owner's page collects
const was = ann(), now = { ...ann(), serum: 150, energy: 7, favor: { warg: -1 }, inv: [{ id: 'pebble', name: 'Pebble', n: 1 }] }, gs = K.giftsFor(was, now, 'gm');
ok(gs.length === 2 && gs[0].serum === 50 && gs[0].add.energy === -3 && gs[0].favor.warg === -1 && gs[1].item.id === 'pebble' && gs.every(g => g.to === 'ann' && g.id), 'gifts carry Serum, Energy spent, Favor and items to the owner’s page');
// the same dice on both pages
const rec = K.recorder(); const rolled = [rec(6), rec(10), rec(6)], again = K.recorder(rec.log); ok(rolled.join() === [again(6), again(10), again(6)].join(), 'a crewmate’s dice replay the same on the runner’s page');

// ---- Wanted: the reward waits for the fight
reset(); v = voyage({ at: 9, hexes: { '0:9': settle }, wanted: { open: { target: 0, rolls: {}, c: 3 } } });
X.exDo(v, { k: 'wpaid', who: 'ann' }, ctxOf(true, [ann()]));
ok(!put && /Beat the target/.test(toasts[0][0]), 'Collect the reward only after the target is beaten');
ok(!X.trackerHtml(v, true, { sheets: [ann()] }).includes('wpaid') && X.trackerHtml(voyage({ ...v.d, fight: { done: ['wanted:0'] } }), true, { sheets: [ann()] }).includes('wpaid'), 'the button shows only once the fight is won, at a Settlement');
reset(); X.exDo(voyage({ ...v.d, fight: { done: ['wanted:0'] } }), { k: 'wpaid', who: 'ann' }, ctxOf(true, [ann()]));
ok(put?.renown === 1 && saved[0]?.serum === 150 && put.wanted.done[0], 'delivered: the reward and Renown');

// ---- Renown in the shops
ok(!M.soldAt(get('gear', 'zapper'), 'warg', { renown: 1 }) && M.soldAt(get('gear', 'zapper'), 'warg', { renown: 2 }) && /Renown 2/.test(M.notSoldWhy(get('gear', 'zapper'), 'warg', { renown: 0 })), 'Renown unlocks the shops’ wanted gear, and says why not yet');
ok(M.sellsAt(get('gear', 'hot-box'), 'corsair').ok && !M.sellsAt(get('gear', 'hot-box'), '').ok && !M.sellsAt(get('gear', 'hot-box'), 'warg').ok, 'contraband sells only at the Settlements it names (not where nobody knows who runs it)');
ok(M.sellsAt(get('gear', 'hot-box'), '', null, { casino: true }).price === 40 && M.sellsAt(get('gear', 'shiny'), '', null, { casino: true }).price === 15 && !M.sellsAt(get('gear', 'gizmo'), '', null, { casino: true }).ok, 'the casino Lounge buys narcobiotics and contraband at half, rounded up');
ok(M.soldAt(get('gear', 'shiny'), '', { casino: true }) && !M.soldAt(get('gear', 'shiny'), 'warg') && !M.soldAt(get('gear', 'gizmo'), '', { casino: true }), 'the casino’s own goods are sold at the casino, not at Settlements');

// ---- Devil's Dice read by faces
const dd = get('tables', 'devils-dice');
ok(K.byFaces(dd) && dd.rows[K.facesRow(dd, [6, 6, 6])].name === 'Jackpot' && dd.rows[K.facesRow(dd, [4, 6, 4])].name === 'Pair' && dd.rows[K.facesRow(dd, [3, 1, 2])].name === 'Run' && K.facesRow(dd, [1, 3, 6]) === -1, 'Devil’s Dice: triples, pairs and runs, else nothing');

// ---- the Cloud IX: placed by its letter, the dice played at the casino
v = voyage({ at: 9, hexes: { '0:9': settle } });
let m = X.onMove(v, 0, 9, v.d.hexes, { entry: settle });
const cx = m.fields.stories?.['cloud-ix-casino'];
ok(cx && cx.place && ringOf(cx.place) === 'outer' && m.fields.hexes[`0:${cx.place}`]?.story === 'cloud-ix-casino', 'the letter places the casino on the closest empty Outer Ring tile');
v = voyage({ at: cx.place, hexes: m.fields.hexes, stories: { 'cloud-ix-casino': { ...cx, step: 3, inside: true } } });
reset(); X.exDo(v, { k: 'tale', id: 'cloud-ix-casino', do: 'dice', who: 'ann' }, ctxOf(true, [ann()]));
ok(put?.stories['cloud-ix-casino'].dice && saved[0] && saved[0].serum >= 96, 'Devil’s Dice at the casino: the stake taken, the faces read, paid out');
ok(T.isCasino(v.d.hexes[`0:${cx.place}`]) && T.casinoOpen(v, v.d.hexes[`0:${cx.place}`]), 'the casino’s shops are open once the crew is inside');
reset(); X.exDo(v, { k: 'tale', id: 'cloud-ix-casino', do: 'next' }, ctxOf(true, [ann()]));
ok(!put && /Shiny/.test(toasts[0][0]), 'a step can’t be skipped without doing it');
reset(); X.exDo(v, { k: 'tale', id: 'cloud-ix-casino', do: 'skip' }, ctxOf(true, [ann()]));
ok(put?.stories['cloud-ix-casino'].step === 4 && /skipped/.test(put.log.at(-1).text), 'the game master may skip it, and the journal says so');
reset(); X.exDo(v, { k: 'tale', id: 'cloud-ix-casino', do: 'skip' }, ctxOf(false, [ann()]));
ok(/Only whoever runs/.test(toasts[0]?.[0] || '') || /Only whoever runs/.test(X.applyAct(v, acts[0]?.op || { op: 'ex', k: 'tale', id: 'cloud-ix-casino', do: 'skip' }).text), 'but not a crewmate');

// ---- the Sea of Neon: placed, the metro, V-Yen, a gated district
v = voyage({ at: 12, stories: { 'sea-of-neon': { step: 0, c: 1 } } });
reset(); X.exDo(v, { k: 'tale', id: 'sea-of-neon', do: 'place', n: 12 }, ctxOf(true, [ann()]));
ok(put.stories['sea-of-neon'].place === 12 && put.stories['sea-of-neon'].district === 'neon-a' && put.hexes['0:12']?.kind === 'planet', 'the city goes on the hex the crew picks, starting in the first district');
v = voyage({ ...v.d, ...put });
ok(T.metroLines().map(l => l.stops.join('+')).join() === 'neon-a+neon-b,neon-b+neon-c', 'the metro lines read from the rule');
reset(); X.exDo(v, { k: 'tale', id: 'sea-of-neon', do: 'go', to: 'neon-c', who: 'ann' }, ctxOf(true, [ann()]));
ok(!put && /line/.test(toasts[0][0]), 'no line from here goes there');
reset(); X.exDo(v, { k: 'tale', id: 'sea-of-neon', do: 'go', to: 'neon-b', who: 'ann' }, ctxOf(true, [ann()]));
ok(put.stories['sea-of-neon'].district === 'neon-b' && saved[0].serum === 97, 'a metro trip: the district changes, the fare is paid');
v = voyage({ ...v.d, ...put }); reset(); X.exDo(v, { k: 'tale', id: 'sea-of-neon', do: 'go', to: 'neon-c', who: 'ann' }, ctxOf(true, [ann()]));
ok(!put && /VIP Chip/.test(toasts[0][0]), 'a district for card holders only');
v = voyage({ ...v.d, stories: { 'sea-of-neon': { ...v.d.stories['sea-of-neon'], district: 'neon-a' } } }); reset(); X.exDo(v, { k: 'tale', id: 'sea-of-neon', do: 'swap', how: 'buy', who: 'ann' }, ctxOf(true, [ann()]));
ok(put.stories['sea-of-neon'].vyen === 1 && saved[0].serum === 50, 'V-Yen bought at the rate the rule names, kept with the story');

// ---- Vapor Space: the Server Map as a grid you walk
ok(T.serverMap().length === 2 && T.serverMap()[0].rows[0].join('') === 'S.K', 'the Server Map read layer by layer from its drawing');
ok(/<table class="ap-gridmap"/.test(drawingHtml('Layer 1  Vale\nS . K\nW G .')) && !/S \. K W/.test(drawingHtml('Layer 1  Vale\nS . K\nW G .')), 'the rule page draws it as a grid, not one line');
v = voyage({ stories: { 'vapor-space-3000': { step: 0 } } });
reset(); X.exDo(v, { k: 'tale', id: 'vapor-space-3000', do: 'enter' }, ctxOf(true, [ann()]));
v = voyage({ ...v.d, ...put }); ok(v.d.stories['vapor-space-3000'].in && v.d.stories['vapor-space-3000'].r === 0, 'into the game on the Spawn tile');
reset(); X.exDo(v, { k: 'tale', id: 'vapor-space-3000', do: 'go', r: 1, c: 0 }, ctxOf(true, [ann()]));
ok(!put && /wall/i.test(toasts[0][0]), 'walls stop you');
reset(); X.exDo(v, { k: 'tale', id: 'vapor-space-3000', do: 'go', r: 0, c: 1 }, ctxOf(true, [ann()])); v = voyage({ ...v.d, ...put });
reset(); X.exDo(v, { k: 'tale', id: 'vapor-space-3000', do: 'go', r: 0, c: 2 }, ctxOf(true, [ann()])); v = voyage({ ...v.d, ...put });
ok(v.d.stories['vapor-space-3000'].keys === 1, 'a key picked up');
reset(); X.exDo(v, { k: 'tale', id: 'vapor-space-3000', do: 'go', r: 1, c: 2 }, ctxOf(true, [ann()])); v = voyage({ ...v.d, ...put });
reset(); X.exDo(v, { k: 'tale', id: 'vapor-space-3000', do: 'go', r: 1, c: 1 }, ctxOf(true, [ann()])); v = voyage({ ...v.d, ...put });
ok(v.d.stories['vapor-space-3000'].keys === 0 && v.d.stories['vapor-space-3000'].open?.['0:1:1'], 'a key opens a gate');

// ---- 12 Gifts: tiles put on the map day by day, deliveries counted, the ending from the count
v = voyage({ quests: [] });
reset(); X.exDo(v, { k: 'tale', id: '12gifts', do: 'start' }, ctxOf(true, [ann()])); v = voyage({ ...v.d, ...put });
reset(); X.exDo(v, { k: 'tale', id: '12gifts', do: 'next' }, ctxOf(true, [ann()])); v = voyage({ ...v.d, ...put });
reset(); X.exDo(v, { k: 'tale', id: '12gifts', do: 'next' }, ctxOf(true, [ann()])); v = voyage({ ...v.d, ...put });
ok(v.d.hexes['0:5']?.name === 'Ice Shack' && v.d.hexes['0:7']?.kind === 'settlement' && v.d.hexes['0:7'].faction === 'corsair', 'a day’s tiles go on the map');
for (const i of [0, 1]) { reset(); X.exDo(v, { k: 'tale', id: '12gifts', do: 'gift', i, how: 'delivered', who: 'ann' }, ctxOf(true, [ann()])); v = voyage({ ...v.d, ...put }); }
reset(); X.exDo(v, { k: 'tale', id: '12gifts', do: 'end' }, ctxOf(true, [ann()]));
ok(put.stories['12gifts'].end === 'Happy', 'the ending read from the deliveries');

// ---- the laboratories: corridors, vents, a room's roll, a choice, a reward after its fight, a shop in a room
const P = { table: 'empyrean-laboratories-rooms', rule: 'empyrean-laboratories', plan: true };
ok(X.placeLinks(P, 0).join() === '1,3' && X.placeLinks(P, 1).join() === '0,2' && X.placeLinks(P, 2).join() === '1,4', 'Go to follows the corridors');
ok(X.placeLinks(P, 2, { vent: true }).includes(3), 'the vents join their rooms once the crew can use them');
const at = { genesis: { s: 0, n: 3 }, at: 3 };
v = voyage({ ...at, walk: { genesis: { at: 1, seen: { 1: true }, took: {} } } });
let html = X.trackerHtml(v, true, { sheets: [ann()] });
ok(html.includes('Grab it') && html.includes('Leave it'), 'a choice room shows every choice');
v = voyage({ ...at, walk: { genesis: { at: 2, seen: {}, took: {} } } });
ok(X.trackerHtml(v, true, { sheets: [ann()] }).includes('Roll TECH'), 'a room’s ROLL TECH is a button');
reset(); X.exDo(v, { k: 'row', key: 'walk:genesis:2', src: 't|empyrean-laboratories-rooms|2', part: 'r0', who: 'ann' }, ctxOf(true, [ann()]));
ok(put.exdone?.['walk:genesis:2:r0'] && /TECH|Tech/.test(put.log.at(-1).text), 'rolled and recorded, once');
const once = put; reset(); X.exDo(voyage({ ...v.d, ...once }), { k: 'row', key: 'walk:genesis:2', src: 't|empyrean-laboratories-rooms|2', part: 'r0', who: 'ann' }, ctxOf(true, [ann()]));
ok(!put && /done already/.test(toasts[0][0]), 'not twice');
v = voyage({ ...at, walk: { genesis: { at: 3, seen: {}, took: {} } } });
reset(); X.exDo(v, { k: 'row', key: 'walk:genesis:3', src: 't|empyrean-laboratories-rooms|3', part: 'p', who: 'ann', fk: 'x:walk:genesis:3' }, ctxOf(true, [ann()]));
ok(!put && /fight/i.test(toasts[0][0]), 'a reward waits for its fight');
reset(); X.exDo(voyage({ ...v.d, fight: { done: ['x:walk:genesis:3'] } }), { k: 'row', key: 'walk:genesis:3', src: 't|empyrean-laboratories-rooms|3', part: 'p', who: 'ann', fk: 'x:walk:genesis:3' }, ctxOf(true, [ann()]));
ok(put && saved[0]?.serum === 120, 'and is taken once the fight is won');
v = voyage({ ...at, walk: { genesis: { at: 4, seen: {}, took: {} } } });
ok(X.trackerHtml(v, true, { sheets: [ann()] }).includes('data-ex-buy="weird-implant"'), 'the implants sold in a room');
reset(); X.exDo(v, { k: 'buy', g: 'weird-implant', who: 'ann' }, ctxOf(true, [ann()]));
ok(saved[0]?.cyber.includes('weird-implant') && saved[0].exp === 4, 'bought for its cost and installed');
reset(); X.exDo(voyage(), { k: 'buy', g: 'weird-implant', who: 'ann' }, ctxOf(true, [ann()]));
ok(!saved.length && /isn’t sold here/.test(toasts[0][0]), 'not sold anywhere else');

// ---- the Cybersphere: NetLink-like gear, the scar when the clock fills, a lost fight
v = voyage({ cyber: { net: 'net-1', at: 'n1', in: 'p1', clock: 2, seen: {}, got: {}, c: 3, who: 'ann' } });
reset(); X.exDo(v, { k: 'netlink', g: 'gizmo', who: 'ann' }, ctxOf(true, [{ ...ann(), inv: [{ id: 'gizmo', name: 'Gizmo', n: 1 }] }]));
ok(put.cyber.clock === 0 && saved[0].inv.length === 0, 'gear that unmarks the Memory Clock is used up for it');
reset(); const sc = X.exDo(v, { k: 'cyclock', by: 1 }, ctxOf(true, [ann()]));
ok(sc?.scar && put.cyber.wiped?.who === 'ann' && X.trackerHtml(voyage({ cyber: put.cyber }), false, { sheets: [ann()] }).includes('data-scar="1"'), 'a full Memory Clock offers the Abyssal Scar roll to whoever bears it');
reset(); X.exDo(v, { k: 'cylost' }, ctxOf(true, [ann()]));
ok(saved[0]?.energy === 6 && !put.cyber.net && /No Abyssal Scar/.test(put.log.at(-1).text), 'a lost Cybersphere fight: thrown out, Energy lost, no scar');

// ---- moving: the Navigator-like skill, the Renown check is always logged
m = X.onMove(voyage({ renown: 1 }), 0, 9, { '0:9': settle }, { entry: settle, sheets: [{ ...ann(), skills: ['Nose'] }], rng: () => 1 });
ok(m.fields.gifts?.[0]?.add?.hyper === 2 && /Nose/.test(m.text), 'a skill’s Hyperdrive for a Settlement found, as a gift its owner collects');
ok(/Renown check/.test(m.text) && /no hunters/.test(m.text), 'the Renown check at a Settlement is in the journal, hit or miss');
ok(!X.onMove(voyage({ hexes: { '0:9': settle } }), 0, 9, { '0:9': settle }, { entry: settle, sheets: [{ ...ann(), skills: ['Nose'] }] }).fields.gifts, 'only for a Settlement found for the first time');
{ const at = n => { reset(); X.exDo(voyage({ mode: 'gm', flagships: { warg: { s: 0, n: 7 } } }), { k: 'flagmove', f: 'warg', n }, ctxOf(true, [ann()])); return put?.flagships?.warg?.n; }, { near } = await import('../docs/worlds/astroprisma/map.js'), far = [...Array(20).keys()].find(n => n > 0 && n !== 7 && !near(7).includes(n)); ok(at(near(7).find(n => n > 0)) > 0 && at(far) === undefined, 'a flagship is moved one hex at a time'); }
ok(JSON.stringify(X.mapMarks(voyage({ flagships: { warg: { s: 0, n: 7 }, synth: { down: 0 } } }))) === '{"7":"warg"}', 'an alerted flagship for the map');
ok(X.foughtThisCycle(voyage({ cycle: 3, log: [{ c: 3, text: 'A fight ended: won.' }] })) && !X.foughtThisCycle(voyage({ cycle: 3, log: [{ c: 2, text: 'A fight ended: won.' }] })), '“fought a combat this cycle” from the journal');

// ---- Bases and Barriers, the Warp Drive
const cv = voyage({ kind: 'campaign', claims: { '0:1': 'warg' } });
ok(C.arriveBase(cv, 0, 1, ['synth']).entry?.base && !C.arriveBase(cv, 0, 1, ['synth']).open && C.arriveBase(cv, 0, 1, ['warg']).open && C.arriveBase(cv, 0, 5).entry === null, 'entering a Base is arriving at it, members only');
ok(!C.canEnter(cv, 0, 2).ok && C.enterable(cv, 0, [1, 2, 3]).join() === '1,3', 'a Barrier can’t be entered');
ok(C.warpFavor() === 6 && C.warpSources().tables.some(x => x.id === 'odd-finds'), 'where a Warp Drive comes from, read from the rules and tables');
const rich = { ...ann(), favor: { synth: 6 } };
ok(C.warpDue(voyage(), [rich])?.f === 'synth' && !C.warpDue(voyage({ ship: { cargo: [{ id: 'warp-drive' }] } }), [rich]) && !C.warpDue(voyage(), [ann()]), 'at the Favor the rule names, once, if the crew has none');
reset(); C.campaignClick({ dataset: { cmWarp: 'synth' }, disabled: false }, voyage(), ctxOf(false, [rich]));
const wa = C.applyAct(voyage(), acts[0]?.op, { who: 'Ann' });
ok(acts[0]?.op.op === 'cm' && wa.ship.cargo.some(x => x.id === 'warp-drive') && wa.fields.warpGot, 'a crewmate can take it: the runner’s page puts it in the Cargo Hold');

// ---- a lost Cybersphere fight's End it button, and a Combat Sim isn't a combat for the anomaly
reset(); X.expandClick({ dataset: { exCylost: '' } }, voyage({ cyber: { net: 'net-1', at: 'n1', c: 3, who: 'ann' } }), ctxOf(true, [ann()]));
ok(put && !put.cyber.net && saved[0]?.energy === 6, 'End it: thrown out of the network, Energy lost');
reset(); X.expandClick({ dataset: { exCylost: '' } }, voyage({ cyber: { net: 'net-1', at: 'n1', c: 3, who: 'ann' } }), ctxOf(false, [ann()]));
ok(acts[0]?.op.k === 'cylost' && saved[0]?.energy === 6, 'and from a crewmate’s page, paid from their own sheet');
ok(!X.foughtThisCycle(voyage({ fight: { on: true, sim: true } })) && X.foughtThisCycle(voyage({ fight: { on: true } })), 'a Combat Sim isn’t a fight for “fought this cycle”');

// ---- negative Favor: no going into that faction's Settlements
const port = { name: 'Port', kind: 'settlement', faction: 'warg' }, sv = voyage({ hexes: { '0:9': port } });
const hated = { ...ann(), name: 'Hated', favor: { warg: -1 } }, liked = { ...ann(), id: 'b', name: 'Liked' };
ok(!C.settleEntry(sv, 0, 9, [hated]).open && C.settleEntry(sv, 0, 9, [hated, liked]).open && C.settleEntry(sv, 0, 9, [hated, liked]).barred.join() === 'Hated' && C.settleEntry(sv, 0, 9, [liked]).why === '', 'negative Favor keeps that Spacefarer out; with nobody allowed in the ship can’t dock');
ok(C.canEnter(sv, 0, 9, [hated]).ok && C.canEnter(sv, 0, 9, [hated]).settle?.open === false && C.settleEntry(voyage({ hexes: { '0:9': { name: 'Port', kind: 'settlement' } } }), 0, 9, [hated]).open, 'the hex can still be flown to; with no ruling faction known nobody is kept out');

// ---- the Hangar's upgrade never greyed out without a reason
const { hangarView } = await import('../docs/worlds/astroprisma/starship.js');
const poor = { ...ann(), scraps: 0 }, hv = (c, o) => hangarView(voyage({ purse: { scraps: 999 }, ship: { hull: 20, fuel: 20, cargo: [{ id: 'warp-drive' }], crew: [], modules: [] } }), c, o);
const h1 = hv(poor, { purse: true }), h2 = hv(poor, {});
ok(h1.includes('data-hg="hyperlight"') && (/has 0 Scraps/.test(h1) && h1.includes('data-hgpurse') && /captain/.test(h2) && !h2.includes('data-hgpurse')), 'a greyed upgrade says why, and the captain may pay from the crew purse');

ok(M.soldAt(get('gear', 'pebble'), '', { casino: true }) && M.casinoGoods().has('pebble'), 'a drink the casino’s pages price is sold at the casino, though its own entry names no shop');
console.log(bad ? `${bad} failed` : 'expansion play tests passed'); process.exit(bad ? 1 : 0);
