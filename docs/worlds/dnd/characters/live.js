// What a character has left right now: Hit Points, spell slots, uses, charges, conditions, death saves and rests.
// It's kept apart from the character (an item of kind n, see savedrules.js), so a player can take damage while the DM changes something else,
// and both can write it: two changes at once add up. The sheet, the party page and a running fight all show it with panel(). tests/test_live.mjs checks the sums.
import { esc } from '../../../js/shared/text.js';
import { ABIL_NAME, signed } from './rules.js';
import { ask, say, icon, menu } from '../../../js/shared/ui.js';
import { book, newId } from '../../../js/shared/saved.js';
import { cloud } from '../../../js/shared/cloud.js';
import { slug } from '../spells/spells.js';
import { tidy as tidyItem, looks } from '../../../js/shared/savedrules.js';

export const CONDITIONS = ['Blinded', 'Charmed', 'Deafened', 'Frightened', 'Grappled', 'Incapacitated', 'Invisible', 'Paralyzed', 'Petrified', 'Poisoned', 'Prone', 'Restrained', 'Stunned', 'Unconscious'];
const EMPTY = tidyItem('n', {}), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const WORDS = { once: 1, one: 1, twice: 2, two: 2, three: 3, four: 4, five: 5, six: 6 };
export const d20 = () => 1 + Math.floor(Math.random() * 20), die = n => 1 + Math.floor(Math.random() * n);
/** Rolls "1d6+1", "2d4", "1d4 + 3" or a plain number. */
export const roll = (t, rnd = die) => { let n = 0; for (const [, sign, a, b, c] of String(t).replace(/−/g, '-').matchAll(/([+-]?)\s*(?:(\d*)d(\d+)|(\d+))/g)) { let v = Number(c) || 0; if (b) for (let i = 0; i < (Number(a) || 1); i++) v += rnd(Number(b)); n += sign === '-' ? -v : v; } return n; };

