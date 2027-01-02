// The inbox (#/story/inbox): everything that waits for an answer from the one who's signed in, and what came of what they asked. It knows nothing about what the requests are:
// a World Book says that with inboxKind(). To add one kind of request:
//   inboxKind('leave', { list: () => [{ id, at, wait: true, title, body: html, acts: [['yes', 'Let them go', true], ['no', 'No']] }], act: async (id, key, S) => {} })
//   wait   it's this person's turn. Those are counted on the tab and in the menu, and come first
//   acts   the buttons: [key, what it says, the main one]
//   list() is asked every time something is saved, so it only reads what this browser has. act() may open pop-ups; the page draws itself again after it.
import { esc } from '../shared/text.js';
import { say } from '../shared/ui.js';
import { book } from '../shared/saved.js';
import { addPage } from './morepages.js';

const KINDS = new Map(), tops = [];
export const inboxKind = (k, kind) => { KINDS.set(k, kind); };
/** A button above the list: { name, show(), act(S) }. */
export const inboxTop = t => { tops.push(t); };
export const letters = () => [...KINDS].flatMap(([k, kind]) => { try { return kind.list().map(x => ({ ...x, k })); } catch { return []; } }).sort((a, b) => !!b.wait - !!a.wait || (b.at || 0) - (a.at || 0));
export const waiting = () => letters().filter(x => x.wait).length;

const when = t => (t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const card = x => `<article class="card in-one${x.wait ? ' wait' : ''}" data-id="${esc(x.id)}" data-k="${esc(x.k)}"><h3>${esc(x.title)}</h3>${x.at ? `<p class="hint">${when(x.at)}</p>` : ''}${x.body || ''}${x.acts?.length ? `<p class="in-do">${x.acts.map(([k, n, main]) => `<button type="button" class="btn${main ? ' primary' : ''}" data-act="${esc(k)}">${esc(n)}</button>`).join(' ')}</p>` : ''}</article>`;
export function inboxView(S, host) {
  let was = '', busy = false; const draw = () => {
    const all = letters(), now = JSON.stringify(all), a = all.filter(x => x.wait), b = all.filter(x => !x.wait); if (now === was) return; was = now; const at = document.activeElement?.closest?.('.in-one')?.dataset.id, key = document.activeElement?.dataset?.act, top = tops.map((t, i) => (t.show() ? `<button type="button" class="btn" data-top="${i}">${esc(t.name)}</button>` : '')).join(' ');
    host.innerHTML = `<div class="inbox"><p class="lede small">What others ask of you, and the answers to what you asked. Only you see this.</p>${top ? `<p>${top}</p>` : ''}<section><h2>Waiting for you${a.length ? ` <small>${a.length}</small>` : ''}</h2>${a.map(card).join('') || '<p class="note">Nothing is waiting for you.</p>'}</section>${b.length ? `<section><h2>Also good to know</h2>${b.map(card).join('')}</section>` : ''}</div>`;
    if (at) host.querySelector(`.in-one[data-id="${CSS.escape(at)}"] [data-act="${CSS.escape(key || '')}"]`)?.focus();
  };
  host.onclick = async e => {
    const b = e.target.closest('[data-act], [data-top]'); if (!b || busy) return; busy = true; b.disabled = true; const c = b.closest('.in-one');
    try { if (b.dataset.top) await tops[b.dataset.top].act(S); else await KINDS.get(c.dataset.k).act(c.dataset.id, b.dataset.act, S); } catch (x) { say(x.message || 'That didn’t work. Try again.'); } finally { busy = false; b.disabled = false; if (host.isConnected) draw(); }
  };
  draw(); return { refresh: draw, busy: () => busy, end() { host.onclick = null; } };
}
addPage({ id: 'inbox', name: 'Inbox', icon: 'mark', view: inboxView, count: waiting, show: () => true });

// the number in the menu, and a word when something new comes in
let known = null; const look = () => {
  if (!book.loading || book.demo) return; const now = letters().filter(x => x.wait), n = document.querySelector('[data-nav=story]'); if (n) { if (now.length) n.dataset.count = now.length; else delete n.dataset.count; n.title = now.length ? `${now.length} waiting for you in the inbox` : ''; }
  const ids = new Set(now.map(x => x.id)); if (known && !/^#\/story\/inbox/.test(location.hash)) { const fresh = now.find(x => !known.has(x.id)); if (fresh) say(fresh.title, 'Open the inbox', () => { location.hash = '#/story/inbox'; }); } if (book.seq >= 0) known = ids;
};
if (typeof document !== 'undefined') { const soon = () => setTimeout(look, 60); book.listen(soon); window.addEventListener('hashchange', soon); window.addEventListener('bag', soon); for (const ms of [1500, 6000]) setTimeout(look, ms); setInterval(() => { if (document.visibilityState === 'visible') look(); }, 20000); }      // who plays where comes with the characters, which say nothing here
