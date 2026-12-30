// The pages of the Lancer book, and what opens each address. Every address starts with #/ln. A new section: a line in PAGES, in SECTIONS and in SKY (look.js).
// Each feature is a file of its own that arrives when it's first opened. It exports view(parts, params, site) and, if it has something to stop
// (a timer, a listener, a canvas), leave(). parts: ['ln', 'pilot', '<id>']. A file that isn't there yet shows a plain page that says so.
import { esc } from '../../js/shared/text.js';
import { book } from '../../js/shared/saved.js';
import { cloud } from '../../js/shared/cloud.js';
import { view, setTitle } from '../../js/shared/page.js';
import { styles } from '../../js/shared/ui.js';
import { watchTable } from '../../js/maps/play.js';
import { LN, load, more, picOf, plural } from './data.js';
import { camps, chars, crewOf, foldActs, me, reseat, signedIn, tidyUp } from './store.js';
import { SKY, lamp, page, sheet, sky, wear } from './look.js';

const NAME = 'Lancer', SECTIONS = [['', NAME], ['galaxy', 'The galaxy'], ['missions', 'Missions'], ['pilot', 'Your pilot'], ['gear', 'Mechs and gear'], ['enemies', 'Enemies'], ['fight', 'Fights'], ['fleet', 'Fleet battles'], ['solo', 'Solo'], ['look', 'Look up'], ['learn', 'Tutorial']];
export const nav = SECTIONS.map(([k, label]) => `<a href="#/ln${k ? `/${k}` : ''}" data-nav="${k || 'ln'}" data-c="${SKY[k]}">${label}</a>`).join('');
/** One page per line, indented by two spaces: tests/test_shelf.mjs reads this list. */
const PAGES = {
  '': (p, q, site) => home(site),
  galaxy: (p, q, site) => feature('galaxy', p, q, site),
  missions: (p, q, site) => feature('missions', p, q, site),
  pilot: (p, q, site) => feature(p[2] === 'new' || p[3] === 'build' ? 'maker' : 'sheet', p, q, site),
  gear: (p, q, site) => feature('gear', p, q, site),
  enemies: (p, q, site) => feature('enemies', p, q, site),
  fight: (p, q, site) => feature('fight', p, q, site),
  fleet: (p, q, site) => feature('fleet', p, q, site),
  solo: (p, q, site) => feature('solo', p, q, site),
  look: (p, q, site) => feature('ref', p, q, site),
  learn: (p, q, site) => feature('learn', p, q, site),
};
const WHAT = { galaxy: 'The galaxy', missions: 'Missions', maker: 'Building a pilot', sheet: 'Your pilot', gear: 'Mechs and gear', enemies: 'Enemies', fight: 'Fights', fleet: 'Fleet battles', solo: 'Solo play', ref: 'Look up', learn: 'Tutorial' };
/** Files that change what others own (store.js, onAct): they must be there to take such a change in, on whatever page somebody is. */
const TAKES = ['galaxy', 'missions', 'fight', 'fleet'];
const files = new Map(); let here = null, turn = 0;
const file = async name => { if (!files.has(name)) files.set(name, await import(new URL(`./${name}.js`, import.meta.url).href)); return files.get(name); };
/** Opens a feature's file and lets it draw, unless somebody turned the page meanwhile. */
async function feature(name, parts, params, site) {
  const mine = ++turn; if (!files.has(name)) site.view.innerHTML = '<p class="loading">One moment…</p>';
  try { await file(name); }
  catch (e) { const there = await fetch(new URL(`./${name}.js`, import.meta.url).href, { method: 'HEAD' }).then(r => r.ok, () => true); if (mine !== turn) return; if (there) console.error(e); page(site, { title: WHAT[name], lede: there ? 'This page didn’t arrive. Check the connection and open it again.' : 'This part isn’t built yet.', body: '<p><a class="btn" href="#/ln">Back to the front</a></p>' }); return; }
  if (mine !== turn) return; here = files.get(name);
  try { await here.view(parts, params, site); } catch (e) { console.error(e); if (mine === turn) page(site, { title: WHAT[name], lede: `Something on this page went wrong: ${esc(e.message)}` }); }
}