// ---------------------------------------------------------------- the sums, with nothing about the page
/** When something comes back, from the note beside it. Without a word about it, a Long Rest. */
export function comesBack(note) {
  const t = String(note || '').toLowerCase(); return /(regain one|one back|regain 1)[^.;]*short/.test(t) ? 'one' : /short( |$)|per rest/.test(t) ? 'short' : 'long';
}
/** Everything a character can use up: slots, abilities, free castings and charges. s: from Rules.resolve(). */
export function supplies(s) {
  const slots = s.slots.map((n, i) => ({ l: i + 1, n })).filter(x => x.n), pl = s.pact ? slots.pop() : s.pactSlots ? s.pactSlots.map((n, i) => ({ l: i + 1, n })).filter(x => x.n).pop() : null;
  const uses = s.resources.filter(r => typeof r.v === 'number' && r.v > 0).map(r => ({ n: r.n, max: r.v, note: r.note || '', back: comesBack(r.note) }));
  for (const x of s.spells) { if (!x.free || !x.l) continue; const t = x.free.toLowerCase(), m = /(\d+) times?|(once|twice|one|two|three|four|five|six)\b/.exec(t); if (!m || /at will/.test(t)) continue; const n = `${x.n} (free)`; if (!uses.some(u => u.n === n)) uses.push({ n, max: Number(m[1]) || WORDS[m[2]], note: `cast without a slot, ${x.free}`, back: comesBack(x.free), spell: x.n }); }
  return { slots: s.pact ? [] : slots, pact: pl || null, uses, dice: Object.entries(s.tracks.reduce((o, t) => ({ ...o, [t.hd]: (o[t.hd] || 0) + t.level }), {})).map(([d, n]) => ({ d: Number(d), n })).sort((a, b) => b.d - a.d), charges: s.charges || [] };
}
export const maxHp = (s, d) => Math.max(1, s.hp + d.more), hpNow = (s, d) => Math.max(0, maxHp(s, d) - d.dmg);
/** Damage: temporary Hit Points go first. At 0 it's a failed death save instead. Says what else happens. */
export function hurt(s, d, n, crit = false) {
  const o = structuredClone(d), max = maxHp(s, d), was = hpNow(s, d), out = { d: o, said: '' }; if (!(n > 0)) return out; const soak = Math.min(o.temp, n), left = n - soak; o.temp -= soak;
  if (d.conc) out.save = Math.min(30, Math.max(10, Math.floor(n / 2)));
  if (!left) return out;
  if (!was) { if (left >= max) { o.bad = 3; out.said = 'That much damage at 0 Hit Points kills outright.'; } else { o.bad = Math.min(3, o.bad + (crit ? 2 : 1)); out.said = o.bad === 3 ? 'That’s the third failed death save.' : 'That counts as a failed death save.'; } delete out.save; return out; }
  o.dmg = Math.min(max, max - was + left); if (left >= was) { o.conc = ''; delete out.save; if (left - was >= max) { o.bad = 3; out.said = 'The damage left over is as much as their maximum, so it kills outright.'; } else out.said = 'Down to 0 Hit Points: unconscious, and making death saves.'; } return out;
}
/** The same with how hurt they look, which is all the rest of the party gets to see. */
export const seen = (s, d) => { const { how: _, ...o } = d, how = looks(Math.min(d.dmg, maxHp(s, d)), maxHp(s, d)); return how ? { ...o, how } : o; };
export function heal(s, d, n) { const o = structuredClone(d); if (!(n > 0)) return o; if (!hpNow(s, d) || o.ok || o.bad) { o.ok = 0; o.bad = 0; } o.dmg = clamp(Math.min(d.dmg, maxHp(s, d)) - n, 0, 9999); return o; }
/** What comes back with charges at dawn: [{ n, got }], and changes d. */
export function dawn(s, d, rnd) {
  const out = []; for (const c of s.charges || []) { const used = d.chg[c.id] || 0; if (!used || !c.back || c.when === 'never') continue; const got = c.back === 'all' ? used : Math.min(used, Math.max(1, roll(c.back, rnd))); d.chg[c.id] = used - got; out.push({ n: c.n, got }); } return out;
}
/** dice: { 10: [7, 3] } the Hit Dice rolled. Every one gives at least 1. */
export function shortRest(s, d, dice = {}) {
  let o = structuredClone(d), gain = 0; const all = supplies(s); for (const [k, list] of Object.entries(dice)) for (const v of list) { gain += Math.max(1, v + s.mods.CON); o.hd[k] = (o.hd[k] || 0) + 1; }
  o = heal(s, o, gain); o.pact = 0; for (const u of all.uses) if (u.back === 'short') delete o.used[u.n]; else if (u.back === 'one' && o.used[u.n]) o.used[u.n]--; return { d: o, gain };
}
/** Everything back, one level of Exhaustion less, and charges that return at dawn. */
export function longRest(s, d, rnd) {
  const o = { ...structuredClone(d), dmg: 0, temp: 0, more: 0, slots: {}, pact: 0, used: {}, hd: {}, ok: 0, bad: 0, conc: '', tired: Math.max(0, d.tired - 1), conds: d.conds.filter(c => c !== 'Unconscious') }, back = dawn(s, o, rnd); return { d: o, back };
}
/** The slots a spell of this level can be cast with: [{ k: '3' or 'pact', l, left }] */
export function slotsFor(s, d, level) { const a = supplies(s), out = a.slots.filter(x => x.l >= level).map(x => ({ k: String(x.l), l: x.l, left: x.n - (d.slots[x.l] || 0) })); if (a.pact && a.pact.l >= level) out.push({ k: 'pact', l: a.pact.l, left: a.pact.n - d.pact }); return out.filter(x => x.left > 0).sort((x, y) => x.l - y.l); }

