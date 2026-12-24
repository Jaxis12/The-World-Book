// The Oracle chat: a dock at the bottom of every Astroprisma page. Ask the Oracle (yes/no, open questions, feelings), roll dice
// and make Challenge Rolls, and see what everyone on the voyage asked. Each question is its own saved thing (kind 'a', t 'ask'):
// a public one is seen by everyone on the voyage, a private one only by whoever asked. Without a voyage the log stays on this device.
// Other pages open it with openDock(tab) or window.dispatchEvent(new CustomEvent('ap:dock', { detail: { open: true, tab: 'ask' } })).
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { AP, get, STATS, brief } from './data.js';
import { roll, challenge, fits, ownDice, queueDice, diceLeft, clearDice, randomSince, onDice } from './dice.js';
import { rollChain } from './chain.js';
import { cardFor } from './art.js';
import { currentVoyage, remember, idsOf } from './table.js';
import { voyages, nameOf, seeOf, crewOf, everywhere } from './voyage.js';
import { list as myCrew, one as oneSheet, save as saveSheet } from './crew.js';
import { scarMarks } from './effects.js';

const G = 'astroprisma', KEEP = 150, me = () => cloud.who()?.me.id ?? 0;
/** Legible neon colours a player can appear as. */
export const COLORS = [['#5ce1ff', 'Cyan'], ['#ff5fa8', 'Pink'], ['#6dffb0', 'Mint'], ['#ffd25a', 'Gold'], ['#b98cff', 'Violet'], ['#ff9a4d', 'Orange'], ['#c6ff5c', 'Lime'], ['#ff7070', 'Coral'], ['#86a8ff', 'Blue'], ['#e9e4ff', 'Silver']];
export const DICE = ['d4', 'd6', 'd10', 'd20', 'd66', 'd100', '2d6', '3d6'];

// ------------------------------------------------------------------ pure helpers (tested in tests/test_ap_dock.mjs)
/** The Oracle tables to offer: group 'oracle', one copy of the yes/no table (the one with the full rules wins), yes/no and open questions first. */
export function oracleTables(tables) {
  const all = (tables || []).filter(t => t && t.group === 'oracle' && t.rows?.length), ids = new Set(all.map(t => t.id));
  const rank = t => (t.id === 'oracle-yes-no' || t.id === 'oracle' ? 0 : /words|open/.test(`${t.id} ${t.name}`.toLowerCase()) ? 1 : 2);
  return all.filter(t => !(t.id === 'oracle' && ids.has('oracle-yes-no'))).sort((a, b) => rank(a) - rank(b));
}
/** A short label for an Oracle table: its name without "Oracle:", first letter big. */
export const tableLabel = t => { if (FEEL[t?.id]) return FEEL[t.id].label; const s = String(t?.name || t?.id || '').replace(/^oracle\s*:\s*/i, '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
/** EXO//ANOMALY's feelings: when its Anomaly column roll drops to 0, roll a feeling and ask the Oracle "Do I feel ___?". Asking one here does both. */
const FEEL = { 'anomaly-feelings': { label: 'Feelings (Exo-Anomaly)', note: 'From EXO//ANOMALY: when the end-of-cycle Anomaly column roll drops to 0, roll a feeling instead and ask the Oracle "Do I feel ___?". Asking here rolls the feeling and answers it.' },
  'crew-anomaly-feelings': { label: 'Crew feelings (Exo-Anomaly)', note: 'From EXO//ANOMALY: the same for the Crewmember Anomaly roll (odd cycles, once you have an NPC crewmember): a feeling about your crew, answered by the Oracle.' } };
const flat = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** A rolled row as plain words: { name, text, group, lean }. A row with only text uses it as its name; text that just repeats the
 *  name is dropped; "Group 3 (under "No, but…")." becomes group 3 leaning toward "No, but…". */
export function wordsOf(row) {
  let name = String(row?.name || '').trim(), text = String(row?.text || '').trim();
  if (!name) { name = text; text = ''; }
  const g = text.match(/^group\s+(\d+)\s*\(\s*under\s+["“]?(.+?)["”]?\s*\)\.?$/i);
  if (g) return { name, text: '', group: Number(g[1]), lean: g[2] };
  if (flat(text) === flat(name) || flat(text).replace(/\.+$/, '') === flat(name)) text = '';
  return { name, text, group: 0, lean: '' };
}
/** A free dice text like "2d6+1", "d10 + 2", "3d6-1" or "d66", tidied ("2d6+1"), or '' when it isn't dice. At most 30 dice of up to 1000 sides. */
export function parseDice(text) {
  const t = String(text || '').toLowerCase().replace(/\s+/g, '');
  if (t === 'd66' || t === '1d66') return 'd66';
  if (!/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+)){0,5}$/.test(t) || !/d/.test(t)) return '';
  let n = 0;
  for (const p of t.match(/[+-]?[^+-]+/g)) { const m = p.match(/^[+-]?(\d*)d(\d+)$/); if (!m) continue; const k = m[1] === '' ? 1 : Number(m[1]), s = Number(m[2]); if (k < 1 || s < 2 || s > 1000) return ''; n += k; }
  return n >= 1 && n <= 30 ? t.replace(/^\+/, '') : '';
}
/** Rolls a tidied dice text: { expr, total, dice: [..], mod }. d66 reads its two d6 as tens and units. */
export function rollDice(expr, rng) {
  const r = roll(expr, rng), mod = expr === 'd66' ? 0 : (expr.match(/[+-]\d+(?![d\d])/g) || []).reduce((a, x) => a + Number(x), 0);
  return { expr, total: r.total, dice: r.dice, mod };
}
/** A Challenge Roll the book's way: your d10 + your stat against the Challenge die + theirs; only higher succeeds (a tie fails). */
export function challengeOf(mine, theirs, rng) {
  const r = challenge(Number(mine) || 0, Number(theirs) || 0, 'fail', rng), you = r.a + r.mine, them = r.b + r.theirs;
  return { a: r.a, b: r.b, mine: r.mine, theirs: r.theirs, you, them, win: you > them, tie: you === them };
}
/** The die faces to show for a rolled table step: a d66 shows its two dice. */
export const facesOf = (dice, n) => (/^d66\b/i.test(String(dice || '')) && n >= 11 && n <= 66 ? String(n).split('').map(Number) : [n]);
/** One ask as a journal line. */
export function journalText(a, statName = s => STATS[s] || s) {
  const q = String(a.q || '').trim(), sf = String(a.sf || '').trim();
  if (a.k === 'dice') return `${sf ? `${sf} rolled` : 'Rolled'} ${a.expr}${q ? ` for ${q}` : ''}: ${a.name}.`;
  if (a.k === 'chal') return `${a.who || 'A Spacefarer'} made a ${statName(a.stat) || 'Challenge'} Challenge Roll${q ? ` (${q})` : ''}: ${a.you} against ${a.them}, ${a.win ? 'success' : 'fail'}.`;
  const ans = (a.steps?.length ? a.steps.map(s => s.name) : [a.name]).filter(Boolean).join(', then ');
  const lead = sf ? `${sf} asked the Oracle` : 'Asked the Oracle';
  return q ? `${lead}: "${q}" — ${ans}` : `${lead} — ${ans}`;
}
/** Of a list of asks [{ id, at, own }], the ids of one's own beyond the newest `keep`. */
export const overflow = (asks, keep = KEEP) => { const own = asks.filter(a => a.own).sort((a, b) => (a.at || 0) - (b.at || 0)); return own.slice(0, Math.max(0, own.length - keep)).map(a => a.id); };
/** A colour from a saved ask, only if it's a plain #rrggbb (so nothing else gets into the page's style). */
export const safeColor = (c, fallback = COLORS[0][0]) => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? c : fallback);
/** One press, one question: run(fn) does fn only when nothing is on its way (returns whether it ran); done() lets the next one through. */
export function tapGuard() {
  let busy = false;
  return { get busy() { return busy; }, run(fn) { if (busy) return false; busy = true; try { fn(); } catch (e) { busy = false; throw e; } return true; }, done() { busy = false; } };
}
/** The voyage's Anomaly as words, when the voyage keeps one (a number, a word, or { name | value }). */
export const anomalyText = x => (x === null || x === undefined || x === '' ? '' : typeof x === 'object' ? String(x.name ?? x.value ?? x.n ?? '') : String(x)).slice(0, 60);

