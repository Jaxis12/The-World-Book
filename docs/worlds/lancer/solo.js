// Playing alone (#/ln/solo), by Mech Rider, a fan-made book: ask a question, start a scene, two words as a prompt, enemy pilots, a mission mixed from two or more hooks.
// The sums are in solorules.js. The diary is kept on this device; with a campaign chosen, its rolls also go in that campaign's log.
import { esc } from '../../js/shared/text.js';
import { ask, say } from '../../js/shared/ui.js';
import { book, newId } from '../../js/shared/saved.js';
import { LN, get, grid, href, linkTo, md, pageTag, plain, rollDice, rollOn, sourceTag } from './data.js';
import { empty, page, panel, rows, sheet, tabs } from './look.js';
import { camps, campOf, items, me, personName, signedIn, tellRoll } from './store.js';
import * as S from './solorules.js';

const KEY = 'worldbook.ln.solo.v1', TABS = [['ask', 'Ask a question'], ['words', 'Two words'], ['pilots', 'Enemy pilots'], ['mission', 'A new mission'], ['how', 'How it works']];
const GMS = ['balancing-combat', 'player-initiative-and-npc-action', 'npc-actions', 'sitreps'];      // what the core book tells a GM about enemies
const MEANS = ['That’s a no. Say what stands in the way.', 'That’s a yes, to the question as you asked it.', 'The best yes there could be: add something good to it.'];
const SCENE = ['A complication. Something has changed, and you’ll have to solve it.', 'The scene is what you thought it would be.', 'The scene starts with something in your favor.'];
const st = { tab: 'ask', q: '', a: 0, d: 0, scene: 0, out: null, words: null, goals: null, mix: null, picks: {} }; let site = null, on = false;
const load = () => { try { return S.freshDiary(JSON.parse(localStorage.getItem(KEY))); } catch { return S.freshDiary(); } }, save = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { say('This device can’t keep the diary: its storage is full or closed.'); } };
const camp = d => (signedIn() ? campOf(d.camp) : null), rule = (id, words) => linkTo('rules', id, words), house = (id, words) => linkTo('house', id, words);

/** A line in the diary, and in the campaign's log if one is chosen. */
function note(title, said, more = {}) { const d = load(), e = { id: newId(), when: Date.now(), title, said, ...more }; save(S.write(d, e)); const c = camp(d); if (c) tellRoll(c, { who: personName(me()), title: `Solo: ${title}`, said, solo: e.id }); }
function takeBack() { const { d, gone } = S.undo(load()); if (!gone) return; save(gone.pilot ? { ...d, pilots: d.pilots.filter(p => p.id !== gone.pilot) } : d); const own = signedIn() ? items('roll').filter(r => r.owner === me() && r.d.solo === gone.id).map(r => r.id) : []; if (own.length) book.remove(own, { undo: false }); say(`Taken back: ${gone.title}`); draw(); }

