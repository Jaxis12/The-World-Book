// The little pictures of items: every picture that can be asked for is in the file, every item of the book gets a fitting one, and the makers are named.
import fs from 'node:fs'; import { artOf, itemArt, ALL } from '../docs/worlds/dnd/items/itemart.js';
let bad = 0; const ok = (t, what, more = '') => { console.log(`${t ? 'ok   ' : 'FAIL '}${what}${t ? '' : ` ${more}`}`); if (!t) bad++; };
const svg = fs.readFileSync(new URL('../docs/worlds/dnd/items/itemart.svg', import.meta.url), 'utf8'), have = new Set([...svg.matchAll(/<symbol id="([^"]+)"/g)].map(m => m[1]));
const gone = ALL.filter(i => !have.has(i)), spare = [...have].filter(i => !ALL.includes(i)); ok(!gone.length && !spare.length, `all ${ALL.length} pictures are in itemart.svg, and nothing else`, `${gone} / ${spare}`);
ok(!/<(script|image|foreignObject)|href|\son\w+=/i.test(svg), 'the file holds only shapes');
const head = svg.slice(0, svg.indexOf('-->')), credits = fs.readFileSync(new URL('../docs/worlds/dnd/pages/credits.js', import.meta.url), 'utf8'), makers = /made by ([^.]+)\./.exec(head)[1].split(', ');
ok(makers.every(m => credits.includes(m)) && /creativecommons\.org\/licenses\/by\/3\.0/.test(credits) && ALL.every(i => new RegExp(`[:,] ${i}(,|\\n| ?$)`).test(head)), `the ${makers.length} makers are named on the credits page, and the file says who made what`, makers.filter(m => !credits.includes(m)).join());
const is = (n, kind, i, c) => { const a = artOf({ n, kind }); ok(a.i === i && (!c || a.c === c), `${n}: ${a.i} ${a.c}`, `should be ${i} ${c || ''}`); };
is('Potion of Healing', 'potion', 'health-potion', '#ff6f7d'); is('Potion of Poison', 'potion', 'poison-bottle', '#8be060'); is('Ring of the Ram', 'ring', 'ring'); is('Flame Tongue', 'weapon', 'broadsword', '#ff8a4c'); is('Frost Brand', 'weapon', 'broadsword', '#8fdcff'); is('Chain Shirt', 'armor', 'chain-mail'); is("Thieves' Tools", 'tool', 'lockpicks'); is('Horn of Blasting', 'wondrous item', 'hunting-horn'); is('Sedan Chair', '', 'throne-king'); is('Something Nobody Ever Made', 'wondrous item', 'sparkles');
ok(!/[<>]/.test(itemArt({ n: '<img src=x onerror=1>' }).replace(/<\/?(svg|use)[^<>]*>/g, '')), 'a name can’t put anything else on the page');
const P = JSON.parse(fs.readFileSync(new URL('../docs/worlds/dnd/characters/players.json', import.meta.url), 'utf8')), L = [...(P.gear || P.equipment || []), ...(P.items || [])].map(x => x.n || x.name).filter(Boolean); const plain = L.filter(n => artOf({ n }).i === 'sparkles');
ok(L.length > 100 && plain.length < L.length * .03, `${L.length} things in the open rules, ${plain.length} with only the general picture`, plain.slice(0, 20).join('; '));
console.log(bad ? `\n${bad} failed` : '\nAll good'); process.exit(bad ? 1 : 0);
