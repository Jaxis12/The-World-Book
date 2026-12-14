"""Dungeon Crawl Stone Soup tiles: shadow stripping and name matching.

Tiles come from the curated CC0 export at https://github.com/crawl/tiles
(releases/Nov-2015/mon), which excludes every tile with unclear licensing.
"""
from __future__ import annotations

import difflib
import re
from pathlib import Path

import numpy as np

N8 = [(dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]


def strip_shadow(rgba: np.ndarray):
    """DCSS draws drop shadows in the same pure black as outlines. A shadow is black
    that touches no colour at all (8-neighbourhood), touches the outside, and sits in
    the lower half of the sprite. Remove it; black pixels hugging colour stay as outline.
    Returns (rgba, removed_px)."""
    a = rgba.copy()
    op = a[..., 3] >= 128
    black = op & (a[..., :3].astype(int).sum(-1) <= 6)
    colour = op & ~black
    h, w = op.shape
    pc = np.pad(colour, 1)
    near_colour = np.zeros_like(op)
    for dy, dx in N8:
        near_colour |= pc[1 + dy:1 + dy + h, 1 + dx:1 + dx + w]
    deep = black & ~near_colour
    ys = np.nonzero(op)[0]
    if not len(ys):
        return a, 0
    mid = (ys.min() + ys.max()) / 2
    seen = np.zeros_like(deep)
    removed = 0
    po = np.pad(op, 1)
    for y0, x0 in zip(*np.nonzero(deep)):
        if seen[y0, x0]:
            continue
        comp, st = [], [(y0, x0)]
        seen[y0, x0] = True
        while st:
            y, x = st.pop()
            comp.append((y, x))
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < h and 0 <= xx < w and deep[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True
                    st.append((yy, xx))
        cy = np.mean([c[0] for c in comp])
        touches_out = any(not po[1 + y + dy, 1 + x + dx] for y, x in comp
                          for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)))
        if touches_out and cy > mid:
            for y, x in comp:
                a[y, x, 3] = 0
            removed += len(comp)
    # black pixels now dangling outside the creature (former shadow rim)
    for _ in range(3):
        op = a[..., 3] >= 128
        black = op & (a[..., :3].astype(int).sum(-1) <= 6)
        colour = op & ~black
        pc = np.pad(colour, 1)
        near = np.zeros_like(op)
        for dy, dx in N8:
            near |= pc[1 + dy:1 + dy + h, 1 + dx:1 + dx + w]
        dangling = black & ~near
        yy = np.nonzero(dangling)[0]
        dangling[:int(mid)] = False
        if not dangling.any():
            break
        a[dangling, 3] = 0
        removed += int(dangling.sum())
    return a, removed


# ------------------------------------------------------------------ matching
ALIASES = {
    # SRD name -> DCSS tile stem (hand-checked obvious equivalents)
    "giant-rat": "rat", "dire-wolf": "warg", "warrior-infantry": "human", "commoner": "human",
    "hobgoblin-warrior": "hobgoblin", "goblin-warrior": "goblin", "goblin-boss": "goblin",
    "bugbear-warrior": "orc_warrior", "orc": "orc", "skeleton": "skeleton_humanoid_large",
    "zombie": "zombie_humanoid_large", "mummy": "mummy", "wight": "wight", "ghost": "ghost",
    "vampire-vampire-form": "vampire", "vampire-spawn": "vampire", "werewolf-wolf-form": "wolf",
    "giant-spider": "giant_mite", "red-dragon-wyrmling": "fire_drake", "adult-red-dragon": "dragon",
    "ancient-red-dragon": "dragon", "young-red-dragon": "dragon", "adult-white-dragon": "ice_dragon",
    "young-white-dragon": "ice_dragon", "adult-gold-dragon": "golden_dragon", "fire-giant": "fire_giant",
    "frost-giant": "frost_giant", "hill-giant": "hill_giant", "stone-giant": "stone_giant",
    "cyclops": "cyclops", "ettin": "ettin", "ogre": "ogre", "troll": "troll", "minotaur": "minotaur",
}


def tile_index(root: Path) -> dict[str, Path]:
    idx = {}
    for p in sorted(root.rglob("*.png")):
        idx.setdefault(p.stem.lower(), p)
    return idx


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")


def match(creature: dict, idx: dict[str, Path]):
    """Return (tile_path, how) or (None, None). 'exact'/'alias' are safe to auto-use;
    'fuzzy' needs a human look."""
    slug = creature["slug"]
    stem = _norm(creature["name"])
    if slug in ALIASES and ALIASES[slug] in idx:
        return idx[ALIASES[slug]], "alias"
    if stem in idx:
        return idx[stem], "exact"
    close = difflib.get_close_matches(stem, list(idx), n=1, cutoff=0.82)
    if close:
        return idx[close[0]], "fuzzy"
    return None, None
