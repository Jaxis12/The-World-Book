// The pages of this world, and what opens each address (see worlds/dnd/pages.js for a full one).
let DB = null;
const PAGES = {
  // monsters: (parts, params, site) => ...,
};
/** Everything the pages need, read once. */
export async function open() { DB = {}; return DB; }
/** Which section a page belongs to, for the menu. */
export const sectionOf = ([a]) => a || '';
/** Brings in what only the DM or the players get. False if somebody turned the page meanwhile. */
export async function prepare() { return true; }
/** Opens a page. False if there's no such page. */
export function show(parts, params) { if (!Object.hasOwn(PAGES, parts[0])) return false; PAGES[parts[0]](parts, params, { DB }); return true; }
