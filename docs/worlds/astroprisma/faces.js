// Tables read by the faces of their dice, not their sum (Devil's Dice: 3d6 where a triple, a pair or a run in order is what counts).
// Rows like "666", "pair", "run" say so; nothing from the books is here.
/** 3d6 read as faces: the row for a triple ("555"), a pair, or a run in order ("pair", "run"), or -1 (the stake is lost). */
export function facesRow(t, faces) {
  const f = [...faces].map(Number).sort((a, b) => a - b), rows = t?.rows || [];
  if (f.length !== 3 || f.some(x => !(x >= 1 && x <= 6))) return -1;
  const at = k => rows.findIndex(r => String(r.roll).toLowerCase() === k);
  if (f[0] === f[2]) return at(`${f[0]}${f[0]}${f[0]}`);
  if (f[0] === f[1] || f[1] === f[2]) return at('pair');
  if (f[1] === f[0] + 1 && f[2] === f[1] + 1) return at('run');
  return -1;
}
/** Is a table read by its faces (every row "111" to "666", "pair" or "run")? */
export const byFaces = t => !!t?.rows?.length && t.rows.every(r => /^([1-6])\1\1$|^pair$|^run$/i.test(String(r.roll)));
/** The faces typed in ("344", "3 4 4", "3-4-4"): [3, 4, 4], or null. */
export const facesIn = s => { const d = String(s || '').replace(/[^1-6]/g, ''); return d.length === 3 && /^[1-6\s,.\-·]+$/.test(String(s).trim()) ? [...d].map(Number) : null; };
