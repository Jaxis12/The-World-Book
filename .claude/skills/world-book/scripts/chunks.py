"""Chunked generation and publishing for the review page.

  wb.py generate --chunk 25   draw the queue 25 creatures at a time
  wb.py review                rate finished chunks in the browser (see review.py)

How a chunk moves:
  drawing    the generator is making its tries. Nothing of it is in art/inbox or art/pending yet, and
             the review page only shows its progress.
  ready      all of its creatures are drawn and converted (art/pending/). From here on only the review
             page touches it: the generator never writes a ready chunk again.
  published  the owner rated every creature. Kept tries were approved, committed and pushed; redraws
             went back in the queue with the owner's note, and are added at the end of the chunk being
             drawn at the time (or the next one).

The generator's convert step and the review page's publish step both change the shared files
(art/inbox, art/pending, art/queue.*, docs/worlds/dnd/monsters/art.json, git), so each holds a lock while it does.
Chunk state lives in art/chunks/ (not committed).
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
import time
from argparse import Namespace
from contextlib import contextmanager
from pathlib import Path

from wb_common import ART, creatures

CHUNKS = ART / "chunks"
REDRAWS = CHUNKS / "redraws.json"
LOCK = CHUNKS / ".lock"
CANDIDATES = ART / "candidates"
INBOX = ART / "inbox"
REPO = ART.parent


# ------------------------------------------------------------------ lock and files
@contextmanager
def art_lock(timeout: float | None = None, quiet=False):
    """One process at a time may change the shared art files. Released by the OS if a process dies."""
    CHUNKS.mkdir(parents=True, exist_ok=True)
    f = open(LOCK, "a+b")
    start, told = time.time(), False
    while True:
        try:
            f.seek(0)
            if os.name == "nt":
                import msvcrt
                msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
            break
        except OSError:
            if timeout is not None and time.time() - start > timeout:
                f.close()
                raise TimeoutError("the art files are busy (the generator is converting a chunk); try again in a minute")
            if not told and not quiet:
                print("  waiting for the review page to finish publishing...", flush=True)
                told = True
            time.sleep(0.5)
    try:
        yield
    finally:
        try:
            f.seek(0)
            if os.name == "nt":
                import msvcrt
                msvcrt.locking(f.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                import fcntl
                fcntl.flock(f, fcntl.LOCK_UN)
        finally:
            f.close()


def read_json(p: Path, default=None):
    for _ in range(20):
        try:
            return json.loads(p.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return default
        except (PermissionError, json.JSONDecodeError):   # being replaced right now
            time.sleep(0.1)
    return json.loads(p.read_text(encoding="utf-8"))


def write_json(p: Path, obj):
    """Write atomically, so a reader never sees half a file."""
    p.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=p.parent, prefix=p.stem, suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(obj, f, indent=1)
    for i in range(50):
        try:
            os.replace(tmp, p)
            return
        except PermissionError:   # Windows: someone is reading it
            time.sleep(0.1)
    os.replace(tmp, p)


def chunk_path(cid: str) -> Path:
    return CHUNKS / f"{cid}.json"


def all_chunks() -> list[dict]:
    out = []
    for p in sorted(CHUNKS.glob("chunk-*.json")):
        ch = read_json(p)
        if ch:
            out.append(ch)
    return out


def save_chunk(ch):
    write_json(chunk_path(ch["id"]), ch)


def chunk_slugs(ch) -> list[str]:
    return ch["slugs"] + [s for s in ch.get("redraws", []) if s not in ch["slugs"]]


def rated_slugs(ch) -> list[str]:
    """The creatures the owner rates: every drawn one. Failed ones (no image came back) aren't rated;
    they go back in the queue and are tried again in a later chunk."""
    from wb_common import doubles
    hidden = doubles() if ch["status"] != "published" else {}
    return [s for s in chunk_slugs(ch) if s in ch["done"] and s not in hidden]


def pending_redraws() -> list[str]:
    return read_json(REDRAWS, []) or []


# ------------------------------------------------------------------ drawing
def run_chunks(a, comfy, prof, prof_name, ckpt, lora, n):
    from artqueue import cmd_inbox, write_queue
    from gen import _run, keep_awake, stage_inbox
    from wb import descriptions
    by_slug = {c["slug"]: c for c in creatures()}
    size = a.chunk
    total, t_start, per_image = 0, time.time(), []
    log = CANDIDATES / "run-log.txt"
    CANDIDATES.mkdir(parents=True, exist_ok=True)
    keep_awake(True)
    try:
        while True:
            if a.limit is not None and total >= a.limit:
                break
            with art_lock():
                queue = write_queue()
                ch = next((c for c in all_chunks() if c["status"] == "drawing"), None)
                if ch:
                    print(f"\n=== Chunk {ch['number']}: carrying on ({len(ch['done'])} of "
                          f"{len(chunk_slugs(ch))} already drawn) ===", flush=True)
                else:
                    ch = new_chunk(a, queue, size if a.limit is None else min(size, a.limit - total))
                    if not ch:
                        break
            by_q = {e["slug"]: e for e in queue}
            descs = descriptions()
            label = f"chunk {ch['number']} "

            def draw(slugs):
                todo = [by_q[s] for s in slugs if s in by_q and s not in ch["done"] and s not in ch["failed"]]
                if not todo:
                    return
                def on_done(slug):
                    ch["done"].append(slug)
                    save_chunk(ch)
                _run(a, todo, comfy, prof, prof_name, ckpt, lora, n, by_slug, descs, log, per_image,
                     defer_inbox=True, on_done=on_done, label=label)
                for e in todo:                       # no image came back for these
                    if e["slug"] not in ch["done"] and e["slug"] not in ch["failed"]:
                        ch["failed"].append(e["slug"])
                save_chunk(ch)

            draw(chunk_slugs(ch))
            for _ in range(3):                       # redraws asked for while this chunk was drawn
                with art_lock():
                    queue = write_queue()
                    by_q.update({e["slug"]: e for e in queue})
                    extra = [s for s in pending_redraws() if s not in chunk_slugs(ch)]
                    if extra:
                        ch["redraws"] += extra
                        write_json(REDRAWS, [s for s in pending_redraws() if s not in extra])
                        save_chunk(ch)
                if not extra:
                    break
                print(f"  adding {len(extra)} redraw(s) to the end of chunk {ch['number']}: "
                      + ", ".join(by_slug[s]["name"] for s in extra if s in by_slug), flush=True)
                draw(extra)

            with art_lock():                         # convert: only now does the chunk touch shared files
                print(f"Chunk {ch['number']} drawn. Converting for review...", flush=True)
                for s in ch["done"]:
                    stage_inbox(s)
                cmd_inbox(None)
                ch["status"] = "ready"
                ch["ready_at"] = time.strftime("%Y-%m-%d %H:%M")
                save_chunk(ch)
            total += len(ch["done"]) + len(ch["failed"])
            msg = (f"=== Chunk {ch['number']} is ready for review: {len(ch['done'])} creatures"
                   + (f", {len(ch['failed'])} failed ({', '.join(ch['failed'])})" if ch["failed"] else "")
                   + f". {total} done this run in {(time.time() - t_start) / 60:.0f} min. ===")
            print(msg, flush=True)
            with log.open("a") as f:
                f.write(time.strftime("%Y-%m-%d %H:%M ") + msg + "\n")
    finally:
        keep_awake(False)
    print(f"All done: {total} creature(s) drawn this run. Rate them with: wb.py review", flush=True)


def new_chunk(a, queue, size) -> dict | None:
    """The next `size` creatures of the queue, plus any redraws waiting (added at the end)."""
    redo = pending_redraws()
    busy = set()                    # in a chunk being drawn, or drawn and waiting for the owner
    for c in all_chunks():
        if c["status"] == "drawing":
            busy.update(chunk_slugs(c))
        elif c["status"] == "ready":
            busy.update(c["done"])
    q = queue
    if a.only:
        q = [e for e in q if e["slug"] in set(a.only)]
    if a.kind:
        q = [e for e in q if e["kind"] == a.kind]
    fresh = [e["slug"] for e in q
             if e["slug"] not in redo and e["slug"] not in busy
             and not (CANDIDATES / e["slug"] / "picked.json").exists() and not (INBOX / f"{e['slug']}.png").exists()]
    in_q = {e["slug"] for e in queue}
    redraws = [s for s in redo if s in in_q]
    slugs = fresh[:size]
    if not slugs and not redraws:
        return None
    number = max([c["number"] for c in all_chunks()] or [0]) + 1
    ch = {"id": f"chunk-{number:03d}", "number": number, "status": "drawing",
          "created": time.strftime("%Y-%m-%d %H:%M"), "slugs": slugs, "redraws": redraws,
          "done": [], "failed": [], "decisions": {}}
    save_chunk(ch)
    write_json(REDRAWS, [s for s in redo if s not in redraws])
    print(f"\n=== Chunk {number}: {len(slugs)} creatures"
          + (f" + {len(redraws)} redraw(s)" if redraws else "") + " ===", flush=True)
    return ch


# ------------------------------------------------------------------ publishing
def decide(cid, slug, choice, note):
    p = chunk_path(cid)
    ch = read_json(p)
    if not ch or ch["status"] != "ready":
        raise ValueError("that chunk can't be changed (it isn't finished, or it's already published)")
    if slug not in rated_slugs(ch):
        raise ValueError(f"{slug} isn't in this chunk")
    if choice is None:
        ch["decisions"].pop(slug, None)
    elif choice == "redraw":
        if not note:
            raise ValueError("say what to fix, so the next try is different")
        ch["decisions"][slug] = {"choice": "redraw", "note": note}
    else:
        n = int(choice)
        if not (CANDIDATES / slug / f"{n}.png").exists():
            raise ValueError(f"{slug} has no try {n}")
        ch["decisions"][slug] = {"choice": n, "note": ""}
    save_chunk(ch)
    return ch["decisions"]


def _git(*args, check=True):
    ident = []
    if not subprocess.run(["git", "config", "user.email"], cwd=REPO, capture_output=True, text=True).stdout.strip():
        ident = ["-c", "user.name=World Book review", "-c", "user.email=worldbook-review@localhost"]
    r = subprocess.run(["git", *ident, *args], cwd=REPO, capture_output=True, text=True)
    if check and r.returncode:
        raise RuntimeError(f"git {args[0]} failed: {(r.stderr or r.stdout).strip()[-400:]}")
    return r


def publish(cid, push=True):
    from artqueue import FEEDBACK, PENDING, cmd_approve, cmd_inbox, cmd_reject, feedback
    from gen import cmd_pick
    by_slug = {c["slug"]: c for c in creatures()}
    with art_lock(timeout=900, quiet=True):
        ch = read_json(chunk_path(cid))
        if not ch or ch["status"] != "ready":
            raise ValueError("that chunk isn't ready to publish (still drawing, or already published)")
        slugs = rated_slugs(ch)
        dec = ch["decisions"]
        missing = [by_slug[s]["name"] for s in slugs if s not in dec]
        if missing:
            raise ValueError("still to rate: " + ", ".join(missing))
        keep = {s: dec[s]["choice"] for s in slugs if dec[s]["choice"] != "redraw"}
        redo = {s: dec[s]["note"] for s in slugs if dec[s]["choice"] == "redraw"}

        swapped = False
        for s, n in keep.items():
            meta = read_json(CANDIDATES / s / "picked.json", {})
            if meta.get("picked") != n or not (PENDING / f"{s}.json").exists():
                cmd_pick(Namespace(slug=s, n=n, no_convert=True))
                swapped = True
        if swapped:
            cmd_inbox(None)
        not_converted = [s for s in keep if not (PENDING / f"{s}.json").exists()]
        if not_converted:
            raise RuntimeError("could not convert the chosen try for: " + ", ".join(not_converted)
                               + ". Choose another try or Redraw for those.")
        if keep:
            cmd_approve(Namespace(slugs=list(keep), all=False, except_=None))
        for s, note in redo.items():
            if (PENDING / f"{s}.json").exists():
                cmd_reject(Namespace(slugs=[s], all=False, except_=None, note=note))
            else:                                   # nothing converted: just keep the note
                fb = feedback()
                fb.setdefault(s, []).append(note)
                FEEDBACK.write_text(json.dumps(fb, indent=1))
                shutil.rmtree(CANDIDATES / s, ignore_errors=True)
        if redo:
            write_json(REDRAWS, pending_redraws() + [s for s in redo if s not in pending_redraws()])
            from artqueue import write_queue
            write_queue()
        ch["status"] = "published"
        ch["published_at"] = time.strftime("%Y-%m-%d %H:%M")
        save_chunk(ch)

        result = {"kept": [f"{by_slug[s]['name']} (try {n})" for s, n in keep.items()],
                  "redraw": [f"{by_slug[s]['name']}: {note}" for s, note in redo.items()],
                  "pushed": False}
        if not push:
            return result
        try:
            result.update(_commit_and_push(ch, keep, redo, by_slug))
        except RuntimeError as e:
            result["error"] = (f"Saved and approved here, but not on the website yet: {e}. "
                               "It will go up with the next chunk you publish, or ask Claude to push.")
        ch["pushed"] = result["pushed"]
        ch["commit"] = result.get("commit")
        save_chunk(ch)
        return result


def _commit_and_push(ch, keep, redo, by_slug):
    from wb_common import TEMPLATES
    paths = ["art/feedback.json", "art/queue.json", "art/queue.md", "art/review/PENDING.md",
             "art/review/identical-minis.md", "docs/worlds/dnd/monsters/art.json"]
    for s in keep:
        t = read_json(TEMPLATES / f"{s}.json")
        paths.append(f"art/templates/{s}.json")
        for key in ("file", "back_file"):
            if t["source"].get(key):
                paths.append(t["source"][key].replace("\\", "/"))
    paths = [p for p in paths if (REPO / p).exists()] + ["docs/worlds/dnd/monsters/ref", "art/templates"]   # templates: twins too
    _git("add", "-A", "--", *paths)
    if not _git("diff", "--cached", "--quiet", check=False).returncode:
        return {"pushed": True, "message": "Nothing new to commit."}
    lines = [f"Review chunk {ch['number']}: {len(keep)} minis approved"
             + (f", {len(redo)} sent back" if redo else ""), ""]
    if keep:
        lines.append("Approved: " + ", ".join(by_slug[s]["name"] for s in keep) + ".")
    for s, note in redo.items():
        lines.append(f"Redraw {by_slug[s]['name']}: {note}")
    msg = CHUNKS / ".commit-msg.txt"
    msg.write_text("\n".join(lines) + "\n", encoding="utf-8")
    _git("commit", "-q", "-F", str(msg), "--", *paths)
    commit = _git("rev-parse", "--short", "HEAD").stdout.strip()
    _git("pull", "-q", "--rebase", "--autostash")
    _git("push", "-q")
    commit = _git("rev-parse", "--short", "HEAD").stdout.strip()
    return {"pushed": True, "commit": commit,
            "message": f"Pushed to GitHub (commit {commit}). The website updates in a minute or two."}
