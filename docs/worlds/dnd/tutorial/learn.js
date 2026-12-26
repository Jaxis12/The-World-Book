// The training book of the D&D World Book (#/learn): five seals to tick, the lessons under them, and the pages of a lesson that aren't about a page of the site.
//   #/learn the seals   #/learn/<lesson>/<n> a step   #/learn/<lesson>/done the end of a lesson. The steps on real pages: guide.js.
import { esc } from '../../../js/shared/text.js';
import { view, setTitle } from '../../../js/shared/page.js';
import { state, keep, lessons, lesson, upNext, goTo, forward, closed, onSite, styled, walk, loaded } from './guide.js';
import { practice, mark } from './practice.js';

const TICKS = [
  ['char', 'I', 'Make a character', 'Every step of the character builder, what each choice means once you play, and how to read the finished sheet.'],
  ['story', 'II', 'Build a story', 'How to think up an adventure and lay it out on the story map. Pick the basic tools, the advanced tools, or both.'],
  ['game', 'III', 'Learn the whole game', 'The rules in the order you need them, with dice to roll: at the table, and in the World Book. Ends with a small adventure you play yourself.'],
  ['combat', 'IV', 'Handle combat', 'Fighting, slowly and from the start: your numbers, your turn, getting hurt, getting away, and running a fight as the DM. With a whole fight to play.'],
  ['tour', 'V', 'Tour the World Book', 'Every section of this book, what it’s for, and when you’d open it.'],
];
const SUBS = [['basic', 'Basic tools', 'from an idea to a first evening. Start here'], ['advanced', 'Advanced tools', 'boards, treasure, maps, templates, whole campaigns']], NAMES = { char: 'Make a character', basic: 'Build a story: basic tools', advanced: 'Build a story: advanced tools', game: 'Learn the whole game', combat: 'Handle combat', tour: 'Tour the World Book' };
const partsOf = k => (k === 'story' ? ['basic', 'advanced'] : [k]);

export async function learnRoute(parts, site) {
  const here = location.hash; setTitle('Training book'); let all; try { [all] = await Promise.all([lessons(), styled(), loaded()]); } catch { view.innerHTML = '<section class="page"><h1>Training book</h1><p>The lessons couldn’t be loaded. Check your connection and open this page again.</p></section>'; return; }
  if (location.hash !== here) return; const l = lesson(all, parts[0]); if (!l) return front(all); if (parts[1] === 'done') return finished(all, l); page(all, l, Math.max(0, Math.min(l.steps.length - 1, (Number(parts[1]) || 1) - 1)), site);
}

function front(all) {
  const s = state(), of = k => all.filter(l => partsOf(k).includes(l.part)), left = k => of(k).filter(l => !s.done.includes(l.id)).length, on = k => partsOf(k).every(p => s.want.includes(p)), some = k => partsOf(k).some(p => s.want.includes(p)), go = upNext(all, s);
  const count = k => { const n = of(k).length, m = left(k); return m ? `${n - m} of ${n} lessons done` : 'Finished'; }, name = go && lesson(all, go.l).name;
  view.innerHTML = `<section class="page dl"><header class="dl-top"><h1>The training book</h1><p class="lede">Tick what you want to learn. Every part can be read on its own, and says what you need. You learn by doing: on the real pages, a small card stays with you and points at what to press.</p></header>
    <form class="dl-seals">${TICKS.map(([k, no, n, d]) => `<div class="dl-seal${left(k) ? '' : ' won'}"><label><input type="checkbox" data-k="${k}" ${on(k) ? 'checked' : ''}><i class="dl-wax" aria-hidden="true">${left(k) ? no : '★'}</i><span><strong>${n}</strong><span>${d}</span></span></label>
      ${k === 'story' ? `<div class="dl-subs">${SUBS.map(([p, m, x]) => `<label><input type="checkbox" data-k="${p}" ${on(p) ? 'checked' : ''}> <span><b>${m}</b>: ${x}</span></label>`).join('')}</div>` : ''}<p class="dl-count">${count(k === 'story' && on('basic') !== on('advanced') ? (on('basic') ? 'basic' : 'advanced') : k)}</p>${k === 'story' && on('advanced') && !on('basic') && left('basic') ? '<p class="hint">New to this? Tick the basic tools as well. The advanced ones start with a short reminder and go on quickly.</p>' : ''}</div>`).join('')}
      <p class="dl-start"><button class="btn primary">${go ? (s.at || s.done.length ? 'Continue' : 'Start') : s.want.length ? 'Start these again' : 'Start'}</button> ${go ? `<span>Next: ${esc(name)}</span>` : ''} ${s.done.length || s.at ? '<button type="button" class="linklike" data-do="over">Start over</button>' : ''}</p><p class="status" role="status"></p></form>
    <h2>All the lessons</h2><div class="dl-list">${Object.entries(NAMES).map(([p, n]) => `<details><summary>${n} <small>${count(p)}</small></summary><ol>${all.filter(l => l.part === p).map(l => `<li><a href="#/learn/${l.id}/1" data-l="${l.id}">${esc(l.name)}</a>${s.done.includes(l.id) ? ' <span class="dl-tick">✓ <span class="dl-sr">done</span></span>' : ''}</li>`).join('')}</ol></details>`).join('')}</div>
    <p class="hint">Your place is kept on this device. Most practice happens in a made-up story that is never saved. When a lesson makes something real, it says so, and shows how to delete it.</p></section>`;
  const f = view.querySelector('form'), box = f.querySelector('[data-k=story]'); box.indeterminate = some('story') && !on('story');
  f.onchange = e => { const k = e.target.dataset.k, p = partsOf(k), want = state().want.filter(x => !p.includes(x)); keep({ want: e.target.checked ? [...want, ...p] : want, at: null }); front(all); view.querySelector(`[data-k=${k}]`)?.focus(); };
  f.onsubmit = e => { e.preventDefault(); const t = state(); if (!t.want.length && !t.at) { f.querySelector('.status').textContent = 'Tick at least one of the five first.'; return; } let to = upNext(all, t); if (!to) { keep({ done: t.done.filter(id => !t.want.includes(lesson(all, id)?.part)) }); to = upNext(all); } goTo(to.l, to.s); };
  view.querySelector('.dl').onclick = e => { const a = e.target.closest('[data-l]'); if (a) { e.preventDefault(); goTo(a.dataset.l, 0); } if (e.target.dataset.do === 'over' && confirm('Forget which lessons you’ve done, and start at the beginning? What you made stays.')) { keep({ done: [], at: null, on: false }); front(all); } };
}

