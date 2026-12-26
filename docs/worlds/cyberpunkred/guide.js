// The guide of the tutorial: a small card that walks along with the reader over the real pages, rings the button it talks about, and notices
// when it's been pressed. learn.js has the tutorial's own pages. The words and the steps are in the tutorial pack; here is only how it works.
//
// A lesson's walk is a list of steps: { go, at, text, when, well, real, keep, here }
//   go    the address this step is on, with {names} filled in (see WHO). Without it: wherever the step before left you.
//   here  the addresses where it still makes sense, with * for anything. Without it: go without its question mark.
//   at    what to ring: a selector, and after >> words that are on it. Several with || between them: the first that's on the screen.
//   when  how to know it's done: { hash }, { see }, { gone }, { press }, { change } (all as in at), { have } (a name from WHO), { is } (a name from CHECK).
//         Without it the reader says so with the button. well: words for afterwards; they wait to be read.
// The reader needn't press the card's own Next: doing a later step's thing counts for that step and moves the card along (ahead), and so does pressing
// what a step without `when` points at. A lesson with build: true is a step of the builder, where the page's own buttons lead from lesson to lesson.
//   maybe true: what it points at isn't always there, so nobody's told that it's missing.
//   real  a warning that this makes something that stays.   keep  a name from WHO to remember from the address.
// The card is a popover, so it's above everything, and it moves into an open window (dialog), because the rest of the page is dead while one is open.
// It has no fields: the pages wait with redrawing while somebody types in one.
import { esc } from '../../js/shared/text.js';
import { say } from '../../js/shared/ui.js';
import { newId } from '../../js/shared/saved.js';
import { CPR, md } from './data.js';
import { campOf, camps, canEdit, charOf, chars, isGm, items, me, saveChar, secretOf, signedIn } from './store.js';
import { derived } from './rules.js';
import { sheet } from './look.js';

// ------------------------------------------------------------------ what this device remembers
const KEY = 'worldbook.cpr.learn.v1', EMPTY = { on: [], done: {}, at: '', step: {}, made: {}, mine: [], walk: null, small: false };
export const state = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && typeof s === 'object' ? { ...EMPTY, ...s } : { ...EMPTY }; } catch { return { ...EMPTY }; } };
export function remember(more) { const s = { ...state(), ...more }; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or shut: it works until the page closes */ } return s; }
export const lessons = () => CPR.tutorial?.lessons || [];
export const lesson = id => lessons().find(l => l.id === id) || null;
/** The parts in the order they're taken: [{ id, name, ... }], and the lessons of the ones chosen. */
export const parts = () => CPR.tutorial?.parts || [];
export const route = (on = state().on) => parts().filter(p => on.includes(p.id)).flatMap(p => lessons().filter(l => l.part === p.id));
/** The lesson after this one: along the chosen route, or back to it from a lesson looked up on the way (from), or else in its own part. */
export function after(id) { const s = state(), r = route(s.on), on = r.some(x => x.id === id); if (!on && s.from && s.from !== id && lesson(s.from)) return lesson(s.from); const l = on ? r : lessons().filter(x => x.part === lesson(id)?.part); return l[l.findIndex(x => x.id === id) + 1] || null; }
export function finish(id) { const s = state(), n = after(id), step = { ...s.step }; delete step[id]; return remember({ done: { ...s.done, [id]: Date.now() }, at: n ? n.id : id, walk: null, step }); }

