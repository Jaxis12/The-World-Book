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
# SRD creature name -> tile stem. Picked by eye from the tile sheets: the shape has to read as that
# creature once recoloured into a theme (source colours don't matter). Exact name matches need no entry.
ALIASES_BY_NAME = {
    # beasts
    "Giant Bat": "megabat", "Swarm of Bats": "bat", "Vampire, Bat Form": "megabat",
    "Brown Bear": "black_bear", "Werebear, Bear Form": "black_bear",
    "Boar": "hog", "Giant Boar": "hog", "Wereboar, Boar Form": "hog",
    "Constrictor Snake": "ball_python", "Giant Constrictor Snake": "anaconda",
    "Poisonous Snake": "adder", "Venomous Snake": "adder", "Swarm of Poisonous Snakes": "adder",
    "Swarm of Venomous Snakes": "adder", "Giant Poisonous Snake": "black_mamba",
    "Giant Venomous Snake": "black_mamba", "Mammoth": "elephant_dire",
    "Frog": "giant_frog", "Giant Toad": "spiny_frog", "Giant Fire Beetle": "boulder_beetle",
    "Giant Lizard": "iguana", "Lizard": "giant_newt", "Giant Scorpion": "emperor_scorpion",
    "Giant Spider": "tarantella", "Giant Wolf Spider": "wolf_spider", "Phase Spider": "orb_spider",
    "Swarm of Spiders": "spider", "Giant Wasp": "yellow_wasp", "Swarm of Wasps": "yellow_wasp",
    "Hyena": "jackal", "Giant Hyena": "jackal", "Mastiff": "hound",
    "Dire Wolf": "wolf", "Winter Wolf": "wolf", "Worg": "wolf", "Werewolf, Wolf Form": "wolf",
    "Reef Shark": "shark", "Hunter Shark": "shark", "Giant Shark": "shark",
    "Stirge": "vampire_mosquito", "Kraken": "kraken_head", "Dragon Turtle": "alligator_snapping_turtle",
    "Purple Worm": "worm",
    # undead
    "Zombie": "bog_body", "Ogre Zombie": "zombie_ogre", "Ghast": "necrophage",
    "Skeleton": "skeleton_humanoid_large", "Warhorse Skeleton": "skeleton_quadruped_large",
    "Specter": "silent_spectre", "Wraith": "shadow_wraith", "Vampire Spawn": "vampire",
    "Vampire": "vampire_knight", "Vampire, Vampire Form": "vampire_knight",
    # oozes, plants
    "Black Pudding": "death_ooze", "Ochre Jelly": "jelly", "Gray Ooze": "ooze",
    "Awakened Tree": "treant", "Awakened Shrub": "bush2", "Shrieker": "wandering_mushroom",
    "Shrieker Fungus": "wandering_mushroom", "Violet Fungus": "deathcap", "Gibbering Mouther": "macabre_mass",
    # fiends, celestials, elementals, constructs
    "Imp": "crimson_imp", "Barbed Devil": "red_devil", "Pit Fiend": "brimstone_fiend", "Balor": "balrug",
    "Deva": "daeva", "Planetar": "angel", "Solar": "seraph", "Efreeti": "efreet",
    "Stone Golem": "guardian_golem", "Doppelganger": "shapeshifter",
    "Animated Flying Sword": "spectral_lbl", "Flying Sword": "spectral_lbl",
    # giants and kin
    "Troll": "deep_troll", "Oni": "ogre_mage", "Storm Giant": "titan",
    "Gnoll Warrior": "gnoll", "Gnoll Pack Lord": "gnoll_sergeant", "Kobold Warrior": "kobold",
    "Goblin Minion": "goblin", "Goblin Warrior": "goblin", "Goblin Boss": "goblin",
    "Hobgoblin Warrior": "hobgoblin", "Hobgoblin Captain": "hobgoblin",
    "Orc War Chief": "orc_knight",
    # monstrosities, dragons
    "Hydra": "hydra5", "Spirit Naga": "naga_mage", "Guardian Naga": "greater_naga",
    "Merfolk Skirmisher": "merfolk", "Sphinx of Wonder": "sphinx", "Sphinx of Lore": "sphinx",
    "Sphinx of Valor": "sphinx", "Androsphinx": "sphinx", "Gynosphinx": "sphinx",
    # humanoid NPCs
    "Commoner": "human", "Guard": "vault_guard", "Guard Captain": "vault_warden", "Knight": "vault_sentinel",
    "Warrior Infantry": "joseph", "Warrior Veteran": "frederick", "Cultist": "necromancer",
    "Cultist Fanatic": "sigmund", "Mage": "boris", "Archmage": "deep_elf_high_priest",
    "Priest": "mennas", "Priest Acolyte": "josephine", "Bandit": "maurice", "Bandit Captain": "harold",
    "Berserker": "rupert", "Gladiator": "norris", "Assassin": "sonja", "Tough": "terence",
    "Tough Boss": "edmund", "Scout": "deep_elf_master_archer", "Drow": "deep_elf_fighter",
    "Duergar": "deep_dwarf",
}
_DRAGON = {"Red": "golden_dragon", "Gold": "golden_dragon", "Brass": "golden_dragon",
           "Blue": "storm_dragon", "Bronze": "storm_dragon", "White": "ice_dragon",
           "Silver": "quicksilver_dragon", "Copper": "quicksilver_dragon",
           "Black": "shadow_dragon", "Green": "swamp_dragon"}
for _col, _stem in _DRAGON.items():
    for _age in ("{} Dragon Wyrmling", "Young {} Dragon", "Adult {} Dragon", "Ancient {} Dragon"):
        ALIASES_BY_NAME[_age.format(_col)] = _stem


def tile_index(root: Path) -> dict[str, Path]:
    idx = {}
    for p in sorted(root.rglob("*.png")):
        idx.setdefault(p.stem.lower(), p)
    return idx


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")


def match(creature: dict, idx: dict[str, Path]):
    """Return (tile_path, how) or (None, None). 'alias' and 'exact' are safe to auto-use;
    'fuzzy' is only a suggestion for a human to look at."""
    alias = ALIASES_BY_NAME.get(creature["name"])
    if alias and alias in idx:
        return idx[alias], "alias"
    stem = _norm(creature["name"])
    if stem in idx:
        return idx[stem], "exact"
    close = difflib.get_close_matches(stem, list(idx), n=1, cutoff=0.82)
    if close:
        return idx[close[0]], "fuzzy"
    return None, None


def bad_aliases(idx):
    return sorted({v for v in ALIASES_BY_NAME.values() if v not in idx})
