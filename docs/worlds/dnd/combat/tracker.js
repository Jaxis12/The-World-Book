// A fight while it's going on (#/story/fight): turn order, Hit Points, conditions and rounds. The DM starts it from a bubble (fights.js) and sees everything.
// Players see the order, whose turn it is and how hurt things look. It's an item of kind r (savedrules.js), which only the DM writes; what a player
// rolls and "my turn is over" travel in the player's own record (live.js), and the DM's side takes them in. tests/test_tracker.mjs checks the sums.
import { fits, off } from '../monsters/books.js';
import { esc, statBlock } from '../monsters/statblock.js';
import { signed } from '../characters/rules.js';
import { ask, say, icon, styles } from '../../../js/shared/ui.js';
import { cloud } from '../../../js/shared/cloud.js';
import { book, newId } from '../../../js/shared/saved.js';
import { looks } from '../../../js/shared/savedrules.js';
import { live, seen, panel, watch, bar, hpNow, maxHp, troubles, CONDITIONS, d20, roll, heal, mends, cast, castWays, spend, request, mustAsk } from '../characters/live.js';
import { store } from '../characters/players.js';
import { crew, toSeveral } from '../../../js/story/party.js';
import { told } from '../../../js/story/pings.js';
import { bookOf, onShelf } from '../../../js/shelf/books.js';
import { TURN, foe, hard, called } from './fights.js';
export { rollsBox, rollsClick } from './rolls.js';      // roll tables in a bubble, and fights from what they roll

const many = (n, one, more = `${one}s`) => `${Number(n).toLocaleString('en')} ${n === 1 ? one : more}`, clone = x => structuredClone(x), whole = v => Math.max(0, Math.round(Number(v)) || 0);
const HOW = ['fine', 'hurt', 'badly hurt', 'down'], LONGEST = 20 * 60000;      // a turn that took longer was a break, so it counts as this
export const mods = c => (c?.abilities ? Math.floor((c.abilities[1] - 10) / 2) : 0);

// ---------------------------------------------------------------- the sums, with nothing about the page
export const downAll = x => x.t === 'foe' && x.hp > 0 && x.kin.every(k => looks(k.d, x.hp) === 3);
const ready = x => x.init !== null && !downAll(x);
/** Puts one of them where its initiative belongs, and leaves the others as they are. Higher first, then the higher bonus, then characters. */
export function place(list, id) {
  const x = list.find(o => o.id === id), rest = list.filter(o => o !== x); if (!x) return list; const before = (a, b) => (a.init === null ? false : b.init === null || a.init > b.init || (a.init === b.init && (a.mod > b.mod || (a.mod === b.mod && a.t === 'pc' && b.t === 'foe')))), i = rest.findIndex(o => before(x, o)); rest.splice(i < 0 ? rest.length : i, 0, x); return rest;
}
export const sorted = list => list.reduce((out, x) => place([...out, x], x.id), []);
const lasted = (f, now) => (f.since ? Math.max(0, Math.min(LONGEST, (f.held || now) - f.since)) : 0);
const turns = x => (x.t === 'pc' ? 1 : Math.max(1, x.kin.filter(o => looks(o.d, x.hp) < 3).length));
/** Adds the time of the turn that's ending to the clock. A group of monsters counts as one turn for each that's still up. */
function clockIn(f, now) {
  const x = f.list.find(o => o.id === f.turn); if (!x) return; const ms = lasted(f, now), c = f.clock, k = x.t === 'pc' ? 'pc' : 'foe'; c.ms += ms; c[`${k}Ms`] += ms; c[`${k}Turns`] += turns(x); c.rounds = f.round;
}
/** The next one's turn. Those who are down, or haven't rolled yet, are passed over. */
export function next(f, now = Date.now()) {
  const o = clone(f), l = o.list; if (!l.some(ready)) return o; clockIn(o, now); let i = l.findIndex(x => x.id === o.turn); for (let n = 0; n < l.length; n++) { i++; if (i >= l.length) { i = 0; if (o.turn) o.round++; } if (ready(l[i])) break; } o.turn = l[i].id; o.since = now; o.held = 0; return o;
}
/** One turn back, for a slip of the finger. */
export function back(f, now = Date.now()) {
  const o = clone(f), l = o.list; let i = l.findIndex(x => x.id === o.turn); if (i < 0) return o; for (let n = 0; n < l.length; n++) { i--; if (i < 0) { if (o.round === 1) return o; i = l.length - 1; o.round--; } if (ready(l[i])) break; } const k = l[i].t === 'pc' ? 'pcTurns' : 'foeTurns'; o.clock[k] = Math.max(0, o.clock[k] - turns(l[i])); o.turn = l[i].id; o.since = now; o.held = 0; return o;      // that turn goes on, so it isn't counted twice
}
/** Damage or healing for some of a group. kind: hurt, heal or temp. */
export function harm(x, which, kind, n) {
  const o = clone(x); for (const i of which) { const k = o.kin[i]; if (!k || !(n > 0)) continue; if (kind === 'temp') k.t = Math.max(k.t || 0, n); else if (kind === 'heal') k.d = Math.max(0, k.d - n); else { const soak = Math.min(k.t || 0, n); k.t = (k.t || 0) - soak; k.d = o.hp ? Math.min(o.hp, k.d + n - soak) : k.d + n - soak; } } return o;
}
/** The minutes a round takes: by the usual reckoning, and at the pace of a clock (null until there's enough to go by). */
export function pace(list, c) {
  const foes = list.reduce((t, x) => t + (x.t === 'foe' ? x.kin.filter(k => looks(k.d, x.hp) < 3).length : 0), 0), pcs = list.filter(x => x.t === 'pc').length, one = (ms, n) => (n ? ms / n / 60000 : null), a = one(c.foeMs, c.foeTurns), b = one(c.pcMs, c.pcTurns);
  return { usual: foes * TURN.foe + pcs * TURN.player, real: c.foeTurns + c.pcTurns >= 3 && (a !== null || !foes) && (b !== null || !pcs) ? foes * (a || 0) + pcs * (b || 0) : null, foe: a, pc: b };
}
/** A fight from a bubble, made ready to run. rolls: the initiative of each monster line, or nothing to roll it. */
export function begin(DB, fight, { from = '', at = 0, who = [], as = {}, hid = {}, rolls = {}, apart = false, typed = {}, rnd = d20, now = Date.now() } = {}) {
  const list = []; fight.foes.forEach((x, i) => {
    const f = foe(DB, x), mod = mods(f.c), one = { t: 'foe', name: f.name, as: as[i] || '', ref: f.c ? f.c.slug : '', char: '', mod, hid: !!hid[i], ac: f.ac, hp: f.hp, xp: f.xp, note: '' }, start = () => rolls[i] ?? rnd() + mod;
    if (apart && f.n > 1) for (let n = 1; n <= f.n; n++) list.push({ ...one, id: newId(), name: `${f.name} ${n}`, as: one.as && `${one.as} ${n}`, init: start(), kin: [{ d: 0 }] }); else list.push({ ...one, id: newId(), init: start(), kin: Array.from({ length: f.n }, () => ({ d: 0 })) });
  });
  for (const { ch, s } of who) list.push({ id: newId(), t: 'pc', name: ch.name || 'No name yet', as: '', ref: '', char: ch.id, mod: s.init, init: typed[ch.id] ?? null, hid: false, ac: 0, hp: 0, xp: 0, note: '', kin: [] });
  return { name: fight.name || 'A fight', from, at, on: true, round: 1, turn: '', since: now, began: now, held: 0, clock: { rounds: 0, ms: 0, foeMs: 0, foeTurns: 0, pcMs: 0, pcTurns: 0 }, list: sorted(list) };
}
/** What players' own records say about this fight: what they rolled. Null if there's nothing new. */
export function hear(id, f, rec) {
  let o = null; for (const x of f.list) if (x.t === 'pc' && x.init === null) { const r = rec(x.char)?.init; if (r?.f === id) { o ||= clone(f); o.list.find(y => y.id === x.id).init = r.v; o.list = place(o.list, x.id); } }
  return o;
}
/** What players are waiting for a yes on: [{ x: who, id, say, turn: is it their turn }]. Being done with a turn comes last, with the id 'end'. */
export function asked(id, f, rec) {
  return f.list.filter(x => x.t === 'pc').flatMap(x => { const r = rec(x.char), turn = x.id === f.turn; return [...(r?.ask || []).map(q => ({ x, id: q.id, say: q.say, turn })), ...(turn && r?.end === `${id}:${f.round}:${x.id}` ? [{ x, id: 'end', say: 'is done with their turn', turn }] : [])]; });
}

