"""Recover true pixel art from an upscaled, blurry, off-grid image (typical AI output).

foreground_mask -> detect_grid -> sample_cells gives an (H, W) grid of colours at native
art resolution. Native-resolution input (e.g. Dungeon Crawl tiles) passes straight
through with a cell size of 1.
"""
from __future__ import annotations

import numpy as np
from PIL import Image, ImageDraw

from wb_common import srgb_to_lab, hexcol


def load_rgba(path) -> np.ndarray:
    return np.array(Image.open(path).convert("RGBA"))


# ------------------------------------------------------------ background
def foreground_mask(a: np.ndarray, tol: float = 20.0, mode: str = "auto"):
    """Real transparency when present; otherwise key out the dominant border colour.
    Saturated keys (magenta/green screen) are removed everywhere so enclosed gaps go
    too; neutral backgrounds are flood-filled from the border so white details stay."""
    alpha = a[..., 3]
    if (alpha < 128).mean() > 0.02:
        return alpha >= 128, "used the alpha channel"
    rgb = a[..., :3].astype(np.float64)
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    q = (border // 16).astype(int)
    keys = q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2]
    vals, counts = np.unique(keys, return_counts=True)
    bg = border[keys == vals[np.argmax(counts)]].mean(0)
    bg_lab = srgb_to_lab(bg)
    lab = srgb_to_lab(rgb)
    similar = np.linalg.norm(lab - bg_lab, axis=-1) < tol
    if mode == "global" or (mode in ("auto", "all-shadow") and np.hypot(bg_lab[1], bg_lab[2]) > 60):
        shadow = key_shadow(lab, bg_lab, similar, everything=mode == "all-shadow")
        note = f"keyed out {hexcol(bg)} everywhere"
        if shadow.any():
            note += f"; removed a {int(shadow.sum())} px cast shadow in darker {hexcol(bg)}"
        return ~(similar | shadow), note
    im = Image.fromarray((similar * 255).astype(np.uint8), "L").copy()  # copy: Pillow 13 fromarray images ignore floodfill
    h, w = similar.shape
    px = im.load()
    for s in [(x, 0) for x in range(w)] + [(x, h - 1) for x in range(w)] + \
             [(0, y) for y in range(h)] + [(w - 1, y) for y in range(h)]:
        if px[s] == 255:
            ImageDraw.floodfill(im, s, 128)
    return np.array(im) != 128, f"flood-filled background {hexcol(bg)} from the border"


def key_shadow(lab: np.ndarray, bg_lab: np.ndarray, bg: np.ndarray, max_steps: int = 2000,
               everything: bool = False) -> np.ndarray:
    """Image models paint a cast shadow under the creature in a darker shade of the key colour, even when
    asked not to; left in, it becomes a ground slab in the mini. Shadow = darker than the key, same hue
    (within 25 degrees), still clearly coloured, and connected to the background (so a pink face or a
    purple cloak inside the creature's outline stays). Only solid patches count: the thin blended fringe
    where the key meets a dark outline is the same colour and must stay for grid detection."""
    hue = np.arctan2(lab[..., 2], lab[..., 1])
    dh = np.abs((hue - np.arctan2(bg_lab[2], bg_lab[1]) + np.pi) % (2 * np.pi) - np.pi)
    cand = (dh < np.radians(25)) & (np.hypot(lab[..., 1], lab[..., 2]) > 20) & (lab[..., 0] < bg_lab[0] - 5) & ~bg
    if not cand.any():
        return cand
    reach = bg.copy()
    for _ in range(max_steps):                      # grow the background into touching shadow pixels
        grown = reach.copy()
        grown[1:] |= reach[:-1]; grown[:-1] |= reach[1:]
        grown[:, 1:] |= reach[:, :-1]; grown[:, :-1] |= reach[:, 1:]
        grown &= bg | cand
        if (grown == reach).all():
            break
        reach = grown
    shadow = reach & cand
    core = shadow.copy()                            # opening: erode 4 px, then grow back inside the shadow
    for _ in range(4):
        e = core.copy()
        e[1:] &= core[:-1]; e[:-1] &= core[1:]; e[:, 1:] &= core[:, :-1]; e[:, :-1] &= core[:, 1:]
        e[0] = e[-1] = False; e[:, 0] = e[:, -1] = False
        core = e
    for _ in range(6):
        g = core.copy()
        g[1:] |= core[:-1]; g[:-1] |= core[1:]; g[:, 1:] |= core[:, :-1]; g[:, :-1] |= core[:, 1:]
        core = g & shadow
    return core if everything else ground_only(core, bg, lab)


