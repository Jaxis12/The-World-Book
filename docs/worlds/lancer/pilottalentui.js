// A pilot's talents on the sheet and in its windows, drawn and pressed. What they do is worked out in pilottalent.js; which one does what is in the packs.
// tickRows(l) the ticks before a roll      offerRows(T, kind, x, S) what follows after it, with its buttons (offerDo)      quick(...) a check inside another window
// talentHtml(p) the panel on the sheet     stateHtml(p) what's on because of a talent        actRows(p, kind) their actions for the list        TALENT(T) the presses: data-do="tal ..."
import { LN, check } from './data.js';
import { entry } from './calc.js';
import * as A from './pilottalent.js';
import { accuracyOf, big, btn, esc, full, n0, opt, options, opts, rollWords, step } from './pilotbits.js';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

export const tickRows = l => (l?.length ? `<div class="lp-tal"><h3>From your talents</h3>${l.map(r => `<label class="ln-tick"><input type="checkbox" data-ch="tal ${esc(r.id)}"${r.on ? ' checked' : ''}><span><b>${esc(cap(r.gives || r.e.from))}</b>${r.words ? `: ${esc(r.words)}` : ''}<small>${esc(r.e.from)}${r.why ? `. ${esc(cap(r.why))}` : ''}</small></span></label>`).join('')}</div>` : '');
export const tickCh = S => ({ tal: (v, id) => { S.tal = A.tick(S.tal || [], id, v); } });

// ------------------------------------------------------------------ using something
const words = (p, e) => `${e.say ? esc(A.fill(e.say, p, LN, e)) : ''}${e.options?.length ? `<ul>${e.options.map(([n, w]) => `<li><b>${esc(n)}</b>: ${esc(A.fill(w, p, LN, e))}</li>`).join('')}</ul>` : ''}`;
const buttons = (p, e, verb, cls = 'small') => (!A.usable(e) ? '' : A.ways(p, LN, e).map(w => { const why = A.whyNot(p, LN, w.e); return btn(`${verb} ${e.key} ${w.id}`.trim(), esc(w.name), cls, `aria-label="${esc(`${w.name}: ${e.act}`)}"${why ? ' disabled' : ''}`); }).join(''));
/** Uses it and saves. The result of use(), or null when it wasn't possible. */
export function useNow(T, due, key, way) { const p = T.p(), e = A.actOf(p, LN, key), r = e && A.use(p, LN, e, way); if (!r || r.no) { if (r) T.said(r.said); return null; } T.tell(e.act, r.said || 'Used'); T.commit(due(r.p, r), `${e.act}${r.said ? `: ${r.said}` : ''}`); return { ...r, e }; }
/** What talents add once a roll is there. S.did keeps what was used in this window. */
export function offerRows(T, kind, x, S) {
  const p = T.p(), l = A.offers(p, LN, kind, x); if (!l.length) return ''; return `<div class="lp-tal"><h3>From your talents</h3>${l.map(({ e, why }) => { const did = S.did?.[e.key]; return `<div class="lp-offer"><p><b>${esc(e.act)}</b> <small>${esc(e.from)}</small></p><div>${words(p, e)}</div>${did ? `<p role="status"><b>${esc(did)}</b></p>` : why ? `<p>${esc(why)} ${e.freq && A.whyNot(A.giveBack(p, LN, e.key), LN, e) !== why ? btn(`back ${e.key}`, 'It’s back already', 'small') : ''}</p>` : `<p class="ln-tools">${buttons(p, e, 'use')}</p>`}</div>`; }).join('')}</div>`;
}
/** The press that goes with it. then(r): for what the window itself has to do. */
export const offerDo = (T, S, due, then) => ({ use: (key, way = '') => { const r = useNow(T, due, key, way); if (!r) return undefined; S.did = { ...S.did, [key]: r.said || 'Used.' }; return then?.(r); }, back: key => { const e = A.actOf(T.p(), LN, key); T.commit(A.giveBack(T.p(), LN, key), `${e.act}: one use back`); } });

/** A check inside another window: its ticks and button, and a reroll when a talent has one and the roll fails. done(r) gets the roll that counts. */
export function quick(T, S, k, add, done) {
  const p = T.p(), x = { skill: k, how: 'check' }; S.tal ??= A.rows(p, LN, 'skill', x); const roll = () => check({ bonus: p.skills[k], ...accuracyOf({ add, tal: S.tal }) }), again = () => A.offers(T.p(), LN, 'skill', x).filter(o => o.e.again && !o.why && o.sure);
  return { html: label => (S.q ? `${big(S.q.total, `${rollWords(S.q)}<br>It fails.`)}<p class="ln-tools">${again().map(o => btn(`qagain ${o.e.key}`, `Reroll: ${esc(o.e.act)}`, 'primary')).join('')}${btn('qkeep', 'Keep it', '')}</p><p class="hint">After a reroll the new result counts, even a worse one.</p>` : `${tickRows(S.tal)}<p>${btn('qroll', label, 'primary', 'data-first')}</p>`),
    do: { qroll: () => { const r = roll(); if (r.total < 10 && again().length) S.q = r; else { S.tal = undefined; done(r); } }, qkeep: () => { const r = S.q; S.q = null; S.tal = undefined; done(r); }, qagain: key => { if (!useNow(T, q => q, key, '')) return; const r = roll(); S.q = null; S.tal = undefined; done(r); } } };
}

