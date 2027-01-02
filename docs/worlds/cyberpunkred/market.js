// The market: an alley of stalls with everything the books sell (#/cpr/market), and the counter, basket and till that the Night Markets use too (night.js).
// ?as=<character> who's buying, ?c=<campaign>, ?k=<stall>, ?only=<goods> and ?by=<name> one seller's own shop and nothing else, ?q=<words>, ?x=<list>/<id> what lies on the counter, ?at=<node> the way back to the map.
import { esc } from '../../js/shared/text.js';
import { ask, say } from '../../js/shared/ui.js';
import { CPR, get, nameOf, md, img, picOf, money, pageTag, href, plain, brief, signed } from './data.js';
import { TIERS, OPEN, derived, reach, skillBase, skillFrom, spendLuck, slots, placesFor, check, uid } from './rules.js';
import { campOf, isGm, items, put, act, onAct, foldActs, chars, charOf, canEdit, saveChar, crewOf, me } from './store.js';
import { page, neon, poster, tape, sheet } from './look.js';
import { rollWindow } from './dice.js';
import { STALLS, LISTNAME, among, onlyOf, QUALITIES, wares, wareOf, filter, priceOf, packOf, choices, usual, brands, streetReach, rankOf, findDv, deals, haggleBase, opponent, till, settleDebt, sellable, sellOne, fits, rangeOf, average } from './wares.js';

const SHOW = 48, small = () => matchMedia('(max-width: 900px)').matches;
onAct('order', (d, a) => (a.k === 'say' && ['asked', 'here', 'no'].includes(a.state) ? { state: a.state } : null));

