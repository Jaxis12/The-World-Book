// Spacefarers: the Player Sheet of each character, kept like D&D's characters (the player's own, and the DM sees and changes everyone's).
// Online they're characters with { game: 'astroprisma', character }. The starship and the hired crew are the voyage's: voyage.js.
// Crewmates see each other's sheets through the copy each sheet keeps for its voyage (t 'pc'), read-only.
// Numbers the book sets (skill price, Favor to join, slots from implants, Armor from gear) are read from the packs, not written here.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { AP, get, md, cost, brief, STATS, FACTIONS } from './data.js';
import { statRow } from './ref.js';
import { roll, challenge, fits } from './dice.js';
import { art, img } from './art.js';
import { latest, idsOf } from './table.js';
import { cardAttrs, cardFace } from './vibe.js';

export const STATUS = ['stun', 'breach', 'shock', 'silence', 'immunity', 'overheat'];
/** alive: plays; dead: the sheet is a record, read-only; retired: stopped playing (can come back). Dead or retired can't act. */
export const STATES = ['alive', 'dead', 'retired'];
const LIMIT = { weapons: 2, mods: 2, inv: 8, cyber: 6, memory: 6, open: 3, skills: 3, max: 20, scars: 20, history: 100, got: 200, hyper: 5 };
const who = () => cloud.who(), isDm = () => who()?.me.role === 'dm';
const STAT_WORD = { VIG: 'vig', GRA: 'gra', MIN: 'min', TEC: 'tec', VIGOR: 'vig', GRACE: 'gra', MIND: 'min', TECH: 'tec' };

/** The story saved on a sheet, tidied. `paid`: the levels whose reward was taken. */
export function tidyStory(s) {
  const out = {};
  for (const [f, v] of Object.entries(s && typeof s === 'object' ? s : {})) {
    if (!/^[a-z0-9-]{1,40}$/.test(f) || !v || typeof v !== 'object') continue;
    const m = v.mission && Array.isArray(v.mission.cells) ? { cells: v.mission.cells.slice(0, 6).map(x => String(x).slice(0, 400)), rolls: (v.mission.rolls || []).slice(0, 6).map(Number), mid: String(v.mission.mid || '').slice(0, 16) } : null;
    out[f] = { done: Math.max(0, Math.min(20, Number(v.done) || 0)), ending: String(v.ending || '').slice(0, 120), missions: Math.max(0, Number(v.missions) || 0), mission: m,
      paid: Array.isArray(v.paid) ? [...new Set(v.paid.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n < 20))] : [] };
  }
  return out;
}
/** A sheet with every field there, whatever was saved. Armor follows the gear unless `armorHand` (set by hand). */
export function fresh(c = {}) {
  const n = (v, d) => (Number.isFinite(v) ? v : d);
  const ch = { id: String(c.id || newId(8)).replace(/[^a-z0-9]/g, '').slice(0, 12), name: String(c.name || ''), origin: c.origin || '', role: c.role || '', skills: Array.isArray(c.skills) ? c.skills : [],
    stats: Object.fromEntries(Object.keys(STATS).map(k => [k, n(c.stats?.[k], 0)])), hp: n(c.hp, 20), energy: n(c.energy, 20), armor: n(c.armor, 0), armorHand: !!c.armorHand, hyper: n(c.hyper, 0), exp: n(c.exp, 0), serum: n(c.serum, 0), scraps: n(c.scraps, 50),
    favor: Object.fromEntries(FACTIONS.map(f => [f, n(c.favor?.[f], 0)])), joined: c.joined || '', status: Object.fromEntries(STATUS.map(s => [s, n(c.status?.[s], 0)])),
    weapons: (c.weapons || []).slice(0, LIMIT.weapons).map(w => ({ id: w.id || '', name: w.name || '', mods: (w.mods || []).slice(0, LIMIT.mods) })), cyber: (c.cyber || []).slice(0, LIMIT.cyber), memory: (c.memory || []).slice(0, LIMIT.memory),
    inv: (c.inv || []).map(x => ({ id: x.id || '', name: x.name || '', n: n(x.n, 1) })), look: String(c.look || ''), story: String(c.story || ''), notes: String(c.notes || ''), voyage: c.voyage || '', crafted: Array.isArray(c.crafted) ? c.crafted.filter(x => typeof x === 'string').slice(0, 300) : [], fstory: tidyStory(c.fstory),
    cyc: Number.isFinite(c.cyc) ? c.cyc : undefined, scars: Math.max(0, n(c.scars, 0)),
    skillAt: Object.fromEntries(Object.entries(c.skillAt && typeof c.skillAt === 'object' ? c.skillAt : {}).filter(([k, v]) => k.length <= 60 && Number.isFinite(v)).slice(-20)),
    dockAt: String(c.dockAt || '').slice(0, 40), bnFav: String(c.bnFav || '').slice(0, 40),
    svc: Object.fromEntries(Object.entries(c.svc && typeof c.svc === 'object' ? c.svc : {}).filter(([k, v]) => /^[a-z0-9-]{1,40}$/.test(k) && Number.isFinite(v)).slice(0, 30)),
    state: STATES.includes(c.state) ? c.state : 'alive',
    scarList: (Array.isArray(c.scarList) ? c.scarList : []).filter(x => x && typeof x === 'object').map(x => ({ n: Math.max(0, Math.min(99, Math.round(n(Number(x.n), 0)))), name: String(x.name || '').slice(0, 80), c: n(Number(x.c), 0), v: String(x.v || '').slice(0, 40), at: n(Number(x.at), 0) })).slice(-LIMIT.scars),
    history: (Array.isArray(c.history) ? c.history : []).filter(x => x && typeof x === 'object' && x.what).map(x => ({ at: n(Number(x.at), 0), v: String(x.v || '').slice(0, 40), vname: String(x.vname || '').slice(0, 80), what: String(x.what).slice(0, 300) })).slice(-LIMIT.history),
    got: (Array.isArray(c.got) ? c.got : []).filter(x => typeof x === 'string' && x).map(x => x.slice(0, 40)).slice(-LIMIT.got) };
  // numbers that can't go below 0 (or above their track)
  for (const k of ['exp', 'serum', 'scraps', 'energy', 'hyper', 'hp']) ch[k] = Math.max(0, Math.round(ch[k]));
  ch.energy = Math.min(LIMIT.max, ch.energy); ch.hyper = Math.min(LIMIT.hyper, ch.hyper); ch.hp = Math.min(maxHealth(ch), ch.hp);
  if (!ch.armorHand && AP.gear.length) ch.armor = armorOf(ch).total;
  return ch;
}
/** What a text takes from (or adds to) the most Health: "-5 max Health", "Max Health -5", "+2 maximum Health". 0 when it says nothing. */
export function maxHealthBy(text) {
  const t = String(text || '').replace(/[−–]/g, '-'), m = /([+-]\s*\d+)\s*(?:to\s+(?:your\s+)?)?max(?:imum|\.)?\s+Health\b/i.exec(t) || /\bmax(?:imum|\.)?\s+Health\s*(?:is\s+)?([+-]\s*\d+)/i.exec(t);
  return m ? Number(m[1].replace(/\s/g, '')) : 0;
}
/** The row of the Abyssal Scars table a scar came from (n: the row's number), or null. */
export const scarRow = n => (get('tables', 'abyssal-scars')?.rows || []).find(r => fits(r.roll, Number(n))) || null;
/** The most Health a Spacefarer can have: 20, less what installed cybertech and scars take (their texts say "-5 max Health"). At least 1. */
export function maxHealth(c) {
  let t = LIMIT.max;
  for (const id of (c?.cyber || []).filter(Boolean)) t += maxHealthBy(get('gear', id)?.text);
  for (const s of c?.scarList || []) t += maxHealthBy(scarRow(s.n)?.text);
  return Math.max(1, t);
}
/** What takes from the most Health, for the sheet: [[name, -5], …]. */
export function maxHealthFrom(c) {
  const out = [];
  for (const id of (c?.cyber || []).filter(Boolean)) { const g = get('gear', id), by = maxHealthBy(g?.text); if (by) out.push([g.name, by]); }
  for (const s of c?.scarList || []) { const by = maxHealthBy(scarRow(s.n)?.text); if (by) out.push([s.name || scarRow(s.n)?.name || 'A scar', by]); }
  return out;
}
/** One line more in a sheet's history (newest last, at most 100): { at, v, vname, what }. v: the voyage item, or none. */
export function addHistory(c, what, v = null) {
  return { ...c, history: [...(c.history || []), { at: Date.now(), v: v?.id || '', vname: String(v?.d?.name || '').slice(0, 80), what: String(what).slice(0, 300) }].slice(-LIMIT.history) };
}
/** A scar more on the sheet: the count, and the list by name ({ n: the table row, name, c: cycle, v: voyage id, at }). */
export function addScar(c, { n, name = '', cyc = 0, v = null } = {}) {
  const row = scarRow(n), nm = String(name || row?.name || 'Abyssal Scar').slice(0, 80);
  return addHistory({ ...c, scars: (c.scars || 0) + 1, scarList: [...(c.scarList || []), { n: Number(n) || 0, name: nm, c: cyc, v: v?.id || '', at: Date.now() }].slice(-LIMIT.scars) }, `Abyssal Scar: ${nm} (cycle ${cyc})`, v);
}
const ADD_WORD = { hp: 'Health', energy: 'Energy', exp: 'EXP', serum: 'Serum', scraps: 'Scraps', hyper: 'Hyperdrive' };
const giftWords = g => [g.item?.n > 0 ? `${g.item.n > 1 ? `${g.item.n} × ` : ''}${get('gear', g.item.id)?.name || g.item.name || 'a thing'}` : '', g.serum > 0 ? `${g.serum} Serum` : '', g.scraps > 0 ? `${g.scraps} Scraps` : '',
  ...Object.entries(g.add || {}).filter(([k, n]) => ADD_WORD[k] && Number(n)).map(([k, n]) => `${n > 0 ? '+' : ''}${Math.round(n)} ${ADD_WORD[k]}`),
  ...Object.entries(g.favor || {}).filter(([, n]) => Number(n)).map(([f, n]) => `${n > 0 ? '+' : ''}${n} Favor with ${get('factions', f)?.name || f}`)].filter(Boolean);
