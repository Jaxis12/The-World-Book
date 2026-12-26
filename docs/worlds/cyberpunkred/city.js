// The campaign's map: the city through a wet window, with everything the GM pinned on it. #/cpr/c/<campaign>, ?z=<district> looks at one
// district, /<pin> flies into a pin (scenes.js), /list is all of it as a list. What a pin is and who sees it: pins.js.
//
// The land is one SVG whose <g> gets the camera, so it's sharp at every size; pins are buttons in a layer above it. Moving the camera sideways
// touches two elements. Zooming also moves the pins apart, and works out which ones stand too close together: those become one bubble.
import { esc } from '../../js/shared/text.js';
import { book } from '../../js/shared/saved.js';
import { sees } from '../../js/shared/savedrules.js';
import { ask, calm, gestures, menu, say } from '../../js/shared/ui.js';
import { CPR, get, href, load, md, nameOf, pageTag, picOf, plain, plural } from './data.js';
import { campOf, chars, crewOf, isGm, items, me, personName, put, secret, secretOf, settle, signedIn, table } from './store.js';
import { KINDS, LISTS, Steps, districts, follow, inZone, kindFor, kindOf, nodes, once, pile, refOf, seats, shown, whole, zoneAt } from './pins.js';
import { page, sheet, spray, sticker, still, tape, wetWindow } from './look.js';
import { askNode, choose, doing, eye, here, scene, shape, sign, under } from './scenes.js';

const FILL = { subA: '#ff9d2e', subB: '#ffc35c', rebA: '#22e0d8', rebB: '#6ff7d2', comA: '#ff2d5e', comB: '#ff5f8d', hot: '#ff3b1f', exe: '#a07bff', out: '#6b7fa8' }, WEIGHT = { gig: 9, fixer: 8, fight: 7, netrun: 6, corp: 5, gang: 4, place: 3, person: 2, note: 1 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), CAMS = new Map(), W = () => CPR.map?.w || 870, H = () => CPR.map?.h || 843, typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
let cur = null, off = 0;

export function leave() { off = setTimeout(() => { cur?.stop(); cur = null; }, 0); }
export async function view(parts, params, site) {
  const id = parts[2] || '', back = params?.get('at'); if (id && back && !parts[3]) { history.replaceState(null, '', `#/cpr/c/${id}/${back}`); parts = [...parts.slice(0, 3), back]; }      // coming back from a fight or the NET
  if (cur && cur.id === id && cur.root.isConnected) { clearTimeout(off); cur.go(parts[3] || '', params); return; }      // another page of the same map: no new window, just a flight
  if (!id) { location.hash = '#/cpr/campaigns'; return; }
  const at = location.hash; await sheet('city.css'); if (location.hash !== at) return; if (!campOf(id) && signedIn()) { await book.fresh?.(0)?.catch?.(() => {}); if (location.hash !== at) return; }
  if (!campOf(id)) { page(site, { title: 'No such campaign', lede: 'It was deleted, or you aren’t in it.', body: '<p><a class="btn" href="#/cpr/campaigns">Your campaigns</a></p>' }); return; }
  clearTimeout(off); cur?.stop(); cur = open(id, site); cur.go(parts[3] || '', params);
}

