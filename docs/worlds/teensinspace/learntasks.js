// What the tutorial's guide can ask someone to do on the real pages: where it happens, what to point at, and how it knows it's done.
// The lessons (a private pack) only name these tasks. A task:
//   at(x)     the address it happens on, or '' when anywhere will do. on(x): whether this page will do (standard: the address starts with it)
//   point(x)  what to press next: selectors or elements, the first one that can be seen wins. In a pop-up only what's in it counts
//   saw(x)    what to remember before it's done, to see the difference. done(x): whether it is
//   none(x)   says why it can't be done here, if that's so. still: don't scroll there for them. enter(): what to press for them when a lesson begins here
// x: { camp, char, place, saw, did(task), hit(selector), hash }
import { book } from '../../js/shared/saved.js';
import { TS, get } from './data.js';
import { hybridSays, traitsOf } from './rules.js';
import { campOf, charOf, crewOf, items, me, shipOf } from './store.js';
import { planItem } from './shipmap.js';

const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)], shown = e => !!e && e.getClientRects().length > 0;
const dialog = () => $('dialog[open]'), typed = v => !!String(v || '').trim(), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const inView = e => { if (!shown(e)) return false; const r = e.getBoundingClientRect(); const low = innerHeight - 60 - (innerWidth < 700 ? $('#tsGuide')?.offsetHeight || 0 : 0); return r.top < low && r.bottom > 160; };

// ---- the character builder: seven steps on one address
const maker = () => $('.ts-make'), now = () => Number($('.ts-steps [aria-current]')?.dataset.step ?? -1), stepTo = n => (now() === n ? '' : `.ts-steps [data-step="${n}"]`);
const build = (n, t) => ({ enter: () => stepTo(n), at: x => (x.char && !x.char.made ? `#/ts/crew/${x.char.id}` : '#/ts/crew/new'), on: () => !!maker(), ...t, point: x => (stepTo(n) ? [stepTo(n)] : t.point(x)), done: x => !!maker() && t.done(x) });
const making = x => (x.char && !x.char.made ? x.char : null);
const settled = c => { const any = traitsOf(c).filter(t => t.any !== undefined).map(t => c.any[t.any]); return !!c.species && !hybridSays(c) && any.every(Boolean) && new Set(any).size === any.length; };
// ---- the sheet
const sheet = t => ({ at: x => (x.char ? `#/ts/crew/${x.char.id}` : '#/ts/crew'), on: x => !!$('.ts-sheet') && !!x.char && x.hash.startsWith(`#/ts/crew/${x.char.id}`), ...t });
const roller = () => dialog()?.querySelector('.ts-roll');
// ---- a campaign's pages
const g = (x, more = '') => (x.camp ? `#/ts/g/${x.camp.id}${more}` : '#/ts/games'), tab = more => `.ts-tabs a[href$="${more}"]`;
const first = ['.ts-cards a[href^="#/ts/g/"]', '[data-new]'];
const table = t => ({ at: x => g(x), on: x => !!x.camp && x.hash === g(x), ...t });
const ship = t => ({ at: x => g(x, '/ship'), on: x => !!x.camp && x.hash === g(x, '/ship'), ...t });
const story = (more, t) => ({ at: x => g(x, `/story${more}`), on: x => !!x.camp && x.hash.startsWith(g(x, '/story')) && (!more || x.hash.startsWith(g(x, `/story${more}`))), ...t });
const mapped = t => story('', { on: x => !!$('.st-map, .st-start') && x.hash.startsWith(g(x, '/story')), ...t });
const board = t => ({ at: x => (x.place ? g(x, `/story/b/${x.place.id}`) : g(x, '/story')), on: x => !!x.place && x.hash.startsWith(g(x, '/story/b/')), ...t });
const mine = (x, t) => (x.camp ? items(t, x.camp.id).filter(i => i.owner === me()) : []), ids = (x, t) => mine(x, t).map(i => i.id), fresh = (x, t, f = () => true) => mine(x, t).find(i => !(x.saw || []).includes(i.id) && f(i));
const own = x => (x.place && book.get(`gm${x.place.id}`)?.d) || {}, crew = x => (x.camp ? crewOf(x.camp) : []);
const writing = k => [`[data-rich="${k}"] textarea`, `[data-write="${k}"]`], bubbles = x => mine(x, 'b').sort((a, b) => !!a.d.up - !!b.d.up).map(b => `.st-map [data-b="${b.id}"]`);
/** Goes round: then Save, once something else is chosen. The sun is all there is for a planet with every other bubble going round it. */
const choices = () => { const s = $('.pop [name=up]'); return !s ? [] : s.options.length < 2 ? ['.pop .x'] : [...s.options].some(o => o.defaultSelected !== o.selected) ? ['.pop [value=yes]'] : [s]; };
/** A menu's line, by its words. */
const menuItem = name => all('.menu [role=menuitem]').filter(b => b.textContent.trim() === name);
const menuNav = k => ({ point: () => [`.top .nav a[data-nav="${k}"]`], done: x => x.hit(`.top .nav a[data-nav="${k}"]`) && x.hash.startsWith(`#/ts/${k}`) });
const search = k => ({ at: () => `#/ts/${k}`, on: x => x.hash.startsWith(`#/ts/${k}`) && !!$('.ts-find input'), saw: () => $('.ts-find input')?.value || '', point: () => ['.ts-find'], done: x => { const v = ($('.ts-find input')?.value || '').trim(); return v.length > 1 && v !== x.saw; } });
const press = (s, at = {}) => ({ ...at, point: () => [`${s}:not([disabled])`], done: x => x.hit(s) });      // pressing it may be what turns it off
const pinned = (kind, label, more = {}) => board({ saw: x => ids(x, 'p'), point: () => [...menuItem(label), '.bd-bar [data-do=add]'], done: x => !!fresh(x, 'p', p => p.d.kind === kind), ...more });
const noCrew = 'This one needs a character in the campaign. Put one in on the Table page first, or press Next.';

