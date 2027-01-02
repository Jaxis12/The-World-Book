// Published stories are secret: their packs (dm-cthulhu-<story>-<part>, marked hidden) only go to the DM and to players the DM lets run one.
// So what a Keeper shows has to travel by itself. For every paper the players have, the Keeper's browser saves one small item in the campaign
// (kind 'a', t 'shown': k the list, x only what may be known, pic its picture), and a player's browser puts those into COC as if they came from a pack.
// Everything else (the wall, leads, handouts) then works the same for both. Nothing about what isn't found is ever in such an item.
import { COC, LISTS, get, allTicked, ticked } from './data.js';
import { clueId } from './table.js';
import { book, newId } from '../../js/shared/saved.js';
import { given, hash, known, web } from './web.js';

const G = 'cthulhu', KIND = { ch: 'chapters', pl: 'places', ha: 'handouts', pe: 'people', m: 'maps', s: 'spells', t: 'tomes', a: 'artifacts' }, LET = { p: 'pl', n: 'pe', h: 'ha', m: 'm', s: 's', t: 't', a: 'a' };
const ART = { handouts: id => `h-${id}`, maps: id => `m-${id}`, people: id => id }, BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const pick = (x, ...k) => Object.fromEntries(k.filter(f => x[f] !== undefined).map(f => [f, x[f]]));
/** Everything the players of a campaign have: { ref: 'found' | 'lead' }, maps and books of magic the Keeper showed them too. */
export const has = d => { const out = { ...known(d), ...given(d) }; for (const id of allTicked(d, 'maps')) out[`m~${id}`] = 'found'; for (const ref of allTicked(d, 'lore')) out[ref] = 'found'; return out; };

