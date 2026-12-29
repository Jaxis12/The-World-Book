// node tests/test_blocks.mjs   Building blocks: text to bubbles and back, nothing lost, and nothing shown to players that isn't marked for them.
import { readFileSync, readdirSync } from 'node:fs';
globalThis.location ??= { hostname: 'example.test', hash: '' }; const kept = {}; globalThis.localStorage ??= { getItem: k => kept[k] ?? null, setItem(k, v) { kept[k] = String(v); }, removeItem(k) { delete kept[k]; } }; globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} }, setAttribute() {}, append() {}, dataset: {} }), body: { append() {} }, head: { append() {} }, querySelector: () => null, documentElement: { dataset: {} } };
const { parse, fit, build, write, creature } = await import('../docs/js/story/blocks.js'), { Book } = await import('../docs/js/shared/saved.js'), { Story } = await import('../docs/js/story/storycore.js'), { viewFor } = await import('../docs/js/shared/savedrules.js'), { statsOf, folkOf, folkRow, statOf } = await import('../docs/js/story/folk.js');
let fail = 0; const ok = (v, m) => { if (!v) { fail++; console.log('FAIL', m); } };
const raw = JSON.parse(readFileSync('docs/worlds/dnd/monsters/creatures.json', 'utf8')), list = Array.isArray(raw) ? raw : raw.creatures, DB = { list, bySlug: Object.fromEntries(list.map(c => [c.slug, c])), was: {} };
const T = `# The Crooked Kettle (place)
Tags: inn, harbour
Also called: the Kettle
Colour: green

Players: A low inn that smells of smoked eel.
Read aloud:
The door sticks. Inside, forty kettles hang from the beams.

One of them is humming.

DM: The cook hides **smugglers' goods** in the humming kettle.
Truth: it's a mimic.
- it only eats copper

Fight: Kettle trouble
- 1 x Mimic
- 2 Wolves
- Dockhand x 3 (HP 12, AC 11, CR 1/8)
- 1 x Old Snag (use Commoner, HP 20)
Note: It gives up at half.

Items:
- Lantern of Low Tide (rare) | behind the bar | Shows what the tide took.
- 10 gp in copper

Shop: Kettle counter
- Smoked eel | 3 cp
- Rope | 1 gp | 4
- Fine cloak | 1 gp 5 sp | 2

Ties:
- pays off > Marrow Teague
- [[The Harbour Watch]]: hides from
- fears > Nobody Here

Checklist: Before the session
- [ ] Pick the drowned sailor's name

Map: Ground floor | 20 x 12 | 5 feet | building
- 1 Taproom | 1,1 8x6
- 2 Cellar | 11,1 6x5 round
- 1 > 2 secret
- table 2,2 2x1
Note: Dim light.

## Marrow Teague (NPC)
Players: Tall, stooped, always polishing a spoon.
Wants: to be left alone.
How to play: counts every sentence on their fingers.

### Marrow's debt [quest]
DM: Owed to the watch.
`;
const P = parse(T), [inn, man, debt] = P.bubbles, F = fit(P, DB, new Map([['the harbour watch', 'watch1']]));
ok(P.bubbles.length === 3 && inn.type === 'place' && man.type === 'person' && debt.type === 'quest' && man.up === inn.id && debt.up === man.id, 'bubbles, kinds and what sits in what');
ok(inn.text === 'A low inn that smells of smoked eel.' && /humming\.$/.test(inn.read) && inn.read.includes('\n\n') && inn.color === 'green' && inn.aka === 'the Kettle' && inn.tags.length === 2, 'the texts and facts of a bubble');
ok(inn.secret.includes('**Truth:** it') && inn.secret.includes('- it only eats copper') && man.secret === '**Wants:** to be left alone.\n**How to play:** counts every sentence on their fingers.' && !man.text.includes('Wants'), 'what the DM alone needs stays with the DM, also right after the text for players');
const foes = F.bubbles[0].fights[0].foes; ok(foes[0].ref === 'mimic' && foes[1].ref === 'wolf' && foes[1].n === 2 && foes[2].hp === 12 && foes[2].cr === '1/8' && !foes[2].ref && foes[3].ref === 'commoner' && foes[3].name === 'Old Snag' && F.bubbles[0].fights[0].note === 'It gives up at half.', 'monsters find their stat block, in the plural too');
ok(F.items[0].rarity === 'rare' && F.items[0].how === 'behind the bar' && F.items[1].name === '10 gp in copper' && F.bubbles[0].shop.stock[0].gp === 0.03 && F.bubbles[0].shop.stock[1].n === 4 && F.bubbles[0].shop.stock[2].gp === 1.5, 'items and a shop');
ok(F.strings.length === 1 && F.strings[0].b === man.id && F.out.length === 1 && F.out[0].b === 'watch1' && F.notes.some(n => n.includes('Nobody Here')), 'strings, also to bubbles that are there already, and a word about the one that leads nowhere');
ok(F.maps[0].areas.length === 2 && F.maps[0].areas[1].shape === 'round' && F.maps[0].paths[0].kind === 'secret' && F.maps[0].things[0].w === 2 && F.maps[0].note === 'Dim light.' && F.pins[0].items[0].startsWith('Pick'), 'a map and a checklist');
ok(creature(DB, 'Dire Wolves')?.slug === 'dire-wolf' && creature(DB, 'gonzo') === null, 'creatures by name');
ok(parse('Just some notes about a bog.\nIt is wet.').bubbles[0].secret === 'It is wet.' && parse('').bubbles.length === 0, 'loose notes are the DM’s'); ok(parse('```\n# A (person)\nHello there: friend\n```').bubbles[0].type === 'person', 'an answer from an AI in a code box');
ok(parse(`# A\nDM: ${'x'.repeat(20500)}`).notes.length === 1, 'it says when something is too long');
const evil = fit(parse('# <img src=x onerror=1> (place)\nPlayers: <script>\nFight: a\n- 99999999 x <b>\nMap: m | 9999 x 9999 | a | b\n- 1 a | 1,1 2x2'), DB); ok(evil.bubbles.length === 1, 'odd text doesn’t break it');

