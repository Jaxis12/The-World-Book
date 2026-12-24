// The official token art (a pack's `art` list: { id, set, name, of?, w, h, pic }), shown to whoever may open the book, and the Tokens page
// for printing them. Sets: black, white and colour map hexes; faction badges and banners; module pictures; ship parts; an expansion's own tiles.
import { esc } from '../../js/shared/text.js';
import { AP, get } from './data.js';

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
export function tokensView(site) {
  site.setTitle('Tokens'); site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild;
  let st; try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { st = {}; } st = { set: 'black', mm: 30, n: {}, ...st };
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  const draw = () => {
    if (!AP.art.length) { root.innerHTML = '<section class="page ap"><h1>Tokens</h1><p>The token art hasn’t been shared with you yet.</p></section>'; return; }
    const list = AP.art.filter(a => a.set === st.set), count = a => st.n[a.id] ?? 0, total = AP.art.reduce((t, a) => t + (st.n[a.id] || 0), 0);
    root.innerHTML = `<section class="page ap"><h1>Tokens</h1><p class="lede">The official token art, and the fan-made cards. Pick how many of each to print, then print them on card or sticker paper and cut them out. Tokens print at the width you choose (playing cards are 63 mm); Journal sheets print one to a page at A5 size.</p>
      ${tableKit()}<div class="ap-panel no-print"><p class="ap-add"><label>Set <select data-set>${Object.entries(SETS).filter(([k]) => AP.art.some(a => a.set === k)).map(([k, n]) => `<option value="${k}" ${k === st.set ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
        <label>Width <input type="number" min="10" max="120" step="1" value="${st.mm}" data-mm style="width:5em"> mm</label>
        <button type="button" class="btn small" data-all="1">One of each in this set</button><button type="button" class="btn small" data-all="0">None</button>
        <button type="button" class="btn small primary" data-print ${total ? '' : 'disabled'}>Print ${total} token${total === 1 ? '' : 's'}</button></p></div>
      <div class="ap-toks no-print">${list.map(a => `<figure>${img(a, '', a.name)}<figcaption>${esc(a.name)}</figcaption><span class="ap-num"><button type="button" data-n="${a.id}" data-by="-1" aria-label="One fewer">−</button><b>${count(a)}</b><button type="button" data-n="${a.id}" data-by="1" aria-label="One more">+</button></span></figure>`).join('')}</div>
      <div class="ap-printsheet">${AP.art.flatMap(a => Array.from({ length: st.n[a.id] || 0 }, () => (a.set === 'journal' ? `<img class="sheet" src="${a.pic}" alt="">` : `<img src="${a.pic}" style="width:${st.mm}mm" alt="">`))).join('')}</div></section>`;
  };
  draw();
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
    if (x.n) { st.n[x.n] = Math.max(0, (st.n[x.n] || 0) + Number(x.by)); save(); draw(); }
    if (x.all !== undefined) { for (const a of AP.art.filter(y => y.set === st.set)) st.n[a.id] = Number(x.all); save(); draw(); }
    if (x.print !== undefined) window.print();
  });
  root.addEventListener('change', e => { const x = e.target.dataset; if (x.set !== undefined) { st.set = e.target.value; if (st.set.startsWith('card-') && st.mm < 50) st.mm = 63; } if (x.mm !== undefined) st.mm = Math.max(10, Math.min(120, Number(e.target.value) || 30)); save(); draw(); });
}
