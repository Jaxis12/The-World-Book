// Spacefarers: the Player Sheet of each character, kept like D&D's characters (the player's own, and the DM sees and changes everyone's).
// Online they're characters with { game: 'astroprisma', character }. The starship and the hired crew are the voyage's: voyage.js.
// Crewmates see each other's sheets through the copy each sheet keeps for its voyage (t 'pc'), read-only.
// Numbers the book sets (skill price, Favor to join, slots from implants, Armor from gear) are read from the packs, not written here.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { AP, get, md, cost, brief, STATS, FACTIONS } from './data.js';
import { statRow } from './ref.js';
import { roll, challenge } from './dice.js';
import { art, img } from './art.js';

export const STATUS = ['stun', 'breach', 'shock', 'silence', 'immunity', 'overheat'];
const LIMIT = { weapons: 2, mods: 2, inv: 8, cyber: 6, memory: 6, open: 3, skills: 3, max: 20 };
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
    svc: Object.fromEntries(Object.entries(c.svc && typeof c.svc === 'object' ? c.svc : {}).filter(([k, v]) => /^[a-z0-9-]{1,40}$/.test(k) && Number.isFinite(v)).slice(0, 30)) };
  if (!ch.armorHand && AP.gear.length) ch.armor = armorOf(ch).total;
  return ch;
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
/** Uses one of inventory row i: { c, text }. The effect is applied where the gear says; otherwise one is taken off and its text noted. */
export function useItem(c, i, rng) {
  const c2 = JSON.parse(JSON.stringify(c)), x = c2.inv[i], g = x && get('gear', x.id); if (!x) return { c: c2, text: '' };
  const fx = effectOf(g), name = g?.name || x.name, who2 = c2.name || 'A Spacefarer'; let text;
  if (fx?.to) {
    const r = roll(fx.dice, rng), plus = fx.stat ? statOf(c2, fx.stat) : 0, before = c2[fx.to], after = Math.min(LIMIT.max, before + r.total + plus);
    c2[fx.to] = after; text = `${who2} used ${name}: ${fx.dice}${fx.stat ? ` + ${fx.stat.toUpperCase()}` : ''} = ${r.total + plus}, ${fx.to === 'hp' ? 'Health' : 'Energy'} ${before} → ${after}.`;
  } else if (fx?.ends) { const k = STATUS.find(s => fx.ends.startsWith(s)) || fx.ends; c2.status[k] = 0; text = `${who2} used ${name}: no more ${k[0].toUpperCase() + k.slice(1)}.`; }
  else text = `${who2} used ${name}: ${brief(g?.text || '', 160)}`;
  x.n -= 1; if (x.n < 1) c2.inv.splice(i, 1);
  return { c: c2, text };
}
/** Learning one more Active Skill: the first is free, each later one costs EXP, and there are at most 3. */
export function learnSkill(c, name) {
  if (c.skills.includes(name)) return { c };
  if (c.skills.length >= LIMIT.skills) return { why: `A Spacefarer has at most ${LIMIT.skills} Active Skills.` };
  const price = c.skills.length ? skillCost() : 0; if (c.exp < price) return { why: `${c.name || 'This Spacefarer'} has ${c.exp} EXP, and a new skill costs ${price}.` };
  return { c: { ...c, skills: [...c.skills, name], exp: c.exp - price }, price };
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
const num = (k, v, lo = 0, hi = 999, label = k, extra = '', show = esc(label)) => `<label class="ap-num"><span>${show}</span><button type="button" data-step="${k}" data-by="-1" aria-label="${label} −1">−</button><input type="number" data-k="${k}" value="${v}" min="${lo}" max="${hi}"><button type="button" data-step="${k}" data-by="1" aria-label="${label} +1">+</button>${extra}</label>`;
/** A short message at the bottom of the screen, in place of a browser alert. */
export function toast(text, bad = false) {
  let t = document.querySelector('.ap-toast'); if (!t) { t = document.createElement('div'); t.className = 'ap-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = text; t.classList.toggle('bad', bad); t.classList.add('on'); clearTimeout(t.timer); t.timer = setTimeout(() => t.classList.remove('on'), 4200);
}

export function crewView(id, site) {
  if (!who() || who().off) { site.setTitle('Spacefarers'); site.view.innerHTML = '<section class="page ap"><h1>Spacefarers</h1><p>Sign in with your code on the <a href="#/">shelf</a> to make a Spacefarer.</p></section>'; return; }
  if (id === 'new') return make(site);
  if (id) return sheet(id, site);
  site.setTitle('Spacefarers'); const all = list(), players = who().players || [], name = o => (o === 0 ? 'the DM' : players.find(p => p.id === o)?.name || 'a player');
  site.view.innerHTML = `<section class="page ap"><h1>Spacefarers</h1><p class="lede">${isDm() ? 'Everyone’s Spacefarers. You can open and change any of them.' : 'Your Spacefarers: each has their own Player Sheet. The starship is shared by the crew, on the voyage page.'}</p>
    <p><a class="btn primary" href="#/ap/crew/new">New Spacefarer</a></p>
    <ul class="ap-cards">${all.map(c => `<li><a href="#/ap/crew/${c.id}"><b>${esc(c.name || 'No name yet')}</b><span>${esc([get('origins', c.origin)?.name, get('roles', c.role)?.name].filter(Boolean).join(' · ') || 'Not finished')}${isDm() ? ` · ${esc(name(c.owner))}` : ''}</span><span>Health ${c.hp} · Energy ${c.energy} · ${c.exp} EXP · ${c.serum} Serum</span>${c.voyage && book.get(c.voyage) ? `<span>On ${esc(book.get(c.voyage).d.name || 'a voyage')}</span>` : ''}</a></li>`).join('') || '<li class="hint">None yet.</li>'}</ul></section>`;
}

/** Making one, the book's way: name, origin (and what it lets you choose), role and one of its skills; everyone starts with 2 Health Packs and 50 Scraps. */
function make(site) {
  site.setTitle('New Spacefarer'); const players = who().players || [];
  site.view.innerHTML = `<section class="page ap"><h1>New Spacefarer</h1><form class="ap-make">
    <label>Name <input name="name" maxlength="60" required placeholder="Name (pronouns)"></label> ${AP.tables.some(t => t.group === 'names') ? '<button type="button" class="btn small" data-name>Roll a name</button>' : ''}
    <h2>Origin</h2><div class="ap-pick">${AP.origins.map((o, i) => `<label class="ap-opt"><input type="radio" name="origin" value="${o.id}" ${i ? '' : 'checked'}><b>${esc(o.name)}</b>${statRow(o.stats)}<small>${esc((o.start || []).map(g => get('gear', g)?.name || g).join(', '))}</small></label>`).join('')}</div>
    <div class="ap-choices"></div>
    <h2>Role</h2><p class="hint">The role gives your skills and gear (not its stats). New players: Pilot or Medic.</p><div class="ap-pick">${AP.roles.filter(r => !r.faction).map((r, i) => `<label class="ap-opt"><input type="radio" name="role" value="${r.id}" ${i ? '' : 'checked'}><b>${esc(r.name)}</b><small>${esc(brief(r.passive || '', 120))}</small>${r.gear?.length ? `<small>Gear: ${esc(r.gear.map(g => get('gear', g)?.name || g).join(', '))}</small>` : ''}</label>`).join('')}</div>
    <h2>One active skill</h2><div class="ap-skills"></div>
    ${isDm() && players.length ? `<label>Whose is it? <select name="owner"><option value="0">Mine</option>${players.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>` : ''}
    <p class="warn" data-why hidden></p><p><button class="btn primary">Make this Spacefarer</button></p></form></section>`;
  const f = site.view.querySelector('form'), skills = () => { const r = get('roles', new FormData(f).get('role')); f.querySelector('.ap-skills').innerHTML = (r?.skills || []).map((s, i) => `<label class="ap-opt"><input type="radio" name="skill" value="${esc(s.name)}" ${i ? '' : 'checked'}><b>${esc(s.name)}</b>${md(s.text)}</label>`).join(''); };
  const choices = () => {
    const o = get('origins', new FormData(f).get('origin')), ch = choicesOf(o), box = f.querySelector('.ap-choices');
    box.innerHTML = ch.picks.length || ch.boost ? `<div class="ap-panel"><h3>${esc(o.name)}: your choices</h3>${ch.picks.map((p, k) => `<p>${esc(p.text)}</p><div class="ap-slots">${Array.from({ length: p.n }, (_, i) => `<select name="pick" data-pick="${k}" aria-label="Choice ${i + 1}">${gearOpts(p.kinds, '', g => p.from.includes(g.id)).replace(/ \([^)]*\)<\/option>/g, '</option>')}</select>`).join('')}</div>`).join('')}
      ${ch.boost ? `<p>+${ch.boost.by} to ${ch.boost.n} different stats:</p><p class="ap-rollbar">${Object.entries(STATS).map(([k, n]) => `<label class="tick"><input type="checkbox" name="boost" value="${k}"> ${n}</label>`).join('')}</p>` : ''}</div>` : '';
  };
  skills(); choices(); f.addEventListener('change', e => { if (e.target.name === 'role') skills(); if (e.target.name === 'origin') choices(); });
  f.querySelector('[data-name]')?.addEventListener('click', () => { const t = AP.tables.filter(x => x.group === 'names'); const pick = t[Math.floor(Math.random() * t.length)], r = pick.rows[Math.floor(Math.random() * pick.rows.length)]; f.name.value = (r.name || r.text || '').replace(/<[^>]+>/g, '').slice(0, 60); });
  f.addEventListener('submit', e => {
    e.preventDefault(); const d = new FormData(f), o = get('origins', d.get('origin')), ch = choicesOf(o), why = f.querySelector('[data-why]');
    const picks = d.getAll('pick').filter(Boolean), boost = d.getAll('boost');
    const need = ch.picks.reduce((t, p) => t + p.n, 0), stop = m => { why.textContent = m; why.hidden = false; why.scrollIntoView({ block: 'center' }); };
    if (picks.length < need) return stop(`Pick ${need === 1 ? 'your choice' : `all ${need} choices`} for the ${o.name} first.`);
    if (new Set(picks).size < picks.length) return stop('Pick different ones: each implant only once.');
    if (ch.boost && boost.length !== ch.boost.n) return stop(`Tick exactly ${ch.boost.n} stats to raise.`);
    const c = startSheet({ name: d.get('name').trim(), origin: o?.id, role: d.get('role'), skill: d.get('skill'), picks, boost });
    save(c, d.get('owner') !== null ? Number(d.get('owner')) : undefined); location.hash = `#/ap/crew/${c.id}`;
  });
}

function sheet(id, site) {
  const own = one(id), copy = own ? null : copyOf(id);
  if (!own && !copy) { site.setTitle('Not found'); site.view.innerHTML = '<section class="page ap"><h1>Spacefarer not found</h1><p>That sheet hasn’t been shared with you: Spacefarers on one of your voyages show here once their player has opened their sheet.</p><p><a href="#/ap/crew">Back to the Spacefarers</a></p></section>'; return; }
  site.view.innerHTML = '<div class="ap-root"></div>'; const root = site.view.firstElementChild; let c = own || copy; const owner = c.owner, mine = !!own && (owner === who().me.id || isDm()); site.setTitle(c.name || 'Spacefarer');
  const players = [...(who().players || []), ...(who().mates || [])], ownerName = owner === 0 ? 'the DM' : players.find(p => p.id === owner)?.name || 'its player';
  const voyages = book.all('a').filter(v => v.d.g === 'astroprisma' && v.d.t === 'voyage' && !v.d.over && (v.owner === who().me.id || (v.d.who || []).includes(owner) || isDm()));
  let timer = 0; const later = () => { clearTimeout(timer); timer = setTimeout(() => { c = save(c, owner); }, 500); };
  const note = text => { const v = c.voyage && book.get(c.voyage); if (v) book.put({ id: newId(), kind: 'a', see: [...new Set([0, v.owner, ...(v.d.who || [])])], d: { g: 'astroprisma', t: 'note', v: v.id, text, c: v.d.cycle || 0 } }); };
  const commit = (c2, msg) => { c = save(c2, owner); draw(); if (msg) toast(msg); };
  const draw = () => {
    const o = get('origins', c.origin), r = get('roles', c.role), slots = memorySlots(c), ar = armorOf(c), bonus = statBonus(c), used = invSlots(c), v = c.voyage && book.get(c.voyage);
    const jsheet = AP.art.find(a => a.set === 'journal' && /player sheet/i.test(a.name)), price = skillCost();
    const choiceRows = choicesOf(o).picks.filter(p => c.inv.some(x => !x.id && x.name === p.text));
    root.innerHTML = `<section class="page ap ap-sheet"><p class="ap-crumb"><a href="#/ap/crew">Spacefarers</a>${v ? ` · <a href="#/ap/v/${v.id}">${esc(v.d.name || 'Voyage')}</a>` : ''}</p>
      <header class="ap-head ap-sheethead">${jsheet ? `<a class="ap-papersheet" href="#/ap/tokens" title="The paper Player Sheet, to print">${img(jsheet, '', 'The paper Player Sheet')}</a>` : ''}<input class="ap-title" data-k="name" value="${esc(c.name)}" placeholder="Name" ${mine ? '' : 'disabled'}><span>${esc([o?.name, r?.name].filter(Boolean).join(' · '))}</span>${c.scars ? `<span class="ap-scars">Abyssal Scars: ${c.scars}</span>` : ''}</header>
      ${mine ? '' : `<p class="ap-readonly">You’re looking at ${esc(c.name || 'this Spacefarer')}’s sheet as the crew sees it. Only ${esc(ownerName)} can change it${isDm() ? '' : ' (or the site’s DM)'}; ask them in the journal or the table chat.</p>`}
      <fieldset ${mine ? '' : 'disabled'}>
      <div class="ap-panel"><h2>System control</h2><div class="ap-nums">${num('hp', c.hp, 0, LIMIT.max, 'Health')}${num('energy', c.energy, 0, LIMIT.max, 'Energy')}
        ${c.armorHand ? num('armor', c.armor, 0, 99, 'Armor') : `<span class="ap-num ap-armor"><span>Armor</span><b>${ar.total}</b></span>`}${num('hyper', c.hyper, 0, 5, 'Hyperdrive')}${num('exp', c.exp, 0, 9999, 'EXP')}${num('serum', c.serum, 0, 99999, 'Serum')}${num('scraps', c.scraps, 0, 99999, 'Scraps')}</div>
        <p class="hint ap-armorfrom">${c.armorHand ? `Armor set by hand (the gear gives ${ar.total}).` : ar.from.length ? `Armor from ${esc(ar.from.map(([n, a]) => `${n} ${a > 0 ? '+' : ''}${a}`).join(', '))}. Only one armor set counts.` : 'Armor comes from the gear you carry: none yet.'}
          <label class="tick"><input type="checkbox" data-armorhand ${c.armorHand ? 'checked' : ''}> Set it by hand</label></p>
        <div class="ap-nums stats">${Object.entries(STATS).map(([k, n]) => num(`stats.${k}`, c.stats[k], -9, 20, n, bonus[k] ? `<small class="ap-bonus" title="From implants">+${bonus[k]}</small>` : '')).join('')}</div>
        ${Object.keys(bonus).length ? '<p class="hint">The small +numbers come from installed implants; rolls on this sheet add them.</p>' : ''}
        <h3>Favor</h3><div class="ap-nums ap-favor">${FACTIONS.map(f => num(`favor.${f}`, c.favor[f], -99, 99, get('factions', f)?.name || f, '', `${img(art('faction', f), 'ap-favbadge', '')}${esc(get('factions', f)?.name || f)}`)).join('')}</div>
        <label>Member of <select data-k="joined"><option value="">No faction</option>${FACTIONS.map(f => { const need = joinFavor(f), ok = c.favor[f] >= need || c.joined === f; return `<option value="${f}" ${c.joined === f ? 'selected' : ''} ${ok ? '' : 'disabled'}>${esc(get('factions', f)?.name || f)}${ok ? '' : ` (needs Favor ${need})`}</option>`; }).join('')}</select></label>
        ${c.joined && c.favor[c.joined] < joinFavor(c.joined) ? `<p class="warn">Favor with ${esc(get('factions', c.joined)?.name || c.joined)} is below ${joinFavor(c.joined)}: the book says members who drop below it are expelled. <button type="button" class="btn small" data-leave>Leave the faction</button></p>` : ''}
        <p class="hint">You join a faction by playing its first event, on <a href="#/ap/factions">its faction page</a>, once your Favor is high enough.</p>
        <h3>Status conditions <small>turns left</small></h3><div class="ap-nums">${STATUS.map(s => num(`status.${s}`, c.status[s], 0, 99, get('statuses', s)?.name || s[0].toUpperCase() + s.slice(1))).join('')}</div>
        <h3>Challenge Roll <small>your d10 + stat against a Challenge die d10 + theirs; higher wins, a tie fails</small></h3>
        <p class="ap-rollbar"><label class="ap-num"><span>Their stat</span><input type="number" data-against value="0" min="-9" max="20"></label>${Object.entries(STATS).map(([k, n]) => `<button type="button" class="btn small" data-chal="${k}">${n}</button>`).join('')}</p><p class="ap-out" aria-live="polite"></p></div>
      <div class="ap-panel"><h2>Weapons <small>at most 2, each with 2 mods</small></h2>${[0, 1].map(i => { const w = c.weapons[i] || { id: '', mods: [] }; return `<div class="ap-weapon"><select data-w="${i}" aria-label="Weapon ${i + 1}">${gearOpts(['ranged', 'melee'], w.id)}</select>${w.id && get('gear', w.id)?.dmg ? `<span class="ap-cost">${esc(get('gear', w.id).dmg)}</span>` : ''}${[0, 1].map(j => `<select data-wm="${i}.${j}" ${w.id ? '' : 'disabled'} aria-label="Mod ${j + 1}">${gearOpts(['mod'], w.mods[j], g => fitsMod(g, w.id))}</select>`).join('')}</div>`; }).join('')}
        <p class="hint">Fitting a weapon, mod, hack, drone or implant from the inventory takes it out of the inventory; taking one off puts it back.</p>
        <h2>Memory slots <small>hacks and drones; ${slots} of 6 open${slots < 6 ? ' (some implants open more)' : ''}</small></h2><div class="ap-slots">${[0, 1, 2, 3, 4, 5].map(i => `<select data-mem="${i}" ${i < slots ? '' : 'disabled'} aria-label="Memory slot ${i + 1}">${gearOpts(['hack', 'master', 'drone'], c.memory[i])}</select>`).join('')}</div>
        <h2>Cybertech <small>at most 6, installed at a Settlement’s Wiredoc (pay its EXP there, in the Market)</small></h2><div class="ap-slots">${[0, 1, 2, 3, 4, 5].map(i => `<select data-cy="${i}" aria-label="Implant ${i + 1}">${gearOpts(['cyber'], c.cyber[i])}</select>`).join('')}</div></div>
      <div class="ap-panel"><h2>Inventory <small class="${used > LIMIT.inv ? 'over' : ''}">${used} of ${LIMIT.inv} slots used</small></h2><p class="hint">Copies of a thing share one slot${c.scraps ? ', and Scraps take one' : ''}.</p>
        ${choiceRows.map(p => `<div class="ap-choice"><p><b>Still to choose:</b> ${esc(p.text)}</p><p class="ap-add">${Array.from({ length: p.n }, (_, i) => `<select data-choose="${esc(p.text)}" aria-label="Choice ${i + 1}">${gearOpts(p.kinds, '', g => p.from.includes(g.id)).replace(/ \([^)]*\)<\/option>/g, '</option>')}</select>`).join('')}<button type="button" class="btn small primary" data-chosen="${esc(p.text)}">${p.installed ? 'Install these' : 'Take these'}</button></p></div>`).join('')}
        <ul class="ap-inv">${c.inv.map((x, i) => { const g = get('gear', x.id); if (!g && choiceRows.some(p => p.text === x.name)) return ''; return `<li><input type="number" min="1" max="99" data-in="${i}" value="${x.n}" aria-label="How many"><span>${g ? `<a href="#/ap/gear/${x.id}">${esc(g.name)}</a>` : esc(x.name)}${g && effectOf(g)?.to ? ` <small class="hint">${esc(effectOf(g).dice)}${effectOf(g).stat ? ` + ${effectOf(g).stat.toUpperCase()}` : ''} ${effectOf(g).to === 'hp' ? 'Health' : 'Energy'}</small>` : ''}</span>
          <span class="ap-invbtns">${usable(g) ? `<button type="button" class="btn small" data-use="${i}">Use</button>` : ''}${v ? `<button type="button" class="btn small" data-tocargo="${i}" title="Into the ship’s Cargo Hold">To Cargo</button>` : ''}<button type="button" class="btn small" data-drop="${i}" title="Drop one">Drop</button></span></li>`; }).join('')}</ul>
        ${used > LIMIT.inv ? `<p class="warn">That’s more than ${LIMIT.inv} slots: drop something${v ? ' or move it to the ship’s Cargo Hold' : ''}.</p>` : ''}
        <p class="ap-add"><select data-addg aria-label="Gear">${gearOpts(['item', 'narco', 'armor', 'quest', 'ranged', 'melee', 'mod', 'cyber', 'hack', 'drone', 'module'], '')}</select><input data-addn placeholder="…or type a thing" aria-label="Thing"><button type="button" class="btn small" data-add>Add</button></p></div>
      <div class="ap-panel"><h2>Role and skills <small>${c.skills.length} of ${LIMIT.skills}</small></h2><p>${r ? `<a href="#/ap/role/${r.id}">${esc(r.name)}</a>` : 'No role'}${r?.passive ? `: ${md(r.passive).replace(/<\/?p>/g, ' ')}` : ''}</p>
        ${(r?.skills || []).map(s => { const has = c.skills.includes(s.name); return `<div class="ap-skill ${has ? 'has' : ''}"><b>${esc(s.name)}</b>${s.cost && cost(s.cost) ? ` <span class="ap-cost">${esc(cost(s.cost))}</span>` : ''} ${has ? '<span class="ap-tick">known</span>' : c.skills.length < LIMIT.skills ? `<button type="button" class="btn small" data-learn="${esc(s.name)}">${c.skills.length ? `Learn (${price} EXP)` : 'Learn (free)'}</button>` : ''}${has && c.skills.length > 1 ? ` <button type="button" class="btn small" data-forget="${esc(s.name)}" title="Undo: gives back ${price} EXP">Forget</button>` : ''}${md(s.text)}</div>`; }).join('')}
        <p class="hint">The first skill is free; each one after costs ${price} EXP. Each can be used once per cycle.</p></div>
      <div class="ap-panel"><h2>Voyage</h2><select data-k="voyage" aria-label="Voyage"><option value="">Not on a voyage</option>${voyages.map(v2 => `<option value="${v2.id}" ${c.voyage === v2.id ? 'selected' : ''}>${esc(v2.d.name || 'A voyage')}</option>`).join('')}</select>${v ? ` <a href="#/ap/v/${c.voyage}">Open it</a>` : ''}
        <p class="ap-nums">${num('scars', c.scars, 0, 99, 'Abyssal Scars')}</p>
        <h2>Looks</h2><textarea data-k="look" rows="3">${esc(c.look)}</textarea><h2>Backstory</h2><textarea data-k="story" rows="5">${esc(c.story)}</textarea><h2>Notes</h2><textarea data-k="notes" rows="5">${esc(c.notes)}</textarea></div>
      </fieldset>${mine ? '<p><button type="button" class="btn danger small" data-del>Delete this Spacefarer</button></p>' : ''}</section>`;
  };
  const setK = (k, v) => { const [a, b] = k.split('.'); if (b) c[a][b] = v; else c[a] = v; };
  const getK = k => { const [a, b] = k.split('.'); return b ? c[a][b] : c[a]; };
  draw();
  if (!mine) { const at = location.hash, stop = book.listen(() => { if (location.hash !== at) return stop(); const again = copyOf(id); if (again) { c = again; draw(); } }); return; }
  /** Swaps what's in a slot: the new one comes out of the inventory when it's there, the old one goes back. */
  const swap = (oldId, newId2) => { if (oldId === newId2) return; if (newId2) takeInv(c, newId2); const g = get('gear', oldId); if (g) addInv(c, g) || c.inv.push({ id: g.id, name: g.name, n: 1 }); };
  root.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; setK(k, e.target.type === 'number' ? Number(e.target.value) || 0 : e.target.value); later(); });
  root.addEventListener('change', e => {
    const d = e.target.dataset;
    if (d.k === 'voyage' || d.k === 'joined') { c[d.k] = e.target.value; c = save(c, owner); draw(); return; }
    if (d.armorhand !== undefined) { c.armorHand = e.target.checked; if (c.armorHand) c.armor = armorOf(c).total; }
    else if (d.w !== undefined) { const g = get('gear', e.target.value), old = c.weapons[+d.w]; swap(old?.id || '', g?.id || ''); c.weapons[+d.w] = { id: g?.id || '', name: g?.name || '', mods: (old?.mods || []).filter(m => g && fitsMod(get('gear', m), g.id)) }; for (const m of old?.mods || []) if (!c.weapons[+d.w].mods.includes(m)) swap(m, ''); c.weapons = c.weapons.filter(w => w?.id); }
    else if (d.wm !== undefined) { const [i, j] = d.wm.split('.').map(Number), w = c.weapons[i]; if (!w) return; if (e.target.value && w.mods.includes(e.target.value) && w.mods[j] !== e.target.value) { toast('A weapon can’t take the same mod twice.', true); return draw(); } swap(w.mods[j] || '', e.target.value); w.mods[j] = e.target.value; w.mods = w.mods.filter(Boolean); }
    else if (d.mem !== undefined) { swap(c.memory[+d.mem] || '', e.target.value); c.memory[+d.mem] = e.target.value; c.memory = c.memory.filter(Boolean); }
    else if (d.cy !== undefined) { if (e.target.value && c.cyber.includes(e.target.value) && c.cyber[+d.cy] !== e.target.value) { toast('Each implant only once.', true); return draw(); } swap(c.cyber[+d.cy] || '', e.target.value); c.cyber[+d.cy] = e.target.value; c.cyber = c.cyber.filter(Boolean); c.memory = c.memory.slice(0, memorySlots(c)); }
    else if (d.in !== undefined) { const n = Math.round(Number(e.target.value)); if (!(n >= 1)) { toast('At least 1: use Drop to take one away.', true); return draw(); } c.inv[+d.in].n = Math.min(99, n); }
    else return;
    c = save(c, owner); draw();
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.step) { const k = d.step, lim = b.parentNode.querySelector('input'); setK(k, Math.max(Number(lim.min), Math.min(Number(lim.max), (Number(getK(k)) || 0) + Number(d.by)))); lim.value = getK(k); later(); }
    if (d.chal) { const theirs = Number(root.querySelector('[data-against]')?.value) || 0, mine2 = statOf(c, d.chal), r = challenge(mine2, theirs), out = root.querySelector('.ap-out');
      out.innerHTML = `<b class="${r.win ? 'ap-win' : 'ap-lose'}">${r.win ? 'Success' : 'Failure'}</b> ${esc(STATS[d.chal])}: your d10 ${r.a} + ${mine2} = ${r.a + mine2} against the Challenge die ${r.b} + ${theirs} = ${r.b + theirs}${r.a + mine2 === r.b + theirs ? ' (a tie fails)' : ''}.`; }
    if (d.drop !== undefined) { const x = c.inv[+d.drop]; if (!x) return; x.n -= 1; if (x.n < 1) c.inv.splice(+d.drop, 1); commit(c, `Dropped one ${get('gear', x.id)?.name || x.name}.`); }
    if (d.use !== undefined) { const r = useItem(c, +d.use); commit(r.c, r.text); note(r.text); }
    if (d.tocargo !== undefined) { const v = book.get(c.voyage), cargo = v?.d.ship?.cargo || []; if (!v) return; if (cargo.length >= 6) return toast('The Cargo Hold is full (6).', true);
      const r = toCargo(c, +d.tocargo); if (!r.item) return; const text = `${c.name || 'A Spacefarer'} put ${r.item.n > 1 ? `${r.item.n} × ` : ''}${r.item.name} in the Cargo Hold.`;
      if (book.mine(v)) book.put({ id: v.id, kind: 'a', see: [...new Set([0, v.owner, ...(v.d.who || [])])], d: { ...v.d, ship: { ...v.d.ship, cargo: [...cargo, r.item] }, log: [...(v.d.log || []), { c: v.d.cycle || 0, s: v.d.s || 0, h: v.d.at || 0, text, at: Date.now() }].slice(-400) } });
      else import('./table.js').then(t => t.sendAct(v, { op: 'cargo', add: r.item }, text));
      commit(r.c, text); }
    if (d.add !== undefined) { const g = get('gear', root.querySelector('[data-addg]').value), t = root.querySelector('[data-addn]').value.trim(); if (!g && !t) return; if (!addInv(c, g || { name: t })) return toast(`The inventory is full (${LIMIT.inv} slots).`, true); commit(c); }
    if (d.chosen !== undefined) { const p = choicesOf(get('origins', c.origin)).picks.find(x => x.text === d.chosen), ids = [...root.querySelectorAll('[data-choose]')].filter(s => s.dataset.choose === d.chosen).map(s => s.value).filter(Boolean);
      if (!p || ids.length < p.n || new Set(ids).size < ids.length) return toast(`Pick ${p?.n || ''} different ones.`, true);
      for (const gid of ids) { const g = get('gear', gid); if (p.installed && g.kind === 'cyber' && c.cyber.length < LIMIT.cyber) c.cyber.push(gid); else addInv(c, g); }
      c.inv = c.inv.filter(x => !(!x.id && x.name === p.text)); commit(c, 'Done.'); }
    if (d.learn !== undefined) { const r = learnSkill(c, d.learn); if (r.why) return toast(r.why, true); commit(r.c, r.price ? `Learned ${d.learn} for ${r.price} EXP.` : `Learned ${d.learn}.`); }
    if (d.forget !== undefined) { if (!c.skills.includes(d.forget) || c.skills.length < 2) return; commit({ ...c, skills: c.skills.filter(s => s !== d.forget), exp: c.exp + skillCost() }, `Forgot ${d.forget}: ${skillCost()} EXP back.`); }
    if (d.leave !== undefined) commit({ ...c, joined: '' }, 'Left the faction.');
    if (d.del !== undefined && confirm(`Delete ${c.name || 'this Spacefarer'}? This can’t be undone.`)) { cloud.remove(c.id); if (book.get(`apc${c.id}`)) book.remove(`apc${c.id}`, { undo: false }); location.hash = '#/ap/crew'; }
  });
}
