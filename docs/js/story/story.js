// The story: a map of bubbles, a cork board in each one, and a journal of it all.
// The DM sees everything and chooses what players see. Players see that, and can add bubbles and notes of their own.
//   #/story/templates the Templates box (DM)   #/story/maps maps saved from the map builder (DM)
//   #/story/campaigns the games being played   #/story/party everyone's Hit Points and numbers (DM)   #/story/fight the fight that's going on
//   #/story/<id> a page the World Book adds itself (morepages.js): D&D has inbox and middle
//   #/story the map   #/story/b/<id> a bubble's board   #/story/front the front board   #/story/journal   #/story/example/... a made-up one to try
import { esc } from '../shared/text.js';
import { startTour, tourAgain } from './tour.js';
import { download } from '../minis/themes.js';
import { gate } from '../../worlds/dnd/characters/players.js';
import { cloud } from '../shared/cloud.js';
import { book } from '../shared/saved.js';
import { Story } from './storycore.js';
import { mapView } from './storymap.js';
import { boardView } from './storyboard.js';
import { journalView } from './journal.js';
import { campsView } from './campaigns.js';
import { partyView } from './party.js';
import { savedMaps } from '../maps/list.js';
import { partyTab } from './partypages.js';
import { runs } from '../maps/keep.js';
import { pasteBlock, parse } from './blocks.js';
import { boxView } from './templates.js';
import { trackerView, running, runningIn } from '../../worlds/dnd/combat/tracker.js';
import { morePages } from './morepages.js';
import { anyPage, usesOf } from '../together/options.js';
import { previews } from '../shared/textlinks.js';
import { icon, btn, menu, say, ask, styles, calm } from '../shared/ui.js';

const OLD = 'worldbook.story.v1', hasOld = () => { try { return !!Object.keys(JSON.parse(localStorage.getItem(OLD))?.bubbles || {}).length; } catch { return false; } };
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
let now = null, live = null, demo = null;      // the page that's open, and the two stories, so zoom and place are kept between pages

/** The person's own story, seen through the eyes of `as` (whoever it was last, if nothing is said). */
/** The players somebody can name: for the DM all of them, for a player the others and themself. */
const playersNow = () => { const w = cloud.who(); return !w ? [] : w.me.role === 'dm' ? w.players : [...w.mates, { id: w.me.id, name: w.me.name }]; };
export function storyOf(site, as) {
  const players = playersNow(), me = book.me(), thumb = site.thumb || (() => '');
  if (live && live.me === me && live.as === (as ?? live.as)) { Object.assign(live, { players, DB: site.DB, thumb }); live.refresh(); return live; }
  const was = live; live = new Story(book, { DB: site.DB, thumb }, players, as); if (was?.me === me) { live.R = was.R; live.col = was.col; } return live;
}
function leave() { if (!now) return; const n = now; now = null; n.S.flush(); n.S.page?.end(); n.S.page = null; n.off(); clearInterval(n.timer); document.removeEventListener('keydown', n.key); window.removeEventListener('hashchange', leave); }

