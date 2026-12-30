// The pages of this world, and what opens each address. Every address starts with #/<at> (its `at` in docs/js/shelf/books.js; `xx` here).
// This is a small book that works: sign-in message, private packs, characters, campaigns any player can run, hidden places, rolls, look up, a tutorial tab.
// It has no rules of any game in it. What to put in its place: systems/README.md. All the steps for a new game: docs/worlds/README.md.
// When a page grows, give it a file of its own that loads when it's first opened. The full example of that: feature() in worlds/cyberpunkred/pages.js.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book } from '../../js/shared/saved.js';
import { view, setTitle } from '../../js/shared/page.js';
import { ask, styles } from '../../js/shared/ui.js';
import { savedMaps } from '../../js/maps/list.js';
import { world } from './world.js';
import { BOOK, get, load, md, more, nameOf, pageTag } from './data.js';
import { diff, fresh, left } from './rules.js';
import * as S from './store.js';

const AT = 'xx', NAME = world.name;
/** The sections in the menu while this book is open: [page, label]. */
const SECTIONS = [['', NAME], ['crew', 'Characters'], ['campaigns', 'Campaigns'], ['look', 'Look up'], ['learn', 'Tutorial']];
export const nav = SECTIONS.map(([k, label]) => `<a href="#/${AT}${k ? `/${k}` : ''}" data-nav="${k || AT}">${label}</a>`).join('');
/** One page per line, indented by two spaces: tests/test_shelf.mjs reads this list. p: the parts of the address, q: what's after the ?. */
const PAGES = {
  '': (p, q, site) => home(site),
  crew: (p, q, site) => (p[2] ? sheet(p[2], site) : crew(site)),
  campaigns: (p, q, site) => campaignsPage(site),
  c: (p, q, site) => (p[3] === 'maps' ? maps(p[2], site) : campaign(p[2], q, site)),
  look: (p, q, site) => look(p[2], p[3], q, site),
  learn: (p, q, site) => learn(site),
};
/** The lists in Look up: [name in the plural, facts to show under an entry's name]. */
const KIND = { rules: ['Rules', []], tables: ['Tables', []], items: ['Items', ['kind', 'cost']], creatures: ['Creatures', ['kind']], people: ['People', []], places: ['Places', []] };
/** Every working tab has its own tutorial (the owner's rule). The text here is a stand-in: write the real ones from each system's "Example tutorial" in systems/. */
const LESSONS = [
  ['crew', 'Make a character', 'Open Characters and press “New character”. Give it a name. It’s saved by itself.'],
  ['campaigns', 'Start a campaign', 'Open Campaigns and press “Start a campaign”. Tick who plays. Add a place: it’s hidden until you press “Show”.'],
  ['maps', 'Keep a battle map with a campaign', 'Open Map builder on a computer, press a ready-made map and change something. Press “Save to a campaign” and choose yours. Then open that campaign and press “Saved maps”: there it is, and only you see it.'],
  ['look', 'Look something up', 'Open Look up, pick a list and type a few letters. Each entry says which book and page it’s from.'],
];