export const TASKS = {
  // the builder
  'crew.open': { at: () => '#/ts/crew', on: x => x.hash === '#/ts/crew' || !!maker(), point: () => ['.page a[href="#/ts/crew/new"]'], done: () => !!maker() },
  'crew.look': build(0, { saw: () => $('.ts-names [aria-current]')?.dataset.view || '', point: () => ['.ts-names'], done: x => !!x.saw && now() === 0 && $('.ts-names [aria-current]')?.dataset.view !== x.saw }),
  'crew.species': build(0, { point: () => ['.ts-confirm [data-species]', '.ts-names'], done: x => !!making(x)?.species }),
  'crew.ready': build(0, { point: () => [...all('.ts-choices select').filter(s => !s.value && !s.matches('[data-f=variant]')), '.ts-choices', '.ts-names .chosen'], done: x => !!making(x) && settled(making(x)) }),
  'crew.trope': build(1, { point: () => ['.ts-tropes'], done: x => !!making(x)?.trope }),
  'crew.dice': build(2, { enter: null, point: () => ['.ts-slots'], done: () => now() === 2 }),
  'crew.swap': build(2, { point: () => ['.ts-slots'], done: x => !!making(x)?.order }),
  'crew.unswap': build(2, { point: () => ['[data-tropeorder]', '.ts-slots'], done: x => x.did('crew.swap') && !!making(x) && !making(x).order }),
  'crew.flaw': build(3, { point: () => ['.ts-make [data-f=flaw]'], done: x => typed(making(x)?.flaw) }),
  'crew.buy': build(4, { point: () => ['.ts-make [data-buy]:not([disabled])'], done: x => !!making(x)?.imps.some(i => i.n > i.free) }),
  'crew.answer': build(5, { point: () => ['.ts-make [data-q]'], done: x => Object.values(making(x)?.answers || {}).some(typed) }),
  'crew.name': build(6, { point: () => ['.ts-make [data-f=name]'], done: x => typed(making(x)?.name) }),
  'crew.finish': build(6, { on: x => !!maker() || !!$('.ts-sheet'), point: () => ['[data-finish]:not([disabled])', '.ts-steps button:not(.done)'], done: () => false }),
  // the sheet
  'sheet.token': sheet({ saw: x => x.char?.at, point: () => ['[data-more=at]'], done: x => !!x.char && x.char.at > x.saw }),
  'sheet.roll': sheet({ point: () => ['.ts-sheet .ts-stats'], done: () => !!roller() }),
  'sheet.attack': sheet({ point: () => ['[data-act=attack]'], done: () => !!roller()?.querySelector('[data-mode=attack][aria-pressed=true]') }),
  'sheet.defend': sheet({ point: () => ['[data-act=defend]'], done: () => !!roller()?.querySelector('[data-mode=defend][aria-pressed=true]') }),
  'sheet.number': sheet({ point: () => ['.ts-roll .ts-chips', '.ts-roll [name=target]', '.ts-sheet .ts-stats'], done: () => typed(roller()?.querySelector('[name=target]')?.value) }),
  'sheet.go': sheet({ point: () => ['.ts-roll [data-go]', '.ts-sheet .ts-stats'], done: () => !!roller()?.querySelector('.ts-result') }),
  'sheet.keep': sheet({ point: () => ['.ts-roll [data-keep]:not([disabled])', '.ts-roll [data-go]', '.ts-sheet .ts-stats'], done: x => x.hit('.ts-roll [data-keep]') }),
  'sheet.hurt': sheet({ saw: x => x.char?.hurt.length, point: () => ['[data-add=hurt] input'], done: x => !!x.char && x.char.hurt.length > x.saw }),
  'sheet.onship': sheet({ none: () => ($('.ts-sheet') && roller() && !$('.ts-roll [name=onship]') ? 'This character isn’t in a campaign with a ship. Close the window and press Next.' : ''), point: () => ['.ts-roll [name=onship]', '[data-act=defend]'], done: () => !!roller()?.querySelector('[name=onship]:checked') }),
  'sheet.camp': sheet({ point: () => ['.ts-crumb a[href^="#/ts/g/"]'], on: x => x.hash.startsWith('#/ts/'), none: x => (x.char && !x.char.camp ? 'This character isn’t in a campaign. Press Next.' : ''), done: x => !!x.camp && x.hash === g(x) }),
  'sheet.item': sheet({ saw: x => x.char?.items.length, point: () => ['[data-add=items] input'], done: x => !!x.char && x.char.items.length > x.saw }),
  'sheet.end': sheet({ still: true, point: () => ['.ts-sheet [data-camp]'], done: x => x.hit('scroll') && inView($('.ts-sheet [data-camp]')) }),
  // the table
  'camp.new': { at: () => '#/ts/games', on: x => x.hash === '#/ts/games' || x.hash.startsWith('#/ts/g/'), saw: x => x.camp?.id || '', point: () => ['[data-new]'], done: x => !!x.camp && x.camp.id !== x.saw && x.hash.startsWith(`#/ts/g/${x.camp.id}`) },
  'camp.open': { at: () => '#/ts/games', on: x => x.hash === '#/ts/games' || x.hash.startsWith('#/ts/g/'), point: () => first, done: x => x.hash.startsWith('#/ts/g/') },
  'camp.join': table({ point: () => ['select[data-join]', '.ts-panel a[href="#/ts/crew/new"]'], done: x => crew(x).length > 0 }),
  'camp.players': table({ point: () => ['[data-set]'], done: x => x.hit('[data-set]') }),
  'table.note': table({ saw: x => mine(x, 'note').map(n => n.d.text).join(), point: () => ['textarea[data-note]'], done: x => mine(x, 'note').some(n => typed(n.d.text) && n.d.text !== x.saw) }),
  'table.gauge': table({ saw: x => ids(x, 'gauge'), point: () => ['[data-gauge=""]'], done: x => !!fresh(x, 'gauge', i => !i.d.high) }),
  'table.fill': table({ point: () => ['[data-fill$=":1"]', '[data-gauge=""]'], done: x => x.hit('[data-fill$=":1"]') }),
  'table.tray': table({ point: () => ['.ts-chips.big', '[data-tray]'], done: x => x.hit('.ts-roll [data-d]') }),
  'table.high': table({ saw: x => ids(x, 'gauge'), point: () => ['[data-gauge="1"]'], done: x => !!fresh(x, 'gauge', i => i.d.high) }),
  'table.mark': table({ none: x => (crew(x).length ? '' : noCrew), saw: x => ids(x, 'hp'), point: () => ['.ts-roll [data-keep]:not([disabled])', '.ts-roll [data-go]', '[data-hroll]', '[data-mark]'], done: x => !!fresh(x, 'hp') }),
  // the ship
  'ship.open': { at: x => g(x), on: x => !!x.camp && x.hash.startsWith(g(x)), point: x => (x.camp ? [tab('/ship')] : first), done: x => !!x.camp && x.hash === g(x, '/ship') },
  'ship.make': ship({ point: () => ['[data-make]'], done: x => !!x.camp && !!shipOf(x.camp) }),
  'ship.ask': ship({ point: () => ['.ts-panel[open] [data-q]', 'details.ts-panel summary'], done: x => !!x.camp && Object.values(shipOf(x.camp)?.d.answers || {}).some(typed) }),
  'ship.part': ship({ saw: x => x.camp && shipOf(x.camp)?.d.parts, point: () => ['[data-free]', '[data-shop]'], done: x => { const p = x.camp && shipOf(x.camp)?.d.parts; return !!p && !!x.saw && Object.entries(p).some(([k, n]) => n > (x.saw[k] || 0)); } }),
  'ship.build': { at: x => g(x, '/ship'), on: x => !!x.camp && x.hash.startsWith(g(x, '/ship')), point: () => ['[data-save]', '.ts-shipmap a.btn'], done: x => !!x.camp && !!planItem(x.camp) },
  'ship.heat': ship(press('.ts-heat [data-heat="1"]')), 'ship.cool': ship(press('.ts-heat [data-off]')),
  'ship.pay': ship({ none: x => (crew(x).some(c => c.ip > 0) ? '' : 'Nobody here has Improvement Points left. Add one on a sheet with the +, or press Next.'), saw: x => x.camp && shipOf(x.camp)?.gifts.reduce((a, i) => a + i.ip, 0), point: () => ['.ts-panel [data-pay]', '[data-shop]'], done: x => !!x.camp && (shipOf(x.camp)?.gifts.reduce((a, i) => a + i.ip, 0) || 0) > (x.saw || 0) }),
  // the story: map
  'story.open': { at: x => g(x), on: x => !!x.camp && x.hash.startsWith(g(x)), point: x => (x.camp ? [tab('/story')] : first), done: x => !!x.camp && x.hash.startsWith(g(x, '/story')) },
  'story.first': mapped({ saw: x => ids(x, 'b'), point: () => ['[data-do=first]', '.st-tools [data-do=add]'], done: x => !!fresh(x, 'b', b => b.d.type === 'place') }),
  'story.board': mapped({ on: x => !!x.camp && x.hash.startsWith(g(x, '/story')), point: x => [x.place ? `.st-map [data-b="${x.place.id}"]` : '', ...bubbles(x)], done: x => !!x.camp && x.hash.startsWith(g(x, '/story/b/')) }),
  'story.as': story('', { none: () => ($('.st-tabs') && !$('[name=as], .st-banner.as') ? 'Nobody else plays in this campaign yet, so there’s nobody to see it as. You’d invite players under “Name and players”, on the Table page. Press Next.' : ''), point: () => ['[name=as]'], done: () => !!$('.st-banner.as') }),
  'story.me': story('', { none: () => ($('.st-tabs') && !$('[name=as], .st-banner.as') ? ' ' : ''), point: () => ['.st-banner [data-do=me]'], done: x => x.did('story.as') && !$('.st-banner.as') }),
  'story.undo': story('', press('.st-do [data-do=undo]')), 'story.redo': story('', press('.st-do [data-do=redo]')),
  'map.tie': story('', { none: x => (mine(x, 'b').length > 1 ? '' : 'A string needs two bubbles. Make another one first, or press Next.'), saw: x => ids(x, 's'), point: x => ['.pop [name=label]', ...($('.st-tools [data-do=tie][aria-pressed=true]') ? bubbles(x) : ['.st-tools [data-do=tie]', '[data-do=tieb]'])], done: x => !!fresh(x, 's') }),
  'map.find': mapped({ point: () => ['.st-find'], done: x => x.hit('change .st-find input') }), 'map.fit': mapped(press('.st-zoom [data-do=fit]')),
  'map.orbit': mapped({ point: () => ['[data-do=orbit]'], done: x => x.hit('[data-do=orbit]') || !!$('.st-map [data-do=orbit][hidden]') }),
  'map.move': story('', { none: x => (mine(x, 'b').length > 1 ? '' : 'This needs two bubbles. Make another one first, or press Next.'), saw: x => Object.fromEntries(mine(x, 'b').map(b => [b.id, b.d.up || ''])), point: x => [...choices(), '.bd-do [data-do=details]', ...mine(x, 'b').filter(b => b.d.up).map(b => `.st-map [data-b="${b.id}"]`), '.st-map'], done: x => mine(x, 'b').some(b => x.saw && b.id in x.saw && x.saw[b.id] !== (b.d.up || '')) }),
  'map.key': mapped({ saw: x => mine(x, 'key')[0]?.d.names || {}, point: () => ['[data-do=key]'], done: x => { const n = mine(x, 'key')[0]?.d.names; return !!n && Object.values(n).some(typed) && !same(n, x.saw); } }),
  // the story: boards
  'board.about': board({ saw: x => x.place?.d.text || '', point: () => writing('text'), done: x => typed(x.place?.d.text) && x.place.d.text !== x.saw }),
  'board.secret': board({ saw: x => own(x).secret || '', point: () => writing('secret'), done: x => typed(own(x).secret) && own(x).secret !== x.saw }),
  'board.read': board({ saw: x => own(x).read || '', point: () => writing('read'), done: x => typed(own(x).read) && own(x).read !== x.saw }),
  'board.link': board({ point: () => writing('text'), done: x => { const t = String(x.place?.d.text || '').toLowerCase(); return /\[\[[^\]]+\]\]/.test(t) || mine(x, 'b').some(b => b.id !== x.place?.id && b.d.name.length > 1 && t.includes(b.d.name.toLowerCase())); } }),
  'board.inside': board({ saw: x => ids(x, 'b'), point: () => ['.bd-side [data-do=inside]'], done: x => !!fresh(x, 'b', b => !!b.d.up) }),
  'board.note': board({ saw: x => mine(x, 'p').filter(p => typed(p.d.text) || typed(p.d.title)).map(p => p.id), point: () => ['.pin.writing textarea', '.bd-bar [data-do=note]'], done: x => !!fresh(x, 'p', p => !!p.d.up && p.d.kind === 'note' && (typed(p.d.text) || typed(p.d.title))) }),
  'board.show': board({ point: () => ['.pop [name=see][value=all]:not(:checked)', '.pop [value=yes]', '.bd-do [data-do=see]'], done: x => !!x.place && x.place.d.sh !== 'none' }),
  'board.details': board({ saw: x => [x.place?.d.when || '', own(x).tags || [], x.place?.d.aka || ''], point: () => ['.pop [name=tags]', '.bd-do [data-do=details]'], done: x => !same([x.place?.d.when || '', own(x).tags || [], x.place?.d.aka || ''], x.saw) }),
  'board.list': pinned('list', 'Checklist'), 'board.sheet': pinned('sheet', 'Character', { none: x => (crew(x).length ? '' : noCrew) }),
  'board.sort': board({ point: () => ['.menu', '[data-do=tidy]'], done: x => x.hit('[data-do=tidy]') && x.hit('.menu [role=menuitem]') }), 'board.col': board(press('[data-do=col]')),
  // the front board and the journal
  'front.open': story('', { point: () => ['.st-tabs a[href$="/front"]'], done: x => !!x.camp && x.hash.startsWith(g(x, '/story/front')) }),
  'front.note': story('/front', { saw: x => mine(x, 'p').filter(p => typed(p.d.text) || typed(p.d.title)).map(p => p.id), point: () => ['.pin.writing textarea', '.bd-bar [data-do=note]'], done: x => !!fresh(x, 'p', p => !p.d.up && (typed(p.d.text) || typed(p.d.title))) }),
  'ours.open': story('', { point: () => ['.st-tabs a[href*="/together"]'], done: x => !!x.camp && x.hash.startsWith(g(x, '/story/together')) }),
  'maps.open': story('', { point: () => ['.st-tabs a[href$="/maps"]'], done: x => !!x.camp && x.hash.startsWith(g(x, '/story/maps')) }),
  'journal.open': story('', { point: () => ['.st-tabs a[href*="/journal"]'], done: x => !!x.camp && x.hash.startsWith(g(x, '/story/journal')) }),
  'journal.write': story('/journal', { saw: x => ids(x, 'p'), point: () => ['[data-do=write]'], done: x => !!fresh(x, 'p') }),
  'journal.by': story('/journal', { point: () => ['.jr-form [name=by]'], done: x => x.hit('change .jr-form [name=by]') }),
  // the book's own pages
  'home.open': { point: () => ['.top .nav a[data-nav="ts"]'], done: x => x.hit('.top .nav a[data-nav="ts"]') && x.hash === '#/ts' }, 'home.tile': { at: () => '#/ts', on: x => x.hash === '#/ts' || x.hit('.console a'), point: () => ['.ts-cards.console'], done: x => x.hit('.console a') },
  'nav:crew': menuNav('crew'), 'nav:games': menuNav('games'), 'nav:species': menuNav('species'), 'nav:tropes': menuNav('tropes'), 'nav:improvements': menuNav('improvements'), 'nav:ships': menuNav('ships'), 'nav:rules': menuNav('rules'),
  'species.other': { at: () => '#/ts/species', on: x => x.hash.startsWith('#/ts/species'), saw: () => $('.ts-names [aria-current]')?.dataset.view || '', point: () => ['.ts-names'], done: x => !!x.saw && !!$('.ts-names') && $('.ts-names [aria-current]')?.dataset.view !== x.saw },
  'tropes.one': { at: () => '#/ts/tropes', on: x => x.hash.startsWith('#/ts/tropes'), point: () => ['.ts-tropes'], done: x => /^#\/ts\/tropes\/./.test(x.hash) },
  'find:improvements': search('improvements'), 'find:ships': search('ships'),
  'rules.chip': { at: () => '#/ts/rules', on: x => x.hash.startsWith('#/ts/rules'), ...press('.ts-chips [data-to]') },
  'house.open': { at: () => '#/ts/rules', on: x => x.hash.startsWith('#/ts/rules'), point: () => ['.lede a[href="#/ts/rules/house"]'], done: x => x.hash === '#/ts/rules/house' },
  'gear.open': { at: () => '#/ts/rules', on: x => x.hash.startsWith('#/ts/rules'), point: () => ['.lede a[href="#/ts/rules/gear"]'], done: x => x.hash === '#/ts/rules/gear' },
  'gear.price': { at: () => '#/ts/rules/gear', still: true, point: () => ['.ts-tab'], done: x => x.hit('scroll') && x.hash === '#/ts/rules/gear' && inView($('.ts-tab')) },
  'questions.open': { at: () => '#/ts', on: x => ['#/ts', '#/ts/questions'].includes(x.hash), point: () => ['.console a[href="#/ts/questions"]'], done: x => x.hash === '#/ts/questions' },
  'q.roll': { at: () => '#/ts/questions', ...press('[data-pick]') },
  // clearing up what the tutorial made
  'clean.camp': { at: x => (x.madeCamp ? `#/ts/g/${x.madeCamp}` : ''), none: x => (x.madeCamp || x.did('clean.camp') ? '' : 'The tutorial’s campaign is already gone, or you never made one. Press Next.'), point: () => ['.pop [value=yes]', '.ts-line [data-del]'], done: x => x.goneCamp },
  'clean.char': { at: x => (x.madeChar ? `#/ts/crew/${x.madeChar}` : ''), none: x => (x.madeChar || x.did('clean.char') ? '' : 'The tutorial’s character is already gone, or you never made one. Press Next.'), point: () => ['.pop [value=yes]', '.ts-line [data-del]'], done: x => x.goneChar },
};
// The builder's Finish turns the page into the sheet, so the builder is gone by the time it's done.
TASKS['crew.finish'].done = x => !!x.char?.made && !!$('.ts-sheet');

