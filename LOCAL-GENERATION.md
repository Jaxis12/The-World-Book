# Making mini art on your own PC (free, overnight)

Easiest: open the repo in Claude Code and say **"Read PC-SETUP.md in this repo and set everything up."**
It does steps 1 to 3 below for you and reports back. This page is the same thing by hand.

This uses your graphics card (an RTX 5070 Ti is plenty) to draw every creature in the art queue with an
open-source image model, then turns the images into minis that wait for your review. Nothing goes on the
website until you approve it. Personal, non-commercial use only (the FLUX.1-dev licence).

Commands below are for PowerShell on Windows, run from the repo folder (where `AGENTS.md` is).

## 1. One-time setup (about an hour, mostly downloading ~25 GB)

1. **Update your NVIDIA driver** (NVIDIA App or GeForce Experience). 50-series cards need a recent one.
2. **Install ComfyUI.** From <https://github.com/comfyanonymous/ComfyUI/releases>, download the Windows
   portable build for NVIDIA (`ComfyUI_windows_portable_nvidia.7z`) and extract it with 7-Zip to a
   short path such as `C:\ComfyUI`. (The ComfyUI Desktop app works too.)
3. **Download the models** into the ComfyUI `models` folder
   (`C:\ComfyUI\ComfyUI_windows_portable\ComfyUI\models\`). If a page asks you to log in or accept the
   licence, do that first.
   | File | From | Put it in |
   |---|---|---|
   | `flux1-dev-fp8.safetensors` (17 GB) | <https://huggingface.co/Comfy-Org/flux1-dev> | `models\checkpoints\` |
   | the `.safetensors` file in Files & versions | <https://huggingface.co/UmeAiRT/FLUX.1-dev-LoRA-Modern_Pixel_art> | `models\loras\` |
   | optional, faster: `sd_xl_base_1.0.safetensors` (7 GB) | <https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0> | `models\checkpoints\` |
   | optional, with SDXL: `pixel-art-xl.safetensors` | <https://huggingface.co/nerijs/pixel-art-xl> | `models\loras\` |

   File names don't need to match exactly: the generator looks for a checkpoint with "flux" and "dev" in
   its name and a LoRA with "pixel" in its name. Names can also be set in `art/generator.json`.
4. **Python for the World Book scripts.** Install Python 3.12 or newer from <https://www.python.org>
   (tick "Add python.exe to PATH"), then: `pip install numpy pillow`
5. **The repo** must be cloned on this PC (it already is if Claude Code works in it). Pull the latest first:
   `git pull`

Flux on a 16 GB card runs best with 32 GB of system memory; with less, use the SDXL profile.

## 2. Start ComfyUI

Double-click `run_nvidia_gpu.bat` in the ComfyUI folder. A browser tab opens at
<http://127.0.0.1:8188>. Leave that window open while generating.

## 3. Test run (about 10 minutes)

```
python .claude/skills/world-book/scripts/wb.py generate --limit 3
```

It prints the time per image and an estimate for the rest. Then open `art/review/PENDING.md` (in VS Code,
right-click > Open Preview, or push and view it on GitHub). Each creature shows what was drawn, the
mini, and the other tries numbered underneath. If Flux looks worse than you'd like, try the other model:

```
python .claude/skills/world-book/scripts/wb.py generate --limit 3 --profile sdxl
```

To start a test over: `wb.py reject <slug>` for each one, then generate again.

## 4. During the day: research

Ask Claude Code: **"Research every creature in the art queue that has no description yet. Don't generate
images."** It saves a short description of each creature's look (`art/descriptions.json`), which goes into
the image prompts. Then have it commit and push. Creatures without a description still work, just with
their name only.

## 5. Overnight run

Double-click **`overnight.bat`** in the repo folder. It pulls the latest repo, starts ComfyUI if it isn't
running (once its folder is saved with `wb.py genconfig --comfyui-dir <folder>`; Claude Code does this during
setup), keeps the PC from sleeping while it works (the screen may still turn off), and draws the whole
queue in chunks of 25 creatures, 4 tries each (about 40 minutes a chunk with Flux; the whole queue is
roughly 7 hours). Each chunk can be reviewed as soon as it's finished, while the next one is drawn. If it
stops for any reason, run it again: it carries on where it stopped. A log is written to
`art/candidates/run-log.txt`.

The same from a terminal: `python .claude/skills/world-book/scripts/wb.py generate --chunk 25`
(add `--profile sdxl` for the faster model, `--limit 20` for a shorter run).

## 6. Review in the browser

Double-click **`review.bat`**. A page opens (on this PC only) with the oldest finished chunk:

- **1 to 4** (or the Keep buttons) keeps that try; **R** asks for a redraw: type what's wrong and press Enter.
  The note goes into that creature's next prompt, and it's drawn again at the end of the next chunk.
- **Hover** a try to see it big next to the original drawing. Arrow keys move between creatures.
- Choices are saved as you go, so you can close the page and come back.
- **Publish chunk** works once every creature in it is rated: it puts the kept minis on the website
  (commit and push; the site updates a minute or two later).

Chunks that are still being drawn can't be opened, so nothing can change under you.

## 7. Or review by telling Claude Code

Open `art/review/PENDING.md`, then tell Claude Code what you think, for example:
*"Approve all except the troll and the mimic. Mimic: use try 3. Troll: needs longer arms."* That runs:

```
wb.py pick mimic 3                       use another try
wb.py approve --all --except troll       put the good ones on the site
wb.py reject troll --note "longer arms"  back in the queue with a note
```

Then commit and push. The site updates a minute or two later. Rejected creatures are drawn again next run.

## Settings (`art/generator.json`, this PC only; change with `wb.py genconfig`)

- `profile`: `flux` (better at following descriptions) or `sdxl` (several times faster)
- `candidates`: tries per creature (default 4)
- per profile: model file names, LoRA strength and trigger word, steps, and `redraw_denoise` (how far a
  redraw of a big creature may move away from its Dungeon Crawl tile: lower keeps it closer)
- `url`: ComfyUI's address if it isn't `127.0.0.1:8188` or `:8000`
