// What a result does, as data, so a page can offer it as buttons instead of bookkeeping by hand: the rewards, costs, Favor and gear
// of a table row (from its own fields, and from its words where the fields are empty), the stat rolls in it ("ROLL GRACE: success …;
// failure …") and the choices it offers ("**Help**: …  **Fight them**: …"). Used by the voyage's hex panel, the Roll tables page and fights.
import { AP, get, FACTIONS, STATS } from './data.js';
import { addInv, memorySlots } from './crew.js';
import { roll } from './dice.js';

/** The book's words for a number on the sheet or the ship, as the key it's kept under. */
export const KEY = { hyperdrive: 'hyper', hyper: 'hyper', exp: 'exp', serum: 'serum', scraps: 'scraps', energy: 'energy', health: 'hp', hp: 'hp', fuel: 'fuel', hull: 'hull', shields: 'shields', shield: 'shields', vyen: 'vyen', 'v-yen': 'vyen' };
/** Which numbers belong to the ship (the voyage keeps them) rather than to a Spacefarer's sheet. */
export const SHIP_KEYS = ['fuel', 'hull', 'shields'];
const LABEL = { hyper: 'Hyperdrive', exp: 'EXP', serum: 'Serum', scraps: 'Scraps', energy: 'Energy', hp: 'Health', fuel: 'Fuel', hull: 'Hull', shields: 'Shields', vyen: 'V-Yen' };
const FACTION_WORDS = [['federation', /I\.\s?S\.\s?F\.?|\bISF\b|Federation/i], ['warg', /W\.\s?A\.\s?R\.\s?G\.?|\bWARG\b/i], ['medusa', /Medusa/i], ['corsair', /Corsair/i], ['synth', /Synth/i]];
const STAT_WORD = { VIGOR: 'vig', GRACE: 'gra', MIND: 'min', TECH: 'tec', VIG: 'vig', GRA: 'gra', MIN: 'min', TEC: 'tec' };
const NUM = String.raw`(\d+d\d+(?:\s*[+-]\s*\d+)?|d\d+|\d+)`, WHAT = String.raw`(Hyperdrive|EXP|Serum|Scraps|Energy|Health|HP|Fuel|Hull|Shields?|V-?Yen)`;

/** Which faction some words name: its name in the packs (whole or its first word), or the book's short forms. */
function whichFaction(words) {
  const w = String(words || '').trim().toLowerCase(), words1 = w.split(/\s+/);
  for (const f of FACTIONS) { const n = String(get('factions', f)?.name || '').toLowerCase(); if (n && (w === n || w.endsWith(n) || n.startsWith(w) || (words1.length && n.split(/\s+/)[0] === words1.at(-1)))) return f; }
  return FACTION_WORDS.find(([, re]) => re.test(words))?.[0] || '';
}
export const empty = () => ({ add: {}, favor: {}, gear: [], fight: [], fill: [], rand: [] });
export const isEmpty = e => !e || (!Object.keys(e.add || {}).length && !Object.keys(e.favor || {}).length && !(e.gear || []).length && !(e.fill || []).length && !(e.rand || []).length);
const plus = (o, k, n) => { if (typeof n === 'string' || typeof o[k] === 'string') o[k] = o[k] ? `${o[k]}+${n}` : n; else o[k] = (o[k] || 0) + n; };
const amount = s => (/^\d+$/.test(s) ? Number(s) : s.replace(/\s+/g, ''));

