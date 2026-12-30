// Pictures to trace (a scan, a sketch, an old map). They stay in this browser and go nowhere: not to a campaign, not in a file, not on the finished map. The drawing only knows where its picture lies: floor.trace = { id, at: [x, y], w, h, see: 0 to 1, off }.
import { site } from './store.js';
const MINE = `${site ? site.me : 'pc'}:`, KEPT = new Map(), MOST = 3600; let db = null;
const open = () => (db ||= new Promise((ok, no) => { const q = indexedDB.open('worldbook-trace', 1); q.onupgradeneeded = () => q.result.createObjectStore('pics'); q.onsuccess = () => ok(q.result); q.onerror = () => no(new Error('This browser can’t keep the picture.')); }));
const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('pics', mode), r = fn(t.objectStore('pics')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(new Error('This browser has no room left for the picture.')); }); };
/** Keeps a picture file, made smaller when it's very big. Gives { id, w, h } in dots. */
export async function keep(file) {
  if (!/^image\//.test(file.type)) throw new Error('Choose a picture: a PNG, JPG or WebP. From a PDF, take a screenshot of the page.'); let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error('This picture can’t be opened. Try a PNG or JPG.'); }
  const k = Math.min(1, MOST / Math.max(bmp.width, bmp.height)), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(bmp.width * k)), height: Math.max(1, Math.round(bmp.height * k)) }), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/webp', .86)), id = `pic${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`; await run('readwrite', s => s.put({ blob, when: Date.now() }, MINE + id)); KEPT.set(id, c); return { id, w: c.width, h: c.height };
}
/** The picture to draw with, or null while it's coming (then `ready` is called) or when it isn't on this computer (then missing(id) is true). */
export function picture(id, ready) { if (KEPT.has(id)) return KEPT.get(id); KEPT.set(id, null); run('readonly', s => s.get(MINE + id)).then(async o => { if (!o) { KEPT.set(id, false); ready(); return; } KEPT.set(id, await createImageBitmap(o.blob)); ready(); }).catch(() => { KEPT.set(id, false); ready(); }); return null; }
export const missing = id => KEPT.get(id) === false;
/** Pictures no drawing of this person uses any more go after two days. */
export async function sweep(used) { const keys = await run('readonly', s => s.getAllKeys()); for (const k of keys) if (String(k).startsWith(MINE) && !used.has(String(k).slice(MINE.length))) { const o = await run('readonly', s => s.get(k)); if (o && Date.now() - o.when > 2 * 864e5) await run('readwrite', s => s.delete(k)); } }
