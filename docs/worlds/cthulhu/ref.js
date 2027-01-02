// The pages to look things up on: the story by chapter, places, people and monsters, handouts, maps, spells, tomes, artifacts, rules, tables.
// In a campaign you keep (table.js), a place can be marked as visited, its clues as found and a handout as given, right on its page.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book } from '../../js/shared/saved.js';
import { painting, scrawl, fray, COC, CHARS, get, find, link, md, grid, brief, plain, pageTag, chapterName, chapterAt, img, picOf, href, nameOf, ticked, allTicked } from './data.js';
import { check, damage, isDice, roll, sanLoss, half, fifth, LEVELS } from './dice.js';
import { current, isKeeper, mark, clueId, say as logRoll } from './table.js';
/** A tick for the Keeper on a map or a piece of magic of a hidden story: the players may read it from then on. */
const tellTick = (x, list, key) => { const v = current(); return x.hidden && isKeeper(v) ? `<p class="coc-incase"><label><input type="checkbox" data-tell="${esc(key)}" ${ticked(v.d, list, key) ? 'checked' : ''}> Shown to the players in <a href="#/coc/c/${v.id}">${esc(v.d.name)}</a></label></p>` : ''; };
const wireTell = (root, list, name) => root.addEventListener('change', e => { const k = e.target.dataset.tell; if (k) mark(current().id, list, k, e.target.checked, `Shown: ${name}`); });
const KNOWN = '<p class="hint">This is what you know so far. Your Keeper shows you the rest when you find it.</p>';

const none = what => `<p class="hint">${what} will show here when a book that has them is in this World Book.</p>`;
export const page = (site, title, html, cls = '') => { site.setTitle(title); site.view.innerHTML = `<section class="page coc ${cls}">${html}</section>`; return site.view.firstElementChild; };
const crumb = (...a) => `<nav class="coc-crumb" aria-label="Where you are">${a.filter(x => x && x[0]).map(([t, h]) => [t, /\/story\/./.test(h || '') && !get('chapters', h.split('/').pop()) ? '' : h]).map(([t, h]) => (h ? `<a href="${h}">${esc(t)}</a>` : `<span>${esc(t)}</span>`)).join(' › ')}</nav>`;
const missing = (site, back, name) => page(site, 'Not found', `<h1>Not in this World Book</h1><p><a href="${back}">All ${name}</a></p>`);
const chips = (ids, kind) => (ids || []).filter(Boolean).map(id => link(id, kind)).join(', ');
const byChapter = list => { const m = new Map(); for (const x of [...list].sort((a, b) => chapterAt(a.chapter) - chapterAt(b.chapter))) { if (!m.has(x.chapter)) m.set(x.chapter, []); m.get(x.chapter).push(x); } return [...m]; };
const groups = (hit, group, order) => { if (!group) return byChapter(hit).map(([c, l]) => [chapterName(c) || 'Everywhere', l]); const m = new Map(); for (const x of hit) { const g = group(x); if (!m.has(g)) m.set(g, []); m.get(g).push(x); } const at = g => { const i = (order || []).indexOf(g); return i < 0 ? 99 : i; }; return [...m].sort((a, b) => at(a[0]) - at(b[0])); };
const words = o => JSON.stringify(o, (k, v) => (k === 'pic' ? undefined : v)).toLowerCase();