/** The effect written in a piece of text: "+1 Hyperdrive", "lose 5 Hull", "gain 120 Serum", "+1 Medusa Favor", "[[g:health-pack]]". */
export function readEffect(text, { gearToo = true } = {}) {
  const e = empty(), t = String(text || '');
  const lose = new RegExp(String.raw`\b(lose|loses|lost|spend|pay|pays|costs?)\s+${NUM}\s+${WHAT}`, 'gi'), gain = new RegExp(String.raw`(?:\b(?:gain|gains|get|gets|earn|earns|receive|receives|win|wins|find|finds|restore|restores|recover|recovers|heal|heals)\s+)?([+-])?${NUM}\s+${WHAT}\b(?!\s+(?:damage|dmg))`, 'gi');
  const taken = [];
  const more = new RegExp(String.raw`^(?:,\s*|\s+and\s+|\s*&\s*)${NUM}\s+${WHAT}`, 'i');
  for (const m of t.matchAll(lose)) {
    let at = m.index + m[0].length; const take = (num, what) => { const k = KEY[what.toLowerCase().replace(/s$/, '')] || KEY[what.toLowerCase()]; if (!k) return; const n = amount(num); plus(e.add, k, typeof n === 'number' ? -n : `-${n}`); };
    take(m[2], m[3]); for (let i = 0; i < 4; i++) { const n2 = more.exec(t.slice(at)); if (!n2) break; take(n2[1], n2[2]); at += n2[0].length; }      // "lose 3 Fuel and 4 Hull"
    taken.push([m.index, at]);
  }
  for (const m of t.matchAll(gain)) {
    if (taken.some(([a, b]) => m.index >= a && m.index < b)) continue;
    const before = t.slice(Math.max(0, m.index - 12), m.index); if (/\b(lose|spend|pay|costs?|for|deal|deals|take|takes)\s*$/i.test(before) && !m[1]) continue;      // "for 3 Serum each", "takes 6 Hull damage"
    if (!m[1] && !/\b(gain|gains|get|gets|earn|earns|receive|receives|win|wins|find|finds|restore|restores|recover|recovers|heal|heals)\s/i.test(m[0])) continue;
    const k = KEY[m[3].toLowerCase().replace(/s$/, '')] || KEY[m[3].toLowerCase()]; if (!k) continue; const n = amount(m[2]);
    plus(e.add, k, m[1] === '-' ? (typeof n === 'number' ? -n : `-${n}`) : n);
  }
  for (const m of t.matchAll(/([+-]\d+)\s+([A-Z][A-Za-z.\s]{1,30}?)\s+Favor/g)) { const f = whichFaction(m[2]); if (f) plus(e.favor, f, Number(m[1])); }
  for (const m of t.matchAll(/([+-]\d+)\s+Favor\s+(?:with|of)\s+(?:the\s+)?([A-Z][A-Za-z.\s]{1,30})/g)) { const f = whichFaction(m[2]); if (f) plus(e.favor, f, Number(m[1])); }
  if (gearToo) for (const m of t.matchAll(/(?:(\d+)\s+)?\[\[g:([a-z0-9-]+)(?:\|[^\]]*)?\]\]/g)) { const before = t.slice(Math.max(0, m.index - 40), m.index); if (/\b(lose|spend|use up|uses up|or use|for a|need|needs|with an?|buy|sell)\s+(?:an?\s+|\d+\s+)?$/i.test(before)) continue; if (!get('gear', m[2])) continue; for (let i = 0; i < Math.min(5, Number(m[1]) || 1); i++) e.gear.push(m[2]); }
  for (const m of t.matchAll(/\[\[e:([a-z0-9-]+)(?:\|[^\]]*)?\]\]/g)) if (/\bfight|attack|ambush|battle/i.test(t)) e.fight.push(m[1]);
  // "Energy back to 20", "Health back to full", "recover all Energy", "fully heal": topped up to the most it can be
  for (const m of t.matchAll(/\b(Energy|Health|HP|Hull|Fuel)\s+(?:back\s+)?to\s+(?:20|full|max(?:imum)?)\b|\b(?:recover|restore|regain|refill)s?\s+(?:all|full)\s+(?:your\s+)?(Energy|Health|HP|Hull|Fuel)\b|\bfull(?:y)?\s+(heal)/gi)) {
    const k = m[3] ? 'hp' : KEY[(m[1] || m[2]).toLowerCase()]; if (k && !e.fill.includes(k)) { e.fill.push(k); delete e.add[k]; } }
  // "a random HACK", "2 random narcobiotics": random gear of that kind
  const KINDS = { hack: 'hack', hacks: 'hack', drone: 'drone', drones: 'drone', cybertech: 'cyber', implant: 'cyber', implants: 'cyber', narcobiotic: 'narco', narcobiotics: 'narco', weapon: 'ranged', weapons: 'ranged', mod: 'mod', mods: 'mod', item: 'item', items: 'item', armor: 'armor' };
  for (const m of t.matchAll(/\b(an?|\d+)\s+random\s+([A-Za-z]+)/gi)) { const kind = KINDS[m[2].toLowerCase()]; if (kind) for (let i = 0; i < (/^\d+$/.test(m[1]) ? Math.min(5, Number(m[1])) : 1); i++) e.rand.push(kind); }
  // "+1 Medusa", "-2 Corsair" (Favor named only by the faction)
  for (const m of t.matchAll(/([+-]\d+)\s+([A-Z][A-Za-z.]+(?:\s+[A-Z][A-Za-z.]+)?)(?!\s+Favor)/g)) { if (KEY[m[2].toLowerCase()] || /^(Favor|Health|Energy|Serum|Scraps|EXP|Fuel|Hull|Shields?|Hyperdrive|Armor|VIGOR|GRACE|MIND|TECH)\b/i.test(m[2])) continue; const f = whichFaction(m[2]) || whichFaction(m[2].split(/\s+/)[0]); if (f && !(f in e.favor)) plus(e.favor, f, Number(m[1])); }
  return e;
}
/** Joins two effects. */
export function both(a, b) { const e = empty(); for (const x of [a, b]) { if (!x) continue; for (const [k, n] of Object.entries(x.add || {})) plus(e.add, k, n); for (const [k, n] of Object.entries(x.favor || {})) plus(e.favor, k, n); e.gear.push(...(x.gear || [])); e.fight.push(...(x.fight || [])); for (const k of x.fill || []) if (!e.fill.includes(k)) e.fill.push(k); e.rand.push(...(x.rand || [])); } return e; }
/** A row's own fields (gain, costs, favor, gear) as an effect. */
export function fieldEffect(row) {
  const e = empty(); if (!row) return e;
  for (const [k, n] of Object.entries(row.gain || {})) if (KEY[k] && n) plus(e.add, KEY[k], typeof n === 'number' ? n : String(n));
  for (const [k, n] of Object.entries(row.costs || {})) if (KEY[k] && n) plus(e.add, KEY[k], typeof n === 'number' ? -n : `-${n}`);
  for (const [f, n] of Object.entries(row.favor || {})) if (FACTIONS.includes(f) && n) plus(e.favor, f, Number(n));
  e.gear.push(...(row.gear || []).filter(id => get('gear', id))); e.fight.push(...(row.fight || []));
  return e;
}

