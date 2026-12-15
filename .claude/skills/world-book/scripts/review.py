"""The review page: rate generated minis in the browser, one finished chunk at a time.

  wb.py review            open the review page (this PC only, http://127.0.0.1:8790); review.bat does this
  wb.py review --demo     the same page on a copy of recent tries; nothing is saved, approved or pushed

Each creature shows its tries as minis (in the site's default theme). Keep one with its number key, or press
Redraw and say what's wrong. Hovering a try shows it big next to the original drawing.
"""
from __future__ import annotations

import json
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from wb_common import ART, GEN_HEIGHT, GEN_WIDTH, creatures, norm_size

HERE = Path(__file__).resolve().parent
PAGE = HERE / "review_page.html"
CANDIDATES = ART / "candidates"

# the 10 creatures of the first 10-creature local batch (2026-12-14), used by --demo
DEMO_SLUGS = ["crab", "deer", "eagle", "goat", "hawk", "homunculus", "lemure", "octopus", "owl", "piranha"]


def palette() -> dict:
    from artqueue import theme_colours
    return {k: "#%02x%02x%02x" % v for k, v in theme_colours().items()}


def creature_card(c: dict, desc: str | None, tries: list[dict], auto_pick: int | None, kind: str = "new") -> dict:
    size = norm_size(c["size"])
    return {"slug": c["slug"], "name": c["name"], "size": size, "type": c["type"], "cr": c.get("crLabel"),
            "kind": kind, "description": desc, "aim": {"w": GEN_WIDTH[size], "h": GEN_HEIGHT[size]},
            "tries": tries, "auto_pick": auto_pick}


class DemoSource:
    """A pretend finished chunk built from tries already on disk. Decisions live in memory only."""

    demo = True

    def __init__(self, slugs=DEMO_SLUGS):
        from gen import score
        from wb import descriptions
        by = {c["slug"]: c for c in creatures()}
        descs = descriptions()
        self.images: dict[tuple[str, int], Path] = {}
        cards = []
        for slug in slugs:
            c = by.get(slug)
            if not c:
                continue
            d = CANDIDATES / slug
            meta = json.loads((d / "picked.json").read_text()) if (d / "picked.json").exists() else {}
            files = sorted(d.glob("[0-9]*.png"), key=lambda p: int(p.stem)) if d.exists() else []
            if not files and (ART / "rejected" / f"{slug}_front.png").exists():
                files = [ART / "rejected" / f"{slug}_front.png"]    # e.g. the rejected piranha: 1 try
            tries = []
            for i, f in enumerate(files, 1):
                s = meta.get("candidates", {}).get(str(i)) if f.parent == d else None
                if not s or not s.get("rows"):
                    s = score(c, f)                                    # converts in memory only
                self.images[(slug, i)] = f
                tries.append({"n": i, "ok": bool(s.get("rows")), "rows": s.get("rows"), "w": s.get("w"),
                              "h": s.get("h"), "black": s.get("black"), "problems": s.get("problems", []),
                              "img": f"/img/{slug}/{i}"})
            if tries:
                cards.append(creature_card(c, descs.get(slug), tries, meta.get("picked") or 1))
        self.chunks = [{"id": "demo", "label": "Demo chunk", "status": "ready", "creatures": cards,
                        "decisions": {}}]

    def state(self):
        return {"demo": True, "palette": palette(), "chunks": self.chunks}

    def image(self, slug, n):
        return self.images.get((slug, n))

    def decide(self, chunk_id, slug, choice, note):
        ch = next(c for c in self.chunks if c["id"] == chunk_id)
        if ch["status"] != "ready":
            raise ValueError("that chunk is already published")
        if choice is None:
            ch["decisions"].pop(slug, None)
        else:
            ch["decisions"][slug] = {"choice": choice, "note": note}
        return ch["decisions"]

    def publish(self, chunk_id):
        ch = next(c for c in self.chunks if c["id"] == chunk_id)
        dec = ch["decisions"]
        missing = [c["name"] for c in ch["creatures"] if c["slug"] not in dec]
        if missing:
            raise ValueError("still to rate: " + ", ".join(missing))
        keep = [f"{c['name']} (try {dec[c['slug']]['choice']})" for c in ch["creatures"]
                if dec[c["slug"]]["choice"] != "redraw"]
        redo = [f"{c['name']}: {dec[c['slug']]['note']}" for c in ch["creatures"]
                if dec[c["slug"]]["choice"] == "redraw"]
        ch["status"] = "published"
        return {"demo": True, "kept": keep, "redraw": redo,
                "message": "Demo: nothing was saved. A real run would now approve the kept minis, queue the "
                           "redraws at the end of the next chunk, commit and push."}


