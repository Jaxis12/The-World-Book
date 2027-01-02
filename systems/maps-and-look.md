# Maps, vehicles, extra modes and look

Maps players explore, ships they build, big optional modes, and how a book gets its own look, art and prints.
Systems only, no content. Copy a file into your own world's folder and rename its style names; never import another world's file.
`docs/js/` and `docs/css/` are shared: import from them, but ask the owner before changing them.

## Which one to take

| You need | Take |
| --- | --- |
| A map the group travels across, space by space | Hex map |
| Places that are rolled up when someone arrives | Generated places |
| Fuel, upkeep, turns that pass while travelling | Travel cycles and resources |
| "Gain 2 of this, lose 3 of that" in book text as buttons | Results as buttons |
| Colours on the map for who holds what | Territory overlay |
| A city you can zoom into, down to the streets | Detailed city |
| Many pictures of one thing, big on a press | Gallery |
| A picture on the map that fits what was found | Tile art |
| A fancy pop-up card when a place is clicked | Hologram card |
| A map of ideas, scenes and places, not of travel | Nested story map |
| A ship or vehicle put together from parts | Vehicle builder |
| A meter that fills when the crew uses its ship hard | A strain meter on a shared vehicle |
| Many finished vehicles to buy, lend, dent and upgrade | Garage of kept vehicles |
| A shop that refuels, repairs and refits the ship | Hangar and shipyard |
| Smaller expansions: dungeons, networks, roaming enemies | Side modes |
| A whole second game on top: found and run a faction | Own-faction campaign mode |
| Places that earn each turn and can be attacked | Holdings that earn each turn, and raids on them |
| Alliances that are earned, kept and broken | Treaties, pacts and betrayal |
| A book that looks like its own game | Theming a whole book |
| Letters of its own, with an open licence | Theming a whole book, "Fonts" |
| A page that shows how badly your character is doing | Pages that fray with your character |
| A dark or a light version of one game's look | Dark mode for one game |
| A whole book as an old computer with windows | Map on a monitor, windows on a desktop |
| Moving stars, flicker, typed text, music | Motion and music |
| A cover, and bought art kept private | Covers and private art |
| Cards, tokens and sheets on paper | Paper tokens and cards |
| Two-sided 3D-print figures and their colours | 3D-print minis |
| Pages that work on a phone at the table | Phone and computer layouts |
| A sky in the menu's color, and figures lit from behind | A sky per menu, and backlit figures (Lancer) |

## Hex map

**What it does:** Draws a star map of numbered hexes in rings round a centre. Players see where they are, where they can go and what was found, and click or use the arrow keys to pick a hex.
**Take it when:** travel goes space by space on a fixed board. **Skip it when:** places have no fixed distance (use the nested story map).
**Where:**
- `docs/worlds/astroprisma/map.js` (`hexes`, `DIRS`, `hex`, `ringOf`, `near`, `toward`, `hexToward`, `hexName`, `mapSvg`)

**How it works:**
- Each hex has a number and axial coordinates. The layout comes from the game's pack, with a built-in one as a fallback:
  `{ "n": 1, "q": 0, "r": -1, "ring": "inner" }`
- `near` gives neighbours, `toward` follows a direction, `ringOf` says which ring (which decides the table to roll on).
- `mapSvg` takes what this viewer knows and returns an SVG string. It saves nothing and listens to nothing.
  `mapSvg({ seen, ship, can, marks, pick, pins, style, zones, zoneColor, flags, own })`
- Every hex is a `<g data-hex role="button">` with a full spoken label. The page around it handles the click.
- Arrow keys move the focus, Home goes to the ship, Enter or Space clicks. One listener on the document does this, set up once.

**To copy it:** Take the file. It leans on `docs/js/shared/text.js`, the world's `data.js` (pack data) and `art.js` (pictures; drop it for plain colours). Change the words for kinds and rings and the drawing size.
**Watch out:**
- The board size is fixed at 36 hexes in 3 rings. A pack layout of any other length is ignored, and `docs/worlds/astroprisma/voyage.js` also counts to 36 in its fields and loops. Change every place.
- Give the document-wide key listener its own guard name, or two worlds will block each other.

**Example tutorial:** (1) Open a journey. The map is a ring of hexes round a star, and the ship is marked. (2) Click any hex: a panel tells you what
is known about it. (3) Now use the keyboard: Tab to the map, press the arrow keys and see the focus go from hex to hex. Home jumps to the ship. (4)
Look for the lit hexes next to the ship. Those are the ones you can reach. (5) Pick a lit hex and press "Move here". The ship is there now, and other
hexes light up.

**Tests:** `tests/test_astroprisma.mjs` (geometry, labels, keys), `tests/test_ap_wire.mjs` (marks)

## Generated places

**What it does:** Moving onto an unknown hex rolls up a place: table after table, as the book's rules say. The result stays on that hex with its offers, fights and notes. A game master can roll ahead in secret or place things by hand.
**Take it when:** the book has linked random tables. **Skip it when:** every place is written beforehand.
**Where:**
- `docs/worlds/astroprisma/chain.js` (`rollChain`): follows table to table
- `docs/worlds/astroprisma/voyage.js` (`ringTable`, `typeTable`, `nextTableOf`, `moonsDone`, `found`, `voyageView`, `hexFightSets`): the page

**How it works:**
- One saved thing holds the whole journey. A hex is kept under `system:hex`:
  `{ t: 'voyage', at: 4, s: 0, cycle: 3, hexes: { '0:4': { name: 'Quiet moon', kind: 'planet', cycle: 3, steps: [{ table: 'small-places', n: 5, at: 2 }] } }, used: { 'small-places': [2] }, log: [] }`
- `steps` hold the table id and the row's place in it, not the text. The text is looked up when shown, so private book text never lands in a save.
- `rollChain` follows a row's `then` tables, skips rows already had, and stops at a set number of steps and depth. `found` turns the steps into a name and a kind for the map.
- **Moving:** check the neighbour, the way and any open fight; pay the fuel; add a cycle; roll if unknown; run arrival rules; tell the side modes. A second press is asked for when it would hurt or someone is still reading.
- **Two styles of play:** open (everyone sees the roll) or with a game master. With one, the result goes into a second saved thing only they can see. The crew sees "explored, unknown" until it is shown.
- **A result can change what comes next:** a row may name the table for the next unexplored hex (`nextTableOf`). After fleeing a hex's own
  encounter, the same kind of encounter is rolled again on the next visit (`typeTable`). A planet with several moons gives one on each visit (`moonsDone`).
- **By hand:** a placed hex has `placed: true` and nothing is rolled on arrival. You can also reroll, pin notes, and pick another picture.
- **Who saves:** only the voyage's owner can. Other players' pages send small acts, and the owner's page applies them. See `docs/worlds/astroprisma/table.js` (`sendAct`, `actsFor`, `holdsVoyage`, `lease`).

**To copy it:** Copy `chain.js` whole. Do not copy `voyage.js` whole: it is over 1,300 long lines and tied to this game. Take its data shape and the order of steps in a move, and write your own page.
**Watch out:**
- Putting a new row in the middle of a pack table changes what old saves point at. Add rows at the end.
- The page is redrawn as one piece. It has to keep open panels, focus, half-typed text and half-pressed buttons, and wait while someone types.
- Two devices saving at once are merged field by field only for games named in `docs/js/shared/savedrules.js`. Add your game's line there.
- Cap your lists. The log keeps 400 lines and the gift list 300.

**Example tutorial:** (1) Start a journey without a game master and build or pick a ship. (2) Pick a hex nobody has been to and press "Move here". (3)
The site rolls, table after table, and the panel shows the place, say "Quiet moon", with each roll below it. (4) Use a button it offers, such as a
fight or a find. (5) Move away and look at the hex again: it kept its name. Going back doesn't roll a new place.

**Tests:** `tests/test_astroprisma.mjs`, `tests/test_ap_voyage.mjs`, `tests/test_ap_table.mjs`, `tests/test_ap_wire.mjs`

## Travel cycles and resources

**What it does:** Every move is one turn of the clock. It costs fuel, crew must be paid, and some tables are due every turn or every other turn. A bar on top always shows the ship's numbers and what is waiting.
**Take it when:** travel should cost something. **Skip it when:** time is loose; a plain counter will do.
**Where:**
- `docs/worlds/astroprisma/voyage.js` (`everywhere`, `crewOf`, `sheetGifts`, `canZeroHull`; the bar and the end-of-cycle panel are inside the file)
- `docs/worlds/astroprisma/exkit.js` (`giftsFor`, `ruleNum`)

