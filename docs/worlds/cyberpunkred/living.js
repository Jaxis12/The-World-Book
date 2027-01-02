// What a character does between rolls, as sums: loading a gun, fitting things on it, wearing armor, the 1st of the month, therapy, hospital, getting better and
// taking that back, and the changes a GM sends to somebody else's sheet. No page, no saving. Prices and dice are read from the pack's tables.
import { get, nameOf, plain, rollDice } from './data.js';
import { derived, diff, patch, fresh, gainHum, loseHum, note, own, spendIP, skillOf, uid } from './rules.js';

const n0 = x => Number(x) || 0, copy = c => structuredClone(fresh(c)), low = s => String(s || '').toLowerCase(), eb = s => n0(String(s || '').match(/([\d,]+)\s*eb/)?.[1]?.replace(/,/g, ''));

// ------------------------------------------------------------------ guns
const thing = (ch, id) => [...ch.gear, ...ch.cyber].find(x => x.id === String(id).split('~')[0]), gunOf = x => get('weapons', x?.weapon || (x?.list === 'weapons' ? x.ref : get('cyberware', x?.ref)?.weapon));
/** The rounds in the bag that go in this gun. */
export const roundsFor = (ch, it) => { const w = gunOf(it); return w ? ch.gear.filter(g => g.list === 'ammo' && n0(g.n ?? 1) > 0 && (g.for === w.ammo || (w.shotgunShell && /shell/i.test(g.for || '')))) : []; };
/** Loads a gun from one pile; what was in it goes back in the bag. mag: how much fits. { ok, why, ch, n } */
export function load(c, id, pile, mag) {
  const ch = copy(c), it = thing(ch, id), w = gunOf(it), no = why => ({ ok: false, why, ch: fresh(c), n: 0 }); if (!w) return no('That isn’t a gun.'); const most = n0(mag) || n0(w.mag), had = n0(it.loaded), kind = it.round || w.ammo;
  let p = pile ? ch.gear.find(g => g.id === pile) : roundsFor(ch, it).find(g => g.ref === it.ammo && g.for === kind) || roundsFor(ch, it)[0]; if (!p) return no(`There are no rounds for it: it takes ${w.ammo}.`); if (p.ref === it.ammo && p.for === kind && had >= most) return no('It’s full already.');
  if (had && it.ammo) { const back = ch.gear.find(g => g.list === 'ammo' && g.ref === it.ammo && g.for === kind); if (back) back.n = n0(back.n ?? 1) + had; else ch.gear.push(own('ammo', it.ammo, { for: kind, n: had })); }
  const n = Math.min(most, n0(p.n ?? 1)); it.loaded = n; it.ammo = p.ref; if (p.for !== w.ammo) it.round = p.for; else delete it.round; p.n = n0(p.n ?? 1) - n; ch.gear = ch.gear.filter(g => g !== p || p.n > 0); return { ok: true, why: '', ch, n };
}
/** Takes what an attack used: shots out of the magazine, or one arrow or grenade off its pile. arm: from fightrules.arms() */
export function fire(c, arm, uses) {
  const ch = copy(c); if (arm.pile) { const p = ch.gear.find(g => g.id === arm.pile.id); if (p) { p.n = n0(p.n ?? 1) - 1; ch.gear = ch.gear.filter(g => g !== p || p.n > 0); } return ch; }
  const it = thing(ch, arm.key); if (it && arm.mag) it.loaded = Math.max(0, n0(it.loaded ?? arm.loaded) - uses); else if (it && arm.takes) { const p = roundsFor(ch, it)[0]; if (p) { p.n = n0(p.n ?? 1) - 1; ch.gear = ch.gear.filter(g => g !== p || p.n > 0); } } return ch;
}
const refOf = a => (typeof a === 'string' ? a : a?.ref);
/** Does an attachment go on this gun? The book says it in words: "Non-Exotic", "fired with the ... Skill", "except Bows". { ok, why } */
export function goesOn(g, a) {
  const w = get('weapons', g.ref), t = String(a?.fits || ''), no = why => ({ ok: false, why }), atts = (g.atts || []).map(x => get('attachments', refOf(x))).filter(Boolean), skill = t.match(/with the (.+?) Skill/i)?.[1]; if (!w || !a) return no('It isn’t in the books.'); if (!n0(w.slots)) return no('It has no slots.');
  if (w.exotic && /non-exotic/i.test(t)) return no('Not on an exotic weapon.'); if (skill && !low(skill).split(/ or |, /).some(s => low(w.skill).includes(s))) return no(`Only on weapons fired with ${skill}.`); if (/except[^.]*bow/i.test(t) && /bow/i.test(w.type || w.name)) return no('Not on a bow.');
  if (a.clip && atts.some(x => x.clip)) return no('One clip at a time.'); if (atts.some(x => x.id === a.id)) return no('It has one already.'); if (atts.reduce((n, x) => n + n0(x.slots || 1), 0) + n0(a.slots || 1) > n0(w.slots)) return no('No slot left on it.'); return { ok: true, why: '' };
}
export function attach(c, gun, id) { const ch = copy(c), g = ch.gear.find(x => x.id === gun), a = ch.gear.find(x => x.id === id), r = goesOn(g || {}, get('attachments', a?.ref)); if (!r.ok) return { ...r, ch }; g.atts = [...(g.atts || []), { id: uid(), ref: a.ref }]; a.n = n0(a.n ?? 1) - 1; ch.gear = ch.gear.filter(x => x !== a || a.n > 0); return { ok: true, why: '', ch }; }
export function detach(c, gun, i) { const ch = copy(c), g = ch.gear.find(x => x.id === gun), a = g?.atts?.[i]; if (!a) return ch; g.atts.splice(i, 1); ch.gear.push(own('attachments', refOf(a))); return ch; }
/** Puts armor on or takes it off; a suit of two parts goes together. */
export function wear(c, id) { const ch = copy(c), g = ch.gear.find(x => x.id === id); if (!g) return ch; const on = !g.worn; for (const x of ch.gear) if (x === g || (g.set && x.set === g.set)) x.worn = on; return ch; }

