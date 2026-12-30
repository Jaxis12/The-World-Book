// Something that changes during play: a bridge collapses, a room floods, a lever opens a door. The drawing holds how the floor is now, and for each change only what's different afterwards, so whatever you change later in the drawing changes in both. Knows nothing about the page.
// d.changes: [{ id, name, note, floor, by?: [c, r], then: { rooms, things, marks, stairs: { set: [...], gone: [ids] }, doors, walls, paint, heights: { set: {...}, gone: [keys] } } }]
// While somebody draws "afterwards", d.as = { id, floor, stairs } keeps how it is now, and the floor itself holds how it will be.
import { newId } from './model.js';
const LISTS = ['rooms', 'things', 'marks'], MAPS = ['doors', 'walls', 'paint', 'heights'], same = (a, b) => JSON.stringify(a) === JSON.stringify(b), clone = o => structuredClone(o), areas = l => l.filter(m => m.kind === 'area');
const listOf = (a, b) => ({ set: b.filter(o => !same(o, a.find(q => q.id === o.id))), gone: a.filter(o => !b.some(q => q.id === o.id)).map(o => o.id) }), mapOf = (a, b) => ({ set: Object.fromEntries(Object.entries(b).filter(([k, v]) => !same(v, a[k]))), gone: Object.keys(a).filter(k => b[k] === undefined) });
const overList = (a, t) => { if (!t) return a; const new1 = new Map(t.set.map(o => [o.id, clone(o)])), out = a.filter(o => !t.gone.includes(o.id)).map(o => { const n = new1.get(o.id); new1.delete(o.id); return n || o; }); return [...out, ...new1.values()]; }, overMap = (a, t) => { if (!t) return a; const o = { ...a, ...clone(t.set) }; for (const k of t.gone) delete o[k]; return o; };
const slim = t => Object.fromEntries(Object.entries(t).filter(([, v]) => v.gone.length || (Array.isArray(v.set) ? v.set.length : Object.keys(v.set).length)));
/** The most changes one map can have. */
export const MANY = 20;
export function add(d, floor, name) { const c = { id: newId('c'), name, note: '', floor, then: {} }; (d.changes ||= []).push(c); return c; }
/** The drawing with this change made, to draw in. */
export function enter(d, id) {
  const o = clone(leave(d)), c = o.changes?.find(x => x.id === id), f = c && o.floors.find(x => x.id === c.floor); if (!f) return o; o.as = { id, floor: clone(f), stairs: clone(o.stairs) }; for (const n of LISTS) f[n] = overList(f[n], c.then[n]); for (const n of MAPS) f[n] = overMap(f[n], c.then[n]); o.stairs = overList(o.stairs, c.then.stairs); return o;
}
/** The drawing as it is kept: how it is now, with what's different put in the change. Other marks than special areas belong to how it is now. */
export function leave(d) {
  if (!d.as) return d; const { as, ...rest } = d, now = d.floors.find(f => f.id === as.floor.id), t = {}; if (!now) return { ...rest, stairs: as.stairs, floors: [...d.floors, as.floor] };
  for (const n of LISTS) t[n] = n === 'marks' ? listOf(areas(as.floor[n]), areas(now[n])) : listOf(as.floor[n], now[n]); for (const n of MAPS) t[n] = mapOf(as.floor[n], now[n]); t.stairs = listOf(as.stairs, d.stairs);
  return { ...rest, stairs: as.stairs, floors: d.floors.map(f => (f === now ? as.floor : f)), changes: (d.changes || []).map(c => (c.id === as.id ? { ...c, then: slim(t) } : c)) };
}
export const empty = c => !Object.keys(c.then).length;
/** Without the changes of a floor that's gone. */
export function tidyChanges(d) { if (!d.changes) return; d.changes = d.changes.filter(c => d.floors.some(f => f.id === c.floor)); if (!d.changes.length && !d.as) delete d.changes; }
/** Is this saved list of changes sound? floorOk(floor, stairs): the check every floor goes through. */
export function sound(d, floorOk) {
  const word = v => v === undefined || typeof v === 'string' && v.length < 5000, l = d.changes; if (l === undefined) return true; if (!Array.isArray(l) || l.length > MANY || new Set(l.map(c => c?.id)).size !== l.length) return false;
  return l.every(c => c && /^[a-z0-9]{1,40}$/.test(c.id) && word(c.name) && word(c.note) && d.floors.some(f => f.id === c.floor) && (c.by === undefined || Array.isArray(c.by) && c.by.length === 2 && c.by.every(Number.isInteger)) && c.then && typeof c.then === 'object' && Object.entries(c.then).every(([n, t]) => t && Array.isArray(t.gone) && t.gone.every(x => typeof x === 'string') && (MAPS.includes(n) ? t.set && typeof t.set === 'object' && !Array.isArray(t.set) : [...LISTS, 'stairs'].includes(n) && Array.isArray(t.set))) && (() => { try { const e = enter(d, c.id); return floorOk(e.floors.find(f => f.id === c.floor), e.stairs); } catch { return false; } })());
}
