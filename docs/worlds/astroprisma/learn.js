// The tutorial (#/ap/learn): tick what you want to learn, and a guide window goes with you through the real pages. It points at the
// real button, notices when you've done it, and has practice for the game's own dice and decisions.
// This file is only the machine. The lessons teach the books' rules, so their words are in a private pack (game-astroprisma-tutorial:
// { game: 'astroprisma', tutorial: { lessons: [...] } }); data.js leaves that pack out of the books. How a lesson is written:
//   { id, part: crew | basic | advanced | play | tour | end, title, steps: [{ t: title, x: text (md), at: address, p: a name from POINTS,
//     table: how at the table, book: how in the World Book, mark: house | own | fan, note: the ruling in words, play: [practice, see player()],
//     need: pc | aboard | fight | space (what must be there: the guide offers to make a practice one), add: a part this one builds on }] }
// An address may hold {pc}, {v}, {gm} or {camp}: a Spacefarer, a voyage, one with a game master, one in Campaign Mode. {drill} and {hero} are the
// practice voyage and its practice Spacefarer: only ever ones the guide made itself, so a practice fight never costs a real character anything. {madev} and {madepc}: made during the tutorial
// and still there; a step about one is passed over when there's none.
// tutorial.practice says what those are: { pc: { name, origin, role, skill }, voyage: name, ship, foe, raider }.
import { AP, md, get } from './data.js';
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book } from '../../js/shared/saved.js';
import { roll, onTable } from './dice.js';
import { rollChain, chainHtml, rowHtml } from './chain.js';
import { list as sheets, startSheet, save as saveSheet } from './crew.js';
import { voyages, newVoyage, crewOf } from './voyage.js';
import { startFight } from './fight.js';

/** The parts, in the order they run. basic and advanced belong to the one about voyages. */
export const PARTS = {
  crew: ['Build a Spacefarer', 'Every step of the builder, what each choice does in play, and how to use the finished sheet.'],
  voyage: ['Plan and run a voyage', 'Start a voyage, play it alone, together or with a game master, and turn random hexes into a good story.'],
  basic: ['Basic tools', 'Start, move, ask, write and end a cycle: what a first session alone needs.'],
  advanced: ['Advanced tools', 'Being the game master, playing with a crew, factions, Campaign Mode and the expansions.'],
  play: ['Learn the whole game', 'The rules in the order you need them, at the table and in the World Book, with dice to try and a scene to play.'],
  tour: ['Tour this World Book', 'Every page in the menu, what it’s for and when you’d open it.'],
  fight: ['Handle combat', 'On foot and in space, alone, together or as the game master: your turn, theirs, getting hurt, getting away, and a whole fight to play.'],
};
const RUN = ['crew', 'basic', 'advanced', 'play', 'tour', 'fight'];
/** What a part builds on, and how the choosing page says so while that part is neither ticked nor finished. */
const WANTS = { basic: ['crew', 'You’ll need a Spacefarer. Haven’t got one? Learn to build one first, or use a practice one the guide makes for you.'], advanced: ['basic', 'This builds on Basic tools: moving, the Oracle and the journal aren’t explained again.'] };

/** What a step can point at: [selector, how it's done, address or selector it's done at]. done: click | input | check | open | at | see | press.
 *  at: the address fits; see: that thing is on the page; press: a click anywhere in it. "a || b": b is pointed at while there's no a (first pick a hex, then its button). */
