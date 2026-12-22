// The minis a campaign needs: for each creature, how many stand on the table at once in its biggest fight (that's how many standees to
// print, since the same standees come back for the next fight), and how often it fights. For a ready-made campaign or one of your own.
import { esc } from '../shared/text.js';

/** bubbles: [{name, fights: [{name, foes: [{ref, n, name}]}]}]. Gives [{slug, c, most, total, fights, where}] with the biggest need first. */
export function printList(bubbles, DB) {
  const by = new Map(), same = s => DB.doubles?.[s] || DB.bySlug[s]?.twin || s;      // the 2014 and 2024 versions of a creature share one mini
  for (const b of bubbles) for (const f of b.fights || []) {
    const here = new Map(), used = new Map(); for (const x of f.foes || []) if (x.ref) { const k = same(x.ref); here.set(k, (here.get(k) || 0) + Math.max(1, Number(x.n) || 1)); used.set(k, x.ref); }
    for (const [k, n] of here) { const slug = by.get(k)?.slug || used.get(k), o = by.get(k) || { slug, c: DB.bySlug[slug], most: 0, total: 0, fights: 0, where: '' }; if (n > o.most) { o.most = n; o.where = f.name || b.name; } o.total += n; o.fights++; by.set(k, o); }      // shown and linked as the version the campaign uses
  }
  return [...by.values()].sort((a, b) => b.most - a.most || b.fights - a.fights || String(a.c?.name || a.slug).localeCompare(String(b.c?.name || b.slug)));
}

/** The list as a page in a dialog, and as plain text to copy. */
export function printListHtml(name, list, DB) {
  const art = s => DB.art?.[s] || (DB.art?.[DB.doubles?.[s]]), have = list.filter(o => art(o.slug)).length, n = list.reduce((s, o) => s + o.most, 0);
  const text = list.map(o => `${o.most} × ${o.c?.name || o.slug}${o.c ? ` (${o.c.size})` : ''}`).join('\n');
  return `<p>${esc(name)}: <b>${n} standees</b> of <b>${list.length} creatures</b> cover every fight in it, ${have === list.length ? 'and all of them have a mini.' : `${have} of the ${list.length} have a mini so far.`}</p>
    <p class="hint">“Print” is the most that fight at once, in its biggest fight; the same standees come back for later fights.</p>
    <div class="table-wrap"><table class="print-list"><thead><tr><th>Print</th><th>Creature</th><th>Size</th><th>Mini</th><th>Fights</th><th>Biggest fight</th></tr></thead><tbody>
    ${list.map(o => `<tr><td class="num"><b>${o.most}</b></td><td>${o.c ? `<a href="#/m/${o.slug}">${esc(o.c.name)}</a>` : esc(o.slug)}</td><td>${esc(o.c?.size || '')}</td><td>${art(o.slug) ? '✓' : '<span class="hint nowrap">not yet</span>'}</td><td class="num">${o.fights}</td><td>${esc(o.where)}</td></tr>`).join('')}
    </tbody></table></div><details><summary>As a list to copy</summary><textarea rows="8" readonly>${esc(text)}</textarea></details>`;
}
