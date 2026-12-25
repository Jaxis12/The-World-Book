// A campaign's detective board, as the person looking at it sees it, and everything you can do to it. It carries the storyboard of Teens in Space
// (itself D&D's) to this game: saved as kind 'a' items, t: b a paper of your own or your notes on one of the book's, p pin, s string, spots where the
// Keeper moved the book's papers, key colour names, gm what only its maker sees. The book's papers and strings come from web.js and aren't saved.
//   #/coc/c/<campaign>/wall the whole wall   …/wall/b/<id> one paper's own board
import { esc } from '../../js/shared/text.js';
import { TYPES, COLORS, tagList, webLink } from '../../js/shared/savedrules.js';
import { linkIndex, linkUp, mentions, previews } from '../../js/shared/textlinks.js';
import { ask, say, dots, icon, btn, gestures, shrink, styles, calm } from '../../js/shared/ui.js';
import { player } from '../../js/shared/music.js';
import { book, newId } from '../../js/shared/saved.js';
import { get, md, picOf, nameOf } from './data.js';
import { G, me, mark, edit, party, whoIs as personName, remember, tabsOf } from './table.js';
import { web, known, isRef, hash } from './web.js';
import { boardView, PINS } from './wall.js';

const lost = new Map(), cmp = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare;
const opt = (v, n, on) => `<option value="${esc(v)}" ${v === on ? 'selected' : ''}>${esc(n)}</option>`;
/** Kept in an item of their own that goes to nobody else. */
const PRIVATE = ['secret', 'read', 'dm', 'hid'], KINDS = ['b', 'p', 's'];
const START = { b: { name: '', type: 'place', aka: '', text: '', secret: '', read: '', color: '', when: '', face: '', x: 0, y: 0, z: 0 }, p: { t: 'note', title: '', text: '', color: '', when: '', x: 0, y: 0, z: 0, items: [], marks: [] }, s: { a: '', b: '', label: '', color: '' } };
const toSh = s => (s === 'all' ? 'crew' : s === 'dm' ? 'gm' : Array.isArray(s) && s.length ? s : 'none'), fromSh = s => (s === 'crew' ? 'all' : s === 'gm' ? 'dm' : Array.isArray(s) ? s : 'none');

/** Everyone at the table, and who sees something from what it's shared with. */
const table = c => [...new Set([0, c.owner, ...(c.d.who || [])])], seeFor = (c, sh) => (sh === 'crew' ? table(c) : sh === 'gm' ? [c.owner] : Array.isArray(sh) ? (sh.length ? [...sh] : 'none') : 'none');
const both = (a, z) => (a === 'none' || z === 'none' ? 'none' : (x => (x.length ? x : 'none'))(a.filter(n => z.includes(n)))), same = (a, z) => JSON.stringify(a) === JSON.stringify(z);
/** Your notes on one of the book's papers are saved under this id: short, and the same on every device. */
export const noteId = (camp, ref) => `cb${camp.slice(0, 10)}${short(ref)}`;
/** A paper of the book as a key in something saved (only short plain keys are kept), and the list of where one board's papers hang: a list per board, because lists have a longest length. */
export const short = ref => hash(ref).toString(36), spotsId = (camp, up) => `cw${camp.slice(0, 10)}${short(up)}`;
/** Who each of your things goes to, worked out again: what's pinned on a paper the players haven't found, or tied to one, goes to nobody but you. */
export function settle(camp, b = book) {
  const all = new Map(b.all('a').filter(i => i.d.g === G && i.d.v === camp.id && i.d.sh !== undefined).map(i => [i.d.ref || i.id, i])), found = { ...known(camp.d), ...shown(camp.d) }, late = [];
  const reach = (i, deep = 0) => { let s = i.d.ref ? (found[i.d.ref] ? table(camp) : 'none') : seeFor(camp, i.d.sh); for (const id of i.d.t === 'p' ? [i.d.up] : i.d.t === 's' && deep < 3 ? [i.d.a, i.d.b] : []) { const x = all.get(id); if (isRef(id)) s = both(s, found[id] ? table(camp) : [i.owner]); else if (x) { const o = reach(x, deep + 1); s = both(s, o === 'none' ? [x.owner] : [...new Set([...o, x.owner])]); } } return s; };
  for (const i of all.values()) if (i.owner === b.me()) { const see = reach(i); if (!same(see, i.see)) late.push({ id: i.id, see, d: {} }); } if (late.length) b.put(late, { undo: false }); return late.length;
}
/** Papers the Keeper hung up for everyone although nothing led there. */
const shown = d => (Object.values(d.shown || {}).some(Boolean) ? Object.fromEntries(web(d).papers.filter(p => d.shown[short(p.ref)]).map(p => [p.ref, 'found'])) : {});

