// The story, notes, bookmarks and settings on this device, kept in step with the server. savedrules.js says what an item is.
// A change shows at once, is written to this browser, and is sent a moment later, so a bad connection never loses anything.
import { cloud } from './cloud.js';
import { viewing } from './view.js';
import { tidy, merge, KINDS } from './savedrules.js';

const copy = x => (x === undefined ? undefined : structuredClone(x));
export const newId = (n = 10) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
const me = () => cloud.who()?.me.id ?? 0;

/** Holds items and can undo. The example story uses one of these on its own, so nothing in it is saved or sent. */
export class Book {
  constructor(who = 0) { this.who = who; this.map = new Map(); this.names = {}; this.past = []; this.future = []; this.fans = new Set(); this.demo = true; this.pics = new Map(); }
  me() { return this.who; }
  get(id) { const it = this.map.get(id); return it && !it.gone ? it : undefined; }
  all(kind) { return [...this.map.values()].filter(it => !it.gone && (!kind || it.kind === kind)); }
  mine(it) { return it.owner === this.me(); }
  /** Whether this person may change it: their own things, and the settings of a campaign they run (saved as the DM's). */
  may(it) { return this.mine(it) || (it.kind === 'g' && it.owner === 0 && this.me() > 0 && it.d?.dm === this.me()); }
  listen(f) { this.fans.add(f); return () => this.fans.delete(f); }
  tell(why = 'here') { for (const f of [...this.fans]) f(why); }
  /** New or changed items: [{id, kind, up, see, d}]. Only what's given changes. d is merged into what's there. undo: false keeps it out of the undo list. */
  put(list, { undo = true } = {}) {
    const before = [];
    for (const n of [list].flat()) {
      const was = this.map.get(n.id); if (was && !this.may(was) && !(was.kind === 'n' && this.me() === 0)) continue;
      before.push({ id: n.id, was: was && !was.gone ? copy({ kind: was.kind, up: was.up, see: was.see, d: was.d }) : null });
      const it = was || { id: n.id, owner: n.kind === 'n' && this.me() === 0 ? n.owner ?? 0 : n.kind === 'g' ? 0 : this.me(), kind: n.kind, up: '', see: 'none', rev: 0, d: {} };
      if (!it.dirty) it.base = was && !was.gone ? copy({ up: was.up, see: was.see, d: was.d }) : undefined;
      Object.assign(it, { up: n.up ?? it.up, see: n.see ?? it.see, d: tidy(it.kind, { ...(it.gone ? {} : it.d), ...n.d }), gone: false, dirty: true, stuck: '', edit: (it.edit || 0) + 1, changed: Date.now() });
      this.map.set(n.id, it); this.kept(it);
    }
    if (undo && before.length) { this.past.push(before); this.future = []; if (this.past.length > 200) this.past.shift(); }
    if (before.length) this.tell();
  }
  /** Delete. Other people's items (the DM only) can't be brought back. */
  remove(ids, { undo = true } = {}) {
    const before = [];
    for (const id of [ids].flat()) {
      const it = this.get(id); if (!it) continue;
      if (this.mine(it)) before.push({ id, was: copy({ kind: it.kind, up: it.up, see: it.see, d: it.d }) });
      if (!it.dirty) it.base = copy({ up: it.up, see: it.see, d: it.d });
      Object.assign(it, { gone: true, dirty: true, stuck: '', edit: (it.edit || 0) + 1 }); this.kept(it);
    }
    if (undo && before.length) { this.past.push(before); this.future = []; }
    this.tell();
  }
  step(from, to) {
    const list = from.pop(); if (!list) return false;
    const back = list.map(({ id }) => { const it = this.get(id); return { id, was: it ? copy({ kind: it.kind, up: it.up, see: it.see, d: it.d }) : null }; });
    for (const { id, was } of list) if (was) this.put({ id, ...was, d: was.d }, { undo: false }); else this.remove(id, { undo: false });
    to.push(back); this.tell(); return true;
  }
  undo() { return this.step(this.past, this.future); }
  redo() { return this.step(this.future, this.past); }
  kept() { /* the example isn't saved */ }
  async addPicture(blob) { const id = newId(22); this.pics.set(id, URL.createObjectURL(blob)); return id; }
  async picture(id) { return this.pics.get(id) || ''; }
  async pictureBlob(id) { const u = await this.picture(id); return u ? (await fetch(u)).blob() : null; }
}

