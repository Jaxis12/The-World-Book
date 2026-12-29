# The World Book: instructions for coding agents (Claude Code, Codex, ChatGPT desktop)

Claude Code reads this file through `CLAUDE.md`, and also has the `world-book` skill
(`.claude/skills/world-book/SKILL.md`) with the full print rules.

Setting up local image generation on the owner's PC: follow `PC-SETUP.md`. The overall plan is in
`GAME-PLAN.md`.

This repo is a website (`docs/`, served by GitHub Pages) that holds several tabletop games, each as its own
"World Book" on a shelf:

- **D&D** (`docs/worlds/dnd/`): stat blocks, characters, spells, items, campaigns. The first game, so its files often don't say so.
- **Astroprisma** (`docs/worlds/astroprisma/`, addresses `#/ap/...`): a sci-fi map-making game. Its content is private, never in this repo.

**Know which game a task is about before changing anything**, and never use one game's files in another. How to tell
what belongs to which game, and the steps, names and formats for **adding a new game system**: `docs/worlds/README.md`.

Each D&D creature can have a pixel-art mini that prints as a flat two-sided standee. The rest of this file is
mostly about **making that art from the art queue**. Nothing you make goes on the site until the owner approves it.

Needs Python 3 with numpy and Pillow (`pip install numpy pillow`). Commands are run from the repo root:

```
python3 .claude/skills/world-book/scripts/wb.py <command>
```

On Windows the command is usually `python` rather than `python3`.

## Always: the owner's rules for World Books (2026-12-28)

**Read `WORLD-BOOK-RULES.md` before making a new World Book or adding a feature to one.** In short: intake, itemize, 3 looks to choose
from plus a dark mode, and a tutorial for every tab; nothing beyond that unless the owner ticks it on a checklist; each book only
affects itself; content only with a player code, which opens every World Book, except what a campaign keeps hidden; any player can run campaigns of their own in every book; new systems go in the guide. It wins over older notes.

**Before touching a game** (its `docs/worlds/<id>/` or `personal/books/<id>/`), read `personal/books/<id>/FIX-FIRST.md` and do what it lists first, but not before the time it says.
Every World Book has its own (the owner, 2026-12-29), made together with its folder: copy `.claude/skills/new-world-book/FIX-FIRST.md`. Found a problem in a book that isn't yours? Add a line
to that book's file instead of changing the book. Fixed one? Take its line out, but never delete the file.

**"Check the [name] folder and get started"** means: make a World Book from that subfolder of `D:\World Book Books`. Follow
`.claude/skills/new-world-book/SKILL.md`. All its books are taken in before anything is built. Two books a round, and on to the next two by itself, without stopping.
"All at once" added to the phrase is the owner's override: every book at the same time. Nothing in a book is ever left out: where books conflict, the older version goes under the newer one.

## Always: review the established rules first (the owner's permanent rule)

Before creating or changing any content based on an existing game or concept (rules, benefits, items, quests, creatures,
campaigns, expansions), **review the rules and systems that already exist, before writing, not after**:

1. Read the parts of the game's rules the content touches: the owner's books and notes, the house rules, and what is already on the site.
   For Astroprisma: `personal/books/astroprisma/notes-*.md` and the packs in its `pack/` folder.
   **All Astroprisma expansions are always in use** (the owner's rule): check every pack, not just the core book.
2. Check every benefit, cost and quest: does the thing it changes exist, does it come up in play, can players already do it for
   free, can it be exploited, and does it break a rule? Use the game's own names and numbers.
3. Say where something is borrowed from another mode, bends a rule, or couldn't be checked. Never present a guess as the book's rule.

## Always: a new game system stays in its own folders (the owner's permanent rule)

Several agents may be building different games in this same checkout at the same time. So **everything of a game you build lives in
that game's own folders**, and you change nothing in another game's:

- `docs/worlds/<id>/`: all its code, styles and pictures of our own.
- `personal/books/<id>/`: everything private: books, notes, plan, packs, scripts. Nothing of it loose in `personal/`.
- `tests/test_<id>.mjs` and `tests/test_<at>_*.mjs`: its tests, the only files that can't sit in its folders.

Every chat may also add to the template guide, `systems/` (the owner, 2026-12-28).

The few shared files a new game must touch, and how to share the checkout, the test servers and the site with the other agents:
"Each game in its own folders" in `docs/worlds/README.md`. Read it before you make the first file.

## Always: build from the systems guide, and keep it true (the owner's rule, 2026-12-25)

`systems/README.md` is the guide to every system the World Books have (campaigns and storyboard, all character builders, fights, shops, maps...):
what each is for, how it works and how to copy it into another game, with small starters in `systems/starters/`.

- **Before building a feature for any game,** look there first and open only the section you need.
- **After building, changing or removing one,** update its section in the same piece of work. New ideas go in `systems/ideas.md`.
  `node tests/test_systems.mjs` fails when a file or function it names is gone, or a committed code file isn't in it.

## Doing the art queue ("do the next 10 in the art queue")

1. Run `wb.py queue`. It writes `art/queue.md` (the list, in order) and `art/queue.json` (every entry with
   its exact `prompt`, `save_as` path and, for redraws, a `reference` image). Take entries from the top.
2. **Research the creature first** if its entry has no `description` (the `Researched` column in
   `art/queue.md` says `no`). The aim is the most recognisable sprite you can make, so find out what
   the creature is expected to look like:
   - Read its stat block in `docs/worlds/dnd/monsters/creatures.json` (by `slug`): size, type, speeds (flying means
     wings, swimming may mean fins), traits and actions (a bite, horns, a tail attack, a weapon it
     wields, a breath weapon, many heads, tentacles) all say something about its body.
   - Look it up on the web: folklore and mythology, encyclopedia and wiki entries, and a range of fan
     and official art, to learn which features people expect (body shape, posture, colours, gear).
   - Write 1 to 3 sentences in your own words describing the features that make it recognisable and
     will still read at 16 to 64 pixels: silhouette and posture first, then 2 or 3 signature details
     and its colours (at most 3 besides black: a light, a mid and a dark). Describe features, not a particular picture: don't reproduce or closely imitate
     any one artwork, official book art, or another game's sprite, and don't use found images as input
     to the image tool (the only input images are the public-domain tiles in `docs/worlds/dnd/monsters/ref/`).
   - Everything must stay connected to the body, so don't describe floating sparks, auras or effects.
   - Tiny, Small and Medium creatures: no weapons or held items (they garble at 32 px); tell variants apart
     by armour, headgear, colours and pose. Large and bigger creatures can hold weapons.
   - Save it: `wb.py describe "<Name>" "<description>"`. It's stored in `art/descriptions.json`, shown
     in the creature's prompt on the website, and kept for retries and back views.
   - Run `wb.py queue` again (or `wb.py prompt "<Name>"`) to get the prompt with the description in it.
3. **If you can't generate images yourself (Claude Code):** skip steps 3 to 6 and draw the batch with
   the owner's graphics card instead: `wb.py generate --only <slug> <slug> ...` (or `--limit N` for the
   next N). It makes 4 tries per creature, keeps the best and runs the inbox step itself. Then read its
   output for `CHECK:` lines and go on with step 7.

   Otherwise, generate **one image of one creature** with your built-in image generation, using the entry's
   `prompt` word for word. Don't shorten it or add your own style notes: the rules in it (black
   outline, 4 flat colours, bright colours with little black, magenta background, pixel size, nothing
   floating) are what make the image convert into a printable mini.
   - `kind: "redraw"`: give the image tool the `reference` file (`docs/worlds/dnd/monsters/ref/<slug>.png`) as an input image.
     It's the small Dungeon Crawl tile the creature uses now; the job is to redraw it at full detail.
     If your image tool can't take an input image, look at the reference yourself and describe the
     creature's design, pose and colours in the prompt.
   - `kind: "new"`: no reference. Make an original design; don't copy an existing tile or game sprite.
   - **Check it before keeping it.** Compare the image with the description: if a defining feature is
     missing, it reads as a different creature, it's mostly dark or black, it has more than 4 colours,
     it's blurry, or it isn't one creature on flat magenta, generate it again (up to 3 tries; then keep the best and mention it).
