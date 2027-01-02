// What lands in the inbox (js/story/inbox.js) for D&D: a player asks the DM for an item, somebody offers a trade, and what was given to the DM.
//   t 'ask'    { camp, for, made, name, n, note, thing }   a player's, and only whoever runs that campaign is sent it
//   t 'reply'  { to, ok, said, name }   the answer, only for who asked. Cleared away by its writer once the question is gone
//   t 'deal', t 'held', t 'past'   only the server writes these (cloud/exchange.js). held: something given to the DM, { camp, from, n, thing, note }
import { esc } from '../../../js/shared/text.js';
import { ask, say } from '../../../js/shared/ui.js';
import { cloud } from '../../../js/shared/cloud.js';
import { book, newId } from '../../../js/shared/saved.js';
import { inboxKind, inboxTop } from '../../../js/story/inbox.js';
import { addPage } from '../../../js/story/morepages.js';
import { md } from '../characters/builder.js';
import { reveal } from '../characters/bag.js';
import { library, take, sendItem } from './shops.js';
import { makeItem } from './maker.js';
import { coins, cp } from './coins.js';
import { tables, nameIn, numbers, madeMore, madeOne } from './made.js';
import { answerDeal, dmTrade, listed, move } from './trade.js';

const DAYS = 3 * 864e5, of = t => book.all('a').filter(i => i.d.g === 'dnd' && i.d.t === t), runs = camp => tables().find(t => t.camp === camp && t.runs), at = camp => tables().find(t => t.camp === camp), main = S => S.camp || 'main';
/** A thing in full: what it is, its numbers, its text, its picture and its writing. */
export const inFull = (x, langs = null) => `<details class="in-thing"><summary><b>${x.n > 1 ? `${x.n} × ` : ''}${esc(x.name)}</b> <small>${esc([x.kind, x.rarity].filter(Boolean).join(', '))}</small></summary><div class="it-body">${md(numbers(x.m))}${x.d ? md(x.d) : x.un ? '<p class="hint">Nobody knows yet what it is.</p>' : '<p class="hint">It’s in the book, under Items.</p>'}${madeMore(x.m, langs)}</div></details>`;
const side = s => `${(s.things || []).map(t => inFull(t)).join('')}${s.cp ? `<p><b>${esc(listed({ cp: s.cp }))}</b></p>` : ''}`, quote = (t, who = '') => (t ? `<p class="in-says">“${esc(t)}”${who ? ` <small>${esc(who)}</small>` : ''}</p>` : '');
const replyTo = i => of('reply').find(r => r.d.to === i.id && !book.mine(r) && (r.owner === 0 || r.owner === at(i.d.camp)?.dm)), mineTo = i => of('reply').find(r => r.d.to === i.id && book.mine(r));
const go = (S, camp) => { if (main(S) !== camp) S.setCamp(camp === 'main' ? '' : camp); };

