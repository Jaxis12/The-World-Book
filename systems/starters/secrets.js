// STARTER: keeping the game master's secrets. Copy to docs/worlds/<id>/secrets.js. Imports nothing.
// For every game but D&D the server sends an item (kind `a`) whole to everyone in its `see`. A secret that's in the item but isn't drawn is still in the player's
// browser. So what's secret goes in an item of its own that only the game master gets. Why, and what else to keep in mind: systems/foundation.md, "Who sees what".

/** Splits a thing in two: { shared, secret }. fields: the names only the game master may have, such as ['notes', 'hp']. Save `secret` with see: 'none' and what it belongs to. */
export function split(d, fields) { const shared = {}, secret = {}; for (const [k, v] of Object.entries(d)) (fields.includes(k) ? secret : shared)[k] = v; return { shared, secret }; }
/** The two together again, on the game master's own page. */
export const join = (shared, secret) => ({ ...shared, ...(secret || {}) });
/** Who gets an item. wish: 'none', 'gm', 'crew' (everyone in the campaign) or a list of people's numbers. Save the wish in the item too, and work this out again when somebody
    joins or leaves. Never 'all': that's everyone with a code, also players who aren't in this campaign. Number 0, the site's DM, is always in a list, as in the other games. */
export function seeFor(camp, wish) {
  if (wish === 'gm') return [...new Set([0, camp.gm])];
  if (wish === 'crew') return [...new Set([0, camp.gm, ...camp.who])];
  if (Array.isArray(wish)) { const in_ = wish.filter(n => camp.who.includes(n)); return in_.length ? [...new Set([0, camp.gm, ...in_])] : 'none'; }
  return 'none';
}
/** What the players may read about a foe's health. The number stays in the secret item; this word goes in the shared one. */
export const health = (now, max) => (now <= 0 ? 'down' : now * 4 <= max ? 'badly hurt' : now < max ? 'hurt' : 'fine');