let has = false, tidy = false, chosen = '';
/** The look, the books' packs and what people saved, once. */
export async function open() { await Promise.all([sheet('ln.css'), styles()]); lamp(); has = await load(); if (signedIn()) await book.ready(); }
/** The campaigns of whoever is signed in, for the shelf. */
export async function campaigns() { if (!signedIn()) return []; await book.ready(); return camps().map(c => ({ id: c.id, name: c.d.name || 'A campaign', over: !!c.d.over, chars: crewOf(c).map(x => x.callsign || x.name || 'No name yet') })); }
export const choose = id => { chosen = id; };
export const sectionOf = ([, b]) => b || 'ln';
const inBook = () => /^#\/ln(\/|\?|$)/.test(location.hash);
/** Draws the page again with what arrived, but never under somebody's hands. */
function redraw(again) { if (!inBook()) return; if (document.querySelector('dialog[open]') || document.activeElement?.closest?.('input, textarea, select, [contenteditable]')) { setTimeout(redraw, 1500, again); return; } again(); }
/** Takes in what others did to your things. */
async function takeIn() { await Promise.all(TAKES.map(n => file(n).catch(() => {}))); reseat(); foldActs(); }
export async function prepare(again) {
  if (!has) has = await load(); more().then(diff => { if (diff) { has = LN.books.length > 0; redraw(again); } }).catch(() => {});
  if (signedIn()) {
    await book.ready();
    if (!tidy) { tidy = true; watchTable('lancer', inBook); tidyUp(); takeIn(); book.listen(why => { if (why === 'there') takeIn(); }); setInterval(() => { if (inBook() && document.visibilityState === 'visible') { book.fresh(camps().some(c => !c.d.over) ? 9000 : 45000); cloud.fresh(30000).then(diff => { if (diff) { tidyUp(); book.tell('there'); } }); } }, 10000); }      // the sheets come from another place than the campaigns: your own, changed on your other device
  }
  if (chosen && location.hash === '#/ln/galaxy') { const id = chosen; chosen = ''; location.hash = `#/ln/galaxy/${id}`; return false; } return true;
}
/** The map builder comes over the page (js/maps/builder.js). */
export function leave() { turn++; try { here?.leave?.(); } catch (e) { console.error(e); } here = null; document.body.dataset.holo = '0'; wear(); sky('gear'); }
export function show(parts, params) {
  const site = { view, setTitle }, a = parts[1] || ''; turn++; try { here?.leave?.(); } catch (e) { console.error(e); } here = null; if (!Object.hasOwn(PAGES, a)) return false;
  document.body.dataset.holo = a === 'galaxy' ? '1' : '0'; wear(); sky(a);
  if (!has && a) page(site, { title: NAME, lede: none() }); else PAGES[a](parts, params, site); guide();
  const mid = () => { const n = document.querySelector('.top .nav'), on = n?.querySelector('a.active'); if (on && n.scrollWidth > n.clientWidth) n.scrollLeft = Math.max(0, on.offsetLeft - n.offsetLeft - (n.clientWidth - on.offsetWidth) / 2); }; mid(); document.fonts?.ready.then(mid); return true;
}
/** The tutorial's card goes along over every page while somebody is on a walk with it (guide.js). Its file only comes when it's needed. */
let card = null; const walking = () => { try { return !!JSON.parse(localStorage.getItem('worldbook.ln.learn.v1'))?.walk; } catch { return false; } };
function guide() { if (!card && !(has && walking())) return; (card ||= import(new URL('./guide.js', import.meta.url).href)).then(m => m.wake()).catch(e => { card = null; console.error(e); }); }
const none = () => (signedIn() ? 'The books of this game aren’t here yet. When your DM has sent them, they show up by themselves.' : 'Sign in with your code on the <a href="#/">shelf</a> to open this book.');

/** The front: the painting, and every menu in its own colour. Pointing at one turns the sky. */
function home(site) {
  setTitle(NAME); const on = camps().filter(c => !c.d.over), mine = chars().filter(c => c.owner === me() && !c.dead), pic = picOf('front');
  site.view.innerHTML = `<section class="page ln ln-front"><div class="ln-paint" aria-hidden="true">${pic ? `<img src="${pic.pic}" alt="">` : ''}</div><h1>${NAME}</h1>${has ? '' : `<p class="lede">${none()}</p>`}
    ${has && (on.length || mine.length) ? `<div class="ln-goon">${on.slice(0, 3).map(c => `<a href="#/ln/galaxy/${c.id}"><span>Go on with</span><b>${esc(c.d.name || 'your campaign')}</b></a>`).join('')}${mine.slice(0, 3).map(c => `<a href="#/ln/pilot/${c.id}"><span>${esc(c.name || 'Your pilot')}</span><b>${esc(c.callsign || c.name || 'No name yet')}</b></a>`).join('')}</div>` : ''}
    ${has ? `<ul class="ln-menu">${SECTIONS.slice(1).map(([k, w]) => `<li><a href="#/ln/${k}" data-c="${SKY[k]}">${esc(w)}</a></li>`).join('')}</ul>
    <footer class="ln-books"><p>${plural(LN.books.length, 'book')} in here: ${LN.books.map(b => esc(b.community ? `${b.name} (fan-made, by ${b.maker})` : b.name)).join(', ')}.</p><p>An unofficial companion to the owner’s own books. Lettering: Big Shoulders and Archivo, free under the SIL Open Font License.</p></footer>` : ''}</section>`;
  const m = site.view.querySelector('.ln-menu'); if (!m) return; const turnTo = e => { const a = e.target.closest?.('a'); document.body.dataset.sky = a ? a.dataset.c : 'ember'; };
  for (const w of ['pointerover', 'focusin']) m.addEventListener(w, turnTo); for (const w of ['pointerleave', 'focusout']) m.addEventListener(w, () => { if (location.hash === '#/ln') document.body.dataset.sky = 'ember'; });
}
