// The D&D training book's place-keeper and its guide card: the small card that walks along on the real pages, points at the real button and notices when it's pressed.
// A step of a lesson (lessons-*.js):
//   h, t        its heading and text. table / book: "At the table" and "In the World Book".
//   w           practice on the training book's own page (practice.js)
//   at, on      the page it happens on, and what to point at there. Without `at` it's wherever the step before was.
//   done        how it's noticed: nothing = pressing `on`; 'typed'; 'changed'; 'gone' (it closed); 'at:#/…' an address; 'see:.x' something on the page; a function; false = only reading
//   yes, eg     what to say then; something to type
//   needs       'in' signed in, 'dm' the DM. Otherwise it's only read. skip: a function, true when the step isn't needed. It gets { made }: whether the practice campaign is there
//   A lesson with `same` teaches the same as that other one, so finishing either ticks both.
import { esc } from '../../../js/shared/text.js';
import { signedIn, isDM } from '../characters/players.js';
import { book } from '../../../js/shared/saved.js';
import { mark } from './practice.js';

const KEY = 'worldbook.dnd.learn.v1', BLANK = { want: [], done: [], at: null, on: false, small: false, ids: {} };
let mem = null, LESSONS = null, card = null, ring = null, clock = 0, now = null;
export const state = () => { if (mem) return mem; try { mem = { ...structuredClone(BLANK), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { mem = structuredClone(BLANK); } return mem; };
export function keep(o) { mem = { ...state(), ...o }; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* private mode: until the page closes */ } return mem; }
export const PARTS = ['char', 'basic', 'advanced', 'game', 'combat', 'tour'];
export async function lessons() {
  LESSONS ||= Promise.all([import('./lessons-character.js'), import('./lessons-story.js'), import('./lessons-game.js'), import('./lessons-combat.js'), import('./lessons-tour.js')]).then(m => m.flatMap(x => x.default), e => { LESSONS = null; throw e; }); return LESSONS;
}
export const lesson = (all, id) => all.find(l => l.id === id);
const COURSE = l => l.part, onPlan = (all, s) => all.filter(l => s.want.includes(COURSE(l)));
/** Where to go on: the place that was kept, or the first lesson of the chosen parts that isn't finished. */
export function upNext(all, s = state()) { if (s.at && lesson(all, s.at.l)) return s.at; const l = onPlan(all, s).find(x => !s.done.includes(x.id)); return l ? { l: l.id, s: 0 } : null; }

const there = k => { const id = state().ids[k]; return id && (k === 'hero' || book.get(id)) ? id : ''; }, HELP = { made: () => !!(there('camp') && there('bub')) };      // a practice campaign that's still there
const fill = t => { let ok = true; const out = t.replace(/\{(\w+)\}/g, (_, k) => there(k) || ((ok = false), '')); return ok ? out : null; };
/** Wait for what this browser keeps of the story, so that we know whether the practice campaign is still there. */
export const loaded = async () => { if (signedIn()) try { await book.ready(); } catch { /* then those steps are only read */ } };
const inBox = st => /^dialog/.test(st.on || ''), hash = () => location.hash.split('?')[0];
const pageOf = (l, i) => { for (let n = i; n >= 0; n--) if (l.steps[n].at) return l.steps[n].at; return ''; };
export const onSite = st => !!(st.at || st.on);
/** Why a step can only be read, or ''. */
export function closed(l, i) {
  const st = l.steps[i]; if (!onSite(st)) return ''; const need = st.needs || l.needs;
  if (need && !signedIn()) return 'Sign in with your code to do this one yourself. You can read it here meanwhile.'; if (need === 'dm' && !isDM()) return 'This is done by the DM, so you can only read along. It’s good to know what they can do.';
  if (fill(pageOf(l, i)) === null || (st.on && fill(st.on) === null)) return `This one uses the practice ${/\{hero\}/.test(pageOf(l, i) + (st.on || '')) ? 'character' : 'campaign'} from an earlier step, and it isn’t there. Go back to that step to make it, or read on.`; return '';
}
/** Opens a step: on the training book's own page, or on the page of the site it's about. */
export async function goTo(id, i = 0) {
  const all = await lessons(), l = lesson(all, id); await loaded(); if (!l) return; i = Math.max(0, Math.min(l.steps.length - 1, i)); let st = l.steps[i], back = '';
  if (onSite(st) && !st.at && location.hash.startsWith('#/learn') && !closed(l, i)) { if (inBox(st)) while (i && !l.steps[i].at) i--; st = l.steps[i]; back = fill(pageOf(l, i)); }      // going on in the middle: first back to its page, or to where its window is opened
  now = null;
  const to = onSite(st) && !closed(l, i) ? (st.at ? fill(st.at) : back || null) : `#/learn/${id}/${i + 1}`; keep({ at: { l: id, s: i, h: to || hash() }, on: true, small: false }); if (to && location.hash !== to) location.hash = to; else if (to?.startsWith('#/learn')) dispatchEvent(new HashChangeEvent('hashchange')); walk();
}
export async function forward(by = 1) {
  const all = await lessons(); await loaded(); const s = state(), l = lesson(all, s.at?.l); if (!l) return; let i = s.at.s + by; while (l.steps[i]?.skip && i < l.steps.length && i >= 0 && l.steps[i].skip(HELP)) i += by;
  if (i < 0) return goTo(l.id, 0); if (i < l.steps.length) return goTo(l.id, i);
  const done = [...new Set([...s.done, l.id, ...(l.same ? [l.same] : [])])]; keep({ done, at: null, on: false }); hide(); location.hash = `#/learn/${l.id}/done`;
}
export function leave() { keep({ on: false }); hide(); location.hash = '#/learn'; }
function hide() { document.documentElement.classList.remove('dl-walk'); clearInterval(clock); clock = 0; card?.remove(); ring?.remove(); card = ring = null; now = null; }

const seen = el => el && el.getClientRects().length > 0, top = () => [...document.querySelectorAll('dialog[open]')].pop();
const find = sel => { const box = top(), l = [...(box || document).querySelectorAll(sel)]; return l.find(e => seen(e) && !e.closest('.dl-guide')) || (box ? [...document.querySelectorAll(sel)].find(e => seen(e) && !e.closest('.dl-guide')) : null) || null; };
const value = el => (el ? (el.type === 'checkbox' ? String(el.checked) : el.value) : null);
/** Whether what the step asks for has happened. */
function happened(st) {
  const d = st.done, el = now.on && !now.away && find(now.on); if (typeof d === 'function') return !!d({ find, keep: (k, v) => keep({ ids: { ...state().ids, [k]: v } }), ids: state().ids, start: now.start });
  if (d === 'gone') { if (el) now.had = true; return !!now.had && !el; } if (d === 'typed') return !!el && el.value.trim().length > 0; if (d === 'changed') { if (el && now.was === undefined) now.was = value(el); return !!el && value(el) !== now.was; }
  if (typeof d === 'string') { const what = fill(d.slice(d.indexOf(':') + 1)); return d.startsWith('at:') ? location.hash.startsWith(what) : !!find(what); } return false;
}
const pressed = e => {
  if (!now || now.ok || now.away || !now.on || now.st.done !== undefined || !e.target.closest?.(now.on) || e.target.closest('.dl-guide')) return;
  finish(true);
};
function finish(auto) { now.ok = true; draw(); if (auto && now.i + 1 < now.l.steps.length) { const was = now; setTimeout(() => { if (now === was) forward(); }, 650); } }

function draw() {
  const { l, i, st } = now, small = state().small, read = st.done === false || !st.on; card.classList.toggle('small', small); card.setAttribute('aria-label', `Training book: ${l.name}`);
  card.innerHTML = `<header><b>${esc(l.name)}</b> <span>${i + 1} of ${l.steps.length}</span><button type="button" data-g="small" aria-expanded="${!small}" aria-label="${small ? 'Open the guide' : 'Make the guide small'}">${small ? '▴' : '▾'}</button><button type="button" data-g="leave" aria-label="Stop and keep my place">✕</button></header>
    ${small ? '' : `<div class="dl-body"><h2>${esc(st.h)}</h2>${mark(st.t)}${st.real ? `<p class="dl-real"><b>This is real.</b> ${esc(st.real)}</p>` : ''}${st.eg ? `<p class="hint">For example: ${esc(st.eg)}</p>` : ''}</div>`}
    <p class="dl-said${now.ok ? ' ok' : ''}" role="status">${now.ok ? `✓ ${esc(st.yes || 'Done.')}` : now.away ? 'You’re on another page now. Look around, and come back when you like.' : now.lost ? (inBox(st) ? 'That window isn’t open any more.' : 'I can’t see that here right now.') : ''}</p>
    <footer>${(now.lost || now.away) && !now.ok ? `<button type="button" class="btn small${now.away ? ' primary' : ''}" data-g="back2">${now.away ? 'Take me back' : inBox(st) ? 'Open it again' : 'Take me there'}</button>` : ''}<button type="button" class="btn small" data-g="prev">Back</button><button type="button" class="btn small${now.ok || read ? ' primary' : ''}" data-g="next">${now.ok || read ? (i + 1 === l.steps.length ? 'Finish' : 'Next') : 'Skip'}</button></footer>`;
}
const PLACES = ['br', 'bl', 'tr', 'tl'], apart = (a, b) => a.right < b.left - 6 || b.right < a.left - 6 || a.bottom < b.top - 6 || b.bottom < a.top - 6;
function tick() {
  if (!now || !card) return; if (document.body.dataset.book !== 'dnd' || !state().on) { card.hidden = ring.hidden = true; return; } card.hidden = false;
  const home = top() || document.body; if (card.parentNode !== home) home.append(ring, card);      // a pop-up makes everything outside it unusable, so the card goes in with it
  const { st } = now, away = !now.ok && typeof st.done !== 'function' && hash() !== now.h; if (away !== now.away) { now.away = away; draw(); } const el = now.on && !away ? find(now.on) : null;
  if (el && !now.shown) { now.shown = true; const r = el.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 60) el.scrollIntoView({ block: 'center' }); }
  if (!now.ok && st.done !== undefined && st.done !== false && happened(st)) finish(!!st.go);
  if (el) now.seenAt = Date.now(); const lost = !now.ok && !away && !el && !!now.on && Date.now() - now.seenAt > 2500; if (lost !== now.lost) { now.lost = lost; draw(); }
  ring.hidden = !el || now.ok; const r = el?.getBoundingClientRect(); if (r) Object.assign(ring.style, { left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
  if (r && !apart(card.getBoundingClientRect(), r)) { const was = card.dataset.spot; for (const p of PLACES) { card.dataset.spot = p; if (apart(card.getBoundingClientRect(), r)) return; } card.dataset.spot = was; }
}
/** Called whenever a page of this book opens: puts the card there if a lesson is going on. */
export async function walk() {
  const s = state(); if (!s.on || !s.at) return hide(); if (location.hash.startsWith('#/learn')) { hide(); return; }
  let all; try { all = await lessons(); await loaded(); } catch { return; } const l = lesson(all, s.at.l), st = l?.steps[s.at.s]; if (!st || !onSite(st) || closed(l, s.at.s)) return hide(); if (now && now.st === st && card) return;
  await styled(); if (state().at?.l !== l.id || state().at.s !== s.at.s || !state().on) return;
  now = { l, i: s.at.s, st, on: st.on ? fill(st.on) : '', h: s.at.h && !s.at.h.startsWith('#/learn') ? s.at.h : fill(pageOf(l, s.at.s)) || hash(), start: Date.now(), seenAt: Date.now(), ok: false, lost: false, away: false };
  if (!card) {
    card = document.createElement('section'); card.className = 'dl-guide no-print'; card.dataset.spot = 'br'; ring = document.createElement('div'); ring.className = 'dl-ring no-print'; document.body.append(ring, card);
    card.addEventListener('click', e => { e.stopPropagation(); const g = e.target.closest('[data-g]')?.dataset.g; if (g === 'next') forward(); else if (g === 'prev') forward(-1); else if (g === 'leave') leave(); else if (g === 'small') { keep({ small: !state().small }); draw(); } else if (g === 'back2') { if (!now.away && inBox(now.st)) { let k = now.i; while (k && inBox(now.l.steps[k])) k--; return goTo(now.l.id, k); } const to = now.h; if (hash() === to) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = to; } });
  }
  document.documentElement.classList.add('dl-walk'); draw(); if (!clock) clock = setInterval(tick, 200); tick();
}
let dressed = null;
export const styled = () => (dressed ||= new Promise(done => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./learn.css', import.meta.url).href; l.onload = l.onerror = () => done(); document.head.append(l); }));
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', pressed, true);
