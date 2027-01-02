// The pop-ups for giving, trading and asking the DM for something. The server does the moving (cloud/exchange.js, its sums are in deals.js); what waits for an answer is in the inbox (asks.js).
import { esc } from '../../../js/shared/text.js';
import { ask, say, styles } from '../../../js/shared/ui.js';
import { cloud } from '../../../js/shared/cloud.js';
import { book, newId } from '../../../js/shared/saved.js';
import { store, bookRules, playing } from '../characters/players.js';
import { cp, cpText, coins } from './coins.js';
import { tables, nameIn, wordsOn, madeOne } from './made.js';
import { library, pickHtml, pickReady, take } from './shops.js';

/** One call to the server that moves something, with everything saved first. Gives its answer, or null after saying what went wrong. */
export async function move(b) {
  if (!cloud.on()) { say('This needs the online save.'); return null; }
  try { await cloud.fresh(0); await book.fresh(0); const r = await cloud.call('POST', '/x', b); await book.fresh(0); return r; } catch (e) { await book.fresh(0); say(e.status ? e.message : 'No connection, so nothing changed hands. Try again when you’re online.'); return null; }
}
/** What a character has to give: its inventory and its starting gear. */
export function ownThings(R, ch) {
  const s = R.resolve(playing(ch)); return { gp: s.gp, list: [...(ch.bag || []).map(x => ({ id: x.id, name: x.n, n: x.q, kind: x.k || '', un: !!x.un })), ...s.items.map(i => ({ id: `kit ${i.n}`, kit: true, name: i.n, n: i.q, kind: i.w ? 'weapon' : i.a ? (i.a.kind === 'shield' ? 'shield' : 'armor') : '', gp: i.gp || 0 }))] };
}
/** A list to tick from, with how many, and coins. */
const ticks = (own, on = []) => `<div class="gv-list">${own.list.map((t, i) => `<div class="gv-row"><label class="tick"><input type="checkbox" name="t" value="${i}" ${on.includes(t.id) ? 'checked' : ''}> ${esc(t.name)}</label>${t.n > 1 ? `<label>How many <input type="number" name="q${i}" min="1" max="${t.n}" value="${on.includes(t.id) ? 1 : t.n}"></label>` : ''}</div>`).join('') || '<p class="hint">Nothing in the inventory.</p>'}</div><label class="gv-gp">Gold, in GP <input type="number" name="gp" min="0" step="any" value="0"></label><p class="hint">There’s ${coins(own.gp)}.</p>`;
const ticked = (f, own) => ({ cp: cp(Math.max(0, Number(f.get('gp')) || 0)), things: f.getAll('t').map(i => { const t = own.list[i], n = Math.max(1, Math.min(t.n, Math.round(Number(f.get(`q${i}`)) || 1))); return t.kit ? { kit: true, name: t.name, n, kind: t.kind, gp: t.gp } : { id: t.id, n }; }) });
const enough = (form, own) => form.addEventListener('submit', e => { const f = new FormData(form), x = ticked(f, own); if (!x.things.length && !x.cp) { e.preventDefault(); say('Tick what you give, or fill in some gold.'); } else if (x.cp > cp(own.gp)) { e.preventDefault(); say(`There’s only ${coins(own.gp)}.`); } });
/** The things in a deal, in words. */
export const listed = s => [...(s.things || []).map(t => `${t.n > 1 ? `${t.n} × ` : ''}${t.name}`), s.cp && cpText(s.cp)].filter(Boolean).join(', ') || 'nothing';

