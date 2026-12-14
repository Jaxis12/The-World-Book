"""Run: python3 tests/test_pixelate.py  -> recovers the exact sprite from degraded renders."""
import sys, tempfile
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / ".claude/skills/world-book/scripts"))
from fixtures import orc_grid, degrade
from pixelate import pixelate

CASES = [
    dict(s=29.3, jpeg=72), dict(s=29.3), dict(s=17.6, jpeg=85), dict(s=12.0, blur=1.0),
    dict(s=24.7, wobble=3.0, blur=2.5), dict(s=31.0, bg=(255, 255, 255)), dict(s=40.0, drift=14, noise=10),
]
g = orc_grid()
truth = g != "."
fails = 0
with tempfile.TemporaryDirectory() as d:
    for i, c in enumerate(CASES):
        p = f"{d}/case{i}." + ("jpg" if c.get("jpeg") else "png")
        degrade(g, p, **c)
        rgb, op, info = pixelate(p)
        ok = op.shape == truth.shape and (op == truth).mean() > 0.995
        fails += not ok
        acc = (op == truth).mean() if op.shape == truth.shape else 0
        print(f"{'PASS' if ok else 'FAIL'} {c} -> cell {info['cell_px']} conf {info['grid_confidence']} "
              f"shape {op.shape} vs {truth.shape} mask-acc {acc:.3f}")
print("all passed" if not fails else f"{fails} failed")
sys.exit(1 if fails else 0)
