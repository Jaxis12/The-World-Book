// node tests/test_starters.mjs   The starters in systems/starters do what they say, on made-up content, and stay free of any game (they import nothing).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as B from '../systems/starters/builder.js';
import * as V from '../systems/starters/versions.js';
import * as D from '../systems/starters/dice.js';
import * as S from '../systems/starters/secrets.js';
import * as Q from '../systems/starters/quests.js'; import * as C from '../systems/starters/campaigns.js';
const dir = new URL('../systems/starters/', import.meta.url); for (const f of fs.readdirSync(dir)) assert(!/^\s*import\b|\bimport\(/m.test(fs.readFileSync(new URL(f, dir), 'utf8')), `${f} imports something: a starter has to work wherever it's copied`);

// builder: a trade decides which tools there are; a second knack only for bakers
const o = (id, more) => ({ id, name: id[0].toUpperCase() + id.slice(1), ...more }), has = (ch, k, v) => (ch.picks[k] || []).includes(v);
const STEPS = [
  { id: 'trade', name: 'Trade', choices: () => [{ key: 'trade', label: 'Your trade', clears: ['tool'], options: [o('baker', { good: true }), o('smith'), o('king', { off: 'Needs a crown' })] }] },
  { id: 'tools', name: 'Tools', choices: ch => [{ key: 'tool', label: 'A tool', options: has(ch, 'trade', 'smith') ? [o('hammer')] : [o('whisk'), o('oven')] }, { key: 'knack', label: 'Knacks', n: 2, options: [o('strong'), o('kind'), ...(has(ch, 'trade', 'baker') ? [o('sweet')] : [])] }] },
  { id: 'pet', name: 'Pet', choices: () => [{ key: 'pet', label: 'A pet', optional: true, options: [o('cat', { note: '<b>purrs</b>' })] }] },
];
let ch = B.fresh(null); assert.deepEqual(B.problems(STEPS, ch).map(p => p.key), ['trade', 'tool', 'knack']);
assert.equal(B.pick(STEPS, ch, 'trade', 'king'), ch, 'a closed option can’t be taken'); assert.equal(B.pick(STEPS, ch, 'nope', 'x'), ch);
ch = B.pick(STEPS, ch, 'trade', 'baker'); for (const k of ['sweet', 'kind', 'strong']) ch = B.pick(STEPS, ch, 'knack', k); assert.deepEqual(ch.picks.knack, ['sweet', 'kind'], 'no more than two');
ch = B.pick(STEPS, ch, 'tool', 'whisk'); assert.equal(B.problems(STEPS, ch).length, 0);
let sm = B.pick(STEPS, ch, 'trade', 'smith'); assert.equal(sm.picks.tool, undefined); assert.deepEqual(B.picked(STEPS, sm).knack, ['kind'], 'what no longer fits doesn’t count'); assert.deepEqual(B.picked(STEPS, B.pick(STEPS, sm, 'trade', 'baker')).knack, ['sweet', 'kind'], '...and is back when it fits');
assert.deepEqual(B.finish(STEPS, ch).todo.map(t => t.key), ['name']); assert.equal(B.finish(STEPS, { ...ch, name: 'Pim' }).ch.made, true);
const full = B.autofill(STEPS, B.fresh({ name: 'Pim' }), { want: { knack: ['kind'] }, die: () => 1 }); assert.deepEqual(full.picks, { trade: ['baker'], tool: ['whisk'], knack: ['kind', 'strong'] });
assert.deepEqual(B.autofill(STEPS, sm, { die: () => 1 }).picks.trade, ['smith'], 'never changes a pick'); assert.deepEqual(Object.keys(B.autofill(STEPS, B.fresh(), { only: 'trade' }).picks), ['trade']);
for (let i = 0; i < 200; i++) assert.equal(B.problems(STEPS, B.autofill(STEPS, B.fresh())).length, 0);
for (const odd of [undefined, 7, 'x', [], { picks: 3 }, { picks: { trade: 'baker', tool: [5, null] } }]) assert.doesNotThrow(() => B.html(STEPS, B.fresh(odd), 'tools'));
const page = B.html(STEPS, ch, 'pet'); assert(page.includes('✓') && !page.includes('<b>purrs')); assert(B.html(STEPS, ch, 'trade').includes('Needs a crown'));

// versions
const all = [{ id: 'mb', name: 'Moss Beast', year: 2024, level: 2 }, { id: 'mb14', name: 'Moss Beasts (2014)', year: 2014, level: 2 }, { id: 'old', name: 'Bog Hound', year: 2014, twin: 'mb' }, { id: 'elder', name: 'Moss Beast Elder', year: 2024, level: 9 }, { id: 'ann', name: 'Ann', who: true, book: 'A' }, { id: 'ann2', name: 'Ann', who: true, book: 'B' }, { id: 'cup', name: 'Cup', book: 'A' }];
const g = V.group(all, [[/^moss beast/i, 'Moss Beasts']]), e = V.entries(all, g); assert.equal(e.length, 4, 'two people with one name stay two'); assert.equal(e.flatMap(x => x.kinds.flatMap(k => k.list)).length, all.length, 'nobody lost, nobody twice');
const moss = e.find(x => x.title === 'Moss Beasts'); assert.deepEqual(moss.kinds.map(k => k.list.map(x => x.id)), [['mb', 'old', 'mb14'].sort((a, b) => ['mb', 'mb14', 'old'].indexOf(a) - ['mb', 'mb14', 'old'].indexOf(b)), ['elder']]);
assert.equal(V.entries([all[3]], g)[0].title, 'Moss Beast Elder', 'one kind left keeps its own name'); assert.equal(V.versionName(all[0], moss.kinds[0].list), '2024'); assert.equal(V.versionName(all[1], moss.kinds[0].list), '2014 · Moss Beasts (2014)');
assert.equal(V.plainName('Glass'), 'glass');

// dice
const { seq } = D; assert.equal(D.roll('2d6+3', seq(3, 6)).total, 12); assert.equal(D.roll('1d8 - 1d4', seq(5, 2)).total, 3); assert.equal(D.roll('d20', seq(20)).total, 20); for (const no of ['', '5', 'two', 'd0', '2d', '1d6+']) assert.equal(D.roll(no), null, no);
assert.equal(D.beat(20, 2, 15, seq(13)).ok, true); assert.equal(D.against(10, 1, 2, 'lose', seq(5, 4)).result, 'lose'); assert.equal(D.against(10, 3, 1, 'lose', seq(5, 5)).result, 'win');
assert.equal(D.under(50, 0, seq(10, 10)).n, 100); assert.equal(D.under(50, 1, seq(5, 7, 2)).n, 25); assert.equal(D.under(50, -1, seq(5, 7, 2)).n, 75); assert.equal(D.under(50, 0, seq(1, 10)).n, 1);
assert.equal(D.pool(4, 6, 5, seq(5, 6, 1, 4)).hits, 2); assert.deepEqual(D.explode(6, seq(6, 6, 2)), { rolls: [6, 6, 2], total: 14 }); assert.equal(D.explode(6, () => 6).rolls.length, 200);
const rows = [{ from: 1, to: 2, t: 'rain' }, { from: 3, t: 'sun' }]; assert.equal(D.table(6, rows, seq(3)).row.t, 'sun'); assert.equal(D.table(6, rows, seq(4)).row, null); for (let i = 0; i < 500; i++) { const n = D.real(6); assert(n >= 1 && n <= 6 && Number.isInteger(n)); }

// secrets
const foe = { name: 'Bog Hound', word: 'hurt', hp: 7, notes: 'SPY' }, { shared, secret } = S.split(foe, ['hp', 'notes']); assert(!JSON.stringify(shared).includes('SPY') && !('hp' in shared)); assert.deepEqual(S.join(shared, secret), foe);
const camp = { gm: 3, who: [4, 5] }; assert.deepEqual(S.seeFor(camp, 'crew'), [0, 3, 4, 5]); assert.deepEqual(S.seeFor(camp, 'gm'), [0, 3]); assert.deepEqual(S.seeFor(camp, [5, 9]), [0, 3, 5], 'nobody from outside the campaign'); assert.equal(S.seeFor(camp, [9]), 'none'); assert.equal(S.seeFor(camp, undefined), 'none');
assert.deepEqual([[0, 8], [2, 8], [5, 8], [8, 8]].map(a => S.health(...a)), ['down', 'badly hurt', 'hurt', 'fine']);

// quests: inn -> mill -> (cave, and the held trap)
const line = { id: 'q', name: 'The lost bell', steps: [{ id: 'a', asks: ['Old Mira'], shows: ['mill'], next: ['b', 'trap'] }, { id: 'b', asks: ['the bell'], shows: ['cave', 'mill'], next: ['c'] }, { id: 'trap', asks: ['the ferryman'], shows: ['pit'], hold: true }, { id: 'c', asks: ['the king'], shows: ['castle'] }] };
const before = JSON.stringify(line), h = Q.heard(line, 'Bram, can you go and find old  mira?'); assert.deepEqual([h.show, h.hide], [['mill'], []]); assert.equal(JSON.stringify(line), before, 'the line itself is never changed');
assert.deepEqual(Q.heard(line, 'Find the king and the bell').show, [], 'a guess from further on shows nothing'); assert.deepEqual(Q.heard(line, 'Find Old Miranda').show, [], 'whole words only');
assert.deepEqual(Q.heard(h.line, 'ask the ferryman').show, [], 'held: never by itself'); assert.deepEqual(Q.give(h.line, 'trap').show, ['pit'], '...but the game master can');
const f = Q.finish(h.line, 'a'); assert.deepEqual(f.show, ['cave'], 'the next place, once, without the trap'); assert.deepEqual(Q.takeBack(f.line, 'b').hide, ['cave'], 'the mill stays: the first step shows it too');
assert.deepEqual(Q.heard(h.line, 'Find Old Mira').show, [], 'asked twice, shown once'); assert.deepEqual(Q.finish(line, 'nope').show, []); for (const odd of [undefined, 7, {}, { steps: 'x' }, { steps: [null, { id: 'z', asks: 5, shows: 3, next: 'b' }] }]) assert.doesNotThrow(() => { Q.heard(odd, 'x'); Q.heard(odd, null); Q.finish(odd, 'z'); Q.ready(odd); });
// campaigns: 3 runs one with 4 and 5; 6 isn't in it
const cd = C.newCampaign('toy', 3, { name: ' The Lamp Road ', who: [4, 5, 3, 4, 'x'], now: 1 }); assert.deepEqual(cd, { g: 'toy', t: 'camp', name: 'The Lamp Road', who: [4, 5], over: false, made: 1 });
const lamp = C.campaign({ id: 'lamp', owner: 3, d: cd }); assert(C.isGm(lamp, 3) && !C.isGm(lamp, 0) && !C.isGm(lamp, 4) && !C.isGm(null, 3), 'whoever made it runs it, not the site\u2019s DM'); assert.deepEqual(C.table(lamp), [0, 3, 4, 5]); assert.deepEqual(S.seeFor(lamp, 'crew'), [0, 3, 4, 5], 'fits secrets.js');
const ann = { id: 'ann', owner: 4, camp: 'lamp' }, bob = { id: 'bob', owner: 5, camp: '' }, cat = { id: 'cat', owner: 6, camp: 'lamp' }; assert.deepEqual(C.crewOf(lamp, [ann, bob, cat]).map(c => c.id), ['ann'], 'invited and put in, both');
assert(C.mayTouch(lamp, 3, ann) && !C.mayTouch(lamp, 3, bob) && !C.mayTouch(lamp, 3, cat) && C.mayTouch(lamp, 5, bob) && !C.mayTouch(lamp, 5, ann));
const things = [{ id: 'inn', owner: 3, see: [0, 3, 4, 5] }, { id: 'cellar', owner: 3, see: 'none' }, { id: 'note', owner: 4, see: 'none' }]; assert.deepEqual(C.lookAs(lamp, 4, things).map(t => t.id), ['inn', 'note']); assert.deepEqual(C.lookAs(lamp, 5, things).map(t => t.id), ['inn']); assert.deepEqual(C.lookAs(lamp, 6, things), []);
assert.deepEqual(C.letRun('toy', 'lamps', [4, 4]), { g: 'toy', t: 'runs', from: 'lamps', who: [4] }); assert.doesNotThrow(() => C.campaign({ id: 'x', owner: 1 }));
console.log('ok: the builder, versions, dice, secrets, quests and campaigns starters');
