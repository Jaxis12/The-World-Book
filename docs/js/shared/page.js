// What every page needs: the place it draws in, its title, and the Copy button.

export const $ = (s, el = document) => el.querySelector(s);
export const view = $('#view');
export const SITE = 'The World Book';
export function setTitle(t) { document.title = t ? `${t} · ${SITE}` : SITE; }
export async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); flash(btn, 'Copied'); }
  catch { flash(btn, 'Select and copy it by hand'); }
}
export function flash(btn, msg) { const t = btn.textContent; btn.textContent = msg; setTimeout(() => (btn.textContent = t), 1600); }
