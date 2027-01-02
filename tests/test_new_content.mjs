// node tests/test_new_content.mjs   Content that changed online reaches somebody who goes straight to a book's page, without the shelf: the real Worker on this computer, an empty database, one player.
// Stops everything it started, also when it goes wrong.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync, spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { browser, serve } from '../tools/site/browser.mjs';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), CLOUD = path.join(ROOT, 'cloud'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'worldbook-content-')), PORT = 8975, API = `http://127.0.0.1:${PORT}`, MASTER = 'testmaster99', wait = ms => new Promise(r => setTimeout(r, ms)), WR = [path.join(CLOUD, 'node_modules/wrangler/bin/wrangler.js')];
let web, dev, b; const done = async code => { clearTimeout(limit); await b?.stop().catch(() => {}); web?.stop(); if (dev?.exitCode === null) try { execFileSync('taskkill', ['/pid', String(dev.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temporary */ } process.exit(code); };
const limit = setTimeout(() => { console.log('FAIL it took too long'); done(1); }, 80000);
const call = (code, method, p, body) => fetch(API + p, { method, headers: { Origin: web.url.slice(0, -1), Authorization: `Bearer ${code}` }, body: JSON.stringify(body) }).then(async r => { assert.ok(r.ok, `${method} ${p}: ${r.status}`); return r.json().catch(() => null); });
const until = async (t, code, what, ms = 20000) => { const end = Date.now() + ms; for (;;) { const v = await t.run(code).catch(() => null); if (v) return v; if (Date.now() > end) throw new Error(`Never: ${what}\n${await t.run('return document.body.innerText.slice(0, 500)').catch(() => '')}`); await wait(150); } };
const has = w => `return document.body.innerText.includes(${JSON.stringify(w)})`, pack = (game, text) => ({ data: JSON.stringify({ format: 'world-book-pack', game, name: 'Test', book: { id: 'core', name: 'Core' }, rules: [{ id: 'what', name: 'What it is', group: 'play', page: 4, text }] }) });
const BOOKS = [['teensinspace', '#/ts/rules'], ['astroprisma', '#/ap/rules']];
try {
  web = await serve(path.join(ROOT, 'docs')); const site = web.url.slice(0, -1); execFileSync(process.execPath, [...WR, 'd1', 'execute', 'world-book', '--local', '--persist-to', dir, '--file', 'schema.sql', '--yes'], { cwd: CLOUD, stdio: 'pipe' });
  dev = spawn(process.execPath, [...WR, 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--inspector-port', String(PORT + 1000), '--persist-to', dir, '--var', `MASTER_CODE:${MASTER}`, '--var', `SITES:${site}`, '--show-interactive-dev-session=false'], { cwd: CLOUD, stdio: 'ignore', windowsHide: true, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', WRANGLER_REGISTRY_PATH: path.join(dir, 'registry') } });
  for (let i = 0; i < 200 && !await fetch(API, { signal: AbortSignal.timeout(2500) }).then(() => true, () => false); i++) await wait(250);
  await call(MASTER, 'POST', '/p', { name: 'Sam', code: '48271936' });
  b = await browser(); const t = await b.tab(); await t.go(`${site}/index.html`); await t.run(`localStorage.setItem('worldbook.cloudurl', '${API}'); return 1`); await t.go(`${site}/index.html?x=1`);
  for (const [g, page] of BOOKS) await call(MASTER, 'PUT', `/s/game-${g}-core`, pack(g, 'The OLD words.'));
  await t.run("const { cloud } = await import('./js/shared/cloud.js'); await cloud.signIn('48271936'); return 1"); let x = 2;
  for (const [g, page] of BOOKS) {
    await t.go(`${site}/index.html?x=${x++}${page}`); await until(t, has('The OLD words.'), `${g}: the first version`);
    await call(MASTER, 'PUT', `/s/game-${g}-core`, pack(g, 'The NEW words.'));
    await t.go(`${site}/index.html?x=${x++}${page}`); await until(t, has('The NEW words.'), `${g}: the new version shows by itself`);
  }
  assert.deepEqual(t.wrong.filter(w => !/favicon|404|Failed to load/.test(JSON.stringify(w))), []); console.log('New content: reaches a player who goes straight to a book’s page'); await done(0);
} catch (e) { console.log('FAIL', e.message); await done(1); }
