// The book to read: rules, species, Tropes, Improvements, ship parts, gear and prices. Everyone who may open the book sees all of it.
import { esc } from '../../js/shared/text.js';
import { TS, STATS, DICE, get, md, pageTag, span, nameOf } from './data.js';
import { costOf } from './rules.js';

const GROUPS = { play: 'Starting out', checks: 'Checks and dice', ship: 'The ship', combat: 'Combat', campaign: 'Playing on', gm: 'For the GM' };
export const PARTS = { core: 'Every ship has these', weapons: 'Weapons', systems: 'Systems', vehicles: 'Vehicles', suits: 'Suits', facilities: 'Rooms', scaled: 'Priced by size', special: 'Special' };
const WHO = { you: 'For the player', crew: 'For the others', gm: 'For the GM' };
const page = (site, title, body, crumb = '') => { site.setTitle(title); site.view.innerHTML = `<section class="page ts">${crumb ? `<p class="ts-crumb">${crumb}</p>` : ''}<h1>${esc(title)}</h1>${body}</section>`; };
const gone = (site, what, back) => page(site, 'Not in the book', `<p>There’s no ${what} with that name.</p>`, back);
/** A search box that hides what doesn't match, in any list of [data-find]. */
const finder = (what, id = 'tsFind') => `<p class="ts-find"><input type="search" id="${id}" placeholder="Find ${what}" aria-label="Find ${what}"></p>`;
function find(root) {
  const box = root.querySelector('.ts-find input'); if (!box) return;
  box.addEventListener('input', () => { const q = box.value.trim().toLowerCase(); let n = 0; for (const e of root.querySelectorAll('[data-find]')) { e.hidden = !!q && !e.dataset.find.includes(q); if (!e.hidden) n++; } for (const s of root.querySelectorAll('[data-group]')) s.hidden = ![...s.querySelectorAll('[data-find]')].some(e => !e.hidden); let none = root.querySelector('.ts-none'); if (!none) { none = document.createElement('p'); none.className = 'ts-none hint'; none.textContent = 'Nothing matches.'; box.parentElement.after(none); } none.hidden = n > 0; });
}
const keys = (...t) => esc(t.flat().filter(Boolean).join(' ').toLowerCase());

/** "2 IP", "1, 2, 3 IP, then 1 more each time". */
export const priceText = x => { const s = x.steps || [1]; return `${s.join(', ')} IP${x.more === 'same' ? ` for each step${s.length > 1 ? ' after' : ''}` : x.more === 'rise' ? `, then ${costOf(x, s.length + 1)}, ${costOf(x, s.length + 2)} and so on` : ''}`; };
export const heatText = p => (p.heat === undefined || p.heat === 0 ? '' : `${Array.isArray(p.heat) ? p.heat.join(', ') : p.heat} Heat${p.per === 'day' ? ' a day' : p.per === 'hour' ? ' an hour' : p.per && p.per !== 'use' ? ` ${p.per}` : ''}`);
const ques = list => (list?.length ? `<ul class="ts-q">${list.map(q => `<li>${esc(q.t || q)}${q.who && q.who !== 'you' ? ` <small>${WHO[q.who]}</small>` : ''}</li>`).join('')}</ul>` : '');

