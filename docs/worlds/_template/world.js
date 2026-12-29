// A new world: copy this folder to docs/worlds/<id>/ and fill it in. What goes in which folder: docs/worlds/README.md
// The id is the folder's name: lower-case letters and digits only, no hyphen (the server reads it from game-<id>-<book>).
export const world = { id: 'idofthefolder', name: 'Name of the game' };

/** name: file, from this folder. Leave out what the game doesn't have. */
export const DATA = {
  // players: 'characters/players.json',
  // creatures: 'monsters/creatures.json',
  // lookup: 'rules/lookup.json',
};
/** The address of a piece of data, in the browser and in Node. */
export const file = name => { if (!DATA[name]) throw new Error(`This world has no data called ${name}`); return new URL(DATA[name], import.meta.url); };