// ---- this browser's own storage. If it's turned off, everything still works until the page is closed.
let db = null, silent = false;
const open = () => new Promise(done => {
  if (silent || viewing) return done();      // the player view is only kept while the tab is open
  try {
    // Now and then a browser never answers. Then it isn't used again until the page is opened anew: half a store would say it has everything.
    const q = indexedDB.open('worldbook', 1), late = setTimeout(() => { silent = true; done(); }, 5000);
    q.onupgradeneeded = () => { for (const s of ['items', 'pictures', 'about']) q.result.createObjectStore(s); };
    q.onsuccess = () => { clearTimeout(late); if (silent) return q.result.close(); db = q.result; db.onversionchange = () => db.close(); done(); }; q.onerror = q.onblocked = () => { clearTimeout(late); done(); };
  } catch { done(); }
});
const disk = (store, mode, f) => new Promise(done => { if (!db) return done(); try { const t = db.transaction(store, mode), q = f(t.objectStore(store)); t.oncomplete = () => done(q?.result); t.onerror = t.onabort = () => done(); } catch { done(); } });
const write = (store, k, v) => disk(store, 'readwrite', s => s.put(v, k));
/** Bigger things worth keeping in this browser until someone signs out. */
export const shelf = { async get(k) { if (!db) await open(); return disk('about', 'readonly', s => s.get(k)); }, async put(k, v) { if (!db) await open(); return write('about', k, v); } };

const tabs = typeof BroadcastChannel === 'function' && !viewing ? new BroadcastChannel('worldbook') : null;
let line = Promise.resolve(); const next = f => { const p = line.then(f); line = p.catch(() => {}); return p; };