// ---------------------------------------------------------------- the running ones
/** Not one whose campaign was deleted: nobody could get to it, or end it. */
export const running = () => book.all('r').filter(it => it.d.on && (!it.up || book.get(it.up)));
/** The one in this campaign, as the person whose eyes it is sees it. */
export const runningIn = S => (S.book.demo ? null : [...S.items.values()].find(it => it.kind === 'r' && it.d.on) || null);
const save = (id, d) => { const was = clone(book.get(id)?.d); book.put({ id, d }, { undo: false }); return () => book.get(id) && was && book.put({ id, d: was }, { undo: false }); };
const nameOf = x => x.name || 'Someone';

/** Start a fight from its bubble: who's in it, what players call the monsters, and initiative. */
export async function startFight(S, id, i) {
  const b = S.by.get(id), fight = b?.d.fights?.[i]; if (!fight) return; const on = runningIn(S); if (on) { say(`${on.d.name} is still going on. End that one first.`, 'Go to it', () => { location.hash = '#/story/fight'; }); return; }
  if (!S.rules(() => {})) { say('Getting the characters…'); await new Promise(r => { S.rules(r); setTimeout(r, 6000); }); } const R = S.rules(() => {}), party = R ? crew(S, R) : [];
  const got = await ask(`Start: ${fight.name || 'a fight'}`, `<fieldset class="cp-who"><legend>Who’s in it</legend>${party.map(({ ch, s, owner }, n) => `<div class="tr-in"><label class="tick"><input type="checkbox" name="pc" value="${n}" checked> <span><b>${esc(ch.name || 'No name yet')}</b> <small>${esc(S.whose(owner))}, initiative ${signed(s.init)}</small></span></label><label>Rolled <input type="number" name="pi${n}" min="-10" max="60" placeholder="later" aria-label="Initiative of ${esc(ch.name || 'this character')}"></label></div>`).join('') || '<p class="hint">Nobody in this campaign has a finished character yet. You can still run the monsters.</p>'}
      ${party.length ? '<p class="hint">Leave it empty and they roll on their own phone or computer. You can also type it later.</p>' : ''}</fieldset>
    <fieldset class="cp-who"><legend>Monsters’ initiative</legend><p class="tr-pick"><label class="tick"><input type="radio" name="how" value="roll" checked> Roll it for me</label> <label class="tick"><input type="radio" name="how" value="type"> I’ll type it</label></p>
      ${fight.foes.map((x, n) => { const f = foe(S.DB, x); return `<div class="tr-in"><span><b>${f.n > 1 ? `${f.n} × ` : ''}${esc(f.name)}</b> <small>${esc([f.ac && `AC ${f.ac}`, f.hp ? `${f.hp} HP` : 'HP not known', `initiative ${signed(mods(f.c))}`].filter(Boolean).join(', '))}</small></span><label class="tr-typed" hidden>Rolled <input type="number" placeholder="roll it" name="fi${n}" min="-10" max="60" aria-label="Initiative of ${esc(f.name)}"></label><label>Players see <input name="as${n}" maxlength="80" placeholder="${esc(f.name)}"></label><label class="tick" title="Players don’t see it until you show it"><input type="checkbox" name="hid${n}"> Hidden</label></div>`; }).join('') || '<p class="hint">No monsters in this fight yet. You can add them once it’s going.</p>'}
      ${fight.foes.some(x => x.n > 1) ? '<label class="tick"><input type="checkbox" name="apart"> Every monster has its own turn, instead of one for each kind</label>' : ''}</fieldset>`, { wide: true, yes: 'Start the fight', ready: f => f.addEventListener('change', e => { if (e.target.name === 'how') { const t = e.target.value === 'type'; for (const el of f.querySelectorAll('.tr-typed')) el.hidden = !t; if (t) f.querySelector('.tr-typed input')?.focus(); } }) });
  if (!got) return; const num = k => { const v = String(got.get(k) ?? '').trim(); return v === '' || !Number.isFinite(Number(v)) ? undefined : Math.round(Number(v)); }, all = f => Object.fromEntries(fight.foes.map((x, n) => [n, f(n)])), who = got.getAll('pc').map(n => party[n]), typed = Object.fromEntries(party.map((x, n) => [x.ch.id, num(`pi${n}`)]));
  const d = begin(S.DB, fight, { from: id, at: i, who, as: all(n => String(got.get(`as${n}`) || '').trim()), hid: all(n => !!got.get(`hid${n}`)), rolls: got.get('how') === 'type' ? all(n => num(`fi${n}`)) : {}, apart: !!got.get('apart'), typed }), rid = newId();
  book.put({ id: rid, kind: 'r', up: S.camp, see: 'all', d }, { undo: false }); location.hash = S.href(id);
}

