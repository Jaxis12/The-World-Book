// The Players section: the list of characters, where they're stored, and the private content packs.
// Characters live in this browser. Signed in with a code (cloud.js), they're saved online as well.
import { data } from '../../../js/shared/world.js';
import { esc } from '../../../js/shared/text.js';
import { download } from '../../../js/minis/themes.js';
import { Rules, blank, tidy, ABIL, ABIL_NAME, cap } from './rules.js';
import { decode, isCode } from './share.js';
import { cloud } from '../../../js/shared/cloud.js';
import { tidyPack as tidy_, checkPack, withoutRepeats, slug, KINDS } from './packs.js';
import { builderPage } from './builder.js';
import { sheetPage, miniPage } from './sheet.js';
import { bagPage } from './bag.js';
import { book } from '../../../js/shared/saved.js';
import { live } from './live.js';
import { start } from '../../../js/shared/prefs.js';
import { fellowRoute } from './fellow.js';
import { hallRoute } from './hall.js';
import { heroesRoute } from './heroes.js';
import { levelOf, atLevel } from '../../../js/shared/savedrules.js';
import { fromBackup, ours, sorted } from './games.js';

const KEY = 'worldbook.characters.v1', PACKS = 'worldbook.packs.v1', OTHERS = 'worldbook.unsent.v1';
let R = null, DATA = null, SPELLS = null;

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
function write(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { alert('This browser couldn’t save that. Its storage may be full or turned off. Use "Save to a file" to keep your character.'); return false; }
}
/** Every character this browser can open: the online ones when signed in, then the ones only kept here. */
export const store = {
  all() { return [...this.online(), ...this.here()]; },
  online() { return cloud.items().filter(it => !it.data.game).sort((a, b) => (b.changed || 0) - (a.changed || 0)).map(it => tidy(it.data.character, it.id)); },
  here() {
    const o = read(KEY, {}), list = Object.values(o && typeof o === 'object' ? o : {});
    return list.filter(c => !cloud.get(c.id)).sort((a, b) => (b.saved || 0) - (a.saved || 0)).map(c => tidy(c, String(c.id)));
  },
  get(id) { const it = cloud.get(id), c = it ? it.data.character : read(KEY, {})[id]; return c ? tidy(c, id) : null; },
  put(ch) {
    const o = read(KEY, {}), was = cloud.get(ch.id)?.data.character;
    // something the DM sent that arrived while this character was open on a page: keep it
    for (const g of was?.got || []) if (!ch.got?.some(x => x[0] === g[0])) { ch.got = [...(ch.got || []), g]; const x = was.bag?.find(b => b.id === g[0]); if (x) ch.bag = [...(ch.bag || []), x]; }
    for (const x of was?.bag || []) if (!x.un) { const i = ch.bag?.findIndex(y => y.id === x.id && y.un) ?? -1; if (i >= 0) ch.bag[i] = x; }      // and what the DM has since said it is
    if (cloud.get(ch.id) || (cloud.on() && !o[ch.id])) { const pack = R ? ownPieces(ch) : cloud.get(ch.id)?.data.pack; return cloud.put(ch.id, { character: ch, ...(pack ? { pack } : {}) }); }
    o[ch.id] = { ...ch, saved: Date.now() }; return write(KEY, o);
  },
  remove(id) { live.remove(id); if (cloud.get(id)) return cloud.remove(id); const o = read(KEY, {}); delete o[id]; write(KEY, o); },
  /** Move a character that's only in this browser online. owner: a player's number, for the DM. */
  goOnline(ch, owner) { const pack = ownPieces(ch); if (cloud.put(ch.id, { character: ch, ...(pack ? { pack } : {}) }, owner)) { const o = read(KEY, {}); delete o[ch.id]; write(KEY, o); } },
  /** Keep characters that couldn't be sent when signing out. */
  keepHere(all) { const { dnd: list, others } = sorted(all), o = read(KEY, {}); if (others.length) write(OTHERS, { ...read(OTHERS, {}), ...Object.fromEntries(others.map(d => [d.character.id, d])) }); for (const d of list) { o[d.character.id] = { ...d.character, saved: Date.now() }; if (d.pack) { try { savePack(tidyPack(d.pack)); } catch { /* leave it out */ } } } if (list.length) write(KEY, o); },
  /** Other games' characters that couldn't be sent when somebody signed out here: offered to whoever signs in next. */
  sendOthers() {
    const o = Object.values(read(OTHERS, {})).filter(d => d?.character?.id && !cloud.get(d.character.id)); if (!o.length) return;
    if (confirm(`${count(o.length, 'character')} from another World Book (${o.map(d => d.character.name || 'no name').join(', ')}) couldn’t be saved online before. Save ${o.length === 1 ? 'it' : 'them'} under this code?`)) { for (const d of o) cloud.put(d.character.id, d); write(OTHERS, {}); }
  },
  packs() { const p = read(PACKS, []); return Array.isArray(p) ? p : []; },
};
const newId = () => Math.random().toString(36).slice(2, 10);

