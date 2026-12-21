// node tests/test_packs.mjs  -- content packs: a made-up class, subclass, feat and spell run through the rules, and broken packs do no harm.
import { file } from '../docs/js/shared/world.js';
import { readFileSync } from 'node:fs';
import { Rules, blank, plainSums } from '../docs/worlds/dnd/characters/rules.js';
import { tidyPack, checkPack, withoutRepeats } from '../docs/worlds/dnd/characters/packs.js';

const load = n => JSON.parse(readFileSync(file(n)));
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
is(s.slots.slice(0, 3), [4, 2, 0], 'slots'); is(s.choices.find(c => c.key === 'prepared').n, s.mods.INT + 2, 'prepared spells at 5'); is(s.extraAttack, 2, 'two attacks');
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
// past level 5: values that change at set levels, a fight-and-cast subclass, and packs made when the builder stopped at 5
const FAR = { format: 'world-book-pack', name: 'Far', subclasses: [
  { cls: 'fighter', name: 'Rune Baker', features: [{ n: 'Warm', l: 3, d: 'Deals {3:1d6|10:2d6} fire.' }, { n: 'Glaze', l: 15, d: 'Shiny.' }], later: [[18, 'Feast']], third: { cantrips: 2, list: 'wizard', ability: 'INT' },
    mech: [{ l: 3, res: [['Buns', '3:2|7:4|15:6', '{3:d6|11:d8}s']] }, { l: 10, saveAdd: { of: ['STR'], v: 3 } }, { l: 17, speed: 10 }, { l: 3, dark: 60, darkMore: true, weapons: ['Whip', 'Spoon'], toolPick: { n: 1, of: ["Cook's Utensils"] }, weaponPick: { label: 'Bread weapon', n: '3:1|7:2', melee: true, not: ['Two-Handed'], also: ['Longbow'] } }], spells: { always: { 3: ['Light'], 9: ['Fly'], 17: ['Scrying'] } } }],
  feats: [{ name: 'Boon of Bread', type: 'epic-boon', plus: ['INT'], d: 'Bread.', mech: [{ hp: 40 }] }] };
const F = new Rules(DATA, SPELLS, [pack, checkPack(tidyPack(FAR, DATA, SPELLS), DATA, SPELLS)]);
const far = (level, picks = {}, cls = 'fighter', subclass = 'mine-fighter-rune-baker') => { const ch = Object.assign(blank('f'), { name: 'F', cls, subclass, level, background: 'soldier', species: 'human', picks }); return F.autofill(ch); };
const buns = s => { const x = s.resources.find(y => y.n === 'Buns'); return [x.v, x.note]; };
is([3, 6, 7, 14, 20].map(l => buns(far(l))), [[2, 'd6s'], [2, 'd6s'], [4, 'd6s'], [4, 'd8s'], [6, 'd8s']], 'values that change at set levels');
let z = far(20, { feat19: ['mine-boon-of-bread'] });
is([z.slots.slice(0, 5), z.features.find(x => x.n === 'Warm').d, z.features.some(x => x.n === 'Glaze'), z.later, z.speed, z.problems], [[4, 3, 3, 1, 0], 'Deals 2d6 fire.', true, [[18, 'Feast']], 40, []], 'level 20');
is(z.saves[0].v, z.mods.STR + 6 + 3, 'a bonus to one save'); is(z.spells.filter(x => x.why === 'Rune Baker' && x.always).map(x => x.n), ['Light', 'Fly', 'Scrying'], 'always prepared to 17');
const w = far(7).choices.find(c => c.label === 'Bread weapon'); is([w.n, w.options.some(o => o.id === 'Longbow'), w.options.some(o => o.id === 'Maul' || o.id === 'Shortbow')], [2, true, false], 'picking a few weapons');
is([far(3).darkvision, far(3).weapons.includes('Whip'), far(3).weapons.includes('Spoon'), far(3).tools.includes("Cook's Utensils")], [60, true, false, true], 'named weapons and tools');
is([0, 1].map(i => { const ch = Object.assign(blank('d'), { name: 'D', cls: 'fighter', subclass: 'mine-fighter-rune-baker', level: 3, background: 'soldier', species: ['human', 'dwarf'][i] }); return F.autofill(ch).darkvision; }), [60, 180], 'Darkvision that adds up');
is(far(8).spells.some(x => x.n === 'Fly'), false, 'not before its level');
z = far(20, {}, 'baker', 'mine-baker-iron-oven');
is([z.problems, z.resources.find(x => x.n === 'Oven die').v, z.slots.slice(0, 3), z.later], [[], 'd6', [4, 2, 0], [[6, 'Crust'], [9, 'Hotter']]], 'an older pack stays at its last row');
is(plainSums('{3:1d6|10:2d6}'), '1d6, 2d6 at level 10', 'plain text for changing values');

is(odd({ format: 'other' }, 'format'), null, 'another kind of file');
is(withoutRepeats([pack, pack]).map(p => p.classes.length), [1, 0], 'the same thing twice counts once');
console.log(fail ? `${fail} failed` : 'ok: a made-up class from 1 to 5, a subclass to 20, and broken packs do no harm');
process.exit(fail ? 1 : 0);