export class Story {
  constructor(real, camp, as = null) {
    Object.assign(this, { real, camp, me: real.me(), as: as ?? real.me(), cams: {}, jump: '', typed: new Set(), page: null, all: true, base: `#/coc/c/${camp.id}/wall` }); const S = this;
    this.book = { demo: false, pics: real.pics, me: () => real.me(), get: id => S.items.get(id), all: () => [], put: (x, o) => S.save(x, o?.undo !== false), remove: (ids, o) => S.drop(ids, o), undo: () => real.undo(), redo: () => real.redo(), addPicture: b => real.addPicture(b), picture: id => real.picture(id), get past() { return real.past; }, get future() { return real.future; } }; this.refresh();
  }
  /** Works out again what there is and what can be seen. */
  refresh() {
    const c = (this.camp = this.real.get(this.camp.id) || this.camp), as = this.as, gm = c.owner; Object.assign(this, { edit: as === this.me, dm: gm === this.me, boss: this.me === 0, title: c.d.name });
    const raw0 = this.real.all('a').filter(i => i.d.g === G && i.d.v === c.id); this.members = [...new Set([...(c.d.who || [])])].filter(id => id !== gm).map(id => ({ id, name: personName(id) })); this.players = this.members;
    const raw = raw0, mine = new Map(raw.filter(i => i.d.t === 'gm' && i.owner === this.me).map(i => [i.d.of, i.d])), seen = i => i.owner === as || (this.edit ? true : Array.isArray(i.see) ? i.see.includes(as) : this.sees(i, raw, as));
    const list = raw.filter(i => KINDS.includes(i.d.t) && !i.d.ref && seen(i)).map(i => { const x = mine.get(i.id) || {}, own = i.owner === this.me && this.edit, d = { ...structuredClone(START[i.d.t]), ...i.d, tags: [...(own && x.tags ? x.tags : i.d.tags || [])] }; if (own) { for (const k of PRIVATE) if (k !== 'hid' && x[k]) d[k] = x[k]; if (x.hid?.length) d.marks = [...d.marks, ...x.hid]; } if (i.d.t === 'p') d.t = i.d.kind || 'note'; return { id: i.id, owner: i.owner, kind: i.d.t, up: i.d.up || '', see: fromSh(i.d.sh), changed: i.changed || 0, d }; });
    // The book's papers: the Keeper sees them all (or only what's found), a player what the investigators know.
    const full = web(c.d), found = { ...known(c.d), ...shown(c.d) }, spots = Object.assign({}, ...raw.filter(i => i.d.t === 'spots').map(i => i.d.at || {})), keeper = this.dm && this.edit, notes = new Map(raw.filter(i => i.d.ref).map(i => [i.d.ref, i])); this.found = found;
    for (const p of full.papers) {
      if (!found[p.ref] && !(keeper && this.all)) continue; const n = notes.get(p.ref), x = (n && mine.get(n.id)) || {}, at = spots[short(p.ref)] || [];
      list.push({ id: p.ref, ref: p.ref, owner: gm, kind: 'b', up: p.up, see: found[p.ref] ? 'all' : 'none', changed: n?.changed || 0, d: { ...structuredClone(START.b), ...(n?.d || {}), name: p.name, type: p.type, sub: keeper || !['place', 'scene', 'event', 'setting'].includes(p.type) ? p.sub : '', art: p.pic, w: p.width, x: at[0] ?? p.x, y: at[1] ?? p.y, z: at[2] || 0, tags: [...(keeper && x.tags ? x.tags : n?.d.tags || [])], secret: keeper ? x.secret || '' : '', read: keeper ? x.read || '' : '', state: found[p.ref] || '' } });
    }
    this.ties = full.ties.filter(t => t.found || (keeper && this.all));
    this.items = new Map(list.map(i => [i.id, i])); this.by = new Map(); this.kids = new Map(); this.pins = new Map(); this.strings = []; const into = (m, k, v) => { if (m.has(k)) m.get(k).push(v); else m.set(k, [v]); };
    for (const it of list) if (it.kind === 'b') { if (!it.d.name) it.d.name = 'No name'; this.by.set(it.id, it); }
    // A bubble inside one this person can't see stands on its own, and a ring of bubbles inside each other is opened. Pins on a hidden board stay hidden, except their own.
    const out = []; for (const b of this.by.values()) { const path = new Set([b.id]); let at = b.up; while (at && this.by.has(at) && !path.has(at)) { path.add(at); at = this.by.get(at).up; } if (b.up && (!this.by.has(b.up) || (path.has(at) && [...path].sort()[0] === b.id))) { b.up = ''; out.push(b); } }
    for (const b of this.by.values()) if (!out.includes(b)) into(this.kids, b.up, b); for (const b of out.sort((x, y) => cmp(x.id, y.id))) { into(this.kids, '', b); Object.assign(b.d, this.freePlace('', b.id)); }
    for (const it of list) if (it.kind === 'p') { if (it.up && !this.by.has(it.up)) { if (it.owner !== as) { this.items.delete(it.id); continue; } it.up = ''; } into(this.pins, it.up, it); }
    for (const it of list) if (it.kind === 's' && this.items.has(it.d.a) && this.items.has(it.d.b)) this.strings.push(it);
    for (const p of [...this.items.values()]) if (p.kind === 'p' && p.owner !== as) p.d.marks = p.d.marks.filter(m => !m.to || this.by.has(m.to));
    this.names = raw.find(i => i.d.t === 'key' && i.owner === this.me)?.d.names || {}; this.index = linkIndex(this.by.values()); this.said = null; this.crew = null;
  }
  /** Whether someone else sees it: from what it's shared with, and what it's in. For "See it as". */
  sees(i, raw, as) { return seeFor(this.camp, i.d.sh).includes?.(as) && i.d.sh !== 'none' && (!i.d.up || i.d.t !== 'p' || (b => !b || b.owner === as || this.sees(b, raw, as))(raw.find(x => x.id === i.d.up))); }
  can(it) { return !!it && this.edit && it.owner === this.me; }
  whose(id) { return id === this.camp.owner ? 'the Keeper' : personName(id); }
  who(it) { const s = it.see; return s === 'all' ? 'Everyone' : s === 'dm' ? 'You and the Keeper' : Array.isArray(s) && s.length ? `Only ${s.map(id => this.whose(id)).join(', ')}` : 'Only you'; }
  hiddenBy(b) { return b.see === 'none' && b.owner === this.me ? b : null; }

