// node tests/test_printlist.mjs   The minis a campaign needs: the most of each creature in one fight, and how often it fights.
import { printList, stillToPrint } from '../docs/js/story/printlist.js';
let fail = 0; const ok = (v, m) => { if (!v) { fail++; console.log('FAIL', m); } };
const DB = { bySlug: { goblin: { name: 'Goblin', size: 'Small' }, wolf: { name: 'Wolf', size: 'Medium' }, boss: { name: 'Boss', size: 'Large' } } };
const L = printList([
  { name: 'Cave', fights: [{ name: 'Ambush', foes: [{ ref: 'goblin', n: 4 }, { ref: 'wolf', n: 2 }] }, { name: 'Den', foes: [{ ref: 'goblin', n: 2 }, { ref: 'goblin', n: 3 }, { ref: 'boss' }] }] },
  { name: 'Road', fights: [{ name: 'Wolves', foes: [{ ref: 'wolf', n: 3 }] }] },
  { name: 'Town' },
], DB), by = Object.fromEntries(L.map(o => [o.slug, o]));
ok(by.goblin.most === 5 && by.goblin.where === 'Den', 'two goblin groups in one fight count together: print 5');
ok(by.goblin.total === 9 && by.goblin.fights === 2, 'goblins: 9 over 2 fights');
ok(by.wolf.most === 3 && by.wolf.where === 'Wolves' && by.boss.most === 1, 'the biggest fight decides; no number means one');
ok(L[0].slug === 'goblin' && L.at(-1).slug === 'boss', 'the biggest need first');
ok(printList([{ fights: [{ foes: [{ ref: 'zombie-2014', n: 2 }, { ref: 'zombie', n: 1 }] }] }], { bySlug: { zombie: {}, 'zombie-2014': { twin: 'zombie' } } })[0].most === 3, 'the 2014 and 2024 versions count as one mini');
{ const D = { ...DB, art: { goblin: { w: 2, h: 2, front: ['DM', 'LD'] } } }, s = stillToPrint(L, D, { goblin: 3, wolf: 5 });
  ok(s.need === 9 && s.have === 6 && s.missing === 3 && s.kinds === 2, `printed counts against the need: ${JSON.stringify(s)}`);
  ok(s.grams > 0 && s.unknown === 1, 'filament for the two goblins still to print; the boss has no mini to weigh'); }
console.log(fail ? `${fail} failed` : 'ok: minis to print'); process.exit(fail ? 1 : 0);