class ChunkSource:
    """The real thing: finished chunks from art/chunks/. Choices are saved as you go; publishing a chunk
    approves the kept tries, sends the rest back with your notes, commits and pushes."""

    demo = False

    def __init__(self):
        from wb import descriptions
        self.by = {c["slug"]: c for c in creatures()}
        self.descriptions = descriptions

    def card(self, slug):
        c = self.by[slug]
        d = CANDIDATES / slug
        meta = json.loads((d / "picked.json").read_text()) if (d / "picked.json").exists() else {}
        tries = []
        for k, s in sorted(meta.get("candidates", {}).items(), key=lambda kv: int(kv[0])):
            if not (d / f"{k}.png").exists():
                continue
            tries.append({"n": int(k), "ok": bool(s.get("ok") and s.get("rows")), "rows": s.get("rows"),
                          "w": s.get("w"), "h": s.get("h"), "black": s.get("black"),
                          "problems": s.get("problems", []), "img": f"/img/{slug}/{k}"})
        return creature_card(c, self.descriptions().get(slug), tries, meta.get("picked"),
                             meta.get("kind") or ("redraw" if meta.get("redraw_from_tile") else "new"))

    def state(self):
        from chunks import all_chunks, rated_slugs, chunk_slugs
        out = []
        for ch in all_chunks():
            e = {"id": ch["id"], "number": ch["number"], "status": ch["status"],
                 "total": len(chunk_slugs(ch)), "drawn": len(ch["done"]), "failed": len(ch["failed"]),
                 "decisions": ch["decisions"], "pushed": ch.get("pushed")}
            e["label"] = f"Chunk {ch['number']}"
            if ch["status"] == "ready":
                e["creatures"] = [self.card(s) for s in rated_slugs(ch)]
            else:
                e["creatures"] = []
            out.append(e)
        return {"demo": False, "palette": palette(), "chunks": out}

    def image(self, slug, n):
        if slug not in self.by:
            return None
        return CANDIDATES / slug / f"{n}.png"

    def decide(self, chunk_id, slug, choice, note):
        from chunks import decide
        return decide(chunk_id, slug, choice, note)

    def publish(self, chunk_id):
        from chunks import publish
        return publish(chunk_id)


def make_handler(src):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def send(self, code, body: bytes, ctype="application/json"):
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def js(self, obj, code=200):
            self.send(code, json.dumps(obj).encode())

        def do_GET(self):
            u = urlparse(self.path)
            if u.path in ("/", "/index.html"):
                return self.send(200, PAGE.read_bytes(), "text/html; charset=utf-8")
            if u.path == "/api/state":
                return self.js(src.state())
            parts = u.path.split("/")
            if len(parts) == 4 and parts[1] == "img" and parts[3].isdigit():
                p = src.image(parts[2], int(parts[3]))
                if p and p.exists():
                    return self.send(200, p.read_bytes(), "image/png")
            self.send(404, b"not found", "text/plain")

        def do_POST(self):
            u = urlparse(self.path)
            try:
                body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
                if u.path == "/api/decide":
                    return self.js({"decisions": src.decide(body["chunk"], body["slug"], body.get("choice"),
                                                            (body.get("note") or "").strip())})
                if u.path == "/api/publish":
                    return self.js(src.publish(body["chunk"]))
            except (ValueError, KeyError, StopIteration, TimeoutError) as e:
                return self.js({"error": str(e)}, 400)
            except (Exception, SystemExit) as e:          # keep the page alive and say what went wrong
                import traceback
                traceback.print_exc()
                return self.js({"error": f"{type(e).__name__}: {e}"}, 500)
            self.send(404, b"not found", "text/plain")
    return H


def cmd_review(a):
    src = DemoSource() if a.demo else ChunkSource()
    srv = None
    for port in range(a.port, a.port + 20):
        try:
            srv = ThreadingHTTPServer(("127.0.0.1", port), make_handler(src))   # this PC only
            break
        except OSError:
            continue
    if srv is None:
        raise SystemExit("no free port for the review page")
    url = f"http://127.0.0.1:{srv.server_address[1]}/"
    print(f"Review page{' (DEMO: nothing is saved or pushed)' if src.demo else ''}: {url}")
    print("Leave this window open while you review; close it (or Ctrl+C) when done.", flush=True)
    if not a.no_open:
        threading.Timer(0.5, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


def add_commands(sub):
    p = sub.add_parser("review", help="open the review page to rate generated minis")
    p.add_argument("--demo", action="store_true", help="try the page on recent tries; nothing is saved")
    p.add_argument("--port", type=int, default=8790)
    p.add_argument("--no-open", action="store_true", help="don't open a browser")
    p.set_defaults(fn=cmd_review)
