// Example heroes: one ready-made character for every class, planned from level 1 to 20 (#/players/heroes[/<class>[/<level>]]).
// Players slide through the levels to see what changes, and take one at any level to play or to change.
// The open ones are in heroes.json, in this folder. The ones for classes that only the table has come with the DM's packs (R.heroes).
import { data } from '../../../js/shared/world.js';
import { esc } from '../../../js/shared/text.js';
import { ABIL, ABIL_NAME, blank, signed } from './rules.js';
import { bookOf } from './builder.js';
import { chooser, chooserEvent, chooserFor, star } from './choose.js';
import { sheetBody, face, plainName, SKIP } from './fellow.js';
import { linkTermsIn } from '../rules/look.js';
import { store, limitOf } from './players.js';
import { say } from '../../../js/shared/ui.js';

const plans = new WeakMap(), MAX = 20, range = n => Array.from({ length: n }, (_, i) => i + 1);
let open = null;
/** Every hero this person can see, one per class. */
export async function heroes(R) { open ||= await data('heroes'); return [...open, ...(R.heroes || [])].filter(h => R.cls.has(h.cls)); }
/** A hero at a level: a character like any other. What they'll pick later is already filled in, so levelling up is quick. */
export function heroAt(R, h, level) {
  let all = plans.get(R); if (!all) plans.set(R, all = new Map()); let ch = all.get(h.cls);
  if (!ch) {
    ch = Object.assign(blank(`hero-${h.cls}`), { name: h.name, cls: h.cls, subclass: R.sub.has(h.subclass) ? h.subclass : '', species: h.species, lineage: h.lineage || '', size: h.size || '', background: h.background, look: h.mini ? { mini: h.mini } : {} });
    ch.details = Object.fromEntries(Object.entries({ pronouns: h.pronouns, looks: h.looks, personality: h.personality, ideal: h.ideal, flaw: h.flaw, story: h.story, notes: `How to play: ${h.how}\nOn your turn: ${h.turn}` }).filter(([, v]) => v));
    R.suggestScores(ch); if (h.scores) ch.scores.base = { ...h.scores }; if (h.boost) Object.assign(ch.picks, { bgMode: ['21'], bg2: [h.boost[0]], bg1: [h.boost[1]] });
    ch.at = range(MAX).map(n => { ch.level = n; R.autofill(ch, null, { ...h.want, spells: (h.spells || []).flat() }); return structuredClone(ch.picks); });      // level by level, the way someone would play it
    all.set(h.cls, ch);
  }
  const { at, ...out } = structuredClone(ch), now = at[level - 1], rest = at.slice(level);      // first what they have at this level, then what they'll add later
  return { ...out, level, picks: Object.fromEntries([...new Set([...Object.keys(now), ...rest.flatMap(Object.keys)])].map(k => [k, [...new Set([...(now[k] || []), ...rest.flatMap(p => p[k] || [])])]])) };
}
const names = s => new Map([...s.feats, ...s.features].filter(f => !SKIP.includes(plainName(f))).map(f => [plainName(f), f]));
const slotsOf = s => [...s.slots.map((n, i) => [`level ${i + 1}`, n]), ...(s.pactSlots || []).map((n, i) => [`pact slots of level ${i + 1}`, n])].filter(([, n]) => n);
/** What a level brings, in short lines: [{ k: what kind, t: text }]. */
export function gains(R, h, n) {
  const b = R.resolve(heroAt(R, h, n)), a = n > 1 ? R.resolve(heroAt(R, h, n - 1)) : null, out = [], add = (k, t) => t && out.push({ k, t }), fresh = (x, y) => [...x].filter(v => !y.has(v));
  const was = a ? names(a) : new Map(), now = names(b), sp = s => new Map(s.spells.map(x => [x.n, x]));
  add('Hit Points', a ? `${a.hp} → ${b.hp}` : `${b.hp}`); if (!a || a.pb !== b.pb) add('Proficiency Bonus', a ? `${signed(a.pb)} → ${signed(b.pb)}` : signed(b.pb));
  if (a) add('Abilities', ABIL.filter(x => a.scores[x] !== b.scores[x]).map(x => `${ABIL_NAME[x]} ${a.scores[x]} → ${b.scores[x]}`).join(', '));
  if (a && a.sub !== b.sub && b.sub) add('Subclass', b.sub.name);
  add('Features', fresh(now.keys(), was).join(', ')); if (b.extraAttack > (a?.extraAttack || 1)) add('Attacks', `${b.extraAttack} each time you take the Attack action`);
  if (a) add('More uses', b.resources.filter(r => { const o = a.resources.find(x => x.n === r.n); return o && typeof r.v === 'number' && r.v > o.v; }).map(r => `${r.n} (${r.v})`).join(', '));
  const slots = new Map(a ? slotsOf(a) : []); add('Spell slots', slotsOf(b).filter(([k, v]) => slots.get(k) !== v).map(([k, v]) => `${v} of ${k}`.replace(/of pact slots of/, 'pact, of')).join(', '));
  const had = a ? sp(a) : new Map(), got = fresh(sp(b).keys(), had), can = got.filter(x => R.spell.get(x)?.l === 0); add('Cantrips', can.join(', ')); add('Spells', got.filter(x => !can.includes(x)).join(', '));
  return out;
}

