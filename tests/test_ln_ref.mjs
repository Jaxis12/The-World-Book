// node tests/test_ln_ref.mjs   Lancer's library: rolling on every sort of table, search and filters, a tier's numbers, and every entry of every list drawn without a leftover.
// Made-up content only: the real books stay private.
globalThis.window = globalThis; for (const n of ['addEventListener', 'removeEventListener', 'dispatchEvent']) globalThis[n] = () => {};
globalThis.document = { addEventListener() {}, removeEventListener() {}, visibilityState: 'visible', querySelector: () => null, body: { dataset: {}, classList: { toggle() {} } } };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/', hostname: 'x' }; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.sessionStorage = globalThis.localStorage;
globalThis.history = { state: null, replaceState(_, __, to) { location.hash = to; } };
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } }, at = x => () => x, same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}`);
const D = await import('../docs/worlds/lancer/data.js'), W = await import('../docs/worlds/lancer/refdraw.js'), R = await import('../docs/worlds/lancer/refroll.js'), L = await import('../docs/worlds/lancer/reflist.js'), P = await import('../docs/worlds/lancer/refpic.js'), E = await import('../docs/worlds/lancer/enemies.js'), { entryPage } = await import('../docs/worlds/lancer/ref.js');

const spoon = { id: 'spoon', name: 'Long Spoon', maker: 'teapot', mount: 'Aux', type: 'Melee', range: [['Threat', 1]], damage: [['1d3', 'Kinetic']], tags: [['sticky', 2]], effect: 'Stirs.\n\n- **Fast:** round and round', page: 3 }, foe = { id: 'moth', name: 'Moth', role: 'Striker', text: 'Eats wool.', tactics: 'Go for the socks.', tiers: [{ hull: 1, hp: 5, evasion: 8 }, { hull: 2, hp: 7, evasion: 9 }, { hull: 3, hp: 9, evasion: 10 }], base: ['moth--dust'], optional: ['moth--flap'], page: 9 };
const table = (id, dice, cols, rows, more = {}) => ({ id, name: `Table ${id}`, dice, cols, rows, page: 1, ...more });
D.build([{ format: 'world-book-pack', game: 'lancer', book: { id: 'core', name: 'Core', short: 'Core', n: 0 },
  rules: [{ id: 'two', name: 'Second', group: 'Tea', order: 2, text: 'Then [[w:spoon]].', page: 2 }, { id: 'one', name: 'First', group: 'Tea', order: 1, text: 'Pour. See [[n:moth|a moth]].', page: 1 }], tags: [{ id: 'sticky', name: 'Sticky X', text: 'Stays for X rounds.' }],
  makers: [{ id: 'teapot', name: 'Teapot Works', text: 'They make pots.' }], weapons: [spoon, { id: 'ladle', name: 'Ladle', maker: 'teapot', mount: 'Heavy', type: 'Melee', range: [['Threat', 2]], damage: [['2d6', 'Energy']], effect: 'Also known to use a spoon.' }], systems: [{ id: 'lid', name: 'Lid', sp: 2, maker: 'teapot', effect: 'Shuts.' }],
  frames: [{ id: 'kettle', name: 'Kettle', maker: 'teapot', role: ['Support'], size: 1, hp: 10, armor: 1, evasion: 8, speed: 4, mounts: ['Main', 'Aux'], traits: [{ id: 'warm', name: 'Warm' }], 'trait-warm': 'Never cold.', core: { name: 'Whistle', text: 'Loud, very.' }, 'core-active': 'Everybody hears it.', license: [['spoon'], ['frame', 'lid'], ['ladle']], page: 4 }],
  npcs: [foe], features: [{ id: 'moth--dust', name: 'Dust', of: 'moth', kind: 'Weapon', base: true, effect: 'Deals 2/3/4 Kinetic.' }, { id: 'moth--flap', name: 'Flap', of: 'moth', kind: 'Trait', base: false, effect: 'Flies away.' }, { id: 'old--grey', name: 'Grey', of: 'old', kind: 'Trait', base: true, effect: 'Is grey.' }], templates: [{ id: 'old', name: 'Old', text: 'Has seen things.', base: ['old--grey'] }],
  tables: [table('plain', '1d6', ['1d6', 'What'], [['1-3', 'Milk'], ['4-6', 'Sugar']]), table('each', '1d2', ['1d2', 'Hat', 'Shoe'], [['1', 'Red', 'Left'], ['2', 'Blue', 'Right']], { perColumn: true, times: { Hat: 2 } }), table('worst', '1d6', ['Lowest die', 'What'], [['5-6', 'Fine'], ['2-4', 'Bent'], ['1', 'Broken'], ['Multiple 1s', 'Gone']]),
    table('both', '1d4', ['1d4', '1-2', '3-4'], [['1-2', 'A', 'B'], ['3-4', 'C', 'D']], { columnDice: '1d4' }), table('cards', undefined, ['Card', 'What'], [['2-10', 'Small'], ['Jack, Queen, King', 'Tall'], ['Ace', 'Sharp']], { draw: 'spades' }), table('fixed', undefined, ['Name', 'Size'], [['Pot', '1']])],
  factions: [{ id: 'club', name: 'The Club', kind: 'Guild', text: 'Meets on Mondays.', shoeSize: 44 }] }]);
const T = id => D.get('tables', id), fell = (id, r, o = {}) => R.roll(T(id), { rnd: at(r), ...o });

// ---- rolling
for (let i = 0; i < 6; i++) same(fell('plain', i / 6).words[0][1], i < 3 ? 'Milk' : 'Sugar', `a roll of ${i + 1}`);
same(fell('each', 0).words, [['Hat', 'Red'], ['Hat', 'Red'], ['Shoe', 'Left']], 'every column its own roll, one of them twice'); same(fell('each', .9).hits, [[1, 1], [1, 1], [1, 2]], 'which cells light up');
ok(fell('worst', 0).words[0][1] === 'Broken' && fell('worst', 0, { dice: 2 }).words[0][1] === 'Gone', 'the lowest die, and more than one 1'); let k = 0; ok(R.roll(T('worst'), { dice: 2, rnd: () => [.9, .3][k++] }).words[0][1] === 'Bent', 'the lower of two');
same(fell('both', .9).words, [['', 'D']], 'a die for the column and one for the row'); same(fell('both', 0).hits, [[0, 1]], 'its cell');
const drawn = []; for (let i = 0; i < 13; i++) { const c = R.roll(T('cards'), { gone: drawn }); ok(c.words.length === 1 && !drawn.includes(c.card), `card ${i + 1}`); drawn.push(c.card); } ok(R.roll(T('cards'), { gone: drawn }).card === null, 'no card twice, then the suit is used up');
ok(R.canRoll(T('plain')) && !R.canRoll(T('fixed')) && R.inCards('2-10', '7') && !R.inCards('2-10', 'Jack') && R.inCards('Jack, Queen, King', 'Queen'), 'what can be rolled, what a card matches');

// ---- lists
const all = D.LN.weapons, ids = l => l.map(x => x.id); same(ids(L.pick('weapons', all, { q: 'spoon' })), ['spoon', 'ladle'], 'a name comes before a mention'); same(ids(L.pick('weapons', all, { size: 'Heavy' })), ['ladle'], 'a filter'); same(ids(L.pick('weapons', all, { q: 'nowhere' })), [], 'nothing found');
same(ids(W.sorted('rules', D.LN.rules)), ['one', 'two'], 'rules in reading order'); const f = W.INFO.weapons.filters.find(x => x.key === 'damage'); same(L.choices(f, all).map(c => c[0]), ['Energy', 'Kinetic'], 'what a filter offers'); ok(W.around(all[1], 'spoon').includes('spoon'), 'the words around a hit');
L.keep('#/ln/look/weapons', { q: 'a b', size: '' }); same(location.hash, '#/ln/look/weapons?q=a+b', 'what is asked stands in the address');

// ---- enemies: one tier at a time
same([1, 2, 3].map(t => W.atTier('Deals 2/3/4 Kinetic.', t).replace(/\*/g, '')), ['Deals 2 Kinetic.', 'Deals 3 Kinetic.', 'Deals 4 Kinetic.'], 'a tier’s own number'); ok(W.atTier('2/3/4', 0) === '2/3/4', 'all tiers as printed');
ok(E.numbers(foe, 2).includes('>7<') && !E.numbers(foe, 2).includes('>5<') && ['>5<', '>7<'].every(s => E.numbers(foe, 0).includes(s)), 'the numbers of a tier, or of all');

// ---- pictures only on the entry they belong to
const pic = { pic: 'data:,', w: 2, h: 3 }; D.LN.art.push({ id: 'vehicle', ...pic }, { id: 'weapons:spoon', rim: 'data:,', ...pic }); D.LN.by.art = new Map(D.LN.art.map(a => [a.id, a]));
ok(!P.picFor('tags', { id: 'vehicle' }), 'an id that only sounds alike gets no picture'); if (D.get('art', 'vehicle')) { ok(P.picFor('templates', { id: 'vehicle' }), 'the template does'); ok(P.inSky('weapons', spoon).list === 'weapons' && P.inSky('frames', spoon) === '', 'a cut-out stands in the sky, on its own list only'); }

// ---- every entry of every list, drawn. A page is a string here; the few elements it asks for are stand-ins.
const el = () => { const e = { innerHTML: '', dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, style: {}, cells: [], hidden: false, textContent: '', addEventListener() {}, setAttribute() {}, getAttribute: () => '1', append() {}, focus() {}, insertAdjacentHTML(_, h) { this.innerHTML += h; }, querySelectorAll: () => [], kids: [], querySelector(s) { if (/ln-fig|shuffle|dice/.test(s)) return null; const c = el(); this.kids.push(c); return c; } }; return e; };
const text = e => e.innerHTML + e.kids.map(text).join(' '); let drawnPages = 0;
for (const list of D.LISTS) if (list !== 'art') for (const x of D.LN[list]) {
  const root = el(), site = { setTitle() {}, view: { set innerHTML(h) { root.innerHTML = h; }, firstElementChild: root } }; let h = ''; try { entryPage(site, list, x); h = text(root); } catch (e) { ok(false, `${list}/${x.id}: ${e.message}`); continue; } drawnPages++;
  const words = h.replace(/<[^>]+>/g, ' '); ok(!/\[\[|\]\]|undefined|\[object|NaN|\*\*/.test(words), `${list}/${x.id} has a leftover`); ok(words.includes(x.name), `${list}/${x.id} says its name`);
  if (list === 'factions') ok(words.includes('44') && /shoe size/i.test(words), 'a field nobody planned for still shows'); if (list === 'frames') ok(['Never cold.', 'Loud, very.', 'Everybody hears it.', 'Long Spoon', 'Lid', 'Ladle'].every(s => words.includes(s)), 'a frame with its core system and its license'); if (list === 'weapons' && x.id === 'spoon') ok(words.includes('Kettle') && words.includes('Teapot Works'), 'whose license, and who makes it');
}
ok(drawnPages >= 20, `pages drawn: ${drawnPages}`);
console.log(bad ? `${bad} of ${n} wrong` : `library: all ${n} good, ${drawnPages} pages drawn`); process.exit(bad ? 1 : 0);
