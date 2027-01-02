// Shared characters for The World Book: a small Cloudflare Worker in front of a D1 database.
// Players have a code each, made up by the DM. The DM's master code is the MASTER_CODE secret: it is
// never in this file, because the repo is public.
import { levelOf, atLevel, viewAs, tidy, tidySee, seeOf, KINDS, partiesOf, crewOf, openChar, rolesOf, rootsOf } from '../docs/js/shared/savedrules.js';
import { Table, enter, pass } from './table.js';
import { exchange, crews, gets, dealsOf } from './exchange.js';
import { takeOut, onlyGiven } from '../docs/worlds/dnd/items/deals.js';
export { Table };
const MAX = { body: 250000, items: 900000, item: 130000, batch: 300, perPlayer: 5000, picture: 1500000, pictures: 60e6, allPictures: 400e6, pack: 900000, packs: 90, name: 40, perOwner: 60, camps: 20, players: 60, wrong: 20, minutes: 10, master: 8, code: 6 };
const TOGETHER = ['thing', 'word', 'string', 'hand', 'mark', 'days', 'event', 'next', 'coming', 'night', 'step', 'uses'].map(t => `tg-${t}`); // what a party keeps together, in D&D too (docs/js/together/keep.js)
const OWN = 'dm-'; // packs whose ids start with this are for the DM alone: players don't get them, and don't hear about them
const DM = 0; // the owner number of the DM's own characters
const NOBODY = -1; // no player has this number

/** Codes ignore case, spaces and dashes, so 4827-1936 and 48271936 are the same. */
const plain = c => (typeof c === 'string' ? c.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 100) : '');
const hash = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
async function sameText(a, b) { const [x, y] = await Promise.all([hash(a), hash(b)]); let d = 0; x.forEach((v, i) => { d |= v ^ y[i]; }); return d === 0; }

class Stop extends Error { constructor(status, message, more = {}) { super(message); this.status = status; this.more = more; } }

/** Wrong guesses are counted per connection. The address is stored scrambled, and only for a short while. */
async function caller(req, env) {
  const ip = req.headers.get('CF-Connecting-IP') || 'local';
  const net = ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
  return hex(await hash(`${net}|${env.MASTER_CODE}`)).slice(0, 32);
}

/** ?as=3: the DM looks at everything as player 3 would (docs/js/shared/view.js). as=new is somebody who has a code and nothing else. Only to look: nothing can be saved this way. */
function playerView(req, env) {
  const as = new URL(req.url).searchParams.get('as'); if (as === null) return null;
  if (req.method !== 'GET') throw new Stop(403, 'This is the player view: nothing is saved.');
  if (as === 'new') return { role: 'player', id: NOBODY, name: 'a new player' };
  return env.DB.prepare('SELECT id, name FROM players WHERE id = ?').bind(Number(as) || NOBODY).first().then(p => { if (!p) throw new Stop(404, 'That player isn’t there any more.'); return { role: 'player', id: p.id, name: p.name }; });
}

async function signIn(req, env) {
  const master = plain(env.MASTER_CODE);
  if (master.length < MAX.master) throw new Error('MASTER_CODE is missing or too short');
  const code = plain((req.headers.get('Authorization') || '').replace(/^Bearer /, ''));
  if (!code) throw new Stop(401, 'Type your code.');
  const who = await caller(req, env), now = Date.now();
  const t = await env.DB.prepare('SELECT n FROM tries WHERE who = ? AND until > ?').bind(who, now).first();
  if (t && t.n >= MAX.wrong) throw new Stop(429, `Too many wrong codes. Wait ${MAX.minutes} minutes and try again.`);
  if (await sameText(code, master)) return playerView(req, env) || { role: 'dm', id: DM, name: 'DM' };
  const p = code.length >= MAX.code ? await env.DB.prepare('SELECT id, name FROM players WHERE code = ?').bind(code).first() : null;
  if (p) return { role: 'player', id: p.id, name: p.name };
  const until = now + MAX.minutes * 60000;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM tries WHERE until <= ?').bind(now),
    env.DB.prepare('INSERT INTO tries (who, n, until) VALUES (?, 1, ?) ON CONFLICT (who) DO UPDATE SET n = n + 1, until = excluded.until').bind(who, until),
  ]);
  throw new Stop(401, 'That code isn’t right. Check it with your DM.');
}

async function body(req, max = MAX.body, what = 'character') {
  if (Number(req.headers.get('Content-Length')) > max * 2) throw new Stop(413, `That ${what} is too big to save online.`);
  const t = await req.text();
  if (t.length > max) throw new Stop(413, `That ${what} is too big to save online.`);
  try { const o = JSON.parse(t); if (o && typeof o === 'object') return o; } catch { /* falls through */ }
  throw new Stop(400, 'That didn’t arrive in one piece. Try again.');
}

/**
 * Who may have which pack. The DM: all of them, but not a ready-made campaign they sit in as a player. A player: everything that's a system's content
 * (the owner, 2026-12-28: a code opens every World Book), so the free packs, the books (*-private, books-private*, dm-full-*) and every game's (game-*);
 * and for a campaign they run, its ready-made pack and the creatures it uses (dm-camp-, dm-for-<slug>). Every other dm- pack stays with the DM.
 */
