// The game's own arithmetic: no pages and no saving, so a test can check it. Every function takes a character and gives a new one back.
// How to grow this into a real one: systems/characters.md, "Rules engine apart from the pages". The builder: systems/starters/builder.js.
const num = (v, no = 0) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : no), copy = x => JSON.parse(JSON.stringify(x)), same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** A character with every field there, whatever was saved. lost: what's gone, not what's left, so a higher most is never a wound. */
export function fresh(ch = {}) {
  return { ...ch, id: ch.id || '', name: String(ch.name || ''), camp: ch.camp || '', most: num(ch.most, 10), lost: Math.max(0, num(ch.lost)), coins: num(ch.coins), notes: String(ch.notes || ''), gear: (Array.isArray(ch.gear) ? ch.gear : []).filter(g => g?.id) };
}
export const left = ch => Math.max(0, fresh(ch).most - fresh(ch).lost);

// What changed between two sheets, as a difference. A game master's press reaches the player's own page as one, and is added to whatever they did meanwhile.
// A new field on the sheet goes in one of these lists, or somebody else's change to it is dropped without a word.
const SUM = ['lost', 'coins'], SET = ['name', 'most'], BAGS = ['gear'];
/** { sum: { lost: 3 }, set: { name: ['was', 'is'] }, gear: { id: ['was', 'is'] } } */
export function diff(a, b) {
  const x = fresh(a), y = fresh(b), out = { sum: {}, set: {} };
  for (const k of SUM) if (y[k] !== x[k]) out.sum[k] = y[k] - x[k]; for (const k of SET) if (!same(x[k], y[k])) out.set[k] = [x[k], y[k]];
  for (const k of BAGS) { const o = {}; for (const id of new Set([...x[k], ...y[k]].map(g => g.id))) { const was = x[k].find(g => g.id === id), is = y[k].find(g => g.id === id); if (!same(was, is)) o[id] = [was ?? null, is ?? null]; } if (Object.keys(o).length) out[k] = o; } return out;
}
/** A sheet with a difference added. Fields that aren't listed are left out, whoever sends them. */
export function patch(ch, p) {
  const c = copy(fresh(ch)); for (const k of SUM) if (p.sum?.[k]) c[k] += num(p.sum[k]); c.lost = Math.max(0, c.lost); for (const k of SET) if (p.set?.[k]) c[k] = p.set[k][1];
  for (const k of BAGS) for (const [id, [, is]] of Object.entries(p[k] || {})) { const i = c[k].findIndex(g => g.id === id); if (!is) c[k] = c[k].filter(g => g.id !== id); else if (i < 0) c[k].push({ ...is, id }); else c[k][i] = { ...is, id }; } return fresh(c);
}
/** The same difference the other way round: Undo. */
export function flip(p) { const turn = o => Object.fromEntries(Object.entries(o || {}).map(([k, [a, b]]) => [k, [b, a]])), out = { sum: Object.fromEntries(Object.entries(p.sum || {}).map(([k, n]) => [k, -n])), set: turn(p.set) }; for (const k of BAGS) if (p[k]) out[k] = turn(p[k]); return out; }
