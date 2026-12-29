"""Local image generation through ComfyUI (free, runs on the user's own graphics card).

  wb.py generate                          work through the art queue (art/queue.json), best of 4 each
  wb.py generate --limit 10 --profile sdxl
  wb.py generate --only blink-dog owlbear
  wb.py pick <slug> <n>                   swap in candidate n for a pending mini

For each creature it queues N images in ComfyUI (Flux or SDXL with a pixel-art LoRA; redraws start
from the creature's Dungeon Crawl tile), converts every candidate the same way the inbox does,
keeps the one with the fewest problems in art/inbox/<slug>.png and the rest in art/candidates/<slug>/,
then runs the inbox step so they wait for review in art/review/PENDING.md. It can be stopped and
started again: creatures already pending or already generated are skipped.

Settings live in art/generator.json (created on first run). See LOCAL-GENERATION.md.
"""
from __future__ import annotations

import io
import json
import os
import random
import subprocess
import shutil
import time
import uuid
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

from wb_common import ART, BLACK_SOFT, DOCS, GEN_WIDTH, black_share, creatures, norm_size

CONFIG = ART / "generator.json"
CANDIDATES = ART / "candidates"
INBOX = ART / "inbox"

DEFAULT_CONFIG = {
    "url": "auto",
    "comfyui_dir": "",          # e.g. C:\\ComfyUI\\ComfyUI_windows_portable: lets generate start ComfyUI itself
    "profile": "flux",
    "candidates": 4,
    "profiles": {
        "flux": {
            "about": "FLUX.1-dev (fp8, single file) + Modern Pixel art LoRA. Best at following descriptions.",
            "checkpoint": "flux1-dev-fp8.safetensors",
            "lora": "auto",
            "lora_strength": 1.0,
            "trigger": "umempart",
            "latent": "EmptySD3LatentImage",
            "flux_guidance": 3.5,
            "steps": 24, "cfg": 1.0, "sampler": "euler", "scheduler": "simple",
            "size": 1024, "redraw_denoise": 0.72, "negative": "",
            "credit": "Generated locally with FLUX.1-dev and the Modern Pixel art LoRA",
        },
        "sdxl": {
            "about": "SDXL base + Pixel Art XL LoRA. Much faster, follows descriptions less closely.",
            "checkpoint": "sd_xl_base_1.0.safetensors",
            "lora": "pixel-art-xl.safetensors",
            "lora_strength": 1.2,
            "trigger": "pixel",
            "latent": "EmptyLatentImage",
            "flux_guidance": None,
            "steps": 28, "cfg": 6.0, "sampler": "dpmpp_2m", "scheduler": "karras",
            "size": 1024, "redraw_denoise": 0.65,
            "negative": "blurry, soft, 3d render, photo, gradient, noise, dithering, text, watermark, frame, "
                        "multiple characters, cropped, dark, silhouette, low key lighting, shadow",
            "credit": "Generated locally with SDXL and the Pixel Art XL LoRA",
        },
    },
}


def load_config() -> dict:
    if not CONFIG.exists():
        CONFIG.write_text(json.dumps(DEFAULT_CONFIG, indent=1) + "\n")
    cfg = json.loads(CONFIG.read_text())
    for k, v in DEFAULT_CONFIG.items():          # new keys added later keep working with old files
        cfg.setdefault(k, v)
    for name, prof in DEFAULT_CONFIG["profiles"].items():
        for k, v in prof.items():
            cfg["profiles"].setdefault(name, {}).setdefault(k, v)
    return cfg