async function rolesFor(me, env) {
  await catchUp(env); const { dmOf, seat } = rolesOf(held.rows.values(), me.role === 'dm' ? DM : me.id), from = ids => new Set([...ids].map(g => tidy('g', held.rows.get(g).d).from).filter(Boolean));
  return { full: true, games: new Set(GAMES), dmOf, seat, runs: from(dmOf), sits: from(seat) };
}
/** The World Books other than D&D. Everyone with a code may open all of them. (The tables access and game_access are from when the DM ticked them; nothing reads them.) */
const GAMES = ['astroprisma', 'teensinspace', 'cthulhu', 'cyberpunkred', 'lancer'];
/** The other players' names and which World Books they have, so a player can ask friends aboard a game they run. */
async function mates(me, env) {
  return (await env.DB.prepare('SELECT id, name FROM players WHERE id <> ? AND code IS NOT NULL ORDER BY name COLLATE NOCASE').bind(me.id).all()).results.map(r => ({ ...r, games: GAMES }));
}
const gameOf = id => id.match(/^game-([a-z0-9]+)/)?.[1];
/** The hidden part of another game's published campaign: dm-<game>-<campaign>, or with a part's number after it. The DM lets a player run one with an item of
 *  their own: kind a, { g: game, t: 'runs', from: campaign, who: [players] }. Only the DM's own items count, so nobody can let themself in. */
const mayRun = (id, me) => [...held.rows.values()].some(r => r.kind === 'a' && r.owner === DM && !r.gone && r.raw.includes('"runs"') && r.d.t === 'runs' && GAMES.includes(r.d.g) && r.d.from && Array.isArray(r.d.who) && r.d.who.includes(me.id) && id.replace(/-\d+$/, '') === `dm-${r.d.g}-${r.d.from}`);
const slugOf = id => id.match(/^dm-(?:camp|for)-(.+)$/)?.[1];
function packOk(id, me, r) {
  const s = slugOf(id); if (me.role === 'dm') return !s || !r.sits.has(s);
  if (s) return r.runs.has(s); if (gameOf(id)) return r.games.has(gameOf(id)); if (/^dm-full-|-private$|^books-private/.test(id)) return r.full; return !id.startsWith(OWN) || mayRun(id, me);
}
async function all(me, env) {
  const cols = 'SELECT id, owner, rev, changed, data FROM characters', r = await rolesFor(me, env);
  const chars = me.role === 'dm' ? await env.DB.prepare(cols).all() : await env.DB.prepare(`${cols} WHERE owner = ?`).bind(me.id).all();
  const packs = (await env.DB.prepare('SELECT id, name, changed FROM packs ORDER BY name').all()).results.filter(p => packOk(p.id, me, r)), own = p => p.id.startsWith(OWN);
  const out = { me: { ...me, full: r.full, games: [...r.games], dmOf: [...r.dmOf], seat: [...r.seat] }, characters: chars.results, shared: packs.filter(p => !own(p)), mine: packs.filter(own) };
  if (me.role === 'dm') out.players = (await env.DB.prepare('SELECT id, name, code FROM players ORDER BY name COLLATE NOCASE').all()).results.map(p => ({ ...p, full: 1, games: GAMES }));
  else Object.assign(out, await others(me, env), { mates: await mates(me, env), crew: await crews(me, held.rows, env) });      // the other players' names, so a player can ask them aboard a voyage they run
  if (r.dmOf.size) out.log = (await env.DB.prepare('SELECT at, camp, what FROM role_log WHERE camp IN (SELECT value FROM json_each(?)) ORDER BY n DESC LIMIT 20').bind(JSON.stringify([...r.dmOf])).all()).results;
  return out;
}
/** A pack, for someone who may have it. The list of campaign characters leaves out the campaigns the DM sits in. */
async function getPack(id, me, env) {
  const r = await rolesFor(me, env), p = packOk(id, me, r) ? await env.DB.prepare('SELECT id, name, changed, data FROM packs WHERE id = ?').bind(id).first() : null;
  if (!p) throw new Stop(404, 'That pack isn’t shared any more.');
  if (id === 'dm-people' && r.sits.size) { try { const o = JSON.parse(p.data); o.campaigns = (o.campaigns || []).filter(c => !r.sits.has(c.slug)); p.data = JSON.stringify(o); } catch { /* as it is */ } }
  return p;
}
/**
 * What a player gets of other people's characters: their party, while the DM shows them a party bubble, and the Hall of Legends.
 * openChar() decides what's in it. Nothing about Hit Points leaves here but a word for how hurt someone looks.
 */
