// The party's treasure: coins and things the party found but nobody has taken yet, kept on the party bubble (d.purse), and a short
// log of who took what. The DM adds to it, splits the coins evenly, and gives things out; players see it on the party bubble.
import { esc } from '../../../js/shared/text.js';
import { ask, say, icon } from '../../../js/shared/ui.js';
import { newId, book } from '../../../js/shared/saved.js';
import { coins, sendItem } from './shops.js';

const COIN = [['pp', 10], ['gp', 1], ['ep', 0.5], ['sp', 0.1], ['cp', 0.01]];
const now = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
/** An even share of gp among n, in whole copper, and what's left over. */
export function split(gp, n) { const cp = Math.round(gp * 100), each = n ? Math.floor(cp / n) : 0; return { each: each / 100, left: (cp - each * n) / 100 }; }
const purseOf = b => ({ gp: b?.d.purse?.gp || 0, items: b?.d.purse?.items || [], log: b?.d.purse?.log || [] });
const save = (S, b, p, line) => S.put({ id: b.id, d: { purse: { ...p, log: line ? [`${now()}: ${line}`, ...p.log].slice(0, 100) : p.log } } });

/** What players and the DM see of it. dm: with the buttons. */
export function purseHtml(S, b, dm = false) {
  if (!b) return ''; const p = purseOf(b); if (!dm && !p.gp && !p.items.length && !p.log.length) return '';
  return `<section class="card purse"><h3>${icon('list')} The party’s treasure</h3><p class="purse-gp"><b>${coins(p.gp)}</b> in the shared pot${dm ? ` <button type="button" class="btn small" data-purse="add">Add coins or things</button>${p.gp ? ` <button type="button" class="btn small" data-purse="split">Split the coins evenly</button> <button type="button" class="linklike" data-purse="spend">Take some out</button>` : ''}` : ''}</p>
    ${p.items.length ? `<ul class="purse-items">${p.items.map((x, i) => `<li><b>${esc(x.n)}</b>${x.q > 1 ? ` × ${x.q}` : ''}${x.note ? ` <span class="hint">${esc(x.note)}</span>` : ''}${dm ? ` <button type="button" class="linklike" data-purse="give" data-pi="${i}">Give to…</button> <button type="button" class="linklike" data-purse="sell" data-pi="${i}">Sold</button>` : ''}</li>`).join('')}</ul>` : '<p class="hint">No things waiting for an owner.</p>'}
    ${p.log.length ? `<details><summary>Who took what</summary><ul class="purse-log">${p.log.slice(0, 30).map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>` : ''}</section>`;
}

/** The DM's buttons. list: the characters of the campaign, [{ch, owner}]. True if it was one of them. */
export async function purseClick(S, b, e, list, again) {
  const t = e.target.closest('[data-purse]'); if (!t || !b) return false; const k = t.dataset.purse, p = purseOf(b), i = Number(t.dataset.pi);
  if (k === 'add') {
    const f = await ask('Into the party’s treasure', `<div class="row5">${COIN.map(([c]) => `<label>${c.toUpperCase()} <input type="number" name="${c}" min="0" step="1" value="0"></label>`).join('')}</div><label>Things, one per line <textarea name="things" rows="4" maxlength="3000" placeholder="Silver goblet, 25 GP\n3 potions of healing"></textarea></label><label>Where it came from <input name="from" maxlength="120" placeholder="The goblin chief’s chest"></label>`, { yes: 'Add it' });
    if (!f) return true; const gp = COIN.reduce((t, [c, v]) => t + Math.max(0, Math.round(Number(f.get(c)) || 0)) * v, 0), from = String(f.get('from') || '').trim();
    const things = String(f.get('things') || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = /^(\d+)\s*[x×]?\s+(.+)$/i.exec(l); return { n: (m ? m[2] : l).slice(0, 120), q: m ? Math.min(999, Number(m[1])) : 1, note: from.slice(0, 200) }; });
    if (!gp && !things.length) return true;
    save(S, b, { ...p, gp: Math.round((p.gp + gp) * 100) / 100, items: [...p.items, ...things] }, `found ${[gp && coins(gp), ...things.map(x => `${x.q > 1 ? `${x.q} × ` : ''}${x.n}`)].filter(Boolean).join(', ')}${from ? ` (${from})` : ''}`); again(); return true;
  }
  if (k === 'split') {
    if (!list.length) { say('Nobody in this campaign has a character yet.'); return true; }
    const { each, left } = split(p.gp, list.length); if (!each) { say('Too little to split.'); return true; }
    if (!await ask('Split the coins evenly?', `<p>Each of ${list.length} characters gets <b>${coins(each)}</b> on their sheet${left ? `, and ${coins(left)} stays in the pot` : ''}.</p><p>${list.map(x => esc(x.ch.name || 'No name yet')).join(', ')}</p>`, { yes: 'Split it' })) return true;
    book.put(list.map(({ ch, owner }) => ({ id: newId(), kind: 'i', up: '~', see: owner ? [owner] : 'none', d: { to: ch.id, name: 'Coins', coins: each, n: 1, from: 'the party’s treasure', note: `Their share of ${coins(p.gp)}` } })), { undo: false });
    save(S, b, { ...p, gp: left }, `split ${coins(p.gp - left)}: ${coins(each)} each to ${list.map(x => x.ch.name || 'No name yet').join(', ')}`); say(`Everyone got ${coins(each)}.`); again(); return true;
  }
  if (k === 'spend') {
    const f = await ask('Take coins out', `<label>How much, in GP <input type="number" name="gp" min="0" max="${p.gp}" step="any" required autofocus></label><label>What for <input name="why" maxlength="120" placeholder="Rooms at the inn"></label>`, { yes: 'Take it out' });
    const gp = f ? Math.min(p.gp, Math.max(0, Number(f.get('gp')) || 0)) : 0; if (!gp) return true;
    save(S, b, { ...p, gp: Math.round((p.gp - gp) * 100) / 100 }, `spent ${coins(gp)}${f.get('why') ? ` on ${String(f.get('why')).trim()}` : ''}`); again(); return true;
  }
  if (k === 'give' && p.items[i]) {
    const x = p.items[i], sent = await sendItem(S, { name: x.n }, { from: 'the party’s treasure', left: x.q }); if (!sent) return true;
    const items = p.items.slice(); if (x.q - sent > 0) items[i] = { ...x, q: x.q - sent }; else items.splice(i, 1);
    save(S, b, { ...purseOf(S.book.get(b.id) || b), items }); again(); return true;      // the send logged who got it
  }
  if (k === 'sell' && p.items[i]) {
    const x = p.items[i], f = await ask(`Sold: ${x.n}`, `<label>For how much in all, in GP <input type="number" name="gp" min="0" step="any" value="0" autofocus></label><p class="hint">The money goes into the pot.</p>`, { yes: 'Sold' }); if (!f) return true;
    const gp = Math.max(0, Number(f.get('gp')) || 0), items = p.items.filter((_, j) => j !== i);
    save(S, b, { ...p, gp: Math.round((p.gp + gp) * 100) / 100, items }, `sold ${x.q > 1 ? `${x.q} × ` : ''}${x.n} for ${coins(gp)}`); again(); return true;
  }
  return false;
}
