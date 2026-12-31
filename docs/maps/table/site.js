// The live table on the site: docs/maps/table/index.html?game=dnd&camp=main. One room for each campaign; who somebody is there, the server says (seatAt() in cloud/worker.js).
// This file gives the table's page what it needs: the way in, the maps, the monsters, and the numbers of everybody who plays. On the owner's computer site.mjs in the table's own folder does that.
// Also in the address: map=<saved map> or fight=<bubble>.<which one>: whoever runs the game gets that one ready to set up. join=1: a player who pressed "Join map".
import { cloud } from '../../js/shared/cloud.js';
import { book } from '../../js/shared/saved.js';
import { atLevel, levelOf } from '../../js/shared/savedrules.js';
import { tidy } from '../../worlds/dnd/characters/rules.js';
import * as B from './books.js';
import { mapsOf, runs } from '../../js/maps/keep.js';
import { opened, ready as mapReady } from '../../js/maps/play.js';
import { fightOf, mapsFor } from '../../js/maps/campmaps.js';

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
async function party(g, { heroCard, mechCard, pcCard }) {
  if (g !== game) return []; await Promise.all([book.fresh(), cloud.fresh()].map(p => Promise.resolve(p).catch(() => {}))); const out = [], add = (o, name, card, ref) => out.push({ owner: seat(o), key: `${seat(o)}-${out.length}`, name, card, ref });
  if (dnd) {
    const me = book.me(), boss = me === 0 && !item()?.d.seat, in_ = who(), key = camp || 'main', { R } = await B.sheetRules(), { rulesWith } = await import('../../worlds/dnd/characters/players.js');
    const all = [...cloud.items().filter(i => !i.data.game).map(i => ({ owner: i.owner ?? me, data: i.data })), ...(boss ? [] : cloud.party().filter(p => p.camps?.includes(key)))].map(x => ({ owner: x.owner, pack: x.data.pack, ch: x.data.character })).filter(x => x.ch && !x.ch.legend && (!in_ || in_.includes(x.owner)) && !(me === 0 && !x.owner));
    const here = all.filter(x => x.ch.camp === key), l = [...here, ...all.filter(x => !x.ch.camp && !here.some(y => y.owner === x.owner))];
    for (const x of l) try { const lv = levelOf(book.map.values(), x.ch, x.owner)?.lv, r = x.pack ? rulesWith(x.pack) : R, ch = tidy(atLevel(x.ch, lv), x.ch.id), name = ch.name || called(x.owner); add(x.owner, name, heroCard(r.resolve(ch), r, name), ch.look?.mini || ''); } catch (e) { console.error(e); add(x.owner, x.ch.name || called(x.owner)); }
  } else if (game === 'lancer') { const S = await import('../../worlds/lancer/store.js'), L = await B.lancerBook(), c = S.campOf(camp); for (const p of c ? S.crewOf(c) : []) { const o = p.owner ?? book.me(), name = p.callsign || p.name || called(o); try { add(o, name, p.mechs?.length ? mechCard(p, L, name) : undefined); } catch (e) { console.error(e); add(o, name); } } }
  else for (const i of book.all('a').filter(x => x.d.g === game && x.d.t === 'pc' && x.d.v === camp)) if (game === 'cyberpunkred' && i.d.ch) { const name = i.d.ch.handle || i.d.ch.name || called(i.owner); try { add(i.owner, name, pcCard(await B.cyberBook(), i.d.ch, name)); } catch (e) { console.error(e); add(i.owner, name); } } else add(i.owner, i.d.ch?.handle || i.d.ch?.callsign || i.d.ch?.name || called(i.owner));
  for (const n of who() || (dnd ? cloud.who()?.players || [] : []).map(p => p.id)) if (!runs(game, camp) || n !== book.me()) if (!out.some(x => x.owner === seat(n)) && !(dnd && !who())) add(n, called(n)); return out.slice(0, 12);      // somebody without a character yet still gets a mini
}
/** The windows over the table (windows.js): the World Book, and for a player their own sheet and notes. */
export async function windows(boss) {
  const { BOOKS } = await import('../../js/shelf/books.js'), { ownOf } = await import('../../js/shelf/characters.js'), b = BOOKS.find(x => x.id === game), url = '../../index.html?inside=1'; if (!b) return [];
  const out = [{ id: 'book', label: 'World Book', tip: 'Look something up without leaving the table', url, page: dnd ? (boss ? '#/story' : '#/spells') : b.enter, keep: true }]; if (boss) return out;
  const me = book.me(), key = dnd ? camp || 'main' : camp, w = await b.world().catch(() => null), l = (w?.characters ? await w.characters().catch(() => []) : ownOf(cloud.items(), game, me)).filter(x => !x.end && !x.ch.legend), at = x => x.ch.camp || x.ch.voyage || x.ch.case || '', one = l.find(x => at(x) === key) || l.find(x => !at(x)) || (l.length === 1 ? l[0] : null);
  out.unshift({ id: 'sheet', label: 'My sheet', tip: 'Your character, in a window you can move', url, page: one ? `${b.sheet || `${b.sheets}/`}${encodeURIComponent(one.ch.id)}` : b.sheets }); if (dnd) out.splice(1, 0, { id: 'notes', label: 'My notes', tip: 'Your own notes, in a window you can move', url, page: '#/mine/notes' }); return out;
}
const numbers = async refs => (await import('./cards.js')).numbers(game, refs);

