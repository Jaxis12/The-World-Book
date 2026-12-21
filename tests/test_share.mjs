// node tests/test_share.mjs  -- character codes: what goes in comes out, and broken codes are refused.
import { file } from '../docs/js/shared/world.js';
import { readFileSync } from 'node:fs';
import { Rules, blank, tidy } from '../docs/worlds/dnd/characters/rules.js';
import { encode, decode } from '../docs/worlds/dnd/characters/share.js';

const load = n => JSON.parse(readFileSync(file(n)));
const R = new Rules(load('players'), load('spells'));
let fail = 0, longest = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
// the order things were stored in doesn't matter
const sorted = o => (Array.isArray(o) ? o.map(sorted) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sorted(o[k])])) : o);
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const site = 'https://jaxis12.github.io/The-World-Book/#/players/open/';

for (const [i, c] of R.classes.entries()) for (const L of [1, 5, 20]) {
  const ch = blank(`t${i}`);
  Object.assign(ch, { name: 'Zoë “Ash” O’Neill', level: L, cls: c.slug, background: R.backgrounds[i * 4].slug, species: R.species[i % 9].slug });
  ch.details = { story: 'Born in a storm. '.repeat(40), player: 'Sam' }; ch.look = { hair: 'red braid', mini: 'knight' };
  ch.gear.bought = [['Rope', 2]]; ch.gear.found = [['Moon key', 1]]; ch.adj = { ac: 1 };
  if (i % 2) ch.hp = { mode: 'rolled', rolls: Object.fromEntries(Array.from({ length: 19 }, (_, i) => [i + 2, 3 + (i % 4)])) };
  const s = R.autofill(ch), want = tidy(ch, ch.id);
  const code = await encode(ch, s.choices), got = tidy(await decode(code), ch.id);
  ok(same(got, want), `${c.slug} ${L} changed on the way: ${JSON.stringify(got)} ${JSON.stringify(want)}`);
  ok(same(R.resolve(got), R.resolve(want)), `${c.slug} ${L} sheet differs`);
  ok(same(tidy(await decode(` see ${site}${code.slice(0, 50)}\n${code.slice(50)} `), ch.id), want), 'a pasted link with a line break');
  longest = Math.max(longest, code.length);
  for (const bad of [code.slice(0, -30), code.slice(0, 60), 'hello', 'WB1-', 'WB1-AAAA']) { let e = ''; try { await decode(bad); } catch (x) { e = x.message; } ok(/code/.test(e), `broken code accepted: ${bad.slice(0, 20)}`); }
}
console.log(fail ? `${fail} failed` : `ok: 36 characters through a code and back, longest code ${longest} characters`);
process.exit(fail ? 1 : 0);
