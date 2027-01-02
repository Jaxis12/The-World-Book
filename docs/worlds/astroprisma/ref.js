// The reference pages: rules, roll tables, gear, enemies, ships, factions, origins and crew roles, and the house rules.
import { esc } from '../../js/shared/text.js';
import { AP, get, md, long, cost, brief, pageTag, pageOf, GEAR, STATS, bookName } from './data.js';
import { rollChain, chainHtml, rowHtml, rowCard } from './chain.js';
import * as dice from './dice.js';
import { cloud } from '../../js/shared/cloud.js';
import { book } from '../../js/shared/saved.js';
import { rowOffers, effectText, isEmpty } from './effects.js';
import { currentVoyage, sendAct } from './table.js';
import { named } from './holo.js';
import { facesRow, byFaces, facesIn } from './faces.js';
const { onTable, challenge, fits } = dice;

/** Book text tidied before it's shown: lines the pack wrapped mid-sentence joined again (so **bold** that spans them works), a
 *  run of "1. …; 2. …" put on lines of its own, internal ids ("(`nets` id `net-6`)") taken out and `code` marks dropped. */
export function clean(t) {
  const block = l => /^\s*([-*]\s|\d+[.)]\s|\||#{2,4}\s)/.test(l);
  const out = [];
  for (const raw of String(t || '').replace(/\s*\(`nets` id `[a-z0-9-]+`\)/g, '').replace(/`([^`\n]+)`/g, '$1').split('\n')) {
    const l = raw.trimEnd(), prev = out[out.length - 1];
    if (l.trim() && prev !== undefined && prev.trim() && !block(l) && !/^\s*(\||#{2,4}\s)/.test(prev)) { out[out.length - 1] = `${prev} ${l.trim()}`; continue; }
    out.push(l);
  }
  return out.flatMap(l => (/^\s*1[.)]\s.*;\s*2[.)]\s/.test(l) ? l.trim().split(/;\s*(?=\d+[.)]\s)/) : [l])).join('\n');
}
/** A drawing in a rule (a ``` block): kept line by line, never joined. Rows of short symbols ("S W . K") under "Layer" headings are drawn
 *  as a grid (the Server Map); anything else stays as it was typed. */
