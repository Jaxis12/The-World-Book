// What the maker and the play sheet share: a page that redraws itself and keeps your place, pop-ups that explain a thing of the book, the counter to
// pick things from, and the body with its cyberware. The Role Abilities are in role.js.
import { esc } from '../../js/shared/text.js';
import { ask } from '../../js/shared/ui.js';
import { CPR, get, nameOf, md, brief, plain, money, href, pageTag, plural, signed } from './data.js';
import { slots, works, derived, canInstall, skillOf } from './rules.js';
import { filter, choices, priceOf, usual, STALLS } from './wares.js';

/**
 * A page that redraws itself after every change and keeps the scroll and the focus. o: { draw(box) -> writes the page into box.view, on: { name(args, el, e) } for data-do="name:arg",
 * change: { name(value, args, el) } for data-ch="name:arg" }. Its listeners go away with it. Returns { redraw, el, here() }.
 */
export function stage(site, o) {
  const el = document.createElement('div'); el.className = 'cr-stage'; site.view.replaceChildren(el); const box = { view: el, setTitle: site.setTitle };
  const args = s => String(s || '').split(':'), key = a => (a && el.contains(a) ? (a.dataset.do ? `[data-do="${CSS.escape(a.dataset.do)}"]` : a.dataset.ch ? `[data-ch="${CSS.escape(a.dataset.ch)}"]` : a.name ? `[name="${CSS.escape(a.name)}"]` : a.id ? `#${CSS.escape(a.id)}` : '') : '');
  const redraw = () => { if (!el.isConnected) return; const a = document.activeElement, k = key(a), pos = a?.selectionStart, open = [...el.querySelectorAll('details[data-keep][open]')].map(d => d.dataset.keep), shut = [...el.querySelectorAll('details[data-keep]:not([open])')].map(d => d.dataset.keep), rolled = [...el.querySelectorAll('[data-roll]')].map(x => [x.dataset.roll, x.scrollLeft, x.scrollTop]), y = scrollY; o.draw(box); for (const d of el.querySelectorAll('details[data-keep]')) if (open.includes(d.dataset.keep)) d.open = true; else if (shut.includes(d.dataset.keep)) d.open = false; for (const [n, l, t] of rolled) { const x = el.querySelector(`[data-roll="${n}"]`); if (x) { x.scrollLeft = l; x.scrollTop = t; } } scrollTo(0, y); if (k) { const b = el.querySelector(k); b?.focus({ preventScroll: true }); if (b && pos !== null && pos !== undefined && b.setSelectionRange) try { b.setSelectionRange(pos, pos); } catch {} } };
  el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled || !el.contains(b)) return; const [n, ...a] = args(b.dataset.do); if (n === 'tell') { e.preventDefault(); tell(a[0], a.slice(1).join(':')); return; } o.on?.[n]?.(a, b, e); });
  el.addEventListener('change', e => { const b = e.target.closest('[data-ch]'); if (!b) return; const [n, ...a] = args(b.dataset.ch); o.change?.[n]?.(b.type === 'checkbox' ? b.checked : b.value, a, b); });
  el.addEventListener('input', e => { const b = e.target.closest('[data-in]'); if (b) o.input?.[b.dataset.in]?.(b.value, b); });
  o.draw(box); return { redraw, el, here: () => el.isConnected };
}

