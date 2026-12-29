// STARTER: a character builder. Copy to docs/worlds/<id>/builder.js and write your own STEPS. Imports nothing, holds no game's rules.
// What it's modelled on, and when to take another kind of builder: systems/characters.md.
//
// A character keeps decisions only: { v, name, made, picks: { <choice key>: [option ids] } }. Everything else is worked out from them.
// A step:   { id, name, choices: ch => [choice] }
// A choice: { key, label, n: 1, options: [{ id, name, note, off, good, page }], optional, clears: [other keys] }
//   off: why it can't be taken now (shown to the player). good: a sensible first pick. page: where it is in the owner's own book.
// Never rename a choice's key: it's in saved characters.

const list = x => (Array.isArray(x) ? x.filter(v => typeof v === 'string') : []);
/** A whole character out of anything: a new one, a saved one, an imported file. Use it on everything that comes in. */
export function fresh(x) {
  const p = x && typeof x.picks === 'object' && x.picks ? x.picks : {};
  return { ...(x && typeof x === 'object' ? x : {}), v: 1, name: String(x?.name || '').slice(0, 60), made: x?.made === true, picks: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, list(v)])) };
}
/** Every choice of every step as it stands, with what's picked. A pick that no longer fits doesn't count but isn't thrown away: if it fits again, it's back. */
export function resolve(steps, ch) {
  return steps.map(s => ({ id: s.id, name: s.name, choices: s.choices(ch).map(c => {
    const n = c.n ?? 1, open = new Set(c.options.filter(o => !o.off).map(o => o.id)), picked = [...new Set(list(ch.picks[c.key]))].filter(id => open.has(id)).slice(0, n), can = Math.min(n, open.size);
    return { ...c, n, picked, missing: c.optional ? 0 : Math.max(0, can - picked.length) };
  }) }));
}
/** What's picked and counts, for your sums: { key: [ids] }. */
export const picked = (steps, ch) => Object.fromEntries(resolve(steps, ch).flatMap(s => s.choices.map(c => [c.key, c.picked])));
/** What's still to do, one message per open choice. The tabs, the Finish button and the list of characters all use this one. */
export const problems = (steps, ch) => resolve(steps, ch).flatMap(s => s.choices.filter(c => c.missing).map(c => ({ step: s.id, key: c.key, msg: `${c.label}: choose ${c.missing}${c.picked.length ? ' more' : ''}` })));
/** Pick or unpick an option. A choice of one changes over; a full choice of several stays as it is. Clears only what the choice says hangs on it. Returns a new character. */
export function pick(steps, ch, key, id) {
  const c = resolve(steps, ch).flatMap(s => s.choices).find(x => x.key === key); if (!c || !c.options.some(o => o.id === id && !o.off)) return ch;
  const had = c.picked.includes(id); if (!had && c.n > 1 && c.picked.length >= c.n) return ch;
  const now = had ? c.picked.filter(x => x !== id) : c.n === 1 ? [id] : [...c.picked, id], picks = { ...ch.picks, [key]: now };
  for (const k of c.clears || []) delete picks[k];
  return { ...ch, picks };
}
/** Fills in what's open, never changing a pick already made. want: { key: [ids] } to prefer, which is also how a ready-made character is written. die: n => 1..n. only: one step. */
export function autofill(steps, ch, { want = {}, die = n => 1 + Math.floor(Math.random() * n), only } = {}) {
  let at = ch;
  for (let guard = 0; guard < 200; guard++) {        // one pick can open or close another, so look again after each
    const c = resolve(steps, at).filter(s => !only || s.id === only).flatMap(s => s.choices).find(x => x.missing); if (!c) break;
    const left = c.options.filter(o => !o.off && !c.picked.includes(o.id)), liked = left.filter(o => want[c.key]?.includes(o.id)), good = left.filter(o => o.good), from = liked.length ? liked : good.length ? good : left;
    at = { ...at, picks: { ...at.picks, [c.key]: [...c.picked, from[die(from.length) - 1].id] } };
  }
  return at;
}
/** Marks it as finished, or says what's missing. Save the draft from the first change on; `made` is what tells a draft from a character. */
export const finish = (steps, ch) => { const todo = problems(steps, ch); if (!ch.name.trim()) todo.push({ step: 'name', key: 'name', msg: 'Give it a name' }); return todo.length ? { ch, todo } : { ch: { ...ch, made: true }, todo }; };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/** The builder's page: tabs, then one step. css: your two letters. Buttons carry data-step and data-pick="<key>|<id>"; put focus back by hand after drawing again. */
export function html(steps, ch, stepId, css = 'xx') {
  const all = resolve(steps, ch), s = all.find(x => x.id === stepId) || all[0], left = x => x.choices.reduce((n, c) => n + c.missing, 0);
  const tabs = all.map(x => `<button type="button" data-step="${esc(x.id)}"${x === s ? ' aria-current="step"' : ''}>${esc(x.name)} <small>${left(x) ? `${left(x)} to do` : '✓'}</small></button>`).join('');
  const card = (c, o) => `<button type="button" class="${css}-opt" data-pick="${esc(c.key)}|${esc(o.id)}" aria-pressed="${c.picked.includes(o.id)}"${o.off ? ' disabled' : ''}><b>${esc(o.name)}</b>${o.page ? ` <small>p. ${esc(o.page)}</small>` : ''}${o.note ? `<span>${esc(o.note)}</span>` : ''}${o.off ? `<em>${esc(o.off)}</em>` : ''}</button>`;
  return `<nav class="${css}-steps">${tabs}</nav>${s.choices.map(c => `<fieldset class="${css}-choice"><legend>${esc(c.label)} <small>${c.picked.length} of ${c.n}</small></legend>${c.options.map(o => card(c, o)).join('')}</fieldset>`).join('') || '<p>Nothing to choose here.</p>'}`;
}
