// The tutorial (#/ts/learn): pick parts, go through their lessons, stop and carry on whenever. Lessons that are read or practised are pages here
// (#/ts/learn/<lesson>/<step>); steps that are done on the real pages put the guide card on those (learncard.js) and watch for it (learntasks.js).
// The lessons themselves are a private pack of this book (game-teensinspace-tutorial: { tutorial: { parts, lessons, practice, scene } }), so there's no
// text about the rules in here. Which parts were picked and finished, and where someone stopped, is kept in this browser only.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { ask, say } from '../../js/shared/ui.js';
import { G, get, md, nameOf, plural } from './data.js';
import { buy, fresh, syncSpecies } from './rules.js';
import { campOf, camps, charOf, chars, crewOf, isGm, items, makeShip, me, newId, put, saveChar, shipOf, signedIn } from './store.js';
import { book } from '../../js/shared/saved.js';
import { hide, show as card, update, visible } from './learncard.js';
import { TASKS, around, canMake, known, target } from './learntasks.js';
import { practise } from './learnplay.js';

const HOME = '#/ts/learn';
/** The lessons, once their pack is here. */
export const lessonsPack = () => cloud.shared().map(x => x.pack).find(p => p?.game === G && p.tutorial?.lessons?.length)?.tutorial || null;

// ------------------------------------------------------------------ what's remembered
const BLANK = { v: 1, picked: [], done: {}, at: null, on: false, open: {}, char: '', camp: '', place: '', made: { chars: [], camps: [] }, had: null, ticks: [] }, KEY = () => `ts.learn.${me()}`;
let memory = null, whose = null;
function st() { if (memory && whose === me()) return memory; whose = me(); let x = null; try { x = JSON.parse(localStorage.getItem(KEY())); } catch { /* private window */ } const s = { ...structuredClone(BLANK), ...(x?.v === 1 ? x : {}) }; return (memory = s); }
const keep = () => { try { localStorage.setItem(KEY(), JSON.stringify(st())); } catch { /* it just won't be remembered */ } };

// ------------------------------------------------------------------ parts and lessons
const T = () => lessonsPack(), lesson = id => T()?.lessons.find(l => l.id === id), partIds = () => T().parts.flatMap(p => (p.of ? p.of.map(o => o.id) : [p.id]));
const partName = id => { for (const p of T().parts) { if (p.id === id) return p.name; const o = p.of?.find(x => x.id === id); if (o) return `${p.name}: ${o.name}`; } return 'Clearing up'; };
const inPart = id => T().lessons.filter(l => l.part === id), finished = id => inPart(id).length > 0 && inPart(id).every(l => st().done[l.id] === true);
const alive = { chars: () => st().made.chars.filter(id => chars().some(c => c.id === id)), camps: () => st().made.camps.filter(id => campOf(id)) }, made = () => alive.chars().length + alive.camps().length;
/** The lesson after this one: the next unfinished one of the parts that were picked, then clearing up, then nothing. */
function after(id) {
  const l = lesson(id), s = st(), want = partIds().filter(p => s.picked.includes(p) || p === l.part), all = T().lessons.filter(x => want.includes(x.part)), i = all.findIndex(x => x.id === id);
  return all.slice(i + 1).find(x => !s.done[x.id]) || (l.part && made() && s.picked.length ? T().lessons.find(x => !x.part) : null) || null;
}
const needs = l => [l.need].flat().filter(Boolean);
const usable = c => !!c && isGm(c) && !c.d.over, bubbles = c => items('b', c.id).some(b => b.owner === me());
const FITS = { char: () => !!charOf(st().char)?.made && !charOf(st().char).copy, camp: () => usable(campOf(st().camp)), ship: () => usable(campOf(st().camp)) && !!shipOf(campOf(st().camp)), story: () => usable(campOf(st().camp)) && bubbles(campOf(st().camp)) };
FITS.crewed = () => FITS.ship() && FITS.char() && charOf(st().char).camp === st().camp;
/** What this lesson, or this step of it, still needs. */
const missing = (l, i) => [...needs(l), ...needs(l.steps[i])].find(n => !FITS[n]());

