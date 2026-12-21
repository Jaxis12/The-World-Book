// The World Book: a static, hash-routed site. Every creature has a permanent address,
// #/m/<slug>, which is what goes on its NFC tag.
import { statBlock, esc, crText } from './statblock.js';
import * as T from './themes.js';
import { playersRoute, signedIn } from './players.js';
import { libraryRoute } from './library.js';
import { storyRoute } from './story.js';
import { spellsRoute } from './spells.js';
import { mineRoute } from './mine.js';
import { lookRoute } from './look.js';
import { browseRoute } from './browse.js';
import { ribbon, marked } from './marks.js';
import { start } from './prefs.js';
import { hints, setHints } from './builder.js';
import { dmMonsters, bosses, spoilersOn, setSpoilers } from './dm.js';
import { cloud } from './cloud.js';
import { lend } from './bodies.js';
import { bookOf, off, setOff, options, fits, switches } from './books.js';
import { called } from './fights.js';
import { entries, everyone, families, versionName, yearOf } from './kinds.js';
import { npcTabs, peopleRoute } from './people.js';
import { BAR, PIXEL_MM, POLE, LAYERS, HALF_MM, RANK, palette, drawFlat, drawIso, backGrid, sizeMM, counts, OUTLINE_PRESETS } from './mini.js';

const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');
let DB = null;        // { list, bySlug, art }

const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'];
const BASE_IN = { Tiny: 1, Small: 1, Medium: 1, Large: 2, Huge: 3, Gargantuan: 4 };
// keep in step with GEN_WIDTH / GEN_HEIGHT in scripts/wb_common.py
const GEN_WIDTH = { Tiny: 32, Small: 32, Medium: 32, Large: 64, Huge: 96, Gargantuan: 128 };
const GEN_HEIGHT = { Tiny: 20, Small: 26, Medium: 32, Large: 64, Huge: 96, Gargantuan: 128 };
const SITE = 'The World Book';

async function load() {
  const [cr, art, desc, doubles] = await Promise.all([
    fetch('data/creatures.json').then(r => r.json()),
    fetch('data/art.json').then(r => r.json()),
    fetch('data/descriptions.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
    fetch('data/doubles.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
    T.loadThemes(),
  ]);
  // Some creatures are in both versions of the rules under two names. Only the newer one is listed; the older page still opens.
  const bySlug = Object.fromEntries(cr.creatures.map(c => [c.slug, c])), was = {};
  for (const [old, now] of Object.entries(doubles)) if (bySlug[old] && bySlug[now]) { (was[now] ||= []).push(bySlug[old].name); if (art[old]) art[now] ||= art[old]; }
  const list = cr.creatures.filter(c => !bySlug[doubles[c.slug]]);
  for (const a of Object.values(art)) if (a.same) { a.same = a.same.filter(s => !doubles[s]); if (!a.same.length) delete a.same; }
  DB = { list, bySlug, art, desc, doubles, was }; lend(DB);
}

// ---------------------------------------------------------------- routing
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = h.split('?');
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), params: new URLSearchParams(query) };
}
export function linkTo(slug) { return `${location.origin}${location.pathname}#/m/${slug}`; }

