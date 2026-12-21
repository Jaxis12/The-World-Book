// The campaign tabs on the NPCs page: everybody in a campaign, with a quick link to their bubble. Only the DM has them.
//   #/npcs/in/<campaign in the story, or ready-made one>        its characters
//   #/npcs/in/<ready-made one>/<id>                              one character or place, read from the ready-made campaign
import { esc } from './statblock.js';
import { icon, say, ask, styles } from './ui.js';
import { TYPES, spot } from './itemrules.js';
import { md } from './builder.js';
import { cloud } from './cloud.js';
import { book, newId } from './items.js';
import { storyOf } from './story.js';
import { colorOf } from './storymap.js';
import { linkIndex, linkUp } from './textlinks.js';
import { dmPack, corrections } from './dm.js';
import { isDM } from './players.js';
import { planUrl } from './planmap.js';
import { creature } from './blocks.js';

const cmp = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare, many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`, plain = t => String(t || '').toLowerCase().replace(/[’']/g, '');
/** What stands after a bold label like **Wants:** in the DM's text, up to the next label. */
const label = (t, k) => { const s = (String(t || '').match(new RegExp(`\\*\\*${k}:?\\*\\*:?[ \\t]*(.*?)(?=\\s*\\*\\*[^*]{2,40}:\\*\\*|\\n|$)`, 'i'))?.[1] || '').replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2').replace(/\*/g, '').trim(); return s && s[0].toUpperCase() + s.slice(1); };
const cut = (t, n) => (t.length > n ? `${t.slice(0, n).replace(/\s+\S*$/, '')}…` : t);

/** Every campaign with characters: the DM's own first, then the ready-made ones that aren't set up. Null for anybody but the DM. */
async function casts(site) {
  if (!isDM()) return null; await book.ready(); if (book.seq < 0 && cloud.available()) await Promise.race([book.fresh(0), new Promise(r => setTimeout(r, 6000))]); const S = storyOf(site), out = []; let made = []; if (cloud.on()) { const get = cloud.fresh(60000); if (!cloud.mine().some(p => p.id === 'dm-people')) await Promise.race([get, new Promise(r => setTimeout(r, 5000))]); }
  try { made = (await dmPack('dm-people'))?.campaigns || []; } catch { /* offline: only their own */ }
  for (const c of S.camps) {
    const all = [...S.where].filter(([, w]) => w === c.id).map(([k]) => S.all.get(k)).filter(x => x?.kind === 'b'), path = b => { const p = []; for (let u = S.all.get(b.up); u?.kind === 'b' && p.length < 20; u = S.all.get(u.up)) p.unshift(u.d.name); return p; }, from = made.find(m => m.slug === c.from), known = new Map(from?.people.map(p => [plain(p.n), p]) || []);
    const people = all.filter(b => b.d.type === 'person').map(b => ({ id: b.id, href: `#/story/b/${b.id}`, n: b.d.name, aka: b.d.aka, at: path(b), l: cut(label(b.d.secret, 'Who') || b.d.text.split('\n')[0], 220), w: cut(label(b.d.secret, 'Wants'), 160), ref: known.get(plain(b.d.name))?.ref || creature(site.DB, b.d.name)?.slug || creature(site.DB, label(b.d.secret, 'Stats').replace(/[.,;(].*$/, ''))?.slug || '', color: colorOf(b.d), see: b.see !== 'none' })), here = new Set(people.map(p => plain(p.n)));
    if (all.length || c.id) out.push({ key: c.id || 'first', name: c.name || 'The first campaign', own: c, people, from, lacks: from ? from.people.filter(p => !here.has(plain(p.n))).length : 0 });
  }
  for (const m of made) if (!out.some(c => c.from === m)) out.push({ key: m.slug, name: m.name, levels: m.levels, ready: true, people: m.people.map(p => ({ ...p, href: `#/npcs/in/${m.slug}/${p.id}`, color: colorOf({ type: 'person', color: p.c }) })) }); return { S, list: out };
}
const tabsHtml = (list, on) => { const tab = (href, n, k, x = '') => `<a href="${href}"${k === on ? ' class="on" aria-current="page"' : ''}>${esc(n)}${x === '' ? '' : ` <small>${x}</small>`}</a>`, own = list.filter(c => !c.ready), made = list.filter(c => c.ready); return `<nav class="np-tabs" aria-label="Whose characters">${tab('#/npcs', 'The rules’ NPCs', '')}${own.length ? `<span>Your campaigns</span><div>${own.map(c => tab(`#/npcs/in/${c.key}`, c.name, c.key, c.people.length)).join('')}</div>` : ''}${made.length ? `<span>Ready-made campaigns</span><div>${made.map(c => tab(`#/npcs/in/${c.key}`, c.name, c.key, c.people.length)).join('')}</div>` : ''}</nav>`; };
/** Puts the tabs above the ordinary list of NPCs, if this is the DM. */
export async function npcTabs(host, site) { const got = await casts(site).catch(() => null); if (!got?.list.length || !host.isConnected) return; await styles(); if (host.isConnected) host.innerHTML = tabsHtml(got.list, ''); }

