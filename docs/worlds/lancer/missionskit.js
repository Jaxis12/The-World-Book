// Missions, without a page: what a campaign's missions, beats and clocks are, and what a press does to them. missions.js draws them.
// Items (store.js): mission { name, state, order, node?, up?, brief, goal, stakes, ll?, series?, leveled[], outcome? }, beat { at, up: its mission, name, kind, order, state, text, fight?, clock? },
//   clock { name, size, full, at? }, word { at, step, who (a pilot's id), ref?, text }: what a player wrote down at a step of a mission.
// Shared items hold only what the crew may read. Everything else is in the secret: the book's words, which entry it came from (ref), the foes, and where a beat leads:
//   to: [{ id | ref, auto }]   auto: it appears by itself when this beat is done; otherwise the game master shows it. ref: a beat of a pack, found again by secretOf(x).ref
// A beat lies in its mission (up), so a hidden mission hides all its beats (store.js, settle).
import { book, newId } from '../../js/shared/saved.js';
import { LN, LINK, fleetThing, get, nameOf, pageTag, plain, rollOn } from './data.js';
import { act, campOf, change, crewOf, items, me, put, remove, secret, secretOf, settle } from './store.js';
import { diff, flip, fresh, patch } from './rules.js';

export const KINDS = ['Briefing', 'Beat', 'Combat', 'Choice', 'Downtime'];
const byOrder = (a, b) => (a.d.order ?? 0) - (b.d.order ?? 0) || (a.changed || 0) - (b.changed || 0);
export const seriesOf = camp => items('mission', camp.id).filter(m => m.d.series).sort(byOrder);
export const missionsOf = camp => items('mission', camp.id).filter(m => !m.d.series).sort(byOrder);
export const beatsOf = (camp, id) => items('beat', camp.id).filter(b => b.d.at === id).sort(byOrder);
export const clocksOf = (camp, at = '') => items('clock', camp.id).filter(c => (c.d.at || '') === at).sort(byOrder);
export const wordsOf = (camp, at, step) => items('word', camp.id).filter(w => w.d.at === at && w.d.step === step).sort((a, b) => (a.d.when || 0) - (b.d.when || 0));
/** Does the crew have it? Shown itself, and nothing it lies in is hidden. */
export const shown = it => !!it && it.d.sh !== 'none' && it.d.sh !== undefined && (!it.d.up || !book.get(it.d.up) || shown(book.get(it.d.up)));
/** The mission the fighting is in: the first that's going on, or else the next one to come. */
export const current = l => l.find(m => m.d.state === 'now') || l.find(m => m.d.state !== 'done') || l.at(-1) || null;

