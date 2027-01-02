// The pages of the Call of Cthulhu book, and what opens each address. Every address starts with #/coc.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book } from '../../js/shared/saved.js';
import { view, setTitle } from '../../js/shared/page.js';
import { COC, load, more, painting, scrawl, brief, get } from './data.js';
import { shaken, storyView, placeView, peopleView, papersView, mapsView, loreView, rulesView, tablesView } from './ref.js';
import { sheetsView, list as sheetList } from './sheet.js';
import { wallView, leave } from './story.js';
import { casesView, caseView, leaveMaps, savedView, togetherView, cases, party, current, leads } from './table.js';
import { learnView, mark } from './learn.js';
import { guide } from './learn-guide.js';
import { take } from './reveal.js';
import { watchTable } from '../../js/maps/play.js';

const SECTIONS = [['', 'Call of Cthulhu'], ['investigators', 'Investigators'], ['campaigns', 'Campaigns'], ['story', 'Stories'], ['people', 'People and monsters'], ['papers', 'Handouts'], ['maps', 'Maps'], ['lore', 'Spells and tomes'], ['rules', 'Rules'], ['tables', 'Tables'], ['learn', 'Tutorial']];
export const nav = SECTIONS.map(([k, label]) => `<a href="#/coc${k ? `/${k}` : ''}" data-nav="${k || 'coc'}">${label}</a>`).join('');
let has = false, hears = false;
const PAGES = {
  '': (p, q, site) => home(site),
  investigators: (p, q, site) => sheetsView(p[2], q, site),
  campaigns: (p, q, site) => casesView(site, q?.get('from') || ''),
  c: (p, q, site) => (p[3] === 'wall' ? wallView(p[2], p.slice(4), q, site) : p[3] === 'maps' ? savedView(p[2], site) : p[3] === 'together' ? togetherView(p[2], p[4], site) : caseView(p[2], site, q.get?.('tab') || undefined)),
  story: (p, q, site) => storyView(p[2], site),
  p: (p, q, site) => placeView(p[2], site),
  people: (p, q, site) => peopleView(p[2], site),
  papers: (p, q, site) => papersView(p[2], site),
  maps: (p, q, site) => mapsView(p[2], site),
  lore: (p, q, site) => loreView('', '', site),
  s: (p, q, site) => loreView('spells', p[2], site),
  t: (p, q, site) => loreView('tomes', p[2], site),
  a: (p, q, site) => loreView('artifacts', p[2], site),
  rules: (p, q, site) => rulesView(p[2], site),
  tables: (p, q, site) => tablesView(p[2], site),
  learn: (p, q, site) => learnView(p[2], site),
};
export async function open() {
  for (const f of ['coc.css', 'learn.css']) if (!document.querySelector(`link[href$="cthulhu/${f}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(`./${f}`, import.meta.url).href; document.head.append(l); }
  has = await load(); if (cloud.who() && !cloud.who().off) await book.ready(); take(); if (!hears) { hears = true; book.listen(() => take()); }      // before any page listens: what a Keeper shows is in the book when the page draws again
}
/** The campaigns of whoever is signed in, for the shelf. */
export async function campaigns() { if (!cloud.who() || cloud.who().off) return []; await book.ready(); return cases().map(v => ({ id: v.id, name: v.d.name || 'A campaign', over: !!v.d.over, chars: party(v).map(c => c.name || 'An investigator') })); }
/** Draws the page again with what arrived, but never under somebody's hands: then it waits until they're done. */
function redraw(again) { if (!/^#\/coc(\/|\?|$)/.test(location.hash)) return; if (document.querySelector('dialog[open]') || view.querySelector('form.coc-panel:not([hidden])') || document.activeElement?.closest?.('input, textarea, select, [contenteditable]')) { setTimeout(redraw, 1500, again); return; } again(); }
let chosen = '';
export const choose = id => { chosen = id; };
export const sectionOf = ([, b]) => ({ c: 'campaigns', p: 'story', s: 'lore', t: 'lore', a: 'lore' })[b] || b || 'coc';
/** Packs may arrive after the book opened (the DM just sent them): read them again then. */
export async function prepare(again) {
  if (cloud.who() && !cloud.who().off) { await book.ready(); watchTable('cthulhu'); }
  if (!has) has = await load(); take(); more().then(diff => { if (diff) { take(); has = COC.books.length > 0; redraw(again); } });
  if (chosen && location.hash === '#/coc/campaigns') { const id = chosen; chosen = ''; location.hash = `#/coc/c/${id}/wall`; return false; } return true;
}
/** How much of the screen the menu takes: on a phone it's several lines. What stays in sight on a page stays just below it. */
const lid = () => { const h = document.querySelector('.top')?.offsetHeight; if (h) document.documentElement.style.setProperty('--coc-lid', `${h}px`); };
if (globalThis.ResizeObserver && document.querySelector('.top')) new ResizeObserver(lid).observe(document.querySelector('.top'));

export function show(parts, params) {
  leave(); leaveMaps(); const site = { view, setTitle }, a = parts[1] || ''; if (!Object.hasOwn(PAGES, a)) return false;
  if (!has && a) { setTitle('Call of Cthulhu'); view.innerHTML = `<section class="page coc"><h1>Call of Cthulhu</h1>${none()}</section>`; return true; }
  PAGES[a](parts, params, site); guide.sync(true); return true;
}
const none = () => (cloud.who() && !cloud.who().off ? '<p>The Call of Cthulhu books aren’t here yet. When your DM has sent them, they show up here.</p>' : '<p>Sign in with your code on the <a href="#/">shelf</a> to open Call of Cthulhu.</p>');
/** The book's cover on the shelf: bought art, so only from the private packs. */
export function home(site) {
  site.setTitle('Call of Cthulhu'); const v = current(), mine = sheetList().filter(c => c.owner === cloud.who()?.me.id);
  const go = [['Make an investigator', '#/coc/investigators/new', 'Roll characteristics, pick an occupation, spend the points. Or take a ready-made one.'], ['Start a campaign', '#/coc/campaigns', 'The Keeper ticks what was found and visited, gives out handouts, and runs the fights.'], ['Read a story', '#/coc/story', 'Chapter by chapter: places, people, clues and where each one leads.'], ['Look something up', '#/coc/rules', 'Rules, skills, occupations and weapons.']];
  const art = painting('front'), m = shaken(), open = has && v ? leads(v.d).length : 0;
  site.view.innerHTML = `<section class="page coc coc-night coc-front">${art}${scrawl(m)}<header class="coc-hero"><h1>Call of Cthulhu</h1><p class="lede">Ordinary people look into things that should have stayed hidden.</p>${has ? `<p class="coc-go">${v ? `<a class="btn primary" href="#/coc/c/${v.id}/wall">Go on with ${esc(v.d.name)}</a>` : '<a class="btn primary" href="#/coc/campaigns">Start a campaign</a>'}${mark()}${mine.map(c => `<a class="btn" href="#/coc/investigators/${c.id}">${esc(c.name || 'No name yet')}</a>`).join('')}</p>${v ? `<p>${esc([get('chapters', v.d.chapter)?.name, v.d.date].filter(Boolean).join(', '))}${open ? `${v.d.chapter || v.d.date ? '. ' : ''}${open === 1 ? 'One lead is' : `${open} leads are`} still open.` : ''}</p>` : ''}` : ''}</header>
    ${has ? `<ul class="coc-cards">${go.map(([t, h, s]) => `<li><a href="${h}"><b>${t}</b><span>${s}</span></a></li>`).join('')}</ul><div class="coc-two"><div class="coc-panel"><h2>In this World Book</h2><ul class="coc-list">${[['Chapters and scenarios', 'story', COC.chapters], ['Places and scenes', 'story', COC.places], ['People and monsters', 'people', COC.people.filter(p => p.kind !== 'investigator')], ['Ready-made investigators', 'investigators', COC.people.filter(p => p.kind === 'investigator')], ['Handouts', 'papers', COC.handouts], ['Maps', 'maps', COC.maps], ['Spells', 'lore', COC.spells], ['Tomes', 'lore', COC.tomes], ['Artifacts', 'lore', COC.artifacts], ['Rules', 'rules', COC.rules], ['Occupations', 'rules/occupations', COC.occupations], ['Weapons', 'rules/weapons', COC.weapons], ['Equipment', 'rules/gear', COC.gear], ['Tables', 'tables', COC.tables]].filter(x => x[2].length).map(([n, h, l]) => `<li><a href="#/coc/${h}">${n}</a><small>${l.length}</small></li>`).join('')}</ul></div>
      <div class="coc-panel"><h2>Books</h2><ul class="coc-list">${COC.books.filter(b => !b.art).map(b => `<li><span><b>${esc(b.name)}</b>${b.community ? ' <em>fan-made</em>' : ''}</span><small>${esc(brief(b.text || '', 90))}</small></li>`).join('')}</ul></div></div>` : none()}</section>`;
}
