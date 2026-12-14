"""Colour pixels -> World Book template: every pixel is outline (O), light (L), mid (M),
dark (D) or empty (.). Colours are applied later from a theme, by lightness."""
from __future__ import annotations

import numpy as np
from PIL import Image

from wb_common import POLE_W_MM, PIXEL_MM, GROUND_PX, GROUND_MIN_MM, BRACE_MAX_PX, BLACK_L, BLACK_CHROMA, EMPTY, OUTLINE, SIZES, norm_size, srgb_to_lab

N4 = ((0, 1), (0, -1), (1, 0), (-1, 0))


# ------------------------------------------------------------ helpers
def boundary(mask: np.ndarray) -> np.ndarray:
    """Opaque pixels with a transparent (or off-image) 4-neighbour."""
    p = np.pad(mask, 1)
    inner = p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return mask & ~inner


def ring(mask: np.ndarray) -> np.ndarray:
    """Empty pixels 4-adjacent to the shape (where a new outline would go)."""
    p = np.pad(mask, 1)
    near = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return near & ~mask


def components(mask: np.ndarray):
    lab = np.zeros(mask.shape, int)
    n = 0
    h, w = mask.shape
    for y0, x0 in zip(*np.nonzero(mask)):
        if lab[y0, x0]:
            continue
        n += 1
        st = [(y0, x0)]
        lab[y0, x0] = n
        while st:
            y, x = st.pop()
            for dy, dx in N4:
                yy, xx = y + dy, x + dx
                if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = n
                    st.append((yy, xx))
    return lab, n


def diagonal_joints(mask: np.ndarray):
    a, b, c, d = mask[:-1, :-1], mask[:-1, 1:], mask[1:, :-1], mask[1:, 1:]
    return [(int(y), int(x)) for y, x in zip(*np.nonzero((a & d & ~b & ~c) | (b & c & ~a & ~d)))]


def cluster_tones(lab: np.ndarray, k: int = 3) -> np.ndarray:
    """Ward-style agglomerative clustering of Lab colours into <= k groups.
    Returns labels 0..n-1 sorted light -> dark."""
    q = np.round(lab / 2) * 2
    uniq, inv, counts = np.unique(q, axis=0, return_inverse=True, return_counts=True)
    inv = inv.reshape(-1)
    if len(uniq) > 200:   # pre-group by coarse quantisation to keep it fast
        coarse = np.round(uniq / 8) * 8
        cu, cinv = np.unique(coarse, axis=0, return_inverse=True)
        groups = [list(np.nonzero(cinv.reshape(-1) == i)[0]) for i in range(len(cu))]
    else:
        groups = [[i] for i in range(len(uniq))]
    cl = []
    for g in groups:
        w = counts[g]
        cl.append([np.average(uniq[g], axis=0, weights=w), float(w.sum()), g])
    while len(cl) > k:
        C = np.array([c[0] for c in cl])
        n = np.array([c[1] for c in cl])
        D = np.linalg.norm(C[:, None] - C[None], axis=-1)
        cost = (n[:, None] * n[None] / (n[:, None] + n[None])) * D ** 2
        np.fill_diagonal(cost, np.inf)
        i, j = np.unravel_index(np.argmin(cost), cost.shape)
        a, b = cl[i], cl[j]
        m = [(a[0] * a[1] + b[0] * b[1]) / (a[1] + b[1]), a[1] + b[1], a[2] + b[2]]
        cl = [c for t, c in enumerate(cl) if t not in (i, j)] + [m]
    cl.sort(key=lambda c: -c[0][0])          # light first
    u2c = np.zeros(len(uniq), int)
    for ci, c in enumerate(cl):
        u2c[c[2]] = ci
    return u2c[inv], len(cl)


