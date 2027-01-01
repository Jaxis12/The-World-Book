// What belongs to the whole evening and not to one map: what the DM shows everybody, dice outside a fight, and checks the DM asks for. room.mjs keeps it and passes it on, so it also works while no map is open.
// Nothing goes to a player before the DM presses the button, and somebody a thing isn't for never hears that it exists.
import { No } from './rules.js';
export const TALK = new Set(['show', 'unshow', 'again', 'forget', 'body', 'throw', 'check', 'answer', 'uncheck', 'told', 'line', 'tie']);
const str = (v, n) => String(v ?? '').slice(0, n), no = t => { throw new No(t); }, id8 = () => crypto.randomUUID().slice(0, 8), whole = Number.isInteger, isDm = w => w.role === 'dm', PIC = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
export const die = n => { const top = Math.floor(2 ** 32 / n) * n, u = new Uint32Array(1); do crypto.getRandomValues(u); while (u[0] >= top); return 1 + u[0] % n; };
export const fresh = () => ({ log: [], n: 0, shown: [], now: null, asks: [], ties: {} });
/** Rolls "2d6+3". Answers { total, text } or null when that isn't dice. */
export function toss(t, rnd = die) {
  const s = str(t, 60).toLowerCase().replace(/[−–]/g, '-').replace(/\s+/g, ''); if (!/^[+-]?(\d{0,2}d\d{1,4}|\d{1,4})([+-](\d{0,2}d\d{1,4}|\d{1,4})){0,9}$/.test(s) || !s.includes('d')) return null; let total = 0; const said = [];
  for (const [, sign, a, b, c] of s.matchAll(/([+-]?)(?:(\d*)d(\d+)|(\d+))/g)) { const k = sign === '-' ? -1 : 1, w = said.length || k < 0 ? (k < 0 ? '− ' : '+ ') : ''; if (b) { const n = Number(a || 1), d = Number(b); if (n < 1 || n > 40 || d < 2) return null; const l = Array.from({ length: n }, () => rnd(d)); total += k * l.reduce((x, y) => x + y, 0); said.push(`${w}${l.length > 1 ? (k < 0 ? `(${l.join(' + ')})` : l.join(' + ')) : l[0]}`); } else { total += k * Number(c); said.push(`${w}${Number(c)}`); } } return { total, text: said.join(' '), dice: s };
}
/** How each game rolls a check. lo, hi: what somebody may type for real dice. d20: D&D and Lancer. d10: Cyberpunk RED, a 10 adds another d10 and a 1 takes one off. d100: Call of Cthulhu, at or under the skill. burst: Teens in Space, the highest side rolls again. */
export const WAYS = {
  d20: { span: () => [1, 20], roll(a, rnd) { const l = a.adv ? [rnd(20), rnd(20)] : [rnd(20)], v = a.adv < 0 ? Math.min(...l) : Math.max(...l); return { v, said: l.length > 1 ? `${v} of ${l.join(' and ')}` : `${v}` }; } },
  d10: { span: () => [-9, 20], roll(a, rnd) { const v = rnd(10); if (v !== 10 && v !== 1) return { v, said: `${v}` }; const m = rnd(10); return v === 10 ? { v: 10 + m, said: `10 and ${m} more` } : { v: 1 - m, said: `1, less ${m}` }; } },
  d100: { span: () => [1, 100], roll(a, rnd) { const u = rnd(10) % 10, l = Array.from({ length: a.adv ? 2 : 1 }, () => (rnd(10) % 10) * 10 + u || 100), v = a.adv < 0 ? Math.max(...l) : Math.min(...l); return { v, said: l.length > 1 ? `${v} of ${l.join(' and ')}` : `${v}` }; } },
  burst: { span: () => [1, 999], roll(a, rnd) { const l = [rnd(a.die)]; while (l.at(-1) === a.die && l.length < 30) l.push(rnd(a.die)); return { v: l.reduce((x, y) => x + y, 0), said: l.join(' + ') }; } },
};
const sign = n => (n < 0 ? `− ${-n}` : `+ ${n}`);
/** What a check came to. q: { how, dc, beat }. r: { v, said, add }. Answers [what everybody hears, only for the DM: did it work]. */
export function outcome(q, { v, said, add }) {
  if (q.how === 'd100') { const need = Math.floor(add / (q.dc || 1)), ok = v === 1 || v <= need && v !== 100, lv = v === 1 ? 'a critical' : v === 100 || need < 50 && v >= 96 ? 'a fumble' : v <= Math.floor(add / 5) ? 'an extreme success' : v <= Math.floor(add / 2) ? 'a hard success' : v <= add ? 'a regular success' : 'a failure'; return [add ? `${said} against ${add}` : `${said}`, add ? `${lv}${q.dc > 1 ? `. ${q.dc === 2 ? 'Hard' : 'Extreme'} was asked: ${ok ? 'it works' : 'it doesn’t'}` : ''}` : '', ok]; }
  const n = v + add, ok = q.beat ? n > q.dc : n >= q.dc; return [`${n}${add || said !== String(v) ? ` (${said}${add ? ` ${sign(add)}` : ''})` : ''}`, q.dc === null ? '' : `against ${q.dc}: ${ok ? 'it works' : 'it doesn’t'}`, ok];
}
const forMe = (w, x) => isDm(w) || !x.to || x.to.includes(w.id);
/** What one person gets of it. since: only the lines after that one. */
export const view = (s, who, since = 0) => ({ t: 'sess', ...(isDm(who) ? { ties: s.ties || {} } : {}), log: s.log.filter(l => l.n > since && (isDm(who) || l.p && (!l.o || l.o === who.id))).slice(-120).map(l => ({ n: l.n, w: l.w, t: isDm(who) ? l.d || l.p : l.p, ...(isDm(who) && (!l.p || l.o) ? { own: true } : {}), ...(l.hand ? { hand: true } : {}) })), last: s.n, shown: s.shown.filter(x => forMe(who, x)).map(({ to, ...x }) => ({ ...x, ...(isDm(who) && to ? { to } : {}) })), now: s.shown.some(x => x.id === s.now && forMe(who, x)) ? s.now : null, asks: s.asks.filter(q => isDm(who) || q.for === who.id && q.got === undefined).map(q => (isDm(who) ? q : { id: q.id, for: q.for, what: q.what, how: q.how, adv: q.adv, ...(q.open && q.dc !== null ? { dc: q.dc } : {}) })) });
/** One message. api: { keep(k, v), get(k), tell(o): only to whoever asked }. Answers whether something changed for the others. */
export function talk(s, who, m, api, rnd = die) {
  const boss = () => { if (!isDm(who)) no('Only the DM can do that.'); }, say = (p, d = null, more = {}) => { s.log.push({ n: ++s.n, w: Date.now(), p, ...(d ? { d } : {}), ...more }); if (s.log.length > 200) s.log.splice(0, s.log.length - 200); }, one = () => s.shown.find(x => x.id === m.id) || no('That isn’t there any more.');
  if (m.t === 'body') { const x = one(); if (!forMe(who, x)) no('That isn’t there any more.'); api.tell({ t: 'body', id: x.id, ...api.get(`show:${x.id}`) }); return false; }
  if (m.t === 'show') {
    boss(); const kind = ['text', 'pic', 'person', 'page'].includes(m.kind) ? m.kind : no('That can’t be shown.'), title = str(m.title, 120).trim(), text = str(m.text, 6000).trim(), pic = m.pic ? String(m.pic) : '', page = str(m.page, 200); if (pic && (pic.length > 1.4e6 || !PIC.test(pic))) no('That picture is too big to show.'); if (page && !/^#\/[\w./?=&%:-]*$/.test(page)) no('That page can’t be shown.'); if (!title && !text && !pic) no('There’s nothing to show yet.');
    const to = Array.isArray(m.to) && m.to.length ? m.to.filter(whole).slice(0, 20) : null, x = { id: id8(), kind, title: title || (pic ? 'A picture' : text.split(/\s+/).slice(0, 6).join(' ')), ...(to ? { to } : {}) }; api.keep(`show:${x.id}`, { text, pic, page }); s.shown.push(x); s.now = x.id; while (s.shown.length > 40) { const old = s.shown.shift(); api.keep(`show:${old.id}`, undefined); }
    if (!to) say(`The DM shows: ${x.title}.`); else say(null, `Shown to some of the players: ${x.title}.`); return true;
  }
  if (m.t === 'again') { boss(); s.now = one().id; return true; } if (m.t === 'unshow') { boss(); s.now = null; return true; }
  if (m.t === 'forget') { boss(); const x = one(); s.shown = s.shown.filter(y => y !== x); if (s.now === x.id) s.now = null; api.keep(`show:${x.id}`, undefined); return true; }
  if (m.t === 'tie') {      // which place of the campaign a room is, or a whole map (room: ''): the DM's own choice. at: the map, or the board when it has no name of its own
    boss(); const k = `${str(m.at, 110)}|${str(m.room, 120)}`, id = str(m.id, 80); s.ties ||= {}; if (!m.at) no('Open a board first.'); if (id) s.ties[k] = { id, name: str(m.name, 120) }; else delete s.ties[k]; const l = Object.keys(s.ties); if (l.length > 2000) delete s.ties[l[0]]; return true;
  }
  if (m.t === 'told') { boss(); const l = str(m.text, 400).trim(); if (!l) return false; say(m.own ? null : l, m.own ? l : null); return true; }      // the DM's page wrote something down in the World Book
  if (m.t === 'line') { const l = str(m.text, 300).trim() || no('Type something first.'); if (isDm(who) && m.secret) say(null, `Note: ${l}`); else say(`${who.name}: ${l}`); return true; }
  if (m.t === 'throw') { const r = toss(m.dice, rnd); if (!r) no('Write dice like 2d6+3.'); const why = str(m.why, 80).trim(), line = `${who.name} rolls ${r.dice}${why ? ` for ${why}` : ''}: ${r.total}${r.text === String(r.total) ? '' : ` (${r.text})`}`; if (m.own) { if (isDm(who)) say(null, line); else say(`${line}. Only you and the DM see this.`, line, { o: who.id }); } else say(line); return true; }
  if (m.t === 'check') {
    boss(); const what = str(m.what, 60).trim() || no('Say what they should roll.'), how = Object.hasOwn(WAYS, m.how) ? m.how : no('That isn’t a kind of roll here.'), dc = m.dc === null || m.dc === '' || m.dc === undefined ? null : Number(m.dc), who1 = [...new Set((Array.isArray(m.who) ? m.who : []).filter(whole))].slice(0, 12); if (!who1.length) no('Choose who should roll.'); if (dc !== null && !(whole(dc) && dc >= 0 && dc <= 200)) no('Type a whole number to beat, or leave it empty.');
    s.asks = s.asks.filter(q => q.got === undefined); for (const id of who1) { s.asks.push({ id: id8(), for: id, name: str(m.names?.[id], 60) || 'A player', what, how, dc, beat: how === 'd10', adv: Math.sign(Number(m.adv) || 0), open: !!m.open }); } s.asks = s.asks.slice(-40); say(null, `Asked for ${what}${dc === null || how === 'd100' ? '' : `, ${dc}`}: ${who1.map(id => str(m.names?.[id], 60) || 'a player').join(', ')}.`); return true;
  }
  if (m.t === 'uncheck') { boss(); s.asks = m.id ? s.asks.filter(q => q.id !== m.id) : []; return true; }
  if (m.t === 'answer') {
    const q = s.asks.find(x => x.id === m.id && x.got === undefined && (isDm(who) || x.for === who.id)) || no('That roll is done already.'), add = Number(m.add) || 0, d = Number(m.die) || 20; if (!whole(add) || Math.abs(add) > 200) no('Type a whole number for the bonus.'); if (q.how === 'burst' && ![4, 6, 8, 10, 12, 20].includes(d)) no('Choose the die for that stat.');
    let r; if (m.auto) r = WAYS[q.how].roll({ ...q, die: d }, rnd); else { const v = Number(m.v), [lo, hi] = WAYS[q.how].span(); if (m.v === '' || !whole(v) || v < lo || v > hi) no(`Type what you rolled: ${lo} to ${hi}.`); r = { v, said: `${v}` }; }
    const [p, d1, ok] = outcome(q, { ...r, add }); q.got = p; if (d1) q.ok = ok; const line = `${q.name}, ${q.what}: ${p}`; say(q.open && d1 ? `${line}, ${d1}.` : `${line}.`, `${line}${d1 ? `, ${d1}` : ''}.`, m.auto ? {} : { hand: true }); return true;
  }
  return false;
}
