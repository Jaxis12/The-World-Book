// Spacefarers: the Player Sheet of each character, kept like D&D's characters (the player's own, and the DM sees and changes everyone's).
// Online they're characters with { game: 'astroprisma', character }. The starship and the hired crew are the voyage's: voyage.js.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { AP, get, md, cost, STATS, FACTIONS, GEAR, pageTag } from './data.js';
import { statRow } from './ref.js';
import { roll } from './dice.js';

export const STATUS = ['stun', 'breach', 'shock', 'silence', 'immunity', 'overheat'];
const LIMIT = { weapons: 2, mods: 2, inv: 8, cyber: 6, memory: 6 };
const who = () => cloud.who(), isDm = () => who()?.me.role === 'dm';
/** The story saved on a sheet, tidied. */
export function tidyStory(s) {
  const out = {};
  for (const [f, v] of Object.entries(s && typeof s === 'object' ? s : {})) {
    if (!/^[a-z0-9-]{1,40}$/.test(f) || !v || typeof v !== 'object') continue;
    const m = v.mission && Array.isArray(v.mission.cells) ? { cells: v.mission.cells.slice(0, 6).map(x => String(x).slice(0, 400)), rolls: (v.mission.rolls || []).slice(0, 6).map(Number) } : null;
    out[f] = { done: Math.max(0, Math.min(20, Number(v.done) || 0)), ending: String(v.ending || '').slice(0, 120), missions: Math.max(0, Number(v.missions) || 0), mission: m };
  }
  return out;
}
/** A sheet with every field there, whatever was saved. */
export function fresh(c = {}) {
  const n = (v, d) => (Number.isFinite(v) ? v : d);
  return { id: String(c.id || newId(8)).replace(/[^a-z0-9]/g, '').slice(0, 12), name: String(c.name || ''), origin: c.origin || '', role: c.role || '', skills: Array.isArray(c.skills) ? c.skills : [],
    stats: Object.fromEntries(Object.keys(STATS).map(k => [k, n(c.stats?.[k], 0)])), hp: n(c.hp, 20), energy: n(c.energy, 20), armor: n(c.armor, 0), hyper: n(c.hyper, 0), exp: n(c.exp, 0), serum: n(c.serum, 0), scraps: n(c.scraps, 50),
    favor: Object.fromEntries(FACTIONS.map(f => [f, n(c.favor?.[f], 0)])), joined: c.joined || '', status: Object.fromEntries(STATUS.map(s => [s, n(c.status?.[s], 0)])),
    weapons: (c.weapons || []).slice(0, LIMIT.weapons).map(w => ({ id: w.id || '', name: w.name || '', mods: (w.mods || []).slice(0, LIMIT.mods) })), cyber: (c.cyber || []).slice(0, LIMIT.cyber), memory: (c.memory || []).slice(0, LIMIT.memory),
    inv: (c.inv || []).map(x => ({ id: x.id || '', name: x.name || '', n: n(x.n, 1) })), look: String(c.look || ''), story: String(c.story || ''), notes: String(c.notes || ''), voyage: c.voyage || '', crafted: Array.isArray(c.crafted) ? c.crafted.filter(x => typeof x === 'string').slice(0, 300) : [], fstory: tidyStory(c.fstory) };
}
export const list = () => cloud.items().filter(it => it.data?.game === 'astroprisma').map(it => ({ ...fresh(it.data.character), owner: it.owner })).sort((a, b) => a.name.localeCompare(b.name));
export const one = id => { const it = cloud.get(id); return it?.data?.game === 'astroprisma' ? { ...fresh(it.data.character), owner: it.owner } : null; };
/** Saves a sheet, and the copy its voyage's crew sees. */
export function save(c, owner) {
  const ch = fresh(c); cloud.put(ch.id, { game: 'astroprisma', character: ch }, owner);
  const v = ch.voyage && book.get(ch.voyage), mirror = book.get(`apc${ch.id}`);
  if (v) book.put({ id: `apc${ch.id}`, kind: 'a', see: [0, v.owner, ...(v.d.who || [])].filter((x, i, a) => a.indexOf(x) === i), d: { g: 'astroprisma', t: 'pc', v: ch.voyage, owner: owner ?? cloud.get(ch.id)?.owner ?? who()?.me.id, ch } }, { undo: false });
  else if (mirror && book.mine(mirror)) book.remove(`apc${ch.id}`, { undo: false });
  return ch;
}
/** Armor from the gear carried, when the sheet doesn't say otherwise. */
export const memorySlots = c => Math.min(6, 3 + c.cyber.filter(Boolean).length);
const gearOpts = (kinds, at) => `<option value="">–</option>${AP.gear.filter(g => kinds.includes(g.kind)).sort((a, b) => a.name.localeCompare(b.name)).map(g => `<option value="${g.id}" ${g.id === at ? 'selected' : ''}>${esc(g.name)}${g.cost ? ` (${esc(cost(g.cost))})` : ''}</option>`).join('')}`;
const num = (k, v, lo = 0, hi = 999, label = k) => `<label class="ap-num"><span>${label}</span><button type="button" data-step="${k}" data-by="-1" aria-label="${label} −1">−</button><input type="number" data-k="${k}" value="${v}" min="${lo}" max="${hi}"><button type="button" data-step="${k}" data-by="1" aria-label="${label} +1">+</button></label>`;

