// node tests/test_systems.mjs   The systems guide (systems/*.md) is true and complete: every file and function it names exists, and every code file of the site is in it.
// A world that isn't committed yet is still being built, so what's off there is only mentioned, not failed.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = p => path.relative(ROOT, p).replace(/\\/g, '/'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let fail = 0, names = 0; const paths = new Set(), notes = [];
const git = spawnSync('git', ['ls-files', 'docs/js', 'docs/worlds'], { cwd: ROOT, encoding: 'utf8' }), kept = new Set((git.stdout || '').split(/\r?\n/).filter(Boolean));
const worldOf = p => /^docs\/worlds\/([a-z0-9]+)\//.exec(p)?.[1], building = p => { const w = worldOf(p); return !!w && kept.size > 0 && ![...kept].some(k => k.startsWith(`docs/worlds/${w}/`)); };
const bad = (m, p = '') => { if (building(p)) notes.push(m); else { fail++; console.log('FAIL', m); } };

// 1. what the guide names is there. personal/ is only on the owner's computer, and <id> or * stands for something else.
const chapters = fs.readdirSync(path.join(ROOT, 'systems')).filter(f => f.endsWith('.md'));
const REAL = /^(?:docs|tests|tools|cloud|systems|\.claude)\/[^\s<>*{}#?]+$/;
for (const f of chapters) read(`systems/${f}`).split(/\r?\n/).forEach((line, i) => {
  const where = `systems/${f}:${i + 1}`;
  for (const [, p] of line.matchAll(/`([^`]+)`/g)) if (REAL.test(p)) { paths.add(p); if (!fs.existsSync(path.join(ROOT, p))) bad(`${where} names ${p}, which isn't there`, p); }
  // `file` (`one`, `two`): each name has to be somewhere in that file
  for (const [, p, list] of line.matchAll(/`([^`]+\.(?:m?js|py|css))` \(((?:`[^`]+`(?:, | and )?)+)\)/g)) {
    if (!REAL.test(p) || !fs.existsSync(path.join(ROOT, p))) continue;
    const text = read(p); for (const [, n] of list.matchAll(/`([^`]+)`/g)) { names++; if (!text.includes(n.replace(/\(.*\)$/, '').split('.').pop())) bad(`${where}: ${p} has no ${n}`, p); }
  }
});
// 2. links between the chapters
for (const f of chapters) for (const [, to] of read(`systems/${f}`).matchAll(/\]\((?!https?:)([^)#]+)(?:#[^)]*)?\)/g)) if (!fs.existsSync(path.join(ROOT, 'systems', to))) bad(`systems/${f} links to ${to}, which isn't there`);
const slug = h => h.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-'), heads = f => new Set([...read(`systems/${f}`).matchAll(/^#+ (.+)$/gm)].map(m => slug(m[1])));
for (const f of chapters) for (const [, to, a] of read(`systems/${f}`).matchAll(/\]\((?!https?:)([^)#]*)#([^)]+)\)/g)) if (!heads(to || f).has(a)) bad(`systems/${f} links to the heading #${a}${to ? ` in ${to}` : ''}, which isn't there`);
// 3. every system has its example tutorial (the owner's rule), or says why it has none of its own. Only the pages that help you choose don't need one.
const CHOOSING = /^(Which one to take|The builders side by side|Planning a builder|Carrying the storyboard)/;
for (const f of chapters.filter(f => !['README.md', 'ideas.md'].includes(f))) for (const s of read(`systems/${f}`).split(/^(?=## )/m).slice(1)) { const h = s.split(/\r?\n/)[0].slice(3); if (!CHOOSING.test(h) && !s.includes('**Example tutorial:**')) bad(`systems/${f}: "${h}" has no example tutorial (how: systems/README.md, "Keeping it up to date")`); }
// 4. every code file of the site is in a chapter
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const p of ['js', 'worlds'].flatMap(d => walk(path.join(ROOT, 'docs', d))).map(at).filter(p => p.endsWith('.js'))) if (!paths.has(p)) {
  const m = `${p} isn't in the systems guide. Add it to an entry in systems/ (how: systems/README.md, "Keeping it up to date")`; if (kept.has(p) || !kept.size) bad(m); else notes.push(m);
}
// 5. every World Book has its own list of problems to correct (the owner's rule). personal/ is only on the owner's computer
const books = path.join(ROOT, 'personal/books'); if (fs.existsSync(books)) for (const e of fs.readdirSync(books, { withFileTypes: true })) if (e.isDirectory() && !fs.existsSync(path.join(books, e.name, 'FIX-FIRST.md'))) bad(`personal/books/${e.name}/ has no FIX-FIRST.md: copy .claude/skills/new-world-book/FIX-FIRST.md`);
for (const n of notes) console.log('note (not committed yet, so not counted):', n);
console.log(fail ? `${fail} wrong` : `ok: ${chapters.length} chapters, ${paths.size} files and ${names} functions named, all there${notes.length ? `, ${notes.length} notes` : ''}`); process.exit(fail ? 1 : 0);
