// What a party keeps together in one campaign: their journal board, bookmarked places, the calendar, and what's needed tonight. Works for every World Book.
// Everything is an item of kind 'a': { g: the game, t: one of T, v: the campaign ('main' is the first D&D one), sh: 'crew' | 'none', ... }.
// THE RULE: an item can only be changed by whoever made it (the server sees to that). So what everybody may change, such as where a bubble lies, is kept by each
// person for themselves with the moment they did it, and the newest one counts.
// Who gets it: in D&D see 'all' with d.camp, because a player isn't told who else is in a campaign; the server keeps it inside that campaign (MIDDLE in savedrules.js). In every other book a list of the people. What's private has see 'none' and never leaves its maker's computer and the server.
import { cloud } from '../shared/cloud.js';
import { book, newId } from '../shared/saved.js';
import { tidy } from '../shared/savedrules.js';
import { runners } from '../maps/keep.js';

export const T = { thing: 'tg-thing', word: 'tg-word', string: 'tg-string', hand: 'tg-hand', mark: 'tg-mark', days: 'tg-days', event: 'tg-event', next: 'tg-next', coming: 'tg-coming', night: 'tg-night', step: 'tg-step', uses: 'tg-uses' };
const num = v => Number.isInteger(v) && v >= 0;
/** The numbers of everybody in a campaign, the site's DM (0) always with them. */
export function peopleOf(game, camp, b = book, w = cloud.who()) {
  const run = runners(game, camp, b); let who;
  if (game === 'dnd') {
    if (camp) who = b.get(camp)?.d.who || []; else { const k = b.all('k').find(i => i.owner === 0), some = k && tidy('k', k.d).who; who = some || [...(w?.players || []), ...(w?.mates || [])].map(p => p.id).concat(b.me()); }
  } else { const c = b.get(camp); if (c?.kind !== 'a' || c.d.g !== game) return []; who = c.d.who || []; }
  return [...new Set([0, ...run, ...who])].filter(num).sort((x, y) => x - y);
}
const same = (a, b) => JSON.stringify(Array.isArray(a) ? [...a].sort((x, y) => x - y) : a) === JSON.stringify(Array.isArray(b) ? [...b].sort((x, y) => x - y) : b);

/** Everything about one campaign's party, for whoever looks. */
export function team(game, camp, b = book) {
  const v = camp || 'main', me = b.me(), people = () => peopleOf(game, camp, b), run = () => runners(game, camp, b), dnd = game === 'dnd', seen = only => { if (only) return 'none'; if (dnd) return 'all'; const l = people().filter(n => n !== me); return l.length ? l : 'none'; }, ours = (i, t) => i.d?.g === game && i.d.v === v && (!t || i.d.t === t);
  return {
    game, camp, v, me, b, people, runs: run().includes(me), runner: run()[0] ?? 0,
    /** Things of one kind, oldest first. Only from people who are in this campaign (in D&D the server saw to that). */
    all(t) { const in_ = new Set(people()); return b.all('a').filter(i => ours(i, t) && (dnd || in_.has(i.owner) || i.owner === me)).sort((x, y) => (x.d.made || 0) - (y.d.made || 0) || (x.id < y.id ? -1 : 1)); },
    /** What only the person who runs the campaign may say for everybody: the date in the story, the next evening. */
    theirs(t) { const r = run(); return this.all(t).filter(i => i.d.run === true && (dnd || r.includes(i.owner))).sort((x, y) => (y.d.when || 0) - (x.d.when || 0))[0] || null; },
    mine(t) { return this.all(t).find(i => i.owner === me) || null; },
    may: i => b.mine(i),
    put(t, d, { id = newId(), only = false, undo = true } = {}) { const was = b.get(id); b.put({ id, kind: 'a', up: '~', see: seen(only), d: { ...(was?.d || { made: Date.now() }), ...d, g: game, t, v, ...(dnd ? { camp: v } : {}), ...(run().includes(me) ? { run: true } : {}), sh: only ? 'none' : 'crew' } }, { undo }); return id; },
    drop(ids, undo = true) { const l = [ids].flat().filter(id => b.get(id) && b.mine(b.get(id))); if (l.length) b.remove(l, { undo }); return l.length; },
    /** Somebody joined or left: my own things go to everybody who's in it now, and to nobody else. */
    settle() {
      const l = b.all('a').filter(i => ours(i) && b.mine(i) && String(i.d.t).startsWith('tg-')).flatMap(i => { const see = seen(i.d.sh !== 'crew'); return same(see, i.see) ? [] : [{ id: i.id, see, d: {} }]; });
      if (l.length) b.put(l, { undo: false }); return l.length;
    },
    name(n) { const w = cloud.who(); return n === me ? w?.me?.name || 'You' : [...(w?.players || []), ...(w?.mates || [])].find(p => p.id === n)?.name || b.names?.[n] || (n === 0 ? 'The DM' : 'Somebody'); },
  };
}

// ------------------------------------------------------------------ what everybody may change
/** The newest say of anybody about each thing: { id: [value, when] }. what: 'pos' where it lies, 'done' whether it's settled. */
export function latest(hands, what) {
  const out = {}; for (const h of hands) for (const [id, x] of Object.entries(h.d[what] || {})) if (Array.isArray(x) && Number.isFinite(x.at(-1)) && !(out[id]?.at(-1) >= x.at(-1))) out[id] = x; return out;
}
/** Says it for myself. Ids of things that are gone fall out, so it never grows for ever. */
export function hand(team, what, set, there, now = Date.now()) {
  const was = team.mine(T.hand), keep = {}; for (const [id, x] of Object.entries(was?.d[what] || {})) if (there.has(id)) keep[id] = x;
  const newest = Math.max(now, ...Object.values(latest(team.all(T.hand), what)).map(x => x.at(-1) + 1).filter(x => x < now + 60000)); for (const [id, x] of Object.entries(set)) keep[id] = [...[x].flat(), newest];
  return team.put(T.hand, { [what]: keep }, { id: was?.id, undo: false });
}
