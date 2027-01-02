// A bubble's cork board: its page of text, what's inside it, and everything pinned to it.
import { usesOf } from '../together/options.js';
import { esc } from '../shared/text.js';
import { PINS, TYPES, COLORS, webLink } from '../shared/savedrules.js';
import { icon, btn, menu, gestures, say, dots, shrink, calm, trail, ask } from '../shared/ui.js';
import { pageLink, bookNamed } from '../shared/bookpdf.js';
import { bubblePage } from './dm.js';
import { player, play } from '../shared/music.js';
import { colorOf } from './storymap.js';
import { startFight, trackerView, runningIn, rollsBox, rollsClick } from '../../worlds/dnd/combat/tracker.js';
import { fightsBox, fightsReady, editFight, over, showStats } from '../../worlds/dnd/combat/fights.js';
import { itemsBox, itemsClick, purseHtml, purseClick } from '../../worlds/dnd/items/shops.js';
import { pasteBlock, copyBlock, parse, write as asText } from './blocks.js';
import { makeTemplate } from './templates.js';
import { folkRow } from './folk.js';
import { ownBlocksHtml } from './statlink.js';
import { boardMinis, showPrintList } from './printlist.js';
import { partyBox } from '../../worlds/dnd/characters/fellow.js';
import { spotPart, spotPress } from '../maps/play.js';