**How it works:**
- The journey keeps `cycle` and the ship: `{ name: 'Kite', hull: 20, fuel: 14, shields: 0, modules: [], cargo: [], crew: [] }`.
- A pack table marked `cycle: 'every'`, `'odd'` or `'even'` becomes a button at the end of a matching cycle.
- `everywhere` is called by the dock on every page, not only on the map. It catches each player up on the cycles they missed: rest, healing, upkeep and gifts. It returns warnings with a link.
- Each player's costs come off their own sheet, on their own page. Anything one player does to another's sheet is sent as a "gift" that the owner's page takes in.
- Refuelling can be paid by one sheet or from a shared purse.

**To copy it:** Take the idea of `everywhere` plus gifts first. It is what makes shared upkeep work when only the owner can save a sheet.
**Watch out:**
- Catch-up runs again and again on many pages. Store the last cycle done, so that a second run changes nothing.
- Some amounts are read out of the pack's rule text with a pattern. Rewording the rule breaks them. In a new game, put the number in its own field.
- During a ship battle the ship's health lives in the fight, not in the voyage. Read it from the one that counts.

**Example tutorial:** (1) Look at the bar with the ship's numbers and remember the fuel. (2) Move one hex. The fuel is one lower and the turn counter
one higher. (3) If a button for the end of the turn has appeared below the map, press it: some tables are rolled every turn, others every second one.
(4) Open another page of the book. The same numbers and what is waiting are still in the bar. (5) Refuel at a settlement before the fuel is gone:
without it every move damages the ship.

**Tests:** `tests/test_ap_table.mjs`, `tests/test_ap_voyage.mjs`

## Results as buttons

**What it does:** Reads a result row and offers its rolls, choices, costs and rewards as buttons. Pressing one changes the right sheet or the ship.
**Take it when:** you have hundreds of rows of finished book text. **Skip it when:** you write the rows yourself: give them fields and use only the applying half.
**Where:**
- `docs/worlds/astroprisma/effects.js` (`readEffect`, `fieldEffect`, `rowOffers`, `needProblem`, `effectText`, `settle`, `applyEffect`)
- `docs/worlds/astroprisma/exkit.js` (`offersOf`, `rowPlayHtml`, `rowPart`, `rowAt`, `recorder`, `fightWon`)

**How it works:**
- Everything becomes one small shape: `{ add: { hp: -2, coins: 30 }, favor: { 'faction-a': 1 }, gear: ['rope'], fight: [], later: [] }`.
- A row's own fields win. Only without them is the text read: gains, losses, prices, stat rolls with success and failure, and choices.
- "When you deliver it" becomes `later`, a small quest that pays out in the end.
- `applyEffect` is a pure function: sheet and ship in, new sheet and ship out, plus a line of text and a list of what it could not do.
- What has been taken is kept under a key in `exdone`, so each part can be taken once.
- `recorder` keeps the dice a player rolled, so the owner's page gets the same result when it repeats the act.

**To copy it:** Copy the shape, `settle` and `applyEffect`, then change the list of keys and caps. Copy the text reader only if your book is written the same way.
**Watch out:**
- Despite its name, `effects.js` has nothing to do with animation.
- The reader is a pile of patterns made for one book's wording. Always show the full text beside the buttons, so people can do it by hand.
- Mark a standing rule with `standing: true` or it will be offered as something to take.

**Example tutorial:** (1) Move to a new place and read the result, for example "You find a crate: gain 2 coins, or open it and roll". (2) Under the
text are its parts as buttons. Choose whose sheet it is for. (3) Press "Take it". A line says what changed, and the coins are on that sheet. (4) Look
at the button again: it is used up, so nobody can take the crate twice. (5) Something the buttons don't cover? The full text is still there, so do
that part by hand.

**Tests:** `tests/test_ap_voyage.mjs`, `tests/test_ap_expansions.mjs`

## Territory overlay

**What it does:** Colours each hex by the faction that holds it, with a count for each. Everyone switches it on or off for themselves.
**Take it when:** factions hold ground. **Skip it when:** there is one side only.
**Where:**
- `docs/worlds/astroprisma/zones.js` (`zonesOf`, `turf`); the switch and legend are inside `docs/worlds/astroprisma/voyage.js`

**How it works:**
- `zonesOf({ seen, hand, str, campaign, bases, barriers })` gives `{ 4: 'faction-a', 9: 'neutral' }`. Pass it to `mapSvg` as `zones`.
- It is worked out fresh each time and never saved. Only claims set by hand are saved, with the voyage, and these always win.
- A settlement belongs to its ruler. In the campaign a stronger faction claims more kinds of hex. Two claims on one hex make it neutral.
- The switch is kept on the device (`localStorage`), so it changes nothing for others. The picture style of the map is different: it is saved with the voyage, for all.

**To copy it:** Take the pattern: a pure function plus a switch on the device. Write your own claim rules; the ones here and the faction names are this game's.
**Watch out:** Work the zones out only from what this viewer may see. Otherwise the colours give away hidden places.
**Example tutorial:** (1) Open the map of a journey and turn on the switch "Faction overlay" below it. (2) Hexes with a known owner get that group's
colour, and a legend counts them. (3) Look for the colour for contested hexes: two groups claim those. (4) Ask a friend to look at the same map:
theirs hasn't changed, since the switch is only for you. (5) Explore a settlement and look again. Its hex now has a colour, because only what you know
is coloured.
**Tests:** `tests/test_ap_zones.mjs`

## Detailed city

**What it does:** On a computer, a drawn campaign map turns into a city as you zoom in: coast, every street with its name, 11,000 buildings that lean away like seen from the air, traffic, and the book's numbered places at their exact spots. Sharp at any size, by night and by day. Phones keep the simple map.
**Take it when:** a book has a detailed city map as a picture. **Skip it when:** the picture itself is enough (a big image with zoom).
**Where:** `docs/worlds/cyberpunkred/streets.js` (`streets`), wired into `docs/worlds/cyberpunkred/city.js` (`deep`, `about`). Data: a private pack, made by `personal/books/cyberpunkred/city/` (`classes.py`, `roads.py`, `fit.py`, `badges.py`, `build.py`).

**How it works:**
- The picture is traced once into numbers: outlines, middle lines of the streets, the letters, the markers. Nothing of the image is shown. The buildings are ours: rows along each street, by district (`ST` in `build.py`).
- Numbers go as base64 whole numbers, so the whole city is under 700 KB. Path2D objects are made once; houses are kept in squares of 48 and only those in the window are drawn.
- It has the same camera as the pins, so saved pins never move. `fit.py` finds how the new map lies on the old one from land and water.
- Far away roofs are drawn in one go per colour. Closer, each house gets walls, windows and things on its roof, the farthest from the middle first.

**Watch out:**
- The markers list only places everybody may read. A place from a mission would give itself away by its marker.
- An odd shape in the book's map can be real: a rectangle that looked like a map legend was a spaceport. Read the book before removing it.

**Example tutorial:** (1) Open a campaign's city map on a computer. You see a drawn map with districts. (2) Press "Street", or turn the mouse wheel.
The drawing turns into streets with houses and names. (3) Drag the map to look around. (4) Click one of the numbered places: a card says what it is.
(5) Press "All" to see the whole city again. On a phone the "Street" button isn't there, and the simple map does the job.

**Tests:** `tests/test_cpr_city.mjs`.

## Gallery

**What it does:** All pictures of an entry: one beside the text, the rest as a row of small ones, each opening big with zoom and drag.
**Where:** `docs/worlds/cyberpunkred/pics.js` (`shots`, `shot`, `gallery`, `wirePics`); `picOf` in `docs/worlds/cyberpunkred/data.js`.
**How it works:** a picture's id is its entry's id; more of them are `<id>@2`, `<id>@3`. `{ id, same }` shares another's picture. Pictures of a hidden mission are in that mission's own `dm-` pack, so players never receive them.
**Example tutorial:** (1) Open an entry with pictures, say a place called "The Glass Market". One picture is beside the text, and more are in a row of
small ones. (2) Press a small one: it opens over the page, fitted to the window. (3) Press "Bigger", then drag the picture to look at a corner. (4)
Press "Fit it" to see it whole again. (5) "Close" brings you back to where you were reading.
**Tests:** `tests/test_cpr_ref.mjs`.

## Tile art

