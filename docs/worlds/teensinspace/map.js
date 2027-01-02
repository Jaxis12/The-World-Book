// The story map: the campaign is a sun, its bubbles are planets on orbits round it, and what's inside a bubble goes round it as moons, as deep as you like. orbits.js works out the orbits.
// Everything is measured from the bubble you're at (the frame), not from the sun, so the thousandth bubble down is as sharp as the first.
import { badge as flag, marksOn, markIt } from '../../js/together/marks.js';
import { usesOf } from '../../js/together/options.js';
import { esc } from '../../js/shared/text.js';
import { TYPES, COLORS } from '../../js/shared/savedrules.js';
import { icon, btn, menu, gestures, say, dots, trail } from '../../js/shared/ui.js';
import { landing, pick, reachOf, spot, system } from './orbits.js';

const OPEN = 92, TINY = 2.6;      // a bubble this big (its radius in pixels) shows its text; one smaller than TINY isn't drawn
const stops = l => l.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
const DEFS = `<defs><radialGradient id="tsShade" cx=".34" cy=".3" r=".78">${stops([[0, '#fff', 0.5], [0.4, '#fff', 0], [0.62, '#03181c', 0.12], [1, '#03181c', 0.72]])}</radialGradient><radialGradient id="tsLit" cx=".44" cy=".42" r=".6">${stops([[0, '#fff', 0.3], [0.82, '#fff', 0], [1, '#03181c', 0.55]])}</radialGradient><radialGradient id="tsSun" cx=".42" cy=".4" r=".62">${stops([[0, '#fff4dc'], [0.6, '#ffcf9a'], [1, '#ff9f73']])}</radialGradient><radialGradient id="tsGlow">${stops([[0.38, '#ffb27d', 0.5], [0.6, '#ff9372', 0.16], [1, '#ff9372', 0]])}</radialGradient></defs>`;
const KIND = { place: 'green', person: 'blue', group: 'purple', event: 'orange', item: 'yellow', quest: 'red', lore: 'teal' };
export const colorOf = d => COLORS[d.color || KIND[d.type]];
const wrap = (t, n) => { const out = ['']; for (const w of t.split(/\s+/)) { const l = out[out.length - 1]; if (l && (l + ' ' + w).length > n) out.push(w); else out[out.length - 1] = l ? `${l} ${w}` : w; } return out; };

