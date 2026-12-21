// My book: a person's own bookmarks and notes, kept with their code.  #/mine the bookmarks  #/mine/notes the notes  #/mine/notes/<id> one note
import { esc, crText } from '../../worlds/dnd/monsters/statblock.js';
import { gate, bookRules } from '../../worlds/dnd/characters/players.js';
import { cloud } from './cloud.js';
import { book } from './saved.js';
import { COLORS } from './savedrules.js';
import { icon, btn, say, dots, menu, styles, calm, ask } from './ui.js';
import { storyOf } from '../story/story.js';
import { previews } from './textlinks.js';
import { editMark, unmark } from './marks.js';
import { slug, marks, casters } from '../../worlds/dnd/spells/spells.js';
import { spellText, shortTime } from '../../worlds/dnd/characters/builder.js';

const campKey = c => c.id || 'main', campName = c => c.name || 'The first campaign';
const cmp = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare, last = '￿';
let now = null; const opts = { marks: { q: '', by: 'kind' }, notes: { q: '', by: 'new', camp: null } };
function leave() { if (!now) return; const n = now; now = null; n.S.flush(); n.off(); clearInterval(n.timer); window.removeEventListener('hashchange', leave); }

export async function mineRoute(parts, site) {
  leave(); const { view, setTitle } = site, here = location.hash; if (gate(site, 'My book')) return; setTitle('My book');
  if (!view.querySelector('.page.mine')) view.innerHTML = '<p class="loading">Opening your book…</p>';
  await styles(); await book.ready(); if (book.seq < 0 && cloud.available()) await Promise.race([book.fresh(0), new Promise(r => setTimeout(r, 6000))]);
  let R = null; try { R = await bookRules(() => {}); } catch { /* spells open on their own page instead */ } if (location.hash !== here) return;
  const S = storyOf(site, book.me()), notes = parts[0] === 'notes'; S.R = R;
  view.innerHTML = `<section class="page mine"><header class="st-head"><h1>My book</h1><nav class="st-tabs" aria-label="My book"><a href="#/mine" ${notes ? '' : 'class="on" aria-current="page"'}>${icon('mark')} Bookmarks</a><a href="#/mine/notes" ${notes ? 'class="on" aria-current="page"' : ''}>${icon('edit')} Notes</a></nav></header><div class="st-page"></div></section>`;
  const root = view.firstElementChild, host = root.querySelector('.st-page'), page = (notes ? notesPage : marksPage)(S, host, R, parts[1] || ''); previews(root, x => S.by.get(x));
  now = { S, off: book.listen(() => { S.refresh(); calm(page); }), timer: setInterval(() => document.visibilityState === 'visible' && book.fresh(9000), 10000) }; window.addEventListener('hashchange', leave); book.fresh(3000);
}

