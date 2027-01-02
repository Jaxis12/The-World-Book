// Group analysis (#/story/middle; the code calls it the middle of the table): anybody in a campaign puts a thing or a note there, and everybody in it sees it lie there while its owner keeps it.
// All items of kind 'a' with see 'all', which for these means: everybody in d.camp, and only from somebody in it (MIDDLE in js/shared/savedrules.js).
//   t 'mid'   { camp, by: the character ('' for the DM), item: its id in the bag, n, k, q, r, d, un, m, text }   the thing as it looks to its owner. Never the words on it: m.wr only points at them
//   t 'say'   { camp, on, text, aloud, got }   a remark under it. aloud: the words themselves, read out by somebody who can. got: with `see` naming people, what a check told only them
//   t 'chk'   { camp, on, skill, done }   a check the DM asks for. Only the DM's count
//   t 'dc'    { on: the check, n }   its number, which never leaves the DM
// Who can read the words is settled in made.js: whoever plays here and knows the language. After a check the DM's page adds those who made it (POST /x, do: 'readers').
import { itemArt } from './itemart.js';
import { esc } from '../../../js/shared/text.js';
import { ask, say, icon } from '../../../js/shared/ui.js';
import { cloud } from '../../../js/shared/cloud.js';
import { book, newId } from '../../../js/shared/saved.js';
import { addPage } from '../../../js/story/morepages.js';
import { md } from '../characters/builder.js';
import { store, bookRules, playing } from '../characters/players.js';
import { library, pickHtml, pickReady } from './shops.js';
import { tables, nameIn, numbers, madeMore, wordsOn, settle } from './made.js';
import { move } from './trade.js';

const G = 'dnd', of = t => book.all('a').filter(i => i.d.g === G && i.d.t === t), row = (t, d, see = 'all', id = newId()) => ({ id, kind: 'a', up: '~', see, d: { g: G, t, ...d } }), put = (...l) => book.put(l, { undo: false });
const here = camp => tables().find(t => t.camp === camp), isDm = (i, t) => i.owner === 0 || i.owner === t.dm, newest = (a, b) => (b.changed || 0) - (a.changed || 0), oldest = (a, b) => (a.changed || 0) - (b.changed || 0);
/** What lies in the middle of one campaign. */
export const lying = camp => of('mid').filter(i => i.d.camp === camp).sort(newest);
const facts = x => ({ n: x.n, k: x.k || '', q: x.q || 1, r: x.r || '', d: x.d || '', ...(x.un ? { un: true } : {}), ...(x.m ? { m: x.m } : {}) });

/** Puts something out of a character's bag in the middle. It stays in the bag. */
export async function putDown(ch, x) {
  const T = tables().filter(t => t.people.some(p => p.id === ch.id)); if (!T.length) { await ask('Group analysis', '<p>This character doesn’t play in a campaign yet. Once it does, you can put things up for the others to look at.</p>', { yes: '' }); return false; }
  const had = of('mid').find(i => book.mine(i) && i.d.item === x.id && i.d.by === ch.id), f = await ask(`Put ${x.n} up for group analysis?`, `<p>Everybody in the campaign can look at it. ${esc(ch.name || 'Your character')} keeps it.</p>${T.length > 1 ? `<label>In <select name="camp">${T.map(t => `<option value="${esc(t.camp)}">${esc(t.name)}</option>`).join('')}</select></label>` : ''}<label>A word with it <input name="text" maxlength="500" placeholder="Can anybody read this?" autofocus></label>`, { yes: 'Put it there' }); if (!f) return false;
  put(row('mid', { camp: T.length > 1 ? String(f.get('camp')) : T[0].camp, by: ch.id, item: x.id, ...facts(x), text: String(f.get('text')).trim() }, 'all', had?.id)); settle().catch(() => {}); say(`${x.n} is up for group analysis.`, 'Go and look', () => { location.hash = '#/story/middle'; }); return true;
}

