// What the builder (maker.js) and the sheet (sheet.js) share: saving a change for yourself or for somebody at your table, windows that stay open while you press in them,
// an entry's full text, rows to choose from, and the window for a check.
import { esc } from '../../js/shared/text.js';
import { ask } from '../../js/shared/ui.js';
import { check, grid, href, inline, md, nameOf, pageTag, plain, signed } from './data.js';
import { diff, patch } from './rules.js';
import { bare, gave, tagName, tagWords } from './calc.js';
import { lifted, tick } from './pilottalent.js';
import { act, campOf, canEdit, charOf, holderOf, isDm, isGm, items, me, saveChar, tellRoll } from './store.js';
export const n0 = v => (Number.isFinite(Number(v)) ? Number(v) : 0), clone = x => JSON.parse(JSON.stringify(x));

// ------------------------------------------------------------------ whose pilot, and saving
/** What a game master handed to this pilot from the hidden packs (galaxytable.js, `gift`): the whole entry comes along as text, because its player doesn't have those packs. Never saved with the pilot. */
const read = new Map(), giftOf = g => { const key = `${g.id}/${g.d.x || g.d.text}`; if (!read.has(key)) { let x = null; try { x = JSON.parse(g.d.x || ''); } catch { /* too long to come along whole */ } x ||= { name: g.d.name, effect: g.d.text }; x.id ||= g.d.ref || `g-${g.id}`; read.set(key, { id: g.id, gift: `${g.d.list}/${x.id}`, x }); } return read.get(key); };
export const giftsOf = c => { const camp = campOf(c?.camp); return camp ? items('gift', camp.id).filter(g => holderOf(g) === c.id && g.owner === camp.owner && g.d.list).map(giftOf) : []; };
/** A pilot as they are now, with what was given to them. For somebody else's: with what you sent that their own page hasn't taken in yet. */
export function current(id) {
  let c = charOf(id); if (c?.copy) { const { owner } = c, pc = `pc${id}`.slice(0, 24), done = items('pc').find(i => i.id === pc)?.d.done || []; c = items('act').filter(a => a.d.to === pc && a.owner === me() && a.d.k === 'patch' && !done.includes(a.id)).sort((a, b) => a.d.when - b.d.when).reduce((x, a) => ({ ...patch(x, a.d.p), owner, copy: true }), c); }
  return c && { ...c, gifts: giftsOf(c) };
}
export const given1 = (p, list, x) => (gave(p, list, x.id) ? ' <em class="lp-gift">Handed out by the game master.</em>' : '');
export const mayEdit = c => canEdit(c) || (!!c?.copy && (isGm(campOf(c.camp)) || (isDm() && !!campOf(c.camp))));
/** Saves what changed: your own pilot at once, a player's as a note their page takes in. */
export function save(before, { gifts, ...after }) { if (canEdit(before)) saveChar({ ...after, owner: before.owner }); else if (before.copy) act(campOf(before.camp), before, { k: 'patch', p: diff(before, after) }); }
export const tell = (p, title, said) => { const c = campOf(p.camp); if (c) tellRoll(c, { who: p.callsign || p.name || 'A pilot', title, said }); };
/** Pictures a pilot can wear (p.face), by their ids in the art packs. */
export const FACES = ['pilot', 'face-1', 'face-2', 'face-3', 'face-4', 'face-5', 'face-6', 'young-pilot', 'hover-pilot', 'duelist', 'spacer', 'raider', 'crew'], faceOf = p => (FACES.includes(p.face) ? p.face : 'pilot');
export const called = p => p.callsign || p.name || 'No name yet';