// ---------------------------------------------------------------- content packs
const tidyPack = p => checkPack(tidy_(p, DATA, SPELLS), DATA, SPELLS);
const WORDS = { classes: ['class', 'classes'], subclasses: ['subclass', 'subclasses'], backgrounds: ['background', 'backgrounds'], species: ['species', 'species'], feats: ['feat', 'feats'], spells: ['spell', 'spells'], gear: ['thing to buy', 'things to buy'], items: ['magic item', 'magic items'], rules: ['rule to look up', 'rules to look up'] };
const packSize = p => KINDS.filter(k => p[k]?.length).map(k => `${p[k].length} ${WORDS[k][p[k].length === 1 ? 0 : 1]}`).join(', ') || (p.heroes?.length ? `${p.heroes.length} example ${p.heroes.length === 1 ? 'hero' : 'heroes'}` : 'empty');
const shareId = p => slug(p.name).slice(5, 60) || 'pack';
function savePack(p) {
  const packs = store.packs().filter(x => x.name !== p.name); packs.push(p);
  if (write(PACKS, packs)) makeRules();
}
let shared = [], sharedIds = new Set();
const ids = p => KINDS.flatMap(k => (p[k] || []).map(x => `${k} ${x.slug || x.n}`));
/** The rules, with the packs the DM shares, the ones in this browser, and home-made pieces that came with online characters. */
function makeRules() {
  const ok = (p, f) => { try { return [f(p)]; } catch { return []; } };      // one bad pack never stops the rest
  shared = cloud.shared().filter(x => x.id !== 'spoilers' && ours(x.pack, x.id)).flatMap(x => ok(x.pack, tidyPack).map(pack => ({ ...x, pack }))); sharedIds = new Set(shared.flatMap(x => ids(x.pack)));
  const with_ = cloud.items().filter(it => !it.data.game).flatMap(it => (it.data.pack ? ok(it.data.pack, tidyPack) : []));
  base = [...shared.map(x => x.pack), ...store.packs().filter(p => ours(p)).flatMap(p => ok(p, tidyPack)), ...with_]; guests.clear(); R = new Rules(DATA, SPELLS, withoutRepeats(base)).addTexts(ITEMS);
}
let base = []; const guests = new Map();
/** The rules with the home-made pieces of someone else's character, which don't belong in this person's own lists. */
export function rulesWith(pack) {
  if (!pack) return R; const key = JSON.stringify(pack);
  if (!guests.has(key)) { let mine = null; try { mine = tidyPack(pack); } catch { /* the rest of the character still shows */ } guests.set(key, mine ? new Rules(DATA, SPELLS, withoutRepeats([...base, mine])).addTexts(ITEMS) : R); } return guests.get(key);
}

/** The added pieces a character uses, so it opens on another device. Null if there are none.
    everything: also what the DM shares, for a file that may go to someone without a code. */