# ------------------------------------------------------------------ ComfyUI client
class Comfy:
    def __init__(self, url: str):
        self.url = url.rstrip("/")
        self.client_id = uuid.uuid4().hex

    @staticmethod
    def find(url: str, comfyui_dir: str = "") -> "Comfy":
        tries = ["http://127.0.0.1:8188", "http://127.0.0.1:8000"] if url == "auto" else [url]

        def probe():
            for u in tries:
                try:
                    urllib.request.urlopen(u + "/system_stats", timeout=3).read()
                    return Comfy(u)
                except (urllib.error.URLError, OSError):
                    continue
            return None

        found = probe()
        if found:
            return found
        if comfyui_dir and start_comfyui(Path(comfyui_dir)):
            for _ in range(120):            # first start can take a minute or two
                time.sleep(2)
                found = probe()
                if found:
                    return found
        raise SystemExit("Can't reach ComfyUI at " + " or ".join(tries) + ". Start ComfyUI first "
                         "(see LOCAL-GENERATION.md), or set \"comfyui_dir\" or \"url\" in art/generator.json.")

    def get(self, path: str):
        with urllib.request.urlopen(self.url + path, timeout=60) as r:
            data = r.read()
        return data

    def get_json(self, path: str):
        return json.loads(self.get(path))

    def post_json(self, path: str, body: dict):
        req = urllib.request.Request(self.url + path, data=json.dumps(body).encode(),
                                     headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            raise SystemExit(f"ComfyUI refused the job ({e.code}): {e.read().decode(errors='replace')[:1500]}")

    def choices(self, node: str, field: str) -> list[str]:
        info = self.get_json(f"/object_info/{node}")[node]["input"]["required"][field]
        opts = info[0]
        if isinstance(opts, str) and len(info) > 1 and isinstance(info[1], dict):   # newer "COMBO" format
            opts = info[1].get("options", [])
        return list(opts)

    def upload(self, png: bytes, name: str) -> str:
        boundary = uuid.uuid4().hex
        body = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"overwrite\"\r\n\r\ntrue\r\n"
                f"--{boundary}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"{name}\"\r\n"
                f"Content-Type: image/png\r\n\r\n").encode() + png + f"\r\n--{boundary}--\r\n".encode()
        req = urllib.request.Request(self.url + "/upload/image", data=body,
                                     headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
        with urllib.request.urlopen(req, timeout=60) as r:
            out = json.loads(r.read())
        return (out.get("subfolder") + "/" if out.get("subfolder") else "") + out["name"]

    def submit(self, workflow: dict) -> str:
        return self.post_json("/prompt", {"prompt": workflow, "client_id": self.client_id})["prompt_id"]

    def wait(self, prompt_id: str, timeout: float = 1800) -> list[bytes]:
        t0 = time.time()
        while time.time() - t0 < timeout:
            h = self.get_json(f"/history/{prompt_id}")
            if prompt_id in h:
                job = h[prompt_id]
                status = job.get("status", {})
                if status.get("status_str") == "error":
                    msgs = [m for m in status.get("messages", []) if m and m[0] == "execution_error"]
                    raise RuntimeError(f"ComfyUI error: {json.dumps(msgs)[:1500]}")
                imgs = []
                for out in job.get("outputs", {}).values():
                    for im in out.get("images", []):
                        q = urllib.parse.urlencode({"filename": im["filename"], "subfolder": im.get("subfolder", ""),
                                                    "type": im.get("type", "output")})
                        imgs.append(self.get("/view?" + q))
                if imgs:
                    return imgs
            time.sleep(1.0)
        raise RuntimeError("timed out waiting for ComfyUI")


def start_comfyui(folder: Path) -> bool:
    """Start the Windows portable ComfyUI in its own window (without opening a browser tab)."""
    py = folder / "python_embeded" / "python.exe"
    main = folder / "ComfyUI" / "main.py"
    if os.name != "nt" or not py.exists() or not main.exists():
        print(f"note: can't start ComfyUI from {folder} (expected python_embeded\\python.exe and ComfyUI\\main.py)")
        return False
    print(f"starting ComfyUI from {folder} ...")
    subprocess.Popen([str(py), "-s", str(main), "--windows-standalone-build", "--disable-auto-launch"],
                     cwd=str(folder), creationflags=getattr(subprocess, "CREATE_NEW_CONSOLE", 0))
    return True


def keep_awake(on: bool):
    """Stop Windows from going to sleep while a run is going (the screen may still turn off)."""
    if os.name != "nt":
        return
    import ctypes
    ES_CONTINUOUS, ES_SYSTEM_REQUIRED = 0x80000000, 0x00000001
    ctypes.windll.kernel32.SetThreadExecutionState(ES_CONTINUOUS | (ES_SYSTEM_REQUIRED if on else 0))


def pick_file(available: list[str], wanted: str, hints: list[list[str]], what: str) -> str:
    """The configured file name, else the first file whose name has all the words of a hint, in order."""
    low = {a.lower(): a for a in available}
    if wanted and wanted != "auto":
        if wanted.lower() in low:
            return low[wanted.lower()]
        base = Path(wanted).name.lower()
        for a in available:
            if Path(a).name.lower() == base:
                return a
    for hint in hints:
        for a in available:
            if all(h in a.lower() for h in hint):
                return a
    raise SystemExit(f"ComfyUI has no {what} matching '{wanted}'. Found: {', '.join(available) or 'none'}. "
                     f"Put the file in the right ComfyUI models folder (see LOCAL-GENERATION.md) or set its "
                     f"name in art/generator.json.")


# ------------------------------------------------------------------ prompts and workflows
def diffusion_prompt(c, desc, prof, redraw=False, fixes=None) -> str:
    """Image models don't count pixels or colours, so this is shorter than the ChatGPT prompt:
    what the creature is and looks like first (SDXL only reads about the first 75 words). Notes from
    rejected tries (`fixes`) go right after the description."""
    n = c["name"].lower()
    an = "an" if n[0] in "aeiou" else "a"
    size = norm_size(c["size"]).lower()
    lead = f"{prof['trigger']}, " if prof.get("trigger") else ""
    what = f"pixel art sprite of {an} {n}, a {size} {c['type']} monster from a fantasy roguelike"
    if redraw:
        what = f"detailed pixel art redraw of this {n} sprite, a {size} {c['type']} monster, same design, pose and colours"
    looks = f". {desc.strip().rstrip('.')}" if desc else ""
    if fixes:
        looks += ". Important: " + ". ".join(f.strip().rstrip(".") for f in fixes)
    # Bright and evenly lit on purpose: dark, moody images turn into black blobs, because every
    # near-black pixel prints in the outline colour.
    style = (". Classic roguelike monster tile style: chunky square pixels, a thin black outline, strong readable "
             "silhouette, bright evenly lit natural colours, light and mid tones covering most of the body so its "
             "face and features read clearly, black only for the outline, eyes and small details. Flat shading "
             "with three colours plus black, lit from the top left. Full body, front view, centred. Plain solid "
             "flat magenta background, no magenta tint on the creature. No text, no signature or logo, no ground, "
             "no shadow, no frame, "
             "one creature only.")
    if size in ("tiny", "small", "medium") and "sword" not in n:
        style += " Empty hands, no weapons or held items."   # they garble at 32 px; Large and up can hold them
    return lead + what + looks + style


def workflow(prof, ckpt, lora, prompt, seed, slug, init_image=None) -> dict:
    size = prof["size"]
    wf = {
        "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": ckpt}},
    }
    model, clip = ["1", 0], ["1", 1]
    if lora:
        wf["2"] = {"class_type": "LoraLoader", "inputs": {
            "model": model, "clip": clip, "lora_name": lora,
            "strength_model": prof["lora_strength"], "strength_clip": prof["lora_strength"]}}
        model, clip = ["2", 0], ["2", 1]
    wf["3"] = {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": clip}}
    positive = ["3", 0]
    if prof.get("flux_guidance"):
        wf["4"] = {"class_type": "FluxGuidance", "inputs": {"conditioning": positive, "guidance": prof["flux_guidance"]}}
        positive = ["4", 0]
    wf["5"] = {"class_type": "CLIPTextEncode", "inputs": {"text": prof.get("negative", ""), "clip": clip}}
    denoise = 1.0
    if init_image:
        wf["10"] = {"class_type": "LoadImage", "inputs": {"image": init_image}}
        wf["11"] = {"class_type": "ImageScale", "inputs": {"image": ["10", 0], "upscale_method": "nearest-exact",
                                                           "width": size, "height": size, "crop": "disabled"}}
        wf["12"] = {"class_type": "VAEEncode", "inputs": {"pixels": ["11", 0], "vae": ["1", 2]}}
        latent = ["12", 0]
        denoise = prof["redraw_denoise"]
    else:
        wf["6"] = {"class_type": prof["latent"], "inputs": {"width": size, "height": size, "batch_size": 1}}
        latent = ["6", 0]
    wf["7"] = {"class_type": "KSampler", "inputs": {
        "model": model, "seed": seed, "steps": prof["steps"], "cfg": prof["cfg"],
        "sampler_name": prof["sampler"], "scheduler": prof["scheduler"],
        "positive": positive, "negative": ["5", 0], "latent_image": latent, "denoise": denoise}}
    wf["8"] = {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["1", 2]}}
    wf["9"] = {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": f"worldbook/{slug}"}}
    return wf


def reference_png(slug: str) -> bytes | None:
    """The creature's enlarged Dungeon Crawl tile on magenta (the image model has no transparency)."""
    ref = DOCS / "worlds/dnd/monsters/ref" / f"{slug}.png"
    if not ref.exists():
        return None
    im = Image.open(ref).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 0, 255, 255))
    bg.alpha_composite(im)
    buf = io.BytesIO()
    bg.convert("RGB").save(buf, "PNG")
    return buf.getvalue()


