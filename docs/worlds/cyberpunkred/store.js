// What people save in Cyberpunk RED, and who sees it. Characters are saved like D&D's (cloud.put); everything else is a kind 'a' item with
// g: 'cyberpunkred', v: the campaign and t: camp (whoever makes it is its GM), node (something on the map), link (between two nodes),
// job, run (a netrun), fight, pc (a copy of a sheet, for the crew), roll, note, act (what somebody did to another's item),
// gm (what only the GM may know of the item named in of; never sent to anyone).
// Items are sent whole or not at all: a secret in a shared item is no secret. Put it with secret().
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { G } from './data.js';
import { fresh, patch } from './rules.js';

export { newId };
export const me = () => cloud.who()?.me.id ?? 0;
export const signedIn = () => !!cloud.who() && !cloud.who().off;
export const isDm = () => cloud.who()?.me.role === 'dm';
const people = () => [...(cloud.who()?.players || []), ...(cloud.who()?.mates || [])];
export const personName = id => (id === me() ? cloud.who()?.me?.name || 'You' : people().find(p => p.id === id)?.name || book.names?.[id] || (id === 0 ? 'The DM' : 'Someone'));
/** Whom a GM can invite: players this book is open for, and the DM. */
export const guests = () => [...new Map([...people().filter(p => p.games?.includes(G)), ...(me() !== 0 ? [{ id: 0, name: personName(0) }] : [])].filter(p => p.id !== me()).map(p => [p.id, p])).values()];

/** Who may run a printed mission beside the DM: players' numbers. Only an item of the DM's own counts, and the server looks at the same one (worker.js, mayRun). */
const runsItem = (mission, b = book) => b.all('a').find(x => x.owner === 0 && x.d.g === G && x.d.t === 'runs' && x.d.from === mission);
export const runners = (mission, b = book) => runsItem(mission, b)?.d.who || [];
/** The DM lets these players run a mission: the server gives them its pack from now on, and takes it from whoever isn't named any more. */
export function letRun(mission, who, b = book) { const had = runsItem(mission, b); if (!who.length && !had) return; if (!who.length) { b.remove(had.id, { undo: false }); return; } b.put({ id: had?.id || newId(), kind: 'a', see: 'none', d: { g: G, t: 'runs', from: mission, who } }, { undo: false }); }

/** Items of this game. b: another book (the tests use their own). */
export const items = (t, v, b = book) => b.all('a').filter(x => x.d.g === G && x.d.t === t && (v === undefined || x.d.v === v));
export const camps = () => items('camp').sort((a, b) => !!a.d.over - !!b.d.over || (b.d.made || 0) - (a.d.made || 0));
export const campOf = (id, b = book) => { const c = id && b.get(id); return c?.d?.g === G && c.d.t === 'camp' ? c : null; };
export const isGm = c => !!c && c.owner === me();
/** Everyone at the table: the GM and the players. The site's DM (0) can always look, as in the other books. */
export const table = c => [...new Set([0, c.owner, ...(c.d.who || [])])];
/** Who sees something from what's asked: 'none' (only whoever wrote it), 'crew' (everyone at the table), 'gm', or people's numbers. */
export const seeFor = (camp, sh) => (sh === 'crew' ? table(camp) : sh === 'gm' ? [camp.owner] : Array.isArray(sh) ? (sh.length ? sh.filter(n => table(camp).includes(n)) : 'none') : 'none');
const orNone = s => (Array.isArray(s) && !s.length ? 'none' : s);
/** Saves a thing in a campaign. sh: who may see it; everything starts hidden. Returns its id. */
export function put(t, camp, d, { id = newId(), sh = 'none', undo = false, b = book } = {}) { b.put({ id, kind: 'a', see: orNone(seeFor(camp, sh)), d: { ...d, g: G, t, v: camp.id, sh } }, { undo }); return id; }
/** Changes some fields of a thing, and leaves who sees it alone. */
export const change = (id, d, { undo = false, b = book } = {}) => b.put({ id, d }, { undo });
/** Shows or hides a thing, and works out again what hangs on it. */
export function share(camp, id, sh, b = book) { b.put({ id, d: { sh } }, { undo: false }); settle(camp, b); }
const gmId = id => `gm${id}`.slice(0, 24);
/** What only the GM knows of a thing: read with one argument, written with two. It never leaves the GM's own items. */
export const secretOf = (id, b = book) => { const s = b.get(gmId(id)); return s?.d?.g === G && s.d.of === id ? s.d : null; };
export const secret = (camp, id, d, b = book) => b.put({ id: gmId(id), kind: 'a', see: 'none', d: { ...d, g: G, t: 'gm', v: camp.id, of: id, sh: 'none' } }, { undo: false });

