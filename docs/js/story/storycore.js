// The story as the person looking at it sees it, and everything you can do to it. The map, the boards and the journal all work through this.
import { esc, crText } from '../../worlds/dnd/monsters/statblock.js';
import { md } from '../../worlds/dnd/characters/builder.js';
import { newId } from '../shared/saved.js';
import { viewAs, rolesOf, spot, TYPES, COLORS, PINS, tagList, webLink, tidySee } from '../shared/savedrules.js';
import { linkIndex, linkUp, mentions } from '../shared/textlinks.js';
import { team } from '../together/keep.js';
import { ask, say, dots, icon, gestures, shrink } from '../shared/ui.js';
import { store, bookRules, playing, heldTo } from '../../worlds/dnd/characters/players.js';
import { ribbon } from '../shared/marks.js';
import { slug } from '../../worlds/dnd/spells/spells.js';
import { cloud } from '../shared/cloud.js';
import { planUrl, areaAt } from './planmap.js';
import { tableLink } from './dm.js';
import { player } from '../shared/music.js';

const lost = new Map(), cmp = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare;
const CAMP = 'worldbook.campaign.v1', mind = { get: () => { try { return localStorage.getItem(CAMP); } catch { return null; } }, set: v => { try { localStorage.setItem(CAMP, v); } catch { /* it just won't be remembered */ } } };      // the campaign that was open last
const opt = (v, n, on) => `<option value="${esc(v)}" ${v === on ? 'selected' : ''}>${esc(n)}</option>`;

/** Which campaign opens next time. */
export const pickCampaign = id => mind.set(id);

export class Story {
  /** book: where the items are. players: [{id, name}]. as: whose eyes to see it through. */
  constructor(book, site, players, as) {
    Object.assign(this, { book, DB: site.DB, thumb: site.thumb, players, me: book.me(), as: as ?? book.me(), cams: {}, jump: '', typed: new Set(), base: book.demo ? '#/story/example' : '#/story', R: null });
    this.dm = this.me === 0; this.edit = this.as === this.me; this.page = null; this.camp = this.book.demo ? '' : mind.get() || ''; this.chosen = this.book.demo || mind.get() !== null; this.refresh();
  }
  /** Work out again what can be seen. */
  refresh() {
    const roles = rolesOf(this.book.map.values(), this.me); this.runs = roles.dmOf; this.sits = roles.seat;
    let list = viewAs(this.book.map.values(), this.as); this.all = new Map(list.map(i => [i.id, i])); this.findCamps(list); this.dm = this.me === 0 ? !this.sits.has(this.camp) : this.runs.has(this.camp);      // a player the DM elected runs their campaign as its DM; the DM who sits in one plays it
    // Only this campaign. Its front level is '' in here, whatever its id: put() turns that back.
    list = list.filter(i => (i.kind === 'b' || (i.kind === 'p' && i.up !== '~') ? this.where.get(i.id) === this.camp : i.kind === 'r' ? i.up === this.camp : i.kind !== 's' || (this.where.get(i.d.a) === this.camp && this.where.get(i.d.b) === this.camp))); if (this.camp) for (const i of list) if (i.up === this.camp) i.up = '';
    this.items = new Map(list.map(i => [i.id, i])); this.by = new Map(); this.kids = new Map(); this.pins = new Map(); this.strings = []; this.notes = [];
    const into = (m, k, v) => { if (m.has(k)) m.get(k).push(v); else m.set(k, [v]); };
    for (const it of list) { if (it.kind === 'b') { if (!it.d.name) it.d.name = 'No name'; this.by.set(it.id, it); into(this.kids, it.up, it); } else if (it.kind === 's') this.strings.push(it); }
    for (const it of list) if (it.kind === 'p') { if (it.up === '~') this.notes.push(it); else into(this.pins, it.up, it); }
    const key = list.find(i => i.kind === 'k' && i.owner === this.as); this.names = key?.d.names || {}; this.title = this.camps.find(c => c.id === this.camp)?.name || ''; this.index = linkIndex(this.by.values()); this.said = null;
  }
  /** The campaigns this person is in, and which one each thing belongs to. The first one ('') is left out when it's empty and there are others. */
  findCamps(list) {
    this.where = new Map(); const find = id => { const path = []; let at = id; while (this.all.get(at)?.kind === 'b' && !this.where.has(at)) { path.push(at); at = this.all.get(at).up; } const w = this.where.has(at) ? this.where.get(at) : at || ''; for (const p of path) this.where.set(p, w); return w; };
    for (const i of list) if (i.kind === 'b') find(i.id); for (const i of list) if (i.kind === 'p' && i.up !== '~') this.where.set(i.id, i.up ? this.where.get(i.up) ?? i.up : '');
    const k = list.find(i => i.kind === 'k' && i.owner === 0), own = list.filter(i => i.kind === 'g').sort((a, b) => a.d.over - b.d.over || a.d.made - b.d.made || cmp(a.d.name, b.d.name)).map(i => ({ id: i.id, name: i.d.name, who: i.d.who, over: i.d.over, from: i.d.from, lv: i.d.lv || 0, by: i.d.by || 0, dm: i.d.dm || 0, seat: !!i.d.seat }));
    const out = this.as !== 0 && Array.isArray(k?.d.who) && !k.d.who.includes(this.as), used = [...this.where.values()].includes('');
    this.camps = [...(!own.length || (used && !out) ? [{ id: '', name: k?.d.title || '', who: k?.d.who ?? null, lv: k?.d.lv || 0 }] : []), ...own]; if (!this.camps.some(c => c.id === this.camp)) this.camp = this.camps[0].id;
    const who = this.camps.find(c => c.id === this.camp).who; this.members = who ? this.players.filter(p => who.includes(p.id)) : this.players;
  }
  setCamp(id) { this.flush(); this.camp = id; this.chosen = true; if (!this.book.demo) mind.set(id); this.cams = {}; this.refresh(); }
  /** The characters who play in a campaign: the ones put in it, or the ones not put in any. */
  party(camp = this.camp) {
    const c = this.camps.find(x => x.id === camp), who = c?.who, key = camp || 'main', all = store.all().map(ch => ({ ch, owner: cloud.get(ch.id)?.owner ?? this.me })).filter(x => !x.ch.legend && (this.dm ? x.owner && (!who || who.includes(x.owner)) : x.owner === this.me)), at = all.filter(x => x.ch.camp === key);
    return [...at, ...all.filter(x => !x.ch.camp && !at.some(y => y.owner === x.owner))].map(x => ({ ...x, ch: heldTo(x.ch, c?.lv) }));      // at the campaign's level, if it has one
  }
  /** The bubble in this campaign where players look each other up: the DM's, if there is one this person can see. */
  partyBubble() { return this.book.demo ? null : [...this.by.values()].find(b => this.dmsOwn(b) && b.d.party) || null; }
  /** Whether this is the DM's, also when a player runs the campaign (then it comes as theirs). */
  dmsOwn(it) { return !!it && (it.owner === 0 || (it.owner === this.me && this.runs?.has(this.camp))); }
  can(it) { return !!it && this.edit && it.owner === this.me; }
  whose(owner) { return owner === 0 || owner === -1 ? 'the DM' : this.players.find(p => p.id === owner)?.name || this.book.names[owner] || 'another player'; }
  who(it) { const s = it.see; if (s === 'all') return 'Everyone'; if (s === 'dm') return 'You and the DM'; return Array.isArray(s) && s.length ? `Only ${s.map(id => this.whose(id)).join(', ')}` : 'Only you'; }
  hiddenBy(b) { return b.see === 'none' && b.owner === this.me ? b : null; }

