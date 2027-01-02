// The detective board's papers and red string, worked out from the book and from what the Keeper has ticked in the campaign. Nothing of it is
// saved: a paper is a chapter (ch~id), a place or scene (pl~id), a handout (ha~id) or a person with a portrait (pe~id). No page here, so it can be tested.
import { COC, get, picOf, brief, ticked, allTicked } from './data.js';
import { leads, clueId } from './table.js';

export const REF = /^(ch|pl|ha|pe)~/;
export const isRef = id => REF.test(id || '');
export const WIDTH = { folder: 230, place: 200, scene: 200, event: 200, setting: 200, photo: 120, paper: 150 };
/** A number that is always the same for the same words, for tilts. */
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const tilt = id => ((hash(id) % 90) / 10 - 4.5) * 0.8;

/** The chapters one campaign can move through: all of a campaign book, or only the scenario itself (a rulebook has one or two loose ones). */
export function chaptersOf(d) { const c = get('chapters', d.chapter); if (!c) return []; const all = COC.chapters.filter(x => x.src === c.src); return all.length > 3 || c.many ? all : [c]; }

/** What the investigators know: { ref: 'found' | 'lead' }. */
export function known(d) {
  const out = {}, on = (list, k) => { for (const id of allTicked(d, list)) out[`${k}~${id}`] = 'found'; }; on('seen', 'pl'); on('papers', 'ha'); on('met', 'pe');
  for (const l of leads(d)) out[`pl~${l.to}`] ||= 'lead'; if (d.chapter) out[`ch~${d.chapter}`] = 'found';
  for (const ref of Object.keys(out)) { const [k, id] = ref.split('~'), x = k === 'pl' ? get('places', id) : k === 'ha' ? get('handouts', id) : k === 'pe' ? get('people', id) : null; if (x?.chapter) out[`ch~${x.chapter}`] ||= 'found'; }
  return out;
}
/** Everything on the board of a campaign: { papers: [{ ref, up, type, name, sub, pic, width, x, y }], ties: [{ a, b, why, found }] }. */
export function web(d) {
  const chapters = chaptersOf(d), one = chapters.length < 2 && !chapters[0]?.many, papers = [], ties = new Map(), by = new Map();
  const add = p => { by.set(p.ref, p); papers.push({ width: WIDTH[p.type], ...p }); };
  const tie = (a, b, why, found) => { if (a === b || !by.has(a) || !by.has(b)) return; const k = [a, b].sort().join('|'), had = ties.get(k); if (!had) ties.set(k, { a, b, why, found }); else if (found && !had.found) Object.assign(had, { found, why }); };
  if (!one) for (const c of chapters) add({ ref: `ch~${c.id}`, up: '', type: 'folder', name: c.name, sub: [c.where, c.when].filter(Boolean).join(', ') });
  const homes = new Map();
  for (const c of chapters) {
    const up = one ? '' : `ch~${c.id}`;
    for (const p of COC.places) if (p.chapter === c.id) add({ ref: `pl~${p.id}`, up, type: WIDTH[p.kind] ? p.kind : 'place', name: p.name, sub: brief(gist(p.text), 90) });
    for (const h of COC.handouts) if (h.chapter === c.id) add({ ref: `ha~${h.id}`, up, type: 'paper', name: h.title || h.name, sub: h.name, pic: `h-${h.id}` });
    for (const n of COC.people) if (n.chapter === c.id && picOf(n.id)) add({ ref: `pe~${n.id}`, up, type: 'photo', name: n.name, sub: n.tag || '', pic: n.id });
  }
  const places = COC.places.filter(p => by.has(`pl~${p.id}`));
  for (const p of places) {
    (p.clues || []).forEach((c, i) => { for (const t of c.to || []) tie(`pl~${p.id}`, `pl~${t}`, brief(c.text, 90), ticked(d, 'clues', clueId(p.id, i))); });
    for (const t of p.to || []) tie(`pl~${p.id}`, `pl~${t}`, '', ticked(d, 'seen', p.id));
  }
  // A handout hangs beside the place it's found in, a person beside the first place they're at.
  const beside = (ref, place, why) => { if (by.has(`pl~${place}`) && by.get(`pl~${place}`).up === by.get(ref).up && !homes.has(ref)) homes.set(ref, `pl~${place}`); tie(ref, `pl~${place}`, why, true); };
  for (const h of COC.handouts) if (by.has(`ha~${h.id}`)) { for (const w of h.where || []) beside(`ha~${h.id}`, w, 'Found here'); for (const t of h.to || []) tie(`ha~${h.id}`, `pl~${t}`, 'Points here', ticked(d, 'papers', h.id)); }
  for (const n of COC.people) if (by.has(`pe~${n.id}`)) { const at = [...(n.where || []), ...places.filter(p => p.people?.includes(n.id)).map(p => p.id)]; for (const w of [...new Set(at)].slice(0, 2)) beside(`pe~${n.id}`, w, 'Met here'); }
  // Between chapters: a scene or handout whose own text names something of another chapter. Solid once that scene was visited or that handout given.
  if (!one) for (const [k, l, on] of [['pl', places, 'seen'], ['ha', COC.handouts.filter(h => by.has(`ha~${h.id}`)), 'papers']]) for (const x of l) {
    for (const [, kind, id] of JSON.stringify(x, (key, v) => (key === 'pic' ? undefined : v)).matchAll(/\[\[([pnh]):([^|\]]+)/g)) {
      const [list, r] = { p: ['places', 'pl'], n: ['people', 'pe'], h: ['handouts', 'ha'] }[kind], t = get(list, id), far = `ch~${t?.chapter}`; if (!t || t.chapter === x.chapter || !by.has(far)) continue;
      tie(`${k}~${x.id}`, by.has(`${r}~${id}`) ? `${r}~${id}` : far, `${x.title || x.name}: ${t.name}`, ticked(d, on, x.id));
    }
  }
  const list = [...ties.values()]; for (const up of new Set(papers.map(p => p.up))) arrange(papers.filter(p => p.up === up), list, homes);
  for (const p of papers) { const [k, id] = p.ref.split('~'), x = get({ ch: 'chapters', pl: 'places', ha: 'handouts', pe: 'people' }[k], id); if (x?.at) [p.x, p.y] = x.at; }      // shown by a Keeper: it hangs where it hangs for them
  return { papers, ties: list };
}
/** Papers the Keeper hung up for everyone although nothing led there. */
export const given = d => (Object.values(d.shown || {}).some(Boolean) ? Object.fromEntries(web(d).papers.filter(p => d.shown[hash(p.ref).toString(36)]).map(p => [p.ref, 'found'])) : {});
/** A place's text for its paper: without the list of links the book starts some scenes with, unless there is nothing else. */
const gist = t => { const l = String(t || '').split('\n').filter(x => !/^\s*[-*]\s*(\*\*)?links?\b/i.test(x)).join('\n').trim(); return l || String(t || '').replace(/^\s*[-*]\s*/, ''); };
/** Hangs papers in rows: each place with its handouts and photos beside it, places that a clue connects close together, loose background last. */
function arrange(papers, ties, homes) {
  const by = new Map(papers.map(p => [p.ref, p])), next = new Map(papers.map(p => [p.ref, []])); for (const t of ties) if (by.has(t.a) && by.has(t.b)) { next.get(t.a).push(t.b); next.get(t.b).push(t.a); }
  const heads = papers.filter(p => !homes.has(p.ref)), line = [], seen = new Set(), last = p => p.type === 'setting' && !next.get(p.ref).length;
  for (const p of [...heads.filter(p => !last(p)), ...heads.filter(last)]) { const q = [p.ref]; while (q.length) { const r = q.shift(); if (seen.has(r) || homes.has(r)) continue; seen.add(r); line.push(by.get(r)); q.push(...next.get(r)); } }
  const boxes = line.map(p => { const sat = papers.filter(s => homes.get(s.ref) === p.ref); return { p, sat, w: p.width + sat.reduce((n, s) => n + s.width * 0.86, 0) + 74, h: sat.length ? 270 : 190 }; });
  const wide = Math.max(1150, Math.sqrt(boxes.reduce((n, b) => n + b.w * (b.h + 60), 0) * 1.75)); let x = 0, y = 0, tall = 0, row = [], flip = false;
  const end = () => { const total = x; if (flip) for (const b of row) b.x = total - b.x - b.w; row = []; y += tall + 62; x = 0; tall = 0; flip = !flip; };      // every other row runs back, so what follows stays near
  for (const b of boxes) { if (x && x + b.w > wide) end(); b.x = x; b.y = y; row.push(b); x += b.w; tall = Math.max(tall, b.h); } end();
  for (const b of boxes) { const j = hash(b.p.ref); b.p.x = Math.round(b.x + (j % 26)); b.p.y = Math.round(b.y + ((j >> 5) % 44)); let at = b.x + b.p.width + 26; b.sat.forEach((s, i) => { const k = hash(s.ref); s.x = Math.round(at); s.y = Math.round(b.y + (i % 2 ? 74 : 8) + (k % 22)); at += s.width * 0.86; }); }
}
