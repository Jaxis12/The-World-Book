// What the tutorial remembers on this device, the lessons in their order, and the practice things: made clearly marked, found again, and cleared away. No page code.
// NOTHING OF THE PERSON'S OWN: names like {camp} and {pilot} in a step only ever mean a practice thing from `mine`. Whatever isn't in that list is never opened, changed or removed by the tutorial.
import { book } from '../../js/shared/saved.js';
import { G, LN, get } from './data.js';
import { camps, campOf, canEdit, change, charOf, chars, invite, isGm, items, me, newCamp, newId, removeCamp, removeChar, saveChar, secretOf } from './store.js';

const KEY = 'worldbook.ln.learn.v1', EMPTY = { on: [], done: {}, step: {}, mine: [], walk: null, small: false, was: {}, plan: false }; let held = null;
export const state = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && typeof s === 'object' && !Array.isArray(s) ? { ...EMPTY, ...s } : { ...EMPTY }; } catch { return { ...EMPTY, ...held }; } };
export function remember(more) { held = { ...state(), ...more }; try { localStorage.setItem(KEY, JSON.stringify(held)); } catch { /* private mode: until the page closes */ } return held; }
export const lessons = () => LN.tutorial?.lessons || [], lesson = id => lessons().find(l => l.id === id) || null, names = () => LN.tutorial?.names || {};
/** This person has the hidden packs, so ready-made openings and adventures are there to choose from. */
export const ready = () => !!(LN.beginnings?.length || LN.missions?.length);
export const stepsOf = l => (l?.walk || []).filter(s => !s.if || (s.if === 'ready') === ready());
/** The lesson after this one: the next one that's ticked and not done yet, or none. */
export function afterLesson(id, plan) { if (!plan) return null; const s = state(), l = lessons(), i = l.findIndex(x => x.id === id), open = x => s.on.includes(x.id) && !s.done[x.id] && x.id !== id; return l.slice(i + 1).find(open) || l.slice(0, i).find(open) || null; }
export function finish(id) { const s = state(), step = { ...s.step }; delete step[id]; return remember({ done: { ...s.done, [id]: Date.now() }, step }); }

// ------------------------------------------------------------------ practice things. mine: [{ k: 'camp' | 'pilot' | 'fleet' | 'diary', id }]
/** Nobody has this number: a pretend player, so a practice campaign shows what a player sees and reaches nobody. */
export const PRETEND = 999999999;
const DIARY = 'worldbook.ln.solo.v1', diary = () => { try { const d = JSON.parse(localStorage.getItem(DIARY)); return d && typeof d === 'object' ? d : {}; } catch { return {}; } }, entries = () => [...(diary().list || []), ...(diary().pilots || [])].filter(Boolean).map(x => x.id);
const own = x => x.owner === undefined || x.owner === me(), fleetsNow = () => items('fleet').filter(own);
const HAVE = { camp: () => camps().filter(isGm).map(c => c.id), pilot: () => chars().filter(own).map(c => c.id), fleet: () => fleetsNow().map(f => f.id), diary: entries };
const FIND = { camp: id => { const c = campOf(id); return c && isGm(c) ? c : null; }, pilot: id => { const c = charOf(id); return c && canEdit(c) && own(c) ? c : null; }, fleet: id => fleetsNow().find(f => f.id === id) || null, diary: id => (entries().includes(id) ? { id } : null) };
/** Everything made for practice that's still there: [{ k, id, name }] */
export const mine = () => state().mine.filter(m => FIND[m.k]?.(m.id)).map(m => { const x = FIND[m.k](m.id); return { ...m, name: m.k === 'pilot' ? x.callsign || x.name : x.d?.name || '', battle: !!x.d?.battle }; });
const newest = (k, ok = () => true) => state().mine.filter(m => m.k === k).map(m => FIND[k](m.id)).filter(x => x && ok(x)).at(-1) || null;
const camp = () => newest('camp'), inCamp = (t, f = () => true) => { const c = camp(); return c ? items(t, c.id).filter(x => own(x) && f(x)) : []; }, last = l => l.reduce((a, x) => (!a || (x.d.made || x.d.when || 0) >= (a.d.made || a.d.when || 0) ? x : a), null);
const leads = () => inCamp('gm').reduce((n, s) => n + (s.d.leads?.length || 0), 0), foes = f => (f && secretOf(f.id)?.foes || []).length;
const WHO = { camp: () => camp()?.id, pilot: () => newest('pilot', p => !p.draft)?.id, draft: () => newest('pilot', p => p.draft)?.id, mission: () => last(inCamp('mission'))?.id, node: () => inCamp('node')[0]?.id, fight: () => last(inCamp('fight'))?.id, fleet: () => newest('fleet', f => !f.d.battle)?.id, battle: () => newest('fleet', f => f.d.battle)?.id };
export const who = k => WHO[k]?.() || '';
/** Puts practice things into an address or a selector: { to } or { need: the name that's missing }. */
export function fill(t) { let need = ''; const to = String(t).replace(/\{(\w+)\}/g, (m, k) => { const v = who(k); if (!v) need = k; return v; }); return need ? { need } : { to }; }
const COUNT = { camp: () => HAVE.camp().length, pilot: () => chars().filter(c => own(c) && !c.draft).length, fleet: () => fleetsNow().filter(f => !f.d.battle).length, battle: () => fleetsNow().filter(f => f.d.battle).length, diary: () => entries().length, lead: leads, shown: () => inCamp('node', n => n.d.sh !== 'none').length, foe: () => foes(last(inCamp('fight'))), ship: () => (newest('fleet', f => !f.d.battle)?.d.ships || []).length };
export const count = k => (COUNT[k] ? COUNT[k]() : inCamp(k).length);