// ------------------------------------------------------------------ rules
export function rulesView(id, site) {
  if (id === 'gear') return gearView(site);
  const tables = {
    checks: `<h3>Difficulties</h3><table class="ts-tab"><tr><th>Number</th><th>What it means</th><th>Such as</th></tr>${TS.difficulties.map(d => `<tr><td><b>${span(d.from, d.to)}</b></td><td>${esc(d.text)}</td><td>${esc(d.examples || '')}</td></tr>`).join('')}</table>
      <h3>How well it went</h3><table class="ts-tab"><tr><th>Over or under</th><th>Result</th><th>Who tells it</th></tr>${TS.bands.map(b => `<tr><td><b>${span(b.from, b.to, true)}</b></td><td><b>${esc(b.name)}.</b> ${esc(b.text)}</td><td>${esc(b.who || '')}</td></tr>`).join('')}</table>
      <h3>What your dice say about you</h3><table class="ts-tab">${TS.dice.map(d => `<tr><td><b>d${d.die}</b></td><td><b>${esc(d.name)}.</b> ${esc(d.text)}</td></tr>`).join('')}</table>`,
    combat: `<h3>How bad is it?</h3><table class="ts-tab"><tr><th>Attacker over by</th><th>A person</th><th>A ship</th></tr>${TS.wounds.map(w => `<tr><td><b>${span(w.from, w.to)}</b><br>${esc(w.name)}</td><td>${esc(w.text)}</td><td>${esc(w.ship || '')}</td></tr>`).join('')}</table>`,
    play: `<h3>The six stats</h3><table class="ts-tab">${TS.stats.map(s => `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.text)}</td><td><i>${esc(s.verbs || '')}</i></td></tr>`).join('')}</table>`,
  };
  page(site, 'Rules', `<p class="lede">The whole rulebook in short, with the page to look it up on. ${`<a href="#/ts/rules/gear">Gear and prices</a> · <a href="#/ts/rules/house">House rules</a>`}</p>${finder('a rule')}
    <nav class="ts-chips" aria-label="Parts of the rules">${Object.entries(GROUPS).map(([k, n]) => `<button type="button" data-to="g-${k}">${n}</button>`).join('')}</nav>
    ${Object.entries(GROUPS).map(([k, n]) => `<section class="ts-panel" id="g-${k}" data-group><h2>${n}</h2>${TS.rules.filter(r => r.group === k).map(r => `<article id="r-${r.id}" data-find="${keys(r.name, r.text)}"><h3>${esc(r.name)} ${pageTag(r)}</h3>${md(r.text)}</article>`).join('')}${tables[k] || ''}</section>`).join('')}
    <section class="ts-panel" id="r-house" data-group><h2>House rules</h2><p class="hint">Where the book says two things, or leaves something open, this is what the site does.</p>${TS.house.map(h => `<article data-find="${keys(h.name, h.book, h.use)}"><h3>${esc(h.name)} ${pageTag(h)}</h3><p><b>The book:</b> ${esc(h.book)}</p><p><b>Here:</b> ${esc(h.use)}</p></article>`).join('')}</section>`);
  const root = site.view; find(root); root.querySelector('.ts-chips').addEventListener('click', e => { const t = e.target.dataset?.to; if (t) root.querySelector(`#${t}`).scrollIntoView(); }); if (id) root.querySelector(`#r-${CSS.escape(id)}`)?.scrollIntoView();
}
function gearView(site) {
  const P = TS.prices, n = x => x.toLocaleString('en'), m = ([a, b]) => (b === null || b === undefined ? `${n(a)} or more` : a === null ? `up to ${n(b)}` : `${n(a)} to ${n(b)}`);
  page(site, 'Gear and prices', `<div class="ts-panel"><h2>Gear</h2>${TS.gear.map(g => `<article><h3>${esc(g.name)} ${pageTag(g)}</h3>${md(g.text)}${g.examples ? `<p class="hint">Such as: ${esc(g.examples)}</p>` : ''}</article>`).join('')}</div>
    ${P ? `<div class="ts-panel"><h2>${esc(P.name)} ${pageTag({ ...P, src: 'core' })}</h2><div class="ts-wide"><table class="ts-tab"><tr><th></th>${P.quality.map(q => `<th>${esc(q)}</th>`).join('')}</tr>${P.rows.map(r => `<tr><th>${esc(r.name)}</th>${r.cells.map(c => `<td>${m(c)}</td>`).join('')}</tr>`).join('')}</table></div><p class="hint">Across: how good it is. Down: how hard it is to find.</p></div>` : ''}`, '<a href="#/ts/rules">Rules</a>');
}

