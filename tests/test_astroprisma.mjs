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
console.log(bad ? `${bad} failed` : 'ok: Astroprisma packs, dice, map and voyages'); process.exit(bad ? 1 : 0);
