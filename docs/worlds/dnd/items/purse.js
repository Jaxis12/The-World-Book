// The party's treasure: coins and things the party found but nobody has taken yet, kept on the party bubble (d.purse), and a short
// log of who took what. The DM adds to it, splits the coins evenly, and gives things out; players see it on the party bubble.
// The coins are kept in whole copper (purse.cp) and only shown as GP, SP and CP.
import { itemArt } from './itemart.js';
import { esc } from '../../../js/shared/text.js';
import { ask, say, icon } from '../../../js/shared/ui.js';
import { newId, book } from '../../../js/shared/saved.js';
import { cp, cpText, share, coinFields, readCoins } from './coins.js';
import { sendItem, library } from './shops.js';

const now = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const purseOf = b => ({ cp: b?.d.purse?.cp || 0, items: b?.d.purse?.items || [], log: b?.d.purse?.log || [] });
const save = (S, b, p, line) => S.put({ id: b.id, d: { purse: { ...p, log: line ? [`${now()}: ${line}`, ...p.log].slice(0, 100) : p.log } } });
/** What a thing in the pot is worth, in copper, if the item library knows it. */
async function worth(S, name) { try { const L = await library(S.DB), o = L.R.item.get(name) || [...L.R.item.values()].find(x => x.n?.toLowerCase() === name.toLowerCase().replace(/s$/, '')); return o?.gp ? cp(o.gp) : 0; } catch { return 0; } }

/** What players and the DM see of it. dm: with the buttons. */
export function purseHtml(S, b, dm = false) {
  if (!b) return ''; const p = purseOf(b); if (!dm && !p.cp && !p.items.length && !p.log.length) return '';
  return `<section class="card purse"><h3>${icon('list')} The party’s treasure</h3><p class="purse-gp"><b>${cpText(p.cp)}</b> in the shared pot${dm ? ` <button type="button" class="btn small" data-purse="add">Add coins or things</button>${p.cp ? ` <button type="button" class="btn small" data-purse="split">Split the coins evenly</button> <button type="button" class="linklike" data-purse="spend">Take some out</button>` : ''}` : ''}</p>
    ${p.items.length ? `<ul class="purse-items">${p.items.map((x, i) => `<li>${itemArt({ n: x.n })}<b>${esc(x.n)}</b>${x.q > 1 ? ` × ${x.q}` : ''}${x.note ? ` <span class="hint">${esc(x.note)}</span>` : ''}${dm ? ` <button type="button" class="linklike" data-purse="give" data-pi="${i}">Give to…</button> <button type="button" class="linklike" data-purse="sell" data-pi="${i}">Sold</button>` : ''}</li>`).join('')}</ul>` : '<p class="hint">No things waiting for an owner.</p>'}
    ${p.log.length ? `<details><summary>Who took what</summary><ul class="purse-log">${p.log.slice(0, 30).map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>` : ''}</section>`;
}

/** The DM's buttons. list: the characters of the campaign, [{ch, owner}]. True if it was one of them. */
export async function purseClick(S, b, e, list, again) {
  const t = e.target.closest('[data-purse]'); if (!t || !b) return false; const k = t.dataset.purse, p = purseOf(b), i = Number(t.dataset.pi);
  if (k === 'add') {
    const f = await ask('Into the party’s treasure', `${coinFields()}<label>Things, one per line <textarea name="things" rows="4" maxlength="3000" placeholder="Silver goblet\n3 potions of healing"></textarea></label><label>Where it came from <input name="from" maxlength="120" placeholder="The goblin chief’s chest"></label>`, { yes: 'Add it' });
    if (!f) return true; const n = readCoins(f), from = String(f.get('from') || '').trim();
    const things = String(f.get('things') || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = /^(\d+)\s*[x×]?\s+(.+)$/i.exec(l); return { n: (m ? m[2] : l).slice(0, 120), q: m ? Math.min(999, Number(m[1])) : 1, note: from.slice(0, 200) }; });
    if (!n && !things.length) return true;
    save(S, b, { ...p, cp: p.cp + n, items: [...p.items, ...things] }, `found ${[n && cpText(n), ...things.map(x => `${x.q > 1 ? `${x.q} × ` : ''}${x.n}`)].filter(Boolean).join(', ')}${from ? ` (${from})` : ''}`); again(); return true;
  }
  if (k === 'split') {
    if (!list.length) { say('Nobody in this campaign has a character yet.'); return true; }
    const each = share(p.cp, list.length), odd = each * list.length - p.cp;
    if (!await ask('Split the coins evenly?', `<p>Each of ${list.length} characters gets <b>${cpText(each)}</b> on their sheet, and the pot is empty after.${odd ? ` It doesn’t split evenly, so each share is rounded up to the next copper: ${odd} CP more than the pot held.` : ''}</p><p>${list.map(x => esc(x.ch.name || 'No name yet')).join(', ')}</p>`, { yes: 'Split it' })) return true;
    book.put(list.map(({ ch, owner }) => ({ id: newId(), kind: 'i', up: '~', see: owner ? [owner] : 'none', d: { to: ch.id, name: 'Coins', cp: each, n: 1, from: 'the party’s treasure', note: `Their share of ${cpText(p.cp)}` } })), { undo: false });
    save(S, b, { ...p, cp: 0 }, `split ${cpText(p.cp)}: ${cpText(each)} each to ${list.map(x => x.ch.name || 'No name yet').join(', ')}`); say(`Everyone got ${cpText(each)}.`); again(); return true;
  }
  if (k === 'spend') {
    const f = await ask('Take coins out', `<p>There’s ${cpText(p.cp)} in the pot.</p>${coinFields()}<label>What for <input name="why" maxlength="120" placeholder="Rooms at the inn"></label>`, { yes: 'Take it out' });
    const n = f ? Math.min(p.cp, readCoins(f)) : 0; if (!n) return true;
    save(S, b, { ...p, cp: p.cp - n }, `spent ${cpText(n)}${f.get('why') ? ` on ${String(f.get('why')).trim()}` : ''}`); again(); return true;
  }
  if (k === 'give' && p.items[i]) {
    const x = p.items[i], sent = await sendItem(S, { name: x.n }, { from: 'the party’s treasure', left: x.q }); if (!sent) return true;
    const items = p.items.slice(); if (x.q - sent > 0) items[i] = { ...x, q: x.q - sent }; else items.splice(i, 1);
    save(S, b, { ...purseOf(S.book.get(b.id) || b), items }); again(); return true;      // the send logged who got it
  }
  if (k === 'sell' && p.items[i]) {
    const x = p.items[i], value = (await worth(S, x.n)) * x.q, half = Math.ceil(value / 2);
    const f = await ask(`Sold: ${x.q > 1 ? `${x.q} × ` : ''}${x.n}`, `${value ? `<p>Worth ${cpText(value)}${x.q > 1 ? ' for all of them' : ''}. A merchant usually pays half: ${cpText(half)}.</p>` : ''}<p>For how much in all:</p>${coinFields('c', value ? { gp: Math.floor(half / 100), sp: Math.floor((half % 100) / 10), cp: half % 10 } : {})}<p class="hint">The money goes into the pot.</p>`, { yes: 'Sold' }); if (!f) return true;
    const n = readCoins(f), items = p.items.filter((_, j) => j !== i);
    save(S, b, { ...p, cp: p.cp + n, items }, `sold ${x.q > 1 ? `${x.q} × ` : ''}${x.n} for ${cpText(n)}`); again(); return true;
  }
  return false;
}
