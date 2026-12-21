"""Runs an art test in a throwaway copy of the repo, so the owner's own art is never moved, whatever goes wrong."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
MARK = "WB_TEST_COPY"


def rerun(test):
    """Copies what the test needs, runs it there and ends with its result. Does nothing inside the copy."""
    if os.environ.get(MARK) == str(REPO):
        return
    with tempfile.TemporaryDirectory(prefix="wb-copy-", ignore_cleanup_errors=True) as tmp:
        copy = Path(tmp).resolve() / "repo"
        skip = shutil.ignore_patterns("__pycache__", "out")
        for d in (".claude/skills/world-book", "docs/worlds", "docs/js", "docs/ref", "tests", "art/templates", "art/review", "art/pending"):
            if (REPO / d).exists():
                shutil.copytree(REPO / d, copy / d, ignore=skip)
        for f in (REPO / "art").glob("*.*"):
            if f.is_file():
                shutil.copy2(f, copy / "art" / f.name)
        free(copy)
        r = subprocess.run([sys.executable, str(copy / "tests" / Path(test).name)], cwd=copy, env={**os.environ, MARK: str(copy)})
    sys.exit(r.returncode)


def free(copy):
    """Puts some creatures back in the copy's queue, so the tests work when everything has been drawn."""
    sys.path.insert(0, str(copy / ".claude/skills/world-book/scripts"))
    from wb_common import creatures
    size = {c["slug"]: c["size"] for c in creatures()}
    for want in ("Medium", "Large"):
        for f in [f for f in sorted((copy / "art/templates").glob("*.json")) if want in size.get(f.stem, "") and f.stem != "goblin"][:6]:
            for d in ("templates", "pending"):
                for old in (copy / "art" / d).glob(f"{f.stem}.*"):
                    old.unlink()