export async function storyRoute(site) {
  leave(); const { view, setTitle } = site, here = location.hash, [path, query = ''] = here.replace(/^#\/?/, '').split('?'), parts = path.split('/').slice(1), params = new URLSearchParams(query);
  if (gate(site, 'Story')) return; setTitle('Story'); const isDemo = parts[0] === 'example'; if (isDemo) parts.shift();
  if (!view.querySelector('.page.story')) view.innerHTML = '<p class="loading">Opening the story…</p>';
  let S;
  try {
    await styles();
    if (isDemo) { if (!demo) { const { exampleBook, PLAYERS } = await import('./storyexample.js'); demo = new Story(await exampleBook(), { DB: site.DB, thumb: site.thumb || (() => '') }, PLAYERS, 0); } S = demo; } else {
      await book.ready(); if (book.seq < 0 && cloud.available()) await Promise.race([book.fresh(0), new Promise(r => setTimeout(r, 6000))]);      // the first time on this device: wait for what's saved online
      S = storyOf(site);
    }
  } catch (e) { view.innerHTML = `<p class="error">Could not open the story: ${esc(e.message)}</p>`; return; }
  if (location.hash === here) open(site, S, parts, params, isDemo);
}

/** The maps from the map builder, saved to this campaign (js/maps/). It draws itself again when something changes. */
function mapsTab(host, camp) { const stop = savedMaps(host, { game: 'dnd', camp, at: '#/mapbuilder' }); return { refresh() {}, busy: () => false, end: stop }; }

function open(site, S, parts, params, isDemo) {
  leave(); const { view, setTitle } = site, [a, id] = parts; if (a === 'b' && !S.by.has(id) && S.all.get(id)?.kind === 'b') S.setCamp(S.where.get(id));      // it's in another campaign
  if (a === 'fight' && !isDemo && !runningIn(S)) { const other = running().find(i => S.camps.some(c => c.id === i.up)); if (other) S.setCamp(other.up); }
  if (a === 'fight' && !isDemo && S.dm && S.edit) { const f = runningIn(S)?.d.from; if (f && S.by.has(f)) { location.replace(S.href(f)); return; } }      // the DM runs it in the bubble
  const crew = S.partyBubble(), several = S.camps.length > 1, b = a === 'b' ? S.by.get(id) : null, uses = isDemo ? { front: true, journal: true } : usesOf('dnd', S.camp), extra = !isDemo && S.edit ? morePages.filter(p => p.show(S) && uses[p.id] !== false) : [], own = extra.find(p => p.id === a), at = own ? own.id : !isDemo && (a === 'campaigns' || (!a && several && !S.dm && !S.chosen)) ? 'camps' : a === 'party' && S.dm && S.edit && !isDemo ? 'party' : a === 'templates' && S.dm && S.edit && !isDemo ? 'templates' : a === 'maps' && S.dm && S.edit && !isDemo && runs('dnd', S.camp) ? 'maps' : a === 'fight' && !isDemo ? 'fight' : a === 'together' && S.edit && !isDemo ? 'together' : a === 'journal' ? 'journal' : a === 'b' || a === 'front' ? 'board' : 'map', B = S.book, again = () => open(site, S, parts, new URLSearchParams(location.hash.split('?')[1] || ''), isDemo);
  setTitle(own ? own.name : b ? b.d.name : at === 'party' ? 'Party' : at === 'templates' ? 'Templates' : at === 'maps' ? 'Saved maps' : at === 'fight' ? 'The fight' : at === 'together' ? 'Our notes' : at === 'journal' ? 'Journal' : at === 'camps' ? 'Campaigns' : S.title || 'Story'); S.jump = params.get('pin') || '';
  const tab = (k, href, ic, n, on = k === at) => `<a href="${href}" ${on ? 'class="on" aria-current="page"' : ''}>${icon(ic)} ${n}</a>`, seen = S.players.find(p => p.id === S.as);
  const picker = !isDemo && at !== 'camps';      // the heading opens the list of campaigns
  view.innerHTML = `<section class="page story at-${at}"><header class="st-head"><h1>${picker ? `<button type="button" class="st-pick" data-do="pick" aria-haspopup="menu" title="Switch campaign"><span>${esc(S.title || 'The story')}</span> ${icon('drop')}</button>` : esc(at === 'camps' ? 'Campaigns' : S.title || 'The story')}</h1>
      <nav class="st-tabs" aria-label="Story pages">${tab('map', S.href(), 'map', 'Map')}${uses.front || a === 'front' ? tab('board', `${S.base}/front`, 'pin', 'Front board', a === 'front') : ''}${uses.journal || at === 'journal' ? tab('journal', S.journal(), 'list', 'Journal') : ''}${!isDemo && S.edit && (anyPage(uses, runs('dnd', S.camp)) || at === 'together') ? tab('together', '#/story/together', 'people', 'Our notes') : ''}${!isDemo && (at === 'fight' || runningIn(S)) ? tab('fight', '#/story/fight', 'swords', 'Fight', at === 'fight' || (S.dm && a === 'b' && runningIn(S)?.d.from === id)) : ''}${isDemo ? '' : S.dm && S.edit ? tab('party', '#/story/party', 'people', 'Party') : crew ? tab('party', S.href(crew.id), 'people', 'Party', a === 'b' && id === crew.id) : ''}${extra.filter(p => !p.quiet || p === own).map(p => { const n = p.count(S); return tab(p.id, `#/story/${p.id}`, p.icon, `${p.name}<small class="st-count" data-count="${p.id}"${n ? '' : ' hidden'}>${n}</small>`); }).join('')}${!isDemo && S.dm && S.edit && (uses.templates || at === 'templates') ? tab('templates', '#/story/templates', 'tidy', 'Templates') : ''}${!isDemo && S.dm && S.edit && runs('dnd', S.camp) && (uses.maps || at === 'maps') ? tab('maps', '#/story/maps', 'edit', 'Saved maps') : ''}${!isDemo ? tab('camps', '#/story/campaigns', 'copy', 'Campaigns') : ''}</nav>
      <div class="st-do">${S.dm && S.members.some(p => p.id !== S.me) ? `<label class="st-as">See it as <select name="as"><option value="${S.me}">Me, the DM</option>${S.members.filter(p => p.id !== S.me).map(p => `<option value="${p.id}" ${p.id === S.as ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : ''}${S.edit ? btn('undo', 'undo', 'Undo') + btn('redo', 'redo', 'Redo') : ''}<button type="button" class="btn small" data-do="tour" aria-haspopup="menu">${icon('list')} Tutorial</button>${btn('more', 'more', 'More', 'aria-haspopup="menu"')}</div></header>
    ${isDemo ? '<p class="st-banner">This is a made-up story, so you can try everything. Nothing here is saved or shown to anyone. <a href="#/story">Go to your own story</a></p>' : ''}
    ${!S.edit ? `<p class="st-banner as">You’re seeing what <b>${esc(seen?.name || 'this player')}</b> sees, apart from anything they keep to themselves. <button type="button" class="linklike" data-do="me">Back to your own view</button></p>` : ''}
    <div class="st-page"></div><input type="file" accept=".json,application/json" hidden></section>`;
  const root = view.firstElementChild, host = root.querySelector('.st-page'), file = root.querySelector(':scope > input[type=file]');
  let wait = 0; const camps = () => JSON.stringify([S.camp, S.partyBubble()?.id, at !== 'fight' && !isDemo && !!runningIn(S), S.camps.map(c => [c.id, c.name]), S.members.map(p => p.id), isDemo ? 0 : usesOf('dnd', S.camp)]), was = camps();
  /** What should be on the page: the start card, "not here", or the real thing. */
  const state = () => (S.edit && at === 'map' && !S.by.size && !isDemo ? 'empty' : a === 'b' && !S.by.has(id) ? 'missing' : 'page'), shown = state(); let page = null;
  if (shown === 'empty') {
    const old = S.dm && hasOld();
    host.innerHTML = `<div class="card st-start"><h2>${S.dm ? 'Start your story' : 'Nothing here yet'}</h2>
      <p>${S.dm ? 'Everything in your world is a bubble: a town, a person, a secret. Put bubbles inside bubbles, as deep as you like, and tie them together with string. Click one to open its cork board, and pin up notes, maps, character sheets and music.' : 'Your DM hasn’t shown you any of the story yet. When they do, it appears here. You can also start your own bubbles and notes now. Only you see them, unless you share them.'}</p>
      ${S.dm ? '<p>Your players see nothing until you show it to them.</p>' : ''}
      <p><button type="button" class="btn primary" data-do="first">${icon('plus')} Add ${S.dm ? 'the first' : 'a'} bubble</button> <a class="btn" href="#/story/example">Look at an example</a> ${S.dm ? '<a class="btn" href="#/story/campaigns">Use a ready-made campaign</a> <button type="button" class="btn" data-do="block">Add a template</button>' : S.me ? '<a class="btn" href="#/story/campaigns">Start a campaign of your own</a>' : ''} ${old ? '<button type="button" class="btn" data-do="old">Bring in my notebook from before</button>' : ''} <button type="button" class="btn" data-do="open">Open a file</button></p></div>`;
  } else if (shown === 'missing') host.innerHTML = `<div class="card st-start"><h2>That bubble isn’t here</h2><p>${S.dm && S.edit ? 'It may have been deleted.' : 'It may be gone, or not shown to you yet.'}</p><p><a class="btn" href="${S.href()}">Back to the map</a></p></div>`;
  else page = own ? own.view(S, host) : at === 'camps' ? campsView(S, host, () => { if (/^#\/story\/?$/.test(location.hash)) again(); else location.hash = '#/story'; }) : at === 'party' ? partyView(S, host) : at === 'templates' ? boxView(S, host, { parse, paste: pasteBlock }) : at === 'maps' ? mapsTab(host, S.camp) : at === 'together' ? partyTab(S, host, id) : at === 'fight' ? trackerView(S, host) : at === 'map' ? mapView(S, host, params.get('at') || undefined) : at === 'board' ? boardView(S, host, b ? id : '') : journalView(S, host, params);
  S.page = page; setTimeout(tourAgain, 200);

  const bars = () => { const u = root.querySelector('[data-do=undo]'), r = root.querySelector('[data-do=redo]'); if (u) { u.disabled = !B.past.length; r.disabled = !B.future.length; } };
  const show = () => { if (!root.isConnected) return; bars(); for (const p of extra) { const n = p.count(S), el = root.querySelector(`[data-count="${p.id}"]`); if (el) { el.textContent = n; el.hidden = !n; } } const h = root.querySelector('h1 span') || root.querySelector('h1'); h.textContent = at === 'camps' ? 'Campaigns' : S.title || 'The story'; if (state() !== shown || camps() !== was) again(); else page?.refresh(); };
  function changed(why) {
    clearTimeout(wait); if (why === 'there' && page?.busy()) { wait = setTimeout(() => root.isConnected && changed(why), 400); return; }      // not while something is being dragged
    if (!isDemo) S.players = playersNow(); S.refresh(); calm(show);
  }
  const key = e => {
    if (typing() || document.querySelector('dialog[open]') || !(e.ctrlKey || e.metaKey)) return; const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); S.undo(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); S.redo(); }
  };
  bars(); previews(root, x => S.by.get(x)); document.addEventListener('keydown', key); window.addEventListener('hashchange', leave);
  const chars = age => cloud.fresh(age).then(x => { if (x) B.tell('there'); });      // the characters on the pinned sheets
  now = { S, key, off: B.listen(changed), timer: isDemo ? 0 : setInterval(() => { if (document.visibilityState === 'visible') { B.fresh(9000); chars(30000); } }, 10000) }; if (!isDemo) { B.fresh(3000); chars(15000); }

  const seeAs = as => { if (isDemo) { S.as = as; S.edit = as === S.me; S.refresh(); } else S = storyOf(site, as); S.cams = {}; if (a === 'b' && !S.by.has(id)) location.hash = S.href(); else again(); };
  const pick = id => { S.setCamp(id); if (at === 'board' || at === 'party' || at === 'fight' || own?.stays === false) location.hash = '#/story'; else again(); };
  root.querySelector('[data-do=pick]')?.addEventListener('click', e => { const r = e.currentTarget.getBoundingClientRect(), role = c => (S.me === 0 ? (c.seat ? ' (you play)' : c.dm ? ' (a player runs it)' : '') : S.runs?.has(c.id) ? ' (you run it)' : '');
    menu(r.left, r.bottom + 4, [{ html: '<b class="menu-head">Your campaigns</b>', f: () => false }, ...S.camps.map(c => [`${c.id === S.camp ? '✓ ' : ''}${c.name || 'The first campaign'}${c.over ? ' (finished)' : ''}${role(c)}`, () => pick(c.id), { icon: 'map' }]), '-', ['All campaigns, players and settings', () => { location.hash = '#/story/campaigns'; }, { icon: 'list' }], ...(S.me === 0 ? [['Start a new or ready-made campaign', () => { location.hash = '#/story/campaigns'; }, { icon: 'plus' }]] : [])]); });
  root.querySelector('[name=as]')?.addEventListener('change', e => seeAs(Number(e.target.value)));
  root.addEventListener('click', async e => {
    const t = e.target.closest('button'), d = t?.dataset.do; if (!d) return; const r = t.getBoundingClientRect();
    if (d === 'undo') S.undo(); if (d === 'redo') S.redo(); if (d === 'me') seeAs(S.me); if (d === 'first') S.newBubble(''); if (d === 'block') pasteBlock(S); if (d === 'open') file.click();
    if (d === 'old') bringOld();
    if (d === 'tour') menu(r.left, r.bottom + 4, [{ html: '<b class="menu-head">Learn the story tools</b>', f: () => false }, ['The simple tools (11 steps)', () => startTour('simple'), { icon: 'play' }], ['The advanced tools (12 steps)', () => startTour('advanced'), { icon: 'play' }]]);
    if (d === 'more' && t.closest('.st-head')) menu(r.right - 220, r.bottom + 4, [
      ...(S.edit ? [...(S.dm ? [['Name the story', () => S.nameStory(), { icon: 'edit' }]] : []), ['What the colours mean', () => S.keyDialog(), { icon: 'key' }], ...(S.dm && !isDemo && runs('dnd', S.camp) ? [['What this campaign uses', () => { location.hash = '#/story/together/uses'; }, { icon: 'tidy' }]] : []), '-', ['Save to a file', toFile, { icon: 'copy' }], ['Open a file', () => file.click(), { icon: 'out' }], ...(S.dm && !isDemo && hasOld() ? [['Bring in my old notebook', bringOld, { icon: 'out' }]] : []), '-'] : []),
      isDemo ? ['Go to your own story', () => { location.hash = '#/story'; }, { icon: 'map' }] : ['Look at the example', () => { location.hash = '#/story/example'; }, { icon: 'eye' }], ['How this works', help, { icon: 'list' }]]);
  });
  async function bringOld() { try { const was = localStorage.getItem(OLD), n = await S.load(JSON.parse(was)); localStorage.setItem(`${OLD}.done`, was); localStorage.removeItem(OLD); S.cams = {}; again(); say(`Brought in ${n} things. What was marked for players is shown to them.`); } catch (x) { say(x.message); } }
  async function toFile() { say('Putting the file together…'); const f = await S.file(); download(f, `${(S.title || 'story').replace(/[^\w -]+/g, '').trim() || 'story'}.story.json`); say('Saved. Your pictures are in it too.'); }
  file.addEventListener('change', async () => {
    const f = file.files[0]; file.value = ''; if (!f) return; let o; try { o = JSON.parse(await f.text()); } catch { return say('That isn’t a story file.'); }
    const n = Object.keys(o?.items || o?.bubbles || {}).length; if (!await ask('Open this file?', `<p>It adds ${n} ${n === 1 ? 'thing' : 'things'} to the story here. Nothing you have is changed.</p>`, { yes: 'Add it' })) return;
    say('Adding…'); try { const got = await S.load(o); S.cams = {}; again(); say(`Added ${got} ${got === 1 ? 'thing' : 'things'}.`, 'Undo', () => S.undo()); } catch (x) { say(x.status === 0 ? 'No connection, so the pictures couldn’t be saved. Try again when you’re online.' : x.message); }
  });
  function help() {
    ask('How the story works', `<ul class="st-help"><li><b>Bubbles</b> are places, people, groups and secrets. Click one to open its board. Zoom in, or click “inside”, to see the bubbles in it. There’s no limit to how deep it goes.</li><li><b>Drag</b> a bubble to move it, or into another one. On a phone, hold it for a moment first.</li><li><b>Strings</b> connect any two bubbles on the map, or any two things on a board.</li><li><b>Boards</b> hold sticky notes, checklists, pictures and maps, character sheets, monsters, spells, music and links. You can paste or drop pictures straight onto one. Open a map big to mark places on it.</li><li><b>Names turn into links.</b> Write the name of a bubble anywhere and it links to it. Write [[a new name]] to make a bubble for it.</li>${S.dm ? '<li><b>Combat.</b> Open a place and choose “Add a fight”. Search the monsters, pick how many, and it adds up their Hit Points and how long a round takes: 2 minutes for each monster and 4 for each player. Places with a fight get a red mark on the map.</li><li><b>Campaigns</b> keep the games you run apart: each has its own map, boards, journal and players. You can start with a ready-made one.</li>' : ''}<li><b>The journal</b> lists everything. Pick a bubble under “About” to see all that has to do with it.</li><li><b>Dashed edges</b> mean only you can see it. ${S.dm ? 'Nothing is shown to players until you choose it, and “See it as” shows you what they get.' : 'You can share your own bubbles and notes with the DM, or with everyone.'}</li></ul>`, { yes: '', wide: true });
  }
}