function page(all, l, i, site) {
  const st = l.steps[i], why = closed(l, i), real = onSite(st); keep({ at: { l: l.id, s: i }, on: true }); walk(); setTitle(l.name);
  view.innerHTML = `<section class="page dl"><nav class="crumbs"><a href="#/learn">The training book</a> › ${esc(NAMES[l.part])}</nav><h1>${esc(l.name)}</h1><p class="dl-bar" role="img" aria-label="Step ${i + 1} of ${l.steps.length}">${l.steps.map((_, n) => `<i class="${n <= i ? 'on' : ''}"></i>`).join('')}</p>
    <article class="card dl-page"><h2 tabindex="-1">${esc(st.h)}</h2>${mark(st.t)}${st.table || st.book ? `<div class="dl-two">${st.table ? `<section><h3>At the table</h3>${mark(st.table)}</section>` : ''}${st.book ? `<section><h3>In the World Book</h3>${mark(st.book)}</section>` : ''}</div>` : ''}${st.w ? '<div></div>' : ''}${why ? `<p class="dl-real">${esc(why)}</p>` : ''}</article>
    <p class="dl-nav"><button type="button" class="btn" data-n="-1" ${i ? '' : 'disabled'}>Back</button> <button type="button" class="btn primary" data-n="1">${st.w ? 'Skip' : i + 1 === l.steps.length ? 'Finish' : 'Next'}</button> ${real && !why ? '<button type="button" class="btn" data-n="0">Show me on the page</button>' : ''}<a href="#/learn">Stop here, keep my place</a></p></section>`;
  const next = view.querySelector('[data-n="1"]'); if (st.w) practice(view.querySelector('.dl-page > div:last-of-type'), st.w, () => { next.textContent = i + 1 === l.steps.length ? 'Finish' : 'Next'; });
  view.querySelector('.dl-nav').onclick = e => { const n = e.target.dataset.n; if (n === '0') goTo(l.id, i); else if (n) forward(Number(n)); }; view.querySelector('h2').focus({ preventScroll: true });
}

function finished(all, l) {
  const s = state(), to = upNext(all, { ...s, at: null }), part = all.filter(x => x.part === l.part), won = part.every(x => s.done.includes(x.id)), n = to && lesson(all, to.l); setTitle(l.name);
  view.innerHTML = `<section class="page dl dl-end"><i class="dl-wax big${won ? ' won' : ''}" aria-hidden="true">${won ? '★' : '✓'}</i><h1>${won ? `${esc(NAMES[l.part])}: finished` : 'Lesson done'}</h1><p>${esc(l.end || `You’ve finished “${l.name}”.`)}</p><p>${n ? `<button type="button" class="btn primary">Next: ${esc(n.name)}</button> ` : ''}<a class="btn" href="#/learn">Back to the training book</a></p></section>`;
  const b = view.querySelector('button'); if (b) { b.onclick = () => goTo(to.l, to.s); b.focus(); }
}