// ------------------------------------------------------------------ small pieces
export const btn = (d, words, cls = 'small', more = '') => `<button type="button" class="btn ${cls}" data-do="${esc(d)}" ${more}>${words}</button>`;
export const step = (name, value, down, up, { min = false, max = false, says = '' } = {}) => `<span class="lp-step"><button type="button" data-do="${esc(down)}" aria-label="${esc(name)}: less"${min ? ' disabled' : ''}>−</button><output aria-label="${esc(name)}">${value}</output><button type="button" data-do="${esc(up)}" aria-label="${esc(name)}: more${says ? ` (${esc(says)})` : ''}"${max ? ' disabled' : ''}>+</button></span>`;
export const options = (l, on) => l.map(([v, w]) => `<option value="${esc(v)}"${String(v) === String(on) ? ' selected' : ''}>${esc(w)}</option>`).join('');
export const page = x => (pageTag(x) ? `<span class="ln-page">${esc(pageTag(x))}</span>` : '');
const KIND = { quick: 'quick action', full: 'full action', protocol: 'protocol', free: 'free action', reaction: 'reaction', tech: 'tech action', move: 'movement', passive: 'always on', pilot: 'on foot' };
export const kindWords = k => KIND[k] || k || '';
/** "Main Rifle, Range 10, 1d6 Kinetic, Reliable 2" */
export function facts(k, x = k) {
  const pairs = v => (Array.isArray(v) ? v : []), r = pairs(k.range).map(([a, b]) => `${a} ${b}`), d = pairs(k.damage).map(([a, b]) => `${a} ${b}`), t = (k.tags || []).filter(q => !/^(Exotic Gear)$/.test(tagName(q))).map(tagWords); if (typeof x.damage === 'string') { d.push(x.damage); if (x.threat) r.push(`Threat ${x.threat}`); if (!Array.isArray(x.range) && n0(x.range)) r.push(`Range ${x.range}`); if (x.line) r.push(`Line ${x.line}`); if (x.blast) r.push(`Blast ${x.blast}`); }
  const armor = x.kind === 'armor' ? [`Armor ${x.armor ?? 0}`, x.hp ? `+${x.hp} HP` : '', `Evasion ${x.evasion}`, `E-Defense ${x.edef}`, `Speed ${x.speed}`] : []; return [[x.mount, x.type].filter(w => w && w !== '???').join(' '), n0(x.sp) ? `${x.sp} SP` : '', ...armor, ...r, d.join(' + '), ...t].filter(Boolean).join(', ');
}
const FRAME = [['size', 'Size'], ['hp', 'HP'], ['armor', 'Armor'], ['evasion', 'Evasion'], ['edef', 'E-Defense'], ['heatcap', 'Heat Cap'], ['speed', 'Speed'], ['sensors', 'Sensors'], ['techattack', 'Tech Attack'], ['repcap', 'Repair Cap'], ['save', 'Save Target'], ['sp', 'SP']];
/** Everything an entry says, for reading in place. ranks: only these ranks of a talent. */
export function full(list, x, { ranks } = {}) {
  if (!x) return ''; const out = [], act = l => (l || []).map(a => `<li><b>${esc(a.name)}</b>: ${[kindWords(a.kind), a.freq].filter(Boolean).map(esc).join(', ')}</li>`).join('');
  if (list === 'frames') { out.push(`<p class="lp-facts">${FRAME.map(([k, w]) => `<span>${w} <b>${k === 'techattack' ? signed(x[k]) : esc(x[k])}</b></span>`).join('')}</p><p>Mounts: <b>${(x.mounts || []).map(esc).join(', ')}</b></p>`); for (const t of x.traits || []) out.push(`<h3>${esc(t.name)}</h3>${md(x[`trait-${t.id}`])}`); const c = x.core; if (c) { const pas = c.passive && x['core-passive'] ? `<h4>${esc(c.passive.name || 'Always on')}</h4>${md(x['core-passive'])}` : ''; out.push(`<h3>Core system: ${esc(c.name)}</h3>${pas}<h4>${esc(c.active?.name || 'Core Power')}${c.active?.kind ? ` (${kindWords(c.active.kind)})` : ''}</h4>${md(x['core-active'])}`); } }
  else if (list === 'talents') { if (x.text && !ranks) out.push(md(x.text)); for (const r of x.ranks || []) if (!ranks || ranks.includes(r.n)) out.push(`<h3>Rank ${r.n}: ${esc(r.name)}</h3>${md(x[`rank${r.n}`])}`); }
  else { const f = ['weapons', 'systems', 'pilotgear'].includes(list) ? facts(x) : ''; if (f) out.push(`<p><b>${esc(f)}</b></p>`); if (x.profiles?.length) out.push(`<ul>${x.profiles.map(o => `<li><b>${esc(o.name)}</b>: ${esc(facts(o, {}))}</li>`).join('')}</ul>`); if (x.actions?.length && ['weapons', 'systems'].includes(list)) out.push(`<ul>${act(x.actions)}</ul>`); out.push(md(x.effect || x.text || '')); if (x.effect && x.text) out.push(md(x.text)); if (x.cols && x.rows) out.push(grid(x.cols, x.rows)); if (!x.effect && !x.text && x.flavor) out.push(md(x.flavor)); }
  return out.join('');
}
export const where = (list, x) => (x?.id && !String(x.id).startsWith('t-') ? `<p class="lp-where">${page(x)} <a href="${href(list, x.id)}">Its own page</a></p>` : '');
/** One line that says what it does, in the entry's own words. */
export const gist = (x, n = 120) => { const s = plain(x?.effect || x?.text || x?.flavor || x?.rank1 || ''); return s.length > n ? `${s.slice(0, n - 1).replace(/\s\S*$/, '')}…` : s; };
/**
 * A row to choose: its name opens the full text, the button beside it takes it. o: { list, x, says, why (a reason it can't), act, label, off (words of the button that takes it away), on, open, name, right, inside }
 */
