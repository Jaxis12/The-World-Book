// Playing alone, by Mech Rider: the sums and rolls behind solo.js. No pages and no saving, so a test can check it.
// Every table comes from the books (LN.tables); only how to roll stands here.
import { check, inSpan, plain, rollOn } from './data.js';

/** The three answers. No trigger ever counts on a question, only Accuracy and Difficulty. 9 or less is the first one, also below 1 (house rule). */
export const ANSWERS = ['Unfortunately', 'Fortunately', 'Exceptional'];
export const answerOf = total => (total >= 20 ? 2 : total >= 10 ? 1 : 0);
export function question({ accuracy = 0, difficulty = 0, rnd = Math.random } = {}) { const r = check({ accuracy, difficulty, rnd }), step = answerOf(r.total); return { ...r, step, answer: ANSWERS[step] }; }
/** "13 on the d20, +4 from Accuracy: 17" */
export const rollWords = r => `${r.die} on the d20${r.net ? `, ${r.top > 0 ? '+' : '−'}${Math.abs(r.top)} from ${r.net > 0 ? 'Accuracy' : 'Difficulty'}${r.extra.length > 1 ? ` (the highest of ${r.extra.join(', ')})` : ''}: ${r.total}` : ''}`;

/** A table whose columns are rolled too: the first die picks the column, the second the row. */
export function prompt(table, rnd = Math.random) { const first = 1 + Math.floor(rnd() * 20), second = 1 + Math.floor(rnd() * 20), c = (table?.cols || []).findIndex((x, i) => i && inSpan(x, first)), i = (table?.rows || []).findIndex(r => inSpan(r[0], second)); return { rolls: [first, second], col: c, i, word: plain(table?.rows?.[i]?.[c] || '') }; }

/** "+3 Difficulty" in a table: { accuracy, difficulty } */
export function dice(cell) { const m = String(cell || '').match(/\+?(\d+)\s*(Accuracy|Difficulty)/i), n = Number(m?.[1]) || 0, acc = /acc/i.test(m?.[2] || ''); return { accuracy: acc ? n : 0, difficulty: acc ? 0 : n }; }
/** What an enemy pilot's number does to a question: its row of the table, for an aggressive or a defensive action. */
export function pilotDice(table, roll, defensive = false) { const r = table?.rows?.find(x => inSpan(x[0], roll)); return dice(r?.[defensive ? 2 : 1]); }

// ------------------------------------------------------------------ mixing hooks, sentence by sentence
/** The sentences of a hook, as our text has them. */
export const sentences = text => String(text || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?…]["”’']?)\s+(?=(?:["“‘]|\[\[[a-z]+:[^\]|]+\|)?[A-Z0-9])/).filter(Boolean);
/** The hooks of a table; its `sentences` (in the pack) says how many the printed book has where our text breaks them differently: [{ no, name, text, lines, printed, same }] */
export const hooks = table => (table?.rows || []).map((r, i) => { const no = Number(r[0]) || i + 1, lines = sentences(r[2]), printed = table.sentences?.[no] || lines.length; return { no, name: plain(r[1]), text: r[2] || '', lines, printed, same: printed === lines.length }; });
/** Which sentence of which hook, from the one that was rolled: the first of that one, the second of the next, on past the last hook to the first, until a hook ends.
    line: the sentence, when both texts break alike. Without it the hook has to be read whole and the sentence picked by hand. short: it had too few, so its last one ends it. */
export function mix(list, start) {
  const out = []; for (let k = 1; k <= list.length; k++) { const h = list[(start + k - 1) % list.length], n = Math.min(k, h.printed), end = k >= h.printed; out.push({ hook: h, k: n, short: k > h.printed, end, line: h.same ? h.lines[n - 1] : null }); if (end) break; } return out;
}
export const rollMix = (table, rnd = Math.random) => { const r = rollOn(table, rnd); return r && r.i >= 0 ? { roll: r.roll, start: r.i } : null; };

// ------------------------------------------------------------------ the diary, newest last
export const freshDiary = d => ({ camp: typeof d?.camp === 'string' ? d.camp : '', list: (Array.isArray(d?.list) ? d.list : []).filter(e => e?.id && e.title).slice(-400), pilots: (Array.isArray(d?.pilots) ? d.pilots : []).filter(p => p?.id) });
export const write = (d, e) => ({ ...d, list: [...d.list, e].slice(-400) });
/** Takes the newest line back: { d, gone } */
export const undo = d => ({ d: { ...d, list: d.list.slice(0, -1) }, gone: d.list.at(-1) || null });
