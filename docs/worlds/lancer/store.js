// What people save in this game, and who sees it. Characters go through cloud.put; everything else is an item of kind 'a' with g: this game's id,
// v: the campaign, and t: camp (whoever makes it is its game master), place, pc (a copy of a sheet for the crew), roll, act (what somebody did to
// another's item), gm (what only the game master may know of the item named in `of`). New kinds need no new code here: put('note', camp, {...}).
// THE RULE: an item is sent whole or not at all. A secret in a shared item is no secret, even if no page draws it. Use secret().
// Why: systems/foundation.md, "Who sees what" and "Two people at once"; systems/story.md, "A campaign any player can run".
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
/** Whom a game master can invite: everybody with a code, and the site's DM. Codes are given out by the site's DM only. */
export const guests = () => [...new Map([...people(), ...(me() !== 0 ? [{ id: 0, name: personName(0) }] : [])].filter(p => p.id !== me()).map(p => [p.id, p])).values()];

// ------------------------------------------------------------------ campaigns, and things in them. b: another book (the tests use their own)
export const items = (t, v, b = book) => b.all('a').filter(x => x.d.g === G && x.d.t === t && (v === undefined || x.d.v === v));
export const camps = () => items('camp').sort((a, b) => !!a.d.over - !!b.d.over || (b.d.made || 0) - (a.d.made || 0));
export const campOf = (id, b = book) => { const c = id && b.get(id); return c?.d?.g === G && c.d.t === 'camp' ? c : null; };
/** Ask this everywhere, never "is it the site's DM?": somebody runs one campaign and plays in the next. */
export const isGm = c => !!c && c.owner === me();
/** Everyone at the table. The site's DM (0) can always look. */
export const table = c => [...new Set([0, c.owner, ...(c.d.who || [])])];
const orNone = s => (Array.isArray(s) && !s.length ? 'none' : s), same = (a, z) => JSON.stringify(a) === JSON.stringify(z), both = (a, z) => (a === 'none' || z === 'none' ? 'none' : orNone(a.filter(n => z.includes(n))));
/** Who gets something, from what's asked: 'none' (only whoever wrote it), 'crew' (the table), 'gm', or people's numbers. */
export const seeFor = (camp, sh) => (sh === 'crew' ? table(camp) : sh === 'gm' ? [camp.owner] : Array.isArray(sh) ? orNone(sh.filter(n => table(camp).includes(n))) : 'none');
export function newCamp(name, who = []) { const id = newId(); book.put({ id, kind: 'a', see: [...new Set([0, me(), ...who])], d: { g: G, t: 'camp', name: name || 'A campaign', who, over: false, made: Date.now() } }, { undo: false }); return id; }
/** Who plays. Changing it works out again who gets everything in the campaign. */
export function invite(camp, who) { book.put({ id: camp.id, see: [...new Set([0, camp.owner, ...who])], d: { who } }, { undo: false }); settle(campOf(camp.id)); }
/** Saves a thing in a campaign. Everything starts hidden. Returns its id. */
export function put(t, camp, d, { id = newId(), sh = 'none', undo = false, b = book } = {}) { b.put({ id, kind: 'a', see: seeFor(camp, sh), d: { ...d, g: G, t, v: camp.id, sh } }, { undo }); return id; }
export const change = (id, d, { undo = false, b = book } = {}) => b.put({ id, d }, { undo });
/** Shows or hides a thing, and works out again what hangs on it. */
export function share(camp, id, sh, b = book) { b.put({ id, d: { sh } }, { undo: false }); settle(camp, b); }
const gmId = id => `gm${id}`.slice(0, 24);
/** What only the game master knows of a thing. */
export const secretOf = (id, b = book) => { const s = b.get(gmId(id)); return s?.d?.g === G && s.d.of === id ? s.d : null; };
export const secret = (camp, id, d, b = book) => b.put({ id: gmId(id), kind: 'a', see: 'none', d: { ...d, g: G, t: 'gm', v: camp.id, of: id, sh: 'none' } }, { undo: false });
/** Who each of your things goes to, worked out again: when players join or leave, and when something is shown or hidden. What's inside something hidden (up) isn't sent either. */
export function settle(camp, b = book) {
  const all = new Map(b.all('a').filter(i => i.d.g === G && i.d.v === camp.id && (i.d.sh !== undefined || i.d.t === 'pc')).map(i => [i.id, i])), late = [];
  const reach = (i, deep = 0) => { if (deep > 6) return 'none'; let s = i.d.t === 'gm' ? 'none' : i.d.t === 'pc' ? table(camp) : seeFor(camp, i.d.sh); const x = i.d.up && all.get(i.d.up); if (x) { const r = reach(x, deep + 1); s = both(s, r === 'none' ? [x.owner] : [...new Set([...r, x.owner])]); } return s; };
  for (const i of all.values()) if (i.owner === b.me()) { const see = reach(i); if (!same(see, i.see)) late.push({ id: i.id, see, d: {} }); } if (late.length) b.put(late, { undo: false }); return late.length;
}
/** Somebody came, left or was taken out while your page was open: what you shared goes to who is at the table now. Of a campaign you're not in any more, nothing of yours goes to anybody. */
export function reseat(b = book) {
  if (!signedIn() || b.seq < 0) return; for (const c of camps()) settle(c, b); const lost = b.all('a').filter(i => i.d.g === G && i.owner === b.me() && i.d.v && !campOf(i.d.v, b));
  const pcs = lost.filter(i => i.d.t === 'pc').map(i => i.id), rest = lost.filter(i => i.d.t !== 'pc' && i.see !== 'none').map(i => ({ id: i.id, see: 'none', d: {} })); if (pcs.length) b.remove(pcs, { undo: false }); if (rest.length) b.put(rest, { undo: false });
  for (const c of chars()) if (c.owner === me() && c.camp && campOf(c.camp, b) && !b.get(pcId(c.id))) shareChar((({ owner, ...ch }) => ch)(c));      // invited again
}
/** Takes a thing away with its secret and what's inside it. Only your own. */
export function remove(camp, id, b = book) {
  const gone = new Set([id]), mine = b.all('a').filter(i => i.d.g === G && i.d.v === camp.id && i.owner === b.me()); let n = 0;
  while (n !== gone.size) { n = gone.size; for (const i of mine) if (gone.has(i.d.up) || gone.has(i.d.of)) gone.add(i.id); } b.remove([...gone].filter(x => b.get(x)?.owner === b.me()), { undo: false });
}
/** Ends a campaign for good: everything of yours in it. The players' characters stay theirs. */
export function removeCamp(camp) { for (const c of chars()) if (c.camp === camp.id && c.owner === me()) saveChar({ ...c, camp: '' }); book.remove([...book.all('a').filter(i => i.d.g === G && i.d.v === camp.id && i.owner === me()).map(i => i.id), camp.id], { undo: false }); }
/** The site's DM lets these players run a published campaign: from now on the server gives them its pack dm-<id>-<campaign>. From anybody else this opens nothing. */
export function letRun(campaign, who, b = book) {
  const had = b.all('a').find(x => x.owner === 0 && x.d.g === G && x.d.t === 'runs' && x.d.from === campaign);
  if (!who.length) { if (had) b.remove(had.id, { undo: false }); return; } b.put({ id: had?.id || newId(), kind: 'a', see: 'none', d: { g: G, t: 'runs', from: campaign, who } }, { undo: false });
}

