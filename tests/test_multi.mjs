// node tests/test_multi.mjs  -- characters with more than one class, and feats with needs, levels and trees. Every number here was worked out by hand.
import { file } from '../docs/js/shared/world.js';
import { readFileSync } from 'node:fs';
import { Rules, blank, tidy, classLine } from '../docs/worlds/dnd/characters/rules.js';
import { tidyPack, checkPack } from '../docs/worlds/dnd/characters/packs.js';
import { encode, decode } from '../docs/worlds/dnd/characters/share.js';

const load = n => JSON.parse(readFileSync(file(n)));
const DATA = load('players'), SPELLS = load('spells'), R = new Rules(DATA, SPELLS);
let fail = 0;
const is = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) { fail++; console.log(`FAIL ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); } };
const make = (cls, level, multi, picks = {}, more = {}, rules = R) => { const ch = Object.assign(blank('t'), { name: 'T', cls, level, multi: multi.map(([c, l, s = '']) => ({ cls: c, level: l, subclass: s })), background: 'soldier', species: 'human', size: 'Medium', ...more }); ch.picks = { ...picks }; return [rules.autofill(ch), ch]; };
const res = (s, n) => s.resources.find(r => r.n === n)?.v, off = (s, key, id) => s.choices.find(c => c.key === key).options.find(o => o.id === id).off, needs = s => s.problems.filter(p => !/ 13$/.test(p.msg));

// ---- paladin 5 / sorcerer 3: half of 5 rounded up is 3, plus 3 is a level 6 caster
let [s, ch] = make('paladin', 8, [['sorcerer', 3]]);
is(classLine(R, ch), 'Paladin 5 / Sorcerer 3', 'class line'); is(needs(s), [], 'nothing left to do');
is(s.slots, [4, 3, 3, 0, 0, 0, 0, 0, 0], 'slots of a level 6 caster'); is([s.pact, s.pactSlots], [false, null], 'no pact slots');
is(s.pb, 3, 'proficiency from the whole level'); is(s.extraAttack, 2, 'Extra Attack from paladin 5'); is([res(s, 'Lay On Hands'), res(s, 'Sorcery Points')], [25, 3], 'counters use their own class’s level');
is(s.saves.filter(x => x.prof).map(x => x.a), ['WIS', 'CHA'], 'saves only from the first class'); is(s.hp, 10 + 4 * 6 + 3 * 4 + 8 * s.mods.CON + 3, 'Hit Points from both dice, and 3 from Draconic Resilience');
is(s.tracks.map(t => [t.cls.slug, t.level, t.hd]), [['paladin', 5, 10], ['sorcerer', 3, 6]], 'levels and Hit Dice');
is(s.choices.filter(c => /^(sorcerer:)?feat/.test(c.key)).map(c => c.key), ['feat4'], 'feats come from levels in a class'); is(s.features.some(f => f.n === 'Font of Magic') && !s.features.some(f => f.n === 'Aura of Protection'), true, 'features by class level');
is(s.spells.filter(x => x.why === 'Sorcerer' && x.l > 2).length + s.spells.filter(x => x.why === 'Paladin' && x.l > 2).length, 0, 'spells only up to each class’s own level');
is(s.castings.map(c => [c.n, c.ab]), [['Paladin', 'CHA'], ['Sorcerer', 'CHA']], 'spellcasting per class');

// ---- wizard 3 / cleric 2 / fighter 1: level 5 caster; the third kind of armour and martial weapons come along
[s, ch] = make('wizard', 6, [['cleric', 2], ['fighter', 1]], { 'cleric:order': ['Thaumaturge'] });
is(needs(s), [], 'three classes, nothing left to do'); is(s.slots.slice(0, 4), [4, 3, 2, 0], 'wizard 3 and cleric 2 make a level 5 caster');
is([['light', 'medium', 'heavy', 'shield'].map(a => s.armor.includes(a)), s.weapons.includes('martial')], [[true, true, false, true], true], 'training from the extra classes: no heavy armour');
is([res(s, 'Second Wind'), res(s, 'Channel Divinity'), res(s, 'Arcane Recovery') !== undefined], [2, 2, true], 'each class’s counters'); is(s.castings.map(c => c.ab), ['INT', 'WIS'], 'two casting abilities');
is(s.gp > 0 && !s.items.some(i => i.n === 'Chain Mail'), true, 'gear only from the first class');

// ---- pact magic stays apart; two martial classes don't add their extra attacks
[s] = make('warlock', 5, [['bard', 2]]); is([s.slots.slice(0, 2), s.pactSlots.slice(0, 3), s.pact], [[3, 0], [0, 2, 0], false], 'bard 2 slots and warlock 3 pact slots');
[s] = make('warlock', 6, [['fighter', 1]]); is([s.slots.slice(0, 4), s.pactSlots, s.pact], [[0, 0, 2, 0], null, true], 'a warlock with a fighter keeps only pact slots');
[s] = make('fighter', 16, [['ranger', 5]]); is([s.extraAttack, s.slots.slice(0, 3)], [3, [4, 2, 0]], 'fighter 11 / ranger 5: three attacks, ranger’s own slots');
[s] = make('barbarian', 6, [['monk', 1]], { bgMode: ['21'], bg2: ['STR'], bg1: ['DEX'] }); is([s.ac.how.includes('Con') || s.ac.how.includes('Wis') || !!s.ac.armour, s.extraAttack], [true, 2], 'one way to work out AC at a time');
[s] = make('cleric', 6, [['paladin', 3]]); is(s.resources.filter(r => r.n.startsWith('Channel Divinity')).map(r => r.n), ['Channel Divinity (Cleric)', 'Channel Divinity (Paladin)'], 'both kinds of Channel Divinity');
[s] = make('fighter', 7, [['wizard', 4]], {}, { subclass: 'champion' }); is(s.choices.some(c => c.key === 'wizard:feat4') && !s.choices.some(c => c.key === 'feat4'), true, 'wizard 4 gives the feat, fighter 3 doesn’t');

// ---- 13 in the main ability of every class
[s, ch] = make('fighter', 2, [['wizard', 1]]); is(s.problems.map(p => p.msg), ['Wizard with another class needs Intelligence 13'], 'needs 13');
ch.scores.base = { STR: 15, DEX: 10, CON: 13, INT: 14, WIS: 12, CHA: 8 }; is(R.resolve(ch).problems, [], 'enough Intelligence');

// ---- what's saved
is(tidy({ level: 5, cls: 'fighter', multi: [{ cls: 'wizard', level: 9 }, { cls: 'fighter', level: 1 }, null, { cls: 'bard', level: 1 }] }, 'x').multi, [{ cls: 'wizard', level: 4, subclass: '' }], 'the first class always keeps a level');
is(tidy({ level: 5, cls: 'fighter', multi: 'no' }, 'x').multi, [], 'odd saves do no harm');
[s, ch] = make('paladin', 8, [['sorcerer', 3, 'draconic-sorcery']]); const code = await encode(ch, s.choices), back = tidy(await decode(`https://x/#/players/open/${code}`), 't');
is([code.slice(0, 4), R.resolve(back).hp, back.multi, R.resolve(back).problems.length], ['WB2-', s.hp, ch.multi, s.problems.length], 'through a code and back');
{ const [s1, c1] = make('fighter', 3, []); const k = await encode(c1, s1.choices); is([k.slice(0, 4), tidy(await decode(k), 't').multi], ['WB1-', []], 'one class keeps the old kind of code'); }

// ---- every pair of classes, a few levels each (node tests/test_multi.mjs 0 4: the first quarter)
const [part = 0, parts = 1] = process.argv.slice(2).map(Number); let pairs = 0, i = 0;
for (const a of R.classes) for (const b of R.classes) if (a !== b && i++ % parts === part) for (const [x, y] of [[1, 1], [5, 3], [11, 9]]) {
  const [q] = make(a.slug, x + y, [[b.slug, y]]); pairs++; is(needs(q), [], `${a.slug} ${x} / ${b.slug} ${y}`);
  if (q.spells.length !== new Set(q.spells.map(v => v.n)).size) is(1, 0, `${a.slug} ${b.slug}: a spell twice`);
  for (const w of ['NaN', 'undefined', '{pb', '{L']) if (JSON.stringify({ ...q, cls: 0, sub: 0, tracks: 0, choices: 0, sp: 0, bg: 0 }).includes(w)) is(w, '', `${a.slug} ${b.slug}`);
}

// ---- feats that need something, come in levels, or are trees
const F = tidyPack({ format: 'world-book-pack', name: 'Feats', feats: [
  { name: 'First Fighter', type: 'origin', first: ['fighter'], d: 'x', swap: true, p: 12 }, { name: 'Rare Pair', type: 'rare', min: 8, cls: { list: ['fighter', 'wizard'], lv: 4, all: true }, d: 'x' }, { name: 'Either', type: 'general', cls: { list: ['monk', 'fighter'], lv: 4 }, d: 'x' },
  { name: 'Casters', type: 'general', caster: 4, d: 'x' }, { name: 'After', type: 'general', feats: ['Either'], d: 'x' }, { name: 'Fighter Math', type: 'general', d: 'Deals {fighter*2} at {L}.', bump: [{ of: ['STR'], by: 1, top: 22 }], mech: [{ grow: ['Athletics', 'History'] }] },
  { name: 'Growing', type: 'evolution', stages: [{ d: 'One.', bump: [{ of: ['CON'], by: 1 }], mech: [{ res: [['Grow', 'pb', 'per Long Rest']] }] }, { d: 'Two.', mech: [{ res: [['Grow', 'pb*2', 'per Long Rest']] }] }] },
  { name: 'Oak', type: 'skill-tree', tree: [{ n: 'Root', start: true, d: 'r' }, { n: 'Moss', start: true, d: 'm' }, { n: 'Trunk', from: ['Root'], d: 't', mech: [{ speed: 10 }] }, { n: 'Leaf', from: ['Trunk', 'Moss'], d: 'l' }] },
  { name: 'Broken Tree', type: 'skill-tree', tree: [{ n: 'A', from: ['B'] }] }, { name: 'No Levels', type: 'evolution' }], gear: [{ n: 'Test Pistol', gp: 9, w: { dmg: '1d10', type: 'Piercing', props: ['Loading'], ranged: true, range: '30/90', cat: 'martial' } }], items: [{ name: 'Orb', rarity: 'Rare', attune: true, d: 'x' }], rules: [{ name: 'Burning', kind: 'condition', d: 'x', alt: ['On fire'] }], pdf: { name: 'Book', pages: 9 } }, DATA, SPELLS);
is([F.feats.length, F.feats.some(f => /Broken|No Levels/.test(f.name)), F.items[0].rarity, F.rules[0].alt, F.pdf], [8, false, 'rare', ['On fire'], { name: 'Book', pages: 9 }], 'a pack with the new parts'); is(tidyPack(JSON.parse(JSON.stringify(F)), DATA, SPELLS), F, 'checking twice changes nothing');
const X = new Rules(DATA, SPELLS, [checkPack(F, DATA, SPELLS)]), id = n => `mine-${n}`;
[s] = make('fighter', 4, [], {}, {}, X); is([off(s, 'feat4', id('rare-pair')), off(s, 'feat4', id('either')), off(s, 'feat4', id('casters')), off(s, 'feat4', id('after'))], ['Needs level 8', '', 'Needs 4 levels in classes that cast spells', 'Needs the feat Either'], 'what a feat needs');
[s] = make('fighter', 8, [['wizard', 4]], {}, {}, X); is([off(s, 'feat4', id('rare-pair')), off(s, 'wizard:feat4', id('rare-pair')), off(s, 'wizard:feat4', id('casters'))], ['', '', ''], 'two classes open more');
[s] = make('wizard', 4, [], {}, {}, X); is([off(s, 'feat4', id('first-fighter')), off(s, 'feat4', id('either')), off(s, 'feat4', id('casters'))], ['Only if your first class is Fighter', 'Needs level 4 in Monk or Fighter', ''], 'only for a first class');
[s] = make('fighter', 6, [], { feat4: [id('either')], feat6: [id('after')] }, {}, X); is(s.feats.filter(f => ['Either', 'After'].includes(f.name)).length, 2, 'a feat that builds on another');
let [b4] = make('fighter', 4, [], { bgMode: ['21'], bg2: ['STR'], bg1: ['CON'], feat4: ['ability-score-improvement'], asiMode: ['2'], asi2: ['DEX'] }, {}, X); [s] = make('fighter', 4, [], { bgMode: ['21'], bg2: ['STR'], bg1: ['CON'], feat4: [id('fighter-math')] }, {}, X);
is([s.scores.STR - b4.scores.STR, s.feats.find(f => f.name === 'Fighter Math').d, s.skills.find(k => k.n === 'Athletics').exp, s.skills.find(k => k.n === 'History').prof], [1, 'Deals 8 at 4.', true, true], 'boosts, sums and skills that grow');
[s] = make('fighter', 8, [], { feat4: [id('growing')], feat6: [id('growing')], feat8: ['ability-score-improvement'] }, {}, X); is([s.feats.filter(f => f.slug === id('growing')).map(f => f.name), res(s, 'Grow'), off(s, 'feat8', id('growing'))], [['Growing (level 2)'], 6, 'You already have it'], 'an evolution feat taken twice');
[s] = make('fighter', 8, [], { feat4: [id('oak')], 'feat4.node': ['Root'], feat6: ['>Trunk'], feat8: ['>Leaf'] }, {}, X); is([s.feats.filter(f => f.slug === id('oak')).map(f => f.node), s.speed, s.problems], [['Root', 'Trunk', 'Leaf'], 40, []], 'climbing a tree');
is([s.choices.find(c => c.key === 'feat4.node').options.map(o => o.id), s.choices.find(c => c.key === 'feat6').options.map(o => [o.id, o.off])], [['Root', 'Moss'], [['>Trunk', ''], ['>Leaf', 'Needs Trunk or Moss']]], 'a tree’s choices');
[s] = make('fighter', 12, [], { feat4: [id('oak')], 'feat4.node': ['Root'], feat6: ['>Trunk'], feat8: ['>Leaf'], feat12: ['ability-score-improvement'] }, {}, X); is(s.choices.some(c => c.key === 'feat12' && c.options.some(o => o.id === 'ability-score-improvement')), true, 'a finished tree gives feats back');
[s] = make('fighter', 1, [], { bgSwap: [id('first-fighter')] }, {}, X); is([s.feats.some(f => f.name === 'First Fighter'), s.feats.some(f => f.why === 'Soldier' && f.name !== 'First Fighter'), s.problems], [true, false, []], 'swapping a background’s feat');
[s] = make('fighter', 1, [], {}, {}, X); is([s.choices.find(c => c.key === 'bgSwap').picked, s.problems], [[], []], 'or not');
is([X.item.get('Test Pistol').mine, X.items[0].name, X.notes[0].pack, X.pdf.get('Feats').name], [true, 'Orb', 'Feats', 'Book'], 'shop items, magic items and rules');

console.log(fail ? `${fail} failed` : `ok: several classes by hand, ${pairs} pairs filled in, feats with needs, levels and trees`);
process.exit(fail ? 1 : 0);
