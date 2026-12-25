// Who is told about a fight that's going on, while they're on another page (the bar is in worlds/dnd/combat/tracker.js).
// Only the party of its campaign. Whoever started it knows already, and only hears of what players ask. The DM switches each campaign on or off on the Party page.
import { book } from '../shared/saved.js';

const QUIET = 12 * 3600000, key = camp => camp || 'main', settings = () => `settings${book.me()}`;
const saved = () => { try { const o = JSON.parse(book.get(settings())?.d.pings || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
/** Whether somebody hears of a campaign's fights. g: the campaign's own settings. set: what the DM switched. Unless switched, the DM doesn't hear of a campaign a player runs without them. */
export const hears = (camp, g, me, set = {}) => me !== 0 || (set[key(camp)] ?? (!g?.dm || g.seat === true));
/** What to tell about a fight: 'all', 'asks' (only what players ask, to whoever runs it), or nothing. */
export function tells(it, g, me, set = {}, now = Date.now()) {
  if (!it.d.on || (it.up && !g) || g?.over || now - Math.max(it.changed || 0, it.d.began || 0, it.d.since || 0) > QUIET || !hears(it.up, g, me, set)) return ''; return it.owner === me ? 'asks' : 'all';
}
export const told = it => tells(it, it.up ? book.get(it.up)?.d : null, book.me(), saved());

/** The DM's switch for one campaign, for the Party page and the campaigns page. */
export function pingBox(camp) {
  if (book.me() !== 0 || book.demo) return ''; const g = camp ? book.get(camp)?.d : null, theirs = !!g?.dm;
  return `<label class="tick pings"><input type="checkbox" data-pings="${key(camp)}" ${hears(camp, g, 0, saved()) ? 'checked' : ''}> <span>Tell me about fights in this campaign <small class="hint">${theirs ? 'It’s run by a player. When this is off, their games don’t disturb you.' : 'You hear when a player asks for something. Your players still get their own notices.'}</small></span></label>`;
}
/** Keeps what was ticked. True if the click was on the switch. */
export function pingClick(e) {
  const b = e.target.closest?.('[data-pings]'); if (!b) return false; book.put({ id: settings(), kind: 'c', d: { pings: JSON.stringify({ ...saved(), [b.dataset.pings]: b.checked }) } }, { undo: false }); return true;
}
