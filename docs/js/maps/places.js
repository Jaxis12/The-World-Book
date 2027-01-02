// The campaign beside the live table, for whoever runs it: your notes for a room of the map, the people and pictures there, what's to be found, its shop, and ticking off a finished fight.
// A room of a ready-made map says which place of the campaign it is (room.to); the place in your own campaign remembers the same id (d.src). Only the DM's page asks for this, and nothing here goes to a player by itself.
import { book } from '../shared/saved.js';
import { newId } from '../shared/saved.js';
import { spot } from '../shared/savedrules.js';
import { dmPack } from '../story/dm.js';

const first = b => String(b.d.src || '').split(':')[0], plain = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Is this part of that campaign? camp: its id, '' for the DM's first one. */
function inside(b, camp) { let x = b, n = 0; while (x && n++ < 60) { if (!x.up) return !camp; const up = book.get(x.up); if (!up) return false; if (up.kind === 'g') return up.id === camp; x = up; } return false; }
const all = camp => book.all('b').filter(b => book.may(b) && inside(b, camp));
const pic = p => ({ name: p.d.title || 'A picture', pic: p.d.pic, dm: p.d.dm || '', ...(p.d.plan ? { plan: true } : {}) });
/** One of your own places, people or things, as the panel shows it. */
function mine(b) {
  const kids = book.all('b').filter(x => x.up === b.id && book.may(x)), pins = book.all('p').filter(p => p.up === b.id && p.d.t === 'picture' && p.d.pic && book.may(p)), who = [...(b.d.type === 'person' ? [b] : []), ...kids.filter(x => x.d.type === 'person')];
  return { id: b.id, name: b.d.name, page: `#/story/b/${b.id}`, read: b.d.read || '', text: b.d.text || '', secret: b.d.secret || '', people: who.map(x => ({ name: x.d.name, text: x.d.text || '', face: x.d.face || '', page: `#/story/b/${x.id}`, shop: x.d.shop ? x.id : who.length === 1 && b.d.shop ? b.id : '' })), pics: [...(b.d.face && b.d.type !== 'person' ? [{ name: b.d.name, pic: b.d.face, dm: '' }] : []), ...pins.map(pic)], loot: (b.d.loot || []).map(x => ({ name: x.name, n: x.n || 1, how: x.how || '', got: !!x.got, odd: !!(x.rarity || x.d) })), shop: b.d.shop ? b.d.shop.name || 'the shop' : '' };
}
/** to: the place a room says it is. camp: this campaign, from: the ready-made one it was made from, map: '<campaign>/<map>' of the board. Your own notes when the map belongs to your campaign, otherwise the ready-made ones, only to read. */
export async function place(to, { camp, from, map }) {
  const c = String(map || '').split('/')[0], of = !c || c === 'areas' || c === 'own' ? from : c, b = of === from && all(camp).find(x => first(x) === to); if (b) return mine(b); if (!of) return null;
  const C = await dmPack(`dm-camp-${of}`), t = C?.bubbles.find(x => x.id === to); if (!t) return null; const who = [...(t.type === 'person' ? [t] : []), ...C.bubbles.filter(x => x.up === to && x.type === 'person')];
  return { id: `${of}.${to}`, name: t.name, page: `#/npcs/in/${of}/${to}`, read: t.read || '', text: t.text || '', secret: t.secret || '', people: who.map(x => ({ name: x.name, text: x.text || '', face: '', page: `#/npcs/in/${of}/${x.id}` })), pics: [], loot: [], shop: '' };
}
export const note = id => { const b = book.get(id); return b ? mine(b) : null; };
/** Everything of the campaign with these letters in its name. */
export const search = (t, camp) => named(all(camp), t);
function named(l, t) { const w = plain(t), at = b => plain(b.d.name).indexOf(w); return !w ? [] : l.filter(b => at(b) >= 0 || plain(b.d.aka).includes(w)).sort((a, b) => (at(a) < 0) - (at(b) < 0) || at(a) - at(b) || a.d.name.localeCompare(b.d.name)).slice(0, 12).map(b => ({ id: b.id, name: b.d.name, kind: b.d.type || '' })); }
/** The same for the games that keep their story in a store of their own (Teens in Space, Call of Cthulhu). S: that Story, seen by whoever runs it. */
export function fromStory(S, id) {
  const b = S.by.get(id); if (!b) return null; const kids = S.kids.get(id) || [], who = [...(b.d.type === 'person' ? [b] : []), ...kids.filter(x => x.d.type === 'person')];
  return { id, name: b.d.name, page: S.href(id), read: b.d.read || '', text: b.d.text || '', secret: b.d.secret || '', people: who.map(x => ({ name: x.d.name, text: x.d.text || '', face: x.d.face || '', page: S.href(x.id) })), pics: [...(b.d.face && b.d.type !== 'person' ? [{ name: b.d.name, pic: b.d.face, dm: '' }] : []), ...(S.pins.get(id) || []).filter(p => p.d.t === 'picture' && p.d.pic).map(pic)], loot: [], shop: '' };
}
export const inStory = (S, t) => named([...S.by.values()], t);
/** Cyberpunk RED has no bubbles: its missions and places come out of the book's own packs. C: the book (books.js). Whoever may run a mission has its scenes; nobody else gets them. */
const bossOf = (C, id) => { if (C.K?.keeperOf(C.keepers, id)?.only.length) return `keeper:${id}`; const m = (C.CPR.markets || []).find(x => x.boss === id); return m ? `night:${m.id}` : ''; };      // the book says whose Night Market it is
export function fromCyber(C, id) {
  const { CPR, get, plain, href, picOf } = C, b = get('beats', id), x = b || get('places', id); if (!x) return null; const all = String(x.text || ''), line = t => t.split('\n').map(l => (/^#+ /.test(l) ? l.replace(/^#+ /, '').toUpperCase() : l)).map(l => (l.trim() ? `${/^\s*[-*] /.test(l) ? '• ' : ''}${plain(l.replace(/^\s*[-*] /, ''))}` : '')).join('\n').trim();
  const reads = [...all.matchAll(/\*\*Read aloud:\*\*\s*([^\n]+)/g)].map(m => ({ name: all.slice(0, m.index).split('\n').filter(l => /^#+ /.test(l)).at(-1)?.replace(/^#+ /, '') || '', text: plain(m[1]) })), who = [...new Set([...all.matchAll(/\[\[n:([a-z0-9-]+)/g)].map(m => m[1]))].map(n => get('people', n)).filter(Boolean).slice(0, 12), pics = picOf(id) ? [{ name: x.name, pic: picOf(id).pic, dm: 'Out of the book: look at it first, it may give something away' }] : [];
  const own = b || !C.K ? [] : C.K.keepersAt(C.keepers, [id]), ids = new Set(who.map(p => p.id)); for (const k of own) if (!ids.has(k.who) && get('people', k.who)) who.push(get('people', k.who)); const one = own.filter(k => k.only.length), sold = b ? null : one.length === 1 ? { id: `keeper:${one[0].who}`, name: one[0].name } : one.length ? null : C.sells?.(x);      // whoever sells here is among the people, also when the text doesn't link them
  return { id, name: x.name, page: b ? href('missions', b.mission) : href('places', id), read: reads.length === 1 ? reads[0].text : '', reads: reads.length > 1 ? reads : [], text: '', secret: line(all), people: who.map(p => ({ name: p.name, text: '', face: picOf(p.id)?.pic || '', page: href('people', p.id), shop: bossOf(C, p.id) })), pics, loot: [], shop: sold?.name || '', sell: sold?.id || '' };
}
export function inCyber(C, t) { const seen = new Set(), l = [...C.CPR.beats.filter(b => b.mission).map(b => ({ id: b.id, d: { name: b.name, type: C.get('missions', b.mission)?.name || 'Scene' } })), ...C.CPR.places.map(p => ({ id: p.id, d: { name: p.name, type: 'place' } }))].filter(x => !seen.has(x.id) && seen.add(x.id)); return named(l, t); }
const day = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
/** They found something: it goes in the party's treasure and is ticked off here. as: what they call it when they don't know what it is yet. */
export function find(id, i, camp, as = '') {
  const b = book.get(id), x = b?.d.loot?.[i]; if (!x) throw new Error('That isn’t there any more.'); if (x.got) throw new Error('They have that already.'); const p = all(camp).find(y => y.d.party); if (!p) throw new Error('The party’s treasure is kept on the party bubble. Make one on the Party page of your campaign first.');
  const name = as || x.name, purse = { cp: 0, items: [], log: [], ...p.d.purse }, loot = structuredClone(b.d.loot); loot[i].got = true; book.put([{ id, d: { loot } }, { id: p.id, d: { purse: { ...purse, items: [...purse.items, { n: name, q: x.n || 1, note: '' }], log: [`${day()}: found ${x.n > 1 ? `${x.n} × ` : ''}${name}`, ...purse.log].slice(0, 100) } } }]); return `The party finds ${x.n > 1 ? `${x.n} × ` : ''}${name}. It’s in the party’s treasure.`;
}
/** Players see what's for sale from now on. */
export function sell(id) { const b = book.get(id); if (!b?.d.shop) throw new Error('There’s no shop here.'); book.put([{ id, ...(b.see === 'none' ? { see: 'all' } : {}), d: { shop: { ...b.d.shop, open: true } } }]); return { kind: 'page', title: b.d.shop.name || b.d.name, text: 'Have a look at what’s for sale.', page: `#/story/b/${id}?shop` }; }
/** Every shop of the campaign, for choosing whose it is. */
export const shops = camp => all(camp).filter(b => b.d.shop).map(b => ({ id: b.id, name: b.d.shop.name || b.d.name, note: [b.d.shop.name && b.d.shop.name !== b.d.name ? b.d.name : '', `${(b.d.shop.stock || []).length} things`].filter(Boolean).join(', ') })).sort((a, b) => a.name.localeCompare(b.name));
/** People of the campaign to put on the map: those with that name, or everybody with a shop. A shop whose keeper has no name of their own in the campaign counts too. [{ id, name, note, shop }] */
export function folk(t, camp, sellers) {
  const w = plain(t), l = all(camp), of = b => book.get(b.up), only = b => { const u = of(b); return u?.d.shop && l.filter(x => x.up === u.id && x.d.type === 'person').length === 1 ? u : null; }, out = [];
  for (const b of l) { const person = b.d.type === 'person', at = b.d.shop ? b : person ? only(b) : null; if (!person && (!b.d.shop || l.some(x => x.up === b.id && x.d.type === 'person' && only(x)))) continue; if (sellers ? !at : !plain(`${b.d.name} ${b.d.aka || ''}`).includes(w)) continue; out.push({ id: person ? b.id : '', name: person ? b.d.name : 'Shopkeeper', note: [person ? of(b)?.d.name : b.d.name, at && (at.d.shop.name || 'a shop')].filter((x, i, a) => x && a.indexOf(x) === i).join(', '), shop: at ? { id: at.id, name: at.d.shop.name || at.d.name } : null }); }
  const near = x => { const n = plain(x.name); return n.startsWith(w) ? 0 : 1; }; return out.sort((a, b) => near(a) - near(b) || a.name.localeCompare(b.name)).slice(0, sellers ? 60 : 12);
}
/** Somebody new in your campaign, with a filled shop if they sell something. Nobody sees them in the World Book yet. */
export function person(name, camp, goods) {
  const id = newId(), up = camp || '', sibs = book.all('b').filter(b => b.up === up).map(b => b.d); book.put([{ id, kind: 'b', up, see: 'none', d: { name, type: 'person', text: '', ...spot(sibs, false), ...(goods ? { shop: { name: `${name}’s shop`, note: '', open: false, stock: goods } } : {}) } }]);
  return { id, name, shop: goods ? { id, name: `${name}’s shop` } : null };
}
/** A new shop for one of your own people or places, with goods already in it. Nobody sees it yet. */
export function stock(id, name, goods) { const b = book.get(id); if (!b || b.kind !== 'b' || !book.may(b)) throw new Error('That isn’t in your campaign any more.'); if (b.d.shop) throw new Error('They have a shop already. Change it on their page.'); book.put([{ id, d: { shop: { name, note: '', open: false, stock: goods } } }]); return { id, name }; }
/** The fights of the campaign that are over, because everybody in them is down. list: [{ bubble, fight }] of the ready-made campaign. Answers the names it ticked off, and how to take that back. */
export function finish(list, camp) {
  const was = [], names = []; for (const b of all(camp)) { const l = list.filter(f => f.bubble === first(b)); if (!l.length || !b.d.fights?.length) continue; const fights = structuredClone(b.d.fights), hit = fights.filter(f => !f.done && l.some(x => plain(x.fight) === plain(f.name))); if (!hit.length) continue; for (const f of hit) { f.done = true; names.push(f.name || b.d.name); } was.push({ id: b.id, d: { fights: structuredClone(b.d.fights) } }); book.put([{ id: b.id, d: { fights } }]); }
  return { names, undo: () => book.put(was) };
}
