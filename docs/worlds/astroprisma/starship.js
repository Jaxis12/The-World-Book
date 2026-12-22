// Starships: building one, the Shipyard page, and the Hangar of a Settlement (buying and selling modules and ships).
// A ship has 6 module slots: 1 Control, 1 Engines, 4 open (Weapons or Systems). A new ship is three Tier 1 modules and one
// Tier 2, or one of the ready-made designs a pack marks with start: true. Modules cost EXP and Scraps, ships Serum and EXP,
// paid from a Spacefarer's sheet; a module sells for its `sell` price.
import { esc } from '../../js/shared/text.js';
import { AP, get, md, cost, pageTag } from './data.js';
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
  const g = ids.map(id => get('gear', id)).filter(Boolean), t = n => g.filter(x => x.tier === n).length;
  if (g.length < 4) return 'Pick all four modules.';
  if (!g.some(x => x.slot === 'control') || !g.some(x => x.slot === 'engines')) return 'A ship needs a Control and an Engines module.';
  if (t(1) !== 3 || t(2) !== 1) return `A new ship is three Tier 1 modules and one Tier 2: this is ${t(1)} Tier 1 and ${t(2)} Tier 2${g.length - t(1) - t(2) ? ` and ${g.length - t(1) - t(2)} higher` : ''}.`;
  return '';
}
const opt = (list, at) => `<option value="">–</option>${list.map(g => `<option value="${g.id}" ${g.id === at ? 'selected' : ''}>${esc(g.name)} (T${g.tier})</option>`).join('')}`;
const req = g => (g.req ? `<span class="ap-req">${esc(String(g.req).replace(/^Action Die\s*/i, ''))}</span>` : '');
export const moduleLine = (g, slot) => (g ? `<div class="ap-module">${img(art('module', g.id), 'ap-modpic', '')}<small>${SLOT_NAME[slot || g.slot]}</small><b><a href="#/ap/gear/${g.id}">${esc(g.name)}</a></b> <span class="ap-tier">T${g.tier}</span> ${req(g)}<span>${esc(g.text)}</span></div>` : `<div class="ap-module empty"><small>${SLOT_NAME[slot]}</small><span>empty</span></div>`);

/** The ship's modules as cards, with its Action Dice. */
export function layout(ids) {
  const ad = actionDice(ids);
  return `<div class="ap-layout">${SLOTS.map((s, i) => moduleLine(get('gear', ids[i]), s)).join('')}</div><p class="ap-facts"><span><b>${ad || '–'}</b> Action Dice a turn</span><span><b>${ids.filter(Boolean).length}</b> of 6 slots used</span></p>`;
}

/** Building a new ship: a ready-made design, or four modules of your own. */
export function buildHtml(pick = {}) {
  const t12 = s => modules().filter(g => fitsSlot(g, s) && g.tier <= 2), prob = pick.own ? startProblem(pick.own) : '';
  return `<div class="ap-build"><h3>Build your starship</h3><p class="hint">Hull 20 and Fuel 20. Take a ready-made design, or pick three Tier 1 modules and one Tier 2.</p>
    ${starters().length ? `<div class="ap-pick">${starters().map(s => `<label><input type="radio" name="apstarter" value="${s.id}"><b>${esc(s.name)}</b><small>${s.modules.map(m => esc(get('gear', m)?.name || m)).join(', ')}</small></label>`).join('')}</div>
      <p><button type="button" class="btn small primary" data-sytake>Take this design</button></p>` : ''}
    <h3>…or your own</h3><div class="ap-slots">${['control', 'engines', 'open', 'open'].map((s, i) => `<label><small>${SLOT_NAME[s]}</small><select data-syown="${i}">${opt(t12(s), pick.own?.[i])}</select></label>`).join('')}</div>
    <p class="ap-rollbar"><button type="button" class="btn small primary" data-sybuild>Build it</button><span class="hint" data-syprob>${esc(prob)}</span></p></div>`;
}

