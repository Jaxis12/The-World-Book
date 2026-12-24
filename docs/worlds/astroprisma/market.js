// The market: a Settlement's shops, one for each kind of gear, each dressed like its chapter of the core book (weapons in red,
// white and black; hacks and drones in greens; cybertech in teal; equipment in yellow). From a voyage at a Settlement
// (#/ap/market/<shop>?v=<voyage>&h=<hex>) a Spacefarer of the crew can buy (Trading Hub, p.61), craft or dismantle
// (Scrapyard, p.62), install cybertech (Wiredoc, p.61) and sell; each sale goes in the voyage's journal. Without a voyage
// the shops can be looked through. A new kind of gear is one more entry in SHOPS; the look is ap.css ("the shops") and ap-shop.css.
// Beside the gear shops: Sell (everything carried, quest items and contraband too), Services (the Settlement's other services from
// the pack) and the Hangar (starship.js). Only while the ship is at the Settlement; a crew member's Hangar change goes to the runner
// as an act ({ op: 'hangar', do }, applied with starship.js hangarOp), a runner's straight into the voyage.
import { esc } from '../../js/shared/text.js';
import { book, newId } from '../../js/shared/saved.js';
import { AP, get, md, cost, pageTag, brief, STATS, MONEY } from './data.js';
import { art, img, cardFor, cardHtml } from './art.js';
import { one, save, memorySlots, addInv, statOf, toast } from './crew.js';
import { crewOf, seeOf, found } from './voyage.js';
import { hangarView, hangarOp, hangarAsk } from './starship.js';
import { challenge } from './dice.js';

