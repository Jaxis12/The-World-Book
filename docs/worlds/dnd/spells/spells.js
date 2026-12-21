// The Spells section: every spell in the book, with filters, and a page for each one (#/spells/<name>).
// Only for people signed in with a code, who also see the spells the DM shares.
import { data } from '../../../js/shared/world.js';
import { esc } from '../../../js/shared/text.js';
import { spellText, shortTime } from '../characters/builder.js';
import { bookRules, gate } from '../characters/players.js';
import { ribbon, marked } from '../../../js/shared/marks.js';
import { facts, KINDS, DAMAGE, CONDITIONS, ABILITIES, SHAPES } from './spellfacts.js';

export const slug = n => n.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const spellLink = n => `#/spells/${slug(n)}`;
const LEVEL = ['Cantrips', '1st level', '2nd level', '3rd level', '4th level', '5th level', '6th level', '7th level', '8th level', '9th level'];
const SAID = { Divine: 'divine holy god', Primal: 'primal nature wild', Pact: 'pact patron eldritch', Bardic: 'bardic song', Dunamancy: 'dunamancy time gravity' };
const cap = x => x[0].toUpperCase() + x.slice(1);
// The extra search options: name, the fact in spellfacts.js it looks at, what "no choice" says, and the choices (a string starts a group).
export const MORE = [
  ['reach', 'Range', 'Any range', [['self', 'Self'], ['touch', 'Touch'], ['30', 'Up to 30 feet'], ['60', '31 to 60 feet'], ['120', '61 to 120 feet'], ['far', 'Further than 120 feet']]],
  ['aim', 'Who it hits', 'Anyone or anything', [['one', 'One target'], ['several', 'Several targets you pick'], ['area', 'An area'], ['self', 'Only you'], ['other', 'Something else (objects, summons…)']]],
  ['shape', 'Shape of the area', 'Any shape', SHAPES.map(x => [x, x === 'sphere' ? 'Sphere or circle' : x === 'emanation' ? 'Emanation (around someone)' : cap(x)])],
  ['roll', 'Attack or save', 'Either, or neither', [['attack', 'You roll to attack'], ['save', 'They make a save (any)'], ...ABILITIES.map(x => [x, `${cap(x)} save`]), ['none', 'Neither: it just works']]],
  ['cond', 'Condition it causes', 'Any condition', CONDITIONS.map(x => [x, cap(x)])],
  ['time', 'Casting time', 'Any casting time', [['action', 'Action'], ['bonus', 'Bonus Action'], ['reaction', 'Reaction'], ['longer', 'Longer']]],
  ['lasts', 'How long it lasts', 'Any length', [['instant', 'Instant'], ['minute', 'Up to 1 minute'], ['ten', 'Up to 10 minutes'], ['hour', 'Up to 1 hour'], ['long', 'Longer'], ['forever', 'Until dispelled, or special']]],
  ['conc', 'Concentration', 'Either', [['yes', 'Needed'], ['no', 'Not needed']]],
  ['parts', 'Components', 'Any components', [['quiet', 'No speaking (no V)'], ['still', 'No gestures (no S)'], ['bare', 'No materials (no M)'], ['costly', 'Needs a material that costs gold']]],
];
const meta = s => [s.s, shortTime(s.t), s.r].filter(Boolean).join(' · ');
export const marks = s => `${s.conc ? '<span class="tag" title="Needs Concentration">Concentration</span> ' : ''}${s.rit ? '<span class="tag" title="Can be cast as a Ritual">Ritual</span>' : ''}`;

// Older versions of spells that have changed (oldspells.json and the DM's packs). Each has `ch`, what's different now, and `now` if it was renamed.
let olds;
export async function oldSpells(R) {
  olds ||= data('oldspells').catch(() => { olds = null; return []; });
  const seen = new Set(), first = o => { const id = `${o.n} ${o.book}`; return !seen.has(id) && seen.add(id); };
  return [...await olds, ...R.old].filter(o => R.spell.has(o.now || o.n) && first(o)).sort((a, b) => a.l - b.l || a.n.localeCompare(b.n));
}
export const oldLink = o => `#/library/old-arcana/${slug(o.n)}`;
const wasOnce = (old, s) => { const o = old.find(x => (x.now || x.n) === s.n); return o ? `<p class="changed"><b>Changed since ${esc(o.book || 'the older rules')}.</b> ${esc(o.ch)} <a href="${oldLink(o)}">See the old version</a></p>` : ''; };

