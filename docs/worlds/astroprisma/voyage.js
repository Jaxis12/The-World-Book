// Voyages: a game of Astroprisma. One saved thing (kind 'a', t 'voyage') holds the star map, the shared starship, the hired crew,
// connections, quests and the journal; it belongs to whoever runs it: the game master, or in a voyage without one, the captain.
// With a game master, what a roll finds first goes to a second thing only they see (t 'gm'), until they show it to the crew.
// Players write their own journal lines (t 'note'), and their Spacefarers' sheets come as copies (t 'pc', crew.js).
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { AP, get, md, FACTIONS, STATS } from './data.js';
import { rollChain, chainHtml } from './chain.js';
import { mapSvg, near, ringOf } from './map.js';
import { fightPanel, fightEvents, startFight } from './fight.js';
import { SLOTS, slotted, startProblem, layout, buildHtml, hangarHtml, pay, fitsSlot, actionDice } from './starship.js';
import { one, save } from './crew.js';
import { hexArtSelect } from './art.js';

const me = () => cloud.who()?.me.id ?? 0;
const G = 'astroprisma', mine = v => !!v && book.mine(v);
export const voyages = () => book.all('a').filter(v => v.d.g === G && v.d.t === 'voyage');
const people = () => [...(cloud.who()?.players || []), ...(cloud.who()?.mates || [])];
/** Who can come aboard: players whose DM opened Astroprisma for them (a player sees the others as mates). */
const aboard = () => [...(cloud.who()?.players || []).filter(p => p.games?.includes(G)), ...(cloud.who()?.mates || []).filter(p => p.games?.includes(G))];
export const nameOf = id => (id === 0 ? 'the DM' : id === me() ? 'you' : people().find(p => p.id === id)?.name || 'a player');
export const seeOf = v => [...new Set([0, v.owner ?? me(), ...(v.d.who || [])])];
const secret = v => book.get(`gm${v.id}`);
export const crewOf = v => book.all('a').filter(x => x.d.g === G && x.d.t === 'pc' && x.d.v === v.id).map(x => x.d.ch);
const notesOf = v => book.all('a').filter(x => x.d.g === G && x.d.t === 'note' && x.d.v === v.id);
const key = (s, n) => `${s}:${n}`;
const SHIP = () => ({ name: '', hull: 20, fuel: 20, shields: 0, modules: ['', '', '', '', '', ''], cargo: [], crew: [] });

/** The ring's first exploration table: the encounter table of that ring (a pack can name it with start: true). */
export const ringTable = ring => AP.tables.find(t => t.start && t.ring === ring) || AP.tables.find(t => t.group === 'encounters' && t.ring === ring && /encounter|exploration/i.test(`${t.id} ${t.name}`)) || AP.tables.find(t => t.group === 'encounters' && t.ring === ring);
/** A roll that found nothing: the book leaves the hex blank, to be rolled again the next time it's crossed. */
const blank = steps => { const s = steps.at(-1), r = s && get('tables', s.table)?.rows[s.at]; return !!r && /^no encounter/i.test(r.name || ''); };
/** What a rolled hex is, for the map: its name and kind, from the rows rolled. */
export function found(steps) {
  const rows = steps.map(s => ({ t: get('tables', s.table), r: get('tables', s.table)?.rows[s.at] })).filter(x => x.r);
  const g = rows.map(x => `${x.t.group} ${x.t.id}`).join(' '), kind = /settlement/.test(g) ? 'settlement' : /planet|satellite/.test(g) ? 'planet' : /hostile/.test(g) ? 'hostile' : /neutral/.test(g) ? 'neutral' : rows.some(x => x.r.fight?.length) ? 'hostile' : 'event';
  const name = ([...rows].reverse().find(x => x.r.name && !/encounter$/i.test(x.r.name))?.r.name || rows.find(x => x.r.name)?.r.name || rows[0]?.r.text || 'Explored').replace(/<[^>]+>/g, '').slice(0, 40);
  return { name: kind === 'settlement' && !/settlement|station/i.test(name) ? `${name} Settlement`.slice(0, 40) : name, kind };
}