// ------------------------------------------------------------------ the reader's own things that steps talk about
const camp = () => { const c = campOf(state().made.camp); return c && isGm(c) ? c : camps().find(x => isGm(x) && !x.d.over) || null; }, newest = l => l.sort((a, b) => (b.d.made || b.d.when || 0) - (a.d.made || a.d.when || 0))[0]?.id || '';
const pin = kind => () => { const c = camp(); if (!c) return ''; const l = items('node', c.id).filter(n => n.d.kind === kind), was = state().made[kind]; return l.find(n => n.id === was)?.id || l.at(-1)?.id || ''; };
const mineC = () => chars().filter(c => c.owner === undefined || c.owner === me());
const WHO = {
  camp: () => camp()?.id || '', pc: () => { const s = state(), ok = c => c && canEdit(c) && !c.draft, l = mineC().filter(c => ok(c) && !c.dead); return [s.made.pc, s.made.draft].find(id => ok(charOf(id))) || l.find(c => c.id === s.mine.findLast?.(m => m.k === 'pc')?.id)?.id || l.at(-1)?.id || ''; }, draft: () => { const l = mineC().filter(c => c.draft); return l.find(c => c.id === state().made.draft)?.id || l.at(-1)?.id || ''; },
  fixer: pin('fixer'), place: pin('place'), gig: pin('gig'), port: pin('netrun'), scrap: pin('fight'),
  fight: () => newest(items('fight').filter(f => f.owner === me())), run: () => newest(items('run').filter(r => r.owner === me())), arch: () => newest(items('arch').filter(a => a.owner === me())),
};
export const who = k => { try { return WHO[k]?.() || ''; } catch { return ''; } };
const inCamp = (t, f = () => true) => { const c = camp(); return c ? items(t, c.id).filter(f) : []; }, pc = () => charOf(who('pc')), open = i => i.d.sh === 'crew';
const CHECK = {
  job: () => inCamp('job').length > 0, jobshown: () => inCamp('job', open).length > 0, jobpaid: () => inCamp('job', j => j.d.state === 'done').length > 0, jobbeats: () => inCamp('job', j => secretOf(j.id)?.gig).length > 0,
  fixershown: () => inCamp('node', n => n.d.kind === 'fixer' && open(n)).length > 0, tie: () => inCamp('link').length > 0, fact: () => inCamp('fact').length > 0, session: () => inCamp('session').length > 0,
  beat: () => inCamp('beat').length > 0, beatnow: () => inCamp('beat', b => b.d.state === 'now').length > 0, beatdone: () => inCamp('beat', b => b.d.state === 'done').length > 0, crew: () => mineC().some(c => c.camp === who('camp') && who('camp')),
  hurt: () => { const c = pc(); return !!c && derived(c).hp < derived(c).max; }, well: () => { const c = pc(); return !!c && derived(c).hp >= derived(c).max; }, paid: () => !!pc()?.paid, richer: () => (pc()?.log || []).some(x => x.eb > 0), points: () => (pc()?.ip || 0) > 0,
};
export const fill = a => { let bad = ''; const out = String(a || '').replace(/\{(\w+)\}/g, (m, k) => { const v = who(k); if (!v) bad = k; return v; }); return bad ? { need: bad } : { to: out }; };
const glob = (g, h) => new RegExp(`^${fill(g).to?.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') ?? '(?!)'}$`).test(h);

/** A new practice campaign or character, also when there's one of the reader's own already. */
export const fresh = async k => practice(k, true);
/** Makes what a lesson needs and isn't there yet, clearly marked as practice. The names are in the pack. */
export async function practice(k, anew = false) {
  const s = state(), N = CPR.tutorial?.names || {}, mark = (kind, id, key = kind) => { const t = state(); remember({ made: { ...t.made, [key]: id }, mine: [...t.mine, { k: kind, id }] }); };
  if (!anew && who(k)) return who(k);
  if (k === 'fight') { const F = await import('./fight.js'); if (!who('pc')) await practice('pc'); return F.begin(null, N.fight || 'A fight', { crew: [who('pc')], foes: N.foes || '' }); }
  if (k === 'pc') { const M = await import('./making.js'), c = M.finish(M.fillRest({ ...M.blank(newId()), role: N.role || 'solo', method: 'streetrat', handle: N.pc || 'Practice', name: N.pc || 'Practice' })); saveChar(c); mark('pc', c.id); return c.id; }
  if (k === 'draft') { const M = await import('./making.js'), c = { ...M.blank(newId()), draft: true }; saveChar(c); mark('pc', c.id, 'draft'); return c.id; }
  if (!camp() || anew) { const C = await import('./camps.js'); mark('camp', C.start(N.camp || 'Practice', [], 'empty'), 'camp'); } if (k === 'camp') return who('camp');
  const { pile, nodes } = await import('./pins.js'), c = camp(), p = pile(c), add = (kind, name, tag, more = {}) => p.add('node', { kind, name, tag, text: '', up: '', ...more, ...p.spot(null) });
  if (k === 'fixer') { add('fixer', N.fixer || 'A fixer', N.fixerTag || '', { role: 'fixer' }); p.done(); } if (k === 'place') { add('place', N.place || 'A place', 'bar'); p.done(); } if (k === 'scrap') { add('fight', N.fight || 'A fight', ''); p.done(); }
  if (k === 'gig') { if (!who('fixer')) await practice('fixer'); const G = await import('./gigs.js'); G.hangChart(c, { name: N.job || 'A job', pay: N.pay || '', text: N.offer || '', beats: ['Hook', 'Development', 'Cliffhanger', 'Climax', 'Resolution'].map((kind, i) => ({ kind, ref: '', note: N.beats?.[i] || '' })) }, { pin: who('fixer') }); }
  await new Promise(r => setTimeout(r, 30)); return nodes(c).length ? who(k) : '';
}

