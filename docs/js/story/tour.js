// The story tutorial: a card in the corner that walks through the story's tools one at a time and points at each one. It runs in the
// example story (#/story/example), where anything can be tried and nothing is saved. First the simple tools; at the end of those it offers
// the advanced ones. Where it is stays in sessionStorage, so it carries on when the page changes.
import { esc } from '../shared/text.js';

const EX = '#/story/example', KEY = 'worldbook.tour.v1';
/** sel: what to point at, if it's on the page. go: where the step happens. */
export const TOURS = {
  simple: { name: 'The simple tools', steps: [
    { go: EX, title: 'Welcome', text: 'This is a made-up story, <b>Hollowmere</b>, so you can try every button. Nothing you do here is saved or shown to anyone.<br><br>Everything in a story is a <b>bubble</b>: a town, an inn, a person, a secret, a quest. Bubbles go inside bubbles, as deep as you like.' },
    { go: EX, sel: '.st-tabs', title: 'The pages of a story', text: '<b>Map</b> is the bubble map you see now. <b>Front board</b> is for things about the whole story. <b>Journal</b> lists every note. <b>Party</b> shows the characters. <b>Templates</b> are ready-made bubbles. <b>Campaigns</b> keeps each campaign apart, and in your own story the campaign’s name at the top switches between them.' },
    { go: EX, sel: '.st-map [data-do=add], [data-do=add]', title: 'Add a bubble', text: 'Press <b>Add a bubble</b>, give it a name and say what it is: a place, a person, an item, a secret. Drag bubbles around to arrange them. Try it now: make a bubble called “The old mill”.' },
    { go: EX, title: 'Open a bubble', text: 'Click a bubble to choose it, then click it again (or its “inside” line) to go in. Inside are the bubbles it holds, and its own <b>cork board</b>. The trail at the top always takes you back out.' },
    { go: `${EX}/b/inn`, sel: '[data-do=note]', title: 'The cork board', text: 'Every bubble has a cork board. A <b>Sticky note</b> is the quickest thing to pin: write what happened, what someone said, a plan. Drag notes around, and drag their corner to make them bigger.' },
    { go: `${EX}/b/inn`, sel: '.bd-bar [data-do=add]', title: 'Pin something else', text: 'Besides notes you can pin a <b>picture or map</b>, a <b>checklist</b>, a <b>creature</b> or a <b>spell</b> (its stat block opens from the pin), a player’s <b>character sheet</b>, <b>music</b> for the scene, or a <b>link</b> to another bubble.' },
    { go: `${EX}/b/inn`, sel: '[data-do=see]', title: 'Who can see it', text: 'Players see nothing you don’t show them. A dashed edge means <b>hidden</b>. This button shows a bubble or a pin to everyone, or to some players only. Show the inn when the party walks in; keep its secrets hidden.' },
    { go: EX, sel: '[data-do=tie]', title: 'Strings', text: 'Tie a <b>string</b> between two bubbles to say how they’re linked: “owes money to”, “is hiding in”, “hates”. Press <b>Tie a string</b>, then the two bubbles, and type a word for the string.' },
    { go: `${EX}/front`, sel: '.cork', title: 'The front board', text: 'The front board is for the whole story: house rules, the calendar, a list of what happened last time, the party’s goals.' },
    { go: `${EX}/journal`, title: 'The journal', text: 'The journal has every note in the story in one list, newest first. Search it, or press a tag to see only the notes with that tag. Notes players share with you show up here too.' },
    { go: EX, sel: '[data-do=undo]', title: 'Undo, and saving', text: 'Everything saves by itself as you go, online and in this browser. Made a mistake? <b>Undo</b> and <b>Redo</b> are here. The <b>⋯</b> menu next to them names the story, saves it to a file or opens one.' },
  ] },
  advanced: { name: 'The advanced tools', steps: [
    { go: `${EX}/b/marta`, sel: '.bd-side', title: 'Secrets and read-aloud text', text: 'The panel beside a bubble’s board has what only you see: <b>Only you</b> (the truth about them, what they want and know), <b>Read aloud</b> (words to read to the table when the party arrives), and <b>What players may know</b>. Players never get your parts, even when the bubble is shown.' },
    { go: `${EX}/b/marta`, sel: '.t-fights, .fights, [data-fight]', title: 'Fights', text: 'Any bubble can hold <b>fights</b>: pick creatures from the monster list and say how many. When the party gets there, <b>Start the fight</b>: the tracker rolls initiative, counts Hit Points, conditions and turns, and players see who is there and how hurt they look, never the numbers.' },
    { go: `${EX}/b/inn`, title: 'Treasure and shops', text: 'A bubble can hold <b>things to find</b> (gold and items, with a note on where they are) and a <b>shop</b> with stock and prices. Open the shop and players can look through it; hand items to a character and they land on their sheet.' },
    { go: `${EX}/b/inn`, title: 'Links', text: 'In any text, write a name in double square brackets, like <b>[[Marta Quill]]</b>, and it becomes a link: to a bubble, a creature, a spell, or one of your roll tables. Mentioned names also link up by themselves.' },
    { go: `${EX}/templates`, title: 'Templates', text: 'Templates are bubbles to reuse: a tavern with its staff, a shop, a bandit camp. <b>Add a template</b> puts a copy into your story. Made something good yourself? A bubble’s board has a button to keep it as a template of your own.' },
    { go: EX, sel: '[name=as]', title: 'See it as a player', text: '<b>See it as</b> shows the story exactly as one of your players sees it. Use it to check what you’ve shown before the session.' },
    { go: EX, sel: '[data-do=key]', title: 'What the colours mean', text: 'Bubbles have colours. Give each colour a meaning for yourself (red: danger, green: friends). Players see the colours, never your names for them.' },
    { go: `${EX}/b/town`, title: 'Maps', text: 'Pin a picture of a map, then add <b>markers</b> to it that open bubbles: click the inn on the town map and you’re in the inn. You can also draw a simple dungeon or building plan, room by room.' },
    { go: `${EX}/party`, title: 'The party', text: 'The <b>Party</b> page shows the characters in this campaign. Give a bubble the party and players can see each other’s sheets there (never their Hit Points).' },
    { go: EX, title: 'Campaigns and players', text: 'In your own story, the <b>Campaigns</b> page has each campaign’s <b>Settings and players</b>: who plays in it, the level everyone plays at (<b>Raise to level…</b> when they level up), and who runs it. Tick <b>DM</b> next to a player and they run that campaign with all these tools; tick <b>I play in this one</b> to sit at their table without seeing their notes.' },
    { go: EX, title: 'Ready-made campaigns and minis', text: 'The Campaigns page also starts <b>ready-made campaigns</b> from your books, with every place, person and fight set up and hidden. <b>Minis to print</b> lists the standees a campaign needs, against what you’ve printed, with the grams of filament. The front board shows the same count.' },
    { go: EX, title: 'That’s everything', text: 'You know all the tools now. Go to <a href="#/story">your own story</a> and make the first bubble, or start a ready-made campaign. You can run this tutorial again from the <b>Tutorial</b> button on the Story page.' },
  ] },
};

