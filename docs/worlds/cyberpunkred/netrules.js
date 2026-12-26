// Netrunning as sums: no page, no saving. Names and numbers come from the packs (programs, ice, demons, hardware, the net-* tables, the NET Actions per
// rank); only the procedure is here. A run is one plain object S that only the GM's side has whole. act(S, a) gives the changed S back, and
// view(S) is what the Netrunner may know of it: floors nobody found aren't in there, and neither are their numbers.
//
// An architecture: { name, diff, floors: [{ id, up (the floor above, '' for the first), things: [] }], demons: [ref], marks: [] (what earlier runners left) }
// A thing: { id, k: 'file' | 'password' | 'node' | 'ice' | 'runner', dv, text, ref (ice), def (node: a defense in people), word (password), eb (file) }
import { CPR, get, inSpan, named, nameOf, rollDice, rollOn } from './data.js';
import { check, derived, fresh, uid } from './rules.js';

const num = (x, d = 0) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : d), copy = x => structuredClone(x), pick = (l, rnd) => l[Math.floor(rnd() * l.length)];
const says = (words, l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${words} ${l.at(-1)}`);
let turnId = 0; const nid = () => `${uid()}${(turnId = (turnId + 1) % 1296).toString(36)}`;
export const KINDS = { file: 'File', password: 'Password', node: 'Control Node', ice: 'Black ICE', runner: 'Netrunner' };
/** NET Actions in a Turn at a rank, from the pack: 0 without it. */
export const actionsAt = rank => (rank > 0 ? num(get('rules', 'net-actions')?.perRank?.[Math.min(10, rank) - 1]) : 0);
export const ability = id => get('rules', 'interface-abilities')?.list?.find(x => x.id === id);
export const nameThing = t => (t.k === 'ice' ? get('ice', t.ref)?.name || 'Black ICE' : t.k === 'demon' ? get('demons', t.ref)?.name || 'Demon' : t.k === 'runner' ? t.name || 'Netrunner' : KINDS[t.k] || 'Nothing');

// ------------------------------------------------------------------ the shape of an architecture
export const kids = (a, id) => a.floors.filter(f => f.up === id);
export const floorOf = (a, id) => a.floors.find(f => f.id === id);
export function depth(a, id) { let n = 0; for (let f = floorOf(a, id); f && n < 99; f = floorOf(a, f.up)) n++; return n; }
/** The lowest floor, where a Virus goes. */
export const bottom = a => a.floors.reduce((best, f) => (!best || depth(a, f.id) > depth(a, best.id) ? f : best), null);
/** The floors from top to bottom, a branch right after the floor it hangs from. [{ f, n, lane }] */
export function order(a) { const out = []; let lanes = 0; const go = (f, n, lane) => { out.push({ f, n, lane }); if (n > 60) return; const k = kids(a, f.id).sort((x, y) => reach(a, y.id) - reach(a, x.id)); k.slice(1).forEach(c => go(c, n + 1, ++lanes)); if (k[0]) go(k[0], n + 1, lane); }; for (const f of kids(a, '')) go(f, 1, 0); return out; }
const reach = (a, id, n = 0) => (n > 60 ? 0 : 1 + Math.max(0, ...kids(a, id).map(k => reach(a, k.id, n + 1))));
export const floor = (up, things = []) => ({ id: nid(), up, things: things.map(t => ({ id: nid(), ...t })) });
/** "Password DV8", "Hellhound x2" or "Killer, Skunk" out of a table, as things. */
export function cellThings(cell) {
  return String(cell || '').split(',').map(s => s.trim()).filter(Boolean).flatMap(s => {
    const dv = s.match(/^(.*?)\s*DV\s*(\d+)$/i), k = dv && Object.keys(KINDS).find(x => KINDS[x].toLowerCase() === dv[1].toLowerCase()); if (k) return [{ k, dv: Number(dv[2]) }];
    const m = s.match(/^(.*?)(?:\s*[x×]\s*(\d+))?$/), x = named('ice', m[1]); return x ? Array.from({ length: num(m[2], 1) }, () => ({ k: 'ice', ref: x.id })) : [];
  });
}
/** A printed architecture (CPR.archs). Rows with the same number and branch are one floor; a branch hangs from the end of the trunk, or from the floor its first number follows. */
export function fromPrinted(x) {
  const floors = [], demons = [...(x.demons || [])], at = new Map(), K = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [v.toLowerCase(), k])), rows = [...(x.floors || [])].sort((a, b) => !!a.branch - !!b.branch || a.n - b.n), trunk = rows.filter(r => !r.branch), last = Math.max(0, ...trunk.map(r => r.n));
  for (const r of rows) {
    const b = r.branch || '', key = `${b}|${r.n}`; let f = at.get(key);
    if (!f) { const above = at.get(`${b}|${r.n - 1}`) || (b ? at.get(`|${r.n > 1 ? r.n - 1 : last}`) : null); f = floor(above?.id || ''); at.set(key, f); floors.push(f); }
    const k = K[String(r.what || '').toLowerCase()], refs = r.things || (r.thing ? [r.thing] : []), text = r.text ? { text: r.text } : {};
    if (k === 'ice' || (!k && refs.some(i => get('ice', i)))) refs.filter(i => get('ice', i)).forEach(ref => f.things.push({ id: nid(), k: 'ice', ref, ...text })); else if (r.what === 'Demon') demons.push(...refs);
    else if (k) f.things.push({ id: nid(), k, dv: num(r.dv), ...text, ...(k === 'node' && get('people', refs[0]) ? { def: refs[0] } : {}), ...(k === 'runner' ? { name: get('people', refs[0])?.name || r.text || 'Netrunner', ref: refs[0] || '' } : {}) });
  }
  return { name: x.name, src: x.id, floors, demons, marks: [] };
}

// ------------------------------------------------------------------ making one with the book's tables
export const ratings = () => (get('tables', 'net-difficulty')?.rows || []).map(r => ({ name: r[0], dv: num(r[1]), fair: r[2], deadly: r[3] }));
/** How the floors are shared out: { trunk, branches: [{ at, n }], dropped }. The trunk is always the longest, and no branch starts above its second floor. */
export function shape(total, branches, rnd = Math.random) {
  let b = branches; while (b > 0 && total - b < 4) b--; const lens = Array(b).fill(1), trunk = () => total - lens.reduce((a, n) => a + n, 0);
  for (let i = 0; i < b * 3; i++) { const k = Math.floor(rnd() * b); lens[k]++; if (trunk() < Math.max(...lens) + 3) lens[k]--; }
  const m = trunk(); return { trunk: m, branches: lens.map(n => ({ n, at: 2 + Math.floor(rnd() * Math.max(1, m - 2 - n)) })), dropped: branches - b };
}
/** Rolls a whole architecture. rating: a name out of the difficulty table. Returns it with rolls: what the dice said, a line each. */
export function generate(rating, rnd = Math.random) {
  const rolls = [], r = rollOn(get('tables', 'net-floors'), rnd), total = num(r?.row?.[1], 3); rolls.push(`Floors: ${r?.roll}`); let br = 0; const seen = [];
  for (let i = 0; i < 30; i++) { const x = rollOn(get('tables', 'net-branches'), rnd); if (!x) break; seen.push(x.roll); if (!/roll again/i.test(x.row?.[1] || '')) break; br++; } rolls.push(`Branches: ${seen.join(', ')}`);
  const s = shape(total, br, rnd), trunk = [], floors = []; if (s.dropped) rolls.push(`${s.dropped} of the branches didn’t fit in so few floors.`);
  for (let i = 0; i < s.trunk; i++) { const f = floor(trunk.at(-1)?.id || ''); trunk.push(f); floors.push(f); } for (const b of s.branches) { let up = trunk[b.at - 1].id; for (let i = 0; i < b.n; i++) { const f = floor(up); up = f.id; floors.push(f); } }
  const a = { name: '', diff: rating, floors, demons: [], marks: [] }, had = new Set(), body = get('tables', 'net-body'), col = (body?.cols || []).indexOf(rating);
  order(a).sort((x, y) => x.n - y.n || x.lane - y.lane).forEach(({ f, n }) => { const t = n <= 2 ? get('tables', 'net-lobby') : body; let cell = ''; for (let i = 0; i < 300; i++) { const x = rollOn(t, rnd); cell = x?.row?.[n <= 2 ? 1 : col] || ''; if (/^(file|control node)/i.test(cell) || !had.has(cell)) break; } had.add(cell); f.things = cellThings(cell).map(x => ({ id: nid(), ...x })); });
  return { ...a, rolls };
}

/** What it would cost to buy: { lines: [[words, eb]], total, notes: [what the seller won't do] }. */
export function price(a) {
  const lines = [], notes = [], T = a.floors.length, eb = s => num(String(s ?? '').replace(/[^\d]/g, '')), band = get('tables', 'net-buy-floors')?.rows.find(r => inSpan(r[0], T)), feat = get('tables', 'net-buy-features')?.rows || [], nodes = a.floors.flatMap(f => f.things).filter(t => t.k === 'node').length;
  if (band) { lines.push([`${T} floors at ${band[3]}`, T * eb(band[3])]); if (/^\d+$/.test(band[1]) && nodes > Number(band[1])) notes.push(`With ${T} floors there’s room for ${band[1]} Control Nodes; this has ${nodes}.`); if (/^y/i.test(band[2])) notes.push('The server is small enough to carry, like a big backpack.'); } else notes.push('Nobody sells one with this many floors.');
  for (const { f, n } of order(a)) {
    const ice = f.things.filter(t => t.k === 'ice'); if (ice.length > 3) notes.push(`Floor ${n} has more than three Black ICE: there’s no price for that.`);
    for (const t of f.things) {
      if (t.k === 'ice') lines.push([`Floor ${n}: ${nameThing(t)}${ice.length > 1 ? `, ${ice.length} on one floor` : ''}`, num(get('ice', t.ref)?.cost) * ice.length]);
      else if (t.k !== 'runner') { const r = feat.find(x => eb(x[0]) === num(t.dv)); if (r) lines.push([`Floor ${n}: ${KINDS[t.k]} DV${t.dv}`, eb(r[1])]); else notes.push(`Floor ${n}: a ${KINDS[t.k]} with DV${t.dv || 0} isn’t in the price list.`); if (t.def) lines.push([`Floor ${n}: ${get('people', t.def)?.name || 'Defense'}`, num(get('people', t.def)?.cost)]); }
    }
  }
  for (const d of a.demons || []) lines.push([get('demons', d)?.name || 'Demon', num(get('demons', d)?.cost)]); if ((a.demons || []).length > Math.floor(T / 6)) notes.push(`One Demon for every six floors is the most they sell; this has ${a.demons.length} on ${T}.`);
  return { lines, total: lines.reduce((x, l) => x + l[1], 0), notes };
}

// ------------------------------------------------------------------ the runner and the deck
const deckOf = g => { const x = g && get(g.list, g.ref); return x && /cyberdeck/i.test(`${x.cat || ''}`) ? x : null; };
/** What a character has to run with: { rank, deck, room, suit, goggles, owned: [{ id, list, ref, name, slots, on }], why: [what keeps them out] } */
export function kitOf(c) {
  const ch = fresh(c), role = CPR.roles.find(r => /^interface$/i.test(r.abilityName || '')), rank = num(ch.roles[role?.id]), has = id => ch.cyber.some(x => x.ref === id), decks = ch.gear.filter(deckOf).sort((a, b) => num(deckOf(b).gives ?? deckOf(b).slots) - num(deckOf(a).gives ?? deckOf(a).slots)), deck = decks[0], x = deckOf(deck), why = [];
  const suit = ch.gear.some(g => g.list === 'armor' && g.worn && /bodyweight/.test(g.ref)) ? 1 : 0, room = x ? num(x.gives ?? x.slots) + ch.cyber.reduce((a, p) => a + num(get('cyberware', p.ref)?.deckSlots), 0) : 0;
  if (!rank) why.push(`Only a ${role?.name || 'Netrunner'} can do this: it takes the Role Ability ${role?.abilityName || 'Interface'}.`); if (!deck) why.push('No Cyberdeck.'); for (const id of ['neural-link', 'interface-plugs']) { const w = get('cyberware', id); if (w && !has(id)) why.push(`No ${w.name}.`); }
  const goggles = ch.gear.some(g => g.ref === 'virtuality-goggles') || has('virtuality'), parts = ch.gear.filter(g => ['programs', 'ice', 'hardware'].includes(g.list) && get(g.list, g.ref)).flatMap(g => Array.from({ length: Math.max(1, Math.min(9, num(g.n, 1))) }, (_, i) => ({ id: i ? `${g.id}~${i}` : g.id, list: g.list, ref: g.ref, name: get(g.list, g.ref).name, slots: num(get(g.list, g.ref).slots, g.list === 'ice' ? 2 : 1), for: g.for })));
  const placed = deck && parts.some(p => p.for === deck.id); let used = 0; const owned = parts.map(p => { const on = placed ? p.for === deck.id : used + p.slots <= room; if (on) used += p.slots; const { for: _, ...q } = p; return { ...q, on }; });
  return { rank, deck: deck?.id || '', deckName: x?.name || '', room, suit, goggles, owned, why };
}
/** Slots taken, and whether it fits: a suit has room for one piece of hardware of one slot. */
export function fits(parts, room, suit = 0) { const used = parts.reduce((a, p) => a + num(p.slots, 1), 0), free = suit && parts.some(p => p.list === 'hardware' && num(p.slots, 1) === 1) ? 1 : 0; return { used, room: room + suit, ok: used - free <= room }; }
/** The runner's side of a run from a character. parts: what's on the deck, out of kitOf().owned. */
export function runnerOf(c, parts) { const v = derived(c), k = kitOf(c); return { me: { id: c.id, name: c.handle || c.name || 'Netrunner', rank: k.rank, goggles: k.goggles, hp: v.hp, max: v.max, off: v.actions, luck: v.luck, ds: v.ds, dsp: v.dsp }, parts }; }

// ------------------------------------------------------------------ a run
/**
 * Starts one: S. runner: { me: { id, name, rank, goggles, hp, max, off (on every Action, from wounds), luck, ds, dsp }, parts: [{ id, list, ref }] }.
 * alone: the site plays the ICE at once. Otherwise it waits for the GM, unless auto is on.
 */
export function begin(a, runner, { alone = true, auto = alone, name = '', rnd = Math.random } = {}) {
  const id = new Map(a.floors.map(f => [f.id, nid()])), demons = (a.demons || []).filter(r => get('demons', r)).map(ref => ({ id: nid(), k: 'demon', ref, rez: num(get('demons', ref).rez), st: 'on' })), holder = demons[0];
  const thing = t => { const x = { id: nid(), k: t.k, dv: num(t.dv), text: String(t.text || '') }; if (t.k === 'ice') return { id: x.id, k: 'ice', ref: t.ref, text: x.text, rez: num(get('ice', t.ref)?.rez), st: 'wait', met: false }; if (t.k === 'file') return { ...x, eb: num(t.eb), known: false, copied: false }; if (t.k === 'password') return { ...x, word: String(t.word || ''), open: false };
    if (t.k === 'node') { let held = 0; if (holder) for (let i = 0; i < 60 && held <= x.dv; i++) held = check({ base: num(get('demons', holder.ref).interface), rnd }).total; return { ...x, def: t.def || '', by: holder?.id || '', hold: holder ? Math.max(held, x.dv + 1) : 0, turned: 0 }; } return foeRunner(t, x.id); };
  return { v: 1, name: name || a.name || 'Architecture', src: a.id || '', camp: !alone, auto, floors: a.floors.map(f => ({ id: id.get(f.id), up: id.get(f.up) || '', seen: 0, things: f.things.map(thing) })), demons, me: { off: 0, luck: 0, ...runner.me },
    deck: runner.parts.filter(p => p.list !== 'hardware').map(p => ({ id: p.id, list: p.list, ref: p.ref, on: false, rez: 0, used: 0, spent: false, lost: '' })), hard: runner.parts.filter(p => p.list === 'hardware').map(p => p.ref),
    phase: 'ready', at: '', round: 0, turn: 0, left: actionsAt(runner.me.rank), mode: '', slid: false, foes: [], todo: [], fx: { fire: false, hold: 0, minus: 0, low: [] }, acts: [], cloak: 0, virus: null, viruses: [], marks: copy(a.marks || []).map(m => ({ ...m, seen: false })), log: [], tolls: [], how: '' };
}
/** Another Netrunner in the architecture: one of the book's people, or made up with a rank. Runs the programs they have there. */
function foeRunner(t, id) { const p = get('people', t.ref), rank = num(t.rank) || num(String(p?.rank || '').match(/interface\s+(\d+)/i)?.[1], 3), inDeck = (p?.gear || []).flatMap(g => g.with || []), progs = (t.progs || [...(p?.programs || []), ...inDeck].map(x => x.id)).filter(r => get('programs', r)); return { id, k: 'runner', ref: t.ref || '', name: t.name || p?.name || 'Netrunner', text: String(t.text || ''), rank, hp: num(t.hp) || num(p?.hp, 30), max: num(t.hp) || num(p?.hp, 30), st: 'wait', met: false, progs, on: [], gone: [], rez: {}, used: {}, minus: 0, fire: false }; }

export const progOf = p => get(p.list, p.ref) || { name: 'Program', fx: {} };
export const rezzed = p => p.on && p.rez > 0 && !p.lost;
const isAttacker = x => /attacker/i.test(x.class || ''), isDefender = x => /defender/i.test(x.class || ''), onPeople = x => /anti-personnel/i.test(x.class || '');
/** What Rezzed Boosters add to one ability: [{ why, n }] */
export const boosts = (S, what) => S.deck.filter(p => rezzed(p) && progOf(p).fx?.bonus?.[0] === what).map(p => ({ why: progOf(p).name, n: progOf(p).fx.bonus[1] }));
const things = S => S.floors.flatMap(f => f.things), floorWith = (S, id) => S.floors.find(f => f.things.some(t => t.id === id));
export const findThing = (S, id) => [...things(S), ...S.demons].find(t => t.id === id);
/** ICE, Demons and people that are after the runner now. */
export const hunting = S => S.foes.map(id => findThing(S, id)).filter(t => t && t.st === 'on');
const here = S => floorOf(S, S.at), shut = f => f?.things.find(t => t.k === 'password' && !t.open) || null, skunks = S => things(S).filter(t => t.k === 'ice' && t.stuck && t.rez > 0 && t.st !== 'gone');
export const held = S => S.fx.hold >= S.turn && S.fx.hold > 0;
export const atBottom = S => !!S.at && depth(S, S.at) === depth(S, bottom(S).id) && !shut(here(S));
/** Every modifier on one of the runner's own rolls. */
export const mods = (S, what = '') => [...boosts(S, what), ...(what === 'slide' ? skunks(S).map(t => ({ why: nameThing(t), n: num(get('ice', t.ref)?.fx?.slide) })) : []), ...(S.me.off ? [{ why: 'Wounds', n: S.me.off }] : [])];

const tell = (S, text, more = {}) => { S.log = [...S.log, { id: nid(), text, ...more }].slice(-70); };
const toll = (S, t) => { S.tolls = [...S.tolls, { id: nid(), ...t }].slice(-120); };
const face = r => ({ die: r.die, crit: r.crit, extra: r.extra, plus: r.base + r.plus + r.luck, total: r.total });
/** One of the runner's own checks, with LUCK. against: a DV (kept from the runner) or { base, who } who rolls too. Beat it: a tie isn't enough. */
function mine(S, name, what, against, { base = S.me.rank, luck = 0, rnd, extra = [] } = {}) {
  const spent = Math.max(0, Math.min(num(S.me.luck), Math.round(num(luck)))), vs = against && typeof against === 'object' ? check({ base: against.base, rnd }) : null, r = check({ base, mods: [...mods(S, what), ...extra], luck: spent, dv: vs ? vs.total : against, rnd });
  if (spent) { S.me.luck -= spent; toll(S, { luck: spent }); } return { ...r, roll: { name, ...face(r), ok: r.ok, ...(vs ? { vs: { who: against.who, ...face(vs) } } : {}) }, gm: vs || against === null ? '' : `DV${against}` };
}
function hurtMe(S, n, why) { if (n <= 0) return; S.me.hp -= n; toll(S, { hp: n, text: why }); }
/** Damage straight to the brain. from: 'program' for somebody's non-Black ICE program, which a Shield stops. */
function brain(S, dice, from, why, rnd) {
  const x = p => progOf(p).fx || {}, sh = from === 'program' && S.deck.find(p => rezzed(p) && x(p).blockBrain); if (sh) { sh.rez = 0; tell(S, `${progOf(sh).name} takes the hit and Derezzes. No brain damage.`, { fx: 'block' }); return 0; }
  const n = rollDice(dice, rnd).total, less = Math.max(0, ...S.deck.filter(rezzed).map(p => num(x(p).reduceBrain))), took = Math.max(0, n - less); hurtMe(S, took, why); tell(S, `${why}: ${took} damage to your brain${less ? ` (${n}, less ${less})` : ''}.`, { fx: 'hurt', n: took }); return took;
}
function destroyed(S, p, why) { const x = progOf(p); p.on = false; if (p.list === 'programs' && S.hard.includes('backup-drive')) { p.lost = 'saved'; tell(S, `${why} destroys ${x.name}. Your Backup Drive caught it.`, { fx: 'lost' }); } else { p.lost = 'dead'; toll(S, { gone: p.id, text: `${x.name} destroyed by ${why}` }); tell(S, `${why} destroys ${x.name}. It’s gone from your deck for good.`, { fx: 'lost' }); } }
function burn(S, who) { if (S.fx.fire) return; if (S.hard.includes('insulated-wiring')) { tell(S, 'Your insulated deck doesn’t catch fire.'); return; } S.fx.fire = true; tell(S, `${who} sets your deck and clothes on fire: 2 HP at the end of each of your Turns, until you use a Meat Action to put it out.`, { fx: 'fire' }); }
/** What an enemy program or Black ICE does to the runner once it hits. leaving: on the way out, so nothing throws you out twice. target: the program it bites. */
function effect(S, x, t, { rnd, leaving = false, target = null, from = 'ice', dead = false }) {
  const fx = x.fx || {}, who = x.name;
  if (fx.program && target) { const n = rollDice(fx.program, rnd).total, p = target; if (n >= p.rez) { if (fx.destroys) destroyed(S, p, who); else { p.rez = 0; tell(S, `${who} does ${n} and Derezzes ${progOf(p).name}.`, { fx: 'lost' }); } } else { p.rez -= n; tell(S, `${who} does ${n} to ${progOf(p).name}: ${p.rez} REZ left.`, { fx: 'hit' }); } }
  if (fx.derezz) { const l = S.deck.filter(p => rezzed(p) && isDefender(progOf(p))); if (l.length) { const p = pick(l, rnd); p.rez = 0; tell(S, `${who} Derezzes ${progOf(p).name}.`, { fx: 'lost' }); } }
  if (fx.brain && !dead) brain(S, fx.brain, from, who, rnd); if (fx.fire) burn(S, who);
  if (fx.lower) { const l = fx.lower.map(k => { const n = rollDice(fx.by, rnd).total; S.fx.low.push({ k, n }); return `${k} −${n}`; }); toll(S, { text: `${who}: ${l.join(', ')} for an hour, never below 1` }); tell(S, `${who}: ${says('and', l)} for an hour (never below 1).`, { fx: 'hit' }); }
  if (fx.destroy) { const l = S.deck.filter(p => !p.lost && (fx.destroy === 'any' || p.list === 'programs')); if (l.length) destroyed(S, pick(l, rnd), who); else tell(S, `${who} finds nothing on your deck to destroy.`); }
  if (fx.slide && t && !t.stuck) { t.stuck = true; tell(S, `${who} sticks to you: ${fx.slide} on every Slide until it’s Derezzed.`, { fx: 'hit' }); }
  if (leaving) return; if (fx.hold) { S.fx.hold = Math.max(S.fx.hold, S.turn + rollDice(fx.hold, rnd).total); tell(S, `${who} holds you: no going deeper and no safe way out until the end of ${S.fx.hold - S.turn > 1 ? `${S.fx.hold - S.turn} more Turns` : 'your next Turn'}.`, { fx: 'hold' }); }
  if (fx.netActions) { S.fx.minus -= fx.netActions; tell(S, 'One NET Action fewer on your next Turn.'); } if (fx.jackOut) { if (S.hard.includes('krash-barrier')) tell(S, 'Your KRASH Barrier keeps you in.', { fx: 'block' }); else thrown(S, who, rnd, t); }
}
/** An unsafe way out: every Black ICE met and not Derezzed gets its effect in. */
function thrown(S, why, rnd, but = null) {
  if (S.phase === 'out') return; tell(S, why ? `${why} throws you out of the Architecture.` : 'You tear yourself loose from the access point.', { fx: 'thrown' });
  for (const t of things(S)) if (t.k === 'ice' && t.met && t.rez > 0 && t.st !== 'gone' && t !== but) { const x = get('ice', t.ref), l = S.deck.filter(rezzed); tell(S, `${x.name} gets you on the way out.`, { fx: 'strike', by: t.id }); effect(S, x, t, { rnd, leaving: true, target: x.fx?.program && l.length ? pick(l, rnd) : null }); }
  over(S, 'unsafe');
}
function over(S, how) {
  if (S.phase === 'out') return; if (S.phase === 'me' && S.fx.fire && how !== 'dead') { hurtMe(S, 2, 'On fire'); tell(S, 'You’re still burning: 2 HP.', { fx: 'hurt', n: 2 }); }
  S.phase = 'out'; S.how = how; S.todo = []; for (const t of things(S)) if (t.k === 'node' && t.by === 'me') t.by = ''; const files = things(S).filter(t => t.k === 'file' && t.copied);
  if (how !== 'dead') { if (files.length) toll(S, { put: files.map(t => ({ name: t.known ? `File: ${t.text || 'nothing of value'}`.slice(0, 200) : `File from ${S.name}, not read yet`, eb: t.known ? t.eb : 0 })), text: `${files.length === 1 ? 'A file' : `${files.length} files`} out of ${S.name}` }); if (S.fx.fire) toll(S, { text: 'Deck and clothes on fire until a Meat Action puts it out' }); }
  tell(S, how === 'safe' ? 'You’re out, safe. The Architecture resets behind you.' : how === 'dead' ? 'The line goes flat.' : 'You’re out, the hard way. The Architecture resets behind you.', { fx: 'out' });
}
/** What stays behind for the next Netrunner in there, or null: a mark for the architecture's own list. */
export const mark = S => (S.acts.length || S.viruses.length ? { id: nid(), who: S.me.name, acts: S.acts.slice(0, 30), cloak: S.cloak, viruses: S.viruses } : null);

function queue(S, t) { S.foes = [t.id, ...S.foes.filter(i => i !== t.id)]; t.st = 'on'; }
/** The first look at something lying in wait: who's faster. The runner has to at least match it. */
function meet(S, t, rnd) {
  if (t.k === 'runner') { t.met = true; queue(S, t); tell(S, `${t.name} is in here too: another Netrunner.`, { fx: 'meet', by: t.id }); return; } const x = get('ice', t.ref); t.met = true; queue(S, t);
  const ice = check({ base: num(x.spd), rnd }), me = check({ base: S.me.rank, mods: boosts(S, 'speed'), rnd }), hit = ice.total > me.total, l = S.deck.filter(rezzed);
  tell(S, hit ? `${x.name} was lying in wait, and it’s faster than you.` : `${x.name} was lying in wait. You’re quicker: its first strike misses.`, { fx: hit ? 'strike' : 'meet', by: t.id, roll: { name: 'Speed', ...face(me), ok: !hit, vs: { who: x.name, ...face(ice) } } });
  if (hit) { if (x.fx?.program && !l.length) tell(S, 'It eats programs, and you have none running.'); else effect(S, x, t, { rnd, target: x.fx?.program ? pick(l, rnd) : null }); }
}
function enter(S, f, rnd) { S.at = f.id; f.seen = 2; tell(S, `Floor ${depth(S, f.id)}: ${says('and', f.things.map(nameThing)) || 'nothing here'}.`, { fx: 'move' }); for (const t of f.things) if (S.phase !== 'out' && ['ice', 'runner'].includes(t.k) && t.st === 'wait') meet(S, t, rnd); }

/** Something to shoot at, as { base, who }: what it adds to its d10. */
function defense(S, id) {
  const [tid, k] = String(id).split('/'), t = findThing(S, tid); if (!t || t.st === 'gone' || t.st === 'out') return null; if (t.k === 'ice') return { t, kind: 'ice', base: num(get('ice', t.ref)?.def), who: nameThing(t) }; if (t.k === 'demon') return { t, kind: 'ice', base: num(get('demons', t.ref)?.interface), who: nameThing(t) };
  if (t.k === 'runner' && k !== undefined) { const x = get('programs', t.progs[k]); return x && t.rez[k] > 0 ? { t, k, kind: 'program', base: num(x.def), who: `${t.name}’s ${x.name}` } : null; } return t.k === 'runner' ? { t, kind: 'runner', base: t.rank, who: t.name } : null;
}
/** What the runner can aim at now: [{ id, name, kind: 'ice' | 'program' | 'runner' }] */
export const targets = S => [...hunting(S), ...(here(S)?.things || []).filter(t => ['ice', 'runner'].includes(t.k) && t.st === 'wait' && t.met)].flatMap(t => [{ id: t.id, name: nameThing(t), kind: t.k === 'runner' ? 'runner' : 'ice' }, ...(t.k === 'runner' ? t.progs.flatMap((r, k) => (t.rez[k] > 0 ? [{ id: `${t.id}/${k}`, name: `${t.name}’s ${get('programs', r)?.name}`, kind: 'program' }] : [])) : [])]);
/** Which targets a program works on. */
export const aims = (S, p) => { const x = progOf(p), l = targets(S); return onPeople(x) ? l.filter(t => t.kind === 'runner') : l.filter(t => t.kind !== 'runner'); };
function lose(S, d, n, kills = false) {
  const t = d.t; if (d.kind === 'program') { t.rez[d.k] = Math.max(0, t.rez[d.k] - n); if (!t.rez[d.k] && kills) t.gone.push(Number(d.k)); tell(S, t.rez[d.k] ? `${n} damage to ${d.who}.` : `${n} damage: ${d.who} is ${kills ? 'Destroyed' : 'Derezzed'}.`, { fx: 'hit', by: t.id }); return; }
  if (d.kind === 'runner') { const x = i => get('programs', t.progs[i])?.fx || {}, less = Math.max(0, ...t.on.filter(i => t.rez[i] > 0).map(i => num(x(i).reduceBrain))); n = Math.max(0, n - less); t.hp -= n; if (t.hp < 1) { t.st = 'out'; S.foes = S.foes.filter(i => i !== t.id); } tell(S, `${n} damage to ${t.name}’s brain${t.hp < 1 ? '. Their icon goes dark' : ''}.`, { fx: t.hp < 1 ? 'derezz' : 'hit', by: t.id }); return; }
  t.rez = Math.max(0, t.rez - n); if (t.rez) { tell(S, `${n} damage to ${d.who}: ${t.rez} REZ left.`, { fx: 'hit', by: t.id }); return; }
  t.st = kills ? 'gone' : 'out'; S.foes = S.foes.filter(i => i !== t.id); tell(S, `${n} damage: ${d.who} is ${kills ? 'Destroyed' : 'Derezzed'}.`, { fx: 'derezz', by: t.id }); if (t.k === 'demon') { const next = S.demons.find(x => x.st === 'on'); for (const o of things(S)) if (o.k === 'node' && o.by === t.id) { o.by = next?.id || ''; if (!next) o.hold = 0; } }
}
/** One of the runner's Attackers connects. */
function connects(S, p, d, rnd) {
  const x = progOf(p), fx = x.fx || {}, t = d.t; if (d.kind !== 'runner') { lose(S, d, rollDice(d.kind === 'ice' ? fx.ice || fx.program : fx.program, rnd).total, !!fx.destroys); return; }
  const wall = t.on.find(i => t.rez[i] > 0 && get('programs', t.progs[i])?.fx?.blockBrain); if (fx.brain && wall !== undefined && p.list !== 'ice') { t.rez[wall] = 0; tell(S, `${t.name}’s ${get('programs', t.progs[wall]).name} takes it and Derezzes.`, { fx: 'block' }); } else if (fx.brain) lose(S, d, rollDice(fx.brain, rnd).total);
  if (fx.fire) t.fire = true; if (fx.netActions) t.minus -= fx.netActions; if (fx.destroy) { const l = t.progs.map((r, i) => i).filter(i => !t.gone.includes(i)); if (l.length) { const i = pick(l, rnd); t.gone.push(i); t.on = t.on.filter(k => k !== i); delete t.rez[i]; tell(S, `${get('programs', t.progs[i])?.name} is gone from ${t.name}’s deck.`, { fx: 'hit', by: t.id }); } }
  if (fx.lower) tell(S, `${t.name}: ${fx.lower.map(k => `${k} −${rollDice(fx.by, rnd).total}`).join(', ')} for an hour.`, { fx: 'hit', by: t.id }); if (fx.hold) { t.hold = S.turn + rollDice(fx.hold, rnd).total; tell(S, `${t.name} is stuck: no safe way out for ${t.hold - S.turn} Rounds.`, { fx: 'hit', by: t.id }); } if (fx.jackOut && t.st === 'on') { t.st = 'out'; S.foes = S.foes.filter(i => i !== t.id); tell(S, `${t.name} is thrown out of the Architecture.`, { fx: 'derezz', by: t.id }); }
}

// ------------------------------------------------------------------ the others' Turns
function foeTurn(S, id, rnd) {
  if (S.phase === 'out') return; if (id.startsWith('my:')) { ownIce(S, id.slice(3), rnd); return; } const t = findThing(S, id); if (!t || t.st !== 'on') return;
  if (t.k === 'ice') {
    const x = get('ice', t.ref), l = S.deck.filter(rezzed); if (x.fx?.program) { if (!l.length) { tell(S, `${x.name} follows you, looking for programs to eat.`, { by: t.id }); return; } const p = pick(l, rnd); strike(S, t, x, { base: num(x.atk) }, { base: num(progOf(p).def), who: progOf(p).name }, rnd, () => effect(S, x, t, { rnd, target: p })); return; }
    strike(S, t, x, { base: num(x.atk) }, { base: S.me.rank, who: 'You' }, rnd, () => effect(S, x, t, { rnd })); return;
  }
  if (t.k === 'demon') {
    const x = get('demons', t.ref); let left = num(x.net); const lost = things(S).find(o => o.k === 'node' && o.by === 'me' && o.was); if (lost) { left--; const r = check({ base: num(x.interface), dv: lost.hold, rnd }); if (r.ok) { lost.by = t.id; lost.hold = r.total; } tell(S, r.ok ? `${x.name} takes a Control Node back from you.` : `${x.name} tries to take a Control Node back, and can’t.`, { fx: r.ok ? 'lost' : '', by: t.id }); }
    for (; left > 0 && S.phase !== 'out'; left--) strike(S, t, { name: x.name, what: 'Zaps' }, { base: num(x.interface) }, { base: S.me.rank, who: 'You' }, rnd, () => brain(S, '1d6', 'zap', x.name, rnd)); return;
  }
  let left = Math.max(2, actionsAt(t.rank) - t.minus); t.minus = 0; const px = i => get('programs', t.progs[i]), can = i => !t.gone.includes(i) && t.used[i] !== S.round, idx = t.progs.map((r, i) => i);
  for (; left > 0 && S.phase !== 'out' && t.st === 'on'; left--) {
    const up = idx.find(i => can(i) && isDefender(px(i)) && !t.on.includes(i) && !(px(i).fx?.oncePerRun && t.used[i])); if (up !== undefined) { t.on.push(up); t.rez[up] = num(px(up).rez); t.used[up] = S.round; tell(S, `${t.name} runs ${px(up).name}.`, { by: t.id }); continue; }
    const mineOn = S.deck.filter(rezzed), arms = idx.filter(i => can(i) && isAttacker(px(i)) && !(px(i).fx?.oncePerRun && t.used[i]) && (onPeople(px(i)) || mineOn.length)); if (!arms.length) { strike(S, t, { name: t.name, what: 'Zaps' }, { base: t.rank }, { base: S.me.rank, who: 'You' }, rnd, () => brain(S, '1d6', 'zap', t.name, rnd)); continue; }
    const i = pick(arms, rnd), x = px(i), flak = S.deck.some(p => rezzed(p) && progOf(p).fx?.zeroAtk), atk = flak ? 0 : num(x.atk), p = onPeople(x) ? null : pick(mineOn, rnd); t.used[i] = S.round; const eff = p && p.list === 'ice' ? { ...x, fx: { ...x.fx, program: x.fx.ice || x.fx.program } } : x;
    strike(S, t, { name: `${t.name}’s ${x.name}` }, { base: t.rank + atk }, p ? { base: num(progOf(p).def), who: progOf(p).name } : { base: S.me.rank, who: 'You' }, rnd, () => effect(S, eff, null, { rnd, target: p, from: 'program' }));
  }
  if (t.fire && t.st === 'on') { t.hp -= 2; if (t.hp < 1) { t.st = 'out'; S.foes = S.foes.filter(i => i !== t.id); } tell(S, `${t.name} is burning: 2 HP.`, { by: t.id }); }
}
function strike(S, t, x, att, def, rnd, hit) { const a = check({ base: att.base, rnd }), d = check({ base: def.base, rnd }), ok = a.total > d.total, you = def.who === 'You'; tell(S, `${x.name} ${x.what || 'strikes'}${you ? '' : ` at ${def.who}`}${ok ? '.' : you ? ', and you dodge it.' : ', and misses.'}`, { fx: ok ? 'strike' : 'miss', by: t?.id || '', roll: { name: you ? 'Your defense' : def.who, ...face(d), ok: !ok, vs: { who: x.name, ...face(a) } } }); if (ok) hit(); }
function ownIce(S, pid, rnd) {
  const p = S.deck.find(x => x.id === pid), x = p && progOf(p), d = p && rezzed(p) && p.foe && defense(S, p.foe); if (!d) return; const a = check({ base: num(x.atk), rnd }), b = check({ base: d.base, rnd }), ok = a.total > b.total;
  tell(S, `Your ${x.name} goes for ${d.who}${ok ? '.' : ' and misses.'}`, { fx: ok ? 'mine' : 'miss', by: d.t.id, roll: { name: x.name, ...face(a), ok, vs: { who: d.who, ...face(b) } } }); if (ok) connects(S, { ...p, list: 'ice' }, d, rnd);
}
function myTurn(S, rnd) {
  S.round++; S.turn++; S.phase = 'me'; S.mode = ''; S.slid = false; const per = actionsAt(S.me.rank); S.left = S.fx.minus > 0 ? Math.max(Math.min(2, per), per - S.fx.minus) : per; S.fx.minus = 0; tell(S, `Round ${S.round}. Your Turn: ${S.left} NET Actions.`, { fx: 'turn' });
  if (S.me.hp < 1 && !S.camp) { const die = 1 + Math.floor(rnd() * 10), ok = die !== 10 && die + num(S.me.dsp) < num(S.me.ds, 5); S.me.dsp = num(S.me.dsp) + 1; toll(S, { save: ok, text: ok ? 'Held on at a Death Save' : 'Failed a Death Save' }); tell(S, `Mortally Wounded. Death Save: ${die}. ${ok ? 'You hold on.' : 'You don’t make it.'}`, { fx: ok ? 'turn' : 'hurt' }); if (!ok) over(S, 'dead'); }
}
/** Everybody in the queue who hasn't gone yet takes a Turn, and then it's the runner's again. */
function playOn(S, rnd) { while (S.phase === 'foes' && S.todo.length) { const id = S.todo.shift(); foeTurn(S, id, rnd); } if (S.phase === 'foes') myTurn(S, rnd); }

// ------------------------------------------------------------------ what anyone can do
/** Does the current program, once activated, do something else than run? */
export const kindOf = p => { const x = progOf(p); return p.list === 'ice' ? 'ice' : isAttacker(x) ? 'attacker' : 'runs'; };
/** Why a program can't be started now, or ''. */
export function stops(S, p) { const x = progOf(p); if (p.lost) return p.lost === 'saved' ? 'On the Backup Drive' : 'Destroyed'; if (p.on) return ''; if (p.used === S.round) return 'Used this Round'; if (p.spent) return 'Used up for this run'; if (x.fx?.single && S.deck.some(q => q !== p && q.ref === p.ref && q.on && !q.lost)) return 'A copy is running'; return ''; }
const NET = new Set(['in', 'out', 'run', 'stop', 'zap', 'backdoor', 'control', 'use', 'eye', 'path', 'cloak', 'slide', 'code', 'clean']);
/**
 * One thing done. Gives { S } changed, or { no: why it can't be }. The runner's:
 *   in | out (safely) | leave (out of range: unsafe) | end (the Turn) | go { to } | run { id, on (target), wait } | stop { id } | zap { on } | backdoor { id } | word { id, word }
 *   control { id } | use { id, text } | eye { id } | copy { id } | path | cloak | slide { id, to } | virus { text, dv, need } | code { n } | drop | clean { id } | meat { what: 'fire' | 'install' | 'scan' | 'other', text }
 * Every roll takes luck: how many points. The GM's start with gm-: play { id } | all | skip | auto { on } | show { id, on } | open { id } | set { id, f, n } | add { floor, thing } | gone { id } | node { id, text }
 *   | virus { dv, need } | left { n } | out { how } | say { text } | free | demon { ref }
 */
export function act(S0, a, rnd = Math.random) {
  const S = copy(S0), no = why => ({ no: why }), k = String(a.k || ''), f = here(S), t = a.id && (f?.things || []).find(x => x.id === a.id), dv = num(a.dv), roll = (name, what, against, more = {}) => mine(S, name, what, against, { luck: a.luck, rnd, ...more }), done = () => ({ S });
  if (k.startsWith('gm-')) return gm(S, k.slice(3), a, rnd); if (S.phase === 'out') return no('This run is over.');
  if (S.phase === 'ready') { if (k === 'meat' && a.what === 'scan') { const r = roll('Scanner', 'scanner', null); tell(S, 'Scanner: the higher this is, the more access points you find, and the farther off.', { roll: { ...r.roll, ok: null } }); return done(); } if (k !== 'in') return no('Jack in first.'); S.phase = 'me'; S.round = S.turn = 1; S.mode = 'net'; S.left = actionsAt(S.me.rank) - 1; tell(S, `You jack in to ${S.name}. ${S.me.goggles ? '' : 'Without Virtuality Goggles your body lies there as if Unconscious.'}`.trim(), { fx: 'in' }); for (const d of S.demons) { queue(S, d); tell(S, `${nameThing(d)} runs this place, and it knows you’re here.`, { fx: 'meet', by: d.id }); } return done(); }
  if (S.phase !== 'me') return no('Wait: it isn’t your Turn.'); if (NET.has(k)) { if (S.mode === 'meat') return no('You used your Meat Action this Turn.'); if (S.left < 1) return no('No NET Actions left this Turn.'); }
  const pay = (n = 1) => { S.mode = 'net'; S.left -= n; };
  switch (k) {
    case 'go': {
      const to = floorOf(S, a.to); if (!to || !((to.up === S.at) || (f && f.up === to.id))) return no('You can only go one floor at a time.'); if (to.up === S.at) { if (shut(f)) return no('The Password holds you here.'); if (held(S)) return no('Something holds you: you can’t go deeper yet.'); } enter(S, to, rnd); return done();
    }
    case 'backdoor': { if (t?.k !== 'password' || t.open) return no('There’s no Password to break here.'); pay(); const r = roll('Backdoor', 'backdoor', t.dv); if (r.ok) { t.open = true; S.acts.push(`Broke the Password on floor ${depth(S, S.at)}`); } tell(S, r.ok ? 'Backdoor: the wall comes down.' : 'Backdoor: the wall holds.', { roll: r.roll, gm: r.gm, fx: r.ok ? 'open' : 'fail', by: t.id }); return done(); }
    case 'word': { if (t?.k !== 'password' || t.open) return no('There’s no Password here.'); if (!t.word || t.word.trim().toLowerCase() !== String(a.word || '').trim().toLowerCase()) { tell(S, 'That isn’t the password.', { fx: 'fail', by: t.id, gm: `They tried “${String(a.word || '').slice(0, 60)}”` }); return done(); } t.open = true; S.acts.push(`Knew the password on floor ${depth(S, S.at)}`); tell(S, 'The right password. The wall opens without a sound.', { fx: 'open', by: t.id }); return done(); }
    case 'control': { if (t?.k !== 'node') return no('There’s no Control Node here.'); if (t.by === 'me') return no('It’s yours already.'); pay(); const r = roll('Control', 'control', t.by ? t.hold : t.dv); if (r.ok) { t.was = !!t.by; t.by = 'me'; t.hold = r.total; S.acts.push(`Took the Control Node on floor ${depth(S, S.at)}`); } tell(S, r.ok ? 'Control: the node is yours. Working it takes a NET Action each time, from any floor.' : 'Control: it doesn’t let you in.', { roll: r.roll, gm: r.gm, fx: r.ok ? 'open' : 'fail', by: t.id }); return done(); }
    case 'use': { const n = things(S).find(x => x.id === a.id && x.k === 'node' && x.by === 'me'); if (!n) return no('You don’t hold that Control Node.'); if (n.turned === S.round) return no('It has been used this Round.'); pay(); n.turned = S.round; const what = String(a.text || '').slice(0, 200); S.acts.push(`Worked ${n.text || nodeName(n)}${what ? `: ${what}` : ''}`); tell(S, `${n.text || nodeName(n)}: ${what || 'it does what you want'}.`, { fx: 'use', by: n.id }); return done(); }
    case 'eye': { const x = t?.k === 'file' ? t : things(S).find(y => y.id === a.id && y.k === 'file' && y.copied); if (!x) return no('There’s no File here.'); if (x.known) return no('You know what it is.'); pay(); const r = roll('Eye-Dee', 'eye-dee', x.dv); if (r.ok) x.known = true; tell(S, r.ok ? `Eye-Dee: ${x.text || 'it’s a dummy, with nothing in it worth having'}${x.eb ? ` Worth ${x.eb}eb.` : ''}` : 'Eye-Dee: the file stays shut.', { roll: r.roll, gm: r.gm, fx: r.ok ? 'open' : 'fail', by: x.id }); return done(); }
    case 'copy': { if (t?.k !== 'file') return no('There’s no File here.'); if (t.copied) return no('It’s on your deck already.'); t.copied = true; S.acts.push(`Copied the File on floor ${depth(S, S.at)}`); tell(S, 'Copied to your deck. That costs nothing.', { fx: 'copy', by: t.id }); return done(); }
    case 'path': {
      pay(); const r = roll('Pathfinder', 'pathfinder', null), C = r.total; let n = 0; const wall = x => x.things.some(y => y.k === 'password' && !y.open && y.dv > C), look = (x, left) => { for (const c of kids(S, x)) if (left > 0) { if (!c.seen) { c.seen = 1; n++; } if (!wall(c)) look(c.id, left - 1); } }; if (!f || !wall(f)) look(S.at, C);
      const old = S.marks.filter(m => !m.seen && C > num(m.cloak)); for (const m of old) m.seen = true; tell(S, `Pathfinder: ${n ? `${n} more ${n === 1 ? 'floor' : 'floors'} on your map` : 'nothing you didn’t know'}.${old.map(m => ` ${m.who || 'Somebody'} was here before you${m.acts?.length ? `: ${m.acts.join('; ')}` : ''}.${(m.viruses || []).map(v => ` They left a Virus: ${v.text}`).join('.')}`).join('')}`, { roll: { ...r.roll, ok: null }, fx: 'map' }); return done();
    }
    case 'cloak': { pay(); const r = roll('Cloak', 'cloak', null); S.cloak = Math.max(S.cloak, r.total); tell(S, `Cloak: whoever looks for your tracks has to beat ${S.cloak}.`, { roll: { ...r.roll, ok: null }, fx: 'map' }); return done(); }
    case 'slide': {
      const x = hunting(S).find(y => y.id === a.id); if (x?.k !== 'ice') return no(x ? 'Nobody slides away from that.' : 'It isn’t after you.'); if (S.slid) return no('One try a Turn.'); const to = floorOf(S, a.to), down = to && to.up === S.at; if (!to || !(down || f?.up === to.id)) return no('There’s no floor there to slide to.'); if (down && shut(f)) return no('You can’t slide past a Password.'); if (down && held(S)) return no('Something holds you: you can’t go deeper yet.');
      pay(); S.slid = true; const r = roll('Slide', 'slide', { base: num(get('ice', x.ref)?.per), who: nameThing(x) }); tell(S, r.ok ? `Slide: you lose ${nameThing(x)}. It lies in wait where you left it.` : `Slide: ${nameThing(x)} stays on you.`, { roll: r.roll, fx: r.ok ? 'slide' : 'fail', by: x.id }); if (r.ok) { S.foes = S.foes.filter(i => i !== x.id); x.st = 'wait'; const was = floorWith(S, x.id); if (was !== f) { was.things = was.things.filter(y => y.id !== x.id); f.things.push(x); } enter(S, to, rnd); } return done();
    }
    case 'zap': { const d = defense(S, a.on); if (!d || !targets(S).some(y => y.id === a.on)) return no('There’s nothing there to Zap.'); pay(); const r = roll('Zap', 'zap', { base: d.base, who: d.who }); tell(S, r.ok ? `Zap: you hit ${d.who}.` : `Zap: ${d.who} shrugs it off.`, { roll: r.roll, fx: r.ok ? 'mine' : 'fail', by: d.t.id }); if (r.ok) lose(S, d, rollDice('1d6', rnd).total); return done(); }
    case 'run': {
      const p = S.deck.find(x => x.id === a.id); if (!p || p.on) return no('That isn’t something you can start.'); const why = stops(S, p), x = progOf(p), kind = kindOf(p); if (why) return no(`${x.name}: ${why.toLowerCase()}.`);
      if (kind === 'attacker') { const d = defense(S, a.on); if (!d || !aims(S, p).some(y => y.id === a.on)) return no(onPeople(x) ? `${x.name} only works on Netrunners.` : `${x.name} needs a program to hit.`); pay(); p.used = S.round; if (x.fx?.oncePerRun) p.spent = true; const flak = d.t.k === 'runner' && d.t.on.some(i => d.t.rez[i] > 0 && get('programs', d.t.progs[i])?.fx?.zeroAtk), r = roll(x.name, 'attack', { base: d.base, who: d.who }, { extra: flak ? [] : [{ why: 'ATK', n: num(x.atk) }] }); tell(S, r.ok ? `${x.name} hits ${d.who}.` : `${x.name} misses ${d.who}.`, { roll: r.roll, fx: r.ok ? 'mine' : 'fail', by: d.t.id }); if (r.ok) connects(S, p, d, rnd); return done(); }
      if (kind === 'ice') { const fight = hunting(S).length > 0; if (a.wait) { if (fight) return no('You can’t leave ICE lying in wait in the middle of a fight.'); if (!S.at) return no('Go to a floor first.'); pay(); Object.assign(p, { on: true, rez: num(x.rez), used: S.round, at: S.at, foe: '' }); S.acts.push(`Left ${x.name} on floor ${depth(S, S.at)}`); tell(S, `${x.name} lies in wait on this floor for whoever comes next.`, { fx: 'up' }); return done(); }
        if (!aims(S, p).some(y => y.id === a.on)) return no(onPeople(x) ? `${x.name} only hunts Netrunners.` : `${x.name} only hunts programs.`); pay(); Object.assign(p, { on: true, rez: num(x.rez), used: S.round, at: '', foe: a.on }); S.foes = [`my:${p.id}`, ...S.foes.filter(i => i !== `my:${p.id}`)]; tell(S, `${x.name} is loose, and it goes for ${targets(S).find(y => y.id === a.on).name}. It strikes on its own Turn.`, { fx: 'up' }); return done(); }
      pay(); Object.assign(p, { on: true, rez: num(x.rez), used: S.round }); if (x.fx?.oncePerRun) p.spent = true; tell(S, `${x.name} is running.`, { fx: 'up' }); return done();
    }
    case 'stop': { const p = S.deck.find(x => x.id === a.id); if (!p?.on || p.lost) return no('It isn’t running.'); pay(); Object.assign(p, { on: false, rez: 0, at: '', foe: '' }); S.foes = S.foes.filter(i => i !== `my:${p.id}`); tell(S, `${progOf(p).name} is switched off.`); return done(); }
    case 'virus': { if (!atBottom(S)) return no('A Virus only takes hold on the lowest floor.'); const text = String(a.text || '').trim().slice(0, 400); if (!text) return no('Say what it should do.'); S.virus = { text, dv: S.camp ? 0 : Math.max(1, dv), need: S.camp ? 0 : Math.max(1, num(a.need, 1)), put: 0, ask: { dv, need: num(a.need) } }; tell(S, S.camp ? 'You sketch out a Virus. The GM says how hard it is and how long it takes.' : 'You start on a Virus.', { gm: `Virus: ${text}` }); return done(); }
    case 'drop': S.virus = null; return done();
    case 'code': { const v = S.virus; if (!v) return no('Say first what the Virus should do.'); if (!v.need) return no('The GM still has to say how hard it is.'); if (!atBottom(S)) return no('A Virus only takes hold on the lowest floor.'); const n = Math.min(S.left, v.need - v.put, Math.max(1, num(a.n, 1))); pay(n); v.put += n; if (v.put < v.need) { tell(S, `Writing the Virus: ${v.put} of ${v.need} NET Actions.`, { fx: 'code' }); return done(); } const r = roll('Virus', 'virus', v.dv); if (r.ok) { S.viruses.push({ id: nid(), text: v.text, dv: r.total }); S.acts.push(`Left a Virus: ${v.text}`); S.virus = null; } else v.put = 0; tell(S, r.ok ? `The Virus takes hold. Getting rid of it means beating ${r.total}.` : 'The code doesn’t work. All of it has to be done again.', { roll: r.roll, gm: r.gm, fx: r.ok ? 'open' : 'fail' }); return done(); }
    case 'clean': { if (!atBottom(S)) return no('It sits on the lowest floor.'); const m = S.marks.find(x => x.seen && (x.viruses || []).some(v => v.id === a.id)), v = m?.viruses.find(x => x.id === a.id); if (!v) return no('You haven’t found a Virus here.'); pay(); const r = roll('Virus', 'virus', v.dv); if (r.ok) { m.viruses = m.viruses.filter(x => x !== v); S.acts.push(`Destroyed a Virus: ${v.text}`); } tell(S, r.ok ? 'You take the Virus apart.' : 'The Virus stays where it is.', { roll: r.roll, gm: r.gm, fx: r.ok ? 'open' : 'fail' }); return done(); }
    case 'out': if (held(S)) return no('Something holds you: no safe way out yet.'); pay(); over(S, 'safe'); return done();
    case 'leave': thrown(S, '', rnd); return done();
    case 'meat': { if (S.mode) return no(S.mode === 'net' ? 'It’s NET Actions or a Meat Action, not both in one Turn.' : 'One Meat Action a Turn.'); S.mode = 'meat'; S.left = 0;
      if (a.what === 'fire') { S.fx.fire = false; tell(S, 'You beat out the flames.', { fx: 'block' }); } else if (a.what === 'install') { const l = S.deck.filter(p => p.lost === 'saved'); for (const p of l) Object.assign(p, { lost: '', on: false, rez: 0 }); tell(S, `Back on your deck: ${l.map(p => progOf(p).name).join(', ') || 'nothing'}.`, { fx: 'up' }); } else if (a.what === 'scan') { const r = roll('Scanner', 'scanner', null); tell(S, 'Scanner: the higher this is, the more access points you find, and the farther off.', { roll: { ...r.roll, ok: null } }); } else tell(S, `In the real world: ${String(a.text || 'you use your Action').slice(0, 200)}.`); return done(); }
    case 'end': if (S.fx.fire) { hurtMe(S, 2, 'On fire'); tell(S, 'Your clothes are burning: 2 HP.', { fx: 'hurt', n: 2 }); } if (S.fx.hold && S.turn >= S.fx.hold) { S.fx.hold = 0; tell(S, 'It lets go of you.'); } S.phase = 'foes'; S.todo = [...S.foes]; if (S.auto || !S.todo.length) playOn(S, rnd); return done();
    default: return no('That isn’t something you can do here.');
  }
}
export const nodeName = t => get('people', t.def)?.name || 'Control Node';

function gm(S, k, a, rnd) {
  const t = a.id && findThing(S, a.id), on = a.id && floorOf(S, a.id), ok = () => ({ S }), no = why => ({ no: why }), n = Math.round(num(a.n));
  if (k === 'play' || k === 'skip') { const id = a.id || S.todo[0]; if (S.phase === 'out') return no('This run is over.'); S.todo = S.todo.filter(i => i !== id); if (k === 'play' && id) foeTurn(S, id, rnd); if (S.phase === 'foes' && !S.todo.length) myTurn(S, rnd); return ok(); }
  if (k === 'all') { if (S.phase !== 'foes') return no('It’s the Netrunner’s Turn.'); playOn(S, rnd); return ok(); } if (k === 'auto') { S.auto = !!a.on; if (S.auto && S.phase === 'foes') playOn(S, rnd); return ok(); }
  if (k === 'show' && on) { on.seen = a.on ? Math.max(1, on.seen) : on.id === S.at ? 2 : 0; return ok(); } if (k === 'open' && t?.k === 'password') { t.open = true; tell(S, 'The wall opens for you.', { fx: 'open', by: t.id }); return ok(); }
  if (k === 'set') { if (a.id === 'me' && a.f === 'hp') { const d = S.me.hp - n; S.me.hp = n; if (d) toll(S, { hp: d, text: d > 0 ? 'Hurt during a netrun' : 'Healed during a netrun' }); return ok(); } if (!t || !['rez', 'dv', 'hp', 'eb'].includes(a.f)) return no('That can’t be changed.'); t[a.f] = Math.max(0, n); if (['rez', 'hp'].includes(a.f)) { if (!t[a.f]) { t.st = 'out'; S.foes = S.foes.filter(i => i !== t.id); tell(S, `${nameThing(t)} is Derezzed.`, { fx: 'derezz', by: t.id }); } else if (t.st === 'out') t.st = 'wait'; } return ok(); }
  if (k === 'text' && t) { t.text = String(a.text || '').slice(0, 1000); return ok(); }
  if (k === 'add') { const f = floorOf(S, a.floor), x = a.thing || {}; if (!f || !KINDS[x.k]) return no('There’s no such floor.'); const made = begin({ floors: [{ id: 'x', up: '', things: [x] }] }, { me: { rank: 1 }, parts: [] }, { rnd }).floors[0].things[0]; f.things.push(made); if (f.id === S.at && ['ice', 'runner'].includes(made.k) && ['me', 'foes'].includes(S.phase)) meet(S, made, rnd); return ok(); }
  if (k === 'demon') { const x = get('demons', a.ref); if (!x) return no('No such Demon.'); const d = { id: nid(), k: 'demon', ref: x.id, rez: num(x.rez), st: 'on' }; S.demons.push(d); if (S.phase !== 'ready') { queue(S, d); tell(S, `${x.name} wakes up. It knows you’re here.`, { fx: 'meet', by: d.id }); } return ok(); }
  if (k === 'gone' && t) { for (const f of S.floors) f.things = f.things.filter(x => x.id !== t.id); S.demons = S.demons.filter(x => x.id !== t.id); S.foes = S.foes.filter(i => i !== t.id); S.todo = S.todo.filter(i => i !== t.id); if (S.phase === 'foes' && !S.todo.length) myTurn(S, rnd); return ok(); }
  if (k === 'node' && t?.k === 'node') { if (t.turned === S.round && S.round) return no('That node has been used this Round.'); const d = S.demons.find(x => x.id === t.by), r = check({ base: num(get('demons', d?.ref)?.combat || get('people', t.def)?.combat), rnd }); t.turned = S.round; tell(S, `${t.text || nodeName(t)} goes off in the real world.`, { fx: 'use', secret: !S.floors.some(f => f.seen && f.things.includes(t)), gm: `Attack ${r.total}${a.text ? `: ${a.text}` : ''}` }); return ok(); }
  if (k === 'virus' && S.virus) { S.virus.dv = Math.max(1, num(a.dv, 1)); S.virus.need = Math.max(1, num(a.need, 1)); tell(S, `The GM: that Virus takes ${S.virus.need} NET ${S.virus.need === 1 ? 'Action' : 'Actions'}.`); return ok(); }
  if (k === 'left') { S.left = Math.max(0, Math.min(20, n)); if (S.left) S.mode = 'net'; return ok(); } if (k === 'free') { S.fx.hold = 0; S.fx.fire = false; tell(S, 'Whatever had you lets go.'); return ok(); } if (k === 'say') { tell(S, String(a.text || '').slice(0, 600), { fx: 'say' }); return ok(); }
  if (k === 'out') { if (a.how === 'unsafe') thrown(S, 'Something', rnd); else over(S, 'safe'); return ok(); } return no('That isn’t something to change here.');
}

// ------------------------------------------------------------------ what the runner may know
const shownThing = (S, t, seen) => {
  const at = seen === 2, x = { id: t.id, k: t.k, name: nameThing(t) }; if (t.k === 'ice' || t.k === 'demon') return { ...x, ref: t.ref, ...(at ? { rez: t.rez, st: t.st, ...(t.text ? { text: t.text } : {}), ...(t.stuck ? { stuck: true } : {}) } : { st: 'wait' }) };
  if (t.k === 'runner') return at ? { ...x, hp: t.hp, max: t.max, st: t.st, on: t.progs.flatMap((r, i) => (t.rez[i] > 0 ? [{ id: `${t.id}/${i}`, ref: r, rez: t.rez[i] }] : [])) } : { ...x, name: 'Netrunner', st: 'wait' };
  if (!at) return x; if (t.k === 'password') return { ...x, open: t.open, ...(t.open ? { dv: t.dv, ...(t.text ? { text: t.text } : {}) } : {}) }; if (t.k === 'file') return { ...x, known: t.known, copied: t.copied, ...(t.known ? { dv: t.dv, text: t.text, eb: t.eb } : {}) };
  if (t.k === 'node') return { ...x, what: t.text || nodeName(t), def: t.def, by: t.by === 'me' ? 'me' : t.by ? 'demon' : '', turned: t.turned, ...(t.by === 'me' ? { hold: t.hold } : {}) }; return x;
};
/** The run as the Netrunner's own browser gets it. Nothing in here tells of a floor they haven't found, how many there are, or a number they haven't beaten. */
export function view(S) {
  const seen = S.floors.filter(f => f.seen).map(f => ({ id: f.id, up: S.floors.some(x => x.id === f.up && x.seen) ? f.up : '', n: depth(S, f.id), seen: f.seen, ways: kids(S, f.id).filter(c => c.seen || (f.seen === 2 && !shut(f))).map(c => c.id), things: f.things.map(t => shownThing(S, t, f.seen)) }));
  const first = !S.at && S.phase === 'me' ? kids(S, '').map(f => f.id) : [], m = S.me;
  return { phase: S.phase, how: S.how, floor: S.at, first, seen, demons: S.phase === 'ready' ? [] : S.demons.map(d => shownThing(S, d, 2)), low: atBottom(S), round: S.round, turn: S.turn, left: S.left, per: actionsAt(m.rank), mode: S.mode, slid: S.slid, foes: S.foes.filter(i => i.startsWith('my:') || findThing(S, i)?.st === 'on'), todo: S.todo.length, auto: S.auto, camp: S.camp,
    me: { id: m.id, name: m.name, rank: m.rank, hp: m.hp, max: m.max, off: m.off, luck: m.luck, goggles: m.goggles }, deck: S.deck, hard: S.hard, fx: { fire: S.fx.fire, held: held(S), until: held(S) ? S.fx.hold - S.turn + 1 : 0, minus: S.fx.minus, low: S.fx.low },
    acts: S.acts, cloak: S.cloak, virus: S.virus ? { text: S.virus.text, need: S.virus.need, put: S.virus.put } : null, viruses: S.viruses, found: S.marks.filter(x => x.seen).map(x => ({ id: x.id, who: x.who, viruses: (x.viruses || []).map(v => ({ id: v.id, text: v.text })) })), log: S.log.filter(l => !l.secret).map(({ gm: _, ...l }) => l).slice(-40), tolls: S.tolls };
}

/** What a run did to a character, put in once each: Hit Points, LUCK, programs that are gone, files. { ch, n } n: how many were new. */
export function settleTolls(c, tolls, { give, note }) {
  let ch = copy(fresh(c)), n = 0; const had = new Set(ch.tolls || []); for (const t of tolls || []) {
    if (had.has(t.id)) continue; n++; had.add(t.id); if (t.hp) { ch.lost = Math.max(0, ch.lost + t.hp); if (t.hp > 0) ch.stable = false; } if (t.luck) ch.luck += t.luck; if (t.save !== undefined) { ch.dsp++; if (!t.save) ch.dead = true; }
    if (t.gone) { const g = ch.gear.find(x => x.id === String(t.gone).split('~')[0]); if (g && num(g.n, 1) > 1) g.n--; else ch.gear = ch.gear.filter(x => x !== g); } for (const p of t.put || []) ch = give(ch, 'gear', 'net-file', { name: p.name, ...(p.eb ? { worth: p.eb } : {}) }); if (t.text) ch = note(ch, t.hp ? `${t.text}: ${t.hp > 0 ? `${t.hp} HP lost` : `${-t.hp} HP back`} in the NET` : t.text);
  }
  ch.tolls = [...had].slice(-200); return { ch, n };
}
/** The character as they are now, into the run: somebody may have shot them meanwhile. */
export function syncMe(S, c) { const v = derived(c), had = new Set(c.tolls || []), late = S.tolls.filter(t => !had.has(t.id)), sum = k => late.reduce((a, t) => a + num(t[k]), 0); return { ...S, me: { ...S.me, hp: v.hp - sum('hp'), max: v.max, off: v.actions, luck: Math.max(0, v.luck - sum('luck')), ds: v.ds, dsp: v.dsp } }; }
