// Characters saved online. A player signs in with the code their DM gave them, the DM with the master code.
// Everything is written to this browser first and sent a moment later, so a bad connection never loses work.
// The other half is cloud/worker.js.
import { viewing, enter, leave } from './view.js';
const LIVE = 'https://world-book.worldbook-dnd.workers.dev'; // the Worker's address; empty turns all of this off
const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
const KEY = 'worldbook.online.v1', SHARED = 'worldbook.shared.v1';
const URL_ = (local && localStorage.getItem('worldbook.cloudurl')) || LIVE;

const readAll = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); return o?.me && o.items ? o : null; } catch { return null; } };
function writeAll(o) {
  try { if (o) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); return true; } catch { alert('This browser couldn’t save that. Its storage may be full or turned off.'); return false; }
}
// The packs the DM shares are kept in IndexedDB: together they are more than the 5 MB a browser gives localStorage, and a pack that
// doesn't fit there was silently dropped (the book races were missing on a phone). Kept in memory once read.
const PDB = 'worldbook-packs';
// Now and then a browser never answers at all (measured: 2 of 28 times with several browsers open). Waiting for it forever would stop signing in, so after a while the packs come from the server instead.
const idb = () => new Promise((ok, no) => { const r = indexedDB.open(PDB, 1), late = setTimeout(() => no(new Error('no answer')), 4000); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => { clearTimeout(late); ok(r.result); }; r.onerror = () => { clearTimeout(late); no(r.error); }; });
async function readPacks() {
  try { const db = await idb(); const got = await new Promise((ok, no) => { const out = {}, c = db.transaction('p').objectStore('p').openCursor(); c.onsuccess = () => { const x = c.result; if (!x) return ok(out); out[x.key] = x.value; x.continue(); }; c.onerror = () => no(c.error); }); db.close(); return got; } catch { return {}; }
}
async function writePacks(now) {
  try { const db = await idb(); await new Promise((ok, no) => { const t = db.transaction('p', 'readwrite'), s = t.objectStore('p'); s.clear(); for (const [k, v] of Object.entries(now)) s.put(v, k); t.oncomplete = ok; t.onerror = () => no(t.error); }); db.close(); } catch { /* kept in memory for this visit */ }
}
let packs_ = {};
const packsReady = typeof indexedDB === 'undefined' ? Promise.resolve() : readPacks().then(got => {
  let old = {}; try { old = JSON.parse(localStorage.getItem(SHARED)) || {}; } catch { /* none */ }
  packs_ = Object.keys(got).length ? got : old; if (localStorage.getItem(SHARED) !== null) { localStorage.removeItem(SHARED); if (!Object.keys(got).length && Object.keys(old).length) writePacks(old); }      // the old place, moved
});
const noIdb = typeof indexedDB === 'undefined', readShared = () => { if (!noIdb) return packs_; try { return JSON.parse(localStorage.getItem(SHARED)) || {}; } catch { return {}; } };      // without IndexedDB (tests): the old place
const change = f => { const o = readAll(); if (!o) return false; f(o); return writeAll(o); };

class Failed extends Error { constructor(status, o) { super(o?.error || 'No connection'); this.status = status; this.info = o || {}; } }
async function call(method, path, body, code = viewing?.code || readAll()?.code, keepalive = false) {
  if (viewing) { if (method !== 'GET') throw new Failed(403, { error: 'This is the player view: nothing is saved.' }); path += `${path.includes('?') ? '&' : '?'}as=${viewing.id}`; }
  let r; const raw = body instanceof Blob;
  try {
    r = await fetch(URL_ + path, { method, keepalive, signal: AbortSignal.timeout(raw || path.startsWith('/f/') ? 60000 : 15000), headers: { Authorization: `Bearer ${(code || '').replace(/[^a-z0-9]/gi, '')}`, ...(body ? { 'Content-Type': raw ? body.type : 'application/json' } : {}) }, body: raw ? body : body ? JSON.stringify(body) : undefined });
  } catch { throw new Failed(0); }
  if (r.ok && path.startsWith('/f/') && method === 'GET') return r.blob();
  const o = await r.json().catch(() => null);
  if (!r.ok || !o) throw new Failed(r.status || 500, o);
  return o;
}