# ------------------------------------------------------------------ scoring candidates
def score(c, path: Path) -> dict:
    """Convert a candidate exactly as the inbox would and count its problems (fewer is better). Tries that
    are mostly black lose points even below the review's flag, so a readable try beats a silhouette."""
    from artqueue import _convert, problems
    from template import grid_to_rows
    try:
        grid, _, rep = _convert(c, path, None)
    except (Exception, SystemExit) as e:  # nothing recognisable in the image
        return {"ok": False, "problems": [f"unreadable ({e})"], "score": 99}
    t = {"w": int(grid.shape[1]), "size": norm_size(c["size"]), "report": rep}
    probs = problems(t)
    conf = rep.get("source_info", {}).get("grid_confidence") or 0
    black = black_share(rep.get("counts", {}))
    return {"ok": True, "problems": probs, "w": t["w"], "h": int(grid.shape[0]),
            "fitted": bool(rep.get("fitted")), "rows": grid_to_rows(grid), "black": round(black, 2),
            "score": len(probs) * 10 + (2 if rep.get("fitted") else 0) + (1 - conf)
                     + max(0.0, black - BLACK_SOFT) * 30}


# ------------------------------------------------------------------ commands
def cmd_generate(a):
    from artqueue import write_queue, cmd_inbox
    from wb import descriptions
    cfg = load_config()
    prof_name = a.profile or cfg["profile"]
    prof = cfg["profiles"][prof_name]
    n = a.candidates or cfg["candidates"]
    comfy = Comfy.find(a.url or cfg["url"], cfg.get("comfyui_dir", ""))
    ckpt = pick_file(comfy.choices("CheckpointLoaderSimple", "ckpt_name"), prof["checkpoint"],
                     [["flux", "dev"]] if prof_name == "flux" else [["xl", "base"], ["sdxl"]], "checkpoint")
    lora = None
    if prof.get("lora"):
        lora = pick_file(comfy.choices("LoraLoader", "lora_name"), prof["lora"],
                         [["ume", "pixel"], ["flux", "pixel"]] if prof_name == "flux" else [["pixel", "xl"]], "LoRA")
    print(f"ComfyUI at {comfy.url}; profile {prof_name}: {ckpt}" + (f" + {lora}" if lora else "")
          + f"; {n} candidates per creature")

    if a.chunk:
        from chunks import run_chunks
        return run_chunks(a, comfy, prof, prof_name, ckpt, lora, n)
    queue = write_queue()
    by_slug = {c["slug"]: c for c in creatures()}
    if a.only:
        queue = [e for e in queue if e["slug"] in set(a.only)]
    if a.kind:
        queue = [e for e in queue if e["kind"] == a.kind]
    todo = []
    for e in queue:
        d = CANDIDATES / e["slug"]
        if not a.redo and ((INBOX / f"{e['slug']}.png").exists() or (d / "picked.json").exists()):
            continue
        todo.append(e)
    if a.limit is not None:
        todo = todo[:a.limit]
    if not todo:
        print("Nothing to generate: everything in the queue is pending review or already generated.")
        return
    descs = descriptions()
    missing = [e["name"] for e in todo if not descs.get(e["slug"])]
    if missing:
        print(f"note: {len(missing)} creature(s) have no researched description yet and will use their name "
              f"only: {', '.join(missing[:8])}{' ...' if len(missing) > 8 else ''}")
    INBOX.mkdir(parents=True, exist_ok=True)
    log = CANDIDATES / "run-log.txt"
    CANDIDATES.mkdir(parents=True, exist_ok=True)
    t_start, done, per_image = time.time(), 0, []
    keep_awake(True)
    try:
        _run(a, todo, comfy, prof, prof_name, ckpt, lora, n, by_slug, descs, log, per_image)
    finally:
        keep_awake(False)
    print(f"finished in {(time.time() - t_start) / 60:.0f} min. Converting for review...")
    cmd_inbox(None)


