// The live table on the site: docs/maps/table/index.html?game=dnd&camp=main. One room for each campaign; who somebody is there, the server says (seatAt() in cloud/worker.js).
// This file gives the table's page what it needs: the way in, the maps, the monsters, and the numbers of everybody who plays. On the owner's computer site.mjs in the table's own folder does that.
// Also in the address: map=<saved map>, fight=<bubble>.<which one>, or place=<ready-made map> with spot=<the place of the city it's for>: whoever runs the game gets that one ready to set up. join=1: a player who pressed "Join map".
import { usesOf } from '../../js/together/options.js';
import { cloud } from '../../js/shared/cloud.js';
import { book } from '../../js/shared/saved.js';
import { atLevel, levelOf } from '../../js/shared/savedrules.js';
import { tidy } from '../../worlds/dnd/characters/rules.js';
import * as B from './books.js';
import { mapsOf, runs } from '../../js/maps/keep.js';
import { opened, ready as mapReady } from '../../js/maps/play.js';
import { fightOf, fightsOf, mapsFor, pictureOf as mapPicture, placesOf, waysFrom } from '../../js/maps/campmaps.js';
import * as Places from '../../js/maps/places.js';

const q = new URLSearchParams(location.search), game = q.get('game') || 'dnd', at = q.get('camp') || 'main', camp = game === 'dnd' && at === 'main' ? '' : at, dnd = game === 'dnd', OWNER = 999999;
export const online = true, files = { sheet: '../sheets/basic.json', img: '../sheets/basic.webp', art: '../../worlds/dnd/monsters/art.json' };
const final = t => Object.assign(new Error(t), { final: true });
export async function ready() {
  if (!cloud.who() || cloud.who().off) throw final('Sign in to the World Book first, then open this page again.'); await book.ready(); await Promise.all([book.fresh(0), cloud.fresh(0)].map(p => Promise.resolve(p).catch(() => {}))); B.partyFrom(party);
}
export async function hello() {
  try { const p = await cloud.call('POST', `/t/${game}/${at}`); return { url: `${cloud.address().replace(/^http/, 'ws')}/table/${game}/${at}`, says: ['worldbook', p.pass], code: '' }; }
  catch (e) { if ([401, 403, 404].includes(e.status)) throw final(e.message); throw new Error('No connection. Trying again…'); }
}

