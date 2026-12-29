// Rolling on a table: one roll for the row, a roll for every column (perColumn), a column more than once (times), a die for the column and one
// for the row (columnDice), the lowest of several dice, or a card from the deck (draw). roll() is plain arithmetic; roller() is what's on the page.
import { esc } from '../../js/shared/text.js';
import { grid, inline, inSpan, plain, rollDice } from './data.js';

const FACES = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King', 'Ace'], SUITS = ['spades', 'hearts', 'diamonds', 'clubs'], one = (l, rnd) => l[Math.floor(rnd() * l.length)];
export const isLowest = t => /lowest/i.test(t?.cols?.[0] || '');
export const canRoll = t => !!(t?.rows?.length && (t.dice || t.draw));
/** Is this card in "2-5", "Jack, Queen, King" or "Ace"? */
export const inCards = (cell, card) => String(cell).split(/,\s*/).some(c => c === card || (/^\d+$/.test(card) && inSpan(c, +card)));
const row = (t, n) => t.rows.findIndex(r => inSpan(r[0], n));
/** { said: how it fell, hits: [[row, column]] (no column: the whole row), words: [[heading, text]], card }. dice: how many, for a lowest-die table; gone: cards already drawn. */
export function roll(t, { rnd = Math.random, dice = 1, gone = [] } = {}) {
  if (!canRoll(t)) return null; const cols = t.cols || [], hits = [], words = [], fell = [], tell = (i, c) => { hits.push([i, c]); words.push([cols[c] || '', t.rows[i]?.[c] ?? '']); };
  if (!t.dice) {
    const suits = SUITS.includes(t.draw) ? [t.draw] : t.draw === 'one suit' ? [''] : SUITS, left = suits.flatMap(s => FACES.map(f => [f, s])).filter(c => !gone.includes(c.join(' ').trim())); if (!left.length) return { said: 'All its cards are drawn.', hits, words, card: null };
    const [f, s] = one(left, rnd), i = t.rows.findIndex(r => inCards(r[0], f)); if (i >= 0) { hits.push([i]); t.rows[i].slice(1).forEach((c, k) => words.push([cols[k + 1] || '', c])); }
    return { said: `${/^(8)$/.test(f) ? 'An' : f === 'Ace' ? 'An' : 'A'} ${/^\d/.test(f) ? f : f.toLowerCase()}${s ? ` of ${s}` : ''}`, hits, words, card: `${f} ${s}`.trim() };
  }
  if (isLowest(t)) {
    const r = Array.from({ length: Math.max(1, dice) }, () => rollDice(t.dice, rnd).total), low = Math.min(...r), many = r.filter(n => n === 1).length > 1 ? t.rows.findIndex(x => /multiple/i.test(x[0])) : -1, i = many >= 0 ? many : row(t, low);
    hits.push([i]); t.rows[i]?.slice(1).forEach((c, k) => words.push([cols[k + 1] || '', c])); return { said: r.length > 1 ? `${r.join(', ')}. ${many >= 0 ? 'More than one 1' : `The lowest is ${low}`}` : `${low}`, hits, words };
  }
  if (t.columnDice) { const a = rollDice(t.columnDice, rnd).total, b = rollDice(t.dice, rnd).total, c = cols.findIndex((h, k) => k && inSpan(h, a)), i = row(t, b); if (i >= 0 && c > 0) { hits.push([i, c]); words.push(['', t.rows[i][c]]); } return { said: `${a} for the column, ${b} for the row`, hits, words }; }
  if (t.perColumn || t.times) {
    const once = !t.perColumn && rollDice(t.dice, rnd).total, anew = /repeat/i.test(t.note || '');
    for (let c = 1; c < cols.length; c++) { const n = t.times?.[cols[c]] || 1, seen = new Set(); for (let k = 0; k < n; k++) { let r = n === 1 && once ? once : rollDice(t.dice, rnd).total, i = row(t, r); for (let g = 0; anew && seen.has(i) && g < 200; g++) { r = rollDice(t.dice, rnd).total; i = row(t, r); } if (anew && seen.has(i)) { i = t.rows.findIndex((_, q) => !seen.has(q)); r = t.rows[i]?.[0]; } seen.add(i); fell.push(r); if (i >= 0) tell(i, c); } }
    return { said: fell.join(', '), hits, words };
  }
  const n = rollDice(t.dice, rnd).total, i = row(t, n); hits.push([i]); t.rows[i]?.slice(1).forEach((c, k) => words.push([cols[k + 1] || '', c])); return { said: String(n), hits, words };
}

/** The table with its button, as html. wire() brings it to life. */
export const roller = t => `${canRoll(t) ? `<div class="ref-roll"><div class="ln-tools"><button type="button" class="btn primary" data-roll>${t.dice ? `Roll ${esc(t.columnDice ? `${t.columnDice} and ${t.dice}` : t.dice)}` : `Draw a card${SUITS.includes(t.draw) ? ` of ${t.draw}` : `, ${esc(t.draw)}`}`}</button>${isLowest(t) ? `<label>Dice <select data-dice>${[1, 2, 3, 4].map(n => `<option>${n}</option>`).join('')}</select></label>` : ''}${t.draw ? '<button type="button" class="btn" data-shuffle hidden>Shuffle the cards back in</button>' : ''}</div><div class="ref-fell" role="status" aria-live="polite"></div><p class="ref-before" hidden></p></div>` : ''}${grid(t.cols, t.rows)}`;
export function wire(root, t) {
  const b = root.querySelector('[data-roll]'); if (!b) return; const out = root.querySelector('.ref-fell'), was = root.querySelector('.ref-before'), back = root.querySelector('[data-shuffle]'), trs = [...root.querySelectorAll('.ln-tab tbody tr')]; let gone = [], before = [], last = ''; const first = b.textContent;
  const clear = () => { for (const r of trs) { r.classList.remove('hit'); for (const c of r.cells) c.classList.remove('hit'); } };
  b.onclick = () => {
    const r = roll(t, { dice: +(root.querySelector('[data-dice]')?.value || 1), gone }); if (last) { before = [last, ...before].slice(0, 6); was.hidden = false; was.textContent = `Before: ${before.join('; ')}`; }
    if (r.card) gone.push(r.card); if (back) back.hidden = !gone.length; if (r.card === null) b.disabled = true; clear();
    for (const [i, c] of r.hits) if (c === undefined) trs[i]?.classList.add('hit'); else trs[i]?.cells[c]?.classList.add('hit');
    const many = r.words.length > 1; out.innerHTML = `<p>${esc(r.said)}</p>${r.words.map(([h, w]) => (w ? `<div>${many && h ? `<small>${esc(h)}</small>` : ''}${plain(w).length > 70 ? `<span>${inline(w)}</span>` : `<strong>${inline(w)}</strong>`}</div>` : '')).join('')}`; last = r.words.length ? plain(r.words.map(w => w[1]).filter(Boolean)[0] && r.words.slice(0, t.perColumn || t.times ? 9 : 1).map(w => w[1]).join(', ')) : '';
    b.textContent = t.dice ? 'Roll again' : 'Draw another card';
  };
  if (back) back.onclick = () => { gone = []; last = ''; before = []; was.hidden = true; out.innerHTML = ''; clear(); back.hidden = true; b.disabled = false; b.textContent = first; b.focus(); };
}