// into a campaign, and back out
const B = new Book(0), players = [{ id: 1, name: 'Sam' }], site = { DB, thumb: () => '' }; B.put([{ id: 'camp1', kind: 'g', up: '', see: 'none', d: { name: 'Ours', who: [1] } }, { id: 'watch1', kind: 'b', up: 'camp1', see: 'none', d: { type: 'group', name: 'The Harbour Watch', x: 0, y: 0, r: 0.2 } }], { undo: false });
const S = new Story(B, site, players, 0); S.setCamp('camp1'); const { items, first } = build(F, 'camp1', '', [...S.by.values()].map(b => b.d)), before = B.map.size; B.put(items); S.refresh();
const at = S.by.get(first); ok(at.d.name === 'The Crooked Kettle' && at.up === 'camp1' || S.by.get(first).up === '', 'it’s on the front of the open campaign'); ok(S.by.size === 4 && S.strings.length === 2 && at.d.loot.length === 2 && at.d.shop.stock.length === 3 && S.pins.get(first).length === 2, 'everything came along');
const w = S.by.get('watch1').d; ok(Math.hypot(w.x - at.d.x, w.y - at.d.y) > w.r + at.d.r, 'it doesn’t lie on what was there'); ok(!viewFor(B.map.values(), 1).some(x => items.some(i => i.id === x.id)), 'players see none of it');
const t1 = write(S, first), again = fit(parse(t1), DB, new Map([['the harbour watch', 'watch1']])), bare = f => JSON.stringify({ b: f.bubbles.map(({ id, up, ...x }) => x), s: f.strings.length + f.out.length, i: f.items.map(({ where, ...x }) => x), m: f.maps.map(({ up, ...x }) => x), p: f.pins.map(({ up, ...x }) => x) });
if (bare(again) !== bare({ ...F, strings: F.strings })) { console.log(bare(again)); console.log(bare(F)); } ok(bare(again) === bare(F), 'copied out and pasted back, it’s the same');
const inside = build(F, 'camp1', first, (S.kids.get(first) || []).map(b => b.d)); B.put(inside.items); S.refresh(); ok(S.by.get(inside.first).up === first && Math.hypot(S.by.get(inside.first).d.x, S.by.get(inside.first).d.y) < 1, 'and it fits inside another bubble'); B.undo(); S.refresh(); ok(S.by.size === 4, 'one Undo takes it all back'); B.undo(); ok([...B.map.values()].filter(x => !x.gone).length === before, 'twice, and it never happened');

