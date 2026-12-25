// Dice the Call of Cthulhu way: percentile rolls with bonus and penalty dice, levels of success, damage, and the numbers worked out from
// characteristics. Pure functions (rng: a die of n sides), so the tests can check them.
export const die = n => 1 + Math.floor(Math.random() * n);
export const half = n => Math.floor(n / 2), fifth = n => Math.floor(n / 5);
export const LEVELS = ['Fumble', 'Failure', 'Regular success', 'Hard success', 'Extreme success', 'Critical'];
/** 01 is a critical. 100 is a fumble, and so is 96 to 99 when the number needed is under 50. need: what must be rolled, after the difficulty. */
export function level(n, skill, need = skill) {
  if (n === 1) return 5; if (n === 100 || (need < 50 && n >= 96)) return 0;
  return n <= fifth(skill) ? 4 : n <= half(skill) ? 3 : n <= skill ? 2 : 1;
}
/** One D100 roll. dice: +1 or +2 bonus dice, -1 or -2 penalty dice. diff: 1 regular, 2 hard, 5 extreme. → { n, tens, unit, level, ok, need, text } */
export function check(skill, { dice = 0, diff = 1, rng = die } = {}) {
  const unit = rng(10) % 10, tens = Array.from({ length: 1 + Math.min(2, Math.abs(dice)) }, () => (rng(10) % 10) * 10), all = tens.map(t => t + unit || 100);
  const n = dice < 0 ? Math.max(...all) : Math.min(...all), need = Math.floor(skill / diff), lv = level(n, skill, need), ok = lv === 5 || (lv > 0 && n <= need);
  return { n, all, dice, diff, skill, need, level: lv, ok, text: `${n} against ${need}: ${ok ? LEVELS[lv] : lv === 0 ? 'Fumble' : 'Failure'}` };
}
/** Luck that would turn a failure into a success at the difficulty asked, or 0 when it can't (a fumble, or it's a success already). */
export const luckFor = r => (r.ok || r.level === 0 ? 0 : r.n - r.need);
const PART = /([+-]?)(\d*)d(\d+)|([+-]?)(\d+)/g;
export const cleanDice = t => String(t ?? '').toLowerCase().replace(/[−–—]/g, '-').replace(/×/g, 'x').replace(/\s+/g, '');
/** Rolls "1D8+1D4+2". max: every die shows its highest (an Extreme success). Words after it are left out. → { total, text } */
export function roll(text, { rng = die, max = false } = {}) {
  const t = cleanDice(text).match(/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*/)?.[0] || ''; let total = 0; const said = [];
  for (const m of t.matchAll(PART)) {
    const sign = (m[1] || m[4]) === '-' ? -1 : 1;
    if (m[3]) for (let i = 0; i < Math.min(60, Number(m[2]) || 1); i++) { const v = max ? Number(m[3]) : rng(Number(m[3])); total += sign * v; said.push(`${sign < 0 ? '−' : said.length ? '+ ' : ''}${v}`); }
    else { total += sign * Number(m[5]); said.push(`${sign < 0 ? '−' : said.length ? '+ ' : ''}${m[5]}`); }
  }
  return { total: Math.max(0, total), text: said.join(' '), dice: t };
}
export const isDice = t => /^[+-]?(\d*d\d+|\d+)/.test(cleanDice(t));
/** Damage of a hit. An Extreme success (or a critical) does the most the dice can; a weapon that impales adds its own dice again. */
export function damage(dmg, { extreme = false, impale = false, rng = die } = {}) {
  if (!extreme) return roll(dmg, { rng }); const top = roll(dmg, { max: true }); if (!impale) return { ...top, text: `${top.text} (the most it can do)` };
  const base = cleanDice(dmg).match(/^\d*d\d+(\+\d+(?!\d*d))?/)?.[0] || '0', more = roll(base, { rng }); return { total: top.total + more.total, dice: top.dice, text: `${top.text} (the most it can do), impaling + ${more.total}` };
}
/** Sanity loss written "1/1D6": the first when the roll succeeds, the second when it fails, all of it on a fumble. */
export function sanLoss(text, r, rng = die) { const [a, b] = String(text).split('/').map(s => s.trim()); const t = r.ok ? a : b ?? a; return roll(t, { rng, max: r.level === 0 }).total; }

// ---- the numbers that follow from characteristics
const DB = [[64, '-2', -2], [84, '-1', -1], [124, '0', 0], [164, '+1D4', 1], [204, '+1D6', 2]];
/** Damage bonus and Build from STR + SIZ: every 80 past 204 is another D6 and one more Build. */
export function dbOf(sum) { const r = DB.find(x => sum <= x[0]); if (r) return { db: r[1], build: r[2] }; const k = Math.ceil((sum - 204) / 80); return { db: `+${1 + k}D6`, build: 2 + k }; }
export function moveOf({ str, dex, siz }, age = 25) { const m = str < siz && dex < siz ? 7 : str > siz && dex > siz ? 9 : 8; return Math.max(1, m - Math.max(0, Math.min(5, Math.floor(age / 10) - 3))); }
export const derived = (c, age) => ({ hp: Math.floor((c.con + c.siz) / 10), mp: fifth(c.pow), san: c.pow, move: moveOf(c, age), ...dbOf(c.str + c.siz), dodge: half(c.dex) });
/** Rolls the eight characteristics: 3D6×5, and (2D6+6)×5 for SIZ, INT and EDU. */
export function rollChars(rng = die) { const a = () => (rng(6) + rng(6) + rng(6)) * 5, b = () => (rng(6) + rng(6) + 6) * 5; return { str: a(), con: a(), siz: b(), dex: a(), int: b(), app: a(), pow: a(), edu: b() }; }
export const QUICK = [40, 50, 50, 50, 60, 60, 70, 80];
/** What age does: how many EDU improvement rolls, points to take from the body, from APP, and which characteristics the points come from. */
export function ageRules(age) {
  if (age < 20) return { edu: 0, eduLess: 5, take: 5, from: ['str', 'siz'], app: 0, luck: true };
  const i = age < 40 ? 0 : Math.min(5, Math.floor(age / 10) - 3); return { edu: age < 40 ? 1 : Math.min(4, i + 1), eduLess: 0, take: [0, 5, 10, 20, 40, 80][i], from: ['str', 'con', 'dex'], app: [0, 5, 10, 15, 20, 25][i], luck: false };
}
/** One improvement check (a ticked skill, or EDU for age): over the number, or over 95, adds 1D10. */
export function improve(now, rng = die) { const n = rng(100), up = n > now || n > 95 ? rng(10) : 0; return { n, up, now: now + up }; }
/** Skill points: "EDU×2 + DEX×2", with "or" taking the higher: "EDU×2 + (STR×2 or DEX×2)". */
export function pointsOf(text, c) {
  const t = String(text || '').toLowerCase().replace(/[×*]/g, 'x').replace(/\beither\b/g, ''), val = s => { const m = s.match(/(str|con|siz|dex|int|app|pow|edu)\s*x\s*(\d)/); return m ? (c[m[1]] || 0) * Number(m[2]) : 0; };
  return t.split('+').reduce((n, part) => { const m = part.match(/x\s*(\d)\s*\)?\s*$/)?.[1], full = part.split(/\bor\b|\/|,/).map(s => val(/x\s*\d/.test(s) ? s : `${s} x${m || 2}`)); return n + Math.max(0, ...full); }, 0);
}