// ------------------------------------------------------------------ explaining a thing
const row = (k, v) => (v === undefined || v === null || v === '' || v === false ? '' : `<li><span>${esc(k)}</span><b>${v === true ? 'Yes' : esc(v)}</b></li>`);
/** The numbers of a thing on one line. */
export function facts(list, x) {
  if (!x) return ''; const l = [];
  if (list === 'weapons') l.push(x.dmg ? `${x.dmg} damage` : '', x.rof ? `${x.rof} ${x.rof === 1 ? 'attack' : 'attacks'} a Turn` : '', x.mag ? `${x.mag} shots` : '', x.hands > 1 ? 'two hands' : '', x.conceal ? 'can be hidden' : '');
  else if (list === 'armor') l.push(x.shieldHp ? `${x.shieldHp} HP` : x.sp ? `SP ${x.sp}` : '', x.penalty ? Object.entries(x.penalty).filter(p => p[1]).map(([k, n]) => `${k} ${signed(n)}`).join(' ') : '');
  else if (list === 'cyberware') l.push(x.cat, x.hl ? `Humanity −${x.hl}` : 'no Humanity lost', x.gives ? `${x.gives} slots` : x.slots > 1 ? `takes ${x.slots} slots` : '');
  else if (list === 'programs' || list === 'hardware') l.push(x.class || x.cat || '', x.slots ? plural(x.slots, 'slot') : ''); else if (list === 'ammo') l.push(x.per > 1 ? `sold in packs of ${x.per}` : '');
  return l.filter(Boolean).join(', ');
}
/** Opens a thing of the book in a pop-up: what it is, its numbers, and the way to its own page. */
export function tell(list, id) {
  const x = get(list, id); if (!x) return; const num = facts(list, x), pr = x.cost !== undefined && x.cost !== null ? money(x.cost) : '';
  ask(nameOf(x), `<div class="cpr-text cr-tell">${num || pr ? `<p class="cr-facts">${esc([num, pr].filter(Boolean).join(', '))}</p>` : ''}${list === 'skills' && x.stat ? `<p class="cr-facts">Uses ${esc(get('stats', x.stat.toLowerCase())?.full || x.stat)} (${esc(x.stat)})${x.x2 ? '. Every level costs double.' : ''}</p>` : ''}${md(x.text || x.effect || x.data || '')}${x.data && x.data !== x.text ? md(x.data) : ''}${x.ability ? `<h3>${esc(x.abilityName || 'Role Ability')}</h3>${md(x.ability)}` : ''}<p><a href="${href(list, id)}">Open its page in the book</a> ${pageTag(x)}</p></div>`, { yes: '', wide: true });
}
/** A name that explains itself when pressed. */
export const what = (list, id, words) => { const x = get(list, id); return x ? `<button type="button" class="cr-what" data-do="tell:${esc(list)}:${esc(id)}">${esc(words || nameOf(x))}</button>` : esc(words || id); };
export const pop = (title, html, o = {}) => ask(title, `<div class="cpr-text cr-tell">${html}</div>`, { yes: '', wide: true, ...o });
/** Minus, a number, plus. do: the name of the action; it gets ':-1' or ':1' behind it. */
export const step = (act, n, { min = 0, max = 99, name = '', can = true, shown = n } = {}) => `<span class="cr-step"><button type="button" data-do="${esc(act)}:-1" aria-label="${esc(name)} down" ${n <= min ? 'disabled' : ''}>−</button><output aria-label="${esc(name)}">${esc(shown)}</output><button type="button" data-do="${esc(act)}:1" aria-label="${esc(name)} up" ${n >= max || !can ? 'disabled' : ''}>+</button></span>`;

// ------------------------------------------------------------------ the counter
/** The boxes to choose with for one thing: quality, what the rounds are for, body or head, the skill of a chip. */
function picks(list, x) {
  const c = choices(list, x), u = usual(list, x), sel = (k, l, name) => `<label class="cr-opt"><span class="cr-sr">${name}</span><select data-o="${k}">${l.map(([v, w]) => `<option value="${esc(v)}"${v === u[k] ? ' selected' : ''}>${esc(w)}</option>`).join('')}</select></label>`;
  return `${c.q ? sel('q', c.q.map(q => [q, `${q}, ${money(priceOf(list, x, { q }).cost)}`]), 'Quality') : ''}${c.for ? sel('for', c.for.map(f => [f, f]), 'For') : ''}${c.where ? sel('where', c.where.map(w => [w, w === 'head' ? 'Head' : 'Body']), 'Where') : ''}${c.pick ? sel('pick', c.pick.map(s => [s.id, s.name]), 'Skill') : ''}`;
}
/** What was chosen in the row a button is in. */
export const chosenIn = b => Object.fromEntries([...(b.closest('li')?.querySelectorAll('[data-o]') || [])].map(s => [s.dataset.o, s.value]));
/**
 * The counter: a search box, the stalls, and what fits. S: { q, stall, n } (kept by the page). o: { stalls, most (eb), act (the button's action), button, ch (says why cyberware can't go in), free, base }.
 */
