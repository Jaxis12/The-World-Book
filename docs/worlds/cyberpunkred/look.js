// The look of Cyberpunk RED: Night City through your character's eyes. All drawn here; no pictures out of the books. The styles are in cpr.css.
//
// PLACES     body[data-place]: 'street' (every ordinary page), 'city' (the campaign map, city.css), 'net' (a netrun, net.css). pages.js sets it.
// COLOR      what a colour means: job pink, person sodium, place cyan, gang red, corp violet, net green. As a class: c-pink, c-cyan, c-sodium, c-violet, c-red, c-green.
//            Only for drawing on a canvas. On a page, use the class: cpr.css knows the colour by night and by day.
// KIND       the colour of a kind of node: KIND.fixer -> 'sodium'
// page(site, { title, lede, crumbs: [[words, address]], tools, body, cls, back })   a whole page with its heading. Returns its element. back: pictures of the packs, the first there is goes behind the heading.
// neon(words, { color, tag, href, dead })          big letters: the title, a sign
// box(body, { color, title, tag })                 a panel with one corner cut off
// poster({ title, body, foot, href, act, stamp, color })   a tile. act: a data-do for a button in place of a link
// spray(words, tag)     a page's heading       tape(words)  a heading over a group      sticker(words, color)  a small label
// stat(name, value, { base, act })   one hexagon      bar(now, max, { name, color })   a bar in pieces for Hit Points and the like
// tabs(list, on, name)  buttons for switching: list [[id, words]]; the pressed one has aria-pressed
// answers([[words, address, note]])  a menu as answers to somebody's question; the first one is gold
// empty(words, more)    a page or list with nothing in it yet
// skyline(seed)         our own city under a red sun, as an SVG
// lamp()                the day and night switch in the header; isDay(), setDay(on). Kept on this device.
// sheet('net.css')      loads a style file of this book once; wait for it before drawing
import { esc } from '../../js/shared/text.js';
import { picOf } from './data.js';

export const COLOR = { pink: '#ff2d78', cyan: '#22e0d8', sodium: '#ff9d2e', violet: '#9a5cff', red: '#ff3b1f', green: '#38ff7a' };
export const KIND = { job: 'pink', gig: 'pink', mission: 'pink', person: 'sodium', fixer: 'sodium', crew: 'sodium', place: 'cyan', zone: 'cyan', gang: 'red', fight: 'red', corp: 'violet', net: 'green', run: 'green' };
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const tone = (c, d = 'cyan') => `c-${COLOR[c] ? c : KIND[c] || d}`, loaded = new Map();
export const sheet = name => { if (!loaded.has(name)) loaded.set(name, new Promise(done => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(`./${name}`, import.meta.url).href; l.onload = l.onerror = () => done(); document.head.append(l); })); return loaded.get(name); };

export function neon(words, { color = 'red', tag = 'span', href = '', dead = false } = {}) { return `<${tag} class="cpr-neon ${tone(color)}${dead ? ' dead' : ''}">${href ? `<a href="${esc(href)}">${esc(words)}</a>` : esc(words)}</${tag}>`; }
export const spray = (words, tag = 'h1', color = 'pink') => `<${tag} class="cpr-spray ${tone(color)}"><span>${esc(words)}</span></${tag}>`;
export const tape = words => `<span class="cpr-tape">${esc(words)}</span>`;
export const sticker = (words, color = 'cyan') => `<span class="cpr-sticker ${tone(color)}">${esc(words)}</span>`;
export const box = (body, { color = 'cyan', title = '', tag = 'section' } = {}) => `<${tag} class="cpr-box ${tone(color)}">${title ? `<h2>${esc(title)}</h2>` : ''}${body}</${tag}>`;
export function poster({ title, body = '', foot = '', href = '', act = '', stamp = '', color = 'pink' } = {}) {
  const t = esc(title || ''), head = href ? `<a href="${esc(href)}">${t}</a>` : act ? `<button type="button" data-do="${esc(act)}">${t}</button>` : t; return `<article class="cpr-poster ${tone(color)}${href || act ? ' goes' : ''}"><div class="cpr-paper"><h3>${head}</h3>${body}${foot ? `<p class="foot-line">${foot}</p>` : ''}</div>${stamp ? `<b class="cpr-stamp">${esc(stamp)}</b>` : ''}</article>`;
}
export const stat = (name, value, { base, act = '' } = {}) => { const x = `<b>${esc(value)}</b><span>${esc(name)}</span>${base !== undefined && base !== value ? `<small>of ${esc(base)}</small>` : ''}`; return act ? `<button type="button" class="cpr-stat" data-do="${esc(act)}">${x}</button>` : `<div class="cpr-stat">${x}</div>`; };
export const bar = (now, max, { name = '', color = 'pink' } = {}) => `<div class="cpr-bar ${tone(color)}" role="meter" aria-label="${esc(name)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.max(0, Math.min(max, now))}"><i style="width:${max > 0 ? Math.max(0, Math.min(100, (now / max) * 100)) : 0}%"></i><span>${esc(name)} <b>${now}</b> of ${max}</span></div>`;
export const tabs = (list, on, name = 'Show') => `<div class="cpr-tabs" role="group" aria-label="${esc(name)}">${list.map(([k, w]) => `<button type="button" data-tab="${esc(k)}" aria-pressed="${k === on}">${esc(w)}</button>`).join('')}</div>`;
export const answers = l => `<nav class="cpr-answers" aria-label="What to do">${l.filter(Boolean).map(([w, a, n], i) => `<a href="${esc(a)}"${i ? '' : ' class="main"'}>${esc(w)}${n ? `<span>${esc(n)}</span>` : ''}</a>`).join('')}</nav>`;
export const empty = (words, more = '') => `<div class="cpr-empty"><p>${esc(words)}</p>${more}</div>`;
export function page(site, { title, lede = '', crumbs = [], tools = '', body = '', cls = '', color = 'pink', back = [] }) {
  const a = back.map(picOf).find(Boolean);
  site.setTitle(title); site.view.innerHTML = `<section class="page cpr ${cls}">${crumbs.length ? `<nav class="cpr-crumb" aria-label="Where you are">${crumbs.map(([w, a]) => `<a href="${esc(a)}">${esc(w)}</a>`).join(' <span aria-hidden="true">/</span> ')}</nav>` : ''}<header class="cpr-head${a ? ' on-pic' : ''}">${a ? `<div class="cpr-back" style="background-image:url(${a.pic})" aria-hidden="true"></div>` : ''}${spray(title, 'h1', color)}${lede ? `<p class="lede">${lede}</p>` : ''}${tools ? `<div class="cpr-line">${tools}</div>` : ''}</header>${body}</section>`; return site.view.firstElementChild;
}