export function crewView(id, site) {
  if (!who() || who().off) { site.setTitle('Spacefarers'); site.view.innerHTML = '<section class="page ap"><h1>Spacefarers</h1><p>Sign in with your code on the <a href="#/">shelf</a> to make a Spacefarer.</p></section>'; return; }
  if (id === 'new') return make(site);
  if (id) return sheet(id, site);
  site.setTitle('Spacefarers'); const all = list(), players = who().players || [], name = o => (o === 0 ? 'the DM' : players.find(p => p.id === o)?.name || 'a player');
  site.view.innerHTML = `<section class="page ap"><h1>Spacefarers</h1><p class="lede">${isDm() ? 'Everyone’s Spacefarers. You can open and change any of them.' : 'Your Spacefarers: each has their own Player Sheet. The starship is shared by the crew, on the voyage page.'}</p>
    <p><a class="btn primary" href="#/ap/crew/new">New Spacefarer</a></p>
    <ul class="ap-cards">${all.map(c => `<li><a href="#/ap/crew/${c.id}"><b>${esc(c.name || 'No name yet')}</b><span>${esc([get('origins', c.origin)?.name, get('roles', c.role)?.name].filter(Boolean).join(' · ') || 'Not finished')}${isDm() ? ` · ${esc(name(c.owner))}` : ''}</span><span>Health ${c.hp} · Energy ${c.energy} · ${c.exp} EXP · ${c.serum} Serum</span>${c.voyage && book.get(c.voyage) ? `<span>On ${esc(book.get(c.voyage).d.name || 'a voyage')}</span>` : ''}</a></li>`).join('') || '<li class="hint">None yet.</li>'}</ul></section>`;
}