export const POINTS = {
  // the menu and the front page
  menu: ['.nav', ''], 'menu-crew': ['.nav [data-nav="crew"]', 'at', '^#/ap/crew$'], 'menu-voyages': ['.nav [data-nav="voyages"]', 'at', '^#/ap/voyages$'], 'menu-rules': ['.nav [data-nav="rules"]', 'at', '^#/ap/rules$'],
  'menu-tables': ['.nav [data-nav="tables"]', 'at', '^#/ap/tables$'], 'menu-gear': ['.nav [data-nav="gear"]', 'at', '^#/ap/gear$'], 'menu-market': ['.nav [data-nav="market"]', 'at', '^#/ap/market'], 'menu-shipyard': ['.nav [data-nav="shipyard"]', 'at', '^#/ap/shipyard$'],
  'menu-enemies': ['.nav [data-nav="enemies"]', 'at', '^#/ap/enemies$'], 'menu-factions': ['.nav [data-nav="factions"]', 'at', '^#/ap/factions$'], 'menu-tokens': ['.nav [data-nav="tokens"]', 'at', '^#/ap/tokens$'], 'menu-learn': ['.nav [data-nav="learn"]', ''],
  desk: ['.ap-desk', ''], continue: ['.ap-continue', ''], books: ['.ap-home .ap-cols', ''], shelf: ['.top .to-shelf', ''], find: ['#view .ap-find', 'input'], list: ['#view .ap-group .ap-list', ''], page: ['#view h1', ''],
  // the builder
  'crew-new': ['#view a[href="#/ap/crew/new"]', 'at', '^#/ap/crew/new$'], 'crew-cards': ['#view .ap-cards', ''], name: ['.ap-make [name="name"]', 'input'], 'name-roll': ['.ap-make [data-name]', 'click'], stats: ['.ap-make details.ap-help', 'open'],
  origin: ['.ap-make h2:has(+ .ap-pick [name="origin"])', 'check', '[name="origin"]'], picks: ['.ap-make .ap-choices || .ap-make h2:has(+ .ap-pick [name="origin"])', ''], role: ['.ap-make h2:has(~ .ap-pick [name="role"]):has(+ .hint)', 'check', '[name="role"]'], skill: ['.ap-make .ap-skills', 'check', '[name="skill"]'],
  make: ['.ap-make [data-make]', 'at', '^#/ap/crew/(?!new)[^/]+$'],
  // the sheet
  'sheet-name': ['.ap-sheethead', ''], hp: ['.ap-num:has(> [data-step="hp"])', 'press'], energy: ['.ap-num:has(> [data-step="energy"])', ''], hyper: ['.ap-num:has(> [data-step="hyper"])', ''], money: ['.ap-num:has(> [data-step="serum"])', ''], 'sheet-stats': ['.ap-sheet .ap-nums.stats', ''], favor: ['.ap-sheet .ap-favor', ''],
  status: ['.ap-num:has(> [data-step="status.stun"])', ''], chal: ['.ap-sheet .ap-rollbar:has([data-chal])', 'press', '[data-chal]'], weapons: ['.ap-sheet .ap-weapon', ''], memory: ['.ap-pickone:has([data-mem="0"])', ''], cyber: ['.ap-pickone:has([data-cy="0"])', ''], inv: ['.ap-sheet .ap-inv > li', ''],
  'inv-use': ['.ap-sheet .ap-inv [data-use]', 'click'], 'inv-add': ['.ap-sheet p:has(> [data-add])', ''], skills: ['.ap-sheet .ap-skill', ''], 'sheet-voyage': ['.ap-sheet [data-k="voyage"]', ''], story: ['.ap-sheet [data-k="story"]', 'input'], retire: ['.ap-sheet [data-two="retire"]', ''], 'sheet-delete': ['.ap-sheet [data-two="del"]', ''], paper: ['.ap-papersheet || .ap-sheethead', ''],
  // the voyages page
  'v-name': ['.ap-new [name="name"]', 'input'], 'v-mode': ['.ap-new fieldset:has([name="mode"])', 'press'], 'v-gm': ['.ap-new .ap-opt:has([value="gm"])', 'press'], 'v-open': ['.ap-new .ap-opt:has([value="open"])', 'press'], 'v-kind': ['.ap-new fieldset:has([name="kind"])', ''], 'v-camp': ['.ap-new .ap-opt:has([value="campaign"])', 'press'],
  'v-pc': ['.ap-new fieldset:has([name="pc"])', ''], 'v-start': ['.ap-new button.primary', 'at', '^#/ap/v/'], 'v-list': ['#view [data-now]', ''],
  // a voyage
  'ship-pick': ['.ap-build .ap-pick', 'check', '[name="apstarter"]'], 'ship-take': ['[data-sytake]', 'click'], ship: ['details.ap-fold:has([data-step="ship.hull"]) > summary', ''], bay: ['.ap-voyage .ap-bay', ''], 'ship-cargo': ['p:has(> [data-cargo])', ''],
  hex: ['.ap-map .hx.can', 'press'], map: ['.ap-map', ''], move: ['.ap-side [data-move] || .ap-map .hx.can', 'click'], found: ['.ap-side .ap-step, .ap-side .ap-hex', ''], strip: ['.ap-strip', ''], pin: ['.ap-pins p:has(> [data-pin]) || .ap-map .hx.can', 'press', '[data-pin]'], place: ['.ap-placebox || .ap-map .hx.can || .ap-map .hx.unseen', 'open'], finder: ['.ap-finder', 'open'],
  mapstyle: ['.ap-stylebar', 'press', '[data-mapstyle]'], overlay: ['[data-overlay]', 'click'], note: ['[data-notetext]', 'input'], 'note-add': ['[data-note]', 'click'], jtabs: ['.ap-jtabs', 'press', '[data-jtab]'], quest: ['p:has(> [data-addq])', 'press', '[data-addq]'],
  settle: ['.ap-dock-at || .ap-side', ''], fight: ['.ap-fight', ''], 'fight-pick': ['.ap-anyfight || .ap-map .hx.can', 'input'], 'fight-go': ['.ap-anyfight [data-fpick], .ap-side [data-fight] || .ap-map .hx.can', 'see', '.ap-fight'], 'fight-next': ['.ap-fnext', 'press', '[data-fdo="next"], [data-fask="next"], [data-fask="nextdice"]'], 'fight-end': ['.ap-fight [data-fask="end"] || .ap-fight', 'see', '.ap-voyage:not(:has(.ap-fight))'],
  'fight-look': ['.ap-fight .ap-fcards || .ap-fight', ''], 'fight-hit': ['.ap-fc.now [data-fdo="attack"] || .ap-fight .ap-fnext || .ap-fight', 'click'], 'fight-apply': ['.ap-fpend || .ap-fight .ap-fcards || .ap-fight', ''], 'fight-item': ['.ap-fc.now .ap-rollbar:has(> [data-fdo="item"]) || .ap-fight .ap-fnext || .ap-fight', ''], 'fight-run': ['.ap-fc.now [data-fdo="escape"] || .ap-fight .ap-fnext || .ap-fight', ''],
  'fight-more': ['.ap-fight .ap-fmore || .ap-fight', 'open'], 'fight-add': ['.ap-fight .ap-fadd || .ap-fight', 'open'], 'space-dice': ['.ap-fight.space .ap-fdie || .ap-fight.space .ap-fnext || .ap-fight', ''], 'space-mods': ['.ap-fight.space .ap-fmods || .ap-fight.space .ap-fnext || .ap-fight', ''], 'space-run': ['.ap-fight.space .ap-fesc || .ap-fight', ''], endcycle: ['#ap-endcycle', ''],
  crew: ['.ap-voyage .ap-crew', ''], recruit: ['.ap-voyage p:has(> [data-addc])', ''], purse: ['.ap-purse', ''], npc: ['[data-npc]', 'click'], people: ['p:has(> [data-addl])', ''], anomaly: ['.ap-anomaly || #ap-endcycle || .ap-expansions', ''], expansions: ['.ap-expansions', ''], flagships: ['.ap-flags', ''], wanted: ['.ap-wanted', ''], tales: ['.ap-expansions .ap-story', ''],
  banner: ['.ap-bnpanel', ''], 'v-over': ['.tick:has([data-over])', ''], 'v-delete': ['.ap-voyage [data-delete]', ''],
  gmhex: ['.ap-side [data-prehex] || .ap-map .hx.can', 'click'], gmshow: ['.ap-side [data-show]', 'click'], gmnotes: ['[data-gmnotes]', 'input'], gmprep: ['.ap-prep', 'open'], gmview: ['[data-preview]', 'click'], gmmaps: ['.ap-head a[href$="/maps"]', ''], camp: ['.ap-campaign', ''], 'camp-type': ['[data-cm-type="0"] || .ap-cmstep', 'click'], 'camp-side': ['[data-cm-side]', ''], 'camp-tabs': ['.ap-voyage .ap-tabs', ''], 'camp-strength': ['.ap-strength', ''], 'camp-turf': ['.ap-cmstep:has([data-cm-turf])', ''], 'camp-jump': ['.ap-gate', ''],
  // the Oracle bar
  dock: ['.apd-bar', 'see', '.apd.open'], 'dock-kinds': ['.apd-kinds', 'press', 'button'], 'dock-ask': ['.apd-compose [data-form="ask"]', 'see', '.apd-log > li:not(.apd-empty)'], 'dock-dice': ['.apd-tabs [data-tab="dice"]', 'click'], 'dock-chal': ['.apd [data-form="chal"]', ''], 'dock-own': ['.apd-own || .apd-tabs [data-tab="dice"] || .apd-bar', 'press', 'input, label'], 'dock-close': ['.apd-bar', 'see', '.apd:not(.open)'],
  // the other pages
  'rules-house': ['#view a[href="#/ap/rules/house"]', 'at', '^#/ap/rules/house$'], 'table-roll': ['#view .ap-rollbar', 'press', '[data-roll]'], 'table-own': ['.ap-ownroll', ''], 'gear-sort': ['.ap-sort', ''], stalls: ['.ap-stalls', 'press', 'a'], wall: ['.ap-wall .ap-spot', 'see', '.ap-wall .ap-spot.pick'], plan: ['.ap-plan .ap-slots', ''], 'plan-pick': ['[data-plan="0"]', 'input'],
  'enemy-moves': ['.ap-moves', ''], block: ['.ap-block', ''], ships: ['#view a[href="#/ap/ships"]', 'at', '^#/ap/ships$'], 'faction-cards': ['#view .ap-cards a', 'at', '^#/ap/factions/'], 'faction-story': ['.ap-levels', ''], 'faction-mission': ['.ap-mission', ''], 'token-set': ['[data-set]', ''], 'token-print': ['[data-print]', ''], tablekit: ['.ap-tablekit', 'open'], services: ['.ap-wares', ''],
};

