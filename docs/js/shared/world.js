// The world that's open. There's one for now; when the bookshelf comes, this is the only place that chooses. Shared code asks here where a world's data is.
import { world, DATA, file, fix } from '../../worlds/dnd/world.js';
export { world, DATA, file };
/** A piece of the world's data, read in the browser. */
export async function data(name) { const r = await fetch(file(name)); if (!r.ok) throw new Error(String(r.status)); return fix(name, await r.json()); }
