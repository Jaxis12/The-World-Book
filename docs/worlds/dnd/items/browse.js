// The Feats and Items sections: everything in them, with many ways to filter, sort and search, and what fits one of your characters.
import { esc } from '../../../js/shared/text.js';
import { bookRules, signedIn, store } from '../characters/players.js';
import { FEAT_TYPES, ABIL_NAME, plainSums } from '../characters/rules.js';
import { allEntries, openRules, linkTerms } from '../rules/look.js';
import { itemArt } from './itemart.js';
import { GROUPS, ONE, RARITY, ITEM_DOES, BASES, FEAT_DOES, itemFacts, featFacts } from './itemfacts.js';
import { DAMAGE } from '../spells/spellfacts.js';
import { marked } from '../../../js/shared/marks.js';
import { star, refOf } from '../characters/choose.js';
import { coins } from './coins.js';
import { canMake, madeItems } from './made.js';
import { makeItem, makerBar, makerClick } from './maker.js';
import { book } from '../../../js/shared/saved.js';

const cap = x => x[0].toUpperCase() + x.slice(1), plain = t => String(t || '').toLowerCase().replace(/[’']/g, ''), cmp = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare, MANY = 300;
const pairs = o => Object.entries(o), said = list => list.map(x => [x, cap(x)]);
const PRICE = [['none', 'Priceless or not for sale', g => !g], ['1', 'Up to 1 GP', g => g > 0 && g <= 1], ['10', '1 to 10 GP', g => g > 1 && g <= 10], ['50', '10 to 50 GP', g => g > 10 && g <= 50], ['500', '50 to 500 GP', g => g > 50 && g <= 500], ['5000', '500 to 5,000 GP', g => g > 500 && g <= 5000], ['more', 'More than 5,000 GP', g => g > 5000]];
const priceOf = g => PRICE.findIndex(p => p[2](g));
const band = l => (l >= 19 ? '19' : l >= 16 ? '16' : l >= 12 ? '12' : l >= 8 ? '8' : l >= 4 ? '4' : '1'), letter = n => { const c = (n.match(/[\p{L}\d]/u) || ['#'])[0].toUpperCase(); return [c, c]; }, bookOf = o => (o.fan ? 'D&D Beyond, fan-made' : o.book) || (o.src === 'mine' ? o.pack : '') || 'Basic rules';

/** Each filter: name, what it's called, what "no choice" says, the choices, and whether an entry fits a choice. The first few (lead) are always showing.
 *  Each sort: its name, what group an entry goes in as [order, title], whether that's a list of groups, and the order inside a group. */
export const KIND = {
  feats: {
    title: 'Feats', k: ['feat'], hint: 'Alert, two weapons, fire, sneak…', word: ['feat', 'feats'], facts: featFacts, lead: 4,
    filters: R => [
      ['kind', 'Kind', 'Any kind', pairs(FEAT_TYPES), (f, v, o) => o.type === v],
      ['class', 'Class', 'Any class', [['open', 'Open to every class'], ...R.classes.map(c => [c.slug, c.name]).sort((a, b) => cmp(a[1], b[1]))], (f, v) => (v === 'open' ? !f.cls.length : f.cls.includes(v))],
      ['level', 'Level needed', 'Any level', [['1', 'Level 1 to 3'], ['4', 'Level 4 to 7'], ['8', 'Level 8 to 11'], ['12', 'Level 12 to 15'], ['16', 'Level 16 to 18'], ['19', 'Level 19 and up']], (f, v) => band(f.least) === v],
      ['does', 'What it gives', 'Gives anything', pairs(FEAT_DOES), (f, v) => f.does.includes(v)],
      ['up', 'Ability it raises', 'Any ability', [...pairs(ABIL_NAME), ['none', 'Raises none']], (f, v) => (v === 'none' ? !f.up.length : f.up.includes(v))],
      ['needs', 'What it needs', 'Any needs', [['none', 'Nothing but the level'], ['class', 'A certain class'], ['score', 'An ability score of 13'], ['spells', 'Casting spells'], ['armour', 'Armour training'], ['feat', 'Another feat first']], (f, v) => f.needs.includes(v)],
      ['uses', 'How you use it', 'Any way', [['always', 'It’s always on'], ['action', 'Takes an action'], ['bonus', 'Takes a Bonus Action'], ['reaction', 'Takes a Reaction'], ['short', 'Comes back on a Short Rest'], ['long', 'Comes back on a Long Rest']], (f, v) => f.uses.includes(v)],
      ['damage', 'Kind of damage', 'Any damage', said(DAMAGE), (f, v) => f.hurts.includes(v)],
    ],
    sorts: {
      kind: ['By kind', (f, o) => [Object.keys(FEAT_TYPES).indexOf(o.type), FEAT_TYPES[o.type]]], level: ['By level needed', f => [f.least, `From level ${f.least}`]],
      class: ['By class', (f, o, R) => (f.cls.length ? f.cls.map(c => [`1${c}`, R.cls.get(c)?.name || cap(c)]) : [['0', 'Open to every class']]), true],
      does: ['By what it gives', f => (f.does.length ? f.does.map(d => [Object.keys(FEAT_DOES).indexOf(d), FEAT_DOES[d]]) : [[99, 'Something else']]), true],
      up: ['By ability it raises', f => (f.up.length ? f.up.map(a => [Object.keys(ABIL_NAME).indexOf(a), ABIL_NAME[a]]) : [[99, 'Raises none']]), true], book: ['By book', (f, o) => [bookOf(o), bookOf(o)]], name: ['A to Z', (f, o) => letter(o.name)],
    },
    line: (f, o, R) => [f.cls.length && f.cls.map(c => R.cls.get(c)?.name || cap(c)).join(', '), f.least > 1 && `from level ${f.least}`, f.up.length && `+ ${f.up.length === 6 ? 'any ability' : f.up.join(', ')}`, bookOf(o)], tag: (f, o) => FEAT_TYPES[o.type],
  },
  items: {
    title: 'Items', k: ['gear', 'item'], hint: 'Longsword, healing, fly, ring…', word: ['item', 'items'], facts: itemFacts, lead: 4,
    filters: (R, rows) => [
      ['kind', 'Kind', 'Any kind', pairs(GROUPS), (f, v) => f.group === v],
      ['rarity', 'Rarity', 'Any rarity', [['magic', 'Any magic item'], ...RARITY.map(r => [r, r === 'Mundane' ? 'Not magic' : r])], (f, v) => (v === 'magic' ? f.magic : f.rarity.includes(v))],
      ['does', 'What it does', 'Does anything', pairs(ITEM_DOES), (f, v) => f.does.includes(v)],
      ['attune', 'Attunement', 'Attuned or not', [['no', 'No attunement'], ['any', 'Needs attunement'], ['who', 'Only for some classes']], (f, v) => (v === 'any' ? f.attune !== 'no' : f.attune === v)],
      ['price', 'Price', 'Any price', PRICE.map(([v, n]) => [v, n]), (f, v) => PRICE[priceOf(f.gp)][0] === v],
      ['damage', 'Kind of damage', 'Any damage', said(DAMAGE), (f, v) => f.hurts.includes(v)],
      ['base', 'Which weapon', 'Any weapon', said(BASES), (f, v) => f.base === v],
      ['cat', 'Weapon training', 'Simple or martial', [['simple', 'Simple weapons'], ['martial', 'Martial weapons']], (f, v) => f.cat === v],
      ['range', 'Melee or ranged', 'Either', [['melee', 'Melee weapons'], ['ranged', 'Ranged weapons']], (f, v) => f.range === v],
      ['prop', 'Weapon property', 'Any property', [...new Set(rows.flatMap(r => r.f.props.map(p => p.replace(/ \(.*/, ''))))].sort(cmp).map(p => [p, p]), (f, v) => f.props.some(p => p.startsWith(v))],
      ['mastery', 'Weapon mastery', 'Any mastery', [...new Set(rows.map(r => r.f.mastery).filter(Boolean))].sort(cmp).map(p => [p, p]), (f, v) => f.mastery === v],
      ['armour', 'Kind of armour', 'Any armour', [['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy'], ['shield', 'Shield']], (f, v) => f.armour === v],
      ['bonus', 'Bonus', 'Any bonus', [['1', '+1'], ['2', '+2'], ['3', '+3']], (f, v) => f.bonus === v],
      ['more', 'Also', 'Anything', [['charges', 'Has charges'], ['once', 'Used up'], ['lasts', 'Not used up'], ['cursed', 'Can be cursed'], ['safe', 'No curse']], (f, v) => ({ charges: f.charges, once: f.once, lasts: !f.once, cursed: f.cursed, safe: !f.cursed })[v]],
      ...(rows.some(r => r.e.o.fan) ? [['made', 'Official or fan-made', 'Either', [['book', 'From the books'], ['fan', 'Fan-made'], ['top', 'The best-rated and most-used fan-made']], (f, v, o) => (v === 'book' ? !o.fan : v === 'fan' ? o.fan : o.top > 0)]] : []),
      ['maker', 'Who made it', 'Anybody', [...new Set(rows.map(r => r.e.o.maker).filter(Boolean))].sort(cmp).map(b => [b, b]), (f, v, o) => o.maker === v],
      ['book', 'Where it’s from', 'Any book', [...new Set(rows.map(r => bookOf(r.e.o)))].sort(cmp).map(b => [b, b]), (f, v, o) => bookOf(o) === v],
    ],
    sorts: {
      kind: ['By kind', f => [Object.keys(GROUPS).indexOf(f.group), GROUPS[f.group]]], rarity: ['By rarity', f => f.rarity.map(r => [RARITY.indexOf(r), r === 'Mundane' ? 'Not magic' : r]), true],
      cheap: ['Cost: cheapest first', f => [priceOf(f.gp) || 99, PRICE[priceOf(f.gp)][1]], false, (a, b) => (a.f.gp || 1e12) - (b.f.gp || 1e12)], dear: ['Cost: most expensive first', f => [-priceOf(f.gp) || 99, PRICE[priceOf(f.gp)][1]], false, (a, b) => b.f.gp - a.f.gp],
      does: ['By what it does', f => (f.does.length ? f.does.map(d => [Object.keys(ITEM_DOES).indexOf(d), ITEM_DOES[d]]) : [[99, 'Something else']]), true], book: ['By book', (f, o) => [bookOf(o), bookOf(o)]], name: ['A to Z', (f, o) => letter(o.n || o.name)],
    },
    line: (f, o) => [f.magic && o.rarity, o.w && [o.w.dmg, o.w.type.toLowerCase(), ...o.w.props].join(', '), f.group === 'armour' && f.armour && `${f.armour} armour`, (f.price || (f.gp ? coins(f.gp) : '')), f.attune !== 'no' && 'needs attunement', bookOf(o), o.made && `made by ${o.maker}`], tag: f => ONE[f.group],
  },
};

/** Whether an item suits a character: {} yes, { no } why not. */
function itemFit(s, f, o) {
  const mine = s.tracks.map(t => t.cls?.slug).filter(Boolean);
  if (f.who.length && !f.who.some(w => mine.includes(w.replace(/ /g, '')) || (w === 'spellcaster' && s.casting))) return { no: `Attunes only ${o.attune}` };
  if (f.group === 'weapon' && f.cat && !s.weapons.includes(f.cat) && !s.weapons.some(w => plain(w) === f.base || plain(w) === plain(o.n))) return { no: `No training with ${f.cat} weapons` };
  if (['armour', 'shield'].includes(f.group) && f.armour && !s.armor.includes(f.armour)) return { no: `No training with ${f.armour === 'shield' ? 'shields' : `${f.armour} armour`}` };
  if (f.group === 'armour' && !f.armour && !s.armor.some(k => k !== 'shield')) return { no: 'No training with armour' };
  if (o.a?.str && s.scores.STR < o.a.str) return { no: `Needs Strength ${o.a.str}` };
  return {};
}

export async function browseRoute(which, params, { view, setTitle, DB }) {
  const K = KIND[which], at = location.hash, feats = which === 'feats', wait = () => { view.innerHTML = `<p class="loading">Getting the ${K.word[1]}…</p>`; }; setTitle(K.title); let R, O;
  try { [R, O] = await Promise.all([bookRules(wait), openRules()]); } catch (e) { view.innerHTML = `<p class="error">Could not load the ${K.word[1]}: ${esc(e.message)}</p>`; return; }
  if (!feats && signedIn()) try { await book.ready(); } catch { /* then only what the book has */ }
  if (location.hash !== at) return; const mades = madeItems();
  const rows = allEntries(R, O, DB).filter(e => K.k.includes(e.k)).map(e => ({ e, f: K.facts(e.o) })).sort((a, b) => cmp(a.e.n, b.e.n)), names = feats ? FEAT_DOES : ITEM_DOES;
  rows.forEach((r, i) => { r.i = i; r.hay = ` ${plain(`${r.e.n} ${(r.e.alt || []).join(' ')} ${r.e.s} ${K.tag(r.f, r.e.o)} ${K.line(r.f, r.e.o, R).filter(Boolean).join(' ')} ${r.f.does.map(d => names[d]).join(' ')} ${r.f.hurts.join(' ')} ${r.f.base || ''}`).replace(/[^\p{L}\p{N}+]+/gu, ' ')}`; });
  // Only choices that something in the list fits, so no menu leads nowhere.
  const filters = K.filters(R, rows).map(([k, n, any, list, fits]) => [k, n, any, list.filter(([v]) => rows.some(r => fits(r.f, v, r.e.o))), fits]).filter(f => f[3].length > 1), lead = filters.slice(0, K.lead), rest = filters.slice(K.lead), first = Object.keys(K.sorts)[0];
  const chars = store.all().filter(c => c.cls && !c.legend), opts = l => l.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');
  view.innerHTML = `<section class="page spell-page"><h1>${K.title}</h1>${!feats && canMake() ? `<p class="mk-top"><button type="button" class="btn primary" data-make>Make an item</button>${mades.some(i => i.open && !i.shut) ? ` <a class="btn" href="#/items?book=DIY+zone">The DIY zone (${mades.filter(i => i.open && !i.shut).length})</a>` : ''}${mades.some(i => i.mine) ? ` <a class="btn" href="#/items?maker=you">What you made (${mades.filter(i => i.mine).length})</a>` : ''}</p>` : ''}<div class="finder"><form class="filters" autocomplete="off">
      <input type="search" name="q" placeholder="${K.hint}" aria-label="Search">${lead.map(([k, n, any, l]) => `<select name="${k}" aria-label="${n}"><option value="">${any}</option>${opts(l)}</select>`).join('')}
      <select name="sort" aria-label="Sort">${opts(pairs(K.sorts).map(([k, v]) => [k, v[0]]))}</select><label class="check"><input type="checkbox" name="text" value="1"> Search the descriptions too</label>${signedIn() ? '<label class="check"><input type="checkbox" name="mine" value="1"> My bookmarks</label>' : ''}
      ${chars.length ? `<div class="fit"><label>${feats ? 'What can' : 'What suits'} <select name="char"><option value="">pick a character</option>${opts(chars.map(c => [c.id, `${c.name || 'No name yet'} (${R.cls.get(c.cls)?.name || c.cls} ${c.level})`]))}</select>${feats ? ' take?' : '?'}</label>
        <select name="show" aria-label="Which ones" hidden>${opts(feats ? [['now', 'Only what they can take now'], ['later', 'Also what they can take later'], ['all', 'All, and say what’s missing']] : [['now', 'Only what they can use well'], ['all', 'All, and say what’s in the way']])}</select></div>` : `<p class="hint fit">Make a character on the <a href="#/players">Players page</a>, and you can pick it here to see ${feats ? 'which feats it qualifies for' : 'what suits it'}.</p>`}
      <details class="more"><summary>More search options <span></span></summary><div>${rest.map(([k, n, any, l]) => `<label><span>${n}</span><select name="${k}"><option value="">${any}</option>${opts(l)}</select></label>`).join('')}</div></details>
      <button type="button" class="linklike" data-clear hidden>Clear the search</button></form>
    <nav class="az" aria-label="Jump to"></nav><p class="count" role="status"></p><div class="results"></div></div>${signedIn() ? '' : '<p class="note">These are the open rules. Players at our table find more after <a href="#/players">signing in</a>.</p>'}</section>`;
  const root = view.firstElementChild, $ = s => root.querySelector(s), form = $('form'); let whole = false, t = 0;
  for (const [k, v] of params) { const el = form.elements[k]; if (!el?.name) continue; if (el.type === 'checkbox') el.checked = v === '1'; else { el.value = v; if (el.value !== v) el.value = el.options[0].value; } }
  $('.more').open = rest.some(([k]) => form.elements[k].value);
  const sheets = new Map(), sheet = id => { if (!sheets.has(id)) { const c = store.get(id); let s = null; try { s = c && R.resolve(c); } catch { /* it can't be worked out yet */ } sheets.set(id, s); } return sheets.get(id); };
  const mark = (r, c) => (!c ? `<span class="slv">${esc(K.tag(r.f, r.e.o))}</span>` : c.no || c.later ? `<span class="slv no">${esc(c.no || c.later)}</span>` : `<span class="slv ok">${feats ? 'Can take it' : 'Suits them'}</span>`);
  function render() {
    const v = Object.fromEntries(new FormData(form)), words = plain(v.q).split(/\s+/).filter(Boolean), s = v.char ? sheet(v.char) : null, mine = v.mine ? marked(feats ? 'feat' : 'item') : null, qs = new URLSearchParams(Object.entries(v).filter(([k, x]) => x !== '' && !(k === 'sort' && x === first) && !(k === 'show' && (!v.char || x === 'now'))));
    if (form.elements.show) form.elements.show.hidden = !v.char; history.replaceState(null, '', `#/${which}${qs.toString() ? `?${qs}` : ''}`);
    const n = rest.filter(([k]) => v[k]).length; $('.more summary span').textContent = n ? `(${n} on)` : ''; $('[data-clear]').hidden = !qs.toString();
    const hits = rows.filter(r => (!mine || mine.has(refOf(r.e.n))) && words.every(w => r.hay.includes(` ${w}`) || plain(r.e.n).includes(w) || (v.text && (r.text ??= plain(plainSums(r.e.t))).includes(w))) && filters.every(([k, , , , fits]) => !v[k] || fits(r.f, v[k], r.e.o)));
    const can = new Map(); let list = hits.slice(); if (s) { for (const r of hits) can.set(r, feats ? s.featCan(r.e.o) : itemFit(s, r.f, r.e.o)); list = hits.filter(r => v.show === 'all' || (!can.get(r).no && (v.show === 'later' || !can.get(r).later))); }
    const [, key, many, order] = K.sorts[v.sort], groups = new Map(); if (order) list.sort(order);
    for (const r of list) for (const [o, title] of many ? key(r.f, r.e.o, R) : [key(r.f, r.e.o, R)]) { if (!groups.has(title)) groups.set(title, { o, list: [] }); groups.get(title).list.push(r); }
    const all = [...groups].sort((a, b) => (typeof a[1].o === 'number' ? a[1].o - b[1].o : cmp(a[1].o, b[1].o))); let left = whole ? Infinity : MANY;
    $('.count').textContent = `${list.length} ${K.word[list.length === 1 ? 0 : 1]}${s ? ` for ${store.get(v.char).name || 'this character'}` : ''}`;
    $('.az').innerHTML = all.length > 1 ? all.map(([title]) => `<a href="#" data-to="${esc(title)}">${esc(title)}</a>`).join('') : '';
    $('.results').innerHTML = all.map(([title, g]) => {
      const cut = g.list.slice(0, Math.max(0, left)); left -= cut.length;
      return `<section data-group="${esc(title)}"><h2>${esc(title)} <small>${g.list.length}</small></h2><div class="spell-list">${cut.map(r => `<details class="srow" data-i="${r.i}"><summary><span class="cname">${feats ? '' : itemArt(r.e.o)}${esc(r.e.n)}</span> ${mark(r, can.get(r))}${star(feats ? 'feat' : 'item', r.e.n)}<span class="cmeta">${esc(K.line(r.f, r.e.o, R).filter(Boolean).join(' · '))}</span></summary></details>`).join('')}</div>${cut.length < g.list.length ? `<p><button type="button" class="btn small" data-whole>Show all ${g.list.length}</button></p>` : ''}</section>`;
    }).join('') || `<p class="none">Nothing matches. Try fewer filters, or search the descriptions too.${s && v.show !== 'all' ? ' You can also choose “All” next to the character to see what’s missing.' : ''}</p>`;
    if (list.length === 1) $('.srow').open = true;
  }
  root.addEventListener('toggle', e => { const d = e.target; if (!d.matches?.('.srow') || !d.open || d.querySelector('.sbody')) return; const r = rows[d.dataset.i]; d.insertAdjacentHTML('beforeend', `<div class="sbody">${feats ? '' : itemArt(r.e.o).replace('it-art', 'it-art big')}${r.e.body()}${feats ? '' : makerBar(r.e.o)}</div>`); linkTerms(d.querySelector('.sbody'), R, O, r.e.n); }, true);
  const turn = n => { if (!root.isConnected) return; const to = `#/items${n ? `?q=${encodeURIComponent(n)}` : ''}`; if (n && location.hash !== to) location.hash = to; else window.dispatchEvent(new Event('hashchange')); };      // the list again, open at what was made or changed
  root.addEventListener('click', async e => {
    const mk = e.target.closest('[data-make], [data-mk]'); if (mk) { const id = 'make' in mk.dataset ? await makeItem(DB) || null : await makerClick(DB, mk.dataset.mk, rows[mk.closest('.srow').dataset.i]); if (id !== null) turn(id ? madeItems().find(i => i.id === id)?.name : ''); return; }
    const b = e.target.closest('[data-to], [data-whole], [data-clear]'); if (!b) return; e.preventDefault();
    if ('to' in b.dataset) { const find = () => root.querySelector(`[data-group="${CSS.escape(b.dataset.to)}"]`); if (!find().querySelector('.srow')) { whole = true; render(); } return find().scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    if ('whole' in b.dataset) { whole = true; return render(); }
    for (const el of form.elements) if (el.type === 'checkbox') el.checked = false; else if (el.name) el.value = el.name === 'sort' ? first : el.name === 'show' ? 'now' : ''; whole = false; render(); form.elements.q.focus();
  });
  form.addEventListener('input', e => { clearTimeout(t); whole = false; if (e.target.type === 'search') t = setTimeout(render, 90); else render(); }); form.addEventListener('submit', e => e.preventDefault()); render();
  if (!feats && params.get('make') && canMake()) { history.replaceState(null, '', '#/items'); root.querySelector('[data-make]')?.click(); }      // from the DIY floor of the library
  if (!feats) { const off = book.listen(why => { if (!root.isConnected) return off(); if (why === 'there' && !document.querySelector('dialog[open]') && document.activeElement?.tagName !== 'INPUT' && madeItems() !== mades) { off(); window.dispatchEvent(new Event('hashchange')); } }); }      // something was made or shared on another device
}
