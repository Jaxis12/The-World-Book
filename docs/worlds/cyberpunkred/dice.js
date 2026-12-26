// The roll window: a d10 with everything that goes on top, LUCK committed before the roll, and damage after a hit.
import { esc } from '../../js/shared/text.js';
import { ask } from '../../js/shared/ui.js';
import { signed, rollDice } from './data.js';
import { check, damage, burst } from './rules.js';
import { tellRoll } from './store.js';
import { sheet } from './look.js';

/**
 * Opens the window; resolves when it's closed with the last result, or null. o:
 *   title, who (a name)          what's rolled, and by whom
 *   base, why: [{ why, n }]      what's added, in full: base is STAT + Skill, why the rest (skillBase(): base, mods)
 *   maybe: [{ why, n, when }]    bonuses to tick when they fit (skillBase(): maybe)
 *   dv                           the number to beat; empty: it can be filled in, or left open. vs: words for it ("their Evasion")
 *   luck                         LUCK points left, 0: none offered
 *   dmg: { dice, auto }          offers the damage after a hit. auto: an Autofire weapon's number, which multiplies
 *   camp, secret                 the campaign whose log gets it; secret: only its roller sees it there
 *   done(r)                      once for each roll: { ...check(), title }: take the LUCK (r.luck) off here
 *   hit(d, r)                    once the damage is rolled: { rolls, total, crit, times }
 */
