// The tutorial's practice: this game's own dice, step by step, rolled here or with the reader's own dice. What each one is about comes with the lesson.
// Every result is worked out by the same rules as the dice window (rules.js) and named by the book's own tables.
import { esc } from '../../js/shared/text.js';
import { STATS, DICE, TS, md, nameOf, plural, signed, span, within } from './data.js';
import { extras, fresh, heatMax, hit, levelNow, rollDice, shipParts, startParts, statOf, syncSpecies, traitsOf } from './rules.js';
import { dieIcon } from './picks.js';

const btn = (d, t, kind = '') => `<button type="button" class="btn small ${kind}" ${d}>${t}</button>`, face = r => r.rolls.join(' + ') + (r.rolls.length > 1 ? ` = ${r.sum}` : '');
/** The chance to reach n with an exploding die. */
export const chance = (sides, n) => (n <= 1 ? 1 : n <= sides ? (sides - n + 1) / sides : chance(sides, n - sides) / sides);
/** Adds the next bit of a practice under what's there, and brings it into sight. */
function add(box, html, cls = '') { const d = document.createElement('div'); d.className = `p-bit ${cls}`; d.innerHTML = html; box.append(d); if (box.children.length > 1) d.scrollIntoView({ block: 'nearest' }); return d; }
/** One press of any of these buttons, once. */
function choose(d, f) { d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled || !d.contains(b)) return; f(b, e); }); }
/** Drawing again takes the focus away: back to the same button, or the one that goes on. */
const refocus = (d, s) => (d.querySelector(`${s}:not([disabled])`) || d.querySelector('.btn.primary'))?.focus({ preventScroll: true });
const shut = d => { for (const b of d.querySelectorAll('button, input, select')) b.disabled = true; };

/** A die to roll, here or on the table. target: what the total has to reach (null: not known, so it goes on exploding). done({ rolls, sum }) */
function roll(box, { sides, name, target = null, half = false, focus = true }, done) {
  const rolls = [], d = add(box, ''), sum = () => rolls.reduce((a, n) => a + n, 0), end = r => { shut(d); d.innerHTML = `<p class="ts-dice"><span><small>${esc(name)} d${sides}</small><b>${face(r)}</b></span></p>`; done(r); };
  const draw = say => { d.innerHTML = `${say ? `<p><b>${say}</b></p>` : ''}<p class="ts-line">${rolls.length ? '' : btn('data-r="site"', `Roll the d${sides}`, 'primary')}${half && !rolls.length ? btn('data-r="half"', `Take half: ${sides / 2}`) : ''}<label class="p-own">${rolls.length ? 'It shows' : 'Or roll your own. It shows'} <input type="number" min="1" max="${sides}" inputmode="numeric"></label>${btn('data-r="own"', 'Use it')}</p>`; if (focus || rolls.length) d.querySelector(rolls.length ? 'input' : 'button').focus({ preventScroll: true }); };
  draw('');
  choose(d, b => {
    if (b.dataset.r === 'site') { const r = rollDice([{ sides, name }], target).dice[0]; return end(r); } if (b.dataset.r === 'half') return end({ rolls: [sides / 2], sum: sides / 2, half: true }); const n = Number(d.querySelector('input').value); if (!Number.isInteger(n) || n < 1 || n > sides) { d.querySelector('input').focus(); return; }
    rolls.push(n); if (n === sides && (target === null || sum() < target)) return draw(`${sum()} so far, and that was the highest number: roll it again and add it.`); end({ rolls, sum: sum() });
  });
  d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); d.querySelector('[data-r=own]').click(); } });
}
const resultHtml = (total, n) => { const by = total - n, b = within(TS.bands, by); return `<p><b class="${by >= 0 ? 'good' : 'bad'}">${total} against ${n}: ${by >= 0 ? `success${by ? `, by ${by}` : ''}` : `failed by ${-by}`}${b ? ` · ${esc(b.name)}` : ''}</b></p>${b ? `<p>${esc(b.text)}</p><p class="hint">${esc(b.who || '')}</p>` : ''}`; };
const woundHtml = (level, ship) => { const w = TS.wounds[level]; return w ? `<p><b class="${level ? 'bad' : 'good'}">${esc(w.name)}</b></p><p>${esc((ship && w.ship) || w.text)}</p><p class="hint">${esc(w.who || '')}</p>` : ''; };
/** Bonuses that only count sometimes, to tick after the roll: they never make a die explode, so it makes no difference to it. */
const exHtml = (l, on) => (l?.length ? `<div class="ts-ticks">${l.map((x, i) => `<label class="tick"><input type="checkbox" data-ex="${i}" ${on.has(i) ? 'checked' : ''}> ${signed(x.n)} ${esc(x.when)} <small>${esc(x.name)}</small></label>`).join('')}</div>` : ''), exSum = (l, on) => (l || []).reduce((a, x, i) => a + (on.has(i) ? x.n : 0), 0);
function exWatch(d, l, on, draw) { d.addEventListener('change', e => { const i = e.target.dataset.ex; if (i === undefined) return; const x = l[Number(i)]; on.delete(Number(i)); if (e.target.checked) { l.forEach((y, j) => { if (x.alone ? y.imp : x.imp && y.alone) on.delete(j); }); on.add(Number(i)); } draw(); d.querySelector(`[data-ex="${i}"]`)?.focus({ preventScroll: true }); }); }
/** A check from the roll to its end, with tokens. o: { sides, bonus, n, at, half, flaw (true, or the words of it), name, plain: tokens aren't explained yet, ex: extras() to tick }. done({ ok, at, by }) */
function check(box, o, done) {
  roll(box, { sides: o.sides, name: o.name, target: o.n, half: o.half, focus: o.focus }, r => {
    let spent = 0, flaw = false; const on = new Set(), d = add(box, ''), total = () => r.sum + (o.bonus || 0) + exSum(o.ex, on) + spent;
    const draw = () => { const ok = total() >= o.n; d.innerHTML = `<div class="ts-result ${ok ? 'good' : 'bad'}" role="status">${o.bonus ? `<p class="hint">With your ${signed(o.bonus)}.</p>` : ''}${resultHtml(total(), o.n)}</div>${exHtml(o.ex, on)}<p class="ts-line">${o.plain ? '' : `${!ok || spent ? btn(`data-t="1" ${o.at - spent > 0 ? '' : 'disabled'}`, 'Spend a token: +1') : ''}${spent ? btn('data-t="-1"', 'Take one back') : ''}<span class="hint">${plural(o.at - spent, 'token')} left</span>`}</p>${ok || !o.flaw ? '' : `<p><label class="tick"><input type="checkbox" ${flaw ? 'checked' : ''}> My Fatal Flaw caused this${typeof o.flaw === 'string' ? ` <small>(${esc(o.flaw)})</small>` : ''}</label></p>`}<p>${btn('data-t="keep"', o.plain ? 'Go on' : `Keep it${ok ? '' : `: +${plural(flaw ? 2 : 1, 'token')}`}`, 'primary')}</p>`; };
    draw(); d.querySelector('[data-t=keep]').focus({ preventScroll: true }); d.addEventListener('change', e => { if (e.target.type === 'checkbox' && !e.target.dataset.ex) { flaw = e.target.checked; d.querySelector('[data-t=keep]').textContent = `Keep it: +${plural(flaw ? 2 : 1, 'token')}`; } }); exWatch(d, o.ex, on, draw);
    choose(d, b => { const t = b.dataset.t; if (t === 'keep') { const ok = total() >= o.n; d.querySelectorAll('.ts-line, label, p > button').forEach(x => (x.closest('p') || x).remove()); return done({ ok, by: total() - o.n, at: o.at - spent + (ok ? 0 : flaw ? 2 : 1) }); } spent = Math.max(0, spent + Number(t)); draw(); refocus(d, `[data-t="${t}"]`); });
  });
}