// ---------------------------------------------------------------- the page
const pickSeveral = new Map(), spent = new Set();      // which ones of a group are chosen, for each line; spent: something was done with that choice, so the next press starts a new one
const clockText = ms => { const m = ms / 60000; return m < 1 ? 'under a minute' : m < 10 ? `${(Math.round(m * 2) / 2).toLocaleString('en')} min` : `${Math.round(m)} min`; };

/** Uses up one thing from a character's bag. If it gives Hit Points, they're rolled and added. The DM can do it for a player. */
function useUp(R, ch, s, x, sure = false) {
  if (!sure && mustAsk(ch.id)) return request(ch, 'item', `use ${x.n}`, x.id);
  const c = store.get(ch.id), i = c?.bag?.findIndex(y => y.id === x.id) ?? -1; if (i < 0) return; const had = clone(c.bag[i]), m = x.un ? null : mends(x, R.gives(x).text?.d || ''), n = m ? roll(m.dice) : 0, d = live.get(ch.id);
  if (c.bag[i].q > 1) c.bag[i].q--; else c.bag.splice(i, 1); if (!store.put(c)) return say('That couldn’t be saved.'); const undo = m ? live.put(ch.id, m.kind === 'heal' ? seen(s, heal(s, d, n)) : { ...d, temp: Math.max(d.temp, n) }) : null; book.tell('there');
  say(`${ch.name || 'They'} used ${x.n}.${m ? ` ${m.dice} gives ${n}${m.kind === 'temp' ? ' temporary' : ''} Hit Points.` : ''}`, 'Undo', () => { const o = store.get(ch.id), j = o?.bag?.findIndex(y => y.id === x.id) ?? -1; if (o) { if (j < 0) o.bag = [...(o.bag || []), { ...had, q: 1 }]; else o.bag[j].q++; store.put(o); } undo?.(); book.tell('there'); }); return m ? `${m.dice} gives ${n}${m.kind === 'temp' ? ' temporary' : ''} Hit Points.` : ' ';
}

