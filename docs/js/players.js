// The Players section: the list of characters, where they're stored, and the private content packs.
// There's no server: characters live in this browser, and move between devices as files.
import { esc } from './statblock.js';
import { download } from './themes.js';
import { Rules, blank, tidy, ABIL, ABIL_NAME, cap } from './rules.js';
import { decode } from './share.js';
import { builderPage } from './builder.js';
import { sheetPage, miniPage } from './sheet.js';

const KEY = 'worldbook.characters.v1', PACKS = 'worldbook.packs.v1';
let R = null, DATA = null, SPELLS = null;

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
function write(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { alert('This browser couldn’t save that. Its storage may be full or turned off. Use "Save to a file" to keep your character.'); return false; }
}
export const store = {
  all() { const o = read(KEY, {}); return Object.values(o && typeof o === 'object' ? o : {}).map(c => tidy(c, String(c.id))).sort((a, b) => (read(KEY, {})[b.id]?.saved || 0) - (read(KEY, {})[a.id]?.saved || 0)); },
  get(id) { const c = read(KEY, {})[id]; return c ? tidy(c, id) : null; },
  put(ch) { const o = read(KEY, {}); o[ch.id] = { ...ch, saved: Date.now() }; return write(KEY, o); },
  remove(id) { const o = read(KEY, {}); delete o[id]; write(KEY, o); },
  packs() { const p = read(PACKS, []); return Array.isArray(p) ? p : []; },
};
const newId = () => Math.random().toString(36).slice(2, 10);

// ---------------------------------------------------------------- content packs
const str = (v, n = 8000) => (typeof v === 'string' ? v.slice(0, n) : '');
const strs = (v, n = 40) => (Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, n).map(x => x.slice(0, 80)) : []);
const slug = s => 'mine-' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Check a pack from a file or the form and keep only what the builder understands. */
export function tidyPack(p) {
  if (!p || p.format !== 'world-book-pack') throw new Error('That isn’t a World Book content pack.');
  const list = k => (Array.isArray(p[k]) ? p[k] : []).filter(x => x && typeof x.name === 'string' && x.name.trim()).slice(0, 500);
  const features = fs => (Array.isArray(fs) ? fs : []).filter(f => f && typeof f.n === 'string').slice(0, 30).map(f => ({ n: f.n.slice(0, 120), l: Math.min(20, Math.max(1, Number(f.l) || 3)), d: str(f.d) }));
  const skills = strs;
  const out = { format: 'world-book-pack', version: 1, name: str(p.name, 60) || 'My content' };
  out.subclasses = list('subclasses').filter(s => /^[a-z]+$/.test(s.cls || '')).map(s => {
    const fs = features(s.features), d = { slug: slug(`${s.cls} ${s.name}`), name: s.name.slice(0, 80), cls: s.cls, book: str(s.book, 80), blurb: str(s.blurb), features: fs.filter(f => f.l <= 5).map(f => ({ ...f, l: Math.max(3, f.l) })), later: fs.filter(f => f.l > 5).map(f => [f.l, f.n]) };
    const always = {}; for (const lv of [3, 5]) { const v = strs(s.spells?.always?.[lv]); if (v.length) always[lv] = v; }
    if (Object.keys(always).length) d.spells = { always };
    return d;
  });
  out.backgrounds = list('backgrounds').map(b => {
    const d = { slug: slug(b.name), name: b.name.slice(0, 80), book: str(b.book, 80), blurb: str(b.blurb), skills: skills(b.skills).filter(s => DATA.skills[s]).slice(0, 4), gear: { text: str(b.gear?.text, 600), gp: Math.max(0, Number(b.gear?.gp) || 0) } };
    const ab = strs(b.abil).filter(a => ABIL.includes(a)); if (ab.length === 3) d.abil = ab;
    if (DATA.feats.some(f => f.slug === b.feat) || list('feats').some(f => slug(f.name) === b.feat)) d.feat = b.feat;
    if (d.feat === 'magic-initiate' && ['cleric', 'druid', 'wizard'].includes(b.featList)) d.featList = b.featList;
    if (b.tools) d.tools = str(b.tools, 120);
    if (b.feature?.n) d.feature = { n: str(b.feature.n, 120), d: str(b.feature.d) };
    if (d.skills.length < 2) d.choose = [{ n: 2 - d.skills.length, of: Object.keys(DATA.skills) }];
    return d;
  });
  out.species = list('species').map(s => ({ slug: slug(s.name), name: s.name.slice(0, 80), book: str(s.book, 80), good: str(s.good, 200), speed: Math.min(60, Math.max(10, Number(s.speed) || 30)), darkvision: Math.min(300, Math.max(0, Number(s.darkvision) || 0)),
    sizes: strs(s.sizes).filter(x => ['Small', 'Medium'].includes(x)).length ? strs(s.sizes).filter(x => ['Small', 'Medium'].includes(x)) : ['Medium'], traits: features(s.traits).map((t, i) => ({ ...t, l: Number(s.traits[i]?.l) || 1 })) }));
  out.feats = list('feats').filter(f => ['origin', 'general', 'fighting-style'].includes(f.type)).map(f => ({ slug: slug(f.name), name: f.name.slice(0, 80), type: f.type, book: str(f.book, 80), d: str(f.d), plus: strs(f.plus).filter(a => ABIL.includes(a)) }));
  out.spells = (Array.isArray(p.spells) ? p.spells : []).filter(s => s && typeof s.n === 'string' && s.l >= 0 && s.l <= 9).slice(0, 600).filter(s => !SPELLS.some(x => x.n === s.n))
    .map(s => ({ n: s.n.slice(0, 80), l: Math.round(s.l), c: strs(s.c), s: str(s.s, 30), t: str(s.t, 60), r: str(s.r, 60), comp: str(s.comp, 40), d: str(s.d, 60), conc: !!s.conc, rit: !!s.rit, atk: s.atk ? 1 : 0, desc: str(s.desc), up: str(s.up) }));
  return out;
}
const packSize = p => ['subclasses', 'backgrounds', 'species', 'feats', 'spells'].filter(k => p[k]?.length).map(k => `${p[k].length} ${p[k].length === 1 ? { subclasses: 'subclass', backgrounds: 'background', species: 'species', feats: 'feat', spells: 'spell' }[k] : k}`).join(', ') || 'empty';
function savePack(p) {
  const packs = store.packs().filter(x => x.name !== p.name); packs.push(p);
  if (write(PACKS, packs)) makeRules();
}
function makeRules() { R = new Rules(DATA, SPELLS, store.packs()); }

