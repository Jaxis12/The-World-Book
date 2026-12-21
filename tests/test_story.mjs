// node tests/test_story.mjs  -- the story: who sees what, links between names, undo, two devices, and settings that follow a code.
globalThis.location ??= { hostname: 'example.test', hash: '' }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} }, setAttribute() {}, append() {}, dataset: {} }), body: { append() {} }, head: { append() {} }, querySelector: () => null, documentElement: { dataset: {} } };
globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.setInterval = () => 0;
const { viewFor, merge, spot, tidy, tidySee, webLink, COLORS } = await import('../docs/js/shared/savedrules.js'), { linkIndex, findLinks, mentions } = await import('../docs/js/shared/textlinks.js'), { Book } = await import('../docs/js/shared/saved.js');

let fail = 0;
const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) { fail++; console.log('FAIL', m, JSON.stringify(a), 'should be', JSON.stringify(b)); } };
const item = (kind, id, owner, up, see, d = {}) => ({ id, owner, kind, up, see, rev: 1, changed: 1, d: tidy(kind, d) });
const b = (id, up, see, d) => item('b', id, 0, up, see, { name: id, secret: 'SECRET', tags: ['SECRET'], x: 0, y: 0, r: 0.2, ...d }), p = (id, up, see, d) => item('p', id, 0, up, see, { t: 'note', text: id, tags: ['SECRET'], ...d });

// ---- who sees what
const all = [b('town', '', 'all'), b('inn', 'town', 'all'), b('cellar', 'inn', 'none'), b('key', 'cellar', [7]), b('peak', '', 'none'), b('home', 'peak', [7, 8]), b('dragon', 'peak', 'none'),
  p('open', 'town', 'all'), p('SECRETpin', 'town', 'none'), p('incellar', 'cellar', 'all'), p('tomapeak', 'town', 'all', { t: 'bubble', to: 'peak' }), p('map', 'town', 'all', { t: 'picture', pic: 'abcdefgh', marks: [{ x: 0.1, y: 0.1, to: 'inn' }, { x: 0.2, y: 0.2, to: 'cellar', label: 'SECRET' }, { x: 0.3, y: 0.3, label: 'SECRET', hid: true }, { x: 0.4, y: 0.4, label: 'well' }] }),
  item('s', 'roadx1', 0, '', 'all', { a: 'inn', b: 'home', label: 'road' }), item('s', 'roadx2', 0, '', 'none', { a: 'town', b: 'inn', label: 'SECRET' }), item('s', 'roadx3', 0, '', 'all', { a: 'town', b: 'peak', label: 'SECRET' }),
  item('k', 'colourkey0', 0, '', 'all', { title: 'Tale', names: { red: 'SECRET villains' } }), item('m', 'markdm', 0, '', 'all', { ref: 'spell:x', name: 'SECRET' }),
  item('p', 'mine7', 7, 'cellar', 'none', { t: 'note', text: 'diary' }), item('p', 'told7', 7, 'town', 'dm', { t: 'note', text: 'psst' }), item('m', 'mark7', 7, '', 'none', { ref: 'spell:y', name: 'y' })];