function ownPieces(ch, everything = false) {
  const own = { format: 'world-book-pack', version: 1, name: `With ${ch.name || 'character'}` };
  const all = { gear: R.gear.filter(g => g.mine), items: [], rules: [] }, cs = R.tracks(ch), has = x => cs.some(t => t.cls?.slug === x.slug), hasSub = x => cs.some(t => t.sub?.slug === x.slug) || x.slug === ch.subclass;      // magic items and rules are only for looking up
  const mine = k => (all[k] || R[k]).filter(x => (x.src === 'mine' || x.mine) && (everything || !sharedIds.has(`${k} ${x.slug || x.n}`)));
  own.classes = mine('classes').filter(has);
  own.subclasses = mine('subclasses').filter(hasSub);
  own.backgrounds = mine('backgrounds').filter(x => x.slug === ch.background);
  own.species = mine('species').filter(x => x.slug === ch.species);
  const picked = new Set([...Object.values(ch.picks).flat(), ...own.subclasses.flatMap(x => Object.values(x.spells?.always || {}).flat()), ...[...own.classes, ...own.subclasses].flatMap(x => (x.mech || []).flatMap(b => [...(b.cantrips || []), ...(b.spells || []).map(v => v[0])]))]);
  own.feats = mine('feats').filter(x => picked.has(x.slug) || picked.has(x.name) || own.backgrounds.some(b => b.feat === x.slug));
  own.spells = mine('spells').filter(x => picked.has(x.n));
  own.gear = mine('gear').filter(x => picked.has(x.n) || [...ch.gear.bought, ...ch.gear.found].some(g => g[0] === x.n) || own.classes.some(c => c.gear.some(g => g.items.some(i => i[0] === x.n))) || own.classes.some(c => c.tools?.fixed?.includes(x.n))).map(({ src, mine, pack, ...x }) => x);
  own.lists = Object.fromEntries(own.classes.filter(c => c.casting).map(c => [c.slug, R.spells.filter(x => x.c.includes(c.slug)).map(x => x.n)]));
  return KINDS.some(k => own[k]?.length) ? own : null;
}
export function exportCharacter(ch) {
  const pack = ownPieces(ch, true), file = { format: 'world-book-character', version: 1, character: ch, ...(pack ? { pack } : {}) };
  download(new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' }), `${(ch.name || 'character').replace(/[^\w -]+/g, '').trim() || 'character'}.character.json`);
}
async function importFile(file) {
  if (file.size > 5e6) throw new Error('That file is too big to be a character.');
  let o; try { o = JSON.parse(await file.text()); } catch { throw new Error('That file isn’t a World Book file.'); }
  if (o?.format === 'world-book-pack' && !ours(o)) throw new Error('That’s content for another World Book, not for D&D.');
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
  moved(from, to) { live.move(from, to); if (location.hash.includes(`/c/${from}`)) location.replace(location.hash.replace(`/c/${from}`, `/c/${to}`)); },
});
// The list stays up to date while it's open.
let listSite = null;
setInterval(async () => {
  const open = () => location.hash === '#/players' && document.visibilityState === 'visible' && !busy() && listSite;
  if (open() && await cloud.fresh(30000) && open()) { makeRules(); listPage(listSite, '', !!document.querySelector('.codes[open]')); }
}, 60000);

// The creatures are open to everyone. Characters and spells are for people with a code.
export const signedIn = () => !cloud.available() || !!(cloud.who() && !cloud.who().off);
/** Signs somebody in, on whichever page they do it. Throws what went wrong, in words for them. */
export async function signIn(code) {
  if (isCode(code)) throw new Error('That’s a character code. Sign in with your player code first, then paste it on the Players page.');
  try { store.keepHere(await cloud.signIn(code)); } catch (x) { throw new Error(x.status ? x.message : 'Couldn’t reach the online save. Check your connection and try again.'); }
  store.sendOthers(); if (R) makeRules(); start();
}
/** Signs out. Resolves with how many characters stay behind in this browser because they couldn't be sent, or null if they changed their mind. */
export async function signOut() {
  if (cloud.viewing()) { cloud.leaveView(); return null; }      // in the player view this ends the view, not the DM's sign-in
  await book.ready(); const unsent = await book.leave();
  if (unsent && !confirm(`${count(unsent, 'change')} to your notes or story couldn’t be saved online, and signing out removes them from this browser. Sign out anyway?`)) return null;
  await book.wipe(); const left = await cloud.signOut(); store.keepHere(left); if (R) makeRules(); return left.length;
}
export const isDM = () => signedIn() && (!cloud.available() || cloud.who().me.role === 'dm');
/** Shows the sign-in page if it's needed. Returns true if it did. Once signed in, the page they wanted opens. */
export function gate({ view, setTitle }, what, said = '') {
  if (cloud.available() && !chip.isConnected) document.body.append(chip);
  if (signedIn()) return false;
  const was = cloud.who(), here = store.here();
  setTitle(what); for (const n of document.querySelectorAll('[data-nav=library], [data-nav=story], [data-nav=mine]')) n.hidden = true;
  view.innerHTML = `<section class="page players"><h1>${esc(what)}</h1>
    ${was ? `<div class="card warn"><p><b>The code for ${esc(was.me.name)} stopped working.</b> Ask your DM for a new one. Your characters are safe in this browser.</p></div>` : '<p class="lede small">This part of the book is for players at our table. Type the code your DM gave you. This device remembers it, so you only do this once.</p>'}
    <form class="card code-in"><label>Your code <input name="code" autocomplete="off" autocapitalize="off" spellcheck="false" required></label><button class="btn primary">Sign in</button></form>
    <p class="status" role="status">${esc(said)}</p>
    ${here.length ? `<div class="card"><h2>Saved in this browser</h2><p class="hint">These open once you sign in. You can also keep a copy now.</p><ul class="packs">${here.map(c => `<li><strong>${esc(c.name || 'No name yet')}</strong> <button class="linklike" data-save="${c.id}">Save to a file</button></li>`).join('')}</ul></div>` : ''}
    <p>No code? <a href="#/monsters">The monsters</a>, <a href="#/npcs">NPCs</a> and minis are open to everyone.</p></section>`;
  const root = view.firstElementChild, status = root.querySelector('.status');
  root.addEventListener('click', e => { const id = e.target.dataset?.save; if (id) exportCharacter(store.get(id)); });
  root.addEventListener('submit', async e => {
    e.preventDefault();
    const code = String(new FormData(e.target).get('code')).trim(), btn = e.target.querySelector('button');
    btn.disabled = true; status.textContent = 'Checking…';
    try { await signIn(code); window.dispatchEvent(new Event('hashchange')); } catch (x) { status.textContent = x.message; btn.disabled = false; }
  });
  return true;
}

