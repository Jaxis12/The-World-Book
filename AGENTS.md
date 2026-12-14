# The World Book: instructions for coding agents (Codex, ChatGPT desktop)

This repo is a website of D&D creature stat blocks (`docs/`, served by GitHub Pages). Each creature can
have a pixel-art mini that prints as a flat two-sided standee. Your usual job here is **making art from
the art queue**. Nothing you make goes on the site until the owner approves it.

Needs Python 3 with numpy and Pillow (`pip install numpy pillow`). Commands are run from the repo root:

```
python3 .claude/skills/world-book/scripts/wb.py <command>
```

## Doing the art queue ("do the next 10 in the art queue")

1. Run `wb.py queue`. It writes `art/queue.md` (the list, in order) and `art/queue.json` (every entry with
   its exact `prompt`, `save_as` path and, for redraws, a `reference` image). Take entries from the top.
2. For each entry, generate **one image of one creature** with your built-in image generation, using the
   entry's `prompt` word for word. Don't shorten it or add your own style notes: the rules in it (black
   outline, 4 flat colours, magenta background, pixel width, nothing floating) are what make the image
   convert into a printable mini.
   - `kind: "redraw"`: give the image tool the `reference` file (`docs/ref/<slug>.png`) as an input image.
     It's the small Dungeon Crawl tile the creature uses now; the job is to redraw it at full detail.
     If your image tool can't take an input image, look at the reference yourself and describe the
     creature's design, pose and colours in the prompt.
   - `kind: "new"`: no reference. Make an original design; don't copy an existing tile or game sprite.
3. Save the image as the entry's `save_as` path: `art/inbox/<slug>.png`. The slug must match the queue.
   A back view is optional: `art/inbox/<slug>_back.png`. Without one the back is the mirrored front.
4. Don't draw, edit or repair sprites with code (no PIL drawing, no hand-written pixel grids). If an image
   comes out wrong (blurry, too many colours, wrong creature, several creatures), generate it again.
5. After the batch, run `wb.py inbox`. It converts each image into a mini **waiting for review**
   (`art/pending/`), moves the image to `art/sources/gpt/`, writes `art/review/PENDING.md` with a review
   picture per creature, and refreshes the queue. Read its output: if a creature says `CHECK:` (too wide,
   separate pieces, too narrow, unclear pixel grid), look at `art/pending/<slug>.png`, and if it really is
   wrong, run `wb.py reject <slug> --note "<what's wrong>"` and generate that creature again.
6. Commit `art/` (pending minis, sources, queue, PENDING.md) with a message like
   `Art queue: 10 minis for review` and push, so the owner can look through `art/review/PENDING.md`,
   even from the GitHub phone app.

**Never approve your own work.** `wb.py approve` is only for when the owner says which ones are good.
Pending minis are not on the website; only approved ones are (`docs/data/art.json`).

## When the owner has reviewed

- "Approve all except the troll and the mimic": `wb.py approve --all --except troll mimic`.
  Then commit and push. The site updates a minute or two later.
- "The mimic needs a visible lid": `wb.py reject mimic --note "needs a visible lid"`. The note is added to
  that creature's prompt, and it goes back in the queue.
- Rejected images go to `art/rejected/` (not committed).

## Don'ts

- Don't rename creature slugs or edit `docs/data/creatures.json` by hand. NFC tags on printed minis link
  to `#/m/<slug>`.
- Don't use art from other games or artists. New art is original, in the style of Dungeon Crawl Stone
  Soup (whose tiles are public domain and already used here).
- Don't change the print rules (layer heights, pole, outline, sizes) unless the owner asks. They're
  documented in `.claude/skills/world-book/SKILL.md`.
