// "Open location" on a place of the city: its own map when there is one, otherwise a general one that fits what kind of place it is.
// Only for a GM the server gives those maps to (campmaps.js). Which map is for what is a row beside the maps, 'places': { exact: [{ map, places }], general: [{ map, name, use, size, floors, look, kinds, corps }] }.
// fits() is plain sums, without a page; goIn() asks which one and opens the live table with it.
import { esc } from '../../js/shared/text.js';
import { ask } from '../../js/shared/ui.js';
import { pictureOf, placesOf } from '../../js/maps/campmaps.js';
import { tableUrl } from '../../js/maps/play.js';
import { CPR, get, nameOf } from './data.js';
import { officeOf, whole } from './pins.js';

const GAME = 'cyberpunkred', SIZE = ['', 'Tiny', 'Small', 'Medium', 'Roomy', 'Large', 'Huge'];
/** What a place is used for, from the book's word for it: whichever is said first. */
const USES = [['clinic', /clinic|hospital|ripper|doc\b|body bank|ambulance/], ['bar', /\bbars?\b|club(?!house)|pub\b|caf[eé]|coffee|food(?! importer)|canteen|casino|brothel/], ['shop', /shop|store|mart\b|market|bodega|dealer|vendor|gallery|trading|laundry/], ['home', /housing|homes?\b|apartment|megabuilding/], ['restaurant', /restaurant|diner\b|eatery/], ['hotel', /hotel|motel|hostel/], ['gang', /\bgang\b|hideout|clubhouse/], ['warehouse', /warehouse|storage|depot|\bdocks?\b|freight/], ['factory', /factory|refinery|industr|\bplant\b(?! shop)/], ['office', /office|(?<!gang )headquarters|corporate|corporation|\bbank|government|consulate|studio|radio station|agency/]];
/** What will do while there's no map of its own kind. */
const NEXT = { restaurant: 'bar', hotel: 'home' };
export const useOf = kind => USES.map(([u, r]) => [u, String(kind || '').toLowerCase().search(r)]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1])[0]?.[0] || '';
const words = kind => { const k = String(kind || '').toLowerCase(); return [k, ...k.split(/,|\/| and /).map(t => t.trim())].filter(Boolean); };
/** What a shop sells: how its map is called, and the words that give it away in a place's name or text. */
const SELLS = [[/book/, /\bbook(?:s|shop|store)?\b|antiques?\b|comics?\b/], [/cloth|fashion/, /cloth(?:es|ing)|fashion|tailor|stitch|\bwear\b|garments?/], [/drug/, /pharmac|drug ?store|medicines?|remed/], [/weapon|gun/, /\bguns?\b|gun(?:smith|mart)|weapons?|rifles?|firearms?/], [/armor/, /armou?r|blade|battlegear|knives|swords?/], [/chrome|cyberware/, /cyberware|chrome|cyberlimbs?|neuro|chipware/], [/toys|fan goods/, /toys?\b|otaku|plush|cards?\b|vinyl|souvenirs?|anime|fans?\b|collect/], [/repair|gadget/, /repair|tools?\b|gadgets?|\btech\b|\bbolts?\b|spare parts/], [/liquor/, /liquor|alcohol|booze/], [/music/, /music|records?\b|guitars?|instruments?/], [/garden|flower/, /garden|seeds?\b|plants?\b|nursery|flowers?/], [/pawn/, /pawn|second[- ]hand|consign|resale|used goods/], [/grocer|bodega/, /bodega|grocer(?:y|ies)|kibble|butcher|sausage/], [/department/, /department store|furniture/]];
/** The same for what a factory makes and what lies in a warehouse. */
const MAKES = [[/games/, /video games?|consoles?|\btoys?\b/], [/cloth/, /clothes|clothing|armou?r/], [/bike/, /\bbikes?\b|motorcycles?|wheels\b/], [/\bcars?\b/, /\bcars?\b|americar|automotive|automobiles?/], [/cyberoptic/, /cyberoptics?|\beyes?\b/], [/cyberlimb/, /cyberlimbs?|limbs?\b/], [/pharma/, /pharmaceuticals?|drugs?\b|medicines?/], [/food/, /\bfood\b|kibble|scop\b/], [/gun/, /gunmart|\bguns?\b/], [/plastic/, /plastics?\b/], [/refinery/, /refin(?:ery|es?|ed)|crude|paint/], [/turbine/, /turbines?/], [/electronic/, /microcyber\w*|electronics?|chips?\b/], [/chemical/, /chemicals?/], [/nomad/, /nomads?|aldecaldos?/], [/unit/, /storage units?/], [/hire/, /turnstile|for rent|rented/], [/distribution center/, /distribution|customers?|online/]];
const STAYS = [[/^grand/, /\bgrand\b|luxur(?:y|ious)|elegant|expensive|fancy|\bcaro\b|five[- ]star/], [/flophouse|run-down|faded/, /cheap|run[- ]down|filthy|dirty|shabby|faded|bedbugs?/], [/business/, /business|executives?|\bcorpos?\b/], [/guesthouse/, /guesthouse|family|cozy/]];
const DEAD = /abandoned|shut down|under construction/i;      // what doesn't run is only for a place that doesn't run
const count = (r, t) => (t.match(new RegExp(r.source, 'g')) || []).length;
/** Its goods, (a hotel: what class it is), as one of SELLS, MAKES or STAYS, or null. The name says more than the text. A market sells everything. */
export function goodsOf(place) { const use = useOf(place.kind), table = use === 'shop' ? SELLS : ['factory', 'warehouse'].includes(use) ? MAKES : use === 'hotel' ? STAYS : null; if (!table || /market|mall\b/i.test(place.kind)) return null; const head = `${place.name} ${place.kind}`.toLowerCase(), t = String(place.text || '').toLowerCase(), l = table.map(s => [s, count(s[1], head) * 5 + count(s[1], t)]).sort((a, b) => b[1] - a[1]); return l[0][1] ? l[0][0] : null; }
/** Every place gets the same one each time, and its neighbour another. */
const pick = (l, id) => l[[...String(id)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261) % l.length];

