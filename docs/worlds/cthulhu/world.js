// The signpost of the Call of Cthulhu world. Its content comes from the owner's books, so none of it is here: it arrives as private
// packs (game-cthulhu-<book>), only for people the DM opened the game for.
export const world = { id: 'cthulhu', name: 'Call of Cthulhu' };
export const DATA = {};
export const file = name => { throw new Error(`This world has no data called ${name}`); };
