"""The art queue: work for an image-generating agent (Codex, ChatGPT desktop, or a person), and a
review step so nothing goes on the site until the user approves it.

  queue    -> art/queue.md + art/queue.json   what needs art next, with the exact prompt for each
  (agent saves one image per creature to art/inbox/<slug>.png, optional <slug>_back.png)
  inbox    -> art/pending/<slug>.json + .png  converted minis waiting for review, art/review/PENDING.md
  approve  -> art/templates/<slug>.json       live on the site after the next push
  reject   -> art/feedback.json               the note is added to that creature's next prompt
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from wb_common import ART, DOCS, GEN_WIDTH, PIXEL_MM, SIZES, TEMPLATES, TILE_SCALE, creatures, norm_size, slugify
from pixelate import pixelate
from template import make_template, grid_to_rows, render

INBOX = ART / "inbox"
PENDING = ART / "pending"
REJECTED = ART / "rejected"
FEEDBACK = ART / "feedback.json"
REVIEW_MD = ART / "review" / "PENDING.md"
SRC_DIR = ART / "sources" / "gpt"
REDRAW_CREDIT = "Redrawn from the Dungeon Crawl Stone Soup tile (CC0)"
NEW_CREDIT = "Original art for The World Book"
IMG_EXT = {".png", ".jpg", ".jpeg", ".webp"}


def _font(size):
    try:
        return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", size)
    except OSError:
        return ImageFont.load_default()


def feedback() -> dict:
    return json.loads(FEEDBACK.read_text()) if FEEDBACK.exists() else {}


def theme_colours():
    """The site's default theme + outline, mapped to O/D/M/L by lightness (as the site does)."""
    t = json.loads((DOCS / "data" / "themes.json").read_text())
    theme = next((x for x in t["themes"] if x["name"] == t.get("default")), t["themes"][0])
    rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
    lum = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    d, m, l = sorted((rgb(c) for c in theme["colors"]), key=lum)
    return {"O": rgb(t["outline"]), "D": d, "M": m, "L": l}


# ------------------------------------------------------------------ queue
def work_items():
    """Every creature that still needs art, in the order to do them: new art for the commonest
    (low-CR, Medium/Small) creatures first, then bigger new creatures, then redraws of enlarged tiles."""
    have = {p.stem: json.loads(p.read_text()) for p in TEMPLATES.glob("*.json")}
    pending = {p.stem for p in PENDING.glob("*.json")}
    items = []
    for c in creatures():
        if c["slug"] in pending:
            continue
        size = norm_size(c["size"])
        t = have.get(c["slug"])
        if t is None:
            kind = "new"
        elif t["source"]["kind"] == "dcss" and TILE_SCALE[size] > 1:
            kind = "redraw"
        else:
            continue
        big = TILE_SCALE[size] > 1
        items.append(((kind == "redraw", big, c["cr"] or 0, c["name"]), kind, c))
    items.sort(key=lambda x: x[0])
    return [(kind, c) for _, kind, c in items]


def write_queue():
    from wb import art_prompt, descriptions   # shared with `wb.py prompt`
    fb = feedback()
    descs = descriptions()
    out = []
    for kind, c in work_items():
        size = norm_size(c["size"])
        prompt = art_prompt(c, redraw=(kind == "redraw"))
        if fb.get(c["slug"]):
            prompt += "\n- Earlier attempts were rejected. Fix this: " + " / ".join(fb[c["slug"]])
        e = {"slug": c["slug"], "name": c["name"], "kind": kind, "size": size, "width_px": GEN_WIDTH[size],
             "max_px": SIZES[size]["max_px"], "cr": c["crLabel"], "type": c["type"],
             "save_as": f"art/inbox/{c['slug']}.png", "description": descs.get(c["slug"]),
             "prompt": prompt}
        if kind == "redraw":
            e["reference"] = f"docs/ref/{c['slug']}.png"
        out.append(e)
    (ART / "queue.json").write_text(json.dumps(out, indent=1))
    n_new = sum(e["kind"] == "new" for e in out)
    lines = ["# Art queue", "",
             f"{len(out)} creatures need art: {n_new} new, {len(out) - n_new} redraws of enlarged Dungeon Crawl tiles. "
             "Work from the top. Instructions for agents are in `AGENTS.md`.", "",
             "| # | Creature | Job | Size | Width | Researched | Save as | Reference |", "|---|---|---|---|---|---|---|---|"]
    for i, e in enumerate(out, 1):
        lines.append(f"| {i} | {e['name']} | {e['kind']} | {e['size']} | {e['width_px']} px | "
                     f"{'yes' if e['description'] else 'no'} | `{e['save_as']}` | "
                     f"{'`' + e['reference'] + '`' if e.get('reference') else ''} |")
    lines += ["", "Each creature's exact prompt is in `art/queue.json` (or run `wb.py prompt \"Name\"`)."]
    (ART / "queue.md").write_text("\n".join(lines) + "\n")
    return out


