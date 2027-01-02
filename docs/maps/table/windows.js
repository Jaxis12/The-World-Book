// Windows that float over the table: the World Book, and a player's own sheet and notes. They are the real pages, in a frame, so what somebody changes there is saved as always.
// Drag one by its bar, pull its corner to resize it, put it away and take it back where it was. Each browser remembers where its windows were. Which windows there are, site.js says.
import { front as up, leave } from './panels.js';
const KEEP = 'worldbook.tablewindows.v1', esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), lim = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v));
/** nav: where the buttons go. Answers { set(list), open(id, page), has(id) }. list: [{ id, label, tip, url, page }], page: the part of the address after the #. */
export function windows(nav) {
  const all = new Map(); let list = [], kept = {}; try { kept = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { /* new places */ }
  const save = () => { for (const [id, w] of all) kept[id] = { ...w.at, page: w.page }; try { localStorage.setItem(KEEP, JSON.stringify(kept)); } catch { /* not remembered */ } };
  const put = w => { const a = w.at; a.w = lim(a.w, 320, innerWidth - 16); a.h = lim(a.h, 220, innerHeight - 16); a.x = lim(a.x, 8, innerWidth - a.w - 8); a.y = lim(a.y, 8, innerHeight - a.h - 8); Object.assign(w.el.style, { left: `${a.x}px`, top: `${a.y}px`, width: `${a.w}px`, height: `${a.h}px` }); };
  const front = w => up(`win:${w.id}`, z => { w.el.style.zIndex = z; });
  const tell = () => { for (const b of nav.querySelectorAll('[data-win]')) { const w = all.get(b.dataset.win); b.setAttribute('aria-pressed', !!w && !w.el.hidden); b.classList.toggle('away', !!w && w.el.hidden); } };
  const hide = w => { w.el.hidden = true; save(); tell(); nav.querySelector(`[data-win="${w.id}"]`)?.focus(); }, shut = w => { save(); w.el.remove(); leave(`win:${w.id}`); all.delete(w.id); tell(); nav.querySelector(`[data-win="${w.id}"]`)?.focus(); };
  const here = w => { try { return w.frame.contentWindow.location.hash; } catch { return ''; } };
  function make(o, page) {
    const room = document.getElementById('map').getBoundingClientRect(), n = list.indexOf(o), old = kept[o.id] || {}, w = { id: o.id, page: page || (o.keep && old.page) || o.page, at: { w: old.w || 620, h: old.h || Math.min(760, room.height - 62), x: old.x ?? room.left + 14 + n * 50, y: old.y ?? room.top + 52 + n * 36 } }, el = document.createElement('section'); w.el = el;
    el.className = 'win'; el.setAttribute('aria-label', o.label); el.innerHTML = `<header><b>${esc(o.label)}</b><button data-w="back" title="Back" aria-label="Back">←</button><button data-w="hide" title="Put away. The button at the top brings it back as it was." aria-label="Put away">–</button><button data-w="shut" title="Close" aria-label="Close">✕</button></header><iframe title="${esc(o.label)}" src="${esc(o.url + w.page)}"></iframe><i class="grip" title="Drag to resize"></i>`;
    w.frame = el.querySelector('iframe'); document.body.append(el); all.set(o.id, w); put(w); front(w);
    w.frame.onload = () => { try { const v = w.frame.contentWindow; v.addEventListener('hashchange', () => { w.page = here(w) || w.page; save(); }); v.addEventListener('pointerdown', () => front(w)); } catch { /* a page from elsewhere */ } };
    el.addEventListener('pointerdown', () => front(w)); el.addEventListener('click', e => { const k = e.target.closest('[data-w]')?.dataset.w; if (k === 'hide') hide(w); else if (k === 'shut') shut(w); else if (k === 'back' && here(w) !== o.page) try { w.frame.contentWindow.history.back(); } catch { /* nothing to go back to */ } });
    const pull = (from, on) => from.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button')) return; e.preventDefault(); const s = { ...w.at }, x = e.clientX, y = e.clientY; from.setPointerCapture(e.pointerId); document.body.classList.add('pulling'); const move = v => { on(s, v.clientX - x, v.clientY - y); put(w); }, up = () => { from.removeEventListener('pointermove', move); document.body.classList.remove('pulling'); save(); }; from.addEventListener('pointermove', move); from.addEventListener('lostpointercapture', up, { once: true }); });
    pull(el.querySelector('header'), (s, a, b) => { w.at.x = s.x + a; w.at.y = s.y + b; }); pull(el.querySelector('.grip'), (s, a, b) => { w.at.w = Math.min(s.w + a, innerWidth - s.x - 8); w.at.h = Math.min(s.h + b, innerHeight - s.y - 8); });
    return w;
  }
  const open = (id, page) => { const o = list.find(x => x.id === id); if (!o) return; let w = all.get(id); if (!w) w = make(o, page); else { w.el.hidden = false; put(w); front(w); if (page && here(w) !== page) try { w.frame.contentWindow.location.hash = page; } catch { w.frame.src = o.url + page; } } save(); tell(); };
  nav.addEventListener('click', e => { const id = e.target.closest('[data-win]')?.dataset.win; if (!id) return; const w = all.get(id); if (w && !w.el.hidden) hide(w); else open(id); }); addEventListener('resize', () => all.forEach(put));
  return { open, has: id => list.some(o => o.id === id), set(l) { list = l || []; nav.innerHTML = list.map(o => `<button data-win="${esc(o.id)}" aria-pressed="false" title="${esc(o.tip || '')}">${esc(o.label)}</button>`).join(''); tell(); } };
}
