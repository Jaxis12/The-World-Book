# The owner's rules for every World Book

Given by the owner on 2026-12-28. **Read this before making a new World Book or adding a feature to one.** Where an older note in
this repo says something else, this file wins, except where it's listed under "Still open" below. The five books that were
online before that date are brought in line too, from 2026-12-29 4:00 AM Central on: each has a `personal/books/<id>/FIX-FIRST.md`.

Only the owner adds, changes or removes a rule. Agents may suggest one (Rule 6).

**The goal:** a fully working digital version of the original text, with the benefits of being mobile, good-looking and easy to use.
It is first and foremost a tool for the owner and their players to understand, learn and play a system as easily as possible.

## Rule 1: a World Book is made in four steps

**Step 1, intake.** The owner drops the books in a subfolder of `D:\World Book Books`. The subfolder's name is the World Book they
belong to: the main book and all its expansions together. The owner starts it in a new chat with **"check the [name] folder and get started"**:
the `new-world-book` skill has the steps.

- **Look for books only in `D:\World Book Books`**, in the subfolder the owner named. Nowhere else on the PC, and not in another game's subfolder.
- List every book in the subfolder first, and tell the owner about any that can't be read or doesn't seem to belong.
- **All the books are taken in before anything is built** (the owner, 2026-12-28). Steps 2, 3 and 4 start only when step 1 is done for every
  book in the subfolder, so the World Book is planned with everything the system has in view.
- **Two books at a time, and on to the next two by itself** (the owner, 2026-12-28), so a system sets itself up in the background without using all
  the usage at once. The main book is in the first pair. Finish and save a pair, write the state down, and start the next two in the subfolder
  straight away: no stop, no question. Go on until every book is in. Step 2 goes two books at a time in the same way.
- **The override: "all at once"** (the owner, 2026-12-28), for when they have usage left and go to sleep: "check the [name] folder and get started,
  all at once". Then take in as many books at the same time as possible instead of two. It counts
  for that run only, and only when the owner says it. It doesn't replace their choice of a look or their yes before anything goes online.
- **Each book has its own `FIX-FIRST.md`** (the owner, 2026-12-29), made the moment its folder `personal/books/<id>/` is made: the list of problems to correct
  in that book only, read before any other work on it. It's never deleted; with nothing to fix it says so. The blank one: `.claude/skills/new-world-book/FIX-FIRST.md`.
- Copy them to `personal/books/<id>/`; never move, change or delete anything in the owner's folder.
- Turn them into itemized text an AI can read and use, with page numbers.
- Take out the art as separate pictures, sorted for later use in the World Book.
- **The SEND IT button is retired** (the owner, 2026-12-28). Don't use it: it files every PDF in every subfolder as D&D.
- Every rule, item, creature and place keeps its **book and page number**, and the page shows it.
- Every World Book has **one coverage list** for all its books, `personal/books/<id>/COVERAGE.md`: what each book holds, where it went, and what
  still has to come in. `python tools/books/coverage.py <id>` writes the counted part; what people write under
  "Notes" in it stays. The owner gets a short version at the end.
- **Nothing is ever left out** (the owner, 2026-12-28). All the content of every book goes in. A World Book isn't finished while its coverage list has
  something still to come in. (A cover, an index or a credits page has no content: the list says so.)
- **Reworded, but just as long and just as deep** (the owner, 2026-12-29). Where appropriate, text and content are put in new words, and kept at a similar
  length and depth to the book: the same facts, examples, detail, color, asides and jokes, in the same order. Don't summarize or condense. Aim for about
  90 to 110% of the book's length. Exact and never reworded: numbers, dice, prices, names, dates and fixed rule terms. New sentences, not the book's with a few
  words swapped. Song lyrics never go in. A text that comes out clearly shorter isn't finished: it's written again, or listed in the coverage list as still to do.
- **Where books conflict, the older version goes under the newer one** (the owner, 2026-12-28): one entry, the newest version on top, the older ones inside
  it, each with its book, year and page. That goes for everything: rules, items, creatures, spells, places. Never drop one, and never mix two into one.
  Two different things that only share a name stay two entries. How: "Versions and kinds in one entry" in `systems/library.md`.

**Step 2, itemization.** Break the texts into the categories that best fit the systems in the template guide (`systems/README.md`):
items into the item lists, ready-made campaigns into the campaign system, and so on.

- Need a system the guide doesn't have? Build it for this book, and add a copy with a description of how it works to the guide.

**Step 3, the look.** Read the written content, not only the pictures, to understand the design aesthetic. Then:

- Show **3** example designs that match it, and let the owner choose. Don't style the site before that.
- Make a **dark mode** for the one they choose. (If the choice is dark already, ask whether they want a light one beside it.)
- The owner gives full permission to use any fonts, SVG art, and any art in the texts they provided. That includes getting them: fonts, vectors and
  graphics a look needs may be downloaded without asking (the owner, 2026-12-29). Take them from their makers' own or well-known pages, keep the licence file beside them, and check that it allows a public site. This repo and the site's files
  are public, so the books' own art and font files go in the game's private packs (Rule 4), never in `docs/`.