// ------------------------------------------------------------------ going somewhere
const address = (id, i) => `${HOME}/${id}/${i + 1}`, here = () => location.hash.split('?')[0], onPages = () => here() === '#/ts' || here().startsWith('#/ts/');
const step = () => { const a = st().at, l = a && T() && lesson(a.l); return l ? { l, i: Math.min(a.i, l.steps.length - 1), s: l.steps[Math.min(a.i, l.steps.length - 1)] } : null; };
let saw = {}, hits = [], fresh1 = false, clock = 0, drawn = '', entered = false, asked = '', cant = [];
/** again: going on with this step, so what was done in it stays done. */
function begin(id, i, again) { const s = st(); if (!again || s.at?.l !== id || s.at.i !== i) Object.assign(s, { ticks: [], had: { chars: chars().map(c => c.id), camps: camps().map(c => c.id) } }); Object.assign(s, { at: { l: id, i }, on: true }); saw = {}; hits = []; entered = false; asked = ''; cant = []; keep(); }
/** What hasn't been done of a step's tasks, as far as it could be. */
const undone = x => (x.maybe ? [] : (x.do || []).filter(([k]) => !st().ticks.includes(k) && !cant.includes(k)));
/** Opens a step: its own page, or the card on the page where it happens. */
function open(id, i = 0, again = false) {
  const s = st(), l = lesson(id); if (!l) return; document.querySelector('dialog[open]')?.close(); begin(id, i, again); drawn = ''; fresh1 = true;
  const x = l.steps[i], page = missing(l, i) || !x.do; hide(); if (page) { if (here() === address(id, i)) redraw?.(); else location.hash = address(id, i); return; }
  const t = TASKS[x.do[0][0]], c = seen(); if (t.at?.(c) && !(t.on ? t.on(c) : c.hash.startsWith(t.at(c)))) location.hash = t.at(c); else if (here().startsWith(HOME)) location.hash = '#/ts'; resume();
}
function go(what) {
  const at = step(); if (!at) return leave(false); const { l, i } = at;
  if (what === 'next') {
    if (visible()) tick(); const left = undone(at.s), s = st(); if (left.length && visible() && asked !== `${l.id}:${i}`) { asked = `${l.id}:${i}`; return tick(); }
    const o = new Set(s.open[l.id] || []); if (left.length) o.add(i); else o.delete(i); if (o.size) s.open[l.id] = [...o]; else delete s.open[l.id];
    if (i + 1 < l.steps.length) return open(l.id, i + 1); s.done[l.id] = o.size ? 'part' : true; keep(); const n = after(l.id); if (l.part && inPart(l.part).every(x => s.done[x.id])) say(`Finished: ${partName(l.part)}.`); return n ? open(n.id) : finish(); }
  if (what === 'back') { if (i) return open(l.id, i - 1); const want = partIds().filter(p => st().picked.includes(p) || p === l.part), all = T().lessons.filter(x => want.includes(x.part) || x === l), b = all[all.indexOf(l) - 1]; if (b) return open(b.id, b.steps.length - 1); location.hash = HOME; return; }
  if (what === 'skip') { const n = after(l.id); return n ? open(n.id) : finish(); }
  if (what === 'there') { if (!at.s.do) { location.hash = address(l.id, i); return; } const c = seen(), t = TASKS[(at.s.do.find(([k]) => !st().ticks.includes(k)) || at.s.do[0])[0]]; const to = t.at?.(c); if (to) { document.querySelector('dialog[open]')?.close(); location.hash = to; } return; }
  if (what === 'all') { location.hash = HOME; return; } if (what === 'leave') leave();
}
function leave(tell = true) { document.querySelector('dialog[open] #tsGuide') && document.querySelector('dialog[open]').close(); st().on = false; keep(); hide(); stop(); if (tell) say('Your place is kept.', 'Go on after all', () => { const a = step(); if (a) open(a.l.id, a.i, true); }); }
function finish() { const s = st(); Object.assign(s, { on: false, at: null, ticks: [] }); keep(); hide(); stop(); if (here() === HOME) redraw?.(); else location.hash = HOME; }

