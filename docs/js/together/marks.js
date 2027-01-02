// Places the party marked, for everybody in the campaign to see: as a list here, and as little flags on the book's own map (badge() and marksOn()).
import { esc } from '../shared/text.js';
import { ask, icon, say } from '../shared/ui.js';
import { T, team } from './keep.js';

/** Every marked place: Map(id of the place -> the marks on it). */
export function marksOn(P) { const m = new Map(); for (const i of P.all(T.mark)) { const k = i.d.at || `~${i.id}`; if (m.has(k)) m.get(k).push(i); else m.set(k, [i]); } return m; }
export const words = (P, l) => l.map(i => `${P.name(i.owner)}${i.d.note ? `: ${i.d.note}` : ' marked this'}`).join('\n');
/** The flag to draw on a map, at the right above of something with radius r. */
export const badge = (P, l, x, y, r) => `<g class="tg-flag" transform="translate(${(x + r * .7).toFixed(1)} ${(y - r * .7).toFixed(1)}) scale(${Math.max(.7, Math.min(1.9, r / 34)).toFixed(2)})"><title>${esc(words(P, l))}</title><path d="M0 9V-13L14 -8 0 -3"/>${l.length > 1 ? `<text x="9" y="9">${l.length}</text>` : ''}</g>`;
/** The form for a mark of mine. place: { id, name }, or nothing to choose one. */
export async function markIt(P, place, places = []) {
  const was = place && P.all(T.mark).find(i => i.owner === P.me && i.d.at === place.id), free = [...places].sort((a, b) => a.name.localeCompare(b.name));
  const f = await ask(was ? 'Your mark here' : 'Mark a place', `${place ? `<p>${esc(place.name)}</p>` : `<label>Which place? <input name="name" maxlength="80" required autofocus list="tgPlaces" placeholder="${free.length ? 'Type a name' : 'The old mill'}"><datalist id="tgPlaces">${free.map(p => `<option value="${esc(p.name)}">`).join('')}</datalist></label>`}<label>What should the others know? <textarea name="note" rows="3" maxlength="600" placeholder="We left the cart here">${esc(was?.d.note || '')}</textarea></label><p class="hint">Everybody in the campaign sees your mark.</p>`, { yes: was ? 'Save' : 'Mark it', more: was ? '<button class="btn" value="off">Take the mark off</button>' : '' });
  if (!f) return false; if (f.button === 'off') { P.drop(was.id); say('The mark is gone.', 'Undo', () => P.b.undo()); return true; }
  const name = place ? place.name : String(f.get('name') || '').trim(); if (!name) return false; const to = place || free.find(p => p.name.toLowerCase() === name.toLowerCase()), mine = was || (to && P.all(T.mark).find(i => i.owner === P.me && i.d.at === to.id));
  P.put(T.mark, { at: to?.id || '', name: to?.name || name, note: String(f.get('note') || '').trim() }, { id: mine?.id }); say(`${to?.name || name} is marked.`); return true;
}
/** For a book's map page: { on: what's marked, press(place): mark or change it }. */
export const forMap = (game, camp, b) => { const P = team(game, camp, b); return { P, on: marksOn(P), press: place => markIt(P, place) }; };

export function view(host, { P, places }) {
  let was = ''; const draw = () => {
    const l = places(), by = new Map(l.map(p => [p.id, p])), rows = [...marksOn(P)].map(([k, m]) => ({ k, m, p: by.get(k), name: by.get(k)?.name || m[0].d.name })).sort((a, b) => a.name.localeCompare(b.name));
    const html = `<p class="tg-lede">Places worth going back to. Everybody in the campaign sees each other’s marks.</p><p><button type="button" class="btn primary" data-do="add">${icon('mark')} Mark a place</button></p>${rows.length ? `<ul class="tg-places">${rows.map(r => `<li><h3>${r.p ? `<a href="${esc(r.p.href)}">${esc(r.name)}</a>` : esc(r.name)}</h3>${r.m.map(i => `<p>${esc(i.d.note || 'Marked')} <small>${esc(P.name(i.owner))}${P.may(i) ? ` <button type="button" class="linklike" data-edit="${i.id}">Change</button>` : ''}</small></p>`).join('')}</li>`).join('')}</ul>` : '<p>No place is marked yet.</p>'}`;
    if (html !== was) host.innerHTML = was = html;
  };
  host.onclick = async e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.do === 'add') await markIt(P, null, places()); const i = b.dataset.edit && P.b.get(b.dataset.edit); if (i) { if (i.d.at) await markIt(P, { id: i.d.at, name: places().find(p => p.id === i.d.at)?.name || i.d.name }); else { const f = await ask('Your mark', `<label>Place <input name="name" maxlength="80" required value="${esc(i.d.name)}"></label><label>What should the others know? <textarea name="note" rows="3" maxlength="600">${esc(i.d.note || '')}</textarea></label>`, { more: '<button class="btn" value="off">Take the mark off</button>' }); if (f?.button === 'off') P.drop(i.id); else if (f && String(f.get('name')).trim()) P.put(T.mark, { name: String(f.get('name')).trim(), note: String(f.get('note') || '').trim() }, { id: i.id }); } } draw(); };
  draw(); return { refresh: draw };
}