export async function peopleRoute(parts, params, site) {
  const { view, setTitle } = site, here = location.hash; view.innerHTML = '<p class="loading">Getting the characters…</p>'; const got = await casts(site).catch(() => null); if (location.hash !== here) return;
  if (!got) { location.replace('#/npcs'); return; } await styles(); const c = got.list.find(x => x.key === parts[0]) || got.list.find(x => x.from?.slug === parts[0]); if (parts[1]) return entry(got.S, parts[0], parts[1], c, site); if (!c) { location.replace('#/npcs'); return; } if (location.hash !== here) return; setTitle(`${c.name}: characters`);
  view.innerHTML = `<section class="page np"><h1>NPCs</h1>${tabsHtml(got.list, c.key)}
    <p class="np-top">${c.own ? `<a class="btn small" href="${c.people[0] ? '#/story' : '#/story/campaigns'}" data-map>${icon('map')} Open the map</a>` : `<span class="hint">Levels ${c.levels.join(' to ')}. Not set up yet, so a name opens its entry in the ready-made campaign.</span> <a class="btn small" href="#/story/campaigns">Set it up</a>`}</p>
    ${c.from ? `<p class="np-new" hidden></p>` : ''}
    <form class="filters" autocomplete="off"><input type="search" name="q" placeholder="Name, job, place or wish…" aria-label="Search"><select name="at" aria-label="Where"><option value="">Anywhere</option>${[...new Set(c.people.map(p => p.at[0] || ''))].sort(cmp).map(a => `<option value="${esc(a || '-')}">${esc(a || 'On the front')}</option>`).join('')}</select><select name="sort" aria-label="Order"><option value="at">By place</option><option value="name">A–Z</option></select>${c.people.some(p => p.ref) ? '<label class="check"><input type="checkbox" name="ref" value="1"> Has a stat block</label>' : ''}${c.own ? '<label class="check"><input type="checkbox" name="see" value="1"> Players know them</label>' : ''}</form>
    <p class="count"></p><div class="np-list"></div></section>`;
  { const on = view.querySelector('.np-tabs .on'); if (on?.parentElement.tagName === 'DIV') on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.offsetLeft - 16; }
  const form = view.querySelector('form'), box = view.querySelector('.np-list'); for (const [k, v] of params) { const el = form.elements[k]; if (el) { if (el.type === 'checkbox') el.checked = v === '1'; else el.value = v; } }
  view.querySelector('[data-map]')?.addEventListener('click', () => got.S.setCamp(c.own.id));
  const row = p => `<li style="--c:${p.color}"><a class="np-who" href="${p.href}"><b>${esc(p.n)}</b>${p.aka ? ` <small>${esc(p.aka)}</small>` : ''}<span>${esc(p.l || '')}</span>${p.w ? `<span class="np-w"><b>Wants</b> ${esc(p.w)}</span>` : ''}</a><p>${form.elements.sort.value === 'name' && p.at.length ? `<span class="hint">${esc(p.at.slice(-2).join(' › '))}</span>` : p.at.length > 1 ? `<span class="hint">${esc(p.at.slice(1).join(' › '))}</span>` : ''}${p.see ? '<span class="hint">Players know them</span>' : ''}${p.ref && site.DB.bySlug[p.ref] ? `<a href="#/m/${p.ref}">Stats: ${esc(site.DB.bySlug[p.ref].name)}</a>` : ''}</p></li>`;
  const draw = () => {
    const f = new FormData(form), words = plain(f.get('q')).split(/\s+/).filter(Boolean), at = f.get('at'), rows = c.people.filter(p => { const hay = plain(`${p.n} ${p.aka || ''} ${p.l} ${p.w || ''} ${p.at.join(' ')}`); return words.every(w => hay.includes(w)) && (!at || (p.at[0] || '-') === at) && (!f.get('ref') || p.ref) && (!f.get('see') || p.see); }).sort((a, b) => cmp(a.n, b.n));
    const qs = new URLSearchParams([...f].filter(([k, v]) => v !== '' && !(k === 'sort' && v === 'at'))); history.replaceState(null, '', `#/npcs/in/${c.key}${qs.toString() ? `?${qs}` : ''}`); view.querySelector('.count').textContent = many(rows.length, 'character');
    if (f.get('sort') === 'name') { box.innerHTML = `<ul>${rows.map(row).join('')}</ul>`; } else { const by = new Map(); for (const p of rows) { const k = p.at[0] || ''; if (!by.has(k)) by.set(k, []); by.get(k).push(p); } box.innerHTML = [...by].sort((a, b) => (!a[0] ? -1 : !b[0] ? 1 : cmp(a[0], b[0]))).map(([k, l]) => `<h2>${esc(k || 'All over the campaign')} <small>${l.length}</small></h2><ul>${l.map(row).join('')}</ul>`).join(''); }
    if (!rows.length) box.innerHTML = `<p class="hint">${c.people.length ? 'Nobody matches. Try fewer filters.' : 'Nobody yet. Every bubble of the kind “person” shows up here.'}</p>`;
  };
  form.addEventListener('input', draw); form.addEventListener('submit', e => e.preventDefault()); draw(); if (c.from) news(got.S, c, view.querySelector('.np-new'), () => peopleRoute(parts, params, site));
}

