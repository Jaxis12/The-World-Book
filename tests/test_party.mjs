// node tests/test_party.mjs  -- what players see of each other's characters, who may see it, and the Hall of Legends.
import { readFileSync } from 'node:fs';
import { openChar, partiesOf, crewOf, tidyLegend, tidy as item, viewFor } from '../docs/js/itemrules.js';
import { Rules, blank, tidy } from '../docs/js/rules.js';

let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } }, load = n => JSON.parse(readFileSync(new URL(`../docs/data/${n}.json`, import.meta.url)));
const R = new Rules(load('players'), load('spells'));

// ---- the trimmed copy
const ch = tidy({ ...blank('pip'), name: 'Pip', level: 5, cls: 'wizard', species: 'elf', background: 'sage', camp: 'campa', hp: { mode: 'rolled', rolls: { 2: 'SECRET' } }, adj: { hp: 7, ac: 1 }, coins: 777, got: [['g1', 55]],
  details: { looks: 'Tall', pronouns: 'they/them', story: 'SECRET', notes: 'SECRET', flaw: 'SECRET', player: 'SECRET' }, look: { mini: 'mage', hair: 'SECRET' },
  bag: [{ id: 'a', n: 'Wand of Web', q: 1, d: 'Webs.', on: true, note: 'SECRET', from: 'SECRET' }, { id: 'b', n: 'An unidentified ring', un: true, d: 'SECRET' }, { id: 'c', n: 'SECRET letter', priv: true }] }, 'pip');
const open = openChar({ character: ch, pack: { name: 'Mine' } }), text = JSON.stringify(open), c = open.character;
ok(!text.includes('SECRET') && !text.includes('777') && !('hp' in c) && !('coins' in c) && !('got' in c) && !('hp' in c.adj) && c.adj.ac === 1, `nothing private in it: ${text}`);
ok(c.name === 'Pip' && c.details.looks === 'Tall' && c.bag.length === 2 && c.bag[0].d === 'Webs.' && c.bag[1].un && !c.bag[1].d && c.bag.every(x => /^x\d+$/.test(x.id)) && open.pack.name === 'Mine', 'what they can do is');
ok(R.resolve(tidy(c, 'pip')).skills.length === 18 && R.resolve(tidy(c, 'pip')).ac.value === R.resolve(ch).ac.value, 'it still works out');
ok(openChar({}).character && openChar(null).character && openChar({ character: { bag: 'x', gear: 5, scores: null } }).character, 'odd ones don’t break it');
ok(ch.bag[2].priv === true && item('i', { name: 'x', priv: 1 }).priv === true && !('priv' in item('i', { name: 'x' })), 'secret things stay marked');

// ---- who may look
const b = (id, up, see, d = {}, owner = 0) => ({ id, owner, kind: 'b', up, see, d: item('b', { name: id, ...d }) }), camp = (id, who, more = {}) => ({ id, owner: 0, kind: 'g', up: '', see: 'none', d: item('g', { name: id, who }), ...more }), P = { party: true };
ok(item('b', P).party === true && !('party' in item('b', { party: 'yes' })) && item('n', { how: 9 }).how === 3 && !('how' in item('n', {})), 'cleaned');
const two = [camp('campa', [1, 2]), camp('campb', [3]), b('pa', 'campa', 'all', P), b('pb', 'campb', 'all', P)], keys = (l, w) => [...partiesOf(l, w).keys()].join();
ok(keys(two, 1) === 'campa' && keys(two, 3) === 'campb' && keys(two, 4) === '', 'only your own campaign');
ok(keys([camp('campa', [1, 2]), b('pa', 'campa', 'none', P)], 1) === '' && keys([camp('campa', [1, 2]), b('pa', 'campa', [2], P)], 1) === '' && keys([camp('campa', [1, 2]), b('pa', 'campa', [2], P)], 2) === 'campa', 'only when the DM shows it');
ok(keys([camp('campa', [1, 2]), b('pa', 'campa', 'all', P, 2)], 1) === '' && keys([camp('campa', [1, 2]), b('pa', 'campa', 'all')], 1) === '' && keys([camp('campa', [1, 2]), { ...b('pa', 'campa', 'all', P), gone: true }], 1) === '', 'a player’s own, a plain one or a deleted one gives nothing');
ok(keys([camp('campa', [1]), b('in', 'campa', 'none'), b('pa', 'in', 'all', P)], 1) === 'campa' && keys([b('l1', 'l2', 'all', P), b('l2', 'l1', 'all')], 1) === 'main', 'inside another bubble, or going round in circles');
ok(keys([b('pm', '', 'all', P)], 5) === 'main' && keys([{ id: 'k', owner: 0, kind: 'k', up: '', see: 'all', d: { who: [1] } }, b('pm', '', 'all', P)], 5) === '', 'the first campaign');
const fake = { ...camp('campa', [1]), owner: 1 }; ok(keys([fake, b('pa', 'campa', 'all', P)], 1) !== 'campa', 'a player can’t make themselves a campaign');
ok(viewFor(two, 1).find(x => x.id === 'pa').d.party === true && !viewFor(two, 1).some(x => x.id === 'pb'), 'players hear that it’s the party bubble');

// ---- who's in it
const x = (id, owner, camp, legend) => ({ owner, ch: { id, ...(camp ? { camp } : {}), ...(legend ? { legend } : {}) } }), all = [x('a', 1, 'campa'), x('b', 1), x('c', 2), x('d', 3, 'campb'), x('e', 2, '', { how: 'fallen' }), x('f', 0, 'campa'), x('g', 3)];
ok(crewOf(all, 'campa', [1, 2]).map(o => o.ch.id).join() === 'a,c' && crewOf(all, 'campb', [3]).map(o => o.ch.id).join() === 'd' && crewOf(all, 'main', null).map(o => o.ch.id).join() === 'b,c,g', 'the same crew the DM sees, without the fallen');

// ---- the hall
const l = tidyLegend({ how: 'eaten', at: 5, by: 'An owlbear', words: 'x'.repeat(9000), pic: '../x', end: 4 }); ok(l.how === 'fallen' && l.by === 'An owlbear' && l.words.length === 6000 && l.pic === '' && l.end === '' && tidyLegend(null) === null && tidyLegend([]) === null, 'an entry is cleaned');
const dead = tidy({ ...ch, legend: { how: 'fallen', by: 'An owlbear' } }, 'pip'); ok(dead.legend.by === 'An owlbear' && openChar({ character: dead }).character.legend.by === 'An owlbear' && !tidy(ch, 'pip').legend, 'it travels with the character');
console.log(fail ? `${fail} failed` : 'party and hall: all good'); process.exit(fail ? 1 : 0);