export async function heroesRoute(site, R, [cls, level], newId) {
  const here = location.hash, list = await heroes(R); if (location.hash !== here) return;
  const h = list.find(x => x.cls === cls); return h ? heroPage(site, R, h, Number(level), newId) : listPage(site, R, list);
}
const about = (R, h) => [R.sp.get(h.species)?.name, R.cls.get(h.cls).name].filter(Boolean).join(' ');

function listPage({ view, setTitle, DB, thumb }, R, list) {
  setTitle('Example heroes'); chooserFor('heroes'); const by = new Map(list.map(h => [h.cls, h]));
  const draw = focus => {
    view.innerHTML = `<section class="page players heroes"><nav class="crumbs"><a href="#/players">Players</a> › Example heroes</nav><h1>Example heroes</h1>
      <p class="lede small">One ready-made character for every class. Slide through levels 1 to 20 to see what changes, then play them as they are or change anything you like.</p>
      ${chooser('heroes', 'class', R.classes.filter(c => by.has(c.slug)).map(o => ({ o, n: o.name })), ({ o }, again) => { const h = by.get(o.slug), to = `#/players/heroes/${o.slug}`; return `<article class="card big-card hero-card"><header>${face({ ch: { look: { mini: h.mini } } }, DB, thumb, 48)}<h3><a href="${to}">${esc(h.name)}</a><small>${esc(about(R, h))}</small></h3>${again ? '' : star('class', o.name)}</header><p>${esc(h.hook)}</p><p class="hint">${esc(h.how)}</p><a class="btn small" href="${to}" aria-label="Look at ${esc(h.name)}">Look at every level</a></article>`; }, { R, bookOf: x => bookOf(R, x) })}</section>`;
    const root = view.firstElementChild, on = e => chooserEvent(e, draw); for (const t of ['click', 'change', 'input']) root.addEventListener(t, on); root.addEventListener('toggle', on, true);
    if (focus) root.querySelector(`[data-f="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  };
  draw();
}

/** Marks what's new or better on the page, by comparing it with the page of the level before. */
const PARTS = [['.fw-facts .stat', e => e.querySelector('span').textContent], ['.sh-abil .ab', e => e.querySelector('span').textContent], ['.fw-skills span', e => e.firstChild.textContent], ['.sh-atk tbody tr', e => e.cells[0].textContent], ['.fw-slots', () => 'slots'], ['details.sp', e => `${e.closest('section')?.querySelector('h3')?.textContent || ''}|${e.querySelector('b').textContent}`]];
function mark(now, was) {
  for (const [sel, key] of PARTS) {
    const old = new Map([...was.querySelectorAll(sel)].map(e => [key(e), e.textContent]));
    for (const e of now.querySelectorAll(sel)) { const k = key(e), isNew = !old.has(k); if (!isNew && old.get(k) === e.textContent) continue; e.classList.add(isNew ? 'is-new' : 'is-up'); if (e.tagName === 'DETAILS') e.firstElementChild.insertAdjacentHTML('beforeend', ` <span class="tag good">${isNew ? 'new' : 'better'}</span>`); }
  }
}

function heroPage({ view, setTitle, DB, thumb }, R, h, level, newId) {
  const start = limitOf(blank('x'))?.lv || 1, c = R.cls.get(h.cls); let n = level >= 1 && level <= MAX ? Math.round(level) : start; setTitle(h.name);
  view.innerHTML = `<section class="page players fellow heroes"><nav class="crumbs"><a href="#/players">Players</a> › <a href="#/players/heroes">Example heroes</a> › ${esc(h.name)}</nav>
    <div class="sheet"><header class="sh-head">${face({ ch: { look: { mini: h.mini } } }, DB, thumb, 96)}<div><h1>${esc(h.name)}</h1><p data-h="line"></p><p class="hint">${esc(h.hook)}</p></div></header>
    <div class="hero-how"><p><b>How to play:</b> ${esc(h.how)}</p><p><b>On your turn:</b> ${esc(h.turn)}</p>
      <details><summary>Who ${esc(h.name.split(' ')[0])} is</summary>${[['Looks', h.looks], ['Personality', h.personality], ['Believes', h.ideal], ['Flaw', h.flaw], ['Story', h.story]].filter(x => x[1]).map(([k, v]) => `<p><b>${k}:</b> ${esc(v)}</p>`).join('')}</details></div>
    <div class="hero-bar"><button class="btn small" data-h="down" aria-label="One level down">−</button><label>Level <output data-h="n"></output><input type="range" min="1" max="${MAX}" step="1" value="${n}" aria-label="Level"></label><button class="btn small" data-h="up" aria-label="One level up">+</button><button class="btn primary" data-h="take"></button></div>
    <div class="hero-new" role="status"></div>
    <details class="hero-all"><summary>All 20 levels at a glance</summary><div class="scroll"></div></details>
    <div class="hero-body"></div></div></section>`;
  const root = view.firstElementChild, $ = s => root.querySelector(s), slide = $('input[type=range]'), html = m => { const box = document.createElement('div'), ch = heroAt(R, h, m), s = R.resolve(ch); box.innerHTML = sheetBody(R, { ch }, s).replace('<div class="fw-facts">', `<div class="fw-facts"><div class="stat"><span>Hit Points</span><b>${s.hp}</b></div>`); return { box, s }; };
  const lines = list => list.map(x => `<li><b>${esc(x.k)}:</b> ${esc(x.t)}</li>`).join('');
  const draw = () => {
    const kept = new Set([...root.querySelectorAll('.hero-body details[open] > summary b')].map(b => b.textContent)), { box, s } = html(n); if (n > 1) mark(box, html(n - 1).box);
    for (const d of box.querySelectorAll('details')) if (kept.has(d.querySelector('b')?.textContent)) d.open = true; linkTermsIn([...box.querySelectorAll('.ft-d')], R);
    $('.hero-body').replaceChildren(...box.childNodes); $('[data-h=n]').textContent = n; slide.value = n; $('[data-h=line]').textContent = [`Level ${n} ${about(R, h)}`, s.sub?.name].filter(Boolean).join(', '); $('[data-h=take]').textContent = `Play ${h.name.split(' ')[0]} at level ${n}`;
    $('[data-h=down]').disabled = n === 1; $('[data-h=up]').disabled = n === MAX; $('.hero-new').innerHTML = `<h2>${n === 1 ? 'What you start with' : `New at level ${n}`}</h2><ul>${lines(gains(R, h, n))}</ul>`;
    for (const r of root.querySelectorAll('.hero-all tr')) r.classList.toggle('on', r.dataset.lv === String(n)); history.replaceState(history.state, '', `#/players/heroes/${h.cls}/${n}`);
  };
  const go = m => { n = Math.min(MAX, Math.max(1, m)); draw(); };
  slide.addEventListener('input', () => go(Number(slide.value)));
  $('.hero-all').addEventListener('toggle', e => { const box = e.currentTarget.querySelector('.scroll'); if (box.innerHTML) return; box.innerHTML = `<table><tbody>${range(MAX).map(l => `<tr data-lv="${l}" class="${l === n ? 'on' : ''}"><th><button class="linklike" data-lv="${l}">Level ${l}</button></th><td><ul>${lines(gains(R, h, l).filter(x => l === 1 || !['Hit Points', 'More uses'].includes(x.k)))}</ul></td></tr>`).join('')}</tbody></table>`; });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.lv) { go(Number(b.dataset.lv)); return $('.hero-bar').scrollIntoView({ block: 'center' }); }
    if (b.dataset.h === 'up') go(n + 1); if (b.dataset.h === 'down') go(n - 1);
    if (b.dataset.h === 'take') { const ch = { ...heroAt(R, h, n), id: newId() }; if (!store.put(ch)) return say('This browser couldn’t save it. Is its storage full?'); location.hash = `#/players/c/${ch.id}`; say(`${h.name} is yours now. Change anything you like.`); }
  });
  draw();
}