const add = (k, id) => { const s = state(); if (!s.mine.some(m => m.id === id)) remember({ mine: [...s.mine, { k, id }] }); };
const MARK = n => (/practice/i.test(n || '') ? n : `Practice: ${n || 'no name'}`);
/** A step in which the reader makes something. 'start' notes what's there already; at 'end' everything new is marked as practice. */
export function claim(k, when) {
  if (when === 'start') { const o = state().walk?.old; if (o?.k === k && o.i === state().walk.i) return; remember({ walk: { ...state().walk, old: { k, i: state().walk?.i, ids: HAVE[k]() } } }); return; }
  const o = state().walk?.old; if (o?.k !== k) return; for (const id of HAVE[k]()) if (!o.ids.includes(id) && !state().mine.some(m => m.id === id)) { add(k, id); mark(k, id); }
}
function mark(k, id) { const x = FIND[k](id); if (k === 'camp') { change(id, { name: MARK(x.d.name) }); invite(campOf(id), [PRETEND]); } if (k === 'pilot' && !x.draft) saveChar({ ...x, callsign: MARK(x.callsign || x.name) }); if (k === 'fleet') change(id, { name: MARK(x.d.name) }); }

/** A pilot gets their name in the builder, whose page would write over a mark, so they're marked as the lesson ends. */
export function markPilots() { for (const m of mine()) if (m.k === 'pilot' && !/practice/i.test(m.name)) mark('pilot', m.id); }

/** Makes what a lesson needs and isn't there. The names are in the pack. */
export async function practice(k) {
  const N = names(); if (who(k)) return who(k);
  if (k === 'camp') { const id = newCamp(N.camp || 'Practice campaign', [PRETEND]); add('camp', id); return id; }
  if (k === 'pilot' || k === 'crew') {
    if (k === 'crew') await practice('camp'); let p = newest('pilot', x => !x.draft);
    if (!p) { const C = await import('./calc.js'), { fresh } = await import('./rules.js'); p = { ...C.settle({ ...C.fill(fresh({ id: newId(), ll: 0 }), LN, { id: newId }), draft: false, name: N.pilotName || 'Practice pilot', callsign: N.pilot || 'Practice' }, Date.now()) }; add('pilot', p.id); } if (k === 'crew') p.camp = who('camp'); saveChar(p); return p.id;
  }
  if (k === 'node') { await practice('camp'); const M = await import('./galaxynodes.js'), c = camp(), a = M.addNode(c, { name: N.world || 'A world', kind: 'world', text: N.worldText || '' }); M.addNode(c, { name: N.place || 'A place', kind: 'place', up: a, text: '' }); M.show(camp(), a); return a; }
  if (k === 'mission') { await practice('camp'); const M = await import('./missionskit.js'), id = M.addMission(camp(), { name: N.mission || 'A mission', brief: N.brief || '', goal: N.goal || '', stakes: N.stakes || '' }); M.addBeat(camp(), id, { name: N.beat || 'A scene', kind: 'Beat', text: N.beatText || '' }); M.begin(camp(), id); return id; }
  if (k === 'fight') { await practice('crew'); const F = await import('./fight.js'); return F.newFight(camp(), { name: N.fight || 'Practice fight', enemies: (N.foes || []).filter(x => get('npcs', x.npc)), players: 1, ll: 0 }); }
  if (k === 'fleet' || k === 'battle') { const id = newId(); book.put({ id, kind: 'a', see: 'none', d: { name: k === 'fleet' ? N.fleet || 'Practice fleet' : N.battle || 'Practice battle', g: G, t: 'fleet', v: '', sh: 'none', ...(k === 'battle' ? { battle: true } : {}) } }, { undo: false }); add('fleet', id); return id; }
  if (k === 'draft') { const { fresh } = await import('./rules.js'), id = newId(); saveChar({ ...fresh({ id, ll: 0 }), draft: true }); add('pilot', id); return id; }
  return '';
}
/** Settings of the pages that a lesson plays with, put back when it ends. */
export function snapshot(l) { putBack(); const was = {}; for (const k of l.settings || []) { try { was[k] = localStorage.getItem(k); } catch { /* private mode */ } } remember({ was }); }
export function putBack() { for (const [k, v] of Object.entries(state().was || {})) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ } } remember({ was: {} }); }
/** Clears practice things away: all of them, or one. Only what's in the list. */
export function clear(only = '') {
  for (const m of mine()) { if (only && m.id !== only) continue; if (m.k === 'camp') removeCamp(campOf(m.id)); if (m.k === 'pilot') removeChar(charOf(m.id)); if (m.k === 'fleet' && book.get(m.id)) book.remove(m.id, { undo: false }); if (m.k === 'diary') { const d = diary(), not = x => x?.id !== m.id; try { localStorage.setItem(DIARY, JSON.stringify({ ...d, list: (d.list || []).filter(not), pilots: (d.pilots || []).filter(not) })); } catch { /* private mode */ } } }
  remember({ mine: only ? state().mine.filter(m => m.id !== only) : [] });
}
/** The person wants to keep one: from now on it's theirs, and the tutorial forgets it. */
export function keep(id) { const m = state().mine.find(x => x.id === id), x = m && FIND[m.k]?.(id); if (m?.k === 'camp' && x) invite(x, (x.d.who || []).filter(n => n !== PRETEND)); remember({ mine: state().mine.filter(y => y.id !== id) }); }