export function opt(o) {
  const x = o.x, key = o.key || `${o.list}/${x.id}`, b = o.right ?? (o.act ? btn(o.act, o.on ? o.off || 'Remove' : o.label || 'Take', `small${o.on ? '' : ' primary'}`, `aria-label="${esc(`${o.on ? o.off || 'Remove' : o.label || 'Take'}: ${nameOf(x)}`)}"${o.why && !o.on ? ' disabled' : ''}`) : '');
  return `<li class="lp-opt${o.on ? ' on' : ''}${o.why && !o.on ? ' no' : ''}"><details data-key="${esc(key)}"${o.open ? ' open' : ''}><summary><b>${esc(o.name || nameOf(x))}</b>${o.says ? `<span>${o.says}</span>` : ''}${o.why && !o.on ? `<em>${esc(o.why)}</em>` : ''}</summary><div class="ln-text">${o.inside ?? full(o.list, x)}${where(o.list, x)}</div></details><div class="lp-act">${b}</div></li>`;
}
export const opts = (l, cls = '') => `<ul class="lp-opts ${cls}">${l.join('')}</ul>`;
/** Keeps what's open open, and the keyboard where it was, when a part of the page is drawn again. */
export function redraw(el, html) {
  const open = new Set([...el.querySelectorAll('details[open][data-key]')].map(d => d.dataset.key)), a = document.activeElement, was = el.contains(a) ? a.dataset?.do || a.dataset?.ch || (a.tagName === 'SUMMARY' ? `>${a.parentElement.dataset.key}` : '') : '', at = was && a.selectionStart !== undefined && a.type !== 'number' ? [a.selectionStart, a.selectionEnd] : null; el.innerHTML = html;
  for (const d of el.querySelectorAll('details[data-key]')) if (open.has(d.dataset.key)) d.open = true; if (!was) return; const q = v => CSS.escape(v), to = was[0] === '>' ? el.querySelector(`details[data-key="${q(was.slice(1))}"] > summary`) : el.querySelector(`[data-do="${q(was)}"], [data-ch="${q(was)}"]`); if (to && !to.disabled) { to.focus({ preventScroll: true }); if (at && to.setSelectionRange) try { to.setSelectionRange(...at); } catch { /* not a text field */ } } else el.querySelector('h2')?.closest('[tabindex]')?.focus?.({ preventScroll: true });
}
/** Presses and fields of a part of the page. on['take']('talents', 'ace') for data-do="take talents ace"; ch the same for data-ch, with the field's value first. */
export function wire(el, on, ch = {}) {
  el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; const [k, ...a] = b.dataset.do.split(' '); if (on[k]) { e.preventDefault(); on[k](...a); } });
  for (const w of ['input', 'change']) el.addEventListener(w, e => { const f = e.target.closest('[data-ch]'); if (!f) return; const [k, ...a] = f.dataset.ch.split(' '), typed = /^(text|search|textarea)$/.test(f.type); if (typed ? w === 'input' : w === 'change') ch[k]?.(f.type === 'checkbox' ? f.checked : f.value, ...a); });
}
/** A window that draws itself again after each press: draw(S) gives its inside, on.* change S. Closes with on.* returning 'close'. Resolves when it's gone. */
export function win(title, S, draw, on = {}, ch = {}) {
  const from = document.activeElement?.dataset?.do; return new Promise(done => { let d = null; ask(title, '<div class="lp-win"></div>', { yes: '', wide: true, ready: (f, dia) => { d = dia; const el = f.querySelector('.lp-win'), again = () => { const had = el.contains(document.activeElement); redraw(el, draw(S)); if (had && !el.contains(document.activeElement)) (el.querySelector('[data-first]:not(:disabled)') || el.querySelector('button:not(:disabled), input'))?.focus({ preventScroll: true }); }, wrap = o => Object.fromEntries(Object.entries(o).map(([k, fn]) => [k, (...a) => { if (fn(...a) === 'close') d.close(); else if (d.open) again(); }])); f.addEventListener('submit', e => { if (e.submitter === null || !e.submitter) e.preventDefault(); }); again(); wire(el, wrap({ close: () => 'close', ...on }), wrap(ch)); setTimeout(() => el.querySelector('[data-first]')?.focus(), 0); } }).then(() => { if (from && document.activeElement === document.body) document.querySelector(`#view [data-do="${CSS.escape(from)}"]:not(:disabled)`)?.focus({ preventScroll: true }); done(S); }); });
}
/** Choosing one thing from a long list. rows: [{ list, x, says, why }]. Resolves with the entry, or null. */
export async function choose(title, rows, { lede = '', label = 'Take', kinds = null } = {}) {
  let got = null; const S = { q: '', all: !rows.some(r => !r.why), kind: '' }, off = rows.filter(r => r.why).length;
  await win(title, S, s => { const l = rows.filter(r => (s.all || !r.why) && (!s.kind || r.kind === s.kind) && (!s.q || `${nameOf(r.x)} ${plain(r.says || '')} ${gist(r.x, 400)}`.toLowerCase().includes(s.q.toLowerCase()))).sort((a, b) => !!a.why - !!b.why); return `${lede ? `<p class="hint">${lede}</p>` : ''}<div class="lp-find"><label>Search <input type="search" data-ch="q" value="${esc(s.q)}"></label>${kinds ? `<label>Kind <select data-ch="kind">${options([['', 'All'], ...kinds.map(k => [k, k])], s.kind)}</select></label>` : ''}${off && off < rows.length ? `<label class="ln-tick"><input type="checkbox" data-ch="all"${s.all ? ' checked' : ''}> Also what you can’t take now (${off})</label>` : ''}</div>${l.length ? opts(l.slice(0, 80).map(r => opt({ ...r, act: `take ${rows.indexOf(r)}`, label }))) : '<p>Nothing like that here.</p>'}${l.length > 80 ? `<p class="hint">${l.length - 80} more: search for a word.</p>` : ''}`; },
    { take: i => { got = rows[i].x; return 'close'; } }, { q: v => { S.q = v; }, all: v => { S.all = v; }, kind: v => { S.kind = v; } }); return got;
}

