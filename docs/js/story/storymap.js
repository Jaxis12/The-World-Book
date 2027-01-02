// The bubble map: bubbles inside bubbles, as deep as you like, tied together with strings.
// Everything is measured from the bubble you're in (the frame), not from the top, so the thousandth bubble down is as sharp as the first.
import { badge as flag, marksOn, markIt } from '../together/marks.js';
import { usesOf } from '../together/options.js';
import { esc } from '../shared/text.js';
import { TYPES, COLORS, spot } from '../shared/savedrules.js';
import { icon, btn, menu, gestures, say, dots, trail } from '../shared/ui.js';
import { editFight, sums, playersOf } from '../../worlds/dnd/combat/fights.js';
import { pasteBlock, copyBlock } from './blocks.js';

const OPEN = 110;      // a bubble this big (its radius in pixels) shows what's inside
const KIND = { place: 'green', person: 'blue', group: 'purple', event: 'orange', item: 'yellow', quest: 'red', lore: 'teal' };
export const colorOf = d => COLORS[d.color || KIND[d.type]];
const wrap = (t, n) => { const out = ['']; for (const w of t.split(/\s+/)) { const l = out[out.length - 1]; if (l && (l + ' ' + w).length > n) out.push(w); else out[out.length - 1] = l ? `${l} ${w}` : w; } return out; };