**What it does:** Puts a picture on each explored hex that fits what was rolled there. The group picks one of several art styles, or another picture for one hex.
**Take it when:** you have a set of tiles. **Skip it when:** you don't: the map shows coloured shapes by kind without any art.
**Where:**
- `docs/worlds/astroprisma/art.js` (`hexArt`, `hexStyles`, `mapStyle`, `tileNames`, `hexArtSelect`, `styleSample`, `img`)

**How it works:**
- Art is a list in the pack: `{ "id": "a-moon", "set": "hex1", "name": "Small Moon", "of": "small-places", "w": 300, "h": 260, "pic": "data:image/webp;base64,…" }`
- `hexArt` tries in this order: the picture picked by hand, the most exact row that was rolled, then the name of the place.
- With several pictures for one name, the hex number decides which. So a hex keeps its picture on every redraw and for every player.
- A hidden hex gives no picture at all.

**To copy it:** Take `hexArt` and its helpers. Name the art after your table rows and most of the matching is done.
**Watch out:**
- The picture field is `pic`. Do not call it `src`: the pack builder uses `src` for the book an entry came from.
- `art.js` also holds fixed faction names and colours. Replace them.

**Example tutorial:** (1) Explore a hex. If the art is there for you, a picture that fits the place appears on it. (2) Whoever runs the journey sees
"Map style" under the map: press another style and every picture changes, for the whole crew. (3) Pick one explored hex and find "Picture" on its
panel. (4) Choose another picture. Only that hex changes. (5) Choose "Chosen from what's there" to go back to the picture the site picked.

**Tests:** `tests/test_astroprisma.mjs`

## Dark mode for one game

**What it does:** A moon button in the header, and a switch in Settings, turn one game's pages dark. Kept on the device. The D&D book has it.
**Take it when:** a game's normal look is light. **Skip it when:** it's dark already.
**Where:**
- `docs/worlds/dnd/pages/dark.js` (`dress`, `isDark`, `setDark`)
- `docs/worlds/dnd/dnd.css`: the book's own touches, then the dark colours
- `docs/worlds/cyberpunkred/look.js` (`lamp`, `isDay`, `setDay`) with `docs/worlds/cyberpunkred/cpr.css`: the other way round, dark by nature with a day version (`body.cpr-day`). Every colour in the game's style files is a named one, so day is one block of new values

**How it works:** The shared colours are variables, so dark mode changes those and then the places with a fixed colour. Pictures of paper (map, notes, open books) get the light colours back and stay paper.
**Watch out:**
- Everything is for the screen only, so printing never turns dark.
- The minis have black outlines: put a light plate behind them.
- A colour used both for words and as a background needs two values in the dark.
- Check a new page with fixed colours in both modes.

**Example tutorial:** (1) Open the D&D book and press the moon in the header. The pages go dark and the moon becomes a sun. (2) Open a map or a note:
it still looks like paper, on purpose. (3) Go back to the shelf and open another game: that one hasn't changed. (4) Come back tomorrow on the same
device: it is still dark. On your phone you choose again. (5) Press the sun to make it light.

**Tests:** none

## Map on a monitor, windows on a desktop

**What it does:** Makes a whole game look like an old home computer over its own background: panels are windows, the front page has desktop icons, and the map is on a tube monitor whose keys are the map styles.
**Take it when:** the game is retro or about computers. **Skip it when:** another game on the shelf already looks like this: give each its own idea.
**Where:**
- `docs/worlds/astroprisma/ap-os.css`: one style file loaded after all the others, screen only
- `docs/worlds/astroprisma/os.js` (`deskHtml`): the desktop icons
- `docs/worlds/astroprisma/voyage.js` (`voyageView`): the map inside `.ap-tube`, inside `.ap-mapbox`

**How it works:** A window's title bar is the panel's own heading, so no page needed new markup. The glass (scan lines, glare) is one empty element over the map that ignores the pointer.
**Watch out:**
- Put no buttons in a title bar that do nothing. Only windows that fold have a + or – key.
- A pixel font's digits can look alike. Leave them out of the font with `unicode-range`, and a readable font takes over.
- A fixed-width text font is wider: check phones, sticky bars and buttons again.

**Example tutorial:** (1) Open the front page. The icons are the parts of the book, as on an old computer: press one to go there. (2) Open a journey.
Every panel is a window with its name in the bar on top, and the map is on a monitor. (3) Press the bar of a window that has a small + or – key: it
folds. (4) Press a key under the monitor to change the style of the map. The screen's glass is only for show and never catches a click.

**Tests:** none for the look itself; `tests/test_astroprisma.mjs` for the map

## Hologram card

**What it does:** On a computer, clicking a hex raises a glowing card above it with its picture, what was found, notes and the latest log lines. The tint is the viewer's own colour.
**Take it when:** the side panel is far from the map. **Skip it when:** most people play on phones; they keep the normal panel.
**Where:**
- `docs/worlds/astroprisma/holo.js` (`holoFits`, `showHolo`, `placeHolo`, `hideHolo`, `holoAt`, `tint`, `named`, `agoText`)
- `docs/worlds/astroprisma/ap.css` (the part headed "the hologram")
- `docs/worlds/astroprisma/vibe.js` (`cardAttrs`, `cardFace`): the same idea for items, shown on hover or keyboard focus

**How it works:**
- `holoFits` checks for a wide screen with a real mouse. If it says no, nothing is made.
- The card is added to the page body, outside the part that gets redrawn. A refresh does not close it or play its animation again.
- After every redraw the page calls `placeHolo` to put it back above its hex. It opens below when there is no room above.
- Escape, a click elsewhere and leaving the page close it.
- The colour comes from one style variable, which the chat dock sets for each viewer.

**To copy it:** Take the file and its style block, rename the `ap-` names, and rewrite the part that fills in the text.
**Watch out:** Leave out loot and secrets: the card is a summary and must follow the same "who sees what" as the panel. Faction names are fixed in this file.
**Example tutorial:** (1) On a computer, click an explored hex. A glowing card rises above it with its picture, what was found and the latest lines of
the log. (2) Click another hex: the card moves there. (3) Read the side panel as well: it has the full text and the buttons, the card is only the
short version. (4) Press Escape, or click beside the map, and the card is gone. On a phone you won't see it; use the panel.
**Tests:** `tests/test_astroprisma.mjs` (texts only)

## Nested story map

**What it does:** Bubbles inside bubbles, as deep as you like, tied together with strings. You zoom into a place to see what is in it, drag things about, and light up one colour or kind.
**Take it when:** the map shows how scenes, people and places hang together. **Skip it when:** distance and movement count (use the hex map).
**Where:**
- `docs/js/story/storymap.js` (`mapView`): the first version, D&D's, with fights and copied blocks
- `docs/worlds/teensinspace/map.js` (`colorOf`, `mapView`) with `docs/worlds/teensinspace/orbits.js` (`system`, `landing`, `spot`, `reachOf`): the same bubbles drawn as space. The campaign is a sun, its bubbles are planets on orbits, and what's inside a bubble goes round it as moons
- `docs/worlds/teensinspace/board.js` (`PINS`, `WIDE`, `boardView`): the board inside a bubble, drawn as holograms

**How it works:**
- A bubble is `{ id: 'b1', up: 'b0', d: { x: 0.3, y: -0.2, r: 0.25, color: 'blue' } }`. Its place and size are measured from its parent, so any depth stays sharp.
- The page passes in one object `S` with the bubbles and everything the map may do (`edit`, `by`, `kids`, `strings`, `can`, `put`, `undo`, `go`, `tieDialog`). The map never talks to the cloud.
- `mapView(S, host, at)` returns `{ refresh, busy, end }`. Call `refresh` on new data, look at `busy` before you do, and call `end` when leaving.
- Drop a bubble into another to move it inside. A tool ties two with a string. A find box flies to the match.
- With reduced motion set, it jumps instead of flying.

- **As orbits (Teens in Space):** the saved bubble is the same. Only its direction, the order of the distances and `r` are read: the nearest gets the inner orbit, and `system` spaces the orbits so nothing can touch. `landing` turns a dropped place back into `x, y`. Moving bodies are shifted, not drawn again (`shift`), and wait while you point, drag, type or use the keyboard. A button, "Stop the orbits", stops them for good on this device, and `prefers-reduced-motion` never starts them.
  Dropping a moon on the sun takes it out of what it was in and makes it a planet. Very small bodies show their name only when pointed at or tabbed to.