/** The shops: which kinds of gear each sells. `craft`: what the Scrapyard can make of them (p.62). */
export const SHOPS = [
  { id: 'weapons', name: 'Weapons', kinds: ['ranged', 'melee'], craft: true, blurb: 'Ranged and melee weapons. Point at one on the wall to see it.' },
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
/** Whether a Settlement of faction f sells g: "Any Settlement", or that faction's Settlements. Without a faction: all.
 *  A place that isn't a Settlement ("Cloud IX Casino", "Tile 31 only") sells it there only. */
export function soldAt(g, f) {
  const w = String(g.where || '');
  if (!w || /any settlement|settlement hangar/i.test(w)) return true;
  if (!/settlement/i.test(w)) return false;
  return !f || !!FACTION_WORDS[f]?.test(w);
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
export function sellsAt(g, f, c) {
  const price = sellPrice(g); if (!g || !price) return { ok: false, price: 0, extra: 0 };
  const w = sellWords(g); if (soldAt({ where: w }, f)) return { ok: true, price, extra: 0 };
  const l = licence(c), kindWord = (GEAR_KIND[g.kind] || g.kind || '').toLowerCase();
  if (l && l.f && l.f === f && g.kind !== 'quest' && !(l.not && kindWord && l.not.includes(kindWord))) return { ok: true, price: price + l.extra, extra: l.extra };
  return { ok: false, price, extra: 0 };
}
const GEAR_KIND = { narco: 'narcobiotics', hack: 'hacks', drone: 'drones', mod: 'mods', armor: 'armor', cyber: 'cybertech' };
/** The faction a Settlement hex belongs to, from what was rolled there. */
export function factionOf(entry) {
  const words = [entry?.name, ...(entry?.steps || []).map(s => get('tables', s.table)?.rows[s.at]?.name || get('tables', s.table)?.rows[s.at]?.text)].join(' ');
  return Object.keys(FACTION_WORDS).find(f => FACTION_WORDS[f].test(words)) || '';
}
const forSale = (shop, all) => AP.gear.filter(g => shop.kinds.includes(g.kind) && (all || g.cost && Object.keys(g.cost).length)).sort((a, b) => (Number(a.cost?.serum) || 0) - (Number(b.cost?.serum) || 0) || a.name.localeCompare(b.name));
const dmg = g => (g.dmg ? `<b class="ap-dmg">${esc(g.dmg)}</b>` : '');

// ------------------------------------------------------------------ the page
export function marketView(id, params, site) {
  const shop = SHOPS.find(s => s.id === id) || STALLS.find(s => s.id === id) || SHOPS[0], vid = params?.get?.('v') || '', asked = Number(params?.get?.('h')) || 0;
  const v0 = vid ? book.get(vid) : null, shipAt = v0 ? Number(v0.d.at) || 0 : 0;
  const vNow = () => (vid ? book.get(vid) : null);
  const entryOf = v => (v ? v.d.hexes?.[`${v.d.s || 0}:${Number(v.d.at) || 0}`] : null);
  const where = v0 && entryOf(v0) ? found(entryOf(v0).steps || []) : null, at = where?.kind === 'settlement' ? entryOf(v0) : null;
  let faction = (at && factionOf(at)) || '', buyer = sessionStorage.getItem('ap.buyer') || '', pinned = '';
  site.setTitle(`${shop.name} · Market`); site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild;
  const v = v0;
  const buyers = () => (v ? crewOf(vNow() || v).map(ch => one(ch.id)).filter(Boolean) : []);
  const me = () => buyers().find(c => c.id === buyer) || buyers()[0] || null;
  const q = s => `?${new URLSearchParams(v ? { v: v.id } : {})}`.replace(/^\?$/, '') + (s || '');
  const barred = c => !!(faction && c && (Number(c.favor?.[faction]) || 0) < 0);
  const isLive = () => { const c = me(); return !!(v && at && c && !barred(c)); };

  function draw() {
    const c = me(), live = isLive(), f = AP.factions.find(x => x.id === faction), fname = f?.name;
    const stalls = [...SHOPS, ...STALLS].map(s => `<a href="#/ap/market/${s.id}${q()}" class="st-${s.id} ${s === shop ? 'on' : ''}">${esc(s.name)}</a>`).join('');
    root.innerHTML = `<section class="page ap ap-market">
      <p class="ap-crumb">${v ? `<a href="#/ap/v/${v.id}">${esc(v.d.name || 'Voyage')}</a> · ${at ? esc(where.name) : 'not at a Settlement'}` : '<a href="#/ap/gear">Gear</a> · the shops of a Settlement'}</p>
      <header class="ap-markethead">${f && art('banner', f.id) ? `<div class="ap-mbanner">${img(art('banner', f.id), '', `${f.name} banner`)}${img(art('faction', f.id), 'badge', `${f.name} badge`)}</div>` : ''}<h1>Market${fname ? ` <small>run by ${esc(fname)}</small>` : ''}</h1></header>
      ${v ? (at ? `<div class="ap-buyer"><label>Shopping <select data-buyer>${buyers().map(x => `<option value="${x.id}" ${x.id === c?.id ? 'selected' : ''}>${esc(x.name || 'A Spacefarer')}</option>`).join('')}</select></label>
          ${c ? `<span class="ap-purse"><b>${c.serum}</b> Serum <b>${c.scraps}</b> Scraps <b>${c.exp}</b> EXP</span>` : '<span class="hint">None of the crew’s sheets is yours to spend from.</span>'}
          <label>Run by <select data-faction><option value="">–</option>${AP.factions.map(x => `<option value="${x.id}" ${x.id === faction ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></div>
          ${barred(c) ? `<p class="warn">${esc(c.name || 'This Spacefarer')} has Favor ${c.favor[faction]} with ${esc(fname)}: with negative Favor you can’t trade here. Pay off the bounty under <a href="#/ap/market/services${q()}">Services</a>.</p>` : ''}
          <p class="hint">Selling: half the marked cost, rounding up (p.61).${fname ? ` Things only some factions sell are shown for ${esc(fname)}.` : ' Pick who runs this Settlement to see what only they sell.'}</p>`
        : `<p class="hint">The ship isn’t at a Settlement${asked && asked !== shipAt ? ` (it’s at hex ${shipAt})` : ''}. Move to one to buy and sell; until then you can look around.</p>`)
        : '<p class="hint">Looking around. To buy, open the market from a voyage while the ship is at a Settlement.</p>'}
      <nav class="ap-stalls">${stalls}</nav>
      <div class="ap-stall st-${shop.id}">${shop.id === 'sell' ? sellStall(c, live) : shop.id === 'services' ? servicesStall(c) : shop.id === 'hangar' ? hangarStall(c) : stall(shop, c, live)}</div></section>`;
    if (pinned) pin(pinned);
  }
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
      ${walls.length ? '<div class="ap-pinned" data-pinned><p class="hint">Click a weapon to buy it or read all of it.</p></div>' : ''}
      ${rest.length ? `${walls.length ? '<h2 class="ap-group">More weapons</h2>' : ''}<div class="ap-wares">${rest.map(g => card(s, g, c, live)).join('')}</div>` : ''}
      ${live ? sellHtml(s, c) : ''}</div></div>`;
  }
  function card(s, g, c, live) {
    const ok = soldAt(g, faction), title = s.id === 'net' ? `${g.kind === 'drone' ? 'DRONE' : 'HACK'}_${g.name.replace(/^(hack|drone)[_ ]/i, '').replace(/\s+/g, '_')}` : g.name;
    return `<article class="ap-ware ${ok ? '' : 'off'}" data-g="${g.id}"><h3><a href="#/ap/gear/${g.id}">${esc(title)}</a>${s.id === 'net' ? '<i aria-hidden="true">_ □ ×</i>' : ''}</h3>${cardHtml(cardFor({ gear: g.id }))}
      <p class="ap-price">${dmg(g)}${g.cost ? `<span>${esc(cost(g.cost))}</span>` : ''}${g.maker ? `<small>${esc(g.maker)}</small>` : ''}</p>
      <p>${esc(brief(g.text, 170))}</p>
      ${g.where && !/^any settlement$/i.test(g.where) ? `<p class="ap-where">${ok ? 'Sold' : 'Only sold'} at ${esc(g.where)}</p>` : ''}
      <p class="ap-buy">${live && ok ? buttons(s, g, c) : ''}${pageTag(g)}</p></article>`;
  }
  const short = (c, price) => !!price && Object.entries(price).some(([k, n]) => (Number(c?.[k]) || 0) < (Number(n) || 0));
  const buttons = (s, g, c) => `${g.cost && Object.keys(g.cost).length ? `<button type="button" class="btn small primary" data-buy="${g.id}" ${short(c, g.cost) ? 'disabled title="Not enough to pay for it"' : ''}>Buy</button>` : ''}${crafts(s, g) ? `<button type="button" class="btn small" data-craft="${g.id}" title="Scrapyard: Scraps equal to its Serum cost" ${short(c, { scraps: g.cost.serum }) ? 'disabled' : ''}>Craft (${g.cost.serum} Scraps)</button>` : ''}`;
  /** One row of the things carried, with what can be done with it here. */
  const sellRow = (c, x, s) => { const sa = sellsAt(x.g, faction, c), shopOf = SHOPS.find(y => y.kinds.includes(x.g.kind));
    return `<li><span>${esc(x.g.name)}${x.n > 1 ? ` ×${x.n}` : ''}</span>
      ${x.g.kind === 'cyber' ? `<button type="button" class="btn small primary" data-install="${x.i}" ${short(c, { exp: Number(x.g.cost?.exp) || 0 }) ? 'disabled' : ''}>Install (${Number(x.g.cost?.exp) || 0} EXP)</button>` : ''}
      ${sa.ok ? `<button type="button" class="btn small" data-sell="${x.i}">Sell (${sa.price} Serum${sa.extra ? `, ${sa.extra} of it for the licence` : ''})</button>` : sa.price ? `<small class="hint">sold only at ${esc(sellWords(x.g) || 'other Settlements')}</small>` : '<small class="hint">nobody buys this</small>'}
      ${shopOf && crafts(shopOf, x.g) ? `<button type="button" class="btn small" data-dismantle="${x.i}">Dismantle (${half(x.g.cost)} Scraps)</button>` : ''}</li>`; };
  const carried = c => c.inv.map((x, i) => ({ ...x, i, g: get('gear', x.id) })).filter(x => x.g);
  function sellHtml(s, c) {
    const mine = carried(c).filter(x => s.kinds.includes(x.g.kind));
    return `<div class="ap-sell"><h2 class="ap-group">${esc(c.name || 'Your')}’s things to sell${s.id === 'cyber' ? ' or install' : ''}</h2>${mine.length ? `<ul>${mine.map(x => sellRow(c, x, s)).join('')}</ul>` : `<p class="hint">Nothing of this kind in the inventory. Equipped weapons, slotted hacks and installed cybertech are taken off on the sheet first. <a href="#/ap/market/sell${q()}">Everything you carry</a></p>`}</div>`;
  }
  function sellStall(c, live) {
    const s = STALLS[0]; if (!live) return `${head(s)}<div class="ap-stallbody"><p class="hint">${c && barred(c) ? 'You can’t trade here until the bounty is paid off.' : 'Selling works while the ship is at a Settlement and you shop as one of its crew.'}</p></div>`;
    const all = carried(c), loose = c.inv.filter(x => !get('gear', x.id));
    return `${head(s)}<div class="ap-stallbody"><div class="ap-sell"><h2 class="ap-group">${esc(c.name || 'Your')}’s inventory</h2>${all.length ? `<ul>${all.map(x => sellRow(c, x)).join('')}</ul>` : '<p class="hint">Nothing to sell.</p>'}
      ${loose.length ? `<p class="hint">Not from the book, so priced at the table: ${esc(loose.map(x => x.name).join(', '))}.</p>` : ''}
      <p class="hint">Things in the ship’s Cargo Hold are sold from an inventory: move them back on the voyage page first. Equipped and installed gear comes off on the <a href="#/ap/crew/${c.id}">sheet</a>.</p></div></div>`;
  }
  // ---- services: each of the pack's services, with a button where it changes numbers
  const svcKey = s => s.name.split(':')[0].trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  function servicesStall(c) {
    const s = STALLS[1], vv = vNow(), cyc = Number(vv?.d.cycle) || 0, f = AP.factions.find(x => x.id === faction);
    const list = AP.services.filter(x => !/^hangar/i.test(x.id) && !/hangar/i.test(x.name) && !/^(trading-hub|scrapyard)/.test(x.id));
    const row = x => {
      const t = String(x.text || ''), once = /once per cycle/i.test(t), usedNow = once && c && c.svc?.[svcKey(x)] === cyc, stat = /ROLL (VIGOR|GRACE|MIND|TECH|VIG|GRA|MIN|TEC)\b/i.exec(t)?.[1];
      const statK = stat && ({ VIGOR: 'vig', GRACE: 'gra', MIND: 'min', TECH: 'tec' }[stat.toUpperCase()] || stat.toLowerCase().slice(0, 3));
      let btn = '';
      if (!at || !c) btn = '';
      else if (/negative/i.test(t) && /favor/i.test(t) && x.cost?.serum) btn = f && (c.favor[faction] || 0) < 0 ? `<label class="ap-num"><span>Points</span><input type="number" data-bountyn min="1" max="${-c.favor[faction]}" value="${-c.favor[faction]}"></label><button type="button" class="btn small primary" data-svc="${x.id}" data-do="bounty">Pay ${x.cost.serum} Serum a point</button>` : `<small class="hint">${f ? `${esc(c.name || 'You')} has no bounty with ${esc(f.name)}.` : 'Pick who runs this Settlement first.'}</small>`;
      else if (/fully restored/i.test(t) && /health/i.test(t)) btn = c.hp < 20 ? `<button type="button" class="btn small primary" data-svc="${x.id}" data-do="heal">Heal ${esc(c.name || '')} to 20</button>` : '<small class="hint">Health is full.</small>';
      else if (statK) btn = `<button type="button" class="btn small primary" data-svc="${x.id}" data-do="roll" data-stat="${statK}" ${usedNow ? 'disabled title="Once per cycle"' : ''}>${esc(STATS[statK])} roll${x.cost && cost(x.cost) ? ` (${esc(cost(x.cost))})` : ''}</button>`;
      else if (x.cost && cost(x.cost) && once) btn = `<button type="button" class="btn small primary" data-svc="${x.id}" data-do="pay" ${usedNow ? 'disabled title="Once per cycle"' : ''}>Use it (${esc(cost(x.cost))})</button>`;
      else if (/hire|crew/i.test(`${x.id} ${x.name}`) && v) btn = `<a class="btn small" href="#/ap/v/${v.id}">Hire on the voyage page</a>`;
      else if (/headquarters|mission/i.test(`${x.id} ${t}`) && f) btn = `<a class="btn small" href="#/ap/factions/${f.id}">${esc(f.name)}: missions and events</a>`;
      else if (/cybertech/i.test(`${x.id} ${x.name}`)) btn = `<a class="btn small" href="#/ap/market/cyber${q()}">To the Cybertech stall</a>`;
      else if (/npc generator/i.test(t)) { const npc = AP.tables.filter(y => y.group === 'npc'); btn = npc.length ? `<a class="btn small" href="#/ap/tables/${npc[0].id}">Roll on the NPC tables</a>` : ''; }
      return `<article class="ap-ware ap-svc"><h3>${esc(x.name)}</h3>${x.cost && cost(x.cost) ? `<p class="ap-price"><span>${esc(cost(x.cost))}</span></p>` : ''}<div class="ap-text">${md(t)}</div>${usedNow ? '<p class="hint">Used this cycle.</p>' : ''}<p class="ap-buy">${btn}${pageTag(x)}</p></article>`;
    };
    return `${head(s)}<div class="ap-stallbody">${f ? `<p>${img(art('faction', f.id), 'ap-svcbadge', '')} ${esc(f.name)} runs this Settlement.</p>` : ''}${!at ? '<p class="hint">These work while the ship is at a Settlement.</p>' : !c ? '<p class="hint">None of the crew’s sheets is yours to spend from.</p>' : ''}
      <div class="ap-wares">${list.map(row).join('')}</div><p class="hint">Fuel, repairs and modules are at the <a href="#/ap/market/hangar${q()}">Hangar</a>; crafting is at the Scrapyard, under each shop’s Craft buttons.</p></div>`;
  }
  function hangarStall(c) {
    const s = STALLS[2], vv = vNow(); if (!vv) return `${head(s)}<div class="ap-stallbody"><p class="hint">The Hangar works on a voyage’s ship. Open the Market from a voyage at a Settlement, or look at the modules in the <a href="#/ap/shipyard">Shipyard</a>.</p></div>`;
    if (!at) return `${head(s)}<div class="ap-stallbody"><p class="hint">The ship isn’t at a Settlement, so there’s no Hangar here. In open space you can still repair with Scraps on the voyage page.</p></div>`;
    return `${head(s)}<div class="ap-stallbody">${barred(c) ? '<p class="warn">You can’t use the Hangar until the bounty is paid off.</p>' : hangarView(vv, c)}${book.mine(vv) ? '' : '<p class="hint">You pay from your own sheet; the change to the ship goes to whoever runs the voyage, and shows once their page has taken it.</p>'}</div>`;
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
    box.innerHTML = `<article class="ap-ware big ${soldAt(g, faction) ? '' : 'off'}"><h3><a href="#/ap/gear/${g.id}">${esc(g.name)}</a></h3><p class="ap-price">${dmg(g)}<span>${esc(cost(g.cost))}</span></p>
      <div class="ap-text">${md(g.text)}</div>${g.where && !/^any settlement$/i.test(g.where) ? `<p class="ap-where">${soldAt(g, faction) ? 'Sold' : 'Only sold'} at ${esc(g.where)}</p>` : ''}
      <p class="ap-buy">${live && soldAt(g, faction) ? buttons(shop, g, c) : ''}${pageTag(g)}</p></article>`;
  }

  // buying, crafting, selling, services and the Hangar
  const say = m => toast(m, true);
  function journal(text) {
    const vv = book.get(v.id), d = vv.d;
    if (book.mine(vv)) book.put({ id: vv.id, kind: 'a', see: seeOf(vv), d: { ...d, log: [...(d.log || []), { c: d.cycle || 0, s: d.s || 0, h: d.at || 0, text, at: Date.now() }].slice(-400) } });
    else book.put({ id: newId(), kind: 'a', see: seeOf(vv), d: { g: 'astroprisma', t: 'note', v: vv.id, text, c: d.cycle || 0 } });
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
    const c0 = me(); if (!c0 || !at) return; if (barred(c0)) return say('You can’t trade here until the bounty is paid off.'); const c = JSON.parse(JSON.stringify(c0)), owner = c0.owner;
    const done = text => { save(c, owner); journal(text); draw(); toast(text); };
    if (x.buy || x.craft) {
      const g = get('gear', x.buy || x.craft); if (!g) return; if (!soldAt(g, faction)) return say(`${g.name} is only sold at ${g.where}.`);
      const price = x.craft ? { scraps: Number(g.cost.serum) } : Object.fromEntries(Object.entries(g.cost || {}).map(([k, n]) => [k, Number(n) || 0]).filter(([, n]) => n));
      const why = spend(c, price); if (why) return say(why);
      const first = x.craft && !(c.crafted || []).includes(g.id); if (x.craft) { c.crafted = [...(c.crafted || []), g.id]; if (first) c.exp += 1; }
      const put = stow(c, g); if (!put) return say(`${c0.name || 'That Spacefarer'}’s inventory is full (8 slots): sell or drop something first.`);
      return done(`${c.name || 'A Spacefarer'} ${x.craft ? 'crafted' : 'bought'} ${g.name} (${cost(price)})${first ? ', +1 EXP for crafting it the first time' : ''}: ${put}.`);
    }
    const i = Number(x.sell ?? x.dismantle ?? x.install), it = c.inv[i], g = it && get('gear', it.id); if (!g) return;
    const take = () => { it.n -= 1; if (it.n < 1) c.inv.splice(i, 1); };
    if (x.install !== undefined) {
      if (c.cyber.filter(Boolean).length >= 6) return say('All 6 cybertech slots are taken.'); if (c.cyber.includes(g.id)) return say(`${g.name} is already installed: each implant only once.`);
      const why = spend(c, { exp: Number(g.cost?.exp) || 0 }); if (why) return say(why);
      take(); c.cyber = [...c.cyber.filter(Boolean), g.id]; return done(`${c.name || 'A Spacefarer'} had ${g.name} installed at the Wiredoc (${Number(g.cost?.exp) || 0} EXP).`);
    }
    if (x.sell !== undefined) { const sa = sellsAt(g, faction, c); if (!sa.ok) return say(`${g.name} is sold only at ${sellWords(g)}.`); take(); c.serum += sa.price; return done(`${c.name || 'A Spacefarer'} sold ${g.name} for ${sa.price} Serum.`); }
    const n = half(g.cost); take(); c.scraps += n;
    return done(`${c.name || 'A Spacefarer'} dismantled ${g.name} for ${n} Scraps.`);
  }
  function service(b) {
    const c0 = me(), s = get('services', b.dataset.svc); if (!c0 || !at || !s) return; const c = JSON.parse(JSON.stringify(c0)), vv = vNow(), cyc = Number(vv?.d.cycle) || 0, f = AP.factions.find(y => y.id === faction);
    const done = text => { c.svc = { ...(c.svc || {}) }; if (/once per cycle/i.test(s.text || '')) c.svc[svcKey(s)] = cyc; save(c, c0.owner); journal(text); draw(); toast(text); };
    const price = Object.fromEntries(Object.entries(s.cost || {}).map(([k, n]) => [k, Number(n) || 0]).filter(([, n]) => n));
    if (b.dataset.do === 'bounty') { const pts = Math.max(1, Math.min(-(c.favor[faction] || 0), Number(root.querySelector('[data-bountyn]')?.value) || 0)); const why = spend(c, { serum: pts * (Number(s.cost.serum) || 0) }); if (why) return say(why); c.favor[faction] += pts; return done(`${c.name || 'A Spacefarer'} paid off ${pts} point${pts === 1 ? '' : 's'} of bounty with ${f?.name || 'the Settlement'} (${pts * s.cost.serum} Serum): Favor ${c.favor[faction]}.`); }
    if (b.dataset.do === 'heal') { const was = c.hp; c.hp = 20; return done(`${c.name || 'A Spacefarer'} was healed at the Wiredoc: Health ${was} → 20.`); }
    const why = spend(c, price); if (why) return say(why);
    if (b.dataset.do === 'roll') { const k = b.dataset.stat, r = challenge(statOf(c, k), 0), after = r.win ? /success[,:]?\s*([^.]*)/i.exec(s.text || '')?.[1] : '';
      return done(`${c.name || 'A Spacefarer'} tried ${s.name}${cost(price) ? ` (${cost(price)})` : ''}: ${STATS[k]} ${r.a} + ${statOf(c, k)} = ${r.a + statOf(c, k)} against ${r.b}: ${r.win ? `success${after ? `: ${after}` : ''}` : 'failure'}.`); }
    return done(`${c.name || 'A Spacefarer'} used ${s.name} (${cost(price)}).`);
  }
  function hangar(b) {
    const vv = vNow(), c0 = me(); if (!vv || !at) return; if (c0 && barred(c0)) return say('You can’t use the Hangar until the bounty is paid off.');
    const op = hangarAsk(b, root), r = hangarOp(vv.d.ship, op, c0); if (r.why) return say(r.why);
    if (r.c && c0) save(r.c, c0.owner);
    if (book.mine(vv)) book.put({ id: vv.id, kind: 'a', see: seeOf(vv), d: { ...vv.d, ship: r.ship, log: [...(vv.d.log || []), { c: vv.d.cycle || 0, s: vv.d.s || 0, h: vv.d.at || 0, text: r.text, at: Date.now() }].slice(-400) } });
    else import('./table.js').then(t => t.sendAct(vv, { op: 'hangar', do: op, paid: c0?.id || '' }, r.text));
    draw(); toast(r.text);
  }

  root.addEventListener('change', e => {
    if (e.target.matches('[data-buyer]')) { buyer = e.target.value; sessionStorage.setItem('ap.buyer', buyer); draw(); }
    if (e.target.matches('[data-faction]')) { faction = e.target.value; draw(); }
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); const fig = e.target.closest('.ap-wall');
    if (b?.dataset.spot !== undefined) { pin(b.dataset.g); return; }
    if (fig && !b) { const i = hitAt(fig, e); const s = fig.querySelector(`.ap-spot[data-spot="${i}"]`); if (s) { pin(s.dataset.g); } return; }
    if (b?.dataset.hg) return hangar(b);
    if (b?.dataset.svc) return service(b);
    if (b && (b.dataset.buy || b.dataset.craft || b.dataset.sell !== undefined || b.dataset.dismantle !== undefined || b.dataset.install !== undefined)) act(b.dataset);
  });
  root.addEventListener('pointermove', e => { const fig = e.target.closest('.ap-wall'); if (fig) hover(fig, hitAt(fig, e), e); });
  root.addEventListener('pointerleave', e => { if (e.target.matches?.('.ap-wall')) hover(e.target, -1); }, true);
  root.addEventListener('focusin', e => { const b = e.target.closest('.ap-spot'); if (b) hover(b.closest('.ap-wall'), +b.dataset.spot); });
  if (v) { const at0 = location.hash, stop = book.listen(() => { if (location.hash !== at0 || !root.isConnected) return stop(); if (shop.id === 'hangar') draw(); }); }
  loadHits(); draw();
}
