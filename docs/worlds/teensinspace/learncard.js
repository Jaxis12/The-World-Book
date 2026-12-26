// The tutorial's guide on the real pages: a card in a corner (a sheet at the bottom of a phone) and a ring round what to press next.
// Both are popovers, so nothing cuts them off. A pop-up of the site makes everything outside it dead, so the card moves into it while it's open.
import { esc } from '../../js/shared/text.js';
import { md } from './data.js';

const PHONE = 700, GAP = 12;
let card = null, ring = null, watch = null, frame = 0, on = null, spot = null, spotKey = '', corner = '', box = null, folded = false, still = false;
const phone = () => innerWidth < PHONE, dialog = () => document.querySelector('dialog[open]'), root = document.documentElement;

/**
 * Shows a step. o: { title, count, h, t, stuck, rows: [text], back, last, small, go(what) } go gets 'next', 'back', 'skip', 'all', 'leave' or 'there'.
 * small: only a way back to a lesson that is a page of its own.
 */
export function show(o, focus = false) {
  on = o; if (!card) make(); folded = false; spot = null; spotKey = '';
  card.innerHTML = o.small ? `<p class="g-top"><b>${esc(o.title)}</b><button type="button" class="g-x" data-g="leave" aria-label="Stop the tutorial" title="Stop the tutorial"></button></p><p class="g-do"><button type="button" class="btn small primary" data-g="there">Back to the lesson</button></p>`
    : `<p class="g-top"><span>${esc(o.title)}<small>${esc(o.count)}</small></span><button type="button" class="g-fold" data-g="fold" aria-expanded="true">Make it small</button><button type="button" class="g-x" data-g="leave" aria-label="Stop the tutorial" title="Stop the tutorial"></button></p>
      <div class="g-body" tabindex="0" role="group" aria-label="This step"><p class="g-h" role="heading" aria-level="2" tabindex="-1">${esc(o.h)}</p><div class="g-text">${md(o.t)}</div>${o.stuck ? `<div class="g-stuck" hidden>${md(o.stuck)}</div>` : ''}</div><ol class="g-rows">${o.rows.map((r, i) => `<li data-row="${i}"><i aria-hidden="true"></i><span>${md(r).replace(/^<p>|<\/p>$/g, '')}</span></li>`).join('')}</ol><p class="g-note" hidden></p>
      <p class="g-do">${o.back ? '<button type="button" class="btn small" data-g="back">Back</button>' : ''}<button type="button" class="btn small" data-g="next">${o.last ? 'Finish the lesson' : 'Next'}</button><button type="button" class="linklike g-where" data-g="there" hidden></button></p><p class="g-more">${o.stuck ? '<button type="button" class="linklike" data-g="hand" aria-expanded="false">Need a hand?</button>' : ''}<button type="button" class="linklike" data-g="skip">Skip this lesson</button><button type="button" class="linklike" data-g="all">All lessons</button></p>`;
  card.classList.toggle('small', !!o.small); card.insertAdjacentHTML('beforeend', '<p class="g-say" role="status"></p>'); raise(); place(); if (focus) card.querySelector('.g-h')?.focus({ preventScroll: true });
}
/** ticks: which rows are done. note: a message under them. away: the page is another one than the step's. */
export function update({ ticks = [], note = '', warn = '', away = false, at = null, stay = false, news = '' }) {
  if (!card || on.small) return; const rows = card.querySelectorAll('[data-row]'); let next = -1;
  rows.forEach((r, i) => { const t = !!ticks[i]; if (!t && next < 0) next = i; if (r.classList.contains('done') !== t) { r.classList.toggle('done', t); r.querySelector('.g-ok')?.remove(); if (t) r.insertAdjacentHTML('beforeend', '<span class="g-ok"> (done)</span>'); } }); rows.forEach((r, i) => r.classList.toggle('g-now', i === next));
  const n = card.querySelector('.g-note'), w = card.querySelector('.g-where'); const words = warn || note; if (n.textContent !== words) { n.textContent = words; n.hidden = !words.trim(); }
  card.querySelector('[data-g=next]').classList.toggle('primary', next < 0 || !!note); w.hidden = !(away || (at && hidden(at))); const says = away ? 'Take me there' : 'Show me where'; if (w.textContent !== says) { w.textContent = says; w.classList.toggle('g-go', away); }
  if (news) card.querySelector('.g-say').textContent = news; aim(away ? null : at, stay);
}
export function hide() { if (!card) return; cancelAnimationFrame(frame); watch.disconnect(); card.remove(); ring.remove(); card = ring = watch = on = spot = box = null; corner = ''; root.style.removeProperty('--ts-guide'); delete document.body.dataset.guide; }
export const visible = () => !!card;