export async function rollWindow(o) {
  await sheet('cpr.css'); const st = { luck: 0, extra: 0, dv: o.dv ?? '', on: new Set(), r: null, d: null, left: o.luck || 0 }, maybe = o.maybe || [], why = (o.why || []).filter(x => x.n);
  await ask(o.title || 'Roll', '<div class="cpr-roll"></div>', { yes: '', wide: true, ready(f) {
    const el = f.querySelector('.cpr-roll'), mods = () => [...why, ...maybe.filter((x, i) => st.on.has(i)), ...(st.extra ? [{ why: 'By hand', n: st.extra }] : [])], sum = () => (o.base || 0) + mods().reduce((a, m) => a + m.n, 0) + st.luck;
    const die = (n, cls = '', name = 'd10') => `<span class="cpr-die ${cls}"><small>${name}</small><b>${n}</b></span>`;
    const face = () => { const r = st.r; if (!r) return `<div class="cpr-dice wait">${die('?')}<span class="cpr-plus">${sum() < 0 ? sum() : `+${sum()}`}</span></div>`;
      return `<div class="cpr-dice${r.ok === null ? '' : r.ok ? ' good' : ' bad'}" role="status">${die(r.die, r.crit)}${r.crit ? die(`${r.crit === 'up' ? '+' : '−'}${r.extra}`, r.crit) : ''}<span class="cpr-plus">${r.base + r.plus + r.luck < 0 ? '−' : '+'}${Math.abs(r.base + r.plus + r.luck)}</span><span class="cpr-sum"><small>Total</small><b>${r.total}</b></span></div><p class="cpr-verdict">${r.ok === null ? '' : r.ok ? `Made it, by ${r.by}.` : r.by ? `Missed by ${-r.by + 1}.` : 'A tie isn’t enough.'} ${r.crit === 'up' ? 'Critical Success: a second die on top.' : r.crit === 'down' ? 'Critical Failure: a second die comes off.' : ''}</p>`; };
    const hit = () => { if (!o.dmg || !st.r || st.r.ok === false) return ''; const d = st.d; return `<div class="cpr-dmg"><button type="button" class="btn" data-go="dmg" ${d ? 'disabled' : ''}>Roll damage, ${esc(o.dmg.dice)}${o.dmg.auto && st.r.by ? ` × ${burst(st.r.by, o.dmg.auto)}` : ''}</button>${d ? `<div class="cpr-dice" role="status">${d.rolls.map(n => die(n, n === 6 ? 'up' : '', '')).join('')}${d.times > 1 ? `<span class="cpr-plus">× ${d.times}</span>` : ''}<span class="cpr-sum"><small>Damage</small><b>${d.total}</b></span></div>${d.crit ? '<p class="cpr-verdict">Two sixes: a Critical Injury.</p>' : ''}` : ''}</div>`; };
    const draw = () => { el.innerHTML = `${face()}<ul class="cpr-why"><li><span>${esc(o.baseName || 'Base')}</span><b>${o.base || 0}</b></li>${why.map(m => `<li><span>${esc(m.why)}</span><b>${signed(m.n)}</b></li>`).join('')}${maybe.map((m, i) => `<li><label class="tick"><input type="checkbox" data-may="${i}" ${st.on.has(i) ? 'checked' : ''}> ${esc(m.why)}${m.when ? ` <small>${esc(m.when)}</small>` : ''}</label><b>${signed(m.n)}</b></li>`).join('')}</ul>
      <div class="cpr-line"><label>${esc(o.vs || 'DV to beat')} <input type="number" name="dv" min="0" max="99" inputmode="numeric" value="${esc(st.dv)}" placeholder="open"></label><label>Other <input type="number" name="extra" min="-30" max="30" value="${st.extra || ''}" placeholder="0"></label>${st.left > 0 ? `<label>LUCK <input type="number" name="luck" min="0" max="${st.left}" value="${st.luck || ''}" placeholder="0"> <small>of ${st.left}</small></label>` : ''}</div>
      <div class="cpr-line"><button type="button" class="btn primary" data-go="roll">${st.r ? 'Roll again' : 'Roll'}</button></div>${hit()}`; };
    const read = () => { const v = n => el.querySelector(`[name=${n}]`)?.value ?? '', whole = (x, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(x)) || 0)); st.dv = v('dv') === '' ? '' : whole(v('dv'), 0, 99); st.extra = whole(v('extra'), -30, 30); st.luck = whole(v('luck'), 0, st.left); };
    el.addEventListener('change', e => { if (e.target.dataset.may !== undefined) { const i = Number(e.target.dataset.may); if (e.target.checked) st.on.add(i); else st.on.delete(i); } read(); const p = !st.r && el.querySelector('.cpr-plus'); if (p) p.textContent = sum() < 0 ? String(sum()) : `+${sum()}`; });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); go('roll'); } });
    const go = what => {
      read(); const title = o.title || 'Roll'; if (what === 'roll') { st.d = null; st.r = check({ base: o.base || 0, mods: mods(), dv: st.dv, luck: st.luck }); st.left -= st.luck; tellRoll(o.camp, { who: o.who || '', title, said: `${st.r.total}${st.r.dv === null ? '' : ` against ${st.r.dv}`}`, ok: st.r.ok, crit: st.r.crit }, { sh: o.secret ? 'none' : 'crew' }); o.done?.({ ...st.r, title }); st.luck = 0; }
      else { st.d = damage(o.dmg.dice, { times: o.dmg.auto ? burst(st.r.by ?? 1, o.dmg.auto) : 1 }); tellRoll(o.camp, { who: o.who || '', title: `${title}, damage`, said: `${st.d.total}${st.d.crit ? ', Critical Injury' : ''}`, ok: null }, { sh: o.secret ? 'none' : 'crew' }); o.hit?.(st.d, st.r); }
      draw(); el.querySelector(what === 'dmg' ? '[data-go=roll]' : o.dmg && st.r.ok !== false ? '[data-go=dmg]' : '[data-go=roll]')?.focus();
    };
    el.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); }); draw(); requestAnimationFrame(() => el.querySelector('[data-go=roll]')?.focus());
  } });
  return st.r;
}
/** Just dice, for whoever runs the game. */
export async function tray() { await sheet('cpr.css'); return ask('Dice', `<div class="cpr-roll"><div class="cpr-line">${['1d6', '2d6', '3d6', '4d6', '5d6', '6d6', '8d6', '1d10', '1d100'].map(n => `<button type="button" class="btn" data-d="${n}">${n}</button>`).join('')}</div><p class="cpr-verdict" role="status"></p></div>`, { yes: '', ready(f) { f.addEventListener('click', e => { const n = e.target.dataset?.d; if (!n) return; const r = rollDice(n); f.querySelector('.cpr-verdict').textContent = `${n}: ${r.total}${r.rolls.length > 1 ? ` (${r.rolls.join(' + ')})` : ''}`; }); } }); }
