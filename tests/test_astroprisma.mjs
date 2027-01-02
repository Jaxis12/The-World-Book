// node tests/test_astroprisma.mjs   The Astroprisma book: packs merge in book order, dice and tables roll the book's way, the star map's
// geometry, and what the server keeps of a voyage. Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build, get, AP, md, brief } = await import('../docs/worlds/astroprisma/data.js');
const { roll, fits, onTable, challenge } = await import('../docs/worlds/astroprisma/dice.js');
const { hexes, near, ringOf, toward } = await import('../docs/worlds/astroprisma/map.js');
const { rollChain } = await import('../docs/worlds/astroprisma/chain.js');
const { tidy, seeOf } = await import('../docs/js/shared/savedrules.js');

// packs: core first, expansions by number, a book in parts joined; same id replaces, add: true appends rows
const core = { format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' }, gear: [{ id: 'blaster', name: 'Blaster', dmg: '2d6' }],
  tables: [{ id: 'loot', name: 'Loot', dice: 'd6', rows: [{ roll: '1-3', text: 'A' }, { roll: '4-6', text: 'B', then: ['more'] }] }, { id: 'more', name: 'More', dice: 'd6', rows: [{ roll: '1-6', text: 'C' }] }] };
const exp2 = { format: 'world-book-pack', game: 'astroprisma', book: { id: 'two', name: 'Two', n: 2 }, gear: [{ id: 'blaster', name: 'Blaster Mk II', dmg: '3d6' }], tables: [{ id: 'loot', add: true, rows: [{ roll: '7', text: 'D' }] }] };
const exp1a = { format: 'world-book-pack', game: 'astroprisma', book: { id: 'one', name: 'One', n: 1 }, part: 1, gear: [{ id: 'visor', name: 'Visor' }] };
const exp1b = { ...exp1a, part: 2, gear: [{ id: 'boots', name: 'Boots' }] }, dnd = { format: 'world-book-pack', game: 'dnd', gear: [{ id: 'sword' }] };
build([exp2, dnd, exp1b, core, exp1a]);
ok(AP.books.map(b => b.id).join() === 'core,one,two', 'books in order, a pack of another game left out');
ok(get('gear', 'blaster').name === 'Blaster Mk II' && get('gear', 'blaster').src === 'two', 'an expansion replaces the core entry and says where it’s from');
ok(get('gear', 'visor') && get('gear', 'boots') && !get('gear', 'sword'), 'a book in two parts is joined');
ok(get('tables', 'loot').rows.map(r => r.text).join('') === 'ABD' && get('tables', 'loot').rows[2].src === 'two', 'rows added to a table');

// dice
const seq = a => { let i = 0; return () => a[i++ % a.length]; };
ok(roll('d66', seq([3, 5])).total === 35 && roll('2d6+3', seq([2, 4])).total === 9 && roll('d10', seq([10])).total === 10, 'd66, 2d6+3, d10');
ok(fits('1-3', 2) && !fits('1-3', 4) && fits('10+', 12) && fits('00', 100) && fits('5', 5) && fits('65-66', 66), 'row ranges');
const t = { dice: 'd6', rows: [{ roll: '1-3' }, { roll: '4-6' }] }, a = onTable(t, [], seq([1]));
ok(a.at === 0 && onTable(t, [0], seq([1])).at === 1, 'a row already had is skipped, the book’s way');
const c = challenge(4, 4, 'fail', seq([3, 3]));
ok(c && c.win === false, 'a tied Challenge Roll fails the roller (the house rule)');
ok(challenge(9, 0, 'fail', seq([6, 1])).win === true, 'a higher Challenge Roll wins');

// the chain: a row that says "then" rolls the next table
const steps = rollChain('loot', () => [], 0, [], seq([5]));
ok(Array.isArray(steps) && steps.length >= 1, 'a chain rolls');

// the star map
const H = hexes();
ok(H.length === 36 && H.filter(h => h.ring === 'inner').length === 6 && H.filter(h => h.ring === 'middle').length === 12, '36 hexes in three rings');
ok(near(0).sort((x, y) => x - y).join() === '1,2,3,4,5,6', 'from the star, the first move is to an inner hex');
ok(near(1).length === 5 && !near(1).includes(0) && near(21).length === 3 && near(19).length === 4 && ringOf(36) === 'outer', 'neighbours inside the map only');
ok(toward(0, 'NE') === 1 && toward(1, 'NE') === 8, 'directions');
ok(new Set(H.map(h => `${h.q},${h.r}`)).size === 36, 'no two hexes in one place');

