// The Grand Library: one place to wander through everything in the book. Upstairs the spells and the feats stand on shelves; scroll on and you sink through
// the floor into the cellar, where every item is kept on a fitting piece of furniture. Only for people who are signed in. The plain lists with all their
// filters are still the Spells, Feats and Items pages.
//   #/library                      the building. ?at=swords scrolls to the sword rack, ?q=fire looks for something
//   #/library/conjuration-1        a spell book (spellbooks.js), #/library/feat-general-magic a feat book, #/library/scroll-the-olympian a scroll (featbooks.js)
//   #/library/swords               a rack (racks.js says what's on it, furniture.js draws it), #/library/swords/longsword one thing on it
import { esc } from '../../../js/shared/text.js';
import { bookRules, gate, isDM } from '../characters/players.js';
import { refOf, star } from '../characters/choose.js';
import { FEAT_TYPES } from '../characters/rules.js';
import { oldSpells } from '../spells/spells.js';
import { library, showItem } from '../items/shops.js';
import { itemArt } from '../items/itemart.js';
import { RARITY, FEAT_DOES, featFacts } from '../items/itemfacts.js';
import { facts } from '../spells/spellfacts.js';
import { KIND } from '../items/browse.js';
import { dmItems } from '../../../js/story/dm.js';
import { styles } from '../../../js/shared/ui.js';
import { canMake } from '../items/made.js';
import { ROOMS, RACKS, rackOf, diyOf, inVault } from './racks.js';
import { furniture } from './furniture.js';
import { door, guard } from './guard.js';
import { spellCases, spellPlace, openSpellBook } from './spellbooks.js';
import { featCases, featPlace, openFeatBook } from './featbooks.js';

