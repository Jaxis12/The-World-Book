// node tests/test_story.mjs  -- the story notebook: who sees what, and broken files do no harm.
import { tidyStory, storyFor, spot } from '../docs/js/storydata.js';
let fail = 0;
const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) { fail++; console.log('FAIL', m, JSON.stringify(a), 'should be', JSON.stringify(b)); } };
const b = (up, see, more = {}) => ({ up, see, name: 'n', text: 't', secret: 'SECRET', stat: 'commoner', x: 0, y: 0, r: 0.2, ...more });
const S = tidyStory({ bubbles: { town: b('', 'all'), inn: b('town', 'all'), cellar: b('inn', 'none'), key: b('cellar', [7]), peak: b('', 'none'), home: b('peak', [7, 8]), dragon: b('peak', 'none') },
  strings: [{ a: 'town', b: 'peak', label: 'SECRET' }, { a: 'inn', b: 'home', label: 'road', see: true }, { a: 'town', b: 'inn', see: true }, { a: 'home', b: 'town', label: 'SECRET' }, { a: 'town', b: 'gone' }] });
const ids = who => storyFor(S, who).list.map(x => x.id).sort();
is(ids('dm').length, 7, 'the DM sees it all'); is(ids(7), ['home', 'inn', 'key', 'town'], 'player 7'); is(ids(8), ['home', 'inn', 'town'], 'player 8'); is(ids(9), ['inn', 'town'], 'a player nothing was shared with');
const v = storyFor(S, 7);
is([v.by.home.up, v.by.key.up], ['', 'inn'], 'shared bubbles move out of hidden ones'); is(v.strings.map(t => t.label), ['road', ''], 'strings need both ends, and to be shared');
is(/SECRET|peak|cellar|dragon|commoner|"stat"/.test(JSON.stringify(v)), false, 'nothing hidden gets out');
is(tidyStory({ bubbles: { a: b('b', 'all'), b: b('a', 'all'), c: b('zz', 5), 'bad id!': b('', 'all'), d: null } }).bubbles.c.up, '', 'a bubble in something missing');
for (const x of [null, 5, 'x', [], {}, { bubbles: 3 }, { bubbles: { a: 5 } }, { bubbles: { a: { x: 'q', r: 1e9, see: {} } }, strings: 'x' }]) { const t = tidyStory(x); if (t) storyFor(t, 1); }
const loop = tidyStory({ bubbles: { a: b('b', 'all'), b: b('a', 'all') } }); is(storyFor(loop, 'dm').kids[''].length >= 1, true, 'a loop is broken');
for (const inside of [true, false]) { const sibs = []; for (let i = 0; i < 30; i++) sibs.push(spot(sibs, inside)); is(sibs.some((p, i) => sibs.some((q, j) => j > i && Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r)), false, 'new bubbles don’t overlap'); if (inside) is(sibs.every(p => Math.hypot(p.x, p.y) + p.r < 1), true, 'new bubbles fit inside'); }
console.log(fail ? `${fail} failed` : 'ok: players get what’s shared with them and nothing else');
process.exit(fail ? 1 : 0);
