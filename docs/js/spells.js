// The Spells section: every spell in the book, with filters, and a page for each one (#/spells/<name>).
// The open spells are here for everyone. Signed in with a code, the ones the DM shares are listed too.
import { esc } from './statblock.js';
import { spellText, shortTime } from './builder.js';
import { bookRules } from './players.js';
import { cloud } from './cloud.js';

const slug = n => n.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const spellLink = n => `#/spells/${slug(n)}`;
const LEVEL = ['Cantrips', '1st level', '2nd level', '3rd level', '4th level', '5th level', '6th level', '7th level', '8th level', '9th level'];
const TIMES = [['action', 'Action'], ['bonus', 'Bonus Action'], ['reaction', 'Reaction'], ['longer', 'Longer']];
const timeOf = s => { const t = (s.t || '').toLowerCase(); return t.startsWith('bonus') ? 'bonus' : t.startsWith('reaction') ? 'reaction' : t.startsWith('action') ? 'action' : 'longer'; };
const meta = s => [s.s, shortTime(s.t), s.r].filter(Boolean).join(' · ');
const marks = s => `${s.conc ? '<span class="tag" title="Needs Concentration">Concentration</span> ' : ''}${s.rit ? '<span class="tag" title="Can be cast as a Ritual">Ritual</span>' : ''}`;

/** Who can cast it: classes by their spell lists, and the subclasses that always have it. */
function casters(R, s) {
  const of = s.c.map(c => R.cls.get(c)?.name).filter(Boolean);
  const subs = R.subclasses.filter(x => Object.values(x.spells?.always || {}).flat().includes(s.n) || (x.spells?.extra || []).some(e => e[1] === s.n)).map(x => x.name);
  return `${of.length ? `<p><b>Classes:</b> ${esc(of.join(', '))}</p>` : ''}${subs.length ? `<p><b>Also from:</b> ${esc([...new Set(subs)].join(', '))}</p>` : ''}`;
}

