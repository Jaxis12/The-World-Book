// The books' pictures on a page. An entry's own picture has its id, more of them are <id>@2, <id>@3...; one that shares another entry's picture says
// { id, same } (picOf in data.js follows it). They come in the private packs, so without a pack there is simply nothing here.
//   shots(ids) -> [{ id, pic, w, h, cap }], every picture once; gallery(l, name) -> the row of small ones; wirePics(el) opens one big, to zoom and drag
import { esc } from '../../js/shared/text.js';
import { picOf } from './data.js';

/** Every picture of these entries, the main ones first. The same picture isn't shown twice. */
export function shots(ids) {
  const main = [], more = [], seen = new Set(), take = (id, to) => { const a = picOf(id); if (a && !seen.has(a.pic)) { seen.add(a.pic); to.push({ ...a, id }); } return !!a; };
  for (const id of ids) { take(id, main); for (let i = 2; take(`${id}@${i}`, more); i++); } return [...main, ...more];
}
/** One picture as a button that opens it big. */
export const shot = (a, name) => `<button type="button" class="cpr-shot" data-pic="${esc(a.id)}" aria-label="${esc(`${a.cap || name}: see it big`)}"><img src="${a.pic}" width="${a.w}" height="${a.h}" alt="" loading="lazy"></button>`;
export const gallery = (l, name) => (l.length ? `<ul class="cpr-shots">${l.map(a => `<li><figure>${shot(a, name)}${a.cap ? `<figcaption>${esc(a.cap)}</figcaption>` : ''}</figure></li>`).join('')}</ul>` : '');

/** A map is only useful when it can be read: opens fitted to the window, a press or the button shows it at full size, to scroll or drag around. */
function open(id, name) {
  const a = picOf(id); if (!a) return; const d = document.createElement('dialog'); d.className = 'cpr-big'; d.setAttribute('aria-label', a.cap || name);
  d.innerHTML = `<div class="cpr-big-in"><img src="${a.pic}" width="${a.w}" height="${a.h}" alt="${esc(a.cap || name)}"></div><footer><p>${esc(a.cap || name)}</p><button type="button" class="btn" data-zoom aria-pressed="false">Bigger</button><button type="button" class="btn primary" data-shut>Close</button></footer>`;
  const box = d.firstChild, pic = box.firstChild, b = d.querySelector('[data-zoom]'); let drag = null, moved = false;
  const zoom = (x = .5, y = .5) => { const on = d.classList.toggle('zoom'); b.textContent = on ? 'Fit it' : 'Bigger'; b.setAttribute('aria-pressed', on); pic.style.width = on ? `${Math.max(a.w * 1.35, box.clientWidth * 1.5) | 0}px` : ''; if (on) { box.scrollLeft = pic.offsetWidth * x - box.clientWidth / 2; box.scrollTop = pic.offsetHeight * y - box.clientHeight / 2; } };
  box.onpointerdown = e => { moved = false; if (e.pointerType === 'mouse' && d.classList.contains('zoom')) { e.preventDefault(); drag = [e.clientX + box.scrollLeft, e.clientY + box.scrollTop]; box.setPointerCapture(e.pointerId); } };
  box.onpointermove = e => { if (!drag) return; const x = drag[0] - e.clientX, y = drag[1] - e.clientY; if (Math.hypot(x - box.scrollLeft, y - box.scrollTop) > 4) moved = true; box.scrollLeft = x; box.scrollTop = y; }; box.onpointerup = box.onpointercancel = () => { drag = null; };
  box.onclick = e => { if (moved) return; const r = pic.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { d.close(); return; } zoom((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  b.onclick = () => zoom(); d.querySelector('[data-shut]').onclick = () => d.close(); const gone = () => d.close(); addEventListener('hashchange', gone, { once: true }); d.onclose = () => { removeEventListener('hashchange', gone); d.remove(); }; document.body.append(d); d.showModal();
}
export const wirePics = el => el.addEventListener('click', e => { const b = e.target.closest('[data-pic]'); if (b) open(b.dataset.pic, b.getAttribute('aria-label').replace(/: see it big$/, '')); });
