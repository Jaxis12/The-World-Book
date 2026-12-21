// node tests/test_browse.mjs  -- what items and feats are filed under, and which feats a character can take.
import { file } from '../docs/js/shared/world.js';
import fs from 'node:fs';
const { itemFacts, featFacts, GROUPS } = await import('../docs/worlds/dnd/items/itemfacts.js'), { Rules, blank } = await import('../docs/worlds/dnd/characters/rules.js');
const read = f => JSON.parse(fs.readFileSync(file(f))), D = read('players'), S = read('spells'), L = read('lookup'); let fail = 0;
const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) { fail++; console.log('FAIL', m, JSON.stringify(a), 'should be', JSON.stringify(b)); } };
const item = n => { const g = D.gear.find(x => x.n === n), i = L.items.find(x => x.n === n), p = L.poisons.find(x => x.n === n); if (!g && !i && !p) throw new Error(`no item ${n}`); return itemFacts(g || (i ? { n, rarity: i.r, attune: i.at, kind: i.k, d: i.d, magic: true } : { ...p, poison: true })); };
for (const [n, g] of Object.entries({ Longsword: 'weapon', Shield: 'shield', Arrows: 'ammo', 'Potion of Healing': 'potion', "Assassin's Blood": 'poison', Rope: 'gear', "Explorer's Pack": 'pack', 'Bag of Holding': 'wondrous', 'Plate Armor': 'armour', Lute: 'instrument', Acid: 'bomb', Backpack: 'container', Wand: 'focus' })) is(item(n).group, g, n);
is(item('Bag of Holding').does.includes('store'), true, 'a bag of holding carries things'); is(item('Boots of Speed').does.includes('move'), true, 'boots of speed'); is(item('Cloak of Protection').does.filter(x => ['ac', 'save'].includes(x)), ['ac', 'save'], 'cloak of protection'); is(item('Flame Tongue').hurts, ['fire'], 'flame tongue');
is(item('Longsword').cat, 'martial', 'a longsword is martial'); is(item('Bag of Holding').rarity, ['Uncommon'], 'one rarity'); is(item('Ammunition, +1, +2 or +3').rarity.sort(), ['Rare', 'Uncommon', 'Very Rare'], 'three rarities'); is(D.gear.every(g => GROUPS[itemFacts(g).group]), true, 'every piece of gear has a kind');
const R = new Rules(D, S), f = n => R.feats.find(x => x.name === n); if (f('Tough') || f('Alert')) is(featFacts(f('Alert')).does.includes('init'), true, 'alert is about initiative');
const ch = { ...blank('t'), cls: 'fighter', level: 3 }; ch.scores.base = { STR: 8, DEX: 15, CON: 13, INT: 12, WIS: 10, CHA: 11 };
is(R.resolve(ch).featCan(f('Alert')), {}, 'an origin feat at level 3'); is(R.resolve(ch).featCan(f('Grappler')), { later: 'From level 4' }, 'grappler comes later'); ch.scores.base.DEX = 12; is(!!R.resolve(ch).featCan(f('Grappler')).no, true, 'grappler needs 13'); const boon = R.feats.find(x => x.type === 'epic-boon'); is(R.resolve({ ...ch, level: 19 }).featCan(boon), {}, 'an epic boon at 19');
is(!!R.resolve({ ...ch, cls: '' }).featCan(f('Alert')).no, true, 'no class yet');
console.log(fail ? `${fail} failed` : 'ok: items and feats are filed where people look for them'); process.exit(fail ? 1 : 0);