// the server keeps a voyage: kind 'a', its own data only, who sees it
const kept = tidy('a', { g: 'astroprisma', t: 'voyage', name: 'Test', hexes: { '0:1': { name: 'X', steps: [{ table: 'loot', at: 1 }] } }, bad: () => 1, 'odd key!': 2, deep: { a: { b: { c: { d: { e: { f: { g: { h: 1 } } } } } } } } });
ok(kept.g === 'astroprisma' && kept.t === 'voyage' && kept.hexes['0:1'].steps[0].at === 1 && kept.bad == null && !('odd key!' in kept), 'a voyage is kept as plain data');
ok(JSON.stringify(kept).length < 400, 'very deep data is cut');
ok(JSON.stringify(seeOf([0, 3, 3, -1, 'x'])) === '[0,3]' && seeOf('all') === 'all' && seeOf({}) === 'none', 'who sees it');
ok(md('**a** [[g:blaster|the gun]]').includes('#/ap/gear/blaster') && brief('[[t:loot]] text') === 'loot text', 'links in the text');

// starships (made-up modules, not the book's)
const { slotted, startProblem, actionDice, fitsSlot, pay } = await import('../docs/worlds/astroprisma/starship.js');
const { hexArt } = await import('../docs/worlds/astroprisma/art.js');
const mod = (id, slot, tier, text = '') => ({ id, name: id, kind: 'module', slot, tier, text, cost: { exp: tier, scraps: tier * 10 } });
build([{ game: 'astroprisma', book: { id: 'core' }, gear: [mod('c1', 'control', 1), mod('e1', 'engines', 1, '3 Action Dice per turn.'), mod('w1', 'weapons', 1), mod('s2', 'systems', 2), mod('w3', 'weapons', 3)],
  tables: [{ id: 'ring', dice: 'd6', rows: [{ roll: '1-6', name: 'Small Planet' }] }] },
  { game: 'astroprisma', book: { id: 'tokens', n: 98 }, art: [{ id: 'black-small-planet', set: 'black', name: 'Small Planet', pic: 'data:x' }, { id: 'black-settlement', set: 'black', name: 'Settlement', pic: 'data:y' }, { id: 'black-miscellaneous-encounter-a', set: 'black', name: 'Miscellaneous Encounter A', pic: 'data:z' }] }]);
ok(slotted(['w1', 'e1', 's2', 'c1']).join() === 'c1,e1,w1,s2,,', 'a ship’s modules go to their slots');
ok(startProblem(['c1', 'e1', 'w1', 's2']) === '' && startProblem(['c1', 'e1', 'w1', 'w3']).includes('Tier') && startProblem(['w1', 'e1', 'w1', 's2']).includes('Control'), 'a new ship is three Tier 1 and one Tier 2, with a Control and Engines');
ok(actionDice(slotted(['c1', 'e1'])) === 3, 'the Engines set the Action Dice');
ok(fitsSlot(get('gear', 'w1'), 'open') && !fitsSlot(get('gear', 'c1'), 'open') && fitsSlot(get('gear', 'e1'), 'engines'), 'slot rules');
ok(pay({ exp: 5, scraps: 30 }, { exp: 3, scraps: 30 }).c.exp === 2 && pay({ exp: 1, scraps: 0 }, { exp: 3 }).why, 'paying from a sheet');
ok(hexArt({ name: 'Calorian Settlement' }, 4)?.id === 'black-settlement' && hexArt({ name: 'Raider', steps: [{ table: 'ring', at: 0 }] }, 2)?.id === 'black-small-planet' && hexArt({ name: 'Explored', hidden: true }, 1) === null, 'the map picks a token from what was found');

