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
  const m = location.hash.match(/^#\/ap\/v\/([a-z0-9]+)/); if (m) return isV(m[1]) ? m[1] : '';
  const c = location.hash.match(/^#\/ap\/crew\/([a-z0-9]+)/); if (c && c[1] !== 'new') { const x = cloud.get(c[1])?.data?.character; if (x) return isV(x.voyage) ? x.voyage : ''; }
  const q = /[?&]v=([a-z0-9]+)/.exec(location.hash); if (q) return isV(q[1]) ? q[1] : '';
  let id = ''; try { id = localStorage.getItem('ap.voyage') || ''; } catch { /* private mode */ } return isV(id) ? id : '';
}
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
export const crewAdds = (v, k) => book.all('a').filter(x => x.d.g === G && x.d.t === 'note' && x.d.v === v.id && (k ? x.d.k === k : true));
