// Enemies: classes by role, templates and features as lists, and a stat block that shows one tier at a time, with templates laid over it.
// ?t=2&tp=veteran,elite&o=<optional features>   a tier, templates and chosen options in the address, so a mission can link to exactly its enemy.
// Numbers stay as printed; where one looks odd, our reading of it is linked under the block.
import { esc } from '../../js/shared/text.js';
import { LN, get, href, md, nameOf, signed } from './data.js';
import { crumb, kv, page, panel, sheet, tabs } from './look.js';
import { INFO, atTier, factBox, inFull, readings, sorted, underTitle, usedBy } from './refdraw.js';
import { inSky, others, painting, stand } from './refpic.js';
import { keep, listPage } from './reflist.js';

const TABS = [['npcs', 'Classes'], ['templates', 'Templates'], ['features', 'All features']], HOME = '#/ln/enemies', KEY = 'worldbook.ln.tier.v1', join = l => [...l].join();
const base = k => (k === 'npcs' ? HOME : `${HOME}/${k}`);
const links = (l, on) => `<nav class="ln-tabs ref-links" aria-label="Enemies">${l.map(([k, w]) => `<a href="${base(k)}"${k === on ? ' aria-current="page"' : ''}>${w}</a>`).join('')}</nav>`;
const LEDE = { npcs: 'Every enemy is a class at one of three tiers. Lay a template over it to make it tougher, weaker or stranger.', templates: 'Pick a class first, then lay one or more of these over it.' };

export async function view(parts, params, site) {
  await sheet('ref.css'); if (!location.hash.startsWith(HOME)) return; const [, , a, b] = parts;
  if (a === 'templates' && get('templates', b)) return blockPage(site, 'templates', get('templates', b), { params, base: `${HOME}/templates/${b}`, crumbs: crumb(`${HOME}/templates`, 'Enemy templates') });
  if (a === 'features' && get('features', b)) { location.replace(href('features', b)); return; }
  if (a && !TABS.some(t => t[0] === a)) { const n = get('npcs', a); if (n) return blockPage(site, 'npcs', n, { params, base: `${HOME}/${a}`, crumbs: crumb(HOME, 'All enemies') }); return page(site, { title: 'No such enemy', lede: 'Your books have no enemy at this address.', crumbs: crumb(HOME, 'All enemies') }); }
  const k = a || 'npcs'; listPage(site, { list: k, title: a ? INFO[k].name : 'Enemies', lede: LEDE[k], tabs: links(TABS, k), base: base(k), to: k === 'features' ? href('features') : base(k), params, sky: 'enemies' });
}