export function mapView(S, host, at) {
  host.innerHTML = `<nav class="st-crumbs" aria-label="Where you are"></nav>
    <div class="st-map"><svg role="group" aria-label="Story map"></svg>
      <div class="st-tools">${S.edit ? `<button type="button" data-do="add" class="main">${icon('plus')} Add a bubble</button><button type="button" data-do="tie" aria-pressed="false">${icon('string')} Tie a string</button>` : ''}<label class="st-find"><input list="stNames" placeholder="Find a name" aria-label="Find a name"><datalist id="stNames"></datalist></label><button type="button" data-do="orbit"></button></div>
      <p class="st-tip" hidden></p><div class="st-legend"></div>
      <div class="st-zoom">${btn('in', 'plus', 'Zoom in')}${btn('out', 'minus', 'Zoom out')}${btn('fit', 'fit', 'See everything')}</div></div>
    <p class="hint st-key">Click a planet or a moon to open its board, and the sun for the front board. Scroll or pinch to zoom in on a planet and its moons. ${S.edit ? 'Drag a bubble to another orbit, or onto another bubble to make it a moon of that one. Drop a moon on the sun to make it a planet. On a phone, hold it first. Right-click or hold for more.' : 'Drag the background to move around.'}</p>`;
  const $ = s => host.querySelector(s), svg = $('svg'), map = $('.st-map'), tip = $('.st-tip');
  const cam = S.cams.map ||= { frame: '', x: 0, y: 0, k: 0 };
  if (cam.frame && !S.by.get(cam.frame)) Object.assign(cam, { frame: '', x: 0, y: 0, k: 0 });
  let W = 600, H = 400, drawn = [], frame = 0, anim = 0, flying = false, P = new Map(), top = '', tie = null, lit = '', over = '', crumbAt = null, dead = false, held = null, flat = 0, whole = true;
  const orbits = new Map(), far = new Map(), turns = S.cams.turns ||= new Map();
  const D = id => S.by.get(id)?.d, kidsOf = up => S.kids.get(up) || [];

  // ---- where everything is, in pixels
  const room = () => (W < 600 ? [104, 88] : [44, 14]);      // for the buttons above and below
  const flatNow = () => Math.round(Math.max(0.52, Math.min(1.2, (H - room()[0] - room()[1]) / W)) * 20) / 20;      // the planets' orbits are as wide as the screen, the moons' are round
  const reach = id => { check(); if (!far.has(id)) far.set(id, reachOf(kidsOf, id)); return far.get(id); };
  /** The orbits round one body, worked out once until something changes. */
  function sys(up) { check(); if (!orbits.has(up)) orbits.set(up, system(kidsOf(up).map(b => ({ id: b.id, ...pick(b.d), reach: reach(b.id) })), { moon: !!up, flat: up ? 1 : flat })); return orbits.get(up); }
  let from = null; const check = () => { if (from !== S.by) { from = S.by; forget(); } };      // the story was read again
  const forget = () => { orbits.clear(); far.clear(); };
  const turned = (up, ring) => turns.get(`${up}:${ring}`) || 0;
  /** A bubble beside the one it goes round, whose radius is 1. */
  function lay(id) { const up = S.by.get(id).up, s = sys(up), m = s.at.get(id), a = s.rings[m.ring].a, th = m.th + turned(up, m.ring); return { x: a * Math.cos(th), y: a * s.flat * Math.sin(th), r: m.r }; }
  function places() {
    P = new Map(); let id = cam.frame, r = cam.k, x = W / 2 - cam.x * r, y = H / 2 - cam.y * r; P.set(id, { x, y, r }); top = id;
    while (id && r < 1e7) { const b = lay(id), up = S.by.get(id).up; r /= b.r; x -= b.x * r; y -= b.y * r; id = up; P.set(id, { x, y, r }); top = id; }
  }
  /** A bubble's place, or null if it's so far out that it can't be on the screen. '' is the sun. */
  function px(id) {
    if (held?.id === id) return held; if (P.has(id)) return P.get(id); if (!id) return null;
    const b = S.by.get(id), u = b && px(b.up), d = u && lay(id), p = u && { x: u.x + d.x * u.r, y: u.y + d.y * u.r, r: d.r * u.r }; P.set(id, p || null); return p || null;
  }
  const ups = id => { const out = [id]; while (id) { id = S.by.get(id).up; out.push(id); } return out; };
  const f1 = n => n.toFixed(1), at0 = p => `translate(${f1(p.x)} ${f1(p.y)})`;
  /** Whether any of a body's own space is on the screen, with some to spare for what moves in. */
  const near = (p, id) => { const R = p.r * reach(id) + 90; return p.x + R > 0 && p.x - R < W && p.y + R > 0 && p.y - R < H; };

  /** A string's curve from one bubble's edge to the other's, or null when they're too close or too far. */
  function curve(a, b) {
    const p = px(a), q = px(b); if (!p || !q) return null; const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < p.r + q.r + 2 || d > 1e6) return null;
    const ux = (q.x - p.x) / d, uy = (q.y - p.y) / d, x1 = p.x + ux * p.r, y1 = p.y + uy * p.r, x2 = q.x - ux * q.r, y2 = q.y - uy * q.r, gap = d - p.r - q.r, bend = Math.min(26, gap * 0.16), mx = (x1 + x2) / 2 - uy * bend, my = (y1 + y2) / 2 + ux * bend;
    return { gap, d: `M${f1(x1)} ${f1(y1)}Q${f1(mx)} ${f1(my)} ${f1(x2)} ${f1(y2)}`, x: f1((x1 + x2) / 4 + mx / 2), y: f1((y1 + y2) / 4 + my / 2 - 4) };
  }
  function draw() {
    frame = 0; if (dead || !svg.isConnected) return;
    W = map.clientWidth || W; H = map.clientHeight || H; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); if (flat !== flatNow()) { const fit = whole; flat = flatNow(); forget(); if (fit && cam.k) { fly('', true); return; } } if (!cam.k) { fly('', true); return; }
    places(); const active = document.activeElement?.closest?.('.st-map') ? document.activeElement : null, focus = active?.dataset.b, onSun = active?.matches('.ts-sun'); drawn = [];
    const seen = id => { let best = ''; for (const u of ups(id).reverse()) { if (!u) continue; const p = px(u); if (!p) { best = ''; continue; } if (p.r < TINY) break; best = u; } return best; };
    const ties = new Map();
    for (const t of S.strings) { if (!S.by.has(t.d.a) || !S.by.has(t.d.b)) continue; const a = seen(t.d.a), b = seen(t.d.b); if (!a || !b || a === b) continue; const key = [a, b].sort().join(); if (ties.has(key)) ties.get(key).list.push(t); else ties.set(key, { a, b, list: [t] }); }
    const line = ({ a, b, list }) => {
      const c = curve(a, b); if (!c) return ''; const text = [...new Set(list.map(t => t.d.label).filter(Boolean))].join(', '), hue = COLORS[list[0].d.color], mine = list.find(t => S.can(t));
      return `<g class="st-tieg${mine && list.every(t => t.see === 'none') ? ' secret' : ''}${mine ? ' can' : ''}" data-s="${(mine || list[0]).id}" data-a="${a}" data-z="${b}"><path class="hit" d="${c.d}"/><path class="st-string" ${hue ? `style="stroke:${hue}"` : ''} d="${c.d}"/>${text && c.gap > text.length * 5 + 6 ? `<text class="st-tie" x="${c.x}" y="${c.y}">${esc(text)}</text>` : ''}</g>`;
    };
    const pinsOn = id => S.pins.get(id)?.length || 0, ringsOf = [];
    const rings = up => { const p = px(up); if (!p || p.r > 1e5) return; const s = sys(up); ringsOf.push(`<g class="ts-orbits${up ? ' moon' : ''}" data-o="${up}" transform="${at0(p)}">${s.rings.filter(g => g.a * p.r > 9 && g.a * p.r < 9000).map(g => `<ellipse rx="${f1(g.a * p.r)}" ry="${f1(g.a * p.r * s.flat)}"/>`).join('')}</g>`); };
    const bodies = up => { const list = kidsOf(up); if (!list.length || !(px(up) ? px(up).r * Math.max(...list.map(b => lay(b.id).r)) >= TINY : false)) return ''; rings(up); return list.map(body).join(''); };
    const body = b => {
      const p = px(b.id); if (!p || !(p.r >= TINY) || !near(p, b.id)) return ''; const r = p.r; drawn.push({ id: b.id, r }); const inner = bodies(b.id);
      const inside = kidsOf(b.id), open = r >= OPEN, face = b.d.face && S.pic(b.d.face, redraw), dim = lit && b.d.color !== lit && !deepColor(b.id), pinned = pinsOn(b.id), count = inside.length ? `${inside.length} ${inside.length === 1 ? 'moon' : 'moons'}` : pinned ? `${pinned} pinned` : '', small = b.up ? r < 11 : r < 7;
      let label = '';
      if (open) {
        const fs = Math.min(26, Math.max(15, r * 0.15)), lines = wrap(b.d.name, Math.max(8, Math.floor((r * 1.45) / (fs * 0.56)))).slice(0, 3), top = -r * 0.62 + fs;
        const text = b.d.text.replace(/[*_#]|\[\[|\]\]/g, ''), y = top + (lines.length - 0.55) * fs * 1.1, h = r * 0.74 - y;
        label = lines.map((t, i) => `<text class="st-name" y="${f1(top + i * fs * 1.1)}" font-size="${f1(fs)}">${esc(t)}</text>`).join('');
        if (h > 40) label += `<foreignObject x="${f1(-r * 0.66)}" y="${f1(y)}" width="${f1(r * 1.32)}" height="${f1(h)}"><div xmlns="http://www.w3.org/1999/xhtml" class="st-in"><p>${esc(text.slice(0, Math.floor((r * r) / 170))) || (S.edit && !pinned ? 'Click to open its board' : '')}</p>${pinned ? `<p><b>${pinned} pinned on its board</b></p>` : ''}</div></foreignObject>`;
      } else {
        const fs = Math.max(12, Math.min(17, r * 0.4)), lines = wrap(b.d.name, 16).slice(0, 3), y = Math.min(r * reach(b.id), r + 46) + fs + (inside.length ? 7 : 4); label = lines.map((t, i) => `<text class="st-name" y="${f1(y + i * fs * 1.12)}" font-size="${f1(fs)}">${esc(t)}</text>`).join('') + (r > 26 ? `<text class="st-type${inside.length ? ' go' : ''}" ${inside.length ? `data-in="${b.id}"` : ''} y="${f1(y + lines.length * fs * 1.12)}" font-size="12">${count || TYPES[b.d.type]}</text>` : '');
      }
      const cls = `st-b${S.can(b) && b.see === 'none' ? ' secret' : ''}${open ? ' open' : ''}${small ? ' small' : ''}${dim ? ' dim' : ''}${over === b.id || tie?.from === b.id ? ' on' : ''}${face ? ' faced' : ''}${held?.id === b.id ? ' held' : ''}`;
      return `<g class="${cls}" style="--c:${colorOf(b.d)}" data-b="${b.id}" transform="${at0(p)}" tabindex="0" role="link" aria-label="${esc(`${b.d.name}, ${TYPES[b.d.type]}${count ? `, ${count}` : ''}`)}"><circle class="ball" r="${f1(r)}"/>${face ? `<image href="${face}" x="${f1(-r)}" y="${f1(-r)}" width="${f1(2 * r)}" height="${f1(2 * r)}" preserveAspectRatio="xMidYMid slice"/>` : ''}<circle class="shade" r="${f1(r)}" fill="url(#${open ? 'tsLit' : 'tsShade'})"/><circle class="rim" r="${f1(r + (r > 30 ? 5 : 3))}"/>${label}${flags?.on.has(b.id) && r >= 9 ? flag(flags.P, flags.on.get(b.id), 0, 0, r) : ''}</g>${inner}`;
    };
    const sun = () => {
      const p = px(''); if (!p || p.r > 1e5 || !near(p, '')) return ''; const r = p.r, fs = Math.max(11, Math.min(30, r * 0.27)), lines = wrap(S.title, Math.max(7, Math.floor((r * 1.6) / (fs * 0.56)))), fits = r > 30 && lines.length * fs * 1.1 < r * 1.5;
      return `<g class="ts-sun${over === 'sun' ? ' on' : ''}" transform="${at0(p)}" tabindex="0" role="link" aria-label="${esc(S.title)}, the front board"><circle class="glow" r="${f1(r * 2.3)}" fill="url(#tsGlow)"/><circle class="ball" r="${f1(r)}" fill="url(#tsSun)"/><circle class="rim" r="${f1(r + 5)}"/>${fits ? lines.map((t, i) => `<text class="st-name" y="${f1((i - (lines.length - 1) / 2) * fs * 1.1 + fs * 0.35)}" font-size="${f1(fs)}">${esc(t)}</text>`).join('') : ''}</g>`;
    };
    const all = bodies(top); svg.innerHTML = `${DEFS}${ringsOf.join('')}${[...ties.values()].map(line).join('')}${top ? '' : sun()}${all}`;
    if (focus) svg.querySelector(`[data-b="${focus}"]`)?.focus({ preventScroll: true }); else if (onSun) svg.querySelector('.ts-sun')?.focus({ preventScroll: true });
    whole = !cam.frame && !flying && Math.abs(cam.k / fitK() - 1) < 0.02 && Math.hypot(cam.x, cam.y + (room()[0] - room()[1]) / 2 / cam.k) < 0.05;
    if (!flying && !held) { const now = inside(); if (now !== cam.frame) frameOn(now); }
    crumbs(); drawnAt = performance.now();
  }
  /** Measures the view from another bubble, without moving it. */
  function frameOn(id) { const p = px(id); if (p) Object.assign(cam, { frame: id, k: p.r, x: (W / 2 - p.x) / p.r, y: (H / 2 - p.y) / p.r }); }
  const deepColor = id => S.strings.some(t => t.d.color === lit && (t.d.a === id || t.d.b === id)) || below(id).some(k => D(k).color === lit);
  const below = id => { const out = []; const walk = u => { for (const k of kidsOf(u)) { out.push(k.id); walk(k.id); } }; walk(id); return out; };
  /** What the party marked on this map (js/together/marks.js). */
  let flags = null; const findFlags = () => { const P = S.team?.(); flags = P && usesOf(P.game, P.camp).places ? { P, on: marksOn(P) } : null; }; findFlags();
  const redraw = () => { if (!frame) frame = requestAnimationFrame(draw); };
  /** The bubble you're at: the middle of the map is in its space, and that fills a good part of the map. */
  const inside = () => { const at = drawn.filter(d => { const p = px(d.id), R = d.r * Math.max(1.5, reach(d.id)); return R > Math.min(W, H) * 0.34 && Math.hypot(p.x - W / 2, p.y - H / 2) < R; }).sort((a, b) => ups(b.id).length - ups(a.id).length)[0]; return at ? at.id : top && px(top)?.r > 1e6 ? top : ''; };
  function crumbs() {
    const path = ups(cam.frame).reverse().filter(Boolean), key = path.map(id => id + D(id).name).join(); if (key === crumbAt) return; crumbAt = key;
    $('.st-crumbs').innerHTML = trail([`<button type="button" class="linklike" data-fly="">The whole story</button>`, ...path.map(id => `<button type="button" class="linklike" data-fly="${id}">${esc(D(id).name)}</button>`)]);
  }

  // ---- the orbits turn slowly. They wait while you point at something, drag, type in a pop-up or use the keyboard, and the button stops them for good.
  const less = matchMedia('(prefers-reduced-motion: reduce)'); let still = false, turning = 0, last = 0, drawnAt = 0, over1 = false, down = false; try { still = localStorage.getItem('ts-still') === '1'; } catch { /* private window */ }
  const waits = () => still || less.matches || document.hidden || flying || anim || held || tie || down || over1 || svg.contains(document.activeElement) || !!document.querySelector('dialog[open], .menu');
  function turn(now) {
    turning = 0; if (dead || !svg.isConnected) return; const dt = Math.min(0.1, (now - last) / 1000);
    if (now - last >= 30) {
      last = now;
      if (!waits() && cam.k && !frame) {
        places(); for (const up of new Set([top, ...drawn.map(d => d.id)])) { const p = px(up); if (!p || !kidsOf(up).length) continue; sys(up).rings.forEach((g, i) => { const a = g.a * p.r; if (a < 6) return; turns.set(`${up}:${i}`, turned(up, i) + dt * Math.min(0.05 / (1 + i * 0.5), 6 / a)); }); }
        if (now - drawnAt > 2500 && !whole) draw(); else shift();
      }
    }
    turning = requestAnimationFrame(turn);
  }
  /** Moves what's drawn to where it is now, without drawing it again. */
  function shift() {
    places(); for (const g of svg.children) {
      const d = g.dataset; if ('b' in d) { const p = S.by.has(d.b) && px(d.b); if (p) g.setAttribute('transform', at0(p)); } else if ('o' in d) { const p = (!d.o || S.by.has(d.o)) && px(d.o); if (p) g.setAttribute('transform', at0(p)); } else if (g.classList.contains('ts-sun')) g.setAttribute('transform', at0(px('')));
      else if ('a' in d) { const c = S.by.has(d.a) && S.by.has(d.z) && curve(d.a, d.z); if (!c) continue; for (const x of g.querySelectorAll('path')) x.setAttribute('d', c.d); const t = g.querySelector('text'); if (t) { t.setAttribute('x', c.x); t.setAttribute('y', c.y); } }
    }
  }
  svg.addEventListener('pointermove', e => { over1 = e.pointerType === 'mouse' && !!e.target.closest('.st-b, .ts-sun, .st-tieg'); }); svg.addEventListener('pointerleave', () => { over1 = false; });
  svg.addEventListener('pointerdown', () => { down = true; }, true); const upAll = () => { down = false; }; addEventListener('pointerup', upAll); addEventListener('pointercancel', upAll);
  const orbitsButton = () => { const b = $('[data-do=orbit]'); b.hidden = less.matches; b.textContent = still ? 'Move the orbits' : 'Stop the orbits'; };

  // ---- moving the view
  const stop = () => { if (anim) { cancelAnimationFrame(anim); anim = 0; flying = false; } };
const fitK = () => { const s = sys(''), g = s.rings[s.rings.length - 1], w = g ? g.a + g.t : 2.4, h = g ? g.a * s.flat + g.t : 2.4; return Math.min(W / (2 * w + 0.7), (H - room()[0] - room()[1]) / (2 * h + 0.5)); };
  /** How big a bubble is on the screen when you go to it: with its moons in view, or filling the map when it has none. */
  const goal = id => (id ? Math.min(Math.min(W, H) * (kidsOf(id).length ? 0.43 : 0.36) / (kidsOf(id).length ? reach(id) : 1), Math.min(W, H) * 0.36) : fitK());
  function zoom(f, x = W / 2, y = H / 2) {
    stop(); places();
    const at = hit({ x, y }) || cam.frame, p = px(at) || px(cam.frame), kids = kidsOf(at), small = kids.length ? Math.min(1, ...kids.map(k => lay(k.id).r)) : 1, root = px('');
    if (f > 1) f = Math.min(f, Math.max(1, (Math.min(W, H) * 0.6) / (p.r * small)));
    if (f < 1 && root) f = Math.max(f, Math.min(1, (0.6 * fitK()) / root.r));
    const wx = cam.x + (x - W / 2) / cam.k, wy = cam.y + (y - H / 2) / cam.k; cam.k *= f; cam.x = wx - (x - W / 2) / cam.k; cam.y = wy - (y - H / 2) / cam.k; redraw();
  }
  function fly(id, quick = false) {
    stop(); W = map.clientWidth || W; H = map.clientHeight || H; if (flat !== flatNow()) { flat = flatNow(); forget(); } if (cam.k) places();
    const T = goal(id), low = id ? 0 : (room()[0] - room()[1]) / 2, p = cam.k ? px(id) : null, jump = () => { Object.assign(cam, { frame: id, x: 0, y: -low / T, k: T }); redraw(); };
    if (quick || !p || !(p.r > 1e-6) || T / p.r > 1e6 || T / p.r < 1e-6 || less.matches) return jump();
    const from = { ...cam }, to = { x: cam.x + (p.x - W / 2) / cam.k, y: cam.y + (p.y - H / 2) / cam.k - low / cam.k / (T / p.r) }, z = Math.log(T / p.r), t0 = performance.now(), ms = Math.min(900, 380 + Math.abs(z) * 70); flying = true;
    const step = now => {
      const t = Math.max(0, Math.min(1, (now - t0) / ms)), e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2; cam.k = from.k * Math.exp(z * e);
      const part = Math.abs(z) < 0.01 ? e : (1 - Math.exp(-z * e)) / (1 - Math.exp(-z)); cam.x = from.x + (to.x - from.x) * part; cam.y = from.y + (to.y - from.y) * part;      // moves so the target stays steady while zooming
      if (t < 1 && svg.isConnected) { draw(); anim = requestAnimationFrame(step); } else { anim = 0; flying = false; draw(); }
    };
    anim = requestAnimationFrame(step);
  }

  // ---- fingers and mouse
  /** What's under a point: the bubble it's on, or a small one that's only just missed. */
  const hit = (p, skip = null, slack = 13) => { let best = '', by = Infinity; for (const d of drawn) { if (skip?.has(d.id)) continue; const q = px(d.id), off = q ? Math.hypot(q.x - p.x, q.y - p.y) - q.r : Infinity; if (off <= (q?.r < 30 ? slack : 0) && off < by) { best = d.id; by = off; } } return best; };
  const sunAt = p => { const s = !top && px(''); return !!s && Math.hypot(s.x - p.x, s.y - p.y) <= Math.max(s.r, 14); }, front = () => { location.hash = `${S.base}/front`; }, named = e => e.target.closest?.('[data-b]')?.dataset.b || '';
  const setTip = t => { tip.textContent = t; tip.hidden = !t; };
  const setTie = on => { tie = on ? { from: '' } : null; $('[data-do=tie]')?.setAttribute('aria-pressed', String(!!on)); map.classList.toggle('tying', !!on); setTip(on ? 'Pick the first bubble, then the one to tie it to. Esc stops.' : ''); redraw(); };
  async function tied(id) { if (!id) return; if (!tie.from) { tie.from = id; setTip(`Tie ${D(id).name} to…`); return redraw(); } if (id === tie.from) return; const a = tie.from; setTie(false); await S.tieDialog({ a, b: id, up: '' }); }
  let ghost = null;
  gestures(svg, {
    what: (e, p) => { if (e.target.closest('[data-s]')) return null; const id = named(e) || hit(p); if (!id || !S.edit) return null; if (tie) return { tie: id }; return S.can(S.by.get(id)) && px(id).r < Math.min(W, H) * 0.3 ? { id } : null; },
    pan: (dx, dy) => { stop(); cam.x -= dx / cam.k; cam.y -= dy / cam.k; redraw(); }, zoom,
    grab: t => { if (t.tie) { tie.from ||= t.tie; return; } const b = S.by.get(t.id), p = px(t.id); t.skip = new Set([t.id, ...below(t.id)]); if (t.skip.has(cam.frame)) frameOn(b.up); held = { id: t.id, x: p.x, y: p.y, r: p.r }; t.into = b.up; },
    drag: (dx, dy, p, t) => {
      if (t.tie) { ghost ||= svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'line')); if (!ghost.isConnected) svg.append(ghost); const a = px(tie.from); ghost.setAttribute('class', 'st-ghost'); for (const [k, v] of Object.entries({ x1: a.x, y1: a.y, x2: p.x, y2: p.y })) ghost.setAttribute(k, v); return; }
      held.x += dx; held.y += dy; const b = S.by.get(t.id); places(); const onto = hit(p, t.skip), sun = !onto && sunAt(p); let to = b.up;
      if (onto) to = onto; else if (sun) to = ''; else while (to) { const q = px(to); if (!q || Math.hypot(q.x - p.x, q.y - p.y) < q.r * reach(to) * 1.35 + 30) break; to = S.by.get(to).up; }      // out of its planet's space: round what that one goes round
      t.into = to; over = to === b.up ? '' : to || 'sun'; setTip(to === b.up ? '' : to ? `Make it a moon of ${D(to).name}` : 'Make it a planet round the sun'); redraw();
    },
    drop: (t, g) => {
      if (t.tie) { ghost?.remove(); ghost = null; if (g.moved) { const to = hit(g.last || lastP); if (to && to !== tie.from) tied(to); else redraw(); } else tied(t.tie); return; }
      const me = held, b = S.by.get(t.id); held = null; over = ''; setTip(''); redraw(); if (!g.moved || !b) return; const up = t.into, was = b.up, c = px(up), s = sys(up), sibs = kidsOf(up).filter(k => k.id !== t.id).map(k => ({ id: k.id, ...pick(k.d) })), x = (me.x - c.x) / c.r, y = (me.y - c.y) / c.r / s.flat, away = Math.hypot(x, y);
      const ring = s.rings.length ? s.rings.reduce((best, r, i) => (Math.abs(r.a - away) < Math.abs(s.rings[best].a - away) ? i : best), 0) + (up !== was && away > s.reach ? 1 : 0) : 0, moved = Math.hypot(x, y) > 0.2 && !(up !== was && Math.hypot(me.x - c.x, me.y - c.y) < c.r + 14);
      const d = moved ? landing(sibs, ring, Math.atan2(y, x) - turned(up, ring), !!up) : spot(sibs, !!up); S.put({ id: t.id, up, d: { x: d.x, y: d.y, ...(up !== was && !!up !== !!was ? { r: up ? 0.24 : 0.2 } : {}) } });
      if (up !== was) say(up ? `${b.d.name} is now a moon of ${D(up).name}.` : `${b.d.name} is a planet now.`, 'Undo', () => S.undo());
    },
    tap: (e, p) => {
      const s = e.target.closest('[data-s]')?.dataset.s, zoomIn = e.target.closest('[data-in]')?.dataset.in; if (s && !tie) return S.tieDialog(S.items.get(s)); if (zoomIn && !tie) return fly(zoomIn);
      const id = named(e) || hit(p); if (tie) return tied(id); if (id) S.go(id); else if (e.target.closest('.ts-sun') || sunAt(p)) front();
    },
    menu: (e, p) => {
      const s = e.target.closest?.('[data-s]')?.dataset.s, b = S.by.get(e.target.closest?.('[data-b]')?.dataset.b || hit(p)), r = svg.getBoundingClientRect(), x = r.left + p.x, y = r.top + p.y; if (s) return S.tieDialog(S.items.get(s));
      if (!b) return menu(x, y, [...(S.edit ? [[cam.frame ? `Add a moon to ${D(cam.frame).name}` : 'Add a bubble here', () => addAt(cam.frame, p), { icon: 'plus' }]] : []), ...(sunAt(p) ? [['Open the front board', front, { icon: 'pin' }]] : []), ['See everything', () => fly(''), { icon: 'fit' }]]);
      const can = S.can(b), size = f => S.put({ id: b.id, d: { r: Math.max(0.03, Math.min(b.up ? 0.6 : 0.56, b.d.r * f)) } });
      menu(x, y, [['Open its board', () => S.go(b.id), { icon: 'pin' }], ['Zoom in', () => fly(b.id), { icon: 'plus' }], ...(S.edit && flags ? [[(flags.on.get(b.id) || []).some(i => i.owner === flags.P.me) ? 'Change my mark' : 'Mark it for the party', () => markIt(flags.P, { id: b.id, name: b.d.name }).then(() => { findFlags(); redraw(); }), { icon: 'mark' }]] : []), ...(S.edit ? [['Add a moon', () => addAt(b.id, null), { icon: 'plus' }], ['Tie a string from here', () => { setTie(true); tied(b.id); }, { icon: 'string' }]] : []),
        ...(can ? ['-', { html: dots(b.d.color, S.names), f: t => { if (!t.dataset || !('color' in t.dataset)) return false; S.put({ id: b.id, d: { color: t.dataset.color } }); } }, ['Bigger', () => size(1.25), { icon: 'plus' }], ['Smaller', () => size(0.8), { icon: 'minus' }], b.see === 'none' ? ['Show it to everyone', () => S.share(b.id, 'all'), { icon: 'eye' }] : ['Hide it from everyone', () => S.share(b.id, 'none'), { icon: 'shut' }], ['Change its details', () => S.details(b.id), { icon: 'edit' }], '-', ['Delete', () => S.remove(b.id), { icon: 'bin', danger: true }]] : S.boss && S.edit ? ['-', ['Delete', () => S.remove(b.id), { icon: 'bin', danger: true }]] : [])]);
    },
  });
  let lastP = { x: 0, y: 0 }; svg.addEventListener('pointerup', e => { const r = svg.getBoundingClientRect(); lastP = { x: e.clientX - r.left, y: e.clientY - r.top }; }, true);
  svg.addEventListener('keydown', e => { if (e.target.matches?.('.ts-sun') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return front(); } const id = e.target.dataset?.b; if (!id) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (tie) tied(id); else S.go(id); } if (e.key === 'Delete' && S.can(S.by.get(id))) S.remove(id); });

  /** A new bubble round up, on the orbit nearest p, or outside the others. */
  async function addAt(up, p) {
    places(); const c = px(up), s = sys(up), sibs = kidsOf(up).map(k => ({ id: k.id, ...pick(k.d) })); let place = spot(sibs, !!up);
    if (p && c && s.rings.length) { const x = (p.x - c.x) / c.r, y = (p.y - c.y) / c.r / s.flat, away = Math.hypot(x, y), ring = s.rings.filter(r => r.a < away).length; place = { ...place, ...landing(sibs, ring, Math.atan2(y, x) - turned(up, ring), !!up) }; }
    const id = await S.newBubble(up, place); if (id) { forget(); fly(up); }
  }
  const key = e => { if (e.key === 'Escape' && tie && !document.querySelector('dialog[open]')) { ghost?.remove(); ghost = null; setTie(false); } }; document.addEventListener('keydown', key);
  host.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('fly' in d) fly(d.fly); if (d.do === 'in') zoom(1.6); if (d.do === 'out') zoom(1 / 1.6); if (d.do === 'fit') fly(''); if (d.do === 'orbit') { still = !still; try { localStorage.setItem('ts-still', still ? '1' : ''); } catch { /* private window */ } orbitsButton(); }
    if (d.do === 'add') addAt(cam.frame, null); if (d.do === 'tie') setTie(!tie); if ('lit' in d) { lit = lit === d.lit ? '' : d.lit; legend(); redraw(); } if (d.do === 'key') S.keyDialog();
  });
  $('.st-find input').addEventListener('change', e => { const v = e.target.value.trim().toLowerCase(), b = [...S.by.values()].find(x => x.d.name.toLowerCase() === v) || [...S.by.values()].find(x => v && x.d.name.toLowerCase().includes(v)); if (b) { e.target.value = ''; e.target.blur(); fly(b.id); } });
  const legend = () => { const used = new Set([...S.by.values()].map(b => b.d.color).filter(Boolean)), list = Object.keys(COLORS).filter(c => used.has(c) || S.names[c]); $('.st-legend').innerHTML = `${list.map(c => `<button type="button" data-lit="${c}" aria-pressed="${lit === c}"><i style="background:${COLORS[c]}"></i>${S.names[c] ? esc(S.names[c]) : ''}</button>`).join('')}${S.edit ? `<button type="button" data-do="key">${icon('key')} Colour names</button>` : ''}`; };
  const names = () => { $('#stNames').innerHTML = [...S.by.values()].map(b => `<option value="${esc(b.d.name)}">`).join(''); };
  const ro = new ResizeObserver(() => redraw()); ro.observe(map); legend(); names(); orbitsButton(); less.addEventListener('change', orbitsButton); turning = requestAnimationFrame(turn);
  if (at !== undefined && S.by.has(at)) fly(at, !cam.k); else if (!cam.k) fly('', true); else redraw();
  return { refresh() { findFlags(); forget(); if (cam.frame && !S.by.has(cam.frame)) fly('', true); crumbAt = null; legend(); names(); if (whole && !flying) fly('', true); else redraw(); }, busy: () => svg.classList.contains('dragging'), end() { dead = true; stop(); cancelAnimationFrame(turning); removeEventListener('pointerup', upAll); removeEventListener('pointercancel', upAll); less.removeEventListener('change', orbitsButton); ro.disconnect(); document.removeEventListener('keydown', key); } };
}
