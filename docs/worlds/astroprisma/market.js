// The market: a Settlement's shops, one for each kind of gear, each dressed like its chapter of the core book (weapons in red,
// white and black; hacks and drones in greens; cybertech in teal; equipment in yellow). From a voyage at a Settlement
// (#/ap/market/<shop>?v=<voyage>&h=<hex>) a Spacefarer of the crew can buy (Trading Hub, p.61), craft or dismantle
// (Scrapyard, p.62), install cybertech (Wiredoc, p.61) and sell; each sale goes in the voyage's journal. Without a voyage
// the shops can be looked through. A new kind of gear is one more entry in SHOPS; the look is ap.css ("the shops").
import { esc } from '../../js/shared/text.js';
import { book, newId } from '../../js/shared/saved.js';
import { AP, get, md, cost, pageTag, brief } from './data.js';
import { art, cardFor, cardHtml } from './art.js';
import { one, save, memorySlots } from './crew.js';
import { crewOf, seeOf, found } from './voyage.js';

/** The shops: which kinds of gear each sells. `craft`: what the Scrapyard can make of them (p.62). */
export const SHOPS = [
  { id: 'weapons', name: 'Weapons', kinds: ['ranged', 'melee'], craft: true, blurb: 'Ranged and melee weapons. Point at one on the wall to see it.' },
  { id: 'mods', name: 'Weapon Mods', kinds: ['mod'], craft: true, blurb: 'Up to 2 unique mods on each weapon; swap them freely outside combat.' },
  { id: 'net', name: 'Hacks and Drones', kinds: ['hack', 'drone'], craft: g => g.kind === 'drone', blurb: 'Programs for your memory slots, and drones to deploy in combat.' },
  { id: 'cyber', name: 'Cybertech', kinds: ['cyber'], blurb: 'Implants from the Wiredoc: buying one installs it; one you carry is installed for its EXP.' },
  { id: 'gear', name: 'Equipment', kinds: ['item', 'narco', 'armor'], craft: g => g.kind === 'armor' || /grenade/i.test(g.name), blurb: 'Items, narcobiotics and armor sets.' },
];
const FACTION_WORDS = { warg: /\bwarg\b|w\.a\.r\.g/i, federation: /\bisf\b|federation/i, medusa: /medusa/i, corsair: /corsair/i, synth: /synth/i };
const half = c => Math.ceil((Number(c?.serum) || 0) / 2);
const crafts = (shop, g) => (typeof shop.craft === 'function' ? shop.craft(g) : !!shop.craft) && Number(g.cost?.serum) > 0;
/** Whether a Settlement of faction f sells g: "Any Settlement", or that faction's Settlements. Without a faction: all. */
export function soldAt(g, f) {
  const w = String(g.where || '');
  if (!w || /any settlement/i.test(w) || !f) return true;
  return /settlement/i.test(w) && !!FACTION_WORDS[f]?.test(w);
}
/** The faction a Settlement hex belongs to, from what was rolled there. */
export function factionOf(entry) {
  const words = [entry?.name, ...(entry?.steps || []).map(s => get('tables', s.table)?.rows[s.at]?.name || get('tables', s.table)?.rows[s.at]?.text)].join(' ');
  return Object.keys(FACTION_WORDS).find(f => FACTION_WORDS[f].test(words)) || '';
}
const forSale = (shop, all) => AP.gear.filter(g => shop.kinds.includes(g.kind) && (all || g.cost && Object.keys(g.cost).length)).sort((a, b) => (Number(a.cost?.serum) || 0) - (Number(b.cost?.serum) || 0) || a.name.localeCompare(b.name));
const dmg = g => (g.dmg ? `<b class="ap-dmg">${esc(g.dmg)}</b>` : '');