export function counter(S, o = {}) {
  const only = STALLS.filter(s => (o.stalls ? o.stalls.includes(s.id) : !['life'].includes(s.id))), stall = only.find(s => s.id === S.stall) || (S.q ? null : only[0]), all = filter({ q: S.q, stall: stall?.id, pieces: stall?.id === 'threads' }).filter(w => only.some(s => s.id === w.stall) && !w.pieces && (w.cost !== null || o.free)), n = S.n || 24;
  const groups = stall && !S.q ? [...new Set(all.map(w => w.group))] : [], shown = groups.length > 1 && S.group && groups.includes(S.group) ? all.filter(w => w.group === S.group) : all;
  return `<div class="cr-counter"><div class="cr-find"><label><span class="cr-sr">Search</span><input type="search" name="q" data-in="q" value="${esc(S.q || '')}" placeholder="Search everything for sale" autocomplete="off"></label>${only.length > 1 ? `<div class="cpr-tabs" role="group" aria-label="Stalls">${only.map(s => `<button type="button" data-do="stall:${s.id}" aria-pressed="${stall?.id === s.id}">${esc(s.name)}</button>`).join('')}</div>` : ''}${groups.length > 1 ? `<label class="cr-opt">Kind <select data-ch="group"><option value="">All of it</option>${groups.map(g => `<option${g === S.group ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select></label>` : ''}</div>
    <ul class="cr-goods">${shown.slice(0, n).map(w => { const can = w.list === 'cyberware' && o.ch ? canInstall(o.ch, w.x) : { ok: true }, dear = !o.free && o.can && !o.can(w); return `<li${can.ok && !dear ? '' : ' class="no"'}><div>${what(w.list, w.id, w.name)}<small>${esc(facts(w.list, w.x) || brief(plain(w.x.text), 90))}</small>${can.ok ? '' : `<small class="bad">${esc(can.why)}</small>`}</div><div class="cr-buy">${picks(w.list, w.x)}<b>${o.free ? '' : money(w.cost)}</b><button type="button" class="btn small" data-do="${esc(o.act || 'add')}:${esc(w.list)}:${esc(w.id)}" ${can.ok && !dear ? '' : 'disabled'}>${dear ? 'Too dear' : esc(o.button || 'Take it')}</button></div></li>`; }).join('') || `<li><p>Nothing by that name. ${S.q ? 'Try one word of it.' : ''}</p></li>`}</ul>${shown.length > n ? `<p><button type="button" class="btn small" data-do="morewares">Show ${Math.min(40, shown.length - n)} more of ${shown.length}</button></p>` : ''}</div>`;
}

// ------------------------------------------------------------------ the body
const SHAPES = {      // one figure, 220 x 470, cut into the places cyberware goes
  Borgware: 'M110 14c25 0 36 19 34 42-1 16-8 27-17 33l1 13 36 12c14 5 20 15 22 31l12 120-8 34-13-3-3-34-16-84-4 60 10 66 4 128 6 26-34 2-8-130-12-58-12 58-8 130-34-2 6-26 4-128 10-66-4-60-16 84-3 34-13 3-8-34 12-120c2-16 8-26 22-31l36-12 1-13c-9-6-16-17-17-33-2-23 9-42 34-42z',
  Neuralware: 'M110 20c20 0 29 13 28 30H82c-1-17 8-30 28-30z', Cyberoptics: 'M88 54h17v9H88zM115 54h17v9h-17z', Cyberaudio: 'M73 50l7 3v17l-6-3zM147 50l-7 3v17l6-3z',
  External: 'M83 107l27 10 27-10 25 10-9 58H67l-9-58z', Internal: 'M69 181h82l5 54-24 12h-44l-24-12z', Cyberarm: 'M52 119l-15 16-11 112-6 34 9 27 12-28 5-32 14-72zM168 119l15 16 11 112 6 34-9 27-12-28-5-32-14-72z', Cyberleg: 'M64 243l24 11 17 2-12 72-7 124-26 2 3-34 0-94zM156 243l-24 11-17 2 12 72 7 124 26 2-3-34 0-94z', Fashionware: 'M78 44c-4-26 12-38 32-38s36 12 32 38l-6-4c2-18-9-26-26-26s-28 8-26 26z',
};
export const PLACES = { 'Full Body Conversion': ['The body', 'Full Body Conversion'], 'Exotic package': ['Exotic', 'Exotic packages'], Cyberchair: ['Chair', 'Cyberchair'], Fashionware: ['Skin and hair', 'Fashionware'], Neuralware: ['Brain', 'Neuralware'], Cyberoptics: ['Eyes', 'Cyberoptics'], Cyberaudio: ['Ears', 'Cyberaudio'], External: ['Outer body', 'External body cyberware'], Internal: ['Inner body', 'Internal body cyberware'], Cyberarm: ['Arms', 'Cyberarms'], Cyberleg: ['Legs', 'Cyberlegs'], Borgware: ['Whole frame', 'Borgware'], Chipware: ['Chips', 'Chipware'] };
/** The figure: what has metal in it is lit. on: the place that's open. */
export function figure(ch, on = '') {
  const has = c => ch.cyber.some(x => { const p = get('cyberware', x.ref); return p?.cat === c || (c === 'Neuralware' && p?.cat === 'Chipware'); }); return `<svg class="cr-body" viewBox="0 0 220 470" role="img" aria-label="Where the cyberware sits"><path class="cr-flesh0" d="M85 50c0 26 11 42 25 42s25-16 25-42z"/>${Object.entries(SHAPES).filter(([k]) => k !== 'Borgware' || has(k)).map(([k, p]) => `<path d="${p}" class="${k === 'Borgware' ? 'frame ' : ''}${has(k) ? 'lit' : ''}${on === k ? ' on' : ''}" data-do="place:${k}"><title>${PLACES[k][0]}</title></path>`).join('')}<path class="cr-spine" d="M110 90v90M110 246v10M84 78l26 12 26-12"/></svg>`;
}
/** The dots of a group of slots. */
const dots = g => (g.has === null ? '' : `<span class="cr-dots" aria-label="${g.used} of ${plural(g.has, 'slot')} used">${Array.from({ length: Math.min(14, Math.max(g.has, g.used)) }, (_, i) => `<i class="${i < g.used ? 'on' : ''}${i >= g.has ? ' over' : ''}"></i>`).join('')}</span>`);
/** The body with everything in it, place by place. o: { on (one place only), line(piece) -> what stands behind it } */
export function chrome(ch, o = {}) {
  const all = slots(ch).filter(g => g.pieces.length || g.base || g.cat === o.on), by = Object.keys(PLACES).map(k => [k, all.filter(g => g.cat === k && (!o.on || o.on === k))]).filter(([k, l]) => l.length || o.on === k);
  const li = p => { const x = get('cyberware', p.ref), ok = works(ch, p), pick = p.pick ? (skillOf(p.pick)?.name || p.pick) : ''; return `<li${ok ? '' : ' class="off"'}><div>${what('cyberware', p.ref, `${nameOf(x) || p.ref}${pick ? `: ${pick}` : ''}`)}<small>${p.pkg ? `came with ${esc(nameOf(get('cyberware', ch.cyber.find(q => q.id === p.pkg)?.ref)) || 'a set')}` : p.took || p.hl ? `Humanity −${p.took || p.hl}` : 'no Humanity lost'}${p.gone ? ', damaged' : ''}${ok ? '' : x?.pair ? '. Only works as a pair' : x?.cat === 'Chipware' ? '. Not plugged in' : '. Needs more of them to work'}</small></div>${o.line ? o.line(p, x) : ''}</li>`; };
  return `<div class="cr-chrome"><div class="cr-figure">${figure(ch, o.on)}${o.on ? '<button type="button" class="btn small" data-do="place:">The whole body</button>' : ''}</div><div class="cr-places">${by.map(([k, l]) => `<section><h3>${PLACES[k][0]}</h3>${l.length ? l.map(g => `<div class="cr-group">${g.base || g.socket || g.has !== null ? `<p>${esc(g.base || g.socket || g.id.startsWith('meat') ? g.name : PLACES[k][1])} ${dots(g)}</p>` : ''}<ul>${g.base && !get('cyberware', g.base.ref)?.givesFor ? li(g.base) : ''}${g.pieces.map(li).join('') || (g.base ? '' : '<li class="none">Nothing yet</li>')}</ul></div>`).join('') : '<p class="hint">Still all flesh.</p>'}</section>`).join('') || '<p class="cr-flesh">All flesh, no chrome.</p>'}</div></div>`;
}
/** Humanity as a tube, with what's left of Empathy. */
export const empathy = ch => { const v = derived(ch); return { hum: v.hum, most: v.humMax, full: ch.stats.EMP * 10, emp: v.emp, was: ch.stats.EMP }; };

