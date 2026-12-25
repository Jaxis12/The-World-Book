// The D&D book's own look (dnd.css) and its dark mode: the switch in the header and in Settings. Kept on this device; the other games have their own looks.
const KEY = 'worldbook.dnd.theme', MOON = 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z', SUN = 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4.2 2.8 7 5.6 5.6 7 2.8 4.2zM18.4 17l2.8 2.8-1.4 1.4-2.8-2.8zM2.8 19.8 5.6 17 7 18.4l-2.8 2.8zM17 5.6l2.8-2.8 1.4 1.4L18.4 7z';
export const isDark = () => { try { return localStorage.getItem(KEY) === 'dark'; } catch { return document.body.classList.contains('dnd-dark'); } };
export function setDark(on) { try { localStorage.setItem(KEY, on ? 'dark' : 'light'); } catch { /* private mode: until the page closes */ } wear(on); }
function wear(on) {
  document.body.classList.toggle('dnd-dark', on); const b = document.querySelector('.dnd-lamp'), s = document.getElementById('darkOn'); if (s) s.checked = on; if (!b) return;
  b.setAttribute('aria-checked', String(on)); b.title = on ? 'Turn dark mode off' : 'Turn dark mode on'; b.querySelector('path').setAttribute('d', on ? SUN : MOON);
}
/** Once, as the book opens: its style file, and the switch in the header (dnd.css hides it in the other games). */
export async function dress() {
  if (typeof document === 'undefined' || !document.head || document.querySelector('.dnd-lamp')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'dnd-lamp'; b.setAttribute('role', 'switch'); b.setAttribute('aria-label', 'Dark mode');
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>'; b.onclick = () => setDark(!document.body.classList.contains('dnd-dark'));
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../dnd.css', import.meta.url).href;
  await new Promise(done => { l.onload = l.onerror = done; document.head.append(l); });
  document.querySelector('.top')?.append(b); wear(isDark()); addEventListener('storage', e => { if (e.key === KEY) wear(isDark()); });
}
