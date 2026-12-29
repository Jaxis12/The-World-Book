#!/usr/bin/env python3
"""The World Book art pipeline.

  wb.py prompt "Owlbear"                         ChatGPT prompts for a creature
  wb.py ingest --name "Owlbear" --front owlbear.png [--back owlbear_back.png]
  wb.py dcss --tiles <crawl/tiles>/releases/Nov-2015/mon    import Dungeon Crawl tiles
  wb.py build                                    rebuild docs/worlds/dnd/monsters/art.json for the site
  wb.py status                                   what has art, what doesn't

Art queue (for Codex / ChatGPT desktop working in this repo; see AGENTS.md):
  wb.py queue                                    what needs art next -> art/queue.md, art/queue.json
  wb.py inbox                                    convert art/inbox/<slug>.png into minis waiting for review
  wb.py approve --all [--except slug ...]        put reviewed minis on the site
  wb.py reject slug --note "what to fix"         send one back to the queue with a note
  wb.py describe "Blink Dog" "lean dog with..."  save the researched look of a creature (goes in its prompt)

Local generation with ComfyUI on your own graphics card (see LOCAL-GENERATION.md):
  wb.py generate [--limit N] [--profile flux|sdxl]   best of 4 images per creature, then into review
  wb.py pick <slug> <n>                          use another of the generated tries

Run from anywhere; paths resolve to the repo this skill lives in.
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

if __name__ == "__main__" and not sys.flags.utf8_mode:
    # The repo's text files are UTF-8, but Python on Windows reads and writes text in the old ANSI
    # codepage by default (queue.md came out unreadable on GitHub). Run again in UTF-8 mode.
    import subprocess
    sys.exit(subprocess.call([sys.executable, "-X", "utf8", *sys.argv]))

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wb_common import (ART, DOCS, GEN_HEIGHT, GEN_WIDTH, PIXEL_MM, SIZES, TEMPLATES, TILE_SCALE,  # noqa: E402
                       creatures, find_creature, norm_size, world_file)
from pixelate import pixelate, grid_overlay, sample_cells  # noqa: E402
from template import make_template, grid_to_rows, render  # noqa: E402
import dcss  # noqa: E402

REVIEW = ART / "review"
DCSS_URL = "https://github.com/crawl/tiles"


# ------------------------------------------------------------------ helpers
def need_creature(name: str) -> dict:
    c = find_creature(name)
    if not c:
        raise SystemExit(f"'{name}' isn't in the book. Check the spelling on the site, or use its slug.")
    return c


def save_template(c, grid, rep, source, back_grid=None):
    TEMPLATES.mkdir(parents=True, exist_ok=True)
    t = {"slug": c["slug"], "name": c["name"], "size": norm_size(c["size"]), "source": source,
         "w": int(grid.shape[1]), "h": int(grid.shape[0]), "front": grid_to_rows(grid),
         "back": grid_to_rows(back_grid) if back_grid is not None else None, "report": rep}
    (TEMPLATES / f"{c['slug']}.json").write_text(json.dumps(t, indent=1))
    return t


def review_sheet(c, src_path, grid, rep, info, back=None):
    """Side-by-side: source art | template (preview colours) | physical size note."""
    REVIEW.mkdir(parents=True, exist_ok=True)
    src = Image.open(src_path).convert("RGBA")
    k = max(1, 256 // max(src.size))
    bg = Image.new("RGBA", src.size, (245, 245, 240, 255))
    bg.alpha_composite(src)
    src = bg.convert("RGB").resize((src.width * k, src.height * k), Image.NEAREST)
    if max(src.size) > 320:
        r = 320 / max(src.size)
        src = src.resize((int(src.width * r), int(src.height * r)), Image.LANCZOS)
    s = max(2, 256 // max(grid.shape))
    tpl = render(grid, s)
    panels = [src, tpl] + ([render(back, s)] if back is not None else [])
    W = sum(p.width for p in panels) + 20 * (len(panels) + 1)
    H = max(p.height for p in panels) + 60
    out = Image.new("RGB", (W, H), (255, 255, 255))
    x = 20
    for p in panels:
        out.paste(p, (x, 40))
        x += p.width + 20
    d = ImageDraw.Draw(out)
    mm = (round(grid.shape[1] * PIXEL_MM, 1), round(grid.shape[0] * PIXEL_MM, 1))
    d.text((20, 10), f"{c['name']} ({norm_size(c['size'])}) {grid.shape[1]}x{grid.shape[0]} px = {mm[0]}x{mm[1]} mm; "
           f"{rep.get('outline', '')}", fill=(30, 30, 30))
    d.text((20, H - 16), "; ".join(rep.get("notes", [])) or "no issues", fill=(110, 110, 110))
    out.save(REVIEW / f"{c['slug']}.png")


# ------------------------------------------------------------------ commands
def size_rule(size):
    """How big to draw it. Keep in step with sizeRule() in docs/worlds/dnd/monsters/page.js."""
    w, h = GEN_WIDTH[size], GEN_HEIGHT[size]
    if h < w:
        return (f"About {h} pixels tall and at most {w} pixels wide (a human-sized creature is 32 pixels tall; "
                f"this {size.lower()} one is smaller)")
    return f"At most {w} pixels wide and {h} pixels tall"


def art_rules(size):
    """The rules every piece of mini art follows. Keep in step with artRules() in docs/worlds/dnd/monsters/page.js."""
    return (
        f"- {size_rule(size)}, every art pixel a crisp square block of the same size. No "
        f"anti-aliasing, no dithering, no gradients, no blur, no texture noise.\n"
        f"- Exactly 4 flat colours: pure black (#000000) plus 3 others (one light, one mid-tone, one dark, "
        f"the dark one still clearly lighter than black). Bright, clearly lit colours: the light and mid tones "
        f"cover most of the body so its face and features read at a glance (a creature that is black in the "
        f"stories gets dark grey, not black). A 1-pixel black outline goes around the whole silhouette; inside, "
        f"black is only for small details like eyes, mouths and inner lines, never for large areas.\n"
        f"- Every part (weapons, horns, tail, wings, effects) must touch the body. No floating pieces and "
        f"nothing that touches only at a single corner pixel. Thin things like staffs and spears 2 pixels wide.\n"
        f"- Background: solid flat pure magenta (#FF00FF), with no magenta tint on the creature. No drop shadow, ground line, black bar, base or platform under the creature (the stand is added later), no text, no frame.")


DESCRIPTIONS = ART / "descriptions.json"


def descriptions() -> dict:
    """slug -> a short visual description written after researching the creature (wb.py describe)."""
    return json.loads(DESCRIPTIONS.read_text()) if DESCRIPTIONS.exists() else {}


def art_prompt(c, desc=None, redraw=False):
    """The image prompt. Keep in step with artPrompt() in docs/worlds/dnd/monsters/page.js."""
    size = norm_size(c["size"])
    w = GEN_WIDTH[size]
    n = c["name"].lower()
    an = "an" if n[0] in "aeiou" else "a"
    desc = desc or descriptions().get(c["slug"])
    looks = f"- What it looks like: {desc}\n" if desc else ""
    if redraw:
        return (
            f"The attached image is a small 32x32 pixel-art tile of {an} {n} from the "
            f"open-source roguelike Dungeon Crawl Stone Soup (public domain, CC0), shown enlarged. Redraw this same "
            f"creature as pixel art for a tabletop miniature standee, {w} pixels wide: keep its design, pose, "
            f"proportions and colour scheme (leave out the tile's drop shadow), but use the extra resolution to add "
            f"real detail (faces, hands, armour, texture) instead of just enlarging the pixels. Keep the Dungeon "
            f"Crawl tile style: chunky hand-placed pixels, bold black outlines, simple shading lit from the top left.\n"
            + looks + art_rules(size))
    return (
        f"Pixel art sprite of {an} {n} ({size.lower()} {c['type']}) from classic fantasy tabletop RPGs, "
        f"for a tabletop miniature standee.\n" + looks +
        f"- Art style: like the monster tiles of the open-source roguelike Dungeon Crawl Stone Soup. Chunky "
        f"hand-placed pixels, bold black outlines, a strong readable silhouette and simple shading lit from the "
        f"top left. Make an original design in that style; don't copy an existing tile.\n"
        f"- Full body, front view (the slight top-down roguelike angle is fine), centred, with empty space "
        f"around it.\n" + art_rules(size))


def cmd_describe(a):
    c = need_creature(a.name)
    d = descriptions()
    if a.text is None:
        print(d.get(c["slug"], f"{c['name']} has no description yet."))
        return
    d[c["slug"]] = " ".join(a.text.split())
    DESCRIPTIONS.write_text(json.dumps(dict(sorted(d.items())), indent=1, ensure_ascii=False) + "\n")
    import artqueue
    artqueue.write_queue()
    cmd_build(None, quiet=True)
    print(f"saved the description for {c['name']}; its prompt now includes it.")


def cmd_prompt(a):
    c = need_creature(a.name)
    size = norm_size(c["size"])
    w, h = GEN_WIDTH[size], GEN_HEIGHT[size]
    print(f"{c['name']}: {size} {c['type']}, CR {c['crLabel']}. Aim for about {h} px tall "
          f"(= {h * PIXEL_MM:.1f} mm), at most {w} px wide (max {SIZES[size]['max_px']} px).\n")
    if a.redraw:
        ref = DOCS / "worlds/dnd/monsters/ref" / f"{c['slug']}.png"
        if not ref.exists():
            raise SystemExit(f"{c['name']} has no enlarged Dungeon Crawl tile to redraw.")
        print(f"Attach this reference image in ChatGPT: {ref}\n")
        print("REDRAW PROMPT:\n" + art_prompt(c, redraw=True))
        print(f"\nThen: wb.py ingest --name \"{c['name']}\" --front <file.png>")
        return
    back = ("Now draw the exact same creature seen from directly behind, in the same Dungeon Crawl Stone Soup "
            "tile style: same pose, same size, same outline mirrored left-to-right, same 4 colours "
            "(black + the same 3), same pixel grid, same magenta background, no shadow.")
    print("FRONT PROMPT:\n" + art_prompt(c, a.desc) + "\n\nBACK PROMPT (optional, same chat):\n" + back)
    print(f"\nThen: wb.py ingest --name \"{c['name']}\" --front <file.png> [--back <file.png>]")


def cmd_ingest(a):
    c = need_creature(a.name)
    size = norm_size(c["size"])
    rgb, op, info = pixelate(a.front, cell=a.cell, cells_wide=a.cells_wide)
    scale = 1
    grid, rep = make_template(rgb, op, size, scale, a.outline)
    rep["source_info"] = info
    back = None
    if a.back:
        brgb, bop, binfo = pixelate(a.back, cell=a.cell, cells_wide=a.cells_wide)
        bgrid, brep = make_template(brgb, bop, size, scale, a.outline)
        back = conform_back(grid, bgrid)
        rep["back_info"] = binfo
    src_dir = ART / "sources" / a.source
    src_dir.mkdir(parents=True, exist_ok=True)
    kept = src_dir / f"{c['slug']}_front{Path(a.front).suffix.lower()}"
    shutil.copy(a.front, kept)
    if a.back:
        shutil.copy(a.back, src_dir / f"{c['slug']}_back{Path(a.back).suffix.lower()}")
    credit = a.credit or ""
    prev = TEMPLATES / f"{c['slug']}.json"
    if not credit and prev.exists() and json.loads(prev.read_text())["source"]["kind"] == "dcss":
        credit = "Redrawn from the Dungeon Crawl Stone Soup tile (CC0)"
    source = {"kind": a.source, "file": str(kept.relative_to(ART.parent)), "credit": credit}
    save_template(c, grid, rep, source, back)
    review_sheet(c, a.front, grid, rep, info, back)
    if info["cell_px"] >= 3:
        grid_overlay(a.front, info, REVIEW / f"{c['slug']}_grid.png")
    cmd_build(None, quiet=True)
    print(f"{c['name']}: {grid.shape[1]}x{grid.shape[0]} px ({grid.shape[1] * PIXEL_MM:.1f} x "
          f"{grid.shape[0] * PIXEL_MM:.1f} mm), cell {info['cell_px']} px (confidence {info['grid_confidence']}), "
          f"{rep['outline']}, {rep['tones']} tones")
    for n in rep["notes"]:
        print("  note:", n)
    print(f"  review: {REVIEW / (c['slug'] + '.png')}")


def conform_back(front, back):
    """Back art must have the mirrored front silhouette so the halves line up."""
    H, W = front.shape
    bh, bw = back.shape
    rows = np.minimum((np.arange(H) * bh / H).astype(int), bh - 1)
    cols = np.minimum((np.arange(W) * bw / W).astype(int), bw - 1)
    b = back[rows][:, cols]
    target = np.fliplr(front) != "."
    out = np.where(target, b, ".")
    out[target & (out == ".")] = "M"
    from template import boundary
    out[boundary(target)] = "O"
    return out


def cmd_dcss(a):
    root = Path(a.tiles)
    idx = dcss.tile_index(root)
    out_dir = ART / "sources" / "dcss"
    out_dir.mkdir(parents=True, exist_ok=True)
    imported, fuzzy, skipped = [], [], []
    for c in creatures():
        tile, how = dcss.match(c, idx)
        if not tile:
            continue
        if how == "fuzzy" and not a.include_fuzzy:
            fuzzy.append((c, tile))
            continue
        existing = TEMPLATES / f"{c['slug']}.json"
        if existing.exists() and json.loads(existing.read_text())["source"]["kind"] != "dcss" and not a.force:
            skipped.append(c["name"])
            continue
        size = norm_size(c["size"])
        rgba = np.array(Image.open(tile).convert("RGBA"))
        shadow = 0
        if a.strip_shadow:
            rgba, shadow = dcss.strip_shadow(rgba)
        opq = rgba[..., 3] >= 128
        rgb, op = sample_cells(rgba, opq, 1.0, 0, 0)
        grid, rep = make_template(rgb, op, size, TILE_SCALE[size])
        if shadow:
            rep["notes"].insert(0, f"removed {shadow} px of drop shadow")
        rel = tile.relative_to(root)
        shutil.copy(tile, out_dir / tile.name)
        source = {"kind": "dcss", "file": f"art/sources/dcss/{tile.name}", "tile": str(rel), "match": how,
                  "credit": "Dungeon Crawl Stone Soup tiles (CC0)", "url": DCSS_URL}
        save_template(c, grid, rep, source)
        imported.append((c, tile, grid, how))
    cmd_build(None, quiet=True)
    contact_sheet(imported, REVIEW / "dcss-imported.png", "Imported Dungeon Crawl tiles (source | template)")
    contact_sheet([(c, t, None, "fuzzy") for c, t in fuzzy], REVIEW / "dcss-candidates.png",
                  "NOT imported: fuzzy name matches to check (creature <- tile)")
    lines = ["# Dungeon Crawl tile matches\n",
             f"Imported {len(imported)} (exact name or hand-checked alias). See `dcss-imported.png`.\n",
             "| Creature | Tile | Match |", "|---|---|---|"]
    lines += [f"| {c['name']} | `{t.relative_to(root)}` | {h} |" for c, t, _, h in imported]
    lines += ["\n## Fuzzy candidates (not imported)\n",
              "Approve one by adding it to `ALIASES` in `scripts/dcss.py` and re-running `wb.py dcss`.\n",
              "| Creature | Candidate tile |", "|---|---|"]
    lines += [f"| {c['name']} | `{t.relative_to(root)}` |" for c, t in fuzzy]
    (REVIEW / "dcss-matches.md").write_text("\n".join(lines) + "\n")
    print(f"imported {len(imported)} tiles, {len(fuzzy)} fuzzy candidates for review, "
          f"{len(skipped)} skipped (already have non-DCSS art)")


def contact_sheet(items, path, title):
    if not items:
        return
    cell = 132
    cols = 8
    rows = (len(items) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell, rows * (cell + 16) + 30), (255, 255, 255))
    d = ImageDraw.Draw(sheet)
    d.text((8, 8), title, fill=(0, 0, 0))
    for i, (c, tile, grid, how) in enumerate(items):
        x, y = (i % cols) * cell, 30 + (i // cols) * (cell + 16)
        src = Image.open(tile).convert("RGBA")
        bg = Image.new("RGBA", src.size, (240, 240, 235, 255))
        bg.alpha_composite(src)
        sheet.paste(bg.convert("RGB").resize((60, int(60 * src.height / src.width)), Image.NEAREST), (x + 2, y + 2))
        if grid is not None:
            t = render(grid, 1).resize((60, int(60 * grid.shape[0] / grid.shape[1])), Image.NEAREST)
            sheet.paste(t, (x + 66, y + 2))
        d.text((x + 2, y + cell - 22), c["name"][:20], fill=(0, 0, 0))
        d.text((x + 2, y + cell - 10), f"{tile.stem[:18]} ({how})", fill=(120, 120, 120))
    sheet.save(path)


def cmd_build(a, quiet=False):
    """Write docs/worlds/dnd/monsters/art.json. Also: flag minis that came out identical (same template, e.g. several
    creatures sharing one tile), and put an 8x reference image of every enlarged Dungeon Crawl tile in
    docs/worlds/dnd/monsters/ref/ for the redraw prompt."""
    temps = [json.loads(p.read_text()) for p in sorted(TEMPLATES.glob("*.json"))]
    from template import with_stand
    for t in temps:   # the stand is post-processing: join floating art to the bar (see with_stand)
        f = np.array([list(r) for r in t["front"]])
        b = np.array([list(r) for r in t["back"]]) if t["back"] else None
        enlarged = t["source"]["kind"] == "dcss" and TILE_SCALE[norm_size(t["size"])] > 1
        f, b, _ = with_stand(f, b, strengthen=not enlarged)   # enlarged tiles wait for their redraw
        t.update(front=grid_to_rows(f), back=grid_to_rows(b) if b is not None else None)
    groups = {}
    for t in temps:
        groups.setdefault("\n".join(t["front"]) + "|" + "\n".join(t["back"] or []), []).append(t)
    ref_dir = DOCS / "worlds/dnd/monsters/ref"
    ref_dir.mkdir(parents=True, exist_ok=True)
    wanted_refs = set()
    art = {}
    for t in temps:
        same = sorted((o for o in groups["\n".join(t["front"]) + "|" + "\n".join(t["back"] or [])] if o is not t),
                      key=lambda o: o["name"])
        e = {"w": t["w"], "h": t["h"], "front": t["front"], "back": t["back"],
             "source": {k: t["source"].get(k) for k in ("kind", "credit", "url") if t["source"].get(k)}}
        if same:
            e["same"] = [o["slug"] for o in same]
        k = TILE_SCALE[norm_size(t["size"])]
        if t["source"]["kind"] == "dcss" and k > 1:
            e["upscaled"] = k
            src = ART.parent / t["source"]["file"]
            ref = ref_dir / f"{t['slug']}.png"
            wanted_refs.add(ref.name)
            if src.exists() and not ref.exists():
                im = Image.open(src).convert("RGBA")
                im.resize((im.width * 8, im.height * 8), Image.NEAREST).save(ref)
        art[t["slug"]] = e
    for old in ref_dir.glob("*.png"):          # drop references for minis that have been redrawn
        if old.name not in wanted_refs:
            old.unlink()
    world_file("descriptions").write_text(json.dumps(descriptions(), separators=(",", ":"), ensure_ascii=False))
    out = world_file("art")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(art, separators=(",", ":")))
    dup = [g for g in groups.values() if len(g) > 1]
    lines = ["# Identical minis\n", "These creatures print as exactly the same mini (shown on their pages too). "
             "Give one of them its own art to tell them apart.\n"]
    lines += ["- " + " · ".join(sorted(t["name"] for t in g)) for g in sorted(dup, key=lambda g: min(t["name"] for t in g))]
    (REVIEW / "identical-minis.md").write_text("\n".join(lines) + "\n")
    if not quiet:
        print(f"wrote {out} with {len(art)} minis; {sum(len(g) for g in dup)} share a mini in {len(dup)} groups; "
              f"{len(wanted_refs)} enlarged tiles have redraw references")


def cmd_status(a):
    cs = creatures()
    have = {p.stem: json.loads(p.read_text())["source"]["kind"] for p in TEMPLATES.glob("*.json")}
    from collections import Counter
    print(f"{len(have)}/{len(cs)} creatures have art: {dict(Counter(have.values()))}")
    missing = [c for c in cs if c["slug"] not in have]
    if a.missing:
        for c in missing:
            print(f"  {c['name']} (CR {c['crLabel']}, {c['size']} {c['type']})")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("prompt"); p.add_argument("name"); p.add_argument("--desc", help="visual description (default: the saved one, see describe)")
    p.add_argument("--redraw", action="store_true", help="prompt to redraw an enlarged Dungeon Crawl tile at full size")
    p.set_defaults(fn=cmd_prompt)
    p = sub.add_parser("ingest")
    p.add_argument("--name", required=True); p.add_argument("--front", required=True); p.add_argument("--back")
    p.add_argument("--source", default="gpt", help="gpt | dcss | other (folder under art/sources)")
    p.add_argument("--credit", help="credit line shown on the site")
    p.add_argument("--outline", choices=["auto", "keep", "add"], default="auto")
    p.add_argument("--cell", type=float, help="force source cell size in image px")
    p.add_argument("--cells-wide", type=int, help="force the art to be N pixels wide")
    p.set_defaults(fn=cmd_ingest)
    p = sub.add_parser("dcss"); p.add_argument("--tiles", required=True)
    p.add_argument("--include-fuzzy", action="store_true"); p.add_argument("--force", action="store_true")
    p.add_argument("--strip-shadow", action="store_true", help="remove the tiles' black drop shadows (kept by default)")
    p.set_defaults(fn=cmd_dcss)
    p = sub.add_parser("describe", help="save (or show) a researched visual description used in the prompt")
    p.add_argument("name"); p.add_argument("text", nargs="?"); p.set_defaults(fn=cmd_describe)
    p = sub.add_parser("build"); p.set_defaults(fn=cmd_build)
    p = sub.add_parser("status"); p.add_argument("--missing", action="store_true"); p.set_defaults(fn=cmd_status)
    import artqueue
    import gen
    import review
    artqueue.add_commands(sub)
    gen.add_commands(sub)
    review.add_commands(sub)
    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