async function route() {
  if (!DB) {
    view.innerHTML = '<p class="loading">Opening the book…</p>';
    try { await load(); } catch (e) { view.innerHTML = `<p class="error">Could not load the book data: ${esc(e.message)}</p>`; return; }
  }
  const at = location.hash; await dmMonsters(DB); if (location.hash !== at) return;
  if (/^#\/(monsters|npcs(?!\/)|m\/)/.test(at)) cloud.fresh(20000).then(async diff => { if (diff && await dmMonsters(DB) && location.hash === at) route(); });      // the DM may have switched Spoilers on or off
  const { parts, params } = parseHash();
  const [a, b, c] = parts;
  document.querySelectorAll('.nav a').forEach(el => el.classList.toggle('active',
    el.dataset.nav === a || (a === 'm' && el.dataset.nav === (DB.bySlug[b]?.npc ? 'npcs' : 'monsters'))));
  for (const n of ['story', 'mine']) $(`[data-nav=${n}]`)?.toggleAttribute('hidden', !signedIn()); // ?. because a browser can hold an older index.html for a while
  if (a === 'library') $('[data-nav=spells]')?.classList.add('active');
  if (a === 'themes') $('[data-nav=settings]')?.classList.add('active');
  window.scrollTo(0, 0);
  if (!a) return home();
  if (a === 'npcs' && b === 'in' && c) return peopleRoute(parts.slice(2), params, { view, setTitle, DB, thumb });
  if (a === 'monsters' || a === 'npcs') return listView(a, params);
  if (a === 'm' && DB.bySlug[b]) return c === 'print' ? printView(DB.bySlug[b]) : creatureView(DB.bySlug[b]);
  if (a === 'themes' || (a === 'settings' && b === 'themes')) return themesView();      // #/themes is the older address
  if (a === 'settings') return settingsView();
  if (a === 'players') return playersRoute(parts.slice(1), { view, setTitle, thumb, DB });
  if (a === 'spells') return spellsRoute(parts.slice(1), params, { view, setTitle });
  if (a === 'library') return libraryRoute(parts.slice(1), params, { view, setTitle });
  if (a === 'story') return storyRoute({ view, setTitle, DB, thumb });
  if (a === 'mine') return mineRoute(parts.slice(1), { view, setTitle, DB, thumb });
  if (a === 'look') return lookRoute(params, { view, setTitle, DB });
  if (a === 'feats' || a === 'items') return browseRoute(a, params, { view, setTitle, DB });
  if (a === 'credits') return creditsView();
  notFound();
}

function setTitle(t) { document.title = t ? `${t} · ${SITE}` : SITE; }
function notFound() {
  setTitle('Not found');
  view.innerHTML = `<section class="page"><h1>Page not found</h1><p>That page isn't in the book. <a href="#/monsters">Browse monsters</a> or <a href="#/">go to the cover</a>.</p></section>`;
}

const pal = (theme = T.defaultTheme()) => palette(theme, T.outline());
function thumb(slug, box = 56) {
  const a = DB.art[slug];
  if (!a) return '<div class="thumb empty" title="No mini art yet">?</div>';
  const cv = document.createElement('canvas');
  drawFlat(cv, a.front, pal(), { scale: Math.max(1, Math.floor(box / Math.max(a.w, a.h))), relief: false });
  return `<img class="thumb" alt="" src="${cv.toDataURL()}">`;
}
function crNum(c) { return c.cr ?? 0; }

// ---------------------------------------------------------------- home
function home() {
  setTitle('');
  const me = signedIn(), tile = (to, name, line, wide) => `<a class="tile${wide ? ` ${wide === true ? 'wide' : wide}` : ''}" href="${to}"><strong>${name}</strong><span>${line}</span></a>`;
  const withArt = DB.list.filter(c => !c.own && DB.art[c.slug]).length, of = families(DB), countOf = test => entries(DB, everyone(DB).filter(test), of).reduce((n, e) => n + e.kinds.length, 0);
  view.innerHTML = `<section class="page cover">
    <h1 class="cover-title">The World Book</h1>
    <p class="lede">Every creature's stat block, and a two-sided pixel standee you can print for it.</p>
    <form class="search big" id="homeSearch"><input type="search" name="q" placeholder="Look up a monster, a rule, a condition…" aria-label="Look up" autofocus><button>Look up</button></form>
    <div class="tiles front">
      ${tile('#/monsters', 'Monsters', `${countOf(c => !c.npc)} creatures`)}
      ${tile('#/npcs', 'NPCs', `${countOf(c => c.npc)} people`)}
      ${tile('#/spells', 'Spells', 'by level, class and school')}
      ${tile('#/feats', 'Feats', 'what they give and need')}
      ${tile('#/players', 'Players', me ? 'every character, their sheets, and making new ones' : 'make a character, or sign in with your code', 'wide mid')}
      ${tile('#/items', 'Items', 'gear, weapons and magic items')}
      ${tile('#/mine/notes', 'Notes', me ? 'your own pages' : 'sign in to keep some')}
      ${me ? tile('#/story', 'Story', 'the map, boards and journal') + tile('#/mine', 'Bookmarks', 'what you saved for later') : ''}
      ${tile('#/look', 'Look up', 'rules, conditions, everything', !me)}
      ${tile('#/settings', 'Settings', 'themes, hints and mini sizes', !me)}
      ${me ? tile('#/players/legends', 'Hall of Legends', 'the heroes who came before', 'hall') : ''}
    </div>
    <p class="note">${withArt} of ${DB.list.filter(c => !c.own).length} creatures have mini art so far.</p>
    <h2>How the minis print</h2>
    <div class="howto">
      <div class="layers-diagram" aria-hidden="true">${LAYERS.slice().reverse().map(L => `<div class="ly ly-${L.key}" style="--h:${(L.z1 - L.z0) * 14}px"><span>${L.name} ${L.z0}–${L.z1} mm</span></div>`).join('')}</div>
      <ul>
        <li>32 pixels = 1 inch, so every pixel is ${PIXEL_MM.toFixed(2)} mm on every mini.</li>
        <li>Each half prints face up: the outline colour first (2 mm, the whole silhouette plus the pole), then dark, mid and light at 1 mm each. Light stands highest, black detail sits lowest.</li>
        <li>Four filaments, three colour swaps, no overhangs. The front and back halves glue flat-to-flat into a 10 mm standee.</li>
        <li>The mini stands on a ${BAR} mm black bar as wide as the model. The ${POLE.w} × ${POLE.d} × ${POLE.h} mm pole hangs from its dead centre, so every mini's pole lines up.</li>
      </ul>
    </div>
  </section>`;
  $('#homeSearch').addEventListener('submit', e => {
    e.preventDefault();
    location.hash = `#/look?q=${encodeURIComponent(new FormData(e.target).get('q'))}`;
  });
}

// ---------------------------------------------------------------- lists
const openKinds = new Set();      // the entries whose versions are open, also after coming back from a page
function listView(kind, params) {
  const npc = kind === 'npcs';
  setTitle(npc ? 'NPCs' : 'Monsters');
  const all = params.get('all') === '1';      // search from the cover looks in both books
  const pool = everyone(DB).filter(c => all || c.npc === npc), of = families(DB);
  const cats = entries(DB, pool, of).filter(e => e.kinds.length > 1).sort((x, y) => x.title.localeCompare(y.title));
  const types = [...new Map(pool.map(c => [c.type.toLowerCase(), c.type])).values()].sort();
  const crs = [...new Map(pool.map(c => [crNum(c), c.crLabel])).entries()].sort((x, y) => x[0] - y[0]), from = options(pool, DB.uses); let everything = false;
  view.innerHTML = `<section class="page">
    <h1>${all ? 'Search' : npc ? 'NPCs' : 'Monsters'}</h1>
    ${npc && !all ? '<div id="npTabs"></div>' : ''}
    <form class="filters" id="filters" autocomplete="off">
      <input type="search" name="q" placeholder="Name or type…" aria-label="Search">
      <select name="type" aria-label="Type"><option value="">Any type</option>${types.map(t => `<option>${esc(t)}</option>`).join('')}</select>
      <select name="size" aria-label="Size"><option value="">Any size</option>${SIZES.map(s => `<option>${s}</option>`).join('')}</select>
      <label class="cr">CR <select name="crmin" aria-label="Minimum CR"><option value="">min</option>${crs.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select>
        to <select name="crmax" aria-label="Maximum CR"><option value="">max</option>${crs.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></label>
      ${cats.length ? `<select name="group" aria-label="Category"><option value="">Any category</option><option value="*">All categories</option>${cats.map(e => `<option value="${esc(e.title)}">${esc(e.title)} (${e.kinds.length})</option>`).join('')}</select>` : ''}
      <select name="sort" aria-label="Sort"><option value="name">A–Z</option><option value="cr">By CR</option><option value="size">By size</option></select>
      ${from ? `<select name="book" aria-label="Where it’s from">${from}</select>` : ''}
      <label class="check"><input type="checkbox" name="art" value="1"> Has a mini</label>
      ${signedIn() ? '<label class="check"><input type="checkbox" name="mine" value="1"> My bookmarks</label>' : ''}
      ${all ? '<input type="hidden" name="all" value="1">' : ''}
    </form>
    ${all ? '' : switches(pool)}
    ${!all && !npc && cloud.who()?.me.role === 'dm' && bosses(DB.list).length ? `<div class="spoil"><label class="check"><input type="checkbox" id="spoil" ${spoilersOn() ? 'checked' : ''}> <b>Spoilers</b></label> <span id="spoilSays" role="status"></span></div>` : ''}
    <nav class="az" id="az"></nav>
    <p class="count" id="count"></p>
    <ul class="clist" id="results"></ul>
  </section>`;
  if (npc && !all) npcTabs($('#npTabs'), { DB, thumb });
  const form = $('#filters');
  for (const [k, v] of params) if (form.elements[k]) {
    const el = form.elements[k];
    if (el.type === 'checkbox') el.checked = v === '1'; else el.value = v;
  }
  const render = () => {
    const f = new FormData(form);
    const q = (f.get('q') || '').trim().toLowerCase();
    const crmin = f.get('crmin') === '' ? -1 : +f.get('crmin'), crmax = f.get('crmax') === '' ? 1e9 : +f.get('crmax');
    const mine = f.get('mine') && marked('creature');
    const choice = f.get('book') || '', gone = off();
    const group = f.get('group') || '', inside = group && new Set((group === '*' ? cats : cats.filter(e => e.title === group)).map(e => e.key));
    let rows = pool.filter(c => (!mine || mine.has(c.slug)) && (!inside || inside.has(of.get(c.slug))) &&
      (!q || c.name.toLowerCase().includes(q) || of.label.get(of.get(c.slug))?.toLowerCase().includes(q) || DB.was[c.slug]?.some(n => n.toLowerCase().includes(q)) || c.type.toLowerCase().includes(q) || (c.subtype || '').toLowerCase().includes(q)) &&
      (!f.get('type') || c.type.toLowerCase() === f.get('type').toLowerCase()) && (!f.get('size') || c.size === f.get('size')) &&
      crNum(c) >= crmin && crNum(c) <= crmax && (!f.get('art') || DB.art[c.slug]) && fits(c, choice, DB.uses, gone, true));
    const found = rows.length; rows = rows.filter(c => fits(c, choice, DB.uses, gone, everything || all));
    const sort = f.get('sort');
    rows.sort((x, y) => sort === 'cr' ? crNum(x) - crNum(y) || x.name.localeCompare(y.name)
      : sort === 'size' ? SIZES.indexOf(x.size) - SIZES.indexOf(y.size) || x.name.localeCompare(y.name)
        : x.name.localeCompare(y.name));
    // keep the filters in the address so Back returns here
    const qs = new URLSearchParams([...f].filter(([, v]) => v !== '' && v !== 'name'));
    history.replaceState(null, '', `#/${kind}${qs.toString() ? '?' + qs : ''}`);
    const list = entries(DB, rows, of), kinds = list.reduce((n, e) => n + e.kinds.length, 0), blocks = list.reduce((n, e) => n + e.list.length, 0); if (sort === 'name') list.sort((x, y) => x.title.localeCompare(y.title));
    $('#count').innerHTML = `${kinds} ${kinds === 1 ? 'creature' : 'creatures'}${blocks > kinds ? `, ${blocks} with every version` : ''}${found > rows.length ? `, and ${found - rows.length} in books you switched off. <button type="button" class="linklike" data-everything>Show them too</button>` : ''}`;
    let lastLetter = '';
    const meta = c => `${esc(c.size)} ${esc(c.type)}${DB.art[c.slug]?.big ? ' · <span class="shared" title="A smaller creature’s body made bigger, until this one has its own art">stand-in mini</span>' : DB.art[c.slug]?.same || DB.art[c.slug]?.lent ? ' · <span class="shared" title="Prints the same mini as another creature">shared mini</span>' : ''}`, from = c => (c.own ? ` · ${esc(c.twin ? c.book : bookOf(c))}${c.page ? `, p. ${c.page}` : ''}` : '');
    const line = (x, name, year) => `<li><a class="kl" href="#/m/${x.slug}"><span class="kn">${name}${year ? ` <b class="yr">${year}</b>` : ''}</span><span class="ccr">CR ${esc(x.crLabel)}</span><span class="cmeta">${meta(x)}${from(x)}</span></a></li>`;
    const versions = k => { const x = k.list[0], crs = [...new Set(k.list.map(v => v.crLabel))]; return `<li class="kl"><span class="kn" id="v-${esc(x.slug)}">${esc(k.title)}</span><span class="ccr">CR ${esc(crs.join(' or '))}</span><span class="cmeta">${meta(x)}</span><span class="vers" role="group" aria-labelledby="v-${esc(x.slug)}">${k.list.map(v => `<a href="#/m/${v.slug}">${esc(versionName(v, k, bookOf))}</a>`).join('')}</span></li>`; };
    $('#results').innerHTML = list.map(e => {
      const c = e.list[0], many = e.list.length > 1, letter = e.title[0].toUpperCase(), anchor = sort === 'name' && letter !== lastLetter ? ` id="az-${letter}"` : ''; lastLetter = letter;
      const tag = c.npc && all ? ' <small class="tag">NPC</small>' : '';
      if (!many) return `<li${anchor}><a href="#/m/${c.slug}" class="crow">${thumb(c.slug)}<span class="cname">${esc(e.title)}${tag}</span>
        <span class="cmeta">${meta(c)}${from(c)}</span><span class="ccr">CR ${esc(c.crLabel)}</span></a></li>`;
      const by = [...e.list].sort((x, y) => crNum(x) - crNum(y)), lo = by[0].crLabel, hi = by.at(-1).crLabel, key = e.key, cat = e.kinds.length > 1, one = l => (new Set(l).size === 1 ? l[0] : ''), size = one(e.list.map(x => x.size)), type = one(e.list.map(x => x.type.toLowerCase())) && c.type, open = openKinds.has(key) || (list.length === 1 && !!group), pic = e.list.find(x => DB.art[x.slug]) || c;
      return `<li${anchor}><button type="button" class="crow" data-kinds="${esc(key)}" aria-expanded="${open}" aria-controls="k-${esc(key)}">${thumb(pic.slug)}<span class="cname">${esc(e.title)}${tag}</span>
        <span class="cmeta">${esc(cat ? [size, type].filter(Boolean).join(' ').replace(/^./, x => x.toUpperCase()) : `${c.size} ${c.type}`)}${cat && !size && !type ? '' : ' · '}${cat ? `${e.kinds.length} kinds` : `${e.list.length} versions`}</span><span class="ccr">CR ${esc(lo)}${hi === lo ? '' : ` to ${esc(hi)}`}</span></button>
        <ul class="ckinds" id="k-${esc(key)}"${open ? '' : ' hidden'}>${cat ? e.kinds.map(k => (k.list.length > 1 ? versions(k) : line(k.list[0], esc(called(k.list[0])), yearOf(k.list[0])))).join('') : e.list.map(x => line(x, esc(versionName(x, e.kinds[0], bookOf)), '')).join('')}</ul></li>`;
    }).join('') || `<li class="none">${mine && !marked('creature').size ? 'No creatures are bookmarked yet. Click the ribbon on a stat block to add one.' : 'Nothing matches. Try fewer filters.'}</li>`;
    const letters = new Set(list.map(e => e.title[0].toUpperCase()));
    $('#az').innerHTML = sort === 'name' ? [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(L => letters.has(L)
      ? `<a href="#" data-l="${L}">${L}</a>` : `<span>${L}</span>`).join('') : '';
  };
  form.addEventListener('input', render);
  $('#results').addEventListener('click', e => {
    const b = e.target.closest('[data-kinds]'); if (!b) return; const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', open); b.nextElementSibling.hidden = !open; if (open) openKinds.add(b.dataset.kinds); else openKinds.delete(b.dataset.kinds);
  });
  form.addEventListener('submit', e => e.preventDefault());
  $('#count').addEventListener('click', e => { if (e.target.closest('[data-everything]')) { everything = true; render(); } });
  const books = $('.books'); books?.addEventListener('click', e => { const b = e.target.closest('[data-books]'); if (!b) return; for (const x of books.querySelectorAll('[data-book]')) x.checked = b.dataset.books === 'on'; books.dispatchEvent(new Event('change')); });
  books?.addEventListener('change', () => {
    const gone = off(); for (const x of books.querySelectorAll('[data-book]')) if (x.checked) gone.delete(x.dataset.book); else gone.add(x.dataset.book);
    setOff(gone); everything = false; const n = [...books.querySelectorAll('[data-book]')].filter(x => !x.checked).length; books.querySelector('summary span').textContent = n ? `(${n} off)` : '(all on)'; render();
  });
  const spoil = $('#spoil'), says = t => { $('#spoilSays').textContent = t || (spoil.checked ? `On: your players can read the stat blocks of ${bosses(DB.list).length} bosses from the campaign books.` : `Off: players don’t get the ${bosses(DB.list).length} bosses from the campaign books. Only you see them.`); };
  if (spoil) says();
  spoil?.addEventListener('change', async () => { const on = spoil.checked; spoil.disabled = true; says('Saving…'); let bad = ''; try { await setSpoilers(on, DB); } catch (e) { spoil.checked = !on; bad = `That didn’t work: ${e.message}. Nothing changed.`; } spoil.disabled = false; says(bad); });
  $('#az').addEventListener('click', e => {
    const L = e.target.dataset?.l; if (!L) return;
    e.preventDefault();
    document.getElementById('az-' + L)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  render();
}

// ---------------------------------------------------------------- creature page
function creatureView(c) {
  setTitle(c.name);
  const book = c.npc ? 'npcs' : 'monsters';
  const sib = DB.list.filter(x => x.npc === c.npc).sort((x, y) => x.name.localeCompare(y.name));
  const i = sib.indexOf(c), prev = sib[i - 1], next = i < 0 ? null : sib[i + 1];
  const a = DB.art[c.slug];
  view.innerHTML = `<section class="page creature-page">
    <nav class="crumbs"><a href="#/${book}">${c.npc ? 'NPCs' : 'Monsters'}</a> › ${esc(c.name)} ${ribbon('creature', c.slug, c.name)}</nav>
    ${DB.bySlug[DB.doubles[c.slug]] ? `<p class="note">This is the 2014 version. The book now uses <a href="#/m/${DB.doubles[c.slug]}">${esc(DB.bySlug[DB.doubles[c.slug]].name)}</a>.</p>` : ''}
    ${DB.bySlug[c.twin] ? `<p class="note">This is the version of 2014. There’s a <a href="#/m/${c.twin}">newer one from 2024</a>.</p>` : DB.bySlug[c.old] ? `<p class="note">Your book has the <a href="#/m/${c.old}">version of 2014</a> of this one.</p>` : ''}
    <div class="creature">
      <div class="col-sb">${statBlock(c)}</div>
      <aside class="col-mini">${a ? miniCard(c, a) : noArtCard(c)}</aside>
    </div>
    <nav class="pager">${prev ? `<a href="#/m/${prev.slug}">‹ ${esc(prev.name)}</a>` : '<span></span>'}${next ? `<a href="#/m/${next.slug}">${esc(next.name)} ›</a>` : '<span></span>'}</nav>
  </section>`;
  if (a) drawFlat($('#front'), a.front, pal(), { scale: flatScale(a, 260) });
  $('#copyLink')?.addEventListener('click', () => copy(linkTo(c.slug), $('#copyLink')));
  $('#copyPrompt')?.addEventListener('click', () => copy($('#prompt').textContent, $('#copyPrompt')));
  $('#copyRedraw')?.addEventListener('click', () => copy($('#redrawPrompt').textContent, $('#copyRedraw')));
}
function flatScale(a, target) { return Math.max(2, Math.floor(target / Math.max(a.w, a.h))); }
function isoScale(a, target) { return Math.max(1.5, Math.min(9, target / (Math.max(a.w, a.h) * PIXEL_MM + BAR + POLE.h))); }

function miniCard(c, a) {
  const s = sizeMM(a), size = DB.bySlug[c.slug].size;
  return `<div class="card mini-card">
    <h2>Mini</h2>
    <div class="iso-wrap flat"><canvas id="front" aria-label="Front of the ${esc(c.name)} mini"></canvas></div>
    <p class="dims">${BASE_IN[size]}" base · ${s.w.toFixed(1)} × ${s.h.toFixed(1)} mm · ${s.d} mm thick<br><small>${a.w} × ${a.h} px, theme “${esc(T.defaultTheme().name)}”</small></p>
    <a class="btn primary" href="#/m/${c.slug}/print">Print this mini</a>
    ${sameNote(a)}
    ${a.upscaled ? redrawBlock(c, a) : ''}
    <p class="src">Art: ${a.source?.url ? `<a href="${esc(a.source.url)}" target="_blank" rel="noopener">${esc(a.source.credit || a.source.kind)}</a>` : esc(a.source?.credit || a.source?.kind || 'unknown')}</p>
    ${nfcBlock(c)}
  </div>`;
}
function sameNote(a) {
  if (a.big) return `<p class="same"><strong>Stand-in for now:</strong> the <a href="#/m/${a.lent}">${esc(DB.bySlug[a.lent]?.name || a.lent)}</a> made ${a.big} times as big. This one will get more detailed art of its own.</p>`;
  if (a.lent) return `<p class="same"><strong>Same body as</strong> <a href="#/m/${a.lent}">${esc(DB.bySlug[a.lent]?.name || a.lent)}</a>. Print it in another theme to tell them apart.</p>`;
  if (!a.same?.length) return '';
  return `<p class="same"><strong>Same mini as</strong> ${a.same.map(s => `<a href="#/m/${s}">${esc(DB.bySlug[s]?.name || s)}</a>`).join(', ')}. They print identically, so one mini can stand in for all of them.</p>`;
}
function redrawBlock(c, a) {
  return `<details class="redraw"><summary>Redraw at full detail</summary>
    <p>This mini is a 32 px Dungeon Crawl tile enlarged ${a.upscaled}×, so its pixels are chunky. Give ChatGPT the original tile and this prompt to redraw it at the full ${GEN_WIDTH[c.size]} px.</p>
    <a class="btn small" href="ref/${c.slug}.png" download="${c.slug}-reference.png">Download the original tile</a>
    <pre id="redrawPrompt">${esc(artPrompt(c, { redraw: true }))}</pre>
    <button class="btn small" id="copyRedraw" type="button">Copy prompt</button></details>`;
}
function nfcBlock(c) {
  return `<details class="nfc"><summary>NFC tag link</summary>
    <p>Write this address to the tag in this mini's base; tapping it opens this page.</p>
    <code class="url">${esc(linkTo(c.slug))}</code>
    <button class="btn small" id="copyLink" type="button">Copy link</button></details>`;
}

function noArtCard(c) {
  const later = c.own && c.mini?.find(s => DB.bySlug[s]);
  if (c.own) return `<div class="card mini-card noart"><h2>Mini</h2><p>${later ? `This one will use the body of the <a href="#/m/${later}">${esc(DB.bySlug[later].name)}</a> as soon as that mini is approved.` : 'Nothing like it has been drawn yet, so there’s no mini for it.'}</p></div>`;
  return `<div class="card mini-card noart">
    <h2>Mini</h2>
    <div class="placeholder" aria-hidden="true">?</div>
    <p><strong>No mini art yet.</strong> Make some with ChatGPT using the prompt below, then give the image to Claude with the world-book skill to turn it into a mini.</p>
    <details><summary>Art prompt for ${esc(c.name)}</summary><pre id="prompt">${esc(artPrompt(c))}</pre>
    <button class="btn small" id="copyPrompt" type="button">Copy prompt</button></details>
    ${nfcBlock(c)}
  </div>`;
}

// keep in step with size_rule() / art_rules() / art_prompt() in wb.py
function sizeRule(size) {
  const w = GEN_WIDTH[size] || 32, h = GEN_HEIGHT[size] || 32;
  if (h < w) return `About ${h} pixels tall and at most ${w} pixels wide (a human-sized creature is 32 pixels tall; this ${size.toLowerCase()} one is smaller)`;
  return `At most ${w} pixels wide and ${h} pixels tall`;
}
function artRules(size) {
  return `- ${sizeRule(size)}, every art pixel a crisp square block of the same size. No anti-aliasing, no dithering, no gradients, no blur, no texture noise.
- Exactly 4 flat colours: pure black (#000000) plus 3 others (one light, one mid-tone, one dark, the dark one still clearly lighter than black). Bright, clearly lit colours: the light and mid tones cover most of the body so its face and features read at a glance (a creature that is black in the stories gets dark grey, not black). A 1-pixel black outline goes around the whole silhouette; inside, black is only for small details like eyes, mouths and inner lines, never for large areas.
- Every part (weapons, horns, tail, wings, effects) must touch the body. No floating pieces and nothing that touches only at a single corner pixel. Thin things like staffs and spears 2 pixels wide.
- Background: solid flat pure magenta (#FF00FF), with no magenta tint on the creature. No drop shadow, ground line, black bar, base or platform under the creature (the stand is added later), no text, no frame.`;
}
// Keep in step with art_prompt() in .claude/skills/world-book/scripts/wb.py.
export function artPrompt(c, { redraw = false, desc = DB?.desc?.[c.slug] } = {}) {
  const w = GEN_WIDTH[c.size] || 32;
  const n = c.name.toLowerCase(), an = /^[aeiou]/.test(n) ? 'an' : 'a';
  const looks = desc ? `- What it looks like: ${desc}\n` : '';
  if (redraw) return `The attached image is a small 32x32 pixel-art tile of ${an} ${n} from the open-source roguelike Dungeon Crawl Stone Soup (public domain, CC0), shown enlarged. Redraw this same creature as pixel art for a tabletop miniature standee, ${w} pixels wide: keep its design, pose, proportions and colour scheme (leave out the tile's drop shadow), but use the extra resolution to add real detail (faces, hands, armour, texture) instead of just enlarging the pixels. Keep the Dungeon Crawl tile style: chunky hand-placed pixels, bold black outlines, simple shading lit from the top left.
${looks}${artRules(c.size)}`;
  return `Pixel art sprite of ${an} ${n} (${c.size.toLowerCase()} ${c.type}) from classic fantasy tabletop RPGs, for a tabletop miniature standee.
${looks}- Art style: like the monster tiles of the open-source roguelike Dungeon Crawl Stone Soup. Chunky hand-placed pixels, bold black outlines, a strong readable silhouette and simple shading lit from the top left. Make an original design in that style; don't copy an existing tile.
- Full body, front view (the slight top-down roguelike angle is fine), centred, with empty space around it.
${artRules(c.size)}`;
}

async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); flash(btn, 'Copied'); }
  catch { flash(btn, 'Select and copy it by hand'); }
}
function flash(btn, msg) { const t = btn.textContent; btn.textContent = msg; setTimeout(() => (btn.textContent = t), 1600); }

// ---------------------------------------------------------------- print page
function printView(c) {
  const a = DB.art[c.slug];
  setTitle(`Print ${c.name}`);
  if (!a) { creatureView(c); return; }
  let theme = T.defaultTheme(), copies = 1;
  const s = sizeMM(a);
  view.innerHTML = `<section class="page print-page">
    <nav class="crumbs"><a href="#/${c.npc ? 'npcs' : 'monsters'}">${c.npc ? 'NPCs' : 'Monsters'}</a> › <a href="#/m/${c.slug}">${esc(c.name)}</a> › Print</nav>
    <h1>Print ${esc(c.name)}</h1>
    <div class="print-grid">
      <div class="card">
        <h2>1. Pick a theme</h2>
        <div class="chips" id="chips"></div>
        <p class="hint">Outline colour: <span class="sw" style="background:${T.outline()}"></span> ${esc(T.outline())} · <a href="#/settings">change</a> · <a href="#/settings/themes">edit themes</a></p>
        <h2>2. How many?</h2>
        <label class="copies">Copies on one plate <input type="number" id="copies" min="1" max="24" value="1"></label>
        <p class="hint" id="fit"></p>
        <h2>3. Download</h2>
        <button class="btn primary" id="dl3mf" type="button">Download 3MF (Bambu Studio / Orca)</button>
        <button class="btn" id="dlstl" type="button">STLs for other slicers (.zip)</button>
        <p class="status" id="status" role="status"></p>
      </div>
      <div class="card preview">
        <div class="iso-wrap"><canvas id="iso"></canvas></div>
        <div class="flats"><figure><canvas id="front"></canvas><figcaption>Front</figcaption></figure>
          <figure><canvas id="back"></canvas><figcaption>Back${a.back ? '' : ' (mirror)'}</figcaption></figure></div>
      </div>
      <div class="card">
        <h2>AMS slots</h2>
        <table class="slots" id="slots"></table>
        <p class="dims">${s.w.toFixed(1)} × ${s.h.toFixed(1)} mm, ${s.d} mm thick when glued · ${BASE_IN[c.size]}" base</p>
        ${sameNote(a)}
        <h2>Printing</h2>
        <ol class="steps">
          <li>Open the 3MF. The front and back halves are on the plate with every colour already set to slots 1–4.</li>
          <li>Load the filaments into those slots (or change them in the slicer; the colours here are for planning).</li>
          <li>Print face up. The colour changes happen at 2, 3 and 4 mm: three swaps for any number of copies.</li>
          <li>Glue the two flat backs together, lining up the pole. The pole (${POLE.w} × ${POLE.d} × ${POLE.h} mm) goes into your base.</li>
        </ol>
      </div>
    </div>
  </section>`;
  const back = backGrid(a);
  const update = () => {
    const p = pal(theme);
    drawIso($('#iso'), a, p, { pxPerMM: isoScale(a, 340) });
    const sc = Math.max(2, Math.floor(160 / Math.max(a.w, a.h)));
    drawFlat($('#front'), a.front, p, { scale: sc });
    drawFlat($('#back'), back, p, { scale: sc });
    $('#chips').innerHTML = T.themes().map(t => `<button type="button" class="chip${t.name === theme.name ? ' on' : ''}" data-t="${esc(t.name)}">
      ${palette(t, T.outline()) && ['D', 'M', 'L'].map(k => `<span class="sw" style="background:${palette(t, T.outline())[k]}"></span>`).join('')} ${esc(t.name)}</button>`).join('');
    const grams = filament(a, back, copies);
    $('#slots').innerHTML = `<tr><th>Slot</th><th>Colour</th><th>Layer</th><th>Approx.</th></tr>` + LAYERS.map((L, k) =>
      `<tr><td>${k + 1}</td><td><span class="sw" style="background:${p[L.key]}"></span> ${L.name} <code>${p[L.key]}</code></td><td>${L.z0}–${L.z1} mm</td><td>${grams[k].toFixed(1)} g</td></tr>`).join('');
  };
  $('#chips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    theme = T.findTheme(b.dataset.t); update();
  });
  $('#copies').addEventListener('input', e => {
    copies = Math.max(1, Math.min(24, +e.target.value || 1)); update(); checkFit();
  });
  const checkFit = async () => {
    const { buildPlate } = await import('./threemf.js');
    const pl = buildPlate(a, c.name, copies);
    $('#fit').textContent = pl.fits ? `Fits on the 256 mm plate (${pl.totalW.toFixed(0)} × ${pl.totalH.toFixed(0)} mm).`
      : `Too big for one plate (${pl.totalW.toFixed(0)} × ${pl.totalH.toFixed(0)} mm). Use fewer copies.`;
  };
  $('#dl3mf').addEventListener('click', () => exportFile('3mf'));
  $('#dlstl').addEventListener('click', () => exportFile('stl'));
  async function exportFile(kind) {
    const st = $('#status');
    st.textContent = 'Building…';
    try {
      const X = await import('./threemf.js');
      const base = `${c.slug}-${theme.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}${copies > 1 ? '-x' + copies : ''}`;
      if (kind === '3mf') {
        const { bytes } = await X.make3MF(a, c.name, copies);
        T.download(new Blob([bytes], { type: 'model/3mf' }), base + '.3mf');
      } else {
        T.download(new Blob([await X.makeSTLZip(a, c.slug, c.name)], { type: 'application/zip' }), c.slug + '-stl.zip');
      }
      st.textContent = 'Downloaded.';
    } catch (e) { st.textContent = 'Something went wrong: ' + e.message; console.error(e); }
  }
  update(); checkFit();
}

