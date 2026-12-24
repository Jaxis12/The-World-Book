// The Sixth Banner: the owner's own expansion (player-made, never official). The crew founds its own faction and leads it through
// 10 levels (their names and results are the pack's). Locations make supplies; the end of
// a cycle allocates them, takes over what was paid for, and makes one rival or political roll; sieges, treaties, pacts, betrayals,
// missions of the faction's Work, faction quests, special stock, the ten signature crew roles.
// Everything the expansion says is read from its pack at run time (AP.banner, its tables, rules and house rules): nothing of it is here.
// Nothing shows on a voyage until the crew founds a faction (a small "Found your own faction" box after the first Settlement).
// Saved on the voyage: d.banner (the pack's banner.track shape, plus what the site keeps: sup, roll, plea, trouble, held, defended ...).
// Everyone aboard can press the buttons: whoever runs the voyage changes it at once; a crewmate's page runs the same code, pays from
// its own sheet and sends the rest as an act (op 'bn'), which the runner's page replays with the same dice (applyAct), as expand.js does.
import { esc } from '../../js/shared/text.js';
import { newId } from '../../js/shared/saved.js';
import { AP, get, md, FACTIONS, STATS, cost as costText } from './data.js';
import { onTable, fits } from './dice.js';
import { hexes, near, ringOf, toward } from './map.js';
import { rulerOf, tileNames } from './art.js';
import { newFight, fightChoices, ours, state as fightState } from './fight.js';
import { statOf } from './crew.js';
import { empty, rowOffers, isEmpty } from './effects.js';
import * as K from './exkit.js';
import { factionFight, isBase, typeOf, mapDone } from './campaign.js';

const { key, fname, unlink, opts } = K;
export const B = () => AP.banner || null;
export const bannerOn = () => !!B();
const T = id => get('tables', id);
const rowOf = (tid, i) => T(tid)?.rows?.[i] || null;
const cycOf = v => v?.d?.cycle || 0;
export const bn = v => v?.d?.banner || null;
export const founded = v => !!bn(v)?.founded;
const fresh = () => JSON.parse(JSON.stringify(B()?.track || {}));
const plain = s => unlink(String(s || '')).replace(/\*/g, '');
/** The house rules this module uses: a small link to the House rules page, so the owner can see where each one applies. */
/** A link to a house rule, named by its topic (two side by side never read "house rule house rule"). */
const house = id => { const h = get('house', id); return h ? ` <a class="ap-bnhouse" href="#/ap/rules/house" title="${esc(h.rule || '')}">${h.ruling || /owner[’']s ruling/i.test(h.rule || '') ? 'owner’s ruling' : 'house rule'}: ${esc(String(h.topic || '').toLowerCase())}</a>` : ''; };
const ruleA = (id, label) => (get('rules', id) ? `<a href="#/ap/rules/${id}">${esc(label || get('rules', id).title)}</a>` : '');
/** Names read from the pack at run time (never written here): a table's or rule's own title. */
const tname = (tid, fb) => plain(T(tid)?.name || fb).replace(/^Level \d+:\s*/, '').trim() || fb;
const rname = (row, fb = 'that result') => plain(row?.name || fb) || fb;
const RT = (id, fb) => get('rules', id)?.title || fb;
const GW = () => tname(LEVEL(9)?.table, 'the level 9 work'), LG = () => tname(B()?.win?.legacy, 'the ending'), RK = () => RT('banner-reckoning', 'the level 9 story'), HL = () => RT('banner-first-haul', 'the hideout’s supplies');
// colours that can't be mistaken for the six on the map (the five factions' and the neutral teal-green); older picks that clashed are shown as the nearest of these
export const COLOURS = [['#b06cff', 'Violet'], ['#ff4fd8', 'Magenta'], ['#f2f2f2', 'White'], ['#3d5cff', 'Royal blue'], ['#a8b3c7', 'Silver']];
const OLD_COLOUR = { '#12b48c': '#b06cff', '#ff9f1c': '#ff4fd8', '#9be15d': '#f2f2f2', '#c08a5a': '#a8b3c7', '#ff7ac8': '#ff4fd8', '#4f7cff': '#3d5cff' };
export const colourOf = v => { const c = String(bn(v)?.colour || '').toLowerCase(); return OLD_COLOUR[c] || (COLOURS.some(x => x[0] === c) ? c : COLOURS[0][0]); };

// ------------------------------------------------------------------ the map: hexes, kinds, distances
const kindAt = e => (!e || e.hidden || e.kind === 'unknown' ? '' : e.kind || '');
const stepsHave = (e, ids) => (e?.steps || []).some(st => ids.some(p => st.table === p || String(st.table).startsWith(`${p}-`)));
/** Hexes apart on the star map (the star is 0). */
export function dist(a, b) {
  if (a === b) return 0; let seen = new Set([a]), edge = [a];
  for (let d = 1; d < 12; d++) { const next = []; for (const n of edge) for (const m of [...near(n), ...(n ? [] : [])]) { if (m === b) return d; if (!seen.has(m)) { seen.add(m); next.push(m); } } edge = next; }
  return 99;
}
const hexAt = (v, s, n) => v.d.hexes?.[key(s, n)] || null;
const allHex = () => hexes().map(h => h.n);
/** How many moons a planet hex has, from its shape ("Two Moons" → 2). */
export function moonsOf(e) {
  const names = [...tileNames(e), ...(e?.steps || []).map(st => rowOf(st.table, st.at)?.name || '')].join(' ');
  const m = /\b(one|two|three|four|\d)\s+moons?\b/i.exec(names); if (!m) return 0;
  return { one: 1, two: 2, three: 3, four: 4 }[m[1].toLowerCase()] || Number(m[1]) || 0;
}
/** For a new Settlement's faction roll (the Exploration Roll): the rows of factions that are gone, to roll again (book: a gone faction gets
 *  no new Settlement). [] without a faction of your own. */
export function goneRows(v, tid) {
  if (tid !== 'settlement-faction' || !founded(v)) return []; const t = T(tid); if (!t) return [];
  const g = FACTIONS.filter(f => gone(v, f)); return g.length ? t.rows.map((r, i) => (g.includes(rulerOf({ steps: [{ table: tid, at: i }] })) ? i : -1)).filter(i => i >= 0) : [];
}
/** The Settlement faction roll, as for a new Settlement: { f, n } (gone factions are rolled again). */
function rollFaction(v, rng, skip = []) {
  const t = T('settlement-faction'); if (!t) { const list = FACTIONS.filter(f => !skip.includes(f)); return { f: list[Math.floor(rng(list.length || 1) - 1)] || '', n: 0 }; }
  for (let i = 0; i < 30; i++) { const r = onTable(t, [], rng), f = rulerOf({ steps: [{ table: t.id, at: r.at }] }); if (f && !skip.includes(f)) return { f, n: r.n }; }
  return { f: '', n: 0 };
}

// ------------------------------------------------------------------ the crew's Favor, alliances, enemies, gone
/** The crew's Favor with a faction (house rule: the lowest of the living Spacefarers aboard, as the site does for hostile encounters),
 *  with the alliance limits: a pact brother never below 10, a betrayed faction never above -1. */
/** Everyone aboard: the copies the crew sees, with the fresher sheets a page last passed in (its own). */
const SEEN = new Map();
const note = (v, sheets) => { if (v?.id && sheets?.length) SEEN.set(v.id, sheets); };
/** The Spacefarers of this voyage who are dead (their saved sheets say so): a page's older copy of one never counts as aboard. */
const deadIds = v => { try { return new Set((K.crewAll ? K.crewAll(v) : []).filter(c => !K.alive(c)).map(c => String(c.id))); } catch { return new Set(); } };
export function aboard(v) { const m = new Map(), dead = deadIds(v); for (const c of K.crewCopies(v)) m.set(String(c.id), c); for (const c of SEEN.get(v?.id) || []) m.set(String(c.id), c); return [...m.values()].filter(c => K.alive(c) && !dead.has(String(c.id))); }
/** Favor runs from -10 to 10 (the core track), everywhere; only the betrayal rule caps it lower. */
export const FAVOR_MIN = -10, FAVOR_MAX = 10;
const clampF = x => Math.max(FAVOR_MIN, Math.min(FAVOR_MAX, Number(x) || 0));
/** The owner's open question (2026-12-24): do the level results' Favor losses wait until the hideout is built? Kept as written for now
 *  (false: they count at once). true: a level's Favor losses before the hideout stands are held, and come when it is built. */
export const LEVEL_FAVOR_LOSSES_WAIT = false;
export function crewFavor(v, f, sheets = aboard(v)) {
  const list = (sheets || []).filter(K.alive), b = bn(v); let n = list.length ? clampF(Math.min(...list.map(c => Number(c.favor?.[f]) || 0))) : 0;
  if (b?.allies?.[f]?.kind === 'pact') n = Math.max(n, B()?.alliances?.pact?.floor ?? 10);
  if ((b?.betrayed || []).includes(f)) n = Math.min(n, B()?.alliances?.betrayal?.cap ?? -1);
  return n;
}
/** The sheets aboard as a Settlement's door sees them: the freshest copies, each one's Favor with the pact floor and betrayal cap. */
export const doorSheets = v => aboard(v).map(c => ({ ...c, favor: { ...(c.favor || {}), ...Object.fromEntries(FACTIONS.map(f => [f, crewFavor(v, f, [c])])) } }));
/** 'pact', 'treaty' or '' (a treaty ends when Favor goes below 0). */
export function allyOf(v, f, sheets) {
  const a = bn(v)?.allies?.[f]; if (!a) return ''; if (a.kind === 'pact') return 'pact';
  return a.kind === 'treaty' && crewFavor(v, f, sheets) >= 0 ? 'treaty' : '';
}
export const allies = (v, sheets) => FACTIONS.filter(f => allyOf(v, f, sheets));
/** The Settlements (and Bases) a faction holds that the crew has found, in system s (every system: s = null). Own ones don't count. */
function holdings(v, f, s = null) {
  const out = [], own = new Set(ownList(v).filter(l => ['settlement', 'base'].includes(l.kind)).map(l => key(l.s, l.h)));
  for (const [k, e] of Object.entries(v.d.hexes || {})) { const [s0, n] = k.split(':').map(Number); if (s !== null && s0 !== s) continue; if (own.has(k)) continue;
    const claim = v.d.claims?.[k], who = FACTIONS.includes(claim) ? claim : kindAt(e) === 'settlement' ? rulerOf(e) || e.faction || '' : '';
    if (who === f) out.push({ s: s0, n, e }); }
  for (const [k, c] of Object.entries(v.d.claims || {})) { if (c !== f || out.some(x => key(x.s, x.n) === k) || own.has(k)) continue; const [s0, n] = k.split(':').map(Number); if (s === null || s0 === s) out.push({ s: s0, n, claimed: true }); }
  for (const [pk, c] of Object.entries(bn(v)?.held || {})) { if (c !== f) continue; const [s0, n] = pk.split(':').map(Number); if (s === null || s0 === s) out.push({ s: s0, n, fallen: true }); }
  return out;
}
/** Found: the crew has seen one of its Settlements (or Bases) or claimed hexes, or taken a Settlement from it. Being attacked by it, or
 *  beating its people somewhere, doesn't find it (a faction you haven't found is only hidden, and can't be gone). */
export const foundF = (v, f) => (bn(v)?.found || []).includes(f) || holdings(v, f).some(x => !x.fallen && !x.claimed) || ownList(v).some(l => l.from === f && ['settlement', 'base'].includes(l.kind));
/** Gone: found, and it holds no Settlement and no claimed hex (Campaign Mode: once its Base has appeared, no Base anywhere and nothing here).
 *  A destroyed flagship (the fan Flagship report) makes it gone too. */
export function gone(v, f) {
  if ((bn(v)?.back || []).includes(f)) return false;      // brought back by story (a hand tool)
  if (v.d.flagships?.[f]?.down !== undefined && v.d.kind !== 'campaign') return true;
  if ((bn(v)?.gone || []).includes(f)) return true;
  if (v.d.kind === 'campaign') {
    const bases = (v.d.sys || []).flatMap((y, s) => (typeOf(v, s)?.bases || []).map(n => ({ s, n, f: v.d.claims?.[key(s, n)] })));
    if (!bases.some(b => b.f === f) && !(bn(v)?.baseSeen || []).includes(f)) return false;
    return !bases.some(b => b.f === f) && !holdings(v, f, v.d.s || 0).length;
  }
  return foundF(v, f) && !holdings(v, f).length && !ownList(v).some(l => l.from === f && l.how === 'buy');      // buying never makes a faction gone
}
/** The enemies: every faction at Favor -1 or lower that isn't gone, met or not, in Campaign Mode too (owner's ruling 2026-12-24: unmet
 *  factions can attack, so the rival roll counts them all). */
export function enemies(v, sheets) {
  return FACTIONS.filter(f => crewFavor(v, f, sheets) < 0 && !gone(v, f));
}
/** Who may attack in a rival roll (owner's ruling 2026-12-24): any faction you have no treaty or pact with, whatever its Favor (friendly
 *  ones too: factions are loose collectives, and some of their people may still attack), met or not; never a gone one. The rival roll
 *  itself (instead of the political roll) still needs an enemy at -1 or lower, and the +1 per enemy after the first counts only those. */
export function attackers(v, sheets) {
  return FACTIONS.filter(f => !allyOf(v, f, sheets) && !gone(v, f));
}

// ------------------------------------------------------------------ locations and supplies
export const ownList = v => bn(v)?.locations || [];
/** The locations in the order taken (their numbers), in system s (the rest are quiet). */
export const ownHere = (v, s = v.d.s || 0) => ownList(v).filter(l => (l.s || 0) === s);
export const numOf = (v, id) => ownHere(v).findIndex(l => l.id === id) + 1;
export const pkOf = (s, h, kind, sat = 0) => `${s}:${h}:${kind === 'moon' ? `m${sat}` : kind}`;
export const ownAt = (v, s, h) => ownList(v).filter(l => (l.s || 0) === s && l.h === h);
export const ownSettlement = (v, s, h) => ownAt(v, s, h).find(l => ['settlement', 'base'].includes(l.kind)) || null;
export const hideout = (v, s = v.d.s || 0) => ownList(v).find(l => l.kind === 'hideout' && (l.s || 0) === s) || null;
export const anyHideout = v => ownList(v).some(l => l.kind === 'hideout');
/** Level-table benefits are on while a hideout stands (house rule: an overrun hideout in this system turns them off). */
export const benefitsOn = v => anyHideout(v) && !hideout(v)?.overrun;
const KINDS = () => B()?.locations?.kinds || {};
/** A kind's supplies and costs. An outpost (owner's ruling 2026-12-24, no moon found) costs and makes what a moon does. */
const kindRow = k => KINDS()[k === 'outpost' ? 'moon' : k] || {};
const moonLike = l => l?.kind === 'moon' || l?.kind === 'outpost';
const kindName = k => ({ hideout: 'Hideout', moon: 'Moon', planet: 'Planet', settlement: 'Settlement', base: 'Base', outpost: 'Outpost' }[k] || k);
export const resultOf = (v, n) => (bn(v)?.results || []).find(r => r.level === n) || null;
export const resultRow = (v, n) => { const r = resultOf(v, n); return r ? rowOf(r.table, r.at) : null; };
const greatWorkOn = v => (bn(v)?.greatWork?.paid || 0) >= 3;
/** The standing benefits that are on now: [{ n (level), row, hook }]. */
export function standing(v) {
  if (!founded(v) || !benefitsOn(v)) return [];
  return (bn(v).results || []).filter(r => r.level !== 9 || greatWorkOn(v)).map(r => ({ n: r.level, row: rowOf(r.table, r.at) })).filter(x => x.row?.hook).map(x => ({ ...x, hook: x.row.hook }));
}
const hooks = (v, when, test = () => true) => standing(v).filter(x => x.hook.when === when && test(x.hook));
/** What a hired crewmate costs a cycle: the book's fee, or less with your Law (level 8 result 10 of the expansion). */
export const upkeepOf = (v, fee) => { const h = founded(v) ? hooks(v, 'upkeep', x => Number.isFinite(Number(x.hired)))[0] : null; return h ? Math.min(fee, Number(h.hook.hired)) : fee; };
export const workOf = v => resultRow(v, 4)?.work || '';
/** Supplies a location makes this cycle: none in its first cycle, while besieged, with trouble at home, overrun, or in another system. */
export function made(v, l, c = cycOf(v)) {
  const b = bn(v); if (!l || (l.s || 0) !== (v.d.s || 0) || l.overrun || (l.c ?? -1) >= c) return 0;
  if (b?.siege?.loc === l.id || b?.trouble?.loc === l.id) return 0;
  let n = Number(kindRow(l.kind).supplies) || 0;
  for (const x of hooks(v, 'supplies')) if ((x.hook.where === 'homeworld' && l.homeworld) || (x.hook.where === 'moons' && moonLike(l))) n += Number(x.hook.plus) || 0;
  return n;
}
/** This cycle's supplies: { c, kept: { location id: n }, x (not at a location: a mission's reward), spent: [{ what, n }] }. */
export function supplies(v) {
  const b = bn(v), c = cycOf(v); if (b?.sup?.c === c) return b.sup;
  const kept = {}; for (const l of ownList(v)) { const m = made(v, l, c); if (m) kept[l.id] = m; }
  const nx = b?.supNext?.c === c ? Number(b.supNext.n) || 0 : 0;      // a mission's supplies that came after this cycle's lock (house default)
  return { c, kept, x: nx, spent: [] };
}
export const supplyTotal = sup => (Number(sup.x) || 0) + Object.values(sup.kept || {}).reduce((a, n) => a + (Number(n) || 0), 0);

// ------------------------------------------------------------------ levels
const LEVEL = n => (B()?.levels || []).find(l => l.n === n) || null;
const planets = v => ownList(v).filter(l => l.kind === 'planet');
const mapAll = v => (v.d.kind === 'campaign' ? [0, 1, 2] : [v.d.s || 0]).every(s => mapDone(v, s)?.done);
/** Political events settled so far (older voyages kept only a yes/no). */
const polCount = b => (Number.isFinite(b?.polN) ? b.polN : b?.politicalSettled ? 1 : 0);
/** What the faction has done so far, for the level checks: { sieges, pol, missions, wins } (counted as they were at a moment). */
const deeds = b => ({ sieges: Number(b?.siegeBrokenInPerson) || 0, pol: polCount(b), missions: Number(b?.missions?.done) || 0, wins: { ...(b?.wins || {}) } });
/** One requirement of level n: { ok, text, manual (a story step with its own button) }. Owner's ruling 2026-12-24: after a full death
 *  (b.since) every count starts again from zero, so only what is done after it counts (new places taken, new missions, new sieges broken,
 *  new treaties); the hideout still standing counts. A one-off deed (break a siege in person, settle a political event) counts only when
 *  done after the level before was reached (b.marks). */
function check(v, c, sheets, n = 0) {
  const b = bn(v) || {}, S = b.since || null, old = new Set(S?.locs || []), own = ownList(v).filter(l => l.kind === 'hideout' || !old.has(l.id)), late = S ? ' since the full death' : '';
  const prev = b.marks?.[n - 1] || null, base = k => Math.max(Number(S?.[k]) || 0, Number(prev?.[k]) || 0), now = deeds(b);
  if (c.founded) return { ok: founded(v), text: 'Found your faction' };
  if (c.follower) return { ok: !!b.follower, text: S ? 'A new first follower (the old one is gone with the full death)' : 'Your first follower', manual: 'follower' };
  if (c.haul) { const k = cargoSources(v.d.ship).length, hand = handSupplies(v.d.ship), story3 = (b.level || 0) >= 3 || Number(b.due) === 3;
    return { ok: k >= c.haul || anyHideout(v) || story3, text: `${HL()}: ${anyHideout(v) ? 'done (your hideout stands)' : story3 ? 'level 3 was reached by story: the hideout needs no supplies' : `${Math.min(c.haul, k)} of ${c.haul} supplies in the Cargo Hold, each from a different source${hand ? ` (${hand} added by hand on the cargo list don’t count: use the hand tool “A supply by story”, with its why)` : ''}`}` }; }
  if (c.hideout) return { ok: anyHideout(v), text: anyHideout(v) ? 'Build your hideout (it stands)' : 'Build your hideout' };
  if (c.locations) return { ok: own.length >= c.locations, text: `Own ${c.locations} locations (the hideout counts${S ? '; others only if taken since the full death' : ''}): ${own.length}` };
  if (c.missions) { const m = now.missions - (Number(S?.missions) || 0); return { ok: m >= c.missions, text: `Finish ${c.missions} missions of your Work${late}: ${m}` }; }
  if (c.planets) { const p = own.filter(l => l.kind === 'planet').length; return { ok: p >= c.planets, text: `Own ${c.planets === 1 ? 'a planet' : `${c.planets} planets`}${late}: ${p}` }; }
  if (c.siegeBrokenInPerson) { const k = now.sieges - base('sieges'); return { ok: k >= c.siegeBrokenInPerson, text: `Break a siege in person${prev || S ? ' (since the level before)' : ''}` }; }
  if (c.politicalSettled) { const k = now.pol - base('pol'); return { ok: k >= 1, text: `Settle a political event (5–8 or 10) without losing Favor${prev || S ? ' (since the level before)' : ''}` }; }
  if (c.warsWon) { const w = FACTIONS.filter(f => (Number(now.wins[f]) || 0) - (Number(S?.wins?.[f]) || 0) >= 3), best = Math.max(0, ...FACTIONS.map(f => (Number(now.wins[f]) || 0) - (Number(S?.wins?.[f]) || 0)));
    const ok = S ? w.length >= c.warsWon : (b.wars || []).length >= c.warsWon, nw = S ? w.length : (b.wars || []).length; return { ok, text: `Win a war (beat one faction 3 times${late}): ${nw ? `${nw} won` : `best ${Math.min(3, best)} of 3`}` }; }
  if (c.alliances) { const al = allies(v, sheets).filter(f => !S || (Number(b.allies?.[f]?.c) || 0) > S.c || !(S.allies || []).includes(f)); return { ok: al.length >= c.alliances, text: `Sign a treaty (a pact counts)${late}` }; }
  if (c.settlements) return { ok: own.some(l => ['settlement', 'base'].includes(l.kind)), text: `Own a Settlement${late}` };
  if (c.reckoning) return { ok: !!b.reckoning, text: `Play ${RK()}`, manual: 'reckoning' };
  if (c.mapDone) return { ok: mapAll(v), text: v.d.kind === 'campaign' ? 'Explore every hex of all three systems' : 'Explore every hex' };
  if (c.everyFaction) { const left = FACTIONS.filter(f => !allyOf(v, f, sheets) && !gone(v, f)); return { ok: !left.length, text: `Each of the five factions your ally or gone${left.length ? ` (not yet: ${left.map(fname).join(', ')})` : ''}` }; }
  if (c.any) { const parts = c.any.map(x => check(v, x, sheets, n)); return { ok: parts.some(p => p.ok), text: parts.map(p => p.text).join(', or '), manual: parts.find(p => p.manual)?.manual }; }
  return { ok: false, text: '?' };
}
export const checksOf = (v, n, sheets) => (LEVEL(n)?.checks || []).map(c => check(v, c, sheets, n));
/** The level reached whose result isn't rolled or chosen yet (owner's ruling 2026-12-24: a level whose requirements are met is reached at
 *  once, and its roll or choice opens), or 0. */
export const dueLevel = v => { const b = bn(v), n = Number(b?.due) || 0; return n && !resultOf(v, n) ? n : 0; };
export const levelReady = (v, n, sheets) => !!LEVEL(n) && checksOf(v, n, sheets).every(c => c.ok);
export const nextLevel = v => (bn(v)?.level || 0) + 1;

// ------------------------------------------------------------------ end of the cycle: step 3
/** Why step 3 (the rival or political roll) is skipped this cycle ('' when it isn't). */
export function skipWhy(v) {
  const b = bn(v); if (!b?.founded) return 'No faction yet.';
  const h = hideout(v); if (!h) return 'No hideout in this system yet.';
  if (h.overrun) return 'Your hideout is overrun: retake it first.';
  if (ownHere(v).length < 2) return 'Your hideout is the only location you own in this system.';
  if (b.siege) return 'One of your locations is under siege.';
  if (b.trouble) return 'One of your locations has trouble at home.';
  if ((b.calm ?? -1) >= cycOf(v)) return `A calm: no rival or political roll until the end of cycle ${b.calm}.`;
  return '';
}
/** Why the ship can't move on to the next cycle yet ('' when it can): step 3 must be rolled, and what it brings settled, first (the
 *  end of the cycle can't be skipped by moving). */
export function moveWhy(v) {
  const b = bn(v); if (!b?.founded || !anyHideout(v)) return ''; const c = cycOf(v), r = b.roll?.c === c ? b.roll : null, gm = v.d.mode === 'gm';
  const who = gm ? 'the game master' : 'anyone aboard';
  if (!r && !skipWhy(v)) return `First the end of cycle ${c}: ${b.name}’s ${enemies(v).length ? 'rival' : 'political'} roll (step 3) isn’t made yet. ${who === 'anyone aboard' ? 'Roll it' : 'The game master rolls it'} on the end-of-cycle panel, then move.`;
  if (r?.kind === 'rival' && !r.done) return `First settle the rival roll on the end-of-cycle panel (${!r.by && (r.two || []).length > 1 ? 'choose which rival you face, then ' : ''}“Does it hold?”).`;
  if (r?.kind === 'political' && !r.done && ['quarrel', 'rumour', 'trade-dispute'].includes(r.ev)) return 'First settle the political event on the end-of-cycle panel (roll, pay or lose the Favor).';
  return '';
}
const ORDER = ['quiet', 'scouts', 'raid', 'assault', 'invasion'];
const capOf = level => { const cap = B()?.rival?.cap || {}; const ks = Object.keys(cap).map(Number).filter(n => n <= level).sort((a, b) => b - a); return ks.length ? cap[ks[0]] : 'raid'; };
const threatRow = t => (T(B()?.rival?.table)?.rows || []).find(r => r.threat === t) || null;
/** The smallest die of the target roll that covers n locations. */
const targetDie = n => (B()?.rival?.target?.dice || [6, 10, 12, 20]).find(d => d >= n) || 20;
function protectedFrom(v, l, threat) {
  for (const x of hooks(v, 'rival-target')) {
    if (x.hook.where === 'hideout' && l.kind === 'hideout' && (x.hook.immune || []).includes(threat)) return true;
    if (x.hook.where === 'chosen' && l.shield && (x.hook.immune === 'all' || (x.hook.immune || []).includes(threat))) return true;
  }
  return false;
}
/** Extra defense a location has against a threat (house rule: as that many more supplies kept there). */
export function defenseOf(v, l, threat) {
  let n = 0; for (const x of hooks(v, 'defense')) {
    const where = x.hook.where, vs = x.hook.vs; if (vs && !vs.includes(threat)) continue;
    if ((where === 'hideout' && l.kind === 'hideout') || (where === 'homeworld' && l.homeworld) || (where === 'moons' && moonLike(l))) n += Number(x.hook.plus) || 0;
  }
  return n;
}
/** A location taken this cycle can't be the end-of-cycle roll's target until the next cycle (owner's ruling 2026-12-24: a grace period). */
export const graced = (v, l) => (l?.c ?? -1) >= cycOf(v);
/** What a rival can go for (owner's rulings 2026-12-24): every location here but the hideout, numbered in the order taken; one taken this
 *  cycle only from the next. */
export const raidable = v => ownHere(v).filter(l => l.kind !== 'hideout' && !graced(v, l));
/** Rolls the target: { loc, rolls, d } (loc null: every location is protected, so it counts as quiet). threat null: no benefit checked yet
 *  (the target is rolled before the threat). list: the locations to roll among (a rival's: never the hideout; trouble at home: any). */
