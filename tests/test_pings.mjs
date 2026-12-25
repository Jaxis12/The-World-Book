// node tests/test_pings.mjs   Who is told that a fight is going on: only its party, only in D&D's book, and the DM's switch for it. Opens the site in a browser if there is one.
import { browser, serve, found } from '../tools/site/browser.mjs';
const kept = {}; globalThis.location ??= { hostname: 'example.test', hash: '' }; globalThis.localStorage ??= { getItem: k => kept[k] ?? null, setItem(k, v) { kept[k] = String(v); }, removeItem(k) { delete kept[k]; } }; globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, setAttribute() {}, append() {}, dataset: {} }), body: null, head: { append() {} }, querySelector: () => null, documentElement: { dataset: {} } };
const { tells, hears } = await import('../docs/js/story/pings.js'), { viewFor } = await import('../docs/js/shared/savedrules.js'), { Book } = await import('../docs/js/shared/saved.js');
let bad = 0, n = 0; const is = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log(`FAIL ${m}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`); } };
const T = 1e12, H = 3600000, fight = (up, owner = 0, d = {}) => ({ id: 'f1', owner, up, changed: T, d: { on: true, began: T, since: T, ...d } }), mine = { who: [1] }, theirs = { who: [1, 2], dm: 1 }, sits = { ...theirs, seat: true };

is(tells(fight('g1'), mine, 1, {}, T), 'all', 'a player in it is told'); is(tells(fight('g1'), mine, 0, {}, T), 'asks', 'the DM who started it only hears what players ask');
is(tells(fight('g1'), undefined, 0, {}, T), '', 'nothing of a campaign that was deleted'); is(tells(fight('g1'), { ...mine, over: true }, 1, {}, T), '', 'or finished'); is(tells(fight('g1', 0, { on: false }), mine, 1, {}, T), '', 'or of a fight that ended');
is([tells(fight('g1'), mine, 1, {}, T + 11 * H), tells(fight('g1'), mine, 1, {}, T + 13 * H)], ['all', ''], 'a fight nobody touched for half a day is forgotten');
is([tells(fight('g1', 1), theirs, 0, {}, T), tells(fight('g1', 1), sits, 0, {}, T), tells(fight('g1', 1), theirs, 0, { g1: true }, T), tells(fight('g1', 1), sits, 0, { g1: false }, T)], ['', 'all', 'all', ''], 'a campaign a player runs: the DM hears of it if they play in it, unless switched');
is([hears('', null, 0, {}), hears('', null, 0, { main: false }), hears('g1', theirs, 2, { g1: false })], [true, false, true], 'the first campaign has a switch too, and it never silences players');
const B = new Book(0); B.put([{ id: 'campaign1', kind: 'g', up: '', see: 'all', d: { name: 'One', who: [1] } }, { id: 'fightaa1', kind: 'r', up: 'campaign1', see: 'all', d: { name: 'X', on: true, began: T } }]);
is([1, 2].map(p => viewFor(B.map.values(), p).some(i => i.kind === 'r')), [true, false], 'someone outside the party never gets the fight at all');

