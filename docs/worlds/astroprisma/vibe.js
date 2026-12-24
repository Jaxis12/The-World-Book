// The desktop "vibe" (computers only: a wide window and a mouse), in the style of the map's hologram (holo.js): items as cards that lift into a
// holographic preview, panels that flicker on, new journal and Oracle lines typed out, and a moving backdrop behind each kind of map. Phones and
// tablets get none of the moving parts (ap-vibe.css only dresses wide windows with a fine pointer); with "reduce motion" it all stands still.
// The pictures are the book's own art from the packs (fan cards, module pictures), shown as everywhere else; the rest is CSS and SVG.
import { esc } from '../../js/shared/text.js';
import { get, md, cost, pageOf } from './data.js';
import { art, cardFor } from './art.js';
import { tint } from './holo.js';

const WIDE = '(min-width: 900px) and (hover: hover) and (pointer: fine)';
const mm = q => typeof matchMedia === 'function' && matchMedia(q).matches;
const wide = () => mm(WIDE), still = () => mm('(prefers-reduced-motion: reduce)');

/** Each kind of gear dressed as its chapter of the core book (the Market's shop themes): weapons red, white and black; mods black and white;
 *  hacks and drones greens on black; cybertech teal and blue; equipment yellow and orange; modules the Hangar's; quest items the book's neon. */
export const THEME = { ranged: 'weapons', melee: 'weapons', mod: 'mods', hack: 'net', master: 'net', drone: 'net', cyber: 'cyber', item: 'gear', narco: 'gear', armor: 'gear', accessory: 'gear', shoewear: 'gear', module: 'module', quest: 'quest' };
const CODE = { ranged: 'WPN', melee: 'WPN', mod: 'MOD', hack: 'HACK', master: 'HACK', drone: 'DRONE', cyber: 'CYBER', item: 'ITEM', narco: 'NARCO', armor: 'ARMOR', accessory: 'GEAR', shoewear: 'GEAR', module: 'MODULE', quest: 'QUEST' };
const KIND = { ranged: 'Ranged weapon', melee: 'Melee weapon', mod: 'Weapon mod', armor: 'Armor set', accessory: 'Accessory', shoewear: 'Shoewear', item: 'Item', narco: 'Narcobiotic', cyber: 'Cybertech', hack: 'Hack', master: 'Master hack', drone: 'Drone', module: 'Starship module', quest: 'Quest item' };
const SLOT = { control: 'Control', engines: 'Engines', weapons: 'Weapons', systems: 'Systems' };
/** "t-weapons": the card's look, for a piece of gear (or "t-loose" for a thing typed in by hand). */
export const themeOf = g => `t-${THEME[g?.kind] || 'loose'}`;
/** The picture an item card shows: its fan card, else its module picture; null without one. */
export const picOf = g => (g ? cardFor({ gear: g.id }) || art('module', g.id) || null : null);
/** The attributes of an item card's <li>: its look and the gear its hologram shows. */
export const cardAttrs = (g, more = '') => `class="ap-icard ${themeOf(g)}${more ? ` ${more}` : ''}"${g ? ` data-holo-g="${esc(g.id)}"` : ''}`;
/** The card's face: the fan card or module picture, else the kind's code on the book's colours. Decoration only (the name is in the text). */
export function cardFace(g) {
  const p = picOf(g), fan = !!p && String(p.set || '').startsWith('card-');
  return `<span class="ap-icard-pic${p ? (fan ? ' fan' : ' mod') : ''}" aria-hidden="true">${p ? `<img src="${p.pic}" alt="" loading="lazy"${p.w ? ` width="${p.w}" height="${p.h}"` : ''}>` : `<i>${esc(CODE[g?.kind] || 'ITEM')}</i>`}<em>${esc(KIND[g?.kind] || 'Carried')}</em></span>`;
}

// ------------------------------------------------------------------ the holographic preview of an item card
let card = null, timer = 0, over = null, px = 0, py = 0;
function showCard(host) {
  hideCard(); const g = host?.isConnected && get('gear', host.dataset.holoG); if (!g || !wide()) return;
  const p = picOf(g), fan = !!p && String(p.set || '').startsWith('card-'), name = g.name || 'Gear';
  const facts = [g.dmg ? `${g.dmg} damage` : '', cost(g.cost), g.req ? String(g.req) : ''].filter(Boolean).join(' · ');
  card = document.createElement('aside'); card.className = `ap-holo ap-holocard ${themeOf(g)}`; card.setAttribute('aria-hidden', 'true');
  card.innerHTML = `<p class="ap-holo-top"><span>${esc((KIND[g.kind] || 'Gear').toUpperCase())}</span>${SLOT[g.slot] ? `<span>${esc(SLOT[g.slot].toUpperCase())}${Number(g.tier) > 0 ? ` · T${esc(String(g.tier))}` : ''}</span>` : ''}${pageOf(g) ? `<span>${esc(pageOf(g))}</span>` : ''}</p>
    <div class="ap-holo-body">${p ? `<div class="ap-holocard-pic${fan ? ' fan' : ''}"><img src="${p.pic}" alt=""></div>` : `<div class="ap-holocard-glyph">${esc(CODE[g.kind] || 'ITEM')}</div>`}
      <div><h3 data-text="${esc(name)}">${esc(name)}</h3>${facts ? `<p class="ap-holo-kind">${esc(facts)}</p>` : ''}${host.dataset.holoN > 1 ? `<p class="ap-holo-when">×${esc(host.dataset.holoN)} carried</p>` : ''}</div></div>
    ${g.text ? `<div class="ap-holocard-text">${md(g.text)}</div>` : ''}${g.where ? `<p class="ap-holo-line"><b>Where</b>${esc(g.where)}</p>` : ''}`;
  tint(card); document.body.append(card); placeCard(host);
}
function placeCard(host) {
  if (!card) return; const r = host.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight, gap = 14;
  let left = r.right + gap, from = 'l';
  if (left + w > innerWidth - 8) { left = r.left - gap - w; from = 'r'; }
  if (left < 8) { left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)); from = 't'; }
  const top = from === 't' ? (r.bottom + gap + h < innerHeight - 8 ? r.bottom + gap : Math.max(8, r.top - gap - h)) : Math.max(8, Math.min(innerHeight - h - 8, r.top - 10));
  Object.assign(card.style, { left: `${Math.round(left)}px`, top: `${Math.round(top)}px` }); card.dataset.from = from;
}
function hideCard() { clearTimeout(timer); card?.remove(); card = null; }

