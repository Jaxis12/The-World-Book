// This world: Dungeons & Dragons, fifth edition. The one place that says where its data is; the site, the tests and wb.py all read it from here.
// What goes in which folder: docs/worlds/README.md
export const world = { id: 'dnd', name: 'Dungeons & Dragons' };

/** Prices the downloaded free-rules data gets wrong (the 2024 rules: Longbow 50 GP, Hand Crossbow 75 GP, Dart 5 CP).
 *  build_players.py applies the same list, so the next rebuild bakes them in; until then they're put right as the data loads. */
export const GEAR_FIX = { Longbow: 50, 'Hand Crossbow': 75, Dart: 0.05 };
export const fix = (name, d) => { if (name === 'players' && Array.isArray(d?.gear)) for (const g of d.gear) if (g.n in GEAR_FIX) g.gp = GEAR_FIX[g.n]; return d; };

/** name: file, from this folder. */
export const DATA = {
  // characters/: everything for building and playing a character
  players: 'characters/players.json',            // classes, subclasses, species, backgrounds, feats, gear
  heroes: 'characters/heroes.json',              // the example heroes
  // monsters/: creatures and their minis
  creatures: 'monsters/creatures.json',          // stat blocks
  doubles: 'monsters/doubles.json',              // which older creature is which newer one
  art: 'monsters/art.json',                      // the approved minis
  descriptions: 'monsters/descriptions.json',    // what each creature looks like, for the art prompts
  // spells/
  spells: 'spells/spells.json',
  oldspells: 'spells/oldspells.json',            // the 2014 versions
  // rules/: conditions, gear and rules for Look up
  lookup: 'rules/lookup.json',
  // blocks/: the ready-made templates for the story, one text file each
  templates: 'blocks/index.json',
};
/** The address of a piece of data, in the browser and in Node. */
export const file = name => { if (!DATA[name]) throw new Error(`This world has no data called ${name}`); return new URL(DATA[name], import.meta.url); };
