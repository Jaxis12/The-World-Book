// The tutorial: what to learn is ticked on one page (#/coc/learn), each lesson has a page (#/coc/learn/<lesson>) with its practice, and the steps on the
// game's own pages are led by the guide card (learn-guide.js). What it teaches comes from a private pack, see learn-state.js.
import { esc } from '../../js/shared/text.js';
import { ask, say, styles } from '../../js/shared/ui.js';
import { md } from './data.js';
import { page } from './ref.js';
import { list as sheets, save, removePc } from './sheet.js';
import { me, removeCase } from './table.js';
import { guide } from './learn-guide.js';
import { practice } from './learn-try.js';
import { mind, note, forget, pack, parts, lesson, partOf, line, beside, finish, pass, has, make, pc, own, story, myCases, left } from './learn-state.js';

const stop = () => { const m = mind(), l = lesson(m.at); return l && (m.on || m.step || !m.done[l.id]) ? l : null; };
const doneIn = p => p.lessons.filter(l => mind().done[l.id]).length;
/** The way in from the front page. */
export function mark() { if (!pack()) return ''; const l = stop(); return `<a class="btn" href="#/coc/learn">${l ? 'Go on with the tutorial' : 'New here? Take the tutorial'}</a>`; }

export function learnView(id, site) {
  styles();
  if (!pack()) return page(site, 'Tutorial', '<h1>Tutorial</h1><p>The tutorial’s lessons aren’t here yet. When your DM has sent them, they show up here.</p><p>Everything else in the book works without them: <a href="#/coc/investigators/new">make an investigator</a>, or <a href="#/coc/rules">look up a rule</a>.</p>', 'coc-file');
  if (id === 'end') return endView(site); const l = id && lesson(id); if (l) return lessonView(l, site); return hubView(site);
}

