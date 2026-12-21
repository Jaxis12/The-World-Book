"""End-to-end test of `wb.py generate` / `wb.py pick` against a fake ComfyUI server.

The fake speaks the same HTTP API ComfyUI does (/system_stats, /object_info, /upload/image, /prompt,
/history, /view). For each job it renders an existing mini as an AI-looking image (big uneven pixels,
blur, noise, magenta background); every third seed returns an empty canvas to check that bad
candidates lose. It runs in a throwaway copy (sandbox.py), so the real art folders are never touched.
"""
import io
import json
import shutil
import subprocess
import sys
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sandbox                                      # noqa: E402

REPO = Path(__file__).resolve().parent.parent
WB = REPO / ".claude/skills/world-book/scripts/wb.py"
ART = REPO / "art"
COLS = {"O": (5, 5, 8), "D": (70, 50, 40), "M": (140, 110, 80), "L": (220, 200, 160), ".": (255, 0, 255)}
JOBS, UPLOADS = {}, {}


def test_creatures():
    """(small, big, other): creatures still in the art queue, so approving art never breaks the tests."""
    sys.path.insert(0, str(REPO / ".claude/skills/world-book/scripts"))
    from artqueue import work_items
    from wb_common import norm_size
    q = [c for _, c in work_items() if not (ART / "candidates" / c["slug"]).exists()]   # not mid-review
    small = next(c for c in q if norm_size(c["size"]) in ("Tiny", "Small", "Medium"))
    big = next(c for c in q if norm_size(c["size"]) == "Large")
    other = next(c for c in q if c["slug"] not in (small["slug"], big["slug"]))
    return small, big, other


