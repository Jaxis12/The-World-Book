// Mechs and gear: the frames by maker with their figures, a frame's own page with its whole license, two or three frames side by side,
// and the lists of weapons, systems, talents, core bonuses and pilot gear.   #/ln/gear   #/ln/gear/weapons   #/ln/gear/<frame>   #/ln/gear/compare?f=a,b
import { inSky, others, painting, stand } from './refpic.js';
import { esc } from '../../js/shared/text.js';
import { LN, get, href, md, nameOf, signed } from './data.js';
import { crumb, empty, fig, kv, page, panel, sheet, sky } from './look.js';
import { INFO, actWord, factBox, inFull, makerName, readings, sorted, tagRow, underTitle, usedBy } from './refdraw.js';
import { keep, listPage } from './reflist.js';

const HOME = '#/ln/gear', TABS = [['frames', 'Frames'], ['weapons', 'Weapons'], ['systems', 'Systems'], ['talents', 'Talents'], ['corebonuses', 'Core bonuses'], ['pilotgear', 'Pilot gear']], base = k => (k === 'frames' ? HOME : `${HOME}/${k}`);
const links = on => `<nav class="ln-tabs ref-links" aria-label="Mechs and gear">${TABS.map(([k, w]) => `<a href="${base(k)}"${k === on ? ' aria-current="page"' : ''}>${w}</a>`).join('')}</nav>`;
const STATS = [['size', 'Size'], ['hp', 'HP'], ['armor', 'Armor'], ['evasion', 'Evasion'], ['speed', 'Speed'], ['repcap', 'Repair Cap'], ['heatcap', 'Heat Cap'], ['edef', 'E-Defense'], ['techattack', 'Tech Attack'], ['sensors', 'Sensors'], ['save', 'Save Target'], ['sp', 'System points']], val = (k, v) => esc(k === 'techattack' ? signed(v) : v ?? '');
const HUE = { 'ips-n': 'ipsn', ssc: 'ssc', horus: 'horus', ha: 'ha', gms: 'ash' }, hue = id => HUE[id] || 'gold';
/** The makers that sell frames, GMS first: that's where everybody starts. */
const makers = () => { const l = [...new Set(LN.frames.map(f => f.maker))]; return l.sort((a, b) => (b === 'gms') - (a === 'gms') || makerName(a).localeCompare(makerName(b))); };

export async function view(parts, params, site) {
  await sheet('ref.css'); if (!location.hash.startsWith(HOME)) return; const a = parts[2] || 'frames';
  if (a === 'compare') return compare(site, params); if (a === 'frames') return hangar(site, params);
  if (TABS.some(t => t[0] === a)) return listPage(site, { list: a, tabs: links(a), base: base(a), sky: 'gear', params });
  const f = get('frames', a); if (f) return framePage(site, f, { crumbs: crumb(`${HOME}?maker=${f.maker}`, `All frames of ${makerName(f.maker)}`) }); page(site, { title: 'No such frame', lede: 'Your books have no mech at this address.', crumbs: crumb(HOME, 'All frames') });
}