/** What goes to the players, from the Keeper's own book: [{ key, k, x, art }]. Only things of a hidden story: the rest they have themselves. */
export function pieces(d) {
  const all = has(d), at = new Map(web(d).papers.map(p => [p.ref, [p.x, p.y]])), out = [], on = ref => !!all[ref];
  // A link to something they don't have becomes plain words.
  const safe = t => String(t || '').replace(/\[\[([a-z]):([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m, l, id, says) => { const k = LET[l], x = k && get(KIND[k], id); return !x?.hidden || on(`${k}~${id}`) ? m : says || x.title || x.name || ''; });
  for (const [ref, state] of Object.entries(all)) {
    const [k, id] = ref.split('~'), x = get(KIND[k], id); if (!x?.hidden) continue; const o = { ...pick(x, 'id', 'name', 'chapter'), ...(at.has(ref) ? { at: at.get(ref) } : {}) };
    if (k === 'ch') Object.assign(o, pick(x, 'where', 'when'), { from: x.src, many: COC.chapters.filter(c => c.src === x.src).length > 3, n: COC.chapters.indexOf(x) });
    if (k === 'pl') {
      o.kind = x.kind; if (state === 'found') { o.to = (x.to || []).filter(t => on(`pl~${t}`)); o.people = (x.people || []).filter(p => on(`pe~${p}`)); }
      const l = (x.clues || []).map((c, i) => (ticked(d, 'clues', clueId(id, i)) ? { text: safe(c.text), to: (c.to || []).filter(t => on(`pl~${t}`)), ...(c.handout && on(`ha~${c.handout}`) ? { handout: c.handout } : {}) } : {})); while (l.length && !l[l.length - 1].text) l.pop(); if (l.length) o.clues = l;
    }
    if (k === 'ha') Object.assign(o, pick(x, 'title'), { text: safe(x.text), where: (x.where || []).filter(p => on(`pl~${p}`)), to: (x.to || []).filter(p => on(`pl~${p}`)) });
    if (k === 'pe') { o.kind = 'met'; o.where = (x.where || []).filter(p => on(`pl~${p}`)); }
    if ('sta'.includes(k)) Object.assign(o, pick(x, 'cost', 'time', 'about', 'sanity', 'mythos', 'rating', 'study'), { text: safe(x.text) });
    out.push({ key: ref, k: KIND[k], x: JSON.parse(JSON.stringify(o)) });      // without what isn't there
    if (ART[KIND[k]]) { const want = ART[KIND[k]](id); for (const a of COC.art) if (a.hidden && (a.id === want || a.id.startsWith(`${want}--`))) out.push({ key: `pic~${a.id}`, k: 'art', x: pick(a, 'id', 'w', 'h'), art: a.pic }); }
  }
  return out;
}
const idOf = (camp, key) => `cs${camp.slice(0, 12)}${hash(key).toString(36)}`, same = (a, b) => JSON.stringify(a) === JSON.stringify(b), blobOf = async u => (await fetch(u)).blob();
const sorted = v => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v);
/** Brings what the players have up to date with the campaign. Only its Keeper's browser does anything. Resolves with how many things changed. */
export async function share(id, b = book, blob = blobOf) {
  const v = b.get(id); if (!v || v.d?.t !== 'case' || v.owner !== b.me()) return 0; const c = v.d.chapter && get('chapters', v.d.chapter); if (v.d.chapter && (!c || c.shown)) return 0;      // a Keeper without the story (any more): what was shown stays
  const see = [...new Set([0, v.owner, ...(v.d.who || [])])], had = new Map(b.all('a').filter(x => x.d.g === G && x.d.t === 'shown' && x.d.v === id).map(x => [x.id, x])), late = [], keep = new Set();
  for (const p of pieces(v.d)) {
    const i = idOf(id, p.key), was = had.get(i), d = { g: G, t: 'shown', v: id, k: p.k, x: p.x, pic: was?.d.pic || '' }; keep.add(i);
    if (p.art && !d.pic) { d.pic = b.all('a').find(x => x.owner === b.me() && x.d.g === G && x.d.t === 'shown' && x.d.k === 'art' && x.d.pic && x.d.x?.id === p.x.id)?.d.pic || await b.addPicture(await blob(p.art)).catch(() => ''); if (!d.pic) continue; }      // no connection now: next time
    if (!was || !same(was.see, see) || !same(sorted({ x: was.d.x, pic: was.d.pic }), sorted({ x: d.x, pic: d.pic }))) late.push({ id: i, kind: 'a', see, d });
  }
  const gone = [...had.keys()].filter(i => !keep.has(i)); if (!b.get(id)) return 0;
  if (late.length) b.put(late, { undo: false }); if (gone.length) b.remove(gone, { undo: false }); return late.length + gone.length;
}
let line = Promise.resolve(); const waits = new Map();
/** The same a moment later, one campaign after another, so ten ticks in a row are one save. */
export function soon(id) { clearTimeout(waits.get(id)); waits.set(id, setTimeout(() => { waits.delete(id); line = line.then(() => share(id)).catch(() => 0); }, 300)); }

let last = ''; const urls = new Map();
/** Puts what was shown to this person into COC. True when something changed. Entries a pack already has stay as they are. */
export function take(b = book) {
  const mine = b.all('a').filter(x => x.d.g === G && x.d.t === 'shown' && LISTS.includes(x.d.k) && x.d.x?.id && x.owner !== b.me()), now = `${COC.made}|${mine.map(x => `${x.id}@${JSON.stringify(x.d.x)}@${x.d.pic ? `${x.d.pic}${urls.get(x.d.pic) ? '+' : ''}` : ''}`).sort().join()}`;
  if (now === last) return false;
  for (const k of LISTS) if (COC[k].some(x => x.shown)) COC[k] = COC[k].filter(x => !x.shown); for (const k of LISTS) COC.by[k] = new Map(COC[k].filter(x => x.id).map(x => [x.id, x]));
  for (const { d } of mine) {
    const was = COC.by[d.k].get(d.x.id); if (was && !was.shown) continue; const e = { ...d.x, src: d.k === 'chapters' ? d.x.from || '' : 'shown', shown: true };
    if (d.k === 'art') { e.pic = urls.get(d.pic) || BLANK; if (!urls.has(d.pic)) { urls.set(d.pic, ''); b.picture(d.pic).then(u => { if (u) { urls.set(d.pic, u); take(b); b.tell('there'); } else urls.delete(d.pic); }); } }
    if (was) { if (d.k === 'places') was.clues = Array.from({ length: Math.max(was.clues?.length || 0, e.clues?.length || 0) }, (_, i) => (was.clues?.[i]?.text ? was.clues[i] : e.clues?.[i] || {})); continue; }      // the same place in two campaigns
    COC[d.k].push(e); COC.by[d.k].set(e.id, e);
  }
  COC.chapters.sort((a, z) => (a.shown && z.shown ? (a.n || 0) - (z.n || 0) : 0)); last = now; return true;
}

/** Who may run a published story beside the DM. Only an item of the DM's own counts; the server looks at the same one (worker.js, mayRun). */
const runsItem = (story, b) => b.all('a').find(x => x.owner === 0 && x.d.g === G && x.d.t === 'runs' && x.d.from === story);
export const runners = (story, b = book) => runsItem(story, b)?.d.who || [];
export function letRun(story, who, b = book) { const had = runsItem(story, b); if (!who.length) { if (had) b.remove(had.id, { undo: false }); return; } b.put({ id: had?.id || newId(), kind: 'a', see: 'none', d: { g: G, t: 'runs', from: story, who } }, { undo: false }); }
