// The pages of the Astroprisma book, and what opens each address. Every address starts with #/ap. A new section: a line in PAGES and in NAV.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book } from '../../js/shared/saved.js';
import { view, setTitle } from '../../js/shared/page.js';
import { AP, load, md, brief } from './data.js';
import { rulesView, originView, roleView, tablesView, gearView, foesView, factionsView } from './ref.js';
import { crewView } from './crew.js';
import { voyagesView, voyageView, voyages } from './voyage.js';
import { shipyardView } from './starship.js';
import { tokensView } from './art.js';
import { marketView } from './market.js';
import { mountDock } from './oracle.js';

/** The sections in the menu while this book is open. */
export const nav = ['', 'crew', 'voyages', 'rules', 'tables', 'gear', 'market', 'shipyard', 'enemies', 'factions', 'tokens'].map(k => `<a href="#/ap${k ? `/${k}` : ''}" data-nav="${k || 'ap'}">${{ '': 'Astroprisma', crew: 'Spacefarers', voyages: 'Voyages', rules: 'Rules', tables: 'Roll tables', gear: 'Gear', market: 'Market', shipyard: 'Shipyard', enemies: 'Enemies', tokens: 'Tokens', factions: 'Factions' }[k]}</a>`).join('');
let has = false;
/** The look: ap.css for the book, and one file per part that has much of its own (the Oracle chat, fights, shops). */
const STYLES = ['ap.css', 'ap-dock.css', 'ap-fight.css', 'ap-shop.css'];
const PAGES = {
  '': (p, q, site) => home(site),
  crew: (p, q, site) => crewView(p[2], site),
  voyages: (p, q, site) => voyagesView(site),
  v: (p, q, site) => voyageView(p[2], site),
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
};
/** Reads the books (packs) and the voyages, once. */
export async function open() {
  for (const f of STYLES) if (!document.querySelector(`link[href$="astroprisma/${f}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(`./${f}`, import.meta.url).href; document.head.append(l); }
  has = await load(); if (cloud.who() && !cloud.who().off) await book.ready();
}
/** The voyages of whoever is signed in, for the shelf: [{ id, name, chars }] */
export async function campaigns() {
  if (!cloud.who() || cloud.who().off) return []; await book.ready();
  return voyages().map(v => ({ id: v.id, name: v.d.name || 'A voyage', over: !!v.d.over, chars: book.all('a').filter(x => x.d.t === 'pc' && x.d.v === v.id).map(x => x.d.ch?.name || 'A Spacefarer') }));
}
let chosen = '';
export const choose = id => { chosen = id; };
export const sectionOf = ([, b]) => ({ v: 'voyages', e: 'enemies', s: 'enemies', ships: 'enemies', origin: 'rules', role: 'rules' })[b] || b || 'ap';
/** Packs may arrive after the book opened (the DM just sent them): read them again then. */
export async function prepare() { if (!has) has = await load(); if (chosen && location.hash === '#/ap/voyages') { const id = chosen; chosen = ''; location.hash = `#/ap/v/${id}`; return false; } return true; }
export function show(parts, params) {
  const site = { view, setTitle }, [, a = ''] = parts;
  if (!has && a !== '') { setTitle('Astroprisma'); view.innerHTML = `<section class="page ap"><h1>Astroprisma</h1>${none()}</section>`; return true; }
  if (!Object.hasOwn(PAGES, a)) return false; PAGES[a](parts, params, site); if (has) mountDock(); return true;
}
const none = () => (cloud.who() && !cloud.who().off ? '<p>The Astroprisma books aren’t here yet. When your DM has sent them, they show up here.</p>' : '<p>Sign in with your code on the <a href="#/">shelf</a> to open Astroprisma.</p>');

function home(site) {
  setTitle('Astroprisma'); const intro = AP.rules.find(r => /what|game|intro/i.test(r.id)) || AP.rules[0];
  const steps = [['Make a Spacefarer', '#/ap/crew/new', 'Pick an origin and a role. Everyone starts with 2 Health Packs and 50 Scraps.'], ['Start a voyage', '#/ap/voyages', 'For a group, pick a game master: they see each roll first and decide what the crew learns. Playing alone, or all as equals? Pick “No game master” and the site runs the world with you.'], ['Explore, one cycle at a time', '#/ap/voyages', 'Move the ship a hex (1 Fuel). A new hex rolls its encounter, and the result goes on the map and in the journal. Stuck? Ask the Oracle in the bar at the bottom of every page.'], ['Pick a side', '#/ap/factions', 'Gain Favor with a faction, join it, and see it through its final event.']];
  site.view.innerHTML = `<section class="page ap ap-home">${(c => (c ? `<header class="ap-cover"><img src="${c.pic}" width="${c.w}" height="${c.h}" alt="The Astroprisma core book’s cover"><div class="ap-cover-text"><h1 class="sr-only">Astroprisma</h1><p>Map a star system hex by hex, loot the Old World’s tech, and choose which faction you fly for.</p></div></header>` : '<header class="ap-hero"><h1>Astroprisma</h1><p>Map a star system hex by hex, loot the Old World’s tech, and choose which faction you fly for.</p></header>'))(AP.art.find(a => a.set === 'cover'))}
    ${has ? `<ol class="ap-how">${steps.map(([t, h, s]) => `<li><a href="${h}"><b>${t}</b><span>${s}</span></a></li>`).join('')}</ol>
      ${intro ? `<div class="ap-panel"><h2>${esc(intro.title)}</h2><div class="ap-text">${md(intro.text)}</div><p><a href="#/ap/rules">All the rules →</a></p></div>` : ''}
      <div class="ap-cols"><div class="ap-panel"><h2>In this World Book</h2><ul class="ap-list">${[['Rules', '#/ap/rules', AP.rules.length], ['Roll tables', '#/ap/tables', AP.tables.length], ['Gear', '#/ap/gear', AP.gear.length], ['Enemies', '#/ap/enemies', AP.enemies.length], ['Starships', '#/ap/ships', AP.ships.length], ['Factions', '#/ap/factions', AP.factions.length], ['House rules', '#/ap/rules/house', AP.house.length]].map(([n, h, c]) => `<li><a href="${h}">${n}</a><small>${c}</small></li>`).join('')}</ul></div>
        <div class="ap-panel"><h2>Books</h2><ul class="ap-list">${AP.books.filter(b => b.id !== 'tokens').map(b => `<li><b>${esc(b.name)}${b.community ? ' <span class="ap-fan">fan-made</span>' : ''}</b><small>${esc(b.text ? brief(b.text, 120) : b.short || '')}</small></li>`).join('')}</ul></div></div>` : none()}</section>`;
}
