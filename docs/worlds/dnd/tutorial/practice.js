// The practice in the D&D training book: dice to roll, questions with an explained answer, death saves, and one small adventure to play.
// practice(host, w, done): w says which kind (its "k"). done() is called once, when the reader has finished it. The rules numbers are those of rules/lookup.json.
import { esc } from '../../../js/shared/text.js';
import * as B from './battle.js';

export const die = (n, rnd = Math.random) => 1 + Math.floor(rnd() * n);
export const sum = l => l.reduce((a, b) => a + b, 0);
export const plus = n => (n < 0 ? `− ${-n}` : `+ ${n}`);
/** A d20 roll worked out. adv: 1 Advantage, -1 Disadvantage. attack: a natural 20 always hits and a natural 1 always misses; a check has no such rule. */
export function test({ mod = 0, dc = 10, adv = 0, attack = false }, rnd = Math.random) {
  const all = adv ? [die(20, rnd), die(20, rnd)] : [die(20, rnd)], d = adv > 0 ? Math.max(...all) : Math.min(...all), total = d + mod;
  return { all, d, total, crit: attack && d === 20, ok: attack && d === 20 ? true : attack && d === 1 ? false : total >= dc };
}
/** One death save added to a count { ok, bad }. */
export function deathSave(was, d) {
  const o = { ...was, up: d === 20 }; if (d === 20) return o; if (d >= 10) o.ok++; else o.bad = Math.min(3, o.bad + (d === 1 ? 2 : 1)); return o;
}
/** One round of the practice fight: what the reader does, then what the goblin does. s: { hp, foe, wind } */
export function round(s, rnd = Math.random) {
  const o = { ...s }, said = [], a = test({ mod: 5, dc: 15, attack: true }, rnd);
  if (a.ok) { const d = Array.from({ length: a.crit ? 4 : 2 }, () => die(6, rnd)), n = sum(d) + 3; o.foe = Math.max(0, o.foe - n); said.push(`You rolled ${a.d} + 5 = **${a.total}** against AC 15: ${a.crit ? 'a natural 20, a critical hit, so the damage dice are rolled twice' : 'a hit'}. Damage ${d.join(' + ')} + 3 = **${n}**.`); }
  else { o.foe = Math.max(0, o.foe - 3); said.push(`You rolled ${a.d} + 5 = **${a.total}** against AC 15: a miss. Maren’s greatsword has the Graze mastery, so a miss still does her Strength modifier: **3** damage.`); }
  if (!o.foe) { said.push('The goblin drops its scimitar and goes down.'); return { s: o, said }; }
  const g = test({ mod: 4, dc: 16, attack: true }, rnd), n = g.ok ? sum(Array.from({ length: g.crit ? 2 : 1 }, () => die(6, rnd))) + 2 : 0; o.hp = Math.max(0, o.hp - n);
  said.push(`The goblin has ${o.foe} Hit Points left. It rolls ${g.d} + 4 = **${g.total}** against your AC 16: ${g.ok ? `${g.crit ? 'a critical hit' : 'a hit'} for **${n}** damage` : 'a miss'}.`); return { s: o, said };
}

export const mark = t => { const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); return String(t || '').split(/\n\n+/).map(p => (/^- /.test(p) ? `<ul>${p.split('\n').map(l => `<li>${inline(l.replace(/^- /, ''))}</li>`).join('')}</ul>` : `<p>${inline(p)}</p>`)).join(''); };
const d20 = (n, off = false) => `<span class="dl-die${off ? ' off' : ''}${n === 20 ? ' top' : n === 1 ? ' low' : ''}"><b>${n}</b></span>`, dice = r => { let used = false; return r.all.map(n => { const on = n === r.d && !used; used ||= on; return d20(n, !on); }).join(''); };

