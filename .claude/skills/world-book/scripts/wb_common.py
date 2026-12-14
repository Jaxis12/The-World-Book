"""Shared spec, paths and colour helpers for The World Book pipeline."""
from __future__ import annotations

import json
import re
from pathlib import Path

import numpy as np

SKILL_DIR = Path(__file__).resolve().parent.parent
REPO = SKILL_DIR.parent.parent.parent            # <repo>/.claude/skills/world-book
DOCS = REPO / "docs"
ART = REPO / "art"
TEMPLATES = ART / "templates"

# ---------------------------------------------------------------- the physical spec
PX_PER_INCH = 32
PIXEL_MM = 25.4 / PX_PER_INCH                    # 0.79375 mm, identical for every mini
# max art width in pixels and base diameter in inches, by D&D size
SIZES = {
    "Tiny":       {"max_px": 32,  "base_in": 1},
    "Small":      {"max_px": 32,  "base_in": 1},
    "Medium":     {"max_px": 32,  "base_in": 1},
    "Large":      {"max_px": 64,  "base_in": 2},
    "Huge":       {"max_px": 96,  "base_in": 3},
    "Gargantuan": {"max_px": 128, "base_in": 4},
}
# Integer upscale for fixed-size source tiles (Dungeon Crawl tiles are all 32 px)
TILE_SCALE = {"Tiny": 1, "Small": 1, "Medium": 1, "Large": 2, "Huge": 3, "Gargantuan": 4}
# Suggested art width when asking an image generator for a new creature
# "Black as a colour": any pixel this close to black (anywhere, not just the edge) is printed in
# the outline filament. Inside the art that means a hole down to the outline layer, so it costs
# no extra filament swap: outline + 3 tones = 4 colours that the art can actually use.
BLACK_L = 22        # Lab lightness below this ...
BLACK_CHROMA = 14   # ... and chroma below this = "black"

# A row of outline colour under the feet (the art's bottom two rows), so feet, shadow and the
# pole are one piece. At least as wide as the pole, which is centred under it.
GROUND_PX = 1
POLE_W_MM = 6
BRACE_MAX_PX = 8      # gaps above the pole up to this tall get filled black (see template.add_ground)
GROUND_MIN_MM = 10   # the ground line always covers at least this much, centred under the model (pole + 2 mm each side)

GEN_WIDTH = {"Tiny": 16, "Small": 24, "Medium": 32, "Large": 64, "Huge": 96, "Gargantuan": 128}

TONES = ("L", "M", "D")                          # light, mid, dark (by lightness)
OUTLINE = "O"
EMPTY = "."


def norm_size(size: str | None) -> str:
    s = (size or "Medium").strip().split()[0].split("/")[0].capitalize()
    if s not in SIZES:
        raise SystemExit(f"Unknown size '{size}'. Use one of: {', '.join(SIZES)}")
    return s


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


# ---------------------------------------------------------------- colour
def srgb_to_lab(rgb) -> np.ndarray:
    c = np.asarray(rgb, dtype=np.float64) / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], axis=-1)


def hexcol(rgb) -> str:
    return "#%02X%02X%02X" % tuple(int(v) for v in rgb)


# ---------------------------------------------------------------- creature data
def creatures() -> list[dict]:
    p = DOCS / "data" / "creatures.json"
    return json.loads(p.read_text())["creatures"] if p.exists() else []


def find_creature(name: str) -> dict | None:
    n, s = name.strip().lower(), slugify(name)
    for c in creatures():
        if c["name"].lower() == n or c["slug"] == s:
            return c
    return None