/** Says when the ready-made campaign has been corrected or completed since this one was set up, and brings that in. */
export async function news(S, c, host, after) {
  let C; try { C = await dmPack(`dm-camp-${c.from.slug || c.from}`); } catch { return; } const id = c.own?.id || c.id, camp = S.book.get(id); if (!C || !camp || !host?.isConnected) return; const n = corrections(C, S.book.map, camp); if (!n.add.length && !n.change.length && !n.boards) return;
  host.hidden = false; host.innerHTML = `${icon('undo')} The ready-made version was checked and completed after you set this up: ${[n.add.length && many(n.add.length, 'new bubble'), n.change.length && `${many(n.change.length, 'bubble')} corrected`, n.boards && `${many(n.boards, 'board note or map', 'board notes and maps')}`].filter(Boolean).join(', ')}. <button type="button" class="btn small" data-news>Look and bring in</button>`;
  host.querySelector('[data-news]').onclick = async () => {
    const some = (t, l) => (l.length ? `<details><summary>${t}: ${l.length}</summary><p>${l.map(esc).join(', ')}</p></details>` : ''); if (!await ask('Bring in what’s new?', `<p>Everything stays where it is, and new bubbles are hidden from players until you show them.</p>${some('New', n.add)}${some('Corrected', n.change)}${some('You changed these yourself, so they stay as they are', n.kept)}${some('No longer in the ready-made version. They stay, so look whether you still want them', n.over)}<p class="hint">You can undo it all in one go.</p>`, { yes: 'Bring it in' })) return;
    S.book.put(corrections(C, S.book.map, S.book.get(id)).items); S.refresh(); say(`Brought in ${many(n.add.length + n.change.length, 'bubble')}.`, 'Undo', () => { S.undo(); after(); }); after();
  };
}

