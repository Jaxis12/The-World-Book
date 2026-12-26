// The tutorial's guide card: it stays with the reader on the game's real pages, points at the real button, and notices when a step is done.
// A step: { say, go: the page it's on, at: what to point at (a selector), done: how it's noticed, after: said when it's done, form: its page forgets
// what was typed when it's left, any: its page can't be known beforehand, make: 'pc' | 'case' | 'story' it creates }. done: { click | change | drag | press | see | gone: selector },
// { to: address } or { save: 'pc' | 'case' | 'story' }. Pop-ups (dialogs) make everything behind them unusable, so the card moves into an open one.
import { esc } from '../../js/shared/text.js';
import { md } from './data.js';
import { mind, note, lesson, partOf, beside, finish, fill, keep, begin, news } from './learn-state.js';

const NARROW = 760, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const hashPath = () => decodeURIComponent(location.hash.split('?')[0]).replace(/\/$/, ''), addr = a => `#/coc${a ? `/${fill(a)}` : ''}`, pathOf = a => addr(a).split('?')[0];
const inGame = () => /^#\/coc(\/|\?|$)/.test(location.hash), onLearn = () => /^#\/coc\/learn(\/|\?|$)/.test(location.hash);
const seen = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
const topDialog = () => [...document.querySelectorAll('dialog[open]')].pop() || null;
const isText = e => !!e?.matches?.('textarea, select, input:not([type=checkbox], [type=radio], [type=button], [type=file])');

let card = null, ring = null, dock = '', shut = false, timer = 0, state = null, looked = null, nudged = 0, said = '', came = '';
const steps = l => l?.walk || [], now = () => { const m = mind(); return m.on && m.walk ? steps(lesson(m.at))[m.step] : null; };
/** The page a step happens on: its own go, or the last one before it. */
const pageOf = (l, i) => { for (let j = i; j >= 0; j--) { const s = steps(l)[j]; if (s?.any) return null; if (s?.go !== undefined) return s.go; if (s?.done?.to || s?.done?.save) if (j < i) return null; } return null; };
const all = sel => { try { return [...document.querySelectorAll(fill(sel))].filter(seen); } catch { return []; } };
/** What a step points at: inside the open pop-up when there is one. */
function target(s) { if (!s?.at) return null; const l = all(s.at).filter(e => !card?.contains(e)), d = topDialog(); return (d ? l.find(e => d.contains(e)) : l[0]) || null; }