const ids = (who, kind = 'b') => viewFor(all, who).filter(x => x.kind === kind).map(x => x.id).sort();
is(ids(0).length, 7, 'the DM sees every bubble'); is(ids(7), ['home', 'inn', 'key', 'town'], 'player 7'); is(ids(8), ['home', 'inn', 'town'], 'player 8'); is(ids(9), ['inn', 'town'], 'a player nothing was shared with');
is(ids(9, 'p'), ['map', 'open'], 'pins a player sees'); is(ids(7, 'p'), ['map', 'mine7', 'open', 'told7'], 'their own pins too'); is(ids(0, 'p').includes('told7'), true, 'the DM sees what a player shares'); is(ids(0, 'p').includes('mine7'), false, 'and not what they keep private');
is(ids(7, 'm'), ['mark7'], 'bookmarks are only your own'); is(ids(0, 'm'), ['markdm'], 'the DM’s too');
const v = viewFor(all, 7), of = id => v.find(x => x.id === id);
is([of('home').up, of('key').up, of('mine7').up], ['', 'inn', 'inn'], 'what’s in a hidden bubble moves out to the nearest one they see'); is(v.filter(x => x.kind === 's').map(t => t.d.label), ['road'], 'a string needs both ends, and to be shared');
is(of('map').d.marks.map(m => m.label || m.to), ['inn', 'well'], 'hidden places on a map stay hidden');
for (const who of [7, 8, 9]) is(/SECRET|peak|cellar|dragon|"see":"all"/.test(JSON.stringify(viewFor(all, who).filter(x => x.owner !== who))), false, `nothing hidden gets out to ${who}`);
const loop = [b('aa', 'bb', 'all'), b('bb', 'aa', 'all')]; is(viewFor(loop, 0).some(x => x.up === ''), true, 'a loop is broken');
for (const x of [null, 5, 'x', [], {}, { x: 'q', r: 1e9, tags: 5, marks: 'x', items: [null, 3], url: 'javascript:alert(1)', color: 'url(x)', pic: '../x' }]) for (const k of 'bpsmkc') { const d = tidy(k, x); is(JSON.stringify(tidy(k, d)), JSON.stringify(d), `tidying ${k} twice changes nothing`); is(/javascript|url\(x|\.\.\//.test(JSON.stringify(d)) && k !== 'c', false, `${k} takes nothing dangerous`); }
is([webLink('javascript:alert(1)'), webLink('data:text/html,x'), webLink('https://a.b/c')], ['', '', 'https://a.b/c'], 'only web links'); is([tidySee([3, 'x', 3], true), tidySee([3], false), tidySee('dm', false), tidySee('junk', true)], [[3], 'none', 'dm', 'none'], 'who can see it');
for (const inside of [true, false]) { const sibs = []; for (let i = 0; i < 30; i++) sibs.push(spot(sibs, inside)); is(sibs.some((q, i) => sibs.some((w, j) => j > i && Math.hypot(q.x - w.x, q.y - w.y) < q.r + w.r)), false, 'new bubbles don’t overlap'); if (inside) is(sibs.every(q => Math.hypot(q.x, q.y) + q.r < 1), true, 'new bubbles fit inside'); }

// ---- names turn into links
const index = linkIndex([{ id: 'm1', d: { name: 'Marta Quill', aka: 'the innkeeper, Marta' } }, { id: 'h1', d: { name: 'Hope', aka: '' } }, { id: 'o1', d: { name: 'The Lantern Order', aka: '' } }, { id: 'c1', d: { name: 'C++ (cafe)', aka: '' } }]);
const links = (t, self) => findLinks(t, index, self).filter(x => Object.keys(x).length > 1).map(x => x.id ? `${x.t}>${x.id}` : x.make ? `${x.t}?${x.make}` : x.url);
is(links('Ask Marta Quill, or marta quill’s sister. The Innkeeper knows.'), ['Marta Quill>m1', 'marta quill>m1', 'The Innkeeper>m1'], 'names, other names, capitals and ’s'); is(links('We hope Hope is safe. Hopeful people.'), ['Hope>h1'], 'ordinary words stay ordinary');
is(links('a lantern order note'), ['lantern order>o1'], 'without The'); is(links('at C++ (cafe) now'), ['C++ (cafe)>c1'], 'odd names'); is(links('Hope', 'h1'), [], 'not to itself'); is(links('[[Old Tom]] and [[Marta|her]], see https://a.b/c.'), ['Old Tom?Old Tom', 'her>m1', 'https://a.b/c'], 'double brackets and web links');
is(findLinks('No links <b>here</b>', linkIndex([])), [{ t: 'No links <b>here</b>' }], 'plain text'); const said = mentions([{ id: 'n1', kind: 'p', up: 'h1', d: { title: '', text: 'Find Marta.', items: [] } }], index); is([...said.keys()], ['m1'], 'mentioned in');

// ---- undo, and other people's things
const B = new Book(0); B.put({ id: 'one', kind: 'b', d: { name: 'One' } }); B.put({ id: 'one', d: { name: 'Two' } }); B.remove('one'); is(B.get('one'), undefined, 'deleted'); B.undo(); is(B.get('one').d.name, 'Two', 'undo a delete'); B.undo(); is(B.get('one').d.name, 'One', 'undo a change'); B.undo(); is(B.get('one'), undefined, 'undo making it'); B.redo(); B.redo(); is(B.get('one').d.name, 'Two', 'redo');
B.map.set('theirs', item('p', 'theirs', 7, '', 'dm', { t: 'note', text: 'x' })); B.put({ id: 'theirs', d: { text: 'changed' } }); is(B.get('theirs').d.text, 'x', 'nobody rewrites someone else’s note');

// ---- the same thing changed on two devices
const base = { up: '', see: 'none', d: { name: 'A', text: 'one', color: 'red' } }, m = merge(base, { up: '', see: 'all', d: { name: 'A', text: 'one mine', color: 'red' } }, { up: 'town', see: 'none', d: { name: 'B', text: 'one', color: 'red' } });
is([m.up, m.see, m.d.name, m.d.text], ['town', 'all', 'B', 'one mine'], 'each side keeps its changes'); const two = merge(base, { ...base, d: { ...base.d, text: 'mine' } }, { ...base, d: { ...base.d, text: 'theirs' } }); is(/theirs[\s\S]*mine/.test(two.d.text), true, 'both texts are kept');

// ---- settings follow the person
const { settle } = await import('../docs/js/shared/prefs.js');
is(settle(null, 'off', undefined, true), ['take', 'off'], 'a new device takes the saved setting'); is(settle('off', undefined, undefined, true), ['send', 'off'], 'the first sign-in saves what’s there'); is(settle('off', undefined, undefined, false), ['take', null], 'someone else’s settings aren’t carried over');
is(settle(null, 'off', 'off', true), ['send', null], 'a change here'); is(settle('off', undefined, 'off', true), ['take', null], 'a change elsewhere'); is(settle('off', 'off', 'off', true), ['keep'], 'no change');

// ---- the first notebook, and the example
const { oldNotebook } = await import('../docs/js/story/storycore.js'), old = oldNotebook({ bubbles: { a: { up: '', see: 'all', name: 'Old', text: 't', secret: 's', stat: 'owlbear', x: 1, y: 0, r: 0.2 }, b: { up: 'a', see: 'none', name: 'In', x: 0, y: 0, r: 0.2 } }, strings: [{ a: 'a', b: 'b', label: 'l', see: true }, null] });
is(old.map(x => [x.kind, x.see, x.up === '' ? '' : 'in']), [['b', 'all', ''], ['p', 'none', 'in'], ['b', 'none', 'in'], ['s', 'all', '']], 'the old notebook comes in as it was'); is(Object.values(COLORS).every(c => /^#[0-9a-f]{6}$/.test(c)), true, 'colours');
console.log(fail ? `${fail} failed` : 'ok: players get what’s shared with them and nothing else, names link, undo works, and two devices don’t lose work');
process.exit(fail ? 1 : 0);
