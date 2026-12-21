// node tests/test_rules.mjs  -- the character builder's rules.
// One paladin is taken from level 1 to 5 and checked against numbers worked out by hand. Then every class
// is filled in automatically at every level, which must leave no choice open.
import { file } from '../docs/js/shared/world.js';
import { readFileSync } from 'node:fs';
import { Rules, blank, tidy, scoresOk, ABIL } from '../docs/worlds/dnd/characters/rules.js';

const load = n => JSON.parse(readFileSync(file(n)));
const R = new Rules(load('players'), load('spells'));
let fail = 0;
const is = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) { fail++; console.log(`FAIL ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); } };

// ---- a human paladin, soldier background
const ch = blank('t');
Object.assign(ch, { name: 'Test', cls: 'paladin', background: 'soldier', species: 'human', size: 'Medium' });
R.suggestScores(ch);
Object.assign(ch.picks, {
  clsSkills: ['Persuasion', 'Religion'], bgTool: ['Dice'], humanSkill: ['Perception'], humanFeat: ['alert'],
  mastery: ['Longsword', 'Javelin'], langs: ['Dwarvish', 'Elvish'], prepared: ['Bless', 'Cure Wounds'],
});
const atk = s => { const a = s.attacks.find(x => x.n === 'Longsword'); return [a.hit, a.dmg, a.mastery]; };
const want = {
  1: { hp: 12, ac: 18, hit: ['+5', '1d8+3 slashing', 'Sap'], slots: [2, 0, 0], heal: 5, dc: 12, attacks: 1 },
  2: { hp: 20, ac: 19, hit: ['+5', '1d8+3 slashing', 'Sap'], slots: [2, 0, 0], heal: 10, dc: 12, attacks: 1 },
  3: { hp: 28, ac: 19, hit: ['+5', '1d8+3 slashing', 'Sap'], slots: [3, 0, 0], heal: 15, dc: 12, attacks: 1 },
  4: { hp: 36, ac: 19, hit: ['+6', '1d8+4 slashing', 'Sap'], slots: [3, 0, 0], heal: 20, dc: 12, attacks: 1 },
  5: { hp: 44, ac: 19, hit: ['+7', '1d8+4 slashing', 'Sap'], slots: [4, 2, 0], heal: 25, dc: 13, attacks: 2 },
};
const gained = {
  2: () => { ch.picks.style = ['Defense']; ch.picks.prepared.push('Heroism'); },
  3: () => { ch.subclass = 'oath-of-devotion'; ch.picks.prepared.push('Command'); },
  4: () => { Object.assign(ch.picks, { feat4: ['ability-score-improvement'], asiMode: ['11'], asi11: ['STR', 'CHA'] }); ch.picks.prepared.push('Divine Favor'); },
  5: () => { ch.picks.prepared.push('Lesser Restoration'); },
};
for (let L = 1; L <= 5; L++) {
  ch.level = L;
  if (gained[L]) { is(R.resolve(ch).problems.length > 0, true, `level ${L} asks for something new`); gained[L](); }
  const s = R.resolve(ch), w = want[L];
  is(s.problems, [], `level ${L} nothing left to do`);
  is(s.hp, w.hp, `level ${L} HP`); is(s.ac.value, w.ac, `level ${L} AC`); is(atk(s), w.hit, `level ${L} longsword`);
  is(s.slots.slice(0, 3), w.slots, `level ${L} slots`); is(s.resources.find(r => r.n === 'Lay On Hands').v, w.heal, `level ${L} Lay On Hands`);
  is(s.casting.dc, w.dc, `level ${L} spell DC`); is(s.extraAttack, w.attacks, `level ${L} attacks`);
}
let s = R.resolve(ch);
is(s.scores, { STR: 18, DEX: 10, CON: 14, INT: 8, WIS: 12, CHA: 15 }, 'scores at 5');
is(s.init, 3, 'initiative with Alert'); is(s.passive, 14, 'passive Perception'); is(s.gp, 23, 'gold');
is(s.spells.filter(x => x.always).map(x => x.n), ['Divine Smite', 'Protection from Evil and Good', 'Shield of Faith', 'Aid', 'Find Steed', 'Zone of Truth'], 'always prepared');
is(s.skills.filter(x => x.prof).map(x => x.n), ['Athletics', 'Intimidation', 'Perception', 'Persuasion', 'Religion'], 'skills');
is(s.saves.filter(x => x.prof).map(x => [x.a, x.v]), [['WIS', 4], ['CHA', 5]], 'saves');
is(s.ac.notes, [], 'no Mage Armor');

// a skill already owned can't be picked again, and saving and loading changes nothing
ch.picks.clsSkills = ['Athletics', 'Religion'];
is(R.resolve(ch).problems.map(p => p.step), ['skills'], 'a repeated skill is refused');
ch.picks.clsSkills = ['Persuasion', 'Religion'];
is(R.resolve(tidy(JSON.parse(JSON.stringify(ch)), 't')).hp, 44, 'same after saving');
is(tidy({ level: 99, picks: { a: 'x' }, scores: { base: { STR: 400 } } }, 'q').level, 1, 'a broken file falls back');

// ---- the same numbers at level 20, worked out by hand
const full = (cls, subclass, picks = {}, level = 20) => { const q = blank('x'); Object.assign(q, { name: 'Full', cls, subclass, level, background: 'soldier', species: 'human', size: 'Medium' }); R.suggestScores(q); Object.assign(q.picks, picks); return [R.autofill(q), q]; };
ch.level = 20; s = R.autofill(ch);
is([s.pb, s.slots, s.extraAttack], [6, [4, 3, 3, 3, 2, 0, 0, 0, 0], 2], 'paladin 20: bonus, slots, attacks');
is(s.saves.map(x => x.v), ABIL.map(a => s.mods[a] + (['WIS', 'CHA'].includes(a) ? 6 : 0) + Math.max(1, s.mods.CHA)), 'Aura of Protection');
is(ch.picks.asi11, ['STR', 'CHA'], 'the level 4 boost is still there');
is(s.spells.filter(x => x.why === 'Oath of Devotion').length, 10, 'oath spells');
[s] = full('fighter', 'champion');
is([s.extraAttack, s.resources.find(r => r.n === 'Indomitable').v, s.resources.find(r => r.n === 'Action Surge').v, s.mastered.length], [4, 3, 2, 6], 'fighter 20');
is(s.feats.filter(f => f.why === 'Fighting Style').length, 2, 'two fighting styles');
is(s.choices.filter(c => /feat$|Boon$/.test(c.label) && /^feat/.test(c.key)).map(c => c.key), ['feat4', 'feat6', 'feat8', 'feat12', 'feat14', 'feat16', 'feat19'], 'fighter feats');
const asi = (a, b) => Object.fromEntries([4, 8, 12, 16].flatMap((n, i) => { const t = n === 4 ? '' : String(n), x = [a, a, b, b][i]; return [[`feat${n}`, ['ability-score-improvement']], [`asiMode${t}`, ['2']], [`asi2${t && '.'}${t}`, [x]]]; }));
[s] = full('barbarian', 'path-of-the-berserker', { ...asi('STR', 'CON'), feat19: ['boon-of-fate'], 'feat19.ab': ['STR'] });
is([s.scores.STR, s.scores.CON, s.extraAttack], [24, 23, 2], "barbarian 20: Primal Champion (17+2+1+4, 15+2+2+4)");
[s] = full('barbarian', 'path-of-the-berserker', { bgMode: ['21'], bg2: ['STR'], bg1: ['CON'], ...asi('CON', 'CON') });
is(Math.max(...ABIL.map(a => s.scores[a])) <= 25, true, 'never above 25');
[s] = full('wizard', 'evoker');
is([s.slots, s.book.length, s.spells.filter(x => x.why === 'Wizard' && x.l).length], [[4, 3, 3, 3, 3, 2, 2, 1, 1], 44 + 9, 25], 'wizard 20');
is(s.spells.filter(x => x.why === 'Spell Mastery').map(x => x.l).join() + s.spells.filter(x => x.why === 'Signature Spells').map(x => x.l).join(), '1,23,3', 'Spell Mastery and Signature Spells');
is([2, 3, 4, 5, 6, 7, 8, 9].map(l => s.book.filter(n => R.spell.get(n).l >= l).length <= (20 - 2 * l + 2) * 2 + 9), Array(8).fill(true), 'the book keeps to its levels');
[s] = full('warlock', 'fiend-patron', { invocations: ['Pact of the Blade', 'Thirsting Blade', 'Devouring Blade', 'Agonizing Blast'], cantrips: ['Eldritch Blast'], 'blast.Agonizing Blast': ['Eldritch Blast'] });
is([s.slots, s.spells.filter(x => x.why === 'Mystic Arcanum').map(x => x.l), s.extraAttack], [[0, 0, 0, 0, 4, 0, 0, 0, 0], [6, 7, 8, 9], 3], 'warlock 20');
is(/^1d10\+\d force$/.test(s.attacks.find(a => a.n === 'Eldritch Blast').dmg) && /four beams/.test(s.attacks.find(a => a.n === 'Eldritch Blast').note), true, 'four beams');
for (const [L, d] of [[1, '1d10'], [5, '2d10'], [11, '3d10'], [17, '4d10']]) { [s] = full('sorcerer', 'draconic-sorcery', { cantrips: ['Fire Bolt'] }, L); is(s.attacks.find(a => a.n === 'Fire Bolt').dmg, `${d} fire`, `Fire Bolt at ${L}`); }
[s] = full('monk', 'warrior-of-the-open-hand');
is([s.saves.every(x => x.prof), s.speed], [true, 60], 'monk 20: every save, speed');
[s] = full('rogue', 'thief');
is([s.skills.filter(x => x.exp).length, s.resources.find(r => r.n === 'Sneak Attack').v, s.saves.filter(x => x.prof).length], [4, '10d6', 4], 'rogue 20');
[s] = full('bard', 'college-of-lore');
is([s.skills.filter(x => x.exp).length, s.spells.filter(x => x.why === 'Words of Creation').length, s.spells.filter(x => x.why === 'Magical Discoveries').length], [4, 2, 2], 'bard 20');
[s] = full('rogue', 'open5e-eldritch-trickster');
is([s.slots.slice(0, 5), s.spells.filter(x => x.l && x.why === 'Eldritch Trickster').length], [[4, 3, 3, 1, 0], 13], 'Eldritch Trickster 20');

// ---- every class and subclass, filled in for the player
let n = 0;
const some = L => process.argv.includes('--all') || L <= 6 || [9, 11, 14, 17, 19, 20].includes(L);      // --all tries all 20 levels
for (const c of R.classes) for (let L = 1; L <= 20; L++) if (some(L)) for (const sub of L >= 3 ? R.subclassesFor(c.slug) : [{ slug: '' }]) {
  const q = blank('x'), bg = R.backgrounds[n % R.backgrounds.length], sp = R.species[n % R.species.length];
  Object.assign(q, { name: 'Auto', level: L, cls: c.slug, subclass: sub.slug, background: bg.slug, species: sp.slug });
  const label = `${c.slug} ${L} ${sub.slug} ${bg.slug} ${sp.slug}`;
  try {
    const t = R.autofill(q);
    if (t.problems.length) { fail++; console.log('FAIL', label, JSON.stringify(t.problems)); }
    if (!scoresOk(q.scores) || [t.hp, t.ac.value, t.speed, t.init, ...t.skills.map(k => k.v)].some(v => !Number.isFinite(v))) { fail++; console.log('FAIL numbers', label); }
    if (new Set(t.spells.map(x => x.n)).size !== t.spells.length) { fail++; console.log('FAIL double spell', label, t.spells.map(x => x.n)); }
    if (/undefined|NaN|\[object/.test(JSON.stringify([t.attacks, t.resources, t.ac.how]))) { fail++; console.log('FAIL text', label, JSON.stringify([t.attacks, t.resources])); }
  } catch (e) { fail++; console.log('FAIL', label, e.stack.split('\n').slice(0, 3).join(' ')); }
  n++;
}
for (const c of R.classes) for (const k of ['cantrips', 'prepared']) if (c.levels.some((l, i) => i && l[k] < c.levels[i - 1][k])) { fail++; console.log('FAIL', c.slug, k, 'goes down as levels go up'); }
if (R.cls.get('wizard').levels[19].prepared !== 25 || R.cls.get('druid').levels[6].cantrips !== 3) { fail++; console.log('FAIL the tables differ from the SRD'); }
console.log(fail ? `${fail} failed` : `ok: paladin 1-5 and level 20 by hand, ${n} characters filled in`);
process.exit(fail ? 1 : 0);