// grams of filament per slot: (pixels in that layer x pixel area x thickness) + pole, both halves
function filament(a, back, copies) {
  const P2 = PIXEL_MM * PIXEL_MM, PLA = 1.24 / 1000;
  return LAYERS.map((L, k) => {
    let px = 0;
    for (const rows of [a.front, back]) for (const r of rows) for (const ch of r) if (ch !== '.' && RANK[ch] >= k) px++;
    const pole = k === 0 ? 2 * (POLE.w * POLE.h + a.w * PIXEL_MM * BAR) * 2 : 0;
    return (px * P2 * (L.z1 - L.z0) + pole) * PLA * copies;
  });
}

// ---------------------------------------------------------------- themes
function themesView() {
  setTitle('Themes');
  const samples = DB.list.filter(c => DB.art[c.slug]);
  let sample = DB.art.orc ? 'orc' : samples[0].slug;
  let editing = null;   // { theme, oldName }
  view.innerHTML = `<section class="page">
    ${settingsTabs('themes')}
    <p class="lede small">A theme is three colours: dark, mid and light. Whichever order you pick them in, the darkest goes on the dark pixels and the lightest on the light ones. The outline colour is shared by every theme and is on the <a href="#/settings">General</a> tab.</p>
    <div class="toolbar">
      <button class="btn primary" id="newTheme" type="button">New theme</button>
      <button class="btn" id="saveFile" type="button">Save themes to file</button>
      <label class="btn">Load themes file <input type="file" id="loadFile" accept=".json,application/json" hidden></label>
      <label class="sample">Preview on <select id="sample">${samples.map(c => `<option value="${c.slug}"${c.slug === sample ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    </div>
    <p class="status" id="status" role="status"></p>
    <div id="editor"></div>
    <div class="theme-grid" id="grid"></div>
    <p class="hint">Themes are kept in this browser. Save them to a file to back them up or move them to another device, and load that file whenever you need it. <button class="linklike" id="reset" type="button">Reset to the built-in themes</button></p>
  </section>`;
  const grid = $('#grid'), status = $('#status');
  const say = m => { status.textContent = m; };
  const drawGrid = () => {
    grid.innerHTML = T.themes().map((t, i) => {
      const isDef = t.name === T.defaultTheme().name;
      return `<div class="card theme-card"><canvas data-i="${i}"></canvas><div class="tname">${esc(t.name)}${isDef ? ' <small class="tag">default</small>' : ''}</div>
      <div class="sws">${['D', 'M', 'L'].map(k => `<span class="sw big" style="background:${palette(t, T.outline())[k]}"></span>`).join('')}</div>
      <div class="tactions"><button class="linklike" data-act="edit" data-i="${i}">Edit</button><button class="linklike" data-act="dup" data-i="${i}">Duplicate</button>
      ${isDef ? '' : `<button class="linklike" data-act="def" data-i="${i}">Make default</button>`}<button class="linklike danger" data-act="del" data-i="${i}">Delete</button></div></div>`;
    }).join('');
    grid.querySelectorAll('canvas').forEach(cv => {
      const a = DB.art[sample];
      drawFlat(cv, a.front, palette(T.themes()[+cv.dataset.i], T.outline()), { scale: Math.max(2, Math.floor(96 / Math.max(a.w, a.h))) });
    });
  };
  const drawEditor = () => {
    const ed = $('#editor');
    if (!editing) { ed.innerHTML = ''; return; }
    const t = editing.theme;
    ed.innerHTML = `<div class="card editor"><h2>${editing.oldName ? 'Edit theme' : 'New theme'}</h2>
      <div class="ed-grid"><div>
        <label>Name <input id="tName" value="${esc(t.name)}" maxlength="40"></label>
        ${t.colors.map((col, i) => `<label class="colrow">Colour ${i + 1} <input type="color" data-c="${i}" value="${col}"><input class="hex" data-h="${i}" value="${col}" maxlength="7" aria-label="Colour ${i + 1} hex"></label>`).join('')}
        <p class="hint">Tip: pick colours that are clearly apart in lightness so the layers read from across the table.</p>
        <button class="btn primary" id="tSave" type="button">Save theme</button> <button class="btn" id="tCancel" type="button">Cancel</button>
      </div><div class="ed-prev"><canvas id="edFlat"></canvas></div></div></div>`;
    const redraw = () => { const a = DB.art[sample]; drawFlat($('#edFlat'), a.front, palette(t, T.outline()), { scale: flatScale(a, 220) }); };
    ed.addEventListener('input', e => {
      const i = e.target.dataset.c ?? e.target.dataset.h;
      if (i === undefined) return;
      const v = e.target.value;
      if (!/^#[0-9a-f]{6}$/i.test(v)) return;
      t.colors[+i] = v.toLowerCase();
      ed.querySelector(`[data-c="${i}"]`).value = v; ed.querySelector(`[data-h="${i}"]`).value = v;
      redraw();
    });
    $('#tSave').onclick = () => {
      const name = $('#tName').value.trim();
      if (!name) return say('Give the theme a name.');
      if (name !== editing.oldName && T.findTheme(name)) return say(`There's already a theme called “${name}”.`);
      T.upsertTheme({ name, colors: [...t.colors] }, editing.oldName);
      editing = null; drawEditor(); drawGrid(); say(`Saved “${name}”. Save themes to file to keep a copy.`);
    };
    $('#tCancel').onclick = () => { editing = null; drawEditor(); };
    redraw();
    ed.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  grid.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const t = T.themes()[+b.dataset.i];
    if (b.dataset.act === 'edit') { editing = { theme: { name: t.name, colors: [...t.colors] }, oldName: t.name }; drawEditor(); }
    if (b.dataset.act === 'dup') { T.upsertTheme({ name: T.uniqueName(t.name + ' copy'), colors: [...t.colors] }); drawGrid(); }
    if (b.dataset.act === 'def') { T.setDefault(t.name); drawGrid(); say(`“${t.name}” is now the default.`); }
    if (b.dataset.act === 'del') {
      if (!confirm(`Delete the theme “${t.name}”?`)) return;
      if (!T.deleteTheme(t.name)) say('Keep at least one theme.'); drawGrid();
    }
  });
  $('#newTheme').onclick = () => { editing = { theme: { name: T.uniqueName('New theme'), colors: ['#3b2a1e', '#8a6a48', '#e0c9a0'] }, oldName: null }; drawEditor(); };
  $('#saveFile').onclick = () => { T.downloadThemes(); say('Saved world-book-themes.json to your downloads.'); };
  $('#loadFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const replace = confirm('Replace your current themes with the ones in this file?\n\nOK = replace, Cancel = add them to your current themes.');
    try { const n = await T.importThemes(f, replace ? 'replace' : 'merge'); drawGrid(); say(`Loaded ${n} theme${n === 1 ? '' : 's'} from ${f.name}.`); }
    catch (err) { say('Could not load that file: ' + err.message); }
    e.target.value = '';
  };
  $('#reset').onclick = async () => {
    if (!confirm('Replace your themes (and outline colour) with the built-in set?')) return;
    await T.resetThemes(); drawGrid(); say('Back to the built-in themes.');
  };
  $('#sample').onchange = e => { sample = e.target.value; drawGrid(); if (editing) drawEditor(); };
  drawGrid();
}

