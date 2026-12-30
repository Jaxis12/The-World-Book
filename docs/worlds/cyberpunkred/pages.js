// The pages of the Cyberpunk RED book, and what opens each address. Every address starts with #/cpr. A new section: a line in PAGES and in SECTIONS.
// Each feature is a file of its own that arrives when it's first opened. It exports view(parts, params, site) and, if it has something to stop
// (a timer, a listener, a canvas), leave(). parts: ['cpr', 'crew', '<id>']. A file that isn't there yet shows a plain page that says so.
import { esc } from '../../js/shared/text.js';
import { book } from '../../js/shared/saved.js';
import { view, setTitle } from '../../js/shared/page.js';
import { styles } from '../../js/shared/ui.js';
import { CPR, get, load, more, plural } from './data.js';
import { camps, chars, crewOf, foldActs, me, needed, signedIn, tidyUp } from './store.js';
import { derived } from './rules.js';
import { watchTable } from '../../js/maps/play.js';
import { answers, lamp, neon, page, poster, sheet, skyline, sticker, tape } from './look.js';

const NAME = 'Cyberpunk RED', SECTIONS = [['', NAME], ['campaigns', 'Campaigns'], ['crew', 'Characters'], ['gigs', 'Gigs'], ['fight', 'Fights'], ['net', 'Netrunning'], ['market', 'Market'], ['garage', 'Garage'], ['solo', 'Solo'], ['look', 'Look up'], ['learn', 'Tutorial']];
export const nav = SECTIONS.map(([k, label]) => `<a href="#/cpr${k ? `/${k}` : ''}" data-nav="${k || 'cpr'}">${label}</a>`).join('');
/** One page per line, indented by two spaces: tests/test_shelf.mjs reads this list. */
const PAGES = {
  '': (p, q, site) => home(site),
  campaigns: (p, q, site) => feature('camps', p, q, site),
  c: (p, q, site) => feature('city', p, q, site),
  crew: (p, q, site) => feature(p[2] === 'new' ? 'maker' : 'sheet', p, q, site),
  gigs: (p, q, site) => feature('gigs', p, q, site),
  net: (p, q, site) => feature('net', p, q, site),
  market: (p, q, site) => feature('market', p, q, site),
  garage: (p, q, site) => feature('garage', p, q, site),
  fight: (p, q, site) => feature('fight', p, q, site),
  solo: (p, q, site) => feature('solo', p, q, site),
  look: (p, q, site) => feature('ref', p, q, site),
  learn: (p, q, site) => feature('learn', p, q, site),
};
const WHAT = { camps: 'Campaigns', city: 'The city map', maker: 'Making a character', sheet: 'Characters', gigs: 'Gigs', net: 'Netrunning', market: 'The market', garage: 'The garage', solo: 'Solo play', fight: 'Fights', ref: 'Look up', learn: 'Tutorial' };
const files = new Map(); let here = null, turn = 0;
/** Opens a feature's file and lets it draw, unless somebody turned the page meanwhile. */
async function feature(name, parts, params, site) {
  const mine = ++turn; if (!files.has(name)) site.view.innerHTML = '<p class="loading">One moment…</p>';
  if (!files.has(name)) {
    const url = new URL(`./${name}.js`, import.meta.url).href;
    try { files.set(name, await import(url)); }
    catch (e) { const there = await fetch(url, { method: 'HEAD' }).then(r => r.ok, () => true); if (mine !== turn) return; if (there) console.error(e); page(site, { title: WHAT[name], lede: there ? 'This page didn’t arrive. Check the connection and open it again.' : 'This part isn’t built yet.', body: '<p><a class="btn" href="#/cpr">Back to the front</a></p>' }); return; }
  }
  if (mine !== turn) return; here = files.get(name);
  try { await here.view(parts, params, site); } catch (e) { console.error(e); if (mine === turn) page(site, { title: WHAT[name], lede: `Something on this page went wrong: ${esc(e.message)}` }); }
}

