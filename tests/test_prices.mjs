// node tests/test_prices.mjs   Every item has a price: its own, or what the rules make it worth; artifacts are priceless.
import fs from 'node:fs';
const { itemFacts, worthOf, SCROLL } = await import('../docs/worlds/dnd/items/itemfacts.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const read = f => JSON.parse(fs.readFileSync(new URL(`../docs/worlds/dnd/${f}`, import.meta.url), 'utf8'));
const L = read('rules/lookup.json'), P = read('characters/players.json');
const none = [...L.items.map(x => ({ n: x.n, rarity: x.r, kind: x.k, d: x.d })), ...P.gear, ...L.poisons].filter(o => { const f = itemFacts(o); return !f.gp && !f.price; });
ok(!none.length, `every item has a price: ${none.slice(0, 5).map(o => o.n).join(', ')}`);
const f = o => itemFacts(o);
ok(f({ n: 'Bag of Holding', rarity: 'Uncommon', kind: 'Wondrous Item', d: '' }).gp === 400, 'uncommon is 400 GP');
ok(f({ n: 'Potion of Fire Breath', rarity: 'Uncommon', kind: 'Potion', d: '' }).gp === 200, 'a potion is used up: half');
ok(f({ n: 'Horn of Blasting', rarity: 'Rare', kind: 'Wondrous Item', d: "it can't be used again until the next dawn" }).gp === 4000, 'used again later is not used up');
ok(/^400 GP \(uncommon\), 4,000 GP \(rare\), 40,000 GP \(very rare\)/.test(f({ n: 'Shield, +1, +2 or +3', rarity: 'Uncommon, Rare, Very Rare', kind: 'Armor', d: '' }).price), 'several rarities: each price, cheapest first');
ok(f({ n: 'Dragon Orb', rarity: 'Artifact', kind: 'Wondrous Item', d: '' }).price === 'Priceless (an artifact)', 'artifacts are priceless');
ok(f({ n: 'Spell Scroll (3rd level)', rarity: 'Uncommon', kind: 'Scroll', d: '' }).gp === 300 && SCROLL[9] === 100000, 'a scroll is twice what scribing it costs');
ok(f({ n: 'Rope', gp: 1 }).gp === 1 && worthOf({ n: 'Odd key', worth: 'none' }, 'key', ['Mundane'], false).price.startsWith('No market value'), 'own prices stay; story things have no market value');
console.log(bad ? `${bad} failed` : 'ok: every item has a price'); process.exit(bad ? 1 : 0);