def cmd_queue(a):
    out = write_queue()
    n_new = sum(e["kind"] == "new" for e in out)
    print(f"queue: {len(out)} creatures ({n_new} new, {len(out) - n_new} redraws). Next up:")
    for e in out[:a.show]:
        print(f"  {e['name']:<28} {e['kind']:<7} {e['width_px']:>3} px -> {e['save_as']}"
              + (f"  (attach {e['reference']})" if e.get("reference") else ""))


# ------------------------------------------------------------------ inbox -> pending
def _convert(c, front, back):
    size = norm_size(c["size"])
    rgb, op, info = pixelate(front)
    grid, rep = make_template(rgb, op, size, 1)
    rep["source_info"] = info
    bgrid = None
    if back:
        from wb import conform_back
        brgb, bop, binfo = pixelate(back)
        b, _ = make_template(brgb, bop, size, 1)
        bgrid = conform_back(grid, b)
        rep["back_info"] = binfo
    return grid, bgrid, rep


def cmd_inbox(a):
    INBOX.mkdir(parents=True, exist_ok=True)
    PENDING.mkdir(parents=True, exist_ok=True)
    SRC_DIR.mkdir(parents=True, exist_ok=True)
    by_slug = {c["slug"]: c for c in creatures()}
    have = {p.stem: json.loads(p.read_text()) for p in TEMPLATES.glob("*.json")}
    files = sorted(p for p in INBOX.iterdir() if p.suffix.lower() in IMG_EXT)
    def key(p):   # (slug, is_back) from names like "cat.png", "Cat_front.png", "Giant Rat - back.png"
        s = slugify(p.stem)
        for suf, back in (("-back", True), ("-front", False)):
            if s.endswith(suf):
                return s[: -len(suf)], back
        return s, False
    fronts = [p for p in files if not key(p)[1]]
    done = errors = 0
    for f in fronts:
        slug = key(f)[0]
        c = by_slug.get(slug)
        if not c:
            print(f"  ? {f.name}: no creature with slug '{slug}' (file names must be the slug from the queue)")
            errors += 1
            continue
        back = next((p for p in files if key(p) == (slug, True)), None)
        try:
            grid, bgrid, rep = _convert(c, f, back)
        except Exception as e:  # unreadable image, no foreground, ...
            print(f"  ! {c['name']}: could not convert ({e}); left in the inbox")
            errors += 1
            continue
        cur = have.get(slug)
        kind = "redraw" if cur and cur["source"]["kind"] == "dcss" else ("replace" if cur else "new")
        kept = SRC_DIR / f"{slug}_front{f.suffix.lower()}"
        shutil.move(str(f), kept)
        src = {"kind": "gpt", "file": str(kept.relative_to(ART.parent)),
               "credit": REDRAW_CREDIT if kind == "redraw" else NEW_CREDIT}
        if back:
            kb = SRC_DIR / f"{slug}_back{back.suffix.lower()}"
            shutil.move(str(back), kb)
            src["back_file"] = str(kb.relative_to(ART.parent))
        t = {"slug": slug, "name": c["name"], "size": norm_size(c["size"]), "source": src,
             "w": int(grid.shape[1]), "h": int(grid.shape[0]), "front": grid_to_rows(grid),
             "back": grid_to_rows(bgrid) if bgrid is not None else None, "report": rep, "job": kind}
        (PENDING / f"{slug}.json").write_text(json.dumps(t, indent=1))
        review_image(c, kept, grid, rep, cur)
        flags = problems(t)
        print(f"  + {c['name']}: {t['w']}x{t['h']} px, {kind}" + (f"  CHECK: {'; '.join(flags)}" if flags else ""))
        done += 1
    write_pending_md()
    write_queue()
    print(f"inbox: {done} converted to pending, {errors} problem file(s). Review: {REVIEW_MD.relative_to(ART.parent)}")


def problems(t):
    rep, size = t["report"], t["size"]
    out = []
    if t["w"] > SIZES[size]["max_px"]:
        out.append(f"{t['w']} px wide, over the {SIZES[size]['max_px']} px limit for {size}")
    if rep.get("pieces", 1) > 1:
        out.append(f"{rep['pieces']} separate pieces")
    if rep.get("tones", 3) < 3:
        out.append(f"only {rep.get('tones')} tones")
    conf = rep.get("source_info", {}).get("grid_confidence")
    if conf is not None and conf < 0.6:
        out.append(f"pixel grid unclear (confidence {conf})")
    if t["w"] < GEN_WIDTH[size] * 0.5:
        out.append(f"only {t['w']} px wide (asked for about {GEN_WIDTH[size]})")
    return out