// ------------------------------------------------------------------ the list
export function voyagesView(site) {
  if (!cloud.who() || cloud.who().off) { site.setTitle('Voyages'); site.view.innerHTML = '<section class="page ap"><h1>Voyages</h1><p>Sign in with your code on the <a href="#/">shelf</a>.</p></section>'; return; }
  site.setTitle('Voyages');
  const cards = () => voyages().sort((a, b) => (b.changed || 0) - (a.changed || 0)).map(v => `<li><a href="#/ap/v/${v.id}"><b>${esc(v.d.name || 'A voyage')}</b><span>${v.d.mode === 'gm' ? `Game master: ${esc(nameOf(v.owner))}` : `No game master; captain: ${esc(nameOf(v.owner))}`}</span><span>Cycle ${v.d.cycle || 0} · ${Object.keys(v.d.hexes || {}).length} hexes explored${v.d.over ? ' · finished' : ''}</span></a></li>`).join('') || '<li class="hint">No voyages yet.</li>';
  site.view.innerHTML = `<section class="page ap"><h1>Voyages</h1><p class="lede">A voyage is one game: a star system to explore hex by hex, a shared starship and its crew. Run it with a game master, or without one, solo or together.</p>
    <ul class="ap-cards">${cards()}</ul>
    <form class="ap-new card"><h2>New voyage</h2><label>Name <input name="name" maxlength="60" required placeholder="The name of the star system or the trip"></label>
      <fieldset><legend>How it’s run</legend><label class="ap-opt"><input type="radio" name="mode" value="gm" checked><b>With a game master (recommended)</b><small>You run it: rolls show to you first, and you choose what the crew learns. The crew see the map, the ship and the journal.</small></label>
        <label class="ap-opt"><input type="radio" name="mode" value="open"><b>Without a game master</b><small>Solo or together: the site rolls and everyone sees everything. You’re the captain who moves the ship.</small></label></fieldset>
      <fieldset><legend>Game</legend><label class="ap-opt"><input type="radio" name="kind" value="standard" checked><b>Standard</b><small>One star system.</small></label><label class="ap-opt"><input type="radio" name="kind" value="campaign"><b>Campaign mode</b><small>Three star systems, with Bases, Barriers and Faction Strength.</small></label></fieldset>
      ${aboard().length ? `<fieldset><legend>Who’s aboard</legend>${aboard().map(p => `<label class="tick"><input type="checkbox" name="who" value="${p.id}"> ${esc(p.name)}</label>`).join('')}</fieldset>` : ''}
      <p><button class="btn primary">Start the voyage</button></p></form></section>`;
  const at = location.hash, stop = book.listen(() => { if (location.hash !== at || !site.view.querySelector('.ap-cards')) return stop(); site.view.querySelector('.ap-cards').innerHTML = cards(); });
  site.view.querySelector('form').addEventListener('submit', e => {
    e.preventDefault(); const f = new FormData(e.target), id = newId(), camp = f.get('kind') === 'campaign', name = String(f.get('name')).trim();
    const d = { g: G, t: 'voyage', name, mode: f.get('mode'), kind: f.get('kind'), who: f.getAll('who').map(Number), at: 0, s: 0, cycle: 0, hexes: {}, used: {}, log: [], quests: [], links: [], ship: SHIP(), made: Date.now(),
      sys: camp ? [1, 2, 3].map(n => ({ name: `System ${n}`, type: '', str: {} })) : [{ name, type: '', str: {} }] };
    book.put({ id, kind: 'a', see: seeOf({ owner: me(), d }), d }); if (d.mode === 'gm') book.put({ id: `gm${id}`, kind: 'a', see: 'none', d: { g: G, t: 'gm', v: id, hexes: {}, notes: '' } }, { undo: false });
    location.hash = `#/ap/v/${id}`;
  });
}