if (!found()) console.log('No Edge or Chrome here, so the bar wasn’t looked at.');
else {
  const s = await serve(new URL('../docs', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), b = await browser();
  try {
    const t = await b.tab(); await t.size(1200, 900); await t.go(s.url); await t.run(`localStorage.setItem('worldbook.cloudurl', '${s.url.replace(/\/$/, '')}')`);      // never the real one
    const open = async (me, at) => {
      await t.go(`${s.url}?${Math.random()}#/monsters`);
      await t.run(`const wait = ms => new Promise(r => setTimeout(r, ms)); const { cloud } = await import('./js/shared/cloud.js'), { book } = await import('./js/shared/saved.js'); await import('./worlds/dnd/combat/tracker.js');
        cloud.who = () => ({ me: { id: ${me}, role: ${me} ? 'player' : 'dm', games: [], name: 'Me' }, players: [{ id: 1, name: 'Ann' }, { id: 2, name: 'Bo' }], mates: [], off: false }); cloud.call = async () => { throw new Error('no server in this test'); }; await book.ready?.(); window.B = book; window.wait = wait; const now = Date.now(), f = (id, up, owner, name) => ({ id, kind: 'r', owner, up, see: 'all', rev: 1, changed: now, d: { name, on: true, began: now, since: now, round: 1, turn: '', from: '', clock: {}, list: [] } }), g = (id, d) => ({ id, kind: 'g', owner: 0, up: '', see: 'all', rev: 1, changed: now, d: { name: id, who: [1, 2], made: 1, over: false, ...d } });
        window.put = l => { book.map.clear(); for (const x of l) book.map.set(x.id, x); book.tell?.('there'); }; window.F = f; window.G = g; window.bar = async h => { location.hash = h; await wait(500); return document.querySelector('.fight-bar span')?.innerText || ''; };`);
    };
    await open(1); await t.run(`put([G('campaign1'), F('fightaa1', 'campaign1', 0, 'Bridge')])`);
    is(await t.run(`return [await bar('#/spells'), await bar('#/ap'), await bar('#/ts'), await bar('#/coc'), await bar('#/'), await bar('#/monsters')]`), ['Bridge is going on.', '', '', '', '', 'Bridge is going on.'], 'a player sees it in D&D, not on the shelf or in another game');
    is(await t.run(`document.querySelector('.fight-bar button').click(); return bar('#/spells')`), '', 'closing it'); await open(1); await t.run(`put([G('campaign1'), F('fightaa1', 'campaign1', 0, 'Bridge')])`); is(await t.run(`return bar('#/spells')`), '', 'it stays closed after coming back');
    await open(0); await t.run(`put([F('fightaa2', 'deleted11', 0, 'Watch')])`); is(await t.run(`return bar('#/spells')`), '', 'a fight left over from a deleted campaign');
    await t.run(`put([G('campaign1', { dm: 1, seat: true }), F('fightaa3', 'campaign1', 1, 'Mill')])`); is(await t.run(`return bar('#/spells')`), 'Mill is going on.', 'the DM who plays in a player’s campaign');
    await t.run(`put([G('campaign1', { dm: 1 }), F('fightaa3', 'campaign1', 1, 'Mill')])`); is(await t.run(`return bar('#/spells')`), '', 'not one they aren’t in');
    const sw = await t.run(`const q = x => document.querySelector(x); await bar('#/story'); for (let i = 0; i < 60 && !q('.st-tabs, .st-start, .cps'); i++) await wait(100); await bar('#/story/party'); for (let i = 0; i < 60 && !q('[data-pings]'); i++) await wait(100); const b = q('[data-pings]'); if (!b) return document.querySelector('#view').innerText.slice(0, 300); const was = b.checked; b.click(); await wait(400); const on = q('[data-pings]').checked, says = await bar('#/spells'); await bar('#/story/party'); for (let i = 0; i < 60 && !q('[data-pings]'); i++) await wait(100); const stays = q('[data-pings]').checked; return [was, on, says, stays, B.get('settings0').d.pings]`);
    is(sw, [false, true, 'Mill is going on.', true, '{"campaign1":true}'], 'the switch on the Party page'); if (process.argv[2]) await t.shot(process.argv[2]);
    await t.run(`document.querySelector('[data-pings]').click()`); is(await t.run(`return bar('#/spells')`), '', 'and off again');
    const wrong = t.wrong.filter(x => !/^\d{3} |Failed to load|NetworkError|fetch/.test(x)); is(wrong, [], 'errors');
  } finally { await b.stop(); s.stop(); }
}
console.log(bad ? `${bad} of ${n} wrong` : `ok: ${n} checks of who hears about a fight`); process.exit(bad ? 1 : 0);
