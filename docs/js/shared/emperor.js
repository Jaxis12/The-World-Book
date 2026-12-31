// God emperor mode: the pages laid out for a very wide screen (css/emperor.css). A switch in the DM's own menu on the shelf; it follows their code (prefs.js).
// On a normal screen nothing changes, so it can stay on. The live table reads the same setting by itself (docs/maps/table/board.js).
const KEY = 'worldbook.emperor.v1'; export const WIDE = 2400;
export const emperor = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const put = () => document.body.classList.toggle('emperor', emperor() && innerWidth >= WIDE);
export function setEmperor(on) { try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* it just won't be remembered */ } put(); }
export function start() { put(); addEventListener('resize', put); addEventListener('storage', put); setInterval(put, 4000); }      // the saved setting can come in a moment after the page
