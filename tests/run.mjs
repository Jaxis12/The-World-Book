// node tests/run.mjs [words]   Runs every test, side by side, and says plainly whether all of them finished and passed.
// With words, only the tests whose name has one of them: node tests/run.mjs kinds fights
// The private tests (personal/books/dnd/test_*.mjs) join in when they're on this computer. A test that says it takes "[part parts]" on its first line is split up, and one that says "[each of: a, b]" runs once for each word.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), only = process.argv.slice(2), PARTS = 8, LIMIT = 300_000, AT_ONCE = Math.max(2, Math.min(10, os.cpus().length - 4)), PYTHON = process.platform === 'win32' ? 'python' : 'python3';
const list = (dir, test) => (fs.existsSync(path.join(ROOT, dir)) ? fs.readdirSync(path.join(ROOT, dir)).filter(test).map(f => `${dir}/${f}`) : []);
const files = [...list('tests', f => /^test_.*\.(mjs|py)$/.test(f)), ...list('cloud', f => /^test_.*\.mjs$/.test(f)), ...['personal', 'personal/books/dnd'].flatMap(d => list(d, f => /^(test|check)_.*\.mjs$/.test(f)))].filter(f => !only.length || only.some(w => f.includes(w)));
const jobs = files.flatMap(f => { const first = fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n', 1)[0], each = first.match(/\[each of: ([^\]]+)\]/)?.[1].split(', '); if (each) return each.map(a => ({ f, args: [a], name: `${f} (${a})`, slow: 2 })); return first.includes('[part parts]') ? Array.from({ length: PARTS }, (_, i) => ({ f, args: [String(i + 1), String(PARTS)], name: `${f} (${i + 1} of ${PARTS})`, slow: 1 })) : [{ f, args: [], name: f, slow: f.endsWith('.py') || f.startsWith('cloud') ? 2 : 0 }]; }).sort((a, b) => b.slow - a.slow);
if (!jobs.length) { console.error('No test has that name.'); process.exit(1); }

const run = job => new Promise(done => {
  const t = Date.now(), p = spawn(job.f.endsWith('.py') ? PYTHON : process.execPath, [job.f, ...job.args], { cwd: ROOT }); let out = '', late = false;
  const clock = setTimeout(() => { late = true; if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F']); else p.kill(); }, LIMIT);      // the whole tree: a test's hidden browser goes too
  p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  const end = code => { clearTimeout(clock); done({ ...job, ok: code === 0 && !late, late, out: out.trim(), s: (Date.now() - t) / 1000 }); }; p.on('error', e => { out += e.message; end(1); }); p.on('close', end);
});
const began = Date.now(), done = []; let next = 0;
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (next < jobs.length) done.push(await run(jobs[next++])); }));

const bad = done.filter(j => !j.ok), slowest = [...done].sort((a, b) => b.s - a.s)[0];
for (const j of bad) console.log(`\nFAILED ${j.name}${j.late ? ` (stopped after ${LIMIT / 1000} seconds, not finished)` : ''}\n${j.out.split('\n').slice(-15).join('\n')}`);
console.log(`${bad.length ? '\n' : ''}${files.length} tests in ${jobs.length} runs: ${done.length - bad.length} passed, ${bad.length} failed. ${((Date.now() - began) / 1000).toFixed()} seconds, the slowest ${slowest.name} with ${slowest.s.toFixed()}.`);
console.log(bad.length ? 'NOT all good.' : `ALL GOOD${only.length ? ' (only the ones asked for)' : fs.existsSync(path.join(ROOT, 'personal')) ? '' : ' (without the private tests, which aren’t on this computer)'}.`); process.exit(bad.length ? 1 : 0);
