// Starships: building one, the Shipyard page, and the Hangar of a Settlement (buying and selling modules and ships).
// A ship has 6 module slots: 1 Control, 1 Engines, 4 open (Weapons or Systems). A new ship is three Tier 1 modules and one
// Tier 2, or one of the ready-made designs a pack marks with start: true. Modules cost EXP and Scraps, ships Serum and EXP,
// paid from a Spacefarer's sheet; a module sells for its `sell` price.
import { esc } from '../../js/shared/text.js';
import { AP, get, md, cost, pageTag, brief } from './data.js';
import { art, img } from './art.js';

export const SLOTS = ['control', 'engines', 'open', 'open', 'open', 'open'];
const SLOT_NAME = { control: 'Control', engines: 'Engines', open: 'Weapons / Systems', weapons: 'Weapons', systems: 'Systems' };
export const modules = () => AP.gear.filter(g => g.kind === 'module');
export const fitsSlot = (g, slot) => !!g && (slot === 'open' ? ['weapons', 'systems'].includes(g.slot) : g.slot === slot);
/** Action Dice a turn, from the Engines module ("3 Action Dice per turn"). */
export const actionDice = ids => Number(/(\d+)\s+Action Dice per turn/i.exec(get('gear', ids?.[1])?.text || '')?.[1]) || 0;
/** The ready-made designs a new crew may take. */
export const starters = () => AP.ships.filter(s => s.start);
/** A ship's modules put into the six slots: its Control, its Engines, then the rest. */
export function slotted(ids) {
  const out = ['', '', '', '', '', '']; let o = 2;
  for (const id of ids || []) { const g = get('gear', id); if (!g) continue; if (g.slot === 'control' && !out[0]) out[0] = id; else if (g.slot === 'engines' && !out[1]) out[1] = id; else if (o < 6) out[o++] = id; }
  return out;
}
/** What's wrong with a new ship's four modules, or '' (three Tier 1 and one Tier 2, with a Control and an Engines). */
export function startProblem(ids) {
  const g = ids.map(id => get('gear', id)).filter(Boolean), t = n => g.filter(x => Number(x.tier) === n).length;
  if (g.length < 4) return 'Pick all four modules.';
  if (!g.some(x => x.slot === 'control') || !g.some(x => x.slot === 'engines')) return 'A ship needs a Control and an Engines module.';
  if (t(1) !== 3 || t(2) !== 1) return `A new ship is three Tier 1 modules and one Tier 2: this is ${t(1)} Tier 1 and ${t(2)} Tier 2${g.length - t(1) - t(2) ? ` and ${g.length - t(1) - t(2)} of another tier or none` : ''}.`;
  return '';
}
/** "T2", or nothing for a module the book gives no tier (salvage and fan modules). */
export const tierTag = g => (Number(g?.tier) > 0 ? `T${g.tier}` : '');
const opt = (list, at) => `<option value="">–</option>${list.map(g => `<option value="${g.id}" ${g.id === at ? 'selected' : ''}>${esc(g.name)}${tierTag(g) ? ` (${tierTag(g)})` : ''}${g.cost ? '' : g.slot ? ' (salvage)' : ''}</option>`).join('')}`;
const req = g => (g.req ? `<span class="ap-req">${esc(String(g.req).replace(/^Action Die\s*/i, ''))}</span>` : '');
/** A module as a card. bay: its slot's number (0–5) when it's drawn as a bay of the hangar (layout with bay: true). */
export const moduleLine = (g, slot, bay = null) => { const b = bay === null ? '' : ` bay-s${bay}" data-bay="${bay + 1}`;
  return g ? `<div class="ap-module${b}" data-holo-g="${esc(g.id)}">${img(art('module', g.id), 'ap-modpic', '')}<small>${SLOT_NAME[slot || g.slot]}</small><b><a href="#/ap/gear/${g.id}">${esc(g.name)}</a></b> ${tierTag(g) ? `<span class="ap-tier">${tierTag(g)}</span> ` : ''}${req(g)}<span>${esc(g.text)}</span></div>` : `<div class="ap-module empty${b}"><small>${SLOT_NAME[slot]}</small><span>empty</span></div>`; };

/** The ship in the middle of a hangar bay (computers only: ap-vibe.css; hidden on phones): our own outline, a light on each slot that holds a module.
 *  Slot 1 (Control) by the cockpit, 2 (Engines) at the tail, 3 to 6 on the wings. */