/** The fight on the page. For the DM it lives in the bubble's board (storyboard.js), with side: where the stat block or the character goes. Players have a page of their own. */
export function trackerView(S, host, side = null) {
  const dm = S.dm && S.edit, wide = matchMedia(side ? '(min-width: 1000px)' : '(min-width: 64rem)'); let key = '', open = '', shownPanel = '', R = null; const get = () => runningIn(S);
  const heroes = () => { R = S.rules(() => { if (host.isConnected) { key = ''; draw(); } }); return R ? new Map((dm ? crew(S, R) : own().map(x => ({ ...x, s: R.resolve(x.ch) })).filter(x => x.s.cls)).map(x => [x.ch.id, x])) : new Map(); };
  const own = () => S.party().filter(x => dm || x.owner === S.as), it = () => get()?.id, now = () => book.get(it())?.d;
  const chosen = x => { const had = pickSeveral.get(x.id); if (had && [...had].every(i => i < x.kin.length)) return had; const first = x.kin.findIndex(k => looks(k.d, x.hp) < 3), s = new Set(first < 0 ? [] : [first]); pickSeveral.set(x.id, s); spent.add(x.id); return s; };
  const chips = (c, act) => (c || []).map(n => `<span class="lv-chip"><span class="lv-cond">${esc(n)}</span>${act ? `<button type="button" data-uncond="${esc(n)}" aria-label="${esc(n)} is over">${icon('close')}</button>` : ''}</span>`).join('');

  function foeRow(x) {
    const sel = chosen(x), on = open === x.id, alone = x.kin.length === 1, now_ = k => (x.hp ? `${Math.max(0, x.hp - k.d)}/${x.hp}` : k.d ? `−${k.d}` : 'no HP known');
    return `<div class="tr-kin">${x.kin.map((k, i) => { const h = looks(k.d, x.hp); return `<button type="button" class="tr-one" data-kin="${i}" data-how="${h}" aria-pressed="${on && sel.has(i)}" title="${HOW[h]}${on ? '' : '. Press to change it'}">${alone ? '' : `<b>${i + 1}</b> `}${now_(k)}${k.t ? ` +${k.t}` : ''}${k.c?.length ? `<small>${esc(k.c.join(', '))}</small>` : ''}</button>`; }).join('')}</div>
      ${on ? `<form class="lv-do tr-do" autocomplete="off"><input type="number" name="n" min="0" max="9999" inputmode="numeric" placeholder="0" aria-label="How many Hit Points"><button class="btn small hit" value="hurt">Damage</button><button class="btn small" value="half" title="Half of it, rounded down">Half</button><button class="btn small" value="heal">Heal</button><button class="btn small" value="temp" title="Temporary Hit Points">Temp</button></form>
      <div class="lv-state">${[...new Set([...sel].flatMap(i => x.kin[i]?.c || []))].length ? chips([...new Set([...sel].flatMap(i => x.kin[i]?.c || []))], true) : ''}<select data-cond aria-label="Add a condition"><option value="">Add a condition…</option>${CONDITIONS.map(c => `<option>${c}</option>`).join('')}<option value="+">Something else…</option></select>${alone ? '' : `<button type="button" class="linklike" data-all>${sel.size === x.kin.length ? 'Choose one' : 'Choose all'}</button><span class="hint">${sel.size ? `For number ${[...sel].sort((a, b) => a - b).map(i => i + 1).join(', ')}` : 'Press the ones it’s for'}</span>`}</div>` : ''}`;
  }
  function row(x, f, H) {
    const turn = x.id === f.turn, dead = downAll(x), h = x.t === 'pc' && H.get(x.char), d = h && live.get(x.char), art = x.t === 'pc' ? h?.ch.look?.mini : x.ref, pic = art && S.DB.art[art] ? S.thumb(art, 40) : '';
    if (!dm) { const mine = x.t === 'pc' && H.has(x.char), hows = (x.kin || []).map(k => k.how), alone = hows.length === 1; return `<li class="tr-row${turn ? ' turn' : ''}${hows.length && hows.every(n => n === 3) ? ' dead' : ''}${mine ? ' mine' : ''}" data-id="${x.id}"><header>${pic}<div><h3>${esc(nameOf(x))}${mine ? ' <small>you</small>' : ''}</h3>${x.wait ? '<small>still rolling initiative</small>' : turn ? `<small class="tr-now">${mine ? 'your' : 'their'} turn now</small>` : ''}</div></header>${hows.length ? `<div class="tr-kin">${x.kin.map((k, i) => `<span class="tr-one" data-how="${k.how}">${alone ? '' : `<b>${i + 1}</b> `}${HOW[k.how]}${k.c?.length ? `<small>${esc(k.c.join(', '))}</small>` : ''}</span>`).join('')}</div>` : ''}</li>`; }
    const facts = x.t === 'pc' ? (h ? `AC ${h.s.ac.value} · ${hpNow(h.s, d)} of ${maxHp(h.s, d)} HP${d.temp ? ` +${d.temp}` : ''}` : 'their sheet isn’t here') : [x.ac && `AC ${x.ac}`, x.as && `players see “${esc(x.as)}”`, x.hid && 'hidden from players', x.note && esc(x.note)].filter(Boolean).join(' · ');
    return `<li class="tr-row${turn ? ' turn' : ''}${dead ? ' dead' : ''}${x.hid ? ' hid' : ''}${open === x.id ? ' open' : ''}" data-id="${x.id}"><header><button type="button" class="tr-init" data-do="init" title="Change the initiative">${x.init === null ? '…' : x.init}</button>${pic}<div><h3><button type="button" class="linklike" data-do="open" aria-expanded="${open === x.id}">${esc(nameOf(x))}</button></h3><small>${facts}${x.t === 'pc' && x.init === null ? ' · hasn’t rolled yet' : ''}</small></div>
      <span class="tr-tools">${x.t === 'pc' && x.init === null ? '<button type="button" class="btn small" data-do="rollone">Roll</button>' : ''}${open === x.id ? '<button type="button" data-do="up" aria-label="Earlier" title="Earlier in the order">↑</button><button type="button" data-do="down" aria-label="Later" title="Later in the order">↓</button>' : ''}<button type="button" data-do="edit" aria-label="Change ${esc(nameOf(x))}" title="Change">${icon('edit')}</button></span></header>
      ${x.t === 'pc' ? (h ? `${bar(h.s, d)}${troubles(h.s, d).length ? `<div class="lv-state">${troubles(h.s, d).map(t => `<span class="lv-chip"><span class="lv-cond">${esc(t)}</span></span>`).join('')}</div>` : ''}` : '') : foeRow(x)}${open === x.id && !wide.matches ? '<div class="tr-more"></div>' : ''}</li>`;
  }
  /** The stat block of the monster, or the character's panel, for the one that's open. */
  function more(f, H) {
    if (side) side.hidden = !wide.matches; const box = wide.matches ? side || host.querySelector('.tr-side') : host.querySelector('.tr-more'); if (!box) { shownPanel = ''; return; } const x = f.list.find(o => o.id === open), h = x?.t === 'pc' && H.get(x.char), k = x ? `${x.id}${x.name}${h ? JSON.stringify(h.ch) : ''}` : ''; if (k === shownPanel && box.childElementCount) return; shownPanel = k; const el = document.createElement('div'); box.replaceChildren(el);
    if (!x) { el.innerHTML = '<p class="hint">Press a name to see its attacks here.</p>'; return; } if (h) { panel(el, { ch: h.ch, s: h.s, R, use: i => useUp(R, h.ch, h.s, i), top: `<h2><a href="#/players/c/${h.ch.id}">${esc(h.ch.name)}</a> <small>AC ${h.s.ac.value}</small></h2>` }); return; }
    const c = S.DB.bySlug[x.ref]; el.innerHTML = c ? `<div class="fg-stat">${x.name !== called(c) ? `<p class="hint">${esc(x.name)} uses this:</p>` : ''}${statBlock(c)}</div><p><a href="#/m/${c.slug}">Open its page</a></p>` : `<p class="hint">${esc(nameOf(x))} has no stat block in the book.</p>`;
  }
  function head(f) {
    const cur = f.list.find(x => x.id === f.turn), wait = f.list.filter(x => (dm ? x.init === null : x.wait));
    const asks = dm ? asked(it(), f, id => live.get(id)) : [];
    if (dm) return `<div class="tr-head card">${asks.length ? `<ul class="tr-asks" aria-label="Players are asking">${asks.map(q => `<li data-char="${q.x.char}" data-q="${q.id}"><span><b>${esc(nameOf(q.x))}</b> ${q.id === 'end' ? q.say : `wants to: ${esc(q.say)}${q.turn ? '' : ' <small>not their turn</small>'}`}</span>${q.id === 'end' ? '<button type="button" class="btn small primary" data-do="next">Next turn</button> <button type="button" class="btn small" data-do="notyet">Not yet</button>' : '<button type="button" class="btn small primary" data-do="yes">Yes</button> <button type="button" class="btn small" data-do="no">No</button> <button type="button" class="linklike" data-do="note">Answer with a note</button>'}</li>`).join('')}</ul>` : ''}<div><h2>${esc(f.name)}</h2><p>${f.turn ? `Round <b>${f.round}</b> · <b>${esc(cur ? nameOf(cur) : '')}</b>` : wait.length ? `Waiting for ${esc(wait.map(nameOf).join(', '))} to roll` : 'Everyone has rolled'}${f.held ? ' · paused' : ''}</p><p class="hint tr-clock"></p></div>
      <div class="tr-main"><button type="button" class="btn" data-do="back" ${f.turn && (f.round > 1 || f.list.findIndex(ready) !== f.list.indexOf(cur)) ? '' : 'disabled'}>Back</button><button type="button" class="btn primary" data-do="next">${f.turn ? 'Next turn' : 'Begin round 1'}</button></div>
      <p class="tr-also">${wait.length ? '<button type="button" class="linklike" data-do="rollall">Roll for who hasn’t</button> ' : ''}<button type="button" class="linklike" data-do="add">Add to the fight</button> <button type="button" class="linklike" data-do="area">Damage to several characters</button> <button type="button" class="linklike" data-do="pause">${f.held ? 'Go on' : 'Pause the clock'}</button> <button type="button" class="linklike danger" data-do="end">End the fight</button></p></div>`;
    const mine = cur && cur.t === 'pc' && own().some(x => x.ch.id === cur.char), todo = f.list.filter(x => x.t === 'pc' && x.wait && own().some(o => o.ch.id === x.char)), sent = mine && live.get(cur.char).end === `${it()}:${f.round}:${cur.id}`, after = f.turn && nextOf(f);
    return `<div class="tr-head card${mine ? ' yours' : ''}"><div><h2>${f.turn ? (mine ? 'Your turn!' : cur ? `${esc(nameOf(cur))}’s turn` : 'Something is happening…') : 'A fight starts!'}</h2><p>${f.turn ? `Round <b>${f.round}</b>${after ? ` · next: ${esc(nameOf(after))}` : ''}` : wait.length ? `Waiting for ${esc(wait.map(nameOf).join(', '))}` : 'Your DM is about to begin'}${f.held ? ' · paused' : ''}</p></div>
      ${mine && S.edit ? `<div class="tr-main"><button type="button" class="btn primary" data-do="done" ${sent ? 'disabled' : ''}>${sent ? 'Waiting for the DM' : 'End my turn'}</button></div>` : ''}${S.edit ? todo.map(x => { const r = live.get(x.char).init; return `<form class="tr-roll" data-char="${x.char}" autocomplete="off"><b>${esc(nameOf(x))}’s initiative</b>${r?.f === it() ? `<span>${r.v}, sent to the DM</span>` : `<button type="button" class="btn primary" data-do="rollme">Roll it</button> <label>or type your total <input type="number" name="v" min="-10" max="60"></label> <button class="btn small">Send</button>`}</form>`; }).join('') : ''}</div>`;
  }
  const nextOf = f => { const l = f.list, i = l.findIndex(x => x.id === f.turn); for (let n = 1; n < l.length; n++) { const x = l[(i + n) % l.length]; if (!x.wait && !(x.kin?.length && x.kin.every(k => k.how === 3))) return x; } return null; };
  function tick() { const el = host.querySelector('.tr-clock'), f = now(); if (!el || !f) return; const p = pace(f.list, f.clock); el.textContent = f.turn ? `${clockText(lasted(f, Date.now()))} into this turn. A round is reckoned at ${Math.round(p.usual)} min${p.real === null ? '' : `, and at the pace so far it’s about ${Math.max(1, Math.round(p.real))}`}.` : `A round is reckoned at ${Math.round(p.usual)} min.`; }

  function draw(force) {
    const r = get(); if (!r && side) { host.innerHTML = ''; side.hidden = true; return; } if (!r) { key = ''; host.innerHTML = `<div class="card st-start"><h2>No fight right now</h2><p>${dm ? 'Open a bubble with a fight in it and press Start. It shows up here for you and for everyone in the campaign.' : 'When your DM starts one, you see here whose turn it is, and how it’s going.'}</p><p><a class="btn" href="${S.href()}">To the map</a></p></div>`; return; }
    const f = r.d, H = heroes(), typing_ = host.querySelector('.tr-do input[name=n]:focus, .tr-roll input:focus');
    const k = JSON.stringify([f, open, wide.matches, S.edit, [...H.values()].map(x => [x.ch, live.get(x.ch.id)])]); if (k === key && !force) return; const turned = host.dataset.turn !== `${f.round}${f.turn}`; host.dataset.turn = `${f.round}${f.turn}`; key = k; const typed = typing_?.value;
    if (!f.list.some(x => x.id === open)) open = '';
    const old = side ? null : host.querySelector('.tr-side')?.firstElementChild, me = !dm && S.edit ? [...H.values()].filter(x => f.list.some(y => y.char === x.ch.id)) : [], kept = [...host.querySelectorAll('.tr-me [data-me]')];
    host.innerHTML = `<div class="tr${dm ? ' dm' : ''}">${head(f)}${dm ? '' : `<div class="tr-me">${me.map(x => `<article class="card" data-me="${x.ch.id}"></article>`).join('')}</div>`}<ol class="tr-list" aria-label="Turn order">${f.list.map(x => row(x, f, H)).join('')}</ol>${dm && !side && wide.matches ? '<aside class="tr-side card"></aside>' : ''}</div>`;
    if (dm) { if (old && wide.matches) host.querySelector('.tr-side').replaceChildren(old); more(f, H); tick(); }
    for (const x of me) { const el = host.querySelector(`[data-me="${x.ch.id}"]`), had = kept.find(o => o.dataset.me === x.ch.id && o.dataset.ch === JSON.stringify(x.ch)); if (had) el.replaceWith(had); else { el.dataset.ch = JSON.stringify(x.ch); panel(el, { ch: x.ch, s: x.s, R, use: i => useUp(R, x.ch, x.s, i), top: `<h2><a href="#/players/c/${x.ch.id}">${esc(x.ch.name || 'No name yet')}</a> <small>AC ${x.s.ac.value}</small></h2>` }); } }
    if (typing_) { const n = host.querySelector('.tr-do input[name=n], .tr-roll input'); if (n) { n.value = typed; n.focus({ preventScroll: true }); } } if (dm && turned && f.turn) host.querySelector('.tr-row.turn')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  const change = (f, undo) => { const back_ = save(it(), f); if (undo) say(undo, 'Undo', () => { back_(); key = ''; draw(); }); draw(); };
  const edit = (id, g) => { const f = clone(now()), i = f.list.findIndex(x => x.id === id); if (i >= 0) f.list[i] = g(f.list[i]) || f.list[i]; return f; };
  const step = g => { const f = g(now()); if (dm) open = f.turn; change(f); };

  host.addEventListener('submit', e => {
    e.preventDefault(); if (!it()) return; const t = e.target;
    if (t.matches('.tr-roll')) { const v = String(t.v?.value ?? '').trim(); if (v === '') return say('Type your total first, or press Roll it.'); return rolled(t.dataset.char, Math.round(Number(v)) || 0); }
    if (!t.matches('.tr-do') || !dm) return; const x = now().list.find(o => o.id === t.closest('.tr-row').dataset.id), sel = [...chosen(x)], k = e.submitter?.value || 'hurt'; let n = whole(t.n.value); if (!n) { t.n.focus(); return say('Type how many first.'); } if (!sel.length) return say('Press the ones it’s for first.'); if (k === 'half') n = Math.floor(n / 2);
    const o = harm(x, sel, k === 'half' ? 'hurt' : k, n), fell = sel.filter(i => looks(x.kin[i].d, x.hp) < 3 && looks(o.kin[i].d, o.hp) === 3), at = x.kin.length > 1 ? ` ${sel.map(i => i + 1).join(', ')}` : '', half = sel.some(i => looks(x.kin[i].d, x.hp) < 2 && looks(o.kin[i].d, o.hp) === 2); t.n.value = ''; t.n.blur(); spent.add(x.id); if (fell.length && sel.length === fell.length) pickSeveral.delete(x.id);
    change(edit(x.id, () => o), `${nameOf(x)}${at}: ${k === 'heal' ? `${n} healed` : k === 'temp' ? `${n} temporary` : `${n} damage`}${fell.length ? `. ${fell.length === 1 ? 'Down!' : `${fell.length} are down!`}` : half ? '. Badly hurt now.' : '.'}`);
  });
  host.addEventListener('change', async e => {
    if (!('cond' in e.target.dataset) || !dm) return; let c = e.target.value; e.target.value = ''; const id = e.target.closest('.tr-row').dataset.id; if (!c) return; const sel = new Set(chosen(now().list.find(x => x.id === id))); if (!sel.size) return say('Press the ones it’s for first.');
    if (c === '+') { const f = await ask('Add a condition', '<label>What’s going on <input name="c" maxlength="40" placeholder="Hunter’s Mark, on fire" autofocus></label>', { yes: 'Add it' }); c = String(f?.get('c') || '').trim(); if (!c) return; }
    change(edit(id, x => ({ ...x, kin: x.kin.map((k, i) => (sel.has(i) ? { ...k, c: [...new Set([...(k.c || []), c])] } : k)) })));
  });
  function rolled(char, v, said) { live.put(char, { ...live.get(char), init: { f: it(), v } }); say(said || `Sent: ${v}.`); key = ''; draw(); }
  host.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); if (!it()) return; const d = b.dataset, r = b.closest('.tr-row'), f = now(), x = dm && r && f.list.find(o => o.id === r.dataset.id);
    if (d.do === 'rollme') { const char = b.closest('form').dataset.char, h = heroes().get(char), n = d20(); return rolled(char, n + (h?.s.init || 0), `You rolled ${n}${h ? ` ${signed(h.s.init)}, so ${n + h.s.init}` : ''}.`); }
    if (d.do === 'done') { const v = get().d, cur = v.list.find(o => o.id === v.turn); if (cur) { live.put(cur.char, { ...live.get(cur.char), end: `${it()}:${v.round}:${cur.id}` }); key = ''; draw(); book.live(0); } return; }
    if (!dm || !f) return;
    const q = b.closest('[data-q]')?.dataset; if (q && (d.do === 'yes' || d.do === 'no')) return answer(q.char, q.q, d.do === 'yes');
    if (q && d.do === 'notyet') { live.put(q.char, { ...live.get(q.char), end: '' }); return draw(); }
    if (q && d.do === 'note') { const t = live.get(q.char).ask?.find(y => y.id === q.q); if (!t) return; const g = await ask('Answer with a note', `<p>They want to: <b>${esc(t.say)}</b></p><label>Your note to them <input name="why" maxlength="200" placeholder="Roll Athletics first, DC 13" autofocus></label>`, { yes: 'Yes', more: '<button class="btn" value="no" formnovalidate>No</button>' }); if (g) answer(q.char, q.q, g.button !== 'no', String(g.get('why')).trim()); return; }
    if (x && d.kin !== undefined) { const i = Number(d.kin), s = chosen(x); if (open !== x.id) { open = x.id; pickSeveral.set(x.id, new Set([i])); spent.delete(x.id); } else if (x.kin.length > 1) { if (spent.delete(x.id)) pickSeveral.set(x.id, new Set([i])); else if (s.has(i)) s.delete(i); else s.add(i); } return draw(true); }
    if (x && 'all' in d) { const s = chosen(x); spent.delete(x.id); pickSeveral.set(x.id, new Set(s.size === x.kin.length ? [0] : x.kin.map((_, i) => i))); return draw(true); }
    if (x && d.uncond) { const s = chosen(x); return change(edit(x.id, o => ({ ...o, kin: o.kin.map((k, i) => (s.has(i) ? { ...k, c: (k.c || []).filter(c => c !== d.uncond) } : k)) }))); }
    if (d.do === 'open') { open = open === x.id ? '' : x.id; return draw(true); }
    if (d.do === 'next') return step(o => next(o)); if (d.do === 'back') return step(o => back(o));
    if (d.do === 'pause') return change(f.held ? { ...f, since: f.since + Date.now() - f.held, held: 0 } : { ...f, held: Date.now() });
    if (d.do === 'rollone' || d.do === 'rollall') { const o = clone(f), who = o.list.filter(y => y.init === null && (d.do === 'rollall' || y.id === x.id)); for (const y of who) { y.init = d20() + y.mod; o.list = place(o.list, y.id); } return change(o, `Rolled for ${who.map(y => `${nameOf(y)}: ${y.init}`).join(', ')}.`); }
    if (d.do === 'up' || d.do === 'down') { const o = clone(f), i = o.list.findIndex(y => y.id === x.id), j = i + (d.do === 'up' ? -1 : 1); if (j < 0 || j >= o.list.length) return; [o.list[i], o.list[j]] = [o.list[j], o.list[i]]; return change(o); }
    if (d.do === 'init') { const q = await ask(`Initiative of ${nameOf(x)}`, `<label>Total <input type="number" name="v" min="-10" max="60" value="${x.init ?? ''}" autofocus></label>`, { yes: 'Save' }); if (!q || String(q.get('v')).trim() === '') return; const o = edit(x.id, y => ({ ...y, init: Math.round(Number(q.get('v'))) || 0 })); o.list = place(o.list, x.id); return change(o); }
    if (d.do === 'edit') return editOne(x); if (d.do === 'add') return addSome(); if (d.do === 'area') { const H = heroes(); return toSeveral(f.list.filter(y => y.t === 'pc').map(y => H.get(y.char)).filter(Boolean)); } if (d.do === 'end') return end();
  });

  /** The DM's yes or no. A yes does it: the slot, the charge or the potion goes, on the player's sheet too. */
  function answer(char, id, ok, why = '') {
    const h = heroes().get(char), was = live.get(char), q = was.ask?.find(y => y.id === id); if (!q) return draw(); const who = h?.ch.name || 'They'; let extra = '';
    if (ok && q.k !== 'say') {
      if (!h) return say('Their sheet isn’t here, so this can’t be done from here.');
      if (q.k === 'cast') { if (!castWays(R, h.s, char, q.n).some(w => w.k === q.v)) return say(`${who} has nothing left to cast that with.`); cast(R, h.ch, h.s, q.n, q.v, true); } else if (q.k === 'item') { const x = h.ch.bag?.find(y => y.id === q.n); extra = x ? useUp(R, h.ch, h.s, x, true) : ''; if (!extra) return x ? undefined : say(`${who} doesn’t have that any more.`); } else live.put(char, spend(h.s, was, q.k, q.n, Number(q.v)));
    }
    const o = live.get(char); live.put(char, { ...o, ask: (o.ask || []).filter(y => y.id !== id), told: [...(o.told || []).slice(-4), { id, ok, say: q.say, why: [extra.trim(), why].filter(Boolean).join(' ') }] });
    if (q.k !== 'item' || !ok) say(`${ok ? 'Yes' : 'No'} to ${who}: ${q.say}.`, 'Undo', () => live.put(char, was)); draw();
  }
  async function editOne(x) {
    const q = await ask(`Change ${nameOf(x)}`, `${x.t === 'pc' ? '<p>Their numbers come from their sheet.</p>' : `<div class="row2"><label>Name <input name="name" maxlength="80" value="${esc(x.name)}"></label><label>Players see <input name="as" maxlength="80" value="${esc(x.as)}" placeholder="${esc(x.name)}"></label></div><div class="row2"><label>Armour Class <input type="number" name="ac" min="0" max="99" value="${x.ac || ''}"></label><label>Hit Points each <input type="number" name="hp" min="0" max="99999" value="${x.hp || ''}"></label></div><label>How many there are <input type="number" name="n" min="1" max="500" value="${x.kin.length}"></label><label class="tick"><input type="checkbox" name="hid" ${x.hid ? 'checked' : ''}> Hidden from players</label>`}<label>Your note <input name="note" maxlength="500" value="${esc(x.note)}" placeholder="Has the key"></label>`, { yes: 'Save', more: '<button class="btn danger" value="cut" formnovalidate>Take out of the fight</button>' }); if (!q) return;
    if (q.button === 'cut') { const f = now(), o = f.turn === x.id && f.list.length > 1 ? next(f) : clone(f); o.list = o.list.filter(y => y.id !== x.id); if (o.turn === x.id) o.turn = ''; return change(o, `${nameOf(x)} is out of the fight.`); }
    const T = n => String(q.get(n) || '').trim(); change(edit(x.id, y => (y.t === 'pc' ? { ...y, note: T('note') } : { ...y, name: T('name') || y.name, as: T('as'), ac: whole(T('ac')), hp: whole(T('hp')), hid: !!q.get('hid'), note: T('note'), kin: Array.from({ length: Math.max(1, Math.min(500, whole(T('n')))) }, (_, i) => y.kin[i] || { d: 0 }) }))); shownPanel = '';
  }
  async function addSome() {
    const f = now(), H = heroes(), away = [...H.values()].filter(h => !f.list.some(y => y.char === h.ch.id)); let pick = null;
    const q = await ask('Add to the fight', `${away.length ? `<fieldset class="cp-who"><legend>Characters</legend>${away.map((h, n) => `<label class="tick"><input type="checkbox" name="pc" value="${n}"> ${esc(h.ch.name || 'No name yet')}</label>`).join('')}</fieldset>` : ''}<fieldset class="fg-find"><legend>A monster</legend><div class="fg-search"><input type="search" name="q" placeholder="Search by name" aria-label="Search monsters" autofocus></div><ul class="fg-hits"></ul></fieldset>
      <div class="row2"><label>Name <input name="name" maxlength="80"></label><label>How many <input type="number" name="n" min="1" max="500" value="1"></label></div><div class="row2"><label>Armour Class <input type="number" name="ac" min="0" max="99"></label><label>Hit Points each <input type="number" name="hp" min="0" max="99999"></label></div><div class="row2"><label>Initiative <input type="number" name="init" min="-10" max="60" placeholder="roll it for me"></label><label>Players see <input name="as" maxlength="80"></label></div><label class="tick"><input type="checkbox" name="hid"> Hidden from players</label>`, { wide: true, yes: 'Add', ready: form => {
      const E = form.elements, hits = form.querySelector('.fg-hits'), gone = off(), show = () => { const w = E.q.value.toLowerCase().split(/\s+/).filter(Boolean), all = w.length ? S.DB.list.filter(c => fits(c, '', S.DB.uses, gone) && w.every(t => `${c.name} ${c.type}`.toLowerCase().includes(t))) : [], near = c => { const n = c.name.toLowerCase(), t = w.join(' '); return n === t ? 0 : n.startsWith(t) ? 1 : n.includes(t) ? 2 : 3; }; all.sort((a, b) => near(a) - near(b) || a.name.localeCompare(b.name)); hits.innerHTML = all.slice(0, 30).map(c => `<li><button type="button" data-add="${c.slug}">${icon('plus')} <b>${esc(c.name)}</b> <span>CR ${esc(c.crLabel)}</span></button></li>`).join('') || `<li class="hint">${w.length ? 'Nothing matches. Fill in the boxes below for one of your own.' : 'Type a name to find one, or fill in the boxes below for one of your own.'}</li>`; }; show();
      E.q.addEventListener('input', show); form.addEventListener('click', e => { const s = e.target.closest('[data-add]')?.dataset.add; if (!s) return; pick = s; const o = foe(S.DB, { ref: s, name: '', n: 1, hp: 0, ac: 0, cr: '' }); E.name.value = o.name; E.ac.value = o.ac; E.hp.value = o.hp; E.as.placeholder = o.name; hits.innerHTML = `<li class="hint">${esc(o.name)} is chosen. Its numbers are below.</li>`; });
      form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.name === 'q') { e.preventDefault(); hits.querySelector('[data-add]')?.click(); } });
    } }); if (!q) return;
    const o = clone(now()), T = n => String(q.get(n) || '').trim(), said = []; const put = x => { o.list = place([...o.list, x], x.id); said.push(nameOf(x)); };
    if (T('name')) { const c = S.DB.bySlug[pick], mod = mods(c), n = Math.max(1, Math.min(500, whole(T('n')))), v = T('init'); put({ id: newId(), t: 'foe', name: T('name'), as: T('as'), ref: pick || '', char: '', mod, init: v === '' ? d20() + mod : Math.round(Number(v)) || 0, hid: !!q.get('hid'), ac: whole(T('ac')), hp: whole(T('hp')), xp: pick ? foe(S.DB, { ref: pick, n: 1 }).xp : 0, note: '', kin: Array.from({ length: n }, () => ({ d: 0 })) }); }
    for (const n of q.getAll('pc')) { const h = away[n]; put({ id: newId(), t: 'pc', name: h.ch.name || 'No name yet', as: '', ref: '', char: h.ch.id, mod: h.s.init, init: null, hid: false, ac: 0, hp: 0, xp: 0, note: '', kin: [] }); }
    if (said.length) change(o, `Added ${said.join(', ')}.`);
  }
  async function end() {
    const f = now(), id = it(), pcs = f.list.filter(x => x.t === 'pc').length, foes = f.list.filter(x => x.t === 'foe'), sum = g => foes.reduce((t, x) => t + g(x) * x.xp, 0), beat = sum(x => x.kin.filter(k => looks(k.d, x.hp) === 3).length), all = sum(x => x.kin.length), o = clone(f); if (o.turn) clockIn(o, Date.now()); const p = pace(f.list.map(x => ({ ...x, kin: x.kin.map(() => ({ d: 0 })) })), o.clock), bub = S.by.get(f.from), has = !!bub?.d.fights?.[f.at], each = n => (pcs ? ` (${many(Math.floor(n / pcs), 'XP', 'XP')} for each of ${pcs})` : ''), lv = [...heroes().values()].filter(h => f.list.some(x => x.char === h.ch.id)).map(h => h.ch.level), how = hard(all, lv);
    const q = await ask(`End ${f.name}?`, `<ul class="tr-sum"><li><b>${many(o.clock.rounds, 'round')}</b> in ${clockText(o.clock.ms)}${p.real === null ? '' : `. A full round was about ${Math.max(1, Math.round(p.real))} min, reckoned at ${Math.round(p.usual)}`}.</li>${p.foe === null || p.pc === null ? '' : `<li>A monster took ${clockText(p.foe * 60000)} a turn, and a player ${clockText(p.pc * 60000)}.</li>`}${all ? `<li>What’s down is worth <b>${many(beat, 'XP', 'XP')}</b>${each(beat)}.${beat < all ? ` Everything together: ${many(all, 'XP', 'XP')}${each(all)}.` : ''}${how ? ` By the rules this was ${/harder/.test(how) ? 'harder than they advise' : `${how === 'easy' ? 'an' : 'a'} ${how} one`}.` : ''}</li>` : ''}</ul>${has ? `<label class="tick"><input type="checkbox" name="done" checked> Mark it as over in ${esc(bub.d.name)}</label>` : ''}<p class="hint">What the characters have lost stays on their sheets.${has ? ' The time it took is kept with the fight, so the reckoning gets better.' : ''}</p>`, { yes: 'End the fight' }); if (!q) return;
    let undo = null; if (has) { const was = clone(bub.d.fights), fights = clone(was); if (q.get('done')) fights[f.at].done = true; if (o.clock.foeTurns + o.clock.pcTurns >= 3) fights[f.at].real = o.clock; S.put({ id: f.from, d: { fights } }); undo = () => S.put({ id: f.from, d: { fights: was } }); }
    for (const x of f.list) if (x.t === 'pc') { const r = live.get(x.char); if (r.ask || r.told || r.end) live.put(x.char, { ...r, ask: [], told: [], end: '' }); }
    const kept = clone(book.get(id)); book.remove(id, { undo: false }); say('The fight is over.', 'Undo', () => { undo?.(); book.put({ id, kind: 'r', up: kept.up, see: kept.see, d: kept.d }, { undo: false }); location.hash = has ? S.href(f.from) : '#/story/fight'; }); if (has) location.hash = S.href(f.from); else draw(true);
  }

  if (dm) open = now()?.turn || ''; draw(); watch(host, 3000); const beat = setInterval(() => { if (!host.isConnected) return clearInterval(beat); tick(); if (document.visibilityState === 'visible') cloud.fresh(9000).then(x => { if (x) book.tell('there'); }, () => {}); }, 5000), sized = () => { shownPanel = ''; draw(true); }; wide.addEventListener('change', sized);
  return { refresh: draw, busy: () => false, end() { clearInterval(beat); wide.removeEventListener('change', sized); } };
}

