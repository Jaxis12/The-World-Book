// The pieces every page of this book is made of: "the burning horizon" (personal/books/lancer/STYLE.md). A sky per menu, machines backlit against it.
// page(site, { title, lede, crumbs, tools, body, cls, sky, fig })   draws a page; sky: a name in SKY, or a maker's id; fig: a picture's id (or { id, list }) that stands in the sky
// fig(id, { cls, alt, list })   a figure in its own colours: full by day, dimmed by night with a rim of the sky's light. '' when this person has no such picture
// panel, box, kv, tabs, gauge, row, rows, chip, empty, crumb   small pieces; sky(name) changes only the sky; sheet('fight.css') loads a style file once
import { esc } from '../../js/shared/text.js';
import { picOf } from './data.js';

/** Which sky a menu has. The colours are in ln.css, under body[data-sky=...]. */
export const SKY = { '': 'ember', missions: 'ember', fight: 'ember', galaxy: 'blink', pilot: 'dawn', gear: 'gold', enemies: 'blood', fleet: 'violet', solo: 'ash', look: 'ash', learn: 'ash' };
const MAKER = { 'ips-n': 'ipsn', ipsn: 'ipsn', ssc: 'ssc', horus: 'horus', ha: 'ha', gms: 'ash' };
export const sky = name => { document.body.dataset.sky = MAKER[name] || SKY[name] || name || 'ember'; };
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const loaded = new Map();
export const sheet = name => { if (!loaded.has(name)) loaded.set(name, new Promise(done => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(`./${name}`, import.meta.url).href; l.onload = l.onerror = () => done(); document.head.append(l); })); return loaded.get(name); };

export function fig(id, { cls = '', alt = '', list = '' } = {}) {
  const a = picOf(id, list); if (!a?.pic) return ''; const lit = ['wrap', 'rim'].filter(k => a[k]).map(k => `<i class="${k}" style="-webkit-mask-image:url(${a[k]});mask-image:url(${a[k]})"></i>`).join('');
  return `<span class="ln-fig ${cls}${a.rim ? '' : ' flat'}" style="aspect-ratio:${a.w}/${a.h}"><img src="${a.pic}" width="${a.w}" height="${a.h}" alt="${esc(alt)}" loading="lazy">${lit}</span>`;
}
export const crumb = (h, words) => `<a class="ln-crumb" href="${esc(h)}">${esc(words)}</a>`;
/** Everything but body is optional. lede, tools and body are HTML; title is text. */
export function page(site, { title, lede = '', crumbs = '', tools = '', body = '', cls = '', sky: s, fig: f = '' }) {
  if (s !== undefined) sky(s); site.setTitle(title); const pic = f && (typeof f === 'string' ? fig(f) : fig(f.id, f));
  site.view.innerHTML = `<section class="page ln ${cls}${pic ? ' has-fig' : ''}"><div class="ln-sky" aria-hidden="true">${pic}</div><header class="ln-head">${crumbs ? `<nav class="ln-crumbs" aria-label="Back">${crumbs}</nav>` : ''}<h1>${esc(title)}</h1>${lede ? `<div class="lede">${lede}</div>` : ''}${tools ? `<div class="ln-tools">${tools}</div>` : ''}</header>${body}</section>`;
  return site.view.firstElementChild;
}
export const panel = (title, body, cls = '') => `<section class="ln-panel ${cls}">${title ? `<h2>${esc(title)}</h2>` : ''}${body}</section>`;
/** Facts as name and value. l: [[name, value html]] */
export const kv = l => `<dl class="ln-kv">${l.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
/** A bar in pieces, one for each point (up to 30), with words for who can't see it. */
export const gauge = (name, left, most, cls = '') => `<div class="ln-gauge ${cls}"><span>${esc(name)}</span><b>${left} of ${most}</b><span class="ln-bits" aria-hidden="true">${most <= 30 ? Array.from({ length: Math.max(0, most) }, (_, i) => `<i${i < left ? ' class="f"' : ''}></i>`).join('') : `<i class="f" style="flex:${left}"></i><i style="flex:${Math.max(0, most - left)}"></i>`}</span></div>`;
/** Links or buttons in a list: name big, one line under it. l: [{ name, says, href | attrs, on, right }] */
export const rows = (l, cls = '') => `<ul class="ln-rows ${cls}">${l.map(x => { const inner = `<b>${esc(x.name)}</b>${x.says ? `<span>${x.says}</span>` : ''}${x.right ? `<em>${x.right}</em>` : ''}`; return `<li${x.on ? ' class="on"' : ''}>${x.href ? `<a href="${esc(x.href)}">${inner}</a>` : `<button type="button" ${x.attrs || ''}>${inner}</button>`}</li>`; }).join('')}</ul>`;
/** Buttons to switch with. l: [[key, words]] */
export const tabs = (l, on, at = 'tab') => `<div class="ln-tabs" role="tablist">${l.map(([k, w]) => `<button type="button" role="tab" data-${at}="${esc(k)}" aria-selected="${k === on}">${esc(w)}</button>`).join('')}</div>`;
export const chip = (words, cls = '') => `<span class="ln-chip ${cls}">${esc(words)}</span>`;
export const empty = (words, more = '') => `<div class="ln-empty"><p>${words}</p>${more}</div>`;

// ------------------------------------------------------------------ day and night. The galaxy is a hologram: always dark (the owner)
const KEY = 'worldbook.ln.day.v1', MOON = 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z', SUN = 'M12 7.500a4.500 4.500 0 1 0 .1 0M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M19 5l-1.700 1.700M6.700 17.300L5 19';
export const isDay = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
/** Which pages are holograms: pages.js says so with body[data-holo]. */
export function wear() {
  const holo = document.body.dataset.holo === '1', on = isDay() && !holo, b = document.querySelector('.ln-lamp'); document.body.classList.toggle('ln-day', on);
  if (b) { b.hidden = holo; b.setAttribute('aria-checked', String(isDay())); b.title = isDay() ? 'Make it night' : 'Make it day'; b.querySelector('path').setAttribute('d', isDay() ? MOON : SUN); }
}
export function setDay(on) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private mode */ } wear(); }
/** Once, as the book opens. ln.css hides the switch in the other games, and its colours only count in this book. */
export function lamp() {
  if (document.querySelector('.ln-lamp')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'ln-lamp'; b.setAttribute('role', 'switch'); b.setAttribute('aria-label', 'Day version'); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>';
  b.onclick = () => setDay(!isDay()); document.querySelector('.top')?.append(b); wear(); addEventListener('storage', e => { if (e.key === KEY) wear(); });
}