export const WIDE = { note: 220, list: 240, picture: 340, sheet: 260, creature: 250, spell: 240, music: 260, link: 250, bubble: 220 };
const ICON = { note: 'edit', list: 'list', picture: 'map', sheet: 'copy', creature: 'eye', spell: 'mark', music: 'play', link: 'out', bubble: 'pin' };
const tilt = id => ((id.charCodeAt(1) * 7 + id.charCodeAt(3)) % 5) - 2;
const bare = t => t.replace(/[*_#]|\[\[|\]\]/g, '');
const acOf = c => (Array.isArray(c.ac) ? c.ac[0]?.value ?? c.ac[0] : c.ac?.value ?? c.ac), hpOf = c => c.hp?.average ?? c.hp;
const sorter = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare;

export function boardView(S, host, id) {
  const { edit } = S, root = !id, get = () => S.by.get(id), cam = (S.cams[`b${id}`] ||= { x: 0, y: 0, k: 0 });
  const on = id && edit && S.dm ? runningIn(S) : null, fighting = on?.d.from === id;      // the DM runs a fight in here. When one starts or ends, story.js builds the page anew
  let sel = '', tie = null, editing = '', col = S.col ?? innerWidth < 760, dead = false, late = false, moved = null;
  host.innerHTML = `<nav class="st-crumbs" aria-label="Where you are"></nav><div class="bd-head"></div><div class="bd-party" hidden></div>
    <div class="bd${fighting ? ' fighting' : ''}"><div class="bd-main">${fighting ? '<div class="bd-fight"></div>' : ''}<div class="bd-wall">
      <div class="bd-bar">${edit ? `<button type="button" data-do="note" class="main">${icon('plus')} Sticky note</button><button type="button" data-do="add" aria-haspopup="menu">${icon('pin')} Pin something else</button><button type="button" data-do="tie" aria-pressed="false">${icon('string')} Tie a string</button>` : ''}<button type="button" data-do="tidy" aria-haspopup="menu">${icon('tidy')} Sort</button><button type="button" data-do="col">${icon('list')} <span></span></button></div><div class="bd-folk" hidden></div>
      <div class="cork" tabindex="-1" role="region" aria-label="Cork board"><div class="plane"><svg class="yarn"></svg><div class="pins"></div></div><p class="st-tip" hidden></p><div class="cork-empty" hidden></div>
        <div class="st-zoom">${btn('in', 'plus', 'Zoom in')}${btn('out', 'minus', 'Zoom out')}${btn('fit', 'fit', 'See everything')}</div></div></div></div>
      <div class="bd-right">${fighting ? '<aside class="tr-side card" aria-label="The one you chose"></aside>' : ''}<aside class="bd-side" aria-label="About this bubble"></aside></div></div><input type="file" accept="image/*" multiple hidden>`;
  const $ = s => host.querySelector(s), cork = $('.cork'), plane = $('.plane'), pinsEl = $('.pins'), yarn = $('.yarn'), side = $('.bd-side'), tip = $('.st-tip'), file = $('input[type=file]');
  const pins = () => S.pins.get(id) || [], pin = p => S.items.get(p), el = p => pinsEl.querySelector(`[data-p="${p}"]`), mine = p => edit && S.can(pin(p));
  const setTip = t => { tip.textContent = t; tip.hidden = !t; };
  const pictures = box => { for (const i of box.querySelectorAll('img[data-pic]')) { const now = S.pic(i.dataset.pic, u => { if (u) i.src = u; else i.closest('.shot')?.classList.add('lost'); }); if (now) i.src = now; } };

  // ---- the heading
  function head() {
    const b = get(), path = []; for (let at = b?.up; at; at = S.by.get(at).up) path.unshift(S.by.get(at));
    $('.st-crumbs').innerHTML = trail([`<a href="${S.href()}">The whole story</a>`, ...path.map(x => `<a href="${S.href(x.id)}">${esc(x.d.name)}</a>`), b ? `<span>${esc(b.d.name)}</span>` : '<span>Front board</span>']);
    if (!b) { $('.bd-head').innerHTML = `<div><h2>Front board</h2><p class="hint">For things about the whole story: house rules, the calendar, what happened last time.</p>${S.dm && S.edit ? boardMinis([...S.by.values()].map(x => x.d), S.DB) : ''}</div>`; return; }
    $('.bd-head').innerHTML = `${b.d.face ? `<img class="bd-face" alt="" data-pic="${b.d.face}">` : `<i class="bd-dot" style="--c:${colorOf(b.d)}"></i>`}<div><h2>${esc(b.d.name)}</h2>
      <p class="hint">${[TYPES[b.d.type], b.d.aka && `also called ${esc(b.d.aka)}`, b.d.when && esc(b.d.when), b.owner !== S.me ? `by ${esc(S.whose(b.owner))}` : ''].filter(Boolean).join(' · ')} ${b.d.tags.map(t => `<a class="tag" href="${S.journal({ tag: t })}">${esc(t)}</a>`).join(' ')}</p></div>
      <div class="bd-do">${edit && S.can(b) ? `<button type="button" class="btn small see${b.see === 'none' ? ' shut' : ''}" data-do="see" title="Who can see it">${icon(b.see === 'none' ? 'shut' : 'eye')} ${esc(S.who(b))}</button><button type="button" class="btn small" data-do="details">${icon('edit')} Details</button>${S.dm ? `<button type="button" class="btn small" data-do="template" title="Put this bubble and everything in it in your template list, to add to any campaign">${icon('copy')} Make it a template</button><button type="button" class="btn small" data-do="copy" title="This bubble and what’s inside it as text, to paste into another campaign or send to someone">${icon('copy')} Copy as a block</button>` : ''}` : ''}<a class="btn small" href="${S.href('', id)}">${icon('map')} Show on the map</a>${S.ribbon('bubble', id, b.d.name)}</div>`;
    pictures($('.bd-head'));
  }

  // ---- the people in it, with their stats. In a fight the tracker shows them
  function people() { const el = $('.bd-folk'), at = el.scrollLeft, t = id && !fighting ? folkRow(S, id, colorOf) : ''; el.innerHTML = t; el.hidden = !t; el.scrollLeft = at; }

  // ---- the party bubble shows who's in the party and what they can do
  let crew = '';
  function party() {
    const el = $('.bd-party'), b = get(), t = S.dmsOwn(b) && b.d.party && !S.book.demo ? partyBox(S, () => !dead && party()) : ''; if (t === crew) return; crew = t;
    const open = !!el.querySelector('details[open]'); el.innerHTML = t; el.hidden = !t; if (open) el.querySelector('details')?.setAttribute('open', '');
  }

  // ---- the page beside the board
  let toShop = /\?shop\b/.test(location.hash);      // straight to what's for sale, from the live table
  function aside() {
    const b = get(), can = b && edit && S.can(b), kids = S.kids.get(id) || [], ties = b ? S.strings.filter(t => (t.d.a === id || t.d.b === id) && S.by.has(t.d.a === id ? t.d.b : t.d.a)) : [], said = b ? (S.mentions().get(id) || []).filter(m => m.it.up !== id || m.it.kind === 'b') : [];
    const text = (k, title, none) => (b.d[k] || can ? `<section class="t-${k}"><h3>${title}${can ? ` <button type="button" class="linklike" data-write="${k}">${b.d[k] ? 'Edit' : 'Write'}</button>` : ''}</h3><div class="rich" data-rich="${k}">${b.d[k] ? '' : `<p class="hint">${none}</p>`}</div></section>` : '');
    const from = S.camps.find(c => c.id === S.camp)?.from, pg = b && S.dm && S.edit ? bubblePage(from, b.d.src, () => side.isConnected && aside()) : 0, link = pg ? pageLink(from, pg, `📖 Open your book at page ${pg}`) : '';
    side.innerHTML = `${link ? `<p class="bd-page">${link}</p>` : ''}${b && S.dm && S.can(b) ? ownBlocksHtml(b.d, S.DB, esc, s => (S.DB.art?.[s] && S.thumb ? S.thumb(s) : ''), S.pins.get(b.id) || []) : ''}${b && can && S.dm && b.d.src && !S.book.demo ? '<p class="fg-do" data-inmap></p>' : ''}${b && can && S.dm ? `${b.d.read ? text('read', 'Read aloud', '') : ''}${fightsBox(S, b, can)}` : ''}${b ? text('text', 'About', S.dm ? 'The page players read once you show them this bubble.' : 'Nothing written yet.') + (can ? text('secret', 'Only you see this', S.dm ? 'Plans, secrets, what’s really going on.' : 'Your own thoughts about it.') + (S.dm && !b.d.read ? text('read', 'Read aloud', 'Words for you to read out when they get here. Only you see them.') : '') : '') : ''}
      ${b?.d.party ? purseHtml(S, b, S.dm && S.edit) : ''}${b && can && S.dm ? revealBox(b) + rollsBox(S, b, bookNamed(from)?.name || '') : ''}${b ? itemsBox(S, b, can) : ''}${placed(b) ? spotPart({ game: 'dnd', camp: S.camp, node: id, at: '#/mapbuilder' }) : ''}
      <section><h3>${b ? 'Inside' : 'The biggest bubbles'}${edit ? ' <button type="button" class="linklike" data-do="inside">Add a bubble</button>' + (b && S.dm && can && S.team && usesOf(S.team().game, S.team().camp).guide ? ' <button type="button" class="linklike" data-do="beat">Put it in the story guide</button>' : '') + (S.dm ? ' <button type="button" class="linklike" data-do="paste">Add a template</button>' : '') : ''}</h3>${kids.length ? `<div class="chips">${kids.slice().sort((x, y) => sorter(x.d.name, y.d.name)).map(k => `<a class="chip-b${S.can(k) && k.see === 'none' ? ' secret' : ''}" style="--c:${colorOf(k.d)}" href="${S.href(k.id)}" data-wl="${k.id}">${esc(k.d.name)}</a>`).join('')}</div>` : '<p class="hint">Nothing inside yet.</p>'}</section>
      ${b && (ties.length || edit) ? `<section><h3>Strings${edit ? ' <button type="button" class="linklike" data-do="tieb">Tie one</button>' : ''}</h3>${ties.length ? `<ul class="st-ties">${ties.map(t => { const from = t.d.a === id, o = S.by.get(from ? t.d.b : t.d.a), link = `<a href="${S.href(o.id)}" data-wl="${o.id}">${esc(o.d.name)}</a>`; return `<li><i style="background:${COLORS[t.d.color] || '#9b3b2a'}"></i>${t.d.label ? (from ? `${esc(t.d.label)} ${link}` : `${link} ${esc(t.d.label)} this`) : link}${edit && S.can(t) ? ` <button type="button" class="linklike" data-tie="${t.id}">Change</button>` : ''}</li>`; }).join('')}</ul>` : '<p class="hint">Not tied to anything yet.</p>'}</section>` : ''}
      ${said.length ? `<section><h3>Mentioned in</h3><ul class="said">${said.map(({ it, said: t }) => `<li><a href="${S.hrefOf(it)}">${esc(S.nameOf(it))}</a> <span>${esc(t)}</span></li>`).join('')}</ul></section>` : ''}`;
    for (const r of side.querySelectorAll('[data-rich]')) { const t = b.d[r.dataset.rich]; if (t) S.rich(r, t, id); } if (b && can) fightsReady(S, side, id);
    if (toShop && side.querySelector('.shop')) { toShop = false; const see = () => side.querySelector('.shop')?.scrollIntoView({ block: 'start' }); see(); setTimeout(see, 400); }
    const inmap = side.querySelector('[data-inmap]'), book1 = inmap && S.camps.find(c => c.id === S.camp)?.from; if (book1) import('../maps/placebutton.js').then(({ placeButtons }) => placeButtons(inmap, b, book1, S.camp)).catch(() => {});
  }
  /** A bubble that can have a battle map: not somebody or something you carry, and only for whoever runs the campaign. */
  const placed = b => b && S.dm && edit && !S.book.demo && !['person', 'group', 'item'].includes(b.d.type);
  /** The places this bubble's text names: a tick shows one on the players' map once the party learns of it. Only that bubble, never what's in it. */
  function revealBox(b) {
    const up = x => { const o = []; for (let at = S.by.get(x)?.up; at && S.by.has(at) && !o.includes(at); at = S.by.get(at).up) o.push(at); return o; }, mine = new Set([b.id, ...up(b.id)]), place = x => S.by.get(x)?.kind === 'b' && S.by.get(x).d.type === 'place' && S.can(S.by.get(x)), got = new Map();
    const add = (t, why) => { if (place(t) && !mine.has(t) && (!got.has(t) || !why)) got.set(t, why); };
    for (const [t, ms] of S.mentions()) if (ms.some(m => m.it.id === b.id || m.it.up === b.id && m.it.kind === 'p')) { if (place(t)) add(t, ''); else if (S.by.get(t)?.kind === 'b') { const home = up(t).find(place); if (home) add(home, S.by.get(t).d.name); } }      // a place it names, or the place where someone it names is
    for (const s of S.strings) { const o = s.d.a === b.id ? s.d.b : s.d.b === b.id ? s.d.a : ''; if (o) add(o, ''); }
    if (!got.size) return '';
    const list = [...got].map(([t, why]) => [S.by.get(t), why]).sort((x, y) => sorter(x[0].d.name, y[0].d.name));
    return `<section class="t-reveal"><h3>${icon('eye')} Places this leads to</h3><p class="hint">Tick a place when the party learns of it. It appears on their map with its name and its About page. What’s inside it and your notes stay hidden.</p>${list.map(([p, why]) => `<label class="tick"><input type="checkbox" data-reveal="${p.id}" ${p.see !== 'none' ? 'checked' : ''}> ${esc(p.d.name)}${why ? ` <small class="hint">(where ${esc(why)} is)</small>` : ''}</label>`).join('')}</section>`;
  }
  /** Writing on the page. It saves as you type, and one Undo takes back the whole edit. */
  function write(k) {
    const r = side.querySelector(`[data-rich="${k}"]`); editing = k; side.querySelector(`[data-write="${k}"]`).textContent = 'Done';
    r.innerHTML = `<textarea rows="8" maxlength="20000" aria-label="${{ text: 'About', read: 'Read aloud' }[k] || 'Only you see this'}"></textarea><p class="hint">Names of other bubbles turn into links. **bold**, - lists, # headings. [[A new name]] offers to make a bubble.</p>`;
    const t = r.firstElementChild, once = {}; t.value = S.book.get(id).d[k] || ''; if (k === 'read') t.maxLength = 6000; S.typing(t, v => S.put({ id, d: { [k]: v } }, once), true); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
    t.addEventListener('blur', () => setTimeout(() => { if (editing === k && !dead) { editing = ''; late = false; calm(refresh); } }, 180));
    t.addEventListener('keydown', e => { if (e.key === 'Escape') t.blur(); });
  }

  // ---- what's pinned
  const foot = p => {
    const t = [p.d.when && `<span>${esc(p.d.when)}</span>`, ...p.d.tags.map(x => `<a class="tag" href="${S.journal({ tag: x })}">${esc(x)}</a>`), p.owner !== S.me && `<span>from ${esc(S.whose(p.owner))}</span>`, edit && S.can(p) && `<button type="button" class="seen${p.see === 'none' ? ' shut' : ''}" data-see="${p.id}" title="Who can see this">${icon(p.see === 'none' ? 'shut' : 'eye')} ${esc(S.who(p))}</button>`].filter(Boolean);
    return t.length ? `<footer>${t.join(' ')}</footer>` : '';
  };
  const card = (pic, name, line, href, extra = '') => `<div class="pc">${pic}<div><h4>${href ? `<a href="${href}">${esc(name)}</a>` : esc(name)}</h4><p>${line}</p></div></div>${extra}`;
  function body(p) {
    const d = p.d, title = d.title ? `<h4>${esc(d.title)}</h4>` : '', more = d.text ? `<div class="rich" data-t="${p.id}"></div>` : '';
    switch (d.t) {
      case 'note': return `${title}${more || (title ? '' : '<p class="hint">Empty note</p>')}`;
      case 'list': return `${title || '<h4>Checklist</h4>'}<ul class="check">${d.items.map((i, n) => `<li><label class="${i.done ? 'done' : ''}"><input type="checkbox" data-tick="${n}" ${i.done ? 'checked' : ''} ${edit && S.can(p) ? '' : 'disabled'}> <span data-item="${n}"></span></label></li>`).join('')}</ul>${edit && S.can(p) ? '<form class="more"><input maxlength="300" placeholder="Add a line" aria-label="Add a line"></form>' : ''}`;
      case 'picture': return `<div class="shot" style="aspect-ratio:${d.pw}/${d.ph}"><img alt="${esc(d.title || 'Picture')}" data-pic="${d.plan ? `plan:${p.id}` : d.pic}">${d.marks.map(m => `<i class="dot${m.hid ? ' hid' : ''}" style="left:${(m.x * 100).toFixed(2)}%;top:${(m.y * 100).toFixed(2)}%" title="${esc(m.label || S.by.get(m.to)?.d.name || '')}"></i>`).join('')}</div>${title}${more}${d.dm ? `<div class="dm-note"><small>Only you see this</small><div class="rich" data-dm="${p.id}"></div></div>` : ''}<button type="button" class="go" data-look="${p.id}">${icon('fit')} Open it big${d.marks.length ? ` (${d.marks.length} ${d.marks.length === 1 ? 'place' : 'places'} marked)` : ''}</button>`;
      case 'sheet': { const c = S.sheet(d.char, again); return card(c?.thumb || '<div class="thumb empty">?</div>', c?.name || d.title || 'A character', esc(c?.line || d.line), c ? `#/players/c/${d.char}` : '', c ? c.scores : '<p class="hint">Only its player and the DM can open this sheet.</p>') + more; }
      case 'creature': { const c = S.DB.bySlug[d.ref]; return c ? card(S.thumb(c.slug), c.name, `${esc(`${c.size} ${c.type}`)}<br>CR ${esc(c.crLabel)} · AC ${esc(String(acOf(c)))} · HP ${esc(String(hpOf(c)))}`, `#/m/${c.slug}`) + more : '<p class="hint">That creature isn’t in the book any more.</p>'; }
      case 'spell': { const s = S.spell(d.ref, again); return card(`<div class="thumb empty">${s?.l || '✦'}</div>`, s?.n || d.title || d.ref, s ? esc([s.l ? `Level ${s.l}` : 'Cantrip', s.s, s.t, s.r].filter(Boolean).join(' · ')) : 'Spell', `#/spells/${d.ref}`) + more; }
      case 'music': { const k = player(d.url); return `<div class="pc"><button type="button" class="playb" data-play="${p.id}" aria-label="Play ${esc(d.title || 'this')}">${icon(k ? 'play' : 'out')}</button><div><h4>${esc(d.title || 'Music')}</h4><p>${k ? k.kind : 'Opens in a new tab'}</p></div></div>${more}`; }
      case 'link': { let h = ''; try { h = new URL(d.url).hostname.replace(/^www\./, ''); } catch { /* no address yet */ } return `<h4>${d.url ? `<a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.title || h)}</a>` : esc(d.title || 'A link')}</h4><p class="hint">${esc(h)}</p>${more}`; }
      default: { const o = S.by.get(d.to); return o ? `<div class="pc"><i class="bd-dot" style="--c:${colorOf(o.d)}"></i><div><h4><a href="${S.href(o.id)}" data-wl="${o.id}">${esc(o.d.name)}</a></h4><p>${TYPES[o.d.type]}</p></div></div>${o.d.text ? `<p class="some">${esc(bare(o.d.text).slice(0, 160))}${o.d.text.length > 160 ? '…' : ''}</p>` : ''}${more}` : '<p class="hint">That bubble is gone.</p>'; }
    }
  }
  const tools = p => { if (!edit) return ''; const can = S.can(p); return `<div class="pin-do">${can ? btn('edit', 'edit', 'Edit') + btn('color', 'drop', 'Colour') : ''}${btn('more', 'more', 'More')}${can || S.dm ? btn('bin', 'bin', 'Delete') : ''}</div>${can ? '<i class="grip" title="Drag to resize"></i>' : ''}`; };
  function draw() {
    if (dead) return; const list = pins(), was = document.activeElement?.closest?.('.pin')?.dataset.p; if (sel && !pin(sel)) sel = '';
    pinsEl.innerHTML = (col ? list.slice().sort((a, b) => a.d.y - b.d.y || a.d.x - b.d.x) : list).map(p => `<article class="pin p-${p.d.t}${p.id === sel ? ' on' : ''}${edit && S.can(p) && p.see === 'none' ? ' secret' : ''}${tie === p.id ? ' from' : ''}" data-p="${p.id}" tabindex="0" aria-label="${esc(`${PINS[p.d.t]}: ${S.nameOf(p)}`)}" style="left:${p.d.x}px;top:${p.d.y}px;width:${p.d.w || WIDE[p.d.t]}px;${p.d.h && p.d.t !== 'picture' ? `min-height:${p.d.h}px;` : ''}z-index:${Math.round(p.d.z) || 0};--c:${COLORS[p.d.color] || (p.d.t === 'note' ? COLORS.yellow : '#fffdf6')};--tilt:${tilt(p.id) * 0.45}deg"><i class="tack"></i>${body(p)}${foot(p)}${tools(p)}</article>`).join('');
    for (const r of pinsEl.querySelectorAll('.rich[data-t]')) S.rich(r, pin(r.dataset.t).d.text, id); for (const r of pinsEl.querySelectorAll('[data-dm]')) S.rich(r, pin(r.dataset.dm).d.dm, id);
    for (const s of pinsEl.querySelectorAll('[data-item]')) { s.textContent = pin(s.closest('[data-p]').dataset.p).d.items[s.dataset.item].t; S.linked(s, id); }
    pictures(pinsEl); if (was) el(was)?.focus({ preventScroll: true });
    const e = $('.cork-empty'); e.hidden = list.length > 0; e.innerHTML = edit ? `<p><b>${root ? 'The front board is empty' : `Nothing is pinned to ${esc(get()?.d.name || 'this board')} yet`}.</b></p><p>${col ? 'Add a sticky note, a picture, a character sheet or a song with the buttons above.' : 'Double-click anywhere for a sticky note. You can also drop in a picture or a town map, or paste a link to a song.'}</p>` : '<p>Nothing is pinned here yet.</p>';
    const b = get(), shut = edit && S.dm && b && S.hiddenBy(b); $('.bd-note')?.remove();
    if (shut && list.some(p => p.owner === S.me && p.see !== 'none')) $('.bd-wall').insertAdjacentHTML('afterbegin', `<p class="bd-note">${icon('shut')} <span>Players can’t see what’s pinned here until you show them ${esc(shut.d.name)}.</span> <button type="button" class="linklike" data-share="${shut.id}">Show it to everyone</button></p>`);
    strings();
  }
  const again = () => { if (!dead && !editing) draw(); };

  // ---- yarn between pins
  const tackOf = p => { const e = el(p); return e && { x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + 2 }; };
  // The label goes on the part of the yarn nearest the middle that no card covers.
  function clear(a, m, b, text) {
    const half = text.length * 3.6 + 4, boxes = [...pinsEl.children].map(e => [e.offsetLeft - half, e.offsetTop - 4, e.offsetLeft + e.offsetWidth + half, e.offsetTop + e.offsetHeight + 16]);
    for (let i = 0; i <= 18; i++) for (const s of [1, -1]) { const t = 0.5 + s * i * 0.025, u = 1 - t, x = u * u * a.x + 2 * u * t * m.x + t * t * b.x, y = u * u * a.y + 2 * u * t * m.y + t * t * b.y - 6; if (!boxes.some(q => x > q[0] && x < q[2] && y > q[1] && y < q[3])) return { x, y }; }
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 4 + m.y / 2 - 6 };
  }
  function strings() {
    yarn.innerHTML = col ? '' : S.strings.filter(t => pin(t.d.a)?.kind === 'p' && pin(t.d.a).up === id && pin(t.d.b)?.up === id).map(t => {
      const a = tackOf(t.d.a), b = tackOf(t.d.b); if (!a || !b) return '';
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + Math.min(60, Math.hypot(a.x - b.x, a.y - b.y) * 0.12), path = `M${a.x} ${a.y}Q${mx} ${my} ${b.x} ${b.y}`, c = COLORS[t.d.color], at = clear(a, { x: mx, y: my }, b, t.d.label || '');
      return `<g data-s="${t.id}" class="${S.can(t) && t.see === 'none' ? 'secret' : ''}"><path class="hit" d="${path}"/><path class="cord" ${c ? `style="stroke:color-mix(in srgb, ${c} 62%, #4a2a18)"` : ''} d="${path}"/>${t.d.label ? `<text x="${at.x}" y="${at.y}">${esc(t.d.label)}</text>` : ''}</g>`;
    }).join('');
  }

  // ---- moving around the board
  const apply = () => { plane.style.transform = col ? '' : `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})`; cork.style.backgroundPosition = col ? '' : `${cam.x}px ${cam.y}px`; };
  const zoom = (f, x = cork.clientWidth / 2, y = cork.clientHeight / 2) => { const k = Math.max(0.15, Math.min(2.5, cam.k * f)); cam.x = x - ((x - cam.x) / cam.k) * k; cam.y = y - ((y - cam.y) / cam.k) * k; cam.k = k; apply(); };
  function fit() {
    const all = [...pinsEl.children]; if (!all.length || col) { Object.assign(cam, { x: 40, y: 50, k: 1 }); return apply(); }
    const x0 = Math.min(...all.map(e => e.offsetLeft)) - 30, y0 = Math.min(...all.map(e => e.offsetTop)) - 52, x1 = Math.max(...all.map(e => e.offsetLeft + e.offsetWidth)) + 30, y1 = Math.max(...all.map(e => e.offsetTop + e.offsetHeight)) + 30, W = cork.clientWidth, H = cork.clientHeight;
    cam.k = Math.max(0.2, Math.min(1, W / (x1 - x0), H / (y1 - y0))); cam.x = (W - (x1 - x0) * cam.k) / 2 - x0 * cam.k; cam.y = Math.max(0, (H - (y1 - y0) * cam.k) / 2) - y0 * cam.k; apply();
  }
  function centre(p) { const e = el(p); if (!e) return; if (col) return e.scrollIntoView({ block: 'center' }); cam.k = Math.max(cam.k, 0.8); cam.x = cork.clientWidth / 2 - (e.offsetLeft + e.offsetWidth / 2) * cam.k; cam.y = Math.max(60, cork.clientHeight / 2 - (e.offsetHeight / 2) * cam.k) - e.offsetTop * cam.k; apply(); }
  const world = p => ({ x: (p.x - cam.x) / cam.k, y: (p.y - cam.y) / cam.k }), top = () => Math.max(0, ...pins().map(p => p.d.z)) + 1;
  /** Somewhere free for a new pin, near the middle of what's showing. */
  function room(w, h) {
    const boxes = (col ? pins().map(p => ({ x: p.d.x, y: p.d.y, w: p.d.w || WIDE[p.d.t], h: p.d.h || 180 })) : [...pinsEl.children].map(e => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }))), c = col ? { x: 0, y: Math.max(0, ...boxes.map(q => q.y + q.h)) + h / 2 + 30 } : world({ x: cork.clientWidth / 2, y: cork.clientHeight / 2 }), free = (x, y) => boxes.every(q => x > q.x + q.w + 14 || x + w + 14 < q.x || y > q.y + q.h + 18 || y + h + 18 < q.y);
    for (let d = 0; d < 2600; d += 45) for (let i = 0, n = Math.max(1, Math.round(d / 14)); i < n; i++) { const a = (i / n) * 2 * Math.PI, x = c.x - w / 2 + d * Math.cos(a) * 1.3, y = c.y - h / 2 + d * Math.sin(a); if (free(x, y)) return { x: Math.round(x), y: Math.round(y) }; }
    return { x: Math.round(c.x), y: Math.round(c.y) };
  }
  function pinIt(t, at, d = {}) {
    const place = at ? { x: Math.round(at.x - WIDE[t] / 2), y: Math.round(at.y - 10) } : room(d.w || WIDE[t], t === 'picture' ? ((d.w || WIDE.picture) * d.ph) / d.pw + 70 : 170), p = S.newPin(id, t, { ...place, z: top(), ...d }); sel = p; draw();
    const e = el(p); if (!at && e && !col) { const x = e.offsetLeft * cam.k + cam.x, y = e.offsetTop * cam.k + cam.y; if (x < 0 || y < 0 || x + e.offsetWidth * cam.k > cork.clientWidth || y + e.offsetHeight * cam.k > cork.clientHeight) fit(); } if (col) e?.scrollIntoView({ block: 'center' });
    return p;
  }
  async function add(t, at) {
    if (t === 'note') return editNote(pinIt('note', at));
    if (t === 'picture') { file.at = at; return file.click(); }
    const d = await S.askPin(t); if (d && !dead) pinIt(t, at, d);
  }
  async function addFiles(files, at) {
    const list = [...files].filter(f => f.type.startsWith('image/')); if (!list.length) return say('Only pictures can be pinned here.');
    for (const [i, f] of list.entries()) {
      say(list.length > 1 ? `Adding picture ${i + 1} of ${list.length}…` : 'Adding the picture…');
      try {
        const { blob, w, h } = await shrink(f), pic = await S.book.addPicture(blob), name = f.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ').trim(); if (dead) return;
        pinIt('picture', at && { x: at.x + i * 40, y: at.y + i * 40 }, { pic, pw: w, ph: h, title: /^(image|img|screenshot|photo|dsc|pxl)?[\s\d]*$/i.test(name) ? '' : name.slice(0, 120) }); say(list.length > 1 ? `${i + 1} of ${list.length} pictures pinned.` : 'Picture pinned.');
      } catch (e) { return say(e.status === 0 ? 'No connection, so the picture couldn’t be saved. Try again when you’re online.' : e.message); }
    }
  }

  // ---- editing
  function editNote(p) {
    const e = el(p), it = S.book.get(p); if (!e || !it || !mine(p)) return; sel = p; editing = p; e.classList.add('writing');
    e.innerHTML = `<i class="tack"></i><input class="nt" maxlength="120" placeholder="Title (you can skip it)" aria-label="Title"><textarea class="nx" maxlength="20000" aria-label="Note" placeholder="Write something. Names of bubbles turn into links."></textarea>${dots(it.d.color || 'yellow', S.names, false)}<p><button type="button" class="btn small primary" data-do="done">Done</button></p>`;
    const t = e.querySelector('.nt'), x = e.querySelector('.nx'), once = {}; t.value = it.d.title; x.value = it.d.text; S.typing(x, v => S.put({ id: p, d: { text: v } }, once), true); S.typing(t, v => S.put({ id: p, d: { title: v } }, once));
    const done = () => { if (editing !== p || dead) return; for (const i of [t, x]) i.dispatchEvent(new Event('change')); editing = ''; late = false; const n = S.book.get(p); if (n && !n.d.text.trim() && !n.d.title.trim()) S.book.remove(p, { undo: false }); S.refresh(); calm(refresh); };
    e.querySelector('.dots').addEventListener('mousedown', q => q.preventDefault()); e.querySelector('.dots').addEventListener('click', q => { const c = q.target.dataset.color; if (!c) return; S.put({ id: p, d: { color: c } }, once); e.style.setProperty('--c', COLORS[c]); e.querySelectorAll('.dots button').forEach(z => z.classList.toggle('on', z.dataset.color === c)); });
    e.addEventListener('focusout', () => setTimeout(() => { if (!e.contains(document.activeElement)) done(); }, 150)); e.addEventListener('keydown', k => { if (k.key === 'Escape' || (k.key === 'Enter' && (k.ctrlKey || k.metaKey))) { k.preventDefault(); k.stopPropagation(); done(); } }); e.querySelector('[data-do=done]').addEventListener('click', done);
    (it.d.text || !it.d.title ? x : t).focus({ preventScroll: !col });
  }
  const look = p => S.look(p);
  const change = async p => { const it = pin(p); if (it.d.t === 'note') return editNote(p); const d = await S.askPin(it.d.t, it); if (d) S.put({ id: p, d }); };
  const open = p => { const it = pin(p); if (!it) return; if (it.d.t === 'picture') return look(p); if (it.d.t === 'bubble' && S.by.has(it.d.to)) return S.go(it.d.to); if (mine(p)) change(p); };
  const seePin = async p => { const it = pin(p), v = await S.askSee(it, S.nameOf(it)); if (v) S.put({ id: p, see: v.see }); };
  async function moveTo(p) { const to = await S.pickBubble('Move it to another board', { front: true, skip: id }); if (to === null) return; S.put({ id: p, up: to, d: S.freePlace(to) }); say(`Moved to ${to ? S.by.get(to).d.name : 'the front board'}.`, 'Undo', () => S.undo()); }
  function pinMenu(p, x, y) {
    const it = pin(p), can = mine(p), d = it.d, opens = { picture: ['Open it big', () => look(p), { icon: 'fit' }], music: ['Play', () => play(d.url, d.title), { icon: 'play' }] }[d.t];
    menu(x, y, [...(opens ? [opens] : []), ...(can ? [['Edit', () => change(p), { icon: 'edit' }], ['Tags and date', () => S.tagPin(p), { icon: 'mark' }], ['Who can see it', () => seePin(p), { icon: 'eye' }], ['Bring to the front', () => S.put({ id: p, d: { z: top() } }), { icon: 'front' }], ['Make a copy', () => { sel = S.newPin(id, d.t, { ...structuredClone(d), x: d.x + 26, y: d.y + 26, z: top() }); draw(); }, { icon: 'copy' }], ['Move to another board', () => moveTo(p), { icon: 'out' }]] : []),
      ...(edit && !col ? [['Tie a string from here', () => setTie(p), { icon: 'string' }]] : []), ...(edit && (can || S.dm) ? ['-', ['Delete', () => S.remove(p), { icon: 'bin', danger: true }]] : [])]);
  }
  const setTie = v => { tie = v; cork.classList.toggle('tying', v !== null); $('[data-do=tie]')?.setAttribute('aria-pressed', String(v !== null)); setTip(v === null ? '' : v ? 'Now pick what to tie it to. Esc stops.' : 'Pick the first thing, then the one to tie it to. Esc stops.'); draw(); };
  const tied = p => { if (!tie) return setTie(p); if (p === tie) return; const a = tie; setTie(null); S.tieDialog({ a, b: p, up: id }); };
  const choose = a => { if (a === sel) return open(a); sel = a; for (const x of pinsEl.children) x.classList.toggle('on', x.dataset.p === a); el(a)?.focus({ preventScroll: true }); };

  // ---- fingers and mouse
  const kinds = at => Object.entries(PINS).filter(([k]) => k !== 'note').map(([k, n]) => [n, () => add(k, at), { icon: ICON[k] }]);
  gestures(cork, {
    skip: e => col || (e.type === 'wheel' ? e.target.matches('textarea') && e.target.scrollHeight > e.target.clientHeight : !!e.target.closest('input, textarea, select, .st-zoom, .pin-do, .dots, .writing button')),
    what: e => { const a = e.target.closest('.pin'); if (!a || a.classList.contains('writing') || tie !== null || !mine(a.dataset.p)) return null; return { p: a.dataset.p, grip: !!e.target.closest('.grip') }; },
    pan: (dx, dy) => { cam.x += dx; cam.y += dy; apply(); }, zoom, wheelPans: true,
    grab: t => { const e = el(t.p); moved = { x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }; e.classList.add('up'); },
    drag: (dx, dy, p, t) => {
      const e = el(t.p); if (!e) return;
      if (t.grip) { moved.w = Math.max(120, Math.min(1600, moved.w + dx / cam.k)); moved.h = Math.max(60, moved.h + dy / cam.k); e.style.width = `${moved.w}px`; if (pin(t.p).d.t !== 'picture') e.style.minHeight = `${moved.h}px`; } else { moved.x += dx / cam.k; moved.y += dy / cam.k; e.style.left = `${moved.x}px`; e.style.top = `${moved.y}px`; }
      strings();
    },
    drop: (t, g) => { el(t.p)?.classList.remove('up'); if (!g.moved) return; sel = t.p; S.put({ id: t.p, d: t.grip ? { w: Math.round(moved.w), h: Math.round(moved.h) } : { x: Math.round(moved.x), y: Math.round(moved.y), z: top() } }); },
    tap: (e, p) => {
      if (e.target.closest('a, button, label')) return;
      const s = e.target.closest('[data-s]')?.dataset.s, a = e.target.closest('.pin')?.dataset.p;
      if (tie !== null) return a ? tied(a) : undefined; if (s) return edit && S.can(S.items.get(s)) ? S.tieDialog(S.items.get(s)) : undefined;
      if (a) return editing === a ? undefined : choose(a);
      if (sel) { sel = ''; for (const x of pinsEl.children) x.classList.remove('on'); } const now = performance.now(); if (edit && now - (cork.last || -1e4) < 400) { cork.last = -1e4; add('note', world(p)); } else cork.last = now;
    },
    menu: (e, p) => {
      const r = cork.getBoundingClientRect(), a = e.target.closest?.('.pin')?.dataset.p; if (a) { if (editing === a) return; sel = a; return pinMenu(a, r.left + p.x, r.top + p.y); }
      const at = world(p); menu(r.left + p.x, r.top + p.y, [...(edit ? [['Sticky note here', () => add('note', at), { icon: 'plus' }], ...kinds(at), '-'] : []), ['See everything', fit, { icon: 'fit' }]]);
    },
  });
  cork.addEventListener('click', e => {
    const a = e.target.closest('.pin')?.dataset.p, b = e.target.closest('button'), d = b?.dataset || {};
    if (d.play) return play(pin(d.play).d.url, pin(d.play).d.title); if (d.look) return look(d.look); if (d.see) return seePin(d.see); if (d.make) return S.make(d.make, id);
    if (b?.closest('.pin-do')) {
      sel = a; const r = b.getBoundingClientRect(); if (d.do === 'edit') return change(a); if (d.do === 'bin') return S.remove(a); if (d.do === 'more') return pinMenu(a, r.left, r.bottom + 4);
      return menu(r.left, r.bottom + 4, [{ html: dots(pin(a).d.color, S.names), f: x => { if (!('color' in (x.dataset || {}))) return false; S.put({ id: a, d: { color: x.dataset.color } }); } }, ['Name the colours', () => S.keyDialog(), { icon: 'key' }]]);
    }
    if (col && a && !e.target.closest('a, button, label, input, textarea, .writing')) choose(a);      // in a column (phones) the page scrolls and pins are tapped
  });
  cork.addEventListener('change', e => { const n = e.target.dataset.tick; if (n === undefined) return; const p = e.target.closest('.pin').dataset.p, items = structuredClone(pin(p).d.items); items[n].done = e.target.checked; S.put({ id: p, d: { items } }); });
  cork.addEventListener('submit', e => { e.preventDefault(); const p = e.target.closest('.pin').dataset.p, t = e.target.firstElementChild.value.trim(); if (!t) return; S.put({ id: p, d: { items: [...pin(p).d.items, { t, done: false }] } }); el(p)?.querySelector('.more input')?.focus(); });
  cork.addEventListener('keydown', e => {
    const a = e.target.classList?.contains('pin') && e.target.dataset.p; if (!a) return; const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (e.key === 'Enter') { e.preventDefault(); if (tie !== null) tied(a); else open(a); } else if (e.key === 'Delete' && edit && (S.can(pin(a)) || S.dm)) S.remove(a); else if (step && mine(a) && !col) { e.preventDefault(); S.put({ id: a, d: { x: pin(a).d.x + step[0], y: pin(a).d.y + step[1] } }); }
  });
  cork.addEventListener('dragover', e => { if (edit && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); cork.classList.add('drop'); } }); cork.addEventListener('dragleave', () => cork.classList.remove('drop'));
  cork.addEventListener('drop', e => { cork.classList.remove('drop'); if (!edit || !e.dataTransfer.files.length) return; e.preventDefault(); const r = cork.getBoundingClientRect(); addFiles(e.dataTransfer.files, col ? null : world({ x: e.clientX - r.left, y: e.clientY - r.top })); });
  file.addEventListener('change', () => { addFiles([...file.files], file.at); file.value = ''; });
  const paste = e => {
    if (!edit || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    const files = [...e.clipboardData.files]; if (files.length) { e.preventDefault(); return addFiles(files); }
    const t = e.clipboardData.getData('text/plain').trim(); if (!t) return; e.preventDefault(); const url = /^\S+$/.test(t) && webLink(t); if (url) change(pinIt(player(url) ? 'music' : 'link', null, { url })); else pinIt('note', null, { text: t.slice(0, 20000) });
  };
  const key = e => { if (e.key === 'Escape' && tie !== null && !document.querySelector('dialog[open]')) setTie(null); }; document.addEventListener('paste', paste); document.addEventListener('keydown', key);

  // ---- sorting the board: your pins line up, group by group
  const SORTS = [['By kind', p => Object.keys(PINS).indexOf(p.d.t)], ['By colour', p => (p.d.color ? Object.keys(COLORS).indexOf(p.d.color) : 99)], ['By tag', p => p.d.tags[0] || '￿'], ['By the date on them', p => p.d.when || '￿'], ['By name', p => S.nameOf(p)], ['Newest first', p => -p.changed]];
  function sortPins(f) {
    const list = pins().map(p => ({ p, k: f(p) })).sort((a, b) => (typeof a.k === 'number' ? a.k - b.k : sorter(a.k, b.k)) || a.p.d.y - b.p.d.y); if (!list.length) return; if (col) { for (const { p } of list) pinsEl.append(el(p.id)); return; }      // in a column, only the order on the page
    const own = list.filter(({ p }) => mine(p.id)), rest = list.filter(({ p }) => !mine(p.id)).map(({ p }) => el(p.id)), gap = 28, size = ({ p }) => ({ w: el(p.id).offsetWidth, h: el(p.id).offsetHeight }); if (!own.length) return say('Only things you pinned yourself can be moved.');
    const area = own.reduce((n, o) => { const s = size(o); return n + (s.w + gap) * (s.h + gap); }, 0), wide = Math.max(720, Math.sqrt(area * Math.max(1.2, cork.clientWidth / cork.clientHeight)) * 1.1), out = []; let x = 0, y = rest.length ? Math.max(...rest.map(e => e.offsetTop + e.offsetHeight)) + 60 : 0, tall = 0;
    for (const o of own) { const { w, h } = size(o); if (x && x + w > wide) { x = 0; y += tall + gap; tall = 0; } out.push({ id: o.p.id, d: { x, y } }); x += w + gap; tall = Math.max(tall, h); }
    S.put(out); fit(); say('Sorted.', 'Undo', () => { S.undo(); fit(); });
  }

  host.addEventListener('click', async e => {
    if (e.target.closest('[data-minis]')) { showPrintList(ask, S.title || 'this campaign', [...S.by.values()].map(x => x.d), S.DB).then(() => head()); return; }
    if (id && e.target.closest('.purse') && get()?.d.party && S.dm && await purseClick(S, get(), e, S.party(), aside)) return;
    if (id && e.target.closest('.t-rolls') && get() && await rollsClick(S, get(), bookNamed(S.camps.find(c => c.id === S.camp)?.from)?.name || '', e, aside)) return;
    const b = e.target.closest('button'); if (!b || b.closest('.pins')) return; const d = b.dataset, r = b.getBoundingClientRect();
    if (d.spot) return spotPress(b, { game: 'dnd', camp: S.camp, name: get()?.d.name, foes: () => new Map(S.DB.list.map(c => [c.slug, { slug: c.slug, name: c.name, size: c.size }])), done: aside });
    if (id && itemsClick(S, id, d)) return; if (d.stat) return showStats(S, d.stat); if (d.run) return startFight(S, id, Number(d.run)); if (d.fight) return editFight(S, id, d.fight === 'new' ? -1 : Number(d.fight)); if (d.write) return editing === d.write ? document.activeElement.blur() : write(d.write); if (d.tie) return S.tieDialog(S.items.get(d.tie)); if (d.share) return S.share(d.share, 'all'); if (d.make) return S.make(d.make, id);
    switch (d.do) {
      case 'note': add('note'); break; case 'add': menu(r.left, r.bottom + 4, kinds()); break; case 'tie': if (col) { col = S.col = false; layout(); } setTie(tie === null ? '' : null); break;
      case 'tidy': menu(r.left, r.bottom + 4, SORTS.map(([n, f]) => [n, () => sortPins(f)])); break; case 'col': col = S.col = !col; layout(); break;
      case 'in': zoom(1.3); break; case 'out': zoom(1 / 1.3); break; case 'fit': fit(); break; case 'details': S.details(id); break; case 'inside': S.newBubble(id); break; case 'beat': import('../together/guide.js').then(({ addBeat }) => { const r = addBeat(S.team(), { name: get().d.name, at: id }); say(r.had ? 'It’s already in your story guide.' : 'It’s the last beat of your story guide now.', 'Open it', () => { location.hash = `${S.guideAt}/guide?beat=${r.id}`; }); }); break; case 'paste': pasteBlock(S, id); break; case 'copy': copyBlock(S, id); break; case 'template': makeTemplate(S, id, asText, parse); break;
      case 'see': { const v = await S.askSee(get(), get().d.name, { pinned: pins().some(p => mine(p.id)) }); if (v) S.share(id, v.see, v.all); break; }
      case 'tieb': { const to = await S.pickBubble(`Tie ${get().d.name} to`, { skip: id }); if (to) S.tieDialog({ a: id, b: to, up: '' }); break; }
    }
  });
  side.addEventListener('change', e => { const d = e.target.dataset; if (d.reveal) { const p = S.by.get(d.reveal); S.put({ id: p.id, see: e.target.checked ? 'all' : 'none' }); say(e.target.checked ? `${p.d.name} is on the players’ map now.` : `${p.d.name} is hidden again.`, 'Undo', () => S.undo()); return; } if (d.over) over(S, id, Number(d.over), e.target.checked); if (d.got) { const loot = structuredClone(get().d.loot); loot[d.got].got = e.target.checked; S.put({ id, d: { loot } }); } });
  function layout() { cork.classList.toggle('col', col); $('[data-do=col] span').textContent = col ? 'Show as a board' : 'Show as a column'; draw(); if (!col && !cam.k) fit(); apply(); strings(); }
  /** Something changed, here or from another person. While someone is typing, wait. */
  function refresh() { if (dead) return; fight?.refresh(); if (editing) { late = true; return; } head(); people(); party(); aside(); draw(); }
  const ro = new ResizeObserver(() => { if (!col && cam.k) strings(); }); ro.observe(pinsEl);
  const fight = fighting ? trackerView(S, $('.bd-fight'), $('.tr-side')) : null;
  head(); people(); party(); aside(); layout(); if (fight && innerWidth >= 1000) requestAnimationFrame(() => $('.bd').scrollIntoView({ block: 'start' })); if (S.jump) { sel = S.jump; S.jump = ''; el(sel)?.classList.add('on'); centre(sel); }
  return { refresh, busy: () => cork.classList.contains('dragging'), end() { dead = true; fight?.end(); ro.disconnect(); document.removeEventListener('paste', paste); document.removeEventListener('keydown', key); } };
}