/** Puts things in titled groups, in order. */
function grouped(list, key, order = cmp) { const m = new Map(); for (const x of list) { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return [...m.entries()].sort((a, b) => (a[0] === last) - (b[0] === last) || order(a[0], b[0])); }

// ---------------------------------------------------------------- bookmarks
const HERO = { class: 'Classes', subclass: 'Subclasses', species: 'Species', background: 'Backgrounds', feat: 'Feats', item: 'Items' };
const KIND = { ...HERO, spell: 'Spells', creature: 'Monsters and NPCs', book: 'Library books', bubble: 'Story' };
function marksPage(S, host, R) {
  const o = opts.marks, all = () => book.all('m').filter(m => book.mine(m));
  host.innerHTML = `<form class="filters" autocomplete="off"><input type="search" name="q" placeholder="Search your bookmarks…" aria-label="Search" value="${esc(o.q)}"><label>Group by <select name="by"><option value="kind">Kind</option><option value="folder">Folder</option><option value="level">Spell level</option><option value="name">A to Z</option><option value="new">Newest first</option></select></label></form><p class="count" role="status"></p><div class="mk-list"></div>`;
  const form = host.querySelector('form'), box = host.querySelector('.mk-list'); form.by.value = o.by; let drawn = '';
  const spell = m => R?.spells.find(s => slug(s.n) === m.d.ref), nameOf = m => spell(m)?.n || S.DB.bySlug[m.d.ref]?.name || (m.d.t === 'bubble' && S.all.get(m.d.ref)?.d.name) || m.d.name;
  function row(m) {
    const d = m.d, s = d.t === 'spell' && spell(m), c = d.t === 'creature' && S.DB.bySlug[d.ref], gone = (d.t === 'bubble' && !S.all.has(d.ref)) || (d.t === 'creature' && !c) || (d.t === 'spell' && R && !s);
    const href = { spell: `#/spells/${d.ref}`, creature: `#/m/${d.ref}`, book: `#/library/${d.ref}`, bubble: S.href(d.ref), feat: `#/feats?q=${encodeURIComponent(d.name)}`, item: `#/items?q=${encodeURIComponent(d.name)}` }[d.t] || `#/look?q=${encodeURIComponent(d.name)}&kind=${d.t}`, line = HERO[d.t] ? 'It’s at the top of its list when you make or change a character' :  s ? [s.l ? `Level ${s.l}` : 'Cantrip', s.s, shortTime(s.t), s.r].filter(Boolean).join(' · ') : c ? `${c.size} ${c.type} · CR ${crText(c)}` : d.t === 'book' ? 'Grand Magic Library' : gone ? 'Not here any more, or not shown to you' : 'Story';
    const pic = c ? S.thumb(c.slug) : `<span class="mk-ic k-${d.t}">${s ? s.l || '✦' : icon({ book: 'list', bubble: 'map', class: 'people', species: 'people' }[d.t] || 'mark')}</span>`;
    const top = `${pic}<span class="cname">${gone ? esc(nameOf(m)) : s ? esc(s.n) : `<a href="${href}">${esc(nameOf(m))}</a>`}</span><span class="cmeta">${esc(line)} ${s ? marks(s) : ''}</span>`, act = `<span class="mk-do">${btn('note', 'edit', 'Folder and note')}${btn('bin', 'bin', 'Remove')}</span>`, note = d.note ? `<div class="mk-note" data-note="${m.id}"></div>` : '', tag = d.folder && o.by !== 'folder' ? `<span class="tag">${esc(d.folder)}</span>` : '';
    return `<li data-m="${m.id}">${s ? `<details><summary>${top}${tag}</summary></details>` : `<div class="mk-row">${top}${tag}</div>`}${act}${note}</li>`;
  }
  function draw() {
    const words = o.q.toLowerCase().split(/\s+/).filter(Boolean), mine = all(), list = mine.filter(m => words.every(w => `${nameOf(m)} ${m.d.folder} ${m.d.note} ${KIND[m.d.t]} ${spell(m)?.s || ''}`.toLowerCase().includes(w)));
    const open = new Set([...box.querySelectorAll('details[open]')].map(d => d.closest('[data-m]').dataset.m)), k = JSON.stringify([o, list.map(m => [m.id, m.d])]); if (k === drawn) return; drawn = k;
    const key = { kind: m => KIND[m.d.t], folder: m => m.d.folder || last, level: m => (m.d.t === 'spell' && spell(m) ? spell(m).l : last), name: m => nameOf(m)[0].toUpperCase(), new: () => '' }[o.by], kinds = Object.values(KIND);
    const groups = grouped(list, key, o.by === 'kind' ? (a, b) => kinds.indexOf(a) - kinds.indexOf(b) : (a, b) => cmp(String(a), String(b))), title = g => (g === last ? (o.by === 'level' ? 'Everything else' : 'No folder') : o.by === 'level' ? (g ? `Level ${g}` : 'Cantrips') : g);
    host.querySelector('.count').textContent = mine.length ? `${list.length} ${list.length === 1 ? 'bookmark' : 'bookmarks'}` : '';
    box.innerHTML = mine.length ? groups.map(([g, l]) => `<section>${g === '' ? '' : `<h2>${esc(title(g))} <small>${l.length}</small></h2>`}<ul>${l.sort((a, b) => (o.by === 'new' ? b.changed - a.changed : cmp(nameOf(a), nameOf(b)))).map(row).join('')}</ul></section>`).join('') || '<p class="none">Nothing matches.</p>'
      : `<div class="card st-start"><h2>No bookmarks yet</h2><p>Look for the ribbon ${icon('mark')} on spells, feats, items, monsters, library books and story boards, and in the character creator. Everything you mark shows up here on any device, for every campaign and character you play.</p><p><a class="btn" href="#/spells">Look through the spells</a> <a class="btn" href="#/monsters">See the monsters</a> <a class="btn" href="#/library">Visit the library</a></p></div>`;
    for (const n of box.querySelectorAll('[data-note]')) S.rich(n, book.get(n.dataset.note).d.note); for (const id of open) { const d = box.querySelector(`[data-m="${id}"] details`); if (d) d.open = true; }
  }
  box.addEventListener('toggle', e => { const d = e.target; if (!d.open || d.querySelector('.sbody')) return; const s = spell(book.get(d.closest('[data-m]').dataset.m)); d.insertAdjacentHTML('beforeend', `<div class="sbody">${spellText(s)}${casters(R, s)}<p><a href="#/spells/${slug(s.n)}">Open on its own page</a></p></div>`); }, true);
  box.addEventListener('click', e => { const b = e.target.closest('[data-do]'), id = b?.closest('[data-m]')?.dataset.m; if (!id) return; if (b.dataset.do === 'bin') unmark(id); else editMark(id); });
  form.addEventListener('input', () => { o.q = form.q.value; o.by = form.by.value; draw(); }); form.addEventListener('submit', e => e.preventDefault()); draw(); return draw;
}

// ---------------------------------------------------------------- notes
function notesPage(S, host, R, openId) {
  const o = opts.notes; let on = openId, editing = '';
  host.innerHTML = `<div class="nt-page"><div class="nt-side"><p><button type="button" class="btn primary" data-do="new">${icon('plus')} New note</button></p><form class="filters" autocomplete="off"><input type="search" name="q" placeholder="Search your notes…" aria-label="Search" value="${esc(o.q)}"><label>Sort <select name="by"><option value="new">Newest first</option><option value="name">A to Z</option><option value="tag">By tag</option><option value="when">By date written on them</option><option value="color">By colour</option></select></label>${S.camps.length > 1 ? `<label>Campaign <select name="camp"><option value="">All of them</option>${S.camps.map(c => `<option value="${campKey(c)}">${esc(campName(c))}</option>`).join('')}</select></label>` : ''}</form><div class="nt-list"></div></div><article class="nt-one"></article></div>`;
  const form = host.querySelector('form'), list = host.querySelector('.nt-list'), one = host.querySelector('.nt-one'), get = () => S.notes.find(n => n.id === on); form.by.value = o.by; o.camp ??= S.camp || 'main'; if (form.camp) { form.camp.value = o.camp; if (form.camp.selectedIndex < 0) form.camp.value = o.camp = ''; } let pending = false, shown = '';
  /** Notes from before there were campaigns belong to the first one. */
  const here = n => !form.camp || !o.camp || (n.d.camp || 'main') === o.camp || (!n.d.camp && S.camps.every(c => c.id));
  const mine = () => S.notes.filter(n => S.can(n) && here(n)), theirs = () => S.notes.filter(n => !S.can(n) && here(n)), pick = id => { S.flush(); on = id; editing = ''; shown = ''; history.replaceState(null, '', `#/mine/notes${id ? `/${id}` : ''}`); drawOne(); drawList(); if (id && innerWidth < 760) one.scrollIntoView({ block: 'start' }); };
  function drawList() {
    const words = o.q.toLowerCase().split(/\s+/).filter(Boolean), hit = n => words.every(w => `${n.d.title} ${n.d.text} ${n.d.tags.join(' ')} ${n.d.when}`.toLowerCase().includes(w));
    const sort = { new: (a, b) => b.changed - a.changed, name: (a, b) => cmp(S.nameOf(a), S.nameOf(b)), when: (a, b) => cmp(a.d.when || last, b.d.when || last) }[o.by] || ((a, b) => b.changed - a.changed), key = { tag: n => n.d.tags[0] || last, color: n => n.d.color || last }[o.by] || (() => ''), names = Object.keys(COLORS);
    const item = n => `<button type="button" class="nt-item${n.id === on ? ' on' : ''}" data-n="${n.id}" style="--c:${COLORS[n.d.color] || COLORS.yellow}"><b>${esc(S.nameOf(n))}</b><small>${[n.d.when, new Date(n.changed).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), S.can(n) ? (n.see === 'none' ? '' : S.who(n)) : `from ${S.whose(n.owner)}`].filter(Boolean).map(esc).join(' · ')}</small></button>`;
    const block = l => grouped(l.filter(hit), key, o.by === 'color' ? (a, b) => names.indexOf(a) - names.indexOf(b) : cmp).map(([g, x]) => `${g === '' ? '' : `<h3>${g === last ? (o.by === 'tag' ? 'No tag' : 'No colour') : esc(o.by === 'color' ? S.names[g] || g[0].toUpperCase() + g.slice(1) : g)}</h3>`}${x.sort(sort).map(item).join('')}`).join('');
    const a = block(mine()), b = block(theirs()); list.innerHTML = `${a || `<p class="hint">${mine().length ? 'Nothing matches.' : 'Your notes will be listed here.'}</p>`}${b ? `<h2>Shared with you</h2>${b}` : ''}`;
  }
  function drawOne() {
    const n = get();
    if (!n) { one.style.setProperty('--c', COLORS.yellow); one.innerHTML = `<div class="st-start">${on ? '<h2>That note isn’t here</h2><p>It was deleted, moved to a board, or isn’t shared with you any more.</p>' : `<h2>${mine().length ? 'Pick a note' : 'Your own pages'}</h2><p>Write anything: what the innkeeper said, what to buy, a plan. ${S.dm ? 'Your notes are private unless you share them.' : 'Only you can read your notes, unless you share one with the DM or the table.'}</p><p>Names from the story turn into links, and you can pin a note to a board when it belongs there.</p>`}</div>`; return; }
    const can = S.can(n); one.style.setProperty('--c', COLORS[n.d.color] || COLORS.yellow);
    one.innerHTML = `<header>${can ? `<input class="nt-title" maxlength="120" placeholder="Title" aria-label="Title">` : `<h2>${esc(S.nameOf(n))}</h2>`}<div class="nt-do">${can ? `<button type="button" class="btn small see" data-do="see">${icon(n.see === 'none' ? 'shut' : 'eye')} ${esc(S.who(n))}</button>${btn('more', 'more', 'More', 'aria-haspopup="menu"')}` : `<span class="hint">from ${esc(S.whose(n.owner))}</span>`}</div></header>
      ${can ? `<p class="nt-meta">${dots(n.d.color, S.names)} <button type="button" class="linklike" data-do="tags">${n.d.tags.length || n.d.when ? 'Change tags and date' : 'Add tags or a date'}</button></p>` : ''}${n.d.tags.length || n.d.when ? `<p class="nt-tags">${n.d.when ? `<b>${esc(n.d.when)}</b> ` : ''}${n.d.tags.map(t => `<span class="tag">${esc(t)}</span>`).join(' ')}</p>` : ''}<div class="nt-body"></div>`;
    const body = one.querySelector('.nt-body'), write = editing === n.id || (can && !n.d.text);
    if (can) { const t = one.querySelector('.nt-title'), once = {}; t.value = n.d.title; S.typing(t, v => S.put({ id: n.id, d: { title: v } }, once)); t.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); S.flush(); editing = n.id; shown = ''; drawOne(); } }); }
    if (!write) { body.innerHTML = `<div class="rich"></div>${can ? '<p><button type="button" class="btn small" data-do="edit">Edit the text</button></p>' : ''}`; S.rich(body.firstElementChild, n.d.text); return; }
    body.innerHTML = '<textarea maxlength="20000" rows="12" aria-label="Note" placeholder="Start writing. It saves as you go."></textarea><p class="nt-foot"><button type="button" class="btn small" data-do="done">Done</button> <span class="hint">**bold**, - lists, # headings, and names from the story turn into links.</span></p>';
    const x = body.firstElementChild, once = {}; editing = n.id; x.value = n.d.text; S.typing(x, v => S.put({ id: n.id, d: { text: v } }, once), true); if (shown !== n.id || document.activeElement === document.body) x.focus({ preventScroll: true }); shown = n.id; x.addEventListener('keydown', e => { if (e.key === 'Escape') { S.flush(); editing = ''; drawOne(); } });
  }
  const busy = () => one.contains(document.activeElement) && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
  async function toBoard(n) { const to = await S.pickBubble('Pin this note to a board', { front: true }); if (to === null) return; S.put({ id: n.id, up: to, d: S.freePlace(to) }); say(`Pinned to ${to ? S.by.get(to).d.name : 'the front board'}.`, 'Open the board', () => { location.hash = `${to ? S.href(to) : '#/story/front'}?pin=${n.id}`; }); pick(''); }
  async function toCamp(n) { const f = await ask('Which campaign is this note for?', `<label>Campaign <select name="camp">${S.camps.map(c => `<option value="${campKey(c)}" ${campKey(c) === (n.d.camp || 'main') ? 'selected' : ''}>${esc(campName(c))}</option>`).join('')}</select></label>`); if (f) { S.put({ id: n.id, d: { camp: f.get('camp') } }); drawList(); } }
  host.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; S.flush(); const d = b.dataset, n = get(); if (d.n) return pick(d.n); if (d.make) return S.make(d.make, ''); if ('color' in d && n) { S.put({ id: n.id, d: { color: d.color } }); return drawOne(); }
    if (d.do === 'new') { pick(S.newPin('~', 'note', { color: 'yellow', ...(form.camp && o.camp ? { camp: o.camp } : {}) })); return one.querySelector('.nt-title')?.focus(); } if (!n) return;
    if (d.do === 'edit') { editing = n.id; drawOne(); one.querySelector('textarea').focus(); } if (d.do === 'done') { S.flush(); editing = ''; S.refresh(); drawOne(); } if (d.do === 'see') { const v = await S.askSee(n, S.nameOf(n)); if (v) { S.put({ id: n.id, see: v.see }); drawOne(); } } if (d.do === 'tags') { await S.tagPin(n.id); drawOne(); }
    if (d.do === 'more') { const r = b.getBoundingClientRect(); menu(r.right - 220, r.bottom + 4, [['Pin it to a board', () => toBoard(n), { icon: 'pin' }], ['Make a copy', () => pick(S.newPin('~', 'note', structuredClone(n.d))), { icon: 'copy' }], ...(S.camps.length > 1 ? [['Move to another campaign', () => toCamp(n), { icon: 'out' }]] : []), '-', ['Delete', () => { S.flush(); S.remove(n.id); pick(''); }, { icon: 'bin', danger: true }]]); }
  });
  one.addEventListener('focusout', () => setTimeout(() => { if (pending && !busy() && one.isConnected) { pending = false; drawOne(); } }, 200));
  form.addEventListener('input', () => { o.q = form.q.value; o.by = form.by.value; if (form.camp && form.camp.value !== o.camp) { o.camp = form.camp.value; const c = S.camps.find(x => campKey(x) === o.camp); if (c) S.setCamp(c.id); pick(''); } else drawList(); }); form.addEventListener('submit', e => e.preventDefault());
  if (!on && innerWidth >= 760) { const f = mine().sort((a, b) => b.changed - a.changed)[0]; if (f) on = f.id; } drawList(); drawOne();
  return () => { drawList(); if (busy()) pending = true; else drawOne(); };
}