// ------------------------------------------------------------------ the parts
const step = (k, words, n) => `<div class="so-step"><span id="so-${k}">${words}</span><button type="button" class="btn" data-step="${k}:-1" aria-label="One ${words} less"${n ? '' : ' disabled'}>−</button><output aria-labelledby="so-${k}">${n}</output><button type="button" class="btn" data-step="${k}:1" aria-label="One ${words} more">+</button></div>`;
const answer = (o, means) => `<div class="so-out s${o.step}"><strong>${o.answer}…</strong><p>${means[o.step]}</p><small>${esc(S.rollWords(o))}</small></div>`;
function askPart() {
  const net = st.a - st.d; return `${panel('Ask something a yes or no can answer', `<form data-form="ask"><label for="so-q">Your question</label><textarea id="so-q" name="q" rows="2" placeholder="Is there another way out?">${esc(st.q)}</textarea><div class="so-steps">${step('a', 'Accuracy', st.a)}${step('d', 'Difficulty', st.d)}</div>
    <p class="hint">One Accuracy for each thing that makes a yes likelier, one Difficulty for each that makes it less likely. ${net ? `${Math.abs(net)} ${net > 0 ? 'Accuracy' : 'Difficulty'} left after they cancel out.` : 'They cancel each other out.'} Triggers never count here.</p><button class="btn primary">Ask</button></form><div aria-live="polite">${st.out?.scene === false ? answer(st.out, MEANS) : ''}</div>`)}
  ${panel('Before a scene starts', `<p>Ask once: is everything as you expected?</p><fieldset class="so-pick"><legend>Who has the upper hand?</legend>${[['1', 'You do (1 Accuracy)'], ['0', 'Nobody'], ['-1', 'They do (1 Difficulty)']].map(([v, w]) => `<label><input type="radio" name="scene" value="${v}"${String(st.scene) === v ? ' checked' : ''}> ${w}</label>`).join('')}</fieldset><button type="button" class="btn" data-do="scene">Start the scene</button><div aria-live="polite">${st.out?.scene ? answer(st.out, SCENE) : ''}</div><p class="hint">${rule('plot-twists', 'What the answers mean for a scene')}</p>`)}`;
}
function wordsPart() {
  const w = st.words; return panel('Two words, when yes or no isn’t enough', `<p>For a question like “why?” or “who?”. Read the two words together, in the light of what’s going on.</p><button type="button" class="btn primary" data-do="words">Roll two words</button><div aria-live="polite">${w ? `<p class="so-words"><b>${esc(w[0].word)}</b> <i>and</i> <b>${esc(w[1].word)}</b></p><p class="hint">Upright ${w[0].rolls.join('/')}, inverted ${w[1].rolls.join('/')}.</p>` : ''}</div><p class="hint">${rule('open-questions', 'More about open questions')}. The whole tables: ${linkTo('tables', 'open-question-prompts-upright', 'upright')}, ${linkTo('tables', 'open-question-prompts-inverted', 'inverted')}.</p>`);
}
function pilotsPart(d) {
  const t = get('tables', 'pilot-aggression'), says = x => [[false, 'attacking'], [true, 'fleeing']].map(([def, w]) => { const y = S.pilotDice(t, x.roll, def); return `${w}: ${y.accuracy ? `+${y.accuracy} Accuracy` : `+${y.difficulty} Difficulty`}`; }).join(', ');
  return `${panel('How bold are they?', `<p>When you first engage an enemy, roll how aggressive its pilot is. The number stays with that pilot and helps you ask what they do.</p><form data-form="pilot" class="so-line"><label for="so-p">Who is it?</label><input id="so-p" name="name" maxlength="60" placeholder="The one with the sword"><button class="btn primary">Roll</button></form>
    ${d.pilots.length ? `<ul class="so-pilots">${d.pilots.map(x => `<li><span class="so-n">${x.roll}</span><div><b>${esc(x.name)}</b><p>${says(x)}</p><p><button type="button" class="btn small" data-about="${x.id}:0">Do they attack?</button> <button type="button" class="btn small" data-about="${x.id}:1">Do they flee?</button> <button type="button" class="btn small" data-gone="${x.id}">Take off the list</button></p></div></li>`).join('')}</ul>` : ''}${t ? grid(t.cols, t.rows) : ''}<p class="hint">${house('when-to-roll-aggression', 'When to roll it is our reading.')}</p>`)}
  ${panel('What you decide yourself', `<p>Mech Rider doesn’t say how many enemies there are or how they take their turns. The ${linkTo('rules', 'deployment', 'part on deployment')} has ideas, and the core rules for the GM help too.</p>${rows([{ name: 'The fight board', says: 'Initiative, HP and heat for both sides', href: '#/ln/fight' }, { name: 'Enemies', says: 'Pick or build the ones you meet', href: '#/ln/enemies' }, ...GMS.map(id => get('rules', id)).filter(Boolean).map(r => ({ name: r.name, says: pageTag(r), href: href('rules', r.id) }))])}`)}`;
}
function missionPart() {
  const g = st.goals, T = get('tables', 'hook'), H = S.hooks(T), m = st.mix; const chain = m ? S.mix(H, m.start) : [], all = chain.every((s, i) => s.line || st.picks[i] !== undefined), hand = chain.filter(s => !s.line).length;
  return `${panel('Two goals in one', `<p>Roll two mission goals and make one new mission out of them.</p><button type="button" class="btn primary" data-do="goals">Roll two goals</button><div aria-live="polite">${g ? `<ol class="so-goals">${g.map(x => `<li value="${x.roll}">${md(x.text)}</li>`).join('')}</ol><form data-form="goal" class="so-line"><label for="so-g">Your mission</label><input id="so-g" name="text" maxlength="600"><button class="btn">Write it down</button></form>` : ''}</div>`)}
  ${T ? panel('A hook made of many', `<p>The first sentence of one hook, the second of the next, the third of the one after, until a hook ends. ${rule('mashing-prompts', 'How it goes')}.</p><div class="so-line"><button type="button" class="btn primary" data-do="hook">Roll the first hook</button><label for="so-h">or start with</label><select id="so-h" data-start><option value="">Choose one</option>${H.map((h, i) => `<option value="${i}"${m?.start === i ? ' selected' : ''}>${h.no}. ${esc(h.name)}</option>`).join('')}</select></div>
    ${m ? `${hand ? `<p><b>${hand === chain.length ? 'Pick these sentences yourself.' : `${hand} of these ${chain.length} you pick yourself.`}</b> Our text breaks those hooks into other sentences than the printed book does, so they stand here whole.</p>` : ''}<ol class="so-mix">${chain.map((s, i) => `<li><h3>${s.hook.no}. ${esc(s.hook.name)}</h3>${s.line ? `<p>${md(s.line).replace(/^<p>|<\/p>$/g, '')}</p>` : `<fieldset><legend>Sentence ${s.k} of the ${s.hook.printed} in the book${s.k === s.hook.printed ? ', the last one' : ''}. Pick what fits:</legend>${s.hook.lines.map((l, n) => `<label><input type="radio" name="pick${i}" data-pick="${i}:${n}"${st.picks[i] === n ? ' checked' : ''}> <span>${esc(plain(l))}</span></label>`).join('')}</fieldset>`}${s.short ? `<p class="hint">It has only ${s.hook.printed} sentences, so its last one ends the mix. ${house('mixing-hooks-sentence-by-sentence', 'That’s our reading.')}</p>` : ''}</li>`).join('')}</ol><p><button type="button" class="btn" data-do="keep"${all ? '' : ' disabled'}>${all ? 'Write the mix in the diary' : 'Pick every sentence first'}</button></p>` : ''}`) : ''}`;
}
function howPart() {
  const mr = LN.rules.filter(x => x.src === 'mechrider').sort((a, b) => (a.order || 0) - (b.order || 0)), h = LN.house.filter(x => x.src === 'mechrider');
  return `${panel('The whole book', rows(mr.map(x => ({ name: x.name, says: pageTag(x), href: href('rules', x.id) }))))}${h.length ? panel('Where the book leaves room', rows(h.map(x => ({ name: x.name, says: 'What it says, and what we use', href: href('house', x.id) })))) : ''}`;
}
function diary(d) {
  const mine = signedIn() ? camps().filter(c => !c.d.over) : [], when = t => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return panel('Your diary', `${mine.length ? `<label for="so-c">Also in the roll log of</label><select id="so-c" data-camp><option value="">No campaign</option>${mine.map(c => `<option value="${esc(c.id)}"${c.id === d.camp ? ' selected' : ''}>${esc(c.d.name || 'A campaign')}</option>`).join('')}</select>` : ''}<form data-form="note" class="so-line"><label for="so-w">What happened?</label><input id="so-w" name="text" maxlength="1000"><button class="btn">Write</button></form>
    ${d.list.length ? `<div class="so-line"><button type="button" class="btn small" data-do="undo">Undo the last line</button><button type="button" class="btn small" data-do="clear">Start a new diary</button></div><ol class="so-diary">${[...d.list].reverse().map(e => `<li><time datetime="${new Date(e.when).toISOString()}">${esc(when(e.when))}</time><b>${esc(e.title)}</b>${e.said ? `<p>${esc(e.said)}</p>` : ''}</li>`).join('')}</ol>` : '<p>Every answer you roll is kept here, on this device.</p>'}`, 'so-side');
}

