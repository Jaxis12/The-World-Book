// Playing together: a voyage belongs to whoever runs it, and only they can save it. Everyone else at the table sends what they do
// as a small "act" (t 'act', seen only by the runner), which the runner's page puts into the voyage the moment it sees it, and
// then lists in the voyage's `acts` so the sender's page can tidy its act away. What crew add themselves (connections, quests,
// pins on the map) are their own things (t 'note' with a kind k), shown beside the runner's.
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';

export const G = 'astroprisma';
const me = () => cloud.who()?.me.id ?? 0;
const isV = id => !!id && book.get(id)?.d?.g === G && book.get(id)?.d?.t === 'voyage';
/** The voyage the person is playing, so nothing they do lands in another one: the one on screen; on a Spacefarer's sheet, the voyage
 *  that Spacefarer is aboard; else the last voyage they opened. ('' when it isn't clear: then nothing is written into a voyage.) */
export function currentVoyage() {
  const m = location.hash.match(/^#\/ap\/v\/([a-z0-9]+)/); if (m) return isV(m[1]) ? latest(m[1]) : '';
  const c = location.hash.match(/^#\/ap\/crew\/([a-z0-9]+)/); if (c && c[1] !== 'new') { const x = cloud.get(c[1])?.data?.character; if (x) return isV(x.voyage) ? latest(x.voyage) : ''; }
  const q = /[?&]v=([a-z0-9]+)/.exec(location.hash); if (q) return isV(q[1]) ? latest(q[1]) : '';
  let id = ''; try { id = localStorage.getItem('ap.voyage') || ''; } catch { /* private mode */ } return isV(id) ? latest(id) : '';
}

// ------------------------------------------------------------------ a new captain
// A saved thing can only be changed by its owner, so a voyage can't change hands on the server. A new captain (or game master)
// copies the voyage into a new one of their own, with from: the old id and past: every id it had. Everyone's pages then follow:
// sheets move to the new voyage, and the old one's page sends you on. Two people taking over at once: the earlier one counts.
/** The voyages that took over voyage id, the one that counts first. */
export const successors = id => book.all('a').filter(x => x.d?.g === G && x.d.t === 'voyage' && x.d.from === id && x.id !== id).sort((a, b) => (Number(a.d.took?.at) || 0) - (Number(b.d.took?.at) || 0) || (a.id < b.id ? -1 : 1));
/** The voyage that counts now for voyage id: itself, or the last one that took over from it (a copy that lost the race counts as its rival). */
export function latest(id) {
  let at = id; const seen = new Set();
  for (let i = 0; i < 12 && at && !seen.has(at); i++) {
    seen.add(at); const v = book.get(at);
    if (v?.d?.from) { const first = successors(v.d.from)[0]; if (first && first.id !== at) { at = first.id; continue; } }
    const next = successors(at)[0]; if (!next) break; at = next.id;
  }
  return at;
}
/** Every id a voyage has had (its own first): crew things written under an older id still belong to it. */
export const idsOf = v => [v?.id, ...(Array.isArray(v?.d?.past) ? v.d.past : [])].filter(Boolean);
/** When whoever runs the voyage was last seen: their page writes `here` every few minutes while it's open. */
export const lastSeen = v => Math.max(Number(v?.d?.here) || 0, Number(v?.changed) || 0, Number(v?.d?.taker?.at) || 0);
/** How long the runner must be gone before a crewmate may take over without being handed the voyage. */
export const AWAY = 20 * 60e3;
export const remember = id => { try { localStorage.setItem('ap.voyage', id); } catch { /* private mode */ } };

/** Only one open page of the runner takes the crew's acts, so two tabs or two devices never apply the same act twice.
 *  A page holds the voyage for 12 s at a time (in the voyage itself, so other devices see it too), and renews it while it's open. */
export const PAGE = Math.random().toString(36).slice(2, 10);
const LEASE = 12000;
export function holdsVoyage(v) {
  // Tabs on this device: the first open one keeps a lock in localStorage and renews it on every check.
  const k = `ap.taker.${v?.id}`; let here = null; try { here = JSON.parse(localStorage.getItem(k) || 'null'); } catch { /* none */ }
  if (here && here.page !== PAGE && Date.now() - (Number(here.at) || 0) < 6000) return false;
  try { localStorage.setItem(k, JSON.stringify({ page: PAGE, at: Date.now() })); } catch { /* private mode */ }
  // Other devices: the page that last took acts, while it's recent.
  const t = v?.d?.taker; return !t || t.page === PAGE || Date.now() - (Number(t.at) || 0) > LEASE;
}
/** The voyage's taker field to save with the next change (null when it doesn't need renewing yet). */
export function lease(v) {
  const t = v?.d?.taker; if (t?.page === PAGE && Date.now() - (Number(t.at) || 0) < LEASE / 3) return null; return { page: PAGE, at: Date.now() };
}
/** Sends what a crew member does to the voyage's runner. op: { op: 'ship'|'fight'|..., ... } */
export function sendAct(v, op, said = '') {
  if (!v?.id) return '';
  const id = newId(); book.put({ id, kind: 'a', see: [v.owner ?? 0], d: { g: G, t: 'act', v: v.id, op, said, by: me(), at: Date.now() } }, { undo: false });
  book.soon?.(120); return id;      // straight away, not after the usual pause: someone is waiting for it
}
/** This person's acts on a voyage that the runner hasn't taken yet (they show as "on the way"). */
export const waiting = v => book.all('a').filter(x => x.d.g === G && x.d.t === 'act' && x.d.v === v.id && book.mine(x) && !(v.d.acts || []).includes(x.id));
export const actsFor = v => book.all('a').filter(x => x.d.g === G && x.d.t === 'act' && x.d.v === v.id && !(v.d.acts || []).includes(x.id));
/** The sender's own acts the runner has taken: no longer needed. */
export function tidyActs(v) {
  const done = new Set(v.d.acts || []), old = book.all('a').filter(x => x.d.g === G && x.d.t === 'act' && x.d.v === v.id && book.mine(x) && done.has(x.id));
  if (old.length) book.remove(old.map(x => x.id), { undo: false });
}
/** What the crew added themselves: { k: 'quest'|'link'|'pin'|'note', ... } */
export const crewAdds = (v, k) => { const ids = idsOf(v); return book.all('a').filter(x => x.d.g === G && x.d.t === 'note' && ids.includes(x.d.v) && (k ? x.d.k === k : true)); };

// ------------------------------------------------------------------ waiting for the crew (no game master)
/** This person's "wait for me" / "ready" mark on a voyage: one small thing per person, { c: the cycle, wait, ready }. */
export const waitId = v => `wt${v.id}${me()}`.slice(0, 24);
export function setWait(v, wait) {
  if (!v?.id) return; const ready = !wait;
  book.put({ id: waitId(v), kind: 'a', see: [...new Set([0, v.owner ?? 0, ...(v.d.who || [])])], d: { g: G, t: 'note', k: 'wait', v: v.id, c: v.d.cycle || 0, h: v.d.at || 0, wait: !!wait, ready, at: Date.now(), live: Date.now() } }, { undo: false });
  book.soon?.(120);
}
/** A crewmate counts as still reading only while their voyage page is open: it renews `live` on their mark every few minutes. */
export const LIVE = 6 * 60e3;
/** A "wait for me" lasts this long at most (someone who forgot to press Ready doesn't hold the ship up for ever). */
export const WAIT_FOR = 15 * 60e3;
/** The crewmate's open voyage page says it's still there (every 2 minutes at most). */
export function beat(v, now = Date.now()) {
  if (!v?.id) return false; const m = book.get(waitId(v)); if (m && now - (Number(m.d.live) || 0) < 2 * 60e3) return false;
  const d = m?.d || { g: G, t: 'note', k: 'wait', v: v.id, c: v.d.cycle || 0, h: v.d.at || 0, wait: false, ready: false, at: 0 };
  book.put({ id: waitId(v), kind: 'a', see: [...new Set([0, v.owner ?? 0, ...(v.d.who || [])])], d: { ...d, live: now } }, { undo: false }); return true;
}
/** Who of the crew is still reading: [{ id: player, name, why: 'wait' | 'reading' }]. crew: [{ owner, name }] of the crewmates
 *  (not whoever runs it); talky: the ship is somewhere people talk (a Settlement, someone met) or in a fight, where everyone is
 *  counted as reading until they say they're ready. */
export function stillReading(v, crew = [], talky = false) {
  const marks = book.all('a').filter(x => x.d?.g === G && x.d.t === 'note' && x.d.k === 'wait' && x.d.v === v.id), cyc = v.d.cycle || 0, out = [];
  for (const p of crew) {
    const m = marks.filter(x => x.owner === p.owner).sort((a, b) => (b.d.live || b.d.at || 0) - (a.d.live || a.d.at || 0))[0], now = m && m.d.c === cyc;
    // their page is gone (closed, or not seen for a few minutes): they aren't reading any more
    if (!m || Date.now() - (Number(m.d.live) || Number(m.d.at) || 0) > LIVE) continue;
    if (now && m.d.wait && Date.now() - (Number(m.d.at) || 0) < WAIT_FOR) out.push({ ...p, why: 'wait' });
    else if (talky && !(now && m.d.ready)) out.push({ ...p, why: 'reading' });
  }
  return out;
}
/** This person's own mark for the cycle the voyage is in: 'wait', 'ready' or ''. */
export const myWait = v => { const m = book.get(waitId(v)); return m && m.d.c === (v.d.cycle || 0) ? (m.d.wait ? 'wait' : m.d.ready ? 'ready' : '') : ''; };
