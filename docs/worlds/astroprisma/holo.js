// The hologram: on a computer, clicking a hex the crew has already explored projects a hologram over the star map with what was there
// (its token, what was rolled, the faction, a fight won, pinned notes, the last journal lines). It sits outside the redrawn page so live
// updates don't replay it; the voyage page calls place() after each draw and hide() when it's done. Phones and tablets keep the side panel.
import { esc } from '../../js/shared/text.js';
import { get } from './data.js';
import { hexArt, hexStyles } from './art.js';

const WIDE = '(min-width: 900px) and (hover: hover) and (pointer: fine)';
export const holoFits = () => typeof matchMedia === 'function' && matchMedia(WIDE).matches;
let el = null, beam = null, at = null, root = null;
const KIND = { settlement: 'Settlement', planet: 'Planet', hostile: 'Hostile encounter', neutral: 'Neutral encounter', event: 'Ring event', secret: 'Only you know', unknown: 'Explored', seen: 'Explored' };
const RING = { inner: 'Inner ring', middle: 'Middle ring', outer: 'Outer ring' };
const FACTION = { 'Corsair Syndicate': 'Corsair Syndicate', 'W.A.R.G.': 'W.A.R.G.', 'Medusa Sector': 'Medusa Sector', 'Intersolar Federation': 'Intersolar Federation', 'Synth Arch': 'Synth Arch' };
const clean = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/** What a found hex shows: the rows that tell the story (not loot, names or NPC rolls), each "Table: row". */
function rowsOf(e) {
  return (e?.steps || []).map(x => ({ t: get('tables', x.table), r: get('tables', x.table)?.rows?.[x.at] })).filter(x => x.t && x.r && !/^(loot|gear|names|npc)$/.test(x.t.group || ''))
    .map(x => ({ t: clean(x.t.name).replace(/\s*\(.*\)$/, '').replace(/^(inner|middle|outer) ring /i, ''), r: clean(x.r.name || x.r.text).slice(0, 70) })).filter(x => x.r).slice(-5);
}
function factionOf(e) { const st = (e?.steps || []).find(x => x.table === 'settlement-faction'), r = st && get('tables', st.table)?.rows?.[st.at]; return (r && FACTION[r.name]) || ''; }