/** The Hangar of a Settlement: buy a module (EXP and Scraps), sell one, move one to the Cargo Hold, or buy a whole ship (Serum and EXP). */
export function hangarHtml(ids, cargo, payers) {
  const who = payers.length ? `<select data-sypayer aria-label="Who pays">${payers.map(c => `<option value="${c.id}">${esc(c.name || 'A Spacefarer')} (${c.exp} EXP, ${c.scraps} Scraps, ${c.serum} Serum)</option>`).join('')}</select>` : '<span class="hint">No Spacefarer aboard whose sheet you can change.</span>';
  const inCargo = cargo.map((c, i) => [c, i]).filter(([c]) => get('gear', c.id)?.kind === 'module');
  return `<details class="ap-hangar"><summary>At a Settlement’s Hangar</summary>
    <p class="hint">Hull is fully repaired on arriving. Modules are paid in EXP and Scraps and sell for half their Scraps; whole ships cost Serum and EXP. Who pays: ${who}</p>
    <h4>Buy a module</h4><p class="ap-add"><select data-sybuy aria-label="Module">${opt(modules(), '')}</select><select data-syinto aria-label="Into"><option value="">into a free slot</option>${SLOTS.map((s, i) => `<option value="${i}">instead of slot ${i + 1} (${SLOT_NAME[s]})</option>`).join('')}<option value="cargo">into the Cargo Hold</option></select><button type="button" class="btn small" data-sybuyit>Buy</button></p>
    <h4>The modules aboard</h4><ul class="ap-inv">${ids.map((id, i) => [get('gear', id), i]).filter(([g]) => g).map(([g, i]) => `<li><span>${esc(g.name)} <small>slot ${i + 1}</small></span><span><button type="button" class="btn small" data-sysell="${i}">Sell${g.sell ? ` (${cost(g.sell)})` : ''}</button>${i > 1 ? ` <button type="button" class="btn small" data-systow="${i}">To the Cargo Hold</button>` : ''}</span></li>`).join('')}
      ${inCargo.map(([c, i]) => `<li><span>${esc(c.name)} <small>in the Cargo Hold</small></span><button type="button" class="btn small" data-syfit="${i}">Install</button></li>`).join('')}</ul>
    <h4>Buy a ship</h4><p class="ap-add"><select data-syship aria-label="Ship"><option value="">–</option>${AP.ships.filter(s => s.price).map(s => `<option value="${s.id}">${esc(s.name)} (class ${esc(s.cls || '?')}, ${cost(s.price)})</option>`).join('')}</select><button type="button" class="btn small" data-sybuyship>Buy it</button></p>
    <p class="hint">A new ship comes with its own modules; the old ones are left at the Hangar.</p></details>`;
}

/** Pays a cost from a sheet: the new sheet, or why it can't. */
export function pay(c, price) {
  const c2 = { ...c }; for (const [k, n] of Object.entries(price || {})) { if (!n) continue; if ((c2[k] ?? 0) < n) return { why: `${c.name || 'That Spacefarer'} has ${c2[k] ?? 0} ${k === 'exp' ? 'EXP' : k[0].toUpperCase() + k.slice(1)}, and it costs ${n}.` }; c2[k] -= n; }
  return { c: c2 };
}

// ------------------------------------------------------------------ the Shipyard page: every module and ready-made ship, and a planner
const PLAN = 'ap.shipplan';
export function shipyardView(site) {
  site.setTitle('Shipyard'); site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild; let plan; try { plan = JSON.parse(localStorage.getItem(PLAN)) || []; } catch { plan = []; } plan = SLOTS.map((s, i) => plan[i] || '');
  const total = () => plan.map(id => get('gear', id)?.cost).filter(Boolean).reduce((a, c) => { for (const [k, n] of Object.entries(c)) a[k] = (a[k] || 0) + (Number(n) || 0); return a; }, {});
  const draw = () => {
    root.innerHTML = `<section class="page ap"><h1>Shipyard</h1><p class="lede">Every starship module and ready-made ship. A ship has 1 Control, 1 Engines and 4 Weapons or Systems modules; the Engines set its Action Dice in space battles. Build a voyage’s ship on its voyage page.</p>
      <div class="ap-panel"><h2>Plan a ship <small>kept in this browser only</small></h2><div class="ap-slots">${SLOTS.map((s, i) => `<label><small>${SLOT_NAME[s]}</small><select data-plan="${i}">${opt(modules().filter(g => fitsSlot(g, s)), plan[i])}</select></label>`).join('')}</div>
        ${layout(plan)}<p>Bought new at a Hangar: <span class="ap-cost">${cost(total()) || '–'}</span>. ${startProblem(plan.slice(0, 4).filter(Boolean).length === 4 && plan.slice(4).every(x => !x) ? plan.slice(0, 4) : []) ? '' : '<b>This would do as a new crew’s first ship.</b>'}</p></div>
      ${['control', 'engines', 'weapons', 'systems'].map(s => `<h2 class="ap-group">${SLOT_NAME[s]}</h2><div class="ap-layout">${modules().filter(g => g.slot === s).sort((a, b) => a.tier - b.tier).map(g => `${moduleLine(g).replace('</div>', ` <span class="ap-cost">${cost(g.cost)}</span>${pageTag(g)}</div>`)}`).join('')}</div>`).join('')}
      <h2 class="ap-group">Ready-made ships</h2><div class="ap-cols">${AP.ships.filter(s => s.modules?.length).map(s => `<div class="ap-panel"><h2><a href="#/ap/s/${s.id}">${esc(s.name)}</a> <small>class ${esc(s.cls || '?')}${s.start ? ' · a starting design' : ''}</small></h2><p><span class="ap-cost">${cost(s.price) || '–'}</span> ${pageTag(s)}</p>${layout(slotted(s.modules))}<p><button type="button" class="btn small" data-plancopy="${s.id}">Plan from this one</button></p></div>`).join('')}</div></section>`;
  };
  draw();
  root.addEventListener('change', e => { const i = e.target.dataset.plan; if (i === undefined) return; plan[Number(i)] = e.target.value; localStorage.setItem(PLAN, JSON.stringify(plan)); draw(); });
  root.addEventListener('click', e => { const s = get('ships', e.target.closest('[data-plancopy]')?.dataset.plancopy); if (!s) return; plan = slotted(s.modules); localStorage.setItem(PLAN, JSON.stringify(plan)); draw(); window.scrollTo(0, 0); });
}
export { md };