const same = (a, z) => JSON.stringify(a) === JSON.stringify(z), both = (a, z) => (a === 'none' || z === 'none' ? 'none' : orNone(a.filter(n => z.includes(n))));
/**
 * Who each of your things in a campaign goes to, worked out again: when players join or leave, and when something is shown or hidden.
 * What is inside (up), belongs to (at) or ties together (a, b) something hidden isn't sent either, whatever it's shared with.
 */
export function settle(camp, b = book) {
  const all = new Map(b.all('a').filter(i => i.d.g === G && i.d.v === camp.id && i.d.sh !== undefined).map(i => [i.id, i])), late = [], withOwner = (x, s) => (s === 'none' ? [x.owner] : [...new Set([...s, x.owner])]);
  const reach = (i, deep = 0) => { let s = i.d.t === 'gm' ? 'none' : orNone(seeFor(camp, i.d.sh)); if (deep < 6) for (const id of i.d.t === 'link' ? [i.d.a, i.d.b] : [i.d.up, i.d.at]) { const x = id && all.get(id); if (x) s = both(s, withOwner(x, reach(x, deep + 1))); } else s = 'none'; return s; };
  for (const i of all.values()) if (i.owner === b.me()) { const see = reach(i); if (!same(see, i.see)) late.push({ id: i.id, see, d: {} }); } if (late.length) b.put(late, { undo: false }); return late.length;
}
/** Takes a thing away with its secret, what's inside it, what hangs on it and its strings. Only your own. */
export function remove(camp, id, b = book) {
  const gone = new Set([id]), mine = b.all('a').filter(i => i.d.g === G && i.d.v === camp.id && i.owner === b.me()); let n = 0;
  while (n !== gone.size) { n = gone.size; for (const i of mine) if ([i.d.up, i.d.at, i.d.of, ...(i.d.t === 'link' ? [i.d.a, i.d.b] : [])].some(x => x && gone.has(x))) gone.add(i.id); } b.remove([...gone].filter(x => b.get(x)?.owner === b.me()), { undo: false });
}
/** Ends a campaign for good: everything of yours in it. The players' characters stay theirs. */
export function removeCamp(camp) { for (const c of chars()) if (c.camp === camp.id && c.owner === me()) saveChar({ ...c, camp: '' }); book.remove([...book.all('a').filter(i => i.d.g === G && i.d.v === camp.id && i.owner === me()).map(i => i.id), camp.id], { undo: false }); }

// ------------------------------------------------------------------ characters
const isPc = it => it?.data?.game === G, pcId = id => `cprpc${id}`;
export const chars = () => cloud.items().filter(isPc).map(it => ({ ...fresh(it.data.character), owner: it.owner })).sort((a, b) => a.name.localeCompare(b.name));
export const charOf = id => { const it = cloud.get(id); if (isPc(it)) return { ...fresh(it.data.character), owner: it.owner }; const p = book.get(pcId(id)); return p?.d?.g === G ? { ...fresh(p.d.ch), owner: p.owner, copy: true } : null; };
export const canEdit = c => !!c && !c.copy && (c.owner === undefined || c.owner === me() || isDm());
/** Saves a character, and the copy the crew sees. A copy of somebody else's isn't saved: send an act instead. */
export function saveChar(c) { const { owner, copy, ...ch } = c; if (copy) return; cloud.put(ch.id, { game: G, character: ch }, owner); if (owner === undefined || owner === me()) shareChar(ch); }
function shareChar(ch) {
  const camp = campOf(ch.camp), id = pcId(ch.id), had = book.get(id); if (!camp) { if (had) book.remove(id, { undo: false }); return; } const { notes, ...shown } = ch;      // private notes stay at home
  const see = table(camp), d = { g: G, t: 'pc', v: camp.id, ch: shown }; if (had && same([had.see, had.d.v, had.d.ch], [see, camp.id, shown])) return; book.put({ id, kind: 'a', see, d }, { undo: false });
}
export function removeChar(c) { cloud.remove(c.id); if (book.get(pcId(c.id))) book.remove(pcId(c.id), { undo: false }); }
/** The crew of a campaign: your own sheets as they are now, the others as shared. */
export function crewOf(camp) {
  const out = new Map(); for (const p of items('pc', camp.id)) out.set(p.d.ch.id, { ...fresh(p.d.ch), owner: p.owner, copy: true }); for (const c of chars()) if (c.camp === camp.id) out.set(c.id, c); else if (!out.get(c.id)?.copy) out.delete(c.id);
  return [...out.values()].filter(c => c.owner === undefined || table(camp).includes(c.owner)).sort((a, b) => a.name.localeCompare(b.name));
}