async function others(me, env) {
  await catchUp(env); const parties = partiesOf(held.rows.values(), me.id), legend = `data ->> '$.character.legend' IS NOT NULL`;
  const rows = (await env.DB.prepare(`SELECT id, owner, changed, data FROM characters WHERE owner <> ?${parties.size ? '' : ` AND ${legend}`}`).bind(me.id).all()).results.flatMap(r => { try { const data = JSON.parse(r.data); return data?.character ? [{ ...r, data, ch: data.character }] : []; } catch { return []; } });
  const names = rows.length ? new Map((await env.DB.prepare('SELECT id, name FROM players').all()).results.map(p => [p.id, p.name])) : new Map();
  const give = r => ({ id: r.id, owner: r.owner, name: names.get(r.owner) || '', changed: r.changed, data: openChar({ ...r.data, character: atLevel(r.ch, levelOf(held.rows.values(), r.ch, r.owner)?.lv) }) }), party = new Map();
  for (const [camp, who] of parties) for (const r of crewOf(rows, camp, who)) { if (held.rows.get(camp)?.d.by && r.ch.camp !== camp) continue;      // in a campaign a player made: only who was put in it by their own player
    if (!party.has(r.id)) { const now = held.rows.get(`nowis${r.id}`), how = now && !now.gone ? now.d.how : 0; party.set(r.id, { ...give(r), camps: [], ...(how ? { how } : {}) }); } party.get(r.id).camps.push(camp); }
  return { party: [...party.values()], parties: [...parties.keys()], legends: rows.filter(r => r.ch.legend).map(give) };
}

/**
 * What's in a D&D character's inventory has to add up (docs/worlds/dnd/items/deals.js): what it gave away is out of it, and a thing somebody made is only in it when the DM gave it.
 * What doesn't fit is taken out and the rest is saved, so nobody's character ever gets stuck. Gives what to save, and what to tell the page when that's something else.
 */
