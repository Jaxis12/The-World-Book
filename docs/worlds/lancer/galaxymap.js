// The hologram: a dark sky, a globe in thin lines of light with a beam from below, and what stands on a level as dots with names and dotted strings between them.
// It knows nothing of campaigns: hologram(host, on) gives { show(level) }, and tells its page what somebody does. Everything can be done by mouse, finger and keyboard.
import { esc } from '../../js/shared/text.js';
import { gestures } from '../../js/shared/ui.js';
import { fit } from './galaxynodes.js';
import { still } from './look.js';

// a globe seen from a little above: only the lines on our side (the mock-up's, looks/page3.html)
const GLOBE = (() => {
  const R = 500, T = .62, D = Math.PI / 180, pt = (la, lo) => { const x = Math.cos(la) * Math.sin(lo), y = Math.sin(la), z = Math.cos(la) * Math.cos(lo); return [x, y * Math.cos(T) - z * Math.sin(T), y * Math.sin(T) + z * Math.cos(T)]; };
  const line = f => { let d = '', on = false; for (let i = 0; i <= 90; i++) { const [x, y, z] = pt(...f(i / 90)); if (z > 0) { d += `${on ? 'L' : 'M'}${(R + x * R).toFixed(1)} ${(R - y * R).toFixed(1)}`; on = true; } else on = false; } return `<path d="${d}"/>`; };
  let o = ''; for (let la = -15; la < 90; la += 15) o += line(k => [la * D, k * 2 * Math.PI]); for (let lo = 0; lo < 360; lo += 15) o += line(k => [(-15 + k * 105) * D, lo * D]); return `${o}<circle cx="500" cy="500" r="499"/>`;
})();
/** The sky behind a page. deep: how far in you are, 0 among the stars; the globe comes closer. */
export const skyHtml = (deep = 0) => `<div class="ln-g-sky d${Math.min(3, deep)}" aria-hidden="true"><div><i class="stars"></i><i class="beam"></i><svg viewBox="0 0 1000 1000">${GLOBE}</svg><i class="scan"></i></div></div>`;

/** The sign of each kind, in thin lines, in a box from -22 to 22. */
const SIGN = {
  world: '<circle class="f" r="8.500"/><ellipse rx="19.500" ry="7" transform="rotate(-18)"/>',
  theater: '<path d="M0-18L15.600-9V9L0 18L-15.600 9V-9Z"/><path class="f" d="M0-7L6 0L0 7L-6 0Z"/>',
  place: '<path d="M0-14L14 0L0 14L-14 0Z"/><circle class="f" r="4.500"/>',
  person: '<circle class="f" cy="-6" r="5.500"/><path d="M-12 13C-12 3-6 2 0 2S12 3 12 13"/>',
  faction: '<path d="M-10 17V-16"/><path class="f" d="M-10-15H12L6-8L12-1H-10Z"/>',
  mission: '<path class="f" d="M0-15L13-2V6L0-7L-13 6V-2Z"/><path d="M0 0L13 13M0 0L-13 13"/>',
  note: '<path d="M-10-13H10V13H-10Z"/><path d="M-5-6H5M-5 0H5M-5 6H1"/>',
};
export const sign = (kind, kids = 0) => `<svg viewBox="-22 -22 44 44" aria-hidden="true">${SIGN[kind] || SIGN.note}${Array.from({ length: Math.min(9, kids) }, (_, i) => { const a = -2.2 + i * .42; return `<circle class="m" cx="${(Math.cos(a) * 19.5).toFixed(1)}" cy="${(Math.sin(a) * 19.5).toFixed(1)}" r="1.900"/>`; }).join('')}</svg>`;

/**
 * on: { pick(id | ''), open(id), move(id, x, y), into(id, up), out(id), line(id), menu(id, x, y), tied(id), can(id) }, all but pick and open optional.
 * show({ nodes: [{ id, name, kind, x, y, kids, hidden, done, holds, pic }], lines: [{ id, a, b, label, hidden }], sel, tying, level, label, from: [x, y] })
 */
