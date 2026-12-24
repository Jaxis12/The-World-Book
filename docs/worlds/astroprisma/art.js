// The official token art (a pack's `art` list: { id, set, name, of?, w, h, pic }), shown to whoever may open the book, and the Tokens page
// for printing them. Sets: black, white and colour map hexes; faction badges and banners; module pictures; ship parts; an expansion's own tiles.
import { esc } from '../../js/shared/text.js';
import { AP, get, STATS } from './data.js';

/** The cover picture (a pack's art with set 'cover'), once the packs are in; null without one. */
export async function coverPic() { const { load } = await import('./data.js'); await load(); return AP.art.find(a => a.set === 'cover')?.pic || null; }
export const art = (set, of) => AP.art.find(a => a.set === set && a.of === of);
/** A fan-made card (sets 'card-…', each tied to a gear id or to table rows 'table:roll') for a piece of gear or a rolled row, or undefined. */
export const cardFor = ({ gear, table, roll }) => AP.art.find(a => a.set.startsWith('card-') && ((gear && a.gear === gear) || (table && a.rolls?.includes(`${table}:${roll}`))));
/** The card as a picture with its maker's name. */
export const cardHtml = a => (a ? `<figure class="ap-card"><img src="${a.pic}" width="${a.w}" height="${a.h}" alt="${esc(a.name)} card" loading="lazy"><figcaption>Fan card by ${esc(a.credit || 'a fan')}</figcaption></figure>` : '');
const named = (set, name) => AP.art.find(a => a.set === set && a.name.toLowerCase() === name.toLowerCase());
export const img = (a, cls = '', alt = '') => (a ? `<img class="${cls}" src="${a.pic}" width="${a.w}" height="${a.h}" alt="${esc(alt)}" loading="lazy">` : '');
/** Which map token goes with what was found, from the book: each ring's planet shape (p.66–70: "Two Moons" is a medium planet in the outer ring
 *  and a small one in the middle ring; "One Moon" is always a medium planet), the ring events (a Research Outpost is the Research Station
 *  token), the Star Cruiser's colony ship, and the two ship tokens for encounters (hostile: the big fighter; neutral or a faction: the small one). */