// ------------------------------------------------------------------ a check: d20, a bonus, Accuracy and Difficulty
/** The two counters. add: what counts already, as [[n, words, id?]]; tal: ticks of talents (pilottalent.js, rows), which can also lift one of the others by its id; extra: ticks [[key, n, words]] that whoever rolls knows about. */
export const accuracyOf = S => { const no = lifted(S.tal), l = [...(S.add || []).filter(([, , id]) => !no.has(id)).map(([n]) => n), ...(S.extra || []).filter(([k]) => S.on?.[k] && !(no.has('cover') && /^(soft|hard)$/.test(k))).map(([, n]) => n), ...(S.tal || []).filter(r => r.on).map(r => r.acc), n0(S.more)]; return { accuracy: l.filter(n => n > 0).reduce((a, b) => a + b, 0), difficulty: -l.filter(n => n < 0).reduce((a, b) => a + b, 0) }; };
export function diceBox(S) {
  const { accuracy, difficulty } = accuracyOf(S), net = accuracy - difficulty; return `<div class="lp-dice"><p class="lp-net">${net ? `${Math.abs(net)} ${net > 0 ? 'Accuracy' : 'Difficulty'}` : 'No Accuracy or Difficulty'}</p>${step('Accuracy', signed(n0(S.more)), 'less', 'more')}${(S.add || []).length ? `<ul class="lp-why">${S.add.filter(([, , id]) => !lifted(S.tal).has(id)).map(([n, w]) => `<li>${signed(n)} ${esc(w)}</li>`).join('')}</ul>` : ''}${(S.extra || []).length ? `<div class="lp-ticks">${S.extra.map(([k, n, w]) => `<label class="ln-tick"><input type="checkbox" data-ch="on ${esc(k)}"${S.on?.[k] ? ' checked' : ''}> ${esc(w)} (${signed(n)})</label>`).join('')}</div>` : ''}</div>`;
}
export const DICE = S => ({ do: { less: () => { S.more = Math.max(-6, n0(S.more) - 1); }, more: () => { S.more = Math.min(6, n0(S.more) + 1); } }, ch: { on: (v, k) => { S.on = { ...S.on, [k]: v }; }, tal: (v, id) => { S.tal = tick(S.tal || [], id, v); } } });
/** "14 on the die, +2, +5 from Accuracy" */
export const rollWords = (r, name = '') => [`${r.die} on the d20`, r.bonus ? `${signed(r.bonus)}${name ? ` ${name}` : ''}` : '', r.net ? `${signed(r.top)} from ${r.net > 0 ? 'Accuracy' : 'Difficulty'}${r.extra.length > 1 ? ` (${r.extra.join(', ')})` : ''}` : ''].filter(Boolean).join(', ');
export const big = (n, words) => `<p class="lp-big" role="status"><b>${n}</b><span>${words}</span></p>`;
/**
 * Rolls a check. o: { title, bonus, from (what the bonus is), add, extra, says (above), goal: 10 or null, words(total) what a result means, picks: [[value, words, bonus, add?]], tell(title, said), tal: ticks of talents, tick: draws them, made(rows) once when it's rolled, after(S) more under the result, on(S, roll) its presses }
 * Resolves with the last roll, or null.
 */