export const shipArt = ids => { const on = i => (ids?.[i] ? ' on' : ''), hp = [[100, 118], [100, 228], [66, 160], [134, 160], [38, 184], [162, 184]];
  return `<div class="ap-bayship" aria-hidden="true"><svg viewBox="0 0 200 300" focusable="false"><g class="flames"><path d="M85 262h10l-5 30z"/><path d="M105 262h10l-5 30z"/></g>
    <path class="hull" d="M100 8l14 36 6 52 12 32 44 32 8 34-48-2-6 40-12 26H82l-12-26-6-40-48 2 8-34 44-32 12-32 6-52z"/>
    <path class="seam" d="M100 44v210M80 128h40M64 192h72M30 176l38-14M170 176l-38-14"/><rect class="nozzle" x="84" y="254" width="12" height="9" rx="2"/><rect class="nozzle" x="104" y="254" width="12" height="9" rx="2"/>
    <ellipse class="cockpit" cx="100" cy="80" rx="9" ry="20"/>${hp.map(([x, y], i) => `<circle class="hp${on(i)}" cx="${x}" cy="${y}" r="5"/>`).join('')}</svg></div>`; };
/** The ship's modules as cards, with its Action Dice. bay: drawn as a hangar bay, the ship in the middle and each slot a bay round it (on a phone: the usual cards). */
export function layout(ids, { bay = false } = {}) {
  const ad = actionDice(ids);
  return `${bay ? '<div class="ap-baywrap">' : ''}<div class="ap-layout${bay ? ' ap-bay' : ''}">${bay ? shipArt(ids) : ''}${SLOTS.map((s, i) => moduleLine(get('gear', ids[i]), s, bay ? i : null)).join('')}</div>${bay ? '</div>' : ''}<p class="ap-facts"><span><b>${ad || '–'}</b> Action Dice a turn</span><span><b>${ids.filter(Boolean).length}</b> of 6 slots used</span></p>`;
}

/** What a new ship of your own still needs, or that it's ready. */
export const buildSay = own => startProblem(own || []) || 'Ready: press Build it.';
/** The ship being built, as it would stand in the hangar: the picked design, or the four modules picked so far (slots 5 and 6 stay free
 *  for later), with what the rule still asks for (a Control, an Engines, three Tier 1 and one Tier 2). pick: { own, starter, last } */
