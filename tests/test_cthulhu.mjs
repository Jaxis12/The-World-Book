// node tests/test_cthulhu.mjs   The Call of Cthulhu book: packs merge in book order, percentile dice, damage, Sanity, characters, leads and
// fights work the book's way. Made-up content only: the real books stay private.
globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {}; globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
globalThis.location = { hash: '', search: '', origin: 'http://x', href: 'http://x/' };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const { build, get, COC, md, brief, find, picOf } = await import('../docs/worlds/cthulhu/data.js');
const D = await import('../docs/worlds/cthulhu/dice.js');
const S = await import('../docs/worlds/cthulhu/sheet.js');
const T = await import('../docs/worlds/cthulhu/table.js');
const { rowAt } = await import('../docs/worlds/cthulhu/ref.js');
const { tidy, merge } = await import('../docs/js/shared/savedrules.js');
const seq = a => { let i = 0; return () => a[i++ % a.length]; };

// packs
const P = (id, n, x, more = {}) => ({ format: 'world-book-pack', game: 'cthulhu', book: { id, n, name: id }, ...more, ...x });
build([P('camp', 10, { chapters: [{ id: 'one', name: 'One' }], places: [{ id: 'inn', name: 'Inn', chapter: 'one', clues: [{ text: 'c', to: ['mill'] }, { text: 'd' }] }, { id: 'mill', name: 'Mill', chapter: 'one' }, { id: 'cave', name: 'Cave', chapter: 'one' }], handouts: [{ id: 'note', name: 'Note', to: ['cave'] }], people: [{ id: 'thing-masks', name: 'Thing (Masks)', kind: 'monster', stats: { dex: 60, hp: 12 }, pulp: { hp: 24 } }] }, { part: 2 }),
  P('camp', 10, { timeline: [{ when: '1925', what: 'x' }] }, { part: 1 }), { game: 'dnd', spells: [{ id: 'no' }] }, P('rules', 1, { spells: [{ id: 'hex', name: 'Hex', cost: '1' }], skills: [{ id: 'dodge', name: 'Dodge', base: 'half DEX' }, { id: 'own', name: 'Language (Own)', base: 'EDU' }, { id: 'listen', name: 'Listen', base: 20 }, { id: 'firearms', name: 'Firearms', base: 'varies', kinds: ['Handgun 20', 'Rifle/Shotgun 25'] }] }),
  P('later', 2, { spells: [{ id: 'hex', name: 'Hex', cost: '2' }] }), P('art', 90, { art: [{ id: 'thing', pic: 'data:x', w: 1, h: 1 }] })]);
ok(COC.books.map(b => b.id).join() === 'rules,later,camp,art' && !get('spells', 'no'), 'books in order, another game left out');
ok(get('spells', 'hex').cost === '2' && get('spells', 'hex').src === 'later' && COC.timeline.length === 1, 'a later book replaces, parts join');
ok(picOf('thing-masks')?.pic === 'data:x', 'a campaign’s creature borrows the bestiary’s picture');
ok(md('**a** [[p:inn|the inn]] <b>').includes('#/coc/p/inn') && !md('<img onerror=1>').includes('<img') && brief('[[p:inn]] x') === 'Inn x' && find('hex').kind === 's', 'links, and nobody’s HTML');

// percentile dice: unit first, then the tens
const c = (tens, unit, skill, o = {}) => D.check(skill, { ...o, rng: seq([unit, ...tens]) });
ok(c([3], 4, 50).n === 34 && c([3], 4, 50).level === 2 && c([10], 10, 50).n === 100 && c([10], 1, 5).level === 5, '34 is a regular success, 00 and 0 is 100, 01 a critical');
ok(c([2], 5, 50).level === 3 && c([1], 10, 50).level === 4 && c([5], 1, 50).ok === false, 'half and fifth');
ok(c([3], 4, 50, { diff: 2 }).ok === false && c([2], 5, 50, { diff: 2 }).ok && c([1], 1, 50, { diff: 5 }).ok === false, 'difficulty');
ok(c([9], 7, 49).level === 0 && c([9], 7, 50).level === 1 && c([9], 7, 60, { diff: 2 }).level === 0 && c([10], 10, 99).level === 0, 'fumbles: 96 and up under 50, else only 100');
ok(c([7, 2], 3, 50, { dice: 1 }).n === 23 && c([7, 2], 3, 50, { dice: -1 }).n === 73 && c([10, 4], 10, 50, { dice: 1 }).n === 40, 'bonus and penalty dice');
ok(D.luckFor(c([5], 8, 50)) === 8 && D.luckFor(c([3], 4, 50)) === 0 && D.luckFor(c([10], 10, 50)) === 0, 'Luck to spend');

