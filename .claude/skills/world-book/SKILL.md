---
name: world-book
description: Maintain The World Book, a GitHub Pages site of SRD creature stat blocks where every creature can have a printable two-sided pixel-art standee mini (Bambu P1S, 0.2 mm nozzle, 4-slot AMS). Use this whenever the user wants to add or fix mini art for a monster or NPC, turn a ChatGPT or other pixel-art image into a mini, get the art prompt for a creature, see which creatures still need art, import or re-match Dungeon Crawl tiles, change themes, outline colour, layer heights, pole or base sizes, or change anything on the World Book website, even if they just say "make a mini for the owlbear" or "here's the goblin art".
---

# The World Book

A static site in `docs/` (served by GitHub Pages from `main` /docs) plus the Python art pipeline in
`scripts/`. The site renders stat blocks and builds the print files in the browser; the pipeline's only
job is to turn source art into **templates**: grids where every pixel is `O` (outline/black), `D`, `M`,
`L` (dark, mid, light tone) or `.` (empty).

## Use

Personal and non-commercial: minis are printed for the user's own games and the site is free and public.
No commercial use is planned, so tools and models with non-commercial licences (e.g. FLUX.1-dev) are fine.
Still credit every art source on the site.

## More than one game

The site holds several games, each in `docs/worlds/<id>/`. This skill is about D&D's World Book and the shared parts. Which game is
what, and how to add a new game system: `docs/worlds/README.md`.

## The physical spec (agreed with the user, don't drift from it)

