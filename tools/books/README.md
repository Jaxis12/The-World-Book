# The book tools

They turn the owner's own PDFs into corrections, campaigns and templates. There is no book content in this folder: everything they read and write is in `personal/`, which is never uploaded.

`python tools/books/book.py` lists every command.

**One coverage list per World Book, for every game:** `python tools/books/coverage.py [<id>]` writes `personal/books/<id>/COVERAGE.md`: which books of the owner's folder are in, what came out of each, and which pages nothing points to. Test: `tests/test_coverage.py`.

## The way to work (cheap and exact)

Before you start: read `tools/work/LESSONS.md`, and `python tools/work/log.py start "<name>" --kind book` (or `campaign`, `template`). Afterwards: `log.py done --made N --found N`. That's how we know whether it really gets cheaper.

The script reads, matches and counts. Whoever writes only reads what needs judgement.

1. **Read.** `book.py read <book>`: the text per printed page, the facts of the book, and which pages came out badly. Look at the picture only for those.
2. **Compare.** For a book we already use: `book.py compare <campaign>`. It lists only what differs: numbers of foes, DCs, stat blocks, missing places, items, and sentences too close to the book. Correct those, not the rest.
3. **Write per chapter.** `book.py contents <book>` lists every place, person, creature and item. `book.py campaign <slug> <book>` lays out a new campaign from that: rooms with their foes, checks and treasure, people where they're met, items, what leads where, checklists. `book.py template` does the same for some pages. Only the words are left. `briefs/NN.md` holds everything for one chapter: which pages, which facts, the rules. One chapter at a time, and don't read other chapters again.
4. **Change by script.** Small scripts on the JSON. Never type a whole file over.
5. **A second reading** by somebody who didn't write it, with the same brief. What it corrected goes in `checked.md`.
6. **Ship.** `book.py ship <campaign>` checks, builds and tests, and stops at the first mistake. With `--online` it backs up the database and sends only the packs that changed.
7. `book.py lists` writes the checklists new, so what's settled is gone.

Nothing goes online with a "TO WRITE", a copied sentence or a failing test in it.

## One button: SEND IT (retired by the owner, 2026-12-28: don't use it, it files every game's PDFs as D&D)

The owner puts their PDFs in `D:\World Book Books` (the Doomsday Drive) and double-clicks **SEND IT** there. `pipeline.py go` then copies what's new (nothing on the drive is moved or deleted), finds out which book each one is (from its name or title page, or adds it to the shelf with a guessed kind), reads and drafts every book, and starts one Claude Code session after the other per book, monster books first. Each session follows `pipeline.md`. A finished book goes online with `ship --online` (tests, backup, only what changed). It waits out a usage limit and goes on, keeps the PC awake, and can be closed and pressed again at any time.

Once: **SET UP ONCE** signs Claude Code in for the sessions without a window (a program started from inside the app can't use the app's sign-in). The sessions run in the permission mode "auto". A progress page opens by itself (`personal/books/dnd/books/pipeline/progress.html`, again with `pipeline.py show`): every book with its stage and percentage, the one it's on, and about how long is left. What happened: `personal/books/dnd/books/pipeline/REPORT.md`; what only the owner can decide: `QUESTIONS.md` there; each session's output beside them. `pipeline.py status` shows it, `pipeline.py button <folder>` puts the button somewhere else. Test: `tests/test_pipeline.py`.

## Everything else in a book

The owner wants every part of every book somewhere they can reach it. Creatures, magic items, spells and feats come through the sheet above; campaigns through the skill book-campaign. All the rest goes into `personal/books/dnd/books/read/<id>/added.json` under `"pack"`, in the form of a World Book content pack (`docs/worlds/dnd/characters/packs.js`, `tidyPack()`, says exactly what each kind keeps; `personal/books/dnd/official-books.pack.json` and `personal/books/dnd/more-classes.pack.json` show finished ones):

