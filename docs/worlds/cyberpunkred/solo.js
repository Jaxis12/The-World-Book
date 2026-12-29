// Playing without a GM, and the tables that make something up: #/cpr/solo (ask the Oracle, a clock), #/cpr/solo/make (a chain of tables: a date, a gun,
// a newspaper...), #/cpr/solo/lists (every list, one press each). All words come out of the packs; this file only rolls and follows their links.
// What came up is kept on this device as notes, newest on top, until it's thrown away.
import { esc } from '../../js/shared/text.js';
import { CPR, get, inSpan, inline, linkTo, nameOf, pageTag, plain, plural, rollDice, rollOn } from './data.js';
import { empty, page, sheet } from './look.js';

const KEY = 'worldbook.cpr.solo.v1', KEEP = 60, FRESH = () => ({ log: [], clock: null });
const read = () => { try { return { ...FRESH(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return FRESH(); } };
const write = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: until the page closes */ } };
const T = id => get('tables', id), ofUse = u => CPR.tables.filter(t => t.use === u && !t.same).sort((a, b) => (a.order || 0) - (b.order || 0));

// ------------------------------------------------------------------ the rolling, without a page (tests/test_cpr_solo.mjs)
/** A table where a word picks the row and the dice pick the column: the spans stand in the row itself. */
export const across = t => !!t?.dice && (t.rows || []).length > 0 && t.rows.every(r => r.slice(1).filter(c => /^\d+(\s*(-|–|to)\s*\d+)?$/.test(String(c).trim())).length >= 2);
/** { roll, row, col, words } on such a table, for the row with this number. */
export function rollAcross(t, i, rnd = Math.random) { const roll = rollDice(t.dice, rnd).total, row = t.rows[i], at = row.findIndex((c, k) => k > 0 && inSpan(c, roll)); return { roll, row: i, col: at, words: at > 0 ? t.cols[at] : '' }; }
/** One roll on any other table, also one that only asks for evens or odds. */
export function rollRow(t, rnd = Math.random) { const r = rollOn(t, rnd); if (!r || r.i >= 0) return r; const i = t.rows.findIndex(x => new RegExp(`^${r.roll % 2 ? 'odds' : 'evens'}\\b`, 'i').test(String(x[0]).trim())); return { ...r, i, row: t.rows[i] ?? null }; }
const linked = s => [...String(s || '').matchAll(/\[\[t:([a-z0-9-]+)/g)].map(m => m[1]).filter(id => T(id)?.rows?.length);
/** Where the book goes on from here: tables named in the last cell of the row, or else after "Next:" in the table's note. */
export function onward(t, row) {
  const own = row ? linked(row.at(-1)) : []; if (own.length) return [...new Set(own)]; if (row && /^the end$/i.test(String(row.at(-1)).trim())) return [];
  const next = String(t.note || '').split(/\*\*Next[^*]*\*\*/)[1]; return [...new Set(linked(next))].slice(0, 1);
}
/** What a row says: every cell but the die and the address of the next table. */
export const said = row => row.slice(1).filter(c => String(c).trim() && !/^(\[\[t:[^\]]+\]\]|\d[\d\s]*)$/.test(String(c).trim()));
/** A Solo Play Clock's pool rolled once: every 1 leaves. */
export function tick(n, rnd = Math.random) { const { rolls } = rollDice(`${n}d6`, rnd); return { rolls, left: rolls.filter(x => x !== 1).length }; }

/** The things to make: where each begins, and for a gun the fixed row of steps the rules give. */
const MAKE = [['datepath', 'A date', 'datepath-keywords', 'datepath'], ['gunpath', 'A gun', 'gunpath-manufacturer', 'gunpath'], ['screamsheet', 'A Screamsheet', 'screamsheet-a-type', 'screamsheet-generator'], ['lootbox', 'A mystery box', 'lootbox-table-of-mystery', 'achievements-and-loot-boxes'], ['salvage', 'A trip for salvage', 'salvage-categories', 'salvaging'], ['stickball', 'A stickball challenge', 'stickball-escalation', 'stickball-challenges']];
const GUN = ['gunpath-manufacturer', 'gunpath-weapon-type', 'gunpath-weapon-quality', 'extra', 'gunpath-weapon-name'], EXTRA = { Handgun: 'handgun', 'Shoulder Arms': 'shoulder-arms', 'Heavy Weapons': 'heavy-weapons', Archery: 'archery' };
/** The next table for a gun. The extra's table hangs on the Skill that the rolled weapon is fired with. */
export function gunNext(steps) {
  if (steps.some(s => s.id === GUN[4])) return []; const at = GUN[steps.length]; if (at !== 'extra') return at && T(at) ? [at] : [];
  const kind = String(steps[1]?.row?.[1] || ''), skill = [...kind.matchAll(/\[\[w:([a-z0-9-]+)/g)].map(m => get('weapons', m[1])?.skill).find(Boolean) || (/\bbow\b/i.test(kind) ? 'Archery' : ''), id = `gunpath-attachments-${EXTRA[skill]}`; return [T(id) ? id : GUN[4]].filter(T);
}
/** Which malfunction and list tables stand on the lists page, in groups by the book's own order. */
const lists = () => [['Words and lists', ofUse('solo-list').filter(t => !across(t))], ['What breaks', ofUse('breakage').filter(t => t.dice)]].filter(([, l]) => l.length);

// ------------------------------------------------------------------ the page
let S = null, st = null;
const TABS = [['', 'Ask the Oracle'], ['make', 'Make something up'], ['lists', 'Lists']];
const note = (title, words) => { S.log.unshift({ title, words, when: Date.now() }); S.log.length = Math.min(S.log.length, KEEP); write(S); };
const rule = (id, words) => (get('rules', id) ? linkTo('rules', id, words) : '');

function oracle() {
  const closed = T('solo-closed-question-oracle') || T('solo-list-closed-question-oracle'), morale = T('solo-morale') || T('solo-list-morale'), words = ['verbs', 'nouns', 'adjectives'].map(x => T(`solo-list-${x}`)).filter(Boolean), c = S.clock;
  const pick = (t, name, ask) => (t ? `<fieldset class="so-pick"><legend>${esc(ask)}</legend>${t.rows.map((r, i) => `<label><input type="radio" name="${name}" value="${i}" ${i === (name === 'closed' ? 2 : 0) ? 'checked' : ''}><span>${inline(r[0])}</span></label>`).join('')}</fieldset>` : '');
  if (!closed && !words.length) return empty('The book for playing alone isn’t here yet. Your DM can send it.');
  return `<div class="so-tools">
    ${closed ? `<section class="cpr-box"><h2>A question with yes or no</h2><label>What do you want to know? <input type="text" name="q" maxlength="200" placeholder="Is the back door locked?"></label>${pick(closed, 'closed', 'How likely is a yes?')}<p class="cpr-line"><button type="button" class="btn primary" data-do="closed">Ask</button> ${rule('solo-play-closed-questions', 'How this works')}</p><div class="so-got" data-got="closed" role="status">${st.ans.closed || ''}</div></section>` : ''}
    ${words.length ? `<section class="cpr-box"><h2>An open question</h2><p>${plural(words.length, 'word')} to build an answer from. One that doesn’t fit, you leave out.</p><p class="cpr-line"><button type="button" class="btn primary" data-do="open">Give me words</button> ${rule('solo-play-open-questions', 'How this works')}</p><div class="so-got" data-got="open" role="status">${st.ans.open || ''}</div></section>` : ''}
    ${morale ? `<section class="cpr-box"><h2>Do they fight on?</h2>${pick(morale, 'morale', 'Who are they?')}<p class="cpr-line"><button type="button" class="btn primary" data-do="morale">Roll</button> ${rule('solo-play-morale', 'How this works')}</p><div class="so-got" data-got="morale" role="status">${st.ans.morale || ''}</div></section>` : ''}
    <section class="cpr-box"><h2>A clock</h2>${c ? `<p><b>${esc(c.name || 'Something is coming')}</b></p><p class="so-dice" aria-label="${c.left ? plural(c.left, 'die', 'dice') : 'No dice'} left">${(c.rolls || Array(c.left).fill('')).map(n => `<span class="${n === 1 ? 'gone' : ''}">${n || 'd6'}</span>`).join('')}</p><p role="status">${c.left ? `${plural(c.left, 'die', 'dice')} left.` : '<b>It happens now.</b>'}</p><p class="cpr-line">${c.left ? '<button type="button" class="btn primary" data-do="tick">Roll the clock</button>' : ''}<button type="button" class="btn" data-do="noclock">Put it away</button></p>`
      : `<label>What is it counting down to? <input type="text" name="clock" maxlength="120" placeholder="The cops arrive"></label><label>Dice in it <input type="number" name="dice" min="1" max="12" value="4" inputmode="numeric"></label><p class="cpr-line"><button type="button" class="btn primary" data-do="clock">Start it</button> ${rule('solo-play-clocks', 'How this works')}</p>`}</section></div>`;
}
const stepHtml = (s, i) => { const t = T(s.id); return `<li><small>${esc(nameOf(t).replace(/^[^:]+:\s*/, ''))}, rolled ${esc(s.roll)} ${pageTag(t)}</small><div>${said(s.row).map(c => `<p>${inline(c)}</p>`).join('') || `<p>${inline(s.row.at(-1))}</p>`}</div><button type="button" class="linklike" data-again="${i}">Roll this again</button></li>`; };
const following = m => { const last = m.steps.at(-1); return !last ? [MAKE.find(x => x[0] === m.k)[2]] : m.k === 'gunpath' ? gunNext(m.steps) : onward(T(last.id), last.row); };
function make() {
  const has = MAKE.filter(x => T(x[2])); if (!has.length) return empty('The books with these tables aren’t here yet. Your DM can send them.'); const m = st.make, now = has.find(x => x[0] === m.k) || has[0], next = m.steps.length ? following(m) : [];
  return `<div class="cpr-line so-kinds" role="group" aria-label="What to make">${has.map(([k, w]) => `<button type="button" class="btn${k === now[0] && m.steps.length ? ' on' : ''}" data-make="${k}">${esc(w)}</button>`).join('')}</div>
    ${m.steps.length ? `<section class="cpr-box so-made"><h2>${esc(now[1])}</h2><ol>${m.steps.map(stepHtml).join('')}</ol><p class="cpr-line">${next.map(id => `<button type="button" class="btn primary" data-next="${esc(id)}">${T(id).dice ? 'Roll on' : 'Look at'}: ${esc(nameOf(T(id)).replace(/^[^:]+:\s*/, ''))}</button>`).join('')}${next.some(id => T(id).dice) ? '<button type="button" class="btn" data-do="all">Roll all the rest</button>' : ''}<button type="button" class="btn" data-do="keep">Put it in my notes</button> ${rule(now[3], 'The rules for this')}</p></section>` : `<p>Press one. It rolls the first table, then goes on where the book says.</p>`}`;
}
const listRow = t => `<li data-t="${esc(t.id)}"><button type="button" class="btn small" data-list="${esc(t.id)}">Roll</button><div><a href="#/cpr/look/tables/${encodeURIComponent(t.id)}">${esc(nameOf(t))}</a><p role="status">${st.got[t.id] || ''}</p></div></li>`;
const listsHtml = () => { const l = lists(); return l.length ? `<label class="so-find">Find a list <input type="search" name="find" placeholder="bars, names, cyberdeck"></label>${l.map(([h, r]) => `<section class="so-group"><h2>${h}</h2><ul class="so-lists">${r.map(listRow).join('')}</ul></section>`).join('')}` : empty('The books with these lists aren’t here yet. Your DM can send them.'); };
const logHtml = () => `<aside class="so-log"><h2>Your notes</h2>${S.log.length ? `<ol>${S.log.map((x, i) => `<li><b>${esc(x.title)}</b><p>${esc(x.words)}</p><button type="button" class="linklike" data-drop="${i}" aria-label="Throw away: ${esc(x.title)}">Throw away</button></li>`).join('')}</ol><p class="cpr-line"><button type="button" class="btn small" data-do="copy">Copy all</button><button type="button" class="btn small" data-do="clear">Clear</button></p>` : '<p class="hint">What the dice say is written down here, on this device only.</p>'}</aside>`;

export async function view(parts, params, site) {
  const at = location.hash; await sheet('solo.css'); if (location.hash !== at) return; const on = TABS.some(([k]) => k === parts[2]) ? parts[2] || '' : ''; S = read(); st = { make: { k: '', steps: [] }, got: {}, ans: {} };
  const body = () => (on === 'make' ? make() : on === 'lists' ? listsHtml() : oracle());
  const root = page(site, { title: 'Solo play', back: ['solo-play-mixing-and-matching', 'bg-city'], color: 'cyan', cls: 'cpr-solo', lede: `No GM tonight? Then the dice are. ${rule('solo-play-what-is-it', 'What solo play is')}`, body: `<nav class="cpr-tabs" aria-label="Solo play">${TABS.map(([k, w]) => `<a href="#/cpr/solo${k ? `/${k}` : ''}"${k === on ? ' aria-current="page"' : ''}>${w}</a>`).join('')}</nav><div class="so-page"><div class="so-main">${body()}</div><div class="so-side">${logHtml()}</div></div>` });
  const $ = s => root.querySelector(s), draw = (focus = '') => { $('.so-main').innerHTML = body(); if (focus) $(focus)?.focus(); }, side = () => { $('.so-side').innerHTML = logHtml(); }, tell = (t, w) => { note(t, w); side(); }, got = (k, html) => { st.ans[k] = html; $(`[data-got=${k}]`).innerHTML = html; };
  const roll = id => { const t = T(id), r = t.dice ? rollRow(t) : null; return r?.row ? { id, roll: r.roll, row: r.row } : null; }, words = s => said(s.row).map(plain).join('. ');
  root.addEventListener('input', e => { if (e.target.name !== 'find') return; const q = e.target.value.trim().toLowerCase(); for (const li of root.querySelectorAll('.so-lists li')) li.hidden = !!q && !li.querySelector('a').textContent.toLowerCase().includes(q); for (const s of root.querySelectorAll('.so-group')) s.hidden = !s.querySelector('li:not([hidden])'); });
  root.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.matches('[name=q], [name=clock], [name=dice]')) return; e.preventDefault(); $(e.target.name === 'q' ? '[data-do=closed]' : '[data-do=clock]').click(); });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, m = st.make;
    if (d.make) { const first = roll(MAKE.find(x => x[0] === d.make)[2]); st.make = { k: d.make, steps: first ? [first] : [] }; draw('[data-next]'); }
    else if (d.next) { const s = roll(d.next); if (s) { m.steps.push(s); draw('[data-next], [data-do=keep]'); } else location.hash = `#/cpr/look/tables/${encodeURIComponent(d.next)}`; }
    else if (d.again !== undefined) { const i = Number(d.again), s = roll(m.steps[i].id); if (s) { m.steps = [...m.steps.slice(0, i), s]; draw('[data-next], [data-do=keep]'); } }
    else if (d.list) { const t = T(d.list), s = roll(d.list); if (!s) return; st.got[t.id] = `<b>${esc(s.roll)}</b> ${said(s.row).map(inline).join('. ')}`; b.closest('li').querySelector('p').innerHTML = st.got[t.id]; tell(nameOf(t), words(s)); }
    else if (d.drop !== undefined) { S.log.splice(Number(d.drop), 1); write(S); side(); }
    else ({
      closed() { const t = T('solo-closed-question-oracle') || T('solo-list-closed-question-oracle'), i = Number($('[name=closed]:checked').value), r = rollAcross(t, i), q = $('[name=q]').value.trim(), why = T('solo-closed-question-outcomes')?.rows.find(x => x[0] === r.words)?.[1] || ''; got('closed', `<p class="so-answer">${esc(r.words)}</p><p><b>${r.roll}</b> on ${esc(plain(t.rows[i][0]))}. ${inline(why)}</p>`); tell(q || 'A question', `${r.words} (${r.roll}, ${plain(t.rows[i][0])})`); },
      morale() { const t = T('solo-morale') || T('solo-list-morale'), i = Number($('[name=morale]:checked').value), r = rollAcross(t, i); got('morale', `<p class="so-answer">${esc(r.words)}</p><p>Rolled <b>${r.roll}</b>.</p>`); tell('Do they fight on?', `${r.words} (${r.roll})`); },
      open() { const l = ['verbs', 'nouns', 'adjectives'].map(x => T(`solo-list-${x}`)).filter(Boolean).map(t => ({ t, s: roll(t.id) })).filter(x => x.s); got('open', `<ul class="so-words">${l.map(({ t, s }) => `<li><b>${said(s.row).map(inline).join(' ')}</b><small>${esc(t.cols[1])}, ${s.roll}</small></li>`).join('')}</ul>`); tell('An open question', l.map(x => words(x.s)).join(', ')); },
      clock() { const n = Math.max(1, Math.min(12, Math.round(Number($('[name=dice]').value)) || 4)); S.clock = { name: $('[name=clock]').value.trim(), left: n, rolls: null }; write(S); draw('[data-do=tick]'); },
      tick() { const r = tick(S.clock.left); S.clock = { ...S.clock, left: r.left, rolls: r.rolls }; write(S); if (!r.left) tell(S.clock.name || 'A clock', 'It happens now.'); draw(r.left ? '[data-do=tick]' : '[data-do=noclock]'); },
      noclock() { S.clock = null; write(S); draw('[name=clock]'); },
      all() { for (let i = 0; i < 20; i++) { const id = following(m)[0]; if (!id || m.steps.some(s => s.id === id)) break; const s = roll(id); if (!s) break; m.steps.push(s); } draw('[data-do=keep]'); },
      keep() { tell(MAKE.find(x => x[0] === m.k)[1], m.steps.map(words).join(' / ')); },
      copy() { navigator.clipboard?.writeText(S.log.map(x => `${x.title}: ${x.words}`).reverse().join('\n')).then(() => { b.textContent = 'Copied'; }, () => { b.textContent = 'This browser doesn’t allow it'; }); },
      clear() { if (d.sure) { S.log = []; write(S); side(); } else { d.sure = '1'; b.textContent = 'Really clear them all?'; } },
    })[d.do]?.();
  });
}
