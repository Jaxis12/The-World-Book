# The World Book

Creature stat blocks, each with a printable two-sided pixel-art standee mini.

**Site:** https://jaxis12.github.io/The-World-Book/

- **Monsters and NPCs:** every SRD creature with its full stat block, plus search, filters (type, size, CR) and an A–Z index.
- **Print:** pick a colour theme, see the mini in 3D, then download a 3MF for Bambu Studio / OrcaSlicer (or STLs). Each colour is already a separate part on AMS slots 1–4.
- **Themes:** build colour sets, save them to a file, and load that file later. Outline colour is set in Settings.
- **NFC:** every creature has a permanent link (`…/#/m/goblin`) to write onto a tag in the mini's base.

## The minis

| | |
|---|---|
| Scale | 32 px = 1 inch (0.79 mm per pixel) on every mini |
| Width | Medium 1", Large 2", Huge 3", Gargantuan 4"; Tiny and Small fit the same 32 px box as Medium but are drawn shorter (about 20 and 26 px tall) |
| Colours | outline (also every black pixel) + dark, mid, light |
| Layers per half | outline 0–2 mm, dark 2–3, mid 3–4, light 4–5: darkest lowest, no overhangs, 3 swaps |
| Assembly | front and back halves printed face up, glued flat-to-flat: 10 mm thick |
| Stand | 2 mm black bar as wide as the model under its feet; 6 × 4 × 8 mm pole from the dead centre into your base (bases not included) |

## Working on it

The current plan and next steps are in `GAME-PLAN.md`.


The art pipeline is a Claude Code skill in `.claude/skills/world-book/` (see its `SKILL.md`). The short version:

```bash
python3 .claude/skills/world-book/scripts/wb.py status --missing     # who still needs art
python3 .claude/skills/world-book/scripts/wb.py prompt "Owlbear"     # ChatGPT prompt
python3 .claude/skills/world-book/scripts/wb.py ingest --name "Owlbear" --front owlbear.png
python3 tests/test_pixelate.py && node tests/test_export.mjs         # checks
```

**Art in bulk:** open this repo in Claude Code on the PC (or Codex) and say "do the next 10 in the art queue". It follows
`AGENTS.md`: generates each image from `art/queue.md`, converts them into minis waiting for review, and
pushes. Look through `art/review/PENDING.md`, then approve or reject (`wb.py approve --all --except troll`,
`wb.py reject mimic --note "needs a visible lid"`). Only approved minis go on the site.

**Art overnight on your own PC:** `LOCAL-GENERATION.md` sets up ComfyUI (free, on your graphics card);
`wb.py generate` then draws the whole queue, several tries per creature, ready for the same review.

`art/templates/` holds each mini as a pixel grid, `art/sources/` the original images, and `art/review/` the sheets for checking them.

## Credits

Rules text: System Reference Document 5.2 and 5.1 by Wizards of the Coast LLC, licensed under [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/legalcode), via the MIT-licensed [5e-database](https://github.com/5e-bits/5e-database). Most mini art is adapted from the CC0 release of the [Dungeon Crawl Stone Soup tiles](https://github.com/crawl/tiles). The full attribution is on the site's Credits page. This is an unofficial fan project, not affiliated with Wizards of the Coast.