export function buildPreview(pick = {}) {
  const st = pick.last !== 'own' ? get('ships', pick.starter) : null;
  if (st) return `<p class="ap-buildsay"><b>${esc(st.name)}</b>, the ready-made design: press Take this design to keep it.</p>${layout(slotted(st.modules), { bay: true })}`;
  const own = [0, 1, 2, 3].map(i => pick.own?.[i] || ''), g = own.map(id => get('gear', id)), t = n => g.filter(x => x && Number(x.tier) === n).length;
  const chip = (ok, text) => `<span class="ap-chip${ok ? ' ok' : ''}">${ok ? '✓' : '○'} ${esc(text)}</span>`;
  return `<p class="ap-buildchips">${chip(g[0]?.slot === 'control', 'Control')}${chip(g[1]?.slot === 'engines', 'Engines')}${chip(t(1) === 3, `Tier 1: ${t(1)} of 3`)}${chip(t(2) === 1, `Tier 2: ${t(2)} of 1`)}</p>${layout([...own, '', ''], { bay: true })}`;
}
/** Building a new ship: a ready-made design, or four modules of your own. pick: { own, starter, last } (what was picked, kept across redraws). */
export function buildHtml(pick = {}) {
  const t12 = s => modules().filter(g => fitsSlot(g, s) && [1, 2].includes(Number(g.tier)));
  const optT = (list, at) => `<option value="">–</option>${list.map(g => `<option value="${g.id}" ${g.id === at ? 'selected' : ''} title="${esc(brief(g.text, 200))}">${esc(g.name)}${tierTag(g) ? ` (${tierTag(g)})` : ''}</option>`).join('')}`;
  return `<div class="ap-build"><h3>Build your starship</h3><p class="hint">Hull 20 and Fuel 20. Take a ready-made design, or pick three Tier 1 modules and one Tier 2. Nothing is paid: the first ship comes with the voyage.</p>
    ${starters().length ? `<div class="ap-pick">${starters().map(s => `<label><input type="radio" name="apstarter" value="${s.id}" ${pick.starter === s.id ? 'checked' : ''}><b>${esc(s.name)}</b><small>${s.modules.map(m => esc(get('gear', m)?.name || m)).join(', ')}</small></label>`).join('')}</div>
      <p><button type="button" class="btn small primary" data-sytake>Take this design</button></p>` : ''}
    <h3>…or your own</h3><div class="ap-slots">${['control', 'engines', 'open', 'open'].map((s, i) => `<label><small>Slot ${i + 1}: ${SLOT_NAME[s]}</small><select data-syown="${i}">${optT(t12(s), pick.own?.[i])}</select><span class="ap-gtext" data-sytip="${i}">${esc(buildTip(pick.own?.[i]))}</span></label>`).join('')}</div>
    <div class="ap-buildview" data-sypreview>${buildPreview(pick)}</div>
    <p class="ap-rollbar"><button type="button" class="btn small primary" data-sybuild>Build it</button><span class="hint" data-syprob role="status">${esc(buildSay(pick.own))}</span></p></div>`;
}
/** A module's one-line tip in the builder (its tier and what it does). */
export const buildTip = id => { const g = get('gear', id); return g ? [tierTag(g), brief(g.text, 70)].filter(Boolean).join(': ') : ''; };
/** Where a bought module can go: a free slot, a slot it fits (with what's in it now) or the Cargo Hold. Without a module: every slot. */
export const intoOpts = (g, ids = []) => `<option value="">into a free slot</option>${SLOTS.map((s, i) => { const now = get('gear', ids[i]); return !g || fitsSlot(g, s) ? `<option value="${i}">slot ${i + 1}, ${SLOT_NAME[s]}${now ? `: replaces ${esc(now.name)}` : ' (empty)'}</option>` : ''; }).join('')}<option value="cargo">into the Cargo Hold</option>`;
/** The module picked at the Hangar, in a line: its slot, tier, price, what it does, and whether the one paying can. */
export function buyInfo(g, c) {
  if (!g) return ''; const why = c && g.cost ? pay(c, g.cost).why : '';
  return `${[SLOT_NAME[g.slot] || 'Upgrade', tierTag(g)].filter(Boolean).join(', ')} · ${cost(g.cost) || 'not sold here'} · ${brief(g.text, 140)}${c ? ` ${why || `${c.name || 'They'} can pay.`}` : ''}`;
}

/** The Hangar of a Settlement: buy a module (EXP and Scraps), sell one, move one to the Cargo Hold, or buy a whole ship (Serum and EXP). */
export function hangarHtml(ids, cargo, payers) {
  const who = payers.length ? `<select data-sypayer aria-label="Who pays">${payers.map(c => `<option value="${c.id}">${esc(c.name || 'A Spacefarer')} (${c.exp} EXP, ${c.scraps} Scraps, ${c.serum} Serum)</option>`).join('')}</select>` : '<span class="hint">No Spacefarer aboard whose sheet you can change.</span>';
  const inCargo = cargo.map((c, i) => [c, i]).filter(([c]) => get('gear', c.id)?.kind === 'module'), sold = modules().filter(g => g.cost && cost(g.cost));
  const buyOpt = `<option value="">–</option>${sold.map(g => `<option value="${g.id}">${esc(g.name)} (${[tierTag(g), SLOT_NAME[g.slot], cost(g.cost)].filter(Boolean).join(' · ')})</option>`).join('')}`;
  return `<details class="ap-hangar"><summary>At a Settlement’s Hangar</summary>
    <p class="hint">Hull is fully repaired on arriving. Modules are paid in EXP and Scraps and sell for half their Scraps; whole ships cost Serum and EXP. Who pays: ${who}</p>
    <h4>Buy a module</h4><p class="ap-add"><select data-sybuy aria-label="Module">${buyOpt}</select><select data-syinto aria-label="Into">${intoOpts(null, ids)}</select><button type="button" class="btn small" data-sybuyit>Buy</button></p><p class="hint ap-buyinfo" data-sybuyinfo aria-live="polite"></p>
    <h4>The modules aboard</h4><ul class="ap-inv">${ids.map((id, i) => [get('gear', id), i]).filter(([g]) => g).map(([g, i]) => `<li data-holo-g="${esc(g.id)}"><span>${esc(g.name)} <small>slot ${i + 1}</small></span><span><button type="button" class="btn small" data-sysell="${i}">Sell${g.sell ? ` (${cost(g.sell)})` : ''}</button>${i > 1 ? ` <button type="button" class="btn small" data-systow="${i}">To the Cargo Hold</button>` : ''}</span></li>`).join('')}
      ${inCargo.map(([c, i]) => `<li><span>${esc(c.name)} <small>in the Cargo Hold</small></span><button type="button" class="btn small" data-syfit="${i}">Install</button></li>`).join('')}</ul>
    ${canHyperlight({ cargo }) ? `<h4>${esc(hyperName())}</h4><p class="ap-add"><button type="button" class="btn small" data-cm-hyper>Upgrade the ${esc(get('gear', warpId())?.name || '')} (${hyperPrice()} Scraps)</button></p>` : ''}
    <h4>Buy a ship</h4><p class="ap-add"><select data-syship aria-label="Ship"><option value="">–</option>${AP.ships.filter(s => s.price).map(s => `<option value="${s.id}">${esc(s.name)} (class ${esc(s.cls || '?')}, ${cost(s.price)})</option>`).join('')}</select><button type="button" class="btn small" data-sybuyship>Buy it</button></p>
    <p class="hint">A new ship comes with its own modules; the old ones are left at the Hangar.</p></details>`;
}