function open(id, site) {
  let camp = campOf(id), as = null, at = '', zone = '', list = false, seen = '', linking = false, stale = false, dragging = null, frame = 0, flight = 0, lastK = 0, cam = CAMS.get(id)?.w === innerWidth ? { ...CAMS.get(id).cam } : null;
  const out = picOf('photo-map') || picOf('bg-drive') || picOf('bg-rain') || picOf('bg-city');
  site.view.innerHTML = `<section class="ct" aria-label="The city map"><div class="ct-out"${out ? ` style="background-image:url(${out.pic})"` : ''}></div>
    <div class="ct-map" tabindex="0" role="group" aria-label="Map. Arrow keys move it, plus and minus zoom, 0 shows all of it. Tab goes from pin to pin."><svg class="ct-land" aria-hidden="true">${land()}</svg><div class="ct-pins"></div></div>
    <svg class="ct-crack" viewBox="0 0 200 200" aria-hidden="true"><path d="M0 171l31-9 13-14 24-3 41-32 28 2 63-41M44 148l9-37 21-24 4-52 17-35M68 145l33 9 29 21 47 4 23 14M44 148L31 163 27 200M74 87L46 74 33 40 0 21M109 113l9-27 34-29 11-57M101 154l6 23 17 23M53 111L20 116 0 107M37 148l9-9 11 4 4 10-9 8-11-3zM130 175l22-31 48-8"/></svg><header class="ct-top"></header><div class="ct-zoom"><button type="button" data-do="nearer" aria-label="Zoom in">+</button><button type="button" data-do="further" aria-label="Zoom out">−</button><button type="button" data-do="fit" aria-label="Show the whole city">All</button></div>
    <aside class="ct-zone" hidden></aside><div class="ct-scene" hidden tabindex="-1"></div></section>`;
  const root = site.view.firstElementChild, $ = s => root.querySelector(s), map = $('.ct-map'), g = $('.ct-land > g'), layer = $('.ct-pins'), top = $('.ct-top'), side = $('.ct-zone'), box = $('.ct-scene'), steps = new Steps(camp);
  const fitTop = () => root.style.setProperty('--ct-top', `${Math.round(document.querySelector('.top')?.getBoundingClientRect().bottom || 0)}px`); fitTop();
  const dry = wetWindow(root, { drops: innerWidth < 700 ? 130 : 420 });

  // ---- who's looking
  let X = null; const pins = new Map(), size = () => ({ w: map.clientWidth || innerWidth, h: map.clientHeight || innerHeight });
  function look() { const gm = isGm(camp) && as === null, who = as ?? me(), all = t => items(t, id).filter(i => as === null || sees(i, as)), byId = new Map([...all('node'), ...all('fight'), ...all('link')].map(n => [n.id, n])); X = { camp, gm, who, look: as !== null, crew: crewOf(camp), mine: as === null ? chars().filter(c => c.camp === id && c.owner === me()) : crewOf(camp).filter(c => c.owner === as), all, has: q => (q && byId.has(q) ? byId.get(q) : q && as === null ? book.get(q) : q && book.get(q) && sees(book.get(q), as) ? book.get(q) : null) }; }
  const rootOf = n => { let u = n; for (let i = 0; u?.d.up && i < 8; i++) u = X.has(u.d.up); return u; }, onMap = () => X.all('node').filter(n => !X.has(n.d.up) && Number.isFinite(n.d.x) && Number.isFinite(n.d.y));

  // ---- the camera: a point of the city is drawn at k * point + (x, y)
  function overview() { const { w, h } = size(), topH = Math.max(50, (top.offsetHeight || 60) - 16), low = innerWidth < 700 ? 64 : 16, k = Math.min((w - 24) / W(), (h - topH - low - 8) / H()); return { k, x: (w - W() * k) / 2, y: topH + (h - topH - low - H() * k) / 2 }; }
  const most = () => Math.max(6, overview().k * 9), least = () => overview().k * .75;
  const frameIt = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; paint(); }); };
  function paint(force = false) {
    if (!cam) cam = overview(); g.setAttribute('transform', `translate(${cam.x} ${cam.y}) scale(${cam.k})`); layer.style.transform = `translate(${cam.x}px,${cam.y}px)`; if (cam.k === lastK && !force) return;
    for (const p of pins.values()) if (!p.off) p.el.style.transform = `translate(${p.x * cam.k}px,${p.y * cam.k}px)`; const jump = Math.abs(Math.log(cam.k / (paint.at || 1e-9))); if (force || jump > .1) { paint.at = cam.k; crowd(); } lastK = cam.k; layer.style.setProperty('--k', clamp(cam.k, .5, 2.1).toFixed(2));
  }
  /** Which pins stand too close for a finger, and which names fit. */
  function crowd() {
    const k = cam.k, gap = k >= most() * .96 ? 0 : 38, boxes = [], heads = [], room = b => boxes.every(o => b[0] > o[2] || b[2] < o[0] || b[1] > o[3] || b[3] < o[1]), near = k > overview().k * 1.7;
    const l = [...pins.values()].filter(p => p.pin).sort((a, b) => b.weight - a.weight); for (const p of l) { const x = p.x * k, y = p.y * k, h = p.hot || !gap ? null : heads.find(q => Math.hypot(q.p.x * k - x, q.p.y * k - y) < gap); if (h) h.more.push(p); else heads.push({ p, more: [] }); }
    for (const e of layer.querySelectorAll('.ct-many')) e.remove(); const solo = new Set();
    for (const h of heads) { const x = h.p.x * k, y = h.p.y * k; if (!h.more.length) { solo.add(h.p); boxes.push([x - 17, y - 17, x + 17, y + 17]); continue; } const all = [h.p, ...h.more], c = document.createElement('button'), mx = h.p.x, my = h.p.y; c.type = 'button'; c.className = `ct-many c-${KINDS[h.p.kind].color}`; c.style.transform = `translate(${mx * k}px,${my * k}px)`; c.dataset.do = `spread:${all.map(p => p.id).join(',')}`; c.innerHTML = `<span>${all.length}</span>`; c.setAttribute('aria-label', `${all.length} pins close together: ${all.slice(0, 6).map(p => p.name).join(', ')}${all.length > 6 ? ' and more' : ''}. Zoom in on them.`); layer.append(c); boxes.push([mx * k - 20, my * k - 20, mx * k + 20, my * k + 20]); }
    const names = (test, wide, high, dy) => { for (const p of pins.values()) { if (!test(p)) continue; const x = p.x * k, y = p.y * k + dy, half = wide(p) / 2, b = [x - half, y - high / 2, x + half, y + high / 2], ok = (p.kind === 'zone' || solo.has(p) || p.kind === 'tie') && (p.hot || room(b)); p.el.classList.toggle('named', ok); if (ok) boxes.push(b); } };
    const zs = clamp(k, .5, 2.1), zones = () => names(p => p.kind === 'zone', p => p.long * 8.4 * zs, 38 * zs, 0), things = () => names(p => p.pin, p => p.name.length * 7.4 + 8, 18, 28); if (near) { things(); zones(); } else { zones(); things(); }
    for (const p of pins.values()) if (p.kind === 'tie') { const show = p.len * k > p.name.length * 7 + 70; p.el.classList.toggle('named', show && room([p.x * k - p.name.length * 3.4, p.y * k - 9, p.x * k + p.name.length * 3.4, p.y * k + 9])); }
    for (const p of l) { const away = !solo.has(p); if (away !== p.off) { p.off = away; p.el.classList.toggle('away', away); } if (!away) p.el.style.transform = `translate(${p.x * k}px,${p.y * k}px)`; }
  }
  const cut = () => { cancelAnimationFrame(flight); flight = 0; };
  /** Glides to a camera. Nothing moves for people who asked for less motion. */
  function fly(to, ms = 620, done) {
    cut(); const from = { ...cam }, { w, h } = size(), t0 = performance.now(); to.k = clamp(to.k, least(), most()); if (still() || ms < 20) { cam = to; paint(true); done?.(); return; }
    const mid = c => [(w / 2 - c.x) / c.k, (h / 2 - c.y) / c.k], a = mid(from), z = mid(to), same = Math.abs(from.k - to.k) < 1e-4;
    const go = now => { const t = clamp((now - t0) / ms, 0, 1), e = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, k = from.k * (to.k / from.k) ** e, s = same ? e : (1 / from.k - 1 / k) / (1 / from.k - 1 / to.k); cam = { k, x: w / 2 - (a[0] + (z[0] - a[0]) * s) * k, y: h / 2 - (a[1] + (z[1] - a[1]) * s) * k }; if (t >= 1) cam = to; paint(t >= 1); if (t < 1) flight = requestAnimationFrame(go); else { flight = 0; done?.(); } }; flight = requestAnimationFrame(go);
  }
  const wide = () => innerWidth >= 900;
  function toBox([x0, y0, x1, y1], k0 = 0) { const { w, h } = size(), padR = !side.hidden && wide() ? 430 : 0, padB = !side.hidden && !wide() ? h * .5 : 40, padT = (top.offsetHeight || 60) + 20, k = clamp(k0 || Math.min((w - padR - 60) / Math.max(30, x1 - x0), (h - padB - padT) / Math.max(30, y1 - y0)), least(), most()); return { k, x: (w - padR) / 2 - ((x0 + x1) / 2) * k, y: padT + (h - padB - padT) / 2 - ((y0 + y1) / 2) * k }; }
  const pan = (dx, dy) => { cut(); cam.x += dx; cam.y += dy; const { w, h } = size(); cam.x = clamp(cam.x, w * .5 - W() * cam.k - 60, w * .5 + 60); cam.y = clamp(cam.y, h * .5 - H() * cam.k - 60, h * .5 + 60); frameIt(); }, zoom = (f, x = size().w / 2, y = size().h / 2) => { cut(); const k = clamp(cam.k * f, least(), most()), q = k / cam.k; cam = { k, x: x - (x - cam.x) * q, y: y - (y - cam.y) * q }; frameIt(); }, city = (x, y) => [(x - cam.x) / cam.k, (y - cam.y) / cam.k];

  // ---- pins, names and strings
  function land() {
    if (!CPR.map) return '<g></g>'; const m = CPR.map, d = s => shape(s.p), hot = m.shapes.filter(s => s.kind === 'hot'), com = m.shapes.filter(s => /^com/.test(s.kind));
    return `<defs><pattern id="cthaz" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0h5v14H0z" fill="#ff3b1f" fill-opacity=".34"/></pattern><pattern id="ctscr" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)"><path d="M0 1h6M3 5.5h6" stroke="#ff8fb0" stroke-opacity=".34" stroke-width=".7"/></pattern></defs>
      <g><g class="ct-shapes">${m.shapes.map((s, i) => `<path data-s="${i}" d="${d(s)}" fill="${FILL[s.kind] || '#6b7fa8'}"/>`).join('')}</g><g fill="url(#cthaz)">${hot.map(s => `<path d="${d(s)}"/>`).join('')}</g><g fill="url(#ctscr)">${com.map(s => `<path d="${d(s)}"/>`).join('')}</g>
      ${['ct-road wide', 'ct-road mid', 'ct-road'].map(c => `<g class="${c}">${(m.roads || []).map(r => `<path d="${r.map(shape).join('')}"/>`).join('')}</g>`).join('')}<g class="ct-edge">${m.shapes.map(s => `<path d="${d(s)}"/>`).join('')}</g><g class="ct-lit-zone"></g><g class="ct-ties"></g><path class="ct-pull" d=""/></g>`;
  }
  function draw() {
    camp = campOf(id); if (!camp) { say('This campaign is gone.'); location.hash = '#/cpr/campaigns'; return; } steps.camp = camp; if (as !== null && !isGm(camp)) as = null; look();
    const l = onMap(), jobs = X.all('job'), want = new Map(), add = (key, p) => want.set(key, p);
    const names = new Set(); for (const s of CPR.map?.shapes || []) { if (names.has(s.id)) continue; names.add(s.id); const w = s.name.split(' '), rows = w.length > 2 ? [w.slice(0, -1).join(' '), w.at(-1)] : w; add(`z:${s.id}`, { kind: 'zone', id: s.id, name: s.name, x: s.c[0], y: s.c[1], weight: 0, long: Math.max(...rows.map(r => r.length)), cls: 'ct-dist', tag: 'button', html: rows.map(esc).join('<br>'), go: `zone:${s.id}` }); }
    for (const n of l) { const open1 = n.d.kind === 'fixer' ? jobs.filter(j => j.d.at === n.id && j.d.state === 'open').length : 0, s = X.gm ? shown(camp, n) : null; add(n.id, { kind: KINDS[n.d.kind] ? n.d.kind : 'note', id: n.id, name: n.d.name || 'No name', x: n.d.x, y: n.d.y, weight: WEIGHT[n.d.kind] || 1, pin: true, cls: `ct-pin k-${kindOf(n) === KINDS.note ? 'note' : n.d.kind} c-${kindOf(n).color}${s && !s.open ? ' dark' : ''}`, html: `<span class="ct-dot">${sign(n.d.kind, '', n.d.tag)}${open1 ? `<b>${open1}</b>` : ''}</span><span class="ct-name">${esc(n.d.name || 'No name')}</span>`, say: `${n.d.name}, ${kindOf(n).one.toLowerCase()}${open1 ? `, ${plural(open1, 'open job')}` : ''}${s ? `, ${s.open ? `shown to ${s.said}` : 'hidden'}` : ''}`, go: `open:${n.id}` }); }
    const lost = X.gm ? l.filter(n => n.d.loose && !zoneAt(n.d.x, n.d.y)) : []; if (lost.length) add('loose', { kind: 'loose', id: '', name: '', x: Math.min(...lost.map(n => n.d.x)) - 16, y: Math.min(...lost.map(n => n.d.y)) - 46, weight: 0, cls: 'ct-loose', tag: 'span', html: tape('No address yet') });
    const strings = X.all('link').map(t => { const a = rootOf(X.has(t.d.a)), b = rootOf(X.has(t.d.b)); return a && b && a !== b && want.has(a.id) && want.has(b.id) ? { t, a, b } : null; }).filter(Boolean); draw.ties = strings;
    for (const { t, a, b } of strings) if (t.d.label) add(`l:${t.id}`, { kind: 'tie', id: t.id, name: t.d.label, ...sag(a.d, b.d), weight: 0, cls: 'ct-tie', html: esc(t.d.label), tag: 'span' });
    for (const [k, p] of pins) if (!want.has(k)) { p.el.remove(); pins.delete(k); }
    for (const [k, p] of want) { const had = pins.get(k), el = had?.el || document.createElement(p.tag === 'span' ? 'span' : 'button'); if (!had) { if (p.go) { el.type = 'button'; el.dataset.do = p.go; } if (p.pin) el.dataset.pin = p.id; layer.append(el); } if (had?.html !== p.html) el.innerHTML = p.html; if (had?.cls !== p.cls) el.className = p.cls; if (p.say) el.setAttribute('aria-label', p.say); if (p.say && el.title !== p.name) el.title = p.name; el.classList.remove('away'); pins.set(k, { ...p, el, hot: had?.hot }); }
    strung(); paint(true); drawTop(); drawSide(); drawScene();
  }
  /** A string hangs like a cable. Where it hangs lowest is where its words go. */
  function sag(a, b) { const len = Math.hypot(a.x - b.x, a.y - b.y); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + len * .07, len }; }
  const cable = (a, b) => { const m = sag(a, b); return `M${a.x} ${a.y}Q${m.x} ${m.y + m.len * .07} ${b.x} ${b.y}`; };
  function strung() { const where = n => pins.get(n.id) || n.d; $('.ct-ties').innerHTML = (draw.ties || []).map(({ t, a, b }) => { const d = cable(where(a), where(b)), c = `c-${kindOf(a).color}${X.gm && !shown(camp, t).open ? ' dark' : ''}`; return `<path class="glow ${c}" d="${d}"/><path class="${c}" d="${d}"/>`; }).join(''); }

  // ---- the top of the window
  function drawTop() {
    const players = table(camp).filter(p => p !== camp.owner), gm = isGm(camp), html = `<div class="ct-title">${spray(camp.d.name || 'A campaign', 'h1', 'pink')}${as !== null ? `<p class="ct-as">${tape(`You see what ${personName(as)} sees`)}<button type="button" class="btn small" data-do="as:">Back to your own view</button></p>` : ''}</div>
      <div class="ct-tools"><label class="ct-find"><span class="sr">Search the city</span><input type="search" placeholder="Search the city" autocomplete="off"></label>${X.gm ? `<button type="button" class="btn small primary" data-do="book">Pin something</button><button type="button" class="btn small" data-do="string" aria-pressed="${linking}">Tie together</button><button type="button" class="btn small" data-do="undo" ${steps.past.length ? '' : 'disabled'} title="${esc(steps.past.length ? `Take back: ${steps.past.at(-1).said}` : 'Nothing to take back')}">Undo</button>` : as === null ? '<button type="button" class="btn small primary" data-do="mynote">Pin a note</button>' : ''}<a class="btn small" href="${here(X)}/list">List</a><a class="btn small" href="#/cpr/campaigns/${id}">Table</a>${gm && as === null ? `<label class="ct-see"><span class="sr">See it as</span><select data-as><option value="">See it as…</option>${players.map(p => `<option value="${p}">${esc(personName(p))}</option>`).join('')}</select></label>` : ''}</div><div class="ct-hits" hidden></div>${linking ? `<p class="ct-tip" role="status">${esc(linking === true ? 'Drag from one pin to another, or press the two pins one after the other.' : `Now press what ${X.has(linking)?.d.name || 'it'} is tied to.`)}</p>` : ''}`;
    if (drawTop.html !== html && !top.contains(document.activeElement) || drawTop.html === undefined) { top.innerHTML = html; drawTop.html = html; } else if (drawTop.html !== html) { const q = top.querySelector('input')?.value, key = document.activeElement?.dataset?.do, was = document.activeElement?.type === 'search'; top.innerHTML = html; drawTop.html = html; if (was) { const i = top.querySelector('input'); i.value = q; i.focus(); hits(q); } else if (key) top.querySelector(`[data-do="${key}"]`)?.focus({ preventScroll: true }); }
  }
  /** Everything that has these words, only from what the one looking can see. */
  function find(q) {
    const w = q.toLowerCase().trim(); if (w.length < 2) return []; const hit = (...l) => l.some(s => s && plain(s).toLowerCase().includes(w)), out1 = new Map(), add = (n, why) => { if (n && !out1.has(n.id)) out1.set(n.id, { n, why }); };
    for (const n of X.all('node')) if (hit(n.d.name, n.d.tag, n.d.text)) add(n, under(n)); for (const t of ['job', 'beat', 'fact', 'note']) for (const i of X.all(t)) if (hit(i.d.name, i.d.text, i.d.pay)) add(X.has(i.d.at), i.d.name || 'a note'); if (X.gm) for (const n of X.all('node')) if (hit(secretOf(n.id)?.text)) add(n, 'in your secrets');
    return [...out1.values()].sort((a, b) => b.n.d.name.toLowerCase().startsWith(w) - a.n.d.name.toLowerCase().startsWith(w) || a.n.d.name.localeCompare(b.n.d.name)).slice(0, 14);
  }
  function hits(q) { const el = top.querySelector('.ct-hits'); if (!el) return; const l = find(q), z = q.trim().length > 1 ? CPR.zones.filter(x => x.name.toLowerCase().includes(q.toLowerCase().trim()) && CPR.map?.shapes.some(s => s.id === x.id)).slice(0, 4) : []; el.hidden = q.trim().length < 2; el.innerHTML = l.length || z.length ? `<ul>${l.map(({ n, why }) => `<li class="c-${kindOf(n).color}">${sign(n.d.kind)}<a href="${here(X, n.id)}">${esc(n.d.name)}</a><span>${esc(why)}</span></li>`).join('')}${z.map(x => `<li class="c-cyan"><a href="${here(X)}?z=${x.id}">${esc(x.name)}</a><span>District</span></li>`).join('')}</ul>` : '<p>Nothing on your map has those words.</p>'; }

  // ---- a district
  function drawSide() {
    const lit = $('.ct-lit-zone'), s = zone && CPR.map?.shapes.filter(q => q.id === zone); lit.innerHTML = s ? s.map(q => `<path d="${shape(q.p)}"/>`).join('') : ''; g.classList.toggle('dimmed', !!s?.length); side.hidden = !s?.length || !!at || list; if (side.hidden) return;
    const z = get('zones', zone) || { id: zone, name: s[0].name }, up = z.in && get('zones', z.in), l = onMap().filter(n => zoneAt(n.d.x, n.d.y) === zone).sort((a, b) => WEIGHT[b.d.kind] - WEIGHT[a.d.kind] || a.d.name.localeCompare(b.d.name)), p = X.gm ? pile(camp) : null, more = p ? inZone(p, zone).filter(q => !q.pinned) : [];
    const html = `<header><h2>${esc(z.name)}</h2><a class="ct-x" href="${here(X)}" aria-label="Close ${esc(z.name)}">Close</a></header><p class="cpr-line">${z.zoneType ? sticker(z.zoneType, /combat|hot/i.test(z.zoneType) ? 'red' : /exec/i.test(z.zoneType) ? 'violet' : 'cyan') : ''}${z.threat ? sticker(`Danger: ${z.threat}`, /^combat/i.test(z.threat) ? 'red' : 'sodium') : ''} ${pageTag(z)}</p>
      <h3>${l.length ? 'On the map here' : X.gm ? 'Nothing pinned here yet' : 'You know nothing here yet'}</h3>${l.length ? `<ul class="ct-chips">${l.map(n => `<li class="ct-chip c-${kindOf(n).color}">${sign(n.d.kind)}<a href="${here(X, n.id)}">${esc(n.d.name)}</a><span>${esc(under(n))}</span>${eye(X, n)}</li>`).join('')}</ul>` : ''}
      ${more.length ? `<h3>In the book, not pinned</h3><ul class="ct-chips">${more.map(q => `<li class="ct-chip c-${KINDS[kindFor(q.list, q.x)].color}">${sign(kindFor(q.list, q.x))}<button type="button" class="linklike" data-do="pin:${q.list}:${q.x.id}">${esc(nameOf(q.x))}</button><span>${esc(KINDS[kindFor(q.list, q.x)].one)}</span></li>`).join('')}</ul><p><button type="button" class="btn small" data-do="pinzone:${esc(zone)}">Pin all ${more.length}, hidden</button></p>` : ''}
      ${z.text ? `<div class="ct-about">${md(z.text)}</div>` : ''}${z.history ? `<details><summary>How it got this way</summary>${md(z.history)}</details>` : ''}${up?.text ? `<details><summary>${esc(up.name)}</summary>${md(up.text)}</details>` : ''}${get('zones', zone) ? `<p><a href="${href('zones', zone)}">Open it in Look up</a></p>` : ''}`;
    if (side.dataset.z !== zone) side.scrollTop = 0; side.dataset.z = zone; if (drawSide.html !== html) { const y = side.scrollTop; side.innerHTML = html; side.scrollTop = y; drawSide.html = html; }
  }

  // ---- inside a pin, and the list
  function listHtml() {
    const l = X.all('node'), jobs = X.all('job'), row = n => { const u = X.has(n.d.up), z = u ? `In ${u.d.name}` : get('zones', zoneAt(n.d.x, n.d.y))?.name || ''; return `<tr><th scope="row"><a href="${here(X, n.id)}">${esc(n.d.name)}</a></th><td>${esc(under(n))}</td><td>${esc(z)}</td>${X.gm ? `<td>${eye(X, n)}</td>` : ''}</tr>`; };
    return `<div class="ct-bar"><a class="btn small" href="${here(X)}">Back to the city</a></div><div class="ct-all"><h1>${esc(camp.d.name)}: everything on the map</h1>${l.length ? '' : `<p>${X.gm ? 'The city is empty. Go back to the map and pin something.' : 'Nothing yet. The GM shows you places and people as you find them.'}</p>`}
      ${jobs.length ? `<h2>Jobs</h2><div class="cpr-scroll"><table class="cpr-tab"><thead><tr><th scope="col">Job</th><th scope="col">From</th><th scope="col">Pay</th><th scope="col">Where it stands</th></tr></thead><tbody>${jobs.map(j => { const f = X.has(j.d.at); return `<tr><th scope="row">${f ? `<a href="${here(X, f.id)}">${esc(j.d.name)}</a>` : esc(j.d.name)}</th><td>${esc(f?.d.name || '')}</td><td>${esc(j.d.pay)}</td><td>${esc({ open: 'Open', taken: 'Taken', done: 'Done' }[j.d.state] || '')}</td></tr>`; }).join('')}</tbody></table></div>` : ''}
      ${Object.entries(KINDS).map(([k, v]) => { const q = l.filter(n => (KINDS[n.d.kind] ? n.d.kind : 'note') === k).sort((a, b) => a.d.name.localeCompare(b.d.name)); return q.length ? `<h2>${v.many}</h2><div class="cpr-scroll"><table class="cpr-tab"><thead><tr><th scope="col">Name</th><th scope="col">What</th><th scope="col">Where</th>${X.gm ? '<th scope="col">Who sees it</th>' : ''}</tr></thead><tbody>${q.map(row).join('')}</tbody></table></div>` : ''; }).join('')}</div>`;
  }
  function drawScene() {
    const n = at && X.has(at), on1 = !!at || list; if (!on1) { box.hidden = true; box.innerHTML = ''; seen = ''; return; } const ok = n && n.d.t === 'node', kind = list ? 'list' : ok ? n.d.kind : 'none', html = list ? listHtml() : ok ? scene(X, n) : `<div class="ct-bar"><a class="btn small" href="${here(X)}">Back to the city</a></div><div class="ct-all"><h1>This isn’t on your map</h1><p>It was taken down, or the GM hasn’t shown it to you.</p></div>`;
    box.className = `ct-scene in-${kind}`; if (box.hidden) box.hidden = false; if (seen === html) return; const y = drawScene.at === (list ? 'list' : at) ? box.scrollTop : 0, key = box.contains(document.activeElement) ? document.activeElement.dataset.do || document.activeElement.getAttribute('href') : ''; seen = html; drawScene.at = list ? 'list' : at; box.innerHTML = html; box.scrollTop = y;
    if (key) [...box.querySelectorAll('[data-do], a')].find(e => (e.dataset.do || e.getAttribute('href')) === key)?.focus({ preventScroll: true });
  }
  /** Opens what the address asks for, with a flight from where you were. */
  function go(to, params) {
    const was = { at, zone, list }; list = to === 'list'; at = list ? '' : to; zone = at || list ? '' : params?.get('z') || ''; if (!cam) { look(); drawTop(); cam = overview(); } draw(); if (!camp) return;
    const n = (at && X.has(at)) || null, r = n && rootOf(n), p = r && pins.get(r.id); site.setTitle([list ? 'List' : n?.d.name || (zone && CPR.map?.shapes.find(s => s.id === zone)?.name), camp.d.name].filter(Boolean).join(', '));
    root.classList.toggle('deep', !!at || list); map.inert = !!at || list; top.inert = !!at || list;
    if (at || list) {
      const m = size(), sx = p ? p.x * cam.k + cam.x : m.w / 2, sy = p ? p.y * cam.k + cam.y : m.h / 2; if (!was.at && !was.list) { go.back = { ...cam }; box.style.setProperty('--from', `${clamp(sx, 0, m.w)}px ${clamp(sy, 0, m.h)}px`); if (p) fly({ k: Math.max(cam.k * 2.4, overview().k * 4), ...(() => { const k = clamp(Math.max(cam.k * 2.4, overview().k * 4), least(), most()); return { x: m.w / 2 - p.x * k, y: m.h / 2 - p.y * k }; })() }, 460); }
      if (was.at !== at || was.list !== list) { box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); box.scrollTop = 0; box.focus({ preventScroll: true }); }
    } else {
      if (was.at || was.list) { const b = pins.get(was.at) || pins.get(rootOf(X.has(was.at))?.id); if (!zone) fly(go.back || overview(), 420); setTimeout(() => (b && !b.el.classList.contains('away') ? b.el : map).focus({ preventScroll: true }), 30); }
      if (zone && zone !== was.zone) { const s = CPR.map?.shapes.filter(q => q.id === zone); if (s?.length) { const all = s[0].p, xs = all.map(q => q[0]), ys = all.map(q => q[1]); fly(toBox([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)])); } }
      if (!zone && was.zone && !was.at) fly(overview(), 460);
    }
  }
  const visit = q => { location.hash = q ? here(X, q) : here(X); };

  // ---- what the GM does
  const step = (said, f) => { const r = steps.do(said, f); draw(); return r; }, undo = (back = true) => { const s = steps.go(back); if (s) { say(`${back ? 'Taken back' : 'Done again'}: ${s}`); draw(); if (at && !X.has(at)) visit(''); } };
  async function tie(a, b) { const f = await ask('Tie them together', '<label>What’s between them? <input name="label" maxlength="60" placeholder="owes money to" autofocus></label><label class="tick"><input type="checkbox" name="show"> Players see the string, once they see both ends</label>', { yes: 'Tie' }); if (f) step('Two pins tied', () => { put('link', camp, { a, b, label: String(f.get('label') || '').trim() }, { sh: f.get('show') ? 'crew' : 'none' }); settle(camp); }); }
  const middle = () => city(size().w / 2, size().h / 2), S = { step, undo, go: visit, tie, at: () => at, draw, middle };
  function pinned(ids, said) { const l = ids.map(q => pins.get(q)).filter(Boolean); if (!l.length) return; const xs = l.map(p => p.x), ys = l.map(p => p.y); fly(toBox([Math.min(...xs) - 30, Math.min(...ys) - 30, Math.max(...xs) + 30, Math.max(...ys) + 30], l.length === 1 ? Math.max(cam.k, overview().k * 2.4) : 0)); const p = l[0]; if (l.length === 1) { for (const q of pins.values()) q.hot = false; p.hot = true; crowd(); p.el.classList.add('fresh'); setTimeout(() => p.el.classList.remove('fresh'), 2600); } say(said, 'Undo', undo); }
  function pinBook(l, q, spot) { let made = ''; const x = whole(l, q)?.x; if (!x) return; step(`${nameOf(x)} pinned`, () => { const p = pile(camp, { at: spot || null }); made = p.node(l, q); p.done(); }); const r = rootOf(X.has(made)); pinned([r?.id], r?.id === made ? `${nameOf(x)} is on the map. Nobody sees it until you show it.` : `${nameOf(x)} is inside ${r?.d.name}, hidden.`); }
  /** The book's whole catalogue: one press and it hangs where the book says it is. */
  const myNets = () => items('arch').filter(a => a.owner === me()).sort((a, b) => (b.d.made || 0) - (a.d.made || 0));
  /** One of your own architectures as a pin. Which one it is stays in the pin's secret. */
  function pinNet(id, spot) { const a = myNets().find(x => x.id === id); if (!a) return; let n = ''; step(`${a.d.name} pinned`, () => { const p = pile(camp, { at: spot || null }); n = p.add('node', { kind: 'netrun', name: a.d.name, tag: '', text: '', up: '', ...p.spot(null) }, { hide: { arch: id } }); p.done(); }); pinned([n], `${a.d.name} is on the map. Nobody sees it until you show it.`); }
  function bookOf(spot) {
    const p = pile(camp), TABS = [['people', 'People'], ['places', 'Places'], ['gangs', 'Gangs'], ['corps', 'Corps'], ['missions', 'Missions'], ['archs', 'Netruns'], ['zones', 'Districts'], ['own', 'Make your own']].filter(([k]) => k === 'own' || CPR[k]?.length || k === 'archs' && myNets().length); let tab = bookOf.tab && TABS.some(t => t[0] === bookOf.tab) ? bookOf.tab : TABS[0][0], pick = null; const RANK = { fixer: 0, legend: 1, named: 1, person: 2, pregen: 3, mook: 4 };
    const row = (l, x) => { const w = whole(l, x.id), had = p.has(l, x.id), more = l === 'people' ? [x.role, get('gangs', x.gang)?.name].filter(Boolean).join(', ') : l === 'places' ? [x.kind, get('zones', x.zone)?.name].filter(Boolean).join(', ') : l === 'gangs' ? x.kind : l === 'corps' ? x.tag : l === 'missions' ? [x.from, 'beats, people and places with it'].filter(Boolean).join(', ') : l === 'archs' ? plural(x.floors?.length || 0, 'floor') : l === 'zones' ? x.zoneType : ''; return `<li data-words="${esc(`${w?.all.map(nameOf).join(' ') || nameOf(x)} ${more || ''}`.toLowerCase())}"><button type="button" data-pick="${had ? `open:${had}` : l === 'zones' ? `pinzone:${x.id}` : `pin:${l}:${x.id}`}"><b>${esc(nameOf(x))}</b> <span>${esc(more || '')}</span>${had ? '<i>pinned, go there</i>' : ''}</button></li>`; };
    const body = () => (tab === 'own' ? `<ul class="ct-own">${Object.entries(KINDS).map(([k, v]) => `<li class="c-${v.color}"><button type="button" data-pick="own:${k}">${sign(k)}<b>${v.one}</b></button></li>`).join('')}</ul>` : `<ul class="ct-pick">${tab === 'archs' ? myNets().map(a => { const had = nodes(camp).find(n => secretOf(n.id)?.arch === a.id)?.id; return `<li data-words="${esc(a.d.name.toLowerCase())} yours"><button type="button" data-pick="${had ? `open:${had}` : `net:${a.id}`}"><b>${esc(a.d.name)}</b> <span>Yours, ${plural(a.d.floors?.length || 0, 'floor')}</span>${had ? '<i>pinned, go there</i>' : ''}</button></li>`; }).join('') : ''}${(tab === 'zones' ? CPR.zones.filter(z => !z.group && CPR.map?.shapes.some(s => s.id === z.id)) : once(tab)).filter(x => x.kind !== 'defense').sort((a, b) => (tab === 'people' ? (RANK[a.kind] ?? 2) - (RANK[b.kind] ?? 2) : 0) || nameOf(a).localeCompare(nameOf(b))).map(x => row(tab, x)).join('')}</ul>${tab === 'zones' ? '<p class="hint">Pins everything the book has in that district.</p>' : ''}`);
    ask('Pin something', `<div class="cpr-tabs" role="group" aria-label="What">${TABS.map(([k, w]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${w}</button>`).join('')}</div><label class="ct-q">Find <input type="search" name="q" autofocus></label><div class="ct-cat">${body()}</div><p class="hint">Whatever you pin starts hidden from the players.</p>`, { yes: '', wide: true, ready(f, d) {
      const sift = () => { const q = f.q.value.toLowerCase().trim(); for (const li of f.querySelectorAll('.ct-pick li')) li.hidden = !!q && !li.dataset.words.includes(q); }; f.addEventListener('input', sift);
      f.addEventListener('click', e => { const t = e.target.closest('[data-tab]'), b = e.target.closest('[data-pick]'); if (t) { tab = bookOf.tab = t.dataset.tab; for (const o of f.querySelectorAll('[data-tab]')) o.setAttribute('aria-pressed', o === t); f.querySelector('.ct-cat').innerHTML = body(); f.querySelector('.ct-q').hidden = tab === 'own'; sift(); } if (b) { pick = b.dataset.pick; d.close(); } }); f.querySelector('.ct-q').hidden = tab === 'own';
    } }).then(() => pick && run(pick, null, spot));
  }
  async function own(kind, spot) { const f = await askNode(X, { kind, tag: '' }, { fresh: true }); if (!f) return; let n = ''; step(`${f.d.name} pinned`, () => { const p = pile(camp, { at: spot || middle() }); n = put('node', camp, { ...f.d, ...(f.d.up ? { x: 0, y: 0 } : p.spot(null)) }, { sh: f.sh }); settle(camp); }); const r = rootOf(X.has(n)); pinned([r?.id], f.sh === 'crew' ? 'It’s on the map for everyone.' : X.gm ? 'It’s on the map. Nobody else sees it until you show it.' : 'It’s on your map. Only you see it.'); }
  function run(what, el, spot) {
    const [verb, ...a] = what.split(':');
    switch (verb) {
      case 'nearer': return void fly(((k, m) => ({ k, x: m.w / 2 - (m.w / 2 - cam.x) * k / cam.k, y: m.h / 2 - (m.h / 2 - cam.y) * k / cam.k }))(clamp(cam.k * 1.6, least(), most()), size()), 220); case 'further': return void fly(((k, m) => ({ k, x: m.w / 2 - (m.w / 2 - cam.x) * k / cam.k, y: m.h / 2 - (m.h / 2 - cam.y) * k / cam.k }))(clamp(cam.k / 1.6, least(), most()), size()), 220); case 'fit': return void (zone ? visit('') : fly(overview(), 460));
      case 'zone': location.hash = `${here(X)}?z=${a[0]}`; return; case 'open': if (linking) return void pressed(a[0]); return visit(a[0]);
      case 'spread': { const l = a[0].split(',').map(q => pins.get(q)).filter(Boolean), xs = l.map(p => p.x), ys = l.map(p => p.y), to = toBox([Math.min(...xs) - 6, Math.min(...ys) - 6, Math.max(...xs) + 6, Math.max(...ys) + 6]); if (cam.k >= most() * .95) return void choose('Which one?', l.map(p => [p.id, p.name, KINDS[p.kind].one])).then(q => q && visit(q)); if (to.k < cam.k * 1.35) { const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2; return void fly(toBox([cx, cy, cx, cy], cam.k * 1.9), 420); } return void fly(to, 420); }
      case 'as': as = null; draw(); return; case 'undo': return undo(); case 'book': return bookOf(spot); case 'own': return void own(a[0], spot); case 'mynote': return void own('note', spot);
      case 'string': linking = !linking; root.classList.toggle('linking', !!linking); drawTop(); return;
      case 'net': return pinNet(a[0], spot); case 'pin': return pinBook(a[0], a[1], spot); case 'pinzone': { const was = new Set(nodes(camp).map(n => n.id)); step(`${get('zones', a[0])?.name || 'A district'} pinned`, () => { const p = pile(camp); for (const z of districts(a[0])) for (const q of inZone(p, z)) p.node(q.list, q.x.id); p.done(); }); const l = nodes(camp).filter(n => !was.has(n.id)); if (l.length) pinned(l.filter(n => !n.d.up).map(n => n.id), `${plural(l.length, 'pin')} added, all hidden.`); else say('Everything in that district is pinned already.'); return; }
      default: return void doing(X, S, verb, a, el);
    }
  }
  function pressed(q) { if (linking === true || !X.has(linking)) { linking = q; drawTop(); return; } const a = linking; linking = false; root.classList.remove('linking'); drawTop(); if (a !== q) tie(a, q); }

  // ---- fingers, mouse and keys
  const may = n => n && as === null && n.owner === me(), pull = $('.ct-pull'), pinAt = (x, y) => { let best = null, far = 30; for (const p of pins.values()) { if (!p.pin || p.el.classList.contains('away')) continue; const d = Math.hypot(p.x * cam.k + cam.x - x, p.y * cam.k + cam.y - y); if (d < far) { far = d; best = p; } } return best; };
  gestures(map, {
    what: (e, p) => { const q = e.target.closest('[data-pin]')?.dataset.pin, n = q && X.has(q); if (!n) return null; if (linking || (e.shiftKey && X.gm)) return { q, tie: true, x: p.x, y: p.y }; return may(n) ? { q } : null; }, pan, zoom,
    grab: t => { cut(); dragging = t; if (!t.tie) pins.get(t.q)?.el.classList.add('held'); },
    drag: (dx, dy, p, t) => { const it = pins.get(t.q); if (!it) return; if (t.tie) { const [x, y] = city(p.x, p.y); t.end = pinAt(p.x, p.y); pull.setAttribute('d', cable(it, t.end || { x, y })); return; } it.x += dx / cam.k; it.y += dy / cam.k; it.el.style.transform = `translate(${it.x * cam.k}px,${it.y * cam.k}px)`; strung(); },
    drop: t => { dragging = null; const it = pins.get(t.q); pull.setAttribute('d', ''); it?.el.classList.remove('held'); if (!it) return; if (t.tie) { if (t.end && t.end.id !== t.q) { linking = false; root.classList.remove('linking'); drawTop(); tie(t.q, t.end.id); } return; } const x = Math.round(it.x * 10) / 10, y = Math.round(it.y * 10) / 10, n = X.has(t.q); if (n && (n.d.x !== x || n.d.y !== y)) step(`${n.d.name} moved`, () => book.put({ id: t.q, d: { x, y, loose: false } }, { undo: false })); },
    tap: (e, p) => { if (e.target.closest('button')) return; const z = zoneAt(...city(p.x, p.y)); if (z && z !== zone) location.hash = `${here(X)}?z=${z}`; else if (zone) visit(''); },
    menu: (e, p) => { if (as !== null) return; const q = e.target.closest('[data-pin]')?.dataset.pin, n = q && X.has(q), r = map.getBoundingClientRect(), x = p.x + r.left, y = p.y + r.top; if (n) return menu(x, y, [[`Open ${n.d.name}`, () => visit(q), { icon: 'out' }], ...(X.gm ? [['Who sees it', () => doing(X, S, 'eye', [q], pins.get(q).el), { icon: 'eye' }], ['Tie it to something', () => { linking = q; root.classList.add('linking'); drawTop(); }, { icon: 'string' }]] : []), ...(may(n) ? [['Remove', () => run(`bin:${q}`), { icon: 'bin', danger: true }]] : [])]); const spot = city(p.x, p.y); menu(x, y, X.gm ? [['Pin something here', () => bookOf(spot), { icon: 'pin' }], ['Make your own here', () => { bookOf.tab = 'own'; bookOf(spot); }, { icon: 'plus' }]] : [['Pin a note here', () => own('note', spot), { icon: 'pin' }]]); },
  });
  const key = e => {
    if (document.querySelector('dialog[open], .menu')) return; if (e.key === 'Escape') { if (linking) { run('string'); return; } if (typing()) { document.activeElement.blur(); return; } if (at || list) { e.preventDefault(); const u = X.has(at)?.d.up; visit(X.has(u) ? u : ''); } else if (zone) visit(''); return; }
    if (typing()) return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && X.gm) { e.preventDefault(); undo(!e.shiftKey); return; } if (at || list || !map.contains(document.activeElement) || e.ctrlKey || e.metaKey) return;
    const d = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], q = document.activeElement.dataset?.pin, n = q && X.has(q);
    if (d && e.altKey && may(n)) { e.preventDefault(); step(`${n.d.name} moved`, () => book.put({ id: q, d: { x: Math.round((n.d.x - d[0] * 5) * 10) / 10, y: Math.round((n.d.y - d[1] * 5) * 10) / 10, loose: false } }, { undo: false })); return; }
    if (d) { e.preventDefault(); pan(d[0] * 80, d[1] * 80); } if (e.key === '+' || e.key === '=') zoom(1.3); if (e.key === '-') zoom(1 / 1.3); if (e.key === '0') run('fit');
  };
  document.addEventListener('keydown', key);
  // a pin reached with Tab comes into sight
  layer.addEventListener('focusin', e => { const p = pins.get(e.target.dataset.pin) || pins.get(`z:${e.target.dataset.do?.split(':')[1]}`); if (!p || !e.target.matches(':focus-visible')) return; map.scrollTo(0, 0); const { w, h } = size(), x = p.x * cam.k + cam.x, y = p.y * cam.k + cam.y; if (x < 30 || x > w - 30 || y < (top.offsetHeight || 60) + 20 || y > h - 40) fly({ k: cam.k, x: w / 2 - p.x * cam.k, y: h / 2 - p.y * cam.k }, 260); });
  root.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) run(b.dataset.do, b); });
  root.addEventListener('input', e => { if (e.target.type === 'search') hits(e.target.value); if (e.target.dataset.secret) { clearTimeout(root.saving); const t = e.target; root.saving = setTimeout(() => keep(t), 700); } });
  const keep = t => { const q = t.dataset.secret; if (book.get(q)?.owner === me() && (secretOf(q)?.text || '') !== t.value) secret(camp, q, { text: t.value }); };
  root.addEventListener('change', e => { const t = e.target; if ('as' in t.dataset && t.value !== '') { as = Number(t.value); linking = false; t.blur(); draw(); if (at && !X.has(at)) visit(''); } if (t.dataset.secret) { clearTimeout(root.saving); keep(t); } });
  root.addEventListener('submit', e => { const f = e.target.closest('[data-note]'); if (!f) return; e.preventDefault(); const text = f.text.value.trim(); if (!text) return; put('note', camp, { at: f.dataset.note, text, when: Date.now() }, { sh: f.sh.value }); settle(camp); f.text.value = ''; document.activeElement?.blur(); draw(); });
  top.addEventListener('focusout', () => setTimeout(() => { const h = top.querySelector('.ct-hits'); if (h && !top.contains(document.activeElement)) h.hidden = true; }, 150)); top.addEventListener('focusin', e => { if (e.target.type === 'search' && e.target.value) hits(e.target.value); });

  // ---- news from the others
  const busy = () => dragging || (root.contains(document.activeElement) && typing() && document.activeElement.type !== 'search') || document.querySelector('dialog[open], .menu'), fresh = () => { if (!root.isConnected) return; if (busy()) { stale = true; return; } stale = false; seats(); if (follow()) { const next = items('camp').find(c => c.d.from === id); if (next && !campOf(id)) { location.hash = `#/cpr/c/${next.id}`; return; } } draw(); };
  const deaf = book.listen(why => { if (why === 'there') calm(fresh); else calm(() => (busy() ? (stale = true) : draw())); }), tick = setInterval(() => { if (stale) fresh(); if (document.visibilityState === 'visible') book.fresh?.(9000); }, 10000);
  root.addEventListener('focusout', () => setTimeout(() => stale && fresh(), 60)); const sized = new ResizeObserver(() => { fitTop(); const w = size().w; if (!cam || !w) return; if (sized.w && Math.abs(w - sized.w) > sized.w * .2) { cut(); cam = overview(); go.back = null; } sized.w = w; paint(true); }); sized.observe(map); sized.observe(document.querySelector('.top')); book.fresh?.(3000); seats(); load();
  return { id, root, go, stop() { deaf(); clearInterval(tick); cut(); cancelAnimationFrame(frame); dry(); sized.disconnect(); document.removeEventListener('keydown', key); if (cam) CAMS.set(id, { w: innerWidth, cam: go.back && (at || list) ? go.back : cam }); } };
}