/** A gift's changes to the numbers (add: { hp, energy, exp, serum, scraps, hyper }, each + or −), kept inside each number's limits. */
function addNumbers(t, add) {
  for (const [k, by] of Object.entries(add && typeof add === 'object' ? add : {})) {
    const n = Math.round(Number(by)); if (!ADD_WORD[k] || !Number.isFinite(n) || !n) continue;
    const top = k === 'hp' ? maxHealth(t) : k === 'energy' ? LIMIT.max : k === 'hyper' ? LIMIT.hyper : 1e6;
    t[k] = Math.max(0, Math.min(top, (Number(t[k]) || 0) + Math.max(-1e5, Math.min(1e5, n))));
  }
}
/** A gift's take: items used up on another page ([{ id, n }]): out of the inventory first, then the memory slots and the cybertech. */
function takeOut(t, take) {
  for (const x of Array.isArray(take) ? take.slice(0, 20) : []) {
    const id = String(x?.id || ''); let n = Math.max(0, Math.min(99, Math.round(Number(x?.n) || 1))); if (!id) continue;
    t.inv = (t.inv || []).map(y => { if (!n || (y.id || y.name) !== id) return y; const k = Math.min(n, Number(y.n) || 1); n -= k; return { ...y, n: (Number(y.n) || 1) - k }; }).filter(y => y.n > 0);
    for (const f of ['memory', 'cyber']) { const l = [...(t[f] || [])]; for (let i = l.length - 1; i >= 0 && n > 0; i--) if (l[i] === id) { l.splice(i, 1); n--; } t[f] = l; }
  }
}
const takeWords = g => (Array.isArray(g.take) ? g.take.filter(x => x?.id).map(x => `${Number(x.n) > 1 ? `${Number(x.n)} × ` : ''}${get('gear', x.id)?.name || x.id} used up`) : []);
const andList = a => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] || '');
/** Collects the gifts meant for sheet c ([{ id, to, from, item: { id, name, n } | null, serum, scraps, add: { hp, energy, … } | null, favor: { faction: n } | null }]): skips the ones
 *  already collected (their ids are kept in c.got) and the ones that don't fit in the inventory (they wait). → { c, taken: [gift ids], text } */
export function takeGifts(c, gifts = []) {
  let c2 = fresh(JSON.parse(JSON.stringify(c))); const got = new Set(c2.got), taken = [], said = [];
  for (const g of Array.isArray(gifts) ? gifts : []) {
    if (!g || !g.id || String(g.to) !== c2.id || got.has(g.id)) continue;
    const t = JSON.parse(JSON.stringify(c2)), before = invSlots(t), n = Math.max(0, Math.round(Number(g.item?.n) || 0));
    if (g.item && n) { const gear = g.item.id ? get('gear', g.item.id) : null; if (!addInv(t, { id: gear?.id || String(g.item.id || ''), name: gear?.name || String(g.item.name || '') }, n)) continue; }
    t.serum += Math.max(0, Math.round(Number(g.serum) || 0)); t.scraps += Math.max(0, Math.round(Number(g.scraps) || 0)); addNumbers(t, g.add); takeOut(t, g.take);
    if (invSlots(t) > LIMIT.inv && invSlots(t) > before) continue;     // the Scraps would need a slot there isn't
    for (const [f, by] of Object.entries(g.favor && typeof g.favor === 'object' ? g.favor : {})) if (FACTIONS.includes(f) && Number.isFinite(Number(by))) { const o = Number(t.favor[f]) || 0, n = o + Math.round(Number(by)); t.favor[f] = Math.max(Math.min(-10, o), Math.min(Math.max(10, o), n)); }      // −10 to 10 (book); a value already past it only moves back toward it
    t.got = [...t.got, String(g.id)].slice(-LIMIT.got); got.add(g.id); taken.push(g.id); c2 = t;
    let from = ''; try { from = g.from ? (one(g.from) || copyOf(g.from))?.name || '' : ''; } catch { /* not signed in */ }
    const w = [...giftWords({ ...g, item: g.item && n ? { ...g.item, n } : null }), ...takeWords(g)]; if (w.length) said.push(`${andList(w)}${from ? ` from ${from}` : ''}`);
  }
  return { c: c.owner !== undefined ? { ...fresh(c2), owner: c.owner } : fresh(c2), taken, text: said.length ? `${c2.name || 'A Spacefarer'} got ${said.join('; ')}.` : '' };
}
export const list = () => cloud.items().filter(it => it.data?.game === 'astroprisma').map(it => ({ ...fresh(it.data.character), owner: it.owner })).sort((a, b) => a.name.localeCompare(b.name));
export const one = id => { const it = cloud.get(id); return it?.data?.game === 'astroprisma' ? { ...fresh(it.data.character), owner: it.owner } : null; };
/** Someone else's sheet, as their voyage sees it (read-only): the copy kept for the crew. */
export const copyOf = id => { const x = book.get(`apc${id}`); return x?.d?.t === 'pc' && x.d.ch ? { ...fresh(x.d.ch), owner: x.d.owner } : null; };
/** Saves a sheet, and the copy its voyage's crew sees. */
export function save(c, owner) {
  const ch = fresh(c); cloud.put(ch.id, { game: 'astroprisma', character: ch }, owner);
  const v = ch.voyage && book.get(ch.voyage), mirror = book.get(`apc${ch.id}`);
  if (v) book.put({ id: `apc${ch.id}`, kind: 'a', see: [0, v.owner, ...(v.d.who || [])].filter((x, i, a) => a.indexOf(x) === i), d: { g: 'astroprisma', t: 'pc', v: ch.voyage, owner: owner ?? cloud.get(ch.id)?.owner ?? who()?.me.id, ch } }, { undo: false });
  else if (mirror && book.mine(mirror)) book.remove(`apc${ch.id}`, { undo: false });
  return ch;
}

// ------------------------------------------------------------------ the book's numbers, read from the packs
/** A number from a rule's text (the first group of re), or the fallback when the packs don't say. */
export const ruleNum = (id, re, fallback) => { const m = re.exec(String(get('rules', id)?.text || '')); return m ? Number(m[1]) : fallback; };
/** EXP to unlock one more Active Skill. */
export const skillCost = () => ruleNum('roles-and-skills', /(\d+)\s*EXP each/i, 10);
/** The Favor at which a faction's first event (joining it) opens. */
export const joinFavor = f => Number(get('factions', f)?.events?.[0]?.favor) || 2;
/** The Favor needed to recruit or hire a faction's own crew role. */
export const roleFavor = () => ruleNum('favor', /\|\s*(\d+)\s*\|[^\n]*recruit/i, 5);
/** Whether a role may join the crew: base roles always; a faction role when someone aboard has the Favor. crew: the voyage's sheets. */
export function canRecruit(role, crew = []) {
  const r = typeof role === 'string' ? get('roles', role) : role; if (!r) return { ok: false, why: 'Pick a role.' };
  if (!r.faction) return { ok: true, why: '' };
  if (r.banner || r.faction === 'banner') return { ok: false, why: `${r.name} joins only your own faction (The Sixth Banner): level ${r.banner?.level || 4}, with the matching Work.` };      // voyage.js asks banner.js
  const need = roleFavor(), best = Math.max(-99, ...crew.map(c => Number(c?.favor?.[r.faction]) || 0)), name = get('factions', r.faction)?.name || r.faction;
  return best >= need ? { ok: true, why: '' } : { ok: false, why: `${r.name} is ${name} crew: it needs Favor ${need} with them, and the best aboard has ${crew.length ? best : 0}.` };
}
const installed = c => (c.status?.silence > 0 ? [] : c.cyber.filter(Boolean).map(id => get('gear', id)).filter(Boolean));
/** The Armor one piece of gear gives ("+2 Armor"), or 0. */
export const gearArmor = g => Number(/([+-]\d+)\s*Armor\b/i.exec(String(g?.text || ''))?.[1]) || 0;
/** Armor from the gear: the best armor set, accessory and shoewear carried (one of each counts), equipped weapons, installed implants. */
export function armorOf(c) {
  const best = {}, from = [];
  for (const x of c.inv || []) { const g = get('gear', x.id); if (g?.kind !== 'armor') continue; const k = g.wear || 'armor', a = gearArmor(g); if (!best[k] || a > best[k].a) best[k] = { a, g }; }
  for (const { a, g } of Object.values(best)) if (a) from.push([g.name, a]);
  for (const w of c.weapons || []) { const g = get('gear', w.id); if (g && /equipped/i.test(g.text || '') && gearArmor(g)) from.push([g.name, gearArmor(g)]); }
  const imp = installed(c); for (const g of imp) if (gearArmor(g)) from.push([g.name, gearArmor(g)]);
  const caps = imp.map(g => Number(/Armor can.?t go above (\d+)/i.exec(g.text || '')?.[1])).filter(Number.isFinite);
  let total = Math.max(0, from.reduce((t, [, a]) => t + a, 0)); if (caps.length) total = Math.min(total, ...caps);
  return { total, from };
}
/** Stats raised by installed implants (always-on bonuses only): { vig: 1, … }. */
export function statBonus(c) {
  const out = {}; const add = (k, v) => { out[k] = (out[k] || 0) + v; };
  for (const g of installed(c)) {
    const t = String(g.text || ''), all = /\+(\d+) to every stat/i.exec(t); if (all) for (const k of Object.keys(STATS)) add(k, Number(all[1]));
    for (const m of t.matchAll(/\+(\d+) (VIG|GRA|MIN|TEC)\b(?=[,.]| and)/g)) add(STAT_WORD[m[2]], Number(m[1]));
  }
  return out;
}
export const statOf = (c, k) => (c.stats?.[k] || 0) + (statBonus(c)[k] || 0);
/** Open memory slots: 3, and one more for each installed implant that gives one, up to 6. */
export const memorySlots = c => Math.min(LIMIT.memory, LIMIT.open + (c.cyber || []).filter(Boolean).map(id => Number(/\+(\d+) Memory Slots?/i.exec(get('gear', id)?.text || '')?.[1]) || 0).reduce((a, b) => a + b, 0));
const noSlot = x => /takes no inventory/i.test(get('gear', x.id)?.text || '');
/** Inventory slots used: each kind of thing is one slot (copies share it), and Scraps take one. */
export const invSlots = c => c.inv.filter(x => !noSlot(x)).length + (c.scraps > 0 ? 1 : 0);
/** Puts one (or n) of a thing in the inventory, stacking with copies. False when there's no free slot. */
export function addInv(c, g, n = 1) {
  const was = g.id ? c.inv.find(x => x.id === g.id) : c.inv.find(x => !x.id && x.name === g.name);
  if (was) { was.n += n; return true; }
  if (invSlots(c) >= LIMIT.inv && !noSlot(g)) return false;
  c.inv.push({ id: g.id || '', name: g.name || '', n }); return true;
}
/** Takes one of a piece of gear from the inventory, if it's there. */
export function takeInv(c, id) {
  const i = id ? c.inv.findIndex(x => x.id === id) : -1; if (i < 0) return false;
  c.inv[i].n -= 1; if (c.inv[i].n < 1) c.inv.splice(i, 1); return true;
}
/** Moving an inventory row to the ship's Cargo Hold: the sheet without it, and the item for the hold ({ id, name, n }). */
export function toCargo(c, i) {
  const c2 = JSON.parse(JSON.stringify(c)), x = c2.inv[i]; if (!x) return { c: c2, item: null };
  c2.inv.splice(i, 1); return { c: c2, item: { id: x.id, name: x.id && get('gear', x.id) ? get('gear', x.id).name : x.name, n: x.n } };
}
/** What using a thing does, from its text: heals or restores (dice + stat), or ends a status condition. */
export function effectOf(g) {
  const t = String(g?.text || ''), h = /(?:heals?|restores?)\s+(\d*d\d+|\d+)(?:\s*\+\s*(VIG|GRA|MIN|TEC))?\s+(Health|Energy)/i.exec(t);
  if (h) return { dice: h[1], stat: h[2] ? STAT_WORD[h[2].toUpperCase()] : '', to: /health/i.test(h[3]) ? 'hp' : 'energy' };
  const s = /ends (Overheat|Shock|Silence|Breach|Stun|Immunity)/i.exec(t); if (s) return { ends: s[1].toLowerCase() };
  return null;
}
/** Whether a thing is used up when used: items, narcobiotics, and quest items you spend. */
export const usable = g => !!g && (['item', 'narco'].includes(g.kind) || (g.kind === 'quest' && /^(use|spend|plant)/i.test(g.text || '')));
/** Uses one of inventory row i: { c, text, gained, to } (gained: the Health or Energy it gave back). The effect is applied where the gear says;
 *  otherwise one is taken off and its text noted. A healing thing at full Health isn't used up: { c (unchanged), why }. */
