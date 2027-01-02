// Call of Cthulhu's side of the investigators' own pages (js/together/): what hangs on their board, and what a Keeper or a player needs for the evening. The story guide comes from the scenes of the
// story being played: one point for each scene, or for a long chapter one for each section of the book. Only the Keeper has the story, so only they get a guide.
import { partyPages } from '../../js/together/page.js';
import { tableUrl } from '../../js/maps/play.js';
import { COC, brief, get, nameOf, ticked } from './data.js';
import { book } from '../../js/shared/saved.js';
import { G, isKeeper, me, party } from './table.js';
import { chaptersOf, known, web } from './web.js';

const KIND = { ch: 'Chapters', pl: 'Places and scenes', pe: 'People', ha: 'Handouts' }, HREF = { ch: 'story', pl: 'p', pe: 'people', ha: 'papers' }, go = ref => { const [k, id] = ref.split('~'); return `#/coc/${HREF[k]}/${id}`; }, by = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });
const points = l => [...new Set(l.flatMap(p => [...(p.to || []), ...(p.clues || []).flatMap(c => c.to || [])]))].filter(id => !l.some(p => p.id === id)).map(id => get('places', id)?.name).filter(Boolean);
export function guideOf(d) {
  const parts = chaptersOf(d).map(c => {
    const all = COC.places.filter(p => p.chapter === c.id && p.kind !== 'setting'), long = all.length > 14, groups = []; for (const p of all) { const k = long ? p.part || p.name : p.id, g = groups.find(x => x.k === k); if (g) g.l.push(p); else groups.push({ k, l: [p] }); }
    return { id: c.id, name: nameOf(c), note: [c.where, c.when].filter(Boolean).join(', '), beats: groups.map(({ l }, i) => { const to = points(l), one = l.length === 1; return { id: `${c.id}.${i}`, name: (one ? l[0].name : l[0].part).slice(0, 78), text: one ? brief(l[0].text, 180) : l.slice(0, 6).map(p => p.name).join(', ') + (l.length > 6 ? ` and ${l.length - 6} more` : ''), leads: to.length ? `Clues here point to ${to.slice(0, 5).join(', ')}.` : 'No clue here points anywhere else.', at: l.slice(0, 8).map(p => `pl~${p.id}`), kind: 'main', after: [], page: l[0].page, sure: true }; }) };
  }).filter(p => p.beats.length);
  return parts.length ? { how: 'The scenes stand in the order of the book. The investigators follow the clues, so they may come in another order.', parts } : null;
}
export function together(host, id, tab) {
  const v = () => book.get(id), keeper = isKeeper(v()), at = `#/coc/c/${id}/together`, crew = () => party(v());
  const papers = () => { const d = v().d, seen = known(d); return web(d).papers.filter(p => keeper || seen[p.ref] || d.shown); };
  const night = () => {
    if (!keeper) { const l = crew().filter(c => c.owner === me()); return { mine: [...l.map(c => ({ words: `Look over ${c.name || 'my investigator'}: Hit Points, Sanity and Luck`, href: `#/coc/investigators/${c.id}` })), ...(l.length ? [] : [{ words: 'Make an investigator for this campaign', href: '#/coc/investigators/new' }]), { words: 'Look over the detective board', href: `#/coc/c/${id}/wall` }, { words: 'Read the journal board again', href: `${at}/board` }] }; }
    const d = v().d, needs = p => { const [k, x] = p.ref.split('~'), href = go(p.ref), o = k === 'pl' ? get('places', x) : null, out = [{ words: k === 'ha' ? `Have the handout ready: ${p.name}` : `Read through ${p.name}`, href }]; if (o) { const l = (o.clues || []).map(c => c.handout).filter(h => h && !ticked(d, 'papers', h)).map(h => get('handouts', h)).filter(Boolean); if (l.length) out.push({ words: `Have the handouts ready: ${l.map(h => h.title || h.name).join(', ')}`, href }); const who = (o.people || []).map(n => get('people', n)?.name).filter(Boolean); if (who.length) out.push({ words: `Know who’s there: ${who.slice(0, 5).join(', ')}`, href }); } return out; };
    return { pick: Object.entries(KIND).map(([k, title]) => ({ title, items: papers().filter(p => p.ref.startsWith(`${k}~`)).map(p => ({ id: p.ref, name: p.name, href: go(p.ref), needs: () => needs(p) })).sort(by) })), always: [{ words: 'Dice, pencils and the sheets', on: 'real' }, { words: 'Open the live table once, to see that it works', href: tableUrl(G, id), on: 'table', out: true }, { words: 'Everybody has an investigator in this campaign', href: `#/coc/c/${id}` }], crew: crew().map(c => ({ name: c.name || 'An investigator', href: `#/coc/investigators/${c.id}` })) };
  };
  return partyPages(host, { game: G, camp: id, at, tab, gm: 'Keeper', places: () => papers().map(p => ({ id: p.ref, name: p.name, kind: p.type, href: keeper ? go(p.ref) : `#/coc/c/${id}/wall` })), night, guide: () => guideOf(v().d) });
}