**To copy it:** Bubbles inside bubbles: D&D's file, without its fights. Orbits: the teens files. Both have the same `mapView(S, host, at)`. It leans on `docs/js/shared/savedrules.js`, `docs/js/shared/ui.js` and the `st-` styles in `docs/css/story.css`. The boards and who sees them are part of the story systems, not of this file.
**Watch out:** Those styles are made for a light page. A dark book has to recolour the cards; `docs/worlds/teensinspace/ts.css` shows how.
**Example tutorial:** (1) Open a story and press "Add a bubble". Call it "Harbour town". (2) Add a second one, "The old lighthouse", and drag it onto
the town. It is inside the town now (among the orbits: a moon of it). (3) Zoom in on the town to see it, and out again. (4) Add "Captain Reed", press
"Tie a string", then press the captain and the lighthouse: a line joins them. (5) Type "light" in "Find a name" and choose the lighthouse. The map
flies there.
**Tests:** `tests/test_story.mjs`, `tests/test_teensinspace.mjs` (orbits), `tests/test_ts_map.mjs` (every action, in a browser)

## Vehicle builder

**What it does:** Players put a ship together and see at once what it can do and what is still missing.
**Take it when:** a shared vehicle is part of the game. **Skip it when:** it is only a name and a picture.
**Where:**
- **By modules:** `docs/worlds/astroprisma/starship.js` (`SLOTS`, `modules`, `fitsSlot`, `slotted`, `startProblem`, `starters`, `layout`, `shipArt`, `buildHtml`, `buildSay`, `buildPreview`, `intoOpts`)
- **By crew choices:** `docs/worlds/teensinspace/games.js` (`shipView`), `docs/worlds/teensinspace/rules.js` (`startParts`, `freshShip`, `shipParts`, `costOf`, `fixCost`, `spenders`, `heatMax`, `heatNow`, `lostNow`), `docs/worlds/teensinspace/store.js` (`shipItem`, `makeShip`, `shipOf`, `act`, `setShip`)
- **The shipyard:** `docs/worlds/teensinspace/shipyard.js` (`yardView`), `docs/worlds/teensinspace/shipplan.js` (`planOf`, `start`, `spotFor`, `furnish`, `fill`, `grow`), `docs/worlds/teensinspace/shipmodules.js` (`modulesOf`, `brings`, `missing`), `docs/worlds/teensinspace/shipmap.js` (`savePlan`, `planItem`, `lacks`, `mapHomes`, `planPart`)

**Which one:** Modules when parts are items with a slot and a tier, bought and swapped later. Crew choices when the group answers questions together and everyone pays for a piece.

**How it works (modules):**
- Slots are fixed: two special ones and four open ones. The ship keeps a list of module ids in slot order, with `''` for empty.
- You take a ready-made design or pick your own. `startProblem` returns the first broken rule as a sentence, or `''`. The page shows the same rules as ticks while you pick.
- The ship is a drawn SVG with its slots round it, so it needs no pictures.

**How it works (crew choices):**
- One ship for each campaign. Kind, size and style come from lists in the pack. Questions about the ship are a list of their own,
  under the parts: the ship's keeper writes the answers and everybody reads them.
- Parts have steps with a price each. A payment is saved on the payer's own sheet: `{ ship: 's1', part: 'engine', ip: 2 }`. `shipOf` adds the ship up from all sheets, and
  puts `by` (whose sheet it was) on each payment then.
