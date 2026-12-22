// Reading a rolled row of a table: how many of which creatures it calls up. No page needed, so the tests can use it.
const plain = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const WORD = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
/** "2d4+1" or "3": a number, rolled now. */
export function count(s, rnd = Math.random) {
  const t = String(s || '').toLowerCase().replace(/\s+/g, ''); if (WORD[t]) return WORD[t];
  const m = /^(\d*)d(\d+)([+-]\d+)?$/.exec(t); if (!m) return Math.max(1, parseInt(t, 10) || 1);
  let n = Number(m[3] || 0); for (let i = 0; i < (Number(m[1]) || 1); i++) n += 1 + Math.floor(rnd() * Number(m[2])); return Math.max(1, n);
}
/** The creatures a row of a table calls up: [{ref, name, n}], longest names first so "giant octopus" wins over "octopus". */
export function creaturesIn(row, DB, rnd = Math.random) {
  const names = []; for (const c of DB.list) { const n = plain(c.name.replace(/\s*\(20\d\d\)$/, '')); if (n.length >= 3) names.push([n, c]); }
  names.sort((a, b) => b[0].length - a[0].length);
  let text = ` ${String(row || '').toLowerCase().replace(/[’']/g, '').replace(/([a-z])-([a-z])/g, '$1 $2').replace(/\s*([+-])\s*(?=\d)/g, '$1').replace(/[^a-z0-9+-]+/g, ' ').trim()} `; const out = [], num = '(\\d*d\\d+(?:[+-]\\d+)?|\\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve)';
  for (const [n, c] of names) {
    const many = [`${n}s`, `${n}es`, n.replace(/f$/, 'ves'), n.replace(/fe$/, 'ves'), n.replace(/y$/, 'ies'), n.replace(/us$/, 'i'), n.replace(/man$/, 'men')];
    for (const w of [...new Set([...many, n])]) {
      const re = new RegExp(` (?:${num} )?${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} (?!ships? |vessels? |boats? )`), m = re.exec(text); if (!m) continue;
      if (!out.some(o => o.ref === c.slug)) out.push({ ref: c.slug, name: c.name, n: m[1] ? count(m[1], rnd) : 1 });
      text = text.slice(0, m.index) + ' # ' + text.slice(m.index + m[0].length); break;
    }
  }
  return out;
}