// ------------------------------------------------------------------ what watches the page
const seen = new Map(); let boot = 0;
/** The ambient backdrops all keep one clock, so a page that redraws every few seconds doesn't restart its drifting stars. */
const BACKDROPS = '.ap-mapbox, .ap-minimap, .ap-cyber .ap-net, .ap-tale-sea-of-neon, .ap-bay, .ap-hangarview';
function scan() {
  const t0 = `${(-(typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000).toFixed(2)}s`;
  for (const el of document.querySelectorAll(BACKDROPS)) if (!el.__apT0) { el.__apT0 = 1; el.style.setProperty('--ap-t0', t0); }
  if (!wide() || still()) return;
  // a journal line that wasn't there a moment ago types itself out (only the newest few, never a whole tab's worth)
  for (const jp of document.querySelectorAll('.ap-journal')) {
    const key = `${location.hash}|${jp.querySelector('.ap-jtabs .on')?.dataset.jtab || ''}`, lis = [...(jp.querySelector('ol')?.children || [])], keys = lis.map(li => li.textContent.replace(/\s+/g, ' ').trim());
    const had = seen.get(key); seen.set(key, new Set([...(had || []), ...keys])); if (!had) continue;
    const fresh = lis.filter((li, i) => !had.has(keys[i])); if (!fresh.length || fresh.length > 3 || fresh.some(li => lis.indexOf(li) < lis.length - 3)) continue;
    for (const li of fresh) { li.style.setProperty('--ap-chars', String(Math.max(8, Math.min(60, li.textContent.trim().length)))); li.classList.add('ap-type'); li.addEventListener('animationend', () => li.classList.remove('ap-type'), { once: true }); }
  }
}
function flickerOn() {
  if (!wide() || still() || !document.body) return; document.body.classList.add('ap-boot'); clearTimeout(boot);
  boot = setTimeout(() => document.body.classList.remove('ap-boot'), 1100);
}
/** Starts the vibe once, for the whole book (pages.js open()). Does nothing without a real page (the tests). */
export function installVibe() {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function' || typeof MutationObserver !== 'function' || globalThis.__apVibe) return;
  globalThis.__apVibe = true;
  let queued = false; const later = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; try { scan(); } catch { /* never in the way */ } if (over && !over.isConnected) { const id = over.dataset.holoG, again = document.elementFromPoint(px, py)?.closest?.('[data-holo-g]'); hideCard(); over = again?.dataset.holoG === id ? again : null; if (over) showCard(over); } }); };
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); later(); flickerOn();
  addEventListener('hashchange', () => { hideCard(); over = null; flickerOn(); });
  // the preview: pointing at a card (not at its buttons and boxes), or Tab reaching its name
  document.addEventListener('pointerover', e => {
    if (!wide() || !document.body.dataset.book?.startsWith('astro')) return;
    px = e.clientX; py = e.clientY; const t = e.target, h = t.closest?.('[data-holo-g]'), busy = t.closest?.('button, input, select, textarea, label, summary');
    if (!h || busy) { if (over) { over = null; hideCard(); } return; }
    if (h === over) return; over = h; hideCard(); timer = setTimeout(() => { if (over === h) showCard(h); }, 160);
  });
  document.documentElement.addEventListener('pointerleave', () => { over = null; hideCard(); });
  document.addEventListener('focusin', e => { const h = e.target.closest?.('[data-holo-g]'); if (h && wide() && e.target.matches('a, [data-holo-g]')) { over = h; showCard(h); } else if (card) { over = null; hideCard(); } });
  document.addEventListener('focusout', e => { if (!e.relatedTarget?.closest?.('[data-holo-g]')) { over = null; hideCard(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && card) { over = null; hideCard(); } });
  addEventListener('scroll', () => { if (card) { over = null; hideCard(); } }, { passive: true });
  // a folded panel opened by hand flickers on, like a screen waking up
  document.addEventListener('click', e => {
    const s = e.target.closest?.('.ap details > summary'), d = s?.parentElement; if (!d || !wide() || still()) return;
    setTimeout(() => { if (!d.open) return; d.classList.add('ap-flickon'); setTimeout(() => d.classList.remove('ap-flickon'), 700); }, 0);
  });
}