/** One entry of a ready-made campaign, to read without setting it up. */
async function entry(S, slug, id, c, site) {
  const { view, setTitle } = site, here = location.hash; let C = null; try { C = await dmPack(`dm-camp-${slug}`); } catch { /* below */ } if (location.hash !== here) return; const b = C?.bubbles.find(x => x.id === id); if (!b) { view.innerHTML = `<section class="page np"><h1>${C ? 'Not here' : 'No connection'}</h1><p>${C ? 'That entry isn’t in this campaign.' : 'This campaign couldn’t be opened.'} <a href="#/npcs">All NPCs</a></p></section>`; return; }
  const at = new Map(C.bubbles.map(x => [x.id, x])), path = []; for (let u = at.get(b.up); u; u = at.get(u.up)) path.unshift(u); const kids = C.bubbles.filter(x => x.up === id), ties = C.strings.filter(s => s.a === id || s.b === id), loot = C.items.filter(i => i.where?.includes(id)), maps = C.maps.filter(m => m.up === id), link = x => `<a href="#/npcs/in/${slug}/${x.id}">${esc(x.name)}</a>`, back = c && !c.ready ? c.key : slug; setTitle(b.name);
  const foe = x => { const m = site.DB.bySlug[x.ref]; return `<li>${x.n || 1} × ${m ? `<a href="#/m/${x.ref}">${esc(x.name || m.name)}</a>` : esc(x.name || '?')}${x.hp ? ` <span class="hint">HP ${x.hp}</span>` : ''}</li>`; }, part = (h, t, cls = '') => (t ? `<section class="${cls}"><h2>${h}</h2><div class="rich">${md(t)}</div></section>` : ''), target = [...S.camps].map(k => `<option value="${k.id}"${k.id === S.camp ? ' selected' : ''}>${esc(k.name || 'The first campaign')}</option>`).join('');
  view.innerHTML = `<section class="page np np-one"><nav class="crumbs"><a href="#/npcs">NPCs</a> › <a href="#/npcs/in/${back}">${esc(C.name)}</a>${path.map(p => ` › ${link(p)}`).join('')}</nav><h1>${esc(b.name)}</h1><p class="hint">${esc([TYPES[b.type], b.aka && `also ${b.aka}`, ...(b.tags || [])].filter(Boolean).join(' · '))}</p>
    <p><button type="button" class="btn small" data-take>${icon('plus')} Put a copy in one of my campaigns</button></p>
    ${part('Read aloud', b.read, 'read')}${part('What players may know', b.text)}${part('Only you', b.secret, 'secret')}
    ${(b.fights || []).map(f => `<section><h2>${icon('swords')} ${esc(f.name || 'A fight')}</h2><ul>${f.foes.map(foe).join('')}</ul>${f.note ? `<div class="rich">${md(f.note)}</div>` : ''}</section>`).join('')}
    ${loot.length ? `<section><h2>Items</h2><ul>${loot.map(i => `<li><b>${esc(i.name)}</b> ${esc(i.how || '')}</li>`).join('')}</ul></section>` : ''}${maps.map(m => `<section><h2>${esc(m.title)}</h2><img class="np-map" alt="Map of ${esc(m.title)}" src="${planUrl(m)}">${m.note ? `<div class="rich">${md(m.note)}</div>` : ''}</section>`).join('')}
    ${ties.length ? `<section><h2>Strings</h2><ul>${ties.map(s => (s.a === id ? `<li>${esc(s.label || 'tied to')} ${at.has(s.b) ? link(at.get(s.b)) : ''}</li>` : `<li>${at.has(s.a) ? link(at.get(s.a)) : ''} ${esc(s.label || 'is tied to')} this</li>`)).join('')}</ul></section>` : ''}${kids.length ? `<section><h2>Inside</h2><p>${kids.sort((x, y) => cmp(x.name, y.name)).map(link).join(', ')}</p></section>` : ''}</section>`;
  const index = linkIndex(C.bubbles.map(x => ({ id: x.id, d: { name: x.name, aka: x.aka || '' } }))); for (const r of view.querySelectorAll('.rich')) { linkUp(r, index, { self: id, creature: n => { const m = site.DB.list.find(x => plain(x.name) === plain(n)); return m ? `#/m/${m.slug}` : ''; } }); for (const a of r.querySelectorAll('a[data-wl]')) { a.href = `#/npcs/in/${slug}/${a.dataset.wl}`; delete a.dataset.wl; } }
  view.querySelector('[data-take]').onclick = async () => {
    const f = await ask(`A copy of ${b.name}`, `<label>In <select name="camp">${target}</select></label><p class="hint">It goes on the front of that campaign’s map, hidden from players. You can drag it anywhere.</p>`, { yes: 'Put it there' }); if (!f) return; S.setCamp(f.get('camp')); const nid = newId(), sibs = (S.kids.get('') || []).map(x => x.d);
    S.put({ id: nid, kind: 'b', up: '', see: 'none', d: { type: b.type, name: b.name, aka: b.aka, tags: b.tags, color: b.color, text: b.text, secret: b.secret, read: b.read, fights: b.fights, loot: loot.map(i => ({ name: i.name, kind: i.kind, rarity: i.rarity, ref: i.ref, d: i.d, how: i.how })), ...spot(sibs, false) } }); S.refresh(); say(`${b.name} is in ${S.title || 'your campaign'}.`, 'Open it', () => S.go(nid));
  };
}