// ---------------------------------------------------------------- settings
const settingsTabs = on => `<h1>Settings</h1><nav class="subtabs" aria-label="Settings">${[['', 'General'], ['themes', 'Themes']].map(([k, n]) => `<a href="#/settings${k && `/${k}`}"${k === on ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
function settingsView() {
  setTitle('Settings');
  const sample = DB.art.orc ? 'orc' : Object.keys(DB.art)[0];
  view.innerHTML = `<section class="page">
    ${settingsTabs('')}
    <div class="card">
      <h2>Outline colour</h2>
      <p class="hint">The outline filament also fills every black pixel and the pole. This is for planning what a mini will look like: you can still pick any filament in the slicer. It's saved with your themes (and in your themes file).</p>
      <div class="presets" id="presets">${OUTLINE_PRESETS.map(([n, h]) => `<button type="button" class="chip" data-h="${h}"><span class="sw" style="background:${h}"></span> ${n}</button>`).join('')}</div>
      <label class="colrow">Custom <input type="color" id="oc" value="${T.outline()}"><input class="hex" id="ohex" value="${T.outline()}" maxlength="7" aria-label="Outline hex"></label>
      <div class="ed-prev"><canvas id="sFlat"></canvas></div>
    </div>
    <div class="card">
      <h2>Character builder</h2>
      <label class="tick"><input type="checkbox" id="hintsOn" ${hints() ? 'checked' : ''}> Show hints: “good start” tags, tips and explanations</label>
      ${signedIn() ? '<p class="hint">These settings and your themes follow your code to any device where you sign in.</p>' : ''}
    </div>
    <div class="card">
      <h2>Mini specification</h2>
      <table class="spec">
        <tr><td>Scale</td><td>32 px = 1 inch (${PIXEL_MM.toFixed(4)} mm per pixel)</td></tr>
        <tr><td>Widest art</td><td>${SIZES.map(s => `${s} ${BASE_IN[s] * 32} px`).join(' · ')}</td></tr>
        <tr><td>Bases</td><td>Tiny, Small, Medium 1" · Large 2" · Huge 3" · Gargantuan 4"</td></tr>
        <tr><td>Layers per half</td><td>${LAYERS.map(L => `${L.name} ${L.z0}–${L.z1} mm`).join(' · ')}</td></tr>
        <tr><td>Glued thickness</td><td>${2 * HALF_MM} mm</td></tr>
        <tr><td>Pole</td><td>${POLE.w} mm wide × ${POLE.d} mm deep × ${POLE.h} mm tall, outline colour, hanging from the dead centre</td></tr>
        <tr><td>Stand bar</td><td>${BAR} mm tall, as wide as the model, outline colour, under the lowest pixels</td></tr>
      </table>
    </div>
  </section>`;
  const a = DB.art[sample];
  const set = h => {
    T.setOutline(h.toLowerCase()); $('#oc').value = h; $('#ohex').value = h;
    drawFlat($('#sFlat'), a.front, pal(), { scale: flatScale(a, 220) });
  };
  $('#hintsOn').onchange = e => setHints(e.target.checked);
  $('#presets').onclick = e => { const b = e.target.closest('[data-h]'); if (b) set(b.dataset.h); };
  $('#oc').oninput = e => set(e.target.value);
  $('#ohex').oninput = e => { if (/^#[0-9a-f]{6}$/i.test(e.target.value)) set(e.target.value); };
  set(T.outline());
}

function creditsView() {
  setTitle('Credits');
  const n51 = DB.list.filter(c => c.srd === '5.1').length;
  view.innerHTML = `<section class="page credits">
    <h1>Credits</h1>
    <h2>Rules text</h2>
    <p>This work includes material from the System Reference Document 5.2 (“SRD 5.2”) by Wizards of the Coast LLC, available at <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noopener">https://www.dndbeyond.com/srd</a>. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">https://creativecommons.org/licenses/by/4.0/legalcode</a>.</p>
    <p>${n51} creatures that are not in SRD 5.2 come from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC, available at <a href="https://dnd.wizards.com/resources/systems-reference-document" target="_blank" rel="noopener">https://dnd.wizards.com/resources/systems-reference-document</a>. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License, available at <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">https://creativecommons.org/licenses/by/4.0/legalcode</a>. Each stat block says which SRD it comes from.</p>
    <p>The older versions of spells in Old Arcana also come from SRD 5.1, credited above. The notes on what has changed were written for this book.</p>
    <p>Stat blocks were converted from the open <a href="https://github.com/5e-bits/5e-database" target="_blank" rel="noopener">5e-database</a> (MIT License) and reformatted for this book.</p>
    <h2>Character builder</h2>
    <p>Classes, species, feats, spells, equipment, 12 subclasses and 4 backgrounds are from SRD 5.2, credited above. The text was taken from the 5e-database and from <a href="https://github.com/open5e/open5e-api" target="_blank" rel="noopener">Open5e</a>. Short descriptions were written for this book, and older features were moved to the levels the 2024 rules use.</p>
    <p>Backgrounds marked Level Up: this work includes material taken from the A5E System Reference Document (A5ESRD) by EN Publishing and available at <a href="https://a5esrd.com" target="_blank" rel="noopener">A5ESRD.com</a>, based on Level Up: Advanced 5th Edition, available at <a href="https://www.levelup5e.com" target="_blank" rel="noopener">www.levelup5e.com</a>. The A5ESRD is licensed under the Creative Commons Attribution 4.0 International License available at <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">https://creativecommons.org/licenses/by/4.0/legalcode</a>.</p>
    <p>Subclasses and backgrounds marked Tome of Heroes, Tal'Dorei Campaign Setting or Open5e are Open Game Content, used under the Open Game License 1.0a. This site isn't affiliated with or endorsed by their publishers.</p>
    <details><summary>Open Game License 1.0a and copyright notices</summary><div class="ogl" id="ogl">Loading…</div></details>
    <h2>Look up</h2>
    <p>Conditions, magic items, poisons, weapon properties and what gear does are from SRD 5.2, credited above. The data was taken from the 5e-database and from Open5e. The short rules entries were written for this book from SRD 5.2.</p>
    <h2>Mini art</h2>
    <p>Most mini art is adapted from the <a href="https://github.com/crawl/tiles" target="_blank" rel="noopener">Dungeon Crawl Stone Soup tiles</a>, from the CC0 (public domain) release, recoloured and reduced to an outline plus three tones. Thank you to the Crawl tile artists. Other art is original to this book; each creature's page says where its art came from.</p>
    <p class="hint">The World Book is an unofficial fan project and is not affiliated with or endorsed by Wizards of the Coast.</p>
  </section>`;
  fetch('data/players.json').then(r => r.json()).then(d => { $('#ogl').textContent = d.ogl; }).catch(() => { $('#ogl').textContent = 'Could not load the license text. See https://open5e.com/legal'; });
}

window.addEventListener('hashchange', route);
document.addEventListener('keydown', e => {
  if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) {
    const s = $('input[type=search]'); if (s) { e.preventDefault(); s.focus(); }
  }
});
route();
start();      // the bookmarks, notes and settings saved under this person's code
