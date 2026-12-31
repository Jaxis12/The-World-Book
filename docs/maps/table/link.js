// The line between the World Book in its window (windows.mjs) and the board that's open: a fight in the DM's notes can bring out its own monsters here. Only for whoever runs the game.
// The page in the window finds this as parent.worldbookTable; docs/js/maps/inside.js draws the buttons there.
/** Which figures on the board belong to a fight. f: { map, foes, waves } for a fight of a ready-made campaign (campmaps.js), or { refs: [{ ref, n }] } for one of the DM's own: then as many of each kind as it asks for, the nearest to the party first.
 *  Answers { here, hide: [ids], show: [ids], later: [waves], fog }: still hidden, already out, not on the board yet, and how many of those out stand where no player can look. */
export function theirs(f, figs, map, waves = []) {
  const foes = figs.filter(x => x.owner === null && !x.out), out = l => ({ here: true, hide: l.filter(x => !x.seen).map(x => x.id), show: l.filter(x => x.seen).map(x => x.id), fog: l.filter(x => x.seen && x.fog).length, later: [] });
  if (f.map) { if (f.map !== map) return { here: false, hide: [], show: [], later: [], fog: 0 }; const on = foes.filter(x => f.foes?.includes(x.from)); return { ...out(on), later: (f.waves || []).filter(w => w && waves.some(v => v.n === w && !v.on)) }; }
  const pcs = figs.filter(x => x.owner !== null), far = x => Math.min(1e6, ...pcs.map(p => (p.level === x.level ? 0 : 500) + Math.hypot(p.at[0] - x.at[0], p.at[1] - x.at[1]))), took = new Set(), l = [];
  for (const { ref, n } of f.refs || []) for (const x of foes.filter(x => ref && x.art === ref && !took.has(x.id)).sort((a, b) => !!b.seen - !!a.seen || far(a) - far(b)).slice(0, n || 1)) { took.add(x.id); l.push(x); } return { ...out(l), here: l.length > 0 };
}
/** S: the table's state. send, go(id): show that figure on the map, boss(), fight(): the fight going on, foes(): everybody who'd be in a new one. */
export function link({ S, send, go, boss, fight, foes, game, camp }) {
  const ears = new Set(), look = f => theirs(f, [...S.figs.values()], S.map?.id, S.rules?.waves || []), inFight = id => fight()?.order?.some(o => o.id === id); let t = 0, next = null;
  const out = (ids, start) => { if (!ids.length) return; send({ t: 'seen', ids, seen: true }); if (fight()) { const l = ids.filter(id => !inFight(id)); if (l.length) send({ t: 'join', ids: l }); } else if (start) send({ t: 'fight', on: true, ids: [...new Set([...foes(), ...ids])] }); go(ids[0]); };
  return {
    api: { game, camp, get ready() { return boss() && !!S.map; }, get fighting() { return !!fight(); }, fight: look, show: (f, start) => { const l = look(f); out(l.hide.length ? l.hide : start ? l.show : [], start); }, hide: f => { const l = look(f).show; if (l.length) send({ t: 'seen', ids: l, seen: false }); }, go: f => { const l = look(f); const id = l.show[0] || l.hide[0]; if (id) go(id); },
      more: f => { const w = look(f).later[0]; if (w === undefined) return; next = { f, w, till: Date.now() + 6000 }; send({ t: 'wave', wave: w, on: true }); }, listen: fn => { ears.add(fn); return () => ears.delete(fn); } },
    /** Something on the board changed. Those who come later are put on hidden first, and shown once they're here. */
    changed() { if (next) { const v = S.rules?.waves.find(x => x.n === next.w), l = v?.on ? [...S.figs.values()].filter(x => x.wave === next.w && next.f.foes?.includes(x.from) && !x.seen).map(x => x.id) : []; if (l.length) { next = null; out(l); } else if (Date.now() > next.till) next = null; } clearTimeout(t); t = setTimeout(() => { for (const fn of ears) try { fn(); } catch { ears.delete(fn); } }, 60); },
  };
}