/** A player buys something from a shop: the price the shop has now, which the DM can still change, comes off their gold, and there's one less on the shelf. */
async function sell(S, i, to, answer) {
  const d = i.d, line = () => book.get(d.shop)?.d.shop?.stock.find(x => x.name === d.name && !x.out), now = line(), each = now ? now.gp || 0 : d.gp || 0, n = Math.max(1, now?.n ? Math.min(now.n, d.n) : d.n); if (!now) say('The shop doesn’t have it any more. You can still sell it.');
  const f = await ask(`Sell ${n > 1 ? `${n} × ` : ''}${d.name}?`, `<p>It goes to <b>${esc(nameIn(to))}</b>${n < d.n ? `. They asked for ${d.n}, and there ${n === 1 ? 'is' : 'are'} only ${n} left` : ''}.</p><label>They pay, in GP each <input name="each" type="number" min="0" step="any" value="${each}"></label><label>A line with it, if you like <input name="said" maxlength="300"></label>`, { yes: 'Sell it' }); if (!f || mineTo(book.get(i.id) || i)) return;
  const L = await library(S.DB), row = (d.made && L.rows.find(r => r.e.o.made === d.made)) || L.find(d.name), x = now ? { ...(row ? take(row) : {}), ...(({ n: left, hid, out, ...rest }) => rest)(now), d: row && !row.e.o.dm && !row.e.o.made ? '' : now.d || row?.e.o.d || '' } : row ? { ...take(row), d: row.e.o.made || row.e.o.dm ? row.e.o.d : '' } : d.thing, paid = cp(Math.max(0, Number(f.get('each')) || 0)) * n / 100, said = String(f.get('said')).trim();
  book.put([{ id: `${i.id}gv`, kind: 'i', up: book.me() === 0 ? '~' : d.camp, see: [i.owner], d: { ...x, to: to.id, n, from: d.from || 'a shop', paid, note: said } }], { undo: false }); answer({ ok: true, said, name: x.name });
  const b = book.get(d.shop), at1 = b?.d.shop?.stock.findIndex(s => s.name === d.name && !s.out) ?? -1; if (at1 >= 0 && b.d.shop.stock[at1].n) { const shop = structuredClone(b.d.shop), s = shop.stock[at1]; s.n = Math.max(0, s.n - n); if (!s.n) s.out = true; book.put([{ id: b.id, d: { shop } }]); } say(`${nameIn(to)} gets ${n > 1 ? `${n} × ` : ''}${x.name}${paid ? ` for ${coins(paid)}` : ''}.`);
}
// ---- a player asks for an item
inboxKind('ask', {
  list: () => of('ask').flatMap(i => {
    const d = i.d, n = d.n > 1 ? `${d.n} × ` : '';
    if (!book.mine(i)) { const t = runs(d.camp), p = t?.people.find(x => x.id === d.for && x.owner === i.owner); return !p || mineTo(i) ? [] : [{ id: i.id, at: i.changed, wait: true, title: d.shop ? `${nameIn(p)} wants to buy ${n}${d.name}` : `${nameIn(p)} asks for ${n}${d.name}`, body: `<p class="hint">In ${esc(t.name)}${d.shop ? `, from ${esc(d.from)}` : ''}${d.made ? `. Made by ${esc(madeOne(d.made)?.owner === i.owner ? 'this player' : 'somebody else')}` : ''}</p>${quote(d.note)}${inFull({ ...d.thing, n: d.n })}`, acts: d.shop ? [['give', 'Sell it', true], ['no', 'No']] : [['give', 'Give it', true], ['change', 'Give it with a change'], ['no', 'No']] }]; }
    const r = replyTo(i); return [r ? { id: i.id, at: r.changed, wait: true, title: r.d.ok ? `You get ${n}${r.d.name || d.name}` : `Not this time: ${d.name}`, body: `<p>${r.d.ok ? 'It’s in the inventory, or on its way there.' : 'The DM said no.'}</p>${quote(r.d.said, 'the DM')}`, acts: [['ok', 'All right', true]] } : { id: i.id, at: i.changed, title: `You asked for ${n}${d.name}`, body: `<p class="hint">In ${esc(at(d.camp)?.name || 'a campaign')}. The DM hasn’t answered yet.</p>${quote(d.note)}`, acts: [['back', 'Take it back']] }];
  }),
  async act(id, k, S) {
    const i = book.get(id); if (!i) return; const d = i.d, t = runs(d.camp); if (k === 'ok' || k === 'back') return book.remove(id, { undo: false }); const to = t?.people.find(p => p.id === d.for && p.owner === i.owner); if (!to || mineTo(i)) return say('That’s been answered already.');
    const answer = more => book.put([{ id: newId(), kind: 'a', up: '~', see: [i.owner], d: { g: 'dnd', t: 'reply', to: id, name: d.name, ...more } }], { undo: false });
    if (k === 'no') { const f = await ask(`No to ${d.name}`, '<label>A line with it, if you like <input name="said" maxlength="300" placeholder="Not yet. Ask me again in the next city." autofocus></label>', { yes: 'Say no' }); if (f) { answer({ ok: false, said: String(f.get('said')).trim() }); say(`${nameIn(to)} hears it’s a no.`); } return; }
    if (d.shop) return sell(S, i, to, answer);
    const L = await library(S.DB); let row = (d.made && L.rows.find(r => r.e.o.made === d.made)) || L.find(d.name), said = '';
    if (k === 'change') { if (!row) return say('It isn’t in Items any more, so it can’t be changed. You can still give it as it is.'); const made = await makeItem(S.DB, { camp: d.camp, row, quiet: true }); if (!made) return; row = (await library(S.DB)).rows.find(r => r.e.o.made === made); if (!row) return; }
    const f = await ask(`Give ${d.n > 1 ? `${d.n} × ` : ''}${row?.e.n || d.name}?`, `<p>It goes to <b>${esc(nameIn(to))}</b>.</p><label>A line with it, if you like <input name="said" maxlength="300" value="${esc(k === 'change' && row ? `It’s called ${row.e.n} now.` : '')}"></label>`, { yes: 'Give it' }); if (!f) return; said = String(f.get('said')).trim(); if (mineTo(book.get(id) || i)) return;
    const x = row ? { ...take(row), d: row.e.o.made || row.e.o.dm ? row.e.o.d : '' } : d.thing;
    // the parcel's number comes from the question's, so two presses or two devices can never send it twice
    book.put([{ id: `${id}gv`, kind: 'i', up: book.me() === 0 ? '~' : d.camp, see: [i.owner], d: { ...x, to: to.id, n: d.n, from: 'the DM', note: said } }], { undo: false }); answer({ ok: true, said, name: x.name }); say(`${nameIn(to)} gets ${x.name}.`);
  },
});