// ------------------------------------------------------------------ choosing
function hubView(site) {
  const root = page(site, 'Tutorial', '', 'coc-file coc-learn'); let quiet = '';
  const box = (p, sub) => { const n = doneIn(p), all = p.lessons.length, on = mind().picked.includes(p.id); return `<div class="coc-pick${sub ? ' sub' : ''}${on ? ' on' : ''}"><label><input type="checkbox" name="part" value="${p.id}" ${on ? 'checked' : ''}> <span><b>${esc(p.name)}</b><small>${esc(p.about)}</small></span></label>${count(n, all)}</div>${on && p.with && lacks(p.with) ? `<p class="coc-with">${esc(p.withsay || '')} <button type="button" class="btn small" data-add="${p.with}">Tick ${esc(parts().find(x => x.id === p.with).name)} too</button></p>` : ''}${jump(p)}`; };
  const lacks = i => { const p = parts().find(x => x.id === i); return !!p && !mind().picked.includes(i) && p.lessons.some(l => !mind().done[l.id]); };
  const count = (n, all) => (n === all ? '<p class="coc-stamp">Finished</p>' : `<p class="coc-many">${n ? `${n} of ${all} lessons finished` : `${all} lessons`}</p>`);
  const jump = p => `<details class="coc-jump" data-jump="${p.id}"><summary>The lessons of ${esc(p.name)}</summary><ol>${p.lessons.map(l => `<li><a href="#/coc/learn/${l.id}">${esc(l.title)}</a> ${state(l)}</li>`).join('')}</ol></details>`;
  const state = l => { const m = mind(); return `${m.done[l.id] ? '<small class="done">finished</small>' : m.skip[l.id] ? '<small>skipped</small>' : ''}${stop()?.id === l.id ? '<small class="here">you stopped here</small>' : ''}`; };
  function draw() {
    const m = mind(), l = stop(), open = [...root.querySelectorAll('details[open]')].map(d => d.dataset.jump), top = pack().parts, find = i => parts().find(p => p.id === i), things = left(), n = things.pc.length + things.case.length, focus = document.activeElement?.closest?.('.coc-learn') ? document.activeElement : null, back = focus && (focus.name === 'part' || focus.name === 'top') ? `[name=${focus.name}][value="${focus.value}"]` : focus?.dataset?.go ? `[data-go="${focus.dataset.go}"]` : '';
    root.innerHTML = `<h1>Tutorial</h1><p class="lede">${esc(pack().intro || '')}</p>
      ${l ? `<div class="coc-panel coc-again"><h2>Go on where you stopped</h2><p><b>${esc(l.title)}</b> · ${esc(partOf(l)?.name || '')}${m.walk && m.step ? `, step ${Math.min(m.step + 1, l.walk?.length || 1)} of ${l.walk?.length || 1}` : ''}</p><p><button type="button" class="btn primary" data-go="on">Continue</button></p></div>` : ''}
      <form data-pick><fieldset><legend>What do you want to learn?</legend><p class="hint">Tick one or more. They run one after another, in this order. You can skip, stop and jump at any time.</p>
        ${top.map(p => { if (!p.subs) return box(find(p.id)); const subs = p.subs.map(s => find(s.id)), on = subs.some(s => m.picked.includes(s.id)), all = subs.flatMap(s => s.lessons), n2 = all.filter(x => m.done[x.id]).length;
    return `<div class="coc-pick${on ? ' on' : ''}"><label><input type="checkbox" name="top" value="${p.id}" ${on ? 'checked' : ''}> <span><b>${esc(p.name)}</b><small>${esc(p.about)}</small></span></label>${count(n2, all.length)}</div><fieldset class="coc-subs"><legend>Which tools? Either or both</legend>${subs.map(s => box(s, true)).join('')}</fieldset>`; }).join('')}</fieldset>
        <p><button class="btn primary" data-go="start">Start what I ticked</button> <span class="coc-warn" role="status">${esc(quiet)}</span></p></form>
      ${n ? `<div class="coc-panel"><h2>Practice things you made</h2><p>${n === 1 ? 'One thing' : `${n} things`} made during the lessons ${n === 1 ? 'is' : 'are'} still in your book. <a href="#/coc/learn/end">See and delete them</a></p></div>` : ''}
      ${Object.keys(m.done).length || Object.keys(m.skip).length || m.picked.length ? '<p><button type="button" class="btn small" data-go="over">Start over</button> <span class="hint">Forgets what you ticked and finished. Practice things stay until you delete them.</span></p>' : ''}<p class="hint">What you ticked and finished is remembered on this device only.</p>`;
    for (const d of root.querySelectorAll('details')) d.open = open.includes(d.dataset.jump); if (back) root.querySelector(back)?.focus({ preventScroll: true });
  }
  root.addEventListener('change', e => {
    const t = e.target, set = new Set(mind().picked); quiet = ''; if (t.name === 'part') set[t.checked ? 'add' : 'delete'](t.value);
    if (t.name === 'top') { const subs = pack().parts.find(p => p.id === t.value).subs.map(s => s.id); if (t.checked) set.add(subs[0]); else subs.forEach(s => set.delete(s)); } note({ picked: [...set] }); draw();
  });
  root.addEventListener('submit', e => { e.preventDefault(); const l = line(); if (!l.length) { quiet = 'Tick at least one box first.'; draw(); return; } const at = l.find(x => !mind().done[x.id]) || l[0]; note({ at: at.id, on: true, walk: false, step: 0 }); location.hash = `#/coc/learn/${at.id}`; });
  root.addEventListener('click', async e => {
    const add = e.target.closest('[data-add]')?.dataset.add; if (add) { note({ picked: [...new Set([...mind().picked, add])] }); draw(); root.querySelector(`[value="${add}"]`)?.focus({ preventScroll: true }); return; }
    const k = e.target.closest('[data-go]')?.dataset.go; if (k === 'on') { const l = stop(), m = mind(); if (m.walk && l.walk && m.step < l.walk.length && !(l.needs || []).some(x => !has(x))) return guide.run(l.id, m.step); location.hash = `#/coc/learn/${l.id}`; }
    if (k === 'over' && await ask('Start the tutorial over?', '<p>Your ticks and finished lessons are forgotten. Investigators and campaigns you made stay.</p>', { yes: 'Start over' })) { forget(); draw(); root.querySelector('input')?.focus(); }
  });
  draw(); return root;
}

