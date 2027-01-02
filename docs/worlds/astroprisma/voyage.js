// Voyages: a game of Astroprisma. One saved thing (kind 'a', t 'voyage') holds the star map, the shared starship, the hired crew,
// connections, quests and the journal; it belongs to whoever runs it: the game master, or in a voyage without one, the captain.
// With a game master, what a roll finds first goes to a second thing only they see (t 'gm'), until they show it to the crew.
// Players write their own journal lines (t 'note'), and their Spacefarers' sheets come as copies (t 'pc', crew.js).
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { AP, get, md, long, FACTIONS, STATS, GEAR } from './data.js';
import { rollChain, chainHtml, chainFavor } from './chain.js';
import { mapSvg, near, ringOf, toward } from './map.js';
import { fightPanel, fightEvents, startFight } from './fight.js';
import * as F from './fight.js';
import { remember, sendAct, actsFor, tidyActs, crewAdds, holdsVoyage, lease, waiting, latest, successors, idsOf, lastSeen, AWAY, setWait, stillReading, myWait, beat as hereBeat } from './table.js';
import { roll, challenge } from './dice.js';
import { SLOTS, slotted, startProblem, layout, buildHtml, hangarHtml, pay, fitsSlot, actionDice, hyperName, hyperPrice, canHyperlight, fuelPrice, buildSay, buildPreview, buildTip, intoOpts, buyInfo } from './starship.js';
import { cardAttrs, cardFace } from './vibe.js';
import { one, save, fresh as sheet, canRecruit, toast } from './crew.js';
import * as CR from './crew.js';
import { dockColor, safeColor, COLORS as CHAT } from './oracle.js';
import * as CM from './campaign.js';
import * as EX from './expand.js';
import * as BN from './banner.js';
import { scarOnSheet, scarMarks as scarMarksOf, rowOffers, effectText, laterText, needProblem, applyEffect, fieldEffect, isEmpty, both, empty } from './effects.js';
import { hangarOp } from './starship.js';
import { shareShip, shipMapPart } from './shipmap.js';
import { hexArtSelect, hexStyles, mapStyle, styleSample } from './art.js';
import { showHolo, placeHolo, hideHolo, holoAt, holoFits } from './holo.js';
import { zonesOf, turf } from './zones.js';
import { HEX_RGB, FACTION_HEX, rulerOf } from './art.js';
/** The faction overlay is each viewer's own choice (kept on this device). */
const overlayOn = () => { try { return localStorage.getItem('ap.factionOverlay') === '1'; } catch { return false; } };
const ZONE_COLOR = (v = null) => Object.fromEntries([...FACTIONS.flatMap(f => [[f, HEX_RGB[FACTION_HEX[f]]], [`${f}:name`, get('factions', f)?.name || f]]), ['neutral', '#c8ccd6'], ['neutral:name', 'Contested: neutral'], ...(BN.founded(v) ? [['banner', BN.colourOf(v)], ['banner:name', BN.bn(v).name || 'Your faction']] : [])]);
/** The map's faction zones for system s of a voyage, from what this viewer sees. */
function zonesFor(v, seen, s, type) {
  const d = v.d, campaign = d.kind === 'campaign', str = {};
  if (campaign) for (const y of (d.sys || []).slice(0, s + 1)) for (const f of FACTIONS) str[f] = Math.max(str[f] || 0, Number(y.str?.[f]) || 0);
  const hand = Object.fromEntries(Object.entries(d.claims || {}).filter(([k]) => k.startsWith(`${s}:`)).map(([k, f]) => [Number(k.split(':')[1]), f]));
  const z = zonesOf({ seen, hand, str, campaign, bases: type?.bases || [], barriers: type?.barriers || [] });
  for (const l of BN.ownHere(v, s)) if (z) z[l.h] = 'banner';      // the crew's own faction (The Sixth Banner): its locations in its colour
  return z;
}
const overlayBar = (zones, runs, v) => { const on = overlayOn(), t = turf(zones || {}), colors = ZONE_COLOR(v);
  return `<div class="ap-overlaybar"><button type="button" class="ap-switch ${on ? 'on' : ''}" data-overlay role="switch" aria-checked="${on}"><span></span>Faction overlay</button>
    ${on ? `<span class="ap-zlegend">${FACTIONS.map(f => `<span title="${esc(colors[`${f}:name`])}"><i style="background:${colors[f]}"></i>${esc(colors[`${f}:name`].replace(/ (Sector|Syndicate|Arch)$/, ''))} ${t[f] || 0}</span>`).join('')}${Object.values(zones || {}).includes('neutral') ? `<span><i style="background:${colors.neutral}"></i>Contested</span>` : ''}${colors.banner ? `<span title="${esc(colors['banner:name'])}"><i style="background:${colors.banner}"></i>${esc(colors['banner:name'])} ${BN.ownHere(v).length}</span>` : ''}</span>
      <small class="hint">Each faction’s Settlements${runs ? ', and in Campaign Mode the zones its Strength gives (book p.133). Set any hex by hand on its panel.' : ', and in Campaign Mode the zones its Strength gives.'}</small>` : ''}</div>`; };

const me = () => cloud.who()?.me.id ?? 0;
/** The hexes the ship may move to from where it is in system s: the neighbours, never a Barrier. */
const movable = (v, s = v.d.s || 0) => { const bar = get('systems', v.d.sys?.[s]?.type)?.barriers || []; return near(v.d.at || 0).filter(n => !bar.includes(n)); };
const GIFT_WORD = { hp: 'Health', energy: 'Energy', exp: 'EXP', serum: 'Serum', scraps: 'Scraps', hyper: 'Hyperdrive' };
/** A game master's gift of one item for a crewmate's sheet (their page takes it: crew.js takeGifts; it waits while their inventory is full). */
export const giftOf = (to, gearId, n = 1) => ({ id: newId(), to, from: '', item: { id: gearId, n }, serum: 0, scraps: 0, add: null, favor: null, at: Date.now() });
/** Somewhere people talk (a Settlement, someone met, an encounter to talk through) or a fight: the crew may still be reading. */
function talky(v) {
  if ((v.d.fight?.on && !v.d.fight.sim)) return true; const e = v.d.hexes?.[key(v.d.s || 0, v.d.at || 0)]; if (!e || !v.d.at) return false;
  const k = kindOf(e); if (k === 'settlement' || k === 'neutral') return true;
  return (e.steps || []).some(x => /^(npc|names)$/.test(get('tables', x.table)?.group || '') || /\bnpc\b/i.test(x.table));
}
/** The ship's and this person's own numbers in one line under the map (it stays on screen on a phone), with a jump to the end of the cycle. */
/** While a real fight is on, the numbers it holds until it ends (fight.js): the ship's Hull and Shields, the Fuel still to come off
 *  (Boost Escape, skills), each Spacefarer's Health. null when no fight is on. fight.js's own helper is used when it has one. */
export function liveFight(v) {
  const f = v?.d?.fight; if (!f?.on || f.sim) return null; if (typeof F.liveNumbers === 'function') { const o = F.liveNumbers(v); if (o) return o; }
  const list = Array.isArray(f.list) ? f.list : [], sh = list.find(x => x.k === 'myship');
  return { space: !!f.space, hull: sh ? sh.hp : undefined, shields: sh ? sh.sh || 0 : undefined, fuelDue: (f.boost ? Number(f.boostFuel) || 0 : 0) + (Number(f.fuel) || 0), hp: id => list.find(x => x.k === 'pc' && x.ref === id)?.hp };
}
function strip(v, ship, crew) {
  const c = crew.find(x => x.owner === me() && (x.state || 'alive') === 'alive'), mineC = c && (one(c.id) || c), cell = (n, l, warn, tip = '') => `<span class="${warn ? 'warn' : ''}" ${tip ? `title="${esc(tip)}"` : ''}><b>${n}</b> ${l}</span>`;
  const lf = liveFight(v), fuel = ship.fuel - (lf?.fuelDue || 0), hull = lf?.hull ?? ship.hull, shields = lf?.shields ?? (ship.shields || 0), hp = (c && lf?.hp?.(c.id)) ?? mineC?.hp ?? 20;
  return `<div class="ap-strip" role="group" aria-label="The ship and your Spacefarer">${cell(fuel, 'Fuel', fuel <= 0, lf?.fuelDue ? `${lf.fuelDue} Fuel comes off when the fight ends` : '')}${cell(hull, 'Hull', hull <= 5)}${cell(shields, 'Shields')}${lf ? '<small class="ap-strip-live">in the fight</small>' : ''}
    ${mineC ? `<span class="ap-strip-me">${esc(mineC.name || 'You')}:</span>${cell(hp, 'Health', hp <= 5)}${cell(mineC.energy ?? 0, 'Energy')}${cell(mineC.serum ?? 0, 'Serum')}${cell(mineC.scraps ?? 0, 'Scraps')}${cell(mineC.exp ?? 0, 'EXP')}` : ''}
    ${(v.d.cycle || 0) > 0 ? '<button type="button" class="linklike ap-strip-go" data-goto="#ap-endcycle">End of cycle ↓</button>' : ''}</div>`;
}
/** A crewmate's "wait for me" / "ready" (open voyages): the captain's Move button shows who is still reading. */
function waitBar(v, crew, gm = false) {
  if (!crew.some(c => c.owner === me())) return ''; const m = myWait(v), tk = !gm && talky(v);      // with a game master only a "wait for me" shows on their Move button
  return `<div class="ap-waitbar"><span class="hint">${m === 'wait' ? `${esc(nameOf(v.owner))} sees you’re still reading.` : m === 'ready' ? 'Marked ready.' : tk ? `${esc(nameOf(v.owner))}’s Move button shows you as still reading until you’re ready.` : 'Need a moment before the ship moves on?'}</span>
    ${m === 'wait' ? '<button type="button" class="btn small primary" data-waitme="0">I’m ready</button>' : `<button type="button" class="btn small" data-waitme="1">Wait for me</button>${tk && m !== 'ready' ? '<button type="button" class="btn small primary" data-waitme="0">Ready</button>' : ''}`}</div>`;
}
/** Hand-over news on the voyage page: a crewmate asking for the helm (the runner sees it), the voyage handed to this person. */
function helmPanel(v) {
  const d = v.d; if (d.over) return '';
  if (mine(v) && d.helm && d.helm.from !== undefined && d.helm.from !== null) return `<div class="ap-panel ap-helm"><p><b>${esc(nameOf(d.helm.from))}</b> asks to take the helm.</p><p class="ap-add"><button type="button" class="btn small primary" data-handto="${esc(String(d.helm.from))}">Hand the voyage over</button><button type="button" class="btn small" data-helmno>Keep it</button></p></div>`;
  if (!mine(v) && d.heir?.to === me()) return `<div class="ap-panel ap-helm"><p><b>${esc(nameOf(v.owner))}</b> handed the voyage to you.</p><p><button type="button" class="btn primary" data-helmtake="handed">Take the helm</button></p><p class="hint">You’ll run the map, the ship and the crew’s changes from then on${d.mode === 'gm' ? ', with the game master’s secrets' : ''}.</p></div>`;
  return '';
}
/** A crewmate's presses still on their way to whoever runs the voyage: a sign until they're applied, and a plain warning when the
 *  runner's page hasn't taken them for a while (it's closed): they wait there until it opens again, or someone takes over. */
export function pendingBar(v, now = Date.now()) {
  if (!v?.id || book.mine(v) || v.d.over) return ''; const list = waiting(v); if (!list.length) return '';
  const oldest = Math.min(...list.map(a => Number(a.d.at) || now)), late = now - oldest, gone = now - lastSeen(v), mins = Math.max(1, Math.round(gone / 60e3)), n = list.length;
  const what = `${n} press${n > 1 ? 'es' : ''} of yours ${n > 1 ? 'are' : 'is'} on the way to ${esc(nameOf(v.owner))}’s page`;
  if (late < 45e3) return `<p class="ap-pending" role="status"><span class="ap-pending-dot" aria-hidden="true"></span>${what}: it shows here once it’s applied. No need to press again.</p>`;
  return `<p class="ap-pending late" role="status"><b>Not applied yet.</b> ${what}, but nothing of it has been applied for ${Math.round(late / 1000) >= 120 ? `${Math.round(late / 60e3)} minutes` : `${Math.round(late / 1000)} seconds`}: ${esc(nameOf(v.owner))}’s page seems to be closed${gone > 90e3 ? ` (last seen ${mins} minute${mins > 1 ? 's' : ''} ago)` : ''}. Your presses wait and are applied when it opens again${gone >= AWAY ? ', or take over the voyage (The helm, at the foot of the page)' : `; after ${Math.round(AWAY / 60e3)} minutes away you can take over the voyage`}.</p>`;
}
/** For crewmates, at the foot of the page: ask for the helm, or take over when whoever runs the voyage has been away a while. */
function crewHelmBox(v) {
  const d = v.d, aboard = (d.who || []).includes(me()) || crewOf(v).some(c => c.owner === me()); if (d.over || !aboard || d.heir?.to === me()) return '';
  const gone = Date.now() - lastSeen(v), away = gone >= AWAY, mins = Math.round(gone / 60e3), asked = waiting(v).some(a => a.d.op?.op === 'helm' && a.d.op.ask);
  return `<details class="ap-panel ap-helmbox" ${away ? 'open' : ''}><summary><h2>The helm</h2></summary><p>${esc(nameOf(v.owner))} runs this voyage${away ? `, and hasn’t been here for ${mins >= 120 ? `${Math.round(mins / 60)} hours` : `${mins} minutes`}` : ''}.</p>
    <p class="ap-add">${asked || (d.helm && d.helm.from === me()) ? `<span class="hint">You asked to take the helm. ${away ? '' : `If ${esc(nameOf(v.owner))} is away for ${Math.round(AWAY / 60e3)} minutes, you can take over yourself.`}</span>` : '<button type="button" class="btn small" data-helmask>Ask to take the helm</button>'}${away ? '<button type="button" class="btn small primary" data-helmtake="away">Take over the voyage</button>' : ''}</p>
    <p class="hint">Taking over copies the voyage into a new one that you run, and everyone’s pages follow it.${d.mode === 'gm' ? ' The game master’s secrets stay with them unless they hand it over.' : ''}</p></details>`;
}
/** For whoever runs it: hand the voyage to a crewmate. */
function handOverBox(v) {
  const d = v.d, to = [...new Set([...(d.who || []), ...crewOf(v).map(c => c.owner)])].filter(x => x !== undefined && x !== null && x !== me());
  if (d.heir?.to !== undefined && d.heir?.to !== null) return `<p class="ap-add"><span>Handed to <b>${esc(nameOf(d.heir.to))}</b>: it’s theirs once they take the helm.</span><button type="button" class="btn small" data-handcancel>Take it back</button></p>`;
  return to.length ? `<p class="ap-add"><label>Hand the voyage to <select data-handwho>${to.map(p => `<option value="${esc(String(p))}">${esc(nameOf(p))}</option>`).join('')}</select></label><button type="button" class="btn small" data-handto>Hand it over</button></p>` : '';
}
/** The voyage as the Campaign panel should count it: hexes that were rolled blank are explored, and so is every tile when the
 *  runner ticked the override (a game master's call, or a house rule) for that system. */
function forCampaign(v) {
  const d = v.d, hexes = { ...(d.hexes || {}) };
  for (const k of Object.keys(d.empty || {})) if (!hexes[k]) hexes[k] = { name: 'Nothing here', kind: 'event', hidden: true, blank: true };
  for (const s of Object.keys(d.skipMap || {}).filter(s => d.skipMap[s])) for (let n = 1; n <= 36; n++) { const k = key(Number(s), n); if (!hexes[k]) hexes[k] = { name: 'Counted as explored', kind: 'unknown', hidden: true }; }
  return { ...v, d: { ...d, hexes } };
}
/** A connection's 3 Affinity boxes, as on the Starship Sheet's Connection Tracker (book p.22-23): at 3, they may join the crew. */
const affBoxes = (path, n, name) => `<span class="ap-aff" role="group" aria-label="Affinity with ${esc(name || 'them')}: ${n} of 3"><small>Affinity</small>${[1, 2, 3].map(i => `<button type="button" class="ap-affbox ${i <= n ? 'on' : ''}" data-aff="${path}.${i}" aria-pressed="${i <= n}" aria-label="Affinity ${i}">${i <= n ? '■' : '□'}</button>`).join('')}</span>`;
/** Why a role can't be recruited now (a faction role needs Favor with its faction: the best of the Spacefarers aboard), or ''. */
const recruitWhy = (v, r) => { if (r?.banner) return BN.unlockedRole(v) === r.id ? `${r.name}: your faction’s signature crew, unlocked by its Work.` : `${r.name} joins only your own faction, at level ${r.banner.level || 4} with the matching Work.`; if (!r?.faction) return ''; const sheets = payers(v), list = sheets.length ? [...sheets, ...crewOf(v).filter(c => !sheets.some(s2 => s2.id === c.id))] : crewOf(v), ok = canRecruit(r, list); return ok.ok ? `${r.name}: the crew has the Favor for it.` : ok.why; };
/** Repairing with Scraps outside a fight: who does it, who pays (the crew purse too, from the captain's page). */
function repairBox(v, ship) {
  const rr = repairRule(); if (!rr.price || !rr.dice || (v.d.fight?.on && !v.d.fight.sim) || ship.hull >= 20) return '';
  const all = [...crewOf(v).filter(c => (c.state || 'alive') === 'alive'), ...ship.crew], list = payers(v), purse = { serum: 0, scraps: 0, ...(v.d.purse || {}) };
  if (!list.length && !(mine(v) && purse.scraps)) return '';
  return `<details class="ap-repair"><summary>Repair with Scraps (${rr.price} Scraps: ${rr.dice} + TEC Hull${rr.mech && rr.mech !== rr.dice ? `, a Mechanic rolls ${rr.mech}` : ''})</summary>
    <p class="ap-add"><label>Who repairs <select data-repairwho>${all.map(c => `<option value="${esc(c.id)}">${esc(c.name || 'A crewmate')}${roleIs(c, /mechanic/i) ? ' (Mechanic)' : ''}</option>`).join('')}</select></label>
    <label>Paid by <select data-repairpay>${list.map(c => `<option value="${esc(c.id)}">${esc(c.name || 'A Spacefarer')} (${c.scraps} Scraps)</option>`).join('')}${mine(v) ? `<option value="purse">the crew purse (${purse.scraps} Scraps)</option>` : ''}</select></label>
    <button type="button" class="btn small" data-repair>Repair</button></p></details>`;
}
/** The override on the jump checklist's "every tile explored". */
const skipMapBox = (v, s) => `<p class="ap-add ap-skipmap"><label class="tick"><input type="checkbox" data-skipmap="${s}" ${v.d.skipMap?.[s] ? 'checked' : ''}> ${v.d.mode === 'gm' ? 'Game master: count every tile of this system as explored' : 'House rule: count every tile of this system as explored'}</label> <small class="hint">for the jump checklist, when the table agrees the map is done</small></p>`;
/** For what can't be undone: the first press asks (in the page), a second press within 12 s does it. */
let sureAt = { key: '', until: 0 };
/** One press and a clear question for what can't be undone (the browser's own OK / Cancel). */
const ask = q => { try { return typeof window.confirm === 'function' ? window.confirm(q) : true; } catch { return true; } };
const sure = (key, ask, ms = 12000) => { if (sureAt.key === key && Date.now() < sureAt.until) { sureAt = { key: '', until: 0 }; return true; } sureAt = { key, until: Date.now() + ms }; toast(`${ask} Press again within ${Math.round(ms / 1000)} seconds to do it.`); return false; };
const G = 'astroprisma', mine = v => !!v && book.mine(v);
/** The voyages on the shelf: not one a new captain has taken over (its successor stands in for it). */
export const voyages = () => book.all('a').filter(v => v.d.g === G && v.d.t === 'voyage' && !v.d.moved && latest(v.id) === v.id);
const people = () => [...(cloud.who()?.players || []), ...(cloud.who()?.mates || [])];
/** Who can come aboard: players whose DM opened Astroprisma for them (a player sees the others as mates). */
const aboard = () => [...(cloud.who()?.players || []).filter(p => p.games?.includes(G)), ...(cloud.who()?.mates || []).filter(p => p.games?.includes(G))];
export const nameOf = id => (id === 0 ? 'the DM' : id === me() ? 'you' : people().find(p => p.id === id)?.name || 'a player');
export const seeOf = v => [...new Set([0, v.owner ?? me(), ...(v.d.who || [])])];
const secret = v => book.get(`gm${v.id}`);
export const crewOf = v => { const ids = idsOf(v); return book.all('a').filter(x => x.d.g === G && x.d.t === 'pc' && ids.includes(x.d.v)).map(x => ({ ...x.d.ch, owner: x.d.owner ?? x.owner })); };      // owner: whose sheet it is
const notesOf = v => { const ids = idsOf(v); return book.all('a').filter(x => x.d.g === G && x.d.t === 'note' && ids.includes(x.d.v) && !x.d.k); };
/** Saves a change to a voyage (only its owner's page can). */
function putV(id, d) { const v = book.get(id); if (!v || !book.mine(v)) return; const nd = { ...v.d, ...d }; book.put({ id, kind: 'a', see: seeOf({ ...v, d: nd }), d: nd }); }
const logOf = (v, text, at = v.d.at || 0, c = v.d.cycle || 0) => [...(v.d.log || []), { c, s: v.d.s || 0, h: at, text, at: Date.now() }].slice(-400);
/** A line in a voyage's journal from a crewmate's page (the ship's log is the runner's). */
const sysNote = (v, text) => book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', sys: 1, v: v.id, text: String(text).slice(0, 600), c: v.d.cycle || 0 } });
/** Hired crew cost Serum each cycle (the hiring rule's number). */
const upkeepFee = (v = null) => { const n0 = Number(get('services', 'hire-crew')?.cost?.serum) || 0, n = CR.ruleNum ? CR.ruleNum('hiring', /(\d+)\s*Serum per cycle/i, n0) : n0; return v ? BN.upkeepOf(v, n) : n; };      // the crew's own faction's Law may lower it
/** Repairing with Scraps outside a fight: { price, dice, mech } read from the repair rule and the Mechanic's passive. */
const repairRule = () => { const t = String(get('rules', 'repairing')?.text || get('rules', 'ship-repair')?.text || ''), dice = [...t.matchAll(/(d\d+)\s*\+\s*TEC/gi)].map(m => m[1]), mp = AP.roles.find(r => /repair/i.test(r.passive || '') && /(d\d+)\s*\+\s*TEC/i.test(r.passive || ''));
  return { price: Number(/(\d+)\s*Scraps/i.exec(t)?.[1]) || 0, dice: dice[0] || '', mech: /(d\d+)\s*\+\s*TEC/i.exec(mp?.passive || '')?.[1] || dice[1] || dice[0] || '', role: mp?.id || '' }; };

// ------------------------------------------------------------------ on every page: gifts, the cycle's catch-up, a new captain, the alerts
/** Gifts in the voyage (a crewmate's item or money, the purse, shared Favor, the game master's + and −) go onto the sheets they're for, by those sheets' owners. */
function collectGifts(v) {
  const list = v.d.gifts || []; if (!list.length) return;
  for (const ch of crewOf(v)) {
    const c = one(ch.id); if (!c || c.owner !== me() || c.voyage !== v.id) continue;
    const mineNow = list.filter(g => g.to === c.id && !(c.got || []).includes(g.id)); if (!mineNow.length) continue;
    if (CR.takeGifts) { const r = CR.takeGifts(c, mineNow); if (r.taken.length) { save(r.c, c.owner); if (r.text) toast(`${c.name || 'Your Spacefarer'}: ${r.text}`); } }
  }
  if (mine(v)) { const got = new Set(crewOf(v).flatMap(x => x.got || [])), keep = list.filter(g => !got.has(g.id) && Date.now() - (g.at || 0) < 30 * 864e5); if (keep.length !== list.length) putV(v.id, { gifts: keep }); }
}
/** End of each cycle for this person's own Spacefarers aboard (alive ones): +3 Energy at full Health (20, or less when implants lower the
 *  maximum: the owner's ruling), a Medic aboard heals anyone under 10 back to 10, and hired crew this sheet pays for cost their upkeep
 *  (unpaid, they leave the crew). Arriving at a Settlement, the Wiredoc restores Health (book: on entry), unless its faction bars them. */
function catchUp(v) {
  collectGifts(v); if (!('cyc' in sheet({ cyc: 1 }))) return; const now = v.d.cycle || 0, ship = { ...SHIP(), ...v.d.ship }, everyone = [...crewOf(v).filter(c => (c.state || 'alive') === 'alive'), ...ship.crew], medic = everyone.some(c => roleIs(c, /medic/i)), fee = upkeepFee(v), unpaid = [], lines = [];
  for (const ch of crewOf(v)) {
    const c = one(ch.id); if (!c || c.owner !== me() || c.voyage !== v.id || (c.state || 'alive') !== 'alive') continue; let c2 = c, changed = false;
    const jf = BN.joinFavor ? BN.joinFavor(v, c2) : null; if (jf) { c2 = { ...c2, favor: jf.favor, bnFav: jf.bnFav }; changed = true; toast(`${c.name || 'Your Spacefarer'} takes on ${BN.bn(v)?.name || 'the faction'}’s Favor${jf.heir ? ' (as second in command)' : ''}.`); }
    const dock = v.d.docked, dk = dock ? `${v.id}:${dock.c}` : '';
    if (dock && dock.c === now && c.dockAt !== dk) {
      const top = CR.maxHealth ? CR.maxHealth(c) : 20, bar = !!dock.f && (Number(c.favor?.[dock.f]) || 0) < 0; c2 = { ...c2, dockAt: dk, ...(bar ? {} : { hp: Math.max(c2.hp, top) }) }; changed = true;
      if (bar) toast(`${c.name || 'Your Spacefarer'}: the ${get('factions', dock.f)?.name || 'ruling faction'} won’t let you in (Favor below 0), so no Wiredoc. Pay off the bounty in the Market.`, true); else if (c.hp < top) toast(`${c.name || 'Your Spacefarer'}: the Settlement’s Wiredoc restored Health to ${top}.`);
    }
    const from = Number.isFinite(c.cyc) ? c.cyc : now;
    if (from < now) {
      let hp = c2.hp, en = c2.energy, serum = c2.serum; const full = Math.min(20, CR.maxHealth ? CR.maxHealth(c2) : 20), paid = [];
      for (let i = from; i < now; i++) {
        if (medic && hp < 10) hp = 10; if (hp >= full) en = Math.min(20, en + 3);
        for (const h of ship.crew.filter(x => x.hired && x.pay === c.id && (Number(x.at) || 0) <= i && !unpaid.includes(x.id))) { if (serum >= fee) { serum -= fee; paid.push(h.name); } else unpaid.push(h.id); }
      }
      c2 = { ...c2, hp, energy: en, serum, cyc: now }; changed = true;
      if (paid.length) lines.push(`${c.name || 'A Spacefarer'} paid ${paid.length * fee} Serum upkeep (${[...new Set(paid)].join(', ')}).`);
    } else if (!Number.isFinite(c.cyc)) { c2 = { ...c2, cyc: now }; changed = true; }
    if (changed) save(c2, c.owner);
  }
  const gone = ship.crew.filter(x => unpaid.includes(x.id)); if (gone.length) lines.push(`Unpaid, ${gone.map(x => x.name).join(' and ')} left the crew.`);
  const dead = v.d.fight?.on ? [] : ship.crew.filter(x => !unpaid.includes(x.id) && (Number(x.hp ?? 20)) <= 0); if (dead.length && mine(v)) { lines.push(`${dead.map(x => x.name).join(' and ')} went down at 0 Health and died (crew who aren’t Spacefarers die at 0 Health, with no Abyssal Scar, book p.25): off the crew, and no more upkeep.`); unpaid.push(...dead.map(x => x.id)); }
  if (!lines.length) return;
  if (mine(v)) putV(v.id, { ...(gone.length || dead.length ? { ship: { ...ship, crew: ship.crew.filter(x => !unpaid.includes(x.id)) } } : {}), log: lines.reduce((l, t) => [...l, { c: now, s: v.d.s || 0, h: v.d.at || 0, text: t, at: Date.now() }], v.d.log || []).slice(-400) });
  else { if (gone.length) sendAct(v, { op: 'unpaid', ids: gone.map(x => x.id) }, lines.at(-1)); for (const t of gone.length ? lines.slice(0, -1) : lines) sysNote(v, t); }
  for (const t of lines) toast(t, /left/.test(t));
}
/** A crewmate takes the helm: the voyage is copied into a new one of their own (the server keeps each thing with its maker), and
 *  everything else follows it (latest() in table.js). A game master's secrets come with it when they were handed over. */
function takeOver(v, why) {
  const nid = newId(), d = JSON.parse(JSON.stringify(v.d)), old = v.owner ?? 0, hand = book.get(`hand${v.id}`), gm = d.mode === 'gm' && !!hand;
  // a game master's voyage taken over without their secrets plays on without a game master: what the crew knows stays on the map
  const hexes = Object.fromEntries(Object.entries(d.hexes || {}).filter(([, e]) => !e?.hidden || hand));
  const said = `${why === 'away' ? `${cloud.who()?.me?.name || nameOf(me())} took over the voyage while ${nameOf(old)} was away.` : `${nameOf(old)} handed the voyage to ${cloud.who()?.me?.name || nameOf(me())}.`}${d.mode === 'gm' && !gm ? ' It goes on without a game master.' : ''}`;
  const nd = { ...d, mode: d.mode === 'gm' && !gm ? 'open' : d.mode, hexes, from: v.id, past: [...new Set([...(d.past || []), v.id])].slice(-20), took: { from: old, by: me(), at: Date.now(), why }, who: [...new Set([...(d.who || []), old, ...crewOf(v).map(c => c.owner).filter(o => o !== undefined && o !== null)])].filter(w => w !== me()),
    heir: null, helm: null, moved: '', acts: [], taker: null, here: Date.now(), made: d.made || Date.now() };
  nd.log = [...(d.log || []), { c: d.cycle || 0, s: d.s || 0, h: d.at || 0, text: said, at: Date.now() }].slice(-400);
  book.put({ id: nid, kind: 'a', see: seeOf({ owner: me(), d: nd }), d: nd });
  if (gm) book.put({ id: `gm${nid}`, kind: 'a', see: 'none', d: { g: G, t: 'gm', v: nid, hexes: hand?.d?.hexes || {}, notes: hand?.d?.notes || '', fights: hand?.d?.fights || [] } }, { undo: false });
  for (const c of (CR.list ? CR.list() : []).filter(x => x.owner === me() && idsOf(v).includes(x.voyage))) save({ ...c, voyage: nid }, c.owner);
  remember(nid); location.hash = `#/ap/v/${nid}`;
}
/** fight.js's turnOf (whose turn it is), or null when it isn't there. */
const safeTurn = v => { try { return typeof F.turnOf === 'function' ? F.turnOf(v) : null; } catch { return null; } };
const fightWhere = v => { const n = Number(String(v.d.fight?.key || '').split(':')[1]) || v.d.at || 0; return n ? ` on hex ${n}` : ''; };
/** Called by the Oracle dock on every Astroprisma page (oracle.js). Sheets follow a voyage to its new captain; a voyage this person ran
 *  that someone took over closes; the fight's Health, the gifts and the cycle's catch-up reach their sheets on any page; and it returns
 *  the alerts to show: [{ key, href, text, bad }] (a fight going on, an Abyssal Scar to roll, the voyage handed to them). */