/** Pays a cost from a sheet: the new sheet, or why it can't. */
export function pay(c, price) {
  const c2 = { ...c }; for (const [k, n] of Object.entries(price || {})) { if (!n) continue; if ((c2[k] ?? 0) < n) return { why: `${c.name || 'That Spacefarer'} has ${c2[k] ?? 0} ${k === 'exp' ? 'EXP' : k[0].toUpperCase() + k.slice(1)}, and it costs ${n}.` }; c2[k] -= n; }
  return { c: c2 };
}

/** Campaign Mode's jump drive: a Warp Drive kept in the Cargo Hold, upgraded at a Settlement's Hangar for the Scraps its rule names
 *  (hyperlight-jumps). The upgraded one stays the same item in the hold, marked up: 'hyperlight' and named as the rule names it. */
const hyperRule = () => get('rules', 'hyperlight-jumps');
export const hyperPrice = () => Number(/(\d+)\s*Scraps/i.exec(hyperRule()?.text || '')?.[1]) || 0;
export const hyperName = () => /upgrade it to an?\s+\*\*([^*]+)\*\*/i.exec(hyperRule()?.text || '')?.[1]?.trim() || '';
const warpId = () => { const n = /find an?\s+\*\*([^*]+)\*\*/i.exec(hyperRule()?.text || '')?.[1]?.trim(); return (n && AP.gear.find(g => g.name === n)?.id) || (get('gear', 'warp-drive') ? 'warp-drive' : ''); };
/** Is the upgraded drive aboard? */
export const hasHyperlight = ship => (ship?.cargo || []).some(x => x?.up === 'hyperlight' || (x?.id && get('gear', x.id)?.hyperlight));
/** Is there a Warp Drive to upgrade (and a rule saying how)? */
export const canHyperlight = ship => !hasHyperlight(ship) && hyperPrice() > 0 && (ship?.cargo || []).some(x => x?.id && x.id === warpId() && !x.up);

