// Items somebody made themselves: where they're kept, who may look them up, and who can read what's written on them. The form is maker.js.
// Everything is an item of kind 'a' (savedrules.js) with g: 'dnd':
//   t 'made'    the thing itself. Every player makes them, and everybody finds them in the DIY zone (open). Whoever runs a campaign may also keep one to themself, or show it
//               to their own players only (share, camp). Nobody has one because they made it: it comes from the DM (inbox: asks.js, and the server checks it: deals.js).
//   t 'shut'    the DM's list of things taken out of the DIY zone. The server then only sends those to their makers.
//   t 'words'   what's written on it and in which language, in an item of its own. THE RULE: `see` only ever names players who can read it, so the server
//               sends the words to nobody else. The thing and the one in a bag only say that there is writing (wr: the words' id) and what the letters look like (sign).
//   t 'tongue'  the language things are usually written in, in one campaign. Without one that's Common.
// Who can read it: a player whose character has the thing and knows the language, everybody at the table who knows it while the thing lies in the middle (middle.js), and whoever the
// maker lets read it anyway (also). The DM can always read what a player wrote (0 is in `see`). Only a browser that knows the characters can work that out: the maker's, and the DM's for
// everybody's things. So it's brought up to date while one of them has the book open: when something is sent, and whenever a character changes.
import { esc } from '../../../js/shared/text.js';
import { book, newId } from '../../../js/shared/saved.js';
import { rolesOf, madeOf, crewOf } from '../../../js/shared/savedrules.js';
import { cloud } from '../../../js/shared/cloud.js';
import { md } from '../characters/builder.js';

const G = 'dnd', s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), of = (t, b) => b.all('a').filter(i => i.d.g === G && i.d.t === t);
/** What a thing says it is (its kind), for each group a maker can choose. itemFacts() reads the group back out of it. */
export const MAKES = { weapon: 'weapon', armour: 'armor', shield: 'shield', potion: 'potion', scroll: 'scroll', book: 'book or letter', ring: 'ring', wand: 'wand', staff: 'staff', rod: 'rod', wondrous: 'wondrous item', gear: 'gear', ammo: 'ammunition', poison: 'poison', bomb: 'bomb', tool: 'tools', instrument: 'instrument', container: 'container', mount: 'mount or vehicle', key: 'quest item', treasure: 'treasure' };
/** What can be written in: everybody knows Common. Sign language isn't written down. */
export const tonguesOf = data => ['Common', ...new Set([...data.languages, ...data.rareLanguages, 'Druidic', 'Thieves’ Cant'])].filter((l, i, a) => a.indexOf(l) === i && !/sign/i.test(l));
const same = l => String(l || '').toLowerCase().replace(/[’]/g, "'").trim();
/** Whether somebody with these languages knows this one. */
export const knows = (langs, lang) => langs.some(l => same(l) === same(lang));