// ------------------------------------------------------------------ words for the crew
/** A text players will be sent: no link to anything they don't have, because even an address can give something away. */
export const forTable = t => String(t || '').replace(/\[\[([a-z]{1,2}):([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, k, id, words) => { const x = get(LINK[k], id); return x && !x.hid ? m : words || nameOf(x) || id.split('--').pop().replace(/-/g, ' '); });
const paras = t => String(t || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
const GOAL = /^\*\*(?:Mission )?(?:objectives?|goals?):?\*\*:?\s*/i, REST = /\bGMs?\b|^\*\*(?:\[\[[^\]]*\]\]|Reserves?|Rewards?):?\*\*/i;
/** A printed briefing cut in two: what the crew may read, and the goal in it. Remarks for the game master stay behind. */
export function briefOf(x) { const l = paras(x.briefing).filter(p => !REST.test(p)), goal = l.find(p => GOAL.test(p)); return { goal: forTable(goal?.replace(GOAL, '')), brief: forTable(l.filter(p => p !== goal).join('\n\n')) }; }
/** The passages a printed beat has for reading out: quotes, and what stands under a heading that says so. */
export function readAloud(t) {
  const out = []; let on = false; for (const raw of String(t || '').split('\n')) { const l = raw.trim(), h = l.match(/^#+\s+(.*)/); if (h) { on = /read.*(aloud|out)/i.test(h[1]); continue; } if (/^>/.test(l)) out.push(l.replace(/^>\s?/, '')); else if (on || !l) out.push(l); }
  return forTable(out.join('\n').replace(/\n{3,}/g, '\n\n').trim());
}
/** "Combat 2: A Name" is A Name to the crew. */
export const callIt = name => { const s = String(name || '').replace(/^(?:Briefing|Beat|Combat|Lead|Downtime|Mission|Scene)\b[^:]*:\s*(?=\S)/i, ''); return s.charAt(0).toUpperCase() + s.slice(1); };

// ------------------------------------------------------------------ showing, starting, finishing. Each gives { items it showed, undo }
const now = camp => campOf(camp.id) || camp;
const keep = ids => [...new Set(ids)].map(id => book.get(id)).filter(Boolean).map(i => ({ id: i.id, d: { state: i.d.state ?? 'next', sh: i.d.sh ?? 'none' } }));
const back = (camp, was) => () => { for (const w of was) if (book.get(w.id)) change(w.id, w.d); settle(now(camp)); };
/** Shows things to the crew or hides them. A beat brings its mission along: inside a hidden one nobody would see it. */
function open(camp, ids, on = true) { for (const id of ids) { const it = book.get(id); if (!it) continue; change(id, { sh: on ? 'crew' : 'none' }); if (on && it.d.t === 'beat' && book.get(it.d.at)?.d.sh === 'none') change(it.d.at, { sh: 'crew' }); } settle(now(camp)); }
const withMission = ids => ids.flatMap(id => [id, book.get(id)?.d.at || '']);
export function reveal(camp, id, on = true) { const was = keep(withMission([id])); open(camp, [id], on); return { shown: on ? [book.get(id)] : [], undo: back(camp, was) }; }
/** Where a beat leads: [{ l, it }]. What isn't in this campaign (any more) is left out. */
export function leads(camp, id, all = items('beat', camp.id)) { return (secretOf(id)?.to || []).map(l => ({ l, it: l.id ? all.find(b => b.id === l.id) : all.find(b => secretOf(b.id)?.ref === l.ref) })).filter(x => x.it); }
/** What leads to a beat: worked out backwards, so nobody writes it. */
export const leadsHere = (camp, id) => { const all = items('beat', camp.id); return all.filter(b => leads(camp, b.id, all).some(x => x.it.id === id)); };
/** A beat is over: what follows by itself appears, and if that's one thing only, it's where the crew is now. */
export function finish(camp, id) {
  const it = book.get(id), next = leads(camp, id).filter(x => x.l.auto).map(x => x.it), was = keep(withMission([id, ...next.map(n => n.id)])); change(id, { state: 'done' });
  if (next.length) open(camp, next.map(n => n.id)); if (next.length === 1 && next[0].d.at === it.d.at && next[0].d.state === 'next') change(next[0].id, { state: 'now' }); return { shown: next.map(n => book.get(n.id)), undo: back(camp, was) };
}
/** The crew is at this beat now. The one they were at counts as played, but nothing appears because of that: the game master took another way. */
export function start(camp, id) {
  const it = book.get(id), others = beatsOf(camp, it.d.at).filter(b => b.id !== id && b.d.state === 'now'), was = keep([id, it.d.at, ...others.map(b => b.id)]);
  for (const b of others) change(b.id, { state: 'done' }); change(id, { state: 'now' }); if (book.get(it.d.at)?.d.state !== 'now') change(it.d.at, { state: 'now' }); open(camp, [id]); return { shown: [book.get(id)], undo: back(camp, was) };
}
/** Boots on the ground: the mission is on, and shown, with its first scene that isn't a briefing. */
export function begin(camp, id) { const l = beatsOf(camp, id), first = l.find(b => b.d.state !== 'done' && b.d.kind !== 'Briefing') || l.find(b => b.d.state !== 'done'), was = keep([id, ...l.map(b => b.id)]); for (const b of l) if (b.d.kind === 'Briefing' && b.d.order < (first?.d.order ?? 0)) change(b.id, { state: 'done' }); if (first) start(camp, first.id); change(id, { state: 'now', sh: 'crew' }); settle(now(camp)); return { shown: [book.get(id)], undo: back(camp, was) }; }
export function end(camp, id) { const l = beatsOf(camp, id).filter(b => b.d.state === 'now'), was = keep([id, ...l.map(b => b.id)]); for (const b of l) change(b.id, { state: 'done' }); change(id, { state: 'done' }); return { shown: [], undo: back(camp, was) }; }
export function setState(camp, id, state) { const was = keep([id]); change(id, { state }); return { shown: [], undo: back(camp, was) }; }
/** One place earlier (-1) or later (1) among its own. */
export function move(camp, id, by) { const it = book.get(id), l = it.d.t === 'mission' ? missionsOf(camp) : beatsOf(camp, it.d.at), i = l.findIndex(x => x.id === id), to = i + by; if (i < 0 || to < 0 || to >= l.length) return false; l.splice(to, 0, l.splice(i, 1)[0]); l.forEach((x, n) => { if (x.d.order !== n) change(x.id, { order: n }); }); return true; }
export { remove };

// ------------------------------------------------------------------ making them
const after = l => (l.length ? Math.max(...l.map(x => x.d.order ?? 0)) + 1 : 0);
export function addMission(camp, d, priv = {}) { const id = put('mission', camp, { state: 'next', order: after(missionsOf(camp)), brief: '', goal: '', stakes: '', ...d }); if (Object.keys(priv).length) secret(camp, id, priv); return id; }
/** from: the beat it comes after; auto: it appears by itself when that one is done. */
export function addBeat(camp, at, d, priv = {}, { from = '', auto = false } = {}) { const id = put('beat', camp, { at, up: at, kind: 'Beat', order: after(beatsOf(camp, at)), state: 'next', text: '', ...d }); secret(camp, id, { to: [], ...priv }); if (from) lead(camp, from, id, auto); return id; }
export function lead(camp, from, to, auto = false, on = true) { const rest = leads(camp, from).filter(x => x.it.id !== to).map(x => x.l), away = (secretOf(from)?.to || []).filter(l => l.ref && !leads(camp, from).some(x => x.l === l)); secret(camp, from, { to: [...rest, ...away, ...(on ? [{ id: to, auto }] : [])] }); }
export const madeFrom = (camp, ref) => items('mission', camp.id).find(m => secretOf(m.id)?.ref === ref) || null;
const GMS = ['text', 'briefing', 'stakes', 'opening', 'ending'], FACTS = ['sitrep', 'rounds', 'map', 'when', 'enemies', 'environments', 'people', 'places', 'objectives', 'optional'];
const some = (x, keys) => Object.fromEntries(keys.filter(k => x[k] !== undefined && x[k] !== '').map(k => [k, x[k]]));
/** The published missions this person may run, as the packs have them, in reading order: the parts of a series under it. */
export const published = camp => { const inside = new Set(LN.missions.flatMap(m => m.parts || [])), of = m => !fleetThing(m) || camp.d.fleet; return LN.missions.filter(m => of(m) && !inside.has(m.id)).flatMap(m => [{ x: m, deep: 0 }, ...(m.parts || []).map(id => get('missions', id)).filter(Boolean).map(x => ({ x, deep: 1 }))]); };
/** Puts a published mission in a campaign with all its beats, hidden: the book's words go in the secrets, and only the briefing is ready to show. A series brings all its parts.
    Twice is still once. Gives the mission's id, or '' when this person doesn't have it, or it's Battlegroup's and the campaign has no fleet. */
export function setUp(camp, id, { node = '', up = '' } = {}) {
  const x = get('missions', id); if (!x || (fleetThing(x) && !camp.d.fleet)) return ''; const had = madeFrom(camp, id), place = { ...(node ? { node } : {}), ...(up ? { up } : {}) };
  const sec = { ref: id, from: pageTag(x), ...some(x, GMS), ...(x.follows ? { follows: x.follows } : {}), ...(fleetThing(x) ? { fleet: true } : {}) }, d = { name: x.name, ...briefOf(x), ...(x.ll !== undefined ? { ll: x.ll } : {}), ...place };
  if (x.parts?.length) { const own = had?.id || addMission(camp, { ...d, series: true }, sec); for (const p of x.parts) { const one = setUp(camp, p, { node, up }); if (one) secret(camp, one, { series: own }); } return own; }
  if (had) return had.id; const mid = addMission(camp, d, sec), beats = LN.beats.filter(b => b.mission === id).sort((a, b) => a.order - b.order);
  beats.forEach((b, i) => { const l = (b.leads || []).filter(r => get('beats', r)); addBeat(camp, mid, { name: callIt(b.name), kind: KINDS.includes(b.kind) ? b.kind : 'Beat', order: i }, { ref: b.id, was: b.name, from: pageTag(b), text: b.text || '', ...some(b, FACTS), ...(fleetThing(b) ? { fleet: true } : {}), to: l.map(r => ({ ref: r, auto: l.length === 1 && b.kind !== 'Choice' && get('beats', r).mission === id })) }); });
  return mid;
}

// ------------------------------------------------------------------ the crew's pilots: a copy for each, through act()
/** The crew with what you sent them that their own page hasn't put in yet, so nobody gets a thing twice. */
export function crewNow(camp) {
  const copies = items('pc', camp.id), sent = items('act', camp.id).filter(a => a.owner === me() && a.d.k === 'patch').sort((a, b) => a.d.when - b.d.when);
  return crewOf(camp).map(c => { if (!c.copy) return c; const it = copies.find(p => p.id === `pc${c.id}`.slice(0, 24)); let ch = c; for (const a of sent) if (a.d.to === it?.id && !(it.d.done || []).includes(a.id)) ch = { ...patch(ch, a.d.p), owner: c.owner, copy: true }; return ch; });
}
/** f(pilot) gives the pilot as it should be. The same press the other way round is the undo. */
function toCrew(camp, ids, f) {
  const did = []; for (const c of crewNow(camp)) { if (!ids.includes(c.id)) continue; const p = diff(c, f(fresh(c))); if (act(now(camp), crewOf(camp).find(x => x.id === c.id), { k: 'patch', p })) did.push([c.id, p]); }
  return { n: did.length, undo: () => { for (const [id, p] of did) { const c = crewOf(camp).find(x => x.id === id); if (c) act(now(camp), c, { k: 'patch', p: flip(p) }); } } };
}
/** r: a reserve of a pack, or { name, text } of your own. The words go along: a player may not have the entry. */
export const giveReserve = (camp, ids, r) => toCrew(camp, ids, c => ({ ...c, reserves: [...c.reserves, { id: newId(), ...(r.id && !r.hid ? { ref: r.id } : {}), name: r.name, text: forTable(r.effect || r.text || ''), used: false }] }));
/** Reserves last as long as the mission. */
export const clearReserves = (camp, ids) => toCrew(camp, ids, c => ({ ...c, reserves: [] }));
/** Whoever survives a mission goes up one License Level, won or lost. What they take with it, they choose in their own pilot's builder. */
export function levelUp(camp, id, ids) {
  const m = book.get(id), was = m.d.leveled || [], who = ids.filter(x => !was.includes(x)), r = toCrew(camp, who, c => ({ ...c, ll: Math.min(12, c.ll + 1), log: [...c.log, { id: newId(), when: Date.now(), text: `After ${m.d.name || 'a mission'}: LL${Math.min(12, c.ll + 1)}` }] }));
  change(id, { leveled: [...was, ...who] }); return { n: r.n, undo: () => { r.undo(); change(id, { leveled: was }); } };
}

// ------------------------------------------------------------------ rolling a mission up
/** The tables that help with a mission, those this person's books have. sit: tables of sitreps, one roll for each fight. */
const HELP = [['hook', 'How it starts', true], ['patron', 'Who gives the orders', true], ['goal', 'What has to be done', true], ['environments', 'Where it happens', false], ['bonus-objectives', 'A bonus objective in a fight', false], ['environmental-effects', 'Something about the battlefield', false]], FLEET = [['hook-battlegroup', 'How it starts, for a fleet', false], ['example-objectives', 'What the fleet has to do', false]];
export const helpers = camp => [...HELP, ...(camp.d.fleet ? FLEET : [])].map(([id, says, on]) => ({ id, says, on, t: get('tables', id) })).filter(h => h.t?.dice);
export const sitTables = () => ['random-sitrep', 'random-sitrep-ec'].map(id => get('tables', id)).filter(t => t?.dice);
export const draw = (t, rnd) => { const r = rollOn(t, rnd); return r?.row ? { t: t.id, roll: r.roll, row: r.row, sitrep: r.row.join(' ').match(/\[\[si:([^\]|]+)/)?.[1] || '' } : null; };
/** The rolls as a mission: the opening is told to the crew, the goal is the goal, the rest is the game master's. Each fight becomes a beat with its sitrep. */
export function makeRolled(camp, name, rolls, fights) {
  const of = (...ids) => rolls.find(r => ids.includes(r.t)), hook = of('hook', 'hook-battlegroup'), goal = of('goal', 'example-objectives'), title = name || (hook?.row.length > 2 ? plain(hook.row[1]) : '') || 'A rolled mission';
  const note = r => { const t = get('tables', r.t); return `**${nameOf(t)}** (rolled ${r.roll}, ${pageTag(t)}): ${r.row.slice(1).join(' ')}`; };
  const id = addMission(camp, { name: title, brief: hook ? forTable(hook.row.at(-1)) : '', goal: goal ? forTable(goal.row[1]) : '' }, { text: rolls.map(note).join('\n\n') }); let from = '';
  fights.forEach((f, i) => { const s = f.sitrep && get('sitreps', f.sitrep); from = addBeat(camp, id, { name: s ? `Fight ${i + 1}: ${s.name}` : `Fight ${i + 1}`, kind: 'Combat' }, { ...(s ? { sitrep: s.id, ...(s.rounds ? { rounds: s.rounds } : {}) } : {}), text: note(f) }, { from, auto: false }); }); return id;
}

/** Starts a beat's fight on the fight board, once. Gives its id, or '' when that part isn't there. */
export async function startFight(camp, id) {
  const it = book.get(id), s = secretOf(id) || {}; if (it.d.fight && book.get(it.d.fight)) return it.d.fight; const F = await import(new URL('./fight.js', import.meta.url).href).catch(() => null); if (!F?.newFight) return '';
  const fight = await F.newFight(camp, { name: it.d.name, sitrep: s.sitrep || '', rounds: s.rounds || get('sitreps', s.sitrep)?.rounds || 0, enemies: s.enemies || [], map: s.map || '', beat: id, objectives: s.objectives, environments: s.environments }); if (fight) change(id, { fight }); return fight || '';
}
