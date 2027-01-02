// Teens in Space's side of the crew's own pages (js/together/): the places on the story's map, and what a GM or a player needs for the evening.
import { TYPES } from '../../js/shared/savedrules.js';
import { partyPages } from '../../js/together/page.js';
import { tableUrl } from '../../js/maps/play.js';
import { crewOf } from './store.js';
import { newId } from '../../js/shared/saved.js';

const G = 'teensinspace';
function needsOf(S, id) { const b = S.by.get(id), d = b?.d, out = [], href = S.href(id), pins = S.pins.get(id) || []; if (!d) return out; if (d.read) out.push({ words: `Read the text to read aloud: ${d.name}`, href }); if (d.secret) out.push({ words: `Read your own notes: ${d.name}`, href }); const pics = pins.filter(p => p.d.t === 'picture' && p.d.pic); if (pics.length) out.push({ words: pics.length === 1 ? `Have the picture ready: ${pics[0].d.title || d.name}` : `Have ${pics.length} pictures ready: ${d.name}`, href }); return out; }
export function partyTab(S, host, tab) {
  const camp = S.camp, at = `${S.base}/together`, chars = () => crewOf(S.camp), night = () => {
    if (!S.dm) { const l = chars().filter(c => c.owner === S.me || c.owner === undefined); return { mine: [...l.map(c => ({ words: `Look over ${c.name || 'my character'}`, href: `#/ts/crew/${c.id}` })), ...(l.length ? [] : [{ words: 'Put a character in this campaign', href: `#/ts/g/${camp.id}` }]), { words: 'See how the ship is doing', href: `#/ts/g/${camp.id}/ship` }, { words: 'Read the journal board again', href: `${at}/board` }] }; }
    const all = [...S.by.values()].filter(b => b.owner === S.me), by = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }), group = (k, n) => ({ title: k === 'person' ? 'People' : k === 'lore' ? n : `${n}s`, items: all.filter(b => b.d.type === k).map(b => ({ id: b.id, name: b.d.name, href: S.href(b.id), sub: S.by.get(b.up) ? `in ${S.by.get(b.up).d.name}` : '', needs: () => needsOf(S, b.id) })).sort(by) });
    return { pick: Object.entries(TYPES).map(([k, n]) => group(k, n)), always: [{ words: 'Dice, pencils and the sheets', on: 'real' }, { words: 'Open the live table once, to see that it works', href: tableUrl(G, camp.id), on: 'table', out: true }, { words: 'Everybody has a character in this campaign', href: `#/ts/g/${camp.id}` }, { words: 'See how the ship is doing', href: `#/ts/g/${camp.id}/ship` }], crew: chars().map(c => ({ name: c.name || 'No name yet', href: `#/ts/crew/${c.id}`, sub: S.whose(c.owner ?? S.me) })) };
  };
  const end = partyPages(host, { game: G, camp: camp.id, at, tab, gm: 'GM', places: () => [...S.by.values()].map(b => ({ id: b.id, name: b.d.name, aka: b.d.aka, kind: b.d.type, href: S.href(b.id) })), night, make: S.dm ? (name, text) => { const id = newId(); S.put({ id, kind: 'b', up: '', see: 'none', d: { type: 'event', name, secret: text } }); return id; } : undefined }); return { refresh() {}, busy: () => false, end };
}
