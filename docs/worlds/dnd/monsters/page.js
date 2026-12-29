// One creature: its stat block, its mini, and the prompt for drawing one. Its address, #/m/<slug>, is on the NFC tag of printed minis and never changes.
import { statBlock } from './statblock.js';
import { esc } from '../../../js/shared/text.js';
import * as T from '../../../js/minis/themes.js';
import { ribbon } from '../../../js/shared/marks.js';
import { drawFlat, sizeMM } from '../../../js/minis/mini.js';
import { view, setTitle, copy, $ } from '../../../js/shared/page.js';
import { pal, flatScale } from '../../../js/minis/draw.js';
import { sameNote } from './thumb.js';
import { BASE_IN, GEN_WIDTH, GEN_HEIGHT, linkTo } from './sizes.js';
import { dmPack } from '../../../js/story/dm.js';
import { cloud } from '../../../js/shared/cloud.js';
import { printed, setPrinted, miniOf } from '../../../js/story/printlist.js';

let DB, thumb;
export function creatureView(c, site) {
  ({ DB, thumb } = site);
  setTitle(c.name);
  const book = c.npc ? 'npcs' : 'monsters';
  const sib = DB.list.filter(x => x.npc === c.npc).sort((x, y) => x.name.localeCompare(y.name));
  const i = sib.indexOf(c), prev = sib[i - 1], next = i < 0 ? null : sib[i + 1];
  const a = DB.art[c.slug];
  view.innerHTML = `<section class="page creature-page">
    <nav class="crumbs"><a href="#/${book}">${c.npc ? 'NPCs' : 'Monsters'}</a> › ${esc(c.name)} ${ribbon('creature', c.slug, c.name)}</nav>
    ${DB.bySlug[DB.doubles[c.slug]] ? `<p class="note">This is the 2014 version. The book now uses <a href="#/m/${DB.doubles[c.slug]}">${esc(DB.bySlug[DB.doubles[c.slug]].name)}</a>.</p>` : ''}
    ${DB.bySlug[c.twin] ? `<p class="note">This is the version of 2014. There’s a <a href="#/m/${c.twin}">newer one from 2024</a>.</p>` : DB.bySlug[c.old] ? `<p class="note">Your book has the <a href="#/m/${c.old}">version of 2014</a> of this one.</p>` : ''}
    <div id="inStory" hidden></div>
    <div class="creature">
      <div class="col-sb">${statBlock(c)}</div>
      <aside class="col-mini">${a ? miniCard(c, a) : noArtCard(c)}</aside>
    </div>
    <nav class="pager">${prev ? `<a href="#/m/${prev.slug}">‹ ${esc(prev.name)}</a>` : '<span></span>'}${next ? `<a href="#/m/${next.slug}">${esc(next.name)} ›</a>` : '<span></span>'}</nav>
  </section>`;
  if (a) drawFlat($('#front'), a.front, pal(), { scale: flatScale(a, 260) });
  $('#copyLink')?.addEventListener('click', () => copy(linkTo(c.slug), $('#copyLink')));
  inStory(c);
  $('[data-printed]')?.addEventListener('input', e => setPrinted(e.target.dataset.printed, e.target.value));      // the campaigns' "Minis to print" count these
  $('#copyPrompt')?.addEventListener('click', () => copy($('#prompt').textContent, $('#copyPrompt')));
  $('#copyRedraw')?.addEventListener('click', () => copy($('#redrawPrompt').textContent, $('#copyRedraw')));
}

/** For the DM: the campaign characters who are this creature, with a link to their page (lore, items, fights). */
async function inStory(c) {
  if (!cloud.on?.() || cloud.who?.()?.me?.role !== 'dm') return; const here = location.hash, slugs = new Set([c.slug, c.twin, c.old, DB.doubles?.[c.slug]].filter(Boolean));
  let P = null; try { P = await dmPack('dm-people'); } catch { return; } if (location.hash !== here) return;
  const who = (P?.campaigns || []).flatMap(k => k.people.filter(p => slugs.has(p.ref)).map(p => ({ ...p, k }))); const box = $('#inStory'); if (!who.length || !box) return;
  box.hidden = false; box.innerHTML = `<p class="note in-story"><b>In your campaigns:</b> ${who.slice(0, 12).map(p => `<a href="#/npcs/in/${p.k.slug}/${p.id}">${esc(p.n)}</a> <small>(${esc(p.k.name)})</small>`).join(', ')}${who.length > 12 ? ` and ${who.length - 12} more` : ''}</p>`;
}