// ---------------------------------------------------------------- keeping it
const idOf = id => `nowis${id}`;
export const live = {
  get: id => { const it = book.get(idOf(id)); return it ? tidyItem('n', it.d) : structuredClone(EMPTY); },
  has: id => !!book.get(idOf(id)),
  /** Saves it, and gives back the way to undo that. */
  put(id, d) {
    const was = live.get(id), owner = cloud.get(id)?.owner; book.put({ id: idOf(id), kind: 'n', up: '~', see: book.me() ? 'dm' : 'none', ...(owner ? { owner } : {}), d: { ...EMPTY, ...d, to: id } }, { undo: false });
    return () => book.put({ id: idOf(id), kind: 'n', d: { ...EMPTY, ...was, to: id } }, { undo: false });
  },
  remove: id => { if (book.get(idOf(id))) book.remove(idOf(id), { undo: false }); },
  move(from, to) { const it = book.get(idOf(from)); if (it) { live.put(to, it.d); live.remove(from); } },
};
// ---- in a fight, the DM has the last word: what a player wants to do waits in their record until the DM says yes or no (tracker.js)
/** The fight this character is in, when it's a player who's looking. */
const gated = id => (book.me() === 0 ? null : book.all('r').find(r => r.d.on && r.d.list.some(x => x.char === id)) || null);
/** Asks the DM. k: what kind of thing, n and v: which one and how, text: "cast Shield with a level 1 slot". */
export function request(ch, k, text, n = '', v = '') {
  const d = live.get(ch.id), was = d.ask || []; if (was.some(x => x.k === k && x.n === n && x.v === String(v) && x.say === text)) return say('You already asked that. Your DM still has to answer.'); if (was.length >= 8) return say('Your DM still has a lot to answer. Wait for that first.');
  live.put(ch.id, { ...d, ask: [...was, { id: newId(), k, n, v: String(v), say: text }] }); say(`Asked your DM: ${text}.`); book.live(0);
}
/** One more or one less of a slot, a use or a charge. */
export function spend(s, d, k, n, v) {
  const all = supplies(s), step = (key, top) => ({ ...d, [key]: { ...d[key], [n]: clamp((d[key][n] || 0) + v, 0, top) } });
  return k === 'slot' ? step('slots', all.slots.find(x => String(x.l) === n)?.n || 0) : k === 'pact' ? { ...d, pact: clamp(d.pact + v, 0, all.pact?.n || 0) } : k === 'use' ? step('used', all.uses.find(u => u.n === n)?.max || 0) : k === 'chg' ? step('chg', all.charges.find(c => c.id === n)?.max || 0) : d;
}
/** Damage or healing from anywhere, with what follows from it. */
export function change(ch, s, kind, n, crit) {
  if (!(n > 0)) return; const d = live.get(ch.id), who = ch.name || 'They'; let said = '', undo; if (kind === 'temp') { undo = live.put(ch.id, { ...d, temp: Math.max(d.temp, n) }); if (d.temp > n) said = `Temporary Hit Points don’t add up, so ${who} keeps the ${d.temp}.`; } else if (kind === 'heal') undo = live.put(ch.id, seen(s, heal(s, d, n))); else { const h = hurt(s, d, n, crit); undo = live.put(ch.id, seen(s, h.d)); said = h.said || (h.save ? `Concentrating on ${d.conc}: a Constitution save, DC ${h.save}, or it ends.` : ''); }
  say(said || `${who}: ${kind === 'heal' ? `${n} healed` : kind === 'temp' ? `${n} temporary Hit Points` : `${n} damage`}.`, 'Undo', undo);
}

/** While el is on the page and being looked at, ask every few seconds what changed. */
export function watch(el, ms = 5000) { const t = setInterval(() => { if (!el.isConnected) return clearInterval(t); if (document.visibilityState === 'visible') book.live(ms - 500); }, ms); if (cloud.on()) book.live(1000); }

// ---------------------------------------------------------------- the panel
const pips = (n, used, act, said) => `<span class="lv-pips">${Array.from({ length: n }, (_, i) => { const gone = i >= n - used; return `<button type="button" data-lv="${act}" data-v="${gone ? -1 : 1}" class="${gone ? 'gone' : ''}" aria-label="${esc(said)} ${i + 1}: ${gone ? 'used. Give it back' : 'use it'}"></button>`; }).join('')}</span>`;
const count = (n, used, act, said) => `<span class="lv-count"><button type="button" data-lv="${act}" data-v="1" aria-label="Use one ${esc(said)}" ${used >= n ? 'disabled' : ''}>${icon('minus')}</button><b>${Math.max(0, n - used)}</b><small>of ${n}</small><button type="button" data-lv="${act}" data-v="-1" aria-label="Give back one ${esc(said)}" ${used ? '' : 'disabled'}>${icon('plus')}</button></span>`;
const left = (n, used, act, said) => (n <= 6 ? pips(n, Math.min(used, n), act, said) : count(n, Math.min(used, n), act, said));
/** How Exhaustion slows someone down, as the rules put it. */
export const tiredText = n => (n >= 6 ? 'Exhaustion 6: dead' : `−${n * 2} to every d20 roll, ${n * 5} feet slower`);
/** One line of what's wrong with someone, for lists. */
export const troubles = (s, d) => [...d.conds, d.tired && `Exhaustion ${d.tired}`, d.conc && `Concentrating: ${d.conc}`].filter(Boolean);
export const bar = (s, d) => { const max = maxHp(s, d), at = hpNow(s, d), p = Math.round((at / max) * 100); return `<span class="lv-bar" data-how="${!at ? 3 : at * 2 <= max ? 2 : at < max ? 1 : 0}"><i style="width:${p}%"></i></span>`; };

