// The feats as books and scrolls, on the ground floor of the Grand Library. A shelf for each kind of feat, a book for each subject, and a scroll for each
// skill tree. #/library/feat-general-magic is a book, #/library/feat-general-magic/war-caster a page in it, #/library/scroll-the-olympian a scroll.
import { esc } from '../../../js/shared/text.js';
import { featText } from '../characters/builder.js';
import { FEAT_TYPES } from '../characters/rules.js';
import { featFacts } from '../items/itemfacts.js';
import { refOf, star } from '../characters/choose.js';
import { ribbon } from '../../../js/shared/marks.js';
import { round, sigil, cover, spine, shelf, contents, readBook } from './bookcraft.js';

// What a book is about: [name on its back, line inside, symbol]. A feat goes in the first book it fits (see volume()).
const BOOKS = {
  mastery: ['Mastery', 'One spell each, learned so well that it stops being work.', `<polygon points="${round(8, 31, 3).join(' ')}"/><path d="M36 42c6-3 11-2 14 2 3-4 8-5 14-2v20c-6-3-11-2-14 2-3-4-8-5-14-2z"/><path d="M50 44v20"/>`],
  trades: ['Trades', 'Learning a craft properly, from the fields to the forge.', '<path d="M30 33h24l8 7-8 7H30z"/><path d="M41 47h8v27h-8z"/><path d="M62 40h8"/>'],
  friends: ['Companions', 'Feats that help the people, beasts and spirits beside you.', '<circle cx="39" cy="38" r="8"/><circle cx="61" cy="38" r="8"/><path d="M24 70c0-12 6-20 15-20 5 0 9 2 11 6 2-4 6-6 11-6 9 0 15 8 15 20z"/>'],
  magic: ['Magic', 'More spells, or doing more with the ones you have.', `<polygon points="${round(5, 30, 2).join(' ')}"/><circle cx="50" cy="50" r="5"/>`],
  battle: ['Battle', 'Hitting harder, hitting more often, and making it hurt.', '<path d="M28 26l33 37M72 26L39 63"/><path d="M55 68l12-11M45 68L33 57"/><path d="M62 64l9 10M38 64l-9 10"/>'],
  guard: ['Endurance', 'Staying on your feet: armour, saves, Hit Points and healing.', '<path d="M50 24c7 5 14 7 22 7 0 21-7 36-22 45-15-9-22-24-22-45 8 0 15-2 22-7z"/><path d="M50 38v24M39 49h22"/>'],
  wits: ['Skills', 'Quick feet, sharp eyes and clever hands.', '<path d="M27 63c14-2 20-14 22-34 5 8 8 17 7 26 7-3 13-9 17-17 0 20-12 34-32 36-7 0-12-4-14-11z"/><path d="M41 64c8-3 14-9 17-18"/>'],
  strange: ['Oddities', 'Luck, promises, and other things that fit in no other book.', '<path d="M39 41c0-8 5-13 12-13s12 5 12 12c0 9-12 9-12 20"/><circle class="full" cx="51" cy="70" r="3"/>'],
  style: ['Fighting Styles', 'One way of fighting, practised until nobody does it better.', '<path d="M50 20v42M50 20l-5 8v34h10V28z"/><path d="M37 62h26M50 62v13"/><circle cx="50" cy="77" r="3"/>'],
  evolution: ['Evolutions', 'Feats that grow with you, one level at a time.', '<path d="M50 72V42"/><path d="M50 52c-12 0-18-7-18-18 11 0 18 7 18 18zM50 46c0-10 6-17 17-17 0 11-6 17-17 17z"/><path d="M34 74h32M40 80h20"/>'],
  boon: ['Epic Boons', 'What the gods, or something like them, give to heroes at the very end.', '<path d="M27 63l-4-28 15 12 12-20 12 20 15-12-4 28z"/><path d="M27 69h46"/>'],
  every: ['For Everyone', 'Where a hero can come from, whatever they became.', '<path d="M34 76V38c0-10 7-16 16-16s16 6 16 16v38z"/><path d="M50 22v54"/><circle class="full" cx="46" cy="52" r="2"/><circle class="full" cx="54" cy="52" r="2"/>'],
};
const TREE = '<path d="M50 78V56M50 56L32 40M50 56l18-16M50 56V34M32 40l-6-12M32 40l8-12M68 40l-8-12M68 40l6-12"/><circle class="full" cx="26" cy="27" r="3"/><circle class="full" cx="40" cy="27" r="3"/><circle class="full" cx="60" cy="27" r="3"/><circle class="full" cx="74" cy="27" r="3"/><circle class="full" cx="50" cy="32" r="3"/>';
const initial = name => `<text x="50" y="66" text-anchor="middle" class="full" style="font:700 46px var(--serif)">${esc(name[0])}</text>`;
// The shelves, and how fine their books are.
const SHELVES = [
  { type: 'origin', name: 'Beginnings', lv: 1, top: '✦', say: 'Origin feats: what you could do before the story began.', back: 'Beginnings' },
  { type: 'general', name: 'General feats', lv: 3, top: 'IV', say: 'What most heroes learn, from level 4.', back: 'General feats' },
  { type: 'rare', name: 'Rare feats', lv: 6, top: 'R', say: 'Harder to come by. Ask your DM before you count on one.', back: 'Rare feats' },
  { type: 'very-rare', name: 'Very rare feats', lv: 7, top: 'VR', say: 'The sort of thing a legend is told about.', back: 'Very rare feats' },
  { type: 'legendary', name: 'Legendary feats', lv: 8, top: 'L', say: 'The sort of thing a legend is made of.', back: 'Legendary feats' },
];
const MARK = { origin: BOOKS.every[2], general: '<path d="M50 24v52M50 34c-6-6-15-6-22-3v36c7-3 16-3 22 3 6-6 15-6 22-3V31c-7-3-16-3-22 3z"/>', rare: '<path d="M30 42l11-14h18l11 14-20 34z"/><path d="M30 42h40M41 28l9 48 9-48"/>', 'very-rare': `<polygon points="${round(6, 32, 2).join(' ')}"/><polygon points="${round(6, 32, 2, 90).join(' ')}"/><circle class="full" cx="50" cy="50" r="5"/>`,
  legendary: `<circle cx="50" cy="50" r="13"/>${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 50 50)" d="M46 32l4-13 4 13"/>`).join('')}` };
const LONE = [{ type: 'fighting-style', b: 'style', lv: 4, top: '⚔' }, { type: 'evolution', b: 'evolution', lv: 5, top: '↟' }, { type: 'epic-boon', b: 'boon', lv: 9, top: '♛' }];
const TREES = ['skill-tree', 'talent-tree'], by = (a, b) => a.name.localeCompare(b.name), many = n => `${n} ${n === 1 ? 'feat' : 'feats'}`;

/** What a feat is about: the name of its book. */
export function volume(f) {
  if (f.type === 'origin') { const c = featFacts(f).cls; return c.length === 1 ? c[0] : 'every'; }
  if (/Spell Mastery$/.test(f.name)) return 'mastery'; if (/Apprentice$/.test(f.name)) return 'trades';
  const d = featFacts(f).does, any = (...l) => l.some(x => d.includes(x));
  return any('pet', 'ally') ? 'friends' : any('spell') ? 'magic' : any('damage', 'attack', 'armour', 'control') ? 'battle' : any('ac', 'save', 'resist', 'hp', 'temp') ? 'guard' : any('skill', 'craft', 'sense', 'stealth', 'init', 'move', 'fly', 'uses') ? 'wits' : 'strange';
}
/** Every feat book there is: { id, look, lv, top, name, about, sign, feats, type }. */
export function featBooks(R) {
  const out = [], book = (type, b, lv, top, feats, back) => {
    const cls = !BOOKS[b] && R.cls.get(b), [name, about, mark] = cls ? [cls.name, `What a ${cls.name.toLowerCase()} learned before the first adventure.`, initial(cls.name)] : BOOKS[b];
    if (feats.length) out.push({ id: `feat-${type}${BOOKS[b] && LONE.some(l => l.b === b) ? '' : `-${b}`}`, look: `ft-${cls ? `c${[...R.cls.keys()].indexOf(b) % 6}` : b}`, lv, top: cls ? cls.name[0] : top, name, about, sign: sigil(mark), feats: feats.sort(by), type, back });
  };
  for (const s of SHELVES) {
    const vol = new Map(); for (const f of R.shown(R.feats)) if (f.type === s.type) { const v = volume(f); vol.set(v, [...(vol.get(v) || []), f]); }
    const order = [...vol.keys()].sort((a, b) => (s.type === 'origin' ? (a !== 'every') - (b !== 'every') || a.localeCompare(b) : Object.keys(BOOKS).indexOf(a) - Object.keys(BOOKS).indexOf(b)));
    for (const v of order) book(s.type, v, s.lv + (s.type === 'origin' && v !== 'every' ? 1 : 0), s.top, vol.get(v), s.back);
  }
  for (const l of LONE) book(l.type, l.b, l.lv, l.top, R.shown(R.feats).filter(f => f.type === l.type), '');
  return out;
}
export const trees = R => R.shown(R.feats).filter(f => TREES.includes(f.type)).sort(by);

/** The feats' bookcase and the scroll rack. */
export function featCases(R) {
  const books = featBooks(R), back = b => spine({ href: `#/library/${b.id}`, lv: b.lv, top: b.top, name: b.name, sign: b.sign, say: `${b.back ? `${b.back}, ` : ''}${many(b.feats.length)}`, look: b.look }), scrolls = trees(R);
  const rows = SHELVES.map(s => shelf({ look: 'ft-row', sign: sigil(MARK[s.type]), name: s.name, note: esc(s.say), books: books.filter(b => b.type === s.type).map(back).join('') }));
  rows.push(shelf({ look: 'ft-row', sign: sigil(BOOKS.boon[2]), name: 'One of a kind', note: 'Fighting styles, evolutions and epic boons: a whole book each.', books: books.filter(b => LONE.some(l => l.type === b.type)).map(back).join('') }));
  return `<h2>Every kind of feat</h2><p class="small">What heroes learn that no spell can do. The rarer the feat, the finer the book.</p><div class="bookcase">${rows.join('')}</div>
    ${scrolls.length ? `<h2>The scroll rack</h2><p class="small">Skill trees and talent trees: a whole path on one scroll. You start at the top and unroll the rest as you grow.</p><div class="gl-scrolls">${scrolls.map(f => `<a class="gl-scroll ${f.type === 'talent-tree' ? 'talent' : ''}" href="#/library/scroll-${refOf(f.name)}" title="${FEAT_TYPES[f.type]}"><span>${esc(f.name)}</span></a>`).join('')}</div>` : ''}`;
}
/** Which book or scroll a feat is in, for a search. */
export function featPlace(R, books = featBooks(R)) {
  const at = new Map(books.flatMap(b => b.feats.map(f => [f, { href: `#/library/${b.id}/${refOf(f.name)}`, where: b.back ? `${b.back}: ${b.name}` : b.name }])));
  return f => at.get(f) || { href: `#/library/scroll-${refOf(f.name)}`, where: 'The scroll rack' };
}
/** Opens a feat book or a scroll. False if there's no such thing. */
export function openFeatBook(R, id, at, site) {
  if (/^scroll-/.test(id)) {
    const all = trees(R), i = all.findIndex(f => `scroll-${refOf(f.name)}` === id), f = all[i]; if (!f) return false;
    const to = n => all[(i + n + all.length) % all.length], link = (n, t) => `<a class="btn" href="#/library/scroll-${refOf(to(n).name)}">${t}</a>`;
    site.setTitle(f.name);
    site.view.innerHTML = `<section class="page library"><nav class="crumbs"><a href="#/library?at=${id}">The Grand Library</a> › Scroll rack › ${esc(f.name)}</nav>
      <article class="gl-open ${f.type === 'talent-tree' ? 'talent' : ''}"><div class="gl-roll"></div><div class="gl-paper"><header>${sigil(TREE)}<h1>${esc(f.name)} ${star('feat', f.name)}</h1><p>${FEAT_TYPES[f.type]}</p></header><div class="bk-text">${featText(R, f)}</div></div><div class="gl-roll"></div></article>
      <nav class="pager">${link(-1, '‹ Scroll before')}${link(1, 'Next scroll ›')}</nav></section>`;
    return true;
  }
  const b = featBooks(R).find(x => x.id === id); if (!b) return false;
  site.setTitle(b.name); const sub = b.back || FEAT_TYPES[b.type], list = contents(b.feats.map(f => ({ n: f.name, tip: featFacts(f).least > 1 ? `from level ${featFacts(f).least}` : '' }))), first = list.first;
  const found = b.feats.findIndex(f => refOf(f.name) === at), pages = [`<div class="bk-title">${b.sign}<h2>${esc(b.name)}</h2><p>${esc(sub)}</p><p class="hint">${esc(b.about)}</p></div>`, ...list.pages,
    ...b.feats.map(f => `<h2>${esc(f.name)} ${ribbon('feat', refOf(f.name), f.name, true)}</h2><p><span class="tag">${FEAT_TYPES[f.type]}</span></p><div class="bk-text">${featText(R, f)}</div>`)];
  readBook(site, { pages, start: found >= 0 ? found + first : -1, look: b.look, level: b.lv, crumb: `${esc(b.back ? `${b.back}: ${b.name}` : b.name)}`, sign: b.sign,
    front: `${cover(b.lv)}${b.sign}<strong>${esc(b.name)}</strong><em>${esc(sub)}</em><small>${many(b.feats.length)} · open the book</small>`,
    address: (p, two) => { const f = b.feats[p - first] || (two && b.feats[p + 1 - first]); return `#/library/${id}${f ? `/${refOf(f.name)}` : ''}`; } });
  return true;
}