async function loadRules() {
  [DATA, SPELLS] = await Promise.all([...['players', 'spells'].map(data), cloud.packsReady()]);      // the shared packs are read from this browser's IndexedDB
  if (store.all().some(c => c.bag?.length)) await itemTexts(); else setTimeout(itemTexts, 1500); makeRules();      // a character carrying things needs them at once
}
let ITEMS = null;
/** What the open magic items say, so that they count on a sheet. Without them (no connection) the sheet still works. */
async function itemTexts() { try { ITEMS = (await (await import('../rules/look.js')).openRules()).items; R?.addTexts(ITEMS); } catch { /* the next time */ } }
/** The rules for another page (the spell list). wait: called if they have to be fetched first. */
export async function bookRules(wait) {
  if (!R) { wait(); await loadRules(); }
  if (cloud.on() && await Promise.race([cloud.fresh(), new Promise(r => setTimeout(r, 1500, false))])) makeRules();      // a slow connection doesn't hold the page up
  return R;
}
export async function playersRoute(parts, site) {
  const { view, setTitle } = site;
  if (gate(site, 'Players')) return;
  if (!R) {
    view.innerHTML = '<p class="loading">Getting the classes and spells…</p>';
    try { await loadRules(); } catch (e) { view.innerHTML = `<p class="error">Could not load the character data: ${esc(e.message)}</p>`; return; }
  }
  const [a, id, page] = parts, editing = a === 'c' && page ? id : null;
  // While someone is editing, nothing changes under them. Everywhere else, show what's here and then catch up.
  if (cloud.on()) {
    if ((editing && editing !== lastEdit) || (a === 'c' && !store.get(id))) { if (await cloud.fresh()) makeRules(); }
    else if (!editing) { const at = location.hash; cloud.fresh().then(diff => { if (!diff) return; makeRules(); if (location.hash === at && !busy()) playersRoute(parts, site); }); }
  }
  lastEdit = editing;
  // The campaign's level has to be known first. seq < 0: nothing of the story is on this device yet.
  if (cloud.on() && (a === 'c' || a === 'new' || a === 'heroes' || !a)) { const at = location.hash; try { await book.ready(); if (book.seq < 0 && cloud.available()) await Promise.race([book.fresh(0), new Promise(r => setTimeout(r, 5000))]); } catch { /* the campaign's level just isn't known */ } if (location.hash !== at) return; }
  if (a === 'new') { const ch = blank(newId()); ch.level = limitOf(ch)?.lv || 1; store.put(ch); location.replace(`#/players/c/${ch.id}/class`); return; }
  if (a === 'content') return contentPage(site);
  if (a === 'open') return openCode(site, id);
  if (a === 'with') return fellowRoute(site, id);
  if (a === 'legends') return hallRoute(site, id, newId);
  if (a === 'heroes') return heroesRoute(site, R, [id, page], newId);
  if (a === 'c') {
    const ch = store.get(id);
    if (!ch) { setTitle('Character not found'); view.innerHTML = '<section class="page"><h1>Character not found</h1><p>If this one was made on another device, sign in with your player code, or copy the code at the bottom of its sheet there and paste it here. <a href="#/players">See your characters</a>.</p></section>'; return; }
    const ctx = { ...site, R, ch, store, exportCharacter, limit: limitOf(ch) };
    if (!page) return sheetPage(ctx);
    if (page === 'mini') return miniPage(ctx);
    if (page === 'bag') return bagPage(ctx);
    return builderPage(ctx, page);
  }
  listPage(site);
}

