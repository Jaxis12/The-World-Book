"""Colour pixels -> World Book template: every pixel is outline (O), light (L), mid (M),
dark (D) or empty (.). Colours are applied later from a theme, by lightness."""
from __future__ import annotations

import numpy as np
from PIL import Image

from wb_common import PIXEL_MM, BLACK_L, BLACK_CHROMA, EMPTY, OUTLINE, SIZES, norm_size, srgb_to_lab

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
                  outline_mode: str = "auto", black_detail: bool = True):
    """Returns (grid of chars HxW, report dict). The grid is the creature only: the stand (2 mm bar,
    pole, stems for floating parts) is post-processing, added by `with_stand` when the site data is
    built and by the site's exporter, so the stand rule can change without touching any art."""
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
    _, ncomp = components(grid != EMPTY)
    h, w = grid.shape
    rep.update({"w": w, "h": h, "pieces": ncomp,
                "too_wide": w > SIZES[size]["max_px"],
                "counts": {c: int((grid == c).sum()) for c in "OLMD"}})
    if ncomp > 1:
        rep["notes"].append(f"art is in {ncomp} separate pieces; floating ones get a black stem down to the bar")
    if rep["too_wide"]:
        rep["notes"].append(f"WARNING: {w} px wide exceeds {SIZES[size]['max_px']} px for {size}")
    return grid, rep


STEM_PX = 4          # width of the stem joining floating art to the bar (3.2 mm)
PLANT_PX = 2         # art this close above the bar is extended down onto it
MIN_CONTACT_PX = 6   # at least this many pixels (4.8 mm) touch the bar; more on wide minis (W // 8)
MAX_FOOT_PX = 12     # how far a wedge foot may reach out from a contact point
NECK_MIN_PX = 4      # thinnest the art may be just above the bar (3.2 mm)
NECK_MM = 12         # how far up the support column may go looking for solid art


def with_stand(front, back=None, strengthen: bool = True):
    """Post-processing applied to every mini when the site data is built.

    The stand itself (a 2 mm tall outline-colour bar as wide as the model, directly under its lowest
    pixels, with the 6 x 4 x 8 mm pole hanging from its dead centre) is geometry the site adds in
    docs/js. What has to happen in pixels is making the art hold on to that bar, in outline colour:

    1. stems: any piece that doesn't reach the bar (a flying creature above its shadow) gets a
       STEM_PX-wide stem straight down to whatever is below it;
    2. if fewer than MIN_CONTACT_PX pixels (or W // 8 on wide minis) touch the bar:
       plant: columns whose lowest pixel is at most PLANT_PX above the bottom are extended down to it,
       so legs and hooves that nearly touch stand on the bar; then, if still short,
       feet: each contact point grows a wedge-shaped foot (wide at the bar, narrowing upward) until
       enough pixels touch.

    strengthen=False skips step 2: the user's choice for enlarged Dungeon Crawl tiles (Large and up),
    which wait until ChatGPT redraws them and the final pixels are known.

    The same pixels are added, mirrored, to drawn back art. Returns (front, back or None, info)."""
    H, W = front.shape
    g = np.vstack([front, np.full((1, W), OUTLINE)])     # last row stands in for the bar
    info = {"planted": 0, "stems": [], "feet_px": 0}
    # stems
    for _ in range(50):
        lab, n = components(g != EMPTY)
        if n <= 1:
            break
        bar = lab[-1, 0]
        k = max((k for k in range(1, n + 1) if k != bar), key=lambda k: np.nonzero(lab == k)[0].max())
        ys, xs = np.nonzero(lab == k)
        cols = set(xs.tolist())
        target = (W - 1) / 2 if xs.min() <= (W - 1) / 2 <= xs.max() else (xs.min() + xs.max()) / 2
        runs = [r for r in (list(range(a, a + STEM_PX)) for a in range(W)) if all(c in cols for c in r)]
        run = min(runs or [[c] for c in cols], key=lambda r: abs(sum(r) / len(r) - target))
        for x in run:
            y = int(ys[xs == x].max()) + 1
            while g[y, x] == EMPTY:
                g[y, x] = OUTLINE
                y += 1
        info["stems"].append(run[0])
    # only minis with too little contact get planted, feet and a support column
    need = min(W, max(MIN_CONTACT_PX, W // 8))
    k = max(1, round(W / 32))       # enlarged tiles: one tile pixel is k x k pixels
    info["support_px"] = 0
    if strengthen and (g[H - 1] != EMPTY).sum() < need:
        for x in range(W):   # plant
            filled = np.nonzero(g[:H, x] != EMPTY)[0]
            if len(filled) and 0 < H - 1 - filled.max() <= PLANT_PX * k:
                g[filled.max() + 1:H, x] = OUTLINE
                info["planted"] += 1
    base = g[H - 1] != EMPTY
    if strengthen and base.sum() < need:     # feet
        clusters, x = [], 0
        while x < W:
            if base[x]:
                x0 = x
                while x < W and base[x]:
                    x += 1
                clusters.append((x0, x - 1))
            else:
                x += 1
        before = int((g[:H] != EMPTY).sum())
        for e in range(1, MAX_FOOT_PX * k + 1):
            for a, b in clusters:
                for j in range(e):                     # row H-1-j reaches e-j pixels out
                    y, r = H - 1 - j, e - j
                    for xx in range(max(0, a - r), min(W, b + r + 1)):
                        if g[y, xx] == EMPTY:
                            g[y, xx] = OUTLINE
            if (g[H - 1] != EMPTY).sum() >= need:
                break
        info["feet_px"] = int((g[:H] != EMPTY).sum()) - before
    # support column: the art just above the bar mustn't be a thin neck (a 1-px tail, one spider leg).
    # If any row within NECK_MM of the bar has fewer than NECK_MIN_PX pixels, a need-wide column of
    # outline colour centred on the contact fills from the bar up past the highest such row.
    xs = np.nonzero(g[H - 1] != EMPTY)[0]
    c = int(round(xs.mean()))
    x0 = max(0, min(W - need, c - need // 2))
    neck = max(NECK_MIN_PX, need // 2)
    reach = int(NECK_MM / PIXEL_MM)
    thin = [y for y in range(max(0, H - reach), H) if (g[y] != EMPTY).sum() < neck] if strengthen else []
    if thin:
        for y in range(min(thin) - 1, H):          # bar up to (one row past) the highest thin row
            for x in range(x0, x0 + need):
                if y >= 0 and g[y, x] == EMPTY:
                    g[y, x] = OUTLINE
                    info["support_px"] += 1
    info["contact_px"] = int((g[H - 1] != EMPTY).sum())
    out = g[:-1]
    if back is None:
        return out, None, info
    b = back.copy()
    b[np.fliplr((out != EMPTY) & (front == EMPTY))] = OUTLINE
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