/** What a row offers, split up: its stat rolls (each with what success and failure do), its choices, and what it simply gives. */
export function rowOffers(row) {
  const text = String(row?.text || '');
  const parts = [...text.matchAll(/\*\*([^*\n]{2,40})\*\*\s*:?/g)];
  const choices = parts.length >= 2 ? parts.map((m, i) => ({ label: m[1].replace(/[:.]$/, '').trim(), text: text.slice(m.index + m[0].length, parts[i + 1]?.index ?? text.length).trim() })).filter(c => c.text && !/^(W\.A\.R\.G\.|I\.S\.F\.|Medusa|Corsair|Synth|[A-Z .]+ Settlement)/.test(c.label)) : [];
  const rollsIn = s => { const out = [];
    for (const m of s.matchAll(/ROLL\s+(VIGOR|GRACE|MIND|TECH|VIG|GRA|MIN|TEC)\b((?:[^.;:]|[.:](?=\S))*?)(?:[:;,.]\s*)(?=success|Success|$|[A-Z])/g)) {
      const rest = s.slice(m.index + m[0].length), vs = /\[\[e:([a-z0-9-]+)/.exec(m[2] || '')?.[1] || '', ok = /\bsuccess(?:es)?\s*[:;,]?\s*(.*?)(?=[;.]?\s*\bfailure\b|$)/is.exec(rest), bad = /\bfailure\s*[:;,]?\s*(.*?)(?=(?:\.\s+[A-Z*]|$))/is.exec(rest);
      out.push({ stat: STAT_WORD[m[1]], vs, success: ok ? ok[1].trim() : '', failure: bad ? bad[1].trim() : '', at: m.index });
    }
    return out; };
  const rolls = rollsIn(text).map(r => ({ ...r, win: readEffect(r.success), lose: readEffect(r.failure) }));
  const opts = choices.map(c => ({ ...c, rolls: rollsIn(c.text).map(r => ({ ...r, win: readEffect(r.success), lose: readEffect(r.failure) })), eff: readEffect(c.text) }));
  // What the row gives outside any roll or choice: its own fields, or else what its words say (without the parts a roll or choice decides).
  let plain = text; for (const c of choices) plain = plain.replace(c.text, ''); for (const r of rolls) { plain = plain.replace(r.success, '').replace(r.failure, ''); }
  const fromFields = fieldEffect(row), words = readEffect(plain), base = isEmpty(fromFields) ? words : both(fromFields, { add: Object.fromEntries(Object.entries(words.add).filter(([k]) => !(k in fromFields.add))), favor: Object.fromEntries(Object.entries(words.favor).filter(([k]) => !(k in fromFields.favor))), gear: [], fight: [] });
  if (rolls.length || opts.length) { base.gear = base.gear.filter(id => !rolls.some(r => r.win.gear.includes(id) || r.lose.gear.includes(id)) && !opts.some(o => o.eff.gear.includes(id))); }
  return { rolls, choices: opts, plain: base };
}

/** Words for an effect: "+120 Serum, -6 Fuel, +1 I.S.F. Favor, Health Pack". */
export function effectText(e) {
  if (!e) return '';
  const nums = Object.entries(e.add || {}).map(([k, n]) => `${typeof n === 'number' ? (n > 0 ? '+' : '') + n : n.startsWith('-') ? n : `+${n}`} ${LABEL[k] || k}`);
  const fav = Object.entries(e.favor || {}).map(([f, n]) => `${n > 0 ? '+' : ''}${n} ${get('factions', f)?.name || f} Favor`);
  const gear = Object.entries((e.gear || []).reduce((m, id) => ({ ...m, [id]: (m[id] || 0) + 1 }), {})).map(([id, n]) => `${n > 1 ? `${n} × ` : ''}${get('gear', id)?.name || id}`);
  const RAND = { hack: 'HACK', drone: 'drone', cyber: 'cybertech implant', narco: 'narcobiotic', ranged: 'weapon', mod: 'weapon mod', item: 'item', armor: 'armor' };
  const fill = (e.fill || []).map(k => `${LABEL[k] || k} to full`), rand = (e.rand || []).map(k => `a random ${RAND[k] || k}`);
  return [...fill, ...nums, ...fav, ...gear, ...rand].join(', ');
}
/** Dice in an effect ("d4" Hull) are rolled when it's taken: the effect with plain numbers, and the rolls made. */
export function settle(e, rng) {
  const out = { add: {}, favor: { ...(e.favor || {}) }, gear: [...(e.gear || [])], fight: [...(e.fight || [])], fill: [...(e.fill || [])], rand: [...(e.rand || [])] }, rolled = [];
  for (const [k, n] of Object.entries(e.add || {})) {
    if (typeof n === 'number') { out.add[k] = n; continue; }
    const neg = String(n).startsWith('-'), r = roll(String(n).replace(/^[+-]/, '').replace(/\+-/g, '-'), rng); out.add[k] = neg ? -r.total : r.total; rolled.push(`${LABEL[k] || k} ${r.text}`);
  }
  return { e: out, rolled };
}
/** The most a sheet's Health can be (20, less what an implant or scar takes). */
export const maxHp = c => Math.max(1, 20 - (Number(c?.hpLoss) || 0));
/** Puts an effect on a Spacefarer's sheet and the ship. Ship numbers go to the ship; everything else to the sheet. Returns { c, ship, text, missed }. */
export function applyEffect(e0, { c, ship, rng } = {}) {
  const { e, rolled } = settle(e0, rng), c2 = c ? JSON.parse(JSON.stringify(c)) : null, s2 = ship ? { ...ship } : null, missed = [];
  for (const [k, n] of Object.entries(e.add)) {
    if (SHIP_KEYS.includes(k)) { if (!s2) { missed.push(`${n} ${LABEL[k]}`); continue; } s2[k] = Math.max(0, Math.min(k === 'shields' ? 99 : 20, (s2[k] || 0) + n)); continue; }
    if (!c2) { missed.push(`${n} ${LABEL[k] || k}`); continue; }
    const cap = k === 'hp' ? maxHp(c2) : k === 'energy' ? 20 : k === 'hyper' ? 5 : 99999;
    c2[k] = Math.max(0, Math.min(cap, (Number(c2[k]) || 0) + n));
  }
  for (const k of e.fill || []) { if (SHIP_KEYS.includes(k)) { if (s2) s2[k] = 20; else missed.push(`${LABEL[k]} to full`); } else if (c2) c2[k] = k === 'hp' ? maxHp(c2) : 20; else missed.push(`${LABEL[k] || k} to full`); }
  const pickRand = kind => { const all = AP.gear.filter(g => g.kind === kind && !g.quest); if (!all.length) return null; const i = Math.floor((rng || Math.random)() * all.length); return all[Math.min(all.length - 1, i)].id; };
  for (const kind of e.rand || []) { const id = pickRand(kind); if (id) { e.gear.push(id); rolled.push(`random ${kind}: ${get('gear', id)?.name || id}`); } }
  e.rand = [];
  if (c2) { for (const [f, n] of Object.entries(e.favor)) c2.favor = { ...(c2.favor || {}), [f]: (Number(c2.favor?.[f]) || 0) + n };
    for (const id of e.gear) { const g = get('gear', id); if (!g) { missed.push(id); continue; }
      // a hack or drone goes straight into a free memory slot (as the market does), else the inventory
      if (['hack', 'master', 'drone'].includes(g.kind) && Array.isArray(c2.memory) && !c2.memory.includes(g.id) && c2.memory.filter(Boolean).length < memorySlots(c2)) { c2.memory = [...c2.memory.filter(Boolean), g.id]; continue; }
      if (!addInv(c2, { id: g.id, name: g.name })) missed.push(g.name || id); } }
  else if (e.gear.length) missed.push(...e.gear.map(id => get('gear', id)?.name || id));
  return { c: c2, ship: s2, text: [effectText(e), rolled.length ? `(${rolled.join('; ')})` : ''].filter(Boolean).join(' '), missed };
}
export { STATS };

// ------------------------------------------------------------------ Abyssal Scars
/** The lasting marks a Spacefarer's scars leave (read from the scar rows' names and words, so a pack with other wording still works). */
export function scarMarks(c) {
  const m = { android: false, corrupted: false, symbiote: false, timewarp: false, wound: false };
  for (const x of c?.scarList || []) { const t = `${x.name || ''} ${x.text || ''}`;
    if (/android/i.test(t)) m.android = true; if (/corrupt|costs? 1 Energy more/i.test(t)) m.corrupted = true; if (/symbiote|never escape/i.test(t)) m.symbiote = true;
    if (/time\s*warp|younger/i.test(t)) m.timewarp = true; if (/lingering|wound|lose a Challenge/i.test(t)) m.wound = true; }
  return m;
}
/** What a scar row does to a sheet at once, from its words: stats changes, losing cybertech or EXP, a random implant. Returns { c, text }. */
export function scarOnSheet(c0, row, rng) {
  const c = JSON.parse(JSON.stringify(c0)), t = String(row?.text || ''), said = [];
  const statSet = /(TEC|TECH|VIG|VIGOR|GRA|GRACE|MIN|MIND)\s+becomes\s+(\d+)\s+and\s+every\s+other\s+stat\s+(\d+)/i.exec(t);
  if (statSet) { const k = { TEC: 'tec', TECH: 'tec', VIG: 'vig', VIGOR: 'vig', GRA: 'gra', GRACE: 'gra', MIN: 'min', MIND: 'min' }[statSet[1].toUpperCase()]; c.stats = Object.fromEntries(Object.keys(STATS).map(s => [s, s === k ? Number(statSet[2]) : Number(statSet[3])])); said.push(`${STATS[k]} is now ${statSet[2]}, every other stat ${statSet[3]}`); }
  const minus = /([+-]\d+)\s+to\s+all\s+(?:your\s+)?stats/i.exec(t);
  if (minus) { const by = Number(minus[1]); c.stats = Object.fromEntries(Object.entries(c.stats || {}).map(([s, v]) => [s, Math.max(0, v + by)])); said.push(`${by} to every stat`); }
  if (/lose\s+all\s+(?:your\s+)?cybertech/i.test(t)) { if ((c.cyber || []).filter(Boolean).length) said.push('all cybertech removed'); c.cyber = []; }
  if (/lose\s+(?:all\s+)?(?:your\s+)?(?:cybertech\s+and\s+(?:all\s+)?(?:your\s+)?)?EXP/i.test(t) || /all your EXP/i.test(t)) { if (c.exp) said.push(`${c.exp} EXP lost`); c.exp = 0; }
  if (/random\s+cybertech\s+implant/i.test(t)) {
    const pool = AP.gear.filter(g => g.kind === 'cyber' && !(c.cyber || []).includes(g.id));
    if (pool.length && (c.cyber || []).filter(Boolean).length < 6) { const g = pool[roll(`d${pool.length}`, rng).total - 1]; c.cyber = [...(c.cyber || []).filter(Boolean), g.id]; said.push(`${g.name} installed`); }
  }
  return { c, text: said.join('; ') };
}
