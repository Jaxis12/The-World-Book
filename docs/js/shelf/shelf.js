// The shelf: the first page. Pick a World Book, and sign in with a code.  #/
import { esc } from '../shared/text.js';
import { cloud } from '../shared/cloud.js';
import { view, setTitle, $ } from '../shared/page.js';
import { BOOKS, mayOpen, wordOf } from './books.js';
import { access } from './access.js';
import { emperor, setEmperor } from '../shared/emperor.js';

let cur = 0, open = -1, camps = null, touch = false, drawn = 0, campsOf = {};
const world = () => BOOKS[0].world(), who = () => cloud.who(), inside = () => !!who() && !who().off;

export function shelfPage(said = '') {
  setTitle(''); open = -1; const now = ++drawn, me = who();
  view.innerHTML = `<div class="sh-page">
    <header class="sh-top"><h1>Pick a World Book</h1>${!cloud.available() ? '' : inside() ? `<details class="sh-me"><summary>${me.me.role === 'dm' ? 'Signed in as the DM' : `Signed in as ${esc(me.me.name)}`}</summary><div>
        ${me.me.role === 'dm' ? '<button type="button" data-do="access">Players and access</button>' : ''}<a href="#/campaigns">Campaigns</a><a href="#/characters">Your characters</a>${me.me.role === 'dm' ? `<label title="Lays out the live table and the campaign pages for a very wide screen. Other screens stay as they are."><input type="checkbox" role="switch" data-emperor ${emperor() ? 'checked' : ''}> God emperor mode</label>` : ''}<button type="button" data-do="out">Sign out</button></div></details>`
    : `<form class="sh-in"><label for="shCode">Your code</label><input id="shCode" name="code" autocomplete="off" autocapitalize="off" spellcheck="false" required><button class="sh-btn go">Sign in</button></form>`}</header>
    <p class="sh-said" role="status">${esc(said) || (me?.off ? `The code for ${esc(me.me.name)} stopped working. Ask your DM for a new one. Your characters are safe in this browser.` : '')}</p>
    <div class="sh-books">${BOOKS.map(cell).join('')}</div>
    <div class="sh-foot"><div><h2></h2><p></p></div><div class="sh-acts"></div></div></div>`;
  const root = view.firstElementChild; root.addEventListener('click', press); root.addEventListener('submit', signIn); root.addEventListener('change', e => { if ('emperor' in e.target.dataset) { setEmperor(e.target.checked); say(e.target.checked ? `God emperor mode is on.${innerWidth < 2400 ? ' You’ll see it on your wide screen.' : ''}` : 'God emperor mode is off.'); } });
  root.addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; });
  root.addEventListener('pointerover', e => { const c = e.target.closest('.sh-cell'); if (c && e.pointerType === 'mouse' && open < 0) pick(+c.dataset.b); });
  root.addEventListener('focusin', e => { const c = e.target.closest('.sh-book'); if (c && !touch) pick(+c.parentNode.dataset.b); });
  campsOf = {}; camps = null; mark(); load(cur, now);
  BOOKS.forEach((b, i) => { if (b.coverPic && mayOpen(b, me) && inside()) b.coverPic().then(pic => { const f = now === drawn && pic && $(`.sh-cell[data-b="${i}"] .sh-front`, root); if (f) { f.querySelector('svg')?.remove(); f.classList.add('has-pic'); f.insertAdjacentHTML('afterbegin', `<img class="sh-pic" src="${pic}" alt="">`); } }).catch(() => {}); });
}
/** The campaigns in book i (for Astroprisma, its voyages), once. Also gets the book's files, so that it opens at once. */
function load(i, now = drawn) {
  const b = BOOKS[i]; if (b.dark || i in campsOf) return; campsOf[i] = null; const root = view.firstElementChild;
  const list = mayOpen(b, who()) && (inside() || !cloud.available()) ? b.world().then(w => w.campaigns()).catch(() => []) : b.locked ? Promise.resolve([]) : b.world().then(() => []).catch(() => []);
  list.then(l => { if (now !== drawn || !root?.isConnected) return; campsOf[i] = l.filter(c => !c.over); const f = $(`.sh-cell[data-b="${i}"] .sh-leaf`, root); if (f) f.innerHTML = leaf(i); if (i === cur) { camps = campsOf[i]; mark(); } });
}

