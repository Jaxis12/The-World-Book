// Which picture belongs to an entry, and where it goes: a cut-out figure stands in the sky, a painting is framed on the page.
// A picture's id is the entry's id, or 'list:id' where two lists share one. Some ids only sound alike: the picture's own `only` names the lists it belongs to.
import { esc } from '../../js/shared/text.js';
import { get, morePics, nameOf, picOf } from './data.js';
import { fig } from './look.js';

const only = id => get('art', id)?.only;
export const picFor = (k, x) => { const a = picOf(x.id, k); return !a?.pic || (a.id === x.id && ((a.only && !a.only.includes(k)) || (a.of && a.of !== x.id))) ? null : a; };
/** For page({ fig }): the figure in the sky, or nothing. */
export const inSky = (k, x) => (picFor(k, x)?.rim ? { id: x.id, list: k } : '');
const frame = (a, alt, cls = '') => `<img class="ref-pic ${cls}" src="${a.pic}" width="${a.w}" height="${a.h}" alt="${esc(alt)}" loading="lazy">`;
/** A painting of the entry itself, for the top of its page. */
export const painting = (k, x) => { const a = picFor(k, x); return a && !a.rim ? frame(a, nameOf(x)) : ''; };
export const mapOf = x => { const a = get('art', `map-${x.id}`); return a?.pic ? frame(a, `The map of ${nameOf(x)}`, 'ref-map') : ''; };
/** Its other pictures. Several lists can share the id, so only where the first one is its own (or there is none). */
export const others = (k, x) => (only(x.id) || (picOf(x.id) && !picFor(k, x)) ? '' : morePics(x.id).filter(a => a.pic).map(a => (a.rim ? fig(a.id, { cls: 'ref-pic', alt: nameOf(x) }) : frame(a, nameOf(x)))).join(''));
/** Moves the figure from the sky into the head of the page, so it stands beside the name, and on a phone below it, and never behind a button. */
export function stand(root) { const f = root.querySelector('.ln-sky > .ln-fig'), a = f && f.querySelector('img'); if (!f) return root; f.classList.add('ref-stands'); if (a.getAttribute('width') > a.getAttribute('height') * 1.4) f.classList.add('wide'); root.querySelector('.ln-head').append(f); return root; }
