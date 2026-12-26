// The Cyberpunk RED World Book. Its content comes from the owner's own books, so none of it is in this repo: it arrives as packs from the
// online database (game-cyberpunkred-<book>), for everyone the DM has opened this book for. What goes where: docs/worlds/README.md
export const world = { id: 'cyberpunkred', name: 'Cyberpunk RED' };
export const DATA = {};
export const file = name => { throw new Error(`This world has no data called ${name}`); };
