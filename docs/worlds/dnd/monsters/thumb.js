// The little picture of a creature in lists, and the note that several creatures print the same mini.
import { esc } from '../../../js/shared/text.js';
import { drawFlat } from '../../../js/minis/mini.js';
import { pal } from '../../../js/minis/draw.js';

let DB;
export const useArt = db => { DB = db; };
export function thumb(slug, box = 56) {
  const a = DB.art[slug];
  if (!a) return '<div class="thumb empty" title="No mini art yet">?</div>';
  const cv = document.createElement('canvas');
  drawFlat(cv, a.front, pal(), { scale: Math.max(1, Math.floor(box / Math.max(a.w, a.h))), relief: false });
  return `<img class="thumb" alt="" src="${cv.toDataURL()}">`;
}
export function sameNote(a) {
  if (a.big) return `<p class="same"><strong>Stand-in for now:</strong> the <a href="#/m/${a.lent}">${esc(DB.bySlug[a.lent]?.name || a.lent)}</a> made ${a.big} times as big. This one will get more detailed art of its own.</p>`;
  if (a.lent) return `<p class="same"><strong>Same body as</strong> <a href="#/m/${a.lent}">${esc(DB.bySlug[a.lent]?.name || a.lent)}</a>. Print it in another theme to tell them apart.</p>`;
  if (!a.same?.length) return '';
  return `<p class="same"><strong>Same mini as</strong> ${a.same.map(s => `<a href="#/m/${s}">${esc(DB.bySlug[s]?.name || s)}</a>`).join(', ')}. They print identically, so one mini can stand in for all of them.</p>`;
}