export function useItem(c, i, rng) {
  const c2 = JSON.parse(JSON.stringify(c)), x = c2.inv[i], g = x && get('gear', x.id); if (!x) return { c: c2, text: '' };
  const fx = effectOf(g), name = g?.name || x.name, who2 = c2.name || 'A Spacefarer'; let text, gained = 0;
  if (fx?.to) {
    const top = fx.to === 'hp' ? maxHealth(c2) : LIMIT.max, word = fx.to === 'hp' ? 'Health' : 'Energy', before = Math.min(top, c2[fx.to]);
    if (before >= top) return { c: JSON.parse(JSON.stringify(c)), text: '', why: `${who2} is already at full ${word} (${top}): the ${name} is kept.` };
    const r = roll(fx.dice, rng), plus = fx.stat ? statOf(c2, fx.stat) : 0, after = Math.max(before, Math.min(top, before + r.total + plus));
    c2[fx.to] = after; text = `${who2} used ${name}: ${fx.dice}${fx.stat ? ` + ${fx.stat.toUpperCase()}` : ''} = ${r.total + plus}, ${word} ${before} → ${after}.`;
    gained = after - before;
  } else if (fx?.ends) { const k = STATUS.find(s => fx.ends.startsWith(s)) || fx.ends; c2.status[k] = 0; text = `${who2} used ${name}: no more ${k[0].toUpperCase() + k.slice(1)}.`; }
  else text = `${who2} used ${name}: ${brief(g?.text || '', 160)}`;
  x.n -= 1; if (x.n < 1) c2.inv.splice(i, 1);
  return { c: c2, text, gained, to: fx?.to || '' };
}
/** Learning one more Active Skill: the first is free, each later one costs EXP, and there are at most 3. */
export function learnSkill(c, name) {
  if (c.skills.includes(name)) return { c };
  if (c.skills.length >= LIMIT.skills) return { why: `A Spacefarer has at most ${LIMIT.skills} Active Skills.` };
  const price = c.skills.length ? skillCost() : 0; if (c.exp < price) return { why: `${c.name || 'This Spacefarer'} has ${c.exp} EXP, and a new skill costs ${price}.` };
  return { c: { ...c, skills: [...c.skills, name], exp: c.exp - price }, price };
}
// ------------------------------------------------------------------ Active Skills outside a fight
const FIGHT_WORDS = /\b(this (fight|turn)|next turn|turns?\b|Action Dic?e|attacks?\b|end of (the )?fight|incoming|combat|Shields?|cast|damage|enemies)\b/i;
/** A skill that works outside a fight: not one that speaks of turns, attacks, Action Dice, Shields, damage or "this fight" (the fight
 *  panel has those), not one that fires by itself ("every time you…"), and not the 0-Hull one (the Abyssal Scar box offers it). */
export const outsideSkill = s => !!s?.text && !FIGHT_WORDS.test(s.text) && !/\b(every|each) time\b/i.test(s.text) && !/\b0 Hull\b/i.test(s.text);
/** The Active Skills a Spacefarer knows that can be used outside a fight: the role's own entries ({ name, text, cost }). */
export const skillsOutside = c => (get('roles', c?.role)?.skills || []).filter(s => (c?.skills || []).includes(s.name) && outsideSkill(s));
/** What a skill does, read from its words: { heal: { dice, stat } } (restore 2d10 + MIN HP), { per: 25 } (Scraps for each thing this
 *  cycle), { gain: gear id } (gain a Terraform Seed), { travel: true } (to any other Settlement), or {} (the table plays it out). */