// ------------------------------------------------------------------ a lesson
const NEED = {
  pc: { say: 'an investigator', has: pc, name: c => c.name || 'No name yet', pick: () => sheets().filter(c => c.owner === me()), key: 'pc', make: 'Make a practice investigator' },
  case: { say: 'a campaign of your own to practise in', has: own, name: v => v.d.name, pick: () => myCases().filter(v => !v.d.chapter), key: 'case', make: 'Make an empty practice campaign' },
  story: { say: 'a campaign started from the ready-made story', has: story, name: v => v.d.name, pick: () => myCases().filter(v => v.d.chapter === pack().practice.story.chapter), key: 'story', make: 'Start the ready-made story' },
};
function lessonView(l, site) {
  const p = partOf(l), before = beside(l.id, -1), after = beside(l.id, 1), at = line().some(x => x.id === l.id) ? line() : p.lessons, m0 = mind(); if (m0.at !== l.id) note({ at: l.id, step: 0, walk: false }); note({ on: true });
  const root = page(site, l.title, `<nav class="coc-crumb" aria-label="Where you are"><a href="#/coc/learn">Tutorial</a> › <span>${esc(p.name)}</span></nav><h1>${esc(l.title)}</h1><p class="coc-prog"><progress max="${at.length}" value="${at.findIndex(x => x.id === l.id) + 1}" aria-hidden="true"></progress> Lesson ${at.findIndex(x => x.id === l.id) + 1} of ${at.length}${mind().done[l.id] ? ' · <b class="done">finished</b>' : ''}</p>
    ${l.spoils && pack().lessons.some(x => x.id !== l.id && x.spoils === l.spoils && mind().done[x.id]) ? '<p class="hint coc-spoil">The same warning as before: this gives parts of the same story away.</p>' : l.spoils ? `<div class="coc-panel coc-spoil"><h2>Before you go on: this gives a story away</h2>${md(l.spoils)}</div>` : ''}<div data-body></div>
    <div class="coc-lnav">${before ? `<a class="btn" href="#/coc/learn/${before.id}">Back</a>` : '<a class="btn" href="#/coc/learn">All parts</a>'} <button type="button" class="btn" data-l="skip">Skip this lesson</button> <button type="button" class="btn primary" data-l="done">${after ? 'Finished: next lesson' : 'Finished'}</button></div>${after ? `<p class="hint">Next: ${esc(after.title)}${after.part !== l.part ? ` (${esc(partOf(after).name)})` : ''}</p>` : ''}`, 'coc-file coc-learn coc-lesson');
  const body = root.querySelector('[data-body]');
  for (const b of l.read || []) {
    const d = document.createElement('section');
    if (b.table) { d.className = 'coc-how table'; d.innerHTML = `<h2>At the table</h2>${md(b.table)}`; } else if (b.site) { d.className = 'coc-how site'; d.innerHTML = `<h2>In the World Book</h2>${md(b.site)}`; } else if (b.say && !b.try) { d.className = 'coc-say2'; d.innerHTML = `${b.title ? `<h2>${esc(b.title)}</h2>` : ''}${md(b.say)}`; }
    else { d.className = `coc-try${b.scene ? ' night' : ''}`; d.dataset.try = b.ask ? 'ask' : b.scene ? 'scene' : b.try; d.innerHTML = `<h2>${esc(b.title || (b.ask ? 'What do you think?' : b.scene ? 'Play it' : 'Try it'))}</h2>${b.intro ? md(b.intro) : ''}<div data-in></div>`; practice(d.querySelector('[data-in]'), b, () => { d.classList.add('tried'); }); }
    body.append(d);
  }
  if (l.walk) { const d = document.createElement('section'); d.className = 'coc-how walk'; body.append(d); const draw = () => {
    const need = (l.needs || []).filter(k => NEED[k]), crew = (l.needs || []).includes('crew'), bare = (l.needs || []).includes('wall') && !has('wall'), lack = need.filter(k => !has(k)), m = mind(), go = m.at === l.id && m.step > 0 && m.step < l.walk.length ? m.step : 0;
    d.innerHTML = `<h2>${esc(l.show || 'Do it on the real page')}</h2>${l.makes ? md(l.makes) : ''}${need.map(k => { const N = NEED[k], x = N.has(), others = N.pick(); return `<p class="coc-uses">${x ? `You’ll use <b>${esc(N.name(x))}</b>.` : `You need ${N.say}.`} ${others.length > (x ? 1 : 0) ? `<label>${x ? 'Use another' : 'Use one you have'} <select data-use="${N.key}"><option value="">Pick one</option>${others.filter(y => y.id !== x?.id).map(y => `<option value="${y.id}">${esc(N.name(y))}</option>`).join('')}</select></label>` : ''} ${x ? '' : `<button type="button" class="btn small" data-make="${k}">${N.make}</button>`}</p>`; }).join('')}
      ${crew && !lack.length && !has('crew') ? `<p class="coc-uses"><b>${esc(pc().name)}</b> isn’t in <b>${esc(own().d.name)}</b> yet. <button type="button" class="btn small" data-make="crew">Bring them in</button></p>` : ''}
      ${bare && !lack.length ? `<p class="coc-uses">The wall of <b>${esc(own().d.name)}</b> is still too empty for this. <button type="button" class="btn small" data-make="wall">Hang up a few practice papers</button></p>` : ''}
      ${lack.length || bare ? '<p class="hint">It’s really saved in your book. The end of the tutorial helps you delete it.</p>' : ''}<p><button type="button" class="btn primary" data-l="walk" data-from="${go}" ${lack.length || bare || (crew && !has('crew')) ? 'disabled' : ''}>${go ? `Go on from step ${go + 1} of ${l.walk.length}` : l.spoils ? 'I don’t mind: show me' : 'Show me'}</button>${go ? ' <button type="button" class="btn" data-l="walk" data-from="0">From the first step</button>' : ''} <span class="hint">${l.walk.length} ${l.walk.length === 1 ? 'step' : 'steps'}. A card stays with you and points at each button.</span></p>`; };
    d.addEventListener('click', e => { const k = e.target.closest('[data-make]')?.dataset.make; if (!k) return; if (k === 'crew') save({ ...pc(), case: own().id }); else make(k); draw(); (d.querySelector('[data-make]') || d.querySelector('[data-l=walk]')).focus(); });
    d.addEventListener('change', e => { const k = e.target.dataset.use; if (k && e.target.value) { note({ [k]: e.target.value }); draw(); d.querySelector('[data-l=walk]').focus(); } }); draw(); }
  if (l.last) body.insertAdjacentHTML('beforeend', `<section class="coc-say2">${md(l.last)}</section>`);
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-l]'), k = b?.dataset.l; if (k === 'walk') return guide.run(l.id, Number(b.dataset.from) || 0); if (k !== 'done' && k !== 'skip') return; if (k === 'done') finish(l.id); else pass(l.id);
    note({ at: after?.id || l.id, step: 0, walk: false, on: !!after }); location.hash = after ? `#/coc/learn/${after.id}` : '#/coc/learn/end';
  });
  return root;
}

