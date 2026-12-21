// Small pieces the story, notes and bookmarks share: pop-ups, menus, messages with Undo, icons, and fingers and mouse.
import { esc } from './statblock.js';
import { COLORS } from './itemrules.js';

const P = { drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', shut: 'M3 3l18 18M10 6c8-2 12 6 12 6s-1 2-3 4M6 7c-3 2-4 5-4 5s4 7 10 7c2 0 3-.500 4-1',
  string: 'M5 5a2 2 0 1 0 .1 0M19 17a2 2 0 1 0 .1 0M6 8c1 8 5 1 7 5s1 5 4 6', undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M16 5l4 4-4 4M20 9H10a6 6 0 0 0 0 12h3', more: 'M4.500 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0M11 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0M17.500 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0', close: 'M6 6l12 12M18 6L6 18', swords: 'M5 4l11 11M19 4L8 15M13 18l5-5M11 18l-5-5M16 16l3 4M8 16l-3 4', mark: 'M6 3h12v18l-6-5-6 5z', play: 'M7 4l13 8-13 8z', map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14', pin: 'M12 14v7M8 4h8l-1 6 3 4H6l3-4z', copy: 'M8 8h12v12H8zM4 16V4h12', front: 'M4 4h10v10H4zM18 10v8h-8', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-4 2.5-6 6-6s6 2 6 6M16 4.5a3.5 3.5 0 0 1 0 6M17.5 14.5c2.2.8 3.5 2.6 3.5 5.5', list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', out: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', tidy: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', key: 'M4 6h3M4 12h3M4 18h3M10 6h10M10 12h10M10 18h10' };
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
export const btn = (act, ic, said, more = '') => `<button type="button" data-do="${act}" title="${esc(said)}" aria-label="${esc(said)}" ${more}>${icon(ic)}</button>`;

/** A pop-up form. Resolves with its FormData (plus .button, the one pressed), or null if closed. ready(form) can wire things up. */
export function ask(title, body, { yes = 'Save', danger = false, more = '', ready, wide = false } = {}) {
  return new Promise(done => {
    const d = document.createElement('dialog'), was = document.activeElement; d.className = `pop${wide ? ' wide' : ''}`;
    d.innerHTML = `<form method="dialog" autocomplete="off"><header><h2>${esc(title)}</h2><button type="button" class="x" aria-label="Close">${icon('close')}</button></header><div class="pop-body">${body}</div><footer>${more}${yes ? `<button class="btn primary${danger ? ' danger' : ''}" value="yes">${esc(yes)}</button>` : ''}</footer></form>`;
    document.body.append(d); const f = d.firstElementChild; let out = null;
    const end = () => { d.remove(); window.removeEventListener('hashchange', end); if (was?.isConnected) was.focus({ preventScroll: true }); done(out); };
    f.addEventListener('submit', e => { out = new FormData(f); out.button = e.submitter?.value || 'yes'; });
    d.addEventListener('close', end); window.addEventListener('hashchange', end); d.querySelector('.x').onclick = () => d.close();
    let down = null; d.addEventListener('pointerdown', e => { down = e.target; }); d.addEventListener('click', e => { if (e.target === d && down === d && !f.querySelector('textarea, input:not([type=radio], [type=checkbox], [type=search])')) d.close(); });
    d.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); f.requestSubmit(f.querySelector('[value=yes]')); } });
    d.showModal(); ready?.(f, d); (f.querySelector('[autofocus]') || f.querySelector('.pop-body input:not([type=file]), .pop-body textarea, .pop-body select, footer .btn'))?.focus();
  });
}
/** A short message at the bottom. act: a button such as Undo. */
let note = null, noteTimer = 0;
export function say(text, act, f) {
  note?.remove(); clearTimeout(noteTimer); note = document.createElement('div'); note.className = 'toast'; note.setAttribute('role', 'status');
  note.innerHTML = `<span>${esc(text)}</span>${act ? `<button type="button">${esc(act)}</button>` : ''}`; const n = note; (document.querySelector('dialog[open]') || document.body).append(n);
  n.querySelector('button')?.addEventListener('click', () => { n.remove(); f(); }); noteTimer = setTimeout(() => n.remove(), act ? 9000 : 4500);
}
/** A menu at a place on the screen: [[label, f, {icon, danger, on}], '-', {html, f}] */
export function menu(x, y, list) {
  document.querySelector('.menu')?.remove(); const m = document.createElement('div'), was = document.activeElement; m.className = 'menu'; m.setAttribute('role', 'menu'); m.popover = 'manual';
  m.innerHTML = list.map((it, i) => (it === '-' ? '<hr>' : Array.isArray(it) ? `<button type="button" role="menuitem" data-i="${i}" class="${it[2]?.danger ? 'danger' : ''}">${it[2]?.icon ? icon(it[2].icon) : ''}<span>${esc(it[0])}</span></button>` : `<div data-h="${i}">${it.html}</div>`)).join('');
  document.body.append(m); m.showPopover?.(); const r = m.getBoundingClientRect();
  m.style.left = `${Math.max(8, Math.min(innerWidth - r.width - 8, x))}px`; m.style.top = `${Math.max(8, Math.min(innerHeight - r.height - 8, y))}px`;
  const end = () => { m.remove(); removeEventListener('pointerdown', off, true); removeEventListener('keydown', key, true); removeEventListener('hashchange', end); removeEventListener('wheel', off, true); }, off = e => { if (!m.contains(e.target)) end(); };
  const key = e => { const b = [...m.querySelectorAll('button')], i = b.indexOf(document.activeElement); if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); was?.focus?.({ preventScroll: true }); } if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); b[(i + (e.key === 'ArrowDown' ? 1 : b.length - 1)) % b.length]?.focus(); } };
  setTimeout(() => { addEventListener('pointerdown', off, true); addEventListener('wheel', off, true); }); addEventListener('keydown', key, true); addEventListener('hashchange', end);
  m.addEventListener('click', e => { const b = e.target.closest('[data-i]'), h = e.target.closest('[data-h]'); if (b) { end(); list[b.dataset.i][1](); } else if (h && list[h.dataset.h].f(e.target) !== false) end(); });
  m.querySelector('button')?.focus({ preventScroll: true });
}
/** Colour dots to pick from. names: what the colours stand for. */
export const dots = (on, names = {}, none = true) => `<span class="dots">${none ? `<button type="button" data-color="" class="none${on ? '' : ' on'}" title="No colour" aria-label="No colour"></button>` : ''}${Object.entries(COLORS).map(([k, v]) => `<button type="button" data-color="${k}" class="${k === on ? 'on' : ''}" style="background:${v}" title="${esc(names[k] || k)}" aria-label="${esc(names[k] ? `${k}: ${names[k]}` : k)}"></button>`).join('')}</span>`;

