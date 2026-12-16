// The Players section: the list of characters, where they're stored, and the private content packs.
// Characters live in this browser. Signed in with a code (cloud.js), they're saved online as well.
import { esc } from './statblock.js';
import { download } from './themes.js';
import { Rules, blank, tidy, ABIL, ABIL_NAME, cap } from './rules.js';
import { decode } from './share.js';
import { cloud } from './cloud.js';
import { builderPage } from './builder.js';
import { sheetPage, miniPage } from './sheet.js';

const KEY = 'worldbook.characters.v1', PACKS = 'worldbook.packs.v1';
let R = null, DATA = null, SPELLS = null;

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
function write(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { alert('This browser couldn’t save that. Its storage may be full or turned off. Use "Save to a file" to keep your character.'); return false; }
}
/** Every character this browser can open: the online ones when signed in, then the ones only kept here. */
export const store = {
  all() { return [...this.online(), ...this.here()]; },
  online() { return cloud.items().sort((a, b) => (b.changed || 0) - (a.changed || 0)).map(it => tidy(it.data.character, it.id)); },
  here() {
    const o = read(KEY, {}), list = Object.values(o && typeof o === 'object' ? o : {});
    return list.filter(c => !cloud.get(c.id)).sort((a, b) => (b.saved || 0) - (a.saved || 0)).map(c => tidy(c, String(c.id)));
  },
  get(id) { const it = cloud.get(id), c = it ? it.data.character : read(KEY, {})[id]; return c ? tidy(c, id) : null; },
  put(ch) {
    const o = read(KEY, {});
    if (cloud.get(ch.id) || (cloud.on() && !o[ch.id])) { const pack = ownPieces(ch); return cloud.put(ch.id, { character: ch, ...(pack ? { pack } : {}) }); }
    o[ch.id] = { ...ch, saved: Date.now() }; return write(KEY, o);
  },
  remove(id) { if (cloud.get(id)) return cloud.remove(id); const o = read(KEY, {}); delete o[id]; write(KEY, o); },
  /** Move a character that's only in this browser online. owner: a player's number, for the DM. */
  goOnline(ch, owner) { const pack = ownPieces(ch); if (cloud.put(ch.id, { character: ch, ...(pack ? { pack } : {}) }, owner)) { const o = read(KEY, {}); delete o[ch.id]; write(KEY, o); } },
  /** Keep characters that couldn't be sent when signing out. */
  keepHere(list) { const o = read(KEY, {}); for (const d of list) { o[d.character.id] = { ...d.character, saved: Date.now() }; if (d.pack) { try { savePack(tidyPack(d.pack)); } catch { /* leave it out */ } } } if (list.length) write(KEY, o); },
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
const KINDS = ['subclasses', 'backgrounds', 'species', 'feats', 'spells'];
const packSize = p => KINDS.filter(k => p[k]?.length).map(k => `${p[k].length} ${p[k].length === 1 ? { subclasses: 'subclass', backgrounds: 'background', species: 'species', feats: 'feat', spells: 'spell' }[k] : k}`).join(', ') || 'empty';
function savePack(p) {
  const packs = store.packs().filter(x => x.name !== p.name); packs.push(p);
  if (write(PACKS, packs)) makeRules();
}
/** The rules, with the packs in this browser and any home-made pieces that came with online characters. */
function makeRules() {
  const packs = store.packs(), key = (k, x) => `${k} ${x.slug || x.n}`, seen = new Set(packs.flatMap(p => KINDS.flatMap(k => (p[k] || []).map(x => key(k, x)))));
  for (const it of cloud.items()) if (it.data.pack) {
    try { const p = tidyPack(it.data.pack); for (const k of KINDS) p[k] = p[k].filter(x => !seen.has(key(k, x)) && seen.add(key(k, x))); packs.push(p); } catch { /* not a pack */ }
  }
  R = new Rules(DATA, SPELLS, packs);
}

/** The home-made pieces a character uses, so it opens on another device. Null if there are none. */
function ownPieces(ch) {
  const own = { format: 'world-book-pack', version: 1, name: `With ${ch.name || 'character'}` };
  own.subclasses = R.subclasses.filter(x => x.src === 'mine' && x.slug === ch.subclass).map(x => ({ ...x, features: [...x.features, ...(x.later || []).map(([l, n]) => ({ n, l, d: '' }))] }));
  own.backgrounds = R.backgrounds.filter(x => x.src === 'mine' && x.slug === ch.background);
  own.species = R.species.filter(x => x.src === 'mine' && x.slug === ch.species);
  const picked = new Set(Object.values(ch.picks).flat());
  own.feats = R.feats.filter(x => x.src === 'mine' && (picked.has(x.slug) || picked.has(x.name) || own.backgrounds.some(b => b.feat === x.slug)));
  own.spells = R.spells.filter(x => x.mine && picked.has(x.n));
  return KINDS.some(k => own[k].length) ? own : null;
}
export function exportCharacter(ch) {
  const pack = ownPieces(ch), file = { format: 'world-book-character', version: 1, character: ch, ...(pack ? { pack } : {}) };
  download(new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' }), `${(ch.name || 'character').replace(/[^\w -]+/g, '').trim() || 'character'}.character.json`);
}
async function importFile(file) {
  if (file.size > 5e6) throw new Error('That file is too big to be a character.');
  let o; try { o = JSON.parse(await file.text()); } catch { throw new Error('That file isn’t a World Book file.'); }
  if (o?.format === 'world-book-pack') { const p = tidyPack(o); savePack(p); return { pack: p }; }
  if (o?.format === 'world-book-backup') return { restored: restore(o) };
  if (o?.format !== 'world-book-character' || !o.character) throw new Error('That file isn’t a World Book character.');
  if (o.pack) savePack(tidyPack(o.pack));
  const ch = tidy(o.character, newId());
  store.put(ch); return { ch };
}

// ---------------------------------------------------------------- pages
let lastEdit = null;
const busy = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && document.activeElement.type !== 'checkbox';
const chip = document.createElement('div'); chip.className = 'cloud-state no-print'; chip.setAttribute('role', 'status');
const SAID = { saving: 'Saving…', saved: 'Saved online', offline: 'No connection. Saved in this browser for now.', off: 'Your code stopped working. Sign in again on the Players page.', problem: 'Not saved online: ' };
cloud.listen({
  state(s, why) { chip.textContent = s === 'problem' ? SAID.problem + why : SAID[s] || ''; chip.dataset.s = s; },
  moved(from, to) { if (location.hash.includes(`/c/${from}`)) location.replace(location.hash.replace(`/c/${from}`, `/c/${to}`)); },
});
// The list stays up to date while it's open.
let listSite = null;
setInterval(async () => {
  const open = () => location.hash === '#/players' && document.visibilityState === 'visible' && !busy() && listSite;
  if (open() && await cloud.fresh(30000) && open()) { makeRules(); listPage(listSite, '', !!document.querySelector('.codes[open]')); }
}, 60000);

export async function playersRoute(parts, site) {
  const { view, setTitle } = site;
  if (cloud.available() && !chip.isConnected) document.body.append(chip);
  if (!R) {
    view.innerHTML = '<p class="loading">Getting the classes and spells…</p>';
    try {
      [DATA, SPELLS] = await Promise.all(['players', 'spells'].map(n => fetch(`data/${n}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })));
      makeRules();
    } catch (e) { view.innerHTML = `<p class="error">Could not load the character data: ${esc(e.message)}</p>`; return; }
  }
  const [a, id, page] = parts, editing = a === 'c' && page ? id : null;
  // While someone is editing, nothing changes under them. Everywhere else, show what's here and then catch up.
  if (cloud.on()) {
    if ((editing && editing !== lastEdit) || (a === 'c' && !store.get(id))) { if (await cloud.fresh()) makeRules(); }
    else if (!editing) { const at = location.hash; cloud.fresh().then(diff => { if (!diff) return; makeRules(); if (location.hash === at && !busy()) playersRoute(parts, site); }); }
  }
  lastEdit = editing;
  if (a === 'new') { const ch = blank(newId()); store.put(ch); location.replace(`#/players/c/${ch.id}/class`); return; }
  if (a === 'content') return contentPage(site);
  if (a === 'open') return openCode(site, id);
  if (a === 'c') {
    const ch = store.get(id);
    if (!ch) { setTitle('Character not found'); view.innerHTML = '<section class="page"><h1>Character not found</h1><p>If this one was made on another device, sign in with your player code, or copy the code at the bottom of its sheet there and paste it here. <a href="#/players">See your characters</a>.</p></section>'; return; }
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

const randomCode = () => { const n = crypto.getRandomValues(new Uint32Array(2)); return [...n].map(x => String(x % 10000).padStart(4, '0')).join('-'); };
const showCode = c => (/^\d{8}$/.test(c || '') ? `${c.slice(0, 4)}-${c.slice(4)}` : c || '');
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Put back characters from a backup that aren't online any more. Returns how many. */
function restore(o) {
  const me = cloud.who(), list = Array.isArray(o.characters) ? o.characters : [];
  if (me?.me.role !== 'dm') throw new Error('Sign in with your master code first, then open the backup.');
  let n = 0;
  for (const c of list) {
    if (!c?.character || !/^[a-z0-9]{1,12}$/.test(c.character.id) || cloud.get(c.character.id)) continue;
    const ch = tidy(c.character, c.character.id), owner = me.players.find(p => p.name === c.player)?.id || 0;
    cloud.put(ch.id, { character: ch, ...(c.pack ? { pack: c.pack } : {}) }, owner); n++;
  }
  makeRules(); return n;
}

function listPage(site, said = '', openCodes = false) {
  const { view, setTitle, thumb } = site, me = cloud.who(), dm = me?.me.role === 'dm', here = store.here(), online = store.online();
  setTitle('Players'); listSite = site;
  const card = ch => { const s = R.resolve(ch), left = s.problems.length; return `<article class="card pc-card">
      ${ch.look.mini && site.DB.art[ch.look.mini] ? thumb(ch.look.mini) : '<div class="thumb empty">?</div>'}
      <div><h2><a href="#/players/c/${ch.id}${left && !dm ? `/${s.problems[0].step}` : ''}">${esc(ch.name || 'No name yet')}</a></h2>
      <p>Level ${ch.level} ${esc([s.sp?.name, s.cls?.name].filter(Boolean).join(' ') || 'character')}${s.sub ? ` · ${esc(s.sub.name)}` : ''}</p>
      <p class="hint">${left ? `Not finished: ${esc(s.problems[0].msg)}` : `HP ${s.hp} · AC ${s.ac.value}`}</p></div>
      <div class="pc-act">${me && !me.off && here.some(c => c.id === ch.id) ? `<button class="linklike" data-up="${ch.id}">Save online</button>` : ''}<button class="linklike" data-copy="${ch.id}">Copy</button><button class="linklike" data-save="${ch.id}">Save to a file</button><button class="linklike danger" data-del="${ch.id}">Delete</button></div>
    </article>`; };
  const group = (name, list, none = '') => (list.length || none ? `${name ? `<h2 class="pc-group">${name}</h2>` : ''}${list.length ? `<div class="pc-list">${list.map(card).join('')}</div>` : `<p class="note">${none}</p>`}` : '');
  const ownerOf = ch => cloud.get(ch.id)?.owner || 0;
  const known = new Set((me?.players || []).map(p => p.id));
  const who = !me ? '' : me.off ? `<div class="card warn"><p><b>The code for ${esc(me.me.name)} stopped working.</b> Type your new code below. Your characters are still in this browser.</p></div>`
    : `<div class="card who"><p>${dm ? 'Signed in as the <b>DM</b>. You can see and change everyone’s characters.' : `Signed in as <b>${esc(me.me.name)}</b>. Your characters are saved online, and your DM can see them.`}</p><button class="linklike" data-out>Sign out</button></div>`;
  const row = p => `<form data-player="${p.id}"><label>Name <input name="name" value="${esc(p.name)}" maxlength="40" required></label><label>Code <input name="code" value="${esc(showCode(p.code))}" maxlength="40" autocomplete="off" placeholder="No code: can’t sign in"></label><button class="btn small">Save</button> <button type="button" class="linklike danger" data-drop="${p.id}">Remove</button></form>`;
  const codes = !dm || me.off ? '' : `<details class="card codes" ${openCodes || !me.players.length ? 'open' : ''}><summary>Players and their codes (${me.players.length})</summary>
      <p class="hint">Give each player their own code. They type it on this page. To stop a code working, change it or clear it.</p>
      ${me.players.map(row).join('')}
      <form data-player="0"><label>New player <input name="name" maxlength="40" required></label><label>Code <input name="code" value="${randomCode()}" maxlength="40" autocomplete="off" required></label><button class="btn small primary">Add player</button></form>
      <p><button class="btn small" data-backup>Save a backup of everyone’s characters</button></p></details>`;
  view.innerHTML = `<section class="page players">
    <h1>Players</h1>
    <p class="lede small">Build a character step by step, from level 1 to 5. You don’t need to know the rules: pick what sounds fun and the sheet does the maths.</p>
    ${who}
    <p><a class="btn primary" href="#/players/new">Make a character</a> <button class="btn" data-open>Open a file</button> <a class="btn" href="#/players/content">My content</a><input type="file" accept=".json,application/json" hidden></p>
    <form class="card code-in"><label>${!cloud.available() || (me && !me.off) ? 'Got a character code?' : 'Got a code?'} <input name="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${!cloud.available() || (me && !me.off) ? 'Paste the code or link here' : 'Your player code, or a character code'}" required></label><button class="btn">${!cloud.available() || (me && !me.off) ? 'Open the character' : 'Go'}</button></form>
    <p class="status" role="status">${esc(said)}</p>
    ${codes}
    ${!me ? group('', here, 'No characters in this browser yet.') : dm
      ? `${me.players.map(p => group(esc(p.name), online.filter(c => ownerOf(c) === p.id), 'No characters yet.')).join('')}${group('Yours', online.filter(c => !known.has(ownerOf(c))))}`
      : group('', online, 'No characters yet. Make your first one!')}
    ${me && here.length ? `${group('Only in this browser', here)}<p><button class="btn small" data-allup ${me.off ? 'hidden' : ''}>Save ${here.length === 1 ? 'it' : 'them all'} online</button></p>` : ''}
    ${me ? '' : `<p class="hint">Characters are saved in this browser only. ${cloud.available() ? 'With a player code from your DM they’re saved online too. ' : ''}To use one on another device or send it to your DM, copy the code at the bottom of its sheet.</p>`}
  </section>`;
  const root = view.firstElementChild, file = root.querySelector('input[type=file]'), status = root.querySelector('.status');
  const again = (t, o) => listPage(site, t, o);
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if ('open' in d) file.click();
    if (d.copy) { const c = store.get(d.copy), o = cloud.get(d.copy)?.owner; c.id = newId(); c.name = `${c.name || 'No name'} (copy)`; if (o === undefined) store.put(c); else store.goOnline(c, o); again(); }
    if (d.save) exportCharacter(store.get(d.save));
    if (d.del) { const c = store.get(d.del); if (confirm(`Delete ${c.name || 'this character'}? This can’t be undone.`)) { store.remove(c.id); again(); } }
    if (d.up) { store.goOnline(store.get(d.up)); again(); }
    if ('allup' in d) { here.forEach(c => store.goOnline(c)); again(); }
    if ('out' in d) { b.disabled = true; const left = await cloud.signOut(); store.keepHere(left); makeRules(); again(left.length ? `Signed out. ${count(left.length, 'character')} couldn’t be saved online, so it stays in this browser.` : 'Signed out.'); }
    if ('backup' in d) {
      const names = Object.fromEntries(me.players.map(p => [p.id, p.name]));
      const o = { format: 'world-book-backup', version: 1, date: new Date().toISOString(), characters: cloud.items().map(it => ({ player: names[it.owner] || '', ...it.data })) };
      download(new Blob([JSON.stringify(o, null, 1)], { type: 'application/json' }), `world-book-backup-${o.date.slice(0, 10)}.json`);
    }
    if (d.drop) {
      const p = me.players.find(x => x.id === Number(d.drop));
      if (confirm(`Remove ${p.name}? Their code stops working.`)) { try { await cloud.removePlayer(p.id); again(`Removed ${p.name}.`, true); } catch (x) { status.textContent = x.message; } }
    }
  });
  root.addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target), code = String(f.get('code') || '').trim(), btn = e.target.querySelector('button');
    if (e.target.dataset.player) {
      const id = Number(e.target.dataset.player), name = String(f.get('name')).trim(); btn.disabled = true;
      try { await cloud.savePlayer(id, name, code); again(id ? `Saved ${name}.` : `Added ${name}. Their code is ${showCode(code)}.`, true); } catch (x) { status.textContent = x.message; btn.disabled = false; }
      return;
    }
    if (/WB1-/.test(code) || !cloud.available() || (me && !me.off)) return openCode(site, code, status);
    btn.disabled = true; status.textContent = 'Checking…';
    try { const left = await cloud.signIn(code); store.keepHere(left); makeRules(); again(`Hello, ${cloud.who().me.name}!`); } catch (x) { status.textContent = x.status ? x.message : 'Couldn’t reach the online save. Check your connection and try again.'; btn.disabled = false; }
  });
  file.addEventListener('change', async () => {
    try {
      const got = await importFile(file.files[0]);
      if (got.ch) location.hash = `#/players/c/${got.ch.id}`; else again('restored' in got ? `Put back ${count(got.restored, 'character')}.` : `Added ${got.pack.name}: ${packSize(got.pack)}.`);
    } catch (e) { status.textContent = e.message; }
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
    try { const got = await importFile(file.files[0]); contentPage(site); say('restored' in got ? `Put back ${count(got.restored, 'character')}.` : got.pack ? `Added ${got.pack.name}: ${packSize(got.pack)}.` : `Opened ${got.ch.name}. It’s in your characters.`); } catch (e) { say(e.message); }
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
