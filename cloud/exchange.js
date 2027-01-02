// Giving and trading between characters, and the few other things of a D&D campaign that somebody does to what isn't theirs (POST /x). The sums are in docs/worlds/dnd/items/deals.js.
// Only this file writes a deal, always as the DM's (owner 0), and everything a deal does happens in one go or not at all.
import { tidy, crewOf, partiesOf } from '../docs/js/shared/savedrules.js';
import { thingOf, lacks, owing } from '../docs/worlds/dnd/items/deals.js';

const DM = 0, SEQ = '(SELECT COALESCE(MAX(seq), 0) + 1 FROM items)', idOk = v => typeof v === 'string' && /^[a-z0-9]{6,20}$/.test(v), str = (v, n) => (typeof v === 'string' ? v.slice(0, n).trim() : ''), whole = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v)) || lo));
const isA = (r, ...t) => r.kind === 'a' && !r.gone && t.some(k => r.raw.includes(`"${k}"`)) && r.d.g === 'dnd' && t.includes(r.d.t);
/** The finished deals a character is in, for deals.js. */
export const dealsOf = (rows, c) => [...rows.values()].filter(r => r.owner === DM && isA(r, 'deal') && r.d.st === 'done' && (r.d.a.c === c || r.d.b.c === c)).map(r => ({ id: r.id, d: r.d }));
/** A campaign of D&D: who plays in it (null: everybody) and who runs it. Null when there's no such campaign. */
function campOf(rows, camp) {
  if (camp === 'main') { const k = [...rows.values()].find(r => r.kind === 'k' && r.owner === DM && !r.gone), who = k && tidy('k', k.d).who; return { id: 'main', who: who || null, dm: DM, by: 0, seat: false }; }
  const g = rows.get(camp); if (g?.kind !== 'g' || g.gone || g.owner !== DM) return null; const d = tidy('g', g.d); return { id: camp, who: d.who, dm: d.dm && d.who.includes(d.dm) ? d.dm : DM, by: d.by || 0, seat: !!d.seat };
}
const isIn = (c, me) => me.role === 'dm' || !c.who || c.who.includes(me.id), runs = (c, me) => (me.role === 'dm' ? !(c.dm && c.seat) : c.dm === me.id);
const WHO = `SELECT c.id, c.owner, c.data ->> '$.character.name' AS name, c.data ->> '$.character.camp' AS camp, c.data ->> '$.character.legend' AS legend, p.name AS player FROM characters c LEFT JOIN players p ON p.id = c.owner WHERE c.owner > 0 AND c.data ->> '$.game' IS NULL`;
/** The characters in a campaign. In one a player made, only those that were put in it. */
const crew = (list, c) => crewOf(list.map(x => ({ ...x, ch: { camp: x.camp || '', legend: x.legend } })), c.id, c.who).filter(x => !c.by || x.ch.camp === c.id);
/** Whether somebody may hear what the others' characters are called: while the DM shows them the party, and always when they run the campaign. Otherwise they get the player's name. */
const named = (me, rows, c) => runs(c, me) || partiesOf(rows.values(), me.id).has(c.id);
/** For a player: who else is in their campaigns, so they can say who gets something. Never more than a name. */
export async function crews(me, rows, env) {
  const camps = ['main', ...[...rows.values()].filter(r => r.kind === 'g').map(r => r.id)].map(id => campOf(rows, id)).filter(c => c && isIn(c, me)); if (!camps.length) return [];
  const list = (await env.DB.prepare(WHO).all()).results; return camps.map(c => { const say = named(me, rows, c); return { camp: c.id, dm: c.dm, people: crew(list, c).map(x => ({ id: x.id, owner: x.owner, player: x.player || '', ...(say || x.owner === me.id ? { name: x.name || '' } : {}) })) }; });
}
/** Who a parcel from a player who runs a campaign may go to: the owner of that character, or -1. */
export async function gets(camp, to, rows, env) { const c = campOf(rows, camp), x = c && crew((await env.DB.prepare(WHO).all()).results, c).find(y => y.id === to); return x ? x.owner : -1; }