// ------------------------------------------------------------------ finding things on the page
/** Where something is. The pins and names on the map have no size of their own, only what's in them has. */
const rect = e => { const r = e.getBoundingClientRect(); if (r.width > 1 && r.height > 1) return r; const l = [...e.children].map(c => c.getBoundingClientRect()).filter(c => c.width > 1 && c.height > 1); if (!l.length && e.firstChild) { const g = document.createRange(); g.selectNodeContents(e); const t = g.getBoundingClientRect(); if (t.width > 1) l.push(t); } if (!l.length) return r; const left = Math.min(...l.map(c => c.left)), top = Math.min(...l.map(c => c.top)), right = Math.max(...l.map(c => c.right)), bottom = Math.max(...l.map(c => c.bottom)); return { left, top, right, bottom, width: right - left, height: bottom - top }; };
const shown = e => { const r = rect(e); return r.left > 0 && r.top > 60 && r.right < innerWidth && r.bottom < innerHeight; };
const seen = e => { if (!e.isConnected || e.closest('.cpr-guide')) return false; const r = rect(e); return r.width > 1 && r.height > 1 && (e.checkVisibility?.({ visibilityProperty: true }) ?? true); };
const split = q => String(q || '').split('||').map(x => { const [sel, words = ''] = x.split('>>').map(y => y.trim()); return { sel, words: words.toLowerCase() }; }), hit = (e, { sel, words }) => { const x = e.closest?.(sel); return x && (!words || said(x).includes(words)) ? x : null; }, said = e => `${e.textContent} ${e.getAttribute('aria-label') || ''}`.toLowerCase();
/** The first thing on the screen that fits. While a window is open, only what's in it counts. */
export function pick(q) {
  const top = [...document.querySelectorAll('dialog[open]')].at(-1), query = fill(q).to || q, roots = [document.querySelector('.menu'), top || document].filter(Boolean); for (const t of split(query)) for (const r of roots) { let l = []; try { l = [...(r.matches?.(t.sel) ? [r] : []), ...r.querySelectorAll(t.sel)]; } catch { /* not a selector */ } const f = l.filter(x => seen(x) && (!t.words || said(x).includes(t.words))), e = f[0]?.closest('.ct-map') ? f.find(shown) || f[0] : f[0]; if (e) return e; } return null;
}

// ------------------------------------------------------------------ the card
let S = null;      // { l, i, el, ok, was, shown, lost, timer }
/** Brings something into view. The city fills the window and must never be pushed aside: only the page behind a pin scrolls. In an open window only
 *  what's inside it moves, or a phone slides the whole screen along with it. */
function bring(e, o) {
  const w = e.closest('dialog'); if (w) { for (let p = e.parentElement; p && w.contains(p); p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY)) { const r = rect(e), q = p.getBoundingClientRect(); p.scrollTop += r.top - q.top - Math.max(10, (p.clientHeight - (r.bottom - r.top)) / 2); } return; }
  const r = rect(e); e.scrollIntoView({ inline: r.left < 0 || r.right > innerWidth ? 'center' : 'nearest', ...o }); const c = document.querySelector('.ct'); if (c) c.scrollTop = c.scrollLeft = 0;
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const step = () => S?.l.walk[S.i], base = i => { for (let n = i; n >= 0; n--) if (S.l.walk[n].go) return S.l.walk[n]; return null; };
/** Is the open page the one of step i? What comes after a question mark in the address (an open district, a tab) doesn't make it another page. */
const at = (i = S.i) => { const s = S.l.walk[i], b = base(i), h = s.here || b?.here || (b ? `${b.go.split('?')[0]}*` : '*'); return glob(h, location.hash) || !h.includes('?') && glob(h, location.hash.split('?')[0]); };
function met(i = S.i) { const w = S.l.walk[i].when; if (i === S.i && S.hit) return true; if (!w) return false; if (w.hash) return glob(w.hash, location.hash); if (w.see) return !!pick(w.see); if (w.gone) return !pick(w.gone); if (w.have) return !!who(w.have); return w.is ? !!CHECK[w.is]?.() : false; }

