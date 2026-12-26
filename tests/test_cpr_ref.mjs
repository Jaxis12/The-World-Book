// node tests/test_cpr_ref.mjs   Cyberpunk RED look-up: search, entry pages, versions of one thing, tables, house rulings, the little map.
// Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.addEventListener = () => {}; globalThis.document = { addEventListener() {}, visibilityState: 'visible', querySelector: () => null };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/', hostname: 'x' }; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.sessionStorage = globalThis.localStorage;
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const D = await import('../docs/worlds/cyberpunkred/data.js'), R = await import('../docs/worlds/cyberpunkred/ref.js');
D.build([{ format: 'world-book-pack', game: 'cyberpunkred', book: { id: 'core', name: 'Core', short: 'Core', n: 0 },
  rules: [{ id: 'soup', title: 'Eating soup', group: 'Kitchen', page: 4, text: 'Use a [[w:spoon]].\n\n### Hot soup\n\nBlow on it first.\n\n### Cold soup\n\nOdd, but fine.' }, { id: 'bread', title: 'Bread', group: 'Kitchen', page: 6, text: 'Goes with soup.' }],
  weapons: [{ id: 'spoon', name: 'Spoon', kind: 'melee', skill: 'Juggling', dmg: '1d6', rof: 2, hands: 1, cost: 40, tier: 'Costly', page: 7, text: 'Shiny & <sharp>.', polish: 'Every Sunday' }, { id: 'soupspoon', name: 'Soupspoon', kind: 'melee', dmg: '2d6', cost: 90, tier: 'Costly', page: 7 }],
  people: [{ id: 'cook', name: 'Cook', kind: 'person', role: 'Tech', page: 9, text: 'Knows soup.' }, { id: 'cook-2', name: 'Cook', same: 'cook', kind: 'person', page: 30, hp: 20, stats: { INT: 5, REF: 6 }, text: 'Now with a ladle.' }],
  tables: [{ id: 'stains', name: 'Stains', dice: '1d6', cols: ['1d6', 'Where'], rows: [['1-3', 'Shirt'], ['4-6', 'Shoes']], page: 8 }],
  house: [{ id: 'spoons', title: 'How many spoons', page: 7, text: '**The book says:** two numbers. **We use:** the lower one. **Why:** it fits the table.' }],
  zones: [{ id: 'pantry', name: 'Pantry', threat: 'Moderate', text: 'Dark.' }], places: [{ id: 'shelf', name: 'The Shelf', zone: 'pantry', n: 3, kind: 'bar', text: 'High up.' }],
  map: { w: 100, h: 100, shapes: [{ id: 'pantry', name: 'Pantry', kind: 'corp', n: 20000, c: [50, 50], p: [[10, 10], [90, 10], [90, 90], [10, 90]] }], roads: [], places: { 3: [40, 60] } } }]);
const ids = q => R.search(q).map(r => r.x.id);

{ const l = ids('spoon'); ok(l[0] === 'spoon' && l.includes('soupspoon') && l.includes('spoons'), `the exact name first, then the rest: ${l}`); ok(ids('ladle')[0]?.startsWith('cook') && ids('SPÓON')[0] === 'spoon', 'words inside a text, accents and capitals'); ok(!ids('zeppelin').length && !ids('').length, 'nothing is nothing'); ok(R.search('soup', 'rules').every(r => r.l === 'rules'), 'one list only'); }
{ const x = D.get('weapons', 'spoon'), f = R.factsOf('weapons', x), all = JSON.stringify(f) + R.bodyOf('weapons', x); ok(all.includes('1d6') && all.includes('Juggling') && /40/.test(all) && all.includes('Every Sunday'), 'every field, also one nobody foresaw'); ok(!all.includes('<sharp>') && !/undefined|\[object/.test(all), 'text can’t break the page'); }
{ const h = R.bodyOf('rules', D.get('rules', 'soup')); ok(h.includes('#/cpr/look/weapons/spoon') && h.includes('Hot soup'), 'links in a text, and its chapters'); }
{ const v = R.versions('people', D.get('people', 'cook')); ok(v.length === 2 && R.versions('people', D.get('people', 'cook-2')).length === 2, 'two versions are one page'); ok(R.statBlock(D.get('people', 'cook-2')).includes('20'), 'numbers in a stat block'); }
{ const r = R.ruling(D.get('house', 'spoons')); ok(/^Two numbers/.test(r.book) && /^The lower/.test(r.use) && /^It fits/.test(r.why), `what the book says, what we use, why: ${JSON.stringify(r)}`); }
{ const t = R.rollTable('tables', D.get('tables', 'stains'), { i: 1, roll: 5 }); ok(t.includes('Shoes') && /hit/.test(t), 'the row you rolled lights up'); }
{ ok(R.spotOf('zones', D.get('zones', 'pantry')).on.includes('pantry') && R.spotOf('places', D.get('places', 'shelf')).pins[0].x === 40, 'where it is'); const m = R.cityMap({ on: ['pantry'], press: true }); ok(m.includes('data-zone="pantry"') && m.includes('tabindex="0"'), 'districts to press, also by keyboard'); }
ok(R.fightLink({ cook: 2, spoon: 0 }, 'c1') === '#/cpr/fight?c=c1&foes=cook:2', R.fightLink({ cook: 2, spoon: 0 }, 'c1'));
for (const l of Object.keys(R.KIND)) for (const x of D.CPR[l] || []) { let h = ''; try { h = R.bodyOf(l, x); } catch (e) { h = `undefined ${e.message}`; } ok(!/undefined|\[object|NaN/.test(h), `${l}/${x.id}: ${h.slice(0, 120)}`); }
console.log(bad ? `${bad} of ${n} wrong` : `look-up: all ${n} good`); process.exit(bad ? 1 : 0);
