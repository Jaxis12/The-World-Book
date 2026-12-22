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

// What each people is, and what they look like, for a player who has never met one. In our own words. To add one: a line below with
// [what they are, what they look like]; a kind (Hill Dwarf, Drow) gets one line in KIND_ABOUT.
export const KIN_ABOUT = {
  Human: ['The most common people in the world, found in every land. Their lives are short next to an elf’s or a dwarf’s, so they hurry: restless, curious, ambitious, and so varied that no two kingdoms agree on anything. Every land has its legend of a human hero.', 'Any height from short to tall, any build, skin from pale to deep brown, hair of every colour and texture. Nothing about them stands out, which is what lets them blend in anywhere.'],
  Dwarf: ['Stout folk of the mountains and the deep halls under them. They live for centuries, never forget a debt or a grudge, and judge a thing by how well it is made: stonework, metal, ale or a promise.', 'About four to five feet tall but broad and heavy, as solid as a barrel. Thick beards (often braided with rings) on the men and many of the women, ruddy or earth-toned skin, and deep-set eyes.'],
  Elf: ['An old, graceful people with ties to the Feywild. They live for many hundreds of years, so they think in centuries: patient, proud, fond of beauty, music and magic. They don’t sleep, but sit in a light trance for a few hours instead.', 'Slender and a little shorter than humans, with long pointed ears, fine features and large eyes, often of unusual colours. They move lightly and look young until very old.'],
  Halfling: ['Small, cheerful folk who love a full pantry, a warm hearth and good company. They prefer a quiet life, but when trouble comes they are braver than anyone expects, and famously lucky.', 'About three feet tall, with round friendly faces, curly hair, slightly pointed ears and often bare, tough-soled feet. They look like small, well-fed humans.'],
  Gnome: ['Tiny, clever and endlessly curious inventors, illusionists and tinkerers. They live a long time and fill it with jokes, projects and questions; nothing bores a gnome for long.', 'About three to three and a half feet tall and slight, with big noses, bright eyes, wild hair and expressive faces. Many wear spectacles, tools or bits of their latest invention.'],
  Dragonborn: ['A proud people descended from dragons, or made by them. They value honour, family and their own excellence, and carry a little of a dragon’s power: a breath of fire, ice, lightning, acid or poison.', 'Tall and powerfully built, with a dragon’s head on a humanoid body: scales, a snout, horns or frills, and clawed hands, but no tail or wings. Their scales show which kind of dragon they come from: red, gold, blue, silver, green and so on.'],
  Goliath: ['Giant-blooded mountain folk who live high above the treeline. They love contests, keep score of everything, and respect anyone who pushes past their limits.', 'Seven to eight feet tall and heavily muscled, with grey, stone-like skin marked with darker patches and lines, and often no hair at all. Their eyes are bright and their brows heavy.'],
  Orc: ['A people made by a war god to endure and to keep going. They are fiercely loyal, quick to act, and can push through wounds that would drop anyone else. Many live in cities and wild clans alike.', 'Tall and broad, with grey-green to grey skin, strong jaws with short tusks jutting up from the lower lip, pointed ears and thick dark hair. They look built for hard work.'],
  'Half-Elf': ['Born of a human and an elf, they belong a little to both worlds and fully to neither. Many are charming wanderers and go-betweens, good with people because they have always had to be.', 'Somewhere between their parents: human height, finer features, ears that come to a gentle point, and often an elf’s striking eyes. Most could pass as either at a glance.'],
  'Half-Orc': ['Born of a human and an orc. Strong, tough and often underestimated or feared, many make their name as warriors, guards or adventurers, where strength is respected.', 'Taller and heavier than most humans, with greyish or greenish skin, small tusks, a heavy brow and coarse dark hair.'],
  Aasimar: ['Mortals touched by the heavens: each was born with a spark of an angel’s light and, often, an angel guide who speaks to them in dreams. Some take up the light, some turn away from it.', 'They look human, with something too perfect about them: luminous eyes, a faint glow under the skin, hair like metal or flame. When their power wakes, light or spectral wings pour out of them.'],
  Tiefling: ['Mortals with the blood of fiends (devils, demons or worse) in their family line. They are not evil, but many people think they are, so they learn to rely on themselves.', 'Human in shape, with horns, a long thin tail, and skin in shades from human tones to red, blue or purple. Their eyes are solid colours, and some have pointed teeth or a faint smell of smoke.'],
  Firbolg: ['Gentle, shy giant-kin who guard the deep forests. They prefer to stay hidden, speak with plants and animals, and only fight when the woods are threatened.', 'Seven to eight feet tall and broad, with soft grey-blue or pinkish skin, a cow-like nose, big drooping ears and a thick beard or long hair.'],
  Fairy: ['Small winged folk of the Feywild, full of fey magic and mischief. They are curious about everything in the mortal world and take promises very seriously.', 'Tiny (about the size of a small child or smaller), with insect or butterfly wings, pointed ears and features that hint at flowers, leaves, light or frost.'],
  Triton: ['Guardians of the ocean depths who came up to the surface world to protect it from threats rising from below. Noble and a little proud, they are new to life on land.', 'Human-sized with blue, green or silver-tinted skin, webbed hands and feet, small fins on the calves and ears, and hair in deep sea colours.'],
  Genasi: ['People with the blood of genies, and so of an element: air, earth, fire or water. The element shows in their temper as much as in their looks.', 'Human-shaped, but the element shows: air genasi have a faint breeze around them, earth genasi skin like stone, fire genasi flickering hair and warm skin, water genasi a sheen like wet stone or scales.'],
  Tabaxi: ['Cat-folk from distant lands, driven by curiosity: they collect stories, secrets and interesting things rather than gold, and lose interest once a mystery is solved.', 'Tall, lean and graceful, covered in fur with the markings of a big or small cat (tabby, spotted, striped), with a cat’s head, eyes and ears, and a long tail.'],
  Kenku: ['Flightless bird-folk who are excellent mimics: many speak only by copying sounds and voices they have heard. They are often thieves, scouts or messengers in big cities.', 'Small and thin, like a human-shaped crow or raven: black feathers, a beak, bird-like eyes, and clawed hands and feet. They have no wings, only feathered arms.'],
  Harengon: ['Rabbit-folk of the Feywild: quick, alert and lucky, always ready to bound away from danger, or into it.', 'Like a person with a rabbit’s head and long legs: long ears, soft fur in rabbit colours, big feet and a twitching nose.'],
  Lizardfolk: ['Cold-blooded swamp hunters who see the world plainly: things are useful, food or dangerous. They find human feelings puzzling but can be very loyal.', 'Human-sized reptiles with scales in greens, browns and greys, a long snout full of teeth, a crest or frill, and a thick tail.'],
  Bugbear: ['The largest of the goblin peoples, born of the Feywild: strong, stealthy and surprisingly quiet for their size.', 'Seven feet tall, hairy and long-limbed, with a bear-like snout, pointed ears and long arms. They move like hunters.'],
  Goblin: ['Small, quick, clever folk who are often bullied by bigger people. Many are cheerful survivors, good at hiding, running and making do.', 'About three and a half feet tall, with big pointed ears, a flat face, sharp teeth and skin from yellow-green to orange or red.'],
  Hobgoblin: ['A disciplined goblin people who value order, rank and teamwork, and who hold a debt of help between friends very dear.', 'Human height, with orange, red or grey skin, sharp features, pointed ears and dark hair. They usually keep their gear spotless.'],
  Kobold: ['Small reptilian folk who believe they are related to dragons, and often serve or worship them. Clever trap-makers and tunnel-diggers who stick together.', 'Two to three feet tall, like a little dragon walking upright: scales, a snout, small horns and a tail, in reddish, brown, black or other dragon colours.'],
  'Yuan-ti Pureblood': ['Serpent-folk born from old human bloodlines bent by dark rituals. The purebloods look most like humans and are often sent among them as agents or spies.', 'Mostly human, with telling details: snake-like eyes with slit pupils, patches of scales, a forked tongue, sometimes fangs.'],
  'Yuan-ti': ['Serpent-folk from ancient empires changed by dark rituals into something between snake and human. Cold and clever, with a natural resistance to magic and poison.', 'Human-shaped with snake features: scaled patches, slit-pupilled eyes, a forked tongue and sometimes fangs.'],
  Tortle: ['Turtle-folk who carry their home on their backs and see the whole world as worth exploring. Calm, patient and practical.', 'Large and heavy, like a turtle walking upright: a thick shell, a beaked face, scaly skin, and stubby clawed hands and feet.'],
  Aarakocra: ['Bird-folk from the Elemental Plane of Air who love the open sky and feel trapped under roofs or underground.', 'Tall, thin bird-people with feathered wings, a beak, and taloned hands and feet, coloured like eagles, parrots or other birds.'],
  Changeling: ['Shapeshifters who can change their face and body at will, and may live many lives under many names.', 'In their own shape they are pale and slender, with colourless eyes and white or silver hair, but they can look like almost anyone.'],
  Satyr: ['Fey revellers who love music, wine and a good time, with goat-like legs and a strong resistance to magic.', 'Human from the waist up, with small horns and pointed ears, and goat legs with hooves below.'],
  Warforged: ['Living constructs, built for a war that has ended, now finding their place in the world.', 'Humanoid bodies of wood, stone and metal plates, with simple faces and glowing eyes.'],
  Gnoll: ['Hyena-like folk, feared as raiders in most lands.', 'Tall, lanky hyena-headed humanoids with spotted fur and a mane.'],
  Leonin: ['Proud lion-folk of the plains.', 'Tall and muscular, with a lion’s head, golden fur and, often, a mane.'],
  Minotaur: ['Bull-headed warriors with a famous sense of direction.', 'Tall and massive, with a bull’s head, horns and hooves.'],
  Owlin: ['Owl-folk with a silent flight and keen eyes.', 'Owl-headed people with feathered wings and big round eyes.'],
  Centaur: ['Horse-bodied folk who roam the wild places.', 'A human body from the waist up, joined to the body of a horse.'],
};
export const KIND_ABOUT = {
  'Hill Dwarf': 'The tougher, wiser dwarves of hill towns and valleys, known for their keen senses and good sense.',
  'Mountain Dwarf': 'Taller, stronger dwarves of the high strongholds, trained to armour from childhood.',
  'High Elf': 'Elves of old cities and courts, steeped in magic and learning; a little aloof.',
  'Wood Elf': 'Elves of the deep forests: swift, stealthy and at home among the trees, with coppery skin and hair in autumn colours.',
  Drow: 'Elves of the Underdark, where cruel cities worship a spider goddess; jet or slate-grey skin, white hair, and eyes that see in the dark. Many who come to the surface left that life behind.',
  Eladrin: 'Elves still close to the Feywild, whose mood changes with the seasons, and whose colours change with it; they can step through space in a flash.',
  'Lightfoot Halfling': 'Halflings who love the road and blend into any crowd; easy to overlook, which they use well.',
  'Stout Halfling': 'Hardier halflings with a touch of dwarf in them, rumour says; they shrug off poison.',
  'Forest Gnome': 'Shy gnomes of the woods who talk with small animals and hide with simple illusions.',
  'Rock Gnome': 'The inventors and tinkerers of the gnome world, never without a project and a pocket of tools.',
  'Variant Human': 'A human who stands out in one way rather than being a little good at everything: they start with a feat.',
  'Protector Aasimar': 'Aasimar charged by the heavens to guard the weak; their light shows as shining wings.',
  'Scourge Aasimar': 'Aasimar who burn with holy fire that hurts them as well as their enemies.',
  'Fallen Aasimar': 'Aasimar whose light was darkened by loss or choice; their power shows as a dread aura and skeletal wings.',
};