/** Starts a lesson's walk, where it was left or from its first step. */
export async function start(id, from = state().step[id] || 0, here = false) {
  const l = lesson(id); if (!l?.walk?.length) return false; remember({ at: id, walk: { id, i: Math.min(from, l.walk.length - 1), old: [...camps().map(c => c.id), ...mineC().map(c => c.id)] } }); await wake(); if (here) return true; await go(true); if (S && !S.need) enter(); return true;
}
/** Called with every page of the book: puts the card there while a walk is going on, and takes it away when there's none. */
export async function wake() {
  const w = state().walk, l = w && lesson(w.id); if (!l || !signedIn() || !/^#\/cpr(\/|\?|$)/.test(location.hash)) { sleep(); return; } await sheet('learn.css'); if (S && S.l.id === l.id) { tick(); return; }
  sleep(); S = { l, i: Math.min(w.i, l.walk.length - 1), el: null, ok: false, hit: false, shown: '', lost: 0, hits: new Set(), when: {}, before: [], draft: l.build ? who('draft') : '' }; mount(); enter(); S.timer = setInterval(tick, 200);
}
export function sleep() { if (!S) return; clearInterval(S.timer); S.el?.remove(); S = null; }
function mount() {
  const el = document.createElement('div'); el.id = 'cpr-guide'; el.className = 'cpr-guide'; el.popover = 'manual'; el.innerHTML = '<i class="cpr-ring" hidden></i><section class="cpr-gcard" role="region" aria-label="Tutorial"></section>'; S.el = el; S.shown = '';
  for (const t of ['pointerdown', 'click', 'keydown']) el.addEventListener(t, e => { if (t === 'keydown' && e.key === 'Escape') { e.preventDefault(); hide(true); } e.stopPropagation(); }); el.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) press(b.dataset.g); }); settle();
}
/** The card belongs in the topmost open window, else in the page. A window that closes takes its content along, so it comes back by itself. */
function settle() {
  const top = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body; if (S.el.parentElement !== top) { const had = S.el.contains(document.activeElement) && document.activeElement.dataset.g; top.append(S.el); if (had) S.el.querySelector(`[data-g="${had}"]`)?.focus({ preventScroll: true }); } try { if (!S.el.matches(':popover-open')) S.el.showPopover(); } catch { /* a browser without popovers shows it in the page */ }
}
function enter(hit = false) { S.hit = hit; S.on = null; S.ok = S.gone = false; for (const k of S.hits) if (k <= S.i) S.hits.delete(k); S.need = ''; S.lost = S.scrolled = 0; S.away = !at(); S.was = !hit && !S.away && met(); if (S.was || hit) { S.ok = true; S.away = false; } const s = state(); remember({ walk: { ...s.walk, i: S.i }, step: { ...s.step, [S.l.id]: S.i } }); draw(); }
const small = () => state().small; function hide(on) { remember({ small: on }); draw(); S.el.querySelector('[data-g="big"], [data-g="next"]')?.focus({ preventScroll: true }); }
/** What the reader did by themselves, further on than the card is. Gives the step to go to, or -1. What was too far on to move the card
 *  counts when the card gets there, but doesn't pull it along later. A window that was never opened isn't a step that's done,
 *  and past a step with stay: true (what the lesson is about) only its own thing or the card's Next leads on.
 *  A press or a change is seen by notice(); everything else is seen here, when it becomes so. */