// ------------------------------------------------------------------ watching the real pages
const stop = () => { clearInterval(clock); clock = 0; };
addEventListener('hashchange', () => { if (!onPages()) { hide(); stop(); } });      // the shelf or another book: the card isn't for there
for (const t of ['click', 'change']) document.addEventListener(t, e => { if (clock && e.target.closest && !e.target.closest('#tsGuide')) hits.push([t, e.target]); }, true);
addEventListener('scroll', () => { if (clock && !hits.some(h => h[1] === SCROLL)) hits.push(['click', SCROLL]); }, true); const SCROLL = { closest: q => q === 'scroll' };
/** Whether something was pressed (or, with "change " in front, changed) since this step began. */
const hit = s => { const [t, q] = s.startsWith('change ') ? ['change', s.slice(7)] : ['click', s]; return hits.some(([k, e]) => k === t && e.closest(q)); };
/** Puts the card back after a page is drawn, or takes it away. pages.js calls this for each page of the book. */
export function resume() {
  const at = st().on && T() ? step() : null; if (!at || !onPages() || here().startsWith(HOME)) { hide(); stop(); return; }
  const now = `${at.l.id}:${at.i}`, { l, i, s } = at; if (!visible() || drawn !== now) {
    drawn = now; card(s.do ? { title: l.name, count: `Step ${i + 1} of ${l.steps.length}`, h: s.h, t: s.t || '', stuck: s.stuck, rows: s.do.map(d => d[1]), back: i > 0 || !!l.part, last: i === l.steps.length - 1, go } : { title: l.name, small: true, go }, fresh1); fresh1 = false;
  }
  if (!clock) clock = setInterval(tick, 200); tick();
}
/** What the reader makes on the way is theirs, and remembered as made here so it can be cleared up. */
function adopt(s, names) {
  const u = st(), id = here().match(/^#\/ts\/crew\/([^/]+)$/)?.[1], camp = here().match(/^#\/ts\/g\/([^/]+)/)?.[1], had = u.had || { chars: [], camps: [] }; let c;
  if (names.some(n => n.startsWith('crew.')) && id && id !== 'new' && id !== u.char && (c = charOf(id)) && !c.copy && c.owner === me() && !c.made) { u.char = id; if (!had.chars.includes(id) && !u.made.chars.includes(id)) u.made.chars.push(id); keep(); }
  if (names.includes('camp.new') && camp && camp !== u.camp && !had.camps.includes(camp) && isGm(campOf(camp))) { u.camp = camp; u.place = ''; if (!u.made.camps.includes(camp)) u.made.camps.push(camp); keep(); }
}
/** What the tasks look at: learntasks.js. */
const seen = () => { const u = st(); return { ...around(u), hit, did: k => u.ticks.includes(k), madeCamp: alive.camps()[0], madeChar: alive.chars()[0], goneCamp: u.made.camps.length > 0 && !alive.camps().length, goneChar: u.made.chars.length > 0 && !alive.chars().length }; };
function tick() {
  const at = step(); if (!at?.s.do) return; const u = st(), names = at.s.do.map(d => d[0]); adopt(at.s, names);
  const x = seen(); let news = '', first = null, note = ''; cant = [];
  for (const k of names) {
    const t = TASKS[k]; if (!t || u.ticks.includes(k)) continue; const there = t.on ? t.on(x) : !t.at?.(x) || x.hash.startsWith(t.at(x));
    if (!entered && there) { entered = true; const b = t.enter?.(); if (b) { document.querySelector(b)?.click(); return; } }
    if (there && t.saw && !(k in saw)) saw[k] = structuredClone(t.saw(x) ?? null); const own = { ...x, saw: saw[k] }; let ok = false; try { ok = (!t.saw || k in saw) && t.done(own); } catch { ok = false; }
    if (ok) { u.ticks.push(k); if (k === 'camp.new' && isGm(x.camp)) u.camp = x.camp.id; if (k === 'story.first') u.place = items('b', x.camp.id).filter(b => b.owner === me() && !(saw[k] || []).includes(b.id))[0]?.id || u.place; asked = ''; keep(); news = `Done: ${at.s.do.find(d => d[0] === k)[1].replace(/\*/g, '')}`; continue; }
    if (!first) { const none = t.none?.(own) || ''; if (none) { note ||= none; cant.push(k); continue; } first = { t, x: own, there }; }
  }
  const last = at.i === at.l.steps.length - 1; if (news && !first) news = `All done. Press ${last ? 'Finish the lesson' : 'Next'}.`; const left = asked === `${at.l.id}:${at.i}` ? undone(at.s) : [];
  update({ warn: left.length ? `Not done yet: ${left[0][1].replace(/\*/g, '')}. To go on without it, press ${last ? 'Finish the lesson' : 'Next'} once more.` : '', ticks: names.map(k => u.ticks.includes(k)), note, away: !!first && !first.there, at: first?.there ? target(first.t.point(first.x)) : null, stay: !!first?.t.still, news });
}

// ------------------------------------------------------------------ making something to practise on
function practiceChar(camp = '') {
  const p = T().practice.char; if (!canMake(p)) return ''; const c = syncSpecies(fresh({ id: newId(), name: p.name, pronouns: p.pronouns, species: p.species, trope: p.trope, flaw: p.flaw, always: p.always, made: true, camp, at: 2 }));
  for (const i of p.imps) buy(c, i); saveChar(c); st().char = c.id; st().made.chars.push(c.id); return c.id;
}
function practiceCamp() {
  const P = T().practice, id = newId(), s = st(); book.put({ id, kind: 'a', see: [...new Set([0, me()])], d: { g: G, t: 'camp', name: P.camp, who: [], over: false, made: Date.now() } }, { undo: false }); const camp = campOf(id), key = {};
  makeShip(camp, { name: P.ship || '' }); P.bubbles.forEach((b, i) => { const n = (key[b.key] = newId()), a = i * 2.2; put('b', camp, { name: b.name, type: b.type, text: b.text, aka: '', color: '', when: '', face: '', x: Math.cos(a) * (0.3 + i * 0.12), y: Math.sin(a) * (0.3 + i * 0.12), r: b.up ? 0.24 : 0.2, up: key[b.up] || '' }, { id: n, sh: 'none' }); if (b.secret) put('gm', camp, { of: n, secret: b.secret }, { id: `gm${n}`, sh: 'none' }); });
  s.camp = id; s.place = key[P.bubbles[0]?.key] || ''; s.made.camps.push(id); const c = charOf(s.char); if (c?.made && !c.copy && !c.camp && s.made.chars.includes(c.id)) { c.camp = id; saveChar(c); } else if (!FITS.char() || !crewOf(camp).length) practiceChar(id); return id;
}

// ------------------------------------------------------------------ the pages
let redraw = null;
export function learnView(id, n, site) {
  const draw = redraw = () => {
    if (!here().startsWith(HOME)) return; hide(); stop(); const pack = T();
    if (!pack) { site.setTitle('Tutorial'); site.view.innerHTML = '<section class="page ts"><h1>Tutorial</h1><p>The lessons haven’t arrived yet. They come with this book, so try again in a while, or ask your DM.</p><p><a class="btn" href="#/ts/questions">Questions to start with</a> <a class="btn" href="#/ts/rules">Rules</a></p></section>'; return; }
    if (id === 'on') { history.replaceState(null, '', HOME); const a = step(); if (a) return open(a.l.id, a.i, true); id = ''; }
    const l = id && lesson(id); if (id && !l) { site.setTitle('Tutorial'); site.view.innerHTML = `<section class="page ts"><h1>No such lesson</h1><p><a href="${HOME}">All lessons</a></p></section>`; return; }
    if (l) stepPage(l, Math.max(0, Math.min(l.steps.length - 1, (Number(n) || 1) - 1)), site); else overview(site);
  };
  draw();
}
const mark = (id, s) => (s.done[id] === 'part' ? '<span class="l-part">Read, not everything done</span>' : s.done[id] ? '<span class="l-ok">Finished</span>' : s.at?.l === id ? '<span class="l-at">You’re here</span>' : '');
function overview(site) {
  const s = st(), P = T().parts, at = step(); site.setTitle('Tutorial'); const none = !partIds().some(p => inPart(p).some(l => s.done[l.id])), count = ids => { const l = ids.flatMap(inPart), n = l.filter(x => s.done[x.id] === true).length; return `<span class="l-n">${n === l.length ? '<b class="l-ok">Finished</b>' : `${n} of ${plural(l.length, 'lesson')}`}<span class="ts-pips" aria-hidden="true">${l.map(x => `<i class="${s.done[x.id] === 'part' ? 'half' : s.done[x.id] ? 'on' : ''}"></i>`).join('')}</span></span>`; };
  const list = ids => `<ol>${ids.flatMap(inPart).map(l => `<li><button type="button" class="linklike" data-open="${l.id}">${esc(l.name)}</button> ${mark(l.id, s)}</li>`).join('')}</ol>`, mine = [...alive.camps().map(i => `<li><a href="#/ts/g/${i}">${esc(campOf(i).d.name)}</a> <small>campaign</small></li>`), ...alive.chars().map(i => `<li><a href="#/ts/crew/${i}">${esc(charOf(i).name || 'No name yet')}</a> <small>character</small></li>`)];
  site.view.innerHTML = `<section class="page ts ts-learn"><h1>Tutorial</h1><p class="lede">Tick what you’d like to learn, in any combination. You do most of it yourself, on the real pages. Skip, stop and come back whenever you like.</p>
    ${at ? `<div class="l-go"><p><b>You stopped at “${esc(at.l.name)}”</b>${at.l.part ? `<span>${esc(partName(at.l.part))}</span>` : ''}</p><button type="button" class="btn primary" data-l="on">Continue</button></div>` : ''}
    <form class="l-picks"><fieldset><legend>What do you want to learn?</legend>${P.map(p => { const ids = p.of ? p.of.map(o => o.id) : [p.id], on = ids.some(i => s.picked.includes(i)); return `<div class="l-pick${on ? ' on' : ''}"><input type="checkbox" id="lp-${p.id}" data-part="${p.id}" ${on ? 'checked' : ''} aria-describedby="ld-${p.id}"><label for="lp-${p.id}">${esc(p.name)}</label>${count(ids)}<p id="ld-${p.id}">${esc(p.about)}</p>${p.of ? `<div class="l-of" role="group" aria-label="${esc(p.name)}: which tools">${p.of.map(o => `<div><input type="checkbox" id="lp-${o.id}" data-sub="${o.id}" ${s.picked.includes(o.id) ? 'checked' : ''} aria-describedby="ld-${o.id}"><label for="lp-${o.id}">${esc(o.name)}</label><span id="ld-${o.id}">${esc(o.about)}</span>${finished(o.id) ? '<b class="l-ok">Finished</b>' : ''}</div>`).join('')}</div>` : ''}</div>`; }).join('')}</fieldset>
      <p class="l-adds" hidden></p><p class="ts-line"><button class="btn primary" ${s.picked.length ? '' : 'disabled'}>Start</button>${none ? '' : '<button type="button" class="btn small" data-l="over">Start over</button>'}<span class="l-says" role="status"></span></p></form>
    ${T().lessons.filter(l => l.ref).map(l => `<p class="l-ref"><a class="btn" href="${address(l.id, 0)}">${esc(l.ref)}</a></p>`).join('')}
    ${mine.length ? `<div class="ts-panel"><h2>Made during the tutorial</h2><p>These are real, and saved. Keep them if you like.</p><ul>${mine.join('')}</ul><p><button type="button" class="btn small" data-open="${T().lessons.find(l => !l.part)?.id}">Help me delete them</button></p></div>` : ''}
    <h2>All lessons</h2><p>Jump straight to one.</p>${P.map(p => `<details class="ts-panel"><summary>${esc(p.name)}</summary>${p.of ? p.of.map(o => `<h3>${esc(o.name)}</h3>${list([o.id])}`).join('') : list([p.id])}</details>`).join('')}${T().lessons.filter(l => !l.part).map(l => `<p><button type="button" class="linklike" data-open="${l.id}">${esc(l.name)}</button></p>`).join('')}
    <p class="hint">What you’ve ticked and finished is remembered on this device only.</p></section>`;
  const root = site.view.querySelector('.ts-learn'), form = root.querySelector('form');
  const says = () => { const n = partIds().filter(p => s.picked.includes(p)).flatMap(inPart).length; form.querySelector('.l-says').textContent = n ? plural(n, 'lesson') : 'Tick at least one part.'; const go1 = form.querySelector('.btn.primary'), begun = partIds().filter(p => s.picked.includes(p) && !finished(p)).flatMap(inPart).some(l => s.done[l.id]); go1.disabled = !n; go1.textContent = begun ? 'Go on with these' : 'Start';
    const subs = P.flatMap(p => p.of || [p]), o = subs.find(x => x.after && s.picked.includes(x.id) && !s.picked.includes(x.after) && !finished(x.after)), b = o && subs.find(x => x.id === o.after), add = form.querySelector('.l-adds'); add.hidden = !b; add.innerHTML = b ? `<b>${esc(o.name)}</b> builds on <b>${esc(b.name)}</b>. <button type="button" class="btn small" data-add="${b.id}">Add ${esc(b.name)}</button>` : '';
  }; says();
  form.addEventListener('change', e => {
    const d = e.target.dataset, set = new Set(s.picked), put1 = (i, on) => (on ? set.add(i) : set.delete(i)); if (d.sub) put1(d.sub, e.target.checked);
    if (d.part) { const of = P.find(p => p.id === d.part).of; if (!of) put1(d.part, e.target.checked); else if (e.target.checked) put1(of[0].id, true); else of.forEach(o => put1(o.id, false)); }
    s.picked = partIds().filter(i => set.has(i)); keep(); for (const p of P) { const on = (p.of ? p.of.map(o => o.id) : [p.id]).some(i => set.has(i)), b = form.querySelector(`[data-part="${p.id}"]`); b.checked = on; b.closest('.l-pick').classList.toggle('on', on); for (const o of p.of || []) form.querySelector(`[data-sub="${o.id}"]`).checked = set.has(o.id); } says();
  });
  form.addEventListener('click', e => { const a = e.target.closest('[data-add]'); if (a) { form.querySelector(`[data-sub="${a.dataset.add}"], [data-part="${a.dataset.add}"]`).click(); go1focus(); } }); const go1focus = () => form.querySelector('.btn.primary').focus();
  form.addEventListener('submit', e => { e.preventDefault(); if (!s.picked.length) return; for (const p of s.picked) if (finished(p)) for (const l of inPart(p)) delete s.done[l.id]; const f = partIds().filter(p => s.picked.includes(p)).flatMap(inPart).find(l => s.done[l.id] !== true); keep(); open(f.id); });
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.open) return open(b.dataset.open); if (b.dataset.l === 'on') { const a = step(); if (a) open(a.l.id, a.i, true); }
    if (b.dataset.l === 'over' && await ask('Start over?', '<p>This forgets which lessons you’ve finished and where you stopped. What you made stays.</p>', { yes: 'Start over' })) { Object.assign(s, { done: {}, open: {}, at: null, on: false, ticks: [], picked: [] }); keep(); overview(site); }
  });
}
/** One step on a page of its own: to read, to answer or to practise. */
function stepPage(l, i, site) {
  const s = st(), x = l.steps[i], u = s.at, look = !!l.ref && !(s.on && u?.l === l.id); if (!look && (u?.l !== l.id || u.i !== i || !s.on)) begin(l.id, i);      // look: a page to look things up on, which isn't where someone is
  const want = missing(l, i), last = i === l.steps.length - 1, side = (h, t) => (t ? `<div><h3>${h}</h3>${md(t)}</div>` : ''); site.setTitle(`Tutorial: ${l.name}`);
  site.view.innerHTML = `<section class="page ts ts-learn"><p class="ts-crumb"><a href="${HOME}">Tutorial</a>${l.part ? ` › ${esc(partName(l.part))}` : ''}</p><p class="l-where"><span>${esc(l.name)}</span><span>Step ${i + 1} of ${l.steps.length}</span><span class="ts-pips" aria-hidden="true">${l.steps.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</span></p><h1 tabindex="-1">${esc(want ? NEED[want][0] : x.h)}</h1>
    <div class="l-step">${want ? `${needHtml(want)}${x.t ? `<h2>Or only read it: ${esc(x.h)}</h2><div class="l-text">${md(x.t)}</div>` : ''}` : `${x.t ? `<div class="l-text">${md(x.t)}</div>` : ''}${x.do ? '<p>This step is done on the real page. The guide comes along.</p><p><button type="button" class="btn primary" data-l="go">Take me there</button></p>' : ''}${x.play ? `<div class="l-play" data-k="${esc(x.play.k)}"></div>` : ''}${x.table || x.web ? `<div class="l-two">${side('At the table', x.table)}${side('In the World Book', x.web)}</div>` : ''}${x.link ? `<p><a href="${esc(x.link[0])}">${esc(x.link[1])}</a></p>` : ''}${x.ask ? askHtml(x.ask) : ''}`}</div>
    <p class="ts-line l-nav">${look ? `<a class="btn" href="${HOME}">To the tutorial</a><a class="btn" href="#/ts/crew">Characters</a></p></section>` : `<button type="button" class="btn" data-l="back">Back</button><button type="button" class="btn ${want || x.do ? '' : 'primary'}" data-l="next">${last ? 'Finish the lesson' : 'Next'}</button><button type="button" class="linklike" data-l="skip">Skip this lesson</button><button type="button" class="linklike" data-l="leave">Stop for now</button></p></section>`}`;
  const root = site.view.querySelector('.ts-learn'), box = root.querySelector('.l-play'); if (box) { const c = charOf(s.char); practise(box, x.play, { char: c?.made ? c : null, spare: T().practice.char, scene: T().scene, duel: T().duel }); } if (fresh1) { fresh1 = false; root.querySelector('h1').focus({ preventScroll: true }); }
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.a) { const a = x.ask.a[Number(d.a)], q = b.closest('.l-ask'); for (const y of q.querySelectorAll('[data-a]')) { y.setAttribute('aria-pressed', String(y === b)); y.classList.remove('good', 'bad'); } b.classList.add(a[1] ? 'good' : 'bad'); q.querySelector('.l-why').innerHTML = `<p><b class="${a[1] ? 'good' : 'bad'}">${a[1] ? 'Yes.' : 'Not quite.'}</b> ${esc(a[2])}</p>`; return; }
    if (d.need) return fill(d.need, root, d.id); if (d.l === 'go') return open(l.id, i, true); if (d.l === 'leave') { leave(false); location.hash = HOME; return; } if (d.l) go(d.l);
  });
  /** Something of their own, or something made for them. */
  function fill(what, r, id1) {
    if (what === 'finish') { s.char = id1; keep(); const f = T().lessons.flatMap(y => y.steps.map((z, k) => [y.id, k, z])).find(q => q[2].do?.some(d => d[0] === 'crew.finish')); return f ? open(f[0], f[1]) : void (location.hash = `#/ts/crew/${id1}`); }
    const v = r.querySelector('[data-pickone]')?.value; if (what === 'own') { if (!v) return; if (want === 'char') s.char = v; else { s.camp = v; s.place = ''; if (want === 'crewed') s.char = ownIn(campOf(v))?.id || s.char; } } else if (want === 'char') { if (!practiceChar()) return say('The book’s species and Tropes aren’t here yet.'); } else practiceCamp();
    keep(); open(l.id, i);
  }
}
const ownIn = c => crewOf(c).find(x => x.owner === me() && x.made && !x.copy);
const NEED = { crewed: ['First, a character on a ship', 'This step works with one of your characters in a campaign with a ship.', 'one of your campaigns'], char: ['First, a character', 'This lesson works on a finished character sheet.', 'one of your characters'], camp: ['First, a campaign', 'This lesson works inside a campaign that you run.', 'one of your campaigns'], ship: ['First, a campaign with a ship', 'This lesson works on a crew’s ship.', 'one of your campaigns'], story: ['First, a story to work on', 'This lesson needs a campaign with at least one bubble in its story.', 'one of your campaigns'] };
function needHtml(want) {
  const list = want === 'char' ? chars().filter(c => c.owner === me() && c.made).map(c => [c.id, c.name || 'No name yet']) : camps().filter(c => usable(c) && (want === 'camp' || (want === 'ship' ? shipOf(c) : want === 'crewed' ? shipOf(c) && ownIn(c) : bubbles(c)))).map(c => [c.id, c.d.name]), P = T().practice;
  if (!signedIn()) return '<p>Sign in on the <a href="#/">shelf</a> first.</p>';
  const half = want === 'char' ? chars().filter(c => c.owner === me() && !c.made && !c.copy) : [];
  return `<p>${NEED[want][1]}</p>${half.map(c => `<p><button type="button" class="btn primary" data-need="finish" data-id="${c.id}">Finish ${esc(c.name || 'the one you began')} first</button></p>`).join('')}${list.length ? `<p class="ts-line"><label>Use ${NEED[want][2]} <select data-pickone>${list.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('')}</select></label><button type="button" class="btn primary" data-need="own">Use this one</button></p><p>Or practise on something you don’t mind losing:</p>` : ''}
    <p><button type="button" class="btn${list.length || half.length ? '' : ' primary'}" data-need="new">Make a practice ${want === 'char' ? 'character' : 'campaign'} for me</button></p><p class="hint">${want === 'char' ? `That’s ${esc(P.char.name)}, a made-up ${esc(nameOf('species', P.char.species))} ${esc(get('tropes', P.char.trope)?.name || '')}.` : `That’s “${esc(P.camp)}”, with a ship, ${plural(P.bubbles.length, 'bubble')} and a made-up crew member if you have none. You’re its GM.`} It’s real and saved under your name. The last lesson, “${esc(T().lessons.find(x => !x.part)?.name || '')}”, shows how to delete it.</p>`;
}
const askHtml = q => `<div class="l-ask" role="group" aria-label="Question"><h2>What would you say?</h2><p>${esc(q.q)}</p><div class="l-as">${q.a.map((a, i) => `<button type="button" data-a="${i}" aria-pressed="false">${esc(a[0])}</button>`).join('')}</div><div class="l-why" role="status"></div></div>`;

/** For the front page: the way in, or back in. */
export function wayIn() { const s = st(); return s.at && T() ? '<a class="btn" href="#/ts/learn/on">Go on with the tutorial</a>' : '<a class="btn" href="#/ts/learn">New here? Learn to play</a>'; }
/** Every task a lesson names has to exist: the pack's builder and the tests ask. */
export const unknown = lessons => lessons.flatMap(l => l.steps.flatMap(s => (s.do || []).map(d => d[0]).filter(k => !known(k))));
