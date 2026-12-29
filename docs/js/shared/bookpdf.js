// A book's PDF, kept in this browser only: it's never sent anywhere. The DM chooses their own copy once on each device; a button then
// opens it at the right page. Which PDF page a printed page is on comes from the DM's dm-pdfs pack (personal/books/dnd/build_pdfs.py).
import { esc } from './text.js';

let BOOKS = [];
const plain = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** The DM's books: [{id, name, aka, pages, at: {printed: pdf page}}]. Players never get them, so they never see a page button. */
export function setBooks(list) { BOOKS = (list || []).map(b => ({ ...b, keys: [b.name, ...(b.aka || [])].map(plain) })); }
export const bookNamed = name => { const p = plain(name); return p ? BOOKS.find(b => b.id === name || b.keys.includes(p)) : null; };
/** The PDF page of a printed page: from the page map, else from the nearest page the map knows. */
function pdfPage(b, printed) {
  const n = parseInt(printed, 10); if (!n) return 0; if (b.at[n]) return b.at[n];
  let best = 0; for (const k of Object.keys(b.at)) if (!best || Math.abs(k - n) < Math.abs(best - n)) best = Number(k);
  return best ? Math.max(1, Math.min(b.pages, n + (b.at[best] - best))) : n;
}
/** A button that opens the PDF called name at that PDF page. */
export const pdfButton = (name, page, label) => `<button type="button" class="linklike book-page no-print" data-pdf="${esc(name)}" data-page="${page}" title="Opens your own PDF of ${esc(name)}. It stays on this device.">${esc(label)}</button>`;
/** "📖 p. 122": opens the DM's own PDF of that book at the printed page. Nothing if it isn't one of their books. */
export function pageLink(book, printed, label = '') {
  const b = bookNamed(book), n = parseInt(printed, 10); if (!b || !n) return '';
  return pdfButton(b.name, pdfPage(b, n), label || `📖 p. ${n}`);
}

const store = (mode, f) => new Promise((done, bad) => {
  const q = indexedDB.open('worldbook-books', 1); q.onupgradeneeded = () => q.result.createObjectStore('pdf'); q.onerror = () => bad(q.error);
  q.onsuccess = () => { const db = q.result, t = db.transaction('pdf', mode), r = f(t.objectStore('pdf')); t.oncomplete = () => { db.close(); done(r.result); }; t.onerror = t.onabort = () => { db.close(); bad(t.error); }; };
});
const urls = new Map();

async function openAt(name, page, tab) {
  const url = urls.get(name) || URL.createObjectURL(await store('readonly', s => s.get(name))); urls.set(name, url);
  tab.location.replace(`${url}#page=${page}`);
}
if (typeof document?.addEventListener === 'function') document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-pdf]'); if (!b) return; e.preventDefault();
  const { pdf, page } = b.dataset, say = t => { let s = b.nextElementSibling; if (!s?.matches('.pdf-said')) { s = document.createElement('span'); s.className = 'pdf-said'; s.setAttribute('role', 'status'); b.after(s); } s.textContent = ` ${t}`; };
  const tab = window.open('', '_blank'); let have = urls.has(pdf);      // opened straight away, or the browser blocks it
  if (!have) try { have = !!(await store('readonly', s => s.count(pdf))); } catch { have = false; }
  if (have) { if (tab) openAt(pdf, page, tab).catch(() => { tab.close(); say('That didn’t open. Choose the file again.'); }); else say('Your browser blocked the new tab. Allow pop-ups for this site.'); return; }
  tab?.close();
  const f = document.createElement('input'); f.type = 'file'; f.accept = 'application/pdf,.pdf';
  say('Choose your PDF of the book once. It stays on this device.');
  f.addEventListener('change', async () => {
    const file = f.files[0]; if (!file) return;
    if (!(await file.slice(0, 1024).text()).includes('%PDF')) { say('That isn’t a PDF.'); return; }
    try { await store('readwrite', s => s.put(file, pdf)); say('Saved on this device. Press it again to open the page.'); } catch { urls.set(pdf, URL.createObjectURL(file)); say('This browser won’t keep it, so choose it again next time. Press the button to open the page.'); }
  });
  f.click();
});
