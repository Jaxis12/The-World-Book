# Story: campaigns, boards, journals and templates

Everything a game uses to hold a story: who plays in it, the map of bubbles, the cork boards, the journal, and ready-made pieces.
The D&D version is `docs/js/story/` (it sits in shared code, but still leans on D&D files). Teens in Space made the first copy for
another game. Astroprisma and Cthulhu answer "what is a campaign?" in their own way. All sample content below is invented.

## Which one to take

| You need | Take |
|---|---|
| A group of players with one game master, kept apart from other groups | [Campaigns and roles](#campaigns-and-roles) |
| Places, people and quests on a zoomable map | [Bubble map](#bubble-map) |
| Notes, pictures, lists and links pinned on a page | [Cork boards](#cork-boards) |
| The map, boards and journal in a game that isn't D&D | [Carrying the storyboard and campaign to a third game](#carrying-the-storyboard-and-campaign-to-a-third-game) |
| Secrets players can't find, even in the page's data | [Who sees what](#who-sees-what) |
| The game master shows places one by one, or a quest line does it by itself | [Revealing the story, by hand and along a quest line](#revealing-the-story-by-hand-and-along-a-quest-line) |
| Names in text that link by themselves | [Links between names](#links-between-names) |
| A searchable list of everything written | [Journal](#journal) |
| Paste a place, person or quest as text | [Building blocks and the templates box](#building-blocks-and-the-templates-box) |
| A whole adventure set up in one press | [Ready-made campaigns and known places](#ready-made-campaigns-and-known-places) |
| A list of a campaign's people | [People: tabs and the row on a board](#people-tabs-and-the-row-on-a-board) |
| Shared loot, a page about the whole party | [Party bubble and treasure pot](#party-bubble-and-treasure-pot) |
| A recap after a session | [Session write-up](#session-write-up) |
| Teach a new user, without touching their story | [Example story and tutorial tour](#example-story-and-tutorial-tour) |
| Teach a whole game: characters, stories, rules, and the book itself | [Tutorials: one of its own for every book](#tutorials-one-of-its-own-for-every-book) |
| Drawn floor plans from data | [Plan maps](#plan-maps) |
| Random tables where they are needed; what to print | [Roll tables in a bubble, and the print list](#roll-tables-in-a-bubble-and-the-print-list) |
| A game on a map, turn by turn, with or without a game master | [Voyage: the game itself is the campaign](#voyage-the-game-itself-is-the-campaign) |
| A map that groups fight over | [Campaign mode with territory](#campaign-mode-with-territory) |
| Quest lines that open level by level | [Faction stories and scripted tales](#faction-stories-and-scripted-tales) |
| Build an adventure out of story beats, or roll one | [Beat chart](#beat-chart) |
| A published investigation with clues and handouts | [Case file](#case-file) |
| That investigation as one big wall of papers and red string | [Detective board](#detective-board) |

## Campaigns and roles

**What it does:** Each campaign has its own story, players, characters and settings. Someone runs it; the others see only what they're shown.
**Take it when:** several groups or stories use one book. **Skip it when:** the game is one map or one ship with little written story: see Voyage.
**Where:**
- D&D: `docs/js/story/campaigns.js` (`campsView`, `newCampaign`, `readyMade`), with `pickCampaign` and the `Story` class in `docs/js/story/storycore.js`, and `docs/js/story/story.js` (`storyRoute`, `storyOf`).
- Teens in Space: `docs/worlds/teensinspace/games.js` (`gamesView`, `tableView`, `head`) and `docs/worlds/teensinspace/store.js` (`camps`, `campOf`, `isGm`, `table`, `guests`, `crewOf`). Status: being built.

**How it works:**
- D&D: one item of kind `g`, owned by the DM. `up` on a bubble is `''` (the first campaign's front), a campaign's id (its front), or another bubble's id.
  ```js
  { id: 'camp7', kind: 'g', owner: 0, d: { name: 'The Lamp Road', who: [3, 5], lv: 4, over: false, dm: 5, seat: false } }
  ```
- A campaign a player made themself also has `by`, their number: see the next section.
- `who` = the players in it. `lv` = level cap. `dm` = a player elected to run it. `seat` = the site's DM only plays in it, so its secrets are hidden from them too. `viewAs` in `docs/js/shared/savedrules.js` turns these into what each person gets.
- Teens in Space: a kind `a` item, `d.t: 'camp'`. Whoever makes it is its GM and owns it. No election, no seat. The site's DM can always look.
- D&D shows one campaign at a time and remembers it in `localStorage` (`worldbook.campaign.v1`). Teens in Space puts the campaign id in the address: `#/ts/g/<campaign>/story`. Prefer the second: links always open the right campaign.
- A character joins one campaign through a field on the character (`ch.camp`).
- Teens in Space also has a table page for a campaign: crew cards, gauges (a number everyone watches climb to a target), the latest rolls and private notes.

**To copy it:** take the Teens in Space version. It has no D&D imports and lets any player start a game. Look at the D&D one for extras: finish a campaign, level cap, inviting with codes, a welcome text to copy, elect a player.
**Watch out:**
- D&D's first campaign has no `g` item. Its settings sit in the item `colours0` and its bubbles have `up: ''`. That is history: give every campaign an id from the start.
- Only an item's owner can change it. A GM can't delete what players made: "Delete campaign" in Teens in Space removes only the GM's own things.
- A new member must get what was shared before. In D&D the server works that out. In Teens in Space each person's own page must send it again (`settle`).

**Tests:** `tests/test_campaigns.mjs` (kept apart, elected DM, setting up), `tests/test_teensinspace.mjs`.

## A campaign any player can run

**What it does:** Anyone with a code starts a campaign, invites other players and is its game master: they build it, hide and reveal, and run its fights. The others see only what they're shown.
**Take it when:** always, in every game with campaigns (the owner's rule, 2026-12-28).
**Where:**
- Starter: `systems/starters/campaigns.js` (`newCampaign`, `isGm`, `table`, `crewOf`, `mayTouch`, `lookAs`, `letRun`), with `seeFor` from `systems/starters/secrets.js`.
- Teens in Space, Call of Cthulhu, Cyberpunk RED, Astroprisma: whoever makes the item owns it and runs it. `isGm` in `docs/worlds/teensinspace/store.js`, `isKeeper` in `docs/worlds/cthulhu/table.js`, `start` in `docs/worlds/cyberpunkred/camps.js`, `newVoyage` in `docs/worlds/astroprisma/voyage.js`.
- D&D: `newCampaign` in `docs/js/story/campaigns.js`, `may` in `docs/js/shared/saved.js`, `rolesOf` and `viewAs` in `docs/js/shared/savedrules.js`, `putItems` and `joined` in `cloud/worker.js`.

**How it works:**
- **Owner = game master.** One item of kind `a`: `{ g: '<id>', t: 'camp', name: 'The Lamp Road', who: [4, 5], over: false }`, sent to its owner, to `who`, and to the site's DM (0). No role to ask for, nothing to approve.
- **Inviting:** the people in `cloud.who().mates`. Codes are the site's DM's: a player never makes one.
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

**Example tutorial:** (1) Open Campaigns and press "Start a campaign". Call it "The Lamp Road" and tick a friend. (2) Make a place "The inn" and show it to everyone, and a place "The cellar" that stays hidden. (3) Look as your friend: only the inn is there. Go back to yourself. (4) Your friend opens the campaign and puts a character in it. Now you see that character at your table. (5) Show the cellar: it appears for your friend.
**Tests:** `cloud/test_cloud.mjs` ("a player starts a campaign of their own"), `tests/test_starters.mjs`.

## Who sees what

**What it does:** Every bubble, pin and string is hidden, for everyone, or for chosen people. Secrets never reach a player's browser. The game master can look "as" a player.
**Take it when:** always, if anything is secret. **Skip it when:** solo games.
**Where:**
- Rules: `docs/js/shared/savedrules.js` (`viewFor`, `viewAs`, `sees`, `seeOf`, `tidy`, `merge`), used by both the page and the server, `cloud/worker.js`.
- D&D buttons: the methods `seeBox`, `readSee`, `askSee` and `share` of `Story` in `docs/js/story/storycore.js`.
- Kind `a` version: `docs/worlds/teensinspace/store.js` (`seeFor`, `put`, `settle`, `tidyUp`). Status: being built.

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

**Tests:** `tests/test_story.mjs`, `tests/test_teensinspace.mjs`, `cloud/test_cloud.mjs` (the server's side).

## Revealing the story, by hand and along a quest line

**What it does:** Everything in a campaign starts hidden. The game master shows it piece by piece with one press. And when somebody is asked to find a person or thing, the next place of that quest line appears by itself.
**Take it when:** always, when a game has campaigns or a story (the owner's rule, 2026-12-28: `WORLD-BOOK-RULES.md`, Rule 4). Take **both** parts. **Skip it when:** solo games.
**Where:**
- By hand: "Places this leads to", `docs/worlds/teensinspace/board.js` (`revealBox`) and `docs/js/story/storyboard.js` (`revealBox`).
- Along a quest line: `systems/starters/quests.js` (`ready`, `give`, `finish`, `takeBack`, `heard`). **No game has it yet**; the owner asked for it as part of the template.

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

**Example tutorial:** (1) Make a place "The mill" and leave it hidden. (2) Make a quest "The lost bell" with a step: looking for "Old Mira", shows "The mill". (3) Look as a player: no mill. (4) Write a note as somebody at the inn: "Can you find Old Mira?" (5) Look as a player again: the mill is there, its secrets aren't. (6) Press Undo, then show the mill with its tick instead.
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
  { kind: 'b', up: 'town1', see: 'none', d: { type: 'place', name: 'The Tin Kettle', x: 0.2, y: -0.3, r: 0.25, color: 'gold', text: 'A noisy inn.', secret: 'The cook is a spy.' } }
  ```
- Types: place, person, group, event, item, quest, lore (`TYPES`). Ten colours with names the user can change (`COLORS`).
- It is one SVG. The camera is kept relative to the bubble you are in, so it stays sharp at any depth.
- A bubble shows what's inside once it is big enough on screen. A string to something not visible is drawn to its nearest visible parent.
- `spot` in `docs/js/shared/savedrules.js` finds free room for a new bubble.
- Works by touch, mouse and keyboard, and respects "less motion".

**To copy it:** for orbits take the two Teens in Space files; for bubbles inside bubbles take D&D's and leave out the template buttons and the fight badge. It needs a `Story` object (`S`) and the shared `docs/js/shared/ui.js`, `docs/js/shared/savedrules.js` and `docs/css/story.css`.
**Watch out:** don't turn positions into pixels; the nesting breaks. Two people can move bubbles into each other: `Story.refresh` opens such loops, keep that part.
**Tests:** `tests/test_story.mjs` (`spot` and nesting).

## Cork boards

**What it does:** Every bubble has a board, and so does the front of the campaign. Pin notes, lists, pictures, sheets, music, links and other bubbles; tie them with yarn. A side page holds the bubble's text.
**Take it when:** you take the bubble map, or want a free-form page for one thing. **Skip it when:** plain notes in a list are enough.
**Where:**
- D&D: `docs/js/story/storyboard.js` (`boardView`, `WIDE`).
- Teens in Space: `docs/worlds/teensinspace/board.js` (`boardView`, `PINS`, `WIDE`). Status: being built.

**How it works:**
- A pin's `up` is its board. `x`, `y`, `w`, `h` are pixels. Its type picks how it is drawn.
  ```js
  { kind: 'p', up: 'inn1', see: 'all', d: { t: 'list', title: 'To buy', items: [{ t: 'Rope', done: false }], x: 40, y: 60, w: 220, h: 160, color: 'blue' } }
  ```
- The side page: words to read aloud, About (players see it), Only you (secret), what's inside, strings, where it is mentioned.
- "Places this leads to": the places a bubble names or is tied to, each with a tick that shows that one place to the players.
- A picture can have marks that open bubbles; a mark can be hidden from players (`look` in `Story`).
- Double-click for a note. Paste or drop pictures and links. Under 760 px the pins become one column.
- `typing` saves shortly after the last key, and one stretch of typing is one undo.

**To copy it:** take the Teens in Space file. Replace what the `sheet` pin draws, the placeholders and the text formatter `md`. The D&D board also shows fights, shops, treasure, roll tables, a people row, stat block pins and PDF page links: each comes from a D&D file. Add your own version only if the game has such a thing.
**Watch out:**
- Don't redraw while someone types or drags. The view returns `{ refresh, busy, end }`, and the page waits while `busy` is true. Always call `end`.
- For a kind `a` game, `d.t` already says what the item is. The pin's own type moves to `d.kind`.
- `docs/css/story.css` is made for light paper. On a dark book give pins light cards with dark ink, as in `docs/worlds/teensinspace/ts.css`.

**Tests:** `tests/test_story.mjs`, `tests/test_teensinspace.mjs`.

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
**Tests:** `tests/test_story.mjs`.

## Journal

**What it does:** Lists every bubble and note of the story, to search, filter, group and sort.
**Take it when:** you have boards. **Skip it when:** a dated log is enough: Astroprisma's voyage and Cthulhu's case do that.
**Where:**
- D&D: `docs/js/story/journal.js` (`journalView`).
- Teens in Space: `docs/worlds/teensinspace/journal.js` (`journalView`). Status: being built.
- A log with a tab for each person: the function `journal` inside `docs/worlds/astroprisma/voyage.js` (not exported).

**How it works:**
- It stores nothing: it reads the bubbles and pins. "Write an entry" makes a note pin on the front board.
- Filters: about whom, kind, tag, colour. Groups: place, link, kind, tag, date, colour, who sees it. The choice is kept in the address.
- It draws 300 cards, then "Show the rest".
- The voyage kind is different: the game writes lines itself (moves, rolls, purchases) and players add their own as separate `note` items.

**To copy it:** the Teens in Space file differs from the D&D one only in imports and the missing session button.
**Watch out:** players can't write into the game master's item, so each player's line must be an item of its own. Cap an automatic log: voyage and case both keep 400 lines.
**Tests:** `tests/test_story.mjs`.

## Carrying the storyboard and campaign to a third game

**What it does:** The full map, boards, journal and campaign, in a game of your own. Teens in Space did it first; this is what it took.
**Take it when:** your game has a game master and a written story. **Skip it when:** Voyage or Case file fits better.
**Where:** copy from `docs/worlds/teensinspace/story.js` (`Story`, `storyView`, `leave`), `docs/worlds/teensinspace/map.js`, `docs/worlds/teensinspace/board.js`, `docs/worlds/teensinspace/journal.js`, `docs/worlds/teensinspace/store.js`, `docs/worlds/teensinspace/games.js`, and the routes in `docs/worlds/teensinspace/pages.js`. Status: being built, so compare with the newest version first.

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
| Runs the game | the site's DM, or an elected player | whoever made the campaign | any player can be GM |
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
4. From `games.js` take `head` and the make, invite, leave and delete parts of `gamesView` and `tableView`.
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

**To copy it:** keep the heading, label and nesting parts of `parse` and `write`. Replace the lines for fights, items, shops and coins with your game's own. Save through your `Story.put`, not the book.
**Watch out:** a template must stand on its own: one top bubble, nothing of a bought book. Saving one with the same name replaces it. A pack has a size limit, so the own-templates pack is capped.
**Tests:** `tests/test_blocks.mjs` (text to bubbles and back, nothing leaks), `tests/test_templates.mjs`.

## Ready-made campaigns and known places

**What it does:** Sets up a whole adventure in one press: map, people, fights, maps and strings, all hidden, except the places the characters would already know.
**Take it when:** the owner has adventure books. **Skip it when:** every story is made at the table.
**Where:** `docs/js/story/dm.js` (`fromTemplate`, `corrections`, `dmPack`, `templates`), `docs/js/story/campaigns.js` (`readyMade`). Only D&D has it.
**How it works:**
- The adventure is a DM-only pack: `{ bubbles, items, maps, pins, strings, gaps }`. `fromTemplate` makes fresh items with new ids.
- A bubble marked `known` starts visible to everyone: its name and About text only.
- Each made bubble keeps `d.src`: where it came from, and a mark of what it said then. When the pack is corrected later, `corrections` changes only what the DM hasn't touched and lists the rest.
- `gaps` (things the maker couldn't confirm) become a red note for the DM. Nothing is guessed.

**To copy it:** the idea and the `d.src` mark carry over. `fromTemplate` writes D&D kinds: make yours write through your `Story.put`.
**Watch out:** the text comes from bought books. It lives in private packs only, never in `docs/`. For a kind `a` game, split the secrets off on the way in.
**Tests:** `tests/test_campaigns.mjs`, `tests/test_spoilers.mjs`.

## People: tabs and the row on a board

**What it does:** A tab for each campaign with all its people, and above each board a row of who is here and who is named.
**Take it when:** you have person bubbles. **Skip it when:** there are few people.
**Where:** `docs/js/story/people.js` (`npcTabs`, `peopleRoute`, `news`), `docs/js/story/folk.js` (`folkOf`, `folkRow`, `label`, `cut`), `docs/js/story/statlink.js` (`ownBlocks`). For people met, one by one: `docs/worlds/cthulhu/table.js`.
**How it works:**
- No extra data: a person is a bubble of type `person`. Lines such as `**Who:**` and `**Wants:**` in the DM's text are picked out by `label`.
- "Here" = inside this bubble but not in a place inside it. "Named" = in its text, pins or strings, at most 12.
- Stats are shown to the DM only.

**To copy it:** `folkOf` works on the `Story` shape and is easy to take. Replace the stat link.
**Watch out:** the lines are read out of free text. If you start fresh, use real fields.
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
**Tests:** `tests/test_party.mjs`, `tests/test_shops.mjs`.

## Session write-up

**What it does:** One button writes what changed since the last session. The DM edits it and can show it to the players.
**Take it when:** play leaves traces in saved data. **Skip it when:** the game already logs every step.
**Where:** `docs/js/story/session.js` (`writeUp`, `writeSession`, `snapNow`, `lastSnap`).
**How it works:**
- `snapNow` is a small picture of the campaign now, kept with the campaign (`g.d.snap`). `writeUp` compares it with the last one: bubbles newly shown, fights done, treasure log, level, players' notes.
- It is saved as a note tagged `session` on the front board. A second note holds what only the DM should read.
- No AI, nothing made up: only what the site knows.

**To copy it:** keep the snapshot idea. Choose your own list of what to compare.
**Watch out:** the first campaign keeps its snapshot in one browser only (`worldbook.snap.v1`). Keep yours with the campaign.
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

**Tests:** `tests/test_dnd_tutorial.mjs`.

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
**Tests:** `tests/test_ap_campaign.mjs`.

## Faction stories and scripted tales

**What it does:** A quest line that opens level by level as a group trusts you more; and longer stories played step by step with buttons.
**Take it when:** the books have fixed quest lines with rewards. **Skip it when:** the game master writes quests as bubbles.
**Where:** `docs/worlds/astroprisma/story.js` (`mountStory`, `rewardOf`, `missionQuest`, `logMission`), `docs/worlds/astroprisma/tales.js` (`storySteps`, `taleHtml`, `taleRun`).
**How it works:**
- Levels: progress is on the character's sheet, for example `{ harbour: { done: 2, ending: '', mission: null } }`. The next level opens at a standing number. Later ones are behind a spoiler button.
- The reward box fills itself in and can be changed before it is taken.
- Missions are rolled, one die for each column, and land in the quest log.
- Tales: one record per story on the voyage: `d.stories[id] = { step: 3, place: 12 }`. A step is passed by doing it (a success, a fight won). The runner may skip one, and the log says so.
- Shapes used: a place put on the map, a side to choose, a small grid walked with keys and gates, one event a day.

**To copy it:** the level list and the reward box are easy to redo. From the tales take the record and the step bar; the steps are written for certain packs.
**Watch out:** a story whose pack isn't there must not show. Give each reward a mark so it can be taken once.
**Tests:** `tests/test_ap_campaign.mjs`, `tests/test_ap_expansions.mjs`.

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
- `mark` can be called from any look-up page. It writes a journal line the first time only.
- Players' notes and rolls are items of their own.
- A fight's foe numbers are in an item of the Keeper's own (`t: 'foes'`, `see: 'none'`); the case only says how hurt a foe looks.
- Tabs: now, handouts and clues, people, journal, fight, settings.

**To copy it:** the shape and `leads` fit any mystery. Your pack needs places with clues, and clues that say where they lead.
**Watch out:**
- Clue marks use a place's position in the list. If a clue is added in the middle of the pack, old ticks shift: give clues ids.

**Tests:** `tests/test_cthulhu.mjs`.

Ideas that aren't built yet: [ideas.md](ideas.md).

## Detective board

**What it does:** The storyboard without bubbles: a cork wall of papers, photos and handouts joined by red string. A published book hangs itself up: a folder per chapter, and in it every scene, handout and portrait. Ticking a clue turns its string solid and hangs up what it leads to. Players see what was found and what's still open, nothing else. Everyone can add papers, notes and strings.
**Take it when:** the story is a web of clues. **Skip it when:** places lie inside each other (Bubble map).
**Where:**
- `docs/worlds/cthulhu/web.js` (`web`, `known`, `chaptersOf`): the book's papers and strings, worked out from its places, clues, handouts and people. Nothing of that is saved. Chapters are tied where a scene's or handout's text names something of another one.
- `docs/worlds/cthulhu/story.js` (`Story`, `settle`, `wallView`, `noteId`, `short`, `spotsId`): the adapter from Teens in Space, with the book's papers mixed in.
- `docs/worlds/cthulhu/wall.js` (`boardView`): drawing, dragging, tying. The look is the `wl-` part of `docs/worlds/cthulhu/coc.css`.
- Ticks: `ticked`, `allTicked`, `setTick` in `docs/worlds/cthulhu/data.js`.

**How it works:** A paper of the book has an id like `pl~inn` and belongs to the Keeper. Only what people change is saved: where it hangs (one item per board), the Keeper's notes on it, and the ticks of the Case file. So a corrected book corrects every wall.

**Starting from a story:** `templates` in `docs/worlds/cthulhu/table.js` makes the list of ready-made campaigns from the books themselves (a book of more than three chapters is one, a loose scenario is one), and `caseFrom` makes the campaign, with the scene its chapter opens with already on the players' wall. A new book pack appears in the list by itself. `#/coc/campaigns?from=<id>` opens it with one picked.
**Watch out:**
- Saved lists keep only keys of letters, digits, `_`, `:` and `-`, 40 long, 300 per list; anything else vanishes silently. Hence `short` and `setTick`.
- A paper's text is the Keeper's: players get its name only (`refresh` leaves `sub` out).
- With many papers, open the wall near the found ones, not zoomed out to all.

**Tests:** `tests/test_cthulhu.mjs`.

## Beat chart

**What it does:** Builds an adventure as a row of beats: opening, talk and trouble in turns, climax, ending. Roll the whole row, reroll one, drag or use buttons, write notes, then hang it in a campaign as a job with its beats. The same page set has street encounters, printed jobs and a downtime week.

**Take it when:** the game's books have loose story pieces of a few kinds and a rule for their order.

**Where:** `docs/worlds/cyberpunkred/gigs.js` (`skeleton`, `fill`, `place`, `move`, `problems`, `hangChart`, `setUp`, `rollStreet`, `foesOf`, `pinEncounter`, `crewWeek`), pins in `docs/worlds/cyberpunkred/pins.js` (`pile`).

**How it works:**
- A chart is a list of `{ id, kind, ref, note }`. All steps are pure functions that give a new list, so undo is keeping the old one.
- `problems` only warns. The game master may break the order.
- The draft lives in the browser until it's hung. Hanging makes everything hidden: the crew's part has names only, the book's text and the notes are in the GM's own items.
- `foesOf` reads how many foes there are from the words ("half as many as there are Players"). It's a first guess with plus and minus beside it, never a rule.

**Watch out:** setting up a printed job twice must find the first one, and paying a character of somebody else is only a message until their page opens.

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
- An item can't change owner. Handing over sends the new GM a copy to accept; then every player's own things move along on their next visit.

**Watch out:**
- What the book gives no address hangs in the water under a tape, for the GM to drag into town.
- A player taking a job, leaving or getting paid is a message. It lands when the other person's page opens.

**Tests:** `tests/test_cpr_city.mjs` (three pretend browsers that each get only what the server would send, then the real page).
