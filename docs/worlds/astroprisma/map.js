// The star system: 36 hexes in three rings around the star, flat-topped, numbered as the book's map is (pack.map: { hexes: [{ n, q, r, ring }] }).
import { esc } from '../../js/shared/text.js';
import { AP } from './data.js';
import { hexArt } from './art.js';

/** The book's layout, used when a pack has no map: inner 1–6, middle 7–18, outer 19–36, each ring clockwise from north-east. */
const AXIAL = [[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -2], [2, -2], [2, -1], [2, 0], [1, 1], [0, 2], [-1, 2], [-2, 2], [-2, 1], [-2, 0], [-1, -1], [0, -2],
  [1, -3], [2, -3], [3, -3], [3, -2], [3, -1], [3, 0], [2, 1], [1, 2], [0, 3], [-1, 3], [-2, 3], [-3, 3], [-3, 2], [-3, 1], [-3, 0], [-2, -1], [-1, -2], [0, -3]];
export const hexes = () => (AP.map?.hexes?.length === 36 ? AP.map.hexes : AXIAL.map(([q, r], i) => ({ n: i + 1, q, r, ring: i < 6 ? 'inner' : i < 18 ? 'middle' : 'outer' })));
export const DIRS = { N: [0, -1], NE: [1, -1], SE: [1, 0], S: [0, 1], SW: [-1, 1], NW: [-1, 0] };
const at = (q, r) => hexes().find(h => h.q === q && h.r === r);
export const hex = n => hexes().find(h => h.n === n);
export const ringOf = n => hex(n)?.ring || '';
/** The hexes next to one (0 is the star). */
export const near = n => { const h = n ? hex(n) : { q: 0, r: 0 }; return Object.values(DIRS).map(([dq, dr]) => at(h.q + dq, h.r + dr)?.n).filter(Boolean); };
/** The hex "dist tiles <dir>" from hex n, or null off the map. */
export const toward = (n, dir, dist = 1) => { const h = n ? hex(n) : { q: 0, r: 0 }, [dq, dr] = DIRS[dir] || [0, 0]; return at(h.q + dq * dist, h.r + dr * dist)?.n || null; };
const S = 30, W = S * 2, H = Math.sqrt(3) * S, xy = (q, r) => [q * S * 1.5, H * (r + q / 2)];
const corners = (x, y) => Array.from({ length: 6 }, (_, i) => `${(x + S * Math.cos(Math.PI / 3 * i)).toFixed(1)},${(y + S * Math.sin(Math.PI / 3 * i)).toFixed(1)}`).join(' ');
const RING = { inner: 'inner ring', middle: 'middle ring', outer: 'outer ring' };
const KIND = { settlement: 'Settlement', planet: 'Planet', hostile: 'Danger', neutral: 'Encounter', event: 'Something else', secret: 'only you know', unknown: 'not shared yet', seen: '' };
/** What a screen reader says for a hex: "Hex 12, middle ring, explored: Ice Port Settlement, you are here". */
export function hexName(n, { s, ring = ringOf(n), here = false, can = false, mark = '', pin = '', flag = '' } = {}) {
  const what = !s ? 'not explored' : s.hidden || s.kind === 'unknown' ? 'explored, the game master hasn’t shared it yet' : s.kind === 'secret' ? `only you know: ${s.name || 'explored'}` : `explored: ${[s.name, s.placed && KIND[s.kind] && !new RegExp(KIND[s.kind], 'i').test(s.name || '') ? `(${KIND[s.kind]}, marked by hand)` : ''].filter(Boolean).join(' ') || 'nothing named'}`;
  return [`Hex ${n}`, RING[ring] || '', what, mark === 'base' ? 'a Base' : mark === 'barrier' ? 'a barrier' : '', flag ? `the ${flag} flagship, alerted` : '', pin ? `note: ${pin}` : '', here ? 'you are here' : '', can ? 'you can move here' : ''].filter(Boolean).join(', ');
}
/** The map as SVG. seen: { n: { name, kind } }, ship: the hex it's in (0: the star), can: hexes it may move to, marks: { n: 'base'|'barrier' }, pins: { n: 'what the notes on it say' }.
 *  Every hex is a button for keyboards and screen readers (data-hex; the page listens for its clicks): Tab reaches the hexes the ship can move to,
 *  the ship's and the picked one; the arrow keys go to any hex (mapKeys below); Enter or Space picks it. */
