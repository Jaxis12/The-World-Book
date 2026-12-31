// The plan of the crew's ship: saving it, sharing it with the table, and handing it to the map builder. The yard where it's built: shipyard.js.
// An item of kind 'a', t 'shipmap', v: the campaign, map: as in js/maps/keep.js. Everyone at the table sees it, and anyone there may build: each person saves
// one of their own, and the newest is the ship's plan. hand: it was drawn on in the map builder. fit: how the yard has it (shipplan.js). has: its rooms, "id|name".
import { esc } from '../../js/shared/text.js';
import { book, newId } from '../../js/shared/saved.js';
import { pack, unpack } from '../../js/maps/keep.js';
import { G } from './data.js';
import { camps, items, put, shipOf, table } from './store.js';
import { missing, modulesOf } from './shipmodules.js';
import { planOf } from './shipplan.js';

const HOME = 'tsship-', MOST = 105000; export const PART = 19000, safe = p => (/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(p || '') ? p : '');
export const canDraw = (camp, b = book) => !!camp && !camp.d.over && table(camp).includes(b.me());
/** The plan of a campaign's ship, or null. */
export const planItem = (camp, b = book) => items('shipmap', camp.id, b).filter(i => i.d.map && table(camp).includes(i.owner)).sort((x, y) => (y.d.when || 0) - (x.d.when || 0))[0] || null;
/** Saves a drawing as the ship's plan, for everyone at the table. */
export async function savePlan(campId, drawing, pic = '', more = {}, b = book) {
  const camp = b.get(campId); if (camp?.d?.g !== G || camp.d.t !== 'camp' || !canDraw(camp, b)) throw new Error('Only the crew can change the plan of their ship.');
  const z = await pack({ ...drawing, ready: false }); if (z.join('').length > MOST) throw new Error('This plan is too big to save. Save it to a file, or make it smaller.');
  const was = items('shipmap', campId, b).find(i => i.owner === b.me()), id = was?.id || newId(), when = Math.max(Date.now(), (planItem(camp, b)?.d.when || 0) + 1);
  put('shipmap', camp, { name: String(drawing.name || 'Our ship').slice(0, 60), did: drawing.id, when, hand: true, fit: null, has: drawing.floors.flatMap(f => f.rooms.map(x => `${String(x.id).slice(0, 40)}|${String(x.name || '').slice(0, 60)}`)).slice(0, 150), ...more, map: { v: 2, grid: drawing.grid, cols: drawing.cols, rows: drawing.rows, floors: drawing.floors.length, pic: pic.length < PART ? pic : '', z } }, { id, b });
  await b.sendAll?.(); const it = b.get(id); if (it?.stuck) { const why = it.stuck; if (!was) b.remove(id, { undo: false }); throw new Error(why); } return { id, again: !!was, late: !!it?.dirty };
}
/** For the map builder (js/maps/builder.js): the ships you may draw, beside the campaigns you run. */
export const mapHomes = {
  list: did => camps().filter(c => canDraw(c) && shipOf(c)).map(c => ({ id: HOME + c.id, name: `${shipOf(c).d.name || 'The ship'} of ${c.d.name}, for the whole crew to see`, over: false, here: planItem(c)?.d.did === did, open: true })),
  has: id => String(id).startsWith(HOME), save: (id, drawing, pic) => savePlan(id.slice(HOME.length), drawing, pic),
  get: id => { const i = book.get(id); return i?.d?.g === G && i.d.t === 'shipmap' && i.d.map ? unpack(i.d.map.z) : null; },
};
export const inBuilder = (camp, m) => `#/ts/mapbuilder?${m ? `open=${m.id}&` : ''}camp=${HOME}${camp.id}`;
/** What the ship's sheet has and the plan hasn't: rooms, and parts that don't fit in theirs. Empty: good to fly. Of a plan drawn by hand only the rooms are looked at. */
export function lacks(s, m) { if (!m) return []; const mods = modulesOf(s.parts, { size: s.d.size, crew: s.crew.length || 4, fit: m.d.fit }), l = missing(mods, m.d.has || []); if (m.d.hand || !m.d.fit?.at) return l; const p = planOf({ mods, at: m.d.fit.at }); return [...l, ...Object.values(p.short).flat().map(name => ({ name }))]; }
/** The plan on the ship's page: a picture of it, whether everything is aboard, and the way to the yard. */
export function planPart(camp, s) {
  const m = planItem(camp), can = canDraw(camp), pic = m && safe(m.d.map.pic), at = `#/ts/g/${camp.id}/ship/build`; if (!m && !can) return ''; const l = lacks(s, m);
  return `<div class="ts-shipmap">${m ? `<a href="${at}" aria-label="The ship from the inside">${pic ? `<img src="${pic}" alt="">` : ''}</a><p>${l.length ? `<b class="bad">Not ready to fly.</b> Not aboard yet: ${esc(l.map(x => x.name).join(', '))}.` : '<b class="good">Good to fly.</b> Everything on this page is aboard.'}</p>` : '<p>Give every part its place and see your ship from the inside, in any shape you like.</p>'}<p><a class="btn small${m ? '' : ' primary'}" href="${at}">${can ? 'Build the ship' : 'Look inside'}</a></p></div>`;
}