/** The campaign level that holds for a character, { id, name, lv }, or null. */
export function limitOf(ch) { const w = cloud.who(); return w && ch ? levelOf(book.map.values(), ch, cloud.get(ch.id)?.owner ?? w.me.id) : null; }
/** The character as it plays now: never above its campaign's level. A copy for showing, not for saving. */
export const playing = ch => (ch ? heldTo(ch, limitOf(ch)?.lv) : ch);
/** atLevel(), and if the plan leaves a gap at the lower level (a spell that only later comes for free), something sensible in it. */
export function heldTo(ch, top) { const c = atLevel(ch, top); if (c === ch || !R || !R.resolve(c).problems.length || R.resolve(ch).problems.length) return c; const full = { ...c, picks: { ...c.picks } }; R.autofill(full); return full; }

/** Open a character from a code. status: where to say what's wrong when the code was typed in. */
async function openCode(site, text, status = null) {
  const { view, setTitle } = site;
  let ch;
  try { const raw = await decode(text); ch = tidy(raw, /^[a-z0-9]{1,12}$/.test(raw.id) ? raw.id : newId()); } catch (e) {
    if (status) { status.textContent = e.message; return; }
    setTitle('Character code'); view.innerHTML = `<section class="page"><h1>That code didn’t work</h1><p>${esc(e.message)}</p><p><a class="btn" href="#/players">Go to Players</a></p></section>`; return;
  }
  const go = c => { if (store.put(c)) location.replace(`#/players/c/${c.id}`); };
  const had = store.get(ch.id), plain = c => { const s = R.resolve(c); return `Level ${c.level} ${[s.sp?.name, s.classLine].filter(Boolean).join(' ')}, HP ${s.hp}, AC ${s.ac.value}`; };
  if (had) for (const k of ['bag', 'got', 'coins', 'camp', 'legend']) if (had[k] !== undefined && ch[k] === undefined) ch[k] = had[k];      // a code doesn't carry these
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

export const randomCode = () => { const n = crypto.getRandomValues(new Uint32Array(2)); return [...n].map(x => String(x % 10000).padStart(4, '0')).join('-'); };
export const showCode = c => (/^\d{8}$/.test(c || '') ? `${c.slice(0, 4)}-${c.slice(4)}` : c || '');
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Put back characters from a backup that aren't online any more. Returns how many. */
function restore(o) {
  const me = cloud.who(), list = Array.isArray(o.characters) ? o.characters : [];
  if (me?.me.role !== 'dm') throw new Error('Sign in with your master code first, then open the backup.');
  let n = 0;
  for (const c of list) {
    const data = fromBackup(c, tidy); if (!data || cloud.get(data.character.id)) continue;
    cloud.put(data.character.id, data, me.players.find(p => p.name === c.player)?.id || 0); n++;
  }
  makeRules(); return n;
}

function listPage(site, said = '', openCodes = false) {
  if (gate(site, 'Players', said)) return;
  const { view, setTitle, thumb } = site, me = cloud.who(), dm = me?.me.role === 'dm', living = c => !c.legend, here = store.here().filter(living), online = store.online().filter(living);
  setTitle('Players'); listSite = site;
  const card = full => { const ch = playing(full), s = R.resolve(ch), left = s.problems.length; return `<article class="card pc-card">
      ${ch.look.mini && site.DB.art[ch.look.mini] ? thumb(ch.look.mini) : '<div class="thumb empty">?</div>'}
      <div><h2><a href="#/players/c/${ch.id}${left && !dm ? `/${s.problems[0].step}` : ''}">${esc(ch.name || 'No name yet')}</a></h2>
      <p>Level ${ch.level} ${esc([s.sp?.name, s.classLine].filter(Boolean).join(' ') || 'character')}${s.tracks.filter(t => t.sub).map(t => ` · ${esc(t.sub.name)}`).join('')}${ch.level < full.level ? ` <small>(planned to ${full.level})</small>` : ''}</p>
      <p class="hint">${left ? `Not finished: ${esc(s.problems[0].msg)}` : `HP ${s.hp} · AC ${s.ac.value}`}</p></div>
      <div class="pc-act"><a href="#/players/c/${ch.id}/bag">Inventory</a>${me && !me.off && here.some(c => c.id === ch.id) ? `<button class="linklike" data-up="${ch.id}">Save online</button>` : ''}<button class="linklike" data-copy="${ch.id}">Copy</button><button class="linklike" data-save="${ch.id}">Save to a file</button><button class="linklike danger" data-del="${ch.id}">Delete</button></div>
    </article>`; };
  const group = (name, list, none = '') => (list.length || none ? `${name ? `<h2 class="pc-group">${name}</h2>` : ''}${list.length ? `<div class="pc-list">${list.map(card).join('')}</div>` : `<p class="note">${none}</p>`}` : '');
  const ownerOf = ch => cloud.get(ch.id)?.owner || 0;
  const known = new Set((me?.players || []).map(p => p.id));
  const who = !me ? '' : me.off ? `<div class="card warn"><p><b>The code for ${esc(me.me.name)} stopped working.</b> Type your new code below. Your characters are still in this browser.</p></div>`
    : `<div class="card who"><p>${dm ? 'Signed in as the <b>DM</b>. You can see and change everyone’s characters. <a href="#/story/party">The party page</a> shows them all at once, with what they have left.' : `Signed in as <b>${esc(me.me.name)}</b>. Your characters, bookmarks, notes and settings are saved online. Your DM can see your characters, and only the notes you share.`}</p><button class="linklike" data-out>Sign out</button></div>`;
  const row = p => `<form data-player="${p.id}"><label>Name <input name="name" value="${esc(p.name)}" maxlength="40" required></label><label>Code <input name="code" value="${esc(showCode(p.code))}" maxlength="40" autocomplete="off" placeholder="No code: can’t sign in"></label><button class="btn small">Save</button> <label class="tick full-tick" title="Full access: the books (their races, classes, spells, feats, items and monster stat blocks), never what’s only for you"><input type="checkbox" data-full="${p.id}" ${p.full ? 'checked' : ''}> Full access</label> <button type="button" class="linklike" data-see="${p.id}">See what they see</button> <button type="button" class="linklike danger" data-drop="${p.id}">Remove</button></form>`;
  const codes = !dm || me.off ? '' : `<details class="card codes" ${openCodes || !me.players.length ? 'open' : ''}><summary>Players and their codes (${me.players.length})</summary>
      <p class="hint">Give each player their own code. They type it on this page. To stop a code working, change it or clear it.</p>
      ${me.players.map(row).join('')}
      <form data-player="0"><label>New player <input name="name" maxlength="40" required></label><label>Code <input name="code" value="${randomCode()}" maxlength="40" autocomplete="off" required></label><button class="btn small primary">Add player</button></form>
      <p><button class="btn small" data-backup>Save a backup of everyone’s characters</button></p></details>`;
  view.innerHTML = `<section class="page players">
    <h1>Players</h1>
    <p class="lede small">Build a character step by step, from level 1 to 20. You don’t need to know the rules: pick what sounds fun and the sheet does the maths.</p>
    ${who}
    <p><a class="btn primary" href="#/players/new">Make a character</a> <a class="btn" href="#/players/heroes">Pick an example hero</a> <button class="btn" data-open>Open a file</button> <a class="btn" href="#/players/content">My content</a> <a class="btn" href="#/players/legends">Hall of Legends</a><input type="file" accept=".json,application/json" hidden></p>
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
    if (d.copy) { const c = store.get(d.copy), o = cloud.get(d.copy)?.owner; c.id = newId(); c.name = `${c.name || 'No name'} (copy)`; delete c.legend; if (o === undefined) store.put(c); else store.goOnline(c, o); again(); }
    if (d.save) exportCharacter(store.get(d.save));
    if (d.del) { const c = store.get(d.del); if (confirm(`Delete ${c.name || 'this character'}? This can’t be undone.`)) { store.remove(c.id); again(); } }
    if (d.up) { store.goOnline(store.get(d.up)); again(); }
    if ('allup' in d) { here.forEach(c => store.goOnline(c)); again(); }
    if ('out' in d) {
      b.disabled = true; const left = await signOut(); if (left === null) { b.disabled = false; return; }
      again(left ? `Signed out. ${count(left, 'character')} couldn’t be saved online, so it stays in this browser.` : 'Signed out.');
    }
    if ('backup' in d) {
      const names = Object.fromEntries(me.players.map(p => [p.id, p.name]));
      const o = { format: 'world-book-backup', version: 1, date: new Date().toISOString(), characters: cloud.items().map(it => ({ player: names[it.owner] || '', ...it.data })) };
      download(new Blob([JSON.stringify(o, null, 1)], { type: 'application/json' }), `world-book-backup-${o.date.slice(0, 10)}.json`);
    }
    if (d.see) { b.disabled = true; try { await cloud.viewAs(d.see); } catch (x) { status.textContent = x.message; b.disabled = false; } }
    if (d.drop) {
      const p = me.players.find(x => x.id === Number(d.drop));
      if (confirm(`Remove ${p.name}? Their code stops working, and their own notes, bubbles and bookmarks are deleted.`)) { try { await cloud.removePlayer(p.id); again(`Removed ${p.name}.`, true); } catch (x) { status.textContent = x.message; } }
    }
  });
  root.addEventListener('change', async e => {      // full access is saved at once
    const id = Number(e.target.dataset?.full); if (!id) return; const p = me.players.find(x => x.id === id); e.target.disabled = true;
    try { await cloud.setFull(id, e.target.checked); status.textContent = `${p.name} ${e.target.checked ? 'has full access now: the books, not what’s only for you' : 'sees only the free rules now'}.`; } catch (x) { status.textContent = x.message; e.target.checked = !e.target.checked; } e.target.disabled = false;
  });
  root.addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target), code = String(f.get('code') || '').trim(), btn = e.target.querySelector('button');
    if (e.target.dataset.player) {
      const id = Number(e.target.dataset.player), name = String(f.get('name')).trim(); btn.disabled = true;
      try { await cloud.savePlayer(id, name, code); again(id ? `Saved ${name}.` : `Added ${name}. Their code is ${showCode(code)}.`, true); } catch (x) { status.textContent = x.message; btn.disabled = false; }
      return;
    }
    if (isCode(code) || !cloud.available() || (me && !me.off)) return openCode(site, code, status);
    btn.disabled = true; status.textContent = 'Checking…';
    try { await signIn(code); for (const n of document.querySelectorAll('[data-nav=library], [data-nav=story], [data-nav=mine]')) n.hidden = false; again(`Hello, ${cloud.who().me.name}!`); } catch (x) { status.textContent = x.message; btn.disabled = false; }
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
  const { view, setTitle } = site, packs = store.packs(), me = cloud.who(), dm = me?.me.role === 'dm' && !me.off;
  setTitle('My content');
  const skillSel = (n, i) => `<select name="${n}${i}" aria-label="Skill ${i + 1}"><option value="">Player picks</option>${Object.keys(DATA.skills).map(s => `<option>${s}</option>`).join('')}</select>`;
  const featRow = i => `<div class="own-feat"><label>Level <input name="fl${i}" type="number" min="3" max="20" value="${i < 2 ? 3 : ''}"></label><label>Feature name <input name="fn${i}" maxlength="120"></label><label class="wide">What it does <textarea name="fd${i}" rows="2"></textarea></label></div>`;
  view.innerHTML = `<section class="page players">
    <h1>My content</h1>
    <p class="lede small">Add subclasses and backgrounds from books you own, or your own ideas. They stay in this browser${dm ? ' unless you share them with your players' : ''}: nothing here goes on the public website.</p>
    <p><button class="btn" data-open>Add a content pack file</button><input type="file" accept=".json,application/json" hidden></p>
    <p class="status" role="status"></p>
    ${shared.length ? `<div class="card"><h2>${dm ? 'Shared with your players' : 'From your DM'}</h2><ul class="packs">${shared.map((p, i) => `<li><strong>${esc(p.name)}</strong> <span class="hint">${packSize(p.pack)}</span>${dm ? ` <button class="linklike" data-sget="${i}">Save to a file</button> <button class="linklike danger" data-stop="${i}">Stop sharing</button>` : ''}</li>`).join('')}</ul><p class="hint">Only people signed in with a code can see this.</p></div>` : ''}
    ${packs.length ? `<div class="card"><h2>In this browser</h2><ul class="packs">${packs.map((p, i) => `<li><strong>${esc(p.name)}</strong> <span class="hint">${packSize(p)}</span> ${dm ? `<button class="linklike" data-share="${i}">${shared.some(x => x.id === shareId(p)) ? 'Replace the shared one with this' : 'Share with your players'}</button> ` : ''}<button class="linklike" data-get="${i}">Save to a file</button> <button class="linklike danger" data-del="${i}">Remove</button></li>`).join('')}</ul></div>` : ''}
    <form class="card own" id="ownSub"><h2>Add a subclass</h2>
      <div class="row"><label>Class <select name="cls">${R.classes.map(c => `<option value="${c.slug}">${c.name}</option>`).join('')}</select></label><label>Name <input name="name" required maxlength="80"></label><label>Book and page <input name="book" maxlength="80"></label></div>
      ${[0, 1, 2, 3, 4, 5, 6, 7].map(featRow).join('')}
      <div class="row"><label>Always prepared spells at 3 <input name="s3" placeholder="Bless, Aid"></label>${[5, 7, 9, 13, 17].map(l => `<label>At ${l} <input name="s${l}"></label>`).join('')}</div>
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
    savePack(tidyPack(p)); contentPage(site); say(`Added ${item.name}. It’s in the builder now.`); };
  const toFile = p => download(new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' }), `${p.name}.pack.json`);
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('open' in b.dataset) file.click();
    if (b.dataset.sget) toFile(shared[b.dataset.sget].pack);
    const online = async (f, done) => { b.disabled = true; say('Saving…'); try { await f(); makeRules(); contentPage(site); say(done); } catch (x) { b.disabled = false; say(x.status ? x.message : 'Couldn’t reach the online save. Check your connection and try again.'); } };
    if (b.dataset.share) { const p = packs[b.dataset.share], old = shared.find(x => x.id === shareId(p)); if (!old || confirm(`Your players have ${old.name} with ${packSize(old.pack)}. Replace it with this one, which has ${packSize(p)}?`)) await online(() => cloud.share(shareId(p), p), `Shared ${p.name}. Your players get it when they sign in or open the Players page.`); }
    if (b.dataset.stop) { const p = shared[b.dataset.stop]; if (confirm(`Stop sharing ${p.name}? Characters that use it will need another pick.`)) await online(() => cloud.unshare(p.id), `Stopped sharing ${p.name}.`); }
    if (b.dataset.get) toFile(packs[b.dataset.get]);
    if (b.dataset.del && confirm(`Remove ${packs[b.dataset.del].name}? Characters that use it will need another pick.`)) { write(PACKS, packs.filter((_, i) => i !== Number(b.dataset.del))); makeRules(); contentPage(site); }
  });
  file.addEventListener('change', async () => {
    try { const got = await importFile(file.files[0]); contentPage(site); say('restored' in got ? `Put back ${count(got.restored, 'character')}.` : got.pack ? `Added ${got.pack.name}: ${packSize(got.pack)}.` : `Opened ${got.ch.name}. It’s in your characters.`); } catch (e) { say(e.message); }
    file.value = '';
  });
  const names = v => v.split(',').map(x => x.trim()).filter(Boolean).map(x => SPELLS.find(s => s.n.toLowerCase() === x.toLowerCase())?.n || cap(x));
  root.querySelector('#ownSub').addEventListener('submit', e => {
    e.preventDefault(); const f = new FormData(e.target), g = k => String(f.get(k) || '').trim();
    addTo('subclasses', { name: g('name'), cls: g('cls'), book: g('book'), features: [0, 1, 2, 3, 4, 5, 6, 7].filter(i => g(`fn${i}`)).map(i => ({ n: g(`fn${i}`), l: Number(g(`fl${i}`)) || 3, d: g(`fd${i}`) })), spells: { always: Object.fromEntries([3, 5, 7, 9, 13, 17].map(l => [l, names(g(`s${l}`))])) } });
  });
  root.querySelector('#ownBg').addEventListener('submit', e => {
    e.preventDefault(); const f = new FormData(e.target), g = k => String(f.get(k) || '').trim(), ab = f.getAll('abil');
    if (ab.length && ab.length !== 3) return say('Tick three abilities, or none.');
    addTo('backgrounds', { name: g('name'), book: g('book'), blurb: g('blurb'), skills: [...new Set([g('sk0'), g('sk1')].filter(Boolean))], feat: g('feat'), tools: g('tools'), abil: ab, gear: { text: g('gear'), gp: Number(g('gp')) } });
  });
}