  // ---- addresses
  href(id = '', at = '') { const up = at && this.by.get(at)?.up; return id ? `${this.base}/b/${id}` : at ? `${up ? `${this.base}/b/${up}` : this.base}?pin=${at}` : this.base; }
  hrefOf(it) { return it.kind === 'b' ? this.href(it.id) : `${this.href(it.up)}?pin=${it.id}`; }
  nameOf(it) {
    const d = it.d; if (it.kind === 'b') return d.name; if (d.title) return d.title; if (d.t === 'sheet') return this.sheet(d.char)?.name || 'An investigator'; if (d.t === 'bubble') return this.by.get(d.to)?.d.name || 'A paper';
    const t = (d.text || d.items?.[0]?.t || '').replace(/[*_#]|\[\[|\]\]/g, '').split('\n').find(x => x.trim()) || ''; return t ? (t.length > 42 ? `${t.slice(0, 40).trim()}…` : t) : PINS[d.t] || 'A pin';
  }

  // ---- changing things. once: an object kept during one edit, so one Undo takes it all back.
  put(x, once) { this.save(x, !once?.done); if (once) once.done = true; }
  /** Splits each change into what's shared and what only its maker keeps, and saves both. */
  save(x, undo = true) {
    const out = [], at = {}; for (const n of [x].flat()) {
      if (isRef(n.id)) { this.saveRef(n, out, at); continue; }
      const was = this.items.get(n.id), t = n.kind || was?.kind; if (!t || (was && was.owner !== this.me)) continue; const d = { ...n.d }, own = {};
      for (const k of ['secret', 'read', 'dm']) if (k in d) { own[k] = d[k]; delete d[k]; } if (d.marks) { own.hid = d.marks.filter(m => m.hid); d.marks = d.marks.filter(m => !m.hid); } if (this.dm && d.tags) { own.tags = d.tags; d.tags = []; }
      if (t === 'p' && 't' in d) { d.kind = d.t; delete d.t; } const sh = n.see !== undefined ? toSh(n.see) : was ? toSh(was.see) : 'none', up = n.up ?? was?.up ?? '';
      out.push({ id: n.id, kind: 'a', see: seeFor(this.camp, sh), d: { ...d, g: G, t, v: this.camp.id, sh, up } }); const gid = `gm${n.id}`; if (Object.values(own).some(v => v?.length) || (this.real.get(gid) && Object.keys(own).length)) out.push({ id: gid, kind: 'a', see: 'none', d: { ...own, g: G, t: 'gm', v: this.camp.id, of: n.id } });
    }
    for (const [up, l] of Object.entries(at)) { const id = spotsId(this.camp.id, up), was = this.real.get(id)?.d.at || {}; out.push({ id, kind: 'a', see: table(this.camp), d: { g: G, t: 'spots', v: this.camp.id, at: { ...was, ...l } } }); }
    if (out.length) this.real.put(out, { undo }); this.settle(); this.refresh();
  }
  /** A change to one of the book's papers: where it hangs goes in one list, notes in an item of their own. Only the Keeper can. */
  saveRef(n, out, at) {
    const it = this.items.get(n.id); if (!it || !this.dm) return; const d = n.d || {}; if ('x' in d || 'z' in d) (at[it.up] ||= {})[short(n.id)] = [d.x ?? it.d.x, d.y ?? it.d.y, d.z ?? it.d.z];
    const pub = {}, own = {}; for (const k of ['text', 'color', 'when']) if (k in d) pub[k] = d[k]; for (const k of ['secret', 'read', 'tags']) if (k in d) own[k] = d[k]; if (!Object.keys(pub).length && !Object.keys(own).length) return;
    const id = noteId(this.camp.id, n.id); out.push({ id, kind: 'a', see: this.found[n.id] ? table(this.camp) : 'none', d: { ...pub, g: G, t: 'b', v: this.camp.id, sh: 'none', ref: n.id } });
    if (Object.keys(own).length) out.push({ id: `gm${id}`, kind: 'a', see: 'none', d: { ...own, g: G, t: 'gm', v: this.camp.id, of: id } });
  }
  /** Ticks a paper as found (visited, given, met), or takes that back: the same tick as on the book's own pages. */
  tick(ref, on) {
    if (!this.dm || !this.edit) return; const [k, id] = ref.split('~'), name = this.by.get(ref)?.d.name || '', l = { pl: ['seen', `Visited ${name}`], ha: ['papers', `Handout: ${name}`], pe: ['met', `Met ${name}`] }[k];
    if (l) mark(this.camp.id, l[0], id, on, l[1]); if (!l || !on) edit(this.camp.id, d => { d.shown = { ...(d.shown || {}), [short(ref)]: on ? 1 : 0 }; }); this.refresh(); this.settle(); this.page?.refresh();
  }
  drop(ids, o) { const l = [ids].flat().filter(i => !isRef(i)); this.real.remove([...l, ...l.map(i => `gm${i}`).filter(i => this.real.get(i))], o); this.settle(); this.refresh(); }
  settle() { settle(this.camp, this.real); }
  undo() { if (!this.real.undo()) return say('There’s nothing to undo.'); this.settle(); }
  redo() { if (!this.real.redo()) return say('There’s nothing to redo.'); this.settle(); }
  async keyDialog() {
    const f = await ask('What the colours mean', `<p class="hint">Only you see these names.</p><div class="keys">${Object.entries(COLORS).map(([k, v]) => `<label><i style="background:${v}"></i><input name="${k}" maxlength="40" value="${esc(this.names[k] || '')}" placeholder="${k}" aria-label="${k}"></label>`).join('')}</div>`); if (!f) return;
    const had = this.real.all('a').find(i => i.d.g === G && i.d.t === 'key' && i.d.v === this.camp.id && i.owner === this.me); this.real.put({ id: had?.id || newId(), kind: 'a', see: 'none', d: { g: G, t: 'key', v: this.camp.id, names: Object.fromEntries(Object.keys(COLORS).map(k => [k, String(f.get(k)).trim()])) } }); this.refresh(); this.page?.refresh();
  }

  // ---- pictures and characters
  pic(id, f) { const now = this.real.pics.get(id); if (typeof now === 'string') return now; if (Date.now() - (lost.get(id) || 0) < 60000) return ''; this.real.picture(id).then(u => { if (!u) lost.set(id, Date.now()); f?.(u); }); return ''; }
  characters() { return (this.crew ||= party(this.camp)).map(c => ({ id: c.id, name: c.name || 'No name yet', line: nameOf(get('occupations', c.job)) || c.job || 'Investigator' })); }
  sheet(id) { const l = this.characters().find(x => x.id === id), c = this.crew.find(x => x.id === id), a = c && picOf(c.face); return c ? { ...l, thumb: a ? `<img class="thumb" alt="" src="${a.pic}">` : '', scores: `<ul class="scores">${[['HP', c.hp], ['Sanity', c.san], ['Luck', c.luck]].map(([n, v]) => `<li><b>${esc(String(v ?? '?'))}</b>${n}</li>`).join('')}</ul>` } : null; }

  // ---- pop-ups and the rest, as on the D&D storyboard
  go(id) { location.hash = this.href(id); }
  newPin(up, t, d) { const id = newId(); this.put({ id, kind: 'p', up, see: 'none', d: { t, ...d } }); return id; }
  /** Everything that hangs on one board: papers and pins. */
  on(up) { return [...(this.kids.get(up) || []), ...(this.pins.get(up) || [])]; }
  freePlace(up, skip = '') { const all = this.on(up).filter(p => p.id !== skip); return all.length ? { x: Math.min(...all.map(p => p.d.x)), y: Math.max(...all.map(p => p.d.y + (p.d.h || 200))) + 50 } : { x: 0, y: 0 }; }
  below(id) { const out = []; const walk = u => { for (const k of this.kids.get(u) || []) { out.push(k); walk(k.id); } }; walk(id); return out; }
  flush() { for (const save of this.typed) save(); this.typed.clear(); }
  typing(el, f, grow = false) {
    let t = 0, was = el.value; const save = () => { clearTimeout(t); if (el.value !== was) { was = el.value; f(was); } }, fit = () => { if (grow) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; } };
    el.addEventListener('input', () => { fit(); clearTimeout(t); t = setTimeout(save, 700); }); el.addEventListener('change', save); el.addEventListener('blur', save); this.typed.add(save); if (grow) requestAnimationFrame(fit);
  }
  near() { return (hits, it) => { const up = id => { const o = new Set(); while (id) { o.add(id); id = this.by.get(id)?.up; } return o; }, mine = up(it?.kind === 'p' ? it.up : it?.id); let best = hits[0], n = -1; for (const h of hits) { const c = [...up(h.id)].filter(x => mine.has(x)).length; if (c > n) { best = h; n = c; } } return best; }; }
  linked(el, self) {
    const it = this.by.get(self), near = this.near(); linkUp(el, this.index, { self, near: h => near(h, it), canMake: this.edit });
    for (const a of el.querySelectorAll('a[data-wl]')) a.href = this.href(a.dataset.wl); return el;
  }
  rich(el, text, self = '') {
    el.innerHTML = md(text); return this.linked(el, self);
  }
  mentions() { return (this.said ||= mentions([...this.items.values()], this.index, this.near())); }
  seeBox(see) {
    const some = Array.isArray(see), tick = (v, t, on) => `<label class="tick"><input type="radio" name="see" value="${v}" ${on ? 'checked' : ''}> ${t}</label>`;
    return `<fieldset class="seebox"><legend>Who can see it</legend>${tick('none', 'Only you', see === 'none')}${this.dm ? '' : tick('dm', 'You and the Keeper', see === 'dm')}${tick('all', this.dm ? 'Every player in this campaign' : 'Everyone at the table', see === 'all')}${this.dm && this.members.length ? `${tick('some', 'Only some players', some)}<div class="some-p" ${some ? '' : 'hidden'}>${this.members.map(p => `<label class="tick"><input type="checkbox" name="pl" value="${p.id}" ${some && see.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>` : ''}</fieldset>`;
  }
  wireSee(f) { f.addEventListener('change', e => { if (e.target.name === 'see') { const s = f.querySelector('.some-p'); if (s) s.hidden = e.target.value !== 'some'; } }); }
  readSee(f) { const v = f.get('see'); const some = f.getAll('pl').map(Number); return v === 'some' ? (some.length ? some : 'none') : v || 'none'; }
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
  tagBox(d) { const all = this.tags(); return `<div class="row2"><label>${this.dm ? 'Tags (only you see them)' : 'Tags'} <input name="tags" value="${esc(d.tags?.join(', ') || '')}" placeholder="suspect, chapter 2" maxlength="300"></label><label>When <input name="when" value="${esc(d.when || '')}" placeholder="January 15, or session 4" maxlength="40"></label></div>${all.length ? `<p class="tagpick">${all.slice(0, 24).map(t => `<button type="button" class="tag" data-tag="${esc(t)}">${esc(t)}</button>`).join(' ')}</p>` : ''}`; }
  wireTags(f) { f.querySelector('.tagpick')?.addEventListener('click', e => { const t = e.target.dataset?.tag; if (!t) return; const now = tagList(f.elements.tags.value); f.elements.tags.value = (now.includes(t) ? now.filter(x => x !== t) : [...now, t]).join(', '); }); }
  kindBox(on) { return `<label>Kind <select name="type">${Object.entries(TYPES).map(([k, n]) => opt(k, n, on)).join('')}</select></label>`; }
  async newBubble(up = '', place = null, name = '') {
    const f = await ask('A new paper', `<label>Name <input name="name" maxlength="80" required value="${esc(name)}" placeholder="A place, a suspect, a theory" autofocus></label>${this.kindBox('place')}<label>What’s on it <textarea name="text" rows="4" maxlength="20000"></textarea></label>${this.seeBox('none')}`, { yes: 'Pin it up', ready: x => this.wireSee(x) });
    if (!f || !String(f.get('name')).trim()) return null;
    const id = newId(); this.put({ id, kind: 'b', up, see: this.readSee(f), d: { name: String(f.get('name')).trim(), type: f.get('type'), text: String(f.get('text')).trim(), w: 200, ...(place || this.freePlace(up)) } }); say(`${this.by.get(id)?.d.name} is on the board.`, 'Open it', () => this.go(id)); return id;
  }
  async make(name, up) { const id = await this.newBubble(up, null, name); if (id) this.page?.refresh(); }
  async details(id) {
    if (isRef(id)) { const b = this.by.get(id), f = await ask(`About ${b.d.name}`, `${this.colorBox(b.d.color)}${this.tagBox(b.d)}`, { ready: x => { this.wireColor(x); this.wireTags(x); } }); if (f) this.put({ id, d: { color: f.get('color'), tags: tagList(f.get('tags')), when: String(f.get('when')).trim() } }); return; }
    const b = this.by.get(id), mine = new Set([id, ...this.below(id).map(k => k.id)]), pics = (this.pins.get(id) || []).filter(p => p.d.t === 'picture' && p.d.pic); let face = b.d.face;
    const f = await ask(`About ${b.d.name}`, `<label>Name <input name="name" maxlength="80" required value="${esc(b.d.name)}"></label><label>Other names that should link here <input name="aka" maxlength="200" value="${esc(b.d.aka)}" placeholder="The professor, Miss Hale"></label>
      <div class="row2">${this.kindBox(b.d.type)}<label>Hangs on <select name="up">${opt('', 'The whole wall', b.up)}${this.tree(mine)}</select></label></div>${this.colorBox(b.d.color)}${this.tagBox(b.d)}
      <fieldset class="facebox"><legend>Picture on the paper</legend><div></div></fieldset>${this.seeBox(b.see)}`, {
      more: '<button class="btn danger" value="cut" formnovalidate>Delete…</button>',
      ready: x => {
        this.wireSee(x); this.wireColor(x); this.wireTags(x); x.elements.up.value = b.up; const box = x.querySelector('.facebox div');
        const show = () => { box.innerHTML = `${[...new Set([face, ...pics.map(p => p.d.pic)].filter(Boolean))].map(p => `<button type="button" class="${p === face ? 'on' : ''}" data-face="${p}" aria-label="Use this picture"><img alt="" data-pic="${p}"></button>`).join('')}<button type="button" class="btn small" data-up>${icon('plus')} Pick a picture</button>${face ? '<button type="button" class="linklike" data-face="">No picture</button>' : ''}<input type="file" accept="image/*" hidden>`; for (const i of box.querySelectorAll('img')) { const u = this.pic(i.dataset.pic, v => { i.src = v; }); if (u) i.src = u; } };
        show(); box.addEventListener('click', e => { const q = e.target.closest('button'); if (!q) return; if ('face' in q.dataset) { face = q.dataset.face; show(); } else box.querySelector('input').click(); });
        box.addEventListener('change', async e => { const file = e.target.files[0]; if (!file) return; try { const { blob } = await shrink(file, 900, 300000); face = await this.book.addPicture(blob); show(); } catch (z) { say(z.status === 0 ? 'No connection, so the picture couldn’t be saved.' : z.message); } });
      },
    });
    if (!f) return; if (f.button === 'cut') return this.remove(id); const up = f.get('up'), place = up !== b.up ? this.freePlace(up) : {};
    this.put({ id, up, see: this.readSee(f), d: { name: String(f.get('name')).trim() || b.d.name, aka: f.get('aka'), type: f.get('type'), color: f.get('color'), tags: tagList(f.get('tags')), when: String(f.get('when')).trim(), face, ...place } });
  }
  tree(skip = new Set()) { const out = []; const walk = (up, n) => { for (const b of [...(this.kids.get(up) || [])].sort((a, c) => cmp(a.d.name, c.d.name))) { if (skip.has(b.id)) continue; out.push(`<option value="${b.id}">${' '.repeat(Math.min(n, 12))}${esc(b.d.name)}</option>`); walk(b.id, n + 1); } }; walk('', 0); return out.join(''); }
  async pickBubble(title, { front = false, skip = null } = {}) {
    const f = await ask(title, `<label>Paper <select name="to" required size="${Math.min(12, Math.max(4, this.by.size + 1))}">${front && skip !== '' ? '<option value="">The whole wall</option>' : ''}${this.tree().replace(new RegExp(`<option value="${skip || '-'}">.*?</option>`), '')}</select></label>`, { yes: 'Choose', ready: (x, d) => { const s = x.elements.to; if (s.options.length) s.selectedIndex = 0; s.addEventListener('dblclick', () => x.requestSubmit(x.querySelector('[value=yes]'))); if (!s.options.length) { x.querySelector('.pop-body').innerHTML = '<p>There are no other papers yet.</p>'; x.querySelector('[value=yes]').remove(); } if (d) s.focus?.(); } });
    return f && f.get('to') !== null ? f.get('to') : null;
  }
  async tieDialog(x) {
    if (!x) return; const had = !!x.id, a = this.items.get(had ? x.d.a : x.a), b = this.items.get(had ? x.d.b : x.b); if (!a || !b) return; const label = had ? x.d.label : '';
    if (had && !this.can(x)) return say(`${this.nameOf(a)} ${label || 'is tied to'} ${this.nameOf(b)}`);
    const twin = !had && this.strings.find(t => this.can(t) && ((t.d.a === a.id && t.d.b === b.id) || (t.d.a === b.id && t.d.b === a.id))); if (twin) return this.tieDialog(twin);
    const f = await ask(`${this.nameOf(a)} and ${this.nameOf(b)}`, `<label>How are they connected? <input name="label" maxlength="60" value="${esc(label)}" placeholder="was seen with" autofocus></label><p class="hint">It reads: ${esc(this.nameOf(a))} <i>was seen with</i> ${esc(this.nameOf(b))}. You can leave it empty.</p>${this.colorBox(had ? x.d.color : '')}${this.seeBox(had ? x.see : 'none')}`, { yes: had ? 'Save' : 'Tie it', more: had ? '<button class="btn danger" value="cut" formnovalidate>Cut the string</button>' : '', ready: q => { this.wireSee(q); this.wireColor(q); } });
    if (!f) return; if (f.button === 'cut') { this.book.remove(x.id); return say('String cut.', 'Undo', () => this.undo()); }
    this.put({ id: had ? x.id : newId(), kind: 's', up: had ? x.up : x.up || '', see: this.readSee(f), d: { a: a.id, b: b.id, label: String(f.get('label')).trim(), color: f.get('color') } });
  }
  async tagPin(id) { const p = this.items.get(id), f = await ask('Tags and date', `${this.tagBox(p.d)}<p class="hint">You can sort the board by both.</p>`, { ready: x => this.wireTags(x) }); if (f) this.put({ id, d: { tags: tagList(f.get('tags')), when: String(f.get('when')).trim() } }); }
  async remove(id) {
    if (isRef(id)) return; const it = this.items.get(id); if (!it) return; const name = this.nameOf(it), mine = this.can(it);
    if (!mine) { if (this.boss && this.edit && await ask(`Delete ${name}?`, `<p>${esc(this.whose(it.owner))} made this. You can’t bring it back for them.</p>`, { yes: 'Delete it', danger: true })) this.book.remove(id); return; }
    const tied = ids => this.strings.filter(t => this.can(t) && (ids.has(t.d.a) || ids.has(t.d.b))).map(t => t.id), done = ids => { const all = new Set(ids); this.book.remove([...ids, ...tied(all)]); say(`Deleted ${name}.`, 'Undo', () => this.undo()); };
    if (it.kind !== 'b') return done([id]);
    const kids = this.below(id).filter(k => this.can(k)), on = x => (this.pins.get(x) || []).filter(p => this.can(p)).map(p => p.id), here = on(id), leave = () => { if (decodeURIComponent(location.hash).includes(`/b/${id}`)) location.hash = it.up ? this.href(it.up) : this.base; };
    if (!kids.length && !here.length && !it.d.text && !it.d.secret) { leave(); return done([id]); }
    const f = await ask(`Delete ${name}?`, kids.length ? `<label class="tick"><input type="radio" name="how" value="one" checked> Only ${esc(name)}${here.length ? ` and the ${here.length} ${here.length === 1 ? 'thing' : 'things'} pinned on it` : ''}. The papers on its board move out</label><label class="tick"><input type="radio" name="how" value="all"> All of it, with the ${kids.length} ${kids.length === 1 ? 'paper' : 'papers'} on its board</label>` : `<p>${here.length ? `The ${here.length} ${here.length === 1 ? 'thing' : 'things'} pinned on it will go too.` : 'What you wrote there will go too.'}</p>`, { yes: 'Delete', danger: true });
    if (!f) return; leave();
    if (f.get('how') === 'all') return done([id, ...here, ...kids.map(k => k.id), ...kids.flatMap(k => on(k.id))]);
    const direct = (this.kids.get(id) || []).filter(k => this.can(k)); this.book.remove([id, ...here, ...tied(new Set([id, ...here]))]); const past = this.book.past.pop();
    const free = this.freePlace(it.up); this.put(direct.map((k, i) => ({ id: k.id, up: it.up, d: { x: free.x + i * 240, y: free.y } }))); if (direct.length) past.push(...this.book.past.pop()); this.book.past.push(past); say(`Deleted ${name}.`, 'Undo', () => this.undo());
  }
  async look(id) {
    const p = this.items.get(id); if (!p) return; const url = await this.book.picture(p.d.pic); if (!url) return say('That picture isn’t here. Check your connection.');
    const d = document.createElement('dialog'), can = this.can(p); d.className = 'look'; d.setAttribute('aria-label', p.d.title || 'Picture');
    d.innerHTML = `<div class="look-in"><div class="plane" style="width:${p.d.pw}px;height:${p.d.ph}px"><img alt="${esc(p.d.title)}" src="${url}" width="${p.d.pw}" height="${p.d.ph}"></div></div><header><b>${esc(p.d.title)}</b>${can ? `<button type="button" data-do="mark" aria-pressed="false">${icon('pin')} Mark a place</button>` : ''}<button type="button" data-do="fit" aria-label="See it all" title="See it all">${icon('fit')}</button><button type="button" data-do="x" aria-label="Close" title="Close">${icon('close')}</button></header><p class="st-tip" hidden></p>`;
    document.body.append(d); d.showModal(); const box = d.firstElementChild, plane = box.firstElementChild, tip = d.querySelector('.st-tip'), cam = { x: 0, y: 0, k: 1 }; let marking = false;
    const now = () => this.items.get(id), apply = () => { plane.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})`; plane.style.setProperty('--inv', 1 / cam.k); }, fit = () => { cam.k = Math.min(box.clientWidth / p.d.pw, box.clientHeight / p.d.ph) * 0.98; cam.x = (box.clientWidth - p.d.pw * cam.k) / 2; cam.y = (box.clientHeight - p.d.ph * cam.k) / 2; apply(); };
    const draw = () => { plane.querySelectorAll('.flag').forEach(x => x.remove()); (now()?.d.marks || []).forEach((m, i) => { const b = document.createElement('button'), to = this.by.get(m.to); b.type = 'button'; b.className = `flag${m.hid ? ' hid' : ''}${to ? ' to' : ''}`; b.dataset.i = i; b.style.left = `${m.x * 100}%`; b.style.top = `${m.y * 100}%`; b.style.setProperty('--c', COLORS[to?.d.color] || '#e8938a'); b.innerHTML = `${icon('pin')}<span>${esc(m.label || to?.d.name || 'A place')}</span>`; plane.append(b); }); };
    const save = marks => { this.put({ id, d: { marks } }); draw(); }, mode = on => { marking = on; d.classList.toggle('marking', on); d.querySelector('[data-do=mark]')?.setAttribute('aria-pressed', String(on)); tip.textContent = on ? 'Click the place on the picture.' : ''; tip.hidden = !on; };
    const edit = async (i, at) => {
      const m = i >= 0 ? now().d.marks[i] : { ...at, to: '', label: '', hid: this.dm }, f = await ask(i >= 0 ? 'Change this place' : 'Mark a place', `<label>Goes to a paper <select name="to"><option value="">No paper, only a name</option>${this.tree()}</select></label><label>Name on the picture <input name="label" maxlength="80" value="${esc(m.label)}" placeholder="The paper’s name, if you leave this empty"></label>${this.dm ? `<label class="tick"><input type="checkbox" name="hid" value="1" ${m.hid ? 'checked' : ''}> Hide this place from players</label>` : ''}`, { yes: i >= 0 ? 'Save' : 'Mark it', more: i >= 0 ? '<button class="btn danger" value="cut">Remove it</button>' : '', ready: x => { x.elements.to.value = m.to; } });
      if (!f) return; const marks = structuredClone(now().d.marks); if (f.button === 'cut') marks.splice(i, 1); else { const n = { x: m.x, y: m.y, to: f.get('to'), label: String(f.get('label')).trim(), hid: !!f.get('hid') }; if (!n.to && !n.label) return; if (i >= 0) marks[i] = n; else marks.push(n); } save(marks);
    };
    gestures(box, {
      what: e => { const b = e.target.closest('.flag'); return b && can ? { i: Number(b.dataset.i), b } : null; }, pan: (dx, dy) => { cam.x += dx; cam.y += dy; apply(); },
      zoom: (f, x, y) => { const k = Math.max(0.05, Math.min(8, cam.k * f)); cam.x = x - ((x - cam.x) / cam.k) * k; cam.y = y - ((y - cam.y) / cam.k) * k; cam.k = k; apply(); },
      drag: (dx, dy, q, t) => { t.b.style.left = `${parseFloat(t.b.style.left) + (dx / cam.k / p.d.pw) * 100}%`; t.b.style.top = `${parseFloat(t.b.style.top) + (dy / cam.k / p.d.ph) * 100}%`; }, drop: (t, g) => { if (!g.moved) return; const marks = structuredClone(now().d.marks), c = v => Math.max(0, Math.min(1, parseFloat(v) / 100)); Object.assign(marks[t.i], { x: c(t.b.style.left), y: c(t.b.style.top) }); save(marks); },
      tap: (e, q) => { const b = e.target.closest('.flag'); if (marking) { mode(false); const x = (q.x - cam.x) / cam.k / p.d.pw, y = (q.y - cam.y) / cam.k / p.d.ph; if (x >= 0 && x <= 1 && y >= 0 && y <= 1) edit(-1, { x, y }); return; } if (!b) return; const m = now().d.marks[b.dataset.i]; if (m.to && this.by.has(m.to)) { d.close(); this.go(m.to); } else if (can) edit(Number(b.dataset.i)); },
      menu: e => { const b = e.target.closest('.flag'); if (b && can) edit(Number(b.dataset.i)); },
    });
    d.querySelector('header').addEventListener('click', e => { const a = e.target.closest('button')?.dataset.do; if (a === 'x') d.close(); if (a === 'fit') fit(); if (a === 'mark') mode(!marking); }); d.addEventListener('close', () => { d.remove(); removeEventListener('resize', fit); removeEventListener('hashchange', off); }); const off = () => d.open && d.close(); addEventListener('hashchange', off); addEventListener('resize', fit);
    d.addEventListener('keydown', e => { const b = e.target.closest?.('.flag'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const m = now().d.marks[b.dataset.i]; if (m.to) { d.close(); this.go(m.to); } else if (can) edit(Number(b.dataset.i)); } }); draw(); fit();
  }

  /** Everything that can be pinned, except sticky notes and new pictures. Resolves with its details, or null. */
  async askPin(t, it = null) {
    const d = it?.d || {}, note = `<label>A note about it <textarea name="text" rows="3" maxlength="20000">${esc(d.text || '')}</textarea></label>`, yes = it ? 'Save' : 'Pin it', val = (f, k) => String(f.get(k) || '').trim();
    if (t === 'list') {
      const f = await ask(it ? 'Change the list' : 'A checklist', `<label>Title <input name="title" maxlength="120" value="${esc(d.title || '')}" placeholder="Ask at the library" autofocus></label><label>One thing on each line <textarea name="items" rows="7">${esc((d.items || []).map(i => i.t).join('\n'))}</textarea></label>`, { yes }); if (!f) return null;
      const was = [...(d.items || [])]; return { title: val(f, 'title'), items: String(f.get('items')).split('\n').map(x => x.trim()).filter(Boolean).map(x => { const i = was.findIndex(w => w.t === x); return { t: x, done: i >= 0 ? was.splice(i, 1)[0].done : false }; }) };
    }
    if (t === 'picture') { const f = await ask('About this picture', `<label>Title <input name="title" maxlength="120" value="${esc(d.title || '')}"></label>${note}${this.dm ? `<label>Only you see this <textarea name="dm" rows="3" maxlength="6000">${esc(d.dm || '')}</textarea></label>` : ''}<p class="hint">Open it big to mark places on it.</p>`, { yes }); return f && { title: val(f, 'title'), text: val(f, 'text'), ...(this.dm ? { dm: val(f, 'dm') } : {}) }; }
    if (t === 'sheet') {
      const list = this.characters(); if (!list.length) { say('No investigators are in this campaign yet.'); return null; }
      const f = await ask('An investigator', `<label>Investigator <select name="char">${list.map(c => opt(c.id, `${c.name} (${c.line})`, d.char)).join('')}</select></label>${note}<p class="hint">It stays up to date with the sheet.</p>`, { yes }); if (!f) return null; const c = this.sheet(f.get('char')); return { char: f.get('char'), title: c?.name || '', line: c?.line || '', text: val(f, 'text') };
    }
    if (t === 'music' || t === 'link') {
      const f = await ask(t === 'music' ? 'Music' : 'A web link', `<label>Link <input name="url" type="url" required value="${esc(d.url || '')}" placeholder="https://" autofocus></label>${t === 'music' ? '<p class="hint">Songs, albums and playlists from YouTube, Spotify, SoundCloud and Apple Music play right here. So do links to sound files.</p>' : ''}<label>Name <input name="title" maxlength="120" value="${esc(d.title || '')}" placeholder="What it is"></label>${note}`, { yes, ready: x => { const u = x.elements.url, test = () => u.setCustomValidity(webLink(u.value) ? '' : 'Paste a whole link, starting with https://'); u.addEventListener('input', test); test(); } });
      return f && { url: webLink(val(f, 'url')), title: val(f, 'title'), text: val(f, 'text') };
    }
    if (t === 'bubble') { if (it) { const f = await ask(this.nameOf(it), note, { yes }); return f && { text: val(f, 'text') }; } const to = await this.pickBubble('Pin a card for another paper'); return to ? { to } : null; }
    return null;
  }
}

// ------------------------------------------------------------------ the page
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
let now = null, live = null;      // the page that's open, and its story, so zoom and place are kept between pages
export function leave() { if (!now) return; const n = now; now = null; n.S.flush(); n.S.page?.end(); n.S.page = null; n.off(); clearInterval(n.timer); document.removeEventListener('keydown', n.key); window.removeEventListener('hashchange', leave); }

/** The board's page. parts: what's after /wall in the address. */
export async function wallView(id, parts, params, site) {
  leave(); await styles(); const here = location.hash; let camp = book.get(id); if (!camp) { await book.fresh?.(0); camp = book.get(id); } if (location.hash !== here) return;
  if (camp?.d?.g !== G || camp.d.t !== 'case') { site.view.innerHTML = '<section class="page coc"><h1>That campaign isn’t here</h1><p><a href="#/coc/campaigns">Your campaigns</a></p></section>'; return; } remember(id);
  if (live?.camp.id !== id || live.me !== me()) live = new Story(book, camp); const S = live; S.refresh();
  const at = parts[0] === 'b' ? decodeURIComponent(parts[1] || '') : '', b = S.by.get(at); site.setTitle(b ? b.d.name : `${camp.d.name}: detective board`); S.jump = params.get('pin') || '';
  const seen = S.members.find(p => p.id === S.as), any = S.dm && S.edit && web(camp.d).papers.length > 0;
  site.view.innerHTML = `<section class="page coc coc-wall story at-board"><header class="wl-head"><h1>${esc(camp.d.name)}</h1>${tabsOf(camp, 'wall')}<div class="st-do">${any ? `<label class="st-as">Show <select name="all"><option value="1">Everything in the book</option><option value="" ${S.all ? '' : 'selected'}>Only what they’ve found</option></select></label>` : ''}${S.dm && S.members.length ? `<label class="st-as">See it as <select name="as"><option value="gm">Me, the Keeper</option>${S.members.map(p => `<option value="${p.id}" ${p.id === S.as ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : ''}${S.edit ? btn('undo', 'undo', 'Undo') + btn('redo', 'redo', 'Redo') : ''}</div></header>
    ${!S.edit ? `<p class="st-banner as">You’re seeing what <b>${esc(seen?.name || 'this player')}</b> sees, apart from anything they keep to themselves. <button type="button" class="linklike" data-do="me">Back to your own view</button></p>` : ''}<div class="st-page"></div></section>`;
  const root = site.view.firstElementChild, host = root.querySelector('.st-page'), again = () => { S.flush(); wallView(id, parts, new URLSearchParams(location.hash.split('?')[1] || ''), site); };
  const missing = () => !!at && !S.by.has(at), was = missing(), who = () => JSON.stringify(S.members), table0 = who(); let page = null, wait = 0;
  if (was) host.innerHTML = `<div class="coc-panel"><h2>That paper isn’t here</h2><p>${S.dm && S.edit ? 'It may have been deleted.' : 'It may be gone, or not found yet.'}</p><p><a class="btn" href="${S.href()}">Back to the whole wall</a></p></div>`; else page = boardView(S, host, at); S.page = page;
  const bars = () => { const u = root.querySelector('[data-do=undo]'), r = root.querySelector('[data-do=redo]'); if (u) { u.disabled = !book.past.length; r.disabled = !book.future.length; } }, show = () => { if (!root.isConnected) return; if (!book.get(id)) { location.hash = '#/coc/campaigns'; return; } bars(); if (missing() !== was || who() !== table0) again(); else page?.refresh(); };
  function changed(why) { clearTimeout(wait); if (why === 'there' && page?.busy()) { wait = setTimeout(() => root.isConnected && changed(why), 400); return; } S.refresh(); calm(show); }
  const key = e => { if (typing() || document.querySelector('dialog[open]') || !(e.ctrlKey || e.metaKey)) return; const k = e.key.toLowerCase(); if (k === 'z' && !e.shiftKey) { e.preventDefault(); S.undo(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); S.redo(); } };
  bars(); previews(root, x => S.by.get(x)); document.addEventListener('keydown', key); window.addEventListener('hashchange', leave); if (S.edit) S.settle();
  now = { S, key, off: book.listen(changed), timer: setInterval(() => { if (document.visibilityState === 'visible') book.fresh(9000); }, 10000) }; book.fresh(3000);
  const seeAs = as => { S.flush(); S.as = as; S.cams = {}; S.refresh(); if (at && !S.by.has(at)) location.hash = S.href(); else again(); };
  root.querySelector('[name=as]')?.addEventListener('change', e => seeAs(e.target.value === 'gm' ? S.me : Number(e.target.value))); root.querySelector('[name=all]')?.addEventListener('change', e => { S.all = !!e.target.value; S.cams = {}; S.refresh(); if (at && !S.by.has(at)) location.hash = S.href(); else again(); });
  root.addEventListener('click', e => { const d = e.target.closest('button')?.dataset.do; if (d === 'undo') S.undo(); if (d === 'redo') S.redo(); if (d === 'me') seeAs(S.me); });
}