// ---- doing and noticing
function enter(i, { move = true } = {}) {
  const l = lesson(mind().at), s = steps(l)[i]; note({ step: i, walk: true, on: true }); state = { i, hit: false, done: false, was: false, at: performance.now(), from: hashPath() }; looked = null;
  if (move && s?.go !== undefined && hashPath() !== pathOf(s.go)) { location.hash = addr(s.go); }
  draw(); place();
}
const is = (d, x) => (d.see ? all(d.see).length > 0 : d.gone ? all(d.gone).length === 0 : d.to !== undefined ? hashPath() === pathOf(d.to) : false);
function saved(d) { const m = (d.save === 'pc' ? /^#\/coc\/investigators\/(?!new$)([a-z0-9]+)$/ : /^#\/coc\/c\/([A-Za-z0-9_-]+)\/wall$/).exec(hashPath()); if (!m || state.from === hashPath()) return false; keep(d.save, m[1]); return true; }
function check() {
  const s = now(), d = s?.done; if (!d || !state || state.done) return; if (state.hit) return yes(); if (d.save) { if (saved(d)) yes(); return; }
  if (!d.see && !d.gone && d.to === undefined) return; const it = is(d), t = performance.now() - state.at, p = pageOf(lesson(mind().at), mind().step);
  if (!it) { if (t > 250 && (p === null || hashPath() === pathOf(p))) state.was = true; return; }
  if (state.was) yes(); else if (t > 600) { state.done = state.already = true; draw(); }      // it was so before the step began
}
function yes() { const s = now(); state.done = true; draw(); if (s.after) return; const i = state.i; setTimeout(() => { if (state?.i === i && state.done && now() === s) next(); }, calm() ? 700 : 1000); }
function next() { const l = lesson(mind().at); if (mind().step + 1 >= steps(l).length) { state = null; note({ step: steps(l).length }); return draw(); } enter(mind().step + 1); }
function heard(e) {
  const s = now(), d = s?.done; if (!d || !state || state.done || card?.contains(e.target)) return; const at = sel => sel && e.target.closest?.(fill(sel)); let hit = false;
  if (e.type === 'click' && at(d.click)) hit = true;
  if (e.type === 'change' && at(d.change)) hit = e.target.type === 'checkbox' || e.target.type === 'radio' ? d.on === undefined || e.target.checked === d.on : e.target.type === 'file' ? e.target.files.length > 0 : e.target.tagName === 'SELECT' || e.target.value !== '';
  if (e.type === 'input' && at(d.change) && isText(e.target) && e.target.tagName !== 'SELECT') { clearTimeout(heard.t); const t = e.target, i = state.i; heard.t = setTimeout(() => { if (state?.i === i && !state.done && t.value !== '') { state.hit = true; check(); } }, 1800); }
  if (d.drag && e.type === 'pointerdown') heard.from = at(d.drag) ? { x: e.clientX, y: e.clientY } : null;
  if (d.drag && e.type === 'pointerup' && heard.from) { hit = Math.hypot(e.clientX - heard.from.x, e.clientY - heard.from.y) > 6 && !!document.querySelector('.pin.up'); heard.from = null; }      // up: it was picked up, not the wall moved
  if (d.drag && e.type === 'keydown' && /^Arrow/.test(e.key) && at(d.drag)) hit = true;
  if (hit) { state.hit = true; setTimeout(check, 60); }
}

// ---- the card
const head = (l, count) => `<header><b>${esc(l.title)}</b><small>${count}</small><button type="button" data-g="fold" aria-expanded="${!shut}" title="${shut ? 'Open the card' : 'Make the card small'}">${shut ? 'Open' : 'Fold'}</button><button type="button" data-g="stop" title="Stop for now. The tutorial remembers where you were">Stop</button></header>`;
function draw() {
  const m = mind(), l = lesson(m.at), show = m.on && l && inGame() && !onLearn(); if (!show) return hide();
  if (!card) { card = document.createElement('section'); card.className = 'coc-guide'; card.setAttribute('aria-label', 'Tutorial'); card.addEventListener('click', press); for (const t of ['keydown', 'pointerdown', 'submit', 'change', 'input']) card.addEventListener(t, e => { if (t !== 'keydown' || e.key !== 'Escape') e.stopPropagation(); }); ring = document.createElement('div'); ring.className = 'coc-ring'; ring.setAttribute('aria-hidden', 'true'); listen(true); }
  const n = steps(l).length, s = m.walk ? steps(l)[m.step] : null, on = document.activeElement?.closest?.('.coc-guide') ? document.activeElement.dataset.g : ''; let body = '', foot = '', count = '';
  if (!m.walk) { card.classList.add('pill'); body = ''; count = 'You’re in the middle of this lesson'; foot = `<a class="btn small primary" href="#/coc/learn/${l.id}" data-g="lesson">Back to the lesson</a>`; }
  else if (!s) { card.classList.remove('pill'); count = 'All steps seen'; body = '<p>That was the last step of this lesson.</p>'; const nx = beside(l.id, 1); foot = `<button type="button" class="btn small" data-g="again">Do it again</button><a class="btn small" href="#/coc/learn/${l.id}" data-g="lesson">Back to the lesson</a><button type="button" class="btn small primary" data-g="finish">${nx ? 'Next lesson' : 'Finish'}</button>`; }
  else {
    card.classList.remove('pill'); count = `${m.step + 1} of ${n}`; const p = pageOf(l, m.step), lost = !state?.done && p !== null && hashPath() !== pathOf(p) && !(s.done?.to !== undefined && hashPath() === pathOf(s.done.to)), task = !!s.done && !state?.done;
    body = `${state?.restart ? '<p class="coc-warnbox">This page forgot what was typed when it was left, so these steps start again.</p>' : ''}${md(fill(s.say))}${state?.done ? `<p class="coc-yes"><b>${state.already ? 'This is already so.' : 'Done.'}</b></p>${s.after ? md(fill(s.after)) : ''}` : ''}${lost ? '<p class="coc-warnbox">This step is on another page.</p>' : ''}`;
    foot = `<button type="button" class="btn small" data-g="back" ${m.step ? '' : 'disabled'}>Back</button>${lost ? '<button type="button" class="btn small" data-g="there">Take me there</button>' : s.at && !state?.done ? '<button type="button" class="btn small" data-g="goto">Go to it</button>' : ''}<button type="button" class="btn small${task ? '' : ' primary'}" data-g="next">${task ? 'Skip this step' : 'Next'}</button>`;
  }
  card.classList.toggle('folded', shut);
  if (!card.firstElementChild) card.innerHTML = '<div data-h></div><div class="coc-say" role="status" aria-live="polite" tabindex="-1"></div><footer></footer>';
  card.children[0].innerHTML = head(l, count); if (said !== body) { said = body; card.children[1].innerHTML = body; card.children[1].scrollTop = 0; } card.children[1].hidden = !body; card.children[2].innerHTML = foot;
  if (on) (card.querySelector(`[data-g="${on}"]:not([disabled])`) || card.querySelector('[data-g=next], [data-g=finish]') || card.children[1]).focus({ preventScroll: true });
  if (!card.isConnected) place(); clearInterval(timer); timer = setInterval(tick, 200); document.body.classList.toggle('coc-guided', m.walk);
}
function hide() { clearInterval(timer); timer = 0; card?.remove(); ring?.remove(); document.body.classList.remove('coc-guided'); for (const d of document.querySelectorAll('dialog.coc-beside')) d.classList.remove('coc-beside'); }
function press(e) {
  e.stopPropagation(); const g = e.target.closest('[data-g]')?.dataset.g, l = lesson(mind().at); if (!g) return;
  if (g === 'fold') { shut = !shut; draw(); place(); } if (g === 'stop') { note({ on: false }); hide(); } if (g === 'next') next(); if (g === 'back') enter(Math.max(0, mind().step - 1)); if (g === 'again') enter(0);
  if (g === 'there') { const p = pageOf(l, mind().step); if (p !== null) location.hash = addr(p); }
  if (g === 'goto') { const t = target(now()); if (t) { aim(t); const f = t.matches('a, button, input, select, textarea, [tabindex]') ? t : t.querySelector('a, button, input, select, textarea, [tabindex]'); f?.focus({ preventScroll: true }); } }
  if (g === 'finish') { finish(l.id); const nx = beside(l.id, 1); note({ walk: false, step: 0, at: nx?.id || l.id, on: !!nx }); hide(); location.hash = nx ? `#/coc/learn/${nx.id}` : '#/coc/learn/end'; }
}

// ---- where the card is, and the ring round what it points at
const rect = e => { const r = e.getBoundingClientRect(); return { x: Math.max(0, r.left), y: Math.max(0, r.top), r: Math.min(innerWidth, r.right), b: Math.min(innerHeight, r.bottom) }; };
const over = (a, b) => (a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.y, b.y)) : 0);
function aim(t) { const board = t.closest('.cork:not(.col)'), e = board && t !== board ? board : t; e.scrollIntoView({ block: e.getBoundingClientRect().height > innerHeight * 0.4 ? 'start' : 'center', behavior: calm() ? 'auto' : 'smooth' }); }
const stuck = t => getComputedStyle(t).position === 'sticky' && t.getBoundingClientRect().top >= 0 && t.getBoundingClientRect().bottom <= innerHeight;
function place() {
  if (!card || !mind().on) return; const d = topDialog(), host = d || document.body; if (card.parentNode !== host) { const f = card.contains(document.activeElement) ? document.activeElement : null; host.append(ring, card); f?.focus({ preventScroll: true }); }
  for (const x of document.querySelectorAll('dialog.coc-beside')) if (x !== d) x.classList.remove('coc-beside');
  const s = now(), t = mind().walk && !shut && state && (!state.done || state.already) ? target(s) : null, narrow = innerWidth < NARROW, walk = mind().walk; card.classList.toggle('slim', innerWidth < 600 && isText(document.activeElement) && !card.contains(document.activeElement)); card.classList.toggle('small', false);
  if (d?.classList.contains('pop')) { d.classList.toggle('coc-beside', walk && innerWidth < 1180); d.style.setProperty('--coc-card', `${card.offsetHeight + 16}px`); }
  const spots = narrow || !walk ? ['br', 'tr'] : ['br', 'bl', 'tr', 'tl'], w = card.offsetWidth, h = card.offsetHeight, spot = k => { const x = k[1] === 'r' ? innerWidth - w - 10 : 10, y = k[0] === 'b' ? innerHeight - h - 10 : 10; return { x: x - 8, y: y - 8, r: x + w + 8, b: y + h + 8 }; };
  const bar = document.querySelector('.top'), lid = t && !t.closest('.top') && !d && bar && getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().bottom : 0, tr = t && rect(t); if (tr) tr.y = Math.max(tr.y, Math.min(lid, tr.b)); const dr = d?.classList.contains('pop') ? rect(d) : null, menu = document.querySelector('.menu'), cost = k => over(spot(k), tr) * 1000 + (/\/wall\/b\//.test(location.hash) && k[1] === 'r' ? 60000 : 0) + (menu ? over(spot(k), rect(menu)) * 100 : 0) + over(spot(k), dr) + (k === dock ? 0 : 1);
  const best = d && narrow && d.classList.contains('pop') ? 'br' : [...spots].sort((a, b) => cost(a) - cost(b))[0]; if (best !== dock) { dock = best; card.dataset.dock = best; } if (tr && over(spot(best), tr) > 0) card.classList.add('small');
  if (t && t !== looked) { looked = t; nudged = 0; if (!t.closest('.top') && !stuck(t)) aim(t); }
  else if (tr && !d && !state.shown && nudged < 3 && tr.b - tr.y < 4 && performance.now() - state.at > 250) { nudged++; aim(t); }      // still behind the menu or off the screen, and never seen yet
  else if (tr && !d && nudged < 3 && over(spot(best), tr) > 0 && performance.now() - state.at > 450) { nudged++; const k = spot(best); scrollBy({ top: best[0] === 'b' ? tr.b - k.y + 8 : tr.y - k.b - 8 }); }      // still under the card: move the page a little more
  const on = tr && tr.r > tr.x && tr.b > tr.y; ring.hidden = !on; if (on) state.shown = true; if (on) Object.assign(ring.style, { left: `${tr.x - 5}px`, top: `${tr.y - 5}px`, width: `${tr.r - tr.x + 10}px`, height: `${tr.b - tr.y + 10}px` });
}
function tick() { if (!inGame() || onLearn()) return hide(); place(); check(); }
let wired = false;
function listen() {
  if (wired) return; wired = true; for (const t of ['click', 'change', 'input', 'pointerdown', 'pointerup', 'keydown']) addEventListener(t, heard, true);
  document.addEventListener('close', () => setTimeout(place), true); addEventListener('scroll', () => { if (timer) place(); }, { passive: true, capture: true }); addEventListener('resize', () => { if (timer) place(); });
}
if (typeof addEventListener === 'function') globalThis.addEventListener('hashchange', () => { if (!inGame()) hide(); });

export const guide = {
  /** Starts a lesson's steps on the real pages. */
  run(id, i = 0) { begin(); came = ''; shut = false; dock = ''; note({ at: id, walk: true, on: true, step: i }); enter(i); },
  /** After a page of the game was drawn: the card comes along. fresh: the page was drawn anew, so a form on it is empty again. */
  sync(fresh) {
    const m = mind(), l = lesson(m.at); if (!m.on || !l || onLearn()) return hide(); if (!m.walk) return draw(); const s = steps(l)[m.step], got = news(hashPath(), came); came = hashPath();
    if (got) { const i = steps(l).findIndex(x => x.done?.save && (x.done.save === 'pc') === (got.kind === 'pc')); if (i > m.step) { keep(steps(l)[i].done.save, got.id); if (i + 1 < steps(l).length) return enter(i + 1, { move: false }); } }      // made without waiting for the card
    if (!state && s) state = { i: m.step, hit: false, done: false, was: false, at: performance.now(), from: '' };
    if (fresh && s?.form && hashPath() === pathOf(pageOf(l, m.step) ?? '-')) { const i = steps(l).findIndex(x => x.form); if (m.step > i) { enter(i, { move: false }); state.restart = true; } }
    draw();
  },
  hide, target: () => target(now()), partOf,
};