function ahead() {
  const w = S.l.walk, told = new Set([JSON.stringify(w[S.i].when)]); for (let k = S.i + 1; k < w.length; k++) { const c = w[k].when; if (!c || c.press || c.change) continue; const now = met(k), key = JSON.stringify(c); if (S.before[k] === false && now && !told.has(key) && (!c.gone || k === S.i + 1 || S.hits.has(k - 1))) { S.hits.add(k); S.when[k] = Date.now(); told.add(key); } S.before[k] = now; }
  const fresh = k => S.hits.has(k) && Date.now() - S.when[k] < 3000, free = k => !w[k].when || S.hits.has(k) || (!w[k].when.gone || k === S.i) && met(k) || w[k].maybe, own = k => k === S.i && S.ok, left = k => !at(k) || !pick(w[k].at); if (w[S.i].stay && !S.ok && !free(S.i)) return -1; let to = -1, loose = own(S.i) || free(S.i) || left(S.i) ? 0 : 1, strict = own(S.i) || free(S.i) ? 0 : 1, shut = strict > 0;
  for (let k = S.i + 1; k < w.length && loose < 2; k++) { if (fresh(k) || (strict < 2 && !S.ok && w[k].go && w[k].go !== base(S.i).go && !at() && at(k))) to = k; if (!free(k)) { if (w[k].stay) break; const g = !!w[k].when.gone; strict++; if (g ? !shut : !left(k)) loose++; shut = !g; } } return to;
}
const jump = to => { const hit = S.hits.has(to); for (let k = S.i; k < to; k++) keep(k); S.i = to; enter(hit); if (hit) follow(); };
/** A step that's done goes on by itself, unless there's something to read first or the page stays the reader's own business. */
function follow() { if (!step().when || step().well) return; const mine = S, i = S.i; setTimeout(() => { if (S === mine && S.i === i && S.ok && !S.end && !S.was && !S.on) press('next'); }, 700); }
/** The builder's own buttons lead on: which lesson of the builder this press belongs to. */
const builds = () => lessons().filter(l => l.build && l.walk?.length);
function onward(e) {
  if (!S?.l.build) return; const n = builds().find(l => l.id !== S.l.id && split(l.walk[0].when?.press).some(t => t.sel && hit(e.target, t))); if (!n || state().done[n.id]) return;
  const all = S.l.walk.every((x, k) => k < S.i || k === S.i && S.ok || !x.when || S.hits.has(k) || met(k) || x.maybe); if (all) tickOff(S.l.id); remember({ visited: { ...state().visited, [n.id]: 1 } }); S.on = { id: n.id, done: all }; draw();
}
const tickOff = id => { const s = state(), step = { ...s.step }; delete step[id]; remember({ done: { ...s.done, [id]: s.done[id] || Date.now() }, step }); };
/** The character is finished while the card was somewhere in the builder: the steps that were opened count as done. */
function built(id) { const s = state(); for (const l of builds()) if (l.id === S.l.id || s.visited?.[l.id]) tickOff(l.id); const t = state(); remember({ made: { ...t.made, pc: id }, mine: t.mine.some(m => m.id === id) || (s.walk?.old || []).includes(id) ? t.mine : [...t.mine, { k: 'pc', id }] }); const l = lessons().filter(x => x.part === S.l.part), n = l[l.findIndex(x => x.id === builds().at(-1).id) + 1]; S.on = { id: n?.id || '', whole: true }; draw(); }