/** A list with a search box and a chapter filter. card(x) draws one entry; more: { key, label, opts: [[value, label]] } a second filter. */
function listPage(site, { title, intro = '', list, card, more = null, cls = '', group = null, order = null }) {
  const chapters = [...new Set(list.map(x => x.chapter).filter(Boolean))].sort((a, b) => chapterAt(a) - chapterAt(b)), text = new Map(list.map(x => [x, plain(words(x)).toLowerCase()]));
  const root = page(site, title, `<h1>${esc(title)}</h1>${intro}<form class="coc-find" role="search"><input type="search" placeholder="Search ${esc(title.toLowerCase())}" aria-label="Search ${esc(title.toLowerCase())}">
    ${chapters.length > 1 ? `<select aria-label="Chapter" data-f="ch"><option value="">Every chapter</option>${chapters.map(c => `<option value="${esc(c)}">${esc(chapterName(c))}</option>`).join('')}</select>` : ''}
    ${more ? `<select aria-label="${esc(more.label)}" data-f="more"><option value="">${esc(more.label)}</option>${more.opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select>` : ''}<span class="hint" role="status"></span></form><div data-out></div>`, cls);
  const f = root.querySelector('form'), q = f.querySelector('input'), sel = k => f.querySelector(`[data-f=${k}]`)?.value || '', out = root.querySelector('[data-out]');
  const draw = () => {
    const ws = q.value.toLowerCase().split(/\s+/).filter(Boolean), hit = list.filter(x => (!sel('ch') || x.chapter === sel('ch')) && (!sel('more') || String(x[more.key]) === sel('more')) && ws.every(w => text.get(x).includes(w)));
    if (ws.length) hit.sort((a, b) => ws.every(w => nameOf(b).toLowerCase().includes(w)) - ws.every(w => nameOf(a).toLowerCase().includes(w)));
    f.querySelector('.hint').textContent = `${hit.length} of ${list.length}`;
    out.innerHTML = ws.length || (chapters.length < 2 && !group) ? `<ul class="coc-cards">${hit.map(card).join('')}</ul>` : groups(hit, group, order).map(([c, l]) => `<h2 class="coc-group">${esc(c)} <small>${l.length}</small></h2><ul class="coc-cards">${l.map(card).join('')}</ul>`).join('') || '<p>Nothing found.</p>';
  };
  f.addEventListener('submit', e => e.preventDefault()); f.addEventListener('input', draw); draw(); return root;
}

// ------------------------------------------------------------------ the story
export function storyView(id, site) {
  if (!COC.chapters.length) return page(site, 'The story', `<h1>The story</h1>${none('Campaigns and scenarios')}`);
  const v = current(), seen = Object.fromEntries(allTicked(v?.d, 'seen').map(k => [k, 1]));
  if (!id) {
    return page(site, 'The story', COC.books.filter(b => COC.chapters.some(c => c.src === b.id)).map(b => `<h1>${esc(b.name)}</h1>${b.text ? `<p class="lede">${esc(b.text)}</p>` : ''}<ol class="coc-chapters">${COC.chapters.filter(c => c.src === b.id).map(c => {
      const n = COC.places.filter(p => p.chapter === c.id), done = n.filter(p => seen[p.id]).length;
      return `<li><a href="#/coc/story/${c.id}"><b>${esc(c.name)}</b><i>${esc([c.where, c.when].filter(Boolean).join(' · '))}</i><span>${esc(brief(c.text, 190))}</span>${v && n.length ? `<small>${done} of ${n.length} places and scenes visited in ${esc(v.d.name)}</small>` : ''}</a></li>`; }).join('')}</ol>${timeline(b.id)}`).join(''));
  }
  const c = get('chapters', id); if (!c) return missing(site, '#/coc/story', 'chapters');
  const places = COC.places.filter(p => p.chapter === id), parts = new Map(); for (const p of places) { const k = p.side ? `Sidetrack: ${p.side}` : p.part || 'Places and scenes'; if (!parts.has(k)) parts.set(k, []); parts.get(k).push(p); }
  const maps = COC.maps.filter(m => m.chapter === id), papers = COC.handouts.filter(h => h.chapter === id), rules = COC.rules.filter(r => r.chapter === id), tables = COC.tables.filter(t => t.chapter === id), folk = COC.people.filter(p => p.chapter === id && p.kind !== 'investigator');
  const i = COC.chapters.indexOf(c), nx = COC.chapters[i + 1], pv = COC.chapters[i - 1];
  return page(site, c.name, `${painting(c.id)}${scrawl(shaken())}${crumb(['The story', '#/coc/story'], [c.name])}<h1>${esc(c.name)} ${pageTag(c)}</h1><p class="lede">${esc([c.where, c.when].filter(Boolean).join(' · '))}</p>
    <div class="coc-two"><div><div class="coc-panel coc-text">${c.shown ? KNOWN : ''}${md(c.text)}${c.cult ? `<h3>The cult here</h3>${md(c.cult)}` : ''}${c.opening ? `<h3>How it opens</h3>${md(c.opening)}` : ''}${c.ending ? `<h3>How it ends</h3>${md(c.ending)}` : ''}</div>
      ${[...parts].map(([k, l]) => `<h2 class="coc-group">${esc(k)}</h2><ul class="coc-rows">${l.map(p => `<li${seen[p.id] ? ' class="seen"' : ''}><a href="${href('p', p.id)}"><b>${esc(p.name)}</b><span>${esc(brief(p.text, 120))}</span></a><small>${esc(p.kind || '')}</small></li>`).join('')}</ul>`).join('')}</div>
    <aside>${side('People and monsters', folk.map(p => [nameOf(p), href('n', p.id), p.tag || p.kind]))}${side('Handouts', papers.map(p => [p.title || p.name, href('h', p.id), p.name]))}${side('Maps', maps.map(p => [p.name, href('m', p.id), '']))}${side('Tables', tables.map(p => [p.name, href('x', p.id), p.dice || '']))}${side('Background and advice', rules.map(p => [p.title, href('r', p.id), '']))}</aside></div>
    <p class="coc-next">${pv ? `<a class="btn" href="#/coc/story/${pv.id}">← ${esc(pv.name)}</a>` : ''}${nx ? `<a class="btn" href="#/coc/story/${nx.id}">${esc(nx.name)} →</a>` : ''}</p>`, 'coc-night');
}
const side = (t, l) => (l.length ? `<details class="coc-panel" open><summary>${esc(t)} <small>${l.length}</small></summary><ul class="coc-list">${l.map(([n, h, s]) => `<li><a href="${h}">${esc(n)}</a>${s ? `<small>${esc(brief(s, 60))}</small>` : ''}</li>`).join('')}</ul></details>` : '');
const timeline = src => (COC.timeline.some(t => t.src === src) ? `<details class="coc-panel"><summary>What happened when</summary><ol class="coc-time">${COC.timeline.filter(t => t.src === src).map(t => `<li><b>${esc(t.when)}</b><div>${md(t.what)}</div></li>`).join('')}</ol></details>` : '');

/** How shaken your own investigator is, the worst off if you have several: the night pages show it. */
export const shaken = () => { const w = cloud.who()?.me.id, l = book.all('a').filter(x => x.d?.g === 'cthulhu' && x.d.t === 'pc' && x.d.owner === w && x.d.ch && !x.d.ch.state?.dead).map(x => fray(x.d.ch.san)); const m = l.length ? Math.max(...l) : 0; document.documentElement.style.setProperty('--fray', m.toFixed(2)); return m; };
export function placeView(id, site) {
  const p = get('places', id); if (!p) return missing(site, '#/coc/story', 'chapters');
  const v = current(), keep = isKeeper(v), seen = ticked(v?.d, 'seen', id), from = new Set([...(p.from || []), ...COC.places.filter(x => (x.clues || []).some(c => (c.to || []).includes(id))).map(x => x.id)]); from.delete(id);
  const items = [...(p.items || [])];
  const root = page(site, p.name, `${painting(p.chapter)}${scrawl(shaken())}${crumb(['The story', '#/coc/story'], [chapterName(p.chapter), `#/coc/story/${p.chapter}`], p.side ? [p.side] : null, [p.name])}<h1>${esc(p.name)} ${pageTag(p)}</h1>
    ${v ? `<p class="coc-incase">${keep ? `<label><input type="checkbox" data-mark="seen" ${seen ? 'checked' : ''}> Visited in <a href="#/coc/c/${v.id}">${esc(v.d.name)}</a></label>` : `${seen ? 'Visited' : 'Not visited yet'} in <a href="#/coc/c/${v.id}">${esc(v.d.name)}</a>`}</p>` : ''}
    <div class="coc-two"><div><div class="coc-panel coc-text">${p.shown ? KNOWN : ''}${md(p.text).replace(/<p>(?=<(b|strong)>(Keeper|For the Keeper))/g, '<p class="coc-keep">')}</div>${p.sanity ? `<p class="coc-san"><b>Sanity</b> ${md(p.sanity).replace(/^<p>|<\/p>$/g, '')} ${sanDice(p.sanity)}</p>` : ''}
      ${p.clues?.length ? `<div class="coc-panel"><h2>Clues</h2><ul class="coc-clues">${p.clues.map((c, i) => { if (!c.text) return ''; const k = clueId(id, i), on = ticked(v?.d, 'clues', k); return `<li${on ? ' class="on"' : ''}>${keep ? `<input type="checkbox" data-clue="${esc(k)}" aria-label="Found" ${on ? 'checked' : ''}>` : ''}<div>${md(c.text)}<p class="coc-sub">${[c.roll ? `<b>${esc(c.roll)}</b>` : '', c.handout ? `Handout: ${link(c.handout, 'h')}` : '', c.to?.length ? `Leads to ${chips(c.to, 'p')}` : ''].filter(Boolean).join(' · ')}</p></div></li>`; }).join('')}</ul></div>` : ''}
      ${p.pulp ? `<details class="coc-panel coc-pulp"${v?.d.pulp ? ' open' : ''}><summary>In a pulp game</summary><div class="coc-text">${md(p.pulp)}</div></details>` : ''}</div>
    <aside>${p.people?.length ? `<div class="coc-panel"><h2>Who’s here</h2>${p.people.map(x => { const f = find(x, 'n'); return f ? `<a class="coc-face" href="${href(f.kind, f.x.id)}">${img(f.x.id)}<span><b>${esc(nameOf(f.x))}</b><i>${esc(f.x.tag || '')}</i></span></a>` : `<p>${esc(x)}</p>`; }).join('')}</div>` : ''}
      ${from.size ? `<div class="coc-panel"><h2>What leads here</h2><p>${chips([...from], 'p')}</p></div>` : ''}${items.length ? `<div class="coc-panel"><h2>To be found</h2><p>${chips(items, 'a')}</p></div>` : ''}</aside></div>`, 'coc-night');
  root.addEventListener('change', e => { const t = e.target; if (t.dataset.mark) mark(v.id, 'seen', id, t.checked, `Visited: ${p.name}`); if (t.dataset.clue) { mark(v.id, 'clues', t.dataset.clue, t.checked, ''); t.closest('li').classList.toggle('on', t.checked); const h = p.clues[Number(t.dataset.clue.split(':')[1])]?.handout; if (h && t.checked) mark(v.id, 'papers', h, true, `Handout: ${nameOf(get('handouts', h))}`); } });
  wireDice(root, p.name); return root;
}

// ------------------------------------------------------------------ people and monsters
const KIND = { monster: 'Monsters', god: 'Gods', folklore: 'Folklore', beast: 'Beasts', animal: 'Beasts', cultist: 'Cultists', foe: 'Adversaries', ally: 'Allies', neutral: 'Others', investigator: 'Ready-made investigators' };
const ONE = { monster: 'monster', god: 'god', folklore: 'folklore', beast: 'beast', animal: 'beast', cultist: 'cultist', foe: 'adversary', ally: 'ally', investigator: 'investigator' };
export function peopleView(id, site) {
  if (!id) return listPage(site, { title: 'People and monsters', list: [...COC.people].filter(p => p.kind !== 'investigator').sort((a, b) => a.name.localeCompare(b.name)).map(p => ({ ...p, group: KIND[p.kind] || 'Others' })), more: { key: 'group', label: 'Everyone', opts: [...new Set(Object.values(KIND))].filter(k => COC.people.some(p => p.kind !== 'investigator' && KIND[p.kind] === k)).map(k => [k, k]) },
    group: p => (p.chapter ? chapterName(p.chapter) : KIND[p.kind] || 'Others'), order: [...new Set(Object.values(KIND)), ...COC.chapters.map(c => c.name)],
    card: p => `<li><a class="coc-person k-${esc(p.kind || '')}" href="${href('n', p.id)}">${img(p.id) || '<i class="noface" aria-hidden="true"></i>'}<span><b>${esc(p.name)}</b><i>${esc(p.tag || KIND[p.kind] || '')}</i>${p.stats ? `<small>HP ${esc(String(p.stats.hp ?? '–'))}${p.stats.build !== undefined ? ` · Build ${esc(String(p.stats.build))}` : ''}</small>` : p.members ? '<small>a group</small>' : ''}</span></a></li>` });
  const p = get('people', id); if (!p) return missing(site, '#/coc/people', 'people and monsters');
  const at = [...new Set([...(p.where || []), ...COC.places.filter(x => (x.people || []).includes(id)).map(x => x.id)])].filter(x => get('places', x));
  const root = page(site, p.name, `${crumb(['People and monsters', '#/coc/people'], [chapterName(p.chapter), `#/coc/story/${p.chapter}`], [p.name])}<h1>${esc(p.name)} ${pageTag(p)}</h1><p class="lede">${esc([p.tag, p.age ? `${p.age}${/^\d+$/.test(p.age) ? ' years old' : ''}` : '', ONE[p.kind], p.class].filter(Boolean).join(' · '))}</p>
    <div class="coc-two"><div>${p.shown ? KNOWN : statBlock(p)}</div><div class="coc-panel coc-text">${img(p.id, `Portrait of ${p.name}`, 'coc-portrait')}${p.alt?.length ? `<p class="hint">Also called ${esc(p.alt.join(', '))}</p>` : ''}${md(p.text)}${p.habitat ? `<h3>Where they’re met</h3>${md(p.habitat)}` : ''}${p.cult ? `<h3>Cult</h3>${md(p.cult)}` : ''}${forms(p)}${p.play ? `<h3>Playing them</h3>${md(p.play)}` : ''}${at.length ? `<h3>Where</h3><p>${chips(at, 'p')}</p>` : ''}${p.kind === 'investigator' ? investigatorText(p) : ''}</div></div>`);
  if (p.kind === 'investigator') root.querySelector('h1').insertAdjacentHTML('afterend', `<p><a class="btn primary" href="#/coc/investigators/new?from=${esc(p.id)}">Play as ${esc(p.name)}</a></p>`);
  wireDice(root, p.name); return root;
}
const forms = p => { const l = p.of ? [get('people', p.of)] : COC.people.filter(x => x.of === p.id); return l.filter(Boolean).length ? `<h3>${p.of ? 'A form of' : 'Other forms'}</h3><p>${l.filter(Boolean).map(x => link(x.id, 'n')).join(', ')}</p>` : ''; };
const investigatorText = p => [['Occupation', p.job], ['Nationality', p.nation], ['Looks', p.look], ['Traits', p.traits], ['Beliefs', p.beliefs], ['Treasured possessions', p.treasure], ['Backstory', p.back]].filter(x => x[1]).map(([t, x]) => `<h3>${t}</h3>${md(x)}`).join('');
const num = v => (typeof v === 'number' ? v : parseInt(String(v ?? '').replace(/[^\d-].*$/, ''), 10) || 0);
const pct = (name, v) => `<button type="button" class="coc-roll" data-check="${num(v)}" data-name="${esc(name)}" title="${num(v)} / ${half(num(v))} / ${fifth(num(v))}">${esc(name)} <b>${esc(String(v))}%</b></button>`;
const attack = a => `<li>${typeof a.pct === 'number' ? pct(a.name, a.pct) : `<b>${esc(a.name)}</b>${a.pct ? ` ${esc(String(a.pct))}` : ''}`}${a.dmg ? ` <button type="button" class="coc-roll dmg" data-dmg="${esc(plain(a.dmg))}" data-name="${esc(a.name)}">damage <b>${esc(plain(a.dmg))}</b></button>` : ''}${a.note ? `<span class="coc-sub">${md(a.note).replace(/<\/?p>/g, ' ')}</span>` : ''}</li>`;
/** A stat block with every number on it a button that rolls. */
export function statBlock(p) {
  const s = p.stats || {}, facts = [['HP', s.hp], ['Damage bonus', s.db], ['Build', s.build], ['Move', s.move], ['MP', s.mp], ['Sanity', s.san], ['Luck', s.luck], ['Attacks a round', p.attacks]].filter(([, v]) => v !== undefined && v !== null && v !== '');
  const inner = `${Object.keys(CHARS).some(k => s[k] !== undefined) ? `<div class="coc-chars">${Object.entries(CHARS).filter(([k]) => s[k] !== undefined).map(([k, n]) => (num(s[k]) ? `<button type="button" class="coc-roll" data-check="${num(s[k])}" data-name="${n}"><small>${n}</small><b>${esc(String(s[k]))}</b><i>${half(num(s[k]))} / ${fifth(num(s[k]))}</i></button>` : `<span><small>${n}</small><b>${esc(String(s[k]))}</b></span>`)).join('')}</div>` : ''}
    ${p.rolls ? `<p class="coc-sub">To roll one: ${Object.entries(p.rolls).map(([k, v]) => `${CHARS[k] || k.toUpperCase()} ${esc(String(v))}`).join(', ')}</p>` : ''}
    ${facts.length ? `<p class="coc-facts">${facts.map(([n, v]) => `<span><b>${n}</b> ${esc(String(v))}</span>`).join('')}</p>` : ''}
    ${p.members?.length ? members(p.members) : ''}
    ${p.combat?.length || p.dodge ? `<h3>Combat</h3><ul class="coc-att">${(p.combat || []).map(attack).join('')}${p.dodge ? `<li>${pct('Dodge', p.dodge)}</li>` : ''}</ul>` : ''}
    ${p.powers?.length ? `<h3>Powers</h3>${p.powers.map(x => `<div class="coc-text"><b>${esc(x.name)}.</b> ${md(x.text).replace(/^<p>/, '').replace(/<\/p>$/, '')}</div>`).join('')}` : ''}
    ${p.skills?.length ? `<h3>Skills</h3><p class="coc-skills">${p.skills.map(([n, v]) => (typeof v === 'number' ? pct(n, v) : `<span>${esc(n)} ${esc(String(v ?? ''))}</span>`)).join(' ')}</p>` : ''}
    ${p.languages?.length ? `<p class="coc-skills">${p.languages.map(([n, v]) => (typeof v === 'number' ? pct(n, v) : `<span>${esc(n)} ${esc(String(v ?? ''))}</span>`)).join(' ')}</p>` : ''}
    ${[['Armour', p.armor], ['Spells', (p.spells || []).map(x => { const f = COC.spells.find(y => [y.name, ...(y.alt || [])].some(n => n.toLowerCase() === String(x).toLowerCase().replace(/\s*\(.*$/, ''))); return f ? `[[s:${f.id}|${x}]]` : x; }).join(', ')], ['Sanity loss for seeing it', p.sanity], ['Note', p.note]].filter(x => x[1]).map(([t, x]) => `<div class="coc-text"><b>${t}:</b> ${md(x).replace(/^<p>/, '').replace(/<\/p>$/, '')}${t.startsWith('Sanity') ? ` ${sanDice(x)}` : ''}</div>`).join('')}`;
  const u = p.pulp, pulp = u && Object.keys(u).length ? `<details class="coc-pulp"${current()?.d.pulp ? ' open' : ''}><summary>In a pulp game</summary>${u.hp ? `<p class="coc-facts"><span><b>HP</b> ${esc(String(u.hp))}</span></p>` : ''}${u.combat?.length || u.dodge ? `<ul class="coc-att">${(u.combat || []).map(attack).join('')}${u.dodge ? `<li>${pct('Dodge', u.dodge)}</li>` : ''}</ul>` : ''}${[['Archetype', u.archetype], ['Core characteristic', u.core], ['Skills', u.adjust]].filter(x => x[1]).map(([t, x]) => `<p><b>${t}:</b> ${esc(x)}</p>`).join('')}${(u.talents || []).map(x => `<div class="coc-text"><b>${esc(x.name || '')}.</b> ${md(x.text || (typeof x === 'string' ? x : '')).replace(/^<p>/, '').replace(/<\/p>$/, '')}</div>`).join('')}${u.note ? md(u.note) : ''}</details>` : '';
  return `<div class="coc-panel coc-block">${inner.trim() || '<p class="hint">The book gives no numbers for them.</p>'}${pulp}<output class="coc-out" aria-live="polite"></output></div>`;
}
const members = l => { const keys = [...new Set(l.flatMap(m => Object.keys(m)))]; return grid(keys.map(k => (k === 'name' ? '' : CHARS[k] || k.toUpperCase())), l.map(m => keys.map(k => String(m[k] ?? '–')))); };
const LOSS = /(\d+d\d+|\d+)\s*\/\s*(\d+d\d+(?:[+]\d+)?|\d+)/i;
const sanDice = t => { const m = plain(t).match(LOSS); return m ? `<button type="button" class="coc-roll dmg" data-loss="${m[1]}/${m[2]}">roll the loss <b>${m[1]}/${m[2]}</b></button>` : ''; };
const PLAIN_DICE = { 1: 'Regular', 2: 'Hard', 5: 'Extreme' };
/** Buttons that roll: data-check (a percentage), data-dmg (damage), data-loss (Sanity loss, both ways). The last check decides whether damage is an Extreme success. */
export function wireDice(root, who = '') {
  let last = null; const out = root.querySelector('.coc-out') || root.appendChild(Object.assign(document.createElement('output'), { className: 'coc-out' }));
  root.addEventListener('click', e => {
    const b = e.target.closest('.coc-roll'); if (!b || !root.contains(b)) return; const d = b.dataset; let t = '';
    if (d.check) { const r = check(Number(d.check), { dice: e.shiftKey ? 1 : e.altKey ? -1 : 0 }); last = { name: d.name, extreme: r.level >= 4 }; t = `${d.name}: ${r.text}${r.dice ? ` (${r.dice > 0 ? 'bonus' : 'penalty'} die: ${r.all.join(', ')})` : ''}`; out.dataset.level = r.ok ? r.level : r.level === 0 ? 0 : 1; }
    else if (d.dmg && isDice(d.dmg)) { const ex = last?.extreme && last.name === d.name, r = damage(d.dmg, { extreme: ex }); t = `${d.name} damage: ${r.total} (${r.text})`; delete out.dataset.level; }
    else if (d.dmg) t = `${d.name}: ${d.dmg}`;
    else if (d.loss) { const a = sanLoss(d.loss, { ok: true, level: 2 }), z = sanLoss(d.loss, { ok: false, level: 1 }); t = `Sanity loss ${d.loss}: ${a} when the Sanity roll succeeds, ${z} when it fails`; delete out.dataset.level; }
    out.textContent = t; if (t) logRoll(who ? `${who}: ${t}` : t);
  });
}

// ------------------------------------------------------------------ handouts and maps
export function papersView(id, site) {
  if (!id) return listPage(site, { title: 'Handouts', intro: '<p class="lede">What the investigators find: letters, newspaper pieces, photographs. A Keeper can give one to the players from its page, and it shows in their campaign.</p>', list: COC.handouts, cls: 'coc-wide',
    card: h => `<li><a class="coc-paper" href="${href('h', h.id)}">${img(`h-${h.id}`) || ''}<span><b>${esc(h.title || h.name)}</b><i>${esc(h.name)}</i>${ticked(current()?.d, 'papers', h.id) ? '<small>given to the players</small>' : ''}</span></a></li>` });
  const h = get('handouts', id); if (!h) return missing(site, '#/coc/papers', 'handouts');
  const v = current(), pics = picsOf(`h-${id}`);
  const root = page(site, h.title || h.name, `${crumb(['Handouts', '#/coc/papers'], [chapterName(h.chapter), `#/coc/story/${h.chapter}`], [h.name])}<h1>${esc(h.title || h.name)} ${pageTag(h)}</h1><p class="lede">${esc(h.name)}</p>
    ${isKeeper(v) ? `<p class="coc-incase"><label><input type="checkbox" data-give ${ticked(v.d, 'papers', id) ? 'checked' : ''}> Given to the players in <a href="#/coc/c/${v.id}">${esc(v.d.name)}</a></label></p>` : ''}
    <div class="coc-two"><div class="coc-pics">${pics.map(a => `<img src="${a.pic}" width="${a.w}" height="${a.h}" alt="${esc(h.name)}">`).join('') || '<p class="hint">No picture of this one.</p>'}</div>
    <div class="coc-panel coc-text"><h2>What it says</h2>${md(h.text)}${h.where?.length ? `<h3>Found at</h3><p>${chips(h.where, 'p')}</p>` : ''}${h.to?.length ? `<h3>Leads to</h3><p>${chips(h.to, 'p')}</p>` : ''}</div></div>`);
  root.addEventListener('change', e => { if ('give' in e.target.dataset) mark(v.id, 'papers', id, e.target.checked, `Handout: ${h.title || h.name}`); }); return root;
}
export const picsOf = id => COC.art.filter(a => a.id === id || a.id.startsWith(`${id}--`));
export function mapsView(id, site) {
  if (!id) return listPage(site, { title: 'Maps', list: COC.maps, cls: 'coc-wide', card: m => `<li><a class="coc-paper" href="${href('m', m.id)}">${img(`m-${m.id}`)}<span><b>${esc(m.name)}</b><i>${esc(brief(m.text, 70))}</i></span></a></li>` });
  const m = get('maps', id); if (!m) return missing(site, '#/coc/maps', 'maps');
  const root = page(site, m.name, `${crumb(['Maps', '#/coc/maps'], [chapterName(m.chapter), `#/coc/story/${m.chapter}`], [m.name])}<h1>${esc(m.name)} ${pageTag(m)}</h1>${tellTick(m, 'maps', id)}<div class="coc-pics coc-map">${picsOf(`m-${id}`).map(a => `<a href="${a.pic}" target="_blank" title="Open it large"><img src="${a.pic}" width="${a.w}" height="${a.h}" alt="Map: ${esc(m.name)}"></a>`).join('')}</div>${m.text ? `<div class="coc-panel coc-text">${md(m.text)}</div>` : ''}`, 'coc-wide'); wireTell(root, 'maps', m.name); return root;
}

// ------------------------------------------------------------------ spells, tomes, artifacts
export function loreView(kind, id, site) {
  const L = { spells: ['Spells', 's'], tomes: ['Tomes', 't'], artifacts: ['Artifacts', 'a'] };
  if (!id) return listPage(site, { title: 'Spells, tomes and artifacts', list: Object.keys(L).flatMap(k => COC[k].map(x => ({ ...x, list: k, chapter: undefined }))).sort((a, b) => nameOf(a).localeCompare(nameOf(b))), more: { key: 'list', label: 'All of them', opts: Object.entries(L).map(([k, [n]]) => [k, n]) },
    card: x => `<li><a href="${href(L[x.list][1], x.id)}"><b>${esc(x.name)}</b><i>${esc(x.list === 'spells' ? [x.cost, x.time].filter(Boolean).map(c => brief(c, 90)).join(' · ') : x.list === 'tomes' ? x.about || '' : 'Artifact')}</i><span>${esc(brief(x.text, 110))}</span></a></li>` });
  const x = get(kind, id); if (!x) return missing(site, '#/coc/lore', 'spells, tomes and artifacts');
  const facts = kind === 'spells' ? [['Cost', x.cost], ['Casting time', x.time], ['Also called', (x.alt || []).join(', ')]] : kind === 'tomes' ? [['About', x.about], ['Sanity loss', x.sanity], ['Cthulhu Mythos', x.mythos], ['Mythos Rating', x.rating], ['Study', x.study], ['Spells', (x.spells || []).join(', ')]] : [];
  const users = kind === 'spells' ? COC.people.filter(p => (p.spells || []).some(s => [x.name, ...(x.alt || [])].some(n => n.toLowerCase() === String(s).toLowerCase().replace(/\s*\(.*$/, '')))) : [], at = [...new Set([...(x.link || []), ...COC.places.filter(p => (p.items || []).includes(id)).map(p => p.id)])].filter(i => find(i, 'p'));
  const root = page(site, x.name, `${crumb(['Spells, tomes and artifacts', '#/coc/lore'], [L[kind][0]], [x.name])}<h1>${esc(x.name)} ${pageTag(x)}</h1>${tellTick(x, 'lore', `${L[kind][1]}~${id}`)}<div class="coc-panel coc-text">${facts.filter(f => f[1] !== undefined && f[1] !== '').map(([n, v]) => `<p class="coc-fact"><b>${n}</b> ${md(String(v)).replace(/^<p>|<\/p>$/g, '')}</p>`).join('')}${md(x.text)}${x.relevance ? `<h3>What it has to do with the story</h3>${md(x.relevance)}` : ''}${x.deeper ? `<h3>Deeper magic</h3>${md(x.deeper)}` : ''}${at.length ? `<h3>Found at</h3><p>${chips(at, 'p')}</p>` : ''}${users.length ? `<h3>Known by</h3><p>${chips(users.map(p => p.id), 'n')}</p>` : ''}</div>`); wireTell(root, 'lore', x.name); wireDice(root, x.name); return root;
}

// ------------------------------------------------------------------ rules and tables
export function rulesView(id, site) {
  if (id === 'house') return page(site, 'Unclear in the book', `${crumb(['Rules', '#/coc/rules'], ['Unclear in the book'])}<h1>Unclear in the book</h1><p class="lede">Where a book leaves something out or contradicts itself: what it says, and what this World Book uses.</p>${COC.house.map(h => `<div class="coc-panel coc-text"><h2>${esc(h.topic)} ${pageTag(h)}</h2>${h.book ? `<p><b>The book:</b> ${esc(plain(h.book))}</p>` : ''}${h.rule ? `<p><b>Used here:</b> ${esc(plain(h.rule))}</p>` : ''}${h.why ? `<p class="hint">${esc(plain(h.why))}</p>` : ''}</div>`).join('') || '<p>Nothing so far.</p>'}`);
  const kit = { skills: ['Skills', COC.skills], occupations: ['Occupations', COC.occupations], weapons: ['Weapons', COC.weapons], gear: ['Equipment and prices', COC.gear] };
  if (kit[id]) {
    const [title, l] = kit[id], cols = { skills: ['Skill', 'Starts at', 'What it’s for'], occupations: ['Occupation', 'Skill points', 'Credit Rating', 'Skills'], weapons: ['Weapon', 'Kind', 'Skill', 'Damage', 'Range', 'Attacks', 'Shots', 'Malfunction', 'Cost', 'Era'], gear: ['Item', 'Kind', 'Price', 'Era', 'Notes'] }[id];
    const row = { skills: x => [x.name, /^\d+$/.test(String(x.base)) ? `${x.base}%` : x.base, x.text], occupations: x => [x.name + (x.love ? ' ◆' : ''), x.points, (x.credit || []).join('–'), (x.skills || []).join(', ')], weapons: x => [x.name, x.group, x.skill, x.dmg, x.range, x.attacks, x.ammo, x.malf, x.cost, x.era], gear: x => [x.name, x.group, x.price, x.era, x.text] }[id];
    const eras = [...new Set(l.map(x => x.era).filter(Boolean))], kinds = ['weapons', 'gear'].includes(id) ? [...new Set(l.map(x => x.group).filter(Boolean))].sort() : [], pick = (k, label, o) => (o.length > 1 ? `<select data-k="${k}" aria-label="${label}"><option value="">${label}</option>${o.map(x => `<option>${esc(x)}</option>`).join('')}</select>` : '');
    const root = page(site, title, `${crumb(['Rules', '#/coc/rules'], [title])}<h1>${title}</h1>${l.length ? `${id === 'occupations' ? '<p class="hint">◆ from Lovecraft’s stories</p>' : ''}<form class="coc-find" role="search"><input type="search" placeholder="Search ${esc(title.toLowerCase())}" aria-label="Search ${esc(title.toLowerCase())}">${pick('group', 'Every kind', kinds)}${pick('era', 'Any era', eras)}<span class="hint" role="status"></span></form><div class="coc-panel" data-out></div>` : none(title)}`, 'coc-wide'); if (!l.length) return root;
    const f = root.querySelector('form'), all = [...l].sort((a, b) => a.name.localeCompare(b.name)), cell = c => md(String(c)).replace(/^<p>|<\/p>$/g, '');
    const draw = () => { const ws = f.querySelector('input').value.toLowerCase().split(/\s+/).filter(Boolean), sel = [...f.querySelectorAll('select')].filter(s => s.value), hit = all.filter(x => sel.every(s => x[s.dataset.k] === s.value) && ws.every(w => words(x).includes(w))); f.querySelector('.hint').textContent = `${hit.length} of ${all.length}`; root.querySelector('[data-out]').innerHTML = grid(cols, hit.map(x => row(x).map(c => String(c ?? '–'))), cell); };
    f.addEventListener('submit', e => e.preventDefault()); f.addEventListener('input', draw); draw(); return root;
  }
  const groups = new Map(); for (const r of COC.rules) { const g = r.group || 'Rules'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); }
  const r = id && get('rules', id); if (id && !r) return missing(site, '#/coc/rules', 'rules');
  if (r) return page(site, r.title, `${crumb(['Rules', '#/coc/rules'], [r.group || 'Rules'], [r.title])}<h1>${esc(r.title)} ${pageTag(r)}</h1><div class="coc-panel coc-text">${md(r.text)}</div><p>${(groups.get(r.group || 'Rules') || []).filter(x => x !== r).filter(x => x.src === r.src).slice(0, 24).map(x => `<a href="${href('r', x.id)}">${esc(x.title)}</a>`).join(' · ')}</p>`);
  const root = listPage(site, { title: 'Rules', cls: 'coc-wide', list: COC.rules.map(x => ({ ...x, chapter: undefined, group: x.group || 'Rules', book: x.src })), more: { key: 'book', label: 'Every book', opts: COC.books.filter(b => COC.rules.some(x => x.src === b.id)).map(b => [b.id, b.name]) }, group: x => x.group, order: ORDER,
    intro: `<ul class="coc-cards">${Object.entries(kit).filter(([, [, l]]) => l.length).map(([k, [t, l]]) => `<li><a href="#/coc/rules/${k}"><b>${t}</b><span>${l.length} in one table</span></a></li>`).join('')}${COC.house.length ? `<li><a href="#/coc/rules/house"><b>Unclear in the book</b><span>${COC.house.length} notes</span></a></li>` : ''}</ul>`,
    card: x => `<li><a href="${href('r', x.id)}"><b>${esc(x.title)}</b><span>${esc(brief(x.text, 90))}</span></a></li>` });
  return root;
}
const ORDER = ['Playing', 'Making an investigator', 'Combat', 'Sanity', 'Chases', 'Magic', 'Tomes', 'Optional rules', 'For the Keeper', 'Monsters and gods', 'Life as an investigator', 'The 1920s', 'Reference', 'Setting', 'Running the campaign', 'Special rules', 'Travel', 'Pulp Cthulhu'];
/** The row a total lands on: "3", "1-2", "96-00", "11+". */
export const rowAt = (t, n) => (t.rows || []).findIndex(r => { const s = String(r[0] ?? '').replace(/[–—]/g, '-').replace(/\s/g, ''), v = x => (/^0+$/.test(x) ? 100 : Number(x)); if (/^\d+\+$/.test(s)) return n >= parseInt(s, 10); const m = s.match(/^(\d+)(?:-(\d+))?$/); return !!m && n >= v(m[1]) && n <= v(m[2] ?? m[1]); });
export function tablesView(id, site) {
  if (!id) return listPage(site, { title: 'Tables', list: COC.tables, card: t => `<li><a href="${href('x', t.id)}"><b>${esc(t.name)}</b><i>${esc(t.dice || '')}</i><span>${esc(brief(t.note || '', 90))}</span></a></li>` });
  const t = get('tables', id); if (!t) return missing(site, '#/coc/tables', 'tables');
  const cell = c => md(String(c)).replace(/^<p>|<\/p>$/g, ''), can = isDice(t.dice || '');
  const root = page(site, t.name, `${crumb(['Tables', '#/coc/tables'], [chapterName(t.chapter), `#/coc/story/${t.chapter}`], [t.name])}<h1>${esc(t.name)} ${pageTag(t)}</h1>${t.note ? `<div class="coc-text">${md(t.note)}</div>` : ''}${can ? `<p><button type="button" class="btn primary" data-go>Roll ${esc(t.dice)}</button> <output class="coc-out inline" aria-live="polite"></output></p>` : ''}<div class="coc-panel" data-t>${grid(t.cols, t.rows, cell)}</div>`, 'coc-wide');
  root.querySelector('[data-go]')?.addEventListener('click', () => { const r = roll(t.dice), i = rowAt(t, r.total); root.querySelector('[data-t]').innerHTML = grid(t.cols, t.rows, cell, i); const s = `${r.total}${i >= 0 ? `: ${brief(t.rows[i].slice(1).join(' · '), 160)}` : ''}`; root.querySelector('output').textContent = s; logRoll(`${t.name}: ${s}`); }); return root;
}
export { PLAIN_DICE, LEVELS, picOf };
