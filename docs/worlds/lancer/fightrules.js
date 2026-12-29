// The sums of a mech fight: no pages, no saving, no dice of its own (rnd: 0 up to 1, as in data.js). No book content in here either: what a template
// or trait changes, how a sitrep is scored and how many enemies the advice allows is read from the entries' own words, so printed numbers win.
// get: (list, id) => entry, from data.js.
//   build(foe, get, players)       a foe's numbers and features, from class, tier, templates and options
//   hurt / startTurn / endTurn / newRound      what happens to one mech (a foe, or a pilot's); they give a new state back and say what they did
//   muster(enemies, players, tier)  the enemies of a published fight, with the questions the book leaves open
//   forPlayers(sec, ...)            what the table may see. The ONLY way from the secret part of a fight to the shared one
const WORD = { no: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
const count = w => (w === undefined ? undefined : WORD[String(w).toLowerCase()] ?? Number(w)), arr = a => (Array.isArray(a) ? a : []), copy = x => JSON.parse(JSON.stringify(x)), N = '(one|two|three|four|five|six|seven|eight|\\d+)';
/** Words without links and bold. */
export const bare = t => String(t || '').replace(/\[\[[a-z]{1,2}:([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, id, w) => w || id.replace(/-/g, ' ')).replace(/\*\*/g, '');
const sentences = t => String(t || '').split(/\n+|(?<=[.!?]\*{0,2})\s+/).map(s => s.trim()).filter(Boolean);
/** "6/8/10" and "+1/+2/+3" by tier; anything else as it is. */
export const pick = (v, tier) => { const p = typeof v === 'string' ? v.split('/') : []; return p.length === 3 ? p[Math.min(3, Math.max(1, tier)) - 1] : v; };
export const num = v => Number(String(v ?? 0).replace(/[–−]/g, '-').replace(/[^\d.-]/g, '')) || 0;
/** "1/2", "1 or 2", "4 (1/2 individually)" as a number of spaces, for the map. */
export const spaces = v => { const m = String(v ?? 1).match(/^(1\/2|\d+)/); return m ? (m[1] === '1/2' ? .5 : Number(m[1])) : 1; };
/** "50/player", "25(+5)", 14 */
export const hpOf = (v, players = 4) => { const s = String(v ?? 0), m = s.match(/^(\d+)\s*\/\s*player/i), p = s.match(/^(\d+)\s*\(\+(\d+)\)/); return m ? Number(m[1]) * Math.max(1, players) : p ? Number(p[1]) + Number(p[2]) : num(s); };
export const tierOf = (ll, get) => { const n = Math.max(1, Math.min(12, Math.round(ll || 0))); for (const m of bare(get?.('rules', 'tiers')?.text).matchAll(/T(\d): LL(\d+)[–-](\d+)/g)) if (n >= +m[2] && n <= +m[3]) return +m[1]; return 1; };

// ------------------------------------------------------------------ a foe
const STAT = { structure: 'structure', stress: 'stress', hp: 'hp', armor: 'armor', evasion: 'evasion', 'e-defense': 'edef', speed: 'speed', sensors: 'sensors', 'heat cap': 'heatcap', 'save target': 'save' }, NAMES = 'Structure|Stress|HP|Armor|Evasion|E-Defense|Speed|Sensors|Heat Cap|Save Target';
const PASSING = /\b(until|while|when|whenever|from now on|for as long as|if|may|as if|each time)\b/i, TYPES = ['Kinetic', 'Energy', 'Explosive', 'Burn', 'Heat'];
/** What a feature always changes, read from its words. Anything that only counts now and then is left to the game master. */
export function changes(effect, tier = 1) {
  const out = { add: [], set: {}, resist: [], immune: [] };
  for (const raw of sentences(effect)) {
    const s = bare(raw), held = s.replace(/^Until this weapon is destroyed, /, ''); let m;
    if (/^\[\[r:burn/.test(raw) && /immunity/i.test(s)) out.immune.push('Burn');
    if ((m = held.match(/in place of ([A-Z][\w' -]+)\./)) && !/\bmay\b/.test(held)) out.instead = m[1];
    if (/can never be higher than 1/.test(s) && /Structure and Stress/.test(s)) out.single = true;
    if (/takes any heat/i.test(s) && /destroyed on the spot/.test(s)) out.frail = true;
    if (/structure damage check and every overheating check/.test(s) && /two rolls/.test(s)) out.legend = true;
    if ((m = s.match(/check[^.]*, (\d+) of it (?:is|are) lost/))) out.fade = +m[1];
    if (/structure damage is rolled on a table of its own/.test(s) && (m = raw.match(/\[\[t:([\w-]+)/))) out.table = m[1];
    if ((m = raw.match(/always has the \[\[tp:([\w-]+)/))) out.template = m[1];
    if ((m = s.match(/always deployed (\d+) at a time/))) out.unit = +m[1];
    if ((m = s.match(/\b(two|three|\d) turns\b/)) && /\b(each|every) round\b/i.test(s)) out.turns = count(m[1]); if (/\bhas no turns\b/.test(s)) out.turns = 0;
    if (/\bthird turn\b/.test(s) && (m = s.match(/(\w+) or more characters hostile/))) out.third = count(m[1]);
    if (/no limit to how many times per round/.test(s) && /\[\[ac:overwatch/.test(raw)) out.watch = true;
    const but = /all statuses and conditions with one exception/.test(s); if (but) out.only = [...raw.matchAll(/\[\[st:([\w-]+)/g)].map(x => x[1]);
    if (/^(?:The [\w' -]+?|It|He|She|They) (?:has|have|gains?|also has) Immunity to /i.test(held) && !but && !PASSING.test(held)) out.immune.push(...[...raw.matchAll(/\[\[st:([\w-]+)/g)].map(x => x[1]));
    if (!PASSING.test(held) && ((m = held.match(/^The [\w' -]+? has Resistance to ([A-Za-z, ]+)\.$/)) || (m = held.match(/^Against (\w+) damage, the [\w' -]+ has Resistance\.$/)))) { const l = TYPES.filter(t => new RegExp(`\\b${t}\\b`).test(m[1])); if (l.length && !/attack|damage from|both/.test(m[1])) out.resist.push(...l); }
    if (PASSING.test(held) || !/^(The|A|An|It|He|She|They)\b/i.test(held)) continue;
    const top = held.match(/can't go higher than (\d+)/)?.[1];
    if (/\b(has|have|gains?|gets?|adds|gives)\b/.test(held)) for (const x of held.matchAll(new RegExp(`([+–−-]\\d+(?:/\\+?\\d+/\\+?\\d+)?)(?:[–-]\\d+)? (${NAMES})\\b`, 'g'))) out.add.push({ k: STAT[x[2].toLowerCase()], n: num(pick(x[1], tier)), ...(top && num(pick(x[1], tier)) > 0 ? { top: +top } : {}) });
    if ((m = held.match(/^The [\w' -]+ has (\d+) (Armor|HP)\b/))) out.set[STAT[m[2].toLowerCase()]] = +m[1]; if (/there is no way for them to get more/.test(held)) out.stuck = true;
    if ((m = held.match(/^The [\w' -]+ is Size (\d+)/))) out.set.size = +m[1]; if ((m = held.match(/\bgain Heat Cap (\d+)/))) out.set.heatcap = +m[1];
  }
  return out;
}
/** Everything about a foe that follows from what it is. Nothing of how it's doing. adj: numbers the game master changed by hand. own: a foe or object without a class. */
export function build(foe, get, players = 4) {
  const cls = get('npcs', foe.npc), tier = foe.tier || 1, row = foe.own || cls?.tiers?.[Math.min(tier, cls.tiers.length) - 1] || {}, out = { cls, tier, features: [], templates: [], resist: [], immune: [], turns: foe.own?.turns ?? 1, notes: [], missing: !cls && !foe.own };
  for (const k of ['armor', 'evasion', 'edef', 'speed', 'sensors', 'save', 'size', 'hull', 'agility', 'systems', 'engineering']) out[k] = row[k] ?? 0; out.size = foe.size || row.size || 1;
  out.hp = hpOf(row.hp, players); out.heatcap = row.heatcap || null; const whole = row.structure !== undefined; out.structure = row.structure ?? 1; out.stress = row.stress ?? 1;
  const drops = new Set(arr(foe.drops)), base = arr(cls?.base).map(id => get('features', id)).filter(Boolean), temps = [...arr(foe.templates)], worked = new Set();
  for (const f of base) { const t = changes(f.effect, tier).template; if (t) { worked.add(t); if (!temps.includes(t)) temps.push(t); } }
  out.templates = temps.map(id => get('templates', id)).filter(Boolean);
  const all = [...base, ...out.templates.flatMap(t => arr(t.features).map(id => get('features', id))), ...arr(foe.options).map(id => get('features', id) || (out.notes.push(id), null))].filter(Boolean), read = new Map(all.map(f => [f, changes(f.effect, tier)]));
  for (const f of all) { const w = read.get(f).instead, gone = w && all.find(g => g !== f && g.of === f.of && g.name === w); if (gone) drops.add(gone.id); }
  out.features = [...new Map(all.filter(f => !drops.has(f.id)).map(f => [f.id, f])).values()]; const broken = new Set(arr(foe.broken)); let single = false, stuck = null; const set = {};
  for (const f of out.features) {
    if (broken.has(f.id)) continue; const c = read.get(f), printed = f.of === foe.npc;
    for (const a of c.add) { if ((printed && whole && ['structure', 'stress'].includes(a.k)) || (worked.has(f.of) && !['structure', 'stress'].includes(a.k))) continue; const was = out[a.k] || 0; out[a.k] = a.top ? Math.max(was, Math.min(a.top, was + a.n)) : was + a.n; }
    Object.assign(set, c.set); if (c.stuck) stuck = c.set.hp; if (c.single) single = true; for (const k of ['frail', 'legend', 'watch', 'fade', 'table', 'unit', 'only']) if (c[k]) out[k] = c[k]; out.resist.push(...c.resist); out.immune.push(...c.immune);
    if (c.turns !== undefined) out.turns = c.turns === 0 ? 0 : Math.max(out.turns, c.turns); if (c.third && players >= c.third) out.turns = Math.max(out.turns, 3);
  }
  for (const [k, v] of Object.entries(set)) if (k !== 'hp' && !(k === 'size' && foe.size)) out[k] = v; if (stuck) out.hp = stuck; if (single) out.structure = out.stress = 1;
  if (out.fade) out.armor = Math.max(0, out.armor - out.fade * (foe.faded || 0)); for (const [k, v] of Object.entries(foe.adj || {})) out[k] = (Number(out[k]) || 0) + v;
  out.hp = Math.max(1, out.hp); out.structure = Math.max(1, out.structure); out.resist = [...new Set(out.resist)]; out.immune = [...new Set(out.immune)]; return out;
}
/** Which templates don't go with each other or with the class, as the entries say it. */
export function clashes(foe, get) {
  const out = [], mine = new Set([foe.npc, ...arr(foe.templates)]), cls = get('npcs', foe.npc), all = [...arr(cls?.base).map(id => [cls.name, get('features', id)]), ...arr(foe.templates).flatMap(t => arr(get('templates', t)?.features).map(id => [get('templates', t).name, get('features', id)]))];
  if (/can never take other templates/.test(bare(cls?.text)) && arr(foe.templates).length) out.push(`${cls.name}: no template goes with it.`);
  for (const [who, f] of all) for (const s of sentences(f?.effect)) if (/templates?\b/.test(s) && /not for|can't have|never allowed/.test(s)) for (const m of s.matchAll(/\[\[(?:tp|n):([\w-]+)/g)) if (mine.has(m[1])) out.push(`${who}: not together with ${get('templates', m[1])?.name || get('npcs', m[1])?.name || m[1]}.`); return [...new Set(out)];
}
/** Weapons, and anything that attacks without being one, with the numbers of a tier. A missing bonus is +0. */
export function attackOf(f, tier) {
  const w = f.weapon || (f.attack !== undefined ? f : null); if (!w) return null; const tags = arr(f.tags), acc = num(pick(w.accuracy ?? 0, tier)), flat = tags.map(t => (Array.isArray(t) ? t[0] : t)), type = String(w.type || ''), reach = arr(w.range);
  return { bonus: num(pick(w.attack ?? 0, tier)), accuracy: acc - (flat.includes('Inaccurate') ? 1 : 0) + (flat.includes('Accurate') ? 1 : 0), damage: arr(w.damage).map(([n, t]) => [pick(n, tier), t]), range: reach, vs: f.kind === 'Tech' || flat.includes('Smart') ? 'edef' : 'evasion', tech: f.kind === 'Tech', ranged: f.kind !== 'Tech' && !/melee/i.test(type) && !!f.weapon, reliable: pick(tags.find(t => t[0] === 'Reliable')?.[1], tier), ap: flat.includes('AP') };
}
const tagOf = (f, k) => arr(f.tags).find(t => (Array.isArray(t) ? t[0] : t) === k);
/** How often something works: { recharge: 5 } { limited: 2 } { round: 1 } { turn: 1 } { loading: true } */
export function limits(f) {
  const r = tagOf(f, 'Recharge'), l = tagOf(f, 'Limited'), per = arr(f.tags).map(t => String(t).match(/^(\d+)\/(round|turn|scene)$/)).find(Boolean);
  return { ...(r ? { recharge: num(r[1]) } : {}), ...(l ? { limited: num(l[1]) } : {}), ...(per ? { [per[2]]: +per[1] } : {}), ...(tagOf(f, 'Loading') ? { loading: true } : {}), ...(isReaction(f) && !per && !tagOf(f, 'Unlimited') ? { round: 1 } : {}) };
}
export const isReaction = f => f.kind === 'Reaction' || !!tagOf(f, 'Reaction');
/** Can it be used now? (blocked) spent: { key(feature): times }. '' is yes, otherwise why not. */
/** A feature's name in what's saved: at most 40 letters. */
export const key = f => String(f.id).slice(-40);
export function blocked(f, spent = {}) { const n = spent[key(f)] || 0, l = limits(f); return !n ? '' : l.limited && n >= l.limited ? 'no charges left' : l.recharge ? `recharges on ${l.recharge}+` : l.loading ? 'has to be reloaded' : l.round && n >= l.round ? (isReaction(f) ? 'back when its next turn starts' : 'used this round') : l.scene && n >= l.scene ? 'used this scene' : l.turn && n >= l.turn ? 'used this turn' : ''; }

// ------------------------------------------------------------------ damage, heat, turns. A state: { lost, heat, structure, stress, burn, over, statuses }
export const freshState = () => ({ lost: 0, heat: 0, structure: 0, stress: 0, burn: 0, over: 0, statuses: [], acted: 0, spent: {} });
/** Statuses are ids on a pilot's mech, and { id, till, wait } on a foe. */
export const has = (l, id) => arr(l).some(s => (s?.id || s) === id);
/** till: 'end' or 'start' of its next turn, '' until somebody takes it off. now: it's in the middle of its own turn. */
export const give = (l, id, { till = '', now = false, plain = false } = {}) => [...arr(l).filter(s => (s?.id || s) !== id), plain ? id : { id, till, wait: till === 'end' && now ? 1 : 0 }];
export const take = (l, id) => arr(l).filter(s => (s?.id || s) !== id);
/** hits: [{ n, type }] of ONE source. most: build(foe), or { hp, armor, structure, stress, heatcap } of a pilot's mech with pc: true.
 *  o: ap, pure (nothing reduces it), half (resists it all), resist [types], saved (half after a save), own (its own heat), tick (Burn at the end of a turn). */
export function hurt(state, most, hits, o = {}) {
  const s = { ...freshState(), ...copy(state) }, said = [], checks = [], bad = has(s.statuses, 'shredded'), open = has(s.statuses, 'exposed'), sum = {}; let dead = false, melt = false;
  for (const { n, type = 'Kinetic' } of hits) if (n > 0 && !arr(most.immune).includes(type)) sum[type] = (sum[type] || 0) + (o.saved ? Math.ceil(n / 2) : n);
  if (sum.Heat && !most.heatcap) { sum.Energy = (sum.Energy || 0) + sum.Heat; delete sum.Heat; said.push('No Heat Cap: heat counts as Energy damage'); }
  if (most.frail && sum.Heat && !o.own) { s.structure = most.structure; return { state: s, said: ['Heat from outside destroys it'], checks, dead: true, melt }; }
  if (open) for (const t of ['Kinetic', 'Energy', 'Explosive']) if (sum[t]) sum[t] *= 2;
  const soft = t => !o.pure && !bad && (o.half || arr(o.resist).includes(t) || arr(most.resist).includes(t)); let armor = o.ap || o.pure || bad ? 0 : most.armor || 0;
  for (const t of Object.keys(sum).filter(k => k !== 'Heat' && k !== 'Burn').sort((a, b) => soft(a) - soft(b))) { const off = Math.min(armor, sum[t]); sum[t] -= off; armor -= off; }
  for (const t of Object.keys(sum)) if (soft(t)) sum[t] = Math.ceil(sum[t] / 2);
  const heat = sum.Heat || 0, burn = sum.Burn || 0; let left = Object.entries(sum).reduce((a, [t, n]) => a + (t === 'Heat' ? 0 : n), 0); const dealt = left; if (burn && !o.tick) s.burn += burn;
  if (left && s.over) { const off = Math.min(s.over, left); s.over -= off; left -= off; said.push(`Overshield takes ${off}`); }
  if (dealt || !heat) said.push(`${dealt} damage`);
  while (left > 0 && !dead) {
    if (!most.hp) { s.lost += left; break; }
    const hp = most.hp - s.lost; if (left < hp) { s.lost += left; break; } left -= hp; s.structure++; s.lost = 0;
    if (s.structure >= most.structure) { dead = true; s.lost = most.hp; } else checks.push({ kind: 'structure', dice: s.structure, left: most.structure - s.structure });
  }
  if (heat && !dead) {
    let h = s.heat + heat; said.push(`${heat} heat`);
    for (let i = 0; most.heatcap && h > most.heatcap && i < 20 && !melt; i++) { h -= most.heatcap; if (most.stress <= 1) { if (!arr(most.immune).includes('exposed')) s.statuses = give(s.statuses, 'exposed', { plain: most.pc }); said.push('Over its Heat Cap: Exposed'); } else { s.stress++; if (s.stress >= most.stress) { melt = true; said.push('No Stress left: its reactor melts down when its next turn ends'); } else checks.push({ kind: 'stress', dice: s.stress, left: most.stress - s.stress }); } }
    s.heat = h;
  }
  if (dead) said.push('Destroyed'); return { state: s, said, checks, dead, melt, dealt };
}
/** Looks up a structure or overheating check: the lowest die, more than one 1 is a row of its own, and only the part that goes with what's left. dice: the d6s. */
export function lookUp(table, dice, left) {
  const low = Math.min(...dice), many = dice.filter(d => d === 1).length > 1, fits = c => { const m = String(c).match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/); return m && low >= +m[1] && low <= +(m[2] || m[1]); };
  const row = arr(table?.rows).find(r => (many ? /multiple/i.test(r[0]) : fits(r[0]))); if (!row) return null; const parts = row[2].split(/(?=\*\*\d\+? (?:Structure|Stress):\*\*)/), mine = parts.find(p => { const m = p.match(/^\*\*(\d)(\+?) (?:Structure|Stress):\*\*/); return m && (m[2] ? left >= +m[1] : left === +m[1]); });
  const text = parts.length > 1 && mine ? mine.replace(/^\*\*[^*]*\*\*\s*/, '') : row[2]; return { low, many, name: row[1], text, statuses: [...text.matchAll(/\[\[st:([\w-]+)/g)].map(m => m[1]), destroyed: /\bdestroyed\b/.test(text) && (many || left <= 1) };
}
/** The dice of such a check; legend: two rolls, the better one is offered first. */
export const checkDice = (n, rnd = Math.random) => Array.from({ length: Math.max(1, n) }, () => 1 + Math.floor(rnd() * 6));
/** Its turn starts: reactions come back, what lasts until now ends, and one d6 for all of its Recharge things. */
export function startTurn(foe, b, rnd = Math.random) {
  const f = copy(foe), said = [], spent = { ...f.spent }; f.statuses = arr(f.statuses).filter(s => s.till !== 'start');
  for (const x of b.features) if ((isReaction(x) && limits(x).round) || limits(x).turn) delete spent[key(x)]; delete spent.overwatch;
  const wait = b.features.filter(x => limits(x).recharge && spent[key(x)] && !(limits(x).limited && spent[key(x)] >= limits(x).limited)); if (wait.length) { const d = 1 + Math.floor(rnd() * 6), back = wait.filter(x => d >= limits(x).recharge); for (const x of back) delete spent[key(x)]; said.push(`Recharge: rolled ${d}, ${back.length ? `${back.map(x => x.name).join(' and ')} can be used again` : 'nothing comes back'}`); }
  f.spent = spent; return { foe: f, said };
}
/** Its turn ends. check: the total of its Engineering check, only needed with Burn marked. */
export function endTurn(foe, b, check) {
  let f = copy(foe), said = [], out = { checks: [], dead: false };
  if (f.burn > 0) { if (check >= 10) { f.burn = 0; said.push(`Engineering ${check}: the Burn goes out`); } else { out = hurt(f, b, [{ n: f.burn, type: 'Burn' }], { tick: true }); f = out.state; said.push(`Engineering ${check}: the Burn goes on`, ...out.said); } }
  f.statuses = arr(f.statuses).filter(s => s.till !== 'end' || s.wait > 0).map(s => (s.wait ? { ...s, wait: s.wait - 1 } : s)); f.acted = (f.acted || 0) + 1; return { foe: f, said, checks: out.checks, dead: out.dead };
}
export function newRound(foe, b) { const f = copy(foe); f.acted = 0; f.spent = { ...f.spent }; for (const x of b.features) if (!isReaction(x) && limits(x).round) delete f.spent[key(x)]; return f; }
/** NPCs clear their heat and Exposed with Stabilize and reload; they don't heal (the enemies' own list of actions). */
export function stabilize(foe, b) { const f = copy(foe); f.heat = 0; f.statuses = take(f.statuses, 'exposed'); f.spent = { ...f.spent }; for (const x of b.features) if (limits(x).loading) delete f.spent[key(x)]; return f; }

// ------------------------------------------------------------------ whose turn. rows: [{ id, side: 'pc' | 'foe', turns, acted, out }]
export const toGo = (rows, side) => rows.filter(r => r.side === side && !r.out && (r.acted || 0) < r.turns);
/** After a turn of `last`: the other side, or the same one again when the other has nobody left; null: the round is over. */
export const nextSide = (rows, last) => { const other = last === 'pc' ? 'foe' : 'pc'; return toGo(rows, other).length ? other : toGo(rows, last).length ? last : null; };
/** The new round opens with the side that didn't have the last turn. The very first turn is always the players'. */
export const opens = (rows, last) => nextSide(rows, last || 'foe') || 'pc';

// ------------------------------------------------------------------ sitreps, read from their words
const part = (t, re) => String(t || '').split(/(?=^### )/m).filter(p => re.test(p.split('\n')[0])).map(p => p.replace(/^### .*\n?/, '')).join('\n').trim();
/** Reinforcements: { at: 'start' | 'end' of a round, lo, hi, grunts, all, first, last, none, text } */
export function reinforcements(sitrep) {
  const text = part(sitrep?.effect, /Reinforcements|Reserves/), s = bare(text), out = { text, at: /round starts/.test(s) ? 'start' : /round ends/.test(s) ? 'end' : '' }; if (!text) return out; if (/^None\b/.test(s)) return { ...out, none: true };
  const m = s.match(/(\d+)(?:\s*[-–]\s*(\d+))? (?:NPCs?|characters|Hostiles)/); if (m) { out.hi = +(m[2] || m[1]); out.lo = m[2] ? +m[1] : /may|up to/.test(s) ? 0 : +m[1]; } const g = s.match(/grunts, up to (\d+)/i); if (g) out.grunts = +g[1];
  const one = s.match(/When the (\w+) round ends, the GM deploys all/); if (one) Object.assign(out, { all: true, first: count(one[1]), last: count(one[1]) }); const f = s.match(/(?:From|beginning in|in) round (\d+)/); if (f && !out.all) out.first = +f[1]; const l = s.match(/end of round (\d+) (?:there should be no|none|nobody)/i); if (l) out.last = +l[1] - 1; return out;
}
/** What may come in at the start or the end of a round, as a sentence; '' when it isn't the moment. */
export function due(r, round, at) { if (!r?.at || r.none || r.at !== at || (r.first && round < r.first) || (r.last && round > r.last)) return ''; return r.all ? 'All of the reinforcements come in now.' : r.hi ? `${r.lo && r.lo !== r.hi ? `${r.lo} to ${r.hi}` : r.lo ? r.hi : `Up to ${r.hi}`} can come in now${r.grunts ? `, or up to ${r.grunts} Grunts` : ''}.` : 'Enemies you held back can come in now.'; }
/** How big the enemy force should be against a normal fight, and how much of it starts on the field. */
export function forces(sitrep) {
  const s = bare(part(sitrep?.effect, /Enemy forces/)), times = /one and a half/.test(s) ? 1.5 : /twice/.test(s) && !/up to twice/.test(s) ? 2 : 1;
  return { text: part(sitrep?.effect, /Enemy forces/), times, start: /None of them are on the field/.test(s) ? 0 : /Two-thirds of them are deployed/.test(s) ? 2 / 3 : /One-third of them starts/.test(s) ? 1 / 3 : /\bhalf\b/i.test(s.replace(/one and a half/, '')) ? .5 : 1 };
}
const roundsIn = s => [...new Set([...s.matchAll(/(?:when |after )?(?:the )?(\w+) round ends|round (\d+) ends/gi)].map(m => count(m[1] || m[2])).filter(n => n > 0 && n < 20))].sort((a, b) => a - b);
/** How a sitrep is scored. kind: zones (each round), taken (zones the players took), loss (a stock that enemies in the zone eat), against (the enemy's points at the end), count (who has more in the zone), points (a plain tally) */
export function scoring(sitrep, { beat = false } = {}) {
  const e = bare(sitrep?.effect), v = bare(sitrep?.victory), all = `${e}\n${v}`, out = { kind: 'points', per: /for each Structure|per Structure/.test(all) ? 'structure' : 'one', worth: Object.fromEntries([...String(sitrep?.victory || '').matchAll(/\[\[tp:([\w-]+)[^\]]*\]\] is worth \*\*(\d+)(?:\/(\d+))?/g)].map(m => [m[1], +m[2] / +(m[3] || 1)])) }; let m;
  if (Object.keys(out.worth).length) out.per = 'template'; const zones = count(all.match(new RegExp(`\\b${N} (?:\\w+ )?(?:Control Zones|Objective Zones|CZs|OZs)\\b`, 'i'))?.[1]) || 4;
  if (/each side scores|both sides, [^.]*can score/.test(e)) return { ...out, kind: 'zones', zones, bonus: num(e.match(/additional \+(\d+) point/)?.[1]) || ((m = e.match(/gets (\d+) Victory Points rather than (\d+)/)) ? m[1] - m[2] : 0) };
  if (/\bcaptured?\b|Capture Control Zone/i.test(e) && (m = v.match(new RegExp(`control ${N}(?: or more)?\\b[^.]*zones`, 'i')))) return { ...out, kind: 'taken', zones, goal: count(m[1]) };
  if ((m = e.match(/(\d+) points is what the PCs start with/))) return { ...out, kind: 'loss', start: +m[1], goal: 1 };
  if ((m = v.match(/enemy scores fewer than (\d+)/))) return { ...out, kind: 'against', goal: +m[1] };
  if (/outnumber/.test(v) && !/adjacent to/.test(v)) { const r = roundsIn(v); return { ...out, kind: 'count', rounds: beat ? [sitrep.rounds] : r.length ? r : [sitrep.rounds], any: /when any round ends/.test(v) }; }
  if ((m = v.match(/at least (\d+) Victory Points/))) out.goal = +m[1]; return out;
}
/** What a foe counts for in a zone. */
export const weigh = (foe, b, sc) => { if (sc.per === 'structure') return Math.max(1, b.structure - (foe.structure || 0)); const w = b.templates.map(t => sc.worth?.[t.id]).filter(Boolean); return w.length ? (w.some(x => x > 1) ? Math.max(...w) : Math.min(...w)) : 1; };
/** One round of zones: holds: ['pc' | 'foe' | 'both' | '']. */
export const zoneScore = (holds, bonus = 0) => { const pc = holds.filter(h => h === 'pc').length, foe = holds.filter(h => h === 'foe').length, all = holds.length; return { pc: pc + (all && pc === all ? bonus : 0), foe: foe + (all && foe === all ? bonus : 0) }; };
/** How it stands, in words. s: { pc, foe }, or the count in the zone. */
export function stands(sc, s, last = false) {
  const { pc = 0, foe = 0 } = s; if (sc.kind === 'taken') return pc >= sc.goal ? `The players hold ${pc} zones: enough.` : `The players hold ${pc} of the ${sc.goal} zones they need.`;
  if (sc.kind === 'loss') { const n = sc.start - foe; return `${n} points left: ${n >= sc.goal ? 'the players win' : 'the enemy wins'} if the fight ends like this.`; } if (sc.kind === 'against') return `The enemy scores ${foe}: ${foe < sc.goal ? 'the players win' : 'the enemy wins'} if the fight ends like this.`;
  if (sc.kind === 'count') return pc > foe ? `${pc} against ${foe}: the players are ahead.` : `${pc} against ${foe}: ${pc === foe ? 'level, and level isn’t enough for the players' : 'the enemy is ahead'}.`; return `${pc} to ${foe}${pc === foe ? ', a tie' : pc > foe ? ': the players lead' : ': the enemy leads'}${last ? ' at the end' : ''}.`;
}
/** A count before the last one ("when round 2 ends", and the fight can go on to round 4), or after every round: what the game master does now. '' when there's nothing to count. */
export function countNow(sc, round, most) {
  if (sc.kind !== 'count' || round >= most) return ''; if (sc.any) return 'When this round ends, count who is in the zone: with more there than the enemy, the players win at once.';
  return arr(sc.rounds).includes(round) ? `When this round ends, count who is in the zone: with as many there as the players, or more, the enemy wins now. Otherwise the fight goes on, and you count again after round ${most}.` : '';
}
/** Which side stands in a drawn zone. marks and zones are in parts of the picture (0 to 1). */
export const inside = (m, z) => m.x >= z.x && m.x <= z.x + z.w && m.y >= z.y && m.y <= z.y + z.h;
export const holder = (z, marks) => { const s = new Set(marks.filter(m => m.side && inside(m, z)).map(m => m.side)); return s.size > 1 ? 'both' : [...s][0] || ''; };

// ------------------------------------------------------------------ how many enemies: the book's advice, as shares of a player
export function advice(text) {
  const out = {}, R = `${N}(?: (?:or|to) ${N})?`; for (const l of String(text || '').split('\n').filter(x => /^\s*-/.test(x))) { const s = bare(l), a = s.match(new RegExp(`(?:each player|every ${R} players?), ${R}`, 'i')); if (!a) continue; const per = [count(a[1]) || 1, count(a[2]) || count(a[1]) || 1], n = [count(a[3]), count(a[4]) || count(a[3])]; out[l.match(/\[\[tp:([\w-]+)/)?.[1] || 'npc'] = [per[0] / n[1], per[1] / n[0]]; } return out;
}
/** For how many players such a force is a normal fight: [fewest, most]. A Unit counts once. */
export function shares(foes, adv) { const seen = new Set(), sum = [0, 0]; for (const f of foes) { if (f.side === 'pc' || f.side === 'thing' || (f.unit && seen.has(f.unit))) continue; seen.add(f.unit); const k = ['ultra', 'elite', 'grunt'].find(t => arr(f.templates).includes(t) && adv[t]) || 'npc', a = adv[k] || [1, 1]; sum[0] += a[0]; sum[1] += a[1]; } return sum.map(n => Math.round(n * 10) / 10); }

// ------------------------------------------------------------------ the enemies of a published fight
const LATER = /reinforce|additional|second|third|allies|later/i;
export const newFoe = (o, id) => ({ ...freshState(), id, npc: '', tier: 1, templates: [], options: [], drops: [], side: 'foe', hid: true, wait: false, wave: 'Start', ...o });
/** Adds what a line changes to a foe, or takes exactly that away again. */
export function alter(foe, c, on) {
  const f = copy(foe), was = f.given?.[c.key]; if (on && !was) { const t = arr(c.templates).filter(x => !f.templates.includes(x)), o = arr(c.options).filter(x => !f.options.includes(x)); f.given = { ...f.given, [c.key]: { t, o, skill: f.skill || '' } }; f.templates.push(...t); f.options.push(...o); if (c.skill) f.skill = [...new Set([f.skill, c.skill].filter(Boolean))].join(' and '); }
  if (!on && was) { f.templates = f.templates.filter(x => !was.t.includes(x)); f.options = f.options.filter(x => !was.o.includes(x)); f.skill = was.skill; f.given = { ...f.given }; delete f.given[c.key]; } return f;
}
/** enemies: a beat's list. Gives { foes, asks, left }: all foes hidden, asks: what the game master has to decide, left: lines this fight can't use (ships of the fleet game).
 *  Lines for more players come on top of those for fewer. A `change` alters somebody who is there already. */
export function muster(enemies, players, tier, get, newId) {
  const foes = [], asks = [], left = [], name = id => get('npcs', id)?.name || String(id || '').replace(/-/g, ' '), p = Math.min(5, Math.max(3, players || 4)), list = arr(enemies).filter(e => !e.pcs || e.pcs <= p), first = list.find(e => e.wave)?.wave, late = w => (w && w !== first) || LATER.test(w || '');
  const make = (e, more = {}) => { const o = { npc: e.npc, tier, templates: [...arr(e.templates)], options: [...arr(e.options)], drops: [...arr(e.replaces)], name: e.name || name(e.npc), wave: e.wave || 'Start', wait: late(e.wave), side: e.side === 'PCs' ? 'pc' : 'foe', ...(e.person ? { person: e.person } : {}), ...(e.frame ? { frame: e.frame } : {}), ...(e.size ? { size: e.size } : {}), ...(e.skill ? { skill: e.skill } : {}), ...(e.printed ? { printed: e.printed } : {}), ...more }, n = get('npcs', e.npc)?.base?.map(i => changes(get('features', i)?.effect).unit).find(Boolean), unit = n ? newId() : ''; for (let i = 0; i < (n || 1); i++) foes.push(newFoe({ ...o, ...(unit ? { unit } : {}) }, newId())); };
  for (const [i, e] of list.entries()) {
    if (!e.npc) { left.push(e.printed || `${e.count || ''} ${e.kind || ''}`.trim()); continue; }
    if (e.change) {
      const c = { key: `c${i}`, templates: arr(e.templates), options: arr(e.options), skill: e.skill || '' }, hit = f => f.person === e.change || f.npc === e.change, at = foes.findIndex(f => hit(f) && f.wave === (e.wave || f.wave)), k = at < 0 ? foes.findIndex(hit) : at; if (k < 0) { left.push(e.printed || ''); continue; }
      if (e.if) asks.push({ id: newId(), kind: 'change', foe: foes[k].id, c, on: false, text: e.if, says: e.printed || '' }); else foes[k] = { ...alter(foes[k], c, true), printed: [foes[k].printed, e.printed].filter(Boolean).join('. ') }; continue;
    }
    const range = String(e.count || '1').match(/^(\d+)\s*[-–]\s*(\d+)/), n = Math.max(1, num(String(e.count || '1').replace('+', '')));
    if (range) { const cap = String(e.printed || '').match(/(?:at most|up to) (\d+)(?: Grunts)? in (?:all|the whole)|(?:at most|up to) (\d+) Grunts in/i); asks.push({ id: newId(), kind: 'count', lo: +range[1], hi: +range[2], n: +range[1], all: +(cap?.[1] || cap?.[2]) || 0, e: { npc: e.npc, templates: arr(e.templates), options: arr(e.options), ...(e.wave ? { wave: e.wave } : {}) }, text: `How many ${arr(e.templates).map(t => get('templates', t)?.name || t).join(' ')} ${name(e.npc)}?`.replace(/\s+/g, ' '), says: e.printed || '' }); for (let k = 0; k < +range[1]; k++) make(e, { ask: asks.at(-1).id }); continue; }
    for (let k = 0; k < n; k++) make(e, e.if ? { maybe: e.if, wait: true } : {});
  }
  return { foes, asks, left };
}
/** Answers a "how many" question within its own limit and the one all of them share. */
export function answer(asks, foes, id, n, tier, get, newId) {
  const a = asks.find(x => x.id === id); if (!a) return { asks, foes }; const others = asks.filter(x => x.kind === 'count' && x.id !== id && x.all && x.all === a.all).reduce((s, x) => s + x.n, 0), to = Math.max(a.lo, Math.min(a.hi, a.all ? Math.max(0, a.all - others) : a.hi, n)), mine = foes.filter(f => f.ask === id), out = [...foes];
  for (let k = mine.length; k < to; k++) out.push(...muster([{ ...a.e, count: '1' }], 5, tier, get, newId).foes.map(f => ({ ...f, wait: LATER.test(f.wave), ask: id, printed: a.says }))); const drop = new Set(mine.slice(to).map(f => f.id)); return { asks: asks.map(x => (x.id === id ? { ...x, n: to } : x)), foes: out.filter(f => !drop.has(f.id)) };
}

// ------------------------------------------------------------------ what the table sees
/** How a mech looks from outside: never a number. */
export function looks(state, most) { if (state.out) return 'Destroyed'; const all = most.hp * most.structure, left = (most.structure - (state.structure || 0)) * most.hp - (state.lost || 0), k = all ? left / all : 1; return k >= 1 ? 'Unhurt' : k > .5 ? 'Hurt' : k > .25 ? 'Badly hurt' : 'Nearly destroyed'; }
export const hot = (state, most) => !!most.heatcap && (state.heat || 0) >= most.heatcap / 2;
/** The first of a name has no number: a number would tell how many are still hidden. */
export const label = (f, b) => { const n = f.name || b?.cls?.name || 'Unknown'; return f.no > 1 ? `${n} ${f.no}` : n; };
/** Class and templates are never a secret (the book's advice to game masters); a foe with a class of a hidden book only shows its name. */
export const kindOf = b => (b.cls && !b.cls.hid ? [...b.templates.filter(t => !t.hid).map(t => t.name), b.cls.name].join(' ') : '');
/** The shared part of a fight, made from the secret one. sec: { foes, map, pic, now, ... }. Foes that are hidden, waiting or only possible aren't in it in any way, and no numbers but those in f.told (somebody scanned it). */
export function forPlayers(sec, get, players = 4) {
  const open = arr(sec.foes).filter(f => !f.hid && !f.wait && !f.maybe), ids = new Set(open.map(f => f.id));
  const list = open.map(f => { const b = build(f, get, players), kind = kindOf(b), name = label(f, b); return { id: f.id, foe: true, side: f.side, name, ...(kind && kind !== (f.name || b.cls?.name) ? { kind } : {}), look: looks(f, b), ...(hot(f, b) ? { hot: true } : {}), ...(f.burn && !f.out ? { burning: true } : {}), statuses: arr(f.statuses).map(s => s.id), ...(f.out ? { out: true } : {}), done: (f.acted || 0) >= b.turns, ...(f.told ? { told: f.told } : {}) }; });
  const m = sec.map, map = m?.on ? { grid: m.grid || null, w: m.w || 0, h: m.h || 0, zones: arr(m.zones).filter(z => !z.hid).map(({ hid, ...z }) => z), marks: arr(m.marks).filter(k => (k.foe ? ids.has(k.id) : !k.hid)).map(({ hid, ...k }) => k) } : null;
  return { list, map, pic: m?.on ? sec.pic || '' : '', now: ids.has(sec.now) ? sec.now : '' };
}