// damage and Sanity
ok(D.roll('1D8+1D4+2', { rng: seq([5, 3]) }).total === 10 && D.roll('2D6', { max: true }).total === 12 && D.roll('1D3-1', { rng: seq([1]) }).total === 0 && !D.isDice('swallowed'), 'dice');
ok(D.damage('1D10+2', { extreme: true }).total === 12 && D.damage('1D10+2', { extreme: true, impale: true, rng: seq([4]) }).total === 18, 'an Extreme hit does the most; impaling adds the weapon again');
ok(D.sanLoss('1/1D6', { ok: true, level: 2 }) === 1 && D.sanLoss('0/1D6', { ok: false, level: 0 }) === 6 && D.sanLoss('0/1D6', { ok: false, level: 1 }, seq([3])) === 3, 'Sanity loss, all of it on a fumble');

// numbers from characteristics
ok([[64, '-2', -2], [65, '-1', -1], [85, '0', 0], [125, '+1D4', 1], [165, '+1D6', 2], [205, '+2D6', 3], [285, '+3D6', 4], [525, '+6D6', 7]].every(([n, d, b]) => D.dbOf(n).db === d && D.dbOf(n).build === b), 'damage bonus and Build');
ok(D.moveOf({ str: 50, dex: 50, siz: 60 }) === 7 && D.moveOf({ str: 60, dex: 50, siz: 60 }) === 8 && D.moveOf({ str: 70, dex: 70, siz: 60 }) === 9 && D.moveOf({ str: 50, dex: 50, siz: 60 }, 45) === 6 && D.moveOf({ str: 50, dex: 50, siz: 60 }, 85) === 2, 'Move and age');
ok(D.ageRules(17).eduLess === 5 && D.ageRules(35).edu === 1 && D.ageRules(45).take === 5 && D.ageRules(62).app === 15 && D.ageRules(75).edu === 4 && D.ageRules(85).take === 80, 'age');
const ch = { str: 50, con: 60, siz: 60, dex: 70, int: 80, app: 40, pow: 55, edu: 75 };
ok(D.pointsOf('EDU×4', ch) === 300 && D.pointsOf('EDU×2 + DEX×2', ch) === 290 && D.pointsOf('EDU×2 + (APP×2 or DEX×2 or STR×2)', ch) === 290 && D.pointsOf('EDU x 2 + either DEX x 2 or STR x 2', ch) === 290, 'skill points');
ok(D.improve(40, seq([41, 7])).now === 47 && D.improve(40, seq([40])).now === 40 && D.improve(97, seq([96, 2])).now === 99, 'improvement');

