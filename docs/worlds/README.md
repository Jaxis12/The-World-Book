# Where things go

The site has two halves. A **world** is one game with its rules and data. Everything else is **shared** and works for any world.

## A world: `docs/worlds/<id>/`

| I want to add or change... | It goes in |
|---|---|
| classes, species, feats, the character builder, sheets, example heroes, a character's bag | `characters/` |
| creatures, their minis' data, which one is a version of which, books and categories | `monsters/` |
| fights and the fight tracker | `combat/` |
| spells | `spells/` |
| the Grand Library: spells and feats as books, items on furniture | `library/` |
| magic items, what they do, shops | `items/` |
| conditions, gear and rules to look up | `rules/` |
| the cover, settings, themes and credits pages | `pages/` |

- `world.js` is the signpost: the world's name and where each piece of data is. The site, the tests and `wb.py` all ask it.
- `pages.js` says which page opens for which address. A new section is one line there and a link in `docs/index.html`.
- JSON files next to the code are its data. Most are made by scripts in `.claude/skills/world-book/scripts/`: change the source, not the JSON.

## Shared: `docs/js/`

| Folder | What's in it |
|---|---|
| `shared/` | signing in and saving (`cloud`, `saved`, `savedrules`), menus (`ui`), bookmarks, music, links in text |
| `shelf/` | the first page: the books (`books.js`, the one list of games), signing in, and the DM's screen for players and access |
| `story/` | campaigns, bubbles, cork boards, the map, the journal, the party, templates |
| `minis/` | drawing and printing minis, and the colour themes |

`docs/js/maps/` is the map builder in every book (`#/<at>/mapbuilder`) and the maps saved to campaigns; the builder itself is `docs/maps/`, a copy that isn't changed by hand. The live table is `docs/maps/table/`, a copy too (only `site.js` and `books.js` there are written by hand), and its room is in `cloud/table.js`.
`docs/js/app.js` only shows the shelf, or opens a book and turns its pages. `#/` is the shelf, `#/cover` the D&D book's cover.

## Three rules

1. A world never uses another world's files.
2. Shared code doesn't use a world's files directly. A few old links still do; they're listed in `tests/layout-known.txt`. That list may only get shorter.
3. Addresses don't change. `#/m/<slug>` is on printed minis.

`node tests/test_layout.mjs` checks all three, and that no link between files is broken. `node tests/run.mjs` runs every test at once.

## Each game in its own folders (the owner's permanent rule)

Several agents may be building different games in this checkout at once. These rules keep them out of each other's way.
`<id>` is the game's name for its folder, `<at>` its two or three letters for addresses and style names.

**Everything of a game goes in its own folders:**

| What | Where |
|---|---|
| Code, styles, our own pictures | `docs/worlds/<id>/` |
| Books, notes, plan, scripts, pictures from the books, and the packs ready to send | `personal/books/<id>/` (packs in its `pack/`) |
| Tests | `tests/test_<id>.mjs`, `tests/test_<at>_*.mjs` |
| Throwaway files | your own scratch folder, never the repo |