// ------------------------------------------------------------------ the 1st of the month
/** What a month costs: { home, life, rent, food, ownHome, corp }. A Corporation pays for the place of its own people. */
export function month(ch) { const home = get('housing', ch.home), life = get('lifestyle', ch.life), corp = !!home?.byCorp && n0(ch.roles?.exec) >= 2; return { home, life, ownHome: !!ch.homeOwned, corp, rent: ch.homeOwned || corp ? 0 : n0(home?.cost), food: n0(life?.cost) }; }
const debts = ch => String(ch.due || '').split(' ').filter(Boolean);
/** The 1st: pays what's ticked, what isn't stays open, once for every month. pay: { rent, food } */
export function newMonth(c, pay) { const ch = fresh(c), m = month(ch), sum = (pay.rent ? m.rent : 0) + (pay.food ? m.food : 0), due = [...debts(ch), ...(m.rent && !pay.rent ? ['rent'] : []), ...(m.food && !pay.food ? ['life'] : [])].join(' '); if (sum > ch.eb) return { ok: false, why: `That’s ${sum - ch.eb}eb more than there is.`, ch }; return { ok: true, why: '', ch: note({ ...ch, eb: ch.eb - sum, due, paid: Date.now() }, due ? 'The 1st of the month, not everything paid' : 'Paid for the month', { eb: -sum }) }; }
/** Pays one month of what was still open. what: 'rent' | 'life' */
export function settle(c, what) { const ch = fresh(c), m = month(ch), n = what === 'rent' ? n0(m.home?.cost) : m.food; if (n > ch.eb) return { ok: false, why: `That’s ${n - ch.eb}eb more than there is.`, ch }; return { ok: true, why: '', ch: note({ ...ch, eb: ch.eb - n, due: debts(ch).filter((x, i, l) => i !== l.indexOf(what)).join(' ') }, what === 'rent' ? 'Paid the rent that was open' : 'Paid the Lifestyle that was open', { eb: -n }) }; }

// ------------------------------------------------------------------ the head, the body
/** Therapy as the table has it: [{ name, cost, dice, text }] */
export const therapies = () => (get('tables', 'therapy')?.rows || []).map(r => ({ name: plain(r[0]), cost: eb(r[1]), dice: plain(r[2]).match(/\d+d\d+/)?.[0] || '', text: plain(r[2]) }));
export const traumas = () => (get('tables', 'mental-trauma')?.rows || []).map(r => ({ name: plain(r[0]), text: plain(r[1]), dice: String(r[2]) }));
/** A week of therapy. { ok, why, ch, n } */
export function therapy(c, t, rnd = Math.random, free = false) { const ch = fresh(c), cost = free ? 0 : t.cost; if (cost > ch.eb) return { ok: false, why: `That’s ${cost - ch.eb}eb more than there is.`, ch }; const n = t.dice ? rollDice(t.dice, rnd).total : 0, was = derived(ch).hum, out = n ? gainHum(ch, n) : ch, got = derived(out).hum - was; return { ok: true, why: '', n: got, ch: note({ ...out, eb: out.eb - cost }, n ? `Therapy: ${got} Humanity back` : 'Therapy: free of an addiction', { eb: -cost }) }; }
export const shock = (c, dice, why = '', rnd = Math.random) => { const n = /d/.test(dice) ? rollDice(dice, rnd).total : n0(dice), ch = loseHum(c, n); return { n, ch: note(ch, `Lost ${n} Humanity${why ? `: ${why}` : ''}`) }; };
/** What a hospital asks: [{ dv, cost }] and a bed for a night. */
export function hospital() { const t = get('tables', 'hospital-costs'); return t ? { rows: t.rows.map(r => ({ dv: n0(String(r[0]).match(/\d+/)?.[0]), text: plain(r[0]), cost: eb(r[1]) })), bed: eb(t.note) } : null; }
/** The hardest thing to treat on somebody now. */
export const worst = ch => Math.max({ light: 10, serious: 13, mortal: 15 }[derived(ch).state] || 0, ...ch.injuries.flatMap(i => (get('injuries', i.ref)?.treatDv || []).map(x => n0(x[1]))));

