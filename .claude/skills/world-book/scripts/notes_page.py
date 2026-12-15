"""Build docs/notes.html (the web version of PROJECT-NOTES.md). Needs `pip install markdown`."""
import html
from pathlib import Path

import markdown

ROOT = Path(__file__).resolve().parents[4]
src = (ROOT / "PROJECT-NOTES.md").read_text(encoding="utf-8")
body = markdown.markdown(src, extensions=["tables", "fenced_code", "toc"])
title = "The World Book: project notes"
page = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="robots" content="noindex">
<style>
  :root {{ color-scheme: light dark; --ink:#1d1b18; --paper:#faf6ee; --rule:#d9cfbd; --accent:#7b2d1e; --code:#efe7d8; }}
  @media (prefers-color-scheme: dark) {{ :root {{ --ink:#ece6da; --paper:#1a1816; --rule:#3a342c; --accent:#e08a6c; --code:#26221d; }} }}
  body {{ margin:0; background:var(--paper); color:var(--ink); font:16px/1.6 system-ui, sans-serif; }}
  main {{ max-width:860px; margin:0 auto; padding:24px 20px 64px; }}
  h1 {{ font-size:1.9rem; margin:.2em 0 .4em; }}
  h2 {{ font-size:1.3rem; margin-top:2em; padding-top:.6em; border-top:1px solid var(--rule); }}
  h3 {{ font-size:1.08rem; margin-top:1.5em; }}
  a {{ color:var(--accent); }}
  code {{ background:var(--code); padding:.1em .35em; border-radius:4px; font-size:.92em; }}
  pre {{ background:var(--code); padding:12px 14px; border-radius:6px; overflow-x:auto; line-height:1.45; }}
  pre code {{ background:none; padding:0; }}
  table {{ border-collapse:collapse; width:100%; margin:1em 0; font-size:.95em; display:block; overflow-x:auto; }}
  th, td {{ border:1px solid var(--rule); padding:6px 10px; text-align:left; vertical-align:top; }}
  th {{ background:var(--code); }}
  li {{ margin:.25em 0; }}
  .back {{ font-size:.9rem; }}
</style>
</head>
<body>
<main>
<p class="back"><a href="./">← The World Book</a></p>
{body}
</main>
</body>
</html>
"""
(ROOT / "docs" / "notes.html").write_text(page, encoding="utf-8")
print("wrote docs/notes.html")
