// The market: a Settlement's shops, one for each kind of gear, each dressed like its chapter of the core book (weapons in red,
// white and black; hacks and drones in greens; cybertech in teal; equipment in yellow). From a voyage at a Settlement
// (#/ap/market/<shop>?v=<voyage>&h=<hex>) a Spacefarer of the crew can buy (Trading Hub, p.61), craft or dismantle
// (Scrapyard, p.62), install cybertech (Wiredoc, p.61) and sell; each sale goes in the voyage's journal. Without a voyage
// the shops can be looked through. A new kind of gear is one more entry in SHOPS; the look is ap.css ("the shops") and ap-shop.css.
// Beside the gear shops: Sell (everything carried, quest items and contraband too), Services (the Settlement's other services from
// the pack) and the Hangar (starship.js). Only while the ship is at the Settlement; a crew member's Hangar change goes to the runner
// as an act ({ op: 'hangar', do }, applied with starship.js hangarOp), a runner's straight into the voyage.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { AP, get, md, cost, pageTag, brief, STATS, MONEY, FACTIONS } from './data.js';
import { art, img, cardFor, cardHtml } from './art.js';
import { one, save, memorySlots, addInv, statOf, toast } from './crew.js';
import { crewOf, seeOf, found, nameOf } from './voyage.js';
import { hangarView, hangarOp, hangarAsk } from './starship.js';
import { challenge } from './dice.js';
import * as EX from './expand.js';
import * as CM from './campaign.js';
import * as BN from './banner.js';
import { isCasino, casinoOpen } from './tales.js';
import { latest } from './table.js';
import { illegal } from './fight.js';

/** The shops: which kinds of gear each sells. `craft`: what the Scrapyard can make of them (p.62). */
export const SHOPS = [
  { id: 'weapons', name: 'Weapons', kinds: ['ranged', 'melee'], craft: true, blurb: 'Ranged and melee weapons. Tap or point at one on the wall to see it.' },
  { id: 'mods', name: 'Weapon Mods', kinds: ['mod'], craft: true, blurb: 'Up to 2 unique mods on each weapon; swap them freely outside combat.' },
  { id: 'net', name: 'Hacks and Drones', kinds: ['hack', 'drone'], craft: g => g.kind === 'drone', blurb: 'Programs for your memory slots, and drones to deploy in combat.' },
  { id: 'cyber', name: 'Cybertech', kinds: ['cyber'], blurb: 'Implants from the Wiredoc: buying one installs it; one you carry is installed for its EXP.' },
  { id: 'gear', name: 'Equipment', kinds: ['item', 'narco', 'armor'], craft: g => g.kind === 'armor' || isGrenade(g), blurb: 'Items, narcobiotics and armor sets.' },
];
/** The stalls that aren't a kind of gear: they come after the shops. */
export const STALLS = [{ id: 'sell', name: 'Sell', blurb: 'Everything you carry that this Settlement will buy: half the marked cost, rounding up.' },
  { id: 'services', name: 'Services', blurb: 'What else the Settlement offers.' }, { id: 'hangar', name: 'Hangar', blurb: 'Fuel, repairs, modules and ships.' }];
const FACTION_WORDS = { warg: /\bwarg\b|w\.a\.r\.g/i, federation: /\bisf\b|federation/i, medusa: /medusa/i, corsair: /corsair/i, synth: /synth/i };
const half = c => Math.ceil((Number(c?.serum) || 0) / 2);
/** Grenades, by their text or name (the Scrapyard crafts any grenade). */
export const isGrenade = g => /\bgrenade\b/i.test(`${g?.name || ''} ${String(g?.text || '').slice(0, 30)}`);
const crafts = (shop, g) => (typeof shop.craft === 'function' ? shop.craft(g) : !!shop.craft) && Number(g.cost?.serum) > 0;
/** Goods the casino's own pages price (a gear link followed by a Serum price): sold there too, though the item's own entry names no shop. */
export const casinoGoods = () => new Set(AP.rules.filter(r => /^cloud-ix/.test(r.id || '')).flatMap(r => [...String(r.text || '').matchAll(/\[\[g:([a-z0-9-]+)(?:\|[^\]]*)?\]\]\s*\(?\d+\s*Serum/gi)].map(m => m[1])));
/** Whether a Settlement of faction f sells g: "Any Settlement", or that faction's Settlements. Without a faction: all.
 *  A place that isn't a Settlement ("Cloud IX Casino", "Tile 31 only") sells it there only. */
