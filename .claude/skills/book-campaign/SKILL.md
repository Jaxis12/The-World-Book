---
name: book-campaign
description: Turns one of the owner's own D&D books (a PDF in personal/books) into a ready-made campaign or templates for The World Book, or checks an existing campaign against its book. Use it whenever the owner has added a book or adventure, says "make a campaign from this book", "set up <adventure>", "add this one-shot", "what's in this book", "list all the places, creatures and items", "check <campaign> with the book", or asks for templates from a book.
---

# A campaign from a book

A book of creatures, items, spells or feats, or several new books at once: `book.py new`, then the section "Creatures, items, spells and feats" in `tools/books/README.md`. The steps below are for adventures.

A script lays out everything that is a fact. You write only what needs words or judgement. Never do by hand what the script does, and never write from memory what the book can tell.

## Before you start

- Only the owner's own copies in `personal/books/dnd/books/`, or legally free material. Unauthorized copies aren't used, wherever they come from.
- Book content goes in `personal/` and the online database only: never in this repo, in commits, tests or public notes. That goes for names of campaign characters too.
- Read `tools/work/LESSONS.md`. Start the log: `python tools/work/log.py start "<name>" --kind campaign`.

## Steps (`python tools/books/book.py ...`)

1. `read <book>`. Look at its report. For pages that came out badly: `picture <book> <page>`, then `correct`. Chapters wrong or none found: write `chapters.json` in the book's folder in `personal/books/dnd/books/read/`, then `facts <book>`.
2. `contents <book>` makes `contents.md`: every place with who and what is in it, all people, creatures, new stat blocks and items. Compare the numbers with the book's own table of contents. If a chapter has far too few or too many places, fix that first: everything after it builds on this.
   If the owner only asked what's in a book, stop here and tell them.
3. **Is there a campaign for it already?** `compare <campaign> --pages`, and correct only what it lists. Otherwise `campaign <slug> <book> --name "..." --levels 1-10`.
   That fills in: chapters, wings and rooms, foes per room, checks, treasure, items with where they are, people where they're met with their stat block, what leads where, a checklist per chapter, new creatures' numbers, and page numbers on everything.
4. One chapter at a time, from `briefs/NN.md` and only the pages it names. Replace every `TO WRITE`, in our own words:
   - `text` (safe for players), `read` (40 to 110 words to say aloud), the story in `secret`; what people want and know.
   - **Judge what the script can't:** is a creature named in a room really a foe there, or a friend, a picture, a rumour? Do its numbers depend on something? Which "maybe people" matter? Is a name or `text` a spoiler?
   - Maps are laid out by us in `maps.json`, from which rooms join. Never the book's shapes.
   - New creatures: never by hand. The campaign has them from the draft already; what's missing stands once in `personal/books/dnd/books/read/<book>/to-write.md`. Answer with `words <book> <file>`, then `fill <campaign>`. New items: the numbers are there, what they do is written short in our words.
   Change the JSON with small scripts. Don't open other chapters again.
5. `compare <slug>`: go on until nothing is left that isn't a false alarm you looked at.
6. A second reading by somebody who didn't write it (a helper with the same briefs). What it corrected goes in `checked.md` in the campaign's folder. Without that file the campaign can't go online.
7. `ship <slug>`, and when all is well `ship --online` (backs up first, sends only what changed).
8. `python tools/work/log.py done --made 1 --found N`, and tell the owner how it compares with the campaigns before. A new kind of mistake goes in `tools/work/LESSONS.md` with a check for it.

Fights stay exactly as published. Nothing is invented. What the book leaves open stays open.

## Prices

Every item has a cost. Write the price the book prints (in gp: 5 sp is 0.5); without one, the rarity as printed (the site works out
a magic item's value from it, a spell scroll's from its level, and adds the armour or weapon it's made from). A story object with no
market value gets `"worth": "none"`. Plain gear named after the rules' gear (a lantern, a chest) gets that price by itself when the
campaign is built (`personal/books/dnd/price.mjs`). `node personal/books/dnd/test_item_prices.mjs` lists anything left without a price.

## Templates from a book

`template <book> <from>-<to> --name "..." --group dungeon --levels "3 to 5"` prepares one from some pages, filled in the same way. Finish the words, then `template-done <slug>` and `ship`.

## When the script gets something wrong

Fix the script (`tools/books/layout.py` for places and people, `facts.py` for creatures, checks and items), add the case to `tests/test_layout_of_books.py` with made-up text, and run `facts` again. Don't repair the output by hand: the next book has the same problem.