const plain = t => String(t || '').toLowerCase().replace(/[’']/g, ''), many = (n, one, more = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : more}`, cmp = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare;
let styled = null;
const dressed = () => (styled ||= new Promise(done => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./library.css', import.meta.url).href; l.onload = l.onerror = () => done(); document.head.append(l); }));

let kept = null;
/** What's on every rack, for the person looking: Map(id → rows). What only the campaigns hide is behind the DM's own door, never on the open racks. */
function stock(L) {
  if (kept?.L === L) return kept.on;
  const on = new Map([...RACKS.keys()].map(id => [id, []]));
  for (const r of L.rows) { if (r.e.o.dm) { on.get('locked').push(r); continue; } if (r.e.o.made) { on.get(diyOf(r.f)).push(r); continue; } on.get(rackOf(r.e.o, r.f)).push(r); if (inVault(r.f)) on.get('vault').push(r); }
  kept = { L, on }; return on;
}

export async function libraryRoute([book, at], params, site) {
  const { view } = site, here = location.hash;
  if (gate(site, 'The Grand Library')) return;
  let R, L, old;
  try { [R, L] = await Promise.all([bookRules(() => { view.innerHTML = '<p class="loading">Lighting the lamps…</p>'; }), library(site.DB), dressed(), styles()]); old = await oldSpells(R); } catch (e) { view.innerHTML = `<p class="error">Could not open the library: ${esc(e.message)}</p>`; return; }
  if (location.hash !== here) return;
  const on = stock(L);
  if (book && RACKS.has(book) && on.get(book).length) return rack(RACKS.get(book), on.get(book), at, site);
  if (book && (openSpellBook(R, old, book, at, site) || openFeatBook(R, book, at, site))) return;
  building(R, L, old, on, book === 'locked' ? new URLSearchParams('at=locked') : params, site);
}

// ---------------------------------------------------------------- the building
const torch = '<svg class="gl-torch" viewBox="0 0 40 90" aria-hidden="true"><circle class="gl-glow" cx="20" cy="26" r="20"/><path d="M15 44h10l-3 38h-4z" fill="#5a3a1f"/><path d="M12 38h16l-2 9H14z" fill="#8b7a6a"/><path d="M6 66h28v5H6z" fill="#4b4642"/><g class="gl-flame"><path d="M20 6c9 12 11 20 0 34C9 26 11 18 20 6z" fill="#f59b2d"/><path d="M20 20c4 7 5 12 0 19-5-7-4-12 0-19z" fill="#ffe08a"/></g></svg>';
const ROW = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 7: 4, 8: 4, 9: 5, 10: 5 };      // how many stand next to each other on a wide screen, so none is left alone
const piece = (id, n) => { const r = RACKS.get(id); return `<a class="gl-piece" href="#/library/${id}" data-at="${id}">${furniture(id)}<i></i><strong>${esc(r.n)}</strong><small>${n}</small></a>`; };
// The floor from the side: boards, beams, and the trapdoor with a ladder through it. In a browser that can, the trapdoor falls open as you scroll past.
const web = '<svg class="gl-web" viewBox="0 0 100 100" aria-hidden="true"><path d="M0 0l92 16M0 0l70 52M0 0l30 84M0 0l6 96M30 5q-3 14-7 14t-8 9-13 4M58 10q-6 26-14 30T18 58 4 64M84 15q-9 36-20 42T28 78 5 88"/></svg>';
const floor = `<div class="gl-floor" aria-hidden="true"><div class="gl-boards"><b></b><span class="gl-hatch l"></span><span class="gl-hatch r"></span><b></b></div><div class="gl-beams">${web}${web}</div><div class="gl-shaft"></div>
  <svg class="gl-ladder" viewBox="0 0 80 460" preserveAspectRatio="xMidYMin slice">${`<path d="M12 0v460M68 0v460" stroke="#5a3a1f" stroke-width="9"/>${Array.from({ length: 15 }, (_, i) => `<path d="M10 ${22 + i * 31}h60" stroke="#8a6038" stroke-width="7"/>`).join('')}`}</svg>
  <p class="gl-sign"><span>Mind your head</span></p></div>`;

function building(R, L, old, on, params, site) {
  const { view, setTitle } = site; setTitle('The Grand Library');
  const things = [...on].reduce((n, [id, l]) => n + (id === 'vault' || id === 'locked' ? 0 : l.length), 0), locked = on.get('locked').length, shut = !isDM();
  const diy = ROOMS.find(r => r.floor), own = diy.has.reduce((n, [id]) => n + on.get(id).length, 0), rooms = ROOMS.filter(r => !r.floor).map(r => ({ ...r, has: r.has.filter(([id]) => on.get(id).length) })).filter(r => r.has.length);
  view.innerHTML = `<section class="page library gl"><h1>The Grand Library</h1><p class="lede small">Everything a hero might learn, cast, wear or stumble over, all in one building. Wander around, and open whatever catches your eye.</p>
    <form class="gl-ask" autocomplete="off"><label>Ask the librarian <input type="search" name="q" placeholder="Fireball, cloak, healing, fly…"></label></form>
    <div class="gl-found" hidden></div>
    <div class="gl-all"><nav class="gl-go" aria-label="Go to"><a href="#" data-to="spells">Spells</a><a href="#" data-to="feats">Feats</a>${rooms.map(r => `<a href="#" data-to="${r.id}" class="down">${esc(r.n)}</a>`).join('')}${on.get('vault').length ? '<a href="#" data-to="deep" class="down">The Vault</a>' : ''}<a href="#" data-to="diy" class="down">${esc(diy.n)}</a></nav>
      <div class="stacks"><div id="gl-spells"><h2 class="gl-h">The hall of spells <small>${many(R.spells.length, 'spell')}</small></h2>${spellCases(R, old)}</div><div id="gl-feats"><h2 class="gl-h">The hall of feats <small>${many(R.feats.length, 'feat')}</small></h2>${featCases(R)}</div></div>
      ${floor}
      <div class="gl-below"><header class="gl-down">${torch}<div><h2>The cellar</h2><p>${many(things, 'thing')}, each where you’d look for it. Pick a piece of furniture to see what’s on it.</p></div>${torch}</header>
        ${rooms.map(r => `<section class="gl-room gl-${r.id}" id="gl-${r.id}"><h3><span>${esc(r.n)}</span></h3><p>${esc(r.say)}</p><div class="gl-racks" style="--n:${ROW[r.has.length] || 6}">${r.has.map(([id]) => piece(id, many(on.get(id).length, 'thing'))).join('')}</div></section>`).join('')}
        <section class="gl-room gl-deep" id="gl-deep"><h3><span>${locked || shut ? 'Two last doors' : 'The last door'}</span></h3><p>The deepest part of the building. It’s very quiet here.</p><div class="gl-racks big">${on.get('vault').length ? piece('vault', `${many(on.get('vault').length, 'treasure')}, legendary and beyond`) : ''}${shut ? door() : locked ? piece('locked', `${many(locked, 'secret')} · only you get past the guard`) : ''}</div></section>
        <div class="gl-steps" aria-hidden="true">${'<i></i>'.repeat(6)}</div>
        <section class="gl-room gl-diy" id="gl-diy"><h3><span>${esc(diy.n)}</span></h3><p>${esc(diy.say)} ${own ? `${many(own, 'thing')} so far.` : 'The benches are still empty.'}</p><div class="gl-racks" style="--n:5">${diy.has.map(([id, n]) => (on.get(id).length ? piece(id, many(on.get(id).length, 'thing')) : `<span class="gl-piece gl-bare">${furniture(id)}<i></i><strong>${esc(n)}</strong><small>Nothing on it yet</small></span>`)).join('')}</div>${canMake() ? '<p class="gl-make"><a class="btn" href="#/items?make=1">Make something for it</a></p>' : ''}</section>
        <p class="gl-up"><button type="button" class="btn" data-to="top">Climb back up</button></p></div></div></section>`;
  const root = view.firstElementChild, $ = s => root.querySelector(s), form = $('.gl-ask'), found = $('.gl-found'), all = $('.gl-all'); let index = null, t = 0;
  const go = (el, smooth) => el?.scrollIntoView({ behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant', block: 'center' });
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-to]'), a = e.target.closest('a[href^="#/library/"]');
    if (b) { e.preventDefault(); if (b.dataset.to === 'top') window.scrollTo({ top: 0 }); else { const el = $(`#gl-${b.dataset.to}`); window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - document.querySelector('.top').offsetHeight - 14 }); } }
    // Coming back opens the building where they left it.
    if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey && form.elements.q.value === '') history.replaceState(null, '', `#/library?at=${a.getAttribute('href').split('/')[2]}`);
  });
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', () => { clearTimeout(t); t = setTimeout(ask, 90); });
  function ask() {
    const q = form.elements.q.value.trim(), words = plain(q).split(/\s+/).filter(Boolean); history.replaceState(null, '', `#/library${q ? `?q=${encodeURIComponent(q)}` : ''}`);
    all.hidden = !!words.length; found.hidden = !words.length; if (!words.length) return;
    index ||= findable(R, L, on); const hit = index.map(x => ({ x, s: words.every(w => x.name.includes(w)) ? (x.name.startsWith(words[0]) ? 0 : 1) : words.every(w => x.hay.includes(` ${w}`)) ? 2 : 9 })).filter(h => h.s < 9).sort((a, b) => a.s - b.s || cmp(a.x.n, b.x.n));
    const part = (kind, title) => { const l = hit.filter(h => h.x.kind === kind); return l.length ? `<section><h2>${title} <small>${l.length}</small></h2><ul>${l.slice(0, 24).map(({ x }) => `<li><a href="${esc(x.href)}"><strong>${esc(x.n)}</strong><span>${esc(x.line)}</span><em>${esc(x.where)}</em></a></li>`).join('')}</ul>${l.length > 24 ? `<p class="hint">And ${l.length - 24} more. <a href="#/${kind}?q=${encodeURIComponent(q)}">See them all on the ${title} page</a>.</p>` : ''}</section>` : ''; };
    found.innerHTML = `<p class="count" role="status">${hit.length ? `The librarian points at ${many(hit.length, 'thing')}.` : ''}</p>${part('spells', 'Spells')}${part('feats', 'Feats')}${part('items', 'Items')}` + (hit.length ? '' : '<p class="none">The librarian shakes their head. Try one word, or part of a name.</p>');
  }
  if (params.get('q')) { form.elements.q.value = params.get('q'); ask(); }
  const barred = $('.gl-guard'), knock = barred && guard(barred), last = params.get('at');
  if (last === 'locked' && barred) { go(barred); knock(); } else if (last) go([...root.querySelectorAll('a[href]')].find(a => a.getAttribute('href') === `#/library/${last}`));
}
/** Everything the librarian knows: { kind, n, name, hay, line, where, href }. */
function findable(R, L, on) {
  const out = [], place = featPlace(R), add = (kind, n, line, p, more = '') => out.push({ kind, n, name: plain(n), hay: ` ${plain(`${n} ${line} ${p.where} ${more}`).replace(/[^\p{L}\p{N}+]+/gu, ' ')}`, line, ...p });
  for (const s of R.spells) add('spells', s.n, s.l ? `Level ${s.l}` : 'Cantrip', spellPlace(s), `${s.c.join(' ')} ${facts(s).does.join(' ')} ${facts(s).does.includes('healing') ? 'heals' : ''}`);
  for (const f of R.shown(R.feats)) add('feats', f.name, `${FEAT_TYPES[f.type]} feat`, place(f), featFacts(f).does.map(d => FEAT_DOES[d]).join(' '));
  for (const [id, rows] of on) if (id !== 'vault' && id !== 'locked') for (const r of rows) add('items', r.e.n, r.f.magic ? r.f.rarity.map(titleOf).join(', ') : 'Everyday', { href: `#/library/${id}/${refOf(r.e.n)}`, where: RACKS.get(id).n }, r.hay);
  return out;
}

