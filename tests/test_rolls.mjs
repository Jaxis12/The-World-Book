// node tests/test_rolls.mjs   Rolled rows of roll tables: which creatures they call up, and how many.
import { creaturesIn, count } from '../docs/worlds/dnd/combat/rollparse.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const DB = { list: [['giant-octopus', 'Giant Octopus'], ['octopus', 'Octopus'], ['merrow', 'Merrow'], ['wolf', 'Wolf'], ['x-2014-kobold', 'Kobold (2014)'], ['yuan-ti-pureblood', 'Yuan-ti Pureblood'], ['goblin', 'Goblin'], ['ape', 'Ape'], ['pirate', 'Pirate'], ['elk', 'Elk']].map(([slug, name]) => ({ slug, name })) };
const one = (row, r = 0.5) => creaturesIn(row, DB, () => r).map(f => `${f.n} ${f.ref}`).join(', ');
ok(one('1d3 giant octopi') === '2 giant-octopus', 'the longer name wins, and its plural');
ok(one('1d4 + 1 merrow') === '4 merrow' && one('1d4+1 merrow', 0) === '2 merrow', 'dice with a bonus');
ok(one('1d6-1 goblins', 0) === '1 goblin', 'never fewer than one');
ok(one('Three wolves and a kobold') === '1 x-2014-kobold, 3 wolf', 'words for numbers, and a name with its year left off');
ok(one('2 yuan-ti purebloods') === '2 yuan-ti-pureblood', 'hyphens');
ok(one('Gnasher (pirate ship)') === '' && one('A grape vine') === '', 'nothing that isn’t a creature, nor a name inside a word');
ok(one('Dreadnaught (pirate ship)') === '' && one('Reindeer (use the elk stat block)') === '1 elk' && one('4 pirates') === '4 pirate', 'a ship isn’t its crew, and a stat block to use counts');
ok(count('2d6', () => 0.999) === 12 && count('twelve') === 12 && count('7') === 7, 'counts');
console.log(bad ? `${bad} failed` : 'ok: rolled rows call up the right creatures'); process.exit(bad ? 1 : 0);