/** Which character, campaign and planet the lesson is about now. st: what the tutorial remembers. */
export function around(st, hash = location.hash) {
  const at = hash.match(/^#\/ts\/g\/([^/?]+)/)?.[1], camp = campOf(st.camp) || (at && campOf(at)) || null, char = charOf(st.char), owned = camp ? items('b', camp.id).filter(b => b.owner === me()) : [], b = hash.match(/\/story\/b\/([^/?]+)/)?.[1];
  return { hash: hash.split('?')[0], camp, char, place: owned.find(x => x.id === b) || owned.find(x => x.id === st.place) || owned.find(x => x.d.type === 'place' && !x.d.up) || owned[0] || null };
}
/** What to press in a pop-up nobody described: the first empty box, else its own button, else what closes it. */
export function inPop(d) { return [...d.querySelectorAll('.pop-body input:not([type=checkbox], [type=radio], [type=file], [type=hidden], [type=range])')].filter(shown).filter(e => !e.value)[0] || d.querySelector('footer [value=yes], footer .btn') || d.querySelector('.x'); }
/** The first thing to point at that can be seen, for a task's list. */
export function target(list) {
  const d = dialog(); for (const s of list) { if (!s) continue; for (const e of typeof s === 'string' ? document.querySelectorAll(s) : [s]) if (shown(e) && !e.closest('#tsGuide') && (!d || d.contains(e) || e.closest('.menu'))) return (e.matches('[type=radio], [type=checkbox]') && e.closest('label')) || e; }
  return d ? inPop(d) : null;
}
export const known = k => Object.hasOwn(TASKS, k);
/** The names of things in the book a practice character needs, if they're all there. */
export const canMake = c => !!get('species', c.species) && !!get('tropes', c.trope) && TS.improvements.length > 0;
