// node tests/test_packs.mjs  -- content packs: a made-up class, subclass, feat and spell run through the rules, and broken packs do no harm.
import { readFileSync } from 'node:fs';
import { Rules, blank, plainSums } from '../docs/js/rules.js';
import { tidyPack, checkPack, withoutRepeats } from '../docs/js/packs.js';

const load = n => JSON.parse(readFileSync(new URL(`../docs/data/${n}.json`, import.meta.url)));
const DATA = load('players'), SPELLS = load('spells');
let fail = 0;
const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) { fail++; console.log('FAIL', m, JSON.stringify(a), 'should be', JSON.stringify(b)); } };

const PACK = { format: 'world-book-pack', name: 'Test', lists: { baker: ['Light', 'Mending', 'Cure Wounds', 'Goodberry', 'Grease', 'Aid'] },
  classes: [{ slug: 'baker', name: 'Baker', good: 'You like bread.', hard: 1, hd: 8, primary: ['INT'], saves: ['CON', 'INT'], weapons: ['simple'], armor: ['light'], array: [10, 13, 14, 15, 12, 8], casting: 'INT',
    skills: { n: 2, of: ['Nature', 'History', 'Medicine'] }, features: [{ n: 'Rise', l: 1, d: 'Feed {^CHA} people, {pb+L} loaves.' }],
    levels: [2, 2, 3, 3, 4].map((n, i) => ({ slots: [n, i === 4 ? 2 : 0, 0], cantrips: 2, prepared: 'INT+HL' })), gear: [{ items: [['Dagger', 1]], gp: 5 }], later: [[6, 'Crust']],
    mech: [{ l: 1, res: [['Loaves', 'pb', 'per Long Rest'], ['Oven die', 'd4|d4|d4|d4|d6', 'DC {8+pb+INT}']] }, { l: 2, pick: [{ key: 'bun', label: 'Buns', n: 2, opts: [{ n: 'Rye', d: 'Dark.' }, { n: 'Oat', d: 'Heals {L*2}.' }, { n: 'Late', l: 9, d: '' }] }] }] }],
  subclasses: [{ cls: 'baker', name: 'Iron Oven', features: [{ n: 'Hot', l: 3, d: 'Hot.' }], later: [[9, 'Hotter']], spells: { always: { 3: ['Burning Hands'] }, extra: [[1, 'Crumbs']] },
    mech: [{ l: 3, armor: ['heavy'], res: [['Loaves', 1, '']], attacks: [{ n: 'Rolling pin', ab: ['INT', 'STR'], dmg: '1d8', type: 'bludgeoning' }], hp: 'L', speed: 5, resist: ['Fire'], skills: { n: 1, of: ['Nature', 'Arcana'], exp: true } }, { l: 5, extraAttack: true }] }],
  feats: [{ name: 'Tough Crust', type: 'general', plus: ['WIS', 'CON'], d: 'Hard.', mech: [{ savePlus: true }] }, { name: 'Bread Knife', type: 'general', plus: ['STR'], needs: ['STR'], d: '' }],
  spells: [{ n: 'Crumbs', l: 1, c: ['baker'], desc: 'Crumbs.', s: 'Conjuration' }] };
const pack = checkPack(tidyPack(PACK, DATA, SPELLS), DATA, SPELLS);
is(tidyPack(JSON.parse(JSON.stringify(pack)), DATA, SPELLS), pack, 'checking twice changes nothing');

