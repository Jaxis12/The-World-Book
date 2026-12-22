// The minis a campaign needs: for each creature, how many stand on the table at once in its biggest fight (that's how many standees to
// print, since the same standees come back for the next fight), and how often it fights. For a ready-made campaign or one of your own.
// Set against the minis the DM says they have (kept with their settings, so every device knows): what's still to print, and the filament.
import { esc } from '../shared/text.js';
import { gramsOf } from '../minis/mini.js';

const KEY = 'worldbook.printed.v1';      // {slug: how many printed}; prefs.js keeps it with the DM's settings online
/** The minis printed so far, by creature. The 2014 and 2024 versions of a creature are one mini, kept under the newer one. */
export const printed = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
export function setPrinted(slug, n) { const o = printed(); n = Math.max(0, Math.min(999, Math.round(Number(n) || 0))); if (n) o[slug] = n; else delete o[slug]; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* not remembered */ } }
/** The one mini a creature uses: its newer version's, if it has one. */
export const miniOf = (DB, s) => DB.doubles?.[s] || DB.bySlug?.[s]?.twin || s;

/** bubbles: [{name, fights: [{name, foes: [{ref, n, name}]}]}]. Gives [{slug, key, c, most, total, fights, where}] with the biggest need first. */
export function printList(bubbles, DB) {
  const by = new Map();
  for (const b of bubbles) for (const f of b.fights || []) {
    const here = new Map(), used = new Map(); for (const x of f.foes || []) if (x.ref) { const k = miniOf(DB, x.ref); here.set(k, (here.get(k) || 0) + Math.max(1, Number(x.n) || 1)); used.set(k, x.ref); }
    for (const [k, n] of here) { const slug = by.get(k)?.slug || used.get(k), o = by.get(k) || { slug, key: k, c: DB.bySlug[slug], most: 0, total: 0, fights: 0, where: '' }; if (n > o.most) { o.most = n; o.where = f.name || b.name; } o.total += n; o.fights++; by.set(k, o); }      // shown and linked as the version the campaign uses
  }
  return [...by.values()].sort((a, b) => b.most - a.most || b.fights - a.fights || String(a.c?.name || a.slug).localeCompare(String(b.c?.name || b.slug)));
}

/** What's still to print against what's printed: {need, have, missing, kinds (creatures with one missing), grams, unknown (missing ones without a mini to weigh)}. */
export function stillToPrint(list, DB, have = printed()) {
  const art = o => DB.art?.[o.key] || DB.art?.[o.slug]; let need = 0, got = 0, missing = 0, kinds = 0, grams = 0, unknown = 0;
  for (const o of list) { const h = Math.min(o.most, have[o.key] || 0), m = o.most - h; need += o.most; got += h; missing += m; if (m) { kinds++; const a = art(o); if (a?.front) grams += m * gramsOf(a); else unknown += m; } }
  return { need, have: got, missing, kinds, grams, unknown };
}
const sum = s => `<b>${s.need} standees</b> cover every fight. You have <b>${s.have}</b> of them, so <b>${s.missing}</b> ${s.missing === 1 ? 'is' : 'are'} still to print${s.missing ? ` (${s.kinds} creature${s.kinds === 1 ? '' : 's'}): about <b>${Math.round(s.grams)} g</b> of filament${s.unknown ? `, plus ${s.unknown} that have no mini yet to weigh` : ''}` : ''}.`;
const line = (o, n) => `${n} × ${o.c?.name || o.slug}${o.c ? ` (${o.c.size})` : ''}`;

/** The list in a dialog, with a box per creature for how many are printed. wirePrintList() makes the boxes count. */
export function printListHtml(name, list, DB) {
  const art = o => DB.art?.[o.key] || DB.art?.[o.slug], have = printed();
  return `<p><b>${esc(name)}</b>: ${list.length} kinds of creature fight in it.</p><p class="print-sum">${sum(stillToPrint(list, DB, have))}</p>
    <p class="hint">“Needed” is the most that fight at once, in their biggest fight; the same standees come back for later fights. Type how many you have printed: every campaign counts them, on every device you sign in on.</p>
    <div class="table-wrap"><table class="print-list"><thead><tr><th>Needed</th><th>Printed</th><th>To print</th><th>Creature</th><th>Size</th><th>One mini</th><th>Fights</th><th>Biggest fight</th></tr></thead><tbody>
    ${list.map(o => { const h = have[o.key] || 0, a = art(o); return `<tr data-row="${esc(o.key)}"><td class="num"><b>${o.most}</b></td><td><input type="number" class="have" min="0" max="999" inputmode="numeric" data-have="${esc(o.key)}" value="${h || ''}" placeholder="0" aria-label="${esc(o.c?.name || o.slug)}: how many printed"></td><td class="num left">${Math.max(0, o.most - h) || '✓'}</td><td>${o.c ? `<a href="#/m/${o.slug}">${esc(o.c.name)}</a>` : esc(o.slug)}</td><td>${esc(o.c?.size || '')}</td><td class="nowrap">${a?.front ? `${gramsOf(a).toFixed(1)} g` : '<span class="hint">no mini yet</span>'}</td><td class="num">${o.fights}</td><td>${esc(o.where)}</td></tr>`; }).join('')}
    </tbody></table></div><details><summary>Still to print, as a list to copy</summary><textarea rows="8" readonly class="left-list">${esc(list.filter(o => o.most > (have[o.key] || 0)).map(o => line(o, o.most - (have[o.key] || 0))).join('\n'))}</textarea></details><details><summary>Everything, as a list to copy</summary><textarea rows="8" readonly>${esc(list.map(o => line(o, o.most)).join('\n'))}</textarea></details>`;
}
export function wirePrintList(root, list, DB) {
  const draw = () => { const have = printed(); root.querySelector('.print-sum').innerHTML = sum(stillToPrint(list, DB, have)); for (const o of list) { const td = root.querySelector(`[data-row="${CSS.escape(o.key)}"] .left`); if (td) td.textContent = Math.max(0, o.most - (have[o.key] || 0)) || '✓'; }
    root.querySelector('.left-list').value = list.filter(o => o.most > (have[o.key] || 0)).map(o => line(o, o.most - (have[o.key] || 0))).join('\n'); };
  root.addEventListener('input', e => { const k = e.target.dataset?.have; if (k === undefined) return; setPrinted(k, e.target.value); draw(); });
}

/** For the story board: a folded line with the campaign's enemies and the minis still missing. */
export function boardMinis(bubbles, DB) {
  const list = printList(bubbles, DB); if (!list.length) return '';
  const s = stillToPrint(list, DB), all = list.reduce((n, o) => n + o.total, 0);
  return `<details class="board-minis"><summary>${all} enemies · ${s.missing ? `${s.missing} minis to print` : 'every mini printed'}</summary><p>${list.length} kinds of creature, ${all} enemies over the whole campaign, counting each fight. ${sum(s)}</p><p><button type="button" class="btn small" data-minis>Minis to print</button></p></details>`;
}
/** Opens the list for one campaign. ask: ui.js ask(). */
export const showPrintList = (ask, name, bubbles, DB) => { const list = printList(bubbles, DB); return ask(`Minis for ${name}`, printListHtml(name, list, DB), { yes: '', wide: true, ready: f => wirePrintList(f, list, DB) }); };