// ------------------------------------------------------------------ getting better, and taking it back
/** Raises one skill or a Role by a level and remembers it. what: { skill } or { role } */
export function raise(c, what) { const was = c.role, r = spendIP(c, what); return r.ok ? { ...r, ch: { ...r.ch, raises: [...(c.raises || []), { ...what, to: r.to, cost: r.cost, ...(what.role && r.to === 1 ? { was } : {}) }].slice(-40), redo: [] } } : r; }
/** The last raise undone: the points come back, and it can be put in again. */
export function unraise(c) {
  const ch = copy(c), r = (ch.raises || []).at(-1); if (!r) return ch; ch.raises = ch.raises.slice(0, -1); ch.ip += r.cost; if (r.role) { ch.roles[r.role] = r.to - 1; if (r.to === 1) { delete ch.roles[r.role]; ch.role = r.was || Object.keys(ch.roles)[0] || ''; } } else ch.skills[r.skill] = r.to - 1;
  ch.redo = [...(ch.redo || []), r].slice(-40); return note(ch, `Took back ${raisedName(r)} ${r.to}`, { ip: r.cost });
}
export function reraise(c) { const r = (c.redo || []).at(-1); if (!r) return { ok: false, why: '', ch: fresh(c) }; const out = raise(c, r.role ? { role: r.role } : { skill: r.skill }); return out.ok ? { ...out, ch: { ...out.ch, redo: c.redo.slice(0, -1) } } : out; }
export const raisedName = r => (r.role ? get('roles', r.role)?.abilityName || r.role : nameOf(skillOf(r.skill)) + (r.skill.includes(':') ? ` (${r.skill.split(':')[1].replace(/-/g, ' ')})` : ''));

// ------------------------------------------------------------------ a GM changes somebody else's sheet
const FIELDS = ['name', 'handle', 'face', 'role', 'roles', 'stats', 'skills', 'words', 'ip', 'rep', 'home', 'homeOwned', 'life', 'due', 'paid', 'owes', 'raises', 'redo'], KEPT = { gear: ['n', 'loaded', 'lost', 'gone', 'ammo', 'worn'], cyber: ['n', 'loaded', 'lost', 'gone', 'ammo', 'worn'] }, same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Everything that's different, small enough to send: { p: rules.js diff(), f: { field: value }, i: { gear: { id: { key: value } } }, log: [new lines] } */
export function delta(a, b) {
  const f = {}, i = {}; for (const k of FIELDS) if (!same(a[k], b[k])) f[k] = b[k] ?? null; for (const bag of ['gear', 'cyber']) for (const y of b[bag]) { const x = a[bag].find(z => z.id === y.id); if (x) for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (!KEPT[bag].includes(k) && !same(x[k], y[k])) ((i[bag] ||= {})[y.id] ||= {})[k] = y[k] ?? null; }
  const had = new Set((a.log || []).map(l => l.id)); return { p: diff(a, b), f, i, log: (b.log || []).filter(l => !had.has(l.id)) };
}
/** Puts it in, on the page of whoever the character belongs to. */
export function edited(c, d) {
  const ch = patch(c, d.p); for (const [k, v] of Object.entries(d.f || {})) if (FIELDS.includes(k)) { if (v === null) delete ch[k]; else ch[k] = v; } for (const bag of ['gear', 'cyber']) for (const [id, set] of Object.entries(d.i?.[bag] || {})) { const x = ch[bag].find(y => y.id === id); if (x) for (const [k, v] of Object.entries(set)) if (k !== 'id') { if (v === null) delete x[k]; else x[k] = v; } }
  ch.log = [...ch.log, ...(d.log || [])].slice(-80); return fresh(ch);
}
