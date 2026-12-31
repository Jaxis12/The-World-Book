# The World Book: project notes

Everything decided so far, with the reasons and the history, for any Claude session picking this
project up (cloud or on the owner's PC). Read this once at the start; `GAME-PLAN.md` has the current
to-do list and `.claude/skills/world-book/SKILL.md` has the exact rules and commands.

Last updated: 2026-12-14.

## 1. What this is

A personal, non-commercial project by the repo owner (GitHub `Jaxis12`):

- **The World Book**, a website (GitHub Pages, <https://jaxis12.github.io/The-World-Book/>) of D&D
  creature stat blocks, like a monster manual, used at the table.
- Every creature can have a **printable pixel-art standee mini**: two flat halves printed face up and
  glued back to back, standing in a base the owner designs.
- A Claude skill (`world-book`) and scripts that turn pixel art into those minis.

Printer: **Bambu Lab P1S with a 0.2 mm nozzle and one AMS (4 filament slots).**
Owner's PC: **RTX 5070 Ti (16 GB), 32 GB RAM, Windows.** The card currently reads PCIe x4 instead of
x16 (a seating or slot issue); it's on the owner's list and only slows model loading slightly.

The idea started from looking at an existing commercial shop that sells pixel-art minis. Nothing of
theirs was copied or extracted (their models are a paid product), and this project must stay its own
art, name and look.

## 2. How the owner likes to work

- **Discuss before building.** For anything new, talk it through, ask questions, play back your
  understanding, and wait for "send it" before implementing. Don't make a pile of things up front.
- When the owner says "send it" or "go", they may be away: ask for anything you'll need at the start,
  then run.
- Show test batches (contact sheets, before/after, side-by-side options) and let the owner choose
  rather than deciding visual questions alone.
- Plain language; explain trade-offs briefly; give a recommendation.
- Personal GitHub account only (`Jaxis12`). Nothing to do with the owner's work organisations.
- Don't build parked items (section 10) until asked.

## 3. The physical spec (locked)

| Thing | Rule |
|---|---|
| Pixel size | 32 px = 1 inch = 0.79375 mm per pixel, the same on every mini |
| Max width | Medium 32 px (1"), Large 64 (2"), Huge 96 (3"), Gargantuan 128 (4") |
| Tiny and Small | Same 32 px box as Medium and 1" bases, but new art aims shorter: about 20 px tall for Tiny, 26 for Small, ~31 for Medium (a cat or goblin shouldn't stand as tall as a PC) |
| Colours | An outline colour plus 3 tones (dark, mid, light). Every near-black pixel anywhere in the art prints in the outline colour, so black works as a 4th colour |
| Layers per half | Outline 0–2 mm (the whole silhouette), dark 2–3, mid 3–4, light 4–5 |
| Layer order | **Darkest lowest**, by lightness. Each layer covers every pixel of its tone and every lighter tone, so the half is a stepped pyramid: no overhangs, 3 filament swaps per plate, and any creatures sharing a theme can share a plate |
| Assembly | Two halves (front, and back = mirrored front by default), glued flat side to flat side: 10 mm thick |
| Theme mapping | A theme gives light, mid and dark colours; they map onto the art's tones by lightness. The outline colour is a separate setting, the same for every mini |
| Pole | 6 mm wide x 8 mm tall x 4 mm deep (2 mm in each half), outline colour, always at the model's dead centre so every pole lines up for storage |
| Bases | **The owner designs them; never generate bases.** 8 mm tall with a hole for the pole; start the hole around 6.2 x 4.2 mm and tune after a test print. A pinch-to-release mechanism is a future idea to design together |

### The stand (post-processing only)

The stand is **never stored in the art**. `template.with_stand` (Python, at build time) and
`docs/js/minis/mini.js` / `docs/js/minis/threemf.js` (in the browser) add it, so changing it later is one place in
code and every mini follows.

- A **2 mm tall outline-colour bar**, as wide as the model, directly under its lowest pixels.
- The pole hangs from the bar's dead centre.
- **Floating art** (a bat above its shadow) gets a 4 px stem down to the bar.
- **Strengthening** for minis that barely touch the bar: at least 6 px of contact (or one-eighth of the
  width on wide minis). Steps in order: plant legs or tails that end within 2 px of the bar; grow small
  wedge feet; and if the art gets thinner than 4 px within 12 mm of the bar, a support column.
- **Large and bigger minis made from enlarged Dungeon Crawl tiles are not strengthened** (only the bar,
  centred pole and stems) until they're redrawn at full detail, because their pixels will move.
- Generated art is stored with no ground line, bar, base or platform; the prompts say so.

### History (so nobody reverts to an old idea)

1. Colour by height was the owner's own idea from the start (one colour per layer band, not many colour
   changes per layer), which is why minis print lying flat.
2. First draft: a 1-pixel outline plus exactly 3 tones, ordered by how common each tone was, with Dungeon
   Crawl drop shadows removed. **Replaced:** shadows are kept, and black can appear anywhere as a 4th colour
   (option "C" in the test batch: more detail, same filament and swaps).
3. Layer order by how common → **darkest lowest** (reads like sculpted relief, predictable AMS order).
4. Ground line: a 1-px row under the whole art → only under the feet → a 10 mm minimum under the centre
   with black fill between legs → per-size rules → **the current 2 mm full-width bar with a dead-centre
   pole and strengthening** (owner: "I'm wanting to guarantee the minis don't break off the bases").
5. Prompts asked for a black drop shadow under the feet → **removed** after the first local run (the bar
   replaces it, and the shadow turned into a ground slab).

## 4. The website (`docs/`)

- 377 creatures from the SRD 5.2 rules (CC-BY-4.0, credited on the Credits page): 351 monsters and 26
  NPCs, from the `5e-bits/5e-database` data. Full stat blocks: abilities, AC, HP, speed, senses,
  languages, traits, actions, reactions, legendary actions (use counts aren't in the free data).
- Search, filters (CR, size, type), sorting and an A–Z index; works on a phone at the table.
- **Every creature has a permanent link `#/m/<slug>` for NFC tags** built into the minis. Never rename a
  slug.
- Creature pages show the mini **head-on** (flat). The 3D view appears only on the print page.
- **Print page** (from the creature's Print button): pick a theme, live 3D preview, and download a Bambu
  3MF (or STL) generated in the browser. Several copies can go on one plate.
- **Themes page**: build named colour sets (light, mid, dark), save them to a themes file and load it
  later (`world-book-themes.json`); the outline colour setting is in the same file. It's for planning:
  colours can still be changed in Bambu Studio.
- **Players: a guided character builder, levels 1 to 20** (2024 rules), with a printable sheet, level-up and a
  mini page where the player describes how they look. Hints (good-start tags, tips) can be switched off. NPCs work like monsters.
  - The site is public, so it only holds openly licensed content: all of SRD 5.2, plus subclasses and
    backgrounds from Tome of Heroes, Tal'Dorei Campaign Setting, Open5e and Level Up. The Credits page carries
    their notices. Text from the official books, or wikis that repeat it, stays off the site.
  - Anything else goes in a **private content pack**: a file loaded on the Players > My content page and kept in
    that browser. The owner's starter pack is in `personal/`, which is never committed.
    The DM can share packs with their players: anyone signed in with a code gets them, and the public doesn't.
    Packs can add classes, subclasses, feats and spells that the sheet works out by itself. The owner decided these hold
    mechanics only (names, numbers, short notes in our own words), and players read the rest in the owner's books.
  - **Player codes**: the owner (the DM) gives each player a code. Typing it on the Players page shows that player's
    characters on any device, and everything they change saves online by itself. The DM's master code shows everyone's
    characters, to open, change or print, and is where players and their codes are managed and backups are saved.
    It runs on the owner's free Cloudflare account (`cloud/`). The master code is kept there and nowhere else.
  - **Character codes** still work without signing in: the bottom of each sheet has a long code that holds the whole
    character. Printed sheets have one fixed QR code that opens the Players page.
- **What needs signing in** (the owner, 2026-12-15): the monsters, NPCs, minis, themes and settings are open to everyone. Players,
  Spells, the library and Story need a player code or the master code. The sign-in is a door on the pages: the open rules data behind
  them is freely licensed and can still be fetched, but the owner's book content only leaves the database for a valid code.
- **Feats and Items pages** (2026-12-20): the owner found one long list without sorting unusable. Every filter there comes from the text
  itself (`itemfacts.js`), so packs added later are filed by themselves. Picking a character shows what it can take now, what it can
  take at a later level, or everything with the reason it can't. The Players tile sits in the middle of the main menu on phone and desktop.
- **Look up** (`#/look`, 2026-12-20): the owner wants the book to be a compendium, a fast tool for making characters, for playing and
  for knowing what something is. One search finds creatures, conditions, rules, gear, poisons, magic items, classes, features and feats.
  Everyone finds the open rules (SRD 5.2). Spells and whatever the DM shares need a code. Condition names in other text link to what they do.
- **Several classes** (2026-12-20): a character can mix classes, with the 2024 rules for requirements, spell slots, hit dice and what a second class
  gives. The first class has the levels the others leave over, so old characters and codes stay the same.
- **Feats with limits, levels and trees** (2026-12-20): packs can add feats that need a class, a level or another feat, feats that grow each
  time, and skill trees, which are drawn as a chart. Every later feat is then the next step in the tree. The feat list has a search and shows
  what the character can take. A pack can name a PDF: people with their own copy choose it once, it stays on their device, and each feat opens its page.
- **Added classes and a fan-made feat book** are private packs: own words, signed-in people only. Where the public sources didn't settle
  a number, the pack says so in a look-up entry called "what we couldn't confirm".
- **Spells**: every spell with its full text, searched and filtered by level, class, school, casting time, Concentration
  and Ritual, and a page for each (`#/spells/<name>`), including the spells the DM shares.
- **The Grand Library** (`#/library`, its own tab, only for people who are signed in): a stylised place to explore what players may one day
  learn or find. The Spells, Feats and Items tabs stay as they were; the owner wanted this beside them, not instead of them. Upstairs the
  spell books (below), then the feats as books: a shelf per kind, a book per subject (origin feats: one per class), rarer feats in
  finer books, and each skill or talent tree as a scroll. Scroll on and a trapdoor opens and you sink through the floor into the cellar,
  where the furniture says what's on it (an armour stand for armour, a wardrobe for cloaks), in six rooms. Every item has one place, by what
  it is, not by what its magic does. The vault shows all legendary items and artifacts together. What only the campaigns hide is behind
  a door only the DM
  gets through: players see it too, but a grumpy guard shouts at them when they knock (`guard.js` has the lines).
  Nothing in it is a list of its own: it sorts what the Spells, Feats and Items tabs have, so a new book's content is on the shelves by itself. One search ("Ask the librarian") finds spells, feats and items and says where each is.
- **Player view** (Settings, or "See what they see" by a player's name): the DM sees the site as one of their players, or as a new one. The server
  answers as it would answer that player, so it's what they really get, and refuses to save anything. Only for that browser tab.
- **The spell books** (the owner loved the first book and asked for more decoration on higher levels and a symbol per shelf):
  a shelf for each of the eight schools, and a second bookcase for magic that isn't the wizards' (Divine, Primal, Pact, Bardic,
  Dunamancy), because the owner wanted every kind of magic, not only the classic schools. Those are extra copies, picked by class
  list, so every spell is still on its school's shelf. Symbols are drawn for this site. Each level's cover, spine and page edges
  keep the last level's decoration and add to it (level 9 glows).
- **Spell search**: one search with many filters, because the owner wanted to search "by stuff like normal".
  Typing works on names and on what a spell is ("holy fire", "level 3 wizard"), and there are filters for range, who it hits (one,
  several, an area and its shape), attack or save, condition, effect, casting time, length, Concentration and components.
  It's worked out from each spell's text in `docs/worlds/dnd/spells/spellfacts.js`; who a spell hits was read through by hand for all of them.
- **Old Arcana**: the owner wanted a book of spells as they were before their rules were changed, so both versions are available.
  The left page is the older version, the right page says what's different and shows today's. The newest official version is always the
  one in the other books, the search and the character builder; older versions can only be read (a search box, "Older versions too",
  brings them in). Spells that only had their wording tidied aren't in it.
- **Readable spells**: the owner asked for every spell to be easy to read. All public spell text now comes from one clean copy of the rules; the four spells that make a creature show a real stat block; casting time, range, duration and components sit in a small panel; long spells break into paragraphs and bullets.
- **Story** (the owner asked for it finished, 2026-12-15): a campaign scrapbook, `#/story`, saved online under each person's code.
  - **Map**: bubbles inside bubbles with no limit, tied together with strings. Zooming in shows the smaller ones.
  - **Boards**: clicking a bubble opens its cork board, for sticky notes, checklists, pictures and maps with marked places, live
    character sheets, stat blocks, spells, music that plays in place, web links and cards for other bubbles, also tied with strings.
  - **Links like Wikipedia**: writing a bubble's name (or one of its other names) anywhere links to it, and each bubble lists where it's
    mentioned. `[[A new name]]` offers to make that bubble.
  - **Journal**: everything as one list, searched and grouped by place, connection, kind, tag, date, colour or who can see it.
  - **Who sees what**: everything of the DM's starts hidden, and is then shown to everyone or to chosen players. Players can add their own
    notes and bubbles, private unless they share them with the DM or the table. A shared bubble inside a hidden one shows further out, and
    nothing gives the hidden one away. The server does the filtering, so a player's browser never receives what's hidden. "See it as"
    shows the DM a player's view.
  - Pictures are shrunk in the browser and kept in the same free database.
  - **Fights** (the owner, 2026-12-20): a bubble can hold fights. The DM searches the monsters and says how many; the page adds up Hit Points,
    XP and the time a round takes (2 minutes a monster, 4 a player). Read-aloud words and items sit next to them. Players never receive any of it.
  - **Campaigns**: each has its own bubble map, boards, journal and players (only people with a code). Only players in more than one get to
    choose. A character plays in one campaign, and notes can be listed by campaign. What was there before is the first campaign.
  - **Shops**: a bubble can hold one, filled from the item library (search, kind, rarity, what it does, price) or with "Fill it for me". Prices are the
    item's own, or what the rules say its rarity is worth. Players see what's for sale only if the DM opens the shop, never notes or hidden things.
  - **Sending**: a button on everything for sale or to be found sends it to one or more characters, with a price if there is one. What's sent
    waits as a parcel until that player's browser puts it in the character, so the DM and a player never change a character at the same moment.
  - **Inventories** (`#/players/c/<id>/bag`): search, kinds, sorting, gold, notes, how many, attuned (of 3), and wearing or holding. Weapons in hand and
    armour being worn count on the sheet, with a +1 to +3 bonus. Other magic bonuses aren't added by themselves: use the sheet's own changes.
  - **The item library** (the Items page) has the rules' items for everyone. Signed in, it adds items from the owner's books and well-liked fan-made
    ones from D&D Beyond, in our own words, each marked with where it's from and whether anything isn't confirmed. Fan-made ones say so, link to their page and
    never go into a shop by themselves. No art, as the owner asked.
  - Items that only a ready-made campaign has, and where any item is hidden, are for the DM alone.
  - **Ready-made campaigns** are for the DM alone. The server gives them to nobody else and players don't hear about them. They're in our own
    words, with our own maps and read-aloud text, because the books' can't be copied; each lists what to check in the DM's own copy.
    None of it is in this repo.
- **My book** (`#/mine`): each person's bookmarks (spells, creatures, NPCs and story bubbles, with folders and notes) and private notes.
- **Settings follow the code**: character builder hints, themes and the other settings are saved under the person's code. Signing out clears
  that person's things from the browser. Someone else's settings on a shared computer are never carried over.
- **No doubles** (the owner, 2026-12-16): 26 creatures were in the book twice, from the 2014 rules and the newer ones under another name
  (Quipper and Piranha, Goblin and Goblin Warrior). Only the newer one is listed and drawn. Searching the old name finds it, and the old
  page still opens for printed tags and links. The list is `docs/worlds/dnd/monsters/doubles.json`.
- Identical minis: 74 creatures share a mini with others in 31 groups (the goblins, for example); their
  pages say so.
- **Live character sheets** (2026-12-20): Hit Points, slots, uses, charges, conditions, death saves and rests are kept on the sheet, apart from the
  character, so the DM and the player can both change them at the same time. The DM's **Party** page shows everyone at once.
- **Magic items work by themselves:** worn or attuned, they count on the sheet. Wands and staffs count charges. The DM can send something
  unidentified: the player's copy doesn't hold the real name until the DM tells them.
- **The combat tracker** (2026-12-20): Start on a fight in a bubble. Every character is ticked, and monsters' initiative is rolled or typed. For the DM it
  runs **inside the bubble's board**, on a desktop, not on a page of its own (the owner's choice). Players get a tracker of their Hit Points,
  spells, items and abilities, and see monsters as fine, hurt or badly hurt, never numbers. **The DM has the final say:** what a player
  wants to do (cast, use something, end their turn, or anything they type) waits until the DM says yes. Round times are kept to compare with
  the reckoning of 2 minutes a monster and 4 a player.
- **Building blocks** (2026-12-20): the owner wanted one standard for turning ideas from well-loved adventures, places and characters into bubbles that
  can be pasted. `docs/worlds/dnd/blocks/format.txt` is that standard: plain text, `#` for a bubble, `##` for one inside, and labels such as Players, Read aloud, DM,
  Fight, Items, Shop, Ties and Map. "Add a template" shows what it becomes and what players could read before anything is added, and one Undo takes it
  back. "Copy as a block" does the reverse. Whatever isn't marked for players goes to the DM. Four original samples come with it: a location, a quest, a
  town and an NPC list. `BUILDING-BLOCKS.md` is the reference: how to get from a source to a block, and why the good ones work.
- **The Templates box** (2026-12-20): the owner wanted a favourite NPC's building or a recurring dungeon to move between campaigns easily. "Make it a template"
  on a bubble's board puts it and everything inside in the box (Story, Templates), without its strings to things outside it. The box sorts by date made,
  complexity, size, level and name, and filters by kind, size, level, what's in it and whose it is. The DM's own templates are kept online in a DM-only pack
  (`dm-my-templates`); the ready-made ones are in `docs/worlds/dnd/blocks/`. Every template is one bubble that needs nothing from a certain campaign.
  A template can be read in full in the box before it's added, and the search also looks at what's inside (names, tags, monsters, goods, items).
  New ones carry "To review"; the owner presses "Looks good" or "Needs work" (with a note), and can filter by either. The verdicts are kept in `dm-my-templates`.
  Pieces from published adventures are DM-only (pack `dm-templates`, made from the git-ignored `personal/books/dnd/templates/`), in our own words, and say what's from the book.
  Owner's rules: leave the maps as they are, and shops sell only things from the item library that make sense there.
- **Two lanes for content** (2026-12-20): what's on the public site is original, with its own names, plot, map and words. Notes for running a published book
  stay behind the DM's sign-in and are never committed, because rewording alone doesn't make somebody else's story ours.
- **Campaign tabs on the NPCs page** (2026-12-20): the DM sees a tab for each of their campaigns and each ready-made one, with every character, what they
  want, where they are, their stat block, and a link to their bubble. Players and visitors don't see the tabs or hear about them.
- **People on the board** (2026-12-20): the owner wanted a shop's keeper on the shop's own board. Each board shows who's there with AC, HP, CR and a
  stat block to open, and who else its notes name. Players only get the names of those they've been shown. Tags on the DM's things are for the DM
  only, because "villain" or "weretiger" would give it away. A copied block takes everything along: bubbles at every level and everything pinned.
- **Checked campaigns** (2026-12-20): every ready-made campaign was checked against several public sources, and its characters completed. A campaign that was
  set up earlier offers the corrections itself (Campaigns page, or its NPC tab). What the DM changed stays as it is.
- Not built, on the possible expansion list in `GAME-PLAN.md`: a session page, and tapping a mini's NFC tag in a fight. Links are stable, so
  that can be added without breaking tags.
- **More campaigns** (2026-12-21): Dragon of Icespire Peak, The Wild Beyond the Witchlight, Ghosts of Saltmarsh and Descent into Avernus joined the ready-made campaigns (14 now), and five published one-shots joined the DM-only
  templates. Each is written by one helper and checked by a second. `personal/books/dnd/build_dm.mjs` only takes a campaign that has a `checked.md`, so a half-finished one can't go online.
  New ones say "New, to review" in the picker. What isn't confirmed is on the pink note on each front board. A website that refuses automated reading is left alone:
  no API, mirror or cache round it.
- **By the book** (2026-12-21, owner's decision): the ready-made campaigns hold only what's in the published adventures. Nothing invented,
  fights and bosses as published even when they're hard, no easier/harder advice, special rules on the front board. What no public source
  settles says so and waits for the owner's own books. Campaigns set up in the account are test copies until the owner says a game has begun.
- **Books and their monsters** (2026-12-21): the monster list and the fight search can be filtered by the book a creature is from or a campaign that uses it.
  "Which books to show" on the Monsters page switches whole books off; the choice follows the DM's sign-in. Chosen by name, a book that's off still shows, and Look up finds everything.
  Owner's decisions for when their books arrive: everything in a campaign book goes in, for the DM only, in our own words; from other publishers' books only what a template or
  fight needs; the item library players share grows only when a shop or template needs something. No re-checking of campaigns before there are books to check against.
- **Spoilers** (2026-12-21, owner's wish): a switch on the DM's Monsters page, off unless the DM turns it on. On, players with a code can read the stat blocks of the
  campaign books' big villains; off, the server doesn't have them for players at all. Notes for the DM never go along, and a villain without a real stat block stays out.
  Who counts as one is set in the private build script. Visitors without a code never see them. If the DM's stat blocks are corrected, the players' copy follows.
- **One body for a whole kind** (2026-12-21, owner's rule): a special kind of a monster prints as the base monster, told apart by filament colours. `docs/worlds/dnd/monsters/bodies.js` lends the body;
  a creature's own approved mini always comes first. A body can be made 2, 3 or 4 times as big for a larger creature, never smaller. A body that's still waiting for review is lent as soon as it's approved.
  So new variants need no art of their own: only draw a creature when nothing of its kind exists.
  Exception (owner, 2026-12-21): giant and other larger versions get their own art, because their size allows far more detail. Until then an enlarged body stands in, and the page says so.
- **The party bubble** (2026-12-21, idea of the owner's fiancé(e)): an experienced player can help a new one without asking the DM. The DM's Party page has an "Add a party
  bubble" button. While players can see that bubble, they get a Party tab and can look up everyone in their campaign: attacks, spells and features sorted into action, bonus action
  and reaction, skills and gear. The server (`others()` in `cloud/worker.js`, rules in `docs/js/shared/savedrules.js`: `partiesOf`, `crewOf`, `openChar`) never sends Hit Points, gold,
  notes, backstory, unidentified truths or items marked "Secret from the party"; at most a word: looks hurt, looks badly hurt, is down. Hiding or deleting the bubble ends it. Pages: `docs/worlds/dnd/characters/fellow.js`.
- **The Hall of Legends** (2026-12-21, same source): `#/players/legends`, for characters who died or retired. A button on the sheet puts someone there with what killed them (linked
  if it's a creature in the book), how it ended, a eulogy and a picture; pressing them shows that, what they carried and their sheet. Everyone with a code can visit; only the
  player and the DM can change an entry or bring someone back. Heroes from before the World Book can be added without a sheet. It's a `legend` on the character, `docs/worlds/dnd/characters/hall.js`.
- **Campaign level and new players** (2026-12-21, owner's wish): a campaign can have a level (in New campaign and in Settings and players). A character in it is played at that
  level or lower: players may plan further ahead, and the sheet, party page, inventory and combat use the held-down version until the DM raises the level. New players and their
  codes can be made inside the campaign window, with an invitation to copy for each. `limitOf`, `playing` and `heldTo` in `docs/worlds/dnd/characters/players.js`; the server does the same for party members (`others()`).
- **Finding your way in the character creator** (2026-12-21, owner's decision after the owner's fiancé(e) found the lists daunting): nothing is taken away from players. Every list has search, filters,
  sorting and "only what I can take", like the Feats page (`docs/worlds/dnd/characters/choose.js`). Bookmarks work on classes, subclasses, species, backgrounds, feats, spells and items, and show first in the creator.
  Bookmarks belong to a player and a World Book: they carry over to every campaign and character in it, but not to another game's book.
- **Example heroes** (2026-12-21, owner's idea): one ready-made character per class, `#/players/heroes`, with a slider from level 1 to 20 that shows what's new at each level. Players can take one at any level
  and change it. `docs/worlds/dnd/characters/heroes.js`, `docs/worlds/dnd/characters/heroes.json`; heroes for classes from the owner's books are in the private pack. `tests/test_heroes.mjs` checks each at all 20 levels.
- **Class tables checked** (2026-12-21): all twelve were compared with the official SRD 5.2.1. The open data had the druid's cantrips wrong at levels 7 and 16 and the wizard's prepared spells at 14 to 20;
  corrected through `TABLE_FIX` in `build_players.py`.
- **Art waits for the books** (2026-12-21, owner's decision): no more minis are generated or reviewed until the owner's books are in and the list of creatures is complete.
## 5. Art

- **Dungeon Crawl Stone Soup tiles** (public domain, CC0, credited) give 201 of 377 creatures a mini,
  reduced to outline + 3 tones. Large and bigger ones are 32 px tiles enlarged 2–4x, so they're chunky
  and queued for a redraw at full detail ("extrapolate the original into the correct detail").
- Blink Dog and Horned Devil get new art rather than their poor tile matches. The Troll tile is noisy and
  a good candidate for new art.
- **New art is original**, in the Dungeon Crawl style (chunky pixels, bold black outline, top-left
  lighting), with bright, clearly lit colours, black only for outlines and small details, no drop shadow,
  on a flat magenta (#FF00FF) background, nothing floating. Never copy another game's sprites or a
  specific artwork, and never feed found images into the image generator (the only input images are the
  public-domain tiles in `docs/worlds/dnd/monsters/ref/`).
- **Research step**: before drawing, an agent reads the stat block and looks the creature up (folklore,
  wikis, a range of art) to learn which features people expect, then saves 1–3 sentences in its own
  words (`wb.py describe`), which go into the prompt.
- **Review is mandatory**: everything new waits in `art/pending/` and `art/review/PENDING.md` until the
  owner approves it. Agents never approve their own work.

### Where art comes from (decided 2026-12-14)

The owner decided **all new art is generated locally** on the PC with ComfyUI: FLUX.1-dev (fp8) with
the Modern Pixel art LoRA (trigger word `umempart`), or SDXL with Pixel Art XL as the faster option.
`wb.py generate` makes 4 tries per creature, picks the best, and puts it up for review;
`overnight.bat` runs the whole queue (about 8–9 hours). The first local run made the baboon, badger and
cat, which the owner approved.

Earlier routes, now secondary: pasting ChatGPT prompts by hand (prompts are still on every creature
page), and a Codex queue workflow (`AGENTS.md`). Paid tools (Retro Diffusion, PixelLab, OpenAI API) were
researched and not chosen. A sheet of 4 sprites per image was considered and parked.

### Player roles, places players know, and the story tutorial (decided 2026-12-22)

- **Full access** is a tick per player (Players page, and Players and access on the shelf): they get the
  books (races, classes, spells, feats, items, monster stat blocks), never what's only for the DM.
- **A player can run a campaign:** tick **DM** next to them in its Settings and players. They see and change
  all of that campaign, including a ready-made one's secrets, fights, roll tables and items, and nothing of
  other campaigns. The server enforces it.
- **The DM can play in it:** "I play in this one" hides that campaign's DM notes from the DM. Turning it off
  asks first, and the player running it is told.
- **Places players know:** a ready-made campaign starts with the places the characters would already know
  shown (the starting town, nearby towns, the big cities, the lands everyone has heard of). Name and About
  page only. Every bubble lists **Places this leads to**: the places it names, the place where someone it
  names is, and places tied to it by a string. A tick shows that one place on the players' map, never
  what's inside it. Older campaigns get a "Show the places everyone knows" button.
- **Printed minis:** the DM writes how many of each mini they have printed. Each campaign's list then shows
  what's still to print and the grams of filament, and the front board has the same count.
- **Story tutorial:** a Tutorial button on the Story page runs the simple tools in the example story, then
  asks whether to go on to the advanced ones. Everything in the story can be built by hand, without AI.
- **Character builder:** each people shows what they are and what they look like, in our own words.

### The table tools: page links, roll tables in bubbles, the party's treasure, session write-ups (decided 2026-12-22)

- **Your own PDF at the page:** stat blocks, roll tables, bubbles of ready-made campaigns and character
  options have a "📖 p. N" button. It opens the DM's own PDF (chosen once, kept in that browser only,
  never uploaded) at the printed page. The page list is a DM-only pack (`dm-pdfs`); players never see it.
- **Roll tables in a bubble:** a place bubble lists its book's roll tables for that place, and the DM can
  add any other. Roll marks the row. When the row calls up creatures ("2d4 reef sharks"), **Make it a
  fight** rolls how many and adds a hidden event bubble with that fight inside the place. Ships, vessels
  and boats are not read as their crew. Players never see the tables.
- **The party's treasure:** kept on the party bubble. The DM adds coins and things, splits the coins evenly
  onto everyone's sheet (an uneven split rounds each share up to the next copper), takes coins out, marks things sold, and gives
  things to a character. Every item sent to a character is logged, except secret ones; unidentified things
  are logged by what the players see. Players see the pot, the things and the log on the party bubble.
- **Session write-up** (Journal, DM): what changed since the last write-up, from what the DM did: places,
  people and other bubbles shown, fights finished, the treasure log, the party's level. The DM edits it and
  can show it to the players on the front board. Below it, only for the DM, what each player wrote since
  then (only notes they share with the DM), sorted by what it's about and by player. No AI, nothing guessed.
- **Not chosen:** working offline at the table, a print-night planner, tapping a mini at the table,
  fights sized to the table, "new since last time" for players (the table plays with everyone present).
- **Money is copper** (the owner, 2026-12-22): every sum, split and price is worked out in whole copper pieces and only turned
  into coins for showing ("71 GP, 3 SP, 5 CP"), never a fraction of a gold piece. An uneven split rounds up to the next copper for
  each share. Platinum and electrum typed in count at 1,000 and 50 copper.
- **Every item has a cost** (the owner, 2026-12-22): its own price; else a magic item by its rarity, from the rules (Common 100 GP,
  Uncommon 400, Rare 4,000, Very Rare 40,000, Legendary 200,000; half for one that's used up; plus the armour or weapon it's made
  from); a spell scroll at twice what scribing it costs (cantrip 30 GP up to level 9 100,000 GP); an artifact is "Priceless", a
  one-of-a-kind story thing "No market value"; plain campaign things by the rules' gear prices or what they're written on. Where
  nothing in the books or rules prices it, it says "No set price in the book: the DM decides" (31 campaign things). New books must
  keep this up (`node personal/books/dnd/test_item_prices.mjs`). The 2024 rules' Longbow 50 GP, Hand Crossbow 75 GP and Dart 5 CP are put
  right as the gear list loads (the downloaded data has them wrong).
- **Inventories:** sort by cost either way (remembered), "Set aside for sale" moves a thing into a For sale pile at the bottom with its
  worth and about half that as a merchant's offer, still carried; the weight carried is shown against 15 × Strength (more for big
  sizes), coins at 50 to the pound.
- **Fights and players:** when the DM starts a fight, players aren't moved: every page shows them a bar to
  open the fight (highlighted on their turn), and Story gets a Fight tab.

## 6. How the code fits together

```
image (PNG) → pixelate.py   find the pixel grid, remove the magenta background and painted shadow
            → template.py   detect the outline, cluster into 3 tones, black detail → art/templates/<slug>.json
            → wb.py build   add the stand (with_stand), write docs/worlds/dnd/monsters/art.json for the site
site        → mini.js       head-on and 3D drawing, sizes, the bar and pole
            → threemf.js    the Bambu 3MF: one object per half, parts per colour, extruders 1–4
```

- `art/queue.md` / `queue.json`: what still needs art (new creatures first, by CR; then redraws).
- `art/descriptions.json`: researched descriptions. `art/feedback.json`: notes from rejections.
- `art/generator.json` (not committed): this PC's generation settings, changed with `wb.py genconfig`.
- Commands: `wb.py status | prompt | ingest | queue | describe | inbox | approve | reject | pick |
  generate | genconfig | build`. On Windows use `python`, elsewhere `python3`.
- Tests: `node tests/run.mjs` runs them all at once
  (drawing art is tried with a fake ComfyUI). Run them after changing the pipeline.
- The numbers live in two places that must agree: `scripts/wb_common.py` and `docs/js/minis/mini.js`.

## 7. Verified and not verified

- Verified: every model part is watertight; layer volumes match pixel counts; the 3MF passes the
  official 3MF library's strict check; PrusaSlicer slices a half cleanly (about 30 min per Medium half);
  the site runs without errors on desktop and phone sizes; local generation works on the owner's PC.
- **Not yet verified: that Bambu Studio puts the 4 colours into AMS slots 1–4 on its own**, and a real
  test print and glue-up (colour changes at 2, 3, 4 mm; clean 0.8 mm pixels; halves lining up; bar and
  pole strength).

## 8. Rules for any agent working here

- Never rename creature slugs or hand-edit `docs/worlds/dnd/monsters/creatures.json` (NFC tags link to them).
- Don't change the print spec (section 3) unless the owner asks.
- No art from other games or artists; no found images as generator input.
- Never approve art on the owner's behalf.
- Never put API keys, tokens or passwords in the repo (a Hugging Face token, if needed, is set by the
  owner in their own terminal only).
- Keep the owner's personal details out of commits, pages and outside requests.
- Commit messages describe the change; push to `main`. The site updates a minute or two after a push.
- Keep `GAME-PLAN.md` current, and add new decisions to this file (then rebuild the web version, below).

### The owner's books: how they're used (2026-12-21)

- The first one, the Monster Manual (2014), is worked in from the owner's own scan. Nothing from it is in this repo: it's a private pack only the DM's sign-in loads.
- The book's word is law, plus the publisher's official corrections. What an adventure changes on purpose about a creature stays.
- 2014 versions stand next to the 2024 ones, marked "(2014)", and never replace them. The two link to each other.
- Every creature from the book shows its page number. Opening the PDF at that page is a later step (DM only, on a computer).
- Four slips in the open 5.1 data (three immunities, one average) are put right in `build_data.py`.
- Fights in the ready-made campaigns use the 2014 creatures, because the campaigns were written for them (the owner: "whatever the books ask for"). An adventure's own numbers stay. A creature without a 2014 match keeps its 2024 version.

### Finding creatures (the owner, 2026-12-21)

- Two different things: **versions** of one creature (2014 and 2024, or a werewolf's forms), and **categories**, which are several kinds of one thing (all black dragons by age, all goblins, all golems). `docs/worlds/dnd/monsters/kinds.js` decides both; the table of categories is at its top.
- The Monsters tab has one entry per creature or category. Clicking it opens a drop-down under it, in the list. In a category every kind has a button for each year; a creature on its own just offers its versions.
- Only categories are in the category filter. A creature that has two years but only one kind isn't a category. One that only borrows another's mini keeps its own entry.
- The search for monsters in a fight lists both years.
- Creatures from a campaign with a name of their own are on the NPCs tab, each as an entry of its own, so they don't get lost among the ordinary ones. They can still be put in a fight. The list of names is private.

### A home for everything (the owner, 2026-12-21)

- The owner wants it plain where each kind of thing goes, so a new game's World Book can be added without a tangle. Each game is a folder in `docs/worlds/`, with the same names inside (`characters`, `monsters`, `combat`, `spells`, `items`, `rules`, `pages`). Everything that isn't about one game is in `docs/js/`. The guide: `docs/worlds/README.md`; a start for a new game: `docs/worlds/_template/`.
- **Adding a game system** (the owner, 2026-12-24): the owner may add more games and wants any AI to see at once what belongs to which game and how to add one. The whole guide (which game is what, names, pack format, server, saving, checks) is in `docs/worlds/README.md`; the other instruction files only point there. Keep it true when that changes.
- **D&D has its own folder too** (the owner, 2026-12-25): its private files lay above every other game's, loose in `personal/`. They're in `personal/books/dnd/` now, like the other games'. On the site, D&D's templates, reference tiles and library styles moved into `docs/worlds/dnd/` as well. Addresses and packs online stayed the same.
- **The systems guide** (the owner, 2026-12-25): a reference of every system in every World Book, without the content, that agents copy from for a new game and update whenever a system or idea is added. It has all the character builders side by side. `systems/README.md`, with copyable starters in `systems/starters/`; `tests/test_systems.mjs` keeps it true.
- The site works exactly as before. `tests/test_layout.mjs` keeps it tidy, and `node tests/run.mjs` runs every test at once.

### Tools for the books (the owner, 2026-12-21)

- `tools/books/`: any PDF of the owner's becomes text per printed page, photos included. Then: a list per book of what it would settle, a comparison of a campaign with its book that shows only what differs, and a prepared start for a new campaign or template. No book content is in this repo.
- The owner expects updating, adding, campaigns and templates to take less effort and hold fewer mistakes from now on. So: scripts read, match and count; whoever writes reads one chapter at a time from a short brief; a second reading; and nothing goes online while a check fails. The order of work is in `tools/books/README.md`.

### The shelf (the owner, 2026-12-21)

- The site opens on the bookshelf. The D&D book turns slowly, shows the person's active campaigns when it's pressed, and closes when pressed again. Only the button "Go into the World Book" goes in (the owner's wish). The other books are black and say nothing, until the owner wants to make one. Pressed, they flash red and shake.
- People sign in on the shelf with their code. The DM's drop-down there has "Players and access": players, codes, an invitation to copy, and which campaigns each can play in. Which books somebody can open is added when there's a second book.
- `#/` is the shelf now, and `#/cover` the old front page. All other addresses are the same, so the tags on printed minis open their creature directly.

### Knowing what work takes (the owner, 2026-12-21)

- `tools/work/log.py` measures each job from Claude Code's own records (kept private), `tools/work/LESSONS.md` lists earlier mistakes with the check that catches each one now, and `tools/site/pages.mjs` opens every page of the site and reports what's wrong. The first 14 campaigns took about 370,000 tokens of writing each, a quarter of that to put fights back to the book. The next campaign is compared with that.

### Campaigns laid out by themselves (the owner, 2026-12-21)

- From a book that has been read, `book.py contents` lists every place, person, creature and item, and `book.py campaign` lays out the whole campaign in our format: rooms with their foes, checks and treasure, people where they're met, items, what leads where, and checklists. What stays for the writer: the words, what people want, maps, and whether a creature in a room is a foe at all. The skill `book-campaign` holds the steps from PDF to online.

### Creature and rule books by script (the owner, 2026-12-21)

- The owner asked what else could be set up to break books down faster. The Monster Manual was the example: all of its traits were worded by hand, with scripts made for that one book.
- Now `book.py new` reads every new PDF and says what each needs. `book.py draft` makes the creatures, items, spells and feats as far as that goes without judgement, checks the sums, and asks for each new wording once. The answers are checked for numbers and copying, and remembered for the next book.
- Measured on the Monster Manual with each creature's own wording hidden: 64% of the traits and attacks are written by themselves. It gets better with each book. The Monster Manual itself stays as it was made.
- New creatures of campaigns come from the same draft.
- **Versions and book slips** (the owner, 2026-12-21): one entry per thing; the newest (2024) is shown and older book versions (2014) are inside the same entry, as with the monsters. A book that contradicts itself: the stat block or roster wins, the other reading goes in the DM note. A clear misprint is fixed (errata, then the book's own math) and the print noted. Siege engines, ships and summoned creatures are DM creatures in groups of their own. Every campaign gets a Session 0 note of what it holds. The book is the law over the World Book's older records of that book's things.
- **All of a book, and tables for the DM** (the owner, 2026-12-21): every part of every book goes somewhere the owner can reach it: player options and rules into the private pack, roll and loot tables into the DM's own pack (Look up, "Roll tables", with a roll button; only the DM gets it). A campaign place links its tables with `[[Table name]]`, and everything a campaign names that the World Book has is linked. What a scan lost is looked up online (three sources that agree, own words, marked, and asked about in QUESTIONS.md), never from a site that puts up the books without leave.
- **SEND IT** (the owner, 2026-12-21): the owner fills `D:\World Book Books` on the Doomsday Drive with their own PDFs and double-clicks SEND IT there. Nothing starts before that. It copies, names, reads and drafts every book, has Claude finish one after the other, sends each one online when it's done, and waits out usage limits. Once beforehand: SET UP ONCE, to sign Claude Code in. What it couldn't decide is in `personal/books/dnd/books/pipeline/QUESTIONS.md`.
- **Astroprisma** (the owner, 2026-12-22): the second game on the shelf, from the owner's own PDFs (core book 2.0 and
  expansions; private, in personal/books/astroprisma/, with notes and PLAN.md). Decisions:
  - **Game modes:** two, chosen per voyage. One has a game master who sees results first; the other is solo or co-op,
    and everyone sees every roll.
  - **Star map:** an interactive 36-hex star map.
  - **Art:** the official tokens, signed in only.
  - **Book gaps:** a sensible default, marked as a house rule with the page, and listed for the owner.
  - **Built and online (2026-12-22):** `docs/worlds/astroprisma/` with addresses `#/ap/...`. Its shelf book is locked: the DM
    opens it per player on the Players page (World Books ticks; server table `game_access`). Content is private packs
    `game-astroprisma-<book>` (core plus each expansion), which only the DM and those players get; an entry with the same id
    replaces the core one, a table with `add: true` adds rows, so an expansion is only a new pack (personal/books/astroprisma/pack/:
    part files, `merge.py`, SCHEMA.md). Spacefarers are characters with `game: 'astroprisma'`; voyages, the GM's hidden rolls,
    crew copies and players' journal lines are saved things of kind `a`.
  - **All bought content is in (2026-12-22):** the core book, expansions 01 to 07, and the Spacefarer's Journal (its own
    enemies, ships and d100 tables as the `journal` pack). 165 house rules in all, under Rules → House rules.
  - **Starships:** `starship.js`. A new ship is three Tier 1 modules and one Tier 2 (with a Control and an Engines), or a
    ready-made design (`start: true` on a ship); the voyage's Hangar buys and sells modules and whole ships, paid from a
    Spacefarer's sheet. The Shipyard page (`#/ap/shipyard`) lists every module and ship and plans a ship.
  - **Tokens:** the official art is in private packs `game-astroprisma-tokens-1..3` (made by `pack/tokens.py`; pictures in a
    pack's `art` list use `pic`, never `src`, which build() uses for the book). Map hexes show a token picked from what was
    rolled, faction pages show badges and banners, module cards their pictures, and the Tokens page (`#/ap/tokens`) prints
    tokens and the Journal's blank sheets. 3D standees of the tokens wait for art to be off hold.
  - **Cover** (the owner): the core book's first page is the book's cover on the shelf (no name label over it, as the cover
    has the title) and on its front page. It is bought art, so it comes from the private art pack (`set: 'cover'`); people
    who may not open the book see the drawn cover. The look is a space theme (ap.css, "the space theme" section).
  - **Market** (the owner): a shop for each kind of gear (Weapons, Weapon Mods, Hacks and Drones, Cybertech, Equipment),
    each dressed in its book chapter's colours and title art; the Weapons shop is the book's weapon wall, where pointing at
    a weapon shows it. From a voyage at a Settlement ("Shop at this Settlement") a Spacefarer buys (Trading Hub), crafts
    or dismantles (Scrapyard), installs cybertech (Wiredoc) and sells at half price, and only what that Settlement's faction
    sells; each goes in the journal. The art and the weapons' places are the private pack tokens-4
    (personal/books/astroprisma/pack/walls.py). A new kind of gear is one more entry in SHOPS (market.js).
  - **Faction stories** (the owner): on a faction's page, each Spacefarer's Favor events are levels seen one at a time; the
    next appears only once the one before is done, the rest stay "???" behind a Reveal spoilers button; the endings show with
    the final level. Members roll faction missions there; finishing one pays +1 Favor and 3 EXP, and finishing a level or
    mission opens a celebration in the faction's colours that unveils what was unlocked (story.js; saved on the sheet as fstory).
  - **Fan content** (the owner): free fan-made material is welcome when its licence allows it (the ASTROPRISMA Third Party
    License does). It goes in its own packs, signed-in only, marked fan-made with its maker's name, never mixed into the
    bought books. First in: the six card sets by John Tan (fluctuating, itch.io): each card is tied to the gear or table row it
    shows and appears beside rolled results, on gear pages and in the shops, and prints from the Tokens page
    (personal/books/astroprisma/pack/cards.py → packs fancards-1…6). Downloads are checked before use; nothing in them is run.
  - **After the playtest** (the owner, 2026-12-23; findings in personal/books/astroprisma/PLAYTEST.md): the Oracle is a chat bar at
    the bottom of every Astroprisma page (oracle.js): each player picks a colour, asks in public (everyone on the voyage sees the
    question and the Oracle's answer) or in private, and has dice and a two-sided Challenge Roll. Voyages update live for the whole
    crew; crew press + and − on the ship, add quests, connections and notes pinned on hexes, and the captain keeps them (table.js
    "acts"). Anyone can mark a place they were told about, start a fight with any enemy, roll an NPC, take a row's reward, refuel,
    pay upkeep and roll an Abyssal Scar; a Settlement's Hangar repairs on arrival, +3 Energy at 20 Health is added each cycle, and
    modules are bought and fitted only at a Settlement. Fights, sheets and shops were reworked to the book's rules (fight.js,
    crew.js, market.js, starship.js).
  - **Hex tokens on the map** (the owner): explored hexes fill in by themselves with the book's tile for what was found (art.js
  - **Page 7 and the faction overlay** (the owner, 2026-12-23): page 7 of the hex sheet is the "Colour coded" style (hex7, an extra choice, not the default): planets in their ring's colour (my reading: inner red, middle purple, outer teal), the ring events coloured, pink encounter ships, and the six plain hexes, which the owner says are the factions; a faction's Settlement shows as its plain colour hex (FACTION_HEX in art.js, a house reading the owner can correct). The **Faction overlay** switch (each viewer's own, kept on the device) lays a see-through faction colour on held hexes: Settlements always; in Campaign Mode the Strength zones of book p.133, a hex claimed twice is neutral; whoever runs the voyage sets any hex by hand ("Faction space" on the hex panel, kept in the voyage's `claims`). The legend counts hexes per faction for the Turf War (zones.js, tests/test_ap_zones.mjs).
  - **Hologram** (the owner): on a computer, clicking an explored hex projects a hologram over the map with what was there (holo.js): the token, the rolled rows, faction, fight won, notes and journal lines, only what that viewer may see. It's in the player's Oracle chat colour (the dock sets `--ap-me`). Phones keep the side panel.
  - **Table kit and later ideas** (the owner, 2026-12-23): the Tokens page links free fan-made 3D-print tokens (Glychee's 19 mm tokens on MyMiniFactory; linked, not copied). A captured Settlement set by hand shows its new owner's colour. **On the back burner:** a players' own faction ("them vs the world", the sixth teal-green plain hex) waits for the owner's own custom expansion; first the current Astroprisma book must work well. Fonts: the core book is set in Feature Mono, but its licence is unclear (Behance lists a Standard Commercial License), so it isn't used; the OFL fonts from the owner's article (Inconsolata etc.) are the safe choice.
    hexArt: each ring's planet shape as the book describes it, ring events, Research Outpost = Research Station, the Sleeper Colony
    = Colony Ship, big ship = hostile, small ship = neutral or faction; a place marked by hand gets its kind's tile). The owner's
    Hex Tokens sheet gives six styles (packs hexlib-1/2, made by pack/hexlib.py, each tile named by matching it to the named
    Digital Tokens); the voyage's Map style buttons switch it for everyone. Page 7's colours are not named yet: the owner will say.
  - **To undo it:** the site before Astroprisma is the git tag `before-astroprisma`, and the database is
    `personal/backups/d1-20261222-before-astroprisma.sql` (and `...-before-astroprisma-deploy.sql`, just before the server update).
- **Teens in Space** (the owner, 2026-12-25): a world of its own, built like D&D's (someone runs the game, characters, campaigns, storyboard) with a space look. From the owner's core book (private, `personal/books/teensinspace/`; `pack/SCHEMA.md` says how the pack is made). Code `docs/worlds/teensinspace/`, addresses `#/ts/...`, pack online `game-teensinspace-core`.
  - Whoever the DM opens the book for reads all of it, the GM chapter too (the owner: they'd have access to the books anyway). Only a GM's own campaign secrets stay hidden. Signed out or not let in: nothing, not even the cover.
  - The book has no ready-made campaigns, so there are none here. Anyone with the book can start one and is its GM.
  - The storyboard (map, boards, journal) is this world's own copy of D&D's, without D&D rules. Where the book contradicts itself, the choice made is on the Rules page under house rulings.
- **Teens in Space's look** (the owner, 2026-12-25): fully futuristic, two places. The book's own pages are inside a pale ship with paintings in its windows; a campaign is out in space, where the story's bubbles are planets round a sun and a bubble's own bubbles are its moons. Astroprisma stays retrofuturistic; its refresh comes next (`personal/books/astroprisma/STYLE.md`).
- **Call of Cthulhu** (the owner, 2026-12-25): a world of its own from the owner's books: Keeper Rulebook 7e, Investigator Handbook, Malleus Monstrorum 1 and 2, Masks of Nyarlathotep, and the fan-made Androids (marked as fan-made). Code `docs/worlds/cthulhu/`, addresses `#/coc/...`, private `personal/books/cthulhu/` (`pack/SCHEMA.md`; `python pack/build.py` makes the packs). **The writing is kept at the book's length** (the owner: "a major part of call of cthulu is the writting"): never shorten a passage, reword it at about 90-110% with every detail. That text is in `pack/full/`, the rules for writing it in `pack/FULL.md`.
- **Call of Cthulhu, board and looks** (the owner, 2026-12-25): the campaign overview is a detective board ("instead of bubbles, make it the classic detective style connected pages look with the red string"), filled from the book: chapters, scenes, handouts and portraits, strings where clues lead. Players see only what's found and open leads. Looks picked from three mock-ups: "Unravelling" for the front page and scenes, "case file" for the board and the investigator, whose layout stays as it was.
  - Whoever the DM opens the book for reads all of it, the Keeper's side too (the owner: they'd have access to the books anyway). Signed out or not let in: nothing.
  - Anyone with the book can start a campaign and is its Keeper. Foes' hit points in a fight stay with the Keeper; players get a word for how hurt a foe looks.
  - Where two books have the same creature, the Malleus version is used. Masks' own versions keep "(Masks)" in their name. Where a book is unclear: Rules, "Unclear in the book".
- **Cyberpunk RED** (the owner, 2026-12-25, "the final world book for now"): a world of its own from the core rulebook (the PDF named "FICTION" is the core book), Black Chrome and the Jumpstart Kit. Code `docs/worlds/cyberpunkred/`, addresses `#/cpr/...`, private `personal/books/cyberpunkred/` (`PLAN.md`, `CODE-PLAN.md`, `STYLE.md`, `pack/SCHEMA.md`; `pack/build.py` and `pack/art.py` make the packs).
  - The campaign's main screen is the map of Night City, and what you zoom into has its own look: a fixer's profile is a job board with every job they list, a gang a painted wall, a netrun the inside of the NET.
  - The first look was rainy neon, with netrunning in first person inside falling code ("like in the matrix"). Only that last part is left.
  - Every tool the books allow: netrunning, Night Markets and shops, encounters and gigs, vehicles. The writing at the books' length, reworded; the netrunning, introduction and Jumpstart world chapters came out shorter.
  - The owner takes photo mode pictures in their own Cyberpunk 2077 game for backgrounds: `personal/books/cyberpunkred/photos/SHOT-LIST.md`. Private packs only.
  - Online since 2026-12-25 ("Push it!"). Undo: tag `before-cyberpunkred` and the database backup of that evening in `personal/backups/`.
  - Since 2026-12-29: ten more books, and a new look the owner chose in place of rainy neon, in the style of the video game Cyberpunk 2077's menus, by night and by day. The NET keeps its falling code and ASCII figures. Printed missions are only for the DM and whoever the DM ticks.
  - Like the other books: whoever the DM opens it for reads everything in it, anyone with the book can start a campaign and is its GM. Where the books contradict themselves, the choice made is under house rulings.
- **Lancer** (the owner, 2026-12-29): the sixth book, from nine PDFs: the core book, Battlegroup, The Long Rim, The Karrakin Trade Baronies, Dustgrave, Solstice Rain, Winter Scar, and two fan-made ones (Enhanced Combat, Mech Rider), each with a small tag that names its book and, if fan-made, its maker. Code `docs/worlds/lancer/`, addresses `#/ln/...`, private files `personal/books/lancer/` (decisions in its `PLAN.md`).
  - The look the owner chose: a burning sky with a color per menu, machines in their own colors, dimmed and backlit at night, full color by day. The galaxy page is a hologram, always dark, and where campaigns begin.
  - Both ways to play, with a game master first, then solo. Battlegroup's fleet battles are a switch per campaign, off at first. Plot starts are "Beginnings": templates for a map, or the start of a campaign. "Keep to the book's rules": printed numbers win.
  - Undo: tag `before-lancer` and the database backup of 2026-12-29 in `personal/backups/`.
- **Pacing** (the owner, 2026-12-22): book integration may use 87.5% of every 5-hour window; 12.5% stays free for the owner's
  other work. `tools/books/meter.py` counts every Claude Code session on this PC in the window; no new book session past 80%,
  running ones stop at 87.5% and go on after the reset. Its scale is learnt from every real limit hit and from the app's meter
  (`python tools/books/pipeline.py meter <percent> <resets at>`). Until 2027-01-03 usage is doubled: the owner wants every
  book they own in before then.

### Every book has its own tutorial (the owner, 2026-12-25)

Each World Book has a Tutorial with five ticks: make a character, build a story (basic and advanced tools), learn the whole game, handle combat, tour the book.
The owner asked for five made-up beginners per book as a check. What they taught us: every tick must stand on its own, and beginners must learn how the game master plays the enemies.
**Every book's tutorial is completely its own**: its own code, lessons, practice and look, in that game's folder. No shared engine. A new game gets one too, when its builder,
story and rules are in place. The lessons of bought games are private packs (`game-<id>-tutorial`). When a page's buttons change, walk that game's tutorial again: its steps point at real buttons.
How each one works: "Tutorials" in `systems/story.md`.

### The owner's rules for World Books (the owner, 2026-12-28)

A system's books go in two at a time, and on to the next two by itself, so it sets itself up in the background without using all the usage at once. "All at once" is
the override for a night with usage left. Every book of a system is taken in before the World Book is built. Books come only from `D:\World Book Books`.

Nothing in a book is left out: where books conflict, the older version goes under the newer one in the same entry. Every book has a Tutorial tab that lists all its
tutorials with check marks, to do several in one go. Every chat may add to the template guide beside its own book.

A player code opens every World Book, with nothing to tick per player, and any player can start and run campaigns of their own in every book. In D&D
such a campaign is saved as the DM's with its maker as the one who runs it, so the DM can see it too. Its maker sees what another player's character
has left only once that player puts the character in it. A published adventure's secrets never open that way: for those the DM still elects who runs it.

Every World Book has its own list of problems to correct, `personal/books/<id>/FIX-FIRST.md`, made together with its folder and never deleted (the owner, 2026-12-29).

Six rules for making a World Book and adding features, in `WORLD-BOOK-RULES.md`: the four steps (intake, itemize, 3 looks and a dark mode, a tutorial
for every tab), nothing beyond the goal unless ticked on a checklist, each book only affects itself, content only with a player code and then all of the
system's content (hidden campaign parts stay hidden until revealed), keep the systems organized, and suggest better rules. Later that day the owner added a coverage list,
page numbers, a beginner's try and an undo point, retired SEND IT, and chose the phrase "check the [name] folder and get started" (the `new-world-book` skill). They win over older notes here; what's still open is at the end of that file.

### The map builder and the live table (the owner, 2026-12-29 and 30)

Every book has a map builder in its menu, and maps are saved to a campaign (`docs/maps/`, copied from the owner's private folder, never changed by hand). On top of it is the **live table** (`docs/maps/table/`):
one shared battle map per campaign that everybody plays on at the same time, on computers. How it works and how a new game gets it: "The live table" in `systems/play.md`.

- **Who may do what:** whoever runs the campaign is the game master; players move their own mini. Legal actions resolve by themselves. The server (`cloud/table.js`) decides who somebody is.
- **What players see:** only what their party can see, by the game's own rules for sight and light. Never a monster's health, never hidden monsters. Monster rolls are only in the game master's log.
- **D&D and Lancer have their fight rules in it.** Cyberpunk RED, Call of Cthulhu and Teens in Space have the board, fog and minis. Astroprisma only has a map of the crew's ship.
- **Action cards are only for D&D**, and each player switches them on. Every other game gets a way of choosing actions in its own style later; the owner designs those.
- **Ready-made D&D campaigns:** every fight has a map with its monsters on it, except in one campaign the owner left out for now. The maps are private, in the database, only for whoever runs that campaign.
- **Don't publish while a group is playing:** it cuts the live connections for a moment.
- **God emperor mode** (the owner, 2026-12-30): a switch in the DM's menu on the shelf that lays out the live table, the storyboard and D&D's lists for the owner's very wide screen. It does nothing on a normal screen.
- **The table's own screen:** a few parts instead of one long bar, a short tour, and windows over the map: the World Book for the DM, the sheet and notes for players. A fight in the DM's notes there reveals its own monsters and rolls initiative.
- **Movement in a fight is a limit for the DM too**, shown in blue while dragging. Ctrl moves somebody anyway, for a shove or a teleport.
- Later: items on the table, cards when hovering over the log, fancier cards, spell effects, printing maps at real size.

## 9. Open decisions

- The final stand design, including pinch-to-release: settle once all the art is in.
- Strengthening thresholds (6 px contact, 4 px neck): tune after the test print.

## 10. Parked until the owner asks

Several sprites per image; drawn back views (backs are
mirrored); legendary action counts; different creatures on one plate.

---

The web version of this file is `docs/notes.html`
(<https://jaxis12.github.io/The-World-Book/notes.html>). After editing this file, rebuild it with
`python .claude/skills/world-book/scripts/notes_page.py` (needs `pip install markdown`).