export function skillEffect(s) {
  const t = String(s?.text || '');
  const h = /restores?\s+(\d*d\d+|\d+)(?:\s*\+\s*(VIG|GRA|MIN|TEC))?\s+(?:HP|Health)/i.exec(t); if (h) return { heal: { dice: h[1], stat: h[2] ? STAT_WORD[h[2].toUpperCase()] : '' } };
  const p = /gain\s+(\d+)\s+Scraps\s+for\s+each/i.exec(t); if (p) return { per: Number(p[1]) };
  if (/travel to any other Settlement/i.test(t)) return { travel: true };
  const g = /gain an?\s+([A-Z][\w'’ -]+?)\.?$/.exec(t.trim());
  if (g) { const name = g[1].toLowerCase(), gear = AP.gear.find(x => x.name.toLowerCase() === name) || AP.gear.find(x => x.name.toLowerCase().startsWith(name)); if (gear) return { gain: gear.id }; }
  return {};
}
/** Using a skill outside a fight, once a cycle: pays its cost from the sheet (Fuel comes off the ship: `fuel` says how much), and
 *  does what skillEffect reads. o: { cycle, n (how many, for "each"), self (heal yourself), fuelLeft, corrupted, rng }. → { c, text, fuel, heal, travel } or { why }. */
export function useSkill(c, s, o = {}) {
  if (!c || !s) return { why: 'Pick a skill.' };
  const cyc = Number(o.cycle) || 0; if (c.skillAt?.[s.name] === cyc) return { why: `${c.name || 'They'} used ${s.name} this cycle already: once per cycle.` };
  const cost0 = s.cost || {}, need = { ...cost0 }; if (need.energy && o.corrupted) need.energy += 1;      // a Corrupted scar: every Energy cost is 1 more
  for (const k of ['energy', 'scraps', 'serum', 'exp', 'hyper']) if (need[k] && (Number(c[k]) || 0) < need[k]) return { why: `${c.name || 'They'} have ${Number(c[k]) || 0} ${k === 'exp' ? 'EXP' : k[0].toUpperCase() + k.slice(1)}: ${s.name} costs ${need[k]}.` };
  if (need.fuel && Number.isFinite(Number(o.fuelLeft)) && Number(o.fuelLeft) < need.fuel) return { why: `${s.name} costs ${need.fuel} Fuel; the tank has ${o.fuelLeft}.` };
  const c2 = JSON.parse(JSON.stringify(c)); for (const k of ['energy', 'scraps', 'serum', 'exp', 'hyper']) if (need[k]) c2[k] -= need[k];
  c2.skillAt = { ...(c2.skillAt || {}), [s.name]: cyc };
  const fx = skillEffect(s), paid = Object.entries(need).filter(([, n]) => n).map(([k, n]) => `${n} ${k === 'exp' ? 'EXP' : k[0].toUpperCase() + k.slice(1)}`).join(', ');
  let text = `${c.name || 'A Spacefarer'} used ${s.name}${paid ? ` (${paid})` : ''}`, heal = null;
  if (fx.heal) { const r = roll(fx.heal.dice, o.rng), plus = fx.heal.stat ? statOf(c2, fx.heal.stat) : 0; heal = r.total + plus; text += `: ${fx.heal.dice}${fx.heal.stat ? ` + ${fx.heal.stat.toUpperCase()}` : ''} = ${heal} Health`;
    if (o.self) { const before = c2.hp; c2.hp = Math.min(maxHealth(c2), c2.hp + heal); text += `, ${before} → ${c2.hp}`; heal = null; } }
  else if (fx.per) { const n = Math.max(0, Math.min(20, Math.round(Number(o.n) || 0))); c2.scraps += fx.per * n; text += `: ${n} × ${fx.per} = ${fx.per * n} Scraps`; }
  else if (fx.gain) { const g = get('gear', fx.gain); if (!addInv(c2, g)) return { why: `${c.name || 'Their'} inventory is full: ${g.name} has nowhere to go.` }; text += `: gained ${g.name}`; }
  else text += `: ${brief(s.text, 160)}`;
  return { c: fresh(c2), text: `${text}.`, fuel: need.fuel || 0, heal, travel: !!fx.travel };
}

/** What an origin lets you choose ("2 … implants of your choice, installed") and the stat boost its text gives ("add +1 to two different stats"). */
export function choicesOf(o) {
  const picks = [];
  for (const s of o?.start || []) {
    if (get('gear', s)) continue; const m = /^(\d+)\s+(.+?)\s+of your choice(,?\s*installed)?/i.exec(String(s)); if (!m) continue;
    const words = m[2].toLowerCase(), kinds = /cybertech|implant/.test(words) ? ['cyber'] : /hack/.test(words) ? ['hack'] : /drone/.test(words) ? ['drone'] : /mod/.test(words) ? ['mod'] : /weapon/.test(words) ? ['ranged', 'melee'] : /armor/.test(words) ? ['armor'] : ['item'];
    let from = AP.gear.filter(g => kinds.includes(g.kind)); const narrow = from.filter(g => g.maker && words.split(/\s+/).some(w => w.length > 4 && g.maker.toLowerCase().includes(w))); if (narrow.length) from = narrow;
    picks.push({ text: String(s), n: Number(m[1]), installed: !!m[3], kinds, from: from.map(g => g.id) });
  }
  const b = /\+(\d+) to (two|three|2|3) different stats/i.exec(String(o?.text || ''));
  return { picks, boost: b ? { by: Number(b[1]), n: { two: 2, three: 3 }[b[2].toLowerCase()] || Number(b[2]) } : null };
}
const money = s => /^(\d+)\s+(Scraps|Serum)$/i.exec(String(s || ''));
/** A new sheet, the book's way: the origin's and role's gear put where it goes (weapons, a starting mod on a weapon it fits, hacks and drones in memory, the rest in the inventory). */
export function startSheet({ name, origin, role, skill, picks = [], boost = [] }) {
  const o = get('origins', origin), r = get('roles', role), stats = { ...(o?.stats || {}) };
  for (const k of boost) if (k in STATS) stats[k] = (stats[k] || 0) + (choicesOf(o).boost?.by || 0);
  const c = fresh({ name, origin: o?.id, role: r?.id, skills: [skill].filter(Boolean), stats });
  const gear = [...(o?.start || []), ...(r?.gear || [])], ch = choicesOf(o);
  for (const g of gear) {
    const x = get('gear', g);
    if (!x) { const m = money(g); if (m) { c[m[2].toLowerCase()] = Math.max(c[m[2].toLowerCase()], Number(m[1])); continue; } if (ch.picks.some(p => p.text === g)) continue; addInv(c, { name: String(g) }); continue; }
    if ((x.kind === 'ranged' || x.kind === 'melee') && c.weapons.length < LIMIT.weapons) c.weapons.push({ id: x.id, name: x.name, mods: [] });
    else if (x.kind === 'cyber' && c.cyber.length < LIMIT.cyber) c.cyber.push(x.id);
    else if (['hack', 'master', 'drone'].includes(x.kind) && c.memory.length < LIMIT.open) c.memory.push(x.id);
    else addInv(c, x);
  }
  for (const x of [...c.inv]) { const g = get('gear', x.id); if (g?.kind !== 'mod') continue; const w = c.weapons.find(w => fitsMod(g, w.id) && w.mods.length < LIMIT.mods && !w.mods.includes(g.id)); if (w) { w.mods.push(g.id); takeInv(c, g.id); } }
  for (const p of ch.picks) for (const id of picks.slice(0, p.n)) { const g = get('gear', id); if (!g || !p.from.includes(id)) continue; if (p.installed && g.kind === 'cyber' && c.cyber.length < LIMIT.cyber) c.cyber.push(g.id); else addInv(c, g); }
  const pack = get('gear', 'health-pack'); if (!(o?.start || []).includes('health-pack')) addInv(c, { id: pack ? 'health-pack' : '', name: pack?.name || 'Health Pack' }, 2);
  return fresh(c);
}
/** Whether a weapon mod fits a weapon (its `req`: "Ranged weapon", "Melee weapon", "Ranged or melee weapon"). */
export const fitsMod = (m, wid) => { const w = get('gear', wid), q = String(m?.req || ''); if (!w) return false; if (/ranged/i.test(q) && /melee/i.test(q)) return true; return /ranged/i.test(q) ? w.kind === 'ranged' : /melee/i.test(q) ? w.kind === 'melee' : true; };

// ------------------------------------------------------------------ the pages
const gearOpts = (kinds, at, ok = () => true) => `<option value="">–</option>${AP.gear.filter(g => kinds.includes(g.kind) && (g.id === at || ok(g))).sort((a, b) => a.name.localeCompare(b.name)).map(g => `<option value="${g.id}" ${g.id === at ? 'selected' : ''}>${esc(g.name)}${g.cost ? ` (${esc(cost(g.cost))})` : ''}</option>`).join('')}`;
/** A number box: its name, − / + and the number. Only the − / + buttons and the box change it: the name isn't a label, so clicking it does nothing. */
/** The factions this Spacefarer's crew betrayed (The Sixth Banner): their Favor can't be raised above the cap there (book: −1). */
const betrayedOf = c => { const v = c?.voyage ? book.get(latest(c.voyage)) : null; return Array.isArray(v?.d?.banner?.betrayed) ? v.d.banner.betrayed : []; };
const BETRAY_CAP = () => Number(AP.banner?.alliances?.betrayal?.cap ?? -1);
const num = (k, v, lo = 0, hi = 999, label = k, extra = '', show = esc(label)) => `<div class="ap-num" role="group" aria-label="${esc(label)}"><span>${show}</span><button type="button" data-step="${k}" data-by="-1" aria-label="${esc(label)} −1">−</button><input type="number" data-k="${k}" value="${v}" min="${lo}" max="${hi}" aria-label="${esc(label)}"><button type="button" data-step="${k}" data-by="1" aria-label="${esc(label)} +1">+</button>${extra}</div>`;
/** What a piece of gear does, in a line, to show under the box where it's picked. */
const gearLine = id => { const g = id && get('gear', id); return g?.text ? `<small class="ap-gtext" data-holo-g="${esc(g.id)}">${esc(brief(g.text, 220))}</small>` : ''; };
/** A short message at the bottom of the screen, in place of a browser alert. It sits above the Oracle bar when that is open. */
export function toast(text, bad = false) {
  let t = document.querySelector('.ap-toast'); if (!t) { t = document.createElement('div'); t.className = 'ap-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  const dock = document.querySelector('.apd')?.getBoundingClientRect?.(), h = globalThis.innerHeight || 0;
  t.style.bottom = dock && h && dock.top < h ? `${Math.max(16, Math.round(h - dock.top + 12))}px` : '';
  t.textContent = text; t.classList.toggle('bad', bad); t.classList.add('on'); clearTimeout(t.timer); t.timer = setTimeout(() => t.classList.remove('on'), 4200);
}

/** Plain explanations, in the site's own words, where the words come up. Each needs its rule in the packs (it links there for more). */
const HELP = {
  stats: ['stats', 'The four stats: Vigor (strength, survival, weapons), Grace (piloting, dodging, stealth), Mind (hacking, knowledge, talking people round) and Tech (repairs, drones, implants). A Challenge Roll adds one of them to your d10.'],
  health: ['health', 'Health: lost to damage and failed rolls. At 0 you roll on the Abyssal Scars table. Healing items, skills and a Settlement’s Wiredoc bring it back.'],
  energy: ['energy', 'Energy pays for hacks, implant abilities and some skills. A little comes back at the end of each cycle, but only while your Health is full.'],
  hyper: ['hyperdrive', 'Hyperdrive: charges you earn from events. Spend one to reroll any die, to hit for the most damage, or to use an ability without paying its Energy.'],
  exp: ['exp', 'EXP: earned by beating enemies (and from some events). You spend it on more Active Skills, on installing implants and on ship modules.'],
  serum: ['serum', 'Serum is the money: buying, selling, fees, bribes and paying hired crew.'],
  scraps: ['scraps', 'Scraps are salvaged parts, not money: they repair the ship and pay for modules (with EXP), and they take an inventory slot.'],
  favor: ['favor', 'Favor: how each faction sees you, one number per faction, and it can go below zero. Higher Favor opens choices, faction events and membership.'],
  affinity: ['connections', 'Affinity: how close a connection (a character you’re befriending, kept on the voyage page) is to you. Helping them raises it; at full Affinity they can join the crew.'],
  anomaly: ['anomaly-rolls', 'The Anomaly Roll (Exo-Anomaly): at the end of each cycle you roll for a twist that changes the coming cycle.'],
  scars: ['abyssal-scars', 'Abyssal Scars: at 0 Health (or the ship at 0 Hull) you roll on this table. Each scar you survive leaves a lasting mark and makes the next roll on it worse.'],
};
const help = (keys, title = 'What do these mean?') => { const rows = keys.filter(k => HELP[k] && get('rules', HELP[k][0])).map(k => `<li>${esc(HELP[k][1])} <a href="#/ap/rules/${HELP[k][0]}">More</a></li>`); return rows.length ? `<details class="ap-help"><summary>${esc(title)}</summary><ul>${rows.join('')}</ul></details>` : ''; };
/** The crew's Renown on a voyage (the Wanted expansion keeps it on the voyage), or null when the voyage has none. */
export const renownOf = v => (v?.d && v.d.renown !== undefined && Number.isFinite(Number(v.d.renown)) ? Number(v.d.renown) : null);
/** A won Combat Sim's VIG still waiting on the sheet for the next real fight against that enemy (svc 'simvig-<enemy id>', fight.js). */
export const simVigs = c => Object.entries(c?.svc || {}).filter(([k, n]) => /^simvig-/.test(k) && Number(n) > 0).map(([k, n]) => { const id = k.slice(7), e = get('enemies', id) || get('ships', id) || AP.enemies?.find(x => x.id.toLowerCase().replace(/[^a-z0-9-]/g, '-') === id); return { key: k, n: Number(n), name: e?.name || id }; });
const voyageName = (vid, fallback = '') => book.get(vid)?.d?.name || fallback || 'a voyage';
const stateTag = c => (c.state === 'dead' ? '<span class="ap-state dead">Dead</span>' : c.state === 'retired' ? '<span class="ap-state retired">Retired</span>' : '');
/** "Died on <voyage>, cycle N." / "Retired from <voyage>." for a sheet that has stopped playing; '' while alive. */
export function endLine(c) {
  if (!c || (c.state || 'alive') === 'alive') return '';
  const dead = c.state === 'dead', h = [...(c.history || [])].reverse().find(x => (dead ? /\b(die|died|death|dead)\b/i : /retire/i).test(x.what)), s = dead ? (c.scarList || []).at(-1) : null;
  const vid = s?.v || h?.v || '', vn = vid || h?.vname ? voyageName(vid, h?.vname) : '';
  return dead ? `Died${vn ? ` on ${vn}` : ''}${s ? `, cycle ${s.c}` : ''}.` : `Retired${vn ? ` from ${vn}` : ''}.`;
}

export function crewView(id, site) {
  if (!who() || who().off) { site.setTitle('Spacefarers'); site.view.innerHTML = '<section class="page ap"><h1>Spacefarers</h1><p>Sign in with your code on the <a href="#/">shelf</a> to make a Spacefarer.</p></section>'; return; }
  if (id === 'new') return make(site);
  if (id) return sheet(id, site);
  site.setTitle('Spacefarers'); const all = list().sort((a, b) => (a.state === 'alive' ? 0 : 1) - (b.state === 'alive' ? 0 : 1)), players = who().players || [], name = o => (o === 0 ? 'the DM' : players.find(p => p.id === o)?.name || 'a player');
  site.view.innerHTML = `<section class="page ap"><h1>Spacefarers</h1><p class="lede">${isDm() ? 'Everyone’s Spacefarers. You can open and change any of them.' : 'Your Spacefarers: each has their own Player Sheet. The starship is shared by the crew, on the voyage page.'}</p>
    <p><a class="btn primary" href="#/ap/crew/new">New Spacefarer</a></p>
    <ul class="ap-cards">${all.map(c => `<li class="${c.state === 'alive' ? '' : `ap-gone ${c.state}`}"><a href="#/ap/crew/${c.id}"><b>${esc(c.name || 'No name yet')} ${stateTag(c)}</b><span>${esc([get('origins', c.origin)?.name, get('roles', c.role)?.name].filter(Boolean).join(' · ') || 'Not finished')}${isDm() ? ` · ${esc(name(c.owner))}` : ''}</span>${c.state === 'alive' ? `<span>Health ${c.hp} · Energy ${c.energy} · ${c.exp} EXP · ${c.serum} Serum</span>${c.voyage && book.get(latest(c.voyage)) ? `<span>On ${esc(book.get(latest(c.voyage)).d.name || 'a voyage')}</span>` : ''}` : `<span>${esc(endLine(c))}</span>`}${c.scarList.length ? `<span>Scars: ${esc(c.scarList.map(s => s.name).filter(Boolean).join(', '))}</span>` : ''}</a></li>`).join('') || '<li class="hint">None yet.</li>'}</ul></section>`;
}

/** Making one, the book's way: name, origin (and what it lets you choose), role and one of its skills; everyone starts with Health Packs and Scraps. */
function make(site) {
  site.setTitle('New Spacefarer'); const players = who().players || [];
  site.view.innerHTML = `<section class="page ap"><h1>New Spacefarer</h1><form class="ap-make">
    <label>Name <input name="name" maxlength="60" required placeholder="Name (pronouns)"></label> ${AP.tables.some(t => t.group === 'names') ? '<button type="button" class="btn small" data-name>Roll a name</button>' : ''}
    ${help(['stats', 'serum', 'scraps', 'exp', 'hyper', 'favor'], 'New to Astroprisma? The words on a Player Sheet')}
    <h2>Origin</h2><div class="ap-pick">${AP.origins.map((o, i) => `<label class="ap-opt"><input type="radio" name="origin" value="${o.id}" ${i ? '' : 'checked'}><b>${esc(o.name)}</b>${statRow(o.stats)}<small>${esc((o.start || []).map(g => get('gear', g)?.name || g).join(', '))}</small></label>`).join('')}</div>
    <div class="ap-choices"></div>
    <h2>Role</h2><p class="hint">The role gives your skills and gear (not its stats). New players: Pilot or Medic.</p><div class="ap-pick">${AP.roles.filter(r => !r.faction).map((r, i) => `<label class="ap-opt"><input type="radio" name="role" value="${r.id}" ${i ? '' : 'checked'}><b>${esc(r.name)}</b><small>${esc(brief(r.passive || '', 120))}</small>${r.gear?.length ? `<small>Gear: ${esc(r.gear.map(g => get('gear', g)?.name || g).join(', '))}</small>` : ''}</label>`).join('')}</div>
    <h2>One active skill</h2><div class="ap-skills"></div>
    ${isDm() && players.length ? `<label>Whose is it? <select name="owner"><option value="0">Mine</option>${players.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>` : ''}
    <p class="warn" data-why hidden></p><p><button class="btn primary" data-make>Make this Spacefarer</button></p></form></section>`;
  const f = site.view.querySelector('form'), skills = () => { const r = get('roles', new FormData(f).get('role')); f.querySelector('.ap-skills').innerHTML = (r?.skills || []).map((s, i) => `<label class="ap-opt"><input type="radio" name="skill" value="${esc(s.name)}" ${i ? '' : 'checked'}><b>${esc(s.name)}</b>${md(s.text)}</label>`).join(''); };
  const choices = () => {
    const o = get('origins', new FormData(f).get('origin')), ch = choicesOf(o), box = f.querySelector('.ap-choices');
    box.innerHTML = ch.picks.length || ch.boost ? `<div class="ap-panel"><h3>${esc(o.name)}: your choices</h3>${ch.picks.map((p, k) => `<p>${esc(p.text)}</p><div class="ap-slots">${Array.from({ length: p.n }, (_, i) => `<span class="ap-pickone"><select name="pick" data-pick="${k}" aria-label="Choice ${i + 1}">${gearOpts(p.kinds, '', g => p.from.includes(g.id)).replace(/ \([^)]*\)<\/option>/g, '</option>')}</select><span data-gtext></span></span>`).join('')}</div>`).join('')}
      ${ch.boost ? `<p>+${ch.boost.by} to ${ch.boost.n} different stats:</p><p class="ap-rollbar">${Object.entries(STATS).map(([k, n]) => `<label class="tick"><input type="checkbox" name="boost" value="${k}"> ${n}</label>`).join('')}</p>` : ''}</div>` : '';
  };
  skills(); choices();
  f.addEventListener('change', e => { if (e.target.name === 'role') skills(); if (e.target.name === 'origin') choices(); if (e.target.name === 'pick') { const out = e.target.parentNode.querySelector('[data-gtext]'); if (out) out.innerHTML = gearLine(e.target.value); } });
  f.querySelector('[data-name]')?.addEventListener('click', () => { const t = AP.tables.filter(x => x.group === 'names'); const pick = t[Math.floor(Math.random() * t.length)], r = pick.rows[Math.floor(Math.random() * pick.rows.length)]; f.name.value = (r.name || r.text || '').replace(/<[^>]+>/g, '').slice(0, 60); });
  const go = f.querySelector('[data-make]');
  f.addEventListener('submit', e => {
    e.preventDefault(); if (go.disabled) return; const d = new FormData(f), o = get('origins', d.get('origin')), ch = choicesOf(o), why = f.querySelector('[data-why]');
    const picks = d.getAll('pick').filter(Boolean), boost = d.getAll('boost');
    const need = ch.picks.reduce((t, p) => t + p.n, 0), stop = m => { why.textContent = m; why.hidden = false; why.scrollIntoView({ block: 'center' }); };
    if (picks.length < need) return stop(`Pick ${need === 1 ? 'your choice' : `all ${need} choices`} for the ${o.name} first.`);
    if (new Set(picks).size < picks.length) return stop('Pick different ones: each implant only once.');
    if (ch.boost && boost.length !== ch.boost.n) return stop(`Tick exactly ${ch.boost.n} stats to raise.`);
    go.disabled = true; go.textContent = 'Making…';     // a double tap makes one, not two
    const c = startSheet({ name: d.get('name').trim(), origin: o?.id, role: d.get('role'), skill: d.get('skill'), picks, boost });
    save(c, d.get('owner') !== null ? Number(d.get('owner')) : undefined); location.hash = `#/ap/crew/${c.id}`;
  });
}

function sheet(id, site) {
  const own = one(id), copy = own ? null : copyOf(id);
  if (!own && !copy) { site.setTitle('Not found'); site.view.innerHTML = '<section class="page ap"><h1>Spacefarer not found</h1><p>That sheet hasn’t been shared with you: Spacefarers on one of your voyages show here once their player has opened their sheet.</p><p><a href="#/ap/crew">Back to the Spacefarers</a></p></section>'; return; }
  site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild; let c = own || copy; const owner = c.owner, owns = !!own && (owner === who().me.id || isDm()); site.setTitle(c.name || 'Spacefarer');
  const live = () => owns && c.state === 'alive';     // may change the sheet (a dead or retired one is a record)
  const players = [...(who().players || []), ...(who().mates || [])], ownerName = owner === 0 ? 'the DM' : players.find(p => p.id === owner)?.name || 'its player';
  const voyages = book.all('a').filter(v => v.d.g === 'astroprisma' && v.d.t === 'voyage' && !v.d.over && (v.owner === who().me.id || (v.d.who || []).includes(owner) || isDm()));
  let timer = 0, ask = '', sure = ''; const later = () => { clearTimeout(timer); timer = setTimeout(() => { c = save(c, owner); }, 500); };
  /** A line in a voyage's journal (this sheet's voyage unless another is named). */
  const note = (text, vid = c.voyage) => { const v = vid && book.get(vid); if (v) book.put({ id: newId(), kind: 'a', see: [...new Set([0, v.owner, ...(v.d.who || [])])], d: { g: 'astroprisma', t: 'note', sys: 1, v: v.id, text: String(text).slice(0, 600), c: v.d.cycle || 0 } }); };
  const commit = (c2, msg, bad = false) => { clearTimeout(timer); c = save(c2, owner); draw(); if (msg) toast(msg, bad); };
  /** The other Spacefarers on a voyage who can still play: its crew copies. */
  const mates = v => (v ? book.all('a').filter(x => x.d.g === 'astroprisma' && x.d.t === 'pc' && idsOf(v).includes(x.d.v)).map(x => x.d.ch).filter(x => x && x.id !== c.id && (x.state || 'alive') === 'alive') : []);
  const nm = () => c.name || 'A Spacefarer';
  const draw = () => {
    const mine = live(), o = get('origins', c.origin), r = get('roles', c.role), slots = memorySlots(c), ar = armorOf(c), bonus = statBonus(c), used = invSlots(c), v = c.voyage && book.get(latest(c.voyage)), top = maxHealth(c), less = maxHealthFrom(c);
    const jsheet = AP.art.find(a => a.set === 'journal' && /player sheet/i.test(a.name)), price = skillCost(), ms = mates(v);
    const choiceRows = choicesOf(o).picks.filter(p => c.inv.some(x => !x.id && x.name === p.text));
    const two = (k, first, again) => `<button type="button" class="btn small ${k === 'del' ? 'danger' : ''}" data-two="${k}">${sure === k ? again : first}</button>${sure === k ? ' <button type="button" class="btn small" data-two="">Keep it</button>' : ''}`;
    root.innerHTML = `<section class="page ap ap-sheet"><p class="ap-crumb"><a href="#/ap/crew">Spacefarers</a>${v ? ` · <a href="#/ap/v/${v.id}">${esc(v.d.name || 'Voyage')}</a>` : ''}</p>
      <header class="ap-head ap-sheethead">${jsheet ? `<a class="ap-papersheet" href="#/ap/tokens" title="The paper Player Sheet, to print">${img(jsheet, '', 'The paper Player Sheet')}</a>` : ''}<input class="ap-title" data-k="name" value="${esc(c.name)}" placeholder="Name" aria-label="Name" ${mine ? '' : 'disabled'}><span>${esc([o?.name, r?.name].filter(Boolean).join(' · '))}</span>${stateTag(c)}${c.scars ? `<span class="ap-scars">Abyssal Scars: ${c.scars}</span>` : ''}</header>
      <p class="ap-onvoyage">${v ? `On voyage: <a href="#/ap/v/${v.id}">${esc(v.d.name || 'Voyage')}</a>${renownOf(v) !== null ? ` · <span class="ap-renown" title="The crew’s Renown on this voyage: hunters and some shops look at it">Renown <b>${renownOf(v)}</b></span>` : ''}` : c.state === 'alive' ? `Not on a voyage.${mine && voyages.length ? ' <button type="button" class="btn small" data-govoyage>Pick a voyage</button>' : ''}` : ''}</p>
      ${c.state === 'dead' ? `<p class="ap-gonebox dead"><b>Dead.</b> ${esc(endLine(c))} The sheet is kept as a record: it can’t be changed or put on a voyage.${isDm() && owns ? ` ${two('undead', 'Undo this death (DM)', 'Really bring them back?')}` : ''}</p>` : ''}
      ${c.state === 'retired' ? `<p class="ap-gonebox retired"><b>Retired.</b> ${esc(endLine(c))} A retired Spacefarer doesn’t play: no moves, fights or shopping.${owns ? ' <button type="button" class="btn small" data-unretire>Come out of retirement</button>' : ''}</p>` : ''}
      ${owns ? '' : `<p class="ap-readonly">You’re looking at ${esc(c.name || 'this Spacefarer')}’s sheet as the crew sees it. Only ${esc(ownerName)} can change it${isDm() ? '' : ' (or the site’s DM)'}; ask them in the journal or the table chat.</p>`}
      <fieldset ${mine ? '' : 'disabled'}>
      <div class="ap-panel"><h2>System control</h2><div class="ap-nums">${num('hp', Math.min(c.hp, top), 0, top, 'Health', top !== LIMIT.max ? `<small class="ap-bonus">of ${top}</small>` : '')}${num('energy', c.energy, 0, LIMIT.max, 'Energy')}
        ${c.armorHand ? num('armor', c.armor, 0, 99, 'Armor') : `<span class="ap-num ap-armor"><span>Armor</span><b>${ar.total}</b></span>`}${num('hyper', c.hyper, 0, LIMIT.hyper, 'Hyperdrive')}${num('exp', c.exp, 0, 9999, 'EXP')}${num('serum', c.serum, 0, 99999, 'Serum')}${num('scraps', c.scraps, 0, 99999, 'Scraps')}</div>
        ${less.length ? `<p class="hint">Most Health ${top}: ${esc(less.map(([n, by]) => `${n} ${by > 0 ? '+' : ''}${by}`).join(', '))}.</p>` : ''}
        <p class="hint ap-armorfrom">${c.armorHand ? `Armor set by hand (the gear gives ${ar.total}).` : ar.from.length ? `Armor from ${esc(ar.from.map(([n, a]) => `${n} ${a > 0 ? '+' : ''}${a}`).join(', '))}. Only one armor set counts.` : 'Armor comes from the gear you carry: none yet.'}
          <label class="tick"><input type="checkbox" data-armorhand ${c.armorHand ? 'checked' : ''}> Set it by hand</label></p>
        ${help(['health', 'energy', 'hyper', 'exp', 'serum', 'scraps'])}
        <div class="ap-nums stats">${Object.entries(STATS).map(([k, n]) => num(`stats.${k}`, c.stats[k], -9, 20, n, bonus[k] ? `<small class="ap-bonus">+${bonus[k]} from implants</small>` : '')).join('')}</div>
        ${simVigs(c).length ? `<p class="hint ap-simvig">From the Combat Sim, for the next real fight: ${esc(simVigs(c).map(s => `+${s.n} VIG against ${s.name}`).join(', '))}.</p>` : ''}
        ${help(['stats'], 'What are the stats for?')}
        <h3>Favor</h3><div class="ap-nums ap-favor">${(() => { const bt = betrayedOf(c); return FACTIONS.map(f => num(`favor.${f}`, c.favor[f], -99, bt.includes(f) ? BETRAY_CAP() : 99, get('factions', f)?.name || f, '', `${img(art('faction', f), 'ap-favbadge', '')}${esc(get('factions', f)?.name || f)}${bt.includes(f) ? ' <small>(betrayed: at most −1)</small>' : ''}`)).join(''); })()}</div>
        ${help(['favor'], 'What is Favor?')}
        <label>Member of <select data-k="joined"><option value="">No faction</option>${FACTIONS.map(f => { const need = joinFavor(f), ok = c.favor[f] >= need || c.joined === f; return `<option value="${f}" ${c.joined === f ? 'selected' : ''} ${ok ? '' : 'disabled'}>${esc(get('factions', f)?.name || f)}${ok ? '' : ` (needs Favor ${need})`}</option>`; }).join('')}</select></label>
        ${c.joined && c.favor[c.joined] < joinFavor(c.joined) ? `<p class="warn">Favor with ${esc(get('factions', c.joined)?.name || c.joined)} is below ${joinFavor(c.joined)}: the book says members who drop below it are expelled. <button type="button" class="btn small" data-leave>Leave the faction</button></p>` : ''}
        <p class="hint">You join a faction by playing its first event, on <a href="#/ap/factions">its faction page</a>, once your Favor is high enough.</p>
        <h3>Status conditions <small>turns left</small></h3><div class="ap-nums">${STATUS.map(s => num(`status.${s}`, c.status[s], 0, 99, get('statuses', s)?.name || s[0].toUpperCase() + s.slice(1))).join('')}</div>
        <h3>Challenge Roll <small>your d10 + stat against a Challenge die d10 + theirs; higher wins, a tie fails</small></h3>
        <p class="ap-rollbar"><label class="ap-num"><span>Their stat</span><input type="number" data-against value="0" min="-9" max="20"></label>${Object.entries(STATS).map(([k, n]) => `<button type="button" class="btn small" data-chal="${k}">${n}</button>`).join('')}</p><p class="ap-out" aria-live="polite"></p></div>
      <div class="ap-panel"><h2>Weapons <small>at most 2, each with 2 mods</small></h2>${[0, 1].map(i => { const w = c.weapons[i] || { id: '', mods: [] }; return `<div class="ap-weapon"><select data-w="${i}" aria-label="Weapon ${i + 1}">${gearOpts(['ranged', 'melee'], w.id)}</select>${w.id && get('gear', w.id)?.dmg ? `<span class="ap-cost">${esc(get('gear', w.id).dmg)}</span>` : ''}${[0, 1].map(j => `<select data-wm="${i}.${j}" ${w.id ? '' : 'disabled'} aria-label="Mod ${j + 1}">${gearOpts(['mod'], w.mods[j], g => fitsMod(g, w.id))}</select>`).join('')}</div>`; }).join('')}
        <p class="hint">Fitting a weapon, mod, hack, drone or implant from the inventory takes it out of the inventory; taking one off puts it back.</p>
        <h2>Memory slots <small>hacks and drones; ${slots} of 6 open${slots < 6 ? ' (some implants open more)' : ''}</small></h2><div class="ap-slots">${[0, 1, 2, 3, 4, 5].map(i => `<span class="ap-pickone"><select data-mem="${i}" ${i < slots ? '' : 'disabled'} aria-label="Memory slot ${i + 1}">${gearOpts(['hack', 'master', 'drone'], c.memory[i])}</select>${gearLine(c.memory[i])}</span>`).join('')}</div>
        <h2>Cybertech <small>at most 6, installed at a Settlement’s Wiredoc (pay its EXP there, in the Market)</small></h2><div class="ap-slots">${[0, 1, 2, 3, 4, 5].map(i => `<span class="ap-pickone"><select data-cy="${i}" aria-label="Implant ${i + 1}">${gearOpts(['cyber'], c.cyber[i])}</select>${gearLine(c.cyber[i])}</span>`).join('')}</div></div>
      <div class="ap-panel"><h2>Inventory <small class="${used > LIMIT.inv ? 'over' : ''}">${used} of ${LIMIT.inv} slots used</small></h2><p class="hint">Copies of a thing share one slot${c.scraps ? ', and Scraps take one' : ''}.</p>
        ${choiceRows.map(p => `<div class="ap-choice"><p><b>Still to choose:</b> ${esc(p.text)}</p><p class="ap-add">${Array.from({ length: p.n }, (_, i) => `<span class="ap-pickone"><select data-choose="${esc(p.text)}" aria-label="Choice ${i + 1}">${gearOpts(p.kinds, '', g => p.from.includes(g.id)).replace(/ \([^)]*\)<\/option>/g, '</option>')}</select><span data-gtext></span></span>`).join('')}<button type="button" class="btn small primary" data-chosen="${esc(p.text)}">${p.installed ? 'Install these' : 'Take these'}</button></p></div>`).join('')}
        <ul class="ap-inv">${c.inv.map((x, i) => { const g = get('gear', x.id); if (!g && choiceRows.some(p => p.text === x.name)) return ''; return `<li ${cardAttrs(g)}${x.n > 1 ? ` data-holo-n="${Number(x.n) || 1}"` : ''}><input type="number" min="1" max="99" data-in="${i}" value="${x.n}" aria-label="How many ${esc(g?.name || x.name)}"><span class="ap-icard-name">${g ? `<a href="#/ap/gear/${x.id}">${esc(g.name)}</a>` : esc(x.name)}${g && effectOf(g)?.to ? ` <small class="hint">${esc(effectOf(g).dice)}${effectOf(g).stat ? ` + ${effectOf(g).stat.toUpperCase()}` : ''} ${effectOf(g).to === 'hp' ? 'Health' : 'Energy'}</small>` : ''}</span>
          <span class="ap-invbtns">${usable(g) ? `<button type="button" class="btn small" data-use="${i}">Use</button>` : ''}${ms.length ? `<button type="button" class="btn small" data-giveone="${i}">Give…</button>` : ''}${v ? `<button type="button" class="btn small" data-tocargo="${i}" title="Into the ship’s Cargo Hold">To Cargo</button>` : ''}<button type="button" class="btn small" data-drop="${i}" title="Drop one">Drop</button></span>${cardFace(g)}</li>`; }).join('')}</ul>
        ${used > LIMIT.inv ? `<p class="warn">That’s more than ${LIMIT.inv} slots: drop something${v ? ' or move it to the ship’s Cargo Hold' : ''}.</p>` : ''}
        <p class="ap-add"><select data-addg aria-label="Gear">${gearOpts(['item', 'narco', 'armor', 'quest', 'ranged', 'melee', 'mod', 'cyber', 'hack', 'drone', 'module'], '')}</select><input data-addn placeholder="…or type a thing" aria-label="Thing"><button type="button" class="btn small" data-add>Add</button></p>
        ${v && ms.length ? `<div class="ap-give"><h3>Give to a crewmate</h3><div class="ap-giverow">
          <label>To <select data-giveto>${ms.map(m => `<option value="${esc(m.id)}">${esc(m.name || 'A Spacefarer')}</option>`).join('')}</select></label>
          <label>Thing <select data-giveitem><option value="">Nothing</option>${c.inv.map((x, i) => `<option value="${i}">${esc(get('gear', x.id)?.name || x.name)} (${x.n})</option>`).join('')}</select></label>
          <label>How many <input type="number" data-given min="1" max="99" value="1"></label>
          <label>Serum <input type="number" data-gives min="0" max="${c.serum}" value="0"></label>
          <label>Scraps <input type="number" data-givesc min="0" max="${c.scraps}" value="0"></label>
          <button type="button" class="btn small primary" data-give>Give</button></div>
          <p class="hint">It leaves this sheet now and lands on theirs the next time their page is open.</p></div>` : v ? '<p class="hint">No one else on this voyage to give things to yet.</p>' : ''}</div>
      <div class="ap-panel"><h2>Role and skills <small>${c.skills.length} of ${LIMIT.skills}</small></h2><p>${r ? `<a href="#/ap/role/${r.id}">${esc(r.name)}</a>` : 'No role'}${r?.passive ? `: ${md(r.passive).replace(/<\/?p>/g, ' ')}` : ''}</p>
        ${(r?.skills || []).map(s => { const has = c.skills.includes(s.name), short = c.skills.length && c.exp < price; return `<div class="ap-skill ${has ? 'has' : ''}"><b>${esc(s.name)}</b>${s.cost && cost(s.cost) ? ` <span class="ap-cost">${esc(cost(s.cost))}</span>` : ''} ${has ? '<span class="ap-tick">known</span>' : c.skills.length < LIMIT.skills ? `<button type="button" class="btn small ${short ? 'ap-short' : ''}" data-learn="${esc(s.name)}">${c.skills.length ? `Learn (${price} EXP)` : 'Learn (free)'}</button>${short ? ` <small class="hint">needs ${price} EXP, has ${c.exp}</small>` : ''}` : ''}${has && c.skills.length > 1 ? ` <button type="button" class="btn small" data-forget="${esc(s.name)}" title="Undo: gives back ${price} EXP">Forget</button>` : ''}${md(s.text)}</div>`; }).join('')}
        <p class="hint">The first skill is free; each one after costs ${price} EXP. Each can be used once per cycle.</p></div>
      <div class="ap-panel"><h2>Voyage</h2><select data-k="voyage" aria-label="Voyage" ${c.state === 'alive' ? '' : 'disabled'}><option value="">Not on a voyage</option>${voyages.map(v2 => `<option value="${v2.id}" ${(ask && ask !== '-' ? ask : ask === '-' ? '' : c.voyage) === v2.id ? 'selected' : ''}>${esc(v2.d.name || 'A voyage')}</option>`).join('')}</select>${v ? ` <a href="#/ap/v/${c.voyage}">Open it</a>` : ''}
        ${ask && v ? `<div class="ap-confirm" role="group" aria-label="Change voyage"><p>${ask === '-' ? `Leave ${esc(v.d.name || 'this voyage')}?` : `Leave ${esc(v.d.name || 'this voyage')} and join ${esc(voyageName(ask))}?`}</p><button type="button" class="btn small primary" data-vyes>${ask === '-' ? 'Yes, leave it' : 'Yes, move'}</button> <button type="button" class="btn small" data-vno>Stay on ${esc(v.d.name || 'this voyage')}</button></div>` : ''}
        <p class="hint">A Spacefarer flies one voyage at a time, and their gear, Health and money go with them.</p>
        ${help(['affinity', 'anomaly'], 'Words you’ll meet on the voyage')}
        <h2>Abyssal Scars <small>${c.scars}</small></h2>
        ${c.scarList.length ? `<ul class="ap-scarlist">${c.scarList.map(s => { const row = scarRow(s.n); return `<li><b>${esc(s.name || row?.name || 'Abyssal Scar')}</b>${row?.text ? `: ${esc(brief(row.text, 240))}` : ''} <small class="hint">cycle ${s.c}${s.v ? `, ${esc(voyageName(s.v))}` : ''}</small></li>`; }).join('')}</ul>` : ''}
        ${c.scars > c.scarList.length ? `<p class="hint">${c.scarList.length ? `${c.scars - c.scarList.length} more` : `${c.scars}`} from before the sheet kept their names.</p>` : c.scars ? '' : '<p class="hint">None yet.</p>'}
        <div class="ap-nums">${num('scars', c.scars, 0, 99, 'Abyssal Scars (count)')}</div>
        ${help(['scars'], 'What are Abyssal Scars?')}
        <h2>History</h2>${c.history.length ? `<ol class="ap-history" reversed>${[...c.history].reverse().map(h => `<li><small>${esc(new Date(h.at).toLocaleDateString())}</small> ${esc(h.what)}${h.vname && !h.what.includes(h.vname) ? ` <small>(${esc(h.vname)})</small>` : ''}</li>`).join('')}</ol>` : '<p class="hint">Nothing yet: voyages joined and left, scars and more are written here.</p>'}
        <h2>Looks</h2><textarea data-k="look" rows="3" aria-label="Looks">${esc(c.look)}</textarea><h2>Backstory</h2><textarea data-k="story" rows="5" aria-label="Backstory">${esc(c.story)}</textarea><h2>Notes</h2><textarea data-k="notes" rows="5" aria-label="Notes">${esc(c.notes)}</textarea></div>
      </fieldset>${owns ? `<p class="ap-sheetend">${c.state === 'alive' ? `${two('retire', 'Retire this Spacefarer', `Really retire ${esc(nm())}? Yes, retire`)} ` : ''}${two('del', 'Delete this Spacefarer', 'Really delete? This can’t be undone')}</p>` : ''}</section>`;
  };
  const setK = (k, v) => { const [a, b] = k.split('.'); if (b) c[a][b] = v; else c[a] = v; };
  const getK = k => { const [a, b] = k.split('.'); return b ? c[a][b] : c[a]; };
  draw();
  if (!owns) { const at = location.hash, stop = book.listen(() => { if (location.hash !== at) return stop(); const again = copyOf(id); if (again) { c = again; draw(); } }); return; }
  /** Swaps what's in a slot: the new one comes out of the inventory when it's there, the old one goes back. */
  const swap = (oldId, newId2) => { if (oldId === newId2) return; if (newId2) takeInv(c, newId2); const g = get('gear', oldId); if (g) addInv(c, g) || c.inv.push({ id: g.id, name: g.name, n: 1 }); };
  /** A number from a box, kept inside the box's own limits (no negative Scraps, no Health above the most). */
  const boxNum = el => { let n = Math.round(Number(el.value) || 0); if (el.min !== '') n = Math.max(Number(el.min), n); if (el.max !== '') n = Math.min(Number(el.max), n); return n; };
  /** Onto another voyage (or none): a line in the sheet's history and in both voyages' journals. */
  const moveTo = nv => {
    const old = c.voyage && book.get(latest(c.voyage)), to = nv && book.get(nv); ask = '';
    let c2 = { ...c, voyage: to ? to.id : '' };
    if (old) { c2 = addHistory(c2, to ? `Left ${old.d.name || 'a voyage'} to join ${to.d.name || 'another voyage'}` : `Left ${old.d.name || 'a voyage'}`, old); note(to ? `${nm()} left the voyage to join ${to.d.name || 'another voyage'}.` : `${nm()} left the voyage.`, old.id); }
    if (to) { c2 = addHistory(c2, `Joined ${to.d.name || 'a voyage'}`, to); note(`${nm()} joined the voyage${old ? ` from ${old.d.name || 'another voyage'}` : ''}.`, to.id); }
    commit(c2, to ? `${nm()} is now on ${to.d.name || 'the voyage'}.` : `${nm()} left the voyage.`);
  };
  root.addEventListener('input', e => { const k = e.target.dataset.k; if (!k || !live() || e.target.tagName === 'SELECT') return; setK(k, e.target.type === 'number' ? boxNum(e.target) : e.target.value); later(); });
  root.addEventListener('change', e => {
    const d = e.target.dataset; if (!live()) return;
    if (d.k === 'voyage') { const nv = e.target.value; if (nv === c.voyage) { ask = ''; return draw(); } if (c.voyage && book.get(latest(c.voyage))) { ask = nv || '-'; draw(); const box = root.querySelector('.ap-confirm'); box?.scrollIntoView({ block: 'center', behavior: 'smooth' }); box?.querySelector('[data-vyes]')?.focus({ preventScroll: true }); toast(ask === '-' ? 'Leave the voyage? Answer under the voyage picker.' : 'Change voyage? Answer under the voyage picker: Yes, move.'); return; } return moveTo(nv); }
    if (d.k === 'joined') { c.joined = e.target.value; c = save(c, owner); draw(); return; }
    if (d.k && e.target.type === 'number') { e.target.value = getK(d.k); return; }
    if (d.choose !== undefined) { const out = e.target.parentNode.querySelector('[data-gtext]'); if (out) out.innerHTML = gearLine(e.target.value); return; }
    if (d.armorhand !== undefined) { c.armorHand = e.target.checked; if (c.armorHand) c.armor = armorOf(c).total; }
    else if (d.w !== undefined) { const g = get('gear', e.target.value), old = c.weapons[+d.w]; swap(old?.id || '', g?.id || ''); c.weapons[+d.w] = { id: g?.id || '', name: g?.name || '', mods: (old?.mods || []).filter(m => g && fitsMod(get('gear', m), g.id)) }; for (const m of old?.mods || []) if (!c.weapons[+d.w].mods.includes(m)) swap(m, ''); c.weapons = c.weapons.filter(w => w?.id); }
    else if (d.wm !== undefined) { const [i, j] = d.wm.split('.').map(Number), w = c.weapons[i]; if (!w) return; if (e.target.value && w.mods.includes(e.target.value) && w.mods[j] !== e.target.value) { toast('A weapon can’t take the same mod twice.', true); return draw(); } swap(w.mods[j] || '', e.target.value); w.mods[j] = e.target.value; w.mods = w.mods.filter(Boolean); }
    else if (d.mem !== undefined) { swap(c.memory[+d.mem] || '', e.target.value); c.memory[+d.mem] = e.target.value; c.memory = c.memory.filter(Boolean); }
    else if (d.cy !== undefined) { if (e.target.value && c.cyber.includes(e.target.value) && c.cyber[+d.cy] !== e.target.value) { toast('Each implant only once.', true); return draw(); } swap(c.cyber[+d.cy] || '', e.target.value); c.cyber[+d.cy] = e.target.value; c.cyber = c.cyber.filter(Boolean); c.memory = c.memory.slice(0, memorySlots(c)); c.hp = Math.min(c.hp, maxHealth(c)); }
    else if (d.in !== undefined) { const n = Math.round(Number(e.target.value)); if (!(n >= 1)) { toast('At least 1: use Drop to take one away.', true); return draw(); } c.inv[+d.in].n = Math.min(99, n); }
    else return;
    c = save(c, owner); draw();
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    // the two-step buttons: the first press asks, the second does it; "Keep it" (or any other button) forgets the question
    if (d.two !== undefined) {
      if (!d.two || sure !== d.two) { sure = d.two; return draw(); }
      sure = ''; const v = c.voyage && book.get(latest(c.voyage));
      if (d.two === 'del') { cloud.remove(c.id); if (book.get(`apc${c.id}`)) book.remove(`apc${c.id}`, { undo: false }); location.hash = '#/ap/crew'; return; }
      if (d.two === 'retire' && c.state === 'alive') { note(`${nm()} retired.`); return commit(addHistory({ ...c, state: 'retired' }, 'Retired', v), `${nm()} retired.`); }
      if (d.two === 'undead' && c.state === 'dead' && isDm()) { note(`The DM undid ${nm()}’s death.`); return commit(addHistory({ ...c, state: 'alive' }, 'The DM undid the death', v), `${nm()} is alive again.`); }
      return;
    }
    sure = '';
    if (d.unretire !== undefined && c.state === 'retired') { note(`${nm()} came out of retirement.`); return commit(addHistory({ ...c, state: 'alive' }, 'Came out of retirement', c.voyage && book.get(latest(c.voyage))), `${nm()} is back.`); }
    if (!live()) return;
    if (d.govoyage !== undefined) { const s = root.querySelector('select[data-k="voyage"]'); s?.scrollIntoView({ block: 'center' }); s?.focus(); return; }
    if (d.vno !== undefined) { ask = ''; return draw(); }
    if (d.vyes !== undefined) { if (!ask) return; b.disabled = true; return moveTo(ask === '-' ? '' : ask); }
    if (d.step) { const k = d.step, lim = b.parentNode.querySelector('input'); setK(k, Math.max(Number(lim.min), Math.min(Number(lim.max), (Number(getK(k)) || 0) + Number(d.by)))); lim.value = getK(k); later(); }
    if (d.chal) { const theirs = Number(root.querySelector('[data-against]')?.value) || 0, mine2 = statOf(c, d.chal), r = challenge(mine2, theirs), out = root.querySelector('.ap-out');
      out.innerHTML = `<b class="${r.win ? 'ap-win' : 'ap-lose'}">${r.win ? 'Success' : 'Failure'}</b> ${esc(STATS[d.chal])}: your d10 ${r.a} + ${mine2} = ${r.a + mine2} against the Challenge die ${r.b} + ${theirs} = ${r.b + theirs}${r.a + mine2 === r.b + theirs ? ' (a tie fails)' : ''}.`; }
    if (d.drop !== undefined) { const x = c.inv[+d.drop]; if (!x) return; x.n -= 1; if (x.n < 1) c.inv.splice(+d.drop, 1); commit(c, `Dropped one ${get('gear', x.id)?.name || x.name}.`); }
    if (d.use !== undefined) {
      const r = useItem(c, +d.use); if (r.why) return toast(r.why, true); b.disabled = true;
      commit(r.c, r.text); note(r.text);
      // in a fight, the fight's own Health goes up too (or the fight would put the old Health back on the sheet)
      const v = c.voyage && book.get(latest(c.voyage)), row = r.to === 'hp' && r.gained > 0 && v?.d?.fight?.on ? (v.d.fight.list || []).find(x => x.k === 'pc' && x.ref === c.id) : null;
      if (row) import('./table.js').then(t => t.sendAct(v, { op: 'fight', do: 'heal', id: row.id, n: r.gained, name: c.name || '' }, ''));
    }
    if (d.giveone !== undefined) { const s = root.querySelector('[data-giveitem]'); if (!s) return; s.value = d.giveone; const x = c.inv[+d.giveone], n = root.querySelector('[data-given]'); if (n && x) { n.max = x.n; n.value = Math.min(Number(n.value) || 1, x.n); } s.closest('.ap-give')?.scrollIntoView({ block: 'center' }); root.querySelector('[data-giveto]')?.focus(); return; }
    if (d.give !== undefined) {
      const v = c.voyage && book.get(latest(c.voyage)), to = root.querySelector('[data-giveto]')?.value, m = mates(v).find(x => x.id === to); if (!v || !m) return toast('Pick who gets it.', true);
      const iv = root.querySelector('[data-giveitem]').value, x = iv === '' ? null : c.inv[+iv], n = Math.round(Number(root.querySelector('[data-given]').value) || 0);
      const serum = Math.round(Number(root.querySelector('[data-gives]').value) || 0), scraps = Math.round(Number(root.querySelector('[data-givesc]').value) || 0), xname = x ? get('gear', x.id)?.name || x.name : '';
      if (x && (n < 1 || n > x.n)) return toast(`${nm()} has ${x.n} ${xname}: give 1 to ${x.n}.`, true);
      if (serum < 0 || scraps < 0) return toast('Give 0 or more, not less.', true);
      if (serum > c.serum) return toast(`${nm()} has only ${c.serum} Serum.`, true);
      if (scraps > c.scraps) return toast(`${nm()} has only ${c.scraps} Scraps.`, true);
      if (!x && !serum && !scraps) return toast('Pick a thing, or some Serum or Scraps, to give.', true);
      b.disabled = true;
      const item = x ? { id: x.id, name: xname, n } : null, c2 = JSON.parse(JSON.stringify(c));
      if (x) { const y = c2.inv[+iv]; y.n -= n; if (y.n < 1) c2.inv.splice(+iv, 1); } c2.serum -= serum; c2.scraps -= scraps;
      const text = `${nm()} gave ${andList(giftWords({ item, serum, scraps }))} to ${m.name || 'a crewmate'}.`;
      import('./table.js').then(t => { t.sendAct(v, { op: 'give', to: m.id, from: c.id, item, serum, scraps }, text); commit(c2, text); }).catch(() => { b.disabled = false; toast('That didn’t go through: try again.', true); });
    }
    if (d.tocargo !== undefined) { const v = book.get(latest(c.voyage)), cargo = v?.d.ship?.cargo || []; if (!v) return; if (cargo.length >= 6) return toast('The Cargo Hold is full (6).', true);
      const r = toCargo(c, +d.tocargo); if (!r.item) return; const text = `${nm()} put ${r.item.n > 1 ? `${r.item.n} × ` : ''}${r.item.name} in the Cargo Hold.`;
      if (book.mine(v)) book.put({ id: v.id, kind: 'a', see: [...new Set([0, v.owner, ...(v.d.who || [])])], d: { ...v.d, ship: { ...v.d.ship, cargo: [...cargo, r.item] }, log: [...(v.d.log || []), { c: v.d.cycle || 0, s: v.d.s || 0, h: v.d.at || 0, text, at: Date.now() }].slice(-400) } });
      else import('./table.js').then(t => t.sendAct(v, { op: 'cargo', add: r.item }, text));
      commit(r.c, text); }
    if (d.add !== undefined) { const g = get('gear', root.querySelector('[data-addg]').value), t = root.querySelector('[data-addn]').value.trim(); if (!g && !t) return toast('Pick a piece of gear or type a thing first.', true); if (!addInv(c, g || { name: t })) return toast(`The inventory is full (${LIMIT.inv} slots): nothing added.`, true); commit(c, `Added ${g?.name || t} to the inventory.`); }
    if (d.chosen !== undefined) { const p = choicesOf(get('origins', c.origin)).picks.find(x => x.text === d.chosen), ids = [...root.querySelectorAll('[data-choose]')].filter(s => s.dataset.choose === d.chosen).map(s => s.value).filter(Boolean);
      if (!p || ids.length < p.n || new Set(ids).size < ids.length) return toast(`Pick ${p?.n || ''} different ones.`, true);
      const put = [], carried = [];
      for (const gid of ids) { const g = get('gear', gid); if (p.installed && g.kind === 'cyber' && c.cyber.length < LIMIT.cyber) { c.cyber.push(gid); put.push(g.name); } else if (addInv(c, g)) carried.push(g.name); }
      c.inv = c.inv.filter(x => !(!x.id && x.name === p.text)); commit(c, [put.length ? `Installed ${andList(put)}.` : '', carried.length ? `Put ${andList(carried)} in the inventory.` : ''].filter(Boolean).join(' ') || 'Nothing fitted: the inventory is full.'); }
    if (d.learn !== undefined) { const r = learnSkill(c, d.learn); if (r.why) return toast(r.why, true); if (!r.price && r.c === c) return; commit(r.c, r.price ? `Learned ${d.learn} for ${r.price} EXP (${r.c.exp} left).` : `Learned ${d.learn}.`); }
    if (d.forget !== undefined) { if (!c.skills.includes(d.forget) || c.skills.length < 2) return; commit({ ...c, skills: c.skills.filter(s => s !== d.forget), exp: c.exp + skillCost() }, `Forgot ${d.forget}: ${skillCost()} EXP back.`); }
    if (d.leave !== undefined) commit({ ...c, joined: '' }, 'Left the faction.');
  });
}
