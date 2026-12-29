// The tutorial's guide: a small card that goes along over the real pages, frames what it talks about, and notices when it's done.
// learn.js is the tutorial's own page, learnplay.js the lesson on how the game is played, learnkit.js what's remembered and the practice things. The words and steps are in the private tutorial pack.
//
// A step of a lesson: { go, here, at, text, when, well, make, maybe, if }
//   go     its address, with {names} from learnkit.js. Without it: where the step before was.      here   other addresses where it makes sense, * for anything
//   at     what to frame: a selector; several with || between: the first that's on the screen. While a window is open, only what's in it counts
//   when   how to know it's done: { hash } { see } { gone } { press } (pressed or changed) { more } (a count from learnkit.js that went up). Without it: the reader presses Next
//   well   words for afterwards: they wait to be read. Without them the card goes on by itself
//   make   'camp', 'pilot', 'fleet' or 'diary': what the reader makes in this step is for practice: it's marked, and cleared away at the end
//   maybe  it's fine if what it frames isn't there      if   'ready' (this person has the hidden packs) or '!ready'
// Doing a later step's thing moves the card along. The card is a popover, so nothing covers it, and it moves into an open window, because the rest of the page is dead meanwhile.
// It holds no fields: the pages wait with redrawing while somebody types.
import { esc } from '../../js/shared/text.js';
import { md } from './data.js';
import { sheet, still } from './look.js';
import { afterLesson, claim, count, fill, finish, lesson, markPilots, practice, putBack, ready, remember, snapshot, state, stepsOf } from './learnkit.js';