/** The campaigns this person runs, for whom they can make things: [{ id ('main' is the DM's first one), name, who: player numbers, or null for everybody }] */
export function runsNow(b = book) {
  const me = b.me(), { dmOf, seat } = rolesOf(b.map.values(), me), gs = b.all('g'), k = b.all('k').find(x => x.owner === 0);
  const own = gs.filter(g => (me === 0 ? !seat.has(g.id) : dmOf.has(g.id))).sort((x, y) => x.d.over - y.d.over || x.d.made - y.d.made).map(g => ({ id: g.id, name: g.d.name, who: g.d.who || [] }));
  return [...(me === 0 && (!gs.length || k?.d.title || b.all('b').some(x => !x.up)) ? [{ id: 'main', name: k?.d.title || 'The first campaign', who: k?.d.who ?? null }] : []), ...own];
}
const inside = () => !cloud.viewing() && (!cloud.available() || !!(cloud.who() && !cloud.who().off));
/** Whether this person can make items: everybody who's signed in. */
export const canMake = () => inside();
/** The campaigns this person is in, with who plays there: [{ camp ('main' or its id), name, dm: who runs it, runs: whether that's them, people: [{ id: the character, owner, player, name: '' when they may not know it, mine }] }] */
export function tables(b = book) {
  const w = cloud.who(), me = b.me(), name = c => (c === 'main' ? b.all('k').find(k => k.owner === 0)?.d.title || 'The first campaign' : b.get(c)?.d.name || 'A campaign'), mark = l => l.map(p => ({ ...p, name: p.name || '', mine: p.owner === me })); if (!w || w.off) return [];
  if (w.me.role !== 'dm') return cloud.crew().map(c => ({ ...c, name: name(c.camp), runs: c.dm === me, people: mark(c.people) })).sort((x, y) => !!b.get(x.camp)?.d.over - !!b.get(y.camp)?.d.over);
  const all = cloud.items().filter(i => !i.data.game).map(i => ({ owner: i.owner, ch: i.data.character }));
  return runsNow(b).map(c => ({ camp: c.id, name: c.name, dm: b.get(c.id)?.d.dm || 0, runs: true, people: mark(crewOf(all, c.id, c.who).filter(x => !b.get(c.id)?.d.by || x.ch.camp === c.id).map(x => ({ id: x.ch.id, owner: x.owner, player: w.players.find(p => p.id === x.owner)?.name || '', name: x.ch.name || 'No name yet' }))) }));
}
/** How somebody in that list is called on the page. */
export const nameIn = p => (p.name ? (p.player && !p.mine ? `${p.name} (${p.player})` : p.name) : `${p.player || 'Another player'}’s character`);
/** The usual language of a campaign. */
export const usual = (camp, b = book) => of('tongue', b).find(i => b.mine(i) && i.d.camp === camp)?.d.lang || 'Common';
export function setUsual(camp, lang, b = book) { const was = of('tongue', b).find(i => b.mine(i) && i.d.camp === camp); b.put({ id: was?.id || newId(), kind: 'a', up: '~', see: 'none', d: { g: G, t: 'tongue', camp, lang: s(lang, 40) || 'Common' } }, { undo: false }); }

/** What the DM took out of the DIY zone, and doing that. */
const shutNow = b => of('shut', b).filter(i => i.owner === 0).flatMap(i => (Array.isArray(i.d.ids) ? i.d.ids : []));
export function shut(id, on, b = book) { const row = of('shut', b).find(i => b.mine(i)), ids = shutNow(b).filter(x => x !== id && b.get(x)); b.put({ id: row?.id || newId(), kind: 'a', up: '~', see: 'all', d: { g: G, t: 'shut', ids: on ? [...ids, id] : ids } }, { undo: false }); }
/** Who made it, in words. */
export const makerOf = x => (x.mine ? 'you' : x.owner === 0 ? 'the DM' : called(x.owner));
/** A made thing with this name, if this person can see one. */
export const madeNamed = (n, b = book) => madeItems(b).find(x => same(x.name) === same(n)) || null;
/** A made thing as the rest of the book reads it, whatever was saved. */
const clean = (i, b) => { const d = i.d; return { id: i.id, mine: b.mine(i), owner: i.owner, open: d.open === true, shut: shutNow(b).includes(i.id), name: s(d.name, 120), group: Object.hasOwn(MAKES, d.group) ? d.group : 'gear', kind: s(d.kind, 80), rarity: s(d.rarity, 40), attune: typeof d.attune === 'string' ? d.attune.slice(0, 120) : d.attune === true, gp: Number(d.gp) > 0 ? Number(d.gp) : 0, d: s(d.d, 3000), seen: s(d.seen, 120), look: s(d.look, 1500), base: s(d.base, 40), camp: s(d.camp, 24), share: d.share === true, m: madeOf({ ...d, id: i.id }) }; };
let was = '', list = [];
/** Every made thing this person may look up, their own and what was shared with them. The same list as long as nothing changed. */
export function madeItems(b = book) { const l = of('made', b).filter(i => i.d.name), key = JSON.stringify([b.me(), b === book, shutNow(b), cloud.who()?.mates.length, ...l.map(i => [i.id, i.rev, i.edit, i.changed])]); if (key !== was) { was = key; list = l.map(i => clean(i, b)); } return list; }
export const madeOne = (id, b = book) => { const i = b.get(id); return i?.kind === 'a' && i.d.t === 'made' ? clean(i, b) : null; };
/** The words on something, if this person has them: { id, text, lang, also, mine, see } */
export const wordsOn = (id, b = book) => { const i = id && b.get(id); return i?.kind === 'a' && i.d.t === 'words' ? { id, text: s(i.d.text, 6000), lang: s(i.d.lang, 40) || 'Common', also: Array.isArray(i.d.also) ? i.d.also.filter(Number.isInteger) : [], mine: b.mine(i), see: Array.isArray(i.see) ? i.see : [] } : null; };