const SHAPE = { 'outer-planet-shape': { 'Two Moons': 'Medium Planet & Two Moons' }, 'middle-planet-shape': { 'One Moon': 'Medium Planet & One Moon', 'Two Moons': 'Small Planet & Two Moons' }, 'inner-planet-shape': { 'One Moon': 'Medium Planet & One Moon' } };
const SAME = { 'Research Outpost': 'Research Station', 'Hostile Encounter': 'Miscellaneous Encounter A', 'Neutral Encounter': 'Miscellaneous Encounter B', 'Faction Encounter': 'Miscellaneous Encounter B', Planet: 'Medium Planet' };
const PLACED = { settlement: 'Settlement', planet: 'Medium Planet', hostile: 'Miscellaneous Encounter A', neutral: 'Miscellaneous Encounter B', event: 'Empty' };
/** The map picture for a found hex: the token for what was found, most specific first; a hex marked by hand gets its kind's token. */
export function hexArt(s, n, style = '') {
  if (!s || !AP.art.length || s.hidden || s.kind === 'unknown') return null;
  if (s.tok) return AP.art.find(a => a.id === s.tok) || null;
  const named = (set, name) => (style === 'hex7' && name === 'Settlement' && factionHex(s)) || styled(style, name, n) || pick(set, name, n);
  if (s.placed) return named('black', PLACED[s.kind] || 'Empty') || null;
  const rows = (s.steps || []).map(x => ({ t: x.table, r: get('tables', x.table)?.rows?.[x.at] })).filter(x => x.r);
  for (const name of tileNames(s)) { const a = named('black', name); if (a) return a; }      // the last, most specific roll wins (a Planet becomes its shape)
  const said = [s.name, ...rows.map(x => x.r.name || '')].join(' | ').toLowerCase();
  const hit = AP.art.filter(a => a.set === 'black' && !/^(empty|miscellaneous)/i.test(a.name)).sort((a, b) => b.name.length - a.name.length).find(a => said.includes(a.name.toLowerCase()));
  return (hit && named('black', hit.name)) || named('black', 'Miscellaneous Encounter B') || null;
}
/** The token names for what was found in a hex, most specific first (a planet's shape before "Planet"); also used for faction zones. */
export function tileNames(s) {
  const rows = (s?.steps || []).map(x => ({ t: x.table, r: get('tables', x.table)?.rows?.[x.at] })).filter(x => x.r);
  const tok = [];
  for (const { t, r } of rows) {
    if (SHAPE[t]?.[r.name]) tok.push(SHAPE[t][r.name]);
    else if (/planet-shape$/.test(t) && r.name) tok.push(r.name);
    else if (/event-type$/.test(t) && r.name) tok.push(SAME[r.name] || r.name);
    else if (/^star-cruiser/.test(t) && /colon(y|ists)/i.test(`${r.name} ${r.text || ''}`)) tok.push('Colony Ship');
    else if (/ring-encounters$/.test(t) && r.name) tok.push(SAME[r.name] || r.name);
  }
  return tok.reverse();
}
/** The hex token sheet's styles (sets hex1…hex6), as { set, name } for a picker; empty without the sheet. */
export const hexStyles = () => [...new Map(AP.art.filter(a => /^hex\d$/.test(a.set)).map(a => [a.set, { set: a.set, name: a.style || a.set }])).values()].sort((a, b) => a.set.localeCompare(b.set));
/** The style a map is drawn in: the voyage's pick, else the sheet's first style, else the Digital Tokens' black set. */
export const mapStyle = pickd => (hexStyles().some(x => x.set === pickd) ? pickd : hexStyles()[0]?.set || '');
/** A tile by name, the same variant for the same hex every time (the sheet has a few drawings of some, like Settlements). */
function pick(set, name, n) { const all = AP.art.filter(a => a.set === set && a.name.toLowerCase() === name.toLowerCase()); return all.length ? all[(Number(n) || 0) % all.length] : null; }
const styled = (style, name, n) => (style === 'hex7' ? colourCoded(name, n) : style ? pick(style, name, n) : null);
/** The colour-coded style (page 7 of the sheet): planets in their ring's colour, the ring events coloured, pink encounter ships, and each
 *  faction's Settlement as a plain hex in the faction's colour. What it has no tile for is drawn from the sheet's first style. */
const ringN = n => AP.map?.hexes?.find(h => h.n === Number(n))?.ring || (n <= 6 ? 'inner' : n <= 18 ? 'middle' : 'outer');
function colourCoded(name, n) {
  const all = AP.art.filter(a => a.set === 'hex7' && a.name.toLowerCase() === name.toLowerCase());
  if (all.length) return all.find(a => a.ring === ringN(n)) || all.find(a => !a.ring) || all[0];
  const first = hexStyles().find(x => x.set !== 'hex7')?.set; return first ? pick(first, name, n) : null;
}
/** Each faction's colour among the sheet's plain hexes (a house reading: the sheet doesn't name them). */
export const HEX_RGB = { 'teal-green': '#12b48c', yellow: '#fdc743', 'orange-red': '#ee4435', 'light-blue': '#26c0d2', green: '#42b644', crimson: '#bd2d3d' };
export const FACTION_HEX = { warg: 'orange-red', synth: 'crimson', corsair: 'yellow', medusa: 'green', federation: 'light-blue' };
const FACTION_ROW = { 'Corsair Syndicate': 'corsair', 'W.A.R.G.': 'warg', 'Medusa Sector': 'medusa', 'Intersolar Federation': 'federation', 'Synth Arch': 'synth' };
/** A Settlement's faction, from its ruling-faction roll, as its plain coloured hex; null when it isn't known. */
/** The faction that rules a Settlement hex, from its ruling-faction roll ('' when none was rolled). */
export function rulerOf(s) { const st = (s?.steps || []).find(x => x.table === 'settlement-faction'), row = st && get('tables', st.table)?.rows?.[st.at]; return (row && FACTION_ROW[row.name]) || s?.faction || ''; }
function factionHex(s) {
  const f = s.held || rulerOf(s); return (f && AP.art.find(a => a.set === 'hex7' && a.name === 'Faction hex' && a.colour === FACTION_HEX[f])) || null;
}
/** For pickers: a style's sample tile. */
export const styleSample = set => pick(set, 'Settlement', 0) || AP.art.find(a => a.set === set) || null;