/** Opens the page of this step, if it isn't the one that's open. */
async function go(force = false) { const b = base(S?.i ?? 0); if (!S || !b) return; if (!force && at()) return; const f = fill(b.go); if (f.need) { S.need = f.need; draw(); return; } S.need = ''; if (location.hash !== f.to) location.hash = f.to; }
async function press(k) {
  if (!S) return; const last = S.i >= S.l.walk.length - 1; if (k === 'small') { hide(true); return; } if (k === 'big') { hide(false); return; }
  if (k === 'on') { const id = S.on.id; sleep(); await start(id, 0, true); if (S) { S.on = null; S.ok = S.hit = true; await press('next'); } return; } if (k === 'read') { const id = S.on.id; remember({ walk: null, at: id }); sleep(); location.hash = `#/cpr/learn${id ? `/${id}` : ''}`; return; } if (k === 'stay') { S.on = null; enter(); if (S.away) go(true); return; }
  if (k === 'again') { let i = S.i - 1; while (i > 0 && !(at(i) && S.l.walk[i].at && pick(S.l.walk[i].at))) i--; S.i = Math.max(0, i); enter(); go(); return; }
  if (k === 'stop') { const id = S.l.id; remember({ walk: null, at: id }); sleep(); say('The tutorial keeps your place.', 'Go on', () => start(id)); return; }
  if (k === 'there') { await go(true); if (S && !S.need) enter(); return; } if (k === 'need') { const n = S.need; await practice(n); if (S) { enter(); await go(true); if (S && !S.need) enter(); } return; }
  if (k === 'show') { const t = target(); if (t?.closest('.ct-map') && !shown(t)) { document.querySelector('[data-do="fit"]')?.click(); return; } if (t) { bring(t, { block: 'center', behavior: still() || document.querySelector('.ct') ? 'auto' : 'smooth' }); (t.matches('a, button, input, select, textarea, summary, [tabindex]') ? t : t.querySelector('a, button, input, select, textarea, summary') || t)?.focus({ preventScroll: true }); } return; }
  if (k === 'back') { S.i = Math.max(0, S.i - 1); enter(); go(); return; } if (k === 'end') { const n = after(S.l.id); finish(S.l.id); sleep(); location.hash = `#/cpr/learn${n ? `/${n.id}` : ''}`; return; }
  if (k === 'next') { const id = S.l.id; keep(); if (last) { finish(id); S.end = true; draw(); return; } const was = base(S.i).go; S.i++; const far = step().go && !step().here && step().go !== was; enter(); if (far || (step().go && !at())) { await go(far); if (S && !S.need) enter(); } }
}
/** Remembers something the reader made on the way, so later steps find it and it can be thrown away at the end. */
function keep(i = S.i) {
  const k = S.l.walk[i].keep; if (!k) return; const s = state(), made = k === 'camp' || k === 'pc' || k === 'draft', id = k === 'draft' ? location.hash.match(/[?&]id=([^&]+)/)?.[1] || '' : made ? location.hash.match(/^#\/cpr\/(?:c|crew|campaigns)\/([^/?]+)/)?.[1] || '' : inCamp('node', n => n.d.kind === k).at(-1)?.id || '';
  if (!id || (k === 'camp' ? !isGm(campOf(id)) : made && !canEdit(charOf(id)))) return; const kind = k === 'draft' ? 'pc' : k, fresh1 = made && !(s.walk?.old || []).includes(id) && !s.mine.some(m => m.id === id); remember({ made: { ...s.made, [k]: id }, mine: fresh1 ? [...s.mine, { k: kind, id }] : s.mine });
}
const target = () => (S && !S.away && !S.end && !S.on && step().at ? pick(step().at) : null);

function draw() {
  const card = S.el.querySelector('.cpr-gcard'), s = step(), n = S.l.walk.length, had = card.contains(document.activeElement) ? document.activeElement.dataset.g : '', b = (k, w, cls = '') => `<button type="button" class="btn small ${cls}" data-g="${k}">${w}</button>`;
  const nm = CPR.tutorial?.need?.[S.need] || S.need, next = after(S.l.id), on = S.on && lesson(S.on.id), said1 = S.on ? (S.on.whole ? `<p><b>Your character’s finished,</b> and with that the steps of the builder.</p>${on ? `<p>Next: ${esc(on.name)}.</p>` : ''}` : `<p>You’ve gone on to <b>${esc(on.name)}</b>.${S.on.done ? ' The lesson before it is done.' : ''}</p><p>Read about it first, or just go on here.</p>`) : S.end ? `<p><b>That’s this lesson.</b> ${next ? `Next: ${esc(next.name)}.` : 'It was the last one of this part.'}</p>` : S.need ? `<p>This step needs ${esc(nm)}, and there isn’t one yet. I can make one for practice. You can delete it at the end.</p>` : S.away ? '<p>You’re on another page now. Look around as long as you like.</p>' : `${S.gone ? `<p class="cpr-greal">${document.querySelector('dialog[open]') ? 'Close this window first.' : 'That isn’t on the page now. Maybe its window has closed.'}</p>` : ''}${md(s.text)}${s.real && !S.ok ? `<p class="cpr-greal">${esc(s.real)}</p>` : ''}${S.ok && s.well ? `<div class="cpr-gwell">${md(s.well)}</div>` : S.ok ? `<p class="cpr-gok">${S.was ? 'That’s already so.' : s.when ? 'Done.' : 'Good. Look around, and press Next when you’re ready.'}</p>` : ''}`;
  const foot = S.on ? (S.on.whole ? b('read', 'Go on', 'primary') : `${b('stay', 'Back')}${b('read', 'Read it')}${b('on', 'Go on here', 'primary')}`) : S.end ? `${b('end', next ? 'Next lesson' : 'Back to the tutorial', 'primary')}` : S.need ? `${b('need', 'Make one for me', 'primary')}${b('next', 'Skip this step')}` : S.away ? `${b('there', 'Back to the step', 'primary')}${b('stop', 'Stop here')}` : `${S.gone && !document.querySelector('dialog[open]') && S.i ? b('again', 'Open it again', 'primary') : `${S.i ? b('back', 'Back') : ''}${s.at ? b('show', 'Show me') : ''}`}${b('next', S.ok || !s.when ? (S.i < n - 1 ? 'Next' : 'Lesson done') : 'Skip this', (S.ok || !s.when) && !S.gone ? 'primary' : '')}`;
  S.el.classList.toggle('small', small() && !S.end && !S.on); S.el.classList.toggle('ok', S.ok); S.el.dataset.step = `${S.l.id}/${S.i}`; card.innerHTML = small() && !S.end && !S.on ? `<button type="button" class="cpr-gpill" data-g="big">Tutorial, step ${S.i + 1} of ${n}</button>` : `<div class="cpr-ghead"><b>${esc(S.l.name)}</b><span class="cpr-gn">${S.end || S.on ? '' : `${S.i + 1} of ${n}`}</span><button type="button" data-g="small" aria-label="Make this card small" title="Make this card small">–</button><button type="button" data-g="stop" aria-label="Stop here. The tutorial keeps your place" title="Stop here">×</button></div><div class="cpr-gsay" aria-live="polite">${said1}</div><div class="cpr-gfoot">${foot}</div>`;
  if (had) (card.querySelector(`[data-g="${had}"]`) || card.querySelector('.primary, [data-g="next"], [data-g="big"]'))?.focus({ preventScroll: true }); put();
}
/** Looks five times a second whether the step is done, and keeps the card and the ring in place. */
function tick() {
  if (!S) return; const aside = /^#\/cpr\/learn(\/|\?|$)/.test(location.hash) && !at(); S.el.classList.toggle('aside', aside); if (aside) return; settle(); if (S.end || S.on) { put(); return; }      // the lessons themselves say where you were
  if (S.l.build && S.draft && step().keep !== 'pc') { const c = charOf(S.draft); if (c && !c.draft && location.hash.startsWith(`#/cpr/crew/${c.id}`)) { built(c.id); return; } } if (S.l.build) { const q = location.hash.match(/^#\/cpr\/crew\/new\?(?:.*&)?id=([^&]+)/)?.[1]; if (q && q !== S.draft) { S.draft = q; const s = state(); if (s.made.draft !== q && charOf(q)) remember({ made: { ...s.made, draft: q } }); } }
  const away = !at(), done = !S.ok && !S.need && (step().when || S.hit) && met(); if (done) { S.ok = true; S.away = false; draw(); follow(); put(); return; } const to = S.need ? -1 : ahead(); if (to > 0) { jump(to); put(); return; }
  if (away !== S.away && !S.ok) { S.away = away; draw(); } S.lost = step().at && !step().maybe && !S.away && !S.need && !S.ok && !target() ? S.lost + 1 : 0; if (S.lost > 14 !== !!S.gone) { S.gone = S.lost > 14; draw(); } put();
}
const over = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
/** Puts the ring round what the step is about, and the card where it covers neither that nor, if there's room, an open window. */
function put() {
  if (!S?.el) return; const t = target(), ring = S.el.querySelector('.cpr-ring'), card = S.el.querySelector('.cpr-gcard'), W = document.documentElement.clientWidth, H = innerHeight; ring.hidden = !t;
  if (t && !(S.scrolled > 5) && !t.closest('.ct-map')) { const r = rect(t); if (r.top < 70 || r.bottom > H - 90 || r.left < 0 || r.right > W) { S.scrolled = (S.scrolled || 0) + 1; bring(t, { block: r.height > H * .6 ? 'start' : 'center' }); } else S.scrolled = 9; }      // a few tries: windows grow while they open
  let r = null; if (t) { const q = rect(t); r = { left: Math.max(4, q.left - 7), top: Math.max(4, q.top - 7), right: Math.min(W - 4, q.right + 7), bottom: Math.min(H - 4, q.bottom + 7) }; if (r.right <= r.left || r.bottom <= r.top) { ring.hidden = true; r = null; } else Object.assign(ring.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.right - r.left}px`, height: `${r.bottom - r.top}px` }); }
  const c = card.getBoundingClientRect(), w = c.width, h = c.height, m = 12, top = document.querySelector('.top')?.getBoundingClientRect().bottom || 0, low = [document.querySelector('.cprf-bar'), document.querySelector('.toast')].filter(e => e && seen(e)).map(e => e.getBoundingClientRect()), pop = document.querySelector('dialog[open]')?.getBoundingClientRect(), x0 = m, x1 = W - w - m, y0 = Math.max(m, Math.min(top, 70) + m), y1 = H - h - m;
  const mid = (y0 + y1) / 2, xm = (x0 + x1) / 2, spots = [[x1, y1], [x0, y1], [x1, y0], [x0, y0], [x1, mid], [x0, mid], [xm, y1], [xm, y0]]; if (r) spots.push([r.right + m, r.top], [r.left - w - m, r.top], [r.left, r.bottom + m], [r.left, r.top - h - m], [x1, r.bottom + m], [x1, r.top - h - m]); const fit = ([x, y]) => [Math.max(m / 2, Math.min(W - w - m / 2, x)), Math.max(m / 2, Math.min(H - h - m / 2, y))];
  const win = [...document.querySelectorAll('dialog[open]')].at(-1), keys = [...(win || document.querySelector('#view') || document.body).querySelectorAll(win ? 'button, input, select, textarea' : 'button, input, select, textarea, a.btn, [data-do]')].filter(e => e.tagName !== 'g' && !e.closest('.cpr-guide, .ct-map')).map(e => [e.getBoundingClientRect(), e.matches('[value="yes"], .primary, .x') ? 30 : 6]).filter(([q]) => q.width > 1 && q.bottom > 0 && q.top < H);      // what it had better not cover
  const price = ([x, y], i = 0) => { const b = { left: x, top: y, right: x + w, bottom: y + h }; return (r ? over(b, r) * ((r.right - r.left) * (r.bottom - r.top) < W * H * .3 ? 800 : 60) : 0) + low.reduce((a, l) => a + over(b, l) * 5, 0) + (pop ? over(b, pop) * .5 : 0) + keys.reduce((a, [q, n]) => a + over(b, q) * n, 0) + i * 20; };
  let best = null, cost = Infinity; spots.map(fit).forEach((s, i) => { const n = price(s, i); if (n < cost - 1) { cost = n; best = s; } }); const had = S.shown && fit(S.shown.split(',').map(Number)); if (had && price(had) <= cost * 1.25 + 400) best = had;      // it stays put unless that gets in the way
  const now = `${best[0] | 0},${best[1] | 0}`; if (S.shown !== now) { S.shown = now; card.style.left = `${best[0]}px`; card.style.top = `${best[1]}px`; }
}

// what was pressed or changed, noticed before the page answers to it
function notice(kind, e) {
  if (!S || S.end || e.target.closest?.('.cpr-guide')) return; const is = q => !!q && split(fill(q).to || q).some(t => { try { return hit(e.target, t); } catch { return false; } }), w = S.l.walk; if (kind === 'press') onward(e); if (S.on) return;
  for (let k = S.i; k < w.length; k++) { if (k === S.i && S.ok) continue; const c = w[k].when; if (is(c?.[kind]) || kind === 'change' && is(c?.press) && e.target.matches('input, select')) { if (k === S.i) S.hit = true; else { S.hits.add(k); S.when[k] = Date.now(); } setTimeout(tick, 60); return; }
    if (k === S.i && !c && kind === 'press' && w[k].at && !e.target.matches('input:not([type=radio], [type=checkbox]), textarea, select') && is(w[k].at) && !pick(w[k].at)?.matches('input, textarea, select')) { S.hit = true; setTimeout(tick, 60); return; } }
}
if (globalThis.document?.addEventListener) {
  document.addEventListener('click', e => notice('press', e), true); document.addEventListener('change', e => notice('change', e), true);
  document.addEventListener('close', () => setTimeout(tick, 0), true);      // the card was in that window, and went with it
  addEventListener('hashchange', () => setTimeout(() => { if (!/^#\/cpr(\/|\?|$)/.test(location.hash)) sleep(); }, 0)); addEventListener('resize', () => put()); addEventListener('scroll', () => put(), { capture: true, passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'F8' && S) { e.preventDefault(); S.el.querySelector('.primary, [data-g="next"], [data-g="big"]')?.focus({ preventScroll: true }); } });
}