/** Give something away, or offer a trade. id: what's ticked already. True if something was sent. */
export async function giveFrom(ch, id = '') {
  await styles(); const R = await bookRules(() => {}), T = tables().filter(t => t.people.some(p => p.id === ch.id)); if (!T.length) { await ask('Give or trade', '<p>This character doesn’t play in a campaign yet. Once it does, you can give things to the others in it and trade with them.</p>', { yes: '' }); return false; }
  const own = ownThings(R, ch), to = T.flatMap(t => [...t.people.filter(p => p.id !== ch.id).map(p => [`${t.camp} ${p.id}`, nameIn(p), t]), ...(t.runs ? [] : [[`${t.camp} dm`, 'The DM', t]])]), on = id ? [id] : [];
  if (!to.length) { await ask('Give or trade', '<p>Nobody else plays in this campaign yet.</p>', { yes: '' }); return false; }
  const f = await ask('Give or trade', `<label>With whom <select name="to">${T.length > 1 ? T.map(t => `<optgroup label="${esc(t.name)}">${to.filter(o => o[2] === t).map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}</optgroup>`).join('') : to.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}</select></label>
    <fieldset><legend>What you give</legend>${ticks(own, on)}</fieldset>
    <fieldset class="gv-how"><legend>How</legend><label class="tick"><input type="radio" name="how" value="give" checked> Give it. It’s theirs when they take it.</label><label class="tick"><input type="radio" name="how" value="trade"> Trade it. They say what you get, and nothing moves until you both agree.</label><label data-want hidden>What you’d like for it <input name="want" maxlength="300" placeholder="Your spare rope, or 5 GP"></label></fieldset>
    <label>A word with it <input name="note" maxlength="300"></label>`, { wide: true, yes: 'Send it', ready: form => { enough(form, own); form.addEventListener('change', () => { form.querySelector('[data-want]').hidden = form.elements.how.value !== 'trade'; }); form.querySelector('.gv-list :checked')?.scrollIntoView({ block: 'nearest' }); } });
  if (!f) return false; const [camp, who] = String(f.get('to')).split(' '), x = ticked(f, own), trade = f.get('how') === 'trade', name = to.find(o => o[0] === f.get('to'))[1], r = await move({ do: 'offer', id: newId(), camp, from: ch.id, to: who, trade, note: String(f.get('note')).trim(), want: trade ? String(f.get('want')).trim() : '', ...x }); if (!r) return false;
  say(trade ? `Offered to ${name}. You get their answer in your inbox.` : r.st === 'done' ? `${name} has it now.` : `Offered to ${name}. They can take it or say no, and you still have it until then.`); return true;
}
/** The DM offers somebody a trade: something from the library or coins, for something of theirs. */
export async function dmTrade(DB, camp) {
  const T = tables().filter(t => t.runs && t.people.length), to = T.flatMap(t => t.people.map(p => [`${t.camp} ${p.id}`, `${nameIn(p)}${T.length > 1 ? `, in ${t.name}` : ''}`])); if (!to.length) { say('Nobody plays in your campaigns yet.'); return false; } let x = null;
  const f = await ask('Offer somebody a trade', `<label>To <select name="to">${to.sort((a, b) => b[0].startsWith(camp) - a[0].startsWith(camp)).map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}</select></label><p class="gv-what" role="status">Choose a thing below, or only give gold.</p><div class="row2"><label>How many <input type="number" name="n" min="1" max="999" value="1"></label><label>Gold with it, in GP <input type="number" name="gp" min="0" step="any" value="0"></label></div><label>What you’d like for it <input name="want" maxlength="300" placeholder="The silver key"></label><label>A word with it <input name="note" maxlength="300" placeholder="The merchant leans over the counter"></label>${pickHtml('Find the thing')}`, { wide: true, yes: 'Offer it', ready: form => {
    form.querySelector('[data-own]').remove(); pickReady(DB, form, y => { x = y; form.querySelector('.gv-what').innerHTML = `<b>${esc(y.name)}</b>`; }); form.addEventListener('submit', e => { if (!x && !(Number(form.elements.gp.value) > 0)) { e.preventDefault(); say('Choose what you offer.'); } }); } });
  if (!f) return false; const [c, who] = String(f.get('to')).split(' '); const r = await move({ do: 'offer', id: newId(), camp: c, from: 'dm', to: who, trade: true, things: x ? [{ ...x, n: Number(f.get('n')) || 1 }] : [], cp: cp(f.get('gp')), want: String(f.get('want')).trim(), note: String(f.get('note')).trim() }); if (r) say('Offered. You get the answer in your inbox.'); return !!r;
}
/** What somebody gives back for an offer. */
export async function answerDeal(DB, row) {
  await styles(); const d = row.d, head = `<p><b>${esc(d.a.name)}</b> offers you <b>${esc(listed(d.a))}</b>.${d.want ? ` They’d like: “${esc(d.want)}”` : ''}</p>${d.note ? `<p class="hint">“${esc(d.note)}”</p>` : ''}`, end = '<label>A word with it <input name="note" maxlength="300"></label><p class="hint">Nothing moves yet. First they have to agree to it.</p>'; let b;
  if (d.b.c === 'dm') {
    let x = null; const f = await ask('What they get for it', `${head}<p class="gv-what" role="status">Choose a thing below, or only give gold.</p><div class="row2"><label>How many <input type="number" name="n" min="1" max="999" value="1"></label><label>Gold, in GP <input type="number" name="gp" min="0" step="any" value="0"></label></div>${end}${pickHtml('Find the thing')}`, { wide: true, yes: 'Answer', ready: form => { form.querySelector('[data-own]').remove(); pickReady(DB, form, y => { x = y; form.querySelector('.gv-what').innerHTML = `<b>${esc(y.name)}</b>`; }); form.addEventListener('submit', e => { if (!x && !(Number(form.elements.gp.value) > 0)) { e.preventDefault(); say('Choose what you give for it.'); } }); } });
    if (!f) return false; b = { things: x ? [{ ...x, n: Number(f.get('n')) || 1 }] : [], cp: cp(f.get('gp')), note: f.get('note') };
  } else {
    const ch = store.get(d.b.c); if (!ch) { say('That character isn’t on this device yet. Try again in a moment.'); return false; } const own = ownThings(await bookRules(() => {}), ch), f = await ask('What they get for it', `${head}<fieldset><legend>What ${esc(ch.name || 'your character')} gives</legend>${ticks(own)}</fieldset>${end}`, { wide: true, yes: 'Answer', ready: form => enough(form, own) }); if (!f) return false; b = { ...ticked(f, own), note: f.get('note') };
  }
  const r = await move({ do: 'answer', id: row.id, ...b, note: String(b.note || '').trim() }); if (r) say(`${d.a.name} hears what you give for it.`); return !!r;
}

