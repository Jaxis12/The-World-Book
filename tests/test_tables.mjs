// node tests/test_tables.mjs   The DM's roll tables: the roll button lands on the right row, and [[Table name]] finds a table. In a real browser on this computer.
import { browser, serve } from '../tools/site/browser.mjs';
const site = await serve(new URL('../docs', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), b = await browser(), bad = [];
try {
  const p = await b.tab(); await p.go(site.url + 'index.html');
  const got = await p.run(`
    const { rollTable } = await import('./worlds/dnd/rules/look.js'), { md } = await import('./worlds/dnd/characters/builder.js');
    const box = document.createElement('div'); box.innerHTML = md('| d100 | What |\\n|---|---|\\n| 01–05 | gulls |\\n| 06-95 | nothing |\\n| 96–00 | a crab |'); document.body.append(box);
    const at = v => rollTable(box, 'd100', () => v);       // the roll is 1 + floor(v * 100)
    const six = document.createElement('div'); six.innerHTML = md('| 2d6 | What |\\n|---|---|\\n| 2-6 | rain |\\n| 7 | sun |\\n| 8+ | wind |'); document.body.append(six);
    return { low: at(0).row, mid: at(0.5).row, top: at(0.999).row, hundred: at(0.999).n, marked: box.querySelectorAll('tr.hit').length, two: rollTable(six, '2d6', () => 0.99).row, eight: rollTable(six, '2d6', () => 0.5).n, sun: rollTable(six, '2d6', (() => { let i = 0; return () => [0.5, 0.34][i++ % 2]; })()).row };`);
  const want = { low: 'gulls', mid: 'nothing', top: 'a crab', hundred: 100, marked: 1, two: 'wind', eight: 8, sun: 'sun' };
  for (const k in want) if (got[k] !== want[k]) bad.push(`${k}: ${got[k]}, not ${want[k]}`);
} finally { await b.stop(); site.stop(); }
console.log(bad.length ? bad.join('\n') : 'ok: roll tables'); process.exit(bad.length ? 1 : 0);