let has = false, tidy = false, chosen = '';
/** The look, the books' packs and what people saved, once. */
export async function open() { await Promise.all([sheet('cpr.css'), styles()]); lamp(); has = await load(); if (signedIn()) await book.ready(); }
/** The campaigns of whoever is signed in, for the shelf. */
export async function campaigns() { if (!signedIn()) return []; await book.ready(); return camps().map(c => ({ id: c.id, name: c.d.name || 'A campaign', over: !!c.d.over, chars: crewOf(c).map(x => x.handle || x.name || 'No name yet') })); }
export const choose = id => { chosen = id; };
export const sectionOf = ([, b]) => ({ c: 'campaigns' })[b] || b || 'cpr';
/** Draws the page again with what arrived, but never under somebody's hands. */
function redraw(again) { if (!/^#\/cpr(\/|\?|$)/.test(location.hash)) return; if (document.querySelector('dialog[open]') || document.activeElement?.closest?.('input, textarea, select, [contenteditable]')) { setTimeout(redraw, 1500, again); return; } again(); }
/** Takes in what others did to your things, on whatever page you are: a GM's fight goes on while they read the rules. */
async function takeIn() { await Promise.all(needed().map(n => import(new URL(`./${n}.js`, import.meta.url).href).catch(() => {}))); foldActs(); }
export async function prepare(again) {
  if (!has) has = await load(); more().then(diff => { if (diff) { has = CPR.books.length > 0; redraw(again); } }).catch(() => {});
  if (signedIn()) { await book.ready(); watchTable('cyberpunkred'); if (!tidy) { tidy = true; tidyUp(); takeIn(); book.listen(why => { if (why === 'there') takeIn(); }); setInterval(() => { if (/^#\/cpr(\/|\?|$)/.test(location.hash) && document.visibilityState === 'visible') book.fresh(camps().some(c => !c.d.over) ? 9000 : 45000); }, 10000); } }
  if (chosen && location.hash === '#/cpr/campaigns') { const id = chosen; chosen = ''; location.hash = `#/cpr/c/${id}`; return false; } return true;
}
export function show(parts, params) {
  const site = { view, setTitle }, a = parts[1] || ''; turn++; try { here?.leave?.(); } catch (e) { console.error(e); } here = null; if (!Object.hasOwn(PAGES, a)) return false;
  document.body.dataset.place = a === 'c' && has ? 'city' : a === 'net' && parts[2] && has ? 'net' : 'street';
  if (!has && a) page(site, { title: NAME, lede: none() }); else PAGES[a](parts, params, site); guide();
  const mid = () => { const n = document.querySelector('.top .nav'), on = n?.querySelector('a.active'); if (on && n.scrollWidth > n.clientWidth) n.scrollLeft = Math.max(0, on.offsetLeft - n.offsetLeft - (n.clientWidth - on.offsetWidth) / 2); }; mid(); document.fonts?.ready.then(mid); return true;
}
/** The tutorial's card goes along over every page while somebody is on a walk with it (guide.js). Its file only comes when it's needed. */
let card = null; const learning = () => { try { return JSON.parse(localStorage.getItem('worldbook.cpr.learn.v1')) || null; } catch { return null; } };
function guide() { if (!card && !(has && learning()?.walk)) return; (card ||= import(new URL('./guide.js', import.meta.url).href)).then(m => m.wake()).catch(e => { card = null; console.error(e); }); }
const none = () => (signedIn() ? 'The books of this game aren’t here yet. When your DM has sent them, they show up by themselves.' : 'Sign in with your code on the <a href="#/">shelf</a> to open this book.');

function home(site) {
  setTitle(NAME); const on = camps().filter(c => !c.d.over), mine = chars().filter(c => c.owner === me() && !c.dead), first = on[0];
  const door = (h, name, body, color, stamp = '') => poster({ title: name, body: `<p>${body}</p>`, href: `#/cpr/${h}`, color, stamp }), n = (k, one, many) => (CPR[k].length ? plural(CPR[k].length, one, many) : '');
  const facts = l => esc(l.filter(Boolean).join(', '));
  site.view.innerHTML = `<section class="page cpr cpr-front"><header class="cpr-cover">${skyline(11)}<div class="cpr-say">${neon(NAME, { tag: 'h1' })}<p class="lede">Hey, choom. Get paid, get out, get the chrome cleaned. So, what’ll it be?</p>
      ${!has ? '' : answers([first ? [`Go on with ${first.d.name || 'your campaign'}`, `#/cpr/c/${first.id}`, 'your campaign on the map'] : ['Run the city', '#/cpr/campaigns', 'a campaign on the map'],
        ['See my crew', mine.length ? '#/cpr/crew' : '#/cpr/crew/new', mine.length ? `${plural(mine.length, 'character')}` : 'make somebody, play them'], ['Go shopping', '#/cpr/market', 'guns, chrome, cars'], ['Jack in', '#/cpr/net', 'netruns'],
        CPR.tutorial && ['How does this work?', '#/cpr/learn', learning()?.at ? 'go on with the tutorial' : 'take the tutorial']])}</div></header>
    ${has ? '' : `<p class="lede">${none()}</p>`}
    ${has && (on.length || mine.length) ? `<div class="cpr-two">${on.length ? `<section class="cpr-box c-cyan"><h2>Your campaigns</h2><ul class="cpr-rows">${on.slice(0, 5).map(c => `<li><a href="#/cpr/c/${c.id}">${esc(c.d.name || 'A campaign')}</a><span>${esc(crewOf(c).map(x => x.handle || x.name).filter(Boolean).join(', ') || 'No crew yet')}</span></li>`).join('')}</ul></section>` : ''}${mine.length ? `<section class="cpr-box c-sodium"><h2>Your characters</h2><ul class="cpr-rows">${mine.slice(0, 5).map(c => { const v = derived(c); return `<li><a href="#/cpr/crew/${c.id}">${esc(c.handle || c.name || 'No name yet')}</a><span>${c.draft ? 'Not finished' : facts([get('roles', c.role)?.name, `HP ${v.hp} of ${v.max}`])}</span></li>`; }).join('')}</ul></section>` : ''}</div>` : ''}
    ${has ? `<div class="cpr-wallhead">${tape('Everything in the book')}</div><div class="cpr-wall">${door('campaigns', 'The city', 'Run a campaign on the map: fixers, gangs, places and the jobs between them.', 'cyan', on.length ? `${on.length} running` : '')}${door('crew', 'Your crew', 'Play sheets that roll for you, with chrome, wounds and rent.', 'sodium', mine.length ? `${mine.length} yours` : '')}${door('gigs', 'Gigs', facts([n('missions', 'ready job'), n('encounters', 'encounter'), 'the week’s hustle']), 'pink')}${door('net', 'Netrunning', 'Build an architecture, jack in, go down floor by floor.', 'green')}${door('fight', 'Fights', 'The queue, the DVs, the armor and the damage, Round by Round.', 'red')}${door('market', 'The market', facts([n('weapons', 'weapon'), n('cyberware', 'piece of cyberware', 'pieces of cyberware'), n('gear', 'piece of gear', 'pieces of gear')]), 'violet')}${door('garage', 'The garage', facts([n('vehicles', 'vehicle'), n('upgrades', 'upgrade')]) || 'Wheels, wings and hulls.', 'sodium')}${door('solo', 'Solo play', 'No GM tonight? The dice answer instead.', 'cyan')}${door('look', 'Look up', facts([n('rules', 'rule'), n('tables', 'table'), n('people', 'person', 'people'), n('places', 'place')]), 'red')}</div>
      <footer class="cpr-colophon">${CPR.books.map(b => sticker(b.short || b.name, b.community ? 'violet' : 'cyan')).join('')}<p class="hint">Unofficial companion for the owner’s own books. Lettering: Rajdhani and Saira, free under the SIL Open Font License.</p></footer>` : ''}</section>`;
}
