// The battles of a location: who belongs to which, and the DM's list of them beside the map. Setting one up puts its monsters on the map, hidden; starting it shows them and begins the fight.
// Plain data at the top (the table's server uses it too), the page's part below.
const plural = (n, l) => (n > 1 ? `${n} × ${l}` : l);
/** The battles of a map out of its own creatures: [{ k, foes: [creature ids], who, wave, at, level }]. Creatures of one fight have the same group; without groups their wave says it. Whoever stays out of fights isn't in one. */
export function battlesOf(dm) {
  const by = new Map(); for (const c of dm.creatures || []) { if (c.aside) continue; const k = `${c.group || ''}|${c.wave || 0}`; if (!by.has(k)) by.set(k, []); by.get(k).push(c); }
  return [...by].map(([k, l]) => { const n = new Map(); for (const c of l) { const a = String(c.name || 'Somebody').replace(/ \d+$/, ''); n.set(a, (n.get(a) || 0) + 1); } return { k, foes: l.map(c => c.id), who: [...n].map(([a, x]) => plural(x, a)).join(', '), wave: l[0].wave || 0, at: l[0].at, level: l[0].level || '' }; });
}
/** With the names the campaign gives them. named: [{ name, foes, wave, note }]. What the campaign doesn't name goes by who is in it. */
export function called(list, named = []) {
  return list.map(b => { const n = named.find(x => x.foes.includes(b.foes[0])); return { ...b, name: n ? n.name : b.who, note: n?.note || '', named: !!n, later: !!n && (n.wave || 0) !== b.wave }; });
}
/** How a battle stands: '' nobody is there, 'ready' they're there and hidden, 'seen' players can see some, 'over' all of them are out of it. */
export function stateOf(b, figs) { const l = figs.filter(f => b.foes.includes(f.from)); return !l.length ? '' : l.every(f => f.out) ? 'over' : l.some(f => f.seen) ? 'seen' : 'ready'; }

/** The page's part. h: send, say, side, goTo, fighting(), named(src): the campaign's names for this map's battles. */
export function battles(S, h) {
  const names = new Map(), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), src = () => S.boards.list.find(b => b.id === S.boards.at)?.src || '', figs = () => [...S.figs.values()], of = b => figs().filter(f => b.foes.includes(f.from)); let q = '', want = null;
  const list = () => { const s = src(); if (s && !names.has(s)) { names.set(s, []); Promise.resolve(h.named?.(s)).then(l => { if (l?.length) { names.set(s, l); h.side(); } }, () => names.delete(s)); } const named = names.get(s) || [], l = called(S.dm?.battles || [], named); return s.startsWith('areas/') && named.length ? l.filter(b => b.named) : l; };      // a map that several campaigns share: only this campaign's battles
  const roomOf = b => (S.dm?.rooms || []).find(r => (r.level || '') === b.level && (r.cells || []).some(([c, y, n]) => y === b.at?.[1] && b.at[0] >= c && b.at[0] < c + n));
  const act = (t, k, v, main) => `<button ${main ? 'class="main" ' : ''}data-${k}="${esc(v)}">${esc(t)}</button>`, row = b => { const st = stateOf(b, figs()), r = roomOf(b), on = h.fighting(), fl = b.level && (S.map.levels || []).find(l => l.id === b.level)?.name; return `<div class="battle ${st}"><b>${esc(b.name)}${b.later ? ' <small>later in this fight</small>' : ''}</b><p>${b.named ? esc(b.who) : ''}${b.named && (r || fl) ? '<br>' : ''}${r ? `${esc(r.n || '')} ${esc(r.name || '')}` : ''}${fl ? ` (${esc(fl)})` : ''}</p>${b.note ? `<p class="small">${esc(b.note)}</p>` : ''}<p class="small">${{ '': 'Not on the map.', ready: 'On the map, hidden.', seen: 'The players can see them.', over: 'Beaten.' }[st]}</p><div class="row">${st === 'over' ? '' : act(on ? 'They join the fight' : 'Start this battle', 'battlego', b.k, true)}${st ? act('Go there', 'battleat', b.k) + (st === 'ready' ? act('Show them', 'battleshow', b.k) + act('Take off', 'battleoff', b.k) : '') : act('Get ready, hidden', 'battleon', b.k)}</div></div>`; };
  return {
    html() { const l = list(), w = q.toLowerCase(), pic = src().endsWith('/picture') ? `<h2>This location has no map</h2><p>The players see its picture. This empty field lies behind it, for when a fight breaks out.</p><button class="main" data-scenecard="1">Show the picture to everybody</button>` : ''; if (!l.length) return pic + '<p class="blank">No battles are prepared for this location. Add monsters under “Everybody”, then press “Start a fight”.</p>'; const show = l.filter(b => !w || `${b.name} ${b.who} ${roomOf(b)?.name || ''}`.toLowerCase().includes(w)); return `${pic}<h2>Battles here (${l.length})</h2><p>Choose one when it happens. Players see nothing of this list.</p>${l.length > 7 ? `<input type="text" id="battleq" placeholder="Find a battle, a monster or a room" aria-label="Find a battle" autocomplete="off" value="${esc(q)}">` : ''}${show.map(row).join('') || '<p>None with that word.</p>'}`; },
    input(t) { q = t; }, list,
    click(d) {
      if ('scenecard' in d) { h.scene(src().split('/')[0]); return true; } const k = d.battlego ?? d.battleon ?? d.battleoff ?? d.battleat ?? d.battleshow; if (k === undefined) return false; const b = list().find(x => x.k === k); if (!b) return true;
      if ('battleat' in d) { const f = of(b)[0]; if (f) h.goTo(f.id); } if ('battleoff' in d) h.send({ t: 'battle', foes: b.foes, on: false }); if ('battleshow' in d) h.send({ t: 'battle', foes: b.foes, on: true, show: true }); if ('battleon' in d) h.send({ t: 'battle', foes: b.foes, on: true }); if ('battlego' in d) { want = { foes: b.foes, join: h.fighting(), until: Date.now() + 6000 }; h.send({ t: 'battle', foes: b.foes, on: true, show: true }); } return true;
    },
    /** The table answered: now they're all there, the fight can begin. */
    news() { if (!want) return; if (Date.now() > want.until) { want = null; return; } const l = figs().filter(f => want.foes.includes(f.from) && !f.out); if (!l.length || !l.every(f => f.seen)) return; const w = want; want = null; h.send(w.join ? { t: 'join', ids: l.map(f => f.id) } : { t: 'fight', on: true, ids: l.map(f => f.id) }); h.goTo(l[0].id); },
  };
}