// ------------------------------------------------------------------ who you can be
const speciesTile = (s, at = 'species') => `<li data-find="${keys(s.name, s.short, s.about, s.bonus, s.drawback)}"><a href="#/ts/${at}/${s.id}"><b>${esc(s.name)}</b><span>${esc(s.short || s.about)}</span>${s.bonus ? `<small class="good">${esc(s.bonus)}</small><small class="bad">${esc(s.drawback)}</small>` : ''}</a></li>`;
export function speciesView(id, site) {
  if (!id) { page(site, 'Species', `<p class="lede">Each one brings a bonus and a drawback, and questions to answer.</p>${finder('a species')}<ul class="ts-cards">${TS.species.map(s => speciesTile(s)).join('')}</ul><h2>Something else as well</h2><p>These go on top of a species.</p><ul class="ts-cards">${TS.variants.map(s => speciesTile(s)).join('')}</ul>`); return find(site.view); }
  const back = '<a href="#/ts/species">Species</a>', s = get('species', id), v = get('variants', id); if (!s && !v) return gone(site, 'species', back);
  if (v) return page(site, v.name, `<div class="ts-panel">${md(v.about)}${pageTag(v)}<h2>Questions</h2>${ques(v.questions)}</div>`, back);
  page(site, s.name, `${s.npc ? '<p class="ts-note">The book keeps this one for characters the GM plays, unless your GM agrees.</p>' : ''}<div class="ts-cols"><div class="ts-panel">${md(s.about)}<h2>What they look like</h2>${md(s.look)}${pageTag(s)}</div>
    <div class="ts-panel"><h2>Bonus</h2><p>${esc(s.bonus)}</p><h2>Drawback</h2><p>${esc(s.drawback)}</p>${s.note ? `<p class="hint">${esc(s.note)}</p>` : ''}<h2>Goes well with</h2><p>${[...(s.imps || []).map(i => `<a href="#/ts/improvements/${i}">${esc(nameOf('improvements', i))}</a>`), ...(s.tropes || []).map(i => `<a href="#/ts/tropes/${i}">${esc(nameOf('tropes', i))}</a>`)].join(', ') || 'Anything'}</p>${s.names?.length ? `<h2>Names</h2><p>${esc(s.names.join(', '))}</p>` : ''}</div></div>
    <div class="ts-panel"><h2>Questions</h2>${ques(s.questions)}</div><p><a class="btn primary" href="#/ts/crew/new?species=${s.id}">Make ${/^[aeiou]/i.test(s.name) ? 'an' : 'a'} ${esc(s.name.replace(/s$/, ''))}</a></p>`, back);
}
export const diceRow = order => `<span class="ts-order">${order.map((k, i) => `<span><small>${STATS[k]}</small><b>d${DICE[i]}</b></span>`).join('')}</span>`;
export function tropesView(id, site) {
  const back = '<a href="#/ts/tropes">Tropes</a>', t = id && get('tropes', id); if (id && !t) return gone(site, 'Trope', back);
  if (t) return page(site, t.name, `<div class="ts-panel">${diceRow(t.order)}${pageTag(t)}<h2>Questions</h2>${ques(t.questions)}</div><p><a class="btn primary" href="#/ts/crew/new?trope=${t.id}">Start with this Trope</a></p>`, back);
  page(site, 'Tropes', `<p class="lede">A Trope says which die goes with which stat. Its questions help you find out who you are.</p>${finder('a Trope')}<ul class="ts-cards wide">${TS.tropes.map(x => `<li data-find="${keys(x.name, x.questions)}"><a href="#/ts/tropes/${x.id}"><b>${esc(x.name)}</b>${diceRow(x.order)}</a></li>`).join('')}</ul>`); find(site.view);
}
export function improvementsView(id, site) {
  page(site, 'Improvements', `<p class="lede">What your character learns, bought with Improvement Points (IP).</p>${finder('an Improvement')}<div class="ts-list">${TS.improvements.map(x => `<article id="i-${x.id}" class="ts-panel" data-find="${keys(x.name, x.text)}"><h3>${esc(x.name)} <small>${priceText(x)}</small> ${pageTag(x)}</h3>${md(x.text)}</article>`).join('')}</div>`);
  find(site.view); if (id) mark(site.view.querySelector(`#i-${CSS.escape(id)}`));
}
const mark = e => { if (e) { e.classList.add('on'); e.scrollIntoView({ block: 'center' }); } };

