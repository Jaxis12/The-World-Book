// The detective board: papers and photos on cork, joined by red string. The whole wall, a chapter and a single paper all use it. A paper of the book
// is drawn from web.js; everything else is pinned by the people playing. Carried over from Teens in Space's board.js, which has it from D&D.
import { esc } from '../../js/shared/text.js';
import { TYPES, COLORS, webLink } from '../../js/shared/savedrules.js';
import { icon, btn, menu, gestures, say, dots, shrink, calm, trail } from '../../js/shared/ui.js';
import { player, play } from '../../js/shared/music.js';
import { get as look1, picOf, href as bookHref, brief, link, ticked } from './data.js';
import { mark, clueId } from './table.js';
import { tilt } from './web.js';
import { spotPart, spotPress } from '../../js/maps/play.js';

const colorOf = d => COLORS[d.color] || '#b9a98a', KIND = { folder: 'Chapter', place: 'Place', scene: 'Scene', event: 'Event', setting: 'Background', photo: 'Person', paper: 'Handout' }, DONE = { ch: ['Show it to the players', 'Hide it again'], pl: ['They’ve been here', 'Not visited after all'], ha: ['Give it to the players', 'Take it back'], pe: ['They’ve met', 'Not met after all'] };
const typeName = t => KIND[t] || TYPES[t] || 'Paper', bookPage = ref => { const [k, id] = ref.split('~'); return { ch: `#/coc/story/${id}`, pl: bookHref('p', id), ha: bookHref('h', id), pe: bookHref('n', id) }[k]; };
/** What can be pinned. */
export const PINS = { note: 'Note', list: 'Checklist', picture: 'Picture or map', sheet: 'Investigator', music: 'Music', link: 'Web link', bubble: 'Card for another paper' };
export const WIDE = { note: 220, list: 240, picture: 340, sheet: 260, music: 260, link: 250, bubble: 220 };
const ICON = { note: 'edit', list: 'list', picture: 'map', sheet: 'copy', music: 'play', link: 'out', bubble: 'pin' };
const bare = t => t.replace(/[*_#]|\[\[|\]\]/g, '');
const sorter = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare;

export function boardView(S, host, id) {
  const { edit } = S, root = !id, get = () => S.by.get(id), cam = (S.cams[`b${id}`] ||= { x: 0, y: 0, k: 0 });
  let sel = '', tie = null, editing = '', col = S.col ?? (innerWidth < 760 && !S.on(id).some(p => p.ref)), dead = false, late = false, moved = null;
  host.innerHTML = `<nav class="st-crumbs" aria-label="Where you are"></nav><div class="bd-head"></div>
    <div class="bd"><div class="bd-main"><div class="bd-wall">
      <div class="bd-bar">${edit ? `<button type="button" data-do="note" class="main">${icon('plus')} Note</button><button type="button" data-do="inside">${icon('edit')} Paper</button><button type="button" data-do="add" aria-haspopup="menu">${icon('pin')} Pin something else</button><button type="button" data-do="tie" aria-pressed="false">${icon('string')} Tie a string</button>` : ''}<button type="button" data-do="tidy" aria-haspopup="menu">${icon('tidy')} Sort</button><button type="button" data-do="col">${icon('list')} <span></span></button></div>
      <div class="cork" tabindex="-1" role="region" aria-label="Board"><div class="plane"><svg class="yarn"></svg><div class="pins"></div></div><p class="st-tip" hidden></p><div class="cork-empty" hidden></div>
        <div class="st-zoom">${btn('in', 'plus', 'Zoom in')}${btn('out', 'minus', 'Zoom out')}${btn('fit', 'fit', 'See everything')}</div></div></div></div>
      <div class="bd-right"><aside class="bd-side" aria-label="About this paper"></aside></div></div><input type="file" accept="image/*" multiple hidden>`;
  const $ = s => host.querySelector(s), cork = $('.cork'), plane = $('.plane'), pinsEl = $('.pins'), yarn = $('.yarn'), side = $('.bd-side'), tip = $('.st-tip'), file = $('input[type=file]');
  const pins = () => S.on(id), pin = p => S.items.get(p), el = p => pinsEl.querySelector(`[data-p="${p}"]`), mine = p => edit && S.can(pin(p));
  const setTip = t => { tip.textContent = t; tip.hidden = !t; };
  const pictures = box => { for (const i of box.querySelectorAll('img[data-pic]')) { const now = S.pic(i.dataset.pic, u => { if (u) i.src = u; else i.closest('.shot')?.classList.add('lost'); }); if (now) i.src = now; } };

  // ---- the heading
  function head() {
    const b = get(), path = []; for (let at = b?.up; at; at = S.by.get(at).up) path.unshift(S.by.get(at));
    $('.st-crumbs').innerHTML = root ? '' : trail([`<a href="${S.href()}">The whole wall</a>`, ...path.map(x => `<a href="${S.href(x.id)}">${esc(x.d.name)}</a>`), b ? `<span>${esc(b.d.name)}</span>` : '<span>The whole wall</span>']);
    if (!b) { $('.bd-head').innerHTML = ''; return; }
    $('.bd-head').innerHTML = `${b.d.face ? `<img class="bd-face" alt="" data-pic="${b.d.face}">` : `<i class="bd-dot" style="--c:${colorOf(b.d)}"></i>`}<div><h2>${esc(b.d.name)}</h2>
      <p class="hint">${[typeName(b.d.type), b.ref && esc(b.d.sub || ''), b.d.aka && `also called ${esc(b.d.aka)}`, b.d.when && esc(b.d.when), b.owner !== S.me && !b.ref ? `by ${esc(S.whose(b.owner))}` : ''].filter(Boolean).join(' · ')} ${b.d.tags.map(t => `<span class="tag">${esc(t)}</span>`).join(' ')}</p></div>
      <div class="bd-do">${b.ref ? `<a class="btn small" href="${bookPage(b.ref)}">Read it in the book</a>${tickBtn(b)}` : ''}${edit && S.can(b) ? `${b.ref ? '' : `<button type="button" class="btn small see${b.see === 'none' ? ' shut' : ''}" data-do="see" title="Who can see it">${icon(b.see === 'none' ? 'shut' : 'eye')} ${esc(S.who(b))}</button>`}<button type="button" class="btn small" data-do="details">${icon('edit')} Details</button>` : ''}<a class="btn small" href="${S.href('', id)}">${icon('pin')} Show on the wall</a></div>`;
    pictures($('.bd-head'));
  }

  // ---- the page beside the board
  /** The Keeper's tick on one of the book's papers: it shows the paper to the players. */
  const tickBtn = p => { const on = p.d.state === 'found', w = DONE[p.ref.split('~')[0]]; return edit && S.dm && !(p.d.type === 'folder' && S.camp.d.chapter === p.ref.slice(3)) ? `<button type="button" class="btn small${on ? '' : ' primary'}" data-found="${p.ref}" data-on="${on ? '' : 1}">${icon(on ? 'shut' : 'eye')} ${w[on ? 1 : 0]}</button>` : ''; };
  /** What the book has on a paper, short: its clues to tick, who is there, what a handout shows. */
  function fromBook(b) {
    const [k, i] = b.ref.split('~'), x = look1({ ch: 'chapters', pl: 'places', ha: 'handouts', pe: 'people' }[k], i); if (!x) return ''; const keeper = S.dm && edit, open = keeper || b.d.state === 'found', a = b.d.art && picOf(b.d.art);
    if (!open) return '<section><h3>A lead</h3><p>Something points here. Nobody has been yet.</p></section>'; if (k === 'ch') return keeper ? `<section><p>${esc(brief(x.text, 420))}</p></section>` : '';
    const clues = (x.clues || []).map((c, n) => ({ c, n, on: ticked(S.camp.d, 'clues', clueId(i, n)) })).filter(c => keeper || c.on), who = keeper ? x.people || [] : (x.people || []).filter(p => ticked(S.camp.d, 'met', p));
    return `<section>${a ? `<a href="${bookPage(b.ref)}"><img class="wl-big" alt="" src="${a.pic}"></a>` : ''}${['pl', 'pe'].includes(k) && !keeper ? '' : `<p>${esc(brief(x.text, 420))}</p>`}</section>
      ${clues.length ? `<section><h3>Clues</h3><ul class="wl-clues">${clues.map(({ c, n, on }) => `<li>${keeper ? `<label class="tick"><input type="checkbox" data-clue="${n}" ${on ? 'checked' : ''}> <span>${esc(brief(c.text, 160))}</span></label>` : `<span>${esc(brief(c.text, 160))}</span>`}${c.to?.length ? `<small>Leads to ${c.to.map(t => link(t, 'p')).join(', ')}</small>` : ''}</li>`).join('')}</ul></section>` : ''}
      ${who.length ? `<section><h3>Who’s here</h3><p>${who.map(p => link(p, 'n')).join(', ')}</p></section>` : ''}`;
  }
  function aside() {
    const b = get(), can = b && edit && S.can(b), kids = S.kids.get(id) || [], ties = b ? S.strings.filter(t => (t.d.a === id || t.d.b === id) && S.by.has(t.d.a === id ? t.d.b : t.d.a)) : [], said = b ? (S.mentions().get(id) || []).filter(m => m.it.up !== id || m.it.kind === 'b') : [];
    const text = (k, title, none) => (b.d[k] || can ? `<section class="t-${k}"><h3>${title}${can ? ` <button type="button" class="linklike" data-write="${k}">${b.d[k] ? 'Edit' : 'Write'}</button>` : ''}</h3><div class="rich" data-rich="${k}">${b.d[k] ? '' : `<p class="hint">${none}</p>`}</div></section>` : '');
    $('.bd').classList.toggle('whole', !b); side.parentElement.hidden = !b; if (!b) return; side.innerHTML = `${b.ref ? fromBook(b) : ''}${b && can && S.dm ? `${b.d.read ? text('read', 'Read aloud', '') : ''}` : ''}${b ? text('text', b.ref ? 'Your notes for everyone' : 'On the paper', b.ref ? 'Shown to the players once they’ve found it.' : 'Nothing written yet.') + (can ? text('secret', 'Only you see this', S.dm ? 'Plans, secrets, what’s really going on.' : 'Your own thoughts about it.') + (S.dm && !b.d.read ? text('read', 'Read aloud', 'Words for you to read out when they get here. Only you see them.') : '') : '') : ''}${placed(b) ? spotPart({ game: 'cthulhu', camp: S.camp.id, node: id, at: '#/coc/mapbuilder' }) : ''}
      <section><h3>${b ? 'On this board' : ''}${edit ? ' <button type="button" class="linklike" data-do="inside">Add a paper</button>' : ''}</h3>${kids.length ? `<div class="chips">${kids.slice().sort((x, y) => sorter(x.d.name, y.d.name)).map(k => `<a class="chip-b${S.can(k) && k.see === 'none' ? ' secret' : ''}" style="--c:${colorOf(k.d)}" href="${S.href(k.id)}" data-wl="${k.id}">${esc(k.d.name)}</a>`).join('')}</div>` : '<p class="hint">No papers yet.</p>'}</section>
      ${b && (ties.length || edit) ? `<section><h3>Strings${edit ? ' <button type="button" class="linklike" data-do="tieb">Tie one</button>' : ''}</h3>${ties.length ? `<ul class="st-ties">${ties.map(t => { const from = t.d.a === id, o = S.by.get(from ? t.d.b : t.d.a), link = `<a href="${S.href(o.id)}" data-wl="${o.id}">${esc(o.d.name)}</a>`; return `<li><i style="background:${COLORS[t.d.color] || '#b3171b'}"></i>${t.d.label ? (from ? `${esc(t.d.label)} ${link}` : `${link} ${esc(t.d.label)} this`) : link}${edit && S.can(t) ? ` <button type="button" class="linklike" data-tie="${t.id}">Change</button>` : ''}</li>`; }).join('')}</ul>` : '<p class="hint">Not tied to anything yet.</p>'}</section>` : ''}
      ${bookTies(b)}${said.length ? `<section><h3>Mentioned in</h3><ul class="said">${said.map(({ it, said: t }) => `<li><a href="${S.hrefOf(it)}">${esc(S.nameOf(it))}</a> <span>${esc(t)}</span></li>`).join('')}</ul></section>` : ''}`;
    for (const r of side.querySelectorAll('[data-rich]')) { const t = b.d[r.dataset.rich]; if (t) S.rich(r, t, id); }
  }
  /** A paper that can have a battle map: a place, a scene, a chapter; not somebody, nor a handout. Only for the Keeper. */
  const placed = b => b && S.dm && edit && !['photo', 'paper', 'person', 'group', 'item'].includes(b.d.type);
  const bookTies = b => { const l = S.ties.filter(t => t.a === b.id || t.b === b.id).map(t => [S.by.get(t.a === b.id ? t.b : t.a), t]).filter(x => x[0]); return l.length ? `<section><h3>In the book</h3><ul class="st-ties">${l.map(([o, t]) => `<li><i style="background:#b3171b"></i><a href="${S.href(o.id)}" data-wl="${o.id}">${esc(o.d.name)}</a>${t.why ? ` <small>${esc(t.why)}</small>` : ''}</li>`).join('')}</ul></section>` : ''; };
  /** Writing on the page. It saves as you type, and one Undo takes back the whole edit. */
  function write(k) {
    const r = side.querySelector(`[data-rich="${k}"]`); editing = k; side.querySelector(`[data-write="${k}"]`).textContent = 'Done';
    r.innerHTML = `<textarea rows="8" maxlength="20000" aria-label="${{ text: 'About', read: 'Read aloud' }[k] || 'Only you see this'}"></textarea><p class="hint">Names of other papers turn into links. **bold**, - lists, # headings. [[A new name]] offers to make a paper.</p>`;
    const t = r.firstElementChild, once = {}; t.value = S.book.get(id).d[k] || ''; if (k === 'read') t.maxLength = 6000; S.typing(t, v => S.put({ id, d: { [k]: v } }, once), true); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
    t.addEventListener('blur', () => setTimeout(() => { if (editing === k && !dead) { editing = ''; late = false; calm(refresh); } }, 180));
    t.addEventListener('keydown', e => { if (e.key === 'Escape') t.blur(); });
  }

  // ---- what's pinned
  const foot = p => {
    const t = [p.d.when && `<span>${esc(p.d.when)}</span>`, ...p.d.tags.map(x => `<span class="tag">${esc(x)}</span>`), p.owner !== S.me && !p.ref && `<span>from ${esc(S.whose(p.owner))}</span>`, edit && S.can(p) && !p.ref && `<button type="button" class="seen${p.see === 'none' ? ' shut' : ''}" data-see="${p.id}" title="Who can see this">${icon(p.see === 'none' ? 'shut' : 'eye')} ${esc(S.who(p))}</button>`].filter(Boolean);
    return t.length ? `<footer>${t.join(' ')}</footer>` : '';
  };
  const card = (pic, name, line, href, extra = '') => `<div class="pc">${pic}<div><h4>${href ? `<a href="${href}">${esc(name)}</a>` : esc(name)}</h4><p>${line}</p></div></div>${extra}`;
  /** A paper on the wall: a folder, a photo, a handout, or a card. */
  function paper(p) {
    const d = p.d, a = d.art && picOf(d.art), lead = d.state === 'lead' && !(S.dm && edit), name = `<h4><a href="${S.href(p.id)}" data-wl="${p.id}">${esc(d.name)}</a></h4>`, state = p.ref && d.state === 'lead' ? '<small class="wl-lead">Not visited yet</small>' : '', mine = d.text ? `<p class="wl-mine">${esc(brief(bare(d.text), 110))}</p>` : '';
    if (a) return `<img class="wl-pic" alt="" src="${a.pic}" draggable="false">${name}${mine}`;
    if (d.face) return `<div class="shot"><img alt="" data-pic="${d.face}" draggable="false"></div>${name}${mine}`;
    return `${name}${state}${p.ref ? (lead || d.type === 'folder' ? (d.type === 'folder' ? `<p>${esc(d.sub)}</p>` : '') : S.dm && edit ? `<p>${esc(d.sub)}</p>` : '') : ''}${mine}`;
  }
  function body(p) {
    if (p.kind === 'b') return paper(p); const d = p.d, title = d.title ? `<h4>${esc(d.title)}</h4>` : '', more = d.text ? `<div class="rich" data-t="${p.id}"></div>` : '';
    switch (d.t) {
      case 'note': return `${title}${more || (title ? '' : '<p class="hint">Empty note</p>')}`;
      case 'list': return `${title || '<h4>Checklist</h4>'}<ul class="check">${d.items.map((i, n) => `<li><label class="${i.done ? 'done' : ''}"><input type="checkbox" data-tick="${n}" ${i.done ? 'checked' : ''} ${edit && S.can(p) ? '' : 'disabled'}> <span data-item="${n}"></span></label></li>`).join('')}</ul>${edit && S.can(p) ? '<form class="more"><input maxlength="300" placeholder="Add a line" aria-label="Add a line"></form>' : ''}`;
      case 'picture': return `<div class="shot" style="aspect-ratio:${d.pw}/${d.ph}"><img alt="${esc(d.title || 'Picture')}" data-pic="${d.pic}">${d.marks.map(m => `<i class="dot${m.hid ? ' hid' : ''}" style="left:${(m.x * 100).toFixed(2)}%;top:${(m.y * 100).toFixed(2)}%" title="${esc(m.label || S.by.get(m.to)?.d.name || '')}"></i>`).join('')}</div>${title}${more}${d.dm ? `<div class="dm-note"><small>Only you see this</small><div class="rich" data-dm="${p.id}"></div></div>` : ''}<button type="button" class="go" data-look="${p.id}">${icon('fit')} Open it big${d.marks.length ? ` (${d.marks.length} ${d.marks.length === 1 ? 'place' : 'places'} marked)` : ''}</button>`;
      case 'sheet': { const c = S.sheet(d.char, again); return card(c?.thumb || '<div class="thumb empty">?</div>', c?.name || d.title || 'An investigator', esc(c?.line || d.line), c ? `#/coc/investigators/${d.char}` : '', c ? c.scores : '<p class="hint">That investigator isn’t in this campaign.</p>') + more; }
      case 'music': { const k = player(d.url); return `<div class="pc"><button type="button" class="playb" data-play="${p.id}" aria-label="Play ${esc(d.title || 'this')}">${icon(k ? 'play' : 'out')}</button><div><h4>${esc(d.title || 'Music')}</h4><p>${k ? k.kind : 'Opens in a new tab'}</p></div></div>${more}`; }
      case 'link': { let h = ''; try { h = new URL(d.url).hostname.replace(/^www\./, ''); } catch { /* no address yet */ } return `<h4>${d.url ? `<a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.title || h)}</a>` : esc(d.title || 'A link')}</h4><p class="hint">${esc(h)}</p>${more}`; }
      default: { const o = S.by.get(d.to); return o ? `<div class="pc"><i class="bd-dot" style="--c:${colorOf(o.d)}"></i><div><h4><a href="${S.href(o.id)}" data-wl="${o.id}">${esc(o.d.name)}</a></h4><p>${typeName(o.d.type)}</p></div></div>${o.d.text ? `<p class="some">${esc(bare(o.d.text).slice(0, 160))}${o.d.text.length > 160 ? '…' : ''}</p>` : ''}${more}` : '<p class="hint">That paper is gone, or not found yet.</p>'; }
    }
  }
  const tools = p => { if (!edit) return ''; const can = S.can(p); return `<div class="pin-do">${can ? btn('edit', 'edit', 'Edit') + btn('color', 'drop', 'Colour') : ''}${btn('more', 'more', 'More')}${p.ref ? '' : can || S.boss ? btn('bin', 'bin', 'Delete') : ''}</div>${can && p.kind === 'p' ? '<i class="grip" title="Drag to resize"></i>' : ''}`; };
  let lit = new Set(); const sizes = new ResizeObserver(() => { if (!dead) strings(); });      // lit: what's already shining, so only new things light up. A projector sits under its sheet, so a taller sheet moves its strings
  function draw() {
    if (dead) return; const list = pins(), was = document.activeElement?.closest?.('.pin')?.dataset.p; if (sel && !pin(sel)) sel = '';
    pinsEl.innerHTML = (col ? list.slice().sort((a, b) => a.d.y - b.d.y || a.d.x - b.d.x) : list).map(p => `<article class="pin ${p.kind === 'b' ? `wl-p wl-${p.d.art ? p.d.type : KIND[p.d.type] ? p.d.type : 'card'}${p.ref && !p.d.state ? ' unfound' : ''}${p.d.state === 'lead' ? ' lead' : ''}` : `p-${p.d.t}`}${lit.has(p.id) ? '' : ' new'}${p.id === sel ? ' on' : ''}${!p.ref && edit && S.can(p) && p.see === 'none' ? ' secret' : ''}${tie === p.id ? ' from' : ''}" data-p="${p.id}" tabindex="0" aria-label="${esc(`${p.kind === 'b' ? typeName(p.d.type) : PINS[p.d.t]}: ${S.nameOf(p)}`)}" style="left:${p.d.x}px;top:${p.d.y}px;width:${p.d.w || (WIDE[p.d.t] || 200)}px;${p.d.h && p.d.t !== 'picture' ? `min-height:${p.d.h}px;` : ''}z-index:${Math.round(p.d.z) || 0};--tilt:${tilt(p.id).toFixed(1)}deg;--c:${COLORS[p.d.color] || '#f6ecd2'}"><i class="tack"></i>${body(p)}${foot(p)}${tools(p)}</article>`).join('');
    lit = new Set(list.map(p => p.id)); sizes.disconnect(); for (const e of pinsEl.children) sizes.observe(e);
    for (const r of pinsEl.querySelectorAll('.rich[data-t]')) S.rich(r, pin(r.dataset.t).d.text, id); for (const r of pinsEl.querySelectorAll('[data-dm]')) S.rich(r, pin(r.dataset.dm).d.dm, id);
    for (const s of pinsEl.querySelectorAll('[data-item]')) { s.textContent = pin(s.closest('[data-p]').dataset.p).d.items[s.dataset.item].t; S.linked(s, id); }
    pictures(pinsEl); if (was) el(was)?.focus({ preventScroll: true });
    const e = $('.cork-empty'); e.hidden = list.length > 0; e.innerHTML = edit ? `<p><b>${root ? 'The wall is empty' : `Nothing is pinned to ${esc(get()?.d.name || 'this board')} yet`}.</b></p><p>${col ? 'Add a note, a picture, an investigator or a song with the buttons above.' : 'Double-click anywhere for a note. You can also drop in a picture or a map, or paste a link to a song.'}</p>` : '<p>Nothing is pinned here yet. What you find goes up here.</p>';
    const b = get(), shut = edit && S.dm && b && (b.ref ? (b.d.state ? null : b) : S.hiddenBy(b)); $('.bd-note')?.remove();
    if (shut && list.some(p => p.owner === S.me && p.see !== 'none')) $('.bd-wall').insertAdjacentHTML('afterbegin', `<p class="bd-note">${icon('shut')} <span>Players can’t see what’s pinned here until they’ve found ${esc(shut.d.name)}.</span>${shut.ref ? '' : ` <button type="button" class="linklike" data-share="${shut.id}">Show it to everyone</button>`}</p>`);
    strings();
  }
  const again = () => { if (!dead && !editing) draw(); };

  // ---- red string from pin to pin
  const tackOf = p => { const e = el(p); return e && { x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + 9 }; };
  // The label goes on the part of the yarn nearest the middle that no card covers.
  function clear(a, m, b, text) {
    const half = text.length * 3.6 + 4, boxes = [...pinsEl.children].map(e => [e.offsetLeft - half, e.offsetTop - 4, e.offsetLeft + e.offsetWidth + half, e.offsetTop + e.offsetHeight + 38]);
    for (let i = 0; i <= 18; i++) for (const s of [1, -1]) { const t = 0.5 + s * i * 0.025, u = 1 - t, x = u * u * a.x + 2 * u * t * m.x + t * t * b.x, y = u * u * a.y + 2 * u * t * m.y + t * t * b.y - 6; if (!boxes.some(q => x > q[0] && x < q[2] && y > q[1] && y < q[3])) return { x, y }; }
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 4 + m.y / 2 - 6 };
  }
  /** Where a thing hangs on this board: itself, or the paper here that it's inside of. */
  const here = x => { const been = new Set(); let it = pin(x); while (it && it.up !== id && !been.has(it.id)) { been.add(it.id); it = pin(it.up); } return it?.id || ''; };
  const cord = (a, b, label, cls, at = '', color = '', why = '') => {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + Math.min(46, Math.hypot(a.x - b.x, a.y - b.y) * 0.08), path = `M${a.x} ${a.y}Q${mx} ${my} ${b.x} ${b.y}`, t = label ? clear(a, { x: mx, y: my }, b, label) : null;
    return `<g ${at} class="${cls}">${at ? `<path class="hit" d="${path}"/>` : ''}<path class="cord" ${color ? `style="stroke:${color}"` : ''} d="${path}">${why ? `<title>${esc(why)}</title>` : ''}</path><path class="twist" d="${path}"/>${t ? `<text x="${t.x}" y="${t.y}">${esc(label)}</text>` : ''}</g>`;
  };
  function strings() {
    if (col) { yarn.innerHTML = ''; return; } const out = [], done = new Set();
    for (const t of S.strings) { const x = here(t.d.a), y = here(t.d.b), a = x && tackOf(x), b = y && tackOf(y); if (x === y || !a || !b) continue; done.add([x, y].sort().join('|')); out.push(cord(a, b, t.d.label, S.can(t) && t.see === 'none' ? 'secret' : '', `data-s="${t.id}"`, COLORS[t.d.color])); }
    const book = new Map(); for (const t of S.ties) { const x = here(t.a), y = here(t.b), k = [x, y].sort().join('|'); if (!x || !y || x === y || done.has(k)) continue; const known = t.found && [t.a, t.b].every(q => pin(q)?.d.state); if (!book.has(k) || known) book.set(k, [x, y, known, t.why]); }
    for (const [x, y, known, why] of book.values()) { const a = tackOf(x), b = tackOf(y); if (a && b) out.unshift(cord(a, b, '', known ? '' : 'faint', '', '', why)); }
    yarn.innerHTML = out.join('');
  }

  // ---- moving around the board
  const apply = () => { plane.style.transform = col ? '' : `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})`; cork.style.backgroundPosition = col ? '' : `${cam.x}px ${cam.y}px`; };
  const zoom = (f, x = cork.clientWidth / 2, y = cork.clientHeight / 2) => { const k = Math.max(0.1, Math.min(2.5, cam.k * f)); cam.x = x - ((x - cam.x) / cam.k) * k; cam.y = y - ((y - cam.y) / cam.k) * k; cam.k = k; apply(); };
  function fit() {
    const all = [...pinsEl.children]; if (!all.length || col) { Object.assign(cam, { x: 40, y: 50, k: 1 }); return apply(); }
    const x0 = Math.min(...all.map(e => e.offsetLeft)) - 30, y0 = Math.min(...all.map(e => e.offsetTop)) - 40, x1 = Math.max(...all.map(e => e.offsetLeft + e.offsetWidth)) + 30, y1 = Math.max(...all.map(e => e.offsetTop + e.offsetHeight)) + 46, W = cork.clientWidth, H = cork.clientHeight;
    cam.k = Math.max(0.12, Math.min(1, W / (x1 - x0), H / (y1 - y0))); cam.x = (W - (x1 - x0) * cam.k) / 2 - x0 * cam.k; cam.y = Math.max(0, (H - (y1 - y0) * cam.k) / 2) - y0 * cam.k; apply();
  }
  /** How the board opens: near enough to read. On what has been found or points somewhere, if that fits; else at the top. */
  function start() {
    fit(); if (col || cam.k >= 0.6) return; const all = [...pinsEl.children], hot = all.filter(e => !e.matches('.unfound') || e.matches('.lead')), l = hot.length ? hot : all, k = innerWidth < 760 ? 0.7 : 0.8;
    const x0 = Math.min(...l.map(e => e.offsetLeft)) - 30, y0 = Math.min(...l.map(e => e.offsetTop)) - 40, x1 = Math.max(...l.map(e => e.offsetLeft + e.offsetWidth)) + 30, y1 = Math.max(...l.map(e => e.offsetTop + e.offsetHeight)) + 46, W = cork.clientWidth, H = cork.clientHeight;
    cam.k = Math.max(0.6, Math.min(k, W / (x1 - x0), H / (y1 - y0))); cam.x = Math.max(0, (W - (x1 - x0) * cam.k) / 2) - x0 * cam.k; cam.y = Math.max(0, (H - (y1 - y0) * cam.k) / 2) - y0 * cam.k; apply();
  }
  function centre(p) { const e = el(p); if (!e) return; if (col) return e.scrollIntoView({ block: 'center' }); cam.k = Math.max(cam.k, 0.8); cam.x = cork.clientWidth / 2 - (e.offsetLeft + e.offsetWidth / 2) * cam.k; cam.y = Math.max(60, cork.clientHeight / 2 - (e.offsetHeight / 2) * cam.k) - e.offsetTop * cam.k; apply(); }
  const world = p => ({ x: (p.x - cam.x) / cam.k, y: (p.y - cam.y) / cam.k }), top = () => Math.max(0, ...pins().map(p => p.d.z)) + 1;
  /** Somewhere free for a new pin, near the middle of what's showing. */
  function room(w, h) {
    const boxes = (col ? pins().map(p => ({ x: p.d.x, y: p.d.y, w: p.d.w || (WIDE[p.d.t] || 200), h: p.d.h || 180 })) : [...pinsEl.children].map(e => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }))), c = col ? { x: 0, y: Math.max(0, ...boxes.map(q => q.y + q.h)) + h / 2 + 30 } : world({ x: cork.clientWidth / 2, y: cork.clientHeight / 2 }), free = (x, y) => boxes.every(q => x > q.x + q.w + 14 || x + w + 14 < q.x || y > q.y + q.h + 40 || y + h + 40 < q.y);
    for (let d = 0; d < 2600; d += 45) for (let i = 0, n = Math.max(1, Math.round(d / 14)); i < n; i++) { const a = (i / n) * 2 * Math.PI, x = c.x - w / 2 + d * Math.cos(a) * 1.3, y = c.y - h / 2 + d * Math.sin(a); if (free(x, y)) return { x: Math.round(x), y: Math.round(y) }; }
    return { x: Math.round(c.x), y: Math.round(c.y) };
  }
  /** Brings something just put up into sight. */
  function show(p) { const e = el(p); if (!e) return; if (col) return e.scrollIntoView({ block: 'center' }); const x = e.offsetLeft * cam.k + cam.x, y = e.offsetTop * cam.k + cam.y; if (x < 0 || y < 0 || x + e.offsetWidth * cam.k > cork.clientWidth || y + e.offsetHeight * cam.k > cork.clientHeight) centre(p); }
  function pinIt(t, at, d = {}) {
    const place = at ? { x: Math.round(at.x - WIDE[t] / 2), y: Math.round(at.y - 10) } : room(d.w || WIDE[t], t === 'picture' ? ((d.w || WIDE.picture) * d.ph) / d.pw + 70 : 170), p = S.newPin(id, t, { ...place, z: top(), ...d }); sel = p; draw();
    if (!at) show(p);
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
    e.innerHTML = `<i class="tack"></i><input class="nt" maxlength="120" placeholder="Title (you can skip it)" aria-label="Title"><textarea class="nx" maxlength="20000" aria-label="Note" placeholder="Write something. Names of papers turn into links."></textarea>${dots(it.d.color, S.names)}<p><button type="button" class="btn small primary" data-do="done">Done</button></p>`;
    const t = e.querySelector('.nt'), x = e.querySelector('.nx'), once = {}; t.value = it.d.title; x.value = it.d.text; S.typing(x, v => S.put({ id: p, d: { text: v } }, once), true); S.typing(t, v => S.put({ id: p, d: { title: v } }, once));
    const done = () => { if (editing !== p || dead) return; for (const i of [t, x]) i.dispatchEvent(new Event('change')); editing = ''; late = false; const n = S.book.get(p); if (n && !n.d.text.trim() && !n.d.title.trim()) S.book.remove(p, { undo: false }); S.refresh(); calm(refresh); };
    e.querySelector('.dots').addEventListener('mousedown', q => q.preventDefault()); e.querySelector('.dots').addEventListener('click', q => { const c = q.target.dataset.color; if (c === undefined) return; S.put({ id: p, d: { color: c } }, once); e.style.setProperty('--c', COLORS[c] || '#f6ecd2'); e.querySelectorAll('.dots button').forEach(z => z.classList.toggle('on', z.dataset.color === c)); });
    e.addEventListener('focusout', () => setTimeout(() => { if (!e.contains(document.activeElement)) done(); }, 150)); e.addEventListener('keydown', k => { if (k.key === 'Escape' || (k.key === 'Enter' && (k.ctrlKey || k.metaKey))) { k.preventDefault(); k.stopPropagation(); done(); } }); e.querySelector('[data-do=done]').addEventListener('click', done);
    (it.d.text || !it.d.title ? x : t).focus({ preventScroll: !col });
  }
  const look = p => S.look(p);
  const change = async p => { const it = pin(p); if (it.kind === 'b') return S.details(p); if (it.d.t === 'note') return editNote(p); const d = await S.askPin(it.d.t, it); if (d) S.put({ id: p, d }); };
  const open = p => { const it = pin(p); if (!it) return; if (it.kind === 'b') return S.go(p); if (it.d.t === 'picture') return look(p); if (it.d.t === 'bubble' && S.by.has(it.d.to)) return S.go(it.d.to); if (mine(p)) change(p); };
  const seePin = async p => { const it = pin(p), v = await S.askSee(it, S.nameOf(it)); if (v) S.put({ id: p, see: v.see }); };
  async function moveTo(p) { const to = await S.pickBubble('Move it to another board', { front: true, skip: id }); if (to === null) return; S.put({ id: p, up: to, d: S.freePlace(to) }); say(`Moved to ${to ? S.by.get(to).d.name : 'the whole wall'}.`, 'Undo', () => S.undo()); }
  function pinMenu(p, x, y) {
    if (pin(p).kind === 'b') { const it = pin(p), can = mine(p), on = it.d.state === 'found', w = it.ref && DONE[it.ref.split('~')[0]]; return menu(x, y, [['Open it', () => S.go(p), { icon: 'fit' }], ...(it.ref ? [['Read it in the book', () => { location.hash = bookPage(it.ref); }, { icon: 'out' }], ...(can && S.dm ? [[w[on ? 1 : 0], () => S.tick(it.ref, !on), { icon: 'eye' }]] : [])] : []), ...(can ? [[it.ref ? 'Colour, tags and date' : 'Details', () => S.details(p), { icon: 'edit' }], ...(it.ref ? [] : [['Who can see it', () => seePin(p), { icon: 'eye' }]]), ['Bring to the front', () => S.put({ id: p, d: { z: top() } }), { icon: 'front' }]] : []), ...(edit && !col ? [['Tie a string from here', () => setTie(p), { icon: 'string' }]] : []), ...(can && !it.ref ? ['-', ['Delete', () => S.remove(p), { icon: 'bin', danger: true }]] : [])]); }
    const it = pin(p), can = mine(p), d = it.d, opens = { picture: ['Open it big', () => look(p), { icon: 'fit' }], music: ['Play', () => play(d.url, d.title), { icon: 'play' }] }[d.t];
    menu(x, y, [...(opens ? [opens] : []), ...(can ? [['Edit', () => change(p), { icon: 'edit' }], ['Tags and date', () => S.tagPin(p), { icon: 'mark' }], ['Who can see it', () => seePin(p), { icon: 'eye' }], ['Bring to the front', () => S.put({ id: p, d: { z: top() } }), { icon: 'front' }], ['Make a copy', () => { sel = S.newPin(id, d.t, { ...structuredClone(d), x: d.x + 26, y: d.y + 26, z: top() }); draw(); }, { icon: 'copy' }], ['Move to another board', () => moveTo(p), { icon: 'out' }]] : []),
      ...(edit && !col ? [['Tie a string from here', () => setTie(p), { icon: 'string' }]] : []), ...(edit && (can || S.boss) ? ['-', ['Delete', () => S.remove(p), { icon: 'bin', danger: true }]] : [])]);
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
      const at = world(p); menu(r.left + p.x, r.top + p.y, [...(edit ? [['Note here', () => add('note', at), { icon: 'plus' }], ...kinds(at), '-'] : []), ['See everything', fit, { icon: 'fit' }]]);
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
    if (e.key === 'Enter') { e.preventDefault(); if (tie !== null) tied(a); else open(a); } else if (e.key === 'Delete' && edit && (S.can(pin(a)) || S.boss)) S.remove(a); else if (step && mine(a) && !col) { e.preventDefault(); S.put({ id: a, d: { x: pin(a).d.x + step[0], y: pin(a).d.y + step[1] } }); }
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
  const SORTS = [['By kind', p => (p.kind === 'b' ? Object.keys(KIND).indexOf(p.d.type) : 20 + Object.keys(PINS).indexOf(p.d.t))], ['By colour', p => (p.d.color ? Object.keys(COLORS).indexOf(p.d.color) : 99)], ['By tag', p => p.d.tags[0] || '￿'], ['By the date on them', p => p.d.when || '￿'], ['By name', p => S.nameOf(p)], ['Newest first', p => -p.changed]];
  function sortPins(f) {
    const list = pins().map(p => ({ p, k: f(p) })).sort((a, b) => (typeof a.k === 'number' ? a.k - b.k : sorter(a.k, b.k)) || a.p.d.y - b.p.d.y); if (!list.length) return; if (col) { for (const { p } of list) pinsEl.append(el(p.id)); return; }      // in a column, only the order on the page
    const own = list.filter(({ p }) => mine(p.id)), rest = list.filter(({ p }) => !mine(p.id)).map(({ p }) => el(p.id)), gap = 28, size = ({ p }) => ({ w: el(p.id).offsetWidth, h: el(p.id).offsetHeight }); if (!own.length) return say('Only things you pinned yourself can be moved.');
    const area = own.reduce((n, o) => { const s = size(o); return n + (s.w + gap) * (s.h + gap); }, 0), wide = Math.max(720, Math.sqrt(area * Math.max(1.2, cork.clientWidth / cork.clientHeight)) * 1.1), out = []; let x = 0, y = rest.length ? Math.max(...rest.map(e => e.offsetTop + e.offsetHeight)) + 60 : 0, tall = 0;
    for (const o of own) { const { w, h } = size(o); if (x && x + w > wide) { x = 0; y += tall + gap + 22; tall = 0; } out.push({ id: o.p.id, d: { x, y } }); x += w + gap; tall = Math.max(tall, h); }
    S.put(out); fit(); say('Sorted.', 'Undo', () => { S.undo(); fit(); });
  }

  host.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || b.closest('.pins')) return; const d = b.dataset, r = b.getBoundingClientRect();
    if (d.spot) return spotPress(b, { game: 'cthulhu', camp: S.camp.id, name: get()?.d.name, done: aside });
    if (d.write) return editing === d.write ? document.activeElement.blur() : write(d.write); if (d.tie) return S.tieDialog(S.items.get(d.tie)); if (d.share) return S.share(d.share, 'all'); if (d.make) return S.make(d.make, id); if (d.found) return S.tick(d.found, !!d.on);
    switch (d.do) {
      case 'note': add('note'); break; case 'add': menu(r.left, r.bottom + 4, kinds()); break; case 'tie': if (col) { col = S.col = false; layout(); } setTie(tie === null ? '' : null); break;
      case 'tidy': menu(r.left, r.bottom + 4, SORTS.map(([n, f]) => [n, () => sortPins(f)])); break; case 'col': col = S.col = !col; layout(); break;
      case 'in': zoom(1.3); break; case 'out': zoom(1 / 1.3); break; case 'fit': fit(); break; case 'details': S.details(id); break; case 'inside': { const at = room(200, 150), p = await S.newBubble(id, col ? null : at); if (p && !dead) { sel = p; draw(); show(p); } break; }
      case 'see': { const v = await S.askSee(get(), get().d.name, { pinned: pins().some(p => mine(p.id)) }); if (v) S.share(id, v.see, v.all); break; }
      case 'tieb': { const to = await S.pickBubble(`Tie ${get().d.name} to`, { skip: id }); if (to) S.tieDialog({ a: id, b: to, up: '' }); break; }
    }
  });
  side.addEventListener('change', e => { const n = e.target.dataset.clue; if (n === undefined) return; const i = get().ref.slice(3), c = look1('places', i).clues[n]; mark(S.camp.id, 'clues', clueId(i, Number(n)), e.target.checked, `Clue: ${brief(c.text, 200)}`); S.refresh(); S.settle(); refresh(); });
  function layout() { cork.classList.toggle('col', col); $('[data-do=col] span').textContent = col ? 'Show as a board' : 'Show as a column'; draw(); if (!col && !cam.k) start(); apply(); strings(); }
  /** Something changed, here or from another person. While someone is typing, wait. */
  function refresh() { if (dead) return; if (editing) { late = true; return; } head(); aside(); draw(); }
  const ro = new ResizeObserver(() => { if (!col && cam.k) strings(); }); ro.observe(pinsEl);
  head(); aside(); layout(); if (S.jump) { sel = S.jump; S.jump = ''; el(sel)?.classList.add('on'); centre(sel); }
  return { refresh, busy: () => cork.classList.contains('dragging'), end() { dead = true; ro.disconnect(); sizes.disconnect(); document.removeEventListener('paste', paste); document.removeEventListener('keydown', key); } };
}