/** place: { id, ids, name, kind, corps, text }. -> { exact: [map], list: [general, the best first], best, good: how many of the list really fit } */
export function fits(atlas, place) {
  const exact = atlas.exact.filter(e => e.places.some(p => place.ids.includes(p))).map(e => e.map), use = useOf(place.kind), w = words(place.kind), goods = goodsOf(place), market = use === 'shop' && /market/i.test(place.kind);
  const all = atlas.general.map(g => ({ g, n: (g.kinds.some(k => w.includes(k.toLowerCase())) ? 4 : 0) + (use === 'hotel' && w.includes(g.kinds[0]?.toLowerCase()) ? 1 : 0) + (DEAD.test(g.kinds[0] || '') ? (DEAD.test(place.kind || '') ? (w[0] === g.kinds[0].toLowerCase() ? 4 : 1) : -2) : 0) + (use && g.use === use ? 2 : use && g.use === NEXT[use] ? 1 : 0) + ((goods || market) && g.use === use && (goods?.[0] || /market/).test(`${g.look} ${g.name}`.toLowerCase()) ? 3 : 0) })).map(({ g, n }) => ({ g, n: !n || !g.corps.length ? n : g.corps.some(c => place.corps.includes(c)) ? n + 3 : n - 3 })).map(({ g, n }) => ({ g, n: !n || !g.gangs?.length || use !== 'gang' ? n : g.gangs.some(x => place.who?.includes(x)) ? n + 3 : g.gangs.some(x => place.gangs?.includes(x)) ? n + 1 : n - 1 }));      // another corporation's office is the last choice, and a gang's own look goes to that gang first
  all.sort((a, b) => b.n - a.n || a.g.size - b.g.size || a.g.name.localeCompare(b.g.name)); const top = all.filter(x => x.n > 0 && x.n === all[0].n).map(x => x.g);
  return { exact, list: all.map(x => x.g), good: all.filter(x => x.n > 0).length, best: top.length ? pick(top, place.id) : all[0]?.g || null };
}
/** The corporations a place is named after. An office or a factory only counts as theirs when it says so on the door: guards or a neighbour don't make it one. */
const plain = t => ` ${String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `, called = name => (CPR.corps || []).filter(c => plain(name).includes(plain(nameOf(c)))).map(c => c.id);
/** A place out of the book, with everything its entries say about whose it is. */
export function fromBook(list, id) {
  if (list === 'corps') { const w = whole('corps', id), at = w && officeOf(w.x), p = at && fromBook('places', at), ids = w ? w.all.map(x => x.id) : []; return w && { id: at || id, ids: p ? p.ids : [], name: `${nameOf(w.x)}, the office`, kind: 'office', corps: [w.root, ...ids], note: at || '' }; }
  const w = whole('places', id); if (!w) return null; const text = w.all.map(x => `${x.text || ''} ${(x.security?.who || []).join(' ')}`).join(' ');
  const kind = [...w.all].reverse().find(x => x.kind)?.kind || '', loose = ['office', 'factory'].includes(useOf(kind)) ? [] : [...[...text.matchAll(/\[\[co:([a-z0-9-]+)/g)].map(m => m[1]), ...w.all.flatMap(x => x.security?.who || [])], theirs = [...loose, ...called(nameOf(w.x)), ...w.all.map(x => x.owner)].filter(c => c && get('corps', c));
  return { id: w.root, ids: w.all.map(x => x.id), name: nameOf(w.x), kind, text: w.all.map(x => x.text || '').join(' ').replace(/\[\[[^|\]]*\|?|\]\]/g, ' '), corps: [...new Set(theirs.flatMap(c => { const q = whole('corps', c); return q ? [q.root, ...q.all.map(x => x.id)] : [c]; }))], note: id, who: w.all.flatMap(x => x.security?.who || []), gangs: [...text.matchAll(/\[\[ga:([a-z0-9-]+)/g)].map(m => m[1]) };
}
/** A pin the GM made up: it goes by what they wrote it is. */
export const fromPin = n => ({ id: n.id, ids: [], name: n.d.name || 'A place', kind: n.d.tag || (n.d.kind === 'corp' ? 'office' : ''), corps: [], note: n.id });

let has = null, asked = null;
/** The list of maps, once it has come: null while there's none, or for somebody who may not have it. */
export const atlas = () => has;
export const loadAtlas = () => (asked ||= placesOf(GAME).then(a => { has = a && (a.exact.length || a.general.length) ? a : null; if (!has) asked = null; return has; }, () => { asked = null; return null; }));
/** The button, or '' when there's nothing to open. what: the words after "inside:" that city.js gets back. */
export function insideButton(place, what, look = '') { if (!has || !place) return ''; const f = fits(has, place); return f.exact.length || f.list.length || place.note ? `<button type="button" class="btn small ${look}" data-do="inside:${esc(what)}">Open location</button>` : ''; }      // without a map that fits: its picture

const floors = n => (n > 1 ? `${n} floors` : 'One floor');
function card(id, name, small, on) { return `<label class="ct-inside"><input type="radio" name="map" value="${esc(id)}" ${on ? 'checked' : ''}><span class="ct-inside-pic" data-pic="${esc(id)}"></span><b>${esc(name)}</b><small>${esc(small)}</small></label>`; }
function choice(place, f) {
  const own = f.exact.map((id, i) => card(id, has.info(id)?.name || id, `This very place. ${floors(has.info(id)?.floors || 1)}`, !i)).join(''), one = g => card(g.map, g.name, `${SIZE[g.size] || ''}${SIZE[g.size] ? ', ' : ''}${floors(g.floors).toLowerCase()}. ${g.look || ''}`, !f.exact.length && g === f.best), good = f.list.slice(0, f.good), other = f.list.slice(f.good);
  return `${own ? `<div class="ct-insides">${own}</div>` : ''}${good.length ? `${own ? '<h3>Or a general one</h3>' : `<p>${esc(place.name)} has no map of its own yet. These fit a place like it.</p>`}<div class="ct-insides">${good.map(one).join('')}</div>` : own ? '' : '<p>There’s no map for this kind of place yet. Maybe one of these will do.</p>'}${other.length ? (good.length || own ? `<details><summary>All the others (${other.length})</summary><div class="ct-insides">${other.map(one).join('')}</div></details>` : `<div class="ct-insides">${other.map(one).join('')}</div>`) : ''}${place.note ? `<h3>Or without a map</h3><div class="ct-insides">${card('picture', 'Just its picture', 'Over everybody’s screen, with an empty field behind it', !own && !f.list.length)}</div>` : ''}<p class="hint">It opens on the live table. Players see nothing until you show it to them.</p>`;
}
/** Small pictures, as they come into view. */
function pictures(d) { const seen = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { seen.unobserve(e.target); pictureOf(`${GAME}/${e.target.dataset.pic}`).then(b => { if (!b) return; const i = new Image(); i.alt = ''; i.onerror = () => i.remove(); i.onload = () => URL.revokeObjectURL(i.src); i.src = URL.createObjectURL(b); e.target.append(i); }, () => {}); } }, { rootMargin: '200px' }); d.querySelectorAll('[data-pic]').forEach(e => seen.observe(e)); }
/** Straight to its own map when there's just one, otherwise it asks which. Call it from a press, or the browser stops the new page. */
export async function goIn(place, camp) {
  const f = fits(has, place); let map = f.exact.length === 1 ? f.exact[0] : '';
  if (!map) { const a = await ask(`Inside ${place.name}`, choice(place, f), { yes: 'Open it', wide: true, ready: pictures }); map = a && String(a.get('map') || ''); if (!map) return; }
  if (!window.open(tableUrl(GAME, camp, { place: map, ...(place.note ? { spot: place.note } : {}) }), 'worldbook-table')) throw new Error('The browser stopped the new page. Allow pop-ups for this site, then try again.');
}
