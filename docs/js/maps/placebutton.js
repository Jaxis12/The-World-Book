// "Open the battle map" on a place of a ready-made D&D campaign, for whoever runs it: its own map, or one that fits when the book gives it none.
// The list is the row 'places' of the campaign ([{ id, maps: ['<campaign or areas>/<map>'] }]); a place in your own campaign knows which one it is by d.src.
import { mapsOfPlace } from './campmaps.js';
import { tableLink } from './play.js';
import { esc } from '../shared/text.js';

/** box: where the buttons go. b: the bubble. from: the ready-made campaign, camp: this one. */
export async function placeButtons(box, b, from, camp) {
  const l = await mapsOfPlace(from, String(b?.d.src || '').split(':')[0]); if (!box.isConnected || !l.length) return;
  const own = l.every(m => m.camp === from), link = (m, words) => tableLink('dnd', camp, words, { place: `${m.camp}/${m.id}`, spot: b.id });
  box.innerHTML = l.length === 1 ? link(l[0], own ? 'Open the battle map' : 'Open a map that fits') + (own ? '' : ` <small class="hint">${esc(l[0].name)}. This place has no map of its own.</small>`) : `<small class="hint">${own ? 'Its battle maps:' : 'It has no map of its own. These fit:'}</small> ${l.map(m => link(m, m.name)).join(' ')}`;
}
