// STARTER: a quest line that shows the next place by itself. Copy to docs/worlds/<id>/quests.js. Imports nothing.
// How it's used, and why it runs on the game master's page only: systems/story.md, "Revealing the story, by hand and along a quest line".
//
// A line: { id, name, steps: [{ id, name, asks: ['Old Mira'], shows: ['mill'], next: ['s2'], hold: false, given: false, done: false }] }
//   asks: who or what somebody is sent to find, as it would be said out loud. shows: ids of the places that appear when the step is given.
//   next: the steps it leads to. hold: true = never by itself, only when the game master presses it (a twist, an ambush).
// The whole line is the game master's secret (see: 'none'). Players only ever get the places, once they're shown.

const text = v => (typeof v === 'string' ? v : ''), list = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string' && x) : []);
const steps = line => (Array.isArray(line?.steps) ? line.steps.filter(s => s && typeof s === 'object') : []);
const change = (line, id, more) => ({ ...line, steps: steps(line).map(s => (s.id === id ? { ...s, ...more } : s)) });
const shown = line => new Set(steps(line).filter(s => s.given).flatMap(s => list(s.shows)));
/** What two states of a line differ in: { line, show, hide }, places to show to the players and to hide again. */
const result = (was, line) => { const a = shown(was), b = shown(line); return { line, show: [...b].filter(x => !a.has(x)), hide: [...a].filter(x => !b.has(x)) }; };

/** The steps that may come next: not given yet, and either nothing leads to them or a step that was given does. */
export function ready(line) {
  const all = steps(line), led = new Set(all.flatMap(s => list(s.next))), open = new Set(all.filter(s => s.given).flatMap(s => list(s.next)));
  return all.filter(s => !s.given && (open.has(s.id) || !led.has(s.id)));
}
/** Somebody is asked to find it: the step is given and its places appear. The game master may give any step, also one that's held or further on. */
export const give = (line, id) => result(line, change(line, id, { given: true }));
/** The step is finished: what it leads to is given too, except what's held. */
export function finish(line, id) {
  const s = steps(line).find(x => x.id === id); if (!s) return result(line, line);
  let to = change(line, id, { given: true, done: true }); for (const n of steps(line)) if (list(s.next).includes(n.id) && !n.hold) to = change(to, n.id, { given: true });
  return result(line, to);
}
/** Pressed by mistake: the step is open again as if never given. A place that another given step shows stays. */
export const takeBack = (line, id) => result(line, change(line, id, { given: false, done: false }));

const plain = s => ` ${text(s).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
/** Something said or written in the campaign ("Can you go and find Old Mira?"). Gives the steps it asks for, but only ones that are ready and not held: a player who
    guesses a name from further on gets nothing. Whole words only. */
export function heard(line, said) {
  const t = plain(said), hit = ready(line).filter(s => !s.hold && list(s.asks).some(a => plain(a).trim().length > 2 && t.includes(plain(a))));
  let to = line; for (const s of hit) to = change(to, s.id, { given: true }); return result(line, to);
}