// ------------------------------------------------------------------ what the dock remembers
const S = { open: false, tab: 'ask', pick: '', hashV: '', table: '', pub: true, zoom: '', swatch: false, stick: true, logHtml: '', lastId: '', headKey: '', who: '', stat: 'min', path: '', openedAt: 0, posted: '', ownKey: '' };
let el = null, unlisten = null, undice = null, timer = 0, ro = null, hooked = false;
const tap = tapGuard();
const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked: the dock still works */ } },
};
const myColor = () => safeColor(store.get('ap.dockcolor', ''), COLORS[Math.abs(me()) % COLORS.length][0]);
/** This person's chat colour (the hologram over the map uses it too). */
export const dockColor = () => myColor();
const isVoyage = id => !!id && book.get(id)?.d?.g === G && book.get(id)?.d?.t === 'voyage';
const hashVoyage = () => (location.hash.match(/^#\/ap\/v\/([a-z0-9]+)/) || [])[1] || '';
/** Whether the page itself says which voyage it is about (a voyage, a Spacefarer's sheet, a ?v= address): then the dock can't be pointed elsewhere. */
const tiedPage = () => /^#\/ap\/v\/[a-z0-9]+/.test(location.hash) || /[?&]v=[a-z0-9]+/.test(location.hash) || !['', 'new'].includes((location.hash.match(/^#\/ap\/crew\/([a-z0-9]+)/) || [])[1] || '');
/** The voyage the dock writes to: the same one as the rest of the site (currentVoyage), or none, kept on this device, when that
 *  isn't clear or the player picked "No voyage" on a page that isn't about one. */
function vid() {
  if (S.pick === 'none' && !tiedPage()) return '';
  const c = currentVoyage(); return isVoyage(c) ? c : '';
}
/** The person's own Spacefarers aboard a voyage (not dead or retired), and the one they ask as. */
const mySpacefarers = v => (v ? book.all('a').filter(x => x.d?.g === G && x.d.t === 'pc' && (book.get(v) ? idsOf(book.get(v)) : [v]).includes(x.d.v) && x.d.owner === me() && x.d.ch?.id && !['dead', 'retired'].includes(x.d.ch.state)).map(x => x.d.ch) : []);
function asWho(v) { const l = mySpacefarers(v), pick = store.get('ap.dockas', {})[v]; return l.find(c => c.id === pick) || l[0] || null; }
const local = () => (Array.isArray(store.get('ap.docklog', [])) ? store.get('ap.docklog', []) : []);
function asks(v) {
  if (!v) return local().map(a => ({ ...a, own: true, priv: true, owner: me(), local: true })).sort((a, b) => (a.at || 0) - (b.at || 0));
  const ids = book.get(v) ? idsOf(book.get(v)) : [v];      // questions asked before a new captain took the voyage over stay with it
  return book.all('a').filter(x => x.d?.g === G && x.d.t === 'ask' && ids.includes(x.d.v)).map(x => ({ ...x.d, id: x.id, own: book.mine(x), owner: x.owner, priv: x.see === 'none' })).sort((a, b) => (a.at || 0) - (b.at || 0));
}
const seenAt = v => store.get('ap.dockseen', {})[v || '-'] || 0;
const markSeen = v => { const s = store.get('ap.dockseen', {}); s[v || '-'] = Date.now(); store.set('ap.dockseen', s); };
const unread = v => (v ? asks(v).filter(a => !a.own && (a.at || 0) > seenAt(v)).length : 0);

// ------------------------------------------------------------------ the dock
const ICON_DIE = '<svg class="apd-die-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/><circle cx="16" cy="8" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="8" cy="16" r="1.6" fill="currentColor"/><circle cx="16" cy="16" r="1.6" fill="currentColor"/></svg>';
const cardBack = () => AP.art.find(a => a.set === 'card-oracle' && /back/i.test(`${a.id} ${a.name}`));

/** Puts the dock on the page (once; after that it only catches up with the page). Taken away when the address leaves #/ap. */
export function mountDock() {
  if (!/^#\/ap(\/|$)/.test(location.hash)) return unmountDock();
  if (!hooked) {
    hooked = true; S.path = location.hash.split('?')[0];
    // another page: the dock closes (unless something opened it a moment ago), and goes away outside Astroprisma
    window.addEventListener('hashchange', () => {
      if (!/^#\/ap(\/|$)/.test(location.hash)) return unmountDock();
      const p = location.hash.split('?')[0]; if (p !== S.path) { S.path = p; if (S.open && el && Date.now() - S.openedAt > 500) setOpen(false); }
    });
    // Esc closes the open dock from anywhere on the page (inside the dock its own handler does it)
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !S.open || !el || e.defaultPrevented || el.contains(e.target) || document.querySelector('.apd-zoom')) return;
      if (e.target?.closest?.('dialog, [role="dialog"]')) return; setOpen(false);
    });
  }
  const h = hashVoyage(); if (h !== S.hashV) { S.hashV = h; if (h) S.pick = ''; } if (isVoyage(h)) remember(h);
  if (!el || !el.isConnected) build();
  draw();
}
/** Opens the dock on a tab ('ask' or 'dice') and puts the cursor in its box. */
export function openDock(tab = 'ask') {
  if (!el || !el.isConnected) { if (!/^#\/ap(\/|$)/.test(location.hash)) return; mountDock(); }
  if (tab === 'ask' || tab === 'dice') S.tab = tab; S.openedAt = Date.now(); setOpen(true);
}
export function closeDock() { if (el) setOpen(false); }
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('ap:dock', e => { const x = e.detail || {}; if (x.open === false) closeDock(); else openDock(x.tab || 'ask'); });

// ------------------------------------------------------------------ alerts on every page: a fight on, a scar to roll, the helm
// voyage.js everywhere() also brings the fight's Health, gifts and the cycle's catch-up to this person's sheets on any page.
let alertEl = null, alertAt = 0, alertKey = '', alertBusy = false;
const ALERT_SEEN = 'ap.alertseen', ALERT_HUSH = 'ap.alerthush';
function alerts(force = false) {
  if (!force && Date.now() - alertAt < 2500) return; alertAt = Date.now(); let list = [];
  try { list = everywhere() || []; } catch (e) { console.warn('Astroprisma alerts:', e); }
  // × hides that alert, and every other alert of the same voyage for 12 hours (a voyage left behind doesn't keep coming back)
  const seen = store.get(ALERT_SEEN, []), hushed = store.get(ALERT_HUSH, {}), shown = list.filter(a => !seen.includes(a.key) && !(a.vid && Date.now() - (Number(hushed[a.vid]) || 0) < 12 * 3600e3)); alertBusy = list.some(a => a.bad);
  const k = shown.map(a => `${a.key}|${a.text}`).join(','); if (k === alertKey && (alertEl?.isConnected || !shown.length)) return; alertKey = k;
  if (!shown.length) { alertEl?.remove(); alertEl = null; return; }
  if (!alertEl || !alertEl.isConnected) { alertEl = document.createElement('div'); alertEl.className = 'ap-alerts'; alertEl.setAttribute('role', 'status'); alertEl.setAttribute('aria-live', 'polite'); document.body.prepend(alertEl);
    alertEl.addEventListener('click', e => { const b = e.target.closest('[data-alertx]'); if (b) { store.set(ALERT_SEEN, [...store.get(ALERT_SEEN, []), b.dataset.alertx].slice(-60)); if (b.dataset.alertv) { const h = store.get(ALERT_HUSH, {}); h[b.dataset.alertv] = Date.now(); store.set(ALERT_HUSH, Object.fromEntries(Object.entries(h).sort((x, y) => y[1] - x[1]).slice(0, 30))); } alertKey = ''; alerts(true); } }); }
  alertEl.innerHTML = shown.slice(0, 3).map(a => `<p class="ap-alert ${a.bad ? 'bad' : ''}"><span>${esc(a.text)}</span> <a class="btn small ${a.bad ? 'primary' : ''}" href="${esc(a.href)}">${esc(a.go || 'Open it')}</a><button type="button" class="ap-alert-x" data-alertx="${esc(a.key)}" ${a.vid ? `data-alertv="${esc(a.vid)}"` : ''} aria-label="Hide this">×</button></p>`).join('');
}
function unmountDock() {
  alertEl?.remove(); alertEl = null; alertKey = '';
  unzoom(); if (el) el.remove(); el = null; unlisten?.(); unlisten = null; undice?.(); undice = null; clearInterval(timer); timer = 0; ro?.disconnect(); ro = null;
  document.body?.classList.remove('apd-on', 'apd-open'); document.body?.style.removeProperty('--apd-h'); S.logHtml = ''; S.headKey = '';
}
function build() {
  S.table = store.get('ap.docktable', 'oracle-yes-no'); S.pub = store.get('ap.dockpublic', true) !== false; S.open = false; S.logHtml = ''; S.headKey = '';
  el = document.createElement('div'); el.id = 'ap-dock'; el.className = 'apd';
  el.innerHTML = `<button type="button" class="apd-bar" data-toggle aria-expanded="false" aria-controls="apd-panel">
      <span class="apd-bar-l">${cardBack() ? `<img class="apd-back" src="${cardBack().pic}" alt="" width="18" height="25">` : ''}<b>Ask the Oracle</b>${ICON_DIE}<span class="apd-bar-v"></span></span>
      <span class="apd-bar-r"><span class="apd-unread" hidden></span><span class="apd-chev" aria-hidden="true">▴</span></span></button>
    <section id="apd-panel" class="apd-panel" aria-label="The Oracle and dice" hidden>
      <header class="apd-head"></header>
      <ol class="apd-log" aria-live="polite" aria-label="Questions and rolls"></ol>
      <div class="apd-own"></div>
      <div class="apd-compose"></div>
    </section>`;
  document.body.append(el); document.body.classList.add('apd-on');
  el.addEventListener('click', onClick); el.addEventListener('change', onChange); el.addEventListener('submit', onSubmit); el.addEventListener('keydown', onKey);
  el.querySelector('.apd-log').addEventListener('scroll', e => { const l = e.target; S.stick = l.scrollHeight - l.scrollTop - l.clientHeight < 60; });
  unlisten = book.listen(() => { if (el?.isConnected) { draw(); alerts(); } });
  undice = onDice(() => { if (el?.isConnected) drawOwn(); });
  // a fight going on anywhere this person is aboard: look for news every 4 s, else every 10 s (the voyage page has its own, faster beat)
  timer = setInterval(() => { if (document.visibilityState === 'hidden' || !el?.isConnected) return; if (vid() || alertBusy) book.fresh?.(S.open || alertBusy ? 4000 : 10000); alerts(); }, 4000);
  setTimeout(() => alerts(true), 300);
  if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(pad); ro.observe(el); } else window.addEventListener('resize', pad);
  drawCompose(); pad();
}
/** The page gets room at the bottom for the dock, so it never covers the last of the page. */
function pad() { if (el?.isConnected) document.body.style.setProperty('--apd-h', `${Math.ceil(el.getBoundingClientRect().height)}px`); }
function setOpen(open) {
  S.open = open; el.classList.toggle('open', open); document.body.classList.toggle('apd-open', open);
  el.querySelector('.apd-bar').setAttribute('aria-expanded', String(open)); el.querySelector('.apd-panel').hidden = !open;
  if (open) { S.stick = true; S.openedAt = Date.now(); drawCompose(); draw(); markSeen(vid()); drawBar(); const l = el.querySelector('.apd-log'); l.scrollTop = l.scrollHeight; setTimeout(() => el?.querySelector('[data-q]')?.focus(), 30); } else { S.swatch = false; unzoom(); }
  pad();
}
function draw() { if (!el) return; if (vid() !== S.composeV || JSON.stringify(mySpacefarers(vid()).map(c => [c.id, c.name])) !== S.asKey) drawCompose(); drawHead(); drawLog(); drawBar(); }
function drawBar() {
  const v = vid(), n = S.open ? 0 : unread(v), u = el.querySelector('.apd-unread');
  u.hidden = !n; u.textContent = n > 9 ? '9+' : String(n); u.setAttribute('aria-label', `${n} new from the crew`);
  el.querySelector('.apd-bar-v').textContent = v ? `· ${book.get(v)?.d?.name || 'A voyage'}` : '· private';
}
function drawHead() {
  const v = vid(), list = voyages().sort((a, b) => (b.changed || 0) - (a.changed || 0)), col = myColor(), tied = tiedPage();
  const vname = v ? book.get(v)?.d?.name || 'A voyage' : '', an = v ? anomalyText(book.get(v)?.d?.anomaly) : '';
  document.documentElement.style.setProperty('--ap-me', col);      // the hologram over the map reads it
  const key = JSON.stringify([v, tied, an, list.map(x => [x.id, x.d.name]), col, S.tab, S.swatch]); if (key === S.headKey) return; S.headKey = key;
  // on a page about one voyage the dock asks there; elsewhere the player can pick (which the rest of the site follows too)
  const where = tied || !list.length ? `<span class="apd-onv">${v ? `Asking on: <b>${esc(vname)}</b>` : 'Not on a voyage'}</span>`
    : `<label class="apd-onv">Asking on: <select data-voy aria-label="Which voyage your questions go to"><option value="none" ${v ? '' : 'selected'}>No voyage (only on this device)</option>${list.map(x => `<option value="${x.id}" ${x.id === v ? 'selected' : ''}>${esc(x.d.name || 'A voyage')}</option>`).join('')}</select></label>`;
  el.querySelector('.apd-head').innerHTML = `<div class="apd-tabs" role="tablist">${[['ask', 'Oracle'], ['dice', 'Dice']].map(([k, n]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${S.tab === k}" class="${S.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="apd-voy">${where}${an ? `<span class="apd-anom">Anomaly: <b>${esc(an)}</b></span>` : ''}
      <small class="apd-where${v ? '' : ' solo'}">${v ? 'Public ones are seen by the whole crew.' : 'Your questions stay private, on this device only.'}</small></div>
    <div class="apd-me"><button type="button" class="apd-swatch-btn" data-swatch aria-expanded="${S.swatch}" title="Your colour" aria-label="Your colour: ${esc(COLORS.find(c => c[0] === col)?.[1] || 'custom')}"><span style="background:${col}"></span></button>
      ${S.swatch ? `<div class="apd-swatches" role="radiogroup" aria-label="Pick your colour">${COLORS.map(([c, n]) => `<button type="button" role="radio" aria-checked="${c === col}" data-color="${c}" title="${n}" aria-label="${n}" style="--c:${c}"></button>`).join('')}</div>` : ''}
      <button type="button" class="apd-x" data-toggle aria-label="Collapse the Oracle (Esc)" title="Collapse (Esc)">▾</button></div>`;
}
const dieChip = n => `<span class="apd-die">${esc(String(n))}</span>`;
const whoName = a => (a.own ? 'You' : (s => s.charAt(0).toUpperCase() + s.slice(1))(nameOf(a.owner ?? a.by)));
/** Who asked: the Spacefarer when one was picked (with the player beside it), else the player. */
const whoHtml = a => (a.sf ? `<b>${esc(a.sf)}</b><small class="apd-by">${esc(a.own ? 'you' : nameOf(a.owner ?? a.by))}</small>` : `<b>${esc(whoName(a))}</b>`);
function msgHtml(a, v, done) {
  const c = safeColor(a.color), t = a.at ? new Date(a.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  let body = '';
  if (a.k === 'dice') body = `<div class="apd-ans"><div class="apd-res"><span class="apd-meta">${esc(a.expr)} ${(a.dice || []).map(dieChip).join('')}${a.mod ? ` <span class="apd-mod">${a.mod > 0 ? '+' : '−'}${Math.abs(a.mod)}</span>` : ''}</span><strong>${esc(a.name)}</strong></div></div>`;
  else if (a.k === 'chal') body = `<div class="apd-ans ${a.win ? 'win' : 'fail'}"><div class="apd-res"><span class="apd-meta">Challenge Roll${a.who ? ` · ${esc(a.who)}` : ''} · ${esc(STATS[a.stat] || 'a stat')}</span><strong>${a.win ? 'Success' : 'Fail'}</strong>
      <small>Your die ${dieChip(a.a)} + ${esc(String(a.mine))} = <b>${esc(String(a.you))}</b> against the Challenge die ${dieChip(a.b)} + ${esc(String(a.theirs))} = <b>${esc(String(a.them))}</b>${a.tie ? '. A tie fails the roller.' : ''}</small></div></div>`;
  else body = `<div class="apd-ans">${(a.steps?.length ? a.steps : [{ table: a.table, n: a.roll, name: a.name, text: a.text }]).map(s => {
    const card = s.card && AP.art.find(x => x.id === s.card), tn = get('tables', s.table) ? tableLabel(get('tables', s.table)) : s.tname || 'Oracle';
    return `<div class="apd-step">${card ? `<button type="button" class="apd-card" data-card="${esc(card.id)}" aria-label="Show the ${esc(card.name)} card bigger" title="Fan card by ${esc(card.credit || 'a fan')}"><img src="${card.pic}" alt="" width="56" height="78" loading="lazy"></button>` : ''}
      <div class="apd-res"><span class="apd-meta">${esc(tn)} ${facesOf(s.dice || get('tables', s.table)?.dice, s.n).map(dieChip).join('')}</span><strong>${esc(s.name || '?')}</strong>${s.text ? `<small>${esc(s.text)}</small>` : ''}${s.lean ? `<small class="apd-lean">Leans toward “${esc(s.lean)}” (group ${esc(String(s.group))} of the words)</small>` : ''}</div></div>`;
  }).join('')}</div>`;
  const acts = [v && !a.local ? `<button type="button" data-journal="${esc(a.id)}" ${done ? 'disabled' : ''}>${done ? 'In the journal ✓' : 'Add to journal'}</button>` : '', a.own ? `<button type="button" data-del="${esc(a.id)}">Delete</button>` : ''].join('');
  return `<li class="apd-msg${a.own ? ' mine' : ''}${a.priv && !a.local ? ' priv' : ''}" style="--c:${c}" data-id="${esc(a.id)}">
    <div class="apd-who">${whoHtml(a)}<small>${a.c ? `Cycle ${esc(String(a.c))} · ` : ''}${esc(t)}${a.priv && !a.local ? ' · <span class="apd-lock">private</span>' : ''}</small></div>
    ${a.q ? `<p class="apd-q">“${esc(a.q)}”</p>` : ''}${body}${acts ? `<div class="apd-acts">${acts}</div>` : ''}</li>`;
}
function drawLog() {
  const v = vid(), list = asks(v), done = new Set(store.get('ap.dockjournal', [])), log = el.querySelector('.apd-log');
  const html = list.map(a => msgHtml(a, v, done.has(a.id))).join('') || `<li class="apd-empty">${v ? 'Nothing asked on this voyage yet. Type a question below and ask: the answer appears right here.' : 'Type a question below and ask the Oracle. Without a voyage, the questions stay on this device.'}</li>`;
  if (html !== S.logHtml) { const last = list[list.length - 1]?.id || '', fresh = !!S.logHtml && last && last !== S.lastId; S.logHtml = html; S.lastId = last; const top = log.scrollTop; log.innerHTML = html; if (fresh) log.lastElementChild?.classList.add('new'); if (S.stick) log.scrollTop = log.scrollHeight; else log.scrollTop = top; }
  if (S.open) markSeen(v);
}
function crewChoices() {
  const v = book.get(vid()), seen = new Set(), out = [];
  // the living only, and with a voyage open only those aboard it (not a character from another voyage)
  const ids = v ? new Set(idsOf(v)) : null;
  for (const c of [...(v ? crewOf(v) : []), ...myCrew().filter(c2 => !ids || ids.has(c2.voyage))]) if (c?.id && !seen.has(c.id) && (c.state || 'alive') === 'alive') { seen.add(c.id); out.push(c); }
  return out;
}
function drawCompose() {
  if (!el) return; const box = el.querySelector('.apd-compose'), tabs = oracleTables(AP.tables), pick = tabs.find(t => t.id === S.table) || tabs[0];
  const kept = box.dataset.tab === S.tab ? Object.fromEntries(['q', 'free', 'mine', 'theirs'].map(k => [k, box.querySelector(`[data-${k}]`)?.value])) : {}; box.dataset.tab = S.tab; S.composeV = vid();
  const sfs = mySpacefarers(vid()), as = asWho(vid()); S.asKey = JSON.stringify(sfs.map(c => [c.id, c.name]));
  const asBox = sfs.length > 1 ? `<label class="apd-as"><span class="sr-only">Asking as</span><select data-as aria-label="Which of your Spacefarers asks">${sfs.map(c => `<option value="${esc(c.id)}" ${c.id === as?.id ? 'selected' : ''}>${esc(c.name || 'A Spacefarer')}</option>`).join('')}</select></label>`
    : sfs.length ? `<span class="apd-as">as <b>${esc(as.name || 'your Spacefarer')}</b></span>` : '';
  const pub = !vid() ? '' : `${asBox}<div class="apd-pub" role="radiogroup" aria-label="Who sees it"><button type="button" role="radio" data-pub="1" aria-checked="${S.pub}" class="${S.pub ? 'on' : ''}">Public</button><button type="button" role="radio" data-pub="0" aria-checked="${!S.pub}" class="${S.pub ? '' : 'on'}">Private</button></div>`;
  if (S.tab === 'ask') {
    box.innerHTML = `<div class="apd-kinds" role="radiogroup" aria-label="Which Oracle">${tabs.map(t => `<button type="button" role="radio" data-table="${t.id}" aria-checked="${t === pick}" class="${t === pick ? 'on' : ''}">${esc(tableLabel(t))}</button>`).join('')}</div>
      ${FEEL[pick?.id] || pick?.note ? `<p class="apd-hint apd-note" title="${esc(brief(FEEL[pick.id]?.note || pick.note, 500))}">${esc(brief(FEEL[pick.id]?.note || pick.note, 500))}</p>` : ''}
      <form class="apd-row" data-form="ask"><input data-q maxlength="300" autocomplete="off" placeholder="${pick && /words|open/i.test(pick.id + pick.name) ? 'What do you want to know? (optional)' : 'Your yes-or-no question (optional)'}" aria-label="Your question">${pub}<button class="btn primary apd-go">Ask</button></form>`;
  } else {
    const crew = crewChoices(), sel = crew.find(c => c.id === S.who), statVal = sel ? sel.stats?.[S.stat] ?? 0 : null;
    box.innerHTML = `<form class="apd-row" data-form="for"><input data-q maxlength="200" autocomplete="off" placeholder="What’s the roll for? (optional)" aria-label="What the roll is for">${pub}</form>
      <div class="apd-dice">${DICE.map(d => `<button type="button" class="apd-dbtn" data-roll="${d}">${d}</button>`).join('')}
        <form class="apd-free" data-form="free"><input data-free placeholder="2d6+1" aria-label="Any dice, like 2d6+1" autocomplete="off" maxlength="30"><button class="btn small">Roll</button></form></div>
      <form class="apd-chal" data-form="chal"><b>Challenge Roll</b>
        <label>Who <select data-who><option value="">Type a stat</option>${crew.map(c => `<option value="${esc(c.id)}" ${c.id === S.who ? 'selected' : ''}>${esc(c.name || 'A Spacefarer')}</option>`).join('')}</select></label>
        <label>Stat <select data-stat>${Object.entries(STATS).map(([k, n]) => `<option value="${k}" ${k === S.stat ? 'selected' : ''}>${esc(n)}${sel ? ` ${sel.stats?.[k] ?? 0}` : ''}</option>`).join('')}</select></label>
        ${sel ? `<span class="apd-statval">+${esc(String(statVal))}</span><label title="A bonus or penalty the situation gives (a faction’s own bonus, an Anomaly, a skill)">Bonus <input type="number" data-bonus value="0" min="-9" max="9" aria-label="Bonus or penalty"></label>` : '<label>Yours <input type="number" data-mine value="0" min="-9" max="20" aria-label="Your stat"></label>'}
        <label title="The opponent's stat; 0 against the environment or when nobody opposes you">Against <input type="number" data-theirs value="0" min="-9" max="20" aria-label="The opponent's stat (0 if nobody)"></label>
        <button class="btn primary small" title="Your d10 + your stat against the Challenge die (a d10) + theirs. Only higher succeeds.">Roll</button><small class="apd-hint">Only higher succeeds; a tie fails.</small></form>`;
  }
  for (const [k, v] of Object.entries(kept)) { const f = box.querySelector(`[data-${k}]`); if (f && v !== undefined) f.value = v; }
  if (tap.busy) busy(true); S.ownKey = ''; drawOwn();
}
/** "I roll my own dice": the tick (on the Dice tab, or anywhere once it's on), the box for the numbers rolled, and what's left. */
function drawOwn() {
  if (!el) return; const box = el.querySelector('.apd-own'), on = ownDice(), key = JSON.stringify([on, S.tab]);
  if (key !== S.ownKey) {
    S.ownKey = key; const typed = box.querySelector('[data-mydice]')?.value || '';
    box.hidden = !on && S.tab !== 'dice';
    box.innerHTML = `<label class="apd-tick"><input type="checkbox" data-owndice ${on ? 'checked' : ''}> I roll my own dice</label>
      ${on ? `<form class="apd-mydice" data-form="mydice"><label>My dice <input data-mydice inputmode="numeric" autocomplete="off" maxlength="80" placeholder="4 7" aria-describedby="apd-left"></label><button class="btn small">Use</button></form>
      <span class="apd-left" id="apd-left" aria-live="polite"></span><button type="button" class="apd-clear" data-cleardice>Clear</button>` : ''}`;
    const f = box.querySelector('[data-mydice]'); if (f) f.value = typed;
  }
  const left = on ? diceLeft() : [], st = box.querySelector('.apd-left'), clr = box.querySelector('[data-cleardice]');
  if (st) st.innerHTML = `${left.length ? `Next: ${left.slice(0, 12).map(dieChip).join('')}${left.length > 12 ? ` +${left.length - 12}` : ''}` : 'Type the numbers you rolled, then press any roll button.'}${randomSince() ? ` <b class="apd-rnd">Rolled for you: no typed dice left.</b>` : ''}`;
  if (clr) clr.disabled = !left.length;
}
function takeTyped() {
  const f = el?.querySelector('[data-mydice]'); if (!f || !f.value.trim()) return;
  const n = queueDice(f.value); f.value = '';
  if (!n) { f.setCustomValidity('Numbers like 4 7 or 3, 10'); f.reportValidity(); setTimeout(() => f.setCustomValidity(''), 1500); }
}
/** Ask, Roll and the dice buttons wait while a question is on its way, so a double tap can't ask twice. */
function busy(on) {      // aria-disabled, not disabled: a pressed button keeps the keyboard focus (the guard is what stops the second tap)
  el?.querySelectorAll('.apd-compose button:not([type="button"]), .apd-compose [data-roll]').forEach(b => b.setAttribute('aria-disabled', String(on)));
  el?.querySelector('.apd-compose')?.setAttribute('aria-busy', String(on));
}
function send(fn) {
  const t0 = Date.now();
  const ran = tap.run(() => { S.posted = ''; busy(true); fn(); });
  if (!ran) return;
  if (!S.posted) { tap.done(); busy(false); return; }        // nothing was asked (a bad dice text)
  const id = S.posted, tick = () => {
    if (!el) return tap.done(); const it = book.get(id), age = Date.now() - t0;
    if (age >= 600 && (!it || !it.dirty || age > 4000)) { tap.done(); busy(false); } else setTimeout(tick, 200);
  };
  setTimeout(tick, 200);
}

// ------------------------------------------------------------------ doing things
function post(d) {
  const id = vid(), v = book.get(id), at = Date.now(), sf = v ? asWho(id) : null;
  const full = { g: G, t: 'ask', v: id || '', color: myColor(), by: me(), at, c: v?.d?.cycle || 0, ...(sf ? { sf: String(sf.name || 'A Spacefarer').slice(0, 60), sfid: sf.id } : {}), ...d };
  if (!v) { const l = local(); l.push({ ...full, id: newId() }); store.set('ap.docklog', l.slice(-KEEP)); S.posted = 'here'; }
  else {
    const nid = newId(); S.posted = nid;
    book.put({ id: nid, kind: 'a', see: S.pub ? seeOf(v) : 'none', d: full }, { undo: false });
    const extra = overflow(asks(id)); if (extra.length) book.remove(extra, { undo: false });
  }
  S.stick = true; const q = el.querySelector('[data-q]'); if (q) q.value = ''; drawLog();
}
function ask() {
  const t = oracleTables(AP.tables).find(x => x.id === S.table) || oracleTables(AP.tables)[0]; if (!t) return;
  const steps = rollChain(t.id).map(s => {
    // a chain that ends on the short yes/no copy reads from the full one (the same d6)
    const full = s.table === 'oracle' && get('tables', 'oracle-yes-no'), at = full ? full.rows.findIndex(r => fits(r.roll, s.n)) : -1; if (at >= 0) s = { ...s, table: full.id, at };
    const tb = get('tables', s.table), row = tb?.rows?.[s.at], w = wordsOf(row), card = row && cardFor({ table: tb.id, roll: String(row.roll) });
    return { table: s.table, tname: tableLabel(tb), n: s.n, dice: tb?.dice || '', ...w, ...(card ? { card: card.id } : {}) };
  });
  if (!steps.length) return; let q = el.querySelector('[data-q]')?.value.trim().slice(0, 300) || '';
  if (FEEL[t.id] && get('tables', 'oracle-yes-no')) {      // a feeling: ask the yes/no Oracle "Do I feel ___?" straight away
    const yn = get('tables', 'oracle-yes-no'), s = rollChain(yn.id)[0], row = s && yn.rows[s.at];
    if (!q) q = `Do I feel ${steps[0].name.toLowerCase()}?`;
    if (row && !steps.some(x => x.table === yn.id)) steps.push({ table: yn.id, tname: tableLabel(yn), n: s.n, dice: yn.dice || '', ...wordsOf(row) });      // the book's rows chain into it already
  }
  post({ k: 'oracle', q, table: t.id, roll: steps[0].n, name: steps[0].name, text: steps[0].text, steps });
}
function rollFree(text) {
  const expr = parseDice(text); const box = el.querySelector('[data-free]');
  if (!expr) { if (box) { box.setCustomValidity('Dice like d6, 2d6+1 or d66'); box.reportValidity(); setTimeout(() => box.setCustomValidity(''), 1500); } return; }
  const r = rollDice(expr), q = el.querySelector('[data-q]')?.value.trim().slice(0, 200) || '';
  post({ k: 'dice', q, expr, name: String(r.total), dice: r.dice, mod: r.mod }); if (box && box.value) box.value = '';
}
function rollChal() {
  const crew = crewChoices(), c = crew.find(x => x.id === S.who), stat = S.stat;
  const bonus = c ? Math.max(-9, Math.min(9, Number(el.querySelector('[data-bonus]')?.value) || 0)) : 0, mine = (c ? Number(c.stats?.[stat]) || 0 : Number(el.querySelector('[data-mine]')?.value) || 0) + bonus, theirs = Number(el.querySelector('[data-theirs]')?.value) || 0;
  const r = challengeOf(mine, theirs); let q = el.querySelector('[data-q]')?.value.trim().slice(0, 200) || ''; if (bonus) q = `${q}${q ? '; ' : ''}${bonus > 0 ? '+' : ''}${bonus} for the situation`.slice(0, 200);
  // a Lingering Wound (an Abyssal Scar): a lost Challenge Roll costs 1 Health, on the roller's own sheet
  const own = c && oneSheet(c.id), hurt = !r.win && own && own.owner === me() && scarMarks(own).wound && (own.hp ?? 20) > 0;
  if (hurt) { saveSheet({ ...own, hp: Math.max(0, (Number(own.hp ?? 20) || 0) - 1) }, own.owner); q = `${q}${q ? '; ' : ''}Lingering Wound: 1 damage`.slice(0, 200); }
  post({ k: 'chal', q, stat, who: c?.name || '', ...r, name: r.win ? 'Success' : 'Fail' });
}
function toJournal(id) {
  const v = book.get(vid()), a = asks(v?.id).find(x => x.id === id); if (!v || !a) return;
  book.put({ id: newId(), kind: 'a', see: seeOf(v), d: { g: G, t: 'note', v: v.id, text: journalText({ ...a, who: a.who || (a.owner === me() ? cloud.who()?.me.name : nameOf(a.owner)) }).slice(0, 600), c: v.d.cycle || 0 } });
  const done = store.get('ap.dockjournal', []); done.push(id); store.set('ap.dockjournal', done.slice(-500)); S.logHtml = ''; drawLog();
}
function del(id) {
  if (!vid()) store.set('ap.docklog', local().filter(a => a.id !== id)); else { const it = book.get(id); if (it && book.mine(it)) book.remove(id, { undo: false }); }
  S.logHtml = ''; drawLog();
}
/** A fan card, big, over the whole page (on the body: the dock's own box would hold it in). Any click or Esc closes it. */
function zoom(id) {
  unzoom(); const a = AP.art.find(x => x.id === id); if (!a) return; S.zoom = id;
  const z = document.createElement('div'); z.className = 'apd-zoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', a.name);
  z.innerHTML = `<figure><img src="${a.pic}" width="${a.w}" height="${a.h}" alt="${esc(a.name)} card"><figcaption>Fan card by ${esc(a.credit || 'a fan')}</figcaption></figure><button type="button" class="btn small">Close</button>`;
  const back = document.activeElement, close = () => { unzoom(); back?.focus?.(); };
  z.addEventListener('click', close); z.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  document.body.append(z); z.querySelector('button').focus();
}
function unzoom() { document.querySelectorAll('.apd-zoom').forEach(z => z.remove()); S.zoom = ''; }

function onClick(e) {
  const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
  if (x.toggle !== undefined) return setOpen(!S.open);
  if (x.tab) { S.tab = x.tab; S.headKey = ''; drawHead(); drawCompose(); el.querySelector('[data-q], [data-free]')?.focus(); return; }
  if (x.swatch !== undefined) { S.swatch = !S.swatch; S.headKey = ''; drawHead(); if (S.swatch) el.querySelector('[data-color][aria-checked="true"]')?.focus(); return; }
  if (x.color) { store.set('ap.dockcolor', safeColor(x.color)); S.swatch = false; S.headKey = ''; drawHead(); el.querySelector('[data-swatch]')?.focus(); return; }
  if (x.table) { S.table = x.table; store.set('ap.docktable', x.table); const q = el.querySelector('[data-q]')?.value || ''; drawCompose(); const box = el.querySelector('[data-q]'); if (box) { box.value = q; box.focus(); } return; }
  if (x.pub !== undefined) { S.pub = x.pub === '1'; store.set('ap.dockpublic', S.pub); el.querySelectorAll('[data-pub]').forEach(p => { const on = (p.dataset.pub === '1') === S.pub; p.classList.toggle('on', on); p.setAttribute('aria-checked', String(on)); }); return; }
  if (x.roll) return send(() => rollFree(x.roll));
  if (x.cleardice !== undefined) { clearDice(); el.querySelector('[data-mydice]')?.focus(); return; }
  if (x.card) return zoom(x.card);
  if (x.journal) return toJournal(x.journal);
  if (x.del) return del(x.del);
}
function onChange(e) {
  const x = e.target.dataset;
  if (x.voy !== undefined) { S.pick = e.target.value || 'none'; if (isVoyage(S.pick)) remember(S.pick); S.headKey = ''; S.logHtml = ''; S.stick = true; draw(); drawCompose(); }
  if (x.who !== undefined) { S.who = e.target.value; drawCompose(); }
  if (x.as !== undefined) { const m = store.get('ap.dockas', {}); m[vid()] = e.target.value; store.set('ap.dockas', m); }
  if (x.owndice !== undefined) { ownDice(e.target.checked); S.ownKey = ''; drawOwn(); el.querySelector(e.target.checked ? '[data-mydice]' : '[data-owndice]')?.focus(); }
  if (x.mydice !== undefined) takeTyped();      // typed, then a roll button pressed: the numbers are in before the roll
  if (x.stat !== undefined) { S.stat = e.target.value; drawCompose(); }
}
function onSubmit(e) {
  e.preventDefault(); const f = e.target.dataset.form;
  if (f === 'mydice') { takeTyped(); el.querySelector('[data-mydice]')?.focus(); return; }
  if (f === 'ask') send(ask); else if (f === 'free') send(() => rollFree(el.querySelector('[data-free]')?.value)); else if (f === 'chal') send(rollChal);
}
function onKey(e) {
  if (e.key !== 'Escape') return;
  if (S.swatch) { S.swatch = false; S.headKey = ''; drawHead(); el.querySelector('[data-swatch]')?.focus(); } else if (S.open) { setOpen(false); el.querySelector('.apd-bar').focus(); }
  e.stopPropagation();
}