/** All frames, by maker. Choosing one maker turns the whole sky. */
function hangar(site, params) {
  const ask = new URLSearchParams(params || ''), st = { q: ask.get('q') || '', maker: ask.get('maker') || '', role: ask.get('role') || '' }, l = makers(), roles = [...new Set(LN.frames.flatMap(f => f.role || []))].sort(); if (!l.includes(st.maker)) st.maker = '';
  const root = page(site, { title: 'Mechs and gear', lede: 'Every frame, by who builds it. Open one to see its numbers and everything on its license.', sky: st.maker || 'gear', cls: 'ref', tools: `<a class="btn" href="${HOME}/compare">Compare frames</a>`, body: `${links('frames')}<form class="ref-find" role="search"><label class="ref-q"><span>Search</span><input type="search" name="q" autocomplete="off" value="${esc(st.q)}"></label><span class="ref-filters"><label><span>Role</span><select name="role"><option value="">All</option>${roles.map(r => `<option${r === st.role ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label></span></form>
    <div class="ln-tabs" role="group" aria-label="Manufacturer"><button type="button" data-maker="">All</button>${l.map(m => `<button type="button" data-maker="${esc(m)}" data-c="${hue(m)}">${esc(makerName(m))}</button>`).join('')}</div><div class="ref-hangar"></div>` }), out = root.querySelector('.ref-hangar');
  const draw = () => {
    const w = st.q.toLowerCase().trim(), hit = LN.frames.filter(f => (!st.maker || f.maker === st.maker) && (!st.role || (f.role || []).includes(st.role)) && (!w || [nameOf(f), ...(f.role || []), makerName(f.maker)].join(' ').toLowerCase().includes(w))); sky(st.maker || 'gear'); keep(HOME, st);
    for (const b of root.querySelectorAll('[data-maker]')) b.setAttribute('aria-pressed', String(b.dataset.maker === st.maker));
    out.innerHTML = l.map(m => [m, sorted('frames', hit.filter(f => f.maker === m))]).filter(([, g]) => g.length).map(([m, g]) => `<section class="ref-maker" data-c="${hue(m)}"><header><h2>${get('makers', m) ? `<a href="${href('makers', m)}">${esc(makerName(m))}</a>` : esc(makerName(m))}</h2>${get('makers', m)?.tagline ? `<p>${esc(get('makers', m).tagline)}</p>` : ''}</header><ul class="ref-frames">${g.map(f => { const pic = fig(f.id, { list: 'frames' }); return `<li${pic ? ' class="lit"' : ''}><a href="${HOME}/${encodeURIComponent(f.id)}">${pic}<b>${esc(nameOf(f))}</b><span>${esc((f.role || []).join(', '))}</span><small>Size ${esc(f.size)}, ${esc(f.hp)} HP, Armor ${esc(f.armor)}, Speed ${esc(f.speed)}${f.variantOf ? `. Variant of ${esc(nameOf(get('frames', f.variantOf)) || 'another frame')}` : ''}</small></a></li>`; }).join('')}</ul></section>`).join('') || empty('No frame fits that. Try another word or role.');
  };
  root.querySelector('form').addEventListener('submit', e => e.preventDefault()); root.querySelector('form').addEventListener('input', e => { st[e.target.name] = e.target.value; draw(); }); root.addEventListener('click', e => { const b = e.target.closest('[data-maker]'); if (b) { st.maker = b.dataset.maker; draw(); } }); draw();
}

const mounts = l => (l || []).map(m => `<span>${esc(m)}</span>`).join(''), cp = (w, x, words) => (w || words ? `<section class="ref-piece">${w?.name ? `<h3>${esc(w.name)}</h3>` : ''}<p class="ref-spec">${w?.kind ? `<b>${esc(actWord(w.kind))}</b>` : ''}${tagRow(w?.tags, x)}</p>${(w?.actions || []).length ? `<ul class="ref-acts">${w.actions.map(a => `<li><b>${esc(a.name)}</b> <span>${esc([actWord(a.kind), a.freq].filter(Boolean).join(', '))}</span></li>`).join('')}</ul>` : ''}${md(words || '')}</section>` : '');
const list = (l, k) => `<ul>${sorted(k, l).map(y => `<li><a href="${href(k, y.id)}">${esc(nameOf(y))}</a></li>`).join('')}</ul>`;
/** What stands on a rank of a license: [list, entry], or null for the frame itself. */
const onRank = ids => ids.map(id => (id === 'frame' ? null : get('weapons', id) ? ['weapons', get('weapons', id)] : get('systems', id) ? ['systems', get('systems', id)] : ['', { id, name: id.replace(/-/g, ' ') }]));
export function framePage(site, x, { crumbs = '' } = {}) {
  const core = x.core && typeof x.core === 'object' ? x.core : { text: x.core }, built = LN.weapons.filter(w => w.integrated === x.id).map(w => ['weapons', w]), more = LN.frames.filter(f => f.variantOf === x.id), from = get('frames', x.variantOf), odd = readings('frames', x), use = usedBy('frames', x), facts = factBox('frames', Object.fromEntries(Object.entries(x).filter(([k]) => !STATS.some(s => s[0] === k) && k !== 'maker')));
  const root = page(site, { title: nameOf(x), lede: underTitle('frames', x), crumbs, sky: x.maker || 'gear', fig: inSky('frames', x), cls: 'ref ref-frame', tools: `<a class="btn" href="${HOME}/compare?f=${encodeURIComponent(x.id)}">Compare with another</a>`, body: `
    <section class="ln-panel ref-stats"><dl>${STATS.filter(([k]) => x[k] !== undefined).map(([k, w]) => `<div><dt>${w}</dt><dd>${val(k, x[k])}</dd></div>`).join('')}</dl><p class="ref-mounts"><strong>Mounts</strong>${mounts(x.mounts)}</p></section>
    <div class="ref-two"><div>${(x.traits || []).length ? panel('Traits', x.traits.map(t => `<section class="ref-piece"><h3>${esc(t.name)}</h3>${md(x[`trait-${t.id}`] || '')}</section>`).join('')) : ''}
      ${panel(core.name ? `Core system: ${core.name}` : 'Core system', `${core.tags?.length ? tagRow(core.tags, x) : ''}<div class="ref-prose">${md(core.text || '')}</div>${cp(core.passive, x, x['core-passive'])}${core.active || x['core-active'] ? `<h3 class="ref-sub">Costs 1 Core Power</h3>${cp(core.active, x, x['core-active'])}` : ''}${built.map(([k, w]) => inFull(k, w)).join('')}`)}
      ${(x.license || []).map((ids, i) => panel(`License rank ${'I'.repeat(i + 1)}`, onRank(ids).map(e => (!e ? `<section class="ref-piece"><h3>${esc(nameOf(x))}</h3><p>The frame itself, with its traits and its core system.</p></section>` : e[0] ? inFull(...e) : `<p>${esc(e[1].name)}</p>`)).join(''))).join('')}</div>
    <aside>${painting('frames', x)}${others('frames', x)}${x.quote || x.text ? panel('', `${x.quote ? `<blockquote class="ref-quote">${md(x.quote)}</blockquote>` : ''}<div class="ref-prose">${md(x.text || '')}</div>`) : ''}${facts ? panel('', facts) : ''}${from ? panel('Variant', `<p>It’s built on the <a href="${HOME}/${encodeURIComponent(from.id)}">${esc(nameOf(from))}</a>.</p>`) : ''}${more.length ? panel('Its variants', list(more, 'frames')) : ''}${odd.length ? panel('Our readings', list(odd, 'house')) : ''}${use.map(([h, k, l]) => panel(h, list(l, k))).join('')}</aside></div>` }); return stand(root);
}

/** Two or three frames in one table. */
function compare(site, params) {
  const on = (new URLSearchParams(params || '').get('f') || '').split(',').filter(i => get('frames', i)).slice(0, 3), all = sorted('frames', LN.frames); while (on.length < 3) on.push('');
  const root = page(site, { title: 'Compare frames', lede: 'Pick two or three. The best number in a row is marked.', crumbs: crumb(HOME, 'All frames'), sky: 'gear', cls: 'ref', body: `<div class="ref-find">${on.map((id, i) => `<label><span>${['First', 'Second', 'Third'][i]} frame</span><select data-n="${i}"><option value="">None</option>${makers().map(m => `<optgroup label="${esc(makerName(m))}">${all.filter(f => f.maker === m).map(f => `<option value="${esc(f.id)}"${f.id === id ? ' selected' : ''}>${esc(nameOf(f))}</option>`).join('')}</optgroup>`).join('')}</select></label>`).join('')}</div><div class="ref-out"></div>` }), out = root.querySelector('.ref-out');
  const draw = () => {
    const l = on.map(i => get('frames', i)).filter(Boolean); keep(`${HOME}/compare`, { f: l.map(f => f.id).join() }); if (!l.length) { out.innerHTML = empty('Choose a frame above to begin.'); return; }
    const line = (w, f) => `<tr><th scope="row">${w}</th>${l.map(x => `<td>${f(x)}</td>`).join('')}</tr>`, best = k => (k === 'size' || l.length < 2 || new Set(l.map(x => x[k])).size < 2 ? NaN : Math.max(...l.map(x => Number(x[k]))));
    out.innerHTML = `<section class="ln-panel"><div class="ln-scroll" tabindex="0"><table class="ln-tab ref-vs"><thead><tr><td></td>${l.map(f => `<th scope="col" data-c="${hue(f.maker)}">${fig(f.id, { list: 'frames' })}<a href="${HOME}/${encodeURIComponent(f.id)}">${esc(nameOf(f))}</a></th>`).join('')}</tr></thead><tbody>${line('Manufacturer', f => esc(makerName(f.maker)))}${line('Role', f => esc((f.role || []).join(', ')))}${STATS.map(([k, w]) => line(w, f => (Number(f[k]) === best(k) ? `<b class="best">${val(k, f[k])}<span class="sr-only"> (best)</span></b>` : val(k, f[k])))).join('')}${line('Mounts', f => esc((f.mounts || []).join(', ')))}
      ${line('Traits', f => (f.traits || []).map(t => `<h4>${esc(t.name)}</h4>${md(f[`trait-${t.id}`] || '')}`).join(''))}${line('Core system', f => `<h4>${esc(f.core?.name || '')}</h4>${md(f['core-passive'] || '')}${md(f['core-active'] || '')}`)}${line('License', f => (f.license || []).map((r, i) => `<h4>Rank ${'I'.repeat(i + 1)}</h4><ul>${onRank(r).map(e => `<li>${!e ? 'The frame' : e[0] ? `<a href="${href(e[0], e[1].id)}">${esc(nameOf(e[1]))}</a>` : esc(e[1].name)}</li>`).join('')}</ul>`).join('') || '<p>None of its own</p>')}</tbody></table></div></section>`;
  };
  root.addEventListener('change', e => { if (e.target.dataset?.n) { on[e.target.dataset.n] = e.target.value; draw(); } }); draw();
}