// ---------------------------------------------------------------- on every other page
const HID = 'worldbook.fightbar.v1'; let strip = null, hidden_ = '', last = ''; try { hidden_ = localStorage.getItem(HID) || ''; } catch { /* then it's only hidden until the next visit */ }
const mineToo = id => { const c = cloud.get(id); return book.me() !== 0 && !!c && (c.owner ?? book.me()) === book.me(); };
const waiting = it => (it.owner === book.me() ? asked(it.id, it.d, id => live.get(id)).length : 0), inBook = () => { const p = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean); return !onShelf(p) && bookOf(p).id === 'dnd'; };
/** A bar at the bottom of D&D's other pages while a fight goes on, so nobody misses their turn. Not on the shelf or in another game's book. Who gets it: js/story/pings.js. */
function notice() {
  const it = inBook() ? running().filter(i => { const w = told(i); return w === 'all' || (w === 'asks' && waiting(i)); }).sort((a, b) => b.d.began - a.d.began)[0] : null, at = /^#\/story\/fight/.test(location.hash) || (it?.d.from && location.hash.startsWith(`#/story/b/${it.d.from}`)); if (!it || at || !cloud.who()) { strip?.remove(); strip = null; last = ''; return; }
  const f = it.d, x = f.list.find(o => o.id === f.turn), mine = x?.t === 'pc' && mineToo(x.char), roll = f.list.some(o => o.wait && mineToo(o.char) && live.get(o.char).init?.f !== it.id), asks = waiting(it), text = asks ? `${many(asks, 'question')} from your players in ${f.name || 'the fight'}.` : roll ? 'A fight starts! Roll your initiative.' : mine ? 'It’s your turn!' : `${f.name || 'A fight'} is going on${f.turn ? `: round ${f.round}${x ? `, ${nameOf(x)}’s turn` : ''}` : ''}.`, k = `${it.id}${text}`; if (hidden_ === it.id && !mine && !roll && !asks) { strip?.remove(); strip = null; return; } if (k === last && strip?.isConnected) return; last = k;
  styles(); strip?.remove(); strip = document.createElement('div'); strip.className = `fight-bar no-print${mine || roll || asks ? ' yours' : ''}`; strip.setAttribute('role', 'status'); strip.innerHTML = `${icon('swords')} <span>${esc(text)}</span> <a class="btn small" href="#/story/fight">Open the fight</a><button type="button" aria-label="Hide this">${icon('close')}</button>`; strip.querySelector('button').onclick = () => { hidden_ = it.id; try { localStorage.setItem(HID, it.id); } catch { /* until the next visit */ } strip.remove(); strip = null; }; document.body.append(strip);
}
/** The DM's side takes in what players rolled. */
function takeRolls() {
  if (book.me() !== 0) return; for (const it of running()) { if (it.owner !== 0) continue; const o = hear(it.id, it.d, id => (live.has(id) ? live.get(id) : null)); if (o) book.put({ id: it.id, d: o }, { undo: false }); }
}
if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.body) {
  let t = 0; book.listen(() => { clearTimeout(t); t = setTimeout(() => { takeRolls(); notice(); }, 30); }); window.addEventListener('hashchange', () => setTimeout(notice, 60));
  setInterval(() => { const w = cloud.who(); if (w && !w.off && book.loading && document.visibilityState === 'visible') book.live(running().length ? 9000 : 19000); }, 10000);
}
