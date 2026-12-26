// The look of Cyberpunk RED: rain, neon and torn paper. All drawn here; no pictures out of the books. The styles are in cpr.css.
//
// PLACES     body[data-place]: 'street' (every ordinary page), 'city' (the campaign map, city.css), 'net' (a netrun, net.css). pages.js sets it.
// COLOR      what a colour means: job pink, person sodium, place cyan, gang red, corp violet, net green. As a class: c-pink, c-cyan, c-sodium, c-violet, c-red, c-green.
// KIND       the colour of a kind of node: KIND.fixer -> 'sodium'
// page(site, { title, lede, crumbs: [[words, address]], tools, body, cls })   a whole page with a sprayed heading. Returns its element.
// neon(words, { color, tag, href, dead, flick })   a tube sign with its reflection in the wet ground. One flickering sign a page is enough.
// box(body, { color, title, tag })                 a panel framed by a tube
// poster({ title, body, foot, href, act, tilt, stamp, color })   a torn sheet of paper. act: a data-do for a button in place of a link
// spray(words, tag)     a sprayed heading      tape(words)  a strip of tape      sticker(words, color)  a small label
// wet(html)             the same thing upside down in the wet street, for screen readers only once
// stat(name, value, { base, act })   one glowing number      bar(now, max, { name, color })   a row of tube for Hit Points and the like
// tabs(list, on, name)  buttons for switching: list [[id, words]]; the pressed one has aria-pressed
// empty(words, more)    a page or list with nothing in it yet
// skyline(seed)         our own city as an SVG      rain()  starts the rain on street pages, stops by itself
// wetWindow(el, { drops })   a pane of glass with drops running down, as the first child of el. Returns a function that stops it.
// sheet('net.css')      loads a style file of this book once; wait for it before drawing
import { esc } from '../../js/shared/text.js';

export const COLOR = { pink: '#ff2d78', cyan: '#22e0d8', sodium: '#ff9d2e', violet: '#9a5cff', red: '#ff3b1f', green: '#38ff7a' };
export const KIND = { job: 'pink', gig: 'pink', mission: 'pink', person: 'sodium', fixer: 'sodium', crew: 'sodium', place: 'cyan', zone: 'cyan', gang: 'red', fight: 'red', corp: 'violet', net: 'green', run: 'green' };
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const tone = (c, d = 'cyan') => `c-${COLOR[c] ? c : KIND[c] || d}`, loaded = new Map();
export const sheet = name => { if (!loaded.has(name)) loaded.set(name, new Promise(done => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(`./${name}`, import.meta.url).href; l.onload = l.onerror = () => done(); document.head.append(l); })); return loaded.get(name); };