// ------------------------------------------------------------------ characters
const isPc = it => it?.data?.game === G, pcId = id => `pc${id}`.slice(0, 24);
export const chars = () => cloud.items().filter(isPc).map(it => ({ ...fresh(it.data.character), owner: it.owner })).sort((a, b) => a.name.localeCompare(b.name));
/** Somebody else's character in a campaign is always the copy they share, for the site's DM too: that one is as it is now, and a change to it goes as a note, so their page and the table see it within seconds. */
export const charOf = id => { const it = cloud.get(id), p = book.get(pcId(id)); if (isPc(it) && (it.owner === undefined || it.owner === me() || p?.d?.g !== G)) return { ...fresh(it.data.character), owner: it.owner }; return p?.d?.g === G ? { ...fresh(p.d.ch), owner: p.owner, copy: true } : null; };
/** The server lets only the character's own player and the site's DM save it. A game master changes it with act(). */
export const canEdit = c => !!c && !c.copy && (c.owner === undefined || c.owner === me() || isDm());
/** Saves a character, and the copy the crew sees. game marks it as this game's: without it, it turns up in D&D. */
export function saveChar(c) { const { owner, copy, ...ch } = c; if (copy) return; cloud.put(ch.id, { game: G, character: ch }, owner); if (owner === undefined || owner === me()) shareChar(ch); }
function shareChar(ch) {
  const camp = campOf(ch.camp), id = pcId(ch.id), had = book.get(id); if (!camp) { if (had) book.remove(id, { undo: false }); return; }
  const { notes, ...rest } = ch, shown = { ...rest, mechs: JSON.stringify(rest.mechs || []) }, see = table(camp); if (had && same([had.see, had.d.v, had.d.ch], [see, camp.id, shown])) return;      // private notes stay at home
  book.put({ id, kind: 'a', see, d: { g: G, t: 'pc', v: camp.id, ch: shown } }, { undo: false });
}
export function removeChar(c) { cloud.remove(c.id); if (book.get(pcId(c.id))) book.remove(pcId(c.id), { undo: false }); }
/** The crew: somebody who is invited AND was put in by their own player. Your own sheets as they are now, the others as shared. */
export function crewOf(camp) {
  const out = new Map(); for (const p of items('pc', camp.id)) out.set(p.d.ch.id, { ...fresh(p.d.ch), owner: p.owner, copy: true });
  for (const c of chars()) if (c.owner !== undefined && c.owner !== me() && book.get(pcId(c.id))) continue; else if (c.camp === camp.id) out.set(c.id, c); else if (!out.get(c.id)?.copy) out.delete(c.id); return [...out.values()].filter(c => c.owner === undefined || table(camp).includes(c.owner)).sort((a, b) => a.name.localeCompare(b.name));
}