function make() {
  card = document.createElement('div'); card.id = 'tsGuide'; card.popover = 'manual'; card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'Tutorial guide'); ring = document.createElement('div'); ring.id = 'tsPoint'; ring.popover = 'manual'; ring.setAttribute('aria-hidden', 'true');
  card.addEventListener('click', e => { const w = e.target.closest('[data-g]')?.dataset.g; if (!w) return; e.stopPropagation(); if (w === 'fold') return fold(); if (w === 'hand') return hand(); if (w === 'there' && spot && !on.small && !card.querySelector('.g-where').classList.contains('g-go')) return scrollTo(); on.go(w); });
  for (const t of ['pointerdown', 'keydown', 'change', 'input']) card.addEventListener(t, e => e.stopPropagation());      // the page's own keys and pop-ups don't hear it
  box = document.body; watch = new MutationObserver(raise); watch.observe(document.body, { childList: true }); document.body.dataset.guide = ''; follow();
}
function fold() { folded = !folded; card.classList.toggle('folded', folded); const b = card.querySelector('.g-fold'); b.textContent = folded ? 'Open it' : 'Make it small'; b.setAttribute('aria-expanded', String(!folded)); }
function hand() { if (folded) fold(); const s = card.querySelector('.g-stuck'), b = card.querySelector('[data-g=hand]'); s.hidden = !s.hidden; b.setAttribute('aria-expanded', String(!s.hidden)); b.textContent = s.hidden ? 'Need a hand?' : 'Hide the hint'; if (!s.hidden) s.scrollIntoView({ block: 'nearest' }); }
/** Into the pop-up that's open, or back onto the page, and on top of what's there. */
function raise() {
  if (!card) return; const to = dialog() || document.body; if (card.parentNode === to && card.matches(':popover-open') && ring.isConnected && box === to) return; const had = card.contains(document.activeElement) ? document.activeElement : null; box = to;
  for (const e of [ring, card]) { if (e.matches(':popover-open')) e.hidePopover(); to.append(e); e.showPopover(); } had?.focus({ preventScroll: true }); corner = ''; spotKey = '';
}
const rect = e => { const r = e.getBoundingClientRect(); return { l: Math.max(0, r.left), t: Math.max(0, r.top), r: Math.min(innerWidth, r.right), b: Math.min(innerHeight, r.bottom) }; };
const over = (a, b) => (a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0);
/** Whether it's out of sight: outside the window, or scrolled away inside a list. */
function hidden(e) { const r = rect(e); if (r.r - r.l < 6 || r.b - r.t < 6) return true; for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowY)) { const q = rect(p); if (r.b <= q.t + 4 || r.t >= q.b - 4) return true; } return false; }
const head = () => (dialog() ? 0 : document.querySelector('.top')?.getBoundingClientRect().bottom || 0);