function cell(b, i) {
  if (b.dark) return `<div class="sh-cell sh-dark" data-b="${i}"><button class="sh-book" type="button" aria-label="A book that isn’t ready yet"><span class="sh-b"><i class="sh-back"></i><i class="sh-lid t"></i><i class="sh-lid u"></i><i class="sh-pages"></i><i class="sh-spine"></i><i class="sh-cov"><i class="sh-front"></i></i></span></button></div>`;
  return `<div class="sh-cell" data-b="${i}" style="--c:${b.cover};--k:${b.trim}"><button class="sh-book" type="button" aria-label="${esc(b.name)}: see the campaigns"><span class="sh-b"><i class="sh-back"><em>${esc(b.back)}</em></i><i class="sh-lid t"></i><i class="sh-lid u"></i><i class="sh-pages"></i><i class="sh-spine"><s>${esc(b.name)}</s></i><i class="sh-leaf">${leaf(i)}</i><i class="sh-cov"><i class="sh-front">${b.art}<b>${esc(b.name)}</b></i><i class="sh-inner"></i></i></span></button></div>`;
}
/** The first page of an open book: the campaigns, and who's in them. */
function leaf(i) {
  const b = BOOKS[i], camps = campsOf[i]; if (b.locked && !mayOpen(b, who())) return `<strong>${inside() ? 'Not here yet' : 'Sign in to open it'}</strong><span>${inside() ? 'This World Book hasn’t arrived. Check your connection and open the page again.' : 'Every player code opens this World Book.'}</span>`;
  if (!inside() && cloud.available()) return '<strong>Open to everyone</strong><span>Creatures, NPCs, items, feats and minis.</span><span>Sign in for characters, spells and your story.</span>';
  if (!camps) return '<strong>Your campaigns</strong><span>Looking…</span>';
  const word = wordOf(b);
  return `<strong>${who()?.me.role === 'dm' ? `Active ${word}` : `Your active ${word}`}</strong>${camps.slice(0, 4).map(c => `<span><u>${esc(c.name)}</u>${esc(c.chars.slice(0, 4).join(', ')) || 'No character yet'}</span>`).join('') || '<span>None yet.</span>'}${camps.length > 4 ? `<span>and ${camps.length - 4} more</span>` : ''}`;
}
function mark() {
  const b = BOOKS[cur]; for (const c of view.querySelectorAll('.sh-cell')) { c.classList.toggle('sh-on', +c.dataset.b === cur && !b.dark); c.classList.toggle('sh-open', +c.dataset.b === open); }
  const f = $('.sh-foot', view); if (!f) return; const dark = b.dark; f.style.setProperty('--k', dark ? '#59425f' : b.trim); $('h2', f).textContent = dark ? 'Not ready yet' : b.name; $('p', f).textContent = dark ? 'This book hasn’t been written.' : b.about;
  $('.sh-acts', f).innerHTML = dark || !mayOpen(b, who()) ? '' : `${(camps || []).slice(0, 5).map((c, i) => `<button type="button" class="sh-btn" data-camp="${i}">${esc(c.name)}</button>`).join('')}<button type="button" class="sh-btn go" data-do="enter">Go into the World Book</button>`;
}
function pick(i) { if (i === cur) return; cur = i; open = -1; camps = campsOf[i] || null; load(i); mark(); }
const say = t => { $('.sh-said', view).textContent = t; };

async function press(e) {
  const c = e.target.closest('.sh-book'), b = e.target.closest('button'), d = b?.dataset || {};
  if (c) {
    const i = +c.parentNode.dataset.b, was = cur; pick(i);
    if (BOOKS[i].dark) { const x = c.parentNode; x.classList.remove('sh-no'); void x.offsetWidth; x.classList.add('sh-no'); say('That book isn’t ready yet.'); return; }
    say(''); if (touch && was !== i) return;
    open = open === i ? -1 : i; mark(); return;      // only to look at the campaigns in it. The button goes in
  }
  if (d.camp !== undefined) { (await BOOKS[cur].world()).choose(camps[+d.camp].id); location.hash = BOOKS[cur].story || '#/story'; }
  if (d.do === 'enter') location.hash = BOOKS[cur].enter || '#/cover';
  if (d.do === 'access') { b.closest('details').open = false; await access(await world()); if (view.querySelector('.sh-page')) shelfPage(); }
  if (d.do === 'out') { b.disabled = true; const left = await (await world()).signOut(); if (left === null) b.disabled = false; else shelfPage(left ? 'Signed out. Some characters couldn’t be saved online, so they stay in this browser.' : 'Signed out.'); }
}

async function signIn(e) {
  e.preventDefault(); const b = $('button', e.target), code = String(new FormData(e.target).get('code')).trim(); b.disabled = true; say('Checking…');
  try { await (await world()).signIn(code); shelfPage(`Hello, ${who().me.role === 'dm' ? 'DM' : who().me.name}!`); } catch (x) { say(x.message); b.disabled = false; $('input', e.target)?.select(); }
}