// ------------------------------------------------------------------ each practice
const PLAY = {
  /** Which die gets there how often. */
  odds(box, s) {
    box.innerHTML = `<p><label>The number to reach <input type="range" min="1" max="20" value="${s.n}"> <output>${s.n}</output></label></p><ul class="p-odds">${DICE.map(n => `<li><button type="button" data-d="${n}" aria-label="Roll the d${n}">${dieIcon(n)}</button><span class="p-bar"><i></i></span><b></b></li>`).join('')}</ul><p role="status" class="p-said">Press a die to roll it.</p>`; const i = box.querySelector('input');
    const draw = () => { box.querySelector('output').textContent = i.value; box.querySelectorAll('li').forEach((l, k) => { const c = Math.round(chance(DICE[k], Number(i.value)) * 100); l.querySelector('i').style.width = `${c}%`; l.querySelector('b').textContent = `${c || 'under 1'}%`; }); }; draw(); i.addEventListener('input', draw);
    choose(box.querySelector('ul'), b => { const n = Number(b.dataset.d), r = rollDice([{ sides: n }], Number(i.value)).dice[0]; box.querySelector('.p-said').textContent = `d${n}: ${face(r)}. ${r.sum >= Number(i.value) ? 'You made it.' : 'Not this time.'}`; });
  },
  /** Which stat goes with what. */
  stats(box, s) {
    let i = 0; const ask = () => {
      const [what, fits, why] = s.q[i], also = [fits].flat(), stat = also[0], d = add(box, `<p class="hint">${i + 1} of ${s.q.length}</p><p><b>${esc(what)}</b></p><div class="ts-seg">${Object.entries(STATS).map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="false">${n}</button>`).join('')}</div><div role="status"></div>`);
      choose(d, b => { if (b.dataset.next) { b.remove(); i = (i + 1) % s.q.length; box.replaceChildren(); ask(); box.lastElementChild.querySelector('button').focus({ preventScroll: true }); return; } const ok = also.includes(b.dataset.k); for (const x of d.querySelectorAll('[data-k]')) x.setAttribute('aria-pressed', String(x === b)); d.querySelector('[role=status]').innerHTML = `<p><b class="${ok ? 'good' : 'bad'}">${ok ? 'Yes.' : `${STATS[stat]} fits best.`}</b> ${esc(why)}</p>${btn('data-next="1"', i + 1 < s.q.length ? 'Another one' : 'Again from the start')}`; });
    }; ask();
  },
  /** Whole checks: which stat, the roll, and how it went. */
  check(box, s, X) {
    let i = 0; const ask = () => {
      const c = s.list[i], d = add(box, `${md(c.t)}<div class="ts-seg" role="group" aria-label="Which stat">${X.dice.map(x => `<button type="button" data-k="${x.k}" aria-pressed="false">${STATS[x.k]} <small>d${x.die}${x.bonus ? ` ${signed(x.bonus)}` : ''}</small></button>`).join('')}</div><div role="status"></div>`);
      choose(d, b => { const k = b.dataset.k, ok = k === c.stat, x = X.stat(c.stat); for (const q of d.querySelectorAll('[data-k]')) { q.setAttribute('aria-pressed', String(q === b)); q.disabled = true; } d.querySelector('[role=status]').innerHTML = `<p><b class="${ok ? 'good' : 'bad'}">${ok ? 'Yes.' : `Here the GM asks for ${STATS[c.stat]}.`}</b> ${esc(c.why)}</p>`;
        check(box, { sides: x.die, bonus: x.bonus, n: c.n, at: 0, plain: true, ex: X.ex(c.stat), name: STATS[c.stat] }, () => { i = (i + 1) % s.list.length; const e = add(box, `<p>${btn('data-n="1"', i ? 'The next check' : 'Again from the start', 'primary')}</p>`); choose(e, () => { box.replaceChildren(box.firstElementChild); ask(); }); }); });
    }; add(box, `<p class="hint">${esc(X.says)}</p>`); ask();
  },
  explode(box, s) {
    const run = () => { box.innerHTML = `<p>You need <b>${s.n}</b> and your die is a <b>d${s.sides}</b>.</p>`; roll(box, { sides: s.sides, name: 'Your', target: s.n, focus: false }, r => { const d = add(box, `<div role="status">${resultHtml(r.sum, s.n)}<p>${r.rolls.length > 1 ? `It exploded: ${plural(r.rolls.length, 'roll')} added up.` : `No ${s.sides} this time, so it didn’t explode.`}</p></div><p>${btn('data-n="1"', 'Again', 'primary')}</p>`); choose(d, run); }); }; run();
  },
  /** The table of results, to slide along. */
  bands(box) {
    box.innerHTML = '<p><label>Your total, less the number <input type="range" min="-18" max="14" value="2"> <output></output></label></p><div role="status" class="p-band"></div>'; const i = box.querySelector('input'), draw = () => { const n = Number(i.value), b = within(TS.bands, n); box.querySelector('output').textContent = signed(n); if (b) box.lastElementChild.innerHTML = `<p><b class="${n >= 0 ? 'good' : 'bad'}">${esc(b.name)}</b> <small>${span(b.from, b.to, true)}</small></p><p>${esc(b.text)}</p><p class="hint">${esc(b.who || '')}</p>`; }; i.addEventListener('input', draw); draw();
  },
  /** With and without time to think. */
  plan(box, s, X) {
    const run = snap => { const x = X.stat(s.stat); box.innerHTML = `${md(s.t)}<p class="hint">${esc(X.says)} ${STATS[s.stat]} is a d${x.die}${x.bonus ? ` ${signed(x.bonus)}` : ''}.</p><div class="ts-seg" role="group" aria-label="Time to think">${[['', 'Planned Action'], ['1', 'Snap Decision']].map(([v, n]) => `<button type="button" data-snap="${v}" aria-pressed="${!!v === snap}">${n}</button>`).join('')}</div>`; box.querySelector('.ts-seg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { run(!!b.dataset.snap); box.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); } });
      check(box, { sides: x.die, bonus: x.bonus, n: s.n, at: s.at, half: !snap, ex: X.ex(s.stat), name: STATS[s.stat], focus: false }, r => again(box, `You’d have ${plural(r.at, 'token')} now.`, () => run(snap))); }; run(false);
  },
  tokens(box, s) { const run = () => { box.innerHTML = md(s.t); check(box, { sides: s.sides, n: s.n, at: s.at, flaw: true, name: 'Your', focus: false }, r => again(box, `You have ${plural(r.at, 'token')} now.`, run)); }; run(); },
  /** One round: they attack, you defend. */
  fight(box, s, X) {
    const run = () => {
      box.innerHTML = `${md(s.t)}<p class="hint">${esc(X.says)}</p>`; const a = add(box, `<p>${btn('data-n="1"', 'They attack', 'primary')}</p>`);
      choose(a, () => { a.remove(); const foe = rollDice([{ sides: s.sides }]).dice[0]; defend(box, { foe, name: `Their Fight d${s.sides}`, at: s.at }, X, z => again(box, `You have ${plural(z.at, 'token')} now.${z.by > 0 ? ' Being hit counts as a failed check, so it gave you one.' : ''}`, run)); });
    }; run();
  },
  /** One attack: they get out of the way, you try to beat that. */
  strike(box, s, X) {
    const run = () => { box.innerHTML = `${md(s.t)}<p class="hint">${esc(X.says)}</p>`; attack(box, { guard: s.sides, name: s.name, at: s.at, focus: false }, X, z => again(box, `You have ${plural(z.at, 'token')} now.${z.by > 0 ? '' : ' A miss counts as a failed check, so it gave you one.'}`, run)); }; run();
  },
  /** The table of harm, to slide along. */
  wounds(box, s) {
    box.innerHTML = `<p><label>Attack less defence <input type="range" min="-4" max="18" value="${s.by ?? 3}"> <output></output></label></p><div role="status" class="p-band"></div>`; const i = box.querySelector('input'), draw = () => { const n = Number(i.value), w = hit(n, 0).level; box.querySelector('output').textContent = signed(n); box.lastElementChild.innerHTML = `${woundHtml(w, !!s.ship)}<p class="hint">${span(TS.wounds[w]?.from ?? null, TS.wounds[w]?.to ?? null)}</p>`; }; i.addEventListener('input', draw); draw();
  },
  /** One hit that's already been rolled: what can still be done about it. */
  hurt(box, s, X) { const run = () => { box.innerHTML = md(s.t); harm(box, { attack: s.attack, defence: s.defence, at: s.at || 0, keep: s.keep ?? 1, tr: X.tr, ship: s.max ? { heat: s.heat || 0, max: s.max } : null, focus: false }, z => again(box, `${z.lost ? 'You gave something up for it. ' : ''}You have ${plural(z.at, 'token')} now.`, run)); }; run(); },
  /** What something costs, from the book's own table. */
  prices(box) {
    const P = TS.prices?.rows ? TS.prices : TS.prices?.[0]; if (!P) return; let r = 0, q = 1; const seg = (k, l, on, name) => `<p>${name}</p><div class="ts-seg" role="group" aria-label="${name}">${l.map((n, i) => `<button type="button" data-${k}="${i}" aria-pressed="${i === on}">${esc(n)}</button>`).join('')}</div>`;
    const draw = () => { const [a, b] = P.rows[r].cells[q]; box.innerHTML = `${seg('r', P.rows.map(x => x.name), r, 'How hard is it to find?')}${seg('q', P.quality, q, 'How good is it?')}<p role="status">It costs <b>${b === null ? `${a} Credits or more` : `${a} to ${b} Credits`}</b>.</p>`; }; draw(); choose(box, b => { const x = b.dataset; if (x.r) r = Number(x.r); else q = Number(x.q); draw(); box.querySelector(x.r ? `[data-r="${r}"]` : `[data-q="${q}"]`).focus({ preventScroll: true }); });
  },
  /** The ship under fire, until you've had enough. */
  heat(box, s, X) {
    const run = () => { box.innerHTML = `<p class="hint">${esc(X.says)} The ship’s shields and thrusters are d${X.ship.shields} and d${X.ship.thrusters}.</p>`; const st = { heat: 0, max: X.ship.max, at: X.at }; let shot = 0; const next = () => volley(box, s, st, X, z => again(box, z.level > 3 ? 'The ship no longer works, and people aboard are likely hurt. That’s the end of this one.' : ++shot > 2 ? `Three rounds, and you’re away, with ${st.heat} of ${st.max} Heat.` : '', run, z.level > 3 || shot > 2 ? null : ['They come round again', () => { box.replaceChildren(box.firstElementChild); next(); }])); next(); }; run();
  },
  /** Everyone rolls against one number. */
  gauge(box, s, X) {
    const run = () => { const x = X.stat('flight'), rolls = []; box.innerHTML = `${md(s.t)}<p>You ${esc(s.you)}: <b>Flight</b>, d${x.die}${x.bonus ? ` ${signed(x.bonus)}` : ''}.</p>`; const pips = () => { const n = rolls.filter(r => !r).length; return `<p class="ts-pips" role="img" aria-label="${n} of ${s.size} full">${Array.from({ length: Math.max(s.size, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</p>`; };
      roll(box, { sides: x.die, name: 'Flight', target: s.n, focus: false }, r => { rolls.push(r.sum + x.bonus >= s.n); const d = add(box, ''); let i = 0, lines = ''; const draw = said => { lines += said; d.innerHTML = `<div role="status">${lines}${pips()}</div>${i < s.crew.length ? `<p>${btn('data-n="1"', `${esc(s.crew[i][0])} ${esc(s.crew[i][1])}`, 'primary')}</p>` : `<p><b>${rolls.filter(q => !q).length >= s.size ? `The gauge is full, with ${plural(rolls.filter(q => !q).length, 'failure')}: it goes wrong.` : `It held, with ${plural(rolls.filter(q => !q).length, 'failure')} and room for ${s.size - 1}: you did it, together.`}</b></p>`}`; }; draw(`<p>You: <b class="${rolls[0] ? 'good' : 'bad'}">${r.sum + x.bonus}, ${rolls[0] ? 'made it' : 'failed'}</b></p>`); d.querySelector('button').focus({ preventScroll: true });
        choose(d, () => { const [n, , sides] = s.crew[i++], q = rollDice([{ sides }], s.n).dice[0]; rolls.push(q.sum >= s.n); draw(`<p>${esc(n)}: <b class="${q.sum >= s.n ? 'good' : 'bad'}">${q.sum}, ${q.sum >= s.n ? 'made it' : 'failed'}</b></p>`); d.querySelector('button')?.focus({ preventScroll: true }); if (i === s.crew.length) again(box, '', run); }); }); }; run();
  },
  scene(box, s, X) { scene(box, X.scene, X); },
  /** A whole fight, with three rounds at most. */
  duel(box, s, X) { duel(box, X.duel, X); },
};
function again(box, says, f, more = null) { const d = add(box, `${says ? `<p>${says}</p>` : ''}<p class="ts-line">${more ? btn('data-m="1"', more[0], 'primary') : ''}${btn('data-n="1"', more ? 'Start again' : 'Again', more ? '' : 'primary')}</p>`); d.querySelector('button').focus({ preventScroll: true }); choose(d, b => { (b.dataset.m ? more[1] : f)(); (box.querySelector('.p-bit button:not([disabled])') || box.querySelector('button'))?.focus({ preventScroll: true }); }); }

/** After a defence: tokens, a sacrifice and, for a ship, more Heat. o: { attack, defence, at, ship: { heat, max }, 
 * give: what there is to give up, [[id, words]] (or keep: how many Improvements), ex: extras() to tick, tr: { tough, worse } of whoever is hit }. done({ at, level, by, lost: which one was given up }) */
function harm(box, o, done) {
  let spent = 0, lost = '', soft = 0; const on = new Set(), d = add(box, ''), sh = o.ship, give = o.give || ((o.keep ?? 1) > 0 ? [['1', sh ? 'a part of the ship' : 'an Improvement']] : []), hot = () => !!sh && sh.heat >= sh.max, def = () => o.defence + exSum(o.ex, on) + spent, tr = (!sh && o.tr) || {}, out = () => hit(o.attack, def(), { ...tr, sacrificed: !!lost, softer: soft, hot: hot() });
  const why = () => (o.attack <= def() || lost ? '' : [tr.worse ? `Your species is hit ${tr.worse} worse.` : '', tr.tough ? `Tough takes ${tr.tough} off, though by 1 always stays.` : ''].filter(Boolean).join(' '));
  const draw = () => { const h = out(), left = o.at - spent; d.innerHTML = `<div class="ts-result ${h.level ? 'bad' : 'good'}" role="status"><p><b>${o.attack} against ${def()}${h.by > 0 ? `: beaten by ${h.by}` : ''}</b></p>${why() ? `<p class="hint">${why()}</p>` : ''}${woundHtml(h.level, !!sh)}${sh ? `<p>Heat Meter ${sh.heat + soft} of ${sh.max}${hot() ? '. It’s full, so it counts one level worse.' : ''}</p>` : ''}</div>${exHtml(o.ex, on)}
      <p class="ts-line">${h.by > 0 || spent ? btn(`data-t="1" ${left > 0 ? '' : 'disabled'}`, 'Spend a token: +1') : ''}${spent ? btn('data-t="-1"', 'Take one back') : ''}<span class="hint">${plural(left, 'token')} left</span>${sh && !hot() && h.level > 0 && !lost && sh.heat + soft < sh.max ? btn('data-s="1"', '1 more Heat: one level lighter') : ''}${soft ? btn('data-s="-1"', 'Less Heat') : ''}${lost ? btn(`data-l="${lost}"`, 'Don’t sacrifice it') : h.by > 1 || h.level > 1 ? give.map(([k, n]) => btn(`data-l="${k}"`, `Sacrifice ${esc(n)}`)).join('') : ''}</p><p>${btn('data-k="1"', `Keep it${h.by > 0 ? ': +1 token' : ''}`, 'primary')}</p>`; };
  draw(); if (o.focus !== false) d.querySelector('[data-k]').focus({ preventScroll: true }); exWatch(d, o.ex, on, draw); choose(d, b => { const x = b.dataset; if (x.t) spent = Math.max(0, spent + Number(x.t)); if (x.s) soft = Math.max(0, soft + Number(x.s)); if (x.l) { lost = lost ? '' : x.l; soft = 0; } if (x.k) { const h = out(); if (sh) sh.heat = Math.min(sh.max, sh.heat + soft); d.querySelectorAll(':scope > p, .ts-ticks').forEach(p => p.remove()); return done({ at: o.at - spent + (h.by > 0 ? 1 : 0), level: h.level, by: h.by, lost }); } draw(); refocus(d, x.t ? `[data-t="${x.t}"]` : x.s ? `[data-s="${x.s}"]` : '[data-l]'); });
}
/** Someone attacks, you pick Grit or Flight. o: { foe: their roll, name, at, stat (when it's no choice), keep, pen: taken off because you're injured }.
 * The bare die is what explodes, until it's as much as the attack; bonuses come after, as in the dice window. */
function defend(box, o, X, done) {
  const go = k => { const x = X.stat(k), b = x.bonus - (o.pen || 0); roll(box, { sides: x.die, name: `Your ${STATS[k]}`, target: o.foe.sum }, r => { if (b) add(box, `<p class="hint">With your ${signed(b)}.</p>`); harm(box, { attack: o.foe.sum, defence: r.sum + b, at: o.at, keep: o.keep, ex: X.ex(k), tr: X.tr }, done); }); }, says = `<p class="ts-dice"><span><small>${esc(o.name)}</small><b>${face(o.foe)}</b></span></p>`;
  if (o.stat) { add(box, says); return go(o.stat); }
  const a = add(box, `${says}<p>What do you do?</p><p class="ts-line">${['grit', 'flight'].map(k => btn(`data-k="${k}"`, `${k === 'grit' ? 'Stand and take it' : 'Get out of the way'}: ${STATS[k]} d${X.stat(k).die}${X.stat(k).bonus ? ` ${signed(X.stat(k).bonus)}` : ''}`)).join('')}</p>`); a.querySelector('button').focus({ preventScroll: true }); choose(a, b => { a.innerHTML = says; go(b.dataset.k); });
}
/** You attack somebody who tries not to be hit. o: { guard: their die, name, at, focus, pen }. done({ by, level, at }) */
function attack(box, o, X, done) {
  const them = rollDice([{ sides: o.guard }]).dice[0], x = X.stat('fight'), ex = X.ex('fight'), bon = x.bonus - (o.pen || 0); add(box, `<p class="ts-dice"><span><small>${esc(o.name)} d${o.guard}</small><b>${face(them)}</b></span></p>`);
  roll(box, { sides: x.die, name: 'Your Fight', target: them.sum + 1, focus: o.focus }, r => {
    let spent = 0; const on = new Set(), d = add(box, ''), sum = () => r.sum + bon + exSum(ex, on) + spent, out = () => hit(sum(), them.sum), draw = () => { const h = out(), n = sum(); d.innerHTML = `${bon ? `<p class="hint">With your ${signed(bon)}.</p>` : ''}<div class="ts-result ${h.by > 0 ? 'good' : 'bad'}" role="status"><p><b>${n} against ${them.sum}: ${h.by > 0 ? `you hit, by ${h.by}` : h.by ? `you miss, by ${-h.by}` : 'a tie, so no harm done'}</b></p>${h.by > 0 ? woundHtml(h.level) : ''}</div>${exHtml(ex, on)}<p class="ts-line">${btn(`data-t="1" ${o.at - spent > 0 ? '' : 'disabled'}`, 'Spend a token: +1')}${spent ? btn('data-t="-1"', 'Take one back') : ''}<span class="hint">${plural(o.at - spent, 'token')} left</span></p><p>${btn('data-k="1"', `Keep it${h.by > 0 ? '' : ': +1 token'}`, 'primary')}</p>`; };
    draw(); d.querySelector('[data-k]').focus({ preventScroll: true }); exWatch(d, ex, on, draw); choose(d, b => { if (b.dataset.k) { const h = out(); d.querySelectorAll(':scope > p, .ts-ticks').forEach(p => p.remove()); return done({ by: h.by, level: h.level, at: o.at - spent + (h.by > 0 ? 0 : 1) }); } spent = Math.max(0, spent + Number(b.dataset.t)); draw(); refocus(d, `[data-t="${b.dataset.t}"]`); });
  });
}
/**
 * A whole fight. D: { at, keep, start, foes: [{ id, name, die, guard }], look, talk, tank (numbers to reach), does: [{ id, name, why }], says: { cover, seen, ... }, ends: { id: text }, also: { won, boom, talked: what you still did in the round in which you went down } }
 * Everything in a round happens at once: first all the rolls, then what came of them.
 */
function duel(box, D, X) {
  const LIST = ['graze', 'hurt'], start = () => {
    const st = { at: D.at, keep: D.keep, round: 1, level: 0, cover: false, seen: false, pen: 0, foes: D.foes.map(f => ({ ...f, out: false, late: false })) }; box.innerHTML = '<p class="p-top ts-line"></p>';
    const up = () => st.foes.filter(f => !f.out), top = () => { box.querySelector('.p-top').innerHTML = `<span>Round <b>${Math.min(3, st.round)}</b> of 3 at most</span><span><b>${plural(st.at, 'token')}</b></span><span>You: <b>${esc(TS.wounds[st.level]?.name || '')}</b>${st.pen ? `, −${st.pen} on your rolls` : ''}</span><span>${up().map(f => esc(f.name)).join(', ') || 'Nobody'} still fighting</span>`; };
    const tell = (t, who = 'The GM tells it') => { const d = add(box, `<div class="p-said"><p class="p-who">${esc(who)}</p>${md(t)}</div>`); d.tabIndex = -1; d.focus({ preventScroll: true }); return d; };
    const end = (id, also) => { top(); const d = tell(`${D.ends[id]}${also ? `\n\n${D.also[also]}` : ''}`); d.dataset.end = id; again(box, `It took ${plural(Math.min(3, st.round), 'round')}. You ended with ${plural(st.at, 'token')}: ${esc((TS.wounds[st.level]?.name || '').toLowerCase())}.`, start); };
    /** Everyone who can shoots, one after the other, and each is a defence of its own. */
    const shots = (stat, then) => { const from = up().filter(f => !f.wait).slice(0, st.cover ? 1 : 9); let worst = 0, i = 0; if (st.cover && up().filter(f => !f.wait).length > 1) add(box, `<p>${esc(D.says.cover)}</p>`); for (const f of up()) if (f.wait) add(box, `<p>${esc(f.name)}: ${esc(D.says.wait)}</p>`);
      const next = () => { const f = from[i++]; if (!f) return then(worst); const foe = rollDice([{ sides: f.die }]).dice[0]; defend(box, { foe, name: `${f.name}: Fight d${f.die}`, at: st.at, stat, keep: st.keep, pen: st.pen }, X, z => { st.at = z.at; if (z.lost) st.keep--; worst = Math.max(worst, z.level); top(); next(); }); }; next(); };
    const after = (did, r) => shots(did === 'dive' || did === 'run' ? 'flight' : null, worst => {
      st.level = Math.max(st.level, worst); if (r.foe) { if (r.level > 1) r.foe.out = true; else if (r.level === 1) r.foe.late = true; } const got = r.ok && did === 'tank' ? 'boom' : r.ok && did === 'talk' ? 'talked' : up().length ? '' : 'won'; if (worst > 2) return end(worst > 3 ? 'dead' : 'down', got); if (got) return end(got); if (did === 'run') return end(worst ? 'chased' : 'away');
      const says = [worst ? D.says[LIST[worst - 1]] : D.says.fine]; if (r.foe) says.push(`${r.foe.name}: ${r.foe.out ? D.says.out : r.level ? D.says.grazed : D.says.missed}`); if (did === 'look') says.push(r.ok ? D.says.seen : D.says.unseen); if (did === 'tank') says.push(D.says.untank); if (did === 'talk') says.push(D.says.untalked); if (did === 'dive') says.push(worst ? D.says.uncovered : D.says.covered);
      if (st.level > 1 && !st.pen) { st.pen = 1; says.push(D.says.pen); } st.cover = did === 'dive' && !worst; if (did === 'look' && r.ok) st.seen = true; for (const f of st.foes) { f.wait = f.late; f.late = false; } if (++st.round > 3) { top(); add(box, `<p>${says.map(esc).join('</p><p>')}</p>`); return end('draw'); } tell(says.join('\n\n'), 'All the rolls are in, so now you tell it together'); turn();
    });
    const turn = () => {
      top(); const list = D.does.filter(o => (o.id === 'tank' ? st.seen : o.id === 'look' ? !st.seen : o.id === 'dive' ? !st.cover : true)), p = add(box, `<p><b>Round ${st.round}. What do you do?</b></p><p class="ts-line">${list.map(o => btn(`data-do="${o.id}"`, esc(o.name))).join('')}</p>`);
      choose(p, b => {
        const o = D.does.find(q => q.id === b.dataset.do); p.innerHTML = `<p><b>You: ${esc(o.name)}</b></p><p class="hint">${esc(o.why)}</p>`; const num = { look: [['brains', 'grit'], D.look], talk: [['charm'], D.talk], tank: [['fight'], D.tank] }[o.id];
        if (num) {
          const go = k => { const x = X.stat(k); check(box, { sides: x.die, bonus: x.bonus - st.pen, n: num[1], at: st.at, flaw: X.flaw, ex: X.ex(k), name: `Your ${STATS[k]}` }, z => { st.at = z.at; top(); after(o.id, z); }); }, says = `<p>The number is <b>${num[1]}</b>.</p>`; if (num[0].length < 2) { add(box, says); return go(num[0][0]); }
          const w = add(box, `${says}<p class="ts-line">${num[0].map(k => btn(`data-k="${k}"`, `${STATS[k]} d${X.stat(k).die}`)).join('')}</p>`); w.querySelector('button').focus({ preventScroll: true }); return choose(w, q => { w.innerHTML = says; go(q.dataset.k); });
        }
        if (o.id !== 'shoot') return after(o.id, {});
        const at = f => attack(box, { guard: f.guard, name: `${f.name} dives: Flight`, at: st.at, pen: st.pen }, X, z => { st.at = z.at; top(); after('shoot', { foe: f, level: z.level }); }), who = up(); if (who.length === 1) return at(who[0]);
        const w = add(box, `<p>At whom?</p><p class="ts-line">${who.map((f, i) => btn(`data-w="${i}"`, esc(f.name))).join('')}</p>`); w.querySelector('button').focus({ preventScroll: true }); choose(w, q => { const f = who[Number(q.dataset.w)]; w.innerHTML = `<p>At ${esc(f.name)}.</p>`; at(f); });
      });
    }; tell(D.start); turn();
  }; const d = add(box, `<p class="hint">${esc(X.says)}</p><p>${btn('data-n="1"', 'Begin', 'primary')}</p>`); choose(d, start);
}
/** A shot at the ship. st: { heat, max, at, gone: parts given up } goes on from shot to shot. Every part of a new ship has one step, so giving that up is the end of it. */
function volley(box, s, st, X, done) {
  const foe = rollDice([{ sides: s.fight }, { sides: s.gun }]), free = st.max - st.heat, x = X.stat('flight'), gone = (st.gone ||= []), part = p => nameOf('shipimps', p) || p, d = add(box, `<p>They fire. Together that’s <b>${foe.total}</b>.</p><p class="ts-dice">${foe.dice.map((q, i) => `<span><small>${i ? 'Their gun’s die' : 'Their gunner’s Fight'} d${q.sides}</small><b>${face(q)}</b></span>`).join('')}</p>${foe.dice.some(q => q.rolls.length > 1) ? '<p class="hint">One of their dice showed its highest number, so it was rolled again and added up.</p>' : ''}<p>Heat Meter <b>${st.heat} of ${st.max}</b></p><p class="ts-line">${[['shields', 'Shields', 1], ['thrusters', 'Thrusters', 1], ['both', 'Both', 2]].map(([k, n, h]) => btn(`data-w="${k}" ${free < h || gone.includes(k) || (k === 'both' && gone.length && gone.some(q => q !== 'turrets')) ? 'disabled' : ''}`, `Flight and ${n.toLowerCase()}: +${h} Heat`)).join('')}${btn('data-w="none"', 'Only Flight: no Heat')}</p>${gone.length ? `<p class="hint">Given up: ${gone.map(p => esc(part(p))).join(', ')}.</p>` : ''}${free < 1 ? '<p class="bad">The meter is full: parts that need Heat don’t work.</p>' : ''}`);
  if (box.children.length > 2) d.querySelector('button:not([disabled])').focus({ preventScroll: true });
  choose(d, b => {
    shut(d); const w = b.dataset.w, parts = w === 'both' ? ['shields', 'thrusters'] : w === 'none' ? [] : [w], list = [{ sides: x.die, name: 'Flight' }, ...parts.map(p => ({ sides: X.ship[p], name: nameOf('shipimps', p) || p }))], go = add(box, `<p class="ts-line">${btn('data-r="1"', `Roll ${list.map(q => `d${q.sides}`).join(' and ')}`, 'primary')}<label class="p-own">Or roll your own. Together they show <input type="number" min="${list.length}" max="200" inputmode="numeric"></label>${btn('data-r="own"', 'Use it')}</p><p class="hint">If you roll your own: the highest number on a die explodes while you’re still under ${foe.total}.</p>`); go.querySelector('button').focus({ preventScroll: true });
    choose(go, q => { const own = Number(go.querySelector('input').value); if (q.dataset.r === 'own' && !(own >= list.length)) return go.querySelector('input').focus(); const r = q.dataset.r === 'own' ? null : rollDice(list, foe.total); shut(go); go.innerHTML = r ? `<p class="ts-dice">${r.dice.map(y => `<span><small>${esc(y.name)} d${y.sides}</small><b>${face(y)}</b></span>`).join('')}</p>` : `<p>You rolled <b>${own}</b>.</p>`;
      st.heat = Math.min(st.max, st.heat + parts.length); harm(box, { attack: foe.total, defence: (r ? r.total : own) + x.bonus, at: st.at, ship: st, ex: X.ex('flight'), give: ['shields', 'thrusters', 'turrets'].filter(p => !gone.includes(p)).map(p => [p, `the ${part(p).toLowerCase()}`]) }, z => { st.at = z.at; if (z.lost) gone.push(z.lost); done(z); }); });
  });
}
/** The made-up scene: nodes with a choice, a roll or a shot at the ship. */
function scene(box, S, X) {
  const start = () => {
    const st = { at: S.tokens, heat: 0, max: S.heat, gauge: 0 }; box.innerHTML = '<p class="p-top ts-line"></p>'; const top = () => { box.querySelector('.p-top').innerHTML = `<span><b>${plural(st.at, 'token')}</b></span><span>Heat <b>${st.heat} of ${st.max}</b></span><span>${esc(S.gauge.name)} <b>${st.gauge} of ${S.gauge.size}</b></span>`; };
    const go = id => {
      const n = S.nodes[id]; if (n.gain) st.at += n.gain; if (n.fill) st.gauge = Math.min(S.gauge.size, st.gauge + n.fill); top(); const d = add(box, `<div class="p-said ${n.who === 'You' ? 'me' : ''}"><p class="p-who">${esc(n.who === 'You' ? 'You tell it' : 'The GM tells it')}</p>${md(n.t)}${n.gain ? `<p class="hint">+${plural(n.gain, 'token')}, to get you started.</p>` : ''}${n.fill ? '<p class="hint">The gauge fills by one.</p>' : ''}</div>`); d.tabIndex = -1; d.focus({ preventScroll: true });
      if (n.pick) { const p = add(box, `<p class="ts-line">${n.pick.map(([t, to]) => btn(`data-to="${to}"`, esc(t), n.pick.length === 1 ? 'primary' : '')).join('')}</p>`); choose(p, b => { p.innerHTML = `<p class="hint">You: ${b.innerHTML}</p>`; go(b.dataset.to); }); }
      if (n.roll) {
        const r = n.roll, with1 = k => { const x = X.stat(k); check(box, { sides: x.die, bonus: x.bonus, n: r.n, at: st.at, half: !!r.plan, flaw: X.flaw, ex: X.ex(k), name: STATS[k] }, z => { st.at = z.at; go(z.ok ? r.good : r.bad); }); }, opts = [r.stat, ...(r.or || [])], says = `<p>The number is <b>${r.n}</b>.</p>`;
        if (opts.length === 1) { add(box, says); with1(r.stat); } else { const p = add(box, `${says}<p class="ts-line">${opts.map(k => btn(`data-k="${k}"`, `${STATS[k]} d${X.stat(k).die}`)).join('')}</p>`); choose(p, b => { p.innerHTML = `<p>The number is <b>${r.n}</b>. You use ${STATS[b.dataset.k]}.</p>`; with1(b.dataset.k); }); }
      }
      if (n.volley) volley(box, n.volley, st, X, z => { top(); go(z.level ? n.volley.bad : n.volley.good); }); if (n.end) again(box, `You ended with ${plural(st.at, 'token')}, ${st.heat} Heat and ${st.gauge} of ${S.gauge.size} on the gauge.`, start);
    }; go(S.start);
  }; const d = add(box, `<p class="hint">${esc(X.says)}</p><p>${btn('data-n="1"', 'Begin', 'primary')}</p>`); choose(d, start);
}

/** Puts a practice on the page. o: { char: the reader's own character or null, spare: a made-up one, scene } */
export function practise(box, s, { char, spare, scene: sc, duel: D }) {
  const c = char || syncSpecies(fresh({ ...spare, imps: [], made: true })), stat = k => { const x = statOf(c, k); return { die: x.die || 8, bonus: x.bonus }; }, parts = shipParts({ parts: startParts() }), die = id => parts.find(p => p.id === id)?.die || 4;
  const X = { stat, dice: Object.keys(STATS).map(k => ({ k, ...stat(k) })), at: 1, says: char ? `You’re rolling as ${c.name || 'your own character'}, with your own dice.` : `You’re rolling as ${c.name}, a made-up character. Make your own and these turn into your dice.`, ship: { shields: die('shields'), thrusters: die('thrusters'), max: heatMax(parts) }, scene: sc, duel: D, flaw: c.flaw || true, ex: k => extras(c, k), tr: { tough: levelNow(c, 'tough') > 0 ? 3 : 0, worse: traitsOf(c).reduce((a, t) => a + (t.hurt || 0), 0) } };
  if (Object.hasOwn(PLAY, s.k)) PLAY[s.k](box, s, X);
}
export const PLAYS = Object.keys(PLAY);
