// The Teens in Space World Book. Its content comes from the owner's own book, so none of it is in this repo: it arrives as a pack from the
// online database (game-teensinspace-core), for everyone the DM has opened this book for. What goes where: docs/worlds/README.md
export const world = { id: 'teensinspace', name: 'Teens in Space' };
export const DATA = {};
export const file = name => { throw new Error(`This world has no data called ${name}`); };
