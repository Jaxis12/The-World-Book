// STARTER: dice. Copy to docs/worlds/<id>/dice.js and keep what your game uses. Imports nothing.
// Every function takes `die` last: n => a whole number from 1 to n. Nothing else may call Math.random, so a test can say what the dice show.
// The games' own dice side by side, roll logs and hidden rolls: systems/play.md.
export const real = n => 1 + Math.floor(Math.random() * n);
/** Fixed dice for tests: seq(3, 6) shows 3, then 6, then 3 again. */
export const seq = (...a) => { let i = 0; return () => a[i++ % a.length]; };
const many = (n, sides, die) => Array.from({ length: n }, () => die(sides));

/** "2d6+3", "d20 - 1", "1d8+1d4". Returns { total, dice: [{ sides, n }], text }, or null if it isn't dice. */
export function roll(text, die = real) {
  const s = String(text).replace(/\s+/g, '').replace(/−/g, '-').toLowerCase(); if (!/^[+-]?(\d{0,2}d\d{1,4}|\d{1,5})([+-](\d{0,2}d\d{1,4}|\d{1,5}))*$/.test(s) || !s.includes('d') || /d0/.test(s)) return null;
  let total = 0; const dice = [];
  for (const [, sign, part] of s.matchAll(/([+-]?)([^+-]+)/g)) { const [n, sides] = part.split('d'), by = sign === '-' ? -1 : 1; if (sides === undefined) total += by * Number(n); else for (const x of many(n === '' ? 1 : Number(n), Number(sides), die)) { dice.push({ sides: Number(sides), n: x }); total += by * x; } }
  return { total, dice, text: s };
}
/** One die plus a bonus against a number to reach. */
export const beat = (sides, bonus, target, die = real) => { const n = die(sides); return { n, total: n + bonus, ok: n + bonus >= target }; };
/** My die and stat against theirs. tie: 'win', 'lose' or 'none'. Your game's rule decides; say it in one place only. */
export const against = (sides, mine, theirs, tie = 'none', die = real) => { const a = die(sides), b = die(sides), d = a + mine - b - theirs; return { a, b, mine: a + mine, theirs: b + theirs, result: d > 0 ? 'win' : d < 0 ? 'lose' : tie }; };
/** Roll under, on d100, with bonus dice (extra > 0, the lowest counts) or penalty dice (extra < 0, the highest). Two zeroes are 100. */
export function under(skill, extra = 0, die = real) { const units = die(10) % 10, all = Array.from({ length: 1 + Math.abs(extra) }, () => (die(10) % 10) * 10 + units || 100), n = extra < 0 ? Math.max(...all) : Math.min(...all); return { n, all, ok: n <= skill }; }
/** A handful of dice, counting the ones that show `from` or more. */
export const pool = (n, sides, from, die = real) => { const dice = many(n, sides, die); return { dice, hits: dice.filter(x => x >= from).length }; };
/** A die that rolls again on its highest number. */
export function explode(sides, die = real) { const rolls = []; do rolls.push(die(sides)); while (sides > 1 && rolls.at(-1) === sides && rolls.length < 200); return { rolls, total: rolls.reduce((a, b) => a + b, 0) }; }
/** A roll table: rows are { from, to, ... }. Returns { n, row }; row is null where the table has a gap. */
export const table = (sides, rows, die = real) => { const n = die(sides); return { n, row: rows.find(r => n >= r.from && n <= (r.to ?? r.from)) || null }; };
