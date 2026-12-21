// The print page of a creature: how many, in which colours, and the file for the printer.
import { esc } from '../../../js/shared/text.js';
import * as T from '../../../js/minis/themes.js';
import { POLE, LAYERS, palette, drawFlat, drawIso, backGrid, sizeMM } from '../../../js/minis/mini.js';
import { view, setTitle, $ } from '../../../js/shared/page.js';
import { pal, isoScale, filament } from '../../../js/minis/draw.js';
import { sameNote } from './thumb.js';
import { creatureView } from './page.js';
import { BASE_IN } from './sizes.js';

let DB, thumb;
export function printView(c, site) {
  ({ DB, thumb } = site);
  const a = DB.art[c.slug];
  setTitle(`Print ${c.name}`);
  if (!a) { creatureView(c, site); return; }
  let theme = T.defaultTheme(), copies = 1;
  const s = sizeMM(a);
  view.innerHTML = `<section class="page print-page">
    <nav class="crumbs"><a href="#/${c.npc ? 'npcs' : 'monsters'}">${c.npc ? 'NPCs' : 'Monsters'}</a> › <a href="#/m/${c.slug}">${esc(c.name)}</a> › Print</nav>
    <h1>Print ${esc(c.name)}</h1>
    <div class="print-grid">
      <div class="card">
        <h2>1. Pick a theme</h2>
        <div class="chips" id="chips"></div>
        <p class="hint">Outline colour: <span class="sw" style="background:${T.outline()}"></span> ${esc(T.outline())} · <a href="#/settings">change</a> · <a href="#/settings/themes">edit themes</a></p>
        <h2>2. How many?</h2>
        <label class="copies">Copies on one plate <input type="number" id="copies" min="1" max="24" value="1"></label>
        <p class="hint" id="fit"></p>
        <h2>3. Download</h2>
        <button class="btn primary" id="dl3mf" type="button">Download 3MF (Bambu Studio / Orca)</button>
        <button class="btn" id="dlstl" type="button">STLs for other slicers (.zip)</button>
        <p class="status" id="status" role="status"></p>
      </div>
      <div class="card preview">
        <div class="iso-wrap"><canvas id="iso"></canvas></div>
        <div class="flats"><figure><canvas id="front"></canvas><figcaption>Front</figcaption></figure>
          <figure><canvas id="back"></canvas><figcaption>Back${a.back ? '' : ' (mirror)'}</figcaption></figure></div>
      </div>
      <div class="card">
        <h2>AMS slots</h2>
        <table class="slots" id="slots"></table>
        <p class="dims">${s.w.toFixed(1)} × ${s.h.toFixed(1)} mm, ${s.d} mm thick when glued · ${BASE_IN[c.size]}" base</p>
        ${sameNote(a)}
        <h2>Printing</h2>
        <ol class="steps">
          <li>Open the 3MF. The front and back halves are on the plate with every colour already set to slots 1–4.</li>
          <li>Load the filaments into those slots (or change them in the slicer; the colours here are for planning).</li>
          <li>Print face up. The colour changes happen at 2, 3 and 4 mm: three swaps for any number of copies.</li>
          <li>Glue the two flat backs together, lining up the pole. The pole (${POLE.w} × ${POLE.d} × ${POLE.h} mm) goes into your base.</li>
        </ol>
      </div>
    </div>
  </section>`;
  const back = backGrid(a);
  const update = () => {
    const p = pal(theme);
    drawIso($('#iso'), a, p, { pxPerMM: isoScale(a, 340) });
    const sc = Math.max(2, Math.floor(160 / Math.max(a.w, a.h)));
    drawFlat($('#front'), a.front, p, { scale: sc });
    drawFlat($('#back'), back, p, { scale: sc });
    $('#chips').innerHTML = T.themes().map(t => `<button type="button" class="chip${t.name === theme.name ? ' on' : ''}" data-t="${esc(t.name)}">
      ${palette(t, T.outline()) && ['D', 'M', 'L'].map(k => `<span class="sw" style="background:${palette(t, T.outline())[k]}"></span>`).join('')} ${esc(t.name)}</button>`).join('');
    const grams = filament(a, back, copies);
    $('#slots').innerHTML = `<tr><th>Slot</th><th>Colour</th><th>Layer</th><th>Approx.</th></tr>` + LAYERS.map((L, k) =>
      `<tr><td>${k + 1}</td><td><span class="sw" style="background:${p[L.key]}"></span> ${L.name} <code>${p[L.key]}</code></td><td>${L.z0}–${L.z1} mm</td><td>${grams[k].toFixed(1)} g</td></tr>`).join('');
  };
  $('#chips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    theme = T.findTheme(b.dataset.t); update();
  });
  $('#copies').addEventListener('input', e => {
    copies = Math.max(1, Math.min(24, +e.target.value || 1)); update(); checkFit();
  });
  const checkFit = async () => {
    const { buildPlate } = await import('../../../js/minis/threemf.js');
    const pl = buildPlate(a, c.name, copies);
    $('#fit').textContent = pl.fits ? `Fits on the 256 mm plate (${pl.totalW.toFixed(0)} × ${pl.totalH.toFixed(0)} mm).`
      : `Too big for one plate (${pl.totalW.toFixed(0)} × ${pl.totalH.toFixed(0)} mm). Use fewer copies.`;
  };
  $('#dl3mf').addEventListener('click', () => exportFile('3mf'));
  $('#dlstl').addEventListener('click', () => exportFile('stl'));
  async function exportFile(kind) {
    const st = $('#status');
    st.textContent = 'Building…';
    try {
      const X = await import('../../../js/minis/threemf.js');
      const base = `${c.slug}-${theme.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}${copies > 1 ? '-x' + copies : ''}`;
      if (kind === '3mf') {
        const { bytes } = await X.make3MF(a, c.name, copies);
        T.download(new Blob([bytes], { type: 'model/3mf' }), base + '.3mf');
      } else {
        T.download(new Blob([await X.makeSTLZip(a, c.slug, c.name)], { type: 'application/zip' }), c.slug + '-stl.zip');
      }
      st.textContent = 'Downloaded.';
    } catch (e) { st.textContent = 'Something went wrong: ' + e.message; console.error(e); }
  }
  update(); checkFit();
}
