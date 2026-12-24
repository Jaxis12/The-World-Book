// node tests/test_ap_crew.mjs   Astroprisma Spacefarer sheets: alive / dead / retired, scars by name, history, the most Health
// (implants and scars that take some), no negative money, Health items that aren't wasted, and gifts from crewmates.
// Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build } = await import('../docs/worlds/astroprisma/data.js');
const crew = await import('../docs/worlds/astroprisma/crew.js');
const seq = a => { let i = 0; return () => a[i++ % a.length]; };

build([{ format: 'world-book-pack', game: 'astroprisma', book: { id: 'core', name: 'Core' },
  gear: [
    { id: 'goo', name: 'Goo Jar', kind: 'item', text: 'Heals d6 + VIG Health.' }, { id: 'zest', name: 'Zest', kind: 'item', text: 'Restores 4 Energy.' },
    { id: 'tentacle', name: 'Wiggle Arm', kind: 'cyber', text: 'Extra reach. **Drawback:** -3 max Health.' },
    { id: 'heavy', name: 'Lead Lung', kind: 'cyber', text: 'Passive. Max Health -2.' }, { id: 'plain', name: 'Plain Chip', kind: 'cyber', text: 'Passive. +1 TEC.' },
    { id: 'rock', name: 'Rock', kind: 'quest', text: 'A rock.' }],
  factions: [{ id: 'warg', name: 'Wolves', events: [] }, { id: 'medusa', name: 'Snakes', events: [] }],
  tables: [{ id: 'abyssal-scars', name: 'Scars', group: 'scars', dice: 'd6', rows: [{ roll: '1-2', name: 'Bent Spine', text: 'Your maximum Health -4, for good.' }, { roll: '3-5', name: 'Twitch', text: 'Nothing much.' }, { roll: '6', name: 'Gone', text: 'The end.' }] }] }]);

// the new fields, kept and tidied
let c = crew.fresh({ name: 'Ada' });
ok(c.state === 'alive' && Array.isArray(c.scarList) && !c.scarList.length && Array.isArray(c.history) && Array.isArray(c.got), 'a new sheet is alive, with empty scars, history and gifts');
ok(crew.fresh({ state: 'dead' }).state === 'dead' && crew.fresh({ state: 'retired' }).state === 'retired' && crew.fresh({ state: 'zombie' }).state === 'alive', 'state: alive, dead or retired');
const many = Array.from({ length: 130 }, (_, i) => ({ at: i, v: 'v1', vname: 'Trip', what: `line ${i}` }));
c = crew.fresh({ history: many, scarList: Array.from({ length: 25 }, (_, i) => ({ n: 3, name: `S${i}`, c: i, v: 'v1', at: i })), got: Array.from({ length: 230 }, (_, i) => `g${i}`) });
ok(c.history.length === 100 && c.history[99].what === 'line 129' && c.scarList.length === 20 && c.scarList[19].name === 'S24' && c.got.length === 200 && c.got[199] === 'g229', 'history ≤ 100, scars ≤ 20, collected gifts ≤ 200, the newest kept');
ok(crew.fresh({ history: [{ what: '' }, null, 'x', { what: 'kept', at: 5 }] }).history.length === 1, 'empty or broken history lines are dropped');

// numbers can't go negative, nor over their track
c = crew.fresh({ serum: -5, scraps: -1, exp: -3, energy: 40, hyper: 9, hp: -2 });
ok(c.serum === 0 && c.scraps === 0 && c.exp === 0 && c.energy === 20 && c.hyper === 5 && c.hp === 0, 'no negative Serum, Scraps, EXP or Health; Energy and Hyperdrive stop at the top');

// the most Health
ok(crew.maxHealthBy('**Drawback:** -3 max Health.') === -3 && crew.maxHealthBy('Max Health -2') === -2 && crew.maxHealthBy('+2 maximum Health') === 2 && crew.maxHealthBy('Heals d6 Health') === 0, 'the wording of a max Health change');
ok(crew.maxHealth(crew.fresh({})) === 20 && crew.maxHealth({ cyber: ['tentacle'] }) === 17 && crew.maxHealth({ cyber: ['tentacle', 'heavy', 'plain'] }) === 15, 'implants that take max Health');
ok(crew.maxHealth({ cyber: ['tentacle'], scarList: [{ n: 2 }] }) === 13 && crew.maxHealthFrom({ cyber: ['tentacle'], scarList: [{ n: 1, name: 'Bent Spine' }] }).length === 2, 'a scar that takes max Health, and the list of what takes it');
ok(crew.fresh({ hp: 20, cyber: ['tentacle'] }).hp === 17, 'Health is capped at the most Health');
ok(crew.scarRow(4).name === 'Twitch' && crew.scarRow(9) === null, 'a scar’s row in the table');

