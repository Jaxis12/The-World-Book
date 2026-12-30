// node cloud/test_cloud.mjs  -- runs the Worker on this PC with an empty throwaway database and tries everything, wrong guesses included.
// Add --keep to leave it running for trying the website by hand (master code: testmaster99).
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), keep = process.argv.includes('--keep'), dir = mkdtempSync(join(tmpdir(), 'worldbook-'));
const wr = [join(here, 'node_modules/wrangler/bin/wrangler.js')], SITE = 'http://127.0.0.1:8123', URL_ = 'http://127.0.0.1:8787', MASTER = 'testmaster99';
if (await fetch(URL_).then(() => true, () => false)) { console.log('FAIL Another test server is still running on port 8787. Stop that one first.'); process.exit(1); }
execFileSync(process.execPath, [...wr, 'd1', 'execute', 'world-book', '--local', '--persist-to', dir, '--file', 'schema.sql', '--yes'], { cwd: here, stdio: 'pipe' });
const dev = spawn(process.execPath, [...wr, 'dev', '--port', '8787', '--ip', '127.0.0.1', '--persist-to', dir, '--var', `MASTER_CODE:${MASTER}`, '--var', `SITES:${SITE},http://localhost:8123`, '--show-interactive-dev-session=false'], { cwd: here, stdio: 'pipe' });
let log = ''; dev.stdout.on('data', d => { log += d; }); dev.stderr.on('data', d => { log += d; });
const stop = () => { if (process.platform === 'win32') { try { execFileSync('taskkill', ['/pid', String(dev.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* already gone */ } } else dev.kill(); try { rmSync(dir, { recursive: true, force: true }); } catch { /* still locked: it's in the temp folder */ } };

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const call = async (code, method, path, body, origin = SITE) => {
  const r = await fetch(URL_ + path, { method, headers: { Origin: origin, ...(code ? { Authorization: `Bearer ${code}` } : {}) }, body: typeof body === 'string' ? body : body && JSON.stringify(body) });
  return { s: r.status, o: await r.json(), allow: r.headers.get('access-control-allow-origin') };
};
const ch = (id, name) => JSON.stringify({ character: { id, name } });
try {
  let up = false; for (let i = 0; i < 240 && !up; i++) { try { await fetch(URL_); up = true; } catch { await new Promise(r => setTimeout(r, 500)); } }      // two minutes: with every test running at once, the local server is slow to start
  if (!up) console.log('FAIL the local server never started');
  if (!keep) {
    let r = await call(MASTER, 'GET', '/all'); ok(r.s === 200 && r.o.me.role === 'dm' && r.allow === SITE, `master: ${JSON.stringify(r)}`);
    ok((await call(MASTER, 'GET', '/all', null, 'https://elsewhere.example')).allow === null, 'other sites are not let in');
    ok((await call('', 'GET', '/all')).s === 401, 'no code');
    const sam = (await call(MASTER, 'POST', '/p', { name: 'Sam', code: '4827-1936' })).o.id, kit = (await call(MASTER, 'POST', '/p', { name: 'Kit', code: '1111-2222' })).o.id;
    ok(sam && kit && sam !== kit, 'two players');
    for (const [b, m] of [[{ name: 'X', code: '48271936' }, 'same code twice'], [{ name: 'X', code: '123' }, 'short code'], [{ name: '', code: '99998888' }, 'no name'], [{ name: 'X', code: MASTER }, 'master as player code'], ['{', 'broken']]) ok((await call(MASTER, 'POST', '/p', b)).s === 400, m);
    r = await call('4827 1936', 'GET', '/all'); ok(r.o.me?.name === 'Sam' && !r.o.players && r.o.characters.length === 0, 'Sam signs in and sees no codes');
    ok((await call('48271936', 'POST', '/p', { name: 'Me', code: '77776666' })).s === 403, 'players can’t add players');
    ok((await call('48271936', 'PUT', `/p/${kit}`, { name: 'Kit', code: '77776666' })).s === 403, 'players can’t change codes');
    r = await call('48271936', 'PUT', '/c/aaaa', { data: ch('aaaa', 'Pip'), rev: 0, owner: kit }); ok(r.s === 200 && r.o.rev === 1 && r.o.owner === sam, 'Sam saves Pip, as Sam');
    r = await call('48271936', 'PUT', '/c/aaaa', { data: ch('aaaa', 'Pip II'), rev: 1 }); ok(r.o.rev === 2, 'Sam changes Pip');
    r = await call('48271936', 'PUT', '/c/aaaa', { data: ch('aaaa', 'old'), rev: 1 }); ok(r.s === 409 && r.o.there.rev === 2, 'an old version doesn’t win');
    r = await call('11112222', 'PUT', '/c/aaaa', { data: ch('aaaa', 'mine'), rev: 2 }); ok(r.s === 409 && r.o.taken && !r.o.there, 'Kit can’t change Pip or see it');
    await call('11112222', 'DELETE', '/c/aaaa'); ok((await call('11112222', 'GET', '/all')).o.characters.length === 0, 'Kit sees nothing');
    r = await call(MASTER, 'GET', '/all'); ok(r.o.characters.length === 1 && JSON.parse(r.o.characters[0].data).character.name === 'Pip II' && r.o.players.length === 2, 'the DM sees Pip, and Kit didn’t delete it');
    r = await call(MASTER, 'PUT', '/c/aaaa', { data: ch('aaaa', 'Pip III'), rev: 2 }); ok(r.o.rev === 3 && r.o.owner === sam, 'the DM changes Pip and Sam keeps it');
    r = await call(MASTER, 'PUT', '/c/bbbb', { data: ch('bbbb', 'New'), rev: 0, owner: kit }); ok(r.o.owner === kit, 'the DM makes one for Kit');
    ok((await call('48271936', 'PUT', '/c/cccc', { data: ch('zzzz', 'x'), rev: 0 })).s === 400, 'number must match');
    ok((await call('48271936', 'PUT', '/c/cccc', { data: 'x'.repeat(260000), rev: 0 })).s === 413, 'too big');
    ok((await call('48271936', 'PUT', '/c/..%2fp', { data: '{}', rev: 0 })).s === 404, 'odd address');
    ok((await call(MASTER, 'DELETE', `/p/${sam}`)).s === 400, 'a player with characters stays');
    await call(MASTER, 'PUT', `/p/${sam}`, { name: 'Sam', code: '5555-4444' });
    ok((await call('48271936', 'GET', '/all')).s === 401 && (await call('55554444', 'GET', '/all')).o.characters.length === 1, 'a new code works and the old one stops');
    for (let i = 0; i < 59; i++) await call('11112222', 'PUT', `/c/k${i}`, { data: ch(`k${i}`, 'x'), rev: 0 });
    ok((await call('11112222', 'PUT', '/c/k99', { data: ch('k99', 'x'), rev: 0 })).s === 403, 'sixty characters at most');
    const pack = n => ({ data: JSON.stringify({ format: 'world-book-pack', name: n, x: 'é'.repeat(300000) }) });
    ok((await call('55554444', 'PUT', '/s/books', pack('Books'))).s === 403, 'players can’t share packs');
    ok((await call(MASTER, 'PUT', '/s/books', pack('Books'))).s === 200, 'the DM shares a pack');
    r = await call('55554444', 'GET', '/all'); ok(r.o.shared.length === 1 && r.o.shared[0].name === 'Books' && !r.o.shared[0].data, 'players see it listed');
    ok(JSON.parse((await call('55554444', 'GET', '/s/books')).o.data).x.length === 300000, 'and can read it');
    ok((await call('', 'GET', '/s/books')).s === 401, 'nobody without a code can');
    ok((await call(MASTER, 'PUT', '/s/books', pack('Books 2'))).s === 200 && (await call(MASTER, 'GET', '/all')).o.shared.map(x => x.name).join() === 'Books 2', 'sharing again replaces it');
    ok((await call(MASTER, 'PUT', '/s/other', { data: '{}' })).s === 400 && (await call(MASTER, 'PUT', '/s/other', { data: 'x'.repeat(910000) })).s === 413, 'odd and huge packs');
    ok((await call('55554444', 'DELETE', '/s/books')).s === 403, 'players can’t stop sharing'); await call(MASTER, 'DELETE', '/s/books');
    ok((await call('55554444', 'GET', '/s/books')).s === 404 && (await call(MASTER, 'GET', '/all')).o.shared.length === 0, 'the DM stops sharing');
    // packs for the DM alone
    ok((await call(MASTER, 'PUT', '/s/dm-camp-x', { data: JSON.stringify({ format: 'world-book-dm', name: 'Hush' }) })).s === 200 && (await call(MASTER, 'PUT', '/s/dm-camp-y', pack('x'))).s === 400, 'the DM keeps a pack');
    r = await call('55554444', 'GET', '/all'); ok(!JSON.stringify(r.o).includes('Hush') && !r.o.mine?.length && (await call('55554444', 'GET', '/s/dm-camp-x')).s === 404 && (await call('', 'GET', '/s/dm-camp-x')).s === 401, 'players don’t hear of it and can’t read it');
    r = await call(MASTER, 'GET', '/all'); ok(r.o.mine.length === 1 && r.o.shared.length === 0 && (await call(MASTER, 'GET', '/s/dm-camp-x')).s === 200, 'the DM can'); await call(MASTER, 'DELETE', '/s/dm-camp-x');
    // the story, notes and bookmarks
    const SAM = '55554444', KIT = '11112222', it = (id, kind, up, see, d, rev = 0, gone = false) => ({ id, kind, up, see, rev, gone, d }), put = (code, ...items) => call(code, 'PUT', '/i', { items });
    r = await put(MASTER, it('townnn', 'b', '', 'all', { name: 'Town', text: 'hi', secret: 'SECRET' }), it('cellar', 'b', 'townnn', 'none', { name: 'SECRET' }), it('keyyyy', 'b', 'cellar', [sam], { name: 'Key' }), it('noteaa', 'p', 'townnn', 'all', { t: 'note', text: 'see me' }), it('notebb', 'p', 'cellar', 'all', { t: 'note', text: 'SECRET' }), it('namess', 'k', '', 'all', { title: 'Saga', names: { red: 'SECRET' } }));
    ok(r.s === 200 && r.o.saved.length === 6 && r.o.seq === r.o.before + 1, `the DM saves: ${JSON.stringify(r)}`);
    const view = async code => Object.fromEntries((await call(code, 'GET', '/i')).o.items.map(x => [x.id, x]));
    let v = await view(SAM); ok(Object.keys(v).sort().join() === 'keyyyy,namess,noteaa,townnn' && v.keyyyy.up === 'townnn' && !JSON.stringify(v).includes('SECRET') && !('see' in v.townnn), `Sam sees only what's shared: ${JSON.stringify(v)}`);
    v = await view(KIT); ok(Object.keys(v).sort().join() === 'namess,noteaa,townnn' && !JSON.stringify(v).includes('SECRET'), 'Kit sees less');
    // the party bubble and the Hall of Legends
    const hero = (id, name, more = {}) => ({ data: JSON.stringify({ character: { id, name, level: 3, cls: 'wizard', hp: { rolls: 'SECRET' }, coins: 5, details: { story: 'SECRET', looks: 'tall' }, bag: [{ n: 'SECRET', priv: true }], ...more } }), rev: 0 });
    await call(KIT, 'DELETE', '/c/k1'); ok((await call(KIT, 'PUT', '/c/hero1', hero('hero1', 'Wren'))).s === 200, 'Kit has a hero');
    r = await call(SAM, 'GET', '/all'); ok(r.o.party.length === 0 && r.o.parties.length === 0 && r.o.legends.length === 0 && !JSON.stringify(r.o).includes('Wren'), 'no party bubble, no party');
    await put(MASTER, it('crewww', 'b', '', [kit], { name: 'The party', party: true })); r = await call(SAM, 'GET', '/all'); ok(r.o.party.length === 0, 'one that only Kit sees gives Sam nothing');
    await put(MASTER, it('crewww', 'b', '', 'all', { name: 'The party', party: true }, 1), it('nowishero1', 'n', '~', 'none', { to: 'hero1', dmg: 13, how: 2 }));
    r = await call(SAM, 'GET', '/all'); const wren = r.o.party.find(x => x.id === 'hero1'), said = JSON.stringify(r.o.party);
    ok(wren && wren.name === 'Kit' && wren.how === 2 && wren.camps.join() === 'main' && wren.data.character.cls === 'wizard' && wren.data.character.details.looks === 'tall' && !r.o.characters.some(x => x.id === 'hero1'), `Sam can look Wren up: ${JSON.stringify(wren)}`);
    ok(!said.includes('SECRET') && !said.includes('dmg') && !said.includes('"13"') && !('hp' in wren.data.character) && !('coins' in wren.data.character) && !said.includes('1111'), 'without Hit Points, gold, secrets or codes');
    await put(MASTER, it('lvcamp', 'k', '', 'all', { title: 'Ours', lv: 2 })); r = await call(SAM, 'GET', '/all'); ok(r.o.party.find(x => x.id === 'hero1').data.character.level === 2, 'at the campaign’s level'); await put(MASTER, it('lvcamp', 'k', '', 'none', {}, 1, true));
    ok((await call(SAM, 'PUT', '/c/hero1', { ...hero('hero1', 'Mine'), rev: 1 })).s === 409 && !(await call(SAM, 'GET', '/i')).o.items.some(x => x.id === 'nowishero1'), 'and can’t change it or see the numbers');
    r = await call(MASTER, 'GET', '/all'); ok(!('party' in r.o) && r.o.characters.length > 1, 'the DM has everyone anyway');
    await call(KIT, 'PUT', '/c/hero1', { ...hero('hero1', 'Wren', { legend: { how: 'fallen', by: 'An owlbear', words: 'Too brave' } }), rev: 1 });
    r = await call(SAM, 'GET', '/all'); ok(!r.o.party.some(x => x.id === 'hero1') && r.o.legends.length === 1 && r.o.legends[0].data.character.legend.by === 'An owlbear' && r.o.legends[0].name === 'Kit' && !JSON.stringify(r.o.legends).includes('SECRET'), 'the fallen leave the party for the hall');
    await put(MASTER, it('crewww', 'b', '', 'none', {}, 2, true)); r = await call(SAM, 'GET', '/all'); ok(r.o.party.length === 0 && r.o.legends.length === 1, 'without the bubble the party closes and the hall stays open');
    ok((await call('', 'GET', '/all')).s === 401, 'the hall needs a code'); await call(KIT, 'DELETE', '/c/hero1');
    ok((await call('', 'GET', '/i')).s === 401 && (await call('', 'PUT', '/i', { items: [] })).s === 401, 'nobody without a code');
    r = await call(SAM, 'GET', '/i'); ok((await call(SAM, 'GET', `/i?since=${r.o.seq}`)).o.same === true, 'nothing new is a short answer');
    r = await put(SAM, it('townnn', 'b', '', 'all', { name: 'Mine' }, 1)); ok(r.s === 200 && !r.o.saved.length && r.o.clash[0].d.name === 'Town', 'players can’t change the DM’s bubbles');
    r = await put(SAM, it('cellar', 'b', '', 'all', { name: 'Mine' }, 1)); ok(!r.o.saved.length && r.o.clash[0].gone && !JSON.stringify(r.o).includes('SECRET'), 'nor learn about hidden ones');
    await put(SAM, it('townnn', 'b', '', 'all', {}, 1, true)); ok((await view(KIT)).townnn, 'nor delete them');
    await put(SAM, it('samnot', 'p', 'townnn', 'none', { t: 'note', text: 'private' }), it('samdmm', 'p', 'townnn', 'dm', { t: 'note', text: 'psst' }), it('samall', 'b', 'townnn', 'all', { name: 'Sam’s place' }), it('samlst', 'p', 'townnn', [kit], { t: 'note' }));
    v = await view(MASTER); ok(!v.samnot && v.samdmm && v.samall && !v.samlst && v.cellar.d.secret === '', 'the DM sees what Sam shares, not his private notes'); v = await view(KIT); ok(!v.samnot && !v.samdmm && v.samall, 'Kit sees what’s for everyone');
    ok((await call(KIT, 'GET', '/i')).o.names[sam] === 'Sam', 'with whose it is');
    r = await put(MASTER, it('samall', 'b', '', 'all', { name: 'x' }, 1)); ok(!r.o.saved.length, 'the DM can’t rewrite a player’s bubble'); await put(MASTER, it('samnot', 'p', '', 'none', {}, 1, true)); ok((await view(SAM)).samnot, 'or delete a private one it can’t see');
    r = await put(MASTER, it('samall', 'b', '', 'none', {}, 1, true)); ok(r.o.saved.length === 1 && !(await view(KIT)).samall && !(await view(SAM)).samall, 'but can delete what’s shared');
    r = await put(MASTER, it('townnn', 'b', '', 'all', { name: 'Old' }, 7)); ok(r.o.clash[0].rev === 1, 'an old version doesn’t win'); r = await put(MASTER, it('townnn', 'b', '', 'none', { name: 'Town 2' }, 1)); ok(r.o.saved[0].rev === 2, 'a new one does');
    v = await view(SAM); ok(!v.townnn && !v.noteaa && v.samnot.up === '' && v.keyyyy.up === '', 'hiding the town hides its notes, and Sam’s own notes move out');
    for (const [b, m] of [[{ items: [] }, 'empty'], [{ items: [it('x', 'b', '', 'all', {})] }, 'short id'], [{ items: [it('aaaaaa', 'zz', '', 'all', {})] }, 'odd kind'], [{}, 'nothing'], ['{', 'broken']]) ok((await call(SAM, 'PUT', '/i', b)).s === 400, m);
    ok((await put(SAM, it('longgg', 'b', '', 'none', { text: 'é'.repeat(20000), secret: '"'.repeat(20000), aka: 'x' }))).s === 200, 'long notes'); ok((await put(SAM, ...Array.from({ length: 301 }, (_, i) => it(`many${String(i).padStart(4, '0')}`, 'p', '~', 'none', {})))).s === 400, 'batches have a limit');
    ok((await put(MASTER, ...Array.from({ length: 300 }, (_, i) => it(`many${String(i).padStart(4, '0')}`, 'b', i ? `many${String(i - 1).padStart(4, '0')}` : '', 'all', { name: `Deep ${i}` })))).o.saved.length === 300 && (await view(KIT)).many0299.up === 'many0298', 'bubbles 300 deep');
    // campaigns, and short answers
    r = await put(MASTER, it('campaa', 'g', '', 'none', { name: 'Low road', who: [sam] }), it('campbb', 'g', '', 'none', { name: 'High road', who: [kit] }), it('lowtwn', 'b', 'campaa', 'all', { name: 'Low town', secret: 'SECRET', read: 'SECRET', fights: [{ name: 'SECRET', foes: [{ ref: 'owlbear', n: 2 }] }] }), it('higtwn', 'b', 'campbb', 'all', { name: 'High town' })); ok(r.o.saved.length === 4, 'two campaigns');
    v = await view(SAM); ok(v.campaa && v.lowtwn && !v.campbb && !v.higtwn && !JSON.stringify([v.campaa, v.lowtwn]).includes('SECRET') && v.campaa.d.who.join() === String(sam), 'Sam sees their campaign and hears of no other'); v = await view(KIT); ok(!v.campaa && !v.lowtwn && v.higtwn, 'Kit sees the other');
    ok((await view(MASTER)).lowtwn.d.fights[0].foes[0].n === 2, 'the DM’s fight is kept');
    const lite = async (code, since) => (await call(code, 'GET', `/i?since=${since}&lite=1`)).o, whole = (await call(MASTER, 'GET', '/i')).o, first = await lite(MASTER, -1), same = l => JSON.stringify(l.slice().sort((a, b) => (a.id < b.id ? -1 : 1)).map(i => [i.id, i.up, i.see, i.rev, i.d])); ok(same(first.items) === same(whole.items), 'the quick answer holds the same things');
    await put(MASTER, it('lowtwn', 'b', 'campaa', 'all', { name: 'Low town 2' }, 1)); const next = await lite(MASTER, first.seq); ok(next.items.length === first.items.length && next.items.filter(i => i.d && i.owner === 0 && i.kind === 'b' && i.id.startsWith('low')).map(i => i.d.name).join() === 'Low town 2' && next.items.filter(i => !i.d).length > 290, 'later only what’s new comes in full');
    ok((await lite(MASTER, next.seq)).same === true && (await lite(MASTER, next.seq + 50)).items.every(i => i.d), 'nothing new, and a database that was put back'); ok(same((await lite(SAM, -1)).items) === same((await call(SAM, 'GET', '/i')).o.items), 'players get the same either way');
    // what characters have left, and running fights
    const near = async (code, n) => (await call(code, 'GET', `/i?live=${n}`)).o, left = (dmg, rev = 0, to = 'aaaa') => it(`nowis${to}`, 'n', '~', 'dm', { to, dmg }, rev); r = await near(SAM, -1); const at0 = r.seq;
    r = await put(SAM, left(5)); ok(r.s === 200 && r.o.saved[0].rev === 1, 'Sam writes down damage'); ok((await put(KIT, left(1))).s === 403 && (await put(KIT, it('nowisbbbbb', 'n', '~', 'dm', { to: 'aaaa' }))).s === 403, 'Kit can’t, not even under another name');
    r = await put(MASTER, left(9, 1)); ok(r.o.saved[0]?.rev === 2, 'the DM can'); r = await put(SAM, left(6, 1)); ok(!r.o.saved.length && r.o.clash[0].d.dmg === 9, 'and Sam hears about it'); r = await put(MASTER, left(3, 0, 'bbbb')); const kits = (await near(KIT, at0)).items; ok(r.s === 200 && kits.length === 1 && kits[0].owner === kit && kits[0].d.dmg === 3, `what the DM writes first belongs to the player: ${JSON.stringify(kits)}`);
    ok((await put(KIT, left(4, 1, 'bbbb'))).o.saved[0]?.rev === 2, 'who can change it after'); r = await near(SAM, at0); ok(r.items.map(i => i.id).join() === 'nowisaaaa' && r.ids.length === 1, 'Sam only gets their own'); ok((await near(SAM, r.seq)).same === true, 'nothing new is a short answer');
    await put(MASTER, it('fightzz', 'r', '', [sam], { on: true, name: 'SECRET', list: [{ id: 'g1', t: 'foe', name: 'SECRET', as: 'A shape', hp: 30, kin: [{ d: 20 }] }] })); r = await near(SAM, r.seq); ok(r.items.length === 1 && r.items[0].d.list[0].name === 'A shape' && r.items[0].d.list[0].kin[0].how === 2 && !JSON.stringify(r).includes('SECRET'), 'a fight without its numbers'); ok(!(await near(KIT, -1)).items.some(i => i.kind === 'r'), 'only for who’s in it');
    await put(MASTER, it('fightzz', 'r', '', 'none', {}, 1, true)); ok(!(await near(SAM, r.seq)).ids.includes('fightzz'), 'and gone when it’s over'); ok((await put(MASTER, it('nowisbbbb', 'n', '~', 'dm', {}, 2, true))).o.saved.length === 1, 'the DM can delete one');
    // a code opens every system's content (the owner, 2026-12-28), never what's only for the DM
    const dmPack = n => ({ data: JSON.stringify({ format: 'world-book-dm', name: n }) }), list = o => [...(o.shared || []), ...(o.mine || [])].map(p => p.id).sort().join();
    for (const id of ['books-private', 'more-private', 'heroes']) await call(MASTER, 'PUT', `/s/${id}`, pack(id)); await call(MASTER, 'PUT', '/s/dm-full-mm', dmPack('Monster book')); await call(MASTER, 'PUT', '/s/dm-tables', dmPack('Tables')); await call(MASTER, 'PUT', '/s/dm-cthulhu-masks', dmPack('Hidden story'));
    r = (await call(SAM, 'GET', '/all')).o; ok(list(r) === 'books-private,dm-full-mm,heroes,more-private' && r.me.full === true && (await call(SAM, 'GET', '/s/dm-full-mm')).s === 200, `any player has the books: ${list(r)}`);
    ok((await call(SAM, 'GET', '/s/dm-tables')).s === 404 && (await call(SAM, 'GET', '/s/dm-cthulhu-masks')).s === 404 && (await call(MASTER, 'GET', '/s/dm-cthulhu-masks')).s === 200, 'never the DM’s tables, nor the hidden part of a game’s campaign');
    // the DM lets Sam run a published campaign of another game: its hidden part, and only that
    await call(MASTER, 'PUT', '/s/dm-cthulhu-masks-2', dmPack('Hidden story 2')); await call(MASTER, 'PUT', '/s/dm-cthulhu-other', dmPack('Another'));
    await put(SAM, it('runsam', 'a', '', 'none', { g: 'cthulhu', t: 'runs', from: 'masks', who: [sam] })); ok((await call(SAM, 'GET', '/s/dm-cthulhu-masks')).s === 404, 'Sam can’t let themself in');
    await put(MASTER, it('rundmm', 'a', '', [sam], { g: 'cthulhu', t: 'runs', from: 'masks', who: [sam] }));
    ok((await call(SAM, 'GET', '/s/dm-cthulhu-masks')).s === 200 && (await call(SAM, 'GET', '/s/dm-cthulhu-masks-2')).s === 200 && (await call(SAM, 'GET', '/s/dm-cthulhu-other')).s === 404 && (await call(SAM, 'GET', '/s/dm-tables')).s === 404 && (await call(KIT, 'GET', '/s/dm-cthulhu-masks')).s === 404, 'the DM can: that campaign for Sam, nothing for Kit');
    await put(MASTER, it('rundmm', 'a', '', 'none', {}, 1, true)); ok((await call(SAM, 'GET', '/s/dm-cthulhu-masks')).s === 404, 'and stops it again'); await put(SAM, it('runsam', 'a', '', 'none', {}, 1, true)); for (const id of ['dm-cthulhu-masks-2', 'dm-cthulhu-other']) await call(MASTER, 'DELETE', `/s/${id}`);
    ok((await call('', 'GET', '/s/books-private')).s === 401 && (await call('99990000', 'GET', '/s/books-private')).s === 401, 'without a code: nothing');
    // another game's World Book (Astroprisma): open for everyone with a code
    await call(MASTER, 'PUT', '/s/game-astroprisma-core', { data: JSON.stringify({ format: 'world-book-pack', game: 'astroprisma', name: 'AP' }) });
    r = (await call(SAM, 'GET', '/all')).o; const four = 'astroprisma,teensinspace,cthulhu,cyberpunkred,lancer';
    ok(list(r).includes('game-astroprisma-core') && r.me.games.join() === four && (await call(MASTER, 'GET', '/all')).o.players.find(p => p.id === sam).games.join() === four && (await call('', 'GET', '/s/game-astroprisma-core')).s === 401, 'Sam has every game with nothing ticked; without a code there’s none');
    ok((await call(KIT, 'GET', '/all')).o.mates.find(p => p.id === sam)?.games.join() === four, 'Kit sees that Sam has it, so Sam can be asked aboard'); ok((await put(SAM, it('dndmap1', 'a', '~', 'none', { g: 'dnd', t: 'map', v: '' }))).s === 200 && !JSON.stringify((await call(KIT, 'GET', '/i')).o).includes('dndmap1') && (await put(SAM, it('dndmap2', 'a', '~', 'none', { g: 'dnd', t: 'x' }))).s === 403, 'a map for a D&D campaign, for whoever runs it only'); ok((await put(SAM, it('dndlink1', 'a', '~', 'none', { g: 'dnd', t: 'mapat', v: '', at: 'x', map: 'dndmap1' }))).s === 200 && (await put(SAM, it('dndtable1', 'a', '~', 'none', { g: 'dnd', t: 'table', v: '', board: 'b' }))).s === 200 && !JSON.stringify((await call(KIT, 'GET', '/i')).o).includes('dndlink1'), 'where a map hangs and which one is open: saved, and nobody else gets the link'); ok((await put(SAM, it('chess1', 'a', '', [0, sam], { g: 'chess', t: 'x' }))).s === 403, 'only games that are there');
    ok((await put(SAM, it('apvoy1', 'a', '', [0, sam, kit], { g: 'astroprisma', t: 'voyage', name: 'V', hexes: { '0:3': { name: 'X' } } }))).s === 200, 'Sam starts a voyage with Kit aboard');
    r = (await call(KIT, 'GET', '/i')).o.items.find(i => i.id === 'apvoy1'); ok(r?.d.hexes['0:3'].name === 'X' && r.see === undefined, 'Kit sees it, not who else does');
    // Teens in Space: the book is one pack, open in full to every player; a GM's own secrets stay the GM's
    await call(MASTER, 'PUT', '/s/game-teensinspace-core', { data: JSON.stringify({ format: 'world-book-pack', game: 'teensinspace', name: 'TS', rules: [{ id: 'gmonly', group: 'gm', name: 'GM', text: 'T' }] }) });
    ok(JSON.stringify((await call(SAM, 'GET', '/s/game-teensinspace-core')).o).includes('gmonly'), 'the player has all of the book, the GM part too');
    ok((await put(SAM, it('tscamp1', 'a', '', [0, sam, kit], { g: 'teensinspace', t: 'camp', name: 'C', who: [kit] }), it('tsbub1', 'a', '', [0, sam, kit], { g: 'teensinspace', t: 'b', v: 'tscamp1', sh: 'crew', name: 'Port' }), it('gmtsbub1', 'a', '', 'none', { g: 'teensinspace', t: 'gm', of: 'tsbub1', secret: 'SPY' }))).s === 200, 'Sam runs a campaign with Kit in it');
    r = (await call(KIT, 'GET', '/i')).o.items; ok(r.some(i => i.id === 'tsbub1') && !r.some(i => i.id === 'gmtsbub1') && !JSON.stringify(r).includes('SPY'), 'Kit gets the bubble, never its secret');
    // Call of Cthulhu: every pack of it, the Keeper's side too
    await call(MASTER, 'PUT', '/s/game-cthulhu-keeper-1', { data: JSON.stringify({ format: 'world-book-pack', game: 'cthulhu', name: 'CoC', people: [{ id: 'made-up-horror', kind: 'monster', name: 'M' }] }) });
    ok(JSON.stringify((await call(SAM, 'GET', '/s/game-cthulhu-keeper-1')).o).includes('made-up-horror') && (await call(KIT, 'GET', '/s/game-cthulhu-keeper-1')).s === 200, 'Sam and Kit have all of it, monsters too');
    ok((await put(SAM, it('coccase1', 'a', '', [0, sam], { g: 'cthulhu', t: 'case', name: 'N', seen: { x: 1 } }))).o.saved.length === 1 && !(await call(KIT, 'GET', '/i')).o.items.some(i => i.id === 'coccase1'), 'Sam can start a campaign of it, and Kit isn’t in it');
    // Cyberpunk RED: a node on the map reaches the crew, what the GM keeps about it doesn't
    await call(MASTER, 'PUT', '/s/game-cyberpunkred-core-1', { data: JSON.stringify({ format: 'world-book-pack', game: 'cyberpunkred', name: 'CPR', gear: [{ id: 'made-up-thing', name: 'M' }] }) });
    ok(JSON.stringify((await call(SAM, 'GET', '/s/game-cyberpunkred-core-1')).o).includes('made-up-thing'), 'the player has it');
    ok((await put(SAM, it('cprcamp1', 'a', '', [0, sam, kit], { g: 'cyberpunkred', t: 'camp', name: 'C', who: [kit] }), it('cprnode1', 'a', '', [0, sam, kit], { g: 'cyberpunkred', t: 'node', v: 'cprcamp1', sh: 'crew', name: 'Bar' }), it('gmcprnode1', 'a', '', 'none', { g: 'cyberpunkred', t: 'gm', of: 'cprnode1', text: 'AMBUSH' }))).s === 200, 'Sam runs a campaign with Kit in it');
    r = (await call(KIT, 'GET', '/i')).o.items; ok(r.some(i => i.id === 'cprnode1') && !JSON.stringify(r).includes('AMBUSH'), 'Kit gets the node, never what the GM keeps about it');
    // Lancer: the open pack is everybody's; a published adventure only for whoever the DM lets run it
    await call(MASTER, 'PUT', '/s/game-lancer-core-1', { data: JSON.stringify({ format: 'world-book-pack', game: 'lancer', name: 'LN', frames: [{ id: 'made-up-mech', name: 'M' }] }) }); await call(MASTER, 'PUT', '/s/dm-lancer-made-up-61', { data: JSON.stringify({ format: 'world-book-dm', game: 'lancer', name: 'H', beats: [{ id: 'x', name: 'BETRAYAL' }] }) });
    ok(JSON.stringify((await call(SAM, 'GET', '/s/game-lancer-core-1')).o).includes('made-up-mech') && (await call(MASTER, 'GET', '/s/dm-lancer-made-up-61')).s === 200 && (await call(SAM, 'GET', '/s/dm-lancer-made-up-61')).s === 404 && !JSON.stringify((await call(SAM, 'GET', '/all')).o).includes('dm-lancer'), 'Sam has the book, and doesn’t even hear of the hidden adventure');
    await put(MASTER, it('lnruns1', 'a', '', 'none', { g: 'lancer', t: 'runs', from: 'made-up', who: [sam] })); ok(JSON.stringify((await call(SAM, 'GET', '/s/dm-lancer-made-up-61')).o).includes('BETRAYAL') && (await call(KIT, 'GET', '/s/dm-lancer-made-up-61')).s >= 400, 'the DM lets Sam run it: Sam gets it, Kit doesn’t');
    // a player starts a campaign of their own
    await call(MASTER, 'PUT', '/s/dm-camp-mine', dmPack('Their adventure'));
    r = await put(SAM, it('samcam', 'g', '', 'none', { name: 'Sam’s own', who: [kit], dm: kit, by: kit, from: 'mine', seat: true, lv: 1 }), it('samtow', 'b', 'samcam', 'none', { name: 'Hidden town', secret: 'PLOT' }), it('samgat', 'b', 'samcam', 'all', { name: 'Gate', secret: 'TRAP' })); ok(r.o.saved?.length === 3, `Sam makes one, with things in it at once: ${JSON.stringify(r.o)}`);
    v = await view(MASTER); ok(v.samcam?.owner === 0 && v.samcam.d.dm === sam && v.samcam.d.by === sam && !v.samcam.d.from && !v.samcam.d.seat && v.samcam.d.who.join() === [sam, kit].join() && v.samtow.d.secret === 'PLOT', 'it is Sam’s to run, whatever was asked for, and the DM sees it');
    r = (await call(SAM, 'GET', '/all')).o; ok(r.me.dmOf.join() === 'samcam' && (await call(SAM, 'GET', '/s/dm-camp-mine')).s === 404, 'a published adventure doesn’t open by naming it');
    v = await view(SAM); ok(v.samtow.d.secret === 'PLOT' && v.samtow.owner === sam && v.samcam.d.by === sam, 'Sam sees all of it'); v = await view(KIT); ok(v.samgat && !v.samtow && !JSON.stringify(v).includes('PLOT') && !JSON.stringify(v).includes('TRAP'), 'Kit sees only what’s shown');
    // being named in it gives Sam nothing of Kit's characters, until Kit puts one in
    let had = (await call(MASTER, 'GET', '/all')).o.characters.find(c => c.id === 'bbbb'); const put2 = (camp, rev) => call(KIT, 'PUT', '/c/bbbb', { data: JSON.stringify({ character: { id: 'bbbb', name: 'New', camp } }), rev }); ok(!!had, 'Kit has a character');
    const nrev = async () => (await view(MASTER)).nowisbbbb?.rev ?? 0; await put(MASTER, left(5, 3, 'bbbb')); if (!(await view(KIT)).nowisbbbb) await put(KIT, left(5, await nrev(), 'bbbb'));
    ok((await view(KIT)).nowisbbbb?.d.dmg === 5 && !(await view(SAM)).nowisbbbb && (await put(SAM, left(99, await nrev(), 'bbbb'))).s === 403, 'Sam can’t see or change what Kit’s character has left');
    r = await put2('samcam', had.rev); ok(r.s === 200 && (await view(SAM)).nowisbbbb?.d.dmg === 5 && (await near(SAM, -1)).items.some(i => i.id === 'nowisbbbb') && (await put(SAM, left(6, await nrev(), 'bbbb'))).o.saved?.length === 1, 'once Kit puts the character in, Sam can');
    await put2('', r.o.rev); ok(!(await view(SAM)).nowisbbbb, 'and not any more when Kit takes it out');
    v = await view(SAM); r = await put(SAM, it('samcam', 'g', '', 'none', { ...v.samcam.d, name: 'Renamed', by: kit, dm: kit, from: 'mine' }, v.samcam.rev)); v = await view(MASTER); ok(r.o.saved.length === 1 && v.samcam.d.name === 'Renamed' && v.samcam.d.by === sam && v.samcam.d.dm === sam && !v.samcam.d.from, 'Sam changes its settings, not whose it is');
    ok(!(await put(KIT, it('samcam', 'g', '', 'none', {}, v.samcam.rev, true))).o.saved.length && !(await put(KIT, it('samtow', 'b', 'samcam', 'all', { name: 'Mine' }, 1))).o.saved.length, 'Kit can’t delete or change it');
    r = await put(KIT, it('kitcam', 'g', '', 'none', { name: 'A' }), ...Array.from({ length: 20 }, (_, i) => it(`kitcam${i}`, 'g', '', 'none', { name: 'A' }))); ok(r.s === 400 && !(await view(MASTER)).kitcam, 'there’s a limit to how many');
    await put(KIT, it('kitown', 'p', 'samgat', 'none', { t: 'note', text: 'mine' })); r = await put(SAM, it('samcam', 'g', '', 'none', {}, v.samcam.rev, true)); v = await view(MASTER); ok(r.o.saved.length === 1 && !v.samcam && !v.samtow && !v.samgat && (await view(KIT)).kitown && !(await view(SAM)).samtow, 'Sam deletes it with all that’s in it, and Kit keeps their own note');
    ok(!(await put(SAM, it('samcam', 'g', '', 'none', { name: 'Back' }, r.o.saved[0].rev))).o.saved.length, 'gone is gone'); await call(MASTER, 'DELETE', '/s/dm-camp-mine'); await put(KIT, it('kitown', 'p', '', 'none', {}, 1, true));
    // a player who runs a campaign, and the DM who plays in it
    await call(MASTER, 'PUT', '/s/dm-camp-mine', dmPack('Their adventure')); await call(MASTER, 'PUT', '/s/dm-for-mine', dmPack('Its creatures')); await call(MASTER, 'PUT', '/s/dm-camp-else', dmPack('Another'));
    r = await put(MASTER, it('campcc', 'g', '', 'none', { name: 'Kit runs', who: [sam, kit], dm: kit, from: 'mine' }), it('kitsec', 'b', 'campcc', 'none', { name: 'Lair', secret: 'BOSS' }), it('kitall', 'b', 'campcc', 'all', { name: 'Gate', secret: 'TRAP' }), it('kitstr', 's', '', 'none', { a: 'kitsec', b: 'kitall', label: 'leads to' })); ok(r.o.saved.length === 4, 'Kit is elected to run a campaign');
    r = (await call(KIT, 'GET', '/all')).o; ok(r.me.dmOf.join() === 'campcc' && list(r).split(',').filter(x => x.startsWith('dm-') && !x.startsWith('dm-full')).join() === 'dm-camp-mine,dm-for-mine' && (await call(KIT, 'GET', '/s/dm-camp-mine')).s === 200 && (await call(KIT, 'GET', '/s/dm-camp-else')).s === 404, 'Kit gets that adventure and its creatures, no other');
    v = await view(KIT); ok(v.kitsec?.d.secret === 'BOSS' && v.kitall.d.secret === 'TRAP' && v.kitsec.owner === kit && v.campcc.d.dm === kit && v.kitstr?.owner === kit && !v.lowtwn, 'Kit sees all of it, as theirs, strings too, and nothing of Sam’s other campaign');
    { const q = await put(KIT, it('kitst2', 's', '', 'none', { a: 'kitsec', b: 'kitall', label: 'new' }), it('kitst3', 's', '', 'none', { a: 'kitsec', b: 'lowtwn' })), m = await view(MASTER), k = await view(KIT); ok(q.o.saved.length === 2 && m.kitst2?.owner === 0 && !m.kitst3 && !k.kitst3, 'Kit ties strings: inside the campaign they are the DM’s, out of it only Kit’s own'); }
    v = await view(SAM); ok(!v.kitsec && v.kitall && !JSON.stringify(v.kitall).includes('TRAP'), 'Sam plays in it and sees only what’s shown');
    r = await put(KIT, it('kitsec', 'b', 'campcc', 'all', { name: 'Lair 2', secret: 'BOSS' }, 1), it('kitnew', 'b', 'kitsec', 'none', { name: 'Kit made this', secret: 'NEW' })); ok(r.o.saved.length === 2, 'Kit changes and adds things');
    v = await view(MASTER); ok(v.kitsec.d.name === 'Lair 2' && v.kitsec.see === 'all' && v.kitnew.owner === 0 && v.kitnew.d.secret === 'NEW', 'they are the DM’s, so the DM sees them');
    ok(!(await put(KIT, it('lowtwn', 'b', 'campaa', 'all', { name: 'Hacked' }, 2))).o.saved.length && !(await put(KIT, it('higtwn', 'b', 'campcc', 'all', { name: 'Moved in' }, 1))).o.saved.length, 'nothing outside it, nor moving something in');
    r = await put(KIT, it('campcc', 'g', '', 'none', { name: 'Kit’s road', who: [sam], dm: sam, seat: true, from: 'else' }, 1)); v = await view(MASTER); ok(r.o.saved.length === 1 && v.campcc.d.name === 'Kit’s road' && v.campcc.d.dm === kit && !v.campcc.d.seat && v.campcc.d.from === 'mine' && v.campcc.d.who.includes(kit), 'Kit changes its settings, not who runs it');
    ok((await put(KIT, it('kitnew', 'b', 'kitsec', 'none', {}, 1, true))).o.saved.length === 1 && !(await view(MASTER)).kitnew, 'and deletes things');
    const before = (await call(MASTER, 'GET', '/i?since=-1&lite=1')).o.seq; v = await view(MASTER); await put(MASTER, it('campcc', 'g', '', 'none', { ...v.campcc.d, seat: true }, v.campcc.rev));
    v = await view(MASTER); ok(!v.kitsec?.d?.secret && v.kitall && !JSON.stringify(v.kitall).includes('TRAP') && (await call(MASTER, 'GET', '/s/dm-camp-mine')).s === 404 && !list((await call(MASTER, 'GET', '/all')).o).includes('dm-camp-mine'), 'the DM plays in it: only what players see');
    ok((await put(MASTER, it('kitall', 'b', 'campcc', 'none', { name: 'x' }, 1))).s === 403 && (await put(MASTER, it('dmsnew', 'b', 'campcc', 'none', { name: 'x' }))).s === 403, 'and can’t change it');
    await put(MASTER, it('campcc', 'g', '', 'none', { ...v.campcc.d, seat: false }, v.campcc.rev)); r = (await call(KIT, 'GET', '/all')).o; ok(r.log?.length === 1 && r.log[0].camp === 'campcc', 'Kit is told when the DM looks again');
    ok((await call(MASTER, 'GET', `/i?since=${before}&lite=1`)).o.items.find(i => i.id === 'kitsec')?.d?.secret === 'BOSS', 'and the DM gets it all back');
    for (const id of ['books-private', 'more-private', 'heroes', 'dm-full-mm', 'dm-tables', 'dm-camp-mine', 'dm-for-mine', 'dm-camp-else', 'dm-cthulhu-masks']) await call(MASTER, 'DELETE', `/s/${id}`);
    v = await view(MASTER); await put(MASTER, it('campcc', 'g', '', 'none', {}, v.campcc.rev, true), it('kitsec', 'b', 'campcc', 'none', {}, v.kitsec.rev, true), it('kitall', 'b', 'campcc', 'none', {}, v.kitall.rev, true), it('kitstr', 's', '', 'none', {}, v.kitstr.rev, true), it('kitst2', 's', '', 'none', {}, 1, true));
    // the DM looks at everything as a player would: the same answers that player gets, nothing more, and only to look
    await put(MASTER, it('forsam1', 'b', '', [sam], { title: 'For Sam' }), it('hidden1', 'b', '', 'none', { title: 'SECRET' })); await call(MASTER, 'PUT', '/s/dm-secret', { data: JSON.stringify({ format: 'world-book-pack', name: 'SECRET' }) });
    for (const path of ['/all', '/i', '/i?since=-1&lite=1', '/i?live=-1']) { const real = (await call(SAM, 'GET', path)).o, seen = (await call(MASTER, 'GET', `${path}${path.includes('?') ? '&' : '?'}as=${sam}`)).o; ok(JSON.stringify(real) === JSON.stringify(seen) && !JSON.stringify(seen).includes('SECRET'), `as Sam, ${path}`); }
    r = await call(MASTER, 'GET', '/all?as=new'); ok(r.s === 200 && r.o.me.role === 'player' && !r.o.characters.length && !r.o.players && !r.o.mine?.length && !JSON.stringify(r.o).includes('SECRET'), 'as somebody new');
    r = await call(MASTER, 'GET', '/i?as=new'); ok(r.s === 200 && !r.o.items.some(x => ['forsam1', 'hidden1'].includes(x.id)), 'who sees nothing that’s for one player');
    ok((await call(MASTER, 'GET', '/s/dm-secret?as=new')).s === 404 && (await call(MASTER, 'GET', '/all?as=99999')).s === 404 && (await call(MASTER, 'GET', '/all?as=0')).s === 404, 'no secret packs, and nobody who isn’t there');
    for (const [m, path, x] of [['PUT', '/i', { items: [it('viewed1', 'b', '', 'all', {})] }], ['PUT', '/c/viewed', { data: ch('viewed', 'x'), rev: 0 }], ['DELETE', '/c/aaaa'], ['DELETE', '/s/dm-secret'], ['POST', '/p', { name: 'X', code: '99887766' }]]) ok((await call(MASTER, m, `${path}?as=${sam}`, x)).s === 403, `the player view can’t ${m} ${path}`);
    r = await call(SAM, 'GET', `/all?as=${kit}`); ok(r.o.me.name === 'Sam', 'a player can’t use it to be somebody else'); ok((await call('', 'GET', `/all?as=${sam}`)).s === 401, 'nor anybody without a code');
    await call(MASTER, 'DELETE', '/s/dm-secret'); await put(MASTER, it('forsam1', 'b', '', 'none', {}, 1, true), it('hidden1', 'b', '', 'none', {}, 1, true));
    // pictures
    const pic = async (code, m, id, bytes) => { const r = await fetch(`${URL_}/f/${id}`, { method: m, headers: { Origin: SITE, Authorization: `Bearer ${code}` }, body: bytes }); return { s: r.status, type: r.headers.get('content-type'), allow: r.headers.get('access-control-allow-origin'), b: new Uint8Array(await r.arrayBuffer()) }; };
    const id = 'abcdefghij0123456789ab', png = new Uint8Array(900000).fill(7); png.set([0x89, 0x50, 0x4e, 0x47]);
    ok((await pic(SAM, 'PUT', id, png)).s === 200, 'a picture is saved'); r = await pic(KIT, 'GET', id); ok(r.s === 200 && r.type === 'image/png' && r.allow === SITE && r.b.length === 900000 && r.b[5] === 7, `and comes back: ${r.s} ${r.type} ${r.b.length}`);
    ok((await pic('', 'GET', id)).s === 401 && (await pic(SAM, 'GET', `${id}z`)).s === 404, 'not without a code'); ok((await pic(SAM, 'PUT', `${id}b`, new TextEncoder().encode('<svg onload=alert(1)>'))).s === 400 && (await pic(SAM, 'PUT', `${id}c`, new Uint8Array(1600000).fill(0xff))).s === 413, 'only pictures, and not huge ones');
    let s = 0; for (let i = 0; i < 25 && s !== 429; i++) s = (await call(`0000${1000 + i}`, 'GET', '/all')).s;
    ok(s === 429 && (await call('55554444', 'GET', '/all')).s === 429, 'guessing gets blocked');
    console.log(fail ? `${fail} failed` : 'ok: codes, saving, players kept apart, shared packs, and guessing blocked');
    if (fail) console.log(log.slice(-1500));
  } else { console.log('running'); await new Promise(r => process.on('SIGINT', r)); }
} catch (e) { fail++; console.log(e.message, log.slice(-2500)); } finally { stop(); }
process.exit(fail ? 1 : 0);
