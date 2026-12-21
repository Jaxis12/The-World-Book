// The settings page. The themes have a tab in it (themes.js).
import * as T from '../../../js/minis/themes.js';
import { signedIn } from '../characters/players.js';
import { hints, setHints } from '../characters/builder.js';
import { BAR, PIXEL_MM, POLE, LAYERS, HALF_MM, drawFlat, OUTLINE_PRESETS } from '../../../js/minis/mini.js';
import { view, setTitle, $ } from '../../../js/shared/page.js';
import { pal, flatScale, filament } from '../../../js/minis/draw.js';
import { SIZES, BASE_IN } from '../monsters/sizes.js';

let DB, thumb;
export const settingsTabs = on => `<h1>Settings</h1><nav class="subtabs" aria-label="Settings">${[['', 'General'], ['themes', 'Themes']].map(([k, n]) => `<a href="#/settings${k && `/${k}`}"${k === on ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
export function settingsView(site) {
  ({ DB, thumb } = site);
  setTitle('Settings');
  const sample = DB.art.orc ? 'orc' : Object.keys(DB.art)[0];
  view.innerHTML = `<section class="page">
    ${settingsTabs('')}
    <div class="card">
      <h2>Outline colour</h2>
      <p class="hint">The outline filament also fills every black pixel and the pole. This is for planning what a mini will look like: you can still pick any filament in the slicer. It's saved with your themes (and in your themes file).</p>
      <div class="presets" id="presets">${OUTLINE_PRESETS.map(([n, h]) => `<button type="button" class="chip" data-h="${h}"><span class="sw" style="background:${h}"></span> ${n}</button>`).join('')}</div>
      <label class="colrow">Custom <input type="color" id="oc" value="${T.outline()}"><input class="hex" id="ohex" value="${T.outline()}" maxlength="7" aria-label="Outline hex"></label>
      <div class="ed-prev"><canvas id="sFlat"></canvas></div>
    </div>
    <div class="card">
      <h2>Character builder</h2>
      <label class="tick"><input type="checkbox" id="hintsOn" ${hints() ? 'checked' : ''}> Show hints: “good start” tags, tips and explanations</label>
      ${signedIn() ? '<p class="hint">These settings and your themes follow your code to any device where you sign in.</p>' : ''}
    </div>
    <div class="card">
      <h2>Mini specification</h2>
      <table class="spec">
        <tr><td>Scale</td><td>32 px = 1 inch (${PIXEL_MM.toFixed(4)} mm per pixel)</td></tr>
        <tr><td>Widest art</td><td>${SIZES.map(s => `${s} ${BASE_IN[s] * 32} px`).join(' · ')}</td></tr>
        <tr><td>Bases</td><td>Tiny, Small, Medium 1" · Large 2" · Huge 3" · Gargantuan 4"</td></tr>
        <tr><td>Layers per half</td><td>${LAYERS.map(L => `${L.name} ${L.z0}–${L.z1} mm`).join(' · ')}</td></tr>
        <tr><td>Glued thickness</td><td>${2 * HALF_MM} mm</td></tr>
        <tr><td>Pole</td><td>${POLE.w} mm wide × ${POLE.d} mm deep × ${POLE.h} mm tall, outline colour, hanging from the dead centre</td></tr>
        <tr><td>Stand bar</td><td>${BAR} mm tall, as wide as the model, outline colour, under the lowest pixels</td></tr>
      </table>
    </div>
  </section>`;
  const a = DB.art[sample];
  const set = h => {
    T.setOutline(h.toLowerCase()); $('#oc').value = h; $('#ohex').value = h;
    drawFlat($('#sFlat'), a.front, pal(), { scale: flatScale(a, 220) });
  };
  $('#hintsOn').onchange = e => setHints(e.target.checked);
  $('#presets').onclick = e => { const b = e.target.closest('[data-h]'); if (b) set(b.dataset.h); };
  $('#oc').oninput = e => set(e.target.value);
  $('#ohex').oninput = e => { if (/^#[0-9a-f]{6}$/i.test(e.target.value)) set(e.target.value); };
  set(T.outline());
}
