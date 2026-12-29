"""Test of chunked generation (`wb.py generate --chunk N`) and publishing from the review page, against
the fake ComfyUI in test_generate.py. Nothing is pushed. It runs in a throwaway copy (sandbox.py), so the real art is never touched.
"""
import json
import shutil
import subprocess
import sys
import tempfile
import threading
from argparse import Namespace
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_generate as tg                      # noqa: E402  (the fake ComfyUI)

REPO, ART = tg.REPO, tg.ART
sys.path.insert(0, str(REPO / ".claude/skills/world-book/scripts"))

DIRS = [ART / "pending", ART / "candidates", ART / "sources/local", ART / "inbox", ART / "chunks",
        ART / "templates", ART / "rejected", REPO / "docs/worlds/dnd/monsters/ref"]
FILES = [ART / "queue.md", ART / "queue.json", ART / "review/PENDING.md", ART / "generator.json",
         ART / "feedback.json", ART / "review/identical-minis.md", REPO / "docs/worlds/dnd/monsters/art.json"]


def main():
    srv = ThreadingHTTPServer(("127.0.0.1", 0), tg.Fake)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}"
    backup = Path(tempfile.mkdtemp(prefix="wb-chunks-"))
    existed = {p: p.exists() for p in DIRS}
    for p in DIRS:
        if p.exists():
            shutil.copytree(p, backup / p.relative_to(REPO))
    keep = {p: p.read_bytes() for p in FILES if p.exists()}
    for p in (ART / "chunks", ART / "pending", ART / "inbox"):   # start clean
        shutil.rmtree(p, ignore_errors=True)
    try:
        import chunks
        T = [c["slug"] for c in tg.test_creatures()]
        out = tg.run("generate", "--url", url, "--chunk", "2", "--only", *T,
                     "--candidates", "2", "--seed", "0")
        assert "Chunk 1 is ready for review: 2 creatures" in out, out
        assert "Chunk 2 is ready for review: 1 creatures" in out, out
        c1, c2 = chunks.all_chunks()
        assert c1["status"] == c2["status"] == "ready"
        assert set(c1["done"]) | set(c2["done"]) == set(T)
        for s in c1["done"] + c2["done"]:
            assert (ART / "pending" / f"{s}.json").exists(), s
        assert not list((ART / "inbox").glob("*.png")), "inbox must be empty once a chunk is converted"

        # the review page's view of it
        import review
        st = review.ChunkSource().state()
        cards = st["chunks"][0]["creatures"]
        assert len(cards) == 2 and all(len(c["tries"]) == 2 for c in cards)
        assert all(t["rows"] for c in cards for t in c["tries"] if t["ok"])

        # choices: refused for unknown creature / missing note; publishing needs every creature rated
        a, b = c1["done"]
        for bad in ((a, "redraw", ""), ("cat", 1, ""), (a, 7, "")):
            try:
                chunks.decide(c1["id"], *bad)
                raise AssertionError(f"decide{bad} should be refused")
            except ValueError:
                pass
        other = 1 if json.loads((ART / "candidates" / a / "picked.json").read_text())["picked"] == 2 else 2
        chunks.decide(c1["id"], a, other, "")
        try:
            chunks.publish(c1["id"], push=False)
            raise AssertionError("publishing with a creature unrated should be refused")
        except ValueError as e:
            assert "still to rate" in str(e)
        chunks.decide(c1["id"], b, "redraw", "make it taller")

        # the lock: while held, another process can't publish or convert
        with chunks.art_lock():
            r = subprocess.run([sys.executable, "-c", "import sys; sys.path.insert(0, sys.argv[1]); import chunks\n"
                                "try:\n with chunks.art_lock(timeout=1): print('got it')\n"
                                "except TimeoutError: print('busy')", str(REPO / ".claude/skills/world-book/scripts")],
                               capture_output=True, text=True)
            assert r.stdout.strip().splitlines()[-1] == "busy", r.stdout + r.stderr

        res = chunks.publish(c1["id"], push=False)
        assert len(res["kept"]) == 1 and len(res["redraw"]) == 1, res
        t = json.loads((ART / "templates" / f"{a}.json").read_text())
        assert t["source"]["kind"] == "local"
        assert json.loads((ART / "candidates" / a / "picked.json").read_text())["picked"] == other
        assert not (ART / "pending" / f"{a}.json").exists() and not (ART / "pending" / f"{b}.json").exists()
        assert chunks.pending_redraws() == [b]
        assert "make it taller" in json.loads((ART / "feedback.json").read_text())[b]
        assert a in json.loads((REPO / "docs/worlds/dnd/monsters/art.json").read_text())
        try:
            chunks.decide(c1["id"], a, 1, "")
            raise AssertionError("a published chunk must not change")
        except ValueError:
            pass

        # next run: the redraw goes at the end of the next chunk, with the note in its prompt
        n = len(tg.JOBS)
        out = tg.run("generate", "--url", url, "--chunk", "2", "--only", *T,
                     "--candidates", "1", "--seed", "1")
        c3 = chunks.all_chunks()[-1]
        assert c3["number"] == 3 and c3["slugs"] == [] and c3["redraws"] == [b] and c3["status"] == "ready", c3
        prompts = [j["wf"]["3"]["inputs"]["text"] for j in list(tg.JOBS.values())[n:]]
        assert prompts and all("make it taller" in p for p in prompts), prompts
        assert chunks.pending_redraws() == []
        out = tg.run("generate", "--url", url, "--chunk", "2", "--only", *T)
        assert "All done: 0 creature(s)" in out, "nothing left: creatures waiting in ready chunks are skipped"
        print("all passed")
    finally:
        srv.shutdown()
        for p in DIRS:
            if p.exists():
                shutil.rmtree(p)
            if existed[p]:
                shutil.copytree(backup / p.relative_to(REPO), p)
        shutil.rmtree(backup, ignore_errors=True)
        for p in FILES:
            if p in keep:
                p.write_bytes(keep[p])
            else:
                p.unlink(missing_ok=True)


if __name__ == "__main__":
    tg.sandbox.rerun(__file__)
    main()