// ------------------------------------------------------------------ who's buying
const kept = { get: k => { try { return sessionStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* it's only for this visit */ } } };
export const buyers = () => chars().filter(c => canEdit(c) && !c.dead);
const called = c => c.handle || c.name || 'No name yet';
/** The character who's buying: from ?as=, else the last one, else your only one. */
export function buyer(params) { const all = buyers(), want = params?.get('as'); if (want && all.some(c => c.id === want)) kept.set('cpr-buyer', want); const id = kept.get('cpr-buyer'), mine = all.filter(c => c.owner === me() || c.owner === undefined); return all.find(c => c.id === id) || (id === '-' ? null : mine.length === 1 ? mine[0] : null); }
const crewWith = c => { const camp = c && campOf(c.camp); return camp ? crewOf(camp).filter(x => x.id !== c.id) : []; };

/** Tubes bent into what a stall sells. */
const TUBES = {
  guns: 'M5 17h34v7H24l-2 5h-6l-3 11H6l3-16H5zM18 29l1-5', ammo: 'M9 40V20q0-8 4-12 4 4 4 12v20zM21 40V20q0-8 4-12 4 4 4 12v20zM33 40V20q0-8 4-12 4 4 4 12v20zM9 34h8M21 34h8M33 34h8', armor: 'M16 7q8 7 16 0l8 5-3 9v20H11V21l-3-9zM24 12v29M11 27h26',
  chrome: 'M9 8l12 9-4 7-11-9zM20 21l9 9M29 27l5 5M31 30l10 2M30 32l8 8M28 33l1 9M17 24l9 10', gear: 'M31 7a10 10 0 0 0-11 13L7 33a5 5 0 0 0 7 7l13-13A10 10 0 0 0 40 16l-7 6-6-1-1-6z', net: 'M14 14h20v20H14zM20 20h8v8h-8zM18 14V6M24 14V6M30 14V6M18 42v-8M24 42v-8M30 42v-8M14 18H6M14 24H6M14 30H6M42 18h-8M42 24h-8M42 30h-8',
  drugs: 'M10 30L30 10a7 7 0 0 1 9 9L19 39a7 7 0 0 1-9-9zM20 20l9 9M31 33l8 7M39 33l-8 7', threads: 'M18 7l6 6 6-6 11 6-4 11-4-2v19H15V22l-4 2-4-11zM24 13v28', wheels: 'M4 31v-7l7-2 6-9h15l7 9 5 2v7h-5M29 31H18M11 31H4M18 32a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM39 32a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM17 22h15',
  life: 'M5 39V14M5 33h38v6M43 33v-6q0-5-6-5H20v11M9 27a4 4 0 1 0 8 0 4 4 0 1 0-8 0M33 6v8M29 10h8', apps: 'M14 5h20v38H14zM21 38h6M18 12h5v5h-5zM26 12h5v5h-5zM18 21h5v5h-5zM26 21h5v5h-5z',
};
const tube = id => `<svg class="mk-tube" viewBox="0 0 48 48" aria-hidden="true"><path d="${TUBES[id] || TUBES.gear}"/></svg>`;
/** The alley: every stall with its sign. on: the one you're at. counts: { id: how many }. as links or buttons with data-stall. */
export const alley = (stalls, on, counts = {}) => `<div class="mk-row" role="group" aria-label="Stalls">${stalls.map(s => `<button type="button" class="mk-stall c-${s.color}" data-stall="${esc(s.id)}" aria-pressed="${s.id === on}"><span class="mk-sign">${tube(s.icon || s.id)}<b>${esc(s.name)}</b><small>${counts[s.id] ?? ''}</small></span></button>`).join('')}</div>`;
export const card = (words, cls = '') => `<b class="mk-tag ${cls}">${words}</b>`;

// ------------------------------------------------------------------ facts in few words
/** What matters at a glance, for a list of goods, as HTML. */
export function factsOf(w, c = null) {
  const x = w.x, f = []; const put1 = (...a) => f.push(...a.filter(Boolean));
  if (w.list === 'weapons') { const s = c && x.skill && skillFrom(x.skill); put1(x.dmg && `${x.dmg} damage`, x.rof && `ROF ${x.rof}`, x.mag && `${x.mag} shots`, s && `${signed(skillBase(c, s.key, { ref: x.id }).total)} to hit`, x.quality && x.quality !== 'Standard' && `${x.quality} quality`); }
  else if (w.list === 'armor') put1(x.sp && `SP ${x.sp}`, x.shieldHp && `${x.shieldHp} HP shield`, x.penalty ? Object.entries(x.penalty).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(' ') : x.sp && 'no penalty');
  else if (w.list === 'cyberware') put1(x.hl ? `Humanity ${x.hlDice || x.hl}` : 'no Humanity Loss', x.install && x.install !== 'N/A' && x.install, x.gives && `${x.gives} slots inside`);
  else if (w.list === 'ammo') put1(`${x.per > 1 ? `${x.per} rounds` : 'each'}`, (x.fits || []).join(', ')); else if (w.list === 'attachments') put1(x.slots && `${x.slots} ${x.slots === 1 ? 'slot' : 'slots'}`);
  else if (w.list === 'programs') put1(x.class, `ATK ${x.atk}, DEF ${x.def}, REZ ${x.rez}`); else if (w.list === 'ice') put1(x.class, `PER ${x.per}, SPD ${x.spd}, ATK ${x.atk}, DEF ${x.def}, REZ ${x.rez}`); else if (w.list === 'demons') put1(`REZ ${x.rez}`, `Interface ${x.interface}`, `${x.net} NET Actions`);
  else if (x.kind === 'acpa') put1(`${x.hp} HP`, `SP ${x.sp}`, `BODY ${x.body}`); else if (w.list === 'vehicles') put1(`SDP ${x.sdp}`, `${x.seats} seats`, x.speed); else if (w.list === 'drugs') put1(x.dv && `resist DV${x.dv}`, x.hours && `${x.hours} hours`); else if (w.list === 'housing') put1(x.cost ? 'a month' : '', x.bedrooms && `${x.bedrooms} ${x.bedrooms === 1 ? 'bedroom' : 'bedrooms'}`, x.zones); else if (w.list === 'lifestyle') put1('a month'); else if (w.list === 'services') put1(x.unit); else if (w.pieces) put1(plain(x.text)); else if (w.list === 'hardware') put1(x.slots && `${x.slots} deck ${x.slots === 1 ? 'slot' : 'slots'}`);
  if (['gear', 'apps', 'fashion', 'attachments', 'hardware', 'programs'].includes(w.list) && !w.pieces && !f.length) return esc(brief(x.text || x.data || x.effect, 90) || x.maker || ''); if (x.maker) f.push(x.maker); return f.map(y => (y.length < 24 ? `<u>${esc(y)}</u>` : esc(y))).join(', ');
}
/** The whole list of numbers, for the panel. */
function numbers(w) {
  const x = w.x, r = [], add = (n, v) => { if (v !== undefined && v !== null && v !== '' && v !== false) r.push([n, v === true ? 'Yes' : v]); };
  if (w.list === 'weapons') { add('Skill', x.skill); add('Damage', x.dmg); add('Rate of Fire', x.rof); add('Magazine', x.mag); add('Rounds', x.ammo); add('Hands', x.handsVary ? '1 or 2' : x.hands); add('Hide it', x.conceal === undefined ? '' : x.conceal ? 'Yes' : 'No'); add('Autofire', x.autofire); add('Attachment slots', x.slots); if (x.quality) add('Quality', x.quality); }
  if (w.list === 'armor') { add('Stopping Power', x.sp); add('Shield', x.shieldHp && `${x.shieldHp} HP`); add('Penalty', x.sp && (x.penalty ? Object.entries(x.penalty).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ') : 'None')); add('Covers', x.where || (x.wholeBody && 'Body and head')); }
  if (w.list === 'cyberware') { add('Goes in', x.cat); add('Put in at', x.install !== 'N/A' && x.install); add('Humanity Loss', x.hl ? `${x.hlDice ? `${x.hlDice}, rolled` : x.hl}` : 'None'); add('Slots it takes', x.slots); add('Slots it gives', x.gives); add('Needs', (x.needs || x.needsAny || []).length ? [...new Set(x.needs || x.needsAny)].map(n => nameOf(get('cyberware', n)) || n).join(x.needs ? ', ' : ' or ') : ''); }
  if (w.list === 'ammo') { add('In a box', x.per > 1 ? `${x.per}${x.single ? `, but one at a time as ${x.single.join(' or ')}` : ''}` : '1'); add('Comes as', (x.fits || []).join(', ')); } if (w.list === 'attachments') { add('Slots', x.slots); add('Fits', plain(x.fits)); } if (w.list === 'hardware' || w.list === 'programs') add('Deck slots', x.slots);
  if (['programs', 'ice'].includes(w.list)) { add('Class', x.class); for (const k of ['per', 'spd', 'atk', 'def', 'rez']) add(k.toUpperCase(), x[k]); } if (w.list === 'demons') { add('REZ', x.rez); add('Interface', x.interface); add('NET Actions', x.net); add('Combat Number', x.combat); }
  if (w.list === 'vehicles') { add('SDP', x.sdp); add('HP', x.hp); add('BODY', x.body); add('On board', [...(x.weapons || []), ...(x.cyber || [])].join(', ')); add('SP', x.sp); add('Seats', x.seats); add('MOVE in combat', x.move); add('Top speed', x.speed); } if (w.list === 'drugs') { add('Resist', x.dv && `DV${x.dv}`); add('Lasts', x.hours && `${x.hours} hours`); } if (w.list === 'housing') { add('Rent', x.cost ? `${money(x.cost)} a month` : ''); add('To buy', money(x.buy)); add('Bedrooms', x.bedrooms); add('Parking', x.parking); add('Where', x.zones); } if (w.list === 'gear') { add('Slots', x.gives || ''); }
  add('Maker', x.maker); return r.length ? `<dl class="mk-nums">${r.map(([n, v]) => `<div><dt>${esc(n)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';
}

// ------------------------------------------------------------------ the counter: goods, the thing in your hand, the basket
const baskets = new Map(); let pinned = [], now = null;
/**
 * Draws a counter into host. o:
 *   key         which basket this is ('' the street, else the market's id)
 *   goods()     the wares on it: entries of wares(), a market's own may have price and gid
 *   at          { name, foe: opponent(), camp } of the place, or null on the street
 *   open(c)     { most, why, by } the dearest category open to a character here
 *   f           filters to begin with; stall: which stall
 *   finder      show search and filters
 *   tools(w)    more buttons on a thing, data-tool="..." ; tool(name, w) when one is pressed
 *   changed()   after somebody bought something; moved(f) when the filters or the thing in hand change
 */
export function counter(host, o) {
  const st = { f: { ...(o.f || {}) }, on: o.on || '', opt: {}, shown: SHOW }, basket = () => baskets.get(o.key) || [], who = () => { const c = buyer(); return c; }; let watch = null, back = null;
  host.innerHTML = `<div class="mk-floor"><div class="mk-counter">${o.finder ? '<div class="mk-find"></div>' : ''}<div class="mk-goods" role="list"></div><div class="mk-more" aria-hidden="true"></div></div><aside class="mk-panel" aria-label="In your hand"></aside></div><div class="mk-basket" role="region" aria-label="Basket"></div>`;
  const $ = s => host.querySelector(s), all = () => o.goods(), opened = c => o.open(c);
  const pr = (w, opt) => priceOf(w.list, w.x, { ...opt, ...(Number.isFinite(w.price) ? { price: w.price } : {}) });

  function finder() {
    const el = $('.mk-find'); if (!el) return; const f = st.f, here = all().filter(w => !f.stall || w.stall === f.stall), uniq = g => [...new Set(here.map(g).filter(Boolean))].sort(), sel = (n, label, list, none) => (list.length > 1 ? `<label>${label}<select name="${n}"><option value="">${none}</option>${list.map(v => { const [k, t] = Array.isArray(v) ? v : [v, v]; return `<option value="${esc(k)}"${String(f[n] || '') === k ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>` : '');
    const parts = f.stall === 'chrome' ? sel('part', 'Body part', uniq(w => w.x.cat), 'Anywhere') : sel('group', 'Kind', uniq(w => w.group), 'All kinds'), extra = `${parts}${f.stall === 'guns' ? sel('skill', 'Skill', uniq(w => w.x.skill), 'Any skill') : ''}${sel('tier', 'Up to', TIERS.filter(t => here.some(w => w.tier === t)), 'Any price')}${sel('maker', 'Maker', uniq(w => w.x.maker), 'Any maker')}${sel('book', 'Book', CPR.books.filter(b => here.some(w => w.x.src === b.id)).map(b => [b.id, b.name]), 'All books')}${sel('sort', 'Order', [['name', 'By name'], ['price', 'Cheapest first'], ['dear', 'Dearest first']], 'As in the book')}`, used = ['part', 'group', 'skill', 'tier', 'maker', 'book', 'sort'].filter(k => f[k]).length;
    el.innerHTML = `<label class="mk-search"><span>Looking for</span><input type="search" name="q" value="${esc(f.q || '')}" placeholder="${o.only ? 'Search this shop' : f.stall ? 'Search this stall' : 'Search every stall'}" enterkeyhint="search"></label><details class="mk-filters"${used || !small() ? ' open' : ''}><summary>Narrow it down${used ? ` (${used})` : ''}</summary><div>${extra}${who() ? `<label class="tick"><input type="checkbox" name="can"${f.can ? ' checked' : ''}> ${esc(called(who()))} can pay it</label>` : ''}${used || f.can ? '<button type="button" class="linklike" data-do="clear">Clear</button>' : ''}</div></details>`;
  }
  const good = w => {
    const c = who(), pic = picOf(w.id), p = pr(w, usual(w.list, w.x)), shut = c && p.tier && !reach(p.tier, opened(c).most), dear = c && p.cost > c.eb, from = choices(w.list, w.x).q && !Number.isFinite(w.price) ? pr(w, { q: 'Poor' }).cost : null;
    if (w.pieces) return `<div class="mk-good rack" role="listitem"><h4>${esc(w.name)}</h4><p>${factsOf(w)}</p><div class="mk-pieces">${w.pieces.map(y => `<button type="button" data-good="fashion/${esc(y.id)}"${st.on === `fashion/${y.id}` ? ' aria-current="true"' : ''}>${esc(y.piece || y.name)} <b>${money(y.cost)}</b></button>`).join('')}</div></div>`;
    return `<div class="mk-good${pic ? ` pic${pic.w > pic.h * 1.9 ? ' long' : ''}` : ''}${st.on === w.key ? ' on' : ''}" role="listitem">${pic ? img(w.id) : ''}<div><h4><button type="button" data-good="${esc(w.key)}"${st.on === w.key ? ' aria-current="true"' : ''}>${esc(w.name)}</button></h4><p>${factsOf(w, c)}</p></div>${p.cost === null ? card('Not for sale', 'none') : card(`${from ? '<small>from</small> ' : ''}${money(from ?? p.cost)}${shut ? '<small>needs a Fixer</small>' : dear ? '<small>too dear now</small>' : ''}`, shut ? 'shut' : dear ? 'dear' : '')}</div>`;
  };
  function goods() {
    const c = who(), f = { ...st.f, ...(st.f.can && c ? { most: c.eb } : {}) }, list = filter(f, all()), el = $('.mk-goods'); watch?.disconnect(); st.list = list;
    const draw = (from, to) => { let last = from ? list[from - 1]?.group : null; return list.slice(from, to).map(w => { const head = !f.q && !f.sort && w.group !== last ? `<h3 class="mk-shelf" role="presentation">${esc(w.group)}</h3>` : ''; last = w.group; return head + good(w); }).join(''); };
    st.shown = Math.min(Math.max(SHOW, st.shown), list.length); el.innerHTML = list.length ? draw(0, st.shown) : `<p class="cpr-empty">${f.q || f.tier || f.can || f.group || f.maker ? 'Nobody here has that. Search with fewer words, or clear the filters.' : 'This stall is empty tonight.'}</p>`;
    if (f.stall && f.q) { const n = filter({ q: f.q }, all()).length - list.length; if (n > 0) el.insertAdjacentHTML('beforeend', `<p class="mk-else"><button type="button" class="btn" data-do="everywhere">${n} more at the other stalls</button></p>`); }
    if (st.shown < list.length) { watch = new IntersectionObserver(e => { if (!e.some(y => y.isIntersecting)) return; const was = st.shown; st.shown = Math.min(list.length, was + SHOW); el.insertAdjacentHTML('beforeend', draw(was, st.shown)); if (st.shown >= list.length) watch.disconnect(); }, { rootMargin: '900px' }); watch.observe($('.mk-more')); }
  }
  const inHand = () => (st.on ? all().find(w => w.key === st.on) || wareOf(st.on) : null);
  function panel(focus = false) {
    const el = $('.mk-panel'), w = inHand(), c = who(); el.classList.toggle('open', !!w); const cover = !!w && small(); $('.mk-counter').inert = cover; if (cover) { el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); } else { el.removeAttribute('role'); el.removeAttribute('aria-modal'); }
    if (!w) { el.innerHTML = o.beside?.() || ''; return; } const x = w.x, ch = choices(w.list, x), opt = { ...usual(w.list, x), ...st.opt }, p = pr(w, opt), per = packOf(w.list, x, opt), notes = c ? fits(c, w.list, x, opt) : [], let1 = c ? opened(c) : { most: TIERS.at(-1) }, order = c && orderOf(c, w), shut = c && p.tier && !reach(p.tier, let1.most) && order?.d.state !== 'here';
    const sel = (n, label, list) => `<label>${label}<select data-opt="${n}">${list.map(([k, t]) => `<option value="${esc(k)}"${String(opt[n]) === String(k) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`, places = w.list === 'cyberware' && c ? placesFor(c, x).filter(Boolean) : [], groups = c ? slots(c) : [], names = q => brands(x, q).join(', '), twin = CPR[w.list].find(y => y.same === x.id);
    const pick = `${ch.q ? `<fieldset class="mk-q"><legend>Quality</legend>${QUALITIES.map(q => `<label><input type="radio" name="mkq" data-opt="q" value="${q}"${opt.q === q ? ' checked' : ''}> <b>${q}</b> ${money(pr(w, { q }).cost)}<small>${esc(names(q) || { Poor: 'Jams on a Critical Failure', Standard: 'Does what it should', Excellent: '+1 to hit' }[q])}</small></label>`).join('')}</fieldset>` : ''}${ch.for?.length > 1 ? sel('for', 'Made as', ch.for.map(k => [k, `${k}${x.single?.includes(k) ? ', one' : ''}`])) : ''}${ch.where ? sel('where', 'For the', [['body', 'Body'], ['head', 'Head']]) : ''}${ch.choose ? sel('pick', 'With', ch.choose.map(k => [k, nameOf(get('cyberware', k)) || k])) : ''}${ch.pick ? sel('pick', 'For the Skill', ch.pick.map(s => [s.id, `${s.name}${s.x2 ? ' (×2)' : ''}`])) : ''}${ch.rooms ? `<label>Rooms <input type="number" data-opt="rooms" min="${ch.rooms}" max="60" value="${opt.rooms}"></label>` : ''}${ch.own ? `<label class="tick"><input type="checkbox" data-opt="own"${opt.own ? ' checked' : ''}> Buy it for good, ${money(x.buy)}</label>` : ''}${places.length > 1 ? sel('at', 'Goes in', places.map(id => [id, id === 'loose' ? 'Not plugged in' : groups.find(g => g.id === id)?.name || (id.startsWith('meat:') ? 'Your own flesh' : id)])) : ''}`;
    const verb = w.list === 'cyberware' ? 'Have it put in now' : ['services', 'lifestyle'].includes(w.list) || (w.list === 'housing' && !opt.own) ? 'Pay for it' : 'Buy it now', stop = p.cost === null ? 'Nobody sells this. It comes with a Corporation’s job.' : '';
    el.innerHTML = `<div class="mk-hand c-${STALLS.find(s => s.id === w.stall)?.color || 'cyan'}"><button type="button" class="mk-shut" data-do="shut">Put it back</button>${img(w.id, '', 'mk-pic')}<h2 tabindex="-1">${esc(w.name)}</h2><p class="mk-sub">${esc([w.group, LISTNAME[w.list]].filter((v, i, a) => v && a.indexOf(v) === i).join(', '))} ${pageTag(x)}</p>
      <div class="mk-price">${p.cost === null ? card('Not for sale', 'none') : card(`${money(p.cost)}${per > 1 ? `<small>for ${per}</small>` : ''}`)}<span>${esc(p.tier || '')}</span></div>${pick ? `<div class="mk-opts">${pick}</div>` : ''}
      ${notes.length ? `<ul class="mk-fits">${notes.map(n => `<li class="${n.ok ? 'good' : 'bad'}">${esc(n.text)}</li>`).join('')}</ul>` : ''}${w.list === 'cyberware' && c?.injuries.length ? `<p class="mk-warn">${esc(called(c))} is carrying a Critical Injury (${esc(c.injuries.map(i => nameOf(get('injuries', i.ref))).join(', '))}). No surgery on that part until it’s treated.</p>` : ''}
      ${stop ? `<p class="mk-warn">${stop}</p>` : !c ? `<p>${buyers().length ? 'Pick who’s buying, at the top.' : 'Make a character first, then come back with their money.'}</p>` : shut ? fixerHtml(w, p, c, order) : `<div class="cpr-line"><button type="button" class="btn primary" data-do="now">${verb}</button><button type="button" class="btn" data-do="add">Into the basket</button></div>`}
      ${w.list === 'weapons' ? `<p><button type="button" class="linklike" data-do="pin">${pinned.includes(w.id) ? 'Take it off the comparison' : 'Compare with other weapons'}</button></p>` : ''}${o.tools ? `<div class="cpr-line mk-tools">${o.tools(w)}</div>` : ''}
      ${numbers(w)}<div class="mk-words">${md(x.text)}${x.effect && x.effect !== x.text ? md(x.effect) : ''}${x.data ? `<h3>In play</h3>${md(x.data)}` : ''}${twin ? md(twin.text) : ''}</div>${x.booth ? `<p class="hint">On the maps of the Night Markets: booth ${esc(String(x.booth).split('/').join(' and '))}.</p>` : ''}<p><a href="${href(w.list, w.id)}">Its page in the look-up</a></p></div>`;
    if (focus) { el.scrollTop = 0; el.querySelector('h2').focus({ preventScroll: !small() }); if (!small() && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'nearest' }); }
  }
  function bar() {
    const l = basket(), el = $('.mk-basket'), c = who(), sum = till(c || {}, l, { most: TIERS.at(-1), dry: true }), n = l.reduce((a, x) => a + x.n, 0);
    el.innerHTML = `${pinned.length ? `<button type="button" class="btn" data-do="compare">Compare ${pinned.length}</button>` : ''}${n ? `<span><b>${n} ${n === 1 ? 'thing' : 'things'}</b> ${money(sum.total)}${c ? ` <small>of ${money(c.eb)}</small>` : ''}</span><button type="button" class="btn primary" data-do="till">To the till</button>` : ''}`; el.hidden = !n && !pinned.length;
  }
  const line = w => ({ id: uid(), list: w.list, ref: w.id, n: 1, o: { ...usual(w.list, w.x), ...st.opt, ...(Number.isFinite(w.price) ? { price: w.price } : {}) } });
  const drop = w => { const l = line(w), had = basket().find(x => x.list === l.list && x.ref === l.ref && JSON.stringify(x.o) === JSON.stringify(l.o)); baskets.set(o.key, had ? basket().map(x => (x === had ? { ...x, n: x.n + 1 } : x)) : [...basket(), l]); };
  const pay = async (lines, whole) => { const r = await atTill({ lines, c: who(), at: o.at, open: opened(who()), keep: whole ? l => baskets.set(o.key, l) : null }); if (r) { if (whole) baskets.set(o.key, []); o.changed?.(); api.draw(); } else bar(); };
  const hold = (key, el) => { back = el || back; st.on = key; st.opt = {}; for (const b of host.querySelectorAll('[data-good]')) { const on = b.dataset.good === key; b.toggleAttribute('aria-current', on); if (on) b.setAttribute('aria-current', 'true'); b.closest('.mk-good:not(.rack)')?.classList.toggle('on', on); } panel(!!key); o.moved?.(st); };
  const shut = () => { const w = back; hold(''); if (w?.isConnected) w.focus(); };
  host.addEventListener('click', async e => {
    const g = e.target.closest('[data-good]'); if (g) { hold(g.dataset.good, g); return; } const tool = e.target.closest('[data-tool]'); if (tool) { o.tool?.(tool.dataset.tool, inHand()); return; }
    const d = e.target.closest('[data-do]')?.dataset.do, w = inHand(); if (!d) return;
    if (d === 'shut') shut(); if (d === 'clear') { st.f = { stall: st.f.stall, q: st.f.q }; finder(); goods(); o.moved?.(st); } if (d === 'everywhere') { o.stall?.('', st.f.q); }
    if (d === 'add') { drop(w); bar(); say(`${w.name} is in the basket.`); } if (d === 'now') pay([line(w)], false); if (d === 'till') pay(basket(), true);
    if (d === 'pin') { pinned = pinned.includes(w.id) ? pinned.filter(x => x !== w.id) : [...pinned, w.id].slice(-4); panel(); bar(); say(pinned.includes(w.id) ? 'Pinned. Pin up to four, then press Compare.' : 'Taken off.'); } if (d === 'compare') compare(who()).then(bar);
    if (d === 'find' || d === 'known') { await askFixer(who(), w, priceOf(w.list, w.x, { ...usual(w.list, w.x), ...st.opt }), d === 'known'); panel(); }
  });
  let typing = 0; host.addEventListener('input', e => { if (e.target.name === 'q') { clearTimeout(typing); typing = setTimeout(() => { st.f.q = e.target.value; st.shown = SHOW; goods(); o.moved?.(st); }, 140); } });
  host.addEventListener('change', e => { const t = e.target; if (t.dataset.opt) { st.opt[t.dataset.opt] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? Math.max(Number(t.min), Number(t.value) || 0) : t.value; const k = t.dataset.opt, v = t.value; panel(); host.querySelector(`.mk-panel [data-opt="${k}"]${t.type === 'radio' ? `[value="${v}"]` : ''}`)?.focus(); return; } if (t.closest('.mk-find') && t.name !== 'q') { st.f[t.name] = t.type === 'checkbox' ? t.checked : t.value; st.shown = SHOW; goods(); o.moved?.(st); } });
  host.addEventListener('keydown', e => { if (e.key === 'Escape' && st.on && !document.querySelector('dialog[open]')) { e.preventDefault(); shut(); } });
  const api = { draw() { finder(); goods(); panel(); bar(); }, stall(id, q) { st.f = { stall: id, q: q ?? '' }; st.shown = SHOW; if (st.on && small()) st.on = ''; finder(); goods(); panel(); }, stop() { watch?.disconnect(); clearTimeout(typing); }, st }; api.draw(); return api;
}

// ------------------------------------------------------------------ through a Fixer
const home = () => ({ id: '', owner: me(), d: { who: [] } });      // for what isn't in a campaign
const ordersOf = () => items('order'); const orderOf = (c, w) => ordersOf().filter(i => i.d.who === c.id && i.d.list === w.list && i.d.ref === w.id).sort((a, b) => b.d.when - a.d.when)[0] || null;
function fixerHtml(w, p, c, order) {
  const dv = findDv(p.tier), camp = campOf(c.camp); if (order?.d.state === 'asked') return '<p class="mk-warn">Ordered. Your GM says when it’s here.</p>';
  return `<div class="mk-order"><p><b>${esc(p.tier)}: not on the open street.</b> It takes a Fixer who can reach it, or a <a href="#/cpr/market/night">Night Market</a>.${order?.d.state === 'no' ? ' The last one you asked couldn’t get it.' : ''}</p><div class="cpr-line"><button type="button" class="btn primary" data-do="find">Ask around${dv ? ` (Streetwise, DV${dv})` : ''}</button><button type="button" class="btn" data-do="known">We know a Fixer</button></div><p class="hint">${camp ? 'Then your GM says whether it can be had, and when.' : 'Then you can buy it here.'}</p></div>`;
}
async function askFixer(c, w, p, known) {
  const camp = campOf(c.camp); let ok = known; if (!known) { const b = skillBase(c, 'streetwise'); let first = null; await rollWindow({ title: `Find a Fixer for: ${w.name}`, who: called(c), base: b.base, baseName: `${b.statName} ${b.stat} + ${b.name} ${b.level}`, why: b.mods, maybe: b.maybe, dv: findDv(p.tier) ?? '', luck: derived(c).luck, camp, done: r => { first ||= r; if (r.luck) saveChar(spendLuck(charOf(c.id), r.luck)); } }); if (!first) return; ok = first.ok !== false; }
  if (!ok) { say('Nobody bites. Lie low, then ask around again.'); return; } const old = orderOf(c, w); if (old && old.owner === me()) dropItem(old); const state = camp && !isGm(camp) ? 'asked' : 'here';
  put('order', camp || home(), { who: c.id, name: called(c), list: w.list, ref: w.id, cost: p.cost, state, when: Date.now() }, { sh: camp ? 'gm' : 'none' }); say(state === 'asked' ? 'Found one. Your GM decides whether it comes in.' : 'Found one. It’s here: you can buy it now.');
}
const dropItem = i => import('../../js/shared/saved.js').then(m => m.book.remove(i.id, { undo: false }));
/** Orders that wait for the GM's word, and your own that came in. */
function ordersHtml() {
  const wait = ordersOf().filter(i => i.d.state === 'asked' && isGm(campOf(i.d.v))), here = ordersOf().filter(i => i.owner === me() && i.d.state !== 'asked'), nm = i => nameOf(get(i.d.list, i.d.ref)) || i.d.ref; if (!wait.length && !here.length) return '';
  return `<section class="cpr-box c-sodium mk-orders"><h2>Word from the Fixers</h2><ul class="cpr-rows">${wait.map(i => `<li><b>${esc(i.d.name)} wants ${esc(nm(i))}, ${money(i.d.cost)}</b><span class="cpr-line"><button type="button" class="btn small primary" data-order="${i.id}" data-state="here">It’s here</button><button type="button" class="btn small" data-order="${i.id}" data-state="no">Can’t get it</button></span></li>`).join('')}${here.map(i => `<li><button type="button" class="linklike" data-good="${esc(i.d.list)}/${esc(i.d.ref)}">${esc(nm(i))} for ${esc(i.d.name)}</button><span>${i.d.state === 'here' ? 'It’s here. Come and pay.' : 'Couldn’t be had.'} <button type="button" class="linklike" data-forget="${i.id}">Forget it</button></span></li>`).join('')}</ul></section>`;
}

// ------------------------------------------------------------------ haggling, for the till and for selling
/** A block that lets a Fixer talk. foe: opponent(). only(deal): which deals make sense. st.deal is the one that was won. */
function haggler(st, { c, foe, only = () => true }) {
  const camp = campOf(c.camp), them = [c, ...crewWith(c)].filter(x => rankOf(x) > 0); st.foe ||= { base: foe?.known ? foe.base : '', rank: foe?.rank || 0 }; st.fixer ||= them[0]?.id;
  const f = () => them.find(x => x.id === st.fixer), list = () => (f() ? deals(rankOf(f())).filter(only) : []);
  return {
    html() {
      if (!them.length) return `<p class="hint">Only a Fixer gets a better deal, and nobody in ${esc(called(c))}’s crew is one.</p>`; if (st.deal) return `<p class="good"><b>${esc(st.deal.name)}</b>: ${esc(called(f()))} talked them round.</p>`; if (st.tried) return `<p>${esc(foe?.name || 'The seller')} isn’t moving on the price. One try for each deal.</p>`;
      return `<details class="mk-haggle"${st.open ? ' open' : ''}><summary>Let ${esc(called(f()))} haggle</summary><div class="mk-opts">${them.length > 1 ? `<label>Who talks<select name="fixer">${them.map(x => `<option value="${esc(x.id)}"${x.id === st.fixer ? ' selected' : ''}>${esc(called(x))}, rank ${rankOf(x)}</option>`).join('')}</select></label>` : ''}<label>For what<select name="deal">${list().map(d => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')}</select></label><label>${esc(foe?.name || 'The seller')}: COOL + Trading<input type="number" name="foebase" min="0" max="30" value="${st.foe.base}" placeholder="ask the GM"></label><label>Their Fixer rank<input type="number" name="foerank" min="0" max="10" value="${st.foe.rank}"></label></div><button type="button" class="btn" data-till="haggle">Haggle</button><p class="hint">Both sides roll. ${esc(called(f()))} has to beat them, and gets one try for this deal.</p></details>`;
    },
    async go(form, draw) {
      const v = n => form.querySelector(`[name=${n}]`)?.value; st.open = true; st.foe = { base: v('foebase') ?? '', rank: v('foerank') ?? 0 }; const want = list().find(d => d.id === v('deal')); if (!want) return; if (st.foe.base === '') { form.querySelector('[name=foebase]').focus(); say('Fill in the seller’s COOL + Trading first. Your GM knows it.'); return; }
      const t = check({ base: Number(st.foe.base) + Number(st.foe.rank || 0) }), b = haggleBase(f()); let first = null; await rollWindow({ title: `Haggle: ${want.name}`, who: called(f()), base: b.base, baseName: 'COOL + Trading', why: b.mods, maybe: b.maybe, dv: t.total, vs: `${foe?.name || 'The seller'} rolled`, luck: canEdit(f()) ? derived(f()).luck : 0, camp, done: r => { first ||= r; if (r.luck && canEdit(f())) saveChar(spendLuck(charOf(f().id), r.luck)); } });
      if (first) { st.tried = true; if (first.ok) st.deal = want; } draw();
    },
    pick(name, value) { if (name === 'fixer') { st.fixer = value; st.open = true; return true; } return false; },
  };
}

const talks = new Map();       // what a Fixer already said about a deal: closing the till doesn't give another try
/** The till: what's in the basket, the haggling, and paying. Resolves true when it was bought. keep(lines): the basket after a change. */
export async function atTill({ lines, c, at, open, keep }) {
  if (!c) { say(buyers().length ? 'Pick who’s buying first.' : 'Make a character first.'); return false; } let l = lines.map(x => ({ ...x })), done = null; const deal1 = JSON.stringify([c.id, at?.name || '', lines.map(x => `${x.list}/${x.ref}`).sort()]), st = talks.get(deal1) || {}, foe = at?.foe || null, hag = haggler(st, { c, foe }), orders = ordersOf().filter(i => i.d.who === c.id && i.d.state === 'here').map(i => `${i.d.list}/${i.d.ref}`);
  const cond = () => ({ most: open.most, open: orders, deal: st.deal, making: c.draft });
  await ask('At the till', '<div class="mk-till"></div>', { yes: '', wide: true, ready(f, d) {
    const el = f.querySelector('.mk-till'), draw = () => {
      if (st.tried) talks.set(deal1, st); if (done) { talks.delete(deal1); receipt(); return; } const cur = charOf(c.id) || c, r = till(cur, l, { ...cond(), dry: true });
      el.innerHTML = `<p>${esc(called(c))} has <b>${money(cur.eb)}</b>${at?.name ? ` at ${esc(at.name)}` : ''}.</p><ul class="mk-lines">${l.map((x, i) => { const y = get(x.list, x.ref), t = r.lines[i], more = [x.o.q !== 'Standard' && x.o.q && `${x.o.q} quality`, x.o.for, x.o.where, x.o.pick && nameOf(get('skills', x.o.pick) || get('cyberware', x.o.pick)), x.o.rooms && `${x.o.rooms} rooms`, x.o.own && 'to own'].filter(Boolean).join(', '); return `<li><div><b>${esc(nameOf(y))}</b>${more ? ` <span>${esc(more)}</span>` : ''}${t.extra ? ' <span class="good">and one for free</span>' : ''}${x.list === 'cyberware' && y.hl ? `<small>Costs ${c.draft ? y.hl : y.hlDice || y.hl} Humanity${c.draft ? '' : ', rolled when you pay'}</small>` : ''}${t.ok ? '' : `<small class="bad">${esc(t.why)}</small>`}</div><span class="mk-count"><button type="button" data-n="-1" data-i="${i}" aria-label="One less">−</button><b>${x.n}</b><button type="button" data-n="1" data-i="${i}" aria-label="One more">+</button></span><b class="mk-sum">${money(t.sum)}</b></li>`; }).join('') || '<li>The basket is empty.</li>'}</ul>${l.length ? hag.html() : ''}
        <div class="mk-total"><span>${st.deal && r.total !== r.full ? `<s>${money(r.full)}</s> ` : ''}To pay</span>${card(money(r.total))}</div>${r.owes ? `<p>The other ${money(r.owes)} within a month. Miss it, and nobody makes ${esc(called(c))} this offer again.</p>` : ''}${r.ok ? `<p class="hint">Leaves ${money(cur.eb - r.total)}.</p>` : `<p class="bad" role="status">${esc(r.why)}</p>`}<div class="cpr-line"><button type="button" class="btn primary" data-till="pay"${r.ok ? '' : ' disabled'}>Pay ${money(r.total)}</button></div>`;
    }, receipt = () => {
      const b = derived(done.was), a = derived(done.ch), put1 = done.lines.filter(x => x.hl.length); el.innerHTML = `<div role="status"><p class="cpr-verdict">Paid ${money(done.total)}. ${money(done.ch.eb)} left.</p>${put1.map(x => `<div class="mk-cut"><p><b>${esc(nameOf(get('cyberware', l.find(y => y.id === x.id).ref)))}</b> is in.</p><div class="cpr-dice">${x.hl.map(n => `<span class="cpr-die${n ? ' down' : ''}"><small>Humanity</small><b>${n ? `−${n}` : 0}</b></span>`).join('')}</div></div>`).join('')}${put1.length ? `<p>Humanity ${b.hum} to <b>${a.hum}</b>${a.emp !== b.emp ? `, and EMP ${b.emp} to <b>${a.emp}</b>` : ''}.${a.hum <= 0 ? ' <b class="bad">That’s the edge: cyberpsychosis. Tell your GM now.</b>' : ''}</p>` : ''}${done.lines.length > put1.length ? '<p>The rest is in the bag. Put armor on and load guns on the sheet.</p>' : ''}</div><div class="cpr-line"><a class="btn" href="#/cpr/crew/${encodeURIComponent(c.id)}">${esc(called(c))}’s sheet</a><button type="button" class="btn primary" data-till="close">Keep shopping</button></div>`; el.querySelector('[data-till=close]').focus();
    };
    el.addEventListener('click', e => {
      const n = e.target.closest('[data-n]'); if (n) { const i = Number(n.dataset.i), by = Number(n.dataset.n); l = l.map((x, k) => (k === i ? { ...x, n: Math.min(999, x.n + by) } : x)).filter(x => x.n > 0); keep?.(l); draw(); (el.querySelector(`[data-n="${by}"][data-i="${i}"]`) || el.querySelector('[data-till]'))?.focus(); return; }
      const t = e.target.closest('[data-till]')?.dataset.till; if (t === 'close') d.close(); if (t === 'haggle') hag.go(el, draw);
      if (t === 'pay') { const cur = charOf(c.id) || c, r = till(cur, l, cond()); if (!r.ok) { draw(); return; } saveChar({ ...r.ch, owner: cur.owner }); done = { ...r, was: cur }; for (const i of ordersOf()) if (i.owner === me() && i.d.who === c.id && l.some(x => x.list === i.d.list && x.ref === i.d.ref)) dropItem(i); draw(); }
    });
    el.addEventListener('change', e => { if (hag.pick(e.target.name, e.target.value)) draw(); }); draw();
  } }); return !!done;
}

/** Selling: everything in the bag with today's market price, to be changed when the table agrees on another. */
export async function sellWindow(c, at = null) {
  const st = {}, hag = haggler(st, { c, foe: at?.foe, only: d => d.cut }); let sold = 0;
  await ask('Sell', '<div class="mk-till"></div>', { yes: '', wide: true, ready(f) {
    const el = f.querySelector('.mk-till'), draw = (keep = -1) => { const cur = charOf(c.id) || c, list = sellable(cur); el.innerHTML = `<p>${esc(called(c))} has <b>${money(cur.eb)}</b>. These are Market Prices for each thing as new. For something used, agree on a price with your GM and fill it in.</p>${list.length ? `<ul class="mk-lines sell">${list.map(s => `<li><div><b>${esc(s.name)}</b>${s.g.quality ? ` <span>${esc(s.g.quality)} quality</span>` : ''}${s.n > 1 ? ` <span>${s.n} of ${s.of}</span>` : s.of > 1 ? ` <span>one of ${s.of}</span>` : ''}${s.g.worn ? ' <span>worn now</span>' : ''}</div><label><span class="mk-eb">Price</span><input type="number" min="0" max="9999999" value="${s.price}" aria-label="Price for ${esc(s.name)}"></label><button type="button" class="btn small" data-sell="${esc(s.g.id)}" data-count="${s.n}">Sell</button></li>`).join('')}</ul>${hag.html()}` : '<p class="cpr-empty">Nothing in the bag. Cyberware has to come out first: that’s on the sheet.</p>'}`; if (keep >= 0) (el.querySelectorAll('[data-sell]')[Math.min(keep, list.length - 1)] || f.querySelector('.x'))?.focus(); };
    el.addEventListener('click', e => { const b = e.target.closest('[data-sell]'); if (b) { const cur = charOf(c.id) || c, i = [...el.querySelectorAll('[data-sell]')].indexOf(b), eb = Number(b.closest('li').querySelector('input').value) || 0, next = sellOne(cur, b.dataset.sell, Number(b.dataset.count), eb, st.deal); saveChar({ ...next, owner: cur.owner }); sold++; say(`Sold for ${money(next.eb - cur.eb)}.`); if (st.deal || st.tried) { st.deal = null; st.tried = false; } draw(i); return; } if (e.target.closest('[data-till=haggle]')) hag.go(el, draw); });
    el.addEventListener('change', e => { if (hag.pick(e.target.name, e.target.value)) draw(); }); draw();
  } }); return sold;
}

/** Up to four weapons side by side; the best of each row stands out. */
async function compare(c) {
  const bands = CPR.ranges.find(r => r.bands)?.bands || []; const body = () => {
    const l = pinned.map(id => get('weapons', id)).filter(Boolean), hit = x => { const s = c && x.skill && skillFrom(x.skill); return s ? skillBase(c, s.key, { ref: x.id }).total : null; }, row = (name, f, best = 0, show = v => v) => { const v = l.map(f), nums = v.filter(Number.isFinite), top = best && nums.length > 1 && new Set(nums).size > 1 ? (best > 0 ? Math.max(...nums) : Math.min(...nums)) : null; return `<tr><th scope="row">${name}</th>${v.map(n => `<td${top !== null && n === top ? ' class="best"' : ''}>${n === null || n === undefined || n === '' ? '<span class="hint">no</span>' : show(n)}</td>`).join('')}</tr>`; };
    if (!l.length) return '<p class="cpr-empty">Nothing pinned.</p>'; const far = l.some(rangeOf);
    return `<div class="cpr-scroll" tabindex="0"><table class="cpr-tab mk-vs"><thead><tr><td></td>${l.map(x => `<th scope="col">${img(x.id)}${esc(x.name)}<br><button type="button" class="linklike" data-off="${esc(x.id)}">Take off</button></th>`).join('')}</tr></thead><tbody>${row('Price', x => x.cost, -1, money)}${row('Damage', x => average(x.dmg) || null, 1, n => `${esc(l.find(x => average(x.dmg) === n).dmg)} <small>about ${n}</small>`)}${row('Attacks a turn', x => x.rof, 1)}${row('Damage a turn, if all hit', x => (average(x.dmg) * x.rof) || null, 1, n => `about ${n}`)}${c ? row(`${esc(called(c))} rolls d10 +`, hit, 1) : ''}${row('Skill', x => esc(x.skill || ''))}${row('Magazine', x => x.mag, 1)}${row('Autofire', x => x.autofire, 1)}${row('Hands', x => (x.handsVary ? '1 or 2' : x.hands))}${row('Can be hidden', x => (x.conceal === undefined ? '' : x.conceal ? 'Yes' : ''))}${row('Attachment slots', x => x.slots, 1)}${far ? bands.map((b, i) => row(`DV at ${esc(b)} m`, x => rangeOf(x)?.dv?.[i] ?? null, -1)).join('') : ''}</tbody></table></div><p class="hint">Bright: the best in its row. A DV is what the roll has to beat at that distance: lower is easier.</p>`;
  };
  await ask('Side by side', `<div class="mk-cmp">${body()}</div>`, { yes: '', wide: true, ready(f, d) { d.classList.add('mk-wide'); f.addEventListener('click', e => { const b = e.target.closest('[data-off]'); if (b) { pinned = pinned.filter(x => x !== b.dataset.off); f.querySelector('.mk-cmp').innerHTML = body(); f.querySelector('[data-off], .x').focus(); } }); } });
}

// ------------------------------------------------------------------ who's at the counter
/** The strip with the buyer, their money, what's open to them, what they owe. */
export function wallet(c, open) {
  const all = buyers(), v = c && derived(c); return `<div class="mk-wallet"><label>Who’s buying<select name="who"><option value="-">Just looking</option>${all.map(x => `<option value="${esc(x.id)}"${c?.id === x.id ? ' selected' : ''}>${esc(called(x))}</option>`).join('')}</select></label>${c ? `<b class="mk-eb">${money(c.eb)}</b><span>Humanity ${v.hum}</span><span>${open.why || (open.by ? `Up to ${esc(open.most)}, through ${open.by.id === c.id ? 'their own contacts' : esc(called(open.by))}` : `Up to ${esc(open.most)} without a Fixer`)}</span><button type="button" class="btn small" data-wallet="sell">Sell something</button>${(c.owes || []).map(d => `<button type="button" class="btn small danger" data-wallet="owe" data-id="${esc(d.id)}">Pay the ${money(d.eb)} still owed</button>`).join('')}` : all.length ? '<span>Pick a character to see what they can pay and use.</span>' : '<a href="#/cpr/crew/new">Make a character to shop for</a>'}</div>`;
}
/** Listens to the wallet. again(): draw the page anew. */
export function walletOn(el, again, at = null) {
  el.addEventListener('change', e => { if (e.target.name === 'who') { kept.set('cpr-buyer', e.target.value); again(); document.querySelector('.mk-wallet select')?.focus(); } });
  el.addEventListener('click', async e => { const b = e.target.closest('[data-wallet]'), c = buyer(); if (!b || !c) return; if (b.dataset.wallet === 'sell') { if (await sellWindow(c, at)) again(); } else { const r = settleDebt(c, b.dataset.id); if (!r) { say('Not enough eurobucks for that yet.'); return; } saveChar({ ...r, owner: c.owner }); say('Paid. The deal is done.'); again(); } });
}
/** What's open on the street for somebody. */
export const street = c => { const r = streetReach(c, crewWith(c)); return { most: r.tier, by: r.by }; };
/** The picture behind the alley, when a pack has one. */
export const scene = (...ids) => { const a = ids.map(picOf).find(Boolean); return a ? `<div class="mk-back" style="background-image:url(${a.pic})" aria-hidden="true"></div>` : ''; };
/** The way back to where somebody came from. */
export const trail = params => { const c = campOf(params.get('c')), at = params.get('at'); return c ? [[c.d.name || 'The city', `#/cpr/c/${c.id}${at ? `/${encodeURIComponent(at)}` : ''}`]] : []; };

/** One loud advert a day, for something there's a picture of: the same for everybody on that day. */
function advert() {
  const l = wares().filter(w => !w.piece && !w.pieces && picOf(w.id)); if (!l.length) return ''; const w = l[(Math.floor(Date.now() / 864e5) * 37) % l.length], p = w.cost, words = ['Want it.', 'Buy it.', 'Be seen.'];
  return `<aside class="mk-advert cpr-cut" aria-label="Advert of the day"><div><h2>${words.join(' ')}</h2><p>${esc(w.name)}${Number.isFinite(p) ? `, ${money(p)}` : ''}</p><a class="btn" href="#/cpr/market?x=${esc(w.key)}">Take a look</a></div>${img(w.id)}</aside>`;
}

// ------------------------------------------------------------------ the page
let night = null;
export const leave = () => { now?.stop?.(); now = null; night?.leave?.(); };
export async function view(parts, params, site) {
  const here = location.hash; await sheet('market.css'); foldActs(); if (location.hash !== here) return; if (parts[2] === 'night') { night ||= await import('./night.js'); if (location.hash === here) night.view(parts, params, site); return; }
  const only = onlyOf(params.get('only')), by = only.length ? String(params.get('by') || 'The shop').slice(0, 80) : '', mine = among(only), goods = only.length ? () => wares().filter(mine) : () => wares();      // one seller: only what they have, and no way to the other stalls
  let c = buyer(params); const counts = {}; for (const w of goods()) if (!w.piece) counts[w.stall] = (counts[w.stall] || 0) + 1; const start = { stall: !by && STALLS.some(s => s.id === params.get('k')) ? params.get('k') : '', q: params.get('q') || '' }, on = goods().some(w => w.key === params.get('x')) ? params.get('x') : ''; if (!by && on && !start.stall && !start.q) start.stall = wareOf(on).stall;
  const el = page(site, { title: by || 'The market', cls: 'mk', crumbs: trail(params), body: '' }); el.innerHTML = `<header class="mk-alley">${scene('photo-market', 'bg-food', 'bg-shop')}<div class="mk-top"><div>${neon(esc(by || 'The market'), { tag: 'h1', color: 'sodium' })}</div>${!by && (CPR.markets.length || get('tables', 'night-market-goods')) ? `<a class="mk-night" href="#/cpr/market/night${location.hash.includes('?') ? `?${esc(new URLSearchParams([...params].filter(([k]) => ['as', 'c', 'at'].includes(k))).toString())}` : ''}">${tape('Night Markets')}<span>Dearer goods, stranger people</span></a>` : ''}</div>${trail(params).map(([w, a]) => `<a class="mk-home" href="${esc(a)}">Back to ${esc(w)}</a>`).join('')}${by ? '' : `${advert()}<div class="mk-stalls">${alley(STALLS.filter(s => counts[s.id]), start.stall, counts)}</div>`}</header><div class="mk-who"></div><div class="mk-word"></div><div class="mk-floorhost"></div>`;
  const keep = st => { const q = new URLSearchParams(params); for (const [k, v] of [['k', st.f.stall], ['q', st.f.q], ['x', st.on]]) if (v) q.set(k, v); else q.delete(k); const s = q.toString().replace(/%2F/g, '/'); history.replaceState(history.state, '', `#/cpr/market${s ? `?${s}` : ''}`); };
  const top = () => { c = buyer(); el.querySelector('.mk-who').innerHTML = wallet(c, c ? street(c) : {}); el.querySelector('.mk-word').innerHTML = ordersHtml(); }; top();
  const say1 = () => { const s = STALLS.find(y => y.id === now?.st.f.stall); return s ? s.note : ''; };
  const beside = () => `${poster({ title: 'Nothing in your hand', body: `<p>${esc(say1() || (by ? 'This is everything they sell. Press something to see what it does, what it costs and whether it fits you.' : '') || 'Pick a stall, or search them all. Press something to see what it does, what it costs and whether it fits you.')}</p>`, color: 'cyan' })}${get('rules', 'buying-and-selling') ? poster({ title: `Up to ${OPEN}: anybody`, body: '<p>For dearer goods you need a Fixer who can reach them, or a Night Market.</p>', foot: `<a href="${href('rules', 'buying-and-selling')}">How buying works</a>`, color: 'sodium' }) : ''}`;
  const lit = id => { for (const b of el.querySelectorAll('[data-stall]')) b.setAttribute('aria-pressed', b.dataset.stall === id); };
  now = counter(el.querySelector('.mk-floorhost'), { key: '', goods, only: by, at: null, open: street, f: start, on, finder: true, beside, changed: top, moved: keep, stall: (id, q) => { lit(id); now.stall(id, q); keep(now.st); } });
  el.querySelector('.mk-stalls')?.addEventListener('click', e => { const b = e.target.closest('[data-stall]'); if (!b) return; const id = b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.stall; lit(id); now.stall(id); keep(now.st); const f = el.querySelector('.mk-floorhost'); if (f.getBoundingClientRect().top > innerHeight * .75) f.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  walletOn(el.querySelector('.mk-who'), () => { top(); now?.draw(); });
  el.querySelector('.mk-word').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.order) { const i = ordersOf().find(y => y.id === b.dataset.order); act(campOf(i.d.v), i, { k: 'say', state: b.dataset.state }); if (i.owner !== me()) say('Told them.'); b.closest('li').remove(); if (i.owner === me()) top(); } if (b.dataset.forget) { dropItem({ id: b.dataset.forget }).then(top); } if (b.dataset.good) { const w = wareOf(b.dataset.good); if (w) location.hash = `#/cpr/market?x=${w.key}`; } });
  el.querySelector('.mk-row [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
export { called, crewWith, home, kept };