// ------------------------------------------------------------------ doing something to somebody else's item
const DO = { pc: (c, a) => (a.k === 'patch' ? patch(c, a.p) : undefined) };      // rules.js diff(): a fight changes a sheet on whatever page its owner is
/** What an act does. t: the kind of item it's for ('job', 'fight', 'run'..., or 'pc' for a character). f(d, a, by) gives the changed fields; for 'pc', f(character, a, by) gives the whole character. Several files may each answer their own k: give undefined for the others. */
export const onAct = (t, f) => { const was = DO[t]; DO[t] = was ? (d, a, by) => f(d, a, by) ?? was(d, a, by) : f; };
/** Changes an item, whoever owns it. Your own at once; somebody else's by a note that their page puts in. to: an item, or a character from crewOf(). a: { k: 'take', ... } */
export function act(camp, to, a) {
  const isChar = !to.kind, t = isChar ? 'pc' : to.d.t, id = isChar ? pcId(to.id) : to.id; if (!DO[t]) return false;
  if (isChar ? !to.copy : to.owner === me()) { if (isChar) { const c = DO.pc(fresh(to), a, me()); if (c) saveChar({ ...c, owner: to.owner }); } else { const d = DO[t](to.d, a, me()); if (d) change(to.id, d); } return true; }
  put('act', camp, { ...a, to: id, on: t, when: Date.now() }, { sh: [to.owner, me()] }); return true;
}
/** Takes in what others did to your items, and clears away your own notes once they're in. Call it when something arrived. */
export function foldActs() {
  const acts = items('act').sort((a, b) => a.d.when - b.d.when);
  for (const id of new Set(acts.map(a => a.d.to))) {
    const it = book.get(id); if (!it || it.owner !== me() || !DO[it.d.t]) continue; const home = it.d.t === 'camp' ? id : it.d.v, camp = campOf(home), here = acts.filter(a => a.d.to === id), done = it.d.done || [], late = here.filter(a => !done.includes(a.id) && a.d.v === home && camp && table(camp).includes(a.owner)); if (!late.length) continue;
    const seen = [...done.filter(x => here.some(a => a.id === x)), ...late.map(a => a.id)].slice(-200);
    if (it.d.t === 'pc') { let c = charOf(it.d.ch.id); if (!c || c.copy) continue; const not = new Set(); for (const a of late) { const n = DO.pc(c, a.d, a.owner); if (n) c = n; else not.add(a.id); } if (not.size === late.length) continue; change(id, { done: seen.filter(x => !not.has(x)) }); saveChar(c); }      // one that nobody here knows waits until its file is there: pages.js fetches it
    else { let d = it.d; for (const a of late) d = { ...d, ...DO[it.d.t](d, a.d, a.owner) }; change(id, { ...d, done: seen }); }
  }
  const old = acts.filter(a => a.owner === me() && (!book.get(a.d.to) || (book.get(a.d.to).d.done || []).includes(a.id))); if (old.length) book.remove(old.map(a => a.id), { undo: false });
}
/** The files that know what waits for your items: whatever page is open, they are fetched before it's taken in. */
const ANSWERS = { pc: 'sheet', job: 'pins', camp: 'pins', fight: 'fight', ride: 'fight', run: 'net', order: 'market' };
export const needed = (b = book) => [...new Set(b.all('a').filter(a => a.d.g === G && a.d.t === 'act' && b.get(a.d.to)?.owner === me() && !(b.get(a.d.to).d.done || []).includes(a.id) && !(a.d.on === 'pc' && a.d.k === 'patch')).map(a => ANSWERS[a.d.on]).filter(Boolean))];
/** Once per visit: your copies and shared things are up to date. */
export function tidyUp() { if (!signedIn()) return; for (const c of chars()) if (c.owner === me() && c.camp) shareChar((({ owner, ...ch }) => ch)(c)); for (const camp of camps()) settle(camp); foldActs(); }

// ------------------------------------------------------------------ rolls the table sees
/** Puts a roll in the campaign's log. sh: 'crew', or 'none' for a hidden one. d: { who, title, said, ok } */
export function tellRoll(camp, d, { sh = 'crew' } = {}) { if (!camp) return; put('roll', camp, { ...d, when: Date.now() }, { sh }); const mine = items('roll', camp.id).filter(r => r.owner === me()).sort((a, b) => b.d.when - a.d.when).slice(30); if (mine.length) book.remove(mine.map(r => r.id), { undo: false }); }
export const rollsOf = camp => items('roll', camp.id).sort((a, b) => b.d.when - a.d.when);
