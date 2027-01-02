// The sums of giving and trading, and of what a player may have in a bag: no page code, because the Worker (cloud/exchange.js, cloud/worker.js) counts with this same file.
//
// A deal is a saved thing of kind 'a', { g: 'dnd', t: 'deal' }, that only the server writes, so it's never in two states at once:
//   camp   'main' or the campaign's id      st   open (asked), back (answered), done, no
//   a, b   the two sides: { c: the character's id, or 'dm', o: whose it is, name, things: [...], cp }. a made the offer. In a gift b gives nothing.
// Nothing moves before it's done. Then what somebody gets comes as a parcel, which their book takes in once (ch.got), and what they gave is taken out once (ch.gave).
// The server does that second part too, whenever the character is saved: an old copy on another device can never bring back what was given away.
import { madeOf } from '../../../js/shared/savedrules.js';

const low = t => String(t || '').toLowerCase().replace(/[’]/g, "'").trim(), num = v => Math.max(0, Number(v) || 0);
/** A thing in a bag as it travels: without the notes its owner wrote on it. */
export const thingOf = (x, n = x.q) => ({ id: x.id, n, name: x.n, kind: x.k || '', rarity: x.r || '', ...(x.at ? { attune: x.at } : {}), ...(x.gp ? { gp: x.gp } : {}), ...(x.d ? { d: x.d } : {}), ...(x.un ? { un: true } : {}), ...(x.m ? { m: x.m } : {}) });
/** What one character gives in a deal: [{ id, kit, n }] and coins, or null when it isn't in it. */
const side = (d, c) => (d.a?.c === c ? d.a : d.b?.c === c ? d.b : null);
/** The finished deals this character hasn't taken the things out for yet. deals: [{ id, d }] */
export const owing = (ch, deals, id = ch.id) => deals.filter(x => x.d.st === 'done' && side(x.d, id) && !(ch.gave || []).some(g => g[0] === x.id));
/** Takes what was given out of the character, once. Gives the names. id: for a copy of a character, the one it was copied from. */
export function takeOut(ch, deals, id = ch.id) {
  const gone = []; for (const { id: deal, d } of owing(ch, deals, id)) {
    const mine = side(d, id), took = [];
    for (const t of mine.things || []) {
      took.push([t.kit ? `kit ${t.name}` : t.id, t.n]); gone.push(t.name);
      if (t.kit) { const out = (ch.gear ||= {}).out ||= [], had = out.find(o => o[0] === t.name); if (had) had[1] += t.n; else out.push([t.name, t.n]); continue; }
      const i = (ch.bag || []).findIndex(x => x.id === t.id); if (i < 0) continue; if (ch.bag[i].q > t.n) ch.bag[i].q -= t.n; else ch.bag.splice(i, 1);
    }
    if (mine.cp) { ch.coins = (Math.round((Number(ch.coins) || 0) * 100) - mine.cp) / 100; gone.push('coins'); }
    ch.gave = [...(ch.gave || []), [deal, took, mine.cp || 0]].slice(-400);
  }
  return gone;
}
/** Takes out again what one copy of a character had already taken out and another hadn't. g: a line of its `gave`. */
export const again = (ch, [deal, took, cp]) => takeOut(ch, [{ id: deal, d: { st: 'done', a: { c: ch.id, things: (took || []).map(([id, n]) => (String(id).startsWith('kit ') ? { kit: true, name: id.slice(4), n } : { id, n, name: '' })), cp } } }]);
/** The first thing on this list the character doesn't have (any more), or ''. deals: finished ones count as gone already. */
export function lacks(ch, things, deals) {
  const now = structuredClone({ id: ch.id, bag: ch.bag || [], gear: {}, gave: ch.gave }); takeOut(now, deals);
  const left = new Map(now.bag.map(x => [x.id, x])); for (const t of things) { if (t.kit) continue; const x = left.get(t.id); if (!x || x.q < t.n || (x.n !== t.name && !t.un)) return t.name || 'that'; x.q -= t.n; } return '';
}

// ---- things people made themselves only come from the DM
const key = x => { const m = x?.m && madeOf(x.m); return m ? `m ${JSON.stringify(m)}` : ''; };
/**
 * What a player's character may hold of things people made: what it had, and what came for it. Anything else is taken out of the character that's being saved.
 * was: how it was saved before (null: a new one). parcels: [{ id, d }] sent to it. names: what made things are called. deals: the finished ones. Gives the names of what was taken out.
 */
export function onlyGiven(was, ch, { parcels = [], names = [], deals = [] } = {}) {
  const may = new Map(), add = (k, n) => k && may.set(k, (may.get(k) || 0) + n), made = new Set(names.map(low)), had = was || {}, got = new Set((had.got || []).map(g => g[0])), called = x => (made.has(low(x.n)) ? `n ${low(x.n)}` : ''), of = x => key(x) || called(x), cut = [];
  for (const x of had.bag || []) add(of(x), num(x.q) || 1); for (const [n, q] of [...(had.gear?.bought || []), ...(had.gear?.found || [])]) add(called({ n }), q);
  for (const { id, d } of parcels) {
    const real = d.real && d.known ? d.real : null, n = num(d.n) || 1; if (!got.has(id)) { add(of({ ...d, n: d.name }), n); if (real) add(of({ ...real, n: real.name }), n); } else if (real) { const x = (had.bag || []).find(y => y.id === id && y.un); if (x) add(of({ ...real, n: real.name }), x.q); }
  }
  // what it gave away and has now taken out is no longer its own
  const before = new Set((had.gave || []).map(g => g[0])); if (was) for (const g of ch.gave || []) if (!before.has(g[0])) { const d = deals.find(x => x.id === g[0]); for (const t of (d && side(d.d, ch.id)?.things) || []) { const x = (had.bag || []).find(y => y.id === t.id), k = x && of(x); if (k) may.set(k, Math.max(0, (may.get(k) || 0) - t.n)); } }
  const keep = (k, q) => { const left = may.get(k) || 0, n = Math.min(q, left); may.set(k, left - n); return n; };
  if (Array.isArray(ch.bag)) ch.bag = ch.bag.filter(x => { const k = x && of(x); if (!k) return true; const q = num(x.q) || 1, n = keep(k, q); if (n < q) cut.push(x.n); if (!n) return false; x.q = n; return true; });
  for (const k of ['bought', 'found']) if (Array.isArray(ch.gear?.[k])) ch.gear[k] = ch.gear[k].filter(g => { const c = Array.isArray(g) && called({ n: g[0] }); if (!c) return true; const q = num(g[1]) || 1, n = keep(c, q); if (n < q) cut.push(g[0]); g[1] = n; return n > 0; });
  for (const p of parcels) if (got.has(p.id) && !(ch.got || []).some(g => g[0] === p.id)) ch.got = [...(ch.got || []), had.got.find(g => g[0] === p.id)];      // a parcel is never taken in twice
  return cut;
}
