// node tests/test_rules.mjs  -- the character builder's rules.
// One paladin is taken from level 1 to 5 and checked against numbers worked out by hand. Then every class
// is filled in automatically at every level, which must leave no choice open.
import { readFileSync } from 'node:fs';
import { Rules, blank, tidy, scoresOk } from '../docs/js/rules.js';

const load = n => JSON.parse(readFileSync(new URL(`../docs/data/${n}.json`, import.meta.url)));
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
  is(s.slots, w.slots, `level ${L} slots`); is(s.resources.find(r => r.n === 'Lay On Hands').v, w.heal, `level ${L} Lay On Hands`);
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

// ---- every class and subclass, filled in for the player
let n = 0;
for (const c of R.classes) for (let L = 1; L <= 5; L++) for (const sub of L >= 3 ? R.subclassesFor(c.slug) : [{ slug: '' }]) {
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
console.log(fail ? `${fail} failed` : `ok: paladin 1-5 by hand, ${n} characters filled in`);
process.exit(fail ? 1 : 0);