// ---- trades, and what was given
inboxKind('deal', {
  list: () => of('deal').filter(i => i.owner === 0).flatMap(i => {
    const d = i.d, me = book.me(), is = s => (s.c === 'dm' ? !!runs(d.camp) && s.o === me : s.o === me && me > 0), a = is(d.a), b = is(d.b), old = Date.now() - (d.at || 0) > DAYS, one = { id: i.id, at: d.at }; if (!a && !b) return [];
    const what = (x, y) => `<div class="in-swap"><div><h4>You give</h4>${side(x) || '<p class="hint">Not said yet</p>'}</div><div><h4>You get</h4>${side(y) || '<p class="hint">Not said yet</p>'}</div></div>`, A = d.a.name, B = d.b.name;
    if (d.st === 'open' && !d.trade) return [b ? { ...one, wait: true, title: `${A} wants to give you ${listed(d.a)}`, body: `${side(d.a)}${quote(d.note, A)}`, acts: [['take', 'Take it', true], ['no', 'No, thanks']] } : { ...one, title: `You offered ${B} ${listed(d.a)}`, body: `${side(d.a)}<p class="hint">It’s a gift. They haven’t taken it yet, so you still have it.</p>`, acts: [['no', 'Take the offer back']] }];
    if (d.st === 'open') return [b ? { ...one, wait: true, title: `${A} offers you a trade`, body: `${side(d.a)}${d.want ? `<p>They’d like: “${esc(d.want)}”</p>` : ''}${quote(d.note, A)}`, acts: [['answer', 'Choose what you give for it', true], ['no', 'No, thanks']] } : { ...one, title: `You offered ${B} a trade`, body: `${side(d.a)}<p class="hint">They haven’t answered yet. You still have it.</p>`, acts: [['no', 'Take the offer back']] }];
    if (d.st === 'back') return [a ? { ...one, wait: true, title: `${B} answered your offer`, body: `${what(d.a, d.b)}${quote(d.word, B)}`, acts: [['agree', 'Agree and trade', true], ['no', 'No, thanks']] } : { ...one, title: `You answered ${A}’s offer`, body: `${what(d.b, d.a)}<p class="hint">It’s up to them now. Nothing has moved.</p>`, acts: [['answer', 'Change what you give'], ['no', 'Call it off']] }];
    if (old || (d.st === 'done' && !d.trade && d.b.c === 'dm' && b)) return []; if (d.st === 'done') return [{ ...one, title: d.trade ? `You traded with ${a ? B : A}` : a ? `You gave ${listed(d.a)} to ${B}` : `${A} gave you ${listed(d.a)}`, body: `${d.trade ? what(a ? d.a : d.b, a ? d.b : d.a) : ''}${quote(d.note, d.trade ? '' : A)}` }];
    if (!d.trade) return [{ ...one, title: d.off === 'a' ? (a ? `You took back ${listed(d.a)}` : `${A} took the gift back`) : d.off === 'b' ? (a ? `${B} said no thanks to ${listed(d.a)}` : `You said no thanks to ${listed(d.a)}`) : `The gift to ${a ? B : 'you'} didn’t go through`, body: `<p>${a ? 'You' : esc(A)} still ${a ? 'have' : 'has'} it, unless it went somewhere else.</p>${quote(d.said)}` }];
    return d.trade ? [{ ...one, title: `The trade with ${a ? B : A} is off`, body: `<p>${d.off ? ((d.off === 'a') === a ? 'You called it off.' : 'They said no.') : 'Nothing changed hands.'}</p>${quote(d.said)}` }] : [];
  }),
  async act(id, k, S) {
    const i = book.get(id); if (!i) return; if (k === 'answer') return answerDeal(S.DB, i); const r = await move({ do: k, id, rev: i.rev }); if (r && !i.d.trade) say(k === 'take' ? `${listed(i.d.a)}: it’s on its way into the inventory.` : 'They keep it.'); else if (r) say(r.st === 'done' ? 'Done. Everything is with its new owner.' : 'It’s off. Everybody keeps what they have.');
  },
});