/* ------------------------------------------------------------------ what this device remembers */
const KEY = 'ap.learn', NEW = () => ({ on: false, small: false, ticks: [], queue: [], l: '', s: 0, done: {}, skip: {}, well: '', made: { pc: [], v: [], drill: '', hero: '' } });
let S = null;
const state = () => { if (!S) { try { S = { ...NEW(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { S = NEW(); } S.made = { ...NEW().made, ...S.made }; } return S; };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: remembered until the page closes */ } };
/** For tests: read it from the device again. */
export const _again = () => { S = null; };

/** The lessons, from the tutorial's own pack, or [] when it isn't here. */
const pack = () => (cloud.shared?.() || []).map(x => x.pack).find(x => x?.game === 'astroprisma' && x.tutorial);
export function lessons() {
  const p = pack(); return Array.isArray(p?.tutorial.lessons) ? p.tutorial.lessons.filter(l => l?.id && l.steps?.length) : [];
}
const lesson = id => lessons().find(l => l.id === id), inPart = k => lessons().filter(l => l.part === k), finished = k => inPart(k).length > 0 && inPart(k).every(l => state().done[l.id]);
const run = () => state().queue.flatMap(inPart).concat(madeAny() || inPart('end').some(l => l.id === state().l) ? inPart('end') : []);
const myId = () => cloud.who()?.me?.id, own = () => sheets().filter(c => c.owner === myId() && (c.state || 'alive') === 'alive'), mine = () => voyages().filter(v => v.owner === myId() && !v.d.over);
const madePcs = () => state().made.pc.map(id => sheets().find(c => c.id === id)).filter(Boolean), madeVs = () => state().made.v.map(id => voyages().find(v => v.id === id)).filter(Boolean), madeAny = () => madePcs().length + madeVs().length > 0;
/** The address of a step, with {pc}, {v}, {gm} and {camp} filled in; '' when there's no such Spacefarer or voyage yet. */
export function address(at) {
  const last = l => l[l.length - 1], fit = { gm: v => v.d.mode === 'gm', camp: v => v.d.kind === 'campaign', v: v => v.d.mode !== 'gm' && v.d.kind !== 'campaign' }; let ok = true;
  const out = String(at || '').replace(/\{(pc|v|gm|camp|drill|hero|madev|madepc)\}/g, (m, k) => { const x = k === 'madev' ? last(madeVs()) : k === 'madepc' ? last(madePcs()) : k === 'drill' ? drill() : k === 'hero' ? hero() : k === 'pc' ? last(madePcs().filter(c => alive(c) && c.id !== state().made.hero)) || own().find(c => c.id !== state().made.hero) || own()[0] : last(madeVs().filter(v => !v.d.over && fit[k](v) && v !== drill())) || mine().find(v => fit[k](v) && v !== drill()) || (k === 'v' && (last(madeVs().filter(v => v !== drill())) || mine().find(v => v !== drill()))); if (!x) ok = false; return x ? x.id : ''; });
  return ok ? out : '';
}

/* ------------------------------------------------------------------ practice things: a Spacefarer, a voyage and a fight the guide makes when a step needs one */
const alive = c => !!c && (c.state || 'alive') === 'alive', drill = () => voyages().find(v => v.id === state().made.drill && !v.d.over), hero = () => { const c = sheets().find(x => x.id === state().made.hero); return alive(c) ? c : null; };
const say = () => pack()?.tutorial.practice || {}, first = l => l.find(Boolean);
function makePc() {
  const p = say().pc || {}, o = get('origins', p.origin) || AP.origins[0], r = get('roles', p.role) || AP.roles.find(x => !x.faction) || AP.roles[0]; if (!o || !r) return '';
  const c = startSheet({ name: p.name || 'Practice Spacefarer', origin: o.id, role: r.id, skill: r.skills?.some(k => k.name === p.skill) ? p.skill : r.skills?.[0]?.name }); saveSheet(c); state().made.pc.push(c.id); keep(); return c.id;
}
const shipOf = () => (get('ships', say().ship) || AP.ships.find(x => x.start))?.id || '';
/** Which voyage the step is about, by its address: { id, kind: v | gm | camp | drill }. */
const about = at => { const kind = /\{(v|gm|camp|drill)\}/.exec(at)?.[1] || '', id = kind && /^#\/ap\/v\/([^/]+)/.exec(address(at))?.[1]; return { kind, v: id ? voyages().find(x => x.id === id) : null }; };
/** Makes what's missing for this step; the page it belongs to opens by itself. */
function provide() {
  const st = step(), at = stepAt(), what = lacking(); if (!what) return; const m = state().made, { kind, v } = about(at);
  if (what === 'hero' || what === 'drill') { if (!hero()) m.hero = makePc(); if (drill() && hero() && hero().voyage !== m.drill) saveSheet({ ...hero(), voyage: m.drill }); if (!drill()) { m.drill = newVoyage({ name: say().voyage || 'Practice', pcs: [m.hero].filter(Boolean), ship: shipOf() }); m.v.push(m.drill); } }
  else if (what === 'pc') makePc();
  else if (what === 'voyage') { const free = kind === 'gm' ? '' : madePcs().find(c => alive(c) && !c.voyage && c.id !== m.hero)?.id || own().find(c => !c.voyage)?.id || makePc(), id = newVoyage({ name: kind === 'gm' ? 'Practice: game master' : kind === 'camp' ? 'Practice: campaign' : 'Practice voyage', mode: kind === 'gm' ? 'gm' : 'open', kind: kind === 'camp' ? 'campaign' : 'standard', pcs: kind === 'gm' ? [] : [free], ship: shipOf() }); m.v.push(id); }
  else if (what === 'aboard') { const c = kind === 'drill' ? sheets().find(x => x.id === (m.hero = hero() ? m.hero : makePc())) : sheets().find(x => x.id === makePc()); if (c) saveSheet({ ...c, voyage: v.id }); }
  else if (what === 'fight' || what === 'space') {
    for (const c of crewOf(v)) if (c.id === m.hero) saveSheet({ ...c, hp: 20, energy: 20 });      // a practice fight starts fresh
    const now = voyages().find(x => x.id === v.id), foe = what === 'space' ? get('ships', say().raider) || AP.ships.find(x => !x.part_of) : get('enemies', say().foe) || AP.enemies[0], put = d => { const y = book.get(v.id); book.put({ id: y.id, kind: 'a', see: y.see, d: { ...y.d, ...d } }); };
    if (kind === 'drill') put({ ship: { ...now.d.ship, hull: 20, fuel: 20 } }); if (foe) startFight(v.id, [foe.id], { put, crew: crewOf(now).filter(alive) });
  }
  keep(); const to = address(at), name = document.querySelector('.ap-new [name="name"]')?.value; if (to && to !== here()) location.hash = to; else dispatchEvent(new HashChangeEvent('hashchange'));
  setTimeout(() => { const n = document.querySelector('.ap-new [name="name"]'); if (n && name) n.value = name; draw(true); }, 300);
  return st;
}
/** What the step needs and isn't there: pc | voyage | drill | hero | aboard | fight | space, or ''. */
function lacking() {
  const st = step(), at = stepAt(); if (!st) return ''; const { kind, v } = about(at);
  if (/\{hero\}/.test(at) && !hero()) return 'hero'; if (kind === 'drill' && (!v || !hero())) return 'drill'; if (/\{pc\}/.test(at) && !address(at)) return 'pc'; if (kind && !v) return 'voyage';
  if (st.need === 'pc') return own().length ? '' : 'pc'; if (!st.need || !v) return ''; if (!crewOf(v).some(alive)) return 'aboard'; if (st.need === 'aboard') return '';
  const f = v.d.fight; return f?.on && !!f.space === (st.need === 'space') ? '' : f?.on && kind !== 'drill' ? '' : st.need;
}

/* ------------------------------------------------------------------ practice: a short script the reader plays */
/** Works out "init>foe", "d+vig-armor" or "a>=1&b<3" with the practice's own numbers. Comparisons give true or false. */
export function work(text, vars = {}) {
  const t = String(text ?? '').trim(); if (!t) return true;
  if (t.includes('|')) return t.split('|').some(x => work(x, vars)); if (t.includes('&')) return t.split('&').every(x => work(x, vars));
  const c = t.match(/^(.+?)(>=|<=|!=|>|<|=)(.+)$/); if (c) { const a = work(c[1], vars), b = work(c[3], vars); return { '>': a > b, '<': a < b, '>=': a >= b, '<=': a <= b, '=': a === b, '!=': a !== b }[c[2]]; }
  let sum = 0; for (const [, sign, body] of t.replace(/\s+/g, '').matchAll(/([+-]?)([^+-]+)/g)) sum += (sign === '-' ? -1 : 1) * body.split('*').reduce((n, x) => n * (/^\d+$/.test(x) ? Number(x) : Number(vars[x]) || 0), 1);
  return sum;
}
const fill = (text, vars) => String(text || '').replace(/\{([a-z0-9_+*-]+)\}/gi, (m, k) => (typeof vars[k] === 'string' ? vars[k] : String(work(k, vars))));
/** Plays a practice in box: { say }, { set: { name: sum } }, { roll: '2d6', as, label }, { ask, options: [{ t, if, right, why, then }] },
 *  { when: [[test, nodes], …] }, { table: id, opt, label }, { chain: id, label }, { write: prompt }. finish() runs after the last one. */
export function player(box, nodes, finish) {
  const vars = {}, add = (html, cls = '') => { const d = document.createElement('div'); d.className = `ap-pr ${cls}`; d.innerHTML = html; box.append(d); return d; };
  // the newest thing to press comes into view, unless what was just said would then go out of it at the top
  const settle = (el, next) => { next(); const more = el.nextElementSibling || el, end = box.lastElementChild || el; end.scrollIntoView({ block: 'nearest' }); const v = box.closest('.ap-gbody'); if (v && el.getBoundingClientRect().top < v.getBoundingClientRect().top) el.scrollIntoView({ block: 'start' }); (end.querySelector('button:not(:disabled), textarea, input') || more.querySelector('button, textarea'))?.focus({ preventScroll: true }); };
  const press = (label, f, die2) => {
    const d = add(`<button type="button" class="btn primary small">${esc(fill(label, vars))}</button>${die2 ? `<label class="ap-prown">or your own ${esc(die2)}: <input type="number" inputmode="numeric" min="1" max="${die2.slice(1)}" aria-label="What your own ${esc(die2)} shows"></label>` : ''}`, 'act'), b = d.firstElementChild, i = d.querySelector('input'); let gone = false;
    const go2 = n => { if (gone) return; gone = true; b.disabled = true; f(d, n); }; b.addEventListener('click', () => go2()); i?.addEventListener('change', () => { const n = Number(i.value); if (Number.isInteger(n) && n >= 1 && n <= Number(die2.slice(1))) go2(n); else i.value = ''; });
  };
  const go = (list, then) => {
    const [n, ...rest] = list, next = () => go(rest, then); if (!n) return then();
    if (n.say) { add(md(fill(n.say, vars)), 'say'); return next(); }
    if (n.set) { for (const [k, v] of Object.entries(n.set)) vars[k] = Number(work(v, vars)); return next(); }
    if (n.when) { const hit = n.when.find(([test]) => work(test, vars)); return go(hit ? hit[1] : [], next); }
    if (n.roll) return press(n.label || `Roll ${n.roll}`, (d, own) => { const r = own ? { total: own, dice: [own] } : roll(n.roll); vars[n.as || 'r'] = r.total; r.dice.forEach((x, i) => { vars[`${n.as || 'r'}${i + 1}`] = x; }); d.innerHTML = `<p class="ap-prroll" role="status"><span>${esc(fill(n.label || n.roll, vars))}</span> ${r.dice.map(x => `<i>${x}</i>`).join('')}</p>`; settle(d, next); }, /^d\d+$/.test(n.roll) ? n.roll : '');
    if (n.table) { const t = get('tables', n.table); if (!t) return next(); return press(n.label || `Roll on ${t.name}`, d => { const r = onTable(t, [], undefined, n.opt || 0); vars[n.as || 'r'] = r.n; d.innerHTML = `<p class="ap-prroll" role="status"><span>${esc(t.name)}</span> ${r.roll.dice.map(x => `<i>${x}</i>`).join('')}</p>${rowHtml(t, r.row, { links: false })}`; settle(d, next); }); }
    if (n.chain) { const t = get('tables', n.chain); if (!t) return next(); return press(n.label || `Roll on ${t.name}`, d => { d.innerHTML = chainHtml(rollChain(t.id)); settle(d, next); }); }
    if (n.write) { const d = add(`<label>${esc(fill(n.write, vars))}<textarea rows="2"></textarea></label><button type="button" class="btn small">That’s mine</button><small>Only for practice: it isn’t saved.</small>`, 'write'); d.querySelector('button').addEventListener('click', e => { e.target.remove(); d.querySelector('small').remove(); settle(d, next); }); return undefined; }
    if (n.ask) {
      const open = n.options.filter(o => work(o.if, vars)); if (!open.length) return next();
      const d = add(`<p class="ap-prask">${esc(fill(n.ask, vars))}</p><div class="ap-propts">${open.map((o, i) => `<button type="button" class="btn small" data-o="${i}">${esc(fill(o.t, vars))}</button>`).join('')}</div>`, 'ask');
      const right = o => (typeof o.right === 'string' ? work(o.right, vars) : !!o.right), graded = open.some(o => o.right !== undefined);
      d.addEventListener('click', e => { const b = e.target.closest('[data-o]'); if (!b || b.disabled) return; const o = open[b.dataset.o]; d.querySelectorAll('[data-o]').forEach((x, i) => { x.disabled = true; if (graded && right(open[i])) x.classList.add('right'); }); b.classList.add('mine');
        const why = document.createElement('div'); why.className = 'ap-prwhy'; why.setAttribute('role', 'status'); why.innerHTML = `${graded ? `<b>${right(o) ? 'Right.' : 'Not this one.'}</b> ` : ''}${md(fill(o.why || n.why || '', vars))}`; d.append(why); settle(d, () => go(o.then || [], next)); });
      return undefined;
    }
    return next();
  };
  go(nodes || [], finish);
}

/* ------------------------------------------------------------------ the guide window */
let card = null, ring = null, timer = 0, key = '', done = false, aim = false, corner = '', was = '', arrived = '', settling = 0;
const here = () => location.hash.split('?')[0], onAp = () => /^#\/ap(\/|$)/.test(location.hash), step = () => lesson(state().l)?.steps[state().s];
/** Where the step happens: its own address, or the last one before it in the lesson. */
const stepAt = () => { const l = lesson(state().l)?.steps || []; for (let i = state().s; i >= 0; i--) if (l[i]?.at) return l[i].at; return ''; };
const seen = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
/** What the step points at, on the page as it is now (pages draw themselves again, so it's looked up every time). */
function target() { const p = POINTS[step()?.p]; if (!p) return null; let first = null; for (const sel of p[0].split(' || ')) { const all = [...document.querySelectorAll(sel)].filter(e => !card?.contains(e)), hit = all.find(seen); if (hit) return hit; first ||= all[0]; } return first || null; }
const off = () => { const at = stepAt(), to = address(at); return !!at && !done && (!to || !!lacking() || (to !== here() && !(isDone() && POINTS[step().p]?.[1] === 'at'))); };
function isDone() { const p = POINTS[step()?.p]; if (!p) return false; if (p[1] === 'at') return new RegExp(p[2]).test(here()); return p[1] === 'see' ? !!document.querySelector(p[2]) : false; }
const tasked = () => !!(POINTS[step()?.p]?.[1] || step()?.play);

/** Did the reader just do it? Watches the page itself; nothing on the page is changed. */
function notice(e) {
  if (!state().on || done) return; const p = POINTS[step()?.p], t = e.target; if (!p || !t?.closest || card?.contains(t)) return;
  const box = p[0].split(' || ')[0], inside = s => t.closest(s), sub = p[2] && ['check', 'press'].includes(p[1]) && t.closest(p[2]); if (e.type === 'keydown') { if (p[1] === 'press' && t.closest('.hx') && inside(box) && ['Enter', ' '].includes(e.key)) mark(); return; }
  if ((p[1] === 'click' && e.type === 'click' && inside(box)) || (p[1] === 'press' && e.type === 'click' && inside(box) && (!p[2] || sub)) || (p[1] === 'check' && ['click', 'change'].includes(e.type) && sub)
    || (p[1] === 'input' && ['input', 'change'].includes(e.type) && inside(box) && String(t.value || '').trim()) || (p[1] === 'open' && e.type === 'toggle' && t.matches(box) && t.open)) mark();
}
let doneAt = '';
function mark(already = false) { if (done) return; done = true; if (!already) doneAt = `${S.l}/${S.s}`; const l = card?.querySelector('.ap-gdone'); if (l) l.innerHTML = already ? `Nothing to do here: this is so already. Press ${nextWord()}, or try it anyway.` : `<b>Done.</b> Press ${nextWord()} when you’re ready.`; card?.querySelector('[data-g="next"]')?.classList.add('primary'); card?.classList.add('ok'); }
/** Remembers what the reader makes while the guide is open, so the last lesson can show how to delete it. */
function remember() {
  const h = here(), m = state().made; if (h === was) return; const pc = /^#\/ap\/crew\/(?!new$)([^/]+)$/.exec(h), v = /^#\/ap\/v\/([^/]+)$/.exec(h);
  if (pc && was === '#/ap/crew/new' && !m.pc.includes(pc[1])) { m.pc.push(pc[1]); keep(); } if (v && was === '#/ap/voyages' && started && !m.v.includes(v[1])) { m.v.push(v[1]); keep(); } started = false; was = h;
}
let started = false; const WATCH = ['click', 'input', 'change', 'toggle', 'keydown'];
const MARKS = { house: ['House ruling', 'The book doesn’t say, or can be read two ways: this is how this World Book plays it.'], own: ['Player-made expansion', 'The owner of this World Book wrote it: it isn’t an official book.'], fan: ['Fan-made', 'Made by a fan, not an official book.'] };

const nextWord = () => (S.s < (lesson(S.l)?.steps.length || 0) - 1 ? 'Next' : run().findIndex(x => x.id === S.l) >= run().length - 1 ? 'Finish' : 'Next lesson');
function draw(focus = false) {
  const l = lesson(state().l), st = step(); if (!l || !st) return;
  if (!card) {
    card = document.createElement('section'); card.className = 'ap-guide'; card.id = 'ap-guide'; card.setAttribute('aria-label', 'Tutorial'); ring = document.createElement('div'); ring.className = 'ap-gring'; ring.setAttribute('aria-hidden', 'true');
    card.addEventListener('click', act); card.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); state().small = true; keep(); draw(true); } });
  }
  const all = run(), n = all.findIndex(x => x.id === l.id), last = S.s >= l.steps.length - 1; done = isDone() || doneAt === `${l.id}/${S.s}`; const kin = inPart(l.part), base = st.add && !S.queue.includes(st.add) && !finished(st.add) ? st.add : '';
  card.classList.toggle('small', !!S.small); card.classList.toggle('ok', done);
  card.innerHTML = `<header><h2 tabindex="-1">${S.small ? esc(st.t) : 'Tutorial'}</h2><button type="button" data-g="small" aria-expanded="${!S.small}" aria-label="${S.small ? 'Open the guide' : 'Make the guide small'}">${S.small ? '□' : '_'}</button><button type="button" data-g="close" aria-label="Leave the tutorial (your place is kept)">×</button></header>
    ${S.small ? '' : `<div class="ap-gbody" tabindex="0" role="group" aria-label="This step"><p class="ap-gwhere">${esc(PARTS[l.part]?.[0] || 'Tidy up')} · lesson ${kin.findIndex(x => x.id === l.id) + 1} of ${kin.length}: <b>${esc(l.title)}</b></p><h3 tabindex="-1">${esc(st.t)}</h3>${(st.mark ? [].concat(st.mark) : []).map(m => `<p class="ap-gmarked"><span class="ap-gmark ${m}">${esc(MARKS[m]?.[0] || '')}</span> <small>${esc(m === 'house' && st.note ? st.note : MARKS[m]?.[1] || '')}</small></p>`).join('')}
      <div class="ap-gaway"></div>${md(st.x)}${base ? `<p class="ap-gadd"><button type="button" class="btn small" data-g="add" data-part="${base}">Go through ${esc(PARTS[base][0])} first</button></p>` : ''}${st.table ? `<div class="ap-gtwo"><b>At the table, with paper and dice</b>${md(st.table)}</div>` : ''}${st.book ? `<div class="ap-gtwo site"><b>In the World Book</b>${md(st.book)}</div>` : ''}${st.made ? madeHtml() : ''}<div class="ap-gplay"></div><p class="ap-gdone" role="status"></p></div>${st.play ? '<button type="button" class="ap-gmore" data-g="play" hidden>There’s something to try below ↓</button>' : ''}
    <footer><span class="ap-gdots" role="img" aria-label="Step ${S.s + 1} of ${l.steps.length}">${l.steps.map((x, i) => `<i class="${i < S.s ? 'was' : i === S.s ? 'on' : ''}"></i>`).join('')}</span><button type="button" class="btn small" data-g="back" ${n === 0 && S.s === 0 ? 'disabled' : ''}>Back</button><button type="button" class="btn small" data-g="skip">Skip lesson</button><button type="button" class="btn small ${tasked() && !done ? '' : 'primary'}" data-g="next">${last ? (n === all.length - 1 ? 'Finish' : 'Next lesson') : 'Next'}</button></footer>`}`;
  if (done && !S.small) { done = false; mark(doneAt !== `${l.id}/${S.s}`); }
  const box = card.querySelector('.ap-gplay'); if (box && st.play) player(box, st.play, () => { if (!POINTS[st.p]?.[1]) mark(); });
  const more = card.querySelector('.ap-gmore'), text = card.querySelector('.ap-gbody'); if (more && text) { const low = () => { const last = [...box.children].at(-1); more.textContent = box.querySelector('.mine') ? 'There’s more below ↓' : 'There’s something to try below ↓'; more.hidden = !last || !last.matches('.act, .ask, .write') || last.getBoundingClientRect().top < text.getBoundingClientRect().bottom - 40; }; new MutationObserver(() => setTimeout(low, 60)).observe(box, { childList: true }); text.addEventListener('scroll', low, { passive: true }); setTimeout(low, 60); }
  key = `${S.l}/${S.s}`; arrived = ''; aim = true; tick(); if (focus) (card.querySelector('h3') || card.querySelector('h2'))?.focus({ preventScroll: true });
}
/** The step's page isn't open, or needs something that isn't made yet: say so, with a way there. */
const LACK = {
  pc: ['This step needs a Spacefarer, and you have none yet.', 'Make me a practice one', '#/ap/crew/new', 'Build my own'], hero: ['This is about a practice Spacefarer, so nothing happens to your own.', 'Make the practice Spacefarer'],
  voyage: ['This step needs a voyage, and there isn’t one yet.', 'Start a practice one', '#/ap/voyages', 'Start my own'], drill: ['Here you fight for practice, on a voyage of its own with its own Spacefarer. Your real ones aren’t touched.', 'Make the practice voyage'],
  aboard: ['Nobody is aboard this voyage, so there’s nobody to play.', 'Put a practice Spacefarer aboard'], fight: ['No fight on foot is going on here.', 'Start a practice fight'], space: ['No space battle is going on here.', 'Start a practice battle'],
};
function away() {
  const el = card?.querySelector('.ap-gaway'); if (!el) return; const to = address(stepAt()), what = lacking(), k = what || (off() ? to : '') || (/\{made/.test(stepAt()) && !to ? 'gone' : ''); if (el.dataset.k === k) return; el.dataset.k = k;
  if (!k) { el.innerHTML = ''; return; } if (k === 'gone') { el.innerHTML = '<p>It’s deleted. Go on with Next.</p>'; return; } const about2 = /\{made(v|pc)\}/.exec(stepAt()); if (!what && about2) { const l = about2[1] === 'v' ? madeVs() : madePcs(), x = l.at(-1), name = (about2[1] === 'v' ? x?.d.name : x?.name) || 'No name yet'; el.innerHTML = `<p>${l.length > 1 ? `The tutorial made <b>${l.length}</b> of these. One is` : 'The tutorial made this one:'} <b>${esc(name)}</b>. <button type="button" class="btn small" data-g="go">Take me there</button></p><p><small>Keeping it? Press Next.</small></p>`; return; }
  if (!what) { el.innerHTML = '<p>This step is on another page. <button type="button" class="btn small" data-g="go">Take me there</button></p>'; return; }
  const [why, make, href, mine2] = LACK[what], gm = what === 'voyage' && { gm: 'This step needs a voyage with a game master, and there isn’t one yet.', camp: 'This step needs a voyage in Campaign Mode, and there isn’t one yet.' }[about(stepAt()).kind];
  el.innerHTML = `<p>${gm || why}</p><p><button type="button" class="btn small primary" data-g="make">${make}</button>${href ? ` <a class="btn small" href="${href}">${mine2}</a>` : ''}</p><p><small>${['fight', 'space'].includes(what) ? 'It’s only practice.' : 'It’s real, like any other: the lesson “Keep it, or tidy up” at the very end shows how to delete it.'} Or read on without it.</small></p>`;
}
const madeHtml = () => { const p = madePcs(), v = madeVs(); return p.length + v.length ? `<ul class="ap-gmade">${v.map(x => `<li>Voyage: <a href="#/ap/v/${esc(x.id)}">${esc(x.d.name || 'A voyage')}</a></li>`).join('')}${p.map(x => `<li>Spacefarer: <a href="#/ap/crew/${esc(x.id)}">${esc(x.name || 'No name yet')}</a></li>`).join('')}</ul>` : '<p>Nothing made during the tutorial is left.</p>'; };

function act(e) {
  const b = e.target.closest('[data-g]'); if (!b) return; const l = lesson(state().l), all = run(), i = all.findIndex(x => x.id === l?.id), what = b.dataset.g;
  if (what === 'small') { S.small = !S.small; keep(); draw(true); }
  if (what === 'close') { S.on = false; keep(); stop(); if (here() === '#/ap/learn') redraw?.(); else document.querySelector('#view h1')?.setAttribute('tabindex', '-1'); document.querySelector('#view h1')?.focus({ preventScroll: true }); }
  if (what === 'go') { const to = address(stepAt()); if (to) location.hash = to; } if (what === 'make') return void provide(); if (what === 'play') return void [...(card.querySelector('.ap-gplay')?.children || [])].at(-1)?.scrollIntoView({ block: 'start' });
  if (what === 'add') { const k = b.dataset.part, l2 = inPart(k); if (!l2.length) return; S.queue = RUN.filter(x => x === k || S.queue.includes(x)); return void to((l2.find(x => !S.done[x.id]) || l2[0]).id, 0); }
  // a step about deleting something that isn't there is passed over
  const real = (n, d) => { while (n > 0 && n < l.steps.length - 1 && /\{made/.test(l.steps[n].at || '') && !address(l.steps[n].at)) n += d; return n; };
  if (what === 'next' && S.s < l.steps.length - 1) to(l.id, real(S.s + 1, 1));
  else if (what === 'next' || what === 'skip') {
    if (what === 'next') { S.done[l.id] = 1; delete S.skip[l.id]; } else if (!S.done[l.id]) S.skip[l.id] = 1;
    const next = run()[i + 1]; if (next) to(next.id, 0); else { Object.assign(S, { on: false, l: '', s: 0, well: l.part === 'end' ? S.queue.at(-1) || 'end' : l.part }); keep(); stop(); if (here() === '#/ap/learn') redraw?.(); else location.hash = '#/ap/learn'; }
  }
  if (what === 'back') { if (S.s > 0) to(l.id, real(S.s - 1, -1)); else if (i > 0) to(all[i - 1].id, all[i - 1].steps.length - 1); }
}
/** Opens a step: its page too, unless pressing something to get there is the step's own task. */
function to(id, s) { Object.assign(state(), { on: true, l: id, s }); keep(); const at = address(stepAt()); doneAt = ''; if (at && at !== here()) location.hash = at; draw(true); watch(); }

const over = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
/** Puts the window in the free corner: under the menu, above the Oracle's bar, and not over what it points at. */
function place(t) {
  const W = innerWidth, H = innerHeight, phone = W < 700, head = Math.max(0, document.querySelector('.top')?.getBoundingClientRect().bottom || 0), dock = document.querySelector('.apd')?.getBoundingClientRect(), g = phone ? 6 : 14, w = phone ? W - 12 : 392;
  const tr = t?.getBoundingClientRect(), aimed = tr && { left: tr.left - 8, right: tr.right + 8, top: tr.top - 8, bottom: tr.bottom + 8 };
  const spot = c => { const left = c[1] === 'l' ? g : W - w - g, hit = dock && dock.left < left + w && dock.right > left, low = (hit ? Math.min(H, dock.top) : H) - g, top = head + g, max = Math.min(low - top, phone ? H * .45 : H * .72); return { c, left, top, low, max }; };
  Object.assign(card.style, { width: `${w}px` });
  const tried = []; for (const c of [corner, ...(phone ? ['br', 'tr'] : ['br', 'tr', 'bl', 'tl'])].filter(Boolean)) { const p = spot(c); card.style.maxHeight = `${Math.max(150, p.max)}px`; const h = card.offsetHeight, y = c[0] === 'b' ? p.low - h : p.top; tried.push({ ...p, y, h, bad: aimed && !(phone && c[0] === 'b' && y - tr.top > 90 && tr.top > head - 10) ? over(aimed, { left: p.left, right: p.left + w, top: y, bottom: y + h }) : 0 }); if (!tried[tried.length - 1].bad) break; }
  const best = tried.reduce((a, b) => (b.bad < a.bad ? b : a)); corner = best.c; Object.assign(card.style, { left: `${best.left}px`, top: `${Math.max(0, best.y)}px`, maxHeight: `${Math.max(150, best.max)}px` });
  return { head, dock, phone, best };
}
/** The “Show all of it” button, when t is in the part of a long panel that a phone doesn't show. */
const cutOff = t => { const c = t.closest('.ap-panel.ap-fold'), b = c?.querySelector(':scope > .ap-foldbtn'); return b && t !== b && t.getBoundingClientRect().bottom > c.getBoundingClientRect().bottom - 50 ? b : null; };
/** Scrolls what the step points at into the part of the screen that's free. */
function show(t, p) {
  for (let d = t.parentElement?.closest('details:not([open])'); d; d = d.parentElement?.closest('details:not([open])')) if (t.closest('summary')?.parentElement !== d) d.open = true; else break;
  if (t.closest('.top')) { if (scrollY > 0) scrollTo({ top: 0, behavior: 'instant' }); if (t.closest('.nav') !== t) t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' }); return; } if (t.closest('.apd')) { t.scrollIntoView({ block: 'nearest' }); return; }
  if (p.phone) { corner = 'br'; p = place(null); }      // at the foot of the screen; the page always has room to scroll above it
  // a long panel on a phone shows only its top until its own button is pressed
  const more = cutOff(t); if (more) more.click();
  const r = t.getBoundingClientRect(), tight = p.phone || p.best.bad > 0, strip = p.phone ? document.querySelector('.ap-withstrip > .ap-strip')?.offsetHeight || 0 : 0, up = p.head + strip + 14, low = Math.min(p.dock ? p.dock.top : innerHeight, tight && corner[0] === 'b' ? p.best.y : innerHeight) - 14, from = tight && corner[0] === 't' ? p.best.y + p.best.h + 14 : up;
  if (r.top < from || r.bottom > low) scrollBy({ top: r.top - from - Math.max(0, (low - from - r.height) / 2), behavior: 'instant' });
  // a bar that sticks inside the page (whose turn it is) may lie over it: a little further then
  const q = t.getBoundingClientRect(); let on = document.elementFromPoint(q.left + Math.min(30, q.width / 2), q.top + 8); while (on && on !== document.body && getComputedStyle(on).position !== 'sticky') on = on.parentElement;
  if (on && on !== document.body && !on.contains(t) && !t.contains(on)) scrollBy({ top: q.top - on.getBoundingClientRect().bottom - 12, behavior: 'instant' });
}
function tick() {
  if (!state().on || !step()) return stop(); if (!onAp()) { card?.remove(); ring?.remove(); return undefined; }
  if (!card) return draw(); const pop = [...document.querySelectorAll('dialog[open]')].pop() || document.body;      // in front of a pop-up, it has to be in it
  if (card.parentNode !== pop) { const f = card.contains(document.activeElement) && document.activeElement; pop.append(ring, card); f?.focus?.({ preventScroll: true }); }
  document.body.classList.add('ap-guided'); remember(); if (!done && isDone()) mark(); away();
  const t = off() ? null : target(); let p = place(t); if (t && (aim || arrived !== here())) { if (seen(t) || t.closest('details:not([open])')) { show(t, p); aim = false; if (arrived !== here()) settling = Date.now() + 3000; arrived = here(); p = place(t); } }
  // pages grow while they load: for a moment longer, keep it in sight (until the reader scrolls)
  if (t && Date.now() < settling && seen(t)) { const b = t.getBoundingClientRect(), strip = document.querySelector('.ap-withstrip > .ap-strip')?.offsetHeight || 0, sunk = p.phone && b.bottom > p.best.y && b.top > p.head + strip + 40;      // sunk: partly under the card on a phone, with room left above it (the menu has scrolled away meanwhile)
    if (sunk || p.best.bad > 0 || cutOff(t) || t.closest('.apd, .top') || b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight && b.height < innerHeight * .5) { show(t, p); place(t); } }
  const r = t && seen(t) ? t.getBoundingClientRect() : null; ring.hidden = !r || r.bottom < 0 || r.top > innerHeight; if (r) Object.assign(ring.style, { left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
  return undefined;
}
const soon = () => { if (!soon.on) { soon.on = requestAnimationFrame(() => { soon.on = 0; if (state().on && card?.isConnected) tick(); }); } };
const keys = e => { if (e.key === 'F2' && state().on && card?.isConnected) { e.preventDefault(); if (card.contains(document.activeElement)) { const t = target(), f = t && (t.matches('a, button, input, select, textarea, summary, [tabindex]') ? t : t.querySelector('a, button, input, select, textarea, summary, [tabindex]')); f?.focus(); } else card.querySelector('h2')?.focus({ preventScroll: true }); } };
const scrolled = () => { settling = 0; };
const submitted = e => { if (e.target.matches?.('form.ap-new')) started = true; };
function watch() {
  if (timer) return; was = here(); timer = setInterval(tick, 250); for (const x of WATCH) document.addEventListener(x, notice, true);
  document.addEventListener('submit', submitted, true); document.addEventListener('keydown', keys); addEventListener('scroll', soon, true); addEventListener('resize', soon); for (const x of ['wheel', 'touchmove', 'keydown']) addEventListener(x, scrolled, { passive: true });
}
function stop() {
  clearInterval(timer); timer = 0; for (const x of WATCH) document.removeEventListener(x, notice, true); document.removeEventListener('submit', submitted, true); document.removeEventListener('keydown', keys); removeEventListener('scroll', soon, true); removeEventListener('resize', soon); for (const x of ['wheel', 'touchmove', 'keydown']) removeEventListener(x, scrolled);
  card?.remove(); ring?.remove(); card = ring = null; corner = ''; document.body.classList.remove('ap-guided');
}
/** Every page of this book calls it after it's drawn: the guide goes on where it was (after a reload too). */
export function guide() { if (typeof document === 'undefined' || !state().on) return; if (!lesson(state().l)) { if (lessons().length) { S.on = false; keep(); } return; } watch(); if (!card || key !== `${S.l}/${S.s}`) draw(); else { aim = true; tick(); } }

/* ------------------------------------------------------------------ the page: tick what you want to learn */
let redraw = null, looked = false;
const lights = k => { const l = inPart(k), n = l.filter(x => state().done[x.id]).length; return `<span class="ap-llights" role="img" aria-label="${n} of ${l.length} lessons finished">${l.map(x => `<i class="${state().done[x.id] ? 'done' : ''}"></i>`).join('')}</span>`; };
const tag = done2 => `<span class="ap-ldone${done2 ? ' yes' : ''}">${done2 ? 'Finished' : 'Not finished yet'}</span>`;
const wants = k => { const w = WANTS[k]; return w ? `<p class="ap-lwants" data-wants="${k}" hidden>${esc(w[1])} <button type="button" class="btn small" data-addpart="${w[0]}">Add “${esc(PARTS[w[0]][0])}”</button></p>` : ''; };
const showWants = page => { for (const e of page.querySelectorAll('[data-wants]')) { const k = e.dataset.wants, [base] = WANTS[k], t = state().ticks; e.hidden = !t.includes(k) || t.includes(base) || finished(base) || base === 'crew' && own().length > 0; } };
/** After the last ticked lesson: what's done, and what would be a good next part. */
function wellDone() {
  const k = state().well, next = first(['crew', 'basic', 'fight', 'play', 'tour', 'advanced'].map(x => inPart(x).length && !finished(x) && x)); if (!k) return '';
  return `<div class="ap-panel ap-lwell" role="status"><h2 tabindex="-1">Well done${PARTS[k] ? `: you’ve been through “${PARTS[k][0]}”` : ''}</h2><p>${next ? `A good next one: <b>${PARTS[next][0]}</b>. <button type="button" class="btn primary" data-nextpart="${next}">Start it</button>` : 'You’ve finished every part. See you out there.'}</p></div>`;
}
export function learnView(site) {
  site.setTitle('Tutorial'); const all = lessons();
  if (!all.length) { site.view.innerHTML = '<section class="page ap ap-learn"><h1>Tutorial</h1><div class="ap-panel"><h2>No lessons on this computer yet</h2><p>The tutorial teaches from the Astroprisma books, so its lessons come with them. When your DM has sent the tutorial, it’s here.</p><p>Until then: <a href="#/ap/rules">the rules</a>, or <a href="#/ap/crew/new">make a Spacefarer</a> and see where it goes.</p></div></section>'; 
    // a browser that already had the books may not have fetched the tutorial yet
    if (!looked && cloud.who() && !cloud.who().off) { looked = true; cloud.fresh(0).catch(() => {}).then(() => { if (lessons().length && here() === '#/ap/learn') learnView(site); }); }
    return; }
  const paint = (focus = '') => {
    const s = state(), T = k => s.ticks.includes(k), now = lesson(s.l), row = (k, inner = '', fin = finished(k)) => `<div class="ap-lpart${fin ? ' fin' : ''}"><label class="ap-ltick"><input type="checkbox" name="part" value="${k}" ${k === 'voyage' ? (T('basic') || T('advanced') ? 'checked' : '') : T(k) ? 'checked' : ''}><span><b>${PARTS[k][0]}</b><small>${PARTS[k][1]}</small></span></label>${k === 'voyage' ? '' : lights(k)}${tag(fin)}${wants(k)}${inner}</div>`;
    const kid = k => `<div class="ap-lkid${finished(k) ? ' fin' : ''}"><label class="ap-ltick"><input type="checkbox" name="part" value="${k}" ${T(k) ? 'checked' : ''}><span><b>${PARTS[k][0]}</b><small>${PARTS[k][1]}</small></span></label>${lights(k)}${tag(finished(k))}${wants(k)}</div>`;
    site.view.innerHTML = `<section class="page ap ap-learn"><h1>Tutorial</h1><p class="lede">Tick what you want to learn. A guide window comes with you through the real pages: it points at the right button, and knows when you’ve pressed it.</p>
      ${now ? '' : wellDone()}${now ? `<div class="ap-panel ap-continue"><h2>${s.on ? 'You’re in the middle of a lesson' : 'Continue where you stopped'}</h2><p><button type="button" class="btn primary" data-l="continue">Continue: ${esc(now.title)}</button> <span class="hint">${esc(PARTS[now.part]?.[0] || 'Tidy up')}, lesson ${inPart(now.part).findIndex(x => x.id === now.id) + 1} of ${inPart(now.part).length}, step ${s.s + 1} of ${now.steps.length}</span></p></div>` : ''}
      <form class="ap-panel ap-lform"><h2>What do you want to learn?</h2><fieldset><legend>Ticked parts run one after another, in this order.</legend>
        ${row('crew')}${row('voyage', `<fieldset class="ap-lkids"><legend>Which tools? Either or both.</legend>${kid('basic')}${kid('advanced')}</fieldset>`, finished('basic') && finished('advanced'))}${row('play')}${row('tour')}${row('fight')}</fieldset>
        <p class="ap-rollbar"><button type="submit" class="btn primary">Start the ticked parts</button><button type="button" class="btn small" data-l="over">Start over</button><span class="hint" role="status" data-lsaid></span></p>
        <p class="hint">Nothing is locked: skip, go back or leave whenever you like. Some lessons make a real Spacefarer and a real voyage, saved like any other. They say so first, and the last lesson shows how to delete them. Every part can be done on its own: whatever it needs, the guide can make for practice. Your progress is remembered on this device only.</p></form>
      ${madeAny() ? `<div class="ap-panel"><h2>Made during the tutorial</h2>${madeHtml()}<p class="hint">Yours to keep playing, or to delete: <button type="button" class="linklike" data-l="end">show me how</button>.</p></div>` : ''}
      <div class="ap-panel"><h2>All the lessons</h2>${RUN.map(k => (inPart(k).length ? `<details ${now?.part === k ? 'open' : ''}><summary><b>${PARTS[k][0]}</b> <small>${inPart(k).filter(l => s.done[l.id]).length} of ${inPart(k).length} finished</small></summary><ol class="ap-llist">${inPart(k).map(l => `<li class="${s.done[l.id] ? 'done' : ''}"><button type="button" class="linklike" data-jump="${esc(l.id)}">${esc(l.title)}</button> <small>${s.l === l.id ? 'you’re here' : s.done[l.id] ? 'finished' : s.skip[l.id] ? 'skipped' : ''}</small></li>`).join('')}</ol></details>` : '')).join('')}</div></section>`;
    showWants(site.view); if (focus) site.view.querySelector(focus)?.focus({ preventScroll: true });
    if (s.well && !now) { const w = site.view.querySelector('.ap-lwell h2'); if (w) { scrollTo(0, 0); w.focus({ preventScroll: true }); } }
  };
  redraw = () => { if (here() === '#/ap/learn') paint(); }; paint();
  const root = site.view.querySelector('.ap-learn'), page = site.view; let sure = false;
  const change = e => {
    const b = e.target; if (b.name !== 'part' || !page.querySelector('.ap-learn')) return; const s = state(), set = new Set(s.ticks), put = (k, on) => (on ? set.add(k) : set.delete(k));
    if (b.value === 'voyage') { put('basic', b.checked); if (!b.checked) put('advanced', false); } else put(b.value, b.checked);
    s.ticks = RUN.filter(k => set.has(k)); keep(); for (const i of page.querySelectorAll('[name="part"]')) i.checked = i.value === 'voyage' ? set.has('basic') || set.has('advanced') : set.has(i.value);
    showWants(page);
  };
  const submit = e => { if (!e.target.matches('.ap-lform')) return; e.preventDefault(); begin(); };
  const begin = () => { const s = state(); if (!s.ticks.length) { page.querySelector('[data-lsaid]').textContent = 'Tick at least one part first.'; return; } s.queue = [...s.ticks]; s.well = ''; const l = s.queue.flatMap(inPart); to((l.find(x => !s.done[x.id]) || l[0]).id, 0); };
  const click = e => {
    const b = e.target.closest('[data-l], [data-jump], [data-addpart], [data-nextpart]'); if (!b) return; const s = state();
    if (b.dataset.addpart) { s.ticks = RUN.filter(k => k === b.dataset.addpart || s.ticks.includes(k)); keep(); const i = page.querySelector(`[name="part"][value="${b.dataset.addpart}"]`); i.checked = true; showWants(page); i.focus(); return undefined; }
    if (b.dataset.nextpart) { s.ticks = [b.dataset.nextpart]; keep(); return begin(); }
    if (b.dataset.jump) { const l = lesson(b.dataset.jump); if (!s.queue.includes(l.part)) s.queue = RUN.filter(k => k === l.part || s.queue.includes(k)); return to(l.id, 0); }
    if (b.dataset.l === 'continue') return to(s.l, s.s); if (b.dataset.l === 'end') { const l = inPart('end')[0]; return l && to(l.id, 0); }
    if (b.dataset.l === 'over') { if (!sure) { sure = true; b.textContent = 'Press again to forget all progress'; return undefined; } S = { ...NEW(), ticks: s.ticks, made: s.made }; keep(); stop(); paint('h1'); sure = false; page.querySelector('[data-lsaid]').textContent = 'Progress cleared. What you made is still there.'; }
    return undefined;
  };
  const off2 = () => { if (here() === '#/ap/learn' && page.querySelector('.ap-learn') === root) return; page.removeEventListener('change', change); page.removeEventListener('submit', submit); page.removeEventListener('click', click); removeEventListener('hashchange', off2); };
  page.addEventListener('change', change); page.addEventListener('submit', submit); page.addEventListener('click', click); addEventListener('hashchange', off2);
}
/** On the front page, for whoever hasn't finished it: the way in. '' without lessons. */
export function learnPanel() {
  const all = lessons(); if (!all.length) return ''; const s = state(), now = lesson(s.l), n = all.filter(l => l.part !== 'end' && s.done[l.id]).length, of = all.filter(l => l.part !== 'end').length; if (n >= of) return '';
  return `<div class="ap-panel ap-learnin"><h2>${n || now ? 'The tutorial' : 'New to Astroprisma?'}</h2><p>${now ? `You stopped at “${esc(now.title)}”.` : 'Learn it on the real pages, with a guide at your side: make a Spacefarer, start a voyage, learn to fight, or go through all the rules.'}</p><p><a class="btn primary" href="#/ap/learn">${now ? 'Continue the tutorial' : 'Open the tutorial'}</a> <span class="hint">${n} of ${of} lessons finished</span></p></div>`;
}