let has = false, tidy = false, chosen = '';
/** Everything the pages need, read once: the styles, the packs and what people saved. */
export async function open() {
  if (!document.querySelector('link[data-xx]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.xx = ''; l.href = new URL('./xx.css', import.meta.url).href; document.head.append(l); }
  await styles(); has = await load(); if (S.signedIn()) await book.ready();
}
/** The campaigns of whoever is signed in, for the shelf: [{ id, name, over, chars: [name] }] */
export async function campaigns() { if (!S.signedIn()) return []; await book.ready(); return S.camps().map(c => ({ id: c.id, name: c.d.name, over: !!c.d.over, chars: S.crewOf(c).map(x => x.name || 'No name yet') })); }
/** Which campaign the shelf's button opens. */
export const choose = id => { chosen = id; };
/** Which section a page belongs to, for the menu. */
export const sectionOf = ([, b]) => ({ c: 'campaigns' })[b] || b || AT;
/** Draws the page again with what arrived, but never under somebody's hands: then it waits. */
function redraw(again) {
  if (!new RegExp(`^#/${AT}(/|\\?|$)`).test(location.hash)) return;
  if (document.querySelector('dialog[open]') || document.activeElement?.closest?.('input, textarea, select, [contenteditable]')) { setTimeout(redraw, 1500, again); return; } again();
}
/** Before each page: what's new, and what others did. False if it sent them to another page. */
export async function prepare(again) {
  if (!has) has = await load(); more().then(diff => { if (diff) { has = BOOK.books.length > 0; redraw(again); } }).catch(() => {});
  if (S.signedIn()) {
    await book.ready();
    if (!tidy) {      // once per visit
      tidy = true; S.tidyUp(); book.listen(why => { if (why === 'there') { S.foldActs(); redraw(() => dispatchEvent(new Event('hashchange'))); } });
      setInterval(() => { if (location.hash.startsWith(`#/${AT}`) && document.visibilityState === 'visible') book.fresh(S.camps().some(c => !c.d.over) ? 9000 : 45000); }, 10000);
    }
  }
  if (chosen && location.hash === `#/${AT}/campaigns`) { const id = chosen; chosen = ''; location.hash = `#/${AT}/c/${id}`; return false; } return true;
}
/** Opens a page. False if there's no such page. Without the packs only the front shows, and says why. */
export function show(parts, params) {
  const a = parts[1] || '', site = { view, setTitle }; if (!Object.hasOwn(PAGES, a)) return false;
  if (!has) page(site, NAME, `<p>${S.signedIn() ? 'The books of this game aren’t here yet. When your DM has sent them, they show up by themselves.' : 'Sign in with your code on the <a href="#/">shelf</a> to open this book.'}</p>`); else PAGES[a](parts, params, site); return true;
}

// ------------------------------------------------------------------ drawing
/** A page, and its buttons: on.<what a button's data-do says>(button). A new wrapper every time, so no listener of an older page is left. */
function page(site, title, body, on = {}) {
  site.setTitle(title); site.view.innerHTML = `<section class="page ${AT}"><h1>${esc(title)}</h1>${body}</section>`;
  site.view.firstElementChild?.addEventListener('click', e => { const b = e.target.closest?.('[data-do]'); if (b && on[b.dataset.do]) on[b.dataset.do](b); });
}
const go = h => { location.hash = `#/${AT}/${h}`; }, card = (h, name, says) => `<li><a href="#/${AT}/${h}"><b>${esc(name)}</b><span>${esc(says)}</span></a></li>`, cards = l => `<ul class="${AT}-cards">${l.join('')}</ul>`;
const mine = () => S.chars().filter(c => c.owner === S.me()), health = c => `${left(c)} of ${c.most}`;

function home(site) {
  const on = S.camps().filter(c => !c.d.over);
  page(site, NAME, `${on.length ? `<h2>Go on with</h2>${cards(on.map(c => card(`c/${c.id}`, c.d.name, S.crewOf(c).map(x => x.name).join(', ') || 'No characters yet')))}` : ''}<h2>In this book</h2>${cards([card('crew', 'Characters', `${mine().length} yours`), card('campaigns', 'Campaigns', 'Start one, or play in one'), card('look', 'Look up', `${Object.keys(KIND).reduce((n, k) => n + BOOK[k].length, 0)} entries`), card('learn', 'Tutorial', 'New here? Start with this')])}`);
}
function crew(site) {
  page(site, 'Characters', `<p><button type="button" class="btn primary" data-do="new">New character</button></p>${mine().length ? cards(mine().map(c => card(`crew/${c.id}`, c.name || 'No name yet', `Health ${health(c)}`))) : '<p>You have no characters yet.</p>'}`, {
    new: async () => { const f = await ask('New character', '<label>Name <input name="name" required maxlength="60"></label>'); if (!f) return; const id = S.newId(); S.saveChar(fresh({ id, name: f.get('name').trim() })); go(`crew/${id}`); },      // a real builder: systems/characters.md
  });
}
function sheet(id, site) {
  const c = S.charOf(id); if (!c) return page(site, 'That character isn’t here', `<p><a href="#/${AT}/crew">All characters</a></p>`);
  const camp = S.campOf(c.camp), mayHit = S.canEdit(c) || S.isGm(camp), again = () => sheet(id, site), hit = n => { const now = S.charOf(id), then = { ...now, lost: Math.max(0, now.lost + n) }; if (S.canEdit(now)) S.saveChar(then); else S.act(camp, now, { k: 'patch', p: diff(now, then) }); again(); };
  page(site, c.name || 'No name yet', `<p>Health <b>${health(c)}</b> ${mayHit ? '<button type="button" class="btn small" data-do="hurt">Hurt</button> <button type="button" class="btn small" data-do="heal">Heal</button>' : ''}</p>
    <p>${camp ? `Plays in <a href="#/${AT}/c/${camp.id}">${esc(camp.d.name)}</a>.` : 'Not in a campaign.'}</p>${S.canEdit(c) ? '<p><button type="button" class="btn" data-do="notes">Your notes</button> <button type="button" class="btn" data-do="gone">Delete</button></p>' : ''}${S.canEdit(c) && c.notes ? `<div class="${AT}-box">${md(c.notes)}</div>` : ''}`, {
    hurt: () => hit(1), heal: () => hit(-1),
    notes: async () => { const f = await ask('Your notes', `<label>Only you see these <textarea name="notes" rows="6">${esc(c.notes)}</textarea></label>`); if (f) { S.saveChar({ ...S.charOf(id), notes: f.get('notes') }); again(); } },
    gone: async () => { if (await ask(`Delete ${c.name || 'this character'}?`, '<p>This can’t be undone.</p>', { yes: 'Delete', danger: true })) { S.removeChar(c); go('crew'); } },
  });
}
const people = who => S.guests().map(p => `<label class="${AT}-tick"><input type="checkbox" name="who" value="${p.id}"${who.includes(p.id) ? ' checked' : ''}> ${esc(p.name)}</label>`).join('') || '<p>There’s nobody to invite yet. Your DM gives out the codes.</p>', whoOf = f => f.getAll('who').map(Number);
function campaignsPage(site) {
  page(site, 'Campaigns', `<p><button type="button" class="btn primary" data-do="new">Start a campaign</button></p>${S.camps().length ? cards(S.camps().map(c => card(`c/${c.id}`, c.d.name, S.isGm(c) ? 'You run it' : `${S.personName(c.owner)} runs it`))) : '<p>No campaigns yet. Whoever starts one is its game master.</p>'}`, {
    new: async () => { const f = await ask('Start a campaign', `<label>Name <input name="name" required maxlength="60"></label><fieldset><legend>Who plays?</legend>${people([])}</fieldset>`, { yes: 'Start' }); if (f) go(`c/${S.newCamp(f.get('name').trim(), whoOf(f))}`); },
  });
}
/** A campaign's table: who's in it, its places, the rolls. The storyboard that belongs here: systems/story.md. */
function campaign(id, q, site) {
  const c = S.campOf(id); if (!c) return page(site, 'That campaign isn’t here', `<p>It may have been deleted, or you’re not in it. <a href="#/${AT}/campaigns">All campaigns</a></p>`);
  const gm = S.isGm(c), team = S.crewOf(c), spare = mine().filter(x => x.camp !== c.id), again = () => campaign(id, q, site), it = b => book.get(b.dataset.id);
  const place = p => `<li class="${AT}-box"><h3>${esc(p.d.name)}</h3>${md(p.d.text)}${gm ? `${S.secretOf(p.id)?.text ? `<div class="${AT}-secret"><b>Only you:</b> ${md(S.secretOf(p.id).text)}</div>` : ''}<p><button type="button" class="btn small" data-do="show" data-id="${p.id}">${p.d.sh === 'none' ? 'Show' : 'Hide'}</button> <button type="button" class="btn small" data-do="drop" data-id="${p.id}">Delete</button> ${p.d.sh === 'none' ? 'Hidden from the players' : 'Everyone sees this'}</p>` : ''}</li>`;
  page(site, c.d.name, `<p>${gm ? 'You run this campaign.' : `${esc(S.personName(c.owner))} runs this campaign.`} ${gm ? '<button type="button" class="btn small" data-do="who">Who plays?</button> <button type="button" class="btn small" data-do="end">Delete</button>' : ''}${gm ? ` <a class="btn small" href="#/${AT}/c/${id}/maps">Saved maps</a>` : ''}</p>
    <h2>The crew</h2>${team.length ? cards(team.map(x => card(`crew/${x.id}`, x.name || 'No name yet', `${S.personName(x.owner ?? S.me())}. Health ${health(x)}`))) : '<p>Nobody has put a character in yet.</p>'}<p>${spare.length ? '<button type="button" class="btn" data-do="join">Put a character in</button>' : `<a class="btn" href="#/${AT}/crew">Make a character</a>`} <button type="button" class="btn" data-do="roll">Roll a die</button></p>
    <h2>Places</h2>${gm ? '<p><button type="button" class="btn" data-do="add">Add a place</button></p>' : ''}<ul class="${AT}-list">${S.items('place', c.id).map(place).join('') || '<li>Nothing here yet.</li>'}</ul>
    <h2>Rolls</h2><ul class="${AT}-list">${S.rollsOf(c).slice(0, 10).map(r => `<li>${esc(S.personName(r.owner))}: ${esc(r.d.said)}</li>`).join('') || '<li>No rolls yet.</li>'}</ul>`, {
    who: async () => { const f = await ask('Who plays?', people(c.d.who || []), { yes: 'Save' }); if (f) { S.invite(c, whoOf(f)); again(); } },
    end: async () => { if (await ask(`Delete ${c.d.name}?`, '<p>Everything you made in it goes too. The players’ characters stay theirs. This can’t be undone.</p>', { yes: 'Delete', danger: true })) { S.removeCamp(c); go('campaigns'); } },
    join: async () => { const f = await ask('Put a character in', spare.map((x, i) => `<label class="${AT}-tick"><input type="radio" name="ch" value="${x.id}"${i ? '' : ' checked'}> ${esc(x.name || 'No name yet')}</label>`).join(''), { yes: 'Put in' }); if (f) { S.saveChar({ ...S.charOf(f.get('ch')), camp: c.id }); again(); } },
    add: async () => { const f = await ask('Add a place', '<label>Name <input name="name" required maxlength="80"></label><label>What players may read <textarea name="text" rows="3"></textarea></label><label>Only for you <textarea name="secret" rows="3"></textarea></label>', { yes: 'Add' }); if (f) { const n = S.put('place', c, { name: f.get('name').trim(), text: f.get('text') }); if (f.get('secret')) S.secret(c, n, { text: f.get('secret') }); again(); } },
    show: b => { S.share(c, b.dataset.id, it(b)?.d.sh === 'none' ? 'crew' : 'none'); again(); }, drop: async b => { if (await ask(`Delete ${it(b)?.d.name}?`, '', { yes: 'Delete', danger: true })) { S.remove(c, b.dataset.id); again(); } },
    roll: () => { const n = 1 + Math.floor(Math.random() * 6); S.tellRoll(c, { said: `rolled a ${n}` }); again(); },
  });
}
/** The battle maps its game master drew in the map builder and saved here. It redraws itself, and stops when the page goes. systems/story.md, "Maps from the map builder". */
function maps(id, site) {
  const c = S.campOf(id); if (!S.isGm(c)) return campaign(id, null, site);
  page(site, 'Saved maps', `<p><a href="#/${AT}/c/${id}">${esc(c.d.name)}</a></p><div data-maps></div>`); const host = site.view.querySelector('[data-maps]'); if (host) savedMaps(host, { game: world.id, camp: id, at: `#/${AT}/mapbuilder` });
}
function look(list, id, q, site) {
  const at = `<p><a href="#/${AT}/look">Look up</a></p>`, lists = Object.keys(KIND).filter(k => BOOK[k].length), x = id && get(list, id), facts = e => [...(KIND[list][1] || []).map(k => e[k]), pageTag(e)].filter(Boolean).join(' · ');
  if (list && !Object.hasOwn(KIND, list)) list = ''; if (!list) return page(site, 'Look up', lists.length ? cards(lists.map(k => card(`look/${k}`, KIND[k][0], `${BOOK[k].length} entries`))) : '<p>Nothing in the books yet.</p>');
  const body = e => `<p class="hint">${esc(facts(e))}</p>${e.rows ? `<table>${e.rows.map(r => `<tr>${[r].flat().map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>` : ''}${md(e.text)}`;
  if (x) return page(site, nameOf(x), `${at}${body(x)}${(x.older || []).map(o => `<details class="${AT}-box"><summary>Older version: ${esc(pageTag(o) || nameOf(o))}</summary>${body(o)}</details>`).join('')}`);
  page(site, KIND[list][0], `${at}<label>Search <input type="search" class="${AT}-find" value="${esc(q?.get?.('q') || '')}"></label><div class="${AT}-found"></div>`); const f = site.view.querySelector(`.${AT}-find`), out = site.view.querySelector(`.${AT}-found`); if (!f || !out) return;
  const draw = () => { const w = f.value.trim().toLowerCase(), l = BOOK[list].filter(e => nameOf(e).toLowerCase().includes(w)); out.innerHTML = l.length ? cards(l.map(e => card(`look/${list}/${e.id}`, nameOf(e), facts(e)))) : '<p>Nothing with that name.</p>'; }; f.addEventListener('input', draw); draw();
}
/** One tab with every tutorial and a check mark each: tick as many as you like, and do them one after the other. A card that walks along on the real pages: systems/story.md. */
function learn(site) {
  const KEY = `worldbook.${world.id}.learn.v1`; let done = []; try { done = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* private mode */ }
  page(site, 'Tutorial', `<p>Tick what you want to learn. Each part also makes sense by itself.</p><ul class="${AT}-list">${LESSONS.map(([k, name]) => `<li><label class="${AT}-tick"><input type="checkbox" value="${k}"${done.includes(k) ? '' : ' checked'}> ${esc(name)}${done.includes(k) ? ' (done)' : ''}</label></li>`).join('')}</ul><p><button type="button" class="btn primary" data-do="go">Start</button></p>`, {
    go: async () => { for (const k of [...site.view.querySelectorAll('input:checked')].map(i => i.value)) { const [, name, text] = LESSONS.find(l => l[0] === k), f = await ask(name, `<p>${esc(text)}</p>`, { yes: 'Done' }); if (!f) break; done = [...new Set([...done, k])]; try { localStorage.setItem(KEY, JSON.stringify(done)); } catch { /* private mode */ } } learn(site); },
  });
}
