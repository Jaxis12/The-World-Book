"""Original test sprites and an 'AI-style' degrader for pipeline tests."""
import numpy as np
from PIL import Image, ImageFilter

PAL = {"K": (27, 27, 36), "G": (94, 158, 58), "B": (122, 74, 42), "M": (168, 168, 176), "W": (242, 239, 230)}


def orc_grid():
    H, W = 40, 30
    g = np.full((H, W), ".", dtype="<U1")
    def box(y0, y1, x0, x1, c): g[y0:y1, x0:x1] = c
    box(2, 9, 9, 19, "G")
    for y, x in [(4, 11), (4, 16), (7, 11), (7, 16)]: g[y, x] = "W"
    box(9, 22, 8, 20, "B"); box(19, 21, 8, 20, "M")
    box(9, 12, 5, 9, "M"); box(9, 12, 19, 23, "M")
    box(12, 21, 5, 8, "G"); box(12, 21, 20, 23, "G")
    box(22, 34, 9, 13, "B"); box(22, 34, 15, 19, "B")
    box(34, 37, 8, 13, "K"); box(34, 37, 15, 20, "K")
    box(5, 31, 23, 25, "M"); box(5, 11, 25, 28, "M")
    out = g.copy()
    for y in range(H):
        for x in range(W):
            if g[y, x] == "." and any(0 <= y+dy < H and 0 <= x+dx < W and g[y+dy, x+dx] != "."
                                      for dy, dx in ((0,1),(0,-1),(1,0),(-1,0))):
                out[y, x] = "K"
    ys, xs = np.nonzero(out != ".")
    return out[ys.min():ys.max()+1, xs.min():xs.max()+1]


def to_rgba(g):
    rgba = np.zeros(g.shape + (4,), np.uint8)
    for k, c in PAL.items():
        rgba[g == k, :3] = c; rgba[g == k, 3] = 255
    return rgba


def degrade(g, path, s=29.3, wobble=1.5, blur=1.6, noise=6, drift=7, jpeg=None, bg=(255, 0, 255), seed=7):
    rng = np.random.default_rng(seed)
    H, W = g.shape
    ex = np.round(np.arange(W + 1) * s + wobble * np.sin(np.arange(W + 1) / 3)).astype(int) + 70
    ey = np.round(np.arange(H + 1) * s + wobble * np.cos(np.arange(H + 1) / 4)).astype(int) + 50
    img = np.zeros((ey[-1] + 50, ex[-1] + 70, 3)); img[:] = bg
    for y in range(H):
        for x in range(W):
            if g[y, x] != ".":
                img[ey[y]:ey[y+1], ex[x]:ex[x+1]] = np.array(PAL[g[y, x]], float) + rng.normal(0, drift, 3)
    im = Image.fromarray(img.clip(0, 255).astype(np.uint8))
    if blur: im = im.filter(ImageFilter.GaussianBlur(blur))
    a = np.array(im).astype(float) + rng.normal(0, noise, (im.height, im.width, 3))
    im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    if jpeg: im.save(path, quality=jpeg)
    else: im.save(path)