/** A select of map tokens for a hex. */
export const hexArtSelect = (at, n) => (AP.art.some(a => a.set === 'black') ? `<label class="ap-tokpick">Picture <select data-tok="${n}"><option value="">Chosen from what’s there</option>${AP.art.filter(a => a.set === 'black').map(a => `<option value="${a.id}" ${a.id === at ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>` : '');

// ------------------------------------------------------------------ the Tokens page
const SETS = { journal: 'Spacefarer’s Journal sheets (A5, one a page)', black: 'Map hexes, black', white: 'Map hexes, white', colour: 'Map hexes, colour', hex1: 'Hex sheet: Dark', hex2: 'Hex sheet: Light', hex7: 'Hex sheet: Colour coded', hex3: 'Hex sheet: Neon pink', hex4: 'Hex sheet: Neon green', hex5: 'Hex sheet: Pink by kind', hex6: 'Hex sheet: Teal by kind', faction: 'Faction badges', banner: 'Faction banners', module: 'Starship modules', part: 'Starship parts (for drawing your ship)', atlantis: 'Atlantis Millennium tokens', casino: 'Cloud IX Casino tiles', map: 'Maps', token: 'Enemy and ship tokens', 'card-oracle': 'Fan cards: Oracle', 'card-hacks': 'Fan cards: Hacks & Malware', 'card-narco': 'Fan cards: Narcobiotics', 'card-cloud': 'Fan cards: Cloud IX Casino', 'card-neural': 'Fan cards: Neural Hacks', 'card-cyber': 'Fan cards: Cybersphere' };
const KEY = 'ap.tokens';
/** For playing at a real table: free fan-made things to print, linked (not copied) with their makers' names. */
const TABLE_KIT = [{ name: '3D Printable Astroprisma Tokens', by: 'Halil (Glychee)', what: 'Free STL files: 19 mm tokens for the kinds of encounter, to 3D-print and set on the star map. Scale them to your printed map.', url: 'https://www.myminifactory.com/object/3d-print-399303', tip: 'https://ko-fi.com/glychee' }];
const tableKit = () => `<details class="ap-panel ap-tablekit no-print"><summary><b>Playing at a real table</b> <span class="hint">print the tokens and sheets below; fan-made 3D prints</span></summary>
  <p>Print the map hexes, faction badges and Spacefarer's Journal sheets from the sets below on card or sticker paper. Fan-made extras, free from their makers:</p>
  <ul>${TABLE_KIT.map(k => `<li><a href="${k.url}" target="_blank" rel="noopener noreferrer">${esc(k.name)}</a> by ${esc(k.by)}: ${esc(k.what)}${k.tip ? ` <a class="hint" href="${k.tip}" target="_blank" rel="noopener noreferrer">Support the maker</a>` : ''} <small class="ap-fan">fan-made</small></li>`).join('')}</ul></details>`;
// Printing: tokens at the width picked; fan cards at playing-card size (63 × 88 mm; landscape cards are turned to fit), 9 to an A4 page, and
// their backs on the page after, each row mirrored, so printing on both sides (flip on the long edge) puts every back behind its front;
// Journal sheets one to a page, centred, at A5. A hex tile can carry its name, ring and faction under it. Also a marker for the crew's ship,
// and filled-in pages from what the site knows: a Spacefarer's sheet, and a voyage (map, ship, crew, quests).
const CARD = { w: 63, h: 88 };
const RINGS = { inner: 'inner ring', middle: 'middle ring', outer: 'outer ring' };
/** The words under a printed hex tile: its name, and the ring and faction the sheet drew it for. */
export function tileCaption(a) {
  const f = Object.keys(FACTION_HEX).find(k => FACTION_HEX[k] === a?.colour), fn = f ? get('factions', f)?.name || f : '';
  return [a?.name === 'Faction hex' && fn ? `${fn} Settlement` : a?.name, RINGS[a?.ring] || '', a?.name === 'Faction hex' ? '' : fn].filter(Boolean).join(' · ');
}
const isTile = a => /^(black|white|colour|hex\d|casino|atlantis)$/.test(a?.set || '');
/** A card's back: the set's own back picture. */
export const backOf = a => AP.art.find(b => b.set === a.set && b.id !== a.id && (/-back$/.test(b.id) || /card back/i.test(b.name))) || null;
const isBack = a => /-back$/.test(a.id) || /card back/i.test(a.name);
/** Cards in pages of 9 (3 × 3); with backs, each front page is followed by its backs, every row mirrored for a long-edge flip. */
export function cardPages(cards, backs = false) {
  const pages = [];
  for (let i = 0; i < cards.length; i += 9) {
    const front = cards.slice(i, i + 9); pages.push({ back: false, cells: front });
    if (backs) { const cells = []; for (let r = 0; r < 3; r++) { const row = Array.from({ length: 3 }, (_, k) => front[r * 3 + k] || null); if (!row.some(Boolean)) break; cells.push(...row.reverse().map(x => (x ? backOf(x) || { blank: true } : null))); } pages.push({ back: true, cells }); }
  }
  return pages;
}
const cardCell = a => (!a ? '<div class="ap-pcard empty"></div>' : a.blank ? '<div class="ap-pcard nob"><span>(no back for this card)</span></div>' : `<div class="ap-pcard ${a.w > a.h ? 'land' : ''}"><img src="${a.pic}" alt=""></div>`);
/** The marker for the crew's own ship on the star map (the tokens have none): an arrowhead in a ring, with the ship's name. */
export const shipToken = (name = '') => `<svg class="ap-shiptok" viewBox="0 0 100 100" role="img" aria-label="Your ship${name ? `: ${esc(name)}` : ''}"><circle cx="50" cy="50" r="46" fill="#140c2c" stroke="#ff5fa8" stroke-width="6"/><circle cx="50" cy="50" r="38" fill="none" stroke="#5ce1ff" stroke-width="2" stroke-dasharray="4 3"/><path d="M50 16 L72 70 L50 60 L28 70 Z" fill="#5ce1ff" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>${name ? `<text x="50" y="86" text-anchor="middle" font-size="11" font-family="sans-serif" font-weight="700" fill="#fff">${esc(String(name).slice(0, 14))}</text>` : ''}</svg>`;
const MYSHIP = 'ap-myship';
export function tokensView(site) {
  site.setTitle('Tokens'); site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild;
  let st; try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { st = {}; } st = { set: 'black', mm: 30, n: {}, backs: true, caps: true, ...st };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* private mode */ } };
  let printing = 'tokens', M = null; const pickd = { sheet: '', voyage: '' };
  Promise.all([import('./crew.js'), import('./voyage.js'), import('./map.js'), import('../../js/shared/cloud.js')]).then(([crew, voy, map, cl]) => { M = { crew, voy, map, cloud: cl.cloud }; draw(); }).catch(() => {});
  const me = () => M?.cloud.who()?.me || null;
  const sheets = () => (M && me() ? M.crew.list().filter(c => me().role === 'dm' || c.owner === me().id) : []);
  const trips = () => (M && me() ? M.voy.voyages().filter(v => me().role === 'dm' || v.owner === me().id || (v.d.who || []).includes(me().id)).sort((a, b) => (b.changed || 0) - (a.changed || 0)) : []);
  const tokHtml = a => (isTile(a) && st.caps ? `<figure class="ap-ptok" style="width:${st.mm}mm"><img src="${a.pic}" alt=""><figcaption>${esc(tileCaption(a))}</figcaption></figure>` : `<img class="ap-ptok" src="${a.pic}" style="width:${st.mm}mm" alt="">`);
  function tokensPrint() {
    const many = a => Array.from({ length: st.n[a.id] || 0 }, () => a), all = AP.art.flatMap(many);
    const cards = all.filter(a => a.set.startsWith('card-') && !isBack(a)), backsAsked = all.filter(a => a.set.startsWith('card-') && isBack(a)), sheetsP = all.filter(a => a.set === 'journal'), rest = all.filter(a => !a.set.startsWith('card-') && a.set !== 'journal');
    const ship = Array.from({ length: st.n[MYSHIP] || 0 }, () => `<span class="ap-ptok" style="width:${st.mm}mm">${shipToken(st.shipname || '')}</span>`).join('');
    return `${rest.length || ship ? `<div class="ap-ptoks">${rest.map(tokHtml).join('')}${ship}</div>` : ''}
      ${cardPages(st.backs ? cards : [...cards, ...backsAsked], st.backs).map(p => `<section class="ap-pcards ${p.back ? 'back' : ''}">${p.cells.map(cardCell).join('')}</section>`).join('')}
      ${sheetsP.map(a => `<div class="ap-psheet"><img src="${a.pic}" alt=""></div>`).join('')}`;
  }
  function sheetPrint(c) {
    if (!c) return ''; const G = id => get('gear', id)?.name || '', num = (k, v) => `<span><b>${esc(String(v))}</b>${k}</span>`;
    const scars = c.scarList?.length ? c.scarList.map(x => `${x.name || `Scar ${x.n || ''}`}${Number.isFinite(x.c) ? ` (cycle ${x.c})` : ''}`).join(', ') : c.scars ? `${c.scars}` : 'none';
    return `<article class="ap-psum"><header><h2>${esc(c.name || 'A Spacefarer')}</h2><p>${esc([get('origins', c.origin)?.name, get('roles', c.role)?.name, c.state && c.state !== 'alive' ? c.state : ''].filter(Boolean).join(' · '))}</p></header>
      <div class="ap-pnums">${Object.entries(STATS).map(([k, n]) => num(n, c.stats?.[k] ?? 0)).join('')}</div>
      <div class="ap-pnums">${num('Health', `${c.hp} / ${M.crew.maxHealth ? M.crew.maxHealth(c) : 20}`)}${num('Energy', c.energy)}${num('Armor', c.armor)}${num('Hyperdrive', c.hyper)}${num('EXP', c.exp)}${num('Serum', c.serum)}${num('Scraps', c.scraps)}</div>
      <dl class="ap-pfacts"><dt>Skills</dt><dd>${esc((c.skills || []).join(', ') || '–')}</dd>
        <dt>Weapons</dt><dd>${esc((c.weapons || []).filter(w => w.id || w.name).map(w => `${G(w.id) || w.name}${(w.mods || []).filter(Boolean).length ? ` (${w.mods.filter(Boolean).map(m => G(m) || m).join(', ')})` : ''}`).join('; ') || '–')}</dd>
        <dt>Cybertech</dt><dd>${esc((c.cyber || []).filter(Boolean).map(id => G(id) || id).join(', ') || '–')}</dd>
        <dt>Memory</dt><dd>${esc((c.memory || []).filter(Boolean).map(id => G(id) || id).join(', ') || '–')}</dd>
        <dt>Inventory</dt><dd>${esc((c.inv || []).map(x => `${G(x.id) || x.name}${x.n > 1 ? ` ×${x.n}` : ''}`).join(', ') || '–')}</dd>
        <dt>Favor</dt><dd>${esc(AP.factions.map(f => `${f.name} ${c.favor?.[f.id] || 0}`).join(', ') || '–')}</dd>
        <dt>Abyssal Scars</dt><dd>${esc(scars)}</dd>
        ${c.look ? `<dt>Looks</dt><dd>${esc(c.look)}</dd>` : ''}${c.story ? `<dt>Story</dt><dd>${esc(c.story)}</dd>` : ''}${c.notes ? `<dt>Notes</dt><dd>${esc(c.notes)}</dd>` : ''}</dl></article>`;
  }
  function voyagePrint(v) {
    if (!v) return ''; const d = v.d, s = d.s || 0, ship = d.ship || {}, crew = M.voy.crewOf(v), type = get('systems', d.sys?.[s]?.type);
    const seen = Object.fromEntries(Object.entries(d.hexes || {}).filter(([k]) => k.startsWith(`${s}:`)).map(([k, x]) => [Number(k.split(':')[1]), x]));
    const marks = Object.fromEntries([...(type?.bases || []).map(n => [n, 'base']), ...(type?.barriers || []).map(n => [n, 'barrier'])]);
    const ring = n => RINGS[M.map.ringOf(n)] || '', fac = e => { const f = e.held || rulerOf(e); return f ? get('factions', f)?.name || '' : ''; };
    const places = Object.entries(seen).sort((a, b) => a[0] - b[0]).map(([n, e]) => `<li><b>Hex ${n}</b> <small>${esc(ring(Number(n)))}</small> ${esc(e.hidden ? 'explored (not shared yet)' : e.name || 'explored')}${fac(e) ? ` · ${esc(fac(e))}` : ''}${e.fought ? ' · fight won' : ''}</li>`).join('');
    const mods = (ship.modules || []).filter(Boolean).map(id => get('gear', id)?.name || id);
    return `<article class="ap-psum ap-pvoy"><header><h2>${esc(d.name || 'A voyage')}</h2><p>Cycle ${d.cycle || 0}${d.over ? ' · finished' : ''}${d.kind === 'campaign' ? ` · ${esc(d.sys?.[s]?.name || `System ${s + 1}`)}` : ''}</p></header>
      <div class="ap-pmap">${M.map.mapSvg({ seen, ship: d.at || 0, marks, style: mapStyle(d.style) })}</div>
      <h3>Explored</h3><ul class="ap-pplaces">${places || '<li>Nothing yet.</li>'}</ul>
      <h3>The ship${ship.name ? `: ${esc(ship.name)}` : ''}</h3><div class="ap-pnums"><span><b>${ship.hull ?? 20}</b>Hull</span><span><b>${ship.fuel ?? 20}</b>Fuel</span><span><b>${ship.shields || 0}</b>Shields</span></div>
      <p><b>Modules:</b> ${esc(mods.join(', ') || '–')}${(ship.cargo || []).length ? ` · <b>Cargo:</b> ${esc(ship.cargo.map(x => `${x.name || x.id}${x.n > 1 ? ` ×${x.n}` : ''}`).join(', '))}` : ''}</p>
      <h3>Crew</h3><ul class="ap-pplaces">${crew.map(c => `<li><b>${esc(c.name || 'A Spacefarer')}</b> ${esc([get('origins', c.origin)?.name, get('roles', c.role)?.name].filter(Boolean).join(' · '))}: Health ${c.hp}, Energy ${c.energy}, ${c.serum} Serum, ${c.scraps} Scraps, ${c.exp} EXP</li>`).join('') || '<li>–</li>'}</ul>
      ${(d.quests || []).length ? `<h3>Quests</h3><ul class="ap-pplaces">${d.quests.map(q => `<li>${q.done ? '✓ ' : '☐ '}${esc(q.text)}</li>`).join('')}</ul>` : ''}
      ${(d.log || []).length ? `<h3>The journal, last lines</h3><ol class="ap-plog">${d.log.slice(-12).map(l => `<li><small>Cycle ${l.c || 0}</small> ${esc(l.text)}</li>`).join('')}</ol>` : ''}</article>`;
  }
  const draw = () => {
    if (!AP.art.length) { root.innerHTML = '<section class="page ap"><h1>Tokens</h1><p>The token art hasn’t been shared with you yet.</p></section>'; return; }
    const list = AP.art.filter(a => a.set === st.set), count = a => st.n[a.id] ?? 0, total = AP.art.reduce((t, a) => t + (st.n[a.id] || 0), 0) + (st.n[MYSHIP] || 0), cardsSet = st.set.startsWith('card-');
    const sh = sheets(), tr = trips(), vNow = tr.find(v => v.id === pickd.voyage) || tr[0], cNow = sh.find(c => c.id === pickd.sheet) || sh[0];
    const out = printing === 'sheet' ? sheetPrint(cNow) : printing === 'voyage' ? voyagePrint(vNow) : tokensPrint();
    root.innerHTML = `<section class="page ap"><h1>Tokens</h1><p class="lede">The official token art, and the fan-made cards. Pick how many of each to print, then print them on card or sticker paper and cut them out. Tokens print at the width you choose; fan cards at playing-card size (63 × 88 mm), 9 to an A4 page; Journal sheets one to a page at A5 size, centred.</p>
      ${tableKit()}<div class="ap-panel no-print"><p class="ap-add"><label>Set <select data-set>${Object.entries(SETS).filter(([k]) => AP.art.some(a => a.set === k)).map(([k, n]) => `<option value="${k}" ${k === st.set ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
        ${cardsSet ? '' : `<label>Width <input type="number" min="10" max="120" step="1" value="${st.mm}" data-mm style="width:5em"> mm</label>`}
        <button type="button" class="btn small" data-all="1">One of each in this set</button><button type="button" class="btn small" data-all="0">None</button>
        <button type="button" class="btn small primary" data-print ${total ? '' : 'disabled'}>Print ${total} token${total === 1 ? '' : 's'}</button></p>
        <p class="ap-add"><label class="tick"><input type="checkbox" data-backs ${st.backs ? 'checked' : ''}> Card backs too, for printing on both sides (flip on the long edge)</label>
          <label class="tick"><input type="checkbox" data-caps ${st.caps ? 'checked' : ''}> Names under map tiles (with the ring and faction)</label></p></div>
      <div class="ap-toks no-print">${list.map(a => `<figure>${img(a, '', a.name)}<figcaption>${esc(isTile(a) ? tileCaption(a) : a.name)}</figcaption><span class="ap-num"><button type="button" data-n="${a.id}" data-by="-1" aria-label="One fewer ${esc(a.name)}">−</button><b>${count(a)}</b><button type="button" data-n="${a.id}" data-by="1" aria-label="One more ${esc(a.name)}">+</button></span></figure>`).join('')}
        <figure>${shipToken(st.shipname || '')}<figcaption>Your ship (a marker for the map)</figcaption><span class="ap-num"><button type="button" data-n="${MYSHIP}" data-by="-1" aria-label="One fewer ship marker">−</button><b>${st.n[MYSHIP] || 0}</b><button type="button" data-n="${MYSHIP}" data-by="1" aria-label="One more ship marker">+</button></span>
          <label class="ap-shipname">Name on it <input data-shipname maxlength="14" value="${esc(st.shipname || '')}"></label></figure></div>
      ${M && (sh.length || tr.length) ? `<div class="ap-panel no-print ap-printmore"><h2>Filled-in pages</h2><p class="hint">What the site knows, ready to print and keep beside the table.</p>
        ${sh.length ? `<p class="ap-add"><label>Spacefarer <select data-psheet>${sh.map(c => `<option value="${c.id}" ${c === cNow ? 'selected' : ''}>${esc(c.name || 'A Spacefarer')}</option>`).join('')}</select></label><button type="button" class="btn small" data-printwhat="sheet">Print this Spacefarer’s sheet</button></p>` : ''}
        ${tr.length ? `<p class="ap-add"><label>Voyage <select data-pvoy>${tr.map(v => `<option value="${v.id}" ${v === vNow ? 'selected' : ''}>${esc(v.d.name || 'A voyage')}</option>`).join('')}</select></label><button type="button" class="btn small" data-printwhat="voyage">Print the voyage: map, ship, crew</button></p>` : ''}</div>` : ''}
      <div class="ap-printsheet ${out.trim() ? 'on' : ''}">${out}</div></section>`;
  };
  draw();
  const printNow = what => { printing = what; draw(); const back = () => { printing = 'tokens'; draw(); }; if ('onafterprint' in window) addEventListener('afterprint', back, { once: true }); window.print(); if (!('onafterprint' in window)) back(); };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
    if (x.n) { st.n[x.n] = Math.max(0, (st.n[x.n] || 0) + Number(x.by)); save(); draw(); root.querySelector(`[data-n="${CSS.escape(x.n)}"][data-by="${x.by}"]`)?.focus(); }
    if (x.all !== undefined) { for (const a of AP.art.filter(y => y.set === st.set)) st.n[a.id] = Number(x.all); save(); draw(); }
    if (x.print !== undefined) printNow('tokens');
    if (x.printwhat) printNow(x.printwhat);
  });
  root.addEventListener('change', e => {
    const x = e.target.dataset;
    if (x.set !== undefined) st.set = e.target.value; if (x.mm !== undefined) st.mm = Math.max(10, Math.min(120, Number(e.target.value) || 30));
    if (x.backs !== undefined) st.backs = e.target.checked; if (x.caps !== undefined) st.caps = e.target.checked; if (x.shipname !== undefined) st.shipname = e.target.value.slice(0, 14);
    if (x.psheet !== undefined) pickd.sheet = e.target.value; if (x.pvoy !== undefined) pickd.voyage = e.target.value;
    save(); draw();
  });
}