// ------------------------------------------------------------------ ships
export const partHtml = p => `<article id="p-${p.id}" class="ts-panel" data-find="${keys(p.name, p.text)}"><h3>${esc(p.name)} <small>${[priceText(p), p.dice && p.dice.map(d => `d${d}`).join(', '), heatText(p)].filter(Boolean).join(' · ')}</small> ${pageTag(p)}</h3>${md(p.text)}${p.levels ? `<ol>${p.levels.map(l => `<li>${esc(l)}</li>`).join('')}</ol>` : ''}</article>`;
export function shipsView(id, site) {
  const card = (x, extra = '') => `<article class="ts-panel" data-find="${keys(x.name, x.text)}"><h3>${esc(x.name)}${x.nick ? ` <small>${esc(x.nick)}</small>` : ''} ${pageTag(x)}</h3>${x.text ? md(x.text) : ''}${x.perk ? `<p><b class="good">Good:</b> ${esc(x.perk)}</p><p><b class="bad">Bad:</b> ${esc(x.drawback)}</p>` : ''}${extra}${x.imps?.length ? `<p class="hint">Often has: ${x.imps.map(i => esc(nameOf('shipimps', i))).join(', ')}</p>` : ''}</article>`, sec = (n, list) => `<section data-group><h2>${n}</h2><div class="ts-list">${list}</div></section>`;
  page(site, 'Ships', `<p class="lede">What a ship can be, and what you can build into it. Your own ship is on your <a href="#/ts/games">campaign’s</a> page.</p>${finder('a ship or part')}
    ${Object.entries(PARTS).map(([k, n]) => [n, TS.shipimps.filter(p => p.group === k)]).filter(([, l]) => l.length).map(([n, l]) => sec(n, l.map(partHtml).join(''))).join('')}
    ${sec('Classes', TS.shipclasses.map(x => card(x)).join(''))}${sec('Sizes', TS.shipsizes.map(x => card(x)).join(''))}${sec('Types', TS.shiptypes.map(x => card(x)).join(''))}${sec('Styles', TS.shipstyles.map(x => card(x)).join(''))}${sec('Faster than light', TS.ftl.map(x => card(x)).join(''))}`);
  find(site.view); if (id) mark(site.view.querySelector(`#p-${CSS.escape(id)}`));
}

// ------------------------------------------------------------------ questions to roll for
const SETS = { ship: 'About your ship', crew: 'About your crew', species: 'About your species', jump: 'After a jump in time', extended: 'For a longer campaign', good: 'Good questions between two of you', bad: 'Harder questions between two of you' };
export const askSet = set => TS.questions.filter(q => q.set === set);
export function questionsView(site) {
  page(site, 'Questions', `<p class="lede">The questions the book has you answer together. The last two lists are for two characters who know each other: roll, or pick one.</p>${Object.entries(SETS).map(([k, n]) => { const l = askSet(k); return l.length ? `<section class="ts-panel"><h2>${n}</h2><ol>${l.map(q => `<li>${esc(q.text)}${q.each ? ' <small>everyone answers</small>' : ''}${q.twice ? ` <small>twice with ${q.twice.join(', ').replace(/, (\d+)$/, ' or $1')} players</small>` : ''}</li>`).join('')}</ol>${['good', 'bad'].includes(k) ? `<p class="ts-line"><button type="button" class="btn" data-pick="${k}">Roll one</button><span role="status"></span></p>` : ''}</section>` : ''; }).join('')}`, '<a href="#/ts/rules">Rules</a>');
  site.view.querySelector('.page').addEventListener('click', e => { const k = e.target.dataset?.pick; if (!k) return; const l = askSet(k), i = Math.floor(Math.random() * l.length); e.target.nextElementSibling.textContent = `${i + 1}: ${l[i].text}`; });
}