- `classes`, `subclasses` (`cls`, `name`, `blurb`, `features` [{l, n, d}], `spells`), `backgrounds`, `species` (races: `speed`, `darkvision`, `sizes`, `traits`; `kin`: the people it is a kind of, e.g. "Elf" for an elf subrace, and `cat`: `common`, `magic`, `beast` or `monster`, when its name alone doesn't say; the builder groups them so, see docs/worlds/dnd/characters/kins.js), `feats`, `spells`, `items`, `gear` (weapons, armour, tools, mounts, trade goods)
- `rules`: everything else that is a rule or a table at the table: conditions, variant and optional rules, downtime, crafting, traps and hazards, chases, madness, siege, ships, random tables, the DM's advice reduced to what is used in play. `{"name", "kind": "rule" | "variant" | "condition" | "counter" | "companion" | "class-rule" | "house-rule" | "skill", "d", "p": page}`. One entry per rule, several sentences each; a table as Markdown in `d`.

Each entry has `"book"` (the book's name, as on the shelf) and its page in `features`/`d` where it helps. Own words for all wording, at a similar length and depth to the book (never a summary), every number exactly as printed. An option of the 2014 books whose name the 2024 rules use too gets " (2014)" after its name. When nothing is left: `"options": "done"`; `book.py done` waits for that. On building, an entry of the private Official books pack from before, of the same book and with the same name, gives way to the book's own (kept whole in `personal/books/dnd/official-books.full.json`).

### Roll tables and loot: the DM's alone

Every random table of a book (encounters, treasure and loot, trinkets, weather, rumours, names, traps, madness, wild magic and so on) goes into added.json under `"tables"`, not into the pack: `{"n": "Jungle Encounters (Chult)", "kind": "encounter" | "loot" | "roll" | "trap" | "weather" | "name" | "rumor" | "other", "dice": "d100", "d": a Markdown table whose first column is the roll ("01–05", "6", "11+"), "page": 192, "places": ["Tomb of Annihilation: the jungle"], "alt": [other names], "note": how to use it}`. Own words in the rows; dice, numbers and item names as printed. They go online in the pack dm-tables, which the server gives to the DM alone; the DM finds them under Look up, "Roll tables", with a button that rolls and marks the row.

A campaign links its tables: write `[[Jungle Encounters (Chult)]]` in the `secret` of every place where the book says to roll on it. A name in `[[ ]]` that is no bubble and no creature opens the table of that name.

### Every page accounted for

Everything in a book is there for a reason, so all of it comes over. `personal/books/dnd/books/read/<id>/coverage.json` has one line per printed page: `{"87": "creatures Gazer, Boggle; rule Lair actions of beholders; table Beholder Lair Effects", "88": "full-page picture", "2": "credits"}`. Only pictures, credits, the contents, the index and blank pages may say nothing came over; a sidebar, a map key, a piece of advice or a story is written somewhere (the pack's rules, a table, the campaign). `book.py done` waits until every page has its line.

### When the scan leaves something out

When a page can't be read, a table or stat block is cut off, or the book refers to something that should be in it but the scan doesn't have it: find out online what is there (the free rules, D&D Beyond's free pages, Wizards' own pages and errata, the wikis of the settings), at least three sources that agree for every number, and write it in own words. Never a site that puts up the books' text without leave. Mark such an entry: `"online": "page 87: the bottom half is missing in the scan"` (tables, pack entries and added creatures alike), and add a line in QUESTIONS.md, so the owner can check it in the printed book.

## Creatures, items, spells and feats

For every kind of book, monster books most of all. `book.py new` does steps 1 and 2 for every PDF that was added, and says what each one still needs, quickest first.

1. `read <book>`.
2. `draft <book>`: every stat block as a finished creature, as far as that goes by script. Numbers are taken over and checked against each other (hit points and dice, challenge and XP, saves, skills, passive Perception, average damage). Attacks, multiattacks and spell lists are written from the numbers. A trait we once worded is worded the same way again, with the new numbers. Magic items, spells and feats get their fixed fields and are compared with what we have.
3. `personal/books/dnd/books/read/<book>/to-write.md` has only what's left: what doesn't add up, and each new wording **once**, however many creatures have it. Read that sheet, not the book. Look at `picture <book> <page>` for the ones that don't add up.
4. Write the answers in one file and give it to `words <book> <file>`. A wrong or missing number, or a sentence too close to the book, comes back with the reason. What's taken is remembered for all later books.
5. `done <book>` when nothing is left. The next `ship` puts it in the packs: creatures for the DM, the items of adventures and monster books for the DM, spells, feats and items of rule books for everyone signed in.

In a campaign, `campaign` fills in its own new creatures from the same draft; after `words`, `fill <campaign>` puts the rest in.

**How far it gets,** measured on the Monster Manual (2014) with every creature's own wording hidden: 64% of 1,984 traits and attacks by itself. 7 of 10 creatures had nothing that had to be looked at. 587 free spells and items, set as a book: 585 found, level, school and rarity right in all of them. Books that don't use the usual layout ("Wondrous item, rare", "2nd-level evocation", "Prerequisite: ...") need their own small reader.

The memory of wording is `personal/books/dnd/books/wording.json`. It's private, because it holds the books' own sentences. `learn <book>` fills it from a book that was finished another way.

## Files

`shelf.json` the known books · `common.py` places and names · `reader.py` PDF to text (`winocr.ps1` for photos) · `facts.py` rooms, stat blocks, foes, DCs, items · `layout.py` sorts them into places and people · `checklist.py` open questions per book · `make.py` campaigns, templates, comparing, shipping · `stats.py` stat blocks as creatures · `wording.py` the memory of wording · `things.py` items, spells, feats · `sheet.py` the sheet, the answers, the finished book, new books · `pipeline.py` and `pipeline.md` the SEND IT button · tests: `tests/test_books.py`, `tests/test_layout_of_books.py` and `tests/test_book_sheets.py`, with made-up books. The whole job step by step is the skill `book-campaign`.

A page that was read wrong: write the right text in a file, then `book.py correct <book> <page> <file>` and `book.py facts <book>`. Chapters not found: write `chapters.json` in the book's folder in `personal/books/dnd/books/read/`.