// everything on a board comes along too, and who's in a place shows with their stats
{
  const T2 = `# Shop (place)\nPlayers: A shop.\nDM: [[Old Tam]] owes money.\n\nPin: monster | Wolf | Under the floor // it growls\n\nPin: link | Prices | https://example.com/a\n\nPin: bubble | Keeper\n\nPin: spell | light\n\nPin: picture | Sketch | abcdefgh | 40 x 30 | By the door\n- 25%,40% | till | Keeper\n- 10%,5.5% | trap |  | hidden\nNote: Look closely.\n\n## Keeper (person)\nPlayers: Round and loud.\nWho: runs the shop.\nStats: Commoner (nervous)\n\n## Guards (group)\n\n### Big Ann (person)\nStats: Guard, half asleep\n\n# Old Tam (person)\nStats: none needed`;
  const F2 = fit(parse(T2), DB); ok(!F2.notes.length && F2.pins.length === 5 && F2.pins[0].text === 'Under the floor\nit growls' && F2.pins[4].marks.length === 2 && F2.pins[4].dm === 'Look closely.', `pins are read: ${F2.notes}`); const B2 = new Book(0); B2.put(build(F2, '', '').items); const S2 = new Story(B2, site, [{ id: 1, name: 'Sam' }], 0); S2.setCamp('');
  const by = n => [...S2.by.values()].find(b => b.d.name === n), shop = by('Shop'), t = write(S2, shop.id), pics = S2.pins.get(shop.id).find(p => p.d.t === 'picture').d; ok(pics.pic === 'abcdefgh' && pics.marks[0].to === by('Keeper').id && pics.marks[1].hid, 'a picture keeps its places'); ok(S2.pins.get(shop.id).find(p => p.d.t === 'bubble').d.to === by('Keeper').id, 'a pinned bubble too');
  const F3 = fit(parse(t), DB), say = f => JSON.stringify(f.pins.map(({ up, ...x }) => x)); ok(say(F3) === say(F2) && F3.bubbles.length === 4, `the whole board comes back out: ${t}`);
  { const l = [{ slug: 'mage', name: 'Mage' }, { slug: 'x-mage', name: 'Mage (2014)' }], D = { list: l, bySlug: Object.fromEntries(l.map(c => [c.slug, c])) }; ok(statsOf(D, '**Stats:** Mage (2014), friendly.') === 'x-mage' && statsOf(D, '**Stats:** mage (weak)') === 'mage' && statsOf({ list: l.slice(0, 1), bySlug: { mage: l[0] } }, '**Stats:** Mage (2014)') === 'mage', 'an older version by its year'); }
  const { here, named } = folkOf(S2, shop.id), names = l => l.map(b => b.d.name).join(); ok(names(here) === 'Keeper,Big Ann' && names(named) === 'Old Tam', `who is in it: ${names(here)} / ${names(named)}`); ok(statOf(S2, here[0]) === 'commoner' && statOf(S2, here[1]) === 'guard' && statOf(S2, named[0]) === '', 'their stat blocks');
  const row = folkRow(S2, shop.id, () => '#000'); ok(/People here/.test(row) && /data-stat="commoner"/.test(row) && /<b>HP<\/b> \d/.test(row), 'the DM sees stats'); for (const id of B2.map.keys()) B2.put({ id, see: 'all' }); const sam = new Story(B2, site, [{ id: 1, name: 'Sam' }], 1), mine = folkRow(sam, shop.id, () => '#000'); ok(/Keeper/.test(mine) && !/data-stat|runs the shop|Commoner|Old Tam/.test(mine), `a player sees names only: ${mine}`);
}

// the ready-made pieces on the site
const dir = 'docs/worlds/dnd/blocks', index = JSON.parse(readFileSync(`${dir}/index.json`, 'utf8')); for (const x of index) { const f = fit(parse(readFileSync(`${dir}/${x.file}`, 'utf8')), DB); ok(f.bubbles.length && x.name && x.group && x.blurb, `${x.file} has bubbles`); if (f.notes.length) ok(false, `${x.file}: ${f.notes.join(' ')}`); const used = new Set(f.bubbles.map(b => b.name.toLowerCase())); for (const b of f.bubbles) { for (const [, n] of `${b.text} ${b.secret} ${b.read}`.matchAll(/\[\[([^\]]+)\]\]/g)) ok(used.has(n.toLowerCase()) || creature(DB, n), `${x.file}: [[${n}]] leads nowhere`); ok(b.text && b.secret, `${x.file}: ${b.name} has text for players and for the DM`); } for (const m of f.maps) for (const a of m.areas) ok(a.x + a.w <= m.w && a.y + a.h <= m.h && !m.areas.some(o => o !== a && a.x < o.x + o.w && o.x < a.x + a.w && a.y < o.y + o.h && o.y < a.y + a.h), `${x.file}: map area ${a.n} ${a.name} doesn’t fit`); for (const m of f.maps) for (const p of m.paths) ok(m.areas.some(a => a.n === p.a) && m.areas.some(a => a.n === p.b), `${x.file}: map path ${p.a} to ${p.b}`); }
ok(readdirSync(dir).filter(f => f.endsWith('.txt') && f !== 'format.txt').length === index.length, 'every piece is in the list'); const ex = parse(readFileSync(`${dir}/format.txt`, 'utf8').split('EXAMPLE')[1] || ''); ok(ex.bubbles.length >= 2 && !ex.notes.length, 'the example in the format works');
console.log(fail ? `${fail} failed` : 'ok: building blocks go in, come out the same, and stay with the DM'); process.exit(fail ? 1 : 0);
