// The menu above every long list in the character creator: search, filters, sorting, bookmarks, and what this character can take.
// It works like the Feats and Spells pages and shares their filters. Nothing is ever left out for good: "All of them" shows everything, with what's missing.
import { esc } from '../../../js/shared/text.js';
import { ABIL, ABIL_NAME, cap } from './rules.js';
import { KIND } from '../items/browse.js';
import { featFacts } from '../items/itemfacts.js';
import { facts, DAMAGE } from '../spells/spellfacts.js';
import { MORE } from '../spells/spells.js';
import { marked, ribbon } from '../../../js/shared/marks.js';
import { signedIn } from './players.js';

const cmp = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare, plain = t => String(t || '').toLowerCase().replace(/[’']/g, ''), MANY = 150, pairs = o => Object.entries(o);
/** What a bookmark points at: the same everywhere, for the ribbon on a card, on the Feats page and in Look up. */
export const refOf = n => String(n).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90);
export const star = (t, n) => ribbon(t, refOf(n), n, true);

/** A subclass, background or species belongs to a book. The open ones come first. */
const from = (o, bookOf) => { const b = bookOf(o); return [/basic|srd/i.test(b) ? '0' : /^Player['’]s Handbook \(2024/.test(b) ? '1' : `2${b}`, b]; };
const AREAS = { talk: ['Talking', ['Persuasion', 'Deception', 'Intimidation', 'Performance']], sneak: ['Sneaking', ['Stealth', 'Sleight of Hand', 'Acrobatics']], know: ['Knowing things', ['Arcana', 'History', 'Religion', 'Investigation', 'Nature']], out: ['The outdoors', ['Survival', 'Animal Handling', 'Athletics', 'Perception']], people: ['Reading and helping people', ['Insight', 'Medicine']] };
const style = c => (!c.casting ? 'fight' : c.hd >= 10 ? 'both' : 'magic'), STYLE = { fight: 'Fights with weapons or fists', both: 'Fights and casts spells', magic: 'Relies on magic' }, EASE = { 1: 'Easy to play', 2: 'Some choices', 3: 'Lots of choices' };
const text = o => JSON.stringify([o.traits, o.features, o.d, o.blurb]).toLowerCase(), hit = re => o => re.test(o.words ??= text(o));
const DOES = { heal: ['Heals', hit(/regain[^.]{0,40}hit points|\bheal(s|ing)?\b/)], spell: ['Gives spells or cantrips', hit(/cantrip|\bspells?\b/)], fly: ['Flies or teleports', hit(/\bfly\b|flying|teleport|wings/)], sneak: ['Hides or disguises', hit(/\bhide\b|invisib|disguise|stealth/)], pet: ['A companion or summons', hit(/companion|familiar|summon/)], tough: ['Harder to hurt', hit(/resistance|temporary hit points|hit point maximum/)] };
const does = (list, any = 'Does anything') => ['does', 'What it gives', any, pairs(DOES).filter(([k]) => list.includes(k)).map(([k, v]) => [k, v[0]]), (f, v, o) => DOES[v][1](o)];
const az = { name: ['A to Z', (f, o) => { const c = ((o.name || o.n).match(/[\p{L}\d]/u) || ['#'])[0].toUpperCase(); return [c, c]; }] };
const book = bookOf => ['book', 'Book', 'Any book', null, (f, v, o) => bookOf(o) === v, bookOf];

/** Per kind of thing: its bookmark, its filters and its sorts, written as in browse.js. main: the class's main abilities. */
const KINDS = {
  class: ({ bookOf }) => ({ t: 'class', word: ['class', 'classes'], hint: 'Magic, sneak, armour…', filters: [
    ['style', 'How they fight', 'Any way of fighting', pairs(STYLE), (f, v, o) => style(o) === v], ['hard', 'How hard to play', 'Easy or hard', pairs(EASE), (f, v, o) => String(o.hard) === v],
    ['main', 'Main ability', 'Any main ability', pairs(ABIL_NAME), (f, v, o) => o.primary.includes(v)], ['tough', 'How tough', 'Tough or fragile', [['12', 'Very tough'], ['10', 'Tough'], ['8', 'Average'], ['6', 'Fragile']], (f, v, o) => String(o.hd) === v], book(bookOf)],
  sorts: { style: ['By how they fight', (f, o) => [Object.keys(STYLE).indexOf(style(o)), STYLE[style(o)]]], hard: ['Easiest first', (f, o) => [o.hard, EASE[o.hard]]], main: ['By main ability', (f, o) => o.primary.map(a => [ABIL.indexOf(a), ABIL_NAME[a]]), true], book: ['By book', (f, o) => from(o, bookOf)], ...az } }),
  subclass: ({ bookOf }) => ({ t: 'subclass', word: ['subclass', 'subclasses'], hint: 'Fire, healing, shadow…', filters: [does(Object.keys(DOES)), book(bookOf)], sorts: { book: ['By book', (f, o) => from(o, bookOf)], ...az } }),
  species: ({ bookOf }) => ({ t: 'species', word: ['species', 'species'], hint: 'Small, tough, wings…', filters: [
    ['size', 'Size', 'Any size', ['Small', 'Medium'].map(x => [x, x]), (f, v, o) => o.sizes.includes(v)], ['dark', 'Sees in the dark', 'Any eyesight', [['60', 'Darkvision'], ['120', 'Darkvision, 120 feet']], (f, v, o) => o.darkvision >= Number(v)], ['fast', 'Speed', 'Any speed', [['35', 'Faster than 30 feet']], (f, v, o) => o.speed >= Number(v)],
    does(['spell', 'fly', 'sneak', 'tough']), book(bookOf)], sorts: { ...az, book: ['By book', (f, o) => from(o, bookOf)] } }),
  background: ({ bookOf, main = [], cls = '' }) => { const fits = o => (o.abil?.some(a => main.includes(a)) ? 0 : o.old || !o.abil?.length ? 1 : 2), area = o => Object.keys(AREAS).filter(k => o.skills.some(s => AREAS[k][1].includes(s)));
    return { t: 'background', word: ['background', 'backgrounds'], hint: 'Sailor, Stealth, noble…', filters: [
      ['area', 'What it’s good at', 'Good at anything', pairs(AREAS).map(([k, v]) => [k, v[0]]), (f, v, o) => area(o).includes(v)], ['skill', 'Skill', 'Any skill', Object.values(AREAS).flatMap(a => a[1]).sort().map(x => [x, x]), (f, v, o) => o.skills.includes(v)],
      ['up', 'Ability it can raise', 'Raises any ability', pairs(ABIL_NAME), (f, v, o) => !o.abil?.length || o.abil.includes(v)], book(bookOf)],
    sorts: { ...(cls ? { fits: [`Best for a ${cls.toLowerCase()} first`, (f, o) => [fits(o), [`Raises what a ${cls.toLowerCase()} needs most`, 'You choose what it raises', 'Raises other abilities'][fits(o)]]] } : {}), area: ['By what it’s good at', (f, o) => (area(o).length ? area(o).map(k => [Object.keys(AREAS).indexOf(k), AREAS[k][0]]) : [[9, 'Something else']]), true], book: ['By book', (f, o) => from(o, bookOf)], ...az } }; },
  feat: ({ R }) => ({ t: 'feat', word: ['feat', 'feats'], hint: 'Two weapons, fire, sneak…', facts: featFacts, filters: KIND.feats.filters(R).filter(f => !['level'].includes(f[0])), sorts: KIND.feats.sorts }),
  spell: ({ R }) => ({ t: 'spell', word: ['spell', 'spells'], hint: 'Fireball, fire, invisible…', facts, filters: [
    ['level', 'Spell level', 'Any level', Array.from({ length: 10 }, (_, i) => [String(i), i ? `Level ${i}` : 'Cantrips']), (f, v, o) => String(o.l) === v],
    ['does', 'What it does', 'Any effect', [['hurt', 'Deals damage'], ['healing', 'Heals'], ['cond', 'Hinders enemies'], ['temporary', 'Temporary Hit Points'], ['teleport', 'Teleports'], ['summon', 'Summons or makes a helper'], ...DAMAGE.map(d => [d, `${cap(d)} damage`])], (f, v) => (v === 'hurt' ? f.does.some(d => DAMAGE.includes(d)) : v === 'cond' ? f.cond.length > 0 : f.does.includes(v))],
    ['school', 'School', 'Any school', [...new Set(R.spells.map(s => s.s).filter(Boolean))].sort().map(x => [x, x]), (f, v, o) => o.s === v], ['rit', 'Ritual', 'Ritual or not', [['1', 'Rituals']], (f, v, o) => !!o.rit], ...MORE.map(([k, n, any, list]) => [k, n, any, list, (f, v) => [f[k]].flat().includes(v)])],
  sorts: { level: ['By level', (f, o) => [o.l, o.l ? `Level ${o.l}` : 'Cantrips']], school: ['By school', (f, o) => [o.s || 'z', o.s || 'Other']],
    does: ['By what it does', f => { const g = [[f.does.some(d => DAMAGE.includes(d)), 0, 'Deals damage'], [f.does.includes('healing'), 1, 'Heals'], [f.cond.length, 2, 'Hinders enemies'], [f.does.includes('summon'), 3, 'Summons or makes a helper'], [f.does.includes('teleport'), 4, 'Teleports']].filter(x => x[0]).map(x => x.slice(1)); return g.length ? g : [[9, 'Everything else']]; }, true], ...az } }),
};

const state = new Map(), live = new Map(); let owner = '';      // what's chosen in each menu, and how to draw its list again
/** A new character starts with clean menus. */
export function chooserFor(id) { if (id !== owner) { owner = id; state.clear(); live.clear(); } }

/**
 * The menu and its list. key: which list this is. kind: one of KINDS. items: [{ o: the thing, n: its name, good, off: why not now, later: only the level is missing }]
 * draw(item): its card or row. box: the class around a group. info: what KINDS needs.
 */
export function chooser(key, kind, items, draw, info, box = 'cards') {
  const K = KINDS[kind](info), first = Object.keys(K.sorts)[0], s = state.get(key) || { q: '', f: {}, sort: first, show: 'now', whole: false }; if (!K.sorts[s.sort]) s.sort = first; state.set(key, s);
  const rows = items.map(i => ({ ...i, f: K.facts ? K.facts(i.o) : null })), bookOf = info.bookOf, fits = f => (f[3] ? f[3] : [...new Set(rows.map(r => f[5](r.o)))].sort(cmp).map(b => [b, b])), menus = K.filters.map(f => [f[0], f[1], f[2], fits(f).filter(([v]) => { let n = 0; for (const r of rows) if (f[4](r.f, v, r.o)) n++; return n && n < rows.length; }), f[4]]).filter(f => f[3].length);
  const later = rows.some(r => r.later), off = rows.some(r => r.off), good = rows.some(r => r.good), lead = menus.slice(0, 3), rest = menus.slice(3);
  for (const k of Object.keys(s.f)) if (!menus.some(m => m[0] === k && m[3].some(([v]) => v === s.f[k]))) delete s.f[k];
  const hay = r => (r.hay ??= plain(`${r.n} ${r.o.good || ''} ${r.o.blurb || ''} ${(r.o.skills || []).join?.(' ') || ''} ${r.o.s || ''} ${bookOf ? bookOf(r.o) : r.o.book || ''} ${r.o.d || ''} ${r.o.desc || ''} ${(r.o.stages || r.o.tree || []).map(x => `${x.n || ''} ${x.d}`).join(' ')} ${(r.o.traits || r.o.features || []).map(x => `${x.n} ${x.d}`).join(' ')} ${r.f?.cls ? r.f.cls.join(' ') : ''}`));
  const results = () => {
    const words = plain(s.q).split(/\s+/).filter(Boolean), mine = signedIn() ? marked(K.t) : new Set(), named = r => words.every(w => plain(r.n).includes(w)), [, group, many] = K.sorts[s.sort];
    let list = rows.filter(r => (!s.mine || mine.has(refOf(r.n))) && (!s.good || r.good) && menus.every(m => !s.f[m[0]] || m[4](r.f, s.f[m[0]], r.o)) && words.every(w => hay(r).includes(w))); const hits = list.length;
    if (off) list = list.filter(r => !r.off || s.show === 'all' || (s.show === 'later' && r.later)); const less = hits - list.length;
    list.sort((a, b) => (words.length ? named(b) - named(a) : 0) || !!a.off - !!b.off || cmp(a.n, b.n));
    const groups = new Map(), put = (o, title, r) => { if (!groups.has(title)) groups.set(title, { o, list: [] }); groups.get(title).list.push(r); };
    for (const r of list) { if (!s.mine && mine.has(refOf(r.n))) { put(-1e9, 'Your bookmarks', r); continue; } const g = s.sort === 'name' && list.length < 40 ? [0, 'A to Z'] : group(r.f, r.o, info.R); for (const [o, title] of many ? g : [g]) put(o, title, r); }
    const all = [...groups].sort((a, b) => (typeof a[1].o === 'number' && typeof b[1].o === 'number' ? a[1].o - b[1].o : (b[1].o === -1e9) - (a[1].o === -1e9) || cmp(String(a[1].o), String(b[1].o)))), said = new Set(); let left = s.whole ? Infinity : MANY, cutAny = false;
    const on = Object.keys(s.f).length || s.q || s.mine || s.good || s.show !== 'now';
    return `<p class="count" role="status">${list.length} ${K.word[list.length === 1 ? 0 : 1]}${less ? ` <span class="hint">and ${less} that ${less === 1 ? 'doesn’t' : 'don’t'} fit this character yet</span>` : ''}${on ? ' <button type="button" class="linklike" data-ch="clear">Clear the menu</button>' : ''}</p>
      ${all.length > 1 && all.length < 27 ? `<nav class="az" aria-label="Jump to">${all.map(([t, g]) => `<a href="#" data-ch="jump" data-v="${esc(t)}">${esc(t)}</a>`).join('')}</nav>` : ''}
      ${all.map(([t, g]) => { const cut = g.list.slice(0, Math.max(0, left)); left -= cut.length; if (cut.length < g.list.length) cutAny = true; return cut.length ? `<section data-group="${esc(t)}"><h4 class="ch-g">${esc(t)} <small>${g.list.length}</small></h4><div class="${box}">${cut.map(r => { const again = said.has(r); said.add(r); return draw(r, again); }).join('')}</div></section>` : ''; }).join('')}
      ${cutAny ? `<p><button type="button" class="btn small" data-ch="whole">Show all ${list.length}</button></p>` : ''}${list.length ? '' : `<p class="none">${less ? `Nothing this character can take now matches. <button type="button" class="linklike" data-ch="all">Show the ${less} that ${less === 1 ? 'doesn’t' : 'don’t'} fit yet</button>` : s.mine ? 'None of your bookmarks fit here. Press the ribbon on anything you like to keep it at the top.' : 'Nothing matches. Try fewer filters.'}</p>`}`;
  };
  live.set(key, results); const opts = (l, v) => l.map(([a, n]) => `<option value="${esc(a)}" ${a === v ? 'selected' : ''}>${esc(n)}</option>`).join(''), id = k => `data-ch="${k}" data-f="${esc(`ch:${key}:${k}`)}"`, n = rest.filter(m => s.f[m[0]]).length;
  return `<div class="finder chooser" data-chooser="${esc(key)}"><div class="filters"><input type="search" ${id('q')} value="${esc(s.q)}" placeholder="${esc(K.hint)}" aria-label="Search the ${K.word[1]}">
      ${lead.map(m => `<select ${id(`f:${m[0]}`)} aria-label="${m[1]}"><option value="">${m[2]}</option>${opts(m[3], s.f[m[0]])}</select>`).join('')}<select ${id('sort')} aria-label="Sort">${opts(pairs(K.sorts).map(([k, v]) => [k, v[0]]), s.sort)}</select>
      ${off ? `<select ${id('show')} aria-label="Which ones">${opts([['now', 'Only what I can take now'], ...(later ? [['later', 'Also what I can take later']] : []), ['all', 'All of them, and say what’s missing']], s.show)}</select>` : ''}
      ${signedIn() ? `<label class="check"><input type="checkbox" ${id('mine')} ${s.mine ? 'checked' : ''}> My bookmarks</label>` : ''}${good ? `<label class="check tip"><input type="checkbox" ${id('good')} ${s.good ? 'checked' : ''}> Good first picks</label>` : ''}
      ${rest.length ? `<details class="more" ${n || s.more ? 'open' : ''}><summary>More search options <span>${n ? `(${n} on)` : ''}</span></summary><div>${rest.map(m => `<label><span>${m[1]}</span><select ${id(`f:${m[0]}`)}><option value="">${m[2]}</option>${opts(m[3], s.f[m[0]])}</select></label>`).join('')}</div></details>` : ''}</div>
    <div class="ch-out">${results()}</div></div>`;
}
/** Whether this can be taken, as a word beside it. */
export const canTake = r => (!r.off ? '<span class="slv ok">Can take it</span>' : `<span class="slv no">${esc(r.later || r.off)}</span>`);

let wait = 0;
/** Changes in a menu. Only its list is drawn again, so typing isn't interrupted. again(): the whole page. Returns true if it was for a menu. */
export function chooserEvent(e, again) {
  const t = e.target.closest?.('[data-ch]'), box = t?.closest('[data-chooser]'); if (!box) { const m = e.type === 'toggle' && e.target.matches?.('.chooser .more') && state.get(e.target.closest('[data-chooser]').dataset.chooser); if (m) m.more = e.target.open; return !!m; }
  const key = box.dataset.chooser, s = state.get(key), k = t.dataset.ch, out = box.querySelector('.ch-out'), draw = () => { if (live.has(key) && out.isConnected) out.innerHTML = live.get(key)(); }; if (!s) return true;
  if (e.type === 'click') {
    if (k === 'jump') { e.preventDefault(); out.querySelector(`[data-group="${CSS.escape(t.dataset.v)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    if (k === 'whole') { s.whole = true; draw(); } if (k === 'all') { s.show = 'all'; again(`ch:${key}:show`); } if (k === 'clear') { state.delete(key); again(`ch:${key}:q`); } return ['jump', 'whole', 'all', 'clear'].includes(k);
  }
  if (e.type === 'input' && k === 'q') { s.q = t.value; clearTimeout(wait); wait = setTimeout(draw, 90); }
  if (e.type === 'change' && k !== 'q') { if (k === 'mine' || k === 'good') s[k] = t.checked; else if (k.startsWith('f:')) { if (t.value) s.f[k.slice(2)] = t.value; else delete s.f[k.slice(2)]; } else s[k] = t.value; s.whole = false; draw(); }
  return true;
}