const KINDS = {
  /** { say, mod, dc, adv, attack, yes, no, what } */
  roll(host, w, done) {
    host.innerHTML = `${mark(w.say)}<p><button type="button" class="btn primary">Roll ${w.adv ? 'two d20s' : 'a d20'}</button></p><details class="dl-own"><summary>I have my own dice</summary><form autocomplete="off"><label>${w.adv ? `Roll two, and type the ${w.adv > 0 ? 'higher' : 'lower'} one` : 'Type what your d20 shows'} <input type="number" name="n" min="1" max="20" inputmode="numeric" required></label> <button class="btn">That’s my roll</button></form></details><div class="dl-out" aria-live="polite"></div>`; const b = host.querySelector('button');
    host.querySelector('form').onsubmit = e => { e.preventDefault(); const d = Number(new FormData(e.target).get('n')); show({ all: [d], ...test({ ...w, adv: 0 }, () => (d - 0.5) / 20) }); };
    b.onclick = () => show(test(w)); const show = r => { host.querySelector('.dl-out').innerHTML = `<div class="dl-dice">${dice(r)}</div><p>${r.all.length > 1 ? `${w.adv > 0 ? 'The higher' : 'The lower'} one counts: ${r.d}. ` : ''}${r.d} ${plus(w.mod || 0)} = <b>${r.total}</b> against ${w.attack ? 'AC' : 'DC'} ${w.dc}. <b>${r.ok ? (w.attack ? 'It hits.' : 'It works.') : w.attack ? 'It misses.' : 'It doesn’t work.'}</b>${r.crit ? ' A natural 20: a critical hit!' : ''}</p>${mark(r.ok ? w.yes : w.no)}`; b.textContent = 'Roll again'; done(); };
  },
  /** { q, a: [[answer, right, why]] } */
  pick(host, w, done) {
    host.innerHTML = `<fieldset class="dl-quiz"><legend>${esc(w.q)}</legend>${w.a.map(([t], i) => `<button type="button" class="dl-ans" data-i="${i}">${esc(t)}</button>`).join('')}</fieldset><div class="dl-out" aria-live="polite"></div>`;
    host.onclick = e => { const b = e.target.closest('.dl-ans'); if (!b) return; const [, ok, why] = w.a[b.dataset.i]; b.classList.add(ok ? 'yes' : 'no'); host.querySelector('.dl-out').innerHTML = `<p><b>${ok ? 'Yes.' : 'Not quite.'}</b> ${esc(why)}</p>`; if (ok) done(); };
  },
  /** { q, answer, why } */
  sum(host, w, done) {
    host.innerHTML = `<form class="dl-sum" autocomplete="off"><label>${esc(w.q)} <input type="number" name="n" inputmode="numeric" required></label> <button class="btn primary">Check</button> <button type="button" class="linklike">Show me</button></form><div class="dl-out" aria-live="polite"></div>`;
    const out = host.querySelector('.dl-out'), tell = first => { out.innerHTML = `<p><b>${first}</b> ${esc(w.why)}</p>`; done(); };
    host.querySelector('form').onsubmit = e => { e.preventDefault(); if (Number(new FormData(e.target).get('n')) === w.answer) tell('That’s it.'); else out.innerHTML = '<p>Not that. Try again, or press “Show me”.</p>'; }; host.querySelector('.linklike').onclick = () => tell(`It’s ${w.answer}.`);
  },
  death(host, w, done) {
    let s = { ok: 0, bad: 0 }; host.innerHTML = `${mark(w.say)}<p><button type="button" class="btn primary">Roll a death save</button></p><div class="dl-out" aria-live="polite"></div>`; const b = host.querySelector('button'), out = host.querySelector('.dl-out');
    b.onclick = () => { if (s.up || s.ok >= 3 || s.bad >= 3) s = { ok: 0, bad: 0 }; const d = die(20); s = deathSave(s, d); const end = s.up ? 'A natural 20: you’re back up with 1 Hit Point.' : s.ok >= 3 ? 'Three successes: you’re Stable. Still at 0 Hit Points, but no more rolling.' : s.bad >= 3 ? 'Three failures: the character dies. In a real game a friend would have had some turns to help.' : '';
      out.innerHTML = `<div class="dl-dice">${d20(d)}</div><p>${d === 1 ? 'A natural 1 counts as two failures. ' : ''}Successes: <b>${s.ok}</b> of 3. Failures: <b>${s.bad}</b> of 3. ${end}</p>`; b.textContent = end ? 'Start again' : 'Next turn: roll again'; if (end) done(); };
  },
  /** { start, nodes: { id: { t, go: [{ n, to } or { n, mod, dc, adv, yes, no }], fight, end } } } */
  scene(host, w, done) {
    let s = { hp: 12, foe: 10, wind: 2 }, shown = 0; host.innerHTML = '<div class="dl-scene" aria-live="polite"></div>'; const log = host.firstElementChild;
    const add = html => { log.querySelectorAll('.dl-go').forEach(x => x.remove()); log.insertAdjacentHTML('beforeend', html); if (shown++) log.lastElementChild.scrollIntoView({ block: 'nearest' }); };
    const buttons = l => { add(`<p class="dl-go">${l.map((g, i) => `<button type="button" class="btn${i ? '' : ' primary'}" data-i="${i}">${esc(g.n)}</button>`).join(' ')}</p>`); log.lastElementChild.onclick = e => { const b = e.target.closest('button'); if (b) l[b.dataset.i].f(); }; };
    const fight = to => buttons([{ n: 'Swing the greatsword', f() { const r = round(s); s = r.s; add(`<div>${mark(r.said.join('\n\n'))}<p class="hint">You: ${s.hp} of 12 HP. Goblin: ${s.foe} of 10 HP.</p></div>`); if (!s.foe) go(to.win); else if (!s.hp) go(to.down); else fight(to); } }, ...(s.wind && s.hp < 12 ? [{ n: `Second Wind first (${s.wind} left)`, f() { const d = die(10); s = { ...s, wind: s.wind - 1, hp: Math.min(12, s.hp + d + 1) }; add(`<div>${mark(`Second Wind is a Bonus Action, so you can still attack this turn. ${d} + 1 = **${d + 1}** Hit Points back: you have ${s.hp}.`)}</div>`); swing(to); } }] : [])]);
    const swing = to => { const keep = s.wind; s.wind = 0; fight(to); s.wind = keep; };      // one Bonus Action a turn
    function go(id) {
      const n = w.nodes[id]; add(`<div>${mark(n.t)}</div>`); if (n.fight) return fight(n.fight); if (n.end) { done(); return buttons([{ n: 'Play it again', f() { s = { hp: 12, foe: 10, wind: 2 }; log.innerHTML = ''; go(w.start); } }]); }
      buttons(n.go.map(g => ({ n: g.n, f() { if (g.to) return go(g.to); const r = test(g); add(`<div><p><i>${esc(g.n)}</i></p><div class="dl-dice">${dice(r)}</div><p>${r.d} ${plus(g.mod)} = <b>${r.total}</b> against DC ${g.dc}: ${r.ok ? 'a success' : 'a failure'}.</p></div>`); go(r.ok ? g.yes : g.no); } })));
    }
    go(w.start);
  },
  /** The whole practice battle of battle.js. */
  battle(host, w, done) {
    let s, shown = 0; host.innerHTML = '<div class="dl-scene" aria-live="polite"></div>'; const log = host.firstElementChild;
    const add = html => { log.querySelectorAll('.dl-go').forEach(x => x.remove()); log.insertAdjacentHTML('beforeend', html); if (shown++) log.lastElementChild.scrollIntoView({ block: 'nearest' }); };
    const look = f => (f.hp <= 0 ? 'gone' : f.hp <= f.max / 2 ? 'Bloodied' : f.hp < f.max ? 'hurt' : 'unhurt'), him = () => (s.his.bad >= 3 ? 'dead' : s.ally ? `${s.ally} of 10 HP` : s.his.ok >= 3 ? 'at 0, Stable' : 'at 0'), press = (l, f) => { add(`<div class="dl-go">${l}</div>`); log.lastElementChild.onclick = e => { const b = e.target.closest('button'); if (b) f(b); }; };
    const turn = () => {
      if (s.end) { add(`<div>${mark(B.ENDINGS[s.end])}</div>`); done(); return press('<p><button type="button" class="btn">Fight it again</button></p>', start); }
      const l = B.choices(s); press(`<p class="dl-now"><b>Round ${s.round}.</b> You: <b>${s.hp} of 12 HP</b>. Oskar: ${him()}. ${s.foes.map(f => `${esc(f.n[0].toUpperCase() + f.n.slice(1))}: ${look(f)}`).join('. ')}.</p><p class="hint">${esc(B.tip(s))}</p><p>${l.map((c, i) => `<button type="button" class="btn${i ? '' : ' primary'}" data-i="${i}">${esc(c.n)}</button>`).join(' ')}</p>`, b => { const c = l[b.dataset.i], r = B.act(s, c); s = r.s; add(`<div><p><i>${esc(c.n)}</i></p>${mark(r.said.join('\n\n'))}</div>`); turn(); });
    };
    function start() { s = B.fresh(); log.innerHTML = ''; add(`<div>${mark(w.t)}</div>`); turn(); } start();
  },
};
export function practice(host, w, done) { let told = false; host.classList.add('dl-prac'); KINDS[w.k](host, w, () => { if (!told) { told = true; done(); } }); }
export const kinds = Object.keys(KINDS);
