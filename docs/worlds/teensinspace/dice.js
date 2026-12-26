// The dice window: a check, an attack or a defence, for a character and, if there is one, the ship.
import { esc } from '../../js/shared/text.js';
import { ask } from '../../js/shared/ui.js';
import { TS, STATS, get, within, signed, span, plural } from './data.js';
import { statOf, extras, rollDice, hit, traitsOf, levelNow, die } from './rules.js';

const MODES = { check: 'A check', attack: 'An attack', defend: 'Defending' };
/** Which ship dice go with a mode. */
const SHIP = { check: ['thrusters', 'shields', 'sentient', 'turrets', 'lasers', 'torpedoes'], attack: ['turrets', 'lasers', 'torpedoes'], defend: ['shields', 'thrusters', 'sentient'] };

/**
 * Opens the window. c: the character. ship: shipOf() or null. start: { stat, mode, onShip }. done({ at, heat, said, mode, ok }) is called once the result is kept:
 * at: Adversity Tokens gained less spent. heat: what the ship's meter goes up by.
 */
export function rollWindow(c, { ship = null, start = {}, done } = {}) {
  const st = { mode: 'check', stat: 'brains', snap: false, target: '', onShip: !!start.onShip, parts: [], on: new Set(), r: null, at: 0, help: 0, half: false, flaw: false, soft: 0, lost: false, sides: 0, paid: 0, ...start };
  if (st.mode === 'attack') st.stat = 'fight'; if (st.mode === 'defend') { st.stat = start.stat || (st.onShip ? 'flight' : 'grit'); st.snap = true; }
  let kept = false; const has = id => levelNow(c, id) > 0, dice = () => ship?.parts.filter(p => p.die && SHIP[st.mode].includes(p.id) && !(ship.heat >= ship.max && p.heat && p.part.per !== 'day')) || [];
  const ex = () => extras(c, st.stat), left = () => c.at - st.at - st.paid, target = () => (st.target === '' ? null : Number(st.target));
  const bonus = () => statOf(c, st.stat).bonus + ex().reduce((a, x, i) => a + (st.on.has(i) ? x.n : 0), 0);
  const heat = () => (st.onShip ? ship.parts.filter(p => st.parts.includes(p.id) && p.part.per !== 'day').reduce((a, p) => a + p.heat, 0) : 0), room = () => (ship ? ship.max - ship.heat - heat() : 0);
  const total = () => st.r.total + bonus() + st.at + st.help;
  const outcome = () => {
    const t = target(), n = total(); if (t === null) return null; const hurt = traitsOf(c).reduce((a, x) => a + (x.hurt || 0), 0);
    if (st.mode === 'check') return { ok: n >= t, by: n - t, band: within(TS.bands, n - t) };
    if (st.mode === 'attack') { const h = hit(n, t); return { ok: h.by > 0, by: h.by, wound: TS.wounds[h.level] }; }
    const h = hit(t, n, { tough: has('tough') && !st.onShip ? 3 : 0, worse: st.onShip ? 0 : hurt, hot: st.onShip && ship.heat + heat() >= ship.max, softer: st.onShip ? st.soft : 0, sacrificed: st.lost }); return { ok: h.by <= 0, by: -h.by, wound: TS.wounds[h.level], level: h.level, why: h.by > 0 && !st.lost && h.by !== t - n ? `${t} less ${n} is ${t - n}.${!st.onShip && hurt ? ` Your species is hit ${hurt} worse.` : ''}${!st.onShip && has('tough') ? ' Tough takes 3 off, though a hit is always by at least 1.' : ''}` : '' };
  };
  return ask(`Roll for ${c.name || 'your character'}`, '<div class="ts-roll"></div>', { yes: '', wide: true, ready(f, d) {
    const box = f.querySelector('.ts-roll'), draw = () => {
      const s = statOf(c, st.stat), sides = st.sides || s.die, shipDice = dice(), t = target(), o = st.r && outcome(), nums = st.mode === 'check' ? TS.difficulties : [];
      box.innerHTML = `<div class="ts-seg" role="group" aria-label="What kind of roll">${Object.entries(MODES).map(([k, n]) => `<button type="button" data-mode="${k}" aria-pressed="${st.mode === k}">${n}</button>`).join('')}</div>
        <div class="ts-stats pick" role="group" aria-label="Which stat">${Object.entries(STATS).filter(([k]) => st.mode === 'check' || (st.mode === 'attack' ? k === 'fight' : ['grit', 'flight'].includes(k))).map(([k, n]) => { const x = statOf(c, k); return `<button type="button" data-stat="${k}" aria-pressed="${st.stat === k}"><small>${n}</small><b>d${x.die || '?'}${x.bonus ? ` ${signed(x.bonus)}` : ''}</b></button>`; }).join('')}</div>
        ${st.mode === 'defend' ? '<p class="hint">Grit to stand and take it, Flight to get out of the way. With the ship it’s always Flight.</p>' : ''}
        ${st.mode !== 'defend' ? `<div class="ts-seg" role="group" aria-label="Time to think"><button type="button" data-snap="" aria-pressed="${!st.snap}">Planned Action</button><button type="button" data-snap="1" aria-pressed="${st.snap}">Snap Decision</button></div>` : ''}
        <p class="ts-line"><label>${st.mode === 'check' ? 'Difficulty' : st.mode === 'attack' ? 'The defender’s total' : 'The attacker’s total'} <input type="number" name="target" min="0" max="200" value="${esc(st.target)}" inputmode="numeric" placeholder="${st.mode === 'check' ? '' : 'not known yet'}"></label>${nums.length ? `<span class="ts-chips">${nums.slice().reverse().map(x => `<button type="button" data-num="${x.from === 1 ? 2 : x.from}" title="${esc(x.text)}">${span(x.from, x.to)}</button>`).join('')}</span>` : ''}</p>
        ${ship ? `<p><label class="tick"><input type="checkbox" name="onship" ${st.onShip ? 'checked' : ''}> With the ship${ship.d.name ? ` (${esc(ship.d.name)})` : ''}</label></p>${st.onShip ? `<div class="ts-ticks">${shipDice.map(p => `<label class="tick"><input type="checkbox" data-part="${p.id}" ${st.parts.includes(p.id) ? 'checked' : ''}> ${esc(p.part.name)} d${p.die}${p.heat && p.part.per !== 'day' ? ` <small>${p.heat} Heat</small>` : ''}</label>`).join('') || '<span class="hint">No ship dice for this.</span>'}</div><p class="hint">Heat Meter ${ship.heat} of ${ship.max}${ship.heat >= ship.max ? '. It’s full: parts that need Heat don’t work.' : ''}</p>` : ''}` : ''}
        ${ex().length ? `<div class="ts-ticks">${ex().map((x, i) => `<label class="tick"><input type="checkbox" data-ex="${i}" ${st.on.has(i) ? 'checked' : ''}> ${signed(x.n)} ${esc(x.when)} <small>${esc(x.name)}</small></label>`).join('')}</div>` : ''}
        <p class="ts-line"><button type="button" class="btn primary" data-go>${st.r ? 'Roll again from the start' : `Roll d${sides || '?'}`}</button>${!st.r && sides && !s.ones && (!st.snap || (has('nerves-of-steel') && left() > 0)) ? `<button type="button" class="btn" data-half>Take half: ${sides / 2}${st.snap ? ' (Nerves of Steel, 1 token)' : ''}</button>` : ''}<label class="hint">Die <select name="sides">${[0, 4, 6, 8, 10, 12, 20].map(n => `<option value="${n}" ${n === st.sides ? 'selected' : ''}>${n ? `d${n}` : `yours${s.die ? ` (d${s.die})` : ''}`}</option>`).join('')}</select></label></p>
        ${st.r ? `<div class="ts-result ${o ? (o.ok ? 'good' : 'bad') : ''}" role="status"><p class="ts-dice">${st.r.dice.map(x => `<span title="${esc(x.name)}"><small>${esc(x.name)} d${x.sides}</small><b>${x.half ? `half: ${x.sum}` : x.rolls.join(' + ')}</b></span>`).join('')}${bonus() ? `<span><small>Bonuses</small><b>${signed(bonus())}</b></span>` : ''}${st.at + st.help ? `<span><small>Tokens</small><b>+${st.at + st.help}</b></span>` : ''}<span class="sum"><small>Total</small><b>${total()}</b></span></p>
          ${o ? `<p><b>${st.mode === 'check' ? (o.ok ? `Success${o.by ? `, by ${o.by}` : ', just enough'}` : `Failed by ${-o.by}`) : st.mode === 'attack' ? (o.ok ? `Hit, by ${o.by}` : 'No harm done') : o.ok ? 'Unhurt' : `Hit, by ${-o.by}`}${o.band ? ` · ${esc(o.band.name)}` : o.wound && o.by && (st.mode === 'attack' ? o.ok : !o.ok) ? ` · ${esc(o.wound.name)}` : ''}</b></p>${o.why ? `<p class="hint">${esc(o.why)}</p>` : ''}<p>${esc(o.band?.text || (st.onShip && o.wound?.ship) || o.wound?.text || '')}</p><p class="hint">${esc(o.band?.who || o.wound?.who || '')}</p>` : `<p class="hint">Fill in ${st.mode === 'check' ? 'the difficulty' : 'the other side’s total'} to see how it went.</p>`}
          <p class="ts-line"><button type="button" class="btn small" data-at="1" ${left() > 0 ? '' : 'disabled'}>Spend a token: +1</button>${st.at ? '<button type="button" class="btn small" data-at="-1">Take one back</button>' : ''}<span class="hint">${plural(left(), 'token')} left</span>${!st.snap || st.mode !== 'check' ? `<label class="hint">Help from others +<input type="number" name="help" min="0" max="50" value="${st.help || ''}" placeholder="0"></label>` : ''}${has('lucky') && left() > 0 ? '<button type="button" class="btn small" data-luck>Lucky: reroll for 1 token</button>' : ''}</p>
          ${st.mode === 'defend' && o && !o.ok ? `<p class="ts-line">${st.onShip && o.level > 0 && !st.lost && room() - st.soft > 0 ? '<button type="button" class="btn small" data-soft="1">1 more Heat: one level lighter</button>' : ''}${st.soft ? '<button type="button" class="btn small" data-soft="-1">Less Heat</button>' : ''}<label class="tick"><input type="checkbox" name="lost" ${st.lost ? 'checked' : ''}> Sacrifice an Improvement: hit by only 1 <small>(mark which one on the ${st.onShip ? 'ship’s page' : 'sheet'})</small></label></p>` : ''}
          ${o && !o.ok && st.mode !== 'attack' ? `<p><label class="tick"><input type="checkbox" name="flaw" ${st.flaw ? 'checked' : ''}> My Fatal Flaw caused this: 2 tokens instead of 1</label></p>` : ''}
          <p><button type="button" class="btn primary" data-keep ${o ? '' : 'disabled'}>Keep this result${o ? keepSays(o) : ''}</button></p></div>` : ''}`;
    };
    const gain = o => (o.ok ? 0 : st.flaw && st.mode !== 'attack' ? 2 : 1), spent = () => st.at + st.paid, hot = () => heat() + (st.mode === 'defend' ? st.soft : 0);
    const keepSays = o => { const l = [gain(o) ? `+${plural(gain(o), 'token')}` : '', spent() ? `−${plural(spent(), 'token')}` : '', hot() ? `+${hot()} Heat` : ''].filter(Boolean); return l.length ? ` (${l.join(', ')})` : ''; };
    const go = half => {
      const s = statOf(c, st.stat), sides = st.sides || s.die; if (!sides) return; if (half && st.snap) st.paid++;
      const list = [{ sides, name: STATS[st.stat], half, ones: s.ones && !st.sides }, ...(st.onShip ? dice().filter(p => st.parts.includes(p.id)).map(p => ({ sides: p.die, name: p.part.name })) : [])], t = target(); st.r = rollDice(list, t === null ? null : st.mode === 'attack' ? t + 1 : t);
    };
    const reset = () => { st.r = null; st.at = 0; st.help = 0; st.soft = 0; st.lost = false; st.flaw = false; st.paid = 0; };
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
      if (x.mode) { reset(); st.mode = x.mode; st.on.clear(); st.parts = []; st.stat = x.mode === 'attack' ? 'fight' : x.mode === 'defend' ? (st.onShip ? 'flight' : 'grit') : st.stat; st.snap = x.mode === 'defend' ? true : st.snap; if (st.onShip && x.mode === 'defend' && dice().some(p => p.id === 'shields')) st.parts = ['shields']; }
      if (x.stat) { reset(); st.stat = x.stat; st.on.clear(); st.sides = 0; if (st.onShip && st.mode === 'defend') st.stat = 'flight'; } if ('snap' in x) { reset(); st.snap = !!x.snap; } if (x.num) st.target = x.num; if ('go' in x) { reset(); go(false); } if ('half' in x) { reset(); go(true); }
      if (x.at) st.at = Math.max(0, st.at + Number(x.at)); if (x.soft) st.soft = Math.max(0, st.soft + Number(x.soft)); if ('luck' in x) { const p = st.paid + 1; reset(); st.paid = p; go(false); }
      if ('keep' in x) { const o = outcome(); if (!o || kept) return; kept = true; const what = st.mode === 'check' ? `${STATS[st.stat]} check of ${st.target}` : st.mode === 'attack' ? 'an attack' : 'a defence', said = `${what}${st.onShip ? ' with the ship' : ''}: ${total()}. ${st.mode === 'check' ? (o.ok ? 'Success' : 'Failed') : o.wound?.name || ''}${st.mode === 'check' && o.band ? ` (${o.band.name.toLowerCase()})` : ''}`; done?.({ at: gain(o) - spent(), heat: hot(), said, mode: st.mode, ok: o.ok }); d.close(); return; }
      draw(); box.querySelector('.ts-result')?.scrollIntoView({ block: 'nearest' });
    });
    box.addEventListener('change', e => {
      const n = e.target.name, x = e.target.dataset;
      if (n === 'target') st.target = e.target.value === '' ? '' : String(Math.max(0, Math.min(200, Math.round(Number(e.target.value)) || 0))); if (n === 'help') st.help = Math.max(0, Math.min(50, Number(e.target.value) || 0)); if (n === 'lost') st.lost = e.target.checked; if (n === 'flaw') st.flaw = e.target.checked;
      if (n === 'sides') { reset(); st.sides = Number(e.target.value); } if (n === 'onship') { reset(); st.onShip = e.target.checked; st.parts = st.onShip && st.mode === 'defend' && dice().some(p => p.id === 'shields') ? ['shields'] : []; if (st.onShip && st.mode === 'defend') st.stat = 'flight'; }
      if (x.part) { reset(); st.parts = e.target.checked ? [...st.parts, x.part] : st.parts.filter(p => p !== x.part); }
      if (x.ex) { const all = ex(), i = Number(x.ex); if (e.target.checked) { if (all[i].alone) all.forEach((y, j) => y.imp && j !== i && st.on.delete(j)); else if (all[i].imp) all.forEach((y, j) => y.alone && st.on.delete(j)); st.on.add(i); } else st.on.delete(i); }
      draw();
    });
    draw();
  } });
}
/** Just dice, without a character: a small tray for the GM. */
export const tray = () => ask('Dice', `<div class="ts-roll"><div class="ts-chips big">${[4, 6, 8, 10, 12, 20].map(n => `<button type="button" data-d="${n}">d${n}</button>`).join('')}</div><p class="hint">They explode: a die on its highest rolls again.</p><p class="ts-tray" role="status"></p></div>`, { yes: '', ready(f) { f.addEventListener('click', e => { const n = Number(e.target.dataset?.d); if (!n) return; const r = rollDice([{ sides: n, name: '' }]); f.querySelector('.ts-tray').innerHTML = `d${n}: <b>${r.total}</b>${r.dice[0].rolls.length > 1 ? ` (${r.dice[0].rolls.join(' + ')})` : ''}`; }); } });
export { die };
