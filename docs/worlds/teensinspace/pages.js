// The pages of the Teens in Space book, and what opens each address. Every address starts with #/ts. A new section: a line in PAGES and in SECTIONS.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book } from '../../js/shared/saved.js';
import { view, setTitle } from '../../js/shared/page.js';
import { styles } from '../../js/shared/ui.js';
import { TS, load, more, plural, windowPic } from './data.js';
import { campOf, camps, chars, crewOf, me, signedIn, tidyUp } from './store.js';
import { rulesView, speciesView, tropesView, improvementsView, shipsView, questionsView } from './look.js';
import { charCard, crewView } from './crew.js';
import { gamesView, head, shipView, tableView } from './games.js';
import { leave, storyView } from './story.js';
import { learnView, resume, wayIn } from './learn.js';
import { watchTable } from '../../js/maps/play.js';
export { mapHomes } from './shipmap.js';

const AT = 'ts', NAME = 'Teens in Space';
const SECTIONS = [['', NAME], ['crew', 'Characters'], ['games', 'Campaigns'], ['species', 'Species'], ['tropes', 'Tropes'], ['improvements', 'Improvements'], ['ships', 'Ships'], ['rules', 'Rules'], ['learn', 'Tutorial']];
export const nav = SECTIONS.map(([k, label]) => `<a href="#/${AT}${k ? `/${k}` : ''}" data-nav="${k || AT}">${label}</a>`).join('');
/** One page per line, indented by two spaces: tests/test_shelf.mjs reads this list. */
const PAGES = {
  '': (p, q, site) => home(site),
  crew: (p, q, site) => crewView(p[2], q, site),
  games: (p, q, site) => gamesView(site),
  g: (p, q, site) => campaign(p, q, site),
  species: (p, q, site) => speciesView(p[2], site),
  tropes: (p, q, site) => tropesView(p[2], site),
  improvements: (p, q, site) => improvementsView(p[2], site),
  ships: (p, q, site) => shipsView(p[2], site),
  rules: (p, q, site) => rulesView(p[2], site),
  questions: (p, q, site) => questionsView(site),
  learn: (p, q, site) => learnView(p[2], p[3], site),
};
let has = false, tidy = false, chosen = '';
/** The look, the book's pack and what people saved, once. */
export async function open() {
  for (const f of ['ts.css', 'learn.css']) if (!document.querySelector(`link[href$="teensinspace/${f}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(`./${f}`, import.meta.url).href; document.head.append(l); }
  await styles(); has = await load(); if (signedIn()) await book.ready();      // styles(): the pop-ups and the storyboard
}
/** The campaigns of whoever is signed in, for the shelf. */
export async function campaigns() { if (!signedIn()) return []; await book.ready(); return camps().map(c => ({ id: c.id, name: c.d.name, over: !!c.d.over, chars: crewOf(c).map(x => x.name || 'No name yet') })); }
export const choose = id => { chosen = id; };
export const sectionOf = ([, b]) => ({ g: 'games', questions: 'rules' })[b] || b || AT;
/** Draws the page again with what arrived, but never under somebody's hands. */
function redraw(again) { if (!/^#\/ts(\/|\?|$)/.test(location.hash)) return; if (document.querySelector('dialog[open]') || document.activeElement?.closest?.('input, textarea, select, [contenteditable]')) { setTimeout(redraw, 1500, again); return; } again(); }
/** The pack may arrive after the book opened, or change: read it again then. */
export async function prepare(again) {
  if (!has) has = await load(); more().then(diff => { if (diff) { has = TS.books.length > 0; redraw(again); } }).catch(() => {}); if (signedIn()) { await book.ready(); watchTable('teensinspace'); if (!tidy) { tidy = true; tidyUp(); book.listen(why => why === 'there' && tidyUp()); } }
  if (chosen && location.hash === '#/ts/games') { const id = chosen; chosen = ''; location.hash = `#/ts/g/${id}`; return false; } return true;
}
export function show(parts, params) {
  const site = { view, setTitle }, a = parts[1] || ''; leave(); document.body.dataset.place = a === 'g' ? 'space' : 'ship';      // ts.css: a campaign is out in space, the rest is inside the ship
  if (!has) { setTitle(NAME); view.innerHTML = `<section class="page ts"><h1>${NAME}</h1><p>${signedIn() ? 'This book hasn’t arrived yet. Check your connection and open the page again.' : 'Sign in with your code on the <a href="#/">shelf</a> to open Teens in Space.'}</p></section>`; return true; }
  if (!Object.hasOwn(PAGES, a)) return false; PAGES[a](parts, params, site); resume();      // the tutorial's guide comes along
  const middle = () => { const n = document.querySelector('.top .nav'), on = n?.querySelector('a.active'); if (on && n.scrollWidth > n.clientWidth) n.scrollLeft = Math.max(0, on.offsetLeft - n.offsetLeft - (n.clientWidth - on.offsetWidth) / 2); }; middle(); document.fonts?.ready.then(middle); return true;
}
function campaign(p, q, site) {
  const c = campOf(p[2]); if (!c) { site.setTitle('Campaign'); view.innerHTML = '<section class="page ts"><h1>That campaign isn’t here</h1><p>It may have been deleted, or you’re not in it. <a href="#/ts/games">All campaigns</a></p></section>'; return; }
  return p[3] === 'story' ? storyView(c, p.slice(4), q, site, head(c, '/story')) : p[3] === 'ship' ? (p[4] === 'build' ? yard(c, site) : shipView(c, site)) : tableView(c, site);
}
/** The shipyard is big and only some come here, so it's fetched when it's asked for. */
async function yard(c, site) { const here = location.hash; site.view.innerHTML = '<section class="page ts"><p>Opening the yard…</p></section>'; const { yardView } = await import('./shipyard.js'); if (location.hash === here) yardView(c, site, head); }
function home(site) {
  setTitle(NAME); const art = windowPic('home'), mine = chars().filter(c => c.owner === me()), on = camps().filter(c => !c.d.over);
  const card = (h, b, s) => `<li><a href="#/ts/${h}"><b>${b}</b><span>${s}</span></a></li>`;
  site.view.innerHTML = `<section class="page ts"><header class="ts-cover${art ? '' : ' bare'}">${art}<div class="ts-say"><h1>${NAME}</h1><p class="lede">You’re young, far from home, on a mostly working ship with a mostly trustworthy crew.</p><p class="ts-line"><a class="btn primary" href="#/ts/crew/new">Make a character</a><a class="btn" href="#/ts/games">Campaigns</a>${wayIn()}</p></div></header>
    ${on.length ? `<h2>Your campaigns</h2><ul class="ts-cards">${on.map(c => card(`g/${c.id}`, esc(c.d.name), esc(crewOf(c).map(x => x.name).join(', ') || 'No characters yet'))).join('')}</ul>` : ''}${mine.length ? `<h2>Your characters</h2><ul class="ts-cards">${mine.map(charCard).join('')}</ul>` : ''}
    <h2>In the book</h2><ul class="ts-cards console">${card('species', 'Species', plural(TS.species.length, 'species', 'species'))}${card('tropes', 'Tropes', 'Who you are, and which dice you roll')}${card('improvements', 'Improvements', 'What your points buy')}${card('ships', 'Ships', 'Classes, sizes and parts')}${card('rules', 'Rules', 'Checks, combat, Heat and running a game')}${card('rules/gear', 'Gear and prices', 'What things cost in Credits')}${card('questions', 'Questions', 'To answer together, or roll for')}</ul><p class="hint">Lettering: Michroma, Sora and Saira, free under the SIL Open Font License.</p></section>`;
}