const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } }, save = s => { try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch { /* only for this page */ } };
let card = null, timer = 0;
const unmark = () => { for (const el of document.querySelectorAll('.tour-hl')) el.classList.remove('tour-hl'); };
function point(sel, tries = 15) {
  clearTimeout(timer); unmark(); if (!sel) return;
  const el = [...document.querySelectorAll(sel)].find(x => x.offsetParent !== null);
  if (el) { el.classList.add('tour-hl'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } else if (tries) timer = setTimeout(() => point(sel, tries - 1), 300);
}
function draw() {
  const s = load(); if (!s) return stop(); const T = TOURS[s.tour], step = T.steps[s.i]; if (!step) return stop();
  if (step.go && location.hash.split('?')[0] !== step.go) location.hash = step.go;
  if (!card) { card = document.createElement('aside'); card.className = 'tour card'; card.setAttribute('aria-live', 'polite'); document.body.append(card); card.addEventListener('click', click); }
  const last = s.i === T.steps.length - 1;
  card.innerHTML = `<p class="tour-n">${esc(T.name)} · ${s.i + 1} of ${T.steps.length}</p><h3>${esc(step.title)}</h3><p>${step.text}</p>
    ${last && s.tour === 'simple' ? '<p class="tour-q"><b>Now that you know the simple tools, would you like to continue to the advanced tools tutorial?</b></p>' : ''}
    <p class="tour-do">${s.i ? '<button type="button" class="btn small" data-t="back">Back</button>' : ''} ${last ? (s.tour === 'simple' ? '<button type="button" class="btn small primary" data-t="more">Yes, the advanced tools</button> <button type="button" class="btn small" data-t="end">Not now</button>' : '<button type="button" class="btn small primary" data-t="end">Finish</button>') : '<button type="button" class="btn small primary" data-t="next">Next</button>'} <button type="button" class="linklike" data-t="end">Close the tutorial</button></p>`;
  setTimeout(() => point(step.sel), 350);
}
function click(e) {
  const t = e.target.closest('[data-t]')?.dataset.t, s = load(); if (!t || !s) return;
  if (t === 'next') s.i++; if (t === 'back') s.i = Math.max(0, s.i - 1); if (t === 'more') { s.tour = 'advanced'; s.i = 0; }
  if (t === 'end') { stop(); if (location.hash.startsWith(EX)) location.hash = '#/story'; return; } save(s); draw();
}
function stop() { save(null); clearTimeout(timer); unmark(); card?.remove(); card = null; }
/** Starts a tutorial: 'simple' or 'advanced'. */
export function startTour(tour = 'simple') { save({ tour, i: 0 }); draw(); }
/** After the story page is drawn again: point at this step's button once more. */
export function tourAgain() { const s = load(); if (!s) return; if (!card) draw(); else point(TOURS[s.tour].steps[s.i]?.sel); }
export const touring = () => !!load();