// ------------------------------------------------------------------ the end, and clearing up
function endView(site) {
  const root = page(site, 'The end of the tutorial', '', 'coc-file coc-learn');
  const draw = () => {
    const l = line(), open = l.filter(x => !mind().done[x.id]), t = left(), rows = [...t.pc.map(c => ['pc', c.id, c.name || 'No name yet', `investigator${c.job ? `, ${c.job}` : ''}`, `#/coc/investigators/${c.id}`]), ...t.case.map(v => ['case', v.id, v.d.name, 'campaign, with its board and journal', `#/coc/c/${v.id}/wall`])];
    root.innerHTML = `<h1>${l.length && !open.length ? 'You’ve finished what you ticked' : 'The end of the tutorial'}</h1>${open.length ? `<div class="coc-panel"><h2>Still open</h2><ul class="coc-list">${open.map(x => `<li><a href="#/coc/learn/${x.id}">${esc(x.title)}</a><small>${esc(partOf(x).name)}</small></li>`).join('')}</ul></div>` : ''}
      <div class="coc-panel"><h2>Clear up</h2>${rows.length ? `<p>These were made during the lessons, and they’re really in your book. Keep what you like. Deleting can’t be undone.</p><ul class="coc-list coc-clear">${rows.map(([k, id, n, what, h]) => `<li><span><a href="${h}">${esc(n)}</a> <small>${esc(what)}</small></span><button type="button" class="btn small danger" data-del="${k}" data-id="${id}" aria-label="Delete ${esc(n)}">Delete</button></li>`).join('')}</ul>${rows.length > 1 ? '<p><button type="button" class="btn danger" data-del="all">Delete all of them</button></p>' : ''}` : '<p>Nothing made by the tutorial is left in your book.</p>'}</div>
      ${pack().after ? md(pack().after) : ''}<p><a class="btn primary" href="#/coc/learn">All parts of the tutorial</a> <a class="btn" href="#/coc">The front page</a></p>`;
  };
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-del]'); if (!b) return; const { del: k, id } = b.dataset, t = left(), l = k === 'all' ? [...t.pc.map(c => ['pc', c.id, c.name]), ...t.case.map(v => ['case', v.id, v.d.name])] : [[k, id, k === 'pc' ? t.pc.find(c => c.id === id)?.name : t.case.find(v => v.id === id)?.d.name]];
    if (!await ask(k === 'all' ? 'Delete all of them?' : `Delete ${l[0][2] || 'this'}?`, `<p>${l.map(x => esc(x[2] || 'No name yet')).join(', ')}. This can’t be undone.</p>`, { yes: 'Delete', danger: true })) return;
    for (const [kind, i] of l) { if (kind === 'pc') removePc(i); else removeCase(i); const m = mind(); note({ made: { ...m.made, [kind]: m.made[kind].filter(x => x !== i) }, ...Object.fromEntries(['pc', 'case', 'story'].filter(x => m[x] === i).map(x => [x, ''])) }); } draw(); say(l.length > 1 ? 'Deleted.' : `Deleted ${l[0][2] || 'it'}.`); root.querySelector('[data-del], a.btn')?.focus();
  });
  note({ on: false }); draw(); return root;
}