// scars and history
c = crew.addScar(crew.fresh({ name: 'Ada' }), { n: 1, cyc: 3, v: { id: 'v1', d: { name: 'Long Trip' } } });
ok(c.scars === 1 && c.scarList[0].name === 'Bent Spine' && c.scarList[0].c === 3 && c.scarList[0].v === 'v1' && /Bent Spine/.test(c.history[0].what) && c.history[0].vname === 'Long Trip', 'a scar by name, with its cycle and voyage, also in the history');
c = crew.addHistory(c, 'Joined Short Hop', { id: 'v2', d: { name: 'Short Hop' } });
ok(c.history.length === 2 && c.history[1].v === 'v2' && Number.isFinite(c.history[1].at), 'a history line with its voyage and time');
ok(crew.endLine(crew.fresh({ state: 'dead', scarList: [{ n: 6, name: 'Gone', c: 7 }], history: [{ at: 1, what: 'Died: Gone (cycle 7)', vname: 'Long Trip' }] })) === 'Died on Long Trip, cycle 7.', 'a dead sheet says where and when');
ok(crew.endLine(crew.fresh({})) === '' && /^Retired/.test(crew.endLine(crew.fresh({ state: 'retired' }))), 'alive says nothing; retired says so');

// using things: a healing thing at full Health is kept; healing stops at the most Health
c = crew.fresh({ name: 'Ada', hp: 20, inv: [{ id: 'goo', n: 2 }, { id: 'zest', n: 1 }], stats: { vig: 1 } });
let u = crew.useItem(c, 0, seq([3]));
ok(u.why && u.c.inv[0].n === 2 && u.c.hp === 20, 'at full Health a Goo Jar isn’t used up, and it says why');
c.hp = 10; c.cyber = ['tentacle']; u = crew.useItem(c, 0, seq([6]));
ok(u.c.hp === 17 && u.gained === 7 && u.to === 'hp' && u.c.inv[0].n === 1 && u.text.includes('10 → 17'), 'healing stops at the most Health, and says what it gave');
c.energy = 20; ok(crew.useItem(c, 1).why && crew.useItem({ ...c, energy: 12 }, 1).c.energy === 16, 'an Energy thing: kept at full, used when it helps');

// learning a skill with too little EXP says why
ok(/EXP/.test(crew.learnSkill(crew.fresh({ skills: ['a'], exp: 1 }), 'b').why || ''), 'not enough EXP: a reason to show');

// gifts from crewmates
c = crew.fresh({ id: 'ada', name: 'Ada', scraps: 0, inv: [], favor: { warg: 8 } });
const gifts = [
  { id: 'g1', to: 'ada', from: '', item: { id: 'goo', name: 'Goo Jar', n: 2 }, serum: 30, scraps: 0, favor: null },
  { id: 'g2', to: 'bob', from: '', item: null, serum: 99, scraps: 0, favor: null },
  { id: 'g3', to: 'ada', from: '', item: null, serum: 0, scraps: 15, favor: { warg: 5, medusa: -2, nope: 3 } }];
let t = crew.takeGifts(c, gifts);
ok(t.taken.join() === 'g1,g3' && t.c.inv[0].id === 'goo' && t.c.inv[0].n === 2 && t.c.serum === 30 && t.c.scraps === 15, 'gifts for this sheet are collected: things, Serum, Scraps');
ok(t.c.favor.warg === 10 && t.c.favor.medusa === -2 && t.c.favor.nope === undefined && t.c.got.join() === 'g1,g3', 'Favor (up or down, capped at 10 by the book’s Favor range) and the collected ids');
ok(/Ada got/.test(t.text) && /2 × Goo Jar/.test(t.text) && /30 Serum/.test(t.text), 'it says what came');
const again = crew.takeGifts(t.c, gifts); ok(!again.taken.length && again.c.serum === 30 && again.text === '', 'a gift is never collected twice');
const full = crew.fresh({ id: 'ada', name: 'Ada', scraps: 0, inv: Array.from({ length: 8 }, (_, i) => ({ id: '', name: `thing ${i}`, n: 1 })) });
t = crew.takeGifts(full, [{ id: 'g4', to: 'ada', item: { id: 'rock', name: 'Rock', n: 1 }, serum: 5 }, { id: 'g5', to: 'ada', scraps: 10 }, { id: 'g6', to: 'ada', item: { id: '', name: 'thing 2', n: 1 } }, { id: 'g7', to: 'ada', serum: 7 }]);
ok(t.taken.join() === 'g6,g7' && t.c.serum === 7 && t.c.inv[2].n === 2 && t.c.scraps === 0 && !t.c.got.includes('g4'), 'a full inventory: new things and Scraps wait, copies and Serum come');
ok(crew.takeGifts({ ...c, owner: 4 }, []).c.owner === 4 && crew.takeGifts(c, null).taken.length === 0, 'the owner is kept; no gifts, nothing happens');

console.log(bad ? `${bad} failed` : 'crew tests passed');
process.exit(bad ? 1 : 0);