def _run(a, todo, comfy, prof, prof_name, ckpt, lora, n, by_slug, descs, log, per_image,
         defer_inbox=False, on_done=None, label=""):
    from artqueue import feedback
    fixes = feedback()        # the owner's notes from rejected tries go into the next prompt
    done = 0
    for idx, e in enumerate(todo, 1):
        c = by_slug[e["slug"]]
        redraw = e["kind"] == "redraw"
        init = None
        if redraw and prof.get("redraw_from_tile", False):   # off: redraws are drawn fresh from the description
            png = reference_png(c["slug"])
            init = comfy.upload(png, f"worldbook_ref_{c['slug']}.png") if png else None
        prompt = diffusion_prompt(c, descs.get(c["slug"]), prof, redraw=bool(init), fixes=fixes.get(c["slug"]))
        d = CANDIDATES / c["slug"]
        if d.exists():
            shutil.rmtree(d)
        d.mkdir(parents=True)
        base_seed = a.seed if a.seed is not None else random.randrange(1 << 31)
        ids = [comfy.submit(workflow(prof, ckpt, lora, prompt, base_seed + i, c["slug"], init)) for i in range(n)]
        results = []
        for i, pid in enumerate(ids):
            t0 = time.time()
            try:
                imgs = comfy.wait(pid)
            except RuntimeError as err:
                print(f"  ! {c['name']} candidate {i + 1}: {err}")
                continue
            per_image.append(time.time() - t0)
            p = d / f"{i + 1}.png"
            p.write_bytes(imgs[0])
            results.append((i + 1, p, score(c, p)))
        if not results:
            print(f"  ! {c['name']}: no images came back; skipped")
            continue
        best = min(results, key=lambda r: r[2]["score"])
        meta = {"slug": c["slug"], "profile": prof_name, "checkpoint": ckpt, "lora": lora, "prompt": prompt,
                "seed": base_seed, "kind": e["kind"], "redraw_from_tile": bool(init), "picked": best[0],
                "candidates": {str(k): {kk: v for kk, v in s.items()} for k, _, s in results}}
        (d / "picked.json").write_text(json.dumps(meta, indent=1, default=lambda o: o.item() if hasattr(o, "item") else str(o)))
        if not defer_inbox:
            stage_inbox(c["slug"])
        done += 1
        if on_done:
            on_done(c["slug"])
        avg = sum(per_image) / len(per_image)
        left = (len(todo) - idx) * n * avg
        line = (f"{label}[{idx}/{len(todo)}] {c['name']}: picked {best[0]} of {len(results)}"
                + (f" ({'; '.join(best[2]['problems'])})" if best[2]["problems"] else "")
                + f"  ~{avg:.0f}s/image, about {left / 3600:.1f} h left")
        print(line)
        with log.open("a") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M ") + line + "\n")
    print(f"generated {done} creature(s).")


