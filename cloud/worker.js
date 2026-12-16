// Shared characters for The World Book: a small Cloudflare Worker in front of a D1 database.
// Players have a code each, made up by the DM. The DM's master code is the MASTER_CODE secret: it is
// never in this file, because the repo is public.
const MAX = { body: 250000, pack: 900000, packs: 20, name: 40, perOwner: 60, players: 60, wrong: 20, minutes: 10, master: 8, code: 6 };
const DM = 0; // the owner number of the DM's own characters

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

async function signIn(req, env) {
  const master = plain(env.MASTER_CODE);
  if (master.length < MAX.master) throw new Error('MASTER_CODE is missing or too short');
  const code = plain((req.headers.get('Authorization') || '').replace(/^Bearer /, ''));
  if (!code) throw new Stop(401, 'Type your code.');
  const who = await caller(req, env), now = Date.now();
  const t = await env.DB.prepare('SELECT n FROM tries WHERE who = ? AND until > ?').bind(who, now).first();
  if (t && t.n >= MAX.wrong) throw new Stop(429, `Too many wrong codes. Wait ${MAX.minutes} minutes and try again.`);
  if (await sameText(code, master)) return { role: 'dm', id: DM, name: 'DM' };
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

async function all(me, env) {
  const cols = 'SELECT id, owner, rev, changed, data FROM characters';
  const chars = me.role === 'dm' ? await env.DB.prepare(cols).all() : await env.DB.prepare(`${cols} WHERE owner = ?`).bind(me.id).all();
  const out = { me, characters: chars.results, shared: (await env.DB.prepare('SELECT id, name, changed FROM packs ORDER BY name').all()).results };
  if (me.role === 'dm') out.players = (await env.DB.prepare('SELECT id, name, code FROM players ORDER BY name COLLATE NOCASE').all()).results;
  return out;
}

async function saveCharacter(me, id, req, env) {
  const b = await body(req), rev = Number(b.rev) || 0, now = Date.now(), dm = me.role === 'dm' ? 1 : 0;
  if (typeof b.data !== 'string') throw new Stop(400, 'There’s no character in that.');
  try { if (JSON.parse(b.data)?.character?.id !== id) throw 0; } catch { throw new Stop(400, 'That isn’t a World Book character.'); }
  if (!rev) {
    let owner = me.id;
    if (dm && b.owner) { owner = Number(b.owner); if (!await env.DB.prepare('SELECT id FROM players WHERE id = ?').bind(owner).first()) owner = DM; }
    const made = await env.DB.prepare('INSERT INTO characters (id, owner, rev, changed, data) SELECT ?1, ?2, 1, ?3, ?4 WHERE (SELECT COUNT(*) FROM characters WHERE owner = ?2) < ?5 ON CONFLICT (id) DO NOTHING RETURNING rev, owner').bind(id, owner, now, b.data, MAX.perOwner).first();
    if (made) return { rev: made.rev, owner: made.owner, changed: now };
  } else {
    const done = await env.DB.prepare('UPDATE characters SET data = ?1, rev = rev + 1, changed = ?2 WHERE id = ?3 AND rev = ?4 AND (owner = ?5 OR ?6) RETURNING rev, owner').bind(b.data, now, id, rev, me.id, dm).first();
    if (done) return { rev: done.rev, owner: done.owner, changed: now };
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
  if (p?.format !== 'world-book-pack') throw new Stop(400, 'That isn’t a World Book content pack.');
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

async function route(req, env) {
  const [kind, id, extra] = new URL(req.url).pathname.split('/').filter(Boolean), m = req.method;
  const me = await signIn(req, env);
  if (kind === 'all' && !id && m === 'GET') return all(me, env);
  if (kind === 'c' && /^[a-z0-9]{1,12}$/.test(id || '') && !extra) {
    if (m === 'PUT') return saveCharacter(me, id, req, env);
    if (m === 'DELETE') { await env.DB.prepare('DELETE FROM characters WHERE id = ? AND (owner = ? OR ?)').bind(id, me.id, me.role === 'dm' ? 1 : 0).run(); return {}; }
  }
  if (kind === 's' && /^[a-z0-9-]{1,60}$/.test(id || '') && !extra) {
    if (m === 'GET') {
      const p = await env.DB.prepare('SELECT id, name, changed, data FROM packs WHERE id = ?').bind(id).first();
      if (!p) throw new Stop(404, 'That pack isn’t shared any more.');
      return p;
    }
    if (me.role !== 'dm') throw new Stop(403, 'Only the DM can do that.');
    if (m === 'PUT') return savePack(id, req, env);
    if (m === 'DELETE') { await env.DB.prepare('DELETE FROM packs WHERE id = ?').bind(id).run(); return {}; }
  }
  if (kind === 'p' && !extra) {
    if (me.role !== 'dm') throw new Stop(403, 'Only the DM can do that.');
    if (!id && m === 'POST') return savePlayer(0, req, env);
    if (/^[1-9]\d{0,8}$/.test(id || '')) {
      if (m === 'PUT') return savePlayer(Number(id), req, env);
      if (m === 'DELETE') {
        const gone = await env.DB.prepare('DELETE FROM players WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM characters WHERE owner = ?1) RETURNING id').bind(Number(id)).first();
        if (!gone) throw new Stop(400, 'That player still has characters. Delete those first, or clear the code so it stops working.');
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
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try { return Response.json(await route(req, env), { headers }); } catch (e) {
      if (e instanceof Stop) return Response.json({ error: e.message, ...e.more }, { status: e.status, headers });
      console.error(e.message);
      return Response.json({ error: 'The online save is having trouble. Your changes are safe in this browser.' }, { status: 500, headers });
    }
  },
};