export async function checkWindow(o) {
  const S = { more: 0, on: {}, add: o.add || [], extra: o.extra || [], tal: o.tal || [], n: 0, pick: o.pick ?? (o.picks?.[0]?.[0] || ''), r: null }, D = DICE(S), pick = () => o.picks?.find(([v]) => String(v) === String(S.pick)), bonus = () => (pick() ? pick()[2] : 0) + n0(o.bonus), roll = () => { S.r = check({ bonus: bonus(), ...accuracyOf(S) }); if (!S.n++) o.made?.(S.tal); o.tell?.(pick() ? `${o.title}: ${pick()[1]}` : o.title, `${S.r.total} (${rollWords(S.r)})${o.goal ? `. ${S.r.total >= o.goal ? 'Success' : 'It fails'}` : ''}`); };
  await win(o.title, S, () => `${o.says ? `<div class="ln-text">${o.says}</div>` : ''}${o.picks ? `<label class="lp-field">${esc(o.pickWords || 'Roll with')} <select data-ch="pick">${options(o.picks.map(([v, w, b]) => [v, `${w} (${signed(b)})`]), S.pick)}</select></label>` : ''}<p>d20 ${bonus() ? `${signed(bonus())} ${esc(o.from || '')}` : 'without a bonus'}${o.goal ? `. ${o.goal} or more succeeds.` : '.'}</p>${diceBox(S)}${o.tick?.(S.tal) || ''}${S.r ? `${big(S.r.total, `${rollWords(S.r)}${o.words ? `<br>${o.words(S.r.total)}` : o.goal ? `<br>${S.r.total >= o.goal ? 'Success.' : 'It fails.'}` : ''}`)}${o.after?.(S) || ''}<p>${btn('roll', 'Roll again', '')} ${btn('close', 'Done', 'primary', 'data-first')}</p>` : `<p>${btn('roll', 'Roll', 'primary', 'data-first')}</p>`}`,
    { ...D.do, roll, ...(o.on?.(S, roll) || {}) }, { ...D.ch, pick: v => { S.pick = v; S.r = null; } }); return S.r && { ...S.r, pick: S.pick };
}
export { esc, inline, md, bare };
