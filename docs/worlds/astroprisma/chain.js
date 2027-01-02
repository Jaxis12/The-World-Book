// The exploration chain: one roll leads to the next ("then roll on…"), as the tables' rows say. Used by the tables page and the voyages.
import { AP, get, md, cost, long, longCell } from './data.js';
import { onTable } from './dice.js';
import { cardFor, cardHtml } from './art.js';
import { esc } from '../../js/shared/text.js';
import { rowView } from './ref.js';

/** Whose Favor picks a faction's encounter table: favorOf(faction) → the Favor that counts, or null (no voyage open: the neutral list, as the row says). */
let favorOf = () => null;
/** The voyage page says whose Favor counts (book p.95: Favor 0 or higher, that faction's Neutral Encounters; -1 or lower, its Hostile Encounters). */
export function chainFavor(fn) { favorOf = typeof fn === 'function' ? fn : () => null; }
/** A faction's Neutral Encounters becomes its Hostile Encounters when the Favor with it is -1 or lower. */
export function factionTable(next) {
  const m = /^(.+)-neutral$/.exec(next || ''), t = m && get('tables', next), hostile = m && get('tables', `${m[1]}-hostile`); if (!t || !hostile || !t.faction) return next;
  const fav = Number(favorOf(t.faction)); return Number.isFinite(fav) && favorOf(t.faction) !== null && fav <= -1 ? hostile.id : next;
}
/** Rolls a table and whatever its row says to roll next: [{ table, n, at, row, moved }], at most 12 steps. had(tableId) → row indexes already had. */
export function rollChain(id, had = () => [], deep = 0, out = [], opt = 0) {
  const t = get('tables', id); if (!t || !t.rows?.length || out.length >= 12 || deep > 5) return out;
  const r = onTable(t, had(id), undefined, opt); out.push({ table: t.id, n: r.n, at: r.at, moved: r.moved, dice: r.roll.text });
  const level = ['easy', 'medium', 'hard'].indexOf(String(r.row?.name || '').trim().toLowerCase());      // a fight's difficulty picks the loot's dice
  for (const next of r.row?.then || []) rollChain(factionTable(next), had, deep + 1, out, Math.max(0, level));
  return out;
}
/** One row as words: its name, text, and what it gives, costs or starts. */
export function rowHtml(t, row, { links = true } = {}) {
  if (!row) return '<p class="hint">Nothing on the table for that roll.</p>';
  const name = (list, id, at) => { const x = get(list, id); return links ? `<a href="${at}${id}">${esc(x?.name || id)}</a>` : esc(x?.name || id); };
  const bits = [
    row.cells?.length ? `<dl class="ap-cells">${row.cells.map((c, i) => `<dt>${esc(t.cols?.[i] || '')}</dt><dd>${md(longCell(row, i))}</dd>`).join('')}</dl>` : '',
    row.text && !(row.full && row.cells?.length) ? md(long(row)) : '',
    row.fight?.length ? `<p class="ap-do fight">Fight: ${row.fight.map(id => (get('enemies', id) ? name('enemies', id, '#/ap/e/') : name('ships', id, '#/ap/s/'))).join(', ')}</p>` : '',
    row.gear?.length ? `<p class="ap-do gear">Gain: ${row.gear.map(id => name('gear', id, '#/ap/gear/')).join(', ')}</p>` : '',
    row.gain && cost(row.gain) ? `<p class="ap-do gain">Gain: ${esc(cost(row.gain))}</p>` : '',
    row.costs && cost(row.costs) ? `<p class="ap-do lose">Costs: ${esc(cost(row.costs))}</p>` : '',
    row.favor && Object.keys(row.favor).length ? `<p class="ap-do favor">Favor: ${Object.entries(row.favor).map(([f, v]) => `${esc(get('factions', f)?.name || f)} ${v > 0 ? '+' : ''}${esc(String(v))}`).join(', ')}</p>` : '',
    row.then?.length ? `<p class="ap-do then">Then roll: ${row.then.map(id => name('tables', id, '#/ap/tables/')).join(', ')}</p>` : '',
  ];
  return `${row.name ? `<h4>${esc(row.name)}</h4>` : ''}${bits.join('')}`;
}
/** The fan card for a rolled row (its own, or the one piece of gear it gives), as HTML. */
export const rowCard = (t, row) => cardHtml(row && (cardFor({ table: t.id, roll: String(row.roll) }) || (row.gear?.length === 1 ? cardFor({ gear: row.gear[0] }) : null)));
/** A rolled chain as HTML. */
export const chainHtml = steps => steps.map(s => { const t = get('tables', s.table), row = t.rows[s.at]; return `<div class="ap-step">${rowCard(t, row)}<p class="ap-rolled"><b>${esc(t.name)}</b> <span>${esc(s.dice)}${s.moved ? ' (already had: next new result)' : ''}</span></p>${rowView(t, row)}</div>`; }).join('');
export { AP };
