---
name: book-style
description: Reads the look of one of the owner's game books (lettering, colours, art, shapes, era) and turns it into the theme of that game's World Book. Use it when making a new World Book, giving a game its look, choosing fonts or colours for a game, redesigning or restyling a game's pages, making look mock-ups, or when the owner says a game looks plain, generic or too much like another one.
---

# From a book's look to a World Book's look

Every game on the shelf must be recognisable from one screenshot. The usual failure is taking another game's
style file and changing the colours: same rounded cards, same device font, new accent. This skill prevents that.

It works together with two installed skills. Load them when you get to the step that names them:

- `frontend-design`: how to choose a direction that belongs to this subject.
- `impeccable`: playbooks for improving a page that exists (`typeset`, `layout`, `bolder`, `polish`, `critique`), and a checker.

If they aren't installed, go on without them. This file is enough.

## 1. Whose word counts

1. What the owner said about the look. It beats the book. Known so far:
   - **Astroprisma: retrofuturistic.** Old tech imagined as the future.
   - **Teens in Space: fully futuristic.** It doesn't have to match the book, whose pages are mostly plain white with great art.
   - **Call of Cthulhu: two looks.** "Unravelling" (dark, full-page painting, one lamp colour) for the front page and scenes; "case file" (manila folder, typed forms, cork and red string) for the detective board and investigators, keeping the investigator page's layout.
   - **Cyberpunk RED: "through your eyes"** (2026-12-29, replaces the rainy neon of 2026-12-25): the menus of the video game Cyberpunk 2077 as the example. Red is the machine, cyan is yours, gold is money and the main job; night and day version. `personal/books/cyberpunkred/STYLE.md`.
   - **Lancer: "the burning horizon"** (2026-12-29): neo sci-fi, military, grim. Machines in their own colors, backlit by a sky on fire; every menu has its own sky color, a mech's page its maker's. `personal/books/lancer/STYLE.md`.
2. The book: its art first, then its lettering, shapes and colours.
3. Your own taste, for what is left.

A game without a line above: propose one in a sentence ("1920s case file", "fully futuristic") and ask the owner.

## 2. Read the book

```
python .claude/skills/book-style/scripts/look.py personal/books/<id>/<book>.pdf personal/books/<id>/style
```

It takes under half a minute. Then **look** at `pages-1.jpg` and the rest, and open 5 to 10 pictures in `art/`. `look.md` has the numbers.
The numbers say how much; only looking says what matters. A mostly white book can have its whole character in twelve paintings.
For a scan, `look.md` has no fonts: name the kind of lettering from the pages. For expansions, run it on each: they often have a colour of their own.

## 3. Write `personal/books/<id>/STYLE.md`

One page, in your own words:

- **In one sentence**: era, mood, and what it must not be mistaken for (name the nearest other game on the shelf).
- **What the book does**: lettering, shapes, how pictures are framed, what colours mean something (a faction, a chapter, a kind of item).
- **The one memorable thing**: a single idea the whole theme is built round. Everything else stays quiet.
- **Colours**: 4 to 6 named hex values taken from the art or shapes, with the job of each.
- **Letters**: open-licence fonts and their jobs.
- **Shapes and motion**: corners, frames, lines, what moves and why.
- **Never**: what would make it generic, or like another game.

## 4. Rules that hold for every game

- **Fonts:** the owner allows any font (`WORLD-BOOK-RULES.md`, 2026-12-28). An open one (OFL) with the same character is the simplest: put the
  `.woff2` in the game's own folder, load it from there (not from Google), and name it on the game's credits. The book's own font files never
  go in `docs/` (this repo is public), only in the game's private packs, with an open font as the fallback. At most two families.
- **Art:** pictures from a bought book go only in that game's private packs, never in `docs/` (this repo is public). Every page must
  also look right without any pack. Don't trace the book's logo or cover for the public drawn cover.
- **Folders:** everything in `docs/worlds/<id>/` with the game's own prefix. Read "Theming a whole book" in `systems/maps-and-look.md`.
- **Reading comes first** where people read or play for hours: big lettering and strong art on covers and headings, calm surfaces under text.
- The structure has to change too, not only the colours: how stats are shown, how lists look, how a page opens.
- Let shapes carry facts where they can (a bigger die looks bigger, a hot ship looks hot).

## 5. Show, then build

1. Make 3 mock-ups that differ in **idea**, not colour: one file, real pages (cover, a character sheet, the storyboard or map), real
   content from the pack, computer and phone. Private, in `personal/books/<id>/looks/`. Load `frontend-design` first.
2. The owner picks. Don't restyle the site before that.
3. Build it in the game's own style files, with a dark mode of the chosen look ("Dark mode for one game" in `systems/maps-and-look.md`). Then load `impeccable` for `typeset`, `layout` and `polish` on one page at a time.

## 6. Check

- Look at real screenshots at 1440 and 390 wide (`tools/site/browser.mjs`: `size`, `phone`, `shot`). Nothing sideways, nothing cut off.
- Text at least 4.5:1 on what is really behind it, also over pictures. Every control has a visible focus ring. `prefers-reduced-motion` stops all movement.
- Put a screenshot beside another game's. If only the colours differ, go back to step 3.
- The checker, on the files you changed. It finds real faults and also taste; the owner's direction wins over its taste:

```
IMPECCABLE_NO_TELEMETRY=1 DO_NOT_TRACK=1 sh ~/.claude/skills/impeccable/scripts/impeccable detect --json <files>
```

- The game's own tests, `node tests/test_layout.mjs` and `node tests/test_systems.mjs`.

**Impeccable in this repo:** always set those two variables. Don't use its `concept-seed`, `build-phase` or sign-in (they talk to its
makers' server), don't switch on its hook (other agents work in this checkout), and don't let `init` or `document` write `PRODUCT.md`
or `DESIGN.md` in the root: the root belongs to every game. `STYLE.md` does that job, per game.

## 7. Afterwards

Update the owner's line in step 1 when they decide something, the game's `STYLE.md`, and "Theming a whole book" in
`systems/maps-and-look.md` if there is a new trick worth copying.