def cmd_pick(a):
    """Use candidate n instead of the one picked automatically."""
    from artqueue import PENDING, cmd_inbox
    d = CANDIDATES / a.slug
    src = d / f"{a.n}.png"
    if not src.exists():
        have = sorted(p.stem for p in d.glob("[0-9]*.png")) if d.exists() else []
        raise SystemExit(f"No candidate {a.n} for {a.slug} (have: {', '.join(have) or 'none'})")
    meta_p = d / "picked.json"
    meta = json.loads(meta_p.read_text()) if meta_p.exists() else {}
    pend = PENDING / f"{a.slug}.json"
    if pend.exists():                         # drop the current pending conversion and its source copy
        t = json.loads(pend.read_text())
        for key in ("file", "back_file"):
            if t["source"].get(key):
                (ART.parent / t["source"][key]).unlink(missing_ok=True)
        pend.unlink()
        (PENDING / f"{a.slug}.png").unlink(missing_ok=True)
    if meta_p.exists():
        meta["picked"] = a.n
        meta_p.write_text(json.dumps(meta, indent=1, default=lambda o: o.item() if hasattr(o, "item") else str(o)))
    stage_inbox(a.slug, a.n)
    if not getattr(a, "no_convert", False):
        cmd_inbox(None)


def stage_inbox(slug, n=None):
    """Copy candidate n (default: the picked one) of a generated creature into the inbox."""
    d = CANDIDATES / slug
    meta_p = d / "picked.json"
    meta = json.loads(meta_p.read_text()) if meta_p.exists() else {}
    n = n or meta.get("picked") or 1
    cfg = load_config()
    prof = cfg["profiles"].get(meta.get("profile", cfg["profile"]), {})
    INBOX.mkdir(parents=True, exist_ok=True)
    shutil.copy(d / f"{n}.png", INBOX / f"{slug}.png")
    (INBOX / f"{slug}.meta.json").write_text(json.dumps(
        {"kind": "local", "credit": prof.get("credit", "Generated locally")
         + (" (redrawn from the Dungeon Crawl Stone Soup tile, CC0)" if meta.get("redraw_from_tile") else ""),
         "candidate": n, **({"bg_mode": meta["bg_modes"][str(n)]} if str(n) in meta.get("bg_modes", {}) else {})}))


