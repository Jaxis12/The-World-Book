// Playing together: a voyage belongs to whoever runs it, and only they can save it. Everyone else at the table sends what they do
// as a small "act" (t 'act', seen only by the runner), which the runner's page puts into the voyage the moment it sees it, and
// then lists in the voyage's `acts` so the sender's page can tidy its act away. What crew add themselves (connections, quests,
// pins on the map) are their own things (t 'note' with a kind k), shown beside the runner's.
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';

export const G = 'astroprisma';
const me = () => cloud.who()?.me.id ?? 0;
/** The voyage the person is playing: the one on screen, else the last one they opened. */
export function currentVoyage() {
  const m = location.hash.match(/^#\/ap\/v\/([a-z0-9]+)/); if (m) return m[1];
  const id = localStorage.getItem('ap.voyage'); return id && book.get(id)?.d?.t === 'voyage' ? id : '';
}
export const remember = id => localStorage.setItem('ap.voyage', id);
/** Sends what a crew member does to the voyage's runner. op: { op: 'ship'|'fight'|..., ... } */
export function sendAct(v, op, said = '') {
  book.put({ id: newId(), kind: 'a', see: [v.owner ?? 0], d: { g: G, t: 'act', v: v.id, op, said, by: me(), at: Date.now() } }, { undo: false });
}
export const actsFor = v => book.all('a').filter(x => x.d.g === G && x.d.t === 'act' && x.d.v === v.id && !(v.d.acts || []).includes(x.id));
/** The sender's own acts the runner has taken: no longer needed. */
export function tidyActs(v) {
  const done = new Set(v.d.acts || []), old = book.all('a').filter(x => x.d.g === G && x.d.t === 'act' && x.d.v === v.id && book.mine(x) && done.has(x.id));
  if (old.length) book.remove(old.map(x => x.id), { undo: false });
}
/** What the crew added themselves: { k: 'quest'|'link'|'pin'|'note', ... } */
export const crewAdds = (v, k) => book.all('a').filter(x => x.d.g === G && x.d.t === 'note' && x.d.v === v.id && (k ? x.d.k === k : true));