// ------------------------------------------------------------------ the page
function draw() {
  if (!on) return; const root = site.view.querySelector('.so-main'), d = load(); if (!root) return; const at = document.activeElement, back = at?.id ? `#${at.id}` : at?.dataset?.do ? `[data-do="${at.dataset.do}"]` : at?.dataset?.step ? `[data-step="${at.dataset.step}"]` : at?.dataset?.tab ? `[data-tab="${at.dataset.tab}"]` : at?.dataset?.pick ? `[data-pick="${at.dataset.pick}"]` : at?.name === 'scene' ? '[name=scene]:checked' : '';
  root.innerHTML = `<div class="so-tools">${tabs(TABS, st.tab)}${{ ask: askPart, words: wordsPart, pilots: pilotsPart, mission: missionPart, how: howPart }[st.tab](d)}</div>${diary(d)}`; if (back) root.querySelector(back)?.focus({ preventScroll: true });
}
const DO = {
  scene() { st.out = { ...S.question({ accuracy: st.scene > 0 ? 1 : 0, difficulty: st.scene < 0 ? 1 : 0 }), scene: true }; note('A scene starts', `${st.out.answer}. ${S.rollWords(st.out)}`); },
  words() { const up = get('tables', 'open-question-prompts-upright'), inv = get('tables', 'open-question-prompts-inverted'); if (!up || !inv) return; st.words = [S.prompt(up), S.prompt(inv)]; note(`${st.words[0].word} and ${st.words[1].word}`, `Two words. Upright ${st.words[0].rolls.join('/')}, inverted ${st.words[1].rolls.join('/')}`); },
  goals() { const t = get('tables', 'goal'); if (!t) return; st.goals = [0, 1].map(() => { const r = rollOn(t); return { roll: r.roll, text: r.row?.at(-1) || '' }; }); note('Two goals', st.goals.map(g => `${g.roll}. ${plain(g.text)}`).join(' ')); },
  hook() { const r = S.rollMix(get('tables', 'hook')); if (r) { st.mix = r; st.picks = {}; } },
  keep() { const c = S.mix(S.hooks(get('tables', 'hook')), st.mix.start); note(`A hook, from ${c[0].hook.name}`, c.map((s, i) => plain(s.line || s.hook.lines[st.picks[i]] || '')).join(' ')); say('In the diary.'); },
  undo() { takeBack(); return true; },
  async clear() { const f = await ask('Start a new diary?', '<p>All the lines and pilots kept on this device go away. This can’t be undone. What’s in a campaign’s log stays there.</p>', { yes: 'Throw it away', danger: true }); if (f) { const d = load(); save({ ...S.freshDiary(), camp: d.camp }); } },
};
async function click(e) {
  const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
  if (x.tab) { st.tab = x.tab; draw(); } else if (x.step) { const [k, n] = x.step.split(':'); st[k] = Math.min(9, Math.max(0, st[k] + Number(n))); keepText(); draw(); } else if (x.do) { keepText(); if (!(await DO[x.do]())) draw(); }
  else if (x.gone) { const d = load(); save({ ...d, pilots: d.pilots.filter(p => p.id !== x.gone) }); draw(); }
  else if (x.about) { const [id, def] = x.about.split(':'), p = load().pilots.find(y => y.id === id); if (!p) return; const y = S.pilotDice(get('tables', 'pilot-aggression'), p.roll, def === '1'); Object.assign(st, { tab: 'ask', q: def === '1' ? `Does ${p.name} flee?` : `Does ${p.name} attack?`, a: y.accuracy, d: y.difficulty, out: null }); draw(); site.view.querySelector('#so-q')?.focus(); }
}
const keepText = () => { const q = site.view.querySelector('#so-q'); if (q) st.q = q.value; };
function change(e) { const x = e.target; if (x.name === 'scene') st.scene = Number(x.value); else if (x.dataset.camp !== undefined) save({ ...load(), camp: x.value }); else if (x.dataset.start !== undefined) { st.mix = x.value === '' ? null : { start: Number(x.value) }; st.picks = {}; draw(); } else if (x.dataset.pick) { const [i, n] = x.dataset.pick.split(':').map(Number); st.picks[i] = n; draw(); } }
function submit(e) {
  const f = e.target, v = k => String(new FormData(f).get(k) || '').trim(); if (!f.dataset.form) return; e.preventDefault();
  if (f.dataset.form === 'ask') { st.q = v('q'); st.out = { ...S.question({ accuracy: st.a, difficulty: st.d }), scene: false }; note(st.q || 'A question', `${st.out.answer}. ${S.rollWords(st.out)}`); }
  if (f.dataset.form === 'note' && v('text')) { note(v('text'), ''); f.reset(); } if (f.dataset.form === 'goal' && v('text')) note('The mission', v('text'));
  if (f.dataset.form === 'pilot') { const d = load(), p = { id: newId(), name: v('name') || `Pilot ${d.pilots.length + 1}`, roll: rollDice('1d6').total }; save({ ...d, pilots: [...d.pilots, p] }); note(p.name, `Aggression ${p.roll}`, { pilot: p.id }); } draw();
}
export async function view(parts, params, s) {
  await sheet('solo.css'); if (!/^#\/ln\/solo(\/|\?|$)/.test(location.hash)) return; site = s; on = true; const x = LN.rules.find(r => r.src === 'mechrider') || LN.tables.find(r => r.src === 'mechrider');
  const el = page(site, { title: 'Solo', sky: 'solo', cls: 'so', lede: x ? `<p>No game master? Ask the dice. They answer what your GM would have, and you play on.</p><p>${sourceTag(x)}</p>` : '', body: x ? '<div class="so-main"></div>' : empty('You need the book Mech Rider for this, and it isn’t among yours.', '<p><a class="btn" href="#/ln">Back to the front</a></p>') });
  el.addEventListener('click', click); el.addEventListener('change', change); el.addEventListener('submit', submit); draw();
}
export function leave() { if (on) keepText(); on = false; }
