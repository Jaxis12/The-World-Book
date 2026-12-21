// The themes of the minis: their colours, saved and loaded (#/settings/themes).
import { esc } from '../../../js/shared/text.js';
import * as T from '../../../js/minis/themes.js';
import { palette, drawFlat } from '../../../js/minis/mini.js';
import { view, setTitle, copy, $ } from '../../../js/shared/page.js';
import { flatScale } from '../../../js/minis/draw.js';
import { settingsTabs } from './settings.js';

let DB, thumb;
export function themesView(site) {
  ({ DB, thumb } = site);
  setTitle('Themes');
  const samples = DB.list.filter(c => DB.art[c.slug]);
  let sample = DB.art.orc ? 'orc' : samples[0].slug;
  let editing = null;   // { theme, oldName }
  view.innerHTML = `<section class="page">
    ${settingsTabs('themes')}
    <p class="lede small">A theme is three colours: dark, mid and light. Whichever order you pick them in, the darkest goes on the dark pixels and the lightest on the light ones. The outline colour is shared by every theme and is on the <a href="#/settings">General</a> tab.</p>
    <div class="toolbar">
      <button class="btn primary" id="newTheme" type="button">New theme</button>
      <button class="btn" id="saveFile" type="button">Save themes to file</button>
      <label class="btn">Load themes file <input type="file" id="loadFile" accept=".json,application/json" hidden></label>
      <label class="sample">Preview on <select id="sample">${samples.map(c => `<option value="${c.slug}"${c.slug === sample ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    </div>
    <p class="status" id="status" role="status"></p>
    <div id="editor"></div>
    <div class="theme-grid" id="grid"></div>
    <p class="hint">Themes are kept in this browser. Save them to a file to back them up or move them to another device, and load that file whenever you need it. <button class="linklike" id="reset" type="button">Reset to the built-in themes</button></p>
  </section>`;
  const grid = $('#grid'), status = $('#status');
  const say = m => { status.textContent = m; };
  const drawGrid = () => {
    grid.innerHTML = T.themes().map((t, i) => {
      const isDef = t.name === T.defaultTheme().name;
      return `<div class="card theme-card"><canvas data-i="${i}"></canvas><div class="tname">${esc(t.name)}${isDef ? ' <small class="tag">default</small>' : ''}</div>
      <div class="sws">${['D', 'M', 'L'].map(k => `<span class="sw big" style="background:${palette(t, T.outline())[k]}"></span>`).join('')}</div>
      <div class="tactions"><button class="linklike" data-act="edit" data-i="${i}">Edit</button><button class="linklike" data-act="dup" data-i="${i}">Duplicate</button>
      ${isDef ? '' : `<button class="linklike" data-act="def" data-i="${i}">Make default</button>`}<button class="linklike danger" data-act="del" data-i="${i}">Delete</button></div></div>`;
    }).join('');
    grid.querySelectorAll('canvas').forEach(cv => {
      const a = DB.art[sample];
      drawFlat(cv, a.front, palette(T.themes()[+cv.dataset.i], T.outline()), { scale: Math.max(2, Math.floor(96 / Math.max(a.w, a.h))) });
    });
  };
  const drawEditor = () => {
    const ed = $('#editor');
    if (!editing) { ed.innerHTML = ''; return; }
    const t = editing.theme;
    ed.innerHTML = `<div class="card editor"><h2>${editing.oldName ? 'Edit theme' : 'New theme'}</h2>
      <div class="ed-grid"><div>
        <label>Name <input id="tName" value="${esc(t.name)}" maxlength="40"></label>
        ${t.colors.map((col, i) => `<label class="colrow">Colour ${i + 1} <input type="color" data-c="${i}" value="${col}"><input class="hex" data-h="${i}" value="${col}" maxlength="7" aria-label="Colour ${i + 1} hex"></label>`).join('')}
        <p class="hint">Tip: pick colours that are clearly apart in lightness so the layers read from across the table.</p>
        <button class="btn primary" id="tSave" type="button">Save theme</button> <button class="btn" id="tCancel" type="button">Cancel</button>
      </div><div class="ed-prev"><canvas id="edFlat"></canvas></div></div></div>`;
    const redraw = () => { const a = DB.art[sample]; drawFlat($('#edFlat'), a.front, palette(t, T.outline()), { scale: flatScale(a, 220) }); };
    ed.addEventListener('input', e => {
      const i = e.target.dataset.c ?? e.target.dataset.h;
      if (i === undefined) return;
      const v = e.target.value;
      if (!/^#[0-9a-f]{6}$/i.test(v)) return;
      t.colors[+i] = v.toLowerCase();
      ed.querySelector(`[data-c="${i}"]`).value = v; ed.querySelector(`[data-h="${i}"]`).value = v;
      redraw();
    });
    $('#tSave').onclick = () => {
      const name = $('#tName').value.trim();
      if (!name) return say('Give the theme a name.');
      if (name !== editing.oldName && T.findTheme(name)) return say(`There's already a theme called “${name}”.`);
      T.upsertTheme({ name, colors: [...t.colors] }, editing.oldName);
      editing = null; drawEditor(); drawGrid(); say(`Saved “${name}”. Save themes to file to keep a copy.`);
    };
    $('#tCancel').onclick = () => { editing = null; drawEditor(); };
    redraw();
    ed.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  grid.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const t = T.themes()[+b.dataset.i];
    if (b.dataset.act === 'edit') { editing = { theme: { name: t.name, colors: [...t.colors] }, oldName: t.name }; drawEditor(); }
    if (b.dataset.act === 'dup') { T.upsertTheme({ name: T.uniqueName(t.name + ' copy'), colors: [...t.colors] }); drawGrid(); }
    if (b.dataset.act === 'def') { T.setDefault(t.name); drawGrid(); say(`“${t.name}” is now the default.`); }
    if (b.dataset.act === 'del') {
      if (!confirm(`Delete the theme “${t.name}”?`)) return;
      if (!T.deleteTheme(t.name)) say('Keep at least one theme.'); drawGrid();
    }
  });
  $('#newTheme').onclick = () => { editing = { theme: { name: T.uniqueName('New theme'), colors: ['#3b2a1e', '#8a6a48', '#e0c9a0'] }, oldName: null }; drawEditor(); };
  $('#saveFile').onclick = () => { T.downloadThemes(); say('Saved world-book-themes.json to your downloads.'); };
  $('#loadFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const replace = confirm('Replace your current themes with the ones in this file?\n\nOK = replace, Cancel = add them to your current themes.');
    try { const n = await T.importThemes(f, replace ? 'replace' : 'merge'); drawGrid(); say(`Loaded ${n} theme${n === 1 ? '' : 's'} from ${f.name}.`); }
    catch (err) { say('Could not load that file: ' + err.message); }
    e.target.value = '';
  };
  $('#reset').onclick = async () => {
    if (!confirm('Replace your themes (and outline colour) with the built-in set?')) return;
    await T.resetThemes(); drawGrid(); say('Back to the built-in themes.');
  };
  $('#sample').onchange = e => { sample = e.target.value; drawGrid(); if (editing) drawEditor(); };
  drawGrid();
}