- 32 px = 1 inch, 0.79375 mm per pixel, for every mini. Max art width by size: Medium 32 px (1"),
  Large 64 (2"), Huge 96 (3"), Gargantuan 128 (4"). Tiny and Small use the same pixel size and the same
  32 x 32 box as Medium and sit on 1" bases, but new art for them aims shorter than the box (the user's
  rule: a cat or goblin shouldn't stand as tall as a PC): about 20 px tall for Tiny, 26 for Small, against
  ~31 for Medium (`GEN_WIDTH` / `GEN_HEIGHT` in `wb_common.py` and `docs/worlds/dnd/monsters/sizes.js`). Over-wide art is
  flagged, never shrunk.
- 4 colours: the outline colour plus 3 tones. Near-black pixels anywhere in the art are printed in the
  outline colour (black works as a 4th colour); Dungeon Crawl drop shadows are kept.
- Each half prints face up: outline layer 0–2 mm (whole silhouette + pole), dark 2–3 mm (D, M and L
  pixels), mid 3–4 mm (M and L), light 4–5 mm (L). Darkest lowest, lightest on top: a stepped pyramid
  with no overhangs and three filament swaps. Two halves glue flat-to-flat: 10 mm thick.
- The back half is the mirror of the front unless drawn back art exists.
- The stand is post-processing, never part of the art (the user's rule): every mini stands on a solid
  outline-colour bar 2 mm tall and as wide as the model, directly under its lowest pixels, and the pole
  (6 mm wide, 4 mm deep when glued, 8 mm tall) hangs from the bar's dead centre, so every mini's pole
  lines up for storage. The bar and pole are geometry added by the site (`BAR`, `POLE` in
  `docs/js/minis/mini.js`; `halfParts` in `docs/js/minis/threemf.js`). The only pixel step is `template.with_stand`,
  run by `wb.py build`: any piece of art that doesn't reach the bottom row (a flying creature above its
  shadow) gets a 4-px outline-colour stem down to what's below it, and minis that barely touch the bar
  are strengthened so they can't snap off the base: if fewer than 6 px (or W // 8 on wide minis) touch
  it, columns ending within 2 tile pixels of the bottom are extended down onto it, then wedge-shaped
  black feet grow from the contact points; and if the art within 12 mm of the bar is ever thinner than
  4 px, a black support column fills from the bar up past that neck. Constants are at the top of
  `with_stand`; `art/review/stand-contact.png` shows before/after for the worst cases.
  By the user's choice, enlarged Dungeon Crawl tiles (Large and up) skip this strengthening (they still
  get the bar, centred pole and stems) until ChatGPT redraws them and the final pixels are known. `art/templates/` hold the creature
  only, and the image prompt asks for no ground line, bar, base or platform. The user designs the bases
  (8 mm tall, with a slot for the pole; a pinch-to-release mechanism is planned); do not generate bases.
- Themes map their 3 colours to D/M/L by lightness. The outline colour is a separate setting, for
  planning only (the user can change filaments in Bambu Studio).

The numbers live in two places that must agree: `scripts/wb_common.py` (Python) and `docs/js/minis/mini.js`
(site + exporter). Change both, then run the tests.

## Adding art for a creature

1. `python3 .claude/skills/world-book/scripts/wb.py status --missing` lists creatures without art.
2. `wb.py prompt "Owlbear"` prints the ChatGPT prompts (front, and optional back). The same prompt is
   on each creature's page on the site. Add `--desc "..."` for a specific look. All generated art
   should match the Dungeon Crawl Stone Soup tile style the existing minis use (chunky pixels, bold
   black outlines, top-left shading), as an original design, with bright, clearly lit colours and black
   only for the outline and small details (every near-black pixel prints in the outline colour, so dark
   art turns into a silhouette), and no drop shadow (the stand bar replaces it).
   The prompt text exists twice, `cmd_prompt` in `wb.py` and `artPrompt()` in `docs/worlds/dnd/monsters/page.js`:
   change both together.
3. When the user provides the image(s), ingest them:
   `wb.py ingest --name "Owlbear" --front owlbear.png [--back owlbear_back.png] [--credit "..."]`
   It detects the AI image's pixel grid, removes the background, recognises or adds the outline,
   reduces everything else to 3 tones and rebuilds `docs/worlds/dnd/monsters/art.json` (which adds the stand).
4. **Look at `art/review/<slug>.png`** (Read the image) before calling it done. Check the printed
   report: width within the size's limit, `pieces` = 1, 3 tones, sensible outline note. If the grid
   was misread (art looks blocky or doubled), compare `art/review/<slug>_grid.png` and re-run with
   `--cells-wide N` (the intended pixel width) or `--cell PX`. If the art itself breaks the rules
   (floating bits, too wide, many colours), tell the user what to ask ChatGPT for instead of forcing it.
5. Show the user the review image, then commit and push (see below).

Art the user supplies is theirs; art from elsewhere needs a licence that allows reuse and a `--credit`.
Never scrape art from sites that sell minis or from artists who haven't licensed it.

## Redrawing enlarged tiles (Large and up)

Dungeon Crawl tiles are 32 px, so Large/Huge/Gargantuan tile minis are enlarged 2–4× and look chunky.
The user wants these redrawn by ChatGPT from the original tile at full resolution. `wb.py build` puts an
8× reference of each such tile in `docs/worlds/dnd/monsters/ref/<slug>.png`; `wb.py prompt "Ogre" --redraw` (and the
"Redraw at full detail" box on the creature page) gives the prompt to use with it. Ingesting the result
replaces the tile mini and credits it as redrawn from the tile.

## The art queue (Codex / ChatGPT desktop doing art in bulk)

The user runs Codex (or ChatGPT desktop) in their local clone and has it make art from a queue; the
instructions it follows are in `AGENTS.md` at the repo root, so keep that file in step with this one.

- `wb.py queue` writes `art/queue.md` and `art/queue.json`: every creature with no art (new) or with an
  enlarged tile (redraw), new Tiny/Small/Medium first by CR, then new Large+, then redraws. Each entry has
  the exact prompt (from `art_prompt`, plus any rejection notes from `art/feedback.json`), the save path
  `art/inbox/<slug>.png` and, for redraws, the reference `docs/worlds/dnd/monsters/ref/<slug>.png`.
- `wb.py inbox` converts everything in `art/inbox/` (names are slugified, `_back` marks a back view) into
  `art/pending/<slug>.json` plus a review picture `art/pending/<slug>.png` (drawn image | new mini in
  the default theme | current mini), writes `art/review/PENDING.md` and refreshes the queue. Pending minis
  are not on the site: `wb.py build` only reads `art/templates/`.
- `wb.py approve <slugs> | --all [--except ...]` moves them into `art/templates/` and rebuilds;
  `wb.py reject <slug> --note "..."` moves the image to `art/rejected/` (gitignored) and adds the note to
  that creature's next prompt.
- Research: before drawing a creature with no saved description, the agent studies its stat block and
  how it's usually depicted (folklore, wikis, a range of art), then saves 1 to 3 sentences in its own
  words with `wb.py describe "<Name>" "<text>"` (`art/descriptions.json`). `art_prompt` adds it as a
  "What it looks like" line; `wb.py build` copies the file to `docs/worlds/dnd/monsters/descriptions.json` so the
  site's prompt matches (`artPrompt` in `docs/worlds/dnd/monsters/page.js`). Descriptions name features, never a specific
  artwork, and at most 3 colours besides black. Found images are never used as image input.
  Tiny, Small and Medium creatures get no weapons or held items (they garble at 32 px; the local prompt
  also says "Empty hands" for them): tell variants apart by armour, headgear, colours and pose. Large
  and up can hold weapons (owner, 2026-12-15).
- The queue (`artqueue.work_items`) has three kinds: `new` (no art), `redraw` (an enlarged Dungeon Crawl tile)
  and `reskin` (a Dungeon Crawl tile several creatures share, so each gets its own art). `TWINS` lists the
  same creature under its SRD 5.1 and 5.2 names: only one is drawn, and approving it gives the twin the same
  mini (`share_twins`).
- Only the user approves. If they tell you which ones they liked, run approve/reject for them, then
  commit and push. The code is `scripts/artqueue.py`.

## Local generation (ComfyUI on the user's PC)

The owner's decision (2026-12-14): all art for this project is generated locally. The ChatGPT/Codex
paths (`wb.py prompt`, `artPrompt()` on the site, the queue workflow in `AGENTS.md`) stay as they are,
but don't spend effort extending them or keeping them in exact step; improve `gen.py` instead.

The user has an RTX 5070 Ti and can run the queue overnight for free: `wb.py generate` (`scripts/gen.py`)
talks to ComfyUI's HTTP API (auto-detects 127.0.0.1:8188 or :8000), builds a Flux (FLUX.1-dev fp8 +
Modern Pixel art LoRA, trigger `umempart`) or SDXL (Pixel Art XL) workflow, makes N candidates per
creature (redraws of enlarged tiles and reskins are drawn fresh from their description since 2026-12-15:
img2img from the `docs/worlds/dnd/monsters/ref` tile only copied the tile; `"redraw_from_tile": true` in a profile turns it
back on), scores each by converting it like the
inbox does, puts the best in `art/inbox/` with a `.meta.json` (source kind `local`, credit) and the rest
in `art/candidates/<slug>/` (gitignored), then runs the inbox step. Review pictures show the other
tries; `wb.py pick <slug> <n>` swaps one in. Settings: `art/generator.json`. User guide:
`LOCAL-GENERATION.md`; PC setup: `PC-SETUP.md`; one-click run: `overnight.bat`. `wb.py genconfig`
changes settings (`--comfyui-dir` lets generate start ComfyUI itself; it also keeps Windows awake).
The project plan is `GAME-PLAN.md`: keep it current. Test: `python3 tests/test_generate.py` (fake ComfyUI).