export function everywhere() {
  const w = cloud.who(); if (!w || w.off) return []; const out = [], here = (location.hash.match(/^#\/ap\/v\/([a-z0-9]+)/) || [])[1] || '', all = CR.list ? CR.list() : [];
  for (const c of all.filter(x => x.owner === me() && x.voyage)) { const to = latest(c.voyage); if (to !== c.voyage && book.get(to)) save({ ...c, voyage: to }, c.owner); }
  for (const v of book.all('a').filter(x => x.d?.g === G && x.d.t === 'voyage' && book.mine(x))) {
    if (v.d.from && successors(v.d.from)[0] && successors(v.d.from)[0].id !== v.id) { const first = successors(v.d.from)[0]; toast(`${nameOf(first.owner)} took over ${v.d.name || 'the voyage'} first: you’re crew on theirs.`, true); book.remove([v.id, ...(book.get(`gm${v.id}`) ? [`gm${v.id}`] : [])], { undo: false }); continue; }
    const nx = latest(v.id); if (nx !== v.id && !v.d.moved && book.get(nx)) putV(v.id, { moved: nx, over: true, heir: null, log: logOf(v, `${nameOf(book.get(nx).owner)} runs the voyage now.`) });
  }
  const mineS = all.filter(c => c.owner === me() && (c.state || 'alive') === 'alive' && c.voyage), vids = [...new Set([...mineS.map(c => c.voyage), ...voyages().filter(v => book.mine(v)).map(v => v.id)])];
  for (const vid of vids) {
    const v = book.get(vid); if (!v || v.d.g !== G || v.d.t !== 'voyage' || v.d.over || v.d.moved) continue;
    if (vid !== here) { try { F.fightSync?.(v); catchUp(v); } catch { /* the voyage page does it too */ } }
    if (vid === here) continue; const name = v.d.name || 'your voyage', href = `#/ap/v/${vid}`, f = v.d.fight, ship = { ...SHIP(), ...v.d.ship };
    // only the voyage this person plays now, or one that moved in the last 2 hours: an old voyage's fight or scar doesn't follow them everywhere
    let cur = ''; try { cur = localStorage.getItem('ap.voyage') || ''; } catch { /* private mode */ }
    const fresh0 = Date.now() - Math.max(Number(v.changed) || 0, Number(f?.at) || 0, Number(v.d.here) || 0) < 2 * 3600e3, playing = vid === cur || latest(cur) === vid;
    if (!playing && !fresh0) { if (v.d.heir?.to === me() && !book.mine(v)) out.push({ key: `h${vid}${v.d.heir.at}`, vid, href, text: `${nameOf(v.owner)} handed ${name} to you.`, go: 'Take the helm' }); continue; }
    const at0 = out.length;
    // the fight banner says when it's this person's turn (fight.js turnOf); its key changes each turn, so one closed shows again on the next
    if (f?.on) { const tn = safeTurn(v), kind = f.sim ? 'A Combat Sim' : f.space ? 'A space battle' : 'A fight';
      out.push(tn?.mine && !tn.done ? { key: `f${f.id}t${tn.key}`, href, text: `Your turn${tn.who ? ` (${tn.who})` : ''} in the ${kind.replace(/^A /, '').toLowerCase()}${fightWhere(v)} in ${name}.`, go: 'Take your turn', bad: true }
        : { key: `f${f.id}`, href, text: `${kind} has started${fightWhere(v)} in ${name}.${tn?.who && !tn.done ? ` ${tn.who}’s turn now.` : ''}`, go: 'Open the fight', bad: true }); }
    const down = all.filter(c => c.owner === me() && c.voyage === vid && (c.state || 'alive') === 'alive' && (c.hp ?? 20) <= 0);
    if (down.length || ship.hull <= 0) out.push({ key: `s${vid}${v.d.cycle || 0}${down.map(c => c.id).join('')}`, href, text: `${down.length ? `${down.map(c => c.name || 'Your Spacefarer').join(' and ')} ${down.length > 1 ? 'are' : 'is'} at 0 Health` : 'The ship is at 0 Hull'}: an Abyssal Scar to roll in ${name}.`, go: 'Roll it', bad: true });
    if (v.d.heir?.to === me() && !book.mine(v)) out.push({ key: `h${vid}${v.d.heir.at}`, href, text: `${nameOf(v.owner)} handed ${name} to you.`, go: 'Take the helm' });
    if (book.mine(v) && v.d.helm?.from !== undefined && v.d.helm.from !== null) out.push({ key: `a${vid}${v.d.helm.at}`, href, text: `${nameOf(v.d.helm.from)} asks to take the helm of ${name}.`, go: 'Answer' });
    if (!playing) for (const a of out.slice(at0)) a.vid = vid;      // its × hushes that voyage for a while (oracle.js)
  }
  return out;
}
/** What a hex is, whether it was rolled (steps) or placed by hand (kind). */
const kindOf = e => (e?.steps?.length ? found(e.steps).kind : e?.kind || '');
const nameOfThing = r => { for (const l of ['enemies', 'ships', 'gear', 'tables', 'rules', 'factions', 'roles', 'origins', 'services', 'statuses']) { const x = get(l, r); if (x) return x.name || x.title || r; } return String(r).replace(/-/g, ' '); };
/** Words without the book's link marks: [[g:health-pack]] → Health Pack. */
const plainWords = s => String(s || '').replace(/\[\[[a-z]+:([^\]|]+)(\|([^\]]*))?\]\]/g, (m, id, x, lab) => lab || nameOfThing(id)).replace(/\*\*/g, '').replace(/<[^>]+>/g, '');
const shortName = s => { const w = plainWords(s).trim(); if (w.length <= 60) return w; const cut = w.slice(0, 60), at = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf(', '), cut.lastIndexOf(' ')); return `${cut.slice(0, at > 30 ? at : 60).replace(/[.,]$/, '')}…`; };
const roleIs = (c, re) => re.test(get('roles', c?.role)?.name || '');
/** The 0-Hull Active Skill of a role (the one whose words speak of the ship at 0 Hull), or null. */
const zeroHullSkill = c => (get('roles', c?.role)?.skills || []).find(s => /\b0 Hull\b/i.test(s.text || '')) || null;
/** Who aboard may use it: a Spacefarer who chose it as an Active Skill; hired or recruited crew of that role when the voyage keeps no skill list for them. */
/** Its price and the Hull it restores, read from the skill (the pack), with no number kept here. */
const zeroHullTerms = () => { const s = AP.roles.flatMap(r => r.skills || []).find(x => /\b0 Hull\b/i.test(x.text || '')); return { name: s?.name || 'Quick Fix', scraps: Number(s?.cost?.scraps) || Number(/(\d+)\s*Scraps/i.exec(s?.text || '')?.[1]) || 0, hull: Number(/restores?\s+(\d+)\s+Hull/i.exec(s?.text || '')?.[1]) || 0 }; };
export const canZeroHull = c => { const s = zeroHullSkill(c); return !!s && (Array.isArray(c.skills) ? c.skills.includes(s.name) : true); };
const key = (s, n) => `${s}:${n}`;
/** A ship's name after a rebuild or a swap: a name the crew gave it stays; a design's own name (or none) follows the new design. */
const shipName = (ship, design) => (!ship?.name || (AP.ships || []).some(x => x.name === ship.name) ? design?.name || ship?.name || '' : ship.name);
const SHIP = () => ({ name: '', hull: 20, fuel: 20, shields: 0, modules: ['', '', '', '', '', ''], cargo: [], crew: [] });

/** The ring's first exploration table: the encounter table of that ring (a pack can name it with start: true). */
export const ringTable = ring => AP.tables.find(t => t.start && t.ring === ring) || AP.tables.find(t => t.group === 'encounters' && t.ring === ring && /encounter|exploration/i.test(`${t.id} ${t.name}`)) || AP.tables.find(t => t.group === 'encounters' && t.ring === ring);
/** The table a hex's encounter type came from (the roll after the ring's table: hostile, neutral…), for a new roll of that type after fleeing. */
export const typeTable = e => { const st = e?.steps || [], t0 = st[0] && get('tables', st[0].table), pick = t0?.start || /encounter|exploration/i.test(`${t0?.id} ${t0?.name}`) && t0?.ring ? st[1] : [...st].reverse().find(x => get('tables', x.table)?.rows[x.at]?.fight?.length) || st[0]; return pick && get('tables', pick.table) ? pick.table : ''; };
/** A roll that found nothing: the book leaves the hex blank, to be rolled again the next time it's crossed. */
const blank = steps => { const s = steps.at(-1), r = s && get('tables', s.table)?.rows[s.at]; return !!r && /^no encounter/i.test(r.name || ''); };
/** What a rolled hex is, for the map: its name and kind, from the rows rolled. */
export function found(steps) {
  const rows = steps.map(s => ({ t: get('tables', s.table), r: get('tables', s.table)?.rows[s.at] })).filter(x => x.r);
  const g = rows.map(x => `${x.t.group} ${x.t.id}`).join(' '), kind = /settlement/.test(g) ? 'settlement' : /planet|satellite/.test(g) ? 'planet' : /hostile/.test(g) ? 'hostile' : /neutral/.test(g) ? 'neutral' : rows.some(x => x.r.fight?.length) ? 'hostile' : 'event';
  const story = rows.filter(x => !/^(loot|gear|names|npc)$/.test(x.t.group || ''));
  const name = ([...story].reverse().find(x => x.r.name && !/encounter$/i.test(x.r.name))?.r.name || story.find(x => x.r.name)?.r.name || rows.find(x => x.r.name)?.r.name || rows[0]?.r.text || 'Explored'), name2 = shortName(name);
  return { name: kind === 'settlement' && !/settlement|station|base\b/i.test(name2) ? `${name2} Settlement` : name2, kind };
}

// ------------------------------------------------------------------ the list
/** Makes a voyage of your own and puts your Spacefarers (pcs: their ids) aboard; ship: a ready-made design's id, or none yet. Returns its id. */
export function newVoyage({ name, mode = 'open', kind = 'standard', who = [], pcs = [], ship = '' }) {
  const id = newId(), camp = kind === 'campaign', st = ship && get('ships', ship), d = { g: G, t: 'voyage', name, mode, kind, who, at: 0, s: 0, cycle: 0, hexes: {}, used: {}, log: [], quests: [], links: [], ship: { ...SHIP(), ...(st ? { modules: slotted(st.modules), name: st.name } : {}) }, made: Date.now(),
    sys: camp ? [1, 2, 3].map(n => ({ name: `System ${n}`, type: '', str: {} })) : [{ name, type: '', str: {} }], ...EX.onStart() };
  book.put({ id, kind: 'a', see: seeOf({ owner: me(), d }), d }); if (d.mode === 'gm') book.put({ id: `gm${id}`, kind: 'a', see: 'none', d: { g: G, t: 'gm', v: id, hexes: {}, notes: '' } }, { undo: false });
  for (const sid of pcs) { const c = one(sid); if (!c || c.owner !== me()) continue; const was = c.voyage && book.get(c.voyage);
    if (was && was.d.t === 'voyage' && was.id !== id) book.put({ id: newId(), kind: 'a', see: seeOf(was), d: { g: G, t: 'note', sys: 1, v: was.id, text: `${c.name || 'A Spacefarer'} left the crew for ${name}.`, c: was.d.cycle || 0 } });
    save({ ...c, voyage: id, history: [...(c.history || []), { at: Date.now(), v: id, vname: name, what: `Joined ${name}` }].slice(-100) }, c.owner); }
  return id;
}
export function voyagesView(site) {
  if (!cloud.who() || cloud.who().off) { site.setTitle('Voyages'); site.view.innerHTML = '<section class="page ap"><h1>Voyages</h1><p>Sign in with your code on the <a href="#/">shelf</a>.</p></section>'; return; }
  site.setTitle('Voyages');
  const cards = (over = false) => voyages().filter(v => !!v.d.over === over).sort((a, b) => (b.changed || 0) - (a.changed || 0)).map(v => `<li><a href="#/ap/v/${v.id}"><b>${esc(v.d.name || 'A voyage')}</b><span>${v.d.mode === 'gm' ? `Game master: ${esc(nameOf(v.owner))}` : `No game master; captain: ${esc(nameOf(v.owner))}`}</span><span>Cycle ${v.d.cycle || 0} · ${Object.keys(v.d.hexes || {}).length} hex${Object.keys(v.d.hexes || {}).length === 1 ? '' : 'es'} explored${v.d.over ? ' · finished' : ''}</span></a></li>`).join('') || '<li class="hint">No voyages yet.</li>';
  site.view.innerHTML = `<section class="page ap"><h1>Voyages</h1><p class="lede">A voyage is one game: a star system to explore hex by hex, a shared starship and its crew. Run it with a game master, or without one, solo or together.</p>
    <ul class="ap-cards" data-now>${cards() || '<li class="hint">No voyage under way.</li>'}</ul>
    ${cards(true) ? `<details class="ap-past"><summary>Past voyages</summary><ul class="ap-cards" data-past>${cards(true)}</ul></details>` : ''}
    <form class="ap-new card"><h2>New voyage</h2><label>Name <input name="name" maxlength="60" required placeholder="The name of the star system or the trip"></label>
      <fieldset><legend>How it’s run</legend><label class="ap-opt"><input type="radio" name="mode" value="gm" ${aboard().length ? 'checked' : ''}><b>With a game master (recommended for a group)</b><small>You run it: rolls show to you first, and you choose what the crew learns. The crew see the map, the ship and the journal.</small></label>
        <label class="ap-opt"><input type="radio" name="mode" value="open" ${aboard().length ? '' : 'checked'}><b>Without a game master${aboard().length ? '' : ' (playing solo)'}</b><small>Solo or together: the site rolls and everyone sees everything. You’re the captain who moves the ship.</small></label></fieldset>
      <fieldset><legend>Game</legend><label class="ap-opt"><input type="radio" name="kind" value="standard" checked><b>Standard</b><small>One star system.</small></label><label class="ap-opt"><input type="radio" name="kind" value="campaign"><b>Campaign mode</b><small>Three star systems, with Bases, Barriers and Faction Strength.</small></label></fieldset>
      ${aboard().length ? `<fieldset><legend>Who’s aboard</legend>${aboard().map(p => `<label class="tick"><input type="checkbox" name="who" value="${p.id}"> ${esc(p.name)}</label>`).join('')}</fieldset>` : ''}
      ${(() => { const mineS = CR.list ? CR.list().filter(c => c.owner === me() && (c.state || 'alive') === 'alive') : []; return mineS.length ? `<fieldset><legend>Your Spacefarers aboard <small>(the ticked ones come aboard)</small></legend>${mineS.map(c => { const on = c.voyage && book.get(c.voyage)?.d?.t === 'voyage' && !book.get(c.voyage).d.over ? book.get(c.voyage) : null;
            const top = CR.maxHealth ? CR.maxHealth(c) : 20, hurt = (Number(c.hp ?? 20) || 0) < top, scars = Number(c.scars) || 0, warn = (Number(c.hp ?? 20) || 0) <= 0 || scars > 0;
            return `<label class="tick ${warn ? 'ap-nvwarn' : ''}"><input type="checkbox" name="pc" value="${c.id}" ${on || warn ? '' : 'checked'}> ${esc(c.name || 'A Spacefarer')} <small>(Health ${c.hp ?? 20}/${top}, Energy ${c.energy ?? 0}${scars ? `, ${scars} Abyssal Scar${scars > 1 ? 's' : ''}` : ''})</small>${on ? ` <small>(now on ${esc(on.d.name || 'a voyage')}: ticking moves them)</small>` : ''}${(Number(c.hp ?? 20) || 0) <= 0 ? ' <b class="warn">At 0 Health: they come aboard as they are, and the new voyage opens with an Abyssal Scar to roll.</b>' : hurt || scars ? ' <small class="warn">They come aboard as they are (Health, scars and all).</small>' : ''}</label>`; }).join('')}</fieldset>` : '<p class="hint">You have no Spacefarer yet: <a href="#/ap/crew/new">make one</a>, then put them on the voyage from their sheet.</p>'; })()}
      <p><button class="btn primary">Start the voyage</button></p></form></section>`;
  const at = location.hash, stop = book.listen(() => { if (location.hash !== at || !site.view.querySelector('[data-now]')) return stop(); site.view.querySelector('[data-now]').innerHTML = cards() || '<li class="hint">No voyage under way.</li>'; const p = site.view.querySelector('[data-past]'); if (p) p.innerHTML = cards(true); });
  site.view.querySelector('form').addEventListener('submit', e => {
    e.preventDefault(); const btn = e.target.querySelector('button.primary'); if (btn.disabled) return; btn.disabled = true; const f = new FormData(e.target);
    const id = newVoyage({ name: String(f.get('name')).trim(), mode: f.get('mode'), kind: f.get('kind'), who: f.getAll('who').map(Number), pcs: f.getAll('pc') });
    location.hash = `#/ap/v/${id}`;
  });
}