def _blobs(m: np.ndarray, k: int = 4):
    """Connected patches of a mask, found on k-px blocks: (label image at block size, [None, (y0, y1, x0, x1), ...])."""
    h, w = m.shape
    hb, wb = -(-h // k), -(-w // k)
    pad = np.zeros((hb * k, wb * k), bool); pad[:h, :w] = m
    occ = pad.reshape(hb, k, wb, k).any(axis=(1, 3))
    label, boxes = np.zeros((hb, wb), int), [None]
    for y0, x0 in zip(*np.nonzero(occ)):
        if label[y0, x0]:
            continue
        n = len(boxes); label[y0, x0] = n; stack = [(y0, x0)]; b = [y0, y0, x0, x0]
        while stack:
            y, x = stack.pop()
            b = [min(b[0], y), max(b[1], y), min(b[2], x), max(b[3], x)]
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < hb and 0 <= xx < wb and occ[yy, xx] and not label[yy, xx]:
                    label[yy, xx] = n; stack.append((yy, xx))
        boxes.append(b)
    return label, boxes


def ground_only(shadow: np.ndarray, bg: np.ndarray, lab: np.ndarray, k: int = 4) -> np.ndarray:
    """Keep only the patches that look like a cast shadow: wide, flat and at the creature's feet, or background
    that gets darker towards the edge of the picture. Dark red or purple legs, wings and cloaks are nearly the
    key colour too, and used to be wiped out with the shadow. A shadow that touches something like that is told
    apart by being one flat shade."""
    if not shadow.any():
        return shadow
    h, w = shadow.shape
    big = lambda m: np.repeat(np.repeat(m, k, 0), k, 1)[:h, :w]
    label, boxes = _blobs(shadow, k)
    hb, wb = label.shape
    edge = np.array([False] + [b[0] == 0 or b[2] == 0 or b[1] == hb - 1 or b[3] == wb - 1 for b in boxes[1:]])
    rest = ~bg & ~(shadow & big(edge[label]))
    rows, cols = np.nonzero(rest.sum(1) > 3)[0], np.nonzero(rest.sum(0) > 3)[0]
    if not len(rows) or not len(cols):
        return shadow & False
    top, tall, wide = rows.min(), rows.max() - rows.min() + 1, cols.max() - cols.min() + 1

    def lies_flat(b, start, ratio, least=0.0):
        bw, bh = b[3] - b[2] + 1, b[1] - b[0] + 1
        return (b[0] * k - top) / tall > start and bw >= ratio * bh and bw * k >= least * wide

    flat = np.array([False] + [lies_flat(b, 0.6, 1.4) for b in boxes[1:]])
    out = shadow & big((edge | flat)[label])
    left = shadow & ~out
    for _ in range(4):                                 # the biggest one-shade areas still in doubt
        if left.sum() < 400:
            break
        q = np.round(lab[left] / 5).astype(int)
        vals, counts = np.unique(q, axis=0, return_counts=True)
        shade = lab[left][(q == vals[np.argmax(counts)]).all(1)].mean(0)
        one = left & (np.linalg.norm(lab - shade, axis=-1) < 6)
        lb, bx = _blobs(one, k)
        low = np.array([False] + [lies_flat(b, 0.4, 1.8, 0.4) for b in bx[1:]])
        out |= one & big(low[lb])
        left &= ~one
    return out


# ------------------------------------------------------------ grid detection
def _profiles(a: np.ndarray, fg: np.ndarray):
    lab = srgb_to_lab(a[..., :3])
    lab[~fg] = (-120.0, 0.0, 0.0)          # background acts as its own distinct colour
    dx = np.linalg.norm(np.diff(lab, axis=1), axis=-1)
    dy = np.linalg.norm(np.diff(lab, axis=0), axis=-1)
    # Only count real colour steps: per-pixel noise would otherwise add a large flat
    # floor to every column sum and bury the cell boundaries.
    t = max(8.0, 3.0 * float(np.median(np.concatenate([dx.ravel(), dy.ravel()]))))
    px = np.where(dx > t, dx, 0.0).sum(0)            # boundary at x = i + 1
    py = np.where(dy > t, dy, 0.0).sum(1)
    return px, py


def _peaks(prof: np.ndarray, sep: int = 3):
    """Strong local maxima (non-max suppressed). Returns (positions, weights)."""
    if prof.max() <= 0:
        return np.array([]), np.array([])
    # light smoothing + a fairly high threshold drop noise and JPEG 8x8 block seams;
    # squared weights let the strong cell boundaries dominate the vote
    sp = np.convolve(prof, np.ones(3) / 3, "same")
    thr = 0.25 * np.percentile(sp[sp > 0], 95)
    cand = [i for i in range(1, len(sp) - 1)
            if sp[i] >= thr and sp[i] >= sp[i - 1] and sp[i] >= sp[i + 1]]
    cand.sort(key=lambda i: -sp[i])
    kept = []
    for i in cand:
        if all(abs(i - j) > sep for j in kept):
            kept.append(i)
    kept.sort()
    pos = np.array(kept, float) + 1.0     # boundary coordinate
    w = sp[kept].astype(float) ** 2
    return pos, w


def _explained(pos, w, s):
    """Best fraction of edge weight that sits on a lattice of period s, and its phase."""
    tol = max(1.5, 0.12 * s)
    r = np.mod(pos, s)
    d = np.abs(r[:, None] - r[None, :])
    d = np.minimum(d, s - d)                       # circular distance between residues
    score = (w[None, :] * (d < tol)).sum(1)        # each peak's residue as a phase guess
    k = int(np.argmax(score))
    # Discount what a random lattice would catch anyway: fine grids "explain" every
    # edge by accident, so score = how far above chance this period does.
    chance = min(1.0, 2 * tol / s)
    if chance >= 1.0:
        return 0.0, r[k]
    return max(0.0, (score[k] / w.sum() - chance) / (1 - chance)), r[k]


def _fit(pos, s, phase):
    """Least-squares refinement of (s, phase) from the peaks near the lattice."""
    k = np.round((pos - phase) / s)
    ok = np.abs(pos - (phase + k * s)) < max(1.5, 0.15 * s)
    if ok.sum() < 3 or len(np.unique(k[ok])) < 2:
        return s, phase
    A = np.stack([k[ok], np.ones(ok.sum())], 1)
    (s2, ph2), *_ = np.linalg.lstsq(A, pos[ok], rcond=None)
    return float(s2), float(ph2)


def detect_grid(a: np.ndarray, fg: np.ndarray):
    """Return (cell, phase_x, phase_y, confidence 0-1).

    Lattices whose period divides the true cell (s/2, s/3...) explain the edges as
    well as the true one; multiples (2s, 3s) explain only part. So we take the
    LARGEST period that still explains nearly all edge weight in both directions."""
    ys, xs = np.nonzero(fg)
    m = 4
    y0, x0 = max(0, ys.min() - m), max(0, xs.min() - m)
    y1, x1 = min(a.shape[0], ys.max() + 1 + m), min(a.shape[1], xs.max() + 1 + m)
    px, py = _profiles(a[y0:y1, x0:x1], fg[y0:y1, x0:x1])
    (pxs, wx), (pys, wy) = _peaks(px), _peaks(py)
    if len(pxs) < 3 or len(pys) < 3:
        return 1.0, 0.0, 0.0, 0.0
    cands = np.arange(4.0, min(x1 - x0, y1 - y0) / 4, 0.05)
    ex = np.array([_explained(pxs, wx, s)[0] for s in cands])
    ey = np.array([_explained(pys, wy, s)[0] for s in cands])
    both = (ex + ey) / 2
    good = np.nonzero(both >= 0.9 * both.max())[0]
    i = good.max()
    # the largest qualifying period; take the best-scoring value in its neighbourhood
    win = good[good >= i - 8]
    i = win[np.argmax(both[win])]
    s = float(cands[i])
    _, phx = _explained(pxs, wx, s)
    _, phy = _explained(pys, wy, s)
    sx, phx = _fit(pxs, s, phx)
    sy, phy = _fit(pys, s, phy)
    s = (sx + sy) / 2
    return s, phx + x0, phy + y0, float(both[i])


# ------------------------------------------------------------ sampling
def sample_cells(a: np.ndarray, fg: np.ndarray, s: float, phx: float, phy: float):
    """(rgb HxWx3, opaque HxW) using the central half of each cell."""
    if s <= 1.01:
        ys, xs = np.nonzero(fg)
        sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
        return a[sl][..., :3].astype(float), fg[sl]
    ys, xs = np.nonzero(fg)
    kx0 = int(np.floor((xs.min() - phx) / s)) - 1
    kx1 = int(np.ceil((xs.max() + 1 - phx) / s)) + 1
    ky0 = int(np.floor((ys.min() - phy) / s)) - 1
    ky1 = int(np.ceil((ys.max() + 1 - phy) / s)) + 1
    H, W = ky1 - ky0, kx1 - kx0
    rgb, opaque = np.zeros((H, W, 3)), np.zeros((H, W), bool)
    for j in range(H):
        ya = phy + (ky0 + j) * s
        r0, r1 = max(int(np.floor(ya + 0.25 * s)), 0), min(int(np.ceil(ya + 0.75 * s)), a.shape[0])
        if r1 <= r0:
            continue
        for i in range(W):
            xa = phx + (kx0 + i) * s
            c0, c1 = max(int(np.floor(xa + 0.25 * s)), 0), min(int(np.ceil(xa + 0.75 * s)), a.shape[1])
            if c1 <= c0:
                continue
            f = fg[r0:r1, c0:c1]
            if f.mean() >= 0.5:
                opaque[j, i] = True
                rgb[j, i] = np.median(a[r0:r1, c0:c1, :3][f], axis=0)
    ys, xs = np.nonzero(opaque)
    sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
    return rgb[sl], opaque[sl]


def drop_stray_marks(fg: np.ndarray, frac: float = 0.02, k: int = 8):
    """Image models sometimes add a fake signature or logo in a corner. Left in, it stretches the art's
    bounding box and the creature gets shrunk to fit. Drop foreground blobs (grouped at k-px blocks, so
    nearby bits stay together) smaller than `frac` of the biggest one. Returns (mask, px dropped)."""
    h, w = fg.shape
    hb, wb = -(-h // k), -(-w // k)
    pad = np.zeros((hb * k, wb * k), bool)
    pad[:h, :w] = fg
    blocks = pad.reshape(hb, k, wb, k)
    occ = blocks.any(axis=(1, 3))
    weight = blocks.sum(axis=(1, 3))
    label = np.zeros((hb, wb), int)
    sizes = [0]
    for y0, x0 in zip(*np.nonzero(occ)):
        if label[y0, x0]:
            continue
        n = len(sizes)
        label[y0, x0] = n
        stack, total = [(y0, x0)], 0
        while stack:
            y, x = stack.pop()
            total += weight[y, x]
            for yy in range(max(y - 1, 0), min(y + 2, hb)):
                for xx in range(max(x - 1, 0), min(x + 2, wb)):
                    if occ[yy, xx] and not label[yy, xx]:
                        label[yy, xx] = n
                        stack.append((yy, xx))
        sizes.append(total)
    sizes = np.array(sizes)
    keep = sizes >= frac * sizes.max()
    keep[0] = False
    full = np.repeat(np.repeat(keep[label], k, 0), k, 1)[:h, :w]
    out = fg & full
    return out, int(fg.sum() - out.sum())


def pixelate(path, cell: float | None = None, cells_wide: int | None = None, bg_mode: str = "auto"):
    """Returns (rgb, opaque, info)."""
    a = load_rgba(path)
    fg, bginfo = foreground_mask(a, mode=bg_mode)
    if fg.sum() == 0:
        raise SystemExit(f"{path}: nothing left after background removal")
    native = max(a.shape[:2]) <= 256   # small images are already 1 px per art pixel
    if not native:
        fg, stray = drop_stray_marks(fg)
        if stray > 200:
            bginfo +=f"; ignored {stray} px of stray marks away from the creature (a signature or logo?)"
    ys, xs = np.nonzero(fg)
    conf = None
    if cells_wide:
        s = (xs.max() + 1 - xs.min()) / cells_wide
        _, phx, phy, _ = (s, xs.min(), ys.min(), None)
    elif cell:
        s, phx, phy = float(cell), float(xs.min()), float(ys.min())
    elif native:
        s, phx, phy = 1.0, 0.0, 0.0
    else:
        s, phx, phy, conf = detect_grid(a, fg)
    rgb, opaque = sample_cells(a, fg, s, phx, phy)
    info = {"path": str(path), "source_px": [a.shape[1], a.shape[0]], "background": bginfo,
            "cell_px": round(s, 3), "phase": [round(phx, 2), round(phy, 2)],
            "grid_confidence": None if conf is None else round(conf, 3),
            "native": bool(s <= 1.01), "art_px": [opaque.shape[1], opaque.shape[0]]}
    return rgb, opaque, info


def grid_overlay(path, info, out_path, max_side=900):
    im = Image.open(path).convert("RGB")
    s, (phx, phy) = info["cell_px"], info["phase"]
    d = ImageDraw.Draw(im)
    if s >= 3:
        x = phx % s
        while x < im.width:
            d.line([(x, 0), (x, im.height)], fill=(0, 255, 255))
            x += s
        y = phy % s
        while y < im.height:
            d.line([(0, y), (im.width, y)], fill=(0, 255, 255))
            y += s
    if max(im.size) > max_side:
        k = max_side / max(im.size)
        im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS)
    im.save(out_path)
