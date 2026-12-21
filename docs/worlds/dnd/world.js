// This world: Dungeons & Dragons, fifth edition. The one place that says where its data is; the site, the tests and wb.py all read it from here.
// What goes in which folder: docs/worlds/README.md
export const world = { id: 'dnd', name: 'Dungeons & Dragons' };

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
};
/** The address of a piece of data, in the browser and in Node. */
export const file = name => { if (!DATA[name]) throw new Error(`This world has no data called ${name}`); return new URL(DATA[name], import.meta.url); };