export function drawingHtml(block) {
  const lines = String(block || '').split('\n').map(l => l.replace(/\s+$/, '')).filter(l => l.trim()), parts = []; let cur = null;
  for (const l of lines) { const h = /^\s*(Layer\s+\d+.*)$/i.exec(l); if (h) { cur = { name: h[1].trim().replace(/\s{2,}/g, ': '), rows: [] }; parts.push(cur); continue; }
    const cells = l.trim().split(/\s+/); if (cur && cells.every(c => c.length <= 2)) cur.rows.push(cells); else { cur = null; parts.push({ text: l }); } }
  if (!parts.some(p => p.rows?.length)) return `<pre class="ap-drawing">${esc(lines.join('\n'))}</pre>`;
  return parts.map(p => (p.rows ? `<figure class="ap-grid"><figcaption>${esc(p.name)}</figcaption><table class="ap-gridmap" role="grid"><tbody>${p.rows.map(r => `<tr>${r.map(c => `<td class="g-${esc(c === '.' ? 'dot' : c === '?' ? 'q' : c === '-' ? 'none' : c)}">${esc(c === '-' ? '' : c)}</td>`).join('')}</tr>`).join('')}</tbody></table></figure>` : `<p class="hint">${esc(p.text)}</p>`)).join('');
}
/** Book text as HTML: md for the words, a drawing for each ``` block (never joined into one line). */
const tx = t => String(t || '').split(/```[a-z]*\n?/).map((part, i) => (i % 2 ? drawingHtml(part) : md(clean(part)))).join('');
/** A Cybersphere network (a pack's `nets` entry) drawn as its rows of tiles and the links between them. */
export function netHtml(id) {
  const n = get('nets', id); if (!n?.nodes?.length) return '';
  const ROWS = ['top', 'middle', 'bottom'], W = 300, H = 210, rowOf = x => Math.max(0, ROWS.indexOf(x.row)), per = r => n.nodes.filter(x => rowOf(x) === r).length || 1;
  const at = x => { const r = rowOf(x), k = per(r); return [W / (k + 1) * (Number(x.col) || 1), 35 + r * 70]; }, pos = Object.fromEntries(n.nodes.map(x => [x.id, at(x)]));
  const KIND = { port: ['Access Port', '#4fd8ff'], node: ['Matrix Node', '#ff4f9a'], normal: ['Tile', '#5b4a9c'] };
  return `<figure class="ap-net"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(n.name || 'Network map')}">${(n.links || []).map(([a, b]) => (pos[a] && pos[b] ? `<line x1="${pos[a][0]}" y1="${pos[a][1]}" x2="${pos[b][0]}" y2="${pos[b][1]}"/>` : '')).join('')}
    ${n.nodes.map(x => { const [cx, cy] = pos[x.id], [, col] = KIND[x.kind] || KIND.normal; return `<rect x="${cx - 13}" y="${cy - 13}" width="26" height="26" transform="rotate(45 ${cx} ${cy})" fill="${col}"><title>${esc((KIND[x.kind] || KIND.normal)[0])}</title></rect>`; }).join('')}</svg>
    <figcaption>${esc(n.name || '')}: ${Object.entries(KIND).filter(([k]) => n.nodes.some(x => (x.kind || 'normal') === k)).map(([k, [w, col]]) => `<span><i style="background:${col}"></i>${w}</span>`).join(' ')}</figcaption></figure>`;
}
const netOf = row => /`nets` id `([a-z0-9-]+)`/.exec(String(row?.text || ''))?.[1] || '';
/** A rolled row as the tables page shows it: tidy text, "Bring them" where the row asks you to bring the gear, and its network map. */
export function rowView(t, row) {
  if (!row) return rowHtml(t, row);
  let h = rowHtml(t, { ...row, text: clean(row.text) });
  if (/^\s*(bring|deliver|give|hand over|take them)\b/i.test(row.text || '')) h = h.replace('<p class="ap-do gear">Gain: ', '<p class="ap-do gear give">Bring them: ');
  return h + (netOf(row) ? netHtml(netOf(row)) : '');
}
const page = (title, body, cls = '') => `<section class="page ap ${cls}"><h1>${title}</h1>${body}</section>`;
const filterBox = (ph = 'Find…') => `<input type="search" class="ap-find" placeholder="${ph}" aria-label="${ph}">`;
function finder(view) { const f = view.querySelector('.ap-find'); if (!f) return; f.addEventListener('input', () => { const q = f.value.trim().toLowerCase(); for (const el of view.querySelectorAll('[data-find]')) el.hidden = !!q && !el.dataset.find.includes(q); for (const g of view.querySelectorAll('.ap-group')) g.hidden = ![...g.querySelectorAll('[data-find]')].some(x => !x.hidden); }); }
const group = (title, items) => (items.length ? `<div class="ap-group"><h2>${esc(title)}</h2><ul class="ap-list">${items.join('')}</ul></div>` : '');
const item = (href, name, sub, extra = '') => `<li data-find="${esc(`${name} ${sub}`.toLowerCase())}"><a href="${href}">${esc(name)}</a>${extra}<small>${esc(sub)}</small></li>`;
const by = (list, key) => list.reduce((m, x) => { (m[x[key] || ''] ||= []).push(x); return m; }, {});
const notFound = (site, what) => { site.setTitle('Not found'); site.view.innerHTML = page('Not found', `<p>That ${what} isn’t in the Astroprisma book. <a href="#/ap">Back to the start</a>.</p>`); };

// ------------------------------------------------------------------ rules
export function rulesView(id, site) {
  if (id === 'house') return houseView(site);
  if (id) { const r = get('rules', id); if (!r) return notFound(site, 'rule');
    const same = AP.rules.filter(x => x.ch === r.ch), i = same.indexOf(r);
    site.setTitle(r.title); site.view.innerHTML = page(esc(r.title), `<p class="ap-crumb"><a href="#/ap/rules">Rules</a> · ${esc(r.ch || '')} ${pageTag(r)}</p><div class="ap-text">${tx(long(r))}</div>${AP.art.filter(a => a.of === r.id).map(a => `<p class="ap-mapart"><a href="${a.pic}" target="_blank" rel="noopener">${img(a, '', a.name)}</a></p>`).join('')}
      <nav class="ap-next">${i > 0 ? `<a href="#/ap/rules/${same[i - 1].id}">← ${esc(same[i - 1].title)}</a>` : '<span></span>'}${i < same.length - 1 ? `<a href="#/ap/rules/${same[i + 1].id}">${esc(same[i + 1].title)} →</a>` : ''}</nav>`); return; }
  site.setTitle('Rules'); const ch = by(AP.rules, 'ch');
  site.view.innerHTML = page('Rules', `<p class="lede">Everything the books say about how to play, in short. ${AP.house.length ? `Where the books are unclear, the World Book uses <a href="#/ap/rules/house">${AP.house.length} house rules</a>.` : ''}</p>${filterBox('Find a rule…')}
    ${Object.entries(ch).map(([c, l]) => group(c || 'Other', l.map(r => item(`#/ap/rules/${r.id}`, r.title, brief(r.text, 110), pageTag(r))))).join('')}
    ${AP.origins.length ? group('Origins', AP.origins.map(o => item(`#/ap/origin/${o.id}`, o.name, Object.entries(o.stats || {}).map(([k, v]) => `${STATS[k] || k} ${v}`).join(', '), pageTag(o)))) : ''}
    ${AP.roles.length ? group('Crew roles', AP.roles.map(o => item(`#/ap/role/${o.id}`, o.name, o.banner ? 'Your own faction only' : o.faction ? `${get('factions', o.faction)?.name || o.faction} only` : `Roll ${o.roll || '–'}`, pageTag(o)))) : ''}
    ${AP.statuses.length ? group('Status conditions', AP.statuses.map(s => `<li data-find="${esc(s.name.toLowerCase())}"><b>${esc(s.name)}</b> ${pageTag(s)}<small>${esc(brief(s.text, 200))}</small></li>`)) : ''}
    ${AP.services.length ? group('At a settlement', AP.services.map(s => `<li data-find="${esc(s.name.toLowerCase())}"><b>${esc(s.name)}</b>${s.cost ? ` <span class="ap-cost">${esc(cost(s.cost))}</span>` : ''} ${pageTag(s)}<small>${esc(brief(s.text, 200))}</small></li>`)) : ''}
    ${AP.achievements.length ? group('Achievements', AP.achievements.map(s => `<li data-find="${esc(s.name.toLowerCase())}"><b>${esc(s.name)}</b> ${pageTag(s)}<small>${esc(brief(s.text, 200))}</small></li>`)) : ''}`);
  finder(site.view);
}
function houseView(site) {
  site.setTitle('House rules');
  site.view.innerHTML = page('House rules', `<p class="lede">Where the books are unclear or disagree with themselves, this is the reading the World Book uses. Each is marked where it applies. Tell Claude to change any you’d rather play differently.</p>${filterBox()}
    <ul class="ap-house">${AP.house.map(h => `<li data-find="${esc(`${h.topic} ${h.rule}`.toLowerCase())}"><h3>${esc(h.topic)} ${pageTag(h)}</h3><p><b>The book:</b> ${esc(h.book || '')}</p><p><b>The World Book:</b> ${esc(h.rule || '')}</p>${h.why ? `<p class="hint">${esc(h.why)}</p>` : ''}${h.ruling || /owner[’']s ruling/i.test(h.rule || '') ? '<p class="hint"><b>The owner’s ruling.</b></p>' : h.question ? '<p class="hint"><b>Waiting for the owner’s ruling:</b> a default the site uses until then.</p>' : ''}</li>`).join('')}</ul>`);
  finder(site.view);
}
export function originView(id, site) {
  const o = get('origins', id); if (!o) return notFound(site, 'origin'); site.setTitle(o.name);
  site.view.innerHTML = page(esc(o.name), `<p class="ap-crumb"><a href="#/ap/rules">Rules</a> · Origin ${pageTag(o)}</p>${statRow(o.stats)}${o.start?.length ? `<p><b>Starts with:</b> ${o.start.map(gearName).join(', ')}</p>` : ''}<div class="ap-text">${tx(o.text)}</div>`);
}
export function roleView(id, site) {
  const o = get('roles', id); if (!o) return notFound(site, 'crew role'); site.setTitle(o.name);
  site.view.innerHTML = page(esc(o.name), `<p class="ap-crumb"><a href="#/ap/rules">Rules</a> · Crew role${o.banner ? ', your own faction only' : o.faction ? `, ${esc(get('factions', o.faction)?.name || o.faction)} only` : o.roll ? `, roll ${esc(o.roll)}` : ''} ${pageTag(o)}</p>${statRow(o.stats)}
    ${o.passive ? `<p><b>Passive:</b> ${md(o.passive).replace(/^<p>|<\/p>$/g, '')}</p>` : ''}${(o.skills || []).map(s => `<div class="ap-move"><b>${esc(s.name)}</b>${s.cost && cost(s.cost) ? ` <span class="ap-cost">${esc(cost(s.cost))}</span>` : ''}${md(s.text)}</div>`).join('')}
    ${o.gear?.length ? `<p><b>Gear:</b> ${o.gear.map(gearName).join(', ')}</p>` : ''}${o.banner ? `<p class="hint">The signature crew of your own faction (The Sixth Banner): never at character creation; recruit one once your faction reaches level ${o.banner.level || 4} with the Work ${esc(get('tables', 'banner-work')?.rows?.find(w => w.role === o.id)?.name?.replace(/\*/g, '') || o.banner.work || '')}.</p>` : o.faction ? `<p class="hint">Recruiting one needs Favor ${roleFavor()} with ${esc(get('factions', o.faction)?.name || o.faction)}.</p>` : ''}<div class="ap-text">${tx(o.text)}</div>`);
}
const gearName = g => { const x = get('gear', g); return x ? `<a href="#/ap/gear/${x.id}">${esc(x.name)}</a>` : md(g).replace(/^<p>|<\/p>$/g, ''); };
export const statRow = s => (s ? `<div class="ap-stats">${Object.entries(STATS).map(([k, n]) => `<span><b>${esc(String(s[k] ?? '–'))}</b>${n}</span>`).join('')}</div>` : '');

// ------------------------------------------------------------------ tables
const GROUPS = { oracle: 'Oracle', travel: 'Travel', encounters: 'Encounters', planets: 'Planets', satellites: 'Satellites', scars: 'Abyssal Scars', settlements: 'Settlements', sidequests: 'Sidequests', cybersphere: 'Cybersphere', factions: 'Factions', missions: 'Missions', combat: 'Combat', loot: 'Loot', gear: 'Gear', npc: 'NPCs', names: 'Names', campaign: 'Campaign mode', banner: 'Your own faction (your own expansion)', other: 'Other' };
export function tablesView(id, site) {
  if (id) return tableView(id, site);
  site.setTitle('Roll tables'); const g = by(AP.tables, 'group');
  site.view.innerHTML = page('Roll tables', `<p class="lede">Every table in the books. Open one to roll on it: where a result says to roll on another table, that roll is made too.</p>${filterBox('Find a table…')}
    ${Object.keys(GROUPS).concat(Object.keys(g).filter(k => !GROUPS[k])).filter(k => g[k]).map(k => group(GROUPS[k] || k, g[k].map(t => item(`#/ap/tables/${t.id}`, t.name, `${t.dice}${t.ring ? `, ${t.ring} ring` : ''}${t.faction ? `, ${get('factions', t.faction)?.name || t.faction}` : ''}`, pageTag(t))))).join('')}`);
  finder(site.view);
}
/** The row a roll you made yourself lands on (dice.js rowFor when it's there), or -1. */
export const rowAt = (t, n) => (typeof dice.rowFor === 'function' ? dice.rowFor(t, n) : (t?.rows || []).findIndex(x => fits(x.roll, Number(n))));
/** A row as one plain line for the journal or the quest log: real names for links, no markdown. "Table: Row: what it says" */
export function rowLine(t, row, n = 400) {
  const words = named(String(row?.text || (row?.cells || []).join(' · '))).replace(/\*\*|__|[*#|]/g, '').replace(/\s+/g, ' ').trim();
  const s = [t?.name, row?.name, words].filter(Boolean).join(': '); return s.length > n ? `${s.slice(0, n - 1).replace(/\s\S*$/, '')}…` : s;
}
/** The fights a row (or a chain of rows) starts: its own fight list, else the enemies its words fight. */
export const fightsOf = rows => [...new Set(rows.flatMap(r => { if (r?.fight?.length) return r.fight; try { return rowOffers(r).plain.fight || []; } catch { return []; } }))].filter(id => get('enemies', id) || get('ships', id));
const STATNAME = k => (STATS[k] || k || '').toUpperCase();
function tableView(id, site) {
  const t = get('tables', id);
  if (!t) {      // a link to a table that is really a rule ("[[t:hostile-encounters]]"): open the rule
    if (get('rules', id)) { if (typeof location !== 'undefined' && location.replace) location.replace(`#/ap/rules/${id}`); else rulesView(id, site); return; }
    const like = AP.tables.filter(x => x.id.includes(id) || id.includes(x.id) || x.id.split('-').some(w => w.length > 4 && id.includes(w))).slice(0, 8);
    if (!like.length) return notFound(site, 'table');
    site.setTitle('Not found'); site.view.innerHTML = page('Not found', `<p>That table isn’t in the Astroprisma book. Did you mean:</p><ul class="ap-list">${like.map(x => item(`#/ap/tables/${x.id}`, x.name, x.dice)).join('')}</ul>`); return;
  }
  site.setTitle(t.name);
  const noDice = /^(none|-|)$/i.test(String(t.dice || '').trim());      // a list read as it is (the levels table), not rolled
  site.view.innerHTML = page(esc(t.name), `<p class="ap-crumb"><a href="#/ap/tables">Roll tables</a> · ${esc(GROUPS[t.group] || t.group || '')} · ${esc(t.dice)} ${pageTag(t)}</p>${t.note ? `<div class="ap-text">${tx(long(t, 'note'))}</div>` : ''}
    ${noDice ? '' : `<p class="ap-rollbar">${String(t.dice || '').split('/').map((w, i) => `<button type="button" class="btn primary" data-roll="${i}">Roll ${esc(w.trim())}</button>`).join(' ')} <button type="button" class="btn" data-chain>Roll, and the tables it leads to</button></p>`}
    ${noDice ? '' : `<form class="ap-rollbar ap-ownroll" data-own><label>I rolled <input type="number" inputmode="numeric" min="0" max="1000" data-ownn aria-describedby="ownhint-${esc(t.id)}"></label><button type="submit" class="btn">Show that row</button><small class="hint" id="ownhint-${esc(t.id)}">With your own dice at the table: type the number, and its row is picked.</small></form>`}
    <div class="ap-result" aria-live="polite"></div>
    <table class="ap-rows"><thead><tr><th>${noDice ? '' : esc(t.dice)}</th><th>Result</th></tr></thead><tbody>${t.rows.map((r, i) => `<tr data-i="${i}"><td>${esc(String(r.roll))}</td><td>${rowView(t, r)}</td></tr>`).join('')}</tbody></table>`);
  const out = site.view.querySelector('.ap-result');
  // what's shown: one row (rolled, or typed in), or a chain of them; the rolls and choices made on it since, and what was sent
  let got = null;
  const mine = () => { const me = cloud.who?.()?.me; return me ? sheets().filter(c => (me.role === 'dm' || c.owner === me.id) && (!c.state || c.state === 'alive')) : []; };
  let as = '';
  const who = () => mine().find(c => c.id === as) || null;
  function show(at, how) { const row = t.rows[at] || null; mark(at); got = { rows: row ? [row] : [], at, how, said: [], pick: -1, sent: {} }; paint(); }
  function offersHtml(row) {
    let o; try { o = rowOffers(row); } catch { return ''; }
    const rollBtn = (r, k) => `<span class="ap-offer"><button type="button" class="btn small primary" data-orl="${k}">Roll ${esc(STATNAME(r.stat))}${r.vs && get('enemies', r.vs) ? ` against ${esc(get('enemies', r.vs).name)}` : ''}</button>${r.success ? ` <small><b>Success:</b> ${esc(named(r.success))}</small>` : ''}${r.failure ? ` <small><b>Failure:</b> ${esc(named(r.failure))}</small>` : ''}</span>`;
    const ch = o.choices[got.pick];
    const plain = isEmpty(o.plain) ? '' : effectText(o.plain);
    if (!o.rolls.length && !o.choices.length && !plain && !got.said.length) return '';
    return `<div class="ap-offers">${o.rolls.length ? `<p class="ap-rollbar">${o.rolls.map((r, i) => rollBtn(r, `r${i}`)).join('')}</p>` : ''}
      ${o.choices.length ? `<p class="ap-rollbar" role="group" aria-label="Choose one">${o.choices.map((c, i) => `<button type="button" class="btn small ${i === got.pick ? 'on' : ''}" data-och="${i}" aria-pressed="${i === got.pick}">${esc(c.label)}</button>`).join('')}</p>` : ''}
      ${ch ? `<div class="ap-choice"><p><b>${esc(ch.label)}:</b> ${esc(named(ch.text))}</p>${ch.rolls.length ? `<p class="ap-rollbar">${ch.rolls.map((r, j) => rollBtn(r, `c${got.pick}:${j}`)).join('')}</p>` : ''}${isEmpty(ch.eff) ? '' : `<p class="ap-do gain">It gives: ${esc(effectText(ch.eff))}</p>`}</div>` : ''}
      ${plain ? `<p class="ap-do gain">What it gives: ${esc(plain)}</p>` : ''}
      ${o.rolls.length || o.choices.some(c => c.rolls.length) ? `<p class="ap-rollbar"><label>Rolling as <select data-as><option value="">nobody (+0)</option>${mine().map(c => `<option value="${c.id}" ${c.id === as ? 'selected' : ''}>${esc(c.name || 'A Spacefarer')}</option>`).join('')}</select></label></p>` : ''}
      ${got.said.length ? `<ul class="ap-said-list">${got.said.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`;
  }
  function sendHtml() {
    const vid = currentVoyage(), v = vid && book.get(vid), fights = fightsOf(got.rows), sent = got.sent;
    if (!got.rows.length) return '';
    if (!v) return `<p class="ap-sendto hint">To send this to a voyage’s journal, quest log or a fight, open your voyage first (<a href="#/ap/voyages">Voyages</a>), then come back to this table.</p>`;
    const b = (k, label) => `<button type="button" class="btn small" data-send="${k}" ${sent[k] ? 'disabled' : ''}>${sent[k] ? 'Sent' : label}</button>`;
    return `<p class="ap-sendto"><span class="hint">Send to <b>${esc(v.d.name || 'your voyage')}</b>:</span>${b('log', 'To the journal')}${b('quest', 'To the quest log')}${fights.length ? (v.d.fight?.on ? '<small class="hint">The voyage already has a fight on.</small>' : b('fight', `Start the fight (${fights.map(f => get('enemies', f)?.name || get('ships', f)?.name).join(', ')})`)) : ''}</p>
      ${Object.keys(sent).length ? `<p class="hint" role="status">${esc(sent.last || '')} <a href="#/ap/v/${v.id}">Open the voyage</a></p>` : ''}`;
  }
  function paint() {
    if (!got) return; const one = got.rows.length === 1 ? got.rows[0] : null;
    out.innerHTML = `${got.chain ? chainHtml(got.chain) : `<div class="ap-step">${rowCard(t, one)}<p class="ap-rolled"><span>${esc(got.how)}</span></p>${rowView(t, one)}</div>`}${one ? offersHtml(one) : ''}${sendHtml()}`;
  }
  const keepFocus = sel => { const el = sel && out.querySelector(sel); if (el && !el.disabled) el.focus({ preventScroll: true }); };
  const faced = byFaces(t), noRow = how => { mark(-1); got = null; out.innerHTML = `<p class="ap-rolled"><span>${esc(how)}</span></p><p class="hint">No pair, triple or run: the stake is lost.</p>`; };
  for (const b of site.view.querySelectorAll('[data-roll]')) b.addEventListener('click', () => {
    if (faced) { const f = [dice.die(6), dice.die(6), dice.die(6)], at = facesRow(t, f), how = `Faces ${f.join(' · ')} (read as faces, not added)`; return at < 0 ? noRow(how) : show(at, how); }
    const r = onTable(t, [], undefined, Number(b.dataset.roll) || 0); show(r.at, r.roll.text); });
  site.view.querySelector('[data-chain]').addEventListener('click', () => { const s = rollChain(t.id); mark(s[0]?.at); got = { chain: s, rows: s.map(x => get('tables', x.table)?.rows[x.at]).filter(Boolean), said: [], pick: -1, sent: {} }; paint(); });
  site.view.querySelector('[data-own]')?.addEventListener('submit', e => {
    e.preventDefault(); const box = site.view.querySelector('[data-ownn]'), n = Number(box.value);
    if (faced) { const f = facesIn(box.value); if (!f) { out.innerHTML = '<p class="hint">Type the three faces, like 344.</p>'; return; } const at = facesRow(t, f), how = `You rolled ${f.join(' · ')}`; return at < 0 ? noRow(how) : show(at, how); }
    if (box.value === '' || !Number.isFinite(n)) { out.innerHTML = '<p class="hint">Type the number your dice show.</p>'; return; }
    const at = rowAt(t, n); if (at < 0) { mark(-1); got = null; out.innerHTML = `<p class="hint">No row of this table holds ${esc(String(n))} (it rolls ${esc(t.dice)}).</p>`; return; }
    show(at, `You rolled ${n}`);
  });
  out.addEventListener('change', e => { if (e.target.matches('[data-as]')) as = e.target.value; });
  out.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled || !got) return; const row = got.rows[0], o = row && (() => { try { return rowOffers(row); } catch { return null; } })();
    if (b.dataset.och !== undefined) { got.pick = Number(b.dataset.och) === got.pick ? -1 : Number(b.dataset.och); const c = o?.choices[got.pick]; if (c) got.said.push(`Chose: ${c.label}`); paint(); return keepFocus(`[data-och="${b.dataset.och}"]`); }
    if (b.dataset.orl) {
      const k = b.dataset.orl, r = k.startsWith('r') ? o?.rolls[Number(k.slice(1))] : o?.choices[Number(k.slice(1).split(':')[0])]?.rolls[Number(k.split(':')[1])]; if (!r) return;
      const c = who(), mineN = c ? statOf(c, r.stat) : 0, foe = r.vs && get('enemies', r.vs), theirs = Number(foe?.stats?.[r.stat]) || 0, x = challenge(mineN, theirs);
      const then = named(x.win ? r.success : r.failure), eff = effectText(x.win ? r.win : r.lose);
      got.said.push(`${c ? c.name || 'A Spacefarer' : 'Rolled'} ${STATNAME(r.stat)}: ${x.a} + ${mineN} = ${x.a + mineN} against ${foe ? `${foe.name}’s ` : ''}${x.b}${theirs ? ` + ${theirs} = ${x.b + theirs}` : ''}. ${x.win ? 'Success' : 'Failure'}${then ? `: ${then}` : '.'}${eff && !then.includes(eff) ? ` (${eff})` : ''}`);
      paint(); return keepFocus(`[data-orl="${k}"]`);
    }
    if (b.dataset.send) {
      const vid = currentVoyage(), v = vid && book.get(vid); if (!v) { paint(); return; } b.disabled = true;
      const k = b.dataset.send, text = got.chain ? got.chain.map(x => rowLine(get('tables', x.table), get('tables', x.table)?.rows[x.at], 160)).join(' → ') : rowLine(t, row), extra = got.said.length ? ` (${got.said.join('; ')})` : '';
      if (k === 'log') sendAct(v, { op: 'log', text: `${text}${extra}`.slice(0, 400) }, '');
      if (k === 'quest') sendAct(v, { op: 'quest', text: text.slice(0, 300) }, '');
      if (k === 'fight') { const refs = fightsOf(got.rows); if (!refs.length || v.d.fight?.on) { paint(); return; } sendAct(v, { op: 'fight', do: 'start', refs }, `Started a fight from ${t.name}.`); }
      const runs = book.mine(v);
      got.sent = { ...got.sent, [k]: true, last: `${k === 'log' ? 'Sent to the journal' : k === 'quest' ? 'Added to the quest log' : 'The fight is set up'}${runs ? ': it shows on the voyage page.' : `: it shows once ${v.d.mode === 'gm' ? 'the game master' : 'the captain'} has the voyage open.`}` };
      paint(); return keepFocus('[data-send]:not([disabled])');
    }
  });
  function mark(i) { for (const tr of site.view.querySelectorAll('.ap-rows tr[data-i]')) tr.classList.toggle('ap-hit', +tr.dataset.i === i); }
}

// ------------------------------------------------------------------ gear
export function gearView(id, site) {
  if (id) { const g = get('gear', id); if (!g) return notFound(site, 'piece of gear'); site.setTitle(g.name);
    const facts = [['Kind', GEAR[g.kind] || g.kind], ['Costs', cost(g.cost)], ['Sells for', cost(g.sell)], ['Damage', g.dmg], ['Needs', g.req], ['Tier', Number(g.tier) > 0 ? g.tier : ''], ['Slot', g.slot], ['Maker', g.maker], ['Roll', g.roll], ['Where', g.where]].filter(([, v]) => v !== null && v !== undefined && v !== '');
    site.view.innerHTML = page(esc(g.name), `<p class="ap-crumb"><a href="#/ap/gear">Gear</a> · ${esc(GEAR[g.kind] || g.kind)} ${pageTag(g)}</p>${cardHtml(cardFor({ gear: g.id }))}<dl class="ap-facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(String(v))}</dd>`).join('')}</dl><div class="ap-text">${tx(g.text)}</div>`); return; }
  site.setTitle('Gear'); const kinds = by(AP.gear.map(g => (g.kind === 'armor' && ['accessory', 'shoewear'].includes(g.wear) ? { ...g, kind: g.wear } : g)), 'kind'), sort = localStorage.getItem('ap.gearsort') || 'name', money = g => (g.cost?.serum || 0) + (g.cost?.scraps || 0) / 2 + (g.cost?.exp || 0) * 50;
  const order = l => [...l].sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'cheap' ? money(a) - money(b) || a.name.localeCompare(b.name) : money(b) - money(a) || a.name.localeCompare(b.name)));
  site.view.innerHTML = page('Gear', `<p class="lede">Weapons, mods, armor, items, cybertech, hacks, drones and starship modules. To see them for sale as the book shows them, go to the <a href="#/ap/market">Market</a>.</p><div class="ap-tools">${filterBox('Find gear…')}<label>Sort <select class="ap-sort"><option value="name">By name</option><option value="cheap">Cheapest first</option><option value="dear">Most expensive first</option></select></label></div>
    ${Object.keys(GEAR).concat(Object.keys(kinds).filter(k => !GEAR[k])).filter(k => kinds[k]).map(k => group(GEAR[k] || k, order(kinds[k]).map(g => item(`#/ap/gear/${g.id}`, g.name, [cost(g.cost), g.dmg, brief(g.text, 90)].filter(Boolean).join(' · '), pageTag(g))))).join('')}`);
  const s = site.view.querySelector('.ap-sort'); s.value = sort; s.addEventListener('change', () => { localStorage.setItem('ap.gearsort', s.value); gearView('', site); });
  finder(site.view);
}

