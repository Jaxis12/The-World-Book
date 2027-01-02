// What a campaign uses: a board of switches when it's started, and a page to change them later. What's off has no tab and no button; nothing that was made with it is lost.
// Kept as one item per campaign, { t: 'tg-uses', on: { key: true | false } }, that everybody in it gets. What isn't in there is as `OPTIONS` says, so a new option needs no change to old campaigns.
//   usesOf(game, camp) → { days: false, board: true, ... }     optionsBox(game) → html for a form, readOptions(game, FormData) → what was ticked, saveOptions(game, camp, that)
import { esc } from '../shared/text.js';
import { book } from '../shared/saved.js';
import { say } from '../shared/ui.js';
import { T, team } from './keep.js';

const story = ['dnd', 'teensinspace'];
/** [group, [[key, name, what it is, { off: true: off unless it's ticked, games: only for these }]]] */
export const OPTIONS = [
  ['For the whole party', [
    ['board', 'Journal board', 'Clues, people and questions, tied together by everybody'],
    ['places', 'Marked places', 'Places the players bookmark for each other'],
    ['days', 'Calendar', 'The date in the story, and what happens when', { off: true }],
    ['tonight', 'Tonight', 'When you play next and who comes. For you: what to get ready'],
    ['front', 'Front board', 'A cork board for the whole campaign', { games: story }],
    ['journal', 'Journal', 'Notes and what happened each time you played', { games: story }],
    ['middle', 'Group analysis', 'Put an item or a note in front of everybody to work out', { games: ['dnd'] }],
  ]],
  ['Only for you', [
    ['guide', 'Story guide', 'The main beats in order, and what leads where'],
    ['templates', 'Templates', 'Ready-made rooms, people and fights to drop in', { games: ['dnd'] }],
    ['maps', 'Saved maps', 'Battle maps you made in the map builder', { games: story }],
  ]],
  ['On the live table', [
    ['draw', 'Drawing', 'Draw on the map'], ['react', 'Reactions', 'Emoji that float up from a figure'], ['speak', 'Who is talking', 'Show who you speak as'], ['bag', 'Loose items', 'Things that lie on the map, to pick up'],
    ['weather', 'Weather', 'Rain, snow and mist over the map'], ['clocks', 'Clocks and timers', 'For what runs out'], ['music', 'Music', 'A link to your Spotify Jam'],
  ]],
];
const fits = (game, x) => !x[3]?.games || x[3].games.includes(game), flat = game => OPTIONS.flatMap(([, l]) => l).filter(x => fits(game, x));
/** What's on in a campaign. */
export function usesOf(game, camp, b = book) { const on = team(game, camp, b).theirs(T.uses)?.d.on || {}; return Object.fromEntries(flat(game).map(x => [x[0], typeof on[x[0]] === 'boolean' ? on[x[0]] : !x[3]?.off])); }
/** Whether any of the party's own pages is on, for whoever looks. */
export const anyPage = (u, runs) => u.board || u.places || u.days || u.tonight || (runs && u.guide);
/** The switches, for a form. now: what's on already. */
let css = false; const styles = () => { if (css) return; css = true; if (![...document.querySelectorAll('link')].some(l => l.href.endsWith('/css/together.css'))) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../../css/together.css', import.meta.url).href; document.head.append(l); } };
export function optionsBox(game, now = {}) {
  styles();
  return `<fieldset class="tg-uses"><legend>What does this campaign use?</legend><p class="hint">Only what’s ticked gets a place in the menus. You can change it at any time, and nothing is lost.</p><div>${OPTIONS.map(([g, l]) => [g, l.filter(x => fits(game, x))]).filter(([, l]) => l.length).map(([g, l]) => `<section><h3>${g}</h3>${l.map(([k, n, w, o]) => `<label class="tick"><input type="checkbox" name="uses" value="${k}" ${now[k] ?? !o?.off ? 'checked' : ''}> <span><b>${n}</b><small>${esc(w)}</small></span></label>`).join('')}</section>`).join('')}</div></fieldset>`;
}
export const readOptions = (game, f) => { const on = new Set(f.getAll('uses')); return Object.fromEntries(flat(game).map(x => [x[0], on.has(x[0])])); };
export function saveOptions(game, camp, on, b = book) { const P = team(game, camp, b); if (!P.runs) return ''; return P.put(T.uses, { on, when: Date.now() }, { id: P.mine(T.uses)?.id, undo: false }); }

/** The page to change them: "What we use", next to the other pages of a party, only for whoever runs it. */
let last = null;      // the switch somebody just used: a book may draw its whole page again when its menu changes, and then they go on where they were
export function view(host, { game, camp, P }) {
  let was = ''; const draw = () => { const html = `<form class="tg-form">${optionsBox(game, usesOf(game, camp, P.b))}</form>`; if (html !== was) host.innerHTML = was = html; if (last && Date.now() - last.at < 3000) { const e = host.querySelector(`[value="${last.k}"]`); if (e && !host.contains(document.activeElement)) { e.focus({ preventScroll: true }); scrollTo(0, last.y); } } };
  host.addEventListener('change', e => { if (e.target.name !== 'uses') return; const k = e.target.value; last = { k, at: Date.now(), y: scrollY }; const on = { ...usesOf(game, camp, P.b), [k]: e.target.checked }; saveOptions(game, camp, on, P.b); say(`${flat(game).find(x => x[0] === k)[1]} is ${on[k] ? 'on' : 'off'} now.`); });
  draw(); return { refresh: draw };
}
