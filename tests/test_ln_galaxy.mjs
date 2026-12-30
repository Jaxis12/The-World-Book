// Lancer's galaxy: what stands on a campaign's map and who is sent what, quest lines, strings, undo, Beginnings and published adventures, handing out and handing over.
// All content here is made up. Run: node tests/test_ln_galaxy.mjs
const store0 = new Map(), stand = { getItem: k => (store0.has(k) ? store0.get(k) : null), setItem: (k, v) => store0.set(k, String(v)), removeItem: k => store0.delete(k) };
const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, setAttribute() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], remove() {} });
globalThis.localStorage = stand; globalThis.sessionStorage = stand; globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {}; globalThis.location = { hash: '', href: 'http://localhost/', origin: 'http://localhost' }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.document = { ...el(), body: el(), head: el(), documentElement: el(), createElement: el, getElementById: () => null, hidden: false };
const at = '../docs/worlds/lancer/', { book } = await import('../docs/js/shared/saved.js'), { tidy, viewFor } = await import('../docs/js/shared/savedrules.js'), D = await import(`${at}data.js`), S = await import(`${at}store.js`), N = await import(`${at}galaxynodes.js`), B = await import(`${at}beginnings.js`), T = await import(`${at}galaxytable.js`);
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('NOT OK', m); } }, same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`);

const pack = (id, hid, lists) => ({ format: 'world-book-pack', game: 'lancer', hid, book: { id, name: id, short: id, n: hid ? 9 : 0 }, ...lists });
D.build([
  pack('core', false, { places: [{ id: 'tessel', name: 'Tessel', kind: 'world', text: 'A wet world. Near [[p:ondry]].' }, { id: 'ondry', name: 'Ondry', kind: 'moon', text: 'Dry.' }, { id: 'pier-nine', name: 'Pier Nine', kind: 'port', in: 'Tessel', text: 'Cranes. [[pe:vela|Vela]] sleeps here.' }], factions: [{ id: 'gulls', name: 'The Gulls', text: 'Dockers.' }] }),
  pack('tides', true, { missions: [{ id: 'tides', name: 'High Tides', parts: ['ebb', 'flow'], text: 'All about SECRETPLOT.' }, { id: 'ebb', name: 'Ebb', places: ['pier-nine'], people: ['vela'], text: 'SECRETEBB', briefing: 'Go to the pier.' }, { id: 'flow', name: 'Flow', text: 'SECRETFLOW', briefing: 'Come back.' }],
    beats: [{ id: 'ebb-1', mission: 'ebb', order: 1, kind: 'Beat', name: 'Crates', text: 'SECRETBEAT' }, { id: 'flow-1', mission: 'flow', order: 1, kind: 'Beat', name: 'Home', text: 'SECRETBEAT' }],
    people: [{ id: 'vela', name: 'Vela', faction: 'gulls', where: 'Pier Nine', gm: ['ebb'], text: 'SECRETVELA' }], places: [{ id: 'vault', name: 'The Vault', in: 'Pier Nine', gm: ['flow'], text: 'SECRETVAULT' }],
    beginnings: [{ id: 'low-water', name: 'Low Water', about: ['gulls'], text: 'SECRETSTART. [[pe:vela]] waits at [[p:pier-nine]].\n\nLater, [[p:ondry]] and [[fa:gulls]].' }], reserves: [{ id: 'spare-key', name: 'Spare Key', text: 'Opens [[p:vault|the vault]].' }], systems: [{ id: 'odd-lens', name: 'Odd Lens', sp: 1, effect: 'Sees far.', gm: ['ebb'], actions: [{ name: 'Peer', a: { b: { c: { d: { e: { f: { g: 'very deep' } } } } } } }] }] }),
]);
const ME = book.me(), P2 = 4, P3 = 5; let c = 0;
const camp = (id = `testcamp0${++c}`, more = {}) => { book.put({ id, kind: 'a', see: [...new Set([0, ME, P2, P3])], d: { g: 'lancer', t: 'camp', name: 'Test', who: [P2, P3], made: 1, ...more } }, { undo: false }); return S.campOf(id); };
/** What a player's page is sent, through the server's own rules. */
const sent = (k, who) => viewFor(book.all('a').map(i => ({ up: '', rev: 1, changed: 1, ...i })), who).filter(i => i.d?.v === k.id && i.owner !== who), names = (k, who) => sent(k, who).filter(i => i.d.name).map(i => i.d.name).sort(), text = (k, who) => JSON.stringify(sent(k, who));

{ // showing, hiding, inside a hidden thing, strings
  const k = camp(), w = N.addNode(k, { name: 'World', kind: 'world' }, 'SECRETWORD'), p = N.addNode(k, { name: 'Harbor', kind: 'place', up: w }), a = N.addNode(k, { name: 'Ann', kind: 'person', up: p }), b = N.addNode(k, { name: 'Bo', kind: 'person', up: p }), l = N.tie(k, a, b, 'fears', 'crew');
  same(sent(k, P2).length, 0, 'everything starts hidden'); N.show(k, a); same(names(k, P2), [], 'shown inside a hidden place: still not sent'); N.show(k, w); same(names(k, P2), ['World'], 'showing a world shows only the world');
  N.show(k, p); same(names(k, P2), ['Ann', 'Harbor', 'World'], 'then what was waiting inside comes'); ok(!sent(k, P2).some(i => i.d.t === 'link'), 'a string to a hidden person isn’t sent'); N.show(k, b, [P3]); ok(!sent(k, P2).some(i => i.d.t === 'link'), 'one player sees Bo, the other gets no string'); ok(sent(k, P3).some(i => i.id === l), 'who sees both ends gets the string');
  ok(!text(k, P2).includes('SECRET'), 'the secret words are in nothing that is sent'); N.show(k, p, 'none'); same(names(k, P2), ['World'], 'hiding a place hides what’s in it'); ok(!sent(k, P3).some(i => i.d.t === 'link'), 'and the string'); N.show(k, p);
  same(N.mapOf(k, P2).kids(p).map(x => x.name), ['Ann'], 'looking as a player'); ok(!N.moveInto(k, w, p) && !N.moveInto(k, p, p), 'nothing goes inside itself'); ok(N.moveInto(k, a, ''), 'moved out'); same(N.mapOf(k).by.get(a).up, '', 'it stands among the stars');
  const s = new N.Steps(k.id), look = () => JSON.stringify(N.mapOf(k).all.map(x => [x.id, x.up, x.name, x.d.sh])), was = look(); s.step('deleting', () => N.removeNode(k, w, true)); same(N.mapOf(k).all.map(x => x.name), ['Ann'], 'deleted with everything inside'); same(s.undo(), 'deleting', 'undo says what'); same(look(), was, 'and puts it all back'); same(S.secretOf(w)?.text, 'SECRETWORD', 'the secret too');
  N.removeNode(k, w); same(N.mapOf(k).by.get(p).up, '', 'deleting only the outside keeps what’s in it');
}
{ // the quest line
  const k = camp(), id = Object.fromEntries(['One', 'Two', 'Three', 'Old Mill', 'Five'].map(x => [x, N.addNode(k, { name: x })])); N.lead(k, id.One, id.Two, 'now'); N.lead(k, id.Two, id.Three, 'done'); N.lead(k, id.Two, id['Old Mill'], 'asked'); N.lead(k, id.Two, id.Five, 'hand');
  same(sent(k, P2).length, 0, 'leads show nothing by themselves'); same(N.show(k, id.One), ['Two'], 'at once'); same(names(k, P2), ['One', 'Two'], 'only what is due'); same(N.finish(k, id.Two), ['Three'], 'when it’s done');
  S.put('journal', k, { text: 'We look for the mill.', when: 1 }, { sh: 'crew' }); same(N.sweep(k), [], 'half a name isn’t asking'); S.put('journal', k, { text: 'Where is the old mill?', when: 2 }, { sh: 'crew' }); same(N.sweep(k), ['Old Mill'], 'the journal asks for it');
  N.show(k, id.Two, 'none'); N.sweep(k); ok(!names(k, P2).includes('Two'), 'hidden again stays hidden'); ok(!names(k, P2).includes('Five'), 'the rest waits for a press'); ok(!text(k, P2).includes('leads'), 'no lead is ever sent');
  const m = S.put('mission', k, { name: 'Job', state: 'now' }), f = N.addNode(k, { name: 'After' }); N.lead(k, m, f, 'done'); S.change(m, { state: 'done' }); same(N.sweep(k), ['After'], 'a finished mission leads on, even one nobody saw'); ok(N.moveInto(k, m, id.One), 'a mission moves into a place'); same(book.get(m).d.node, id.One, 'and says so in its node');
}
{ // a mission in a hidden place isn't sent with the place's id, and one that was shown gives no secret address away
  const k = camp(), p = N.addNode(k, { name: 'Hush' }), m = S.put('mission', k, { name: 'Job', state: 'now' }); N.moveInto(k, m, p); N.show(k, m); same(N.mapOf(k, P2).all.filter(x => x.name === 'Hush'), [], 'the place stays hidden'); ok(!text(k, P2).includes('Hush'), 'and unnamed');
}
{ // a saved map on a bubble (docs/js/maps/play.js): the bubble keeps only its id, among the game master's own words
  const k = camp(), a = N.addNode(k, { name: 'Dock' }, 'SECRETDOCK'), m = S.put('mission', k, { name: 'Job', state: 'now' }), s = new N.Steps(k.id); S.secret(k, m, { ref: 'ebb' });
  for (const id of [a, m]) s.step('the map', () => S.secret(k, id, { map: 'mapitem1' })); same([S.secretOf(a).map, S.secretOf(a).text, S.secretOf(m).ref], ['mapitem1', 'SECRETDOCK', 'ebb'], 'beside what was there'); N.show(k, a); N.show(k, m); ok(names(k, P2).includes('Dock') && !text(k, P2).includes('mapitem1'), 'players are never told there is a map'); s.undo(); s.undo(); ok(!S.secretOf(a).map && S.secretOf(a).text === 'SECRETDOCK', 'undo takes it off again');
}
{ // the live table says which map is open: only the campaign's players hear of it
  const { opened, openFor } = await import('../docs/js/maps/play.js'), k = camp(), o = camp(undefined, { who: [P3] }), at = who => { const was = book.me; book.me = () => who; try { return openFor('lancer'); } finally { book.me = was; } };
  opened({ board: 'b1', name: 'The dock', from: `lancer:${k.id}` }); same([at(P2)?.name, at(P2)?.seat, at(P3)?.seat, at(ME), at(9)], ['The dock', 0, 1, null, null], 'who is asked to join'); ok(names(k, P2).includes('The dock') && !sent(k, 9).length, 'and who is sent it');
  opened({ board: 'b2', name: 'Else', from: `lancer:${o.id}` }); same([at(P2), at(P3)?.name], [null, 'Else'], 'another campaign’s map takes its place'); opened({}); same(at(P3), null, 'closed'); opened({ board: 'b3', name: 'X', from: 'dnd:nothing' }); same(at(P2), null, 'a campaign that isn’t there');
}
{ // pins from the books
  const x = N.pinOf('people', 'vela'); same([x.d.text, x.d.ref], ['', undefined], 'a hidden person: only a name for the players'); ok(x.gm.text.includes('SECRETVELA') && x.gm.ref.id === 'vela', 'the words are the game master’s'); const p = N.pinOf('places', 'pier-nine'); ok(p.d.text.includes('Vela sleeps') && !p.d.text.includes('[[pe:') && p.d.ref.id === 'pier-nine', 'an open place: its words, without a link to anybody hidden');
  same(N.placeOf('The Quay, Pier Nine')?.id, 'pier-nine', 'a place by the bigger one behind it');
}
{ // a Beginning
  const k = camp(), r = B.paste(k, 'low-water'), M = N.mapOf(k), said = l => `${M.by.get(l.d.a).name}-${M.by.get(l.d.b).name}`; same(M.kids(r.id).map(x => x.name).sort(), ['Ondry', 'Pier Nine', 'The Gulls', 'Vela'], 'its places, people and factions are in the bubble'); ok(M.links.some(l => l.d.label === 'belongs to' && said(l) === 'Vela-The Gulls') && M.links.some(l => l.d.label === 'is at' && said(l) === 'Vela-Pier Nine'), 'strings from the entries’ own fields');
  same(sent(k, P2).length, 0, 'all of it hidden'); ok(B.paste(k, 'low-water').had, 'twice is still once'); for (const x of N.mapOf(k).all) N.show(k, x.id); ok(names(k, P2).includes('Vela') && !text(k, P2).includes('SECRET') && !text(k, P2).includes('low-water'), 'shown to the last: names, never the secret words, nor what it came from');
}
{ // a published adventure
  const k = camp(), r = await B.adventure(k, 'tides'), M = N.mapOf(k); same(M.by.get(r.id).name, 'Tessel', 'it’s fought where most of it is'); same(M.path(M.all.find(x => x.name === 'The Vault').id).map(x => x.name), ['Tessel', 'Pier Nine', 'The Vault'], 'places inside places'); same(M.path(M.all.find(x => x.name === 'Vela').id).at(-2).name, 'Pier Nine', 'people where they are');
  same(sent(k, P2).length, 0, 'nothing is sent'); ok(!r.late, 'the mission board is there'); same(M.kids(r.id).filter(x => x.kind === 'mission').map(x => x.name).sort(), ['Ebb', 'Flow'], 'its missions are pins, the series isn’t'); const e = M.all.find(x => x.name === 'Ebb'); same(N.leadsOf(e.id).map(l => [M.by.get(l.to).name, l.when]), [['Flow', 'done']], 'the first leads to the second'); ok(S.secretOf(e.id).ref === 'ebb', 'and the mission board’s own secret is still there'); N.show(k, r.id); N.show(k, e.id); ok(names(k, P2).includes('Ebb') && !text(k, P2).includes('SECRET'), 'a shown mission tells no secret');
  ok((await B.adventure(k, 'tides')).had, 'twice is still once');
}
{ // handing one hidden thing out
  const k = camp(), pilot = { id: 'pilotaaa1', owner: P2, callsign: 'Tern', reserves: [], copy: true }; T.give(k, pilot, { list: 'systems', id: 'odd-lens' }); const g = sent(k, P2).find(i => i.d.t === 'gift'); ok(g && g.d.name === 'Odd Lens' && g.d.text === 'Sees far.', 'a hidden system goes along with its words'); ok(!sent(k, P3).length, 'nobody else gets it'); ok(!g.d.ref, 'without where it’s from');
  const x = JSON.parse(g.d.x); ok(!('gm' in x) && !('hid' in x) && x.sp === 1, 'its numbers, nothing of the adventure'); same(x.actions[0].a.b.c.d.e.f.g, 'very deep', 'however deep something lies in it, it arrives'); ok(!N.openWords('[[p:vault|the vault]]').includes('[['), 'no address of a hidden place');
}
{ // something for the whole party: they decide who gets it
  const k = camp(), id = T.giveParty(k, { list: 'systems', id: 'odd-lens' }), g = () => book.get(id), tern = { id: 'pilotaaa1', callsign: 'Tern', name: 'T' }, wren = { id: 'pilotbbb1', callsign: 'Wren', name: 'W' };
  for (const [c, owner] of [[tern, P2], [wren, P3]]) book.map.set(`pc${c.id}`, { id: `pc${c.id}`, kind: 'a', owner, see: [0, P2, P3], seq: 1, d: { g: 'lancer', t: 'pc', v: k.id, ch: c } });
  ok(sent(k, P2).some(i => i.id === id) && sent(k, P3).some(i => i.id === id), 'everybody at the table sees it'); same(S.holderOf(g()), '', 'it’s nobody’s yet');
  const by = (p, who) => { const a = S.newId(); book.map.set(a, { id: a, kind: 'a', owner: p, see: [0], seq: 1, d: { g: 'lancer', t: 'act', v: k.id, to: id, on: 'gift', k: 'for', who, when: Date.now() } }); S.foldActs(); return S.holderOf(g()); };
  same(by(P3, 'pilotaaa1'), 'pilotaaa1', 'anybody can say who gets it'); same(by(P3, 'pilotbbb1'), 'pilotaaa1', 'nobody takes it from somebody else'); same(by(P2, 'pilotbbb1'), 'pilotbbb1', 'who has it passes it on'); same(by(P3, 'stranger1'), 'pilotbbb1', 'only to somebody in the crew'); same(by(99, ''), 'pilotbbb1', 'a stranger has no say');
  S.act(k, g(), { k: 'for', who: '' }); same(S.holderOf(g()), '', 'the game master can always change it'); ok(T.giveParty(k, { list: 'systems', id: 'odd-lens' }) !== id, 'twice the same thing is two pieces'); ok(!('gm' in JSON.parse(g().d.x)), 'nothing of the adventure in it');
}
for (const i of book.all('a').filter(i => i.d.g === 'lancer')) same(tidy('a', i.d), i.d, `the server keeps all of a ${i.d.t}`);
{ // handing a campaign over: the pieces hold everything, only for the one who gets it
  const k = camp(), w = N.addNode(k, { name: 'World', text: 'é'.repeat(4000) }, 'SECRETWORD'); N.addNode(k, { name: 'In it', up: w }); N.handOver(k, P2); const l = book.all('a').filter(i => i.d.t === 'hand' && i.d.v === k.id); ok(l.length && l.every(i => JSON.stringify(i.see) === JSON.stringify([P2])), 'only the one it’s for gets the pieces'); same(l.map(i => tidy('a', i.d)), l.map(i => i.d), 'the server keeps them whole');
  const all = JSON.parse(l.sort((a, b) => a.d.part - b.d.part).flatMap(i => i.d.bits).join('')); ok(all.some(i => i.d.text === 'SECRETWORD') && all.length === 3, 'everything is in them'); N.callBack(S.campOf(k.id)); ok(!book.all('a').some(i => i.d.t === 'hand' && i.d.v === k.id), 'called back');
  N.handOver(S.campOf(k.id), P2); const no = S.put('act', k, { k: 'nothanks', to: k.id, on: 'camp', when: 1 }, { sh: [ME] }); book.map.get(no).owner = P2; S.foldActs(); N.seats(); ok(!S.campOf(k.id).d.heir && !book.all('a').some(i => i.d.t === 'hand' && i.d.v === k.id), 'they said no: the offer and its pieces are gone');
}
{ // and the one who gets it says yes: from here on the same browser is somebody else, so what this one made is another person's now
  const k = camp(), w = N.addNode(k, { name: 'World' }, 'SECRETWORD'), i = N.addNode(k, { name: 'In it', up: w }), l = N.addNode(k, { name: 'Next' }); N.tie(k, w, l, 'near', 'crew'); N.show(k, w); N.show(k, l); N.lead(k, w, i, 'done'); S.change(k.id, { theater: w }); N.handOver(S.campOf(k.id), ME); for (const x of book.all('a')) if (x.id === k.id || x.d.v === k.id) x.owner = P2;
  const id = N.takeOver(S.campOf(k.id)), now = S.campOf(id), M = now && N.mapOf(now), nw = `${w}x`; ok(!!id && now.owner === ME, 'it’s theirs'); ok(now?.d.who.includes(P2) && now.d.theater === nw && now.d.from === k.id, 'the one who ran it plays now, and it opens where it did'); same(M?.path(`${i}x`).map(x => x.name), ['World', 'In it'], 'things are inside what they were in'); same([S.secretOf(nw)?.text, N.leadsOf(nw)[0]?.to], ['SECRETWORD', `${i}x`], 'secrets and quest lines came along');
  same(names(now, P2), ['Next', 'World'], 'players see what they saw'); ok(sent(now, P2).some(x => x.d.t === 'link'), 'with its string'); ok(!text(now, P2).includes('SECRET'), 'and no secret'); ok(!N.mine().some(x => x.id === k.id) && N.mine().some(x => x.id === id), 'only the new one is on the list');
}
{ // names never cover each other
  const l = Array.from({ length: 24 }, (_, i) => ({ id: `n${i}`, ...N.homeOf(`n${i}`), w: 60 + (i * 37) % 120, h: 24 })), hits = (f, under) => { const b = l.map(n => { const p = f[n.id]; return under ? [p.x - Math.max(22, n.w / 2), p.y - 22, p.x + Math.max(22, n.w / 2), p.y + 46] : p.side === 'l' ? [p.x - 22 - n.w, p.y - 22, p.x + 22, p.y + 22] : [p.x - 22, p.y - 22, p.x + 22 + n.w, p.y + 22]; }); let h = 0; b.forEach((a, i) => b.slice(i + 1).forEach(z => { if (a[0] < z[2] - 1 && z[0] < a[2] - 1 && a[1] < z[3] - 1 && z[1] < a[3] - 1) h++; })); return h; };
  same(hits(N.fit(l, 960, 700), false), 0, 'on a wide screen'); same(hits(N.fit(l, 358, 1500, { under: true }), true), 0, 'on a phone'); same(N.fit(l, 960, 700), N.fit([...l].reverse(), 960, 700), 'always the same');
}
console.log(bad ? `${bad} of ${n} checks failed` : `Lancer's galaxy: all ${n} checks passed`); process.exit(bad ? 1 : 0);