function miniCard(c, a) {
  const s = sizeMM(a), size = DB.bySlug[c.slug].size;
  return `<div class="card mini-card">
    <h2>Mini</h2>
    <div class="iso-wrap flat"><canvas id="front" aria-label="Front of the ${esc(c.name)} mini"></canvas></div>
    <p class="dims">${BASE_IN[size]}" base · ${s.w.toFixed(1)} × ${s.h.toFixed(1)} mm · ${s.d} mm thick<br><small>${a.w} × ${a.h} px, theme “${esc(T.defaultTheme().name)}”</small></p>
    <a class="btn primary" href="#/m/${c.slug}/print">Print this mini</a>${cloud.who?.()?.me?.role === 'dm' ? `<label class="printed-n">Printed so far <input type="number" min="0" max="999" inputmode="numeric" data-printed="${miniOf(DB, c.slug)}" value="${printed()[miniOf(DB, c.slug)] || ''}" placeholder="0"></label>` : ''}
    ${sameNote(a)}
    ${a.upscaled ? redrawBlock(c, a) : ''}
    <p class="src">Art: ${a.source?.url ? `<a href="${esc(a.source.url)}" target="_blank" rel="noopener">${esc(a.source.credit || a.source.kind)}</a>` : esc(a.source?.credit || a.source?.kind || 'unknown')}</p>
    ${nfcBlock(c)}
  </div>`;
}
function redrawBlock(c, a) {
  return `<details class="redraw"><summary>Redraw at full detail</summary>
    <p>This mini is a 32 px Dungeon Crawl tile enlarged ${a.upscaled}×, so its pixels are chunky. Give ChatGPT the original tile and this prompt to redraw it at the full ${GEN_WIDTH[c.size]} px.</p>
    <a class="btn small" href="worlds/dnd/monsters/ref/${c.slug}.png" download="${c.slug}-reference.png">Download the original tile</a>
    <pre id="redrawPrompt">${esc(artPrompt(c, { redraw: true }))}</pre>
    <button class="btn small" id="copyRedraw" type="button">Copy prompt</button></details>`;
}
function nfcBlock(c) {
  return `<details class="nfc"><summary>NFC tag link</summary>
    <p>Write this address to the tag in this mini's base; tapping it opens this page.</p>
    <code class="url">${esc(linkTo(c.slug))}</code>
    <button class="btn small" id="copyLink" type="button">Copy link</button></details>`;
}

function noArtCard(c) {
  const later = c.own && c.mini?.find(s => DB.bySlug[s]);
  if (c.own) return `<div class="card mini-card noart"><h2>Mini</h2><p>${later ? `This one will use the body of the <a href="#/m/${later}">${esc(DB.bySlug[later].name)}</a> as soon as that mini is approved.` : 'Nothing like it has been drawn yet, so there’s no mini for it.'}</p></div>`;
  return `<div class="card mini-card noart">
    <h2>Mini</h2>
    <div class="placeholder" aria-hidden="true">?</div>
    <p><strong>No mini art yet.</strong> Make some with ChatGPT using the prompt below, then give the image to Claude with the world-book skill to turn it into a mini.</p>
    <details><summary>Art prompt for ${esc(c.name)}</summary><pre id="prompt">${esc(artPrompt(c))}</pre>
    <button class="btn small" id="copyPrompt" type="button">Copy prompt</button></details>
    ${nfcBlock(c)}
  </div>`;
}

// keep in step with size_rule() / art_rules() / art_prompt() in wb.py
function sizeRule(size) {
  const w = GEN_WIDTH[size] || 32, h = GEN_HEIGHT[size] || 32;
  if (h < w) return `About ${h} pixels tall and at most ${w} pixels wide (a human-sized creature is 32 pixels tall; this ${size.toLowerCase()} one is smaller)`;
  return `At most ${w} pixels wide and ${h} pixels tall`;
}
function artRules(size) {
  return `- ${sizeRule(size)}, every art pixel a crisp square block of the same size. No anti-aliasing, no dithering, no gradients, no blur, no texture noise.
- Exactly 4 flat colours: pure black (#000000) plus 3 others (one light, one mid-tone, one dark, the dark one still clearly lighter than black). Bright, clearly lit colours: the light and mid tones cover most of the body so its face and features read at a glance (a creature that is black in the stories gets dark grey, not black). A 1-pixel black outline goes around the whole silhouette; inside, black is only for small details like eyes, mouths and inner lines, never for large areas.
- Every part (weapons, horns, tail, wings, effects) must touch the body. No floating pieces and nothing that touches only at a single corner pixel. Thin things like staffs and spears 2 pixels wide.
- Background: solid flat pure magenta (#FF00FF), with no magenta tint on the creature. No drop shadow, ground line, black bar, base or platform under the creature (the stand is added later), no text, no frame.`;
}
// Keep in step with art_prompt() in .claude/skills/world-book/scripts/wb.py.
export function artPrompt(c, { redraw = false, desc = DB?.desc?.[c.slug] } = {}) {
  const w = GEN_WIDTH[c.size] || 32;
  const n = c.name.toLowerCase(), an = /^[aeiou]/.test(n) ? 'an' : 'a';
  const looks = desc ? `- What it looks like: ${desc}\n` : '';
  if (redraw) return `The attached image is a small 32x32 pixel-art tile of ${an} ${n} from the open-source roguelike Dungeon Crawl Stone Soup (public domain, CC0), shown enlarged. Redraw this same creature as pixel art for a tabletop miniature standee, ${w} pixels wide: keep its design, pose, proportions and colour scheme (leave out the tile's drop shadow), but use the extra resolution to add real detail (faces, hands, armour, texture) instead of just enlarging the pixels. Keep the Dungeon Crawl tile style: chunky hand-placed pixels, bold black outlines, simple shading lit from the top left.
${looks}${artRules(c.size)}`;
  return `Pixel art sprite of ${an} ${n} (${c.size.toLowerCase()} ${c.type}) from classic fantasy tabletop RPGs, for a tabletop miniature standee.
${looks}- Art style: like the monster tiles of the open-source roguelike Dungeon Crawl Stone Soup. Chunky hand-placed pixels, bold black outlines, a strong readable silhouette and simple shading lit from the top left. Make an original design in that style; don't copy an existing tile.
- Full body, front view (the slight top-down roguelike angle is fine), centred, with empty space around it.
${artRules(c.size)}`;
}
