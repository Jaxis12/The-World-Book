// Settings that follow a person's code: hints on or off, what the sheet prints, their mini themes, the books they switched off, the minis they have printed, and god emperor mode (emperor.js).
// The pages that use them still read this browser's storage. This keeps that storage and the saved copy the same.
import { book } from './saved.js';
import { cloud } from './cloud.js';
import * as T from '../minis/themes.js';

const KEYS = { hints: 'worldbook.hints.v1', print: 'worldbook.sheetprint.v1', themes: 'worldbook.themes.v1', books: 'worldbook.books.v1', printed: 'worldbook.printed.v1', emperor: 'worldbook.emperor.v1' }, LAST = 'worldbook.prefs.v1';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { if (v === null || v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* it just won't be remembered */ } };
const on = () => cloud.available() && cloud.who() && !cloud.who().off;

/** What to do with one setting. here and there: the value now in this browser and the saved one. was: what both were last time (undefined the first time). Exported for the test. */
export const settle = (here, there, was, mine) => {
  if (was === undefined) return there !== undefined ? ['take', there] : mine ? ['send', here] : ['take', null];      // a new device: the saved one wins. Someone else's settings aren't carried over
  if (here !== was) return ['send', here];
  return (there ?? null) !== was ? ['take', there ?? null] : ['keep'];
};

async function sync() {
  if (!on() || !book.loading || book.owner !== cloud.who().me.id || book.seq < 0) return;      // not before the saved ones are here
  const me = book.me(), id = `settings${me}`, saved = book.get(id)?.d || {}, send = {}; let last = {}; try { last = JSON.parse(get(LAST)) || {}; } catch { /* the first time */ }
  const same = last.owner === me, now = { owner: me }; let took = '';
  for (const [k, at] of Object.entries(KEYS)) {
    const here = get(at), [what, v] = settle(here, saved[k], same ? last[k] : undefined, last.owner === undefined || same);
    if (what === 'send') { if (v !== null || saved[k] !== undefined) send[k] = v; } else if (what === 'take' && v !== here) { set(at, v); took += k; }
    now[k] = what === 'keep' ? here : v;
  }
  if (JSON.stringify(now) !== JSON.stringify(last)) set(LAST, JSON.stringify(now));
  if (Object.keys(send).length) book.put({ id, kind: 'c', d: send }, { undo: false });
  if (took.includes('themes')) await T.reread?.();
  if ((took && /^#\/(settings|themes)/.test(location.hash)) || (took.includes('books') && /^#\/(monsters|npcs)/.test(location.hash))) window.dispatchEvent(new Event('hashchange'));
}

/** Opens what's saved under this person's code. Safe to call again, after signing in or out. */
export async function start() {
  if (!on()) return; try { await book.ready(); await book.fresh(0); await sync(); } catch { /* the next time */ }
}
book.listen(why => { if (why === 'there') sync(); });
if (typeof window !== 'undefined') { setInterval(sync, 4000); window.addEventListener('hashchange', () => { sync(); if (on()) book.fresh(60000); }); window.addEventListener('pagehide', () => { sync(); }); }
