// node tests/test_party.mjs  -- what players see of each other's characters, who may see it, and the Hall of Legends.
import { file } from '../docs/js/shared/world.js';
import { readFileSync } from 'node:fs';
import { openChar, partiesOf, crewOf, tidyLegend, tidy as item, viewFor, levelOf, atLevel } from '../docs/js/shared/savedrules.js';
import { Rules, blank, tidy } from '../docs/worlds/dnd/characters/rules.js';

let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } }, load = n => JSON.parse(readFileSync(file(n)));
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
// ---- the campaign's level
const g = (id, who, lv, over) => ({ id, owner: 0, kind: 'g', up: '', see: 'none', d: item('g', { name: id, who, lv, over }) }), k = d => ({ id: 'k', owner: 0, kind: 'k', up: '', see: 'all', d: item('k', d) }), at = (items, ch, o = 1) => levelOf(items, ch, o)?.lv ?? null;
ok(item('g', { lv: 5 }).lv === 5 && !('lv' in item('g', { lv: 0 })) && item('g', { lv: 99 }).lv === 20 && !('lv' in item('k', {})), 'a level is 1 to 20 or not set');
ok(at([g('a', [1], 3)], { camp: 'a' }) === 3 && at([g('a', [1], 3)], {}) === 3 && at([g('a', [2], 3)], {}) === null && at([g('a', [1])], { camp: 'a' }) === null && at([g('a', [1], 3)], {}, 0) === null, 'its campaign’s level, for the players in it');
ok(at([g('a', [1], 3), g('b', [1], 6)], { camp: 'a' }) === 3 && at([g('a', [1], 3), g('b', [1], 6)], {}) === 6 && at([g('a', [1], 3), g('b', [1])], {}) === null && at([g('a', [1], 3), g('b', [1], 9, true)], {}) === 3, 'several campaigns');
ok(at([k({ lv: 4 })], { camp: 'main' }) === 4 && at([k({ lv: 4 })], {}) === 4 && at([k({ lv: 4, who: [2] })], {}) === null && at([k({}), g('a', [1], 3)], {}) === 3 && at([g('a', [1], 3)], { legend: { how: 'fallen' } }) === null, 'the first campaign, and none for the fallen');
ok(viewFor([g('a', [1], 3)], 1)[0].d.lv === 3 && viewFor([k({ lv: 4 })], 1)[0].d.lv === 4 && !viewFor([k({ lv: 4, who: [2] })], 1).some(x => x.d.lv), 'its players hear the level');
const big = { ...ch, level: 7, multi: [{ cls: 'cleric', level: 2 }, { cls: 'bard', level: 1 }] }, lvs = n => { const c = atLevel(big, n); return [c.level, ...c.multi.map(m => m.level)].join(); };
ok(lvs(7) === '7,2,1' && lvs(6) === '6,2' && lvs(5) === '5,1' && lvs(4) === '4' && lvs(2) === '2' && lvs(0) === '7,2,1' && atLevel(big, 9) === big && big.level === 7 && big.multi.length === 2, 'the levels gained last go first, and the character itself stays whole');
ok(R.resolve(tidy(atLevel(tidy({ ...ch, level: 9 }, 'pip'), 2), 'pip')).level === 2, 'it works out at the lower level');
ok(tidyLegend({ how: 'fallen', lv: 3 }).lv === 3 && openChar({ character: { ...ch, level: 9, legend: { how: 'fallen', lv: 3 } } }).character.level === 3, 'remembered at the level they played at');
ok(item('m', { t: 'feat', ref: 'alert' }).t === 'feat' && item('m', { t: 'species', ref: 'elf' }).t === 'species', 'bookmarks from the character creator');
console.log(fail ? `${fail} failed` : 'party and hall: all good'); process.exit(fail ? 1 : 0);
