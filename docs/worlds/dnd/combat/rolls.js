// Roll tables in a bubble (DM only): the tables of the book that belong to this place, and any the DM adds. Rolling marks the row;
// when the row calls up creatures ("2d4 kobolds", "1 owlbear"), one button makes it a fight in a new bubble inside this one.
import { esc } from '../../../js/shared/text.js';
import { icon, ask, say } from '../../../js/shared/ui.js';
import { md } from '../characters/builder.js';
import { rollTable } from '../rules/look.js';
import { pageLink } from '../../../js/shared/bookpdf.js';
import { newId } from '../../../js/shared/saved.js';
import { spot } from '../../../js/shared/savedrules.js';
import { dmTables } from '../../../js/story/dm.js';

import { count, creaturesIn } from './rollparse.js';
export { count, creaturesIn };
const plain = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** The tables for this bubble: the ones the DM added, then the book's tables for a place of this name in this campaign's book. */
export function tablesFor(b, book) {
  const all = dmTables(), by = new Map(all.map(t => [plain(t.n), t])), had = (b.d.tables || []).map(n => by.get(plain(n))).filter(Boolean), name = plain(b.d.name);
  const here = !book || name.length < 4 || b.d.type !== 'place' ? [] : all.filter(t => (plain(t.book) === plain(book) || plain(t.book).includes(plain(book))) && (t.places || []).some(p => ` ${plain(p.split(': ').slice(1).join(' '))} `.includes(` ${name} `)));
  return [...new Set([...had, ...here])];
}
/** The box beside the board. */
export function rollsBox(S, b, book) {
  const list = tablesFor(b, book); if (!dmTables().length) return '';
  return `<section class="t-rolls"><h3>${icon('list')} Roll tables <button type="button" class="linklike" data-roll-add>Add one</button></h3>${list.length ? list.map((t, i) => `<div class="rt" data-rt="${esc(t.n)}"><p><b>${esc(t.n)}</b> <button type="button" class="btn small" data-roll="${i}">Roll ${esc(t.dice || 'd20')}</button> ${pageLink(t.book, t.page)}${(b.d.tables || []).some(n => plain(n) === plain(t.n)) ? ' <button type="button" class="linklike" data-roll-cut>Take it off</button>' : ''}</p><p class="rt-said" aria-live="polite"></p><details><summary>The table</summary><div class="rt-body">${md(t.d)}</div></details></div>`).join('') : '<p class="hint">None for this place yet. Add one of your roll tables to roll it here.</p>'}</section>`;
}
/** Clicks in the box. True if it was one. */
export async function rollsClick(S, b, book, e, again) {
  const t = e.target.closest('button'); if (!t || !t.closest('.t-rolls')) return false;
  if ('rollAdd' in t.dataset) {
    const names = dmTables().map(x => x.n).sort(), f = await ask('Add a roll table', `<label>Which table <input name="t" list="rt-all" required autofocus placeholder="Type a few letters"></label><datalist id="rt-all">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>`, { yes: 'Add it' });
    const n = f && String(f.get('t')).trim(), hit = n && names.find(x => plain(x) === plain(n)); if (!n) return true; if (!hit) { say('There’s no roll table of that name.'); return true; }
    S.put({ id: b.id, d: { tables: [...new Set([...(b.d.tables || []), hit])] } }); again(); return true;
  }
  const box = t.closest('.rt'), name = box?.dataset.rt;
  if ('rollCut' in t.dataset) { S.put({ id: b.id, d: { tables: (b.d.tables || []).filter(x => plain(x) !== plain(name)) } }); again(); return true; }
  if ('roll' in t.dataset) {
    const tab = tablesFor(b, book)[Number(t.dataset.roll)], r = rollTable(box.querySelector('.rt-body'), tab.dice), foes = r.row ? creaturesIn(r.row, S.DB) : [], said = box.querySelector('.rt-said');
    said.innerHTML = `<b>${r.n}</b>${r.row ? `: ${esc(r.row)}` : ': no row for that number'}${foes.length ? ` <button type="button" class="btn small primary" data-rfight>${icon('swords')} Make it a fight</button>` : ''}`;
    said.dataset.foes = JSON.stringify(foes); said.dataset.row = r.row; said.dataset.n = r.n; box.querySelector('details').open = true; return true;
  }
  if ('rfight' in t.dataset) {
    const said = t.closest('.rt-said'), foes = JSON.parse(said.dataset.foes || '[]'), sibs = (S.kids.get(b.id) || []).map(k => k.d), id = newId(), title = `${name}: ${foes.map(f => `${f.n} ${f.name}`).join(', ')}`.slice(0, 80);
    S.put({ id, kind: 'b', up: b.id, see: 'none', d: { type: 'event', name: title, secret: `Rolled ${said.dataset.n} on ${name}: ${said.dataset.row}`, fights: [{ name: title, note: said.dataset.row, foes: foes.map(f => ({ ref: f.ref, name: f.name, n: f.n })) }], ...spot(sibs, true) } });
    say(`The fight is ready in a new bubble inside ${b.d.name}. It’s hidden from players.`, 'Open it', () => { location.hash = S.href(id); }); return true;
  }
  return false;
}