export const wet = html => `<span class="cpr-wet" aria-hidden="true">${html}</span>`;
export function neon(words, { color = 'pink', tag = 'span', href = '', dead = false, flick = false } = {}) { const w = `<span class="cpr-tube${flick ? ' flick' : ''}">${esc(words)}</span>`; return `<${tag} class="cpr-neon ${tone(color)}${dead ? ' dead' : ''}">${href ? `<a href="${esc(href)}">${w}</a>` : w}${wet(esc(words))}</${tag}>`; }
export const spray = (words, tag = 'h1', color = 'pink') => `<${tag} class="cpr-spray ${tone(color)}"><span>${esc(words)}</span></${tag}>`;
export const tape = words => `<span class="cpr-tape">${esc(words)}</span>`;
export const sticker = (words, color = 'cyan') => `<span class="cpr-sticker ${tone(color)}">${esc(words)}</span>`;
export const box = (body, { color = 'cyan', title = '', tag = 'section' } = {}) => `<${tag} class="cpr-box ${tone(color)}">${title ? `<h2>${esc(title)}</h2>` : ''}${body}</${tag}>`;
const lean = s => ([...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % 5) - 2;      // the same sheet always hangs the same way
export function poster({ title, body = '', foot = '', href = '', act = '', tilt, stamp = '', color = 'pink' } = {}) {
  const t = esc(title || ''), head = href ? `<a href="${esc(href)}">${t}</a>` : act ? `<button type="button" data-do="${esc(act)}">${t}</button>` : t; return `<article class="cpr-poster ${tone(color)}${href || act ? ' goes' : ''}" style="--tilt:${(tilt ?? lean(title) * .6).toFixed(1)}deg;--torn:${Math.abs(lean(title)) + 1}"><div class="cpr-paper"><h3>${head}</h3>${body}${foot ? `<p class="foot-line">${foot}</p>` : ''}</div>${stamp ? `<b class="cpr-stamp">${esc(stamp)}</b>` : ''}</article>`;
}
export const stat = (name, value, { base, act = '' } = {}) => { const x = `<b>${esc(value)}</b><span>${esc(name)}</span>${base !== undefined && base !== value ? `<small>of ${esc(base)}</small>` : ''}`; return act ? `<button type="button" class="cpr-stat" data-do="${esc(act)}">${x}</button>` : `<div class="cpr-stat">${x}</div>`; };
export const bar = (now, max, { name = '', color = 'pink' } = {}) => `<div class="cpr-bar ${tone(color)}" role="meter" aria-label="${esc(name)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.max(0, Math.min(max, now))}"><i style="width:${max > 0 ? Math.max(0, Math.min(100, (now / max) * 100)) : 0}%"></i><span>${esc(name)} <b>${now}</b> of ${max}</span></div>`;
export const tabs = (list, on, name = 'Show') => `<div class="cpr-tabs" role="group" aria-label="${esc(name)}">${list.map(([k, w]) => `<button type="button" data-tab="${esc(k)}" aria-pressed="${k === on}">${esc(w)}</button>`).join('')}</div>`;
export const empty = (words, more = '') => `<div class="cpr-empty"><p>${esc(words)}</p>${more}</div>`;
export function page(site, { title, lede = '', crumbs = [], tools = '', body = '', cls = '', color = 'pink' }) {
  site.setTitle(title); site.view.innerHTML = `<section class="page cpr ${cls}">${crumbs.length ? `<nav class="cpr-crumb" aria-label="Where you are">${crumbs.map(([w, a]) => `<a href="${esc(a)}">${esc(w)}</a>`).join(' <span aria-hidden="true">/</span> ')}</nav>` : ''}<header class="cpr-head">${spray(title, 'h1', color)}${lede ? `<p class="lede">${lede}</p>` : ''}${tools ? `<div class="cpr-line">${tools}</div>` : ''}</header>${body}</section>`; return site.view.firstElementChild;
}

/** A row of towers with lit windows and blank signs. The same seed gives the same city. */
export function skyline(seed = 7) {
  let n = seed * 7919 + 13; const r = () => (n = (n * 16807) % 2147483647) / 2147483647, out = [], neonAt = [COLOR.pink, COLOR.cyan, COLOR.sodium, COLOR.violet];
  for (const [layer, fill, low, high] of [[0, '#33194f', 210, 350], [1, '#1d1038', 130, 280], [2, '#0c0719', 60, 190]]) for (let x = -20; x < 1460;) {
    const w = 46 + r() * 96, h = low + r() * (high - low), y = 420 - h, cut = r() < .4 ? 12 + r() * 20 : 0; out.push(`<path d="M${x | 0} 420V${(y + cut) | 0}l${cut | 0}-${cut | 0}H${(x + w) | 0}V420z" fill="${fill}"/>`); if (r() < .4) out.push(`<path d="M${(x + w / 2) | 0} ${y | 0}v-${(14 + r() * 34) | 0}" stroke="${fill}" stroke-width="3"/>`);
    if (layer) { let d = ''; for (let yy = y + cut + 12; yy < 408; yy += 13) for (let xx = x + 8; xx < x + w - 10; xx += 12) if (r() < .3) d += `M${xx | 0} ${yy | 0}h5v5h-5z`; out.push(`<path d="${d}" fill="${r() < .5 ? '#ffc98a' : '#8fd9e6'}" opacity="${layer === 1 ? .5 : .8}"/>`); }
    if (layer && r() < .42) { const c = neonAt[(r() * 4) | 0], sw = 11 + r() * 9, sh = 40 + r() * 58, sx = x + w * .3, sy = y + cut + 16; out.push(`<g filter="url(#cprglow)" fill="none" stroke="${c}" stroke-width="2.6"><rect x="${sx | 0}" y="${sy | 0}" width="${sw | 0}" height="${sh | 0}" rx="3"/><path d="M${(sx + sw / 2) | 0} ${(sy + 8) | 0}v${(sh - 16) | 0}" stroke-dasharray="7 5"/></g>`); }
    x += w + (layer === 2 ? r() * 26 : -4);
  }
  return `<svg class="cpr-sky" viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="cprdusk" x2="0" y2="1"><stop stop-color="#0b0714"/><stop offset=".55" stop-color="#2a1140"/><stop offset="1" stop-color="#6b1846"/></linearGradient><filter id="cprglow" x="-150%" y="-40%" width="400%" height="180%"><feGaussianBlur stdDeviation="5" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><path fill="url(#cprdusk)" d="M0 0h1440v420H0z"/>${out.join('')}</svg>`;
}

// ------------------------------------------------------------------ rain
let falling = null;
/** One canvas behind the page. It runs while the street is there and the tab is in sight; without motion it's one still picture. */
export function rain() {
  let c = document.getElementById('cpr-rain'); if (!c) { c = document.createElement('canvas'); c.id = 'cpr-rain'; c.setAttribute('aria-hidden', 'true'); document.body.prepend(c); }
  if (falling) return; const g = c.getContext('2d'); let drops = [], then = 0; const here = () => document.body.dataset.book === 'cyberpunkred' && (document.body.dataset.place || 'street') === 'street';
  const fit = () => { c.width = innerWidth; c.height = innerHeight; drops = Array.from({ length: Math.min(170, (c.width * c.height) / 9000) | 0 }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, l: 14 + Math.random() * 44, v: 540 + Math.random() * 700, o: .05 + Math.random() * .16 })); };
  const draw = now => {
    if (!here()) { falling = null; c.remove(); return; } if (c.width !== innerWidth || c.height !== innerHeight) fit(); const dt = Math.min(.05, (now - then) / 1000 || 0); then = now; g.clearRect(0, 0, c.width, c.height);
    for (const r of drops) { g.strokeStyle = `rgba(206,190,255,${r.o})`; g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x - r.l * .12, r.y + r.l); g.stroke(); r.y += r.v * dt; r.x -= r.v * .12 * dt; if (r.y > c.height) { r.y = -60; r.x = Math.random() * c.width * 1.1; } }
    if (still()) { falling = null; return; } falling = requestAnimationFrame(draw);      // a hidden tab gets no frames, so it rests by itself
  };
  falling = requestAnimationFrame(draw);
}
export function wetWindow(el, { drops = 420 } = {}) {
  const c = document.createElement('canvas'); c.className = 'cpr-glass'; c.setAttribute('aria-hidden', 'true'); el.prepend(c); const g = c.getContext('2d'); let D = [], id = 0, over = false, then = 0;
  const one = (y = Math.random() * c.height) => { const r = Math.random() ** 3 * 7 + 1; return { x: Math.random() * c.width, y, r, v: r > 5 ? 14 + Math.random() * 46 : 0 }; }, fit = () => { c.width = el.clientWidth; c.height = el.clientHeight; D = Array.from({ length: Math.min(drops, (c.width * c.height) / 1600) | 0 }, () => one()); };
  const draw = now => {
    if (over || !c.isConnected) return; if (c.width !== el.clientWidth || c.height !== el.clientHeight) fit(); const dt = Math.min(.05, (now - then) / 1000 || 0); then = now; g.clearRect(0, 0, c.width, c.height);
    for (const p of D) { if (p.v) { const t = g.createLinearGradient(0, p.y - 110, 0, p.y); t.addColorStop(0, 'rgba(200,230,255,0)'); t.addColorStop(1, 'rgba(200,230,255,.17)'); g.fillStyle = t; g.fillRect(p.x - p.r * .6, p.y - 110, p.r * 1.2, 110); p.y += p.v * dt; if (p.y > c.height + 110) Object.assign(p, one(-10)); } g.fillStyle = 'rgba(4,14,26,.42)'; g.beginPath(); g.ellipse(p.x, p.y, p.r * .86, p.r, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(235,246,255,.6)'; g.beginPath(); g.arc(p.x - p.r * .25, p.y - p.r * .35, p.r * .3, 0, 7); g.fill(); }
    if (!still()) id = requestAnimationFrame(draw);
  };
  id = requestAnimationFrame(draw); return () => { over = true; cancelAnimationFrame(id); c.remove(); };
}