function rollTarget(v, threat, rng, list = raidable(v)) {
  if (!list.length) return { loc: null, rolls: [] };
  if (list.length === 1) return !threat || !protectedFrom(v, list[0], threat) ? { loc: list[0], rolls: [], d: 0, only: true, of: 1 } : { loc: null, rolls: [], d: 0, only: true, of: 1 };
  const d = targetDie(list.length), rolls = [], tried = new Set();
  for (let i = 0; i < 60 && tried.size < list.length; i++) { const n = rng(d); rolls.push(n); if (n > list.length) continue; const l = list[n - 1]; tried.add(l.id); if (!threat || !protectedFrom(v, l, threat)) return { loc: l, rolls, d, of: list.length, at: n }; }
  return { loc: null, rolls, d, of: list.length };
}
/** The target roll in words: "the only place it can go for" with one; else the die, and which of the places (the hideout left out) it hit. */
const targetWords = (v, tg) => { if (!tg?.loc && !tg?.rolls?.length) return ''; if (tg.only) return tg.loc ? `Target: #${numOf(v, tg.loc.id)} ${tg.loc.name}, the only place a rival can go for (never the hideout).` : '';
  const n = tg.at || tg.rolls.at(-1), of = tg.of || raidable(v).length, dice = tg.rolls.map(x => (x > of ? `${x} (too high: rolled again)` : String(x)));
  return `Target: d${tg.d} ${dice.join(', ')} among the ${of} places a rival can go for (not the hideout${ownHere(v).some(l => l.kind !== 'hideout' && graced(v, l)) ? ', nor one taken this cycle' : ''})${tg.loc ? `: place ${n} of them, #${numOf(v, tg.loc.id)} ${tg.loc.name}` : ''}.`; };
const calmFor = n => { const r = (T('banner-calm')?.rows || []).find(x => n >= x.enemies[0] && n <= x.enemies[1]); return r ? Number(r.cycles) : (T('banner-calm')?.rows || []).at(-1)?.cycles || 1; };

// ------------------------------------------------------------------ one button, on any page
const GM_ONLY = new Set(['step3', 'resolve', 'watch', 'law6', 'arrive', 'story']);
const WORD = { serum: 'Serum', scraps: 'Scraps', energy: 'Energy', exp: 'EXP', hp: 'Health', hyper: 'Hyperdrive', fuel: 'Fuel', hull: 'Hull' };
/** What a button changes, collected (the voyage's banner and other fields, sheets, the journal line, a fight), so the same code runs on the
 *  runner's page and is replayed there from a crewmate's act. env: { runs, sheets, paid, as, rng, atSettle } */
function txOf(v, env = {}) {
  const d = v.d, fields = {}, said = [], changed = new Map(), base = new Map(), paid = new Set((env.paid || []).map(String));
  const mine = (env.sheets || []).filter(K.alive), copies = [...K.crewCopies(v), ...(env.as || []).filter(c => paid.has(String(c?.id)))];
  const dead = deadIds(v), pool = () => { const m = new Map(); for (const c of copies) m.set(String(c.id), c); for (const c of mine) m.set(String(c.id), c); return [...m.values()].filter(c => !dead.has(String(c.id))); };
  const tx = {
    v, d, s: d.s || 0, cyc: d.cycle || 0, runs: !!env.runs, rng: env.rng || K.recorder(), fields, said, changed, base, paid, why: '', fight: null, atSettle: env.atSettle,
    b: () => fields.banner || d.banner || fresh(), set: patch => { fields.banner = { ...tx.b(), ...patch }; },
    get: k => (k in fields ? fields[k] : d[k]), put: (k, val) => { fields[k] = val; },
    vNow: () => ({ ...v, d: { ...d, ...fields } }),
    all: () => pool().map(c => changed.get(String(c.id)) || c),
    who: id => { const k = String(id && typeof id === 'object' ? id.id : id ?? ''); if (!k) return null; return changed.get(k) || pool().find(c => String(c.id) === k) || null; },
    change: c2 => { const k = String(c2.id); if (!base.has(k)) base.set(k, pool().find(c => String(c.id) === k) || c2); changed.set(k, c2); },
    charge: (c, cost) => { if (c?.purse) { const p = { serum: 0, scraps: 0, ...(tx.get('purse') || {}) }; for (const [k, n] of Object.entries(cost)) if (n) { if (!['serum', 'scraps'].includes(k)) return `The crew purse holds only Serum and Scraps: ${WORD[k] || k} comes from a Spacefarer.`; if (p[k] < n) return `The crew purse has ${p[k]} ${WORD[k] || k}: it costs ${n}.`; }
        for (const [k, n] of Object.entries(cost)) if (n) p[k] -= n; tx.put('purse', p); return ''; }
      const c0 = tx.who(c) || c; if (!c0) return 'Pick who pays.'; if (!paid.has(String(c0.id))) for (const [k, n] of Object.entries(cost)) if (n && (Number(c0[k]) || 0) < n) return `${c0.name || 'They'} ${c0.name ? 'has' : 'have'} ${Number(c0[k]) || 0} ${WORD[k] || k}: it costs ${n}.`;
      const c2 = { ...c0 }; for (const [k, n] of Object.entries(cost)) if (n) c2[k] = Math.max(0, (Number(c2[k]) || 0) - n); tx.change(c2); return ''; },
    ship: () => fields.ship || d.ship || {}, setShip: s2 => { fields.ship = { ...tx.ship(), ...s2 }; },
    give: (e, c) => { const c0 = c ? tx.who(c) || c : null, g = K.give(e, c0, tx.ship(), tx.rng); if (c0 && g.c) tx.change(g.c); if (g.ship && JSON.stringify(g.ship) !== JSON.stringify(tx.ship())) fields.ship = g.ship;
      for (const [k, n] of Object.entries(g.pool)) { const id = k === 'vyen' ? 'sea-of-neon' : 'vapor-space-3000', st = (fields.stories || d.stories || {})[id] || {}; fields.stories = { ...(fields.stories || d.stories || {}), [id]: { ...st, [k]: Math.max(0, (st[k] || 0) + n) } }; }
      return `${g.text}${g.missed?.length ? ` (not taken: ${g.missed.join(', ')})` : ''}`; },
    say: t => { if (t) said.push(t); return true; }, no: why => { tx.why = why; return true; },
  };
  return tx;
}
const lineOf = tx => tx.said.join(' ').slice(0, 1400);
const alive = tx => tx.all().filter(K.alive);
const pickWho = (tx, id) => (id === 'purse' ? { id: 'purse', name: 'The crew purse', purse: true, serum: 0, scraps: 0, ...(tx.get('purse') || {}) } : tx.who(id) || alive(tx)[0] || null);
const add = (e, k, n) => ({ ...empty(), ...e, add: { ...(e?.add || {}), [k]: ((e?.add || {})[k] || 0) + n } });
/** A Spacefarer's Favor with f set to x, inside the alliance limits (a pact brother never below 10, a betrayed faction never above -1). */
const capped = (b, f, x) => { x = clampF(x); if (b.allies?.[f]?.kind === 'pact') x = Math.max(x, B()?.alliances?.pact?.floor ?? 10); if ((b.betrayed || []).includes(f)) x = Math.min(x, B()?.alliances?.betrayal?.cap ?? -1); return x; };
/** A Favor change for the whole crew (every Spacefarer aboard), kept inside the alliance limits. The faction keeps its own sum of these
 *  (banner.favor), so a Spacefarer who joins later gets them too (syncFavor). */
function favorAll(tx, changes, why = '') {
  syncFavor(tx); const b = tx.b(), words = [], held = [], sum = { ...(b.favor || {}) };
  for (const [f, n0] of Object.entries(changes || {})) { const n = Number(n0) || 0; if (!FACTIONS.includes(f) || !n) continue; const was = favorNow(tx, f); sum[f] = (Number(sum[f]) || 0) + n;
    for (const c of alive(tx)) { const c0 = tx.who(c) || c; tx.change({ ...c0, favor: { ...(c0.favor || {}), [f]: capped(b, f, (Number(c0.favor?.[f]) || 0) + n) } }); }
    const got = favorNow(tx, f) - was; if (got === n || !alive(tx).length) words.push(`${n > 0 ? '+' : ''}${n} ${fname(f)}`);
    else held.push(`${n > 0 ? '+' : ''}${n} ${fname(f)}${got ? ` (only ${got > 0 ? '+' : ''}${got})` : ''}: ${capWhy(b, f, n)}`); }
  if (words.length || held.length) { tx.set({ favor: sum }); tx.say(`Favor ${[...words, ...held].join(', ')}${why ? ` (${why})` : ''}.`); }
}
/** Why a Favor change didn't (fully) happen: a pact brother never drops below 10, a betrayed faction never rises above -1, and Favor
 *  stays between -10 and 10. */
const capWhy = (b, f, n) => (n < 0 && b.allies?.[f]?.kind === 'pact' ? `a pact brother’s Favor never drops below ${B()?.alliances?.pact?.floor ?? 10}` : n > 0 && (b.betrayed || []).includes(f) ? `a betrayed faction’s Favor never rises above ${B()?.alliances?.betrayal?.cap ?? -1}` : `Favor stays between ${FAVOR_MIN} and ${FAVOR_MAX}`);
/** Spacefarers aboard who haven't had the faction's Favor yet (they joined later, or play on after a full death) get it: the faction's own
 *  Favor shifts added to theirs, or, for the second in command after a full death, the Favor the faction had (owner's ruling 2026-12-24). */
function syncFavor(tx) {
  const b = tx.b(); if (!b.founded) return; const ids = new Set((b.favorIds || []).map(String)), key0 = favKey(tx.v), fresh = alive(tx).filter(c => !ids.has(String(c.id))); if (!fresh.length) return;
  const own = fresh.filter(c => c.bnFav && c.bnFav === key0); if (own.length) { tx.set({ favorIds: [...ids, ...own.map(c => String(c.id))], ...(b.heir && !b.heir.done ? { heir: { ...b.heir, done: true } } : {}) }); for (const c of own) ids.add(String(c.id)); }      // their own page gave it already (joinFavor)
  const left = fresh.filter(c => !ids.has(String(c.id))); if (!left.length) return; return syncLeft(tx, left, ids);
}
function syncLeft(tx, fresh, ids) {
  const b = tx.b();
  const heir = b.heir && !b.heir.done ? b.heir : null, got = [];
  for (const c of fresh) { const c0 = tx.who(c) || c, fav = { ...(c0.favor || {}) }; let any = false;
    if (heir) for (const f of FACTIONS) { const x = capped(b, f, Number(heir.favor?.[f]) || 0); if ((Number(fav[f]) || 0) !== x) { fav[f] = x; any = true; } }
    else for (const [f, n] of Object.entries(b.favor || {})) if (FACTIONS.includes(f) && Number(n)) { fav[f] = capped(b, f, (Number(fav[f]) || 0) + Number(n)); any = true; }
    if (any) { tx.change({ ...c0, favor: fav }); got.push(c0.name || 'A Spacefarer'); } }
  tx.set({ favorIds: [...ids, ...fresh.map(c => String(c.id))], ...(heir ? { heir: { ...heir, done: true } } : {}) });
  if (got.length) tx.say(heir ? `${got.join(', ')} take${got.length === 1 ? 's' : ''} on the faction’s Favor as its second in command${heirWords(heir)}.` : `${got.join(', ')} join${got.length === 1 ? 's' : ''} ${b.name}: the faction’s own Favor changes are theirs too.`);
}
/** Who the second in command follows (owner's ruling 2026-12-24: the first character's), and who died last, in words. */
function heirWords(h) {
  const dead = (h?.dead || []).filter(Boolean), first = h?.of || '';
  return `${dead.length ? ` (after ${dead.join(' and ')} died` : ''}${first && !(dead.length === 1 && dead[0] === first) ? `${dead.length ? ', ' : ' ('}carrying on ${first}’s faction` : ''}${dead.length || first ? ')' : ''}`;
}
/** The last living Spacefarer aboard has died (owner's ruling 2026-12-24): the faction drops 3 levels (not below 1); the results of the
 *  levels lost go, to be rolled fresh when reached again; locations, treaties and the faction's Favor stay. Play goes on as the first
 *  character's second in command: a new Spacefarer, made the usual way, who joins this voyage and takes on the faction's Favor. */
function fullDeath(tx) {
  const b = tx.b(), all = K.crewAll ? K.crewAll(tx.v) : [], live = all.filter(K.alive).map(c => String(c.id)), was = b.crew ? b.crew.map(String) : null;
  const snap = () => Object.fromEntries(FACTIONS.map(f => [f, crewFavor(tx.vNow(), f, alive(tx))]));
  if (!was) { if (live.length) tx.set({ crew: live, lastFav: snap() }); return; }
  let dead = all.filter(c => was.includes(String(c.id)) && c.state === 'dead');
  // a sheet deleted while aboard during a siege or a fight counts as dying there (it can't dodge a full death)
  if (!dead.length && !live.length && was.length && !all.some(c => was.includes(String(c.id))) && (b.siege || tx.v.d.fight?.on)) dead = [{ id: was[0], name: b.firstName || '', favor: b.lastFav || {}, state: 'dead' }];
  if (!was.length || live.some(id => was.includes(id)) || !dead.length) { if (live.length && JSON.stringify([...live].sort()) !== JSON.stringify([...was].sort())) tx.set({ crew: live, lastFav: snap() }); return; }
  const lvl = b.level || 0, to = Math.max(1, lvl - 3), lostR = (b.results || []).filter(r => r.level > to), lost = lostR.map(r => r.level), fav = {};
  for (const f of FACTIONS) fav[f] = Math.min(...dead.map(c => Number(c.favor?.[f]) || 0));
  // the dropped levels' Favor changes are undone (owner's ruling 2026-12-24): the new leaders' results will bring their own
  const undo = {}; for (const r of lostR) for (const [f, n] of Object.entries(rowOf(r.table, r.at)?.favor || {})) if (FACTIONS.includes(f) && Number(n)) undo[f] = (undo[f] || 0) - Number(n);
  for (const x of (b.favorWait || []).filter(y => y.level > to)) for (const [f, n] of Object.entries(x.favor || {})) undo[f] = (undo[f] || 0) + Number(n);      // losses still waiting for the hideout were never applied
  const sum = { ...(b.favor || {}) }; for (const [f, n] of Object.entries(undo)) { fav[f] = capped(b, f, fav[f] + n); sum[f] = (Number(sum[f]) || 0) + n; }
  const first = dead.find(c => String(c.id) === (b.first || was[0])) || dead.find(c => String(c.id) === was[0]) || dead[0];
  // every count starts again from zero: only what is done after the death counts for the levels climbed again (owner's ruling 2026-12-24)
  const since = { c: tx.cyc, locs: (b.locations || []).filter(l => l.kind !== 'hideout').map(l => l.id), allies: Object.keys(b.allies || {}), ...deeds(b), wars: [...(b.wars || [])] };
  const deadNames = dead.map(c => c.name).filter(Boolean).slice(0, 4);
  tx.set({ level: to, due: null, results: (b.results || []).filter(r => r.level <= to), crew: live, heir: { c: tx.cyc, of: b.firstName || first?.name || '', dead: deadNames, favor: fav, from: lvl }, firstName: b.firstName || first?.name || '', favor: sum, since,
    favorIds: [], recent: [], favorWait: (b.favorWait || []).filter(x => x.level <= to),
    marks: Object.fromEntries(Object.entries(b.marks || {}).filter(([k]) => Number(k) <= to)), ...(to < 2 || lost.includes(2) ? { follower: null, followerWas: b.follower || null } : {}), ...(lost.includes(9) ? { reckoning: false } : {}),
    locations: (b.locations || []).map(l => ({ ...l, ...(lost.includes(7) ? { homeworld: false } : {}), ...(lost.includes(9) ? { shield: false } : {}), ...(lost.includes(3) ? { above: 0 } : {}) })),
    ...(lost.includes(9) ? { greatWork: null } : {}), ...(lost.includes(10) ? { legacy: null, won: null } : to < 7 && b.won?.how?.includes('7') ? { won: null } : {}) });
  const undone = Object.entries(undo).filter(([, n]) => n).map(([f, n]) => `${n > 0 ? '+' : ''}${n} ${fname(f)}`);
  tx.say(`Everyone aboard is dead. ${b.name} drops ${lvl - to} level${lvl - to === 1 ? '' : 's'}, to level ${to}${lost.length ? ` (the results of level ${lost.join(', ')} are gone: new leaders roll or choose them afresh)` : ''}${undone.length ? `; their Favor changes are undone (${undone.join(', ')})` : ''}. Its locations, treaties and hideout stay, but the climb starts again: only what is done from now on counts for the levels ahead. Play on as the faction’s second in command${heirWords({ dead: deadNames, of: b.firstName || first?.name || '' })}: make a new Spacefarer the usual way and join this voyage.`);
}
const setFavor = (tx, f, x) => { for (const c of alive(tx)) tx.change({ ...c, favor: { ...(c.favor || {}), [f]: x } }); };
const favorNow = (tx, f) => crewFavor(tx.vNow(), f, alive(tx));
/** Gains for everyone aboard (Health, Energy) or once, to share: Serum and Scraps to the crew purse, EXP to one Spacefarer, ship numbers to the ship. */
function gainAll(tx, gain, why) {
  const words = [];
  for (const [k, n] of Object.entries(gain || {})) { if (!n) continue;
    if (['hull', 'fuel', 'shields'].includes(k)) { const s2 = tx.ship(); tx.setShip({ [k]: Math.max(0, Math.min(k === 'shields' ? 99 : 20, (Number(s2[k]) || 0) + n)) }); words.push(`${n > 0 ? '+' : ''}${n} ${WORD[k] || k}`); }
    else if (['serum', 'scraps'].includes(k)) { const p = { serum: 0, scraps: 0, ...(tx.get('purse') || {}) }; p[k] = Math.max(0, p[k] + n); tx.put('purse', p); words.push(`${n > 0 ? '+' : ''}${n} ${WORD[k]} to the crew purse`); }
    else if (k === 'exp' || k === 'hyper') { const c = alive(tx)[0]; if (c) { tx.give(add(null, k, n), c); words.push(`${n > 0 ? '+' : ''}${n} ${WORD[k]} for ${c.name || 'a Spacefarer'}`); } }
    else { for (const c of alive(tx)) tx.give(add(null, k, n), c); words.push(`${n > 0 ? '+' : ''}${n} ${WORD[k] || k} each`); } }
  if (words.length) tx.say(`${why ? `${why}: ` : ''}${words.join(', ')}.`);
}
const spoils = (tx, why) => { const sp = B()?.siege?.spoils || {}; gainAll(tx, { hp: Number(sp.hp) || 0, hull: Number(sp.hull) || 0 }, `The spoils (${why})`); };
/** Pays n supplies from this cycle's: first the ones not at a location, then the location with the most kept. '' or why not. */
function spend(tx, n, what, skip = '', after = false, store = false) {
  const w0 = lockWhy(tx.vNow()); if (w0 && !after) return w0;
  const v2 = tx.vNow(), sup = JSON.parse(JSON.stringify(supplies(v2))), held = skip ? Number(sup.kept[skip]) || 0 : 0; if (skip) sup.kept[skip] = 0;
  const stored = store ? cargoSupplies(tx.ship()) : 0;      // owner's ruling 2026-12-24: stored supplies (the Cargo Hold) pay for takeovers and defence
  if (supplyTotal(sup) + stored < n) return `That needs ${n} supplies, and the faction has ${supplyTotal(sup)} this cycle${skip ? ' (not counting the ones at the place itself)' : ''}${store ? ` and ${stored} stored in the Cargo Hold` : ''}.`;
  let left = n, fromCargo = 0; const from = []; const pref = tx.pref && tx.pref !== skip ? tx.pref : '';
  if (pref === 'cargo' && store) { fromCargo = Math.min(left, stored); left -= fromCargo; }
  while (pref && left > 0 && (sup.kept[pref] || 0) > 0) { sup.kept[pref]--; left--; from.push(`#${numOf(v2, pref)}`); }      // owner's ruling: the crew picks where a cost's supplies come from
  const x = Math.min(left, Number(sup.x) || 0); if (x) { sup.x -= x; left -= x; from.push(`${x} spare`); }
  while (left > 0) { const [id] = Object.entries(sup.kept).filter(([, k]) => k > 0).sort((a, b) => b[1] - a[1] || numOf(v2, a[0]) - numOf(v2, b[0]))[0] || []; if (!id) break; sup.kept[id]--; left--; from.push(`#${numOf(v2, id)}`); }
  if (left > 0 && store) { const k = Math.min(left, stored - fromCargo); fromCargo += k; left -= k; }
  if (fromCargo) { takeCargo(tx, fromCargo); from.push(`${fromCargo} stored in the Cargo Hold`); }
  if (skip) sup.kept[skip] = held; sup.spent = [...(sup.spent || []), { what, n }]; tx.set({ sup }); tx.say(`${n} suppl${n === 1 ? 'y' : 'ies'} for ${what} (from ${[...new Set(from)].join(', ')}).`); return '';
}
/** Takes n stored supplies out of the Cargo Hold (the oldest first); returns their sources. */
function takeCargo(tx, n, pick = () => true) {
  let left = n; const srcs = [], cargo = [];
  for (const x of tx.ship().cargo || []) { if (left > 0 && isSupply(x) && counted(x) && pick(x)) { const k = Math.min(left, Number(x.n) || 1); left -= k; srcs.push(x.src); if ((Number(x.n) || 1) > k) cargo.push({ ...x, n: (Number(x.n) || 1) - k }); } else cargo.push(x); }
  tx.setShip({ cargo }); return srcs;
}
/** Was the fight with key k won? The fights' own list of won keys, the fight's record of a win (fight.js), the open fight once every foe is
 *  beaten, or the faction's own note of it (catchUp writes it as soon as the last foe falls, so a scar that ends the fight can't undo it). */
const won = (v, k) => { if (!k) return false; const f = v.d.fight; if ((f?.done || []).includes(k) || (v.d.fightsWon || []).some(x => x === k || x?.key === k) || (bn(v)?.wonKeys || []).includes(k)) return true;
  if (f?.key === k && !f.sim && (f.won || f.result?.won || (() => { try { return !!fightState(f)?.won; } catch { return false; } })())) return true; return false; };
/** Why this cycle's supplies can't be moved or spent any more ('' when they can): the book allocates them first (step 1) and rolls last
 *  (step 3), so once the rival or political roll is made they are locked until the next cycle (the level 8 Law that moves them after
 *  seeing the attack is its own button). */
export function lockWhy(v) {
  const r = bn(v)?.roll; if (!r || r.c !== cycOf(v)) return '';
  return `This cycle’s ${r.kind === 'rival' ? 'rival' : 'political'} roll is made: supplies are allocated before it (step 1 comes before step 3), so they stay where they are until the next cycle.`;
}
/** The fighters who join the crew in a takeover or siege: the level 6 result's one, and those an alliance sends (foot fights only). */
function alliesFor(v) {
  const out = []; if (benefitsOn(v)) out.push(...(resultRow(v, 6)?.ally || []).filter(id => get('enemies', id)).slice(0, 1));
  if (allyOf(v, 'warg')) { const hook = B()?.alliances?.benefitHooks?.warg; out.push(...(hook?.allies || []).filter(id => get('enemies', id))); }
  return out;
}
const startFight = (tx, refs, k, allyRefs = []) => { const r = (refs || []).filter(id => get('enemies', id) || get('ships', id)); if (!r.length) return tx.no('That fight’s foes aren’t in your books.'); if (tx.get('fight')?.on) return tx.no('A fight is on already.'); if (!alive(tx).length) return tx.no('Nobody aboard can fight: a Spacefarer has to be aboard.'); tx.fight = { refs: r, key: k, allies: allyRefs }; return true; };
/** Builds the fight, with the faction's fighters on the crew's side (they fight on foot, not in ship battles). */
export function fightWith(v, refs, allyRefs, crew, k) {
  // the allies go in with the fight (fight.js sets them on the crew's side before any first move); wait: every defender is shown and nobody
  // moves until the crew presses "Begin the fight" (or backs off)
  const f = newFight(v, [...refs, ...(allyRefs || [])], crew, { key: k, allies: allyRefs || [], wait: true });
  if (!f.space && allyRefs?.length) { for (const a of allyRefs) { const x = [...f.list].reverse().find(y => y.ref === a && !y.ally && !ours(y)); if (x) x.ally = true; } f.log.push(`On your side: ${allyRefs.map(a => get('enemies', a)?.name || a).join(', ')} (your faction).`); }
  return f;
}
/** A Challenge Roll: d10 + the stat against d10 + the opponent's (nothing with no opponent). */
const roll = (tx, c0, stat, vs = null, plus = 0) => { const c = c0?.purse ? alive(tx)[0] : c0; const mine = (c ? statOf(c, stat) : 0) + plus, theirs = vs ? Number(get('enemies', vs)?.stats?.[stat]) || 0 : 0, a = tx.rng(10), bb = tx.rng(10), ok = a + mine > bb + theirs;
  return { ok, text: `${c?.name || 'The crew'} rolls ${String(STATS[stat] || stat).toUpperCase()}: ${a} + ${mine} against ${bb}${theirs ? ` + ${theirs}` : ''}: ${ok ? 'success' : 'failure'}`, a }; };
const wonWar = (tx, f) => { const b = tx.b(), wins = { ...(b.wins || {}), [f]: (Number(b.wins?.[f]) || 0) + 1 }, wars = [...(b.wars || [])]; let t = `A win against the ${fname(f)} (${wins[f]} of 3).`; if (wins[f] >= 3 && !wars.includes(f)) { wars.push(f); t += ` The war with the ${fname(f)} is won.`; } tx.set({ wins, wars }); tx.say(t); };
const levelUp = (tx, n, tid, at, o, roll0) => {
  const r = rowOf(tid, at), b = tx.b(), results = [...(b.results || []).filter(x => x.level !== n), { level: n, table: tid, at, roll: roll0 ?? null, chosen: roll0 === null || roll0 === undefined, why: String(o.why || '').slice(0, 300), answer: '', c: tx.cyc, by: String(o._by || '').slice(0, 60) }];
  tx.set({ results, level: Math.max(b.level || 0, n), ...(Number(b.due) === n ? { due: null } : {}), marks: { ...(b.marks || {}), [n]: b.marks?.[n] && Number(b.due) === n ? b.marks[n] : { c: tx.cyc, ...deeds(b) } } });
  tx.say(`Level ${n}, ${T(tid)?.name?.replace(/^Level \d+:\s*/, '') || ''}: ${r?.name || '?'}${roll0 ? ` (rolled ${roll0})` : ` (chosen${o.why ? `: ${String(o.why).slice(0, 200)}` : ''})`}.${r?.benefit && r.benefit !== '–' ? ` Benefit: ${plain(r.benefit)}${anyHideout(tx.vNow()) ? '' : ' (on once the hideout stands)'}.` : ''}${r?.question || T(tid)?.question ? ` Question: ${r?.question || T(tid).question}` : ''}`);
  if (r?.favor) { const fav = { ...r.favor }, wait = {};
    if (LEVEL_FAVOR_LOSSES_WAIT && !anyHideout(tx.vNow())) for (const [f, k] of Object.entries(fav)) if (Number(k) < 0) { wait[f] = Number(k); delete fav[f]; }
    favorAll(tx, fav, `level ${n}`);
    if (Object.keys(wait).length) { tx.set({ favorWait: [...(tx.b().favorWait || []).filter(x => x.level !== n), { level: n, favor: wait }] }); tx.say(`Its Favor losses (${Object.entries(wait).map(([f, k]) => `${k} ${fname(f)}`).join(', ')}) wait until the hideout is built.`); } }
  return r;
};
/** The level results' Favor losses held until the hideout stood (LEVEL_FAVOR_LOSSES_WAIT): they come now. */
function waitedFavor(tx) {
  const w = tx.b().favorWait || []; if (!w.length) return; const sum = {};
  for (const x of w) for (const [f, k] of Object.entries(x.favor || {})) sum[f] = (sum[f] || 0) + Number(k);
  tx.set({ favorWait: [] }); favorAll(tx, sum, 'the levels’ Favor losses, held until the hideout stood');
}
/** Owner's ruling 2026-12-24: a level whose requirements are met is reached by itself; its roll or choice opens on the panel at once (no other
 *  gate). Runs after every button and on the runner's clock. */
function autoLevel(tx) {
  const v2 = tx.vNow(), b = tx.b(); if (!b.founded || dueLevel(v2)) return; const n = nextLevel(v2), L = LEVEL(n); if (!L || n === 1 || !(L.checks || []).length) return;
  if (!levelReady(v2, n, alive(tx))) return;
  tx.set({ level: n, due: n, marks: { ...(b.marks || {}), [n]: { c: tx.cyc, ...deeds(b) } } });
  tx.say(`${b.name} reaches level ${n}: its requirements are met. Roll or choose its result on the faction’s panel.`);
}
/** Why the Legacy can't be rolled yet ('' when it can): with two or more allies held by treaty (not a pact), the Grand Council comes first;
 *  factions removed by force are named first (the book's "before you roll"). */
function legacyWhy(v, o = {}) {
  const b = bn(v) || {}; if (treatyAllies(v).length >= 2 && !b.council?.done) return `Two or more allies are held by treaty (${treatyAllies(v).map(fname).join(', ')}): first hold the Grand Council, a Challenge Roll for each clash of their promises.`;
  if (forced(v).length && !String(o.fallen || '').trim()) return `First name the factions removed by force (${forced(v).map(fname).join(', ')}): the box beside the roll.`;
  return '';
}
/** The factions that are gone (removed by force, not bought out). */
const forced = v => FACTIONS.filter(f => gone(v, f));
const fallenSay = (tx, o) => { const t = String(o.fallen || '').trim().slice(0, 300); if (t) tx.say(`Removed by force, and named: ${t}.`); };
/** Level 10: the win (Campaign Mode's goal is level 10 and 3 Strength; a one-map game won at level 7 already). */
function winTen(tx) {
  const v = tx.vNow(), b = tx.b(); if (b.won && !String(b.won.how || '').includes('7')) return;
  if (v.d.kind === 'campaign') { const need = Number(B()?.campaign?.goal?.strength) || 3, st = ownStrength(v);
    if (st < need) { if (!b.tenWait) { tx.set({ tenWait: true }); tx.say(`Level 10. The campaign’s goal is level 10 and ${need} Strength: ${b.name} has ${st}, so the game is won once it holds ${need}.`); } return; }
    tx.set({ won: { c: tx.cyc, how: `level 10 and ${need} Strength` }, tenWait: false }); tx.say(`${b.name} has won the campaign: level 10 and ${need} Strength.`); return; }
  tx.set({ won: { c: tx.cyc, how: 'level 10' } }); tx.say(`${b.name} has won: level 10.`);
}
/** A hideout result that only matters if the hideout is attacked (it never is: owner's ruling 2026-12-24) is rolled again. */
export const raidOnly = row => { const h = row?.hook; return !!h && (!!h.raidOnly || (h.where === 'hideout' && ['rival-target', 'defense'].includes(h.when))); };
/** The hideout's roll (or choice), with the raid-only results rolled again (owner's ruling 2026-12-24). { at, n } or null with tx.why. */
function pickHideout(tx, tid, o) {
  const p = pickRow(tx, tid, o); if (!p) return null;
  if (p.n === null) { if (raidOnly(rowOf(tid, p.at))) { tx.no('That hideout result only works if your hideout is attacked, and a hideout never is (owner’s ruling 2026-12-24): choose another.'); return null; } return p; }
  let q = p; const skipped = [];
  for (let i = 0; i < 30 && raidOnly(rowOf(tid, q.at)); i++) { skipped.push(q.n); q = pickRow(tx, tid, {}); }
  if (skipped.length) tx.say(`(Rolled ${skipped.join(', ')}: ${skipped.length === 1 ? 'a result that only works' : 'results that only work'} if the hideout is attacked, which never happens: rolled again, owner’s ruling 2026-12-24.)`);
  return q;
}
/** Rolls (or takes the chosen row of) the level's table: { at, n } or null with tx.why. */
function pickRow(tx, tid, o) {
  const t = T(tid); if (!t) { tx.no('That table isn’t in your books.'); return null; }
  // a roll button always rolls (a pick left in the "Choose instead" box never rides along); the choose button needs its pick
  if (o.roll) { const r = onTable(t, [], tx.rng); return { at: r.at, n: r.n }; }
  if (o.choose && (o.pick === undefined || o.pick === '' || o.pick === null)) { tx.no('Pick a result in the box first (and write the story reason).'); return null; }
  if (o.pick !== undefined && o.pick !== '' && o.pick !== null) { const at = Number(o.pick); if (!t.rows[at]) { tx.no('Pick a result.'); return null; } if (!String(o.why || '').trim()) { tx.no('Choosing a result needs a story reason: write why.'); return null; } return { at, n: null }; }
  const r = onTable(t, [], tx.rng); return { at: r.at, n: r.n };
}
/** A place's name: a moon by its own Satellite Type (never the planet's encounter), a planet by its hex, a Settlement by its own name. */
const placeName = (e, kind, sat, h = 0) => { if (kind === 'moon') { const st = (e?.steps || []).find(x => x.moon === sat), nm = st ? plain(rowOf(st.table, st.at)?.name || '') : ''; return `${nm && !/^\d/.test(nm) ? nm : 'Moon'} (moon ${sat}${h ? ` of hex ${h}` : ''})`; }
  if (kind === 'planet') return `Planet (hex ${h || '?'})`; return String(e?.name || 'Hex'); };
function claim(tx, t, how) {
  const b = tx.b(), e = hexAt(tx.v, t.s, t.h), loc = { id: newId(8), kind: t.kind, s: t.s, h: t.h, sat: t.sat || 0, name: t.kind === 'hideout' ? `Hideout (hex ${t.h})` : t.kind === 'outpost' ? t.name || `Outpost (hex ${t.h})` : how === 'by story' && t.name ? t.name : e?.genesis && t.kind === 'moon' ? String(e.name || 'Crater Moon') : placeName(e, t.kind, t.sat, t.h), how, c: tx.cyc, from: t.f || '' };
  const pk = pkOf(t.s, t.h, t.kind, t.sat), held = { ...(b.held || {}) }; delete held[pk];
  tx.set({ locations: [...(b.locations || []), loc], held, takeover: null });
  tx.say(`${loc.name} on hex ${t.h} is your faction’s now: location #${ownHere(tx.vNow()).length}${t.kind !== 'hideout' ? ' (it makes no supplies this cycle, and no rival can go for it before the next: owner’s ruling 2026-12-24)' : ''}.`);
  if (['settlement', 'base'].includes(t.kind) && !(b.stock || {})[pk]) { const st = rollStock(tx.rng); tx.set({ stock: { ...(tx.b().stock || {}), [pk]: st } }); tx.say(`Special stock: ${st.map(x => (typeof x === 'string' ? get('gear', x)?.name || x : 'a pick of your own')).join(', ')}.`); }
  if (t.kind === 'base' && tx.d.kind === 'campaign') tx.put('claims', { ...(tx.get('claims') || {}), [key(t.s, t.h)]: 'banner' });
  return loc;
}
/** Five rolls on the special stock tables, rerolling an item it already has. [gear id | { pick: [table ids] }] */
export function rollStock(rng) {
  const out = [], tb = B()?.stock?.table || 'banner-stock', n = B()?.stock?.rolls || 5;
  for (let i = 0; out.length < n && i < 80; i++) {
    let t = T(tb), r = t && onTable(t, [], rng), row = r?.row, depth = 0;
    while (row && !row.stock && row.then?.length && depth++ < 3) { t = T(row.then[0]); r = t && onTable(t, [], rng); row = r?.row; }
    if (!row) break; if (row.pick) { out.push({ pick: row.pick }); continue; }
    if (row.stock && !out.includes(row.stock)) out.push(row.stock);
  }
  return out;
}
/** A special stock item's row (its faction, cost, extra): from the three stock tables. */
export const stockRow = g => ['banner-stock', 'banner-stock-very-rare', 'banner-stock-exotic'].map(T).filter(Boolean).flatMap(t => t.rows).find(r => r.stock === g) || null;
/** Its price for the crew now: the ISF alliance takes 20% off Serum at your own Settlements; Synth Arch takes 2 EXP off an implant (at least 1). */
export function stockPrice(v, g) {
  const r = stockRow(g), c = { ...(r?.cost || get('gear', g)?.cost || {}) }, hk = B()?.alliances?.benefitHooks || {};
  if (c.serum && allyOf(v, 'federation')) c.serum = Math.round(c.serum * (1 - (Number(hk.federation?.serumDiscount) || 0.2)));
  if (c.exp && get('gear', g)?.kind === 'cyber' && allyOf(v, 'synth')) c.exp = Math.max(Number(hk.synth?.min) || 1, c.exp - (Number(hk.synth?.expLess) || 2));
  return c;
}
/** The Synth Arch alliance's implant price: { exp } for installing gear g (null when nothing changes). */
export const implantExp = (v, g) => { const n = Number(get('gear', g)?.cost?.exp) || 0, hk = B()?.alliances?.benefitHooks?.synth; return n && founded(v) && allyOf(v, 'synth') ? Math.max(Number(hk?.min) || 1, n - (Number(hk?.expLess) || 2)) : n; };
/** Serum prices at your own Settlement with the ISF alliance (others: unchanged). */
export const serumAt = (v, s, h, n) => (founded(v) && ownSettlement(v, s, h) && allyOf(v, 'federation') ? Math.round(n * (1 - (Number(B()?.alliances?.benefitHooks?.federation?.serumDiscount) || 0.2))) : n);

// ------------------------------------------------------------------ what can be taken on a hex
/** The things on hex h of system s the faction could own: [{ kind, sat, pk, owner, name, why (why not, or ''), cost, buy }]. */
export function placesAt(v, s, h, e = hexAt(v, s, h)) {
  if (!e || kindAt(e) === '' || !h) return []; const b = bn(v) || {}, out = [], k = key(s, h), claimF = FACTIONS.includes(v.d.claims?.[k]) ? v.d.claims[k] : '';
  const push = (kind, sat = 0) => { const pk = pkOf(s, h, kind, sat), mine = ownList(v).some(l => pkOf(l.s || 0, l.h, l.kind, l.sat) === pk);
    let owner = kind === 'settlement' ? claimF || rulerOf(e) || e.faction || '' : kind === 'base' ? claimF : b.held?.[pk] || claimF || b.defended?.[pk]?.f || '';
    let why = mine ? 'yours' : '';
    if (!why && e.story && !storyTakeable(e, owner)) why = 'A story’s place can’t be taken over.';
    if (!why && v.d.atlantis?.n === h && (v.d.atlantis.s ?? 0) === s && !v.d.atlantis.gone) why = 'Atlantis can’t be taken over.';
    if (!why && kind === 'moon' && !owner && !e.genesis && !(e.steps || []).some(st => st.moon === sat)) why = 'Explore it first (book): explore this moon on a visit, then take it.';
    if (!why && kind === 'base' && owner === 'medusa' && ownStrength(v) < 3) why = `A ${fname('medusa')} Base can’t be captured until you have 3 Strength (core rule): buy it from them as an ally instead.`;
    out.push({ kind, sat, pk, owner, name: e.genesis && kind === 'moon' ? String(e.name || 'Crater Moon') : placeName(e, kind, sat, h), why, cost: Number(KINDS()[kind]?.take) || 0, buy: Number(KINDS()[kind]?.buy) || 0 }); };
  if (v.d.kind === 'campaign' && isBase(v, s, h)) push('base');
  else if (kindAt(e) === 'settlement') push('settlement');
  else if (e.genesis) push('moon', 1);      // Genesis's Crater Moon is a moon (a satellite), not a planet: it costs and makes what a moon does
  else if (kindAt(e) === 'planet') { push('planet'); for (let i = 1; i <= moonsOf(e); i++) push('moon', i); }
  return out;
}
/** A story's place that its story has turned into a Settlement the expansion lets you take (Cloud IX Casino once it is a W.A.R.G. or Corsair
 *  Settlement: the pack's expansions block says which). */
const storyTakeable = (e, owner) => kindAt(e) === 'settlement' && (B()?.expansions?.[e.story]?.takeableIf || []).includes(owner || rulerOf(e) || e.faction);
/** Why the faction can't take or buy over anything this cycle ('' when it can). buy: buying or aid (not while under siege). */
export function actWhy(v, buy = false) {
  const b = bn(v); if (!b?.founded) return 'Found your faction first.'; if (!anyHideout(v)) return 'You need a hideout first.';
  if (lockWhy(v)) return lockWhy(v);
  if (b.acted?.c === cycOf(v)) return `One takeover a cycle (buying and sending aid count): this cycle’s was ${b.acted.what}.`;
  if (b.takeover && b.takeover.c === cycOf(v)) return 'A takeover is under way: finish it or give it up.';
  if (buy && b.siege) return 'Not while one of your locations is under siege.';
  return '';
}
/** Where a hideout may be built (house rule): any explored hex but the star, a Barrier, Atlantis, the Sea of Neon planet, the casino, a Settlement or a Base. */
export function hideoutWhy(v, s, h, e = hexAt(v, s, h)) {
  if (!h) return 'Not at the star.'; if (!e || kindAt(e) === '') return 'Explore the hex first.';
  if ((typeOf(v, s)?.barriers || []).includes(h)) return 'Not on a Barrier.'; if (v.d.kind === 'campaign' && isBase(v, s, h)) return 'Not on a Base.';
  if (kindAt(e) === 'settlement') return 'Not on a Settlement’s hex.'; if (e.story) return 'Not on a story’s place.';
  if (v.d.atlantis?.n === h && (v.d.atlantis.s ?? 0) === s) return 'Not on Atlantis.';
  return '';
}
const haulNeed = v => (anyHideout(v) ? Number(B()?.haul?.nextHaul?.need) || 1 : Number(B()?.haul?.need) || 3);
/** Supplies in the Cargo Hold (owner's ruling 2026-12-24: the First Haul's sources can be used after level 3 too; what they give is kept
 *  there, never expiring, for takeovers and defence). One counts only if it came from a source (src) or a hand tool with its why: a
 *  "Supply" typed into the cargo list by hand doesn't. */
const SUPPLY = () => B()?.haul?.item || 'banner-supply';
const isSupply = x => x?.id === SUPPLY();
const counted = x => !!x?.src;
const nOf = x => Number(x.n) || 1;
export const cargoSupplies = ship => (ship?.cargo || []).filter(x => isSupply(x) && counted(x)).reduce((a, x) => a + nOf(x), 0);
export const handSupplies = ship => (ship?.cargo || []).filter(x => isSupply(x) && !counted(x)).reduce((a, x) => a + nOf(x), 0);
/** The different sources of the supplies in the Cargo Hold (each given by story counts as its own). */
const cargoSources = ship => [...new Set((ship?.cargo || []).filter(x => isSupply(x) && counted(x)).map(x => x.src))];
/** The sources a hideout was built from so far: the First Haul's, then each new system's (the Next Haul needs one not used yet). */
const hideoutSources = b => [...new Set([...(b?.haul?.built || b?.haul?.used || []), ...Object.values(b?.haul?.sys || {})])].filter(x => !String(x).startsWith('story'));
const SRC_WORD = { buy: 'bought', take: 'stripped from a wreck', find: 'salvaged', earn: 'earned, instead of a sidequest’s reward', given: 'given by a friend' };
const srcWord = s => SRC_WORD[s] || (String(s).startsWith('story') ? 'by story' : s);

// ------------------------------------------------------------------ the buttons
function runOp(tx, o) {
  const d = tx.d, s = tx.s, c = tx.cyc, b = tx.b(), v = tx.v, at = d.at || 0, here = hexAt(v, s, at);
  const need = (cond, why) => { if (!cond) tx.no(why); return !cond; };
  if (o.k !== 'found' && need(founded(tx.vNow()), 'Found your faction first.')) return true;
  tx.pref = typeof o.payFrom === 'string' ? o.payFrom : '';
  switch (o.k) {
    case 'found': {
      if (founded(v)) return tx.no('This crew has founded its faction already: one ship, one faction.');
      const byStory = !!o.story; if (byStory && !String(o.storyWhy || '').trim()) return tx.no('Founding by story needs its why: say how the faction came to be.');
      if (byStory && d.mode === 'gm' && !tx.runs) return tx.no('In a game master’s voyage, founding by story is the game master’s (ask them).');
      if (!byStory && !visitedSettlement(v)) return tx.no('First visit a Settlement (or found it by story, with its why).');
      const name = String(o.name || '').trim().slice(0, 60); if (!name) return tx.no('Give your faction a name.');
      const flag = String(o.flag || '').trim().slice(0, 120), colour = /^#[0-9a-f]{6}$/i.test(o.colour || '') ? o.colour : COLOURS[0][0];
      // house rule: factions at Favor 10 become pact brothers before the Belief roll's Favor changes
      const tens = FACTIONS.filter(f => crewFavor(v, f, alive(tx)) >= (B()?.founding?.pactAt || 10));
      tx.set({ ...fresh(), name, flag, colour, level: 0, founded: { c, s }, first: String(alive(tx)[0]?.id || ''), firstName: alive(tx)[0]?.name || '', allies: Object.fromEntries(tens.map(f => [f, { kind: 'pact', c, founder: true }])), founderDue: tens });
      tx.say(`The crew founded ${name}${flag ? ` (${flag})` : ''}.${byStory ? ` By story (${o._by || 'the crew'}): ${String(o.storyWhy).trim().slice(0, 200)}.` : ''}`); if (tens.length) tx.say(`Old friends at Favor 10 are pact brothers at once: ${tens.map(fname).join(', ')}. Play each one’s founder’s pact.`);
      const p = pickRow(tx, LEVEL(1)?.table, o); if (!p) return true; levelUp(tx, 1, LEVEL(1).table, p.at, o, p.n); return true;
    }
    case 'level': {
      const due = dueLevel(tx.vNow()), n = due || nextLevel(tx.vNow()), L = LEVEL(n); if (!L) return tx.no('Your faction is at its last level.');
      // a press carries the level it was made for: a second press (or one from a page that hadn't caught up) is refused, never rolled again
      if (o.lv !== undefined && o.lv !== '' && Number(o.lv) !== n) { const r0 = resultOf(tx.vNow(), Number(o.lv)); return tx.no(r0 ? `Level ${o.lv} was rolled already${r0.by ? ` (by ${r0.by})` : ''}: ${rname(rowOf(r0.table, r0.at))}. The panel has moved on${LEVEL(n) ? ` to level ${n}` : ''}.` : `That button was for level ${o.lv}: the panel has moved on.`); }
      if (n === 3 && !anyHideout(tx.vNow()) && due === 3) return runOp(tx, { ...o, k: 'build' });      // level 3 reached by story: the hideout is built here, with its roll
      if (!due) {
        if (n === 3 && !anyHideout(tx.vNow())) return tx.no('Level 3 is reached by building the hideout.');
        if (!levelReady(tx.vNow(), n, alive(tx))) return tx.no(`Not yet: ${checksOf(tx.vNow(), n, alive(tx)).filter(x => !x.ok).map(x => x.text).join('; ')}.`); }
      if (n === 10 && !b.legacy) { const w = legacyWhy(tx.vNow(), o); if (w) return tx.no(w); }
      // level 10's result is the Legacy: one roll (a one-map game that rolled it at level 7 keeps that one)
      const lg = n === 10 && b.legacy ? { at: b.legacy.at, n: b.legacy.n ?? null } : null;
      const p = lg || (n === 3 ? pickHideout(tx, L.table, o) : pickRow(tx, L.table, o)); if (!p) return true; const r = levelUp(tx, n, L.table, p.at, lg ? { why: b.legacy.why || 'the Legacy rolled before', _by: o._by } : o, p.n);
      if (n === 3) { const h = hideout(tx.vNow()) || ownList(tx.vNow()).find(l => l.kind === 'hideout'); if (h && b.since) tx.say(`The hideout on hex ${h.h} still stands: new leaders, a new purpose for it (write in the journal how the place changed).`); if (h && !hideoutResult(tx, h, r, o, p)) return true; }
      if (n === 7) { const pl = planets(tx.vNow()).find(l => l.id === o.planet) || (planets(tx.vNow()).length === 1 ? planets(tx.vNow())[0] : null);
        if (pl) { tx.set({ locations: tx.b().locations.map(l => ({ ...l, homeworld: l.id === pl.id })) }); tx.say(`${pl.name} is your homeworld.`); } else tx.say('Choose your homeworld from the planets you own (when you own one).'); }
      if (n === 9) tx.set({ greatWork: { paid: 0 } });
      if (n === 10) { if (!lg) { tx.set({ legacy: { at: p.at, n: p.n, why: String(o.why || '').slice(0, 300), c } }); fallenSay(tx, o); } winTen(tx); }
      if (n === 7 && d.kind !== 'campaign' && !b.won) { tx.set({ won: { c, how: 'level 7, one map' } }); tx.say(`A one-map game is won at level 7 (owner’s ruling 2026-12-24): ${b.name} has won. Roll ${LG()} as its ending, and play on towards level 10 if you like.`); }
      return true;
    }
    case 'homeworld': { const pl = planets(tx.vNow()).find(l => l.id === o.planet); if (!pl) return tx.no('Pick a planet you own.'); if (!resultOf(tx.vNow(), 7)) return tx.no('That comes with level 7.'); tx.set({ locations: b.locations.map(l => ({ ...l, homeworld: l.id === pl.id })) }); return tx.say(`${pl.name} is your homeworld.`); }
    case 'shield': { const l = b.locations.find(x => x.id === o.loc); if (!l) return tx.no('Pick one of your locations.'); if (!greatWorkOn(tx.vNow()) || !resultRow(tx.vNow(), 9)?.hook || resultRow(tx.vNow(), 9).hook.where !== 'chosen') return tx.no('Your level 9 result doesn’t do that, or it isn’t paid yet.'); tx.set({ locations: b.locations.map(x => ({ ...x, shield: x.id === l.id })) }); return tx.say(`${rname(resultRow(tx.vNow(), 9))} covers ${l.name}: rivals can never go for it.`); }
    case 'answer': { const n = Number(o.level), r = resultOf(tx.vNow(), n), t = String(o.text || '').trim().slice(0, 600); if (!r) return tx.no('That level isn’t reached yet.'); if (!t) return tx.no('Write the answer first.');
      tx.set({ results: b.results.map(x => (x.level === n ? { ...x, answer: t } : x)) }); return tx.say(`Level ${n}: “${qOf(r) || 'The question'}” ${t}`); }
    case 'note': { const t = String(o.text || '').trim().slice(0, 600); if (!t) return tx.no('Write it first.'); return tx.say(`${String(o.topic || 'Your faction').slice(0, 80)}: ${t}`); }
    case 'follower': { const nm = String(o.name || '').trim().slice(0, 60), why = String(o.why || '').trim().slice(0, 300); if (!nm || !why) return tx.no(`Fill in both boxes: ${!nm ? 'who your first follower is' : ''}${!nm && !why ? ' and ' : ''}${!why ? 'why they believe in it' : ''}.`); if (b.follower) return tx.no(`Your first follower is ${b.follower.name} already.`); tx.set({ follower: { name: nm, why, c } }); return tx.say(`Our first follower: ${nm}. ${why}`); }
    case 'reckoning': {
      if ((b.level || 0) < 8) return tx.no(`${RK()} comes before level 9.`); const from = resultOf(tx.vNow(), Number(o.from)); if (!from?.answer) return tx.no('Pick an answer you wrote at an earlier level.');
      if (!b.reckonRoll && !o.fought) return tx.no('Play it with at least one Challenge Roll (the button) or a fight (tick “We fought”).'); const t = String(o.text || '').trim().slice(0, 600); if (!t) return tx.no('Write what it changed.');
      tx.set({ reckoning: true, reckonFrom: from.level }); return tx.say(`${RK()}: “${from.answer}” came back. ${t}`); }
    case 'reckroll': { const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who rolls.'); const r = roll(tx, who, o.stat || 'min'); tx.set({ reckonRoll: { ok: r.ok, c } }); return tx.say(`${RK()}: ${r.text}.`); }
    case 'haul': return haulOp(tx, o);
    case 'build': {
      if (need(!hideout(tx.vNow()), 'There’s a hideout in this system already.')) return true;
      const w = hideoutWhy(v, s, at, here); if (w) return tx.no(w);
      const first = !anyHideout(v), story3 = first && ((b.level || 0) >= 3 || Number(b.due) === 3), ship = tx.ship(), src = cargoSources(ship);
      if (first && !story3 && o.pick !== undefined && o.pick !== '' && o.pick !== null && !o.roll && !String(o.why || '').trim()) return tx.no('Choosing a result needs a story reason: write why.');
      let spent = 0, used = [];
      if (first && !story3) {      // the First Haul: three supplies, each from a different source, all spent
        const n = haulNeed(v); if (src.length < n) return tx.no(`That needs ${n} supplies in the Cargo Hold, each from a different source; there ${src.length === 1 ? 'is' : 'are'} ${src.length}${handSupplies(ship) ? ` (and ${handSupplies(ship)} added by hand, which don’t count)` : ''}.`);
        const want = src.slice(0, n); for (const x of want) used.push(...takeCargo(tx, 1, y => y.src === x)); spent = used.length;
      } else if (!first) {      // the Next Haul (a new system): 1 supply from a source no hideout was built from yet
        const done = hideoutSources(b), ok = src.filter(x => !done.includes(x)); if (!ok.length) return tx.no(`A new system’s hideout needs ${haulNeed(v)} supply in the Cargo Hold from a source you haven’t built a hideout from yet (used: ${done.map(srcWord).join(', ') || 'none'}).`);
        used = takeCargo(tx, 1, y => y.src === ok[0]); spent = used.length; tx.set({ haul: { ...(tx.b().haul || {}), sys: { ...(tx.b().haul?.sys || {}), [s]: ok[0] } } });
      }
      if (first && !story3) tx.set({ haul: { ...(tx.b().haul || {}), built: used } });
      const loc = claim(tx, { kind: 'hideout', s, h: at }, first ? (story3 ? 'by story' : 'haul') : 'next haul');
      tx.say(story3 ? `The hideout is built: level 3 was reached by story, so it needs no supplies.` : `The hideout is built (${spent} suppl${spent === 1 ? 'y' : 'ies'} spent: ${used.map(srcWord).join(', ')}).`);
      if (!first) tx.say(`It keeps your level 3 result${resultRow(tx.vNow(), 3) ? ` (${rname(resultRow(tx.vNow(), 3))})` : ''}.`);
      if (first) { const r0 = resultOf(tx.vNow(), 3);
        if (r0 && !dueLevel(tx.vNow())) { const r = rowOf(r0.table, r0.at); tx.say(`Its result stays: ${rname(r)}.`); hideoutResult(tx, loc, r, {}, { at: r0.at, n: r0.roll ?? 0 }); }
        else { const p = pickHideout(tx, LEVEL(3).table, o); if (!p) return true; const r = levelUp(tx, 3, LEVEL(3).table, p.at, o, p.n); hideoutResult(tx, loc, r, o, p); }
        waitedFavor(tx); }
      return true;
    }
    case 'take': case 'buy': return takeOp(tx, o);
    case 'tk': return takeStep(tx, o);
    case 'aid': {
      const f = o.f, why = actWhy(tx.vNow(), true); if (why) return tx.no(why); if (!FACTIONS.includes(f)) return tx.no('Pick a faction.');
      const a = B()?.aid || {}, fav = favorNow(tx, f); if (fav < (a.favorFrom ?? 0) || fav > (a.favorTo ?? 4)) return tx.no(`Aid works at Favor ${a.favorFrom ?? 0} to ${a.favorTo ?? 4}; the crew has ${fav} with the ${fname(f)}.`);
      if (!holdings(v, f).some(x => !x.claimed && !x.fallen)) return tx.no(`You must have found one of the ${fname(f)}’s Settlements.`);
      const w = spend(tx, Number(a.cost) || 3, `aid to the ${fname(f)}`); if (w) return tx.no(w);
      tx.set({ acted: { c, what: `aid to the ${fname(f)}` } }); favorAll(tx, { [f]: Number(a.favor) || 1 }, 'aid'); return true;
    }
    case 'send': {
      const v2 = tx.vNow(), sup = JSON.parse(JSON.stringify(supplies(v2))), from = o.from === 'x' ? 'x' : o.from, to = o.to, lk = lockWhy(v2); if (lk) return tx.no(lk);
      if (from === to) return tx.no('Pick another location to send it to.'); if (!ownHere(v2).some(l => l.id === to)) return tx.no('Pick where it goes.');
      // one path for a siege: supplies for a besieged location go in the siege's full number at once (its "Send" button), never one by one
      if (tx.b().siege?.loc === to) { tx.pref = from === 'x' ? '' : from; return siegeOp(tx, { ...o, do: 'send' }); }
      if (from === 'cargo') { if (!cargoSupplies(tx.ship())) return tx.no('No supply stored in the Cargo Hold.'); takeCargo(tx, 1); }      // owner's ruling 2026-12-24: stored supplies defend
      else if (from === 'x') { if (!(sup.x > 0)) return tx.no('No spare supply left.'); sup.x--; } else { if (!(sup.kept[from] > 0)) return tx.no('No supply kept there to send.'); sup.kept[from]--; }
      sup.kept[to] = (sup.kept[to] || 0) + 1; tx.set({ sup }); return tx.say(`1 supply${from === 'cargo' ? ' from the Cargo Hold' : ''} sent to #${numOf(v2, to)} as defense.`);
    }
    case 'step3': return step3(tx, o);
    case 'watch': case 'law6': case 'resolve': case 'face': return resolveOp(tx, o);
    case 'event': return eventOp(tx, o);
    case 'siege': return siegeOp(tx, o);
    case 'retake': {
      const h = hideout(tx.vNow()); if (!h?.overrun) return tx.no('Your hideout isn’t overrun.'); if (at !== h.h) return tx.no('Go to the hideout first.');
      const kf = `bn:retake:${h.id}`; if (o.do === 'fight') { const r = factionFight(h.by || enemies(v, alive(tx))[0] || 'corsair', 'troops', 0, tx.rng); if (!r) return tx.no('There’s no Troops table for that faction.'); tx.say(r.text); return startFight(tx, r.refs, kf, alliesFor(v)); }
      if (!won(v, kf)) return tx.no('Beat the rival’s Troops there first.');
      tx.set({ locations: b.locations.map(l => (l.id === h.id ? { ...l, overrun: false, by: '' } : l)), calm: c + calmFor(enemies(v, alive(tx)).length) }); return tx.say('The hideout is retaken: your faction’s benefits are on again.');
    }
    case 'trouble': return troubleOp(tx, o);
    case 'mission': return missionOp(tx, o);
    case 'quest': return questOp(tx, o);
    case 'promise': {
      const f = o.f; if (allyOf(v, f, alive(tx)) !== 'treaty') return tx.no('Only a treaty has a promise.'); const n = (Number(b.promises?.[f]) || 0) + 1; tx.set({ promises: { ...(b.promises || {}), [f]: n } });
      if (n >= 2) return betray(tx, f, 'a promise broken twice'); favorAll(tx, { [f]: Number(B()?.alliances?.promise?.firstBreak) || -2 }, 'a broken promise'); return tx.say(`The promise to the ${fname(f)} is broken once: the next time is a betrayal.`);
    }
    case 'endtreaty': {
      const f = o.f; if (allyOf(v, f, alive(tx)) !== 'treaty') return tx.no('There’s no treaty with them to end.'); if (rulerOf(here || {}) !== f && d.claims?.[key(s, at)] !== f) return tx.no(`End it openly at one of the ${fname(f)}’s Settlements.`);
      const al = { ...(b.allies || {}) }; delete al[f]; tx.set({ allies: al }); setFavor(tx, f, Number(B()?.changingCourse?.endTreaty?.favor) || -1); return tx.say(`The treaty with the ${fname(f)} is over: Favor -1. It can be earned again.`);
    }
    case 'betray': if (!o.sure) return tx.no('Press again to be sure.'); if (allyOf(v, o.f, alive(tx)) === 'pact') return tx.no('A pact can never end (book): a pact brother can’t be betrayed.'); return betray(tx, o.f, String(o.why || 'the crew’s choice').slice(0, 120));
    case 'gw': {
      if (!resultOf(tx.vNow(), 9)) return tx.no(`${GW()} comes with level 9.`); const g = b.greatWork || { paid: 0 }; if (g.paid >= 3) return tx.no(`${GW()} is finished.`); if (g.c === c) return tx.no('One payment a cycle.');
      const why = spend(tx, 5, GW()); if (why) return tx.no(why); tx.set({ greatWork: { paid: g.paid + 1, c } }); return tx.say(`${GW()}: payment ${g.paid + 1} of 3${g.paid + 1 >= 3 ? '. It stands, and its benefit is on.' : '.'}`);
    }
    case 'voice': {
      const r = resultRow(tx.vNow(), 9); if (!greatWorkOn(tx.vNow()) || r?.hook?.favorPick === undefined) return tx.no('Your level 9 result doesn’t do that, or it isn’t paid yet.');
      const last = b.cooldowns?.voice; if (last !== undefined && c - last < (Number(r.hook.every) || 6)) return tx.no(`Once every ${r.hook.every || 6} cycles: next at cycle ${last + (r.hook.every || 6)}.`);
      if (!FACTIONS.includes(o.f)) return tx.no('Pick a faction.'); tx.set({ cooldowns: { ...(b.cooldowns || {}), voice: c } }); favorAll(tx, { [o.f]: 1 }, rname(resultRow(tx.vNow(), 9))); return true;
    }
    case 'stock': return stockOp(tx, o);
    case 'stockpick': {
      const st = [...(b.stock?.[o.pk] || [])], x = st[Number(o.i)]; if (!x || typeof x === 'string') return tx.no('Nothing to pick there.');
      const ok = x.pick.flatMap(id => T(id)?.rows || []).some(r => r.stock === o.g); if (!ok || st.includes(o.g)) return tx.no('Pick an item from its tables that isn’t in stock already.');
      st[Number(o.i)] = o.g; tx.set({ stock: { ...b.stock, [o.pk]: st } }); return tx.say(`Special stock: ${get('gear', o.g)?.name || o.g} was picked.`);
    }
    case 'council': { const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who speaks.'); const r = roll(tx, who, o.stat || 'min'); tx.set({ council: { ...(b.council || {}), rolls: [...(b.council?.rolls || []), { clash: String(o.clash || '').slice(0, 120), ok: r.ok }] } }); return tx.say(`The council of allies${o.clash ? `, ${String(o.clash).slice(0, 120)}` : ''}: ${r.text}.`); }
    case 'councildone': if (!(b.council?.rolls || []).length) return tx.no('Settle each clash with a Challenge Roll first.'); tx.set({ council: { ...b.council, done: true } }); return tx.say('The council of allies is over.');
    case 'legacy': {
      const oneMap = d.kind !== 'campaign'; if (!((b.level || 0) >= 10 || (oneMap && (b.level || 0) >= 7))) return tx.no(oneMap ? `${LG()} comes at level 7 in a one-map game (or level 10).` : `${LG()} comes at level 10.`); if (b.legacy) return tx.no(`${LG()} has been rolled.`);
      if (dueLevel(tx.vNow())) return tx.no(`First roll (or choose) level ${dueLevel(tx.vNow())}’s result: ${LG()} comes after it.`);
      const w = legacyWhy(tx.vNow(), o); if (w) return tx.no(w);
      const p = pickRow(tx, B()?.win?.legacy || 'banner-legacy', o); if (!p) return true; const r = rowOf(B()?.win?.legacy || 'banner-legacy', p.at); tx.set({ legacy: { at: p.at, n: p.n, why: String(o.why || '').slice(0, 300), c } });
      fallenSay(tx, o); return tx.say(`${LG()}: ${r?.name}. ${plain(r?.cells?.[1] || '')}${r?.question ? ` Question: ${r.question}` : ''}`);
    }
    case 'lastpage': { const t = String(o.text || '').trim().slice(0, 1200); if (!b.legacy) return tx.no(`Roll ${LG()} first.`); if (!t) return tx.no('Write the last page first.'); tx.set({ lastPage: t }); if (o.end) tx.put('over', true); return tx.say(`The last page, a hundred years later: ${t}`); }
    case 'refugees': {
      if (o.do === 'away') { tx.say('The crew turned the refugees away.'); if (allyOf(v, 'warg', alive(tx)) === 'treaty') return runOp(tx, { k: 'promise', f: 'warg' }); return true; }
      const n = Math.max(0, Math.min(500, Number(o.scraps) || 0)), who = pickWho(tx, o.who); if (n && who) { const w = tx.charge(who, { scraps: n }); if (w) return tx.no(w); } return tx.say(`The crew took in refugees${n ? ` (${n} Scraps)` : ''}.`);
    }
    case 'arrive': {
      const f = o.f; if (!FACTIONS.includes(f) || allyOf(v, f, alive(tx)) || gone(v, f) || holdings(v, f).some(x => !x.claimed && !x.fallen)) return tx.no('That faction doesn’t need a new Settlement.');
      const free = allHex().filter(n => !d.hexes?.[key(s, n)] && !(typeOf(v, s)?.barriers || []).includes(n)), any = allHex().filter(n => !ownAt(v, s, n).length && kindAt(hexAt(v, s, n)) !== 'settlement');
      const n = (free.length ? free : any)[Math.floor((tx.rng(free.length || any.length || 1) - 1))]; if (!n) return tx.no('There’s no hex left for it.');
      tx.put('hexes', { ...(tx.get('hexes') || {}), [key(s, n)]: { name: `${fname(f)} Settlement`, kind: 'settlement', placed: true, faction: f, cycle: c, at: Date.now() } }); return tx.say(`The last to arrive: a ${fname(f)} Settlement appears on hex ${n}.`);
    }
    case 'wake': { const w = wakeHere(v); if (!w) return tx.no('Only just after an Abyssal Scar, with your hideout’s result that lets you wake there.'); tx.put('at', w.h); tx.set({ woke: Number(v.d.scarC ?? c) }); return tx.say(`After the Abyssal Scar the crew wakes at the hideout (hex ${w.h}) instead of at the STAR.`); }
    case 'seller': {      // owner's ruling 2026-12-24: at any Settlement, look for someone who sells contraband (a Social Roll), at the book's price
      const g = String(o.g || 'contraband-package'), gear = get('gear', g); if (!gear) return tx.no('That isn’t in your books.'); if (!(tx.atSettle ?? (kindAt(here) === 'settlement'))) return tx.no('Look for a seller at a Settlement.');
      const k0 = `${s}:${at}`; if (b.seller?.c === c && b.seller.at === k0) return tx.no(b.seller.ok ? 'You found the seller here this cycle: buy from them below.' : 'Nobody here would sell to you this cycle.');
      const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who asks around.'); const r = roll(tx, who, o.stat || 'min'); tx.set({ seller: { c, at: k0, ok: r.ok, g } }); return tx.say(`Looking for a seller of ${gear.name}: ${r.text}${r.ok ? '.' : ': nobody sells to you here this cycle.'}`);
    }
    case 'buyc': {
      const g = String(b.seller?.g || ''), gear = get('gear', g), k0 = `${s}:${at}`; if (!gear || !b.seller?.ok || b.seller.c !== c || b.seller.at !== k0) return tx.no('Find a seller here first (a Social Roll).');
      const cost = contrabandPrice(gear); if (!cost) return tx.no(`Your books give no price for ${gear.name}.`); const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who buys.');
      const w = tx.charge(who, cost); if (w) return tx.no(w); const c0 = JSON.parse(JSON.stringify(tx.who(who.purse ? alive(tx)[0] : who))), where = K.stow(c0, gear); if (!where) return tx.no(`${who.name || 'They'} have no room for it.`); tx.change(c0);
      return tx.say(`${who.name || 'A Spacefarer'} bought ${gear.name} under the counter (${costText(cost)}): ${where}.`);
    }
    case 'sellc': {
      const g = String(o.g || 'contraband-package'), gear = get('gear', g), sw = sellWhy(tx.vNow(), s, at); if (!gear) return tx.no('That isn’t in your books.'); if (sw.why) return tx.no(sw.why);
      const price = gear.sell?.serum ? { serum: Number(gear.sell.serum) } : gear.cost?.serum ? { serum: Number(gear.cost.serum) } : null; if (!price) return tx.no(`Your books give no price for ${gear.name}.`);
      const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who sells it.'); const c2 = K.useUp(tx.who(who), g); if (!c2) return tx.no(`${who.name || 'They'} carry no ${gear.name}.`);
      tx.change({ ...c2, serum: (Number(c2.serum) || 0) + price.serum }); tx.set({ sold: { c, at: `${s}:${at}`, n: (b.sold?.c === c && b.sold.at === `${s}:${at}` ? Number(b.sold.n) || 0 : 0) + 1 } });
      return tx.say(`${who.name || 'A Spacefarer'} sold a ${gear.name} (${sw.how}) for ${price.serum} Serum.`);
    }
    case 'ready': { if (d.mode !== 'gm') return tx.no('Only in a game master’s voyage.'); tx.set({ ready: { c, by: [...new Set([...(b.ready?.c === c ? b.ready.by || [] : []), ...alive(tx).map(x => x.name || 'A Spacefarer')])].slice(0, 6) } }); return tx.say(`The crew’s supplies for cycle ${c} are allocated: the game master may make the end-of-cycle roll.`); }
    case 'outpost': return outpostOp(tx, o);
    case 'story': return storyOp(tx, o);
    case 'fight': { const refs = (o.refs || []).filter(x => typeof x === 'string').slice(0, 12); return startFight(tx, refs, String(o.key || `bn:${c}`).slice(0, 80)); }
    default: return tx.no('That button isn’t known here.');
  }
}
/** The hand tools (owner's ruling 2026-12-24): o.do names the tool, o.why the story reason (needed). Normal buttons keep their checks. */
function storyOp(tx, o) {
  const why0 = String(o.why || '').trim(), why = why0.length > 300 ? `${why0.slice(0, 299)}…` : why0; if (!why) return tx.no('Say why first: what in the story makes it so (the why box).');
  const v = tx.vNow(), b = tx.b(), c = tx.cyc, by = o._by || 'Someone aboard', said = t => tx.say(`By story (${by}): ${t}. Why: ${why}.`), f = FACTIONS.includes(o.f) ? o.f : '', f2 = FACTIONS.includes(o.f2) ? o.f2 : '';
  const fav = () => crewFavor(v, f, alive(tx));
  switch (o.do) {
    case 'level': { if (dueLevel(v)) return tx.no(`Level ${dueLevel(v)} is reached already: roll or choose its result.`); const n = nextLevel(v); if (!LEVEL(n)) return tx.no('Your faction is at its last level.');
      tx.set({ level: n, due: n, marks: { ...(b.marks || {}), [n]: { c, ...deeds(b) } } });
      if (n === 3 && !anyHideout(v)) return said(`level 3 is reached without its requirements: build the hideout where the ship is (it needs no supplies now), with its roll, on the faction’s panel`);
      return said(`level ${n} is reached without its requirements; roll or choose its result`); }
    case 'supply': { const n = Math.max(1, Math.min(6, Math.round(Number(o.n) || 1))), ship = tx.ship(); if ((ship.cargo || []).length + n > 6) return tx.no('The Cargo Hold is full (6 slots): each supply takes one.');
      for (let i = 0; i < n; i++) addSupply(tx, `story:${c}:${newId(4)}`); return said(`${n} suppl${n === 1 ? 'y' : 'ies'} into the Cargo Hold (each counts as its own source)`); }
    case 'favor': { if (!f) return tx.no('Pick a faction.'); const to = o.to !== undefined && o.to !== '' && Number.isFinite(Number(o.to)) ? clampF(Math.round(Number(o.to))) : null;
      const list = alive(tx); if (!list.length) return tx.no('Nobody aboard is alive to have Favor.');
      if (to !== null) {      // set it: every Spacefarer aboard to that number (inside the alliance limits)
        const x = capped(b, f, to), was = fav(); if (x !== to && x === was) return tx.no(`That can’t be: ${capWhy(b, f, to - was)}. Nothing was changed.`);
        if (list.every(c0 => (Number((tx.who(c0) || c0).favor?.[f]) || 0) === x)) return tx.no(`Everyone aboard has ${x} Favor with the ${fname(f)} already.`);
        for (const c0 of list) { const c1 = tx.who(c0) || c0; tx.change({ ...c1, favor: { ...(c1.favor || {}), [f]: x } }); }
        tx.set({ favor: { ...(tx.b().favor || {}), [f]: (Number(tx.b().favor?.[f]) || 0) + (x - was) } });
        return said(`Favor with the ${fname(f)} set to ${x}${x !== to ? ` (not ${to}: ${capWhy(b, f, to - was)})` : ''}`); }
      const n = Math.max(-20, Math.min(20, Math.round(Number(o.by) || 0))); if (!n) return tx.no('Give a change (+1, −2) or a number to set it to.');
      if (list.every(c0 => { const y = Number((tx.who(c0) || c0).favor?.[f]) || 0; return capped(b, f, y + n) === y; })) return tx.no(`That can’t be: ${capWhy(b, f, n)}. Nothing was changed.`);
      const was = fav(); favorAll(tx, { [f]: n }, 'a story'); const got = favorNow(tx, f) - was; return said(`${n > 0 ? '+' : ''}${n} Favor with the ${fname(f)}${got !== n ? ` (only ${got > 0 ? '+' : ''}${got}: ${capWhy(b, f, n)})` : ''}`); }
    case 'ally': { if (!f) return tx.no('Pick a faction.'); const al = { ...(b.allies || {}) };
      if (o.kind === 'end') { if (!al[f]) return tx.no('There’s no alliance with them.'); delete al[f]; tx.set({ allies: al }); return said(`the ${al[f]?.kind || 'alliance'} with the ${fname(f)} is over`); }
      const kind = o.kind === 'pact' ? 'pact' : 'treaty'; al[f] = { kind, c, story: true }; tx.set({ allies: al, betrayed: (b.betrayed || []).filter(x => x !== f) }); return said(`a ${kind} with the ${fname(f)} is ${kind === 'pact' ? 'sworn' : 'signed'}`); }
    case 'gone': { if (!f) return tx.no('Pick a faction.'); if (o.back) { tx.set({ gone: (b.gone || []).filter(x => x !== f), back: [...new Set([...(b.back || []), f])] }); return said(`the ${fname(f)} are back`); }
      tx.set({ gone: [...new Set([...(b.gone || []), f])], back: (b.back || []).filter(x => x !== f) }); return said(`the ${fname(f)} are gone`); }
    case 'addloc': { const kind = ['moon', 'planet', 'settlement', 'base', 'outpost'].includes(o.kind) ? o.kind : 'outpost', h = Math.max(1, Math.min(36, Number(o.h) || tx.d.at || 0)); if (!h) return tx.no('Say which hex (1 to 36).');
      const e = hexAt(v, tx.s, h), place = e?.story && !storyTakeable(e) ? ' (it is a story’s place: its story goes on as written)' : '';
      claim(tx, { kind, s: tx.s, h, sat: kind === 'moon' ? Math.max(1, Number(o.sat) || 1) : 0, f: '', name: String(o.name || '').trim().slice(0, 60) || undefined }, 'by story'); return said(`a ${kindName(kind).toLowerCase()} on hex ${h} is yours${place}`); }
    case 'droploc': { const l = ownList(v).find(x => x.id === o.loc); if (!l) return tx.no('Pick one of your locations.'); if (l.kind === 'hideout' && ownList(v).filter(x => x.kind === 'hideout').length === 1) return tx.no('That is your hideout: a faction keeps its hideout.');
      const besieged = b.siege?.loc === l.id, n0 = numOf(v, l.id), rolled = b.roll?.loc === l.id && !b.roll.done, tr = b.trouble?.loc === l.id;
      tx.set({ locations: (b.locations || []).filter(x => x.id !== l.id), ...(besieged ? { siege: null } : {}), ...(rolled ? { roll: { ...b.roll, loc: null, done: true, threat: 'quiet', words: `${b.roll.words || ''} (#${n0} ${l.name} is no longer yours: nothing to go for.)`.trim() } } : {}), ...(tr ? { trouble: null } : {}) });
      said(`${l.name} (#${n0}) is no longer yours${besieged ? `; the ${fname(b.siege.by)} siege of it is over` : ''}${(b.level || 0) > 1 ? `. Levels reached stay (level ${b.level})` : ''}`);
      if (besieged) calmAfter(tx, 'The siege is over'); return true; }
    case 'supplies': { const l = ownList(v).find(x => x.id === o.loc); if (!l) return tx.no('Pick one of your locations.'); const n = Math.max(0, Math.min(30, Math.round(Number(o.n) || 0))), sup = JSON.parse(JSON.stringify(supplies(v)));
      sup.kept[l.id] = n; tx.set({ sup }); return said(`${l.name} keeps ${n} suppl${n === 1 ? 'y' : 'ies'} this cycle`); }
    case 'mission': { const m = b.missions?.open; if (m && !missionReward(tx, m, o)) return true;      // the open mission's reward still comes
      tx.set({ missions: { ...(tx.b().missions || {}), done: (Number(b.missions?.done) || 0) + 1, open: null, ...(m ? { places: [...(b.missions?.places || []), key(m.s || 0, m.to || tx.d.at || 0)].slice(-40) } : {}) } }); return said(`${m ? 'the open mission' : 'a mission of your Work'} counts as done (${(Number(b.missions?.done) || 0) + 1} in all)${m ? ', its reward paid' : ''}`); }
    case 'endsiege': { if (!b.siege) return tx.no('No location is under siege.'); const l = ownList(v).find(x => x.id === b.siege.loc); tx.set({ siege: null }); said(`the siege of ${l?.name || 'your location'} by the ${fname(b.siege.by)} ends, and it holds`); calmAfter(tx, 'The siege is over'); return true; }
    case 'skiproll': { if (b.roll?.c === c && !b.roll.done) { tx.set({ roll: { ...b.roll, done: true, threat: b.roll.kind === 'rival' ? 'quiet' : b.roll.threat, story: true } }); return said('this cycle’s roll is settled with nothing more happening'); }
      if (b.roll?.c === c) return tx.no('This cycle’s roll is settled already.'); tx.set({ roll: { c, kind: 'story', done: true } }); return said('no end-of-cycle roll this cycle'); }
    case 'attacker': { const r = b.roll?.c === c && b.roll.kind === 'rival' && !b.roll.done ? b.roll : null; if (!r) return tx.no('There’s no rival roll waiting this cycle.'); if (!f) return tx.no('Pick the attacker.');
      tx.set({ roll: { ...r, by: f, two: [f] } }); return said(`the attacker is the ${fname(f)}`); }
    case 'target': { const r = b.roll?.c === c && b.roll.kind === 'rival' && !b.roll.done ? b.roll : null; if (!r) return tx.no('There’s no rival roll waiting this cycle.'); const l = ownList(v).find(x => x.id === o.loc); if (!l) return tx.no('Pick the target.');
      tx.set({ roll: { ...r, loc: l.id, words: `Target by story: #${numOf(v, l.id)} ${l.name}.` } }); return said(`the rival goes for ${l.name}`); }
    case 'feud': { if (!f || !f2 || f === f2) return tx.no('Pick two different factions.'); const feuds = [...(b.feuds || []), { a: f, b: f2, c }].slice(-20), sg = b.siege && [f, f2].includes(b.siege.by) ? b.siege : null;
      tx.set({ feuds, ...(sg ? { siege: null } : {}) }); said(`the ${fname(f)} and the ${fname(f2)} turn on each other (−1 Favor between them, noted)${sg ? `; the ${fname(sg.by)} lift the siege` : ''}`); if (sg) calmAfter(tx, 'The siege is over'); return true; }
    case 'note': return said(String(o.text || '').trim().slice(0, 300) || 'a turn of the story');
  }
  return tx.no('Pick a hand tool.');
}
/** Where contraband can be sold here ({ how } or { why }): at your hideout once a visit with a hideout result that sells it, or at any
 *  location you own with the Corsair treaty's benefit (the Market handles Corsair Settlements). */
export function sellWhy(v, s = v.d.s || 0, h = v.d.at || 0) {
  if (!founded(v)) return { why: 'Found your faction first.' }; const mine = ownAt(v, s, h), b = bn(v), c = cycOf(v), here = b.sold?.c === c && b.sold.at === `${s}:${h}` ? Number(b.sold.n) || 0 : 0;
  const hk = mine.some(l => l.kind === 'hideout') ? hooks(v, 'visit', x => x.where === 'hideout' && x.sell)[0] : null;
  if (mine.length && allyOf(v, 'corsair')) return { how: `the ${fname('corsair')} treaty: at a location you own` };
  if (hk) return here >= (Number(hk.hook.n) || 1) ? { why: `${rname(hk.row)}: one a visit, and this visit’s is sold.` } : { how: rname(hk.row) };
  return { why: mine.length ? 'Nothing of yours lets you sell contraband here.' : 'Sell it at your hideout (with a result that lets you) or a location you own (with the Corsair treaty).' };
}
/** No unclaimed moon found in this system: { h } of the first planet hex with a moon nobody holds, or null. */
function freeMoon(v, s) {
  const b = bn(v) || {};
  for (const [k, e] of Object.entries(v.d.hexes || {})) { const [s0, h] = k.split(':').map(Number); if (s0 !== s || kindAt(e) !== 'planet') continue;
    for (let i = 1; i <= moonsOf(e); i++) { const pk = pkOf(s, h, 'moon', i); if (ownList(v).some(l => pkOf(l.s || 0, l.h, l.kind, l.sat) === pk)) continue; if (b.held?.[pk] || b.defended?.[pk]?.f || FACTIONS.includes(v.d.claims?.[k])) continue; return { h }; } }
  return null;
}
/** The empty hexes in a faction's space nearby, for an outpost: unexplored (or found empty) hexes next to its Settlements here (or that
 *  are claimed as its space), the nearest ring that has any. [] when it has no space found here. */
export function outpostHexes(v, f, s = v.d.s || 0) {
  const homes = holdings(v, f, s).filter(x => !x.fallen).map(x => x.n), claimed = allHex().filter(n => v.d.claims?.[key(s, n)] === f);
  const empty = n => { const e = hexAt(v, s, n); return n && (!e || e.blank) && !(typeOf(v, s)?.barriers || []).includes(n) && !ownAt(v, s, n).length && !(v.d.kind === 'campaign' && isBase(v, s, n)) && !(v.d.atlantis?.n === n && (v.d.atlantis.s ?? 0) === s); };
  if (!homes.length && !claimed.length) return [];
  const inSpace = claimed.filter(empty); if (inSpace.length) return inSpace;
  for (let r = 1; r <= 3; r++) { const ring = allHex().filter(n => empty(n) && homes.some(h => dist(h, n) === r)); if (ring.length) return ring; }
  return [];
}
/** Why the crew can't make an outpost in f's space now ('' when it can). Owner's ruling 2026-12-24: at Favor 10 with a faction and no
 *  unclaimed moon found in this system, once per system. */
export function outpostWhy(v, f, sheets) {
  const b = bn(v), s = v.d.s || 0; if (!b?.founded) return 'Found your faction first.'; if (!FACTIONS.includes(f)) return 'Pick a faction.'; if (!hideout(v)) return 'Build your hideout in this system first.';
  if ((b.outposts || {})[s] !== undefined) return `Once a system: your outpost here is on hex ${b.outposts[s]}.`;
  const fav = crewFavor(v, f, sheets); if (fav < 10) return `An outpost needs Favor 10 with the ${fname(f)} (the crew has ${fav}).`;
  const m = freeMoon(v, s); if (m) return `There’s an unclaimed moon on hex ${m.h}: take that one instead.`;
  const list = outpostHexes(v, f, s); if (!list.length) return `Find the ${fname(f)}’s space first (one of their Settlements here, with an empty hex next to it).`;
  // like any takeover, the ship has to be in that hex (owner's ruling 2026-12-24)
  if (!list.includes(v.d.at || 0)) return `Fly to the empty hex in their space first: ${list.length === 1 ? `hex ${list[0]}` : `one of hexes ${list.join(', ')}`} (the ship has to be in the hex it takes over).`;
  return actWhy(v);
}
function outpostOp(tx, o) {
  const v = tx.vNow(), s = tx.s, f = o.f, w = outpostWhy(v, f, alive(tx)); if (w) return tx.no(w);
  const h = tx.d.at || 0, cost = Number(kindRow('outpost').take) || 1;
  const w2 = spend(tx, cost, 'an outpost', '', false, true); if (w2) return tx.no(w2);
  tx.set({ acted: { c: tx.cyc, what: 'an outpost' }, outposts: { ...(tx.b().outposts || {}), [s]: h } });
  tx.say(`No unclaimed moon in this system, and Favor 10 with the ${fname(f)}: an empty hex in their space becomes your outpost (owner’s ruling 2026-12-24), hex ${h}, where the ship is. It costs and makes what a moon does.`);
  const e = hexAt(tx.v, s, h); claim(tx, { kind: 'outpost', s, h, f: '', name: `Outpost (hex ${h}${e?.name && !e.blank ? `, ${e.name}` : ''})` }, 'outpost'); return true;
}
/** A level result's question: its row's, or its table's when the book asks one question under the table. */
const qOf = r => rowOf(r.table, r.at)?.question || T(r.table)?.question || '';
const treatyAllies = v => FACTIONS.filter(f => allyOf(v, f) === 'treaty');
/** The Settlement a hideout result "beneath a rival's Settlement" goes under (house rule): the nearest found Settlement of the faction the
 *  crew has the lowest Favor with (an enemy's, if there is one; never an ally's), in this system. 0: none found yet. */
export function rivalSettlement(v, s, from, sheets = aboard(v)) {
  const list = Object.entries(v.d.hexes || {}).filter(([k, e]) => k.startsWith(`${s}:`) && kindAt(e) === 'settlement' && !ownSettlement(v, s, Number(k.split(':')[1])))
    .map(([k, e]) => ({ n: Number(k.split(':')[1]), f: v.d.claims?.[k] && FACTIONS.includes(v.d.claims[k]) ? v.d.claims[k] : rulerOf(e) || e.faction || '' })).filter(x => FACTIONS.includes(x.f) && !allyOf(v, x.f, sheets));
  if (!list.length) return 0; const low = Math.min(...list.map(x => crewFavor(v, x.f, sheets)));
  return list.filter(x => crewFavor(v, x.f, sheets) === low).sort((a, b) => dist(from, a.n) - dist(from, b.n))[0].n;
}
/** What the level 3 result does to the hideout itself: "beneath a rival's Settlement" moves it under one (rolled again if none is found yet). */
function hideoutResult(tx, loc, r, o, p) {
  if (r?.hook?.where !== 'settlement-above') return true;
  const near1 = rivalSettlement(tx.vNow(), loc.s || 0, loc.h, alive(tx));
  if (near1) { tx.set({ locations: tx.b().locations.map(l => (l.id === loc.id ? { ...l, h: near1, above: near1, name: `Hideout (hex ${near1})` } : l)) }); tx.say(`The hideout moves beneath the rival Settlement on hex ${near1}: its services ignore your Favor there.`); return true; }
  if (p.n === null) { tx.no('No rival Settlement has been found yet: choose another result (or roll).'); return false; }
  for (let i = 0; i < 10; i++) { const p2 = pickHideout(tx, LEVEL(3).table, {}); const r2 = rowOf(LEVEL(3).table, p2.at); if (r2?.hook?.where !== 'settlement-above') { tx.say('No rival Settlement is found yet: the hideout result is rolled again.'); levelUp(tx, 3, LEVEL(3).table, p2.at, {}, p2.n); return true; } }
  return true;
}
function betray(tx, f, why) {
  const b = tx.b(), al = { ...(b.allies || {}) }; delete al[f]; tx.set({ allies: al, betrayed: [...new Set([...(b.betrayed || []), f])] });
  for (const c of alive(tx)) { const x = Number(c.favor?.[f]) || 0; if (x > -1) tx.change({ ...c, favor: { ...(c.favor || {}), [f]: -1 } }); }
  return tx.say(`A betrayal of the ${fname(f)} (${why}): never an alliance with them again, their Favor is -1 at most and can’t be paid off. For level 10 they must be wiped out.`);
}
export function visitedSettlement(v) {
  const hx = v.d.hexes || {}; if (v.d.docked) return true;
  return (v.d.log || []).some(l => l.h && kindAt(hx[key(l.s || 0, l.h)]) === 'settlement' && /^Moved to hex/.test(String(l.text || '')));
}

/** After the hideout, each of the five sources gives a stored supply once every this many cycles (owner's ruling 2026-12-24). */
export const STORE_EVERY = 3;
function haulOp(tx, o) {
  const v = tx.v, d = tx.d, s = tx.s, at = d.at || 0, here = hexAt(v, s, at), b = tx.b(), src = String(o.src || ''), srcRow = (T(B()?.haul?.sources)?.rows || []).find(r => r.source === src);
  if (!srcRow) return tx.no('Pick where the supply comes from.');
  // before any hideout: the First Haul (each supply from a different source). After one (owner's ruling 2026-12-24): the same five sources
  // stock the Cargo Hold with stored supplies, for the Next Haul, takeovers and defence; each source once every 3 cycles (owner's ruling 2026-12-24).
  const first = !anyHideout(v), ship = tx.ship(), have = cargoSources(ship), cyc = tx.cyc, h0 = b.haul || {};
  if (first && have.includes(src)) return tx.no(`Each supply of ${HL()} must come from a different source: the Cargo Hold has one ${srcWord(src)} already.`);
  if (first && have.length >= haulNeed(v)) return tx.no(`The Cargo Hold has the ${haulNeed(v)} supplies the hideout needs: build it.`);
  if ((ship.cargo || []).length >= 6) return tx.no('The Cargo Hold is full (6 slots): each supply takes one.');
  const who = pickWho(tx, o.who), mark = {}, last = h0.last || {}, wait = !first && last[src] != null ? STORE_EVERY - (cyc - last[src]) : 0;
  if (wait > 0) return tx.no(`Each source gives a stored supply once every ${STORE_EVERY} cycles (owner's ruling): ${srcWord(src)} again in ${wait} cycle${wait === 1 ? '' : 's'}.`);
  if (!first) mark.last = { ...last, [src]: cyc };
  if (src === 'buy') {     if (!(tx.atSettle ?? (kindAt(here) === 'settlement'))) return tx.no(kindAt(here) === 'settlement' ? 'This Settlement won’t trade with you (Favor -1 or lower), so it sells you nothing.' : 'Buy it at a Settlement.'); const w = tx.charge(who, srcRow.cost || { serum: 100 }); if (w) return tx.no(w); mark.bought = cyc; }
  const spaceWon = (d.log || []).some(l => (l.c ?? -1) === cyc && /^A space battle ended: won/.test(String(l.text || ''))) || (d.fight?.space && !d.fight.sim && (d.fight.round ? true : false) && (() => { try { return !!fightState(d.fight)?.won; } catch { return false; } })());
  if (src === 'take') { if (!spaceWon) return tx.no(d.fight?.on && d.fight.space ? 'Win the starship fight first, then strip the wreck.' : 'Win a starship fight this cycle first, then strip the wreck.');
    const wins = (d.log || []).filter(l => (l.c ?? -1) === cyc && /^A space battle ended: won/.test(String(l.text || ''))).length || 1;
    if (!first && (h0.took?.c === cyc ? h0.took.n : 0) >= wins) return tx.no('That wreck is stripped already: win another starship fight first.'); mark.took = { c: cyc, n: (h0.took?.c === cyc ? h0.took.n : 0) + 1 }; }
  if (src === 'find') { if (!(stepsHave(here, srcRow.places || []))) return tx.no('Be at an explored Star Cruiser, Research Outpost, Helios Farm or derelict ship.');
    mark.found = [...(h0.found || []), key(s, at)]; }
  let side = null; if (src === 'earn') { side = sideDone(v); if (side?.why) return tx.no(side.why); if ((h0.earned || []).includes(side.sq.key)) return tx.no('That sidequest earned its supply already.'); }
  if (src === 'given') { const f = rulerOf(here || {}) || d.claims?.[key(s, at)]; if (!FACTIONS.includes(f) || kindAt(here) !== 'settlement') return tx.no('Ask at a faction’s Settlement.'); 
    if (favorNow(tx, f) < (srcRow.favorAtLeast || 2)) return tx.no(`The ${fname(f)} give it at Favor ${srcRow.favorAtLeast || 2} or more; the crew has ${favorNow(tx, f)}.`); mark.given = [...(h0.given || []), f]; }
  const earned = side ? [side.sq.key] : [];
  if (side) { // house rule: the supply comes INSTEAD of the sidequest's reward, and a sidequest's reward is its Favor gain: that +Favor doesn't
    // come. What it costs, and Favor it loses (with the faction you fought), still come: they aren't a reward.
    const cost = {}; for (const [k, n] of Object.entries(side.eff.add || {})) if (Number(n) < 0) cost[k] = -Number(n);
    if (Object.keys(cost).length) { const w = tx.charge(who, cost); if (w) return tx.no(`The sidequest’s cost: ${w}`); tx.say(`${who?.name || 'A Spacefarer'} pays the sidequest’s cost (${costText(cost)}).`); }
    const fav = Object.entries(side.eff.favor || {}).filter(([f, n]) => FACTIONS.includes(f) && Number(n) < 0), skipped = Object.entries(side.eff.favor || {}).filter(([f, n]) => FACTIONS.includes(f) && Number(n) > 0);
    if (fav.length) favorAll(tx, Object.fromEntries(fav), 'the sidequest’s cost in Favor');
    if (skipped.length) tx.say(`Its reward (${skipped.map(([f, n]) => `+${n} ${fname(f)}`).join(', ')}) doesn’t come: the supply is taken instead.`);
    tx.put('gained', [...(tx.get('gained') || []), `${side.k}=Earned: a supply for ${HL()} instead`]); }
  addSupply(tx, src);
  const h1 = tx.b().haul || {}; tx.set({ haul: { ...h1, ...mark, used: first ? [...new Set([...(h1.used || []), src])] : h1.used || [], earned: [...(h1.earned || []), ...earned.filter(Boolean)] } });
  return tx.say(`${first ? HL() : 'A stored supply'}: a supply (${srcWord(src)}), into the Cargo Hold${first ? '' : ': it keeps, for a new system’s hideout, a takeover or a defence'}.`);
}
/** One supply into the Cargo Hold, marked with where it came from (only those count: owner's ruling 2026-12-24). */
const addSupply = (tx, src) => tx.setShip({ cargo: [...(tx.ship().cargo || []), { id: SUPPLY(), name: get('gear', SUPPLY())?.name || 'Supply', n: 1, src, c: tx.cyc }] });
/** Voyages from before supplies were marked: the unmarked ones get the sources the haul recorded (once). */
function markOldSupplies(tx) {
  const b = tx.b(), h = b.haul || {}; if (h.marked) return; const used = [...(h.used || [])], ship = tx.ship();
  if (!used.length || anyHideout(tx.vNow())) { if (used.length || (ship.cargo || []).some(isSupply)) tx.set({ haul: { ...h, marked: true } }); return; }
  const left = used.filter(x => !cargoSources(ship).includes(x));
  tx.setShip({ cargo: (ship.cargo || []).map(x => (isSupply(x) && !counted(x) && left.length ? { ...x, src: left.shift() } : x)) }); tx.set({ haul: { ...h, marked: true } });
}

/** The crew's sidequest, finished (every quest-log line of it ticked), ready to be earned here instead of collected: { sq, eff, k } or { why }.
 *  It's earned where it was given (the Settlement's hex). Its quest-log lines are the ones voyage.js writes (laterQuest). */
function sideDone(v) {
  const d = v.d, sq = d.side, row = sq && rowOf(sq.t, sq.at); if (!sq || sq.gone || !row) return { why: 'Take a sidequest at a Settlement and finish it first, then take this instead of its reward.' };
  const o = rowOffers(row, { quest: true }), laters = [...(o.plain.later || []), ...(o.choices || []).flatMap(c => c.eff.later || [])], hx = String(sq.key).split(':');
  const line = l => [`Hex ${hx[1]}${row.name ? ` (${String(row.name).replace(/\*\*/g, '')})` : ''}: ${plain(l.text)}`.slice(0, 300), `Hex ${hx[1]}${row.name ? ` (${String(row.name).replace(/\*\*/g, '')})` : ''}: ${l.text}`.slice(0, 300)];
  const done = laters.length && laters.every(l => (d.quests || []).some(q => q.done && line(l).includes(q.text)));
  if (!done) return { why: 'Finish the sidequest first: tick it done in the quest log, then take this instead of its reward.' };
  if (Number(hx[0]) !== (d.s || 0) || Number(hx[1]) !== (d.at || 0)) return { why: `Earn it where the sidequest was given: the Settlement on hex ${hx[1]}.` };
  const k = `${sq.key}:0:${sq.at0 || 0}:L0`; if ((d.gained || []).some(g => g.startsWith(`${sq.key}:0:${sq.at0 || 0}:L`))) return { why: 'Its reward is collected already.' };
  return { sq, eff: laters[0]?.alts?.[0]?.eff || {}, k };
}
function takeOp(tx, o) {
  const v = tx.v, d = tx.d, s = tx.s, at = d.at || 0, here = hexAt(v, s, at), buy = o.k === 'buy';
  const why = actWhy(v, buy); if (why) return tx.no(why);
  const p = placesAt(v, s, at, here).find(x => x.kind === o.kind && Number(x.sat || 0) === Number(o.sat || 0)); if (!p) return tx.no('Be in the hex of what you take: there’s nothing like that here.');
  if (p.why) return tx.no(p.why === 'yours' ? 'It’s yours already.' : p.why);
  const ally = p.owner ? allyOf(v, p.owner, alive(tx)) : '';
  if (buy) { if (!ally) return tx.no('You can only buy from an ally (a treaty or a pact).'); const w = spend(tx, p.buy, `buying ${p.name}`, '', false, true); if (w) return tx.no(w); tx.set({ acted: { c: tx.cyc, what: `buying ${p.name}` } }); claim(tx, { ...p, s, h: at, f: p.owner }, 'buy'); return true; }
  if (ally === 'pact') return tx.no(`You can’t take a location from a pact brother by force. Buy it instead (${p.buy} supplies).`);
  if (ally === 'treaty' && !o.sure) return tx.no(`The ${fname(p.owner)} are your treaty allies: taking it by force is a betrayal. Press again to do it anyway, or buy it.`);
  const w = spend(tx, p.cost, `taking ${p.name}`, '', false, true); if (w) return tx.no(w);
  const t = { id: newId(8), c: tx.cyc, s, h: at, kind: p.kind, sat: p.sat || 0, pk: p.pk, f: p.owner, name: p.name, need: [], refs: {}, done: [] };
  if (ally === 'treaty') betray(tx, p.owner, 'a location taken by force');
  if (!p.owner) { t.stage = 'defended'; tx.say(`Taking ${p.name}: is it defended?`); }
  else { t.need = p.kind === 'settlement' || p.kind === 'base' ? ['ship', 'troops'] : ['troops']; t.stage = 'fight'; tx.say(`Taking ${p.name} from the ${fname(p.owner)}: ${t.need.map(x => (x === 'ship' ? 'win a Starship Fight' : 'beat its Troops')).join(', then ')}. The Favor with them is lost if you take it.`); }
  tx.set({ takeover: t, acted: { c: tx.cyc, what: `taking ${p.name}` } });
  if (t.stage === 'defended' && tx.b().defended?.[p.pk]) return takeStep(tx, { do: 'kept' });
  return true;
}
const defTable = kind => (kind === 'moon' ? B()?.takeover?.unclaimed?.defended?.moon : B()?.takeover?.unclaimed?.defended?.planet);
function takeStep(tx, o) {
  const v = tx.vNow(), b = tx.b(), t = b.takeover ? { ...b.takeover } : null, at = tx.d.at || 0; if (!t) return tx.no('No takeover is under way.');
  if (o.do === 'giveup') { tx.set({ takeover: null }); return tx.say(`The takeover of ${t.name} ends: the supplies are spent, and the defenders remain.`); }
  if (!o.auto && (at !== t.h || tx.s !== t.s)) return tx.no(`Be at hex ${t.h} for the takeover.`);
  const fk = part => `bn:tk:${t.id}:${part}`, def = b.defended?.[t.pk], drow = def ? rowOf(defTable(t.kind), def.at) : null;
  const finish = (how, force) => { if (force && t.f) { favorAll(tx, { [t.f]: -(Number(B()?.takeover?.favorLoss) || 1) }, 'a takeover'); wonWar(tx, t.f); spoils(tx, 'a location taken by force'); } claim(tx, { ...t, f: t.f }, how); return true; };
  if (o.do === 'roll' || o.do === 'kept') {
    if (t.stage !== 'defended') return tx.no('That’s been rolled.');
    let d0 = def; if (!d0) { const tb = T(defTable(t.kind)); if (!tb) return tx.no('The “Is it defended?” table isn’t in your books.'); const r = onTable(tb, [], tx.rng); d0 = { at: r.at, n: r.n };
      if (r.row?.then?.includes('settlement-faction')) { const g = (FACTIONS.filter(f => gone(v, f))); d0.f = rollFaction(v, tx.rng, g).f; }
      tx.set({ defended: { ...(tx.b().defended || {}), [t.pk]: d0 } }); }
    const row = rowOf(defTable(t.kind), d0.at); tx.say(`Is it defended? ${d0.n ? `${d0.n}: ` : '(kept from before) '}${plain(row?.name || row?.text || '')}${d0.f ? ` (the ${fname(d0.f)})` : ''}.`);
    tx.set({ lastTake: { pk: t.pk, s: t.s, h: t.h, c: tx.cyc, name: t.name, text: `Is it defended? ${d0.n ? `${d0.n}: ` : ''}${plain(row?.name || row?.text || '')}${d0.f ? ` (the ${fname(d0.f)})` : ''}` } });
    if (!row?.fight?.length && !row?.then?.length && !row?.pay) return finish('take', false);
    if (d0.f) { t.f = d0.f; if (allyOf(v, d0.f, alive(tx))) { t.stage = 'allybuy'; } else { t.stage = 'fight'; t.need = ['troops']; } }
    else { t.stage = 'defenders'; t.need = ['def']; }
    tx.set({ takeover: t }); return true;
  }
  if (o.do === 'allybuy') { if (t.stage !== 'allybuy') return tx.no('Not now.'); const w = spend(tx, Number(drow?.allyBuy) || 3, `buying ${t.name} from the ${fname(t.f)}`, '', false, true); if (w) return tx.no(w); return finish('buy', false); }
  if (o.do === 'social') { if (t.social) return tx.no('One Social Roll: it failed. Fight or leave.'); if (!drow?.social) return tx.no('There’s nobody to talk to.'); const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who talks.');
    const r = roll(tx, who, o.stat || 'min', (drow.vs || [])[0]); t.social = r.ok ? 'won' : 'lost'; tx.set({ takeover: t }); tx.say(`A Social Roll for ${t.name}: ${r.text}.`); if (r.ok) { tx.set({ defended: { ...(tx.b().defended || {}), [t.pk]: { ...def, beaten: true } } }); return finish('take', false); } return true; }
  if (o.do === 'pay') { if (!drow?.pay) return tx.no('Nothing to pay here.'); const who = pickWho(tx, o.who), w = tx.charge(who, drow.pay); if (w) return tx.no(w); tx.say(`${who.name || 'A Spacefarer'} paid ${costText(drow.pay)}.`); return finish('take', false); }
  if (o.do === 'fight') {
    const part = (t.need || []).find(x => !won(v, fk(x))); if (!part) return tx.no('Every fight is won: claim it.');
    if (!t.refs[part]) { if (part === 'def') t.refs.def = fightChoices(drow || {})[0]?.refs || drow?.fight || [];
      else { const plus = t.kind === 'base' && part === 'troops' ? ownStrength(v) : 0, r = factionFight(t.f, part === 'ship' ? 'starship-fights' : 'troops', plus, tx.rng); if (!r) return tx.no(`There’s no ${part === 'ship' ? 'Starship Fights' : 'Troops'} table for the ${fname(t.f)}.`); t.refs[part] = r.refs; tx.say(r.text); } }
    tx.set({ takeover: t }); return startFight(tx, t.refs[part], fk(part), part === 'ship' ? [] : alliesFor(v));
  }
  if (o.do === 'failed') { tx.set({ takeover: null }); return tx.say(`The fight for ${t.name} is lost: the takeover fails. The supplies are spent, and the defenders remain.`); }
  if (o.do === 'claim') { const left = (t.need || []).filter(x => !won(v, fk(x))); if (left.length || !['fight', 'defenders'].includes(t.stage)) return tx.no(left.length ? 'Win the fight first.' : 'Not yet.');
    if (t.stage === 'defenders') tx.set({ defended: { ...(tx.b().defended || {}), [t.pk]: { ...def, beaten: true } } }); return finish('force', t.stage === 'fight'); }
  return tx.no('Not a step of the takeover.');
}

/** Two different factions that may attack, rolled at random (one if only one can): the crew faces one, the other withdraws. */
function twoAttackers(v, sheets, rng) {
  const pool = attackers(v, sheets), out = [];
  while (pool.length && out.length < 2) { const i = pool.length > 1 ? rng(pool.length) - 1 : 0; out.push(pool.splice(i, 1)[0]); }
  return out;
}
function step3(tx, o) {
  const v = tx.v, b = tx.b(), c = tx.cyc; if (b.roll && b.roll.c === c) return tx.no('This cycle’s roll has been made.');
  const why = skipWhy(tx.vNow()); if (why) return tx.no(`Step 3 is skipped: ${why}`);
  if (tx.d.mode === 'gm' && !readyNow(tx.vNow())) return tx.no('The crew hasn’t allocated its supplies yet: wait for their “ready”, or allocate for them.');
  const en = enemies(v, alive(tx));
  if (en.length) {
    // owner's ruling 2026-12-24: (1) supplies allocated and locked; (2) the target, among your locations but the hideout; (3) the threat; (4) hold or siege
    let tg = rollTarget(v, null, tx.rng);
    const t = T(B()?.rival?.table), n0 = tx.rng(10), n = n0 + Math.max(0, en.length - 1), raw = (t?.rows || []).find(r => fits(r.roll, n))?.threat || (n > 10 ? 'invasion' : 'quiet'), cap = capOf(b.level || 0);
    let threat = ORDER.indexOf(raw) > ORDER.indexOf(cap) ? cap : raw; const first = tg; let moved = '';
    if (threat !== 'quiet' && tg.loc && protectedFrom(v, tg.loc, threat)) { tg = rollTarget(v, threat, tx.rng); moved = tg.loc ? ` #${numOf(v, first.loc.id)} is protected from it: ${tg.only ? `#${numOf(v, tg.loc.id)} ${tg.loc.name} is the only other place` : `rolled again, d${tg.d}: ${tg.rolls.join(', ')}`}.` : ''; }
    if (threat !== 'quiet' && !tg.loc) { tx.say(`The rival roll: ${n}, ${threat}, but every location it could go for is protected from it: quiet.`); threat = 'quiet'; }
    if (tg.loc?.homeworld) for (const x of hooks(v, 'rival-threat')) if (x.hook.where === 'homeworld' && threat === x.hook.from) threat = x.hook.to;
    const hold = Number(threatRow(threat)?.hold) || 0, two = threat === 'quiet' ? [] : twoAttackers(v, alive(tx), tx.rng), by = two.length === 1 ? two[0] : '';
    tx.set({ roll: { c, kind: 'rival', n0, n, raw, threat, by, two, loc: threat === 'quiet' ? '' : tg.loc?.id || '', die: first.d || 0, rolls: first.rolls || [], hold, done: threat === 'quiet', words: targetWords(v, first) } });
    const where = targetWords(v, first);
    return tx.say(`The rival roll. ${where}${moved} Threat: d10 ${n0}${en.length > 1 ? ` + ${en.length - 1} (enemies after the first)` : ''} = ${n}: ${threat === 'quiet' ? 'quiet' : `${threat}${raw !== threat ? ` (${raw}, limited by your level)` : ''} on #${numOf(v, tg.loc.id)} ${tg.loc.name}, ${hold} supplies kept there to hold. ${two.length > 1 ? `Two rivals come: the ${fname(two[0])} and the ${fname(two[1])}. Choose which you face; the other withdraws` : `By the ${fname(by)}`}`}.`);
  }
  const t = T(B()?.political?.table), r = onTable(t, [], tx.rng), row = r.row || {}; let f = '';
  if (row.factionRoll) f = rollFaction(v, tx.rng, FACTIONS.filter(x => gone(v, x))).f;
  const ignored = f && allyOf(v, f, alive(tx)) === 'pact' && row.pactIgnores;
  const ev = { c, kind: 'political', n: r.n, ev: row.event, f, done: ignored || row.event === 'quiet' || row.event === 'open-hand' };
  if (row.event === 'trouble-at-home') { const tg = rollTarget(v, 'trouble', tx.rng, ownHere(v).filter(l => !graced(v, l))); if (tg.loc) { tx.set({ trouble: { loc: tg.loc.id, c } }); ev.loc = tg.loc.id; } }
  if (row.event === 'plea' && !ignored) tx.set({ pleas: [...pleasOf(tx.b()), { id: newId(6), f, c, by: c + 1, need: Number(row.send) || 2 }] });
  tx.set({ roll: ev }); tx.say(`The political roll: ${r.n}, ${plain(row.name || row.event)}${f ? ` (the ${fname(f)})` : ''}${ignored ? ': a pact brother, so it does nothing' : ''}${row.event === 'trouble-at-home' && ev.loc ? ` at #${numOf(v, ev.loc)}` : ''}.`);
  if (row.event === 'open-hand' && f) favorAll(tx, { [f]: Number(row.favorGain) || 1 }, 'an open hand');
  return true;
}
/** The pleas for help waiting (each its own; a second never replaces the first). Older voyages kept one, as plea. */
export const pleasOf = b => [...(b?.pleas || []), ...(b?.plea ? [{ id: 'p0', ...b.plea }] : [])];
function resolveOp(tx, o) {
  const v = tx.v, b = tx.b(), c = tx.cyc, r = b.roll; if (!r || r.c !== c || r.kind !== 'rival' || r.done) return tx.no('There’s no rival roll to settle.');
  const every = (k, n) => { const last = b.cooldowns?.[k]; return last === undefined || c - last >= n; };
  if (o.k === 'watch') {
    const h = hooks(v, 'end-of-cycle', x => x.do === 'reroll')[0]; if (!h) return tx.no('Your level 5 result doesn’t do that.'); if (!every('watch', Number(h.hook.every) || 3)) return tx.no(`Once every ${h.hook.every || 3} cycles.`);
    if (r.by && (r.two || []).length > 1) return tx.no('You chose which rival you face: the roll stands.');
    tx.set({ cooldowns: { ...(b.cooldowns || {}), watch: c } });
    if (o.what === 'target') { const tg = rollTarget(v, r.threat, tx.rng); if (!tg.loc) { tx.set({ roll: { ...r, done: true, threat: 'quiet' } }); return tx.say(`${rname(h.row)}: every location is protected, so it’s quiet.`); } tx.set({ roll: { ...r, loc: tg.loc.id } }); return tx.say(`${rname(h.row)}: the target is rolled again: #${numOf(v, tg.loc.id)} ${tg.loc.name}.`); }
    tx.set({ roll: null }); tx.say(`${rname(h.row)}: the rival roll is made again.`); return step3(tx, o);
  }
  const loc = ownList(v).find(l => l.id === r.loc); if (!loc) { tx.set({ roll: { ...r, done: true } }); return tx.say('The target is gone: nothing happens.'); }
  if (o.k === 'face') {
    if (r.by) return tx.no(`You face the ${fname(r.by)} already.`); if (!(r.two || []).includes(o.f)) return tx.no('Pick one of the two rivals.');
    const other = r.two.find(f => f !== o.f); tx.set({ roll: { ...r, by: o.f } }); return tx.say(`The crew faces the ${fname(o.f)} at #${numOf(v, loc.id)} ${loc.name}${other ? `; the ${fname(other)} withdraw` : ''}.`);
  }
  if (o.k === 'law6') {
    const h = hooks(v, 'rival-target', x => x.do === 'move-supplies')[0]; if (!h) return tx.no('Your level 8 result doesn’t do that.'); if (!every('law6', Number(h.hook.every) || 3)) return tx.no(`Once every ${h.hook.every || 3} cycles.`);
    const sup = JSON.parse(JSON.stringify(supplies(v))); let moved = 0; for (const [id, n] of Object.entries(sup.kept).sort((a, bb) => bb[1] - a[1])) { if (id === loc.id) continue; while (sup.kept[id] > 0 && moved < (Number(h.hook.n) || 2)) { sup.kept[id]--; moved++; } }
    if (moved < (Number(h.hook.n) || 2) && sup.x > 0) { const m = Math.min(sup.x, (Number(h.hook.n) || 2) - moved); sup.x -= m; moved += m; }
    sup.kept[loc.id] = (sup.kept[loc.id] || 0) + moved; tx.set({ sup, cooldowns: { ...(b.cooldowns || {}), law6: c } }); return tx.say(`${rname(h.row)}: ${moved} suppl${moved === 1 ? 'y' : 'ies'} moved to #${numOf(v, loc.id)} after seeing the attack.`);
  }
  if (!r.by) return tx.no(`Choose which rival you face first: the ${(r.two || []).map(fname).join(' or the ')}.`);
  const kept = (supplies(v).kept[loc.id] || 0) + defenseOf(v, loc, r.threat);
  if (kept >= r.hold) { tx.set({ roll: { ...r, done: true, held: true, kept } }); return tx.say(`#${numOf(v, loc.id)} ${loc.name} holds: ${kept} against the ${r.threat} (${r.hold} needed).`); }
  const wild = loc.homeworld ? hooks(v, 'siege', x => x.where === 'homeworld')[0] : null, n = Number(wild?.hook.cycles) || Number(B()?.siege?.cycles) || 3;
  tx.set({ roll: { ...r, done: true, held: false, kept }, siege: { id: newId(8), loc: loc.id, by: r.by, threat: r.threat, need: r.hold, start: c, until: c + n } });
  return tx.say(`#${numOf(v, loc.id)} ${loc.name} is under siege by the ${fname(r.by)} (${kept} of ${r.hold} kept): ${n} cycles to save it, by the end of cycle ${c + n}.`);
}
/** The calm after a siege or trouble at home: the next n cycles after the one it ended in have no step 3 (that one had none either). */
const calmAfter = (tx, what, ended = tx.cyc) => { const n = calmFor(enemies(tx.v, alive(tx)).length); tx.set({ calm: ended + n }); tx.say(`${what}: a calm of ${n} cycle${n === 1 ? '' : 's'} without the rival or political roll (to the end of cycle ${ended + n}).`); };
const PACT_EVERY = 3;
/** The last cycle any pact brother was called to break a siege (null: never). */
export const lastPactCall = b => { const all = [b?.pactCall, ...Object.values(b?.pactCalls || {})].filter(x => Number.isFinite(x)); return all.length ? Math.max(...all) : null; };
/** Which Troops results a siege's fight in person may roll (owner's ruling 2026-12-24: the defenders scale by threat; only an Invasion brings the Boss). */
export const troopsRange = threat => B()?.siege?.troopsBy?.[threat] || { scouts: [1, 2], raid: [1, 4], invasion: [3, 6] }[threat] || null;
function siegeOp(tx, o) {
  const v = tx.vNow(), b = tx.b(), g = b.siege, at = tx.d.at || 0; if (!g) return tx.no('No location is under siege.');
  const loc = ownList(v).find(l => l.id === g.loc), parts = threatRow(g.threat)?.break || [], fk = p => `bn:sg:${g.id}:${p}`;
  const end = (how, inPerson) => { tx.set({ siege: null }); if (inPerson) { tx.set({ siegeBrokenInPerson: (b.siegeBrokenInPerson || 0) + 1 }); wonWar(tx, g.by); spoils(tx, 'a siege broken in person'); for (const x of hooks(v, 'siege-broken')) gainAll(tx, x.hook.gain, x.row.name); }
    tx.say(`The siege of ${loc?.name || 'your location'} is broken (${how}).`); calmAfter(tx, 'The siege is over'); return true; };
  if (o.do === 'send') { if (g.start === tx.cyc) return tx.no('The siege began after this cycle’s supplies were allocated: send the full number in one of the next cycles.');
    const w = spend(tx, g.need, `the siege of ${loc?.name}`, g.loc, false, true); if (w) return tx.no(w); return end('supplies sent', false); }      // house rule: sent from the other locations
  if (o.do === 'pact') { const f = o.f; if (allyOf(v, f, alive(tx)) !== 'pact') return tx.no('Only a pact brother answers that call.'); const last = lastPactCall(b);
    if (last !== null && tx.cyc - last < PACT_EVERY) return tx.no(`A pact brother can be called once every ${PACT_EVERY} cycles in all (owner’s ruling): the last call was in cycle ${last}, the next can be in cycle ${last + PACT_EVERY}.`);
    tx.set({ pactCall: tx.cyc, pactCalls: { ...(b.pactCalls || {}), [f]: tx.cyc } }); return end(`the ${fname(f)} answered the call`, false); }
  if (o.do === 'broken' && o.auto && loc) { const order = parts.flatMap(p => (p === 'challenge-or-troops' ? ['troops'] : p === 'starship-fight' ? ['ship'] : [p])); if (order.length && order.every(p => won(v, fk(p)))) return end('its fight won in person', true); return tx.no('Not won yet.'); }
  if (!loc || at !== loc.h || tx.s !== (loc.s || 0)) return tx.no(`Go there in person: hex ${loc?.h}.`);
  if (o.do === 'roll') { if (!parts.includes('challenge-or-troops')) return tx.no('This threat needs a fight.'); const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who rolls.'); const r = roll(tx, who, o.stat || 'gra'); tx.say(`Against the scouts: ${r.text}.`); if (r.ok) return end('a Challenge Roll in person', true); return true; }
  if (o.do === 'fight') {
    const order = parts.flatMap(p => (p === 'challenge-or-troops' ? ['troops'] : p === 'starship-fight' ? ['ship'] : [p])), part = order.find(p => !won(v, fk(p))); if (!part) return tx.no('Every fight is won: the siege is broken.');
    const refs = { ...(g.refs || {}) }; if (!refs[part]) { const r = factionFight(g.by, part === 'ship' ? 'starship-fights' : 'troops', 0, tx.rng, part === 'ship' ? null : troopsRange(g.threat)); if (!r) return tx.no(`There’s no table for the ${fname(g.by)}.`); refs[part] = r.refs; tx.say(r.text); }
    tx.set({ siege: { ...g, refs } }); return startFight(tx, refs[part], fk(part), part === 'ship' ? [] : alliesFor(v));
  }
  if (o.do === 'broken') { const order = parts.flatMap(p => (p === 'challenge-or-troops' ? ['troops'] : p === 'starship-fight' ? ['ship'] : [p])); if (!order.every(p => won(v, fk(p)))) return tx.no('Win the fight first.'); return end('in person', true); }
  return tx.no('Not a siege step.');
}
function troubleOp(tx, o) {
  const v = tx.vNow(), b = tx.b(), tr = b.trouble, at = tx.d.at || 0; if (!tr) return tx.no('There’s no trouble at home.');
  const loc = ownList(v).find(l => l.id === tr.loc), row = (T(B()?.political?.table)?.rows || []).find(r => r.event === 'trouble-at-home'), fk = `bn:tr:${tr.loc}:${tr.c}`;
  const end = how => { tx.set({ trouble: null, ...(b.roll?.ev === 'trouble-at-home' ? polDone(b) : {}) }); tx.say(`The trouble at ${loc?.name || 'home'} is over (${how}).`); calmAfter(tx, 'Trouble at home is over'); return true; };
  if (!loc) return end('the place is gone');
  if (o.do === 'won' && o.auto) return won(v, fk) ? end('its fight won') : tx.no('Not won yet.');
  if (at !== loc.h || tx.s !== (loc.s || 0)) return tx.no(`Go there first: hex ${loc.h}.`);
  if (o.do === 'social') { if (tr.social === tx.cyc) return tx.no('One Social Roll a visit.'); const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who talks.'); const r = roll(tx, who, o.stat || 'min', (row?.fight || [])[0]); tx.set({ trouble: { ...tr, social: tx.cyc } }); tx.say(`Trouble at home: ${r.text}.`); return r.ok ? end('a Social Roll') : true; }
  if (o.do === 'fight') { const refs = fightChoices(row || {})[0]?.refs || row?.fight || []; return startFight(tx, refs, fk); }
  if (o.do === 'won') { if (!won(v, fk)) return tx.no('Win the fight first.'); return end('a fight'); }
  return tx.no('Not a step.');
}
/** A political event settled without losing Favor: counted (a level needs one settled since the level before). */
const polDone = b => ({ politicalSettled: true, polN: polCount(b) + 1 });
function eventOp(tx, o) {
  const v = tx.v, b = tx.b(), r = b.roll; if (o.do === 'plea') { const all = pleasOf(b), p = all.find(x => x.id === o.id) || all[0]; if (!p) return tx.no('There’s no plea for help.'); const w = spend(tx, p.need, `the plea of the ${fname(p.f)}`, '', true); if (w) return tx.no(w);
    tx.set({ plea: null, pleas: all.filter(x => x.id !== p.id), ...polDone(b) }); return tx.say(`The plea of the ${fname(p.f)} is answered.`); }
  if (!r || r.kind !== 'political' || r.done) return tx.no('There’s no political event to settle.');
  const row = (T(B()?.political?.table)?.rows || []).find(x => x.event === r.ev) || {}, lose = () => favorAll(tx, { [r.f]: -(Number(row.favorLoss) || 1) }, plain(row.name || r.ev));
  if (o.do === 'roll') { if (!row.roll_stat) return tx.no('No roll here.'); const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who rolls.'); const x = roll(tx, who, row.roll_stat, (row.vs || [])[0]); tx.say(`${plain(row.name || r.ev)}: ${x.text}.`); if (!x.ok) lose(); tx.set({ roll: { ...r, done: true }, ...(x.ok ? polDone(tx.b()) : {}) }); return true; }
  if (o.do === 'pay') { if (!row.pay) return tx.no('Nothing to pay.'); const who = pickWho(tx, o.who), w = tx.charge(who, row.pay); if (w) return tx.no(w); tx.set({ roll: { ...r, done: true }, ...polDone(tx.b()) }); return tx.say(`${who.name || 'A Spacefarer'} paid ${costText(row.pay)}: the dispute is settled.`); }
  if (o.do === 'lose') { lose(); tx.set({ roll: { ...r, done: true } }); return true; }
  return tx.no('Not a step.');
}
function missionOp(tx, o) {
  const v = tx.v, b = tx.b(), work = workOf(v), M = B()?.missions || {}, at = tx.d.at || 0;
  if (o.do === 'take') {
    if (!work) return tx.no('Missions come with your Work (level 4).'); if (b.missions?.open) return tx.no('One mission of your own at a time.');
    if (b.missions?.dropC === tx.cyc) return tx.no('A mission was given up this cycle: the next one can be taken next cycle (house default).');
    const wt = M.byWork?.[work], st = M.shared; if (!T(wt) || !T(st)) return tx.no('The mission tables aren’t in your books.');
    const g = onTable(T(wt), [], tx.rng); let p = null, place = null; for (let i = 0; i < 12 && !place; i++) { p = onTable(T(st), [], tx.rng); place = missionPlace(v, at, p.row); }
    if (!place) return tx.no('No new place for a mission can be found from here: try from another hex.');
    const rw = onTable(T(st), [], tx.rng), open = { c: tx.cyc, s: tx.s, from: at, g: g.at, p: p.at, r: rw.at, to: place?.n || 0, how: place?.how || '' };
    tx.set({ missions: { ...(b.missions || { done: 0 }), open } });
    return tx.say(`A mission of ${plain(T(wt).name)}: ${plain(g.row?.cells?.[0] || g.row?.name)}. Complication: ${plain(g.row?.cells?.[1] || '')}. Place: ${plain(p.row?.cells?.[0] || '')}${place?.n ? ` (hex ${place.n}${place.how ? `, ${place.how}` : ''})` : ''}. Reward: ${plain(rw.row?.cells?.[1] || '')}.`);
  }
  const m = b.missions?.open; if (!m) return tx.no('No mission is open.');
  if (o.do === 'drop') { tx.set({ missions: { ...b.missions, open: null, dropC: tx.cyc } }); return tx.say('The mission is given up: a new one can be taken next cycle (house default).'); }
  const comp = plain(rowOf(M.byWork?.[work], m.g)?.cells?.[1] || ''), cx = complication(v, m);
  if (['cpay', 'cshard', 'csocial', 'cnote'].includes(o.do)) {
    if (m.to && (at !== m.to || tx.s !== (m.s || 0))) return tx.no(`Go to the mission’s place first: hex ${m.to}.`); if (cx.ok) return tx.no('The complication is dealt with already.');
    if (o.do === 'cnote') { if (!cx.note) return tx.no('This complication is dealt with by its own buttons (or its fight).'); const t = String(o.text || '').trim().slice(0, 300); if (!t) return tx.no('Write how the crew deals with it (the box).');
      tx.set({ missions: { ...b.missions, open: { ...m, settled: 'note', note: t } } }); return tx.say(`The mission’s complication (${comp}): ${t}`); }
    const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who does it.');
    if (o.do === 'cpay') { if (!cx.serum) return tx.no('This complication asks no Serum.'); const w = tx.charge(who, { serum: cx.serum }); if (w) return tx.no(w); tx.set({ missions: { ...b.missions, open: { ...m, settled: 'paid' } } }); return tx.say(`The mission’s complication: ${who.name || 'A Spacefarer'} pays ${cx.serum} Serum.`); }
    if (o.do === 'cshard') { if (!cx.shard) return tx.no('This complication takes no Data Shard.'); const c2 = K.useUp(tx.who(who), 'data-shard'); if (!c2) return tx.no(`${who.name || 'They'} have no Data Shard.`); tx.change(c2); tx.set({ missions: { ...b.missions, open: { ...m, settled: 'shard' } } }); return tx.say(`The mission’s complication: ${who.name || 'A Spacefarer'} spends a Data Shard.`); }
    if (!cx.social) return tx.no('This complication has no Social Roll.'); if (m.social === tx.cyc) return tx.no('One Social Roll a cycle: fight, pay, or try again next cycle.');
    const r = roll(tx, who, o.stat || 'min', cx.vs); tx.set({ missions: { ...b.missions, open: { ...m, social: tx.cyc, ...(r.ok ? { settled: 'social' } : {}) } } }); return tx.say(`The mission’s complication, a Social Roll: ${r.text}.`);
  }
  if (o.do === 'done') {
    if (m.to && (at !== m.to || tx.s !== (m.s || 0))) return tx.no(`Go to the mission’s place first: hex ${m.to}.`);
    if (!cx.ok) return tx.no(`Deal with the complication first: ${comp || 'win its fight'}.`);
    if (b.missions?.lastC === tx.cyc) return tx.no('One of your faction’s missions was finished this cycle already (owner’s ruling: one a cycle): finish this one next cycle.');
    if (!missionReward(tx, m, o)) return true;
    tx.set({ missions: { done: (b.missions?.done || 0) + 1, open: null, lastC: tx.cyc, dropC: b.missions?.dropC, places: [...(b.missions?.places || []), key(m.s || 0, m.to || at)].slice(-40) } }); return tx.say(`Missions of your Work finished: ${(b.missions?.done || 0) + 1}.`);
  }
  return tx.no('Not a mission step.');
}
/** A mission's reward (its row of the shared table, the EXP, extra supplies and hooks), to who (o.who). false: refused (tx.why). */
function missionReward(tx, m, o) {
  const v = tx.v, M = B()?.missions || {}, who = pickWho(tx, o.who); if (!who) { tx.no('Pick who takes the reward.'); return false; } const sr = rowOf(M.shared, Number(o.pick ?? '') >= 0 && rowOf(M.shared, m.r)?.orPickAbove && o.pick !== undefined && o.pick !== '' ? Number(o.pick) : m.r);
  let e = { ...empty(), add: { ...(sr?.gain || {}) }, gear: [...(sr?.gear || [])] }; e = add(e, 'exp', Number(M.exp) || 3);
  for (const tid of sr?.then || []) { if (sr.pick && tid !== (sr.then || [])[0]) continue; const t = T(tid), r = t && onTable(t, [], tx.rng); if (r?.row?.gear?.length) e.gear.push(...r.row.gear); }
  tx.say(`Mission done: ${who.name || 'a Spacefarer'} gets ${tx.give(e, who) || 'the reward'}.`);
  if (sr?.supplies) { if (lockWhy(tx.vNow())) { const nx = tx.b().supNext?.c === tx.cyc + 1 ? Number(tx.b().supNext.n) || 0 : 0; tx.set({ supNext: { c: tx.cyc + 1, n: nx + Number(sr.supplies) } }); tx.say(`${sr.supplies} extra supplies: this cycle’s are locked already (the roll is made), so they arrive at the start of next cycle’s allocation (house default).`); }
    else { const sup = JSON.parse(JSON.stringify(supplies(tx.vNow()))); sup.x = (sup.x || 0) + Number(sr.supplies); tx.set({ sup }); tx.say(`${sr.supplies} extra supplies to use at the end of this cycle.`); } }
  for (const x of hooks(v, 'mission-done')) gainAll(tx, x.hook.gain, x.row.name);
  return true;
}
/** Is a mission's complication dealt with? { ok, serum, shard, social, vs }: its fight won, a part of it played (paid, used up, rolled,
 *  chosen), or settled by the buttons it asks for (pay its Serum, spend a Data Shard, win a Social Roll). One with nothing to do is ok. */
function complication(v, m) {
  const M = B()?.missions || {}, row = rowOf(M.byWork?.[workOf(v)], m.g), text = plain(row?.cells?.[1] || ''), x = row ? K.offersOf(row) : null;
  const serum = Number(/(\d+)\s*Serum/i.exec(text)?.[1]) || 0, shard = /data shard/i.test(text), social = /social roll/i.test(text), vs = (row?.fight || [])[0] || '';
  const structured = !!(x && (x.refs.length || x.rolls.length || x.choices.length || x.pays.length || x.needs.length || !isEmpty(x.plain)));
  // one with only words ("choose one voice to lead", "write which") is dealt with at the place, by writing how (cnote): never by itself
  const asks = structured || serum || shard || social || !!text.trim(), note = !structured && !serum && !shard && !social && !!text.trim();
  const k = `bnm:${m.c}:${m.g}:`, ok = !asks || !!m.settled || won(v, `bn:m:${m.c}:${m.g}`) || Object.keys(v.d.exdone || {}).some(x2 => x2.startsWith(k)) || (v.d.fight?.done || []).some(f => String(f).startsWith(`bn:m:${m.c}:${m.g}:`));
  return { ok, serum, shard, social, vs, note };
}
/** Where a mission's place is: { n, how } (null: it can't exist, roll again). Directions count from where it was taken. Owner's ruling
 *  2026-12-24: it is a new place, never the hex it was taken in nor one where a mission was finished (the book's "a location you own" stays). */
/** Genesis's Crater Moon (a placed hex named for it) counts as a Crater Moon, and as a moon, for missions (owner's ruling 2026-12-24). */
const genesisAs = (e, k) => { if (!e?.genesis || !k) return false; const nm = String(e.name || '').toLowerCase(); return k === 'crater-moon' || (k === 'moon' && /moon/.test(nm)) || nm.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === k || /crater/.test(k) && /crater/.test(nm); };
export function missionPlace(v, from, prow) {
  // "a location you own" is another hex you own, never the one the mission is taken on (if that's the only one: roll the place again)
  const go = prow?.go || {}, s = v.d.s || 0, used = new Set([key(s, from), ...(bn(v)?.missions?.places || [])]), fresh = n => (go.kind === 'own-location' ? n !== from : !used.has(key(s, n)));
  const named = (e, k) => (e?.steps || []).some(st => String(rowOf(st.table, st.at)?.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === k);
  if (go.dir) { const n = toward(from, go.dir, Number(go.n) || 1); return n && fresh(n) ? { n, how: `${go.n} ${go.dir} of hex ${from}` } : null; }
  const has = n => { const e = hexAt(v, s, n); if (!fresh(n)) return false; if (go.kind === 'settlement') return kindAt(e) === 'settlement'; if (go.kind === 'own-location') return ownAt(v, s, n).length > 0; return stepsHave(e, [go.kind]) || named(e, go.kind) || genesisAs(e, go.kind); };
  const list = allHex().filter(has).sort((a, b) => dist(from, a) - dist(from, b)), skipped = go.kind && go.kind !== 'own-location' && allHex().some(n => used.has(key(s, n)) && (stepsHave(hexAt(v, s, n), [go.kind]) || named(hexAt(v, s, n), go.kind) || genesisAs(hexAt(v, s, n), go.kind)));
  if (list.length) return { n: list[0], how: `the nearest one found${skipped ? '; not the one where this mission was taken or one was finished: missions go to a new place' : ''}` };
  if (go.kind === 'own-location') return null;
  const un = allHex().filter(n => fresh(n) && !v.d.hexes?.[key(s, n)] && !(typeOf(v, s)?.barriers || []).includes(n)).sort((a, b) => dist(from, a) - dist(from, b));
  return un.length ? { n: un[0], how: `${skipped ? 'none new found yet (the one found is where a mission was taken or finished: missions go to a new place)' : 'none found yet'}: the nearest unexplored hex, whatever is there is the place` } : null;
}

// ------------------------------------------------------------------ quests
export const questOf = id => (B()?.quests || []).find(q => q.id === id) || null;
const tablesFor = (f, kind) => (kind === 'treaty' ? `banner-${f}-treaty-quests` : `banner-${f}-sworn-quests`);
/** Why the crew can't start a quest of this kind with f now ('' when it can). */
export function questWhy(v, f, kind, sheets) {
  const b = bn(v) || {}, fav = crewFavor(v, f, sheets), al = allyOf(v, f, sheets); if (b.quest) return `A quest is under way: ${questOf(b.quest.id)?.name || ''}.`;
  if ((b.betrayed || []).includes(f)) return 'Betrayed: never an alliance with them again.';
  if (b.pending?.f === f && kind !== 'treaty') return 'Their pact quest is waiting for its supplies.';
  if (kind === 'founder') return (b.founderDue || []).includes(f) ? '' : 'Only for an old friend at Favor 10 when you founded.';
  if (kind === 'treaty') { if (al) return 'You have an alliance with them already.'; if (fav < (B()?.alliances?.treaty?.favor || 5)) return `A treaty needs Favor ${B()?.alliances?.treaty?.favor || 5} (the crew has ${fav}).`; }
  if (kind === 'sworn') { if (al === 'pact') return 'You are pact brothers already.'; if (fav < (B()?.alliances?.pact?.favor || 10)) return `A pact needs Favor ${B()?.alliances?.pact?.favor || 10} (the crew has ${fav}).`; }
  const left = questChoices(v, f, kind); if (!left.length) return 'No quest of that kind is left to try yet.';
  return '';
}
/** The quests of a kind the crew may still try: treaty ones not failed; a failed sworn one waits, and then the other after 3 cycles. */
export function questChoices(v, f, kind) {
  const b = bn(v) || {}, tries = b.questTries?.[f] || {}, rows = T(tablesFor(f, kind))?.rows || [];
  if (kind === 'founder') return (T('banner-founders-pacts')?.rows || []).filter(r => r.faction === f).map(r => r.quest);
  if (kind === 'treaty') return rows.map(r => r.quest).filter(id => !(tries.treaty || []).includes(id));
  const sw = tries.sworn || [], last = sw.at(-1); return rows.map(r => r.quest).filter(id => !last || (id !== last.id && cycOf(v) - last.c >= (B()?.alliances?.pact?.retryOtherAfter || 3)));
}
function questOp(tx, o) {
  const v = tx.v, b = tx.b(), c = tx.cyc;
  if (o.do === 'start') {
    const f = o.f, kind = o.kind; if (!FACTIONS.includes(f) || !['treaty', 'sworn', 'founder'].includes(kind)) return tx.no('Pick a faction and a kind of quest.');
    const why = questWhy(v, f, kind, alive(tx)); if (why) return tx.no(why); const ch = questChoices(v, f, kind);
    let id = o.id && ch.includes(o.id) ? o.id : ''; if (!id) { if (o.id) return tx.no('That quest can’t be tried now.'); id = ch[ch.length > 1 ? tx.rng(ch.length) - 1 : 0]; }
    const as = (b.aside || []).find(x => x.f === f && x.kind === kind && (kind !== 'founder' || x.id) && questOf(x.id));
    if (as) { tx.set({ quest: { ...as, c: c - (Number(as.spent) || 0), k: as.k ?? as.c, spent: undefined }, aside: (b.aside || []).filter(x => x !== as) }); return tx.say(`${questOf(as.id).name} is taken up again where it was put aside.`); }
    const q = questOf(id); tx.set({ quest: { id, f, kind, c, rolls: [], d6: [], notes: [] } }); return tx.say(`A ${kind === 'treaty' ? 'treaty' : kind === 'sworn' ? 'sworn pact' : 'founder’s pact'} quest of the ${fname(f)}: ${q?.name || id}.`);
  }
  if (o.do === 'pendpay') return pendOp(tx, o);
  const qs = b.quest; if (!qs) return tx.no('No quest is under way.'); const q = questOf(qs.id); if (!q) return tx.no('That quest isn’t in your books.');
  if (o.do === 'roll') { const stats = questStats(q), i = Number(o.i) || 0, stat = stats[i]; if (!stat) return tx.no('No such roll.'); const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who rolls.');
    const cheat = !!o.cheat && !!q.cheat, r = roll(tx, who, stat, (q.vs || [])[0], cheat ? Number(q.cheat.plus) || 3 : 0), caught = cheat && r.a === (Number(q.cheat.caughtOn) || 1);
    tx.set({ quest: { ...qs, rolls: [...(qs.rolls || []), { i, ok: r.ok, caught }] } }); return tx.say(`${q.name}: ${r.text}${cheat ? ' (cheating, +3)' : ''}${caught ? ': caught cheating!' : ''}.`); }
  if (o.do === 'd6') { const e = q.each; if (!e?.d6) return tx.no('No d6 here.'); const n = tx.rng(6), hit = e.d6.includes(n); tx.set({ quest: { ...qs, d6: [...(qs.d6 || []), { c, n, hit }] } }); return tx.say(`${q.name}: d6 ${n}${hit ? ': an attack!' : ': nothing this time.'}`); }
  if (o.do === 'fight') { const sets = questFights(q), i = Number(o.i) || 0, refs = sets[i]?.refs; if (!refs) return tx.no('No such fight.'); if (q.waves?.length && i > 0 && !won(v, qKey(qs, i - 1))) return tx.no(`Win wave ${i} first.`); return startFight(tx, refs, qKey(qs, i)); }
  if (o.do === 'bb') { const sp = q.supplies?.each; if (!sp) return tx.no('This quest takes no supplies.'); if ((qs.bb || []).includes(c)) return tx.no('This cycle’s are brought already.'); if ((qs.bb || []).length >= (Number(q.cycles) || 1)) return tx.no('Every cycle’s are brought: press how it ends.');
    if (o.scraps) { const n = Number(q.short?.scraps) || 60, who = pickWho(tx, o.who); if (!who) return tx.no('Pick who pays.'); const w = tx.charge(who, { scraps: n }); if (w) return tx.no(w); tx.set({ quest: { ...qs, bb: [...(qs.bb || []), c] } }); return tx.say(`${q.name}: no supplies this cycle, so ${who.name || 'a Spacefarer'} paid ${n} Scraps instead.`); }
    const w = spend(tx, Number(sp), q.name, o.payFrom || ''); if (w) return tx.no(w); tx.set({ quest: { ...qs, bb: [...(qs.bb || []), c] } }); return tx.say(`${q.name}: ${sp} supplies brought for cycle ${c} (${(qs.bb || []).length + 1} of ${q.cycles || 1}).`); }
  if (o.do === 'deliver') { const g = [].concat(q.carry || [])[0], gear = get('gear', g); if (!gear) return tx.no('This quest carries nothing.'); if (!(tx.atSettle ?? (kindAt(hexAt(v, tx.s, tx.d.at || 0)) === 'settlement'))) return tx.no('Deliver it at a Settlement that will see you.');
    const k0 = `${tx.s}:${tx.d.at || 0}`; if ((qs.delivered || []).includes(k0)) return tx.no('One was delivered here already: each goes to a different Settlement.'); if ((qs.delivered || []).length >= [].concat(q.carry).length) return tx.no('All are delivered.');
    const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who carries it.'); const c2 = K.useUp(tx.who(who), g); if (!c2) return tx.no(`${who.name || 'They'} carry no ${gear.name}.`); tx.change(c2);
    tx.set({ quest: { ...qs, delivered: [...(qs.delivered || []), k0] } }); return tx.say(`${q.name}: a ${gear.name} delivered here (${(qs.delivered || []).length + 1} of ${[].concat(q.carry).length}).`); }
  if (o.do === 'note') { const t = String(o.text || '').trim().slice(0, 600); if (!t) return tx.no('Write it first.'); tx.set({ quest: { ...qs, notes: [...(qs.notes || []), t].slice(-8) } }); return tx.say(`${q.name}: ${o.prompt ? `${String(o.prompt).slice(0, 120)} ` : ''}${t}`); }
  if (o.do === 'out') {
    const out = (q.outcomes || [])[Number(o.i)]; if (!out) return tx.no('Pick how it ends.'); const gw = outWhy(tx.vNow(), qs, q, Number(o.i)); if (gw) return tx.no(gw); let res = out.result, who = pickWho(tx, o.who);
    if (out.roll) { if (!who) return tx.no('Pick who rolls.'); const r = roll(tx, who, out.roll); tx.say(`${q.name}: ${r.text}.`); res = r.ok ? out.success || res : out.failure || res; }
    if (out.costs) { const ship = {}, sheet = {}; for (const [k, n] of Object.entries(out.costs)) (['fuel', 'hull'].includes(k) ? ship : sheet)[k] = n;
      if (Object.keys(sheet).length) { if (sheet.hp) { for (const c2 of alive(tx)) tx.give(add(null, 'hp', -sheet.hp), c2); delete sheet.hp; } if (sheet.energy) { tx.give(add(null, 'energy', -sheet.energy), who); delete sheet.energy; } if (Object.keys(sheet).length) { const w = tx.charge(who, sheet); if (w) return tx.no(w); } }
      for (const [k, n] of Object.entries(ship)) tx.setShip({ [k]: Math.max(0, (Number(tx.ship()[k]) || 0) - n) }); }
    if (out.lose === 'cargo-hold') tx.setShip({ cargo: [] });
    if (out.gain && typeof out.gain === 'object') tx.say(`${who?.name || 'The crew'}: ${tx.give({ ...empty(), add: { ...out.gain } }, who)}.`);
    if (out.gear?.length && who) tx.say(`${who.name || 'A Spacefarer'}: ${tx.give({ ...empty(), gear: [...out.gear] }, who)}.`);
    if (out.favor) favorAll(tx, typeof out.favor === 'number' ? { [qs.f]: out.favor } : out.favor, q.name);
    const tries = { ...(b.questTries || {}) }, mine = { treaty: [], sworn: [], ...(tries[qs.f] || {}) };
    if (res === 'sign') { tx.set({ allies: { ...(tx.b().allies || {}), [qs.f]: { kind: 'treaty', c } } }); tx.say(`${q.name}: the treaty with the ${fname(qs.f)} is signed. Benefit: ${B()?.alliances?.benefits?.[qs.f]?.benefit || ''}. Promise: ${B()?.alliances?.benefits?.[qs.f]?.promise || ''}.`); }
    else if (res === 'pact') { tx.set({ allies: { ...(tx.b().allies || {}), [qs.f]: { kind: 'pact', c } }, founderDue: (tx.b().founderDue || []).filter(x => x !== qs.f) }); tx.say(`${q.name}: the pact with the ${fname(qs.f)} is sworn. Their Favor never drops below 10.`); for (const c2 of alive(tx)) if ((Number(c2.favor?.[qs.f]) || 0) < 10) tx.change({ ...c2, favor: { ...(c2.favor || {}), [qs.f]: 10 } }); }
    else if (res === 'fail') { if (qs.kind === 'treaty') { mine.treaty = [...mine.treaty, q.id]; favorAll(tx, { [qs.f]: -(Number(B()?.alliances?.treaty?.failCost) || 1) }, 'a failed treaty quest'); } else mine.sworn = [...mine.sworn, { id: q.id, c }]; tx.say(`${q.name}: failed.${out.note ? ` ${out.note}.` : ''}`); }
    else if (res === 'retry') { mine.sworn = [...mine.sworn, { id: q.id, c }]; tx.say(`${q.name}: try the other quest later.`); }
    else if (res === 'betrayal') { betray(tx, qs.f, q.name); }
    else if (res === 'pending') { if (tx.b().pending) return tx.no('Another pact quest is still waiting for its supplies.'); tx.set({ quest: null, pending: { id: qs.id, f: qs.f, at: c, paid: 0, ...(out.then || {}) } }); return tx.say(`${q.name}: ${out.label}. ${out.then ? `To seal it: ${out.then.supplies} supplies by the end of cycle ${c + (Number(out.then.within) || 0)}. Other quests can go on meanwhile.` : ''}`); }
    tries[qs.f] = mine; tx.set({ questTries: tries, quest: null }); return true;
  }
  if (o.do === 'drop') { tx.set({ quest: null, aside: [...(b.aside || []).filter(x => !(x.f === qs.f && x.kind === qs.kind)), { ...qs, spent: c - qs.c, k: qs.k ?? qs.c }] }); return tx.say(`${q.name} is put aside: nothing is lost, and starting a ${qs.kind === 'treaty' ? 'treaty' : 'pact'} quest of the ${fname(qs.f)} again takes it up where it was.`); }
  return tx.no('Not a quest step.');
}
/** A quest's fight key (the cycle it was first started, so putting it aside keeps its won fights). */
const qKey = (qs, i) => `bn:q:${qs.id}:${qs.k ?? qs.c}:${i}`;
/** Why this ending can't be pressed yet ('' when it can): what the site can check. A quest that lasts some cycles ends after them; its
 *  fights won for an ending that needs them; the rolls that the ending's name says (Success, Win two, Lose both...); deliveries, the
 *  explored hexes of a dead drop, the escort's arrival, every cycle's supplies brought. Giving up (a failure, a betrayal) is always open. */
export function outWhy(v, qs, q, i) {
  const out = (q?.outcomes || [])[i]; if (!out) return 'Pick how it ends.'; const L = String(out.label || '').toLowerCase(), c = cycOf(v), fights = questFights(q), fwon = j => won(v, qKey(qs, j));
  const rolls = qs.rolls || [], ok = rolls.filter(r => r.ok).length, bad = rolls.filter(r => !r.ok).length, last = rolls.at(-1);
  const good = ['sign', 'pact', 'pending'].includes(out.result) || !!out.success, quit = !good && !out.roll;
  if (out.fight?.length) { const j = fights.findIndex(x => JSON.stringify(x.refs) === JSON.stringify(out.fight)); if (j >= 0 && !fwon(j)) return `${out.label}: win its fight first (${fights[j].label}).`; }
  if (quit) return '';
  const lasts = Number(q.cycles) || 0; if (lasts && c - qs.c < lasts && !/early|miss/.test(L)) return `${q.name} lasts ${lasts} cycles: ${lasts - (c - qs.c)} to go.`;
  if (q.waves?.length) { const j = q.waves.findIndex((w, k) => !fwon(k)); if (j >= 0) return `Win wave ${j + 1} first.`; }
  else if (q.fight?.length && fights[0] && JSON.stringify(fights[0].refs) === JSON.stringify(q.fight) && !fwon(0)) return 'Win the quest’s fight first.';
  if (q.either?.length && !q.either.some(x => (x.give) || (x.roll && ok > 0) || (x.fight && fights.some((y, j) => JSON.stringify(y.refs) === JSON.stringify(x.fight) && fwon(j)) && (!x.then?.roll || ok > 0)))) return 'First do one of its ways: the roll or the fight.';
  if (!out.roll && questStats(q).length) {
    const need = /^success$|^pass$|^win$/.test(L) ? (last?.ok ? '' : 'a success') : /^failure$|^lose$|^lose,|^fail the roll/.test(L) ? (last && !last.ok ? '' : 'a failed roll') : /win two/.test(L) ? (ok >= 2 ? '' : 'two successes') : /lose two/.test(L) ? (bad >= 2 ? '' : 'two failures')
      : /win one/.test(L) ? (ok >= 1 ? '' : 'one success') : /lose both/.test(L) ? (bad >= 2 && !ok ? '' : 'both rolls failed') : /caught/.test(L) ? (rolls.some(r => r.caught) ? '' : 'being caught cheating') : '';
    if (/^lose$/.test(L) && q.rolls?.length > 1 && bad < 2) return `${out.label}: needs two failed rolls first.`;
    if (need) return `${out.label}: needs ${need} first (roll it above).`; }
  if (q.carry && /deliver/.test(L) && (qs.delivered || []).length < [].concat(q.carry).length) return `Deliver each one at a different Settlement first: ${(qs.delivered || []).length} of ${[].concat(q.carry).length}.`;
  if (q.cargo && /deliver/.test(L)) { const e = hexAt(v, v.d.s || 0, v.d.at || 0); if (kindAt(e) !== 'settlement' || rulerOf(e) !== 'federation') return `Deliver it at a ${fname('federation')} Settlement.`; }
  if (q.hexes?.explored && (qs.seen || []).length < q.hexes.explored) return `Visit ${q.hexes.explored} different explored hexes first: ${(qs.seen || []).length} so far.`;
  if (q.to && /arrive/.test(L) && (v.d.at || 0) !== q.to) return `It arrives at hex ${q.to}: take it there first.`;
  if (q.supplies?.each && (qs.bb || []).length < lasts) return `Bring the supplies every cycle first: ${(qs.bb || []).length} of ${lasts}.`;
  return '';
}
/** A sworn pact quest waiting for its supplies (Two Fires "go to yours"): brought over a few cycles, beside any other quest. */
function pendOp(tx, o) {
  const b = tx.b(), p = b.pending, q = p && questOf(p.id), c = tx.cyc; if (!p?.supplies || !q) return tx.no('Nothing to bring.');
  if (c > p.at + (Number(p.within) || 0)) return tx.no('Time is up for it.');
  const n = Math.max(1, Math.min(p.supplies - (p.paid || 0), Number(o.n) || 1)), w = spend(tx, n, q.name); if (w) return tx.no(w); const paid = (p.paid || 0) + n;
  if (paid >= p.supplies) { tx.set({ pending: null, allies: { ...(tx.b().allies || {}), [p.f]: { kind: 'pact', c } }, founderDue: (tx.b().founderDue || []).filter(x => x !== p.f) }); for (const c2 of alive(tx)) if ((Number(c2.favor?.[p.f]) || 0) < 10) tx.change({ ...c2, favor: { ...(c2.favor || {}), [p.f]: 10 } }); return tx.say(`${q.name}: ${paid} supplies brought: the pact with the ${fname(p.f)} is sworn.`); }
  tx.set({ pending: { ...p, paid } }); return tx.say(`${q.name}: ${paid} of ${p.supplies} supplies brought.`);
}
const questStats = q => [...(q.rolls || []), ...(q.roll ? [q.roll] : []), ...(q.times ? Array(Math.max(0, q.times - 1)).fill(q.roll) : []), ...(q.at?.roll ? [q.at.roll] : []), ...(q.each?.roll ? [q.each.roll] : []), ...((q.either || []).map(x => x.roll || x.then?.roll).filter(Boolean))].filter(x => STATS[x]);
const questFights = q => { const out = []; if (q.waves?.length) q.waves.forEach((w, i) => out.push({ label: `Wave ${i + 1}`, refs: w })); else if (q.fight?.length) out.push({ label: 'The fight', refs: q.fight });
  for (const x of q.either || []) if (x.fight?.length && !out.some(y => JSON.stringify(y.refs) === JSON.stringify(x.fight))) out.push({ label: 'The fight', refs: x.fight });
  if (q.each?.fight && Array.isArray(q.each.fight)) out.push({ label: 'The attack', refs: q.each.fight });
  for (const x of q.outcomes || []) if (x.fight?.length && !out.some(y => JSON.stringify(y.refs) === JSON.stringify(x.fight))) out.push({ label: x.label, refs: x.fight });
  if (!out.length && q.fights?.length) out.push({ label: 'The fight', refs: q.fights });
  return out.filter(x => x.refs.every(r => get('enemies', r) || get('ships', r))); };
function stockOp(tx, o) {
  const v = tx.v, s = tx.s, at = tx.d.at || 0, own = ownSettlement(v, s, at); if (!own) return tx.no('Special stock is sold at your own Settlements.');
  const pk = pkOf(s, at, own.kind), list = bn(v).stock?.[pk] || [], g = o.g; if (!list.includes(g)) return tx.no('That isn’t in this Settlement’s stock.');
  const r = stockRow(g); if (!r) return tx.no('That item isn’t in your books.'); if (!allyOf(v, r.faction, alive(tx))) return tx.no(`It waits in the back room until the ${fname(r.faction)} are your allies.`);
  const who = pickWho(tx, o.who); if (!who) return tx.no('Pick who buys it.'); const price = stockPrice(v, g), sheet = {};
  for (const [k, n] of Object.entries(price)) { if (k === 'vyen' || k === 'hearts') { const id = k === 'vyen' ? 'sea-of-neon' : 'vapor-space-3000', st = (tx.get('stories') || {})[id] || {}; if ((st[k] || 0) < n) return tx.no(`That costs ${n} ${k === 'vyen' ? 'V-Yen' : 'Digital Hearts'}; the crew has ${st[k] || 0}.`); tx.put('stories', { ...(tx.get('stories') || {}), [id]: { ...st, [k]: st[k] - n } }); } else sheet[k] = n; }
  if (Object.keys(sheet).length) { const w = tx.charge(who, sheet); if (w) return tx.no(w); }
  for (const a of r.also || []) { const c0 = tx.who(who), c2 = K.useUp(c0, a); if (!c2) return tx.no(`It also needs a ${get('gear', a)?.name || a} in ${c0.name || 'their'} inventory.`); tx.change(c2); }
  const c0 = JSON.parse(JSON.stringify(tx.who(who))), g0 = get('gear', g), where = g0 ? K.stow(c0, g0) : ''; if (!where) return tx.no(`${who.name || 'They'} have no room for it.`); tx.change(c0);
  return tx.say(`${who.name || 'A Spacefarer'} bought ${g0?.name || g} from your special stock (${costText(price)}): ${where}.`);
}

// ------------------------------------------------------------------ running a button: here, or sent to the ship
const SNAP = ['id', 'name', 'stats', 'favor', 'inv', 'cyber', 'memory', 'skills', 'energy', 'exp', 'serum', 'scraps', 'hp', 'hyper', 'joined', 'role', 'state', 'scars', 'scarList'];
const snap = c => (c ? Object.fromEntries(SNAP.filter(k => c[k] !== undefined).map(k => [k, c[k]])) : null);
function settle(tx, editable, save, from = '', crewPage = false) {
  const gifts = [], saved = [];
  for (const [id, c2] of tx.changed) { const was = tx.base.get(id);
    // a sheet the crewmate's page saved itself (its costs): its Favor comes from the ship, as a gift, only if the press is taken there
    if (tx.paid.has(id)) { if (FACTIONS.some(f => (Number(c2.favor?.[f]) || 0) !== (Number(was?.favor?.[f]) || 0))) gifts.push(...K.giftsFor({ ...c2, favor: was?.favor || {} }, c2, from)); continue; }
    // on a crewmate's page the Favor isn't written yet: a press the ship refuses (another got there first) must leave no Favor behind
    if (editable.has(id) && save) { save(crewPage ? { ...c2, favor: { ...(was?.favor || c2.favor || {}) } } : c2); saved.push(id); } else gifts.push(...K.giftsFor(was, c2, from)); }
  return { gifts, saved };
}
const fightCrew = (v, sheets) => { const m = new Map(); for (const c of K.crewCopies(v)) m.set(String(c.id), c); for (const c of (sheets || []).filter(K.alive)) m.set(String(c.id), c); return [...m.values()]; };
/** Runs a button: whoever runs the voyage puts what it changes (and starts its fight); a crewmate's page pays from its own sheet and sends the
 *  rest to the ship (ctx.act) with its dice. ctx: { runs, put, logLine, sheets, saveSheet, toast, act, atSettlement }. → true, or 'no'. */
/** A crew-wide Favor change made outside banner.js (a reward taken, a sidequest's Favor): the faction keeps its sum too, so a Spacefarer
 *  who joins later gets it as well. → { banner } to save, or {} (no faction). */
export function favorPatch(v, fav, b0 = bn(v)) {
  const list = Object.entries(fav || {}).filter(([f, n]) => FACTIONS.includes(f) && Number(n)); if (!b0?.founded || !list.length) return {};
  const sum = { ...(b0.favor || {}) }; for (const [f, n] of list) sum[f] = (Number(sum[f]) || 0) + Number(n); return { banner: { ...b0, favor: sum } };
}
/** The Favor a Spacefarer who joins should take on ({ favor } or null when they have it already): run on their own page, so a joiner
 *  gets it even before the runner's page is open. The runner's page then only marks them as done (syncFavor sees bnFav). */
export function joinFavor(v, c) {
  const b = bn(v); if (!b?.founded || !c?.id || (b.favorIds || []).map(String).includes(String(c.id)) || c.bnFav === favKey(v)) return null;
  const heir = b.heir && !b.heir.done ? b.heir : null, fav = { ...(c.favor || {}) };
  if (heir) for (const f of FACTIONS) fav[f] = capped(b, f, Number(heir.favor?.[f]) || 0); else for (const [f, n] of Object.entries(b.favor || {})) if (FACTIONS.includes(f) && Number(n)) fav[f] = capped(b, f, (Number(fav[f]) || 0) + Number(n));
  return { favor: fav, bnFav: favKey(v), heir: !!heir };
}
/** The mark a sheet keeps once it has taken on this faction's Favor (its founding cycle and the death it follows, if any). */
export const favKey = v => { const b = bn(v); return b?.founded ? `${v.id}:${b.founded.c ?? 0}:${b.heir?.c ?? ''}`.slice(0, 40) : ''; };
export function bnDo(v, o, ctx = {}) {
  const say = (t, bad) => ctx.toast?.(t, bad), runs = !!ctx.runs; note(v, ctx.sheets);
  if (!runs && v.d.mode === 'gm' && GM_ONLY.has(o.k)) { say('In a game master’s voyage, that roll is the game master’s.', true); return 'no'; }
  if (!runs && !ctx.act) { say('Only whoever runs the voyage can do that here.', true); return 'no'; }
  const rng = K.recorder(), tx = txOf(v, { runs, sheets: ctx.sheets, rng, atSettle: ctx.atSettlement }); o = { ...o, _by: String(ctx.byName || (runs ? 'The runner' : 'A crewmate')).slice(0, 60) };
  runOp(tx, o); if (tx.why) { say(tx.why, true); return 'no'; } remember(tx); autoLevel(tx);
  const editable = new Set((ctx.sheets || []).map(c => String(c.id))), st = settle(tx, editable, ctx.saveSheet, '', !runs);
  if (runs) {
    const after = { ...v, d: { ...v.d, ...tx.fields } };
    ctx.put({ ...tx.fields, ...(st.gifts.length ? { gifts: [...(v.d.gifts || []), ...st.gifts].slice(-300) } : {}), ...(tx.fight && !v.d.fight?.on ? { fight: fightWith(after, tx.fight.refs, tx.fight.allies, fightCrew(v, ctx.sheets), tx.fight.key) } : {}), ...(tx.said.length ? { log: ctx.logLine(v, lineOf(tx)) } : {}) });
    if (tx.said.length) say(lineOf(tx).slice(0, 220));
  } else { const { _by, ...o2 } = o; o = o2; ctx.act({ op: 'bn', ...o, rolls: rng.log, paid: st.saved, as: st.saved.map(id => snap(tx.base.get(id))).filter(Boolean) }, lineOf(tx)); say('Sent to the ship.'); }
  return true;
}
/** On the runner's page: a crewmate's banner button, replayed with their dice. → { fields, ship, gifts, text, fight } or null. */
export function applyAct(v, o, { who = '', from = '' } = {}) {
  if (!o || o.op !== 'bn' || !bannerOn()) return null; const name = who || 'A crewmate';
  if (v.d.mode === 'gm' && GM_ONLY.has(o.k)) return { fields: {}, text: `${name} pressed a game master’s button: nothing changed.` };
  const as = (Array.isArray(o.as) ? o.as : []).slice(0, 6).filter(c => c && typeof c === 'object' && c.id).map(c => ({ inv: [], cyber: [], memory: [], favor: {}, stats: {}, ...snap(c) }));
  const tx = txOf(v, { runs: false, paid: o.paid, rng: K.recorder(o.rolls), as }); o = { ...o, _by: name }; runOp(tx, o);
  if (tx.why) return { fields: {}, text: `${name} tried, but: ${tx.why}` }; remember(tx); autoLevel(tx);
  const st = settle(tx, new Set(), null, from), { ship, ...rest } = tx.fields, after = { ...v, d: { ...v.d, ...tx.fields } };
  return { fields: { ...rest, ...(st.gifts.length ? { gifts: [...(v.d.gifts || []), ...st.gifts].slice(-300) } : {}) }, ...(ship ? { ship } : {}), gifts: st.gifts, text: `${name}: ${lineOf(tx)}`,
    ...(tx.fight && !v.d.fight?.on ? { fight: fightWith(after, tx.fight.refs, tx.fight.allies, fightCrew(v), tx.fight.key) } : {}) };
}
/** A button that rolled dice: its words (with the dice) stay on the faction's panel for this cycle, not only in a toast. */
function remember(tx) { if (!tx.rng?.log?.length || !tx.said.length || !founded(tx.vNow())) return; tx.set({ recent: [...(tx.b().recent || []).filter(x => x.c === tx.cyc), { c: tx.cyc, text: lineOf(tx).slice(0, 400) }].slice(-5) }); }
/** Just after an Abyssal Scar (the ship at the STAR this cycle), with a hideout result that lets the crew wake there: { h, why } or null. */
function wakeHere(v) {
  // the scar's cycle or the one right after it (the move that scarred may have ended its cycle), still at the STAR, once a scar
  const b = bn(v), hd = hideout(v), sc = v.d.scarC; if (!b || !hd || hd.fallen || hd.overrun || (v.d.at || 0) !== 0 || sc === undefined || sc === null || cycOf(v) - Number(sc) > 1 || cycOf(v) < Number(sc) || b.woke === Number(sc) || b.woke === cycOf(v) || (hd.s || 0) !== (v.d.s || 0)) return null;
  const x = hooks(v, 'scar', h => h.wake === 'hideout')[0]; return x ? { h: hd.h, why: `${x.row.name || 'Your hideout'}: after an Abyssal Scar you may wake at your hideout instead of at the STAR.` } : null;
}
/** The wake-at-the-hideout button, for the scar box too (voyage.js can show it there): '' when it doesn't apply. */
export function wakeHtml(v, runs = false, sheets = []) { const w = founded(v) && wakeHere(v); if (!w) return ''; const play = runs || (sheets || []).some(K.alive);
  return `<div class="ap-bnwake" data-bnbox><p class="ap-rollbar"><span>${esc(w.why)}</span>${play ? btn({ k: 'wake' }, `Wake at the hideout (hex ${w.h})`, 'small primary') : ''}</p></div>`; }
/** What a seller asks for contraband (house rule): its price in your books, or else what the book says it sells for. */
const contrabandPrice = g => (g?.cost && Object.keys(g.cost).length ? g.cost : g?.sell && Object.keys(g.sell).length ? g.sell : null);
/** Reads the boxes beside a button: every [data-bnf] in its box. */
const fieldsNear = btn => { const box = btn.closest?.('[data-bnbox]') || btn.parentElement, out = {};
  for (const el of box?.querySelectorAll?.('[data-bnf]') || []) { const fold = el.closest?.('details'); if (fold && !fold.open && !fold.contains(btn)) continue; out[el.dataset.bnf] = el.type === 'checkbox' ? el.checked : el.value; }
  return out; };
/** A click on a data-bn button. ctx as bnDo. False when it isn't one of ours. */
export function bannerClick(btn, v, ctx = {}) {
  const raw = btn?.dataset?.bn; if (raw === undefined) return false; let o; try { o = JSON.parse(raw); } catch { return true; } if (!o?.k) return true;
  const f = fieldsNear(btn); o = { ...f, ...o };
  if (o.two && !btn.dataset.bnArmed) { btn.dataset.bnArmed = '1'; btn.textContent = o.two; btn.classList.add('danger'); return true; } if (o.two) o.sure = true;
  let why = ''; const toast = (t, bad) => { if (bad) why = t; ctx.toast?.(t, bad); };
  bnDo(v, o, { ...ctx, toast });
  const bx = btn.closest?.('[data-bnbox]') || btn.parentElement; if (bx?.querySelector) { bx.querySelector(':scope > .ap-bnwhy')?.remove(); if (why && bx.ownerDocument) { const p = bx.ownerDocument.createElement('p'); p.className = 'ap-bnwhy warn'; p.setAttribute('role', 'alert'); p.textContent = why; bx.appendChild(p); } }
  return true;
}

// ------------------------------------------------------------------ the runner's page: what time does by itself
/** At the end of a move (the cycle that ended, and arriving): the cycle-end benefits, visiting the hideout or homeworld, a first look at a
 *  place, a siege's last cycle, an unanswered plea. → { fields, ship (changes), gifts, text } (runs on the runner's page only). */
export function onMove(v, s, n, hx = v.d.hexes, o = {}) {
  if (!founded(v)) return {}; const tx = txOf(v, { runs: true, sheets: o.sheets }), c = cycOf(v), b = tx.b(), lines = [];
  // the cycle that ends now
  for (const x of hooks(v, 'cycle-end')) { if (!x.hook.gain) continue; if (x.hook.every) { const last = b.cooldowns?.[`ce${x.n}`]; if (last !== undefined && c - last < x.hook.every) continue; tx.set({ cooldowns: { ...(tx.b().cooldowns || {}), [`ce${x.n}`]: c } }); }
    if (x.hook.gain) gainAll(tx, x.hook.gain, x.row.name); }
  if (b.quest && questOf(b.quest.id)?.cycleEnd) gainAll(tx, questOf(b.quest.id).cycleEnd, questOf(b.quest.id).name);
  { const qs = tx.b().quest, q = qs && questOf(qs.id), e0 = hx?.[key(s, n)]; if (q?.hexes?.explored && n && e0?.steps && !e0.hidden && !(qs.seen || []).includes(key(s, n)) && !o.fresh) { tx.set({ quest: { ...qs, seen: [...(qs.seen || []), key(s, n)].slice(0, 12) } }); tx.say(`${q.name}: an explored hex visited (${(qs.seen || []).length + 1} of ${q.hexes.explored}).`); } }
  // arriving
  const e = hx?.[key(s, n)], hd = ownAt(v, s, n).find(l => l.kind === 'hideout'), hw = ownAt(v, s, n).find(l => l.homeworld);
  for (const x of hooks(v, 'visit')) { const at = x.hook.where === 'hideout' ? hd : x.hook.where === 'homeworld' ? hw : null; if (!at) continue;
    if (x.hook.every) { const k2 = `v${x.n}`, last = tx.b().cooldowns?.[k2]; if (last !== undefined && c + 1 - last < x.hook.every) continue; tx.set({ cooldowns: { ...(tx.b().cooldowns || {}), [k2]: c + 1 } }); }
    if (x.hook.gain) gainAll(tx, x.hook.gain, x.row.name);
    if (x.hook.restore) { const s2 = {}; for (const k of x.hook.restore) s2[k] = 20; tx.setShip(s2); tx.say(`${x.row.name}: ${x.hook.restore.map(k => WORD[k]).join(' and ')} fully restored.`); }
    if (x.hook.gear?.length) { const c0 = alive(tx)[0]; if (c0) tx.say(`${x.row.name}: ${tx.give({ ...empty(), gear: [...x.hook.gear] }, c0)} for ${c0.name || 'a Spacefarer'}.`); }
    if (x.hook.connection) tx.say(`${x.row.name}: meet a new connection with ${x.hook.connection.affinity} Affinity here (add them under Connections).`);
    if (x.hook.service || x.hook.sell || x.hook.cybersphere) tx.say(`${x.row.name}: ${plain(x.row.benefit)}.`); }
  if (o.fresh && e) for (const x of hooks(v, 'first-explore')) { if (stepsHave(e, x.hook.places || [])) gainAll(tx, x.hook.gain, x.row.name); }
  if (b.trouble) { const l = ownList(v).find(y => y.id === b.trouble.loc); if (l && l.h === n && (l.s || 0) === s) lines.push(`Trouble at home at ${l.name}: settle it on your faction’s panel.`); }
  if (b.siege) { const l = ownList(v).find(y => y.id === b.siege.loc); if (l && l.h === n && (l.s || 0) === s) lines.push(`At ${l.name}, under siege: break it in person on your faction’s panel.`);
    else { const nr = hooks(v, 'move', x => x.toward === 'siege')[0]; if (l && nr && dist(n, l.h) < dist(v.d.at || 0, l.h)) { tx.setShip({ fuel: Math.min(20, (Number(tx.ship().fuel) || 0) + 1) }); tx.say(`${rname(nr.row)}: moving towards the siege costs no Fuel.`); } } }
  const fields = { ...tx.fields }, ship = fields.ship; delete fields.ship; const st = settle(tx, new Set((o.sheets || []).map(c2 => String(c2.id))), o.saveSheet, '');
  return { fields, ...(ship ? { ship } : {}), gifts: st.gifts, text: [...tx.said, ...lines].join(' ') };
}
/** Time's own changes, run on the runner's page (idempotent): a siege whose cycles ran out falls, a plea unanswered costs Favor, a treaty
 *  whose Favor went below 0 ends, Atlantis swallows a location. → { fields, text } or null. */
export function catchUp(v, sheets) {
  if (!founded(v)) return null; const tx = txOf(v, { runs: true, sheets }), b = tx.b(), c = cycOf(v);
  if (b.siege && !ownList(v).some(x => x.id === b.siege.loc)) { tx.set({ siege: null }); tx.say(`The ${fname(b.siege.by)} siege is over: the place it was on is no longer yours.`); }
  else if (b.siege && c > b.siege.until) { const g = b.siege, l = ownList(v).find(x => x.id === g.loc); tx.set({ siege: null });
    if (l?.kind === 'hideout') { tx.set({ locations: tx.b().locations.map(x => (x.id === l.id ? { ...x, overrun: true, by: g.by } : x)) }); tx.say(`The siege wasn’t broken: your hideout is overrun by the ${fname(g.by)}. Your faction’s benefits are off until you go there and beat their Troops.`); }
    else if (l) { const pk = pkOf(l.s || 0, l.h, l.kind, l.sat); tx.set({ locations: tx.b().locations.filter(x => x.id !== l.id), held: { ...(tx.b().held || {}), [pk]: g.by }, lost: [...(tx.b().lost || []), { ...l, by: g.by, c }] }); tx.say(`The siege wasn’t broken: ${l.name} falls to the ${fname(g.by)}. Take it back like any of their locations.`);
      for (const x of hooks(v, 'after-loss')) tx.say(`${x.row.name}: +1 to all stats in your next fight.`); }
    if (l?.kind !== 'hideout') calmAfter(tx, 'The siege is over', g.until); }
  const late = pleasOf(b).filter(p => c > p.by); if (late.length) { for (const p of late) favorAll(tx, { [p.f]: -1 }, `the ${fname(p.f)}’s plea for help unanswered`); tx.set({ plea: null, pleas: pleasOf(b).filter(p => !late.includes(p)) }); }
  if (b.quest?.pending && !b.pending) tx.set({ pending: { id: b.quest.id, f: b.quest.f, ...b.quest.pending }, quest: null });      // older voyages kept it in the quest
  wonFights(tx); markOldSupplies(tx);
  // a quest past its deadline fails (house rule: as its failure; a treaty quest costs 1 Favor, a sworn one nothing). Only a timer is a
  // deadline: a quest's "cycles" is how long it lasts, and its ending is pressed when they are over.
  const qs0 = tx.b().quest, q0 = qs0 && questOf(qs0.id), lim = q0 && (Number(q0.timer) || 0);
  if (lim && qs0.kind !== 'founder' && c - qs0.c > lim) { const tries = { ...(tx.b().questTries || {}) }, mine = { treaty: [], sworn: [], ...(tries[qs0.f] || {}) };
    if (qs0.kind === 'treaty') { mine.treaty = [...mine.treaty, q0.id]; favorAll(tx, { [qs0.f]: -(Number(B()?.alliances?.treaty?.failCost) || 1) }, 'a treaty quest out of time'); } else mine.sworn = [...mine.sworn, { id: q0.id, c }];
    tries[qs0.f] = mine; tx.set({ quest: null, questTries: tries }); tx.say(`${q0.name}: its ${lim} cycles are over. It fails.`); }
  // a sworn pact quest's supplies not brought in time: it fails (that costs nothing; the other quest can be tried after 3 cycles)
  const pp = tx.b().pending; if (pp && c > pp.at + (Number(pp.within) || 0)) { const tries = { ...(tx.b().questTries || {}) }, mine = { treaty: [], sworn: [], ...(tries[pp.f] || {}) }; mine.sworn = [...mine.sworn, { id: pp.id, c }]; tries[pp.f] = mine;
    tx.set({ pending: null, questTries: tries }); tx.say(`${questOf(pp.id)?.name || 'The pact quest'}: the ${pp.supplies} supplies weren’t brought within ${pp.within} cycles. It fails (that costs nothing); try the other quest after ${B()?.alliances?.pact?.retryOtherAfter || 3} cycles.`); }
  // the factions whose Settlements the crew has seen (for "gone")
  const seen = FACTIONS.filter(f => !(tx.b().found || []).includes(f) && holdings(v, f).some(x => !x.fallen && !x.claimed)); if (seen.length) tx.set({ found: [...(tx.b().found || []), ...seen] });
  fullDeath(tx); syncFavor(tx); autoLevel(tx);      // the death first: a Spacefarer who joined meanwhile takes on the faction's Favor as its second in command
  if ((tx.b().level || 0) >= 10 && tx.b().tenWait && !tx.b().won) winTen(tx);
  for (const f of FACTIONS) if (b.allies?.[f]?.kind === 'treaty' && crewFavor(v, f, alive(tx)) < 0) { const al = { ...tx.b().allies }; delete al[f]; tx.set({ allies: al }); tx.say(`Favor with the ${fname(f)} went below 0: the treaty is over. It can be earned again.`); }
  const atl = v.d.atlantis; if (atl?.n && !atl.gone) { const lost = ownList(v).filter(l => (l.s || 0) === (atl.s ?? 0) && l.h === atl.n && l.kind !== 'hideout'); if (lost.length) { tx.set({ locations: tx.b().locations.filter(l => !lost.includes(l)) }); tx.say(`Atlantis swallowed ${lost.map(l => l.name).join(', ')}: lost, with no siege.`); } }
  if (!Object.keys(tx.fields).length) return null; const st = settle(tx, new Set((sheets || []).map(c2 => String(c2.id))), null, '');
  return { fields: { ...tx.fields, ...(st.gifts.length ? { gifts: [...(v.d.gifts || []), ...st.gifts].slice(-300) } : {}) }, text: lineOf(tx) };
}
/** A fight of the faction's that is won (every foe beaten), even if a scar or anything else ends it later: noted at once, and what it was
 *  for happens by itself: a siege broken in person, a takeover claimed, trouble at home settled. A lost or escaped takeover fight fails. */
function wonFights(tx) {
  const v = tx.vNow(), f = v.d.fight, b = tx.b();
  if (f?.key?.startsWith?.('bn:') && !f.sim) { let st = null; try { st = fightState(f); } catch { st = null; }
    if ((st?.won || f.result?.won) && !(b.wonKeys || []).includes(f.key)) tx.set({ wonKeys: [...(b.wonKeys || []), f.key].slice(-40) });
    if (b.takeover && f.key.startsWith(`bn:tk:${b.takeover.id}:`) && !f.on && (st?.lost || st?.fled) && !st?.won && !won(tx.vNow(), f.key)) runOp(tx, { k: 'tk', do: 'failed' }); }
  const v2 = tx.vNow(), b2 = tx.b();
  if (b2.siege) { const g = b2.siege, parts = threatRow(g.threat)?.break || [], order = parts.flatMap(p => (p === 'challenge-or-troops' ? ['troops'] : p === 'starship-fight' ? ['ship'] : [p]));
    if (order.length && order.every(p => won(v2, `bn:sg:${g.id}:${p}`))) { const t0 = txWhy(tx, () => runOp(tx, { k: 'siege', do: 'broken', auto: true })); if (!t0) tx.say('(The siege fight was won: the siege is broken by itself.)'); } }
  const t = tx.b().takeover; if (t && ['fight', 'defenders'].includes(t.stage) && (t.need || []).length && (t.need || []).every(p => won(tx.vNow(), `bn:tk:${t.id}:${p}`))) txWhy(tx, () => runOp(tx, { k: 'tk', do: 'claim', auto: true }));
  const tr = tx.b().trouble; if (tr && won(tx.vNow(), `bn:tr:${tr.loc}:${tr.c}`)) txWhy(tx, () => runOp(tx, { k: 'trouble', do: 'won', auto: true }));
}
/** Runs an op inside another; a refusal doesn't spoil the outer one. → the refusal ('' when it went). */
function txWhy(tx, fn) { const was = tx.why; tx.why = ''; fn(); const w = tx.why; tx.why = was; return w; }
/** The hex of the Settlement your hideout lies beneath (Hideout result: its services ignore Favor), or 0. */
export const beneath = (v, s = v.d.s || 0) => (benefitsOn(v) ? Number(hideout(v, s)?.above) || 0 : 0);
/** Your own Settlement (or the one above your hideout) doesn't bar the crew for negative Favor. */
export const openTo = (v, s, h) => founded(v) && (!!ownSettlement(v, s, h) || beneath(v, s) === h);
/** Own Strength in Campaign Mode: +1 a Base held, and each Base an ally holds, up to 3. */
export function ownStrength(v) {
  if (v.d.kind !== 'campaign') return 0; const max = Number(B()?.campaign?.strength?.max) || 3; let n = ownList(v).filter(l => l.kind === 'base').length;
  (v.d.sys || []).forEach((y, s) => { for (const h of typeOf(v, s)?.bases || []) { const f = v.d.claims?.[key(s, h)]; if (FACTIONS.includes(f) && allyOf(v, f)) n++; } });
  return Math.min(max, n);
}
/** For the map: { hex: { c (colour), t (title), g (glyph), siege } } of the faction's locations in system s. */
export function mapMarks(v, s = v.d.s || 0) {
  if (!founded(v)) return {}; const out = {}, col = colourOf(v), b = bn(v);
  for (const l of ownList(v).filter(x => (x.s || 0) === s)) { const was = out[l.h], siege = b.siege?.loc === l.id;
    out[l.h] = { c: col, siege: siege || !!was?.siege || !!l.overrun, g: l.kind === 'hideout' ? '⌂' : l.homeworld ? '★' : was?.g || '⚐', t: [was?.t, `${b.name}: ${l.name}${l.homeworld ? ' (homeworld)' : ''}${siege ? ', under siege' : ''}${l.overrun ? ', overrun' : ''}`].filter(Boolean).join('; ') }; }
  for (const x of b.lost || []) if ((x.s || 0) === s && !out[x.h]) out[x.h] = { c: '', fallen: true, g: '✕', t: `${b.name}: ${x.name}, fallen to the ${fname(x.by)}` };
  return out;
}

// ------------------------------------------------------------------ what it looks like
const btn = (o, label, cls = 'small', extra = '') => `<button type="button" class="btn ${cls}" data-bn='${esc(JSON.stringify(o))}' ${extra}>${esc(label)}</button>`;
const whoSel = (list, at = '', purse = null) => (list?.length || purse ? `<select data-bnf="who" aria-label="Who">${opts([...(list || []).map(c => [c.id, c.name || 'A Spacefarer']), ...(purse ? [['purse', `the crew purse (${Number(purse.serum) || 0} Serum, ${Number(purse.scraps) || 0} Scraps)`]] : [])], at)}</select>` : '');
/** Who pays, with the crew purse as a choice when it holds anything. */
const payWho = (v, list) => { const p = v.d.purse; return whoSel(list, '', p && (Number(p.serum) || Number(p.scraps)) ? p : null); };
const statSel = (at = 'min') => `<select data-bnf="stat" aria-label="Which stat">${opts(Object.entries(STATS).map(([k, n]) => [k, n]), at)}</select>`;
const textIn = (name, ph, long = false) => (long ? `<textarea data-bnf="${name}" rows="2" maxlength="${name === 'text' ? 1200 : 300}" placeholder="${esc(ph)}" aria-label="${esc(ph)}"></textarea>` : `<input data-bnf="${name}" maxlength="300" placeholder="${esc(ph)}" aria-label="${esc(ph)}">`);
/** Where a cost's supplies come from (the crew picks; the place left with fewer is more exposed to this cycle's rival roll). */
/** Where a cost's supplies come from (a select, when there is a choice). store: stored ones in the Cargo Hold may pay too (takeovers and
 *  defence, owner's ruling 2026-12-24). */
const payFrom = (v, store = false) => { const sup = supplies(v), list = ownHere(v).filter(l => (sup.kept[l.id] || 0) > 0), st = store ? cargoSupplies(v.d.ship) : 0;
  return list.length + (st ? 1 : 0) > 1 ? `<select data-bnf="payFrom" aria-label="Pay from"><option value="">Pay from: the most kept first${st ? ', then the Cargo Hold' : ''}</option>${list.map(l => `<option value="${esc(l.id)}">from #${numOf(v, l.id)} ${esc(l.name)} (${sup.kept[l.id]} kept)</option>`).join('')}${st ? `<option value="cargo">the Cargo Hold first (${st} stored)</option>` : ''}</select>` : ''; };
const box = (inner, cls = '') => `<div class="ap-bnbox ${cls}" data-bnbox>${inner}</div>`;
const tick = (ok, text) => `<li class="${ok ? 'ok' : 'no'}"><span aria-hidden="true">${ok ? '✓' : '○'}</span> ${esc(text)}<span class="sr-only">${ok ? ' (done)' : ' (not yet)'}</span></li>`;
/** The book's "before you roll" for the Legacy: name the factions removed by force (a box, when any are gone). */
const fallenIn = v => (forced(v).length ? textIn('fallen', `Name the factions removed by force (${forced(v).map(fname).join(', ')})`) : '');
/** "Choose instead": the result, its story reason, and its own button (press: the button's op; the roll button beside it always rolls). */
const choose = (tid, label = 'Choose instead', press = null) => { const t = T(tid); return t ? `<details class="ap-bnchoose"><summary>${esc(label)}</summary><p class="ap-add"><select data-bnf="pick" aria-label="The result"><option value="">–</option>${t.rows.map((r, i) => `<option value="${i}">${esc(`${r.roll}. ${plain(r.name)}${favWords(r.favor)}`)}</option>`).join('')}</select>${textIn('why', 'The story reason (needed)')}${press ? btn({ ...press, choose: true }, 'Take this result', 'small primary') : ''}</p></details>` : ''; };
const favWords = fav => { const w = Object.entries(fav || {}).filter(([f, n]) => FACTIONS.includes(f) && Number(n)).map(([f, n]) => `${n > 0 ? '+' : ''}${n} ${fname(f)}`); return w.length ? ` (${w.join(', ')})` : ''; };
const turnOf = (v, sheets) => { const owners = [...new Set(K.crewCopies(v).map(c => c.owner))]; if (owners.length < 2) return ''; const i = (bn(v)?.results || []).length % owners.length, c = K.crewCopies(v).find(x => x.owner === owners[i]); return c ? `<p class="hint">Taking turns: ${esc(c.name || 'the next player')} rolls or chooses this one, and answers its question.</p>` : ''; };

/** The small box before founding: shown once the crew has visited a Settlement. o: { sheets, play } */
function foundingHtml(v, runs, o) {
  if (!(runs || o.play)) return ''; if (!visitedSettlement(v)) return storyFoundHtml(v, runs, o);
  return `<div class="ap-panel ap-bnpanel ap-bnfound"><details><summary><b>Found your own faction</b> <small class="ap-own">${esc(AP.books.find(b => b.custom)?.short || 'your own expansion')}</small></summary>
    <p class="hint">${esc(plain(get('rules', 'banner-founding')?.text || '').split('\n')[0] || '')} ${ruleA('banner-overview', 'How it works')} ${house('banner-settlement-visit')}</p>
    ${box(`<p class="ap-add">${textIn('name', 'Its name')}${textIn('flag', 'Its flag (what it shows)')}<select data-bnf="colour" aria-label="Its colour">${COLOURS.map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('')}</select></p>
      <p class="ap-rollbar">${btn({ k: 'found', roll: true }, 'Found it, and roll your Belief', 'small primary')}</p>${choose(LEVEL(1)?.table, 'Or choose your Belief, with a story reason', { k: 'found' })}`)}</details></div>${storyFoundHtml(v, runs, o)}`;
}
/** Founding by story (owner's ruling 2026-12-24): no Settlement visit or First Haul needed, only the why. Folded; the GM's in a GM voyage. */
function storyFoundHtml(v, runs, o) {
  if (!(runs || o.play) || (v.d.mode === 'gm' && !runs)) return '';
  return `<div class="ap-panel ap-bnpanel ap-bnfound"><details class="ap-bnstory"><summary><b>Found a faction by story</b> <small>hand tool</small></summary><p class="hint">When the story makes it so (a prophet the Oracle crowned, a mutiny that became a movement): found it now, without the usual first steps. ${house('banner-hand-tools')}</p>
    ${box(`<p class="ap-add">${textIn('name', 'Its name')}${textIn('flag', 'Its flag (what it shows)')}<select data-bnf="colour" aria-label="Its colour">${COLOURS.map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('')}</select>${textIn('storyWhy', 'Why (how it came to be, needed)')}</p>
      <p class="ap-rollbar">${btn({ k: 'found', story: true, roll: true }, 'Found it by story, and roll your Belief', 'small primary')}</p>${choose(LEVEL(1)?.table, 'Or choose your Belief, with a story reason', { k: 'found', story: true })}`)}</details></div>`;
}
/** The faction's panel. o: { sheets (the Spacefarers this page can change), atSettlement } */
export function bannerHtml(v, runs = false, o = {}) {
  if (!bannerOn()) return ''; note(v, o.sheets); const play = runs || (o.sheets || []).some(K.alive), oo = { ...o, play };
  if (!founded(v)) return foundingHtml(v, runs, oo);
  const b = bn(v), who = (o.sheets || []).filter(K.alive).length ? o.sheets.filter(K.alive) : runs ? K.crewCopies(v) : [], lvl = b.level || 0, n = lvl + 1, L = LEVEL(n), sheets = aboard(v);
  const parts = [];
  { const w = wakeHere(v); if (w) parts.push(`<section class="ap-bnwake">${box(`<p class="ap-rollbar"><span>${esc(w.why)}</span>${play ? btn({ k: 'wake' }, `Wake at the hideout (hex ${w.h})`, 'small primary') : ''}</p>`)}</section>`); }
  // the next level
  const due = dueLevel(v);
  if (due && LEVEL(due)) { const D = LEVEL(due);
    parts.push(`<section class="ap-bnnext ap-bndue"><h3>Level ${due} is reached: ${esc(T(D.table)?.name?.replace(/^Level \d+:\s*/, '') || '')} <small>${esc(D.scale || '')}</small></h3><p class="hint">Its requirements are met, so the level is yours${b.since ? ' again' : ''}: roll its result, or choose one with a story reason${b.since ? ' (new leaders, new aims: the old result doesn’t come back by itself)' : ''}. ${house('banner-levels-auto')}</p>
      ${due === 3 && !anyHideout(v) ? haulHtml(v, runs, oo, who)
        : !play ? '<p class="hint">Whoever is aboard rolls it.</p>'
        : due === 10 && !b.legacy && treatyAllies(v).length >= 2 && !b.council?.done ? councilHtml(v, who)
        : box(`${turnOf(v)}<p class="ap-rollbar">${due === 7 && planets(v).length > 1 ? `<select data-bnf="planet" aria-label="Your homeworld">${opts(planets(v).map(l => [l.id, l.name]))}</select>` : ''}${due === 10 && !b.legacy ? fallenIn(v) : ''}${btn({ k: 'level', lv: due, roll: true }, due === 10 && b.legacy ? `Level 10: ${LG()} (rolled before)` : `Level ${due}: roll`, 'small primary')}</p>${due === 10 && b.legacy ? '' : choose(D.table, 'Choose instead', { k: 'level', lv: due })}`)}</section>`); }
  else if (L) { const ch = checksOf(v, n, sheets), ready = ch.every(x => x.ok);
    parts.push(`<section class="ap-bnnext"><h3>Next: level ${n}, ${esc(T(L.table)?.name?.replace(/^Level \d+:\s*/, '') || '')} <small>${esc(L.scale || '')}</small></h3>${b.since ? `<p class="hint">Climbing again after the full death in cycle ${b.since.c}: only what is done since then counts. ${house('banner-full-death-climb')}</p>` : ''}<ul class="ap-checks">${ch.map(x => tick(x.ok, x.text)).join('')}</ul>
      ${!b.follower && ch.some(x => x.manual === 'follower') && play ? box(`<p class="ap-add">${textIn('name', 'Who: a crewmember or connection')}${textIn('why', 'Why they believe in it')}${btn({ k: 'follower' }, 'Our first follower', 'small primary')}</p>`) : ''}
      ${!anyHideout(v) ? haulHtml(v, runs, oo, who) : !hideout(v) ? haulHtml(v, runs, oo, who) : ''}
      ${n === 9 && !b.reckoning && play && lvl >= 8 ? reckoningHtml(v, who) : ''}
      ${n === 10 && treatyAllies(v).length >= 2 && !b.council?.done && play ? councilHtml(v, who) : ''}
      ${ready && (n !== 3 || anyHideout(v)) && play && !(n === 10 && !b.legacy && treatyAllies(v).length >= 2 && !b.council?.done) ? box(`${turnOf(v)}<p class="ap-rollbar">${n === 7 && planets(v).length > 1 ? `<select data-bnf="planet" aria-label="Your homeworld">${opts(planets(v).map(l => [l.id, l.name]))}</select>` : ''}${n === 10 && !b.legacy ? fallenIn(v) : ''}${btn({ k: 'level', lv: n, roll: true }, `Reach level ${n}: roll`, 'small primary')}</p>${n === 10 && b.legacy ? '' : choose(L.table, 'Choose instead', { k: 'level', lv: n })}`) : ''}</section>`); }
  else if (!hideout(v) && anyHideout(v)) parts.push(`<section class="ap-bnnext">${haulHtml(v, runs, oo, who)}</section>`);
  else parts.push('<p class="ap-bnwin"><b>Level 10.</b> Your faction’s story is complete.</p>');
  if (b.heir && !b.heir.done) parts.unshift(`<p class="ap-bnheir"><b>The faction’s second in command</b> takes over${esc(heirWords(b.heir))}: everyone aboard died in cycle ${b.heir.c}. ${esc(b.name)} dropped from level ${b.heir.from} to ${b.level}. Make a new Spacefarer and join this voyage to play on.</p>`);
  // the ending
  const oneMap = v.d.kind !== 'campaign';
  if (b.won) parts.push(`<p class="ap-bnwin"><b>Won</b> (${esc(b.won.how || '')}, cycle ${b.won.c ?? ''}).${String(b.won.how || '').includes('7') && lvl < 10 ? ' You may play on towards level 10.' : ''} ${house('banner-one-map-win')}</p>`);
  if (oneMap && lvl >= 7 && lvl < 10 && !b.legacy && play && !due && resultOf(v, 7)) { const hwWait = planets(v).length && !ownList(v).some(l => l.homeworld);
    parts.push(`<section><h3>${esc(LG())}: how does it end?</h3><p class="hint">A one-map game is won at level 7: roll its ending now (level 10’s result will be this one), and play on if you like. ${house('banner-one-map-win')}</p>${hwWait ? '<p class="hint">First make one of your planets your homeworld (level 7, under “Your faction, level by level”).</p>' : treatyAllies(v).length >= 2 && !b.council?.done ? councilHtml(v, who) : box(`<p class="ap-rollbar">${fallenIn(v)}${btn({ k: 'legacy', roll: true }, `Roll: ${LG()}`, 'small primary')}</p>${choose(B()?.win?.legacy || 'banner-legacy', 'Choose instead', { k: 'legacy' })}`)}</section>`); }
  if (b.legacy) { const r = rowOf(B()?.win?.legacy || 'banner-legacy', b.legacy.at); parts.push(`<section><h3>${esc(LG())}: ${esc(r?.name || '')}</h3><p>${esc(plain(r?.cells?.[1] || ''))}</p>${b.lastPage ? `<blockquote>${esc(b.lastPage)}</blockquote>` : play ? box(`<p class="hint">${esc(B()?.win?.lastPage || 'Write the last page of your journal.')}</p>${textIn('text', 'The last page, a hundred years later', true)}<p class="ap-rollbar">${btn({ k: 'lastpage' }, 'Write it')}${btn({ k: 'lastpage', end: true }, 'Write it and end the voyage', 'small primary')}</p>`) : ''}</section>`); }
  // the results and their questions
  parts.push(`<details class="ap-bnresults" ${lvl <= 3 ? 'open' : ''}><summary><h3>Your faction, level by level</h3></summary><ol>${(b.results || []).sort((x, y) => x.level - y.level).map(r => { const row = rowOf(r.table, r.at);
    return `<li><b>${esc(T(r.table)?.name?.replace(/^Level \d+:\s*/, '') || `Level ${r.level}`)}: ${esc(plain(row?.name || ''))}</b>${r.chosen ? ' <small>(chosen)</small>' : ''}${row?.benefit && row.benefit !== '–' ? `<br><small>${esc(plain(row.benefit))}</small>` : ''}${row?.passive ? `<br><small>Signature role: ${esc(get('roles', row.role)?.name || '')}. ${esc(row.passive)}</small>` : ''}
      ${qOf(r) ? `<br><i>${esc(qOf(r))}</i> ${r.answer ? `<span class="ap-bnans">${esc(r.answer)}</span>` : play ? box(`<span class="ap-add">${textIn('text', 'Your answer')}${btn({ k: 'answer', level: r.level }, 'Answer')}</span>`, 'inline') : ''}` : ''}</li>`; }).join('')}</ol>
    ${resultOf(v, 7) && !ownList(v).some(l => l.homeworld) && planets(v).length && play ? box(`<p class="ap-add"><select data-bnf="planet" aria-label="Your homeworld">${opts(planets(v).map(l => [l.id, l.name]))}</select>${btn({ k: 'homeworld' }, 'Make it your homeworld')} ${house('banner-homeworld-later')}</p>`) : ''}</details>`);
  // standing rules
  const on = standing(v), off = founded(v) && !benefitsOn(v);
  parts.push(`<details class="ap-bnrules"><summary><h3>Standing rules ${off ? '<small class="warn">off</small>' : `<small>${on.length}</small>`}</h3></summary>${off ? `<p class="warn">${hideout(v)?.overrun ? 'Your hideout is overrun: the benefits are off until you retake it.' : 'The benefits switch on once your hideout stands.'}</p>` : ''}
    <ul>${(b.results || []).map(r => ({ r, row: rowOf(r.table, r.at) })).filter(x => x.row?.benefit && x.row.benefit !== '–' || x.row?.passive).map(x => `<li><b>${esc(plain(x.row.name))}:</b> ${x.row.benefit && x.row.benefit !== '–' ? esc(plain(x.row.benefit)) : x.row.passive ? `signature role ${esc(get('roles', x.row.role)?.name || '')}: ${esc(x.row.passive)}` : ''}${x.r.level === 9 && !greatWorkOn(v) ? ' <small>(once it is paid)</small>' : ''}${x.row.ally ? ` <small>In takeovers and sieges: ${esc(x.row.ally.map(a => get('enemies', a)?.name || a).join(', '))} fights beside you.</small>` : ''}</li>`).join('')}
      ${allies(v).map(f => `<li><b>${esc(fname(f))} (${allyOf(v, f)}):</b> ${esc(B()?.alliances?.benefits?.[f]?.benefit || '')}${allyOf(v, f) === 'treaty' ? ` <small>Promise: ${esc(B()?.alliances?.benefits?.[f]?.promise || '')}</small>` : ''}</li>`).join('')}</ul>
    <p class="hint">Gains at the end of a cycle, on a visit and after a mission are added by themselves; the rest (in fights, on rolls) are yours to apply. ${house('banner-benefits-manual')} ${house('banner-defense-extra')}</p>
    ${greatWorkHtml(v, play)}</details>`);
  parts.push(locationsHtml(v, runs, oo, who));
  parts.push(alliancesHtml(v, runs, oo, who));
  parts.push(missionHtml(v, runs, oo, who));
  if (b.quest || b.pending || (b.founderDue || []).length || (b.aside || []).length) parts.push(questHtml(v, runs, oo, who));
  parts.push(stockHtml(v, oo, who));
  parts.push(contrabandHtml(v, oo, who));
  parts.push(storyHtml(v, runs, oo));
  if (v.d.kind === 'campaign') parts.push(`<p class="hint">Strength (Campaign Mode): ${ownStrength(v)} of ${B()?.campaign?.strength?.max || 3}. ${ruleA('banner-campaign', 'Your faction in Campaign Mode')} ${house('banner-campaign-side')}</p>`);
  const recent = (b.recent || []).filter(x => x.c === cycOf(v));
  if (recent.length) parts.unshift(`<details class="ap-bnrecent" open><summary>This cycle’s rolls</summary><ul>${recent.map(x => `<li>${esc(x.text)}</li>`).join('')}</ul></details>`);
  const flag = b.flag ? ` <small class="ap-bnflag">${esc(b.flag)}</small>` : '';
  return `<div class="ap-panel ap-bnpanel" style="--bn:${colourOf(v)}"><h2><span class="ap-bnchip" aria-hidden="true"></span>${esc(b.name)} <small>level ${lvl}</small>${flag} <small class="ap-own">${esc(AP.books.find(x => x.custom)?.short || 'own expansion')}</small></h2>${parts.filter(Boolean).join('')}</div>`;
}
function haulHtml(v, runs, o, who) {
  const b = bn(v), rows = T(B()?.haul?.sources)?.rows || [], ship = v.d.ship || {}, have = cargoSupplies(ship), srcs = cargoSources(ship), hand = handSupplies(ship), here = hexAt(v, v.d.s || 0, v.d.at || 0), why = hideoutWhy(v, v.d.s || 0, v.d.at || 0, here);
  const label = { buy: 'Buy it (at a Settlement)', take: 'Take it (after a won starship fight)', find: 'Find it (at an explored wreck or outpost)', earn: 'Earn it (a finished sidequest, at its Settlement, instead of its reward)', given: 'Be given it (at a friend’s Settlement)' };
  const first = !anyHideout(v), story3 = first && ((b.level || 0) >= 3 || Number(b.due) === 3), done = hideoutSources(b), fresh = srcs.filter(x => !done.includes(x));
  const handNote = hand ? ` <small class="warn">${hand} “Supply” added by hand on the cargo list ${hand === 1 ? 'doesn’t' : 'don’t'} count: only one from a source does (or the hand tool “A supply by story”, with its why).</small>` : '';
  const buildBox = (label2, pickTable) => box(`<p class="ap-rollbar">${why ? `<span class="hint">Build it on an explored hex: ${esc(why)}</span>` : btn({ k: 'build', roll: true }, label2, 'small primary')}</p>${why || !pickTable ? '' : choose(pickTable, 'Choose instead', { k: 'build' })}`);
  if (story3) return `<div class="ap-bnhaul"><p><b>${esc(HL())}:</b> level 3 was reached by story, so the hideout needs no supplies: build it where the ship is.${resultOf(v, 3) && !dueLevel(v) ? ' It keeps your level 3 result.' : ''}</p>${o.play ? buildBox(`Build the hideout on hex ${v.d.at}${resultOf(v, 3) && !dueLevel(v) ? '' : ' and roll it'}`, resultOf(v, 3) && !dueLevel(v) ? null : LEVEL(3)?.table) : ''}</div>`;
  if (first) return `<div class="ap-bnhaul"><p><b>${esc(HL())}:</b> ${srcs.length} of ${haulNeed(v)} supplies in the Cargo Hold, each from a different source${srcs.length ? ` (${esc(srcs.map(srcWord).join(', '))})` : ''}. ${house('banner-haul-hex')} ${house('banner-haul-earn')}${handNote}</p>
    ${o.play && srcs.length < haulNeed(v) ? box(`<p class="ap-rollbar">${payWho(v, who)}${rows.filter(r => !srcs.includes(r.source)).map(r => btn({ k: 'haul', src: r.source }, label[r.source] || r.source)).join('')}</p>`) : ''}
    ${o.play && srcs.length >= haulNeed(v) ? buildBox(`Build the hideout on hex ${v.d.at} and roll it`, LEVEL(3)?.table) : ''}</div>`;
  // a new system (the Next Haul): one supply from a source no hideout was built from yet; or, with a hideout here, stored supplies
  const next = !hideout(v);
  return `<div class="ap-bnhaul"><p><b>${next ? `The Next Haul (a new system)` : 'Stored supplies'}:</b> ${have} in the Cargo Hold${srcs.length ? ` (${esc(srcs.map(srcWord).join(', '))})` : ''}. ${next ? `A hideout here needs ${haulNeed(v)} from a source you haven’t built a hideout from (used: ${esc(done.map(srcWord).join(', ') || 'none')}).` : 'They keep, never expiring, and pay for a new system’s hideout, takeovers and defence (owner’s ruling 2026-12-24).'} ${house('banner-stored-supplies')}${handNote}</p>
    ${o.play ? box(`<p class="ap-rollbar">${payWho(v, who)}${rows.map(r => btn({ k: 'haul', src: r.source }, label[r.source] || r.source)).join('')}</p>`) : ''}
    ${o.play && next && fresh.length ? buildBox(`Build this system’s hideout on hex ${v.d.at} (1 supply, ${srcWord(fresh[0])})`, null) : ''}</div>`;
}
function reckoningHtml(v, who) {
  const b = bn(v), answered = (b.results || []).filter(r => r.answer);
  return `<div class="ap-bnreck"><p><b>${esc(RK())}.</b> ${esc(plain(get('rules', 'banner-reckoning')?.text || '').slice(0, 260))}</p>${answered.length ? box(`<p class="ap-add"><select data-bnf="from" aria-label="Which answer">${opts(answered.map(r => [r.level, `Level ${r.level}: ${r.answer.slice(0, 50)}`]))}</select><button type="button" class="btn small" data-oracle="ask">Ask the Oracle</button></p>
    <p class="ap-add">${whoSel(who)}${statSel()}${btn({ k: 'reckroll' }, 'A Challenge Roll')}${b.reckonRoll ? ` <small>${b.reckonRoll.ok ? 'success' : 'failure'}</small>` : ''}<label class="tick"><input type="checkbox" data-bnf="fought"> We fought</label></p>
    <p class="ap-add">${textIn('text', 'What it changed', true)}${btn({ k: 'reckoning' }, 'It is played', 'small primary')}</p>`) : '<p class="hint">Answer a question from an earlier level first.</p>'}</div>`;
}
function councilHtml(v, who) {
  const list = treatyAllies(v), b = bn(v);
  return `<div class="ap-bncouncil"><p><b>The council of allies.</b> Two or more allies are held by treaty: settle their clashing promises face to face, with a Challenge Roll for each clash. ${house('banner-corsair-isf-clash')}</p><ul>${list.map(f => `<li>${esc(fname(f))}: ${esc(B()?.alliances?.benefits?.[f]?.promise || '')}</li>`).join('')}</ul>
    ${box(`<p class="ap-add">${textIn('clash', 'The clash')}${whoSel(who)}${statSel()}${btn({ k: 'council' }, 'Roll for it')}${(b.council?.rolls || []).length ? btn({ k: 'councildone' }, 'The council is over', 'small primary') : ''}</p>`)}${(b.council?.rolls || []).map(r => `<small>${esc(r.clash || 'A clash')}: ${r.ok ? 'settled' : 'not settled'}</small>`).join(' · ')}</div>`;
}
function greatWorkHtml(v, play) {
  const r = resultRow(v, 9), g = bn(v).greatWork || { paid: 0 }; if (!r) return '';
  return `<div class="ap-bngw"><p><b>${esc(GW())}: ${esc(plain(r.name))}</b> ${g.paid >= 3 ? 'stands.' : `${g.paid} of 3 payments of 5 supplies.`} ${house('banner-great-work-pay')}</p>
    ${play && g.paid < 3 ? box(`<p class="ap-rollbar">${payFrom(v)}${btn({ k: 'gw' }, 'Pay 5 supplies this cycle')}</p>`) : ''}
    ${play && greatWorkOn(v) && r.hook?.where === 'chosen' ? box(`<p class="ap-add"><select data-bnf="loc" aria-label="Which location">${opts(ownList(v).map(l => [l.id, l.name]), ownList(v).find(l => l.shield)?.id)}</select>${btn({ k: 'shield' }, `${rname(r)} covers it`)}</p>`) : ''}
    ${play && greatWorkOn(v) && r.hook?.favorPick ? box(`<p class="ap-add"><select data-bnf="f" aria-label="Which faction">${opts(FACTIONS.map(f => [f, fname(f)]))}</select>${btn({ k: 'voice' }, `+1 Favor (${rname(r)})`)}</p>`) : ''}</div>`;
}
function locationsHtml(v, runs, o, who) {
  const b = bn(v), sup = supplies(v), here = ownHere(v), other = ownList(v).filter(l => (l.s || 0) !== (v.d.s || 0));
  const row = l => { const i = numOf(v, l.id), m = made(v, l), k = sup.kept[l.id] || 0, sg = b.siege?.loc === l.id, tr = b.trouble?.loc === l.id;
    return `<li><b>#${i}</b> ${esc(l.name)} <small>${esc(kindName(l.kind))}, hex ${l.h}${l.homeworld ? ', homeworld' : ''}${l.shield ? ', the Shield' : ''}</small>
      <span class="ap-bnsup" title="Made this cycle / kept here as defense">${m} made · <b>${k}</b> kept</span>${sg ? ' <b class="warn">under siege</b>' : ''}${tr ? ' <b class="warn">trouble at home</b>' : ''}${l.overrun ? ' <b class="warn">overrun</b>' : ''}${(l.c ?? -1) >= cycOf(v) ? ' <small>new: no supplies this cycle</small>' : ''}
      ${l.kind !== 'hideout' && !sg && k + defenseOf(v, l, 'raid') === 0 ? ' <small class="ap-bnexposed">0 kept: exposed</small>' : ''}
      ${o.play && sg && !lockWhy(v) ? box(`<span class="ap-add">${b.siege.start === cycOf(v) ? '<span class="hint">Supplies can be sent to it from next cycle.</span>' : `${payFrom(v, true)}${btn({ k: 'siege', do: 'send' }, `Send ${b.siege.need} to break the siege`)}`}</span>`, 'inline')
        : o.play && k > 0 && here.length > 1 && !lockWhy(v) ? box(`<span class="ap-add"><select data-bnf="to" aria-label="Send one supply to">${opts(here.filter(x => x.id !== l.id).map(x => [x.id, `#${numOf(v, x.id)} ${x.name}${b.siege?.loc === x.id ? ` (under siege: sends all ${b.siege.need} at once)` : ''}`]))}</select>${btn({ k: 'send', from: l.id }, 'Send 1')}</span>`, 'inline') : ''}</li>`; };
  const stored = cargoSupplies(v.d.ship), hand = handSupplies(v.d.ship);
  return `<details class="ap-bnlocs" open><summary><h3>Locations <small>${ownList(v).length}</small> · supplies this cycle <small>${supplyTotal(sup)}</small></h3></summary>
    ${here.length ? `<ol class="ap-bnlist">${here.map(row).join('')}</ol>` : '<p class="hint">No location in this system yet.</p>'}
    ${lockWhy(v) ? `<p class="hint">${esc(lockWhy(v))}</p>` : ''}
    ${sup.x > 0 ? `<p>Spare supplies (a mission’s reward): <b>${sup.x}</b> ${o.play && here.length && !lockWhy(v) ? box(`<span class="ap-add"><select data-bnf="to" aria-label="Send to">${opts(here.map(x => [x.id, `#${numOf(v, x.id)} ${x.name}`]))}</select>${btn({ k: 'send', from: 'x' }, 'Send 1')}</span>`, 'inline') : ''}</p>` : ''}
    ${stored || hand ? `<p>Stored in the Cargo Hold: <b>${stored}</b> <small>(they keep from cycle to cycle, for a new system’s hideout, takeovers and defence: owner’s ruling 2026-12-24)</small>${hand ? ` <small class="warn">${hand} added by hand on the cargo list ${hand === 1 ? 'doesn’t' : 'don’t'} count (use the hand tool “A supply by story”, with its why)</small>` : ''}
      ${o.play && stored && here.filter(x => x.kind !== 'hideout').length && !lockWhy(v) ? box(`<span class="ap-add"><select data-bnf="to" aria-label="Send a stored supply to">${opts(here.filter(x => x.kind !== 'hideout').map(x => [x.id, `#${numOf(v, x.id)} ${x.name}${b.siege?.loc === x.id ? ` (under siege: sends all ${b.siege.need} at once)` : ''}`]))}</select>${btn({ k: 'send', from: 'cargo' }, 'Send 1 from the Cargo Hold')}</span>`, 'inline') : ''}</p>` : ''}
    ${hideout(v) && o.play ? `<details class="ap-bnstore"><summary>Gather stored supplies <small>(the First Haul’s five sources)</small></summary>${haulHtml(v, runs, o, who)}</details>` : ''}
    ${(sup.spent || []).length ? `<p class="hint">Spent this cycle: ${esc(sup.spent.map(x => `${x.n} for ${x.what}`).join('; '))}.</p>` : ''}
    ${other.length ? `<p class="hint">Quiet in other systems (they still count for your levels): ${esc(other.map(l => l.name).join(', '))}.</p>` : ''}
    ${b.lost?.length ? `<p class="hint">Fallen: ${esc(b.lost.map(l => `${l.name} (to the ${fname(l.by)})`).join(', '))}.</p>` : ''}
    <p class="hint">Unused supplies of the cycle are gone at its end (stored ones in the Cargo Hold keep). A location taken this cycle is safe from the rival roll until the next. Takeovers are on each hex’s panel: their supplies come from the place you pick, which keeps fewer as defense against this cycle’s rival roll. Your hideout is never a rival’s target. ${house('banner-supply-draw')} ${house('banner-raid-targets')}</p>
    ${hideout(v)?.overrun && o.play ? box(`<p class="ap-rollbar"><b class="warn">Your hideout is overrun.</b> ${(v.d.at || 0) !== hideout(v).h ? `<span class="hint">Go to hex ${hideout(v).h} and beat their Troops.</span>` : won(v, `bn:retake:${hideout(v).id}`) ? btn({ k: 'retake' }, 'Retake it', 'small primary') : v.d.fight?.on ? '' : btn({ k: 'retake', do: 'fight' }, 'Fight their Troops there')}</p>`) : ''}</details>`;
}
function alliancesHtml(v, runs, o, who) {
  const b = bn(v), en = enemies(v);
  const line = f => { const fav = crewFavor(v, f), al = allyOf(v, f), bt = (b.betrayed || []).includes(f), gn = gone(v, f), fd = foundF(v, f);
    const st = al === 'pact' ? 'pact brother (a pact never ends)' : al === 'treaty' ? `treaty${b.promises?.[f] ? ', promise broken once' : ''}` : gn ? `gone${bt ? ' (betrayed)' : ''}` : bt ? `betrayed${en.includes(f) ? ', enemy' : ''}` : en.includes(f) ? `enemy${fd ? '' : ', not found yet'}` : fd ? '' : 'not found yet';
    const btns = !o.play ? '' : [
      !questWhy(v, f, 'treaty') ? btn({ k: 'quest', do: 'start', f, kind: 'treaty' }, 'Treaty quest') : '',
      !questWhy(v, f, 'sworn') ? btn({ k: 'quest', do: 'start', f, kind: 'sworn' }, 'Sworn pact quest') : '',
      al === 'treaty' ? btn({ k: 'promise', f, two: 'Really break it?' }, 'Break the promise') + btn({ k: 'endtreaty', f }, 'End it openly (at their Settlement)') : '',
      fav >= (B()?.aid?.favorFrom ?? 0) && fav <= (B()?.aid?.favorTo ?? 4) && al !== 'pact' && !bt && !actWhy(v, true) && holdings(v, f).some(x => !x.claimed && !x.fallen) ? (supplyTotal(supplies(v)) >= (Number(B()?.aid?.cost) || 3) ? payFrom(v) + btn({ k: 'aid', f }, `Send aid (${B()?.aid?.cost || 3} supplies, +1)`) : btn({ k: 'aid', f }, `Send aid (${B()?.aid?.cost || 3} supplies, +1)`, 'small ap-bnnotyet', `title="${esc(`Aid takes ${Number(B()?.aid?.cost) || 3} of this cycle’s supplies; the faction has ${supplyTotal(supplies(v))} (stored ones don’t pay for aid).`)}"`)) : '',
      al === 'treaty' && !bt ? btn({ k: 'betray', f, two: 'Really? Never again an alliance', why: 'a choice' }, 'Betray them', 'small danger') : '',
      fav >= 10 && !actWhy(v) && !outpostWhy(v, f) ? payFrom(v, true) + btn({ k: 'outpost', f }, `An outpost here, in their space (${Number(kindRow('outpost').take) || 1} supply)`, 'small', `title="${esc('No unclaimed moon found here: the empty hex of their space the ship is in becomes yours (owner’s ruling 2026-12-24).')}"`)
        : fav >= 10 && /^Fly to the empty hex/.test(outpostWhy(v, f)) ? `<small class="hint">${esc(outpostWhy(v, f))}</small>` : '',
      runs && !al && !gn && mapAll(v) && !holdings(v, f).length ? btn({ k: 'arrive', f }, 'The last to arrive') : '',
    ].filter(Boolean).join('');
    return `<li><b>${esc(fname(f))}</b> <span class="ap-bnfav ${fav < 0 ? 'neg' : ''}">Favor ${fav}</span> ${st ? `<small>${esc(st)}</small>` : ''} ${btns ? box(`<span class="ap-rollbar">${btns}</span>`, 'inline') : ''}</li>`; };
  return `<details class="ap-bnallies"><summary><h3>Treaties, pacts and enemies <small>${allies(v).length} all${allies(v).length === 1 ? 'y' : 'ies'} · ${en.length} enem${en.length === 1 ? 'y' : 'ies'}</small></h3></summary><ul class="ap-bnlist">${FACTIONS.map(line).join('')}</ul>
    <p class="hint">The crew’s Favor is the lowest of the Spacefarers aboard. Enemies: every faction at −1 or lower, met or not. ${b.outposts?.[v.d.s || 0] !== undefined ? `This system’s outpost: hex ${b.outposts[v.d.s || 0]}. ` : ''}${house('banner-crew-favor')} ${house('banner-no-moon-outpost')} Wins: ${esc(Object.entries(b.wins || {}).map(([f, n]) => `${fname(f)} ${n}`).join(', ') || 'none')}${(b.wars || []).length ? `; wars won: ${esc(b.wars.map(fname).join(', '))}` : ''}. ${house('banner-war-wins')}</p>
    ${allyOf(v, 'warg') === 'treaty' && o.play ? box(`<p class="ap-add"><b>Refugees arrive?</b> ${whoSel(who)}<input data-bnf="scraps" type="number" min="0" max="500" value="0" aria-label="Scraps it costs">${btn({ k: 'refugees', do: 'take' }, 'Take them in')}${btn({ k: 'refugees', do: 'away', two: 'Really? It breaks the promise' }, 'Turn them away')} ${house('banner-refugees')}</p>`) : ''}</details>`;
}
function missionHtml(v, runs, o, who) {
  const b = bn(v), work = workOf(v), m = b.missions?.open, M = B()?.missions || {}; if (!work) return '';
  if (!m) return `<section class="ap-bnmission"><h3>Missions of your Work <small>${b.missions?.done || 0} done${b.since ? `, ${Math.max(0, (b.missions?.done || 0) - (Number(b.since.missions) || 0))} since the full death` : ''}</small></h3>${o.play ? b.missions?.dropC === cycOf(v) ? '<p class="hint">A mission was given up this cycle: take the next one next cycle (house default).</p>' : box(`<p class="ap-rollbar">${btn({ k: 'mission', do: 'take' }, 'Take a mission', 'small primary')}</p>`) : ''}</section>`;
  const wt = M.byWork?.[work], g = rowOf(wt, m.g), p = rowOf(M.shared, m.p), r = rowOf(M.shared, m.r), there = (v.d.at || 0) === m.to;
  return `<section class="ap-bnmission"><h3>Mission: ${esc(plain(g?.cells?.[0] || ''))}</h3>
    <p><b>Complication first:</b> ${esc(plain(g?.cells?.[1] || ''))}</p><p><b>Place:</b> ${esc(plain(p?.cells?.[0] || ''))}${m.to ? ` → hex ${m.to}${m.how ? ` <small>(${esc(m.how)})</small>` : ''}${there ? ' <b>(the ship is here)</b>' : ''}` : ''} · <b>Reward:</b> ${esc(plain(r?.cells?.[1] || ''))} and ${M.exp || 3} EXP</p>
    ${o.play ? there || !m.to ? `<div class="ap-bnrow">${K.rowPlayHtml(v, `bnm:${m.c}:${m.g}`, `t|${wt}|${m.g}`, { who, play: o.play, fk: `bn:m:${m.c}:${m.g}` })}</div>` : `<p class="hint">The complication comes first, at the place: go to hex ${m.to}, then deal with it.</p>` : ''}
    ${(() => { const cx = complication(v, m); if (cx.ok || !o.play) return cx.ok ? `<p class="hint">The complication is dealt with${m.note ? `: ${esc(m.note)}` : ''}.</p>` : '';
      if (cx.note) return there || !m.to ? box(`<p class="ap-add">${textIn('text', 'How the crew deals with it (it asks you to choose or write)', true)}${btn({ k: 'mission', do: 'cnote' }, 'Dealt with')}</p>`) : ''; if (!cx.serum && !cx.shard && !cx.social) return '';
      return there || !m.to ? box(`<p class="ap-rollbar"><span class="hint">Or deal with it as it says:</span>${cx.serum ? payWho(v, who) : whoSel(who)}${cx.serum ? btn({ k: 'mission', do: 'cpay' }, `Pay ${cx.serum} Serum`) : ''}${cx.shard ? btn({ k: 'mission', do: 'cshard' }, 'Spend a Data Shard') : ''}${cx.social ? `${statSel()}${btn({ k: 'mission', do: 'csocial' }, 'A Social Roll')}` : ''}</p>`) : ''; })()}
    ${o.play ? box(`<p class="ap-rollbar">${whoSel(who)}${r?.orPickAbove ? `<select data-bnf="pick" aria-label="Or choose a reward"><option value="">${esc(plain(r.cells?.[1] || ''))}</option>${(T(M.shared)?.rows || []).slice(0, -1).map((x, i) => `<option value="${i}">${esc(plain(x.cells?.[1] || ''))}</option>`).join('')}</select>` : ''}${!(there || !m.to) ? `<span class="hint">Go to hex ${m.to} to finish it.</span>` : !complication(v, m).ok ? '<span class="hint">Mission done comes once the complication is dealt with.</span>' : b.missions?.lastC === cycOf(v) ? '<span class="hint">A mission was finished this cycle: finish this one next cycle.</span>' : btn({ k: 'mission', do: 'done' }, 'Mission done: take the reward', 'small primary')}${btn({ k: 'mission', do: 'drop', two: 'Really give it up?' }, 'Give it up')}</p>`) : ''}
    <p class="hint">If you lose a fight, come back and try again. A failed roll costs what it says, and the mission goes on. ${house('banner-mission-reward')}</p></section>`;
}
function questHtml(v, runs, o, who) {
  const b = bn(v), qs = b.quest, out = [];
  for (const f of b.founderDue || []) if (!qs && o.play) out.push(`<p>An old friend: the ${esc(fname(f))} are pact brothers. ${btn({ k: 'quest', do: 'start', f, kind: 'founder' }, 'Play their founder’s pact')}</p>`);
  if (qs) { const q = questOf(qs.id), left = q.timer ? q.timer - (cycOf(v) - qs.c) : null, lasts = Number(q.cycles) || 0, gone2 = cycOf(v) - qs.c, stats = questStats(q), fights = questFights(q);
    out.push(`<h3>${esc(q.name)} <small>${esc(fname(qs.f))}, ${qs.kind === 'treaty' ? 'treaty' : qs.kind === 'sworn' ? 'sworn pact' : 'founder’s pact'} quest${left !== null ? `, ${left > 0 ? `${left} cycle${left === 1 ? '' : 's'} left to finish it` : '<b class="warn">time is up</b>'}` : ''}${lasts ? `, it lasts ${lasts} cycle${lasts === 1 ? '' : 's'}: ${gone2 >= lasts ? 'they are over' : `${lasts - gone2} to go`}` : ''}</small></h3>
      <div class="ap-bnqtext">${md(get('rules', q.rule)?.text || '')}</div>
      ${o.play ? box(`<p class="ap-rollbar">${whoSel(who)}${stats.map((st, i) => btn({ k: 'quest', do: 'roll', i }, `Roll ${STATS[st]}`)).join('')}${q.cheat ? `<label class="tick"><input type="checkbox" data-bnf="cheat"> Cheat (+${q.cheat.plus})</label>` : ''}${q.each?.d6 ? btn({ k: 'quest', do: 'd6' }, 'Roll the d6') : ''}${fights.map((x, i) => (won(v, qKey(qs, i)) ? `<small>${esc(x.label)}: won</small>` : v.d.fight?.on ? '' : btn({ k: 'quest', do: 'fight', i }, `${x.label}: fight`))).join('')}</p>`) : ''}
      ${o.play && q.supplies?.each ? box(`<p class="ap-rollbar"><span class="hint">Supplies brought: ${(qs.bb || []).length} of ${lasts || 1} cycles${(qs.bb || []).includes(cycOf(v)) ? ' (this cycle’s are in)' : ''}.</span>${(qs.bb || []).includes(cycOf(v)) ? '' : `${payFrom(v)}${btn({ k: 'quest', do: 'bb' }, `Bring ${q.supplies.each} supplies`)}${q.short?.scraps ? `${whoSel(who)}${btn({ k: 'quest', do: 'bb', scraps: true }, `Or pay ${q.short.scraps} Scraps`)}` : ''}`}</p>`) : ''}
      ${q.hexes?.explored ? `<p class="hint">Explored hexes visited: ${(qs.seen || []).length} of ${q.hexes.explored}.</p>` : ''}
      ${(qs.rolls || []).length || (qs.d6 || []).length ? `<p class="hint">${[...(qs.rolls || []).map(r => `${STATS[stats[r.i]] || 'Roll'}: ${r.ok ? 'success' : 'failure'}${r.caught ? ' (caught)' : ''}`), ...(qs.d6 || []).map(r => `cycle ${r.c} d6 ${r.n}${r.hit ? ' (an attack)' : ''}`)].map(esc).join(' · ')}</p>` : ''}
      ${o.play ? box(`<p class="ap-add">${textIn('text', 'For the journal: what happened, the answers it asks', true)}${btn({ k: 'quest', do: 'note', prompt: [].concat(q.journal || []).join(' / ') }, 'Write it')}</p>${[].concat(q.journal || []).length ? `<p class="hint">It asks: ${esc([].concat(q.journal).join(' · '))}</p>` : ''}`) : ''}
      ${o.play ? box(`<p class="ap-rollbar"><span class="hint">How it ends:</span>${whoSel(who)}${(q.outcomes || []).map((x, i) => { const w = outWhy(v, qs, q, i); return btn({ k: 'quest', do: 'out', i, ...(x.result === 'betrayal' ? { two: `Really? ${x.label} is a betrayal` } : {}) }, x.label, x.result === 'betrayal' ? 'small danger' : w ? 'small ap-bnnotyet' : 'small', w ? `title="${esc(w)}"` : ''); }).join('')}${btn({ k: 'quest', do: 'drop' }, 'Put it aside')}</p>`) : ''}`); }
  const carry = qs && [].concat(questOf(qs.id)?.carry || []).find(g => get('gear', g)), here = hexAt(v, v.d.s || 0, v.d.at || 0);
  if (carry && o.play && (o.atSettlement ?? kindAt(here) === 'settlement')) { out.push(box(`<p class="ap-rollbar"><span class="hint">Delivered: ${(qs.delivered || []).length} of ${[].concat(questOf(qs.id).carry).length}, each at a different Settlement.</span>${whoSel(who)}${btn({ k: 'quest', do: 'deliver' }, `Deliver a ${get('gear', carry).name} here`)}</p>`)); const sl = b.seller, k0 = `${v.d.s || 0}:${v.d.at || 0}`, ok = sl?.ok && sl.c === cycOf(v) && sl.at === k0;
    out.push(box(`<p class="ap-rollbar"><span class="hint">${esc(get('gear', carry).name)}: found while exploring, or bought under the counter here. ${house('banner-contraband-seller')}</span>${ok ? payWho(v, who) : whoSel(who)}${ok ? btn({ k: 'buyc' }, `Buy one (${contrabandPrice(get('gear', carry)) ? costText(contrabandPrice(get('gear', carry))) : 'no price in your books'})`, 'small primary') : sl?.c === cycOf(v) && sl.at === k0 ? '<span class="hint">Nobody here sells to you this cycle.</span>' : `${statSel()}${btn({ k: 'seller', g: carry }, 'Look for a seller (a Social Roll)')}`}</p>`)); }
  const p = b.pending, pq = p && questOf(p.id);
  if (pq) { const by = p.at + (Number(p.within) || 0), left = by - cycOf(v) + 1;
    out.push(`<h3>${esc(pq.name)} <small>${esc(fname(p.f))}, sworn pact: ${left > 0 ? `${left} cycle${left === 1 ? '' : 's'} left (to the end of cycle ${by})` : '<b class="warn">time is up</b>'}</small></h3>${o.play && left > 0 ? box(`<p class="ap-add">${p.paid || 0} of ${p.supplies} supplies brought. <input data-bnf="n" type="number" min="1" max="10" value="1" aria-label="How many">${payFrom(v)}${btn({ k: 'quest', do: 'pendpay' }, 'Bring supplies')}</p>`) : ''}`); }
  for (const a of b.aside || []) { const aq = questOf(a.id); if (aq && !qs) out.push(`<p class="hint">Put aside: ${esc(aq.name)} (the ${esc(fname(a.f))}). Starting a ${a.kind === 'treaty' ? 'treaty' : 'pact'} quest of theirs takes it up again.</p>`); }
  return out.length ? `<section class="ap-bnquest">${out.join('')}</section>` : '';
}
/** At a Settlement that trades with you: look for a contraband seller (owner's ruling 2026-12-24: any Settlement, a Social Roll); where
 *  your results or treaties let you, sell contraband. */
/** The hand tools, folded away (owner's ruling 2026-12-24). In a GM voyage only the game master's page shows them. */
function storyHtml(v, runs, o) {
  if (!o.play || (v.d.mode === 'gm' && !runs)) return v.d.mode === 'gm' && o.play ? '<p class="hint">By story: when the story goes outside the rules (a siege talked away, a faction charmed), ask the game master: the hand tools are theirs.</p>' : '';
  const b = bn(v), own = ownList(v), fsel = (name = 'f') => `<select data-bnf="${name}" aria-label="Faction">${opts(FACTIONS.map(f => [f, fname(f)]))}</select>`, lsel = `<select data-bnf="loc" aria-label="Location">${opts(own.map(l => [l.id, `#${numOf(v, l.id)} ${l.name}`]))}</select>`;
  const why = textIn('why', 'Why (the story reason, needed)'), row = (inner, tool, label, extra = {}) => box(`<p class="ap-add">${inner}${why}${btn({ k: 'story', do: tool, ...extra }, label)}</p>`);
  const r = b.roll?.c === cycOf(v) && b.roll.kind === 'rival' && !b.roll.done;
  return `<details class="ap-bnstory"><summary><h3>By story (hand tools)</h3></summary><p class="hint">When the table decides the story went outside the rules, settle it by hand. Each tool needs its why and goes into the journal with who used it; the normal buttons keep their checks. ${house('banner-hand-tools')}</p>
    ${LEVEL(nextLevel(v)) && !dueLevel(v) ? row('', 'level', `Reach level ${nextLevel(v)} by story`) : ''}
    ${row(`${fsel()}<input data-bnf="by" type="number" min="-10" max="10" value="1" aria-label="Change by"><input data-bnf="to" type="number" min="-10" max="10" placeholder="or set to" aria-label="Or set to">`, 'favor', 'Change Favor')}
    ${row(`${fsel()}<select data-bnf="kind" aria-label="Which"><option value="treaty">sign a treaty</option><option value="pact">swear a pact</option><option value="end">end the alliance</option></select>`, 'ally', 'Treaty or pact')}
    ${row(`${fsel()}<label class="tick"><input type="checkbox" data-bnf="back"> back (not gone)</label>`, 'gone', 'Gone, or back')}
    ${row(`<select data-bnf="kind" aria-label="Kind">${opts([['outpost', 'an outpost'], ['moon', 'a moon'], ['planet', 'a planet'], ['settlement', 'a Settlement']])}</select><input data-bnf="h" type="number" min="1" max="36" value="${v.d.at || 1}" aria-label="Hex">${textIn('name', 'Its name (optional)')}`, 'addloc', 'Add a location')}
    ${own.length ? row(lsel, 'droploc', 'Remove a location') + row(`${lsel}<input data-bnf="n" type="number" min="0" max="30" value="1" aria-label="Supplies kept">`, 'supplies', 'Set its supplies') : ''}
    ${workOf(v) ? row('', 'mission', 'Count a mission done') : ''}
    ${b.siege ? row('', 'endsiege', 'End this siege by story (it holds)') : ''}
    ${row('', 'skiproll', r ? 'Settle this cycle’s roll by story (nothing happens)' : 'Skip this cycle’s roll by story')}
    ${r ? row(fsel(), 'attacker', 'This one attacks') + (own.length ? row(lsel, 'target', 'They go for this one') : '') : ''}
    ${row(`${fsel()}${fsel('f2')}`, 'feud', 'Turn them on each other')}
    ${row(textIn('text', 'What happens'), 'note', 'Something else: write it down')}
    ${(b.feuds || []).length ? `<p class="hint">Feuds: ${esc(b.feuds.map(x => `${fname(x.a)} and ${fname(x.b)} (cycle ${x.c})`).join('; '))}.</p>` : ''}</details>`;
}
function contrabandHtml(v, o, who) {
  if (!o.play) return ''; const b = bn(v), here = hexAt(v, v.d.s || 0, v.d.at || 0), atS = o.atSettlement ?? kindAt(here) === 'settlement', out = [], g = 'contraband-package', gear = get('gear', g); if (!gear) return '';
  const carry = b.quest && [].concat(questOf(b.quest.id)?.carry || []).find(x => get('gear', x));
  if (atS && !carry) { const sl = b.seller, k0 = `${v.d.s || 0}:${v.d.at || 0}`, ok = sl?.ok && sl.c === cycOf(v) && sl.at === k0, pr = contrabandPrice(gear);
    out.push(box(`<p class="ap-rollbar"><span class="hint">Under the counter: ${esc(gear.name)}. ${house('banner-contraband-seller')}</span>${ok ? payWho(v, who) : whoSel(who)}${ok ? btn({ k: 'buyc' }, `Buy one (${pr ? costText(pr) : 'no price in your books'})`, 'small primary') : sl?.c === cycOf(v) && sl.at === k0 ? '<span class="hint">Nobody here sells to you this cycle.</span>' : `${statSel()}${btn({ k: 'seller', g }, 'Look for a seller (a Social Roll)')}`}</p>`)); }
  else if (kindAt(here) === 'settlement' && !atS) out.push('<p class="hint">This Settlement won’t trade with you (Favor −1 or lower): no seller here either.</p>');
  const sw = sellWhy(v); if (sw.how && K.holds(who, g)) out.push(box(`<p class="ap-rollbar"><span class="hint">Sell contraband here (${esc(sw.how)}).</span>${whoSel(who)}${btn({ k: 'sellc', g, ...(allyOf(v, 'federation') === 'treaty' && ownAt(v, v.d.s || 0, v.d.at || 0).length ? { two: `Really? It breaks the ${fname('federation')} promise` } : {}) }, `Sell a ${gear.name}`)}</p>`));
  return out.length ? `<section class="ap-bncontra"><h3>Contraband</h3>${out.join('')}</section>` : '';
}
function stockHtml(v, o, who) {
  const s = v.d.s || 0, at = v.d.at || 0, own = ownSettlement(v, s, at); if (!own) return ''; const pk = pkOf(s, at, own.kind), list = bn(v).stock?.[pk] || [];
  return `<section class="ap-bnstock"><h3>Special stock at ${esc(own.name)}</h3><ul class="ap-bnlist">${list.map((g, i) => { if (typeof g !== 'string') { const rows = g.pick.flatMap(id => T(id)?.rows || []).filter(r => r.stock && !list.includes(r.stock));
      return `<li>${o.play ? box(`<span class="ap-add"><select data-bnf="g" aria-label="Pick an item">${opts(rows.map(r => [r.stock, `${get('gear', r.stock)?.name || r.name} (${r.price})`]))}</select>${btn({ k: 'stockpick', pk, i }, 'Pick it')}</span>`, 'inline') : 'A pick of your own'}</li>`; }
    const r = stockRow(g), al = r && allyOf(v, r.faction), gear = get('gear', g); return `<li><a href="#/ap/gear/${esc(g)}">${esc(gear?.name || g)}</a> <small>${esc(costText(stockPrice(v, g)))}${r?.also?.length ? ` + ${esc(r.also.map(a => get('gear', a)?.name || a).join(', '))}` : ''}, ${esc(fname(r?.faction))}</small> ${al ? (o.play ? box(`<span class="ap-add">${whoSel(who)}${btn({ k: 'stock', g }, 'Buy')}</span>`, 'inline') : '') : '<small class="hint">in the back room until they are your allies</small>'}</li>`; }).join('')}</ul>
    <p class="hint">Your Settlements also sell the ordinary goods of any Settlement: open the Market. ${house('banner-stock-currency')}</p></section>`;
}
/** On a hex's panel: what the faction can take or buy here, and a takeover under way. */
export function hexHtml(v, s, n, entry, o = {}) {
  note(v, o.sheets); if (!founded(v) || !n) return ''; if (entry?.hidden && !ownAt(v, s, n).length && !(bn(v).takeover?.s === s && bn(v).takeover?.h === n)) return ''; const b = bn(v), play = o.runs || (o.sheets || []).some(K.alive), who = (o.sheets || []).filter(K.alive).length ? o.sheets.filter(K.alive) : o.runs ? K.crewCopies(v) : [], at = v.d.at || 0, there = at === n && (v.d.s || 0) === s;
  const out = [], mine = ownAt(v, s, n), t = b.takeover && b.takeover.s === s && b.takeover.h === n ? b.takeover : null;
  if (mine.length) out.push(`<p><b>Yours:</b> ${mine.map(l => `#${numOf(v, l.id) || '–'} ${esc(l.name)}`).join(', ')}</p>`);
  const lt = b.lastTake && b.lastTake.s === s && b.lastTake.h === n && b.lastTake.c === cycOf(v) ? b.lastTake : null, tq = takeQuestion();
  if (lt) out.push(`<p class="hint">${esc(lt.name)}: ${esc(lt.text)}</p>`);
  if ((lt || t) && tq && play) out.push(box(`<p class="ap-add"><i>${esc(tq)}</i> ${textIn('text', 'Your answer')}${btn({ k: 'note', topic: `${(t || lt).name}: ${tq}` }, 'For the journal')}</p>`));
  if (t) out.push(takeoverHtml(v, t, there, play, who));
  else if (anyHideout(v)) { const list = placesAt(v, s, n, entry).filter(p => p.why !== 'yours'), why = actWhy(v), whyBuy = actWhy(v, true);
    for (const p of list) { const al = p.owner ? allyOf(v, p.owner) : '';
      out.push(`<p class="ap-add" data-bnbox><b>${esc(p.name)}</b> <small>${p.owner ? `the ${esc(fname(p.owner))}’s${al ? ` (${al})` : ''}` : 'unclaimed'}</small> ${p.why ? `<small class="hint">${esc(p.why)}</small>` : !there ? '<small class="hint">be in the hex to take it</small>' : !play ? '' : why && whyBuy ? `<small class="hint">${esc(why)}</small>` : [payFrom(v, true),
        al !== 'pact' ? btn({ k: 'take', kind: p.kind, sat: p.sat, ...(al === 'treaty' ? { two: 'Really? Force on a treaty ally is a betrayal' } : {}) }, `Take it (${p.cost} suppl${p.cost === 1 ? 'y' : 'ies'}${p.owner ? ', then fight' : ''})`, 'small', why ? `title="${esc(why)}"` : '') : '',
        al ? btn({ k: 'buy', kind: p.kind, sat: p.sat }, `Buy it (${p.buy} supplies)`, 'small', whyBuy ? `title="${esc(whyBuy)}"` : '') : ''].join('')}</p>`); }
    if (list.length && !there) out.push(''); }
  if (!out.filter(Boolean).length) return '';
  return `<div class="ap-bnhex" style="--bn:${colourOf(v)}"><h3><span class="ap-bnchip" aria-hidden="true"></span>${esc(b.name)}</h3>${out.join('')}${house('banner-claimed')}${placesAt(v, s, n, entry).some(p => p.kind === 'moon') ? house('banner-moons-with-hex') : ''}</div>`;
}
/** The takeover's question, as the book's "Is it defended?" table asks it (read from the pack). */
const takeQuestion = () => (/Your question:\s*([^?]*\?)/i.exec(plain(T(defTable('planet'))?.note || T(defTable('moon'))?.note || '')) || [])[1] || '';
function takeoverHtml(v, t, there, play, who) {
  const b = bn(v), def = b.defended?.[t.pk], drow = def ? rowOf(defTable(t.kind), def.at) : null, fk = p => `bn:tk:${t.id}:${p}`, left = (t.need || []).filter(p => !won(v, fk(p)));
  const bits = [`<p><b>Taking ${esc(t.name)}</b>${t.f ? ` from the ${esc(fname(t.f))}` : ''}.</p>`];
  if (drow) bits.push(`<p class="hint">Is it defended? ${esc(plain(drow.name || drow.text || ''))}${def.f ? ` (the ${esc(fname(def.f))})` : ''}</p>`);
  if (t.stage === 'fight' && t.f) bits.push(`<p class="hint">Taken by force, it costs ${Number(B()?.takeover?.favorLoss) || 1} Favor with the ${esc(fname(t.f))} (when it’s taken).</p>`);
  if (!there) bits.push(`<p class="hint">Be at hex ${t.h} to go on.</p>`);
  else if (play) bits.push(box(`<p class="ap-rollbar">${t.stage === 'defenders' && drow?.pay ? payWho(v, who) : whoSel(who)}${t.stage === 'defended' ? btn({ k: 'tk', do: 'roll' }, 'Is it defended? Roll', 'small primary') : ''}
    ${t.stage === 'allybuy' ? btn({ k: 'tk', do: 'allybuy' }, `Buy it from the ${fname(t.f)} (${drow?.allyBuy || 3} more supplies)`, 'small primary') : ''}
    ${t.stage === 'defenders' && drow?.social && !t.social ? `${statSel()}${btn({ k: 'tk', do: 'social' }, 'One Social Roll')}${house('banner-social-stat')}` : ''}
    ${t.stage === 'defenders' && drow?.pay ? btn({ k: 'tk', do: 'pay' }, `Pay ${costText(drow.pay)}`) : ''}
    ${['fight', 'defenders'].includes(t.stage) && left.length && !v.d.fight?.on ? btn({ k: 'tk', do: 'fight' }, left[0] === 'ship' ? 'The Starship Fight' : left[0] === 'troops' ? 'Their Troops' : 'Fight the defenders', 'small primary') : ''}
    ${['fight', 'defenders'].includes(t.stage) && !left.length ? btn({ k: 'tk', do: 'claim' }, 'Claim it', 'small primary') : ''}
    ${btn({ k: 'tk', do: 'giveup', two: 'Really? The supplies are spent' }, 'Back off')}</p>`));
  if (v.d.fight && !v.d.fight.on && String(v.d.fight.key || '').startsWith(`bn:tk:${t.id}:`) && left.length) bits.push('<p class="hint">The last fight for it wasn’t won: fight again, or back off.</p>');
  return `<div class="ap-bntake">${bits.join('')}</div>`;
}
/** The end of the cycle: the three steps (before the Anomaly Roll). */
export function endOfCycleHtml(v, runs = false, o = {}) {
  note(v, o.sheets); if (!founded(v) || !anyHideout(v)) return ''; const b = bn(v), c = cycOf(v), play = runs || (o.sheets || []).some(K.alive), gm = v.d.mode === 'gm', mayRoll = runs || (!gm && play), who = (o.sheets || []).filter(K.alive).length ? o.sheets.filter(K.alive) : runs ? K.crewCopies(v) : [];
  const sup = supplies(v), r = b.roll?.c === c ? b.roll : null, why = skipWhy(v), steps = [];
  const open = raidable(v).filter(l => b.siege?.loc !== l.id && (sup.kept[l.id] || 0) + defenseOf(v, l, 'raid') === 0);
  steps.push(`<li><b>Allocate</b> your supplies: <b>${supplyTotal(sup)}</b> this cycle${ownHere(v).some(l => sup.kept[l.id]) ? ` (${ownHere(v).filter(l => sup.kept[l.id]).map(l => `#${numOf(v, l.id)} ${sup.kept[l.id]}`).join(', ')})` : ''}. Whatever isn’t sent stays as defense; the rest is gone when the cycle ends. Do this, and any takeover, before the roll: then they are locked. <a href="#ap-bnlocs" class="hint">Locations</a>${open.length ? ` <span class="ap-bnexposed">Left exposed (0 kept): ${esc(open.map(l => `#${numOf(v, l.id)} ${l.name}`).join(', '))}.</span>` : ''}</li>`);
  steps.push(`<li><b>Take over</b> what you paid for: ${b.takeover && b.takeover.c === c ? `${esc(b.takeover.name)} (on hex ${b.takeover.h})` : b.acted?.c === c ? `${esc(b.acted.what)} (done)` : 'nothing this cycle'}.</li>`);
  let s3 = '';
  if (b.siege) { const l = ownList(v).find(x => x.id === b.siege.loc), g = b.siege, parts = threatRow(g.threat)?.break || [], there = l && (v.d.at || 0) === l.h, fk = p => `bn:sg:${g.id}:${p}`, order = parts.flatMap(p => (p === 'challenge-or-troops' ? ['troops'] : p === 'starship-fight' ? ['ship'] : [p])), all = order.every(p => won(v, fk(p)));
    const left = g.until - c + 1, lp = lastPactCall(b), pactOk = lp === null || c - lp >= PACT_EVERY;
    s3 = `<div class="ap-bnsiege"><p><b class="warn">Siege:</b> ${l ? `#${numOf(v, g.loc)} ${esc(l.name)}` : 'a location no longer yours'} by the ${esc(fname(g.by))} (${esc(g.threat)}): ${c === g.start ? `the next ${g.until - g.start} cycles to save it` : `${Math.max(0, left)} cycle${left === 1 ? '' : 's'} left, this one included`}, to the end of cycle ${g.until}.</p>
      ${play ? box(`<p class="ap-rollbar">${c === g.start ? '<span class="hint">Supplies can be sent from next cycle (this one’s were allocated before the roll).</span>' : `${payFrom(v, true)}${btn({ k: 'siege', do: 'send' }, `Send ${g.need} supplies`)}`}${pactOk ? allies(v).filter(f => allyOf(v, f) === 'pact').map(f => btn({ k: 'siege', do: 'pact', f }, `Call the ${fname(f)}`)).join('') : allies(v).some(f => allyOf(v, f) === 'pact') ? `<span class="hint">A pact brother was called in cycle ${lp}: the next call can be in cycle ${lp + PACT_EVERY}.</span>` : ''}
        ${there ? `${parts.includes('challenge-or-troops') ? `${whoSel(who)}${statSel('gra')}${btn({ k: 'siege', do: 'roll' }, 'A Challenge Roll that fits')}` : ''}${!all && !v.d.fight?.on ? btn({ k: 'siege', do: 'fight' }, 'Fight them in person', 'small primary') : ''}${all ? btn({ k: 'siege', do: 'broken' }, 'The siege is broken', 'small primary') : ''}` : `<span class="hint">Go to hex ${l?.h} to break it in person.</span>`}</p>`) : ''}</div>`; }
  if (b.trouble) { const l = ownList(v).find(x => x.id === b.trouble.loc), there = l && (v.d.at || 0) === l.h, fk = `bn:tr:${b.trouble.loc}:${b.trouble.c}`;
    s3 += `<div class="ap-bntrouble"><p><b class="warn">Trouble at home</b> at ${l ? `#${numOf(v, b.trouble.loc)} ${esc(l.name)}` : 'a location no longer yours'}: no supplies there until you go and settle it.</p>${play && there ? box(`<p class="ap-rollbar">${whoSel(who)}${statSel()}${btn({ k: 'trouble', do: 'social' }, 'A Social Roll')}${won(v, fk) ? btn({ k: 'trouble', do: 'won' }, 'It’s settled', 'small primary') : v.d.fight?.on ? '' : btn({ k: 'trouble', do: 'fight' }, 'Fight')}</p>`) : ''}</div>`; }
  for (const p of pleasOf(b)) s3 += `<p data-bnbox><b>A plea for help</b> from the ${esc(fname(p.f))}: send ${p.need} supplies by the end of cycle ${p.by}, or lose 1 Favor. ${play ? payFrom(v) + btn({ k: 'event', do: 'plea', id: p.id }, `Send ${p.need}`) : ''}</p>`;
  if (r?.kind === 'rival') { const l = ownList(v).find(x => x.id === r.loc), watch = hooks(v, 'end-of-cycle', x => x.do === 'reroll')[0], law = hooks(v, 'rival-target', x => x.do === 'move-supplies')[0];
    const kept = r.done && r.kept !== undefined ? r.kept : (sup.kept[r.loc] || 0) + (l ? defenseOf(v, l, r.threat) : 0), pick = !r.done && !r.by && (r.two || []).length > 1;
    s3 += `<p>The rival roll${r.words ? `: ${esc(r.words)}` : r.rolls?.length ? `: target d${r.die} ${r.rolls.join(', ')}` : ''}; threat d10 ${r.n0 ?? r.n}${r.n !== r.n0 && r.n0 !== undefined ? ` + ${r.n - r.n0} = ${r.n}` : ''}, <b>${esc(r.threat)}</b>${r.threat !== 'quiet' ? `${r.by ? ` by the ${esc(fname(r.by))}` : ''} on ${l ? `#${numOf(v, r.loc)} ${esc(l.name)}` : 'a location no longer yours'}: ${r.hold} needed, ${kept} kept` : ''}${r.done ? (r.held === true ? ': it held.' : r.held === false ? ': a siege.' : '.') : ''}</p>
      ${pick ? box(`<p class="ap-rollbar"><span class="hint">Two rivals come: face one, the other withdraws. ${house('banner-two-attackers')}</span>${r.two.map(f => btn({ k: 'face', f }, `Face the ${fname(f)}`, 'small primary')).join('')}</p>`) : ''}
      ${!r.done && !pick && mayRoll ? box(`<p class="ap-rollbar">${btn({ k: 'resolve' }, 'Does it hold?', 'small primary')}${watch ? btn({ k: 'watch', what: 'roll' }, `${rname(watch.row)}: roll again`) + btn({ k: 'watch', what: 'target' }, `${rname(watch.row)}: new target`) : ''}${law ? btn({ k: 'law6' }, `Move up to ${law.hook.n || 2} supplies there`) : ''}</p>`) : ''}`; }
  else if (r?.kind === 'political') { const row = (T(B()?.political?.table)?.rows || []).find(x => x.event === r.ev) || {};
    s3 += `<p>The political roll: ${r.n}, <b>${esc(plain(row.name || r.ev))}</b>${r.f ? ` (the ${esc(fname(r.f))})` : ''}${r.done ? '.' : `: ${esc(plain(row.cells?.[1] || ''))}`}</p>
      ${!r.done && play && ['quarrel', 'rumour', 'trade-dispute'].includes(r.ev) ? box(`<p class="ap-rollbar">${row.pay ? payWho(v, who) : whoSel(who)}${row.roll_stat ? btn({ k: 'event', do: 'roll' }, `Roll ${STATS[row.roll_stat]}${(row.vs || [])[0] ? ` against a ${get('enemies', row.vs[0])?.name || row.vs[0]}` : ''}`, 'small primary') : ''}${row.pay ? btn({ k: 'event', do: 'pay' }, `Pay ${costText(row.pay)}`) : ''}${btn({ k: 'event', do: 'lose' }, 'Lose 1 Favor')}</p>`) : ''}
      ${play && r.ev === 'rumour' ? box(`<p class="ap-add">${textIn('text', 'The true part of the rumour')}${btn({ k: 'note', topic: 'The true part of the rumour' }, 'Write it down')}</p>`) : ''}
      ${play ? box(`<p class="ap-add">${textIn('text', B()?.political?.question || 'Who disagrees?')}${btn({ k: 'note', topic: 'Who disagrees' }, 'For the journal')}</p>`) : ''}`; }
  else if (why) s3 += `<p class="hint">Skipped: ${esc(why)}</p>`;
  else if (gm && !readyNow(v)) s3 += play && !runs ? box(`<p class="ap-rollbar">${btn({ k: 'ready' }, 'Our supplies are allocated: ready for the roll', 'small primary')}</p><p class="hint">The game master waits for this before the end-of-cycle roll.</p>`) : runs ? box(`<p class="hint">Waiting for the crew to allocate their supplies (they press “ready”). ${house('banner-gm-wait')}</p><p class="ap-rollbar">${btn({ k: 'ready', two: 'Really allocate for them and roll?' }, 'Allocate for them')}</p>`) : '<p class="hint">Waiting for the crew to allocate.</p>';
  else if (mayRoll) s3 += box(`<p class="ap-rollbar">${btn({ k: 'step3' }, enemies(v).length ? `The rival roll (${enemies(v).length} enem${enemies(v).length === 1 ? 'y' : 'ies'})` : 'The political roll', 'small primary')}</p><p class="hint">Roll it before the ship moves on (the next cycle waits for it).</p>`);
  else s3 += '<p class="hint">The game master makes the roll.</p>';
  steps.push(`<li><b>Roll once:</b> the rival roll if you have any enemy, otherwise the political roll. ${s3}</li>`);
  return `<div class="ap-bncycle" style="--bn:${colourOf(v)}"><h3><span class="ap-bnchip" aria-hidden="true"></span>${esc(b.name)}: the end of the cycle ${ruleA('banner-end-of-cycle', 'How it works')}</h3>${gm ? `<p class="hint">The game master makes the rival and political rolls. ${house('banner-gm-rolls')}</p>` : ''}<ol>${steps.join('')}</ol>${bannerStepsDone(v) ? '<p class="ap-bnnext"><b>Next:</b> the Banner’s steps are done. Now the Anomaly Roll, if your expansions have one (below), then move on.</p>' : '<p class="ap-bnnext hint">The Anomaly Roll, if any, comes after these steps.</p>'}</div>`;
}
/** Are this cycle's Sixth Banner steps settled (so the Anomaly Roll may come)? true without a faction or hideout. */
export const bannerStepsDone = v => !moveWhy(v);
/** In a game master's voyage: has the crew said its supplies are allocated this cycle (or the game master allocated for them)? */
const readyNow = v => { const b = bn(v), c = cycOf(v); return !K.crewCopies(v).length || (b.ready?.c === c); };
/** For the crew's Recruit picker: the signature role this voyage's faction has unlocked ('' when none). */
export const unlockedRole = v => (founded(v) && (bn(v).level || 0) >= (B()?.roles?.unlock?.level || 4) ? resultRow(v, 4)?.role || '' : '');