**Chunks and the review page (how the owner reviews, since 2026-12-14).** `overnight.bat` runs
`wb.py generate --chunk 25` (`scripts/chunks.py`): 25 creatures at a time, 4 tries each. A chunk being drawn
writes only `art/candidates/`; when all of it is drawn, its picks are copied to the inbox and converted
(`art/pending/`) and it becomes *ready*. After that the generator never touches it again. The owner rates
ready chunks on the review page (`review.bat` = `wb.py review`, `scripts/review.py` + `review_page.html`,
127.0.0.1:8790, this PC only): number keys keep a try (4 or 8 tries; `--candidates 8` for 8), R asks for a redraw with a note (into
`art/feedback.json`, then into the local prompt via `gen.diffusion_prompt(fixes=...)`), hovering a try shows
it big next to the original image. Publish works only once every creature in the chunk is rated: it swaps
in the chosen tries, approves, rejects the redraws, adds them to `art/chunks/redraws.json` (they're added
at the end of the chunk being drawn, or the next one), commits only those files and pushes. The
generator's convert step and publishing both hold `chunks.art_lock()` (an OS file lock in
`art/chunks/.lock`). Chunk state is `art/chunks/chunk-NNN.json` (gitignored); a stopped run carries on
with its unfinished chunk. `wb.py review --demo` shows the page on old tries and saves nothing.
Test: `python3 tests/test_chunks.py`. Never publish or approve for the owner.

