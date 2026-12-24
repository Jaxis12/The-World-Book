// The small tools the expansions and the story books share (expand.js, tales.js): names and numbers read from the packs, the crew's
// sheets (yours to change, or the copies everyone sees), a dice recorder so a crewmate's roll lands the same on the runner's page,
// gifts for a sheet this page can't change, and "row play": any book row (a lab room, an Atlantis sector, an Anomaly, a story choice,
// a district) as buttons, roll, choose, fight, pay, take it, buy, each done once and kept in the voyage's d.exdone { key: { t, ok } }.
// Nothing from the books is here: every table, rule and number is read from the packs at run time.
import { esc } from '../../js/shared/text.js';
import { book, newId } from '../../js/shared/saved.js';
import { AP, get, md, FACTIONS, STATS, cost as costText } from './data.js';
import { die, challenge } from './dice.js';
import { rowOffers, readEffect, fieldEffect, applyEffect, effectText, isEmpty, empty, scarMarks, both } from './effects.js';
import { fresh, statOf, addInv, memorySlots } from './crew.js';
import { fightChoices } from './fight.js';
import { idsOf } from './table.js';

export const key = (s, n) => `${s}:${n}`;
export const fname = f => get('factions', f)?.name || f;
export const tcase = s => (/[a-z]/.test(s || '') ? s : String(s || '').split(' ').map(w => (/^[IVX]+$/.test(w) ? w : w.toLowerCase().replace(/(^|[/-])(\w)/g, (m, a, b) => a + b.toUpperCase()))).join(' '));
export const bookTitle = id => tcase(AP.books.find(b => b.id === id)?.name || '');
export const rule = id => get('rules', id);
export const ruleText = id => rule(id)?.text || '';
export const ruleNum = (id, re, or = 0) => { const m = re.exec(ruleText(id)); return m ? Number(m[1]) : or; };
export const ruleLink = (id, label) => (rule(id) ? `<a href="#/ap/rules/${id}">${esc(label || rule(id).title)}</a>` : '');
export const tableLink = (id, label) => (get('tables', id) ? `<a href="#/ap/tables/${id}">${esc(label || get('tables', id).name)}</a>` : '');
const thing = id => get('enemies', id)?.name || get('ships', id)?.name || get('gear', id)?.name || get('tables', id)?.name || get('rules', id)?.title || id;
export const unlink = t => String(t || '').replace(/\[\[[a-z]:([^\]|]+)(\|([^\]]*))?\]\]/g, (m, id, b, l) => l || thing(id)).replace(/\*\*/g, '');
export const opts = (list, at, none) => `${none !== undefined ? `<option value="">${esc(none)}</option>` : ''}${list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(at) ? 'selected' : ''}>${esc(l)}</option>`).join('')}`;
export const alive = c => !!c && (!c.state || c.state === 'alive');

// ------------------------------------------------------------------ which books are on
const PLAY = ['rules', 'tables', 'enemies', 'ships', 'gear', 'origins', 'roles', 'services', 'systems'];
/** The expansion books this person has that add something to play (art-only packs aren't listed). */
export const expansionBooks = () => AP.books.filter(b => b.id !== 'core' && PLAY.some(k => (AP[k] || []).some(x => x.src === b.id)));
/** Every expansion is always on (the owner's call). */
export const on = id => expansionBooks().some(b => b.id === id);

// ------------------------------------------------------------------ the crew's sheets
/** Everyone aboard, as the copies the whole crew sees (fresh, with their owner). */
export function crewCopies(v) {
  try { return book.all('a').filter(x => x.d?.g === 'astroprisma' && x.d.t === 'pc' && idsOf(v).includes(x.d.v) && x.d.ch).map(x => ({ ...fresh(x.d.ch), owner: x.d.owner })).filter(alive); } catch { return []; }
}
/** Every Spacefarer on the voyage, the dead too (The Sixth Banner sees a full death from this). */
export function crewAll(v) {
  try { return book.all('a').filter(x => x.d?.g === 'astroprisma' && x.d.t === 'pc' && idsOf(v).includes(x.d.v) && x.d.ch).map(x => ({ ...fresh(x.d.ch), owner: x.d.owner })); } catch { return []; }
}
/** Who may be picked for a button: the Spacefarers this person can change; a game master (who has none) picks anyone aboard. */
export const whoList = (v, sheets, runs) => ((sheets || []).filter(alive).length ? (sheets || []).filter(alive) : runs ? crewCopies(v) : []);
export const whoSel = (list, name = 'who', at = '') => (list?.length ? `<select data-ex-${name} aria-label="Who">${opts(list.map(c => [c.id, c.name || 'A Spacefarer']), at)}</select>` : '<span class="hint">(no Spacefarer of yours aboard)</span>');
/** Does anyone in the list carry this gear (inventory, memory, cybertech)? */
export const holds = (list, gid) => (list || []).find(c => (c.inv || []).some(x => x.id === gid) || (c.memory || []).includes(gid) || (c.cyber || []).includes(gid)) || null;
export const carries = (c, gid) => !!c && ((c.inv || []).some(x => x.id === gid) || (c.memory || []).includes(gid) || (c.cyber || []).includes(gid));
/** Takes one of gid out of a sheet's inventory: the sheet without it, or null when it isn't there. */
export function useUp(c, gid) {
  const c2 = JSON.parse(JSON.stringify(c)), i = (c2.inv || []).findIndex(x => x.id === gid); if (i < 0) return null;
  c2.inv[i].n = (Number(c2.inv[i].n) || 1) - 1; if (c2.inv[i].n < 1) c2.inv.splice(i, 1); return c2;
}
/** Puts a piece of gear where it goes, as the Market does: a free cybertech or memory slot, else the inventory. Returns where, or ''. */
export function stow(c, g) {
  if (g.kind === 'cyber' && (c.cyber || []).filter(Boolean).length < 6 && !(c.cyber || []).includes(g.id)) { c.cyber = [...(c.cyber || []).filter(Boolean), g.id]; return 'installed'; }
  if (['hack', 'master', 'drone'].includes(g.kind) && (c.memory || []).filter(Boolean).length < memorySlots(c) && !(c.memory || []).includes(g.id)) { c.memory = [...(c.memory || []).filter(Boolean), g.id]; return 'in a memory slot'; }
  return addInv(c, g) ? 'in the inventory' : '';
}

/** Gifts that carry a change to a sheet this page can't save (a crewmate's): what crew.js takeGifts collects on its owner's page.
 *  item, serum, scraps and favor are the gift list's own fields; add (numbers that may be negative: Energy, EXP, Health, Hyperdrive,
 *  Serum or Scraps spent) and take (items used up) are for crew.js to apply too. */
export function giftsFor(was, now, from = '') {
  if (!was || !now) return []; const out = [], at = Date.now(), base = () => ({ id: newId(), to: String(now.id).slice(0, 12), from: String(from || ''), item: null, serum: 0, scraps: 0, favor: null, at });
  const g = base(), add = {}, fav = {}, num = (c, k) => Number(c?.[k]) || 0;
  for (const k of ['exp', 'energy', 'hp', 'hyper']) { const n = num(now, k) - num(was, k); if (n) add[k] = n; }
  for (const k of ['serum', 'scraps']) { const n = num(now, k) - num(was, k); if (n > 0) g[k] = n; else if (n < 0) add[k] = n; }
  for (const f of FACTIONS) { const n = num(now.favor, f) - num(was.favor, f); if (n) fav[f] = n; }
  const count = c => { const m = {}; for (const x of c.inv || []) m[x.id || x.name] = (m[x.id || x.name] || 0) + (Number(x.n) || 1); for (const id of [...(c.memory || []), ...(c.cyber || [])].filter(Boolean)) m[id] = (m[id] || 0) + 1; return m; };
  const a = count(was), b = count(now), take = [];
  for (const [id, n] of Object.entries(b)) if (n > (a[id] || 0)) out.push({ ...base(), item: { id, name: get('gear', id)?.name || id, n: n - (a[id] || 0) } });
  for (const [id, n] of Object.entries(a)) if (n > (b[id] || 0)) take.push({ id, n: n - (b[id] || 0) });
  if (Object.keys(fav).length) g.favor = fav; if (Object.keys(add).length) g.add = add; if (take.length) g.take = take;
  if (g.serum || g.scraps || g.favor || g.add || g.take) out.unshift(g);
  return out;
}

// ------------------------------------------------------------------ dice that land the same on two pages
/** A d(n) that keeps what it rolled (f.log: [[n, value]]), and first replays the rolls it was given (a crewmate's page rolled them). */
export function recorder(given = []) {
  const seq = (Array.isArray(given) ? given : []).slice(0, 80).filter(x => Array.isArray(x) && Number.isFinite(Number(x[0])) && Number.isFinite(Number(x[1]))), log = []; let i = 0;
  const f = n => { let v; const s = seq[i]; if (s && Number(s[0]) === (Number(n) || 0)) { v = Number(s[1]); i++; } else v = n ? die(n) : Math.random(); if (n && !(v >= 1 && v <= n)) v = die(n); log.push([Number(n) || 0, v]); return v; };
  f.log = log; return f;
}
export { facesRow, byFaces } from './faces.js';

// ------------------------------------------------------------------ row play: a book row as buttons
const STAT = { VIG: 'vig', VIGOR: 'vig', GRA: 'gra', GRACE: 'gra', MIN: 'min', MIND: 'min', TEC: 'tec', TECH: 'tec' };
const clone = e => ({ ...empty(), ...JSON.parse(JSON.stringify(e || empty())) });
/** What a row asks before you may do it: "with at least 2 GRA and 2 VIG", "and 1 Renown". [{ k: 'gra'|'renown', n }] */
export function needsOf(text) {
  const m = /\bwith at least ([^.]*?)(?=\s+you\b|[,.;]|$)/i.exec(String(text || '')); if (!m) return [];
  return [...m[1].matchAll(/(\d+)\s+(VIGOR|VIG|GRACE|GRA|MIND|MIN|TECH|TEC|Renown)\b/gi)].map(x => ({ k: STAT[x[2].toUpperCase()] || 'renown', n: Number(x[1]) }));
}
/** The things a row lets you use up instead ("use up a [[g:frag-grenade]], a [[g:heat-bomb]] or 6 Fuel"): [{ gear } | { k, n }]. */
export function payOptions(text) {
  const m = /\buse up\b([^.;]*?)(?=\bto\b|[.;]|$)/i.exec(String(text || '')); if (!m) return [];
  const out = [...m[1].matchAll(/\[\[g:([a-z0-9-]+)(?:\|[^\]]*)?\]\]/g)].map(x => ({ gear: x[1] })).filter(x => get('gear', x.gear));
  for (const x of m[1].matchAll(/(\d+)\s+(Fuel|Energy|Serum|Scraps|Hull)\b/gi)) out.push({ k: x[2].toLowerCase(), n: Number(x[1]) });
  return out;
}
/** A row's offers, read for playing (effects.js rowOffers): its stat rolls, its choices (a choice that is a fight gets that fight's foes), what it
 *  gives outside them (locked until its fight is won when the book gives it after the fight), its fight, the tables it says to roll, what
 *  can be used up instead, and what it asks of you. */
export function offersOf(row) {
  if (!row) return null; let o;
  try { o = rowOffers(row); } catch { o = { rolls: [], choices: [], plain: empty(), ifs: [] }; }
  const fc = row.fight?.length ? fightChoices(row) : [];
  const choices = (o.choices || []).filter(c => !/^(success|failure|odd|even)$/i.test(c.label)).map(c => ({ ...c, eff: clone(c.eff), refs: c.afterFight ? fc.find(x => x.label && x.label.replace(/[:.]$/, '').trim() === c.label)?.refs || (fc.length === 1 ? fc[0].refs : row.fight) : [] }));
  const many = choices.length > 1 || (choices.length === 1 && !(o.rolls || []).length);
  const refs = many && choices.some(c => c.refs.length) ? [] : fc[0]?.refs || row.fight || [];
  return { rolls: o.rolls || [], choices: many ? choices : [], ifs: o.ifs || [], plain: o.plain || empty(), after: !!o.afterFight || (!!refs.length && !many), refs, then: (row.then || []).filter(id => get('tables', id)), pays: payOptions(row.text), needs: needsOf(row.text) };
}
/** A row from where it is: 't|table|row index' or 'r|rule id' (a rule read as one row). */
export function rowAt(src) {
  const [k, id, i] = String(src || '').split('|');
  if (k === 't') return get('tables', id)?.rows?.[Number(i)] || null;
  if (k === 'r') { const r = get('rules', id); return r ? { name: r.title, text: r.text } : null; }
  return null;
}
/** Has the fight with this key been won (fight.js keeps the keys of fights won in d.fight.done)? */
export const fightWon = (v, fk) => !!fk && (v.d.fight?.done || []).includes(fk);
const done = (v, k) => v.d.exdone?.[k] || null;
const fightBtn = (refs, k, label) => `<button type="button" class="btn small primary" data-ex-fight='${esc(JSON.stringify({ refs, key: k }))}'>${esc(label || `Fight: ${[...new Set(refs)].map(thing).join(', ')}`)}</button>`;
/** The buttons for one row. key: where it is kept (unique in the voyage); src: rowAt's address; o: { who (sheets to pick from), play (may press),
 *  fk (the fight's key: what it gives waits for that fight to be won), noFight, buyAt (names that gear's "where" must mention to be sold here) } */
export function rowPlayHtml(v, k, src, o = {}) {
  const row = rowAt(src), x = offersOf(row); if (!row || !x) return '';
  const play = !!o.play, who = name => whoSel(o.who, name), fk = o.fk || `x:${k}`, won = fightWon(v, fk), locked = !!x.refs.length && x.after && !won && !o.noFight, out = [];
  const tag = (part, label) => { const d0 = done(v, `${k}:${part}`); return d0 ? `<p class="ap-gain done ${d0.ok === false ? 'bad' : ''}">${label ? `${esc(label)}: ` : ''}<span class="hint">${esc(d0.t)}</span></p>` : ''; };
  const btn = (part, label, extra = '') => `<button type="button" class="btn small primary" data-ex-row='${esc(JSON.stringify({ key: k, src, part, fk }))}' ${extra}>${esc(label)}</button>`;
  if (x.refs.length && !o.noFight) out.push(won ? '<p class="hint">Fight won.</p>' : play && !v.d.fight?.on ? `<p class="ap-rollbar">${fightBtn(x.refs, fk)}</p>` : v.d.fight?.on ? '<p class="hint">A fight is on.</p>' : '');
  if (!isEmpty(x.plain)) out.push(tag('p') || (locked ? `<p class="ap-gain"><b>${esc(effectText(x.plain))}</b> <span class="hint">once the fight is won</span></p>` : `<p class="ap-gain"><b>${esc(effectText(x.plain))}</b> ${play ? `${who('who')}${btn('p', 'Take it')}` : ''}</p>`));
  x.rolls.forEach((r, j) => out.push(tag(`r${j}`, `Roll ${STATS[r.stat] || r.stat}`) || `<p class="ap-gain"><span>Roll ${esc(STATS[r.stat] || r.stat)}${r.vs ? ` against ${esc(thing(r.vs))}` : ''}: <small>${(effectText(r.win) || unlink(r.success)) || (effectText(r.lose) || unlink(r.failure)) ? `success ${esc(effectText(r.win) || unlink(r.success) || 'nothing more')}; failure ${esc(effectText(r.lose) || unlink(r.failure) || 'nothing more')}` : 'what success and failure do is in the words above'}</small></span> ${play ? `${who('who')}${btn(`r${j}`, `Roll ${String(STATS[r.stat] || r.stat).toUpperCase()}`)}` : ''}</p>`));
  if (x.choices.length) out.push(tag('c', 'Chosen') || `<div class="ap-choices"><p class="hint">Choose one:</p>${play ? who('who') : ''}${x.choices.map((c, j) => `<button type="button" class="btn small" data-ex-row='${esc(JSON.stringify({ key: k, src, part: `c${j}`, fk }))}' ${play ? '' : 'disabled'} title="${esc(unlink(c.text).slice(0, 200))}"><b>${esc(c.label)}</b>${effectText(c.eff) ? ` <small>${esc(effectText(c.eff))}</small>` : ''}${c.refs.length ? ' <small>(a fight)</small>' : ''}</button>`).join('')}</div>`);
  const ch = done(v, `${k}:c`); if (ch && Number.isInteger(ch.i)) { const c = x.choices[ch.i]; if (c?.refs?.length) { const cfk = `${fk}:c${ch.i}`, cw = fightWon(v, cfk); out.push(cw ? (isEmpty(c.eff) ? '' : tag('cw') || `<p class="ap-gain"><b>${esc(effectText(c.eff))}</b> ${play ? `${who('who')}${btn('cw', 'Take it')}` : ''}</p>`) : play && !v.d.fight?.on ? `<p class="ap-rollbar">${fightBtn(c.refs, cfk)}</p>` : ''); } }
  x.ifs.forEach((y, j) => out.push(tag(`i${j}`, y.label) || `<p class="ap-gain"><span>${esc(y.label)}: <b>${esc(effectText(y.eff))}</b></span> ${play ? `${who('who')}${btn(`i${j}`, 'Take it')}` : ''}</p>`));
  if (x.needs.length) out.push(tag('need', 'Done') || `<p class="ap-gain"><span>Needs ${esc(x.needs.map(nd => `${nd.n} ${nd.k === 'renown' ? 'Renown' : String(STATS[nd.k] || nd.k).toUpperCase()}`).join(' and '))}</span> ${play ? `${who('who')}${btn('need', 'Do it')}` : ''}</p>`);
  if (x.pays.length) out.push(tag('pay', 'Used') || `<p class="ap-gain"><span>Or use up:</span> ${play ? `${who('who')}${x.pays.map((p, j) => `<button type="button" class="btn small" data-ex-row='${esc(JSON.stringify({ key: k, src, part: `u${j}`, fk }))}'>${esc(p.gear ? get('gear', p.gear)?.name || p.gear : `${p.n} ${p.k[0].toUpperCase()}${p.k.slice(1)}`)}</button>`).join('')}` : ''}</p>`);
  if (x.then.length) out.push(`<p class="ap-rollbar">${x.then.map(id => `<button type="button" class="btn small" data-again="${id}">Roll: ${esc(get('tables', id).name)}</button>`).join('')}</p>`);
  const buy = o.buyAt ? AP.gear.filter(g => g.cost && Object.keys(g.cost).length && o.buyAt.some(w => w && String(g.where || '').toLowerCase().includes(String(w).toLowerCase()))) : [];
  if (buy.length && play) out.push(`<p class="ap-gain ap-buyhere"><span class="hint">For sale here:</span> ${who('who')}${buy.map(g => `<button type="button" class="btn small" data-ex-buy="${esc(g.id)}">${esc(g.name)} (${esc(costText(g.cost))})</button>`).join('')}</p>`);
  return out.filter(Boolean).join('');
}
/** Plays one part of a row for sheet c (null: nobody, for the ship): p (take what it gives), rN (roll that stat), cN (choose that option),
 *  cw (take the chosen option's reward after its fight), need (do what the row asks, if c has it), uN (use that up instead).
 *  env: { renown, rng, ship }. → { why } or { e (the effect to apply), text, ok, i (choice), use: { gear } | { k, n } } */
export function rowPart(v, row, part, c, env = {}) {
  const x = offersOf(row); if (!x) return { why: 'That isn’t in your books.' };
  const rollFor = r => { const foe = r.vs && get('enemies', r.vs), theirs = Number(foe?.stats?.[r.stat]) || 0, mine = c ? statOf(c, r.stat) : 0, res = challenge(mine, theirs, 'fail', env.rng); let e = res.win ? r.win : r.lose;
    if (!res.win && c && scarMarks(c).wound) e = both(e, { add: { hp: -1 }, favor: {}, gear: [], fight: [] });
    return { e, ok: res.win, text: `${STATS[r.stat] || r.stat} ${res.a} + ${mine} against ${res.b}${theirs ? ` + ${theirs}` : ''}: ${res.win ? 'success' : 'failure'}${isEmpty(e) ? (res.win ? (unlink(r.success) ? `, ${unlink(r.success).replace(/\.\s*$/, '')}` : '') : (unlink(r.failure) ? `, ${unlink(r.failure).replace(/\.\s*$/, '')}` : '')) : ''}` }; };
  if (part === 'p') { if (x.refs.length && x.after && !env.noFight && !fightWon(v, env.fk)) return { why: 'Win the fight first.' }; return { e: x.plain, ok: true, text: 'took it' }; }
  if (/^i\d+$/.test(part)) { const y = x.ifs[Number(part.slice(1))]; if (!y) return { why: 'There’s no such option.' }; if (!c) return { why: 'Pick who.' };
    for (const [f, n] of Object.entries(y.eff.need?.favor || {})) if ((Number(c.favor?.[f]) || 0) < n) return { why: `${c.name || 'They'} need${c.name ? 's' : ''} ${get('factions', f)?.name || f} Favor ${n}.` };
    for (const [f, n] of Object.entries(y.eff.need?.under || {})) if ((Number(c.favor?.[f]) || 0) > n) return { why: `Only with ${get('factions', f)?.name || f} Favor ${n} or less.` };
    const e = clone(y.eff); delete e.need; return { e, ok: true, text: y.label }; }
  if (/^r\d+$/.test(part)) { const r = x.rolls[Number(part.slice(1))]; if (!r) return { why: 'There’s no such roll.' }; if (!c) return { why: 'Pick who rolls.' }; return rollFor(r); }
  if (/^c\d+$/.test(part)) { const i = Number(part.slice(1)), ch = x.choices[i]; if (!ch) return { why: 'There’s no such choice.' };
    let e = ch.refs.length ? empty() : ch.eff, ok = true; const said = [`chose ${ch.label}`];
    for (const r of ch.rolls || []) { const y = rollFor(r); e = both(e, y.e); ok = ok && y.ok; said.push(y.text); }
    return { e, ok, i, text: said.join('; ') + (ch.refs.length ? ' (a fight first)' : '') }; }
  if (part === 'cw') { const ch = x.choices[env.chose]; if (!ch) return { why: 'Choose first.' }; if (!fightWon(v, `${env.fk}:c${env.chose}`)) return { why: 'Win the fight first.' }; return { e: ch.eff, ok: true, text: `took what ${ch.label} gives` }; }
  if (part === 'need') { if (!c) return { why: 'Pick who does it.' }; const miss = x.needs.filter(nd => (nd.k === 'renown' ? Number(env.renown) || 0 : statOf(c, nd.k)) < nd.n);
    return miss.length ? { why: `${c.name || 'They'} need${c.name ? 's' : ''} ${miss.map(nd => `${nd.n} ${nd.k === 'renown' ? 'Renown' : String(STATS[nd.k]).toUpperCase()}`).join(' and ')}.` } : { e: empty(), ok: true, text: 'did it' }; }
  if (/^u\d+$/.test(part)) { const p = x.pays[Number(part.slice(1))]; if (!p) return { why: 'There’s nothing like that to use.' };
    if (p.gear) { if (!c || !carries(c, p.gear)) return { why: `${c?.name || 'Nobody picked'} has no ${get('gear', p.gear)?.name || p.gear}.` }; return { e: empty(), ok: true, use: p, text: `used up ${get('gear', p.gear)?.name || p.gear}` }; }
    return { e: { ...empty(), add: { [p.k]: -p.n } }, ok: true, use: p, text: `spent ${p.n} ${p.k[0].toUpperCase()}${p.k.slice(1)}` }; }
  return { why: 'Not a button of this row.' };
}
/** Applies an effect: sheet numbers on c (null: none), ship numbers on the ship; V-Yen and Digital Hearts go to the story's purse (pool). */
export function give(e, c, ship, rng) {
  const e2 = clone(e), pool = {}; for (const k of ['vyen', 'hearts']) if (e2.add[k]) { pool[k] = e2.add[k]; delete e2.add[k]; }
  const a = applyEffect(e2, { c, ship, rng: n => (rng ? rng(n || 0) : n ? die(n) : Math.random()) });
  return { c: a.c, ship: a.ship, text: [a.text, ...Object.entries(pool).map(([k, n]) => `${n > 0 ? '+' : ''}${n} ${k === 'vyen' ? 'V-Yen' : 'Digital Hearts'}`)].filter(Boolean).join(', '), missed: a.missed, pool };
}
/** A rule's text as a short block, with all of it behind "Read all of it". */
export const ruleBlock = (id, n = 520) => { const t = ruleText(id); if (!t) return ''; return t.length <= n ? md(t) : `${md(`${t.slice(0, n).replace(/\s\S*$/, '')}…`)}<details><summary>Read all of it</summary>${md(t)}</details>`; };
