// The Monsters and NPCs pages: every creature, with filters, categories (kinds.js) and a choice of version.
import { esc } from '../../../js/shared/text.js';
import { signedIn } from '../characters/players.js';
import { marked } from '../../../js/shared/marks.js';
import { bosses, spoilersOn, setSpoilers } from '../../../js/story/dm.js';
import { cloud } from '../../../js/shared/cloud.js';
import { bookOf, off, setOff, options, fits, switches } from './books.js';
import { called } from '../combat/fights.js';
import { entries, everyone, families, versionName, yearOf } from './kinds.js';
import { npcTabs } from '../../../js/story/people.js';
import { view, setTitle, $ } from '../../../js/shared/page.js';
import { SIZES, crNum } from './sizes.js';

let DB, thumb;
const openKinds = new Set();      // the entries whose versions are open, also after coming back from a page
export function listView(kind, params, site) {
  ({ DB, thumb } = site);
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
