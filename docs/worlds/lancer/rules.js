// The game's own arithmetic: no pages and no saving, so a test can check it. Every function takes a pilot and gives a new one back.
// The sums that need the books (frames, talents, gear) get them handed in: nothing here holds book content.
const num = (v, no = 0) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : no), copy = x => JSON.parse(JSON.stringify(x)), same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const obj = o => (o && typeof o === 'object' && !Array.isArray(o) ? o : {}), arr = a => (Array.isArray(a) ? a : []);
/** Something sent as text: shared items keep only 8 levels of depth, and a mech's mounts lie deeper (store.js, shareChar and act). */
export const opened = v => { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return null; } };
export const HASE = ['hull', 'agility', 'systems', 'engineering'];

/** One of a pilot's mechs. What's lost or used is saved, never what's left, so a higher most is never a wound. */
export const freshMech = (m = {}) => ({ ...m, id: m.id || '', name: String(m.name || ''), frame: m.frame || '', mounts: arr(m.mounts), systems: arr(m.systems), lost: Math.max(0, num(m.lost)), heat: Math.max(0, num(m.heat)), structure: Math.max(0, num(m.structure)), stress: Math.max(0, num(m.stress)), repairs: Math.max(0, num(m.repairs)), core: !!m.core, burn: Math.max(0, num(m.burn)), over: Math.max(0, num(m.over)), charge: Math.max(0, num(m.charge)), statuses: arr(m.statuses), used: obj(m.used), broken: arr(m.broken) });
/** A pilot with every field there, whatever was saved. tal: what their talents keep count of, one flat list (pilottalent.js): '<talent>:<effect>:<what>' and a number or a word. */
export function fresh(ch = {}) {
  const s = obj(ch.skills); return { ...ch, id: ch.id || '', name: String(ch.name || ''), callsign: String(ch.callsign || ''), camp: ch.camp || '', background: ch.background || '', ll: Math.min(12, Math.max(0, num(ch.ll))), draft: !!ch.draft,
    skills: Object.fromEntries(HASE.map(k => [k, Math.min(6, Math.max(0, num(s[k])))])), triggers: obj(ch.triggers), talents: obj(ch.talents), licenses: obj(ch.licenses), cores: arr(ch.cores), gear: arr(ch.gear), lost: Math.max(0, num(ch.lost)), dead: !!ch.dead, look: String(ch.look || ''),
    mechs: arr(opened(ch.mechs)).filter(m => m?.id).map(freshMech), mech: ch.mech || '', reserves: arr(ch.reserves).filter(r => r?.id), log: arr(ch.log).filter(l => l?.id), bond: ch.bond || null, tal: Object.fromEntries(Object.entries(obj(ch.tal)).filter(([, v]) => v !== null && v !== '' && v !== 0)), notes: String(ch.notes || '') };
}
export const grit = ch => Math.ceil(num(ch.ll) / 2);
/** The mech that's in play. */
export const mechOf = ch => ch.mechs.find(m => m.id === ch.mech) || ch.mechs[0] || null;

// What changed between two sheets, as a difference: a game master's press reaches the player's own page as one, added to whatever they did meanwhile.
// A new field on the sheet goes in one of these lists, or somebody else's change to it is dropped without a word.
const SUM = ['lost'], SET = ['name', 'callsign', 'background', 'll', 'skills', 'triggers', 'talents', 'licenses', 'cores', 'gear', 'dead', 'look', 'mech', 'bond'], BAGS = ['reserves', 'log'], KEYS = ['tal'], LIVE = ['lost', 'heat', 'structure', 'stress', 'repairs', 'burn', 'over', 'charge'];
export function diff(a, b) {
  const x = fresh(a), y = fresh(b), out = { sum: {}, set: {} };
  for (const k of SUM) if (y[k] !== x[k]) out.sum[k] = y[k] - x[k]; for (const k of SET) if (!same(x[k], y[k])) out.set[k] = [x[k], y[k]];
  for (const k of BAGS) { const o = {}; for (const id of new Set([...x[k], ...y[k]].map(g => g.id))) { const was = x[k].find(g => g.id === id), is = y[k].find(g => g.id === id); if (!same(was, is)) o[id] = [was ?? null, is ?? null]; } if (Object.keys(o).length) out[k] = o; }
  for (const k of KEYS) { const o = {}; for (const id of new Set([...Object.keys(x[k]), ...Object.keys(y[k])])) if (!same(x[k][id], y[k][id])) o[id] = [x[k][id] ?? null, y[k][id] ?? null]; if (Object.keys(o).length) out[k] = o; }
  const m = {}; for (const id of new Set([...x.mechs, ...y.mechs].map(g => g.id))) { const was = x.mechs.find(g => g.id === id), is = y.mechs.find(g => g.id === id); if (same(was, is)) continue; if (!was || !is) { m[id] = { all: [was ?? null, is ?? null] }; continue; } const sum = {}, set = {}; for (const k of new Set([...Object.keys(was), ...Object.keys(is)])) if (!same(was[k], is[k])) { if (LIVE.includes(k)) sum[k] = is[k] - was[k]; else set[k] = [was[k] ?? null, is[k] ?? null]; } m[id] = { sum, set }; }
  if (Object.keys(m).length) out.mechs = m; return out;
}
/** A sheet with a difference added. Fields that aren't listed are left out, whoever sends them. */
export function patch(ch, p) {
  p = opened(p) || {}; const c = copy(fresh(ch)); for (const k of SUM) if (p.sum?.[k]) c[k] = Math.max(0, c[k] + num(p.sum[k])); for (const k of SET) if (p.set?.[k]) c[k] = p.set[k][1];
  for (const k of BAGS) for (const [id, [, is]] of Object.entries(p[k] || {})) { const i = c[k].findIndex(g => g.id === id); if (!is) c[k] = c[k].filter(g => g.id !== id); else if (i < 0) c[k].push({ ...is, id }); else c[k][i] = { ...is, id }; }
  for (const k of KEYS) for (const [id, [, is]] of Object.entries(p[k] || {})) { if (is === null) delete c[k][id]; else c[k][id] = is; }
  for (const [id, d] of Object.entries(p.mechs || {})) { const i = c.mechs.findIndex(g => g.id === id); if (d.all) { const is = d.all[1]; if (!is) c.mechs = c.mechs.filter(g => g.id !== id); else if (i < 0) c.mechs.push({ ...is, id }); else c.mechs[i] = { ...is, id }; continue; } if (i < 0) continue; const m = c.mechs[i]; for (const [k, n] of Object.entries(d.sum || {})) if (LIVE.includes(k)) m[k] = Math.max(0, num(m[k]) + num(n)); for (const [k, v] of Object.entries(d.set || {})) if (k !== 'id') m[k] = v[1]; }
  return fresh(c);
}
/** The same difference the other way round: Undo. */
export function flip(p) { const turn = o => Object.fromEntries(Object.entries(o || {}).map(([k, [a, b]]) => [k, [b, a]])), neg = o => Object.fromEntries(Object.entries(o || {}).map(([k, n]) => [k, -n])), out = { sum: neg(p.sum), set: turn(p.set) }; for (const k of [...BAGS, ...KEYS]) if (p[k]) out[k] = turn(p[k]); if (p.mechs) out.mechs = Object.fromEntries(Object.entries(p.mechs).map(([id, d]) => [id, d.all ? { all: [d.all[1], d.all[0]] } : { sum: neg(d.sum), set: turn(d.set) }])); return out; }