// ---------------------------------------------------------------- who plays: their own sheets, as they are now
const item = () => (camp ? book.get(camp) : null), who = () => (dnd ? (camp ? item()?.d.who : book.all('k').find(k => k.owner === 0)?.d.who) : item()?.d.who) || null, seat = n => n || OWNER;
const called = n => cloud.who()?.players.find(p => p.id === n)?.name || cloud.who()?.mates.find(p => p.id === n)?.name || book.names?.[n] || (n ? 'A player' : 'The DM');
/** The characters of a D&D campaign, one per player: [{ owner, pack, ch }]. */
function dndCrew() {
  const me = book.me(), boss = me === 0 && !item()?.d.seat, in_ = who(), key = camp || 'main';
  const all = [...cloud.items().filter(i => !i.data.game).map(i => ({ owner: i.owner ?? me, data: i.data })), ...(boss ? [] : cloud.party().filter(p => p.camps?.includes(key)))].map(x => ({ owner: x.owner, pack: x.data.pack, ch: x.data.character })).filter(x => x.ch && !x.ch.legend && (!in_ || in_.includes(x.owner)) && !(me === 0 && !x.owner));
  const here = all.filter(x => x.ch.camp === key), l = [...here, ...all.filter(x => !x.ch.camp && !here.some(y => y.owner === x.owner))]; return l;
}
/** The languages of D&D, and who at this table knows which, for the DM: { list, usual: what things are written in here, of: { player: [languages] } }. */
export async function tongues() {
  if (!dnd || !runs(game, camp)) return null; const [{ tonguesOf, usual }, { R }, { rulesWith }] = await Promise.all([import('../../worlds/dnd/items/made.js'), B.sheetRules(), import('../../worlds/dnd/characters/players.js')]), of = {};
  for (const x of dndCrew()) try { (of[seat(x.owner)] ||= []).push(...(x.pack ? rulesWith(x.pack) : R).resolve(x.ch).langs); } catch { /* a sheet that isn't finished */ } return { list: tonguesOf(R.data), usual: usual(camp || 'main'), of };
}
async function party(g, { heroCard, mechCard, pcCard }) {
  if (g !== game) return []; await Promise.all([book.fresh(), cloud.fresh()].map(p => Promise.resolve(p).catch(() => {}))); const out = [], add = (o, name, card, ref) => out.push({ owner: seat(o), key: `${seat(o)}-${out.length}`, name, card, ref });
  if (dnd) {
    const { R } = await B.sheetRules(), { rulesWith } = await import('../../worlds/dnd/characters/players.js'), { live } = await import('../../worlds/dnd/characters/live.js'), { startDnd } = await import('./sheets.js');
    const l = dndCrew();
    for (const x of l) try { const lv = levelOf(book.map.values(), x.ch, x.owner)?.lv, r = x.pack ? rulesWith(x.pack) : R, ch = tidy(atLevel(x.ch, lv), x.ch.id), name = ch.name || called(x.owner); add(x.owner, name, startDnd(heroCard(r.resolve(ch), r, name), live.get(x.ch.id), x.ch.id), ch.look?.mini || ''); } catch (e) { console.error(e); add(x.owner, x.ch.name || called(x.owner)); }
  } else if (game === 'lancer') { const S = await import('../../worlds/lancer/store.js'), L = await B.lancerBook(), c = S.campOf(camp), { startMech } = await import('./sheets.js'), { patch } = await import('../../worlds/lancer/rules.js'); for (const p of c ? S.crewOf(c).map(x => sentOn(x, `pc${x.id}`.slice(0, 24), patch)) : []) { const o = p.owner ?? book.me(), name = p.callsign || p.name || called(o); try { add(o, name, p.mechs?.length ? (k => startMech(k, p.mechs.find(x => x.id === p.mech) || p.mechs[0], p.id, k.keys))(mechCard(p, L, name)) : undefined); } catch (e) { console.error(e); add(o, name); } } }
  else for (const i of book.all('a').filter(x => x.d.g === game && x.d.t === 'pc' && x.d.v === camp)) if (game === 'cyberpunkred' && i.d.ch) { const name = i.d.ch.handle || i.d.ch.name || called(i.owner); try { add(i.owner, name, pcCard(await B.cyberBook(), late(await B.cyberBook(), { ...i.d.ch, copy: i.owner !== book.me() }), name), i.d.ch.role ? `role-${i.d.ch.role}` : ''); } catch (e) { console.error(e); add(i.owner, name); } } else add(i.owner, i.d.ch?.handle || i.d.ch?.callsign || i.d.ch?.name || called(i.owner));
  for (const n of who() || (dnd ? cloud.who()?.players || [] : []).map(p => p.id)) if (!runs(game, camp) || n !== book.me()) if (!out.some(x => x.owner === seat(n)) && !(dnd && !who())) add(n, called(n)); return out.slice(0, 12);      // somebody without a character yet still gets a mini
}
// ---------------------------------------------------------------- after a fight: the players' sheets (D&D, Lancer and Cyberpunk RED)
const bare = ({ owner, copy, ...c }) => c, crew = async () => { const S = await import('../../worlds/cyberpunkred/store.js'), L = await B.cyberBook(), c = S.campOf(camp); return { S, L, c, all: c ? S.crewOf(c).map(x => late(L, x)) : [] }; };
/** A shared sheet with what this page sent to it already, while its player hasn't taken that in yet. */
function sentOn(c, id, patch) { if (!c.copy) return c; const it = book.get(id), done = it?.d.done || []; return book.all('a').filter(a => a.d.g === game && a.d.t === 'act' && a.owner === book.me() && a.d.to === it?.id && a.d.k === 'patch' && !done.includes(a.id)).sort((a, b) => a.d.when - b.d.when).reduce((x, a) => ({ ...patch(x, a.d.p), owner: c.owner, copy: true }), c); }
const late = (L, c) => sentOn(c, `cprpc${c.id}`, L.R.patch);
/** l: what the fight did to each of them (fight.js, owe). Writes it on their sheets and says in plain words what changed: [{ id, n, char, said, flip }]. */
export async function sheets(l, cardOf) {
  if (!runs(game, camp)) return []; if (dnd || game === 'lancer') { await Promise.all([book.fresh(), cloud.fresh()].map(p => Promise.resolve(p).catch(() => {}))); const out = []; for (const d of l) { const w = await write1(d, cardOf?.(d.id), d.from, d.to); out.push({ id: d.id, n: d.n, char: d.char, said: w.said || 'nothing changed', flip: w.ok && { card: cardOf?.(d.id), from: d.to, to: d.from } }); } return out; } if (game !== 'cyberpunkred') return []; await Promise.all([book.fresh(), cloud.fresh()].map(p => Promise.resolve(p).catch(() => {}))); const { S, L, c, all } = await crew(), { sheetAfter } = await import('./cprcards.js');
  return l.map(d => { const ch = all.find(x => x.id === d.char); if (!ch) return { ...d, said: 'not found in this campaign, so nothing was written down' }; const { ch: after, said } = sheetAfter(L, bare(ch), d.from, d.to), p = L.R.diff(bare(ch), after); if (p) S.act(c, ch, { k: 'patch', p }); return { id: d.id, n: d.n, char: d.char, said: said || 'nothing changed', flip: p && L.R.flip(p) }; });
}
/** One character of D&D, or the mech of one pilot. */
async function write1(d, card, from, to) {
  if (!card) return { said: 'their numbers aren’t here any more, so nothing was written down' }; const A = await import('./sheets.js');
  if (dnd) { const { live, seen } = await import('../../worlds/dnd/characters/live.js'), x = cloud.get(d.char) || cloud.party().find(p => p.id === d.char), r = A.afterDnd(live.get(d.char), card, from, to), mine = !!cloud.get(d.char); if (!r.said) return { said: '' }; if (!x || book.me() !== 0 && !mine) return { said: `${r.said} (please put this on the sheet yourself)` }; live.put(d.char, seen({ hp: card.hp - (r.d.more || 0) }, r.d)); return { said: r.said, ok: true }; }
  const S = await import('../../worlds/lancer/store.js'), R = await import('../../worlds/lancer/rules.js'), c = S.campOf(camp), ch = (c ? S.crewOf(c) : []).map(x => sentOn(x, `pc${x.id}`.slice(0, 24), R.patch)).find(x => x.id === d.char), i = ch ? ch.mechs.findIndex(m => m.id === card.mech) : -1; if (i < 0) return { said: 'that mech isn’t in this campaign any more, so nothing was written down' };
  const r = A.afterMech(ch.mechs[i], card, from, to), after = structuredClone(bare(ch)); after.mechs[i] = r.m; if (r.said) S.act(c, ch, { k: 'patch', p: R.diff(bare(ch), after) }); return { said: r.said, ok: !!r.said };
}
/** The cards of everybody's sheet as it is now, for the start of a fight. */
export const sheetsNow = async () => (dnd || ['lancer', 'cyberpunkred'].includes(game) ? Object.values((await numbers([])).cards).filter(c => c?.char) : []);
export async function unsheet(l) {
  if (dnd || game === 'lancer') { for (const d of l || []) if (d.flip) await write1(d, d.flip.card, d.flip.from, d.flip.to); return; }
  const { S, c, all } = await crew(); for (const d of l || []) { const ch = d.flip && all.find(x => x.id === d.char); if (ch) S.act(c, ch, { k: 'patch', p: d.flip }); } }