// fan cards: found by the gear they show or the table row they stand for (made-up cards)
const { cardFor, cardHtml } = await import('../docs/worlds/astroprisma/art.js');
build([{ game: 'astroprisma', book: { id: 'core' }, gear: [{ id: 'zap', name: 'Zap', kind: 'hack' }], tables: [{ id: 'hx', dice: 'd10', rows: [{ roll: '1', name: 'Zap' }] }] },
  { game: 'astroprisma', book: { id: 'fancards', n: 97, community: true }, art: [{ id: 'card-hacks-zap', set: 'card-hacks', name: 'Zap', gear: 'zap', rolls: ['hx:1', 'mw:1'], credit: 'A Fan', pic: 'data:z', w: 10, h: 7 }, { id: 'card-hacks-back', set: 'card-hacks', name: 'Back', pic: 'data:b' }] }]);
ok(cardFor({ gear: 'zap' })?.id === 'card-hacks-zap' && cardFor({ table: 'mw', roll: '1' })?.id === 'card-hacks-zap' && !cardFor({ table: 'hx', roll: '2' }) && !cardFor({ gear: 'nope' }), 'fan cards are found by gear or table row');
ok(cardHtml(cardFor({ gear: 'zap' })).includes('A Fan') && cardHtml(undefined) === '', 'a card shows its maker');

// a faction story on a sheet: levels done, ending, the mission in hand; junk is dropped
const { tidyStory } = await import('../docs/worlds/astroprisma/crew.js');
const st = tidyStory({ warg: { done: '2', ending: 'United', missions: 3, mission: { cells: ['a', 'b', 'c', 'd'], rolls: [1, 2, 3, 4] } }, 'bad key!': { done: 1 }, synth: 'x' });
ok(st.warg.done === 2 && st.warg.ending === 'United' && st.warg.missions === 3 && st.warg.mission.cells.length === 4 && !st['bad key!'] && !st.synth && tidyStory(null) && !Object.keys(tidyStory(null)).length, 'a faction story keeps only what it should');

// the market: what a Settlement sells, by who runs it (made-up gear)
const { soldAt, factionOf, SHOPS } = await import('../docs/worlds/astroprisma/market.js');
ok(soldAt({ where: 'Any Settlement' }, 'medusa') && soldAt({ where: 'WARG Settlements' }, 'warg') && !soldAt({ where: 'WARG Settlements' }, 'synth') && soldAt({ where: 'ISF Settlements' }, 'federation')
  && soldAt({ where: 'Corsair Settlements (only place to buy or sell)' }, 'corsair') && !soldAt({ where: 'Cloud IX Casino' }, 'corsair') && soldAt({ where: 'WARG Settlements' }, ''), 'which Settlements sell what');
ok(factionOf({ name: 'Synth Arch Settlement' }) === 'synth' && factionOf({ name: 'Medusa Sector Settlement' }) === 'medusa' && factionOf({ name: 'Old Port' }) === '', 'the faction running a Settlement, from its name');
ok(new Set(SHOPS.flatMap(s => s.kinds)).size === SHOPS.flatMap(s => s.kinds).length, 'each kind of gear is sold in one shop');

// the star map for keyboards and screen readers: every hex a named button, arrows go to the hex on screen that way
const M2 = await import('../docs/worlds/astroprisma/map.js');
const svg = M2.mapSvg({ seen: { 2: { name: 'Medusa Base', kind: 'settlement' }, 9: { name: 'Rock', kind: 'planet', placed: true } }, ship: 2, can: [1, 3], marks: { 2: 'base', 20: 'base' } });
ok(!/role="img" aria-label="The star system"/.test(svg) && /role="group"/.test(svg) && (svg.match(/role="button"/g) || []).length === 36 && (svg.match(/tabindex="0"/g) || []).length === 3, 'all 36 hexes are buttons; Tab reaches the ship’s hex and where it can go');
ok(/aria-label="Hex 2, inner ring, explored: Medusa Base, a Base, you are here"/.test(svg) && /aria-label="Hex 5, inner ring, not explored"/.test(svg) && /Hex 9, middle ring, explored: Rock \(Planet, marked by hand\)/.test(svg), 'each hex says what it is');
ok(!/Base<\/text><text[^>]*class="hm"[^>]*>◆ Base/.test(svg) && !svg.includes('◆ 2<') && svg.includes('◆ Base</text>'), 'a Base called “… Base” isn’t labelled Base twice; an empty Base hex still says so');
ok(M2.hexToward(1, 0, 1) === M2.toward(1, 'S') && M2.hexToward(1, 0, -1) === M2.toward(1, 'N') && M2.hexToward(1, 1, 0) && M2.hexToward(36, 0, -1) === null, 'arrow keys: the hex that way on screen, none off the map');