export function hologram(host, on) {
  host.classList.add('ln-g-stage'); host.setAttribute('role', 'group'); host.innerHTML = '<svg class="ln-g-lines"></svg><div class="ln-g-dots"></div><div class="ln-g-out" hidden>Let go here to take it out</div>';
  const svg = host.firstElementChild, box = host.children[1], out = host.children[2], el = id => box.querySelector(`[data-n="${CSS.escape(id)}"]`); let now = null, at = {}, held = null, wide = 0, nudge = 0, asked = 0, size = new Map();
  const can = id => !!on.can?.(id), W = () => box.clientWidth, H = () => box.clientHeight;
  function show(v) {
    const key = document.activeElement?.closest?.('[data-n]')?.dataset.n, line = document.activeElement?.closest?.('[data-l]')?.dataset.l; if (held) { asked = v; return; } const first = !now || now.level !== v.level; now = v; host.setAttribute('aria-label', v.label || 'The map');
    box.innerHTML = v.nodes.map(n => `<button type="button" class="ln-g-dot${n.id === v.sel ? ' on' : ''}${n.hidden ? ' hush' : ''}${n.done ? ' done' : ''}" data-n="${esc(n.id)}" data-k="${n.kind}"${n.kind === 'mission' ? ' data-c="ember"' : ''} aria-pressed="${n.id === v.sel}">${n.pic ? `<img src="${esc(n.pic)}" alt="">` : ''}${sign(n.kind, n.kids)}<span><b>${esc(n.name)}</b><span class="sr">, ${esc(n.says || n.kind)}</span></span></button>`).join('');
    lay(); if (key) el(key)?.focus({ preventScroll: true }); else if (line) svg.querySelector(`[data-l="${CSS.escape(line)}"]`)?.focus({ preventScroll: true });
    if (first && v.from && !still()) { box.style.transformOrigin = svg.style.transformOrigin = `${v.from[0]}% ${v.from[1]}%`; for (const x of [box, svg]) { x.classList.remove('in'); void x.offsetWidth; x.classList.add('in'); } }
  }
  /** Measures the names and puts everything in its place. */
  function lay() {
    if (!now) return; wide = W(); const under = wide < 620, l = now.nodes.map(n => { const s = el(n.id).lastElementChild.firstElementChild; return { id: n.id, x: n.x, y: n.y, w: s.offsetWidth + (under ? 0 : 10), h: s.offsetHeight }; });
    size = new Map(l.map(n => [n.id, n])); host.classList.toggle('under', under); const area = l.reduce((s, n) => s + (under ? Math.max(52, n.w + 8) * (n.h + 54) : (n.w + 56) * Math.max(50, n.h + 8)), 0); host.style.setProperty('--need', `${Math.round(under ? area * 2 / Math.max(200, wide) + 80 : area * 1.9 / Math.max(300, wide))}px`);
    at = fit(l, wide, H(), { under }); for (const n of now.nodes) put(n.id); lines();
  }
  const put = id => { const e = el(id), p = at[id]; if (!e || !p) return; e.style.left = `${p.x}px`; e.style.top = `${p.y}px`; e.classList.toggle('l', p.side === 'l'); };
  function lines() {
    svg.setAttribute('viewBox', `0 0 ${W()} ${H()}`); const busy = [], under = W() < 620;      // words on a string only where they cover no name and no other words; the chosen thing's strings come first
    for (const n of now.nodes) { const p = at[n.id], s = size.get(n.id); if (!p || !s) continue; const v = Math.max(22, s.h / 2), h = Math.max(22, s.w / 2); busy.push(under ? [p.x - h, p.y - 22, p.x + h, p.y + 22 + s.h] : p.side === 'l' ? [p.x - 22 - s.w, p.y - v, p.x + 22, p.y + v] : [p.x - 22, p.y - v, p.x + 22 + s.w, p.y + v]); }
    const free = (x, y, words) => { const w = words.length * 4 + 6, b = [x - w, y - 15, x + w, y + 6]; if (b[0] < 0 || b[2] > W() || busy.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return false; busy.push(b); return true; }, mine = l => !!now.sel && [l.a, l.b].includes(now.sel);
    svg.innerHTML = [...now.lines].sort((a, b) => mine(b) - mine(a)).map(l => {
      const p = at[l.a], q = at[l.b]; if (!p || !q) return ''; const d = Math.hypot(q.x - p.x, q.y - p.y) || 1, ux = (q.x - p.x) / d, uy = (q.y - p.y) / d, r = Math.min(26, d / 2 - 2), a = [p.x + ux * r, p.y + uy * r], z = [q.x - ux * r, q.y - uy * r], where = l.label && (now.lines.length <= 8 || mine(l)) ? [.5, .38, .62, .28, .72].map(t => [a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t - 6]).find(q => free(...q, l.label)) : null;
      const path = `M${a.map(v => v.toFixed(1)).join(' ')}L${z.map(v => v.toFixed(1)).join(' ')}`, press = on.line && l.id; return `<g class="ln-g-tie${l.hidden ? ' hush' : ''}${now.sel && [l.a, l.b].includes(now.sel) ? ' on' : ''}"${press ? ` data-l="${esc(l.id)}" tabindex="0" role="button" aria-label="${esc(l.says || 'A string')}"` : ''}>${press ? `<path class="hit" d="${path}"/>` : ''}<path d="${path}"/>${where ? `<text x="${where[0].toFixed(1)}" y="${where[1].toFixed(1)}">${esc(l.label)}</text>` : ''}</g>`; }).join('');
  }
  // ---- mouse, finger, keyboard
  const over = p => { let best = '', d0 = 34; for (const n of now.nodes) { if (n.id === held?.id || !n.holds) continue; const q = at[n.id], d = Math.hypot(q.x - p.x, q.y - p.y); if (d < d0) { best = n.id; d0 = d; } } return best; }, pc = (v, all) => Math.round(Math.max(2, Math.min(98, v / all * 100)) * 10) / 10;
  const outside = p => { const o = out.getBoundingClientRect(), r = host.getBoundingClientRect(); return !out.hidden && p.x > o.left - r.left && p.x < o.right - r.left && p.y > o.top - r.top && p.y < o.bottom - r.top; };
  gestures(host, {
    skip: e => e.type === 'wheel' || !!e.target.closest?.('.ln-g-tie'), pan() {}, zoom() {},
    what: e => { const id = e.target.closest?.('[data-n]')?.dataset.n; return id && on.move && !now.tying && can(id) ? { id } : null; },
    grab: t => { held = { id: t.id, into: '', out: false }; el(t.id)?.classList.add('up'); out.hidden = !now.level; },
    drag: (dx, dy, p, t) => { const q = at[t.id]; q.x = Math.max(0, Math.min(W(), q.x + dx)); q.y = Math.max(0, Math.min(H(), q.y + dy)); put(t.id); lines(); const to = over(q), away = outside(p); held.out = away; if (to !== held.into) { if (held.into) el(held.into)?.classList.remove('take'); held.into = to; if (to) el(to)?.classList.add('take'); } out.classList.toggle('on', away); },
    drop: (t, g) => { const h = held, q = at[t.id]; held = null; out.hidden = true; out.classList.remove('on'); el(t.id)?.classList.remove('up'); if (h.into) el(h.into)?.classList.remove('take'); if (g.moved) { if (h.out) on.out?.(t.id); else if (h.into) on.into?.(t.id, h.into); else on.move(t.id, pc(q.x, W()), pc(q.y, H())); } if (asked) { const v = asked; asked = 0; show(v); } },
    menu: e => { const id = e.target.closest?.('[data-n]')?.dataset.n; if (id && !now.tying) on.menu?.(id, e.clientX, e.clientY); },
  });
  host.addEventListener('click', e => { const l = e.target.closest('[data-l]')?.dataset.l, id = e.target.closest('[data-n]')?.dataset.n; if (l) return on.line(l); if (id && now.tying) return on.tied(id); if (id && id === now.sel && now.nodes.find(n => n.id === id)?.holds) return on.open(id); on.pick(id || ''); });
  host.addEventListener('keydown', e => {
    const l = e.target.closest('[data-l]')?.dataset.l, id = e.target.closest('[data-n]')?.dataset.n; if (l && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return on.line(l); }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!id || !d || !on.move || now.tying || !can(id)) return; e.preventDefault(); const q = at[id], s = e.shiftKey ? 40 : 10; q.x = Math.max(0, Math.min(W(), q.x + d[0] * s)); q.y = Math.max(0, Math.min(H(), q.y + d[1] * s)); put(id); lines(); clearTimeout(nudge); nudge = setTimeout(() => on.move(id, pc(q.x, W()), pc(q.y, H())), 500);
  });
  const ro = new ResizeObserver(() => { if (!held && now) lay(); }); ro.observe(host); document.fonts?.ready.then(() => { if (now && !held) lay(); });
  return { show, lay, spot: id => { const p = at[id]; return p ? [pc(p.x, W()), pc(p.y, H())] : [50, 50]; }, busy: () => !!held, end() { ro.disconnect(); clearTimeout(nudge); } };
}
