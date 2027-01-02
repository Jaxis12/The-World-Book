// The pages of the Astroprisma book, and what opens each address. Every address starts with #/ap. A new section: a line in PAGES and in NAV.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book } from '../../js/shared/saved.js';
import { view, setTitle } from '../../js/shared/page.js';
import { AP, load, more, md, long, brief, get } from './data.js';
import { rulesView, originView, roleView, tablesView, gearView, foesView, factionsView } from './ref.js';
import { crewView, list as sheetList } from './crew.js';
import { mapsView, voyagesView, voyageView, voyages } from './voyage.js';
import { shipyardView } from './starship.js';
import { shipMapView } from './shipmap.js';
import { tokensView } from './art.js';
import { marketView } from './market.js';
import { idsOf } from './table.js';
import { mountDock } from './oracle.js';
import { installVibe } from './vibe.js';
import { deskHtml } from './os.js';
import { learnView, learnPanel, guide } from './learn.js';

/** The sections in the menu while this book is open. */
export const nav = ['', 'crew', 'voyages', 'rules', 'tables', 'gear', 'market', 'shipyard', 'enemies', 'factions', 'tokens', 'learn'].map(k => `<a href="#/ap${k ? `/${k}` : ''}" data-nav="${k || 'ap'}">${{ '': 'Astroprisma', crew: 'Spacefarers', voyages: 'Voyages', rules: 'Rules', tables: 'Roll tables', gear: 'Gear', market: 'Market', shipyard: 'Shipyard', enemies: 'Enemies', tokens: 'Tokens', factions: 'Factions', learn: 'Tutorial' }[k]}</a>`).join('');
let has = false;
/** The look: ap.css for the book, and one file per part that has much of its own (the Oracle chat, fights, shops; ap-vibe.css: the computer's hologram touches; ap-os.css: the home computer's windows and the star map's monitor; ap-learn.css: the tutorial's page and guide window). */
const STYLES = ['ap.css', 'ap-dock.css', 'ap-fight.css', 'ap-shop.css', 'ap-play.css', 'ap-banner.css', 'ap-vibe.css', 'ap-os.css', 'ap-learn.css'];
const PAGES = {
  '': (p, q, site) => home(site),
  crew: (p, q, site) => crewView(p[2], site),
  voyages: (p, q, site) => voyagesView(site),
  v: (p, q, site) => (p[3] === 'maps' ? mapsView(p[2], site) : p[3] === 'ship' ? shipMapView(p[2], site) : voyageView(p[2], site)),
  rules: (p, q, site) => rulesView(p[2], site),
  origin: (p, q, site) => originView(p[2], site),
  role: (p, q, site) => roleView(p[2], site),
  tables: (p, q, site) => tablesView(p[2], site),
  gear: (p, q, site) => gearView(p[2], site),
  market: (p, q, site) => marketView(p[2], q, site),
  shipyard: (p, q, site) => shipyardView(site),
  tokens: (p, q, site) => tokensView(site),
  enemies: (p, q, site) => foesView('enemies', p[2], site),
  e: (p, q, site) => foesView('enemies', p[2], site),
  ships: (p, q, site) => foesView('ships', p[2], site),
  s: (p, q, site) => foesView('ships', p[2], site),
  factions: (p, q, site) => factionsView(p[2], site),
  learn: (p, q, site) => learnView(site),
};
/** Reads the books (packs) and the voyages, once. */
export async function open() {
  for (const f of STYLES) if (!document.querySelector(`link[href$="astroprisma/${f}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(`./${f}`, import.meta.url).href; document.head.append(l); }
  has = await load(); if (cloud.who() && !cloud.who().off) await book.ready();
  skipLink(); installVibe();
}
/** "Skip to content": the first thing Tab reaches on every page of this book, straight past the header to the page itself. (A link
 *  to #view would be read as an address by the site, so it moves the focus instead.) Hidden until it has the focus; only in this book. */
function skipLink() {
  if (typeof document === 'undefined' || document.querySelector('.ap-skip')) return;
  const a = document.createElement('a'); a.className = 'ap-skip'; a.href = '#view'; a.textContent = 'Skip to content';
  a.addEventListener('click', e => { e.preventDefault(); const m = document.getElementById('view'); if (!m) return; const h = m.querySelector('h1, h2'); (h || m).setAttribute('tabindex', '-1'); (h || m).focus(); });
  document.body.prepend(a);
}
export { mapHomes } from './shipmap.js';
/** The voyages of whoever is signed in, for the shelf: [{ id, name, chars }] */
export async function campaigns() {
  if (!cloud.who() || cloud.who().off) return []; await book.ready();
  return voyages().map(v => ({ id: v.id, name: v.d.name || 'A voyage', over: !!v.d.over, chars: book.all('a').filter(x => x.d.t === 'pc' && idsOf(v).includes(x.d.v)).map(x => x.d.ch?.name || 'A Spacefarer') }));
}
let chosen = '';
export const choose = id => { chosen = id; };
export const sectionOf = ([, b]) => ({ v: 'voyages', e: 'enemies', s: 'enemies', ships: 'enemies', origin: 'rules', role: 'rules' })[b] || b || 'ap';
/** Draws the page again with what arrived, but never under somebody's hands. */
function redraw(again) { if (!/^#\/ap(\/|\?|$)/.test(location.hash)) return; if (document.querySelector('dialog[open]') || document.activeElement?.closest?.('input, textarea, select, [contenteditable]')) { setTimeout(redraw, 1500, again); return; } again(); }
/** Packs may arrive after the book opened, or change: read them again then. */
export async function prepare(again) { if (!has) has = await load(); more().then(diff => { if (diff) { has = AP.books.length > 0; redraw(again); } }).catch(() => {}); if (chosen && location.hash === '#/ap/voyages') { const id = chosen; chosen = ''; location.hash = `#/ap/v/${id}`; return false; } return true; }
export function show(parts, params) {
  const site = { view, setTitle }, [, a = ''] = parts;
  if (!has && a !== '') { setTitle('Astroprisma'); view.innerHTML = `<section class="page ap"><h1>Astroprisma</h1>${none()}</section>`; return true; }
  if (!Object.hasOwn(PAGES, a)) return false; PAGES[a](parts, params, site); if (has) { mountDock(); guide(); } showActive(); return true;
}
/** On a phone the menu scrolls sideways: bring this page's section into view in it. */
function showActive() {
  const n = document.querySelector('.top .nav'), on = n?.querySelector('a.active'); if (!n || !on || n.scrollWidth <= n.clientWidth) return;
  n.scrollLeft = Math.max(0, on.offsetLeft - n.offsetLeft - (n.clientWidth - on.offsetWidth) / 2);
}
/** "Continue where you left off": the voyage last opened on this device (while it's still there and you're aboard), and your Spacefarers. */
function continueHtml() {
  const me = cloud.who()?.me; if (!me || cloud.who().off) return '';
  let id = ''; try { id = localStorage.getItem('ap.voyage') || ''; } catch { /* private mode */ }
  const v = id ? book.get(id) : null, aboard = !!v && v.d?.g === 'astroprisma' && v.d.t === 'voyage' && (me.role === 'dm' || v.owner === me.id || (v.d.who || []).includes(me.id));
  const mine = sheetList().filter(c => c.owner === me.id), state = c => (c.state && c.state !== 'alive' ? ` · ${c.state}` : '');
  if (!aboard && !mine.length) return '';
  const on = c => (c.voyage && book.get(c.voyage)?.d?.name ? ` · aboard ${book.get(c.voyage).d.name}` : '');
  return `<div class="ap-panel ap-continue"><h2>Continue where you left off</h2>
    ${aboard ? `<p><a class="btn primary" href="#/ap/v/${v.id}">Back to ${esc(v.d.name || 'your voyage')}</a> <span class="hint">Cycle ${v.d.cycle || 0}${v.d.over ? ' · finished' : ''}</span></p>` : ''}
    ${mine.length ? `<ul class="ap-cards">${mine.map(c => `<li><a href="#/ap/crew/${c.id}"><b>${esc(c.name || 'No name yet')}</b><span>${esc([get('origins', c.origin)?.name, get('roles', c.role)?.name].filter(Boolean).join(' · ') || 'Not finished')}${esc(state(c))}${esc(on(c))}</span></a></li>`).join('')}</ul>` : ''}</div>`;
}
const none = () => (cloud.who() && !cloud.who().off ? '<p>The Astroprisma books aren’t here yet. When your DM has sent them, they show up here.</p>' : '<p>Sign in with your code on the <a href="#/">shelf</a> to open Astroprisma.</p>');

function home(site) {
  setTitle('Astroprisma'); const intro = AP.rules.find(r => /what|game|intro/i.test(r.id)) || AP.rules[0];
  const steps = [['Make a Spacefarer', '#/ap/crew/new', 'Pick an origin and a role. Everyone starts with 2 Health Packs and 50 Scraps.'], ['Start a voyage', '#/ap/voyages', 'For a group, pick a game master: they see each roll first and decide what the crew learns. Playing alone, or all as equals? Pick “No game master” and the site runs the world with you.'], ['Explore, one cycle at a time', '#/ap/voyages', 'Move the ship a hex (1 Fuel). A new hex rolls its encounter, and the result goes on the map and in the journal. Stuck? Ask the Oracle in the bar at the bottom of every page.'], ['Pick a side', '#/ap/factions', 'Gain Favor with a faction, join it, and see it through its final event.']];
  site.view.innerHTML = `<section class="page ap ap-home">${(c => (c ? `<header class="ap-cover"><img src="${c.pic}" width="${c.w}" height="${c.h}" alt="The Astroprisma core book’s cover"><div class="ap-cover-text"><h1 class="sr-only">Astroprisma</h1><p>Map a star system hex by hex, loot the Old World’s tech, and choose which faction you fly for.</p>${has ? deskHtml() : ''}</div></header>` : `<header class="ap-hero"><h1>Astroprisma</h1><p>Map a star system hex by hex, loot the Old World’s tech, and choose which faction you fly for.</p>${has ? deskHtml() : ''}</header>`))(AP.art.find(a => a.set === 'cover'))}
    ${has ? `${learnPanel()}${continueHtml()}<ol class="ap-how">${steps.map(([t, h, s]) => `<li><a href="${h}"><b>${t}</b><span>${s}</span></a></li>`).join('')}</ol>
      ${intro ? `<div class="ap-panel"><h2>${esc(intro.title)}</h2><div class="ap-text">${md(long(intro))}</div><p><a href="#/ap/rules">All the rules →</a></p></div>` : ''}
      <div class="ap-cols"><div class="ap-panel"><h2>In this World Book</h2><ul class="ap-list">${[['Rules', '#/ap/rules', AP.rules.length], ['Roll tables', '#/ap/tables', AP.tables.length], ['Gear', '#/ap/gear', AP.gear.length], ['Enemies', '#/ap/enemies', AP.enemies.length], ['Starships', '#/ap/ships', AP.ships.length], ['Factions', '#/ap/factions', AP.factions.length], ['House rules', '#/ap/rules/house', AP.house.length], ['Tutorial', '#/ap/learn', '']].map(([n, h, c]) => `<li><a href="${h}">${n}</a>${c === '' ? '' : `<small>${c}</small>`}</li>`).join('')}</ul></div>
        <div class="ap-panel"><h2>Books</h2><ul class="ap-list">${AP.books.filter(b => b.id !== 'tokens').map(b => `<li><b>${esc(b.name)}${b.custom ? ' <span class="ap-fan ap-own" title="Made by the owner of this World Book: not an official book">your own expansion</span>' : b.community ? ' <span class="ap-fan">fan-made</span>' : ''}</b><small>${esc(b.text ? brief(b.text, 120) : b.short || '')}</small></li>`).join('')}</ul></div></div>` : none()}
    <p class="hint ap-fonts">Lettering: Pixelify Sans, Sometype Mono and Doto, all under the <a href="${new URL('./fonts/OFL.txt', import.meta.url).href}">SIL Open Font Licence</a>.</p></section>`;
}