/** A player's own page takes in what the DM's page wrote, so that their sheet is right the moment they look. */
export async function sheetsTold() { if (!dnd && !['lancer', 'cyberpunkred'].includes(game)) return; await new Promise(r => setTimeout(r, 1500)); await Promise.all([book.fresh(0), cloud.fresh(0)].map(p => Promise.resolve(p).catch(() => {}))); if (!dnd) (await (game === 'lancer' ? import('../../worlds/lancer/store.js') : import('../../worlds/cyberpunkred/store.js'))).foldActs(); }
/** What runs in the NET did to the characters of this campaign: [{ id, char, hp, luck }]. play.js passes on what's new. */
export async function tolls() { if (game !== 'cyberpunkred' || !runs(game, camp)) return []; await book.fresh(0); return book.all('a').filter(i => i.d.g === game && i.d.t === 'run' && i.d.v === camp && i.d.by).flatMap(i => (i.d.tolls || []).filter(x => x.hp || x.luck).map(x => ({ id: x.id, char: i.d.by, hp: x.hp || 0, luck: x.luck || 0 }))); }
/** The windows over the table (windows.js): the World Book, and for a player their own sheet and notes. */
export async function windows(boss) {
  const { BOOKS } = await import('../../js/shelf/books.js'), { ownOf } = await import('../../js/shelf/characters.js'), b = BOOKS.find(x => x.id === game), url = '../../index.html?inside=1'; if (!b) return [];
  const out = [{ id: 'book', label: 'World Book', tip: 'Look something up without leaving the table', url, page: dnd ? (boss ? '#/story' : '#/spells') : b.enter, keep: true }, ...(game === 'cyberpunkred' ? [{ id: 'net', label: 'NET', tip: 'Netrunning: choose an architecture and play the run', url, page: `#/cpr/net?c=${camp}` }] : [])]; if (boss) return out;
  const me = book.me(), key = dnd ? camp || 'main' : camp, w = await b.world().catch(() => null), l = (w?.characters ? await w.characters().catch(() => []) : ownOf(cloud.items(), game, me)).filter(x => !x.end && !x.ch.legend), at = x => x.ch.camp || x.ch.voyage || x.ch.case || '', one = l.find(x => at(x) === key) || l.find(x => !at(x)) || (l.length === 1 ? l[0] : null);
  out.unshift({ id: 'sheet', label: 'My sheet', tip: 'Your character, in a window you can move', url, page: one ? `${b.sheet || `${b.sheets}/`}${encodeURIComponent(one.ch.id)}` : b.sheets }); if (dnd) out.splice(1, 0, { id: 'notes', label: 'My notes', tip: 'Your own notes, in a window you can move', url, page: '#/mine/notes' }); return out;
}
/** The painted figures of a game, out of the pack of whoever is signed in (portraits.js). Without it there are plates with letters. */
export const faces = async g => (g === 'cyberpunkred' ? (await import('./portraits.js')).cyberFaces(await B.cyberBook()) : null);
const numbers = async refs => (await import('./cards.js')).numbers(game, refs);

