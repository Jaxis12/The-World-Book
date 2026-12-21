// Theme sets: the working copy lives in this browser; Save/Load moves it to and from a file you keep.
// File format: { format: "world-book-themes", version: 1, outline: "#hex", default: "name",
//                themes: [{ name, colors: ["#hex", "#hex", "#hex"] }] }
const KEY = 'worldbook.themes.v1';
let state = null;

export async function loadThemes() {
  if (state) return state;
  const saved = localStorage.getItem(KEY);
  if (saved) {
    try { state = normalise(JSON.parse(saved)); return state; } catch { /* fall through to defaults */ }
  }
  state = normalise(await (await fetch(new URL('./themes.json', import.meta.url))).json());
  return state;
}

/** The saved themes changed (they follow the person's code): read them again. */
export async function reread() { state = null; return loadThemes(); }

export async function resetThemes() {
  localStorage.removeItem(KEY);
  state = null;
  return loadThemes();
}

export function normalise(o) {
  if (!o || !Array.isArray(o.themes)) throw new Error('Not a World Book themes file');
  const hex = v => /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null;
  const themes = o.themes
    .filter(t => t && t.name && Array.isArray(t.colors) && t.colors.length === 3 && t.colors.every(hex))
    .map(t => ({ name: String(t.name).slice(0, 40), colors: t.colors.map(c => c.toLowerCase()) }));
  if (!themes.length) throw new Error('The file has no valid themes (each needs a name and 3 #rrggbb colours)');
  const outline = hex(o.outline) || '#141416';
  const def = themes.some(t => t.name === o.default) ? o.default : themes[0].name;
  return { format: 'world-book-themes', version: 1, outline, default: def, themes };
}

export function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
export function themes() { return state.themes; }
export function outline() { return state.outline; }
export function setOutline(hex) { state.outline = hex; save(); }
export function defaultTheme() { return state.themes.find(t => t.name === state.default) || state.themes[0]; }
export function setDefault(name) { state.default = name; save(); }
export function findTheme(name) { return state.themes.find(t => t.name === name); }

export function upsertTheme(theme, oldName) {
  const i = state.themes.findIndex(t => t.name === (oldName ?? theme.name));
  if (i >= 0) state.themes[i] = theme; else state.themes.push(theme);
  if (oldName && state.default === oldName) state.default = theme.name;
  save();
}
export function deleteTheme(name) {
  if (state.themes.length <= 1) return false;
  state.themes = state.themes.filter(t => t.name !== name);
  if (state.default === name) state.default = state.themes[0].name;
  save();
  return true;
}
export function uniqueName(base) {
  let n = base, i = 2;
  while (findTheme(n)) n = `${base} ${i++}`;
  return n;
}

export function downloadThemes() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  download(blob, 'world-book-themes.json');
}

// mode 'replace' swaps the whole set; 'merge' adds the file's themes (renaming clashes)
export async function importThemes(file, mode) {
  const incoming = normalise(JSON.parse(await file.text()));
  if (mode === 'replace') state = incoming;
  else {
    for (const t of incoming.themes) {
      const same = findTheme(t.name);
      if (same && same.colors.join() === t.colors.join()) continue;
      state.themes.push({ name: same ? uniqueName(t.name) : t.name, colors: t.colors });
    }
  }
  save();
  return incoming.themes.length;
}

export function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
