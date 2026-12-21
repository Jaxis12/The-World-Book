// The shelf: the first page. Pick a World Book, and sign in with a code.  #/
import { esc } from '../shared/text.js';
import { cloud } from '../shared/cloud.js';
import { view, setTitle, $ } from '../shared/page.js';
import { BOOKS } from './books.js';
import { access } from './access.js';

let cur = 0, open = -1, camps = null, touch = false, drawn = 0;
const world = () => BOOKS[0].world(), who = () => cloud.who(), inside = () => !!who() && !who().off, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function shelfPage(said = '') {
  setTitle(''); open = -1; const now = ++drawn, me = who();
  view.innerHTML = `<div class="sh-page">
    <header class="sh-top"><h1>Pick a World Book</h1>${!cloud.available() ? '' : inside() ? `<details class="sh-me"><summary>${me.me.role === 'dm' ? 'Signed in as the DM' : `Signed in as ${esc(me.me.name)}`}</summary><div>
        ${me.me.role === 'dm' ? '<button type="button" data-do="access">Players and access</button><a href="#/story/campaigns">Campaigns</a>' : '<a href="#/players">Your characters</a>'}<button type="button" data-do="out">Sign out</button></div></details>`
    : `<form class="sh-in"><label for="shCode">Your code</label><input id="shCode" name="code" autocomplete="off" autocapitalize="off" spellcheck="false" required><button class="sh-btn go">Sign in</button></form>`}</header>
    <p class="sh-said" role="status">${esc(said) || (me?.off ? `The code for ${esc(me.me.name)} stopped working. Ask your DM for a new one. Your characters are safe in this browser.` : '')}</p>
    <div class="sh-books">${BOOKS.map(cell).join('')}</div>
    <div class="sh-foot"><div><h2></h2><p></p></div><div class="sh-acts"></div></div></div>`;
  const root = view.firstElementChild; root.addEventListener('click', press); root.addEventListener('submit', signIn);
  root.addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; });
  root.addEventListener('pointerover', e => { const c = e.target.closest('.sh-cell'); if (c && e.pointerType === 'mouse' && open < 0) pick(+c.dataset.b); });
  root.addEventListener('focusin', e => { const c = e.target.closest('.sh-book'); if (c && !touch) pick(+c.parentNode.dataset.b); });
  camps = null; mark();
  const list = inside() || !cloud.available() ? world().then(w => w.campaigns()).catch(() => []) : world().then(() => []).catch(() => []);      // also gets the book's files, so that it opens at once
  list.then(l => { if (now !== drawn || !root.isConnected) return; camps = l.filter(c => !c.over); $('.sh-leaf', root).innerHTML = leaf(); mark(); });
}

function cell(b, i) {
  if (b.dark) return `<div class="sh-cell sh-dark" data-b="${i}"><button class="sh-book" type="button" aria-label="A book that isn’t ready yet"><span class="sh-b"><i class="sh-back"></i><i class="sh-lid t"></i><i class="sh-lid u"></i><i class="sh-pages"></i><i class="sh-spine"></i><i class="sh-cov"><i class="sh-front"></i></i></span></button></div>`;
  return `<div class="sh-cell" data-b="${i}" style="--c:${b.cover};--k:${b.trim}"><button class="sh-book" type="button" aria-label="${esc(b.name)}"><span class="sh-b"><i class="sh-back"><em>${esc(b.back)}</em></i><i class="sh-lid t"></i><i class="sh-lid u"></i><i class="sh-pages"></i><i class="sh-spine"><s>${esc(b.name)}</s></i><i class="sh-leaf">${leaf()}</i><i class="sh-cov"><i class="sh-front">${b.art}<b>${esc(b.name)}</b></i><i class="sh-inner"></i></i></span></button></div>`;
}
/** The first page of an open book: the campaigns, and who's in them. */
function leaf() {
  if (!inside() && cloud.available()) return '<strong>Open to everyone</strong><span>Creatures, NPCs, items, feats and minis.</span><span>Sign in for characters, spells and your story.</span>';
  if (!camps) return '<strong>Your campaigns</strong><span>Looking…</span>';
  return `<strong>${who()?.me.role === 'dm' ? 'Active campaigns' : 'Your active campaigns'}</strong>${camps.slice(0, 4).map(c => `<span><u>${esc(c.name)}</u>${esc(c.chars.slice(0, 4).join(', ')) || 'No character yet'}</span>`).join('') || '<span>None yet.</span>'}${camps.length > 4 ? `<span>and ${camps.length - 4} more</span>` : ''}`;
}
function mark() {
  const b = BOOKS[cur]; for (const c of view.querySelectorAll('.sh-cell')) { c.classList.toggle('sh-on', +c.dataset.b === cur && !b.dark); c.classList.toggle('sh-open', +c.dataset.b === open); }
  const f = $('.sh-foot', view); if (!f) return; const dark = b.dark; f.style.setProperty('--k', dark ? '#59425f' : b.trim); $('h2', f).textContent = dark ? 'Not ready yet' : b.name; $('p', f).textContent = dark ? 'This book hasn’t been written.' : b.about;
  $('.sh-acts', f).innerHTML = dark ? '' : `${(camps || []).slice(0, 5).map((c, i) => `<button type="button" class="sh-btn" data-camp="${i}">${esc(c.name)}</button>`).join('')}<button type="button" class="sh-btn go" data-do="enter">Open the book</button>`;
}
function pick(i) { if (i === cur) return; cur = i; open = -1; mark(); }
const say = t => { $('.sh-said', view).textContent = t; };

async function press(e) {
  const c = e.target.closest('.sh-book'), b = e.target.closest('button'), d = b?.dataset || {};
  if (c) {
    const i = +c.parentNode.dataset.b, was = cur; pick(i);
    if (BOOKS[i].dark) { const x = c.parentNode; x.classList.remove('sh-no'); void x.offsetWidth; x.classList.add('sh-no'); say('That book isn’t ready yet.'); return; }
    say(''); if (touch && was !== i) return;
    if (open === i) return enter(); open = i; mark();      // it opens and shows the campaigns; with none to choose from it goes straight in
    if (still() || !camps?.length) setTimeout(() => { if (open === i && view.contains(c)) enter(); }, still() ? 0 : 900); return;
  }
  if (d.camp !== undefined) { (await world()).choose(camps[+d.camp].id); location.hash = '#/story'; }
  if (d.do === 'enter') enter();
  if (d.do === 'access') { b.closest('details').open = false; await access(await world()); if (view.querySelector('.sh-page')) shelfPage(); }
  if (d.do === 'out') { b.disabled = true; const left = await (await world()).signOut(); if (left === null) b.disabled = false; else shelfPage(left ? 'Signed out. Some characters couldn’t be saved online, so they stay in this browser.' : 'Signed out.'); }
}
const enter = () => { location.hash = '#/cover'; };

async function signIn(e) {
  e.preventDefault(); const b = $('button', e.target), code = String(new FormData(e.target).get('code')).trim(); b.disabled = true; say('Checking…');
  try { await (await world()).signIn(code); shelfPage(`Hello, ${who().me.role === 'dm' ? 'DM' : who().me.name}!`); } catch (x) { say(x.message); b.disabled = false; $('input', e.target)?.select(); }
}