export async function spellsRoute(parts, params, site) {
  const { view, setTitle } = site, at = location.hash;
  setTitle('Spells');
  let R;
  try { R = await bookRules(() => { view.innerHTML = '<p class="loading">Getting the spells…</p>'; }); } catch (e) { view.innerHTML = `<p class="error">Could not load the spells: ${esc(e.message)}</p>`; return; }
  if (location.hash !== at) return;
  const spells = R.spells.slice().sort((a, b) => a.n.localeCompare(b.n));
  if (parts[0]) return onePage(R, spells, parts[0], site);

  const schools = [...new Set(spells.map(s => s.s).filter(Boolean))].sort(), classes = R.classes.filter(c => spells.some(s => s.c.includes(c.slug)));
  const opts = list => list.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');
  view.innerHTML = `<section class="page spell-page">
    <h1>Spells</h1>
    <form class="filters" autocomplete="off">
      <input type="search" name="q" placeholder="Spell name…" aria-label="Search">
      <select name="level" aria-label="Spell level"><option value="">Any level</option>${opts(LEVEL.map((n, i) => [i, n]))}</select>
      <select name="class" aria-label="Class"><option value="">Any class</option>${opts(classes.map(c => [c.slug, c.name]))}</select>
      <select name="school" aria-label="School"><option value="">Any school</option>${opts(schools.map(s => [s, s]))}</select>
      <select name="time" aria-label="Casting time"><option value="">Any casting time</option>${opts(TIMES)}</select>
      <select name="conc" aria-label="Concentration"><option value="">Concentration or not</option><option value="1">Concentration</option><option value="0">No Concentration</option></select>
      <select name="sort" aria-label="Sort"><option value="level">By level</option><option value="school">By school</option><option value="name">A–Z</option></select>
      <label class="check"><input type="checkbox" name="ritual" value="1"> Rituals</label>
      <label class="check"><input type="checkbox" name="text" value="1"> Search the descriptions too</label>
    </form>
    <nav class="az" aria-label="Jump to"></nav>
    <p class="count" role="status"></p>
    <div class="results"></div>
    ${cloud.on() ? '' : cloud.available() ? '<p class="hint">Playing at our table? Sign in with your code on the <a href="#/players">Players page</a> and the extra spells show up here too.</p>' : ''}
  </section>`;
  const root = view.firstElementChild, form = root.querySelector('form'), $ = s => root.querySelector(s);
  for (const [k, v] of params) { const el = form.elements[k]; if (!el) continue; if (el.type === 'checkbox') el.checked = v === '1'; else el.value = v; }
  const render = () => {
    const f = Object.fromEntries(new FormData(form)), q = (f.q || '').trim().toLowerCase();
    const rows = spells.filter(s => (!q || s.n.toLowerCase().includes(q) || (f.text && `${s.desc} ${s.up || ''}`.toLowerCase().includes(q))) && (f.level === '' || s.l === Number(f.level)) && (!f.class || s.c.includes(f.class))
      && (!f.school || s.s === f.school) && (!f.time || timeOf(s) === f.time) && (f.conc === '' || !!s.conc === (f.conc === '1')) && (!f.ritual || s.rit));
    const qs = new URLSearchParams(Object.entries(f).filter(([k, v]) => v !== '' && !(k === 'sort' && v === 'level')));
    history.replaceState(null, '', `#/spells${qs.toString() ? `?${qs}` : ''}`);
    const key = f.sort === 'level' ? s => s.l : f.sort === 'school' ? s => s.s || 'Other' : s => s.n[0].toUpperCase();
    const name = k => (f.sort === 'level' ? LEVEL[k] : k), short = k => (f.sort === 'level' ? (k ? String(k) : 'Cantrips') : k);
    const groups = new Map(); for (const s of rows) { const k = key(s); groups.set(k, [...(groups.get(k) || []), s]); }
    const keys = [...groups.keys()].sort((a, b) => (a < b ? -1 : 1));
    $('.count').textContent = `${rows.length} ${rows.length === 1 ? 'spell' : 'spells'}`;
    $('.az').innerHTML = keys.length > 1 ? keys.map(k => `<a href="#" data-to="${esc(k)}">${esc(short(k))}</a>`).join('') : '';
    $('.results').innerHTML = keys.map(k => `<section data-group="${esc(k)}"><h2>${esc(name(k))} <small>${groups.get(k).length}</small></h2><div class="spell-list">${groups.get(k).map(s => `<details class="srow" data-n="${esc(s.n)}"><summary><span class="cname">${esc(s.n)}</span> <span class="slv">${s.l ? `Level ${s.l}` : 'Cantrip'}</span><span class="cmeta">${esc(meta(s))} ${marks(s)}</span></summary></details>`).join('')}</div></section>`).join('') || '<p class="none">Nothing matches. Try fewer filters.</p>';
    if (rows.length === 1) $('.srow').open = true;
  };
  // The text goes in when a spell is opened, so the list stays quick.
  root.addEventListener('toggle', e => {
    const d = e.target; if (!d.matches?.('.srow') || !d.open || d.querySelector('.sbody')) return;
    const s = R.spell.get(d.dataset.n);
    d.insertAdjacentHTML('beforeend', `<div class="sbody">${spellText(s)}${casters(R, s)}<p class="no-print"><a href="${spellLink(s.n)}">Open on its own page</a></p></div>`);
  }, true);
  root.addEventListener('click', e => { const k = e.target.dataset?.to; if (k === undefined) return; e.preventDefault(); root.querySelector(`[data-group="${CSS.escape(k)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  form.addEventListener('input', render); form.addEventListener('submit', e => e.preventDefault());
  render();
}

function onePage(R, spells, id, { view, setTitle }) {
  const i = spells.findIndex(s => slug(s.n) === id), s = spells[i], link = x => `<a href="${spellLink(x.n)}">`;
  if (!s) {
    setTitle('Spell not found');
    view.innerHTML = `<section class="page"><h1>Spell not found</h1><p>${cloud.on() ? 'That spell isn’t in the book.' : 'It may be one of the spells you see after signing in with your code on the <a href="#/players">Players page</a>.'} <a href="#/spells">See all spells</a>.</p></section>`; return;
  }
  setTitle(s.n);
  const prev = spells[i - 1], next = spells[i + 1];
  view.innerHTML = `<section class="page spell-page"><nav class="crumbs"><a href="#/spells">Spells</a> › <a href="#/spells?level=${s.l}">${LEVEL[s.l]}</a> › ${esc(s.n)}</nav>
    <article class="card spell-one"><h1>${esc(s.n)}</h1><p>${marks(s)}</p>${spellText(s)}${casters(R, s)}</article>
    <nav class="pager">${prev ? `${link(prev)}‹ ${esc(prev.n)}</a>` : '<span></span>'}${next ? `${link(next)}${esc(next.n)} ›</a>` : '<span></span>'}</nav></section>`;
}