def cmd_genconfig(a):
    """Create art/generator.json if needed and change settings without editing JSON by hand."""
    cfg = load_config()
    if a.comfyui_dir is not None:
        cfg["comfyui_dir"] = a.comfyui_dir
    if a.url:
        cfg["url"] = a.url
    if a.profile:
        if a.profile not in cfg["profiles"]:
            raise SystemExit(f"unknown profile {a.profile}; have {', '.join(cfg['profiles'])}")
        cfg["profile"] = a.profile
    if a.candidates:
        cfg["candidates"] = a.candidates
    for spec in a.set or []:            # e.g. flux.lora=my_pixel_lora.safetensors
        key, _, val = spec.partition("=")
        prof, _, field = key.partition(".")
        if prof not in cfg["profiles"] or not field:
            raise SystemExit(f"--set wants profile.field=value, e.g. flux.lora=file.safetensors (got {spec})")
        try:
            val = json.loads(val)
        except json.JSONDecodeError:
            pass
        cfg["profiles"][prof][field] = val
    CONFIG.write_text(json.dumps(cfg, indent=1) + "\n")
    print(json.dumps({k: v for k, v in cfg.items() if k != "profiles"}, indent=1))
    p = cfg["profiles"][cfg["profile"]]
    print(f"{cfg['profile']}: checkpoint {p['checkpoint']}, lora {p['lora']}, steps {p['steps']}")


def add_commands(sub):
    p = sub.add_parser("genconfig", help="show or change local generation settings (art/generator.json)")
    p.add_argument("--comfyui-dir", help="ComfyUI portable folder, so generate can start it")
    p.add_argument("--url"); p.add_argument("--profile"); p.add_argument("--candidates", type=int)
    p.add_argument("--set", nargs="*", help="profile.field=value, e.g. flux.lora=file.safetensors")
    p.set_defaults(fn=cmd_genconfig)
    p = sub.add_parser("generate", help="make art for the queue with ComfyUI on this computer")
    p.add_argument("--limit", type=int, help="only this many creatures")
    p.add_argument("--only", nargs="*", help="only these slugs")
    p.add_argument("--kind", choices=["new", "redraw"])
    p.add_argument("--profile", help="flux or sdxl (default from art/generator.json)")
    p.add_argument("--candidates", type=int, help="images per creature (default 4)")
    p.add_argument("--seed", type=int)
    p.add_argument("--url", help="ComfyUI address, e.g. http://127.0.0.1:8188")
    p.add_argument("--redo", action="store_true", help="generate again even if already done")
    p.add_argument("--chunk", type=int, metavar="N",
                   help="work in chunks of N creatures: each finished chunk is converted and shows up on the "
                        "review page (wb.py review) while the next one is drawn")
    p.set_defaults(fn=cmd_generate)
    p = sub.add_parser("pick", help="use a different candidate for a pending mini")
    p.add_argument("slug"); p.add_argument("n", type=int)
    p.set_defaults(fn=cmd_pick)