// ------------------------------------------------------------------ one voyage
const notFound = site => { site.setTitle('Voyage not found'); site.view.innerHTML = '<section class="page ap"><h1>Voyage not found</h1><p>It may not be shared with you. <a href="#/ap/voyages">All voyages</a></p></section>'; };
let pick = null;
export function voyageView(id, site) {
  const v0 = book.get(id);
  if (!v0) {      // just signed in, or opened from a link: the saved things may still be on their way
    const at = location.hash, stop = book.listen(() => { if (location.hash !== at) return stop(); if (book.get(id)) { stop(); voyageView(id, site); } });
    book.fresh?.(0); setTimeout(() => { if (location.hash === at && !book.get(id)) { stop(); notFound(site); } }, 6000);
    site.setTitle('Voyage'); site.view.innerHTML = '<section class="page ap"><p class="hint">Looking for the voyage…</p></section>'; return;
  }
  if (v0.d.g !== G || v0.d.t !== 'voyage') return notFound(site);
  pick = null; let out = ''; site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild;
  const draw = () => {
    const v = book.get(id); if (!v || !root.isConnected || !location.hash.startsWith(`#/ap/v/${id}`)) return; const d = v.d, runs = mine(v), gm = d.mode === 'gm', sec = runs && gm ? secret(v) : null, s = d.s || 0, sys = d.sys?.[s] || {};
    site.setTitle(d.name || 'Voyage'); const keep = document.activeElement?.dataset && Object.entries(document.activeElement.dataset)[0];
    const seen = Object.fromEntries(Object.entries(d.hexes || {}).filter(([k]) => k.startsWith(`${s}:`)).map(([k, x]) => [Number(k.split(':')[1]), x]));
    if (sec) for (const [k, x] of Object.entries(sec.d.hexes || {})) { const n = Number(k.split(':')[1]); if (k.startsWith(`${s}:`) && !seen[n]?.steps) seen[n] = { ...found(x.steps || []), kind: 'secret' }; }
    const type = get('systems', sys.type), marks = Object.fromEntries([...(type?.bases || []).map(n => [n, 'base']), ...(type?.barriers || []).map(n => [n, 'barrier'])]);
    const can = runs && !d.over && !d.fight?.on ? near(d.at || 0) : [], h = pick ?? d.at, here = h ? (d.hexes?.[key(s, h)] || null) : null, hid = sec?.d.hexes?.[key(s, h)];
    const crew = crewOf(v), notes = notesOf(v), ship = { ...SHIP(), ...d.ship };
    const opened = [...root.querySelectorAll('details')].map(x => x.open), payer = root.querySelector('[data-sypayer]')?.value;
    root.innerHTML = `<section class="page ap ap-voyage"><p class="ap-crumb"><a href="#/ap/voyages">Voyages</a> · ${gm ? `Game master: ${esc(nameOf(v.owner))}` : `No game master · captain: ${esc(nameOf(v.owner))}`}${d.kind === 'campaign' ? ' · Campaign mode' : ''}</p>
      <header class="ap-head"><h1>${esc(d.name || 'Voyage')}</h1><span>Cycle ${d.cycle || 0}${d.kind === 'campaign' ? ` · ${esc(sys.name || `System ${s + 1}`)}` : ''}${d.over ? ' · finished' : ''}</span></header>
      ${d.kind === 'campaign' ? `<nav class="ap-tabs">${(d.sys || []).map((x, i) => `<button type="button" class="${i === s ? 'on' : ''}" data-sys="${i}" ${runs ? '' : 'disabled'}>${esc(x.name || `System ${i + 1}`)}${get('systems', x.type) ? `: ${esc(get('systems', x.type).name)}` : ''}</button>`).join('')}</nav>` : ''}
      <div class="ap-two"><div class="ap-mapbox">${mapSvg({ seen, ship: d.at || 0, can, marks, pick })}
        <p class="hint">${runs ? (d.fight?.on ? 'Finish the fight before moving on.' : (d.at || 0) === 0 ? 'Pick a hex next to the star to start the first cycle.' : 'Pick a lit hex, then press it again or “Move here”: that’s one cycle, and 1 Fuel.') : 'The map shows what the crew knows.'} Click any hex to read about it.</p>${runs ? endOfCycle(d.cycle || 0) : ''}</div>
        <div class="ap-side">${out}${d.fight?.on ? fightPanel(v, runs) : ''}${hexPanel(v, h, here, hid, runs, gm, !!out && h === d.at)}</div></div>
      <div class="ap-cols">${shipPanel(v, ship, runs)}${crewPanel(v, crew, ship, runs)}</div>
      <div class="ap-cols">${journal(v, notes)}${questPanel(v, runs)}</div>
      ${d.kind === 'campaign' ? campaignPanel(v, runs) : ''}
      ${runs ? `<div class="ap-panel"><h2>Voyage</h2>${gm ? `<p>Game master’s notes, only for you:</p><textarea data-gmnotes rows="3">${esc(sec?.d.notes || '')}</textarea>` : ''}
        ${aboard().length ? `<fieldset><legend>Who’s aboard</legend>${aboard().map(p => `<label class="tick"><input type="checkbox" data-who="${p.id}" ${(d.who || []).includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</fieldset>` : ''}
        <p><label class="tick"><input type="checkbox" data-over ${d.over ? 'checked' : ''}> The voyage is over</label> <button type="button" class="btn danger small" data-delete>Delete the voyage</button></p></div>` : ''}</section>`;
    root.querySelectorAll('details').forEach((x, i) => { if (opened[i]) x.open = true; }); if (payer && root.querySelector('[data-sypayer]')) root.querySelector('[data-sypayer]').value = payer;
    out = ''; if (keep) root.querySelector(`[data-${keep[0].replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}="${keep[1]}"]`)?.focus({ preventScroll: true });
  };
  const put = d => { const v = book.get(id), nd = { ...v.d, ...d }; book.put({ id, kind: 'a', see: seeOf({ ...v, d: nd }), d: nd }); };
  const putSecret = d => { const sv = secret(book.get(id)); book.put({ id: `gm${id}`, kind: 'a', see: 'none', d: { ...(sv?.d || { g: G, t: 'gm', v: id, hexes: {} }), ...d } }, { undo: false }); };
  const logLine = (v, text, at = v.d.at || 0, c = v.d.cycle || 0) => [...(v.d.log || []), { c, s: v.d.s || 0, h: at, text, at: Date.now() }].slice(-400);

  /** One cycle: move 1 hex (1 Fuel; at 0 Fuel, 10 Hull), and if it's new, the Exploration Roll. */
  function move(n) {
    const v = book.get(id), d = v.d, s = d.s || 0, ship = { ...SHIP(), ...d.ship }, k = key(s, n), gm = d.mode === 'gm', had = d.hexes?.[k] || secret(v)?.d.hexes?.[k];
    const moved = ship.fuel > 0 ? { ...ship, fuel: ship.fuel - 1 } : { ...ship, hull: Math.max(0, ship.hull - 10) }, cycle = (d.cycle || 0) + 1, ring = ringOf(n);
    let hexes = d.hexes || {}; const used = { ...(d.used || {}) }; let text = `Moved to hex ${n} (${ring} ring)${ship.fuel > 0 ? '' : ': no Fuel, so 10 Hull'}.`;
    if (!had) {
      const t = ringTable(ring), steps = t ? rollChain(t.id, tid => used[tid] || []) : [];
      for (const st of steps) used[st.table] = [...(used[st.table] || []), st.at];
      const f = found(steps), entry = { ...f, steps, cycle, at: Date.now() };
      if (blank(steps)) { text += ' Nothing there this time: the hex stays blank and is rolled again next time.'; out = `<div class="ap-panel ap-found"><h2>Hex ${n}: the Exploration Roll</h2>${chainHtml(steps)}</div>`; }
      else if (gm) { putSecret({ hexes: { ...(secret(v)?.d.hexes || {}), [k]: entry } }); hexes = { ...hexes, [k]: { name: 'Explored', kind: 'unknown', cycle, hidden: true } }; text += ' The game master rolled what’s there.'; }
      else { hexes = { ...hexes, [k]: entry }; text += ` Found: ${f.name}.`; }
      out = `<div class="ap-panel ap-found"><h2>Hex ${n}: the Exploration Roll</h2>${steps.length ? chainHtml(steps) : '<p>There’s no encounter table for this ring in the books yet.</p>'}${gm ? '<p class="hint">Only you see this. Press “Show the crew” on the hex when they should know.</p>' : ''}</div>`;
    } else text += ' Already explored: no new roll.';
    pick = null; put({ at: n, cycle, ship: moved, hexes, used, log: logLine(v, text, n, cycle) });
  }

  draw(); const stop = book.listen(() => draw());
  window.addEventListener('hashchange', () => stop(), { once: true });
  const live = setInterval(() => { if (!root.isConnected || !location.hash.startsWith(`#/ap/v/${id}`)) return clearInterval(live); book.live?.(4000); }, 4000);
  fightEvents(root, id, { put });

  root.addEventListener('click', e => {
    const g = e.target.closest('[data-hex]'), b = e.target.closest('button'), v = book.get(id); if (!v) return; const d = v.d, s = d.s || 0;
    if (g) { const n = Number(g.dataset.hex); if (mine(v) && !d.over && !d.fight?.on && near(d.at || 0).includes(n) && pick === n) return move(n); pick = n; return draw(); }
    if (!b) return; const x = b.dataset;
    if (x.move) return move(Number(x.move));
    if (x.show) { const k = key(s, Number(x.show)), en = secret(v)?.d.hexes?.[k]; if (!en) return; put({ hexes: { ...d.hexes, [k]: en }, log: logLine(v, `Hex ${x.show}: ${en.name}.`) }); }
    if (x.reroll) { const n = Number(x.reroll), t = ringTable(ringOf(n)); if (!t) return; const steps = rollChain(t.id), en = { ...found(steps), steps, cycle: d.cycle, at: Date.now() }, k = key(s, n);
      out = `<div class="ap-panel ap-found"><h2>Hex ${n}: rolled again</h2>${chainHtml(steps)}</div>`; if (d.mode === 'gm') putSecret({ hexes: { ...(secret(v)?.d.hexes || {}), [k]: en } }); else put({ hexes: { ...d.hexes, [k]: en } }); }
    if (x.again) { const t = get('tables', x.again); if (!t) return; out = `<div class="ap-panel ap-found">${chainHtml(rollChain(t.id))}</div>`; draw(); }
    if (x.fight) startFight(id, JSON.parse(x.fight), { put, crew: crewOf(v) });
    if (x.sys !== undefined) { pick = null; put({ s: Number(x.sys), at: 0 }); }
    if (x.addq !== undefined) { const t = root.querySelector('[data-qtext]').value.trim(); if (t) put({ quests: [...(d.quests || []), { text: t, done: false }] }); }
    if (x.addl !== undefined) { const t = root.querySelector('[data-ltext]').value.trim(); if (t) put({ links: [...(d.links || []), { name: t, loc: '', data: '', aff: 0 }] }); }
    if (x.addc !== undefined) { const r = get('roles', root.querySelector('[data-crole]').value), nm = root.querySelector('[data-cname]').value.trim(); if (!r) return; put({ ship: { ...SHIP(), ...d.ship, crew: [...(d.ship?.crew || []), { name: nm || r.name, role: r.id, hp: 20, hired: root.querySelector('[data-chired]').checked }] } }); }
    if (x.dropc !== undefined) { const c = [...(d.ship?.crew || [])]; c.splice(Number(x.dropc), 1); put({ ship: { ...SHIP(), ...d.ship, crew: c } }); }
    if (Object.keys(x).some(k => k.startsWith('sy'))) return shipyard(v, x);
    if (x.cargo !== undefined) { const gg = get('gear', root.querySelector('[data-cargog]').value), t = root.querySelector('[data-cargon]').value.trim(); if (!gg && !t) return; put({ ship: { ...SHIP(), ...d.ship, cargo: [...(d.ship?.cargo || []), { id: gg?.id || '', name: gg?.name || t, n: 1 }] } }); }
    if (x.dropcargo !== undefined) { const c = [...(d.ship?.cargo || [])]; c.splice(Number(x.dropcargo), 1); put({ ship: { ...SHIP(), ...d.ship, cargo: c } }); }
    if (x.step) {
      const [a, i, f] = x.step.split('.'), by = Number(x.by), ship = { ...SHIP(), ...d.ship };
      if (a === 'ship') ship[i] = Math.max(0, Math.min(i === 'shields' ? 99 : 20, (ship[i] || 0) + by));
      else if (a === 'crew') ship.crew = ship.crew.map((c, j) => (j === Number(i) ? { ...c, [f]: Math.max(0, Math.min(20, (c[f] ?? 20) + by)) } : c));
      else if (a === 'link') return put({ links: d.links.map((l, j) => (j === Number(i) ? { ...l, aff: Math.max(0, Math.min(3, (l.aff || 0) + by)) } : l)) });
      else return; put({ ship });
    }
    if (x.note !== undefined) { const t = root.querySelector('[data-notetext]').value.trim(); if (!t) return; if (mine(v)) put({ log: logLine(v, t) }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', v: id, text: t, c: d.cycle || 0 } }); }
    if (x.delete !== undefined && confirm(`Delete ${d.name || 'this voyage'}? Its map, ship and journal go for good.`)) { book.remove([id, ...(secret(v) ? [`gm${id}`] : [])]); location.hash = '#/ap/voyages'; }
  });
  /** Building the ship, and the Hangar. */
  function shipyard(v, x) {
    const d = v.d, ship = { ...SHIP(), ...d.ship }, mods = [...ship.modules], cargo = [...ship.cargo], who = () => one(root.querySelector('[data-sypayer]')?.value), say = m => alert(m);
    const done = (text, more = {}) => put({ ship: { ...ship, modules: mods, cargo, ...more }, log: logLine(v, text) });
    if (x.sytake !== undefined) { const s = get('ships', root.querySelector('input[name=apstarter]:checked')?.value); if (!s) return say('Pick a design first.'); return done(`The crew’s starship: a ${s.name}.`, { modules: slotted(s.modules), name: ship.name || s.name }); }
    if (x.sybuild !== undefined) { const why = startProblem(own); if (why) return say(why); const m = slotted(own); own = ['', '', '', '']; return done('The crew built their starship.', { modules: m }); }
    if (x.sybuyit !== undefined) {
      const g = get('gear', root.querySelector('[data-sybuy]').value), into = root.querySelector('[data-syinto]').value, c = who(); if (!g) return say('Pick a module.'); if (!c) return say('Pick who pays.');
      let at = into === 'cargo' ? -1 : into === '' ? SLOTS.findIndex((s, i) => !mods[i] && fitsSlot(g, s)) : Number(into);
      if (into === '' && at < 0) return say(`There’s no free ${g.slot} slot: pick a module to replace, or the Cargo Hold.`);
      if (at >= 0 && !fitsSlot(g, SLOTS[at])) return say(`${g.name} doesn’t go in that slot.`);
      const old = at >= 0 ? get('gear', mods[at]) : null; if ((at < 0 || old) && cargo.length >= 6) return say('The Cargo Hold is full.');
      const r = pay(c, g.cost); if (r.why) return say(r.why); save(r.c, c.owner);
      if (at < 0) cargo.push({ id: g.id, name: g.name, n: 1 }); else { if (old) cargo.push({ id: old.id, name: old.name, n: 1 }); mods[at] = g.id; }
      return done(`Bought ${g.name} (${Object.entries(g.cost || {}).map(([k, n]) => `${n} ${k === 'exp' ? 'EXP' : k[0].toUpperCase() + k.slice(1)}`).join(', ')}), paid by ${c.name || 'a Spacefarer'}${old ? `; ${old.name} went to the Cargo Hold` : ''}.`);
    }
    if (x.sysell !== undefined) {
      const i = Number(x.sysell), g = get('gear', mods[i]), c = who(); if (!g) return; if (!c && g.sell) return say('Pick who gets the Scraps.');
      if (!confirm(`Sell ${g.name}${g.sell ? ` for ${Object.values(g.sell)[0]} Scraps` : ''}?`)) return;
      if (c && g.sell) { const c2 = { ...c }; for (const [k, n] of Object.entries(g.sell)) c2[k] = (c2[k] || 0) + (Number(n) || 0); save(c2, c.owner); }
      mods[i] = ''; return done(`Sold ${g.name}${c && g.sell ? ` to the Hangar; ${c.name} got the Scraps` : ''}.`);
    }
    if (x.systow !== undefined) { const i = Number(x.systow), g = get('gear', mods[i]); if (!g) return; if (cargo.length >= 6) return say('The Cargo Hold is full.'); cargo.push({ id: g.id, name: g.name, n: 1 }); mods[i] = ''; return done(`${g.name} went to the Cargo Hold.`); }
    if (x.syfit !== undefined) { const i = Number(x.syfit), g = get('gear', cargo[i]?.id), at = g ? SLOTS.findIndex((s, k) => !mods[k] && fitsSlot(g, s)) : -1; if (at < 0) return say(`There’s no free ${g?.slot || ''} slot.`); mods[at] = g.id; cargo.splice(i, 1); return done(`${g.name} was installed.`); }
    if (x.sybuyship !== undefined) {
      const s = get('ships', root.querySelector('[data-syship]').value), c = who(); if (!s) return say('Pick a ship.'); if (!c) return say('Pick who pays.');
      if (!confirm(`Buy a ${s.name}? Your ship’s modules stay at the Hangar.`)) return; const r = pay(c, s.price); if (r.why) return say(r.why); save(r.c, c.owner);
      return done(`Bought a ${s.name}, paid by ${c.name || 'a Spacefarer'}.`, { modules: slotted(s.modules), hull: 20 });
    }
  }
  root.addEventListener('keydown', e => { const g = e.target.closest?.('[data-hex]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  root.addEventListener('change', e => {
    const v = book.get(id); if (!v || !mine(v)) return; const d = v.d, t = e.target, x = t.dataset;
    if (x.who) put({ who: t.checked ? [...new Set([...(d.who || []), Number(x.who)])] : (d.who || []).filter(w => w !== Number(x.who)) });
    if (x.over !== undefined) put({ over: t.checked });
    if (x.tok !== undefined) { const k = key(d.s || 0, Number(x.tok)); if (d.hexes?.[k]) put({ hexes: { ...d.hexes, [k]: { ...d.hexes[k], tok: t.value || undefined } } }); }
    if (x.gmnotes !== undefined) putSecret({ notes: t.value });
    if (x.shipname !== undefined) put({ ship: { ...SHIP(), ...d.ship, name: t.value } });
    if (x.syown !== undefined) { own[Number(x.syown)] = t.value; const p = root.querySelector('[data-syprob]'); if (p) p.textContent = startProblem(own); return; }
    if (x.mod !== undefined) { const m = [...{ ...SHIP(), ...d.ship }.modules]; m[Number(x.mod)] = t.value; put({ ship: { ...SHIP(), ...d.ship, modules: m } }); }
    if (x.q !== undefined) put({ quests: d.quests.map((q, i) => (i === Number(x.q) ? { ...q, done: t.checked } : q)) });
    if (x.lk !== undefined) { const [i, f] = x.lk.split('.'); put({ links: d.links.map((l, j) => (j === Number(i) ? { ...l, [f]: t.value } : l)) }); }
    if (x.systype !== undefined) put({ sys: d.sys.map((y, i) => (i === Number(x.systype) ? { ...y, type: t.value } : y)) });
    if (x.sysname !== undefined) put({ sys: d.sys.map((y, i) => (i === Number(x.sysname) ? { ...y, name: t.value } : y)) });
    if (x.str !== undefined) { const [i, f] = x.str.split('.'); put({ sys: d.sys.map((y, j) => (j === Number(i) ? { ...y, str: { ...y.str, [f]: Math.max(0, Math.min(3, Number(t.value) || 0)) } } : y)) }); }
  });
}

/** What the rules ask at the end of each cycle, and the rolls an expansion adds then (tables with cycle: 'every', 'odd' or 'even'). */
function endOfCycle(c) {
  const rolls = AP.tables.filter(t => t.cycle === 'every' || (t.cycle === 'odd' && c % 2) || (t.cycle === 'even' && c && !(c % 2)));
  return `<p class="hint">End of each cycle: +3 Energy for anyone at 20 Health, 10 Serum for each hired crewmate, and skills can be used again.</p>${rolls.length ? `<p class="ap-rollbar"><span class="hint">Cycle ${c}:</span>${rolls.map(t => `<button type="button" class="btn small" data-again="${t.id}">${esc(t.name)}</button>`).join('')}</p>` : ''}`;
}
function hexPanel(v, n, here, hid, runs, gm, shown = false) {
  if (!n) return '<div class="ap-panel"><h2>The star</h2><p>The ship starts here. Each cycle it moves one hex.</p></div>';
  const d = v.d, entry = gm && runs ? hid || here : here, fights = [...new Set((entry?.steps || []).flatMap(s => get('tables', s.table)?.rows[s.at]?.fight || []))];
  const canGo = runs && n !== d.at && near(d.at || 0).includes(n) && !d.fight?.on && !d.over;
  return `<div class="ap-panel"><h2>Hex ${n} <small>${esc(ringOf(n))} ring</small></h2>
    ${entry?.steps ? `${shown ? '' : chainHtml(entry.steps)}${gm && runs && !here?.steps ? `<p><button type="button" class="btn small primary" data-show="${n}">Show the crew</button></p>` : ''}` : here?.hidden ? '<p>Explored. The game master tells you what’s here.</p>' : '<p>Not explored yet.</p>'}
    ${runs && entry?.steps ? `<p class="ap-rollbar">${fights.length && !d.fight?.on ? `<button type="button" class="btn small primary" data-fight="${esc(JSON.stringify(fights))}">Start the fight</button>` : ''}<button type="button" class="btn small" data-reroll="${n}">Roll this hex again</button></p>` : ''}
    ${here?.steps && found(here.steps).kind === 'settlement' ? `<p><a class="btn small primary" href="#/ap/market/weapons?v=${v.id}&h=${n}">Shop at this Settlement</a></p>` : ''}
    ${runs && here?.steps ? hexArtSelect(here.tok, n) : ''}
    ${canGo ? `<p><button type="button" class="btn primary" data-move="${n}">Move here (1 Fuel)</button></p>` : ''}</div>`;
}
const opts = (kinds, at, slot) => `<option value="">–</option>${AP.gear.filter(g => kinds.includes(g.kind) && (!slot || (slot === 'open' ? !['control', 'engines'].includes(g.slot) : g.slot === slot))).map(g => `<option value="${g.id}" ${g.id === at ? 'selected' : ''}>${esc(g.name)}${g.tier ? ` (tier ${g.tier})` : ''}</option>`).join('')}`;
export const step = (path, val, label, max) => `<span class="ap-num"><span>${label}</span><button type="button" data-step="${path}" data-by="-1" aria-label="${label} −1">−</button><b>${val}${max ? `/${max}` : ''}</b><button type="button" data-step="${path}" data-by="1" aria-label="${label} +1">+</button></span>`;
let own = ['', '', '', ''];
/** The Spacefarers aboard whose sheets this person may change: they pay for modules and ships, and get the Scraps from a sale. */
const payers = v => crewOf(v).map(c => one(c.id)).filter(Boolean);
function shipPanel(v, ship, runs) {
  const built = ship.modules.some(Boolean);
  return `<div class="ap-panel"><h2>Starship ${built ? `<small>${actionDice(ship.modules) || '–'} Action Dice a turn</small>` : ''}</h2><fieldset ${runs ? '' : 'disabled'}><input class="ap-title small" data-shipname value="${esc(ship.name)}" placeholder="The ship’s name" aria-label="The ship’s name">
    <div class="ap-nums">${step('ship.hull', ship.hull, 'Hull', 20)}${step('ship.fuel', ship.fuel, 'Fuel', 20)}${step('ship.shields', ship.shields, 'Shields')}</div>
    ${built ? layout(ship.modules) : runs ? buildHtml({ own }) : '<p class="hint">The ship hasn’t been built yet.</p>'}
    ${built && runs ? hangarHtml(ship.modules, ship.cargo, payers(v)) : ''}
    ${runs ? `<details class="ap-hangar"><summary>Change the modules by hand</summary><div class="ap-slots">${SLOTS.map((sl, i) => `<label><small>${sl === 'open' ? 'Weapons / Systems' : sl[0].toUpperCase() + sl.slice(1)}</small><select data-mod="${i}">${opts(['module'], ship.modules[i], sl)}</select></label>`).join('')}</div></details>` : ''}
    <h3>Cargo Hold <small>${ship.cargo.length} of 6</small></h3><ul class="ap-inv">${ship.cargo.map((c, i) => `<li><span>${c.id ? `<a href="#/ap/gear/${c.id}">${esc(c.name)}</a>` : esc(c.name)}</span>${runs ? `<button type="button" class="btn small" data-dropcargo="${i}" aria-label="Remove">×</button>` : ''}</li>`).join('')}</ul>
    ${runs && ship.cargo.length < 6 ? `<p class="ap-add"><select data-cargog aria-label="Gear">${opts(['item', 'narco', 'armor', 'quest', 'ranged', 'melee', 'mod', 'module', 'cyber'], '')}</select><input data-cargon placeholder="…or type a thing" aria-label="Thing"><button type="button" class="btn small" data-cargo>Add</button></p>` : ''}</fieldset></div>`;
}

function crewPanel(v, crew, ship, runs) {
  const statLine = s => Object.entries(STATS).map(([k, n]) => `${n.slice(0, 3).toUpperCase()} ${s?.[k] ?? 0}`).join(' ');
  return `<div class="ap-panel"><h2>Crew <small>at most 4, Spacefarers included</small></h2>
    ${crew.map(c => `<div class="ap-crew"><b><a href="#/ap/crew/${c.id}">${esc(c.name || 'A Spacefarer')}</a></b> <span>${esc([get('origins', c.origin)?.name, get('roles', c.role)?.name].filter(Boolean).join(' · '))}</span><span>Health ${c.hp} · Energy ${c.energy} · Armor ${c.armor} · ${statLine(c.stats)}</span></div>`).join('') || '<p class="hint">No Spacefarers aboard yet: open a Spacefarer’s sheet and pick this voyage.</p>'}
    ${ship.crew.map((c, i) => { const r = get('roles', c.role); return `<div class="ap-crew npc"><b>${esc(c.name)}</b> <span>${r ? `<a href="#/ap/role/${r.id}">${esc(r.name)}</a>` : ''}${c.hired ? ' · hired, 10 Serum a cycle' : ''}</span>${r ? `<span>${statLine(r.stats)}</span>` : ''}<span class="ap-nums">${runs ? step(`crew.${i}.hp`, c.hp ?? 20, 'Health', 20) : `Health ${c.hp ?? 20}`}${runs ? ` <button type="button" class="btn small" data-dropc="${i}">Leaves</button>` : ''}</span>${r?.passive ? `<small>${esc(r.passive)}</small>` : ''}</div>`; }).join('')}
    ${runs && crew.length + ship.crew.length < 4 ? `<p class="ap-add"><input data-cname placeholder="Name" aria-label="Name"><select data-crole aria-label="Role">${AP.roles.map(r => `<option value="${r.id}">${esc(r.name)}${r.faction ? ` (${esc(get('factions', r.faction)?.name || r.faction)}, Favor 5)` : ''}</option>`).join('')}</select><label class="tick"><input type="checkbox" data-chired> Hired</label><button type="button" class="btn small" data-addc>Recruit</button></p>` : ''}
    <h3>Connections</h3>${(v.d.links || []).map((l, i) => `<div class="ap-link"><input data-lk="${i}.name" value="${esc(l.name)}" aria-label="Name" ${runs ? '' : 'disabled'}><input data-lk="${i}.loc" value="${esc(l.loc)}" placeholder="Where (tile)" ${runs ? '' : 'disabled'}><input data-lk="${i}.data" value="${esc(l.data)}" placeholder="Data" ${runs ? '' : 'disabled'}>${runs ? step(`link.${i}`, l.aff || 0, 'Affinity', 3) : `Affinity ${l.aff || 0}/3`}</div>`).join('') || '<p class="hint">Nobody yet. At 3 Affinity a connection can join the crew.</p>'}
    ${runs ? '<p class="ap-add"><input data-ltext placeholder="A new connection" aria-label="New connection"><button type="button" class="btn small" data-addl>Add</button></p>' : ''}</div>`;
}
function journal(v, notes) {
  const lines = [...(v.d.log || []).map(l => ({ ...l, by: v.owner })), ...notes.map(n => ({ c: n.d.c, text: n.d.text, by: n.owner, at: n.changed }))].sort((a, b) => (a.at || 0) - (b.at || 0));
  return `<div class="ap-panel ap-journal"><h2>Journal</h2><ol>${lines.slice(-80).map(l => `<li><small>Cycle ${l.c || 0}${l.by !== v.owner ? `, ${esc(nameOf(l.by))}` : ''}</small> ${esc(l.text)}</li>`).join('') || '<li class="hint">Nothing yet.</li>'}</ol>
    <p class="ap-add"><textarea data-notetext rows="2" placeholder="Write 2 or 3 sentences about this cycle" aria-label="Journal entry"></textarea><button type="button" class="btn small" data-note>Add to the journal</button></p></div>`;
}
function questPanel(v, runs) {
  return `<div class="ap-panel"><h2>Quest log</h2><ul class="ap-quests">${(v.d.quests || []).map((q, i) => `<li><label class="tick"><input type="checkbox" data-q="${i}" ${q.done ? 'checked' : ''} ${runs ? '' : 'disabled'}> ${esc(q.text)}</label></li>`).join('') || '<li class="hint">No quests yet.</li>'}</ul>
    ${runs ? '<p class="ap-add"><input data-qtext placeholder="A mission or sidequest" aria-label="New quest"><button type="button" class="btn small" data-addq>Add</button></p>' : ''}
    <h3>Ask the Oracle</h3><p class="ap-rollbar">${AP.tables.filter(t => t.group === 'oracle').map(t => `<button type="button" class="btn small" data-again="${t.id}">${esc(t.name)}</button>`).join('')}</p></div>`;
}
function campaignPanel(v, runs) {
  const rule = AP.rules.find(r => /campaign/i.test(r.ch || '') || /campaign/i.test(r.id));
  return `<div class="ap-panel"><h2>Campaign</h2><p class="hint">Three systems. Roll each one’s type, then track Faction Strength (0–3) as Bases are held. ${rule ? `<a href="#/ap/rules/${rule.id}">The rules</a>` : ''}</p>
    <div class="ap-cols">${(v.d.sys || []).map((y, i) => `<fieldset class="ap-sys" ${runs ? '' : 'disabled'}><input data-sysname="${i}" value="${esc(y.name)}" aria-label="System name"><select data-systype="${i}" aria-label="System type"><option value="">Type not rolled</option>${AP.systems.map(t => `<option value="${t.id}" ${y.type === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
      ${FACTIONS.map(f => `<label class="ap-num"><span>${esc(get('factions', f)?.name || f)}</span><input type="number" min="0" max="3" data-str="${i}.${f}" value="${y.str?.[f] || 0}"></label>`).join('')}</fieldset>`).join('')}</div>
    <p class="ap-rollbar">${AP.tables.filter(t => t.group === 'campaign').map(t => `<button type="button" class="btn small" data-again="${t.id}">Roll: ${esc(t.name)}</button>`).join('')}</p></div>`;
}
