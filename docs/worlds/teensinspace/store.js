// What people save in Teens in Space, and who sees it. Characters are saved like D&D's (cloud.put); everything else is a kind 'a' item with
// g: 'teensinspace' and t: camp (a campaign; whoever makes it is its GM), pc (a copy of a sheet, for the crew), ship, act (what a crewmate did
// to the ship), gauge, roll, b (bubble), p (pin), s (string), j (journal line), gm (a secret text that belongs to of, see 'none').
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { G } from './data.js';
import { fresh, freshShip, startParts, shipParts, heatMax, heatNow, lostNow } from './rules.js';

export { newId };
export const me = () => cloud.who()?.me.id ?? 0;
export const signedIn = () => !!cloud.who() && !cloud.who().off;
export const isDm = () => cloud.who()?.me.role === 'dm';
const people = () => [...(cloud.who()?.players || []), ...(cloud.who()?.mates || [])];
export const personName = id => (id === me() ? cloud.who()?.me?.name || 'You' : people().find(p => p.id === id)?.name || book.names?.[id] || (id === 0 ? 'The DM' : 'Someone'));
/** Whom a GM can invite: players this book is open for, and the DM. */
export const guests = () => [...new Map([...people().filter(p => p.games?.includes(G)), ...(me() !== 0 ? [{ id: 0, name: personName(0) }] : [])].filter(p => p.id !== me()).map(p => [p.id, p])).values()];

/** Items of this game. b: another book (the example story and the tests use their own). */
export const items = (t, v, b = book) => b.all('a').filter(x => x.d.g === G && x.d.t === t && (v === undefined || x.d.v === v));
export const camps = () => items('camp').sort((a, b) => !!a.d.over - !!b.d.over || (b.d.made || 0) - (a.d.made || 0));
export const campOf = id => { const c = id && book.get(id); return c?.d?.g === G && c.d.t === 'camp' ? c : null; };
export const isGm = c => !!c && c.owner === me();
/** Everyone at the table: the GM and the players. The site's DM (0) can always look, as in the other books. */
export const table = c => [...new Set([0, c.owner, ...(c.d.who || [])])];
/** Who sees something from what's asked: 'none', 'crew' (everyone at the table), 'gm' (only the GM), or people's numbers. */
export const seeFor = (camp, sh) => (sh === 'crew' ? table(camp) : sh === 'gm' ? [camp.owner] : Array.isArray(sh) ? (sh.length ? [...sh] : 'none') : 'none');
export function put(t, camp, d, { id = newId(), sh = 'crew', undo = false, b = book } = {}) { b.put({ id, kind: 'a', see: seeFor(camp, sh), d: { ...d, g: G, t, v: camp.id, sh } }, { undo }); return id; }
const STORY = ['b', 'p', 's'], same = (a, z) => JSON.stringify(a) === JSON.stringify(z), both = (a, z) => (a === 'none' || z === 'none' ? 'none' : (x => (x.length ? x : 'none'))(a.filter(n => z.includes(n))));
/**
 * Who each of your things in a campaign goes to, worked out again: when players join or leave, and when something is shown or hidden.
 * What's pinned on a hidden board, or tied to something hidden, isn't sent to anyone either, whatever it's shared with.
 */
export function settle(camp, b = book) {
  const all = new Map(b.all('a').filter(i => i.d.g === G && i.d.v === camp.id && i.d.sh !== undefined).map(i => [i.id, i])), late = [];
  const withOwner = (x, s) => (s === 'none' ? [x.owner] : [...new Set([...s, x.owner])]);
  const reach = (i, deep = 0) => { let s = seeFor(camp, i.d.sh); const on = i.d.t === 'p' ? [i.d.up] : i.d.t === 's' && deep < 3 ? [i.d.a, i.d.b] : []; for (const id of on) { const x = all.get(id); if (x && STORY.includes(x.d.t)) s = both(s, withOwner(x, reach(x, deep + 1))); } return s; };
  for (const i of all.values()) if (i.owner === b.me()) { const see = reach(i); if (!same(see, i.see)) late.push({ id: i.id, see, d: {} }); } if (late.length) b.put(late, { undo: false }); return late.length;
}