/** A character as a file, with any home-made pieces it uses so it opens on another device. */
export function exportCharacter(ch) {
  const own = { format: 'world-book-pack', version: 1, name: `With ${ch.name || 'character'}` };
  own.subclasses = R.subclasses.filter(x => x.src === 'mine' && x.slug === ch.subclass).map(x => ({ ...x, features: [...x.features, ...(x.later || []).map(([l, n]) => ({ n, l, d: '' }))] }));
  own.backgrounds = R.backgrounds.filter(x => x.src === 'mine' && x.slug === ch.background);
  own.species = R.species.filter(x => x.src === 'mine' && x.slug === ch.species);
  const picked = new Set(Object.values(ch.picks).flat());
  own.feats = R.feats.filter(x => x.src === 'mine' && (picked.has(x.slug) || picked.has(x.name)));
  own.spells = R.spells.filter(x => x.mine && picked.has(x.n));
  const any = ['subclasses', 'backgrounds', 'species', 'feats', 'spells'].some(k => own[k].length);
  const file = { format: 'world-book-character', version: 1, character: ch, ...(any ? { pack: own } : {}) };
  download(new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' }), `${(ch.name || 'character').replace(/[^\w -]+/g, '').trim() || 'character'}.character.json`);
}
async function importFile(file) {
  if (file.size > 5e6) throw new Error('That file is too big to be a character.');
  let o; try { o = JSON.parse(await file.text()); } catch { throw new Error('That file isn’t a World Book file.'); }
  if (o?.format === 'world-book-pack') { const p = tidyPack(o); savePack(p); return { pack: p }; }
  if (o?.format !== 'world-book-character' || !o.character) throw new Error('That file isn’t a World Book character.');
  if (o.pack) savePack(tidyPack(o.pack));
  const ch = tidy(o.character, newId());
  store.put(ch); return { ch };
}

// ---------------------------------------------------------------- pages
export async function playersRoute(parts, site) {
  const { view, setTitle } = site;
  if (!R) {
    view.innerHTML = '<p class="loading">Getting the classes and spells…</p>';
    try {
      [DATA, SPELLS] = await Promise.all(['players', 'spells'].map(n => fetch(`data/${n}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })));
      makeRules();
    } catch (e) { view.innerHTML = `<p class="error">Could not load the character data: ${esc(e.message)}</p>`; return; }
  }
  const [a, id, page] = parts;
  if (a === 'new') { const ch = blank(newId()); store.put(ch); location.replace(`#/players/c/${ch.id}/class`); return; }
  if (a === 'content') return contentPage(site);
  if (a === 'open') return openCode(site, id);
  if (a === 'c') {
    const ch = store.get(id);
    if (!ch) { setTitle('Character not found'); view.innerHTML = '<section class="page"><h1>Character not found</h1><p>Characters are kept in the browser they were made in. If this one was made on another device, copy the code at the bottom of its sheet there and paste it here. <a href="#/players">See your characters</a>.</p></section>'; return; }
    const ctx = { ...site, R, ch, store, exportCharacter };
    if (!page) return sheetPage(ctx);
    if (page === 'mini') return miniPage(ctx);
    return builderPage(ctx, page);
  }
  listPage(site);
}

/** Open a character from a code. status: where to say what's wrong when the code was typed in. */
async function openCode(site, text, status = null) {
  const { view, setTitle } = site;
  let ch;
  try { const raw = await decode(text); ch = tidy(raw, /^[a-z0-9]{1,12}$/.test(raw.id) ? raw.id : newId()); } catch (e) {
    if (status) { status.textContent = e.message; return; }
    setTitle('Character code'); view.innerHTML = `<section class="page"><h1>That code didn’t work</h1><p>${esc(e.message)}</p><p><a class="btn" href="#/players">Go to Players</a></p></section>`; return;
  }
  const go = c => { if (store.put(c)) location.replace(`#/players/c/${c.id}`); };
  const had = store.get(ch.id), plain = c => { const s = R.resolve(c); return `Level ${c.level} ${[s.sp?.name, s.cls?.name].filter(Boolean).join(' ')}, HP ${s.hp}, AC ${s.ac.value}`; };
  if (!had || JSON.stringify(had) === JSON.stringify(ch)) return go(ch);
  setTitle('Character code');
  view.innerHTML = `<section class="page players"><h1>You already have ${esc(had.name || 'this character')}</h1>
    <div class="card"><p><b>Here now:</b> ${esc(plain(had))}</p><p><b>In the code:</b> ${esc(ch.name || 'No name')}, ${esc(plain(ch))}</p>
    <p><button class="btn primary" data-do="swap">Replace it with the code’s version</button> <button class="btn" data-do="both">Keep both</button> <a class="btn" href="#/players/c/${had.id}">Keep mine</a></p></div></section>`;
  view.firstElementChild.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.do === 'both') { ch.id = newId(); ch.name = `${ch.name || 'No name'} (from code)`; }
    go(ch);
  });
}

function listPage(site) {
  const { view, setTitle, thumb } = site, list = store.all();
  setTitle('Players');
  view.innerHTML = `<section class="page players">
    <h1>Players</h1>
    <p class="lede small">Build a character step by step, from level 1 to 5. You don’t need to know the rules: pick what sounds fun and the sheet does the maths.</p>
    <p><a class="btn primary" href="#/players/new">Make a character</a> <button class="btn" data-open>Open a file</button> <a class="btn" href="#/players/content">My content</a><input type="file" accept=".json,application/json" hidden></p>
    <form class="card code-in"><label>Got a character code? <textarea name="code" rows="2" placeholder="Paste the code or link here" required></textarea></label><button class="btn">Open the character</button></form>
    <p class="status" role="status"></p>
    ${list.length ? `<div class="pc-list">${list.map(ch => { const s = R.resolve(ch), left = s.problems.length; return `<article class="card pc-card">
      ${ch.look.mini && site.DB.art[ch.look.mini] ? thumb(ch.look.mini) : '<div class="thumb empty">?</div>'}
      <div><h2><a href="#/players/c/${ch.id}${left ? `/${s.problems[0].step}` : ''}">${esc(ch.name || 'No name yet')}</a></h2>
      <p>Level ${ch.level} ${esc([s.sp?.name, s.cls?.name].filter(Boolean).join(' ') || 'character')}${s.sub ? ` · ${esc(s.sub.name)}` : ''}</p>
      <p class="hint">${left ? `Not finished: ${esc(s.problems[0].msg)}` : `HP ${s.hp} · AC ${s.ac.value}`}</p></div>
      <div class="pc-act"><button class="linklike" data-copy="${ch.id}">Copy</button><button class="linklike" data-save="${ch.id}">Save to a file</button><button class="linklike danger" data-del="${ch.id}">Delete</button></div>
    </article>`; }).join('')}</div>` : '<p class="note">No characters in this browser yet.</p>'}
    <p class="hint">Characters are saved in this browser only. To use one on another device or send it to your DM, copy the code at the bottom of its sheet.</p>
  </section>`;
  const root = view.firstElementChild, file = root.querySelector('input[type=file]'), status = root.querySelector('.status');
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('open' in b.dataset) file.click();
    if (b.dataset.copy) { const c = store.get(b.dataset.copy); c.id = newId(); c.name = `${c.name || 'No name'} (copy)`; store.put(c); listPage(site); }
    if (b.dataset.save) exportCharacter(store.get(b.dataset.save));
    if (b.dataset.del) { const c = store.get(b.dataset.del); if (confirm(`Delete ${c.name || 'this character'}? This can’t be undone.`)) { store.remove(c.id); listPage(site); } }
  });
  root.querySelector('.code-in').addEventListener('submit', e => { e.preventDefault(); openCode(site, new FormData(e.target).get('code'), status); });
  file.addEventListener('change', async () => {
    try { const got = await importFile(file.files[0]); if (got.ch) location.hash = `#/players/c/${got.ch.id}`; else { listPage(site); view.querySelector('.status').textContent = `Added ${got.pack.name}: ${packSize(got.pack)}.`; } } catch (e) { status.textContent = e.message; }
    file.value = '';
  });
}

function contentPage(site) {
  const { view, setTitle } = site, packs = store.packs();
  setTitle('My content');
  const skillSel = (n, i) => `<select name="${n}${i}" aria-label="Skill ${i + 1}"><option value="">Player picks</option>${Object.keys(DATA.skills).map(s => `<option>${s}</option>`).join('')}</select>`;
  const featRow = i => `<div class="own-feat"><label>Level <input name="fl${i}" type="number" min="3" max="20" value="${i < 2 ? 3 : ''}"></label><label>Feature name <input name="fn${i}" maxlength="120"></label><label class="wide">What it does <textarea name="fd${i}" rows="2"></textarea></label></div>`;
  view.innerHTML = `<section class="page players">
    <h1>My content</h1>
    <p class="lede small">Add subclasses and backgrounds from books you own, or your own ideas. They stay in this browser: nothing here goes on the website.</p>
    <p><button class="btn" data-open>Add a content pack file</button><input type="file" accept=".json,application/json" hidden></p>
    <p class="status" role="status"></p>
    ${packs.length ? `<div class="card"><h2>In this browser</h2><ul class="packs">${packs.map((p, i) => `<li><strong>${esc(p.name)}</strong> <span class="hint">${packSize(p)}</span> <button class="linklike" data-get="${i}">Save to a file</button> <button class="linklike danger" data-del="${i}">Remove</button></li>`).join('')}</ul></div>` : ''}
    <form class="card own" id="ownSub"><h2>Add a subclass</h2>
      <div class="row"><label>Class <select name="cls">${R.classes.map(c => `<option value="${c.slug}">${c.name}</option>`).join('')}</select></label><label>Name <input name="name" required maxlength="80"></label><label>Book and page <input name="book" maxlength="80"></label></div>
      ${[0, 1, 2, 3].map(featRow).join('')}
      <div class="row"><label>Always prepared spells at 3 <input name="s3" placeholder="Bless, Aid"></label><label>At 5 <input name="s5"></label></div>
      <button class="btn primary">Add subclass</button></form>
    <form class="card own" id="ownBg"><h2>Add a background</h2>
      <div class="row"><label>Name <input name="name" required maxlength="80"></label><label>Book and page <input name="book" maxlength="80"></label><label>Skills ${skillSel('sk', 0)} ${skillSel('sk', 1)}</label></div>
      <div class="row"><label>Feat <select name="feat"><option value="">Player picks</option>${R.feats.filter(f => f.type === 'origin').map(f => `<option value="${esc(f.slug)}">${esc(f.name)}</option>`).join('')}</select></label>
        <label>Tools <input name="tools" maxlength="120"></label><label>Gold <input name="gp" type="number" min="0" max="500" value="0"></label></div>
      <fieldset class="row"><legend>Abilities it can raise (pick three, or none for any)</legend>${ABIL.map(a => `<label class="tick"><input type="checkbox" name="abil" value="${a}"> ${ABIL_NAME[a]}</label>`).join('')}</fieldset>
      <label class="wide">Equipment <input name="gear" maxlength="600"></label><label class="wide">About <textarea name="blurb" rows="3"></textarea></label>
      <button class="btn primary">Add background</button></form>
    <p><a href="#/players">Back to characters</a></p>
  </section>`;
  const root = view.firstElementChild, file = root.querySelector('input[type=file]');
  const say = t => { view.querySelector('.status').textContent = t; };
  const mine = () => store.packs().find(p => p.name === 'Made here') || { format: 'world-book-pack', name: 'Made here' };
  const addTo = (kind, item) => { const p = mine(); p[kind] = [...(p[kind] || []).filter(x => x.slug !== slug(kind === 'subclasses' ? `${item.cls} ${item.name}` : item.name)), item];
    if (kind !== 'subclasses') p.subclasses = (p.subclasses || []); p.subclasses = (p.subclasses || []).map(s => ({ ...s, features: [...s.features, ...(s.later || []).map(([l, n]) => ({ n, l, d: '' }))] }));
    savePack(tidyPack(p)); contentPage(site); say(`Added ${item.name}. It’s in the builder now.`); };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('open' in b.dataset) file.click();
    if (b.dataset.get) { const p = packs[b.dataset.get]; download(new Blob([JSON.stringify({ ...p, subclasses: (p.subclasses || []).map(s => ({ ...s, features: [...s.features, ...(s.later || []).map(([l, n]) => ({ n, l, d: '' }))] })) }, null, 1)], { type: 'application/json' }), `${p.name}.pack.json`); }
    if (b.dataset.del && confirm(`Remove ${packs[b.dataset.del].name}? Characters that use it will need another pick.`)) { write(PACKS, packs.filter((_, i) => i !== Number(b.dataset.del))); makeRules(); contentPage(site); }
  });
  file.addEventListener('change', async () => {
    try { const got = await importFile(file.files[0]); contentPage(site); say(got.pack ? `Added ${got.pack.name}: ${packSize(got.pack)}.` : `Opened ${got.ch.name}. It’s in your characters.`); } catch (e) { say(e.message); }
    file.value = '';
  });
  const names = v => v.split(',').map(x => x.trim()).filter(Boolean).map(x => SPELLS.find(s => s.n.toLowerCase() === x.toLowerCase())?.n || cap(x));
  root.querySelector('#ownSub').addEventListener('submit', e => {
    e.preventDefault(); const f = new FormData(e.target), g = k => String(f.get(k) || '').trim();
    addTo('subclasses', { name: g('name'), cls: g('cls'), book: g('book'), features: [0, 1, 2, 3].filter(i => g(`fn${i}`)).map(i => ({ n: g(`fn${i}`), l: Number(g(`fl${i}`)) || 3, d: g(`fd${i}`) })), spells: { always: { 3: names(g('s3')), 5: names(g('s5')) } } });
  });
  root.querySelector('#ownBg').addEventListener('submit', e => {
    e.preventDefault(); const f = new FormData(e.target), g = k => String(f.get(k) || '').trim(), ab = f.getAll('abil');
    if (ab.length && ab.length !== 3) return say('Tick three abilities, or none.');
    addTo('backgrounds', { name: g('name'), book: g('book'), blurb: g('blurb'), skills: [...new Set([g('sk0'), g('sk1')].filter(Boolean))], feat: g('feat'), tools: g('tools'), abil: ab, gear: { text: g('gear'), gp: Number(g('gp')) } });
  });
}
