// node tests/test_ap_dock.mjs   The Astroprisma Oracle dock's helpers: which Oracle tables it offers, open answers in plain words,
// free dice like "2d6+1", the Challenge Roll (a tie fails), journal lines, the 150-ask limit, one question per press, and
// "I roll my own dice" (dice.js: typed numbers used in order, ones that don't fit skipped, random when none are left). Made-up content only.
globalThis.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const D = await import('../docs/worlds/astroprisma/oracle.js');
const seq = a => { let i = 0; return () => a[i++ % a.length]; };

// which tables: group 'oracle' only, one yes/no copy (the full one), yes/no and open first
const rows = [{ roll: '1', name: 'Nah' }];
const tabs = [{ id: 'mood', name: 'Moods', group: 'oracle', rows }, { id: 'oracle', name: 'Oracle: yes or no', group: 'oracle', rows }, { id: 'oracle-words', name: 'Oracle: open questions', group: 'oracle', rows },
  { id: 'oracle-yes-no', name: 'Oracle: yes/no questions', group: 'oracle', rows }, { id: 'loot', name: 'Loot', group: 'loot', rows }, { id: 'empty', name: 'Oracle: none', group: 'oracle', rows: [] }];
ok(D.oracleTables(tabs).map(t => t.id).join() === 'oracle-yes-no,oracle-words,mood', 'one yes/no table, open questions next, other tables of the group last');
ok(D.oracleTables(tabs.filter(t => t.id !== 'oracle-yes-no')).map(t => t.id)[0] === 'oracle', 'the short yes/no copy when it is the only one');
ok(D.tableLabel({ name: 'Oracle: open questions' }) === 'Open questions' && D.tableLabel({ name: 'Moods' }) === 'Moods', 'labels without "Oracle:"');

// answers in plain words
const w = D.wordsOf({ roll: '23', name: 'Lantern', text: 'Group 2 (under "Maybe, but…").' });
ok(w.name === 'Lantern' && w.text === '' && w.group === 2 && w.lean === 'Maybe, but…', 'a group note becomes which group and what it leans toward');
ok(D.wordsOf({ roll: '11', name: null, text: 'Lantern' }).name === 'Lantern', 'a row with only text uses it as its name');
ok(D.wordsOf({ name: 'Nope, and', text: 'Nope, and...' }).text === '', 'text that repeats the name is dropped');
ok(D.wordsOf({ name: 'Nope', text: 'Nope, and it rains.' }).text === 'Nope, and it rains.', 'real text is kept');
ok(D.facesOf('d66', 35).join() === '3,5' && D.facesOf('d6', 4).join() === '4', 'a d66 shows two dice');

// free dice
ok(D.parseDice('2d6+1') === '2d6+1' && D.parseDice(' d10 + 2 ') === 'd10+2' && D.parseDice('3d6-1') === '3d6-1' && D.parseDice('D66') === 'd66', 'dice texts tidied');
ok(D.parseDice('hello') === '' && D.parseDice('5') === '' && D.parseDice('99d6') === '' && D.parseDice('d1') === '' && D.parseDice('2d6++1') === '', 'not dice, too many, or nonsense');
const r = D.rollDice('2d6+1', seq([3, 5]));
ok(r.total === 9 && r.dice.join() === '3,5' && r.mod === 1, '2d6+1 rolls 3 and 5 for 9');
ok(D.rollDice('d66', seq([2, 6])).total === 26, 'd66 reads tens and units');
ok(D.rollDice('d10-2', seq([10])).total === 8 && D.rollDice('d10-2', seq([10])).mod === -2, 'a minus');

// the Challenge Roll: only higher succeeds
const win = D.challengeOf(3, 0, seq([4, 5]));
ok(win.you === 7 && win.them === 5 && win.win && !win.tie, 'player die 4 + 3 against challenge die 5 + 0 succeeds');
const tie = D.challengeOf(2, 1, seq([5, 6]));
ok(tie.you === 7 && tie.them === 7 && !tie.win && tie.tie, 'a tie fails the roller');
ok(!D.challengeOf(0, 2, seq([6, 5])).win, 'lower fails');

// journal lines
ok(D.journalText({ k: 'oracle', q: 'Is the dock safe?', steps: [{ name: 'Nope' }] }) === 'Asked the Oracle: "Is the dock safe?" — Nope', 'an Oracle question');
ok(D.journalText({ k: 'oracle', q: '', steps: [{ name: 'Gloom' }, { name: 'Nope' }] }) === 'Asked the Oracle — Gloom, then Nope', 'a chain without a question');
ok(D.journalText({ k: 'dice', expr: '2d6', name: '8' }) === 'Rolled 2d6: 8.', 'a dice roll');
ok(D.journalText({ k: 'chal', who: 'Zed', stat: 'x', you: 7, them: 5, win: true }, () => 'Wits') === 'Zed made a Wits Challenge Roll: 7 against 5, success.', 'a Challenge Roll');

