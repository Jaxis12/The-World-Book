// The saved maps of one campaign, as a tab on its storyboard. Any World Book can use it:
//   const stop = savedMaps(host, { game: 'lancer', camp: id, at: '#/ln/mapbuilder' });      at: that book's map builder
// Only whoever runs the campaign has anything to see here (keep.js).
import { esc } from '../shared/text.js';
import { book } from '../shared/saved.js';
import { ask, say } from '../shared/ui.js';
import { dropMap, mapsOf, runs, settle } from './keep.js';
import { tableLink } from './play.js';
import { dropTravel, settleTravels, travelsOf } from './travels.js';

let css = null; export const look = () => (css ||= new Promise(done => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../../css/maps.css', import.meta.url).href; l.onload = l.onerror = () => done(); document.head.append(l); }));
const when = t => (t ? new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
export function savedMaps(host, { game, camp, at }) {
  look(); let was = null; const q = new URLSearchParams({ camp });
  const draw = () => {
    if (!runs(game, camp)) { host.innerHTML = '<p>Only whoever runs this campaign sees its saved maps.</p>'; return; } const l = mapsOf(game, camp), far = travelsOf(game, camp), pic = i => (/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(i.d.map.pic) ? `<img src="${i.d.map.pic}" alt="">` : '<i></i>');
    const html = `<div class="mb-saved"><p>${l.length ? 'Only you see these. The players don’t get them, not even their names.' : `No ${far.length ? 'battle ' : ''}maps here yet. Draw one in the map builder, then press “Save to a campaign”. Only you will see it.`} <a class="btn small primary" href="${at}?${q}">Draw a map</a> ${tableLink(game, camp)}</p>
      ${l.length ? `<ul>${l.map(i => `<li><a href="${at}?open=${i.id}">${/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(i.d.map.pic) ? `<img src="${i.d.map.pic}" alt="">` : '<i></i>'}<b>${esc(i.d.name)}</b></a><small>${[i.d.map.floors > 1 ? `${i.d.map.floors} floors` : '', i.owner !== book.me() ? `by ${esc(book.names?.[i.owner] || (i.owner ? 'another player' : 'the DM'))}` : '', when(i.changed)].filter(Boolean).join(', ')}</small><p><a class="btn small" href="${at}?open=${i.id}" aria-label="Open ${esc(i.d.name)} in the map builder">Open in the map builder</a>${book.mine(i) ? `<button type="button" class="btn small" data-drop="${i.id}" aria-label="Delete ${esc(i.d.name)}">Delete</button>` : ''}</p></li>`).join('')}</ul>` : ''}
      ${far.length ? `<h3>Travel maps</h3><ul>${far.map(i => `<li><a href="${at}?travel=${esc(encodeURIComponent(i.d.did))}">${pic(i)}<b>${esc(i.d.name)}</b></a><small>${i.d.shown ? 'The players can open it, and see what’s uncovered' : 'Only you see it'}</small><p><a class="btn small" href="${at}?travel=${esc(encodeURIComponent(i.d.did))}" aria-label="Open ${esc(i.d.name)}">Open the travel map</a>${book.mine(i) ? `<button type="button" class="btn small" data-drop="${i.id}" aria-label="Delete ${esc(i.d.name)}">Delete</button>` : ''}</p></li>`).join('')}</ul>` : ''}</div>`;
    if (html !== was) host.innerHTML = was = html;
  };
  host.onclick = async e => { const id = e.target.closest('[data-drop]')?.dataset.drop, i = id && book.get(id); if (!i) return; if (await ask('Delete this map?', `<p>${esc(i.d.name)} goes out of this campaign for good. ${i.d.t === 'travel' ? 'The players can’t open it any more either.' : 'A copy you still have in the map builder stays there.'}</p>`, { yes: 'Delete it', danger: true })) { if (i.d.t === 'travel') dropTravel(game, id); else dropMap(id); say(`${i.d.name} is deleted.`); draw(); } };
  settle(game); settleTravels(game); draw(); const off = book.listen(() => (host.isConnected ? draw() : off())); book.fresh?.(3000); return off;
}