// ------------------------------------------------------------------ the page
export function marketView(id, params, site) {
  const shop = SHOPS.find(s => s.id === id) || SHOPS[0], vid = params?.get?.('v') || '', hex = Number(params?.get?.('h')) || 0;
  const v = vid ? book.get(vid) : null, entry = v ? v.d.hexes?.[`${v.d.s || 0}:${hex || v.d.at || 0}`] : null;
  const where = v && entry ? found(entry.steps || []) : null, at = where?.kind === 'settlement' ? entry : null;
  let faction = (at && factionOf(at)) || '', buyer = sessionStorage.getItem('ap.buyer') || '', pinned = '';
  site.setTitle(`${shop.name} · Market`); site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild;
  const buyers = () => (v ? crewOf(v).map(ch => one(ch.id)).filter(Boolean) : []);
  const me = () => buyers().find(c => c.id === buyer) || buyers()[0] || null;
  const q = s => `?${new URLSearchParams(v ? { v: v.id, ...(hex ? { h: hex } : {}) } : {})}`.replace(/^\?$/, '') + (s || '');

  function draw() {
    const c = me(), live = !!(v && at && c), fname = AP.factions.find(f => f.id === faction)?.name;
    root.innerHTML = `<section class="page ap ap-market">
      <p class="ap-crumb">${v ? `<a href="#/ap/v/${v.id}">${esc(v.d.name || 'Voyage')}</a> · ${at ? esc(where.name) : 'not at a Settlement'}` : '<a href="#/ap/gear">Gear</a> · the shops of a Settlement'}</p>
      <h1>Market</h1>
      ${v ? (at ? `<div class="ap-buyer"><label>Shopping <select data-buyer>${buyers().map(x => `<option value="${x.id}" ${x.id === c?.id ? 'selected' : ''}>${esc(x.name || 'A Spacefarer')}</option>`).join('')}</select></label>
          ${c ? `<span class="ap-purse"><b>${c.serum}</b> Serum <b>${c.scraps}</b> Scraps <b>${c.exp}</b> EXP</span>` : '<span class="hint">None of the crew’s sheets is yours to spend from.</span>'}
          <label>Run by <select data-faction><option value="">–</option>${AP.factions.map(f => `<option value="${f.id}" ${f.id === faction ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label></div>
          <p class="hint">Selling: half the marked cost, rounding up (p.61).${fname ? ` Things only some factions sell are shown for ${esc(fname)}.` : ''}</p>`
        : '<p class="hint">The ship isn’t at a Settlement. Move to one to buy and sell; until then you can look around.</p>')
        : '<p class="hint">Looking around. To buy, open the market from a voyage while the ship is at a Settlement.</p>'}
      <nav class="ap-stalls">${SHOPS.map(s => `<a href="#/ap/market/${s.id}${q()}" class="st-${s.id} ${s === shop ? 'on' : ''}">${esc(s.name)}</a>`).join('')}<a href="${v ? `#/ap/v/${v.id}` : '#/ap/shipyard'}" class="st-hangar">Hangar</a></nav>
      <div class="ap-stall st-${shop.id}">${stall(shop, c, live)}</div></section>`;
    if (pinned) pin(pinned);
  }
  function stall(s, c, live) {
    const head = AP.art.find(a => a.set === 'stall' && a.of === s.id && a.role === 'head'), poster = AP.art.find(a => a.set === 'stall' && a.of === s.id && a.role === 'poster');
    const items = forSale(s), walls = s.id === 'weapons' ? AP.art.filter(a => a.set === 'wall') : [], onWall = new Set(walls.flatMap(w => w.spots.map(p => p.gear)));
    const rest = items.filter(g => !onWall.has(g.id));
    return `<header class="ap-stallhead">${head ? `<img src="${head.pic}" width="${head.w}" height="${head.h}" alt="">` : walls.length ? '' : `<h2>${esc(s.name)}</h2>`}<p>${esc(s.blurb)}</p></header>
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
      <p class="ap-buy">${live && ok ? buttons(s, g) : ''}${pageTag(g)}</p></article>`;
  }
  const buttons = (s, g) => `${g.cost && Object.keys(g.cost).length ? `<button type="button" class="btn small primary" data-buy="${g.id}">Buy</button>` : ''}${crafts(s, g) ? `<button type="button" class="btn small" data-craft="${g.id}" title="Scrapyard: Scraps equal to its Serum cost">Craft (${g.cost.serum} Scraps)</button>` : ''}`;
  function sellHtml(s, c) {
    const mine = c.inv.map((x, i) => ({ ...x, i, g: get('gear', x.id) })).filter(x => x.g && s.kinds.includes(x.g.kind));
    return `<div class="ap-sell"><h2 class="ap-group">${esc(c.name || 'Your')}’s things to sell${s.id === 'cyber' ? ' or install' : ''}</h2>${mine.length ? `<ul>${mine.map(x => `<li><span>${esc(x.g.name)}${x.n > 1 ? ` ×${x.n}` : ''}</span>
      ${s.id === 'cyber' ? `<button type="button" class="btn small primary" data-install="${x.i}">Install (${Number(x.g.cost?.exp) || 0} EXP)</button>` : ''}
      ${soldAt(x.g, faction) && half(x.g.cost) ? `<button type="button" class="btn small" data-sell="${x.i}">Sell (${half(x.g.cost)} Serum)</button>` : ''}
      ${crafts(s, x.g) ? `<button type="button" class="btn small" data-dismantle="${x.i}">Dismantle (${half(x.g.cost)} Scraps)</button>` : ''}</li>`).join('')}</ul>` : `<p class="hint">Nothing of this kind in the inventory. Equipped weapons, slotted hacks and installed cybertech are taken off on the sheet first.</p>`}</div>`;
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
    pinned = gid; const box = root.querySelector('[data-pinned]'), g = get('gear', gid); if (!box || !g) return; const c = me(), live = !!(v && at && c);
    root.querySelectorAll('.ap-spot').forEach(b => b.classList.toggle('pick', b.dataset.g === gid));
    box.innerHTML = `<article class="ap-ware big ${soldAt(g, faction) ? '' : 'off'}"><h3><a href="#/ap/gear/${g.id}">${esc(g.name)}</a></h3><p class="ap-price">${dmg(g)}<span>${esc(cost(g.cost))}</span></p>
      <div class="ap-text">${md(g.text)}</div>${g.where && !/^any settlement$/i.test(g.where) ? `<p class="ap-where">${soldAt(g, faction) ? 'Sold' : 'Only sold'} at ${esc(g.where)}</p>` : ''}
      <p class="ap-buy">${live && soldAt(g, faction) ? buttons(shop, g) : ''}${pageTag(g)}</p></article>`;
  }

  // buying, crafting, selling
  const say = m => alert(m);
  function journal(text) {
    const vv = book.get(v.id), d = vv.d;
    if (book.mine(vv)) book.put({ id: vv.id, kind: 'a', see: seeOf(vv), d: { ...d, log: [...(d.log || []), { c: d.cycle || 0, s: d.s || 0, h: d.at || 0, text, at: Date.now() }].slice(-400) } });
    else book.put({ id: newId(), kind: 'a', see: seeOf(vv), d: { g: 'astroprisma', t: 'note', v: vv.id, text, c: d.cycle || 0 } });
  }
  /** Puts a piece of gear where it belongs: a free weapon, memory or cybertech slot, else the inventory (8 slots; same things stack). */
  function stow(c, g, slot = true) {
    if (slot && ['ranged', 'melee'].includes(g.kind) && c.weapons.filter(w => w.id).length < 2) { c.weapons = [...c.weapons.filter(w => w.id), { id: g.id, name: g.name, mods: [] }]; return 'equipped'; }
    if (slot && ['hack', 'drone'].includes(g.kind) && c.memory.filter(Boolean).length < memorySlots(c) && !c.memory.includes(g.id)) { c.memory = [...c.memory.filter(Boolean), g.id]; return 'in a memory slot'; }
    if (slot && g.kind === 'cyber' && c.cyber.filter(Boolean).length < 6) { c.cyber = [...c.cyber.filter(Boolean), g.id]; return 'installed'; }
    const have = c.inv.find(x => x.id === g.id); if (have) { have.n += 1; return 'in the inventory'; }
    if (c.inv.length >= 8) return null; c.inv = [...c.inv, { id: g.id, name: g.name, n: 1 }]; return 'in the inventory';
  }
  function spend(c, price) {
    for (const [k, n] of Object.entries(price)) if ((Number(c[k]) || 0) < n) return `${c.name || 'That Spacefarer'} has ${Number(c[k]) || 0} ${k === 'exp' ? 'EXP' : k[0].toUpperCase() + k.slice(1)}, and it costs ${n}.`;
    for (const [k, n] of Object.entries(price)) c[k] = (Number(c[k]) || 0) - n; return '';
  }
  function act(x) {
    const c0 = me(); if (!c0 || !at) return; const c = JSON.parse(JSON.stringify(c0)), owner = c0.owner;
    const done = text => { save(c, owner); journal(text); draw(); };
    if (x.buy || x.craft) {
      const g = get('gear', x.buy || x.craft); if (!g) return; if (!soldAt(g, faction)) return say(`${g.name} is only sold at ${g.where}.`);
      const price = x.craft ? { scraps: Number(g.cost.serum) } : Object.fromEntries(Object.entries(g.cost || {}).map(([k, n]) => [k, Number(n) || 0]).filter(([, n]) => n));
      const why = spend(c, price); if (why) return say(why);
      const first = x.craft && !(c.crafted || []).includes(g.id); if (x.craft) { c.crafted = [...(c.crafted || []), g.id]; if (first) c.exp += 1; }
      const put = stow(c, g); if (!put) return say(`${c0.name || 'That Spacefarer'}’s inventory is full (8 slots).`);
      return done(`${c.name || 'A Spacefarer'} ${x.craft ? 'crafted' : 'bought'} ${g.name} (${cost(price)})${first ? ', +1 EXP for crafting it the first time' : ''}: ${put}.`);
    }
    const i = Number(x.sell ?? x.dismantle ?? x.install), it = c.inv[i], g = it && get('gear', it.id); if (!g) return;
    const take = () => { it.n -= 1; if (it.n < 1) c.inv.splice(i, 1); };
    if (x.install !== undefined) {
      if (c.cyber.filter(Boolean).length >= 6) return say('All 6 cybertech slots are taken.'); const why = spend(c, { exp: Number(g.cost?.exp) || 0 }); if (why) return say(why);
      take(); c.cyber = [...c.cyber.filter(Boolean), g.id]; return done(`${c.name || 'A Spacefarer'} had ${g.name} installed at the Wiredoc (${Number(g.cost?.exp) || 0} EXP).`);
    }
    const n = half(g.cost); if (!confirm(`${x.sell !== undefined ? 'Sell' : 'Dismantle'} ${g.name} for ${n} ${x.sell !== undefined ? 'Serum' : 'Scraps'}?`)) return;
    take(); if (x.sell !== undefined) c.serum += n; else c.scraps += n;
    return done(`${c.name || 'A Spacefarer'} ${x.sell !== undefined ? 'sold' : 'dismantled'} ${g.name} for ${n} ${x.sell !== undefined ? 'Serum' : 'Scraps'}.`);
  }

  root.addEventListener('change', e => {
    if (e.target.matches('[data-buyer]')) { buyer = e.target.value; sessionStorage.setItem('ap.buyer', buyer); draw(); }
    if (e.target.matches('[data-faction]')) { faction = e.target.value; draw(); }
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); const fig = e.target.closest('.ap-wall');
    if (b?.dataset.spot !== undefined) { pin(b.dataset.g); return; }
    if (fig && !b) { const i = hitAt(fig, e); const s = fig.querySelector(`.ap-spot[data-spot="${i}"]`); if (s) { pin(s.dataset.g); } return; }
    if (b && (b.dataset.buy || b.dataset.craft || b.dataset.sell !== undefined || b.dataset.dismantle !== undefined || b.dataset.install !== undefined)) act(b.dataset);
  });
  root.addEventListener('pointermove', e => { const fig = e.target.closest('.ap-wall'); if (fig) hover(fig, hitAt(fig, e), e); });
  root.addEventListener('pointerleave', e => { if (e.target.matches?.('.ap-wall')) hover(e.target, -1); }, true);
  root.addEventListener('focusin', e => { const b = e.target.closest('.ap-spot'); if (b) hover(b.closest('.ap-wall'), +b.dataset.spot); });
  loadHits(); draw();
}