// ------------------------------------------------------------------ on the sheet
const row = (p, e, more = '') => { const x = entry(p, LN, 'talents', e.t), why = A.usable(e) ? A.whyNot(p, LN, e) : '', left = e.freq ? A.usesLeft(p, LN, e) : ''; return opt({ list: 'talents', x, key: `act/${e.key}`, name: e.act, says: `From ${esc(e.from)}${more}${e.say ? `<br>${esc(A.fill(e.say, p, LN, e))}` : ''}${why ? `<br>${esc(why)}` : left ? `<br>${esc(left)}` : ''}`, right: buttons(p, e, 'tal use', 'small primary'), inside: `${full('talents', x, { ranks: (x.ranks || []).map(r => r.n).filter(n => n <= n0(p.talents[e.t])) })}${why && e.freq ? `<p>${btn(`tal back ${e.key}`, 'Give a use back')}</p>` : ''}` }); };
export const actsOf = (p, kind) => A.acts(p, LN).filter(e => e.kind === kind), actRows = (p, kind) => actsOf(p, kind).map(e => row(p, e));
export const stateHtml = p => { const l = A.states(p, LN), n = A.notes(p, LN), wide = p.mechs.length ? l.map(e => `<li class="lp-opt on"><div><b class="lp-name">${esc(e.state)}</b><p>${esc(A.fill(e.says || '', p, LN, e))} <small>${esc(e.from)}${(p.tal[`${e.key}:s`] > 1 && !e.until?.includes?.('next-end')) ? `. ${p.tal[`${e.key}:s`]} left` : ''}</small></p></div><div class="lp-act">${btn(`tal off ${e.key}`, e.n > 1 && p.tal[`${e.key}:s`] > 1 ? 'One is over' : 'It’s over')}</div></li>`) : []; return `${wide.length ? `<ul class="lp-opts">${wide.join('')}</ul>` : ''}${n.map(x => `<p class="lp-note">${esc(x.words)} <small>${esc(x.from)}</small></p>`).join('')}`; };
/** Dice and counters, choices, and what isn't an action of its own. */
export function talentHtml(p) {
  const pool = A.pools(p, LN), loose = A.acts(p, LN).filter(e => !e.kind && !e.after), pick = A.choices(p, LN);
  const chosen = e => (e.optional ? `<label class="ln-tick"><input type="checkbox" data-ch="tal ${e.key} off"${p.tal[`${e.key}:c-off`] ? '' : ' checked'}><span><b>${esc(e.gear)}</b>: it’s aboard your mech<small>${esc(e.from)}</small></span></label>` : e.pick ? `<fieldset class="lp-pick"><legend>${esc(e.pick)}</legend>${e.of.map(o => `<label class="ln-tick"><input type="checkbox" data-ch="tal ${e.key} pick ${o.id} ${e.n}"${String(p.tal[`${e.key}:c-pick`] || '').split(',').includes(o.id) ? ' checked' : ''}><span><b>${esc(o.name)}</b>: ${esc(o.say)}</span></label>`).join('')}</fieldset>`
    : `<p class="lp-field">${esc(e.gear)}: ${Object.entries(e.choose).map(([k, l]) => `<label>${{ type: 'Type', damage: 'Damage', range: 'Reach' }[k]} <select data-ch="tal ${e.key} ${k}">${options([['', 'Choose'], ...l.map(v => { const s = Array.isArray(v) ? v.join(' ') : v; return [s, s]; })], p.tal[`${e.key}:c-${k}`] || '')}</select></label>`).join(' ')}</p>`);
  return `${pool.length ? `<div class="lp-pools">${pool.map(e => { const v = A.poolValue(p, e); return `<div><b>${esc(e.pool)}</b><small>${esc(e.from.split(':')[0])}${e.die ? `, 1d${e.die}` : ''}</small>${step(e.pool, v, `tal pool ${e.key} -1`, `tal pool ${e.key} 1`, { min: v <= n0(e.min), max: v >= (e.max ?? 99) })}</div>`; }).join('')}</div>` : ''}${pick.length ? `<div class="lp-tal"><h3>Chosen until your next Full Repair</h3>${pick.map(chosen).join('')}</div>` : ''}${loose.length ? opts(loose.map(e => row(p, e))) : ''}`;
}
/** open: what a use leads to: { resist: e => ..., tech: e => ... } */
export const TALENT = (T, due, open, settle) => ({
  use(key, way = '') { const r = useNow(T, due, key, way); if (!r) return; T.said([r.e.act, r.said].filter(Boolean).join(': ')); if (r.open) open[r.open]?.(r.e); else settle(); }, back(key) { const e = A.actOf(T.p(), LN, key); T.commit(A.giveBack(T.p(), LN, key), `${e.act}: one use back`); },
  pool(key, d) { const e = A.pools(T.p(), LN).find(x => x.key === key), p = A.stepPool(T.p(), LN, key, d); T.commit(p, `${e.pool}: ${A.poolValue(p, e)}`); }, off(key) { const e = A.states(T.p(), LN).find(x => x.key === key); if (e) T.commit(A.endState(T.p(), LN, key), `It’s over: ${e.state}`); },
  choose(v, key, what, id, n) { const e = A.choices(T.p(), LN).find(x => x.key === key); T.commit(what === 'off' ? A.choose1(T.p(), LN, key, 'off', v ? 0 : 1) : what === 'pick' ? A.choose1(T.p(), LN, key, 'pick', id, n0(n)) : A.choose1(T.p(), LN, key, what, v), `Chosen: ${e.pick || e.gear}`); },
});
