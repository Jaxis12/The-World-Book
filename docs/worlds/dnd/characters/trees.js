// Skill and talent trees: the chart of what leads to what, and the button that opens someone's own copy of a book at the right page.
import { esc } from '../../../js/shared/text.js';
import { pdfButton, pageLink } from '../../../js/shared/bookpdf.js';

/** Which row each choice sits in: how many steps it is from a start. */
export function rows(tree) {
  const depth = new Map(tree.filter(x => x.start).map(x => [x.n, 0]));
  for (let go = true; go;) { go = false; for (const x of tree) if (!depth.has(x.n)) { const d = x.from.filter(n => depth.has(n)).map(n => depth.get(n)); if (d.length) { depth.set(x.n, Math.min(...d) + 1); go = true; } } }
  const out = []; for (const x of tree) { const d = depth.get(x.n) ?? 0; (out[d] ||= []).push(x); }
  // Each one goes under what it comes from, so the lines cross as little as they can.
  const at = new Map(); for (const row of out) { const mid = x => { const p = x.from.map(n => at.get(n)).filter(v => v !== undefined); return p.length ? p.reduce((a, b) => a + b, 0) / p.length : 0; }; if (row !== out[0]) row.sort((a, b) => mid(a) - mid(b)); row.forEach((x, i) => at.set(x.n, (i + 0.5) / row.length)); }
  return { rows: out, at };
}
const H = 58, GAP = 30;
/** The chart. got: names already taken. open: names that can be taken now. pick(name): attributes that make a box a button. */
export function treeChart(f, { got = [], open = [], pick = null } = {}) {
  const { rows: rs, at } = rows(f.tree), y = new Map(rs.flatMap((r, i) => r.map(x => [x.n, i * (H + GAP)]))), high = rs.length * (H + GAP) - GAP, has = new Set(got), can = new Set(open);
  const lines = f.tree.flatMap(x => x.from.map(n => { const same = y.get(n) === y.get(x.n), up = y.get(n) > y.get(x.n); return `<line x1="${at.get(n) * 100}" y1="${y.get(n) + (same ? H / 2 : up ? 0 : H)}" x2="${at.get(x.n) * 100}" y2="${y.get(x.n) + (same ? H / 2 : up ? H : 0)}" class="${has.has(n) && has.has(x.n) ? 'on' : ''}" vector-effect="non-scaling-stroke"/>`; }));
  return `<div class="tree" style="height:${high}px"><svg viewBox="0 0 100 ${high}" preserveAspectRatio="none" aria-hidden="true">${lines.join('')}</svg>${rs.map((r, i) => r.map(x => {
    const s = has.has(x.n) ? 'got' : can.has(x.n) ? 'can' : '', tag = pick && s === 'can' ? 'button' : 'div', from = x.start ? 'a start' : `after ${x.from.join(' or ')}`;
    return `<${tag} class="node ${s}" ${tag === 'button' ? pick(x.n) : ''} style="top:${i * (H + GAP)}px;left:${(at.get(x.n) - 0.5 / r.length) * 100}%;width:${100 / r.length}%" title="${esc(from)}"><span>${s === 'got' ? '✓ ' : ''}${esc(x.n)}<i class="sr">${s === 'got' ? ', taken' : ''}, ${esc(from)}</i></span></${tag}>`;
  }).join('')).join('')}</div>`;
}

/** "Page 12 of the book", for something from a pack that says which PDF its pages belong to; else the DM's own copy of the book it's from. */
export function pageButton(R, x) { const b = x?.p && R?.pdf?.get(x.pack); return b ? pdfButton(b.name, x.p, `Open page ${x.p} of ${b.name}`) : x?.book ? pageLink(x.book, x.p || x.page) : ''; }
