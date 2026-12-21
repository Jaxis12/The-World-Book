# The book tools

They turn the owner's own PDFs into corrections, campaigns and templates. There is no book content in this folder: everything they read and write is in `personal/`, which is never uploaded.

`python tools/books/book.py` lists every command.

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

## Files

`shelf.json` the known books · `common.py` places and names · `reader.py` PDF to text (`winocr.ps1` for photos) · `facts.py` rooms, stat blocks, foes, DCs, items · `layout.py` sorts them into places and people · `checklist.py` open questions per book · `make.py` campaigns, templates, comparing, shipping · tests: `tests/test_books.py` and `tests/test_layout_of_books.py`, with made-up books. The whole job step by step is the skill `book-campaign`.

A page that was read wrong: write the right text in a file, then `book.py correct <book> <page> <file>` and `book.py facts <book>`. Chapters not found: write `chapters.json` in the book's folder in `personal/books/read/`.
