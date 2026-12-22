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

`docs/js/app.js` only shows the shelf, or opens a book and turns its pages. `#/` is the shelf, `#/cover` the D&D book's cover.

## Three rules

1. A world never uses another world's files.
2. Shared code doesn't use a world's files directly. A few old links still do; they're listed in `tests/layout-known.txt`. That list may only get shorter.
3. Addresses don't change. `#/m/<slug>` is on printed minis.

`node tests/test_layout.mjs` checks all three, and that no link between files is broken. `node tests/run.mjs` runs every test at once.

## A new game's world

1. Copy `_template/` to `docs/worlds/<id>/` and fill in `world.js`.
2. Make only the folders the game needs, with the names above, so everybody knows where to look. A game without spells has no `spells/`.
3. Add its pages in `pages.js`.
4. Give it a place in `docs/js/shelf/books.js`: turn one of the dark books into a real one, and let `bookOf` tell which addresses are its own. `docs/js/shared/world.js` still always picks D&D; that has to follow the open book. `pages.js` must also give the shelf `signIn`, `signOut`, `campaigns`, `choose` and `putIn`, as D&D's does.
5. The links in `tests/layout-known.txt` show which shared parts still expect D&D. Move those into the world as the new game needs them.

Astroprisma (`astroprisma/`) is the worked example of a second game: its shelf entry has `at: 'ap'` (its addresses are `#/ap/...`),
`locked: true` (the DM opens it per player) and `world`, and its `pages.js` gives `nav` (its own menu), `open`, `prepare`, `show`,
`sectionOf`, `campaigns` and `choose`. Its content arrives as private packs with `game: 'astroprisma'`, merged in `data.js`.

## Not here

Content from bought books is private: it stays on the owner's computer and in the online database, never in this repo. The tools that work with those books hold no content and are in `tools/books/`.
