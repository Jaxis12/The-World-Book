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
/** The map as SVG. seen: { n: { name, kind } }, ship: the hex it's in (0: the star), can: hexes it may move to, marks: { n: 'base'|'barrier' }, pins: { n: 'what the notes on it say' } */
/** A hex's name on two short lines, so it stays inside the hex. */
const label = (name, x, y) => { const w = String(name).split(/\s+/), l = ['']; for (const p of w) { if ((l.at(-1) + ' ' + p).trim().length > 10 && l.at(-1)) l.push(''); l[l.length - 1] = `${l.at(-1)} ${p}`.trim(); }
  return l.slice(0, 2).map((s, i) => `<text x="${x}" y="${y + 2 + i * 9}" class="hl">${esc(s.length > 11 ? `${s.slice(0, 10)}…` : s)}</text>`).join(''); };
export function mapSvg({ seen = {}, ship = 0, can = [], marks = {}, pick = null, pins = {}, style = '', zones = null, zoneColor = {} } = {}) {
  const cell = (n, q, r, ring) => { const [x, y] = xy(q, r), s = seen[n], cls = ['hx', `r-${ring}`, s ? `k-${s.kind || 'seen'}` : 'unseen', can.includes(n) ? 'can' : '', n === ship ? 'here' : '', n === pick ? 'pick' : '', marks[n] ? `m-${marks[n]}` : ''].join(' ');
    return `<g class="${cls}" data-hex="${n}" ${can.includes(n) ? 'tabindex="0" role="button"' : ''} aria-label="Hex ${n}${s ? `: ${esc(s.name || '')}` : ''}"><polygon points="${corners(x, y)}"/>${(a => (a ? `<image href="${a.pic}" x="${(x - S).toFixed(1)}" y="${(y - H / 2).toFixed(1)}" width="${W}" height="${H.toFixed(1)}" preserveAspectRatio="none" class="tok"/>` : ''))(hexArt(s, n, style))}${zones?.[n] ? `<polygon points="${corners(x, y)}" class="zone z-${zones[n]}" style="--zc:${zoneColor[zones[n]] || '#9aa4b8'}"><title>${esc(zoneColor[`${zones[n]}:name`] || zones[n])}</title></polygon>` : ''}<text x="${x}" y="${y - 12}" class="hn">${n}</text>${s ? label(s.name || '', x, y) : ''}${marks[n] ? `<text x="${x}" y="${y + 19}" class="hm">${marks[n] === 'base' ? '◆ Base' : '▲ Barrier'}</text>` : ''}${n === ship ? `<text x="${x}" y="${y + 22}" class="ship">▲</text>` : ''}${pins[n] ? `<g class="pin"><title>${esc(pins[n])}</title><circle cx="${(x + S * 0.55).toFixed(1)}" cy="${(y - H * 0.3).toFixed(1)}" r="6"/><text x="${(x + S * 0.55).toFixed(1)}" y="${(y - H * 0.3 + 3).toFixed(1)}">✎</text></g>` : ''}</g>`; };
  const [sx, sy] = xy(0, 0);
  return `<svg class="ap-map" viewBox="${-W * 2.85} ${-H * 3.62} ${W * 5.7} ${H * 7.24}" role="img" aria-label="The star system"><g class="hx star ${ship === 0 ? 'here' : ''}"><polygon points="${corners(sx, sy)}"/><text x="${sx}" y="${sy + 4}" class="hl">STAR</text>${ship === 0 ? `<text x="${sx}" y="${sy + 22}" class="ship">▲</text>` : ''}</g>${hexes().map(h => cell(h.n, h.q, h.r, h.ring)).join('')}</svg>`;
}