// ------------------------------------------------------------------ the Shipyard page: every module and ready-made ship, and a planner
const PLAN = 'ap.shipplan';
export function shipyardView(site) {
  site.setTitle('Shipyard'); site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild; let plan; try { plan = JSON.parse(localStorage.getItem(PLAN)) || []; } catch { plan = []; } plan = SLOTS.map((s, i) => plan[i] || '');
  const total = () => plan.map(id => get('gear', id)?.cost).filter(Boolean).reduce((a, c) => { for (const [k, n] of Object.entries(c)) a[k] = (a[k] || 0) + (Number(n) || 0); return a; }, {});
  const draw = () => {
    root.innerHTML = `<section class="page ap ap-yard"><h1>Shipyard</h1><p class="lede">Every starship module and ready-made ship. A ship has 1 Control, 1 Engines and 4 Weapons or Systems modules; the Engines set its Action Dice in space battles. Build a voyage’s ship on its voyage page.</p>
      <div class="ap-panel ap-plan"><h2>Plan a ship <small>kept in this browser only</small></h2><div class="ap-slots">${SLOTS.map((s, i) => `<label><small>Slot ${i + 1}: ${SLOT_NAME[s]}</small><select data-plan="${i}">${opt(modules().filter(g => fitsSlot(g, s)), plan[i])}</select></label>`).join('')}</div>
        ${layout(plan, { bay: true })}<p>Bought new at a Hangar: <span class="ap-cost">${cost(total()) || '–'}</span>. ${startProblem(plan.slice(0, 4).filter(Boolean).length === 4 && plan.slice(4).every(x => !x) ? plan.slice(0, 4) : []) ? '' : '<b>This would do as a new crew’s first ship.</b>'}</p></div>
      ${['control', 'engines', 'weapons', 'systems'].map(s => `<h2 class="ap-group">${SLOT_NAME[s]}</h2><div class="ap-layout">${modules().filter(g => g.slot === s).sort((a, b) => (Number(a.tier) || 9) - (Number(b.tier) || 9)).map(g => `${moduleLine(g).replace('</div>', ` <span class="ap-cost">${cost(g.cost) || (g.where ? esc(g.where) : '')}</span>${pageTag(g)}</div>`)}`).join('')}</div>`).join('')}
      ${modules().some(g => !g.slot) ? `<h2 class="ap-group">Upgrades <small>attached to a module</small></h2><div class="ap-layout">${modules().filter(g => !g.slot).map(g => `<div class="ap-module">${img(art('module', g.id), 'ap-modpic', '')}<small>Upgrade</small><b><a href="#/ap/gear/${g.id}">${esc(g.name)}</a></b> <span>${esc(g.text)}</span> <span class="ap-cost">${esc(cost(g.cost) || g.where || '')}</span>${pageTag(g)}</div>`).join('')}</div>` : ''}
      <h2 class="ap-group">Ready-made ships</h2><div class="ap-cols">${AP.ships.filter(s => s.modules?.length).map(s => `<div class="ap-panel"><h2><a href="#/ap/s/${s.id}">${esc(s.name)}</a> <small>class ${esc(s.cls || '?')}${s.start ? ' · a starting design' : ''}</small></h2><p><span class="ap-cost">${cost(s.price) || '–'}</span> ${pageTag(s)}</p>${layout(slotted(s.modules))}<p><button type="button" class="btn small" data-plancopy="${s.id}">Plan from this one</button></p></div>`).join('')}</div></section>`;
  };
  draw();
  root.addEventListener('change', e => { const i = e.target.dataset.plan; if (i === undefined) return; plan[Number(i)] = e.target.value; localStorage.setItem(PLAN, JSON.stringify(plan)); draw(); });
  root.addEventListener('click', e => { const s = get('ships', e.target.closest('[data-plancopy]')?.dataset.plancopy); if (!s) return; plan = slotted(s.modules); localStorage.setItem(PLAN, JSON.stringify(plan)); draw(); window.scrollTo(0, 0); });
}

// ------------------------------------------------------------------ the Hangar of a Settlement, as a stall of the Market
const MAX = 20;
/** Serum for one Fuel at a Hangar (the pack's refuel service), and whether the Hangar repairs the Hull for free. */
export const fuelPrice = () => Number(get('services', 'hangar-refuel')?.cost?.serum) || Number(AP.services.find(s => /refuel/i.test(s.name))?.cost?.serum) || 0;
export const freeRepair = () => AP.services.some(s => /hull/i.test(`${s.name} ${s.text}`) && /fully restored/i.test(s.text || ''));
const word = k => (k === 'exp' ? 'EXP' : k[0].toUpperCase() + k.slice(1));
const take = (c, price) => { if (!c) return { c: null }; const r = pay(c, price); return r.why ? r : { c: r.c }; };
/** One thing done at the Hangar, as a pure change: ship (the voyage's) and c (the sheet that pays or is paid; null when it was
 *  paid already, as when a crew member's act reaches the runner). op: { k: 'refuel', n } | { k: 'repair' } | { k: 'buy', id, into }
 *  ('' a free slot, 0–5 a slot, 'cargo') | { k: 'sell', i } | { k: 'stow', i } | { k: 'fit', i } | { k: 'ship', id }.
 *  Returns { ship, c, text } or { why }. */