// sheets
const s = S.fresh({ name: 'A', chars: ch, luck: 50, skills: [{ name: 'Listen', v: 45 }] });
ok(s.hp === 12 && s.mp === 11 && s.san === 55 && s.sanMax === 99 && S.skillOf(s, 'Dodge') === 35 && S.skillOf(s, 'Language (Own)') === 75 && S.skillOf(s, 'Listen') === 45 && S.skillOf(s, 'Firearms (Rifle/Shotgun)') === 25, 'a sheet works its numbers out');
ok(S.fresh({ chars: ch, san: 98, skills: [{ name: 'Cthulhu Mythos', v: 10 }] }).san === 89, 'Mythos knowledge caps Sanity');
let r = S.loseSanity(s, 4); ok(r.c.san === 51 && !r.c.state.indef && !r.notes.length, '4 Sanity: nothing yet'); r = S.loseSanity(r.c, 7); ok(r.c.state.indef && r.notes.length === 2, '11 of 55 in a day is a fifth: indefinite insanity, and 7 at once asks for INT');
ok(S.loseSanity(s, 60).c.state.gone, 'no Sanity left');
r = S.hurt(s, 5); ok(r.c.hp === 7 && !r.c.state.major, 'a hit'); r = S.hurt(s, 6); ok(r.c.state.major && !r.c.state.out, 'half at once is a major wound'); r = S.hurt(r.c, 6); ok(r.c.hp === 0 && r.c.state.dying, 'then 0 is dying'); ok(S.hurt(s, 13).c.state.dead && !S.hurt(s, 12).c.state.dead, 'more than all of it is death');
const made = S.fromBook({ id: 'x', name: 'Ready', age: 30, stats: { ...ch, hp: 12, mp: 11, san: 50, luck: 60, db: '0' }, skills: [['Listen', 50]], combat: [{ name: '.38 revolver', pct: 40, dmg: '1D10' }], dodge: 35 });
ok(made.san === 50 && S.skillOf(made, 'Firearms (Handgun)') === 40 && S.skillOf(made, 'Dodge') === 35 && made.weapons[0].impale, 'a ready-made investigator becomes a sheet');
ok(JSON.stringify(S.fresh({ name: '<b>', skills: 'no', weapons: 4, chars: null })).length > 100, 'odd data doesn’t break a sheet');

{ const has = (l, n) => S.jobHas(l, n), l = ['Art/Craft (any)', 'Own Language', 'Electrical or Mechanical Repair', 'Fighting (Brawl)', 'one interpersonal skill (Charm, Fast Talk, Intimidate or Persuade)', 'Science (Biology)', 'any two other skills'];
  ok(has(l, 'Art and Craft') && has(l, 'Language (Own)') && !has(l, 'Language (Other)') && has(l, 'Electrical Repair') && has(l, 'Mechanical Repair') && has(l, 'Charm') && has(l, 'Credit Rating') && has(l, 'Science'), 'an occupation’s skills under the names the list uses');
  ok(has(l, 'Fighting (Brawl)') && !has(l, 'Fighting (Axe)') && has(['Firearms'], 'Firearms (Handgun)') && has(['Firearms (Rifle/Shotgun)'], 'Firearms (Rifle/Shotgun)') && !has(l, 'Occult') && has(['Other Language (Latin)'], 'Language (Other)') && !has(['Other Language (Latin)'], 'Language (Own)'), 'only the kinds it names'); }

