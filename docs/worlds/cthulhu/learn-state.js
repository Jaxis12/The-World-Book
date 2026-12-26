// The tutorial's memory and its lessons. The lessons are private (they teach the owner's books), so they arrive as a pack of their own,
// game-cthulhu-tutorial ({ game: 'cthulhu', tutorial: true, parts, lessons, practice }): data.js keeps it apart from the books. What a person
// chose, finished and where they stopped is kept in this browser only.
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { COC, get } from './data.js';
import { one, save, fresh, list as sheets } from './sheet.js';
import { G, me, cases, caseFrom, remember } from './table.js';

const START = { v: 1, picked: [], done: {}, skip: {}, at: '', step: 0, on: false, walk: false, made: { pc: [], case: [] }, pc: '', case: '', story: '' };
const key = () => `coc.learn.${me()}`;
let kept = null, whose = '';
/** What's remembered. Changing it: note({ … }). */
export function mind() {
  if (whose === key() && kept) return kept; whose = key(); let was = null; try { was = JSON.parse(localStorage.getItem(whose) || 'null'); } catch { /* unreadable: start fresh */ }
  const w = was && typeof was === 'object' ? was : {}; kept = { ...structuredClone(START), ...w, made: { pc: [...(w.made?.pc || [])], case: [...(w.made?.case || [])] }, done: { ...w.done }, skip: { ...w.skip }, picked: Array.isArray(w.picked) ? w.picked : [] }; return kept;
}
export function note(x) { Object.assign(mind(), x); try { localStorage.setItem(key(), JSON.stringify(kept)); } catch { /* private mode: it lasts until the page closes */ } return kept; }
/** Forgets what was finished, but not the practice things, so they can still be deleted. */
export const forget = () => note({ ...structuredClone(START), made: mind().made, pc: mind().pc, case: mind().case, story: mind().story });

export const pack = () => COC.tutorial;
/** The parts that can be ticked, in the order they run: [{ id, name, about, lessons, top }]. The story part has two of its own (subs). */
export const parts = () => (pack()?.parts || []).flatMap(p => (p.subs ? p.subs.map(s => ({ ...s, top: p })) : [{ ...p, top: p }])).map(p => ({ ...p, lessons: (pack().lessons || []).filter(l => l.part === p.id) }));
export const lesson = id => (pack()?.lessons || []).find(l => l.id === id);
export const partOf = l => parts().find(p => p.id === l?.part);
/** The lessons that follow each other for what was ticked. */
export const line = () => parts().filter(p => mind().picked.includes(p.id)).flatMap(p => p.lessons);
/** The lesson before or after one: in the ticked parts if it's there, else in its own part. */
export function beside(id, by) { const l = line(), own = l.some(x => x.id === id) ? l : partOf(lesson(id))?.lessons || [], i = own.findIndex(x => x.id === id); return own[i + by] || null; }
export function finish(id) { const m = mind(), skip = { ...m.skip }; delete skip[id]; note({ done: { ...m.done, [id]: Date.now() }, skip }); }
export const pass = id => { if (!mind().done[id]) note({ skip: { ...mind().skip, [id]: 1 } }); };

// ---- the investigator and the campaigns the lessons use
const myCase = id => { const v = id && book.get(id); return v?.d?.g === G && v.d.t === 'case' && v.owner === me() ? v : null; };
export const pc = () => { const c = mind().pc && one(mind().pc); return c && c.owner === me() ? c : null; };
export const own = () => myCase(mind().case);
export const story = () => myCase(mind().story);
export const myCases = () => cases().filter(v => v.owner === me() && !v.d.over);
/** What hangs on the practice campaign's wall. */
const hung = t => (own() ? book.all('a').filter(i => i.d.g === G && i.d.v === own().id && !i.d.ref && !i.d.up && (t ? i.d.t === t : i.d.t === 'b' || i.d.t === 'p')) : []);
/** What a lesson needs and what's still missing: 'pc' an investigator, 'case' your own practice campaign, 'crew' the investigator in it, 'wall' a paper and a second pin on its board, 'story' the ready-made one. */
export const has = need => ({ pc: () => !!pc(), case: () => !!own(), story: () => !!story(), wall: () => hung('b').length > 0 && hung().length > 1, crew: () => !!pc() && !!own() && pc().case === own().id })[need]?.() ?? true;
const made = (kind, id) => { const m = mind().made; note({ made: { ...m, [kind]: [...new Set([...m[kind], id])] } }); return id; };
let known = null;
/** What was there when a lesson's steps began, so that anything made while they run can be found again for clearing up, on whatever step the card is. */
export const begin = () => { known = new Set(book.all('a').filter(x => x.owner === me() && x.d?.g === G && x.d.t === 'case').map(x => x.id).concat(sheets().map(c => c.id))); };
/** The page of something new was opened, straight from the page that makes it: { kind: 'pc' | 'case', id }, once. Never something that was there before. */
export function news(path, from) {
  if (!known) { begin(); return null; } if (!/^#\/coc\/(investigators\/new|campaigns)$/.test(from)) return null;
  const m = /^#\/coc\/(?:investigators\/(?!new$)([a-z0-9]+)|c\/([A-Za-z0-9_-]+)\/wall)$/.exec(path), id = m && (m[1] || m[2]); if (!id || known.has(id)) return null; if (m[1] ? one(id)?.owner !== me() : !myCase(id)) return null; known.add(id); made(m[1] ? 'pc' : 'case', id); return { kind: m[1] ? 'pc' : 'case', id };
}
/** Called when the reader made something during a lesson: 'pc', 'case' or 'story'. */
export function keep(what, id) { made(what === 'pc' ? 'pc' : 'case', id); note({ [what]: id }); }
export function make(need) {
  if (need === 'pc') { const c = save(fresh({ ...pack().practice.pc, id: '', chars: { ...pack().practice.pc.chars } })); keep('pc', c.id); return c.id; }
  if (need === 'crew') { if (!own()) make('case'); if (!pc()) make('pc'); save({ ...pc(), case: own().id }); return own().id; }
  if (need === 'wall') { if (!own()) make('case'); const v = own().id; book.put(pack().practice.wall.map((x, i) => ({ id: newId(), kind: 'a', see: 'none', d: { text: '', color: '', when: '', x: (i % 3) * 270, y: Math.floor(i / 3) * 260 + hung().length * 60, z: i, w: 200, ...x, g: G, v, sh: 'none', up: '' } })), { undo: false }); return v; }
  const p = pack().practice, id = newId(), d = caseFrom(need === 'story' ? { name: p.story.name, chapter: p.story.chapter, date: (get('chapters', p.story.chapter)?.when || '').slice(0, 40) } : { name: p.case.name, date: p.case.date });
  book.put({ id, kind: 'a', see: [0, me()], d }, { undo: false }); remember(id); keep(need, id); return id;
}
/** The practice things that are still there. */
export const left = () => ({ pc: mind().made.pc.map(id => one(id)).filter(Boolean), case: mind().made.case.map(myCase).filter(Boolean) });
/** Puts the ids into an address or a selector: {pc}, {case}, {story}. */
export const fill = t => String(t || '').replace(/\{(pc|case|story)\}/g, (m, k) => mind()[k] || 'none');
export const signedIn = () => !!cloud.who() && !cloud.who().off;
