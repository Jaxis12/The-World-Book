// What can be taken back. Every step remembers how the things it changed stood before; the DM's Undo takes one back, and the rewind slider many at once, and forward again until something new happens.
// A step: { i: its number, w: when, film: how far the film was, what: in words, r: the round, parts: { name of a part of the board: how it was }, figs: { id: how they were, or null when they weren't there } }
export const MOST = 300;
const LABEL = { chase: 'a step in the chase', now: 'a held Action', rest: 'somebody sitting out or coming back', skip: 'a skipped turn', confirm: 'a turn', end: 'the end of a turn', go: 'whose turn it is', do: 'an action', roll: 'a roll', react: 'a reaction', zone: 'an area', edit: 'a change by hand', init: 'an initiative', fight: 'the start or end of the fight', join: 'somebody joining', leave: 'somebody leaving',
  move: 'a move', take: 'taking the stairs', door: 'a door', add: 'somebody new on the map', remove: 'somebody taken off the map', seen: 'who is shown', wave: 'a group of enemies', change: 'a change to the place', area: 'a special area', areadone: 'a special area', find: 'something found' };
// the parts of a board a step can change, and what "nothing" is for each. Fog, drawings, light and the look of the board aren't steps: what players have seen they have seen
const PARTS = { fight: null, asks: [], zones: [], chase: null, wreck: {}, open: {}, areas: [], areaIs: {}, items: [], found: [], turned: [], ready: [] }, NAMES = Object.keys(PARTS), copy = v => (v && typeof v === 'object' ? structuredClone(v) : v);
/** Looks at the board before something happens. Answers a function to call afterwards, which writes the step down if anything changed. */
export function remember(t, who, m) {
  if (!Object.hasOwn(LABEL, m.t)) return null; const was = NAMES.map(k => JSON.stringify(t[k] ?? PARTS[k])), figs0 = new Map(Object.values(t.figs).map(f => [f.id, JSON.stringify(f)])), of = t.figs[m.id]?.name || t.asks.find(a => a.id === m.ask)?.title || '', r = t.fight?.round || 0, film = t.film ? { ...t.film } : null;
  return () => {
    const parts = {}, figs = {}; NAMES.forEach((k, i) => { if (was[i] !== JSON.stringify(t[k] ?? PARTS[k])) parts[k] = JSON.parse(was[i]); }); for (const f of Object.values(t.figs)) { const s = figs0.get(f.id); if (s === undefined) figs[f.id] = null; else if (s !== JSON.stringify(f)) figs[f.id] = JSON.parse(s); } for (const [id, s] of figs0) if (!Object.hasOwn(t.figs, id)) figs[id] = JSON.parse(s);
    if (!Object.keys(figs).length && !Object.keys(parts).length) return false; t.undo.push({ i: t.step = (t.step || 0) + 1, film, w: Date.now(), what: `${LABEL[m.t]}${of ? ` (${of})` : ''}`, r: t.fight?.round || r, parts, figs }); while (t.undo.length > MOST) t.undo.shift(); t.redo = []; return true;
  };
}
/** Steps written down before the slider was there have their parts loose. */
const shaped = e => { if (e.parts) return e; const { what, figs, ...parts } = e; return { w: 0, r: 0, what, figs, parts }; };
/** Puts one step's things back. Answers the same step the other way round. */
function turn(t, e) {
  const back = { i: e.i, film: t.film ? { ...t.film } : null, w: e.w, what: e.what, r: e.r, parts: {}, figs: {} };
  for (const [k, v] of Object.entries(e.parts)) { if (!Object.hasOwn(PARTS, k)) continue; back.parts[k] = t[k] ?? copy(PARTS[k]); t[k] = v ?? copy(PARTS[k]); }
  for (const [id, f] of Object.entries(e.figs)) { const now = Object.hasOwn(t.figs, id) ? t.figs[id] : null; back.figs[id] = now; if (f) { if (now?.sent) f.sent = now.sent; t.figs[id] = f; } else delete t.figs[id]; } t.film = e.film || null; return back;      // what's on somebody's sheet stays on it
}
/** Goes to where `to` steps are behind us. c: what changed, for the news. Answers the last step that was taken back or done again, and how many. */
export function goTo(t, c, to) {
  t.redo ||= []; const from = t.undo.length, all = from + t.redo.length, n = Math.max(0, Math.min(all, Math.round(Number(to) || 0))), had = new Set(Object.keys(t.figs)), met = new Set(), parts = new Set(); let last = null;
  while (t.undo.length > n) { const e = shaped(t.undo.pop()); last = e; t.redo.push(turn(t, e)); } while (t.undo.length < n) { const e = t.redo.pop(); last = e; t.undo.push(turn(t, e)); } if (!last) return { n: 0 }; c.steps = c.back = true;
  for (const e of from > n ? t.redo.slice(-(from - n)) : t.undo.slice(from)) { Object.keys(e.figs).forEach(k => met.add(k)); Object.keys(e.parts).forEach(k => parts.add(k)); }
  for (const id of met) if (Object.hasOwn(t.figs, id)) c.figs[id] = true; const gone = [...met].filter(id => had.has(id) && !Object.hasOwn(t.figs, id)); if (gone.length) c.gone = gone;
  if (t.fight) { t.fight.order = t.fight.order.filter(o => Object.hasOwn(t.figs, o.id)); t.fight.now = t.fight.now.filter(id => Object.hasOwn(t.figs, id)); } t.asks = t.asks.filter(a => Object.hasOwn(t.figs, a.fig));
  if (['wreck', 'open', 'areas', 'areaIs', 'found', 'turned'].some(k => parts.has(k))) { t.rev++; t.av = (t.av || 0) + 1; c.map = c.rules = true; } if (parts.has('items')) c.items = true; if (parts.has('ready')) c.ready = c.rules = true; return { n: n - from, what: last.what };
}
/** The steps for the DM's slider: what each one was, oldest first. */
export const stepsOf = t => ({ at: t.undo.length, l: [...t.undo, ...(t.redo || []).slice().reverse()].map(e => ({ w: e.w || 0, r: e.r || 0, what: e.what })) });