/**
 * Fingers and mouse on something you can drag around. With a mouse, things move as soon as you drag them. With a finger, hold
 * for a moment to pick something up, so a swipe always moves the view. Right-click or hold without moving is the menu.
 * on: { what(e) -> a thing that can be dragged or null, pan(dx, dy), zoom(factor, x, y), grab(thing), drag(dx, dy, p, thing), drop(thing), tap(e, p), menu(e, p), skip(e) }
 */
export function gestures(el, on) {
  const pts = new Map(); let g = null, hold = 0, quiet = 0;
  const here = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const pick = () => { if (!g) return; g.mode = 'drag'; on.grab?.(g.thing); navigator.vibrate?.(12); el.classList.add('dragging'); };
  el.addEventListener('pointerdown', e => {
    if (on.skip?.(e)) return; if (e.button === 1) e.preventDefault(); else if (e.button) return;
    const p = here(e); pts.set(e.pointerId, p); clearTimeout(hold);
    if (pts.size === 1) {
      const thing = e.button === 1 ? null : on.what?.(e, p) ?? null; g = { p, e, thing, mode: 'wait', touch: e.pointerType !== 'mouse' };
      if (g.touch) hold = setTimeout(() => { if (g?.mode !== 'wait') return; if (g.thing) { pick(); g.held = true; } else { g.mode = 'done'; on.menu?.(g.e, g.p); } }, 380);
    } else if (g) { if (g.mode === 'drag') on.drop?.(g.thing, g); g.mode = 'pinch'; }
  });
  const move = e => {
    if (!pts.has(e.pointerId) || !g) return; const was = pts.get(e.pointerId), p = here(e);
    if (pts.size === 2) { const o = [...pts].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(was.x - o.x, was.y - o.y), d1 = Math.hypot(p.x - o.x, p.y - o.y); pts.set(e.pointerId, p); on.pan((p.x - was.x) / 2, (p.y - was.y) / 2); if (d0 > 5) on.zoom(d1 / d0, (p.x + o.x) / 2, (p.y + o.y) / 2); return; }
    if (g.mode === 'wait') { if (Math.hypot(p.x - g.p.x, p.y - g.p.y) < (g.touch ? 9 : 4)) return; clearTimeout(hold); if (g.thing && !g.touch) pick(); else g.mode = 'pan'; }
    if (g.mode !== 'pan' && g.mode !== 'drag') return;
    if (!el.hasPointerCapture(e.pointerId)) try { el.setPointerCapture(e.pointerId); } catch { /* already up */ }
    pts.set(e.pointerId, p); if (g.mode === 'drag') { g.moved = true; on.drag(p.x - was.x, p.y - was.y, p, g.thing); } else on.pan(p.x - was.x, p.y - was.y);
  };
  const up = e => {
    clearTimeout(hold); if (!pts.delete(e.pointerId) || !g || pts.size) return; const was = g; g = null; el.classList.remove('dragging');
    if (was.mode === 'drag') { on.drop?.(was.thing, was); if (was.held && !was.moved) on.menu?.(e, was.p); }
    if (was.mode !== 'wait') quiet = performance.now(); else if (e.type === 'pointerup') on.tap?.(e, was.p);
  };
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('click', e => { if (performance.now() - quiet < 80) { e.preventDefault(); e.stopPropagation(); } }, true);      // the click after a drag
  el.addEventListener('contextmenu', e => { if (on.skip?.(e) || e.target.closest?.('a[href], input, textarea')) return; e.preventDefault(); if (e.pointerType !== 'touch') on.menu?.(e, here(e)); });
  el.addEventListener('dragstart', e => e.preventDefault());
  el.addEventListener('wheel', e => { if (on.skip?.(e)) return; e.preventDefault(); const p = here(e); if (e.ctrlKey || !on.wheelPans || (!e.deltaX && Math.abs(e.deltaY) >= 100 && Number.isInteger(e.deltaY))) on.zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey && Math.abs(e.deltaY) < 50 ? 0.01 : 0.0015)), p.x, p.y); else on.pan(-e.deltaX, -e.deltaY); }, { passive: false });
}