// ------------------------------------------------------------------ one voyage
const notFound = site => { site.setTitle('Voyage not found'); site.view.innerHTML = '<section class="page ap"><h1>Voyage not found</h1><p>It may not be shared with you. <a href="#/ap/voyages">All voyages</a></p></section>'; };
let pick = null;
/** The maps from the map builder, saved to this voyage (js/maps/), for whoever runs it only. */
export async function mapsView(id, site) {
  const { savedMaps } = await import('../../js/maps/list.js'); if (!location.hash.startsWith(`#/ap/v/${id}/maps`)) return;
  const v = book.get(id); if (!v || v.d.g !== G || v.d.t !== 'voyage' || !mine(v)) { location.replace(`#/ap/v/${id}`); return; } remember(id); site.setTitle('Saved maps');
  site.view.innerHTML = `<section class="page ap"><p class="ap-crumb"><a href="#/ap/voyages">Voyages</a> · <a href="#/ap/v/${id}">${esc(v.d.name || 'Voyage')}</a></p><h1>Saved maps</h1><div data-maps></div></section>`;
  savedMaps(site.view.querySelector('[data-maps]'), { game: G, camp: id, at: '#/ap/mapbuilder' });      // it stops by itself when the page goes
}
export function voyageView(id, site) {
  const v0 = book.get(id);
  if (!v0) {      // just signed in, or opened from a link: the saved things may still be on their way
    const at = location.hash, stop = book.listen(() => { if (location.hash !== at) return stop(); if (book.get(id)) { stop(); voyageView(id, site); } });
    book.fresh?.(0); setTimeout(() => { if (location.hash === at && !book.get(id)) { stop(); notFound(site); } }, 6000);
    site.setTitle('Voyage'); site.view.innerHTML = '<section class="page ap"><p class="hint">Looking for the voyage…</p></section>'; return;
  }
  if (v0.d.g !== G || v0.d.t !== 'voyage') return notFound(site);
  { const nx = latest(id); if (nx !== id && book.get(nx)) { location.replace(`#/ap/v/${nx}`); return; } }      // a new captain took it over: their copy is the voyage now
  remember(id); shareShip(v0);
  // a faction encounter uses the Hostile list when the crew's Favor with it is -1 or lower (book p.95; house rule: the lowest Favor aboard counts)
  chainFavor(f => { const v1 = location.hash.startsWith(`#/ap/v/${id}`) && book.get(id), fav = v1 ? crewOf(v1).filter(c => (c.state || 'alive') === 'alive').map(c => Number(c.favor?.[f]) || 0) : []; return fav.length ? Math.min(...fav) : null; });
  pick = null; let lastScar = null, out = '', npc = null, jEdit = null, preview = false, jTab = '', viewS = null, lastS = null, armed = []; site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild;
  const giftQ = {}; let giftT = 0;      // a game master's + and − on a crewmate's sheet, gathered for a moment and sent as one gift
  // What someone picks in a select or types in a box survives the redraws (the page redraws whenever the voyage changes): kept for
  // 2 minutes; a redraw from another page's change waits while a box or select has the focus (at most 20 s).
  const picks = new Map(); let held = 0;
  const fieldOf = el => !!el && ((el.tagName === 'SELECT' && !el.multiple) || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range)$/i.test(el.type || '')));
  const busyField = () => { const a = document.activeElement; return fieldOf(a) && root.contains(a); };
  const sigs = () => { const n = {}; return [...root.querySelectorAll('select, textarea, input')].filter(fieldOf).map(el => { const s0 = `${el.tagName}|${[...el.attributes].filter(x => x.name.startsWith('data-')).map(x => `${x.name}=${x.value}`).join('|')}`; n[s0] = (n[s0] || 0) + 1; return [`${s0}#${n[s0]}`, el]; }); };
  const notePick = el => { if (!fieldOf(el) || !root.contains(el)) return; const s1 = sigs().find(([, x]) => x === el)?.[0]; if (s1) picks.set(s1, { val: el.value, at: Date.now() }); };
  const putPicks = () => { for (const [s1, el] of sigs()) { const p1 = picks.get(s1); if (!p1) continue; if (Date.now() - p1.at > 120e3) { picks.delete(s1); continue; } if (el.value === p1.val) continue; if (el.tagName === 'SELECT' && ![...el.options].some(o => o.value === p1.val)) continue; el.value = p1.val; } };
  // a crewmate's press: once the runner has applied it (nothing of theirs waits any more), repaint at once, even with a field in focus
  let waitWas = 0, dodgeWas = ''; const softDraw = () => { const v0 = book.get(id), w = v0 && !mine(v0) ? waiting(v0).length : 0, dk = (() => { try { const t = v0 && F.turnOf?.(v0); return t?.dodge?.mine ? String(t.dodge.key || t.dodge.n || 'd') : ''; } catch { return ''; } })(), landed = (waitWas > 0 && w < waitWas) || (dk && dk !== dodgeWas); waitWas = w; dodgeWas = dk;
    if (!landed && busyField() && Date.now() - (held ||= Date.now()) < 20e3) return; held = 0; draw(); };
  const draw = () => {
    const v = book.get(id); if (!v || !root.isConnected || !location.hash.startsWith(`#/ap/v/${id}`)) return;
    { const nx = latest(id); if (nx !== id && book.get(nx)) { toast(`${book.mine(book.get(nx)) ? 'You run' : `${nameOf(book.get(nx).owner)} runs`} the voyage now: this is its new address, and your page followed it.`); location.replace(`#/ap/v/${nx}`); return; } }
    const d = v.d, runs = mine(v) && !preview, gm = d.mode === 'gm', sec = runs && gm ? secret(v) : null, shipS = d.s || 0;
    // another system's tab only shows its map: the ship stays where it is (flying back between systems is the Campaign panel's, for the Fuel the book asks)
    if (lastS !== shipS) { viewS = null; lastS = shipS; pick = null; }
    const s = viewS ?? shipS, onShip = s === shipS, sys = d.sys?.[s] || {}, reached = Math.max(d.sMax ?? 0, shipS, ...Object.keys(d.jumps || {}).map(Number).filter(Number.isFinite), ...Object.keys(d.hexes || {}).map(k => Number(k.split(':')[0])).filter(Number.isFinite));
    site.setTitle(d.name || 'Voyage'); const keep = document.activeElement?.dataset && Object.entries(document.activeElement.dataset)[0];
    const seen = Object.fromEntries(Object.entries(d.hexes || {}).filter(([k]) => k.startsWith(`${s}:`)).map(([k, x]) => [Number(k.split(':')[1]), x]));
    if (sec) for (const [k, x] of Object.entries(sec.d.hexes || {})) { const n = Number(k.split(':')[1]); if (k.startsWith(`${s}:`) && !seen[n]?.steps && !seen[n]?.placed) seen[n] = x.steps?.length ? { ...found(x.steps), kind: 'secret' } : { name: x.name || 'Secret', kind: 'secret', placed: true }; }
    for (const [k, f] of Object.entries(d.claims || {})) { const n = Number(k.split(':')[1]); if (k.startsWith(`${s}:`) && seen[n] && f && !['neutral', 'none'].includes(f)) seen[n] = { ...seen[n], held: f }; }      // a captured Settlement shows its new owner's colour
    const type = get('systems', sys.type), marks = Object.fromEntries([...(type?.bases || []).map(n => [n, 'base']), ...(type?.barriers || []).map(n => [n, 'barrier'])]);
    const can = runs && onShip && !d.over && !(d.fight?.on && !d.fight.sim) ? movable(v) : [], h = pick ?? (onShip ? d.at : null), here = h ? (d.hexes?.[key(s, h)] || null) : null, hid = sec?.d.hexes?.[key(s, h)];
    const crew = crewOf(v), notes = notesOf(v), ship = { ...SHIP(), ...d.ship }, pins = {}, inFight = d.fight?.on && (d.fight.list || []).find(x => x.k === 'myship');
    if (inFight) ship.hull = inFight.hp;      // in a space battle the Hull lives in the fight
    for (const [k, list] of Object.entries(d.pins || {})) if (k.startsWith(`${s}:`) && list.length) pins[Number(k.split(':')[1])] = list.map(x => x.text).join(' · ');
    for (const x of crewAdds(v, 'pin')) if ((x.d.s || 0) === s) pins[x.d.h] = [pins[x.d.h], x.d.text].filter(Boolean).join(' · ');
    const opened = [...root.querySelectorAll('details')].map(x => x.open), payer = root.querySelector('[data-sypayer]')?.value;
    // a "Really …?" button of the Campaign panel stays asking across a redraw (the page redraws every few seconds)
    armed = [...armed, ...[...root.querySelectorAll('[data-cm-armed]')].map(b => { const k = Object.keys(b.dataset).find(x => x.startsWith('cm') && x !== 'cmArmed'); return k ? { attr: `data-${k.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`, val: b.dataset[k], label: b.textContent, at: Date.now() } : null; }).filter(Boolean)].filter(a => Date.now() - a.at < 8000);      // a "Really …?" waits 8 seconds for its second press
    armed = armed.filter((a, i) => armed.findIndex(b => b.attr === a.attr && b.val === a.val) === i);
    const crewmates = crewOf(v).filter(c => (c.state || 'alive') === 'alive' && c.owner !== v.owner && c.owner !== undefined), reading = onShip ? stillReading(v, [...new Map(crewmates.map(c => [c.owner, { owner: c.owner, name: nameOf(c.owner) }])).values()], !gm && talky(v)) : [];      // with a game master only who asked to wait
    root.innerHTML = `<section class="page ap ap-voyage"><p class="ap-crumb"><a href="#/ap/voyages">Voyages</a> · ${gm ? `Game master: ${esc(nameOf(v.owner))}` : `No game master · captain: ${esc(nameOf(v.owner))}`}${d.kind === 'campaign' ? ' · Campaign mode' : ''}</p>
      ${preview ? '<p class="ap-preview">You’re seeing the voyage as the crew sees it. <button type="button" class="btn small primary" data-preview="0">Back to the game master’s view</button></p>' : ''}
      <header class="ap-head"><h1>${esc(d.name || 'Voyage')}</h1><span>Cycle ${d.cycle || 0}${d.kind === 'campaign' ? ` · ${esc(sys.name || `System ${s + 1}`)}` : ''}${d.over ? ' · finished' : ''}</span>${runs ? `<a class="btn small" href="#/ap/v/${id}/maps">Saved maps</a>` : ''}</header>
      ${d.kind === 'campaign' ? `<nav class="ap-tabs">${(d.sys || []).map((x, i) => `<button type="button" class="${i === s ? 'on' : ''}" data-sys="${i}" ${i <= reached || i === s ? '' : 'disabled'} ${i === shipS ? 'aria-current="location"' : ''}>${esc(x.name || `System ${i + 1}`)}${get('systems', x.type) ? `: ${esc(get('systems', x.type).name)}` : ''}${i === shipS && d.kind === 'campaign' ? ' <small>(the ship)</small>' : ''}</button>`).join('')}</nav>` : ''}
      ${helmPanel(v, crew)}${(d.cycle || 0) < 1 && !d.over ? firstCycle(runs, gm) : ''}${scarPanel(v, ship, crew)}
      <div class="ap-two ap-withstrip"><div class="ap-mapbox"><p class="ap-monhead" aria-hidden="true"><b>star_system.map</b><span>${h ? `HEX <i>${String(h).padStart(2, '0')}</i>` : ''} CYCLE <i>${String(d.cycle || 0).padStart(2, '0')}</i></span></p><div class="ap-tube">${mapSvg({ seen, ship: onShip ? d.at || 0 : -1, can, marks, pick, pins, style: mapStyle(d.style), zones: overlayOn() ? zonesFor(v, seen, s, type) : null, zoneColor: ZONE_COLOR(v), flags: EX.mapMarks ? EX.mapMarks(v, s) : {}, own: BN.mapMarks(v, s) })}<span class="ap-tubeglass"></span></div>${hexStyles().length > 1 && runs ? styleBar(d.style) : ''}${overlayBar(overlayOn() ? zonesFor(v, seen, s, type) : null, runs, v)}
        ${!onShip ? `<p class="ap-viewing">You’re looking at ${esc(sys.name || `System ${s + 1}`)}. The ship is in ${esc(d.sys?.[shipS]?.name || `System ${shipS + 1}`)}: <button type="button" class="linklike" data-sys="${shipS}">back to the ship</button>. ${runs ? 'Flying back to an explored system is in the Campaign panel (The other systems), for the Fuel the book asks.' : ''}</p>` : ''}
        ${onShip && runs && !d.over && ship.fuel <= 3 ? `<p class="ap-fuelwarn ${ship.fuel <= 0 ? 'out' : ''}">${ship.fuel <= 0 ? '<b>Out of Fuel:</b> every move now costs 10 Hull instead, until you refuel at a Settlement.' : `<b>Fuel is low:</b> ${ship.fuel} left. At 0, every move costs 10 Hull.`}</p>` : ''}
        ${d.quiet?.t && get('tables', d.quiet.t) && (!gm || runs) ? `<p class="ap-quiet"><b>${esc(d.quiet.why || 'Coming up')}:</b> the next unexplored hex is rolled on ${esc(get('tables', d.quiet.t).name)} instead of the Exploration Roll.</p>` : ''}
        <p class="hint">${!onShip ? 'This system’s map, as the crew left it.' : runs ? ((d.fight?.on && !d.fight.sim) ? 'Finish the fight before moving on.' : (d.at || 0) === 0 ? 'Pick a hex next to the star to start the first cycle.' : `Pick a lit hex, then press it again or “Move here”: that’s one cycle, and ${ship.fuel > 0 ? '1 Fuel' : '10 Hull (no Fuel)'}.`) : 'The map shows what the crew knows.'} Click any hex to read about it.</p>${runs && onShip && !d.over && !(d.fight?.on && !d.fight.sim) && BN.moveWhy(v) ? `<p class="ap-fuelwarn out ap-moveblock"><b>The ship can’t move yet:</b> ${esc(BN.moveWhy(v))} <button type="button" class="linklike" data-goto="#ap-endcycle">Go to it ↓</button></p>` : ''}${runs && onShip ? endOfCycle(d.cycle || 0) : ''}</div>
        ${strip(v, ship, crew)}
        <div class="ap-side">${!preview ? pendingBar(v) : ''}${!preview && onShip && BN.wakeHtml ? (() => { try { return BN.wakeHtml(v, runs, payers(v)); } catch { return ''; } })() : ''}${!runs && onShip ? waitBar(v, crew, gm) : ''}${lastScar && Date.now() - lastScar.at < 30 * 60e3 && !out.includes('ap-scarroll') ? lastScar.html.replace('<h2>Abyssal Scar</h2>', '<h2>Abyssal Scar <button type="button" class="btn small" data-scarclose>Close</button></h2>') : ''}${out}${d.fight?.on ? fightPanel(v, runs) : ''}${hexPanel(v, h, here, hid, runs, gm, !!out && h === d.at, { s, onShip, can, reading })}${onShip && h && h === d.at && kindOf(here) === 'settlement' ? (() => { const dw = dockWhy(v, s, h, here), isB = d.kind === 'campaign' && CM.isBase(v, s, h); return dw ? `<div class="ap-panel"><h2>${isB ? 'A Faction Base' : 'Can’t dock'}</h2><p>${esc(dw)}</p>${isB ? '' : bountyBox(v, s, h, here)}</div>` : settlementPanel(v, ship, runs); })() : ''}</div></div>
      <div class="ap-cols">${fold(journal(v, notes, jEdit, jTab), true)}${fold(questPanel(v, runs))}</div>
      <div class="ap-cols">${fold(shipPanel(v, ship, runs))}${fold(crewPanel(v, crew, ship, runs, npc ? npcCard(npc, true) : '', runs && gm ? giftQ : null))}</div>
      ${d.kind === 'campaign' ? CM.campaignHtml(forCampaign(v), { runs, s, sheets: payers(v), players: crew.filter(c => (c.state || 'alive') === 'alive').length, joined: [...new Set(crew.map(c => c.joined).filter(Boolean))], seen }) : ''}
      ${d.kind === 'campaign' && runs ? skipMapBox(v, shipS) : ''}
      ${EX.trackerHtml(v, runs, { sheets: payers(v), atSettlement: atSettlement(v) })}
      ${BN.bannerHtml(v, runs, { sheets: payers(v), atSettlement: atSettlement(v) })}
      ${(d.cycle || 0) > 0 ? `<div class="ap-panel ap-cycle" id="ap-endcycle"><h2>End of cycle ${d.cycle || 0}</h2>${BN.endOfCycleHtml(v, runs, { sheets: payers(v) })}${endOfCycle(d.cycle || 0)}${EX.endOfCycleHtml(v, d.cycle || 0, runs, { sheets: payers(v) })}</div>` : ''}
      ${runs ? `<div class="ap-panel"><h2>Voyage</h2>${gm ? `<p>Game master’s notes, only for you:</p><textarea data-gmnotes rows="3">${esc(sec?.d.notes || '')}</textarea>${gmPrep(v, sec)}` : ''}
        ${aboard().length ? `<fieldset><legend>Who’s aboard</legend>${aboard().map(p => `<label class="tick"><input type="checkbox" data-who="${p.id}" ${(d.who || []).includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</fieldset>` : ''}
        ${handOverBox(v)}${EX.expansionToggles(v, true)}<p><label class="tick"><input type="checkbox" data-over ${d.over ? 'checked' : ''}> The voyage is over</label> <button type="button" class="btn danger small" data-delete>Delete the voyage</button></p></div>` : !preview && !mine(v) ? crewHelmBox(v) : ''}</section>`;
    { const all = root.querySelectorAll('details'); all.forEach((x, i) => { if (opened.length === all.length) x.open = !!opened[i]; else if (opened[i]) x.open = true; }); } if (payer && root.querySelector('[data-sypayer]')) root.querySelector('[data-sypayer]').value = payer;
    putPicks(); held = 0; if (runs) buyRefresh(v);
    out = ''; if (keep) root.querySelector(`[data-${keep[0].replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}="${CSS.escape(keep[1])}"]`)?.focus({ preventScroll: true });
    if (holoAt()) placeHolo(root.querySelector('.ap-mapbox'));
    for (const a of armed) { const b = root.querySelector(`[${a.attr}="${CSS.escape(a.val)}"]`); if (b && !b.disabled) { b.dataset.cmArmed = '1'; b.textContent = a.label; b.classList.add('danger'); } }
    // the HyperLight upgrade can be paid from the crew purse too
    if (runs && root.querySelector('[data-cm-hyper]')) { const p = { serum: 0, scraps: 0, ...(d.purse || {}) }; root.querySelectorAll('[data-sypayer]').forEach(sel => { if (!sel.querySelector('option[value="purse"]')) sel.insertAdjacentHTML('beforeend', `<option value="purse">The crew purse (${p.scraps} Scraps), for the ${esc(hyperName() || 'drive')} upgrade</option>`); }); if (payer === 'purse') root.querySelector('[data-sypayer]').value = 'purse'; }
  };
  /** On a computer, a hologram over an explored hex with what was there (this viewer's view: a game master's secret only to them). */
  const holo = (v, n) => {
    const d = v.d, s = viewS ?? (d.s || 0), k = key(s, n), open = d.hexes?.[k], sec = mine(v) && d.mode === 'gm' ? secret(v)?.d.hexes?.[k] : null, e = open?.steps ? open : sec || open;
    if (!e || !holoFits()) return hideHolo();
    const pin = [...(d.pins?.[k] || []).map(x => x.text), ...crewAdds(v, 'pin').filter(x => (x.d.s || 0) === s && x.d.h === n).map(x => x.d.text)].filter(Boolean).join(' · ');
    const log = (d.log || []).filter(l => (l.s || 0) === s && l.h === n).slice(-2).map(l => l.text);
    showHolo(root.querySelector('.ap-mapbox'), { n, e: sec && !open?.steps ? { ...sec, kind: sec.kind || 'secret' } : e, ring: ringOf(n), style: mapStyle(d.style), log, pin, fought: (d.fight?.done || []).includes(k) || (!!(e.fought || open?.fought) && !(d.fight?.key === k && (d.fight.on || d.fight.fled || d.fight.result?.left))), cycleNow: d.cycle || 0 });
  };
  const put = d => putV(id, d);
  /** The HyperLight upgrade at a Hangar, paid by the Spacefarer picked or from the crew purse; says why when it can't. */
  function hyperUp(v) {
    const d = v.d, sel = root.querySelector('.ap-hangar [data-sypayer]') || root.querySelector('[data-sypayer]'), who = sel?.value || '', price = hyperPrice();
    if (!atSettlement(v)) return toast(barredWhy(v) || 'That’s done at a Settlement’s Hangar. Fly to a Settlement first.', true);
    if (!canHyperlight(d.ship)) { const r = hangarOp(d.ship, { k: 'hyperlight' }, null); return toast(r.why || 'There’s nothing to upgrade.', true); }
    if (who === 'purse' || (!who && !payers(v).length)) { const p = { serum: 0, scraps: 0, ...(d.purse || {}) }, r = hangarOp(d.ship, { k: 'hyperlight' }, { name: 'the crew purse', ...p, exp: 0 });
      if (r.why) return toast(`The crew purse has ${p.scraps} Scraps: the upgrade costs ${price}.`, true); return put({ ship: r.ship, purse: { serum: r.c.serum, scraps: r.c.scraps }, log: logLine(v, r.text) }); }
    const c = one(who) || payers(v)[0]; if (!c) return toast('Pick who pays: a Spacefarer aboard, or the crew purse.', true);
    const r = hangarOp(d.ship, { k: 'hyperlight' }, c); if (r.why) return toast(`${r.why} The upgrade costs ${price} Scraps; the crew purse can pay too.`, true);
    if (r.c) save(r.c, c.owner); return put({ ship: r.ship, log: logLine(v, r.text) });
  }
  /** Repairing with Scraps outside a fight (the repair rule: Scraps for a roll + TEC of Hull; a Mechanic rolls the bigger die). */
  function repairShip(v) {
    const d = v.d, rr = repairRule(), ship = { ...SHIP(), ...d.ship }, by = root.querySelector('[data-repairwho]')?.value || '', from = root.querySelector('[data-repairpay]')?.value || '';
    if (!rr.price || !rr.dice) return toast('The repair rule isn’t in your books.', true); if (d.fight?.on && !d.fight.sim) return toast('In a fight, repair from the fight panel.', true); if (ship.hull >= 20) return toast('The Hull is at 20 already.', true);
    const all = [...crewOf(v).filter(c => (c.state || 'alive') === 'alive').map(c => ({ ...c, k: 'pc' })), ...ship.crew.map(c => ({ ...c, k: 'npc', stats: get('roles', c.role)?.stats || {} }))], who = all.find(c => c.id === by) || all[0];
    if (!who) return toast('Nobody aboard to do the repair.', true);
    const mech = roleIs(who, /mechanic/i) && rr.mech, die = mech ? rr.mech : rr.dice, tec = CR.statOf ? (who.k === 'pc' ? CR.statOf(one(who.id) || who, 'tec') : Number(who.stats?.tec) || 0) : Number(who.stats?.tec) || 0, r = roll(die), gain = Math.max(0, r.total + tec);
    let paidBy = '';
    if (from === 'purse') { const p = { serum: 0, scraps: 0, ...(d.purse || {}) }; if (p.scraps < rr.price) return toast(`The crew purse has ${p.scraps} Scraps: a repair costs ${rr.price}.`, true); if (!mine(v)) return toast('Only the captain’s page can spend the purse on this: ask them, or pay from a sheet.', true); paidBy = 'the crew purse';
      const hull = Math.min(20, ship.hull + gain); return put({ purse: { ...p, scraps: p.scraps - rr.price }, ship: { ...ship, hull }, log: logLine(v, `${who.name || 'A crewmate'} repaired the ship: ${die} ${r.total} + TEC ${tec} = ${gain} Hull, ${ship.hull} → ${hull} (${rr.price} Scraps from ${paidBy}).`) }); }
    const c = one(from) || payers(v)[0]; if (!c) return toast('Pick who pays the Scraps.', true); if ((c.scraps || 0) < rr.price) return toast(`${c.name || 'They'} have ${c.scraps || 0} Scraps: a repair costs ${rr.price}.`, true);
    save({ ...c, scraps: c.scraps - rr.price }, c.owner); const said = `${who.name || 'A crewmate'} repaired the ship: ${die} ${r.total} + TEC ${tec} = ${gain} Hull (${rr.price} Scraps from ${c.name || 'a Spacefarer'}).`;
    if (mine(v)) return put({ ship: { ...ship, hull: Math.min(20, ship.hull + gain) }, log: logLine(v, `${said.slice(0, -2)}, Hull ${ship.hull} → ${Math.min(20, ship.hull + gain)}).`) });
    sendAct(v, { op: 'ship', field: 'hull', by: gain }, said); toast(said);
  }
  /** An Active Skill used outside a fight, from a crew card: paid from the sheet, once a cycle; a heal goes to whoever is picked. */
  function useSkillOut(v, ref) {
    const [cid, ...rest] = ref.split('|'), name = rest.join('|'), c = one(cid), s = c && CR.skillsOutside ? CR.skillsOutside(c).find(x => x.name === name) : null; if (!c || !s) return toast('That skill isn’t on this sheet.', true);
    const box = root.querySelector(`[data-skillbox="${CSS.escape(cid)}"]`), to = box?.querySelector('[data-skillto]')?.value || cid, n = Number(box?.querySelector('[data-skilln]')?.value) || 0, ship = { ...SHIP(), ...v.d.ship };
    const fx = CR.skillEffect(s); if (fx.travel && !atSettlement(v)) return toast(`${s.name} is used at a Settlement.`, true);
    // "for each enemy ship defeated this cycle": counted from this cycle's space battles (a ship the crew fled from isn't defeated)
    if (fx.per && SHIP_PER.test(s.text || '')) { const k0 = shipsBeaten(v); if (!k0) return toast(`${s.name}: no enemy ship was defeated this cycle (fleeing from one doesn’t count).`, true); if (n > k0) return toast(`${s.name}: ${k0} enemy ship${k0 === 1 ? ' was' : 's were'} defeated this cycle, not ${n}.`, true); }
    const goTo = Number(box?.querySelector('[data-skillgo]')?.value) || 0;
    if (fx.travel && !mine(v)) return toast(`Only ${nameOf(v.owner)}’s page moves the ship: ask them to use ${s.name} with you.`, true);
    if (fx.travel && !goTo) return toast('Pick the Settlement to travel to: another Settlement found on this map.', true);
    const r = CR.useSkill(c, s, { cycle: v.d.cycle || 0, n, self: to === cid, fuelLeft: ship.fuel, corrupted: !!scarMarksOf?.(c)?.corrupted }); if (r.why) return toast(r.why, true);
    save(r.c, c.owner); let text = r.text;
    if (r.heal) { const t = one(to), hc = ship.crew.findIndex(x => x.id === to);
      if (t) { const hp = Math.min(CR.maxHealth ? CR.maxHealth(t) : 20, (t.hp || 0) + r.heal); save({ ...t, hp }, t.owner); text = `${text.slice(0, -1)} for ${t.name || 'a Spacefarer'}: ${t.hp} → ${hp}.`; }
      else if (hc >= 0 && mine(v)) { const crew2 = ship.crew.map((x, j) => (j === hc ? { ...x, hp: Math.min(20, (x.hp ?? 20) + r.heal) } : x)); put({ ship: { ...ship, crew: crew2 } }); text = `${text.slice(0, -1)} for ${ship.crew[hc].name}.`; }
      else { const mate = crewOf(v).find(x => x.id === to) || ship.crew[hc]; if (mate) { if (mate.owner !== undefined && mate.id) book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', sys: 1, v: v.id, text: `${text} For ${mate.name}: add it on their sheet.`, c: v.d.cycle || 0 } }); text = `${text.slice(0, -1)} for ${mate.name} (their page adds it).`; } } }
    if (r.fuel) { if (mine(v)) put({ ship: { ...ship, fuel: Math.max(0, ship.fuel - r.fuel) } }); else sendAct(v, { op: 'ship', field: 'fuel', by: -r.fuel }, ''); }
    // the ship goes straight to that Settlement (book p.26); house rule: it isn't a cycle, the next move is
    if (r.travel) { const v2 = book.get(id), dw = dockWhy(v2, v2.d.s || 0, goTo); text = `${text.slice(0, -1)}: the ship travelled to the Settlement on hex ${goTo}.${dw ? ` It can’t dock: ${dw}` : ''}`; toast(text, !!dw); return put({ at: goTo, docked: dw ? null : { c: v2.d.cycle || 0, s: v2.d.s || 0, h: goTo, f: v2.d.claims?.[key(v2.d.s || 0, goTo)] || '' }, log: logLine(v2, text, goTo) }); }
    toast(text); if (mine(v)) { const v2 = book.get(id); put({ log: logLine(v2, text) }); } else sendAct(v, { op: 'log', text }, text);
  }
  /** The game master's + and − on a crewmate's sheet they can't change themselves: gathered for a moment, then sent as one gift (crew.js takeGifts). */
  function giftStep(v, cid, f, by) {
    const q = giftQ[cid] || (giftQ[cid] = {}); q[f] = (q[f] || 0) + by; draw(); clearTimeout(giftT);
    giftT = setTimeout(() => { const v2 = book.get(id); if (!v2 || !mine(v2)) return; const gifts = [], words = [];
      for (const [to, add] of Object.entries(giftQ)) { const a = Object.fromEntries(Object.entries(add).filter(([, n]) => n)); delete giftQ[to]; if (!Object.keys(a).length) continue; const c = crewOf(v2).find(x => x.id === to);
        gifts.push({ id: newId(), to, from: '', item: null, serum: 0, scraps: 0, add: a, favor: null, at: Date.now() }); words.push(`${c?.name || 'A Spacefarer'}: ${Object.entries(a).map(([k, n]) => `${n > 0 ? '+' : ''}${n} ${GIFT_WORD[k]}`).join(', ')}`); }
      if (gifts.length) put({ gifts: [...(v2.d.gifts || []), ...gifts].slice(-300), log: logLine(v2, `The game master: ${words.join('; ')}.`) }); }, 1500);
  }
  const putSecret = d => { const sv = secret(book.get(id)); book.put({ id: `gm${id}`, kind: 'a', see: 'none', d: { ...(sv?.d || { g: G, t: 'gm', v: id, hexes: {} }), ...d } }, { undo: false }); };
  const logLine = (v, text, at = v.d.at || 0, c = v.d.cycle || 0) => [...(v.d.log || []), { c, s: v.d.s || 0, h: at, text, at: Date.now() }].slice(-400);
  /** A line someone wrote themselves (not the ship's log): it goes in their own journal tab. */
  const written = (v, text) => { const L = logLine(v, text); L[L.length - 1] = { ...L[L.length - 1], w: me(), col: dockColor() }; return L; };

  /** One cycle: move 1 hex (1 Fuel; at 0 Fuel, 10 Hull), and if it's new, the Exploration Roll. */
  /** A Move button or a second press on a hex: says why not (a Barrier, another system's map), and asks once more when there's no Fuel
   *  (the move costs 10 Hull) or when crewmates are still reading. */
  function tryMove(n) {
    const v = book.get(id); if (!v || !mine(v)) return; const d = v.d, ship = { ...SHIP(), ...d.ship };
    if (viewS !== null && viewS !== (d.s || 0)) return toast('That’s another system’s map. Go back to the ship’s system to move.', true);
    // Campaign Mode: the system's type (its Barriers and Bases) comes first, before any hex is explored (book: set up the system, then explore)
    if (d.kind === 'campaign' && !d.sys?.[d.s || 0]?.type && !!CM.typeTable?.(d.s || 0) && !d.hexes?.[key(d.s || 0, n)] && !d.empty?.[key(d.s || 0, n)]) return toast('Roll this system’s type on the Campaign panel first: its Barriers and Bases are placed before exploring.', true);
    if (d.fight?.on && !d.fight.sim) return toast('Finish the fight before moving on.', true);
    const bw = BN.moveWhy(v); if (bw) return toast(bw, true);      // the crew's own faction (The Sixth Banner): its end-of-cycle roll first
    if (!movable(v).includes(n)) return toast(near(d.at || 0).includes(n) ? `Hex ${n} is a Barrier: no ship can pass.` : `Hex ${n} isn’t next to the ship: it moves one hex a cycle.`, true);
    const crew = crewOf(v), mates = [...new Map(crew.filter(c => (c.state || 'alive') === 'alive' && c.owner !== v.owner && c.owner !== undefined).map(c => [c.owner, { owner: c.owner, name: nameOf(c.owner) }])).values()], rd = stillReading(v, mates, d.mode !== 'gm' && talky(v));
    const ask = [rd.length ? `Still reading: ${rd.map(r => r.name).join(', ')}.` : '', ship.fuel <= 0 ? `No Fuel: this move costs 10 Hull (${ship.hull} left).` : ''].filter(Boolean).join(' ');
    if (ask && !sure(`move${n}`, ask)) return;
    hideHolo(); return move(n);
  }
  function move(n) {
    let fac = '', onSight = '';
    { const v0 = book.get(id), ce = CM.canEnter(v0, v0.d.s || 0, n, payers(v0), {}); if (!ce.ok) return toast(ce.why, true); fac = ce.faction || '';
      if (ce.fight) { const f = CM.factionFight(ce.faction, 'starship-fights'); if (f?.refs?.length) { onSight = `${ce.why || ''} Campaign Mode rule: ${f.text || 'a starship fight'}.`.trim(); toast(ce.why || f.text); startFight(id, f.refs, { put, crew: crewOf(v0), key: key(v0.d.s || 0, n) }); } } }
    const v = book.get(id), d = v.d, s = d.s || 0, ship = { ...SHIP(), ...d.ship }, k = key(s, n), gm = d.mode === 'gm', had0 = d.hexes?.[k] || secret(v)?.d.hexes?.[k], had = had0?.blank ? null : had0;
    const moved = ship.fuel > 0 ? { ...ship, fuel: ship.fuel - 1 } : { ...ship, hull: Math.max(0, ship.hull - 10) }, cycle = (d.cycle || 0) + 1, ring = ringOf(n);
    let hexes = d.hexes || {}, empty = null, again = null, quiet; const used = { ...(d.used || {}) }; let text = `Moved to hex ${n} (${ring} ring)${ship.fuel > 0 ? '' : ': no Fuel, so 10 Hull'}.`;
    // a Campaign Base is arrived at, never rolled (campaign.js arriveBase); a known one keeps its first visit and shows who holds it now
    const ab = d.kind === 'campaign' && CM.arriveBase ? CM.arriveBase(v, s, n, joinedOf(crewOf(v))) : { entry: null };
    if (ab.entry && (!had || had.base)) { hexes = { ...hexes, [k]: had?.base ? { ...ab.entry, cycle: had.cycle ?? ab.entry.cycle, at: had.at ?? ab.entry.at } : ab.entry }; text += ` ${ab.text}`;
      out = `<div class="ap-panel ap-found"><h2>Hex ${n}: ${esc(ab.entry.name)}</h2><p>${esc(ab.text)}</p></div>`; }
    else if (!had) {
      // after fleeing, the book rolls a new encounter of the same type there (p.30): the table that encounter came from
      // a rolled row that sends the next unexplored hex to another table instead of the usual roll (nextTableOf, kept in d.quiet)
      const qt = !(d.again?.[k]) && d.quiet?.t && get('tables', d.quiet.t); if (qt) { quiet = null; text += ` ${d.quiet.why || 'An earlier roll'}: this hex is rolled on ${qt.name || 'another table'} instead of the Exploration Roll.`; }
      const re = (d.again?.[k] && get('tables', d.again[k])) || qt || null, t = re || ringTable(ring), free = tid => tid === t?.id || /^(planets|satellites|names|npc|loot)$/.test(get('tables', tid)?.group || '');      // "already had" is about encounters, not the kind of hex or a planet's shape
      const steps = t ? rollChain(t.id, tid => [...(free(tid) ? [] : used[tid] || []), ...BN.goneRows(v, tid)]) : [];
      for (const st of steps) if (!free(st.table)) used[st.table] = [...(used[st.table] || []), st.at];
      if (re && !qt) { again = { ...d.again }; delete again[k]; text += ` A new ${re.name || 'encounter'} roll, since the crew fled the last one.`; }
      { const q2 = nextTableOf(steps); if (q2) { quiet = q2; text += ` ${q2.why}: the next unexplored hex is rolled on ${get('tables', q2.t)?.name || 'another table'}.`; } }
      const f = found(steps), entry = { ...f, steps, cycle, at: Date.now() };
      // The book leaves a hex with no encounter blank, rolled again the next time it's crossed (p.72, p.74). House rule (playtest 3): it
      // still counts as explored, so the map shows it and the Campaign's "every tile explored" counts it; the roll is made again on return.
      if (blank(steps)) { text += ' Nothing there this time: it counts as explored, and it’s rolled again if the ship comes back.'; empty = { ...(d.empty || {}), [k]: cycle }; hexes = { ...hexes, [k]: { name: 'Nothing here', kind: 'event', blank: true, steps, cycle, at: Date.now() } }; out = `<div class="ap-panel ap-found"><h2>Hex ${n}: the Exploration Roll</h2>${chainHtml(steps)}</div>`; }
      else if (gm) { putSecret({ hexes: { ...(secret(v)?.d.hexes || {}), [k]: entry } }); hexes = { ...hexes, [k]: { name: 'Explored', kind: 'unknown', cycle, hidden: true } }; text += ' The game master rolled what’s there.'; }
      else { hexes = { ...hexes, [k]: entry }; text += ` Found: ${f.name}.`; }
      out = `<div class="ap-panel ap-found"><h2>Hex ${n}: the Exploration Roll</h2>${steps.length ? chainHtml(steps) : '<p>There’s no encounter table for this ring in the books yet.</p>'}${gm ? '<p class="hint">Only you see this. Press “Show the crew” on the hex when they should know.</p>' : ''}</div>`;
    } else if (gm && !d.hexes?.[k] && secret(v)?.d.hexes?.[k]?.steps) { hexes = { ...hexes, [k]: { name: 'Explored', kind: 'unknown', cycle, hidden: true } }; text += ' The game master knows what’s here.'; out = `<div class="ap-panel ap-found"><h2>Hex ${n}: rolled ahead</h2>${chainHtml(secret(v).d.hexes[k].steps)}<p class="hint">Only you see this. Press “Show the crew” on the hex when they should know.</p></div>`; }
    else if (had.placed && !had.steps) { text += ` Arrived at ${had.name}.`; out = `<div class="ap-panel ap-found"><h2>Hex ${n}: ${esc(had.name)}</h2><p>${byHand(had) ? 'Someone marked this place on the map.' : 'A story or roll put this place on the map.'} Play it out from what you know, or roll what’s here now.</p><p><button type="button" class="btn primary" data-placeroll="${n}">Roll what’s here</button></p></div>`; }
    else text += ' Already explored: no new roll.';
    const now = hexes[k]?.steps ? hexes[k] : secret(v)?.d.hexes?.[k] || hexes[k], fee = upkeepFee(v);
    // hired crew: each is paid by the Spacefarer who hired them (that sheet's page takes the Serum at the cycle's end); one hired before that was kept goes to the first sheet here
    const first = payers(v)[0]; moved.crew = moved.crew.map(c => (c.hired && !c.pay && first ? { ...c, pay: first.id, at: c.at ?? (d.cycle || 0) } : c));
    const hired = moved.crew.filter(c => c.hired), unbilled = hired.filter(c => !c.pay).length;
    // arriving at a Settlement: the Hangar repairs the Hull and the Wiredoc restores Health on entry (book p.60-61); each sheet's page heals its own
    // a Base only for its faction's members; a Settlement only when someone aboard may go in (negative Favor bars them: campaign.js settleEntry)
    const dw = kindOf(now) === 'settlement' ? dockWhy(v, s, n, now) : '', dockHere = kindOf(now) === 'settlement' && !dw;
    if (dw) { if (!(ab.entry && !ab.open)) text += ` The ship can’t dock: ${dw}`; setTimeout(() => toast(`Can’t dock: ${dw}`, true), 0); }
    else if (dockHere) { const se = CM.settleEntry ? CM.settleEntry(v, s, n, crewOf(v), now) : null; if (se?.why && !BN.openTo(v, s, n)) text += ` ${se.why}`; }
    if (dockHere && moved.hull < 20) { moved.hull = 20; text += ' The Settlement’s Hangar repaired the Hull to 20.'; }
    if (dockHere) { moved.crew = moved.crew.map(c => ({ ...c, hp: 20 })); text += ' Its Wiredoc restores everyone’s Health.'; }
    if (hired.length) text += ` Upkeep: ${hired.length * fee} Serum for the hired crew${hired.some(c => c.pay) ? ` (paid by ${[...new Set(hired.filter(c => c.pay).map(c => one(c.pay)?.name || crewOf(v).find(x => x.id === c.pay)?.name || 'their Spacefarer'))].join(', ')})` : ''}.`;
    if (moved.hull <= 0) text += ' The Hull is at 0: an Abyssal Scar.';
    const ex = EX.onMove(v, s, n, hexes, { entry: hexes[k]?.blank ? undefined : hexes[k], sheets: payers(v) }) || {}; if (ex.unexplore) { hexes = { ...hexes }; delete hexes[ex.unexplore]; } if (ex.text) text += ` ${ex.text}`;
    // the crew's own faction (The Sixth Banner): the cycle-end benefits, a visit to the hideout or homeworld, a first look at a place
    const bm = BN.onMove({ ...v, d: { ...d, ship: moved } }, s, n, hexes, { sheets: payers(v), saveSheet: c2 => save(c2, c2.owner), fresh: !had && !!hexes[k] && !hexes[k].blank }) || {}; if (bm.ship) Object.assign(moved, bm.ship); if (bm.text) text += ` ${bm.text}`;
    const bmGifts = bm.gifts?.length ? { gifts: [...((ex.fields || {}).gifts || d.gifts || []), ...bm.gifts].slice(-300) } : {};
    if (onSight) text += ` ${onSight}`;      // why a fight began by itself on arrival: say it in the log as well as the toast
    pick = null; put({ at: n, cycle, ship: moved, hexes, used, ...(empty ? { empty } : {}), ...(again ? { again } : {}), ...(quiet !== undefined ? { quiet } : {}), ...(ex.fields || {}), ...(bm.fields || {}), ...bmGifts, docked: dockHere ? { c: cycle, s, h: n, f: fac || d.claims?.[k] || '' } : null, owed: (d.owed || 0) + unbilled * fee, log: logLine(v, text, n, cycle) });
    if (ex.fight?.refs?.length) setTimeout(() => startFight(id, ex.fight.refs, { put, crew: crewOf(book.get(id)), key: k }), 0);
  }

  /** The runner takes what the crew sent; everyone tidies their own taken acts and catches their sheets up with the cycles. */
  /** The crew fled a fight: the hex stays unexplored (rolled again next time), as the book says. */
  //  Its encounter type stays: the next visit rolls a new encounter from the table this one came from (book p.30).
  const fled = v => { const u = v.d.fight?.unexplored; if (!u || v.d.fight?.on) return; const sv = secret(v), e = v.d.hexes?.[u]?.steps ? v.d.hexes[u] : sv?.d.hexes?.[u] || v.d.hexes?.[u], tab = typeTable(e);
    // only fleeing the hex's own encounter, the cycle it was explored, leaves it unexplored (book p.30): never a zone attack, an Anomaly,
    // a moon's fight or a fight on a hex explored before
    // nor a fight started by hand or by another result on that hex (an Anomaly's ship, a story): only the hex's own encounter's foes
    const f0 = v.d.fight, own = new Set(hexFightSets(v, u).flat().filter(r => typeof r === 'string')), foes = (f0.list || []).filter(y => (y.k === 'foe' || y.k === 'ship') && !y.ally && y.side !== 'us').map(y => y.ref).filter(Boolean), ownFight = foes.length > 0 && foes.some(r => own.has(r));
    if (!e || !ownFight || String(u).split(':').length !== 2 || f0.zone || f0.anomaly || f0.cyber || f0.sim || (Number(e.bodyC ?? e.cycle ?? -1)) !== (v.d.cycle || 0)) return put({ fight: { ...f0, unexplored: '' } });
    const hx = { ...(v.d.hexes || {}) }; delete hx[u]; if (sv?.d.hexes?.[u]) { const sh = { ...sv.d.hexes }; delete sh[u]; putSecret({ hexes: sh }); }
    put({ hexes: hx, ...(tab ? { again: { ...(v.d.again || {}), [u]: tab } } : {}), fight: { ...v.d.fight, unexplored: '', done: (v.d.fight.done || []).filter(x => x !== u) } }); };
  const tick = () => { const v = book.get(id); if (v) { if (mine(v)) { takeActs(v); fled(book.get(id)); bnTime(book.get(id)); } else tidyActs(v); catchUp(v); F.fightSync?.(book.get(id)); } softDraw(); };
  root.addEventListener('input', e => notePick(e.target)); root.addEventListener('change', e => notePick(e.target), true);
  // the recruit's one Active Skill: only the picked role's skills are offered (book p.24: one of their role's)
  const oneSkill = () => { const rs = root.querySelector('[data-crole]'), ss = root.querySelector('[data-cskill]'); if (!rs || !ss) return; let first = null;
    for (const g of ss.querySelectorAll('optgroup')) { const on = g.dataset.role === rs.value; g.hidden = !on; for (const o of g.querySelectorAll('option')) { o.disabled = !on; if (on && !first) first = o; } }
    if (ss.selectedOptions[0]?.disabled || !ss.value) { if (first) ss.value = first.value; } ss.hidden = !first; };
  // phones: a very long section is folded to a screen's height with a "Show all" (the page was tens of thousands of pixels tall)
  const unfolded = new Set(), foldLong = () => { if (!window.matchMedia?.('(max-width: 820px)').matches) return;
    for (const p of root.querySelectorAll('.ap-side > .ap-panel, .ap-main > .ap-panel, :scope > .ap-panel')) { const k = (p.querySelector('h2')?.textContent || '').trim().slice(0, 40); if (!k || unfolded.has(k) || p.classList.contains('ap-fold') || p.querySelector('.ap-fturn, [data-fact]')) continue;
      if (p.scrollHeight < window.innerHeight * 1.6) continue; p.classList.add('ap-fold'); const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small ap-foldbtn'; b.textContent = 'Show all of it';
      b.addEventListener('click', ev => { ev.stopPropagation(); unfolded.add(k); p.classList.remove('ap-fold'); b.remove(); }); p.appendChild(b); } };
  root.addEventListener('change', e => { if (e.target.matches?.('[data-crole]')) oneSkill(); }); new MutationObserver(() => { oneSkill(); foldLong(); }).observe(root, { childList: true });
  root.addEventListener('focusout', () => { if (held) setTimeout(() => { if (held && !busyField()) { held = 0; draw(); } }, 600); });
  /** The Sixth Banner's own clock, on the runner's page: a siege that ran out, an unanswered plea, a treaty below 0 Favor. */
  const bnTime = v => { if (!v || !BN.founded(v) || !holdsVoyage(v)) return; const r = BN.catchUp(v, payers(v)); if (r?.fields) put({ ...r.fields, ...(r.text ? { log: logLine(v, r.text) } : {}) }); };
  function takeActs(v) {
    if (!holdsVoyage(v)) return;      // another open page of the runner is taking them: never twice
    const list = actsFor(v); if (!list.length) return; const ship = { ...SHIP(), ...v.d.ship }; let fight = v.d.fight, scarAt = false, purse2 = null, owed2 = null, exPatch = {}; const lines = [], gained = [], gifts = [], quests = [], more = {};
    for (const a of list) {
      const o = a.d.op || {}, who = nameOf(a.owner);
      if (o.op === 'ship' && ['hull', 'fuel', 'shields'].includes(o.field)) { const by = Math.max(-40, Math.min(40, Math.round(Number(o.by) || 0))); ship[o.field] = Math.max(0, Math.min(o.field === 'shields' ? 99 : 20, (ship[o.field] || 0) + by)); if (a.d.said) lines.push(`${who}: ${a.d.said}`); }
      else if (o.op === 'fight' && F.fightAct && (fight?.on || ['start', 'took'].includes(o.do || o.kind || o.type || o.what || o.a))) { const f = F.fightAct(fight || {}, o, v); if (f) fight = f; }
      else if (o.op === 'log' && o.text) lines.push(`${who}: ${String(o.text).slice(0, 400)}`);
      else if (o.op === 'took' && o.key && !(v.d.gained || []).some(g => g === o.key)) {
        gained.push(String(o.key).slice(0, 220));
        for (const [f, n] of Object.entries(o.ship || {})) if (['fuel', 'hull', 'shields'].includes(f)) ship[f] = Math.max(0, Math.min(f === 'shields' ? 99 : 20, (ship[f] || 0) + Math.max(-40, Math.min(40, Number(n) || 0))));
        const fav = Object.fromEntries(Object.entries(o.favor || {}).filter(([f, n]) => FACTIONS.includes(f) && Number.isFinite(n)).map(([f, n]) => [f, Math.max(-5, Math.min(5, n))]));
        if (Object.keys(fav).length) for (const x of crewOf(v)) if (x.id !== o.from && (x.state || 'alive') === 'alive') gifts.push({ id: newId(), to: x.id, from: o.from || '', item: null, serum: 0, scraps: 0, favor: fav, at: Date.now() });
        if (Object.keys(fav).length && BN.favorPatch) Object.assign(exPatch, BN.favorPatch(v, fav, exPatch.banner || v.d.banner));      // the crew's own faction keeps it for those who join later
        if (a.d.said) lines.push(String(a.d.said).slice(0, 400));
      }
      else if (o.op === 'give' && o.to) {
        const it2 = o.item?.id || o.item?.name ? { id: String(o.item.id || '').slice(0, 60), name: String(o.item.name || o.item.id).slice(0, 60), n: Math.max(1, Math.min(99, Number(o.item.n) || 1)) } : null;
        gifts.push({ id: newId(), to: String(o.to).slice(0, 12), from: String(a.d.op.from || ''), item: it2, serum: Math.max(0, Math.min(100000, Number(o.serum) || 0)), scraps: Math.max(0, Math.min(100000, Number(o.scraps) || 0)), favor: null, at: Date.now() });
        if (a.d.said) lines.push(String(a.d.said).slice(0, 400));
      }
      else if (o.op === 'purse') {
        const k2 = o.what === 'scraps' ? 'scraps' : 'serum', n2 = Math.max(-100000, Math.min(100000, Math.round(Number(o.by) || 0))), purse = { serum: 0, scraps: 0, ...(purse2 || exPatch.purse || v.d.purse) };
        if (n2 >= 0) purse[k2] += n2; else if (purse[k2] >= -n2 && o.to) { purse[k2] += n2; gifts.push({ id: newId(), to: String(o.to).slice(0, 12), from: '', item: null, serum: k2 === 'serum' ? -n2 : 0, scraps: k2 === 'scraps' ? -n2 : 0, favor: null, at: Date.now() }); } else { lines.push(`${who}: the purse has only ${purse[k2]} ${k2 === 'serum' ? 'Serum' : 'Scraps'}.`); continue; }
        purse2 = purse; if (a.d.said) lines.push(String(a.d.said).slice(0, 400));
      }
      else if (o.op === 'pursefuel') { const purse = { serum: 0, scraps: 0, ...(purse2 || exPatch.purse || v.d.purse) }, fp = fuelPrice(), want = Math.max(0, Math.min(Math.round(Number(o.n) || 0), 20 - (ship.fuel || 0), fp ? Math.floor(purse.serum / fp) : 20));
        if (!want) { lines.push(`${who}: the crew purse couldn’t pay for any Fuel (${purse.serum} Serum).`); continue; } purse.serum -= want * fp; ship.fuel = (ship.fuel || 0) + want; purse2 = purse; lines.push(`${who} refuelled ${want} Fuel from the crew purse${fp ? ` (${want * fp} Serum)` : ''}.`); }
      else if (o.op === 'upkeep') { owed2 = Math.max(0, (owed2 ?? v.d.owed ?? 0) - Math.max(0, Number(o.paid) || 0)); if (a.d.said) lines.push(String(a.d.said).slice(0, 400)); }
      else if (o.op === 'quest' && o.text) quests.push({ id: newId(), text: String(o.text).slice(0, 300), by: a.owner, at: Date.now(), done: false, ...(Number(o.side) > 0 ? { side: Number(o.side) } : {}) });
      // a crewmate ticks a quest off (or back on): the runner's quest log keeps it
      else if (o.op === 'qdone') { const base = [...(exPatch.quests || v.d.quests || [])], hit = q => (o.id && q.id === o.id) || (!o.id && q.text === o.text), i = base.findIndex(hit), j = i < 0 ? quests.findIndex(hit) : -1; if (i < 0 && j < 0) continue;
        const q0 = i >= 0 ? base[i] : quests[j]; if (!!q0.done === !!o.done) continue; if (i >= 0) { base[i] = { ...q0, done: !!o.done }; exPatch.quests = base; } else quests[j] = { ...q0, done: !!o.done };
        lines.push(`${who} ${o.done ? 'ticked off' : 'reopened'}: ${plainLinks(q0.text).slice(0, 200)}`); }
      // a crewmate gives up the sidequest
      else if (o.op === 'side' && o.drop !== undefined) { const vv = { ...v, d: { ...v.d, ...exPatch } }; if (!vv.d.side || vv.d.side.gone || (Number(o.drop) || 0) !== (Number(vv.d.side.n) || 0)) continue; const p3 = dropSide(vv, `${who} gave up the sidequest.`); exPatch.side = p3.side; exPatch.quests = p3.quests; lines.push(`${who} gave up the sidequest.`); }
      else if (o.op === 'scar') { if (scarAt) { lines.push(`${who}’s Abyssal Scar came after another one for the same crash: one scar each time (the second was rolled on their own sheet).`); continue; }
        ship.hull = 10; ship.fuel = 10; scarAt = true; const se = scarEnds(fight, ship); fight = se.fight; ship.cargo = se.cargo; if (a.d.said) lines.push(`${String(a.d.said).slice(0, 400)}${se.text}`); }
      else if (o.op === 'helm') { if (o.ask) { more.helm = { from: a.owner, at: Date.now() }; lines.push(`${who} asks to take the helm.`); } else if (o.no && (more.helm ?? v.d.helm)?.from === a.owner) more.helm = null; }
      else if (o.op === 'link' && Number.isInteger(o.i) && (more.links || v.d.links || [])[o.i]) { const L = [...(more.links || v.d.links)], aff = Math.max(0, Math.min(3, Math.round(Number(o.aff) || 0))); L[o.i] = { ...L[o.i], aff }; more.links = L; if (a.d.said) lines.push(`${who}: ${String(a.d.said).slice(0, 200)}`); }
      else if (o.op === 'unpaid' && Array.isArray(o.ids)) { const gone = ship.crew.filter(c => o.ids.includes(c.id)); if (gone.length) { ship.crew = ship.crew.filter(c => !o.ids.includes(c.id)); lines.push(String(a.d.said || `${gone.map(c => c.name).join(' and ')} left the crew.`).slice(0, 300)); } }
      else if (o.op === 'cargo' && o.add?.id && (ship.cargo || []).length < (F.cargoCap ? F.cargoCap(v) : 6)) { ship.cargo = [...(ship.cargo || []), { id: String(o.add.id).slice(0, 60), name: String(o.add.name || o.add.id).slice(0, 60), n: Math.max(1, Math.min(99, Number(o.add.n) || 1)) }]; lines.push(`${who} put ${o.add.name || o.add.id} in the Cargo Hold.`); }
      // a crewmate's expansion or campaign button (Cybersphere, Wanted, Genesis, stories, captures...): campaign.js / expand.js say what it changes.
      // applyAct(v, o, { who, from }) → { fields?, ship?, text? } or null; it may not set fight or log (lines go in text).
      else if ((o.op === 'ex' || o.op === 'cm') && (o.op === 'ex' ? EX.applyAct : CM.applyAct)) {
        const vv = { ...v, d: { ...v.d, ...exPatch, ...more, ship, ...(purse2 ? { purse: purse2 } : {}), ...(owed2 !== null ? { owed: owed2 } : {}) } }, p2 = (o.op === 'ex' ? EX.applyAct : CM.applyAct)(vv, o, { who, from: a.owner });
        if (p2) { const acc = { exPatch, ship, gifts, more, lines, purse: purse2, owed: owed2 }; foldAct(p2, acc, v); purse2 = acc.purse; owed2 = acc.owed; }
      }
      // a crewmate's button of the crew's own faction (The Sixth Banner): banner.js replays it with their dice; it may start a fight
      else if (o.op === 'bn' && BN.applyAct) {
        const vv = { ...v, d: { ...v.d, ...exPatch, ...more, ship, fight, ...(purse2 ? { purse: purse2 } : {}), ...(owed2 !== null ? { owed: owed2 } : {}) } }, p2 = BN.applyAct(vv, o, { who, from: a.owner });
        if (p2) { if (p2.fight && !fight?.on) fight = p2.fight; if (p2.fields?.purse) purse2 = { serum: 0, scraps: 0, ...p2.fields.purse }; const acc = { exPatch, ship, gifts, more, lines, purse: purse2, owed: owed2 }; foldAct(p2, acc, v); purse2 = acc.purse; owed2 = acc.owed; }
      }
      else if (o.op === 'recruit' && o.member && get('roles', o.member.role) && (ship.crew || []).length + crewOf(v).filter(c => (c.state || 'alive') === 'alive').length < 4) {
        const m = o.member, r = get('roles', m.role), sk = (r.skills || []).find(x => x.name === m.skills?.[0]);
        ship.crew = [...(ship.crew || []), { id: newId(8), name: String(m.name || r.name).slice(0, 60), role: r.id, hp: 20, hired: !!m.hired, gear: [...(r.gear || [])].slice(0, 8), ...(sk ? { skills: [sk.name] } : {}), ...(m.hired && crewOf(v).some(c => c.id === m.pay) ? { pay: m.pay, at: v.d.cycle || 0 } : {}) }];
        if (a.d.said) lines.push(`${who}: ${String(a.d.said).slice(0, 300)}`); }
      else if (o.op === 'hangar' && o.do) { const r = hangarOp(ship, o.do, null); if (!r.why) { Object.assign(ship, r.ship); if (r.text) lines.push(`${who}: ${r.text}`); } }
    }
    const log = lines.reduce((l, text) => [...l, { c: v.d.cycle || 0, s: v.d.s || 0, h: v.d.at || 0, text, at: Date.now() }], v.d.log || []).slice(-400);
    put({ ...exPatch, ...more, ship, fight, log, ...(scarAt ? { at: 0, scarC: v.d.cycle || 0 } : {}), ...(gained.length ? { gained: [...(exPatch.gained || v.d.gained || []), ...gained].slice(-600) } : {}), ...(gifts.length ? { gifts: [...(v.d.gifts || []), ...gifts].slice(-300) } : {}), ...(purse2 ? { purse: purse2 } : {}), ...(owed2 !== null ? { owed: owed2 } : {}), ...(quests.length ? { quests: [...(exPatch.quests || v.d.quests || []), ...quests] } : {}), acts: [...(v.d.acts || []), ...list.map(a => a.id)].slice(-300), taker: { page: lease(v)?.page || v.d.taker?.page, at: Date.now() } }); book.soon?.(120);
  }
  tick(); const stop = book.listen(tick);
  window.addEventListener('hashchange', () => stop(), { once: true });
  // Every 1.5 s while something is on the way (a fight, a crewmate's act), else every 4 s.
  let beat = 0, wasAway = null, lateWas = false; const live = setInterval(() => { if (!root.isConnected || !location.hash.startsWith(`#/ap/v/${id}`)) return clearInterval(live); const v = book.get(id); beat++;
    // a crewmate's press that hasn't been applied for a while: the pending sign turns into a warning
    if (v && !mine(v)) { const w0 = waiting(v), late = !!w0.length && Date.now() - Math.min(...w0.map(a => Number(a.d.at) || Date.now())) >= 45e3; if (late !== lateWas) { lateWas = late; draw(); } }
    // whoever runs it is "here" while the page is open: crewmates may take over only after a long time without this
    if (v && mine(v) && !v.d.over && document.visibilityState !== 'hidden' && Date.now() - (Number(v.d.here) || 0) > 4 * 60e3) book.put({ id, kind: 'a', see: seeOf(v), d: { ...v.d, here: Date.now() } }, { undo: false });
    // a crewmate's open page says so (their "still reading" ends a few minutes after they leave); the helm box redraws when the runner has been away long enough
    if (v && !mine(v) && !v.d.over && document.visibilityState !== 'hidden' && crewOf(v).some(c => c.owner === me())) hereBeat(v);
    if (v && !mine(v)) { const away = Date.now() - lastSeen(v) >= AWAY; if (away !== wasAway) { wasAway = away; if (beat > 1) draw(); } } const busy = v && (v.d.fight?.on || waiting(v).length || (mine(v) && actsFor(v).length)); if (busy || beat % 3 === 0) book.fresh?.(1400); }, 1500);
  fightEvents(root, id, { put, act: op => sendAct(book.get(id), { op: 'fight', ...op }) });

  root.addEventListener('click', e => {
    const g = e.target.closest('[data-hex]'), b = e.target.closest('button'), v = book.get(id); if (!v) return; const d = v.d, s = viewS ?? (d.s || 0), onShip = s === (d.s || 0);
    if (b && document.activeElement?.tagName === 'SELECT' && root.contains(document.activeElement)) document.activeElement.blur();      // phones keep a picker focused after a tap: it would hold the repaint back
    if (b) for (const k0 of [...picks.keys()]) if (!k0.startsWith('SELECT')) picks.delete(k0);      // typed words a button used aren't put back
    if (b?.dataset.cmHyper !== undefined && mine(v)) return hyperUp(v);
    if (b?.dataset.cmArmed) { const k = Object.keys(b.dataset).find(y => y.startsWith('cm') && y !== 'cmArmed'), attr = k && `data-${k.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`; armed = armed.filter(a => !(a.attr === attr && a.val === b.dataset[k])); }
    if (b && !g && b.dataset.bn !== undefined) { BN.bannerClick(b, v, { byName: cloud.who()?.me?.name || nameOf(me()), put, logLine, runs: mine(v), sheets: payers(v), saveSheet: c2 => save(c2, c2.owner), toast, atSettlement: atSettlement(v), act: (op, said) => sendAct(v, op, said) }); return; }
    if (b && !g) { const c1 = CM.campaignClick(b, forCampaign(v), { put, logLine, runs: mine(v), sheets: payers(v), saveSheet: c2 => save(c2, c2.owner), toast, atSettlement: atSettlement(v), act: (op, said) => sendAct(v, op, said) }); if (c1) return; const e1 = EX.expandClick(b, v, { put, logLine, runs: mine(v), sheets: payers(v), saveSheet: c2 => save(c2, c2.owner), toast, atSettlement: atSettlement(v), act: (op, said) => sendAct(v, op, said) }); if (e1 && e1.scar) return scar(v, e1.who ? String(e1.who) : b); if (e1) return; }
    if (g) { const n = Number(g.dataset.hex); if (mine(v) && onShip && !d.over && !(d.fight?.on && !d.fight.sim) && movable(v).includes(n) && pick === n) { hideHolo(); return tryMove(n); } pick = n; draw(); holo(v, n); if (innerWidth < 820) root.querySelector('.ap-side .ap-hex')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (!b) return; const x = b.dataset;
    if (x.move) return tryMove(Number(x.move));
    if (x.goto) { const t = root.querySelector(x.goto); if (t) { if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
    if (x.waitme !== undefined) { setWait(v, x.waitme === '1'); toast(x.waitme === '1' ? `${nameOf(v.owner)} sees that you’re still reading.` : 'Marked ready.'); return; }
    if (x.helmask !== undefined) { sendAct(v, { op: 'helm', ask: true }, `${cloud.who()?.me?.name || 'A crewmate'} asks to take the helm.`); toast(`Asked ${nameOf(v.owner)}. If they’re away for ${Math.round(AWAY / 60e3)} minutes, you can take over yourself.`); return; }
    if (x.helmtake !== undefined) { const v2 = book.get(id), away = Date.now() - lastSeen(v2) >= AWAY, handed = v2.d.heir?.to === me(); if (!handed && !away) return toast(`${nameOf(v2.owner)} was here ${Math.max(1, Math.round((Date.now() - lastSeen(v2)) / 60e3))} minutes ago: ask them to hand it over.`, true);
      if (!ask(handed ? 'Take the helm? You’ll run the voyage from now on: the map, the ship and the crew’s changes. Everyone’s pages follow you to its new address.' : `Take over from ${nameOf(v2.owner)}? You’ll run the voyage from now on, and everyone’s pages follow you to its new address.`)) return toast('You stay crew.'); b.disabled = true; b.textContent = 'Taking the helm…';
      try { return takeOver(v2, handed ? 'handed' : 'away', x.helmtake); } catch (err) { b.disabled = false; console.warn('Astroprisma take-over:', err); return toast(`Taking the helm didn’t work: ${err?.message || err}. Try again, or reload the page.`, true); } }
    if (x.helmno !== undefined) { if (mine(v)) return put({ helm: null, log: logLine(v, `${nameOf(d.helm?.from)} keeps their seat as crew.`) }); sendAct(v, { op: 'helm', no: true }, ''); toast('You stay crew.'); return; }
    if (x.handto !== undefined && mine(v)) { const to = Number(x.handto !== '' ? x.handto : root.querySelector('[data-handwho]')?.value); if (!Number.isFinite(to) || to === me()) return toast('Pick who takes the helm.', true);
      if (d.mode === 'gm') { const sv = secret(v); book.put({ id: `hand${id}`, kind: 'a', see: [to], d: { g: G, t: 'gmhand', v: id, hexes: sv?.d.hexes || {}, notes: sv?.d.notes || '', fights: sv?.d.fights || [] } }, { undo: false }); }
      put({ heir: { to, at: Date.now() }, helm: null, log: logLine(v, `${cloud.who()?.me?.name || 'The captain'} handed the voyage to ${nameOf(to)}: it’s theirs once they take the helm.`) }); return toast(`Handed to ${nameOf(to)}. Their page now shows “Take the helm”: once they press it, the voyage is theirs and your page follows. (“Take it back” undoes it until then.)`); }
    if (x.handcancel !== undefined && mine(v)) { if (book.get(`hand${id}`)) book.remove(`hand${id}`, { undo: false }); put({ heir: null, log: logLine(v, `${cloud.who()?.me?.name || 'The captain'} kept the voyage after all.`) }); return toast('You keep the helm.'); }
    if (x.repair !== undefined) return repairShip(v);
    if (x.skill !== undefined) return useSkillOut(v, x.skill);
    if (x.aff !== undefined) { const [kd, i, n] = x.aff.split('.'); const want = Number(n);
      if (kd === 'l') { const l = (d.links || [])[Number(i)]; if (!l) return; const aff = (l.aff || 0) === want ? want - 1 : want; if (mine(v)) return put({ links: d.links.map((y, j) => (j === Number(i) ? { ...y, aff: Math.max(0, Math.min(3, aff)) } : y)), ...(aff > (l.aff || 0) ? { log: logLine(v, `${l.name}: Affinity ${aff} of 3.`) } : {}) }); return sendAct(v, { op: 'link', i: Number(i), aff: Math.max(0, Math.min(3, aff)) }, `${l.name}: Affinity ${aff} of 3.`); }
      const it = book.get(i); if (!it) return; const aff = (Number(it.d.aff) || 0) === want ? want - 1 : want; if (book.mine(it)) book.put({ ...it, d: { ...it.d, aff: Math.max(0, Math.min(3, aff)) } }); else toast(`Only ${nameOf(it.owner)} or ${nameOf(v.owner)} (once it’s kept) can change it.`, true); return; }
    if (x.joincrew !== undefined) { const box = root.querySelector('[data-cname]'); if (!box) return toast('The crew is full (4, Spacefarers included).', true); box.value = x.joincrew; box.closest('.ap-add')?.scrollIntoView({ block: 'center' }); root.querySelector('[data-crole]')?.focus(); return toast('At 3 Affinity they may join (book p.22-23): pick their role, then Recruit.'); }
    if (x.show) { const k = key(s, Number(x.show)), en = secret(v)?.d.hexes?.[k]; if (!en) return; put({ hexes: { ...d.hexes, [k]: en }, log: logLine(v, `Hex ${x.show}: ${en.name}.`) }); }
    if (x.moonex && mine(v)) { const n = Number(x.moonex), k = key(s, n), gmH = d.mode === 'gm' && secret(v)?.d.hexes?.[k]?.steps, e = gmH ? secret(v).d.hexes[k] : d.hexes?.[k]; if (!e?.steps || n !== d.at) return toast('Be in the hex to explore its moon.', true);
      const m = BN.moonsOf(e), i = moonsDone(e) + 1; if (i > m) return toast('Every moon here is explored.', true); if ((e.bodyC ?? e.cycle) === (d.cycle || 0)) return toast('One body per visit: explore the next moon on a later visit.', true);
      const steps = rollChain('satellite-type').map(st => ({ ...st, moon: i })), en = { ...e, steps: [...e.steps, ...steps], bodyC: d.cycle || 0 };
      out = `<div class="ap-panel ap-found"><h2>Hex ${n}: moon ${i}</h2>${chainHtml(steps)}</div>`;
      if (gmH) return putSecret({ hexes: { ...(secret(v)?.d.hexes || {}), [k]: en } }); return put({ hexes: { ...d.hexes, [k]: en }, log: logLine(v, `Hex ${n}: moon ${i} explored.`) }); }
    if (x.reroll) { const n = Number(x.reroll), t = ringTable(ringOf(n)); if (!t) return; if (!sure(`reroll${n}`, `Roll hex ${n} again? What’s there now is replaced.`)) return; const steps = rollChain(t.id), en = { ...found(steps), steps, cycle: d.cycle, at: Date.now() }, k = key(s, n);
      out = `<div class="ap-panel ap-found"><h2>Hex ${n}: rolled again</h2>${chainHtml(steps)}</div>`; if (d.mode === 'gm') putSecret({ hexes: { ...(secret(v)?.d.hexes || {}), [k]: en } }); else put({ hexes: { ...d.hexes, [k]: en } }); }
    if (x.placeroll) { const n = Number(x.placeroll), k = key(s, n), was = d.hexes?.[k], t = ringTable(ringOf(n)); if (!was || !t) return; const used = { ...(d.used || {}) }, steps = rollChain(t.id, tid => used[tid] || []);
      for (const st of steps) used[st.table] = [...(used[st.table] || []), st.at]; const en = { ...found(steps), name: was.name, kind: was.kind || found(steps).kind, placed: true, steps, cycle: d.cycle, at: Date.now() };
      out = `<div class="ap-panel ap-found"><h2>Hex ${n}: ${esc(was.name)}</h2>${chainHtml(steps)}</div>`; if (d.mode === 'gm') { putSecret({ hexes: { ...(secret(v)?.d.hexes || {}), [k]: en } }); return draw(); } return put({ hexes: { ...d.hexes, [k]: en }, used, log: logLine(v, `Hex ${n}, ${was.name}: ${found(steps).name}.`) }); }
    if (x.again) { const t = get('tables', x.again); if (!t) return; out = `<div class="ap-panel ap-found">${chainHtml(rollChain(t.id))}</div>`; draw(); }
    if (x.fight) { const refs = JSON.parse(x.fight), k = key(s, Number(x.fhex)), bd = Number(x.fbody) || 0, kb = bd ? `${k}:m${bd}` : k; startFight(id, refs, { put, crew: crewOf(v), key: kb });
      const mark = e2 => (bd ? { ...e2, foughtB: { ...(e2.foughtB || {}), [bd]: true } } : { ...e2, fought: true });      // the fought flag is per body: the planet, or one moon
      const v2 = book.get(id), sv = secret(v2)?.d.hexes?.[k]; if (sv) putSecret({ hexes: { ...secret(v2).d.hexes, [k]: mark(sv) } }); if (v2.d.hexes?.[k]) put({ hexes: { ...v2.d.hexes, [k]: mark(v2.d.hexes[k]) } }); return; }
    if (x.oracle !== undefined) return window.dispatchEvent(new CustomEvent('ap:dock', { detail: { open: true, tab: x.oracle || 'ask' } }));
    if (x.pin !== undefined) { const box = root.querySelector('[data-pintext]'), txt = box?.value.trim().slice(0, 300); if (!txt) return; const n = Number(x.pin), k = key(s, n);
      if (mine(v)) put({ pins: { ...(d.pins || {}), [k]: [...(d.pins?.[k] || []), { text: txt, by: me() }] } }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', k: 'pin', v: id, s, h: n, text: txt } }); return; }
    if (x.unpin !== undefined) { const [k, i] = x.unpin.split('|'); if (book.get(i)) return book.remove(i); const list = [...(d.pins?.[k] || [])]; list.splice(Number(i), 1); return put({ pins: { ...d.pins, [k]: list } }); }
    if (x.place !== undefined) { const n = Number(x.place), nm = root.querySelector('[data-placename]')?.value.trim(), kind = root.querySelector('[data-placekind]')?.value || 'event', hush = d.mode === 'gm' && root.querySelector('[data-placesecret]')?.checked; if (!nm) return toast('Give the place a name.', true);
      const en = { name: nm.slice(0, 80), kind, placed: true, hand: true, cycle: d.cycle || 0, at: Date.now() };
      if (hush) { putSecret({ hexes: { ...(secret(v)?.d.hexes || {}), [key(s, n)]: en } }); toast(`Hex ${n} marked: only you see it until you show the crew.`); return draw(); }
      return put({ hexes: { ...d.hexes, [key(s, n)]: en }, log: logLine(v, `Marked hex ${n} on the map: ${nm}.`) }); }
    if (x.adopt !== undefined) { const it = book.get(x.adopt); if (!it) return; const a = [...(d.adopt || []), it.id];
      if (it.d.k === 'quest') return put({ adopt: a, quests: [...(d.quests || []), { id: newId(), text: it.d.text, done: !!it.d.done }] });
      if (it.d.k === 'link') return put({ adopt: a, links: [...(d.links || []), { name: it.d.name, loc: it.d.loc || '', data: it.d.data || '', aff: Math.max(0, Math.min(3, Number(it.d.aff) || 0)) }] }); }
    if (x.dropnote !== undefined) return book.remove(x.dropnote);
    if (x.npc !== undefined) { npc = rollNpc(); draw(); return root.querySelector('.ap-npc')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    if (x.savenpc !== undefined && npc) { const l = { name: npc.name, loc: '', data: npc.data, aff: 0 }; if (mine(v)) put({ links: [...(d.links || []), l] }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', k: 'link', v: id, ...l } }); npc = null; return draw(); }
    if (x.tojournal !== undefined) { const txt = x.tojournal.slice(0, 1200); if (mine(v)) put({ log: written(v, txt) }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', v: id, text: txt, c: d.cycle || 0, col: dockColor() } }); return; }
    if (x.toquest !== undefined) { const txt = x.toquest.slice(0, 300); if (mine(v)) put({ quests: [...(d.quests || []), { id: newId(), text: txt, done: false }] }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', k: 'quest', v: id, text: txt, done: false } }); return; }
    if (x.take !== undefined || x.troll !== undefined || x.tchoose !== undefined) { b.disabled = true; return takeOffer(v, JSON.parse(x.take || x.troll || x.tchoose), x.troll !== undefined ? 'roll' : x.tchoose !== undefined ? 'choose' : 'take'); }
    if (x.hangarfix !== undefined && mine(v)) { const sh = { ...SHIP(), ...d.ship }; if (sh.hull >= 20) return; return put({ ship: { ...sh, hull: 20 }, log: logOf(v, `The Hangar repaired the Hull again (${sh.hull} → 20) after the fight.`) }), toast('The Hangar repaired the Hull: 20/20.'); }
    // a trader met on the way: one item at the book's price, from the buyer's own sheet
    if (x.shopbuy !== undefined) { const k2 = x.shopbuy, g = get('gear', root.querySelector(`[data-shopg="${CSS.escape(k2)}"]`)?.value || ''), c = payers(v).find(p2 => p2.id === root.querySelector(`[data-shopwho="${CSS.escape(k2)}"]`)?.value);
      if (!g) return toast('Pick what to buy.', true); if (!c) return toast('Pick who buys it (your own Spacefarer).', true); const cost = Number(g.cost?.serum) || 0; if ((Number(c.serum) || 0) < cost) return toast(`${c.name || 'They'} ha${c.name ? 's' : 've'} ${c.serum || 0} Serum: the ${g.name} is ${cost}.`, true);
      const res = applyEffect({ ...empty(), add: { serum: -cost }, gear: [g.id] }, { c, ship: { ...SHIP(), ...d.ship }, cargoToSheet: true }); if (res.c) save(res.c, c.owner);
      const line = `${c.name || 'A Spacefarer'} bought a ${g.name} for ${cost} Serum from the trader.`; if (mine(v)) put({ log: logOf(v, line) }); else sendAct(v, { op: 'log', text: line }, line); return toast(line); }
    // a fuel stop on the way: its own price a Fuel, paid from a sheet (or the crew purse on the runner's page)
    if (x.stopfuel !== undefined) { const o2 = (() => { try { return JSON.parse(x.stopfuel); } catch { return {}; } })(), price = Math.max(1, Number(o2.price) || 0), ship = { ...SHIP(), ...d.ship }, room = 20 - ship.fuel, n2 = Math.max(1, Math.min(room, Number(root.querySelector(`[data-stopn="${CSS.escape(o2.key || '')}"]`)?.value) || 0)), c = payers(v).find(p2 => p2.id === root.querySelector(`[data-stopwho="${CSS.escape(o2.key || '')}"]`)?.value);
      if (room <= 0) return toast('The tank is full.', true); if (!c) return toast('Pick who pays (your own Spacefarer).', true); const cost = n2 * price; if ((Number(c.serum) || 0) < cost) return toast(`${n2} Fuel is ${cost} Serum: ${c.name || 'they'} ha${c.name ? 's' : 've'} ${c.serum || 0}.`, true);
      save({ ...c, serum: (Number(c.serum) || 0) - cost }, c.owner); const line = `${c.name || 'A Spacefarer'} bought ${n2} Fuel for ${cost} Serum (${price} a Fuel).`;
      if (mine(v)) put({ ship: { ...ship, fuel: ship.fuel + n2 }, log: logOf(v, line) }); else sendAct(v, { op: 'took', key: `${o2.key}:fuel${Date.now()}`, ship: { fuel: n2 }, favor: {}, from: c.id }, line); return toast(line); }
    if (x.refuel !== undefined) { const pick0 = root.querySelector('[data-refuelwho]')?.value, c = payers(v).find(p2 => p2.id === pick0) || null, n2 = Math.max(1, Math.min(20, Number(root.querySelector('[data-refueln]')?.value) || 0)), ship = { ...SHIP(), ...d.ship }, fp = fuelPrice(), room = 20 - ship.fuel;
      if (room <= 0) return toast('The tank is full.', true);
      if (pick0 === 'purse') { const p = { serum: 0, scraps: 0, ...(d.purse || {}) }, want = Math.min(n2, room, fp ? Math.floor(p.serum / fp) : room); if (want <= 0) return toast(`The crew purse has ${p.serum} Serum: 1 Fuel costs ${fp}.`, true);
        const said = `Refuelled ${want} Fuel${fp ? ` for ${want * fp} Serum` : ''} from the crew purse.`; if (want < Math.min(n2, room)) toast(`${said} That’s all the purse covers.`);
        if (mine(v)) return put({ ship: { ...ship, fuel: ship.fuel + want }, purse: { ...p, serum: p.serum - want * fp }, log: logLine(v, said) }); sendAct(v, { op: 'pursefuel', n: want }, `${cloud.who()?.me?.name || 'A crewmate'}: ${said}`); return toast(`Sent to ${nameOf(v.owner)}: ${said}`); }
      if (!c) return toast('Pick who pays.', true);
      const can2 = fp ? Math.floor((c.serum || 0) / fp) : room, want = Math.min(n2, room, can2);      // buys what the payer can afford
      if (want <= 0) return toast(`${c.name || 'This Spacefarer'} has ${c.serum || 0} Serum: 1 Fuel costs ${fp}. Try the crew purse or a crewmate.`, true);
      const price = want * fp; save({ ...c, serum: c.serum - price }, c.owner); const said = `${c.name || 'A Spacefarer'} refuelled ${want} Fuel${fp ? ` for ${price} Serum` : ''}.`; if (want < Math.min(n2, room)) toast(`${said} That’s all their Serum covers.`);
      if (mine(v)) return put({ ship: { ...ship, fuel: ship.fuel + want }, log: logLine(v, said) }); return sendAct(v, { op: 'ship', field: 'fuel', by: want }, said); }
    if (x.wiredoc !== undefined) { const c = one(x.wiredoc); if (c) { save({ ...c, hp: 20 }, c.owner); if (mine(v)) put({ log: logLine(v, `${c.name} was patched up at the Wiredoc: Health 20.`) }); } return; }
    if (x.purse) {
      const pid = root.querySelector('[data-pursewho]')?.value, far = !payers(v).some(x => x.id === pid) && giftable(v).find(x => x.id === pid), c = payers(v).find(x => x.id === pid) || far, n0 = Math.round(Number(root.querySelector('[data-pursen]')?.value) || 0), n2 = Math.max(1, Math.min(100000, n0)), k2 = root.querySelector('[data-pursek]')?.value === 'scraps' ? 'scraps' : 'serum', nm = k2 === 'serum' ? 'Serum' : 'Scraps';
      if (!c) return toast('Pick who.', true); if (n0 < 1) return toast('Type how much (1 or more).', true); const p = { serum: 0, scraps: 0, ...(d.purse || {}) };
      // a game master with no Spacefarer of their own: the money reaches the crewmate's sheet as a gift (and comes from it the same way)
      if (far) { if (x.purse === 'in' && (Number(c[k2]) || 0) < n2) return toast(`${c.name || 'This Spacefarer'} has ${c[k2] || 0} ${nm}.`, true); if (x.purse === 'out' && p[k2] < n2) return toast(`The purse has ${p[k2]} ${nm}: you asked for ${n2}.`, true);
        const by = x.purse === 'in' ? -n2 : n2, said = x.purse === 'in' ? `${c.name} put ${n2} ${nm} in the crew purse (by ${cloud.who()?.me?.name || 'the game master'}).` : `${c.name} got ${n2} ${nm} from the crew purse (by ${cloud.who()?.me?.name || 'the game master'}).`;
        return put({ purse: { ...p, [k2]: p[k2] - by }, gifts: [...(d.gifts || []), { id: newId(), to: c.id, from: '', item: null, serum: 0, scraps: 0, add: { [k2]: by }, favor: null, at: Date.now() }].slice(-300), log: logLine(v, said) }); }
      if (x.purse === 'in') { if ((c[k2] || 0) < n2) return toast(`${c.name || 'This Spacefarer'} has ${c[k2] || 0} ${nm}.`, true); save({ ...c, [k2]: c[k2] - n2 }, c.owner); const said = `${c.name} put ${n2} ${nm} in the crew purse.`;
        if (mine(v)) return put({ purse: { ...p, [k2]: p[k2] + n2 }, log: logLine(v, said) }); return sendAct(v, { op: 'purse', what: k2, by: n2 }, said); }
      if (p[k2] < n2) return toast(`The purse has ${p[k2]} ${nm}: you asked for ${n2}.`, true); const said = `${c.name} took ${n2} ${nm} from the crew purse.`;
      if (mine(v)) { save({ ...c, [k2]: (c[k2] || 0) + n2 }, c.owner); return put({ purse: { ...p, [k2]: p[k2] - n2 }, log: logLine(v, said) }); }
      return sendAct(v, { op: 'purse', what: k2, by: -n2, to: c.id }, said);
    }
    if (x.payupkeep !== undefined && !mine(v)) { const c = one(root.querySelector('[data-upwho]')?.value), owe = d.owed || 0; if (!c) return toast('Pick who pays.', true); if ((c.serum || 0) < owe) return toast(`${c.name || 'This Spacefarer'} needs ${owe} Serum and has ${c.serum || 0}.`, true); save({ ...c, serum: c.serum - owe }, c.owner); return sendAct(v, { op: 'upkeep', paid: owe }, `${c.name} paid the crew’s upkeep: ${owe} Serum.`); }
    if (x.payupkeep !== undefined) { const c = one(root.querySelector('[data-upwho]')?.value), owe = d.owed || 0; if (!c) return toast('Pick who pays.', true); if ((c.serum || 0) < owe) return toast(`${c.name || 'This Spacefarer'} needs ${owe} Serum and have ${c.serum || 0}. Unpaid crew leave the ship.`, true); save({ ...c, serum: c.serum - owe }, c.owner); return put({ owed: 0, log: logLine(v, `${c.name} paid the crew’s upkeep: ${owe} Serum.`) }); }
    if (x.scar !== undefined) { b.disabled = true; return scar(v, b); }
    if (x.scarclose !== undefined) { lastScar = null; return draw(); }
    if (x.quickfix !== undefined) { b.disabled = true; return quickFix(v, b); }
    if (x.mapstyle !== undefined) return put({ style: x.mapstyle });
    if (x.overlay !== undefined) { try { localStorage.setItem('ap.factionOverlay', overlayOn() ? '0' : '1'); } catch { /* private mode: it just stays off */ } return draw(); }
    if (x.sys !== undefined) { const to = Number(x.sys); if (to === (d.s || 0)) { viewS = null; pick = null; return draw(); } if (b.disabled) return toast('Reach the next system with a HyperLight jump: see the Campaign panel.', true); viewS = to; pick = null; hideHolo(); return draw(); }
    if (x.addq !== undefined) { const t = root.querySelector('[data-qtext]').value.trim().slice(0, 300); if (!t) return; if (mine(v)) put({ quests: [...(d.quests || []), { id: newId(), text: t, done: false }] }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', k: 'quest', v: id, text: t, done: false } }); }
    if (x.addl !== undefined) { const box = root.querySelector('[data-ltext]'), t = box.value.trim().slice(0, 120); if (!t) return toast('Write the connection’s name first.', true);
      if ((d.links || []).some(l => String(l.name).toLowerCase() === t.toLowerCase()) || crewAdds(v, 'link').some(a => String(a.d.name).toLowerCase() === t.toLowerCase())) return toast(`${t} is a connection already.`, true);
      box.value = ''; b.disabled = true; toast(`Connection added: ${t}.`); if (mine(v)) put({ links: [...(d.links || []), { name: t, loc: '', data: '', aff: 0 }] }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', k: 'link', v: id, name: t, loc: '', data: '' } }); }
    if (x.addc !== undefined) { const r = get('roles', root.querySelector('[data-crole]').value), nm = root.querySelector('[data-cname]').value.trim(); if (!r) return toast('Pick a role.', true);
      if ((d.ship?.crew || []).length + crewOf(v).filter(c => (c.state || 'alive') === 'alive').length >= 4) return toast('The crew is full: 4 in all, Spacefarers included (book p.24).', true);
      const story = !!root.querySelector('[data-cstory]')?.checked, why = recruitWhy(v, r), ok = r.banner ? { ok: BN.unlockedRole(v) === r.id } : r.faction ? canRecruit(r, [...payers(v), ...crewOf(v)]) : { ok: true };
      if (r.banner && !ok.ok) return toast(why, true);      // your own faction's signature role: only with level 4 and its Work (The Sixth Banner)
      if (!ok.ok && !story) return toast(`${why} Tick “A story or event says they join” when one does.`, true);
      // a game master has no Spacefarer of their own: the hire is paid by one of the crew's (their page pays the upkeep each cycle)
      const hired = root.querySelector('[data-chired]').checked, pay2 = hired ? (one(root.querySelector('[data-chirepay]')?.value) || payers(v)[0] || crewOf(v).find(c => (c.state || 'alive') === 'alive' && c.id === root.querySelector('[data-chirepay]')?.value) || crewOf(v).find(c => (c.state || 'alive') === 'alive')) : null, fee = upkeepFee(v);
      if (hired && !pay2) return toast('Hired crew are paid from a Spacefarer’s Serum: put a Spacefarer aboard first.', true);
      if (hired && (Number(pay2.serum) || 0) < fee) return toast(`${pay2.name || 'They'} ${pay2.name ? 'has' : 'have'} ${Number(pay2.serum) || 0} Serum: hired crew cost ${fee} Serum a cycle.`, true);
      if ((hired || r.banner) && !(atSettlement(v) || (BN.founded(v) && BN.ownAt(v, d.s || 0, d.at || 0).length))) return toast(`Crew are recruited at a Settlement you may trade at${BN.founded(v) ? ' (or at one of your own locations)' : ''}.`, true);
      const sks = r.skills || [], pick = String(root.querySelector('[data-cskill]')?.value || ''), [pr, pk] = pick.split('|');
      if (sks.length && pick && (pr !== r.id || !sks[Number(pk)])) return toast(`That skill isn’t one of the ${r.name}’s: pick one of theirs (${sks.map(x => x.name).join(', ')}).`, true);
      const sk = sks.length ? (pr === r.id && sks[Number(pk)] ? sks[Number(pk)] : sks[0]) : null;
      // NPC crew start with their role's equipment (book: 4 inventory slots, Armor from items; no swapping gear with them)
      const gear = [...(r.gear || [])].slice(0, 8);
      const member = { id: newId(8), name: nm || r.name, role: r.id, hp: 20, hired, gear, ...(sk ? { skills: [sk.name] } : {}), ...(hired ? { pay: pay2.id, at: d.cycle || 0 } : {}) }, said = `${nm || r.name} (${r.name}${sk ? `, ${sk.name}` : ''}) joined the crew${hired ? `, hired for ${fee} Serum a cycle, paid by ${pay2.name || 'a Spacefarer'}` : ''}${!ok.ok && story ? ' (a story says so)' : ''}.`;
      if (!mine(v)) { sendAct(v, { op: 'recruit', member }, said); toast('Sent to the ship.'); return draw(); }      // a crewmate recruits too: the runner's page adds them
      put({ ship: { ...SHIP(), ...d.ship, crew: [...(d.ship?.crew || []), member] }, log: logLine(v, said) }); }
    if (x.clearn !== undefined && mine(v)) { const c = [...(d.ship?.crew || [])], i = Number(x.clearn), cm = c[i], r = cm && get('roles', cm.role), nm = String(root.querySelector(`[data-clearnsk="${i}"]`)?.value || ''), payer = one(whoNear(root, b, 'clearnwho'));
      if (!cm || !r?.skills?.some(sk => sk.name === nm) || (cm.skills || []).includes(nm)) return toast('Pick a skill they don’t have yet.', true); if (!payer || (Number(payer.exp) || 0) < 10) return toast(`${payer?.name || 'They'} need 10 EXP for it.`, true);
      save({ ...payer, exp: (Number(payer.exp) || 0) - 10 }, payer.owner); c[i] = { ...cm, skills: [...(cm.skills || []), nm] }; return put({ ship: { ...SHIP(), ...d.ship, crew: c }, log: logLine(v, `${cm.name} learned ${nm} (10 EXP from ${payer.name || 'a Spacefarer'}).`) }); }
    if (x.dropc !== undefined) { const c = [...(d.ship?.crew || [])], gone = c[Number(x.dropc)]; if (!gone || !sure(`dropc${x.dropc}`, `Let ${gone.name} go?`)) return; c.splice(Number(x.dropc), 1); put({ ship: { ...SHIP(), ...d.ship, crew: c }, log: logLine(v, `${gone.name} left the crew.`) }); }
    if (Object.keys(x).some(k => k.startsWith('sy'))) return shipyard(v, x);
    if (x.cargo !== undefined) { const gg = get('gear', root.querySelector('[data-cargog]').value), t = root.querySelector('[data-cargon]').value.trim(); if (!gg && !t) return; put({ ship: { ...SHIP(), ...d.ship, cargo: [...(d.ship?.cargo || []), { id: gg?.id || '', name: gg?.name || t, n: 1 }] } }); }
    if (x.dropcargo !== undefined) { const c = [...(d.ship?.cargo || [])]; c.splice(Number(x.dropcargo), 1); put({ ship: { ...SHIP(), ...d.ship, cargo: c } }); }
    if (x.sideroll !== undefined && mine(v)) { const h = sideHere(v), c = one(whoNear(root, b, 'sidewho')); if (!h) return toast('This Settlement’s faction has no sidequests in your books.', true); if (!atSettlement(v)) return toast(barredWhy(v) || 'Sidequests are taken at a Settlement.', true);
      const why = sideWhy(v, c); if (why) return toast(why, true); const steps = rollChain(h.t.id), st = steps.find(y => y.table === h.t.id) || steps[0]; if (!st) return toast('Nothing to roll.', true);
      const n = (Number(d.side?.n) || 0) + 1, sq = { f: h.f, t: st.table, at: st.at, c: d.cycle || 0, n, key: `${d.s || 0}:${d.at || 0}:side${n}`, at0: Date.now(), by: c?.id || '' }, row = get('tables', st.table)?.rows?.[st.at];
      const qs = sideQuests({ d: { ...d, side: sq } }, sq);
      return put({ side: sq, quests: [...(d.quests || []), ...qs.map(text => ({ id: newId(), text, done: false, side: n, at: Date.now() }))], log: logLine(v, `${c?.name || 'The crew'} took a sidequest for the ${get('factions', h.f)?.name || h.f}: ${String(row?.text || row?.name || '').replace(/\[\[[a-z]:([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m0, id0, l0) => l0 || nameOfThing(id0)).replace(/\*\*/g, '').slice(0, 200)}`) }); }
    if (x.leavev !== undefined) { const c = payers(v).find(c2 => c2.id === x.leavev && c2.owner === me()); if (!c) return; if (!ask(`${c.name || 'Your Spacefarer'} leaves ${d.name || 'the voyage'}? They keep their sheet as it is (Health, scars, gear) and can come aboard another voyage.`)) return;
      save({ ...c, voyage: '', history: [...(c.history || []), { at: Date.now(), v: id, vname: d.name || 'Voyage', what: `Left ${d.name || 'the voyage'}` }].slice(-100) }, c.owner); const said = `${c.name || 'A Spacefarer'} left the crew.`; if (mine(v)) put({ log: logLine(v, said) }); else sysNote(v, said); return toast(said); }
    if (x.bounty !== undefined) { const f = x.bountyf, price = bountyPrice(), own0 = payers(v).find(c2 => c2.id === x.bounty), far = !own0 && giftable(v).find(c2 => c2.id === x.bounty), c = own0 || far; if (!c || !FACTIONS.includes(f) || !price) return;
      const pts = -(Number(c.favor?.[f]) || 0), cost = pts * price; if (pts <= 0) return toast(`${c.name || 'They'} owe nothing.`); if ((Number(c.serum) || 0) < cost) return toast(`${c.name || 'They'} need ${cost} Serum and have ${c.serum || 0}.`, true);
      const said = `${c.name || 'A Spacefarer'} paid off the bounty with the ${get('factions', f)?.name || f}: ${pts} point${pts > 1 ? 's' : ''}, ${cost} Serum (Favor back to 0).`;
      if (own0) save({ ...c, serum: c.serum - cost, favor: { ...(c.favor || {}), [f]: 0 } }, c.owner);
      if (mine(v)) return put({ ...(far ? { gifts: [...(d.gifts || []), { id: newId(), to: c.id, from: '', item: null, serum: 0, scraps: 0, add: { serum: -cost }, favor: { [f]: pts }, at: Date.now() }].slice(-300) } : {}), log: logLine(v, said) });
      sysNote(v, said); return toast(said); }
    if (x.sidedrop !== undefined) { if (!d.side || d.side.gone) return toast('There’s no sidequest to give up.', true); if (!ask('Give up the sidequest? It stays unfinished, with no reward, and the crew can take another one.')) return;
      if (!mine(v)) { sendAct(v, { op: 'side', drop: Number(d.side.n) || 0 }, `${cloud.who()?.me?.name || 'A crewmate'} gave up the sidequest.`); toast(`Sent to ${nameOf(v.owner)}: the sidequest is given up once their page applies it.`); return; }
      put(dropSide(v, `${cloud.who()?.me?.name || 'The crew'} gave up the sidequest.`)); return toast('Sidequest given up: the crew can take another one at a Settlement.'); }
    if (x.board !== undefined) { const c = one(x.board); if (!c || c.owner !== me()) return toast('That isn’t your Spacefarer.', true); if (crewOf(v).length + (d.ship?.crew || []).length >= 4) return toast('The crew is full (4, Spacefarers included).', true);
      const was = c.voyage && book.get(latest(c.voyage)); if (was && was.d.t === 'voyage' && !idsOf(v).includes(was.id)) { if (!sure(`board${c.id}`, `${c.name || 'Your Spacefarer'} is on ${was.d.name || 'another voyage'}: they leave it.`)) return; book.put({ id: newId(), kind: 'a', see: seeOf(was), d: { g: G, t: 'note', sys: 1, v: was.id, text: `${c.name || 'A Spacefarer'} left the crew for ${d.name || 'another voyage'}.`, c: was.d.cycle || 0 } }); }
      save({ ...c, voyage: id, history: [...(c.history || []), { at: Date.now(), v: id, vname: d.name || 'Voyage', what: `Joined ${d.name || 'the voyage'}` }].slice(-100) }, c.owner); toast(`${c.name || 'Your Spacefarer'} is aboard.`); return draw(); }
    if (x.givego !== undefined) { if (!mine(v) || d.mode !== 'gm') return toast('Only the game master gives items this way.', true); const gid = whoNear(root, b, 'givegear'), g = gid && get('gear', gid), c = crewOf(v).find(y => y.id === x.givego);
      if (!g) return toast('Pick an item first.', true); if (!c) return toast('That Spacefarer isn’t aboard any more.', true);
      return put({ gifts: [...(d.gifts || []), giftOf(c.id, g.id)].slice(-300), log: logLine(v, `The game master gave ${c.name || 'a Spacefarer'} ${g.name}.`) }); }
    if (x.step) {
      const [a, i, f] = x.step.split('.'), by = Number(x.by), ship = { ...SHIP(), ...d.ship };
      const many = Number(x.many) || stepBy;
      if (a === 'gift') { if (!mine(v) || d.mode !== 'gm') return; return giftStep(v, i, f, by * many); }
      if (a === 'pc') { const c = one(i); if (!c || !payers(v).some(p2 => p2.id === c.id)) return; const cap = f === 'hp' ? (CR.maxHealth ? CR.maxHealth(c) : 20) : f === 'energy' ? 20 : f === 'hyper' ? 5 : 1e6;
        const n2 = Math.max(0, Math.min(cap, (Number(c[f]) || 0) + by * many)); if (n2 === c[f]) return; save({ ...c, [f]: n2 }, c.owner); return draw(); }
      if (a === 'ship' && !mine(v)) { sendAct(v, { op: 'ship', field: i, by: by * many }, `${i[0].toUpperCase() + i.slice(1)} ${by > 0 ? '+' : ''}${by * many}`); b.classList.add('sent'); setTimeout(() => b.classList.remove('sent'), 900); return; }
      if (!mine(v)) return;
      if (a === 'ship') ship[i] = Math.max(0, Math.min(i === 'shields' ? 99 : 20, (ship[i] || 0) + by * many));
      else if (a === 'crew') ship.crew = ship.crew.map((c, j) => (j === Number(i) ? { ...c, [f]: Math.max(0, Math.min(20, (c[f] ?? 20) + by * many)) } : c));
      else if (a === 'link') return put({ links: d.links.map((l, j) => (j === Number(i) ? { ...l, aff: Math.max(0, Math.min(3, (l.aff || 0) + by)) } : l)) });
      else return; put({ ship });
    }
    if (x.qdel !== undefined && mine(v)) { if (!sure(`qdel${x.qdel}`, 'Delete this quest?')) return; return put({ quests: (d.quests || []).filter((q, i) => i !== Number(x.qdel)) }); }
    if (x.preview !== undefined) { preview = x.preview === '1'; return draw(); }
    if (x.prehex !== undefined && mine(v)) { const n = Number(x.prehex), k = key(s, n), t2 = ringTable(ringOf(n)); if (!t2 || secret(v)?.d.hexes?.[k] || d.hexes?.[k]) return; const used = { ...(d.used || {}) }, steps = rollChain(t2.id, tid => used[tid] || []);
      out = `<div class="ap-panel ap-found"><h2>Hex ${n}: rolled ahead</h2>${chainHtml(steps)}<p class="hint">Only you see this. When the ship arrives, the crew see “Explored” until you show them.</p></div>`; putSecret({ hexes: { ...(secret(v)?.d.hexes || {}), [k]: { ...found(steps), steps, cycle: d.cycle || 0, at: Date.now(), ahead: true } } }); return draw(); }
    if (x.planfight !== undefined && mine(v)) { const sel = [...root.querySelectorAll('[data-planpick] option:checked')].map(o => o.value).filter(Boolean), nm = root.querySelector('[data-planname]')?.value.trim() || sel.map(nameOfThing).join(', '); if (!sel.length) return toast('Pick the enemies or ships first.', true);
      putSecret({ fights: [...(secret(v)?.d.fights || []), { id: newId(8), name: nm.slice(0, 80), refs: sel.slice(0, 8) }] }); return draw(); }
    if (x.planstart && mine(v)) { const f = (secret(v)?.d.fights || []).find(y => y.id === x.planstart); if (!f) return; if (d.fight?.on && !d.fight.sim) return toast('Finish the fight that’s on first.', true);
      // a planned fight is the hex's own fight only when it's the same enemies; otherwise it has a key of its own, so winning or fleeing it
      // never marks the hex's fight as fought, unlocks the hex's rewards or leaves the hex unexplored
      const hk = key(d.s || 0, d.at || 0), own = isHexFight(v, hk, f.refs), fk = own ? hk : `${hk}:plan:${f.id}`;
      startFight(id, f.refs, { put, crew: crewOf(v), key: fk });
      const v2 = book.get(id); if (own) { const sv = secret(v2)?.d.hexes?.[hk]; if (sv) putSecret({ hexes: { ...secret(v2).d.hexes, [hk]: { ...sv, fought: true } } }); if (v2.d.hexes?.[hk]) put({ hexes: { ...v2.d.hexes, [hk]: { ...v2.d.hexes[hk], fought: true } } }); }
      putSecret({ fights: (secret(book.get(id))?.d.fights || []).map(y => (y.id === f.id ? { ...y, used: (y.used || 0) + 1, usedAt: d.cycle || 0 } : y)) });
      toast(own ? `${f.name}: it’s this hex’s own fight.` : `${f.name} started. It isn’t this hex’s own fight, so the hex’s rewards still wait for that one.`); return; }
    if (x.plandrop && mine(v)) return putSecret({ fights: (secret(v)?.d.fights || []).filter(y => y.id !== x.plandrop) });
    if (x.findgo !== undefined) { const from = Number(root.querySelector('[data-findfrom]')?.value) || 0, n = Math.max(1, Math.min(6, Number(root.querySelector('[data-findn]')?.value) || 1)), dir = root.querySelector('[data-finddir]')?.value; const to = toward(from, dir, n); if (!to) return toast('That’s off the map.', true); pick = to; return draw(); }
    if (x.jtab !== undefined) { jTab = x.jtab; jEdit = null; return draw(); }
    if (x.jedit) { jEdit = x.jedit; draw(); return root.querySelector('[data-notetext]')?.focus(); }
    if (x.jcancel !== undefined) { jEdit = null; return draw(); }
    if (x.jdel) { if (!sure(`jdel${x.jdel}`, 'Delete this journal line?')) return; const [kd, ref] = x.jdel.split(/:(.*)/s); if (kd === 'note') return book.remove(ref); if (mine(v)) return put({ log: (d.log || []).filter(l => String(l.at) !== ref) }); return; }
    if (x.jsave) { const t = root.querySelector('[data-notetext]').value.trim().slice(0, 1200), [kd, ref] = x.jsave.split(/:(.*)/s); jEdit = null; if (!t) return draw();
      if (kd === 'note') { const it = book.get(ref); if (it && book.mine(it)) book.put({ ...it, d: { ...it.d, text: t } }); return draw(); }
      if (mine(v)) return put({ log: (d.log || []).map(l => (String(l.at) === ref ? { ...l, text: t } : l)) }); return draw(); }
    if (x.note !== undefined) { b.disabled = true; const t = root.querySelector('[data-notetext]').value.trim(); if (!t) return draw(); if (mine(v)) put({ log: written(v, t) }); else book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', v: id, text: t, c: d.cycle || 0, col: dockColor() } }); }
    if (x.delete !== undefined && sure('delete', `Delete ${d.name || 'this voyage'}? Its map, ship and journal go for good.`)) { book.remove([id, ...(secret(v) ? [`gm${id}`] : [])]); location.hash = '#/ap/voyages'; }
  });
  /** An Abyssal Scar (book: d6 + 1 per earlier scar; 6 or more and the Spacefarer dies; otherwise Health, Hull, Fuel and Energy go to 10
   *  and the ship goes back to the STAR, then the row). For the Spacefarer picked in the panel. */
  function scar(v, from) {
    let c = one(typeof from === 'string' ? from : whoNear(root, from, 'scarwho')); const t = get('tables', 'abyssal-scars') || AP.tables.find(x => x.group === 'scars'); if (!c) return toast('Pick whose scar it is.', true);
    if ((c.state || 'alive') !== 'alive') return toast(`${c.name || 'That Spacefarer'} is no longer playing.`, true);
    { const other = actsFor(v).find(a => a.d.op?.op === 'scar'); if (other) return toast(`${nameOf(other.owner)} already rolled the Abyssal Scar: one scar for this crash. It’s on its way to the ship.`, true); }
    const had = Number(c.scars) || 0, die = roll('d6').total, n = die + had, row = t?.rows.find(r2 => String(r2.roll) === String(Math.min(n, 6))) || t?.rows[Math.min(n, 6) - 1] || null, dead = n >= 6, vname = v.d.name || 'a voyage', cyc = v.d.cycle || 0;
    const said = `${c.name || 'A Spacefarer'}: Abyssal Scar, d6 ${die}${had ? ` + ${had}` : ''} = ${n}. ${dead ? `${row?.name ? `${row.name}: ` : ''}they die.` : `They survive with a scar: ${row?.name || ''}.`}`;
    const line = what => [...(c.history || []), { at: Date.now(), v: v.id, vname, what }].slice(-100);
    let extra = '';
    const se = scarEnds(v.d.fight, { ...SHIP(), ...v.d.ship }), drop = v.d.fight?.on && v.d.fight.space && !v.d.fight.sim ? F.dropContraband : x => ({ c: x, lost: [] }), c0 = c; { const r = drop(c0); if (r.lost.length) toast(`Lost with the space battle: ${r.lost.join(', ')}.`, true); c = r.c; }
    if (dead) save({ ...c, hp: 0, state: 'dead', scars: had + 1, scarList: [...(c.scarList || []), { n: Math.min(n, 6), name: row?.name || 'Death', c: cyc, v: v.id, at: Date.now() }].slice(-20), history: line(`Died: ${row?.name || 'Abyssal Scar'} (cycle ${cyc})`) }, c.owner);
    else {
      const on = scarOnSheet(c, row); extra = on.text;
      save({ ...on.c, hp: Math.min(10, CR.maxHealth ? CR.maxHealth(on.c) : 10), energy: 10, scars: had + 1, scarList: [...(c.scarList || []), { n: Math.min(n, 6), name: row?.name || 'Scar', c: cyc, v: v.id, at: Date.now() }].slice(-20), history: line(`Abyssal Scar: ${row?.name || ''}${extra ? ` (${extra})` : ''}`) }, c.owner);
    }
    out = `<div class="ap-panel ap-found ap-scarroll"><h2>Abyssal Scar</h2><p class="ap-bigroll">${die}${had ? ` + ${had}` : ''} = <b>${n}</b></p>${row ? `<h3>${esc(row.name || '')}</h3>${md(row.text || '')}` : ''}${extra ? `<p class="ap-do gain">Done on the sheet: ${esc(extra)}</p>` : ''}${dead ? `<p><b>${esc(c.name || 'The Spacefarer')} dies.</b> Their sheet is kept as a record. The voyage goes on with a new Spacefarer, or ends.</p>${BN.founded(v) ? `<p class="ap-do"><b>Not the end of ${esc(BN.bn(v)?.name || 'your faction')}</b> (The Sixth Banner): if everyone aboard is dead, the faction drops 3 levels (never below 1), keeps its places, treaties and hideout, and play goes on as ${esc(BN.bn(v)?.firstName || 'the first character')}’s <b>second in command</b>: make a new Spacefarer and join this voyage. The book’s “game over” is replaced by this.</p>` : ''}` : '<p>Health, Hull, Fuel and Energy are set to 10, and the ship is back at the STAR with the whole crew.</p>'}</div>`;
    const full = `${said}${extra ? ` ${extra}.` : ''}${se.text}`; lastScar = { at: Date.now(), html: out };
    // one crash, one scar: the ship is back at 10 Hull, and a fight still open is closed as lost (so ending it later can't put the Hull back to 0)
    if (mine(v)) put({ at: 0, scarC: v.d.cycle || 0, ship: { ...SHIP(), ...v.d.ship, hull: 10, fuel: 10, cargo: se.cargo }, ...(v.d.fight ? { fight: se.fight } : {}), log: logLine(v, full, 0) });
    else { sendAct(v, { op: 'scar' }, full); draw(); }
  }
  /** Taking what a hex gave: the effect goes on the picked Spacefarer's sheet (ship numbers on the ship), once; a stat roll first rolls,
   *  a choice applies the chosen option (and its roll). Favor is the whole crew's, as the book says. The runner records it; a crewmate sends it. */
  function takeOffer(v, o, how) {
    const pickId = root.querySelector(`[data-takewho="${CSS.escape(o.key)}"]`)?.value, own0 = payers(v).find(p => p.id === pickId), far = !own0 && giftable(v).find(p => p.id === pickId), c = own0 || far || null; if (!c) return toast('Pick who takes it.', true), draw();
    if ((c.state || 'alive') !== 'alive') return toast(`${c.name || 'That Spacefarer'} is no longer playing.`, true), draw();
    if ((v.d.gained || []).some(g => g === o.key || g.startsWith(`${o.key}=`))) return toast('That has been taken already.', true), draw();
    const np = needProblem(o.e, c); if (np) return toast(np, true), draw();
    { const want = Number(o.e?.need?.explored) || 0, have = Object.keys({ ...(v.d.hexes || {}), ...(v.d.empty || {}) }).filter(k2 => k2.startsWith(`${v.d.s || 0}:`)).length; if (want && have < want) return toast(`This needs ${want} or more hexes explored: the map shows ${have}.`, true), draw(); }      // "With +3 Medusa Favor", or what's handed over
    let e = o.e || null, said = ''; const qs = [...(how === 'roll' ? [] : o.q || [])];      // steps paid later: they go to the quest log
    const rollFor = r2 => { const foe = r2.vs && get('enemies', r2.vs), theirs = Number(foe?.stats?.[r2.stat]) || 0, mine2 = (CR.statOf ? CR.statOf(c, r2.stat) : (c.stats?.[r2.stat] || 0)) + (Number(r2.bonus) || 0);
      // "three TECH Challenge Rolls, all must succeed": rolled one after another, the first failure ends it
      const times = Math.max(1, Math.min(5, Number(r2.n) || 1)), each = []; let res = null; for (let i = 0; i < times; i++) { res = challenge(mine2, theirs); each.push(`${res.a} + ${mine2} against ${res.b}${theirs ? ` + ${theirs}` : ''}`); if (!res.win) break; }
      const marks = scarMarksOf(c); let eff = res.win ? r2.win : r2.lose; if (!res.win && marks.wound) eff = both(eff, { add: { hp: -1 }, favor: {}, gear: [], fight: [] });
      qs.push(...((res.win ? r2.q?.win : r2.q?.lose) || []));
      return { eff, text: `${STATS[r2.stat] || r2.stat}${r2.bonus ? ` (+${r2.bonus})` : ''} ${each.join(', then ')}: ${res.win ? 'success' : 'failure'}${!res.win && marks.wound ? ' (Lingering Wound: 1 damage)' : ''}` }; };
    if (how === 'roll') { const x = rollFor(o); e = x.eff; said = x.text; }
    if (how === 'choose') { said = `chose ${o.label}`; for (const r2 of o.rolls || []) { const x = rollFor(r2); e = both(e, x.eff); said += `; ${x.text}`; } }
    const runs = mine(v), ship00 = { ...SHIP(), ...v.d.ship }, sw = e?.swap && get('ships', e.swap), ship0 = sw ? { ...ship00, modules: slotted(sw.modules || []), name: shipName(ship00, sw), hull: 20 } : ship00, res = applyEffect(e || {}, { c, ship: ship0, cargoToSheet: !runs });
    if (sw && !runs) { sendAct(v, { op: 'log', text: `asks to swap the ship for the ${sw.name} (${o.key}): swap it with “Change the modules by hand”.` }, ''); }      // a crewmate's find for the Cargo Hold waits in their inventory
    const favor = Object.entries(e?.favor || {}).filter(([, n]) => n);
    const farGifts = far && res.c ? sheetGifts(c, res.c, c.id, '') : []; if (res.c && !far) save(res.c, c.owner);
    const shipDelta = Object.fromEntries(['fuel', 'hull', 'shields'].map(f => [f, (res.ship?.[f] ?? ship0[f]) - ship0[f]]).filter(([, n]) => n));
    const sn = sideNo(o.key), newQ = [...new Set(qs)].filter(t => t && !questFor(v.d, o.key, t)), qSaid = newQ.length ? ` To the quest log: ${newQ.map(t => t.replace(/^Hex \d+[^:]*:\s*/, '')).join('; ')}` : '';
    const line = (!res.text && newQ.length && how === 'take' ? `${c.name || 'A Spacefarer'} took the job.${qSaid}` : `${c.name || 'A Spacefarer'} ${how === 'take' ? 'took' : how === 'roll' ? 'rolled' : ''} ${how === 'roll' ? said : how === 'choose' ? said : ''}${res.text ? `${how === 'take' ? '' : ':'} ${res.text}` : how === 'take' ? 'it' : ''}${res.missed.length ? ` (no room or nobody for: ${res.missed.join(', ')})` : ''}.${qSaid}`).replace(/\s+/g, ' ').replace(' :', ':');
    const mark = `${o.key}=${line.slice(0, 160)}`;
    // Favor is shared: everyone else aboard gets the same change through the gift list.
    const others = crewOf(v).filter(x => x.id !== c.id && (x.state || 'alive') === 'alive'), gifts = [...farGifts, ...(favor.length ? others.map(x => ({ id: newId(), to: x.id, from: c.id, item: null, serum: 0, scraps: 0, favor: Object.fromEntries(favor), at: Date.now() })) : [])];
    if (runs) put({ ...(favor.length && BN.favorPatch ? BN.favorPatch(v, Object.fromEntries(favor)) : {}), ship: { ...ship0, cargo: res.ship?.cargo || ship0.cargo, ...Object.fromEntries(Object.entries(shipDelta).map(([f, n]) => [f, Math.max(0, Math.min(f === 'shields' ? 99 : 20, ship0[f] + n))])) }, gained: [...(v.d.gained || []), mark].slice(-600), gifts: [...(v.d.gifts || []), ...gifts].slice(-300), log: logLine(v, line), ...(newQ.length ? { quests: [...(v.d.quests || []), ...newQ.map(text => ({ id: newId(), text: text.slice(0, 300), done: false, ...(sn ? { side: sn } : {}), at: Date.now() }))] } : {}) });
    else { sendAct(v, { op: 'took', key: mark, ship: shipDelta, favor: Object.fromEntries(favor), from: c.id }, line); for (const text of newQ) sendAct(v, { op: 'quest', text: text.slice(0, 300), ...(sn ? { side: sn } : {}) }, ''); draw(); }
  }
  /** The 0-Hull skill: its Scraps from the payer's sheet, its Hull back, and no scar (price and Hull read from the skill). */
  function quickFix(v, from) {
    const c = one(whoNear(root, from, 'scarwho')); if (!c) return toast('Pick who pays.', true); if (!crewOf(v).filter(x => (x.state || 'alive') === 'alive').some(canZeroHull) && !({ ...SHIP(), ...v.d.ship }.crew || []).some(canZeroHull)) return toast('Quick Fix needs a Mechanic aboard who chose it as an Active Skill.', true);
    const q = zeroHullTerms(); if ((c.scraps || 0) < q.scraps) return toast(`${c.name || 'They'} have ${c.scraps || 0} Scraps: ${q.name} costs ${q.scraps}.`, true);
    save({ ...c, scraps: c.scraps - q.scraps }, c.owner); const said = `${c.name || 'The Mechanic'} used ${q.name}: ${q.scraps} Scraps, +${q.hull} Hull.`;
    if (mine(v)) put({ ship: { ...SHIP(), ...v.d.ship, hull: Math.min(20, Math.max(0, v.d.ship?.hull || 0) + q.hull) }, log: logLine(v, said) }); else { sendAct(v, { op: 'ship', field: 'hull', by: q.hull }, said); draw(); }
  }
  /** The builder's live view: the ship as it would stand in the hangar, and what the rule still asks for (no redraw, so the picks stay put). */
  function buildRefresh() {
    const p = root.querySelector('[data-syprob]'); if (p) { p.textContent = buildSay(own); p.classList.remove('warn'); }
    const pv = root.querySelector('[data-sypreview]'); if (pv) pv.innerHTML = buildPreview({ own, starter, last: buildLast });
  }
  /** The Hangar's Buy a module line: only the slots the picked module fits (with what's in each now), and its price and text. */
  function buyRefresh(v) {
    const sel = root.querySelector('[data-sybuy]'), into = root.querySelector('[data-syinto]'), info = root.querySelector('[data-sybuyinfo]'); if (!sel || !into) return;
    const g = get('gear', sel.value), was = into.value, pid = root.querySelector('[data-sypayer]')?.value;
    into.innerHTML = intoOpts(g, { ...SHIP(), ...v.d.ship }.modules); if ([...into.options].some(o => o.value === was)) into.value = was;
    if (info) info.textContent = buyInfo(g, pid === 'purse' ? pursePayer(v) : one(pid));
  }
  /** Building the ship, and the Hangar. */
  function shipyard(v, x) {
    if ((x.sybuyit !== undefined || x.sysell !== undefined || x.sybuyship !== undefined || x.syfit !== undefined) && !atSettlement(v)) return toast(barredWhy(v) || 'Modules and starships are bought, sold and fitted at a Settlement’s Hangar. Fly to a Settlement first.', true);
    const d = v.d, ship = { ...SHIP(), ...d.ship }, mods = [...ship.modules], cargo = [...ship.cargo], say = m => toast(m, true);
    // who pays: a sheet this person may change, or (for whoever runs the voyage, a game master too) the crew purse
    const who = () => { const id0 = root.querySelector('.ap-hangar [data-sypayer]')?.value || root.querySelector('[data-sypayer]')?.value; return id0 === 'purse' && mine(v) ? pursePayer(v) : one(id0); };
    let top = {}; const paid = c2 => { if (c2.id === 'purse') top = { purse: { ...(d.purse || {}), serum: c2.serum, scraps: c2.scraps } }; else save(c2, c2.owner); };
    const done = (text, more = {}) => put({ ship: { ...ship, modules: mods, cargo, ...more }, ...top, log: logLine(v, text) });
    if (x.sytake !== undefined) { const s = get('ships', root.querySelector('input[name=apstarter]:checked')?.value || starter); if (!s) return say('Pick a design first.'); starter = ''; buildLast = ''; return done(`The crew’s starship: a ${s.name}.`, { modules: slotted(s.modules), name: shipName(ship, s) }); }
    if (x.sybuild !== undefined) { const why = startProblem(own); if (why) { root.querySelector('[data-syprob]')?.classList.add('warn'); return say(why); } const m = slotted(own); own = ['', '', '', '']; buildLast = ''; return done('The crew built their starship.', { modules: m }); }
    if (x.sybuyit !== undefined) {
      const g = get('gear', root.querySelector('[data-sybuy]').value), into = root.querySelector('[data-syinto]').value, c = who(); if (!g) return say('Pick a module.'); if (!c) return say('Pick who pays.');
      if (!g.cost || !Object.values(g.cost).some(n => Number(n) > 0)) return say(`${g.name} isn’t sold at Hangars${g.where ? `: ${g.where}` : ''}.`);
      let at = into === 'cargo' ? -1 : into === '' ? SLOTS.findIndex((s, i) => !mods[i] && fitsSlot(g, s)) : Number(into);
      if (into === '' && at < 0) return say(`There’s no free ${g.slot} slot: pick a module to replace, or the Cargo Hold.`);
      if (at >= 0 && !fitsSlot(g, SLOTS[at])) return say(`${g.name} doesn’t go in that slot.`);
      const old = at >= 0 ? get('gear', mods[at]) : null; if ((at < 0 || old) && cargo.length >= 6) return say('The Cargo Hold is full.');
      const r = pay(c, g.cost); if (r.why) return say(r.why); paid(r.c);
      if (at < 0) cargo.push({ id: g.id, name: g.name, n: 1 }); else { if (old) cargo.push({ id: old.id, name: old.name, n: 1 }); mods[at] = g.id; }
      return done(`Bought ${g.name} (${Object.entries(g.cost || {}).map(([k, n]) => `${n} ${k === 'exp' ? 'EXP' : k[0].toUpperCase() + k.slice(1)}`).join(', ')}), paid by ${c.name || 'a Spacefarer'}${old ? `; ${old.name} went to the Cargo Hold` : ''}.`);
    }
    if (x.sysell !== undefined) {
      const i = Number(x.sysell), g = get('gear', mods[i]), c = who(); if (!g) return; if (!c && g.sell) return say('Pick who gets the Scraps.');
      if (!sure(`sell${i}`, `Sell ${g.name}${g.sell ? ` for ${Object.values(g.sell)[0]} Scraps` : ''}?`)) return;
      if (c && g.sell) { const c2 = { ...c }; for (const [k, n] of Object.entries(g.sell)) c2[k] = (c2[k] || 0) + (Number(n) || 0); paid(c2); }
      mods[i] = ''; return done(`Sold ${g.name}${c && g.sell ? ` to the Hangar; ${c.name} got the Scraps` : ''}.`);
    }
    if (x.systow !== undefined) { const i = Number(x.systow), g = get('gear', mods[i]); if (!g) return; if (cargo.length >= 6) return say('The Cargo Hold is full.'); cargo.push({ id: g.id, name: g.name, n: 1 }); mods[i] = ''; return done(`${g.name} went to the Cargo Hold.`); }
    if (x.syfit !== undefined) { const i = Number(x.syfit), g = get('gear', cargo[i]?.id), at = g ? SLOTS.findIndex((s, k) => !mods[k] && fitsSlot(g, s)) : -1; if (at < 0) return say(`There’s no free ${g?.slot || ''} slot.`); mods[at] = g.id; cargo.splice(i, 1); return done(`${g.name} was installed.`); }
    if (x.sybuyship !== undefined) {
      const s = get('ships', root.querySelector('[data-syship]').value), c = who(); if (!s) return say('Pick a ship.'); if (!c) return say('Pick who pays.');
      if (!sure(`ship${s.id}`, `Buy a ${s.name}? Your ship’s modules stay at the Hangar.`)) return; const r = pay(c, s.price); if (r.why) return say(r.why); paid(r.c);
      return done(`Bought a ${s.name}, paid by ${c.name || 'a Spacefarer'}.`, { modules: slotted(s.modules), hull: 20, name: shipName(ship, s) });
    }
  }
  root.addEventListener('keydown', e => { const g = e.target.closest?.('[data-hex]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  root.addEventListener('change', e => {
    const t = e.target, x = t.dataset;
    if (x.stepby !== undefined) { stepBy = Math.max(1, Math.min(100, Number(t.value) || 1)); return draw(); }
    if (x.qcrew !== undefined) { const v1 = book.get(id), q = v1?.d.quests?.[Number(x.qcrew)]; if (!q || mine(v1)) return; sendAct(v1, { op: 'qdone', id: q.id || '', text: q.text, done: t.checked }, ''); toast(`Sent to ${nameOf(v1.owner)}: ${t.checked ? 'ticked off' : 'reopened'} once their page applies it.`); return; }
    if (x.nqrun !== undefined) { const v1 = book.get(id), it = book.get(x.nqrun); if (!v1 || !mine(v1) || !it) return; putV(id, { adopt: [...(v1.d.adopt || []), it.id], quests: [...(v1.d.quests || []), { id: newId(), text: it.d.text, done: t.checked, at: Date.now() }], log: logLine(v1, `${t.checked ? 'Done' : 'Kept'}: ${String(it.d.text).slice(0, 200)} (added by ${nameOf(it.owner)}).`) }); return; }
    if (x.nq || x.nl) { const it = book.get(x.nq || x.nl); if (!it || !book.mine(it)) return; book.put({ ...it, d: x.nq ? { ...it.d, done: t.checked } : { ...it.d, [x.f]: t.value.slice(0, 200) } }); return; }
    const v = book.get(id); if (!v || !mine(v)) return; const d = v.d;
    if (t.name === 'apstarter') { starter = t.value; buildLast = 'starter'; buildRefresh(); return; }
    if (x.sybuy !== undefined || x.sypayer !== undefined) { buyRefresh(v); return; }
    if (CM.campaignChange(t, v, { put, logLine, runs: mine(v), sheets: payers(v), saveSheet: c2 => save(c2, c2.owner), toast, atSettlement: atSettlement(v), act: (op, said) => sendAct(v, op, said) }) || EX.expandChange(t, v, { put, logLine, runs: mine(v), sheets: payers(v), saveSheet: c2 => save(c2, c2.owner), toast, atSettlement: atSettlement(v), act: (op, said) => sendAct(v, op, said) })) return;
    if (x.who) put({ who: t.checked ? [...new Set([...(d.who || []), Number(x.who)])] : (d.who || []).filter(w => w !== Number(x.who)) });
    if (x.over !== undefined) put({ over: t.checked, log: logLine(v, t.checked ? `The voyage ended after ${d.cycle || 0} cycles.` : 'The voyage goes on.') });
    if (x.skipmap !== undefined) { const s2 = Number(x.skipmap); return put({ skipMap: { ...(d.skipMap || {}), [s2]: t.checked }, log: logLine(v, t.checked ? `${d.mode === 'gm' ? 'The game master' : 'House rule:'} counts every tile of ${d.sys?.[s2]?.name || `System ${s2 + 1}`} as explored.` : `Every tile of ${d.sys?.[s2]?.name || `System ${s2 + 1}`} must be explored again for the jump.`) }); }
    if (x.crole !== undefined) { const p = root.querySelector('[data-crecwhy]'); if (p) p.textContent = recruitWhy(v, get('roles', t.value)); return; }
    if (x.claim !== undefined) { const k = key(viewS ?? (d.s || 0), Number(x.claim)), claims = { ...(d.claims || {}) }; if (t.value) claims[k] = t.value; else delete claims[k]; return put({ claims }); }
    if (x.tok !== undefined) { const k = key(viewS ?? (d.s || 0), Number(x.tok)); if (d.hexes?.[k]) put({ hexes: { ...d.hexes, [k]: { ...d.hexes[k], tok: t.value || undefined } } }); }
    if (x.gmnotes !== undefined) putSecret({ notes: t.value });
    if (x.shipname !== undefined) put({ ship: { ...SHIP(), ...d.ship, name: t.value } });
    if (x.syown !== undefined) { own[Number(x.syown)] = t.value; buildLast = 'own'; const tip = root.querySelector(`[data-sytip="${Number(x.syown)}"]`); if (tip) tip.textContent = buildTip(t.value); buildRefresh(); return; }
    if (x.mod !== undefined) { const m = [...{ ...SHIP(), ...d.ship }.modules]; m[Number(x.mod)] = t.value; put({ ship: { ...SHIP(), ...d.ship, modules: m } }); }
    if (x.qtextedit !== undefined) { const s2 = t.value.trim().slice(0, 300); if (s2) put({ quests: d.quests.map((q, i) => (i === Number(x.qtextedit) ? { ...q, text: s2 } : q)) }); return; }
    if (x.q !== undefined) put({ quests: d.quests.map((q, i) => (i === Number(x.q) ? { ...q, done: t.checked } : q)) });
    if (x.lk !== undefined) { const [i, f] = x.lk.split('.'); put({ links: d.links.map((l, j) => (j === Number(i) ? { ...l, [f]: t.value } : l)) }); }
    if (x.systype !== undefined) put({ sys: d.sys.map((y, i) => (i === Number(x.systype) ? { ...y, type: t.value } : y)) });
    if (x.sysname !== undefined) put({ sys: d.sys.map((y, i) => (i === Number(x.sysname) ? { ...y, name: t.value } : y)) });
    if (x.str !== undefined) { const [i, f] = x.str.split('.'); put({ sys: d.sys.map((y, j) => (j === Number(i) ? { ...y, str: { ...y.str, [f]: Math.max(0, Math.min(3, Number(t.value) || 0)) } } : y)) }); }
  });
}

/** What the rules ask at the end of each cycle, and the rolls an expansion adds then (tables with cycle: 'every', 'odd' or 'even'). */
function endOfCycle(c) {
  const own = EX.ownTables(), rolls = AP.tables.filter(t => !own.includes(t.id) && (t.cycle === 'every' || (t.cycle === 'odd' && c % 2) || (t.cycle === 'even' && c && !(c % 2))));
  return `<p class="hint">Each cycle: anyone at full Health gets 3 Energy back and hired crew cost ${upkeepFee()} Serum each, from the sheet that hired them (both kept for you); skills can be used again.</p>${rolls.length ? `<p class="ap-rollbar"><span class="hint">Cycle ${c}:</span>${rolls.map(t => `<button type="button" class="btn small" data-again="${t.id}">${esc(t.name.replace(/\s*:\s*column.*$/i, ''))}</button>`).join('')}</p>` : ''}`;
}
/** A planet's moons, one body explored per visit (core: "the others wait for later visits"): the next moon's Satellite Type roll, on a later
 *  visit (the planet was the first one's). Each explored moon's steps join the hex, marked with its number (banner.js reads them). */
export const moonsDone = e => new Set((e?.steps || []).filter(st => st.moon).map(st => st.moon)).size;
function moonBox(v, n, entry, runs) {
  const d = v.d, m = BN.moonsOf(entry || {}), done = moonsDone(entry); if (!entry?.steps || !m || done >= m || !get('tables', 'satellite-type')) return '';
  const here = n === d.at, thisVisit = (entry.bodyC ?? entry.cycle) === (d.cycle || 0);
  return `<p class="ap-rollbar"><span class="hint">Moons explored: ${done} of ${m}.</span>${!here ? '<span class="hint">Explore a moon when the ship is here.</span>' : thisVisit ? '<span class="hint">One body per visit: explore the next moon on a later visit.</span>' : runs ? `<button type="button" class="btn small" data-moonex="${n}">Explore moon ${done + 1}</button>` : '<span class="hint">Whoever runs the voyage explores it.</span>'}</p>`;
}
function hexPanel(v, n, here, hid, runs, gm, shown = false, o = {}) {
  if (!n) return '<div class="ap-panel"><h2>The star</h2><p>The ship starts here. Each cycle it moves one hex. Only an Abyssal Scar sends it back.</p></div>';
  const d = v.d, s = o.s ?? (d.s || 0), onShip = o.onShip ?? true, k = key(s, n), entry = gm && runs ? hid || here : here, rows = (entry?.steps || []).map(x => get('tables', x.table)?.rows[x.at]).filter(Boolean);
  const choices = F.fightChoices ? rows.flatMap(r => F.fightChoices(r) || []) : [], fights = [...new Set(rows.flatMap(r => r.fight || []))], won = (d.fight?.done || []).includes(k), canGo = runs && onShip && n !== d.at && (o.can || movable(v)).includes(n) && !d.fight?.on && !d.over;
  const barrier = (get('systems', d.sys?.[s]?.type)?.barriers || []).includes(n), fuel = { ...SHIP(), ...d.ship }.fuel, reading = o.reading || [];
  const fighting = d.fight?.on && d.fight.key === k, fought = !!(entry?.steps || entry?.placed || entry?.blank || entry?.hidden) && !d.again?.[k] && (won || (entry?.fought && !fighting && d.fight?.unexplored !== k && !(d.fight?.fled && d.fight.key === k)));
  const said = rows.map(r => [r.name, r.text].filter(Boolean).join(': ').replace(/\[\[[a-z]+:([^\]|]+)(\|[^\]]*)?\]\]/g, (m, id, lab) => (lab ? lab.slice(1) : nameOfThing(id))).replace(/\*\*/g, '')).join(' → ').slice(0, 1100);
  const offers = offersHtml(v, k, entry, runs, won);
  const pinsHere = [...(d.pins?.[k] || []).map((p, i) => ({ text: p.text, by: p.by, rm: runs ? `${k}|${i}` : '' })), ...crewAdds(v, 'pin').filter(x => (x.d.s || 0) === s && x.d.h === n).map(x => ({ text: x.d.text, by: x.owner, rm: book.mine(x) || runs ? `${k}|${x.id}` : '' }))];
  const bodies = [...new Set((entry?.steps || []).map(x => x.moon || 0))], multi = bodies.length > 1;
  const bodyBtns = bd => { const kb = bd ? `${k}:m${bd}` : k, rs = (entry?.steps || []).filter(x => (x.moon || 0) === bd).map(x => get('tables', x.table)?.rows[x.at]).filter(Boolean), ch = F.fightChoices ? rs.flatMap(r => F.fightChoices(r) || []) : [], fs = [...new Set(rs.flatMap(r => r.fight || []))];
    if (!runs || !onShip || (d.fight?.on && !d.fight.sim) || (bd ? entry?.foughtB?.[bd] : entry?.fought) || (d.fight?.done || []).includes(kb)) return '';
    const pre = bd ? `Moon ${bd}: ` : multi ? 'The planet: ' : '', at = `data-fhex="${n}" data-fbody="${bd}"`;
    return ch.length ? ch.map(c => `<button type="button" class="btn small primary" data-fight='${esc(JSON.stringify(c.refs))}' ${at}>${pre}${ch.length > 1 ? `Fight: ${esc(c.label)}` : 'Start the fight'}</button>`).join('') : fs.length ? `${fs.length > 1 ? fs.map(f => `<button type="button" class="btn small primary" data-fight='${esc(JSON.stringify([f]))}' ${at}>${pre}Fight: ${esc(nameOfThing(f))}</button>`).join('') + `<button type="button" class="btn small" data-fight='${esc(JSON.stringify(fs))}' ${at}>${pre}All of them</button>` : `<button type="button" class="btn small primary" data-fight='${esc(JSON.stringify(fs))}' ${at}>${pre}Start the fight</button>`}` : ''; };
  const fightBtns = multi ? bodies.map(bodyBtns).join('') : !runs || !onShip || (d.fight?.on && !d.fight.sim) || entry?.fought || won ? '' : choices.length ? choices.map(c => `<button type="button" class="btn small primary" data-fight='${esc(JSON.stringify(c.refs))}' data-fhex="${n}">${choices.length > 1 ? `Fight: ${esc(c.label)}` : 'Start the fight'}</button>`).join('') : fights.length ? (fights.length > 1 ? `${fights.map(f => `<button type="button" class="btn small primary" data-fight='${esc(JSON.stringify([f]))}' data-fhex="${n}">Fight: ${esc(nameOfThing(f))}</button>`).join('')}<button type="button" class="btn small" data-fight='${esc(JSON.stringify(fights))}' data-fhex="${n}">All of them</button>` : `<button type="button" class="btn small primary" data-fight='${esc(JSON.stringify(fights))}' data-fhex="${n}">Start the fight</button>`) : '';
  return `<div class="ap-panel ap-hex"><h2>Hex ${n} <small>${esc(ringOf(n))} ring</small></h2>
    ${barrier ? '<p class="ap-barrier"><b>A Barrier:</b> no ship can pass this hex.</p>' : ''}${d.kind === 'campaign' && CM.isBase?.(v, s, n) ? (() => { const bo = CM.baseOpen(v, s, n, joinedOf(crewOf(v))); return `<p class="ap-basehex"><b>A Faction Base</b>${bo.owner ? `, held by the ${esc(get('factions', bo.owner)?.name || bo.owner)}` : ''}: ${esc(bo.open ? 'the crew may dock here (members).' : bo.why)}</p>`; })() : ''}
    ${entry?.blank ? `<p>Nothing was found here (cycle ${entry.cycle || 0}). It counts as explored; if the ship comes back, the Exploration Roll is made again <small>(book p.72, p.74; counting it as explored is a house rule)</small>.</p>${shown ? '' : chainHtml(entry.steps || [])}` : entry?.steps ? `${shown ? '' : chainHtml(entry.steps)}${gm && runs && (!here?.steps || (hid?.steps?.length || 0) > here.steps.length) ? `<p><button type="button" class="btn small primary" data-show="${n}">Show the crew${here?.steps ? ' what’s new (a moon)' : ''}</button></p>` : ''}` : d.again?.[k] ? `<p>Not explored: the crew fled the fight here. Next visit rolls a new ${esc(get('tables', d.again[k])?.name || 'encounter')} (book p.30).</p>` : entry?.placed ? `<p class="ap-placed"><b>${esc(entry.name)}</b> <small>${byHand(entry) ? 'marked on the map by hand' : 'put on the map by a story or roll'}${gm && runs && hid && !here ? ', only you see it' : ''}</small></p>${gm && runs && hid && !here ? `<p><button type="button" class="btn small primary" data-show="${n}">Show the crew</button></p>` : ''}` : here?.hidden ? '<p>Explored. The game master tells you what’s here.</p>' : d.empty?.[k] !== undefined ? `<p>Nothing was found here (cycle ${d.empty[k]}). It’s rolled again when the ship comes back.</p>` : '<p>Not explored yet.</p>'}
    ${fighting ? '<p class="hint">The fight is on here.</p>' : fought ? '<p class="hint">This fight has been fought.</p>' : ''}
    ${fightBtns ? `<p class="ap-rollbar">${fightBtns}</p>` : ''}
    ${offers && (runs || d.mode !== 'gm' || here?.steps) ? offers : ''}
    ${said && (here?.steps || (runs && entry?.steps)) ? `<p class="ap-sendto"><span class="hint">Send this to</span><button type="button" class="btn small" data-tojournal="${esc(`Hex ${n}: ${said}`)}">the journal</button><button type="button" class="btn small" data-toquest="${esc(`Hex ${n}: ${(rows.at(-1)?.name || rows[0]?.name || said).replace(/\*\*/g, '').slice(0, 120)}`)}">the quest log</button></p>` : ''}
    ${moonBox(v, n, entry, runs)}
    ${runs && entry?.steps ? `<p class="ap-rollbar"><button type="button" class="btn small" data-reroll="${n}">Roll this hex again</button></p>` : ''}
    ${kindOf(here) === 'settlement' && n !== d.at ? `<p><a class="btn small" href="#/ap/market/weapons?v=${v.id}&h=${n}">Look at this Settlement’s shops</a></p>` : ''}
    ${runs && (entry || d.claims?.[k]) ? `<p class="ap-add"><label>Faction space <select data-claim="${n}"><option value="">From the map${d.kind === 'campaign' ? ' and Strength' : ''}</option>${FACTIONS.map(f => `<option value="${f}" ${d.claims?.[k] === f ? 'selected' : ''}>${esc(get('factions', f)?.name || f)}</option>`).join('')}<option value="neutral" ${d.claims?.[k] === 'neutral' ? 'selected' : ''}>Neutral (contested)</option><option value="none" ${d.claims?.[k] === 'none' ? 'selected' : ''}>Nobody’s</option></select></label></p>` : ''}
    ${BN.hexHtml(v, s, n, here, { runs, sheets: payers(v) })}
    <div class="ap-pins"><h3>Notes on this hex</h3>${pinsHere.length ? `<ul>${pinsHere.map(p => `<li>${esc(p.text)} <small>${esc(nameOf(p.by))}</small>${p.rm ? ` <button type="button" class="btn small" data-unpin="${esc(p.rm)}" aria-label="Remove">×</button>` : ''}</li>`).join('')}</ul>` : ''}
      <p class="ap-add"><input data-pintext maxlength="300" placeholder="A rumour, a lead, “treasure here?”" aria-label="Note on hex ${n}"><button type="button" class="btn small" data-pin="${n}">Pin it</button></p></div>
    ${runs && !entry?.steps && !entry?.placed && !here?.hidden ? `<details class="ap-placebox"><summary>Mark a place here</summary><p class="hint">For a place you were told about (“an I.S.F. Settlement 2 tiles south-west”): it goes on the map now, and nothing is rolled when you get there.</p>
      <p class="ap-add"><input data-placename maxlength="80" placeholder="Name" aria-label="The place’s name"><select data-placekind aria-label="What it is"><option value="settlement">Settlement</option><option value="planet">Planet</option><option value="hostile">Danger</option><option value="neutral">Encounter</option><option value="event">Something else</option></select>${gm ? '<label class="tick"><input type="checkbox" data-placesecret checked> Only I see it</label>' : ''}<button type="button" class="btn small" data-place="${n}">Mark it</button></p></details>` : ''}
    ${runs && gm && !entry && !here && n ? `<p class="ap-rollbar"><button type="button" class="btn small" data-prehex="${n}">Roll it ahead, only for me</button></p>` : ''}
    <details class="ap-finder"><summary>Find a hex by directions</summary><p class="ap-add">From hex <input type="number" min="0" max="36" data-findfrom value="${n || d.at || 0}" aria-label="From hex">, <input type="number" min="1" max="6" data-findn value="2" aria-label="How many tiles"> tiles <select data-finddir aria-label="Direction">${['N', 'NE', 'SE', 'S', 'SW', 'NW'].map(x => `<option>${x}</option>`).join('')}</select><button type="button" class="btn small" data-findgo>Show it</button></p></details>
    ${runs && !(d.fight?.on && !d.fight.sim) && F.fightPicker ? `<details class="ap-anyfight"><summary>Start a fight with anyone</summary><p class="hint">For an enemy you made up, a mission or a ship you decide to attack.</p>${F.fightPicker()}</details>` : ''}
    ${runs && here?.steps ? hexArtSelect(here.tok, n) : ''}
    ${canGo && BN.moveWhy(v) ? `<p class="ap-moveto ap-moveblock"><button type="button" class="btn primary" disabled>Move here</button> <span class="ap-fuelwarn out"><b>Not yet:</b> ${esc(BN.moveWhy(v))} <button type="button" class="linklike" data-goto="#ap-endcycle">Go to it ↓</button></span></p>` : canGo ? `<p class="ap-moveto"><button type="button" class="btn primary" data-move="${n}">Move here (${fuel > 0 ? '1 Fuel' : 'no Fuel: 10 Hull'})</button>${reading.length ? `<span class="ap-reading"><b>Still reading:</b> ${reading.map(r => `${esc(r.name)}${r.why === 'wait' ? ' (asked you to wait)' : ''}`).join(', ')}</span>` : ''}</p>` : ''}
    ${runs && !onShip ? '<p class="hint">The ship is in another system: this map is to look at.</p>' : ''}</div>`;
}
/** The map's look: one of the hex sheet's six styles, for everyone on the voyage. */
const styleBar = now => { const cur = mapStyle(now); return `<div class="ap-stylebar" role="group" aria-label="Map style"><span class="hint">Map style</span>${hexStyles().map(x => { const a = styleSample(x.set); return `<button type="button" class="ap-stylepick ${x.set === cur ? 'on' : ''}" data-mapstyle="${x.set}" title="${esc(x.name)}" aria-pressed="${x.set === cur}">${a ? `<img src="${a.pic}" alt="">` : ''}<small>${esc(x.name)}</small></button>`; }).join('')}</div>`; };
/** The Spacefarers aboard whose sheets this person may change, as a picker. */
const payerSelect = (v, name, at = '') => { const list = payers(v), more = ['takewho', 'sidewho'].includes(name) ? giftable(v) : []; return list.length || more.length ? `<select data-${name}="${esc(at)}" aria-label="Who">${list.map(c => `<option value="${esc(c.id)}">${esc(c.name || 'A Spacefarer')}</option>`).join('')}${more.map(c => `<option value="${esc(c.id)}">${esc(c.name || 'A Spacefarer')} (${esc(nameOf(c.owner))}’s: it reaches their sheet)</option>`).join('')}</select>` : '<span class="hint">(no Spacefarer of yours aboard)</span>'; };
/** The quest-log line for a step a row pays later ("taking it to the nearest Settlement: …"); the same words find it again to collect it. */
const laterQuest = (k, row, l) => `Hex ${k.split(':')[1]}${row?.name ? ` (${String(row.name).replace(/\*\*/g, '')})` : ''}: ${l.text}`.slice(0, 300);
/** What the rolled rows give, cost, ask to roll or let you choose, as buttons: each can be taken once, by one Spacefarer.
 *  A fight's rewards wait until that hex's fight is won (fleeing or losing gives none); what is paid later ("on delivery", "when you
 *  return") goes to the quest log when it's taken, and is collected here once that quest is ticked. */
function offersHtml(v, k, entry, runs, won) {
  const d = v.d, steps = entry?.steps || [], took = new Set(d.gained || []), out = []; if (!steps.length) return '';
  const lost = !!entry?.fought && !won && !(d.fight?.on && d.fight.key === k), waitText = lost ? 'no reward: the fight wasn’t won' : 'after the fight is won';
  let fightBefore = false;
  steps.forEach((x, i) => {
    const t = get('tables', x.table), row = t?.rows[x.at]; if (!row) return;
    const o = rowOffers(row, { quest: /-missions$|sidequests|side-hustles/.test(t.id) || t.group === 'sidequests' }), base = `${k}:${i}:${entry.at || 0}`;
    const who = key2 => payerSelect(v, 'takewho', key2), qp = l => laterQuest(k, row, l), qOf = e => (e?.later || []).map(qp);
    const wonB = x.moon ? (d.fight?.done || []).includes(`${k}:m${x.moon}`) : won;      // a moon's steps wait for that moon's fight
    if (i && (steps[i - 1].moon || 0) !== (x.moon || 0)) fightBefore = false;
    const lock = own => (fightBefore || own) && !wonB;
    const done = key2 => [...took].find(g => g === key2 || g.startsWith(`${key2}=`));
    const doneText = key2 => { const g = done(key2); return g && g.includes('=') ? g.split('=').slice(1).join('=') : 'Taken'; };
    const words = e => plainLinks([effectText(e), laterText(e) && `later: ${laterText(e)}`].filter(Boolean).join('; '));
    const takeBtn = (kk, e, label) => `${who(kk)}<button type="button" class="btn small primary" data-take='${esc(JSON.stringify({ key: kk, e, q: qOf(e) }))}'>${esc(label || (effectText(e) ? 'Take it' : 'Add to the quest log'))}</button>`;
    // a trader on the way (its goods at the book's price) and a fuel stop (its own price): used here, as often as the crew likes
    if (o.plain.shop) { const goods = [...new Set([...(o.plain.shop.ids || []), ...AP.gear.filter(g => (o.plain.shop.kinds || []).includes(g.kind) && !g.quest && Number(g.cost?.serum)).map(g => g.id)])].map(id => get('gear', id)).filter(g => g && Number(g.cost?.serum));
      if (goods.length) out.push(`<p class="ap-gain ap-trader"><span>Buy here:</span> <select data-shopg="${esc(base)}" aria-label="What to buy">${goods.map(g => `<option value="${esc(g.id)}">${esc(g.name)} (${g.cost.serum} Serum)</option>`).join('')}</select>${payerSelect(v, 'shopwho', base)}<button type="button" class="btn small primary" data-shopbuy="${esc(base)}">Buy it</button></p>`); }
    if (o.plain.refuel) out.push(`<p class="ap-gain ap-fuelstop"><span>Refuel here: ${o.plain.refuel} Serum a Fuel</span> <input type="number" min="1" max="20" value="${Math.max(1, 20 - ({ ...SHIP(), ...d.ship }).fuel)}" data-stopn="${esc(base)}" aria-label="Fuel">${payerSelect(v, 'stopwho', base)}<button type="button" class="btn small primary" data-stopfuel='${esc(JSON.stringify({ key: base, price: o.plain.refuel }))}'>Refuel</button></p>`);
    const reps = Number(o.plain.times) || 1, tk = n0 => (n0 > 1 ? `${base}:p${n0}` : `${base}:p`), usedN = [...Array(reps)].filter((_, j) => done(tk(j + 1))).length;
    if (reps > 1 && !isEmpty({ ...o.plain, shop: null, refuel: 0 })) { const kk = tk(usedN + 1); out.push(usedN >= reps ? `<p class="ap-gain done"><b>${esc(words(o.plain))}</b> <span class="hint">taken ${reps} times, the most it allows</span></p>` : lock(o.afterFight) ? `<p class="ap-gain"><b>${esc(words(o.plain))}</b> <span class="hint">${waitText}</span></p>` : `<p class="ap-gain"><b>${esc(words(o.plain))}</b> <small class="hint">(${usedN} of ${reps} times)</small> ${takeBtn(kk, o.plain, usedN ? 'Again' : 'Take it')}</p>`); }
    else if (!isEmpty({ ...o.plain, shop: null, refuel: 0 })) { const kk = `${base}:p`; out.push(done(kk) ? `<p class="ap-gain done"><b>${esc(words(o.plain))}</b> <span class="hint">${esc(doneText(kk))}</span></p>` : lock(o.afterFight) ? `<p class="ap-gain"><b>${esc(words(o.plain))}</b> <span class="hint">${waitText}</span></p>` : `<p class="ap-gain"><b>${esc(words(o.plain))}</b> ${takeBtn(kk, o.plain)}</p>`); }
    // "With +3 Medusa Favor: …": only for someone with that Favor (Take it says so); "… Or ROLL": one or the other
    (o.ifs || []).forEach((f, j) => { const kk = f.orRoll ? `${base}:r0` : `${base}:i${j}`; if (done(kk)) { if (!f.orRoll) out.push(`<p class="ap-gain done">${esc(f.label)}: <span class="hint">${esc(doneText(kk))}</span></p>`); return; }
      out.push(`<p class="ap-gain"><span>${esc(f.label)}${f.orRoll ? ' (or roll below)' : ''}: <b>${esc(words(f.eff))}</b></span> ${takeBtn(kk, f.eff)}</p>`); });
    const rollJson = r2 => ({ stat: r2.stat, vs: r2.vs, n: r2.n || 1, bonus: r2.bonus || 0, win: r2.win, lose: r2.lose, q: { win: qOf(r2.win), lose: qOf(r2.lose) } });
    o.rolls.forEach((r2, j) => { const kk = `${base}:r${j}`; out.push(done(kk) ? `<p class="ap-gain done">Roll ${esc(STATS[r2.stat] || r2.stat)}${r2.n > 1 ? ` ×${r2.n}` : ''}: <span class="hint">${esc(doneText(kk))}</span></p>` : `<p class="ap-gain"><span>Roll ${esc(STATS[r2.stat] || r2.stat)}${r2.vs ? ` against ${esc(nameOfThing(r2.vs))}` : ''}: <small>${words(r2.win) || r2.success || words(r2.lose) || r2.failure ? `success ${esc(plainLinks(words(r2.win) || r2.success || 'nothing more'))}; failure ${esc(plainLinks(words(r2.lose) || r2.failure || 'nothing more'))}` : 'what success and failure do is in the words above'}</small></span> ${who(kk)}<button type="button" class="btn small primary" data-troll='${esc(JSON.stringify({ key: kk, ...rollJson(r2) }))}'>Roll ${esc((STATS[r2.stat] || r2.stat).toUpperCase())}${r2.n > 1 ? ` ×${r2.n} (all must succeed)` : ''}</button></p>`); });
    if (o.choices.length) { const kk = `${base}:c`; out.push(done(kk) ? `<p class="ap-gain done">Chosen: <span class="hint">${esc(doneText(kk))}</span></p>` : `<div class="ap-choices"><p class="hint">Choose one:</p>${who(kk)}${o.choices.map(c => { const wait = lock(c.afterFight);
      return `<button type="button" class="btn small" ${wait ? 'disabled' : ''} data-tchoose='${esc(JSON.stringify({ key: kk, label: c.label, e: c.eff, q: qOf(c.eff), rolls: c.rolls.map(rollJson) }))}' title="${esc(brief2(c.text))}"><b>${esc(c.label)}</b>${words(c.eff) ? ` <small>${esc(words(c.eff))}</small>` : ''}${wait ? ` <small class="hint">(${waitText})</small>` : ''}</button>`; }).join('')}</div>`); }
    // steps paid later: once their quest is ticked in the quest log, collect them here
    const laters = [...(o.plain.later || []), ...(o.ifs || []).flatMap(f => f.eff.later || []), ...o.rolls.flatMap(r => [...(r.win.later || []), ...(r.lose.later || [])]), ...o.choices.flatMap(c => [...(c.eff.later || []), ...c.rolls.flatMap(r => [...(r.win.later || []), ...(r.lose.later || [])])])];
    laters.forEach((l, m) => { const q = questFor(d, k, qp(l)); if (!q) return; const kk = `${base}:L${m}`, what = l.alts.map(a => effectText(a.eff)).filter(Boolean).join(' or ');
      out.push(done(kk) ? `<p class="ap-gain done">Collected: <span class="hint">${esc(doneText(kk))}</span></p>` : !q.done ? `<p class="ap-gain"><b>${esc(what)}</b> <span class="hint">later (${esc(plainLinks(l.text))}): it’s in the quest log. Tick it there when it’s done, then collect it here.</span></p>`
        : `<p class="ap-gain"><span>Done: <b>${esc(what)}</b></span> ${who(kk)}${l.alts.map(a => `<button type="button" class="btn small primary" data-take='${esc(JSON.stringify({ key: kk, e: a.eff, q: [] }))}'>${esc(l.alts.length > 1 ? `Collect: ${a.label}` : 'Collect')}</button>`).join('')}</p>`); });
    if (row.fight?.length || o.fightRow) fightBefore = true;
  });
  return out.length ? `<div class="ap-offers"><h3>What it gives</h3>${out.join('')}</div>` : '';
}
const brief2 = s => String(s || '').replace(/\[\[[a-z]:([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m, id, l) => l || nameOfThing(id)).replace(/\*\*/g, '').slice(0, 200);
const gainText = g => Object.entries(g).map(([k, n]) => `${n > 0 ? '+' : ''}${n} ${{ exp: 'EXP', serum: 'Serum', scraps: 'Scraps', hyper: 'Hyperdrive', hp: 'Health', energy: 'Energy', fuel: 'Fuel', hull: 'Hull' }[k] || k}`).join(', ');
/** Is the ship on a Settlement hex (rolled or marked by hand)? */
const atSettlement = v => { const k = key(v.d.s || 0, v.d.at || 0), e = v.d.hexes?.[k]?.steps ? v.d.hexes[k] : secret(v)?.d.hexes?.[k] || v.d.hexes?.[k]; return !!v.d.at && kindOf(e) === 'settlement' && !dockWhy(v, v.d.s || 0, v.d.at, e); };
/** The picker beside a button (the one in its own row or box, not the first on the page): its value, or ''. */
export const whoNear = (root, btn, name) => { const sel = `[data-${name}]`; let el = btn?.parentElement || null; while (el && el !== root) { const s = el.querySelector?.(sel); if (s) return s.value || ''; el = el.parentElement; } return root?.querySelector?.(sel)?.value || ''; };
/** At a Settlement the ship can't dock at: why ('' when it isn't one, or it can dock). */
const barredWhy = v => { const k = key(v.d.s || 0, v.d.at || 0), e = v.d.hexes?.[k]?.steps ? v.d.hexes[k] : secret(v)?.d.hexes?.[k] || v.d.hexes?.[k]; return v.d.at && kindOf(e) === 'settlement' ? dockWhy(v, v.d.s || 0, v.d.at, e) : ''; };
const joinedOf = crew => [...new Set((crew || []).map(c => c.joined).filter(Boolean))];
/** Why the ship can't dock at the Settlement or Base on hex n ('' when it can): a Base is for its faction's members (campaign.js baseOpen),
 *  and a Settlement turns the ship away when everyone aboard has negative Favor with its faction (campaign.js settleEntry). */
export function dockWhy(v, s, n, entry) {
  if (BN.openTo(v, s, n)) return '';      // the crew's own Settlement, or the one above its hideout (The Sixth Banner)
  const crew = crewOf(v), bo = v.d.kind === 'campaign' && CM.isBase?.(v, s, n) ? CM.baseOpen?.(v, s, n, joinedOf(crew)) : null; if (bo && !bo.open) return bo.why || 'Only members of the faction that holds it can use it.';
  // with a faction of your own: the freshest sheets, betrayal included
  const se = CM.settleEntry ? CM.settleEntry(v, s, n, BN.founded(v) ? BN.doorSheets(v) : crew, entry) : null; return se && !se.open ? se.why || 'Nobody aboard may go in.' : '';
}
/** The bounty desk's price (core book, Settlements): the service that pays off negative Favor, Serum a point; 0 when it isn't in the books. */
const bountyPrice = () => Number(AP.services.find(x => /negative/i.test(x.text || '') && /favor/i.test(x.text || '') && x.cost?.serum)?.cost?.serum) || 0;
/** Turned away for negative Favor: pay off the bounty right here (the Market's Services can't be reached while the ship can't dock). */
function bountyBox(v, s, n, entry) {
  const f = rulerOf(entry) || v.d.claims?.[key(s, n)] || '', price = bountyPrice(); if (!f || !FACTIONS.includes(f) || !price) return '';
  const owed = [...payers(v), ...giftable(v)].filter(c => (Number(c.favor?.[f]) || 0) < 0); if (!owed.length) return `<p class="hint">Bounty: ${price} Serum for each point of negative Favor with the ${esc(get('factions', f)?.name || f)}, paid by whoever has it.</p>`;
  return `<p class="ap-add ap-bounty"><b>Pay off the bounty</b> <span class="hint">${price} Serum for each point below 0 with the ${esc(get('factions', f)?.name || f)} (core book: the bounty desk)</span>${owed.map(c => { const pts = -(Number(c.favor?.[f]) || 0); return `<button type="button" class="btn small primary" data-bounty="${esc(c.id)}" data-bountyf="${f}" ${(Number(c.serum) || 0) < pts * price ? 'disabled' : ''}>${esc(c.name || 'A Spacefarer')}: ${pts} point${pts > 1 ? 's' : ''}, ${pts * price} Serum${(Number(c.serum) || 0) < pts * price ? ` (has ${c.serum || 0})` : ''}</button>`; }).join('')}</p>`;
}
/** The first time: what a cycle is, in four steps. */
function firstCycle(runs, gm) {
  return `<div class="ap-panel ap-first"><h2>Your first cycle</h2><ol>
    <li><b>Build your starship.</b> Open the Starship panel below and use “Build your starship” (a ready-made design, or its modules picked one by one). Without them a space fight has no weapons.</li>
    <li><b>Move.</b> ${runs ? 'Pick a lit hex next to the STAR, then press it again or “Move here”.' : `${gm ? 'The game master' : 'The captain'} moves the ship.`} Each move is one cycle and costs 1 Fuel.</li>
    <li><b>Explore.</b> A new hex rolls what’s there by itself and follows every “then roll…” for you. Read it next to the map (below it on a phone).</li>
    <li><b>Play it out.</b> Talk, fight, trade or run. Not sure what happens? <button type="button" class="btn small" data-oracle="ask">Ask the Oracle</button> a yes/no question; a Challenge Roll is in <button type="button" class="btn small" data-oracle="dice">Dice</button>.</li>
    <li><b>Write it down.</b> Two or three sentences in the journal, and pin anything you learn on the map.</li></ol>
    <p class="hint">At the end of every cycle anyone at full Health (20, or their lower maximum) gets 3 Energy back, by itself. <a href="#/ap/rules">All the rules</a></p></div>`;
}
/** A fight ended by an Abyssal Scar: the book sends the whole crew to the STAR, so it closes; a space battle lost this way loses the
 *  contraband (book: all contraband is lost with a space battle: the ship's cargo here, each sheet on its own page). → { fight, cargo, text } */
function scarEnds(fight, ship) {
  if (!fight) return { fight, cargo: ship.cargo, text: '' };
  const space = !!fight.space && !fight.sim, lost = [], cargo = space ? (ship.cargo || []).filter(x => { const g = get('gear', x.id); if (/contraband/i.test(`${g?.name || ''} ${x.name || ''}`)) { lost.push(x.name || g?.name || x.id); return false; } return true; }) : ship.cargo;
  const text = fight.on ? ` The fight ends: an Abyssal Scar on one Spacefarer sends the whole crew to the STAR (book, multiplayer).${space ? ' The space battle is lost: all contraband is lost with it (book).' : ''}${lost.length ? ` Lost from the Cargo Hold: ${lost.join(', ')}.` : ''}` : '';
  return { fight: { ...fight, on: false, scarred: true, ...(fight.on ? { pend: [] } : {}), ...(space && fight.on ? { lostCargo: true } : {}) }, cargo, text };
}
/** 0 Hull, or a Spacefarer at 0 Health: the Abyssal Scar. */
function scarPanel(v, ship, crew) {
  const alive = crew.filter(c => (c.state || 'alive') === 'alive'), down = v.d.fight?.cyber ? [] : alive.filter(c => (c.hp ?? 20) <= 0); if (ship.hull > 0 && !down.length) return '';
  if (waiting(v).some(a => a.d.op?.op === 'scar')) return '<div class="ap-panel ap-scar"><h2>Abyssal Scar</h2><p class="hint">Rolled: on its way to the ship’s log. The ship goes back to the STAR when it arrives.</p></div>';
  const mech = [...alive, ...ship.crew].some(canZeroHull);      // only someone who chose the skill
  return `<div class="ap-panel ap-scar"><h2>Abyssal Scar</h2><p>${ship.hull <= 0 ? 'The ship is at <b>0 Hull</b>.' : ''} ${down.map(c => `<b>${esc(c.name || 'A Spacefarer')}</b> is at 0 Health.`).join(' ')} Roll a d6 for the Spacefarer who bears it, +1 for each scar they already have. 6 or more and they die.</p>
    <p class="ap-add">${payerSelect(v, 'scarwho')}<button type="button" class="btn primary" data-scar="1">Roll the Abyssal Scar</button>${mech && ship.hull <= 0 ? (() => { const q = zeroHullTerms(); return `<button type="button" class="btn" data-quickfix="1">${esc(q.name)}: ${q.scraps} Scraps, +${q.hull} Hull</button>`; })() : ''}</p>
    ${mech && ship.hull <= 0 ? (() => { const q = zeroHullTerms(); return `<p class="hint">${esc(q.name)} instead of the scar: the sheet you pick pays ${q.scraps} Scraps and the ship survives.</p>`; })() : ''}</div>`;
}
/** Docked at a Settlement: the Hangar fixed the Hull on arrival; refuel, the Wiredoc and the shops. */
function settlementPanel(v, ship, runs) {
  const st = AP.art.find(a => a.set === 'stall' && /gear|equip|item/i.test(`${a.of} ${a.name}`)) || AP.art.find(a => a.set === 'stall');
  const mineHere = payers(v);
  return `<div class="ap-panel ap-dock-at">${st ? `<img class="ap-dockart" src="${st.pic}" alt="" loading="lazy">` : ''}<h2>At the Settlement</h2>
    <p>The Hangar repaired the Hull on arrival. ${ship.fuel < 20 ? `Fuel ${ship.fuel}/20.` : 'The tank is full.'}</p>
    ${ship.hull < 20 && !(v.d.fight?.on && !v.d.fight.sim) ? `<p class="ap-add"><span>Hull ${ship.hull}/20: the damage came after the Hangar’s repair (a fight while docked).</span>${runs ? '<button type="button" class="btn small primary" data-hangarfix>Hangar: repair the Hull again</button>' : '<span class="hint">Whoever runs the voyage can have the Hangar repair it.</span>'}</p>` : ''}
    ${ship.fuel < 20 && (mineHere.length || (v.d.purse?.serum || 0) > 0) ? (() => { const fp = fuelPrice(), pz = Number(v.d.purse?.serum) || 0, most = Math.max(fp ? Math.floor(pz / fp) : 20, ...mineHere.map(c => (fp ? Math.floor((c.serum || 0) / fp) : 20))), give = Math.max(1, Math.min(20 - ship.fuel, most));
      const sel = `<select data-refuelwho aria-label="Who pays">${mineHere.map(c => `<option value="${esc(c.id)}">${esc(c.name || 'A Spacefarer')} (${c.serum || 0} Serum)</option>`).join('')}${pz > 0 ? `<option value="purse">the crew purse (${pz} Serum)</option>` : ''}</select>`;
      return `<p class="ap-add"><b>Refuel</b> <input type="number" data-refueln min="1" max="${20 - ship.fuel}" value="${give}" aria-label="Fuel"> ${fp ? `for ${fp} Serum each` : ''}, paid by ${sel}<button type="button" class="btn small primary" data-refuel>Refuel</button></p>${fp && most < 20 - ship.fuel ? `<p class="hint">A full tank is ${(20 - ship.fuel) * fp} Serum. ${most ? `The most anyone here can pay for is ${most} Fuel: Refuel buys what the payer can afford.` : 'Nobody here has the Serum for even 1 Fuel: try the crew purse, a sale in the Market, or a crewmate.'}</p>` : ''}`; })() : ship.fuel < 20 ? '<p class="hint">Refuelling is paid from a Spacefarer’s Serum: their owner’s page (or the game master’s) can do it.</p>' : ''}
    ${mineHere.filter(c => (c.hp ?? 20) < 20).length ? `<p class="ap-add"><b>Wiredoc</b> <span class="hint">Health is fully restored on entry (book p.60-61); the page does it when the ship arrives. If someone is still hurt:</span>${mineHere.filter(c => (c.hp ?? 20) < 20).map(c => `<button type="button" class="btn small" data-wiredoc="${esc(c.id)}">Patch up ${esc(c.name || 'a Spacefarer')}</button>`).join('')}</p>` : ''}
    ${sideTake(v, runs)}
    <p><a class="btn primary" href="#/ap/market/weapons?v=${v.id}&h=${v.d.at}">Go shopping</a></p></div>`;
}
// ------------------------------------------------------------------ Settlement sidequests (the core rule "sidequests")
/** The faction that rules the Settlement the ship is at, and its sidequest table: { f, t } or null. */
export function sideHere(v) {
  if (BN.founded(v) && BN.ownSettlement(v, v.d.s || 0, v.d.at || 0)) return null;      // a Settlement the crew's faction took is theirs: no old faction's sidequests
  const d = v.d, k = key(d.s || 0, d.at || 0), e = d.hexes?.[k]?.steps ? d.hexes[k] : secret(v)?.d.hexes?.[k] || d.hexes?.[k], f = rulerOf(e) || d.claims?.[k] || d.docked?.f || '';
  const t = f && FACTIONS.includes(f) ? get('tables', `${f}-sidequests`) || AP.tables.find(x => x.group === 'sidequests' && x.id.startsWith(`${f}-`)) : null; return t ? { f, t } : null;
}
/** The quest-log lines of the sidequest taken (the same words find its Collect again). */
export const sideQuests = (v, sq) => { const row = get('tables', sq?.t)?.rows?.[sq?.at]; if (!row) return []; const o = rowOffers(row, { quest: true }); return [...(o.plain.later || []), ...(o.choices || []).flatMap(c => c.eff.later || [])].map(l => laterQuest(sq.key, row, l)); };
/** Is the crew's sidequest still unfinished (taken, not given up, its quest not ticked)? */
export const sideOpen = v => { const sq = v.d.side; if (!sq || sq.gone) return false; const qs = sideQuests(v, sq); return !qs.length || !qs.every(q => questFor(v.d, sq.key, q)?.done); };
/** The sidequest number a hex key or a take key belongs to ("0:5:side2" → 2), or 0. */
const sideNo = k => Number(/:side(\d+)(?::|$)/.exec(String(k || ''))?.[1]) || 0;
/** The quest-log line for a step of hex key k: a sidequest's own line (kept with its number: two sidequests can have the same words),
 *  else the line with those words. */
export const questFor = (d, k, text) => { const n = sideNo(k), qs = d?.quests || []; return n ? qs.find(z => Number(z.side) === n && z.text === text) || qs.find(z => z.side === undefined && z.text === text) : qs.find(z => z.text === text); };
/** The Favor with the ruling faction a sidequest asks for, read from the sidequests rule ("between A and B"): [A, B], or null. */
export const sideRange = () => { const m = /between\s+(-?\d+)\s+and\s+(-?\d+)/i.exec(get('rules', 'sidequests')?.text || ''); return m ? [Number(m[1]), Number(m[2])] : null; };
/** Why a sidequest can't be taken here by Spacefarer c ('' when it can): the Favor the rule asks with the ruling faction, and no unfinished sidequest. */
export function sideWhy(v, c) {
  const h = sideHere(v); if (!h) return 'This Settlement’s faction has no sidequests in your books.';
  if (sideOpen(v)) return 'The crew has an unfinished sidequest: finish it (tick it in the quest log) or give it up first.';
  if (sideUncollected(v)) return 'The crew’s finished sidequest still has its reward to collect (in the quest log): collect it first.';
  const fav = Number(c?.favor?.[h.f]) || 0, rg = sideRange(); if (c && rg && (fav < rg[0] || fav > rg[1])) return `${c.name || 'They'} have ${fav} Favor with the ${get('factions', h.f)?.name || h.f}: a sidequest needs ${rg[0]} to ${rg[1]}.`;
  return '';
}
/** The voyage fields for giving up the sidequest: it's gone, its unticked quest lines too. */
function dropSide(v, said) {
  const d = v.d, sq = d.side, qs = sideQuests(v, sq), n = Number(sq?.n) || 0;
  return { side: { ...sq, gone: true }, quests: (d.quests || []).filter(q => q.done || !(n && Number(q.side) === n ? true : q.side === undefined && qs.includes(q.text))), log: logLine(v, said) };
}
function sideTake(v, runs) {
  const h = sideHere(v); if (!h || v.d.over) return ''; const fn = get('factions', h.f)?.name || h.f;
  if (sideOpen(v)) return `<p class="hint">Sidequest: the crew has one going (in the quest log).</p>`;
  // nobody aboard has the Favor it asks: say so instead of a button that only refuses when pressed
  const rg = sideRange(), able = payers(v).filter(c => !rg || ((Number(c.favor?.[h.f]) || 0) >= rg[0] && (Number(c.favor?.[h.f]) || 0) <= rg[1]));
  if (rg && payers(v).length && !able.length) return `<p class="hint">Sidequest for the ${esc(fn)}: it needs Favor ${rg[0]} to ${rg[1]} with them, and nobody aboard is in that range.</p>`;
  return `<p class="ap-add"><b>Sidequest</b> <span class="hint">for the ${esc(fn)}: ${sideRange() ? `Favor ${sideRange()[0]} to ${sideRange()[1]} with them, and ` : ''}no unfinished sidequest; finishing it gives Favor (book: Sidequests).</span>${runs ? `${payerSelect(v, 'sidewho')}<button type="button" class="btn small" data-sideroll>Take a sidequest</button>` : '<span class="hint">Whoever runs the voyage rolls it.</span>'}</p>`;
}
/** The sidequest taken: its words, its fight, and what it gives (the hex rewards' buttons, with Collect once its quest is ticked). */
/** A finished sidequest whose reward waits to be collected (its quest lines are ticked, nothing of it collected yet): its box stays. */
const sideUncollected = v => { const sq = v.d.side; return !!sq && !sq.gone && !sideOpen(v) && !(v.d.gained || []).some(g => String(g).startsWith(`${sq.key}:0:${sq.at0 || 0}:L`)); };
function sideBox(v, runs) {
  const d = v.d, sq = d.side; if (!sq || sq.gone || !(sideOpen(v) || sideUncollected(v))) return ''; const t = get('tables', sq.t), row = t?.rows?.[sq.at]; if (!row) return '';
  const fights = F.fightChoices ? (F.fightChoices(row) || []).map(c => c.refs) : []; if (!fights.length && (row.fight || []).length) fights.push(row.fight);
  // "Defeat an ISF Sentinel in the Combat Sim": it's fought as a Combat Sim (a won sim records its key and sim:<enemy id>)
  const inSim = /\bCombat\s+Sim\b/i.test(String(row.text || '')), doneL = d.fight?.done || [], won = doneL.includes(sq.key) || (inSim && fights.some(r => r.filter(x => typeof x === 'string').every(x => doneL.includes(`sim:${x}`))));
  const fb = runs && !won && !(d.fight?.on && !d.fight.sim) ? fights.map(r => `<button type="button" class="btn small primary" data-ex-fight='${esc(JSON.stringify({ refs: r, key: sq.key, ...(inSim ? { sim: true } : {}) }))}'>${inSim ? 'Combat Sim' : 'Fight'}: ${esc(r.map(nameOfThing).join(', '))}</button>`).join('') : '';
  return `<div class="ap-side-quest"><h3>Sidequest <small>${esc(get('factions', sq.f)?.name || sq.f)}, taken in cycle ${sq.c || 0}</small></h3>${md(long(row) || row.name || '')}${won ? '<p class="hint">Its fight is won.</p>' : ''}${fb ? `<p class="ap-rollbar">${fb}</p>` : ''}
    ${offersHtml(v, sq.key, { steps: [{ table: sq.t, at: sq.at }], at: sq.at0 || 0, fought: won }, runs, won)}${sideOpen(v) && !d.over ? '<p><button type="button" class="btn tiny" data-sidedrop>Give it up</button></p>' : ''}</div>`;
}
/** A person met on the way: one roll on each NPC table, ready to keep as a connection. */
function rollNpc() {
  const pick = id => { const steps = rollChain(id), last = steps.at(-1), r = last && get('tables', last.table)?.rows[last.at]; return r ? String(r.name && !r.text ? r.name : r.text || r.name || '').replace(/\[\[[^\]]+\]\]/g, '').replace(/\*\*/g, '').trim() : ''; };
  const has = id => !!get('tables', id), f = [['Trade', 'npc-trade'], ['Feels', 'npc-emotion'], ['Looks', 'npc-look'], ['Reacts', 'npc-reaction'], ['Faction', 'npc-faction'], ['Wants', 'npc-goal'], ['Asks', 'npc-requests'], ['Lived through', 'npc-apocalypse']].filter(([, id]) => has(id)).map(([l, id]) => [l, pick(id)]);
  const name = has('npc-style') ? pick('npc-style') : '';
  return { name: name || 'Someone new', fields: f, data: f.map(([l, x]) => `${l}: ${x}`).join('; ').slice(0, 300) };
}
const npcCard = (n, save) => `<div class="ap-panel ap-found ap-npc"><h2>${esc(n.name)}</h2><dl class="ap-facts">${n.fields.map(([l, x]) => `<dt>${esc(l)}</dt><dd>${esc(x)}</dd>`).join('')}</dl>${save ? '<p><button type="button" class="btn primary" data-savenpc>Keep as a connection</button> <button type="button" class="btn small" data-npc>Roll another</button></p>' : ''}</div>`;
const opts = (kinds, at, slot) => `<option value="">–</option>${AP.gear.filter(g => kinds.includes(g.kind) && (!slot || (slot === 'open' ? !['control', 'engines'].includes(g.slot) : g.slot === slot))).map(g => `<option value="${g.id}" ${g.id === at ? 'selected' : ''}>${esc(g.name)}${g.tier ? ` (tier ${g.tier})` : ''}</option>`).join('')}`;
/** A crewmate's expansion or campaign act (applyAct's { fields, ship, gifts, text }) folded into what the runner's takeActs is collecting:
 *  list fields merge (its new gifts join the gifts list; quests and gained stay in fields and the pass appends its own after them),
 *  purse, owed, links and helm carry on, and fight and log are never set by an act. acc: { exPatch, ship, gifts, more, lines, purse, owed }. */
export function foldAct(p2, acc, v) {
  if (!p2) return acc; const { fight: _f, log: _l, ship: sh2, gifts: g2, purse: pu2, owed: ow2, links: li2, helm: he2, ...rest } = p2.fields || {};
  Object.assign(acc.exPatch, rest);
  if (Array.isArray(p2.gifts)) acc.gifts.push(...p2.gifts);
  else if (Array.isArray(g2)) { const had = new Set([...(v?.d?.gifts || []), ...acc.gifts].map(g => g?.id)); acc.gifts.push(...g2.filter(g => g && !had.has(g.id))); }
  if (pu2) acc.purse = { serum: 0, scraps: 0, ...pu2 }; if (ow2 !== undefined) acc.owed = Math.max(0, Number(ow2) || 0);
  if (li2) acc.more.links = li2; if (he2 !== undefined) acc.more.helm = he2;
  if (p2.ship || sh2) Object.assign(acc.ship, p2.ship || sh2); if (p2.text) acc.lines.push(String(p2.text).slice(0, 600));
  return acc;
}
export const step = (path, val, label, max) => `<span class="ap-num"><span>${label}</span><button type="button" data-step="${path}" data-by="-1" aria-label="${label} −1">−</button><b>${val}${max ? `/${max}` : ''}</b><button type="button" data-step="${path}" data-by="1" aria-label="${label} +1">+</button></span>`;
let own = ['', '', '', ''];
/** The ready-made design picked in the builder, and which of the two was touched last (the preview shows that one): kept across redraws. */
let starter = '', buildLast = '';
/** How much one press of a + or − moves a number (the crew panel's "Steps of"): kept for the page. */
let stepBy = 1;
const stepBar = () => `<p class="ap-add ap-stepby"><label>+ and − in steps of <select data-stepby aria-label="Steps of">${[1, 5, 10, 25, 100].map(n => `<option value="${n}" ${n === stepBy ? 'selected' : ''}>${n}</option>`).join('')}</select></label></p>`;
/** The Spacefarers aboard whose sheets this person may change: they pay for modules and ships, and get the Scraps from a sale. */
//  Only this person's own sheets (the DM, who keeps everyone's, may change any): nobody spends a crewmate's money from their page.
const payers = v => crewOf(v).map(c => one(c.id)).filter(c => c && (c.state || 'alive') === 'alive' && (c.owner === me() || me() === 0));
/** For whoever runs the voyage (a game master with no Spacefarer of their own): the crewmates' sheets, whose changes go to them as gifts. */
const giftable = v => (mine(v) ? crewOf(v).filter(c => (c.state || 'alive') === 'alive' && !payers(v).some(p => p.id === c.id)) : []);
/** What a result changed on a sheet this page can't save, as gifts for its owner's page (crew.js takeGifts): numbers, items in and out, Favor. */
export function sheetGifts(before, after, to, from = '') {
  if (!before || !after) return []; const out = [], add = {}, at = Date.now();
  for (const k of ['hp', 'energy', 'exp', 'hyper', 'serum', 'scraps']) { const n = (Number(after[k]) || 0) - (Number(before[k]) || 0); if (n) add[k] = n; }
  const count = c => { const m = new Map(); for (const x of c?.inv || []) { const id = x.id || x.name; if (id) m.set(id, (m.get(id) || 0) + (Number(x.n) || 1)); } for (const f of ['memory', 'cyber']) for (const id of c?.[f] || []) if (id) m.set(id, (m.get(id) || 0) + 1); return m; };
  const a = count(before), b = count(after), take = [];
  for (const [id, n] of b) { const k = n - (a.get(id) || 0); if (k > 0) out.push({ id: newId(), to, from, item: { id, n: k }, serum: 0, scraps: 0, add: null, favor: null, at }); }
  for (const [id, n] of a) { const k = n - (b.get(id) || 0); if (k > 0) take.push({ id, n: k }); }
  const favor = {}; for (const f of FACTIONS) { const n = (Number(after.favor?.[f]) || 0) - (Number(before.favor?.[f]) || 0); if (n) favor[f] = n; }
  if (Object.keys(add).length || take.length || Object.keys(favor).length) out.push({ id: newId(), to, from, item: null, serum: 0, scraps: 0, add: Object.keys(add).length ? add : null, ...(take.length ? { take } : {}), favor: Object.keys(favor).length ? favor : null, at });
  return out;
}
function shipPanel(v, ship, runs) {
  const built = ship.modules.some(Boolean);
  const waiting = runs ? 0 : book.all('a').filter(x => x.d.g === G && x.d.t === 'act' && x.d.v === v.id && book.mine(x) && !(v.d.acts || []).includes(x.id)).length;
  return `<div class="ap-panel"><h2>Starship ${built ? `<small>${actionDice(ship.modules) || '–'} Action Dice a turn</small>` : ''}</h2>
    <div class="ap-nums">${step('ship.hull', ship.hull, 'Hull', 20)}${step('ship.fuel', ship.fuel, 'Fuel', 20)}${step('ship.shields', ship.shields, 'Shields')}</div>
    ${runs ? '' : `<p class="hint">${waiting ? `Sent to ${esc(nameOf(v.owner))}: ${waiting} change${waiting > 1 ? 's' : ''} on the way.` : `Your + and − go to ${esc(nameOf(v.owner))}, who keeps the ship.`}</p>`}
    <fieldset ${runs ? '' : 'disabled'}><input class="ap-title small" data-shipname value="${esc(ship.name)}" placeholder="The ship’s name" aria-label="The ship’s name">
    ${built ? layout(ship.modules, { bay: true }) : runs ? buildHtml({ own, starter, last: buildLast }) : '<p class="hint">The ship hasn’t been built yet.</p>'}
    ${built && runs ? hangarHtml(ship.modules, ship.cargo, [...payers(v), pursePayer(v)]) : ''}
    ${built ? repairBox(v, ship) : ''}
    ${runs ? `<details class="ap-hangar"><summary>Change the modules by hand</summary><div class="ap-slots">${SLOTS.map((sl, i) => `<label><small>${sl === 'open' ? 'Weapons / Systems' : sl[0].toUpperCase() + sl.slice(1)}</small><select data-mod="${i}">${opts(['module'], ship.modules[i], sl)}</select></label>`).join('')}</div></details>` : ''}
    <h3>Cargo Hold <small>${ship.cargo.length} of ${F.cargoCap ? F.cargoCap(v) : 6}</small></h3><ul class="ap-inv ap-cargo">${ship.cargo.map((c, i) => { const g = get('gear', c.id); return `<li ${cardAttrs(g)}${c.n > 1 ? ` data-holo-n="${Number(c.n) || 1}"` : ''}><span class="ap-icard-name">${c.id ? `<a href="#/ap/gear/${c.id}">${esc(c.name)}</a>` : esc(c.name)}${c.n > 1 ? ` <small>×${Number(c.n) || 1}</small>` : ''}</span>${runs ? `<button type="button" class="btn small" data-dropcargo="${i}" aria-label="Remove ${esc(c.name || 'this')} from the Cargo Hold">×</button>` : ''}${cardFace(g)}</li>`; }).join('')}</ul>
    ${runs && ship.cargo.length < (F.cargoCap ? F.cargoCap(v) : 6) ? `<p class="ap-add"><select data-cargog aria-label="Gear">${opts(['item', 'narco', 'armor', 'quest', 'ranged', 'melee', 'mod', 'module', 'cyber'], '')}</select><input data-cargon placeholder="…or type a thing" aria-label="Thing"><button type="button" class="btn small" data-cargo>Add</button></p>` : ''}</fieldset>${shipMapPart(v)}</div>`;
}

/** The crew's purse: money anyone aboard puts in, and anyone can take out (the runner's page hands it over). */
function pursePanel(v) {
  const p = { serum: 0, scraps: 0, ...(v.d.purse || {}) }, who = [...payers(v), ...giftable(v)]; if (!who.length && !p.serum && !p.scraps) return '';
  const sel = `<select data-pursewho aria-label="Who">${who.map(c => `<option value="${esc(c.id)}">${esc(c.name || 'A Spacefarer')}${payers(v).some(x => x.id === c.id) ? '' : ` (${esc(nameOf(c.owner))}’s)`}</option>`).join('')}</select>`;
  return `<div class="ap-purse"><h3>Crew purse <small>shared money: Serum ${p.serum} · Scraps ${p.scraps}</small></h3>${who.length ? `<p class="ap-add">${sel}<input type="number" min="1" max="100000" data-pursen value="10" aria-label="How much"><select data-pursek aria-label="Serum or Scraps"><option value="serum">Serum</option><option value="scraps">Scraps</option></select><button type="button" class="btn small" data-purse="in">Put in</button><button type="button" class="btn small" data-purse="out">Take out</button></p>` : ''}</div>`;
}
function crewPanel(v, crew, ship, runs, npcHtml = '', giftQ = null) {
  const statLine = s => Object.entries(STATS).map(([k, n]) => `${n.slice(0, 3).toUpperCase()} ${s?.[k] ?? 0}`).join(' '), fee = upkeepFee(v), cyc = v.d.cycle || 0;
  const lf = liveFight(v), fightHp = c => lf?.hp?.(c.id);
  // the game master gives a crewmate an item from the gear list (it reaches their sheet as a gift, crew.js takeGifts)
  const giveBox = c => `<span class="ap-add ap-give"><select data-givegear="${esc(c.id)}" aria-label="An item for ${esc(c.name || 'this Spacefarer')}"><option value="">Give an item…</option>${Object.entries(GEAR).map(([k, label]) => { const g = AP.gear.filter(x => x.kind === k); return g.length ? `<optgroup label="${esc(label)}">${g.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</optgroup>` : ''; }).join('')}${AP.gear.some(x => !GEAR[x.kind]) ? `<optgroup label="Other">${AP.gear.filter(x => !GEAR[x.kind]).map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</optgroup>` : ''}</select><button type="button" class="btn small" data-givego="${esc(c.id)}">Give</button></span>`;      // a fight keeps Health until it ends: the card shows the current one
  const healTo = [...crew.filter(c => (c.state || 'alive') === 'alive').map(c => [c.id, c.name || 'A Spacefarer']), ...ship.crew.map(c => [c.id, c.name])];
  const skillBox = c => { const list = CR.skillsOutside ? CR.skillsOutside(c) : []; if (!list.length) return '';
    return `<div class="ap-skillbox" data-skillbox="${esc(c.id)}"><small>Active Skills outside a fight (once a cycle):</small>${list.map(s => { const used = c.skillAt?.[s.name] === cyc, cost0 = Object.entries(s.cost || {}).filter(([, n]) => n).map(([k, n]) => `${n} ${k === 'exp' ? 'EXP' : k[0].toUpperCase() + k.slice(1)}`).join(', ');
      return `<button type="button" class="btn small" data-skill="${esc(`${c.id}|${s.name}`)}" title="${esc(s.text)}" ${used ? 'disabled' : ''}>${esc(s.name)}${cost0 ? ` (${esc(cost0)})` : ''}${used ? ': used this cycle' : ''}</button>`; }).join('')}
      ${list.some(s => CR.skillEffect(s).travel) ? (() => { const st = Object.entries(v.d.hexes || {}).filter(([k2, e]) => k2.startsWith(`${v.d.s || 0}:`) && Number(k2.split(':')[1]) !== (v.d.at || 0) && kindOf(e) === 'settlement').map(([k2, e]) => [Number(k2.split(':')[1]), e.name || 'Settlement']);
        return st.length ? `<label>travels to <select data-skillgo>${st.map(([n, nm]) => `<option value="${n}">hex ${n}: ${esc(nm)}</option>`).join('')}</select></label>` : '<small class="hint">No other Settlement found on this map yet to travel to.</small>'; })() : ''}
      ${list.some(s => CR.skillEffect(s).heal) ? `<label>heals <select data-skillto>${healTo.map(([i2, n]) => `<option value="${esc(i2)}" ${i2 === c.id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''}${list.some(s => CR.skillEffect(s).per) ? `<label>how many <input type="number" min="0" max="20" value="${list.some(s => SHIP_PER.test(s.text || '')) ? shipsBeaten(v) : 1}" data-skilln aria-label="How many"></label>${list.some(s => SHIP_PER.test(s.text || '')) ? `<small class="hint">Enemy ships defeated this cycle: ${shipsBeaten(v)}.</small>` : ''}` : ''}</div>`; };
  return `<div class="ap-panel"><h2>Crew <small>at most 4, Spacefarers included</small></h2>${stepBar()}
    ${crew.map(c => { const own = payers(v).find(p2 => p2.id === c.id), st = c.state || 'alive', live = own && st === 'alive', hud = (f, label, max) => step(`pc.${c.id}.${f}`, own?.[f] ?? c[f] ?? 0, label, max);
      // what the sheet will be once their page takes the gifts on their way, and the + and − being gathered now
      const q = { ...(giftQ?.[c.id] || {}) }; if (giftQ) for (const g of (v.d.gifts || []).filter(g2 => g2.to === c.id && g2.add && !(c.got || []).includes(g2.id))) for (const [f, n] of Object.entries(g.add)) q[f] = (q[f] || 0) + (Number(n) || 0);
      const gift = (f, label, max) => step(`gift.${c.id}.${f}`, Math.max(0, Math.min(max || 1e6, (Number(c[f]) || 0) + (q[f] || 0))), label, max);
      return `<div class="ap-crew ${st}"><b><a href="#/ap/crew/${c.id}">${esc(c.name || 'A Spacefarer')}</a></b>${st !== 'alive' ? ` <span class="ap-state">${st === 'dead' ? 'died' : 'retired'}</span>` : ''} <span>${esc([get('origins', c.origin)?.name, get('roles', c.role)?.name].filter(Boolean).join(' · '))}</span>
        ${live ? `<span class="ap-nums ap-hud">${hud('hp', 'Health', CR.maxHealth ? CR.maxHealth(own) : 20)}${hud('energy', 'Energy', 20)}${hud('serum', 'Serum')}${hud('scraps', 'Scraps')}${hud('exp', 'EXP')}${hud('hyper', 'Hyperdrive', 5)}</span><span>Armor ${own.armor} · ${statLine(own.stats)}</span>${own.owner === me() && !v.d.fight?.on ? skillBox(own) : ''}`
        : giftQ && st === 'alive' ? `<span class="ap-nums ap-hud">${gift('hp', 'Health', 20)}${gift('energy', 'Energy', 20)}${gift('exp', 'EXP')}${gift('serum', 'Serum')}${gift('scraps', 'Scraps')}</span><span>Armor ${c.armor} · ${statLine(c.stats)}</span>${giveBox(c)}<small class="hint">Your + and −, and what you give, reach ${esc(nameOf(c.owner))}’s sheet when their page is next open${Object.values(q).some(Boolean) || (v.d.gifts || []).some(g2 => g2.to === c.id && g2.item && !(c.got || []).includes(g2.id)) ? ' (on the way)' : ''}.</small>`
        : `<span>Health ${fightHp(c) ?? c.hp ?? 20}/${CR.maxHealth ? CR.maxHealth(c) : 20}${fightHp(c) !== undefined ? ' (in the fight)' : ''} · Energy ${c.energy} · Armor ${c.armor} · ${statLine(c.stats)}</span>`}${own && own.owner === me() && !(v.d.fight?.on && !v.d.fight.sim) && !v.d.over ? ` <button type="button" class="btn tiny" data-leavev="${esc(c.id)}">Leave the voyage</button>` : ''}${(live || giftQ) && fightHp(c) !== undefined ? `<small class="hint">In the fight now: Health ${fightHp(c)} (the sheet catches up when it ends).</small>` : ''}</div>`; }).join('') || '<p class="hint">No Spacefarers aboard yet: open a Spacefarer’s sheet and pick this voyage, or bring yours aboard here.</p>'}${boardBox(v, crew)}
    ${ship.crew.map((c, i) => { const r = get('roles', c.role), gear = (c.gear || []).map(g => get('gear', g)).filter(Boolean), arm = gear.reduce((a, g) => a + (CR.gearArmor ? CR.gearArmor(g) : 0), 0), payer = c.pay && (crew.find(x => x.id === c.pay)?.name || 'a Spacefarer');
      return `<div class="ap-crew npc"><b>${esc(c.name)}</b> <span>${r ? `<a href="#/ap/role/${r.id}">${esc(r.name)}</a>` : ''}${c.hired ? ` · hired, ${fee} Serum a cycle${payer ? `, paid by ${esc(payer)}` : ''}` : ''}</span>${r ? `<span>${statLine(r.stats)}${arm ? ` · Armor ${arm}` : ''}</span>` : ''}<span class="ap-nums">${runs ? step(`crew.${i}.hp`, c.hp ?? 20, 'Health', 20) : `Health ${c.hp ?? 20}`}${runs ? ` <button type="button" class="btn small" data-dropc="${i}">Leaves</button>` : ''}</span>${r?.passive ? `<small>${esc(r.passive)}</small>` : ''}${r?.skills?.length ? `<small>Active Skills: ${esc((c.skills?.length ? r.skills.filter(sk => c.skills.includes(sk.name)) : r.skills).map(sk => sk.name).join(', '))}${runs && c.skills?.length && c.skills.length < Math.min(3, r.skills.length) && payers(v).length ? ` <select data-clearnsk="${i}" aria-label="Learn">${r.skills.filter(sk => !c.skills.includes(sk.name)).map(sk => `<option value="${esc(sk.name)}">${esc(sk.name)}</option>`).join('')}</select>${payerSelect(v, 'clearnwho')}<button type="button" class="btn small" data-clearn="${i}">Learn it (10 EXP)</button>` : ''}</small>` : ''}${gear.length ? `<small>Gear (4 slots): ${gear.map(g => `<a href="#/ap/gear/${g.id}">${esc(g.name)}</a>`).join(', ')}</small>` : ''}</div>`; }).join('')}
    ${(runs || payers(v).length) && crew.length + ship.crew.length < 4 ? `<p class="ap-add"><input data-cname placeholder="Name" aria-label="Name"><select data-crole aria-label="Role">${AP.roles.filter(r => !r.banner || BN.unlockedRole(v) === r.id).map(r => `<option value="${r.id}">${esc(r.name)}${r.banner ? ` (${esc(BN.bn(v)?.name || 'your faction')} crew)` : r.faction ? ` (${esc(get('factions', r.faction)?.name || r.faction)} crew)` : ''}</option>`).join('')}</select><label class="tick"><input type="checkbox" data-chired> Hired${fee ? ` (${fee} Serum a cycle)` : ''}</label>${payers(v).length ? `<label class="tick">paid by ${payerSelect(v, 'chirepay')}</label>` : ''}<select data-cskill aria-label="Their one Active Skill">${AP.roles.filter(r => (!r.banner || BN.unlockedRole(v) === r.id) && r.skills?.length).map(r => `<optgroup label="${esc(r.name)}" data-role="${r.id}">${r.skills.map((sk, k) => `<option value="${r.id}|${k}">${esc(sk.name)}</option>`).join('')}</optgroup>`).join('')}</select><label class="tick"><input type="checkbox" data-cstory> A story or event says they join</label><button type="button" class="btn small" data-addc>Recruit</button></p><p class="hint">A recruit starts with one Active Skill of their role (pick it); each other costs 10 EXP (book).</p><p class="hint" data-crecwhy>${esc(recruitWhy(v, AP.roles[0]))}</p>` : ''}
    ${(v.d.owed || 0) > 0 ? `<div class="ap-owed"><b>Upkeep owed: ${v.d.owed} Serum</b> <small>${fee} a cycle for each hired crewmate; unpaid crew leave.</small> <span class="ap-add">${payerSelect(v, 'upwho')}<button type="button" class="btn small" data-payupkeep>Pay</button></span></div>` : ''}
    ${pursePanel(v)}
    <h3>Connections <button type="button" class="btn small" data-npc>Roll an NPC</button></h3>${npcHtml}${(v.d.links || []).map((l, i) => `<div class="ap-link"><input data-lk="${i}.name" value="${esc(l.name)}" aria-label="Name" ${runs ? '' : 'disabled'}><input data-lk="${i}.loc" value="${esc(l.loc)}" placeholder="Where (tile)" ${runs ? '' : 'disabled'}><textarea data-lk="${i}.data" rows="2" placeholder="Data: what you know about them" aria-label="Data" ${runs ? '' : 'disabled'}>${esc(l.data)}</textarea>${affBoxes(`l.${i}`, l.aff || 0, l.name)}${(l.aff || 0) >= 3 && runs ? `<button type="button" class="btn small" data-joincrew="${esc(l.name)}">Join the crew</button>` : ''}</div>`).join('') || (crewAdds(v, 'link').some(x => !(v.d.adopt || []).includes(x.id)) ? '' : '<p class="hint">Nobody yet. At 3 Affinity a connection can join the crew.</p>')}
    ${crewAdds(v, 'link').filter(x => !(v.d.adopt || []).includes(x.id)).map(x => { const own = book.mine(x); return `<div class="ap-link crewadd"><input data-nl="${x.id}" data-f="name" value="${esc(x.d.name)}" aria-label="Name" ${own ? '' : 'disabled'}><input data-nl="${x.id}" data-f="loc" value="${esc(x.d.loc || '')}" placeholder="Where (tile)" ${own ? '' : 'disabled'}><textarea data-nl="${x.id}" data-f="data" rows="2" placeholder="Data" aria-label="Data" ${own ? '' : 'disabled'}>${esc(x.d.data || '')}</textarea>${affBoxes(`n.${x.id}`, Number(x.d.aff) || 0, x.d.name)}<small>added by ${esc(nameOf(x.owner))}</small>${runs ? `<button type="button" class="btn small" data-adopt="${x.id}">Keep</button>` : ''}${own ? `<button type="button" class="btn small" data-dropnote="${x.id}" aria-label="Remove">×</button>` : ''}</div>`; }).join('')}
    <p class="ap-add"><input data-ltext placeholder="A new connection" aria-label="New connection"><button type="button" class="btn small" data-addl>Add</button></p></div>`;
}
/** This person's own Spacefarers who aren't aboard: a button each to bring them aboard (the same as picking the voyage on the sheet). */
function boardBox(v, crew) {
  if (v.d.over) return ''; const ids = idsOf(v), here = new Set(crew.map(c => c.id)), list = (CR.list ? CR.list() : []).filter(c => c.owner === me() && (c.state || 'alive') === 'alive' && !here.has(c.id) && !ids.includes(c.voyage));
  if (!list.length || crew.length + (v.d.ship?.crew || []).length >= 4) return '';
  return `<p class="ap-add ap-board"><span class="hint">Yours, not aboard:</span>${list.map(c => { const on = c.voyage && book.get(latest(c.voyage)); return `<button type="button" class="btn small" data-board="${esc(c.id)}">Bring ${esc(c.name || 'your Spacefarer')} aboard${on ? ` <small>(leaves ${esc(on.d.name || 'another voyage')})</small>` : ''}</button>`; }).join('')}</p>`;
}
/** Words with the books' links ([[g:id|label]]) as plain names, for showing (the stored words stay as they are, so quests still match). */
const plainLinks = s => String(s || '').replace(/\[\[[a-z]:([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m, id, l) => l || nameOfThing(id));
/** Was a placed hex marked by a person (not put there by a story, an expansion or a roll)? */
const byHand = e => !!e && (!!e.hand || !(e.story || e.genesis || e.atlantis || e.base || e.faction || e.site));
/** A skill paid "for each enemy ship defeated this cycle" (the Mechanic's), and how many the crew beat this cycle (from the space battles logged). */
const SHIP_PER = /for each enemy ship (?:defeated|destroyed|beaten)/i;
export const shipsBeaten = v => (v.d.log || []).filter(l => (l.c ?? -1) === (v.d.cycle || 0) && /^A space battle ended/.test(String(l.text || ''))).reduce((n, l) => n + (String(l.text).match(/\(beaten\)/g) || []).length, 0);
/** The crew purse as a payer at the Hangar (whoever runs the voyage: a game master with no sheet aboard pays from it). */
const pursePayer = v => ({ id: 'purse', name: 'The crew purse', exp: 0, serum: Number(v.d.purse?.serum) || 0, scraps: Number(v.d.purse?.scraps) || 0 });
/** A rolled row that changes the next Exploration Roll (its words name the table the next unexplored hex is rolled on "instead of" the
 *  usual roll): { t: that table, why: the row's name } or null. */
export function nextTableOf(steps) {
  for (const st of [...(steps || [])].reverse()) { const row = get('tables', st.table)?.rows?.[st.at], m = /next\s+unexplored\s+(?:hex|tile)[^.]*?\[\[t:([a-z0-9-]+)(?:\|[^\]]*)?\]\][^.]*?\binstead\b/i.exec(String(row?.text || ''));
    if (m && get('tables', m[1])) return { t: m[1], why: String(row.name || 'An earlier roll').replace(/\*\*/g, '').slice(0, 60) }; }
  return null;
}
/** A long panel that folds shut on a phone: its heading becomes the summary. Open on a computer. */
const fold = (html, open = false) => { const m = /^\s*<div class="ap-panel([^"]*)"><h2>([\s\S]*?)<\/h2>/.exec(html); if (!m || !html.trimEnd().endsWith('</div>')) return html;
  return `<details class="ap-panel ap-fold${m[1]}" ${open || innerWidth >= 820 ? 'open' : ''}><summary><h2>${m[2]}</h2></summary>${html.trimEnd().slice(m[0].length, -6)}</details>`; };
/** The enemy lists a hex's rolled rows fight (each choice, each enemy, all of them). */
export function hexFightSets(v, k) {
  const sv = secret(v)?.d.hexes?.[k], e = v.d.hexes?.[k]?.steps ? v.d.hexes[k] : sv?.steps ? sv : v.d.hexes?.[k], rows = (e?.steps || []).map(x => get('tables', x.table)?.rows?.[x.at]).filter(Boolean);
  const fights = [...new Set(rows.flatMap(r => r.fight || []))];
  return [...(F.fightChoices ? rows.flatMap(r => F.fightChoices(r) || []).map(c => c.refs || []) : []), ...fights.map(f => [f]), ...(fights.length > 1 ? [fights] : [])].filter(r => r.length);
}
/** Is a list of enemies (a planned fight) the same fight as hex k's own? */
export const isHexFight = (v, k, refs) => { const want = JSON.stringify([...(refs || [])].filter(r => typeof r === 'string').sort()); return !!(refs || []).length && hexFightSets(v, k).some(r => JSON.stringify([...r].filter(x => typeof x === 'string').sort()) === want); };
/** The game master's prep: fights planned ahead, a look at the crew's view. (Hexes can be rolled ahead from each hex's panel.) */
function gmPrep(v, sec) {
  const plans = sec?.d.fights || [], opts = [...AP.enemies.map(e => [e.id, e.name, 'Enemy']), ...AP.ships.map(e => [e.id, e.name, 'Ship'])];
  return `<details class="ap-prep"><summary>Prep: fights planned ahead (${plans.length})</summary>${plans.length ? `<ul>${plans.map(f => `<li><b>${esc(f.name)}</b> <small>${esc(f.refs.map(nameOfThing).join(', '))}</small> ${f.used ? ` <small class="hint">used${f.usedAt !== undefined ? ` in cycle ${f.usedAt}` : ''}</small>` : ''}<button type="button" class="btn small ${f.used ? '' : 'primary'}" data-planstart="${f.id}" ${v.d.fight?.on && !v.d.fight.sim ? 'disabled title="A fight is on"' : ''}>${f.used ? 'Start it again' : 'Start it here'}</button><button type="button" class="btn tiny" data-plandrop="${f.id}" aria-label="Forget this fight">×</button></li>`).join('')}</ul>` : ''}
    <p class="ap-add"><input data-planname maxlength="80" placeholder="Name it (“Ambush at the moon”)" aria-label="Name of the fight"><select data-planpick multiple size="5" aria-label="Enemies and ships">${opts.map(([id, n, k]) => `<option value="${id}">${esc(n)} (${k})</option>`).join('')}</select><button type="button" class="btn small" data-planfight>Save the fight</button></p></details>
    <p><button type="button" class="btn small" data-preview="1">See what the crew sees</button></p>`;
}
/** The voyage journal: a tab for each person aboard (what they wrote), the Ship's log (what happened, written by the site) and Everything. */
function journal(v, notes, edit = null, tab = '') {
  const runs = mine(v), lines = [...(v.d.log || []).map(l => ({ ...l, by: l.w ?? v.owner, auto: l.w === undefined, ref: runs ? `log:${l.at}` : '' })), ...notes.map(n => ({ c: n.d.c, text: n.d.text, by: n.owner, col: n.d.col, auto: !!n.d.sys, at: n.d.at || n.changed, ref: book.mine(n) ? `note:${n.id}` : '' }))].sort((a, b) => (a.at || 0) - (b.at || 0));
  const aboard = [...new Set([v.owner, ...book.all('a').filter(x => x.d.g === G && x.d.t === 'pc' && idsOf(v).includes(x.d.v)).map(x => x.owner), ...lines.filter(l => !l.auto).map(l => l.by)].filter(x => x !== undefined && x !== null))];
  const who = id => (id === v.owner && v.d.mode === 'gm' ? (id === me() ? 'Your journal (game master)' : 'Game master') : id === me() ? 'Your journal' : nameOf(id));
  const tabs = [['all', 'Everything'], ['log', 'Ship’s log'], ...[me(), ...aboard.filter(x => x !== me())].filter((x, i, a) => aboard.includes(x) && a.indexOf(x) === i).map(id => [String(id), who(id)])];
  const on = tabs.some(([k]) => k === tab) ? tab : aboard.includes(me()) ? String(me()) : 'all';
  const shown = on === 'all' ? lines : on === 'log' ? lines.filter(l => l.auto) : lines.filter(l => !l.auto && String(l.by) === on), mineTab = on === 'all' || on === String(me());
  const editing = edit && lines.find(l => l.ref === edit);
  // each person writes in their Oracle chat colour: the one on their lines, else their latest question, else the one the chat would give them
  const asked = {}; for (const x of book.all('a').filter(x => x.d.g === G && x.d.t === 'ask' && x.d.v === v.id).sort((a, b) => (a.d.at || 0) - (b.d.at || 0))) asked[x.d.by ?? x.owner] = x.d.color;
  const colOf = l => (l.auto ? '' : safeColor(l.by === me() ? dockColor() : l.col || asked[l.by], CHAT[Math.abs(Number(l.by) || 0) % CHAT.length][0]));
  const stamp = at => { if (!at) return ''; const t2 = new Date(at); return `<time datetime="${t2.toISOString()}">${esc(t2.toLocaleDateString([], { month: 'short', day: 'numeric' }))}, ${esc(t2.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}</time>`; };
  const line = l => `<li class="${l.auto ? 'auto' : 'said'}" ${l.auto ? '' : `style="--who:${colOf(l)}"`}><small>${stamp(l.at)} · Cycle ${l.c || 0}${!l.auto && on !== String(l.by) ? ` · <b class="ap-who">${esc(l.by === me() ? 'You' : who(l.by).replace(/^Your journal.*/, 'You'))}</b>` : ''}</small> ${esc(l.text)}${l.ref && (!l.auto || runs) ? ` <span class="ap-lineedit"><button type="button" class="btn tiny" data-jedit="${esc(l.ref)}" aria-label="Change this line">Edit</button><button type="button" class="btn tiny" data-jdel="${esc(l.ref)}" aria-label="Delete this line">×</button></span>` : ''}</li>`;
  const tabCol = k => (k === 'all' || k === 'log' ? '' : colOf({ by: Number(k), col: '' }));
  return `<div class="ap-panel ap-journal"><h2>Journal</h2><nav class="ap-jtabs" role="tablist" aria-label="Whose journal">${tabs.map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === on}" class="${k === on ? 'on' : ''} ${tabCol(k) ? 'who' : ''}" ${tabCol(k) ? `style="--who:${tabCol(k)}"` : ''} data-jtab="${esc(k)}">${esc(n)}</button>`).join('')}</nav>
    ${shown.length ? `${on === 'all' ? '<p class="hint">The whole voyage from the beginning: everyone’s journals and the ship’s log, in the order it happened.</p>' : ''}<ol class="${on === 'all' ? 'all' : ''}">${(on === 'all' ? shown : shown.slice(-120)).map(line).join('')}</ol>` : `<p class="hint">${on === 'log' ? 'Nothing has happened yet: moves, rolls, fights and purchases show here.' : on === String(me()) ? 'Nothing written yet. Write what your Spacefarer saw and did: 2 or 3 sentences a cycle is plenty.' : on === 'all' ? 'Nothing yet.' : `${esc(nameOf(Number(on)))} hasn’t written anything yet.`}</p>`}
    ${mineTab ? `<p class="ap-add"><textarea data-notetext rows="2" placeholder="Write 2 or 3 sentences about this cycle" aria-label="Journal entry">${editing ? esc(editing.text) : ''}</textarea>${editing ? `<button type="button" class="btn small primary" data-jsave="${esc(edit)}">Save the change</button><button type="button" class="btn small" data-jcancel>Cancel</button>` : '<button type="button" class="btn small" data-note>Add to your journal</button>'}</p>` : `<p class="hint">This is ${esc(nameOf(Number(on)))}’s journal. Write in yours: <button type="button" class="linklike" data-jtab="${me()}">Your journal</button></p>`}</div>`;
}
function questPanel(v, runs) {
  const theirs = crewAdds(v, 'quest').filter(x => !(v.d.adopt || []).includes(x.id));
  return `<div class="ap-panel"><h2>Quest log</h2>${sideBox(v, runs)}${runs ? '' : `<p class="hint">Tick one off when it’s done: it goes to ${esc(nameOf(v.owner))}’s page, which keeps the quest log.</p>`}<ul class="ap-quests">${(v.d.quests || []).map((q, i) => (runs ? `<li class="ap-qedit"><input type="checkbox" data-q="${i}" ${q.done ? 'checked' : ''} aria-label="Done"><input data-qtextedit="${i}" value="${esc(plainLinks(q.text))}" maxlength="300" aria-label="Quest"><button type="button" class="btn tiny" data-qdel="${i}" aria-label="Delete this quest">×</button></li>` : `<li><label class="tick"><input type="checkbox" data-qcrew="${i}" ${q.done ? 'checked' : ''} ${v.d.over ? 'disabled' : ''}> ${esc(plainLinks(q.text))}</label></li>`)).join('')}${theirs.map(x => `<li class="crewadd"><label class="tick"><input type="checkbox" ${book.mine(x) ? `data-nq="${x.id}"` : runs ? `data-nqrun="${x.id}"` : 'disabled'} ${x.d.done ? 'checked' : ''}> ${esc(x.d.text)}</label> <small>${esc(nameOf(x.owner))}</small>${runs ? ` <button type="button" class="btn small" data-adopt="${x.id}">Keep</button>` : ''}${book.mine(x) ? ` <button type="button" class="btn small" data-dropnote="${x.id}" aria-label="Remove">×</button>` : ''}</li>`).join('')}${(v.d.quests || []).length + theirs.length ? '' : '<li class="hint">No quests yet.</li>'}</ul>
    <p class="ap-add"><input data-qtext placeholder="A mission, sidequest or lead" aria-label="New quest"><button type="button" class="btn small" data-addq>Add</button></p>
    <p class="ap-oraclecall"><button type="button" class="btn primary" data-oracle="ask">Ask the Oracle</button> <button type="button" class="btn small" data-oracle="dice">Roll dice</button> <span class="hint">Or use the bar at the bottom of any page.</span></p></div>`;
}