/** Shows the hologram for hex n of the map inside `box` (the map's box), or moves it there. info: { n, e, ring, style, log, pin, fought, cycleNow } */
export function showHolo(box, info) {
  hideHolo(); if (!holoFits() || !box || !info?.e) return; root = box; at = info.n;
  const { n, e, ring, style, log = [], pin = '', cycleNow } = info, pic = hexArt(e, n, hexStyles()[0]?.set || '') || hexArt(e, n, style),      // the Dark tiles make the best hologram (their icon glows; the colour-coded plain hexes have none)
    rows = e.hidden ? [] : rowsOf(e), f = factionOf(e);
  const ago = Number.isFinite(e.cycle) ? (cycleNow - e.cycle <= 0 ? 'this cycle' : `${cycleNow - e.cycle} cycle${cycleNow - e.cycle === 1 ? '' : 's'} ago`) : '';
  el = document.createElement('aside'); el.className = 'ap-holo'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `Hex ${n}: what was there`);
  el.innerHTML = `<button type="button" class="ap-holo-x" aria-label="Close the hologram">×</button>
    <p class="ap-holo-top"><span>HEX ${n}</span><span>${esc(RING[ring] || '')}</span></p>
    <div class="ap-holo-body">${pic ? `<div class="ap-holo-pic"><img src="${pic.pic}" alt=""></div>` : ''}
      <div><h3 data-text="${esc(clean(e.name) || 'Explored')}">${esc(clean(e.name) || 'Explored')}</h3>
        <p class="ap-holo-kind">${esc(KIND[e.kind] || 'Explored')}${f ? ` · ${esc(f)}` : ''}${info.fought ? ' · fight won' : ''}</p>
        ${ago ? `<p class="ap-holo-when">Logged ${esc(ago)}${Number.isFinite(e.cycle) ? ` (cycle ${e.cycle})` : ''}</p>` : ''}</div></div>
    ${e.hidden ? '<p class="ap-holo-line">The game master hasn’t shared what’s here yet.</p>' : ''}
    ${rows.length ? `<ul class="ap-holo-rows">${rows.map(x => `<li><span>${esc(x.t)}</span>${esc(x.r)}</li>`).join('')}</ul>` : ''}
    ${pin ? `<p class="ap-holo-line"><b>Notes</b> ${esc(clean(pin).slice(0, 160))}</p>` : ''}
    ${log.length ? `<div class="ap-holo-log"><b>Journal</b>${log.map(l => `<p>${esc(clean(l).slice(0, 140))}</p>`).join('')}</div>` : ''}`;
  beam = document.createElement('div'); beam.className = 'ap-holo-beam'; beam.setAttribute('aria-hidden', 'true');
  tint(el); tint(beam);
  document.body.append(beam, el);
  el.querySelector('.ap-holo-x').addEventListener('click', hideHolo);
  placeHolo(box);
  addEventListener('scroll', reflow, { passive: true }); addEventListener('resize', reflow); addEventListener('keydown', esc_);
  document.addEventListener('pointerdown', away, true); addEventListener('hashchange', hideHolo, { once: true });
}
/** The hologram in this person's Oracle chat colour: --holo-rgb, and how far to turn the token's tint (sepia starts at about 35°). */
function tint(node) {
  const m = /^#?([0-9a-f]{6})$/i.exec(getComputedStyle(document.documentElement).getPropertyValue('--ap-me').trim()); if (!m) return; const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dl = mx - mn;
  let h = !dl ? 0 : mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4; h = Math.round(h * 60 + 360) % 360;
  node.style.setProperty('--holo-rgb', `${r}, ${g}, ${b}`); node.style.setProperty('--holo-hue', `${(h - 35 + 360) % 360}deg`);
}
const reflow = () => placeHolo(root);
const esc_ = ev => { if (ev.key === 'Escape') hideHolo(); };
const away = ev => { if (el && !el.contains(ev.target) && !ev.target.closest?.('[data-hex]')) hideHolo(); };
/** The hex the hologram is showing, or null. */
export const holoAt = () => (el ? at : null);
/** Puts the hologram over its hex again (after the page is redrawn, scrolled or resized). */
export function placeHolo(box) {
  if (!el) return; root = box || root; const hx = root?.isConnected ? root.querySelector(`.ap-map [data-hex="${at}"]`) : document.querySelector(`.ap-map [data-hex="${at}"]`);
  if (!hx || !holoFits()) return hideHolo();
  const h = hx.getBoundingClientRect(), cx = h.left + h.width / 2, cy = h.top + h.height / 2, w = el.offsetWidth, ht = el.offsetHeight;
  const above = cy - ht - 46 > 8, top = above ? cy - ht - 46 : Math.min(innerHeight - ht - 8, cy + 46), left = Math.max(8, Math.min(innerWidth - w - 8, cx - w / 2));
  Object.assign(el.style, { left: `${left + scrollX}px`, top: `${top + scrollY}px` }); el.classList.toggle('below', !above);
  const edge = above ? top + ht : top, x1 = left, x2 = left + w, y0 = Math.min(cy, edge), y1 = Math.max(cy, edge);
  Object.assign(beam.style, { left: `${Math.min(cx, x1) + scrollX}px`, top: `${y0 + scrollY}px`, width: `${Math.max(cx, x2) - Math.min(cx, x1)}px`, height: `${Math.max(1, y1 - y0)}px` });
  const bx = cx - Math.min(cx, x1), W = Math.max(cx, x2) - Math.min(cx, x1), l = x1 - Math.min(cx, x1), r = l + w;
  beam.style.clipPath = above ? `polygon(${l + 10}px 0, ${r - 10}px 0, ${bx + 3}px 100%, ${bx - 3}px 100%)` : `polygon(${bx - 3}px 0, ${bx + 3}px 0, ${r - 10}px 100%, ${l + 10}px 100%)`;
  beam.classList.toggle('below', !above); void W;
}
/** Takes the hologram away. */
export function hideHolo() {
  el?.remove(); beam?.remove(); el = beam = null;
  removeEventListener('scroll', reflow); removeEventListener('resize', reflow); removeEventListener('keydown', esc_); document.removeEventListener('pointerdown', away, true);
}