/** A hex's name on two short lines, so it stays inside the hex. */
const label = (name, x, y) => { const w = String(name).split(/\s+/), l = ['']; for (const p of w) { if ((l.at(-1) + ' ' + p).trim().length > 10 && l.at(-1)) l.push(''); l[l.length - 1] = `${l.at(-1)} ${p}`.trim(); }
  return l.slice(0, 2).map((s, i) => `<text x="${x}" y="${y + 2 + i * 9}" class="hl" aria-hidden="true">${esc(s.length > 11 ? `${s.slice(0, 10)}…` : s)}</text>`).join(''); };
/** flags: { n: faction id } for the alerted flagships (expand.js mapMarks): a flag at the bottom right of the hex, outlined so it reads on every map style. */
export function mapSvg({ seen = {}, ship = 0, can = [], marks = {}, pick = null, pins = {}, style = '', zones = null, zoneColor = {}, flags = {}, own = {} } = {}) {
  const fname = f => AP.factions?.find(x => x.id === f)?.name || String(f || 'a faction');
  const focus = pick ?? (ship || can[0] || 1);
  const cell = (n, q, r, ring) => { const [x, y] = xy(q, r), s = seen[n], cls = ['hx', `r-${ring}`, s ? `k-${s.kind || 'seen'}` : 'unseen', can.includes(n) ? 'can' : '', n === ship ? 'here' : '', n === pick ? 'pick' : '', marks[n] ? `m-${marks[n]}` : '', own[n] ? 'own' : ''].join(' ');
    const tab = can.includes(n) || n === ship || n === focus ? 0 : -1, said = marks[n] === 'base' && /\bbase\b/i.test(s?.name || '');      // "Medusa Base" needs no second "Base"
    // a Base or barrier: beside the number on a named hex (so it never sits on the name), spelt out on an empty one
    const glyph = marks[n] && s ? (marks[n] === 'base' ? (said ? '' : '◆ ') : '⊘ ') : '', mark = marks[n] && !s ? `<text x="${x}" y="${y + 6}" class="hm" aria-hidden="true">${marks[n] === 'base' ? '◆ Base' : '⊘ Barrier'}</text>` : '';
    return `<g class="${cls}" data-hex="${n}" tabindex="${tab}" role="button" ${n === ship ? 'aria-current="location"' : ''} ${n === pick ? 'aria-pressed="true"' : ''} aria-label="${esc(hexName(n, { s, ring, here: n === ship, can: can.includes(n), mark: marks[n], pin: pins[n], flag: flags[n] ? fname(flags[n]) : '' }))}${own[n]?.t ? esc(`, ${own[n].t}`) : ''}"><polygon points="${corners(x, y)}"/>${(a => (a ? `<image href="${a.pic}" x="${(x - S).toFixed(1)}" y="${(y - H / 2).toFixed(1)}" width="${W}" height="${H.toFixed(1)}" preserveAspectRatio="none" class="tok" aria-hidden="true"/>` : ''))(hexArt(s, n, style))}${zones?.[n] ? `<polygon points="${corners(x, y)}" class="zone z-${zones[n]}" style="--zc:${zoneColor[zones[n]] || '#9aa4b8'}"><title>${esc(zoneColor[`${zones[n]}:name`] || zones[n])}</title></polygon>` : ''}<text x="${x}" y="${y - 12}" class="hn" aria-hidden="true">${glyph}${n}</text>${s ? label(s.name || '', x, y) : ''}${mark}${n === ship ? shipMark(x, y) : ''}${flags[n] ? flagMark(x, y, fname(flags[n]), flags[n]) : ''}${own[n] ? ownMark(x, y, own[n]) : ''}${pins[n] ? `<g class="pin" aria-hidden="true"><title>${esc(pins[n])}</title><circle cx="${(x + S * 0.55).toFixed(1)}" cy="${(y - H * 0.3).toFixed(1)}" r="6"/><text x="${(x + S * 0.55).toFixed(1)}" y="${(y - H * 0.3 + 3).toFixed(1)}">✎</text></g>` : ''}</g>`; };
  const [sx, sy] = xy(0, 0);
  return `<svg class="ap-map" viewBox="${-W * 2.85} ${-H * 3.62} ${W * 5.7} ${H * 7.24}" role="group" aria-label="The star system map: 36 hexes in three rings around the star. Tab or the arrow keys move between hexes; Enter or Space picks one." aria-roledescription="map"><g class="hx star ${ship === 0 ? 'here' : ''}" aria-label="The star${ship === 0 ? ', you are here' : ''}" role="img"><polygon points="${corners(sx, sy)}"/><text x="${sx}" y="${sy + 4}" class="hl" aria-hidden="true">STAR</text>${ship === 0 ? shipMark(sx, sy) : ''}</g>${hexes().map(h => cell(h.n, h.q, h.r, h.ring)).join('')}</svg>`;
}
/** An alerted flagship: a flag at the bottom right of its hex (the pin is at the top right), on a dark disc so it reads on any hex art. */
const flagMark = (x, y, name, f) => `<g class="flag f-${esc(String(f).replace(/[^a-z0-9-]/gi, ''))}" aria-hidden="true"><title>${esc(`The ${name} flagship (alerted)`)}</title><circle cx="${(x + S * 0.52).toFixed(1)}" cy="${(y + H * 0.28).toFixed(1)}" r="7"/><text x="${(x + S * 0.52).toFixed(1)}" y="${(y + H * 0.28 + 3.5).toFixed(1)}">⚑</text></g>`;
/** The crew's own faction (The Sixth Banner, banner.js): its colour round the hex and a chip at the bottom left (⌂ hideout, ★ homeworld, ⚐ a location,
 *  ✕ fallen); a dashed red ring while under siege or overrun. */
