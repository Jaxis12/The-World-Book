// Dice and tables. Rolls are made here so every page rolls the same way: d6, 2d6, d66 (tens and units), d10 (0 counts as 10), d20, 3d6, "2d6+3".
// "I roll my own dice": a device setting (localStorage ap.owndice). Then every die takes the next typed number that fits it (1..n) from
// a queue the player fills in the Oracle dock ("4 7", "3, 10"); a number too big for the die is left for a later, bigger one. With no
// typed number left the die is rolled at random, and the dock says so.
const random = n => 1 + Math.floor(Math.random() * n);
const ls = {
  get: (k, d) => { try { const v = globalThis.localStorage?.getItem(k); return v === null || v === undefined ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { globalThis.localStorage?.setItem(k, JSON.stringify(v)); } catch { /* blocked: kept in memory */ } },
};
const Q = { on: null, left: null, random: 0, fans: new Set() };
const isOn = () => { if (Q.on === null) Q.on = ls.get('ap.owndice', false) === true; return Q.on; };
const queue = () => { if (Q.left === null) { const l = ls.get('ap.mydice', []); Q.left = Array.isArray(l) ? l.filter(x => Number.isInteger(x) && x >= 1 && x <= 100) : []; } return Q.left; };
const changed = why => {
  ls.set('ap.mydice', queue());
  for (const f of [...Q.fans]) { try { f(why); } catch { /* a listener's own trouble */ } }
  try { if (typeof CustomEvent === 'function' && globalThis.window?.dispatchEvent) globalThis.window.dispatchEvent(new CustomEvent('ap:dice', { detail: { why } })); } catch { /* no window */ }
};
/** One die of n sides: the next typed number that fits (own dice on), else random. Pages with their own dice helper should use this. */
export function die(n) {
  if (isOn()) {
    const l = queue(), i = l.findIndex(x => x <= n);
    if (i >= 0) { const [v] = l.splice(i, 1); changed('used'); return v; }
    Q.random++; changed('random');
  }
  return random(n);
}
/** "I roll my own dice": on or off for this device. With an argument, sets it. Returns whether it's on. */
export function ownDice(on) {
  if (on !== undefined) { Q.on = !!on; ls.set('ap.owndice', Q.on); Q.random = 0; changed('setting'); }
  return isOn();
}
/** Adds typed numbers ("4 7", "3, 10"; "0" is a d10's 10, "00" a d100's 100) to the queue. Returns how many were taken (1..100 each). */
export function queueDice(text) {
  const l = queue(); let n = 0;
  for (const s of String(text ?? '').match(/\d+/g) || []) {
    const v = s === '00' ? 100 : s === '0' ? 10 : Number(s);
    if (Number.isInteger(v) && v >= 1 && v <= 100 && l.length < 60) { l.push(v); n++; }
  }
  if (n) Q.random = 0; changed('queued'); return n;
}
/** The typed numbers not used yet, in order. */
export const diceLeft = () => [...queue()];
/** Empties the queue. */
export function clearDice() { queue().length = 0; Q.random = 0; changed('cleared'); }
/** How many dice were rolled at random since the queue last got numbers, because none were left (own dice on). */
export const randomSince = () => Q.random;
/** Calls f(why) whenever the setting or the queue changes; returns a function that stops it. */
export function onDice(f) { Q.fans.add(f); return () => Q.fans.delete(f); }
/** For tests: forget the in-memory state so it is read again. */
export const _resetDice = () => { Q.on = null; Q.left = null; Q.random = 0; };

/** Rolls a dice text: { total, dice: [..], text: "2d6: 3 + 5 = 8" }. "d66" gives 11–66. */
export function roll(text, rng = die) {
  const t = String(text || 'd6').toLowerCase().replace(/\s+/g, '');
  if (t === 'd66' || t === '1d66') {
    // own dice: a typed "35" is read as the d66 itself (tens 3, units 5) when it's the next number
    if (rng === die && isOn() && /^[1-6][1-6]$/.test(String(queue()[0] ?? ''))) { const v = queue().shift(); changed('used'); const a = Math.floor(v / 10), b = v % 10; return { total: v, dice: [a, b], text: `d66: ${a}${b}` }; }
    const a = rng(6), b = rng(6); return { total: a * 10 + b, dice: [a, b], text: `d66: ${a}${b}` };
  }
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
/** The row index of a table for a total the player rolled themselves ("I rolled 7"), or -1 when no row holds it. */
export const rowFor = (table, n) => (table?.rows || []).findIndex(x => fits(x.roll, Number(n)));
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
