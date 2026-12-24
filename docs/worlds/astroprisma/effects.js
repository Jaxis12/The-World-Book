// What a result does, as data, so a page can offer it as buttons instead of bookkeeping by hand: the rewards, costs, Favor and gear
// of a table row (from its own fields, and from its words where the fields are empty), the stat rolls in it ("ROLL GRACE: success …;
// failure …") and the choices it offers ("**Help**: …  **Fight them**: …"). Used by the voyage's hex panel, the Roll tables page and fights.
// Words that pay later ("take it to a Settlement: 2 Energy Cells", "then return for 110 Serum") are kept apart as `later`, a quest step;
// a Favor the row asks for ("With +3 Medusa Favor: …") is a requirement (`need`), never a gain.
import { AP, get, FACTIONS, STATS } from './data.js';
import { addInv, takeInv, memorySlots } from './crew.js';
import { roll } from './dice.js';

/** The book's words for a number on the sheet or the ship, as the key it's kept under. */
export const KEY = { hyperdrive: 'hyper', hyper: 'hyper', exp: 'exp', serum: 'serum', scraps: 'scraps', energy: 'energy', health: 'hp', hp: 'hp', fuel: 'fuel', hull: 'hull', shields: 'shields', shield: 'shields', vyen: 'vyen', 'v-yen': 'vyen' };
/** Which numbers belong to the ship (the voyage keeps them) rather than to a Spacefarer's sheet. */
export const SHIP_KEYS = ['fuel', 'hull', 'shields'];
const LABEL = { hyper: 'Hyperdrive', exp: 'EXP', serum: 'Serum', scraps: 'Scraps', energy: 'Energy', hp: 'Health', fuel: 'Fuel', hull: 'Hull', shields: 'Shields', vyen: 'V-Yen' };
const FACTION_WORDS = [['federation', /I\.\s?S\.\s?F\.?|\bISF\b|Federation/i], ['warg', /W\.\s?A\.\s?R\.\s?G\.?|\bWARG\b/i], ['medusa', /Medusa/i], ['corsair', /Corsair/i], ['synth', /Synth/i]];
const STAT_WORD = { VIGOR: 'vig', GRACE: 'gra', MIND: 'min', TECH: 'tec', VIG: 'vig', GRA: 'gra', MIN: 'min', TEC: 'tec' };
const NUM = String.raw`(\d{1,3}(?:,\d{3})+(?!\d)|\d+d\d+(?:\s*[+-]\s*\d+)?|d\d+|\d+)`, WHAT = String.raw`(Hyperdrive|EXP|Serum|Scraps|Energy|Health|HP|Fuel|Hull|Shields?|V-?Yen)`;
const WORDN = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const GAINV = String.raw`gain|gains|get|gets|earn|earns|receive|receives|win|wins|find|finds|restore|restores|recover|recovers|heal|heals|gives?\s+you|gives|pays?\s+you|hands?\s+you|offers?\s+you|rewards?\s+you\s+with|reward:?|grants?`;
const GAIN_WORD = new RegExp(String.raw`\b(?:${GAINV})\s`, 'i');
/** Words before a piece of gear that mean it is not gained here (bought, sold, needed, used up, handed over), and words that mean it is. */
const NOT_GOT = /\b(buy|buys|may buy|purchase|sell|sells|trade|trades|need|needs|require|requires|use|uses|use up|spend|lose|loses|cost|costs|or use|for a|hand over|hands over|donate|donates|give|bring|show|have|has)\b/gi;
const GOT = /\b(gain|gains|get|gets|take|takes|keep|keeps|carry|carries|find|finds|receive|receives|win|wins|earn|earns|loot|give you|gives you|gives|trades you|reward|rewards)\b/gi;
/** Giving gear away ("Donate 2 [[g:health-pack]]", "Give him a Tesseract"): it leaves the sheet. */
const GIVE_AWAY = /\b(donate|donates|give\s+(?:them|him|her|it)|hand\s+over|hands\s+over|give\s+up)\b/i;
/** Words that start something paid later: a delivery, a return, a job to finish. */
const LATER = /\b(?:(?:then\s+)?return(?:s|ing)?\b(?=[^.;]*?\b(?:for|collect|get|paid|gives?)\b)|finish(?:es|ing)?\s+(?:it|the\s+job|the\s+mission|(?:his|her|their|its)\s+mission)\b|(?:by\s+)?taking\s+(?:it|them|her|him)\s+to\b|(?:take|carry|bring|escort|fly)\s+(?:it|them|her|him|the\s+[a-z]+)\s+(?:back\s+)?to\b|hand(?:ing)?\s+(?:it|them|the\s+[a-z]+)\s+in\b|sell(?:ing)?\s+(?:it|them)\s+(?:at|to)\b|deliver(?:s|ed|ing)?\b|when\s+(?:you|the\s+job|it|they|she|he)\b[^.;]*?\b(?:done|returns?|deliver\w*|finish\w*|complete\w*|back|arriv\w*)\b|(?:can|may)\s+later\b|\bin\s+(?:return|exchange)\b|visit\s+the\s+Settlement\s+to\s+collect|(?:going|getting|flying|travel(?:l)?ing|heading)\s+there\b|reward\b:?(?=\s+(?:\d|an?\b|\[\[)))/i;
const HANDS_IT = /\b(?:hand(?:ing)?|sell(?:ing)?|deliver(?:s|ing)?|taking|take|carry|bring|give)\s+(?:it|them|the\s+(?:goods|cargo|package|crate|parcel))\b|\bdelivering\b/i;
/** A trigger that comes after what it pays ("they give you X in return", "you can later sell it for X"): the whole clause is later. */
const LATER_TAIL = /^(?:when\b|(?:can|may)\s+later|in\s+(?:return|exchange))/i;
const RAND_KINDS = [[/^master\s+hacks?/i, 'master'], [/^melee\s+(?:weapon\s+)?mods?/i, 'mod:melee'], [/^ranged\s+(?:weapon\s+)?mods?/i, 'mod:ranged'], [/^(?:weapon\s+)?mods?\b/i, 'mod'], [/^melee\s+weapons?/i, 'melee'], [/^ranged\s+weapons?/i, 'ranged'], [/^weapons?/i, 'ranged'],
  [/^hacks?/i, 'hack'], [/^drones?/i, 'drone'], [/^(?:[A-Z][\w-]*\s+)*(?:cybertech|implants?)(?:\s+implants?)?/i, 'cyber'], [/^narcobiotics?/i, 'narco'], [/^grenades?/i, 'grenade'], [/^items?/i, 'item'], [/^armou?r/i, 'armor']];

/** Which faction some words name: its name in the packs (whole or its first word), or the book's short forms. */
function whichFaction(words) {
  const w = String(words || '').trim().toLowerCase(), words1 = w.split(/\s+/);
  for (const f of FACTIONS) { const n = String(get('factions', f)?.name || '').toLowerCase(); if (n && (w === n || w.endsWith(n) || n.startsWith(w) || (words1.length && n.split(/\s+/)[0] === words1.at(-1)))) return f; }
  return FACTION_WORDS.find(([, re]) => re.test(words))?.[0] || '';
}
export const empty = () => ({ add: {}, favor: {}, gear: [], fight: [], fill: [], rand: [] });
const LISTS = ['gear', 'fill', 'rand', 'per', 'cargo', 'hand', 'drop', 'later'];
/** Nothing to take now (a requirement alone is not something to take). */
export const isEmpty = e => !e || (!Object.keys(e.add || {}).length && !Object.keys(e.favor || {}).length && !Object.keys(e.stats || {}).length && !e.statPick && !(e.or || []).length && LISTS.every(k => !(e[k] || []).length));
const plus = (o, k, n) => { if (typeof n === 'string' || typeof o[k] === 'string') o[k] = o[k] ? `${o[k]}+${n}` : n; else o[k] = (o[k] || 0) + n; };
const amount = s => { const t = String(s).replace(/,(?=\d{3})/g, ''); return /^\d+$/.test(t) ? Number(t) : t.replace(/\s+/g, ''); };
const keyOf = what => KEY[what.toLowerCase().replace(/s$/, '')] || KEY[what.toLowerCase()];
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The clause a place in the text sits in (back to the last full stop, semicolon, colon or bold mark). */
const clauseTo = (t, i) => t.slice(0, i).split(/[.;:!?](?=\s)|\*\*/).at(-1);
const lastAt = (s, re) => { let at = -1; for (const m of s.matchAll(re)) at = m.index; return at; };
const notGained = (t, i) => { const cl = clauseTo(t, i), b = lastAt(cl, NOT_GOT); return /^\s*(?:\*\*)?\s*with\b/i.test(cl) || (b >= 0 && b > lastAt(cl, GOT)); };
/** A gear name in plain words reads as a gain when a gain word leads to it, or nothing but names, numbers and "a", "and" come before it. */
const readsGained = (bare, at) => { const cl = clauseTo(bare, at); if (lastAt(cl, GOT) >= 0 || lastAt(cl, new RegExp(GAIN_WORD.source.replace(/\\s$/, ''), 'gi')) >= 0) return true;
  return cl.replace(/\b[A-Z][\w'-]*|\b(?:an?|the|and|or|with|\d+)\b|[^A-Za-z]+/g, ' ').trim().split(/\s+/).filter(Boolean).length <= 1; };
/** Sentences, not split inside "I.S.F." or a link. */
const sentences = t => String(t).split(/(?<=[a-z0-9)\]*'’"][.!?])\s+|(?<=\b[A-Z]{2,}[.!?])\s+(?=[A-Z][a-z])/);
/** Gear named in plain words ("3 Terraform Seeds", "a Data Shard"), for the ids given: [{ id, n, at }]. */
function gearByName(bare, ids) {
  const out = [];
  for (const id of ids) { const name = get('gear', id)?.name; if (!name || name.length < 4) continue;
    const re = new RegExp(String.raw`(?:\b(\d+|a|an|one|two|three|four|five|six)\s+(?:[a-z-]+\s+)?)?(?<![A-Za-z0-9])${reEsc(name).replace(/s$/i, '').replace(/\\?\s+/g, String.raw`\s*`)}(?:s|es)?\b`, 'gi');
    for (const m of bare.matchAll(re)) out.push({ id, n: Math.min(9, Number(m[1]) || WORDN[String(m[1] || '').toLowerCase()] || 1), at: m.index, counted: /^\d|^(?:two|three|four|five|six)\b/i.test(m[1] || ''), each: /^\s*(?:for\s+each|each|per)\b/i.test(bare.slice(m.index + m[0].length)) }); }
  return out;
}
/** The thing "it" means in a delivery: the last gear linked or named before that place. */
function itBefore(t, ids) {
  let best = null;
  for (const m of t.matchAll(/\[\[g:([a-z0-9-]+)(?:\|[^\]]*)?\]\]/g)) if (get('gear', m[1]) && (!best || m.index > best.at)) best = { id: m[1], at: m.index, linked: true };
  const quest = AP.gear.filter(g => g.kind === 'quest').map(g => g.id), bare = t.replace(/\[\[[^\]]*\]\]/g, s => ' '.repeat(s.length));
  for (const g of gearByName(bare, [...new Set([...ids, ...quest])])) if (!best || g.at > best.at) best = { id: g.id, at: g.at, linked: ids.includes(g.id) };
  return best;
}
/** Splits off what is paid later: { now: the text without it, later: [{ text, alts: [{ label, eff }] }], carry: gear "it" you carry meanwhile }. */
function splitLater(t, opts) {
  const later = [], carry = []; let now = t;
  for (const s of sentences(t)) {
    const m = LATER.exec(s); if (!m) continue;
    const clause = s.slice(LATER_TAIL.test(m[0].replace(/^\W+/, '')) ? m.index - clauseTo(s, m.index).length : m.index).trim();      // "… when you deliver it": the whole clause
    const parts = clause.split(/,\s*or\s+|\s+or\s+(?=(?:sell|hand|give|take|deliver|return|bring|keep|trade|turn|swap)\w*\b)/i);
    const at = t.indexOf(s), it = itBefore(t.slice(0, at + s.indexOf(clause)), opts.names || []);
    const alts = parts.map(p => { const eff = readEffect(p, { ...opts, later: false, forGain: true }); if (it && (HANDS_IT.test(p) || HANDS_IT.test(clause))) eff.drop = [it.id]; return { label: p.replace(/\s+(?:for|to get|and get)\s+.*$/i, '').replace(/[,:;.]\s*$/, '').trim().replace(/^./, c => c.toUpperCase()).slice(0, 60), eff }; })
      .filter(a => !isEmpty({ ...a.eff, drop: [] }));
    if (!alts.length) continue;
    later.push({ text: clause.replace(/\*\*/g, '').slice(0, 240), alts });
    if (it && !it.linked && HANDS_IT.test(clause)) carry.push(it.id);      // "still carries a Tesseract… taking it to": you carry it till then
    now = now.replace(clause, ' ');
  }
  return { now, later, carry };
}

/** The effect written in a piece of text: "+1 Hyperdrive", "lose 5 Hull", "gain 120 Serum", "+1 Medusa Favor", "[[g:health-pack]]".
 *  opts.names: gear ids to find by name too; opts.thing: what "it" is when it goes in the Cargo Hold; opts.forGain: "for 200 Serum" is a gain. */
export function readEffect(text, opts = {}) {
  const { gearToo = true, names = [], forGain = false } = opts;
  const e = empty(); let t = String(text || '');
  if (opts.later !== false) { const sp = splitLater(t, opts); t = sp.now; if (sp.later.length) e.later = sp.later; e.gear.push(...sp.carry); }
  const need = (f, n, below) => { e.need = e.need || {}; (e.need[below ? 'under' : 'favor'] ||= {})[f] = n; };
  const per = (k, n, at) => { const after = t.slice(at); if (/^\s*for\s+each\s+(?:[a-z]+\s+)?(?:cybertech|implant)/i.test(after)) { (e.per ||= []).push({ k, n, of: 'cyber' }); return true; }
    if (typeof n === 'number' && /^\s*per\s+(?:ship|enemy|foe|target)\w*\s+(?:destroyed|defeated|killed|beaten)/i.test(after)) { const f = /\bfight\s+(\d+|two|three|four|five|six)\s/i.exec(t), x = f ? Number(f[1]) || WORDN[f[1].toLowerCase()] : 1; plus(e.add, k, n * x); return true; }      // all of them, once the fight is won
    return /^\s*(?:for\s+each|each|per|apiece)\b/i.test(after); };
  const lose = new RegExp(String.raw`\b(lose|loses|lost|spend|pay|pays|costs?|hand\s+over|hands\s+over|give\s+up|give(?:\s+(?:them|him|her|it))?)\s+${NUM}\s+${WHAT}\b`, 'gi'), gain = new RegExp(String.raw`(?:\b(?:${GAINV})\s+)?([+-])?${NUM}\s+${WHAT}\b(?!\s+(?:damage|dmg))`, 'gi');
  const taken = [], isName = end => /^\s+[A-Z][a-z]/.test(t.slice(end));      // "2 Energy Cells", "3 Health Packs": gear, not Energy or Health
  const more = new RegExp(String.raw`^(?:,\s*|\s+and\s+|\s*&\s*)([+-])?${NUM}\s+${WHAT}\b(?!\s+(?:damage|dmg))`, 'i');
  const chain = (at, sign) => { for (let i = 0; i < 4; i++) { const n2 = more.exec(t.slice(at)); if (!n2) break; const end = at + n2[0].length, k = keyOf(n2[3]), n = amount(n2[2]); at = end;
    if (!k || isName(end) || per(k, n, end)) continue; const neg = n2[1] ? n2[1] === '-' : sign < 0; plus(e.add, k, neg ? (typeof n === 'number' ? -n : `-${n}`) : n); } return at; };
  for (const m of t.matchAll(lose)) {
    const end = m.index + m[0].length, k = keyOf(m[3]), n = amount(m[2]), cl = clauseTo(t, m.index);
    if (/\b(at any time|any time|whenever|each time|every time|once per|you (?:can|may)|to have it|if you want)\b/i.test(cl)) { taken.push([m.index, end]); continue; }      // a cost of using it later, not now
    const theyPay = /^pays?$/i.test(m[1]) && /\b(they|he|she|who|it|which)\s+$/i.test(t.slice(Math.max(0, m.index - 8), m.index));      // "they pay 100 Serum": paid to you
    if (k && (isName(end) || per(k, n, end) || (/^give/i.test(m[1]) && /^\s+to\b/i.test(t.slice(end))))) { taken.push([m.index, end]); continue; }      // "Give 10 Fuel to a starship …, or sell it": an offer, not a cost
    if (k) plus(e.add, k, theyPay ? n : (typeof n === 'number' ? -n : `-${n}`));
    taken.push([m.index, chain(end, theyPay ? 1 : -1)]);      // "lose 3 Fuel and 4 Hull"
  }
  for (const m of t.matchAll(gain)) {
    if (taken.some(([a, b]) => m.index >= a && m.index < b)) continue;
    const before = t.slice(Math.max(0, m.index - 12), m.index); if (/\b(lose|spend|pay|costs?|deal|deals|take|takes)\s*$/i.test(before) && !m[1]) continue;      // "takes 6 Hull damage"
    if (!forGain && /\bfor\s*$/i.test(before) && !m[1]) continue;      // "for 3 Serum each" is a price
    if (/\bwith\s*$/i.test(before)) continue;      // "each with +15 HP": an enemy's numbers
    if (!m[1] && !GAIN_WORD.test(m[0]) && !forGain) continue;
    const k = keyOf(m[3]); if (!k) continue; const n = amount(m[2]), end = m.index + m[0].length; if (isName(end)) continue;
    if (!per(k, n, end)) plus(e.add, k, m[1] === '-' ? (typeof n === 'number' ? -n : `-${n}`) : n);
    taken.push([m.index, chain(end, m[1] === '-' ? -1 : 1)]);      // "+1 Hyperdrive and 5 Energy"
  }
  const favorAt = (f, n, at, end) => { if (!f) return; const after = t.slice(end);
    if (/\b(?:with|if you have|have|requires?|needs?|at least|only with)\s+(?:at\s+least\s+)?$/i.test(t.slice(Math.max(0, at - 30), at)) || /^\s*or\s+(?:more|higher|above)/i.test(after)) return need(f, n);
    if (/^\s*or\s+(?:less|lower|below)/i.test(after)) return need(f, n, true);
    plus(e.favor, f, n); };
  for (const m of t.matchAll(/([+-]\d+)\s+([A-Z][A-Za-z.\s]{1,30}?)\s+Favor/g)) favorAt(whichFaction(m[2]), Number(m[1]), m.index, m.index + m[0].length);
  for (const m of t.matchAll(/([+-]\d+)\s+Favor\s+(?:with|of)\s+(?:the\s+)?([A-Z][A-Za-z.\s]{1,30})/g)) favorAt(whichFaction(m[2]), Number(m[1]), m.index, m.index + m[0].length);
  for (const m of t.matchAll(/\b([A-Z][A-Za-z.]*(?:\s+[A-Z][A-Za-z.]*)?)\s+Favor\s+([+-]?\d+)\s+or\s+(more|higher|above|less|lower|below)\b/g)) { const f = whichFaction(m[1]); if (f) need(f, Number(m[2]), /less|lower|below/.test(m[3])); }
  if (gearToo) {
    const away = (at, id, n) => { const cl = clauseTo(t, at); if (GIVE_AWAY.test(cl) && !/\b(up to|any number|as many)\b/i.test(cl) && lastAt(cl, GOT) < lastAt(cl, NOT_GOT)) for (let i = 0; i < n; i++) (e.drop ||= []).push(id); };
    for (const m of t.matchAll(/(?:\b(\d+|two|three|four|five|six)\s+)?\[\[g:([a-z0-9-]+)(?:\|[^\]]*)?\]\]/gi)) { if (!get('gear', m[2])) continue; const n = Math.min(9, Number(m[1]) || WORDN[String(m[1] || '').toLowerCase()] || 1); if (notGained(t, m.index)) { away(m.index, m[2], n); continue; } for (let i = 0; i < n; i++) e.gear.push(m[2]); }
    const bare = t.replace(/\[\[[^\]]*\]\]/g, s => ' '.repeat(s.length));
    for (const g of gearByName(bare, names.filter(id => !e.gear.includes(id)))) { if (g.each) continue; if (notGained(bare, g.at)) { away(g.at, g.id, g.n); continue; } if (!g.counted && !readsGained(bare, g.at)) continue; for (let i = 0; i < g.n; i++) e.gear.push(g.id); }
    // "1 [[g:data-shard]] or 2 [[g:energy-cell]]", "[[g:a]], [[g:b]] or [[g:c]]": one of them
    const L = String.raw`(?:(?:\d+|an?|one|two|three)\s+)?\[\[g:[a-z0-9-]+(?:\|[^\]]*)?\]\]`, orG = new RegExp(String.raw`(?:${L},\s*)*${L}\s+or\s+${L}`, 'i').exec(t);
    if (orG && !e.or && !notGained(t, orG.index)) { const alts = [...orG[0].matchAll(/(?:(\d+|an?|one|two|three)\s+)?\[\[g:([a-z0-9-]+)/gi)].map(m => ({ id: m[2], n: Math.min(9, Number(m[1]) || WORDN[String(m[1] || '').toLowerCase()] || 1) }));
      if (alts.every(a => e.gear.includes(a.id))) { e.gear = e.gear.filter(id => !alts.some(a => a.id === id)); e.or = alts.map(a => ({ ...empty(), gear: Array(a.n).fill(a.id) })); } }
  }
  for (const m of t.matchAll(/\[\[[es]:([a-z0-9-]+)(?:\|[^\]]*)?\]\]/g)) if (/\bfight|attack|ambush|battle|defeat|opens fire|comes for you/i.test(t)) e.fight.push(m[1]);
  // "Energy back to 20", "Health back to full", "recover all Energy", "fully heal", "restores your Health": topped up to the most it can be
  for (const m of t.matchAll(/\b(Energy|Health|HP|Hull|Fuel)(?:(?:\s*,\s*|\s+and\s+)(?:Energy|Health|HP|Hull|Fuel))+\s+(?:back\s+)?to\s+(?:20|full|max(?:imum)?)\b/gi)) for (const w of m[0].match(/Energy|Health|HP|Hull|Fuel/gi)) { const k = KEY[w.toLowerCase()]; if (k && !e.fill.includes(k)) { e.fill.push(k); delete e.add[k]; } }
  for (const m of t.matchAll(/\b(Energy|Health|HP|Hull|Fuel)\s+(?:back\s+)?to\s+(?:20|full|max(?:imum)?)\b|\b(?:recover|restore|regain|refill)s?\s+(?:all|full)\s+(?:your\s+)?(Energy|Health|HP|Hull|Fuel)\b|\bfull(?:y)?\s+(heal)|\b(?:restores?|refills?)\s+your\s+(Energy|Health|HP|Hull|Fuel)\b(?!\s+(?:by|to)\s+\d)/gi)) {
    const k = m[3] ? 'hp' : KEY[(m[1] || m[2] || m[4]).toLowerCase()]; if (k && !e.fill.includes(k)) { e.fill.push(k); delete e.add[k]; } }
  // "a random HACK", "2 random narcobiotics", "a random melee weapon mod": random gear of that kind
  for (const m of t.matchAll(/\b(an?|\d+|two|three)\s+random\s+([A-Za-z][A-Za-z\s-]{0,40})/gi)) { const kind = RAND_KINDS.find(([re]) => re.test(m[2]))?.[1]; if (!kind || notGained(t, m.index) || /\bfor\s*$/i.test(t.slice(0, m.index))) continue; const k = Number(m[1]) || WORDN[m[1].toLowerCase()] || 1; for (let i = 0; i < Math.min(5, k); i++) e.rand.push(kind); }
  // "+1 Medusa", "-2 Corsair" (Favor named only by the faction)
  for (const m of t.matchAll(/([+-]\d+)\s+([A-Z][A-Za-z.]+(?:\s+[A-Z][A-Za-z.]+)?)(?!\s+Favor)/g)) { if (KEY[m[2].toLowerCase()] || /^(Favor|Health|Energy|Serum|Scraps|EXP|Fuel|Hull|Shields?|Hyperdrive|Armor|VIGOR|GRACE|MIND|TECH)\b/i.test(m[2])) continue; const f = whichFaction(m[2]) || whichFaction(m[2].split(/\s+/)[0]); if (f && !(f in e.favor) && !(e.need?.favor && f in e.need.favor)) favorAt(f, Number(m[1]), m.index, m.index + m[0].length); }
  // "+1 to a stat of your choice, for good"
  const sp = /([+-]\d+)\s+to\s+(?:a|one|any)\s+stat\s+of\s+your\s+choice/i.exec(t); if (sp) e.statPick = Number(sp[1]);
  // "keep it in your cargo hold": the thing goes in the ship's Cargo Hold (with what it does, in words)
  const cg = /\b(?:keep|put|store|stow|load)\s+(?:it|them)\s+in(?:to)?\s+(?:your|the)\s+cargo\s+hold\b[;,.]?\s*([^.]*)/i.exec(t);
  if (cg) { e.cargo = [{ name: `${opts.thing || 'It'}${cg[1] ? ` (${cg[1].trim().replace(/[;,.]$/, '')})` : ''}`.slice(0, 90) }]; }
  // "hand over 3 inventory items or 100 Serum": one or the other (the items are taken off the sheet by hand)
  const hi = new RegExp(String.raw`\b(?:hand\s+over|give\s+up|give\s+them|lose)\s+(\d+|an?|one|two|three|four|five)\s+(?:inventory\s+)?items?\b(?:\s+or\s+${NUM}\s+${WHAT})?`, 'i').exec(t);
  if (hi) { const n = Number(hi[1]) || WORDN[hi[1].toLowerCase()] || 1, items = { ...empty(), hand: [`hand over ${n} inventory item${n > 1 ? 's' : ''}`] };
    if (hi[2]) { const k = keyOf(hi[3]), v = amount(hi[2]); if (k && e.add[k] !== undefined) { plus(e.add, k, typeof v === 'number' ? v : `+${v}`); if (e.add[k] === 0) delete e.add[k]; } e.or = [items, { ...empty(), add: k ? { [k]: typeof v === 'number' ? -v : `-${v}` } : {} }]; }
    else e.hand = items.hand; }
  return e;
}
/** Joins two effects. */
export function both(a, b) {
  const e = empty();
  for (const x of [a, b]) { if (!x) continue; for (const [k, n] of Object.entries(x.add || {})) plus(e.add, k, n); for (const [k, n] of Object.entries(x.favor || {})) plus(e.favor, k, n);
    e.gear.push(...(x.gear || [])); e.fight.push(...(x.fight || [])); for (const k of x.fill || []) if (!e.fill.includes(k)) e.fill.push(k); e.rand.push(...(x.rand || []));
    for (const k of ['per', 'cargo', 'hand', 'drop', 'later']) if ((x[k] || []).length) e[k] = [...(e[k] || []), ...x[k]];
    for (const [k, n] of Object.entries(x.stats || {})) { e.stats = e.stats || {}; plus(e.stats, k, n); } if (x.statPick) e.statPick = (e.statPick || 0) + x.statPick;
    if (x.need) for (const [w, o] of Object.entries(x.need)) for (const [f, n] of Object.entries(o)) { e.need = e.need || {}; (e.need[w] ||= {})[f] = n; } }
  return e;
}
/** A row's own fields (gain, costs, favor, gear) as an effect. */
export function fieldEffect(row) {
  const e = empty(); if (!row) return e;
  for (const [k, n] of Object.entries(row.gain || {})) if (KEY[k] && n) plus(e.add, KEY[k], typeof n === 'number' ? n : String(n));
  for (const [k, n] of Object.entries(row.costs || {})) if (KEY[k] && n) plus(e.add, KEY[k], typeof n === 'number' ? -n : `-${n}`);
  for (const [f, n] of Object.entries(row.favor || {})) if (FACTIONS.includes(f) && n) plus(e.favor, f, Number(n));
  e.gear.push(...(row.gear || []).filter(id => get('gear', id))); e.fight.push(...(row.fight || []));
  return e;
}
/** Does an effect give anything (not only take)? */
const gives = e => Object.values(e.add || {}).some(n => typeof n === 'number' ? n > 0 : !String(n).startsWith('-')) || Object.values(e.favor || {}).some(n => n > 0) || ['gear', 'fill', 'rand', 'per', 'cargo', 'later'].some(k => (e[k] || []).length) || !!e.statPick || Object.keys(e.stats || {}).length > 0;
const FIGHT_WORD = /\b(fight|fights|defeat|defeats|attack|destroy|beat|win|wins|battle)\b|\[\[[es]:/i;
const WIN_WORD = /\b(win|wins|won|loot|after|afterwards|if you (?:win|beat|defeat)|beat|defeat|defeats|kill|destroy|steal)\b/i;
const FIGHT_AT = /\[\[[es]:|\b(fight|fights|attack|attacks|ambush|comes for you|opens fire|battle)\b/i, GAIN_AT = /\[\[g:|\b(gain|gains|get|gets|take|takes|find|finds|receive|keep|free)\b|\+\d/i;
const firstAt = (s, re) => { const m = re.exec(String(s)); return m ? m.index : -1; };
/** The words of a need, for a label: "Medusa Sector Favor 3 or more". */
export const needText = need => [...Object.entries(need?.favor || {}).map(([f, n]) => `${get('factions', f)?.name || f} Favor ${n} or more`), ...Object.entries(need?.under || {}).map(([f, n]) => `${get('factions', f)?.name || f} Favor ${n} or less`)].join(', ');
/** Why a Spacefarer can't take an effect that asks for some Favor (or '' when they can). */
export function needProblem(e, c) {
  const bad = [];
  for (const [f, n] of Object.entries(e?.need?.favor || {})) { const has = Number(c?.favor?.[f]) || 0; if (has < n) bad.push(`${get('factions', f)?.name || f} Favor ${n} or more (${c?.name || 'they'} ha${c?.name ? 's' : 've'} ${has})`); }
  for (const [f, n] of Object.entries(e?.need?.under || {})) { const has = Number(c?.favor?.[f]) || 0; if (has > n) bad.push(`${get('factions', f)?.name || f} Favor ${n} or less (${c?.name || 'they'} ha${c?.name ? 's' : 've'} ${has})`); }
  for (const [id, n] of Object.entries((e?.drop || []).reduce((m, x) => ({ ...m, [x]: (m[x] || 0) + 1 }), {}))) { const has = (c?.inv || []).filter(x => x.id === id).reduce((s, x) => s + (Number(x.n) || 1), 0); if (has < n) bad.push(`${n > 1 ? `${n} × ` : 'a '}${get('gear', id)?.name || id} to hand over (${c?.name || 'they'} ha${c?.name ? 's' : 've'} ${has})`); }
  return bad.length ? `This needs ${bad.join(' and ')}.` : '';
}

/** What a row offers, split up: its stat rolls (each with what success and failure do), its choices, what it gives if you have some Favor
 *  (ifs), and what it simply gives (plain). fightRow: the row starts a fight; afterFight (on plain and on each choice): its rewards wait for the win. */
export function rowOffers(row, { quest = false } = {}) {
  const text = String(row?.text || ''), names = [...new Set((row?.gear || []).filter(id => get('gear', id)))];
  const thing = /\b(?:An?|The)\s+((?:[A-Z][\w-]*\s+){0,3}[A-Z][\w-]*)/.exec(text.replace(/\[\[[^\]]*\]\]/g, ''))?.[1] || '';
  const opt = { names, thing }, rd = s => readEffect(s, opt);
  const parts = [...text.matchAll(/\*\*([^*\n]{2,40})\*\*\s*:?/g)];
  let choices = parts.length >= 2 ? parts.map((m, i) => ({ label: m[1].replace(/[:.]$/, '').trim(), text: text.slice(m.index + m[0].length, parts[i + 1]?.index ?? text.length).trim() })).filter(c => c.text && (!/^(W\.A\.R\.G\.|I\.S\.F\.|Medusa|Corsair|Synth|[A-Z .]+ Settlement)/.test(c.label) || /Favor\s+[+-]?\d+\s+or\b/.test(c.label)) && !/^(success|failure)\b/i.test(c.label)) : [];
  // choices without bold: "Accept: … Refuse: …", "Chase the hackers: … Or carry the crew to the nearest Settlement: …"
  if (!choices.length) { const lab = /^(?:Or\s+)?([A-Za-z][A-Za-z' -]{1,40}?):\s+(\S[\s\S]*)$/, cand = sentences(text).map(s => lab.exec(s.trim())).filter(m => m && m[1].split(/\s+/).length <= 7 && !/^(win|loot|reward|contents|inside|success|failure|note|place|event|afterwards|tier|skill|passive|cost|effect|unsealed)$|^roll\b/i.test(m[1].trim()));
    if (cand.length >= 2) choices = cand.map(m => ({ label: m[1].trim().replace(/^./, c => c.toUpperCase()), text: m[2].trim() })); }
  const rollsIn = s => { const out = [];
    for (const m of s.matchAll(/ROLL\s+(VIGOR|GRACE|MIND|TECH|VIG|GRA|MIN|TEC)\b((?:[^.;:]|[.:](?=\S))*?)(?:[:;,.]\s*)(?=\**(?:success|Success)|$|\**[A-Z])/g)) {
      const rest = s.slice(m.index + m[0].length), vs = /\[\[e:([a-z0-9-]+)/.exec(m[2] || '')?.[1] || '', ok = /\bsuccess(?:es)?\s*[:;,]?\**\s*(.*?)(?=[;.]?\s*\**\s*\bfailure\b|\s\|\s|\.?\s+(?:Or\s+)?ROLL\s+[A-Z]|$)/is.exec(rest), bad = /\bfailure\s*[:;,]?\**\s*(.*?)(?=(?:\.\s+[A-Z*]|\.?\s\|\s|$))/is.exec(rest);
      out.push({ stat: STAT_WORD[m[1]], vs, success: ok ? ok[1].replace(/\*\*\s*$/, '').trim() : '', failure: bad ? bad[1].trim() : '', at: m.index });
    }
    return out; };
  const rolls = rollsIn(text).map(r => ({ ...r, win: rd(r.success), lose: rd(r.failure) }));
  // a choice that only names a price ("**Buy your freedom**: 120 Serum") costs it
  const priced = c => { const e = rd(c.text), m = new RegExp(String.raw`^\s*${NUM}\s+${WHAT}\b`, 'i').exec(c.text);
    if (/\b(?:gain|take|keep|get)\s+it\b/i.test(c.text)) for (const g of gearByName(` ${c.label} `, names)) if (!e.gear.includes(g.id)) e.gear.push(g.id);      // "**Steal the Tesseract:** gain it\"
    if (m && !(keyOf(m[2]) in e.add) && !/\b(per|each)\b/i.test(c.text)) { const k = keyOf(m[2]), n = amount(m[1]), cost = /\b(buy|pay|bribe|bail|fee|toll|price|freedom)\b/i.test(c.label); if (k) e.add[k] = cost ? (typeof n === 'number' ? -n : `-${n}`) : n; }      // "**Bribe**: 100 Serum" costs it; "Fight it: 80 Scraps" gives it
    for (const m2 of `${c.label}:`.matchAll(/\b([A-Z][A-Za-z.]*(?:\s+[A-Z][A-Za-z.]*)?)\s+Favor\s+([+-]?\d+)\s+or\s+(more|higher|above|less|lower|below)\b/g)) { const f = whichFaction(m2[1]); if (f) { e.need = e.need || {}; (e.need[/less|lower|below/.test(m2[3]) ? 'under' : 'favor'] ||= {})[f] = Number(m2[2]); } }
    return e; };
  let opts = choices.map(c => ({ ...c, rolls: rollsIn(c.text).map(r => ({ ...r, win: rd(r.success), lose: rd(r.failure) })), eff: priced(c) }));
  // "**Surrender**: hand over 3 items or 100 Serum": one button for each way of paying
  opts = opts.flatMap(c => (c.eff.or?.length ? c.eff.or.map(alt => ({ ...c, label: `${c.label}: ${effectText(alt)}`, eff: both({ ...c.eff, or: undefined }, alt) })) : [c]));
  // What the row gives outside any roll or choice: its own fields, or else what its words say (without the parts a roll or choice decides).
  let plain = text; for (const c of choices) plain = plain.replace(c.text, ''); for (const r of rolls) { plain = plain.replace(r.success, '').replace(r.failure, ''); }
  // "With +3 Medusa Favor: …", "**Synth Favor +3 or more**: …": given only to someone with that Favor
  const ifs = [];
  for (const s of sentences(plain)) {
    const a = /^\s*(?:\*\*)?\s*(?:With|If you have|Only with)\s+(?:at\s+least\s+)?([+-]?\d+)\s+([A-Z][A-Za-z.\s]{1,30}?)\s+Favor\b(?:\s+or\s+more)?\s*(?:\*\*)?\s*[:,]?\s*([\s\S]*)$/.exec(s), b = a ? null : /^\s*(?:\*\*)?\s*([A-Z][A-Za-z.]*(?:\s+[A-Z][A-Za-z.]*)?)\s+Favor\s+([+-]?\d+)\s+or\s+(more|higher|above|less|lower|below)\s*(?:\*\*)?\s*[:,]?\s*([\s\S]*)$/.exec(s);
    const f = a ? whichFaction(a[2]) : b ? whichFaction(b[1]) : ''; if (!f) continue;
    const n = Number(a ? a[1] : b[2]), under = b ? /less|lower|below/.test(b[3]) : false, eff = rd(a ? a[3] : b[4]); delete eff.need;
    if (isEmpty(eff)) continue;
    eff.need = { [under ? 'under' : 'favor']: { [f]: n } }; ifs.push({ label: `With ${get('factions', f)?.name || f} Favor ${n} or ${under ? 'less' : 'more'}`, text: s.trim(), eff, orRoll: rolls.length > 0 && /\bor\s+ROLL\b/i.test(text) });
    plain = plain.replace(s, ' ');
  }
  const fromFields = fieldEffect(row), words = rd(plain); delete words.need;
  // anything a roll, a choice, a Favor branch or a later step gives is theirs, not the row's to give at once
  const elsewhere = [...rolls.flatMap(r => [r.win, r.lose]), ...opts.flatMap(o => [o.eff, ...o.rolls.flatMap(r => [r.win, r.lose])]), ...ifs.map(x => x.eff)];
  const laters = [...(words.later || []), ...elsewhere.flatMap(x => x.later || [])].flatMap(l => l.alts.map(a => a.eff));
  const other = [...elsewhere, ...laters], inOther = (part, k) => other.some(x => x[part] && k in x[part]), gearOther = id => other.some(x => (x.gear || []).includes(id));
  const bare = text.replace(/\[\[[^\]]*\]\]/g, s => ' '.repeat(s.length)), pbare = plain.replace(/\[\[[^\]]*\]\]/g, s => ' '.repeat(s.length));
  const links = id => [...text.matchAll(/(?:\b(\d+|two|three|four|five|six)\s+)?\[\[g:([a-z0-9-]+)/gi)].filter(m => m[2] === id).map(m => ({ at: m.index, n: Number(m[1]) || WORDN[String(m[1] || '').toLowerCase()] || 1, t: text }));
  const refused = id => [...links(id), ...gearByName(bare, [id]).map(g => ({ ...g, t: bare }))].some(m => m.each || notGained(m.t, m.at));
  const shown = id => Math.max(0, ...gearByName(pbare, [id]).map(g => g.n));
  const base = empty();
  for (const [k, n] of Object.entries(fromFields.add)) if (!inOther('add', k)) plus(base.add, k, n);
  for (const [k, n] of Object.entries(words.add)) if (!(k in fromFields.add)) plus(base.add, k, n);
  for (const [f, n] of Object.entries(fromFields.favor)) if (!inOther('favor', f)) plus(base.favor, f, n);
  for (const [f, n] of Object.entries(words.favor)) if (!(f in fromFields.favor)) plus(base.favor, f, n);
  for (const id of names) { const w = words.gear.filter(x => x === id).length, k = w || (gearOther(id) || refused(id) || (words.or || []).some(o => o.gear.includes(id)) ? 0 : Math.max((row.gear || []).filter(x => x === id).length, shown(id))); for (let i = 0; i < k; i++) base.gear.push(id); }
  base.gear.push(...words.gear.filter(id => !names.includes(id)));
  base.fight = isEmpty(fromFields) ? words.fight : fromFields.fight;
  for (const k of ['fill', 'rand', 'per', 'cargo', 'hand', 'drop', 'later']) if ((words[k] || []).length) base[k] = [...words[k]];
  if (words.stats) base.stats = words.stats; if (words.or) base.or = words.or;
  // "+1 to a stat of your choice": one button per stat; "hand over 3 items or 100 Serum" outside a choice: one button per way
  if (words.statPick && !opts.length) opts = Object.entries(STATS).map(([k, name]) => ({ label: `${words.statPick > 0 ? '+' : ''}${words.statPick} ${name.toUpperCase()}`, text: '', rolls: [], eff: { ...empty(), stats: { [k]: words.statPick } } }));
  else if (words.statPick) base.statPick = words.statPick;
  if (base.or?.length && !opts.length) { opts = base.or.map(alt => ({ label: effectText(alt), text: '', rolls: [], eff: alt })); delete base.or; }
  // a job (a mission or sidequest row): what it pays is a quest step, paid when it's done
  if (quest && gives({ ...base, later: [] })) { const now = { ...base, later: [] }; base.later = [{ text: text.split(/\s\|\s/)[0].replace(/\*\*/g, '').slice(0, 240), alts: [{ label: 'Done', eff: now }] }, ...(base.later || [])];
    for (const k of ['add', 'favor']) base[k] = {}; for (const k of ['gear', 'fill', 'rand', 'per', 'cargo', 'hand', 'drop']) base[k] = []; delete base.stats; delete base.statPick; }
  // rewards wait for a won fight, unless the words give them first ("you get a free drink, then someone comes for you")
  const fightRow = !!(row?.fight?.length || words.fight.length);
  const waits = (s, e) => { if (!fightRow || !gives(e)) return false; if (WIN_WORD.test(s)) return true; const f = firstAt(s, FIGHT_AT), g = firstAt(s, GAIN_AT); return f < 0 || g < 0 || f < g; };
  for (const o of opts) o.afterFight = /\b(fight|fights|defeat|defeats|attack|ambush|destroy|beat|win|wins|battle|kill)\b/i.test(`${o.label} ${o.text}`) && waits(`${o.label}: ${o.text}`, o.eff);
  return { rolls, choices: opts, ifs, plain: base, fightRow, afterFight: !quest && waits(plain, base) };
}

/** Words for an effect: "+120 Serum, -6 Fuel, +1 I.S.F. Favor, Health Pack". (What comes later is not in it: see laterText.) */
export function effectText(e) {
  if (!e) return '';
  const nums = Object.entries(e.add || {}).map(([k, n]) => `${typeof n === 'number' ? (n > 0 ? '+' : '') + n : n.startsWith('-') ? n : `+${n}`} ${LABEL[k] || k}`);
  const per = (e.per || []).map(p => `${p.n > 0 ? '+' : ''}${p.n} ${LABEL[p.k] || p.k} per cybertech implant`);
  const fav = Object.entries(e.favor || {}).map(([f, n]) => `${n > 0 ? '+' : ''}${n} ${get('factions', f)?.name || f} Favor`);
  const gear = Object.entries((e.gear || []).reduce((m, id) => ({ ...m, [id]: (m[id] || 0) + 1 }), {})).map(([id, n]) => `${n > 1 ? `${n} × ` : ''}${get('gear', id)?.name || id}`);
  const RAND = { hack: 'HACK', master: 'MASTER HACK', drone: 'drone', cyber: 'cybertech implant', narco: 'narcobiotic', ranged: 'ranged weapon', melee: 'melee weapon', mod: 'weapon mod', 'mod:melee': 'melee weapon mod', 'mod:ranged': 'ranged weapon mod', grenade: 'grenade', item: 'item', armor: 'armor' };
  const fill = (e.fill || []).map(k => `${LABEL[k] || k} to full`), rand = (e.rand || []).map(k => `a random ${RAND[k] || k}`);
  const stats = Object.entries(e.stats || {}).map(([k, n]) => `${n > 0 ? '+' : ''}${n} ${(STATS[k] || k).toUpperCase()}`), pick = e.statPick ? [`${e.statPick > 0 ? '+' : ''}${e.statPick} to a stat of your choice`] : [];
  const cargo = (e.cargo || []).map(x => `${x.name} into the Cargo Hold`), drop = Object.entries((e.drop || []).reduce((m, id) => ({ ...m, [id]: (m[id] || 0) + 1 }), {})).map(([id, n]) => `hand over ${n > 1 ? `${n} × ` : 'the '}${get('gear', id)?.name || id}`);
  return [...fill, ...nums, ...per, ...fav, ...gear, ...rand, ...stats, ...pick, ...cargo, ...(e.hand || []), ...drop].join(', ');
}
/** Words for what an effect pays later: "2 × Energy Cell, +1 Synth Arch Favor (taking it to the nearest Settlement)". */
export const laterText = e => (e?.later || []).map(l => `${l.alts.map(a => effectText(a.eff)).join(' or ')} (${l.text.replace(/[.;]\s*$/, '')})`).join('; ');
/** Dice in an effect ("d4" Hull) are rolled when it's taken: the effect with plain numbers, and the rolls made. */
export function settle(e, rng) {
  const out = { ...JSON.parse(JSON.stringify(e || {})), add: {}, favor: { ...(e.favor || {}) }, gear: [...(e.gear || [])], fight: [...(e.fight || [])], fill: [...(e.fill || [])], rand: [...(e.rand || [])] }, rolled = [];
  for (const [k, n] of Object.entries(e.add || {})) {
    if (typeof n === 'number') { out.add[k] = n; continue; }
    const neg = String(n).startsWith('-'), r = roll(String(n).replace(/^[+-]/, '').replace(/\+-/g, '-'), rng); out.add[k] = neg ? -r.total : r.total; rolled.push(`${LABEL[k] || k} ${r.text}`);
  }
  return { e: out, rolled };
}
/** The most a sheet's Health can be (20, less what an implant or scar takes). */
export const maxHp = c => Math.max(1, 20 - (Number(c?.hpLoss) || 0));
/** Puts an effect on a Spacefarer's sheet and the ship. Ship numbers go to the ship; everything else to the sheet. Returns { c, ship, text, missed }.
 *  A thing for the Cargo Hold goes in the ship's hold (or, with cargoToSheet or a full hold, the sheet's inventory). */
export function applyEffect(e0, { c, ship, rng, cargoToSheet = false } = {}) {
  const { e, rolled } = settle(e0, rng), c2 = c ? JSON.parse(JSON.stringify(c)) : null, s2 = ship ? { ...ship, cargo: [...(ship.cargo || [])] } : null, missed = [];
  for (const p of e.per || []) { const n = p.n * (c2 ? (c2.cyber || []).filter(Boolean).length : 0); if (n) plus(e.add, p.k, n); rolled.push(`${p.n} ${LABEL[p.k] || p.k} × ${c2 ? (c2.cyber || []).filter(Boolean).length : 0} implants`); }
  for (const [k, n] of Object.entries(e.add)) {
    if (SHIP_KEYS.includes(k)) { if (!s2) { missed.push(`${n} ${LABEL[k]}`); continue; } s2[k] = Math.max(0, Math.min(k === 'shields' ? 99 : 20, (s2[k] || 0) + n)); continue; }
    if (!c2) { missed.push(`${n} ${LABEL[k] || k}`); continue; }
    const cap = k === 'hp' ? maxHp(c2) : k === 'energy' ? 20 : k === 'hyper' ? 5 : 99999;
    c2[k] = Math.max(0, Math.min(cap, (Number(c2[k]) || 0) + n));
  }
  for (const k of e.fill || []) { if (SHIP_KEYS.includes(k)) { if (s2) s2[k] = 20; else missed.push(`${LABEL[k]} to full`); } else if (c2) c2[k] = k === 'hp' ? maxHp(c2) : 20; else missed.push(`${LABEL[k] || k} to full`); }
  const pickRand = kind => { const [k, req] = kind.split(':'), all = AP.gear.filter(g => !g.quest && (k === 'grenade' ? /grenade/i.test(g.name) : g.kind === k) && (!req || new RegExp(req, 'i').test(g.req || '')));
    if (!all.length) return null; const i = Math.floor((rng || Math.random)() * all.length); return all[Math.min(all.length - 1, i)].id; };
  for (const kind of e.rand || []) { const id = pickRand(kind); if (id) { e.gear.push(id); rolled.push(`random ${kind.replace(':', ' ')}: ${get('gear', id)?.name || id}`); } else missed.push(`a random ${kind}`); }
  e.rand = [];
  if (c2) { for (const [f, n] of Object.entries(e.favor)) c2.favor = { ...(c2.favor || {}), [f]: (Number(c2.favor?.[f]) || 0) + n };
    for (const [k, n] of Object.entries(e.stats || {})) c2.stats = { ...(c2.stats || {}), [k]: Math.max(0, (Number(c2.stats?.[k]) || 0) + n) };
    c2.inv = c2.inv || [];
    for (const id of e.drop || []) if (!takeInv(c2, id)) missed.push(`no ${get('gear', id)?.name || id} to hand over`);
    for (const id of e.gear) { const g = get('gear', id); if (!g) { missed.push(id); continue; }
      // a hack or drone goes straight into a free memory slot (as the market does), else the inventory
      if (['hack', 'master', 'drone'].includes(g.kind) && Array.isArray(c2.memory) && !c2.memory.includes(g.id) && c2.memory.filter(Boolean).length < memorySlots(c2)) { c2.memory = [...c2.memory.filter(Boolean), g.id]; continue; }
      if (!addInv(c2, { id: g.id, name: g.name })) missed.push(g.name || id); } }
  else if (e.gear.length) missed.push(...e.gear.map(id => get('gear', id)?.name || id));
  for (const x of e.cargo || []) { if (s2 && !cargoToSheet && s2.cargo.length < 6) s2.cargo.push({ id: '', name: x.name, n: 1 }); else if (c2 && addInv(c2, { id: '', name: x.name })) rolled.push(`${x.name} is in ${c2.name || 'the Spacefarer'}’s inventory`); else missed.push(x.name); }
  const shown = { ...e, per: [] };
  return { c: c2, ship: s2, text: [effectText(shown), rolled.length ? `(${rolled.join('; ')})` : ''].filter(Boolean).join(' '), missed };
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