/** Who can cast it: classes by their spell lists, and the subclasses that always have it. */
export function casters(R, s) {
  const of = s.c.map(c => R.cls.get(c)?.name).filter(Boolean);
  const subs = s.ch ? [] : R.subclasses.filter(x => Object.values(x.spells?.always || {}).flat().includes(s.n) || (x.spells?.extra || []).some(e => e[1] === s.n)).map(x => x.name);
  return `${of.length ? `<p><b>Classes:</b> ${esc(of.join(', '))}</p>` : ''}${subs.length ? `<p><b>Also from:</b> ${esc([...new Set(subs)].join(', '))}</p>` : ''}`;
}

export async function spellsRoute(parts, params, site) {
  const { view, setTitle } = site, at = location.hash;
  if (gate(site, 'Spells')) return;
  setTitle('Spells');
  let R;
  try { R = await bookRules(() => { view.innerHTML = '<p class="loading">Getting the spells…</p>'; }); } catch (e) { view.innerHTML = `<p class="error">Could not load the spells: ${esc(e.message)}</p>`; return; }
  const old = await oldSpells(R);
  if (location.hash !== at) return;
  const spells = R.spells.slice().sort((a, b) => a.n.localeCompare(b.n));
  if (parts[0]) return onePage(R, spells, old, parts[0], site);

  view.innerHTML = `<section class="page spell-page"><h1>Spells</h1><p><a href="#/library">Visit the Grand Magic Library</a> to read them as books.</p></section>`;
  finder(R, spells, params, view.firstElementChild, '#/spells', { old });
}

/**
 * The search box, the filters and the results, added to the end of `root`. `base` is the page's address.
 * `more(spell)` adds a link to an opened spell; `idle(on)` says when nothing is being searched for, and then no results show.
 */