// ------------------------------------------------------------------ enemies and ships
const DIFF = { easy: 'Easy', medium: 'Medium', hard: 'Hard', boss: 'Boss' };
export function block(x, ship = false) {
  return `<article class="ap-block ${ship ? 'ship' : ''}"><header>${img(art('token', x.id) || art('token', x.part_of), 'ap-foetok', '')}<h2>${esc(x.name)}</h2><span class="ap-diff ${esc(x.diff || '')}">${esc(DIFF[x.diff] || x.diff || '')}</span></header>
    <div class="ap-bars">${ship ? `<span><b>${esc(String(x.hull ?? '–'))}</b>Hull</span><span><b>${esc(String(x.actions ?? '–'))}</b>Action Dice</span>` : `<span><b>${esc(String(x.hp ?? '–'))}</b>Health</span><span><b>${esc(String(x.armor ?? 0))}</b>Armor</span>`}</div>
    ${ship ? '' : statRow(x.stats)}
    ${x.skill ? `<div class="ap-move skill"><b>Skill: ${esc(x.skill.name || '')}</b>${md(x.skill.text)}</div>` : ''}
    <h3>${x.parts ? 'Compartments <small>each is fought as its own ship</small>' : 'Moves <small>roll d10 each turn</small>'}</h3><table class="ap-moves">${(x.moves || []).map(m => `<tr><td>${esc(String(m.roll))}</td><td><b>${esc(m.name || '')}</b> ${md(m.text).replace(/^<p>|<\/p>$/g, '')}</td></tr>`).join('')}</table>
    ${partsHtml(x)}
    ${ship && x.modules?.length ? `<p><b>Modules:</b> ${x.modules.map(gearName).join(', ')}</p>` : ''}${ship && x.price && cost(x.price) ? `<p><b>Price:</b> ${esc(cost(x.price))}</p>` : ''}
    ${x.data ? `<p class="ap-data">DATA: ${esc(x.data)}</p>` : ''}<p class="ap-src">${esc(pageOf(x))}</p></article>`;
}
/** A ship made of parts (a fan flagship): its compartments, escorts, the ship it belongs to, who boards it. */
function partsHtml(x) {
  const link = id => { const s = get('ships', id) || get('enemies', id); return s ? `<a href="#/ap/${get('ships', id) ? 's' : 'e'}/${esc(id)}">${esc(s.name)}</a>` : esc(String(id)); };
  const ids = v => (Array.isArray(v) ? v : v ? [v] : []).map(p => (typeof p === 'string' ? p : p?.id)).filter(Boolean);
  return [ids(x.escorts).length ? `<p class="ap-parts"><b>Escorts:</b> ${ids(x.escorts).map(link).join(', ')}</p>` : '',
    x.part_of ? `<p class="ap-parts"><b>Part of</b> ${link(x.part_of)}</p>` : '',
    x.crew ? `<div class="ap-parts"><b>Boarding crew:</b> ${md(String(x.crew)).replace(/^<p>|<\/p>$/g, '')}</div>` : ''].join('');
}
export function foesView(kind, id, site) {
  const ship = kind === 'ships', list = AP[kind];
  if (id) { const x = get(kind, id); if (!x) return notFound(site, ship ? 'ship' : 'enemy'); site.setTitle(x.name);
    site.view.innerHTML = page(esc(x.name), `<p class="ap-crumb"><a href="#/ap/${kind}">${ship ? 'Starships' : 'Enemies'}</a>${x.faction ? ` · ${esc(get('factions', x.faction)?.name || x.faction)}` : ''}</p>${block(x, ship)}`); return; }
  site.setTitle(ship ? 'Starships' : 'Enemies'); const d = by(list, 'diff');
  site.view.innerHTML = page(ship ? 'Starships' : 'Enemies', `<p class="lede">${ship ? 'Every ship you can fight, or buy.' : 'Every enemy, with its moves: in a fight, roll a d10 for what it does.'} <a href="#/ap/${ship ? 'enemies' : 'ships'}">${ship ? 'Enemies' : 'Starships'} →</a></p>${filterBox()}
    ${Object.keys(DIFF).concat(Object.keys(d).filter(k => !DIFF[k])).filter(k => d[k]).map(k => group(DIFF[k] || k || 'Other', d[k].sort((a, b) => a.name.localeCompare(b.name)).map(x => item(`#/ap/${ship ? 's' : 'e'}/${x.id}`, x.name, ship ? `Hull ${x.hull ?? '–'}, ${x.actions ?? '–'} Action Dice` : `Health ${x.hp}, Armor ${x.armor || 0}`, pageTag(x))))).join('')}`);
  finder(site.view);
}

// ------------------------------------------------------------------ factions
import { art, img, cardFor, cardHtml } from './art.js';
import { mountStory } from './story.js';
import { roleFavor, list as sheets, statOf } from './crew.js';
export function factionsView(id, site) {
  if (id) { const f = get('factions', id); if (!f) return notFound(site, 'faction'); site.setTitle(f.name);
    site.view.innerHTML = page(esc(f.name), `<p class="ap-crumb"><a href="#/ap/factions">Factions</a> ${pageTag(f)}</p>${art('banner', f.id) ? `<div class="ap-banner">${img(art('banner', f.id), '', `${f.name} banner`)}${img(art('faction', f.id), 'badge', `${f.name} badge`)}</div>` : ''}${f.short ? `<p class="lede">${esc(f.short)}</p>` : ''}<div class="ap-text">${tx(long(f))}</div>
      ${f.events?.length || f.endings?.length ? '<div data-fstory></div>' : ''}
      ${f.tables?.length ? `<h2>Their tables</h2><ul class="ap-list">${f.tables.map(t => get('tables', t)).filter(Boolean).map(t => item(`#/ap/tables/${t.id}`, t.name, t.dice)).join('')}</ul>` : ''}
      ${f.roles?.length ? `<h2>Their crew</h2><ul class="ap-list">${f.roles.map(r => get('roles', r)).filter(Boolean).map(r => item(`#/ap/role/${r.id}`, r.name, `Needs Favor ${roleFavor()}`)).join('')}</ul>` : ''}
      ${AP.enemies.some(e => e.faction === id) ? `<h2>Their people</h2><ul class="ap-list">${AP.enemies.filter(e => e.faction === id).map(e => item(`#/ap/e/${e.id}`, e.name, DIFF[e.diff] || '')).join('')}</ul>` : ''}`);
    const st = site.view.querySelector('[data-fstory]'); if (st) mountStory(st, f); return; }
  site.setTitle('Factions');
  site.view.innerHTML = page('Factions', `<p class="lede">Gain Favor with a faction, join it, and help it reach its final event.</p><ul class="ap-cards">${AP.factions.map(f => `<li class="fac-${esc(f.id)}"><a href="#/ap/factions/${f.id}">${img(art('faction', f.id), 'ap-badge', '')}<b>${esc(f.name)}</b><span>${esc(f.short || brief(f.text, 120))}</span></a></li>`).join('')}</ul>`);
}
export { bookName };
