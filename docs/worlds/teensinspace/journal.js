// The journal: every bubble, note and pin in one list, sorted by what you're looking for.
import { esc } from '../../js/shared/text.js';
import { TYPES, COLORS, tagList } from '../../js/shared/savedrules.js';
import { icon, btn, menu, ask, say } from '../../js/shared/ui.js';
import { colorOf } from './map.js';
import { PINS, LIGHT } from './board.js';

const cmp = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare, bare = t => t.replace(/^\s*- /gm, '· ').replace(/[*_#]|\[\[|\]\]/g, '').replace(/\s+/g, ' ').trim();
const BY = { place: 'Where it is', link: 'How it’s connected', kind: 'Kind', tag: 'Tag', when: 'When it happened', color: 'Colour', see: 'Who can see it', name: 'A to Z', new: 'Newest first' };
const MANY = 300;

export function journalView(S, host, params) {
  const at = Object.fromEntries(['q', 'kind', 'about', 'tag', 'color', 'by'].map(k => [k, params.get(k) || ''])); let more = false, dead = false;
  host.innerHTML = `<div class="jr-top"><p class="lede small">Everything in the story, sorted the way you need it right now.</p>${S.edit ? `<button type="button" class="btn primary" data-do="write">${icon('edit')} Write an entry</button>` : ''}</div>
    <form class="filters jr-form" autocomplete="off"><input type="search" name="q" placeholder="Search everything…" aria-label="Search">
      <label>About <select name="about"></select></label><label>Show <select name="kind"></select></label><label>Tag <select name="tag"></select></label><label>Colour <select name="color"></select></label><label>Group by <select name="by"></select></label>
      <button type="button" class="linklike" data-do="clear" hidden>Clear</button></form><p class="count" role="status"></p><div class="jr-list"></div>`;
  const $ = s => host.querySelector(s), form = $('form'), opt = (v, n, on) => `<option value="${esc(v)}" ${v === on ? 'selected' : ''}>${esc(n)}</option>`;
  const all = () => [...S.items.values()].filter(i => i.kind === 'b' || i.kind === 'p'), kindOf = i => (i.kind === 'b' ? i.d.type : `p-${i.d.t}`), kindName = k => TYPES[k] || PINS[k.slice(2)];
  function choices() {
    const items = all(), kinds = new Set(items.map(kindOf)), used = new Set(items.map(i => i.d.color).filter(Boolean));
    form.about.innerHTML = opt('', 'Anything', at.about) + S.tree(); form.about.value = S.by.has(at.about) ? at.about : ''; at.about = form.about.value;
    form.kind.innerHTML = opt('', 'Everything', at.kind) + opt('bubbles', 'All bubbles', at.kind) + opt('pins', 'Everything pinned', at.kind) + `<optgroup label="Bubbles">${Object.keys(TYPES).filter(k => kinds.has(k)).map(k => opt(k, TYPES[k], at.kind)).join('')}</optgroup><optgroup label="Pinned">${Object.keys(PINS).filter(k => kinds.has(`p-${k}`)).map(k => opt(`p-${k}`, PINS[k], at.kind)).join('')}</optgroup>`;
    form.tag.innerHTML = opt('', 'Any', at.tag) + S.tags().map(t => opt(t, t, at.tag)).join(''); form.color.innerHTML = opt('', 'Any', at.color) + Object.keys(COLORS).filter(c => used.has(c)).map(c => opt(c, S.names[c] || c[0].toUpperCase() + c.slice(1), at.color)).join('');
    const by = at.by || (at.about ? 'link' : 'place'); form.by.innerHTML = Object.entries(BY).filter(([k]) => (k !== 'link' || at.about) && (k !== 'see' || S.edit)).map(([k, n]) => opt(k, n, by)).join(''); form.q.value = at.q;
  }
  const path = up => { const out = []; while (up && up !== '~' && S.by.has(up)) { out.unshift(S.by.get(up).d.name); up = S.by.get(up).up; } return out; };
  const textOf = i => (i.kind === 'b' ? [i.d.text, i.d.secret] : [i.d.text, ...(i.d.items || []).map(x => x.t), i.d.line, ...(i.d.marks || []).map(m => m.label)]).filter(Boolean).join(' ');
  /** How each thing is connected to one bubble: a map from id to why. */
  function connected(id) {
    const out = new Map([[id, 'This bubble']]), add = (x, why) => { if (x && !out.has(x)) out.set(x, why); }, inside = S.below(id), pinned = u => (S.pins.get(u) || []);
    for (const p of pinned(id)) add(p.id, 'Pinned on its board'); for (const t of S.strings) { const o = t.d.a === id ? t.d.b : t.d.b === id ? t.d.a : ''; if (o) add(o, 'Tied to it with a string'); }
    for (const k of inside) add(k.id, 'Inside it'); for (const k of inside) for (const p of pinned(k.id)) add(p.id, 'Pinned on something inside it'); for (const { it } of S.mentions().get(id) || []) add(it.id, 'Mentions it');
    for (const i of S.items.values()) if (i.kind === 'p' && (i.d.to === id || i.d.marks?.some(m => m.to === id))) add(i.id, 'Mentions it'); return out;
  }
  function draw() {
    if (dead) return; const by = form.by.value || 'place', words = at.q.toLowerCase().split(/\s+/).filter(Boolean), why = at.about ? connected(at.about) : null;
    const hay = i => `${S.nameOf(i)} ${i.d.aka || ''} ${textOf(i)} ${i.d.tags.join(' ')} ${i.d.when} ${kindName(kindOf(i))}`.toLowerCase();
    const rows = all().filter(i => (!why || why.has(i.id)) && (!at.kind || (at.kind === 'bubbles' ? i.kind === 'b' : at.kind === 'pins' ? i.kind === 'p' : kindOf(i) === at.kind)) && (!at.tag || i.d.tags.some(t => t.toLowerCase() === at.tag.toLowerCase())) && (!at.color || i.d.color === at.color) && (!words.length || words.every(w => hay(i).includes(w))));
    const last = '￿', WHY = ['This bubble', 'Pinned on its board', 'Tied to it with a string', 'Inside it', 'Pinned on something inside it', 'Mentions it'], home = i => (i.kind === 'b' ? [...path(i.up), i.d.name] : i.up === '~' ? ['Loose notes'] : i.up ? path(i.up) : ['Front board']);
    const key = { place: i => [home(i).join(' › ')], link: i => [why?.get(i.id) || ''], kind: i => [kindName(kindOf(i))], tag: i => (i.d.tags.length ? i.d.tags : [last]), when: i => [i.d.when || last], color: i => [i.d.color || last], see: i => [S.can(i) ? S.who(i) : `From ${S.whose(i.owner)}`], name: i => [S.nameOf(i)[0].toUpperCase()], new: i => [day(i.changed)] }[by];
    const groups = new Map(); for (const i of rows) for (const k of key(i)) { const g = [...groups.keys()].find(x => x.toLowerCase() === k.toLowerCase()) ?? k; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(i); }
    const newest = g => Math.max(...groups.get(g).map(i => i.changed)), order = { link: (a, b) => WHY.indexOf(a) - WHY.indexOf(b), color: (a, b) => (a === last) - (b === last) || Object.keys(COLORS).indexOf(a) - Object.keys(COLORS).indexOf(b), new: (a, b) => newest(b) - newest(a) }[by] || ((a, b) => (a === last) - (b === last) || cmp(a, b)), keys = [...groups.keys()].sort(order);
    const title = k => (k === last ? { tag: 'No tag', when: 'No date', color: 'No colour' }[by] : by === 'color' ? `<i class="bd-dot" style="--c:${COLORS[k]}"></i>${esc(S.names[k] || k[0].toUpperCase() + k.slice(1))}` : esc(k)); let n = 0;
    $('.jr-list').innerHTML = keys.map(k => { if (!more && n >= MANY) return ''; const list = groups.get(k).sort((a, b) => (by === 'new' ? b.changed - a.changed : (by === 'place' ? (b.kind === 'b') - (a.kind === 'b') : 0) || cmp(S.nameOf(a), S.nameOf(b)))); n += list.length; return `<section><h2>${title(k)} <small>${list.length}</small></h2><div class="jr-cards">${list.map(i => card(i, by)).join('')}</div></section>`; }).join('') || `<p class="none">${all().length ? 'Nothing matches. Try fewer filters.' : 'Nothing is written yet.'}</p>`;
    if (!more && n < [...groups.values()].reduce((a, g) => a + g.length, 0)) $('.jr-list').insertAdjacentHTML('beforeend', '<p><button type="button" class="btn" data-do="more">Show the rest</button></p>');
    $('.count').textContent = `${rows.length} ${rows.length === 1 ? 'thing' : 'things'}`; $('[data-do=clear]').hidden = !Object.entries(at).some(([k, v]) => v && k !== 'by');
    for (const img of host.querySelectorAll('.jr-list img[data-pic]')) { const u = S.pic(img.dataset.pic, v => { if (v) img.src = v; else img.remove(); }); if (u) img.src = u; }
    for (const c of host.querySelectorAll('.jr-card')) { const t = c.querySelector('.jr-text'); if (t) S.linked(t, c.dataset.id); }
    const ws = words.filter(w => w.length > 1); if (ws.length) for (const p of host.querySelectorAll('.jr-text')) p.innerHTML = p.innerHTML.replace(new RegExp(`(${ws.map(w => esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![^<&]*[>;])`, 'gi'), '<mark>$1</mark>');
  }
  const day = t => { const d = Math.floor((new Date().setHours(24, 0, 0, 0) - t) / 864e5); return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? 'This week' : d < 31 ? 'This month' : new Date(t).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); };
  function card(i, by) {
    const snip = s => { const t = bare(s), w = at.q.toLowerCase().split(/\s+/).find(x => x.length > 1 && t.toLowerCase().includes(x)), from = w ? Math.max(0, t.toLowerCase().indexOf(w) - 60) : 0; return `${from ? '…' : ''}${t.slice(from, from + 190)}${t.length > from + 190 ? '…' : ''}`; };
    const cut = snip(i.kind === 'b' ? i.d.text || '' : textOf(i)), own = i.kind === 'b' && i.d.secret ? snip(i.d.secret) : '', pic = i.d.pic || i.d.face, home = i.kind === 'b' ? path(i.up) : i.up === '~' ? ['Loose note'] : i.up ? path(i.up) : ['Front board'];
    const go = `href="${S.hrefOf(i)}"`, plain = i.d.t === 'note' && !i.d.title && cut;
    return `<div data-id="${i.id}" class="jr-card${i.kind === 'p' ? ' pinned' : ''}${S.can(i) && i.see === 'none' && S.edit ? ' secret' : ''}" style="--c:${i.kind === 'b' ? colorOf(i.d) : COLORS[i.d.color] || LIGHT}">${pic ? `<img alt="" data-pic="${pic}">` : ''}${plain ? `<a class="jr-go" ${go} aria-label="${esc(S.nameOf(i))}"></a>` : `<b><a class="jr-go" ${go}>${esc(S.nameOf(i))}</a></b>`}<small>${[by !== 'kind' && kindName(kindOf(i)), by !== 'place' && home.join(' › '), by !== 'when' && i.d.when, i.owner !== S.me && `from ${S.whose(i.owner)}`].filter(Boolean).map(esc).join(' · ')}</small>${cut ? `<span class="jr-text">${esc(cut)}</span>` : ''}${own ? `<span class="jr-own"><b>Only you see this:</b> <span class="jr-text">${esc(own)}</span></span>` : ''}${i.d.tags.length && by !== 'tag' ? `<span class="jr-tags">${i.d.tags.map(x => `<span class="tag">${esc(x)}</span>`).join(' ')}</span>` : ''}</div>`;
  }
  const address = () => history.replaceState(null, '', S.journal(Object.fromEntries(Object.entries(at).filter(([, v]) => v))));
  form.addEventListener('input', e => { const was = at.about; at[e.target.name] = e.target.value; if (at.about !== was) { at.by = ''; choices(); } more = false; address(); draw(); }); form.addEventListener('submit', e => e.preventDefault());
  host.addEventListener('click', async e => {
    const d = e.target.closest('button')?.dataset.do; if (d === 'more') { more = true; draw(); } if (d === 'clear') { for (const k in at) at[k] = ''; choices(); address(); draw(); }
    if (d === 'write') {
      const f = await ask('A journal entry', `<label>Title <input name="title" maxlength="120" placeholder="Session 5: the mill" autofocus></label><label>What happened <textarea name="text" rows="8" maxlength="20000" placeholder="Names of bubbles turn into links."></textarea></label>${S.tagBox({ tags: at.tag ? [at.tag] : [], when: '' })}<label>Goes on <select name="up"><option value="">The front board</option>${S.tree()}</select></label>${S.colorBox('yellow', false)}${S.seeBox('none')}`, { yes: 'Save it', wide: true, ready: x => { x.elements.up.value = at.about; S.wireSee(x); S.wireColor(x); S.wireTags(x); } });
      if (!f || (!String(f.get('text')).trim() && !String(f.get('title')).trim())) return; const up = f.get('up'), id = S.newPin(up, 'note', { title: String(f.get('title')).trim(), text: String(f.get('text')).trim(), tags: tagList(f.get('tags')), when: String(f.get('when')).trim(), color: f.get('color'), w: 300, ...S.freePlace(up) }), see = S.readSee(f); if (see !== 'none') S.book.put({ id, see }, { undo: false });
      say('Saved. It’s also on the board.', 'Open the board', () => { location.hash = S.hrefOf(S.items.get(id)); });
    }
  });
  choices(); draw();
  return { refresh() { if (document.activeElement?.closest?.('.jr-form select')) return; choices(); draw(); }, busy: () => false, end() { dead = true; } };
}