/** Making one, the book's way: name, origin, role and one of its skills; everyone starts with 2 Health Packs and 50 Scraps. */
function make(site) {
  site.setTitle('New Spacefarer'); const players = who().players || [];
  site.view.innerHTML = `<section class="page ap"><h1>New Spacefarer</h1><form class="ap-make">
    <label>Name <input name="name" maxlength="60" required placeholder="Name (pronouns)"></label> ${AP.tables.some(t => t.group === 'names') ? '<button type="button" class="btn small" data-name>Roll a name</button>' : ''}
    <h2>Origin</h2><div class="ap-pick">${AP.origins.map((o, i) => `<label class="ap-opt"><input type="radio" name="origin" value="${o.id}" ${i ? '' : 'checked'}><b>${esc(o.name)}</b>${statRow(o.stats)}<small>${esc((o.start || []).map(g => get('gear', g)?.name || g).join(', '))}</small></label>`).join('')}</div>
    <h2>Role</h2><p class="hint">The role gives your skills and gear (not its stats). New players: Pilot or Medic.</p><div class="ap-pick">${AP.roles.filter(r => !r.faction).map((r, i) => `<label class="ap-opt"><input type="radio" name="role" value="${r.id}" ${i ? '' : 'checked'}><b>${esc(r.name)}</b><small>${esc(r.passive ? r.passive.slice(0, 120) : '')}</small></label>`).join('')}</div>
    <h2>One active skill</h2><div class="ap-skills"></div>
    ${isDm() && players.length ? `<label>Whose is it? <select name="owner"><option value="0">Mine</option>${players.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>` : ''}
    <p><button class="btn primary">Make this Spacefarer</button></p></form></section>`;
  const f = site.view.querySelector('form'), skills = () => { const r = get('roles', new FormData(f).get('role')); f.querySelector('.ap-skills').innerHTML = (r?.skills || []).map((s, i) => `<label class="ap-opt"><input type="radio" name="skill" value="${esc(s.name)}" ${i ? '' : 'checked'}><b>${esc(s.name)}</b>${md(s.text)}</label>`).join(''); };
  skills(); f.addEventListener('change', e => { if (e.target.name === 'role') skills(); });
  f.querySelector('[data-name]')?.addEventListener('click', () => { const t = AP.tables.filter(x => x.group === 'names'); const pick = t[Math.floor(Math.random() * t.length)], r = pick.rows[Math.floor(Math.random() * pick.rows.length)]; f.name.value = (r.name || r.text || '').replace(/<[^>]+>/g, '').slice(0, 60); });
  f.addEventListener('submit', e => {
    e.preventDefault(); const d = new FormData(f), o = get('origins', d.get('origin')), r = get('roles', d.get('role')), gear = [...(o?.start || []), ...(r?.gear || [])];
    const c = fresh({ name: d.get('name').trim(), origin: o?.id, role: r?.id, skills: [d.get('skill')].filter(Boolean), stats: o?.stats });
    for (const g of gear) { const x = get('gear', g); if (!x) { c.inv.push({ name: String(g), n: 1 }); continue; }
      if ((x.kind === 'ranged' || x.kind === 'melee') && c.weapons.length < 2) c.weapons.push({ id: x.id, name: x.name, mods: [] }); else if (x.kind === 'cyber' && c.cyber.length < 6) c.cyber.push(x.id); else if ((x.kind === 'hack' || x.kind === 'drone') && c.memory.length < 3) c.memory.push(x.id); else { const was = c.inv.find(i => i.id === x.id); if (was) was.n++; else c.inv.push({ id: x.id, name: x.name, n: 1 }); } }
    const pack = get('gear', 'health-pack'); const hp = c.inv.find(i => i.id === 'health-pack'); if (hp) hp.n += 2; else c.inv.push({ id: pack ? 'health-pack' : '', name: pack?.name || 'Health Pack', n: 2 });
    save(c, d.get('owner') !== null ? Number(d.get('owner')) : undefined); location.hash = `#/ap/crew/${c.id}`;
  });
}

function sheet(id, site) {
  const got = one(id); if (!got) { site.setTitle('Not found'); site.view.innerHTML = '<section class="page ap"><h1>Spacefarer not found</h1><p><a href="#/ap/crew">Back to the Spacefarers</a></p></section>'; return; }
  site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild; let c = got; const owner = got.owner, mine = owner === who().me.id || isDm(); site.setTitle(c.name || 'Spacefarer');
  const voyages = book.all('a').filter(v => v.d.g === 'astroprisma' && v.d.t === 'voyage' && !v.d.over && (v.owner === who().me.id || (v.d.who || []).includes(owner) || isDm()));
  let timer = 0; const later = () => { clearTimeout(timer); timer = setTimeout(() => { c = save(c, owner); }, 500); };
  const draw = () => {
    const o = get('origins', c.origin), r = get('roles', c.role), slots = memorySlots(c);
    root.innerHTML = `<section class="page ap ap-sheet"><p class="ap-crumb"><a href="#/ap/crew">Spacefarers</a></p>
      <header class="ap-head"><input class="ap-title" data-k="name" value="${esc(c.name)}" placeholder="Name" ${mine ? '' : 'disabled'}><span>${esc([o?.name, r?.name].filter(Boolean).join(' · '))}</span></header>
      <fieldset ${mine ? '' : 'disabled'}>
      <div class="ap-panel"><h2>System control</h2><div class="ap-nums">${num('hp', c.hp, 0, 99, 'Health')}${num('energy', c.energy, 0, 99, 'Energy')}${num('armor', c.armor, 0, 99, 'Armor')}${num('hyper', c.hyper, 0, 5, 'Hyperdrive')}${num('exp', c.exp, 0, 9999, 'EXP')}${num('serum', c.serum, 0, 99999, 'Serum')}${num('scraps', c.scraps, 0, 99999, 'Scraps')}</div>
        <div class="ap-nums stats">${Object.entries(STATS).map(([k, n]) => num(`stats.${k}`, c.stats[k], -9, 20, n)).join('')}</div>
        <h3>Favor</h3><div class="ap-nums">${FACTIONS.map(f => num(`favor.${f}`, c.favor[f], -99, 99, get('factions', f)?.name || f)).join('')}</div>
        <label>Member of <select data-k="joined"><option value="">No faction</option>${FACTIONS.map(f => `<option value="${f}" ${c.joined === f ? 'selected' : ''}>${esc(get('factions', f)?.name || f)}</option>`).join('')}</select></label>
        <h3>Status conditions <small>turns left</small></h3><div class="ap-nums">${STATUS.map(s => num(`status.${s}`, c.status[s], 0, 99, get('statuses', s)?.name || s[0].toUpperCase() + s.slice(1))).join('')}</div>
        <p class="ap-rollbar">${Object.entries(STATS).map(([k, n]) => `<button type="button" class="btn small" data-chal="${k}">Challenge: ${n}</button>`).join('')}<span class="ap-out" aria-live="polite"></span></p></div>
      <div class="ap-panel"><h2>Weapons <small>at most 2, each with 2 mods</small></h2>${[0, 1].map(i => { const w = c.weapons[i] || { id: '', mods: [] }; return `<div class="ap-weapon"><select data-w="${i}">${gearOpts(['ranged', 'melee'], w.id)}</select>${w.id && get('gear', w.id)?.dmg ? `<span class="ap-cost">${esc(get('gear', w.id).dmg)}</span>` : ''}${[0, 1].map(j => `<select data-wm="${i}.${j}" ${w.id ? '' : 'disabled'}>${gearOpts(['mod'], w.mods[j])}</select>`).join('')}</div>`; }).join('')}
        <h2>Memory slots <small>hacks and drones; ${slots} of 6 open (cybertech opens 4–6)</small></h2><div class="ap-slots">${[0, 1, 2, 3, 4, 5].map(i => `<select data-mem="${i}" ${i < slots ? '' : 'disabled'}>${gearOpts(['hack', 'master', 'drone'], c.memory[i])}</select>`).join('')}</div>
        <h2>Cybertech <small>at most 6, installed at a Settlement’s Wire Docs</small></h2><div class="ap-slots">${[0, 1, 2, 3, 4, 5].map(i => `<select data-cy="${i}">${gearOpts(['cyber'], c.cyber[i])}</select>`).join('')}</div></div>
      <div class="ap-panel"><h2>Inventory <small>8 slots; copies of a thing share one${c.scraps ? ', Scraps take one' : ''}</small></h2>
        <ul class="ap-inv">${c.inv.map((x, i) => `<li><input type="number" min="1" max="99" data-in="${i}" value="${x.n}" aria-label="How many"><span>${x.id && get('gear', x.id) ? `<a href="#/ap/gear/${x.id}">${esc(get('gear', x.id).name)}</a>` : esc(x.name)}</span><button type="button" class="btn small" data-drop="${i}" aria-label="Remove">×</button></li>`).join('')}</ul>
        ${c.inv.length + (c.scraps ? 1 : 0) > LIMIT.inv ? '<p class="warn">That’s more than 8 slots: move some to the ship’s Cargo Hold.</p>' : ''}
        <p class="ap-add"><select data-addg>${gearOpts(['item', 'narco', 'armor', 'quest', 'ranged', 'melee', 'mod', 'cyber', 'hack', 'drone', 'module'], '')}</select><input data-addn placeholder="…or type a thing"><button type="button" class="btn small" data-add>Add</button></p></div>
      <div class="ap-panel"><h2>Role and skills</h2><p>${r ? `<a href="#/ap/role/${r.id}">${esc(r.name)}</a>` : 'No role'}${r?.passive ? `: ${esc(r.passive)}` : ''}</p>
        ${(r?.skills || []).map(s => `<label class="tick"><input type="checkbox" data-skill="${esc(s.name)}" ${c.skills.includes(s.name) ? 'checked' : ''}> <b>${esc(s.name)}</b> ${md(s.text).replace(/<\/?p>/g, ' ')}</label>`).join('')}<p class="hint">One skill to start; 10 EXP buys another.</p></div>
      <div class="ap-panel"><h2>Voyage</h2><select data-k="voyage"><option value="">Not on a voyage</option>${voyages.map(v => `<option value="${v.id}" ${c.voyage === v.id ? 'selected' : ''}>${esc(v.d.name || 'A voyage')}</option>`).join('')}</select>${c.voyage && book.get(c.voyage) ? ` <a href="#/ap/v/${c.voyage}">Open it</a>` : ''}
        <h2>Looks</h2><textarea data-k="look" rows="2">${esc(c.look)}</textarea><h2>Backstory</h2><textarea data-k="story" rows="4">${esc(c.story)}</textarea><h2>Notes</h2><textarea data-k="notes" rows="4">${esc(c.notes)}</textarea></div>
      </fieldset>${mine ? '<p><button type="button" class="btn danger small" data-del>Delete this Spacefarer</button></p>' : ''}</section>`;
  };
  const setK = (k, v) => { const [a, b] = k.split('.'); if (b) c[a][b] = v; else c[a] = v; };
  const getK = k => { const [a, b] = k.split('.'); return b ? c[a][b] : c[a]; };
  draw();
  root.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; setK(k, e.target.type === 'number' ? Number(e.target.value) || 0 : e.target.value); later(); });
  root.addEventListener('change', e => {
    const d = e.target.dataset;
    if (d.k === 'voyage' || d.k === 'joined') { c[d.k] = e.target.value; c = save(c, owner); draw(); return; }
    if (d.w !== undefined) { const g = get('gear', e.target.value); c.weapons[+d.w] = { id: g?.id || '', name: g?.name || '', mods: c.weapons[+d.w]?.mods || [] }; c.weapons = c.weapons.filter(w => w?.id); }
    else if (d.wm !== undefined) { const [i, j] = d.wm.split('.').map(Number); c.weapons[i].mods[j] = e.target.value; c.weapons[i].mods = c.weapons[i].mods.filter(Boolean); }
    else if (d.mem !== undefined) { c.memory[+d.mem] = e.target.value; c.memory = c.memory.filter(Boolean); }
    else if (d.cy !== undefined) { c.cyber[+d.cy] = e.target.value; c.cyber = c.cyber.filter(Boolean); }
    else if (d.in !== undefined) c.inv[+d.in].n = Math.max(1, Number(e.target.value) || 1);
    else if (d.skill !== undefined) c.skills = e.target.checked ? [...new Set([...c.skills, d.skill])] : c.skills.filter(s => s !== d.skill);
    else return;
    c = save(c, owner); draw();
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.step) { const k = d.step, lim = b.parentNode.querySelector('input'); setK(k, Math.max(Number(lim.min), Math.min(Number(lim.max), (Number(getK(k)) || 0) + Number(d.by)))); lim.value = getK(k); later(); }
    if (d.chal) { const r = roll('d10'), out = root.querySelector('.ap-out'); out.textContent = `${STATS[d.chal]}: d10 ${r.total} + ${c.stats[d.chal]} = ${r.total + c.stats[d.chal]}. Roll d10 + their stat against it: higher wins.`; }
    if (d.drop !== undefined) { c.inv.splice(+d.drop, 1); c = save(c, owner); draw(); }
    if (d.add !== undefined) { const g = get('gear', root.querySelector('[data-addg]').value), t = root.querySelector('[data-addn]').value.trim(); if (!g && !t) return; const was = g && c.inv.find(i => i.id === g.id); if (was) was.n++; else c.inv.push({ id: g?.id || '', name: g?.name || t, n: 1 }); c = save(c, owner); draw(); }
    if (d.del !== undefined && confirm(`Delete ${c.name || 'this Spacefarer'}? This can’t be undone.`)) { cloud.remove(c.id); if (book.get(`apc${c.id}`)) book.remove(`apc${c.id}`, { undo: false }); location.hash = '#/ap/crew'; }
  });
}
