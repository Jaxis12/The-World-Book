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
import * as F from './fight.js';
import { remember, sendAct, actsFor, tidyActs, crewAdds } from './table.js';
import { roll } from './dice.js';
import { SLOTS, slotted, startProblem, layout, buildHtml, hangarHtml, pay, fitsSlot, actionDice } from './starship.js';
import { one, save, fresh as sheet, canRecruit } from './crew.js';
import { hangarOp } from './starship.js';
import { hexArtSelect, hexStyles, mapStyle, styleSample } from './art.js';
import { showHolo, placeHolo, hideHolo, holoAt, holoFits } from './holo.js';
import { zonesOf, turf } from './zones.js';
import { HEX_RGB, FACTION_HEX } from './art.js';
/** The faction overlay is each viewer's own choice (kept on this device). */
const overlayOn = () => { try { return localStorage.getItem('ap.factionOverlay') === '1'; } catch { return false; } };
const ZONE_COLOR = (v = null) => Object.fromEntries([...FACTIONS.flatMap(f => [[f, HEX_RGB[FACTION_HEX[f]]], [`${f}:name`, get('factions', f)?.name || f]]), ['neutral', '#c8ccd6'], ['neutral:name', 'Contested: neutral']]);
/** The map's faction zones for system s of a voyage, from what this viewer sees. */
function zonesFor(v, seen, s, type) {
  const d = v.d, campaign = d.kind === 'campaign', str = {};
  if (campaign) for (const y of (d.sys || []).slice(0, s + 1)) for (const f of FACTIONS) str[f] = Math.max(str[f] || 0, Number(y.str?.[f]) || 0);
  const hand = Object.fromEntries(Object.entries(d.claims || {}).filter(([k]) => k.startsWith(`${s}:`)).map(([k, f]) => [Number(k.split(':')[1]), f]));
  return zonesOf({ seen, hand, str, campaign, bases: type?.bases || [], barriers: type?.barriers || [] });
}
const overlayBar = (zones, runs, v) => { const on = overlayOn(), t = turf(zones || {}), colors = ZONE_COLOR(v);
  return `<div class="ap-overlaybar"><button type="button" class="ap-switch ${on ? 'on' : ''}" data-overlay role="switch" aria-checked="${on}"><span></span>Faction overlay</button>
    ${on ? `<span class="ap-zlegend">${FACTIONS.map(f => `<span title="${esc(colors[`${f}:name`])}"><i style="background:${colors[f]}"></i>${esc(colors[`${f}:name`].replace(/ (Sector|Syndicate|Arch)$/, ''))} ${t[f] || 0}</span>`).join('')}${Object.values(zones || {}).includes('neutral') ? `<span><i style="background:${colors.neutral}"></i>Contested</span>` : ''}</span>
      <small class="hint">Each faction’s Settlements${runs ? ', and in Campaign Mode the zones its Strength gives (book p.133). Set any hex by hand on its panel.' : ', and in Campaign Mode the zones its Strength gives.'}</small>` : ''}</div>`; };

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
const notesOf = v => book.all('a').filter(x => x.d.g === G && x.d.t === 'note' && x.d.v === v.id && !x.d.k);
/** What a hex is, whether it was rolled (steps) or placed by hand (kind). */
const kindOf = e => (e?.steps?.length ? found(e.steps).kind : e?.kind || '');
const nameOfThing = r => get('enemies', r)?.name || get('ships', r)?.name || r;
const roleIs = (c, re) => re.test(get('roles', c?.role)?.name || '');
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
  const story = rows.filter(x => !/^(loot|gear|names|npc)$/.test(x.t.group || ''));
  const name = ([...story].reverse().find(x => x.r.name && !/encounter$/i.test(x.r.name))?.r.name || story.find(x => x.r.name)?.r.name || rows.find(x => x.r.name)?.r.name || rows[0]?.r.text || 'Explored').replace(/<[^>]+>/g, '').slice(0, 40);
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
  remember(id);
  pick = null; let out = '', npc = null; site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild;
  const draw = () => {
    const v = book.get(id); if (!v || !root.isConnected || !location.hash.startsWith(`#/ap/v/${id}`)) return; const d = v.d, runs = mine(v), gm = d.mode === 'gm', sec = runs && gm ? secret(v) : null, s = d.s || 0, sys = d.sys?.[s] || {};
    site.setTitle(d.name || 'Voyage'); const keep = document.activeElement?.dataset && Object.entries(document.activeElement.dataset)[0];
    const seen = Object.fromEntries(Object.entries(d.hexes || {}).filter(([k]) => k.startsWith(`${s}:`)).map(([k, x]) => [Number(k.split(':')[1]), x]));
    if (sec) for (const [k, x] of Object.entries(sec.d.hexes || {})) { const n = Number(k.split(':')[1]); if (k.startsWith(`${s}:`) && !seen[n]?.steps) seen[n] = { ...found(x.steps || []), kind: 'secret' }; }
    for (const [k, f] of Object.entries(d.claims || {})) { const n = Number(k.split(':')[1]); if (k.startsWith(`${s}:`) && seen[n] && f && !['neutral', 'none'].includes(f)) seen[n] = { ...seen[n], held: f }; }      // a captured Settlement shows its new owner's colour
    const type = get('systems', sys.type), marks = Object.fromEntries([...(type?.bases || []).map(n => [n, 'base']), ...(type?.barriers || []).map(n => [n, 'barrier'])]);
    const can = runs && !d.over && !d.fight?.on ? near(d.at || 0) : [], h = pick ?? d.at, here = h ? (d.hexes?.[key(s, h)] || null) : null, hid = sec?.d.hexes?.[key(s, h)];
    const crew = crewOf(v), notes = notesOf(v), ship = { ...SHIP(), ...d.ship }, pins = {}, inFight = d.fight?.on && (d.fight.list || []).find(x => x.k === 'myship');
    if (inFight) ship.hull = inFight.hp;      // in a space battle the Hull lives in the fight
    for (const [k, list] of Object.entries(d.pins || {})) if (k.startsWith(`${s}:`) && list.length) pins[Number(k.split(':')[1])] = list.map(x => x.text).join(' · ');
    for (const x of crewAdds(v, 'pin')) if ((x.d.s || 0) === s) pins[x.d.h] = [pins[x.d.h], x.d.text].filter(Boolean).join(' · ');
    const opened = [...root.querySelectorAll('details')].map(x => x.open), payer = root.querySelector('[data-sypayer]')?.value;
    root.innerHTML = `<section class="page ap ap-voyage"><p class="ap-crumb"><a href="#/ap/voyages">Voyages</a> · ${gm ? `Game master: ${esc(nameOf(v.owner))}` : `No game master · captain: ${esc(nameOf(v.owner))}`}${d.kind === 'campaign' ? ' · Campaign mode' : ''}</p>
      <header class="ap-head"><h1>${esc(d.name || 'Voyage')}</h1><span>Cycle ${d.cycle || 0}${d.kind === 'campaign' ? ` · ${esc(sys.name || `System ${s + 1}`)}` : ''}${d.over ? ' · finished' : ''}</span></header>
      ${d.kind === 'campaign' ? `<nav class="ap-tabs">${(d.sys || []).map((x, i) => `<button type="button" class="${i === s ? 'on' : ''}" data-sys="${i}" ${runs ? '' : 'disabled'}>${esc(x.name || `System ${i + 1}`)}${get('systems', x.type) ? `: ${esc(get('systems', x.type).name)}` : ''}</button>`).join('')}</nav>` : ''}
      ${(d.cycle || 0) < 1 && !d.over ? firstCycle(runs, gm) : ''}${scarPanel(v, ship, crew)}
      <div class="ap-two"><div class="ap-mapbox">${mapSvg({ seen, ship: d.at || 0, can, marks, pick, pins, style: mapStyle(d.style), zones: overlayOn() ? zonesFor(v, seen, s, type) : null, zoneColor: ZONE_COLOR(v) })}${hexStyles().length > 1 && runs ? styleBar(d.style) : ''}${overlayBar(overlayOn() ? zonesFor(v, seen, s, type) : null, runs, v)}
        <p class="hint">${runs ? (d.fight?.on ? 'Finish the fight before moving on.' : (d.at || 0) === 0 ? 'Pick a hex next to the star to start the first cycle.' : 'Pick a lit hex, then press it again or “Move here”: that’s one cycle, and 1 Fuel.') : 'The map shows what the crew knows.'} Click any hex to read about it.</p>${runs ? endOfCycle(d.cycle || 0) : ''}</div>
        <div class="ap-side">${out}${d.fight?.on ? fightPanel(v, runs) : ''}${hexPanel(v, h, here, hid, runs, gm, !!out && h === d.at)}${h && h === d.at && kindOf(here) === 'settlement' ? settlementPanel(v, ship, runs) : ''}</div></div>
      <div class="ap-cols">${shipPanel(v, ship, runs)}${crewPanel(v, crew, ship, runs)}</div>
      <div class="ap-cols">${journal(v, notes)}${questPanel(v, runs)}</div>
      ${d.kind === 'campaign' ? campaignPanel(v, runs) : ''}
      ${runs ? `<div class="ap-panel"><h2>Voyage</h2>${gm ? `<p>Game master’s notes, only for you:</p><textarea data-gmnotes rows="3">${esc(sec?.d.notes || '')}</textarea>` : ''}
        ${aboard().length ? `<fieldset><legend>Who’s aboard</legend>${aboard().map(p => `<label class="tick"><input type="checkbox" data-who="${p.id}" ${(d.who || []).includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</fieldset>` : ''}
        <p><label class="tick"><input type="checkbox" data-over ${d.over ? 'checked' : ''}> The voyage is over</label> <button type="button" class="btn danger small" data-delete>Delete the voyage</button></p></div>` : ''}</section>`;
    root.querySelectorAll('details').forEach((x, i) => { if (opened[i]) x.open = true; }); if (payer && root.querySelector('[data-sypayer]')) root.querySelector('[data-sypayer]').value = payer;
    out = ''; if (keep) root.querySelector(`[data-${keep[0].replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}="${keep[1]}"]`)?.focus({ preventScroll: true });
    if (holoAt()) placeHolo(root.querySelector('.ap-mapbox'));
  };
  /** On a computer, a hologram over an explored hex with what was there (this viewer's view: a game master's secret only to them). */
  const holo = (v, n) => {
    const d = v.d, s = d.s || 0, k = key(s, n), open = d.hexes?.[k], sec = mine(v) && d.mode === 'gm' ? secret(v)?.d.hexes?.[k] : null, e = open?.steps ? open : sec || open;
    if (!e || !holoFits()) return hideHolo();
    const pin = [...(d.pins?.[k] || []).map(x => x.text), ...crewAdds(v, 'pin').filter(x => (x.d.s || 0) === s && x.d.h === n).map(x => x.d.text)].filter(Boolean).join(' · ');
    const log = (d.log || []).filter(l => (l.s || 0) === s && l.h === n).slice(-2).map(l => l.text);
    showHolo(root.querySelector('.ap-mapbox'), { n, e: sec && !open?.steps ? { ...sec, kind: sec.kind || 'secret' } : e, ring: ringOf(n), style: mapStyle(d.style), log, pin, fought: !!(e.fought || open?.fought), cycleNow: d.cycle || 0 });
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
      const t = ringTable(ring), free = tid => tid === t?.id || /^(planets|satellites|names|npc|loot)$/.test(get('tables', tid)?.group || '');      // "already had" is about encounters, not the kind of hex or a planet's shape
      const steps = t ? rollChain(t.id, tid => (free(tid) ? [] : used[tid] || [])) : [];
      for (const st of steps) if (!free(st.table)) used[st.table] = [...(used[st.table] || []), st.at];
      const f = found(steps), entry = { ...f, steps, cycle, at: Date.now() };
      if (blank(steps)) { text += ' Nothing there this time: the hex stays blank and is rolled again next time.'; out = `<div class="ap-panel ap-found"><h2>Hex ${n}: the Exploration Roll</h2>${chainHtml(steps)}</div>`; }
      else if (gm) { putSecret({ hexes: { ...(secret(v)?.d.hexes || {}), [k]: entry } }); hexes = { ...hexes, [k]: { name: 'Explored', kind: 'unknown', cycle, hidden: true } }; text += ' The game master rolled what’s there.'; }
      else { hexes = { ...hexes, [k]: entry }; text += ` Found: ${f.name}.`; }
      out = `<div class="ap-panel ap-found"><h2>Hex ${n}: the Exploration Roll</h2>${steps.length ? chainHtml(steps) : '<p>There’s no encounter table for this ring in the books yet.</p>'}${gm ? '<p class="hint">Only you see this. Press “Show the crew” on the hex when they should know.</p>' : ''}</div>`;
    } else text += ' Already explored: no new roll.';
    const now = hexes[k]?.steps ? hexes[k] : secret(v)?.d.hexes?.[k] || hexes[k], hired = moved.crew.filter(c => c.hired).length;
    if (kindOf(now) === 'settlement' && moved.hull < 20) { moved.hull = 20; text += ' The Settlement’s Hangar repaired the Hull to 20.'; }
    if (hired) text += ` Upkeep: ${hired * 10} Serum for the hired crew.`;
    if (moved.hull <= 0) text += ' The Hull is at 0: an Abyssal Scar.';
    pick = null; put({ at: n, cycle, ship: moved, hexes, used, owed: (d.owed || 0) + hired * 10, log: logLine(v, text, n, cycle) });
  }

  /** The runner takes what the crew sent; everyone tidies their own taken acts and catches their sheets up with the cycles. */
  const tick = () => { const v = book.get(id); if (v) { if (mine(v)) takeActs(v); else tidyActs(v); catchUp(v); F.fightSync?.(book.get(id)); } draw(); };
  function takeActs(v) {
    const list = actsFor(v); if (!list.length) return; const ship = { ...SHIP(), ...v.d.ship }; let fight = v.d.fight; const lines = [];
    for (const a of list) {
      const o = a.d.op || {}, who = nameOf(a.owner);
      if (o.op === 'ship' && ['hull', 'fuel', 'shields'].includes(o.field)) { const by = Math.max(-40, Math.min(40, Math.round(Number(o.by) || 0))); ship[o.field] = Math.max(0, Math.min(o.field === 'shields' ? 99 : 20, (ship[o.field] || 0) + by)); if (a.d.said) lines.push(`${who}: ${a.d.said}`); }
      else if (o.op === 'fight' && F.fightAct && (fight?.on || ['start', 'took'].includes(o.do || o.kind || o.type || o.what || o.a))) { const f = F.fightAct(fight || {}, o, v); if (f) fight = f; }
      else if (o.op === 'log' && o.text) lines.push(`${who}: ${String(o.text).slice(0, 400)}`);
      else if (o.op === 'cargo' && o.add?.id && (ship.cargo || []).length < 6) { ship.cargo = [...(ship.cargo || []), { id: String(o.add.id).slice(0, 60), name: String(o.add.name || o.add.id).slice(0, 60), n: Math.max(1, Math.min(99, Number(o.add.n) || 1)) }]; lines.push(`${who} put ${o.add.name || o.add.id} in the Cargo Hold.`); }
      else if (o.op === 'hangar' && o.do) { const r = hangarOp(ship, o.do, null); if (!r.why) { Object.assign(ship, r.ship); if (r.text) lines.push(`${who}: ${r.text}`); } }
    }
    const log = lines.reduce((l, text) => [...l, { c: v.d.cycle || 0, s: v.d.s || 0, h: v.d.at || 0, text, at: Date.now() }], v.d.log || []).slice(-400);
    put({ ship, fight, log, acts: [...(v.d.acts || []), ...list.map(a => a.id)].slice(-300) });
  }
  /** End of each cycle for this person's own Spacefarers aboard: +3 Energy at 20 Health, and a Medic aboard heals anyone under 10 back to 10. */
  function catchUp(v) {
    if (!('cyc' in sheet({ cyc: 1 }))) return; const now = v.d.cycle || 0, everyone = [...crewOf(v), ...({ ...SHIP(), ...v.d.ship }.crew)], medic = everyone.some(c => roleIs(c, /medic/i));
    for (const ch of crewOf(v)) {
      const c = one(ch.id); if (!c || c.owner !== me() || c.voyage !== v.id) continue; const from = Number.isFinite(c.cyc) ? c.cyc : now;
      if (from >= now) { if (!Number.isFinite(c.cyc)) save({ ...c, cyc: now }, c.owner); continue; }
      let hp = c.hp, en = c.energy; for (let i = from; i < now; i++) { if (medic && hp < 10) hp = 10; if (hp >= 20) en = Math.min(20, en + 3); }
      save({ ...c, hp, energy: en, cyc: now }, c.owner);
    }
  }
  tick(); const stop = book.listen(tick);
  window.addEventListener('hashchange', () => stop(), { once: true });
  const live = setInterval(() => { if (!root.isConnected || !location.hash.startsWith(`#/ap/v/${id}`)) return clearInterval(live); book.fresh?.(4000); }, 4000);
  fightEvents(root, id, { put, act: op => sendAct(book.get(id), { op: 'fight', ...op }) });

  root.addEventListener('click', e => {
    const g = e.target.closest('[data-hex]'), b = e.target.closest('button'), v = book.get(id); if (!v) return; const d = v.d, s = d.s || 0;
    if (g) { const n = Number(g.dataset.hex); if (mine(v) && !d.over && !d.fight?.on && near(d.at || 0).includes(n) && pick === n) { hideHolo(); return move(n); } pick = n; draw(); holo(v, n); if (innerWidth < 820) root.querySelector('.ap-side .ap-hex')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (!b) return; const x = b.dataset;
    if (x.move) return move(Number(x.move));
    if (x.show) { const k = key(s, Number(x.show)), en = secret(v)?.d.hexes?.[k]; if (!en) return; put({ hexes: { ...d.hexes, [k]: en }, log: logLine(v, `Hex ${x.show}: ${en.name}.`) }); }
    if (x.reroll) { const n = Number(x.reroll), t = ringTable(ringOf(n)); if (!t) return; const steps = rollChain(t.id), en = { ...found(steps), steps, cycle: d.cycle, at: Date.now() }, k = key(s, n);
      out = `<div class="ap-panel ap-found"><h2>Hex ${n}: rolled again</h2>${chainHtml(steps)}</div>`; if (d.mode === 'gm') putSecret({ hexes: { ...(secret(v)?.d.hexes || {}), [k]: en } }); else put({ hexes: { ...d.hexes, [k]: en } }); }
    if (x.again) { const t = get('tables', x.again); if (!t) return; out = `<div class="ap-panel ap-found">${chainHtml(rollChain(t.id))}</div>`; draw(); }
    if (x.fight) { const refs = JSON.parse(x.fight), k = key(s, Number(x.fhex)); startFight(id, refs, { put, crew: crewOf(v), key: k });
      const v2 = book.get(id), sv = secret(v2)?.d.hexes?.[k]; if (sv) putSecret({ hexes: { ...secret(v2).d.hexes, [k]: { ...sv, fought: true } } }); if (v2.d.hexes?.[k]) put({ hexes: { ...v2.d.hexes, [k]: { ...v2.d.hexes[k], fought: true } } }); return; }
    if (x.oracle !== undefined) return window.dispatchEvent(new CustomEvent('ap:dock', { detail: { open: true, tab: x.oracle || 'ask' } }));
    if (x.pin !== undefined) { const box = root.querySelector('[data-pintext]'), txt = box?.value.trim().slice(0, 300); if (!txt) return; const n = Number(x.pin), k = key(s, n);
      if (mine(v)) put({ pins: { ...(d.pins || {}), [k]: [...(d.pins?.[k] || []), { text: txt, by: me() }] } }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', k: 'pin', v: id, s, h: n, text: txt } }); return; }
    if (x.unpin !== undefined) { const [k, i] = x.unpin.split('|'); if (book.get(i)) return book.remove(i); const list = [...(d.pins?.[k] || [])]; list.splice(Number(i), 1); return put({ pins: { ...d.pins, [k]: list } }); }
    if (x.place !== undefined) { const n = Number(x.place), nm = root.querySelector('[data-placename]')?.value.trim(), kind = root.querySelector('[data-placekind]')?.value || 'event'; if (!nm) return alert('Give the place a name.');
      return put({ hexes: { ...d.hexes, [key(s, n)]: { name: nm.slice(0, 40), kind, placed: true, cycle: d.cycle || 0, at: Date.now() } }, log: logLine(v, `Marked hex ${n} on the map: ${nm}.`) }); }
    if (x.adopt !== undefined) { const it = book.get(x.adopt); if (!it) return; const a = [...(d.adopt || []), it.id];
      if (it.d.k === 'quest') return put({ adopt: a, quests: [...(d.quests || []), { text: it.d.text, done: !!it.d.done }] });
      if (it.d.k === 'link') return put({ adopt: a, links: [...(d.links || []), { name: it.d.name, loc: it.d.loc || '', data: it.d.data || '', aff: 0 }] }); }
    if (x.dropnote !== undefined) return book.remove(x.dropnote);
    if (x.npc !== undefined) { npc = rollNpc(); out = npcCard(npc, true); return draw(); }
    if (x.savenpc !== undefined && npc) { const l = { name: npc.name, loc: '', data: npc.data, aff: 0 }; if (mine(v)) put({ links: [...(d.links || []), l] }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', k: 'link', v: id, ...l } }); npc = null; return draw(); }
    if (x.tojournal !== undefined) { const txt = x.tojournal.slice(0, 600); if (mine(v)) put({ log: logLine(v, txt) }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', v: id, text: txt, c: d.cycle || 0 } }); return; }
    if (x.toquest !== undefined) { const txt = x.toquest.slice(0, 300); if (mine(v)) put({ quests: [...(d.quests || []), { text: txt, done: false }] }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', k: 'quest', v: id, text: txt, done: false } }); return; }
    if (x.gain !== undefined) { const c = one(root.querySelector(`[data-gainwho="${x.gainat}"]`)?.value), g = JSON.parse(x.gain); if (!c) return alert('Pick who gets it.'); const c2 = { ...c }; for (const [k2, n2] of Object.entries(g)) if (['exp', 'serum', 'scraps', 'hyper', 'energy', 'hp'].includes(k2)) c2[k2] = Math.max(0, (c2[k2] || 0) + (Number(n2) || 0)); save(c2, c.owner);
      return put({ log: logLine(v, `${c.name || 'A Spacefarer'} took ${gainText(g)}.`), gained: [...(d.gained || []), x.gainat] }); }
    if (x.refuel !== undefined) { const c = one(root.querySelector('[data-refuelwho]')?.value), n2 = Math.max(1, Math.min(20, Number(root.querySelector('[data-refueln]')?.value) || 0)), ship = { ...SHIP(), ...d.ship }, want = Math.min(n2, 20 - ship.fuel);
      if (!c) return alert('Pick who pays.'); if (want <= 0) return alert('The tank is full.'); if ((c.serum || 0) < want * 3) return alert(`${c.name || 'They'} need ${want * 3} Serum.`); save({ ...c, serum: c.serum - want * 3 }, c.owner);
      if (mine(v)) return put({ ship: { ...ship, fuel: ship.fuel + want }, log: logLine(v, `${c.name} refuelled ${want} Fuel for ${want * 3} Serum.`) }); return sendAct(v, { op: 'ship', field: 'fuel', by: want }, `refuelled ${want} Fuel for ${want * 3} Serum`); }
    if (x.wiredoc !== undefined) { const c = one(x.wiredoc); if (c) { save({ ...c, hp: 20 }, c.owner); if (mine(v)) put({ log: logLine(v, `${c.name} was patched up at the Wiredoc: Health 20.`) }); } return; }
    if (x.payupkeep !== undefined) { const c = one(root.querySelector('[data-upwho]')?.value), owe = d.owed || 0; if (!c) return alert('Pick who pays.'); if ((c.serum || 0) < owe) return alert(`${c.name || 'They'} need ${owe} Serum. Unpaid crew leave the ship.`); save({ ...c, serum: c.serum - owe }, c.owner); return put({ owed: 0, log: logLine(v, `${c.name} paid the crew’s upkeep: ${owe} Serum.`) }); }
    if (x.scar !== undefined) return scar(v, x.scar);
    if (x.mapstyle !== undefined) return put({ style: x.mapstyle });
    if (x.overlay !== undefined) { try { localStorage.setItem('ap.factionOverlay', overlayOn() ? '0' : '1'); } catch { /* private mode: it just stays off */ } return draw(); }
    if (x.sys !== undefined) { pick = null; put({ s: Number(x.sys), at: 0 }); }
    if (x.addq !== undefined) { const t = root.querySelector('[data-qtext]').value.trim().slice(0, 300); if (!t) return; if (mine(v)) put({ quests: [...(d.quests || []), { text: t, done: false }] }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', k: 'quest', v: id, text: t, done: false } }); }
    if (x.addl !== undefined) { const t = root.querySelector('[data-ltext]').value.trim().slice(0, 120); if (!t) return; if (mine(v)) put({ links: [...(d.links || []), { name: t, loc: '', data: '', aff: 0 }] }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', k: 'link', v: id, name: t, loc: '', data: '' } }); }
    if (x.addc !== undefined) { const r = get('roles', root.querySelector('[data-crole]').value), nm = root.querySelector('[data-cname]').value.trim(); if (!r) return; const ok = canRecruit(r, crewOf(v)); if (!ok.ok) return alert(ok.why); put({ ship: { ...SHIP(), ...d.ship, crew: [...(d.ship?.crew || []), { name: nm || r.name, role: r.id, hp: 20, hired: root.querySelector('[data-chired]').checked }] } }); }
    if (x.dropc !== undefined) { const c = [...(d.ship?.crew || [])]; c.splice(Number(x.dropc), 1); put({ ship: { ...SHIP(), ...d.ship, crew: c } }); }
    if (Object.keys(x).some(k => k.startsWith('sy'))) return shipyard(v, x);
    if (x.cargo !== undefined) { const gg = get('gear', root.querySelector('[data-cargog]').value), t = root.querySelector('[data-cargon]').value.trim(); if (!gg && !t) return; put({ ship: { ...SHIP(), ...d.ship, cargo: [...(d.ship?.cargo || []), { id: gg?.id || '', name: gg?.name || t, n: 1 }] } }); }
    if (x.dropcargo !== undefined) { const c = [...(d.ship?.cargo || [])]; c.splice(Number(x.dropcargo), 1); put({ ship: { ...SHIP(), ...d.ship, cargo: c } }); }
    if (x.step) {
      const [a, i, f] = x.step.split('.'), by = Number(x.by), ship = { ...SHIP(), ...d.ship };
      if (a === 'ship' && !mine(v)) { sendAct(v, { op: 'ship', field: i, by }, `${i[0].toUpperCase() + i.slice(1)} ${by > 0 ? '+' : ''}${by}`); b.classList.add('sent'); setTimeout(() => b.classList.remove('sent'), 900); return; }
      if (!mine(v)) return;
      if (a === 'ship') ship[i] = Math.max(0, Math.min(i === 'shields' ? 99 : 20, (ship[i] || 0) + by));
      else if (a === 'crew') ship.crew = ship.crew.map((c, j) => (j === Number(i) ? { ...c, [f]: Math.max(0, Math.min(20, (c[f] ?? 20) + by)) } : c));
      else if (a === 'link') return put({ links: d.links.map((l, j) => (j === Number(i) ? { ...l, aff: Math.max(0, Math.min(3, (l.aff || 0) + by)) } : l)) });
      else return; put({ ship });
    }
    if (x.note !== undefined) { const t = root.querySelector('[data-notetext]').value.trim(); if (!t) return; if (mine(v)) put({ log: logLine(v, t) }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', v: id, text: t, c: d.cycle || 0 } }); }
    if (x.delete !== undefined && confirm(`Delete ${d.name || 'this voyage'}? Its map, ship and journal go for good.`)) { book.remove([id, ...(secret(v) ? [`gm${id}`] : [])]); location.hash = '#/ap/voyages'; }
  });
  /** An Abyssal Scar (book: d6 + 1 per earlier scar; 6 or more and the Spacefarer dies; otherwise Health, Hull, Fuel and Energy go to 10
   *  and the ship goes back to the STAR, then the row). For the Spacefarer picked in the panel. */
  function scar(v, whyId) {
    const c = one(root.querySelector('[data-scarwho]')?.value), t = get('tables', 'abyssal-scars') || AP.tables.find(x => x.group === 'scars'); if (!c) return alert('Pick whose scar it is.');
    const had = Number(c.scars) || 0, die = roll('d6').total, n = die + had, row = t?.rows.find(r => String(r.roll) === String(Math.min(n, 6))) || null, dead = n >= 6;
    const ship = { ...SHIP(), ...v.d.ship, hull: 10, fuel: 10 }, said = `${c.name || 'A Spacefarer'}: Abyssal Scar, d6 ${die}${had ? ` + ${had}` : ''} = ${n}. ${dead ? 'They die.' : `They survive: ${row?.name || ''}`}`;
    if (!dead) save({ ...c, hp: 10, energy: 10, scars: had + 1 }, c.owner);
    out = `<div class="ap-panel ap-found ap-scarroll"><h2>Abyssal Scar</h2><p class="ap-bigroll">${die}${had ? ` + ${had}` : ''} = <b>${n}</b></p>${row ? `<h3>${esc(row.name || '')}</h3>${md(row.text || '')}` : ''}${dead ? '<p><b>The Spacefarer dies.</b> The voyage goes on with a new Spacefarer, or ends.</p>' : '<p>Health, Hull, Fuel and Energy are set to 10, and the ship is back at the STAR.</p>'}</div>`;
    if (mine(v)) put({ at: dead ? v.d.at : 0, ship: dead ? v.d.ship : ship, log: logLine(v, said, 0) }); else { sendAct(v, { op: 'log', text: said }); draw(); }
  }
  /** Building the ship, and the Hangar. */
  function shipyard(v, x) {
    if ((x.sybuyit !== undefined || x.sysell !== undefined || x.sybuyship !== undefined || x.syfit !== undefined) && !atSettlement(v)) return alert('Modules and starships are bought, sold and fitted at a Settlement’s Hangar. Fly to a Settlement first.');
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
    const t = e.target, x = t.dataset; if (x.nq || x.nl) { const it = book.get(x.nq || x.nl); if (!it || !book.mine(it)) return; book.put({ ...it, d: x.nq ? { ...it.d, done: t.checked } : { ...it.d, [x.f]: t.value.slice(0, 200) } }); return; }
    const v = book.get(id); if (!v || !mine(v)) return; const d = v.d;
    if (x.who) put({ who: t.checked ? [...new Set([...(d.who || []), Number(x.who)])] : (d.who || []).filter(w => w !== Number(x.who)) });
    if (x.over !== undefined) put({ over: t.checked });
    if (x.claim !== undefined) { const k = key(d.s || 0, Number(x.claim)), claims = { ...(d.claims || {}) }; if (t.value) claims[k] = t.value; else delete claims[k]; return put({ claims }); }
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
  return `<p class="hint">Each cycle: anyone at 20 Health gets 3 Energy back and hired crew cost 10 Serum each (both kept for you); skills can be used again.</p>${rolls.length ? `<p class="ap-rollbar"><span class="hint">Cycle ${c}:</span>${rolls.map(t => `<button type="button" class="btn small" data-again="${t.id}">${esc(t.name.replace(/\s*:\s*column.*$/i, ''))}</button>`).join('')}</p>` : ''}`;
}
function hexPanel(v, n, here, hid, runs, gm, shown = false) {
  if (!n) return '<div class="ap-panel"><h2>The star</h2><p>The ship starts here. Each cycle it moves one hex. Only an Abyssal Scar sends it back.</p></div>';
  const d = v.d, s = d.s || 0, k = key(s, n), entry = gm && runs ? hid || here : here, rows = (entry?.steps || []).map(x => get('tables', x.table)?.rows[x.at]).filter(Boolean);
  const choices = F.fightChoices ? rows.flatMap(r => F.fightChoices(r) || []) : [], fights = [...new Set(rows.flatMap(r => r.fight || []))], won = (d.fight?.done || []).includes(k), canGo = runs && n !== d.at && near(d.at || 0).includes(n) && !d.fight?.on && !d.over;
  const said = rows.map(r => [r.name, r.text].filter(Boolean).join(': ').replace(/\[\[[a-z]+:([^\]|]+)(\|[^\]]*)?\]\]/g, (m, id, lab) => (lab ? lab.slice(1) : nameOfThing(id))).replace(/\*\*/g, '')).join(' → ').slice(0, 500);
  const gains = (entry?.steps || []).map((x, i) => ({ g: get('tables', x.table)?.rows[x.at]?.gain, at: `${k}:${i}:${entry.at || 0}` })).filter(x => x.g && Object.keys(x.g).length && !(d.gained || []).includes(x.at));
  const pinsHere = [...(d.pins?.[k] || []).map((p, i) => ({ text: p.text, by: p.by, rm: runs ? `${k}|${i}` : '' })), ...crewAdds(v, 'pin').filter(x => (x.d.s || 0) === s && x.d.h === n).map(x => ({ text: x.d.text, by: x.owner, rm: book.mine(x) || runs ? `${k}|${x.id}` : '' }))];
  const fightBtns = !runs || d.fight?.on || entry?.fought || won ? '' : choices.length ? choices.map(c => `<button type="button" class="btn small primary" data-fight='${esc(JSON.stringify(c.refs))}' data-fhex="${n}">${choices.length > 1 ? `Fight: ${esc(c.label)}` : 'Start the fight'}</button>`).join('') : fights.length ? (fights.length > 1 ? `${fights.map(f => `<button type="button" class="btn small primary" data-fight='${esc(JSON.stringify([f]))}' data-fhex="${n}">Fight: ${esc(nameOfThing(f))}</button>`).join('')}<button type="button" class="btn small" data-fight='${esc(JSON.stringify(fights))}' data-fhex="${n}">All of them</button>` : `<button type="button" class="btn small primary" data-fight='${esc(JSON.stringify(fights))}' data-fhex="${n}">Start the fight</button>`) : '';
  return `<div class="ap-panel ap-hex"><h2>Hex ${n} <small>${esc(ringOf(n))} ring</small></h2>
    ${entry?.steps ? `${shown ? '' : chainHtml(entry.steps)}${gm && runs && !here?.steps ? `<p><button type="button" class="btn small primary" data-show="${n}">Show the crew</button></p>` : ''}` : entry?.placed ? `<p class="ap-placed"><b>${esc(entry.name)}</b> <small>marked on the map by hand</small></p>` : here?.hidden ? '<p>Explored. The game master tells you what’s here.</p>' : '<p>Not explored yet.</p>'}
    ${entry?.fought || won ? '<p class="hint">This fight has been fought.</p>' : ''}
    ${fightBtns ? `<p class="ap-rollbar">${fightBtns}</p>` : ''}
    ${gains.length && (runs || d.mode !== 'gm') ? gains.map(x => `<p class="ap-gain"><b>${esc(gainText(x.g))}</b> ${payerSelect(v, 'gainwho', x.at)}<button type="button" class="btn small primary" data-gain='${esc(JSON.stringify(x.g))}' data-gainat="${esc(x.at)}">Take it</button></p>`).join('') : ''}
    ${said && (here?.steps || (runs && entry?.steps)) ? `<p class="ap-sendto"><span class="hint">Send this to</span><button type="button" class="btn small" data-tojournal="${esc(`Hex ${n}: ${said}`)}">the journal</button><button type="button" class="btn small" data-toquest="${esc(`Hex ${n}: ${(rows.at(-1)?.name || rows[0]?.name || said).replace(/\*\*/g, '').slice(0, 120)}`)}">the quest log</button></p>` : ''}
    ${runs && entry?.steps ? `<p class="ap-rollbar"><button type="button" class="btn small" data-reroll="${n}">Roll this hex again</button></p>` : ''}
    ${kindOf(here) === 'settlement' && n !== d.at ? `<p><a class="btn small" href="#/ap/market/weapons?v=${v.id}&h=${n}">Look at this Settlement’s shops</a></p>` : ''}
    ${runs && (entry || d.claims?.[k]) ? `<p class="ap-add"><label>Faction space <select data-claim="${n}"><option value="">From the map${d.kind === 'campaign' ? ' and Strength' : ''}</option>${FACTIONS.map(f => `<option value="${f}" ${d.claims?.[k] === f ? 'selected' : ''}>${esc(get('factions', f)?.name || f)}</option>`).join('')}<option value="neutral" ${d.claims?.[k] === 'neutral' ? 'selected' : ''}>Neutral (contested)</option><option value="none" ${d.claims?.[k] === 'none' ? 'selected' : ''}>Nobody’s</option></select></label></p>` : ''}
    <div class="ap-pins"><h3>Notes on this hex</h3>${pinsHere.length ? `<ul>${pinsHere.map(p => `<li>${esc(p.text)} <small>${esc(nameOf(p.by))}</small>${p.rm ? ` <button type="button" class="btn small" data-unpin="${esc(p.rm)}" aria-label="Remove">×</button>` : ''}</li>`).join('')}</ul>` : ''}
      <p class="ap-add"><input data-pintext maxlength="300" placeholder="A rumour, a lead, “treasure here?”" aria-label="Note on hex ${n}"><button type="button" class="btn small" data-pin="${n}">Pin it</button></p></div>
    ${runs && !entry?.steps && !entry?.placed && !here?.hidden ? `<details class="ap-placebox"><summary>Mark a place here</summary><p class="hint">For a place you were told about (“an I.S.F. Settlement 2 tiles south-west”): it goes on the map now, and nothing is rolled when you get there.</p>
      <p class="ap-add"><input data-placename maxlength="40" placeholder="Name"><select data-placekind aria-label="What it is"><option value="settlement">Settlement</option><option value="planet">Planet</option><option value="hostile">Danger</option><option value="neutral">Encounter</option><option value="event">Something else</option></select><button type="button" class="btn small" data-place="${n}">Mark it</button></p></details>` : ''}
    ${runs && !d.fight?.on && F.fightPicker ? `<details class="ap-anyfight"><summary>Start a fight with anyone</summary><p class="hint">For an enemy you made up, a mission or a ship you decide to attack.</p>${F.fightPicker()}</details>` : ''}
    ${runs && here?.steps ? hexArtSelect(here.tok, n) : ''}
    ${canGo ? `<p><button type="button" class="btn primary" data-move="${n}">Move here (1 Fuel)</button></p>` : ''}</div>`;
}
/** The map's look: one of the hex sheet's six styles, for everyone on the voyage. */
const styleBar = now => { const cur = mapStyle(now); return `<div class="ap-stylebar" role="group" aria-label="Map style"><span class="hint">Map style</span>${hexStyles().map(x => { const a = styleSample(x.set); return `<button type="button" class="ap-stylepick ${x.set === cur ? 'on' : ''}" data-mapstyle="${x.set}" title="${esc(x.name)}" aria-pressed="${x.set === cur}">${a ? `<img src="${a.pic}" alt="">` : ''}<small>${esc(x.name)}</small></button>`; }).join('')}</div>`; };
/** The Spacefarers aboard whose sheets this person may change, as a picker. */
const payerSelect = (v, name, at = '') => { const list = payers(v); return list.length ? `<select data-${name}="${esc(at)}" aria-label="Who">${list.map(c => `<option value="${esc(c.id)}">${esc(c.name || 'A Spacefarer')}</option>`).join('')}</select>` : '<span class="hint">(no Spacefarer of yours aboard)</span>'; };
const gainText = g => Object.entries(g).map(([k, n]) => `${n > 0 ? '+' : ''}${n} ${{ exp: 'EXP', serum: 'Serum', scraps: 'Scraps', hyper: 'Hyperdrive', hp: 'Health', energy: 'Energy', fuel: 'Fuel', hull: 'Hull' }[k] || k}`).join(', ');
/** Is the ship on a Settlement hex (rolled or marked by hand)? */
const atSettlement = v => { const k = key(v.d.s || 0, v.d.at || 0), e = v.d.hexes?.[k]?.steps ? v.d.hexes[k] : secret(v)?.d.hexes?.[k] || v.d.hexes?.[k]; return !!v.d.at && kindOf(e) === 'settlement'; };
/** The first time: what a cycle is, in four steps. */
function firstCycle(runs, gm) {
  return `<div class="ap-panel ap-first"><h2>Your first cycle</h2><ol>
    <li><b>Move.</b> ${runs ? 'Pick a lit hex next to the STAR, then press it again or “Move here”.' : `${gm ? 'The game master' : 'The captain'} moves the ship.`} Each move is one cycle and costs 1 Fuel.</li>
    <li><b>Explore.</b> A new hex rolls what’s there by itself and follows every “then roll…” for you. Read it on the right.</li>
    <li><b>Play it out.</b> Talk, fight, trade or run. Not sure what happens? <button type="button" class="btn small" data-oracle="ask">Ask the Oracle</button> a yes/no question; a Challenge Roll is in <button type="button" class="btn small" data-oracle="dice">Dice</button>.</li>
    <li><b>Write it down.</b> Two or three sentences in the journal, and pin anything you learn on the map.</li></ol>
    <p class="hint">At the end of every cycle anyone at 20 Health gets 3 Energy back, by itself. <a href="#/ap/rules">All the rules</a></p></div>`;
}
/** 0 Hull, or a Spacefarer at 0 Health: the Abyssal Scar. */
function scarPanel(v, ship, crew) {
  const down = crew.filter(c => (c.hp ?? 20) <= 0); if (ship.hull > 0 && !down.length) return '';
  const mech = [...crew, ...ship.crew].some(c => roleIs(c, /mechanic/i));
  return `<div class="ap-panel ap-scar"><h2>Abyssal Scar</h2><p>${ship.hull <= 0 ? 'The ship is at <b>0 Hull</b>.' : ''} ${down.map(c => `<b>${esc(c.name || 'A Spacefarer')}</b> is at 0 Health.`).join(' ')} Roll a d6 for the Spacefarer who bears it, +1 for each scar they already have. 6 or more and they die.</p>
    ${mech && ship.hull <= 0 ? '<p class="hint">A Mechanic aboard can use Quick Fix instead: pay 75 Scraps and the ship survives without a scar.</p>' : ''}
    <p class="ap-add">${payerSelect(v, 'scarwho')}<button type="button" class="btn primary" data-scar="1">Roll the Abyssal Scar</button></p></div>`;
}
/** Docked at a Settlement: the Hangar fixed the Hull on arrival; refuel, the Wiredoc and the shops. */
function settlementPanel(v, ship, runs) {
  const st = AP.art.find(a => a.set === 'stall' && /gear|equip|item/i.test(`${a.of} ${a.name}`)) || AP.art.find(a => a.set === 'stall');
  const mineHere = payers(v);
  return `<div class="ap-panel ap-dock-at">${st ? `<img class="ap-dockart" src="${st.pic}" alt="" loading="lazy">` : ''}<h2>At the Settlement</h2>
    <p>The Hangar repaired the Hull on arrival. ${ship.fuel < 20 ? `Fuel ${ship.fuel}/20.` : 'The tank is full.'}</p>
    ${ship.fuel < 20 && mineHere.length ? `<p class="ap-add"><b>Refuel</b> <input type="number" data-refueln min="1" max="${20 - ship.fuel}" value="${20 - ship.fuel}" aria-label="Fuel"> for 3 Serum each, paid by ${payerSelect(v, 'refuelwho')}<button type="button" class="btn small primary" data-refuel>Refuel</button></p>` : ''}
    ${mineHere.filter(c => (c.hp ?? 20) < 20).length ? `<p class="ap-add"><b>Wiredoc</b> <span class="hint">Health is fully restored on entry:</span>${mineHere.filter(c => (c.hp ?? 20) < 20).map(c => `<button type="button" class="btn small" data-wiredoc="${esc(c.id)}">Patch up ${esc(c.name || 'a Spacefarer')}</button>`).join('')}</p>` : ''}
    <p><a class="btn primary" href="#/ap/market/weapons?v=${v.id}&h=${v.d.at}">Go shopping</a></p></div>`;
}
/** A person met on the way: one roll on each NPC table, ready to keep as a connection. */
function rollNpc() {
  const pick = id => { const steps = rollChain(id), last = steps.at(-1), r = last && get('tables', last.table)?.rows[last.at]; return r ? String(r.name && !r.text ? r.name : r.text || r.name || '').replace(/\[\[[^\]]+\]\]/g, '').replace(/\*\*/g, '').trim() : ''; };
  const has = id => !!get('tables', id), f = [['Trade', 'npc-trade'], ['Feels', 'npc-emotion'], ['Looks', 'npc-look'], ['Reacts', 'npc-reaction'], ['Faction', 'npc-faction'], ['Wants', 'npc-goal'], ['Asks', 'npc-requests'], ['Lived through', 'npc-apocalypse']].filter(([, id]) => has(id)).map(([l, id]) => [l, pick(id)]);
  const name = has('npc-style') ? pick('npc-style') : '';
  return { name: name || 'Someone new', fields: f, data: f.map(([l, x]) => `${l}: ${x}`).join('; ').slice(0, 300) };
}
const npcCard = (n, save) => `<div class="ap-panel ap-found ap-npc"><h2>${esc(n.name)}</h2><dl class="ap-facts">${n.fields.map(([l, x]) => `<dt>${esc(l)}</dt><dd>${esc(x)}</dd>`).join('')}</dl>${save ? '<p><button type="button" class="btn primary" data-savenpc>Keep as a connection</button> <button type="button" class="btn small" data-npc>Roll another</button></p>' : ''}</div>`;
const opts = (kinds, at, slot) => `<option value="">–</option>${AP.gear.filter(g => kinds.includes(g.kind) && (!slot || (slot === 'open' ? !['control', 'engines'].includes(g.slot) : g.slot === slot))).map(g => `<option value="${g.id}" ${g.id === at ? 'selected' : ''}>${esc(g.name)}${g.tier ? ` (tier ${g.tier})` : ''}</option>`).join('')}`;
export const step = (path, val, label, max) => `<span class="ap-num"><span>${label}</span><button type="button" data-step="${path}" data-by="-1" aria-label="${label} −1">−</button><b>${val}${max ? `/${max}` : ''}</b><button type="button" data-step="${path}" data-by="1" aria-label="${label} +1">+</button></span>`;
let own = ['', '', '', ''];
/** The Spacefarers aboard whose sheets this person may change: they pay for modules and ships, and get the Scraps from a sale. */
const payers = v => crewOf(v).map(c => one(c.id)).filter(Boolean);
function shipPanel(v, ship, runs) {
  const built = ship.modules.some(Boolean);
  const waiting = runs ? 0 : book.all('a').filter(x => x.d.g === G && x.d.t === 'act' && x.d.v === v.id && book.mine(x) && !(v.d.acts || []).includes(x.id)).length;
  return `<div class="ap-panel"><h2>Starship ${built ? `<small>${actionDice(ship.modules) || '–'} Action Dice a turn</small>` : ''}</h2>
    <div class="ap-nums">${step('ship.hull', ship.hull, 'Hull', 20)}${step('ship.fuel', ship.fuel, 'Fuel', 20)}${step('ship.shields', ship.shields, 'Shields')}</div>
    ${runs ? '' : `<p class="hint">${waiting ? `Sent to ${esc(nameOf(v.owner))}: ${waiting} change${waiting > 1 ? 's' : ''} on the way.` : `Your + and − go to ${esc(nameOf(v.owner))}, who keeps the ship.`}</p>`}
    <fieldset ${runs ? '' : 'disabled'}><input class="ap-title small" data-shipname value="${esc(ship.name)}" placeholder="The ship’s name" aria-label="The ship’s name">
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
    ${(v.d.owed || 0) > 0 ? `<div class="ap-owed"><b>Upkeep owed: ${v.d.owed} Serum</b> <small>10 a cycle for each hired crewmate; unpaid crew leave.</small> <span class="ap-add">${payerSelect(v, 'upwho')}<button type="button" class="btn small" data-payupkeep>Pay</button></span></div>` : ''}
    <h3>Connections <button type="button" class="btn small" data-npc>Roll an NPC</button></h3>${(v.d.links || []).map((l, i) => `<div class="ap-link"><input data-lk="${i}.name" value="${esc(l.name)}" aria-label="Name" ${runs ? '' : 'disabled'}><input data-lk="${i}.loc" value="${esc(l.loc)}" placeholder="Where (tile)" ${runs ? '' : 'disabled'}><input data-lk="${i}.data" value="${esc(l.data)}" placeholder="Data" ${runs ? '' : 'disabled'}>${runs ? step(`link.${i}`, l.aff || 0, 'Affinity', 3) : `Affinity ${l.aff || 0}/3`}</div>`).join('') || '<p class="hint">Nobody yet. At 3 Affinity a connection can join the crew.</p>'}
    ${crewAdds(v, 'link').filter(x => !(v.d.adopt || []).includes(x.id)).map(x => { const own = book.mine(x); return `<div class="ap-link crewadd"><input data-nl="${x.id}" data-f="name" value="${esc(x.d.name)}" aria-label="Name" ${own ? '' : 'disabled'}><input data-nl="${x.id}" data-f="loc" value="${esc(x.d.loc || '')}" placeholder="Where (tile)" ${own ? '' : 'disabled'}><input data-nl="${x.id}" data-f="data" value="${esc(x.d.data || '')}" placeholder="Data" ${own ? '' : 'disabled'}><small>added by ${esc(nameOf(x.owner))}</small>${runs ? `<button type="button" class="btn small" data-adopt="${x.id}">Keep</button>` : ''}${own ? `<button type="button" class="btn small" data-dropnote="${x.id}" aria-label="Remove">×</button>` : ''}</div>`; }).join('')}
    <p class="ap-add"><input data-ltext placeholder="A new connection" aria-label="New connection"><button type="button" class="btn small" data-addl>Add</button></p></div>`;
}
function journal(v, notes) {
  const lines = [...(v.d.log || []).map(l => ({ ...l, by: v.owner })), ...notes.map(n => ({ c: n.d.c, text: n.d.text, by: n.owner, at: n.changed }))].sort((a, b) => (a.at || 0) - (b.at || 0));
  return `<div class="ap-panel ap-journal"><h2>Journal</h2><ol>${lines.slice(-80).map(l => `<li><small>Cycle ${l.c || 0}${l.by !== v.owner ? `, ${esc(nameOf(l.by))}` : ''}</small> ${esc(l.text)}</li>`).join('') || '<li class="hint">Nothing yet.</li>'}</ol>
    <p class="ap-add"><textarea data-notetext rows="2" placeholder="Write 2 or 3 sentences about this cycle" aria-label="Journal entry"></textarea><button type="button" class="btn small" data-note>Add to the journal</button></p></div>`;
}
function questPanel(v, runs) {
  const theirs = crewAdds(v, 'quest').filter(x => !(v.d.adopt || []).includes(x.id));
  return `<div class="ap-panel"><h2>Quest log</h2><ul class="ap-quests">${(v.d.quests || []).map((q, i) => `<li><label class="tick"><input type="checkbox" data-q="${i}" ${q.done ? 'checked' : ''} ${runs ? '' : 'disabled'}> ${esc(q.text)}</label></li>`).join('')}${theirs.map(x => `<li class="crewadd"><label class="tick"><input type="checkbox" data-nq="${x.id}" ${x.d.done ? 'checked' : ''} ${book.mine(x) ? '' : 'disabled'}> ${esc(x.d.text)}</label> <small>${esc(nameOf(x.owner))}</small>${runs ? ` <button type="button" class="btn small" data-adopt="${x.id}">Keep</button>` : ''}${book.mine(x) ? ` <button type="button" class="btn small" data-dropnote="${x.id}" aria-label="Remove">×</button>` : ''}</li>`).join('')}${(v.d.quests || []).length + theirs.length ? '' : '<li class="hint">No quests yet.</li>'}</ul>
    <p class="ap-add"><input data-qtext placeholder="A mission, sidequest or lead" aria-label="New quest"><button type="button" class="btn small" data-addq>Add</button></p>
    <p class="ap-oraclecall"><button type="button" class="btn primary" data-oracle="ask">Ask the Oracle</button> <button type="button" class="btn small" data-oracle="dice">Roll dice</button> <span class="hint">Or use the bar at the bottom of any page.</span></p></div>`;
}
function campaignPanel(v, runs) {
  const rule = AP.rules.find(r => /campaign/i.test(r.ch || '') || /campaign/i.test(r.id));
  return `<div class="ap-panel"><h2>Campaign</h2><p class="hint">Three systems. Roll each one’s type, then track Faction Strength (0–3) as Bases are held. ${rule ? `<a href="#/ap/rules/${rule.id}">The rules</a>` : ''}</p>
    <div class="ap-cols">${(v.d.sys || []).map((y, i) => `<fieldset class="ap-sys" ${runs ? '' : 'disabled'}><input data-sysname="${i}" value="${esc(y.name)}" aria-label="System name"><select data-systype="${i}" aria-label="System type"><option value="">Type not rolled</option>${AP.systems.map(t => `<option value="${t.id}" ${y.type === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
      ${FACTIONS.map(f => `<label class="ap-num"><span>${esc(get('factions', f)?.name || f)}</span><input type="number" min="0" max="3" data-str="${i}.${f}" value="${y.str?.[f] || 0}"></label>`).join('')}</fieldset>`).join('')}</div>
    <p class="ap-rollbar">${AP.tables.filter(t => t.group === 'campaign').map(t => `<button type="button" class="btn small" data-again="${t.id}">Roll: ${esc(t.name)}</button>`).join('')}</p></div>`;
}