// One thing at a time, so a save and a refresh never cross.
let line = Promise.resolve();
const next = f => { const p = line.then(() => f()); line = p.catch(() => {}); return p; };

let state = '', timer = 0, refreshing = null, last = 0;
const listeners = { state: () => {}, moved: () => {} };
const say = (s, why = '') => { if (viewing && s !== 'off' && s !== 'offline') s = ''; state = s; listeners.state(s, why); };
const newId = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');
const ready = it => { const c = it.data.character; return !!(c.name || c.cls); }; // don't send empty starts
const waiting = o => Object.entries(o?.items || {}).filter(([, it]) => it.dirty && ready(it) && !it.stuck);

function trouble(e) {
  if (e.status === 401) { change(o => { o.off = true; }); say('off', e.message); } else say(e.status ? 'problem' : 'offline', e.message);
}

async function send(id, keepalive) {
  const it = readAll()?.items[id]; if (!it?.dirty) return;
  const data = JSON.stringify(it.data), edit = it.edit; let put = false;
  const saved = r => change(o => { const n = o.items[id]; if (!n) return; n.rev = r.rev; n.changed = r.changed; if (r.owner !== undefined) n.owner = r.owner; if (n.edit !== edit) return; n.dirty = false; if (r.data && r.data !== data) { n.data = JSON.parse(r.data); put = true; } });      // the server took out what was given away, or what can’t be there: this browser follows
  try { const got = await call('PUT', `/c/${id}`, { data, rev: it.rev, owner: it.owner, ...(it.other ? { other: it.other } : {}) }, undefined, keepalive); saved(got); if (put) window.dispatchEvent(new CustomEvent('bag', { detail: { cut: got.cut } })); } catch (e) {
    const there = e.info.there;
    if (there) {
      // Changed on another device too: this version stays, and the other one is kept as a copy.
      if (there.data === data) return saved(there);
      change(o => {
        const cid = newId(), other = JSON.parse(there.data); other.character.id = cid; other.character.name = `${other.character.name || 'No name'} (other version)`;
        o.items[cid] = { rev: 0, data: other, owner: there.owner, changed: there.changed, dirty: true, edit: 1, other: id };
        o.items[id].rev = there.rev; o.items[id].owner = there.owner;
      });
      return 'again';
    }
    if (e.info.taken || e.status === 410) {
      // Someone else has this number, or it was deleted on another device while being changed here: carry on as a new one.
      const nid = newId();
      change(o => { const n = o.items[id]; delete o.items[id]; n.data.character.id = nid; n.rev = 0; n.dirty = true; o.items[nid] = n; });
      listeners.moved(id, nid); return 'again';
    }
    if ([400, 403, 413].includes(e.status)) { change(o => { o.items[id].stuck = e.message; }); say('problem', e.message); return; }
    throw e;
  }
}
async function sendAll(keepalive = false) {
  const o = readAll(); if (!o || o.off || viewing) return;
  if (!waiting(o).length && !Object.keys(o.gone || {}).length) return;
  say('saving');
  try {
    for (const id of Object.keys(o.gone || {})) { await call('DELETE', `/c/${id}`); change(x => { delete x.gone[id]; }); }
    for (let round = 0; round < 5; round++) { let again = false; for (const [id] of waiting(readAll()).sort((a, b) => !!a[1].rev - !!b[1].rev)) again = (await send(id, keepalive)) === 'again' || again; if (!again) break; }
    if (state === 'saving') say(waiting(readAll()).length ? 'saving' : 'saved');
  } catch (e) { trouble(e); }
}
const soon = (ms = 1200) => { clearTimeout(timer); timer = setTimeout(() => next(sendAll), ms); };