/** Who gets to read it: whoever the maker lets, and the players of these characters who have it and know the language. folk: [{ owner, has: Set of words' ids, langs }] */
export const readersOf = (w, folk) => [...new Set([...w.also, ...folk.filter(f => f.owner > 0 && f.has.has(w.id) && knows(f.langs(), w.lang)).map(f => f.owner)])].filter(n => n > 0).sort((a, b) => a - b);

/** Saves a made thing. x: what the form says. words: { text, lang, also } or null. Gives its id. Every field is written, so what was taken out is gone. */
export function saveMade(x, words, { id = '', b = book } = {}) {
  const had = id ? madeOne(id, b) : null, old = had?.m?.wr ? wordsOn(had.m.wr, b) : null, to = id || newId(), wr = words ? old?.id || newId() : '', m = madeOf({ ...x, id: to, wr }), c = runsNow(b).find(r => r.id === x.camp), open = !!x.open || !runsNow(b).length, share = !open && !!x.share && !!c, dm = b.me() > 0 ? [0] : [], first = l => ([...dm, ...l].length ? [...dm, ...l] : 'none'), out = [];
  out.push({ id: to, kind: 'a', up: '~', see: open ? 'all' : share ? c.who ?? 'all' : 'none', d: { g: G, t: 'made', open, name: s(x.name, 120).trim(), group: x.group, kind: s(x.kind, 80), rarity: s(x.rarity, 40), attune: x.attune || false, gp: Number(x.gp) || 0, d: s(x.d, 3000), seen: s(x.seen, 120), look: s(x.look, 1500), base: s(x.base, 40), camp: c ? c.id : '', share, w: m.w || null, a: m.a || null, ch: m.ch || null, plus: m.plus || 0, lb: m.lb || 0, pic: m.pic || '', sign: wr ? m.sign || '' : '', wr } });
  // who had read it keeps it, unless the language or who may read it anyway is another one now: then it's worked out again from nothing
  if (words) { const keep = old && same(old.lang) === same(words.lang) && old.also.join() === words.also.join(); out.push({ id: wr, kind: 'a', up: '~', see: first(keep ? old.see.filter(n => n > 0) : words.also), d: { g: G, t: 'words', text: s(words.text, 6000), lang: s(words.lang, 40) || 'Common', also: words.also } }); }
  b.put(out, { undo: false }); if (!words && old) b.remove(old.id, { undo: false }); return to;
}
/** Whether something with this writing on it is in a bag, on its way or in the middle of the table, as far as this browser knows. */
const about_ = (wr, b) => (b === book ? [...cloud.items(), ...cloud.party()] : []).some(c => JSON.stringify(c.data.character?.bag || '').includes(wr)) || b.all('i').some(i => JSON.stringify(i.d).includes(wr)) || of('mid', b).some(i => i.d.m?.wr === wr);
/** Deletes your own. Words that somebody can read by now stay, because the letter is still in their bag. So do words on a thing that’s still around. */
export function dropMade(id, b = book) { const x = madeOne(id, b); if (!x?.mine) return false; const w = x.m?.wr && wordsOn(x.m.wr, b); b.remove([id, ...(w && !w.see.some(n => n > 0) && !about_(w.id, b) ? [w.id] : [])]); return true; }
/** What goes along with a made thing into a bag, a shop or a bubble: its numbers, its picture and the mark for its writing. */
export const markOf = id => madeOne(id)?.m || null;

