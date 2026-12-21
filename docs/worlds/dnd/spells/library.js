// The Grand Magic Library: a shelf for each school of magic and a book for each level, read like a book.
// #/library is the bookcase, #/library/conjuration-1 a book, #/library/conjuration-1/goodberry a page in it.
// The higher the level, the more decorated the book: see cover() and the lv classes in app.css.
import { esc } from '../../../js/shared/text.js';
import { spellText, shortTime } from '../characters/builder.js';
import { bookRules, gate } from '../characters/players.js';
import { slug, marks, casters, finder, oldSpells, spellLink } from './spells.js';
import { KINDS } from './spellfacts.js';
import { ribbon } from '../../../js/shared/marks.js';

// Each symbol is drawn for this site, inside a circle of 26 around 50,50.
const round = (n, r, skip = 1, turn = -90) => Array.from({ length: n }, (_, i) => { const a = ((i * skip * 360) / n + turn) * (Math.PI / 180); return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`; });
const SCHOOLS = {
  Abjuration: { say: 'Magic that protects: wards, barriers, and sending things back where they came from.',
    mark: '<path d="M50 25c7 5 14 7 21 7 0 20-6 35-21 43-15-8-21-23-21-43 7 0 14-2 21-7z"/><path d="M50 34c4 3 9 4.5 13 5-1 13-5 22-13 27-8-5-12-14-13-27 4-.5 9-2 13-5z"/><path d="M50 42v16M43 49h14"/>' },
  Conjuration: { say: 'Magic that brings things here from somewhere else: creatures, objects, fog, and sometimes you.',
    mark: `<polygon points="${round(7, 34, 3).join(' ')}"/><circle cx="50" cy="50" r="5"/>` },
  Divination: { say: 'Magic that finds things out: the hidden, the far away, and what hasn’t happened yet.',
    mark: '<path d="M22 52c9-13 18-18 28-18s19 5 28 18c-9 12-18 17-28 17s-19-5-28-17z"/><circle cx="50" cy="51" r="10.5"/><circle class="full" cx="50" cy="51" r="4"/><path d="M50 27v-7M36 30l-3-6M64 30l3-6"/>' },
  Enchantment: { say: 'Magic that gets into the mind: charming, calming, commanding.',
    mark: '<path d="M50 74C34 62 26 53 26 42c0-8 6-13 12-13 6 0 10 4 12 8 2-4 6-8 12-8 6 0 12 5 12 13 0 11-8 20-24 32z"/><path d="M50 60c-7-1-12-6-12-11 0-4 3-7 7-7 3 0 6 2 6 5 0 2-2 4-4 4"/><path d="M50 60c7-1 12-6 12-11 0-4-3-7-6-7"/>' },
  Evocation: { say: 'Magic that shapes raw power: fire, lightning, force, and healing light.',
    mark: '<path d="M51 22c3 11 18 17 18 34 0 12-8 20-19 20s-19-8-19-19c0-8 4-13 8-17 1 5 3 7 6 8-2-10 0-19 6-26z"/><path class="full" d="M53 45l-9 14h6l-3 12 11-15h-6z"/>' },
  Illusion: { say: 'Magic that fools the senses: sights, sounds and shadows that aren’t there.',
    mark: '<path d="M27 32c15 5 31 5 46 0 2 22-6 38-23 44-17-6-25-22-23-44z"/><path d="M35 46c4-3 8-3 11 1-4 3-8 3-11-1z"/><path stroke-dasharray="3 2.5" d="M54 47c3-4 7-4 11-1-3 4-7 4-11 1z"/><path d="M42 61c5 4 11 4 16 0"/>' },
  Necromancy: { say: 'Magic of life and death: draining one, bending the other.',
    mark: '<path d="M50 24c-15 0-23 10-23 21 0 8 4 13 9 16v9c0 2 1 3 3 3h22c2 0 3-1 3-3v-9c5-3 9-8 9-16 0-11-8-21-23-21z"/><circle class="full" cx="41" cy="48" r="5.5"/><circle class="full" cx="59" cy="48" r="5.5"/><path d="M50 56l-3 6h6zM45 73v-6M50 73v-6M55 73v-6"/>' },
  Transmutation: { say: 'Magic that changes things: shape, size, speed, and lead into something better.',
    mark: '<polygon points="50,22 76,67 24,67"/><rect x="38" y="43.5" width="24" height="23.5"/><circle cx="50" cy="55.2" r="8"/><path d="M50 22v-3M76 67l3 2M24 67l-3 2"/>' },
  // The second bookcase: magic that doesn't come from wizards. These spells sit on their school's shelf too.
  Divine: { say: 'Holy magic, granted by the gods: healing, blessings, smiting, and light that burns.', who: 'Cleric and paladin spells that no wizard, sorcerer or warlock learns, and the radiant ones they share.',
    mark: `<circle cx="50" cy="50" r="11"/><circle class="full" cx="50" cy="50" r="4"/>${Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30} 50 50)" d="${i % 2 ? 'M50 35v-6' : 'M46.5 35L50 20l3.5 15'}"/>`).join('')}` },
  Primal: { say: 'The old magic of the wild: beasts, storms, roots and seasons.', who: 'Druid and ranger spells that clerics, paladins, wizards, sorcerers and warlocks don’t learn.',
    mark: '<path d="M50 76V40"/><path d="M50 52C36 52 29 44 29 31c13 0 21 8 21 21z"/><path d="M50 46c0-13 8-21 21-21 0 13-8 21-21 21z"/><path d="M50 65c-9 0-14-4-16-11 8-1 14 3 16 11zM50 65c9 0 14-4 16-11-8-1-14 3-16 11z"/><path d="M50 76c-4-2-9-1-12 1M50 76c4-2 9-1 12 1"/>' },
  Pact: { say: 'Magic bargained for with something old, strange, or both.', who: 'Warlock spells that few other classes learn.',
    mark: '<path d="M33 45c-9-5-11-14-7-23 2 8 7 12 14 14M67 45c9-5 11-14 7-23-2 8-7 12-14 14"/><path d="M28 55c7-12 14-17 22-17s15 5 22 17c-7 12-14 17-22 17s-15-5-22-17z"/><path class="full" d="M50 42c5 8 5 18 0 26-5-8-5-18 0-26z"/>' },
  Bardic: { say: 'Magic made of words, music and nerve.', who: 'Bard spells that wizards, sorcerers and warlocks don’t learn, and the ones made of talk, song or laughter.',
    mark: '<path d="M38 66C24 54 25 38 33 25c2 6 1 10-1 14M62 66c14-12 13-28 5-41-2 6-1 10 1 14"/><path d="M34 34h32M38 66h24"/><path d="M42 34v32M47.3 34v32M52.7 34v32M58 34v32"/><path d="M42 66c0 5 3 9 8 9s8-4 8-9"/>' },
  Dunamancy: { say: 'Magic of time, gravity, and the things that nearly happened.', who: 'Spells of the Kryn Dynasty, from Wildemount.',
    mark: '<path d="M38 27h24M38 73h24"/><path d="M41 27c0 12 4 16 9 23-5 7-9 11-9 23M59 27c0 12-4 16-9 23 5 7 9 11 9 23"/><path class="full" d="M44 73c1-6 4-8 6-11 2 3 5 5 6 11z"/><ellipse cx="50" cy="50" rx="27" ry="8" transform="rotate(-24 50 50)"/><circle class="full" cx="74.5" cy="39" r="3"/>' },
};
const NUM = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth'], ROMAN = ['✦', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
const title = l => (l ? `${NUM[l]} Level` : 'Cantrips');
// A snake eating its tail around an old rune, for the book of older versions.
const OLD = '<path d="M57 26.500a24.5 24.5 0 1 1-17 1"/><path d="M57 26.500c-5-5-12-5-16-1 3 5 9 7 16 1z"/><circle class="full" cx="48" cy="24.8" r="1.3"/><path d="M50 38v25M42 44l8 7 8-7M43 63h14"/>';
const emblem = school => `<svg class="sigil" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="38.5"/>${school === 'Old' ? OLD : SCHOOLS[school].mark}</svg>`;
// Worn gold, scratches, a torn corner, a strap and a cobweb, for the cover of Old Arcana.
const wear = `<svg class="gold" viewBox="0 0 300 420" preserveAspectRatio="none" aria-hidden="true"><path stroke-dasharray="60 5 22 9 90 4 12 14" d="M18 18h264v384H18z"/><path stroke-dasharray="34 8 70 6 9 11" d="M26 26h248v368H26z"/><g class="scratch"><path d="M40 300l38-22M52 318l60-41M210 60l34 26M222 52l44 37M60 372l22-9M238 330l26 34M120 392l44-5M34 120l9 46"/></g><g class="web"><path d="M286 14l-70 4M286 14l-58 34M286 14l-32 58M286 14l-4 70M240 16c4 10 4 14-4 22 10 2 14 6 14 16 10-4 16-2 22 6 4-6 8-8 12-7M262 15c2 5 2 8-2 12 6 1 8 4 8 9 6-2 9-1 12 3 2-3 4-4 6-4"/></g><path class="torn" d="M0 420v-44l9 5 4 11 12 3 5 10 13 2 7 13z"/><path class="strap" d="M300 218h-70l-11 13 11 13h70z"/><circle class="full" cx="240" cy="231" r="4.5"/></svg>`;
const gem = (x, y, r) => `<g class="gem"><polygon points="${x},${y - r} ${x + r * 0.8},${y} ${x},${y + r} ${x - r * 0.8},${y}"/><path d="M${x - r * 0.8} ${y}h${r * 1.6}M${x} ${y - r}l${-r * 0.3} ${r}l${r * 0.3} ${r}"/></g>`;