# ------------------------------------------------------------ main
def make_template(rgb: np.ndarray, opaque: np.ndarray, size: str, scale: int = 1,
                  outline_mode: str = "auto", black_detail: bool = True, base: bool = True):
    """Returns (grid of chars HxW, report dict).

    base=False (all ChatGPT art) keeps the art clean: no ground line, stems or brace. The stand is
    added later by `with_base` when the site data is built, so the stand rule can change without
    touching the art."""
    size = norm_size(size)
    rep = {"notes": []}
    mask = opaque.copy()
    lab = srgb_to_lab(rgb)

    # 1. drop specks (tiny detached bits: sparks, stray pixels)
    cl, n = components(mask)
    if n > 1:
        sizes = np.bincount(cl.ravel())[1:]
        keep = np.zeros(n + 1, bool)
        keep[1:] = sizes >= max(4, 0.01 * mask.sum())
        keep[1 + int(np.argmax(sizes))] = True
        dropped = int(sizes[~keep[1:]].sum())
        mask &= keep[cl]
        if dropped:
            rep["notes"].append(f"removed {dropped} px of tiny detached specks")

    # 2. outline: recognise one, or add one
    edge = boundary(mask)
    L = lab[..., 0]
    edge_dark = edge & (L < 35)
    frac = edge_dark.sum() / max(edge.sum(), 1)
    has_outline = outline_mode == "keep" or (outline_mode == "auto" and frac >= 0.6)
    grid = np.full(mask.shape, EMPTY, dtype="<U1")
    if has_outline:
        outline = mask & edge
        rep["outline"] = f"recognised built-in outline ({frac:.0%} of the edge was dark)"
    else:
        max_px = SIZES[size]["max_px"]
        if mask.shape[1] * scale + 2 <= max_px:   # room to grow a ring around it
            mask = np.pad(mask, 1)
            lab = np.pad(lab, ((1, 1), (1, 1), (0, 0)))
            L = lab[..., 0]
            grid = np.full(mask.shape, EMPTY, dtype="<U1")
            r = ring(mask)
            mask = mask | r
            outline = r.copy()
            rep["outline"] = "added a 1-px outline around the art"
        else:
            outline = boundary(mask)
            rep["outline"] = "turned the edge pixels into the outline (no room to grow)"
    # every edge pixel is outline, whatever it was
    outline |= boundary(mask)
    # black is a usable colour: near-black detail anywhere (eye sockets, mouths, shadows, inner
    # lines) prints in the outline filament as a recess down to the outline layer
    chroma = np.hypot(lab[..., 1], lab[..., 2])
    black = mask & ~outline & (L < BLACK_L) & (chroma < BLACK_CHROMA)
    if black_detail and black.any():
        outline |= black
        rep["notes"].append(f"{int(black.sum())} near-black detail px use the outline colour")
    grid[mask] = "?"
    grid[outline] = OUTLINE

    # 3. tones: everything else -> light / mid / dark by lightness
    inner = mask & ~outline
    if inner.any():
        labels, k = cluster_tones(lab[inner], 3)
        names = {1: ["M"], 2: ["L", "D"], 3: ["L", "M", "D"]}[k]
        vals = np.array(names)[labels]
        grid[inner] = vals
        rep["tones"] = k
    else:
        rep["tones"] = 0

    # 4. corner-only joints snap off: bridge them with outline
    nb = 0
    for _ in range(200):
        dj = diagonal_joints(grid != EMPTY)
        if not dj:
            break
        y, x = dj[0]
        for yy, xx in ((y + 1, x), (y, x + 1), (y, x), (y + 1, x + 1)):
            if grid[yy, xx] == EMPTY:
                grid[yy, xx] = OUTLINE
                nb += 1
                break
    if nb:
        rep["notes"].append(f"bridged {nb} corner-only joint(s) with outline")

    # 5. integer upscale for fixed-size tiles of big creatures
    if scale > 1:
        grid = np.repeat(np.repeat(grid, scale, 0), scale, 1)
        rep["notes"].append(f"upscaled {scale}x (32 px tile -> {SIZES[size]['base_in']}\" wide class)")

    ys, xs = np.nonzero(grid != EMPTY)
    grid = grid[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    if base:
        # Enlarged Dungeon Crawl tiles (Large and up) keep the older under-the-feet pole until they are
        # redrawn; Medium and smaller tiles are centred.
        grid, gr = add_ground(grid, centred=(scale == 1))
        rep.update(gr)
        if gr["stems"]:
            rep["notes"].append(f"added {len(gr['stems'])} black stem(s) joining floating art to the ground line")
    else:
        rep["base"] = "none"
    _, ncomp = components(grid != EMPTY)
    h, w = grid.shape
    rep.update({"w": w, "h": h, "pieces": ncomp,
                "too_wide": w > SIZES[size]["max_px"],
                "counts": {c: int((grid == c).sum()) for c in "OLMD"}})
    if ncomp > 1:
        rep["notes"].append(f"WARNING: art is in {ncomp} separate pieces; connect them before printing")
    if rep["too_wide"]:
        rep["notes"].append(f"WARNING: {w} px wide exceeds {SIZES[size]['max_px']} px for {size}")
    return grid, rep


def center_span(W: int) -> tuple[int, int]:
    """Pixel columns the ground line must always cover: GROUND_MIN_MM centred on the model's middle,
    which is where the pole hangs, so every mini sits centred on its base."""
    half = GROUND_MIN_MM / PIXEL_MM / 2
    x0 = max(0, int(np.floor(W / 2 - half)))
    x1 = min(W - 1, int(np.ceil(W / 2 + half)) - 1)
    return x0, x1


def add_ground(grid, centred: bool = True):
    """Add the 1-px black ground line under the art and join everything to it. Returns the grid and
    {"ground": [x0, x1], "stems": [...], "pole_px": pole centre in px from the left, "brace_px": n}.

    centred=False is the older rule, kept for enlarged Large+ tiles until they're redrawn: the bar
    runs under the feet only (at least pole-wide) and the pole hangs centred under the bar.

    centred=True: the pole hangs from the middle of the model. The line runs under the feet (whatever touches the art's bottom two rows) and always covers the
    centre span the pole hangs from; it is one unbroken bar from the outermost foot to the far side of
    the centre span. Any piece of art that still isn't connected to it (a flying creature above its
    shadow, a floating orb...) gets a 2-px black stem straight down to whatever is below it."""
    H, W = grid.shape
    feet = np.nonzero((grid[-2:] != EMPTY).any(0))[0]
    need = int(np.ceil(POLE_W_MM / PIXEL_MM))
    if centred:
        c0, c1 = center_span(W)
        x0, x1 = min(int(feet.min()), c0), max(int(feet.max()), c1)
    else:   # legacy (enlarged tiles): bar under the feet only, at least pole-wide; pole centred under it
        x0, x1 = int(feet.min()), int(feet.max())
        while x1 - x0 + 1 < min(need, W):
            if x1 < W - 1 and ((x1 - x0) % 2 == 0 or x0 == 0):
                x1 += 1
            else:
                x0 -= 1
    pole = W / 2 if centred else (x0 + x1 + 1) / 2
    ground = np.full((GROUND_PX, W), EMPTY)
    ground[:, x0:x1 + 1] = OUTLINE
    grid = np.vstack([grid, ground])
    if not centred:
        grid, gr = _join_floating(grid, x0, x1, W)
        gr.update({"pole_px": pole, "brace_px": 0})
        return grid, gr
    # brace: above the pole, fill the gap between the bar and the art (e.g. between the legs) so the
    # pole isn't hanging from a 0.8 mm strip. Only short gaps; anything higher is joined by a stem below.
    p0 = max(0, int(round(W / 2 - need / 2)))
    braced = 0
    for x in range(p0, min(W, p0 + need)):
        col = grid[:-GROUND_PX, x]
        filled = np.nonzero(col != EMPTY)[0]
        if len(filled) and len(col) - 1 - filled.max() <= BRACE_MAX_PX:
            grid[filled.max() + 1:-GROUND_PX, x] = OUTLINE
            braced += len(col) - 1 - filled.max()
    grid, gr = _join_floating(grid, x0, x1, W)
    gr.update({"pole_px": pole, "brace_px": int(braced)})
    return grid, gr


def _join_floating(grid, x0, x1, W):
    """Give every piece of art not joined to the ground bar a 2-px black stem down to what's below it."""
    stems = []
    for _ in range(50):
        lab, n = components(grid != EMPTY)
        if n <= 1:
            break
        base = lab[-1, (x0 + x1) // 2]
        # the floating piece whose lowest pixel is lowest goes first; it may land on another piece
        others = [k for k in range(1, n + 1) if k != base]
        k = max(others, key=lambda k: np.nonzero(lab == k)[0].max())
        ys, xs = np.nonzero(lab == k)
        cols = sorted(set(xs.tolist()))
        target = (W - 1) / 2 if xs.min() <= (W - 1) / 2 <= xs.max() else (xs.min() + xs.max()) / 2
        pairs = [(a, a + 1) for a in cols if a + 1 in cols] or [(a, a) for a in cols]
        pair = min(pairs, key=lambda p: abs((p[0] + p[1]) / 2 - target))
        for x in set(pair):
            y = int(ys[xs == x].max()) + 1
            while y < grid.shape[0] and grid[y, x] == EMPTY:
                grid[y, x] = OUTLINE
                y += 1
            if y == grid.shape[0]:          # reached the bottom beside the bar: lengthen the bar to it
                x0, x1 = min(x0, x), max(x1, x)
                grid[-GROUND_PX:, x0:x1 + 1] = OUTLINE
        stems.append(pair[0])
    return grid, {"ground": [x0, x1], "stems": stems}


def with_base(front, back=None):
    """Post-processing for art stored without a stand (ChatGPT art): add the current stand rule
    (centred ground line, brace, stems) to the front, and the same pixels, mirrored, to the back art.
    Returns (front, back or None, info)."""
    out, info = add_ground(front.copy(), centred=True)
    if back is None:
        return out, None, info
    b = np.vstack([back, np.full((out.shape[0] - back.shape[0], back.shape[1]), EMPTY)])
    added = np.fliplr((out != EMPTY) & (np.vstack([front, np.full_like(b[front.shape[0]:], EMPTY)]) == EMPTY))
    b[added] = OUTLINE
    return out, b, info


def grid_to_rows(grid) -> list[str]:
    return ["".join(r) for r in grid]


PREVIEW_COLOURS = {"O": (20, 20, 24), "L": (226, 214, 180), "M": (150, 120, 88), "D": (84, 62, 50)}


def render(grid, scale=8, colours=PREVIEW_COLOURS, bg=(245, 245, 240)) -> Image.Image:
    h, w = grid.shape
    a = np.zeros((h, w, 3), np.uint8)
    a[:] = bg
    for k, c in colours.items():
        a[grid == k] = c
    return Image.fromarray(a).resize((w * scale, h * scale), Image.NEAREST)
