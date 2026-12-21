// Bookmarks: a ribbon on spells, creatures, library books and bubbles. They're kept with the person's code, like everything in saved.js.
// My book (mine.js) is the page that lists them.
import { esc } from './text.js';
import { book, newId } from './saved.js';
import { signedIn } from '../../worlds/dnd/characters/players.js';
import { icon, say, ask, styles } from './ui.js';

const all = () => book.all('m').filter(m => book.mine(m));
export const markOf = (t, ref) => all().find(m => m.d.t === t && m.d.ref === ref);
/** The names of everything bookmarked of one kind, for a list that shows only those. */
export const marked = t => new Set(all().filter(m => m.d.t === t).map(m => m.d.ref));

/** A ribbon button, or nothing for someone who isn't signed in. small: only the ribbon, no word. */
export function ribbon(t, ref, name, small = false) {
  if (!signedIn()) return ''; styles(); const on = !!markOf(t, ref);
  return `<button type="button" class="rib${small ? ' small' : ''}${on ? ' on' : ''}" data-rib="${esc(`${t}:${ref}`)}" data-name="${esc(name)}" data-kind="mark" aria-pressed="${on}" title="${on ? 'In your bookmarks' : 'Bookmark this'}" aria-label="Bookmark ${esc(name)}">${icon('mark')}${small ? '' : `<span>${on ? 'Bookmarked' : 'Bookmark'}</span>`}</button>`;
}
function paint() {
  for (const b of document.querySelectorAll('[data-rib]')) { const [t, ...r] = b.dataset.rib.split(':'), on = !!markOf(t, r.join(':')); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.title = on ? 'In your bookmarks' : 'Bookmark this'; const s = b.querySelector('span'); if (s) s.textContent = on ? 'Bookmarked' : 'Bookmark'; }
}
export const folders = () => [...new Set(all().map(m => m.d.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b));
/** A bookmark's folder and note. */
export async function editMark(id) {
  const m = book.get(id); if (!m) return; const f = await ask(m.d.name || 'Bookmark', `<label>Folder <input name="folder" maxlength="40" list="markFolders" value="${esc(m.d.folder)}" placeholder="Combat, Session 5, Want to learn"></label><datalist id="markFolders">${folders().map(x => `<option value="${esc(x)}">`).join('')}</datalist><label>Note <textarea name="note" rows="4" maxlength="2000">${esc(m.d.note)}</textarea></label>`);
  if (f) book.put({ id, d: { folder: String(f.get('folder')).trim(), note: String(f.get('note')).trim() } }, { undo: false });
}
export function unmark(id) { const m = book.get(id); if (!m) return; const d = structuredClone(m.d); book.remove(id, { undo: false }); say(`${d.name || 'Bookmark'} removed from your bookmarks.`, 'Undo', () => book.put({ id, kind: 'm', d }, { undo: false })); }

if (typeof document !== 'undefined') {
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-rib]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const [t, ...r] = b.dataset.rib.split(':'), ref = r.join(':'), had = markOf(t, ref); if (had) return unmark(had.id);
    const id = newId(); book.put({ id, kind: 'm', d: { t, ref, name: b.dataset.name } }, { undo: false }); say(`${b.dataset.name} is in My book.`, 'Add a note', () => editMark(id));
  }, true);
  book.listen(paint);
}