// the hologram: real names for code names, the age said plainly
build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core' }, tables: [{ id: 'loot', name: 'Loot', dice: 'd6', rows: [{ roll: '1-3', text: 'A' }, { roll: '4-6', text: 'B' }, { roll: '7', text: 'D' }] }, { id: 'more', name: 'More', dice: 'd6', rows: [{ roll: '1-6', text: 'C' }] }] }]);
const H2 = await import('../docs/worlds/astroprisma/holo.js');
ok(H2.named('Then [[t:more]], or [[t:more|that one]]; not-an-id stays.') === 'Then More, or that one; not-an-id stays.', 'table links as names');
ok(H2.named('Roll on [[t:more]] (loot)') === 'Roll on More (Loot)' && H2.agoText(1, 3) === 'Logged in cycle 1: 2 cycles ago (now cycle 3)' && H2.agoText(3, 3).startsWith('Logged this cycle') && H2.agoText(undefined, 3) === '', 'how long ago, plainly');

// printing: cards 9 to a page, the backs mirrored row by row for a long-edge flip; tile captions
const A2 = await import('../docs/worlds/astroprisma/art.js');
const cards = Array.from({ length: 4 }, (_, i) => ({ id: `card-x-${i}`, set: 'card-x', name: `X${i}`, w: 460, h: 644 }));
AP.art = [...cards, { id: 'card-x-back', set: 'card-x', name: 'X card back', w: 460, h: 644 }, { id: 'h7', set: 'hex7', name: 'Planet', ring: 'outer' }];
const pages = A2.cardPages(cards, true);
ok(pages.length === 2 && pages[1].back && pages[1].cells.length === 6 && pages[1].cells[0]?.id === 'card-x-back' && pages[1].cells[2]?.id === 'card-x-back' && pages[1].cells[3] === null && pages[1].cells[5]?.id === 'card-x-back', 'a back behind every front, rows mirrored');
ok(A2.cardPages(Array(10).fill(cards[0]), false).length === 2 && A2.tileCaption({ name: 'Planet', ring: 'outer' }) === 'Planet · outer ring' && A2.shipToken('Kestrel').includes('Kestrel'), 'pages of 9; a tile’s ring; a ship marker');
AP.art = [];

// the Roll tables page: a number you rolled picks its row; a row as a journal line, with real names
const R2 = await import('../docs/worlds/astroprisma/ref.js');
ok(R2.rowAt(get('tables', 'loot'), 5) === 1 && R2.rowAt(get('tables', 'loot'), 9) === -1 && R2.rowAt(get('tables', 'loot'), 7) === 2, 'your own roll finds its row');
ok(R2.rowLine(get('tables', 'loot'), { name: 'Cache', text: 'Find **two** crates, then [[t:more]].' }) === 'Loot: Cache: Find two crates, then More.', 'a row as one plain line');

// the chapters in full: people read the long text, the sums keep reading the short one
const { long, longCell } = await import('../docs/worlds/astroprisma/data.js'), { rowHtml } = await import('../docs/worlds/astroprisma/chain.js'), T3 = { cols: ['Goal', 'Reward'] }, mission = { cells: ['Win', '80 Scraps'], full: 'Win the race | 80 Scraps and a cheer' };
ok(long({ text: 'a', full: 'b' }) === 'b' && long({ text: 'a' }) === 'a' && long({ note: 'n', noteFull: 'm' }, 'note') === 'm' && longCell(mission, 1) === '80 Scraps and a cheer' && longCell({ cells: ['x', 'y'], full: 'one' }, 1) === 'y', 'the long text where there is one');
ok(rowHtml(T3, mission).includes('Win the race') && !rowHtml(T3, mission).includes(' | ') && rowHtml({}, { text: 'Short', full: 'Long one' }).includes('Long one'), 'rows show it, missions by column');

console.log(bad ? `${bad} failed` : 'ok: Astroprisma packs, dice, map and voyages'); process.exit(bad ? 1 : 0);