def fake_image(seed):
    if seed % 3 == 2:                                   # a failed generation: just background
        return Image.new("RGB", (1024, 1024), (255, 0, 255))
    t = json.loads((ART / "templates" / "goblin.json").read_text())
    g = np.array([[COLS[ch] for ch in r] for r in t["front"]], np.uint8)
    rng = np.random.default_rng(seed)
    cell = 22 + seed % 5                                # not the size we asked for, on purpose
    im = Image.fromarray(g).resize((g.shape[1] * cell, g.shape[0] * cell), Image.NEAREST)
    canvas = Image.new("RGB", (1024, 1024), (255, 0, 255))
    canvas.paste(im, ((1024 - im.width) // 2, (1024 - im.height) // 2))
    canvas = canvas.filter(ImageFilter.GaussianBlur(1.2))
    a = np.clip(np.asarray(canvas, float) + rng.normal(0, 5, (1024, 1024, 3)), 0, 255).astype(np.uint8)
    return Image.fromarray(a)


class Fake(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, body, ctype="application/json"):
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path == "/system_stats":
            return self.send(b'{"system":{}}')
        if u.path == "/object_info/CheckpointLoaderSimple":
            return self.send(json.dumps({"CheckpointLoaderSimple": {"input": {"required": {
                "ckpt_name": [["sd_xl_base_1.0.safetensors", "flux1-dev-fp8.safetensors"]]}}}}).encode())
        if u.path == "/object_info/LoraLoader":     # newer COMBO format
            return self.send(json.dumps({"LoraLoader": {"input": {"required": {
                "lora_name": ["COMBO", {"options": ["pixel-art-xl.safetensors", "FLUX\\ume_modern_pixelart.safetensors"]}]}}}}).encode())
        if u.path.startswith("/history/"):
            pid = u.path.rsplit("/", 1)[1]
            j = JOBS.get(pid)
            out = {pid: {"status": {"status_str": "success"}, "outputs": {"9": {"images": [
                {"filename": f"{pid}.png", "subfolder": "worldbook", "type": "output"}]}}}} if j else {}
            return self.send(json.dumps(out).encode())
        if u.path == "/view":
            q = urllib.parse.parse_qs(u.query)
            return self.send(JOBS[q["filename"][0][:-4]]["png"], "image/png")
        self.send_error(404)

    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        if self.path == "/upload/image":
            UPLOADS["n"] = UPLOADS.get("n", 0) + 1
            return self.send(json.dumps({"name": f"ref{UPLOADS['n']}.png", "subfolder": "", "type": "input"}).encode())
        if self.path == "/prompt":
            wf = json.loads(body)["prompt"]
            for node in wf.values():                      # every link must point at a real node
                for v in node["inputs"].values():
                    if isinstance(v, list) and len(v) == 2 and isinstance(v[0], str):
                        assert v[0] in wf, f"dangling link {v}"
            pid = f"p{len(JOBS)}"
            seed = wf["7"]["inputs"]["seed"]
            buf = io.BytesIO()
            fake_image(seed).save(buf, "PNG")
            JOBS[pid] = {"wf": wf, "png": buf.getvalue()}
            return self.send(json.dumps({"prompt_id": pid}).encode())
        self.send_error(404)


def run(*args):
    r = subprocess.run([sys.executable, str(WB), *args], capture_output=True, text=True, cwd=REPO)
    print(r.stdout[-2500:], r.stderr[-2500:])
    assert r.returncode == 0, args
    return r.stdout


def main():
    srv = ThreadingHTTPServer(("127.0.0.1", 0), Fake)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}"
    keep = {p: p.read_bytes() for p in [ART / "queue.md", ART / "queue.json", ART / "review/PENDING.md",
                                        ART / "generator.json"] if p.exists()}
    made = [ART / "pending", ART / "candidates", ART / "sources/local", ART / "inbox"]
    existed = {p: p.exists() for p in made}
    import tempfile                                     # real pending minis (e.g. from an overnight run)
    backup = Path(tempfile.mkdtemp(prefix="wb-test-"))  # are put back exactly as they were
    for p in made:
        if p.exists():
            shutil.copytree(p, backup / p.relative_to(ART))
    try:
        sm, bg, ot = test_creatures()
        S, B = sm["slug"], bg["slug"]
        out = run("generate", "--url", url, "--only", S, B, "--candidates", "3", "--seed", "0")
        assert f"{sm['name']}: picked" in out and f"{bg['name']}: picked" in out, out
        flux = [j["wf"] for j in JOBS.values() if "4" in j["wf"]]
        assert flux and all(w["1"]["inputs"]["ckpt_name"] == "flux1-dev-fp8.safetensors" for w in flux)
        assert all("ume_modern_pixelart" in w["2"]["inputs"]["lora_name"] for w in flux)
        assert all(w["3"]["inputs"]["text"].startswith("umempart, ") for w in flux)
        assert all("10" not in w and w["7"]["inputs"]["denoise"] == 1 for w in flux), "everything is drawn fresh"
        for slug in (S, B):
            meta = json.loads((ART / "candidates" / slug / "picked.json").read_text())
            assert meta["picked"] != 3, "the empty candidate (seed 2) must not win"
            t = json.loads((ART / "pending" / f"{slug}.json").read_text())
            assert t["source"]["kind"] == "local" and "FLUX" in t["source"]["credit"], t["source"]
            assert (ART / "pending" / f"{slug}.png").exists()
        bd = json.loads((ART / "pending" / f"{S}.json").read_text())
        assert bd["w"] <= 32, f"{S} should fit 32 px, got {bd['w']}"
        assert f"wb.py pick {S}" in (ART / "review/PENDING.md").read_text()
        out = run("generate", "--url", url, "--only", S)
        assert "Nothing to generate" in out, "a second run must skip finished creatures"
        other = next(k for k in ("1", "2") if int(k) != json.loads(
            (ART / f"candidates/{S}/picked.json").read_text())["picked"])
        run("pick", S, other)
        assert json.loads((ART / f"candidates/{S}/picked.json").read_text())["picked"] == int(other)
        assert len(list((ART / "sources/local").glob(f"{S}_*"))) == 1
        n = len(JOBS)
        run("generate", "--url", url, "--only", ot["slug"], "--profile", "sdxl", "--candidates", "1", "--seed", "4")
        w = list(JOBS.values())[n]["wf"]
        assert w["1"]["inputs"]["ckpt_name"] == "sd_xl_base_1.0.safetensors" and "4" not in w
        assert w["2"]["inputs"]["lora_name"] == "pixel-art-xl.safetensors"
        print("all passed")
    finally:
        srv.shutdown()
        for p, existed_before in existed.items():
            if p.exists():
                shutil.rmtree(p)
            if existed_before:
                shutil.copytree(backup / p.relative_to(ART), p)
        shutil.rmtree(backup, ignore_errors=True)
        for p, b in keep.items():
            p.write_bytes(b)
        if ART / "generator.json" not in keep:
            (ART / "generator.json").unlink(missing_ok=True)


if __name__ == "__main__":
    sandbox.rerun(__file__)
    main()