export async function exchange(me, b, env, { held, catchUp, Stop }) {
  const no = (t, s = 400, more = {}) => { throw new Stop(s, t, more); }, now = Date.now(), char = async id => { const r = await env.DB.prepare('SELECT id, owner, rev, data FROM characters WHERE id = ?').bind(id).first(); if (!r) return null; try { r.ch = JSON.parse(r.data).character; } catch { return null; } return r; };
  await catchUp(env); const row = held.rows.get(b.id), rows = held.rows;
  if (!idOk(b.id)) no('Part of that can’t be read.');

  // ---- who can read the words on something: the DM's book knows all the characters, so it may add readers to words a player wrote. Never what they say.
  if (b.do === 'readers') {
    if (!row || !isA(row, 'words')) no('That isn’t there any more.', 404); const old = Array.isArray(row.see) ? row.see : [], ok = me.role === 'dm' ? () => true : old.includes(me.id) ? (set => n => set.has(n))(new Set([...rows.values()].filter(r => r.kind === 'g').map(r => campOf(rows, r.id)).filter(c => c?.dm === me.id).flatMap(c => c.who))) : no('That isn’t yours.', 403);
    const add = (Array.isArray(b.see) ? b.see : []).filter(n => Number.isInteger(n) && n > 0 && !old.includes(n) && ok(n)).slice(0, 60); if (add.length) await env.DB.prepare(`UPDATE items SET see = ?, rev = rev + 1, seq = ${SEQ}, changed = ? WHERE id = ? AND rev = ?`).bind(JSON.stringify([...old, ...add]), now, row.id, row.rev).run(); return { id: row.id };
  }
  // ---- whoever runs a campaign clears away what lies in the middle of its table, and what they were given
  if (b.do === 'clear') {
    const c = row && campOf(rows, row.d.camp); if (!row || !c || !isA(row, 'mid', 'say', 'chk', 'held')) no('That isn’t there any more.', 404); if (!runs(c, me)) no('Only who runs the campaign can do that.', 403);
    await env.DB.prepare(`UPDATE items SET gone = 1, data = '{}', rev = rev + 1, seq = ${SEQ}, changed = ? WHERE id = ?`).bind(now, row.id).run(); return { id: row.id };
  }

  // ---- deals
  /** What somebody puts in: from their saved character, never from what the page says it is. */
  const put = async (s, list, cp, c) => {
    const things = Array.isArray(list) ? list.slice(0, 20) : [], coins = whole(cp, 0, 1e10); let out;
    if (s.c === 'dm') { if (!runs(c, me)) no('Only who runs the campaign gives as the DM.', 403); out = things.filter(t => t?.name).map(t => { const { name, kind, rarity, attune, gp, d, m } = tidy('i', t); return { id: '', n: whole(t.n, 1, 9999), name, kind, rarity, ...(attune ? { attune } : {}), ...(gp ? { gp } : {}), ...(d ? { d } : {}), ...(m ? { m } : {}) }; }); } else {
      const r = await char(s.c); if (!r || r.owner !== me.id) no('That isn’t your character.', 403); const made = new Set([...rows.values()].filter(x => isA(x, 'made')).map(x => String(x.d.name).toLowerCase()));
      out = things.map(t => { if (t?.kit) { const name = str(t.name, 80); if (!name || made.has(name.toLowerCase())) no('You don’t have that.'); return { kit: true, name, n: whole(t.n, 1, 999), kind: str(t.kind, 80), ...(Number(t.gp) > 0 ? { gp: Number(t.gp) } : {}) }; } const x = (r.ch.bag || []).find(y => y.id === t?.id); if (!x) no('You don’t have that any more.', 409); return thingOf(x, whole(t.n, 1, Math.max(1, x.q))); });
      const miss = lacks({ ...r.ch, id: r.id }, out, dealsOf(rows, r.id)); if (miss) no(`You don’t have ${miss} any more.`, 409);
    }
    if (!out.length && !coins) no('Choose what you give.'); return { ...s, things: out, cp: coins };
  };
  // whoever runs the campaign is sent it too: for their trade log
  /** Writes the deal over the version it was seen in. more: what else happens, only if that works. lock: also only if nothing else was saved meanwhile. */
  const write = async (id, d, was, more = [], lock = null) => {
    const data = JSON.stringify(tidy('a', { ...d, at: now })), see = JSON.stringify([...new Set([d.a.o, d.b.o, campOf(rows, d.camp)?.dm])].filter(n => n > 0)), rev = (was?.rev || 0) + 1, chars = lock?.chars || [];
    const guard = lock ? ` AND (SELECT COALESCE(MAX(seq), 0) FROM items) = ${Number(lock.seq)} AND (SELECT COUNT(*) FROM characters, json_each(?6) AS j WHERE characters.id = j.value ->> 0 AND characters.rev = j.value ->> 1) = ${chars.length}` : ' AND ?6 IS NOT NULL';
    const got = await env.DB.batch([env.DB.prepare(`INSERT INTO items (id, owner, kind, up, see, rev, seq, changed, gone, data) SELECT ?1, 0, 'a', '', ?2, ?3, ${SEQ}, ?4, 0, ?5 WHERE true${guard}
      ON CONFLICT (id) DO UPDATE SET see = excluded.see, rev = excluded.rev, seq = excluded.seq, changed = excluded.changed, data = excluded.data WHERE items.rev + 1 = excluded.rev AND items.gone = 0 RETURNING id`).bind(id, see, rev, now, data, JSON.stringify(chars.map(c => [c.id, c.rev]))),
    ...more.map(m => env.DB.prepare(`INSERT INTO items (id, owner, kind, up, see, rev, seq, changed, gone, data) SELECT ?1, 0, ?2, ?3, ?4, 1, ${SEQ}, ?5, 0, ?6 WHERE EXISTS (SELECT 1 FROM items WHERE id = ?7 AND rev = ?8 AND changed = ?5 AND data ->> 'st' = 'done') ON CONFLICT (id) DO NOTHING`).bind(m.id, m.kind, m.up, m.see, now, m.data, id, rev))]);
    return got[0].results.length > 0;
  };
  /** Both sides at once: what each gives goes to the other. */
  const swap = async (id, d, was) => {
    for (let go = 0; go < 6; go++) {
      const seq = await catchUp(env), there = rows.get(id); if ((there?.rev || 0) !== (was?.rev || 0)) return there?.d.st === 'done' ? there : no('Something changed just now. Look again before you agree.', 409);
      const sides = [d.a, d.b], chars = [], more = []; let n = 0;
      for (const s of sides) if (s.c !== 'dm') { const r = await char(s.c); if (!r || r.owner !== s.o) { await write(id, { ...d, st: 'no', said: `${s.name || 'That character'} isn’t there any more.` }, was); no(`${s.name || 'That character'} isn’t there any more.`, 409); } chars.push(r); }
      for (const [i, s] of sides.entries()) {
        const to = sides[1 - i], r = chars.find(c => c.id === s.c); if (r) { const miss = lacks({ ...r.ch, id: r.id }, s.things, dealsOf(rows, r.id)); if (miss) { const why = `${s.name || 'The other one'} doesn’t have ${miss} any more, so nothing changed hands.`; if (was) await write(id, { ...d, st: 'no', said: why }, was); no(why, 409); } }
        const give = (o, t) => { const pid = `${id}${(n++).toString(36).padStart(2, '0')}`; if (to.c === 'dm') more.push({ id: pid, kind: 'a', up: '', see: to.o ? JSON.stringify([to.o]) : '"none"', data: JSON.stringify(tidy('a', { g: 'dnd', t: 'held', camp: d.camp, from: s.name, note: d.note || '', n: o.n, thing: o, deal: id, at: now })) }); else more.push({ id: pid, kind: 'i', up: d.camp !== 'main' && campOf(rows, d.camp)?.dm ? d.camp : '~', see: to.o ? JSON.stringify([to.o]) : '"none"', data: JSON.stringify(tidy('i', { ...o, to: to.c, from: s.name || 'somebody', note: d.note || '' })) }); return t; };
        for (const t of s.things) { const { id: bag, kit, ...o } = t, x = r && !kit && (r.ch.bag || []).find(y => y.id === bag), p = x?.un && rows.get(bag), real = p && p.kind === 'i' && !p.gone && p.owner === DM && p.d.to === s.c && p.d.real; if (x) Object.assign(o, thingOf(x, t.n)); delete o.id; give(real ? (p.d.known ? { ...real, n: t.n } : { ...o, real }) : o, t); }      // what the DM hasn't told about it yet goes along, unseen
        if (s.cp && to.c !== 'dm') give({ name: 'Coins', cp: s.cp, n: 1 });
      }
      if (await write(id, { ...d, st: 'done' }, was, more, { seq, chars })) return { id, d: { ...d, st: 'done' } };
    }
    no('It’s busy just now. Try again in a moment.', 409);
  };
  const told = r => ({ id: b.id, st: r.d.st });

  if (b.do === 'offer') {
    if (row) return row.gone || !isA(row, 'deal') || ![row.d.a.o, row.d.b.o].includes(me.id) ? no('Try that again.', 409) : told(row);      // pressed twice
    const c = campOf(rows, b.camp); if (!c || !isIn(c, me)) no('You don’t play in that campaign.', 403); const list = crew((await env.DB.prepare(WHO).all()).results, c), at = x => { if (x === 'dm') return { c: 'dm', o: c.dm, name: 'the DM' }; const p = list.find(y => y.id === x); return p ? { c: p.id, o: p.owner, name: (p.owner === me.id || named(me, rows, c) ? p.name || 'No name yet' : p.player) || 'another player' } : no('That character isn’t in this campaign.', 403); };
    if (b.from === b.to) no('Choose somebody else.'); const a = await put(at(b.from), b.things, b.cp, c), d = { g: 'dnd', t: 'deal', camp: c.id, st: 'open', trade: !!b.trade, a, b: { ...at(b.to), things: [], cp: 0 }, note: str(b.note, 300), want: str(b.want, 300) };
    // deals that are over are cleared away after a month, once the things have been taken out
    const old = [...rows.values()].filter(r => r.owner === DM && isA(r, 'deal') && ['done', 'no'].includes(r.d.st) && r.changed < now - 30 * 864e5).slice(0, 20), gone = [], past = []; for (const r of old) { let wait = false; if (r.d.st === 'done') for (const s of [r.d.a, r.d.b]) if (s.c !== 'dm' && (s.things.length || s.cp)) { const k = await char(s.c); wait ||= !!k && owing({ ...k.ch, id: k.id }, [{ id: r.id, d: r.d }]).length > 0; } if (wait) continue; if (r.d.st === 'no') gone.push(r.id); else past.push(r); }
    if (gone.length) await env.DB.prepare(`UPDATE items SET gone = 1, data = '{}', rev = rev + 1, seq = ${SEQ}, changed = ?2 WHERE id IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(gone), now).run();
    // what's done stays in the trade log, as a few words instead of whole things
    const words = s => [...s.things.map(t => `${t.n > 1 ? `${t.n} × ` : ''}${t.name}`), s.cp ? `${s.cp / 100} GP` : ''].filter(Boolean).join(', ').slice(0, 600), short = s => ({ name: s.name, got: words(s) });
    if (past.length) await env.DB.batch(past.map(r => { const c2 = campOf(rows, r.d.camp); return env.DB.prepare(`UPDATE items SET see = ?3, data = ?4, rev = rev + 1, seq = ${SEQ}, changed = ?5 WHERE id = ?1 AND rev = ?2`).bind(r.id, r.rev, c2?.dm > 0 ? JSON.stringify([c2.dm]) : '"none"', JSON.stringify(tidy('a', { g: 'dnd', t: 'past', camp: r.d.camp, trade: r.d.trade, a: short(r.d.a), b: short(r.d.b), note: r.d.note, at: r.d.at || r.changed })), now); }));
    // a gift waits until they take it. The DM, and somebody's own other character, get it at once
    if (!b.trade && (d.b.c === 'dm' || d.a.o === d.b.o)) return told(await swap(b.id, d, null)); let n = 0; for (const r of rows.values()) if (isA(r, 'deal') && ['open', 'back'].includes(r.d.st) && r.d.a.o === me.id) n++; if (n >= 40) no('You have 40 offers open. Take some back first.'); await write(b.id, d, null); return { id: b.id, st: 'open' };
  }
  const d = row && isA(row, 'deal') ? row.d : no('That offer isn’t there any more.', 404), c = campOf(rows, d.camp), is = s => (s.c === 'dm' ? !!c && runs(c, me) : s.o === me.id); if (!is(d.a) && !is(d.b)) no('That offer isn’t there any more.', 404);
  if (!['open', 'back'].includes(d.st)) return b.do === 'agree' || b.do === 'no' ? told(row) : no('That’s over already.', 409);
  if (b.do === 'no') return (await write(row.id, { ...d, st: 'no', said: str(b.said, 300), off: is(d.a) ? 'a' : 'b' }, row)) ? { id: row.id, st: 'no' } : no('Something changed just now. Look again.', 409);
  if (b.do === 'take') { if (!is(d.b) || d.trade || d.st !== 'open') no('It’s not your turn.', 403); return told(await swap(row.id, d, row)); }
  if (b.do === 'answer') { if (!is(d.b) || !d.trade) no('It’s not your turn.', 403); return (await write(row.id, { ...d, st: 'back', b: await put(d.b, b.things, b.cp, c), word: str(b.note, 300) }, row)) ? { id: row.id, st: 'back' } : no('Something changed just now. Look again.', 409); }
  if (b.do === 'agree') { if (!is(d.a) || d.st !== 'back') no('It’s not your turn.', 403); if (Number(b.rev) !== row.rev) no('The other side changed something. Look again before you agree.', 409); return told(await swap(row.id, d, row)); }
  no('Nothing here.', 404);
}