// ------------------------------------------------------------------ characters
const isPc = it => it?.data?.game === G;
export const chars = () => cloud.items().filter(isPc).map(it => ({ ...fresh(it.data.character), owner: it.owner })).sort((a, b) => a.name.localeCompare(b.name));
export const charOf = id => { const it = cloud.get(id); if (isPc(it)) return { ...fresh(it.data.character), owner: it.owner }; const p = book.get(`tspc${id}`); return p?.d?.g === G ? { ...fresh(p.d.ch), owner: p.owner, copy: true } : null; };
export const canEdit = c => !!c && !c.copy && (c.owner === undefined || c.owner === me() || isDm());
export function saveChar(c) {
  const { owner, copy, ...ch } = c; if (copy) return; cloud.put(ch.id, { game: G, character: ch }, owner); if (owner === undefined || owner === me()) share(ch);
}
/** The copy the crew sees: only while the character is in a campaign. */
function share(ch) {
  const camp = campOf(ch.camp), id = `tspc${ch.id}`, had = book.get(id); if (!camp) { if (had) book.remove(id, { undo: false }); return; }
  const see = table(camp), d = { g: G, t: 'pc', v: camp.id, ch }; if (had && JSON.stringify([had.see, had.d.v, had.d.ch]) === JSON.stringify([see, camp.id, ch])) return; book.put({ id, kind: 'a', see, d }, { undo: false });
}
export function removeChar(c) { cloud.remove(c.id); if (book.get(`tspc${c.id}`)) book.remove(`tspc${c.id}`, { undo: false }); }
/** The crew of a campaign: your own sheets as they are now, the others as shared. */
export function crewOf(camp) {
  const out = new Map(); for (const p of items('pc', camp.id)) out.set(p.d.ch.id, { ...fresh(p.d.ch), owner: p.owner, copy: true }); for (const c of chars()) if (c.camp === camp.id) out.set(c.id, c); else if (!out.get(c.id)?.copy) out.delete(c.id);
  return [...out.values()].filter(c => c.owner === undefined || table(camp).includes(c.owner)).sort((a, b) => a.name.localeCompare(b.name));
}
/** Once per visit: your copies and shared things are up to date. */
export function tidyUp() { if (!signedIn()) return; for (const c of chars()) if (c.owner === me() && c.camp) share((({ owner, ...ch }) => ch)(c)); for (const camp of camps()) { settle(camp); const old = items('hp', camp.id).filter(h => h.owner === me() && !book.get(h.d.of)); if (old.length) book.remove(old.map(h => h.id), { undo: false }); } foldActs(); }

// ------------------------------------------------------------------ the ship: one for each campaign
export const shipItem = camp => items('ship', camp.id).sort((a, b) => a.id.localeCompare(b.id))[0] || null;
export const actsOf = ship => items('act').filter(a => a.d.ship === ship.id).map(a => ({ id: a.id, owner: a.owner, ...a.d }));
export function makeShip(camp, d) { const id = newId(); put('ship', camp, freshShip({ parts: startParts(), ...d }), { id }); return id; }
/** The ship as it is now: { it, d, parts, max, heat, gifts, mine } */
export function shipOf(camp) {
  const it = shipItem(camp); if (!it) return null; const crew = crewOf(camp), acts = actsOf(it), d = freshShip({ ...it.d, lost: lostNow(it.d, acts) });
  const gifts = crew.flatMap(c => c.gifts.filter(g => g.ship === it.id).map(g => ({ ...g, by: c.id }))), fixes = crew.flatMap(c => c.fixes.filter(f => f.ship === it.id)), parts = shipParts(d, gifts, fixes), max = heatMax(parts);
  return { it, d, parts, max, heat: heatNow(it.d, acts, max), gifts, crew, mine: it.owner === me() };
}
export const setShip = (it, d) => book.put({ id: it.id, d }, { undo: false });
/** Heat or a loss. The ship's keeper changes it directly; from others it goes along as a note that everyone counts in. */
export function act(camp, ship, a) {
  if (!ship.mine) return put('act', camp, { ...a, ship: ship.it.id, at: Date.now() });
  foldActs(); const d = freshShip(shipItem(camp).d), acts = [{ id: 'x', at: Date.now(), ...a }]; setShip(ship.it, { heat: heatNow({ ...d, done: [] }, acts, ship.max), lost: lostNow({ ...d, done: [] }, acts) });
}
/** The keeper takes in what the others did; they then clear away their notes. */
export function foldActs() {
  for (const it of items('ship')) {
    const acts = actsOf(it), done = it.d.done || [], camp = campOf(it.d.v);
    if (it.owner === me() && camp) { const s = shipOf(camp), late = acts.filter(a => !done.includes(a.id)), keep = done.filter(x => acts.some(a => a.id === x)); if (late.length || keep.length !== done.length) setShip(it, { heat: s.heat, lost: s.d.lost, done: [...keep, ...late.map(a => a.id)].slice(-200) }); }
    const old = acts.filter(a => a.owner === me() && done.includes(a.id)); if (old.length) book.remove(old.map(a => a.id), { undo: false });
  }
}

// ------------------------------------------------------------------ rolls the table sees
export function tellRoll(camp, d) {
  put('roll', camp, { ...d, at: Date.now() }); const mine = items('roll', camp.id).filter(r => r.owner === me()).sort((a, b) => b.d.at - a.d.at).slice(12); if (mine.length) book.remove(mine.map(r => r.id), { undo: false });
}
