// One body for every kind: a special goblin prints as the goblin, in other filament colours. A creature's own approved mini always comes first.
const WIDE = { Tiny: 32, Small: 32, Medium: 32, Large: 64, Huge: 96, Gargantuan: 128 };      // how many pixels a size gets, as in app.js
/** Creatures of the book that can use another's body until they have their own. */
export const BODIES = { 'bugbear-warrior': ['bugbear-stalker'], incubus: ['succubus'], 'weretiger-tiger-form': ['tiger'], 'giant-vulture': ['vulture'], 'clay-golem': ['stone-golem'], 'shield-guardian': ['stone-golem'], 'cloud-giant': ['stone-giant'], 'night-hag': ['green-hag'], 'giant-seahorse': ['giant-sea-horse'], warhorse: ['draft-horse', 'riding-horse'] };
const grow = (g, k) => (Array.isArray(g) ? g.flatMap(r => Array(k).fill([...r].map(p => p.repeat(k)).join(''))) : g);
/** How many times bigger a body gets for another creature. 0 if it can't be done in whole pixels. */
export const times = (from, to) => { const k = WIDE[to] / WIDE[from]; return Number.isInteger(k) ? k : 0; };
/** An enlarged body (big) is only a stand-in: larger creatures get art of their own, with the detail their size allows. */
/** Gives every creature of a list without a mini the body of its kind: the first one in c.mini (or BODIES) that's approved. */
export function lend(DB, list = DB.list) {
  if (!DB.art) return; for (const c of list) if (!DB.art[c.slug]) for (const s of (c.own ? c.mini : BODIES[c.slug]) || []) {
    const a = DB.art[s], k = a && !a.lent && DB.bySlug[s] ? times(DB.bySlug[s].size, c.size) : 0; if (!k) continue;
    const { same, upscaled, ...b } = a; DB.art[c.slug] = { ...b, w: a.w * k, h: a.h * k, front: k > 1 ? grow(a.front, k) : a.front, back: k > 1 ? grow(a.back, k) : a.back, lent: s, ...(k > 1 ? { big: k } : {}) }; break;
  }
}
