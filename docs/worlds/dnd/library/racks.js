// Which piece of furniture in the Grand Library's cellar every item is kept on. Each item has one place, by what the thing IS: a cloak hangs in the
// wardrobe, whatever its magic does. tests/test_library.mjs checks a sample, and that nothing is left without a place.
const low = t => String(t || '').toLowerCase().replace(/[’]/g, "'");

/** The rooms, from the stairs to the back, and what stands in them: [id, name, what's on it]. The drawings are in furniture.js. */
export const ROOMS = [
  { id: 'armoury', n: 'The Armoury', say: 'Mind the pointy bits.', has: [
    ['swords', 'The sword rack', 'Longswords, greatswords, rapiers and everything else with a long blade.'],
    ['daggers', 'The dagger board', 'Daggers, sickles, and small blades to throw.'],
    ['hammers', 'Axes and hammers', 'Axes, hammers, maces, flails and whips.'],
    ['spears', 'The spear stand', 'Spears, pikes, tridents, quarterstaffs and other long reach.'],
    ['bows', 'The bow wall', 'Bows, crossbows and slings.'],
    ['guns', 'The gun cabinet', 'Pistols, muskets and louder things.'],
    ['ammo', 'The arrow barrels', 'Arrows, bolts, bullets and shot.'],
    ['light', 'The leather coat stand', 'Light armour: padded, leather and studded leather.'],
    ['medium', 'The mail stand', 'Medium armour: hide, scale, breastplates and half plate.'],
    ['heavy', 'The suit of plate', 'Heavy armour: ring mail, chain mail, splint and plate.'],
    ['shields', 'The shield wall', 'Shields of every shape.'],
    ['smith', 'The smith’s bench', 'Magic that can be put on more than one kind of weapon or armour.'] ] },
  { id: 'dressing', n: 'The Dressing Room', say: 'Everything you can wear that isn’t meant to stop a sword.', has: [
    ['cloaks', 'The wardrobe', 'Cloaks, robes, clothes and fine cloth.'],
    ['hats', 'The hat stand', 'Hats, helms, crowns and headbands.'],
    ['masks', 'The mirror table', 'Masks, goggles, lenses and perfume.'],
    ['boots', 'The boot rack', 'Boots, slippers and shoes.'],
    ['gloves', 'The glove drawers', 'Gloves, gauntlets, bracers and belts.'],
    ['rings', 'The ring case', 'Rings, each on its own cushion.'],
    ['necklaces', 'The jewellery stand', 'Amulets, necklaces, brooches, bracelets and badges.'] ] },
  { id: 'cellar', n: 'The Alchemist’s Corner', say: 'Please don’t drink anything without reading the label.', has: [
    ['potions', 'The potion shelves', 'Potions, elixirs and oils.'],
    ['jars', 'The jars and powders', 'Dusts, ointments, glues and paints.'],
    ['poisons', 'The locked cabinet', 'Poisons, and what cures them.'],
    ['bombs', 'The sand crate', 'Things that are best thrown, quickly.'],
    ['pantry', 'The pantry', 'Food, drink, and what to eat them with.'] ] },
  { id: 'study', n: 'The Enchanter’s Study', say: 'Somebody was in the middle of something here.', has: [
    ['wands', 'The wand case', 'Wands, in velvet.'],
    ['staffs', 'The staff barrel', 'Staffs, rods and canes.'],
    ['books', 'The reading desk', 'Magic books, manuals, letters, and what you write them with.'],
    ['scrolls', 'The scroll rack', 'Spell scrolls, maps and contracts.'],
    ['orbs', 'The crystal table', 'Crystal balls, orbs, magic gems and stones.'],
    ['focuses', 'The little altar', 'Holy symbols and what spellcasters cast through.'],
    ['tattoos', 'The ink table', 'Magic tattoos.'],
    ['lamps', 'The lamp hooks', 'Lanterns, lamps, candles and torches.'],
    ['curios', 'The cabinet of curiosities', 'Figurines, contraptions, and things nobody could file anywhere else.'] ] },
  { id: 'store', n: 'The Storeroom', say: 'No one ever died from packing too much rope! Well, except for that one time…', has: [
    ['gear', 'The gear crates', 'Rope, spikes, tents and the rest of an adventurer’s kit.'],
    ['bags', 'The bag hooks', 'Backpacks, pouches, chests, bottles and ready-made packs.'],
    ['tools', 'The workbench', 'Artisan’s tools and kits.'],
    ['music', 'The music corner', 'Instruments, horns, pipes and bells.'],
    ['games', 'The card table', 'Dice, cards, decks and lucky coins.'],
    ['stable', 'The stable door', 'Animals to ride, and their saddles and tack.'],
    ['carts', 'The cart shed', 'Carts, ships, siege engines, and anything else that flies, sails or rolls.'] ] },
  { id: 'treasury', n: 'The Treasury', say: 'Look, but remember that somebody counts it.', has: [
    ['gems', 'The gem chest', 'Gemstones, with what they’re worth.'],
    ['art', 'The treasure heap', 'Crowns, statuettes, paintings and other fine things to sell.'],
    ['goods', 'The merchant’s scales', 'Trade goods by the pound: metals, cloth and spices.'],
    ['keys', 'The key hooks', 'Keys, tokens and odd relics.'] ] },
  // a floor of its own under the cellar: what the people of this book made themselves (items/made.js)
  { id: 'diy', n: 'The DIY floor', say: 'Made by you and your friends. Some of it even works.', floor: true, has: [
    ['diy-arms', 'The anvil', 'Weapons, armour and shields somebody thought up.'],
    ['diy-wear', 'The sewing table', 'Rings, cloaks, wands, and other magic to wear or wave.'],
    ['diy-brew', 'The bubbling pot', 'Potions, poisons and things that go bang.'],
    ['diy-paper', 'The writing desk', 'Books, letters and scrolls. Not everybody can read all of them.'],
    ['diy-odd', 'The tinker’s bench', 'Gear, tools, treasures and whatever this is.'] ] },
];
/** Where a thing somebody made stands, by what its maker said it is. */
const DIY = { weapon: 'arms', armour: 'arms', shield: 'arms', ammo: 'arms', ring: 'wear', wand: 'wear', staff: 'wear', rod: 'wear', wondrous: 'wear', clothes: 'wear', potion: 'brew', poison: 'brew', bomb: 'brew', scroll: 'paper', book: 'paper' };
export const diyOf = f => `diy-${DIY[f.group] || 'odd'}`;
export const RACKS = new Map(ROOMS.flatMap(r => r.has.map(([id, n, say]) => [id, { id, n, say, room: r.n }])));
RACKS.set('vault', { id: 'vault', n: 'The vault', say: 'Every legendary item and artifact in the building, together behind one door.', room: 'The Vault' });
RACKS.set('locked', { id: 'locked', n: 'The Dungeon Master’s room', say: 'What your campaigns hide, one chest for each. Only you get past the guard.', room: 'Only for you' });

