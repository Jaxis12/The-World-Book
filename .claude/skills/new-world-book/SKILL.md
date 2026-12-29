---
name: new-world-book
description: Makes a World Book for a game system from a folder of the owner's PDFs, from reading the books to the finished tutorial. Use it whenever the owner says "check the [name] folder and get started", "get started on [name]", "make a world book for [name]", names a subfolder of D:\World Book Books, or says they dropped new books or expansions in a folder.
---

# "Check the [name] folder and get started"

The phrase is the go for steps 1 to 4: no need to ask whether to begin. You stop only at the look and before anything goes online, never between books.

**All the books first, then the building** (the owner's rule). Step 1 is finished for every book in the folder before step 2, 3 or 4 begins, so the
World Book is planned with everything in view. Never build from the main book alone "for now".

**Two books a round, one round after the other by itself** (the owner's rule: it sets itself up in the background, without using all the usage at once).

- Intake rounds: the main book and the one that adds most to it, then the next two in the folder, until every book is in. Only step 1.
- Itemizing rounds: when every book is in, step 2, again two books a round. Plan the tabs once, for all the books, before the first of them.
- End of a round: save, write the state in `PLAN.md`, say in one line what's in and which two are next, and **start them straight away**. Don't stop, don't ask, don't
  end your turn. An odd book out is a round by itself.
- Nobody may be there to answer. Write questions in `PLAN.md` with your suggestion, go on with what doesn't depend on them, and ask them together at the next stop.
- If the usage runs out, the next run goes on from `PLAN.md` and does nothing twice.

**The override: "all at once"** ("check the [name] folder and get started, all at once"; also "overnight", "maximum books", "all of them"). The owner is
going to sleep with usage left. Only when they say it, and for that run only:

- Take in all the books at the same time, one helper (subagent) per book, each writing only its own book's files. More books than can run together:
  start the next when one is done. Then itemize the same way.
- At the look: make the 3 mock-ups, leave the choice open, and finish everything that doesn't need it. Never choose for the owner, and put nothing online.
- Save after every book, and keep `PLAN.md` true.

**Read first:** `WORLD-BOOK-RULES.md` (the owner's rules, they win), then `docs/worlds/README.md` ("Each game in its own folders" and "Adding a
new game system"). Those say what to do and how to file it; this page is only the order.

## 0. Find the folder

- Look only in `D:\World Book Books`: no other folder or drive, and no other game's subfolder. List it. Match [name] loosely: capitals, spaces and spelling may differ ("cyberpunk" is `CyberpunkjRed`).
  Nothing close, or two that fit? Show the names and ask. No books in it? Say so and stop.
- **Does the book have a folder already?** Then read its `personal/books/<id>/FIX-FIRST.md` and do what it lists before anything else.
- **Is the game on the shelf already?** Look in `docs/js/shelf/books.js`. Then this isn't a new book: compare the folder with
  `personal/books/<id>/` (by content, the copies have other names), tell the owner which books aren't in yet, and take those in as expansions, two a round:
  step 1 for all of them, then step 2, then new or changed tabs and their tutorials. Keep its look, and leave what works alone. D&D has its own way:
  `tools/books/README.md` and the `book-campaign` skill.
- Many chats share this checkout. Stay in this game's folders and the template guide (`systems/`, which every chat may add to), and stage files by name.

## 1. Intake

1. Tell the owner in a few lines: the books found, which is the main one, pages, anything odd (unreadable, not of this game, double), and the
   rounds: which two go first, and the order after that (or that they all go at once). Write the rounds in `PLAN.md`. Go on without waiting.
2. Pick `<id>` and `<at>` ("Names" in `docs/worlds/README.md`). Make the folder `personal/books/<id>/`, and **put its own `FIX-FIRST.md` in it right away**, before anything else:
   copy `.claude/skills/new-world-book/FIX-FIRST.md` and fill in the name. It stays as long as the book does. Copy this round's PDFs to `personal/books/<id>/` with short names. Change nothing on `D:`.
3. Read each one to text with page numbers. Start from `personal/books/cyberpunkred/read.py`: copy it into your folder and change the path.
   It prints the pages without text: those are scans, and need text recognition (`tools/books/reader.py`) or your own eyes.
4. Take out the art: `python .claude/skills/book-style/scripts/look.py <pdf> personal/books/<id>/style/<book>`. Sort what's useful by what it shows.
5. Start `COVERAGE.md`, one for the whole World Book (`python tools/books/coverage.py <id>`, then your own lines under "Notes"), and `PLAN.md` (decisions, state, what's next). Keep both true
   as you work: the next chat only knows what's written there.

## 2. Itemize (only when every book is in)

1. Read the rules properly before planning. Then list what the game has beside `systems/README.md`: which system fits each part, and which are new.
2. Write `pack/SCHEMA.md`, then the content in parts, a chapter at a time, by "From PDF to pack" in `systems/library.md`. Every entry has its book and page.
   Numbers exact; words reworded, not copied, at a similar length and depth to the book (about 90 to 110%, never a summary: `WORLD-BOOK-RULES.md`, Rule 1). Unclear in the book: a `house` entry, not a guess.
3. **A campaign's hidden parts** go in their own `dm-<id>-<campaign>` pack from the start, never in the `game-<id>-...` packs that players get.
   Its quest lines come from what the book says leads where.
4. **Nothing is left out.** Two books disagree, or a newer one has the same thing again? One entry: the newest version on top, the older ones inside it, each
   with its book and page ("Versions and kinds in one entry" in `systems/library.md`). Plan that into `SCHEMA.md` from the start.
5. Have somebody who didn't write it (a subagent) check each part against the book.

Ask the owner only what the books can't tell: is it played with a game master, solo or both; what the main screen of a campaign is; at which length
the writing should be. Ask it all at once, with your suggestion for each, and go on with what doesn't depend on it.

## 3. The look: stop here

Follow the `book-style` skill: read the written content as well as the art, make 3 mock-ups, and **wait for the owner's choice**. Then dark mode for that one.
While you wait, go on with step 2.

## 4. Build, and teach

1. Build the tabs from the systems you chose. A campaign or story system always has both reveals ("Revealing the story, by hand and
   along a quest line" in `systems/story.md`), and any player can start and run one ("A campaign any player can run", same file).
2. Each working tab gets its own tutorial, rewritten from the system's example. A Tutorial tab lists them all with check marks, and does the ticked ones in one go
   ("Tutorials" in `systems/story.md`).
3. A system that's new or better than the guide's: add it there in the same piece of work, with an example tutorial.

## 5. Check: stop here

1. The game's own tests, then `node tests/run.mjs`. A player, a player who runs their own campaign, and somebody signed out: check what the server really
   sends each of them, for hidden campaign parts most of all.
2. The beginner's try (Rule 7), on phone size.
3. `COVERAGE.md` is up to date: every book in, and nothing still to come in.
4. Tell the owner it's ready, with the short coverage list, and **wait for their yes to go online**. Then the undo point first, as Rule 7 says.

## 6. Afterwards

When the basic World Book is done, give the owner the checklist of extras that would suit this game (Rule 2), a remote combat system only if the game has fights. Build what they tick.