- So several people can pay for one step, with no shared purse to fight over.
- Parts that suit the chosen kind of ship are marked "fits your ship". Whoever paid the most is named as pilot (`spenders`).
- Using strong parts fills a meter: see [A strain meter on a shared vehicle](#a-strain-meter-on-a-shared-vehicle). Steps can be given up or broken, and mended for a price.
- People who don't own the ship send acts. All pages count them in at once, and the owner's page writes them down later.

**How it works (the shipyard):**
- Each step of a part brings furniture or a room (`shipmodules.js`). A bigger ship also has a longer list of rooms and furniture for living in.
- Rooms go anywhere, in any shape. Where two touch, a door comes by itself, and furniture finds its own place along the walls (`planOf`, `furnish`).
- The shape never matters. The ship is good to fly when every room the sheet asks for is aboard and its parts fit inside (`lacks`).
- The result is an ordinary drawing of the map builder, so the crew can draw on it by hand, and the GM can put a copy among the saved maps for the live table. A plan drawn by hand is checked by the names of its rooms.
- Everybody at the table may save a plan of their own, and the newest one counts.

**To copy it:** The rule checks are pure functions, so copy those and their tests first. Slots, tiers and the start rule are this game's.
**Watch out:**
- Refer to modules by id, and show something sensible when the book with that module is not there.
- A drawing made by code has to pass the map builder's own check (`checked` in its `app.js`): the unit is `space`, not `spaces`, and every kind has to be on the sheet. Its shapes also know no spaces below 0 (`cells` in `shipplan.js`).
- Big furniture only fits if the doors come out in the right place. So `start` lays the rooms, checks them and widens the tight ones, and `fill` tries other orders.
- With payments on the sheets, a sheet that is deleted or made private takes its share of the ship along. Decide what should happen.

**Example tutorial:** **With modules:** (1) On a new journey, look at the ready-made ships, or fill the slots yourself. (2) Read the line beside
"Build it" while you pick: it says what is still missing. (3) When nothing is, press "Build it". **With crew choices:** (1) Press "Add your ship" and
choose its name and kind. (2) Open "Add or improve a part" and press "Pay" at a part. (3) Pay for half a step only, and let a friend pay the rest from
their own character. The part gets better when the price is full.

**Tests:** `tests/test_astroprisma.mjs`, `tests/test_ap_shop.mjs`, `tests/test_teensinspace.mjs`, `tests/test_ts_ship.mjs`

## A strain meter on a shared vehicle

**What it does:** Using strong parts fills one meter for the whole crew. When it is full, those parts stop working and each failed defence counts one level worse.
Time, or shutting the ship down, brings it down again.
**Take it when:** the crew should feel the cost of using everything at once. **Skip it when:** each part has uses of its own (count those on the part).
**Where:** Teens in Space, on its crew-built ship:
- `docs/worlds/teensinspace/rules.js` (`heatMax`, `heatNow`, `shipParts`): the sums
- `docs/worlds/teensinspace/store.js` (`act`, `actsOf`, `foldActs`, `shipOf`): who may change it
- `docs/worlds/teensinspace/games.js` (`shipView`), `docs/worlds/teensinspace/look.js` (`heatText`), `docs/worlds/teensinspace/dice.js` (`rollWindow`): the page and the dice

**How it works:**
- The top of the meter is a base number plus the engine's steps (`heatMax`), so a better engine makes more room.
- A part says in the pack what it costs and when: `{ "name": "Soup cannon", "heat": [3, 2, 1], "per": "use" }`. A list is one number for each step of the part;
  one number is the same for all. `per` can also be an hour or a day.
- The dice window adds the cost of the ship dice you ticked by itself. A full meter takes those dice off the list.
- The ship is one saved item, and only its keeper writes it. Everybody else saves a small act, `{ k: 'heat', n: 2 }`, `{ k: 'off' }` or a lost part.
- `heatNow` adds the acts to the saved number in order of time, so they count at once for all. The keeper's page writes them down later and puts their ids in
  `done`, so each counts once; then their senders' pages clear them away.

**To copy it:** The two pure functions and the acts. The base number, the costs and what a full meter does belong to that game. More on the acts:
[Shared state with one writer](play.md#shared-state-with-one-writer-acts).
**Watch out:** Keep the number between 0 and the top after every act, not only at the end. Otherwise the order of two people's acts gives another number.

**Example tutorial:** (1) Open the ship's page of your campaign. The meter is a row of small lights with a number, such as "2 of 6". (2) Find a part
with a cost behind its name, such as the "Soup cannon", and press its "Use" button. (3) The meter goes up by that cost, for everybody in the crew. (4)
Press on until it is full: the page says that these parts have stopped, and their buttons are gone. (5) Press the button for a full hour powered down.
The meter is empty and the cannon works again.

**Tests:** `tests/test_teensinspace.mjs`

## Garage of kept vehicles

**What it does:** A page with every vehicle there is, and the ones you or your crew have: buy, fit upgrades, repair, sell, lend, compare up to three. A vehicle drives
into a fight and keeps its dents afterwards.
**Take it when:** the game has many finished vehicles with upgrades. **Skip it when:** the crew builds one ship together (use the vehicle builder).
**Where:** Cyberpunk RED:
- `docs/worlds/cyberpunkred/garage.js` (`view`, `compare`): the page
- `docs/worlds/cyberpunkred/fightrules.js` (`vehicle`, `fits`, `rides`, `setRide`, `motorpool`, `takeFamily`, `fitUp`, `upPrice`, `unfit`, `dropRide`, `bringOut`, `mendRide`, `repair`, `carOf`): the rules, no page

**How it works:**
- **Three kinds of owner.** Bought: a line in the character's gear. The crew's: a campaign item of type `ride`,
  `{ ref: 'milk-van', name: 'Bessie', ups: [{ id: 'u1', ref: 'thick-doors', via: 'pay' }], lost: 5, gone: null }`. Lent by a class ability: a pick from a pool, where a vehicle or an
  upgrade on it costs one pick each. `rides` gives a character's own and lent ones in one shape.
- Saved is only what was fitted and what was lost. `vehicle(ref, it)` works out health, armour and seats from the pack's entry plus the upgrades.
- `fits(ref, it, up)` gives `{ ok, why }`. The page lists the upgrades that fit, and the others below with the reason.
- `unfit` also takes off whatever needed that upgrade. Picks come back.
- `repair` gives the difficulty and the time, by how bad it is. You roll in the normal dice window, or say that somebody else did it.
- In a fight a dent goes back to where the vehicle is kept. If somebody else owns that crew item, the page of whoever runs the campaign sends it as an act.
- A vehicle without a picture gets a line drawing of its kind.

**To copy it:** The functions of `fightrules.js` named above and their test. The upgrade rules are data in the pack (which kinds, how often, what has to go on first): write your own.
The pool and the repair table are that game's.
**Watch out:**
- Only one lent vehicle is out at a time, except for a character who leads the pool.
- Giving a lent vehicle back has to free the picks of its upgrades too (`dropRide`).

**Example tutorial:** (1) Open the garage and choose under "Whose?" which character it is for. (2) Press the door of a vehicle, say the "Milk van",
then "Buy it". It moves to the tab with your own vehicles and the money is gone from your sheet. (3) Open "Fit something" and press the price beside
an upgrade. Look at the armour or the seats: they change at once. (4) Press "Type over" and take a few points off its health, as if it was hit. (5) A
line now says how hard mending is. Press "Repair it" and roll.

**Tests:** `tests/test_cpr_garage.mjs`

## Hangar and shipyard

**What it does:** At a dock, buttons refuel, repair, buy, sell, store and fit modules, or change the ship. A separate page lists every ship and module, with a planner to try things out.
**Take it when:** you use the module builder. **Skip it when:** the ship never changes.
**Where:**
- `docs/worlds/astroprisma/starship.js` (`hangarOp`, `hangarHtml`, `hangarView`, `hangarAsk`, `shipyardView`, `pay`, `buyInfo`, `fuelPrice`, `freeRepair`)

**How it works:**
- One pure function does every action: `hangarOp(ship, op, c)` returns `{ ship, c, text }`, or `{ why: 'The hold is full.' }`.
- Another player pays from their own sheet first, then sends the act. The owner's page runs the same function with no sheet (`c` is `null`), which means "already paid".
- The page says the refusal sentence out loud instead of only greying a button out.
- The buttons and the paying are wired up in `docs/worlds/astroprisma/market.js`; other players' acts are applied in `foldAct` in `docs/worlds/astroprisma/voyage.js`.

**To copy it:** Take the shape of `hangarOp`. One function with "result or reason" is easy to test, and works for any shop.
**Watch out:** A player pays before the owner's page checks the act. If the ship changed in between, the act is dropped without a word and the money is gone. In a copy, send it back as a gift.
**Example tutorial:** (1) Open the shipyard page and plan a ship: choose a module for each slot. It shows the price and saves the plan only on your
device. Nothing is bought. (2) Take your journey's ship to a settlement and open the hangar there. (3) Choose who pays. (4) Pick the module you
planned and which slot it goes in, then press "Buy". (5) Look at the sheet of whoever paid: the price is gone. If the button can't do it, a sentence
says why, such as a full hold.
**Tests:** `tests/test_ap_shop.mjs`

## Side modes

**What it does:** Adds the smaller expansions to the same journey: a place you walk through room by room, a network you break into node by node, enemies that move over the map by themselves, an event roll when certain things are true, contracts and renown.
**Take it when:** an expansion adds a mini-game inside the main one. **Skip it when:** it only adds rows and gear: put these in a pack and no code is needed.
**Where:**
- `docs/worlds/astroprisma/expand.js` (`expansions`, `bookOn`, `onStart`, `onMove`, `mapMarks`, `endOfCycleHtml`, `trackerHtml`, `floorPlan`, `placeLinks`, `flagshipOf`, `roamStep`, `anomalyConditions`, `anomalyRoll`, `exDo`, `applyAct`, `expandClick`)
- `docs/worlds/astroprisma/exkit.js` (tools the modes share)
- `docs/worlds/astroprisma/tales.js` (story books)

**How it works:**
- The main page calls a few fixed hooks: at the start, on each move, for map marks, at the end of a cycle, for a panel, and for clicks. A mode fills in the ones it needs.
- Each mode keeps its state under its own key in the voyage, such as `walk: { 'old-mine': { at: 2, seen: { 0: true, 2: true }, took: { 0: true } } }`.
  The numbers are the rooms' rows in the table. They are objects and not lists, so that two devices' changes merge.
- **Walk-through:** the rooms and the ways between them are read from links in the pack's text, then drawn as a floor plan.
- **Network:** `{ "nodes": [{ "id": "a", "row": "top", "col": 1, "kind": "port" }], "links": [["a", "b"]] }`. A row is `top`, `middle` or `bottom`
  (a node with a number there isn't drawn), a kind is `port`, `node` or `normal`. Every new node fills the clock, going back over seen ones is free, and you
  leave by another port than you came in by. A full clock throws the crew out and costs the character a lasting mark.
- **Roaming enemy:** takes the shortest way to its target, a step every few cycles, and shows as a mark on the map.
- **Event roll:** a list of conditions decides whether to roll and how bad it can be.
- A button carries a small order. One function works out the change or a reason against it. The owner's page saves it; a player's page sends it along with its dice.

**To copy it:** Take the hooks and the "order, change, or reason" flow. Then copy only the mode you need.
**Watch out:**
- Check game-master-only orders again where they are applied. Hiding the button is not enough.
- A mode must stay quiet when its book is not there. Ask `bookOn` first.
- Here every expansion is always in use, by the owner's choice. Another game may want a switch per campaign.

**Example tutorial:** (1) Fly the ship to a place you can walk through, say "The old mine", and press "Go in". A floor plan shows the room you are in.
(2) Read the room and use its buttons. (3) Press the button that says you are done with this room. (4) Under "Go to" are only the rooms with a way
from here: press one, and the plan moves along. Rooms you saw get a tick. (5) Walk back to the first room to leave. The next time, the mine remembers
what you did.

**Tests:** `tests/test_ap_expansions.mjs`

## Own-faction campaign mode

**What it does:** A long second game on top of the first. The crew founds its own faction, takes places on the map, earns supplies, deals with rivals, and climbs a ladder of levels to an ending.
**Take it when:** the owner wants a big expansion with its own turn, map marks and win road. **Skip it when:** a few rows or one tracker would do. This is the largest system on the site.
**Where:**
- `docs/worlds/astroprisma/banner.js` (`bannerOn`, `founded`, `bn`, `checksOf`, `levelReady`, `nextLevel`, `supplies`, `made`, `defenseOf`, `raidable`, `moveWhy`, `actWhy`, `skipWhy`, `bnDo`, `applyAct`, `onMove`, `catchUp`, `mapMarks`, `bannerHtml`, `hexHtml`, `endOfCycleHtml`, `bannerClick`)
- `docs/worlds/astroprisma/ap-banner.css`
- `docs/worlds/astroprisma/campaign.js`: the book-style campaign with faction strength, a simpler rival

**How it works:**
- All words, tables, prices and levels are in a private pack. No pack, no mode: `bannerOn` is false and nothing shows.
- State sits under one key: `banner: { name: 'The Lamplighters', colour: 'teal', level: 2, locations: [{ id: 'l1', kind: 'outpost', s: 0, h: 12 }], sup: { c: 7, kept: { l1: 2 }, x: 0, spent: [] },
  results: [], quest: null }`. Supplies have no kinds: they are counted at each place, for one turn (`c`).
- **Levels are data:** each lists checks such as `{ "locations": 3 }`. The code knows each kind of check. The page shows them as a ticked list, and `levelReady` says when to go up.
- **Rules from results are data too:** a row can carry a hook that says when it counts, where, and what it adds. The code asks for all hooks of a kind instead of knowing single rows.
- **End of a cycle has set steps:** share out supplies, take places over, then one roll for rivals and politics. `moveWhy` stops travel until they are done.
- **Attacks have a deadline.** If nobody comes in time, `catchUp` settles them. How places earn and are attacked:
  [Holdings that earn each turn, and raids on them](#holdings-that-earn-each-turn-and-raids-on-them). Alliances:
  [Treaties, pacts and betrayal](#treaties-pacts-and-betrayal).
- **Hand tools** let people set things right for the story. They must write down why, and with a game master only they may use them.

**To copy it:** Do not copy the file as a whole. Take the plan: pack-driven levels, hooks as data, a "why not" function for every action, and one state key. Write the rules in a pack first and have the owner read them.
**Watch out:**
- `catchUp` runs on many pages. Running it twice must change nothing.
- A button can be old by the time it is pressed. Send the level it was made for, and refuse it if things moved on.
- Every action has to give the same result when repeated from a player's page.
- Pick player colours that no map faction uses.
- `LEVEL_FAVOR_LOSSES_WAIT` in the file marks a rule question that is still open.

**Example tutorial:** (1) Visit a settlement on your journey first. Then open the panel for a faction of your own and found it: give it a name, such
as "The Lamplighters", and a colour. (2) Read the list for the next level. Each line is ticked or says how far you are. (3) Do what one line asks,
such as owning a place: go there and press "Take it". (4) Look at the map: the place has your colour. (5) When all lines are ticked, press the button
for the new level and read what it brought.

**Tests:** `tests/test_ap_banner.mjs`, `tests/test_ap_campaign.mjs`

## Holdings that earn each turn, and raids on them

**What it does:** Each place the group owns makes supplies every turn. The group decides what stays there as defence and what is spent. Then one roll says who attacks
which place. A place without enough defence comes under siege, with a deadline.
**Take it when:** the group owns places and should have to choose what to protect. **Skip it when:** a fixed income is enough (see Travel cycles and resources).
**Where:**
- `docs/worlds/astroprisma/banner.js` (`made`, `supplies`, `supplyTotal`, `defenseOf`, `raidable`, `graced`, `lockWhy`, `skipWhy`, `moveWhy`, `troopsRange`, `cargoSupplies`, `handSupplies`, `catchUp`)

**How it works:**
- Saved for one turn: `sup: { c: 7, kept: { l1: 2, l2: 0 }, x: 1, spent: [{ what: 'bridge', n: 1 }] }`. `kept` is what lies at each place, `x` what lies nowhere yet, `c` the turn.
  In a new turn `supplies` starts again from what the places make.
- A place makes nothing in its first turn, while it is under siege or in trouble, and when it is on another map (`made`).
- **The order is fixed:** share out, roll the target and the threat, then "Does it hold?". `lockWhy` refuses any change once the roll is made.
- The main base is never a target. A place taken this turn is safe until the next (`graced`). The group's level limits how big a threat can be.
- A place holds when its supplies plus its bonuses (`defenseOf`) reach the threat's number. If not: `siege: { loc: 'l1', by: 'rust-crows', threat: 'raid', need: 4, start: 7, until: 10 }`.
- A siege ends when the full number is sent in a later turn, when an ally is called, or when the crew goes there and wins. Some quiet turns follow.
- `skipWhy` says when there is no roll at all. `moveWhy` stops travel until the roll is made and settled.

**To copy it:** The order, the two "why not" functions and the shape of `sup` and `siege`. Replace the kinds of place, what they make, the threat table and the limit for each level.
**Watch out:**
- Never let supplies be moved after the roll is seen.
- A siege that runs out is settled in `catchUp`, by any page that opens later. It has to happen once only.
- Goods added to the hold by hand carry no source, so they don't count for a goal that asks for different sources. Say so on the page.

**Example tutorial:** (1) Your group owns a base, "Lamp House", and two places: "Quiet Moon" and "Old Mill". Open the end-of-turn panel: each place
shows the supplies it made. (2) Send one supply from "Quiet Moon" to "Old Mill" with "Send 1". (3) Make the roll. It names a place and a threat, and
now the supplies can't be moved any more. (4) Press "Does it hold?". With enough supplies there it does. (5) If not, the place is under siege. Next
turn, send the full number it asks for, before the last turn it names.

**Tests:** `tests/test_ap_banner.mjs`

## Treaties, pacts and betrayal

**What it does:** The group makes an alliance with another group by playing a quest, has a promise to keep, and can lose the alliance or betray it.
**Take it when:** groups should become friends or enemies, with effects on attacks, help and prices. **Skip it when:** a standing number for each group is enough.
**Where:**
- `docs/worlds/astroprisma/banner.js` (`crewFavor`, `allyOf`, `allies`, `enemies`, `attackers`, `foundF`, `gone`, `questOf`, `questWhy`, `questChoices`, `outWhy`, `pleasOf`, `lastPactCall`)

**How it works:**
- Two steps, saved as `allies: { harbour: { kind: 'treaty', c: 9 } }`. A treaty needs a fair standing and ends by itself when the standing drops below zero. A pact needs
  the top, and holds the standing up for good. The standing that counts is the lowest one aboard (`crewFavor`).
- A betrayed group goes in `betrayed`. Its standing can never rise above a low cap again, and `questWhy` refuses every new alliance.
- `allyOf` works out each time whether an alliance still holds. The record alone isn't trusted.
- **Enemies and attackers are two lists.** Enemies are the groups below zero. Attackers can be anybody without an alliance. A group that is gone is in neither (`gone`).
- **The quest is data:** rolls, fights in waves, things to bring each turn, places to visit, and a list of endings. `outWhy` says why an ending can't be pressed yet. Giving up is always open.
- A quest can be put aside and picked up later with its progress. A failed pact quest waits, and another one opens after some turns.
- A pact ally can be called for help, once in a while over all of them together (`lastPactCall`). Allies ask for help too: each plea has its own deadline.

**To copy it:** `allyOf`, `questWhy` and `outWhy` as patterns. The groups, the numbers and the quests are that game's.
**Watch out:**
- Give every ending a field that says which rolls it needs. Here that is guessed from the words on its button, so renaming a button changes the rule.
- A second plea must not replace the first. It once was a single field; `pleasOf` still reads old saves.
- Key a quest's fights to the turn it was first started, so that won fights are kept when it is put aside.

**Example tutorial:** (1) Look at the list of groups. The "Harbour Folk" like you well enough, so their row has a button for a treaty quest; a group
that doesn't has none. (2) Press it. The quest shows its rolls and, below them, how it can end. (3) Point at an ending you can't take yet: it says
what is missing. (4) Make the roll, then press the good ending. The Harbour Folk are now marked as allies and won't attack you. (5) Read their
promise. Breaking it costs standing, and doing it again ends the alliance for good.

**Tests:** `tests/test_ap_banner.mjs` plays treaties, pacts and betrayal. It doesn't name `questWhy` or `outWhy`.

## Theming a whole book

**What it does:** The entire site changes when a book is opened: colours, letters, header, buttons, background. It changes back on the shelf.
**Take it when:** always. Every world has its own look.
**Where:**
- `docs/js/app.js` puts the book's id on the page body; `docs/css/app.css` has the base look
- `docs/worlds/cthulhu/coc.css`: two looks in one file, switched by the page's own class: `body[data-book="cthulhu"]:has(.coc-file, .coc-wall)` changes the variables, so no code has to say which look is on. `painting` in `docs/worlds/cthulhu/data.js` puts a private painting behind a page
- `docs/worlds/teensinspace/ts.css`: one book with two looks. `pages.js` sets `body[data-place]` to `ship` (pale hull, cut corners, dark screens) or `space` (campaigns); the rest of the file only uses the variables. Paintings come from a private pack through `windowPic` and `sky` in `docs/worlds/teensinspace/data.js`, and every page works without them
- `docs/worlds/astroprisma/ap.css`: the full one, a starry sky with neon and shops that each look different
- `docs/worlds/cyberpunkred/look.js` (`page`, `skyline`, `neon`, `box`) with `docs/worlds/cyberpunkred/cpr.css`: `body[data-place]` is `street`, `city` or `net`,
  and each place has a style file of its own. Small functions make the headings, boxes and bars, so all pages match

**How it works:**
- Opening a book sets `data-book` on the body. Page-wide rules must start with `body[data-book="mygame"]`. Every other name starts with the game's short prefix, such as `mg-`.
- Set the colour variables first. That recolours most shared parts for free:
  `body[data-book="mygame"] { --paper: #101820; --card: #182430; --ink: #e8eef2; --accent: #7fd0c0; --line: #2c3c48; }`
- The names are `--paper`, `--paper-2`, `--card`, `--ink`, `--ink-2`, `--ink-3`, `--accent`, `--accent-2`, `--rule`, `--line`, `--focus`.
- Then restyle what is left: headings, links, fields, `.btn`, `.hint`, `.top`, `.nav`, `.foot`.
- The world's `pages.js` adds its style files once, when the book is first opened. Big worlds split them by system.
- Stars and glows are drawn with gradients. There are no picture files.
- A few seeded shapes can be a background without a picture: `skyline(seed)` draws rows of towers, the same city for the same seed.
  `page(site, { back: [ids] })` puts the first of those private pictures that exists behind the heading.
- **Fonts:** D&D and Call of Cthulhu use only fonts the device already has. Three games ship font files with an open licence (SIL OFL), each in a `fonts/`
  folder of its own with the licence text beside them, loaded with `@font-face` in the game's style file and named in small print on its front page:
  - Astroprisma: `docs/worlds/astroprisma/fonts/OFL.txt`, loaded in `docs/worlds/astroprisma/ap-os.css`
  - Teens in Space: `docs/worlds/teensinspace/fonts/OFL.txt`, loaded in `docs/worlds/teensinspace/ts.css`
  - Cyberpunk RED: `docs/worlds/cyberpunkred/fonts/OFL-Rajdhani.txt` and `docs/worlds/cyberpunkred/fonts/OFL-Saira.txt`, loaded in `docs/worlds/cyberpunkred/cpr.css`

  A new game may do the same without asking (`WORLD-BOOK-RULES.md`, Rule 1, step 3): take the font from its maker's own or a well-known page, check that the licence
  allows a public site, and keep the licence file beside it. Use `woff2` and `font-display: swap`. The books' own font files never go in `docs/`, which is
  public, only in the game's private packs, with an open or device font to fall back on.

**The look itself:** use the `book-style` skill (`.claude/skills/book-style/SKILL.md`) before choosing anything. It reads a book's letters, colours and art
(`.claude/skills/book-style/scripts/look.py`), says how to make a `STYLE.md` per game, and shows the owner mock-ups first. Recolouring another game's file is what it's there to prevent.

**To copy it:** Start with `coc.css`: change the variables, then the names, then the fixed colours. Its case file, wall and menu have many written out, and those
don't follow the variables. Look at `ap.css` only for single tricks.
**Watch out:**
- A style file stays loaded after you leave the book. A rule without your prefix or `data-book` leaks into all other games.
- In `ap.css` the later "space theme" part overrides earlier rules. The order matters.
- Check text on every background, and give every button and field a clear focus ring.

**Example tutorial:** none of its own: the look is there as soon as a book opens. Only a switch needs teaching, and [Dark mode for one
game](#dark-mode-for-one-game) shows how.

**Tests:** none for the look. `tests/test_layout.mjs` checks that every link between files leads somewhere.

## Pages that fray with your character

**What it does:** The worse off your character is, the more the headings lean, and small scribbles appear round the page.
**Take it when:** one number is the heart of the game's mood. **Skip it when:** the page is needed fast in play, or the number changes every minute.
**Where:** Call of Cthulhu:
- `docs/worlds/cthulhu/data.js` (`fray`, `scrawl`, `painting`), `docs/worlds/cthulhu/ref.js` (`shaken`)
- `docs/worlds/cthulhu/coc.css` (`--fray`, `.coc-night`, `.coc-mad`)

**How it works:**
- `fray(number)` gives 0 (fine) to 1 (as bad as it gets). It stays 0 until the number has dropped below a set point.
- `shaken` takes the worst off of your own living characters, sets one style variable, `--fray`, on the whole document, and returns it.
- The styles multiply small turns and slants by that variable: `rotate(calc(var(--fray, 0) * -1.3deg))`. So 0 is a normal page, and no code touches single headings.
- `scrawl` adds a few scribbles as it gets worse. They are `aria-hidden`.
- Only the front page and the reading pages use it. Sheets, campaigns and the wall stay straight.
- `painting` puts a private picture behind the same pages. Without packs it gives nothing and the page is plain.

**To copy it:** `fray`, `shaken` and the lines with `--fray`. Replace which number is read, where it starts to show, and what bends.
**Watch out:**
- It reads the copy of a character that is shared with a campaign. A character in no campaign changes nothing.
- The variable is on the document, not on the page. Keep every rule that uses it behind your game's prefix.
- Keep the text itself straight. Only headings lean.

**Example tutorial:** (1) Make a character, put it in a campaign, and open any page of the story. The headings are straight. (2) Go to the character's
sheet and set the number for their peace of mind very low. (3) Open the story page again. The headings lean, and scribbles have appeared beside the
text. (4) Open the sheet: it is still straight, because you need it in play. (5) Set the number back up, and the story page is calm again.

**Tests:** none

## Motion and music

**What it does:** Drifting stars, a flicker when a page opens, new log lines that type themselves, item cards with a hover preview. The shared music player plays a link for the table.
**Take it when:** the book's look calls for it and the pages already work without. **Skip it when:** the page is mostly for reading.
**Where:**
- `docs/worlds/astroprisma/vibe.js` (`installVibe`, `THEME`, `themeOf`, `picOf`) with `docs/worlds/astroprisma/ap-vibe.css`
- `docs/js/shared/music.js` (`player`, `play`): plays links from music sites or a sound file, with stop and shrink buttons

**How it works:**
- All motion sits in one style file and one script, so it can be left out as a whole.
- It runs only on wide screens with a mouse. A block for `prefers-reduced-motion: reduce` stops it all, and the script checks the same setting.
- `installVibe` runs once. It watches the page for changes and marks new parts, so a redraw needs no extra call. A few files help by marking what is new.
- Pages are redrawn often. A shared start time in a style variable makes the animations carry on instead of starting again.
- Only the newest few lines type themselves out, never a whole old log.

**To copy it:** Take the wrapper: one media query, one reduced-motion block, one install guard. Fill in your own effects.
**Watch out:**
- There is no "motion off" switch for the whole site, only the device's own setting. The turning orbits in `docs/worlds/teensinspace/map.js` do have a button,
  "Stop the orbits", which that device remembers. A new game with much motion should add one like it.
- Sound effects exist only on the live table (the sound board, `docs/maps/table/sounds.js`), with everybody's own volume and switch.
- Never start music by itself.

**Example tutorial:** (1) Open a board of your story, pin "Music" to it and paste a link to a song. (2) Press it. A small box appears in the corner
and plays. (3) Turn to another page of the book: the music goes on. (4) Press the minus to make the box smaller, and the cross to stop. (5) Does the
moving background bother you? Turn on "reduce motion" in your device's settings and load the page again: it stands still.

**Tests:** none for motion

## Covers and private art

**What it does:** Every book on the shelf has a cover drawn in code. Everybody who is signed in sees the real cover and the bought art instead.
**Take it when:** always for the drawn cover; private art only when the owner has bought some.
**Where:**
- `docs/js/shelf/books.js` (`BOOKS`, `bookOf`, `mayOpen`): the drawn covers
- `docs/js/shelf/shelf.js` and `docs/css/shelf.css`: the shelf
- `docs/worlds/astroprisma/art.js` (`coverPic`, `art`, `img`, `cardFor`, `cardHtml`): art out of packs

**How it works:**
- A book is one entry: `{ id, name, genre, sheets, says, cover, trim, back, about, at, enter, art, world }`. `sheets` is the address of its
  characters, `says` gives the words under a character's name, `world` loads its pages. `art` is a small inline SVG, 200 by 280.
- `coverPic` is optional. It fetches the real cover from the private pack; if that fails or is not allowed, the drawn one stays.
- Bought pictures are packed into private packs as small WebP images. They are never in this repo, which is public.
- A pack may be up to 2,000,000 bytes. Split bigger sets with `part`.
- Fan-made art goes in its own pack, with the maker's name shown, and only if its licence allows it.

**To copy it:** Copy a `BOOKS` entry and draw a simple cover of your own. Copy `img` and the art shape if you have a pack.
**Watch out:**
- Draw something original. Do not trace the book's cover or logo.
- Any page must look right with no pack at all: that is what visitors see.

**Example tutorial:** (1) Look at the shelf without signing in. Every book has a simple drawn cover. (2) Press "Sign in" and use your code. (3) Look
at the shelf again: some covers have changed into the real picture. (4) Open a book and go to an entry with art: you see it because you are signed in.
(5) Sign out, and the drawn covers are back. Nothing is broken when a picture is missing.

**Tests:** `tests/test_shelf.mjs`, `tests/test_astroprisma.mjs`

## Paper tokens and cards

**What it does:** A page where you choose how many of each token, card or sheet you want, set the size, and print them.
**Take it when:** people play at a real table. **Skip it when:** all play is on screens.
**Where:**
- `docs/worlds/astroprisma/art.js` (`tokensView`, `cardPages`, `backOf`, `shipToken`, `tileCaption`)
- `docs/worlds/astroprisma/ap.css` (print rules, with a named `@page`)

**How it works:**
- Counts, token width and captions are kept on the device (`localStorage`).
- Cards are 63 by 88 mm, nine to an A4 page. `cardPages` gives fronts and then backs, with each row of backs mirrored so they line up when the sheet is turned on its long edge.
- `shipToken` draws a marker with the crew's own ship name, with no art needed.
- Filled-in sheets for characters and the journey print from the same page.
- Print styles hide everything but the pages.

**To copy it:** Take `cardPages` and the print rules; they fit any deck. The list of what can be printed is this game's.
**Watch out:** Sizes are only right when printed at 100%. Say so on the page. The page has to go back to normal after printing or cancelling.
**Example tutorial:** (1) Open the page for tokens and choose a set. (2) Press + under the ones you need, or "One of each in this set". (3) Set the
width in millimetres, for example 25. (4) Press the print button: it says how many tokens there are. In your printer's window, choose 100% and not
"fit to page". (5) Measure one on paper before you cut. For cards with backs, print on both sides and turn on the long edge.
**Tests:** `tests/test_astroprisma.mjs`

## 3D-print minis

**What it does:** Turns a small pixel picture into a flat two-sided standing figure in four filament colours, as a file for the printer. People pick or make colour themes.
**Take it when:** the owner wants printed figures for your game. **Skip it when:** paper tokens will do.
**Where:**
- `docs/js/minis/mini.js` (`LAYERS`, `POLE`, `BAR`, `frontGrid`, `backGrid`, `sizeMM`, `drawFlat`, `drawIso`, `gramsOf`)
- `docs/js/minis/threemf.js` (`halfParts`, `buildPlate`, `make3MF`, `makeSTLZip`)
- `docs/js/minis/themes.js` (`loadThemes`, `themes`, `findTheme`, `upsertTheme`, `setDefault`, `importThemes`, `downloadThemes`) and `docs/js/minis/draw.js` (`pal`, `flatScale`, `isoScale`)
- D&D's pages for it: `docs/worlds/dnd/monsters/print.js` (`printView`), `docs/worlds/dnd/monsters/thumb.js` (`thumb`), `docs/worlds/dnd/monsters/sizes.js` (`SIZES`, `BASE_IN`), `docs/worlds/dnd/monsters/bodies.js` (`lend`)

**How it works:**
- Art is rows of letters, no image: `{ w: 4, h: 3, front: [".OO.", "OMLO", ".OO."] }`. `O` is outline, `D` dark, `M` mid, `L` light, `.` empty. 32 pixels are one inch.
- With no back drawn, the back is the front mirrored.
- Colours are stacked in height, darkest lowest. The two halves print flat and are glued together. The bar and the pole that fits a base are added by code, never drawn.
- `make3MF` fills one plate with copies and gives the file. STL files in a zip are the fallback.
- A theme is a name and three colours. These are filament colours, not a colour theme for the site. They are kept on the device and can be saved to a file.
- `lend` lets a creature without its own art use the body of its kind.

**To copy it:** Import `docs/js/minis/` as it is; it knows nothing about D&D. Write your own print page, using `print.js` as the example.
**Watch out:**
- Layer heights, pole, outline and sizes are fixed. Change them only if the owner asks; the rules are in `.claude/skills/world-book/SKILL.md`.
- The art queue and its `wb.py` commands work for D&D creatures only.
- No part of the art may float: everything has to touch the body.
- Generated art always waits for the owner's approval.

**Example tutorial:** (1) Open a creature that has a mini and go to its print page. (2) Pick a theme: the figure on the screen changes to those
colours. (3) Say how many copies you want on one plate. (4) Press "Download 3MF" and open the file in your slicer. (5) Load the filaments into the
slots the page lists, then print. Glue the flat backs of the two halves together: your figure has a front and a back.

**Tests:** `tests/test_export.mjs`, `tests/test_bodies.mjs`, `tests/test_printlist.mjs`

## Phone and computer layouts

**What it does:** The same page works on a phone at the table and on a big screen, without a second version.
**Take it when:** always.
**Where:**
- `docs/css/app.css`: base sizes and breakpoints
- `docs/worlds/astroprisma/ap.css`: the most tested one, with a sticky status bar and folding panels
- `docs/worlds/teensinspace/ts.css`, `docs/worlds/cthulhu/coc.css`: simpler

**How it works:**
- Two columns become one on a narrow screen. The map comes first, then what was found.
- Long panels are `<details>`: open on a computer, shut on a phone. The panel's own heading becomes the `<summary>`, so nothing is written twice.
- Lines that stick below the menu need its height, which changes when the menu wraps to two or three lines. Cthulhu measures it with a `ResizeObserver` in
  `docs/worlds/cthulhu/pages.js` (`lid`) and keeps it in a style variable, `--coc-lid`.
- On touch screens (`pointer: coarse`) buttons are at least 40 px high.
- The menu becomes one line that scrolls sideways, and the page brings the current tab into view.
- Extras that need hovering check for a mouse, not only for width: `(min-width: 900px) and (hover: hover) and (pointer: fine)`.
- A panel that can be narrow on a wide screen uses a container query, as the ship drawing in `docs/worlds/astroprisma/ap-vibe.css` does.

**To copy it:** Take the media queries and the fold pattern. Set your own breakpoints where your page gets tight.
**Watch out:**
- Sideways scrolling mostly comes from `fieldset` and grid children. Give them `min-width: 0`.
- A sticky bar and a dock together can eat half a phone screen. Look at both at once.
- Nothing may be reachable by hovering only.

**Example tutorial:** none of its own: nothing here is pressed on purpose, pages change with the screen. A book's own
[tutorial](story.md#tutorials-one-of-its-own-for-every-book) has to work on a phone as well.

**Tests:** none. Despite its name, `tests/test_layout.mjs` checks folders and links between files. Look at a narrow window yourself.

Ideas that aren't built yet: [ideas.md](ideas.md).

## A sky per menu, and backlit figures (Lancer)

**What it does:** Every menu has its own burning sky, and cut-out figures stand before it: at night dim and in their own colors with a rim of the sky's light, by day in full color. One page is a hologram and always dark.
**Take it when:** a book has many figures on white, and one strong mood. **Skip it when:** its pictures are paintings with a background.
**Where:** `docs/worlds/lancer/look.js` (`sky`, `fig`, `wear`, `setDay`), `docs/worlds/lancer/ln.css`, `docs/worlds/lancer/refpic.js` (`stand`)

**How it works:**
- Three colors per sky (`--h`, `--m`, `--d`) are registered with `@property`, so they fade from one menu to the next. Everything else is mixed from them.
- A figure is one picture and two masks: a thin rim and a soft wrap, both strongest near the light. The masks are filled with the sky's color and laid on with `screen`. So one figure fits every sky.
- The masks are made beforehand, privately, from the cut-out's edge.
- A page that's always dark says so with `data-holo`; the switch hides there and the reader's choice comes back on the next page.

**To copy it:** the `.ln-fig` rules and `fig`. Choose your own sky; a burning one is this book's.
**Watch out:** text in the sky's color needs a darker shade by day: keep one for words (`--t`) apart from those for light. Take out scraps of white paper between legs and hoses before you light them.

**Example tutorial:** None of its own: it's only a look. The switch for day and night is in the lesson about finding your way.

**Tests:** none; look at it at both widths, night and day.