// Kinds from the rules that already say where a thing belongs.
const KIND = { ammo: 'ammo', shield: 'shields', potion: 'potions', scroll: 'scrolls', ring: 'rings', rod: 'staffs', staff: 'staffs', wand: 'wands', poison: 'poisons', bomb: 'bombs', tool: 'tools', kit: 'tools', instrument: 'music', game: 'games', pack: 'bags', container: 'bags', clothes: 'cloaks', book: 'books', key: 'keys' };
const HAFT = /\b(battle|great|hand)?-?axes?\b|hammer|\bmace|\bclub|\bgreatclub|flail|morningstar|\bmaul\b|\bwhip\b|war pick|\bpick\b|scourge|cudgel|dwarven thrower/, REACH = /spear|\bpikes?\b|halberd|glaive|trident|\blance\b|javelin|staff\b|polearm|naginata|scythe|\bpole\b|harpoon/, BLADE = /sword|blade|rapier|scimitar|sabre|saber|katana|cutlass|falchion/;
const SMALL = /dagger|sickle|\bdarts?\b|knife|knives|shuriken|\bkris\b|\bclaws?\b|stiletto|kunai/, BOW = /bows?\b|crossbow|\bsling\b|blowgun|boomerang/, GUN = /firearm|pistol|musket|pepperbox|blunderbuss|bad news|hand mortar|rifle|shotgun|cannon|revolver|launcher|\b(hand)?gun\b|magnum|phaser|destroyer|blaster/;
// Everything else goes by its name; the first line that fits wins, so the more telling words come first.
const NAMED = [
  ['curios', /figurine/], ['tattoos', /tattoo|animated inks/], ['shields', /\bshield\b/], ['guns', /firearm/], ['ammo', /\bbullet/], ['swords', /\b(sword|bloodsbane)\b/], ['hammers', /^club of|^mage mashers/], ['smith', /\barmou?r of|^elven chain|jerkin/], ['staffs', /\bcane\b|\bcrook\b/],
  ['games', /\bdecks?\b|\bcards?\b|\bdice\b|\bdie\b|tarokka|\bcoins?\b|dragonchess|house of cards/], ['music', /\bhorn\b|\bpipes\b|instrument|lyre|\bdrum|chime|\bbell\b|harp\b|flute|concertina|whistle/],
  ['stable', /horseshoe|saddle|\btack\b|bridle|\bcollar\b|animal feed|stabling|barding/], ['lamps', /lantern|\blamp|candle|\btorch|brazier|censer|nightlight|driftglobe|\bbeacon/],
  ['pantry', /\bmugs?\b|\bale\b|bread|cheese|\bmeat\b|banquet|\bwine|rations|spice pouch|tankard|\bfood\b|cocoa|coffee|\bbooze|delicious|goblet|mess kit|banana|\binn stay|egg\b|cauldron|\bpot\b/],
  ['cloaks', /cloak|\bcape\b|mantle|\brobe|\bcoat\b|clothe|garment|vestment|doublet|glamerweave|shiftweave|piwafwi|scarf|\bbib\b|\bsuit\b|shroud|\bsilk\b|cabal's ruin|wingwear|\bwings\b|sail\b|gown|shirt|tunic/],
  ['masks', /\bmasks?\b|goggles|\beyes of\b|visor|\blens|perfume|mustache|ersatz eye|mirror\b|spectacles|masque|\bteeth\b|beam lenses|hag eye/],
  ['hats', /\bhats?\b|\bhelm|\bcrown|circlet|headband|\bcap\b|coronet|wreath|diadem|tiara|\bhood\b/],
  ['boots', /\bboots?\b|slipper|\bshoes?\b|sandal|greaves/], ['gloves', /glove|gauntlet|bracers|\bbelts?\b|girdle|\bwraps\b|titanstone|^claws\b|\bsash\b|arcane propulsion arm|prosthetic/],
  ['necklaces', /amulet|necklace|periapt|brooch|medallion|talisman|badge|bracelet|scarab|\bpin\b|insignia|broche|boutonniere|pendant|locket|pennant|ornament|charm\b|earworm|signet|armband|emblem|ruby of the war mage/],
  ['books', /\bbooks?\b|spellbook|\btome|manual|grimoire|codex|libram|\bprimer|chronicle|archive|atlas|compendium|treatise|\bpens?\b|\bink\b|\bmarker|sealing wax|paper|parchment|spellshard|\bjournal|demonomicon|satchel|scribing/],
  ['jars', /\bdust\b|ointment|\bglue|solvent|pigment|\boil\b|\bpaint\b|\booze\b|\bsoap\b|chalk|\bointment|powder/], ['poisons', /poison|venom|antitoxin/],
  ['bags', /\bbags?\b|haversack|quiver|\bflask|bottle|decanter|\bjug\b|\bjar\b|\bcase\b|\bchest\b|pouch|\bvessel\b|backpack|portable hole|\bbox\b|balloon pack|vial\b|sheath/],
  ['carts', /\bboat|\bship\b|travel fares|carpet of|broom|\bcarriage|\bcart\b|vehicle|apparatus of|fortress|weird tank|\bsteed\b(?! )|orrery of/],
  ['tools', /\btools?\b|fishing tackle|\bhammer\b|miner's|\bmerchant's scale|whetstone|sledge|all-purpose|manifold|abacus/],
  ['keys', /\bkeys?\b|keycharm|keyrune|\block\b/],
  ['orbs', /\borbs?\b|crystal|\bstones?\b|ioun|\bgems?\b|\bshard|\bpearl|\bbeads?\b|luckstone|lodestone|\bsphere|lattice|\bluxon|solitaire|\brock\b|pebble|amethyst|emerald\b/],
  ['gear', /^(rope|hourglass|piton|bedroll|blanket|tent|ladder|net|pole|chain|crowbar|shovel|spyglass|magnifying|manacles|caltrops|ball bearings|block and tackle|grappling|hunting trap|string|tinderbox|spikes|ram,|lock|iron bands|dimensional shackles|immovable|hammock)|\bpole of|\brope of/],
];
const FOOD = /flour|wheat|chicken|\bsalt\b|ginger|cinnamon|pepper|cloves|saffron/, ANIMAL = /\(one (animal|bird)\)|goat|sheep|\bpig\b|\bcow\b|\box\b/, GOODS = /\(1 lb\)|\(1 square yard\)|trade bar/, SHIP = /siege|airship|galley|keelboat|longship|rowboat|ship\b|carriage|\bcart\b|chariot|\bsled\b|wagon|coach|servant|cannon|skiff|earthboard|vehicle|boat/;

/** Where an item is kept: the id of its rack. o: the item, f: what itemFacts() says about it. */
export function rackOf(o, f) {
  const n = low(o.n || o.name), k = low(o.kind), g = f.group, both = `${n} ${k}`;
  if (/\(siege\)/.test(n)) return 'carts';
  if (/^(wondrous|gear)$/.test(g) && /\brings?\b/.test(n) && !/dispel/.test(n)) return 'rings';
  if (g === 'ammo' && / weapon$/.test(n)) return 'smith';
  if (g === 'ammo') return /shield/.test(n) ? 'shields' : 'ammo';
  if (g === 'weapon') {
    const b = f.base || '';
    if (GUN.test(both) || GUN.test(b)) return 'guns';
    for (const w of [b, n, k]) if (w) { if (SMALL.test(w)) return 'daggers'; if (HAFT.test(w)) return 'hammers'; if (BLADE.test(w)) return 'swords'; if (REACH.test(w)) return 'spears'; if (BOW.test(w)) return 'bows'; }
    return 'smith';
  }
  if (g === 'armour') return f.armour === 'shield' ? 'shields' : f.armour || (/barding/.test(n) ? 'stable' : 'smith');
  if (g === 'mount') return SHIP.test(both) && !/dog/.test(n) ? 'carts' : 'stable';
  if (g === 'treasure') return /\bgem|jewel(?!r|e)/.test(k) && !/art/.test(k) ? 'gems' : ANIMAL.test(n) ? 'stable' : FOOD.test(n) ? 'pantry' : GOODS.test(n) || /trade|commodit/.test(k) ? 'goods' : 'art';
  if (g === 'focus') return /wand/.test(n) ? 'wands' : /staff|\brod\b/.test(n) ? 'staffs' : 'focuses';
  if (g === 'gear' && /weapon|arrow|repeating shot|returning/.test(both)) return 'smith';
  if (/^(wondrous|gear)$/.test(g) && /holy symbol|arcane focus|spellcasting focus/.test(k)) return 'focuses';
  if (KIND[g]) return g === 'kit' && /mess/.test(n) ? 'pantry' : g === 'scroll' && /\btome|\bbook/.test(n) ? 'books' : g === 'container' && /map or scroll/.test(n) ? 'bags' : g === 'potion' && /cauldron/.test(n) ? 'pantry' : KIND[g];
  if (/amulet of the devout|reliquary|dragon-touched focus|imbued wood|prayer|totem|holy/.test(n)) return 'focuses';
  for (const [rack, re] of NAMED) if (re.test(n)) return rack;
  return f.magic ? 'curios' : 'gear';
}
/** What also stands in the vault. */
export const inVault = f => f.rarity.some(r => r === 'Legendary' || r === 'Artifact');