/** Brings up to date who may look up what you share and who can read what you wrote. Only changes what's different. R: the rules, when they're there. */
export async function settle(R = null, b = book) {
  if (b === book && !inside()) return 0; const runs = runsNow(b), out = [];
  for (const i of of('made', b)) if (b.mine(i) && i.d.share && !i.d.open) { const c = runs.find(r => r.id === i.d.camp), see = c ? c.who ?? 'all' : 'none', now = Array.isArray(see) && !see.length ? 'none' : see; if (JSON.stringify(now) !== JSON.stringify(Array.isArray(i.see) && !i.see.length ? 'none' : i.see)) out.push({ id: i.id, see: now, d: {} }); }
  const mine = of('words', b).filter(i => b.mine(i) || b.me() === 0).map(i => wordsOn(i.id, b)); if (mine.length && b === book) {
    const P = await import('../characters/players.js'), ids = new Set(mine.map(w => w.id)), parcels = b.all('i'), folk = [], T = tables(b), mids = of('mid', b).filter(i => ids.has(i.d.m?.wr)).map(i => [i.d.m.wr, new Set(T.find(t => t.camp === i.d.camp)?.people.map(p => p.id))]), marks = x => [x?.m?.wr, x?.real?.m?.wr].filter(w => ids.has(w));
    const add = (owner, ch, pack) => { if (!owner) return; const has = new Set([...(ch.bag || []).flatMap(marks), ...parcels.filter(p => p.d.to === ch.id).flatMap(p => marks(p.d)), ...mids.filter(([, who]) => who.has(ch.id)).map(([wr]) => wr)]); if (has.size) folk.push({ owner, has, langs: () => { try { return P.rulesWith(pack).resolve(ch).langs; } catch { return ['Common']; } } }); };
    for (const it of cloud.items()) if (!it.data.game) add(it.owner, { ...it.data.character, ...P.store.get(it.id) }, it.data.pack); if (cloud.party().length) { const { theirEntry } = await import('../characters/fellow.js'); for (const e of cloud.party().map(theirEntry).filter(Boolean)) add(e.owner, e.ch, e.pack); }
    if (folk.length && !R) await P.bookRules(() => {});
    for (const w of mine) { const see = [...new Set([...w.see, ...readersOf(w, folk)])].sort((x, y) => x - y); if (see.length === w.see.length) continue; if (w.mine) out.push({ id: w.id, see, d: {} }); else { const more = see.filter(n => !w.see.includes(n)), k = `${w.id} ${more}`; if (!told.has(k)) { told.add(k); await cloud.call('POST', '/x', { do: 'readers', id: w.id, see: more }).catch(() => told.delete(k)); } } }
  }
  if (out.length) b.put(out, { undo: false }); return out.length;
}
const told = new Set();
let clock = 0; const soon = () => { clearTimeout(clock); clock = setTimeout(() => { if (of('made', book).some(i => book.mine(i)) || of('words', book).some(i => book.mine(i) || book.me() === 0)) settle().catch(() => { /* the next time */ }); }, 700); };
if (typeof document !== 'undefined') { book.listen(soon); window.addEventListener('bag', soon); setInterval(() => { if (book.loading && document.visibilityState === 'visible') soon(); }, 15000); }

