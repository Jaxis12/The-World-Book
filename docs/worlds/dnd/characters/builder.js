// The guided character builder: one page per step. Every click updates the character, saves it, and redraws
// the step from Rules.resolve(), so the page only ever shows choices that are really open.
import { esc } from '../../../js/shared/text.js';
import { spellCreature } from '../spells/spellblock.js';
import { ABIL, ABIL_NAME, MAX_LEVEL, STANDARD, COST, mod, signed, pointsSpent, cap, plainSums, needsText, fitMulti, FEAT_TYPES } from './rules.js';
import { treeChart, pageButton } from './trees.js';
import { kins, kinOf, KIN_ABOUT, KIND_ABOUT } from './kins.js';
import { chooser, chooserEvent, chooserFor, canTake, star, refOf } from './choose.js';
import { marked } from '../../../js/shared/marks.js';
import { signedIn } from './players.js';
import { coins } from '../items/coins.js';
import { madeNamed } from '../items/made.js';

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
  const { R, ch, view, setTitle, store } = ctx; chooserFor(ch.id);
  let s = R.resolve(ch);
  if (!s.steps.some(([id]) => id === step)) step = 'class';
  setTitle(ch.name || 'New character');
  if (ui.id !== ch.id) Object.assign(ui, { id: ch.id, open: {}, filter: {}, more: new Set() });
  for (const k of Object.keys(ui.open)) if (k.startsWith('list:')) delete ui.open[k];

  const draw = focus => {
    s = R.resolve(ch);
    const i = s.steps.findIndex(([id]) => id === step), left = id => s.problems.filter(p => p.step === id).length;
    const next = s.steps[i + 1], prev = s.steps[i - 1], here = s.problems.filter(p => p.step === step);
    const body = STEPS[step](ctx, s);
    view.innerHTML = `<section class="page players builder${hints() ? '' : ' no-hints'}">
      <nav class="steps" aria-label="Steps">${s.steps.map(([id, n], k) => `<a href="#/players/c/${ch.id}/${id}" ${id === step ? 'aria-current="step"' : ''} class="${left(id) ? '' : 'done'}"><b>${left(id) ? k + 1 : '✓'}</b> ${n}</a>`).join('')}</nav>
      <div class="now"><strong>${esc(ch.name || 'New character')}</strong> <span>Level ${ch.level} ${esc([s.sp?.name, s.classLine].filter(Boolean).join(' '))}</span>${s.cls && ABIL.every(a => ch.scores.base[a]) ? `<span>HP ${s.hp}</span><span>AC ${s.ac.value}</span>` : ''}<a href="#/players/c/${ch.id}">See sheet</a><button class="linklike" data-do="hints" data-f="hints" aria-pressed="${hints()}">Hints: ${hints() ? 'on' : 'off'}</button></div>
      ${body}
      <div class="step-foot">
        ${here.length ? `<p class="todo" role="status">Still to do here: ${here.map(p => esc(p.msg)).join('; ')}.</p>` : '<p class="todo ok" role="status">This step is done.</p>'}
        <div class="pager">${prev ? `<a class="btn" href="#/players/c/${ch.id}/${prev[0]}">Back</a>` : '<a class="btn" href="#/players">Back</a>'}
          ${here.length && ready(step, s) ? '<button class="btn" data-do="fill">Fill in the rest for me</button>' : ''}
          ${next ? `<a class="btn primary" href="#/players/c/${ch.id}/${next[0]}">Next: ${next[1]}</a>` : `<a class="btn primary" href="#/players/c/${ch.id}">Finish and see the sheet</a>`}</div>
      </div></section>`;
    const root = view.firstElementChild;
    for (const inp of root.querySelectorAll('[data-filter]')) applyFilter(inp);
    for (const d of root.querySelectorAll('details[data-feat][open]')) fillFeat(R, d);
    if (focus) root.querySelector(`[data-f="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
    root.addEventListener('click', onClick); root.addEventListener('change', onChange); root.addEventListener('input', onInput); root.addEventListener('toggle', onToggle, true);
  };
  const save = focus => { store.put(ch); draw(focus); }, root = () => view.firstElementChild;

  function onToggle(e) { if (chooserEvent(e, draw)) return; const k = e.target.dataset?.more; if (k) e.target.open ? ui.more.add(k) : ui.more.delete(k); if (e.target.dataset?.feat && e.target.open) fillFeat(R, e.target); }
  function onInput(e) { if (chooserEvent(e, draw)) return; if (e.target.dataset.filter) { ui.filter[e.target.dataset.filter] = e.target.value; applyFilter(e.target); } }

  function onClick(e) {
    if (chooserEvent(e, draw)) return;
    const b = e.target.closest('button[data-do]'); if (!b) return;
    const { do: act, v, key } = b.dataset, f = b.dataset.f;
    if (act === 'hints') { setHints(!hints()); return draw('hints'); }
    if (act === 'kin') { ui.fam = ui.fam === v ? '' : v; return draw(f); }
    if (act === 'level') { ch.level = Number(v); ch.multi = fitMulti(ch.level, ch.cls, ch.multi); return save(f); }
    if (act === 'multi') {           // levels in another class: v is the new number, 0 takes it away
      const had = ch.multi.find(m => m.cls === key), n = Number(v);
      if (!n) { ch.multi = ch.multi.filter(m => m.cls !== key); ch.picks = keep(ch.picks, k => !k.startsWith(`${key}:`)); } else if (had) had.level = n; else ch.multi.push({ cls: key, level: n, subclass: '' });
      ch.multi = fitMulti(ch.level, ch.cls, ch.multi); return save(f);
    }
    if (act === 'want') { root().querySelector('[name=item]').value = v; return root().querySelector('[data-do=add]').click(); }
    if (act === 'set' && key.startsWith('subclass:')) { const m = ch.multi.find(x => x.cls === key.slice(9)); if (m) m.subclass = v; ui.open[key] = false; return save(); }
    if (act === 'set') {           // class, subclass, background, species, lineage, size
      if (ch[key] !== v) {
        ch[key] = v;
        if (key === 'cls') { ch.subclass = ''; ch.gear.cls = 0; delete ch.gear.worn; ch.multi = ch.multi.filter(m => m.cls !== v); ch.picks = keep(ch.picks, k => /^(bg|human|elf|langs$|spAb)/.test(k) || (k.includes(':') && !k.startsWith(`${v}:`))); if (ch.scores.method === 'array') ch.scores.base = {}; }
        if (key === 'background') ch.picks = keep(ch.picks, k => !/^bg/.test(k));
        if (key === 'species') { ch.lineage = ''; ch.size = ''; ch.picks = keep(ch.picks, k => !/^(human|elf|spAb)/.test(k)); }
      }
      ui.open[key] = false; save();
      return document.querySelector('.picked')?.scrollIntoView({ block: 'nearest' });
    }
    if (act === 'open') { ui.open[key] = 'now' in b.dataset ? !b.dataset.now : !ui.open[key]; return draw(f); }
    if (act === 'pick') {
      const c = s.choices.find(x => x.key === key); if (!c) return;
      if (b.getAttribute('aria-disabled') === 'true') return; if (b.closest('.chooser, [data-list]')) ui.open[`list:${key}`] = true;
      if (c.picked.includes(v)) ch.picks[key] = c.picked.filter(x => x !== v);
      else if (c.n === 1) { ch.picks[key] = [v]; if (c.kind === 'feat') ui.open[`feat:${key}`] = false; }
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
    if (act === 'rollhp') { for (const [k, hd] of hpDice(s)) if (!ch.hp.rolls[k]) ch.hp.rolls = { ...ch.hp.rolls, [k]: 1 + Math.floor(Math.random() * hd) }; return save(f); }
    if (act === 'kit') { ch.gear[key] = key === 'cls' ? Number(v) : v; delete ch.gear.worn; return save(f); }
    if (act === 'add' || act === 'found') {
      const root = b.closest('.card'), n = root.querySelector('[name=item]').value.trim(), q = Math.max(1, Math.min(999, Number(root.querySelector('[name=qty]').value) || 1));
      const it = R.gear.find(g => g.n.toLowerCase() === n.toLowerCase());
      if (!it && !R.item.has(n) && madeNamed(n)) { root.querySelector('.status').textContent = `${n} is something a player or the DM made. It comes from your DM: look it up under Items and press “Ask the DM for it”.`; return; }
      if (!n || (act === 'add' && !it)) { root.querySelector('.status').textContent = n ? `“${n}” isn’t in the shop list. Use “Got it free” to add it anyway.` : 'Type what you want first.'; return; }
      const list = ch.gear[act === 'add' ? 'bought' : 'found'], name = it?.n || n.slice(0, 80), had = list.find(x => x[0] === name);
      if (had) had[1] += q; else list.push([name, q]);
      return save('item');
    }
    if (act === 'drop') { ch.gear[key].splice(Number(v), 1); return save(); }
  }
  function onChange(e) {
    if (chooserEvent(e, draw)) return;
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
/** Every level that rolls Hit Points: [what the roll is saved under, the die, what to call it]. The very first level doesn't roll. */
const hpDice = s => s.tracks.flatMap(t => (t.cls ? Array.from({ length: t.level }, (_, i) => i + 1).filter(n => t.pre || n > 1).map(n => [`${t.pre}${n}`, t.hd, s.tracks.length > 1 ? `${t.cls.name} ${n}` : `Level ${n}`]) : []));
const ready = (step, s) => ({ class: s.cls, background: s.bg, species: s.sp, abilities: s.cls, gear: false, details: false }[step] ?? s.cls);

function applyFilter(inp) {
  const q = inp.value.trim().toLowerCase(), box = inp.closest('[data-list]'), words = q.split(/\s+/); let n = 0;
  for (const el of box.querySelectorAll('[data-search]')) { const hit = words.every(w => el.dataset.search.includes(w)); el.hidden = !hit; n += hit; }
  for (const g of box.querySelectorAll('[data-group]')) g.hidden = ![...g.querySelectorAll('[data-search]')].some(x => !x.hidden);
  const none = box.querySelector('.none'); if (none) none.hidden = n > 0;
}
const filterBox = (id, label) => `<input type="search" class="filter" data-filter="${esc(id)}" value="${esc(ui.filter[id] || '')}" placeholder="${esc(label)}" aria-label="${esc(label)}">`;

// ---------------------------------------------------------------- feats
/** What a feat needs, in words, from the feat itself. */
export function featNeeds(R, f) {
  const name = c => R.cls.get(c)?.name || cap(c), c = f.clsNeed;
  return [f.first ? `first class ${f.first.map(name).join(' or ')}` : '', c ? `level ${c.lv} in ${c.list.map(name).join(c.all ? ' and ' : ' or ')}` : '', f.min ? `level ${f.min}` : '', f.caster ? `${f.caster} levels in classes that cast spells` : '',
    f.needs?.length ? `${f.needs.map(a => ABIL_NAME[a]).join(' or ')} 13` : '', f.needsCast ? 'spells' : '', f.needsArmor ? `training with ${f.needsArmor === 'shield' ? 'shields' : `${f.needsArmor} armour`}` : '', f.feats?.length ? `the feat ${f.feats.join(' and ')}` : '', f.also || ''].filter(Boolean).join('; ');
}
const raises = b => (b || []).map(x => `+${x.by} ${x.of.length === 6 ? 'to any ability' : x.of.map(a => ABIL_NAME[a]).join(' or ')} (up to ${x.top})`).join(', ');
/** All of a feat: needs, boosts, text, its levels or its tree, and its page in the book. got: tree choices already taken. */
export function featText(R, f, got = []) {
  const needs = featNeeds(R, f), up = f.plus?.length ? `+1 ${f.plus.length === 6 ? 'to any ability' : f.plus.map(a => ABIL_NAME[a]).join(' or ')}` : raises(f.bump), part = (h, x) => `<h4>${esc(h)}</h4>${x.bump ? `<p class="hint">${esc(raises(x.bump))}</p>` : ''}${md(plainSums(x.d))}`;
  return `${needs ? `<p class="hint"><b>Needs:</b> ${esc(needs)}</p>` : ''}${up ? `<p class="hint"><b>Boost:</b> ${esc(up)}</p>` : ''}${md(plainSums(f.d))}
    ${f.stages ? f.stages.map((x, i) => part(`Level ${i + 1}`, x)).join('') : ''}${f.tree ? `<p class="hint">Start at the top. Every feat you get after this one is the next step in the tree.</p>${treeChart(f, { got })}${f.tree.map(x => part(`${x.n}${x.start ? '' : ` (after ${x.from.join(' or ')})`}`, x)).join('')}` : ''}
    <p class="hint">${esc([f.src === 'mine' ? f.book || f.pack : f.src === 'srd' ? 'SRD 5.2' : '', f.by ? `made by ${f.by}` : ''].filter(Boolean).join(', '))} ${pageButton(R, f)}</p>${(R.olderOf?.('feats', f) || []).filter(o => o !== f).map(o => `<details class="older"><summary>Older version: ${esc(o.name)}</summary>${featText(R, o)}</details>`).join('')}`;
}
const fillFeat = (R, d) => { if (d.querySelector('.feat-t')) return; const f = R.feat.get(d.dataset.feat); if (f) d.insertAdjacentHTML('beforeend', `<div class="feat-t">${featText(R, f)}</div>`); };

function featChoice(R, s, c) {
  const now = c.options.find(o => c.picked.includes(o.id)), k = `feat:${c.key}`, first = s.choices.find(x => x.kind === 'feat' && !x.optional && !x.picked.length), open = ui.open[k] ?? (!now && first === c);
  const later = o => (o.off && s.featCan(o.feat).later) || '';
  const row = o => { const on = c.picked.includes(o.id), off = o.off && !on, m = `${c.key}:${o.id}`, needs = featNeeds(R, o.feat);
    return `<div class="spell">${star('feat', o.feat.name)}<button data-do="pick" data-key="${esc(c.key)}" data-v="${esc(o.id)}" data-f="${esc(m)}" aria-pressed="${on}" ${off ? 'aria-disabled="true"' : ''} class="opt${on ? ' on' : ''}${off ? ' off' : ''}"><span class="opt-n">${esc(o.name)}</span><span class="opt-d">${esc([FEAT_TYPES[o.feat.type], needs].filter(Boolean).join(' · '))}</span>${on ? '' : canTake({ off: o.off, later: later(o) })}</button>
      <details data-more="${esc(m)}" data-feat="${esc(o.id)}" ${ui.more.has(m) ? 'open' : ''}><summary>Read it</summary></details></div>`; };
  return `<fieldset class="choice card"><legend>${esc(c.label)}</legend>${now ? `<div class="spells">${row(now)}</div>` : `<p class="count" role="status">${c.optional ? 'Nothing swapped' : 'Not picked yet'}</p>`}${c.help ? `<p class="hint tip">${esc(c.help)}</p>` : ''}
    ${open ? chooser(k, 'feat', c.options.filter(o => o !== now).map(o => ({ o: o.feat, n: o.name, off: o.off, later: later(o), opt: o })), r => row(r.opt), { R, bookOf: x => bookOf(R, x) }, 'spells') : ''}
    <button class="btn small" data-do="open" data-key="${esc(k)}" data-now="${open ? 1 : ''}">${open ? 'Close the list' : now ? 'Change feat' : 'See the feats'}</button></fieldset>`;
}

// ---------------------------------------------------------------- choices
function choice(R, s, c) {
  const full = c.picked.length >= c.n && c.n > 1, btn = o => {
    const on = c.picked.includes(o.id), off = o.off && !on;
    return `data-do="pick" data-key="${esc(c.key)}" data-v="${esc(o.id)}" data-f="${esc(`${c.key}:${o.id}`)}" aria-pressed="${on}" ${off ? 'aria-disabled="true"' : ''} class="opt${on ? ' on' : ''}${off || (full && !on) ? ' off' : ''}"`;
  };
  const inner = o => `<span class="opt-n">${esc(o.name)}${o.own ? ' <span class="tag">you have one</span>' : o.good && !o.off ? ' <span class="tag good tip">good start</span>' : ''}</span>${o.off ? `<span class="opt-d">${esc(o.off)}</span>` : o.note ? `<span class="opt-d">${esc(o.note)}</span>` : ''}${o.tip ? `<span class="opt-d">${esc(o.tip)}</span>` : ''}`;
  const more = (o, html) => { const k = `${c.key}:${o.id}`; return `<details data-more="${esc(k)}" ${ui.more.has(k) ? 'open' : ''}><summary>Read it</summary>${html}</details>`; };
  let body = '';
  // A long list folds down to what's picked: the first one that isn't done is open, and one that's being used stays open.
  const listed = c.options.length > 12 && (c.kind === 'spell' || c.options.some(o => o.desc)), long = x => x.kind !== 'feat' && x.step === c.step && x.options.length > 12 && x.picked.length < x.n && (x.kind === 'spell' || x.options.some(o => o.desc)), k = `list:${c.key}`, open = !listed || (ui.open[k] ?? s.choices.find(long) === c), mine = listed ? `<p class="ch-picked"><b>Picked:</b> ${c.options.filter(o => c.picked.includes(o.id)).map(o => `<button class="chip on" data-do="pick" data-key="${esc(c.key)}" data-v="${esc(o.id)}" data-f="${esc(`x:${c.key}:${o.id}`)}" aria-label="Take ${esc(o.name)} off">${esc(o.name)} ×</button>`).join(' ') || '<span class="hint">nothing yet</span>'}</p>` : '';
  if (!open) body = mine; else if (c.kind === 'spell') {
    const row = (o, again) => `<div class="spell">${again ? '' : star('spell', o.name)}<button ${btn(o)}>${inner({ ...o, note: spellLine(o.spell) })}</button>${more(o, spellText(o.spell))}</div>`;
    body = listed ? mine + chooser(`choice:${c.key}`, 'spell', c.options.map(o => ({ o: o.spell, n: o.name, off: c.picked.includes(o.id) ? '' : o.off, good: o.good, opt: o })), (r, again) => row(r.opt, again), { R }, 'spells')
      : [...new Set(c.options.map(o => o.level))].sort().map(l => `<h4>${l ? `Level ${l}` : 'Cantrips'}</h4><div class="spells">${c.options.filter(o => o.level === l).map(o => row(o)).join('')}</div>`).join('');
  } else if (c.options.some(o => o.desc)) {
    body = `${mine}<div ${listed ? 'data-list' : ''}>${listed ? filterBox(c.key, 'Search by name or what it does') : ''}<div class="spells">${c.options.map(o => `<div class="spell" data-search="${esc(`${o.name} ${o.desc || ''}`.toLowerCase())}"><button ${btn(o)}>${inner(o)}</button>${o.desc ? more(o, md(o.desc)) : ''}</div>`).join('')}</div>${listed ? '<p class="none" hidden>Nothing matches that.</p>' : ''}</div>`;
  } else {
    body = `<div ${c.options.length > 20 ? 'data-list' : ''}>${c.options.length > 20 ? filterBox(c.key, 'Type to narrow the list') : ''}<div class="opts">${c.options.map(o => `<button ${btn(o)} data-search="${esc(o.name.toLowerCase())}">${inner(o)}</button>`).join('')}</div>${c.options.length > 20 ? '<p class="none" hidden>Nothing matches that.</p>' : ''}</div>`;
  }
  const tree = c.tree ? treeChart(c.tree, { got: [...c.got, ...c.options.filter(o => c.picked.includes(o.id)).map(o => o.name)], open: c.options.filter(o => !o.off).map(o => o.name), pick: n => `data-do="pick" data-key="${esc(c.key)}" data-v="${esc(c.options.find(o => o.name === n).id)}"` }) : '';
  return `<fieldset class="choice card"><legend>${esc(c.label)}</legend><p class="count" role="status">${c.picked.length} of ${c.n} picked</p>${c.help ? `<p class="hint tip">${esc(c.help)}</p>` : ''}${tree}${body}
    ${listed ? `<button class="btn small" data-do="open" data-key="${esc(k)}" data-now="${open ? 1 : ''}" data-f="${esc(k)}">${open ? 'Close the list' : c.picked.length < c.n ? 'Choose' : 'Change'}</button>` : ''}</fieldset>`;
}
const choicesFor = (R, s, step) => s.choices.filter(c => c.step === step).map(c => (c.kind === 'feat' ? featChoice(R, s, c) : choice(R, s, c))).join('');

/** A list of big cards that folds down to the chosen one. kind: which menu it gets (choose.js). */
function picker(key, kind, current, label, items, cards, info) {
  const open = ui.open[key] ?? !current, now = items.find(x => (x.slug ?? x.n) === current), rest = items.filter(x => x !== now);
  return `${now ? `<div class="picked">${cards(now, true)}<button class="btn small" data-do="open" data-key="${key}">${open ? 'Keep this one' : `Change ${label}`}</button></div>` : ''}
    ${open || !now ? chooser(key, kind, rest.map(o => ({ o, n: o.name })), (r, again) => cards(r.o, false, again), { ...info, bookOf: x => bookOf(info.R, x) }) : ''}`;
}
/** The species as categories of peoples (kins.js), like the creature list: open a people to see its kinds (Hill, Mountain...) and pick one. */
function kinPicker(R, ch, cards) {
  const key = 'species', open = ui.open[key] ?? !ch.species, now = R.sp.get(ch.species), C = kins(R.shown(R.species)), mine = now ? kinOf(now) : '', fam = ui.fam ?? mine;
  const short = (p, x) => x.name.replace(/\s*\((2014|2024)\)$/, '').replace(new RegExp(`\\s*${p.name}$`, 'i'), ''), tile = p => { const on = p.name === fam, kinds = [...new Set(p.list.map(x => short(p, x)).filter(Boolean))]; return `<button type="button" class="kin${on ? ' on' : ''}${p.name === mine ? ' mine' : ''}" data-do="kin" data-v="${esc(p.name)}" data-f="${esc(`kin:${p.name}`)}" aria-expanded="${on}"><b>${esc(p.name)}</b>${p.list.length > 1 ? `<small>${kinds.length ? esc(kinds.join(' · ')) : `${p.list.length} versions`}</small>` : ''}</button>`; };
  const about = p => { const A = KIN_ABOUT[p.name], kinds = p.list.map(x => x.name.replace(/\s*\((2014|2024)\)$/, '')).filter((n, i, l) => KIND_ABOUT[n] && l.indexOf(n) === i); return A || kinds.length ? `<div class="kin-about"><h3>${esc(p.name)}</h3>${A ? `<p>${esc(A[0])}</p><p><b>What they look like:</b> ${esc(A[1])}</p>` : ''}${kinds.length ? `<ul>${kinds.map(n => `<li><b>${esc(n)}:</b> ${esc(KIND_ABOUT[n])}</li>`).join('')}</ul>` : ''}</div>` : ''; };
  const kindsOf = p => `<div class="kin-open" role="region" aria-label="${esc(p.name)}">${about(p)}<div class="cards">${p.list.map(x => cards(x, false)).join('')}</div></div>`;
  return `${now ? `<div class="picked">${cards(now, true)}<button class="btn small" data-do="open" data-key="${key}">${open ? 'Keep this one' : 'Change species'}</button></div>` : ''}
    ${open || !now ? C.map(c => `<section class="kins" data-group="${esc(c.title)}"><h4 class="ch-g">${esc(c.title)} <small>${c.peoples.length}</small></h4>${c.hint ? `<p class="hint">${esc(c.hint)}</p>` : ''}<div class="kin-row">${c.peoples.map(tile).join('')}</div>${c.peoples.filter(p => p.name === fam).map(kindsOf).join('')}</section>`).join('') : ''}`;
}
/** Where something is from, in words. */
export const STEPS = { class: classStep, background: backgroundStep, species: speciesStep, abilities: abilityStep, skills: plainStep, spells: spellStep, gear: gearStep, details: detailStep };
export const bookOf = (R, x) => (x.src && x.src !== 'srd' ? sourceName(R, x) : x.book || 'Basic rules');
const card = (key, kind, x, on, title, body, again = false) => `<article class="card big-card${on ? ' on' : ''}">
  <h3>${title}${again ? '' : star(kind, x.name)}</h3>${body}${on === 'top' ? '' : `<button class="btn small${on ? ' primary' : ''}" data-do="set" data-key="${key}" data-v="${esc(x.slug ?? x.n)}" data-f="${esc(`set:${key}:${x.slug ?? x.n}`)}">${on ? 'Picked' : 'Pick'}</button>`}</article>`;

// ---------------------------------------------------------------- steps
function classStep({ R, ch, limit }, s) {
  const ease = { 1: 'Easy to play', 2: 'Some choices', 3: 'Lots of choices' };
  const lvOf = c => s.tracks.find(t => t.cls === c)?.level || ch.level, many = s.tracks.length > 1;
  const cls = (c, top, again) => card('cls', 'class', c, top ? 'top' : c.slug === ch.cls, `${esc(c.name)}${srcTag(R, c)}`, `<p class="tip">${esc(c.good)}</p><p class="hint"><span class="tip">${ease[c.hard]} · </span>d${c.hd} Hit Points · ${c.casting ? 'casts spells' : 'no spells of its own'}</p>
    ${top ? `<details data-more="cls" ${ui.more.has('cls') ? 'open' : ''}><summary>What you get up to level ${lvOf(c)}</summary>${c.features.filter(f => f.l <= lvOf(c)).map(f => `<h4>Level ${f.l}: ${esc(f.n)}</h4>${md(plainSums(f.d))}`).join('')}</details>` : ''}`, again);
  const sub = (key, now, look) => (x, top, again) => card(key, 'subclass', x, top || look ? 'top' : x.slug === now, `${esc(x.name)}${srcTag(R, x)}`, `${x.blurb ? `<p class="clip">${esc(x.blurb.replace(/[*_#]/g, '').split('\n')[0])}</p>` : ''}
    <p class="hint">${x.features.length ? `Level 3: ${x.features.filter(f => f.l === 3).map(f => esc(f.n)).join(', ')}` : 'No rules text added yet: look it up in your book.'}</p>
    ${x.features.length ? `<details data-more="sub:${esc(x.slug)}" ${ui.more.has(`sub:${x.slug}`) ? 'open' : ''}><summary>Read it</summary>${x.features.map(f => `<h4>Level ${f.l}: ${esc(f.n)}</h4>${md(plainSums(f.d))}`).join('')}${x.later?.length ? `<p class="hint">Later: ${x.later.map(([l, n]) => `${esc(n)} (${l})`).join(', ')}</p>` : ''}${x.old ? '<p class="hint">From a book for the 2014 rules. Everything it gives before level 3 comes at level 3 here. If it gives proficiencies or a choice of its own, note it in the last step.</p>' : ''}</details>` : ''}`, again);
  const part = t => {      // the subclass of one class: to pick from level 3, to read before that
    const c = t.cls, key = t.pre ? `subclass:${c.slug}` : 'subclass', now = t.pre ? ch.multi.find(m => m.cls === c.slug)?.subclass : ch.subclass, subs = R.subclassesFor(c.slug), title = `<h2>${many ? `${esc(c.name)} subclass` : 'Subclass'}</h2>`;
    if (t.level < 3) return `${title}<p class="note">You pick ${many ? `a ${esc(c.name)} subclass` : 'one'} at level 3${many ? ` in ${esc(c.name)}` : ''}.</p><details data-more="look:${c.slug}" ${ui.more.has(`look:${c.slug}`) ? 'open' : ''}><summary>Look at the ${subs.length} ${esc(c.name)} subclasses now</summary>${chooser(`look:${c.slug}`, 'subclass', subs.map(o => ({ o, n: o.name })), (r, again) => sub(key, '', true)(r.o, false, again), { R, bookOf: x => bookOf(R, x) })}</details>`;
    return `${title}${picker(key, 'subclass', now, 'subclass', subs, sub(key, now), { R })}`;
  };
  const step = (c, n, by, off, label) => `<button class="btn small" data-do="multi" data-key="${c.slug}" data-v="${n + by}" data-f="multi${c.slug}${by}" aria-label="${label} ${esc(c.name)}" ${off ? 'disabled' : ''}>${by > 0 ? '+' : '−'}</button>`;
  const rest = R.classes.filter(c => !s.tracks.some(t => t.cls === c)), needs = needsText;
  const multi = !s.cls || ch.level < 2 ? '' : `<details class="card multi" data-more="multi" ${many || ui.more.has('multi') ? 'open' : ''}><summary>${many ? 'Your classes' : 'Mix in another class (multiclassing)'}</summary>
    ${many ? `<ul class="mix">${s.tracks.map((t, i) => `<li><b>${esc(t.cls.name)}</b> <span>level ${t.level}</span> ${i ? `${step(t.cls, t.level, -1, false, 'One level less in')} ${step(t.cls, t.level, 1, s.tracks[0].level < 2, 'One level more in')} <button class="linklike danger" data-do="multi" data-key="${t.cls.slug}" data-v="0">Remove</button>` : '<span class="hint">your first class, which gets the levels that are left</span>'}</li>`).join('')}</ul>` : ''}
    <p class="hint">A level in another class is instead of one in your first. You need 13 in the main ability of each class. Feats and features come from your level in each class, and ${s.tracks[0].level > 1 ? 'most characters are strongest with one or two.' : 'your first class has only one level left.'}</p>
    ${s.tracks[0].level > 1 ? `<div class="opts">${rest.map(c => `<button class="opt" data-do="multi" data-key="${c.slug}" data-v="1" data-f="multi${c.slug}"><span class="opt-n">+ ${esc(c.name)}</span><span class="opt-d">Needs ${needs(c)}</span></button>`).join('')}</div>` : ''}</details>`;
  return `<h1>Class and level</h1>${ch.cls ? '' : '<p class="tip">Not sure yet? <a href="#/players/heroes">Look at an example hero for every class</a>.</p>'}
    <div class="levels" role="group" aria-label="Level"><span>Level</span>${Array.from({ length: MAX_LEVEL }, (_, i) => `<button class="chip${ch.level === i + 1 ? ' on' : ''}${limit && i + 1 > limit.lv ? ' later' : ''}" data-do="level" data-v="${i + 1}" data-f="level${i + 1}" aria-pressed="${ch.level === i + 1}">${i + 1}</button>`).join('')}${limit ? '' : '<span class="hint tip">New players start at 1. You can level up later.</span>'}</div>
    ${limit ? `<p class="lv-note"><b>${esc(limit.name || 'Your campaign')} is at level ${limit.lv}.</b> ${ch.level > limit.lv ? `You can plan ahead to ${ch.level}, but the character plays at level ${limit.lv} until your DM raises it.` : ch.level < limit.lv ? 'Playing at a lower level is fine if it suits your story.' : 'You can look ahead at higher levels, but you play at this one.'}</p>` : ''}
    <h2>${many ? 'First class' : 'Class'}</h2>${picker('cls', 'class', ch.cls, 'class', R.classes, cls, { R })}
    ${multi}${s.tracks.filter(t => t.cls).map(part).join('')}`;
}

function backgroundStep({ R, ch }, s) {
  const skills = b => [...b.skills, ...(b.choose || []).map(c => `${c.n} more to pick`)].join(', ');
  const bg = (b, top, again) => card('background', 'background', b, top ? 'top' : b.slug === ch.background, `${esc(b.name)}${srcTag(R, b)}`, `<p class="${top ? '' : 'clip'}">${esc((b.blurb || '').replace(/[*_#]/g, '').split('\n')[0])}</p>
    <p class="hint">Skills: ${esc(skills(b))}${b.tools ? ` · Tools: ${esc(b.tools)}` : ''}${b.feat ? ` · Feat: ${esc(R.feat.get(b.feat)?.name || '')}` : ''}${b.abil?.length ? ` · Raises: ${b.abil.map(a => ABIL_NAME[a]).join(', ')}` : ''}${b.old ? ' · You pick the feat and ability boost' : ''}</p>${top && b.feature ? `<details><summary>${esc(b.feature.n)}</summary>${md(b.feature.d)}</details>` : ''}`, again);
  return `<h1>Background</h1><p class="tip">What you did before adventuring. It gives two skills, a feat and some gear.</p>
    ${picker('background', 'background', ch.background, 'background', R.shown(R.backgrounds), bg, { R, main: s.cls?.primary, cls: s.cls?.name })}
    ${choicesFor(R, s, 'background')}`;
}

function speciesStep({ R, ch }, s) {
  const sp = (x, top, again) => card('species', 'species', x, top ? 'top' : x.slug === ch.species, `${esc(x.name)}${srcTag(R, x)}`, `<p class="tip">${esc(x.good)}</p><p class="hint">${x.sizes.join(' or ')} · Speed ${x.speed} feet${x.darkvision ? ` · Darkvision ${x.darkvision} feet` : ''}</p>${top ? `<details data-more="sp" ${ui.more.has('sp') ? 'open' : ''}><summary>Traits</summary>${x.traits.map(t => `<h4>${esc(t.n)}${t.l > 1 ? ` (level ${t.l})` : ''}</h4>${md(t.d)}`).join('')}</details>` : ''}`, again);
  const row = (key, label, opts) => `<fieldset class="choice card"><legend>${esc(label)}</legend><div class="opts">${opts.map(([v, n, note]) => `<button class="opt${(key === 'size' ? s.size : ch[key]) === v ? ' on' : ''}" data-do="set" data-key="${key}" data-v="${esc(v)}" data-f="${esc(`${key}:${v}`)}" aria-pressed="${(key === 'size' ? s.size : ch[key]) === v}"><span class="opt-n">${esc(n)}</span>${note ? `<span class="opt-d">${esc(note)}</span>` : ''}</button>`).join('')}</div></fieldset>`;
  return `<h1>Species</h1>${kinPicker(R, ch, sp)}
    ${s.sp?.sizes.length > 1 ? row('size', 'Size', s.sp.sizes.map(x => [x, x])) : ''}${s.sp?.lineage ? row('lineage', s.sp.lineage.label, s.sp.lineage.options.map(o => [o.n, o.n, o.note])) : ''}
    ${choicesFor(R, s, 'species')}`;
}

function abilityStep({ R, ch }, s) {
  const { method, base, rolled } = ch.scores, pool = method === 'roll' ? rolled : STANDARD;
  const row = a => {
    const ctl = method === 'buy' ? `<button class="btn small" data-do="buy" data-key="${a}" data-v="-1" data-f="${a}-" aria-label="Lower ${ABIL_NAME[a]}">−</button> <b>${base[a]}</b> <button class="btn small" data-do="buy" data-key="${a}" data-v="1" data-f="${a}+" aria-label="Raise ${ABIL_NAME[a]}">+</button>`
      : `<select data-score="${a}" data-f="score${a}" aria-label="${ABIL_NAME[a]}"><option value="">–</option>${[...new Set(pool)].map(n => `<option ${base[a] === n ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    const key = s.cls?.primary.includes(a);
    return `<tr><th scope="row">${ABIL_NAME[a]}${key ? ' <span class="tag good tip">main</span>' : ''}</th><td>${ctl}</td><td>${base[a] ? `<b>${s.own[a]}</b>` : '–'}</td><td>${base[a] ? signed(mod(s.own[a])) : '–'}</td></tr>`;
  };
  const tab = (v, n) => `<button class="chip${method === v ? ' on' : ''}" data-do="method" data-v="${v}" data-f="m${v}" aria-pressed="${method === v}">${n}</button>`;
  return `<h1>Ability scores</h1><p class="tip">${s.cls ? `A ${s.cls.name.toLowerCase()} leans on ${s.cls.primary.map(a => ABIL_NAME[a]).join(s.cls.either ? ' or ' : ' and ')}. Constitution gives everyone more Hit Points.` : 'Pick a class first and we can suggest a good spread.'}</p>
    <div class="chips">${tab('array', 'Standard set')}${tab('buy', 'Buy with points')}${tab('roll', 'Roll dice')}${s.cls ? '<button class="btn small" data-do="suggest" data-f="suggest">Use the suggested spread</button>' : ''}</div>
    ${method === 'roll' ? `<p><button class="btn" data-do="roll" data-f="roll">${rolled.length ? 'Roll again' : 'Roll 4d6, drop the lowest, six times'}</button> ${rolled.length ? `You rolled ${rolled.join(', ')}.` : ''}</p>` : ''}
    ${method === 'buy' ? `<p>${27 - pointsSpent(base)} of 27 points left. Scores cost more above 13.</p>` : ''}
    ${method === 'roll' && !rolled.length ? '' : `<div class="scroll"><table class="scores"><thead><tr><th>Ability</th><th>Score</th><th>With boosts</th><th>Bonus</th></tr></thead><tbody>${ABIL.map(row).join('')}</tbody></table></div>`}
    ${s.bg ? '' : '<p class="note">Pick a background to get your ability boost.</p>'}${choicesFor(R, s, 'abilities')}
    ${ch.level > 1 && s.cls ? `<fieldset class="choice card"><legend>Hit Points from levels 2 to ${ch.level}</legend><div class="chips"><button class="chip${ch.hp.mode === 'average' ? ' on' : ''}" data-do="hp" data-v="average" data-f="hpa" aria-pressed="${ch.hp.mode === 'average'}">Take the average${s.tracks.length > 1 ? '' : ` (${s.hd / 2 + 1} each)`}</button><button class="chip${ch.hp.mode === 'rolled' ? ' on' : ''}" data-do="hp" data-v="rolled" data-f="hpr" aria-pressed="${ch.hp.mode === 'rolled'}">Roll ${s.tracks.length > 1 ? 'the dice' : `a d${s.hd}`}</button></div>
      ${ch.hp.mode === 'rolled' ? `<div class="row">${hpDice(s).map(([k, hd, name]) => `<label>${esc(name)}${s.tracks.length > 1 ? ` (d${hd})` : ''} <input type="number" min="1" max="${hd}" data-hproll="${esc(k)}" data-f="hp${esc(k)}" value="${ch.hp.rolls[k] || ''}"></label>`).join('')}<button class="btn small" data-do="rollhp" data-f="rollhp">Roll the empty ones</button></div>` : ''}<p>Total: <b>${s.hp} Hit Points</b></p></fieldset>` : ''}`;
}

function plainStep({ R }, s) {
  return `<h1>Skills and features</h1>${s.cls ? `<p class="tip">Everything your class lets you choose${s.tracks.length > 1 ? '' : ` at level ${s.level}`}, apart from spells.</p>${choicesFor(R, s, 'skills')}` : '<p class="note">Pick a class first.</p>'}`;
}

function spellStep({ R }, s) {
  const always = s.spells.filter(x => x.always || (x.l === 0 && !s.choices.some(c => c.picked.includes(x.n))));
  return `<h1>Spells</h1>${s.castings.length ? `<p>${castText(s)} ${slotText(s)}</p>` : ''}
    ${always.length ? `<div class="card"><h2>You always have</h2><p>${always.map(x => `<b>${esc(x.n)}</b> <span class="hint">(${esc(x.why)})</span>`).join(', ')}</p></div>` : ''}${choicesFor(R, s, 'spells')}`;
}
/** "You cast with Charisma: spell attack +5, save DC 13.", once for each class that casts. */
const castText = s => (s.castings.length > 1 ? s.castings.map(c => `${esc(c.n)} spells use ${ABIL_NAME[c.ab]}: spell attack ${signed(c.atk)}, save DC ${c.dc}.`).join(' ') : `You cast with ${ABIL_NAME[s.castAb]}: spell attack ${signed(s.casting.atk)}, save DC ${s.casting.dc}.`);
export function slotText(s) {
  const on = a => a.map((n, i) => [n, i + 1]).filter(([n]) => n), pact = ([n, l]) => `${n} spell slot${n > 1 ? 's' : ''} of level ${l}, back after a Short or Long Rest.`, all = on(s.slots);
  if (!all.length) return '';
  if (s.pact) return cap(pact(all[0]));
  return `Spell slots per Long Rest: ${all.map(([n, l]) => `${n} of level ${l}`).join(', ')}.${s.pactSlots ? ` Pact Magic: ${pact(on(s.pactSlots)[0])}` : ''}`;
}

const money = coins;
function gearStep({ R, ch }, s) {
  const kit = g => [...g.items.map(([n, q]) => (q > 1 ? `${q} ${n}` : n)), money(g.gp)].join(', ');
  const opt = (key, v, on, label, text) => `<button class="opt${on ? ' on' : ''}" data-do="kit" data-key="${key}" data-v="${v}" data-f="kit${key}${v}" aria-pressed="${on}"><span class="opt-n">${label}</span><span class="opt-d">${esc(text)}</span></button>`;
  const own = key => ch.gear[key].map(([n, q], i) => `<li>${q > 1 ? `${q} × ` : ''}${esc(n)}${key === 'bought' ? ` <span class="hint">${money(Math.round((R.item.get(n)?.gp || 0) * q * 100) / 100)}</span>` : ''} <button class="linklike" data-do="drop" data-key="${key}" data-v="${i}" aria-label="Remove ${esc(n)}">Remove</button></li>`).join('');
  const liked = signedIn() ? marked('item') : new Set(), wanted = R.gear.filter(g => liked.has(refOf(g.n)));
  return `<h1>Equipment</h1>
    ${s.cls ? `<fieldset class="choice card"><legend>From your class</legend><div class="opts wide">${s.cls.gear.map((g, i) => opt('cls', i, ch.gear.cls === i, g.items.length ? `Kit ${String.fromCharCode(65 + i)}` : 'Just the gold', kit(g))).join('')}</div></fieldset>` : ''}
    ${s.bg ? `<fieldset class="choice card"><legend>From your background</legend><div class="opts wide">${opt('bg', 'A', ch.gear.bg !== 'G', 'The kit', s.bg.gear?.text ? s.bg.gear.text : kit({ items: s.bg.gear?.items || [], gp: s.bg.gear?.gp || 0 }))}${opt('bg', 'G', ch.gear.bg === 'G', 'Just the gold', '50 GP')}</div></fieldset>` : ''}
    <div class="card"><h2>Buy more</h2><p>You have <b>${money(s.gp)}</b>.</p>
      <div class="row"><label>Item <input name="item" list="shop" data-f="item" autocomplete="off"></label><label>How many <input name="qty" type="number" min="1" max="999" value="1"></label><button class="btn" data-do="add">Buy</button><button class="btn" data-do="found">Got it free</button></div>
      ${wanted.length ? `<p><b>Your bookmarks:</b> ${wanted.map(g => `<button class="chip" data-do="want" data-v="${esc(g.n)}" data-f="${esc(`want:${g.n}`)}" aria-label="Buy ${esc(g.n)}">+ ${esc(g.n)} <small>${money(g.gp)}</small></button>`).join(' ')}</p>` : ''}
      <datalist id="shop">${R.gear.map(g => `<option value="${esc(g.n)}">${money(g.gp)}</option>`).join('')}</datalist><p class="status" role="status"></p>
      ${ch.gear.bought.length ? `<h3>Bought</h3><ul>${own('bought')}</ul>` : ''}${ch.gear.found.length ? `<h3>Found or given</h3><ul>${own('found')}</ul>` : ''}</div>
    <div class="card"><h2>Armour Class ${s.ac.value}</h2><p>${esc(s.ac.name)}: ${esc(s.ac.how)}.${s.ac.notes.length ? ` ${esc(s.ac.notes.join('. '))}.` : ''}</p>
      <div class="row">${s.ac.options.length > 1 ? `<label>Wearing <select name="worn" data-f="worn"><option value="">Best I have</option>${s.ac.options.map(o => `<option ${ch.gear.worn === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>` : ''}${s.ac.hasShield ? `<label class="tick"><input type="checkbox" name="noShield" data-f="shield" ${ch.gear.noShield ? '' : 'checked'}> Use the shield</label>` : ''}</div>
      ${s.ac.untrained.length ? `<p class="note">You aren’t trained to wear: ${esc(s.ac.untrained.join(', '))}.</p>` : ''}${s.ac.slow ? '<p class="note">This armour is too heavy for your Strength, so you’re 10 feet slower.</p>' : ''}</div>`;
}

const DETAILS = [['pronouns', 'Pronouns'], ['alignment', 'Alignment'], ['age', 'Age'], ['player', 'Player']];
const LONG = [['looks', 'What they look like'], ['personality', 'Personality'], ['ideal', 'What they believe in, and who matters to them'], ['flaw', 'What gets them into trouble'], ['story', 'Backstory'], ['notes', 'Notes for the sheet']];
function detailStep({ ch }, s) {
  const d = ch.details;
  return `<h1>Name and details</h1><p class="tip">Only the name is needed. Fill in the rest whenever you like.</p>
    <div class="card"><label class="wide">Name <input name="charname" maxlength="80" value="${esc(ch.name)}" data-f="name"></label>
      <div class="row">${DETAILS.map(([k, n]) => `<label>${n} <input data-detail="${k}" maxlength="80" value="${esc(d[k] || '')}"></label>`).join('')}</div>
      ${LONG.map(([k, n]) => `<label class="wide">${n}<textarea data-detail="${k}" rows="${k === 'story' ? 5 : 2}">${esc(d[k] || '')}</textarea></label>`).join('')}</div>
    <div class="card"><h2>Adjust the numbers</h2><p class="hint">For anything the sheet doesn’t work out by itself, such as a subclass from an older book. These are added on top.</p>${s.effects.length ? `<p class="hint"><b>Already counted from the inventory,</b> so don’t add them again: ${s.effects.map(o => `${esc(o.n)} (${esc(o.says.join(', '))})`).join('; ')}.</p>` : ''}
      <div class="row">${[['hp', 'Hit Points'], ['ac', 'Armour Class'], ['init', 'Initiative'], ['speed', 'Speed']].map(([k, n]) => `<label>${n} <input type="number" min="-99" max="99" data-adj="${k}" data-f="adj${k}" value="${ch.adj[k] || 0}"></label>`).join('')}</div></div>`;
}