/** A picture file, shrunk to something that loads quickly. */
export async function shrink(file, most = 2400, limit = 1400000) {
  let img; try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('That file isn’t a picture this browser can open.'); }
  for (let side = Math.min(most, Math.max(img.width, img.height)), q = 0.86; ; side *= 0.8, q = Math.max(0.6, q - 0.06)) {
    const k = side / Math.max(img.width, img.height), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    let b = await new Promise(r => c.toBlob(r, 'image/webp', q));
    if (!b || b.type !== 'image/webp') { const x = c.getContext('2d'); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); }
    if (!b) throw new Error('This browser couldn’t shrink that picture.');
    if (b.size <= limit || side < 300) return { blob: b, w: c.width, h: c.height };
  }
}
/** The story's styles load with the first page that needs them. */
let styled = null;
export const styles = () => (styled ||= new Promise(done => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/story.css', import.meta.url).href; l.onload = l.onerror = () => done(); document.head.append(l); }));

/** A long trail of links, with its middle behind a button that shows the rest. */
export const trail = all => (all.length < 8 ? all : [...all.slice(0, 2), `<button type="button" class="linklike dots3" title="Show the ones between" aria-label="Show the ones between" onclick="this.nextElementSibling.hidden=false;this.remove()">…</button><i hidden>${all.slice(2, -3).join(' › ')}</i>`, ...all.slice(-3)]).join(' › ');

// Redrawing between a press and its click would lose the click: what was pressed isn't there any more. So redraws wait for the release.
let held = false; const later = new Set();
const press = () => { held = true; }, release = () => setTimeout(() => { held = false; const all = [...later]; later.clear(); for (const f of all) f(); }, 20);
for (const e of ['pointerdown', 'mousedown']) addEventListener(e, press, true); for (const e of ['pointerup', 'pointercancel', 'mouseup', 'dragend', 'blur']) addEventListener(e, x => { if (x.type !== 'blur' || x.target === window) release(); }, true);
/** Runs f now, or as soon as the mouse or finger is up. The same f waits only once. */
export const calm = f => { if (held) later.add(f); else f(); };
