// node tests/test_dnd_tutorial.mjs   The D&D training book: every lesson is well made, points only at pages that exist, its sums and rules numbers are right, and the practice keeps to the rules.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), D = path.join(ROOT, 'docs/worlds/dnd'), at = f => new URL(`../docs/worlds/dnd/tutorial/${f}`, import.meta.url);
let bad = 0, n = 0; const ok = (v, m) => { n++; if (!v) { bad++; console.log('FAIL', m); } };
const all = (await Promise.all(['character', 'story', 'game', 'combat', 'tour'].map(f => import(at(`lessons-${f}.js`))))).flatMap(m => m.default), P = await import(at('practice.js')), B = await import(at('battle.js'));
const pages = fs.readFileSync(path.join(D, 'pages.js'), 'utf8').split('const PAGES = {')[1].split('\n};')[0], keys = new Set([...pages.matchAll(/^ {2}(\w+):/gm)].map(m => m[1]).concat('m')), home = fs.readFileSync(path.join(D, 'pages/home.js'), 'utf8'), index = fs.readFileSync(path.join(ROOT, 'docs/index.html'), 'utf8');

// the five ticks, and the ways in
for (const p of ['char', 'basic', 'advanced', 'game', 'combat', 'tour']) ok(all.filter(l => l.part === p).length >= 5, `part ${p} has too few lessons`);
ok(new Set(all.map(l => l.id)).size === all.length, 'two lessons with the same id'); ok(keys.has('learn'), 'no page at #/learn'); ok(home.includes("tile('#/learn'"), 'no tile on the cover'); ok(index.includes('data-nav="learn"'), 'not in the menu');
ok((home.match(/'wide mid'/g) || []).length === 1, 'two tiles on the same spot of the cover');
// a lesson that counts for another one, both ways
for (const l of all) if (l.same) ok(all.find(x => x.id === l.same)?.same === l.id, `${l.id}: "same" isn't said on both sides`);
// every step
const DONE = /^(typed|changed|gone|at:#\/.+|see:.+)$/;
for (const l of all) {
  ok(l.name && l.steps.length > 1 && l.end, `${l.id} isn't complete`); let had = false;
  l.steps.forEach((s, i) => {
    const w = `${l.id} ${i + 1}`; ok(s.h && s.t, `${w}: no heading or text`); had ||= !!s.at; ok(!s.on || had, `${w}: points at something before any page is opened`); ok(!(s.w && (s.on || s.at)), `${w}: practice and a page at once`);
    ok(['undefined', 'function'].includes(typeof s.done) || s.done === false || DONE.test(s.done), `${w}: unknown way to be done`); ok(s.done !== 'typed' || s.eg, `${w}: typing without an example`);
    if (s.at) { const k = /^#\/(\w*)/.exec(s.at)?.[1]; ok(keys.has(k), `${w}: no page ${s.at}`); if (/^#\/story|^#\/mine|^#\/library|^#\/players/.test(s.at)) ok(s.needs || l.needs, `${w}: needs a sign-in and doesn't say so`); }
    if (s.w) ok(P.kinds.includes(s.w.k), `${w}: no such practice`); if (s.w?.k === 'pick') ok(s.w.a.filter(a => a[1]).length === 1 && s.w.a.every(a => a[2]), `${w}: a question needs one right answer, all explained`); if (s.w?.k === 'sum') ok(Number.isInteger(s.w.answer) && s.w.why.includes(String(s.w.answer)), `${w}: the answer isn't in its explanation`);
    if (s.w?.k === 'scene') { const N = s.w.nodes, seen = new Set(), go = id => { if (seen.has(id)) return; seen.add(id); const x = N[id]; if (!x) return ok(false, `${w}: no scene ${id}`); if (x.fight) { go(x.fight.win); go(x.fight.down); } else if (!x.end) for (const g of x.go) { if (g.to) go(g.to); else { go(g.yes); go(g.no); } } }; go(s.w.start); ok(Object.keys(N).every(k => seen.has(k)), `${w}: part of the scene can't be reached`); }
  });
}
// the rules numbers it teaches are the site's own
const R = JSON.parse(fs.readFileSync(path.join(D, 'rules/lookup.json'), 'utf8')), rule = x => R.rules.find(r => r.n === x)?.d || '', text = JSON.stringify(all), C = JSON.parse(fs.readFileSync(path.join(D, 'monsters/creatures.json'), 'utf8')), gob = (Array.isArray(C) ? C : C.creatures).find(c => c.slug === 'goblin-warrior');
ok(/easy 10, medium 15, hard 20/.test(rule('Difficulty Class (DC)')), 'the DCs changed'); ok(/Natural 1:\*\* two failures/.test(rule('Death Saving Throws')), 'death saves changed'); ok(/three at most/.test(rule('Attunement')) && /three at most/.test(text), 'attunement changed');
ok(gob.ac[0] === '15' && gob.hp === 10 && gob.xp === 50 && /\+4.*1d6 \+ 2/.test(gob.actions[0].desc), 'the goblin of the practice fight changed'); ok(/\[\[50, 75, 100\]/.test(fs.readFileSync(path.join(D, 'combat/fights.js'), 'utf8')), 'the XP for a fight at level 1 changed');
// the practice
const dice = l => () => (l.shift() - 0.5) / 20, six = (d20, ...rest) => { const l = [(d20 - 0.5) / 20, ...rest.map(x => (x - 0.5) / 6)]; return () => l.shift(); };
ok(P.test({ mod: 5, dc: 15 }, dice([10])).ok, '10 + 5 reaches 15'); ok(!P.test({ mod: 5, dc: 15 }, dice([9])).ok, '9 + 5 misses 15'); ok(P.test({ mod: 0, dc: 30, attack: true }, dice([20])).crit, 'a natural 20 hits'); ok(!P.test({ mod: 30, dc: 5, attack: true }, dice([1])).ok, 'a natural 1 misses'); ok(P.test({ mod: 9, dc: 10 }, dice([1])).ok, 'a check has no natural 1');
ok(P.test({ mod: 0, dc: 10, adv: 1 }, dice([3, 17])).d === 17 && P.test({ mod: 0, dc: 10, adv: -1 }, dice([3, 17])).d === 3, 'Advantage takes the higher, Disadvantage the lower');
let s = P.deathSave({ ok: 0, bad: 0 }, 1); ok(s.bad === 2, 'a 1 is two failures'); s = P.deathSave(s, 10); ok(s.ok === 1, '10 is a success'); ok(P.deathSave(s, 20).up, 'a 20 gets up'); ok(P.deathSave(s, 9).bad === 3, '9 is a failure');
let f = P.round({ hp: 12, foe: 10, wind: 2 }, six(10, 4, 4)); ok(f.s.foe === 0 && f.s.hp === 12, 'a hit for 11 ends it, and it doesn’t hit back'); f = P.round({ hp: 12, foe: 10, wind: 2 }, (() => { const l = [0.05, 0.05]; return () => l.shift(); })()); ok(f.s.foe === 7 && f.s.hp === 12, 'a miss still grazes for 3');
ok(P.mark('<i>**a**') === '<p>&lt;i&gt;<b>a</b></p>', 'text is made safe');
// the practice battle: played 3000 times at random and 3000 times sensibly, it always ends, stays within the numbers, and can be won
const W = Array.isArray(C) ? C : C.creatures, wolf = W.find(c => c.slug === 'wolf'), minion = W.find(c => c.slug === 'goblin-minion');
ok(wolf.ac[0] === '12' && wolf.hp === 11 && /\+4.*1d6 \+ 2/.test(wolf.actions[0].desc) && minion.ac[0] === '12' && minion.hp === 7, 'the creatures of the practice battle changed');
const rnd = (seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646)(20251225), tally = [{}, {}], best = l => ['potion', 'save', 'hit', 'wind', 'end'].map(k => l.find(c => c.k === k)).find(Boolean) || l[0];
for (const wise of [0, 1]) for (let g = 0; g < 3000; g++) {
  let s = B.fresh(), t = 0; while (!s.end && t++ < 300) { const l = B.choices(s); if (!l.length) { ok(false, 'the battle has no choice to offer'); break; } if (!B.tip(s)) ok(false, 'no advice'); const x = B.act(s, wise ? best(l) : l[Math.floor(rnd() * l.length)], rnd); s = x.s; if (s.hp < 0 || s.hp > 12 || s.ally < 0 || s.ally > 10 || !x.said.every(y => y && !/undefined|NaN/.test(y))) { ok(false, `the battle went wrong: ${JSON.stringify(s)}`); break; } }
  if (!B.ENDINGS[s.end]) ok(false, `the battle doesn't end: ${JSON.stringify(s)}`); tally[wise][s.end] = (tally[wise][s.end] || 0) + 1;
}
ok(Object.keys(B.ENDINGS).every(k => tally[0][k]), 'an ending of the battle never happens'); ok(tally[1].won > 2700, `a sensible reader should win the battle: ${JSON.stringify(tally[1])}`);
console.log(bad ? `${bad} wrong` : `ok: ${all.length} lessons, ${all.reduce((t, l) => t + l.steps.length, 0)} steps, ${n} checks`); process.exit(bad ? 1 : 0);