const account = (got, code) => ({ code, me: got.me, players: got.players || [], mates: got.mates || [], mine: got.mine || [], party: got.party || [], legends: got.legends || [], log: got.log || [], crew: got.crew || [], items: {}, gone: {} });
const keep = (o, c) => { try { const data = JSON.parse(c.data); if (data?.character) o.items[c.id] = { rev: c.rev, data, owner: c.owner, changed: c.changed }; } catch { /* not readable: leave it out */ } };
/** Take in what the server has. Anything changed here and not sent yet is left alone. */
function take(got, code) {
  const old = readAll(), o = { ...account(got, viewing ? '' : code), gone: old?.gone || {} };
  for (const c of got.characters) {
    if (o.gone[c.id]) continue;
    const mine = old?.items[c.id];
    if (mine?.dirty) { o.items[c.id] = { ...mine, owner: c.owner }; continue; }
    if (mine && mine.rev === c.rev && mine.owner === c.owner) { o.items[c.id] = mine; continue; }
    keep(o, c);
  }
  for (const [id, it] of Object.entries(old?.items || {})) if (it.dirty && !o.items[id]) o.items[id] = it;
  const before = JSON.stringify([old?.me, old?.players, old?.items, old?.mine || [], old?.party || [], old?.legends || [], old?.crew || []]); writeAll(o);
  return before !== JSON.stringify([o.me, o.players, o.items, o.mine, o.party, o.legends, o.crew]);
}

/** Get the content packs the DM shares, only when they've changed. True if anything is different. */
async function takeShared(list, code) {
  await packsReady; const had = readShared(), now = {}; let diff = false;
  for (const { id, name, changed } of list || []) {
    if (had[id]?.changed === changed) { now[id] = had[id]; continue; }
    try { const p = await call('GET', `/s/${id}`, null, code); now[id] = { name: p.name, changed: p.changed, pack: JSON.parse(p.data) }; diff = true; } catch { if (had[id]) now[id] = had[id]; else now[id] = { name, changed: 0 }; }
  }
  if (!diff && Object.keys(had).length === Object.keys(now).length) return false;
  packs_ = now; if (noIdb) { try { localStorage.setItem(SHARED, JSON.stringify(now)); } catch { /* no room */ } } else await writePacks(now);
  return true;
}