export function soldAt(g, f, o = {}) {
  let w = String(g.where || '');
  // the Cloud IX Casino's own shops (catwalk, bar, lounge): its goods, and any narcobiotic at the Lounge
  if (o.casino) return /cloud\s*(ix|xi)/i.test(w) || (g.kind === 'narco' && !!g.cost && Object.keys(g.cost).length > 0) || casinoGoods().has(g.id);
  // "Settlements, with Renown 2" (Wanted): sold once the crew's Renown is that high
  const ren = /,?\s*with Renown (\d+)/i.exec(w); if (ren) { if ((Number(o.renown) || 0) < Number(ren[1])) return false; w = w.replace(ren[0], ''); }
  if (!w || /any settlement|settlement hangar/i.test(w)) return true;
  if (!/settlement/i.test(w)) return false;
  if (!Object.values(FACTION_WORDS).some(re => re.test(w))) return true;      // "Settlements": any of them
  return !f || !!FACTION_WORDS[f]?.test(w);
}
/** Why g isn't on sale here, in words ('' when it is). */
export function notSoldWhy(g, f, o = {}) {
  if (soldAt(g, f, o)) return ''; const w = String(g.where || ''), ren = /with Renown (\d+)/i.exec(w);
  if (o.casino) return `${g.name} isn’t sold at the casino.`;
  if (ren && (Number(o.renown) || 0) < Number(ren[1])) return `${g.name} is sold once the crew has Renown ${ren[1]} (now ${Number(o.renown) || 0}).`;
  return `${g.name} is only sold at ${w}.`;
}
/** What a Settlement pays for g: its own sell price, or half its cost rounding up (p.61). */
export const sellPrice = g => Number(g?.sell?.serum) || half(g?.cost);
/** Where g may be sold, when the gear says so ("can only be sold at Corsair Syndicate Settlements"), else where it's bought. */
const sellWords = g => /only be sold at ([^.]*settlements)/i.exec(String(g?.text || ''))?.[1] || String(g?.where || '');
/** A carried licence that lets you sell other factions' goods at its faction's Settlements: { f, not, extra } or null. */
export function licence(c) {
  for (const x of c?.inv || []) { const m = /sell other factions'? exclusive items at ([^.]*?) Settlements(?: \(not ([^)]+)\))?[^.]*?(\d+) Serum extra/i.exec(get('gear', x.id)?.text || ''); if (m) return { f: Object.keys(FACTION_WORDS).find(k => FACTION_WORDS[k].test(m[1])) || '', not: (m[2] || '').toLowerCase(), extra: Number(m[3]) || 0 }; }
  return null;
}
/** Whether a Settlement of faction f buys g from c, and for how much: { ok, price, extra }. */
export function sellsAt(g, f, c, o = {}) {
  const price = sellPrice(g); if (!g || !price) return { ok: false, price: 0, extra: 0 };
  // the Cloud IX Lounge buys narcobiotics and Contraband Packages for half their price, rounded up (house rule cloud-ix-lounge-sale), and nothing else
  if (o.casino) return isContraband(g) ? { ok: true, price: Math.ceil(price / 2), extra: 0 } : g.kind === 'narco' ? { ok: true, price, extra: 0 } : { ok: false, price, extra: 0 };      // narcobiotics: half their shop price (the usual sale price); contraband: half its usual price
  const only = /only be sold at ([^.]*settlements)/i.exec(String(g?.text || ''))?.[1];
  if (only) { const fs = Object.keys(FACTION_WORDS).filter(k => FACTION_WORDS[k].test(only)); if (f && (!fs.length || fs.includes(f))) return { ok: true, price, extra: 0 }; return { ok: false, price, extra: 0, why: f ? '' : 'Pick who runs this Settlement first.' }; }
  const w = sellWords(g); if (soldAt({ where: w }, f)) return { ok: true, price, extra: 0 };
  const l = licence(c), kindWord = (GEAR_KIND[g.kind] || g.kind || '').toLowerCase();
  if (l && l.f && l.f === f && g.kind !== 'quest' && !(l.not && kindWord && l.not.includes(kindWord))) return { ok: true, price: price + l.extra, extra: l.extra };
  return { ok: false, price, extra: 0 };
}
/** Contraband: a Contraband Package, or gear that says it is contraband. */
export const isContraband = g => illegal(g);
const GEAR_KIND = { narco: 'narcobiotics', hack: 'hacks', drone: 'drones', mod: 'mods', armor: 'armor', cyber: 'cybertech' };
/** The faction a Settlement hex belongs to, from what was rolled there. */
export function factionOf(entry) {
  if (FACTIONS.includes(entry?.held)) return entry.held; if (FACTIONS.includes(entry?.faction)) return entry.faction;      // captured, or a faction given when it was marked
  const words = [entry?.name, ...(entry?.steps || []).map(s => get('tables', s.table)?.rows[s.at]?.name || get('tables', s.table)?.rows[s.at]?.text)].join(' ');
  return Object.keys(FACTION_WORDS).find(f => FACTION_WORDS[f].test(words)) || '';
}
/** What a hex entry is, whether it was rolled (its steps) or marked on the map by hand ({ name, kind, placed }): { name, kind }, or null. */
export const placeOf = e => (e?.steps?.length ? found(e.steps) : e && (e.placed || e.kind) ? { name: String(e.name || ''), kind: String(e.kind || '') } : null);
/** Whether a hex entry is a Settlement the crew can trade at (rolled or marked by hand; not one the game master hasn't shown). */
export const isSettlement = e => !!e && !e.hidden && placeOf(e)?.kind === 'settlement';
const norm = t => String(t || '').trim().replace(/\s+/g, ' ').toLowerCase();
/** The book's gear a carried thing is: by its id or, for something typed into a sheet by hand, by its exact name (any case). */
export function gearOf(x) {
  if (!x) return null; const g = x.id && get('gear', x.id); if (g) return g;
  const n = norm(x.name); return n ? AP.gear.find(y => norm(y.name) === n) || null : null;
}
/** The Settlement's Combat Sim service (a practice fight). */
export const isSim = x => /combat[- ]sim/i.test(`${x?.id} ${x?.name}`) || /simulated enemy/i.test(x?.text || '');
/** Whether a Spacefarer can act (shop, roll, fight): not dead or retired. */
export const alive = c => !!c && (!c.state || c.state === 'alive');
const forSale = (shop, all) => AP.gear.filter(g => shop.kinds.includes(g.kind) && (all || g.cost && Object.keys(g.cost).length)).sort((a, b) => (Number(a.cost?.serum) || 0) - (Number(b.cost?.serum) || 0) || a.name.localeCompare(b.name));
const dmg = g => (g.dmg ? `<b class="ap-dmg">${esc(g.dmg)}</b>` : '');

// ------------------------------------------------------------------ the page
export function marketView(id, params, site) {
  const shop = SHOPS.find(s => s.id === id) || STALLS.find(s => s.id === id) || SHOPS[0], vid = (v1 => (v1 && book.get(v1) ? latest(v1) : v1))(params?.get?.('v') || ''), asked = Number(params?.get?.('h')) || 0;
  const v0 = vid ? book.get(vid) : null, shipAt = v0 ? Number(v0.d.at) || 0 : 0;
  const vNow = () => (vid ? book.get(vid) : null);
  /** The hex the ship is in: what the crew sees there (a game master also sees their own secret roll), with a capture's new owner. */
  const entryOf = v => { if (!v || !Number(v.d.at)) return null; const k = `${v.d.s || 0}:${Number(v.d.at)}`, open = v.d.hexes?.[k], sec = book.mine(v) ? book.get(`gm${v.id}`)?.d?.hexes?.[k] : null;
    const e = open?.steps || open?.placed ? open : sec || open, held = v.d.claims?.[k]; return e ? { ...e, ...(FACTIONS.includes(held) ? { held } : {}), hidden: e === sec ? false : e.hidden } : null; };
  const e0 = entryOf(v0), casino = !!(v0 && e0 && isCasino(e0) && casinoOpen(v0, e0)), where = casino ? { name: e0.name || 'The casino', kind: 'casino' } : placeOf(e0), at = isSettlement(e0) || casino ? e0 : null;
  const base = v0 && at && v0.d.kind === 'campaign' && CM.isBase(v0, v0.d.s || 0, shipAt) ? shipAt : 0;      // a Base: like a Settlement, for its faction's members only
  let faction = (at && factionOf(at)) || '', buyer = sessionStorage.getItem('ap.buyer') || '', pinned = '', usePurse = false;
  site.setTitle(`${shop.name} · Market`); site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild;
  const v = v0;
  // Who can shop from this device: the crew's sheets this person may change (their own; a DM's: all), and only the living.
  const mayChange = c => !!c && (cloud.who()?.me?.role === 'dm' || c.owner === cloud.who()?.me?.id);
  const sheets = () => (v ? crewOf(vNow() || v).map(ch => one(ch.id)).filter(mayChange) : []);
  const buyers = () => sheets().filter(alive), gone = () => sheets().filter(c => !alive(c));
  const me = () => buyers().find(c => c.id === buyer) || buyers()[0] || null;
  /** The last thing that happened here, shown in the page (beside the thing it was about) as well as in a toast. */
  let said = null;
  const q = s => `?${new URLSearchParams(v ? { v: v.id } : {})}`.replace(/^\?$/, '') + (s || '');
  const baseWhy = c => (base && c ? (CM.baseOpen(vNow() || v0, v0.d.s || 0, base, [c.joined].filter(Boolean)).why || '') : '');
  const ownBn = !!(v0 && at && BN.openTo(v0, v0.d.s || 0, shipAt));      // the crew's own Settlement (The Sixth Banner): never barred for Favor
  const ownSet = !!(v0 && at && BN.founded(v0) && BN.ownSettlement(v0, v0.d.s || 0, shipAt));      // taken: it's the crew's now, not the old faction's
  if (ownSet) faction = '';
  const barred = c => !!(c && ((!casino && !ownBn && faction && (Number(c.favor?.[faction]) || 0) < 0) || (!ownBn && baseWhy(c))));
  const sold = g => soldAt(g, casino ? '' : faction, { casino, renown: Number(vNow()?.d.renown) || 0 });
  const isLive = () => { const c = me(); return !!(v && at && c && !barred(c)); };

  function draw() {
    const c = me(), live = isLive(), f = AP.factions.find(x => x.id === faction), fname = ownSet ? BN.bn(v0)?.name : f?.name, ae = document.activeElement, keep = root.contains(ae) && ae.dataset ? Object.entries(ae.dataset)[0] : null;
    const stalls = [...SHOPS, ...STALLS].map(s => `<a href="#/ap/market/${s.id}${q()}" class="st-${s.id} ${s === shop ? 'on' : ''}">${esc(s.name)}</a>`).join('');
    root.innerHTML = `<section class="page ap ap-market">
      <p class="ap-crumb">${v ? `<a href="#/ap/v/${v.id}">${esc(v.d.name || 'Voyage')}</a> · ${at ? esc(where.name) : 'not at a Settlement'}` : '<a href="#/ap/gear">Gear</a> · the shops of a Settlement'}</p>
      <header class="ap-markethead">${f && art('banner', f.id) ? `<div class="ap-mbanner">${img(art('banner', f.id), '', `${f.name} banner`)}${img(art('faction', f.id), 'badge', `${f.name} badge`)}</div>` : ''}<h1>Market${fname ? ` <small>run by ${esc(fname)}</small>` : ''}</h1></header>
      ${ownBn ? `<p class="ap-bnmarket" style="--bn:${BN.colourOf(v0)}"><b>${esc(BN.bn(v0)?.name || 'Your faction')}</b>: ${BN.ownSettlement(v0, v0.d.s || 0, shipAt) ? 'your own Settlement. Its special stock is on <a href="#/ap/v/' + esc(v0.id) + '">the voyage page</a>' : 'your hideout is beneath it: you may trade here whatever your Favor'}.${BN.allyOf(v0, 'federation') ? ' The ISF alliance takes 20% off Serum prices here (charged when you buy).' : ''}</p>` : ''}
      ${v ? (at ? `<div class="ap-buyer"><label>Shopping <select data-buyer>${buyers().map(x => `<option value="${x.id}" ${x.id === c?.id ? 'selected' : ''}>${esc(x.name || 'A Spacefarer')}</option>`).join('')}</select></label>
          ${c ? `<span class="ap-purse"><b>${c.serum}</b> Serum <b>${c.scraps}</b> Scraps <b>${c.exp}</b> EXP <b>${c.energy}</b> Energy</span>${(() => { const vv = vNow() || v, p = { serum: 0, scraps: 0, ...(vv?.d.purse || {}) }; return vv && (p.serum || p.scraps) ? (book.mine(vv) ? `<label class="tick ap-usepurse"><input type="checkbox" data-usepurse ${usePurse ? 'checked' : ''}> Buys are paid from the crew purse (${p.serum} Serum, ${p.scraps} Scraps)</label>` : `<span class="hint">The crew purse (${p.serum} Serum) is spent from ${esc(nameOf(vv.owner))}’s page; or take some out on the voyage page first.</span>`) : ''; })()}` : `<span class="hint">${gone().length ? `${esc(gone().map(x => x.name || 'A Spacefarer').join(', '))} can’t shop any more (${gone().map(x => (x.state === 'retired' ? 'retired' : 'dead')).join(', ')}).` : 'None of the crew’s sheets is yours to spend from.'}</span>`}
          <label>Run by <select data-faction><option value="">–</option>${AP.factions.map(x => `<option value="${x.id}" ${x.id === faction ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></div>
          ${baseWhy(c) ? `<p class="warn">${esc(baseWhy(c))}</p>` : barred(c) ? `<p class="warn">${esc(c.name || 'This Spacefarer')} has Favor ${c.favor[faction]} with ${esc(fname)}: with negative Favor you can’t trade here. Pay off the bounty under <a href="#/ap/market/services${q()}">Services</a>.</p>` : ''}
          <p class="hint">Selling: half the marked cost, rounding up (p.61).${fname ? ` Things only some factions sell are shown for ${esc(fname)}.` : ' Pick who runs this Settlement to see what only they sell.'}</p>`
        : `<p class="hint">The ship isn’t at a Settlement${asked && asked !== shipAt ? ` (it’s at hex ${shipAt})` : ''}. Move to one to buy and sell; until then you can look around.</p>`)
        : '<p class="hint">Looking around. To buy, open the market from a voyage while the ship is at a Settlement.</p>'}
      <nav class="ap-stalls" aria-label="The Market’s stalls">${stalls}</nav>${said ? saidHtml('top') : ''}
      <div class="ap-stall st-${shop.id}">${shop.id === 'sell' ? sellStall(c, live) : shop.id === 'services' ? servicesStall(c) : shop.id === 'hangar' ? hangarStall(c) : stall(shop, c, live)}</div></section>`;
    if (pinned) pin(pinned);
    // keyboard users stay where they were: the same button again, else the message about what happened
    const again = keep && [...root.querySelectorAll(`[data-${keep[0].replace(/[A-Z]/g, x => `-${x.toLowerCase()}`)}]`)].find(el => el.dataset[keep[0]] === keep[1] && !el.disabled);
    if (again) again.focus({ preventScroll: true }); else if (keep) root.querySelector('.ap-said.top')?.focus({ preventScroll: true });
  }
  const saidHtml = (where = '') => `<p class="ap-said ${said.bad ? 'bad' : ''} ${where === 'top' ? 'top' : ''}" ${where === 'top' ? 'role="status" tabindex="-1"' : ''}>${esc(said.text)}${said.link && where === 'top' ? ` <a href="${said.link}">${esc(said.linkText || 'Open the voyage')}</a>` : ''}</p>`;
  const saidAt = key => (said && said.at === key ? saidHtml() : '');
  const head = (s, fallback = true) => { const h = AP.art.find(a => a.set === 'stall' && a.of === s.id && a.role === 'head'); return `<header class="ap-stallhead">${h ? `<img src="${h.pic}" width="${h.w}" height="${h.h}" alt="">` : fallback ? `<h2>${esc(s.name)}</h2>` : ''}<p>${esc(s.blurb)}</p></header>`; };
  function stall(s, c, live) {
    const poster = AP.art.find(a => a.set === 'stall' && a.of === s.id && a.role === 'poster');
    const items = forSale(s), walls = s.id === 'weapons' ? AP.art.filter(a => a.set === 'wall') : [], onWall = new Set(walls.flatMap(w => w.spots.map(p => p.gear)));
    const rest = items.filter(g => !onWall.has(g.id));
    return `${head(s, !walls.length)}
      <div class="ap-stallbody ${poster ? 'has-poster' : ''}">${poster ? `<img class="ap-poster" src="${poster.pic}" width="${poster.w}" height="${poster.h}" alt="">` : ''}<div>
      ${walls.map(w => `<figure class="ap-wall" data-wall="${w.id}" style="aspect-ratio:${w.w} / ${w.h}"><img src="${w.pic}" alt="${esc(w.name)}, as the core book shows them">
        ${w.spots.map((p, i) => { const g = get('gear', p.gear); return g ? `<button type="button" class="ap-spot" data-spot="${i}" data-g="${g.id}" style="left:${p.x}%;top:${p.y}%;width:${p.w}%;height:${p.h}%" aria-label="${esc(g.name)}"></button>` : ''; }).join('')}
        <div class="ap-tip" hidden></div></figure>`).join('')}
      ${walls.length ? '<div class="ap-pinned" data-pinned><p class="hint">Tap a weapon on the wall (or Tab to it) to read all of it, and to buy it when you’re at a Settlement.</p></div>' : ''}
      ${rest.length ? `${walls.length ? '<h2 class="ap-group">More weapons</h2>' : ''}<div class="ap-wares">${rest.map(g => card(s, g, c, live)).join('')}</div>` : ''}
      ${live ? sellHtml(s, c) : ''}</div></div>`;
  }
  function card(s, g, c, live) {
    const ok = sold(g), title = s.id === 'net' ? `${g.kind === 'drone' ? 'DRONE' : 'HACK'}_${g.name.replace(/^(hack|drone)[_ ]/i, '').replace(/\s+/g, '_')}` : g.name;
    return `<article class="ap-ware ${ok ? '' : 'off'}" data-g="${g.id}"><h3><a href="#/ap/gear/${g.id}">${esc(title)}</a>${s.id === 'net' ? '<i aria-hidden="true">_ □ ×</i>' : ''}</h3>${cardHtml(cardFor({ gear: g.id }))}
      <p class="ap-price">${dmg(g)}${g.cost ? `<span>${esc(cost(g.cost))}</span>` : ''}${g.maker ? `<small>${esc(g.maker)}</small>` : ''}</p>
      <p>${esc(brief(g.text, 170))}</p>
      ${g.where && !/^any settlement$/i.test(g.where) ? `<p class="ap-where">${ok ? 'Sold here' : esc(notSoldWhy(g, faction, { casino, renown: Number(vNow()?.d.renown) || 0 }))}</p>` : ''}
      <p class="ap-buy">${live && ok ? buttons(s, g, c) : ''}${pageTag(g)}</p>${saidAt(`g:${g.id}`)}</article>`;
  }
  const short = (c, price) => !!price && Object.entries(price).some(([k, n]) => (Number(c?.[k]) || 0) < (Number(n) || 0));
  /** What's missing once everything that can pay has paid: an alliance's price, and the crew purse when it's ticked (as in `act`). */
  const cantPay = (c, g) => { const vv = vNow() || v0, price = { ...g.cost }; if (price.serum && v0) price.serum = BN.serumAt(vv, v0.d.s || 0, shipAt, price.serum); if (usePurse && vv && book.mine(vv)) for (const k of ['serum', 'scraps']) if (price[k]) price[k] = Math.max(0, price[k] - (Number(vv.d.purse?.[k]) || 0)); return short(c, price); };
  const buttons = (s, g, c) => `${g.cost && Object.keys(g.cost).length ? `<button type="button" class="btn small primary" data-buy="${g.id}" ${cantPay(c, g) ? 'disabled title="Not enough to pay for it"' : ''}>Buy</button>` : ''}${crafts(s, g) ? `<button type="button" class="btn small" data-craft="${g.id}" title="Scrapyard: Scraps equal to its Serum cost" ${short(c, { scraps: g.cost.serum }) ? 'disabled' : ''}>Craft (${g.cost.serum} Scraps)</button>` : ''}`;
  /** One row of the things carried, with what can be done with it here. */
  const sellRow = (c, x, s) => { const sa = sellsAt(x.g, casino ? '' : faction, c, { casino }), shopOf = SHOPS.find(y => y.kinds.includes(x.g.kind));
    return `<li><span>${esc(x.g.name)}${x.n > 1 ? ` ×${x.n}` : ''}</span>
      ${x.g.kind === 'cyber' ? `<button type="button" class="btn small primary" data-install="${x.i}" ${short(c, { exp: Number(x.g.cost?.exp) || 0 }) ? 'disabled' : ''}>Install (${Number(x.g.cost?.exp) || 0} EXP)</button>` : ''}
      ${sa.ok ? `<button type="button" class="btn small" data-sell="${x.i}">Sell (${sa.price} Serum${sa.extra ? `, ${sa.extra} of it for the licence` : ''})</button>` : sa.price ? `<small class="hint">${esc(sa.why || (casino ? 'the Lounge buys only narcobiotics and contraband' : `sold only at ${sellWords(x.g) || 'other Settlements'}`))}</small>` : '<small class="hint">nobody buys this</small>'}
      ${shopOf && crafts(shopOf, x.g) ? `<button type="button" class="btn small" data-dismantle="${x.i}">Dismantle (${half(x.g.cost)} Scraps)</button>` : ''}</li>`; };
  const carried = c => c.inv.map((x, i) => ({ ...x, i, g: gearOf(x) })).filter(x => x.g);
  function sellHtml(s, c) {
    const mine = carried(c).filter(x => s.kinds.includes(x.g.kind));
    return `<div class="ap-sell"><h2 class="ap-group">${esc(c.name || 'Your')}’s things to sell${s.id === 'cyber' ? ' or install' : ''}</h2>${mine.length ? `<ul>${mine.map(x => sellRow(c, x, s)).join('')}</ul>` : `<p class="hint">Nothing of this kind in the inventory. Equipped weapons, slotted hacks and installed cybertech are taken off on the sheet first. <a href="#/ap/market/sell${q()}">Everything you carry</a></p>`}</div>`;
  }
  function sellStall(c, live) {
    const s = STALLS[0]; if (!live) return `${head(s)}<div class="ap-stallbody"><p class="hint">${c && baseWhy(c) ? esc(baseWhy(c)) : c && barred(c) ? 'You can’t trade here until the bounty is paid off.' : 'Selling works while the ship is at a Settlement and you shop as one of its crew.'}</p></div>`;
    const all = carried(c), loose = c.inv.filter(x => !gearOf(x));
    return `${head(s)}<div class="ap-stallbody"><div class="ap-sell"><h2 class="ap-group">${esc(c.name || 'Your')}’s inventory</h2>${all.length ? `<ul>${all.map(x => sellRow(c, x)).join('')}</ul>` : '<p class="hint">Nothing to sell.</p>'}
      ${loose.length ? `<p class="hint">Not from the book, so priced at the table: ${esc(loose.map(x => x.name).join(', '))}. (Something typed in by hand is priced when its name is the book’s name exactly.)</p>` : ''}
      <p class="hint">Things in the ship’s Cargo Hold are sold from an inventory: move them back on the voyage page first. Equipped and installed gear comes off on the <a href="#/ap/crew/${c.id}">sheet</a>.</p></div></div>`;
  }
  // ---- services: each of the pack's services, with a button where it changes numbers
  /** The once-a-cycle mark a service leaves on a Spacefarer's sheet: all Test Flights share one ("one Test Flight exercise per cycle"), per Spacefarer. */
  const svcKey = s => s.name.split(':')[0].trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  function servicesStall(c) {
    const s = STALLS[1], vv = vNow(), cyc = Number(vv?.d.cycle) || 0, f = AP.factions.find(x => x.id === faction);
    const list = AP.services.filter(x => !/^hangar/i.test(x.id) && !/hangar/i.test(x.name) && !/^(trading-hub|scrapyard)/.test(x.id));
    const row = x => {
      const t = String(x.text || ''), once = /once per cycle/i.test(t), usedNow = once && c && c.svc?.[svcKey(x)] === cyc, stat = /ROLL (VIGOR|GRACE|MIND|TECH|VIG|GRA|MIN|TEC)\b/i.exec(t)?.[1];
      const used = usedNow ? `disabled title="${esc(c.name || 'This Spacefarer')} has used it this cycle"` : '';
      const statK = stat && ({ VIGOR: 'vig', GRACE: 'gra', MIND: 'min', TECH: 'tec' }[stat.toUpperCase()] || stat.toLowerCase().slice(0, 3));
      let btn = '';
      if (!at || !c) btn = '';
      else if (/negative/i.test(t) && /favor/i.test(t) && x.cost?.serum) btn = f && (c.favor[faction] || 0) < 0 ? `<label class="ap-num"><span>Points</span><input type="number" data-bountyn min="1" max="${-c.favor[faction]}" value="${-c.favor[faction]}"></label><button type="button" class="btn small primary" data-svc="${x.id}" data-do="bounty">Pay ${x.cost.serum} Serum a point</button>` : `<small class="hint">${f ? `${esc(c.name || 'You')} has no bounty with ${esc(f.name)}.` : 'Pick who runs this Settlement first.'}</small>`;
      else if (/fully restored/i.test(t) && /health/i.test(t)) btn = c.hp < 20 ? `<button type="button" class="btn small primary" data-svc="${x.id}" data-do="heal">Heal ${esc(c.name || '')} to 20</button>` : '<small class="hint">Health is full.</small>';
      else if (isSim(x)) btn = vv?.d.fight?.on ? `<small class="hint">${vv.d.fight.sim ? 'A Combat Sim is running already: finish it on the voyage page first.' : 'Finish the voyage’s fight first.'}</small>` : `<label class="ap-simfoe">Enemy <select data-simfoe="${x.id}">${AP.enemies.slice().sort((a, b) => a.name.localeCompare(b.name)).map(e => `<option value="${e.id}">${esc(e.name)}${e.diff ? ` (${esc(e.diff)})` : ''}</option>`).join('')}</select></label><button type="button" class="btn small primary" data-svc="${x.id}" data-do="sim" ${used}>Start the Combat Sim${x.cost && cost(x.cost) ? ` (${esc(cost(x.cost))})` : ''}</button>`;
      else if (statK) btn = `<button type="button" class="btn small primary" data-svc="${x.id}" data-do="roll" data-stat="${statK}" ${used}>Roll ${esc(STATS[statK].toUpperCase())}${x.cost && cost(x.cost) ? ` (${esc(cost(x.cost))})` : ''}</button>`;
      else if (/cybersphere/i.test(`${x.id} ${x.name}`) && vv) { const why = EX.cyberProblem(vv); btn = vv.d.cyber?.net ? `<a class="btn small primary" href="#/ap/v/${vv.id}">To the Cybersphere on the voyage page</a>` : why ? `<small class="hint">${esc(why)}</small>` : `<button type="button" class="btn small primary" data-svc="${x.id}" data-do="cyber">Log ${esc(c.name || '')} in${x.cost && cost(x.cost) ? ` (${esc(cost(x.cost))})` : ''}</button>`; }
      else if (x.cost && cost(x.cost) && once) btn = `<button type="button" class="btn small primary" data-svc="${x.id}" data-do="pay" ${used}>Use it (${esc(cost(x.cost))})</button>`;
      else if (/hire|crew/i.test(`${x.id} ${x.name}`) && v) btn = `<a class="btn small" href="#/ap/v/${v.id}">Hire on the voyage page</a>`;
      else if (/headquarters|mission/i.test(`${x.id} ${t}`) && f) btn = `<a class="btn small" href="#/ap/factions/${f.id}">${esc(f.name)}: missions and events</a>`;
      else if (/cybertech/i.test(`${x.id} ${x.name}`)) btn = `<a class="btn small" href="#/ap/market/cyber${q()}">To the Cybertech stall</a>`;
      else if (/npc generator/i.test(t)) { const npc = AP.tables.filter(y => y.group === 'npc'); btn = npc.length ? `<a class="btn small" href="#/ap/tables/${npc[0].id}">Roll on the NPC tables</a>` : ''; }
      return `<article class="ap-ware ap-svc" data-s="${x.id}"><h3>${esc(x.name)}</h3>${x.cost && cost(x.cost) ? `<p class="ap-price"><span>${esc(cost(x.cost))}</span></p>` : ''}<div class="ap-text">${md(t)}</div>${usedNow ? `<p class="hint">${esc(c.name || 'This Spacefarer')} has used ${/^test flight/i.test(x.name) ? 'a Test Flight' : 'it'} this cycle; the others in the crew still can.</p>` : ''}<p class="ap-buy">${btn}${pageTag(x)}</p>${saidAt(`s:${x.id}`)}</article>`;
    };
    return `${head(s)}<div class="ap-stallbody">${f ? `<p>${img(art('faction', f.id), 'ap-svcbadge', '')} ${esc(f.name)} runs this Settlement.</p>` : ''}${!at ? '<p class="hint">These work while the ship is at a Settlement.</p>' : !c ? '<p class="hint">None of the crew’s sheets is yours to spend from.</p>' : ''}
      <div class="ap-wares">${list.map(row).join('')}</div><p class="hint">Fuel, repairs and modules are at the <a href="#/ap/market/hangar${q()}">Hangar</a>; crafting is at the Scrapyard, under each shop’s Craft buttons.</p></div>`;
  }
  function hangarStall(c) {
    const s = STALLS[2], vv = vNow(); if (!vv) return `${head(s)}<div class="ap-stallbody"><p class="hint">The Hangar works on a voyage’s ship. Open the Market from a voyage at a Settlement, or look at the modules in the <a href="#/ap/shipyard">Shipyard</a>.</p></div>`;
    if (!at) return `${head(s)}<div class="ap-stallbody"><p class="hint">The ship isn’t at a Settlement, so there’s no Hangar here. In open space you can still repair with Scraps on the voyage page.</p></div>`;
    return `${head(s)}<div class="ap-stallbody">${casino ? '<p class="hint">The casino has no Hangar.</p>' : baseWhy(c) ? `<p class="warn">${esc(baseWhy(c))}</p>` : barred(c) ? '<p class="warn">You can’t use the Hangar until the bounty is paid off.</p>' : hangarView(vv, c || (book.mine(vv) ? { id: 'purse', name: 'The crew purse', serum: 0, scraps: 0, ...(vv.d.purse || {}), exp: 0 } : null), { purse: !!vv && book.mine(vv) })}${!c && book.mine(vv) ? '<p class="hint">No Spacefarer of yours is aboard: the crew purse pays here.</p>' : ''}${CM.warpHint() ? `<p class="hint">${esc(CM.warpHint())}</p>` : ''}${book.mine(vv) ? '' : '<p class="hint">You pay from your own sheet; the change to the ship goes to whoever runs the voyage, and shows once their page has taken it.</p>'}</div>`;
  }

  // the weapon wall: what's under the pointer comes from the wall's hit picture (each weapon painted in its own number)
  const hits = {};
  function hitAt(fig, e) {
    const w = AP.art.find(a => a.id === fig.dataset.wall), m = hits[w.id]; if (!m) return -1;
    const r = fig.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * m.w), y = Math.floor((e.clientY - r.top) / r.height * m.h);
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) return -1;
    const at = (xx, yy) => (xx < 0 || yy < 0 || xx >= m.w || yy >= m.h ? 0 : m.px[(yy * m.w + xx) * 4]);
    if (at(x, y)) return at(x, y) - 1;
    const near = {}; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const n = at(x + dx, y + dy); if (n) near[n] = (near[n] || 0) + 1; }      // the light details inside a weapon
    const best = Object.entries(near).sort((a, b) => b[1] - a[1])[0]; if (best) return Number(best[0]) - 1;
    const px = (x / m.w) * 100, py = (y / m.h) * 100, boxes = w.spots.map((s, i) => ({ i, a: s.w * s.h, in: px >= s.x && px <= s.x + s.w && py >= s.y && py <= s.y + s.h })).filter(s => s.in);
    return boxes.length ? boxes.sort((a, b) => a.a - b.a)[0].i : -1;      // else the smallest box it's in
  }
  function loadHits() {
    for (const w of AP.art.filter(a => a.set === 'wall')) if (!hits[w.id] && w.hit) {
      const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0); hits[w.id] = { w: im.width, h: im.height, px: cx.getImageData(0, 0, im.width, im.height).data }; }; im.src = w.hit;
    }
  }
  function hover(fig, i, e) {
    fig.querySelectorAll('.ap-spot').forEach(b => b.classList.toggle('on', +b.dataset.spot === i));
    const tip = fig.querySelector('.ap-tip'), b = fig.querySelector(`.ap-spot[data-spot="${i}"]`), g = b && get('gear', b.dataset.g);
    fig.classList.toggle('pointing', !!g); if (!g) { tip.hidden = true; return; }
    tip.innerHTML = `<b>${esc(g.name)}</b>${dmg(g)}<span>${esc(cost(g.cost))}</span><small>${esc(brief(g.text, 110))}</small>`; tip.hidden = false;
    // beside the weapon, never over it: below its box, or above when there's no room below
    const W = fig.clientWidth, H = fig.clientHeight, th = tip.offsetHeight, x = Math.min(Math.max(b.offsetLeft, 8), W - tip.offsetWidth - 8);
    const below = b.offsetTop + b.offsetHeight + 10, y = below + th <= H ? below : Math.max(8, b.offsetTop - th - 10);
    tip.style.left = `${x}px`; tip.style.top = `${y}px`;
  }
  function pin(gid) {
    pinned = gid; const box = root.querySelector('[data-pinned]'), g = get('gear', gid); if (!box || !g) return; const c = me(), live = isLive();
    root.querySelectorAll('.ap-spot').forEach(b => b.classList.toggle('pick', b.dataset.g === gid));
    box.innerHTML = `<article class="ap-ware big ${sold(g) ? '' : 'off'}"><h3><a href="#/ap/gear/${g.id}">${esc(g.name)}</a></h3><p class="ap-price">${dmg(g)}<span>${esc(cost(g.cost))}</span></p>
      <div class="ap-text">${md(g.text)}</div>${g.where && !/^any settlement$/i.test(g.where) ? `<p class="ap-where">${sold(g) ? 'Sold here' : esc(notSoldWhy(g, faction, { casino, renown: Number(vNow()?.d.renown) || 0 }))}</p>` : ''}
      <p class="ap-buy">${live && sold(g) ? buttons(shop, g, c) : ''}${pageTag(g)}</p>${saidAt(`g:${g.id}`)}</article>`;
  }

  // buying, crafting, selling, services and the Hangar
  /** Says what happened, in the page beside the thing it was about (key 'g:<gear>' or 's:<service>') and in a toast. */
  const tell = (text, bad = false, key = '', link = '', linkText = '') => { said = { text, bad, at: key, link, linkText }; draw(); toast(text, bad); };
  let key = '';      // the shelf the click was on, for tell()
  const say = m => tell(m, true, key);
  function journal(text) {
    const vv = book.get(v.id), d = vv.d;
    if (book.mine(vv)) book.put({ id: vv.id, kind: 'a', see: seeOf(vv), d: { ...d, log: [...(d.log || []), { c: d.cycle || 0, s: d.s || 0, h: d.at || 0, text, at: Date.now() }].slice(-400) } });
    else book.put({ id: newId(), kind: 'a', see: seeOf(vv), d: { g: 'astroprisma', t: 'note', sys: 1, v: vv.id, text, c: d.cycle || 0 } });
  }
  /** Puts a piece of gear where it belongs: a free weapon, memory or cybertech slot, else the inventory (8 slots; same things stack). */
  function stow(c, g, slot = true) {
    if (slot && ['ranged', 'melee'].includes(g.kind) && c.weapons.filter(w => w.id).length < 2) { c.weapons = [...c.weapons.filter(w => w.id), { id: g.id, name: g.name, mods: [] }]; return 'equipped'; }
    if (slot && ['hack', 'master', 'drone'].includes(g.kind) && c.memory.filter(Boolean).length < memorySlots(c) && !c.memory.includes(g.id)) { c.memory = [...c.memory.filter(Boolean), g.id]; return 'in a memory slot'; }
    if (slot && g.kind === 'cyber' && c.cyber.filter(Boolean).length < 6 && !c.cyber.includes(g.id)) { c.cyber = [...c.cyber.filter(Boolean), g.id]; return 'installed'; }
    return addInv(c, g) ? 'in the inventory' : null;
  }
  function spend(c, price) {
    for (const [k, n] of Object.entries(price)) if ((Number(c[k]) || 0) < n) return `${c.name || 'That Spacefarer'} has ${Number(c[k]) || 0} ${MONEY[k] || k}, and it costs ${n}.`;
    for (const [k, n] of Object.entries(price)) c[k] = (Number(c[k]) || 0) - n; return '';
  }
  function act(x) {
    key = ''; const c0 = me(); if (!c0 || !at) return say(at ? 'Pick who is shopping first.' : 'The ship isn’t at a Settlement.'); if (barred(c0)) return say('You can’t trade here until the bounty is paid off.'); const c = JSON.parse(JSON.stringify(c0)), owner = c0.owner;
    const done = text => { save(c, owner); journal(text); tell(text, false, key); };
    if (x.buy || x.craft) {
      const g = get('gear', x.buy || x.craft); if (!g) return; key = `g:${g.id}`; if (!sold(g)) return say(notSoldWhy(g, casino ? '' : faction, { casino, renown: Number(vNow()?.d.renown) || 0 }));
      const price = x.craft ? { scraps: Number(g.cost.serum) } : Object.fromEntries(Object.entries(g.cost || {}).map(([k, n]) => [k, Number(n) || 0]).filter(([, n]) => n));
      if (!x.craft && price.serum && v0) price.serum = BN.serumAt(vNow() || v0, v0.d.s || 0, shipAt, price.serum);      // an ISF alliance at your own Settlement
      // the crew purse pays (from the runner's page): its Serum and Scraps first, the rest from the shopper's sheet
      const vv0 = vNow() || v0, fromPurse = usePurse && !x.craft && vv0 && book.mine(vv0); let purse2 = null;
      if (fromPurse) { const p = { serum: 0, scraps: 0, ...(vv0.d.purse || {}) }, rest = { ...price }; purse2 = { ...p }; for (const k of ['serum', 'scraps']) if (rest[k]) { const n = Math.min(p[k], rest[k]); purse2[k] -= n; rest[k] -= n; if (!rest[k]) delete rest[k]; }
        const why0 = spend(c, rest); if (why0) return say(`${why0} (The crew purse has ${p.serum} Serum and ${p.scraps} Scraps.)`); }
      else { const why = spend(c, price); if (why) return say(why); }
      const first = x.craft && !(c.crafted || []).includes(g.id); if (x.craft) { c.crafted = [...(c.crafted || []), g.id]; if (first) c.exp += 1; }
      const put = stow(c, g); if (!put) return say(`Nothing was ${x.craft ? 'crafted' : 'bought'}: ${c0.name || 'that Spacefarer'}’s inventory is full (8 slots). Sell, dismantle or drop something first.`);
      if (purse2) { const vv = book.get(vv0.id); book.put({ id: vv.id, kind: 'a', see: seeOf(vv), d: { ...vv.d, purse: purse2 } }); }
      return done(`${c.name || 'A Spacefarer'} ${x.craft ? 'crafted' : 'bought'} ${g.name} (${cost(price)}${purse2 ? ', paid from the crew purse as far as it went' : ''})${first ? ', +1 EXP for crafting it the first time' : ''}: ${put}.`);
    }
    const i = Number(x.sell ?? x.dismantle ?? x.install), it = c.inv[i], g = it && gearOf(it); if (!g) return;
    const take = () => { it.n -= 1; if (it.n < 1) c.inv.splice(i, 1); };
    if (x.install !== undefined) {
      if (c.cyber.filter(Boolean).length >= 6) return say('All 6 cybertech slots are taken.'); if (c.cyber.includes(g.id)) return say(`${g.name} is already installed: each implant only once.`);
      const xp = v0 ? BN.implantExp(vNow() || v0, g.id) : Number(g.cost?.exp) || 0, why = spend(c, { exp: xp }); if (why) return say(why);      // a Synth Arch alliance: fewer EXP
      take(); c.cyber = [...c.cyber.filter(Boolean), g.id]; return done(`${c.name || 'A Spacefarer'} had ${g.name} installed at the Wiredoc (${xp} EXP).`);
    }
    if (x.sell !== undefined) { const sa = sellsAt(g, casino ? '' : faction, c, { casino }); if (!sa.ok) return say(sa.why || (casino ? `The Lounge buys only narcobiotics and Contraband Packages.` : `${g.name} is sold only at ${sellWords(g)}.`)); take(); c.serum += sa.price; return done(`${c.name || 'A Spacefarer'} sold ${g.name} for ${sa.price} Serum.`); }
    const n = half(g.cost); take(); c.scraps += n;
    return done(`${c.name || 'A Spacefarer'} dismantled ${g.name} for ${n} Scraps.`);
  }
  function service(b) {
    const c0 = me(), s = get('services', b.dataset.svc); key = `s:${b.dataset.svc}`; if (!s) return; if (!c0 || !at) return say(at ? 'None of the crew’s sheets is yours to spend from.' : 'The ship isn’t at a Settlement.');
    const c = JSON.parse(JSON.stringify(c0)), vv = vNow(), cyc = Number(vv?.d.cycle) || 0, f = AP.factions.find(y => y.id === faction);
    const done = (text, mark = {}, link = '') => { c.svc = { ...(c.svc || {}), ...mark }; if (/once per cycle/i.test(s.text || '')) c.svc[svcKey(s)] = cyc; save(c, c0.owner); journal(text); tell(text, false, key, link, link ? 'Go to the fight on the voyage page' : ''); };
    if (/once per cycle/i.test(s.text || '') && c.svc?.[svcKey(s)] === cyc) return say(`${c.name || 'This Spacefarer'} has already used ${/^test flight/i.test(s.name) ? 'a Test Flight' : s.name} this cycle.`);
    const price = Object.fromEntries(Object.entries(s.cost || {}).map(([k, n]) => [k, Number(n) || 0]).filter(([, n]) => n));
    if (b.dataset.do === 'cyber') {      // the terminal opens a Cybersphere run on the voyage (expand.js pays the Energy, once a cycle for the crew)
      if (!vv) return say('Open the Market from a voyage first.');
      const logLine = (v2, text) => [...(v2.d.log || []), { c: v2.d.cycle || 0, s: v2.d.s || 0, h: v2.d.at || 0, text, at: Date.now() }].slice(-400);
      let sent = '';
      const r = EX.exDo(vv, { k: 'cyin', who: c0.id, terminal: true }, { runs: book.mine(vv), sheets: buyers(), saveSheet: c2 => save(c2, c2.owner), atSettlement: true, logLine,
        put: f => { const now = book.get(vv.id); book.put({ id: now.id, kind: 'a', see: seeOf(now), d: { ...now.d, ...f } }); sent = 'in'; },
        act: (op, text) => { import('./table.js').then(m => m.sendAct(vv, op, text)); sent = 'sent'; }, toast: (m, bad) => { if (bad) say(m); } });
      if (!sent) return; tell(sent === 'in' ? `${c0.name || 'A Spacefarer'} logged into the Cybersphere at the terminal. The network is on the voyage page.` : `${c0.name || 'A Spacefarer'} logs in at the terminal: sent to the ship.`, false, key, `#/ap/v/${vv.id}`, 'Go to the Cybersphere');
      return r;
    }
    if (b.dataset.do === 'bounty') { const pts = Math.max(1, Math.min(-(c.favor[faction] || 0), Number(root.querySelector('[data-bountyn]')?.value) || 0)); const why = spend(c, { serum: pts * (Number(s.cost.serum) || 0) }); if (why) return say(why); c.favor[faction] += pts; return done(`${c.name || 'A Spacefarer'} paid off ${pts} point${pts === 1 ? '' : 's'} of bounty with ${f?.name || 'the Settlement'} (${pts * s.cost.serum} Serum): Favor ${c.favor[faction]}.`); }
    if (b.dataset.do === 'heal') { const was = c.hp; c.hp = 20; return done(`${c.name || 'A Spacefarer'} was healed at the Wiredoc: Health ${was} → 20.`); }
    const why = spend(c, price); if (why) return say(why);
    if (b.dataset.do === 'roll') { const k = b.dataset.stat, mine = statOf(c, k), r = challenge(mine, 0), after = r.win ? /success[,:]?\s*([^.]*)/i.exec(s.text || '')?.[1] : /failure[,:]?\s*([^.]*)/i.exec(s.text || '')?.[1];
      return done(`${c.name || 'A Spacefarer'} tried ${s.name}${cost(price) ? ` (paid ${cost(price)})` : ''}: ${STATS[k]} roll ${r.a} + ${mine} = ${r.a + mine} against ${r.b}. ${r.win ? `Success${after ? `: ${after.trim()}` : ''}.` : `Failure${after ? `: ${after.trim()}` : r.a + mine === r.b ? ' (a tie fails)' : ''}; nothing gained this time.`}`, r.win ? { [`won-${s.id}`.slice(0, 40)]: cyc } : {}); }
    if (b.dataset.do === 'sim') {
      const foe = get('enemies', root.querySelector(`[data-simfoe="${s.id}"]`)?.value); if (!foe) return say('Pick the enemy to fight in the sim.'); if (vv?.d.fight?.on && !vv.d.fight.sim) return say('Finish the voyage’s fight first.'); if (vv?.d.fight?.on) return say('A Combat Sim is running already: finish it on the voyage page before starting another.');
      import('./table.js').then(t => t.sendAct(vv, { op: 'fight', do: 'start', refs: [foe.id], sim: true, by: c.id }, `${c.name || 'A Spacefarer'} started a Combat Sim against ${foe.name}.`));
      return done(`${c.name || 'A Spacefarer'} started a Combat Sim against ${foe.name}${cost(price) ? ` (paid ${cost(price)})` : ''}: a practice fight on the voyage page. Nobody can die in it, items used aren’t spent, and Health and Energy go back to what they were afterwards (${c.hp} Health, ${c.energy} Energy).`, {}, `#/ap/v/${vv.id}`); }
    return done(`${c.name || 'A Spacefarer'} used ${s.name} (${cost(price)}).`);
  }
  function hangar(b) {
    const vv = vNow(), c0 = me(); if (!vv || !at) return; if (c0 && barred(c0)) return say('You can’t use the Hangar until the bounty is paid off.');
    key = '';
    if (b.dataset.hgpurse) {      // the crew purse pays, from the captain's page only (as on the voyage page)
      if (!book.mine(vv)) return say('Only the captain can pay from the crew purse.');
      const p = { serum: 0, scraps: 0, ...(vv.d.purse || {}) }, r = hangarOp(vv.d.ship, { k: 'hyperlight' }, { name: 'the crew purse', ...p, exp: 0 }); if (r.why) return say(r.why);
      book.put({ id: vv.id, kind: 'a', see: seeOf(vv), d: { ...vv.d, ship: r.ship, purse: { ...p, serum: r.c.serum, scraps: r.c.scraps }, log: [...(vv.d.log || []), { c: vv.d.cycle || 0, s: vv.d.s || 0, h: vv.d.at || 0, text: r.text, at: Date.now() }].slice(-400) } });
      return tell(r.text);
    }
    // a game master (or captain) with no Spacefarer of their own aboard pays from the crew purse
    const pp = !c0 && book.mine(vv) ? { id: 'purse', name: 'the crew purse', serum: 0, scraps: 0, ...(vv.d.purse || {}), exp: 0 } : null;
    const op = hangarAsk(b, root), r = hangarOp(vv.d.ship, op, c0 || pp); if (r.why) return say(pp ? `${r.why} (No Spacefarer of yours is aboard, so the crew purse pays: ${pp.scraps} Scraps, ${pp.serum} Serum.)` : r.why);
    if (r.c && c0) save(r.c, c0.owner);
    if (book.mine(vv)) book.put({ id: vv.id, kind: 'a', see: seeOf(vv), d: { ...vv.d, ship: r.ship, ...(pp && r.c ? { purse: { ...(vv.d.purse || {}), serum: r.c.serum, scraps: r.c.scraps } } : {}), log: [...(vv.d.log || []), { c: vv.d.cycle || 0, s: vv.d.s || 0, h: vv.d.at || 0, text: r.text, at: Date.now() }].slice(-400) } });
    else import('./table.js').then(t => t.sendAct(vv, { op: 'hangar', do: op, paid: c0?.id || '' }, r.text));
    tell(book.mine(vv) ? r.text : `${r.text} (sent to ${nameOf(vv.owner)}: the ship changes once their page takes it)`);
  }

  root.addEventListener('change', e => {
    if (e.target.matches('[data-buyer]')) { buyer = e.target.value; sessionStorage.setItem('ap.buyer', buyer); draw(); }
    if (e.target.matches('[data-usepurse]')) { usePurse = e.target.checked; return; }
    if (e.target.matches('[data-faction]')) { faction = e.target.value; draw(); }
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); const fig = e.target.closest('.ap-wall');
    if (b?.dataset.spot !== undefined) { pin(b.dataset.g); return; }
    if (fig && !b) { const i = hitAt(fig, e); const s = fig.querySelector(`.ap-spot[data-spot="${i}"]`); if (s) { pin(s.dataset.g); } return; }
    if (!b || b.disabled) return;
    const doIt = b.dataset.hg ? () => hangar(b) : b.dataset.svc ? () => service(b) : (b.dataset.buy || b.dataset.craft || b.dataset.sell !== undefined || b.dataset.dismantle !== undefined || b.dataset.install !== undefined) ? () => act(b.dataset) : null;
    if (!doIt) return; b.disabled = true;      // one tap, one purchase: the page is drawn again after it
    try { doIt(); } finally { if (b.isConnected) b.disabled = false; }
  });
  root.addEventListener('pointermove', e => { const fig = e.target.closest('.ap-wall'); if (fig) hover(fig, hitAt(fig, e), e); });
  root.addEventListener('pointerleave', e => { if (e.target.matches?.('.ap-wall')) hover(e.target, -1); }, true);
  root.addEventListener('focusin', e => { const b = e.target.closest('.ap-spot'); if (b) hover(b.closest('.ap-wall'), +b.dataset.spot); });
  if (v) { const at0 = location.hash, stop = book.listen(() => { if (location.hash !== at0 || !root.isConnected) return stop(); if (shop.id === 'hangar') draw(); }); }
  loadHits(); draw();
}