async function addUp(me, id, b, rev, env) {
  const o = JSON.parse(b.data), c = o.character; if (o.game) return null; await catchUp(env); const from = !rev && typeof b.other === 'string' ? b.other : id, deals = dealsOf(held.rows, from), out = takeOut(c, deals, from); let cut = [];
  if (me.role !== 'dm') {
    const has = c.bag?.length || c.gear?.bought?.length || c.gear?.found?.length, was = has && await env.DB.prepare('SELECT data FROM characters WHERE id = ? AND owner = ?').bind(from, me.id).first(), mine = r => r.kind === 'i' && !r.gone && r.owner === DM && r.d.to === from;
    if (has) cut = onlyGiven(was ? JSON.parse(was.data).character : null, c, { deals, parcels: [...held.rows.values()].filter(mine).map(r => ({ id: r.id, d: r.d })), names: [...held.rows.values()].filter(r => r.kind === 'a' && !r.gone && r.see !== 'none' && r.raw.includes('"made"') && r.d.g === 'dnd' && r.d.t === 'made').map(r => r.d.name) });
  }
  const data = JSON.stringify(o); return data === b.data ? null : { data, tell: out.length || cut.length ? { data, ...(cut.length ? { cut } : {}) } : {} };
}
/** A parcel from a player who runs a campaign has arrived: it's cleared away here, because their book can't see that it has. Not while the thing isn't identified yet. */
async function arrived(id, data, env) {
  const c = JSON.parse(data).character, done = [...held.rows.values()].filter(r => r.kind === 'i' && !r.gone && r.up && r.up !== '~' && r.owner === DM && r.d.to === id && c.got?.some(g => g[0] === r.id) && !(r.d.real && c.bag?.some(x => x.id === r.id && x.un))).map(r => r.id);
  if (done.length) await env.DB.prepare(`UPDATE items SET gone = 1, data = '{}', rev = rev + 1, changed = ?2, seq = (SELECT MAX(seq) + 1 FROM items) WHERE id IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(done), Date.now()).run();
}
async function saveCharacter(me, id, req, env) {
  const b = await body(req), rev = Number(b.rev) || 0, now = Date.now(), dm = me.role === 'dm' ? 1 : 0;
  if (typeof b.data !== 'string') throw new Stop(400, 'There’s no character in that.');
  try { if (JSON.parse(b.data)?.character?.id !== id) throw 0; } catch { throw new Stop(400, 'That isn’t a World Book character.'); }
  const fit = await addUp(me, id, b, rev, env), tell = fit?.tell || {}; if (fit) b.data = fit.data;
  if (!rev) {
    let owner = me.id;
    if (dm && b.owner) { owner = Number(b.owner); if (!await env.DB.prepare('SELECT id FROM players WHERE id = ?').bind(owner).first()) owner = DM; }
    const made = await env.DB.prepare('INSERT INTO characters (id, owner, rev, changed, data) SELECT ?1, ?2, 1, ?3, ?4 WHERE (SELECT COUNT(*) FROM characters WHERE owner = ?2) < ?5 ON CONFLICT (id) DO NOTHING RETURNING rev, owner').bind(id, owner, now, b.data, MAX.perOwner).first();
    if (made) return { rev: made.rev, owner: made.owner, changed: now, ...tell };
  } else {
    const done = await env.DB.prepare('UPDATE characters SET data = ?1, rev = rev + 1, changed = ?2 WHERE id = ?3 AND rev = ?4 AND (owner = ?5 OR ?6) RETURNING rev, owner').bind(b.data, now, id, rev, me.id, dm).first();
    if (done) { await arrived(id, b.data, env); return { rev: done.rev, owner: done.owner, changed: now, ...tell }; }
  }
  const there = await env.DB.prepare('SELECT owner, rev, changed, data FROM characters WHERE id = ?').bind(id).first();
  if (!there) throw rev ? new Stop(410, 'That character was deleted.') : new Stop(403, `That’s the most characters one player can have (${MAX.perOwner}).`);
  if (!dm && there.owner !== me.id) throw new Stop(409, 'Another character has that number.', { taken: true });
  throw new Stop(409, 'That character was changed somewhere else.', { there });
}

/** A content pack the DM shares. Only people with a code can read it. */
async function savePack(id, req, env) {
  const b = await body(req, MAX.pack, 'pack'), now = Date.now();
  let p; try { p = JSON.parse(b.data); } catch { p = null; }
  if (p?.format !== (id.startsWith(OWN) ? 'world-book-dm' : 'world-book-pack')) throw new Stop(400, 'That isn’t a World Book content pack.');
  const done = await env.DB.prepare('INSERT INTO packs (id, name, changed, data) SELECT ?1, ?2, ?3, ?4 WHERE (SELECT COUNT(*) FROM packs WHERE id <> ?1) < ?5 ON CONFLICT (id) DO UPDATE SET name = excluded.name, changed = excluded.changed, data = excluded.data RETURNING id')
    .bind(id, String(p.name || 'Shared content').slice(0, 60), now, b.data, MAX.packs).first();
  if (!done) throw new Stop(400, `That’s the most packs you can share (${MAX.packs}).`);
  return { id, changed: now };
}

async function savePlayer(id, req, env) {
  const b = await body(req), name = String(b.name || '').trim().slice(0, MAX.name), code = plain(b.code);
  if (!name) throw new Stop(400, 'Give the player a name.');
  if (code && code.length < MAX.code) throw new Stop(400, `Codes need at least ${MAX.code} letters or numbers.`);
  if (!id && !code) throw new Stop(400, 'Give the player a code.');
  if (code && await sameText(code, plain(env.MASTER_CODE))) throw new Stop(400, 'That’s your master code. Pick another one.');
  if (code && await env.DB.prepare('SELECT id FROM players WHERE code = ? AND id <> ?').bind(code, id || -1).first()) throw new Stop(400, 'Another player has that code. Pick another one.');
  if (id) {
    const p = await env.DB.prepare('UPDATE players SET name = ?, code = ? WHERE id = ? RETURNING id').bind(name, code || null, id).first();
    if (!p) throw new Stop(404, 'That player isn’t there any more.');
    return { id };
  }
  const p = await env.DB.prepare('INSERT INTO players (name, code) SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM players) < ?3 RETURNING id').bind(name, code, MAX.players).first();
  if (!p) throw new Stop(400, `That’s the most players there can be (${MAX.players}).`);
  return { id: p.id };
}

// ---- the story, notes, bookmarks and settings. Rows are kept in memory between requests, so a look only reads what's new.
const held = { rows: new Map(), seq: 0 };
/** One saved item. What's in it is only read when something needs it, because most looks don't. */
class Row {
  constructor({ data, see, gone, ...r }) { Object.assign(this, r); this.gone = !!gone; this.raw = data; try { this.see = JSON.parse(see); } catch { this.see = 'none'; } }
  get d() { if (this.read === undefined) { try { this.read = JSON.parse(this.raw); } catch { this.read = {}; } } return this.read; }
}
async function catchUp(env) {
  const { top } = await env.DB.prepare('SELECT COALESCE(MAX(seq), 0) AS top FROM items').first();
  if (top < held.seq) { held.rows.clear(); held.seq = 0; }
  if (top > held.seq) {
    const { results } = await env.DB.prepare('SELECT id, owner, kind, up, see, rev, seq, changed, gone, data FROM items WHERE seq > ? ORDER BY seq').bind(held.seq).all();
    for (const r of results) { held.rows.set(r.id, new Row(r)); held.seq = Math.max(held.seq, r.seq); }
  }
  return held.seq;
}
/** The characters whose players put them in a campaign this player made: the only ones of others whose Hit Points they get. */
async function joined(me, env) {
  if (me.role === 'dm') return new Set(); const own = [...held.rows.values()].filter(r => r.kind === 'g' && !r.gone && r.d.by === me.id && r.d.dm === me.id).map(r => r.id); if (!own.length) return new Set();
  const list = (await env.DB.prepare(`SELECT id, owner, data ->> '$.character.camp' AS camp FROM characters WHERE data ->> '$.character.camp' IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(own)).all()).results;
  return new Set(list.filter(c => tidy('g', held.rows.get(c.camp).d).who.includes(c.owner)).map(c => c.id));
}
async function getItems(me, req, env) {
  const ask = new URL(req.url).searchParams, seq = await catchUp(env), since = Number(ask.get('since')), lite = ask.get('lite') === '1';
  if (ask.has('live')) {      // only what characters have left and the fights that are running, asked for every few seconds during a fight
    const from = Number(ask.get('live')); if (from === seq) return { seq, same: true };
    const few = viewAs([...held.rows.values()].filter(r => ['n', 'r', 'g', 'k'].includes(r.kind)), me.id, { chars: await joined(me, env) }).filter(i => i.kind === 'n' || i.kind === 'r');
    return { seq, items: few.filter(i => from > seq || held.rows.get(i.id).seq > from), ids: few.map(i => i.id) };
  }
  if (since === seq) return { seq, same: true };
  let had = since; for (const r of held.rows.values()) if (r.kind === 'g' && r.seq > since) { had = -1; break; }      // a campaign's roles changed: things they had before may have come into sight, so all of it goes again
  const items = viewAs(held.rows.values(), me.id, { lite, chars: await joined(me, env) }), whose = new Set(items.map(i => i.owner));
  const names = Object.fromEntries((await env.DB.prepare('SELECT id, name FROM players').all()).results.filter(p => whose.has(p.id)).map(p => [p.id, p.name]));
  if (!lite) return { seq, items, names };
  // Their own things go out as they were saved, and those they already have only by name. A number from the future means the database was put back: send everything.
  const text = items.map(i => {
    if (i.d) return JSON.stringify(i); const r = held.rows.get(i.id); if (had >= 0 && since <= seq && r.seq <= since) return JSON.stringify({ id: i.id, rev: i.rev });
    const { d, ...rest } = i; return `${JSON.stringify(rest).slice(0, -1)},"d":${r.raw}}`;
  });
  return new Response(`{"seq":${seq},"names":${JSON.stringify(names)},"items":[${text.join(',')}]}`, { headers: { 'Content-Type': 'application/json' } });
}
/** Saves a batch in one go. An item is only written by its owner, over the version they last saw. The DM can also delete what players share. */
async function putItems(me, req, env) {
  const b = await body(req, MAX.items, 'save'), dm = me.role === 'dm' ? 1 : 0, list = Array.isArray(b.items) ? b.items : [], now = Date.now();
  if (!list.length || list.length > MAX.batch) throw new Stop(400, 'There’s nothing to save in that.');
  if (!dm && list.some(i => i?.kind === 'a')) { if (list.some(i => i?.kind === 'a' && !GAMES.includes(String(i.d?.g)) && !(i.d?.g === 'dnd' && ['map', 'mapat', 'table', 'tpl', 'travel', 'trip', 'made', 'words', 'tongue', 'mid', 'say', 'chk', 'dc', 'ask', 'reply'].concat(TOGETHER).includes(i.d?.t)) && !i.gone)) throw new Stop(403, 'There’s no such World Book.'); }      // another game's things, and for a D&D campaign they run a map (docs/js/maps/keep.js) or items they made, show or ask for (docs/worlds/dnd/items/made.js, middle.js, inbox.js)
  for (const i of list) if (!(i && /^[a-z0-9]{6,24}$/.test(i.id) && KINDS.includes(i.kind) && /^(~|[a-z0-9]{0,24})$/.test(i.up) && Number.isInteger(i.rev) && i.rev >= 0)) throw new Stop(400, 'Part of that can’t be read.');
  // The campaigns this person runs as an elected DM, or sits in as a player: what's in them, by where it is now and where it goes.
  await catchUp(env); const { dmOf, seat } = rolesOf(held.rows.values(), dm ? DM : me.id), root = rootsOf([...held.rows.values(), ...list.filter(i => !held.rows.has(i.id)).map(i => ({ id: i.id, kind: i.kind, up: i.up, d: i.kind === 's' ? { a: i.d?.a } : {} }))]);
  // A player starts a campaign of their own: it's saved as the DM's, with them as the one who runs it. Never tied to a ready-made one (from), which would open its secrets.
  const fresh = new Map(dm ? [] : list.filter(i => i.kind === 'g' && !i.gone && !held.rows.has(i.id)).map(i => { const d = tidy('g', i.d); return [i.id, tidy('g', { name: d.name, lv: d.lv, over: d.over, who: [...new Set([me.id, ...d.who])], made: now, dm: me.id, by: me.id })]; }));
  if (fresh.size) { let n = fresh.size; for (const r of held.rows.values()) if (r.kind === 'g' && !r.gone && r.d.by === me.id) n++; if (n > MAX.camps) throw new Stop(400, `That’s the most campaigns one player can have (${MAX.camps}). Delete an old one first.`); for (const id of fresh.keys()) dmOf.add(id); }
  const campOf = g => tidy('g', fresh.get(g) || held.rows.get(g).d), ownCamp = i => !dm && i.kind === 'g' && dmOf.has(i.id) && !fresh.has(i.id) && campOf(i.id).by === me.id, chars = await joined(me, env);
  const at = x => (held.rows.get(x)?.kind === 'g' || fresh.has(x) ? x : root.get(x) ?? ''), where = i => (i.kind === 's' ? [root.get(i.id) ?? '', at(i.d?.a), at(i.d?.b)] : [root.get(i.id) ?? '', at(i.up)]),      // a string: where both its ends are
    plays = new Set([...dmOf].flatMap(g => (campOf(g).by ? [] : campOf(g).who))), runs = i => i.kind !== 'g' && i.kind !== 'n' && where(i).every(g => dmOf.has(g));      // where it is and where it goes: both in a campaign they run
  if (dm && list.some(i => i.kind !== 'g' && i.kind !== 'n' && where(i).some(g => seat.has(g)))) throw new Stop(403, 'You play in that campaign, so its DM notes are closed to you. Its Settings and players can open them again.');
  const was = i => held.rows.get(i.id), theirs = new Set(list.filter(i => (runs(i) && ((was(i)?.owner ?? DM) === DM || (i.gone && was(i).see !== 'none'))) || (i.kind === 'g' && !i.gone && dmOf.has(i.id)) || (i.gone && ownCamp(i))).map(i => i.id));      // in a campaign they run, the elected DM adds, changes and deletes as the DM would (what they make there is the DM's), and changes its settings
  const rows = list.map(i => {
    const g = i.kind === 'g' && theirs.has(i.id) && !fresh.has(i.id) && !i.gone ? tidy('g', was(i).d) : null, data = i.gone ? '{}' : JSON.stringify(fresh.has(i.id) ? fresh.get(i.id) : g ? (({ seat, by, ...x }) => ({ ...x, dm: g.dm, ...(g.by ? { by: g.by } : {}), ...(g.seat ? { seat: true } : {}), from: g.from, made: g.made, who: [...new Set([...x.who, g.dm])] }))(tidy('g', i.d)) : tidy(i.kind, i.d));      // who runs it, and whether the DM plays in it, only the DM changes
    if (data.length > MAX.item) throw new Stop(413, 'One of those notes is too long to save online. Split it in two.');
    return { id: i.id, kind: i.kind, up: i.up, see: JSON.stringify(i.kind === 'a' ? seeOf(i.see) : tidySee(i.see, !!dm || theirs.has(i.id))), rev: i.rev + 1, gone: i.gone ? 1 : 0, data, ...(theirs.has(i.id) && !held.rows.has(i.id) ? { owner: DM } : {}) };
  });
  // What a character has left belongs to whoever has the character, also when the DM is the first to write it down.
  const now_ = rows.filter(r => r.kind === 'n' && !r.gone), whose = now_.length ? new Map((await env.DB.prepare(`SELECT id, owner FROM characters WHERE id IN (SELECT j.value FROM json_each(?) AS j)`).bind(JSON.stringify(now_.map(r => JSON.parse(r.data).to))).all()).results.map(c => [c.id, c.owner])) : null;
  for (const r of now_) { const to = JSON.parse(r.data).to, own = whose.get(to) ?? me.id; if (r.id !== `nowis${to}` || (!dm && own !== me.id && !plays.has(own) && !chars.has(to))) throw new Stop(403, 'That isn’t your character.'); r.owner = own; r.see = own ? '"dm"' : '"none"'; if (own !== me.id) theirs.add(r.id); }
  // A player who runs a campaign sends something to a character in it (kind i, in that campaign): its player gets it, and nobody else can be named.
  for (const r of dm ? [] : rows) if (r.kind === 'i' && !r.gone && theirs.has(r.id)) { const own = await gets(r.up, JSON.parse(r.data).to, held.rows, env); if (own < 1) throw new Stop(403, 'That character isn’t in this campaign.'); r.see = JSON.stringify([own]); }
  const before = await catchUp(env);
  if (!dm && rows.some(r => !r.gone)) { let n = 0; for (const r of held.rows.values()) if (r.owner === me.id && !r.gone) n++; if (n + rows.filter(r => !held.rows.has(r.id)).length > MAX.perPlayer) throw new Stop(400, 'That’s as much as one player can save. Delete some old notes first.'); }
  const done = (await env.DB.prepare(`INSERT INTO items (id, owner, kind, up, see, rev, seq, changed, gone, data)
    SELECT j.value ->> 'id', COALESCE(j.value ->> 'owner', ?2), j.value ->> 'kind', j.value ->> 'up', j.value ->> 'see', j.value ->> 'rev', (SELECT COALESCE(MAX(seq), 0) + 1 FROM items), ?3, j.value ->> 'gone', j.value ->> 'data' FROM json_each(?1) AS j WHERE true
    ON CONFLICT (id) DO UPDATE SET up = excluded.up, see = CASE WHEN items.owner = ?2 OR items.id IN (SELECT value FROM json_each(?5)) THEN excluded.see ELSE items.see END, rev = items.rev + 1, seq = excluded.seq, changed = excluded.changed, gone = excluded.gone, data = excluded.data
    WHERE items.rev + 1 = excluded.rev AND items.kind = excluded.kind AND (items.owner = ?2 OR (?4 = 1 AND items.kind = 'n') OR (?4 = 1 AND excluded.gone = 1 AND items.see <> '"none"') OR items.id IN (SELECT value FROM json_each(?5)))
    RETURNING id, rev, seq`).bind(JSON.stringify(rows), me.id, now, dm, JSON.stringify([...theirs])).all()).results;
  if (dm) for (const r of rows) { const was = held.rows.get(r.id); if (r.kind === 'g' && was && !was.gone && was.d.seat && was.d.dm && done.some(x => x.id === r.id) && !JSON.parse(r.data).seat) await env.DB.prepare('INSERT INTO role_log (at, camp, what) VALUES (?, ?, ?)').bind(now, r.id, 'The DM stopped playing in this campaign as a player, so they can see its DM notes again.').run(); }
  // Their own campaign is deleted: whatever is still in it goes too, in whatever order the rest arrives. Players' own notes stay theirs.
  const ended = new Set(rows.filter(r => r.kind === 'g' && r.gone && !dm && done.some(x => x.id === r.id)).map(r => r.id));
  if (ended.size) { const left = [...held.rows.values()].filter(r => !r.gone && r.owner === DM && r.kind !== 'g' && ended.has(root.get(r.id)) && !rows.some(x => x.id === r.id)).map(r => r.id);
    if (left.length) await env.DB.prepare(`UPDATE items SET gone = 1, data = '{}', rev = rev + 1, changed = ?2, seq = (SELECT MAX(seq) + 1 FROM items) WHERE owner = 0 AND gone = 0 AND id IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(left), now).run(); }
  const ok = new Set(done.map(r => r.id)), out = { before, seq: done[0]?.seq || before, saved: done.map(({ id, rev }) => ({ id, rev })), changed: now };
  if (ok.size < rows.length) {
    await catchUp(env); const view = new Map(viewAs(held.rows.values(), me.id, { chars: await joined(me, env) }).map(i => [i.id, i]));
    out.clash = rows.filter(r => !ok.has(r.id)).map(({ id }) => view.get(id) || { id, gone: true, rev: held.rows.get(id)?.owner === me.id ? held.rows.get(id).rev : 0 });
  }
  return out;
}

// ---- pictures. Their ids are long and random, and only go to people who may see what they're on.
const PICTURE = [['image/webp', b => b[0] === 0x52 && b[8] === 0x57 && b[9] === 0x45], ['image/jpeg', b => b[0] === 0xff && b[1] === 0xd8], ['image/png', b => b[0] === 0x89 && b[1] === 0x50], ['image/gif', b => b[0] === 0x47 && b[1] === 0x49]];
async function savePicture(me, id, req, env) {
  if (Number(req.headers.get('Content-Length')) > MAX.picture) throw new Stop(413, 'That picture is too big.');
  const buf = await req.arrayBuffer(), b = new Uint8Array(buf), type = PICTURE.find(([, is]) => is(b))?.[0];
  if (buf.byteLength > MAX.picture) throw new Stop(413, 'That picture is too big.');
  if (!type) throw new Stop(400, 'That isn’t a picture this book can keep.');
  // Pictures nothing has used for a month make room.
  await env.DB.prepare(`DELETE FROM pictures WHERE changed < ? AND id NOT IN (SELECT data ->> 'pic' FROM items WHERE gone = 0 AND data ->> 'pic' IS NOT NULL) AND id NOT IN (SELECT data ->> 'face' FROM items WHERE gone = 0 AND data ->> 'face' IS NOT NULL) AND id NOT IN (SELECT data ->> '$.character.legend.pic' FROM characters WHERE data ->> '$.character.legend.pic' IS NOT NULL)`).bind(Date.now() - 30 * 864e5).run();
  const { mine, total } = await env.DB.prepare('SELECT COALESCE(SUM(CASE WHEN owner = ? THEN size END), 0) AS mine, COALESCE(SUM(size), 0) AS total FROM pictures').bind(me.id).first();
  if ((me.role !== 'dm' && mine + b.length > MAX.pictures) || total + b.length > MAX.allPictures) throw new Stop(400, 'There’s no room left for pictures. Delete some first.');
  await env.DB.prepare('INSERT INTO pictures (id, owner, type, size, changed, data) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING').bind(id, me.id, type, b.length, Date.now(), buf).run();
  return { id };
}
async function getPicture(id, env) {
  const p = await env.DB.prepare('SELECT type, data FROM pictures WHERE id = ?').bind(id).first();
  if (!p) throw new Stop(404, 'That picture isn’t there any more.');
  return new Response(new Uint8Array(p.data), { headers: { 'Content-Type': p.type } });
}

// ---- the live table: who somebody is in a campaign, and the ready-made campaigns' battle maps
const OWNER = 999999;      // the site's DM as a player: their own number, 0, means the DM at a table
const TABLE_GAMES = ['dnd', 'lancer', 'cyberpunkred', 'cthulhu', 'teensinspace'];
/** The same rules as the site's own (docs/js/maps/keep.js, runners()): who runs the campaign is the DM at its table, who's in it is a player, and nobody else gets in. */
async function seatAt(game, camp, me, env) {
  const r = await rolesFor(me, env), name = me.role === 'dm' ? 'The DM' : me.name, dm = { role: 'dm', id: 0, name }, player = { role: 'player', id: me.id || OWNER, name }, no = () => { throw new Stop(403, 'You don’t play in that campaign.'); };
  if (game === 'dnd') {
    if (camp === 'main') { if (me.role === 'dm') return dm; const k = [...held.rows.values()].find(x => x.kind === 'k' && x.owner === DM && !x.gone), who = k && tidy('k', k.d).who; return !who || who.includes(me.id) ? player : no(); }
    const g = held.rows.get(camp); if (g?.kind !== 'g' || g.gone || g.owner !== DM) return no(); if (me.role === 'dm') return r.seat.has(camp) ? player : dm; return r.dmOf.has(camp) ? dm : tidy('g', g.d).who.includes(me.id) ? player : no();
  }
  const c = held.rows.get(camp); if (c?.kind !== 'a' || c.gone || c.d.g !== game || c.d.t === 'map') return no(); return c.owner === me.id ? dm : Array.isArray(c.d.who) && c.d.who.includes(me.id) ? player : no();
}
/** Whose maps somebody may have: like the campaign's own pack (packOk). 'areas' are the maps several campaigns share; 'bible' is how spells and abilities work at the table, for everybody with a code. */
const mapsOk = (camp, me, r) => camp === 'bible' || (camp === 'areas' ? me.role === 'dm' || r.runs.size > 0 : me.role === 'dm' ? !r.sits.has(camp) : r.runs.has(camp));
async function getMaps(camp, id, pic, me, env) {
  const r = await rolesFor(me, env); if (!camp) return { maps: (await env.DB.prepare(`SELECT camp, id, changed, info FROM maps WHERE camp <> 'bible' AND mark <> '' ORDER BY camp, id`).all()).results.filter(m => mapsOk(m.camp, me, r)) };
  const m = mapsOk(camp, me, r) && await env.DB.prepare(`SELECT ${pic ? 'pic' : 'changed, data'} FROM maps WHERE camp = ? AND id = ? AND mark <> ''`).bind(camp, id).first(); if (!m || (pic && !m.pic)) throw new Stop(404, 'That map isn’t there.');
  return pic ? new Response(new Uint8Array(m.pic), { headers: { 'Content-Type': 'image/webp' } }) : new Response(`{"changed":${m.changed},"data":${m.data}}`, { headers: { 'Content-Type': 'application/json' } });
}

async function route(req, env) {
  const [kind, id, extra] = new URL(req.url).pathname.split('/').filter(Boolean), m = req.method;
  const me = await signIn(req, env);
  if (kind === 't' && m === 'POST' && TABLE_GAMES.includes(id) && /^[a-z0-9]{1,24}$/.test(extra || '')) { const seat = await seatAt(id, extra, me, env); return { pass: await pass(env, `${id}/${extra}`, seat), role: seat.role }; }
  if (kind === 'm' && m === 'GET') { const [, , , pic] = new URL(req.url).pathname.split('/').filter(Boolean); if (!id || (/^[a-z0-9-]{1,40}$/.test(id) && /^[a-z0-9-]{1,80}$/.test(extra || '') && (!pic || pic === 'pic'))) return getMaps(id, extra, !!pic, me, env); }
  if (kind === 'all' && !id && m === 'GET') return all(me, env);
  if (kind === 'c' && /^[a-z0-9]{1,12}$/.test(id || '') && !extra) {
    if (m === 'PUT') return saveCharacter(me, id, req, env);
    if (m === 'DELETE') { await env.DB.prepare('DELETE FROM characters WHERE id = ? AND (owner = ? OR ?)').bind(id, me.id, me.role === 'dm' ? 1 : 0).run(); return {}; }
  }
  if (kind === 's' && /^[a-z0-9-]{1,60}$/.test(id || '') && !extra) {
    if (m === 'GET') return getPack(id, me, env);
    if (me.role !== 'dm') throw new Stop(403, 'Only the DM can do that.');
    if (m === 'PUT') return savePack(id, req, env);
    if (m === 'DELETE') { await env.DB.prepare('DELETE FROM packs WHERE id = ?').bind(id).run(); return {}; }
  }
  if (kind === 'x' && !id && m === 'POST') return exchange(me, await body(req), env, { held, catchUp, Stop });
  if (kind === 'i' && !id) {
    if (m === 'GET') return getItems(me, req, env);
    if (m === 'PUT') return putItems(me, req, env);
  }
  if (kind === 'f' && /^[a-z0-9]{20,24}$/.test(id || '') && !extra) {
    if (m === 'GET') return getPicture(id, env);
    if (m === 'PUT') return savePicture(me, id, req, env);
  }
  if (kind === 'p' && !extra) {
    if (me.role !== 'dm') throw new Stop(403, 'Only the DM can do that.');
    if (!id && m === 'POST') return savePlayer(0, req, env);
    if (/^[1-9]\d{0,8}$/.test(id || '')) {
      if (m === 'PUT') return savePlayer(Number(id), req, env);
      if (m === 'DELETE') {
        const gone = await env.DB.prepare('DELETE FROM players WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM characters WHERE owner = ?1) RETURNING id').bind(Number(id)).first();
        if (!gone) throw new Stop(400, 'That player still has characters. Delete those first, or clear the code so it stops working.');
        await env.DB.prepare(`UPDATE items SET gone = 1, data = '{}', rev = rev + 1, changed = ?2, seq = (SELECT MAX(seq) + 1 FROM items) WHERE owner = ?1 AND gone = 0`).bind(Number(id), Date.now()).run();
        return {};
      }
    }
  }
  throw new Stop(404, 'Nothing here.');
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '', ok = String(env.SITES || '').split(',').map(s => s.trim()).filter(Boolean).includes(origin);
    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin',
      ...(ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } : {}) };
    const room = /^\/table\/([a-z]{1,20}\/[a-z0-9]{1,24})$/.exec(new URL(req.url).pathname)?.[1]; if (room) return enter(req, env, room, ok);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try { const r = await route(req, env); if (r instanceof Response) { for (const [k, v] of Object.entries(headers)) r.headers.set(k, v); return r; } return Response.json(r, { headers }); } catch (e) {
      if (e instanceof Stop) return Response.json({ error: e.message, ...e.more }, { status: e.status, headers });
      console.error(e.message);
      return Response.json({ error: 'The online save is having trouble. Your changes are safe in this browser.' }, { status: 500, headers });
    }
  },
};
