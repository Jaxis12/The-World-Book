// What you pick from: the species files (a list on the left, the whole file beside it), the Tropes that fold out their dice, and the dice you drag.
import { esc } from '../../js/shared/text.js';
import { TS, STATS, DICE, get, md, long, longIn, nameOf, pageTag, signed } from './data.js';
import { statOf } from './rules.js';

/** A die in its own shape: [corners, how high the text sits]. */
const SHAPES = { 20: ['20,2 36,11 36,29 20,38 4,29 4,11', 24.5], 12: ['20,2 38,16 31,37 9,37 2,16', 26], 10: ['20,2 38,23 20,38 2,23', 25.5], 8: ['20,1 38,20 20,39 2,20', 24.5], 6: ['5,5 35,5 35,35 5,35', 24.5], 4: ['20,3 39,36 1,36', 32] };
export const dieIcon = n => `<svg class="ts-d d${n}" viewBox="0 0 40 40" aria-hidden="true"><polygon points="${SHAPES[n][0]}"/><text x="20" y="${SHAPES[n][1]}">d${n}</text></svg>`;

// ------------------------------------------------------------------ species files
const WHO = { you: 'Individual', crew: 'For the others', gm: 'For the GM' };
const part = (title, html, cls = '') => (html ? `<section class="${cls}"><h3>${title}</h3>${html}</section>` : '');
const list = (kind, ids, links) => ((ids || []).length ? `<ul class="ts-tags">${ids.map(i => `<li>${links ? `<a href="#/ts/${kind}/${i}">${esc(nameOf(kind, i))}</a>` : esc(nameOf(kind, i))}</li>`).join('')}</ul>` : '');
const ques = x => (x.questions?.length ? `<ul class="ts-q">${x.questions.map((q, i) => `<li><b>${WHO[q.who] || WHO.you}:</b> ${longIn(x, `questions.${i}.t`)}</li>`).join('')}</ul>` : '');
/** What the species does to the six stats, at a glance. */
function readout(g = {}) {
  return `<div class="ts-read">${Object.entries(STATS).map(([k, n]) => { const die = g.die?.[k], add = g.stats?.[k]; return `<span class="${die || add < 0 ? 'bad' : add ? 'good' : ''}"><small>${n}</small><b>${die ? `d${die}` : add ? signed(add) : '–'}</b></span>`; }).join('')}</div>${g.any ? `<p class="hint">Also +1 to ${g.any.n === 1 ? 'a stat' : `${g.any.n} stats`} you pick${g.any.when ? `, ${esc(g.any.when)}` : ''}.</p>` : ''}`;
}
/** Everything about one species or variant. more: what goes on top (the maker's own choices). links: names lead to their pages. */
export function fileHtml(id, { more = '', links = false } = {}) {
  const s = get('species', id), v = s ? null : get('variants', id), x = s || v; if (!x) return '';
  const head = `<header><p>${s ? `Species file ${TS.species.indexOf(s) + 1} of ${TS.species.length}` : 'Goes on top of a species'}</p><h2>${esc(x.name)} ${pageTag(x)}</h2>${x.short ? `<p class="ts-short">${esc(x.short)}</p>` : ''}</header>`;
  if (v) return `${head}${part('Briefing', md(long(v, 'about')), 'brief')}${part('Questions', ques(v))}`;
  const free = (s.give?.imps || []).map(i => ({ x: get('improvements', i.id || i), pick: i.pick })).filter(i => i.x);
  return `${head}${more}${s.npc ? '<p class="ts-note">The book keeps this one for characters the GM plays, unless your GM agrees.</p>' : ''}${part('Stats', readout(s.give), 'wide')}<div class="ts-two">${part('Briefing', md(long(s, 'about')), 'brief')}${part('Appearance', md(long(s, 'look')))}</div>
    <div class="ts-two">${part('Bonus', md(long(s, 'bonus')), 'plus')}${part('Drawback', md(long(s, 'drawback')), 'minus')}</div>
    ${part(free.length > 1 ? 'Improvements you get' : 'Improvement you get', free.map(i => `<div class="ts-free"><b>${esc(i.x.name.replace('…', ''))}${i.pick ? ` ${esc(i.pick)}` : ''}</b>${md(i.x.text)}</div>`).join(''))}
    <div class="ts-two">${part('Suggested Tropes', list('tropes', s.tropes, links))}${part('Suggested Improvements', list('improvements', s.imps, links))}</div>${part('Questions', ques(s))}${part('Names', s.names?.length ? `<p>${esc(s.names.join(', '))}</p>` : '')}${part('Note', s.note ? md(long(s, 'note')) : '')}`;
}
const names = (xs, on, chosen) => xs.map(x => `<li><button type="button" data-view="${x.id}" ${x.id === on ? 'aria-current="true"' : ''} class="${x.id === chosen ? 'chosen' : ''}">${esc(x.name)}${x.id === chosen ? ' <span aria-label="confirmed">✓</span>' : ''}</button></li>`).join('');
/** The whole screen. confirm(id) gives the button for the top right corner. */
export const filesHtml = (on, { chosen = '', confirm, variants = false, ...opts }) => `<div class="ts-files"><div class="ts-files-bar"><b>Species files</b><span class="ts-confirm">${confirm(on)}</span></div>
  <nav class="ts-names" data-scroll="names" aria-label="Species"><ul>${names(TS.species, on, chosen)}</ul>${variants ? `<h3>On top of a species</h3><ul>${names(TS.variants, on, chosen)}</ul>` : ''}</nav><article class="ts-file" data-scroll="file" aria-live="polite" tabindex="0" aria-label="The file">${fileHtml(on, opts)}</article></div>`;