The inbox conversion re-reads an image to fill the creature's target box (at most `GEN_WIDTH` wide,
about `GEN_HEIGHT` tall, keeping its proportions) when the image's own pixel grid gives art that's too
wide, more than 20% too tall, much too small or uncertain (`artqueue._convert`). When `generate` picks
the best try, tries that are more than half outline colour lose points (`BLACK_SOFT`), and the review
flags any mini over 65% (`BLACK_FLAG`); typical minis are about 40%. Image models paint a cast shadow
under the feet in a darker shade of the magenta even when told not to; `pixelate.key_shadow` removes
solid darker-key patches connected to the background, so it doesn't become a ground slab.

## Identical minis

Several creatures can share one tile (all goblins, same-colour dragons of one age...), so they print as
the same mini. `wb.py build` lists them in `art/review/identical-minis.md`, and the site says "Same mini
as ..." on their pages and "shared mini" in lists. Giving one its own art breaks it out of the group.

## Dungeon Crawl tiles

The 201 current tile minis come from the CC0 export of `crawl/tiles` (`releases/Nov-2015/mon`, which
leaves out every tile with unclear licensing). To refresh or add matches:

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/crawl/tiles /tmp/crawl-tiles
git -C /tmp/crawl-tiles sparse-checkout set releases/Nov-2015/mon
python3 .claude/skills/world-book/scripts/wb.py dcss --tiles /tmp/crawl-tiles/releases/Nov-2015/mon
```

Matching is exact name or a hand-picked entry in `ALIASES_BY_NAME` in `scripts/dcss.py`, chosen by
shape (themes recolour everything, so source colours don't matter). Fuzzy name matches are only
listed in `art/review/dcss-matches.md` for a human to approve. Look at `art/review/dcss-imported.png`
after a run. `dcss` never overwrites art that came from another source unless `--force`.

## Rules data

`docs/worlds/dnd/monsters/creatures.json` comes from 5e-bits/5e-database (SRD 5.2 first, plus SRD 5.1 creatures not in
5.2). Rebuild with:
`git clone --depth 1 https://github.com/5e-bits/5e-database /tmp/5e-db && python3 .claude/skills/world-book/scripts/build_data.py /tmp/5e-db`.
Slugs are the creatures' permanent addresses (`#/m/<slug>`), and NFC tags in printed minis point at them:
never rename a slug.

## The site

- Creature pages, theme cards and Settings show the mini head-on; only the print page shows it in 3D.
- Where everything is: `docs/worlds/README.md`. Run all tests with `node tests/run.mjs` (or `node tests/run.mjs story layout` for some).
- Working from the owner's books, and making campaigns or templates from them: `tools/books/README.md`. Always use those tools and that order of work.
- `docs/js/app.js` turns pages, `docs/worlds/dnd/pages.js` says which page is which, `statblock.js` stat blocks, `mini.js` the layer model and previews,
  `threemf.js` + `zip.js` the in-browser 3MF/STL export, `themes.js` theme storage, `css/app.css`.
- Built-in themes: `docs/js/minis/themes.json`. User themes live in their browser and in the
  `world-book-themes.json` file they save and load from the Themes page.