export const cloud = {
  /** For saved.js: one call to the server, and what to say when it doesn't work. */
  call, trouble, say: s => { if (s !== 'saved' || !waiting(readAll()).length) say(s); },
  available: () => !!URL_, address: () => URL_,
  on: () => !!URL_ && !!readAll(),
  /** { me: {role, id, name}, players: [{id, name, code}] (the DM), mates: [{id, name}] (the other players, for a player), off: the code stopped working } */
  who() { const o = URL_ && readAll(); return o ? { me: o.me, players: o.players || [], mates: o.mates || [], off: !!o.off } : null; },
  items() { const o = URL_ && readAll(); return o ? Object.entries(o.items).map(([id, it]) => ({ id, ...it })) : []; },
  /** The packs only the DM gets (dm.js): [{id, name, changed}] */
  mine() { const o = URL_ && readAll(); return (o && !o.off && o.mine) || []; },
  /** For a player: the others in their party, as far as they may see them (worker.js, others()): [{id, owner, name, how, camps, data}] */
  party() { const o = URL_ && readAll(); return (o && !o.off && o.party) || []; },
  /** For a player: who plays in their campaigns: [{ camp, dm, people: [{ id, owner, player, name (only while the party is shown to them) }] }] */
  crew() { const o = URL_ && readAll(); return (o && !o.off && o.crew) || []; },
  /** For a player: other people's characters in the Hall of Legends, the same way. */
  legends() { const o = URL_ && readAll(); return (o && !o.off && o.legends) || []; },
  /** For a player who runs a campaign: what changed about its roles, newest first ([{at, camp, what}]). */
  log() { const o = URL_ && readAll(); return (o && !o.off && o.log) || []; },
  /** The DM gives a player full access (the books), or takes it back. */
  /** Packs the DM shares with everyone who has a code: [{id, name, pack}] */
  /** Resolves once the packs kept in this browser are read: before that, shared() has none. */
  packsReady: () => packsReady,
  shared() { return URL_ && readAll() ? Object.entries(readShared()).filter(([, p]) => p?.pack).map(([id, p]) => ({ id, name: p.name, changed: p.changed, pack: p.pack })) : []; },
  get(id) { return (URL_ && readAll()?.items[id]) || null; },
  put(id, data, owner) {
    const ok = change(o => { const it = o.items[id] || { rev: 0, owner: owner ?? o.me.id, edit: 0 }; delete it.stuck; o.items[id] = { ...it, data, dirty: true, edit: (it.edit || 0) + 1, changed: Date.now() }; if (o.gone) delete o.gone[id]; });
    soon(); return ok;
  },
  remove(id) { change(o => { const it = o.items[id]; delete o.items[id]; if (it?.rev) o.gone = { ...o.gone, [id]: 1 }; }); soon(50); },
  /** Returns the characters that hadn't been sent from an earlier sign-in, so they aren't lost. */
  async signIn(code) {
    const got = await next(() => call('GET', '/all', null, code)), old = readAll();
    let left = [];
    if (old && old.me.id !== got.me.id) { left = Object.values(old.items).filter(it => it.dirty).map(it => it.data); writeAll(null); }
    take(got, code); await takeShared(got.shared, code); last = Date.now(); say('saved'); soon(50);
    return left;
  },
  /** The DM sees the site as a player: their number, or 'new' for somebody without anything yet (view.js). The page opens again. */
  async viewAs(id) { const got = await next(() => call('GET', `/all?as=${id}`)); if (got.me.role !== 'player') throw new Error('The online save doesn’t know the player view yet.'); const o = account(got, ''); for (const c of got.characters) keep(o, c); enter(id, o, { 'worldbook.cloudurl': localStorage.getItem('worldbook.cloudurl') }); },
  viewing: () => viewing, leaveView: leave,
  async signOut() {
    clearTimeout(timer); await next(() => sendAll());
    const left = Object.values(readAll()?.items || {}).filter(it => it.dirty).map(it => it.data);
    writeAll(null); packs_ = {}; await writePacks({}); say(''); return left;
  },
  /** Get the latest. Resolves true if something changed. Never waits long, and never throws. */
  fresh(age = 10000) {
    const o = URL_ && readAll();
    if (!o || o.off) return Promise.resolve(false);
    if (refreshing) return refreshing;
    if (Date.now() - last < age) return Promise.resolve(false);
    refreshing = next(async () => {
      await sendAll();
      const now = readAll(); if (!now || now.off) return false;
      try { const got = await call('GET', '/all'); last = Date.now(); const a = take(got, now.code), b = await takeShared(got.shared), diff = a || b; if (state !== 'problem') say(waiting(readAll()).length ? 'saving' : 'saved'); return diff; } catch (e) { trouble(e); return false; }
    }).finally(() => { refreshing = null; });
    return refreshing;
  },
  async savePlayer(id, name, code) { const r = await next(() => call(id ? 'PUT' : 'POST', id ? `/p/${id}` : '/p', { name, code })); await cloud.fresh(0); return r; },
  async share(id, pack) { await next(() => call('PUT', `/s/${id}`, { data: JSON.stringify(pack) })); await cloud.fresh(0); },
  async unshare(id) { await next(() => call('DELETE', `/s/${id}`)); await cloud.fresh(0); },
  async removePlayer(id) { await next(() => call('DELETE', `/p/${id}`)); await cloud.fresh(0); },
  listen(f) { Object.assign(listeners, f); if (URL_ && readAll()) say(readAll().off ? 'off' : waiting(readAll()).length ? 'saving' : 'saved'); },
};

if (URL_) {
  window.addEventListener('online', () => soon(50));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && waiting(readAll()).length) { clearTimeout(timer); next(() => sendAll(true)); } });
  setInterval(() => { const o = readAll(); if (o && !o.off && (waiting(o).length || Object.keys(o.gone || {}).length)) next(sendAll); }, 20000);
}