const R = new Rules(DATA, SPELLS, [pack]), make = (level, picks = {}) => { const ch = Object.assign(blank('t'), { name: 'T', cls: 'baker', level, background: 'acolyte', species: 'dwarf', subclass: level > 2 ? 'mine-baker-iron-oven' : '' }); ch.picks = picks; return R.autofill(ch); };
for (let L = 1; L <= 5; L++) is(make(L).problems, [], `level ${L} nothing left to do`);
let s = make(1);
is(s.resources.filter(r => ['Loaves', 'Oven die'].includes(r.n)).map(r => [r.n, r.v, r.note]), [['Loaves', 2, 'per Long Rest'], ['Oven die', 'd4', `DC ${10 + s.mods.INT}`]], 'resources');
is(s.features.find(f => f.n === 'Rise').d, 'Feed 1 people, 3 loaves.', 'sums in the text'); is(plainSums('{pb+L} {^CHA}'), 'Proficiency Bonus + level CHA', 'and before there are numbers');
is(s.choices.find(c => c.key === 'prepared').n, s.mods.INT, 'prepared spells at 1');
s = make(5, { feat4: ['mine-tough-crust'], 'feat4.ab': ['WIS'] });
is(s.slots, [4, 2, 0], 'slots'); is(s.choices.find(c => c.key === 'prepared').n, s.mods.INT + 2, 'prepared spells at 5'); is(s.extraAttack, 2, 'two attacks');
is(s.resources.filter(r => ['Loaves', 'Oven die'].includes(r.n)).map(r => r.v), [4, 'd6'], 'subclass adds to a resource');
is(s.attacks.find(a => a.n === 'Rolling pin').hit, `+${s.mods.INT + 3}`, 'attack with Intelligence'); is(s.speed, 35, 'speed'); is(s.resist.includes('Fire'), true, 'resistance'); is(s.armor.includes('heavy'), true, 'armour');
is(s.saves.filter(x => x.prof).map(x => x.a), ['CON', 'INT', 'WIS'], 'saving throw from a feat'); is(s.spells.some(x => x.n === 'Burning Hands' && x.always), true, 'always prepared');
is(s.later, [[6, 'Crust'], [9, 'Hotter']], 'later levels');
is(s.choices.find(c => c.key === 'feat4').options.find(o => o.id === 'mine-bread-knife').off, 'Needs Strength 13', 'a feat with a requirement');
is(s.choices.find(c => c.key === 'clsMech.1.bun').options.find(o => o.id === 'Late').off, 'Needs level 9', 'an option for later');
is(new Rules(DATA, SPELLS).spells.filter(x => x.c.includes('baker')).length, 0, 'the site’s own spells are left alone');

// ---- odd packs
const odd = (o, m) => { try { const p = checkPack(tidyPack({ format: 'world-book-pack', name: 'x', ...o }, DATA, SPELLS), DATA, SPELLS); new Rules(DATA, SPELLS, [p]); return p; } catch (e) { if (!/doesn’t work|isn’t a World Book/.test(e.message)) { fail++; console.log('FAIL', m, e.stack); } return null; } };
is(odd({ classes: [{ ...PACK.classes[0], slug: 'wizard' }] }, 'copy').classes, [], 'a pack can’t replace a class');
for (const v of [null, 5, 'x', [], {}, [null], [[]], [{}], { a: 1 }]) for (const k of ['mech', 'levels', 'gear', 'features', 'skills', 'saves', 'primary', 'tools', 'later', 'array', 'casting']) odd({ classes: [{ ...PACK.classes[0], [k]: v }] }, `class ${k} ${JSON.stringify(v)}`);
for (const v of [null, 5, 'x', {}, [null], [[]], [{}], [5]]) for (const k of ['ability', 'skills', 'toolPick', 'res', 'spells', 'spellPick', 'pick', 'attacks', 'acBase', 'weaponAb', 'hp', 'style', 'savePick', 'cantrips']) odd({ classes: [{ ...PACK.classes[0], mech: [{ l: 1, [k]: v }] }] }, `mech ${k} ${JSON.stringify(v)}`);
for (const v of [null, 5, 'x', {}, [null]]) for (const k of ['classes', 'subclasses', 'backgrounds', 'species', 'feats', 'spells', 'lists']) odd({ [k]: v }, `${k} ${JSON.stringify(v)}`);
is(odd({ format: 'other' }, 'format'), null, 'another kind of file');
is(withoutRepeats([pack, pack]).map(p => p.classes.length), [1, 0], 'the same thing twice counts once');
console.log(fail ? `${fail} failed` : 'ok: a made-up class from 1 to 5, and broken packs do no harm');
process.exit(fail ? 1 : 0);