export function middleView(S, host) {
  let was = '', R = null, sending = false; const camp = S.camp || 'main'; bookRules(() => {}).then(r => { R = r; if (host.isConnected) draw(); });
  const by = (i, t) => { if (isDm(i, t) && !t.people.some(p => p.id === i.d.by && p.owner === i.owner)) return book.mine(i) ? 'you' : 'the DM'; const p = t.people.find(x => x.owner === i.owner && (!i.d.by || x.id === i.d.by)) || t.people.find(x => x.owner === i.owner); return book.mine(i) ? 'you' : p ? nameIn(p) : 'another player'; };
  /** How good your characters here are at it. */
  const mine = (t, skill) => (R ? t.people.filter(p => p.mine && p.owner > 0).flatMap(p => { const ch = store.get(p.id); try { const v = R.resolve(playing(ch)).skills.find(k => k.n === skill)?.v; return v === undefined ? [] : [`${ch.name || 'Your character'} has ${v < 0 ? '−' : '+'}${Math.abs(v)}`]; } catch { return []; } }).join(', ') : '');
  function card(i, t) {
    const d = i.d, w = d.m?.wr && wordsOn(d.m.wr), says = of('say').filter(x => x.d.on === i.id && (!x.d.got || isDm(x, t) || book.mine(x))).sort(oldest), chks = of('chk').filter(x => x.d.on === i.id && isDm(x, t)).sort(oldest), own = book.mine(i);
    const line = x => `<li class="${x.d.aloud ? 'aloud' : x.d.got ? 'got' : ''}"><b>${x.d.got ? (book.mine(x) ? 'What they found out' : 'What you found out') : x.d.aloud ? `${esc(cap(by(x, t)))} read${book.mine(x) ? '' : 's'} it out` : esc(cap(by(x, t)))}</b> ${x.d.aloud || x.d.got ? md(x.d.text) : esc(x.d.text)}${book.mine(x) || t.runs ? ` <button type="button" class="linklike" data-un="${x.id}" aria-label="Take away what ${esc(by(x, t))} said">Take away</button>` : ''}</li>`;
    const check = x => `<div class="mid-chk${x.d.done ? ' done' : ''}"><p>${icon('key')} <b>${esc(x.d.skill)} check</b>${t.runs ? ` against ${esc(of('dc').find(n => n.d.on === x.id)?.d.n ?? 'no number')}` : x.d.done ? '' : `. ${esc(mine(t, x.d.skill) || 'Roll it at the table')}.`} ${x.d.done ? '<small>Done</small>' : ''}</p>${t.runs ? `<p>${x.d.done ? '' : `<button type="button" class="btn small primary" data-made="${x.id}">Who made it?</button> `}<button type="button" class="linklike" data-un="${x.id}">Take away</button></p>` : ''}</div>`;
    return `<article class="card mid-one" data-id="${i.id}"><h3>${d.n ? `${itemArt({ n: d.n, kind: d.k, rarity: d.r })}${d.q > 1 ? `${esc(d.q)} × ` : ''}${esc(d.n)}` : 'A note'}</h3><p class="hint">From ${esc(by(i, t))}${d.n ? `${[d.k, d.r].filter(Boolean).length ? ` · ${esc([d.k, d.r].filter(Boolean).join(', '))}` : ''}${d.un ? ' · nobody knows yet what it is' : ''}` : ''}</p>${d.text ? `<div class="in-says">${md(d.text)}</div>` : ''}${d.n ? `<div class="it-body">${d.un ? '' : md(numbers(d.m))}${md(d.d || '')}${madeMore(d.m)}</div>` : ''}
      ${w && !says.some(x => x.d.aloud) ? `<p class="mid-can"><b>You can read this.</b> The others can’t see that you can. <button type="button" class="btn small primary" data-aloud>Read it out to everybody</button></p>` : ''}${chks.map(check).join('')}
      ${says.length ? `<ul class="mid-says">${says.map(line).join('')}</ul>` : ''}<form class="mid-add" autocomplete="off"><input name="text" maxlength="500" placeholder="Say something about it" aria-label="Say something about ${esc(d.n || 'this note')}"><button class="btn small">Say it</button></form>
      <p class="mid-do">${t.runs ? '<button type="button" class="btn small" data-check>Ask for a check</button> ' : ''}${own ? `<button type="button" class="linklike" data-off>${d.item ? 'Take it back' : 'Take it away'}</button>` : t.runs ? '<button type="button" class="linklike" data-off>Take it away</button>' : ''}</p></article>`;
  }
  function draw() {
    const t = here(camp), l = lying(camp), now = JSON.stringify([!!R, t, l.map(i => [i.id, i.rev, i.edit, i.d, !!(i.d.m?.wr && book.get(i.d.m.wr))]), ...['say', 'chk', 'dc'].map(k => of(k).map(i => [i.id, i.rev, i.edit, i.d]))]); if (now === was) return; was = now;
    const at = document.activeElement?.closest?.('.mid-one')?.dataset.id, drafts = new Map([...host.querySelectorAll('.mid-one')].map(c => [c.dataset.id, c.querySelector('[name=text]').value]).filter(x => x[1]));
    if (!t) { host.innerHTML = '<div class="card st-start"><h2>Group analysis</h2><p>Once you play in this campaign and you’re online, things that somebody puts up for everybody show up here.</p></div>'; return; }
    host.innerHTML = `<div class="middle"><p class="lede small">Put something here and everybody in ${esc(t.name)} can look at it. It stays yours. Whoever can read what’s on it sees the words; the others only see that there’s writing.</p><p><button type="button" class="btn primary" data-note>${icon('plus')} Write a note</button> ${t.runs ? `<button type="button" class="btn" data-thing>${icon('plus')} Put a thing here</button>` : t.people.filter(p => p.mine).map(p => `<a class="btn" href="#/players/c/${p.id}/bag">${icon('plus')} Something from ${esc(p.name || 'your')}${p.name ? '’s' : ''} inventory</a>`).join(' ')}</p>${l.length ? `<div class="mid-grid">${l.map(i => card(i, t)).join('')}</div>` : '<p class="note">Nothing is here to work out yet.</p>'}</div>`;
    for (const [id, v] of drafts) { const f = host.querySelector(`.mid-one[data-id="${CSS.escape(id)}"] [name=text]`); if (f) f.value = v; } if (at) host.querySelector(`.mid-one[data-id="${CSS.escape(at)}"] [name=text]`)?.focus();
  }
  host.onsubmit = e => { const f = e.target.closest('.mid-add'); if (!f) return; e.preventDefault(); const text = f.elements.text.value.trim(), on = f.closest('.mid-one').dataset.id; if (!text) return; f.elements.text.value = ''; put(row('say', { camp, on, text })); draw(); };
  const gone = async id => { const i = book.get(id); if (!i) return; if (book.mine(i)) book.remove([id, ...(i.d.t === 'chk' ? of('dc').filter(n => n.d.on === id).map(n => n.id) : [])], { undo: false }); else await move({ do: 'clear', id }); };
  async function click(b) {
    const t = here(camp); if (!t) return; const i = book.get(b.closest('.mid-one')?.dataset.id), d = b.dataset;
    if ('note' in d) { const f = await ask('A note for everybody', '<label>What’s on it <textarea name="text" rows="5" maxlength="3000" required autofocus></textarea></label>', { yes: 'Put it there' }); const text = f && String(f.get('text')).trim(); if (text) put(row('mid', { camp, by: t.runs ? '' : t.people.find(p => p.mine)?.id || '', text })); return; }
    if ('thing' in d) { let x = null; const f = await ask('Put a thing up for group analysis', `<p class="gv-what" role="status">Choose a thing below.</p><label>A word with it <input name="text" maxlength="500" placeholder="You find this under the floorboards"></label>${pickHtml('Find the thing', true)}`, { wide: true, yes: 'Put it there', ready: form => { form.querySelector('[data-own]').remove(); pickReady(S.DB, form, y => { x = y; form.querySelector('.gv-what').innerHTML = `<b>${esc(y.name)}</b>`; }, { camp }); form.addEventListener('submit', e => { if (!x) { e.preventDefault(); say('Choose a thing first.'); } }); } });
      if (f && x) { const L = await library(S.DB), r = L.find(x.name); put(row('mid', { camp, by: '', ...facts({ n: x.name, k: x.kind, r: x.rarity, d: x.d || (r?.e.o.dm ? r.e.o.d : ''), m: x.m }), text: String(f.get('text')).trim() })); settle().catch(() => {}); } return; }
    if (d.un) return gone(d.un); if (!i) return;
    if ('off' in d) { await gone(i.id); say(i.d.item && book.mine(i) ? `${i.d.n} is taken back. You still have it.` : 'It’s taken away.'); return; }
    if ('aloud' in d) { const w = wordsOn(i.d.m?.wr); if (!w) return; const r = row('say', { camp, on: i.id, text: w.text, aloud: true }); put(r); say('Everybody can read it now.', 'Undo', () => book.remove(r.id, { undo: false })); return; }
    if ('check' in d) { const rules = R || await bookRules(() => {}), f = await ask('Ask for a check', `<label>Which <select name="skill">${Object.keys(rules.data.skills).map(k => `<option ${k === 'Investigation' ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label><label>The number to reach <input type="number" name="n" min="1" max="40" value="15"></label><p class="hint">Players see which check it is, never the number.</p>`, { yes: 'Ask for it' }); if (!f) return; const c = row('chk', { camp, on: i.id, skill: String(f.get('skill')) }); put(c, row('dc', { on: c.id, n: Math.max(1, Math.min(40, Math.round(Number(f.get('n'))) || 15)) }, 'none')); return; }
    if (d.made) {
      const c = book.get(d.made), w = i.d.m?.wr, folk = t.people.filter(p => p.owner > 0), dc = of('dc').find(n => n.d.on === c.id)?.d.n; const f = await ask('Who made it?', `<p>${esc(c.d.skill)} check${dc ? `, ${dc} or higher` : ''}.</p>${folk.map(p => `<label class="tick"><input type="checkbox" name="who" value="${p.owner}"> ${esc(nameIn(p))}</label>`).join('') || '<p class="hint">Nobody plays here yet.</p>'}<label>What they find out${w ? ', besides what’s written on it' : ''} <textarea name="text" rows="3" maxlength="2000"></textarea></label><p class="hint">Only those you tick get this${w ? ' and the words on it' : ''}. With nobody ticked, the check is simply over.</p>`, { yes: 'Done' }); if (!f) return;
      const who = [...new Set(f.getAll('who').map(Number))], text = String(f.get('text')).trim(), more = []; if (who.length && w) { const words = wordsOn(w); if (words?.mine) more.push({ id: w, see: [...new Set([...words.see, ...who])], d: { also: [...new Set([...words.also, ...who])] } }); else if (!await move({ do: 'readers', id: w, see: who })) return; }
      if (who.length && text) more.push(row('say', { camp, on: i.id, text, got: true }, who)); put({ id: c.id, d: { done: true } }, ...more); say(who.length ? `They know now.` : 'Nobody made it.');
    }
  }
  host.onclick = async e => { const b = e.target.closest('button[data-note], button[data-thing], .mid-one button[data-un], .mid-one button[data-off], .mid-one button[data-aloud], .mid-one button[data-check], .mid-one button[data-made]'); if (!b || sending) return; sending = true; try { await click(b); } finally { sending = false; if (host.isConnected) draw(); } };
  draw(); return { refresh: draw, busy: () => sending, end() { host.onclick = host.onsubmit = null; } };
}
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
addPage({ id: 'middle', name: 'Group analysis', icon: 'eye', view: middleView, count: () => 0, show: () => true });

// your own things leave the middle when they've left the bag, and what was said about something goes when that's gone
let clock = 0; const sweep = () => { clearTimeout(clock); clock = setTimeout(() => {
  if (!book.loading || book.demo || book.seq < 0 || !cloud.on()) return; const mine = t => of(t).filter(i => book.mine(i)), gone = mine('mid').filter(i => { const c = i.d.item && !String(i.d.item).startsWith('kit ') && cloud.get(i.d.by); return c && !(c.data.character.bag || []).some(x => x.id === i.d.item); }).map(i => i.id);
  const left = id => book.get(id) && !gone.includes(id); gone.push(...mine('chk').filter(i => !left(i.d.on)).map(i => i.id), ...mine('say').filter(i => !i.dirty && !left(i.d.on)).map(i => i.id)); gone.push(...mine('dc').filter(i => !left(i.d.on)).map(i => i.id)); if (gone.length) book.remove(gone, { undo: false });
}, 2500); };
if (typeof document !== 'undefined') { book.listen(why => { if (why === 'there') sweep(); }); window.addEventListener('bag', sweep); }