const inBook = () => /^#\/ln(\/|\?|$)/.test(location.hash), onLearn = () => /^#\/ln\/learn(\/|\?|$)/.test(location.hash), bare = h => h.split('?')[0];
const glob = (g, h) => { const f = fill(g).to; return f !== undefined && new RegExp(`^${f.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(h); };

// ------------------------------------------------------------------ finding things
export const rectOf = e => { const r = e.getBoundingClientRect(); if (r.width > 1 && r.height > 1) return r; const l = [...e.children].map(c => c.getBoundingClientRect()).filter(c => c.width > 1 && c.height > 1); if (!l.length) return r; const [a, b, c, d] = [Math.min(...l.map(x => x.left)), Math.min(...l.map(x => x.top)), Math.max(...l.map(x => x.right)), Math.max(...l.map(x => x.bottom))]; return { left: a, top: b, right: c, bottom: d, width: c - a, height: d - b }; };
const seen = e => { if (e.closest('.ln-guide')) return false; const r = rectOf(e); return r.width > 1 && r.height > 1 && (e.checkVisibility?.({ visibilityProperty: true }) ?? true); };
const windowOpen = () => [...document.querySelectorAll('dialog[open]')].at(-1) || null;
/** The first thing on the screen that fits. */
export function pick(q) { const root = windowOpen() || document; for (const s of (fill(q || '').to ?? '').split('||').map(x => x.trim()).filter(Boolean)) { let l = []; try { l = [...root.querySelectorAll(s)]; if (root.matches?.(s)) l.unshift(root); } catch { /* not a selector */ } const e = l.find(seen); if (e) return e; } return null; }
const hits = (q, e) => (fill(q || '').to ?? '').split('||').some(s => { try { return !!e.closest?.(s.trim()); } catch { return false; } });

// ------------------------------------------------------------------ the walk
let S = null;      // { l, w: its steps, i, el, ok, gone, away, end, base: counts as the step began, done: later steps already done }
const step = () => S?.w[S.i], home = (i = S.i) => { for (let n = i; n >= 0; n--) if (S.w[n].go) return S.w[n]; return {}; };
const at = (i = S.i) => { const s = S.w[i], b = home(i), h = s.here || (s.go ? '' : b.here); return h ? [].concat(h).some(x => glob(x, location.hash)) || glob(b.go || '', location.hash) : !b.go || glob(bare(b.go), bare(location.hash)); };
const met = i => { const w = S.w[i].when; if (!w) return false; if (w.hash) return glob(w.hash, location.hash); if (w.see) return !!pick(w.see); if (w.gone) return !pick(w.gone); if (w.more) return count(w.more) > (S.base[w.more] ?? Infinity); return false; };
const save = more => remember({ walk: { ...state().walk, id: S.l.id, i: S.i, ...more }, step: { ...state().step, [S.l.id]: S.i } });

/** Starts a lesson, where it was left or at its first step. plan: it's one of several that were ticked. */
export async function start(id, { from = state().step[id] || 0, plan = !!state().walk?.plan } = {}) {
  const l = lesson(id); if (!l) return; if (l.page) { remember({ walk: null, plan }); location.hash = l.page; return; }
  sleep(); snapshot(l); for (const k of l.needs || []) await practice(k); remember({ walk: { id, i: Math.max(0, Math.min(from, stepsOf(l).length - 1)), plan }, small: false }); await wake(); if (S) await go(true);
}
/** Every page of the book calls this: the card is there while there's a walk, and gone when there's none. */
export async function wake() {
  const w = state().walk, l = w && lesson(w.id); if (!l || !inBook()) { sleep(); return; } await sheet('learn.css'); if (S?.l.id === l.id) { tick(); return; } if (state().walk?.id !== l.id) return;
  sleep(); const steps = stepsOf(l); S = { l, w: steps, i: Math.min(w.i, steps.length - 1), base: {}, done: new Set() }; const el = S.el = document.createElement('div'); el.className = 'ln-guide'; el.popover = 'manual'; el.innerHTML = '<i class="ln-gring" hidden></i><section class="ln-gcard" role="region" aria-label="Tutorial"></section>';
  for (const t of ['pointerdown', 'click', 'change']) el.addEventListener(t, e => e.stopPropagation()); el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); press('small'); } e.stopPropagation(); }); el.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) press(b.dataset.g); });
  settle(); enter(); S.timer = setInterval(tick, 200);
}
export function sleep() { if (!S) return; clearInterval(S.timer); clearTimeout(S.later); S.el.remove(); S = null; }
/** The card belongs in the topmost open window, or else in the page. */
function settle() { const top = windowOpen() || document.body; if (S.el.parentElement !== top || !S.el.isConnected) { const had = S.el.contains(document.activeElement); top.append(S.el); if (had) S.el.querySelector('.primary, button')?.focus({ preventScroll: true }); } try { if (!S.el.matches(':popover-open')) S.el.showPopover(); } catch { /* a browser without popovers */ } }

function enter(ok = false) {
  clearTimeout(S.later); S.ok = ok; S.gone = S.stale = S.end = false; S.lost = S.scrolled = 0; S.spot = -1; for (const x of S.w) if (x.when?.more) S.base[x.when.more] = count(x.when.more); for (const k of S.done) if (k <= S.i) S.done.delete(k);
  if (S.told?.i !== S.i) S.told = null; if (step().make && !ok) claim(step().make, 'start'); S.away = !at(); if (!ok && !S.away && step().when && !step().when.more && met(S.i)) S.ok = S.stale = true; save(); S.was = S.w.map((x, k) => k > S.i && met(k)); draw(); if (S.ok && !S.stale) follow();
}
/** A step that's done goes on by itself, unless there's something to read first. */
function follow() { if (step().well || S.i >= S.w.length - 1) return; const i = S.i; S.later = setTimeout(() => { if (S?.i === i && S.ok) press('next'); }, 650); }
function good() { if (step().make) claim(step().make, 'end'); S.ok = true; S.away = S.gone = false; draw(); follow(); }
/** Opens the page of this step. A thing it needs that's gone (deleted, or this lesson came first) is made again. */
async function go(force = false) {
  const b = home(); if (!b.go || (!force && at())) return; for (let n = 0; n < 4; n++) { const f = fill(b.go); if (!f.need) { if (location.hash !== f.to) { location.hash = f.to; await new Promise(r => setTimeout(r, 60)); } break; } await practice(f.need); if (!S) return; S.told = { i: S.i, words: 'I’ve set out something for practice here. It says so in its name.' }; } if (S) enter(S.ok);
}
async function press(k) {
  if (!S) return; const last = S.i >= S.w.length - 1, id = S.l.id, plan = !!state().walk?.plan;
  if (k === 'small' || k === 'big') { remember({ small: k === 'small' }); draw(); S.el.querySelector('.primary, [data-g="big"]')?.focus({ preventScroll: true }); return; }
  if (k === 'stop') { markPilots(); remember({ walk: null, plan }); putBack(); sleep(); location.hash = '#/ln/learn'; return; }
  if (k === 'there') { await go(true); return; }
  if (k === 'show') { const t = pick(step().at); if (!t) return; S.scrolled = 0; put(); const f = 'a[href], button, input, select, textarea, summary, [tabindex]'; (t.matches(f) ? t : t.querySelector(f))?.focus({ preventScroll: true }); return; }
  if (k === 'again') { let i = S.i - 1; while (i > 0 && !(at(i) && S.w[i].at && pick(S.w[i].at))) i--; S.i = Math.max(0, i); enter(); await go(); return; }
  if (k === 'back') { S.i = Math.max(0, S.i - 1); enter(); await go(); return; }
  if (k === 'more') { const n = afterLesson(id, plan); sleep(); remember({ walk: null }); if (n) await start(n.id, { from: 0, plan }); else location.hash = '#/ln/learn'; return; }
  if (k === 'next') { if (step().make) claim(step().make, 'end'); if (last) { finish(id); markPilots(); putBack(); S.end = true; S.ok = false; draw(); return; } S.i++; const done = S.done.has(S.i); enter(done); if (!done && !at()) await go(true); }
}
/** What the reader did by themselves, a step or a few further on. */
function ahead() {
  const told = new Set(step().when ? [JSON.stringify(step().when)] : []);      // the same sign further on means the same thing again: it waits for its own turn
  for (let k = S.i + 1; k <= Math.min(S.w.length - 1, S.i + 3); k++) { const w = S.w[k].when; if (S.w[k - 1].make && k - 1 === S.i && !S.ok) return; if (!w) continue; const key = JSON.stringify(w), now = met(k); if (told.has(key)) { S.was[k] = now; continue; } told.add(key); if (now && !S.was[k] && at(k) && !(w.gone && k > S.i + 1)) { S.i = k; good(); save(); return; } S.was[k] = now; }
}
function notice(e) {
  if (!S || S.end || e.target.closest?.('.ln-guide')) return; if (S.away && !at()) return;
  const isIt = k => { const p = S.w[k].when?.press; if (!p || !hits(p, e.target)) return false; const t = e.target, field = t.matches?.('select, input, textarea'); return e.type === 'change' ? field : !field; };
  if (!S.ok && isIt(S.i)) { setTimeout(() => S && good(), 0); return; } for (let k = S.i + 1; k <= Math.min(S.w.length - 1, S.i + 3); k++) { if (S.w[k - 1].when && !(S.ok && k === S.i + 1) && !(k - 1 === S.i)) break; if (isIt(k)) { setTimeout(() => { if (!S) return; S.i = k; good(); save(); }, 0); return; } }
}
for (const t of ['click', 'change']) document.addEventListener(t, notice, true);
addEventListener('hashchange', () => { if (!inBook()) sleep(); });
document.addEventListener('keydown', e => { if (e.key === 'F8' && S) { e.preventDefault(); (S.el.querySelector('.primary') || S.el.querySelector('button'))?.focus({ preventScroll: true }); } });

function draw() {
  const card = S.el.querySelector('.ln-gcard'), s = step(), n = S.w.length, had = card.contains(document.activeElement) ? document.activeElement.dataset.g || 'next' : '', small = state().small && !S.end, b = (k, w, main) => `<button type="button" class="btn small${main ? ' primary' : ''}" data-g="${k}">${w}</button>`;
  const next = S.end && afterLesson(S.l.id, !!state().walk?.plan), win = windowOpen(); let said, foot;
  if (S.end) { said = `<p><b>That was this lesson.</b> ${next ? `Next comes: ${esc(next.name)}.` : state().mine.length ? 'On the tutorial’s page you can clear away what you made for practice.' : ''}</p>`; foot = `${next ? b('stop', 'Stop here') : ''}${b('more', next ? 'Next lesson' : 'To the tutorial', true)}`; }
  else if (S.away && !S.ok) { said = '<p>You’re on another page now. Look around as long as you like.</p>'; foot = b('stop', 'Stop the lesson') + b('there', 'Back to the step', true); }
  else {
    const free = S.ok || !s.when; said = `${S.gone ? `<p class="ln-gnote">${win ? 'I can’t find it here. Maybe it’s behind this window: close the window first.' : 'It isn’t on the page now. Its window may be closed, or the page has changed.'}</p>` : ''}${S.told ? `<p class="ln-gnote">${esc(S.told.words)}</p>` : ''}${S.ok && !S.stale && s.well ? `<div class="ln-gwell">${md(s.well)}</div>` : `${md(s.text)}${S.stale ? '<p class="ln-gnote">That’s done already.</p>' : S.ok ? '<p class="ln-gwell">Good.</p>' : ''}`}`;
    foot = `${S.i ? b('back', 'Back') : ''}${S.gone && !win && S.i ? b('again', 'Open it again', true) : s.at && !S.ok && !S.gone ? b('show', 'Show me') : ''}${b('next', free ? (S.i < n - 1 ? 'Next' : 'Lesson done') : 'Skip this', free && !S.gone)}`;
  }
  S.el.classList.toggle('small', !!small); S.el.dataset.step = `${S.l.id}/${S.i}`; S.el.dataset.is = S.end ? 'end' : S.away && !S.ok ? 'away' : S.gone ? 'gone' : S.stale ? 'stale' : S.ok ? 'ok' : 'wait';
  card.innerHTML = small ? `<button type="button" class="btn primary" data-g="big">Tutorial: ${esc(S.l.name)}, step ${S.i + 1} of ${n}</button>` : `<div class="ln-ghead"><b>${esc(S.l.name)}</b><span>${S.end ? '' : `${S.i + 1} of ${n}`}</span><button type="button" data-g="small" aria-label="Make this card small" title="Make this card small">–</button><button type="button" data-g="stop" aria-label="Stop here. Your place is kept" title="Stop here. Your place is kept">×</button></div><div class="ln-gsay" aria-live="polite">${said}</div><div class="ln-gfoot">${foot}</div>`;
  if (had) (card.querySelector(`[data-g="${had}"]`) || card.querySelector('.primary') || card.querySelector('button'))?.focus({ preventScroll: true }); put();
}
function tick() {
  if (!S) return; const aside = onLearn(); S.el.classList.toggle('aside', aside); if (aside) return; settle(); if (S.end) { put(); return; }
  if (!S.ok && !(S.away && !at()) && step().when && met(S.i)) { good(); put(); return; } if (S.ok && step().make) claim(step().make, 'end');
  ahead(); const away = !at(); if (away !== S.away && !S.ok) { S.away = away; draw(); }
  S.lost = step().at && !step().maybe && !S.away && !S.ok && !pick(step().at) ? S.lost + 1 : 0; const gone = S.lost > 12; if (gone !== !!S.gone) { S.gone = gone; draw(); } put();
}

// ------------------------------------------------------------------ where the card stands
const over = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
/** Scrolls something into the part of the screen that the card leaves free. */
function bring(t, y0, y1) {
  for (let p = t.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) { const c = getComputedStyle(p); if (p.scrollWidth > p.clientWidth + 2 && /auto|scroll/.test(c.overflowX)) { const r = rectOf(t), q = p.getBoundingClientRect(); if (r.width < q.width && (r.left < q.left || r.right > q.right)) p.scrollLeft += r.left - q.left - (q.width - r.width) / 2; } if (p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(c.overflowY)) { const r = rectOf(t), q = p.getBoundingClientRect(), a = Math.max(q.top, y0), z = Math.min(q.bottom, y1); if (r.top < a || r.bottom > z) p.scrollTop += r.top - a - Math.max(8, (z - a - r.height) / 2); } }
  if (t.closest('dialog, .top')) return; const r = rectOf(t); if (r.top < y0 || r.bottom > y1) scrollBy({ top: r.top - y0 - Math.max(8, (y1 - y0 - r.height) / 2), behavior: still() || S.scrolled ? 'instant' : 'smooth' });
}
function put() {
  if (!S?.el) return; const card = S.el.querySelector('.ln-gcard'), ring = S.el.querySelector('.ln-gring'), t = !S.end && !S.away && !(S.ok && !S.stale) && step().at ? pick(step().at) : null, W = document.documentElement.clientWidth, H = innerHeight, m = 10, c = card.getBoundingClientRect(), w = c.width, h = c.height, top = Math.max(0, Math.min(90, document.querySelector('.top')?.getBoundingClientRect().bottom || 0));
  if (t && t !== S.seen) { S.seen = t; S.scrolled = 0; } const narrow = W < 700, win = windowOpen(); if (t && (S.scrolled || 0) < 5) { const r = rectOf(t); bring(t, (win ? 0 : top) + 14, r.height > H - h - top - 40 ? H * 2 : narrow ? H - h - 3 * m : H - 24); S.scrolled = (S.scrolled || 0) + 1; }
  let r = null; if (t) { const q = rectOf(t), a = { left: Math.max(3, q.left - 6), top: Math.max(3, q.top - 6), right: Math.min(W - 3, q.right + 6), bottom: Math.min(H - 3, q.bottom + 6) }; if (a.right - a.left > 4 && a.bottom - a.top > 4) { r = a; Object.assign(ring.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.right - a.left}px`, height: `${a.bottom - a.top}px` }); } } ring.hidden = !r;
  const x1 = W - w - m, y1 = H - h - m, y0 = win ? m : top + m, spots = narrow ? [[(W - w) / 2, y1], [(W - w) / 2, y0]] : [[x1, y1], [m, y1], [x1, y0], [m, y0], [x1, (y0 + y1) / 2], [m, (y0 + y1) / 2]]; if (r) spots.push(...(narrow ? [[(W - w) / 2, r.bottom + m], [(W - w) / 2, r.top - h - m]] : [[r.right + m, r.top], [r.left - w - m, r.top], [r.left, r.bottom + m], [r.left, r.top - h - m], [x1, r.bottom + m], [x1, r.top - h - m]]));
  const box = ([x, y]) => { x = Math.max(4, Math.min(W - w - 4, x)); y = Math.max(4, Math.min(H - h - 4, y)); return { left: x, top: y, right: x + w, bottom: y + h }; }, keys = win ? [...win.querySelectorAll('footer .btn, .x')].map(rectOf) : [...document.querySelectorAll('.toast')].map(rectOf), wr = win?.getBoundingClientRect();
  let best = null; spots.forEach((s, i) => { const b = box(s), cost = (r ? over(b, r) * 40 : 0) + keys.reduce((n, k) => n + over(b, k) * 6, 0) + (wr ? over(b, wr) * .15 : 0) + i * 30 - (S.spot === i ? 400 : 0); if (!best || cost < best.cost) best = { cost, b, i }; }); S.spot = best.i; Object.assign(card.style, { left: `${best.b.left}px`, top: `${best.b.top}px` });
}
addEventListener('resize', () => { if (S) { S.scrolled = 0; put(); } });
export const showing = () => (S ? { id: S.l.id, i: S.i, is: S.el.dataset.is, step: step() } : null);
export { ready };