- How: the `book-style` skill.

**Step 4, the tutorial.** An in-depth tutorial of every system built into the World Book.

- **Every working tab has its own tutorial**: how to build a character, how to search for items, how to build a full campaign map...
- **One Tutorial tab holds all of them** (the owner, 2026-12-28): a list of every tutorial in the book, each with a check mark. The player ticks the ones they
  want, as many as they like, and does them one after the other in one go. Each must also make sense to somebody who ticks only that one.
- Each system in the template guide comes with a basic example tutorial. Whoever copies the system goes through that example and
  rewrites it for this game and what the system is used for here.
- The finished tutorial belongs to its book: its own lessons, code and look, no engine shared between games (the owner, 2026-12-25).

## Rule 2: only go beyond that goal when asked

Digital tools for live, in-person games are part of the goal. Making it possible to play entirely through the World Book is not.

- Once the basic World Book is finished, give the owner a **checklist** of ideas that might be nice to add, such as digital multiplayer,
  so they can tick what they want. Build only what they tick.
- Until then ideas go in `systems/ideas.md`, not in the code.
- **Fighting through the site** (a remote combat system like D&D's) is one of those extras. Not every game has fights. Offer it on the checklist
  only where it suits the game. The rules for fighting, where a game has them, are content and always go in.

## Rule 3: a World Book only affects itself

All its files are stored separately, in its own folders. Which ones, and the few shared lists a game may add itself to:
"Each game in its own folders" in `docs/worlds/README.md`.

**One chat per World Book** (the owner, 2026-12-28). The owner makes a chat for each existing book's changes, and a new one for each system they add.

- In such a chat, read these shared rules first, then work in that book's folders.
- **Every chat may also add to the template guide** (`systems/`, with its starters; the owner, 2026-12-28), without asking: a new system, a better version, an example
  tutorial, a trap. Several chats write there, so read the file again right before you change it, change only your own part, and keep what others wrote.
- Something another book or the site's shared code (`docs/js/`, `cloud/`) needs? Don't do it there: tell the owner, so it goes to the right chat.
- A chat doesn't know what was said in another one. Write decisions and unfinished work down in the book's own `personal/books/<id>/`
  (its plan or notes), and what matters to every book in the shared files above.

## Rule 4: only with a player code, and then all of the system's content

- Books can only be opened with a player code the owner provides. Signed out: none of the content.
- **A code opens every World Book** by itself (the owner, 2026-12-28). Nothing is ticked per player or per game.
- **Every player can run campaigns of their own, in every World Book** (the owner, 2026-12-28): start one, invite other players, and be its game
  master, with the same tools and both ways to reveal. The other players' secrets and characters stay theirs. How: "A campaign any player can
  run" in `systems/story.md`.
- All content **for the systems** (rules, character options, items, creatures, setting) that the owner has is accessible to everyone they give a player code to.
- **Hidden campaign content stays hidden** until the DM reveals it: a published campaign's secrets, people, places and what comes next. So do
  the DM's own secrets, and a player's private notes. Hidden means the server doesn't send it, not only that the page doesn't draw it.
- Every campaign or story system has both ways to reveal: the **DM shows** something with one press, and the **quest line does it by itself**:
  when somebody is asked to find a person or thing, the next place in that line appears. How: "Revealing the story, by hand and along a
  quest line" in `systems/story.md`.
- Codes are given out by the owner only. Never make one, or write one down in a file.

## Rule 5: keep the systems organized

Made a skill or system that would help with future World Books? Put it where other agents easily find it, in the same piece of work:

- a system, or a trick worth copying: `systems/` (how: "Keeping it up to date" in `systems/README.md`)
- a way of working: a skill in `.claude/skills/`
- a script for handling books: `tools/books/`, with a line in its `README.md`

## Rule 6: suggest better rules

Suggest a rule to the owner when it would make the work faster or better. It only goes in this file when they say so.

## Rule 7: check it, and keep a way back

- **Try it as a beginner** before a book goes online: on a phone, using only the tutorial, make a character (or whatever the game starts with)
  and use each main tab once. Only what this game has: no fight where there is none.
- **Undo point:** back up the online database and set a git tag `before-<id>` before anything goes online. Only publish on the owner's yes.

## Still open

- **Rule 4, hidden campaigns in Call of Cthulhu.** Its published stories are in the packs every player gets: Masks of Nyarlathotep and the
  scenarios. Hiding them is the first job for whoever next touches that book (the owner, 2026-12-28): `personal/books/cthulhu/FIX-FIRST.md`. Cyberpunk RED's
  missions are hidden since 2026-12-29 and are the example: "Published campaigns" in `systems/story.md`.
- **Old hints.** Call of Cthulhu (`docs/worlds/cthulhu/table.js`) still says, where you invite players, that the DM opens the book for each
  player. Its own chat takes that out.