class OnlineBook extends Book {
  constructor() { super(); this.demo = false; this.seq = -1; this.owner = null; this.loading = null; this.timer = 0; this.last = 0; }
  me() { return me(); }
  signedIn() { return !cloud.available() || !!(cloud.who() && !cloud.who().off); }
  /** Opens what this browser has. The server's copy follows with fresh(). */
  ready() {
    const who = me();
    if (this.loading && this.owner === who) return this.loading;
    this.owner = who; this.map = new Map(); this.past = []; this.future = []; this.seq = -1; this.near = -1; this.last = 0;
    return (this.loading = (async () => {
      if (!db) await open();
      const about = await disk('about', 'readonly', s => s.get('me'));
      if (about && about.owner !== who) {
        const left = ((await disk('items', 'readonly', s => s.getAll())) || []).filter(i => i.dirty);
        if (left.length) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ format: 'world-book-story', version: 2, items: left })], { type: 'application/json' })); a.download = 'world-book-unsaved-notes.json'; a.click(); }      // written under another code and never sent: hand it over instead of losing it
        await this.wipe(false);
      }
      for (const it of (await disk('items', 'readonly', s => s.getAll())) || []) if (it?.id && KINDS.includes(it.kind)) this.map.set(it.id, it);
      this.seq = about?.owner === who ? about.seq ?? -1 : -1; this.names = about?.owner === who ? about.names || {} : {};
      await write('about', 'me', { owner: who, seq: this.seq, names: this.names });
      if (this.waiting().length) this.soon(50);
      this.tell('there');
    })());
  }
  async wipe(all = true) { this.map = new Map(); this.past = []; this.future = []; this.seq = -1; for (const u of this.pics.values()) URL.revokeObjectURL(u); this.pics.clear(); for (const s of ['items', 'about', 'pictures']) await disk(s, 'readwrite', x => x.clear()); if (all) { this.loading = null; this.owner = null; } tabs?.postMessage('all'); }
  kept(it) { write('items', it.id, copy(it)).then(() => tabs?.postMessage([it.id])); this.soon(); }
  waiting() { return [...this.map.values()].filter(it => it.dirty && !it.stuck); }
  soon(ms = 900) { if (!cloud.available() || viewing) return; clearTimeout(this.timer); cloud.say('saving'); this.timer = setTimeout(() => next(() => this.sendAll()), ms); }

  async sendAll(keepalive = false) {
    if (!cloud.available() || viewing || !this.signedIn() || this.owner !== me()) return;
    try {
      for (let round = 0; round < 60; round++) {
        const list = []; let size = 0;
        for (const it of this.waiting()) { const n = JSON.stringify(it.d).length * 2 + 200; if (list.length && (list.length >= 250 || size + n > (keepalive ? 50000 : 700000))) break; list.push(it); size += n; }
        if (!list.length) break;
        cloud.say('saving');
        const edits = new Map(list.map(it => [it.id, { n: it.edit, was: copy({ up: it.up, see: it.see, d: it.d }) }]));
        let got;
        try { got = await cloud.call('PUT', '/i', { items: list.map(({ id, kind, up, see, rev, gone, d }) => ({ id, kind, up, see, rev, gone: !!gone, d })) }, undefined, keepalive); } catch (e) {
          if (![400, 403, 413].includes(e.status)) throw e;
          // one of them can't be saved: send them one at a time to find it
          if (list.length === 1) { list[0].stuck = e.message; await write('items', list[0].id, copy(list[0])); cloud.trouble(e); }
          else for (const it of list) { try { const one = await cloud.call('PUT', '/i', { items: [{ id: it.id, kind: it.kind, up: it.up, see: it.see, rev: it.rev, gone: !!it.gone, d: it.d }] }); this.took(one, new Map([[it.id, { n: it.edit, was: copy({ up: it.up, see: it.see, d: it.d }) }]])); } catch (x) { if (![400, 403, 413].includes(x.status)) throw x; it.stuck = x.message; await write('items', it.id, copy(it)); cloud.trouble(x); } }
          continue;
        }
        this.took(got, edits);
        if (keepalive) break;
      }
      if (![...this.map.values()].some(it => it.stuck)) cloud.say(this.waiting().length ? 'saving' : 'saved');
    } catch (e) { cloud.trouble(e); }
  }
  took(got, edits) {
    const touched = [];
    for (const { id, rev } of got.saved) {
      const it = this.map.get(id); if (!it) continue;
      it.rev = rev; if (it.edit === edits.get(id)?.n) { it.dirty = false; delete it.base; } else it.base = edits.get(id)?.was;      // changed again while it was on its way
      touched.push(it);
    }
    for (const there of got.clash || []) {
      const it = this.map.get(there.id); if (!it) continue;
      if (!this.may(it) && it.kind !== 'n') { it.dirty = false; if (there.gone) it.gone = true; else Object.assign(it, there, { gone: false }); } else if (there.gone) { if (it.gone || !there.rev) { it.dirty = false; it.gone = true; } else it.rev = there.rev; } else if (it.gone) it.rev = there.rev; else { Object.assign(it, merge(it.base, it, there), { rev: there.rev, base: copy({ up: there.up, see: there.see, d: there.d }) }); it.edit++; }
      touched.push(it);
    }
    for (const it of touched) { if (it.gone && !it.dirty && it.owner !== this.me()) { this.map.delete(it.id); disk('items', 'readwrite', s => s.delete(it.id)); } else write('items', it.id, copy(it)); }
    if (got.before === this.seq && got.seq === got.before + 1 && !got.clash?.length) this.seq = got.seq;      // nobody else saved anything, so there's nothing to fetch
    write('about', 'me', { owner: this.owner, seq: this.seq, names: this.names });
    if (got.clash?.length) this.tell('there');
  }
  /** Get what's new. Resolves true if anything is different. Never throws. */
  fresh(age = 8000) {
    if (!cloud.available() || !this.signedIn() || Date.now() - this.last < age) return Promise.resolve(false);
    this.last = Date.now();
    return next(async () => {
      await this.ready(); await this.sendAll();
      try {
        // Of your own things that didn't change since last time, the server only sends the names.
        let got = await cloud.call('GET', `/i?since=${this.seq}&lite=1`); if (got.same) return false;
        const short = it => it.d === undefined, had = it => { const m = this.map.get(it.id); return m && (m.dirty || m.rev === it.rev) ? m : null; };
        if (got.items.some(it => short(it) && !had(it))) got = await cloud.call('GET', '/i?since=-1&lite=1');
        if (this.owner !== me()) return false;
        const now = new Map(), before = JSON.stringify([...this.map.values()].filter(i => !i.gone).map(i => [i.id, i.rev, i.up, i.see, i.owner === this.owner ? 0 : i.d]).sort());
        for (const it of got.items) { const mine = this.map.get(it.id); if (mine?.dirty || short(it)) now.set(it.id, mine); else now.set(it.id, { ...it, see: it.see ?? 'all', edit: mine?.edit || 0 }); }
        for (const it of this.map.values()) if ((it.dirty || (it.gone && it.owner === this.owner)) && !now.has(it.id)) now.set(it.id, it);      // not sent yet, or deleted here and may be undone
        this.map = now; this.seq = got.seq; this.names = got.names || {};
        await disk('items', 'readwrite', s => { s.clear(); for (const it of now.values()) s.put(copy(it), it.id); }); write('about', 'me', { owner: this.owner, seq: this.seq, names: this.names });
        const diff = before !== JSON.stringify([...now.values()].filter(i => !i.gone).map(i => [i.id, i.rev, i.up, i.see, i.owner === this.owner ? 0 : i.d]).sort());
        if (diff) { tabs?.postMessage('all'); this.tell('there'); }
        return diff;
      } catch (e) { cloud.trouble(e); return false; }
    });
  }
  /** Only what characters have left and the fights that are running, for pages where that has to be up to date within seconds. Resolves true if anything is different. */
  live(age = 2500) {
    if (!cloud.available() || !this.signedIn() || !this.loading || this.seq < 0) return this.fresh(age); if (Date.now() - (this.lived || 0) < age) return Promise.resolve(false); this.lived = Date.now();
    return next(async () => {
      if (this.waiting().length) await this.sendAll();
      try {
        const from = Math.max(this.seq, this.near ?? -1), got = await cloud.call('GET', `/i?live=${from}`); this.near = got.seq; if (got.same || this.owner !== me()) return false; const has = new Set(got.ids); let diff = false;
        for (const it of got.items) { const mine = this.map.get(it.id); if (mine?.dirty || mine?.rev === it.rev) continue; diff = true; this.map.set(it.id, { ...it, see: it.see ?? 'all', edit: mine?.edit || 0 }); write('items', it.id, copy(this.map.get(it.id))); }
        for (const it of [...this.map.values()]) if ((it.kind === 'n' || it.kind === 'r') && !it.dirty && !it.gone && !has.has(it.id)) { diff = true; this.map.delete(it.id); disk('items', 'readwrite', s => s.delete(it.id)); }
        if (diff) { tabs?.postMessage('all'); this.tell('there'); } return diff;
      } catch (e) { cloud.trouble(e); return false; }
    });
  }
  /** Before signing out: how many things couldn't be sent. */
  async leave() { if (!this.loading) return 0; clearTimeout(this.timer); await next(() => this.sendAll()); return [...this.map.values()].filter(it => it.dirty).length; }

  // pictures: kept in this browser too, so a board opens quickly and works without a connection
  async addPicture(blob) {
    const id = newId(22);
    if (cloud.available()) await cloud.call('PUT', `/f/${id}`, blob);
    await write('pictures', id, blob); this.pics.set(id, URL.createObjectURL(blob)); return id;
  }
  async pictureBlob(id) { const b = await disk('pictures', 'readonly', s => s.get(id)); if (b) return b; if (!cloud.available()) return null; const got = await cloud.call('GET', `/f/${id}`); write('pictures', id, got); return got; }
  picture(id) {
    if (!id) return Promise.resolve('');
    const had = this.pics.get(id); if (had) return Promise.resolve(had);
    const p = this.pictureBlob(id).then(b => { const u = b ? URL.createObjectURL(b) : ''; if (u) this.pics.set(id, u); else this.pics.delete(id); return u; }, () => { this.pics.delete(id); return ''; });
    this.pics.set(id, p); return p;
  }
}
export const book = new OnlineBook();

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => book.waiting().length && book.soon(50));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (book.waiting().length) { clearTimeout(book.timer); next(() => book.sendAll(true)); } } else if (book.loading) book.fresh(3000); });
  setInterval(() => { if (book.loading && book.waiting().length) next(() => book.sendAll()); }, 20000);
  tabs?.addEventListener('message', async e => {      // another tab changed something
    if (!book.loading || book.owner !== me()) return;
    if (e.data === 'all') { const all = (await disk('items', 'readonly', s => s.getAll())) || [], about = await disk('about', 'readonly', s => s.get('me')); if (about?.owner !== book.owner) return; book.map = new Map(all.map(i => [i.id, i])); book.seq = about.seq; book.names = about.names || {}; } else for (const id of e.data) { const it = await disk('items', 'readonly', s => s.get(id)); if (it) book.map.set(id, it); }
    book.tell('there');
  });
}