export function finder(R, spells, params, root, base, { more, idle, old = [] } = {}) {
  const schools = [...new Set(spells.map(s => s.s).filter(Boolean))].sort(), classes = R.classes.filter(c => spells.some(s => s.c.includes(c.slug))), kinds = Object.keys(KINDS).filter(k => spells.some(KINDS[k]));
  const opts = list => list.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');
  root.insertAdjacentHTML('beforeend', `<div class="finder">
    <form class="filters" autocomplete="off">
      <input type="search" name="q" placeholder="Fireball, fire, druid, holy…" aria-label="Search">
      <select name="level" aria-label="Spell level"><option value="">Any level</option>${opts(LEVEL.map((n, i) => [i, n]))}</select>
      <select name="class" aria-label="Class"><option value="">Any class</option>${opts(classes.map(c => [c.slug, c.name]))}</select>
      <select name="school" aria-label="Kind of magic"><option value="">Any kind of magic</option><optgroup label="Schools">${opts(schools.map(s => [s, s]))}</optgroup><optgroup label="From elsewhere">${opts(kinds.map(s => [s, s]))}</optgroup></select>
      <select name="does" aria-label="What it does"><option value="">Any effect</option>${opts([['healing', 'Heals'], ['temporary', 'Temporary Hit Points'], ['teleport', 'Teleports'], ['summon', 'Summons or makes a helper'], ...DAMAGE.map(d => [d, `${cap(d)} damage`])])}</select>
      <select name="sort" aria-label="Sort"><option value="level">By level</option><option value="school">By school</option><option value="name">A–Z</option></select>
      <label class="check"><input type="checkbox" name="ritual" value="1"> Rituals</label>
      <label class="check"><input type="checkbox" name="text" value="1"> Search the descriptions too</label>
      <label class="check"><input type="checkbox" name="mine" value="1"> My bookmarks</label>
      ${old.length ? '<label class="check"><input type="checkbox" name="old" value="1"> Older versions too</label>' : ''}
      <details class="more"><summary>More search options <span></span></summary><div>${MORE.map(([k, label, any, list]) => `<label><span>${label}</span><select name="${k}"><option value="">${any}</option>${opts(list)}</select></label>`).join('')}</div></details>
      <button type="button" class="linklike" data-clear hidden>Clear the search</button>
    </form>
    <div class="found"><nav class="az" aria-label="Jump to"></nav><p class="count" role="status"></p><div class="results"></div></div></div>`);
  const box = root.lastElementChild, form = box.querySelector('form'), $ = s => box.querySelector(s);
  for (const [k, v] of params) { const el = form.elements[k]; if (!el) continue; if (el.type === 'checkbox') el.checked = v === '1'; else el.value = v; }
  if (form.conc.value === '' && /^[01]$/.test(new URLSearchParams(params).get('conc') || '')) form.conc.value = new URLSearchParams(params).get('conc') === '1' ? 'yes' : 'no'; // links from before
  $('.more').open = MORE.some(([k]) => form.elements[k].value);
  // Each word typed has to match the name, or start a word that says what the spell is: its school, class, kind, level or effect.
  const all = [...spells, ...old], about = new Map(all.map(s => [s, ` ${[s.s, ...s.c.map(c => R.cls.get(c)?.name || c), ...kinds.filter(k => KINDS[k](s)).map(k => SAID[k]), ...facts(s).does, facts(s).does.includes('healing') ? 'heals' : '', facts(s).does.some(d => DAMAGE.includes(d)) ? 'damage' : '', s.l ? `level ${LEVEL[s.l]}` : 'cantrips', s.t || '', s.rit ? 'rituals' : '', s.conc ? 'concentration' : '', ...facts(s).cond, ...facts(s).aim.filter(a => a === 'area').map(() => 'area aoe'), facts(s).aim.includes('one') ? 'single' : '', ...facts(s).shape, ...facts(s).saves.map(a => `${a} save`), facts(s).does.includes('summon') ? 'summons' : '', facts(s).reach === 'self' || facts(s).reach === 'touch' ? facts(s).reach : '', s.book || ''].join(' ').toLowerCase()}`]));
  const plain = x => x.toLowerCase().replace(/[’']/g, '');
  const hit = (s, words, text) => words.every(w => plain(s.n).includes(w) || about.get(s).includes(` ${w}`) || (text && plain(`${s.desc} ${s.up || ''}`).includes(w)));
  const render = () => {
    const f = Object.fromEntries(new FormData(form)), words = plain(f.q || '').split(/\s+/).filter(Boolean), quiet = idle && !words.length && !Object.entries(f).some(([k, v]) => v && !['q', 'sort', 'text', 'old'].includes(k));
    const qs = new URLSearchParams(Object.entries(f).filter(([k, v]) => v !== '' && !(k === 'sort' && v === 'level')));
    history.replaceState(null, '', `${base}${qs.toString() ? `?${qs}` : ''}`);
    const n = MORE.filter(([k]) => f[k]).length; $('.more summary span').textContent = n ? `(${n} on)` : ''; $('[data-clear]').hidden = !qs.toString();
    if (idle) { idle(quiet); $('.found').hidden = quiet; if (quiet) return; }
    const mine = f.mine && marked('spell');
    const rows = (f.old ? all : spells).filter(s => (!mine || mine.has(slug(s.n))) && hit(s, words, f.text) && (f.level === '' || s.l === Number(f.level)) && (!f.class || s.c.includes(f.class)) && (!f.school || (KINDS[f.school] ? KINDS[f.school](s) : s.s === f.school))
      && (!f.does || facts(s).does.includes(f.does)) && MORE.every(([k]) => !f[k] || [facts(s)[k]].flat().includes(f[k])) && (!f.ritual || s.rit));
    const key = f.sort === 'level' ? s => s.l : f.sort === 'school' ? s => s.s || 'Other' : s => s.n[0].toUpperCase();
    const name = k => (f.sort === 'level' ? LEVEL[k] : k), short = k => (f.sort === 'level' ? (k ? String(k) : 'Cantrips') : k);
    if (f.old) rows.sort((a, b) => a.n.localeCompare(b.n));
    const groups = new Map(); for (const s of rows) { const k = key(s); groups.set(k, [...(groups.get(k) || []), s]); }
    const keys = [...groups.keys()].sort((a, b) => (a < b ? -1 : 1));
    $('.count').textContent = `${rows.length} ${rows.length === 1 ? 'spell' : 'spells'}`;
    $('.az').innerHTML = keys.length > 1 ? keys.map(k => `<a href="#" data-to="${esc(k)}">${esc(short(k))}</a>`).join('') : '';
    $('.results').innerHTML = keys.map(k => `<section data-group="${esc(k)}"><h2>${esc(name(k))} <small>${groups.get(k).length}</small></h2><div class="spell-list">${groups.get(k).map(s => `<details class="srow${s.ch ? ' was' : ''}" data-i="${all.indexOf(s)}"><summary><span class="cname">${esc(s.n)}</span> <span class="slv">${s.l ? `Level ${s.l}` : 'Cantrip'}</span><span class="cmeta">${s.ch ? '<span class="tag">Older version</span> ' : ''}${esc(meta(s))} ${marks(s)}</span>${s.ch ? '' : ribbon('spell', slug(s.n), s.n, true)}</summary></details>`).join('')}</div></section>`).join('') || `<p class="none">Nothing matches. Try fewer filters, or search the descriptions too.${mine && !mine.size ? ' No spells are bookmarked yet: click the ribbon on a spell to add one.' : ''}</p>`;
    if (rows.length === 1) $('.srow').open = true;
  };
  // The text goes in when a spell is opened, so the list stays quick.
  box.addEventListener('toggle', e => {
    const d = e.target; if (!d.matches?.('.srow') || !d.open || d.querySelector('.sbody')) return;
    const s = all[d.dataset.i];
    d.insertAdjacentHTML('beforeend', `<div class="sbody">${s.ch ? `<p class="changed"><b>Today:</b> ${esc(s.ch)}</p>` : wasOnce(old, s)}${spellText(s)}${casters(R, s)}<p class="no-print">${s.ch ? `<a href="${oldLink(s)}">Compare it in Old Arcana</a>` : more ? more(s) : `<a href="${spellLink(s.n)}">Open on its own page</a>`}</p></div>`);
  }, true);
  box.addEventListener('click', e => { const k = e.target.dataset?.to; if (k === undefined) return; e.preventDefault(); box.querySelector(`[data-group="${CSS.escape(k)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $('[data-clear]').addEventListener('click', () => { for (const el of form.elements) if (el.type === 'checkbox') el.checked = false; else if (el.name) el.value = el.name === 'sort' ? 'level' : ''; render(); form.q.focus(); });
  form.addEventListener('input', render); form.addEventListener('submit', e => e.preventDefault());
  render();
}

function onePage(R, spells, old, id, { view, setTitle }) {
  const i = spells.findIndex(s => slug(s.n) === id), s = spells[i], link = x => `<a href="${spellLink(x.n)}">`;
  if (!s) {
    setTitle('Spell not found');
    view.innerHTML = `<section class="page"><h1>Spell not found</h1><p>That spell isn’t in the book. <a href="#/spells">See all spells</a>.</p></section>`; return;
  }
  setTitle(s.n);
  const prev = spells[i - 1], next = spells[i + 1];
  view.innerHTML = `<section class="page spell-page"><nav class="crumbs"><a href="#/spells">Spells</a> › <a href="#/spells?level=${s.l}">${LEVEL[s.l]}</a> › ${esc(s.n)} ${ribbon('spell', slug(s.n), s.n)}</nav>
    <article class="card spell-one"><h1>${esc(s.n)}</h1><p>${marks(s)}</p>${wasOnce(old, s)}${spellText(s)}${casters(R, s)}</article>
    <nav class="pager">${prev ? `${link(prev)}‹ ${esc(prev.n)}</a>` : '<span></span>'}${next ? `${link(next)}${esc(next.n)} ›</a>` : '<span></span>'}</nav></section>`;
}
