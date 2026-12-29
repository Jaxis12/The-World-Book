# The World Book: game plan

Where the project stands and what happens next. Personal, non-commercial use.

## Done

- **Website** (<https://jaxis12.github.io/The-World-Book/>): 377 creatures (351 monsters, 26 NPCs) with
  full stat blocks, search, filters and an A to Z index; a permanent link per creature for NFC tags
  (`#/m/<slug>`); a print page with themes, a 3D preview and 3MF/STL downloads; a themes editor that saves
  to a file; an outline colour setting; Players is a character builder for levels 1 to 20; Spells is a searchable spell list; Story is an online campaign
  scrapbook the DM shares with players; My book holds each person's bookmarks and notes.
- **A compendium** (2026-12-20): Look up searches everything in the book at once; characters can mix classes; feats can have limits,
  levels and trees; packs can add classes, gear, magic items, rules and companions.
- **Main menu, Feats and Items** (2026-12-20): a tile for every section with Players in the middle; Feats and Items have their own
  pages with filters, sorting and search like Spells, and can show only what one of your characters can take or use; themes sit in Settings.
- **Fights and campaigns** (2026-12-20): a story bubble can hold fights (monsters from the book, total Hit Points, 2 minutes a monster and
  4 a player for each round), words to read aloud and items. Each campaign has its own bubble map, boards, journal, players and characters.
  Ready-made campaigns, with drawn maps and their own monsters, are private to the DM.
- **Shops and inventories** (2026-12-20): a story bubble can hold a shop, filled from the item library by hand or with one press. The DM sends
  anything for sale, or found, to a player's character with a button. Every character has an inventory with gold, attuning, wearing and notes.
- **Print rules:** 32 px = 1 inch; layers black 0 to 2 mm, then dark, mid and light at 1 mm each (darkest
  lowest, 3 filament swaps, no overhangs); black can be a 4th colour inside the art; the two halves glue
  back to back, 10 mm thick.
- **Stand** (added by the site, never stored in the art): a 2 mm black bar as wide as the model, under
  its lowest pixels; the 6 x 4 x 8 mm pole from its dead centre, so every pole lines up; stems for
  floating parts. Medium and smaller minis that barely touch the bar get planted feet, wedges or a
  support column. Large and bigger tile minis skip that until they're redrawn.
- **Art:** 201 of 377 creatures have a mini from Dungeon Crawl Stone Soup tiles (public domain); 74 of
  them share a mini with others (listed on their pages).
- **Art pipeline:** turns AI images into clean outline + 3 tone pixel art; an art queue of about 270
  jobs (176 new creatures, 94 redraws of enlarged tiles); research descriptions; review, approve,
  reject and pick; nothing goes on the site until the owner approves it.
- **Art size and readability** (after the first local test run): Tiny and Small share Medium's 32 px box
  but aim shorter (about 20 and 26 px tall, against ~31 for a PC); prompts ask for bright, clearly lit
  colours with black only for outlines and small details, and no drop shadow; the converter removes the
  shadow Flux paints anyway; the generator's pick avoids mostly-black tries and the review flags them.
- **Local generation:** `wb.py generate` draws the queue with ComfyUI on the owner's RTX 5070 Ti
  (FLUX.1-dev + a pixel-art LoRA, or SDXL), 4 tries per creature, ready for review; `overnight.bat` runs
  it in one click.
- **PC set up and first minis** (2026-12-14): ComfyUI, Flux and SDXL on the PC; descriptions researched for
  the whole queue; 12 locally drawn minis on the site (baboon, badger, cat, crab, deer, eagle, goat, hawk,
  homunculus, lemure, octopus, owl).
- **Chunks and the review page:** the run draws 25 creatures at a time; each finished chunk opens on the
  review page (`review.bat`): 1 to 4 keeps a try, R asks for a redraw with a note, hover to compare with
  the original drawing; publishing a fully rated chunk pushes it to the site. Redraws join the end of the
  next chunk. Chunks still being drawn can't be opened.

## Next, in order

| # | What | Who | Notes |
|---|---|---|---|
| 1 | Open one 3MF in Bambu Studio | Owner | Goblin, Bone theme: front and back on the plate, colours in slots 1 to 4, changes at 2, 3 and 4 mm |
| 2 | Draw the queue | Owner | `overnight.bat`: chunks of 25, about 40 minutes each, ~7 hours in all; re-run to resume |
| 3 | Review chunk by chunk | Owner | `review.bat`; rate every creature in a chunk, then Publish; redraws come back in the next chunk |
| 4 | Test print and glue-up | Owner | Colour changes, 0.8 mm pixels, halves lining up, bar and pole strength |
| 5 | Design the bases | Owner | 8 mm tall; start the pole hole at about 6.2 x 4.2 mm and tune from the test print |
| 6 | Repeat 2 and 3 | Owner | Until the queue is empty |

The item library, shops and inventories the owner asked for on 2026-12-20 are done. So are the three that followed: live character sheets with a
party page, magic items that change the sheet by themselves, and the combat tracker in a bubble's board, where the DM says yes or no to what
players want to do. And the content work after that: a standard for pasteable building blocks with four samples, all ready-made campaigns checked and their
characters completed, and a tab for each campaign on the NPCs page. The Templates box has 100 new ready-made templates (2026-12-21: 84 on the site, 16 that only the DM gets), all marked for the owner to review, and four more ready-made campaigns and five published one-shots, for the DM only. The table screen is on hold until the owner asks for it.

## Possible expansion list (the owner's, 2026-12-20: not now, maybe later)

- **Session page:** plan a session beforehand, and afterwards a recap with loot and quests, filled from bubbles, notes, fights and sent items.
- **Table screen** (chosen on 2026-12-20, then put on hold: don't build it until the owner says so): a clean second window for a TV, with the overworld,
  towns and places, and combat with tokens on the map. Players only see what the DM has shown.
- **Tap a mini:** the NFC tag opens that monster in the running fight, or adds it (DM). Players see its art and only what the party has learned.
- **A bookshelf of World Books** (the shelf itself, signing in on it and the DM's players-and-access screen are **on the site since 2026-12-21**; the other games come after the D&D book is finished, and until then their books are black and say nothing, at the owner's wish): the site opens on a shelf with one book per game system. Each book has its own look, campaigns,
  characters, monsters and items, and all share the same bubbles, boards, maps, templates and shops. Each system is a "game pack": stats, dice, sheet, stat block, combat,
  item kinds and colours, with a guide and automatic checks so a later helper can add one. D&D becomes the first pack; Call of Cthulhu is a good second, because it's simple and very different.
  Then Cyberpunk and the owner's other games. Until then: keep new story tools free of D&D rules, and never break the `#/m/<slug>` links on printed minis. Rulebook content stays private, as for D&D.
  Owner's details (2026-12-21): **a blank starter book**, the D&D one stripped to its DM and player tools, is what every new system begins from (on the same shared code, so fixes reach every book).
  **Bookmarks are per book too**: they carry over between a book's campaigns, never to another game. **Sign-ins are per book**: each has its own players and codes, so a Cyberpunk player never shows up in the D&D book. **Solo play**: some systems need no DM (Astroprisma), so a book may give a player
  the story tools and roll tables. **The shelf**: each book is a small spinning 3D book with a front picture the owner picks and the rest coloured to match; it grows on hover, and the bottom of the page
  says what it's for. On touch screens a first tap does what hovering does, and it holds still for people who turn motion off.
  **Signing in and the DM's admin screen** (the owner, 2026-12-21; they liked the preview): people sign in on the shelf with their code. The DM opens the admin screen from a
  drop-down there: create players and their codes, tick which World Books each can open, and which campaigns they can make characters for. An open book shows that player's
  active campaigns. A book they can't open stays still and grey with a lock, and flashes red and shakes a little when pressed.

## When the owner's books arrive (agreed 2026-12-21)

The owner puts their own PDFs in `personal/books/dnd/books/`, each named after its book. The tools for all of this are in `tools/books/` (`python tools/books/book.py`), and its README has the order of work. What each book would settle is in `personal/books/dnd/books/checklists/INDEX.md`. Then, one book at a time:

1. **Check** that every page can be read (scans may need text recognition first), and note how printed page numbers line up with PDF pages.
2. **Compare** everything already in the World Book that comes from that book, and correct it. The book is right, plus the publisher's official corrections where they exist. Class tables, creator options and example heroes included.
3. **Add** what's missing, in our own words, following the owner's rules for who sees what (`PROJECT-NOTES.md`).
4. **Record the book and page** on everything, for the DM's link that opens the PDF there.
5. **Check it a second time** separately from the first read: numbers by script where possible, the rest by a fresh look. Save a list of what was read, changed and unclear.

**Done so far:** Monster Manual (2014), 2026-12-21. Printed page = PDF page - 1. Each book gets its own private pack (`dm-book-<name>`), which only the DM's sign-in loads. Creatures that also have a
2024 version are marked "(2014)" and sit in their own group in the book filter. The other books follow as their scans arrive.
The ready-made campaigns' fights use the 2014 creatures since then.

After the last book, make the **"no page yet" list**: everything without a book page, sorted into our own creations and fan books (fine as they are), books the owner doesn't have, open rules (SRD), and
things that should have a page but don't. Only the last group is suspect. Then recount the creatures for the art.

Also on the owner's list: reseat the graphics card (it reads PCIe x4 instead of x16; it only slows
model loading a little, so it doesn't block anything).

## Open decisions

- **Final stand design**, including the pinch-to-release pole: settle once all the art is in. It's one
  place in the code (`docs/js/minis/mini.js`, `template.with_stand`), so every mini picks it up.
- **Strength thresholds** (at least 6 px touching the bar, 4 px thinnest neck): tune after the test print.

## Parked until asked

several sprites per image; drawn back views (backs are mirrored);
legendary action counts (not in the free rules data); different creatures on one plate.

## Where things are

| Need | File |
|---|---|
| Everything decided so far, and why | `PROJECT-NOTES.md` (web: `docs/notes.html`) |
| How to make new places, people and quests | `BUILDING-BLOCKS.md`, `docs/worlds/dnd/blocks/format.txt` |
| How everything works (for Claude) | `.claude/skills/world-book/SKILL.md` |
| Instructions for the PC agent | `CLAUDE.md` → `AGENTS.md`, `PC-SETUP.md` |
| Local generation by hand | `LOCAL-GENERATION.md` |
| What needs art | `art/queue.md` |
| Minis waiting for review | `art/review/PENDING.md` |
| Creature descriptions | `art/descriptions.json` |
| Generation settings (this PC) | `art/generator.json`, via `wb.py genconfig` |