/**
 * The panel to play from, in host. It keeps itself up to date until host leaves the page.
 * small: for the party page, where only what matters in a hurry is open. top: extra words above it.
 * R: for a fight. Then it also lists the spells to cast and the things to use up, and leaves out the rests. use(x): someone uses one of x from their bag. Returns { draw }.
 */
export function panel(host, { ch, s, small = false, top = '', R = null, use = null }) {
  const all = supplies(s), get = () => live.get(ch.id), who = ch.name || 'They', heard = new Set((get().told || []).map(x => x.id)); let shown = '';
  host.classList.add('live'); host.innerHTML = `${top}<div class="lv-hp"><div class="lv-num" aria-live="polite"></div><form class="lv-do" autocomplete="off"><input type="number" name="n" min="0" max="999" inputmode="numeric" placeholder="0" aria-label="How many Hit Points"><button class="btn small hit" value="hurt">Damage</button><button class="btn small" value="heal">Heal</button><button class="btn small" value="temp" title="Temporary Hit Points">Temp</button></form></div><div class="lv-rest"></div>`;
  const num = host.querySelector('.lv-num'), rest = host.querySelector('.lv-rest'), form = host.querySelector('form');
  const row = (n, body, note = '') => `<li><span class="lv-n">${esc(n)}${note ? ` <small>${esc(note)}</small>` : ''}</span>${body}</li>`;
  function draw() {
    const d = get(), max = maxHp(s, d), at = hpNow(s, d), wait = gated(ch.id), key = JSON.stringify([d, wait?.id]); if (key === shown) return; shown = key;
    for (const x of d.told || []) if (!heard.has(x.id)) { heard.add(x.id); if (book.me() !== 0) say(`Your DM says ${x.ok ? 'yes' : 'no'}: ${x.say}.${x.why ? ` ${x.why}` : ''}`); }
    const typed = rest.querySelector('.lv-try input'), kept = typed && { v: typed.value, on: document.activeElement === typed };
    num.innerHTML = `<b>${at}</b><span>of ${max}</span>${d.temp ? `<span class="lv-temp">+${d.temp} temporary</span>` : ''}${d.more ? `<span class="hint">(${d.more > 0 ? '+' : '−'}${Math.abs(d.more)} to the maximum)</span>` : ''}${bar(s, d)}`;
    const charges = all.charges.map(c => row(c.n, count(c.max, Math.min(c.max, d.chg[c.id] || 0), `chg:${c.id}`, `charge of ${c.n}`), small ? 'charges' : `charges${c.back ? `, ${c.back === 'all' ? 'all' : c.back} back ${c.when === 'dawn' ? 'at dawn' : c.when}` : ''}`)).join('');
    const uses = all.uses.map(u => row(u.n, left(u.max, d.used[u.n] || 0, `use:${u.n}`, u.n), small ? '' : u.note)).join('') + (R ? '' : charges);
    const slots = all.slots.map(x => row(`Level ${x.l}`, pips(x.n, Math.min(x.n, d.slots[x.l] || 0), `slot:${x.l}`, `level ${x.l} slot`))).join('') + (all.pact ? row(`Pact, level ${all.pact.l}`, pips(all.pact.n, Math.min(all.pact.n, d.pact), 'pact', 'Pact Magic slot')) : '');
    const fold = (id, n, body) => (!body ? '' : small ? `<details class="lv-fold" data-f="${id}" ${open.has(id) ? 'open' : ''}><summary>${n}</summary><ul class="lv-list">${body}</ul></details>` : `<section><h3>${n}</h3><ul class="lv-list">${body}</ul></section>`);
    const spent = all.slots.reduce((t, x) => t + Math.min(x.n, d.slots[x.l] || 0), 0) + (all.pact ? d.pact : 0), total = all.slots.reduce((t, x) => t + x.n, 0) + (all.pact?.n || 0);
    rest.innerHTML = `${wait ? `<div class="lv-ask"><form class="lv-try" autocomplete="off"><input name="t" maxlength="200" placeholder="What do you want to do?" aria-label="What do you want to do?"><button class="btn small">Ask the DM</button></form>${(d.ask || []).map(x => `<p><span class="wait">Waiting for your DM</span> ${esc(x.say)} <button type="button" class="linklike" data-lv="unask:${x.id}">Take it back</button></p>`).join('')}${(d.told || []).slice(-3).reverse().map(x => `<p><span class="${x.ok ? 'yes' : 'no'}">${x.ok ? 'Yes' : 'No'}</span> ${esc(x.say)}${x.why ? ` <small>${esc(x.why)}</small>` : ''}</p>`).join('')}</div>` : ''}${!at ? `<div class="lv-death"><p><b>${d.bad >= 3 ? `${esc(who)} is dead.` : d.ok >= 3 ? 'Stable, but still unconscious.' : 'Death saves'}</b></p><p>Made it ${pipsUp(d.ok, 'ok', 'Death save made')} Failed ${pipsUp(d.bad, 'bad', 'Death save failed')} <button type="button" class="btn small" data-lv="death" ${d.bad >= 3 || d.ok >= 3 ? 'disabled' : ''}>Roll a death save</button></p></div>` : ''}
      <div class="lv-state"><span class="lv-conds">${d.conds.map(c => `<span class="lv-chip"><span class="lv-cond">${esc(c)}</span><button type="button" data-lv="uncond" data-n="${esc(c)}" aria-label="${esc(c)} is over">${icon('close')}</button></span>`).join('')}${d.tired ? `<span class="lv-chip" title="${tiredText(d.tired)}"><span class="lv-cond">Exhaustion ${d.tired}</span><button type="button" data-lv="tired" data-v="-1" aria-label="One level less">${icon('minus')}</button></span>` : ''}${d.conc ? `<span class="lv-chip conc">Concentrating: ${esc(d.conc)}<button type="button" data-lv="conc" aria-label="Stop concentrating">${icon('close')}</button></span>` : ''}</span>
        <select data-lv-add aria-label="Add a condition to ${esc(who)}"><option value="">Add a condition…</option>${CONDITIONS.filter(c => !d.conds.includes(c)).map(c => `<option>${c}</option>`).join('')}<option value="tired">Exhaustion${d.tired ? ', one more' : ''}</option>${d.conc ? '' : '<option value="conc">Concentrating on…</option>'}</select>
        <button type="button" class="lv-insp${d.insp ? ' on' : ''}" data-lv="insp" aria-pressed="${d.insp}" title="Heroic Inspiration: reroll one die">${d.insp ? '★' : '☆'} Inspiration</button></div>${d.tired && !small ? `<p class="hint">${tiredText(d.tired)}</p>` : ''}
      <div class="lv-cols">${R ? inFight(d, fold, slots, uses, charges) : `${fold('slots', small ? `Spell slots: ${total - spent} of ${total}` : 'Spell slots', slots)}${fold('uses', small ? `Things to use (${all.uses.length + all.charges.length})` : 'Things you can use', uses)}`}</div>
      <p class="lv-rests"><span>Hit Dice ${all.dice.map(x => `<b>${x.n - Math.min(x.n, d.hd[x.d] || 0)}</b> of ${x.n}d${x.d}`).join(', ')}</span> ${R ? '' : '<button type="button" class="btn small" data-lv="short">Short Rest</button> <button type="button" class="btn small" data-lv="long">Long Rest</button> '}<button type="button" class="linklike" data-lv="fix">Set the numbers</button></p>`;
    if (kept) { const i = rest.querySelector('.lv-try input'); if (i) { i.value = kept.v; if (kept.on) i.focus({ preventScroll: true }); } }
  }
  /** What a fight needs: spells with a button to cast them, things that get used up, and abilities. */
  function inFight(d, fold, slots, uses, charges) {
    const page = n => `<a href="#/spells/${slug(n)}">${esc(n)}</a>`, zero = s.spells.filter(x => x.l === 0), rest = s.spells.filter(x => x.l > 0).sort((a, b) => a.l - b.l || a.n.localeCompare(b.n)), things = usable(ch);
    const list = rest.map(x => { const sp = R.spell.get(x.n), can = castWays(R, s, ch.id, x.n).length; return `<li><span class="lv-n">${page(x.n)} <small>level ${x.l}${sp ? esc(`, ${[sp.t.split(',')[0], sp.r, sp.conc && 'Concentration'].filter(Boolean).join(', ')}`) : ''}</small></span><button type="button" class="btn small" data-lv="cast:${esc(x.n)}" ${can ? '' : 'disabled'}>Cast</button></li>`; }).join('');
    const mine = things.map(x => `<li><span class="lv-n">${esc(x.n)} <small>${x.q} left</small></span><button type="button" class="btn small" data-lv="item:${esc(x.id)}" ${use ? '' : 'disabled'}>Use one</button></li>`).join('');
    return `${slots || list || zero.length ? fold('spells', 'Spells', `${slots}${list}${zero.length ? `<li><span class="lv-n">${zero.map(x => page(x.n)).join(', ')} <small>cantrips, as often as you like</small></span></li>` : ''}`) : ''}${fold('items', 'Items', charges + mine || '<li class="hint">Nothing with charges, and nothing that gets used up.</li>')}${fold('uses', 'Abilities', uses)}`;
  }
  const open = new Set(), pipsUp = (n, k, said) => `<span class="lv-pips ${k}">${[1, 2, 3].map(i => `<button type="button" data-lv="${k}" data-v="${i <= n ? -1 : 1}" class="${i <= n ? 'on' : ''}" aria-label="${said} ${i}"></button>`).join('')}</span>`;
  const put = d => { const undo = live.put(ch.id, seen(s, d)); draw(); return undo; };
  host.addEventListener('toggle', e => { const f = e.target.dataset?.f; if (f) open[e.target.open ? 'add' : 'delete'](f); }, true);
  form.addEventListener('submit', e => { e.preventDefault(); const n = Math.round(Number(form.n.value)) || 0, k = e.submitter?.value || 'hurt'; if (n <= 0) { form.n.focus(); return say('Type how many first.'); } form.n.value = ''; change(ch, s, k, n); draw(); });
  host.addEventListener('submit', e => { if (!e.target.matches('.lv-try')) return; e.preventDefault(); const i = e.target.t, t = i.value.trim(); if (!t) return i.focus(); i.value = ''; request(ch, 'say', t); draw(); });
  host.addEventListener('change', async e => {
    if (!('lvAdd' in e.target.dataset)) return; const v = e.target.value, d = get(); e.target.value = ''; if (!v) return;
    if (v === 'tired') return put({ ...d, tired: Math.min(6, d.tired + 1) }); if (v !== 'conc') return put({ ...d, conds: [...d.conds, v] });
    const spells = s.spells.map(x => x.n), f = await ask('Concentrating on', `<label>Spell or effect <input name="c" maxlength="80" list="lv-spells" autofocus></label><datalist id="lv-spells">${spells.map(n => `<option value="${esc(n)}">`).join('')}</datalist>`, { yes: 'Start' }); const t = String(f?.get('c') || '').trim(); if (t) put({ ...get(), conc: t });
  });
  host.addEventListener('click', async e => {
    const b = e.target.closest('[data-lv]'); if (!b) return; const [k, ...more] = b.dataset.lv.split(':'), n = more.join(':'), v = Number(b.dataset.v), d = get();
    if (k === 'unask') { put({ ...d, ask: (d.ask || []).filter(x => x.id !== n) }); return; }
    if (['slot', 'pact', 'use', 'chg'].includes(k)) {
      if (!gated(ch.id)) return void put(spend(s, d, k, n, v)); const what = k === 'slot' ? `a level ${n} slot` : k === 'pact' ? 'a pact slot' : k === 'use' ? n : `a charge of ${all.charges.find(c => c.id === n).n}`; request(ch, k, `${v > 0 ? 'use' : 'get back'} ${what}`, n, v); return draw();
    }
    if ((k === 'short' || k === 'long') && gated(ch.id)) return say('Resting has to wait until the fight is over.');
    if (k === 'item') { const x = (ch.bag || []).find(y => y.id === n); if (x) use?.(x); return; }
    if (k === 'cast') { const w = castWays(R, s, ch.id, n), r = b.getBoundingClientRect(), go = o => { cast(R, ch, s, n, o.k); draw(); }; if (w.length === 1) go(w[0]); else if (w.length) menu(r.left, r.bottom + 4, w.map(o => [o.say, () => go(o)])); return; }
    if (k === 'uncond') put({ ...d, conds: d.conds.filter(c => c !== b.dataset.n) }); if (k === 'tired') put({ ...d, tired: Math.max(0, d.tired - 1) }); if (k === 'conc') put({ ...d, conc: '' }); if (k === 'insp') put({ ...d, insp: !d.insp }); if (k === 'ok' || k === 'bad') put({ ...d, [k]: clamp(d[k] + v, 0, 3) });
    if (k === 'death') { const r = d20(), o = { ...d }; let t = ''; if (r === 20) { Object.assign(o, heal(s, d, 1)); t = 'back up with 1 Hit Point!'; } else if (r >= 10) { o.ok = Math.min(3, d.ok + 1); t = o.ok === 3 ? 'made it, and stable now.' : 'made it.'; } else { o.bad = Math.min(3, d.bad + (r === 1 ? 2 : 1)); t = r === 1 ? 'that’s two failures.' : 'failed.'; } const undo = put(o); say(`${who} rolled ${r}: ${t}`, 'Undo', undo); }
    if (k === 'short') restShort(); if (k === 'long') { const f = await ask(`${who}: Long Rest`, `<p>All Hit Points, Hit Dice, spell slots and uses come back${d.tired ? ', and Exhaustion goes down by one' : ''}.${all.charges.length ? ' Items that recharge at dawn do that too.' : ''}</p>`, { yes: 'Take the rest' }); if (!f) return; const r = longRest(s, get()), undo = put(r.d); say(`${who} is rested.${r.back.length ? ` ${r.back.map(x => `${x.n} got ${many(x.got, 'charge')} back`).join(', ')}.` : ''}`, 'Undo', undo); }
    if (k === 'fix') { const f = await ask(`${who}’s numbers`, `<div class="row2"><label>Hit Points now <input type="number" name="hp" min="0" max="9999" value="${hpNow(s, d)}"></label><label>Temporary <input type="number" name="temp" min="0" max="999" value="${d.temp}"></label></div><div class="row2"><label>Added to the maximum <input type="number" name="more" min="-999" max="999" value="${d.more}"></label><label>Exhaustion <input type="number" name="tired" min="0" max="6" value="${d.tired}"></label></div>${all.dice.map(x => `<label>d${x.d} Hit Dice spent, of ${x.n} <input type="number" name="hd${x.d}" min="0" max="${x.n}" value="${d.hd[x.d] || 0}"></label>`).join('')}<p class="hint">A higher maximum, from the spell Aid for one, lasts until a Long Rest. Use a minus for a lower one.</p>`); if (!f) return; const N = q => Math.round(Number(f.get(q))) || 0, o = { ...get(), temp: Math.max(0, N('temp')), more: N('more'), tired: clamp(N('tired'), 0, 6), hd: Object.fromEntries(all.dice.map(x => [x.d, N(`hd${x.d}`)])) }; o.dmg = clamp(maxHp(s, o) - (N('hp') + (o.more > d.more && N('hp') === hpNow(s, d) ? o.more - d.more : 0)), 0, maxHp(s, o)); if (hpNow(s, o)) { o.ok = 0; o.bad = 0; } put(o); }
  });
  async function restShort() {
    const d = get(), dice = {}, lines = () => all.dice.map(x => { const free = x.n - Math.min(x.n, d.hd[x.d] || 0); return `<div class="lv-roll"><span><b>d${x.d}</b> <small>${free} left</small></span><button type="button" class="btn small" data-roll="${x.d}" ${(dice[x.d]?.length || 0) >= free ? 'disabled' : ''}>Roll one</button><input type="number" min="1" max="${x.d}" data-type="${x.d}" placeholder="or type it" aria-label="What you rolled on a d${x.d}" ${(dice[x.d]?.length || 0) >= free ? 'disabled' : ''}><span>${(dice[x.d] || []).join(', ')}</span></div>`; }).join('');
    const f = await ask(`${who}: Short Rest`, `<p>Spend Hit Dice to heal. Each gives what you roll ${signed(s.mods.CON)} (${ABIL_NAME.CON}).</p><div class="lv-rolls"></div><p class="lv-gain" role="status"></p><p class="hint">${[all.pact && 'Pact Magic slots', ...all.uses.filter(u => u.back !== 'long').map(u => (u.back === 'one' ? `one ${u.n}` : u.n))].filter(Boolean).join(', ') || 'Nothing else'} comes back too.</p>`, { yes: 'Take the rest', ready: form => {
      const show = () => { form.querySelector('.lv-rolls').innerHTML = lines(); const g = shortRest(s, d, dice).gain; form.querySelector('.lv-gain').textContent = g ? `${g} Hit Points back: ${Math.min(maxHp(s, d), hpNow(s, d) + g)} of ${maxHp(s, d)}.` : ''; }, add = (k, v) => { (dice[k] ||= []).push(clamp(v, 1, Number(k))); show(); }; show();
      form.addEventListener('click', e => { const k = e.target.closest('[data-roll]')?.dataset.roll; if (k) add(k, die(Number(k))); }); form.addEventListener('change', e => { const k = e.target.dataset.type; if (k && Number(e.target.value)) add(k, Math.round(Number(e.target.value))); });
      form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.type) { e.preventDefault(); e.target.blur(); } });
    } });
    if (!f) return; const undo = put(shortRest(s, get(), dice).d); say(`${who} took a Short Rest.`, 'Undo', undo);
  }
  draw(); const off = book.listen(() => { if (!host.isConnected) return off(); draw(); }); return { draw };
}
/** Casting from the sheet: buttons for the slots a spell can use. Goes in el, and is wired by castClick. */
export function castHtml(R, s, id, n) {
  if (!R.spell.get(n)?.l || !s.spells.some(y => y.n === n)) return '';
  return castWays(R, s, id, n).map(w => `<button type="button" class="btn small" data-cast="${w.k}">${w.say}</button>`).join(' ') || '<span class="hint">No slots left for this one.</span>';
}
/** The ways to cast a spell right now: [{ k: 'free', '3' or 'pact', say }]. */
export function castWays(R, s, id, n) {
  const sp = R.spell.get(n); if (!sp?.l || !s.spells.some(y => y.n === n)) return []; const d = live.get(id), free = supplies(s).uses.find(u => u.spell === n);
  return [...(free && free.max > (d.used[free.n] || 0) ? [{ k: 'free', say: 'Cast it free' }] : []), ...slotsFor(s, d, sp.l).map(w => ({ k: w.k, say: `Cast, ${w.k === 'pact' ? 'pact slot, ' : ''}level ${w.l} (${w.left} left)` }))];
}
/** What's in someone's bag that's gone once it's used. */
export const mustAsk = id => !!gated(id);
export const usable = ch => (ch.bag || []).filter(x => /potion|scroll|poison|ammunition/i.test(x.k || '') || /\b(potions?|scroll|elixir|philter|oil|vial|flask|acid|alchemist.s fire|holy water|antitoxin|arrows?|bolts|bullets|needles|dust of|bead of force)\b/i.test(x.n));
/** The Hit Points something gives when it's used: { kind: 'heal' | 'temp', dice }, or null. text: what it says. */
export function mends(x, text = '') {
  const known = /^potions? of (greater |superior |supreme )?healing(?: \((greater|superior|supreme)\))?$/i.exec(x.n.trim()); if (known) return { kind: 'heal', dice: { greater: '4d4+4', superior: '8d4+8', supreme: '10d4+20' }[(known[1] || known[2] || '').trim().toLowerCase()] || '2d4+2' };
  const t = `${text} ${x.d || ''}`, a = /\bregains? (\d+d\d+(?: ?\+ ?\d+)?|\d+) hit points/i.exec(t), b = /\bgains? (\d+d\d+(?: ?\+ ?\d+)?|\d+) temporary hit points/i.exec(t); return a ? { kind: 'heal', dice: a[1] } : b ? { kind: 'temp', dice: b[1] } : null;
}
/** sure: the DM said yes. */
export function cast(R, ch, s, n, k, sure = false) {
  if (!sure && gated(ch.id)) return request(ch, 'cast', `cast ${n} ${k === 'free' ? 'without a slot' : k === 'pact' ? 'with a pact slot' : `with a level ${k} slot`}`, n, k);
  const d = live.get(ch.id), sp = R.spell.get(n); if (k === 'free') d.used[`${n} (free)`] = (d.used[`${n} (free)`] || 0) + 1; else if (k === 'pact') d.pact++; else d.slots[k] = (d.slots[k] || 0) + 1;
  const was = d.conc; if (sp.conc) d.conc = n; const undo = live.put(ch.id, d); say(`${ch.name || 'They'} cast ${n}.${sp.conc ? (was && was !== n ? ` Concentration on ${was} ended.` : ' It needs Concentration.') : ''}`, 'Undo', undo);
}