// a campaign
const d = { seen: { inn: 1 }, clues: {}, papers: {} };
ok(T.leads(d).length === 0, 'no leads yet'); d.clues[T.clueId('inn', 0)] = 1; d.papers.note = 1; ok(T.leads(d).map(x => x.to).join() === 'mill,cave' && T.leads(d)[0].from[0] === 'Inn', 'a found clue and a handout give leads'); d.seen.mill = 1; ok(T.leads(d).length === 1, 'gone once visited');
ok(T.order([{ name: 'a', dex: 80 }, { name: 'b', dex: 40, gun: true }, { name: 'c', dex: 60 }]).map(x => x.name).join('') === 'bac', 'DEX order, a ready gun 50 more');
const f = T.fighter(get('people', 'thing-masks')); ok(f.hp === 12 && T.fighter(get('people', 'thing-masks'), 1, true).hp === 24 && T.strike(f, 5).state === '' && T.strike(f, 6).state === 'major wound' && T.strike(T.strike(f, 6), 6).state === 'dying' && T.strike(f, 13).state === 'dead', 'hits in the tracker');
{ const x = (key, dex, o = {}) => ({ key, name: key, dex, state: '', ...o }), f0 = T.settle({ round: 1, turn: '', list: [x('nora', 60)] }), add = (f, y) => { const before = f.list; f.list = [...before, y]; return T.settle(f, before); };
  ok(f0.turn === 'nora' && add(f0, x('rat', 70)).turn === 'rat' && f0.round === 1, 'a quicker foe added before anybody acted has the first turn'); T.advance(f0); ok(f0.turn === 'nora' && f0.round === 1, 'then the slower one, still in round 1');
  add(f0, x('late', 90)); ok(f0.turn === 'nora' && f0.round === 1, 'who comes in later doesn’t take the turn away'); T.advance(f0); ok(f0.turn === 'late' && f0.round === 2, 'and is first in the next round');
  const was = f0.list; f0.list = was.filter(y => y.key !== 'late'); T.settle(f0, was); ok(f0.turn === 'rat' && f0.round === 2, 'the one whose turn it is leaves: the next one has it');
  const g = T.settle({ round: 1, turn: '', list: [x('a', 50), x('b', 40)] }); g.list = g.list.map(y => (y.key === 'b' ? { ...y, gun: true } : y)); ok(T.settle(g).turn === 'b', 'a gun made ready before the first turn goes first');
  ok(T.order(T.settle({ round: 1, list: [x('weak', 55, { skill: 30 }), x('strong', 55, { skill: 70 })] }).list)[0].key === 'strong', 'the same DEX: the better fighter first');
  const h = { round: 1, begun: true, turn: 'a', list: [x('a', 60), x('b', 50, { pc: 'p' }), x('c', 40)] }; T.advance(h, T.fromSheets(h.list, [{ id: 'p', hp: 0, hpMax: 10, state: { out: true } }])); ok(h.turn === 'c', 'an investigator who is unconscious on the sheet is passed over');
  const m = T.settle({ round: 1, turn: '', list: [x('a', 70), x('b', 60), x('c', 45), x('d', 45)] }), gun = k => { const before = m.list; m.list = before.map(y => (y.key === k ? { ...y, gun: true } : y)); T.settle(m, before); }; T.advance(m); gun('d'); ok(m.turn === 'b', 'a gun readied in the middle of a round doesn’t take the turn away'); T.advance(m); ok(m.turn === 'd' && m.round === 1, 'who readied it still acts this round'); gun('b'); T.advance(m); ok(m.turn === 'c' && m.round === 1, 'then the rest, and nobody twice'); T.advance(m); ok(m.round === 2, 'then the next round');
  const o = { round: 1, begun: true, turn: 'b', list: [x('a', 70), x('b', 60), x('c', 50)] }; T.advance(o); ok(o.turn === 'c' && o.round === 1, 'a fight from before goes on where it was'); }
{ const g0 = { hp: 9, max: 9, state: '' }, major = T.strike(g0, 5), dying = T.strike(major, 4), dead = T.strike(g0, 10), aid = T.strike(dying, -1); ok(dying.state === 'dying' && T.strike(dying, 1).state === 'dying' && T.strike(dead, 1).state === 'dead', 'a blow at somebody dying or dead leaves them so'); ok(aid.hp === 1 && aid.state === 'dying', 'First Aid doesn’t end dying'); ok(T.strike(major, -1).state === 'major wound' && T.strike(dead, -1).state === 'dead', 'nor does healing take a major wound or death away');
  const treated = T.declare(aid, 'major wound'); ok(treated.state === 'major wound' && T.strike(treated, 1).state === 'dying' && T.strike(T.declare(major, 'out cold'), 4).state === 'dying', 'the wound counts until the Keeper takes it away'); ok(T.strike(T.declare(aid, ''), 1).state === 'out cold' && T.strike(T.strike({ ...g0, hp: 3 }, 3), -1).state === '', 'only fainted: healing wakes them'); }
{ const l = [{ name: 'Club, large (bat)' }, { name: 'Club, small (nightstick)' }]; ok(S.weaponNamed('club, small', l) === l[1] && S.weaponNamed('Club, small (nightstick)', l) === l[1] && !S.weaponNamed('spoon', l) && !S.weaponNamed('', l), 'a weapon is found by the start of its name'); }
{ const whole = { on: true, round: 2, turn: 'k', list: [{ ...f, hp: 5 }, { key: 'pc1', pc: 'x', name: 'P', dex: 50, hp: 9, max: 10, foe: false }] }, two = T.hide(whole), sent = tidy('a', { g: 'cthulhu', t: 'case', name: 'N', fight: two.fight }).fight.list;
  ok(sent[0].foe && !('hp' in sent[0]) && !('max' in sent[0]) && sent[0].look === 'badly hurt' && sent[1].hp === 9, 'what a player gets of a fight has no foe’s hit points'); const back = T.unhide(two.fight, two.hp).list[0]; ok(back.hp === 5 && back.max === 12 && T.hide(T.unhide(two.fight, two.hp)).hp[f.key][0] === 5, 'the Keeper has them'); }
