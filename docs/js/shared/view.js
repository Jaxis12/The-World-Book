// The player view: the DM sees the site as one of their players does. app.js loads this before anything else.
// It isn't a filter on the DM's page. The server is asked as that player ("?as=", worker.js), so what comes back is what they'd get, and it refuses to save.
// It's for one browser tab: in it, everything the site keeps goes in a store of its own that's gone when the tab closes or the view ends. Other tabs stay the DM's.
const FLAG = 'worldbook.view', KEY = 'worldbook.online.v1';
let found = null;
if (typeof window !== 'undefined') try {
  const v = JSON.parse(sessionStorage.getItem(FLAG)), dm = v && JSON.parse(localStorage.getItem(KEY));
  if (dm?.me?.role === 'dm' && !dm.off) { found = { id: v.id, name: v.name, code: dm.code }; Object.defineProperty(window, 'localStorage', { value: sessionStorage, configurable: true }); }
  else if (v) sessionStorage.clear();      // signed out in another tab
} catch { /* no storage, so no player view */ }
/** Who's being looked at: { id, name, code }, or null for the ordinary site. id is a player's number, or 'new' for somebody who has just been given a code. */
export const viewing = found;

/** Starts it, with what the server gave (cloud.viewAs). What every signed-in person has in their browser anyway comes along, so it needn't be fetched twice. */
export function enter(id, account, extra) {
  sessionStorage.clear();
  try { for (const [k, v] of Object.entries(extra)) if (v !== null) sessionStorage.setItem(k, v); sessionStorage.setItem(KEY, JSON.stringify(account)); sessionStorage.setItem(FLAG, JSON.stringify({ id, name: account.me.name })); } catch { sessionStorage.clear(); throw new Error('This browser has no room for the player view.'); }
  location.reload();
}
export function leave() { sessionStorage.clear(); location.reload(); }

if (viewing) {
  const p = document.createElement('div'); p.className = 'view-as no-print'; p.setAttribute('role', 'status');
  const t = document.createElement('span'), b = document.createElement('button'); t.append('Player view: '); t.append(Object.assign(document.createElement('b'), { textContent: viewing.name })); b.type = 'button'; b.className = 'btn small'; b.textContent = 'Back to DM view'; b.onclick = leave;
  p.title = 'You can try things out. Nothing you change here is saved.'; p.append(t, b); document.body.append(p);
}