- The 3MF holds one object per half, one part per colour, parts set to extruders 1–4 via
  `Metadata/model_settings.config` (Bambu Studio's format, checked against its loader source).
  PrusaSlicer's CLI splits such parts into separate objects, so it can't verify part handling.
- Players, Spells, the library and Story need a code: `gate()` in `players.js`. Creatures stay open to everyone.
- Story, My book and settings are all saved as items. `savedrules.js` says what an item is, tidies it and decides who may see it (`viewFor()`); the site and
  the Worker both use it, so change it there only, and redeploy the Worker when you do. `saved.js` keeps items in the browser, in step with the server, with undo.
  `story.js` is the page, `storycore.js` what the views share, `storymap.js` the map, `storyboard.js` the cork boards, `journal.js` the list, `textlinks.js` the name links,
  `storyexample.js` the example, `music.js` the players, `ui.js` menus and dialogs. `shops.js` is shops, picking items and sending them (an item of kind `i`, a parcel), `bag.js` a character's inventory, which takes parcels in (`ch.bag`, `ch.got`, `ch.coins`; `bagPiece` in `rules.js` works out what a weapon or armour is; test: `tests/test_shops.mjs`). `marks.js` is bookmarks, `mine.js` My book, `prefs.js` the settings that follow a code.
  Styles are in `css/story.css`. Tests: `tests/test_story.mjs` and `cloud/test_cloud.mjs`. `node --check` misses mistakes in these files; use `node --input-type=module --check < file`.
- `docs/worlds/dnd/monsters/doubles.json` ({old slug: new slug}) holds creatures the rules have twice. The site lists only the new one, and the queue and chunks skip the old one. Never delete the old entry from the data.
- Painted shadows are removed by `key_shadow()` in `pixelate.py`. `ground_only()` keeps dark red and purple bodies that are nearly the background colour; `bg_mode="all-shadow"` (or `bg_modes` in a creature's `picked.json`) gives the old behaviour for one try.
- The Grand Library (`docs/worlds/dnd/library/`, signed in only): `library.js` the building, the search and an opened rack; `spellbooks.js` (`SCHOOLS` holds each shelf's symbol, text and the rule for shelves that aren't schools) and `featbooks.js` (`volume()` says which book a feat is in); `bookcraft.js` what every book shares (`cover()`, the `lv` classes in `app.css`, turning pages); `racks.js` which furniture an item is kept on (`rackOf()`, by what the thing is, first match wins); `furniture.js` the drawings. A new kind of furniture: a line in `ROOMS`, a rule in `rackOf()`, a drawing with the same id; `tests/test_library.mjs` checks all three. What only the campaigns hide goes behind the DM's door and nowhere else, not even in the search; players get `guard.js` instead (a door that shouts `LINES`), which must never say what or how much is inside.
- The player view (`docs/js/shared/view.js`, `cloud.viewAs()`, `playerView()` in the Worker): in it the site's `localStorage` is the tab's `sessionStorage`, IndexedDB isn't used, and every request has `?as=<player>`, which the Worker only allows the DM, and only to read. New code needs nothing for it as long as it asks `cloud.who()` who's there and saves through `cloud` or `book`. `spells.js` `finder()` is the search on the Spells page, and `spellfacts.js` works out what it searches by (tested by `tests/test_spells.mjs`; a pack spell can set `aim` to say who it hits).
- Every spell is drawn by `spellText(s)` in `builder.js` (facts panel, text, higher slots, then `spellCreature(s.block)` from `spellblock.js`). `build_players.py` takes the words from Open5e's SRD 5.2
  chapter and the `block` of Animate Objects, Find Steed, Giant Insect and Summon Dragon from its stat blocks. `tests/test_spells.mjs` fails on stray marks and walls of text.
- Old Arcana (`oldArcana()` in `library/spellbooks.js`) reads `docs/worlds/dnd/spells/oldspells.json`: 2014 versions from SRD 5.1, made by `build_oldspells.py <5e-database clone>` from
  `old-spells.txt` (one line a spell that changed, with what's different in our own words). Don't edit the JSON by hand. Packs can add more in `old`. They're kept apart from `R.spells`, so they can't be picked for a character.
- Spells (`docs/worlds/dnd/spells/spells.js`) lists every spell the rules know, with filters and a page each (`#/spells/<name>`); signed in, shared pack spells too.
- Players is the character builder, levels 1 to 20. `docs/worlds/dnd/characters/rules.js` holds the rules (no page code), `builder.js` the steps, `sheet.js` the sheet
  and mini page, `look.js` the Look up page, `browse.js` the Feats and Items pages (their filters and sorts are the `KIND` table; `itemfacts.js` reads kind, rarity, what it does and so on from the text; `R.resolve(ch).featCan(f)` says whether a character can take a feat), `trees.js` skill trees and the button that opens a person's own PDF at a page, `players.js` storage, `packs.js` private content packs (it cleans every pack and tries its classes before use). Added classes, subclasses and
  feats change the sheet through `mech` blocks: see `tidyMech` in `packs.js`, and `apply` in `rules.js`. `share.js` makes the character codes: codes people already have must keep opening, so add a new version (WB2-) rather than changing what WB1- means.
  `node tests/test_rules.mjs`, `node tests/test_share.mjs` and `node tests/test_packs.mjs` check it all.
- Content from the owner's books (Artificer, Blood Hunter, more subclasses, feats, spells) is never in the repo or on the public site. It's in the
  `packs` table of the online database, and only people signed in with a code get it. On the owner's PC its source is `personal/books/dnd/pack/`:
  `node personal/books/dnd/build_pack.mjs` checks and builds it, `node personal/books/dnd/test_pack.mjs` tries everything in it, and `node personal/load_pack.mjs` puts it online.
  Keep the notes short and in our own words, never copied from a book, and keep the content out of commits, tests and docs.
  The item library is the same: `personal/books/dnd/items/*.json` (layout in its `FORMAT.md`, checked by `check.mjs`), `node personal/books/dnd/build_items.mjs`, then
  `node personal/load_pack.mjs books/dnd/items-library.pack.json items-library-private` and `books/dnd/items-fans.pack.json items-fans-private`. The DM's campaigns, monsters
  and campaign items come from `node personal/books/dnd/build_dm.mjs` and go up as `dm-…`, which the server gives to the DM only. It only takes campaigns whose folder has a `checked.md`.
- `tests/test_generate.py` and `tests/test_chunks.py` run in a throwaway copy of the repo (`tests/sandbox.py`). Keep it that way: never let a test move the real `art/`.
- Characters saved online: `cloud/worker.js` (a Cloudflare Worker with a D1 database) and `docs/js/shared/cloud.js` (the browser side, which
  saves locally first and sends after). `cd cloud && npm install`, then `node cloud/test_cloud.mjs` tests it on this PC with a throwaway
  database; `--keep` leaves it running, and on localhost the site uses it if localStorage `worldbook.cloudurl` is `http://127.0.0.1:8787`.
  Put a change online with `npx wrangler deploy` from `cloud/`. The owner types the master code themselves with
  `npx wrangler secret put MASTER_CODE`: never ask for it, print it or write it down. Players' characters are in that database, so
  don't drop or rewrite its tables without a backup. The data comes from
  `build_players.py <5e-database clone> <open5e-api clone>` with the tables in `players_tables.py`: don't edit `players.json` or
  `spells.json` by hand, and only add openly licensed text, because the site is public.

## Checks before pushing

```bash
python3 tests/test_pixelate.py          # grid detection on degraded AI-style images
node tests/test_export.mjs              # watertight meshes, exact layer volumes, plate fit, 3MF zip
```

For site changes, serve `docs/` (`python3 -m http.server -d docs`) and load a few pages in Playwright
with console errors captured: cover, a list with a search, a creature with art, one without, a print
page (download the 3MF), Themes, Settings, and one creature page at phone size.

Commit to `main` and push; GitHub Pages redeploys in a minute or two at
https://jaxis12.github.io/The-World-Book/

### Look up, several classes and feats

- `docs/worlds/dnd/rules/lookup.json` (conditions, rules, magic items, poisons, what gear does) is made by `scripts/lookup_data.mjs <folder>` from the 5e-database
  and Open5e files. Don't edit it by hand. `look.js` adds everything else from `Rules` and the creature list.
- `ch.multi` holds the extra classes. Their choices are saved as `<class>:<key>`; the first class keeps the old keys, so old characters stay the same.
- Tests, best run side by side: `node tests/test_multi.mjs <part> <parts>`, plus `test_rules`, `test_packs`, `test_share`, `test_story`, `test_spells`,
  `test_browse`, `test_fights` and `test_campaigns`.

### Fights, campaigns and what only the DM gets

- `fights.js` is fights in a bubble, `campaigns.js` the campaigns page, `planmap.js` draws maps from a list of rooms, `dm.js` gets the DM's packs.
- A campaign is an item of kind `g`; its bubbles have it as `up`. The first campaign has no item of its own: its name and players are in the `k` item.
- Packs whose ids start with `dm-` (format `world-book-dm`) go to the DM only: `dm-index`, `dm-camp-<slug>`, `dm-monsters`, `dm-items`, `dm-people`. They're made and
  loaded from `personal/`, which is never committed. `viewFor()` takes `read`, `fights`, `loot`, `dm` and names of hidden rooms out for players.
- `live.js` keeps what a character has left (an item of kind `n`, id `nowis<character>`; two people's changes add up in `nowMerge()`). `party.js` is the DM's
  party page. `itemfx.js` reads from an item's text what it does; `tests/itemfx.txt` lists it for every open item.
- `tracker.js` is a running fight (kind `r`, written only by the DM). The DM has it in the bubble's board (`storyboard.js`), players on `#/story/fight`.
  In a fight a player's action goes in `ask` of their `n` record, and the DM's answer in `told`. `openFight()` decides what players see of it.
  Tests: `test_live`, `test_itemfx`, `test_tracker`.
- `templates.js` is the Templates box (`#/story/templates`), "Make it a template", and the list in "Add a template". The DM's own are in the pack `dm-my-templates`,
  saved with a fresh read first. `docs/worlds/dnd/blocks/index.json` is made by `scripts/blocks_index.mjs`: don't count by hand. Test: `test_templates`, which checks every template.
  `review: true` in the index shows "To review" until the DM gives a verdict (kept in `dm-my-templates` as `said`; never set one for the owner). `about` holds the words the search looks at besides the name and blurb.
  Pieces from published books go only in the pack `dm-templates` (`personal/books/dnd/build_templates.mjs`, then `personal/load_pack.mjs`), never in `docs/`.
- `blocks.js` turns text into bubbles and back (`docs/worlds/dnd/blocks/format.txt`, samples in `docs/worlds/dnd/blocks/`, listed in `index.json`). Read `BUILDING-BLOCKS.md` before
  you write content: original things go on the site, notes on a published book only in `personal/`. Labels that only the DM may see are in `MINE`; add new
  ones there and to the format. Test: `test_blocks`, which also checks every sample.
- `folk.js` is the row of people above a bubble's board, with stats (`folkOf`, `statOf`; the DM only gets the stats), and reads labels such as **Stats:**.
  The DM's tags on bubbles and pins stay with the DM (`viewFor`). `personal/books/dnd/check_people.mjs`, `test_folk.mjs` and `renamed.mjs` look over the ready-made campaigns.
- `people.js` is the campaign tabs on the NPCs page (`#/npcs/in/<campaign>`, DM only), from the bubbles of kind `person` and the pack `dm-people`.
  `corrections()` in `dm.js` compares a campaign that's set up with the ready-made one. Bubbles carry `src` (their id there, and a mark of the text they
  came with) to know what the DM changed. Players never get `src`.
- Publish the Worker (`cloud/`) before the site when `savedrules.js` changes: it tidies every item with the same code, and drops what it doesn't know.