// ---- what players gave the DM
inboxKind('held', {
  list: () => of('held').filter(i => i.owner === 0 && runs(i.d.camp)).map(i => ({ id: i.id, at: i.d.at, wait: true, title: `${i.d.from} gave you ${i.d.n > 1 ? `${i.d.n} × ` : ''}${i.d.thing?.name}`, body: `<p class="hint">In ${esc(at(i.d.camp).name)}</p>${quote(i.d.note, i.d.from)}${inFull({ ...i.d.thing, n: i.d.n })}${i.d.thing?.real ? `<p>It’s really <b>${esc(i.d.thing.real.name)}</b>.</p>` : ''}`, acts: [['send', 'Send it to somebody', true], ['pot', 'Into the party’s treasure'], ['clear', 'Clear it away']] })),
  async act(id, k, S) {
    const i = book.get(id); if (!i) return; const d = i.d, x = { ...(d.thing.real || d.thing) }; let left = 0; go(S, d.camp);
    if (k === 'send') { const n = await sendItem(S, { ...x, name: x.name }, { left: d.n, from: d.from }); if (!n) return; left = d.n - n; }
    if (k === 'pot') { const b = S.partyBubble(); if (!b) return say('This campaign has no party bubble yet. Add one on the Party page first.'); const p = { cp: 0, items: [], log: [], ...b.d.purse }; S.put({ id: b.id, d: { purse: { ...p, items: [...p.items, { n: x.name, q: d.n, note: `from ${d.from}`.slice(0, 200) }] } } }); say(`${x.name} is in the party’s treasure.`); }
    if (k === 'clear' && !await ask(`Clear ${x.name} away?`, '<p>It’s gone from the game then.</p>', { yes: 'Clear it away', danger: true })) return;
    if (left > 0) { if (book.me() === 0) book.put([{ id, d: { n: left } }], { undo: false }); else say(`There ${left === 1 ? 'is' : 'are'} still ${left} left.`); return; } if (book.me() === 0) book.remove(id, { undo: false }); else await move({ do: 'clear', id });
  },
});
// ---- what somebody who runs a campaign as a player handed out without saying what it is (the site's DM has those on the Party page)
inboxKind('odd', {
  list: () => (book.me() === 0 ? [] : book.all('i').filter(i => book.mine(i) && i.up && i.up !== '~' && i.d.real && !i.d.known).map(i => ({ id: i.id, at: i.changed, title: `${i.d.name} is really ${i.d.real.name}`, body: `<p class="hint">${esc(nameIn(at(i.up)?.people.find(p => p.id === i.d.to) || {}))} has it, and doesn’t know.</p>`, acts: [['tell', 'Tell them what it is']] }))),
  act: id => reveal(id),
});
inboxTop({ name: 'Offer somebody a trade', show: () => tables().some(t => t.runs && t.people.length), act: S => dmTrade(S.DB, main(S)) });
inboxTop({ name: 'Trade log', show: () => tables().some(t => t.runs), act: () => { location.hash = '#/story/trades'; } });

