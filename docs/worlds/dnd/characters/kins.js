// The species as the owner wants them in the character builder: a few categories, and in each a people (Dwarf, Elf, Aasimar)
// with its kinds folded inside (Hill and Mountain Dwarf; High Elf, Wood Elf, Drow, Eladrin; Protector, Scourge and Fallen Aasimar).

// To add a people: put its name in IN below. A pack can also say it itself: a species with "kin": "Elf" is a kind of elf,
// and "cat": "beast" puts it among the animal-like peoples, whatever its name.

/** The categories, in this order. A people not named here goes by its creature type, else into the last one. */
export const CATS = [
  ['common', 'Common peoples', 'The folk of most towns and kingdoms.'],
  ['magic', 'Magical beings', 'Touched by the heavens, the lower planes, the Feywild or the elements.'],
  ['beast', 'Animal-like peoples', 'Cat, bird, rabbit, reptile and other beast-like folk.'],
  ['monster', 'Monstrous peoples', 'Goblins, kobolds and others most folk would call monsters.'],
  ['other', 'Other peoples', ''],
];
const IN = {
  common: ['Human', 'Dwarf', 'Elf', 'Halfling', 'Gnome', 'Dragonborn', 'Goliath', 'Orc', 'Half-Elf', 'Half-Orc', 'Vedalken'],
  magic: ['Aasimar', 'Tiefling', 'Firbolg', 'Fairy', 'Triton', 'Genasi', 'Satyr', 'Changeling', 'Kalashtar', 'Shifter', 'Warforged', 'Githyanki', 'Githzerai', 'Hexblood', 'Dhampir', 'Reborn', 'Plasmoid', 'Autognome', 'Thri-kreen', 'Giff', 'Hadozee', 'Simic Hybrid'],
  beast: ['Tabaxi', 'Kenku', 'Harengon', 'Lizardfolk', 'Tortle', 'Aarakocra', 'Leonin', 'Minotaur', 'Loxodon', 'Owlin', 'Grung', 'Locathah', 'Centaur'],
  monster: ['Goblin', 'Bugbear', 'Hobgoblin', 'Kobold', 'Yuan-ti Pureblood', 'Yuan-ti', 'Gnoll'],
};
export const KIN_CATS = CATS.map(c => c[0]);
const CAT_OF = new Map(Object.entries(IN).flatMap(([c, l]) => l.map(n => [n.toLowerCase(), c])));

/** The people a species belongs to: "Hill Dwarf" -> Dwarf, "Drow (2014)" -> Elf, "Fallen Aasimar" -> Aasimar, "Variant Human" -> Human. */
export function kinOf(x) {
  if (x.kin) return x.kin;
  const n = String(x.name || '').replace(/\s*\((2014|2024)\)$/, '').trim();
  if (/^(drow|eladrin|sea elf|shadar-kai)$/i.test(n)) return 'Elf';
  if (/^duergar$/i.test(n)) return 'Dwarf';
  if (/^variant human$/i.test(n)) return 'Human';
  if (/^half-(elf|orc)$/i.test(n)) return n.replace(/^half-(\w)/i, (m, a) => `Half-${a.toUpperCase()}`);
  for (const base of ['Dwarf', 'Elf', 'Gnome', 'Halfling', 'Human', 'Aasimar', 'Genasi', 'Tiefling', 'Dragonborn']) if (new RegExp(`\\b${base}$`, 'i').test(n)) return base;
  return n;
}
export const catOf = (kin, x = {}) => CAT_OF.get(kin.toLowerCase()) || (/fey|celestial|fiend|elemental/i.test(`${x.type || ''} ${(x.traits || []).map(t => t.n).join(' ')}`) ? 'magic' : 'other');

/** The species list as categories of peoples, each people with its kinds: the newest, plain one first, then its kinds A to Z. */
export function kins(list) {
  const by = new Map(); for (const x of list) { const k = kinOf(x); if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
  const plain = (k, x) => String(x.name).replace(/\s*\((2014|2024)\)$/, '') === k, newest = x => !/\(2014\)$/.test(x.name);
  const peoples = [...by].map(([name, l]) => ({ name, cat: l.find(x => x.cat)?.cat || catOf(name, l[0]), list: l.sort((a, b) => plain(name, b) - plain(name, a) || newest(b) - newest(a) || a.name.localeCompare(b.name)) }));
  return CATS.map(([key, title, hint]) => ({ key, title, hint, peoples: peoples.filter(p => p.cat === key).sort((a, b) => a.name.localeCompare(b.name)) })).filter(c => c.peoples.length);
}
