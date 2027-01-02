// Opens every page of the site and says what's wrong: errors, files that don't arrive, empty pages, and pages wider than a phone.
//   node tools/site/pages.mjs                      the copy on this computer, signed out
//   node tools/site/pages.mjs --live               the real site: first waits until it has the same files as docs/ (after a push)
//   node tools/site/pages.mjs --save before        also keeps what every page says; after a change, --against before shows which pages differ
//   node tools/site/pages.mjs --server http://127.0.0.1:8787 --code testmaster99    signed in, on the test server (node cloud/test_cloud.mjs --keep)
//        --port 8124 serves the site there instead of on 8123, when another agent is using that one (the test server must allow it: its SITES)
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { browser, serve } from './browser.mjs';
import { RACKS } from '../../docs/worlds/dnd/library/racks.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), DOCS = path.join(ROOT, 'docs'), KEEP = path.join(ROOT, 'tests', 'out', 'pages'), LIVE = 'https://jaxis12.github.io/The-World-Book/', TABS = 6;
const arg = n => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? null : process.argv[i + 1] || ''; }, live = process.argv.includes('--live'), server = arg('server'), code = arg('code');
if (server && !/^http:\/\/(127\.0\.0\.1|localhost):/.test(server)) { console.error('Signing in is only for the test server on this computer.'); process.exit(1); }
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])), wait = ms => new Promise(r => setTimeout(r, ms)), hash = b => crypto.createHash('sha256').update(b).digest('hex'), plain = b => (b.includes(0) ? b : Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n')));

if (live) {
  const fresh = new Set(execFileSync('git', ['ls-files', '--others', '-z', '.'], { cwd: DOCS, encoding: 'utf8' }).split('\0')); let left = walk(DOCS).map(f => path.relative(DOCS, f).replace(/\\/g, '/')).filter(f => !fresh.has(f)); if (fresh.size > 1) console.log(`Not published, so not looked for: ${[...fresh].filter(Boolean).slice(0, 8).join(', ')}`); const all = left.length, until = Date.now() + 8 * 60_000;
  while (left.length) {
    const still = []; let next = 0; const list = left; await Promise.all(Array.from({ length: 12 }, async () => { while (next < list.length) { const f = list[next++]; try { const r = await fetch(`${LIVE}${f}?${Date.now()}`); if (!r.ok || hash(plain(Buffer.from(await r.arrayBuffer()))) !== hash(plain(fs.readFileSync(path.join(DOCS, f))))) still.push(f); } catch { still.push(f); } } }));
    left = still; if (!left.length) break; if (Date.now() > until) { console.log(`FAILED: ${left.length} of ${all} files on the real site aren't the ones in docs/: ${left.slice(0, 8).join(', ')}`); process.exit(1); } await wait(10_000);
  }
  console.log(`The real site has all ${all} files.`);
}
const slugs = JSON.parse(fs.readFileSync(path.join(DOCS, 'worlds/dnd/monsters/creatures.json'), 'utf8')), names = (Array.isArray(slugs) ? slugs : slugs.creatures || Object.values(slugs)).map(c => c.slug), PAGES = [...fs.readFileSync(path.join(DOCS, 'worlds/dnd/pages.js'), 'utf8').split('const PAGES = {')[1].split('\n};')[0].matchAll(/^ {2}(\w+):/gm)].map(m => m[1]);
if (names.length < 100 || PAGES.length < 10 || names.some(n => !n)) { console.error('Couldn’t read the list of pages.'); process.exit(1); }
const list = ['', ...PAGES, 'themes', 'story/campaigns', 'story/templates', 'story/journal', 'story/party', 'mine/notes', 'players/heroes', 'players/content', 'players/legends', 'library?q=fire', ...RACKS.keys().map(r => `library/${r}`), 'library/evocation-3/fireball', 'library/feat-general-battle', 'library/feat-epic-boon', ...names.map(n => `m/${n}`)].map(a => `#/${a}`), few = list.length - names.length;

const here = live ? { url: LIVE, stop() {} } : await serve(DOCS, server ? Number(arg('port')) || 8123 : 0), b = await browser(), said = {}, wrong = [], began = Date.now(); let next = 0;
try {
  const first = await b.tab(); await first.go(here.url);
  if (server) { await first.run(`localStorage.setItem('worldbook.cloudurl', ${JSON.stringify(server)})`); await first.go(`${here.url}?signin`); await first.run(`const w = await import('${here.url}worlds/dnd/pages.js'); await w.signIn(${JSON.stringify(code)})`); }
  await Promise.all(Array.from({ length: TABS }, async (_, i) => {
    const t = i ? await b.tab() : first; t.wrong.length = 0; await t.size(1200, 900); await t.go(`${here.url}#/credits`);
    while (next < list.length) {
      const n = next++, at = list[n]; t.wrong.length = 0;
      const got = await t.run(`location.hash = ${JSON.stringify(at)}; const v = document.querySelector('#view'); let was = null, same = 0; for (let i = 0; i < 120 && same < ${n < few ? 6 : 2}; i++) { await new Promise(r => setTimeout(r, 60)); const now = v.innerText; same = now === was && !v.querySelector('.loading') ? same + 1 : 0; was = now; } return { text: was, stuck: !!v.querySelector('.loading'), error: v.querySelector('.error')?.innerText || '' }`);
      said[at] = got.text.replace(/\s+/g, ' ').trim(); const say = m => wrong.push(`${at}: ${m}`);
      if (got.stuck) say('still loading after 7 seconds'); if (got.error) say(got.error); if (said[at].length < 20) say('empty'); if (/Page not found/.test(got.text)) say('page not found'); for (const w of new Set(t.wrong)) say(w);
      if (n < few) { await t.size(375, 800); await wait(120); const w = await t.run('return document.documentElement.scrollWidth'); if (w > 376) say(`${w} wide on a phone of 375`); await t.size(1200, 900); }
    }
  }));
} finally { await b.stop(); here.stop(); }
const still = s => s.replace(/\b[a-z0-9]{10}\b|\d{4}-\d{4}/g, '…');      // codes and ids that are new every time
if (arg('save')) { fs.mkdirSync(KEEP, { recursive: true }); fs.writeFileSync(path.join(KEEP, `${arg('save')}.json`), JSON.stringify(said)); }
if (arg('against')) {
  const old = JSON.parse(fs.readFileSync(path.join(KEEP, `${arg('against')}.json`), 'utf8')), diff = [...new Set([...Object.keys(old), ...list])].filter(k => still(old[k] || '') !== still(said[k] || ''));
  for (const k of diff.slice(0, 25)) { const a = still(old[k] || ''), c = still(said[k] || ''); let i = 0; while (i < a.length && a[i] === c[i]) i++; console.log(`${k}\n  was: ${a.slice(Math.max(0, i - 25), i + 70) || '(no such page)'}\n  now: ${c.slice(Math.max(0, i - 25), i + 70) || '(no such page)'}`); } console.log(`${diff.length} pages say something else than before.`);
}
for (const w of wrong.slice(0, 40)) console.log('WRONG', w);
console.log(`${list.length} pages opened (${names.length} creatures), ${wrong.length} things wrong. ${((Date.now() - began) / 1000).toFixed()} seconds.`); process.exit(wrong.length ? 1 : 0);