ok(rowAt({ rows: [['1-50'], ['51–95'], ['96-00']] }, 100) === 2 && rowAt({ rows: [['1'], ['2+']] }, 7) === 1, 'table rows');
const kept = tidy('a', { g: 'cthulhu', t: 'case', name: 'N', seen: { [T.clueId('x'.repeat(60), 2)]: 1 }, fight: { list: [{ key: 'a', hp: 3 }] } });
ok(Object.keys(kept.seen).length === 1 && kept.fight.list[0].hp === 3, 'a campaign is kept as it is');
const base = { kind: 'a', up: '', see: [0], d: { g: 'cthulhu', t: 'case', seen: { a: 1 } } }, m = merge(base, { ...base, d: { ...base.d, seen: { a: 1, b: 1 } } }, { ...base, d: { ...base.d, seen: { a: 1, c: 1 } } });
ok(m.d.seen.b && m.d.seen.c, 'two devices of one Keeper: both ticks stay');

// the detective board: what's on it, what players know, where things hang
const B = await import('../docs/worlds/cthulhu/web.js'), ST = await import('../docs/worlds/cthulhu/story.js'), DT = await import('../docs/worlds/cthulhu/data.js');
build([P('k', 1, { chapters: ['a', 'b', 'c', 'd'].map(id => ({ id, name: `Chapter ${id}` })), handouts: [{ id: 'letter', chapter: 'a', name: 'Letter', where: ['inn'], to: ['mill'] }],
  places: [{ id: 'inn', chapter: 'a', kind: 'scene', name: 'Inn', text: 'Beds.', clues: [{ text: 'mud', to: ['mill'] }, { text: 'a ticket', to: ['port'] }] }, { id: 'mill', chapter: 'a', name: 'Mill', text: '- Link: the inn\n\nIt turns.' }, { id: 'port', chapter: 'b', name: 'Port', text: 'Ships. [[p:mill|The mill]] is far.' }] })]);