const ownMark = (x, y, o) => `<g class="ownbn${o.siege ? ' siege' : ''}${o.fallen ? ' fallen' : ''}" style="--bn:${/^#[0-9a-f]{6}$/i.test(o.c || '') ? o.c : '#12b48c'}" aria-hidden="true"><title>${esc(o.t || '')}</title><polygon points="${corners(x, y)}" class="ownring"/><circle cx="${(x - S * 0.52).toFixed(1)}" cy="${(y + H * 0.28).toFixed(1)}" r="7"/><text x="${(x - S * 0.52).toFixed(1)}" y="${(y + H * 0.28 + 3.5).toFixed(1)}">${esc(o.g || '⚐')}</text></g>`;
/** The ship's mark: at the top left of its hex, clear of the hex's name and number. */
const shipMark = (x, y) => `<text x="${(x - S * 0.57).toFixed(1)}" y="${(y - 9).toFixed(1)}" class="ship" aria-hidden="true">▲</text>`;

/** The hex next to `from` in a screen direction (dx, dy), on the drawn map: the nearest one within 60° of it. */
export function hexToward(from, dx, dy) {
  const h = hex(from); if (!h) return null; const [x0, y0] = xy(h.q, h.r); let best = null, bd = Infinity;
  for (const o of hexes()) { if (o.n === from) continue; const [x, y] = xy(o.q, o.r), vx = x - x0, vy = y - y0, d = Math.hypot(vx, vy), cos = (vx * dx + vy * dy) / (d * Math.hypot(dx, dy));
    if (cos < 0.49) continue; const score = d * (2 - cos); if (score < bd) { bd = score; best = o.n; } }
  return best;
}
const ARROW = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
/** Keyboard on the map, for every page that draws one: the arrow keys move between hexes (Home: the ship's hex), Enter and Space press the hex
 *  (unless the page already did). Installed once, on the document, so a redrawn map keeps working. */
function mapKeys(e) {
  const g = e.target?.closest?.('.ap-map [data-hex]'); if (!g) return; const svg = g.closest('.ap-map');
  if (ARROW[e.key]) { const to = hexToward(Number(g.dataset.hex), ...ARROW[e.key]), next = to && svg.querySelector(`[data-hex="${to}"]`); e.preventDefault(); if (next) { g.setAttribute('tabindex', g.matches('.can, .here, .pick') ? '0' : '-1'); next.setAttribute('tabindex', '0'); next.focus(); } return; }
  if (e.key === 'Home') { const h = svg.querySelector('.here[data-hex]') || svg.querySelector('[data-hex]'); e.preventDefault(); h?.focus(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && !e.defaultPrevented) { e.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
}
if (typeof document !== 'undefined' && document.addEventListener && !globalThis.__apMapKeys) { globalThis.__apMapKeys = true; document.addEventListener('keydown', mapKeys); }
