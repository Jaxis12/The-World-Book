// Lancer. Its content comes from bought books, so none of it is here: data.js reads it from the private packs.
export const world = { id: 'lancer', name: 'Lancer' };
/** No data files in the open: tests/test_layout.mjs wants every JSON file of a world listed here. */
export const DATA = {};
export const file = name => { throw new Error(`This world has no data called ${name}`); };