const W0 = B.web({ chapter: 'a' }), ref = (w, r) => w.papers.find(p => p.ref === r);
ok(W0.papers.filter(p => p.up === '').length === 4 && ref(W0, 'pl~inn').up === 'ch~a', 'a long book: a folder per chapter, its papers inside');
ok(ref(W0, 'pl~mill').sub === 'It turns.' && ref(W0, 'pl~inn').sub === 'Beds.', 'a paper says what the place is, not its list of links');
ok(new Set(W0.papers.filter(p => p.up === 'ch~a').map(p => `${p.x},${p.y}`)).size === 3, 'papers don’t hang on top of each other');
ok(!B.known({ chapter: 'a' })['pl~mill'], 'nothing found, nothing known'); const K = B.known({ chapter: 'a', clues: { [T.clueId('inn', 1)]: 1 }, seen: { inn: 1 } });
ok(K['pl~inn'] === 'found' && K['pl~port'] === 'lead' && !K['pl~mill'] && K['ch~b'], 'a clue found makes a lead, and only that one');
ok(B.web({ chapter: 'a', clues: { [T.clueId('inn', 0)]: 1 } }).ties.find(t => t.a === 'pl~inn' && t.b === 'pl~mill').found && !W0.ties.find(t => t.a === 'pl~inn' && t.b === 'pl~mill').found, 'the string of a clue is solid once it’s found');
ok(!W0.ties.find(t => t.a === 'pl~port' && t.b === 'pl~mill').found && B.web({ chapter: 'a', seen: { port: 1 } }).ties.find(t => t.a === 'pl~port' && t.b === 'pl~mill').found, 'a scene that names one in another chapter is tied to it, solid once visited');
{ const d = {}; for (let i = 0; i < 420; i++) DT.setTick(d, 'clues', `c${i}`, 1); DT.setTick(d, 'clues', 'c3', 0); DT.setTick(d, 'clues', 'c400', 0); const t = tidy('a', { g: 'cthulhu', t: 'case', ...d }); ok(DT.allTicked(t, 'clues').length === 418 && DT.ticked(t, 'clues', 'c419') && !DT.ticked(t, 'clues', 'c400'), 'more than 300 clues can be ticked and saved'); }
{ const id = 'casecase11', camp = { id, owner: 1, d: { g: 'cthulhu', t: 'case', chapter: 'a', who: [2] } }, items = new Map(), put = (i, d, see) => items.set(i, { id: i, owner: 1, see, d: { g: 'cthulhu', v: id, ...d } }), bk = { all: () => [...items.values()], me: () => 1, put: l => l.forEach(x => { items.get(x.id).see = x.see; }) };
  put('n1', { t: 'p', up: 'pl~mill', sh: 'crew' }, [0, 1, 2]); put('n2', { t: 'p', up: 'n9', sh: 'crew' }, 'none'); put('n3', { t: 'p', up: '', sh: 'gm' }, [0, 1, 2]); ST.settle(camp, bk);
  ok(String(items.get('n1').see) === '1', 'a note pinned on a paper nobody found goes to nobody but its writer'); ok(!String(items.get('n3').see).includes('2'), 'a Keeper’s note never goes to a player'); camp.d.seen = { mill: 1 }; ST.settle(camp, bk); ok(items.get('n1').see.includes(2), 'once found, the players get it');
  camp.d.seen = {}; camp.d.shown = { [ST.short('pl~mill')]: 1 }; ok(Object.keys(tidy('a', camp.d).shown).length === 1, 'papers shown by hand are saved'); ST.settle(camp, bk); ok(items.get('n1').see.includes(2), 'shown by hand counts as found');
  ok(/^[a-z0-9]{6,24}$/.test(ST.spotsId(id, 'ch~a')) && /^[a-z0-9]{6,24}$/.test(`gm${ST.noteId(id, 'pl~mill')}`) && Object.keys(tidy('a', { at: { [ST.short('pl~mill')]: [1, 2, 3] } }).at).length === 1, 'where papers hang is kept'); }

// ready-made stories to start from
build([P('long', 5, { text: '', chapters: [{ id: 'i', name: 'Introduction' }, { id: 'p', name: 'Prologue: Sea' }, { id: 'q', name: 'City', when: 'May 1925', opening: 'It starts at [[p:quay|the quay]].' }, { id: 'r', name: 'Hill', opening: 'You may play the optional [[p:hut]].' }], places: [{ id: 'boat', chapter: 'p', name: 'Boat' }, { id: 'quay', chapter: 'q', name: 'Quay' }, { id: 'hut', chapter: 'r', name: 'Hut' }] }), P('short', 6, { chapters: [{ id: 's1', name: 'One night', text: 'x' }, { id: 's2', name: 'Two nights', text: 'y' }], places: [{ id: 'bar', chapter: 's1', name: 'Bar' }] })]);
const R = T.templates(), long = R.find(t => t.id === 'long');
ok(R.length === 3 && long.whole && long.places === 3 && R.some(t => t.id === 's1') && R.some(t => t.id === 's2'), 'a campaign book is one story, loose scenarios one each');
ok(long.first === 'q' && long.begin.map(c => c.id).join() === 'p,q,r', 'it opens after the introduction and prologue, and can open with any chapter that has scenes');
const N = T.caseFrom({ name: ' N ', chapter: 'q', who: [2] }); ok(N.name === 'N' && N.shown[ST.short('pl~quay')] === 1 && Object.keys(N.shown).length === 1, 'the opening scene hangs on the wall from the start');
ok(!T.caseFrom({ chapter: 'r' }).shown && T.caseFrom({ name: 'Own' }).chapter === '' && T.caseFrom({ chapter: 'gone' }).chapter === '', 'no opening scene, or no book: nothing made up');

