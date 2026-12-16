// The guided character builder: one page per step. Every click updates the character, saves it, and redraws
// the step from Rules.resolve(), so the page only ever shows choices that are really open.
import { esc } from './statblock.js';
import { spellCreature } from './spellblock.js';
import { ABIL, ABIL_NAME, MAX_LEVEL, STANDARD, COST, mod, signed, pointsSpent, cap, plainSums } from './rules.js';

// ---------------------------------------------------------------- shared bits
/** A little markdown: the rules text uses bold, italic, lists, headings and tables. Escaped first. */
export function md(t) {
  const inline = s => esc(s).replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(—])[*_]([^*_]+?)[*_](?=[\s).,;:!?—’']|$)/g, '$1<em>$2</em>');
  const out = []; let list = [], table = [];
  const flush = () => {
    if (list.length) out.push(`<ul>${list.map(l => `<li>${inline(l)}</li>`).join('')}</ul>`);
    if (table.length) { const rows = table.filter(r => !/^[\s|:—-]+$/.test(r)).map(r => r.replace(/^\s*\||\|\s*$/g, '').split('|').map(c => c.trim())); out.push(`<div class="scroll"><table${rows.every(r => r[0].length < 26) ? ' class="key"' : ''}>${rows.map((r, i) => `<tr>${r.map(c => (i ? `<td>${inline(c)}</td>` : `<th>${inline(c)}</th>`)).join('')}</tr>`).join('')}</table></div>`); }
    list = []; table = [];
  };
  for (const l of String(t || '').split('\n')) {
    if (/^\s*[-•*]\s+/.test(l) && !/^\s*\*\*/.test(l)) { if (table.length) flush(); list.push(l.replace(/^\s*[-•*]\s+/, '')); continue; }
    if (l.includes('|')) { if (list.length) flush(); table.push(l); continue; }
    flush();
    if (/^\s*#+\s/.test(l)) out.push(`<p><strong>${inline(l.replace(/^\s*#+\s*/, ''))}</strong></p>`);
    else if (l.trim()) out.push(`<p>${inline(l.trim())}</p>`);
  }
  flush();
  return out.join('');
}
export const shortTime = t => String(t || '').replace(/, which you take.*/, '');
export const spellLine = s => [shortTime(s.t), s.r, s.conc ? 'Concentration' : '', s.rit ? 'Ritual' : ''].filter(Boolean).join(' · ');
const fact = (k, v) => `<div><dt>${k}</dt><dd>${esc(v || '?')}</dd></div>`;
/** A spell's facts, text, and what a higher slot does, in that order everywhere. */
export const spellText = s => `<p class="sp-kind">${esc(s.l ? `Level ${s.l} ${s.s || ''}` : `${s.s || ''} cantrip`)}</p>
  <dl class="sp-facts">${fact('Casting time', s.t)}${fact('Range', s.r)}${fact('Duration', s.conc && !/concentration/i.test(s.d || '') ? `Concentration, ${String(s.d || '').replace(/^Up/, 'up')}` : s.d)}${fact('Components', `${s.comp || '?'}${s.mat ? ` (${s.mat})` : ''}`)}</dl>
  <div class="sp-text${/^[A-Z][a-z ]/.test(s.desc) && s.desc.split('\n')[0].length > 150 ? ' cap' : ''}">${md(s.desc)}</div>${s.up ? `<div class="sp-up">${md(`**${s.l ? 'With a higher slot' : 'At higher levels'}.** ${s.up}`)}</div>` : ''}${s.block ? spellCreature(s.block) : ''}${s.book ? `<p class="sp-book">${esc(s.book)}</p>` : ''}`;
export const sourceName = (R, x) => (x.src === 'mine' ? x.book || x.pack || 'My content' : R.data.sources[x.src]?.name || '');
const srcTag = (R, x) => (x.src && x.src !== 'srd' ? ` <span class="tag">${esc(sourceName(R, x))}</span>` : '');

// Hints are the advice: what's easy, what's a good start, how a thing works. Off, only the choices and facts stay.
const HINTS = 'worldbook.hints.v1';
export const hints = () => { try { return localStorage.getItem(HINTS) !== 'off'; } catch { return true; } };
export const setHints = on => { try { localStorage.setItem(HINTS, on ? 'on' : 'off'); } catch { /* it just won't be remembered */ } };

const ui = { open: {}, filter: {}, more: new Set() };      // what's unfolded, kept while you click around

// ---------------------------------------------------------------- the page
export function builderPage(ctx, step) {
  const { R, ch, view, setTitle, store } = ctx;
  let s = R.resolve(ch);
  if (!s.steps.some(([id]) => id === step)) step = 'class';
  setTitle(ch.name || 'New character');
  if (ui.id !== ch.id) Object.assign(ui, { id: ch.id, open: {}, filter: {}, more: new Set() });

  const draw = focus => {
    s = R.resolve(ch);
    const i = s.steps.findIndex(([id]) => id === step), left = id => s.problems.filter(p => p.step === id).length;
    const next = s.steps[i + 1], prev = s.steps[i - 1], here = s.problems.filter(p => p.step === step);
    const body = { class: classStep, background: backgroundStep, species: speciesStep, abilities: abilityStep, skills: plainStep, spells: spellStep, gear: gearStep, details: detailStep }[step](ctx, s);
    view.innerHTML = `<section class="page players builder${hints() ? '' : ' no-hints'}">
      <nav class="steps" aria-label="Steps">${s.steps.map(([id, n], k) => `<a href="#/players/c/${ch.id}/${id}" ${id === step ? 'aria-current="step"' : ''} class="${left(id) ? '' : 'done'}"><b>${left(id) ? k + 1 : '✓'}</b> ${n}</a>`).join('')}</nav>
      <div class="now"><strong>${esc(ch.name || 'New character')}</strong> <span>Level ${ch.level} ${esc([s.sp?.name, s.cls?.name].filter(Boolean).join(' '))}</span>${s.cls && ABIL.every(a => ch.scores.base[a]) ? `<span>HP ${s.hp}</span><span>AC ${s.ac.value}</span>` : ''}<a href="#/players/c/${ch.id}">See sheet</a><button class="linklike" data-do="hints" data-f="hints" aria-pressed="${hints()}">Hints: ${hints() ? 'on' : 'off'}</button></div>
      ${body}
      <div class="step-foot">
        ${here.length ? `<p class="todo" role="status">Still to do here: ${here.map(p => esc(p.msg)).join('; ')}.</p>` : '<p class="todo ok" role="status">This step is done.</p>'}
        <div class="pager">${prev ? `<a class="btn" href="#/players/c/${ch.id}/${prev[0]}">Back</a>` : '<a class="btn" href="#/players">Back</a>'}
          ${here.length && ready(step, s) ? '<button class="btn" data-do="fill">Fill in the rest for me</button>' : ''}
          ${next ? `<a class="btn primary" href="#/players/c/${ch.id}/${next[0]}">Next: ${next[1]}</a>` : `<a class="btn primary" href="#/players/c/${ch.id}">Finish and see the sheet</a>`}</div>
      </div></section>`;
    const root = view.firstElementChild;
    for (const inp of root.querySelectorAll('[data-filter]')) applyFilter(inp);
    if (focus) root.querySelector(`[data-f="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
    root.addEventListener('click', onClick); root.addEventListener('change', onChange); root.addEventListener('input', onInput); root.addEventListener('toggle', onToggle, true);
  };
  const save = focus => { store.put(ch); draw(focus); };

  function onToggle(e) { const k = e.target.dataset?.more; if (k) e.target.open ? ui.more.add(k) : ui.more.delete(k); }
  function onInput(e) { if (e.target.dataset.filter) { ui.filter[e.target.dataset.filter] = e.target.value; applyFilter(e.target); } }

  function onClick(e) {
    const b = e.target.closest('button[data-do]'); if (!b) return;
    const { do: act, v, key } = b.dataset, f = b.dataset.f;
    if (act === 'hints') { setHints(!hints()); return draw('hints'); }
    if (act === 'level') { ch.level = Number(v); return save(f); }
    if (act === 'set') {           // class, subclass, background, species, lineage, size
      if (ch[key] !== v) {
        ch[key] = v;
        if (key === 'cls') { ch.subclass = ''; ch.gear.cls = 0; delete ch.gear.worn; ch.picks = keep(ch.picks, k => /^(bg|human|elf|langs$|spAb)/.test(k)); if (ch.scores.method === 'array') ch.scores.base = {}; }
        if (key === 'background') ch.picks = keep(ch.picks, k => !/^bg/.test(k));
        if (key === 'species') { ch.lineage = ''; ch.size = ''; ch.picks = keep(ch.picks, k => !/^(human|elf|spAb)/.test(k)); }
      }
      ui.open[key] = false; save();
      return document.querySelector('.picked')?.scrollIntoView({ block: 'nearest' });
    }
    if (act === 'open') { ui.open[key] = !ui.open[key]; return draw(); }
    if (act === 'pick') {
      const c = s.choices.find(x => x.key === key); if (!c) return;
      if (b.getAttribute('aria-disabled') === 'true') return;
      if (c.picked.includes(v)) ch.picks[key] = c.picked.filter(x => x !== v);
      else if (c.n === 1) ch.picks[key] = [v];
      else if (c.picked.length < c.n) ch.picks[key] = [...c.picked, v];
      else { const m = b.closest('.choice').querySelector('.count'); m.textContent = `You’ve picked all ${c.n}. Untick one first.`; return; }
      return save(f);
    }
    if (act === 'fill') { R.autofill(ch, step); return save(); }
    if (act === 'method') { ch.scores = { ...ch.scores, method: v, base: v === 'buy' ? Object.fromEntries(ABIL.map(a => [a, 8])) : {} }; return save(f); }
    if (act === 'suggest') { R.suggestScores(ch); return save(f); }
    if (act === 'roll') {
      const d = () => 1 + Math.floor(Math.random() * 6);
      ch.scores.rolled = Array.from({ length: 6 }, () => { const r = [d(), d(), d(), d()].sort((a, b2) => b2 - a); return r[0] + r[1] + r[2]; }).sort((a, b2) => b2 - a);
      const order = s.cls ? ABIL.slice().sort((a, b2) => s.cls.array[ABIL.indexOf(b2)] - s.cls.array[ABIL.indexOf(a)]) : ABIL;
      ch.scores.base = Object.fromEntries(order.map((a, i) => [a, ch.scores.rolled[i]]));
      return save(f);
    }
    if (act === 'buy') { const a = key, n = (ch.scores.base[a] || 8) + Number(v), t = { ...ch.scores.base, [a]: n }; if (n >= 8 && n <= 15 && pointsSpent(t) <= 27) { ch.scores.base = t; save(f); } return; }
    if (act === 'hp') { ch.hp.mode = v; return save(f); }
    if (act === 'rollhp') { for (let n = 2; n <= ch.level; n++) if (!ch.hp.rolls[n]) ch.hp.rolls = { ...ch.hp.rolls, [n]: 1 + Math.floor(Math.random() * s.hd) }; return save(f); }
    if (act === 'kit') { ch.gear[key] = key === 'cls' ? Number(v) : v; delete ch.gear.worn; return save(f); }
    if (act === 'add' || act === 'found') {
      const root = b.closest('.card'), n = root.querySelector('[name=item]').value.trim(), q = Math.max(1, Math.min(999, Number(root.querySelector('[name=qty]').value) || 1));
      const it = R.data.gear.find(g => g.n.toLowerCase() === n.toLowerCase());
      if (!n || (act === 'add' && !it)) { root.querySelector('.status').textContent = n ? `“${n}” isn’t in the shop list. Use “Got it free” to add it anyway.` : 'Type what you want first.'; return; }
      const list = ch.gear[act === 'add' ? 'bought' : 'found'], name = it?.n || n.slice(0, 80), had = list.find(x => x[0] === name);
      if (had) had[1] += q; else list.push([name, q]);
      return save('item');
    }
    if (act === 'drop') { ch.gear[key].splice(Number(v), 1); return save(); }
  }
  function onChange(e) {
    const t = e.target, f = t.dataset.f;
    if (t.dataset.score) {
      const a = t.dataset.score, v = Number(t.value), base = { ...ch.scores.base }, pool = ch.scores.method === 'roll' ? ch.scores.rolled : STANDARD;
      const total = n => pool.filter(x => x === n).length, used = n => ABIL.filter(x => x !== a && base[x] === n).length;
      if (v && used(v) >= total(v)) { const other = ABIL.find(x => x !== a && base[x] === v); if (base[a]) base[other] = base[a]; else delete base[other]; }   // swap
      if (v) base[a] = v; else delete base[a];
      ch.scores.base = base; return save(f);
    }
    if (t.dataset.hproll) { ch.hp.rolls = { ...ch.hp.rolls, [t.dataset.hproll]: Math.round(Number(t.value)) || 0 }; return save(f); }
    if (t.name === 'worn') { ch.gear.worn = t.value; return save(f); }
    if (t.name === 'noShield') { ch.gear.noShield = !t.checked; return save(f); }
    if (t.dataset.detail) { ch.details[t.dataset.detail] = t.value; return store.put(ch); }
    if (t.dataset.adj) { ch.adj[t.dataset.adj] = Math.round(Number(t.value)) || 0; return save(f); }
    if (t.name === 'charname') { ch.name = t.value.trim().slice(0, 80); setTitle(ch.name || 'New character'); return save(); }
  }
  draw();
}
const keep = (o, f) => Object.fromEntries(Object.entries(o).filter(([k]) => f(k)));
const ready = (step, s) => ({ class: s.cls, background: s.bg, species: s.sp, abilities: s.cls, gear: false, details: false }[step] ?? s.cls);

function applyFilter(inp) {
  const q = inp.value.trim().toLowerCase(), box = inp.closest('[data-list]'); let n = 0;
  for (const el of box.querySelectorAll('[data-search]')) { const hit = !q || el.dataset.search.includes(q); el.hidden = !hit; n += hit; }
  for (const g of box.querySelectorAll('[data-group]')) g.hidden = ![...g.querySelectorAll('[data-search]')].some(x => !x.hidden);
  const none = box.querySelector('.none'); if (none) none.hidden = n > 0;
}
const filterBox = (id, label) => `<input type="search" class="filter" data-filter="${esc(id)}" value="${esc(ui.filter[id] || '')}" placeholder="${esc(label)}" aria-label="${esc(label)}">`;

// ---------------------------------------------------------------- choices
function choice(c) {
  const full = c.picked.length >= c.n && c.n > 1, btn = o => {
    const on = c.picked.includes(o.id), off = o.off && !on;
    return `data-do="pick" data-key="${esc(c.key)}" data-v="${esc(o.id)}" data-f="${esc(`${c.key}:${o.id}`)}" aria-pressed="${on}" ${off ? 'aria-disabled="true"' : ''} class="opt${on ? ' on' : ''}${off || (full && !on) ? ' off' : ''}"`;
  };
  const inner = o => `<span class="opt-n">${esc(o.name)}${o.own ? ' <span class="tag">you have one</span>' : o.good && !o.off ? ' <span class="tag good tip">good start</span>' : ''}</span>${o.off ? `<span class="opt-d">${esc(o.off)}</span>` : o.note ? `<span class="opt-d">${esc(o.note)}</span>` : ''}${o.tip ? `<span class="opt-d">${esc(o.tip)}</span>` : ''}`;
  const more = (o, html) => { const k = `${c.key}:${o.id}`; return `<details data-more="${esc(k)}" ${ui.more.has(k) ? 'open' : ''}><summary>Read it</summary>${html}</details>`; };
  let body;
  if (c.kind === 'spell') {
    const groups = [...new Set(c.options.map(o => o.level))].sort();
    body = `<div data-list>${c.options.length > 12 ? filterBox(c.key, 'Find a spell') : ''}${groups.map(l => `<div data-group><h4>${l ? `Level ${l}` : 'Cantrips'}</h4><div class="spells">${c.options.filter(o => o.level === l).map(o => `<div class="spell" data-search="${esc(`${o.name} ${o.spell.s || ''} ${o.spell.conc ? 'concentration' : ''} ${o.spell.rit ? 'ritual' : ''}`.toLowerCase())}"><button ${btn(o)}>${inner({ ...o, note: spellLine(o.spell) })}</button>${more(o, spellText(o.spell))}</div>`).join('')}</div></div>`).join('')}<p class="none" hidden>No spell matches that.</p></div>`;
  } else if (c.options.some(o => o.desc)) {
    body = `<div class="spells">${c.options.map(o => `<div class="spell"><button ${btn(o)}>${inner(o)}</button>${o.desc ? more(o, md(o.desc)) : ''}</div>`).join('')}</div>`;
  } else {
    body = `<div ${c.options.length > 20 ? 'data-list' : ''}>${c.options.length > 20 ? filterBox(c.key, 'Type to narrow the list') : ''}<div class="opts">${c.options.map(o => `<button ${btn(o)} data-search="${esc(o.name.toLowerCase())}">${inner(o)}</button>`).join('')}</div>${c.options.length > 20 ? '<p class="none" hidden>Nothing matches that.</p>' : ''}</div>`;
  }
  return `<fieldset class="choice card"><legend>${esc(c.label)}</legend><p class="count" role="status">${c.picked.length} of ${c.n} picked</p>${c.help ? `<p class="hint tip">${esc(c.help)}</p>` : ''}${body}</fieldset>`;
}
const choicesFor = (s, step) => s.choices.filter(c => c.step === step).map(choice).join('');

/** A list of big cards that folds down to the chosen one. */
function picker(key, current, label, items, cards, extra = '') {
  const open = ui.open[key] ?? !current, now = items.find(x => (x.slug ?? x.n) === current);
  return `${now ? `<div class="picked">${cards(now, true)}<button class="btn small" data-do="open" data-key="${key}">${open ? 'Keep this one' : `Change ${label}`}</button></div>` : ''}
    ${open || !now ? `<div data-list>${items.length > 12 ? filterBox(key, `Find a ${label}`) : ''}${extra}${items.length > 12 ? '<p class="none" hidden>Nothing matches that.</p>' : ''}</div>` : ''}`;
}
const card = (key, x, on, title, body, search = '') => `<article class="card big-card${on ? ' on' : ''}" ${on === 'top' ? '' : `data-search="${esc(`${x.name || x.n} ${search}`.toLowerCase())}"`}>
  <h3>${title}</h3>${body}${on === 'top' ? '' : `<button class="btn small${on ? ' primary' : ''}" data-do="set" data-key="${key}" data-v="${esc(x.slug ?? x.n)}" data-f="${esc(`set:${key}:${x.slug ?? x.n}`)}">${on ? 'Picked' : 'Pick'}</button>`}</article>`;

// ---------------------------------------------------------------- steps
function classStep({ R, ch }, s) {
  const ease = { 1: 'Easy to play', 2: 'Some choices', 3: 'Lots of choices' };
  const cls = (c, top) => card('cls', c, top ? 'top' : c.slug === ch.cls, `${esc(c.name)}${srcTag(R, c)}`, `<p class="tip">${esc(c.good)}</p><p class="hint"><span class="tip">${ease[c.hard]} · </span>d${c.hd} Hit Points · ${c.casting ? 'casts spells' : 'no spells of its own'}</p>
    ${top ? `<details data-more="cls" ${ui.more.has('cls') ? 'open' : ''}><summary>What you get up to level ${ch.level}</summary>${c.features.filter(f => f.l <= ch.level).map(f => `<h4>Level ${f.l}: ${esc(f.n)}</h4>${md(plainSums(f.d))}`).join('')}</details>` : ''}`);
  const subs = R.subclassesFor(ch.cls);
  const sub = (x, top) => card('subclass', x, top ? 'top' : x.slug === ch.subclass, `${esc(x.name)}${srcTag(R, x)}`, `${x.blurb ? `<p class="clip">${esc(x.blurb.replace(/[*_#]/g, '').split('\n')[0])}</p>` : ''}
    <p class="hint">${x.features.length ? `Level 3: ${x.features.filter(f => f.l === 3).map(f => esc(f.n)).join(', ')}` : 'No rules text added yet: look it up in your book.'}</p>
    ${x.features.length ? `<details data-more="sub:${esc(x.slug)}" ${ui.more.has(`sub:${x.slug}`) ? 'open' : ''}><summary>Read it</summary>${x.features.map(f => `<h4>Level ${f.l}: ${esc(f.n)}</h4>${md(plainSums(f.d))}`).join('')}${x.later?.length ? `<p class="hint">Later: ${x.later.map(([l, n]) => `${esc(n)} (${l})`).join(', ')}</p>` : ''}${x.old ? '<p class="hint">From a book for the 2014 rules. Everything it gives before level 3 comes at level 3 here. If it gives proficiencies or a choice of its own, note it in the last step.</p>' : ''}</details>` : ''}`, sourceName(R, x));
  return `<h1>Class and level</h1>
    <div class="levels" role="group" aria-label="Level"><span>Level</span>${Array.from({ length: MAX_LEVEL }, (_, i) => `<button class="chip${ch.level === i + 1 ? ' on' : ''}" data-do="level" data-v="${i + 1}" data-f="level${i + 1}" aria-pressed="${ch.level === i + 1}">${i + 1}</button>`).join('')}<span class="hint tip">New players start at 1. You can level up later.</span></div>
    <h2>Class</h2>${picker('cls', ch.cls, 'class', R.classes, cls, `<div class="cards">${R.classes.filter(c => c.slug !== ch.cls).map(c => cls(c)).join('')}</div>`)}
    ${s.cls && ch.level >= 3 ? `<h2>Subclass</h2>${picker('subclass', ch.subclass, 'subclass', subs, sub, `<div class="cards">${subs.filter(x => x.slug !== ch.subclass).map(x => sub(x)).join('')}</div>`)}` : s.cls ? '<p class="note">You pick a subclass at level 3.</p>' : ''}`;
}

function backgroundStep({ R, ch }, s) {
  const skills = b => [...b.skills, ...(b.choose || []).map(c => `${c.n} more to pick`)].join(', ');
  const bg = (b, top) => card('background', b, top ? 'top' : b.slug === ch.background, `${esc(b.name)}${srcTag(R, b)}`, `<p class="${top ? '' : 'clip'}">${esc((b.blurb || '').replace(/[*_#]/g, '').split('\n')[0])}</p>
    <p class="hint">Skills: ${esc(skills(b))}${b.tools ? ` · Tools: ${esc(b.tools)}` : ''}${b.feat ? ` · Feat: ${esc(R.feat.get(b.feat)?.name || '')}` : ''}</p>${top && b.feature ? `<details><summary>${esc(b.feature.n)}</summary>${md(b.feature.d)}</details>` : ''}`, `${b.skills.join(' ')} ${sourceName(R, b)}`);
  const list = (title, f, note = '') => { const l = R.backgrounds.filter(b => b.slug !== ch.background && f(b)); return l.length ? `<div data-group><h3>${title}</h3>${note}<div class="cards">${l.map(b => bg(b)).join('')}</div></div>` : ''; };
  return `<h1>Background</h1><p class="tip">What you did before adventuring. It gives two skills, a feat and some gear.</p>
    ${picker('background', ch.background, 'background', R.backgrounds, bg, list('Mine', b => b.src === 'mine') + list('Ready to go', b => b.src === 'srd') + list('More backgrounds', b => b.old, '<p class="hint">These come from older books, so you pick your own feat and ability boost.</p>'))}
    ${choicesFor(s, 'background')}`;
}

function speciesStep({ R, ch }, s) {
  const sp = (x, top) => card('species', x, top ? 'top' : x.slug === ch.species, `${esc(x.name)}${srcTag(R, x)}`, `<p class="tip">${esc(x.good)}</p><p class="hint">${x.sizes.join(' or ')} · Speed ${x.speed} feet${x.darkvision ? ` · Darkvision ${x.darkvision} feet` : ''}</p>${top ? `<details data-more="sp" ${ui.more.has('sp') ? 'open' : ''}><summary>Traits</summary>${x.traits.map(t => `<h4>${esc(t.n)}${t.l > 1 ? ` (level ${t.l})` : ''}</h4>${md(t.d)}`).join('')}</details>` : ''}`);
  const row = (key, label, opts) => `<fieldset class="choice card"><legend>${esc(label)}</legend><div class="opts">${opts.map(([v, n, note]) => `<button class="opt${(key === 'size' ? s.size : ch[key]) === v ? ' on' : ''}" data-do="set" data-key="${key}" data-v="${esc(v)}" data-f="${esc(`${key}:${v}`)}" aria-pressed="${(key === 'size' ? s.size : ch[key]) === v}"><span class="opt-n">${esc(n)}</span>${note ? `<span class="opt-d">${esc(note)}</span>` : ''}</button>`).join('')}</div></fieldset>`;
  return `<h1>Species</h1>${picker('species', ch.species, 'species', R.species, sp, `<div class="cards">${R.species.filter(x => x.slug !== ch.species).map(x => sp(x)).join('')}</div>`)}
    ${s.sp?.sizes.length > 1 ? row('size', 'Size', s.sp.sizes.map(x => [x, x])) : ''}${s.sp?.lineage ? row('lineage', s.sp.lineage.label, s.sp.lineage.options.map(o => [o.n, o.n, o.note])) : ''}
    ${choicesFor(s, 'species')}`;
}

function abilityStep({ ch }, s) {
  const { method, base, rolled } = ch.scores, pool = method === 'roll' ? rolled : STANDARD;
  const row = a => {
    const ctl = method === 'buy' ? `<button class="btn small" data-do="buy" data-key="${a}" data-v="-1" data-f="${a}-" aria-label="Lower ${ABIL_NAME[a]}">−</button> <b>${base[a]}</b> <button class="btn small" data-do="buy" data-key="${a}" data-v="1" data-f="${a}+" aria-label="Raise ${ABIL_NAME[a]}">+</button>`
      : `<select data-score="${a}" data-f="score${a}" aria-label="${ABIL_NAME[a]}"><option value="">–</option>${[...new Set(pool)].map(n => `<option ${base[a] === n ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    const key = s.cls?.primary.includes(a);
    return `<tr><th scope="row">${ABIL_NAME[a]}${key ? ' <span class="tag good tip">main</span>' : ''}</th><td>${ctl}</td><td>${base[a] ? `<b>${s.scores[a]}</b>` : '–'}</td><td>${base[a] ? signed(mod(s.scores[a])) : '–'}</td></tr>`;
  };
  const tab = (v, n) => `<button class="chip${method === v ? ' on' : ''}" data-do="method" data-v="${v}" data-f="m${v}" aria-pressed="${method === v}">${n}</button>`;
  return `<h1>Ability scores</h1><p class="tip">${s.cls ? `A ${s.cls.name.toLowerCase()} leans on ${s.cls.primary.map(a => ABIL_NAME[a]).join(s.cls.either ? ' or ' : ' and ')}. Constitution gives everyone more Hit Points.` : 'Pick a class first and we can suggest a good spread.'}</p>
    <div class="chips">${tab('array', 'Standard set')}${tab('buy', 'Buy with points')}${tab('roll', 'Roll dice')}${s.cls ? '<button class="btn small" data-do="suggest" data-f="suggest">Use the suggested spread</button>' : ''}</div>
    ${method === 'roll' ? `<p><button class="btn" data-do="roll" data-f="roll">${rolled.length ? 'Roll again' : 'Roll 4d6, drop the lowest, six times'}</button> ${rolled.length ? `You rolled ${rolled.join(', ')}.` : ''}</p>` : ''}
    ${method === 'buy' ? `<p>${27 - pointsSpent(base)} of 27 points left. Scores cost more above 13.</p>` : ''}
    ${method === 'roll' && !rolled.length ? '' : `<div class="scroll"><table class="scores"><thead><tr><th>Ability</th><th>Score</th><th>With boosts</th><th>Bonus</th></tr></thead><tbody>${ABIL.map(row).join('')}</tbody></table></div>`}
    ${s.bg ? '' : '<p class="note">Pick a background to get your ability boost.</p>'}${choicesFor(s, 'abilities')}
    ${ch.level > 1 && s.cls ? `<fieldset class="choice card"><legend>Hit Points from levels 2 to ${ch.level}</legend><div class="chips"><button class="chip${ch.hp.mode === 'average' ? ' on' : ''}" data-do="hp" data-v="average" data-f="hpa" aria-pressed="${ch.hp.mode === 'average'}">Take the average (${s.hd / 2 + 1} each)</button><button class="chip${ch.hp.mode === 'rolled' ? ' on' : ''}" data-do="hp" data-v="rolled" data-f="hpr" aria-pressed="${ch.hp.mode === 'rolled'}">Roll a d${s.hd}</button></div>
      ${ch.hp.mode === 'rolled' ? `<div class="row">${Array.from({ length: ch.level - 1 }, (_, i) => `<label>Level ${i + 2} <input type="number" min="1" max="${s.hd}" data-hproll="${i + 2}" data-f="hp${i + 2}" value="${ch.hp.rolls[i + 2] || ''}"></label>`).join('')}<button class="btn small" data-do="rollhp" data-f="rollhp">Roll the empty ones</button></div>` : ''}<p>Total: <b>${s.hp} Hit Points</b></p></fieldset>` : ''}`;
}

function plainStep(_, s) {
  return `<h1>Skills and features</h1>${s.cls ? `<p class="tip">Everything your class lets you choose at level ${s.level}, apart from spells.</p>${choicesFor(s, 'skills')}` : '<p class="note">Pick a class first.</p>'}`;
}

function spellStep(_, s) {
  const always = s.spells.filter(x => x.always || (x.l === 0 && !s.choices.some(c => c.picked.includes(x.n))));
  return `<h1>Spells</h1>${s.casting ? `<p>You cast with ${ABIL_NAME[s.castAb]}: spell attack ${signed(s.casting.atk)}, save DC ${s.casting.dc}. ${slotText(s)}</p>` : ''}
    ${always.length ? `<div class="card"><h2>You always have</h2><p>${always.map(x => `<b>${esc(x.n)}</b> <span class="hint">(${esc(x.why)})</span>`).join(', ')}</p></div>` : ''}${choicesFor(s, 'spells')}`;
}
export function slotText(s) {
  const on = s.slots.map((n, i) => [n, i + 1]).filter(([n]) => n);
  if (!on.length) return '';
  return s.pact ? `${cap(`${on[0][0]} spell slot${on[0][0] > 1 ? 's' : ''}`)} of level ${on[0][1]}, back after a Short or Long Rest.` : `Spell slots per Long Rest: ${on.map(([n, l]) => `${n} of level ${l}`).join(', ')}.`;
}

const money = n => `${n} GP`;
function gearStep({ R, ch }, s) {
  const kit = g => [...g.items.map(([n, q]) => (q > 1 ? `${q} ${n}` : n)), money(g.gp)].join(', ');
  const opt = (key, v, on, label, text) => `<button class="opt${on ? ' on' : ''}" data-do="kit" data-key="${key}" data-v="${v}" data-f="kit${key}${v}" aria-pressed="${on}"><span class="opt-n">${label}</span><span class="opt-d">${esc(text)}</span></button>`;
  const own = key => ch.gear[key].map(([n, q], i) => `<li>${q > 1 ? `${q} × ` : ''}${esc(n)}${key === 'bought' ? ` <span class="hint">${money(Math.round((R.item.get(n)?.gp || 0) * q * 100) / 100)}</span>` : ''} <button class="linklike" data-do="drop" data-key="${key}" data-v="${i}" aria-label="Remove ${esc(n)}">Remove</button></li>`).join('');
  return `<h1>Equipment</h1>
    ${s.cls ? `<fieldset class="choice card"><legend>From your class</legend><div class="opts wide">${s.cls.gear.map((g, i) => opt('cls', i, ch.gear.cls === i, g.items.length ? `Kit ${'ABC'[i]}` : 'Just the gold', kit(g))).join('')}</div></fieldset>` : ''}
    ${s.bg ? `<fieldset class="choice card"><legend>From your background</legend><div class="opts wide">${opt('bg', 'A', ch.gear.bg !== 'G', 'The kit', s.bg.gear?.text ? s.bg.gear.text : kit({ items: s.bg.gear?.items || [], gp: s.bg.gear?.gp || 0 }))}${opt('bg', 'G', ch.gear.bg === 'G', 'Just the gold', '50 GP')}</div></fieldset>` : ''}
    <div class="card"><h2>Buy more</h2><p>You have <b>${money(s.gp)}</b>.</p>
      <div class="row"><label>Item <input name="item" list="shop" data-f="item" autocomplete="off"></label><label>How many <input name="qty" type="number" min="1" max="999" value="1"></label><button class="btn" data-do="add">Buy</button><button class="btn" data-do="found">Got it free</button></div>
      <datalist id="shop">${R.data.gear.map(g => `<option value="${esc(g.n)}">${money(g.gp)}</option>`).join('')}</datalist><p class="status" role="status"></p>
      ${ch.gear.bought.length ? `<h3>Bought</h3><ul>${own('bought')}</ul>` : ''}${ch.gear.found.length ? `<h3>Found or given</h3><ul>${own('found')}</ul>` : ''}</div>
    <div class="card"><h2>Armour Class ${s.ac.value}</h2><p>${esc(s.ac.name)}: ${esc(s.ac.how)}.${s.ac.notes.length ? ` ${esc(s.ac.notes.join('. '))}.` : ''}</p>
      <div class="row">${s.ac.options.length > 1 ? `<label>Wearing <select name="worn" data-f="worn"><option value="">Best I have</option>${s.ac.options.map(o => `<option ${ch.gear.worn === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>` : ''}${s.ac.hasShield ? `<label class="tick"><input type="checkbox" name="noShield" data-f="shield" ${ch.gear.noShield ? '' : 'checked'}> Use the shield</label>` : ''}</div>
      ${s.ac.untrained.length ? `<p class="note">You aren’t trained to wear: ${esc(s.ac.untrained.join(', '))}.</p>` : ''}${s.ac.slow ? '<p class="note">This armour is too heavy for your Strength, so you’re 10 feet slower.</p>' : ''}</div>`;
}

const DETAILS = [['pronouns', 'Pronouns'], ['alignment', 'Alignment'], ['age', 'Age'], ['player', 'Player']];
const LONG = [['looks', 'What they look like'], ['personality', 'Personality'], ['ideal', 'What they believe in, and who matters to them'], ['flaw', 'What gets them into trouble'], ['story', 'Backstory'], ['notes', 'Notes for the sheet']];
function detailStep({ ch }) {
  const d = ch.details;
  return `<h1>Name and details</h1><p class="tip">Only the name is needed. Fill in the rest whenever you like.</p>
    <div class="card"><label class="wide">Name <input name="charname" maxlength="80" value="${esc(ch.name)}" data-f="name"></label>
      <div class="row">${DETAILS.map(([k, n]) => `<label>${n} <input data-detail="${k}" maxlength="80" value="${esc(d[k] || '')}"></label>`).join('')}</div>
      ${LONG.map(([k, n]) => `<label class="wide">${n}<textarea data-detail="${k}" rows="${k === 'story' ? 5 : 2}">${esc(d[k] || '')}</textarea></label>`).join('')}</div>
    <div class="card"><h2>Adjust the numbers</h2><p class="hint">For magic items, or a subclass from an older book that changes something the sheet doesn’t work out. These are added on top.</p>
      <div class="row">${[['hp', 'Hit Points'], ['ac', 'Armour Class'], ['init', 'Initiative'], ['speed', 'Speed']].map(([k, n]) => `<label>${n} <input type="number" min="-99" max="99" data-adj="${k}" data-f="adj${k}" value="${ch.adj[k] || 0}"></label>`).join('')}</div></div>`;
}