export function hangarOp(ship0, op, c0 = null) {
  const ship = { hull: MAX, fuel: MAX, shields: 0, cargo: [], ...ship0, modules: [...(ship0?.modules || ['', '', '', '', '', ''])] }; ship.cargo = [...(ship.cargo || [])];
  const by = c0?.name || 'a Spacefarer';
  if (op?.k === 'refuel') {
    const n = Math.max(0, Math.min(MAX - (ship.fuel || 0), Math.floor(Number(op.n) || 0))); if (!n) return { why: 'The tank is full.' };
    const r = take(c0, { serum: n * fuelPrice() }); if (r.why) return r; ship.fuel = (ship.fuel || 0) + n;
    return { ship, c: r.c, text: `Refuelled ${n} Fuel at the Hangar${fuelPrice() ? ` (${n * fuelPrice()} Serum${c0 ? `, paid by ${by}` : ''})` : ''}: Fuel ${ship.fuel}/${MAX}.` };
  }
  if (op?.k === 'hyperlight') {
    const i = ship.cargo.findIndex(x => x?.id && x.id === warpId() && !x.up), g = get('gear', ship.cargo[i]?.id);
    if (hasHyperlight(ship)) return { why: `The ship already has its ${hyperName() || 'upgraded drive'}.` };
    if (i < 0 || !g) return { why: `There’s no ${get('gear', warpId())?.name || 'drive'} in the Cargo Hold to upgrade.` }; if (!hyperPrice()) return { why: 'The upgrade’s rule isn’t in your books.' };
    const r = take(c0, { scraps: hyperPrice() }); if (r.why) return r;
    ship.cargo[i] = { ...ship.cargo[i], up: 'hyperlight', name: hyperName() || `${g.name} (upgraded)` };
    return { ship, c: r.c, text: `The Hangar upgraded the ${g.name} to a ${hyperName() || 'jump drive'} (${hyperPrice()} Scraps${c0 ? `, paid by ${by}` : ''}).` };
  }
  if (op?.k === 'repair') { if ((ship.hull || 0) >= MAX) return { why: 'The Hull is already at 20.' }; ship.hull = MAX; return { ship, c: c0, text: 'The Hangar repaired the Hull to 20.' }; }
  if (op?.k === 'buy') {
    const g = get('gear', op.id); if (!g || g.kind !== 'module') return { why: 'Pick a module.' }; if (!g.cost || !cost(g.cost)) return { why: `${g.name} isn’t sold at Hangars${g.where ? `: ${g.where}` : ''}.` };
    const into = op.into ?? '', at = into === 'cargo' ? -1 : into === '' ? SLOTS.findIndex((s, i) => !ship.modules[i] && fitsSlot(g, s)) : Number(into);
    if (into === '' && at < 0) return { why: `There’s no free ${g.slot || ''} slot: pick a module to replace, or the Cargo Hold.` };
    if (at >= 0 && !fitsSlot(g, SLOTS[at])) return { why: `${g.name} doesn’t go in that slot.` };
    const old = at >= 0 ? get('gear', ship.modules[at]) : null; if ((at < 0 || old) && ship.cargo.length >= 6) return { why: 'The Cargo Hold is full.' };
    const r = take(c0, g.cost); if (r.why) return r;
    if (at < 0) ship.cargo.push({ id: g.id, name: g.name, n: 1 }); else { if (old) ship.cargo.push({ id: old.id, name: old.name, n: 1 }); ship.modules[at] = g.id; }
    return { ship, c: r.c, text: `Bought ${g.name} (${cost(g.cost)})${c0 ? `, paid by ${by}` : ''}${at < 0 ? ', into the Cargo Hold' : ''}${old ? `; ${old.name} went to the Cargo Hold` : ''}.` };
  }
  if (op?.k === 'sell') {
    const i = Number(op.i), g = get('gear', ship.modules[i]); if (!g) return { why: 'That slot is empty.' };
    const c = c0 && g.sell ? { ...c0 } : c0; if (c && g.sell) for (const [k, n] of Object.entries(g.sell)) c[k] = (Number(c[k]) || 0) + (Number(n) || 0);
    ship.modules[i] = ''; return { ship, c, text: `Sold ${g.name} to the Hangar${g.sell && cost(g.sell) ? ` for ${cost(g.sell)}${c0 ? `, to ${by}` : ''}` : ''}.` };
  }
  if (op?.k === 'stow') { const i = Number(op.i), g = get('gear', ship.modules[i]); if (!g) return { why: 'That slot is empty.' }; if (ship.cargo.length >= 6) return { why: 'The Cargo Hold is full.' }; ship.cargo.push({ id: g.id, name: g.name, n: 1 }); ship.modules[i] = ''; return { ship, c: c0, text: `${g.name} went to the Cargo Hold.` }; }
  if (op?.k === 'fit') {
    const i = Number(op.i), g = get('gear', ship.cargo[i]?.id); if (!g || g.kind !== 'module') return { why: 'That isn’t a module.' }; if (!g.slot) return { why: `${g.name} is attached to a module: write it on that module’s line.` };
    const at = SLOTS.findIndex((s, k) => !ship.modules[k] && fitsSlot(g, s)); if (at < 0) return { why: `There’s no free ${g.slot} slot: sell or stow a module first.` };
    ship.modules[at] = g.id; ship.cargo.splice(i, 1); return { ship, c: c0, text: `${g.name} was installed.` };
  }
  if (op?.k === 'ship') {
    const s = get('ships', op.id); if (!s?.price) return { why: 'Pick a ship.' }; const r = take(c0, s.price); if (r.why) return r;
    return { ship: { ...ship, modules: slotted(s.modules), hull: MAX, name: ship.name || s.name }, c: r.c, text: `Bought a ${s.name} (${cost(s.price)})${c0 ? `, paid by ${by}` : ''}. The old modules stay at the Hangar.` };
  }
  return { why: 'Nothing to do.' };
}
/** The Hangar stall: the ship's Hull and Fuel, refuelling, the free repair, the modules aboard, buying modules and ships.
 *  v: the voyage; c: the sheet that pays (null: nobody's sheet is yours). Buttons carry data-hg="<op>" (and data-hgi / the fields beside them). */