export function mapView(S, host, at) {
  host.innerHTML = `<nav class="st-crumbs" aria-label="Where you are"></nav>
    <div class="st-map"><svg role="group" aria-label="Story map"></svg>
      <div class="st-tools">${S.edit ? `<button type="button" data-do="add" class="main">${icon('plus')} Add a bubble</button>${S.dm ? `<button type="button" data-do="paste" title="A place, person or quest as text, or a ready-made one">${icon('copy')} Add a template</button>` : ''}<button type="button" data-do="tie" aria-pressed="false">${icon('string')} Tie a string</button>` : ''}<label class="st-find"><input list="stNames" placeholder="Find a name" aria-label="Find a name"><datalist id="stNames"></datalist></label></div>
      <p class="st-tip" hidden></p><div class="st-legend"></div>
      <div class="st-zoom">${btn('in', 'plus', 'Zoom in')}${btn('out', 'minus', 'Zoom out')}${btn('fit', 'fit', 'See everything')}</div></div>
    <p class="hint st-key">Click a bubble to open its board. Scroll or pinch to zoom, and zoom into a bubble to see the ones inside. ${S.edit ? 'Drag a bubble to move it, or into another one to put it inside. On a phone, hold it first. Right-click or hold for more.' : 'Drag the background to move around.'}</p>`;
  const $ = s => host.querySelector(s), svg = $('svg'), map = $('.st-map'), tip = $('.st-tip');
  const cam = S.cams.map ||= { frame: '', x: 0, y: 0, k: 0 };
  if (cam.frame && !S.by.get(cam.frame)) Object.assign(cam, { frame: '', x: 0, y: 0, k: 0 });
  let W = 600, H = 400, drawn = [], frame = 0, anim = 0, flying = false, P = new Map(), top = '', tie = null, lit = '', over = '', crumbAt = null, dead = false;
  const D = id => S.by.get(id)?.d, kidsOf = up => S.kids.get(up) || [];

  // ---- where everything is, in pixels
  function places() {
    P = new Map(); let id = cam.frame, r = cam.k, x = W / 2 - cam.x * r, y = H / 2 - cam.y * r; P.set(id, { x, y, r }); top = id;
    while (id && r < 1e7) { const b = D(id), up = S.by.get(id).up; r /= b.r; x -= b.x * r; y -= b.y * r; id = up; P.set(id, { x, y, r }); top = id; }
  }
  /** A bubble's place, or null if it's so far out that it can't be on the screen. */
  function px(id) {
    if (P.has(id)) return P.get(id); if (!id) return null;
    const b = S.by.get(id), u = b && px(b.up), p = u && { x: u.x + b.d.x * u.r, y: u.y + b.d.y * u.r, r: b.d.r * u.r }; P.set(id, p || null); return p || null;
  }
  const ups = id => { const out = [id]; while (id) { id = S.by.get(id).up; out.push(id); } return out; };

  function draw() {
    frame = 0; if (dead || !svg.isConnected) return;
    W = map.clientWidth || W; H = map.clientHeight || H; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); if (!cam.k) { fly('', true); return; }
    places(); const focus = document.activeElement?.dataset?.b; drawn = [];
    const shown = id => { let best = ''; for (const u of ups(id).reverse()) { if (!u) continue; const p = px(u); if (!p) { best = ''; continue; } const up = S.by.get(u).up; if (up && px(up) && px(up).r < OPEN) break; best = u; } return best; };
    const ties = new Map();
    for (const t of S.strings) {
      if (!S.by.has(t.d.a) || !S.by.has(t.d.b)) continue;
      const a = shown(t.d.a), b = shown(t.d.b); if (!a || !b || a === b) continue;
      const A = ups(a), B = ups(b); if (A.includes(b) || B.includes(a)) continue;
      const meet = A.find(u => B.includes(u)), key = [a, b].sort().join(); if (!ties.has(meet)) ties.set(meet, new Map());
      const m = ties.get(meet); if (m.has(key)) m.get(key).list.push(t); else m.set(key, { a, b, list: [t] });
    }
    const line = ({ a, b, list }) => {
      const p = px(a), q = px(b), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < p.r + q.r + 2 || d > 1e6) return '';
      const ux = (q.x - p.x) / d, uy = (q.y - p.y) / d, x1 = p.x + ux * p.r, y1 = p.y + uy * p.r, x2 = q.x - ux * q.r, y2 = q.y - uy * q.r, gap = d - p.r - q.r, bend = Math.min(26, gap * 0.16), mx = (x1 + x2) / 2 - uy * bend, my = (y1 + y2) / 2 + ux * bend;
      const text = [...new Set(list.map(t => t.d.label).filter(Boolean))].join(', '), path = `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`, c = COLORS[list[0].d.color], mine = list.find(t => S.can(t));
      return `<g class="st-tieg${mine && list.every(t => t.see === 'none') ? ' secret' : ''}${mine ? ' can' : ''}" data-s="${(mine || list[0]).id}"><path class="hit" d="${path}"/><path class="st-string" ${c ? `style="stroke:color-mix(in srgb, ${c} 62%, #4a2a18)"` : ''} d="${path}"/>${text && gap > text.length * 5 + 6 ? `<text class="st-tie" x="${((x1 + x2) / 4 + mx / 2).toFixed(1)}" y="${((y1 + y2) / 4 + my / 2 - 4).toFixed(1)}">${esc(text)}</text>` : ''}</g>`;
    };
    const pinsOn = id => S.pins.get(id)?.length || 0;
    const kids = up => [...(ties.get(up)?.values() || [])].map(line).join('') + kidsOf(up).map(b => {
      const { x, y, r } = px(b.id) || {}; if (!(r >= 2.5) || x + r < 0 || x - r > W || y + r < 0 || y - r > H) return '';
      drawn.push({ id: b.id, x, y, r });
      const inside = kidsOf(b.id), open = r >= OPEN, face = b.d.face && S.pic(b.d.face, redraw), dim = lit && b.d.color !== lit && !deepColor(b.id);
      let label = ''; const count = inside.length ? `${inside.length} inside` : pinsOn(b.id) ? `${pinsOn(b.id)} pinned` : '';
      if (open) {
        const fs = Math.min(24, Math.max(16, r * 0.09)), half = Math.min(r * 0.9, b.d.name.length * fs * 0.29 + 6), drop = Math.min(r * 0.5, Math.max(Math.min(r * 0.2, 46), r - Math.sqrt(r * r - half * half) + fs));      // low enough that the name fits across
        label = `<text class="st-name" x="${x.toFixed(1)}" y="${(y - r + drop).toFixed(1)}" font-size="${fs.toFixed(1)}">${esc(b.d.name)}</text>`;
        if (!inside.length) label += `<foreignObject x="${(x - r * 0.68).toFixed(1)}" y="${(y - r * 0.55).toFixed(1)}" width="${(r * 1.36).toFixed(1)}" height="${(r * 1.15).toFixed(1)}"><div xmlns="http://www.w3.org/1999/xhtml" class="st-in"><p>${esc(b.d.text.replace(/[*_#]|\[\[|\]\]/g, '').slice(0, 700)) || (S.edit && !pinsOn(b.id) ? '<i>Click to open its board</i>' : '')}</p>${pinsOn(b.id) ? `<p><b>${pinsOn(b.id)} pinned on its board</b></p>` : ''}</div></foreignObject>`;
      } else if (r >= 18) {
        const fs = Math.max(10.5, Math.min(18, r * 0.24)), lines = wrap(b.d.name, Math.max(6, Math.floor((r * 1.7) / (fs * 0.54)))), more = r > 44, h = fs * 1.15, start = y - ((lines.length + (more ? 0.9 : 0)) * h) / 2 + fs * 0.85;
        if (r >= 30 || lines.length * fs < r * 2) label = lines.map((t, i) => `<text class="st-name" x="${x.toFixed(1)}" y="${(start + i * h).toFixed(1)}" font-size="${fs.toFixed(1)}">${esc(t)}</text>`).join('') + (more ? `<text class="st-type${inside.length ? ' go' : ''}" ${inside.length ? `data-in="${b.id}"` : ''} x="${x.toFixed(1)}" y="${(start + lines.length * h + 1).toFixed(1)}" font-size="${Math.max(10.5, fs * 0.72).toFixed(1)}">${count || TYPES[b.d.type]}</text>` : '');
      }
      const cls = `st-b${S.can(b) && b.see === 'none' ? ' secret' : ''}${open ? ' open' : ''}${dim ? ' dim' : ''}${over === b.id || tie?.from === b.id ? ' on' : ''}${face ? ' faced' : ''}`;
      const on = (b.d.fights || []).filter(f => !f.done), k = Math.max(7, Math.min(13, r * 0.28)), badge = on.length && r >= 14 ? `<g class="st-fight" transform="translate(${(x + r * 0.72).toFixed(1)} ${(y - r * 0.72).toFixed(1)}) scale(${(k / 12).toFixed(2)})"><title>${esc(on.map(f => { const t = sums(S.DB, f, playersOf(S)); return `${f.name || 'A fight'}: ${t.n} ${t.n === 1 ? 'monster' : 'monsters'}, ${t.hp} HP, ${t.minutes} minutes a round`; }).join('\n'))}</title><circle r="12"/><path d="M-6-6 5 5M6-6-5 5M1 6l5-5M-1 6l-5-5M4 4l3 3M-4 4l-3 3"/></g>` : '';
      return `<g class="${cls}" style="--c:${colorOf(b.d)}" data-b="${b.id}" tabindex="0" role="link" aria-label="${esc(`${b.d.name}, ${TYPES[b.d.type]}${count ? `, ${count}` : ''}`)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>${face ? `<image href="${face}" x="${(x - r).toFixed(1)}" y="${(y - r).toFixed(1)}" width="${(2 * r).toFixed(1)}" height="${(2 * r).toFixed(1)}" preserveAspectRatio="xMidYMid slice"/><circle class="rim" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>` : ''}${label}${badge}${flags?.on.has(b.id) && r >= 10 ? flag(flags.P, flags.on.get(b.id), x - r * 1.3, y, r) : ''}</g>${open ? kids(b.id) : ''}`;
    }).join('');
    svg.innerHTML = kids(top) || '';
    if (focus) svg.querySelector(`[data-b="${focus}"]`)?.focus({ preventScroll: true });
    if (!flying) { const now = inside(); if (now !== cam.frame) { const p = px(now); Object.assign(cam, { frame: now, k: p.r, x: (W / 2 - p.x) / p.r, y: (H / 2 - p.y) / p.r }); } }
    crumbs();
  }
  const deepColor = id => S.strings.some(t => t.d.color === lit && (t.d.a === id || t.d.b === id)) || below(id).some(k => D(k).color === lit);
  const below = id => { const out = []; const walk = u => { for (const k of kidsOf(u)) { out.push(k.id); walk(k.id); } }; walk(id); return out; };
  /** What the party marked on this map (js/together/marks.js). */
  let flags = null; const findFlags = () => { const P = S.team?.(); flags = P && usesOf(P.game, P.camp).places ? { P, on: marksOn(P) } : null; }; findFlags();
  const redraw = () => { if (!frame) frame = requestAnimationFrame(draw); };
  /** The bubble you're in: it holds the middle of the map and fills most of it. */
  const inside = () => { const big = d => d.r > Math.min(W, H) * 0.36 && Math.hypot(d.x - W / 2, d.y - H / 2) < d.r, hit = drawn.filter(big).pop(); if (hit) return hit.id; return top && px(top)?.r > 1e6 ? top : ''; };
  function crumbs() {
    const path = ups(cam.frame).reverse().filter(Boolean), key = path.map(id => id + D(id).name).join(); if (key === crumbAt) return; crumbAt = key;
    $('.st-crumbs').innerHTML = trail([`<button type="button" class="linklike" data-fly="">The whole story</button>`, ...path.map(id => `<button type="button" class="linklike" data-fly="${id}">${esc(D(id).name)}</button>`)]);
  }

  // ---- moving the view
  const stop = () => { if (anim) { cancelAnimationFrame(anim); anim = 0; flying = false; } };
  function zoom(f, x = W / 2, y = H / 2) {
    stop(); places();
    const at = hit({ x, y }), p = at && px(at), kids = at ? kidsOf(at) : kidsOf(''), small = kids.length ? Math.min(...kids.map(k => k.d.r)) : 1, root = px('');
    if (f > 1) f = Math.min(f, Math.max(1, (Math.min(W, H) * 0.95) / ((p || root || { r: 1 }).r * small)));
    if (f < 1 && root) { const b = box(), least = 0.6 * Math.min(W / b.w, H / b.h); f = Math.max(f, Math.min(1, least / root.r)); }
    const wx = cam.x + (x - W / 2) / cam.k, wy = cam.y + (y - H / 2) / cam.k; cam.k *= f; cam.x = wx - (x - W / 2) / cam.k; cam.y = wy - (y - H / 2) / cam.k; redraw();
  }
  const box = () => { const t = kidsOf('').map(b => b.d); if (!t.length) return { x: 0, y: 0, w: 2, h: 1.5 }; const x0 = Math.min(...t.map(b => b.x - b.r)), x1 = Math.max(...t.map(b => b.x + b.r)), y0 = Math.min(...t.map(b => b.y - b.r)), y1 = Math.max(...t.map(b => b.y + b.r)); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.max(0.8, x1 - x0) * 1.1, h: Math.max(0.8, y1 - y0) * 1.16 }; };
  function fly(id, quick = false) {
    stop(); W = map.clientWidth || W; H = map.clientHeight || H; if (cam.k) places();
    const b = box(), T = id ? Math.min(W, H) * 0.46 : Math.min(W / b.w, H / b.h), p = cam.k ? px(id) : null, jump = () => { Object.assign(cam, id ? { frame: id, x: 0, y: 0, k: T } : { frame: '', x: b.x, y: b.y, k: T }); redraw(); };
    if (quick || !p || !(p.r > 1e-6) || T / p.r > 1e6 || T / p.r < 1e-6 || matchMedia('(prefers-reduced-motion: reduce)').matches) return jump();
    const cx = id ? p.x : p.x + b.x * p.r, cy = id ? p.y : p.y + b.y * p.r, from = { ...cam }, to = { x: cam.x + (cx - W / 2) / cam.k, y: cam.y + (cy - H / 2) / cam.k }, z = Math.log(T / p.r), t0 = performance.now(), ms = Math.min(900, 380 + Math.abs(z) * 70); flying = true;
    const step = now => {
      const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2; cam.k = from.k * Math.exp(z * e);
      const part = Math.abs(z) < 0.01 ? e : (1 - Math.exp(-z * e)) / (1 - Math.exp(-z)); cam.x = from.x + (to.x - from.x) * part; cam.y = from.y + (to.y - from.y) * part;      // moves so the target stays steady while zooming
      if (t < 1 && svg.isConnected) { draw(); anim = requestAnimationFrame(step); } else { anim = 0; flying = false; draw(); }
    };
    anim = requestAnimationFrame(step);
  }

  // ---- fingers and mouse
  const hit = (p, skip = null) => [...drawn].reverse().find(d => Math.hypot(d.x - p.x, d.y - p.y) <= d.r && !skip?.has(d.id))?.id || '';
  const setTip = t => { tip.textContent = t; tip.hidden = !t; };
  const setTie = on => { tie = on ? { from: '' } : null; $('[data-do=tie]')?.setAttribute('aria-pressed', String(!!on)); map.classList.toggle('tying', !!on); setTip(on ? 'Pick the first bubble, then the one to tie it to. Esc stops.' : ''); redraw(); };
  async function tied(id) { if (!id) return; if (!tie.from) { tie.from = id; setTip(`Tie ${D(id).name} to…`); return redraw(); } if (id === tie.from) return; const a = tie.from; setTie(false); await S.tieDialog({ a, b: id, up: '' }); }
  let ghost = null, was = null;
  gestures(svg, {
    what: (e, p) => { if (e.target.closest('[data-s]')) return null; const id = hit(p); if (!id || !S.edit) return null; if (tie) return { tie: id }; return S.can(S.by.get(id)) && px(id).r < Math.min(W, H) * 0.45 ? { id } : null; },
    pan: (dx, dy) => { stop(); cam.x -= dx / cam.k; cam.y -= dy / cam.k; redraw(); }, zoom,
    grab: t => { if (t.tie) { tie.from ||= t.tie; return; } const b = S.by.get(t.id); was = { ...b.d, up: b.up }; t.skip = new Set([t.id, ...below(t.id)]); },
    drag: (dx, dy, p, t) => {
      if (t.tie) { ghost ||= svg.appendChild(Object.assign(document.createElementNS('http://www.w3.org/2000/svg', 'line'), {})); const a = px(tie.from); ghost.setAttribute('class', 'st-ghost'); for (const [k, v] of Object.entries({ x1: a.x, y1: a.y, x2: p.x, y2: p.y })) ghost.setAttribute(k, v); return; }
      const b = S.by.get(t.id), u = px(b.up); b.d.x += dx / u.r; b.d.y += dy / u.r; places(); const o = hit(p, t.skip), me = px(t.id), q = o && px(o), deep = q && Math.hypot(p.x - q.x, p.y - q.y) < q.r * 0.8 && q.r > me.r * 0.6; over = o !== b.up && (!o || deep) ? o || 'out' : ''; t.into = over ? o : null; t.p = p; setTip(over ? (o ? `Put it inside ${D(o).name}` : 'Take it out to the whole story') : ''); redraw();
    },
    drop: (t, g) => {
      if (t.tie) { ghost?.remove(); ghost = null; if (g.moved) { const to = hit(g.last || lastP); if (to && to !== tie.from) tied(to); else redraw(); } else tied(t.tie); return; }
      over = ''; setTip(''); const b = S.by.get(t.id); if (!g.moved) return; let { x, y, r } = b.d, up = b.up;
      if (t.into !== null && t.into !== undefined) { const me = px(t.id), u = px(t.into); up = t.into; x = (me.x - u.x) / u.r; y = (me.y - u.y) / u.r; r = Math.max(0.03, me.r / u.r);
        if (up && (r > 0.4 || kidsOf(up).some(k => k.id !== t.id && Math.hypot(k.d.x - x, k.d.y - y) < k.d.r + r))) ({ x, y, r } = spot(kidsOf(up).filter(k => k.id !== t.id).map(k => k.d), true, r > 0.4 ? 0 : r)); }
      if (up) { const far = Math.hypot(x, y), max = Math.max(0, 0.97 - r); if (far > max) { x *= max / far; y *= max / far; } }
      Object.assign(b.d, was); S.put({ id: t.id, up, d: { x, y, r } });
      if (up !== was.up) say(up ? `${b.d.name} is now inside ${D(up).name}.` : `${b.d.name} is out in the whole story.`, 'Undo', () => S.undo());
    },
    tap: (e, p) => {
      const s = e.target.closest('[data-s]')?.dataset.s, zoomIn = e.target.closest('[data-in]')?.dataset.in; if (s && !tie) return S.tieDialog(S.items.get(s)); if (zoomIn && !tie) return fly(zoomIn);
      const id = hit(p); if (tie) return tied(id); if (id) S.go(id);
    },
    menu: (e, p) => {
      const s = e.target.closest?.('[data-s]')?.dataset.s, b = S.by.get(e.target.closest?.('[data-b]')?.dataset.b || hit(p)), r = svg.getBoundingClientRect(), x = r.left + p.x, y = r.top + p.y; if (s) return S.tieDialog(S.items.get(s));
      if (!b) return menu(x, y, [...(S.edit ? [['Add a bubble here', () => addAt('', p), { icon: 'plus' }], ...(S.dm ? [['Add a template here', () => paste(''), { icon: 'copy' }]] : [])] : []), ['See everything', () => fly(''), { icon: 'fit' }]]);
      const can = S.can(b), size = f => S.put({ id: b.id, d: { r: Math.max(0.03, Math.min(b.up ? 0.6 : 0.9, b.d.r * f)) } });
      menu(x, y, [['Open its board', () => S.go(b.id), { icon: 'pin' }], ['Zoom in', () => fly(b.id), { icon: 'plus' }], ...(S.edit && flags ? [[(flags.on.get(b.id) || []).some(i => i.owner === flags.P.me) ? 'Change my mark' : 'Mark it for the party', () => markIt(flags.P, { id: b.id, name: b.d.name }).then(() => { findFlags(); redraw(); }), { icon: 'mark' }]] : []), ...(S.edit ? [['Add a bubble inside', () => addAt(b.id, p), { icon: 'plus' }], ...(S.dm ? [['Add a template inside', () => paste(b.id), { icon: 'copy' }], ['Copy as a block', () => copyBlock(S, b.id), { icon: 'copy' }]] : []), ['Tie a string from here', () => { setTie(true); tied(b.id); }, { icon: 'string' }]] : []),
        ...(can && S.dm ? [['Set up a fight here', () => editFight(S, b.id), { icon: 'swords' }]] : []), ...(can ? ['-', { html: dots(b.d.color, S.names), f: t => { if (!t.dataset || !('color' in t.dataset)) return false; S.put({ id: b.id, d: { color: t.dataset.color } }); } }, ['Bigger', () => size(1.25), { icon: 'plus' }], ['Smaller', () => size(0.8), { icon: 'minus' }], b.see === 'none' ? ['Show it to everyone', () => S.share(b.id, 'all'), { icon: 'eye' }] : ['Hide it from everyone', () => S.share(b.id, 'none'), { icon: 'shut' }], ['Change its details', () => S.details(b.id), { icon: 'edit' }], '-', ['Delete', () => S.remove(b.id), { icon: 'bin', danger: true }]] : S.dm && S.edit ? ['-', ['Delete', () => S.remove(b.id), { icon: 'bin', danger: true }]] : [])]);
    },
  });
  let lastP = { x: 0, y: 0 }; svg.addEventListener('pointerup', e => { const r = svg.getBoundingClientRect(); lastP = { x: e.clientX - r.left, y: e.clientY - r.top }; }, true);
  svg.addEventListener('keydown', e => { const id = e.target.dataset?.b; if (!id) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (tie) tied(id); else S.go(id); } if (e.key === 'Delete' && S.can(S.by.get(id))) S.remove(id); });

  const paste = async up => { const id = await pasteBlock(S, up); if (id) { places(); redraw(); fly(up); } };
  /** A new bubble in up, as near p as there's room. */
  async function addAt(up, p) {
    places(); const u = px(up), sibs = kidsOf(up).map(k => k.d); let place = null;
    if (p && u) { const x = (p.x - u.x) / u.r, y = (p.y - u.y) / u.r, room = Math.min(0.24, up ? 0.97 - Math.hypot(x, y) : 0.24, ...sibs.map(s => Math.hypot(s.x - x, s.y - y) - s.r - 0.02)); if (room > 0.05) place = { x, y, r: room }; }
    const id = await S.newBubble(up, place || spot(sibs, !!up)); if (id) { places(); const q = px(up), n = px(id); if (up && (!q || q.r < OPEN)) fly(up); else if (!n || n.x - n.r < 0 || n.y - n.r < 0 || n.x + n.r > W || n.y + n.r > H) fly(up); }
  }
  const key = e => { if (e.key === 'Escape' && tie && !document.querySelector('dialog[open]')) { ghost?.remove(); ghost = null; setTie(false); } }; document.addEventListener('keydown', key);
  host.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('fly' in d) fly(d.fly); if (d.do === 'in') zoom(1.6); if (d.do === 'out') zoom(1 / 1.6); if (d.do === 'fit') fly('');
    if (d.do === 'add') addAt(cam.frame, null); if (d.do === 'paste') paste(cam.frame); if (d.do === 'tie') setTie(!tie); if ('lit' in d) { lit = lit === d.lit ? '' : d.lit; legend(); redraw(); } if (d.do === 'key') S.keyDialog();
  });
  $('.st-find input').addEventListener('change', e => { const v = e.target.value.trim().toLowerCase(), b = [...S.by.values()].find(x => x.d.name.toLowerCase() === v) || [...S.by.values()].find(x => v && x.d.name.toLowerCase().includes(v)); if (b) { e.target.value = ''; e.target.blur(); fly(b.id); } });
  const legend = () => { const used = new Set([...S.by.values()].map(b => b.d.color).filter(Boolean)), list = Object.keys(COLORS).filter(c => used.has(c) || S.names[c]); $('.st-legend').innerHTML = `${list.map(c => `<button type="button" data-lit="${c}" aria-pressed="${lit === c}"><i style="background:${COLORS[c]}"></i>${S.names[c] ? esc(S.names[c]) : ''}</button>`).join('')}${S.edit ? `<button type="button" data-do="key">${icon('key')} Colour names</button>` : ''}`; };
  const names = () => { $('#stNames').innerHTML = [...S.by.values()].map(b => `<option value="${esc(b.d.name)}">`).join(''); };
  const ro = new ResizeObserver(() => redraw()); ro.observe(map); legend(); names();
  if (at !== undefined && S.by.has(at)) fly(at, !cam.k); else if (!cam.k) fly('', true); else redraw();
  return { refresh() { findFlags(); if (cam.frame && !S.by.has(cam.frame)) fly('', true); crumbAt = null; legend(); names(); redraw(); }, busy: () => svg.classList.contains('dragging'), end() { dead = true; stop(); ro.disconnect(); document.removeEventListener('keydown', key); } };
}