// ---------------------------------------------------------------- what only whoever runs the game gets
const own = i => ({ id: i.id, name: i.d.name, size: [i.d.map.cols, i.d.map.rows], hex: i.d.map.grid === 'hex', floors: i.d.map.floors, own: true, game, light: [], waves: [], notes: [], monsters: null });
const foes = () => (dnd ? B.ready('dnd').then(() => new Map(B.everyBeast().map(c => [c.slug, { slug: c.slug, name: c.name, size: c.size }]))) : game === 'lancer' ? B.lancerBook().then(L => new Map(L.LN.npcs.filter(x => !x.template).map(x => [x.id, { name: x.name, slug: x.id }]))) : game === 'cyberpunkred' ? B.cyberBook().then(L => new Map(L.F.fightable().map(x => [x.id, { name: x.name, slug: x.id }]))) : Promise.resolve(null));
const SIZES = { Large: 2, Huge: 3, Gargantuan: 4 }, slug = () => (dnd && item()?.d.from) || '';
export async function dm(p) {
  if (!runs(game, camp)) throw new Error('Only the DM can do that.'); const u = new URL(p, 'http://x/'), path = u.pathname.slice(1);
  if (path === 'cards.json') return numbers((u.searchParams.get('refs') || '').split(',').filter(Boolean).slice(0, 300));
  if (path === 'creatures.json') return dnd ? B.ready('dnd').then(() => B.everyBeast().filter(c => c.slug && c.name).map(c => [c.slug, c.name, SIZES[c.size] || 1]).sort((a, b) => a[1].localeCompare(b[1]))) : game === 'cyberpunkred' ? Promise.all([B.cyberBook(), import('./cprcards.js')]).then(([L, C]) => [...L.F.fightable().map(x => [x.id, x.name, 1]), ...L.CPR.vehicles.filter(v => v.kind !== 'acpa').map(v => [v, C.carCard(L, v.id)]).filter(([, c]) => c).map(([v, c]) => [v.id, v.name, C.carSize(c.seats)])].sort((a, b) => a[1].localeCompare(b[1]))) : [];
  if (path === 'library.json') { const mine = mapsOf(game, camp).map(own), l = dnd ? await mapsFor(slug()) : game === 'cyberpunkred' ? await mapsFor(game, game).catch(() => []) : []; return [...(mine.length ? [{ id: 'own', name: 'Saved to this campaign', maps: mine }] : []), ...l]; }
  const [c, id] = path.split('/'); if (c === 'own') return mapReady(id, await foes()); const { data: m } = await cloud.call('GET', `/m/${c}/${id}`), n = await numbers([...new Set(m.dm.creatures.map(x => x.ref).filter(Boolean))]); return { ...m, party: n.party, cards: n.cards };
}
export const picture = async id => { if (id.startsWith('own/')) { const p = book.get(id.slice(4))?.d.map?.pic; return p ? (await fetch(p)).blob() : null; } return mapPicture(id); };
/** A place of the city, on its own map or a general one. Its notes come along, and pressing the button again goes back to the same board: src is the place and the map together. */
export async function walkIn(id, spot) {
  if (id === 'picture') return pictured(spot);
  if (dnd) return walkInto(id, spot);
  if (!/^[\w-]{1,60}$/.test(id)) throw new Error('That map isn’t there.'); const { data: m } = await cloud.call('GET', `/m/${game}/${id}`), pin = spot && book.get(spot), known = pin ? null : spot && game === 'cyberpunkred' ? Places.fromCyber(await B.cyberBook(), spot) : null, name = pin?.d.name || known?.name || m.map.name;
  const C = spot && game === 'cyberpunkred' ? await city() : null; if (C?.keepers) { const { fromBook } = await import('../../worlds/cyberpunkred/placemaps.js'), at1 = pin ? [pin.d.ref?.id || pin.d.of || ''].filter(Boolean) : [spot], ids = [...new Set([...at1.flatMap(x => fromBook('places', x)?.ids || [x]), ...(C.exact.find(x => x.map === id)?.places || [])])], more = C.K.standing(C.keepers, ids, m, x => C.nameOf(C.get('people', x))); m.dm = { ...m.dm, creatures: [...m.dm.creatures, ...more] }; }
  return { ...m, calm: true, src: `${(spot || game).slice(0, 40)}/${id}`, name, what: name === m.map.name ? 'The map of this place.' : `The map: ${m.map.name}.`, from: `${game}:${at}`, again: true, tie: known ? { id: known.id, name: known.name } : null };
}
/** A location without a map: its picture over everybody's screen, or its name when there's none. { title, blob? } */
export async function sceneOf(spot) { boss(); const own = book.get(spot), n = await Promise.resolve(note(spot)).catch(() => null), name = own?.d.name || n?.name || 'This place', pics = [...(own?.d.pic ? [{ name, pic: own.d.pic }] : []), ...(n?.pics || []).filter(p => !p.plan)].map(p => ({ name: p.name, blob: () => pictureOf(p.pic) })); return { title: name, pics, ...(pics[0] ? { blob: pics[0].blob } : {}) }; }
async function pictured(spot) {
  if (!/^[\w-]{1,40}$/.test(spot)) throw new Error('That place isn’t there.'); const [scene, { plain }] = await Promise.all([sceneOf(spot), import('./library.js')]), m = plain({ name: scene.title, game, kind: game === 'lancer' ? 'hex' : 'square', cols: 30, rows: 20, look: 'dust' });
  return { ...m, scene, src: `${spot}/picture`, name: scene.title, from: `${game}:${at}`, again: true, tie: { id: spot, name: scene.title } };
}
/** What the campaign calls the battles of a map ('<campaign>/<map>'): [{ name, foes, wave, note }]. */
export async function battles(src) { if (!dnd || !runs(game, camp)) return []; const c = src.split('/')[0], l = (await Promise.all([...new Set([slug(), c])].filter(x => x && x !== 'own' && x !== 'areas').map(x => fightsOf(x)))).flat(); return l.flatMap(f => [f, ...(f.also || []).map(a => ({ ...a, fight: f.fight, note: '' }))]).filter(f => f.map === src && f.foes?.length).map(f => ({ name: f.fight, foes: f.foes, wave: f.wave || 0, note: f.note || '' })); }
/** D&D: a place on its own map, which comes whole, or on a map lent by another place: then without that place's monsters, traps and notes, and with this place's own notes beside it. */
async function walkInto(id, spot) {
  if (!/^[a-z0-9-]{1,40}\/[a-z0-9-]{1,80}$/.test(id)) throw new Error('That map isn’t there.'); const { data: m } = await cloud.call('GET', `/m/${id}`), b = spot && book.get(spot), own = id.split('/')[0] === slug(); if (own || !b) return { ...m, calm: true, src: id, name: m.map.name, what: 'The map of this place.', from: `${game}:${at}`, again: true };
  const dm = { ...m.dm, creatures: [], traps: [], reveals: [], notes: [], rooms: (m.dm.rooms || []).map(({ n, name, cells, level }) => ({ n, name, cells, ...(level ? { level } : {}) })) };
  return { ...m, dm, src: `${spot.slice(0, 24)}/${id.replace('/', '-')}`, name: b.d.name || m.map.name, what: `The map: ${m.map.name}. It fits this place, which has none of its own. Nobody is on it yet.`, from: `${game}:${at}`, again: true, tie: { id: b.id, name: b.d.name } };
}
/** The map or fight the page was opened for, once. Opening the page again later doesn't ask again. */
export function waiting(got, say = () => {}) {
  const map = q.get('map'), fight = q.get('fight'), inside = q.get('place'), spot = q.get('spot') || ''; if (!(map || fight || inside) || !runs(game, camp)) return; for (const k of ['map', 'fight', 'place', 'spot']) q.delete(k); history.replaceState(null, '', `?${q}`);
  (async () => {
    if (map) return got({ ...await mapReady(map, await foes()), src: `own/${map}`, from: `${game}:${at}` }); if (inside) return got(await walkIn(inside, spot)); const [b, i] = fight.split('.'), f = await fightOf(book.get(b), Number(i), slug()); if (!f) throw new Error('There’s no map for that fight.');
    const { data: m } = await cloud.call('GET', `/m/${f.camp}/${f.id}`); got({ ...m, src: `${f.camp}/${f.id}`, name: f.name, waves: f.waves, say: f.say, what: f.what, from: `${game}:${at}` });
  })().catch(e => say(e.message));
}
// ---------------------------------------------------------------- the whole evening (evening.js): notes, treasure, rests and bonuses
const boss = () => { if (!runs(game, camp)) throw new Error('Only the DM can do that.'); };
/** Your notes for a room. D&D only: the other games have no ready-made maps with rooms yet. */
const cyber = game === 'cyberpunkred';
/** The Cyberpunk book, with who sells what in the city (keepers.js): only for whoever runs the game, the server gives it to nobody else. */
async function city() { const C = await B.cyberBook(); if (!C.keepers) { const [K, a] = await Promise.all([import('../../worlds/cyberpunkred/keepers.js'), placesOf(game).catch(() => null)]); if (a?.keepers) C.keepers = a.keepers; C.K = K; C.exact = a?.exact || []; C.sells = x => K.sellsAt(C.keepers, x); } return C; }
/** What somebody of the book sells, by who a figure on the map is: { id, name } or null. */
export const keeper = cyber ? async ref => { if (!runs(game, camp) || !ref) return null; const C = await city(), x = C.K.keeperOf(C.keepers, ref); return x?.only.length ? { id: `keeper:${x.who}`, name: x.name } : null; } : null;
export const place = async (to, map) => (!runs(game, camp) ? null : dnd ? Places.place(to, { camp, from: slug(), map }) : cyber ? Places.fromCyber(await city(), to) : null);
const STORY = { teensinspace: () => import('../../worlds/teensinspace/data.js').then(async D => { await D.load(); return Promise.all([import('../../worlds/teensinspace/story.js'), import('../../worlds/teensinspace/store.js')]); }), cthulhu: () => import('../../worlds/cthulhu/data.js').then(async D => { await D.load(); return [await import('../../worlds/cthulhu/story.js')]; }) }[game];
/** The story of this campaign as whoever runs it sees it, read again every time: it may just have changed. */
const story = async () => { const [{ Story }] = await STORY(), c = book.get(camp); return c && runs(game, camp) ? new Story(book, c) : null; };
export const search = dnd ? async t => (runs(game, camp) ? Places.search(t, camp) : []) : cyber ? async t => (runs(game, camp) ? Places.inCyber(await B.cyberBook(), t) : []) : STORY ? async t => { const S = await story(); return S ? Places.inStory(S, t) : []; } : null;
export const note = async id => { if (!runs(game, camp)) return null; if (dnd) return Places.note(id); if (cyber) return Places.fromCyber(await city(), id); const S = STORY && await story(); return S ? Places.fromStory(S, id) : null; };
/** Calls fn when anything of the campaign changed, here, in the World Book window or on another device. */
export const listen = fn => { let t = 0; book.listen(() => { clearTimeout(t); t = setTimeout(fn, 250); }); setInterval(() => { if (!document.hidden) book.fresh(20000)?.catch?.(() => {}); }, 30000); };
export const pictureOf = id => book.pictureBlob(id).then(b => { if (!b) throw new Error('That picture isn’t here.'); return b; });
export async function loot(id, i, plain) { boss(); const x = book.get(id)?.d.loot?.[i]; return { told: Places.find(id, i, camp, plain && x ? (await import('../../worlds/dnd/items/shops.js')).looksLike(x) : '') }; }
/** Opens a shop for the players. D&D: a bubble's id. Cyberpunk RED: 'stall:<kind>' or 'stall:' (the street) and 'night:<market>' (market.js, night.js). */
export const shop = async id => {
  boss(); if (!cyber) return { show: Places.sell(id) }; const [k, ref] = id.split(':'), { STALLS } = await import('../../worlds/cyberpunkred/wares.js'), say1 = (title, text, page) => ({ show: { kind: 'page', title, text, page } }); const one = (name, only, text) => say1(name, text || 'Have a look at what’s for sale.', `#/cpr/market?only=${encodeURIComponent(only.join(','))}&by=${encodeURIComponent(name)}&c=${camp}`);
  if (k === 'stall') { const s = STALLS.find(x => x.id === ref); return s ? one(s.name, s.lists, s.note) : say1('The market', 'Have a look at what’s for sale.', `#/cpr/market?c=${camp}`); } const C = await city(); if (k === 'keeper' || k === 'kind') { const x = C.K.shopBy(C.keepers, id); if (!x) throw new Error('That shop isn’t there any more.'); return one(x.name, x.only); }
  const X = await import('../../worlds/cyberpunkred/store.js'), l = X.items('market', camp), m = l.find(x => x.id === ref) || l.find(x => x.d.printed === ref), p = C.get('markets', ref); if (!m && !p) throw new Error('That market isn’t there any more.'); if (m && m.d.sh !== 'crew' && m.owner === book.me()) X.share(X.campOf(camp), m.id, 'crew'); return say1(m?.d.name || p.name, 'Have a look at what’s on the tables.', `#/cpr/market/night/${m?.id || ref}?c=${camp}`);
};
/** What somebody can be given to sell. key: 'p:<their page>' or 'n:<a place>'. { list: [{ id, name, note }], kinds: [[k, name]] to fill a new one with } */
const ownBubble = key => (/^p:#\/story\/b\/(.+)$/.exec(key) || /^n:([^.]+)$/.exec(key))?.[1] || '';
export const shops = dnd ? async key => { boss(); const b = book.get(ownBubble(key)); return { list: Places.shops(camp), kinds: b && !b.d.shop ? (await import('../../worlds/dnd/items/shops.js')).shopKinds() : [] }; } : cyber ? async () => {
  boss(); const C = await city(), { STALLS } = await import('../../worlds/cyberpunkred/wares.js'), X = await import('../../worlds/cyberpunkred/store.js'), own = X.items('market', camp); return { kinds: [], list: [...own.map(m => ({ id: `night:${m.id}`, name: m.d.name, note: 'Your Night Market' })), ...STALLS.map(s => ({ id: `stall:${s.id}`, name: s.name, note: s.note })), { id: 'stall:', name: 'The whole street', note: 'Every stall at once' }, ...(C.keepers?.people || []).filter(x => x.only.length).map(x => ({ id: `keeper:${x.who}`, name: x.name, note: `${C.nameOf(C.get('people', x.who)) || ''}, out of the book` })), ...(C.CPR.markets || []).filter(m => !own.some(o => o.d.printed === m.id)).map(m => ({ id: `night:${m.id}`, name: m.name, note: 'A Night Market from the book' }))] };
} : null;
export const shopNew = async (key, k) => { boss(); const id = ownBubble(key), b = book.get(id), S = await import('../../worlds/dnd/items/shops.js'), goods = await S.goodsFor(await B.itemsFrom(), k); return Places.stock(id, `${b?.d.name || 'The'}’s ${b?.d.type === 'person' ? 'shop' : 'store'}`, goods); };
/** Somebody of the campaign to put on the map as a figure. sellers: everybody with a shop. ref: their numbers, when a stat block has their name. */
export const folk = dnd ? async (t, sellers) => { boss(); await B.ready('dnd').catch(() => {}); const by = new Map(B.everyBeast().map(c => [String(c.name).toLowerCase(), c])); return Places.folk(t, camp, sellers).map(p => { const c = p.id && by.get(p.name.toLowerCase()); return { ...p, ref: c?.slug || '', size: SIZES[c?.size] || 1 }; }); } : cyber ? async (t, sellers) => {
  boss(); const C = await city(), w = String(t).toLowerCase(), sells = new Map((C.keepers?.people || []).map(x => [x.who, x])), at = x => C.nameOf(C.get('places', sells.get(x.id)?.at[0] || (x.where || [])[0]) || null); return C.CPR.people.filter(x => (sellers ? sells.get(x.id)?.only.length : String(C.nameOf(x)).toLowerCase().includes(w))).map(x => ({ id: '', ref: x.id, name: C.nameOf(x), note: [at(x), sells.get(x.id)?.name].filter((y, i, a) => y && a.indexOf(y) === i).join(', '), shop: null })).sort((a, b) => a.name.localeCompare(b.name)).slice(0, sellers ? 100 : 12);
} : null;
export const folkKinds = async () => (await import('../../worlds/dnd/items/shops.js')).shopKinds();
export const folkNew = dnd ? async (name, kind) => { boss(); const S = kind && await import('../../worlds/dnd/items/shops.js'); return Places.person(name, camp, kind ? await S.goodsFor(await B.itemsFrom(), kind) : null); } : null;
export const next = async map => (dnd && runs(game, camp) && map.includes('/') && !map.startsWith('/') ? waysFrom(map) : []);
/** A fight is over: whatever in the campaign that was, is ticked off when everybody in it is down. map: '<campaign>/<map>', down: which monsters of that map lie there. */
export async function finished(map, down) { if (!dnd || !runs(game, camp) || !slug() || !map) return { names: [] }; const l = (await fightsOf(slug())).filter(f => (f.map.includes('/') ? f.map : `${slug()}/${f.map}`) === map && f.foes?.length && f.foes.every(id => down.includes(id))); return Places.finish(l, camp); }
const REST = { dnd: { says: 'It goes on everybody’s own sheet, and their figures here follow.', kinds: [['short', 'Short Rest', 'What a Short Rest brings back. Players spend their Hit Dice on their own sheet.'], ['long', 'Long Rest', 'All Hit Points, slots and uses, and one level less Exhaustion.']] }, lancer: { says: 'It goes on everybody’s own sheet, and their figures here follow.', kinds: [['short', 'Rest', 'An hour. Heat, burn and statuses go. Players spend Repairs on their own sheet.'], ['long', 'Full Repair', 'Ten hours in a safe place: everything back.']] }, cyberpunkred: { says: 'It goes on everybody’s own sheet, and their figures here follow.', kinds: [['day', 'A day of rest', 'Hit Points as high as their BODY, for whoever is stabilized.']] } };
/** What this campaign uses of the table: { draw: false, ... } (js/together/options.js). */
export const uses = () => usesOf(game, camp);
export const rest = REST;
/** The whole party rests. Whose sheet this page may not write is named, so that they do it themselves. */
export async function rested(k) {
  boss(); await Promise.all([book.fresh(), cloud.fresh()].map(p => Promise.resolve(p).catch(() => {}))); const no = [], did = [], label = REST[game].kinds.find(x => x[0] === k)?.[1]; if (!label) throw new Error('That isn’t a rest here.');
  if (dnd) { const { live, seen, shortRest, longRest } = await import('../../worlds/dnd/characters/live.js'), { rulesWith } = await import('../../worlds/dnd/characters/players.js'), { R } = await B.sheetRules(); for (const c of await sheetsNow()) { const id = c.char, own = cloud.get(id), x = own || cloud.party().find(p => p.id === id); if (!x || book.me() !== 0 && !own) { no.push(c.name); continue; } const r = x.data.pack ? rulesWith(x.data.pack) : R, ch = x.data.character, s = r.resolve(tidy(atLevel(ch, levelOf(book.map.values(), ch, x.owner ?? book.me())?.lv), ch.id)), d = live.get(id); live.put(id, seen(s, (k === 'long' ? longRest : shortRest)(s, d).d)); did.push(c.name); } }
  if (game === 'lancer') { const S = await import('../../worlds/lancer/store.js'), P = await import('../../worlds/lancer/pilotplay.js'), R = await import('../../worlds/lancer/rules.js'), L = await B.lancerBook(), c = S.campOf(camp); for (const p of (c ? S.crewOf(c) : []).map(x => sentOn(x, `pc${x.id}`.slice(0, 24), R.patch))) { const d = R.diff(bare(p), (k === 'long' ? P.fullRepair : P.rest)(bare(p), L.LN)); if (d) S.act(c, p, { k: 'patch', p: d }); did.push(p.callsign || p.name); } }
  if (game === 'cyberpunkred') { const { S, L, c, all } = await crew(); for (const p of all) { const d = L.R.diff(bare(p), L.R.rest(bare(p), 1)); if (d) S.act(c, p, { k: 'patch', p: d }); did.push(p.handle || p.name); } }
  if (!did.length && !no.length) throw new Error('Nobody in this campaign has a character yet.'); return { told: `${label}: ${did.join(', ') || 'nobody'}.${no.length ? ` ${no.join(', ')}: please press it on your own sheet.` : ''}` };
}
const ABLE = { STR: 'Strength', DEX: 'Dexterity', CON: 'Constitution', INT: 'Intelligence', WIS: 'Wisdom', CHA: 'Charisma' }, SKILLS = ['Acrobatics', 'Animal Handling', 'Arcana', 'Athletics', 'Deception', 'History', 'Insight', 'Intimidation', 'Investigation', 'Medicine', 'Nature', 'Perception', 'Performance', 'Persuasion', 'Religion', 'Sleight of Hand', 'Stealth', 'Survival'];
/** What a check can be about in this game, and for a player their own bonuses. { how, names, mine: { name: { add, die, maybe } } } */
export async function rolls(g, dm1) {
  if (g !== game) return null; const me = book.me(), mine = {}, of = l => (l.length === 1 ? l[0] : l.find(x => x.ch?.camp === (camp || 'main')) || l[0]), pcs = () => book.all('a').filter(x => x.d.g === game && x.d.t === 'pc' && x.d.v === camp && (x.d.owner ?? x.owner) === me).map(x => x.d.ch);
  if (dnd) { if (!dm1) { const c = of(cloud.items().filter(i => !i.data.game && (i.owner ?? me) === me && !i.data.character?.legend).map(i => ({ ch: i.data.character, pack: i.data.pack }))); if (c) { const { rulesWith } = await import('../../worlds/dnd/characters/players.js'), { R } = await B.sheetRules(), s = (c.pack ? rulesWith(c.pack) : R).resolve(tidy(atLevel(c.ch, levelOf(book.map.values(), c.ch, me)?.lv), c.ch.id)); for (const x of s.skills) mine[x.n] = { add: x.v }; for (const x of s.saves) if (ABLE[x.a]) mine[`${ABLE[x.a]} save`] = { add: x.v }; for (const [k, n] of Object.entries(ABLE)) mine[n] = { add: s.mods[k] }; } } return { how: 'd20', names: [...SKILLS, ...Object.values(ABLE), ...Object.values(ABLE).map(n => `${n} save`)], mine }; }
  if (game === 'lancer') { const L = await B.lancerBook(), S = await import('../../worlds/lancer/store.js'), c = S.campOf(camp), p = !dm1 && c && S.crewOf(c).find(x => (x.owner ?? me) === me), H = L.C.SKILL; if (p) { for (const [id, v] of Object.entries(p.triggers || {})) mine[L.C.triggerName(id, L.LN)] = { add: Number(v) || 0 }; for (const [k, n] of Object.entries(H)) mine[n] = { add: Number(p.skills?.[k]) || 0 }; } return { how: 'd20', names: [...L.LN.triggers.map(x => x.name), ...Object.values(H)], mine }; }
  if (game === 'cyberpunkred') { const L = await B.cyberBook(), ch = !dm1 && pcs()[0]; if (ch) { const f = L.R.fresh(ch); for (const k of L.R.skillKeys(f)) { const b = L.R.skillBase(f, k); mine[b.name] = { add: b.total, ...(b.maybe.length ? { maybe: `Sometimes: ${b.maybe.map(x => `${x.n > 0 ? '+' : ''}${x.n} ${x.why}`).join(', ')}` } : {}) }; } } return { how: 'd10', names: L.CPR.skills.map(x => x.name), mine }; }
  if (game === 'cthulhu') { const D = await import('../../worlds/cthulhu/data.js'); await D.load(); const C = await import('../../worlds/cthulhu/sheet.js'), ch = !dm1 && pcs()[0]; if (ch) { const f = C.fresh(ch); for (const x of D.COC.skills) mine[x.name] = { add: C.skillOf(f, x.name) }; for (const x of f.skills) mine[x.name] = { add: x.v }; for (const [k, n] of Object.entries(D.CHARS)) mine[n] = { add: f.chars[k] }; mine.Luck = { add: f.luck }; mine.Sanity = { add: f.san }; } return { how: 'd100', names: [...new Set([...D.COC.skills.map(x => x.name), ...Object.values(D.CHARS), 'Luck', 'Sanity'])], mine }; }
  if (game === 'teensinspace') { const D = await import('../../worlds/teensinspace/data.js'); await D.load(); const R = await import('../../worlds/teensinspace/rules.js'), ch = !dm1 && pcs()[0]; if (ch) { const f = R.fresh(ch); for (const [k, n] of Object.entries(D.STATS)) { const s = R.statOf(f, k); if (s.die) mine[n] = { add: s.bonus, die: s.die }; } } return { how: 'burst', names: Object.values(D.STATS), mine }; }
  return null;
}
/** Which map the players see now: the campaign gets a small item that says so, and everybody in it is asked to join (play.js). */
let told; export function open(b) {
  if (!runs(game, camp)) return; const now = b ? `${b.id}|${b.name}` : ''; if (now === told) return; told = now; const on = book.all('a').find(i => i.owner === book.me() && i.d.t === 'table' && i.d.g === game && i.d.v === camp); if (b ? on && on.d.board === b.id && on.d.name === b.name && Date.now() - on.d.when < 6 * 3600000 : !on) return;
  opened({ board: b?.id || '', name: b?.name || '', from: `${game}:${at}` });
}