export function hangarView(v, c, o = {}) {
  const ship = { hull: MAX, fuel: MAX, shields: 0, cargo: [], modules: ['', '', '', '', '', ''], ...(v?.d?.ship || {}) }, fp = fuelPrice(), need = MAX - (ship.fuel || 0);
  const afford = c && fp ? Math.min(need, Math.floor((c.serum || 0) / fp)) : need, built = ship.modules.some(Boolean);
  const pic = g => img(art('module', g.id), 'ap-modpic', '');
  return `<div class="ap-hangarview">
    <div class="ap-hgbar"><span class="ap-gauge"><b>${ship.hull}</b>/${MAX} Hull</span><span class="ap-gauge"><b>${ship.fuel}</b>/${MAX} Fuel</span>${c ? `<span class="ap-purse"><b>${c.serum}</b> Serum <b>${c.scraps}</b> Scraps <b>${c.exp}</b> EXP</span>` : ''}</div>
    ${built ? `<div class="ap-hgbay">${layout(ship.modules, { bay: true })}</div>` : ''}
    <div class="ap-cols">
      <div class="ap-panel"><h3>Fuel and repairs</h3>
        ${need ? `<p class="ap-add"><label class="ap-num"><span>Fuel</span><input type="number" data-hgn min="1" max="${need}" value="${Math.max(1, afford)}"></label><button type="button" class="btn small primary" data-hg="refuel" ${c ? '' : 'disabled'}>Refuel${fp ? ` (${fp} Serum each)` : ''}</button>${afford < need && c ? ` <span class="hint">${esc(c.name || 'They')} can pay for ${afford}.</span>` : ''}</p>` : '<p class="hint">The tank is full.</p>'}
        ${ship.hull < MAX ? `<p><button type="button" class="btn small primary" data-hg="repair">Repair the Hull to ${MAX}${freeRepair() ? ' (free here)' : ''}</button></p>` : '<p class="hint">The Hull is at full strength.</p>'}
        ${canHyperlight(ship) ? (() => { const hp = hyperPrice(), why = c ? pay(c, { scraps: hp }).why : 'None of the crew’s sheets is yours to pay from.', purse = Number(v?.d?.purse?.scraps) || 0, byPurse = o.purse && purse >= hp;      // never greyed out without saying why
          return `<p><button type="button" class="btn small primary" data-hg="hyperlight" ${c && !why ? '' : 'disabled'}>Upgrade the ${esc(get('gear', warpId())?.name || '')} to a ${esc(hyperName())} (${hyperPrice()} Scraps)</button>${byPurse ? ` <button type="button" class="btn small" data-hg="hyperlight" data-hgpurse="1">Pay from the crew purse (${purse} Scraps)</button>` : ''}</p>${why ? `<p class="hint">${esc(why)}${o.purse ? (byPurse ? ' The crew purse can pay.' : ` The crew purse has ${purse} Scraps.`) : ' The captain can pay from the crew purse on the voyage page.'}</p>` : ''}`; })() : hasHyperlight(ship) ? `<p class="hint">${esc(hyperName())} aboard: the ship can jump to the next system.</p>` : ''}</div>
      <div class="ap-panel"><h3>The modules aboard</h3>${built ? `<ul class="ap-inv">${ship.modules.map((id, i) => [get('gear', id), i]).filter(([g]) => g).map(([g, i]) => `<li data-holo-g="${esc(g.id)}"><span>${pic(g)}${esc(g.name)} <small>slot ${i + 1}${tierTag(g) ? `, ${tierTag(g)}` : ''}</small></span><span><button type="button" class="btn small" data-hg="sell" data-hgi="${i}" ${c || !g.sell ? '' : 'disabled'}>Sell${g.sell && cost(g.sell) ? ` (${cost(g.sell)})` : ''}</button>${i > 1 ? ` <button type="button" class="btn small" data-hg="stow" data-hgi="${i}">To the Cargo Hold</button>` : ''}</span></li>`).join('')}
        ${ship.cargo.map((x, i) => [x, i, get('gear', x.id)]).filter(([, , g]) => g?.kind === 'module').map(([x, i, g]) => `<li><span>${pic(g)}${esc(g.name)} <small>in the Cargo Hold</small></span>${g.slot ? `<button type="button" class="btn small" data-hg="fit" data-hgi="${i}">Install</button>` : '<small class="hint">an upgrade: attach it to a module</small>'}</li>`).join('')}</ul>` : '<p class="hint">The ship hasn’t been built yet: build it on the voyage page.</p>'}</div>
    </div>
    <div class="ap-panel"><h3>Buy a module <small>paid in EXP and Scraps</small></h3><div class="ap-modshop">${modules().filter(g => g.cost && cost(g.cost)).sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || (Number(a.tier) || 9) - (Number(b.tier) || 9) || a.name.localeCompare(b.name)).map(g => { const ok = c && !pay(c, g.cost).why;
      return `<article class="ap-modcard">${pic(g)}<h4><a href="#/ap/gear/${g.id}">${esc(g.name)}</a> ${tierTag(g) ? `<span class="ap-tier">${tierTag(g)}</span>` : ''}</h4><small>${SLOT_NAME[g.slot] || ''}${g.req ? ` · ${esc(String(g.req))}` : ''}</small><p>${esc(g.text)}</p><p class="ap-buy"><span class="ap-cost">${esc(cost(g.cost))}</span><select data-hginto="${g.id}" aria-label="Where it goes"><option value="">a free slot</option>${SLOTS.map((s, i) => (fitsSlot(g, s) ? `<option value="${i}">instead of slot ${i + 1}${ship.modules[i] ? ` (${esc(get('gear', ship.modules[i])?.name || '')})` : ''}</option>` : '')).join('')}<option value="cargo">the Cargo Hold</option></select><button type="button" class="btn small primary" data-hg="buy" data-hgi="${g.id}" ${ok ? '' : `disabled title="${c ? 'Not enough EXP or Scraps' : 'Pick who pays'}"`}>Buy</button></p></article>`; }).join('')}</div>
      ${modules().some(g => !(g.cost && cost(g.cost))) ? '<p class="hint">Salvage modules and upgrades aren’t sold here: they come from the fights and finds their page names. Put one in the Cargo Hold and install it above.</p>' : ''}</div>
    <div class="ap-panel"><h3>Buy a ship <small>paid in Serum and EXP; your old modules stay here</small></h3><div class="ap-modshop">${AP.ships.filter(s => s.price && cost(s.price)).map(s => `<article class="ap-modcard">${img(art('token', s.id), 'ap-modpic', '')}<h4><a href="#/ap/s/${s.id}">${esc(s.name)}</a> <small>class ${esc(s.cls || '?')}</small></h4><small>${(s.modules || []).map(m => esc(get('gear', m)?.name || m)).join(', ')}</small><p class="ap-buy"><span class="ap-cost">${esc(cost(s.price))}</span><button type="button" class="btn small" data-hg="ship" data-hgi="${s.id}" ${c && !pay(c, s.price).why ? '' : 'disabled'}>Buy it</button></p></article>`).join('')}</div></div></div>`;
}
/** The op a Hangar button asks for, read from the page around it. */
export function hangarAsk(b, root) {
  const k = b.dataset.hg, i = b.dataset.hgi;
  if (k === 'refuel') return { k, n: Number(root.querySelector('[data-hgn]')?.value) || 0 };
  if (k === 'buy') return { k, id: i, into: root.querySelector(`[data-hginto="${i}"]`)?.value ?? '' };
  if (k === 'ship') return { k, id: i };
  if (k === 'repair' || k === 'hyperlight') return { k };
  return { k, i: Number(i) };
}
export { md };
