// node tests/test_share.mjs [qr-folder]  -- character codes: what goes in comes out, and broken codes are refused.
// With a folder, also writes QR codes there as text files (1 dark, 0 light) for checking with a QR reader.
import { readFileSync, writeFileSync } from 'node:fs';
import { Rules, blank, tidy } from '../docs/js/rules.js';
import { encode, decode, qr } from '../docs/js/share.js';

const load = n => JSON.parse(readFileSync(new URL(`../docs/data/${n}.json`, import.meta.url)));
const R = new Rules(load('players'), load('spells'));
let fail = 0, longest = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
// the order things were stored in doesn't matter
const sorted = o => (Array.isArray(o) ? o.map(sorted) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sorted(o[k])])) : o);
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const out = process.argv[2], site = 'https://jaxis12.github.io/The-World-Book/#/players/open/';

for (const [i, c] of R.classes.entries()) for (const L of [1, 5]) {
  const ch = blank(`t${i}`);
  Object.assign(ch, { name: 'Zoë “Ash” O’Neill', level: L, cls: c.slug, background: R.backgrounds[i * 4].slug, species: R.species[i % 9].slug });
  ch.details = { story: 'Born in a storm. '.repeat(40), player: 'Sam' }; ch.look = { hair: 'red braid', mini: 'knight' };
  ch.gear.bought = [['Rope', 2]]; ch.gear.found = [['Moon key', 1]]; ch.adj = { ac: 1 };
  if (i % 2) ch.hp = { mode: 'rolled', rolls: { 2: 3, 3: 4, 4: 5, 5: 6 } };
  const s = R.autofill(ch), want = tidy(ch, ch.id);
  const code = await encode(ch, s.choices), got = tidy(await decode(code), ch.id);
  ok(same(got, want), `${c.slug} ${L} changed on the way: ${JSON.stringify(got)} ${JSON.stringify(want)}`);
  ok(same(R.resolve(got), R.resolve(want)), `${c.slug} ${L} sheet differs`);
  ok(same(tidy(await decode(` see ${site}${code.slice(0, 50)}\n${code.slice(50)} `), ch.id), want), 'a pasted link with a line break');
  const short = site + await encode(ch, s.choices, { short: true });
  longest = Math.max(longest, short.length);
  const m = qr(short);
  if (out) writeFileSync(`${out}/${c.slug}${L}.txt`, `${short}\n${m.map(r => r.map(Number).join('')).join('\n')}`);
  for (const bad of [code.slice(0, -30), code.slice(0, 60), 'hello', 'WB1-', 'WB1-AAAA']) { let e = ''; try { await decode(bad); } catch (x) { e = x.message; } ok(/code/.test(e), `broken code accepted: ${bad.slice(0, 20)}`); }
}
console.log(fail ? `${fail} failed` : `ok: 24 characters through a code and back, longest QR link ${longest} characters`);
process.exit(fail ? 1 : 0);