// published stories are hidden: a player only gets what their Keeper showed, and nothing about the rest
{ const R = await import('../docs/worlds/cthulhu/reveal.js'), { Book } = await import('../docs/js/shared/saved.js');
  const story = { ...P('tale', 10, { chapters: ['a', 'b', 'c', 'd'].map(id => ({ id, name: `Chapter ${id}`, where: 'Town', text: `SECRET chapter ${id}`, ending: 'SECRET end' })), maps: [{ id: 'plan', name: 'Plan', chapter: 'a', text: 'SECRET door' }], tomes: [{ id: 'diary', name: 'Diary', text: 'Dear me. [[n:ghoul|a thing]]', relevance: 'SECRET why' }],
    places: [{ id: 'inn', chapter: 'a', kind: 'scene', name: 'Inn', text: 'SECRET inn', people: ['bob', 'ghoul'], to: ['cave'], clues: [{ text: 'SECRET first', to: ['cave'] }, { text: 'Mud, and [[p:cave|a smell]]', to: ['mill'], roll: 'Spot' }, { text: 'SECRET last' }] }, { id: 'mill', chapter: 'a', name: 'Mill', text: 'SECRET mill', clues: [{ text: 'SECRET mill clue' }] }, { id: 'cave', chapter: 'b', name: 'SECRET cave', text: 'SECRET' }],
    people: [{ id: 'bob', chapter: 'a', name: 'Bob', kind: 'cultist', tag: 'SECRET cultist', text: 'SECRET bob', where: ['inn', 'cave'] }, { id: 'ghoul', chapter: 'a', name: 'SECRET ghoul', kind: 'monster' }], handouts: [{ id: 'letter', chapter: 'a', name: 'Letter', title: 'A letter', text: 'Come to [[p:inn|the inn]], not [[p:cave|there]].', where: ['inn'], to: ['mill'] }] }), hidden: true };
  const art = { ...P('art', 90, { art: [{ id: 'bob', pic: 'data:bob', w: 2, h: 3 }, { id: 'h-letter', pic: 'data:l', w: 1, h: 1 }, { id: 'h-letter--2', pic: 'data:l2', w: 1, h: 1 }, { id: 'ghoul', pic: 'data:g', w: 1, h: 1 }] }), hidden: true }, open = P('rules', 1, { people: [{ id: 'rat', name: 'Rat', kind: 'monster', stats: { hp: 1 } }] });
  const all = new Book(5), me = () => all.who; let who = 5; all.me = () => who; all.may = () => true; build([open, story, art]);
  const camp = { g: 'cthulhu', t: 'case', name: 'Mine', chapter: 'a', who: [7], seen: { inn: 1 }, clues: { [T.clueId('inn', 1)]: 1 }, papers: { letter: 1 }, met: { bob: 1, rat: 1 }, maps: { plan: 1 }, lore: { 't~diary': 1 } }; all.put({ id: 'kamp1', kind: 'a', see: [0, 5, 7], d: camp });
  const blob = async u => ({ u }); all.addPicture = async b => { const id = `pic${b.u.slice(5)}`; all.pics.set(id, `blob:${b.u}`); return id; };
  const keeperWall = B.web(camp); ok(await R.share('kamp1', all, blob) > 7, 'what is found goes out'); ok(await R.share('kamp1', all, blob) === 0, 'and once is enough');
  const sent = all.all('a').filter(x => x.d.t === 'shown'), text = JSON.stringify(sent); ok(!/SECRET|ghoul|cave/.test(text), `nothing secret in what is sent: ${/.{40}(SECRET|ghoul|cave).{20}/.exec(text)?.[0]}`); ok(sent.every(x => x.see.join() === '0,5,7') && !text.includes('"rat"'), 'to the table, and only what they haven’t got');
  who = 7; build([open]); ok(!get('places', 'inn') && R.take(all), 'the player’s page takes it in'); await 0; await 0; R.take(all);
  ok(get('places', 'inn').clues[1].text.includes('a smell') && !get('places', 'inn').text && get('handouts', 'letter').text === 'Come to [[p:inn|the inn]], not there.' && get('people', 'bob').kind === 'met' && get('people', 'rat').stats, 'places, clues, letters and people'); ok(picOf('bob').pic === 'blob:data:bob' && COC.art.length === 3, 'with their pictures');
  ok(T.leads(camp).map(x => x.to).join() === 'mill' && B.known(camp)['pl~mill'] === 'lead' && !get('places', 'mill').clues, 'a lead is only a name'); const w = B.web(camp), at = (l, r) => (({ x, y, up }) => `${x},${y},${up}`)(l.papers.find(p => p.ref === r)); ok(['pl~inn', 'pl~mill', 'ha~letter', 'pe~bob', 'ch~a'].every(r => at(w, r) === at(keeperWall, r)), `everything hangs where it hangs for the Keeper: ${['pl~inn', 'pl~mill', 'ha~letter', 'pe~bob', 'ch~a'].map(r => `${r} ${at(w, r)} / ${at(keeperWall, r)}`)}`); ok(T.templates().length === 0, 'and it is no story to start');
  ok(!R.take(all), 'nothing new, nothing done'); ok(await R.share('kamp1', all, blob) === 0, 'a player changes nothing');
  who = 5; ok(await R.share('kamp1', all, blob) === 0 && all.all('a').filter(x => x.d.t === 'shown').length === sent.length, 'a Keeper who lost the story takes nothing away'); build([open, story, art]); all.put({ id: 'kamp1', d: { met: { bob: 0 }, who: [7, 8] } }); await R.share('kamp1', all, blob); const now = all.all('a').filter(x => x.d.t === 'shown'); ok(!now.some(x => x.d.x.id === 'bob') && now.every(x => x.see.includes(8)), 'taken back, and a new player gets the rest');
  who = 0; R.letRun('tale', [7], all); ok(R.runners('tale', all).join() === '7' && all.all('a').find(x => x.d.t === 'runs').see === 'none', 'the DM lets a player run it'); R.letRun('tale', [], all); ok(!R.runners('tale', all).length, 'and takes it back');
  const packs = new URL('../personal/books/cthulhu/pack/', import.meta.url), fs = await import('node:fs');
  if (fs.existsSync(packs)) { const read = f => JSON.parse(fs.readFileSync(new URL(f, packs), 'utf8')), files = fs.readdirSync(packs).filter(f => /pack\.json$/.test(f) && !/tutorial/.test(f)), opened = files.filter(f => !f.startsWith('dm-')).map(read), secret = files.filter(f => f.startsWith('dm-')).map(read); ok(secret.every(p => p.hidden) && opened.every(p => !p.hidden), 'the secret packs say so');
    build(opened); const theirs = k => COC[k].filter(x => x.src !== 'practice').map(x => x.id || x.name); ok(!['places', 'chapters', 'handouts', 'timeline'].some(k => theirs(k).length) && T.templates().every(t => t.book === 'Practice story'), 'an ordinary player’s packs hold no story'); build([...opened, ...secret]); ok(COC.places.length > 400 && T.templates().length >= 3, 'the DM has them all');
    for (const c of ['america', 'amidst-the-ancient-trees', 'crimson-letters']) { const l = COC.places.filter(p => p.chapter === c), d = { g: 'cthulhu', t: 'case', chapter: c, seen: Object.fromEntries(l.slice(0, 5).map(p => [p.id, 1])), met: Object.fromEntries(COC.people.filter(p => p.chapter === c).slice(0, 5).map(p => [p.id, 1])), papers: {}, clues: {} }, out = R.pieces(d); ok(out.length > 4 && out.every(p => p.k !== 'places' || !p.x.text) && Math.max(...out.map(p => JSON.stringify(p.x).length)) < 100000, `${c}: pieces`);
      for (const p of out.filter(p => p.k === 'places')) { const whole = get('places', p.x.id); ok(!JSON.stringify(p.x).includes(JSON.stringify(whole.text).slice(1, 50)), `${c}: ${p.x.id} keeps its text`); } } } }
console.log(bad ? `${bad} failed` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
