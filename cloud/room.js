// The live table at Cloudflare: one Room (a Durable Object) for each campaign. worker.js runs it on this computer, for trying and for the tests; the site's own server (cloud/table.js) runs the same file.
import { DurableObject } from 'cloudflare:workers';
import { TALK, fresh, talk, view } from '../docs/maps/table/session.js';
import { No, act, begin, bitsFor, carry, create, figsFor, loadFog, mapFor, news, playFor, quiet, saveFog, seenBy, setLos } from '../docs/maps/table/rules.js';

const BIG = 9000000, SMALL = 4000, FAST = 30;      // characters in a message (setting up, anything else), and messages a second from one person
// A table has many boards: the DM prepares them, and at most one is live, the one players see. Saved as rows "<board>|map", "|dm", "|state", "|fig:<id>", "|fog:<floor>" and "|bit:<row>"; "|card:<key>" holds somebody's numbers and "|fight" the turns, the log and what can be taken back.
const PLAYER = { role: 'player', id: 0, name: 'player' }, state = t => ({ name: t.name, found: t.found, turned: t.turned || [], areas: t.areas || [], areaIs: t.areaIs || {}, wreck: t.wreck || {}, open: t.open, doors: t.doors, look: t.look, far: t.far, land: t.land, outs: t.outs, los: t.los, mem: t.mem, light: t.light, began: t.began, salt: t.salt, clear: t.clear, cut: !!t.bits }), fightRow = t => ({ fight: t.fight, asks: t.asks, zones: t.zones || [], log: t.log, logn: t.logn, undo: t.undo, dice: t.dice, paused: t.paused, due: t.due || {}, dry: !!t.dry, chase: t.chase || null, tolls: t.tolls || [] }), eyes = a => (a.role === 'dm' && a.peek ? PLAYER : a);
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql; this.count = { in: 0, out: 0, rows: 0, woke: Date.now() }; this.rate = new WeakMap(); this.boards = new Map(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));      // answered without waking the table
    ctx.blockConcurrencyWhile(async () => { this.sql.exec('CREATE TABLE IF NOT EXISTS kept (k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID'); const r = this.sql.exec("SELECT v FROM kept WHERE k = 'boards'").toArray()[0]; this.list = r ? JSON.parse(r.v) : []; const o = this.sql.exec("SELECT v FROM kept WHERE k = 'rules'").toArray()[0]; this.rules = o ? JSON.parse(o.v) : { los: false }; const s = this.sql.exec("SELECT v FROM kept WHERE k = 'session'").toArray()[0]; this.sess = s ? JSON.parse(s.v) : fresh(); });      // rules: settings for the whole table, on every board
  }
  keep(k, v) { const c = v === undefined ? this.sql.exec('DELETE FROM kept WHERE k = ?', k) : this.sql.exec('INSERT INTO kept (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v', k, JSON.stringify(v)); c.toArray(); this.count.rows += c.rowsWritten; }
  board(id) {      // read only when somebody looks at it
    if (!this.list.some(b => b.id === id)) return null; if (this.boards.has(id)) return this.boards.get(id); const rows = this.sql.exec('SELECT k, v FROM kept WHERE k >= ? AND k < ?', `${id}|`, `${id}}`).toArray().map(r => [r.k.slice(id.length + 1), JSON.parse(r.v)]), get = k => rows.find(r => r[0] === k)?.[1], some = p => rows.filter(r => r[0].startsWith(p)).map(r => [r[0].slice(p.length), r[1]]), { cut, ...s } = get('state');
    const t = { rev: 0, ...quiet(), ...(get('fight') || {}), cards: Object.fromEntries(some('card:')), ...s, map: get('map'), dm: get('dm'), figs: Object.fromEntries(some('fig:')), fog: Object.fromEntries(some('fog:').map(([k, v]) => [k, loadFog(v)])), bits: cut ? Object.assign({}, ...some('bit:').map(r => r[1])) : null }; setLos(t, this.rules.los); this.boards.set(id, t); return t;
  }
  get live() { return this.list.find(b => b.live)?.id || null; }
  at(a) { return a.role === 'dm' && !a.peek ? a.at || this.live : a.peek ? a.at || this.live : this.live; }
  /** seat: who this is, when the way in has checked that already (the site). Otherwise the first message says it: seatOf(). */
  fetch(req, seat = null, more = {}) { const [mine, theirs] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(theirs); if (seat) { this.sit(theirs, seat); this.people(); } return new Response(null, { status: 101, webSocket: mine, ...more }); }
  seatOf() { return null; }
  tell(ws, o) { try { ws.send(JSON.stringify(o)); this.count.out++; } catch { /* that one is gone; its page asks again by itself */ } }
  here(except) { return this.ctx.getWebSockets().filter(w => w !== except).map(w => [w, w.deserializeAttachment()]).filter(([, a]) => a); }
  people(except) { const l = this.here(except), who = [...new Map(l.map(([, a]) => [a.id, { id: a.id, name: a.name, dm: a.role === 'dm' }])).values()]; for (const [w] of l) this.tell(w, { t: 'people', who }); }
  all(ws, a) { const id = this.at(a), t = id && this.board(id), who = eyes(a), you = { role: a.role, id: a.id, name: a.name, ...(a.peek ? { peek: true } : {}) }; this.tell(ws, t ? { t: 'all', you, board: id, ...mapFor(t, who), ...bitsFor(t, who), ...playFor(t, who), figs: figsFor(t, who) } : { t: 'empty', you }); }
  /** What belongs to the whole evening (session.mjs): shown things, free dice and checks. */
  chat(ws, a, m) {
    const s = this.sess, since = s.n, get = k => { const r = this.sql.exec('SELECT v FROM kept WHERE k = ?', k).toArray()[0]; return r ? JSON.parse(r.v) : {}; }; if (!talk(s, a, m, { keep: (k, v) => this.keep(k, v), get, tell: o => this.tell(ws, o) })) return; this.keep('session', s); for (const [w, x] of this.here()) this.tell(w, view(s, eyes(x), since));
  }
  shelf() { this.keep('boards', this.list); for (const [w, a] of this.here()) if (a.role === 'dm') this.menu(w, a); }
  menu(w, a) { this.tell(w, { t: 'boards', list: this.list, at: this.at(a) }); }
  sit(ws, a, more) { const n = { ...a, ...more }; ws.serializeAttachment(n); this.all(ws, n); this.tell(ws, { ...view(this.sess, eyes(n)), full: true }); if (n.role === 'dm') this.menu(ws, n); }
  /** The DM's own things: which boards there are, which one is being looked at, and which one the players see. */
  desk(ws, a, m) {
    if (a.role !== 'dm') throw new No('Only the DM can do that.'); const has = this.list.find(b => b.id === m.board), need = () => { if (!has) throw new No('That board isn’t there any more.'); }, players = () => { for (const [w, x] of this.here()) if (x.role !== 'dm') this.all(w, x); };
    if (m.t === 'setup') { if (this.list.length >= 60) throw new No('That’s 60 boards. Take one away first.'); const t = create({ ...m, los: this.rules.los }), id = crypto.randomUUID().slice(0, 8); this.ctx.storage.transactionSync(() => { this.keep(`${id}|map`, t.map); this.keep(`${id}|dm`, t.dm); this.keep(`${id}|state`, state(t)); for (const f of Object.values(t.figs)) this.keep(`${id}|fig:${f.id}`, f); for (const [k, f] of Object.entries(t.fog)) this.keep(`${id}|fog:${k}`, saveFog(f)); for (const [k, v] of Object.entries(t.cards)) this.keep(`${id}|card:${k}`, v); if (t.bits) { const by = {}; for (const [k, v] of Object.entries(t.bits)) (by[k.split(',')[1]] ||= {})[k] = v; for (const [r, v] of Object.entries(by)) this.keep(`${id}|bit:${r}`, v); } this.list = [...this.list, { id, name: t.name, live: false, ...(/^[a-z]+:\w{1,24}$/.test(m.from || '') ? { from: m.from } : {}), ...(/^[\w-]{1,40}\/[\w-]{1,60}$/.test(m.src || '') ? { src: m.src } : {}) }]; this.keep('boards', this.list); }); this.boards.set(id, t); this.sit(ws, a, { at: id, peek: false }); for (const [w, x] of this.here(ws)) if (x.role === 'dm') this.menu(w, x); return undefined; }
    if (m.t === 'look') { need(); return this.sit(ws, a, { at: has.id, peek: false }); } if (m.t === 'peek') return this.sit(ws, a, { peek: !!m.on, at: this.at(a) });
    if (m.t === 'live') { if (m.board) { need(); const t = this.board(has.id); begin(t); this.keep(`${has.id}|state`, state(t)); for (const [k, f] of Object.entries(t.fog)) this.keep(`${has.id}|fog:${k}`, saveFog(f)); } this.list = this.list.map(b => ({ ...b, live: b.id === m.board })); this.shelf(); return players(); }
    if (m.t === 'send') {      // the party goes to another of the DM's boards, with everything they have on them now
      need(); const from = this.live && this.live !== has.id ? this.board(this.live) : null; if (from?.fight) throw new No('End the fight first. Then the party can go on.'); if (has.live) throw new No('The players are there already.'); if (from) { const to = this.board(has.id), c = carry(from, to); for (const k of c.figs) this.keep(`${has.id}|fig:${k}`, to.figs[k]); for (const k of c.cards) this.keep(`${has.id}|card:${k}`, to.cards[k]); } this.desk(ws, a, { t: 'live', board: has.id }); return this.sit(ws, a, { at: has.id, peek: false });
    }
    if (m.t === 'drop') { need(); const was = has.live; this.sql.exec('DELETE FROM kept WHERE k >= ? AND k < ?', `${has.id}|`, `${has.id}}`).toArray(); this.boards.delete(has.id); this.list = this.list.filter(b => b !== has); for (const [w, x] of this.here()) if (x.at === has.id) this.sit(w, x, { at: null, peek: false }); this.shelf(); if (was) players(); return undefined; }
    if (m.t === 'title') { need(); has.name = String(m.name || '').slice(0, 80) || has.name; return this.shelf(); } return undefined;
  }
  async webSocketMessage(ws, raw) {
    this.count.in++; const a = ws.deserializeAttachment(), now = Math.floor(Date.now() / 1000), r = this.rate.get(ws); if (r?.now === now ? ++r.n > FAST : (this.rate.set(ws, { now, n: 1 }), false)) return ws.close(1008, 'Too fast');
    if (typeof raw !== 'string' || raw.length > (a?.role === 'dm' ? BIG : SMALL)) return ws.close(1009, 'Too big'); let m; try { m = JSON.parse(raw); } catch { /* below */ } if (!m || typeof m !== 'object') return ws.close(1003, 'Not understood');
    if (!a) {      // the first message says who you are; before that nobody hears anything
      const s = m.t === 'hello' ? this.seatOf(m) : null; if (!s) return ws.close(4001, 'That code isn’t right'); this.sit(ws, s); return this.people();
    }
    if (m.t === 'hello') return undefined; const done = () => { if (m.n) this.tell(ws, { t: 'done', n: m.n }); };
    try {
      if (m.t === 'stats' && a.role === 'dm') return this.tell(ws, { t: 'stats', ...this.count }); if (['setup', 'look', 'live', 'peek', 'drop', 'title', 'send'].includes(m.t)) { this.desk(ws, a, m); return done(); }
      if (a.peek && m.t !== 'body') throw new No('You’re looking as a player. Go back to your own view first.'); if (TALK.has(m.t)) { this.chat(ws, m.t === 'body' ? eyes(a) : a, m); return done(); } const id = this.at(a), t = id && this.board(id); if (!t) throw new No('Nothing is set up here yet.'); const l = this.here().filter(([, x]) => this.at(x) === id), was = new Set(Object.values(t.figs).filter(f => seenBy(t, PLAYER, f)).map(f => f.id)), fog = Object.fromEntries(Object.entries(t.fog).map(([k, f]) => [k, `${f.auto.size}|${f.glass?.size || 0}`])), had = { ...t.cards }, c = act(t, a, m); if ('los' in c) { this.rules = { ...this.rules, los: c.los }; this.keep('rules', this.rules); for (const b of this.boards.values()) setLos(b, c.los); for (const [w, x] of this.here()) if (this.at(x) !== id) this.all(w, x); }
      for (const k of Object.keys(c.figs || {})) this.keep(`${id}|fig:${k}`, t.figs[k]); const cards = c.cards || m.card ? Object.keys(t.cards).filter(k => t.cards[k] !== had[k]) : []; for (const k of cards) this.keep(`${id}|card:${k}`, t.cards[k]); if (c.fight) this.keep(`${id}|fight`, fightRow(t)); for (const k of c.gone || []) this.keep(`${id}|fig:${k}`, undefined); if (c.map || c.rules) this.keep(`${id}|state`, state(t)); for (const [k, f] of Object.entries(t.fog)) if (c.fog?.includes(k) || `${f.auto.size}|${f.glass?.size || 0}` !== fog[k]) this.keep(`${id}|fog:${k}`, saveFog(f));
      for (const [w, x] of l) { const o = news(t, eyes(x), c, was); if (o) this.tell(w, o); } if (c.no) return this.tell(ws, { t: 'no', n: m.n, why: c.no }); done();
    } catch (e) { if (!(e instanceof No)) console.error(e.stack); this.tell(ws, { t: 'no', n: m.n, why: e instanceof No ? e.message : 'Something went wrong at the table. Nothing was changed.' }); if (!(e instanceof No)) this.ctx.abort('start again from what was saved'); }
  }
  webSocketClose(ws) { this.people(ws); }
  webSocketError(ws) { this.people(ws); }
}
