// node tests/test_kins.mjs   The species in the character builder: categories of peoples, each with its kinds inside (kins.js).
import { kins, kinOf } from '../docs/worlds/dnd/characters/kins.js';
let fail = 0; const ok = (v, m) => { if (!v) { fail++; console.log('FAIL', m); } };
const sp = n => ({ name: n, traits: [] });
ok(kinOf(sp('Hill Dwarf')) === 'Dwarf' && kinOf(sp('Drow (2014)')) === 'Elf' && kinOf(sp('Eladrin')) === 'Elf' && kinOf(sp('Fallen Aasimar')) === 'Aasimar' && kinOf(sp('Variant Human')) === 'Human', 'a kind belongs to its people');
ok(kinOf(sp('Half-Elf')) === 'Half-Elf' && kinOf(sp('Half-Orc')) === 'Half-Orc', 'half-elves and half-orcs are peoples of their own');
const C = kins(['Dwarf', 'Hill Dwarf', 'Mountain Dwarf', 'Elf', 'High Elf (2014)', 'Drow (2014)', 'Tiefling', 'Tabaxi', 'Goblin', 'Something New'].map(sp));
ok(C.map(c => c.key).join() === 'common,magic,beast,monster,other', `the categories, in order: ${C.map(c => c.key)}`);
const dwarf = C[0].peoples.find(p => p.name === 'Dwarf'), elf = C[0].peoples.find(p => p.name === 'Elf');
ok(dwarf.list.map(x => x.name).join() === 'Dwarf,Hill Dwarf,Mountain Dwarf', 'the plain people first, then its kinds A to Z');
ok(elf.list[0].name === 'Elf' && elf.list.length === 3, 'the 2014 elf kinds sit with the elf');
ok(C[3].peoples[0].name === 'Goblin' && C[4].peoples[0].name === 'Something New', 'monstrous peoples, and an unknown one in Other peoples');
ok(kins([{ name: 'Sprite Folk', traits: [{ n: 'Fey', d: '' }] }])[0].key === 'magic', 'an unknown fey people counts as a magical being');
const own = kins([{ name: 'Sunlit Folk', kin: 'Elf', traits: [] }, { name: 'Elf', traits: [] }, { name: 'Mossback', cat: 'beast', traits: [] }]);
ok(own[0].peoples[0].list.length === 2 && own.find(c => c.key === 'beast')?.peoples[0].name === 'Mossback', 'a pack can say the people ("kin") and the category ("cat") itself');
console.log(fail ? `${fail} failed` : 'ok: species grouped into peoples and categories'); process.exit(fail ? 1 : 0);