// the limit, and colours
const many = Array.from({ length: 155 }, (_, i) => ({ id: `a${i}`, at: i, own: i % 2 === 0 })).concat(Array.from({ length: 160 }, (_, i) => ({ id: `m${i}`, at: 1000 + i, own: true })));
const gone = D.overflow(many);
ok(gone.length === 78 + 160 - 150 && gone.includes('a0') && !gone.includes('a1') && !gone.includes('m159'), 'only one’s own oldest asks go, past 150');
ok(D.overflow([{ id: 'x', at: 1, own: true }]).length === 0, 'nothing to remove under the limit');
ok(D.safeColor('#12abEF') === '#12abEF' && D.safeColor('red;x:1') === D.COLORS[0][0] && D.COLORS.length >= 10, 'only plain colours get into the page');

ok(['d4', 'd6', 'd10', 'd20', 'd66'].every(d => D.DICE.includes(d)), 'the dice buttons have d4, d20 and d66');

// who asked, the Anomaly, and one question per press
ok(D.journalText({ k: 'oracle', q: 'Open?', sf: 'Zed', steps: [{ name: 'Nope' }] }) === 'Zed asked the Oracle: "Open?" — Nope', 'the Spacefarer who asked goes in the journal');
ok(D.journalText({ k: 'dice', expr: 'd6', name: '4', sf: 'Zed' }) === 'Zed rolled d6: 4.', 'and who rolled');
ok(D.anomalyText(3) === '3' && D.anomalyText({ name: 'Gloom' }) === 'Gloom' && D.anomalyText(null) === '' && D.anomalyText(0) === '0', 'the Anomaly as words');
const g = D.tapGuard(); let asked = 0;
ok(g.run(() => asked++) && !g.run(() => asked++) && asked === 1 && g.busy, 'a second tap while the first is on its way asks nothing');
g.done(); ok(g.run(() => asked++) && asked === 2, 'once it is saved, the next press asks again');

// I roll my own dice
const X = await import('../docs/worlds/astroprisma/dice.js');
X._resetDice();
ok(!X.ownDice(), 'own dice are off unless ticked');
X.queueDice('5'); ok(X.roll('d6').total >= 1 && X.diceLeft().length === 1, 'while off, typed numbers are not used');
X.clearDice(); ok(X.diceLeft().length === 0, 'Clear empties the queue');
X.ownDice(true);
ok(X.queueDice('4, 12 3') === 3 && X.diceLeft().join() === '4,12,3', 'typed numbers go in, in order');
const two = X.roll('2d6');
ok(two.dice.join() === '4,3' && two.total === 7 && X.diceLeft().join() === '12', 'each die takes the next number that fits it; a 12 is skipped by a d6');
ok(X.roll('d20').total === 12 && X.diceLeft().length === 0, 'and kept for a die it fits');
ok(X.queueDice('0 00 abc 101 -') === 2 && X.diceLeft().join() === '10,100', '0 is a d10’s 10, 00 a d100’s 100, 101 and words are not dice');
X.clearDice();
ok(X.queueDice('35') === 1 && X.roll('d66').total === 35, 'a typed 35 is a d66 roll of 3 and 5');
X.queueDice('3 5'); ok(X.roll('d66').total === 35, 'or two typed d6');
X.queueDice('6 3'); const ch = X.challenge(2, 1);
ok(ch.a === 6 && ch.b === 3 && ch.win, 'a Challenge Roll takes your die, then the Challenge die');
X.queueDice('2'); ok(X.roll('d6', () => 5).total === 5 && X.diceLeft().join() === '2', 'a page’s own dice (tests) still win over the typed ones');
ok(X.onTable({ dice: 'd6', rows: [{ roll: '1-2', name: 'Low' }, { roll: '3-6', name: 'High' }] }).row.name === 'Low' && X.diceLeft().length === 0, 'a table roll uses the typed die');
ok(X.randomSince() === 0, 'nothing rolled at random yet');
let told = 0; const stop = X.onDice(() => told++);
const fall = X.roll('d10').total; ok(fall >= 1 && fall <= 10 && X.randomSince() === 1 && told > 0, 'no typed dice left: rolled at random, and the dock is told');
stop(); X.queueDice('4'); ok(X.randomSince() === 0, 'new typed dice clear the note');
X.ownDice(false); X.clearDice();

// "I rolled 7": the row for a typed total
const tb = { rows: [{ roll: '1-2' }, { roll: '3-6' }, { roll: '7+' }, { roll: '96-00' }] };
ok(X.rowFor(tb, 1) === 0 && X.rowFor(tb, 6) === 1 && X.rowFor(tb, 9) === 2 && X.rowFor({ rows: [{ roll: '96-00' }] }, 100) === 0 && X.rowFor(tb, 0) === -1 && X.rowFor(null, 3) === -1, 'the row a typed total lands on');

console.log(bad ? `${bad} failed` : 'All good'); process.exit(bad ? 1 : 0);
