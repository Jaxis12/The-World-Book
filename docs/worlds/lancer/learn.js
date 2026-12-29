// The tutorial's own page (#/ln/learn): what fits you in one press, every lesson with a check mark, one button that does the ticked ones one after the other, and what was made for practice.
// The lessons happen on the real pages (guide.js); how the game is played has a page here (#/ln/learn/play, learnplay.js). What's remembered: learnkit.js. The words: the private tutorial pack.
import { esc } from '../../js/shared/text.js';
import { ask, say } from '../../js/shared/ui.js';
import { LN } from './data.js';
import { empty, page, panel, sheet } from './look.js';
import { afterLesson, clear, keep, lesson, lessons, mine, remember, state } from './learnkit.js';
import { start } from './guide.js';

let on = null;
export async function view(parts, params, site) {
  const here = location.hash; await sheet('learn.css'); if (location.hash !== here) return; const T = LN.tutorial;
  if (!lessons().length) { page(site, { title: 'Tutorial', sky: 'learn', body: empty('The tutorial’s words aren’t here yet. They come with the books.') }); return; }
  if (parts[2] === 'play') { const { play } = await import('./learnplay.js'); if (location.hash !== here) return; play(site, () => { const s = state(), n = afterLesson('play', s.plan); if (n) start(n.id, { from: 0, plan: true }); else location.hash = '#/ln/learn'; }); return; }
  draw(site, T);
}
export function leave() { on = null; }
const WHAT = { camp: 'A campaign', pilot: 'A pilot', fleet: 'A fleet', diary: 'Lines in the solo diary' };
function draw(site, T) {
  const s = state(), all = lessons(), left = all.filter(l => s.on.includes(l.id) && !s.done[l.id]), going = s.walk && lesson(s.walk.id), made = mine(), lines = made.filter(m => m.k === 'diary').length, same = p => p.lessons.length === s.on.length && p.lessons.every(x => s.on.includes(x));
  const min = l => l.reduce((n, x) => n + (x.minutes || 3), 0);
  const go = `<button type="button" class="btn primary" data-do="go"${s.on.length ? '' : ' disabled'}>${!s.on.length ? 'Tick a lesson first' : left.length ? `Start ${left.length === 1 ? 'the lesson you ticked' : `the ${left.length} lessons, one after the other`}` : 'Do the ticked ones again'}</button>${left.length ? `<span>About ${min(left)} minutes. You can stop anywhere.</span>` : ''}`;
  const root = on = page(site, { title: 'Tutorial', sky: 'learn', cls: 'ln-learn', lede: esc(T.lede || ''), tools: going ? `<button type="button" class="btn primary" data-do="on">Go on with: ${esc(going.name)}</button>` : '',
    body: `<section class="ln-who"><h2>What do you want to do?</h2><div>${T.ways.map(p => `<button type="button" data-do="way ${p.id}" aria-pressed="${same(p)}"><b>${esc(p.name)}</b><span>${esc(p.says)}</span></button>`).join('')}</div>${s.on.length ? `<div class="ln-lgo">${go}</div>` : ''}</section>
    ${panel('The lessons', `<p>Tick what you want to learn. You can also open one by its name.</p><ul class="ln-lessons">${all.map(l => `<li class="${s.done[l.id] ? 'done' : ''}"><label><input type="checkbox" data-l="${l.id}"${s.on.includes(l.id) ? ' checked' : ''} aria-label="${esc(l.name)}"></label><button type="button" data-do="one ${l.id}"><b>${esc(l.name)}</b><span>${esc(l.says)}</span></button><em>${s.done[l.id] ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6"/></svg>Done' : s.step[l.id] ? 'Begun' : `${l.minutes || 3} min`}</em></li>`).join('')}</ul>
      <div class="ln-lgo">${go}${Object.keys(s.done).length ? '<button type="button" class="btn small" data-do="forget">Take all the check marks away</button>' : ''}</div>`)}
    ${made.length ? panel('What you made for practice', `<p>Clear it away when you’ve seen enough. Nothing else of yours is touched.</p><ul class="ln-made">${made.filter(m => m.k !== 'diary').map(m => `<li><b>${esc(m.name)}</b><span>${m.battle ? 'A fleet battle' : WHAT[m.k]}${m.k === 'camp' ? ', with all that’s in it' : ''}</span><button type="button" class="btn small" data-do="keep ${m.id}">Keep it</button></li>`).join('')}${lines ? `<li><b>${lines} in the solo diary</b><span>What the lesson wrote there</span></li>` : ''}</ul><button type="button" class="btn primary" data-do="clear">Clear it all away</button>`) : ''}
    ${panel('Good to know', `<ul>${T.know.map(k => `<li>${esc(k)}</li>`).join('')}</ul>`)}` });
  const again = () => { if (on === root) { const y = scrollY, f = document.activeElement, k = f?.dataset?.do ? `[data-do="${f.dataset.do}"]` : f?.dataset?.l ? `[data-l="${f.dataset.l}"]` : ''; draw(site, T); scrollTo(0, y); if (k) site.view.querySelector(k)?.focus({ preventScroll: true }); } };
  root.addEventListener('change', e => { const id = e.target.dataset?.l; if (!id) return; const o = new Set(state().on); if (e.target.checked) o.add(id); else o.delete(id); remember({ on: [...o] }); again(); });
  root.addEventListener('click', async e => {
    const [verb, a] = (e.target.closest('[data-do]')?.dataset.do || '').split(' '); if (!verb) return;
    if (verb === 'way') { remember({ on: T.ways.find(p => p.id === a).lessons.filter(lesson) }); again(); }
    if (verb === 'one') await start(a, { from: state().step[a] || 0, plan: false }); if (verb === 'on') await start(state().walk.id);
    if (verb === 'go') { let s1 = state(); if (!s1.on.some(x => lesson(x) && !s1.done[x])) { const done = { ...s1.done }; for (const x of s1.on) delete done[x]; s1 = remember({ done }); } const f = lessons().find(l => s1.on.includes(l.id) && !s1.done[l.id]); if (f) await start(f.id, { plan: true }); }
    if (verb === 'forget') { const old = state(); remember({ done: {}, step: {} }); again(); say('No check marks now.', 'Undo', () => { remember({ done: old.done, step: old.step }); again(); }); }
    if (verb === 'keep') { keep(a); again(); say('It’s yours now. The tutorial leaves it alone.'); }
    if (verb === 'clear') { const l = mine(), n = l.filter(m => m.k !== 'diary').map(m => m.name); if (await ask('Clear it all away?', `<p>This deletes ${n.length ? `<b>${n.map(esc).join('</b>, <b>')}</b>` : ''}${n.length && l.some(m => m.k === 'diary') ? ' and ' : ''}${l.some(m => m.k === 'diary') ? 'the lines the lesson wrote in the solo diary' : ''}. It can’t be undone.</p>`, { yes: 'Clear it away', danger: true })) { clear(); again(); say('All cleared away.'); } }
  });
}