  // ---- addresses
  href(id = '', at = '') { return id ? `${this.base}/b/${id}` : at ? `${this.base}?at=${at}` : this.base; }
  journal(p = {}) { const q = new URLSearchParams(p).toString(); return `${this.base}/journal${q ? `?${q}` : ''}`; }
  hrefOf(it) { return it.kind === 'b' ? this.href(it.id) : it.up === '~' ? (this.book.demo ? this.base : `#/mine/notes/${it.id}`) : `${it.up ? this.href(it.up) : `${this.base}/front`}?pin=${it.id}`; }
  go(id) { location.hash = this.href(id); }
  nameOf(it) {
    if (it.kind === 'b') return it.d.name; const d = it.d; if (d.title) return d.title;
    if (d.t === 'creature') return this.DB.bySlug[d.ref]?.name || 'A creature'; if (d.t === 'spell') return this.spell(d.ref)?.n || d.ref; if (d.t === 'sheet') return store.get(d.char)?.name || 'A character'; if (d.t === 'bubble') return this.by.get(d.to)?.d.name || 'A bubble';
    const t = (d.text || d.items?.[0]?.t || '').replace(/[*_#]|\[\[|\]\]/g, '').split('\n').find(x => x.trim()) || ''; return t ? (t.length > 42 ? `${t.slice(0, 40).trim()}…` : t) : PINS[d.t];
  }

  // ---- changing things. once: an object kept during one edit, so one Undo takes it all back.
  put(x, once) { this.book.put(this.camp ? [x].flat().map(i => ((i.up === '' || i.up === undefined && !this.book.get(i.id)) && 'bp'.includes(i.kind || this.book.get(i.id)?.kind) ? { ...i, up: this.camp } : i)) : x, { undo: !once?.done }); if (once) once.done = true; }
  undo() { if (!this.book.undo()) say('There’s nothing to undo.'); }
  redo() { if (!this.book.redo()) say('There’s nothing to redo.'); }
  newPin(up, t, d) { const id = newId(); this.put({ id, kind: 'p', up, see: 'none', d: { t, ...(up === '~' && this.camps.length > 1 ? { camp: this.camp || 'main' } : {}), ...d } }); return id; }
  freePlace(up) { const all = this.pins.get(up) || []; return all.length ? { x: Math.min(...all.map(p => p.d.x)), y: Math.max(...all.map(p => p.d.y + (p.d.h || 200))) + 40 } : { x: 0, y: 0 }; }
  below(id) { const out = []; const walk = u => { for (const k of this.kids.get(u) || []) { out.push(k); walk(k.id); } }; walk(id); return out; }
  /** Leaving a page: save whatever was still being typed. */
  /** The party's shared pages of this campaign, for the story guide (js/together/). The example has none. */
  get team() { return this.book.demo ? null : () => team('dnd', this.camp); }
  get guideAt() { return '#/story/together'; }
  flush() { for (const save of this.typed) save(); this.typed.clear(); }
  /** Text that saves itself a moment after you stop typing. */
  typing(el, f, grow = false) {
    let t = 0, was = el.value; const save = () => { clearTimeout(t); if (el.value !== was) { was = el.value; f(was); } }, fit = () => { if (grow) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; } };
    el.addEventListener('input', () => { fit(); clearTimeout(t); t = setTimeout(save, 700); }); el.addEventListener('change', save); el.addEventListener('blur', save); this.typed.add(save); if (grow) requestAnimationFrame(fit);
  }

  // ---- text
  near() { return (hits, it) => { const up = id => { const o = new Set(); while (id) { o.add(id); id = this.by.get(id)?.up; } return o; }, mine = up(it?.kind === 'p' ? it.up : it?.id); let best = hits[0], n = -1; for (const h of hits) { const c = [...up(h.id)].filter(x => mine.has(x)).length; if (c > n) { best = h; n = c; } } return best; }; }
  linked(el, self) {
    const it = this.by.get(self), near = this.near(); linkUp(el, this.index, { self, near: h => near(h, it), canMake: this.edit, creature: n => { const c = this.DB.list.find(x => x.name.toLowerCase() === n.toLowerCase()); return c ? `#/m/${c.slug}` : tableLink(n); } });
    if (this.base !== '#/story') for (const a of el.querySelectorAll('a[data-wl]')) a.href = this.href(a.dataset.wl); return el;
  }
  rich(el, text, self = '') {
    const bar = '\ue000', safe = text.replace(/\[\[[^[\]\n]+\]\]/g, m => m.replaceAll('|', bar)).split('\n').map(l => (/^\s*\|/.test(l) ? l : l.replaceAll('|', bar))).join('\n');      // only lines that start with | are tables
    el.innerHTML = md(safe).replaceAll(bar, '|'); return this.linked(el, self);
  }
  mentions() { return (this.said ||= mentions([...this.items.values()], this.index, this.near())); }

  // ---- things from the rest of the book
  /** A picture's address, or '' and f(address) when it's here. One that can't be had is tried again after a minute. */
  pic(id, f) {
    if (id.startsWith('plan:')) { const p = this.items.get(id.slice(5)); return p ? planUrl(p.d.plan) : ''; }
    const now = this.book.pics.get(id); if (typeof now === 'string') return now; if (Date.now() - (lost.get(id) || 0) < 60000) return '';
    this.book.picture(id).then(u => { if (!u) lost.set(id, Date.now()); f?.(u); }); return '';
  }
  ribbon(t, ref, name) { return this.book.demo ? '' : ribbon(t, ref, name); }
  rules(f) { if (this.R) return this.R; bookRules(() => {}).then(R => { this.R = R; f?.(); }, () => {}); return null; }
  spell(ref, f) { return this.rules(f)?.spells.find(s => slug(s.n) === ref) || null; }
  sheet(id, f) {
    const ch = playing(store.get(id)); if (!ch || (!this.edit && cloud.get(id)?.owner !== this.as)) return null; const R = this.rules(f), art = ch.look?.mini && this.DB.art[ch.look.mini] ? this.thumb(ch.look.mini) : ''; if (!R) return { name: ch.name || 'No name yet', line: `Level ${ch.level}`, scores: '', thumb: art };
    const s = R.resolve(ch); return { name: ch.name || 'No name yet', thumb: art, line: `Level ${ch.level} ${[s.sp?.name, s.classLine].filter(Boolean).join(' ')}`.trim(), scores: s.cls && Object.keys(ch.scores?.base || {}).length ? `<ul class="scores"><li><b>${s.hp}</b>HP</li><li><b>${s.ac.value}</b>AC</li>${Object.entries(s.scores || {}).map(([k, v]) => `<li><b>${v}</b>${k}</li>`).join('')}</ul>` : '' };
  }
  characters() { return store.all().map(c => ({ id: c.id, name: c.name || 'No name yet', line: `Level ${c.level}` })); }

  // ---- pop-ups
  seeBox(see) {
    const some = Array.isArray(see), tick = (v, t, on) => `<label class="tick"><input type="radio" name="see" value="${v}" ${on ? 'checked' : ''}> ${t}</label>`;
    return `<fieldset class="seebox"><legend>Who can see it</legend>${tick('none', 'Only you', see === 'none')}${this.dm ? '' : tick('dm', 'You and the DM', see === 'dm')}${tick('all', this.dm ? (this.camps.length > 1 ? 'Every player in this campaign' : 'Every player') : 'Everyone at the table', see === 'all')}${this.dm && this.members.length ? `${tick('some', 'Only some players', some)}<div class="some-p" ${some ? '' : 'hidden'}>${this.members.map(p => `<label class="tick"><input type="checkbox" name="pl" value="${p.id}" ${some && see.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>` : ''}</fieldset>`;
  }
  wireSee(f) { f.addEventListener('change', e => { if (e.target.name === 'see') { const s = f.querySelector('.some-p'); if (s) s.hidden = e.target.value !== 'some'; } }); }
  readSee(f) { const v = f.get('see'); return tidySee(v === 'some' ? f.getAll('pl').map(Number) : v, this.dm); }
  async askSee(it, name, { pinned = false } = {}) {
    const f = await ask(`Who can see ${it.kind === 'p' && !it.d.title ? 'this' : name}?`, `${this.seeBox(it.see)}${pinned ? '<label class="tick"><input type="checkbox" name="all" value="1"> The same for everything you pinned on its board</label>' : ''}`, { ready: x => this.wireSee(x) });
    return f && { see: this.readSee(f), all: !!f.get('all') };
  }
  share(id, see, all = false) {
    const b = this.by.get(id), list = [{ id, see }]; if (all) { const on = (this.pins.get(id) || []).filter(p => this.can(p)), ids = new Set(on.map(p => p.id)); list.push(...on.map(p => ({ id: p.id, see })), ...this.strings.filter(t => this.can(t) && ids.has(t.d.a) && ids.has(t.d.b)).map(t => ({ id: t.id, see }))); }
    this.put(list); const n = this.by.get(id); say(see === 'none' ? `Only you can see ${b.d.name} now.` : `${n && this.who(n).replace(/^Only /, '')} can see ${b.d.name} now.`, 'Undo', () => this.undo());
  }
  colorBox(on, none = true) { return `<fieldset class="colorbox"><legend>Colour</legend><input type="hidden" name="color" value="${on || ''}">${dots(on, this.names, none)}<span class="hint cnow">${esc(this.names[on] || '')}</span></fieldset>`; }
  wireColor(f) { f.querySelector('.colorbox')?.addEventListener('click', e => { const c = e.target.dataset?.color; if (c === undefined) return; f.elements.color.value = c; f.querySelectorAll('.colorbox .dots button').forEach(b => b.classList.toggle('on', b === e.target)); f.querySelector('.cnow').textContent = this.names[c] || ''; }); }
  tags() { return [...new Set([...this.items.values()].flatMap(i => i.d.tags || []))].sort(cmp); }
  tagBox(d) { const all = this.tags(); return `<div class="row2"><label>${this.me === 0 ? 'Tags (only you see them)' : 'Tags'} <input name="tags" value="${esc(d.tags?.join(', ') || '')}" placeholder="clue, chapter 2" maxlength="300"></label><label>When <input name="when" value="${esc(d.when || '')}" placeholder="Session 4, or Day 12" maxlength="40"></label></div>${all.length ? `<p class="tagpick">${all.slice(0, 24).map(t => `<button type="button" class="tag" data-tag="${esc(t)}">${esc(t)}</button>`).join(' ')}</p>` : ''}`; }
  wireTags(f) { f.querySelector('.tagpick')?.addEventListener('click', e => { const t = e.target.dataset?.tag; if (!t) return; const now = tagList(f.elements.tags.value); f.elements.tags.value = (now.includes(t) ? now.filter(x => x !== t) : [...now, t]).join(', '); }); }
  kindBox(on) { return `<label>Kind <select name="type">${Object.entries(TYPES).map(([k, n]) => opt(k, n, on)).join('')}</select></label>`; }

  async newBubble(up = '', place = null, name = '') {
    const inside = this.by.get(up), f = await ask(inside ? `A new bubble inside ${inside.d.name}` : 'A new bubble', `<label>Name <input name="name" maxlength="80" required value="${esc(name)}" placeholder="A place, a person, an idea" autofocus></label>${this.kindBox('place')}${this.colorBox('')}${this.seeBox('none')}`, { yes: 'Make it', ready: x => { this.wireSee(x); this.wireColor(x); } });
    if (!f || !String(f.get('name')).trim()) return null;
    const id = newId(), sibs = (this.kids.get(up) || []).map(b => b.d); this.put({ id, kind: 'b', up, see: this.readSee(f), d: { name: String(f.get('name')).trim(), type: f.get('type'), color: f.get('color'), ...(place || spot(sibs, !!up)) } }); say(`${this.by.get(id)?.d.name} is in ${inside ? inside.d.name : 'the story'}.`, 'Open its board', () => this.go(id)); return id;
  }
  /** A [[name]] that has no bubble yet. */
  async make(name, up) { const id = await this.newBubble(up, null, name); if (id) this.page?.refresh(); }
  async details(id) {
    const b = this.by.get(id), mine = new Set([id, ...this.below(id).map(k => k.id)]), pics = (this.pins.get(id) || []).filter(p => p.d.t === 'picture' && p.d.pic); let face = b.d.face;
    const f = await ask(`About ${b.d.name}`, `<label>Name <input name="name" maxlength="80" required value="${esc(b.d.name)}"></label><label>Other names that should link here <input name="aka" maxlength="200" value="${esc(b.d.aka)}" placeholder="Marta, the innkeeper"></label>
      <div class="row2">${this.kindBox(b.d.type)}<label>Sits inside <select name="up">${opt('', 'The whole story', b.up)}${this.tree(mine)}</select></label></div>${this.colorBox(b.d.color)}${this.tagBox(b.d)}
      <label>Size <input type="range" name="r" min="0.05" max="${b.up ? 0.6 : 0.8}" step="0.01" value="${b.d.r}"></label>
      <fieldset class="facebox"><legend>Picture on the bubble</legend><div></div></fieldset>${this.seeBox(b.see)}`, {
      more: '<button class="btn danger" value="cut" formnovalidate>Delete…</button>',
      ready: x => {
        this.wireSee(x); this.wireColor(x); this.wireTags(x); x.elements.up.value = b.up; const box = x.querySelector('.facebox div');
        const show = () => { box.innerHTML = `${[...new Set([face, ...pics.map(p => p.d.pic)].filter(Boolean))].map(p => `<button type="button" class="${p === face ? 'on' : ''}" data-face="${p}" aria-label="Use this picture"><img alt="" data-pic="${p}"></button>`).join('')}<button type="button" class="btn small" data-up>${icon('plus')} Pick a picture</button>${face ? '<button type="button" class="linklike" data-face="">No picture</button>' : ''}<input type="file" accept="image/*" hidden>`; for (const i of box.querySelectorAll('img')) { const u = this.pic(i.dataset.pic, v => { i.src = v; }); if (u) i.src = u; } };
        show(); box.addEventListener('click', e => { const q = e.target.closest('button'); if (!q) return; if ('face' in q.dataset) { face = q.dataset.face; show(); } else box.querySelector('input').click(); });
        box.addEventListener('change', async e => { const file = e.target.files[0]; if (!file) return; try { const { blob } = await shrink(file, 900, 300000); face = await this.book.addPicture(blob); show(); } catch (z) { say(z.status === 0 ? 'No connection, so the picture couldn’t be saved.' : z.message); } });
      },
    });
    if (!f) return; if (f.button === 'cut') return this.remove(id); const up = f.get('up'), r = Number(f.get('r')), sibs = (this.kids.get(up) || []).filter(k => k.id !== id).map(k => k.d), fits = Math.hypot(b.d.x, b.d.y) + r < 1;
    const place = up !== b.up ? spot(sibs, !!up) : r !== b.d.r && up && !fits ? { x: (b.d.x * Math.max(0, 0.97 - r)) / Math.max(0.01, Math.hypot(b.d.x, b.d.y)), y: (b.d.y * Math.max(0, 0.97 - r)) / Math.max(0.01, Math.hypot(b.d.x, b.d.y)), r } : { r };
    this.put({ id, up, see: this.readSee(f), d: { name: String(f.get('name')).trim() || b.d.name, aka: f.get('aka'), type: f.get('type'), color: f.get('color'), tags: tagList(f.get('tags')), when: String(f.get('when')).trim(), face, ...place } });
  }
  /** Every bubble as options, inner ones indented. */
  tree(skip = new Set()) { const out = []; const walk = (up, n) => { for (const b of [...(this.kids.get(up) || [])].sort((a, c) => cmp(a.d.name, c.d.name))) { if (skip.has(b.id)) continue; out.push(`<option value="${b.id}">${' '.repeat(Math.min(n, 12))}${esc(b.d.name)}</option>`); walk(b.id, n + 1); } }; walk('', 0); return out.join(''); }
  async pickBubble(title, { front = false, skip = null } = {}) {
    const f = await ask(title, `<label>Bubble <select name="to" required size="${Math.min(12, Math.max(4, this.by.size + 1))}">${front && skip !== '' ? '<option value="">The front board</option>' : ''}${this.tree().replace(new RegExp(`<option value="${skip || '-'}">.*?</option>`), '')}</select></label>`, { yes: 'Choose', ready: (x, d) => { const s = x.elements.to; if (s.options.length) s.selectedIndex = 0; s.addEventListener('dblclick', () => x.requestSubmit(x.querySelector('[value=yes]'))); if (!s.options.length) { x.querySelector('.pop-body').innerHTML = '<p>There are no other bubbles yet.</p>'; x.querySelector('[value=yes]').remove(); } if (d) s.focus?.(); } });
    return f && f.get('to') !== null ? f.get('to') : null;
  }
  async tieDialog(x) {
    if (!x) return; const had = !!x.id, a = this.items.get(had ? x.d.a : x.a), b = this.items.get(had ? x.d.b : x.b); if (!a || !b) return; const label = had ? x.d.label : '';
    if (had && !this.can(x)) return say(`${this.nameOf(a)} ${label || 'is tied to'} ${this.nameOf(b)}`);
    const twin = !had && this.strings.find(t => this.can(t) && ((t.d.a === a.id && t.d.b === b.id) || (t.d.a === b.id && t.d.b === a.id))); if (twin) return this.tieDialog(twin);
    const f = await ask(`${this.nameOf(a)} and ${this.nameOf(b)}`, `<label>How are they connected? <input name="label" maxlength="60" value="${esc(label)}" placeholder="owes money to" autofocus></label><p class="hint">It reads: ${esc(this.nameOf(a))} <i>owes money to</i> ${esc(this.nameOf(b))}. You can leave it empty.</p>${this.colorBox(had ? x.d.color : '')}${this.seeBox(had ? x.see : 'none')}`, { yes: had ? 'Save' : 'Tie it', more: had ? '<button class="btn danger" value="cut" formnovalidate>Cut the string</button>' : '', ready: q => { this.wireSee(q); this.wireColor(q); } });
    if (!f) return; if (f.button === 'cut') { this.book.remove(x.id); return say('String cut.', 'Undo', () => this.undo()); }
    this.put({ id: had ? x.id : newId(), kind: 's', up: had ? x.up : x.up || '', see: this.readSee(f), d: { a: a.id, b: b.id, label: String(f.get('label')).trim(), color: f.get('color') } });
  }
  async keyDialog() {
    const key = this.book.all('k').find(k => k.owner === this.me), f = await ask('What the colours mean', `<p class="hint">${this.dm ? 'Players see the colours, but never these names. Careful: if every villain is red, they may work it out.' : 'Only you see these names.'}</p><div class="keys">${Object.entries(COLORS).map(([k, v]) => `<label><i style="background:${v}"></i><input name="${k}" maxlength="40" value="${esc(this.names[k] || '')}" placeholder="${k}" aria-label="${k}"></label>`).join('')}</div>`);
    if (f) this.put({ id: key?.id || `colours${this.me}`, kind: 'k', see: this.dm ? 'all' : 'none', d: { names: Object.fromEntries(Object.keys(COLORS).map(k => [k, String(f.get(k)).trim()])) } });
  }
  async nameStory() {
    if (this.camp) { const g = this.book.get(this.camp), f = await ask('Name this campaign', `<label>Name <input name="title" maxlength="60" value="${esc(g.d.name)}" required autofocus></label><p class="hint">Players in it see this at the top of their story page.</p>`); if (f) this.put({ id: g.id, d: { name: String(f.get('title')).trim() || g.d.name } }); return; }
    const key = this.book.all('k').find(k => k.owner === 0), f = await ask('Name your story', `<label>Title <input name="title" maxlength="60" value="${esc(this.title)}" placeholder="The Lanterns of Hollowmere" autofocus></label><p class="hint">Players see this at the top of their story page.</p>`); if (f) this.put({ id: key?.id || 'colours0', kind: 'k', see: 'all', d: { title: String(f.get('title')).trim() } });
  }
  async tagPin(id) { const p = this.items.get(id), f = await ask('Tags and date', `${this.tagBox(p.d)}<p class="hint">The journal can sort and group by both.</p>`, { ready: x => this.wireTags(x) }); if (f) this.put({ id, d: { tags: tagList(f.get('tags')), when: String(f.get('when')).trim() } }); }

  /** Everything that can be pinned, except sticky notes and new pictures. Resolves with its details, or null. */
  async askPin(t, it = null) {
    const d = it?.d || {}, note = `<label>A note about it <textarea name="text" rows="3" maxlength="20000">${esc(d.text || '')}</textarea></label>`, yes = it ? 'Save' : 'Pin it', val = (f, k) => String(f.get(k) || '').trim();
    const match = (names, what) => x => { const i = x.elements.q, test = () => i.setCustomValidity(names().has(i.value.trim().toLowerCase()) ? '' : `Pick ${what} from the list.`); i.addEventListener('input', test); test(); };
    if (t === 'list') {
      const f = await ask(it ? 'Change the list' : 'A checklist', `<label>Title <input name="title" maxlength="120" value="${esc(d.title || '')}" placeholder="Things to do in town" autofocus></label><label>One thing on each line <textarea name="items" rows="7">${esc((d.items || []).map(i => i.t).join('\n'))}</textarea></label>`, { yes }); if (!f) return null;
      const was = [...(d.items || [])]; return { title: val(f, 'title'), items: String(f.get('items')).split('\n').map(x => x.trim()).filter(Boolean).map(x => { const i = was.findIndex(w => w.t === x); return { t: x, done: i >= 0 ? was.splice(i, 1)[0].done : false }; }) };
    }
    if (t === 'picture') { const f = await ask('About this picture', `<label>Title <input name="title" maxlength="120" value="${esc(d.title || '')}"></label>${note}<p class="hint">Open it big to mark places on it.</p>`, { yes }); return f && { title: val(f, 'title'), text: val(f, 'text') }; }
    if (t === 'sheet') {
      const list = this.characters(); if (!list.length) { say(this.book.demo ? 'The example uses your own characters, and there are none on this device yet.' : 'There are no characters yet. Make one on the Players page first.'); return null; }
      const f = await ask('A character sheet', `<label>Character <select name="char">${list.map(c => opt(c.id, `${c.name} (${c.line})`, d.char)).join('')}</select></label>${note}<p class="hint">It stays up to date with the sheet. Only its player and the DM can open the sheet itself.</p>`, { yes }); if (!f) return null;
      await bookRules(() => say('Working out the sheet…')).then(R => { this.R = R; }, () => {}); const c = this.sheet(f.get('char')); return { char: f.get('char'), title: c?.name || '', line: c?.line || '', text: val(f, 'text') };
    }
    if (t === 'creature') {
      const f = await ask('A monster or NPC', `<label>Name <input name="q" list="pinC" required value="${esc(this.DB.bySlug[d.ref]?.name || '')}" placeholder="Start typing" autofocus></label><datalist id="pinC">${this.DB.list.map(c => `<option value="${esc(c.name)}">CR ${crText(c)}</option>`).join('')}</datalist>${note}${this.dm ? '<p class="hint">Players you show this to can open the stat block.</p>' : ''}`, { yes, ready: match(() => new Set(this.DB.list.map(c => c.name.toLowerCase())), 'a creature') });
      return f && { ref: this.DB.list.find(c => c.name.toLowerCase() === val(f, 'q').toLowerCase()).slug, text: val(f, 'text') };
    }
    if (t === 'spell') {
      try { this.R = await bookRules(() => say('Getting the spells…')); } catch { say('Couldn’t get the spells. Try again in a moment.'); return null; }
      const f = await ask('A spell', `<label>Name <input name="q" list="pinS" required value="${esc(this.spell(d.ref)?.n || '')}" placeholder="Start typing" autofocus></label><datalist id="pinS">${this.R.spells.map(s => `<option value="${esc(s.n)}">`).join('')}</datalist>${note}`, { yes, ready: match(() => new Set(this.R.spells.map(s => s.n.toLowerCase())), 'a spell') });
      if (!f) return null; const s = this.R.spells.find(x => x.n.toLowerCase() === val(f, 'q').toLowerCase()); return { ref: slug(s.n), title: s.n, text: val(f, 'text') };
    }
    if (t === 'music' || t === 'link') {
      const f = await ask(t === 'music' ? 'Music' : 'A web link', `<label>Link <input name="url" type="url" required value="${esc(d.url || '')}" placeholder="https://" autofocus></label>${t === 'music' ? '<p class="hint kind">Songs, albums and playlists from YouTube, Spotify, SoundCloud and Apple Music play right here. So do links to sound files.</p>' : ''}<label>Name <input name="title" maxlength="120" value="${esc(d.title || '')}" placeholder="${t === 'music' ? 'Tavern music' : 'What it is'}"></label>${note}`, { yes, ready: x => { const u = x.elements.url, test = () => { const ok = webLink(u.value); u.setCustomValidity(ok ? '' : 'Paste a whole link, starting with https://'); const k = x.querySelector('.kind'); if (k && ok) k.textContent = player(u.value) ? `Plays here, from ${player(u.value).kind}.` : 'This one opens in a new tab.'; }; u.addEventListener('input', test); test(); } });
      return f && { url: webLink(val(f, 'url')), title: val(f, 'title'), text: val(f, 'text') };
    }
    if (t === 'bubble') { if (it) { const f = await ask(this.nameOf(it), note, { yes }); return f && { text: val(f, 'text') }; } const to = await this.pickBubble('Pin a card for a bubble'); return to ? { to } : null; }
    return null;
  }

  async remove(id) {
    const it = this.items.get(id); if (!it) return; const name = this.nameOf(it), mine = this.can(it);
    if (!mine) { if (this.dm && this.edit && await ask(`Delete ${name}?`, `<p>${esc(this.whose(it.owner))} made this. You can’t bring it back for them.</p>`, { yes: 'Delete it', danger: true })) this.book.remove(id); return; }
    const tied = ids => this.strings.filter(t => this.can(t) && (ids.has(t.d.a) || ids.has(t.d.b))).map(t => t.id), done = ids => { const all = new Set(ids); this.book.remove([...ids, ...tied(all)]); say(`Deleted ${name}.`, 'Undo', () => this.undo()); };
    if (it.kind !== 'b') return done([id]);
    const kids = this.below(id).filter(k => this.can(k)), on = x => (this.pins.get(x) || []).filter(p => this.can(p)).map(p => p.id), here = on(id), leave = () => { if (decodeURIComponent(location.hash).includes(`/b/${id}`)) location.hash = it.up ? this.href(it.up) : this.base; };
    if (!kids.length && !here.length && !it.d.text && !it.d.secret) { leave(); return done([id]); }
    const f = await ask(`Delete ${name}?`, kids.length ? `<label class="tick"><input type="radio" name="how" value="one" checked> Only ${esc(name)}${here.length ? ` and the ${here.length} ${here.length === 1 ? 'thing' : 'things'} pinned on it` : ''}. The bubbles inside move out</label><label class="tick"><input type="radio" name="how" value="all"> All of it, with the ${kids.length} ${kids.length === 1 ? 'bubble' : 'bubbles'} inside</label>` : `<p>${here.length ? `The ${here.length} ${here.length === 1 ? 'thing' : 'things'} pinned on it will go too.` : 'What you wrote there will go too.'}</p>`, { yes: 'Delete', danger: true });
    if (!f) return; leave();
    if (f.get('how') === 'all') return done([id, ...here, ...kids.map(k => k.id), ...kids.flatMap(k => on(k.id))]);
    const sibs = (this.kids.get(it.up) || []).filter(k => k.id !== id).map(k => k.d), direct = (this.kids.get(id) || []).filter(k => this.can(k)); this.book.remove([id, ...here, ...tied(new Set([id, ...here]))]); const past = this.book.past.pop();
    this.put(direct.map(k => { const p = spot(sibs, !!it.up); sibs.push(p); return { id: k.id, up: it.up, d: p }; })); if (direct.length) past.push(...this.book.past.pop()); this.book.past.push(past); say(`Deleted ${name}.`, 'Undo', () => this.undo());
  }

  // ---- a picture, big: look around it and mark places
  async look(id) {
    const p = this.items.get(id); if (!p) return; const url = p.d.plan ? planUrl(p.d.plan) : await this.book.picture(p.d.pic); if (!url) return say('That picture isn’t here. Check your connection.');
    const d = document.createElement('dialog'), can = this.can(p); d.className = 'look'; d.setAttribute('aria-label', p.d.title || 'Picture');
    d.innerHTML = `<div class="look-in"><div class="plane" style="width:${p.d.pw}px;height:${p.d.ph}px"><img alt="${esc(p.d.title)}" src="${url}" width="${p.d.pw}" height="${p.d.ph}"></div></div><header><b>${esc(p.d.title)}</b>${p.d.plan && [...p.d.plan.areas].some(a => a.to) ? '<span class="hint">Click a room to open its bubble</span>' : ''}${can ? `<button type="button" data-do="mark" aria-pressed="false">${icon('pin')} Mark a place</button>` : ''}<button type="button" data-do="fit" aria-label="See it all" title="See it all">${icon('fit')}</button><button type="button" data-do="x" aria-label="Close" title="Close">${icon('close')}</button></header><p class="st-tip" hidden></p>`;
    document.body.append(d); d.showModal(); const box = d.firstElementChild, plane = box.firstElementChild, tip = d.querySelector('.st-tip'), cam = { x: 0, y: 0, k: 1 }; let marking = false;
    const now = () => this.items.get(id), apply = () => { plane.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})`; plane.style.setProperty('--inv', 1 / cam.k); }, fit = () => { cam.k = Math.min(box.clientWidth / p.d.pw, box.clientHeight / p.d.ph) * 0.98; cam.x = (box.clientWidth - p.d.pw * cam.k) / 2; cam.y = (box.clientHeight - p.d.ph * cam.k) / 2; apply(); };
    const draw = () => { plane.querySelectorAll('.flag').forEach(x => x.remove()); (now()?.d.marks || []).forEach((m, i) => { const b = document.createElement('button'), to = this.by.get(m.to); b.type = 'button'; b.className = `flag${m.hid ? ' hid' : ''}${to ? ' to' : ''}`; b.dataset.i = i; b.style.left = `${m.x * 100}%`; b.style.top = `${m.y * 100}%`; b.style.setProperty('--c', COLORS[to?.d.color] || '#e8938a'); b.innerHTML = `${icon('pin')}<span>${esc(m.label || to?.d.name || 'A place')}</span>`; plane.append(b); }); };
    const save = marks => { this.put({ id, d: { marks } }); draw(); }, mode = on => { marking = on; d.classList.toggle('marking', on); d.querySelector('[data-do=mark]')?.setAttribute('aria-pressed', String(on)); tip.textContent = on ? 'Click the place on the picture.' : ''; tip.hidden = !on; };
    const edit = async (i, at) => {
      const m = i >= 0 ? now().d.marks[i] : { ...at, to: '', label: '', hid: this.dm }, f = await ask(i >= 0 ? 'Change this place' : 'Mark a place', `<label>Goes to a bubble <select name="to"><option value="">No bubble, only a name</option>${this.tree()}</select></label><label>Name on the picture <input name="label" maxlength="80" value="${esc(m.label)}" placeholder="The bubble’s name, if you leave this empty"></label>${this.dm ? `<label class="tick"><input type="checkbox" name="hid" value="1" ${m.hid ? 'checked' : ''}> Hide this place from players</label>` : ''}`, { yes: i >= 0 ? 'Save' : 'Mark it', more: i >= 0 ? '<button class="btn danger" value="cut">Remove it</button>' : '', ready: x => { x.elements.to.value = m.to; } });
      if (!f) return; const marks = structuredClone(now().d.marks); if (f.button === 'cut') marks.splice(i, 1); else { const n = { x: m.x, y: m.y, to: f.get('to'), label: String(f.get('label')).trim(), hid: !!f.get('hid') }; if (!n.to && !n.label) return; if (i >= 0) marks[i] = n; else marks.push(n); } save(marks);
    };
    gestures(box, {
      what: e => { const b = e.target.closest('.flag'); return b && can ? { i: Number(b.dataset.i), b } : null; }, pan: (dx, dy) => { cam.x += dx; cam.y += dy; apply(); },
      zoom: (f, x, y) => { const k = Math.max(0.05, Math.min(8, cam.k * f)); cam.x = x - ((x - cam.x) / cam.k) * k; cam.y = y - ((y - cam.y) / cam.k) * k; cam.k = k; apply(); },
      drag: (dx, dy, q, t) => { t.b.style.left = `${parseFloat(t.b.style.left) + (dx / cam.k / p.d.pw) * 100}%`; t.b.style.top = `${parseFloat(t.b.style.top) + (dy / cam.k / p.d.ph) * 100}%`; }, drop: (t, g) => { if (!g.moved) return; const marks = structuredClone(now().d.marks), c = v => Math.max(0, Math.min(1, parseFloat(v) / 100)); Object.assign(marks[t.i], { x: c(t.b.style.left), y: c(t.b.style.top) }); save(marks); },
      tap: (e, q) => { const b = e.target.closest('.flag'); if (marking) { mode(false); const x = (q.x - cam.x) / cam.k / p.d.pw, y = (q.y - cam.y) / cam.k / p.d.ph; if (x >= 0 && x <= 1 && y >= 0 && y <= 1) edit(-1, { x, y }); return; } if (!b) { const a = p.d.plan && areaAt(now().d.plan, (q.x - cam.x) / cam.k / p.d.pw, (q.y - cam.y) / cam.k / p.d.ph); if (a?.to && this.by.has(a.to)) { d.close(); this.go(a.to); } return; } const m = now().d.marks[b.dataset.i]; if (m.to && this.by.has(m.to)) { d.close(); this.go(m.to); } else if (can) edit(Number(b.dataset.i)); },
      menu: e => { const b = e.target.closest('.flag'); if (b && can) edit(Number(b.dataset.i)); },
    });
    d.querySelector('header').addEventListener('click', e => { const a = e.target.closest('button')?.dataset.do; if (a === 'x') d.close(); if (a === 'fit') fit(); if (a === 'mark') mode(!marking); }); d.addEventListener('close', () => { d.remove(); removeEventListener('resize', fit); removeEventListener('hashchange', off); }); const off = () => d.open && d.close(); addEventListener('hashchange', off); addEventListener('resize', fit);
    d.addEventListener('keydown', e => { const b = e.target.closest?.('.flag'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const m = now().d.marks[b.dataset.i]; if (m.to) { d.close(); this.go(m.to); } else if (can) edit(Number(b.dataset.i)); } }); draw(); fit();
  }

  // ---- files
  /** Everything of yours in the story as one file, pictures included. */
  async file() {
    const items = [...this.items.values()].filter(i => i.owner === this.me && 'bpsk'.includes(i.kind)).map(({ id, kind, up, see, d }) => ({ id, kind, up, see, d })), pictures = {};
    for (const id of new Set(items.flatMap(i => [i.d.pic, i.d.face]).filter(Boolean))) { const b = await this.book.pictureBlob(id).catch(() => null); if (b) pictures[id] = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }
    return new Blob([JSON.stringify({ format: 'world-book-story', version: 2, items, pictures })], { type: 'application/json' });
  }
  /** Adds what's in a story file to what's here. Also opens the notebooks from the first version. Returns how many things came in. */
  async load(o) {
    if (o?.format !== 'world-book-story' && !o?.bubbles) throw new Error('That isn’t a story file.'); const items = Array.isArray(o.items) ? o.items : oldNotebook(o), pics = new Map();
    for (const [id, data] of Object.entries(o.pictures || {})) if (/^data:image\/(webp|jpeg|png|gif);base64,/.test(data)) pics.set(id, await this.book.addPicture(await (await fetch(data)).blob()));
    // New ids for anything this book already has, so nothing is overwritten.
    const ids = new Map(items.filter(i => i && typeof i.id === 'string').map(i => [i.id, this.book.map.has(i.id) || !/^[a-z0-9]{6,24}$/.test(i.id) ? newId() : i.id])), to = x => ids.get(x) || '', good = items.filter(i => i && ids.has(i.id) && ['b', 'p', 's'].includes(i.kind) && i.d);
    const front = this.kids.get('') || [], has = front.length > 0, far = Math.max(0, ...front.map(b => b.d.x + b.d.r)), left = Math.min(0, ...good.filter(i => i.kind === 'b' && !ids.has(i.up)).map(i => (i.d.x || 0) - (i.d.r || 0)));
    this.put(good.map(i => { const d = structuredClone(i.d); for (const k of ['a', 'b', 'to']) if (d[k]) d[k] = to(d[k]); for (const k of ['pic', 'face']) if (d[k]) d[k] = pics.get(d[k]) || d[k]; for (const m of d.marks || []) if (m?.to) m.to = to(m.to); if (i.kind === 'b' && !ids.has(i.up) && has) d.x = (d.x || 0) - left + far + 0.1; return { id: ids.get(i.id), kind: i.kind, up: i.up === '~' ? '~' : to(i.up), see: tidySee(i.see, this.dm), d }; })); return good.length;
  }
}

/** The first version of the notebook, turned into items. Its stat blocks become pins only the DM sees. */
export function oldNotebook(o) {
  const out = [], id = x => `old${x}`.padEnd(6, '0');
  for (const [k, b] of Object.entries(o.bubbles || {})) { if (!b || typeof b !== 'object') continue; out.push({ id: id(k), kind: 'b', up: b.up ? id(b.up) : '', see: b.see ?? 'none', d: { type: b.type, name: b.name, text: b.text, secret: b.secret, x: b.x, y: b.y, r: b.r } }); if (b.stat) out.push({ id: `${id(k)}stat`, kind: 'p', up: id(k), see: 'none', d: { t: 'creature', ref: b.stat, x: 0, y: 0 } }); }
  (Array.isArray(o.strings) ? o.strings : []).forEach((t, i) => { if (t) out.push({ id: `oldtie${i}`, kind: 's', up: '', see: t.see === true ? 'all' : 'none', d: { a: id(t.a), b: id(t.b), label: t.label } }); });
  return out;
}