// ---------------------------------------------------------------- what only whoever runs the game gets
const own = i => ({ id: i.id, name: i.d.name, size: [i.d.map.cols, i.d.map.rows], hex: i.d.map.grid === 'hex', floors: i.d.map.floors, own: true, game, light: [], waves: [], notes: [], monsters: null });
const foes = () => (dnd ? B.ready('dnd').then(() => new Map(B.everyBeast().map(c => [c.slug, { slug: c.slug, name: c.name, size: c.size }]))) : game === 'lancer' ? B.lancerBook().then(L => new Map(L.LN.npcs.filter(x => !x.template).map(x => [x.id, { name: x.name, slug: x.id }]))) : game === 'cyberpunkred' ? B.cyberBook().then(L => new Map(L.F.fightable().map(x => [x.id, { name: x.name, slug: x.id }]))) : Promise.resolve(null));
const SIZES = { Large: 2, Huge: 3, Gargantuan: 4 }, slug = () => (dnd && item()?.d.from) || '';
export async function dm(p) {
  if (!runs(game, camp)) throw new Error('Only the DM can do that.'); const u = new URL(p, 'http://x/'), path = u.pathname.slice(1);
  if (path === 'cards.json') return numbers((u.searchParams.get('refs') || '').split(',').filter(Boolean).slice(0, 300));
  if (path === 'creatures.json') return dnd ? B.ready('dnd').then(() => B.everyBeast().filter(c => c.slug && c.name).map(c => [c.slug, c.name, SIZES[c.size] || 1]).sort((a, b) => a[1].localeCompare(b[1]))) : game === 'cyberpunkred' ? B.cyberBook().then(L => L.F.fightable().map(x => [x.id, x.name, 1]).sort((a, b) => a[1].localeCompare(b[1]))) : [];
  if (path === 'library.json') { const mine = mapsOf(game, camp).map(own), l = dnd ? await mapsFor(slug()) : []; return [...(mine.length ? [{ id: 'own', name: 'Saved to this campaign', maps: mine }] : []), ...l]; }
  const [c, id] = path.split('/'); if (c === 'own') return mapReady(id, await foes()); const { data: m } = await cloud.call('GET', `/m/${c}/${id}`), n = await numbers([...new Set(m.dm.creatures.map(x => x.ref).filter(Boolean))]); return { ...m, party: n.party, cards: n.cards };
}
export const picture = async id => { if (id.startsWith('own/')) { const p = book.get(id.slice(4))?.d.map?.pic; return p ? (await fetch(p)).blob() : null; } const r = await fetch(`${cloud.address()}/m/${id}/pic`, { headers: { Authorization: `Bearer ${codeOf()}` } }); return r.ok ? r.blob() : null; };
const codeOf = () => { try { return String(JSON.parse(localStorage.getItem('worldbook.online.v1')).code || '').replace(/[^a-z0-9]/gi, ''); } catch { return ''; } };
/** The map or fight the page was opened for, once. Opening the page again later doesn't ask again. */
export function waiting(got, say = () => {}) {
  const map = q.get('map'), fight = q.get('fight'); if (!(map || fight) || !runs(game, camp)) return; q.delete('map'); q.delete('fight'); history.replaceState(null, '', `?${q}`);
  (async () => {
    if (map) return got({ ...await mapReady(map, await foes()), from: `${game}:${at}` }); const [b, i] = fight.split('.'), f = await fightOf(book.get(b), Number(i), slug()); if (!f) throw new Error('There’s no map for that fight.');
    const { data: m } = await cloud.call('GET', `/m/${f.camp}/${f.id}`); got({ ...m, name: f.name, waves: f.waves, say: f.say, what: f.what, from: `${game}:${at}` });
  })().catch(e => say(e.message));
}
/** Which map the players see now: the campaign gets a small item that says so, and everybody in it is asked to join (play.js). */
let told; export function open(b) {
  if (!runs(game, camp)) return; const now = b ? `${b.id}|${b.name}` : ''; if (now === told) return; told = now; const on = book.all('a').find(i => i.owner === book.me() && i.d.t === 'table' && i.d.g === game && i.d.v === camp); if (b ? on && on.d.board === b.id && on.d.name === b.name && Date.now() - on.d.when < 6 * 3600000 : !on) return;
  opened({ board: b?.id || '', name: b?.name || '', from: `${game}:${at}` });
}
