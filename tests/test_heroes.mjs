// The example heroes: one per class, complete and legal at every level. node tests/test_heroes.mjs [pack.json …] also checks the heroes in those packs.
import { file } from '../docs/js/shared/world.js';
import { readFileSync } from 'node:fs';
const kept = {}; globalThis.location ??= { hostname: 'example.test', hash: '' }; globalThis.localStorage ??= { getItem: k => kept[k] ?? null, setItem(k, v) { kept[k] = String(v); }, removeItem(k) { delete kept[k]; } }; globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.dispatchEvent ??= () => {}; globalThis.setInterval = () => 0;
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} }, setAttribute() {}, append() {}, dataset: {}, remove() {} }), body: { append() {} }, head: { append() {} }, querySelector: () => null, documentElement: { dataset: {} } };
const { Rules, ABIL } = await import('../docs/worlds/dnd/characters/rules.js'), { tidyPack, withoutRepeats } = await import('../docs/worlds/dnd/characters/packs.js'), { heroAt, gains } = await import('../docs/worlds/dnd/characters/heroes.js'), { sheetBody } = await import('../docs/worlds/dnd/characters/fellow.js');
const { STEPS } = await import('../docs/worlds/dnd/characters/builder.js');
const load = n => JSON.parse(readFileSync(file(n))), D = load('players'), SP = load('spells'), art = load('art');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const files = process.argv.slice(2), R = new Rules(D, SP, withoutRepeats(files.map(f => tidyPack(JSON.parse(readFileSync(f)), D, SP)))), all = [...load('heroes'), ...R.heroes];
for (const c of R.classes) ok(all.filter(h => h.cls === c.slug).length === 1, `${c.slug} has one hero`);
ok(new Set(all.map(h => h.name)).size === all.length, 'every hero has their own name');
for (const h of all) {
  const say = m => `${h.name} (${h.cls}): ${m}`, sp = R.sp.get(h.species); if (!R.cls.has(h.cls)) { ok(false, say('no such class')); continue; }
  ok(R.sub.get(h.subclass)?.cls === h.cls, say('the subclass exists')); ok(sp && (!sp.lineage || sp.lineage.options.some(o => o.n === h.lineage)) && sp.sizes.includes(h.size), say('species, lineage and size'));
  ok(R.bg.get(h.background)?.abil?.includes(h.boost?.[0]) && R.bg.get(h.background).abil.includes(h.boost[1]), say('the background raises those abilities')); ok(!h.mini || (art.art || art)[h.mini], say(`there's art for ${h.mini}`));
  for (const k of ['hook', 'how', 'turn', 'looks', 'personality', 'ideal', 'flaw', 'story', 'pronouns']) ok(h[k]?.length > 5, say(`has ${k}`));
  for (const n of (h.spells || []).flat()) ok(R.spell.has(n), say(`the spell ${n} exists`));
  let last = null;
  for (let n = 1; n <= 20; n++) {
    const ch = heroAt(R, h, n), s = R.resolve(ch), left = s.problems.map(p => p.msg); ok(ch.level === n && !left.length, say(`level ${n}: ${left.join('; ')}`));
    for (const c of s.choices) ok(c.optional || c.picked.length === c.n, say(`level ${n}: ${c.label} ${c.picked.length} of ${c.n}`));
    ok(!last || (s.hp > last.hp && ABIL.every(a => s.scores[a] >= last.scores[a]) && s.features.length + s.feats.length >= last.features.length + last.feats.length), say(`level ${n} is never worse than the one before`));
    ok(!last || last.spells.every(x => s.spells.some(y => y.n === x.n)), say(`level ${n} keeps the spells of the level before: ${last?.spells.filter(x => !s.spells.some(y => y.n === x.n)).map(x => x.n)}`));
    ok(gains(R, h, n).length && gains(R, h, n).every(x => x.t && !/undefined|NaN|null/.test(x.t)), say(`level ${n} says what's new`)); if ([1, 5, 11, 20].includes(n)) ok(!/undefined|NaN|\[object/.test(sheetBody(R, { ch }, s)), say(`the sheet at level ${n}`));
    if ([1, 5, 20].includes(n)) for (const [id, draw] of Object.entries(STEPS)) for (const blank of [false, true]) { try { const c = blank ? { ...ch, picks: {}, subclass: '', background: '', species: '' } : ch, r = R.resolve(c); if (!r.steps.some(x => x[0] === id)) continue; const page = draw({ R, ch: c, limit: null }, r); ok(page.length > 100 && !/undefined|NaN|\[object/.test(page.replace(/<[^>]*>/g, '')), say(`the ${id} step at level ${n}`)); } catch (e) { ok(false, say(`the ${id} step at level ${n}: ${e.message}`)); } }
    last = s;
  }
  for (const from of [1, 3, 9]) for (const n of [5, 12, 20]) if (n > from) { const p = R.resolve({ ...heroAt(R, h, from), level: n }).problems; ok(!p.length, say(`taken at ${from} and levelled up to ${n}: ${p.map(x => x.msg).join('; ')}`)); }
  { const e = R.resolve(heroAt(R, h, 8)); ok(Math.max(...(h.want?.abilities?.slice(0, 1) || R.cls.get(h.cls).primary).map(a => e.scores[a])) === 20, say(`the main ability is 20 by level 8 (${JSON.stringify(e.scores)})`)); }
  const s = R.resolve(heroAt(R, h, 20)), main = h.want?.abilities?.slice(0, 1) || R.cls.get(h.cls).primary; ok(Math.max(...main.map(a => s.scores[a])) >= 20, say(`the main ability gets to 20 (${main.map(a => s.scores[a])})`));
  for (const [k, ids] of Object.entries(h.want || {})) { if (k === 'abilities') continue; const c = s.choices.find(x => x.key === k); ok(c, say(`there's no choice called ${k}`)); if (c) for (const i of ids.slice(0, c.n)) ok(c.picked.includes(i) || c.options.some(o => o.id === i), say(`${k}: ${i} isn't one of its options`)); }
}
console.log(fail ? `${fail} failed` : `ok: ${all.length} example heroes, complete at all 20 levels`); process.exit(fail ? 1 : 0);