// ------------------------------------------------------------------ doing something to somebody else's item: a note, which their own page puts in
const DO = { pc: (c, a) => (a.k === 'patch' ? patch(c, a.p) : undefined), gift: (d, a, by) => (a.k === 'for' && d.party && mayPass(d, by) && (!a.who || crewOf(campOf(d.v)).some(c => c.id === a.who)) ? { for: a.who || '' } : undefined) };
/** Something handed to the whole party: anybody at the table says who gets it while it's nobody's. After that only that pilot's player or the game master passes it on. d: the gift */
export const mayPass = (d, by = me()) => { const camp = campOf(d.v), c = d.for && camp && crewOf(camp).find(x => x.id === d.for); return !!camp && (!c || by === camp.owner || (c.owner ?? me()) === by); };
/** The pilot who has a gift. For you it changes at once, also before the game master's page has taken it in. */
export const holderOf = g => items('act', g.d.v).filter(a => a.d.to === g.id && a.owner === me() && a.d.k === 'for' && !(g.d.done || []).includes(a.id)).sort((a, b) => a.d.when - b.d.when).at(-1)?.d.who ?? g.d.for;
/** What an act does to a kind of item. f(d, act, by) gives the changed fields, or undefined for "not mine". Check here whether `by` may do it: this is the only guard. */
export const onAct = (t, f) => { const was = DO[t]; DO[t] = was ? (d, a, by) => f(d, a, by) ?? was(d, a, by) : f; };
/** Your own item changes at once, somebody else's by a note. to: an item, or a character from crewOf(). a: { k: 'patch', p: diff(before, after) } */
export function act(camp, to, a) {
  const isChar = !to.kind, t = isChar ? 'pc' : to.d.t, id = isChar ? pcId(to.id) : to.id; if (!DO[t]) return false;
  if (isChar ? !to.copy : to.owner === me()) { if (isChar) { const c = DO.pc(fresh(to), a, me()); if (c) saveChar({ ...c, owner: to.owner }); } else { const d = DO[t](to.d, a, me()); if (d) change(to.id, d); } return true; }
  put('act', camp, { ...a, ...(isChar && a.p ? { p: JSON.stringify(a.p) } : {}), to: id, on: t, when: Date.now() }, { sh: [to.owner, me()] }); return true;
}
/** Takes in what others did to your items, each note once (`done`), and clears away your own notes that are in. Only people at the table count. */
export function foldActs() {
  const acts = items('act').sort((a, b) => a.d.when - b.d.when);
  for (const id of new Set(acts.map(a => a.d.to))) {
    const it = book.get(id); if (!it || it.owner !== me() || !DO[it.d.t]) continue; const camp = campOf(it.d.t === 'camp' ? id : it.d.v), done = it.d.done || [], here = acts.filter(a => a.d.to === id), late = here.filter(a => !done.includes(a.id) && camp && a.d.v === camp.id && table(camp).includes(a.owner)); if (!late.length) continue;
    const seen = [...done.filter(x => here.some(a => a.id === x)), ...late.map(a => a.id)].slice(-200);
    if (it.d.t === 'pc') { let c = charOf(it.d.ch.id); if (!c || c.copy) continue; for (const a of late) c = DO.pc(c, a.d, a.owner) || c; change(id, { done: seen }); saveChar(c); } else { let d = it.d; for (const a of late) d = { ...d, ...DO[it.d.t](d, a.d, a.owner) }; change(id, { ...d, done: seen }); }
  }
  const old = acts.filter(a => a.owner === me() && (!book.get(a.d.to) || (book.get(a.d.to).d.done || []).includes(a.id))); if (old.length) book.remove(old.map(a => a.id), { undo: false });
}
/** Once per visit: your copies and shared things are up to date. */
export function tidyUp() { if (!signedIn()) return; for (const c of chars()) if (c.owner === me() && c.camp) shareChar((({ owner, ...ch }) => ch)(c)); reseat(); foldActs(); }

// ------------------------------------------------------------------ rolls the table sees. The dice themselves: systems/starters/dice.js
/** Puts a roll in the campaign's log, and keeps your newest 30. sh: 'crew', or 'none' for a hidden one. */
export function tellRoll(camp, d, { sh = 'crew' } = {}) { if (!camp) return; put('roll', camp, { ...d, when: Date.now() }, { sh }); const mine = rollsOf(camp).filter(r => r.owner === me()).slice(30); if (mine.length) book.remove(mine.map(r => r.id), { undo: false }); }
export const rollsOf = camp => items('roll', camp.id).sort((a, b) => b.d.when - a.d.when);