/** Opens another file without drawing the page again, so the list stays where it is. */
export function openFile(root, id, { confirm, ...opts }) {
  const file = root.querySelector('.ts-file'); file.innerHTML = fileHtml(id, opts); file.scrollTop = 0; file.classList.remove('scan'); void file.offsetWidth; file.classList.add('scan');
  root.querySelector('.ts-confirm').innerHTML = confirm(id); for (const b of root.querySelectorAll('[data-view]')) if (b.dataset.view === id) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
}
/** Up and down walk through the names, and the open one is in sight. */
export function wireNames(root) {
  const nav = root.querySelector('.ts-names'); if (!nav) return; root.querySelector('.ts-files').style.setProperty('--top', `${document.querySelector('.top')?.offsetHeight || 0}px`);      // on a phone the confirm bar stays under the site's header
  nav.addEventListener('keydown', e => { const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!by) return; const all = [...nav.querySelectorAll('button')], b = all[all.indexOf(document.activeElement) + by]; e.preventDefault(); if (b) { b.focus(); b.click(); } });
}
export function showName(root) {
  const nav = root.querySelector('.ts-names'), b = nav?.querySelector('[aria-current]'); if (!b) return; const n = nav.getBoundingClientRect(), r = b.getBoundingClientRect();
  nav.scrollTop += r.top - n.top - (n.height - r.height) / 2; nav.scrollLeft += r.left - n.left - (n.width - r.width) / 2;
}

// ------------------------------------------------------------------ Tropes
export const tropeSays = t => `${t.name}: ${t.order.map((k, i) => `${STATS[k]} d${DICE[i]}`).join(', ')}`;
/** The dice of a Trope, folded in until it's pointed at, has the focus or is picked. */
export const fan = t => `<span class="ts-fan" aria-hidden="true"><span>${t.order.map((k, i) => `<span style="--i:${i}"><small>${STATS[k]}</small>${dieIcon(DICE[i])}</span>`).join('')}</span></span>`;

// ------------------------------------------------------------------ dice to drag
/** The six stats, each with its die. order: the stats from d20 to d4. */
export function slotsHtml(c, order) {
  return `<div class="ts-slots">${Object.entries(STATS).map(([k, n]) => {
    const die = DICE[order.indexOf(k)], s = statOf(c, k), other = s.die !== die || s.bonus;
    return `<div class="ts-slot" data-slot="${k}"><b>${n}</b><button type="button" class="ts-die" data-die="${k}" aria-pressed="false" aria-label="${n} has the d${die}">${dieIcon(die)}</button>${other ? `<span class="ts-net ${s.die < die || s.bonus < 0 ? 'bad' : ''}" title="${esc(s.why.join(', '))}">Rolls d${s.die}${s.bonus ? ` ${signed(s.bonus)}` : ''}</span>` : ''}<small>${esc(get('stats', k)?.text || '')}</small></div>`;
  }).join('')}</div>`;
}
/** Lets the dice be dragged onto each other, or pressed one after the other (also with the keyboard). swap(a, b): the stats to trade; draws the page again. */
export function wireDice(root, swap) {
  const box = root.querySelector('.ts-slots'); if (!box) return; let held = '', dragged = false;
  const die = k => root.querySelector(`[data-die="${k}"]`), hold = k => { held = k; for (const d of box.querySelectorAll('[data-die]')) d.setAttribute('aria-pressed', String(d.dataset.die === k)); };
  const trade = (a, b) => {
    const was = [die(a).getBoundingClientRect(), die(b).getBoundingClientRect()]; swap(a, b);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) [[b, was[0]], [a, was[1]]].forEach(([k, r]) => { const d = die(k), now = d.getBoundingClientRect(); d.animate([{ transform: `translate(${r.left - now.left}px, ${r.top - now.top}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2, .8, .3, 1)' }); });
    die(b).focus({ preventScroll: true });
  };
  box.addEventListener('click', e => { const d = e.target.closest('[data-die]'); if (dragged) { dragged = false; return; } if (!d) return; const k = d.dataset.die; if (!held) hold(k); else if (held === k) hold(''); else trade(held, k); });
  box.addEventListener('keydown', e => { if (e.key === 'Escape' && held) hold(''); });
  box.addEventListener('pointerdown', e => {
    const d = e.target.closest('[data-die]'); if (!d || e.button || !e.isPrimary) return; const x = e.clientX, y = e.clientY, id = e.pointerId; let over = null; dragged = false;
    const at = v => v.pointerId === id, light = s => { if (s === over) return; over?.classList.remove('over'); over = s; over?.classList.add('over'); };
    const move = v => {
      if (!at(v)) return; if (!dragged && Math.hypot(v.clientX - x, v.clientY - y) < 5) return; if (!dragged) { dragged = true; hold(''); d.classList.add('drag'); } v.preventDefault();
      d.style.transform = `translate(${v.clientX - x}px, ${v.clientY - y}px) scale(1.12)`; const s = document.elementFromPoint(v.clientX, v.clientY)?.closest?.('[data-slot]'); light(s && s.dataset.slot !== d.dataset.die ? s : null);
    };
    const stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', drop); };
    const drop = v => { if (!at(v)) return; stop(); light(null); d.classList.remove('drag'); d.style.transform = ''; setTimeout(() => { dragged = false; }); };
    const up = v => { if (!at(v)) return; const to = over?.dataset.slot; if (!dragged || !to) return drop(v); stop(); over.classList.remove('over'); trade(d.dataset.die, to); };
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', drop);
  });
  box.addEventListener('dragstart', e => e.preventDefault());
}
