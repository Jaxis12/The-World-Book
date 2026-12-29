// node tests/test_cpr_solo.mjs   Cyberpunk RED solo play: the Oracle's two-way tables, chains of tables, a gun's extra, a clock.
// Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.addEventListener = () => {}; globalThis.document = { addEventListener() {}, visibilityState: 'visible', querySelector: () => null };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/', hostname: 'x' }; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.sessionStorage = globalThis.localStorage;
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const D = await import('../docs/worlds/cyberpunkred/data.js'), S = await import('../docs/worlds/cyberpunkred/solo.js');
const t = (id, dice, cols, rows, more = {}) => ({ id, name: id, dice, cols, rows, ...more });
D.build([{ format: 'world-book-pack', game: 'cyberpunkred', book: { id: 'core', name: 'Core', short: 'Core', n: 0 }, rules: [], weapons: [{ id: 'spoon', name: 'Spoon', skill: 'Handgun' }, { id: 'ladle', name: 'Ladle', skill: 'Juggling' }],
  tables: [t('soup-oracle', '1d100', ['How likely', 'No', 'Maybe', 'Yes'], [['Sure', '1–5', '6–10', '11–100'], ['Never', '1-90', '91-95', '96-100']]), t('stains', '1d6', ['1d6', 'Where'], [['1-3', 'Shirt'], ['4-6', 'Shoes']], { note: 'Odd. **Next:** [[t:coin]]. On a 4: [[t:stains]].' }),
    t('coin', '1d10', ['Roll', 'What', 'Next'], [['Evens', 'Fine', '[[t:stains]]'], ['Odds', 'Bad', 'The end']]), t('gunpath-attachments-handgun', '1d6', ['1d6', 'What', 'Cost'], [['1-6', 'A bow', '+1eb']]), t('gunpath-weapon-name', '1d6', ['1d6', 'Name'], [['1-6', 'Bob']])] }]);
const T = id => D.get('tables', id), at = x => () => x;

ok(S.across(T('soup-oracle')) && !S.across(T('stains')) && !S.across(T('coin')), 'which tables read across');
ok(S.rollAcross(T('soup-oracle'), 0, at(0)).words === 'No' && S.rollAcross(T('soup-oracle'), 0, at(.999)).words === 'Yes' && S.rollAcross(T('soup-oracle'), 1, at(.92)).words === 'Maybe', 'the row chosen, the column rolled');
for (let i = 0; i < 2; i++) for (let r = 0; r < 100; r++) ok(S.rollAcross(T('soup-oracle'), i, at(r / 100)).col > 0, `row ${i}, roll ${r + 1} lands somewhere`);
for (let r = 0; r < 10; r++) { const x = S.rollRow(T('coin'), at(r / 10)); ok(x.row?.[0] === (x.roll % 2 ? 'Odds' : 'Evens'), `evens or odds for ${x.roll}`); }
ok(S.onward(T('stains'), T('stains').rows[0]).join() === 'coin', 'the note says what is next, once'); ok(S.onward(T('coin'), T('coin').rows[0]).join() === 'stains' && !S.onward(T('coin'), T('coin').rows[1]).length, 'the row says it, or that it ends');
ok(S.said(T('coin').rows[0]).join() === 'Fine', 'the address of the next table is no answer');
const gun = w => [{ row: ['1', 'Me', ''] }, { row: ['1', `[[w:${w}]]`, '5eb'] }, { row: ['1', 'Poor', ''] }];
ok(S.gunNext(gun('spoon')).join() === 'gunpath-attachments-handgun' && S.gunNext(gun('ladle')).join() === 'gunpath-weapon-name', 'the extra hangs on the Skill; no table for it, then the name'); ok(!S.gunNext([...gun('ladle'), { id: 'gunpath-weapon-name' }]).length, 'a gun is finished, also without an extra');
ok(S.tick(4, at(0)).left === 0 && S.tick(4, at(.5)).left === 4 && S.tick(3, at(.5)).rolls.length === 3, 'every 1 leaves the clock');
console.log(bad ? `${bad} of ${n} wrong` : `solo play: all ${n} good`); process.exit(bad ? 1 : 0);
