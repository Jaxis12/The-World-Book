// node cloud/test_cloud.mjs  -- runs the Worker on this PC with an empty throwaway database and tries everything, wrong guesses included.
// Add --keep to leave it running for trying the website by hand (master code: testmaster99).
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), keep = process.argv.includes('--keep'), dir = mkdtempSync(join(tmpdir(), 'worldbook-'));
const wr = [join(here, 'node_modules/wrangler/bin/wrangler.js')], SITE = 'http://127.0.0.1:8123', URL_ = 'http://127.0.0.1:8787', MASTER = 'testmaster99';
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
  for (let i = 0; i < 60; i++) { try { await fetch(URL_); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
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
    let s = 0; for (let i = 0; i < 25 && s !== 429; i++) s = (await call(`0000${1000 + i}`, 'GET', '/all')).s;
    ok(s === 429 && (await call('55554444', 'GET', '/all')).s === 429, 'guessing gets blocked');
    console.log(fail ? `${fail} failed` : 'ok: codes, saving, players kept apart, shared packs, and guessing blocked');
    if (fail) console.log(log.slice(-1500));
  } else { console.log('running'); await new Promise(r => process.on('SIGINT', r)); }
} catch (e) { fail++; console.log(e.message, log.slice(-2500)); } finally { stop(); }
process.exit(fail ? 1 : 0);
