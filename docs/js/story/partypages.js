// D&D's side of the party's own pages (js/together/): which places there are, and what a DM or a player needs for the evening. Only what the bubbles themselves say.
import { TYPES } from '../shared/savedrules.js';
import { partyPages } from '../together/page.js';
import { tableUrl } from '../maps/play.js';
import { newId } from '../shared/saved.js';
import { miniOf, printed } from './printlist.js';
import { dmPack } from './dm.js';

const cut = (l, n = 4) => (l.length > n ? `${l.slice(0, n).join(', ')} and ${l.length - n} more` : l.join(', '));
/** What one bubble needs before it's played. */
export function needsOf(S, id) {
  const b = S.by.get(id), d = b?.d, out = []; if (!d) return out; const href = S.href(id), pins = S.pins.get(id) || [], add = (words, to = href, more = {}) => out.push({ words, href: to, ...more });
  if (d.read) add(`Read the text to read aloud: ${d.name}`); if (d.secret) add(`Read your own notes: ${d.name}`);
  (d.fights || []).forEach((f, i) => {
    if (f.done) return; const name = f.name || 'the fight', foes = (f.foes || []).map(x => ({ n: Math.max(1, x.n || 1), ref: x.ref, c: S.DB?.bySlug?.[x.ref], name: x.name || '' })).map(x => ({ ...x, name: x.name || (x.c ? x.c.name.replace(/ \(2014\)$/, '') : x.ref) })); if (!foes.length) return;
    add(`Know the monsters in ${name}: ${cut(foes.map(x => `${x.n} ${x.name}`))}`, foes.find(x => x.c) && foes.length === 1 ? `#/m/${foes[0].ref}` : href); add(`Set up the map for ${name}`, tableUrl('dnd', S.camp, { fight: `${id}.${i}` }), { on: 'table', out: true });
    const have = printed(), short = new Map(); for (const x of foes) if (x.ref) { const k = miniOf(S.DB || {}, x.ref); short.set(k, { n: (short.get(k)?.n || 0) + x.n, name: x.name }); } const miss = [...short].map(([k, x]) => [x.n - (have[k] || 0), x.name]).filter(x => x[0] > 0); if (miss.length) add(`Print or find minis for ${name}: ${cut(miss.map(([n, w]) => `${n} ${w}`))}`, '#/story/campaigns', { on: 'real' });
  });
  const pics = pins.filter(p => p.d.t === 'picture' && p.d.pic); if (pics.length) add(pics.length === 1 ? `Have the picture ready: ${pics[0].d.title || d.name}` : `Have ${pics.length} pictures ready: ${d.name}`); const loot = (d.loot || []).filter(x => !x.got); if (loot.length) add(`Know what can be found: ${cut(loot.map(x => (x.n > 1 ? `${x.n} ${x.name}` : x.name)))}`); if (d.shop) add(`Look over the shop: ${d.shop.name || d.name}`); if (d.tables?.length) add(`Look over the roll tables: ${d.name}`); return out;
}
export const placesOf = S => [...S.by.values()].filter(b => !b.d.party).map(b => ({ id: b.id, name: b.d.name, aka: b.d.aka, kind: b.d.type, href: S.href(b.id) }));
function nightOf(S) {
  const sheets = S.party(); if (!S.dm) return { mine: [...sheets.flatMap(x => [{ words: `Look over ${x.ch.name || 'my character'}: Hit Points, spell slots and prepared spells`, href: `#/players/c/${x.ch.id}` }, { words: `Know what ${x.ch.name || 'my character'} carries`, href: `#/players/c/${x.ch.id}` }]), ...(sheets.length ? [] : [{ words: 'Make a character for this campaign', href: '#/players' }]), { words: 'Read the journal board again', href: '#/story/together/board' }, { words: 'See what the DM has shown us', href: '#/story' }] };
  const all = [...S.by.values()].filter(b => S.dmsOwn(b) && !b.d.party), up = b => { const p = S.by.get(b.up); return p ? `in ${p.d.name}` : ''; }, sub = b => { const n = (b.d.fights || []).filter(f => !f.done && f.foes?.length).length; return [n ? `${n} ${n === 1 ? 'fight' : 'fights'}` : '', up(b)].filter(Boolean).join(', '); }, by = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });
  const group = (title, f) => ({ title, items: all.filter(f).map(b => ({ id: b.id, name: b.d.name, href: S.href(b.id), sub: sub(b), needs: () => needsOf(S, b.id) })).sort(by) });
  return { pick: Object.entries(TYPES).map(([k, n]) => group(k === 'person' ? 'People' : k === 'lore' ? n : `${n}s`, b => b.d.type === k)), always: [{ words: 'Dice, pencils and the sheets', on: 'real' }, { words: 'Open the live table once, to see that it works', href: tableUrl('dnd', S.camp), on: 'table', out: true }, { words: 'Everybody has a character in this campaign', href: '#/story/party' }, { words: 'Write up the last session', href: S.journal() }], crew: sheets.map(x => ({ name: x.ch.name || 'No name yet', href: `#/players/c/${x.ch.id}`, sub: [S.whose(x.owner), x.ch.level ? `level ${x.ch.level}` : ''].filter(Boolean).join(', ') })) };
}
/** The book's story guide of a ready-made campaign, with the book's bubbles turned into the ones of this campaign (they know where they're from: d.src). */
export async function guideOf(S) {
  const from = S.camps.find(c => c.id === S.camp)?.from; if (!S.dm || !from) return null; const g = (await dmPack(`dm-camp-${from}`))?.guide; if (!g?.parts) return null;
  const mine = new Map([...S.by.values()].filter(b => b.d.src).map(b => [String(b.d.src).split(':')[0], b.id])); return { how: g.how || '', from, parts: g.parts.map(p => ({ ...p, beats: p.beats.map(b => ({ ...b, at: (b.at || []).map(id => mine.get(id)).filter(Boolean) })) })) };
}
/** As one of the storyboard's tabs. */
export function partyTab(S, host, tab) { const end = partyPages(host, { game: 'dnd', camp: S.camp, at: '#/story/together', tab, gm: 'DM', places: () => placesOf(S), night: () => nightOf(S), guide: () => guideOf(S), make: S.dm ? (name, text) => { const id = newId(); S.put({ id, kind: 'b', up: '', see: 'none', d: { type: 'event', name, secret: text, ...S.freePlace?.('') } }); return id; } : undefined }); return { refresh() {}, busy: () => false, end }; }