def review_image(c, src_path, grid, rep, current):
    """[what the AI drew] [the new mini in the default theme] [the current mini, if any]"""
    pal = theme_colours()
    target = 300
    src = Image.open(src_path).convert("RGBA")
    bg = Image.new("RGBA", src.size, (245, 243, 236, 255))
    bg.alpha_composite(src)
    src = bg.convert("RGB")
    src.thumbnail((target, target), Image.LANCZOS)
    panels = [("What was drawn", src)]
    s = max(1, target // max(grid.shape))
    panels.append(("New mini", render(grid, s, pal)))
    if current:
        g = np.array([list(r) for r in current["front"]])
        panels.append(("Current mini", render(g, max(1, target // max(g.shape)), pal)))
    W = sum(p.width for _, p in panels) + 24 * (len(panels) + 1)
    H = max(p.height for _, p in panels) + 90
    out = Image.new("RGB", (W, H), (255, 255, 255))
    d = ImageDraw.Draw(out)
    x = 24
    for label, p in panels:
        d.text((x, 34), label, fill=(90, 90, 90), font=_font(14))
        out.paste(p, (x, 56))
        x += p.width + 24
    mm = f"{grid.shape[1] * PIXEL_MM:.1f} x {grid.shape[0] * PIXEL_MM:.1f} mm"
    d.text((24, 8), f"{c['name']}  ({norm_size(c['size'])}, {grid.shape[1]}x{grid.shape[0]} px = {mm})",
           fill=(20, 20, 20), font=_font(17))
    d.text((24, H - 26), "; ".join(rep.get("notes", [])) or "no notes", fill=(120, 120, 120), font=_font(12))
    out.save(PENDING / f"{c['slug']}.png")


def write_pending_md():
    items = [json.loads(p.read_text()) for p in sorted(PENDING.glob("*.json"))]
    lines = ["# Minis waiting for review", ""]
    if not items:
        lines.append("Nothing pending.")
    else:
        lines += [f"{len(items)} waiting. Approve or reject them by telling Claude or Codex (\"approve all except "
                  "troll and mimic; mimic needs a visible lid\"), or run:", "",
                  "```", "python3 .claude/skills/world-book/scripts/wb.py approve --all [--except slug ...]",
                  "python3 .claude/skills/world-book/scripts/wb.py reject slug --note \"what to fix\"", "```", ""]
        for t in items:
            flags = problems(t)
            lines += [f"## {t['name']} (`{t['slug']}`, {t['job']})", "",
                      f"![{t['name']}](../pending/{t['slug']}.png)", ""]
            if flags:
                lines += ["**Check:** " + "; ".join(flags), ""]
    REVIEW_MD.parent.mkdir(parents=True, exist_ok=True)
    REVIEW_MD.write_text("\n".join(lines) + "\n")


# ------------------------------------------------------------------ decisions
def _pending_slugs(a):
    all_p = sorted(p.stem for p in PENDING.glob("*.json"))
    if a.all:
        chosen = [s for s in all_p if s not in set(a.except_ or [])]
    else:
        chosen = a.slugs
    missing = [s for s in chosen if s not in all_p]
    if missing:
        raise SystemExit(f"not pending: {', '.join(missing)} (pending: {', '.join(all_p) or 'none'})")
    return chosen


def cmd_approve(a):
    from wb import cmd_build
    chosen = _pending_slugs(a)
    fb = feedback()
    for slug in chosen:
        t = json.loads((PENDING / f"{slug}.json").read_text())
        t.pop("job", None)
        (TEMPLATES / f"{slug}.json").write_text(json.dumps(t, indent=1))
        (PENDING / f"{slug}.json").unlink()
        (PENDING / f"{slug}.png").unlink(missing_ok=True)
        fb.pop(slug, None)
        print(f"  approved {t['name']}")
    FEEDBACK.write_text(json.dumps(fb, indent=1))
    write_pending_md()
    write_queue()
    cmd_build(None, quiet=True)
    print(f"approved {len(chosen)}; docs/data/art.json rebuilt. Commit and push to put them on the site.")


def cmd_reject(a):
    chosen = _pending_slugs(a)
    fb = feedback()
    REJECTED.mkdir(parents=True, exist_ok=True)
    for slug in chosen:
        t = json.loads((PENDING / f"{slug}.json").read_text())
        for key in ("file", "back_file"):
            p = ART.parent / t["source"].get(key, "")
            if t["source"].get(key) and p.exists():
                shutil.move(str(p), REJECTED / p.name)
        (PENDING / f"{slug}.json").unlink()
        (PENDING / f"{slug}.png").unlink(missing_ok=True)
        if a.note:
            fb.setdefault(slug, []).append(a.note)
        print(f"  rejected {t['name']}" + (f" ({a.note})" if a.note else ""))
    FEEDBACK.write_text(json.dumps(fb, indent=1))
    write_pending_md()
    write_queue()
    print("Rejected creatures are back in art/queue.md with the note added to their prompt.")


def add_commands(sub):
    p = sub.add_parser("queue", help="list what needs art next (art/queue.md, art/queue.json)")
    p.add_argument("--show", type=int, default=15, help="how many to print")
    p.set_defaults(fn=cmd_queue)
    p = sub.add_parser("inbox", help="convert images in art/inbox/ into minis waiting for review")
    p.set_defaults(fn=cmd_inbox)
    for name, fn in (("approve", cmd_approve), ("reject", cmd_reject)):
        p = sub.add_parser(name)
        p.add_argument("slugs", nargs="*")
        p.add_argument("--all", action="store_true")
        p.add_argument("--except", dest="except_", nargs="*")
        if name == "reject":
            p.add_argument("--note", help="what was wrong; added to the creature's next prompt")
        p.set_defaults(fn=fn)