/** Ask whoever runs the campaign for an item: a made one or one from the books. x: { name, made }, or { name, shop: { id, name, x } } to buy it: x is the line of that shop's stock. */
export async function askFor(DB, x) {
  await styles(); const L = await library(DB), row = (x.made && L.rows.find(r => r.e.o.made === x.made)) || L.find(x.name), T = tables().filter(t => !t.runs).flatMap(t => t.people.filter(p => p.mine).map(p => [`${t.camp} ${p.id}`, `${p.name || 'No name yet'}, in ${t.name}`, t])); const sh = x.shop, name = sh ? x.name : row?.e.n; if (!row && !sh) { say('That isn’t in Items any more.'); return false; }
  if (!T.length) { await ask(`Ask for ${name}`, '<p>You need a character in a campaign first. Then you can ask its DM.</p>', { yes: '' }); return false; }
  const R = sh && await bookRules(() => {}), purse = () => { const ch = store.get(T[0][0].split(' ')[1]); try { return ch && T.length === 1 ? ` ${esc(ch.name || 'Your character')} has ${coins(ownThings(R, ch).gp)}.` : ''; } catch { return ''; } }, f = await ask(sh ? `Buy ${name}` : `Ask for ${name}`, `${sh ? `<p>${sh.x.gp ? `<b>${coins(sh.x.gp)}</b> each` : 'It has no price yet'}${sh.x.n ? `, ${sh.x.n} left` : ''}.${purse()}</p>` : ''}<label>For <select name="for">${T.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}</select></label><label>How many <input type="number" name="n" min="1" max="${sh?.x.n || 99}" value="1"></label><label>A line for the DM, if you like <textarea name="note" rows="3" maxlength="500" placeholder="${sh ? 'Would they take less for it?' : 'I’d love to find this in the old lighthouse.'}"></textarea></label><p class="hint">${sh ? 'The DM sells it to you. Only then does the price come off your gold.' : 'Only the DM sees this. You get the answer in your inbox, in the Story.'}</p>`, { yes: sh ? 'Ask to buy it' : 'Ask' }); if (!f) return false;
  const [camp, to] = String(f.get('for')).split(' '), t = T.find(o => o[0] === f.get('for'))[2], thing = row && !(sh && row.e.o.made) ? take(row) : { name, kind: sh.x.kind || '', rarity: sh.x.rarity || '', gp: sh.x.gp || 0, ...(sh.x.d ? { d: sh.x.d } : {}) }, w = thing.m?.wr && wordsOn(thing.m.wr), made = row?.e.o.made && madeOne(row.e.o.made);
  if (w?.mine && t.dm && !w.see.includes(t.dm)) book.put([{ id: w.id, see: [...w.see, t.dm], d: {} }], { undo: false });      // whoever decides about it can read it in full
  book.put([{ id: newId(), kind: 'a', up: '~', see: [t.dm], d: { g: 'dnd', t: 'ask', camp, for: to, name, made: made ? made.id : '', ...(sh ? { shop: sh.id, from: sh.name, gp: sh.x.gp || 0 } : {}), n: Math.max(1, Math.min(99, Math.round(Number(f.get('n'))) || 1)), note: String(f.get('note')).trim(), thing } }], { undo: false }); say('Asked. The DM finds it in their inbox.'); return true;
}