4. Save the image as the entry's `save_as` path: `art/inbox/<slug>.png`. The slug must match the queue.
   A back view is optional: `art/inbox/<slug>_back.png`. Without one the back is the mirrored front.
5. Don't draw, edit or repair sprites with code (no PIL drawing, no hand-written pixel grids). If an image
   comes out wrong (blurry, too many colours, wrong creature, several creatures), generate it again.
6. After the batch, run `wb.py inbox`. It converts each image into a mini **waiting for review**
   (`art/pending/`), moves the image to `art/sources/gpt/`, writes `art/review/PENDING.md` with a review
   picture per creature, and refreshes the queue. Read its output: if a creature says `CHECK:` (too wide,
   too tall for its size, separate pieces, too small, mostly black, unclear pixel grid), look at `art/pending/<slug>.png`, and if it really is
   wrong, run `wb.py reject <slug> --note "<what's wrong>"` and generate that creature again.
7. Commit `art/` (pending minis, sources, queue, descriptions, PENDING.md) and `docs/worlds/dnd/monsters/descriptions.json` with a message like
   `Art queue: 10 minis for review` and push, so the owner can look through `art/review/PENDING.md`,
   even from the GitHub phone app.

**Never approve your own work.** `wb.py approve` is only for when the owner says which ones are good.
Pending minis are not on the website; only approved ones are (`docs/worlds/dnd/monsters/art.json`).

## Research only ("research the queue, don't generate")

Do step 2 above for every queue entry without a description, saving each with `wb.py describe`, and
generate nothing. Then commit `art/descriptions.json`, `docs/worlds/dnd/monsters/descriptions.json` and `art/queue.*`
and push. This is done before an overnight local run.

## Local generation on the owner's PC

The owner can also draw the queue with ComfyUI on their own graphics card (`LOCAL-GENERATION.md`):
`wb.py generate [--limit N] [--profile flux|sdxl]` makes several tries per creature, keeps the best in the
inbox, the rest in `art/candidates/<slug>/`, and runs the inbox step itself. `wb.py pick <slug> <n>` swaps
in another try. It starts ComfyUI by itself once `wb.py genconfig --comfyui-dir <folder>` has been run
(`PC-SETUP.md` does that). Don't install or download models unless the owner asks.
`overnight.bat` runs it in chunks of 25 (`--chunk 25`); the owner rates finished chunks on the review page
(`review.bat`, see `LOCAL-GENERATION.md`), which approves, sends back and pushes by itself. Don't publish
chunks or approve minis for the owner.

## When the owner has reviewed

- "Approve all except the troll and the mimic": `wb.py approve --all --except troll mimic`.
  Then commit and push. The site updates a minute or two later.
- "Mimic: use try 3": `wb.py pick mimic 3` (only for minis made by `wb.py generate`).
- "The mimic needs a visible lid": `wb.py reject mimic --note "needs a visible lid"`. The note is added to
  that creature's prompt, and it goes back in the queue.
- Rejected images go to `art/rejected/` (not committed).

## Where things are

`docs/worlds/README.md` says what goes in which folder, which game is what, and how to add a game. All tests: `node tests/run.mjs`. Working with the owner's books: `tools/books/README.md`, step by step in `.claude/skills/book-campaign/SKILL.md`.
Every page of the site at once: `node tools/site/pages.mjs` (after a push: `--live`). Before a bigger job, read `tools/work/LESSONS.md` and start the log: `python tools/work/log.py start "<job>" --kind <kind>`; afterwards `done`.

## Don'ts

- Don't rename creature slugs or edit `docs/worlds/dnd/monsters/creatures.json` by hand. NFC tags on printed minis link
  to `#/m/<slug>`.
- Don't use art from other games or artists. New art is original, in the style of Dungeon Crawl Stone
  Soup (whose tiles are public domain and already used here).
- Don't change the print rules (layer heights, pole, outline, sizes) unless the owner asks. They're
  documented in `.claude/skills/world-book/SKILL.md`.