// ---------------------------------------------------------------- one rack
const SEAL = { Mundane: 'none', Common: 'common', Uncommon: 'uncommon', Rare: 'rare', 'Very Rare': 'veryrare', Legendary: 'legendary', Artifact: 'artifact', Varies: 'varies' };
const titleOf = r => (r === 'Mundane' ? 'Everyday' : r === 'Varies' ? 'It varies' : r);
function rack(K, rows, at, { view, setTitle, DB }) {
  setTitle(K.n); const hides = new Map(K.id === 'locked' ? dmItems().map(i => [i.name, [...String(i.where || '').matchAll(/\*\*([^*]+?):\*\*/g)].map(m => m[1])]) : []);
  const groups = new Map(), put = (k, r) => groups.set(k, [...(groups.get(k) || []), r]), chests = K.id === 'locked';
  for (const r of rows) for (const k of chests ? (hides.get(r.e.n)?.length ? new Set(hides.get(r.e.n)) : [r.e.o.book || 'Other']) : [r.f.rarity[0]]) put(k, r);
  const order = [...groups.keys()].sort(chests ? cmp : (a, b) => RARITY.indexOf(a) - RARITY.indexOf(b));
  const line = r => [...KIND.items.line(r.f, r.e.o)].filter(x => x && x !== r.e.o.rarity && !(chests && x === r.e.o.book)).join(' · ');
  const tag = r => `<li data-hay="${esc(plain(`${r.e.n} ${r.f.rarity.join(' ')} ${line(r)}`))}"><button type="button" class="gl-tag" data-n="${esc(r.e.n)}"><i class="gl-seal ${SEAL[r.f.rarity[0]] || 'varies'}"></i>${itemArt(r.e.o)}<strong>${esc(r.e.n)}</strong><span>${esc(line(r))}</span></button></li>`;
  view.innerHTML = `<section class="page library gl gl-inside"><div class="gl-below"><nav class="crumbs"><a href="#/library?at=${K.id}">‹ Back to ${K.id.startsWith('diy-') ? 'the DIY floor' : 'the cellar'}</a></nav>
    <header class="gl-top">${furniture(K.id)}<div><p>${esc(K.room)}</p><h1>${esc(K.n)}</h1><p>${esc(K.say)}</p><form autocomplete="off">${rows.length > 8 ? `<input type="search" name="q" placeholder="Look through ${many(rows.length, 'thing')}" aria-label="Look through ${esc(K.n)}">` : ''}</form></div></header>
    ${order.map(k => { const l = groups.get(k).sort((a, b) => cmp(a.e.n, b.e.n)), list = `<ul class="gl-tags">${l.map(tag).join('')}</ul>`; return chests ? `<details class="gl-chest"><summary>${esc(k)} <small>${many(l.length, 'thing')}</small></summary>${list}</details>` : `<section><h2>${order.length > 1 || k !== 'Mundane' ? `${titleOf(k)} <small>${l.length}</small>` : ''}</h2>${list}</section>`; }).join('')}
    <p class="gl-none" hidden>Nothing like that here.</p></div></section>`;
  const root = view.firstElementChild, find = root.querySelector('[name=q]');
  const open = async n => {
    const addr = `#/library/${K.id}/${refOf(n)}`, back = `#/library/${K.id}`, r = rows.find(x => x.e.n === n), also = chests || K.id !== 'vault' ? '' : `<a class="btn small" href="#/library/${rackOf(r.e.o, r.f)}">${esc(RACKS.get(rackOf(r.e.o, r.f)).n)}</a>`;
    history.replaceState(null, '', addr); await showItem(DB, { name: n }, `<p class="gl-more">${star('item', n)}${also}<a class="btn small" href="#/items?q=${encodeURIComponent(n)}">Find it on the Items page</a></p>`);
    if (location.hash === addr) history.replaceState(null, '', back);
  };
  root.addEventListener('click', e => { const b = e.target.closest('.gl-tag'); if (b) open(b.dataset.n); });
  root.addEventListener('submit', e => e.preventDefault());
  find?.addEventListener('input', () => {
    const w = plain(find.value).split(/\s+/).filter(Boolean); let n = 0;
    for (const li of root.querySelectorAll('.gl-tags li')) { li.hidden = !w.every(x => li.dataset.hay.includes(x)); if (!li.hidden) n++; }
    for (const s of root.querySelectorAll('.gl-below > section, .gl-chest')) { s.hidden = !s.querySelector('li:not([hidden])'); if (s.tagName === 'DETAILS') s.open = !!w.length; }
    root.querySelector('.gl-none').hidden = n > 0;
  });
  const one = at && rows.find(r => refOf(r.e.n) === at); if (one) open(one.e.n);
}