// ---- the trade log (#/story/trades), for whoever runs the campaign: what changed hands between whom, and what's on offer now
//   t 'past'   a deal from more than a month ago, which the server cut down to words: { camp, trade, a: { name, got }, b, note, at }
const ENDS = { done: '', open: 'On offer', back: 'On offer', no: 'Called off' }, when = t => (t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
export const tradeLog = camp => [...of('deal').filter(i => i.owner === 0 && i.d.camp === camp).map(i => ({ id: i.id, at: i.d.at || i.changed, trade: i.d.trade, st: i.d.st, off: i.d.off || '', a: [i.d.a.name, listed(i.d.a)], b: [i.d.b.name, i.d.trade && i.d.st !== 'open' ? listed(i.d.b) : ''], note: i.d.note || '' })), ...of('past').filter(i => i.owner === 0 && i.d.camp === camp).map(i => ({ id: i.id, at: i.d.at, trade: i.d.trade, st: 'done', a: [i.d.a?.name, i.d.a?.got], b: [i.d.b?.name, i.d.trade ? i.d.b?.got : ''], note: i.d.note || '' }))].sort((x, y) => (y.at || 0) - (x.at || 0));
addPage({ id: 'trades', name: 'Trade log', icon: 'list', quiet: true, count: () => 0, show: S => !!runs(main(S)), view(S, host) {
  let was = ''; const draw = () => {
    const l = tradeLog(main(S)), now = JSON.stringify(l); if (now === was) return; was = now; const name = n => esc(n === 'the DM' ? 'You' : n || 'Somebody');
    host.innerHTML = `<div class="inbox"><p class="lede small">Everything your players gave each other, gave you or traded in ${esc(at(main(S))?.name || 'this campaign')}. Only you see this.</p><p><a class="btn small" href="#/story/inbox">Inbox</a></p>${l.length ? `<div class="tr-wrap"><table class="tr-log"><thead><tr><th>When</th><th>From</th><th>What</th><th>To</th><th>For</th></tr></thead><tbody>${l.map(x => `<tr class="${x.st === 'done' ? '' : 'off'}" data-id="${esc(x.id)}"><td>${when(x.at)}</td><td>${name(x.a[0])}</td><td>${esc(x.a[1])}${x.note ? `<br><small>“${esc(x.note)}”</small>` : ''}</td><td>${name(x.b[0])}</td><td>${[x.trade ? esc(x.b[1]) : 'A gift', ENDS[x.st] && `<small>${x.off === 'b' ? 'They said no' : x.off === 'a' ? 'Taken back' : ENDS[x.st]}</small>`].filter(Boolean).join('<br>')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Nobody has given or traded anything yet.</p>'}</div>`;
  };
  draw(); return { refresh: draw, busy: () => false, end() {} };
} });

// answers to questions that are gone
let tidying = 0; const sweep = () => { clearTimeout(tidying); tidying = setTimeout(() => { if (!book.loading || book.seq < 0) return; const gone = of('reply').filter(r => book.mine(r) && !r.dirty && !book.get(r.d.to)); if (gone.length) book.remove(gone.map(r => r.id), { undo: false }); }, 1500); };
if (typeof document !== 'undefined') book.listen(why => { if (why === 'there') sweep(); });