/** Points at something. It's brought into sight once, when it's new. */
function aim(e, stay) {
  if (!e?.isConnected) { spot = null; spotKey = ''; return; } spot = e; const key = `${e.tagName}.${e.className}${JSON.stringify(e.dataset)}${e.name || ''}${e.getAttribute('href') || ''}`; if (key === spotKey) return; spotKey = key; card.style.maxHeight = ''; still = stay; ring.hidePopover(); ring.showPopover(); if (!still) scrollTo();
}
function scrollTo() {
  if (!spot) return; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, tall = spot.offsetHeight > innerHeight * 0.45, r = rect(spot), c = card.getBoundingClientRect(), free = phone() ? innerHeight - c.height - GAP : innerHeight,
    wide = !phone() && !dialog() && r.l < c.width + 40 && r.r > innerWidth - c.width - 40;      // nothing fits beside it: then it goes to the top and the card under it
  if (!hidden(spot) && r.t >= Math.max(0, head()) && (tall ? r.t < free * 0.6 : spot.getBoundingClientRect().bottom <= free) && !(wide && !tall && Math.min(...clash(r)) > 0)) return; spot.scrollIntoView({ block: tall || wide ? 'start' : 'center', inline: 'nearest', behavior: calm ? 'auto' : 'smooth' });
}
function follow() {
  if (!card) return; frame = requestAnimationFrame(follow); if (!card.isConnected) return raise();
  const seen = spot?.isConnected && spot.getClientRects().length && !hidden(spot) ? rect(spot) : null, s = ring.style, low = phone() && corner === 'bottom' && seen ? innerHeight - card.offsetHeight : innerHeight; if (seen && seen.b > low && low - seen.t > 40) seen.b = low - 8;      // not across the card
  if (seen) { const css = `translate(${Math.round(seen.l - 6)}px, ${Math.round(seen.t - 6)}px)`; if (s.transform !== css) s.transform = css; const w = `${Math.round(seen.r - seen.l + 12)}px`, h = `${Math.round(seen.b - seen.t + 12)}px`; if (s.width !== w) s.width = w; if (s.height !== h) s.height = h; }
  ring.classList.toggle('on', !!seen); place(seen);
}
/** How much of what it points at the card would cover, for each corner. */
const clash = r => { const w = card.offsetWidth, h = card.offsetHeight, me = (l, t) => ({ l, t, r: l + w, b: t + h }), x = innerWidth - w - GAP - 8, y = innerHeight - h - GAP, top = Math.max(0, head()) + GAP; return [me(x, y), me(GAP, y), me(x, top), me(GAP, top)].map(a => over(a, r)); };
/** The corner where it covers nothing it points at, and as little as it can of an open pop-up. It stays where it is while that's fine. */
function place(seen = null) {
  const w = card.offsetWidth, h = card.offsetHeight, top = Math.max(0, head()) + GAP, small = phone(), size = `${h}px`; if (root.style.getPropertyValue('--ts-guide') !== size) root.style.setProperty('--ts-guide', size);
  const spots = small ? { bottom: [(innerWidth - w) / 2, innerHeight - h], top: [(innerWidth - w) / 2, dialog() ? 0 : top - GAP] } : { br: [innerWidth - w - GAP - 8, innerHeight - h - GAP], bl: [GAP, innerHeight - h - GAP], tr: [innerWidth - w - GAP - 8, top], tl: [GAP, top] };
  const pop = dialog() && !small ? rect(dialog()) : null, bad = k => { const [x, y] = spots[k], me = { l: x, t: y, r: x + w, b: y + h }; return over(me, seen && { l: seen.l - 6, t: seen.t - 6, r: seen.r + 6, b: seen.b + 6 }) * 20 + over(me, pop); };
  if (!spots[corner] || bad(corner) > 0) { const best = Object.keys(spots).reduce((a, k) => (bad(k) < bad(a) ? k : a)); if (!spots[corner] || bad(best) < bad(corner) * 0.8) corner = best; }
  // still in the way, beside something as wide as the page: less high, if there's room under it
  if (!small && !pop && seen && bad(corner) > 0 && !card.style.maxHeight) { const room = innerHeight - seen.b - 3 * GAP; if (room > 260 && room < h) card.style.maxHeight = `${Math.round(room)}px`; }
  const [x, y] = spots[corner], css = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; if (card.style.transform !== css) card.style.transform = css; if (card.dataset.at !== corner) card.dataset.at = corner;
}