/** The gold work on a cover. Every level keeps what the one before had and adds something. */
function cover(l) {
  const four = art => [['', 0], ['translate(300 0) scale(-1 1)', 1], ['translate(0 420) scale(1 -1)', 2], ['translate(300 420) scale(-1 -1)', 3]].map(([t]) => `<g transform="${t}">${art}</g>`).join('');
  const out = ['<rect x="14" y="14" width="272" height="392" rx="5"/>'];
  if (l >= 1) out.push('<rect x="20" y="20" width="260" height="380" rx="3"/>');
  if (l >= 2) out.push(four('<path d="M20 56h16V20"/>'));
  if (l >= 3) out.push(four('<path d="M42 26c0 14-2 16-16 16M42 26c18 0 26 8 22 18-3 7-12 5-11-1M26 42c0 18 8 26 18 22 7-3 5-12-1-11"/>'));
  if (l >= 4) out.push('<path d="M150 8l9 12-9 12-9-12zM150 388l9 12-9 12-9-12zM20 198l8 12-8 12-8-12zM280 198l8 12-8 12-8-12z"/>', four('<path d="M72 26c18 0 22 9 34 9 10 0 14-9 26-9M26 78c0 22 8 28 8 44 0 18-8 24-8 48"/>'));
  if (l >= 5) out.push(four('<path class="full" d="M14 14h32c-3 14-18 29-32 32z"/>'));
  if (l >= 6) out.push(`<g class="rays">${Array.from({ length: 32 }, (_, i) => { const a = (i * Math.PI) / 16, r = i % 2 ? 98 : 112; return Math.sin(a) > 0.75 ? '' : `<path d="M${(150 + 80 * Math.cos(a)).toFixed(1)} ${(150 + 80 * Math.sin(a)).toFixed(1)}L${(150 + r * Math.cos(a)).toFixed(1)} ${(150 + r * Math.sin(a)).toFixed(1)}"/>`; }).join('')}</g>`);
  if (l >= 7) out.push(gem(28, 28, 9), gem(272, 28, 9), gem(28, 392, 9), gem(272, 392, 9));
  if (l >= 8) out.push('<path class="full" d="M262 96h38v26h-38l-9-13zM262 298h38v26h-38l-9-13z"/>', gem(277, 109, 8), gem(277, 311, 8));
  if (l >= 9) out.push(`<g class="crown">${Array.from({ length: 9 }, (_, i) => { const a = ((i * 27.5 - 200) * Math.PI) / 180, x = 150 + 122 * Math.cos(a), y = 150 + 122 * Math.sin(a); return `<path class="full" style="animation-delay:${-i * 0.7}s" d="M${x.toFixed(1)} ${(y - 7).toFixed(1)}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>`; }).join('')}</g>`);
  // one stud around the symbol for each level
  for (let i = 0; i < l; i++) { const a = ((i * 360) / l - 90) * (Math.PI / 180); out.push(`<circle class="full" cx="${(150 + 73 * Math.cos(a)).toFixed(1)}" cy="${(150 + 73 * Math.sin(a)).toFixed(1)}" r="3.4"/>`); }
  return `<svg class="gold" viewBox="0 0 300 420" preserveAspectRatio="none" aria-hidden="true">${out.join('')}</svg>`;
}
const spine = (school, l, n) => `<a class="spine lv${l}" href="#/library/${school.toLowerCase()}-${l}" aria-label="${school}, ${title(l)}, ${n} ${n === 1 ? 'spell' : 'spells'}" title="${title(l)}: ${n} ${n === 1 ? 'spell' : 'spells'}"><b>${ROMAN[l]}</b>${l >= 3 ? emblem(school) : ''}<span>${school}</span>${l >= 7 ? `<svg class="jewel" viewBox="0 0 20 20" aria-hidden="true">${gem(10, 10, 8)}</svg>` : ''}</a>`;

export async function libraryRoute([book, at], params, site) {
  const { view, setTitle } = site, here = location.hash;
  if (gate(site, 'Grand Magic Library')) return;
  let R;
  try { R = await bookRules(() => { view.innerHTML = '<p class="loading">Lighting the lamps…</p>'; }); } catch (e) { view.innerHTML = `<p class="error">Could not load the spells: ${esc(e.message)}</p>`; return; }
  const old = await oldSpells(R);
  if (location.hash !== here) return;
  if (book === 'old-arcana' && old.length) return oldArcana(R, old, at, site);
  const on = (s, l) => R.spells.filter(x => x.l === l && (KINDS[s] ? KINDS[s](x) : x.s === s)).sort((a, b) => a.n.localeCompare(b.n));
  const [, word, digit] = /^([a-z]+)-(\d)$/.exec(book || '') || [], school = Object.keys(SCHOOLS).find(s => s.toLowerCase() === word), level = Number(digit), spells = school ? on(school, level) : [];
  if (!spells.length) {
    setTitle('Grand Magic Library');
    const shelf = s => { const books = ROMAN.map((r, l) => { const n = on(s, l).length; return n ? spine(s, l, n) : ''; }).join(''), { say, who } = SCHOOLS[s]; return books && `<section class="sc-${s.toLowerCase()}"><h3 class="plaque">${emblem(s)}<span>${s}</span></h3><div class="shelf">${books}</div>${who ? `<p class="shelf-note">${say} <em>${who}</em></p>` : ''}</section>`; };
    const stand = other => Object.keys(SCHOOLS).filter(s => !KINDS[s] !== other).map(shelf).join('');
    view.innerHTML = `<section class="page library"><h1>The Grand Magic Library</h1><p class="lede small">Every spell we have, as books. The stronger the magic, the finer the book.</p><div class="spell-page"></div>
      <div class="stacks"><h2>The eight schools</h2><p class="small">Every spell belongs to one of these, whoever casts it.</p><div class="bookcase">${stand(false)}</div>
      <h2>Magic from elsewhere</h2><p class="small">Gods, the wild, bargains, songs and stranger things. These are extra copies: each spell is also on its school’s shelf above.</p><div class="bookcase">${stand(true)}</div>
      ${old.length ? `<h2>The dusty case</h2><div class="bookcase old-case sc-old"><a class="old-tome" href="#/library/old-arcana" aria-label="Old Arcana, ${old.length} older spells">${wear}${emblem('Old')}<strong>Old Arcana</strong></a><div class="shelf-note"><p>Magic changes. This book keeps ${old.length} spells the way they used to work, each beside the version we play with now.</p><p><em>Handy if someone learned the old rules, or an old book says something different.</em></p><p><a class="btn" href="#/library/old-arcana">Open Old Arcana</a></p></div></div>` : ''}
      </div></section>`;
    const root = view.firstElementChild, stacks = root.querySelector('.stacks');
    finder(R, R.spells.slice().sort((a, b) => a.n.localeCompare(b.n)), params, root.querySelector('.spell-page'), '#/library', { old, idle: on => { stacks.hidden = !on; }, more: s => `<a href="#/library/${s.s.toLowerCase()}-${s.l}/${slug(s.n)}">Read it in its book</a>` });
    return;
  }
  setTitle(`${school}, ${title(level)}`);
  const PER = 11, lists = Math.ceil(spells.length / PER), first = 1 + lists, pages = [
    `<div class="bk-title">${emblem(school)}<h2>${school}</h2><p>${title(level)}</p><p class="hint">${SCHOOLS[school].say}</p></div>`,
    ...Array.from({ length: lists }, (_, c) => `<h2>Contents${c ? ', continued' : ''}</h2><ol class="bk-toc">${spells.slice(c * PER, (c + 1) * PER).map((s, i) => { const to = first + c * PER + i; return `<li><button class="linklike" data-p="${to}"><span>${esc(s.n)}</span><i></i><span>${to + 1}</span></button><small>${esc(shortTime(s.t))} · ${esc(s.r || '')}</small></li>`; }).join('')}</ol>`),
    ...spells.map(s => `<h2>${esc(s.n)} ${ribbon('spell', slug(s.n), s.n, true)}</h2><p>${marks(s)}</p><div class="bk-text">${spellText(s)}</div>${casters(R, s)}`)];
  const found = spells.findIndex(s => slug(s.n) === at);
  readBook(site, { pages, start: found >= 0 ? found + first : -1, look: `sc-${school.toLowerCase()}`, level, crumb: `${school}, ${title(level)}`, sign: emblem(school),
    front: `${cover(level)}${emblem(school)}<strong>${school}</strong><em>${title(level)}</em><small>${spells.length} ${spells.length === 1 ? 'spell' : 'spells'} · open the book</small>`,
    address: (p, two) => { const s = spells[p - first] || (two && spells[p + 1 - first]); return `#/library/${book}${s ? `/${slug(s.n)}` : ''}`; } });
}

// The old book: each spell's older version on the left page, and what's different now with today's version on the right.
function oldArcana(R, old, at, site) {
  site.setTitle('Old Arcana');
  const lists = []; for (let l = 0; l <= 9; l++) { const of = old.filter(o => o.l === l); for (let i = 0; i < of.length; i += 15) lists.push({ l, more: i > 0, of: of.slice(i, i + 15) }); }
  const front = 2 + lists.length, first = front + (front % 2), pageOf = o => first + old.indexOf(o) * 2;
  const pages = [
    `<div class="bk-title">${emblem('Old')}<h2>Old Arcana</h2><p>Spells as they once were</p><p class="hint">${old.length} spells from older books, before their rules were changed.</p></div>`,
    `<h2>How to read this book</h2><div class="bk-text intro"><p>The left page has a spell the way it used to work. The right page says what’s different now, followed by the spell as we play it today.</p><p>Use today’s version at the table unless your DM says otherwise. The character builder and every other book in the library already do.</p><p>A star in the contents marks a spell that changed enough to play differently.</p></div>`,
    ...lists.map(x => `<h2>${x.l ? `Level ${x.l}` : 'Cantrips'}${x.more ? ', continued' : ''}</h2><ol class="bk-toc tight">${x.of.map(o => `<li><button class="linklike" data-p="${pageOf(o)}"><span>${o.big ? '<b title="Big change">★</b> ' : ''}${esc(o.n)}</span><i></i><span>${pageOf(o) + 1}</span></button></li>`).join('')}</ol>`),
    ...(front % 2 ? [`<div class="bk-title">${emblem('Old')}</div>`] : []),
    ...old.flatMap(o => { const s = R.spell.get(o.now || o.n); return [
      `<p class="era">Then · ${esc(o.book || 'older rules')}</p><h2>${esc(o.n)}</h2><p>${marks(o)}</p><div class="bk-text">${spellText({ ...o, book: '' })}</div>${casters(R, o)}`,
      `<p class="era">Now${s.book ? ` · ${esc(s.book)}` : ''}</p><h2>${esc(s.n)}</h2><div class="differs"><b>What’s different</b> ${esc(o.ch)}</div><p>${marks(s)}</p><div class="bk-text">${spellText({ ...s, book: '' })}</div>${casters(R, s)}<p class="no-print"><a href="${spellLink(s.n)}">Open today’s version</a></p>`]; })];
  const found = old.findIndex(o => slug(o.n) === at || slug(o.now || '') === at);
  readBook(site, { pages, start: found >= 0 ? first + found * 2 : -1, look: 'sc-old', level: 'old', crumb: 'Old Arcana', sign: emblem('Old'),
    front: `${wear}${emblem('Old')}<strong>Old Arcana</strong><em>Spells as they once were</em><small>${old.length} spells · open the book</small>`,
    address: p => { const o = p >= first && old[Math.floor((p - first) / 2)]; return `#/library/old-arcana${o ? `/${slug(o.n)}` : ''}`; } });
}

/** A book you can page through. start: the page to open at, or -1 for the cover. address(page, two pages showing) is its link. */
function readBook({ view }, { pages, start, look, level, crumb, sign, front, address }) {
  const id = location.hash.split('/')[2];
  const wide = matchMedia('(min-width: 860px)');
  let p = Math.max(0, start), open = start >= 0;
  view.innerHTML = `<section class="page library ${look}"><nav class="crumbs"><a href="#/library">Grand Magic Library</a> › ${crumb} ${ribbon('book', id, crumb)}</nav><div class="bk-stage"></div>
    <nav class="pager bk-nav"><button class="btn" data-turn="-1">‹ Back a page</button><span role="status"></span><button class="btn" data-turn="1">Turn the page ›</button></nav></section>`;
  const root = view.firstElementChild, stage = root.querySelector('.bk-stage'), nav = root.querySelector('.bk-nav');
  const draw = (dir = 0) => {
    const two = wide.matches, step = two ? 2 : 1; nav.hidden = !open;
    if (!open) { stage.innerHTML = `<button class="bk-cover lv${level}" data-opens>${front}</button>`; return; }
    p = Math.max(0, Math.min(pages.length - 1, p)); if (two) p -= p % 2;
    stage.innerHTML = `<div class="bk lv${level} ${dir > 0 ? 'fwd' : dir < 0 ? 'rev' : ''}">${[p, p + 1].slice(0, step).map(i => `<article class="bk-page">${pages[i] || `<div class="bk-title">${sign}</div>`}${pages[i] ? `<footer>${i + 1}</footer>` : ''}</article>`).join('')}</div>`;
    nav.querySelector('[data-turn="-1"]').textContent = p ? '‹ Back a page' : '‹ Close the book';
    nav.querySelector('[data-turn="1"]').disabled = p + step >= pages.length;
    nav.querySelector('span').textContent = `${two && pages[p + 1] ? `Pages ${p + 1} and ${p + 2}` : `Page ${p + 1}`} of ${pages.length}`;
    history.replaceState(null, '', address(p, two));
  };
  const turn = d => { const step = wide.matches ? 2 : 1; if (!open) { if (d > 0) { open = true; draw(1); } return; } if (p + d * step < 0) { open = false; return draw(); } if (p + d * step >= pages.length) return; p += d * step; draw(d); };
  root.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('opens' in b.dataset) { open = true; draw(1); } if (b.dataset.turn) turn(Number(b.dataset.turn)); if (b.dataset.p) { const to = Number(b.dataset.p), d = to - p; p = to; draw(d); stage.scrollIntoView({ block: 'start' }); } });
  let x0 = null;
  stage.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  stage.addEventListener('touchend', e => { if (!x0) return; const dx = e.changedTouches[0].clientX - x0[0], dy = e.changedTouches[0].clientY - x0[1]; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) turn(dx < 0 ? 1 : -1); });
  const key = e => { if (!root.isConnected) return document.removeEventListener('keydown', key); if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); };
  document.addEventListener('keydown', key);
  const size = () => { if (!root.isConnected) return wide.removeEventListener('change', size); draw(); };
  wide.addEventListener('change', size);
  draw();
}
