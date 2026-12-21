// node tests/test_layout.mjs   Everything is in its place: every link between files leads somewhere, every world has its data, and shared code doesn't lean on one world more than it already does.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const DOCS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs'), at = p => path.relative(DOCS, p).replace(/\\/g, '/'); let fail = 0; const bad = m => { fail++; console.log('FAIL', m); };
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])), code = ['js', 'worlds'].flatMap(d => walk(path.join(DOCS, d))).filter(f => f.endsWith('.js'));

// 1. links between files
const leans = new Set(); let links = 0;
for (const f of code) for (const [, to] of fs.readFileSync(f, 'utf8').matchAll(/(?:\bfrom|\bimport\(|new URL\()\s*'(\.{1,2}\/[^']+)'/g)) {
  const p = path.join(path.dirname(f), to); links++; if (!fs.existsSync(p)) bad(`${at(f)} asks for ${to}, which isn't there`);
  const world = /^worlds\/([^/]+)\//, a = world.exec(at(f))?.[1], b = world.exec(at(p))?.[1]; if (a && b && a !== b) bad(`${at(f)} (world ${a}) uses ${at(p)} (world ${b}). Put what both need in js/`); if (!a && b && at(f) !== 'js/shelf/books.js' && at(f) !== 'js/shared/world.js') leans.add(`${at(f)} > ${at(p)}`);
}
// 2. every world: its data is there, and nothing lies around that no one points at
const worlds = fs.readdirSync(path.join(DOCS, 'worlds'), { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('_')).map(e => e.name);
for (const w of worlds) {
  const dir = path.join(DOCS, 'worlds', w), { world, DATA, file } = await import(pathToFileURL(path.join(dir, 'world.js'))); if (world.id !== w) bad(`${w}/world.js says its id is ${world.id}`);
  for (const n of Object.keys(DATA)) { const p = fileURLToPath(file(n)); if (!fs.existsSync(p)) bad(`${w}: ${DATA[n]} is missing`); else try { JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { bad(`${w}: ${DATA[n]} can't be read: ${e.message}`); } }
  const known = new Set(Object.values(DATA)); for (const p of walk(dir)) if (p.endsWith('.json') && !known.has(path.relative(dir, p).replace(/\\/g, '/'))) bad(`${at(p)} isn't in ${w}/world.js`);
}
// 3. shared code that still knows about D&D. The list may get shorter, never longer: a second world needs these cut first.
const KNOWN = new Set(fs.readFileSync(new URL('./layout-known.txt', import.meta.url), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#')));
if (process.argv.includes('--list')) { console.log([...leans].sort().join('\n')); process.exit(0); }
for (const l of leans) if (!KNOWN.has(l)) bad(`new link from shared code into a world: ${l}. Move the shared part to js/, or pass it in.`);
for (const l of KNOWN) if (!leans.has(l)) bad(`no longer needed in tests/layout-known.txt, take it out: ${l}`);
console.log(fail ? `${fail} wrong` : `ok: ${code.length} files, ${links} links, ${worlds.length} world, ${leans.size} links left from shared code into it`); process.exit(fail ? 1 : 0);
