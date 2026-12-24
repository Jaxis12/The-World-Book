// Dice and tables. Rolls are made here so every page rolls the same way: d6, 2d6, d66 (tens and units), d10 (0 counts as 10), d20, 3d6, "2d6+3".
const die = n => 1 + Math.floor(Math.random() * n);
/** Rolls a dice text: { total, dice: [..], text: "2d6: 3 + 5 = 8" }. "d66" gives 11–66. */
export function roll(text, rng = die) {
  const t = String(text || 'd6').toLowerCase().replace(/\s+/g, '');
  if (t === 'd66' || t === '1d66') { const a = rng(6), b = rng(6); return { total: a * 10 + b, dice: [a, b], text: `d66: ${a}${b}` }; }
  let total = 0; const dice = [], parts = t.match(/[+-]?[^+-]+/g) || [];
  for (const p of parts) {
    const m = p.match(/^([+-]?)(\d*)d(\d+)$/), sign = p.startsWith('-') ? -1 : 1;
    if (m) { for (let i = 0; i < (Number(m[2]) || 1); i++) { const v = rng(Number(m[3])); dice.push(v); total += sign * v; } } else if (/^[+-]?\d+$/.test(p)) total += Number(p);
  }
  return { total, dice, text: `${t}: ${dice.join(' + ')}${parts.some(p => !/d/.test(p)) ? ` ${t.match(/[+-]\d+$/)?.[0] || ''}` : ''} = ${total}` };
}
/** Whether a table row's roll ("3", "1-2", "11-16", "96-00", "10+") holds a result. */
export function fits(rowRoll, n) {
  const s = String(rowRoll ?? '').replace(/[–—]/g, '-').replace(/\s/g, ''), num = x => (x === '00' ? 100 : Number(x));
  if (/^\d+\+$/.test(s)) return n >= num(s.slice(0, -1));
  const m = s.match(/^(\d+)(?:-(\d+))?$/); if (!m) return false; const a = num(m[1]), b = m[2] === undefined ? a : num(m[2]); return n >= a && n <= (b < a ? 100 : b);
}
/** Rolls on a table: { n, row, roll }. Rows already had (by index) are skipped the book's way: the first row not had, from the top. */
/** opt picks one of a table's dice when it lists several ("d6 / 2d6 / 3d6": Easy, Medium, Hard); the first otherwise. */
export function onTable(table, had = [], rng, opt = 0) {
  const ways = String(table.dice || '').split('/').map(s => s.trim()).filter(Boolean), r = roll(ways[Math.max(0, Math.min(ways.length - 1, Number(opt) || 0))] || table.dice, rng), i = table.rows.findIndex(x => fits(x.roll, r.total));
  let at = i; if (at >= 0 && had.includes(at)) { at = table.rows.findIndex((x, k) => !had.includes(k)); if (at < 0) at = i; }
  return { n: r.total, roll: r, at, row: table.rows[at] || null, moved: at !== i };
}
/** A d10 Challenge Roll: d10 + yours against d10 + theirs. A tie fails the roller (house rule; tie: 'player' when an enemy rolls against a player, 'again' to reroll). */
export function challenge(mine, theirs, tie = 'fail', rng = die) {
  for (let n = 0; n < 20; n++) { const a = rng(10), b = rng(10), win = a + mine > b + theirs ? true : a + mine < b + theirs ? false : tie === 'player' ? true : tie === 'fail' ? false : null; if (win !== null) return { a, b, mine, theirs, win, again: n }; }
  return { a: 0, b: 0, mine, theirs, win: false, again: 20 };
}