- Nothing of any game lies loose in `personal/`. Only what every game uses is there: `load_pack.mjs`, `lib/` (reads PDFs), `backups/` (the online database), `work/log.json`. (Astroprisma's packs are still there from before this rule. Leave them.)
- D&D is in `personal/books/dnd/` since 2026-12-25: the PDFs and what was read from them in its `books/`, then `campaigns/`, `templates/`, `dm/`, `items/`, `pack/`, its packs and its scripts.
- Don't change, move, tidy or delete another game's files, also not to fix something. Tell the owner instead.
- Need something another game has? Make your own in your folder. Don't link to theirs.

**Shared files.** A new game may only add its own entry to these:

- `docs/js/shelf/books.js`: its book, its genre and its word for campaigns.
- `docs/js/shared/savedrules.js`: how two people's changes to one saved thing go together.
- `cloud/worker.js` and `cloud/test_cloud.mjs`: its name in `GAMES`, and a try of it.
- This file and `PROJECT-NOTES.md`: its column and its decisions.
- `systems/`: the guide (`systems/README.md`) and its starters. Every chat may add to it without asking (the owner, 2026-12-28): its systems, better versions, example tutorials.

Read the file again right before you change it, change only your own lines, and commit those straight away.
Anything more in shared code (`docs/js/`, `docs/index.html`, `docs/css/`, `cloud/`, `tools/`, the other tests) changes every game: ask the owner first.

**One checkout, several agents:**

- `git status` shows other agents' unfinished work. Leave it. Stage your own files by name, never `git add -A`, `git add .` or `git commit -a`.
- No `git stash`, `reset --hard`, `checkout` or `restore` of files that aren't yours, and no switching branch: it changes the files under everybody.
- Use your own port numbers for test servers, and stop only the programs you started.
- A test that fails because of another game's half-made files isn't yours to fix. Say so, and check that your own tests pass.
- Putting the server or the site online sends everyone's shared code. First look that `git diff` shows no unfinished change of somebody else in `cloud/`.

## Which game is what

`docs/js/shelf/books.js` is the one list of games. Today:

| | D&D | Astroprisma | Teens in Space | Call of Cthulhu | Cyberpunk RED | Lancer | A new game |
|---|---|---|---|---|---|---|---|
| id (folder, packs, server) | `dnd` | `astroprisma` | `teensinspace` | `cthulhu` | `cyberpunkred` | `lancer` | `<id>` |
| Code | `docs/worlds/dnd/` | `docs/worlds/astroprisma/` | `docs/worlds/teensinspace/` | `docs/worlds/cthulhu/` | `docs/worlds/cyberpunkred/` | `docs/worlds/lancer/` | `docs/worlds/<id>/` |
| Addresses | no prefix (`#/m/...` is on printed minis) | `#/ap/...` | `#/ts/...` | `#/coc/...` | `#/cpr/...` | `#/ln/...` | `#/<at>/...` |
| Style names | none of its own | `ap-` | `ts-` | `coc-` | `cpr-` | `ln-` | `<at>-` |
| Tests | the rest of `tests/` | `test_astroprisma.mjs`, `test_ap_*.mjs` | `test_teensinspace.mjs`, `test_ts_*.mjs` | `test_cthulhu.mjs` | `test_cyberpunkred.mjs`, `test_cpr_*.mjs` | `test_ln_*.mjs` | `test_<id>.mjs`, `test_<at>_*.mjs` |
| Private sources | `personal/books/dnd/` | `personal/books/astroprisma/` | `personal/books/teensinspace/` | `personal/books/cthulhu/` | `personal/books/cyberpunkred/` | `personal/books/lancer/` | `personal/books/<id>/` |
| Private packs ready to send | `personal/books/dnd/*.pack.json`, `personal/books/dnd/dm/` | `personal/astroprisma-*.pack.json` | `personal/books/teensinspace/pack/teensinspace-*.pack.json` | `personal/books/cthulhu/pack/cthulhu-*.pack.json`, hidden ones `dm-cthulhu-*.pack.json` | `personal/books/cyberpunkred/pack/cyberpunkred-*.pack.json` | `personal/books/lancer/pack/lancer-*.pack.json`, hidden ones `dm-lancer-*.pack.json` | `personal/books/<id>/pack/<id>-*.pack.json` |
| Packs online | any id that doesn't start with `game-` | `game-astroprisma-<book>` | `game-teensinspace-<book>` | `game-cthulhu-<book>-<part>`, hidden ones `dm-cthulhu-<story>-<part>` | `game-cyberpunkred-<book>-<part>` | `game-lancer-<book>-<part>`, hidden ones `dm-lancer-<adventure>-<part>` | `game-<id>-<book>` |

Anything without a game's name on it is D&D's or shared, because D&D was here first. Everything of a newer game carries its name.
`docs/js/story/` sounds shared, but it is still D&D's campaign tool in practice (see `tests/layout-known.txt`). Astroprisma has its own voyages instead. Teens in Space has its own storyboard, made from D&D's.

## Adding a new game system

**First read `WORLD-BOOK-RULES.md`**, the owner's rules: the four steps of making a World Book, what to leave out, and who may see it. The steps below are how to do that in the code.

Astroprisma is the worked example: when a step is unclear, look at how it does it. Keep to "Each game in its own folders" above all the way.

**Before building.** Ask the owner, and wait for their go: which books, who may see it, how it's played (with a game master, solo, both),
what the main screen is, what art may be used. Read the books first and put notes in our own words, a plan and the owner's decisions in
`personal/books/<id>/`. The first file in that folder is its own `FIX-FIRST.md` (copy `.claude/skills/new-world-book/FIX-FIRST.md`). Back up the online database and set a git tag `before-<id>`.

**What to build it from:** `systems/README.md`, the guide to every system the games already have, with a starting set for each kind of game. Choose from it with the owner before writing code.

**What it looks like:** the `book-style` skill (`.claude/skills/book-style/SKILL.md`) reads the book's own look and turns it into the theme. The owner picks from 3 mock-ups first, and the chosen one gets a dark mode.

**1. Names.** Pick two and never change them, because saved things and links use them:
- `<id>`: the full name, **lower-case letters and digits only, no hyphen**. The server reads a pack's game from `game-<id>-...` up to the next hyphen.
- `<at>`: two or three letters for addresses and style names, not used by another game or by a D&D page (`m`, `items`, `spells`...).

**2. The world.** Copy `_template/` to `docs/worlds/<id>/`. It's a small blank book that works. Change the id and name in `world.js`, `xx` to your `<at>` in `pages.js` and `xx.css`, and then replace it piece by piece.
- `world.js`: `world.id` is the folder's name. Every JSON file in the folder must be listed in `DATA`. Content from bought books is never there, so `DATA` may be empty.
- `pages.js` gives: `nav`, `open`, `prepare`, `show`, `sectionOf`, `campaigns`, `choose`. Keep `const PAGES = {` with one page per line, indented by two spaces: `tests/test_shelf.mjs` reads it.
- Folders: use the names in the table above for what the game has. A small world can keep its files flat, as Astroprisma does, with one subject per file.
- Styles: files in the world's own folder, added by `open()`. Page-wide rules start with `body[data-book="<id>"]`, all other names with `<at>-`.

**3. The shelf.** In `books.js`, turn one `{ dark: true }` into a book: `id`, `name`, `genre` (its heading on the pages with every campaign and character), `sheets` (its list of characters; a sheet opens at `<sheets>/<id>`), `says` (what to say about a character), `cover`, `trim`, `back`, `about`, `at`, `enter`, `story`, `locked: true`, `world`, `art`.
Every game but D&D must be locked (the test checks). `art` is our own drawing. A bought cover comes through `coverPic`, from a private pack.
If its campaigns have another name ("voyages"), that word is in `wordOf()` in `books.js`.

**4. The server.** Add `<id>` to `GAMES` in `cloud/worker.js`, and try it in `cloud/test_cloud.mjs`. Without this nobody but the DM gets its packs.
Putting the server online (`npx wrangler deploy` from `cloud/`) needs the owner's OK.

**5. The content.** One pack per book, so a book can be added, replaced or taken away by itself:
- `{ format: 'world-book-pack', game: '<id>', name, book: { id, name, short, n }, ...lists }`. The core book is `id: 'core'`, expansions are numbered with `n`.
- Every entry has an `id` (lower-case, hyphens between words) and the `page` it's on. Text is in our own words, as long and as deep as the book's (`WORLD-BOOK-RULES.md`, Rule 1); numbers are exact. Pictures use `pic`.
- Write the game's own shape down in `personal/books/<id>/pack/SCHEMA.md` before filling it. Astroprisma's is the example, and its `merge.py` checks every link.
- Where the book is unclear: a `house` entry that says what the book says, what we use and why. Nothing else is invented.
- Expansions: a new pack, no new code. The same `id` replaces a core entry; a table with `add: true` adds rows (`build()` in Astroprisma's `data.js`).
- Bought, fan-made (`community: true` on its `book`, with the maker's name, only if its licence allows it) and the owner's own content are never mixed in one pack.
- Up to 2,000,000 bytes a pack; split a bigger one with `part`. Send it with `node personal/load_pack.mjs books/<id>/pack/<id>-<book>.pack.json game-<id>-<book>`.

**6. What people save.** Always marked with the game, or it turns up in another one:
- Characters: `cloud.put(id, { game: '<id>', character })`. D&D's lists leave out everything that has a `game`.
- Everything else (campaigns, journals, notes): kind `a`, with `g: '<id>'` and `t` for what it is. The server refuses it from players who don't have the game.

**Battle maps.** The map builder is in every book's menu by itself. The campaign needs a "Saved maps" page for whoever runs it (the blank book has one). All the steps: "Maps from the map builder" in `systems/story.md`.

**7. Signing in and access** are shared and stay in D&D's world for now: the shelf always asks `BOOKS[0]`. A new game doesn't make its own.

**8. Check.** Write `tests/test_<id>.mjs` with made-up content only, never text from the books. `node tests/test_layout.mjs`, then `node tests/run.mjs` until it says ALL GOOD.
Look at every page on a computer and at phone width, as a player with the game, a player without it, and signed out. `tools/site/pages.mjs` only knows D&D's pages so far.

**9. Write it down.** Add the game's column to "Which game is what" above, its decisions to `PROJECT-NOTES.md`, and its systems to the guide (`systems/README.md`, "Keeping it up to date"), its character builder included.

### What still expects D&D
- `tests/layout-known.txt` lists each link from shared code into D&D. A game that wants the campaign tools in `docs/js/story/` needs those cut first; otherwise it makes its own, as Astroprisma did.
- `docs/js/shared/world.js` always picks D&D, so a new game imports its own `world.js` or `data.js`, never this one.
- Creature art, minis and `wb.py` are for D&D creatures only.

## Not here

Content from bought books is private: it stays on the owner's computer and in the online database, never in this repo. The tools that work with those books hold no content and are in `tools/books/`.
