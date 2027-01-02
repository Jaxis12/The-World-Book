// The chance that an attack hits, counted out, not guessed: every way the dice can fall. Each game's own rules say what counts as a hit (chance() in dnd.mjs, lancer.mjs and cyberpunk.mjs).
/** One die with n sides, as [value, chance]. */
export const sides = n => Array.from({ length: n }, (_, i) => [i + 1, 1 / n]);
/** Two rolls added up. sign: -1 takes the second off. */
export function plus(a, b, sign = 1) { const m = new Map(); for (const [v, p] of a) for (const [w, q] of b) m.set(v + sign * w, (m.get(v + sign * w) || 0) + p * q); return [...m]; }
/** "2d4" as [value, chance]. */
export function dice(text) { const r = /^(\d+)d(\d+)$/.exec(text || ''); let l = [[0, 1]]; if (r) for (let i = 0; i < Math.min(8, Number(r[1])); i++) l = plus(l, sides(Number(r[2]))); return l; }
/** A d20: again 1: the higher of two, -1: the lower. lucky: a 1 is rolled once more. */
export function d20(again = 0, lucky = false) { const one = sides(20).map(([v, p]) => [v, lucky ? (v === 1 ? 0 : p) + p / 20 : p]); if (!again) return one; let under = 0; return one.map(([v, p]) => { const over = 1 - under - p, r = again > 0 ? (under + p) ** 2 - under ** 2 : (over + p) ** 2 - over ** 2; under += p; return [v, Math.max(0, r)]; }); }
/** The highest of n six-sided dice. */
export const best6 = n => sides(6).map(([v]) => [v, (v / 6) ** n - ((v - 1) / 6) ** n]);
/** How likely it is that what's rolled passes the test. */
export const when = (l, test) => l.reduce((s, [v, p]) => s + (test(v) ? p : 0), 0);