/** Rows of towers with lit windows under a red sun. The same seed gives the same city; cpr.css colours it by night and by day. */
export function skyline(seed = 7) {
  let n = seed * 7919 + 13; const r = () => (n = (n * 16807) % 2147483647) / 2147483647, out = [];
  for (const [layer, low, high] of [[0, 210, 350], [1, 130, 280], [2, 60, 190]]) for (let x = -20; x < 1460;) {
    const w = 46 + r() * 96, h = low + r() * (high - low), y = 420 - h, cut = r() < .4 ? 12 + r() * 20 : 0; out.push(`<path class="s${layer}" d="M${x | 0} 420V${(y + cut) | 0}l${cut | 0}-${cut | 0}H${(x + w) | 0}V420z"/>`); if (r() < .4) out.push(`<path class="m${layer}" d="M${(x + w / 2) | 0} ${y | 0}v-${(14 + r() * 34) | 0}"/>`);
    if (layer) { let d = ''; for (let yy = y + cut + 12; yy < 408; yy += 13) for (let xx = x + 8; xx < x + w - 10; xx += 12) if (r() < .2) d += `M${xx | 0} ${yy | 0}h5v5h-5z`; out.push(`<path class="w${r() < .6 ? 1 : 2}" d="${d}"/>`); }
    x += w + (layer === 2 ? r() * 26 : -4);
  }
  return `<svg class="cpr-sky" viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path class="air" d="M0 0h1440v420H0z"/><circle class="sun" cx="1040" cy="170" r="118"/>${out.join('')}</svg>`;
}

// ------------------------------------------------------------------ day and night
const KEY = 'worldbook.cpr.theme', MOON = 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z', SUN = 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4.2 2.8 7 5.6 5.6 7 2.8 4.2zM18.4 17l2.8 2.8-1.4 1.4-2.8-2.8zM2.8 19.8 5.6 17 7 18.4l-2.8 2.8zM17 5.6l2.8-2.8 1.4 1.4L18.4 7z';
export const isDay = () => { try { return localStorage.getItem(KEY) === 'day'; } catch { return document.body.classList.contains('cpr-day'); } };
export function setDay(on) { try { localStorage.setItem(KEY, on ? 'day' : 'night'); } catch { /* private mode: until the page closes */ } wear(on); }
function wear(on) { document.body.classList.toggle('cpr-day', on); const b = document.querySelector('.cpr-lamp'); if (!b) return; b.setAttribute('aria-checked', String(on)); b.title = on ? 'Make it night' : 'Make it day'; b.querySelector('path').setAttribute('d', on ? MOON : SUN); }
/** Once, as the book opens. cpr.css hides the switch in the other games, and its colours only count in this book. */
export function lamp() {
  if (document.querySelector('.cpr-lamp')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'cpr-lamp'; b.setAttribute('role', 'switch'); b.setAttribute('aria-label', 'Day in Night City'); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>';
  b.onclick = () => setDay(!document.body.classList.contains('cpr-day')); document.querySelector('.top')?.append(b); wear(isDay()); addEventListener('storage', e => { if (e.key === KEY) wear(isDay()); });
}