const HASE = [['hull', 'Hull'], ['agility', 'Agility'], ['systems', 'Systems'], ['engineering', 'Engineering']], REST = [['hp', 'HP'], ['armor', 'Armor'], ['evasion', 'Evasion'], ['edef', 'E-Defense'], ['speed', 'Speed'], ['heatcap', 'Heat Cap'], ['sensors', 'Sensors'], ['save', 'Save Target'], ['size', 'Size'], ['structure', 'Structure'], ['stress', 'Stress']];
const val = (k, v) => (v === undefined ? '' : esc(HASE.some(h => h[0] === k) ? signed(v) : v));
/** The numbers of a class: one tier, or all three side by side (tier 0). */
export function numbers(n, t) {
  const T = n.tiers || [], has = ([k]) => T.some(x => x[k] !== undefined);
  if (!T.length) return ''; if (t) return `<div class="ref-hase">${HASE.filter(has).map(([k, w]) => `<div><span>${w}</span><b>${val(k, T[t - 1]?.[k])}</b></div>`).join('')}</div><div class="ref-nums">${kv(REST.filter(has).map(([k, w]) => [w, val(k, T[t - 1]?.[k])]))}</div>`;
  return `<div class="ln-scroll" tabindex="0"><table class="ln-tab ref-tiers"><thead><tr><td></td>${T.map((_, i) => `<th scope="col">Tier ${i + 1}</th>`).join('')}</tr></thead><tbody>${[...HASE, ...REST].filter(has).map(([k, w]) => `<tr><th scope="row">${w}</th>${T.map(x => `<td>${val(k, x[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const owned = (x, base) => { const named = (base ? x.base || x.features : x.optional) || [], l = named.map(id => get('features', id)).filter(Boolean); for (const f of LN.features) if (f.of === x.id && (f.base !== false) === base && !l.includes(f) && !(x.base || x.features || []).includes(f.id) && !(x.optional || []).includes(f.id)) l.push(f); return l; };
/** Features under their headings (a tank picks one main gun). chosen: ids with a tick, or null for no ticks. */
function features(l, t, chosen) {
  let g; return l.map(f => { const head = f.group && f.group !== g ? `<h3 class="ref-sub">${esc(f.group)}</h3>` : ''; g = f.group; const tick = chosen ? `<label class="ref-take"><input type="checkbox" data-take="${esc(f.id)}"${chosen.has(f.id) ? ' checked' : ''}> Take it</label>` : '';
    return `${head}<div class="ref-feat${chosen && !chosen.has(f.id) ? ' left' : ''}">${inFull('features', f, { t, extra: tick })}</div>`; }).join('');
}

/** A class or a template on a page of its own. */
export function blockPage(site, k, x, { params, base: here = href(k, x.id), crumbs = '' } = {}) {
  const ask = new URLSearchParams(params || ''), ids = n => (ask.get(n) || '').split(',').filter(Boolean); let saved = 1; try { saved = Number(localStorage.getItem(KEY) ?? 1); } catch { /* private mode */ }
  let t = ask.has('t') ? Number(ask.get('t')) : saved; if (![0, 1, 2, 3].includes(t)) t = 1; const on = new Set(ids('tp').filter(i => get('templates', i))), take = new Set(ids('o').filter(i => get('features', i))), npc = k === 'npcs', all = sorted('templates', LN.templates);
  const root = page(site, { title: nameOf(x), lede: underTitle(k, x), crumbs, cls: 'ref ref-foe', sky: 'enemies', fig: inSky(k, x), tools: '<button type="button" class="btn" data-print>Print this enemy</button>', body: '<div class="ref-body"></div>' }), at = root.querySelector('.ref-body'); stand(root);
  const add = p => { const b = owned(p, true), o = owned(p, false); return panel(`From ${nameOf(p)}`, `${p.rules ? md(atTier(p.rules, t)) : ''}${features(b, t, null)}${o.length ? `<h3 class="ref-sub">Optional</h3>${features(o, t, take)}` : ''}<p><a href="${href('templates', p.id)}">What a ${esc(nameOf(p))} is</a></p>`); };
  const draw = () => {
    const b = owned(x, true), o = owned(x, false), odd = readings(k, x), use = usedBy(k, x), any = take.size > 0, facts = factBox(k, x);
    at.innerHTML = `<div class="ref-bar">${tabs([['1', 'Tier 1'], ['2', 'Tier 2'], ['3', 'Tier 3'], ['0', 'All tiers']], String(t), 'tier')}</div>
      <div class="ref-two"><div>${npc ? panel('', `<h2 class="ref-onpaper">${t ? `Tier ${t}` : 'All tiers'}</h2>${numbers(x, t)}${on.size ? '<p>These are the numbers of the class alone. What a template changes stands under its name.</p>' : ''}`) : ''}
        ${panel(npc ? 'Always has' : 'What it gives', features(b, t, null) || '<p>Nothing by itself.</p>', 'ref-feats')}${o.length ? panel('Can also have', `<p class="ref-noprint">Tick what this one has. When you print, only the ticked ones come along.</p>${features(o, t, take)}`, `ref-feats${any ? '' : ' none'}`) : ''}${npc ? [...on].map(i => add(get('templates', i))).join('') : ''}</div>
      <aside>${painting(k, x)}${others(k, x)}${npc && all.length ? panel('Lay a template over it', `<div class="ref-picks">${all.map(p => `<button type="button" data-tp="${esc(p.id)}" aria-pressed="${on.has(p.id)}">${esc(nameOf(p))}</button>`).join('')}</div>`, 'ref-noprint') : ''}
        ${panel('', `<div class="ref-prose">${x.text ? md(x.text) : ''}${x.tactics ? `<h2>How to play them</h2>${md(x.tactics)}` : ''}</div>`)}${facts ? panel('', facts) : ''}
        ${odd.length ? panel('Our readings', `<p>Where the book is unclear or prints something odd. The numbers here are the printed ones.</p><ul>${odd.map(h => `<li><a href="${href('house', h.id)}">${esc(nameOf(h))}</a></li>`).join('')}</ul>`, 'ref-noprint') : ''}${use.map(([h, l, e]) => panel(h, `<ul>${sorted(l, e).map(y => `<li><a href="${href(l, y.id)}">${esc(nameOf(y))}</a></li>`).join('')}</ul>`, 'ref-noprint')).join('')}</aside></div>`;
  };
  const step = () => { keep(here, { t: String(t), tp: join(on), o: join(take) }); };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; if ('print' in b.dataset) { print(); return; }
    if (b.dataset.tier) { t = Number(b.dataset.tier); try { localStorage.setItem(KEY, String(t)); } catch { /* private mode */ } draw(); at.querySelector(`[data-tier="${t}"]`).focus(); step(); }
    if (b.dataset.tp) { const i = b.dataset.tp; if (!on.delete(i)) on.add(i); draw(); at.querySelector(`[data-tp="${i}"]`)?.focus(); step(); }
  });
  root.addEventListener('change', e => { const i = e.target.dataset?.take; if (!i) return; if (e.target.checked) take.add(i); else take.delete(i); e.target.closest('.ref-feat').classList.toggle('left', !e.target.checked); e.target.closest('.ln-panel').classList.toggle('none', !take.size); step(); });
  draw(); return root;
}
