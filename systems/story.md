# Story: campaigns, boards, journals and templates

Everything a game uses to hold a story: who plays in it, the map of bubbles, the cork boards, the journal, and ready-made pieces.
The D&D version is `docs/js/story/` (it sits in shared code, but still leans on D&D files). Teens in Space made the first copy for
another game. Astroprisma and Cthulhu answer "what is a campaign?" in their own way. All sample content below is invented.

## Which one to take

| You need | Take |
|---|---|
| A group of players with one game master, kept apart from other groups | [Campaigns and roles](#campaigns-and-roles) |
| One page to sit at during play: crew, rolls, notes, settings | [The table page](#the-table-page) |
| Somebody else becomes game master, or a player leaves | [Handing a campaign over, and leaving one](#handing-a-campaign-over-and-leaving-one) |
| Every player may start and run campaigns of their own | [A campaign any player can run](#a-campaign-any-player-can-run) |
| Places, people and quests on a zoomable map | [Bubble map](#bubble-map) |
| Notes, pictures, lists and links pinned on a page | [Cork boards](#cork-boards) |
| Places marked on a picture or map, each opening its own page | [A picture with places marked on it](#a-picture-with-places-marked-on-it) |
| Battle maps you drew, kept with a campaign | [Maps from the map builder, saved to a campaign](#maps-from-the-map-builder-saved-to-a-campaign) |
| The map, boards and journal in a game that isn't D&D | [Carrying the storyboard and campaign to a third game](#carrying-the-storyboard-and-campaign-to-a-third-game) |
| Secrets players can't find, even in the page's data | [Who sees what](#who-sees-what) |
| The game master shows places one by one, or a quest line does it by itself | [Revealing the story, by hand and along a quest line](#revealing-the-story-by-hand-and-along-a-quest-line) |
| Names in text that link by themselves | [Links between names](#links-between-names) |
| A searchable list of everything written | [Journal](#journal) |
| A board the whole party fills, a calendar, the order of the story, what tonight needs, parts to switch off | [The party's own pages](#the-partys-own-pages-the-story-guide-and-the-switches) |
| Paste a place, person or quest as text | [Building blocks and the templates box](#building-blocks-and-the-templates-box) |
| A whole adventure set up in one press | [Ready-made campaigns and known places](#ready-made-campaigns-and-known-places) |
| A list of a campaign's people | [People: tabs and the row on a board](#people-tabs-and-the-row-on-a-board) |
| Shared loot, a page about the whole party | [Party bubble and treasure pot](#party-bubble-and-treasure-pot) |
| A recap after a session | [Session write-up](#session-write-up) |
| Teach a new user, without touching their story | [Example story and tutorial tour](#example-story-and-tutorial-tour) |
| Teach a whole game: characters, stories, rules, and the book itself | [Tutorials: one of its own for every book](#tutorials-one-of-its-own-for-every-book) |
| Point at the real buttons, step by step, on the real pages | [The guide card that walks along](#the-guide-card-that-walks-along) |
| Try the dice, answer questions, play a safe fight | [Practice pieces](#practice-pieces) |
| Drawn floor plans from data | [Plan maps](#plan-maps) |
| Random tables where they are needed; what to print | [Roll tables in a bubble, and the print list](#roll-tables-in-a-bubble-and-the-print-list) |
| A game on a map, turn by turn, with or without a game master | [Voyage: the game itself is the campaign](#voyage-the-game-itself-is-the-campaign) |
| A map that groups fight over | [Campaign mode with territory](#campaign-mode-with-territory) |
| Quest lines that open level by level | [Faction stories and scripted tales](#faction-stories-and-scripted-tales) |
| Missions the dice make up, and wanted targets to hunt | [Rolled missions, contracts and renown](#rolled-missions-contracts-and-renown) |
| A story played on a small board: a grid, stations, or days | [Story boards you walk](#story-boards-you-walk) |
| Jobs players pick up, drop and get paid for | [Job board: take, drop, get paid](#job-board-take-drop-get-paid) |
| Build an adventure out of story beats, or roll one | [Beat chart](#beat-chart) |
| A published investigation with clues and handouts | [Case file](#case-file) |
| A bought adventure to read as linked pages, place by place | [A published adventure as linked pages](#a-published-adventure-as-linked-pages) |
| Letters and photos to hand to the players | [Handouts to give out](#handouts-to-give-out) |
| That investigation as one big wall of papers and red string | [Detective board](#detective-board) |
| One printed city as the campaign, with a scene behind every pin | [City map with scenes](#city-map-with-scenes) |
| Worlds, places and people as lights on a star map | [Hologram map](#hologram-map-lancer) |
| A campaign as a row of missions, each with steps and scenes | [Mission skyline](#mission-skyline-lancer) |

## Campaigns and roles

**What it does:** Each campaign has its own story, players, characters and settings. Someone runs it; the others see only what they're shown.
**Take it when:** several groups or stories use one book. **Skip it when:** the game is one map or one ship with little written story: see Voyage.
**Where:**
- D&D: `docs/js/story/campaigns.js` (`campsView`, `newCampaign`, `readyMade`), with `pickCampaign` and the `Story` class in `docs/js/story/storycore.js`, and `docs/js/story/story.js` (`storyRoute`, `storyOf`).
- Teens in Space: `docs/worlds/teensinspace/games.js` (`gamesView`, `tableView`, `head`) and `docs/worlds/teensinspace/store.js` (`camps`, `campOf`, `isGm`, `table`, `guests`, `crewOf`).
- A blank one to start from: `docs/worlds/_template/store.js` (`newCamp`, `invite`, `isGm`, `table`, `crewOf`, `settle`) with a small campaign page in `docs/worlds/_template/pages.js`.

**How it works:**
- D&D: one item of kind `g`, owned by the DM. `up` on a bubble is `''` (the first campaign's front), a campaign's id (its front), or another bubble's id.
  ```js
  { id: 'camp7', kind: 'g', owner: 0, d: { name: 'The Lamp Road', who: [3, 5], lv: 4, over: false, dm: 5, seat: false } }
  ```
- A campaign a player made themself also has `by`, their number: see the next section.
- `who` = the players in it. `lv` = level cap. `dm` = a player elected to run it. `seat` = the site's DM only plays in it, so its secrets are hidden from them too: see [Handing a campaign over, and leaving one](#handing-a-campaign-over-and-leaving-one). `viewAs` in `docs/js/shared/savedrules.js` turns these into what each person gets.
- Teens in Space: a kind `a` item, `d.t: 'camp'`. Whoever makes it is its GM and owns it. No election, no seat. The site's DM can always look.
- D&D shows one campaign at a time and remembers it in `localStorage` (`worldbook.campaign.v1`). Teens in Space puts the campaign id in the address: `#/ts/g/<campaign>/story`. Prefer the second: links always open the right campaign.
- A character joins one campaign through a field on the character (`ch.camp`).
- Both can close a campaign without losing it, and open it again later (`over`).
- What people see when they open a campaign: [The table page](#the-table-page).

**To copy it:** start from the blank one, and take the Teens in Space version for the full page. It has no D&D imports and lets any player start a game. Look at the D&D one for extras: level cap, inviting with codes, a welcome text to copy, elect a player.
**Watch out:**
- D&D's first campaign has no `g` item. Its settings sit in the item `colours0` and its bubbles have `up: ''`. That is history: give every campaign an id from the start.
- Only an item's owner can change it. A GM can't delete what players made: "Delete campaign" in Teens in Space removes only the GM's own things.
- A new member must get what was shared before. In D&D the server works that out. In Teens in Space each person's own page must send it again (`settle`).

**Example tutorial:** (1) Open Campaigns and start one called "The Lamp Road". Tick the friends who play in it. (2) Start a second one, "Salt
Harbour", with other friends. (3) Open "The Lamp Road" and make a place in it. (4) Now open "Salt Harbour": the place isn't there. Each campaign has
its own story. (5) In the settings of one of them, mark it as finished. Nothing is lost: you can open it again later.
**Tests:** `tests/test_campaigns.mjs` (kept apart, elected DM, setting up), `tests/test_teensinspace.mjs`, `tests/test_template_book.mjs`.

## The table page

**What it does:** The page a group keeps open while playing: who is there and how they are, what was rolled, shared counters, notes, and the game master's settings.
**Take it when:** people play in the same campaign at the same time. **Skip it when:** the map or ship is already the page everybody looks at: see Voyage.
**Where:**
- Teens in Space: `docs/worlds/teensinspace/games.js` (`gamesView`, `tableView`, `head`), with `docs/worlds/teensinspace/store.js` (`crewOf`, `tellRoll`).
- Cyberpunk RED: `docs/worlds/cyberpunkred/camps.js` (`start`), next to its city map.

**How it works:**
- **Crew:** a card or row for each character in the campaign, read from the copy its player shares, so nobody types it twice. A player puts in one of
  their own characters here.
- **Rolls:** each roll is saved as an item of its own, `{ t: 'roll', by: 4, text: 'Wren climbs the wall: 14' }`, and the page shows the latest ones.
  In Teens in Space "Just roll dice" is there for anything without a button.
- **Gauges** (Teens in Space): a number everybody watches climb to a target, for example how close the guards are.
- **Notes:** Teens in Space gives each person a note only they see. Cyberpunk RED has two kinds: "Your own notes", and "Session notes", which the game
  master writes with "Write up a session". A tick, "The players can read it", decides who gets it, and it can be changed later.
- **Settings:** name and players, finish, delete. Only the game master sees them.
- Which to take: Teens in Space when the group watches counters; Cyberpunk RED when a written record matters.

**To copy it:** build it out of your own `crewOf` and roll log. Start with crew, rolls and one note; add the rest when your game has it.
**Watch out:**
- The page is redrawn when news comes in. Wait while somebody is typing or a window is open, or their words are gone.
- A character stays its player's. A game master's button that hurts one is a message to that player's page.

**Example tutorial:** (1) Open your campaign. You see everybody's character on one page. (2) Yours isn't there yet? Pick your character to put it in.
(3) Roll some dice from the page. The result shows up under the latest rolls, with your name. (4) Your friend rolls something: that appears on your
page too, a moment later. (5) Write yourself a note. Only you can see it, so guess freely who the thief is.
**Tests:** none for the page itself. What each person receives: `tests/test_teensinspace.mjs`, `tests/test_cpr_city.mjs`.

## Handing a campaign over, and leaving one

**What it does:** Somebody else becomes the game master of a running campaign, and nothing is lost. A player can also step out by themself.
**Take it when:** campaigns run for months and people swap roles. **Skip it when:** one person always runs the game.
**Where:**
- D&D, the seat moves: `docs/js/story/campaigns.js` (`campsView`), `docs/js/shared/savedrules.js` (`rolesOf`, `viewAs`, `rootsOf`, `viewFor`),
  `docs/js/shared/cloud.js` (`log`), `cloud/worker.js` (`rolesFor`, `packOk`).
- Cyberpunk RED, the campaign moves: `docs/worlds/cyberpunkred/pins.js` (`handOver`, `callBack`, `offered`, `takeOver`, `follow`, `leave`, `seats`),
  page `docs/worlds/cyberpunkred/camps.js`.

**How it works (D&D, the seat):**
- The items stay with the site's DM. One field says who runs it, another that the DM only plays:
  `{ name: 'The Lamp Road', who: [3, 5], dm: 5, seat: true }`. `dm` must be one of `who`.
- In "Settings and players", under "Who runs it", pick a player. They now see and change what the DM does.
- With somebody else running it, a tick appears: "I play in this one: hide its DM notes and secrets from me". From then on the server holds the
  secrets back and refuses the DM's changes there.
- Taking the tick away asks first, and is written in a log that the new runner sees on the campaign's card.

**How it works (Cyberpunk RED, the campaign):**
- An item can't change owner. So "Let somebody else run it" makes a copy as text, cut into pieces of 9,000 letters, that only the chosen person gets.
  The campaign notes who it is offered to (`heir`).
- That person sees the offer and presses "Run it from now on". `takeOver` saves everything as their own with new ids, corrects every link between
  them, and keeps `from: <old id>`. The old game master becomes a player.
- Each player's own things (character, notes, pins) move along when they next open the page (`follow`). Then the old campaign is cleared away.
- Changed your mind before they said yes? "Keep it after all".
- "Leave the campaign" is a message too: the game master's page takes the player off the list (`seats`).

**Which one to take:** the seat is quicker and can be undone, but needs a server that knows roles, and one account that owns everything. In a kind `a`
game, where whoever makes a campaign owns it, take Cyberpunk RED's. Astroprisma has a third way for when the runner is only away: see
[Voyage](#voyage-the-game-itself-is-the-campaign).
**To copy it:** keep the list of link fields (`AT` in `docs/worlds/cyberpunkred/pins.js`) complete. A field you forget points at the old campaign.
**Watch out:**
- `offered` accepts only when every piece has arrived and the sender really owns the campaign. `follow` checks that the old owner really gave it away,
  so nobody can invent a `from` and collect other people's characters.
- The hidden seat keeps honest people honest. A site owner can still find things elsewhere; the page says so.

**Example tutorial:** (1) You run "The Lamp Road" and want to play for once. Open its settings and choose the friend who takes over. (2) In a book
where the campaign itself moves, your friend gets an offer and has to say yes. In D&D the change comes at once, and you tick that you only play. (3)
Open the campaign again: you're a player now, and hidden places are gone from your map. (4) Your friend sees all of them. (5) Your own character is
still yours.
**Tests:** `tests/test_cpr_city.mjs`; for D&D `cloud/test_cloud.mjs`, `tests/test_campaigns.mjs`.

## A campaign any player can run

**What it does:** Anyone with a code starts a campaign, invites other players and is its game master: they build it, hide and reveal, and run its fights. The others see only what they're shown.
**Take it when:** always, in every game with campaigns (the owner's rule, 2026-12-28).
**Where:**
- Starter: `systems/starters/campaigns.js` (`newCampaign`, `isGm`, `table`, `crewOf`, `mayTouch`, `lookAs`, `letRun`), with `seeFor` from `systems/starters/secrets.js`.
- Teens in Space, Call of Cthulhu, Cyberpunk RED, Astroprisma: whoever makes the item owns it and runs it. `isGm` in `docs/worlds/teensinspace/store.js`, `isKeeper` in `docs/worlds/cthulhu/table.js`, `start` in `docs/worlds/cyberpunkred/camps.js`, `newVoyage` in `docs/worlds/astroprisma/voyage.js`.
- D&D: `newCampaign` in `docs/js/story/campaigns.js`, `may` in `docs/js/shared/saved.js`, `rolesOf` and `viewAs` in `docs/js/shared/savedrules.js`, `putItems` and `joined` in `cloud/worker.js`.

**How it works:**
- **Owner = game master.** One item of kind `a`: `{ g: '<id>', t: 'camp', name: 'The Lamp Road', who: [4, 5], over: false }`, sent to its owner, to `who`, and to the site's DM (0). No role to ask for, nothing to approve.
- **Inviting:** the people in `cloud.who().mates`. Codes are the site's DM's: a player never makes one. For the site's DM that list is empty: take `players` for them, as `guests` in `docs/worlds/cyberpunkred/store.js` does.
- **A character joins from its player's side.** Being named in `who` shows somebody the campaign, but gives its game master nothing of theirs. Only when the player puts a character in it (`ch.camp`) do its health and uses become the game master's to see and change, until it's taken out. Both have to be true: `crewOf`.
- **Revealing** is the same as for the site's DM: by hand and along a quest line, see the section above.
- **See it as:** the game master looks as one of the players (`lookAs`), and gets only what the server would send that player.
- **Published campaigns:** the hidden part is in a pack `dm-<id>-<campaign>`, which only the site's DM gets. To let a player run it, the DM saves an item of their own `{ g: '<id>', t: 'runs', from: '<campaign>', who: [4] }` (`letRun`), and the server opens that pack for them (`mayRun` in `cloud/worker.js`). Naming a published campaign in your own item opens nothing. The button: "Who may run it?" on a mission's page in Cyberpunk RED (`letRun` and `runners` in `docs/worlds/cyberpunkred/store.js`, `job` in `gigs.js`). `dm-` packs don't come with `cloud.shared()`: list them with `cloud.mine()` and fetch each one (`hidden` in `docs/worlds/cyberpunkred/data.js`). A link to something hidden needs its name in the text itself, because a player's page can't look it up.
- D&D is different for old reasons: its campaigns belong to the DM's account. The Worker saves a player's new one as the DM's, with `dm` and `by` set to the player, and takes nothing else about roles from the browser. 20 a player at most.

**To copy it:** the starter for the rules, and the Teens in Space list of campaigns for the page. D&D's version leans on its own kinds of items: don't copy that one.
**Watch out:**
- Every "only the DM" in a page must ask "does this person run *this* campaign?", not "is this the site's DM?". One person is game master in one and player in the next.
- The server decides, not the page. Test with two players: what does the other one really receive?
- Somebody joins or leaves: send what was shared before again, or stop sending it (`settle` in Teens in Space).
- Deleting: a game master can only delete their own things. What players wrote stays theirs.

**Example tutorial:** (1) Open Campaigns and press "Start a campaign". Call it "The Lamp Road" and tick a friend. (2) Make a place "The inn" and show
it to everyone, and a place "The cellar" that stays hidden. (3) Look as your friend: only the inn is there. Go back to yourself. (4) Your friend opens
the campaign and puts a character in it. Now you see that character at your table. (5) Show the cellar: it appears for your friend.
**Tests:** `cloud/test_cloud.mjs` ("a player starts a campaign of their own"), `tests/test_starters.mjs`.

## Who sees what

**What it does:** Every bubble, pin and string is hidden, for everyone, or for chosen people. Secrets never reach a player's browser. The game master can look "as" a player.
**Take it when:** always, if anything is secret. **Skip it when:** solo games.
**Where:**
- Rules: `docs/js/shared/savedrules.js` (`viewFor`, `viewAs`, `sees`, `seeOf`, `tidy`, `merge`), used by both the page and the server, `cloud/worker.js`.
- D&D buttons: the methods `seeBox`, `readSee`, `askSee` and `share` of `Story` in `docs/js/story/storycore.js`.
- Kind `a` version: `docs/worlds/teensinspace/store.js` (`seeFor`, `put`, `settle`, `tidyUp`).

**How it works:**
- `see` on an item is `'none'`, `'all'`, `'dm'` or a list of player numbers. New things start hidden.
- **Story kinds (D&D):** the server takes `secret`, `read`, `fights`, `loot`, `src` and `tables` out for anyone but the owner. It also hides pins on hidden bubbles, strings with a hidden end, hidden map marks, and moves a visible bubble out of a hidden one.
- **Kind `a` (every other game):** the server only checks `see` on the whole item. It strips no fields and hides nothing by nesting. So:
  - A secret goes in a second item with `see: 'none'` (Teens in Space: id `gm<id>`, `d.t: 'gm'`, `d.of`), joined again only on the owner's page.
  - `d.sh` keeps what was asked (`none`, `crew`, `gm`, or numbers). `see` is worked out from it as numbers.
  - `settle` works `see` out again after any change of members or of what is shown. A pin on a hidden board goes to nobody.
- "See it as": D&D calls `viewAs`. Teens in Space filters on the page with `sees`.

**To copy it:** another game may not use the D&D kinds, so copy the kind `a` way.
**Watch out:**
- Never put a secret in a field of a shared kind `a` item "and just not draw it". It is in the player's browser.
- `settle` can only change your own items, so call `tidyUp` on each visit and when news arrives.
- `tidy` gives kind `a` items `up: ''`. Keep nesting in `d.up`.
- Story kinds get missing fields filled in; kind `a` items don't. Merge defaults when reading.

**Example tutorial:** (1) Make a place "The inn" and one called "The cellar". Both have a dashed edge: hidden. (2) Choose who can see the inn:
everyone. (3) Write in the inn's "Only you" part: "The cook is a spy." (4) Choose a player under "See it as". The inn is there, the cellar isn't, and
there's no word about the cook. (5) Go back to yourself and show the cellar to that one player only. (6) Look as somebody else: they still don't have
it.
**Tests:** `tests/test_story.mjs`, `tests/test_teensinspace.mjs`, `cloud/test_cloud.mjs` (the server's side).

## Revealing the story, by hand and along a quest line

**What it does:** Everything in a campaign starts hidden. The game master shows it piece by piece with one press. And when somebody is asked to find a person or thing, the next place of that quest line appears by itself.
**Take it when:** always, when a game has campaigns or a story (the owner's rule, 2026-12-28: `WORLD-BOOK-RULES.md`, Rule 4). Take **both** parts. **Skip it when:** solo games.
**Where:**
- By hand: "Places this leads to", `docs/worlds/teensinspace/board.js` (`revealBox`) and `docs/js/story/storyboard.js` (`revealBox`).
- Along a quest line: `systems/starters/quests.js` (`ready`, `give`, `finish`, `takeBack`, `heard`). **No game has it yet** (checked 2026-12-29); the owner asked for it as part of the template.
- The nearest things that exist: Cthulhu's [Detective board](#detective-board) hangs up what a ticked clue leads to, and Astroprisma's [faction stories](#faction-stories-and-scripted-tales) open a level when a number is reached.

**How it works:**
- By hand: a bubble lists the places it names, the place where somebody it names is, and places tied to it by a string. A tick shows that one place: its name and About text, never what's inside it or the notes.
- A quest line is a list of steps. Each says who or what is looked for, which places appear, and what it leads to:
  ```js
  { id: 'bell', name: 'The lost bell', steps: [{ id: 'a', asks: ['Old Mira'], shows: ['mill'], next: ['b'] }, { id: 'b', asks: ['the bell'], shows: ['cave'], hold: true }] }
  ```
- Three things give a step: the game master presses "Asked to find Old Mira" (`give`); the step before it is finished (`finish`); or somebody writes the request in the campaign, player or character: "Can you find Old Mira?" (`heard`).
- `heard` only looks at steps that are next in line. A player who guesses a name from further on gets nothing, and doesn't learn that it exists.
- `hold: true` keeps a step for the game master's own press: a twist, an ambush.
- Each gives `{ line, show, hide }`. Show the places in `show` as a tick would, and tell the game master with an Undo (`takeBack`).

**To copy it:** copy the starter to your game's folder. Save each line as an item only the game master gets (`see: 'none'`). In a ready-made campaign, fill the lines from the book's own "leads to": never invent a link the book doesn't have.
**Watch out:**
- Run `heard` on the **game master's page**, when players' notes arrive (as `settle` does). A player's page must not have the line: it's one big spoiler. So with the game master offline it waits until they're back.
- Run it on new messages only, not on every redraw, or a place that was hidden again pops back up.
- Showing a place inside a hidden one: check that your map draws it (D&D moves it out of the hidden one).
- Hidden story from a book's pack: see "Private packs and expansions" in [foundation.md](foundation.md#private-packs-and-expansions). A pack `game-<id>-...` goes whole to every player.

**Example tutorial:** (1) Make a place "The mill" and leave it hidden. (2) Make a quest "The lost bell" with a step: looking for "Old Mira", shows
"The mill". (3) Look as a player: no mill. (4) Write a note as somebody at the inn: "Can you find Old Mira?" (5) Look as a player again: the mill is
there, its secrets aren't. (6) Press Undo, then show the mill with its tick instead.
**Tests:** the quests part of `tests/test_starters.mjs`; for who gets what, `tests/test_story.mjs`.

## Bubble map

**What it does:** Bubbles inside bubbles, as deep as you like: a land holds towns, a town holds houses. Zoom in, drag, drop one into another, tie two with a labelled string.
**Take it when:** the story has places, people and links between them. **Skip it when:** the game already has its own map (hexes, a chapter list).
**Where:**
- D&D: `docs/js/story/storymap.js` (`mapView`, `colorOf`).
- Teens in Space: `docs/worlds/teensinspace/map.js` (`mapView`, `colorOf`) and `docs/worlds/teensinspace/orbits.js`: planets and moons instead of bubbles in bubbles. More in `systems/maps-and-look.md`, "Nested story map".

**How it works:**
- A bubble's `x`, `y` and `r` are fractions of its parent, so moving the parent moves everything in it.
  ```js
  { kind: 'b', up: 'town1', see: 'none', d: { type: 'place', name: 'The Tin Kettle', x: 0.2, y: -0.3, r: 0.25, color: 'yellow', text: 'A noisy inn.', secret: 'The cook is a spy.' } }
  ```
- Types: place, person, group, event, item, quest, lore (`TYPES`). Ten colours (parchment, yellow, orange, red, pink, purple, blue, teal, green, grey) with names the user can change (`COLORS`). Any other word is dropped on saving. Pressing a colour in the list of names lights up only the bubbles of that colour.
- It is one SVG. The camera is kept relative to the bubble you are in, so it stays sharp at any depth.
- A bubble shows what's inside once it is big enough on screen. A string to something not visible is drawn to its nearest visible parent.
- `spot` in `docs/js/shared/savedrules.js` finds free room for a new bubble.
- Works by touch, mouse and keyboard, and respects "less motion".

**To copy it:** for orbits take the two Teens in Space files; for bubbles inside bubbles take D&D's and leave out the template buttons and the fight badge. It needs a `Story` object (`S`) and the shared `docs/js/shared/ui.js`, `docs/js/shared/savedrules.js` and `docs/css/story.css`.
**Watch out:** don't turn positions into pixels; the nesting breaks. Two people can move bubbles into each other: `Story.refresh` opens such loops, keep that part. Deleting a bubble must ask first: do the ones inside move out, or go too?
**Example tutorial:** (1) Press "Add a bubble" and call it "Mossbridge", a place. (2) Make a second one, "The Tin Kettle", and drag it onto
Mossbridge: it slips inside. (3) Zoom in on Mossbridge until you see the inn in it. (4) Make a person, "Marta", next to the town. Press "Tie a
string", then Marta, then the inn, and write "owns". (5) Drag Mossbridge aside. The inn comes along and the string stretches with it.
**Tests:** `tests/test_story.mjs` (`spot` and nesting).

## Cork boards

**What it does:** Every bubble has a board, and so does the front of the campaign. Pin notes, lists, pictures, sheets, music, links and other bubbles; tie them with yarn. A side page holds the bubble's text.
**Take it when:** you take the bubble map, or want a free-form page for one thing. **Skip it when:** plain notes in a list are enough.
**Where:**
- D&D: `docs/js/story/storyboard.js` (`boardView`, `WIDE`).
- Teens in Space: `docs/worlds/teensinspace/board.js` (`boardView`, `PINS`, `WIDE`).

**How it works:**
- A pin's `up` is its board. `x`, `y`, `w`, `h` are pixels. Its type picks how it is drawn.
  ```js
  { kind: 'p', up: 'inn1', see: 'all', d: { t: 'list', title: 'To buy', items: [{ t: 'Rope', done: false }], x: 40, y: 60, w: 220, h: 160, color: 'blue' } }
  ```
- The side page: words to read aloud, About (players see it), Only you (secret), what's inside, strings, where it is mentioned.
- "Places this leads to": the places a bubble names or is tied to, each with a tick that shows that one place to the players.
- A picture can have marks that open bubbles: see the next section.
- Double-click for a note. Paste or drop pictures and links. Under 760 px the pins become one column; a button switches between free and column by hand.
- "Sort" lines up your own pins by kind, colour, tag, date, name or newest first, with one Undo. In a column it only changes the order on the page.
- `typing` saves shortly after the last key, and one stretch of typing is one undo.

**To copy it:** take the Teens in Space file. Replace what the `sheet` pin draws, the placeholders and the text formatter `md`. The D&D board also shows fights, shops, treasure, roll tables, a people row, stat block pins and PDF page links: each comes from a D&D file. Add your own version only if the game has such a thing.
**Watch out:**
- Don't redraw while someone types or drags. The view returns `{ refresh, busy, end }`, and the page waits while `busy` is true. Always call `end`.
- For a kind `a` game, `d.t` already says what the item is. The pin's own type moves to `d.kind`.
- `docs/css/story.css` is made for light paper. A dark book must give pins, chips and pop-ups their own background **and** ink. In `docs/worlds/teensinspace/ts.css` pins are dark see-through sheets, tinted with the pin's colour (`--c`), with light ink.

**Example tutorial:** (1) Open a bubble, say "The Tin Kettle". Next to its text is an empty board. (2) Press the button for a note and write "Marta
owes us a favour". (3) Press "Pin something else" and pick a checklist: "Rope", "Lamp oil". (4) Press "Tie a string", then the note, then the list.
(5) Drag the note: the string follows. (6) Press "Sort" and choose "By kind". Too tidy? One Undo puts everything back.
**Tests:** `tests/test_story.mjs`, `tests/test_teensinspace.mjs`.

## A picture with places marked on it

**What it does:** Open a pinned picture big, zoom and drag it, and press on it to mark a place. A mark has a name and can open a bubble. Any drawn map
becomes a map with links.
**Take it when:** you have boards and people bring their own maps. **Skip it when:** the map is made from data: a [plan map](#plan-maps) links its rooms by itself.
**Where:** `look` in the `Story` class of `docs/js/story/storycore.js`, and its copies in `docs/worlds/teensinspace/story.js` (`Story`) and
`docs/worlds/cthulhu/story.js` (`Story`). What players get of it: `viewFor` in `docs/js/shared/savedrules.js`.
**How it works:**
- Marks sit on the picture's pin. `x` and `y` are parts of the picture, so they fit at any size:
  ```js
  { t: 'picture', title: 'The valley', marks: [{ x: 0.4, y: 0.7, to: 'mill1', label: 'Old Mill', hid: true }] }
  ```
- "Mark a place" is a switch. The next press on the picture opens a small window: which bubble it goes to (or none), its name, and for the game master
  a tick to hide it. Without a name it takes the bubble's.
- The game master's new marks start hidden. In D&D the server takes hidden marks out, and marks to bubbles that person can't see.
- In Teens in Space and Cthulhu hidden marks go into the game master's secret item, because nothing is taken out of a kind `a` item.
- If the picture is a plan map, a press on a room opens that room's bubble without any mark.

**To copy it:** take `look` from Teens in Space, with the part of `Story` that splits hidden marks off.
**Watch out:**
- Keep marks the same size on screen while zooming: the picture is scaled, so scale the marks back.
- In Teens in Space a mark to a bubble a player can't see is only left out on the page, so its name is in the raw data. Hide the mark as well.
- A picture of a map can show secrets by itself. Pin a players' version.

**Example tutorial:** (1) Pin a picture of a map on a board. (2) Press "Open it big", then "Mark a place", then press the spot where the mill stands.
(3) Choose the bubble "Old Mill" and press "Mark it". A little flag appears. (4) Press the flag: you're in the Old Mill. (5) If you are the game
master, the flag starts hidden. When the players have found the mill, right-click the flag and take away the tick at "Hide this place from players".
**Tests:** `tests/test_story.mjs` (hidden marks stay hidden).

## Maps from the map builder, saved to a campaign

**What it does:** Every book has a "Map builder" in its menu. Whoever runs a campaign draws a battle map there and saves it to that campaign. On its storyboard,
"Saved maps" lists them with a picture: open one again, or delete it. Players get nothing of them, not even a name.
**Take it when:** a game has campaigns that somebody runs. The tab in the menu comes by itself, so without "Saved maps" people could save maps and never find them back.
**Skip it when:** nobody runs a campaign.

**Where (all SHARED: import it, never copy it):**

| File | What it does |
|---|---|
| `docs/js/app.js` | puts "Map builder" in every book's menu and opens it at `#/<at>/mapbuilder` (D&D: `#/mapbuilder`) |
| `docs/js/maps/builder.js` (`builderPage`, `tab`) | the page with the builder in it, and all that the builder may ask of the book |
| `docs/js/maps/keep.js` (`saveMap`, `mapsOf`, `drawingOf`, `runs`, `runners`, `settle`) | saving, reading, and who may |
| `docs/js/maps/list.js` (`savedMaps`) | the "Saved maps" list |
| `docs/js/maps/play.js` (`spotPart`, `spotPress`, `linkOf`, `putLink`, `mapPart`, `mapChoice`, `toTable`, `anyone`, `opened`, `openFor`, `watchTable`) | a map on a bubble, and the live table |
| `docs/js/maps/templates.js` (`library`) | everybody's templates: their own, the shared ones, and for the owner every player's |
| `docs/js/maps/travels.js` | travel maps: saving them to a campaign, and what its players get to see |
| `docs/css/maps.css` | its looks. It loads itself, and takes its colors from the book |
| `docs/maps/` | the builder itself: a copy, made in the owner's private folder. Never change it by hand. A room's "Above it" says whether it has a roof; the live table guesses the rest (`docs/maps/table/roofs.js`) |

**Who has it:** all six games have the tab. A map on a bubble, "Set it up to play" and "Join map" are in D&D, Lancer, Cyberpunk RED, Call of Cthulhu and Teens in Space. Astroprisma has no fights on a map: there the crew can draw their ship instead.

| Book | Where to look | How it fits in |
|---|---|---|
| D&D | `mapsTab` in `docs/js/story/story.js` | a tab of the storyboard, for whoever runs that campaign |
| Teens in Space | `mapsTab` in `docs/worlds/teensinspace/story.js` | the same, in its own storyboard |
| Call of Cthulhu | `savedView`, `tabsOf` and `leaveMaps` in `docs/worlds/cthulhu/table.js` | one of the campaign's tabs, beside the detective board |
| Cyberpunk RED | `maps` in `docs/worlds/cyberpunkred/camps.js`, the button in `docs/worlds/cyberpunkred/city.js` | a button above the city, and a page of its own |
| Astroprisma | `mapsView` in `docs/worlds/astroprisma/voyage.js` | a button in the voyage's heading, and a page of its own |
| Lancer | `maps` in `docs/worlds/lancer/galaxy.js` | a button above the star map, and a page of its own |
| The blank book | `maps` in `docs/worlds/_template/pages.js` | the smallest version. A book that starts from the blank one has it already |

### Step by step into a new World Book

1. **The menu.** Nothing to do. When the book is in `docs/js/shelf/books.js`, `docs/js/app.js` adds "Map builder". Don't make a page called `mapbuilder` yourself (`tests/test_maps.mjs` checks).
2. **The campaigns.** The builder asks the book's `campaigns()` (in its `pages.js`) which ones there are, and shows those this person runs. It has to give `{ id, name, over }`.
   The campaign has to be an item of kind `a` with `g: '<id>'`, whose **owner is its game master**: that's how `runners` knows who runs it. Does the game decide that some other way? Then add a line to `runners` in `keep.js` and a check to `tests/test_maps.mjs`.
3. **The server.** Nothing beyond what every game needs: `<id>` in `GAMES` in `cloud/worker.js`. Until that's online, nobody but the owner can save.
4. **The tab.** Give the storyboard one more address, such as `#/<at>/c/<campaign>/maps`, and a link to it, both **only for whoever runs the campaign**. On that page:
   ```js
   import { savedMaps } from '../../js/maps/list.js';
   const stop = savedMaps(host, { game: '<id>', camp: campaign.id, at: '#/<at>/mapbuilder' });
   ```
   `host` is an empty element on the page. `savedMaps` fills it, draws it again when something changes, and has the buttons. Call `stop()` when the page closes.
   Check on the page itself too, not only on the link: somebody can type the address. A player who does goes to the storyboard.
5. **"See it as a player".** If the storyboard has that, hide the tab while it's on. It has to look as it does for them.
6. **Leaving.** If the book draws outside its page (a sky, music, a card that walks along), let `pages.js` export `leave()`. It's called when the builder comes over the page.
7. **Creatures.** The builder suggests names from the book's packs. Add the game to `FOES` in `builder.js` with the lists that hold its creatures.
8. **Ready-made looks.** The builder starts in a look and a grid that suit the game, and with its colors. A new game gets the ordinary ones until it's added in the private builder folder (`games.mjs`). Ask the owner's map maker chat, or say so in your report.
9. **The tutorial.** The owner's rule: every tab has one. The builder teaches itself ("Show me how"). In the book's own tutorial, add a step that points at "Saved maps" and says what it's for.
10. **Try it as two people:** one runs the campaign, one plays in it. The player has no tab, gets nothing by typing the address, and what the server sends them has no trace of the map.

### A map on a bubble, and playing on it (Lancer)

Whoever runs the campaign gives a bubble one of the saved maps. The bubble keeps only the map's id, **in its secret**, so a map changed later is changed there too and players
never hear of it. "Set it up to play" makes the drawing into a finished map and hands it to the live table, which makes its own copy for that fight and shows it to the players only
when the game master says so. How the table itself works: [The live table](play.md#the-live-table-a-shared-battle-map).

**The short way (D&D, Cyberpunk RED, Call of Cthulhu, Teens in Space):** the link is a small item of its own that only goes to whoever runs the campaign.
- In the panel: `spotPart({ game, camp, node, at })`. It gives nothing to players. Leave it out for people, items and the example story.
- In the page's click handler: `if (b.dataset.spot) return spotPress(b, { game, camp, name, done })`. The table looks up the game's creatures itself (`foes()` in `docs/maps/table/site.js`).
- Once, when the book opens and somebody is signed in: `watchTable('<id>')`, for the "Join map" pop-up.
- `tests/test_maps_books.mjs` checks all of them: add the new game to its list.
**Another home for a map than a campaign:** export `mapHomes` (`list`, `has`, `get`, `save`) from the book's `pages.js`. The builder then offers it too. Astroprisma: `docs/worlds/astroprisma/shipmap.js` (`mapHomes`, `shipMapPart`, `shipMapView`), the crew's own ship, for everyone aboard to see.

**The long way (Lancer), with the link in the bubble's own secret:**

1. In the bubble's panel, for the game master: `mapPart({ game, camp, map, btn, at, node })`. `map` is the id in the bubble's secret, `btn` the book's own button.
2. Its buttons say `map:<bubble>` and `play:<bubble>`. On `map`, open a window with `mapChoice(game, camp, on)` and keep the answer in the secret. On `play`, call `toTable(id, game, camp)` straight from the press, or the browser blocks the new page. Both: `press` in `docs/worlds/lancer/galaxy.js`.
3. **"Join map":** once, when the book's pages start: `watchTable('<id>', () => <is one of its pages open?>)`. When the game master opens the board to the players, the table tells the site, which saves a small item
   in the campaign (kind `a`, `t: 'table'`) for everybody in it, and their pages show a pop-up that opens the table in 3D. "Not now" leaves a small button. Closing the map takes the item away.
   Somebody already waiting at the table gets the same question there, and the map stays covered until they join.

### How it works

- A map is an item of kind `a`: `{ g: game, t: 'map', v: campaign, name, did, map: { v, grid, cols, rows, floors, pic, z } }`. `did` is the drawing's own number, `pic` a small picture, `z` the whole drawing, packed (`pack`, `unpack`). D&D's first campaign has no number: there `v` is empty.
- `see` is the campaign's other runners, or `'none'`. `settle` puts it right after a D&D campaign changes hands.
- Saving the same drawing to the same campaign again replaces it. A drawing also stays on the computer it was made on.
- The builder runs in a frame and only talks to the book through `window.worldbookMaps`: `game`, `me`, `creatures`, `camps`, `saved`, `get`, `save`.

- **Templates** (kind `a`, `t: 'tpl'`): part of a map to use again, in any campaign and any book. They belong to a player, not to a campaign. "Add to shared" lets every player use one; the owner has a list of each player's.
- **Travel maps** (`t: 'travel'`, and `t: 'trip'` for the players): whole regions or star sectors, with the parts nobody has been to covered. Players only get the `trip`: what's uncovered, and nothing of the rest. They find it on the builder's start screen.
- **Cell doors** (`kind: 'cell'` in the drawing, `bars: true` on an ordinary door in the finished map): shut like a door, seen through like a window. They start locked.
- **Railings** (`kind: 'rail'` in the drawing, `rail: true` on a `window` in the finished map): can be climbed over for one extra space, and everyone sees and shoots over them. Drawn by dragging along the lines, also in the middle of a room.
- **Objects come in sets** (nature, fantasy, spaceship, city, 1920s, battlefield), each in three versions, from new to ruined. `docs/maps/sheets/basic.json` lists them under `themes`. A map may mix them.
- **Light and special areas, and things that change during play** (a bridge falls, a room floods) are in the drawing itself. In the finished map they're `zones` and `dm.changes`. The live table acts on them.
- **A picture to trace** stays in the browser it was chosen in. It's never saved to the site.

**Watch out:**
- The drawing **and its picture** hold the secrets. To show players a map, give them only `map` out of `finish()` in `docs/maps/maker/studio/convert.js`.
- A map has no `sh`. Code that works out who sees a campaign's items has to leave those without `sh` alone, as `settle` in every game's store does. Otherwise the maps go to everybody.
- Another game master takes over: Lancer and Cyberpunk RED hand everything in the campaign over, maps too. In Astroprisma, whoever takes the helm doesn't get them; they stay with whoever drew them.
- A test that runs without a browser may have no `addEventListener`, which `list.js` needs through `ui.js`. Astroprisma therefore loads `list.js` only when the page opens.
- An item may have 130000 letters. A bigger map is refused in plain words.
- Drawing needs a computer; a small screen gets a message. "Saved maps" works on a phone.

**Example tutorial:** (1) You run "The Lamp Road". Open "Map builder" and press "Small dungeon". (2) Move a door, add a chest. (3) Press "Save to a campaign"
and choose The Lamp Road. (4) Open that campaign and press "Saved maps": there it is. (5) Press "Open in the map builder", change something and save it again: still one map.
**Tests:** `tests/test_maps.mjs`, and the blank book's tab in `tests/test_template_book.mjs`.

## Links between names

**What it does:** Write a bubble's name anywhere and it becomes a link, with a small preview. Each bubble lists where it is mentioned.
**Take it when:** you have named things and free text. **Skip it when:** links must be exact ids only.
**Where:** `docs/js/shared/textlinks.js` (`linkIndex`, `findLinks`, `linkUp`, `mentions`, `previews`). Used by `linked`, `rich`, `near` and `mentions` in `docs/js/story/storycore.js`.
**How it works:**
- `linkIndex` takes the bubbles this reader can see, so a hidden name is never given away.
- A bubble also answers to its other names (`d.aka`, split by commas), and to its name without "The".
- `[[Name]]` or `[[Name|other words]]` forces a link. When nothing has that name, an editor gets a button that makes the bubble.
- A one-word name needs its capital in the text, so ordinary words stay ordinary.
- Two bubbles with one name: `near` picks the closest in the tree.

**To copy it:** import it, don't copy it. It is free of game rules. Pass your own `creature` function to look up other pages.
**Watch out:** `linkUp` writes addresses that start with `#/story/b/`. Another game must rewrite the `href` of every `a[data-wl]` afterwards, as `linked` does in `docs/worlds/teensinspace/story.js`.
**Example tutorial:** (1) Make a person called "Marta Quill". (2) Open another bubble, "The Tin Kettle", and write in its text: "Marta Quill runs this
inn." (3) Read the text again: her name is a link now. Hold the mouse over it for a small preview, or press it to go to her. (4) On Marta's page, look
for where she is mentioned: the inn is in that list, and nobody had to put it there. (5) Write "[[Old Mill]]" somewhere. There's no such place yet, so
you get a button to make it.
**Tests:** `tests/test_story.mjs`.

## Journal

**What it does:** Lists every bubble and note of the story, to search, filter, group and sort.
**Take it when:** you have boards. **Skip it when:** a dated log is enough: Astroprisma's voyage and Cthulhu's case do that.
**Where:**
- D&D: `docs/js/story/journal.js` (`journalView`).
- Teens in Space: `docs/worlds/teensinspace/journal.js` (`journalView`).
- A log with a tab for each person: the function `journal` inside `docs/worlds/astroprisma/voyage.js` (not exported).

**How it works:**
- It stores nothing: it reads the bubbles and pins. "Write an entry" makes a note pin on the board you pick under "Goes on"; the front board is only the first choice.
- Filters: about whom, kind, tag, colour. Groups: place, link, kind, tag, date, colour, who sees it. The choice is kept in the address.
- It draws 300 cards, then "Show the rest".
- The voyage kind is different: the game writes lines itself (moves, rolls, purchases) and players add their own as separate `note` items. Each person's lines are in their own chat colour, and a line you wrote can be edited or deleted later.

**To copy it:** the Teens in Space file. It differs from the D&D one in imports, the missing session button, its own card colour, and a block "Only you see this" that shows the owner's secret text apart from the rest.
**Watch out:** players can't write into the game master's item, so each player's line must be an item of its own. Cap an automatic log: voyage and case both keep 400 lines.
**Example tutorial:** (1) Open the Journal. Every place, person and note of your story is there in one list. (2) Press "Write an entry", call it
"Session 5: the mill" and choose under "Goes on" which board it is pinned to. (3) Type "mill" in the search field: only what has that word stays. (4)
Clear it, and group the list by place. Your entry now stands under the board you chose. (5) Go to that board: the same note hangs there.
**Tests:** `tests/test_story.mjs`.

## The party's own pages, the story guide and the switches

**What it does:** "Our notes" in every campaign: a bubble board the whole party fills together, places people marked, a calendar, the story guide, the page "What I need tonight", and "What we use", where whoever runs the campaign switches parts on and off.
**Take it when:** a group plays more than one evening. **Skip it when:** the voyage itself is the campaign (Astroprisma).
**Where:** shared, in `docs/js/together/`:
- `docs/js/together/keep.js` (`team`, `peopleOf`, `T`, `hand`, `latest`): what is saved and who may change it. `docs/js/together/page.js` (`partyPages`): the tabs. `docs/css/together.css`.
- `docs/js/together/board.js`: the party's board. `docs/js/together/marks.js` (`marksOn`, `markIt`, `badge`, `forMap`): marked places, also as flags on a story map. `docs/js/together/daypage.js`, `docs/js/together/daysums.js` (`calOf`, `dateOf`, `dayOf`): the calendar.
- `docs/js/together/guide.js` (`stepsOf`, `nextUp`, `forTonight`, `bring`, `filled`, `toText`, `fromText`, `saveText`, `addBeat`, `suggest`): the story guide. `docs/js/together/tonight.js`: tonight.
- `docs/js/together/options.js` (`OPTIONS`, `usesOf`, `optionsBox`, `readOptions`, `saveOptions`): the switches.
- Each game joins in with one small file: `docs/js/story/partypages.js` (D&D), `docs/worlds/teensinspace/together.js`, `docs/worlds/cyberpunkred/together.js`, `docs/worlds/lancer/together.js`, `docs/worlds/cthulhu/together.js`.

**How it works:**
- Every thing is an item of its own, kind `a`, with a `t` that starts with `tg-`. Somebody else's item can't be changed, so a player who moves another's bubble saves a `tg-hand`: the newest one counts.
- In D&D a player isn't told who else plays, so these items are `see: 'all'` with `camp`, and `savedrules.js` (`MIDDLE`) keeps them inside the campaign. The guide and tonight's list are `see: 'none'`.
- **The guide** is a row of beats with a kind (main, can be skipped, one of several ways, at a set time), what it leads to, what has to come first, and ties to places. `[[names]]` link like everywhere else. It can also be written as one document; ticks and ties are kept by name.
- **Ready-made campaigns** bring their guide in their private pack (`guide` in `dm-camp-<slug>`), made only from the book. Where the order is open, or the book wasn't there to check, the beat says so.
- **Tonight** gathers what the next beats need: places, people, fights, maps, handouts. It reads the guide, and works without one.
- **The switches** are one shared item, `tg-uses`. What isn't in it has its default. Switching off only hides a page: nothing is deleted.

**To copy it:** copy the smallest joining file (Lancer's), give it the game's places and people, put `optionsBox` in the form that starts a campaign, and a link to "What we use" on the campaign's card.
**Watch out:** saving the guide as a document must keep the ties of beats that were there already. Never put `tg-step` or `tg-night` in `MIDDLE`: they hold secrets.
**Example tutorial:** (1) Start a campaign. Under "What does this campaign use?" tick only what you need; the calendar is off at first. (2) Open "Our notes". The board belongs to everybody: add "The locked well" as a question. (3) On the story map, right-click a place and press "Mark it for the party": everybody sees your flag. (4) As the one who runs it, open "Story guide" and add your first beat; type `[[` to link a place. (5) Open "Tonight": what that beat needs is already there.
**Tests:** `tests/test_together.mjs`, `tests/test_together_online.mjs`.

## Carrying the storyboard and campaign to a third game

**What it does:** The full map, boards, journal and campaign, in a game of your own. Teens in Space did it first; this is what it took.
**Take it when:** your game has a game master and a written story. **Skip it when:** Voyage or Case file fits better.
**Where:** copy from `docs/worlds/teensinspace/story.js` (`Story`, `storyView`, `leave`), `docs/worlds/teensinspace/map.js`, `docs/worlds/teensinspace/board.js`, `docs/worlds/teensinspace/journal.js`, `docs/worlds/teensinspace/store.js`, `docs/worlds/teensinspace/games.js`, and the routes in `docs/worlds/teensinspace/pages.js`. Did you start from `docs/worlds/_template/`? Then its `store.js` already has campaigns, `settle`, secrets and the crew: copy only the story files, and compare names.

**D&D and Teens in Space side by side:**

| | D&D | Teens in Space | Why |
|---|---|---|---|
| Saved as | kinds `b`, `p`, `s`, `k`, `g` | all kind `a`, with `d.g` (game) and `d.t` (`b`, `p`, `s`, `key`, `gm`, `camp`) | the story kinds belong to D&D |
| Which campaign | walk up `up` to the front | `d.v` on every item | direct, no first campaign without an id |
| Nesting | `up` | `d.up` | `tidy` empties `up` on kind `a` |
| Pin type | `d.t` | `d.kind` | `d.t` is taken |
| Missing fields | filled in by `tidy` | defaults (`START`) in `docs/worlds/teensinspace/story.js` | kind `a` is saved as given |
| Secret text, read aloud, hidden marks, GM tags | fields the server strips | a second item `gm<id>`, `see: 'none'` | the server strips nothing from kind `a` |
| Who sees | `see`, worked out by the server | `d.sh` is the wish, `see` the list of numbers, kept right by `settle` | the server doesn't know the campaign |
| Runs the game | the site's DM, a player they chose, or the player who made it (`by`) | whoever made the campaign | any player can be GM |
| See it as | `viewAs` | `sees`, on the page | same reason |
| Orphans and loops | `viewFor` | the `Story` class in `docs/worlds/teensinspace/story.js` | same reason |
| Colour names | one set for the campaign | each person has their own | only the owner can change an item |
| Address | `#/story/...`, campaign remembered | `#/ts/g/<campaign>/story/...` | links always work |
| Sheet pin | D&D character and stat block | the crew's shared copies (`crewOf`) | own rules |

**Left out:** fights and tracker, shops, loot, treasure, party bubble, roll tables, people row, creature and spell pins, templates and blocks, plan maps, bookmarks, PDF page links, session write-up, example, tour, save to a file, print list, ready-made campaigns.
**Kept:** map, boards, notes, lists, pictures, sheets, music, links, strings, colours, show-a-place ticks, journal, undo, see-as, mentions, previews.

**How it works:** `Story` is an adapter. `refresh` turns the saved items into the old shapes (`{ id, owner, kind, up, see, d }`), and a small stand-in for the book splits them again on saving. So the map, board and journal files hardly changed. Keep this trick.

**To copy it:**
1. Read `docs/worlds/README.md`. Set up `docs/worlds/<id>/` and pick your short address `<at>`.
2. Copy `story.js`, `map.js`, `board.js` and `journal.js` into your folder.
3. From `store.js` take `me`, `signedIn`, `isDm`, `personName`, `guests`, `items`, `camps`, `campOf`, `isGm`, `table`, `seeFor`, `put`, `settle`, `tidyUp` and `crewOf`. Leave the ship. `tidyUp` also calls ship code: cut that line.
4. From `games.js` take `head` and the parts of `gamesView` and `tableView` that make, invite, rename, finish, open again and delete. There's no "leave" button there: a player takes a character out on its own sheet. For leaving, see "Handing a campaign over, and leaving one".
   Then add the quest lines, which Teens in Space doesn't have: "Revealing the story, by hand and along a quest line".
5. Replace: the game id (`G`), every `#/ts/`, the class `ts`, the copy ids that start with `tspc`, the words for game master and crew, the placeholders, the `sheet` pin, and the imports from `data.js`, `rules.js` and `crew.js` (your own `md`, stats and names).
6. In your `pages.js`: call `styles` from `docs/js/shared/ui.js` first, wait for the book (`book.ready`), call `leave` before every page, then route `#/<at>/g/<campaign>/story`.
7. Shared files, with the owner's OK:
   - `cloud/worker.js`: your id in `GAMES`, else players can't save kind `a` items of your game.
   - `docs/js/shared/savedrules.js`: your line in `merge`, so two people changing one item don't overwrite each other. Leave the text items (`b`, `p`, `gm`, `note`) to the field-by-field text merge, as Teens in Space does.
   - `docs/js/shelf/books.js`: `story: '#/<at>/games'`.
8. Write your colours over `docs/css/story.css`, under `body[data-book="<id>"]` in your own style file. Don't edit the shared one.
9. Then add extras, one at a time. Easy: plan maps (no imports), the tour, a session write-up. Harder: building blocks (its fights and items are D&D).
10. Test with invented content as: the GM, a player in it, a player not in it, one who joins late, one who is removed. Check the raw items a player gets for secrets, not just the page.

**Watch out:**
- Copy Teens in Space, not `docs/js/story/`. `tests/layout-known.txt` lists the D&D links still in shared story code, and that list may only get shorter. Links to cut if you must start from the D&D files:
  - `blocks.js`, `storyboard.js`: shops. `folk.js`, `storymap.js`, `storyboard.js`: fights. `story.js`, `storyboard.js`: tracker.
  - `storycore.js`: character builder, players, stat blocks, spells. `campaigns.js`, `people.js`, `story.js`: players. `templates.js`, `people.js`: builder. `dm.js`: monster bodies. `party.js`: bag, live sheet, rules.
- Never let your copy save kinds `b`, `p`, `s`, `k` or `g`: they would show up in the D&D story.
- Undoing a save must run `settle` again. The Teens in Space `Story` does; keep it.
- `storyView` can open before the items have arrived. Show "looking for it" first, not "it isn't here".

**Tests:** start from `tests/test_teensinspace.mjs` (who gets what, secrets, merge). Name yours `tests/test_<id>.mjs`.

## Building blocks and the templates box

**What it does:** A place, person or quest written as plain text can be pasted into the map and becomes bubbles, pins, strings and fights. The templates box lists ready ones, with filters, and keeps your own.
**Take it when:** people or agents write content outside the site. **Skip it when:** there is no bubble map.
**Where:** `docs/js/story/blocks.js` (`parse`, `fit`, `build`, `write`, `copyBlock`, `pasteBlock`), `docs/js/story/templates.js` (`listView`, `boxView`, `found`, `facts`, `withOne`, `makeTemplate`). The format: `docs/worlds/dnd/blocks/format.txt`. How to write good ones: `BUILDING-BLOCKS.md`. Only D&D has it.
**How it works:**
- Headings nest bubbles, the kind is in brackets, labels say who sees what:
  ```
  # The Tin Kettle (place)
  Players: A noisy inn by the bridge.
  DM: The cook is a spy.
  ## Marta Quill (person)
  Players: She runs the inn.
  ```
- `parse` gives `{ bubbles, strings, pins, maps, items, notes }`. `write` does the reverse, so any bubble can be copied out as text.
- Text without a label, or with an unknown one, goes to the DM only. That is the safe default: keep it.
- The list is `docs/worlds/dnd/blocks/index.json`, made by `.claude/skills/world-book/scripts/blocks_index.mjs`. It holds facts to filter on (size, levels, fights, shops, people).
- Your own templates and those from bought books are DM-only packs, never in the repo.
- A template up for review has "Looks good" and "Needs work", the second with a note for its maker. The answers are kept in the DM's own pack.

**To copy it:** keep the heading, label and nesting parts of `parse` and `write`. Replace the lines for fights, items, shops and coins with your game's own. Save through your `Story.put`, not the book.
**Watch out:** a template must stand on its own: one top bubble, nothing of a bought book. Saving one with the same name replaces it. A pack has a size limit, so the own-templates pack is capped.
**Example tutorial:** (1) Open Templates and type "inn" in the search field. (2) Choose one and read what's in it: people, notes, maybe a fight. (3)
Press "Add it to a campaign" and pick yours. (4) Go to the map: the inn is there with everybody in it, still hidden from the players. (5) Now the
other way round: choose a bubble of your own and "Copy as a block". Paste it into a text file. It's plain words, and pasting it into a map makes the
bubble again.
**Tests:** `tests/test_blocks.mjs` (text to bubbles and back, nothing leaks), `tests/test_templates.mjs`.

## Ready-made campaigns and known places

**What it does:** Sets up a whole adventure in one press: map, people, fights, maps and strings, all hidden, except the places the characters would already know.
**Take it when:** the owner has adventure books. **Skip it when:** every story is made at the table.
**Where:** `docs/js/story/dm.js` (`fromTemplate`, `corrections`, `dmPack`, `templates`), `docs/js/story/campaigns.js` (`readyMade`). Two other games have it in their own way:
- Cyberpunk RED: `docs/worlds/cyberpunkred/gigs.js` (`setUp`), `docs/worlds/cyberpunkred/pins.js` (`pile`, `hang`, `starter`, `whole`).
- Call of Cthulhu: `docs/worlds/cthulhu/table.js` (`templates`, `caseFrom`): see "Starting from a story" under [Detective board](#detective-board).

**How it works (D&D):**
- The adventure is a DM-only pack: `{ bubbles, items, maps, pins, strings, gaps }`. `fromTemplate` makes fresh items with new ids.
- A bubble marked `known` starts visible to everyone: its name and About text only.
- Each made bubble keeps `d.src`: where it came from, and a mark of what it said then. When the pack is corrected later, `corrections` changes only what the DM hasn't touched and lists the rest.
- `gaps` (things the maker couldn't confirm) become a red note for the DM. Nothing is guessed.
- A person's page shows what a corrected version would add or change, and brings it in with one Undo (`news` in `docs/js/story/people.js`). A bubble can open the owner's own PDF at its page (`bubblePage` in `docs/js/story/dm.js`).

**How it works (Cyberpunk RED):**
- "Set it up in a campaign" asks which campaign and whose wall it hangs on. `setUp(camp, 'the-lost-parcel', { person: 'wren', show: false })` gives `{ id, had }`; `had` means it was there already, so nothing is made twice.
- `pile` collects everything first (people, places, beats), knows what the campaign already has, finds free spots, and saves it all at once with `done()`. A person who is in several books becomes one pin (`whole`).
- Pins only say which entry of the book they are; the words stay in the pack. So a corrected pack corrects every campaign, and no "news" is needed.
- All of it is hidden. With `show`, players see only the job and whose wall it hangs on.

**Which one to take:** copy the text in (D&D) when game masters rewrite it. Point at the pack (the other two) when the book's text should stay the book's.
**To copy it:** for a kind `a` game take `pile` as the pattern. From D&D the idea and the `d.src` mark carry over, but `fromTemplate` writes D&D kinds.
**Watch out:** the text comes from bought books. It lives in private packs only, never in `docs/`. For a kind `a` game, split the secrets off on the way in.
**Example tutorial:** (1) Open the campaigns page and find the ready-made ones. (2) Choose one and press its set-up button. (3) Open the new
campaign's map or wall: places, people and strings are all there already. (4) Look at it as one of your players. They see nothing, or only what
everybody in that land knows. (5) Read the first place and show it when the group arrives. (6) Notice that you can still change everything: it's your
copy now.
**Tests:** `tests/test_campaigns.mjs`, `tests/test_spoilers.mjs`, `tests/test_cpr_gigs.mjs`, `tests/test_cpr_city.mjs`.

## People: tabs and the row on a board

**What it does:** A tab for each campaign with all its people, and above each board a row of who is here and who is named.
**Take it when:** you have person bubbles. **Skip it when:** there are few people.
**Where:** `docs/js/story/people.js` (`npcTabs`, `peopleRoute`, `news`), `docs/js/story/folk.js` (`folkOf`, `folkRow`, `label`, `cut`), `docs/js/story/statlink.js` (`ownBlocks`). For people met, one by one: `docs/worlds/cthulhu/table.js`.
**How it works:**
- No extra data: a person is a bubble of type `person`. Lines such as `**Who:**` and `**Wants:**` in the DM's text are picked out by `label`.
- "Here" = inside this bubble but not in a place inside it. "Named" = in its text, pins or strings, at most 12.
- Stats are shown to the DM only. When a stat block is this very person, not just their kind, it stands on top of their page (`ownBlocks`, `ownBlocksHtml`).

**To copy it:** `folkOf` works on the `Story` shape and is easy to take. Replace the stat link.
**Watch out:** the lines are read out of free text. If you start fresh, use real fields.
**Example tutorial:** (1) Open the page with the people of your campaigns and pick the tab of "The Lamp Road". (2) Type "innkeeper" in the search
field, or part of a name. (3) Choose "Marta Quill". You see who she is, what she wants and where she lives. (4) Go to the board of the inn. Above it
is a row: Marta is under the people who are here, and "Old Mira", who is only written about, under those who are named. (5) Press a face to open that
person.
**Tests:** `tests/test_blocks.mjs` covers `folkOf`, `folkRow` and `statsOf`.

## Party bubble and treasure pot

**What it does:** A page for the DM with every character, to hurt, heal and rest them all. One bubble for the party, where players look each other up and see the shared loot and who took what.
**Take it when:** loot is shared and characters have running numbers. **Skip it when:** the group shares a ship or base: keep the purse there.
**Where:** `docs/js/story/party.js` (`crew`, `toSeveral`, `partyView`), `docs/worlds/dnd/items/purse.js` (`purseHtml`, `purseClick`), `docs/worlds/dnd/characters/fellow.js` (`partyBox`, `partyOf`).
**How it works:**
- The party bubble is a normal bubble with `d.party: true`, visible to all.
- The pot is on it: `d.purse = { cp, items, log }`. Money is whole coins of the smallest kind; only the display splits it up.
- Giving something out sends an item to the character, and that player's own page puts it on the sheet. The log keeps the last 100 lines.
- Players see each other without Hit Points, money, notes or secret items (`openChar` in `docs/js/shared/savedrules.js` cuts them).

**To copy it:** the purse's shape and log are general; the prices and coins are D&D. For a kind `a` game make the pot an item of its own, owned by the GM.
**Watch out:** a page can't write on someone else's sheet. Always send, and let the owner's page take it in.
**Example tutorial:** (1) As the DM, open Party. Every character is there with their Hit Points. (2) Press "Damage to several", tick two of them and
fill in 5. Both go down, and their players see it on their own sheets. (3) Make a party bubble with "Add a party bubble". (4) Open it and press "Add
coins or things": 30 gold and a silver key. (5) Press "Give to…" at the key and choose a character. The list below notes who took what. (6) "Split the
coins evenly" shares out the rest.
**Tests:** `tests/test_party.mjs`, `tests/test_shops.mjs`.

## Session write-up

**What it does:** One button writes what changed since the last session. The DM edits it and can show it to the players.
**Take it when:** play leaves traces in saved data. **Skip it when:** the game already logs every step.
**Where:** `docs/js/story/session.js` (`writeUp`, `writeSession`, `snapNow`, `lastSnap`).
**How it works:**
- `snapNow` is a small picture of the campaign now, kept with the campaign (`g.d.snap`). `writeUp` compares it with the last one: bubbles newly shown, fights done, treasure log, level, players' notes.
- It is saved as a note tagged `session` on the front board. A second note holds what only the DM should read.
- No AI, nothing made up: only what the site knows.
- Cyberpunk RED has the hand-written kind: "Write up a session" on [the table page](#the-table-page). Take that one if your game saves little during play.

**To copy it:** keep the snapshot idea. Choose your own list of what to compare.
**Watch out:** the first campaign keeps its snapshot in one browser only (`worldbook.snap.v1`). Keep yours with the campaign.
**Example tutorial:** (1) Play a session: show the players two new places and hand out some treasure. (2) Afterwards open the Journal and press "Write
up this session". (3) Read what it wrote: the two places, the treasure and who took it. (4) Change the words as you like, and add the joke everybody
laughed at. (5) Decide whether the players may read it. What only you should know is in a second note. (6) Next time it starts from here, not from the
beginning.
**Tests:** none. Write one.

## Example story and tutorial tour

**What it does:** A made-up story to play with, nothing saved, and a tour that points at each button in turn.
**Take it when:** the tools are many. **Skip it when:** the page explains itself.
**Where:** `docs/js/story/storyexample.js` (`exampleBook`, `PLAYERS`), `docs/js/story/tour.js` (`TOURS`, `startTour`, `tourAgain`, `touring`).
**How it works:**
- `exampleBook` is a `Book` from `docs/js/shared/saved.js` that lives in memory, with two invented players, so "See it as" works too.
- A tour step is data: `{ go: '#/story/example', sel: '.st-tools .main', title: 'Add a bubble', text: '...' }`. `go` opens a page, `sel` is lit up.
- The step reached is kept in `sessionStorage`. It waits a few seconds for the thing to appear.

**To copy it:** `tour.js` needs only `esc`. Copy it and write your own `TOURS`. Change its storage key.
**Watch out:** in the D&D tour, the advanced steps for templates and the party open addresses that `docs/js/story/story.js` doesn't serve inside the example, so they land on the map. Check that every `go` really opens.
**Example tutorial:** (1) On the story page, press the Tutorial button and choose the simple tools. (2) You land in a made-up story, and a card points
at the first button. (3) Do what it says: add a bubble and give it a silly name. (4) Press on to the next step, or stop whenever you like. (5) Look at
the example as one of its two invented players: some places are gone. (6) Leave the example. Your own story is just as it was, and nothing you made
there was saved.
**Tests:** none. Check that every step's address and selector exist.

## Tutorials: one of its own for every book

**What it does:** A page with five ticks: make a character, build a story (basic and advanced tools), learn the whole game, handle combat, tour the World Book. Every tick must make sense to a beginner who ticks only that one. Lessons are done, not read: on the real pages a card walks along and points at the real button; rules lessons have dice, questions and a small adventure.
**The Tutorial tab** (the owner, 2026-12-28): one tab lists **every** tutorial of the book, one per working tab, each with a check mark. Tick as many as you like, and they run one after the other in one go. The five ticks of the first five books are the start of that list: a new book also lists its other tabs (searching items, shops, maps...), grouped so it stays easy to read, with "tick all".
**Take it when:** a new game has its builder, story and rules in place. The owner's rule: **every book gets its own**, with its own lessons, practice and look. Don't share one engine or swap names in another game's text.
**Where:**
- D&D (`#/learn`, "The training book"): `docs/worlds/dnd/tutorial/learn.js` (`learnRoute`), `docs/worlds/dnd/tutorial/guide.js` (`walk`, `goTo`, `forward`, `closed`, `upNext`), `docs/worlds/dnd/tutorial/practice.js` (`practice`, `test`, `deathSave`, `round`), `docs/worlds/dnd/tutorial/battle.js` (a whole practice fight as rules only, so the test can play it thousands of times), `docs/worlds/dnd/tutorial/learn.css`, and the lessons: `docs/worlds/dnd/tutorial/lessons-character.js`, `docs/worlds/dnd/tutorial/lessons-story.js`, `docs/worlds/dnd/tutorial/lessons-game.js`, `docs/worlds/dnd/tutorial/lessons-combat.js`, `docs/worlds/dnd/tutorial/lessons-tour.js`.
- Teens in Space (`#/ts/learn`): `docs/worlds/teensinspace/learn.js` (`learnView`, `resume`, `wayIn`), `docs/worlds/teensinspace/learncard.js`, `docs/worlds/teensinspace/learntasks.js`, `docs/worlds/teensinspace/learnplay.js`, `docs/worlds/teensinspace/learn.css`. The text is a private pack (`tutorial` in it, so it isn't taken for a book). A lesson only names tasks: `learntasks.js` says where each happens, what to point at and how to see it's done. **Tests:** `tests/test_ts_learn.mjs`. When a button changes on a page, change its task too.
- Cyberpunk RED (`#/cpr/learn`): `docs/worlds/cyberpunkred/learn.js`, `docs/worlds/cyberpunkred/learnplay.js`, `docs/worlds/cyberpunkred/learnfight.js`, `docs/worlds/cyberpunkred/guide.js`, `docs/worlds/cyberpunkred/learn.css`. Five big ticks and, under "One page at a time", a short one for every other working tab (`group: 'page'` on a part), with "Tick all", strung into one route. Each step is data: `go` (an address with names like `{camp}`), `at` (a selector, `>> words`, `||` for alternatives), `text` and `when`. The words are a private pack, read as `CPR.tutorial`. The card must hold no fields, because pages wait with redrawing while someone types; map pins have no size of their own, so measure what's inside them. **Tests:** `tests/test_cpr_learn.mjs`. After changing a page's buttons, run the walk in `personal/books/cyberpunkred/test/learn.mjs`.
- Call of Cthulhu (`#/coc/learn`): `docs/worlds/cthulhu/learn.js`, `docs/worlds/cthulhu/learn-state.js`, `docs/worlds/cthulhu/learn-try.js`, `docs/worlds/cthulhu/learn-guide.js`, `docs/worlds/cthulhu/learn-fight.js` (the practice fight, rules only), `docs/worlds/cthulhu/learn.css`. `learn-state.js` keeps progress per person and makes the practice investigator and campaigns; a last page clears them up. Lessons are a private pack marked `tutorial: true` with no `book`. Steps on pages with an address you can't know need `any: 1`, and forms that forget typing need `form: 1`. **Tests:** `tests/test_coc_learn.mjs`, and the walk in `personal/books/cthulhu/test/learn.mjs`.
- Astroprisma (`#/ap/learn`): `docs/worlds/astroprisma/learn.js` (`learnView`, `learnPanel`, `guide`), `docs/worlds/astroprisma/ap-learn.css`. Lessons are a private pack with a `tutorial` field, which `isPack` leaves out of the books. `POINTS` in `learn.js` holds every selector and how its step counts as done, so renaming a button breaks a step without an error. The guide keeps clear of the Oracle bar. **Tests:** `tests/test_ap_learn.mjs`, and the walk in `personal/books/astroprisma/test/learn-walk.mjs` (again with `phone`).

**How it works (D&D):**
- A lesson is a list of steps. A step has `at` (an address), `on` (what to point at) and `done` (how it's noticed); or `w`, practice on the training book's own page. The kinds are explained at the top of `guide.js`.
- `pages.js` calls `walk()` on every page of the book, which puts the card back. A timer looks for the target five times a second, because pages redraw themselves.
- What a step made is kept as an id (`{hero}`, `{camp}`, `{bub}`) and filled into later addresses.
- `needs: 'in'` or `'dm'`: whoever can't do it gets the same step to read, with the reason.
- Progress is in `localStorage` (`worldbook.dnd.learn.v1`), only on this device.

**Watch out:**
- An open pop-up makes everything outside it unusable, so the card moves into the `dialog`.
- Text about a bought book's rules belongs in a private pack. D&D's lessons are public because they use only the free rules.
- When a button on a page changes, a step can point at nothing. The card then says so and "Skip" still works, but walk the lessons again.

**The two halves of a tutorial** have sections of their own, where the five games are compared: [The guide card that walks along](#the-guide-card-that-walks-along) and [Practice pieces](#practice-pieces). Read them for ideas, then write your own: no engine is shared.
**To begin with:** `docs/worlds/_template/pages.js` has a small Tutorial tab with a tick for each part and "done" marks. It only shows text in a window: replace that with a card of your own. The words can start from the "Example tutorial" at the end of each section in this guide, rewritten for your game.

**Example tutorial:** (1) Open Tutorial in the menu. You see a list with a tick box for each thing you can learn. (2) Tick two of them, for example
making a character and the tour, and start. (3) Read the first lesson and do what it asks. On a real page a small card shows you which button. (4)
Stop halfway and close the page. (5) Come back later: the Tutorial page offers to go on where you stopped. (6) At the end, look at the list of
practice things you made and delete them.
**Tests:** `tests/test_dnd_tutorial.mjs`; the other games' are named with them above.

## The guide card that walks along

**What it does:** During a lesson a small card stays with the user on the real pages. It says what to do, puts a ring around the real button, and
notices when it's done.
**Take it when:** a lesson teaches pages and buttons. **Skip it when:** it teaches rules: take [Practice pieces](#practice-pieces).
**Where:**
- D&D: `docs/worlds/dnd/tutorial/guide.js` (`walk`, `goTo`, `forward`, `closed`, `upNext`, `lessons`, `keep`, `state`).
- Teens in Space: `docs/worlds/teensinspace/learncard.js` (`show`, `update`, `hide`, `visible`),
  `docs/worlds/teensinspace/learntasks.js` (`TASKS`, `around`, `inPop`, `target`, `known`, `canMake`),
  `docs/worlds/teensinspace/learn.js` (`lessonsPack`, `resume`, `unknown`).
- Call of Cthulhu: `docs/worlds/cthulhu/learn-guide.js` (`guide`),
  `docs/worlds/cthulhu/learn-state.js` (`mind`, `begin`, `news`, `make`, `has`, `left`, `fill`, `beside`, `finish`, `pass`, `forget`).
- Cyberpunk RED: `docs/worlds/cyberpunkred/guide.js` (`state`, `lessons`, `route`, `after`, `finish`, `fill`, `practice`, `pick`, `start`, `wake`, `sleep`).
- Astroprisma: `docs/worlds/astroprisma/learn.js` (`guide`, `POINTS`, `address`, `lessons`).
- Lancer: `docs/worlds/lancer/guide.js` (`start`, `wake`, `sleep`), `docs/worlds/lancer/learnkit.js` (`practice`, `clear`, `keep`, `snapshot`, `putBack`), the page with the ticks in `docs/worlds/lancer/learn.js` (`view`), practice rolls in `docs/worlds/lancer/learnplay.js` (`play`).

**How it works (in all five):**
- A lesson is a list of steps. Each has an address, a thing to point at, words, and a way to notice it's done. In D&D's shape:
  ```js
  { at: '#/story/b/{bub}', on: '[data-do=note]', h: 'A note', t: 'Pin a note.', done: 'see:.pin' }
  ```
- Several times a second the card looks for its target, because pages redraw themselves. It scrolls there once, and sits in the corner where it covers least.
- An open window (`dialog`) makes everything outside it dead, so the card moves into the window.
- Names in braces stand for what the learner made or picked: `{bub}` above, `{camp}`, `{pc}`.
- The place is saved, so a lesson goes on after a reload. Next, skip and stop always work. What was made for practice is listed at the end, to delete.

**Where they differ:**

| | Where a step is written | What it does specially |
|---|---|---|
| D&D | whole steps in public code files | `needs`: who can't do a step reads it, with the reason. Target gone: "Take me there" or "Open it again" |
| Teens in Space | the words in a private pack, and only a task's name; address, target and check in `TASKS` | compares with what it saw at the start of a step. Pressing Next too early asks once, and the lesson is then marked as read, not done. On a phone the card is a sheet at the bottom |
| Call of Cthulhu | the whole step in the pack | something that was so already isn't ticked off by itself: "This is already so." Missing practice things are made at the start of a lesson |
| Cyberpunk RED | the whole step in the pack: `at` is a selector, `>> words`, `\|\|` for a second choice | doing a later step first moves the card on. F8 jumps to the card. Lessons are strung into one route |
| Astroprisma | words in the pack, selectors in `POINTS` | the card holds everything, also reading and practice. A practice voyage and hero, so nothing costs a real character |

**Which one to take:** selectors in one code file (Teens in Space, Astroprisma) when buttons still change: you fix one line, and the test can check
the names. Whole steps in the pack (Cthulhu, Cyberpunk RED) when one person writes lessons and checks them on the page; a renamed button then needs a
new pack. Steps in public code (D&D) only when the rules are free to show.
**To copy it:** choose one as your example and write your own file. The owner's rule: every book gets its own tutorial, no shared engine.
**Watch out:**
- Pages wait with redrawing while somebody types. So put no fields in the card, or stop its events from reaching the page.
- Some addresses can't be known before (a page that was just made). Mark such steps (`any` in Cthulhu), or the card sends the learner away.
- A form that forgets its typing on a redraw must start its steps again (`form` in Cthulhu).
- No test sees a selector that finds nothing. Walk every lesson on the page after changing buttons.
- Keep progress per person when several people share a device, as Teens in Space does.

**Example tutorial:** (1) Open Tutorial, tick a lesson about pages, say "Pin a note", and start it. (2) A card appears with one short task, and a ring
lights up around the button it means. (3) Press that button, not the card. The card notices and goes to the next step by itself. (4) Wander off to
another page on purpose. The card is still there and can bring you back. (5) Reload the page: you're at the same step. (6) Had enough? Stop. Skipping
a step is fine too.
**Tests:** `tests/test_dnd_tutorial.mjs`, `tests/test_ts_learn.mjs`, `tests/test_coc_learn.mjs`, `tests/test_cpr_learn.mjs`, `tests/test_ap_learn.mjs`.

## Practice pieces

**What it does:** Small exercises on the tutorial's own page: roll dice and see what the result means, answer a question and learn why, play a short
scene, fight a safe fight. Nothing is saved to a real character.
**Take it when:** the game has rules a beginner must feel, not only read. **Skip it when:** the lesson is about a page: take the guide card.
**Where:**
- D&D: `docs/worlds/dnd/tutorial/practice.js` (`practice`, `kinds`, `test`, `deathSave`, `round`),
  `docs/worlds/dnd/tutorial/battle.js` (`fresh`, `choices`, `act`, `tip`, `ENDINGS`).
- Teens in Space: `docs/worlds/teensinspace/learnplay.js` (`PLAYS`, `practise`, `chance`).
- Call of Cthulhu: `docs/worlds/cthulhu/learn-try.js` (`practice`, `kinds`, `put`), `docs/worlds/cthulhu/learn-fight.js` (`fightOf`, `blow`, `MORE`).
- Cyberpunk RED: `docs/worlds/cyberpunkred/learnplay.js` (`PLAY`, `play`, `told`, `live`, `own`), `docs/worlds/cyberpunkred/learnfight.js` (`Bout`, `FIGHT`).
- Astroprisma: `docs/worlds/astroprisma/learn.js` (`player`, `work`).

**How it works:**
- **A drill** teaches one rule: press, see the dice, read what they mean, try again. Every game but Astroprisma has a list of drills by name, and a
  lesson only says which one: `{ try: 'level' }`. Some let you type in your own real dice.
- **A question:** a few answers, each with its reason, so a wrong answer teaches too:
  ```js
  { k: 'pick', q: 'The guard didn’t hear you. What now?', a: [['Roll again', false, 'You already succeeded.'], ['Walk past', true, 'Yes. The roll settled it.']] }
  ```
- **A scene** is a list of small nodes:
  `{ start: 'a', nodes: { a: { t: 'The door is locked.', go: [{ n: 'Pick it', mod: 5, dc: 12, yes: 'b', no: 'c' }] }, b: { t: 'You’re in.', end: true } } }`.
- **A fight as pure rules:** one file without any page. It gives the choices, applies one, and says what happened, for example
  `act(state, choice, rnd)` gives `{ s, said }`. The page only draws it. The dice come in from outside (`rnd`), so a test plays it thousands of times
  and checks that every ending is reached and has its words.
- **A script** (Astroprisma): a tiny language in the pack with say, roll, ask, when and table. New practice needs no code.

**Which one to take:** D&D's for the clearest split between rules and page. Teens in Space has the most drills and uses the reader's own character.
Cthulhu and Cyberpunk RED run on the game's real dice and rules files. Astroprisma's script when somebody writes practice who doesn't write code.
**To copy it:** start with one drill, one question and the fight file. Write them for your game; share no engine.
**Watch out:**
- Use your game's real dice and rules functions. A copy of the sums goes wrong the day a rule is corrected.
- Tell the page "done" once only, however often somebody tries again.
- Two things can happen in one step, such as winning and falling down. Decide what is said then.
- Redraw only the part that changed, and keep the keyboard's focus.
- Words from a bought book go in the private pack.

**Example tutorial:** (1) Open Tutorial and start a lesson about the rules. (2) Press the button to roll. Read the line under the dice: it says
whether you made it, and why. (3) Roll again a few times and watch for a very good and a very bad result. (4) Answer the question that follows. Wrong
is fine: every answer tells you its reason. (5) Play the practice fight. Choose what to do each round, and try leaving instead of fighting. (6) Look
at your real character: nothing has changed.
**Tests:** the same five files as the guide card's.

## Plan maps

**What it does:** Draws a floor plan, cave, town or wild area from a few lines of data. Click a room to open its bubble.
**Take it when:** you have places but no pictures you may show. **Skip it when:** the map is hexes.
**Where:** `docs/js/story/planmap.js` (`planSvg`, `planUrl`, `planSize`, `areaAt`).
**How it works:**
  ```js
  { w: 20, h: 12, look: 'building', areas: [{ n: '1', name: 'Hall', x: 1, y: 1, w: 7, h: 6, shape: 'rect', to: 'hall1' }],
    paths: [{ a: '1', b: '2', kind: 'door' }], things: [{ kind: 'table', x: 3, y: 3, w: 2, h: 1 }] }
  ```
- Looks: dungeon, building, cave, town, wild. Shapes: rect, round, cave, point. Sizes are in squares.
- Rough edges are worked out from the data, so the same plan always looks the same.

**To copy it:** the easiest file here: it imports nothing. Copy it whole.
**Watch out:** hidden rooms and secret paths are in the plan's data. In D&D the server cuts secret paths, rooms only they lead to, traps, and links to unseen bubbles (see `docs/js/shared/savedrules.js`). In a kind `a` game nothing is cut: save a players' version apart.
**Example tutorial:** (1) Open a place that has a drawn plan, say "Old Mill", and open the plan big. (2) Zoom in and drag it around. The lines stay
sharp, because it's a drawing made from data. (3) Press the room called "Hall": its bubble opens, with what's in there. (4) Go back and look at the
plan as a player. A secret door and the room behind it are gone. (5) Notice the squares: they tell you how far it is across the hall.
**Tests:** `tests/test_campaigns.mjs`.

## Roll tables in a bubble, and the print list

**What it does:** A place lists its own random tables, with a roll button. A campaign lists how many of each mini it needs.
**Take it when:** the game has tables tied to places, or printed pieces. **Skip it when:** tables have their own page.
**Where:** `docs/worlds/dnd/combat/rolls.js` (`rollsBox`, `rollsClick`, `tablesFor`), `docs/worlds/dnd/combat/rollparse.js` (`count`, `creaturesIn`); `docs/js/story/printlist.js` (`printList`, `stillToPrint`, `boardMinis`, `showPrintList`).
**How it works:**
- The bubble keeps only the names of added tables (`d.tables`); the tables are in a DM-only pack. Tables whose place has the bubble's name show by themselves.
- When a row calls up creatures ("2d4 geese"), one button makes a hidden event bubble with that fight.
- The print list counts, for each creature, the most needed in one single fight, not the sum of all fights. The number already printed is kept with the settings.

**To copy it:** `printList` and `stillToPrint` are plain functions. The roll box needs your own table list and dice.
**Watch out:** reading creatures out of a sentence is guesswork: longest name first, and a ship isn't its crew. If you make the tables yourself, store what a row calls up as data.
**Example tutorial:** (1) As the DM, open a place, say "The Reed Marsh". (2) Find its roll tables and press "Add one" to put a table there. (3) Press
the roll button. One row comes up, for example "2d4 angry geese". (4) If the row has creatures in it, a button makes a fight of it, in a bubble the
players can't see. (5) Now open "Minis to print" for the campaign. The geese are in the list, counted for the biggest fight, not for all fights
together.
**Tests:** `tests/test_rolls.mjs`, `tests/test_printlist.mjs`.

## Voyage: the game itself is the campaign

**What it does:** One saved thing is the whole campaign: map, shared ship, quests, log. One person runs it, the others press buttons too, and someone can take over when they are away.
**Take it when:** play happens on a shared map, turn by turn, maybe solo or without a game master. **Skip it when:** the story is mostly text.
**Where:** `docs/worlds/astroprisma/voyage.js` (`voyagesView`, `voyageView`, `everywhere`), `docs/worlds/astroprisma/table.js` (`sendAct`, `actsFor`, `tidyActs`, `latest`, `successors`, `lease`, `beat`, `setWait`, `myWait`). A small version of the same idea: `act` and `foldActs` in `docs/worlds/teensinspace/store.js`.
**How it works:**
- Only the owner can save the voyage. A crewmate's press becomes an `act` item that only the runner gets:
  ```js
  { g: 'mygame', t: 'act', v: 'voy1', op: { do: 'repair', n: 2 }, said: 'repairs the ship', by: 3, at: 1700000000000 }
  ```
- The runner's page applies it and lists its id in `d.acts`. The sender's page then removes it.
- Taking over copies the voyage into a new item owned by the new runner, with `from`. `latest` always finds the newest; everything else follows.
- `lease` stops two open pages of the runner from applying one act twice. "Wait for me" marks show who is still reading.
- With a game master, what a roll finds first goes in a second item with `see: 'none'`.

**To copy it:** `docs/worlds/astroprisma/table.js` leans only on `docs/js/shared/cloud.js` and `docs/js/shared/saved.js`. Take it and change the game id. Don't take `voyage.js` whole: it is large and full of that game's rules.
**Watch out:**
- Nothing happens while the runner's page is closed. Tell crewmates their press is waiting.
- Every act must be safe to apply only once. Keep the ids.
- The page redraws when others act: keep what someone picked or typed.

**Example tutorial:** (1) Start a voyage, give it a name and choose who comes along. (2) The map is the campaign: press a spot next to your ship and
move there. What you find is rolled and written in the log. (3) A friend opens the same voyage and presses a button, for example a repair. It happens
when your page, the runner's, has taken it in. (4) Open the quest log and the journal: everything so far is there. (5) Going away for a week? A friend
can take over, and the voyage goes on.
**Tests:** `tests/test_ap_table.mjs`, `tests/test_ap_voyage.mjs`.

## Campaign mode with territory

**What it does:** A chain of maps where groups own bases. Who holds what changes the odds; the crew can take a base in steps.
**Take it when:** groups fight over places and the balance shifts. **Skip it when:** places have no owners.
**Where:** `docs/worlds/astroprisma/campaign.js` (`strength`, `zonesAt`, `rollBases`, `canEnter`, `captureFlow`, `captureProblem`, `turfWar`, `jumpCheck`, `campaignHtml`, `campaignClick`, `applyAct`).
**How it works:**
- State is on the voyage: the type of each map (`d.sys`), and who owns which spot (`d.claims`, keys such as `'0:12'`).
- Strength and zones are worked out from the owners, never saved twice.
- `captureProblem` says why a step can't be taken now, in words. Buttons show that reason.
- `jumpCheck` is a checklist before leaving a map; the runner can override it.
- Functions take the voyage and return HTML or the fields to save. That makes them testable.
- Book numbers are read from the private pack's rule text, so none are in the repo.

**To copy it:** take the pattern: owners as a map, everything else worked out, one "why not" function per step. The rules are that game's own.
**Watch out:** if the wording in a pack changes, a number read from text can be missed. Test it, or store the number as a field in your pack.
**Example tutorial:** (1) Start a voyage of the campaign kind. The map shows who owns which place. (2) Look at the strength of each group. It's
counted from the places they hold, so it changes with the map. (3) Travel to a base that isn't yours and try to take it. If a button doesn't work yet,
it says why: win the fight there first, for example. (4) Take it, and watch the strengths change. (5) Before leaving for the next map, read the
checklist: it shows what's still missing.
**Tests:** `tests/test_ap_campaign.mjs`.

## Faction stories and scripted tales

**What it does:** A quest line that opens level by level as a group trusts you more; and longer stories played step by step with buttons.
**Take it when:** the books have fixed quest lines with rewards. **Skip it when:** the game master writes quests as bubbles.
**Where:** `docs/worlds/astroprisma/story.js` (`mountStory`, `rewardOf`, `missionQuest`, `logMission`), `docs/worlds/astroprisma/tales.js` (`storySteps`, `taleHtml`, `taleRun`).
**How it works:**
- Levels: progress is on the character's sheet, for example `{ harbour: { done: 2, ending: '', mission: null } }`. The next level opens at a standing number. Later ones are behind a spoiler button.
- The reward box fills itself in and can be changed before it is taken.
- Missions are rolled, one die for each column, and land in the quest log: see [Rolled missions, contracts and renown](#rolled-missions-contracts-and-renown).
- Tales: one record per story on the voyage: `d.stories[id] = { step: 3, place: 12 }`. A step is passed by doing it (a success, a fight won). The runner may skip one, and the log says so.
- Shapes used: a place put on the map, a side to choose, and small boards: see [Story boards you walk](#story-boards-you-walk).

**To copy it:** the level list and the reward box are easy to redo. From the tales take the record and the step bar; the steps are written for certain packs.
**Watch out:** a story whose pack isn't there must not show. Give each reward a mark so it can be taken once.
**Example tutorial:** (1) Open your character and find the story of a group, say the Harbour Guild. The first level is open; later ones are closed
until the guild trusts you more. (2) Read the level and play it at the table. (3) Mark it as done. A box shows the reward, already filled in. Change
it if your table agreed on something else, then take it. (4) Your sheet has the reward now, and it can't be taken twice. (5) Do more for the guild,
and the next level opens.
**Tests:** `tests/test_ap_campaign.mjs`, `tests/test_ap_expansions.mjs`.

## Rolled missions, contracts and renown

**What it does:** Quests nobody has to write. A mission is put together by dice (task, trouble, place, reward). A contract is one wanted target to
find, beat and bring in. Finished contracts give renown, which opens new goods and brings new danger.
**Take it when:** people play without a game master, or want something to do between big stories. **Skip it when:** every quest is written by hand.
**Where:**
- Missions of your own group: `docs/worlds/astroprisma/banner.js` (`missionPlace`).
- Missions given by others: `docs/worlds/astroprisma/story.js` (`missionQuest`, `logMission`).
- Contracts: `docs/worlds/astroprisma/expand.js` (`trackerHtml`, `exDo`). Renown: `docs/worlds/astroprisma/crew.js` (`renownOf`),
  `docs/worlds/astroprisma/market.js` (`soldAt`).

**How it works:**
- **Only row numbers are saved**, never the text: `{ from: 14, g: 3, p: 5, r: 1, to: 27 }` is task 3, place 5, reward 1, to be done at spot 27. The
  words come out of the pack each time.
- **The place must exist.** `missionPlace` turns "two steps north" or "the nearest village" into a real spot. Never the one you stand on, and never
  one where a mission was finished. If nothing fits it rolls again, 12 times at most, then says so and takes nothing.
- **Trouble first:** the mission can only be finished at its place, after its trouble is dealt with: a fight won, a price paid, a roll made. If it is
  only words, you write down how you solved it.
- One open at a time. Giving up has a cost in time: the next one can be taken next cycle.
- **A contract:** `wanted: { open: { target: 2, rolls: {} }, done: { 0: true } }`. "Take the contract" may cost something. Beat the target, bring it
  to a town, collect the reward: renown goes up by one.
- **Renown** is one number for the whole crew. Some goods are sold only from a certain number on, the hardest target asks for it, and a town may send
  a hunter after you when you arrive: a die plus renown decides.

**To copy it:** a table with columns in your pack, a function that finds a place, one record with row numbers. Add renown only if your game has a use for fame.
**Watch out:**
- Row numbers point at the wrong row if a table changes order. Add new rows at the end, or give rows ids.
- If a game master may count a target as caught without a fight, write that in the log.
- Check every step again where it is applied, not only on the button.

**Example tutorial:** (1) In a town, look at the wanted list and choose a target you dare to fight. (2) Press "Take the contract". It lands in your
quest log. (3) Travel, find the target and win the fight. (4) Bring it to a town and press "Collect the reward". Notice that your renown went up by
one. (5) Look in the shop: something new may be for sale. (6) Be careful from now on: famous crews can meet a hunter when they arrive somewhere.
**Tests:** `tests/test_ap_banner.mjs` (places), `tests/test_ap_expansions.mjs` (contracts, renown).

## Story boards you walk

**What it does:** A long story played on a small board of its own: a grid with keys and gates, a line with stations, or a row of days.
**Take it when:** a story has a place to explore that doesn't belong on the main map. **Skip it when:** a list of steps is enough (tales, above), or
the place is rooms with ways between them: see "Side modes" in [maps-and-look.md](maps-and-look.md#side-modes).
**Where:** `docs/worlds/astroprisma/tales.js` (`serverMap`, `metroLines`, `giftTiles`, `storySteps`, `taleHtml`, `taleRun`).
**How it works:**
- **The board is read from the pack's own text**, so nothing of the book is in the code. A grid is a small drawing in letters:
  ```
  Layer 1 The old cellar
  S . K
  . W G
  . 3 T
  ```
  `S` start, `K` key, `W` wall, `G` gate, `T` way to the next layer; a number is an event, another letter an enemy.
- **Walking the grid:** one step at a time, no diagonals. A gate uses up a key. What was taken, opened or beaten is saved by its position:
  `{ L: 0, r: 0, c: 2, keys: 1, got: { '0:0:2': true }, open: {} }`. The last start square is where you come back after falling.
- **Stations:** lines with stops. A trip costs money, or a ride on a pass that is counted for each character. A stop may ask for a thing you must own.
- **Days:** each day puts its places on the main map. Is that spot taken already? Then it leaves a note there instead.
- `taleRun` gives the change or a reason why not. The page shows that reason.

**To copy it:** the grid reader and the saved positions are short and general. Write your own letters list.
**Watch out:**
- Save positions with the layer in them, or the key on layer 1 is also gone on layer 2.
- A story whose pack isn't there must not show.
- Every square is a button: give it a name that can be read aloud ("Gate"), not only a letter.

**Example tutorial:** (1) Open the story and enter its board. You stand on the start square. (2) Press a square next to you to step there. Farther
squares don't react, and neither do walls. (3) Find the key. The counter above the board goes up. (4) Walk to a gate: it opens and the key is used.
(5) Meet an enemy and win the fight to clear its square. (6) Leave, and come back later: open gates stay open, and what you took is gone.
**Tests:** `tests/test_ap_expansions.mjs`.

## Case file

**What it does:** A campaign for a published investigation: tick off places visited, clues found, handouts given and people met. The site lists the open leads.
**Take it when:** the book is a web of clues, chapter by chapter. **Skip it when:** the players make the story up.
**Where:** `docs/worlds/cthulhu/table.js` (`casesView`, `caseView`, `mark`, `leads`, `party`, `say`; the fight: `fighter`, `strike`, `hide`, `unhide`).
**How it works:**
- One item, changed only by its Keeper. The book's text stays in the pack; the case keeps only ticks:
  ```js
  { g: 'mygame', t: 'case', name: 'The Quiet Mill', chapter: 'ch1', who: [3], seen: { mill: 1 }, clues: { 'mill:0': 1 }, papers: {}, met: {}, log: [], fight: null }
  ```
- `leads` = places that found clues or given handouts point to, and that nobody has visited.
- `mark` can be called from any look-up page. A visit or a handout gets a journal line each time it goes from not ticked to ticked, so ticking twice writes it twice. A clue gets no line.
- The campaign opened last is kept on the device (`current`, `remember`), so look-up pages know where a tick or a roll belongs.
- People met can get a fate: friend, enemy, hurt, missing, dead. It's kept in `fate`.
- Players' notes and rolls are items of their own.
- The story behind the ticks is read on [linked pages](#a-published-adventure-as-linked-pages), and papers are given out on [their own](#handouts-to-give-out).
- A fight's foe numbers are in an item of the Keeper's own (`t: 'foes'`, `see: 'none'`); the case only says how hurt a foe looks.
- Tabs: now, handouts and clues, people, journal, fight, settings.

**To copy it:** the shape and `leads` fit any mystery. Your pack needs places with clues, and clues that say where they lead.
**Watch out:**
- Clue marks use a place's position in the list. If a clue is added in the middle of the pack, old ticks shift: give clues ids.
- A player who joins late doesn't get the notes and rolls from before: only what hangs on the wall is sent again. Send all of it again in your copy.
- A link to a campaign can open before the items have arrived. Wait a few seconds before you say that it isn't there.

**Example tutorial:** (1) Open a campaign made from a book. The page "Now" shows where the group stands. (2) They visit the mill: open the mill's page
and tick that it was visited. (3) They search the desk and find a letter: tick that clue. (4) Go back to "Now". The open leads list has a new place,
because the letter points to it. (5) Under "People met", mark the miller as an enemy. (6) Open the Journal: the visit is written down already, and you
can add a note of your own.
**Tests:** `tests/test_cthulhu.mjs`.

## A published adventure as linked pages

**What it does:** Turns a bought adventure into pages: chapters, places, people and papers, each linked to the others. Whoever runs the game reads one
place at a time and ticks what happened, without turning pages in a book.
**Take it when:** the adventure is places, clues and people. **Skip it when:** you want it as bubbles to rewrite: see
[Ready-made campaigns and known places](#ready-made-campaigns-and-known-places).
**Where:** pages in `docs/worlds/cthulhu/ref.js` (`storyView`, `placeView`, `papersView`), finding and linking in
`docs/worlds/cthulhu/data.js` (`find`, `link`, `nameOf`, `href`, `chapterAt`, `chapterName`, `ticked`), ticks in
`docs/worlds/cthulhu/table.js` (`mark`, `current`, `clueId`, `isKeeper`).
**How it works:**
- The pack holds places, and clues that say where they lead:
  ```js
  { id: 'mill', name: 'The Old Mill', chapter: 'ch1', text: '...', people: ['miller'], clues: [{ text: 'A torn letter.', to: ['ferry'], handout: 'letter' }] }
  ```
- **The chapter page** has its story, a folded timeline "What happened when", and the places grouped by part, with side stories apart. It also counts:
  "2 of 9 places and scenes visited in The Quiet Mill".
- **The place page** has the text, who is there, the clues with links to where they lead, and "What leads here". That last list is worked out
  backwards from the clues of all other places, so nobody writes it. Buttons go to the previous and next place.
- **Ticks:** the person who runs the open campaign gets tick boxes for "visited" and for each clue. Players read "Visited" or "Not visited yet".
  Ticking a clue that has a handout gives the handout too. All of it lands in the [Case file](#case-file).
- An id that nothing has becomes plain text, not a dead link. So a pack that is half done can already be used.

**To copy it:** the shape of places and clues, and the "leads here" list, fit any mystery. Swap the pages' look for your own.
**Watch out:**
- **Hidden stories.** The story is in packs `dm-<id>-<story>-<part>` with `hidden: true` ("Published campaigns" under [A campaign any player can run](#a-campaign-any-player-can-run)).
  The rules, monsters and gear stay in open packs. Split them when you build the packs, and check that no open entry tells the story.
- **What is shown travels by itself** (`docs/worlds/cthulhu/reveal.js`). A player's page can't look up what it hasn't got. So the Keeper's browser saves one small item for each
  thing the players have: `{ t: 'shown', v: <campaign>, k: <list>, x: <only what may be known>, pic }` (`pieces`, `share`, `soon`). A player's page lays those into the book (`take`), and every page works as before.
  A place goes without its text and with only the clues that were found, a lead is only a name, and a link to something unknown turns into plain words. Taken back: the item goes too.
- **Give everybody one small story of your own**, open to all: to learn with, and for a player who wants to run something at once.
- Text out of a bought book lives in private packs only.

**Example tutorial:** (1) Open the adventure and choose its first chapter. Read the start, and open "What happened when" for the order of things. (2)
Press the first place, "The Old Mill". (3) Look at its clues. One of them has a link to the ferry: that's where it leads. (4) Press it. On the ferry's
page, "What leads here" names the mill. (5) Your group has been to the mill? Go back and tick it as visited. (6) The chapter page now counts one place
more.
**Tests:** `tests/test_cthulhu.mjs` tests the pack, the leads and what goes to the players. To check yours, sign in as an ordinary player on a test server and search everything it sends.

## Handouts to give out

**What it does:** Letters, photos and newspaper cuttings with a page of their own. The game master marks one as given, and it turns up in the players'
campaign, with what it leads to.
**Take it when:** the adventure has papers the players hold in their hands. **Skip it when:** a picture pinned on a board is enough: see [Cork boards](#cork-boards).
**Where:** the list `papersView` in `docs/worlds/cthulhu/ref.js`; giving in `docs/worlds/cthulhu/table.js` (`mark`, `leads`, `caseView`). On a wall of
papers: [Detective board](#detective-board).
**How it works:**
- A handout is an entry in the pack, and says where it leads: `{ id: 'letter', name: 'A torn letter', text: 'Meet me at the ferry.', to: ['ferry'] }`.
  Its picture has the id `h-letter`, a second page `h-letter--2`.
- On its page, the person who runs the campaign has a tick: "Given to the players in The Quiet Mill". Ticking a clue that has this handout does the same.
- The campaign keeps only `papers: { letter: 1 }`. The tab "Handouts and clues" shows the paper, the open leads get the ferry, and the journal notes it.
- The text stands beside the picture, so it can be read aloud, searched, and read on a phone.

**To copy it:** a list in your pack, one page, one mark in the campaign. In a game with a storyboard, giving can also make a picture pin that everyone sees.
**Watch out:**
- As with places, the tick hides nothing: the pack is already on the players' devices. Papers that spoil the story need a `dm-` pack, and then giving
  one must send a copy as an item.
- Pictures from bought books are private. They go to the server with the pack, never into `docs/`.

**Example tutorial:** (1) Open the list of handouts and choose "A torn letter". Read it yourself first. (2) At the table, somebody searches the desk.
Tick that the letter is given to the players. (3) Open the campaign's tab "Handouts and clues": the letter is there, picture and text, for everybody.
(4) Look at the open leads. "The ferry" is new, because the letter names it. (5) Ticked the wrong one? Take the tick away and it's gone from the
campaign.
**Tests:** `tests/test_cthulhu.mjs` (given papers become leads).

## Detective board

**What it does:** The storyboard without bubbles: a cork wall of papers, photos and handouts joined by red string. A published book hangs itself up: a folder per chapter, and in it every scene, handout and portrait. Ticking a clue turns its string solid and hangs up what it leads to. Players see what was found and what's still open, nothing else. Everyone can add papers, notes and strings.
**Take it when:** the story is a web of clues. **Skip it when:** places lie inside each other (Bubble map).
**Where:**
- `docs/worlds/cthulhu/web.js` (`web`, `known`, `chaptersOf`): the book's papers and strings, worked out from its places, clues, handouts and people. Nothing of that is saved. Chapters are tied where a scene's or handout's text names something of another one.
- `docs/worlds/cthulhu/story.js` (`Story`, `settle`, `wallView`, `noteId`, `short`, `spotsId`): the adapter from Teens in Space, with the book's papers mixed in.
- `docs/worlds/cthulhu/wall.js` (`boardView`): drawing, dragging, tying. The look is the `wl-` part of `docs/worlds/cthulhu/coc.css`.
- Ticks: `ticked`, `allTicked`, `setTick` in `docs/worlds/cthulhu/data.js`.

**How it works:** A paper of the book has an id like `pl~inn` and belongs to the Keeper. Only what people change is saved: where it hangs (one item per board), the Keeper's notes on it, and the ticks of the Case file. So a corrected book corrects every wall. The Keeper can also show a paper by hand, without a tick (`d.shown`), and switch between everything and only what was found.

**Starting from a story:** `templates` in `docs/worlds/cthulhu/table.js` makes the list of ready-made campaigns from the books themselves (a book of more than three chapters is one, a loose scenario is one), and `caseFrom` makes the campaign, with the scene its chapter opens with already on the players' wall. A new book pack appears in the list by itself. `#/coc/campaigns?from=<id>` opens it with one picked.
**Watch out:**
- Saved lists keep only keys of letters, digits, `_`, `:` and `-`, 40 long, 300 per list; anything else vanishes silently. Hence `short` and `setTick`.
- How much a player reads depends on the paper. Found places, scenes and events show their name and the clues that were ticked, no more (`refresh` leaves `sub` out). Found chapters, handouts and people show a short piece of their text. Decide this for each kind in your own game.
- With many papers, open the wall near the found ones, not zoomed out to all.

**Example tutorial:** (1) Open a campaign's Detective board. A few papers hang there, and red strings show what leads where. (2) A pale string
means: nobody has found that yet. (3) As the one who runs it, tick a clue at the mill. The string turns solid, and the paper it leads to hangs itself
up. (4) Look as a player: only what was found is there. (5) Press "Add a paper" and write "Who paid the ferryman?" (6) Press "Tie a string" and join
your question to the ferry.

**Tests:** `tests/test_cthulhu.mjs`.

## Job board: take, drop, get paid

**What it does:** Jobs hang where the players can see them. A character takes one, may back out, and gets paid when it's done. In a game without a
game master the site rolls the job itself.
**Take it when:** the crew chooses its own work. **Skip it when:** there is one story and everybody is in it.
**Where:**
- With a game master (Cyberpunk RED): `docs/worlds/cyberpunkred/scenes.js` (`scene`, `doing`), `docs/worlds/cyberpunkred/pins.js` (`payOut`, `ebIn`, `onAct`).
- Without one (Astroprisma): `docs/worlds/astroprisma/voyage.js` (`sideHere`, `sideWhy`, `sideRange`, `sideOpen`, `sideQuests`).

**How it works (with a game master):**
- A job is an item pinned to the person who offers it. The truth behind it is in a second item only the game master has:
  ```js
  { t: 'job', at: 'pin9', name: 'Night watch at the dock', text: 'Nobody goes in.', pay: '300 each', state: 'open', by: [] }
  ```
- `state` goes `open`, `taken`, `done`; `by` lists the characters who took it. Taken jobs stand first, open ones next, done ones last with a stamp.
- "Take this job" and "Back out" belong to a player's character, and are messages the game master's page applies. When the last one backs out, the job
  is open again. A job that is done can't be taken.
- "Done: pay out" asks who gets how much. `ebIn` guesses the amount from the words in `pay`, and it can be changed. Each character's sheet gets its
  money, and the roll log says so, for all to see only if the job itself is shown.
- A shown job of a hidden person can't be seen. The page says that, with a button to show the person too.

**How it works (without one):**
- In a town, "Take a sidequest" rolls a job from that town's own table. Its goals go into the quest log, each with the job's number, because two jobs
  can have the same words.
- One at a time. `sideWhy` gives the reason when you can't take one: no list here, one still open, not standing in the town.
- When all is done, a box offers the reward until it is collected. "Give it up" removes the goals that are still open.

**Which one to take:** the first if people write jobs, the second if tables do. Both can stand side by side: they share only the idea of open, taken, done.
**To copy it:** the job's shape and the three states. Read the pay from a real number field if you make the jobs yourself.
**Watch out:**
- Taking and paying are messages. They land when the other person's page is open, so say "asked", not "done".
- Pay out once. A second press on a done job must do nothing.
- Somebody without a character needs a way on: a link to make one.

**Example tutorial:** (1) As the game master, open the person who has work and press "Write a job". Fill in a name, what the players hear, and the
pay: "300 each". (2) Show the job and the person to the players. (3) A player opens it and presses "Take this job". Their character's name stands on
it now. (4) Play it at the table. (5) Press "Done: pay out", check who gets how much, and confirm. (6) The players find the money on their sheets, and
the job has a stamp.
**Tests:** `tests/test_cpr_city.mjs`, `tests/test_ap_table.mjs`.

## Beat chart

**What it does:** Builds an adventure as a row of beats: opening, talk and trouble in turns, climax, ending. Roll the whole row, reroll one, drag or use buttons, write notes, then hang it in a campaign as a job with its beats. The same page set has street encounters, printed jobs and a downtime week.

**Take it when:** the game's books have loose story pieces of a few kinds and a rule for their order.

**Where:** `docs/worlds/cyberpunkred/gigs.js` (`skeleton`, `fill`, `place`, `move`, `problems`, `hangChart`, `setUp`, `rollStreet`, `foesOf`, `pinEncounter`, `crewWeek`), pins in `docs/worlds/cyberpunkred/pins.js` (`pile`).

**How it works:**
- A chart is a list of `{ id, kind, ref, note }`. All steps are pure functions that give a new list, so undo is keeping the old one.
- `problems` only warns. The game master may break the order.
- The draft lives in the browser until it's hung. Hanging makes everything hidden: the crew's part has names only, the book's text and the notes are in the GM's own items.
- `foesOf` says how many foes there are for this group. It takes the encounter's own `count` when the pack has one: `count: { guard: [0.5, 1, 2] }` is half as many as players, plus one, at least two. Only without it does it read the words ("half as many as there are Players"), and then it's a first guess. Plus and minus stand beside it either way.

**Watch out:** setting up a printed job twice must find the first one, and paying a character of somebody else is only a message until their page opens.

**Example tutorial:** (1) Open the beat chart and press "Roll a whole story". A row of beats appears, from the opening to the ending. (2) Read them in
order and tell yourself the story in one breath. (3) One doesn't fit? Roll only that one again, or choose another from the list. (4) Move a beat
earlier or later. If the order is unusual you get a warning, but you may keep it. (5) Write a note at the climax. (6) Press "Hang it on a fixer’s
wall" and choose the campaign. It hangs there, hidden, until you show it.

**Tests:** `tests/test_cpr_gigs.mjs`.

## City map with scenes

**What it does:** A campaign drawn on a printed city map: land and roads as one drawing, pins above it, cables between them. Press a district for what's in it, press a pin and you fly into a scene that looks like what it is: a fixer's wall of jobs, a gang's painted wall, a corp lobby, a street, a police file, a port into the NET, a row of beats. The GM pins people, places, gangs and whole missions from the book in two presses, all hidden, and shows them one by one.

**Take it when:** the game has one map everybody knows and a book full of people and places on it. **Skip it when:** the players draw the map themselves (Bubble map).

**Where:**
- `docs/worlds/cyberpunkred/pins.js` (`pile`, `hang`, `starter`, `inZone`, `shown`, `seenBy`, `payOut`, `Steps`, `handOver`, `takeOver`, `follow`): everything without drawing, so Node can test it.
- `docs/worlds/cyberpunkred/city.js` (`view`): camera, clusters, names, cables, districts, search, list, seeing it as a player.
- `docs/worlds/cyberpunkred/streets.js` (`streets`): the same map street by street on a canvas, for computers. See "Detailed city" in [maps-and-look.md](maps-and-look.md).
- `docs/worlds/cyberpunkred/scenes.js` (`scene`, `doing`, `askNode`): one function per kind of pin, and what the buttons do.
- `docs/worlds/cyberpunkred/camps.js` (`start`): the list, starting one, and the table page. Styles: `docs/worlds/cyberpunkred/city.css`.

**How it works:**
- Everything is an item of its own (pin, cable, job, beat, fact, note) with who may see it. What is in, on or tied to a hidden thing isn't sent either (`settle` in `docs/worlds/cyberpunkred/store.js`).
- A pin's link to the book tells its reader what to look up, so for people, missions and architectures it's in the GM's own item. Always ask `refOf`.
- Moving sideways changes two elements. Zooming moves the pins, and works out again which ones stand too close: those become one round number to press.
- A step remembers how each item was, so one Undo takes a whole mission back.
- An item can't change owner: see [Handing a campaign over, and leaving one](#handing-a-campaign-over-and-leaving-one).
- In a scene each fact is a line of its own, shown to everybody or to one player. "Tell the crew this" copies a passage of the book as a shown fact.
- Players stick notes on a scene: for everyone, only for themselves, or for themselves and the GM.
- A shown thing on a hidden pin stays unseen, and the page says so to the GM: it appears once that pin is shown.
- The same campaign is also there as a plain list, for small screens and for screen readers.

**Watch out:**
- What the book gives no address hangs in the water under a tape, for the GM to drag into town.
- A player taking a job, leaving or getting paid is a message. It lands when the other person's page opens.

**Example tutorial:** (1) Open your campaign's city. Zoom in with the wheel or two fingers, and press a district to read what's there. (2) As the game
master, put a person on the map. The new pin is hidden: only you see it. (3) Press the pin. You fly into its scene, for example a wall with that
person's jobs. (4) Write down one fact and show it to the players, and show the pin too. (5) Use "See it as" to look as a player: the person is there
with that one fact, and nothing else. (6) Changed your mind? Press Undo.
**Tests:** `tests/test_cpr_city.mjs` (three pretend browsers that each get only what the server would send, then the real page).

Ideas that aren't built yet: [ideas.md](ideas.md).

## Hologram map (Lancer)

**What it does:** The campaign's map as a projection in a dark room: worlds, then a theater, then places, people and factions as lights with strings between them. Without a campaign it's the setting's own worlds to read about.
**Take it when:** the story moves between worlds, or a bubble map should look like the game. **Skip it when:** everything happens in one house.
**Where:** `docs/worlds/lancer/galaxy.js` (`view`, `begin`), `docs/worlds/lancer/galaxymap.js` (`hologram`, `skyHtml`), `docs/worlds/lancer/galaxynodes.js` (`mapOf`, `sweep`, `lead`, `hiddenIn`, `handOver`, `offered`), `docs/worlds/lancer/galaxytable.js` (`give`, `giveParty`, `runsBox`), `docs/worlds/lancer/beginnings.js` (`paste`, `adventure`)

**How it works:**
- Each bubble is an item with `up` (what it's inside). `mapOf` gives what one person may see at one level; strings are only drawn for somebody who sees both ends.
- Everything starts hidden. What's inside something hidden stays hidden. "This leads to" shows the next thing at once or when this one is done; one `sweep` does all of it.
- Names are fitted so that none overlap, at every width.
- A plot start ("Beginning") is built from the entry's own links: bubbles and strings in one go, into a running campaign or as a new one.
- Hidden gear is handed out as a copy with its words, because the player doesn't have the pack.
- Rare gear goes to the whole party, one item per piece. Anybody at the table picks who gets it while it's nobody's; after that only that player or the game master passes it on. The players' choice travels as a note that the game master's page checks (`mayPass`, `holderOf` in `docs/worlds/lancer/store.js`), so two people can't both have it.

**To copy it:** take the node and string shapes and `sweep`; draw your own map.
**Watch out:** if the books print no star map, say on the page that the places are your own choice.

**Example tutorial:** (1) Open the map and press "Start a campaign". Give it a name. (2) Press "Add" and make a world. It's hidden: only you see it. (3) Open it and add a harbor and a smuggler. (4) Tie the two with a string. (5) Look as one of your players: nothing there. (6) Show the harbor and look again.

**Tests:** `tests/test_ln_galaxy.mjs`.

## Mission skyline (Lancer)

**What it does:** All missions of a campaign, played, now and next, and each one through the same steps: briefing, goal and stakes, preparation, scenes, debrief, level up, downtime.
**Take it when:** the game's rules play in missions with fixed steps. **Skip it when:** the story has no missions: take a beat chart or a bubble map.
**Where:** `docs/worlds/lancer/missions.js` (`view`), `docs/worlds/lancer/missionskit.js` (`setUp`, `lead`, `reveal`, `finish`, `forTable`, `startFight`), `docs/worlds/lancer/missionsforms.js` (`DO`)

**How it works:**
- A mission and its scenes are items, all hidden at first. A lead between two scenes shows the next one by itself, or waits for the game master: chosen per lead.
- `forTable` is the only way from the book's words to the players' item. What only the game master may read lies in a secret item.
- `setUp` makes a published mission from the packs. Twice gives the same one.
- A fight scene hands its list of enemies to the fight board and keeps the fight's id.

**To copy it:** the kit file without its look; the steps belong to the game.
**Watch out:** undo must also hide again what a finished scene had shown.

**Example tutorial:** (1) Open a campaign's missions and add one: "The bridge at dawn". (2) Write the briefing and show it. (3) Add two scenes and let the first lead to the second. (4) Mark the first one done. The second shows up for the players. (5) Press Undo and see it hide again.

**Tests:** `tests/test_ln_missions.mjs`.