// ---- showing it
const dexOf = a => (a.kind === 'light' || a.dex > 20 ? ' + Dexterity' : a.dex ? ` + Dexterity (up to ${a.dex})` : '');
/** Its numbers in words, as lines for md(). */
export function numbers(m) {
  if (!m) return ''; const o = [], w = m.w, a = m.a;
  if (w) o.push(`**${w.dmg}${w.vers ? ` (${w.vers} in two hands)` : ''} ${w.type}**, ${w.cat} ${w.ranged ? 'ranged' : 'melee'} weapon${w.range ? `, range ${w.range}` : ''}`, w.props.length ? `**Properties:** ${w.props.join(', ')}` : '', w.mastery ? `**Mastery:** ${w.mastery}` : '');
  if (a) o.push(a.kind === 'shield' ? '**+2 AC**, shield' : `**AC ${a.base}${dexOf(a)}**, ${a.kind} armour${a.str ? `, needs Strength ${a.str}` : ''}${a.noisy ? ', Disadvantage on Stealth' : ''}`);
  if (m.plus) o.push(`**+${m.plus}** ${w ? 'to hit and damage' : 'to Armour Class'}`); if (m.ch) o.push(`**${m.ch.max} charges**${m.ch.back ? `, ${m.ch.back === 'all' ? 'all of them' : m.ch.back} back at ${m.ch.when || 'dawn'}` : ', which don’t come back'}`); if (m.lb) o.push(`**Weight:** ${m.lb} lb`);
  return o.filter(Boolean).join('\n');
}
/** The picture and the writing of a made thing, which fill themselves in on any page. langs: what the character who has it knows; without it, somebody is only looking it up. */
export const madeMore = (m, langs = null) => (m?.pic || m?.wr ? `<dnd-made${m.pic ? ` data-pic="${esc(m.pic)}"` : ''}${m.wr ? ` data-wr="${esc(m.wr)}"` : ''}${m.sign ? ` data-sign="${esc(m.sign)}"` : ''}${langs ? ` data-langs="${esc(langs.join('|'))}"` : ''}></dnd-made>` : '');
/** What somebody sees of the writing. */
export function writing(w, { sign = '', langs = null, me = book.me(), name = n => `player ${n}` } = {}) {
  const shut = t => `<div class="mk-writing shut"><h4>There’s writing on it</h4>${sign ? `<p>${esc(sign)}</p>` : ''}<p class="hint">${t}</p></div>`;
  if (!w) return shut(langs ? 'It’s in a language you don’t know, so you can’t read it.' : 'You can read it once you have it, if you know the language.');
  if (!w.mine && langs && !w.also.includes(me) && !knows(langs, w.lang)) return shut('It’s in a language this character doesn’t know. Another character of yours can read it.');
  return `<div class="mk-writing"><h4>Written on it, in ${esc(w.lang)}</h4>${md(w.text)}${w.mine ? `<p class="hint">${w.see.some(n => n > 0) ? `Can read it: ${esc(w.see.filter(n => n > 0).map(name).join(', '))}.` : 'Nobody else can read it yet. Players can once their character has it and knows the language.'}</p>` : ''}</div>`;
}
export const called = n => { const w = cloud.who(); return [...(w?.players || []), ...(w?.mates || [])].find(p => p.id === n)?.name || book.names[n] || 'a player'; };
if (typeof customElements !== 'undefined' && !customElements.get('dnd-made')) customElements.define('dnd-made', class extends HTMLElement {
  connectedCallback() { this.off = book.listen(() => this.draw()); this.draw(); if (this.dataset.pic) book.picture(this.dataset.pic).then(u => { this.src = u; this.draw(); }); }
  disconnectedCallback() { this.off?.(); }
  draw() { const d = this.dataset, t = `${this.src ? `<img class="mk-pic" src="${esc(this.src)}" alt="What it looks like">` : ''}${d.wr ? writing(wordsOn(d.wr), { sign: d.sign || '', langs: d.langs === undefined ? null : d.langs.split('|'), name: called }) : ''}`; if (t !== this.now) { this.now = t; this.innerHTML = t; } }
});
