# Mistakes made here before, and what catches them now

Read this before starting on a book, a campaign, templates or the site. A mistake that turns up later goes in as one line, with the check that would have caught it. If there's no check yet, write one, then add the line. No names or text from books in here: this file is public.

| What went wrong | What catches it now |
|---|---|
| Fights and bosses in campaigns were changed from the published ones, and all of them had to be put back. That was a quarter of all the writing. | `book.py compare` shows every difference from the book before anything is shipped. Nothing is "balanced" or added unless the owner asks. |
| Content was written from memory before there was a book to check it with, then checked and corrected twice. | Read the book first (`book.py read`, `facts`), then write. No book means: leave it, and say so. |
| Shop goods and places were made up that didn't make sense. | Templates come from published pieces (`book.py briefs`). Shops only sell what fits them. |
| A creature or item was named that the site doesn't have. | `book.py ship` builds first, and the build stops at a name that isn't found. |
| Page numbers were off because a scan had pages missing. | `book.py page` works out the printed number, and gives none where it can't tell. |
| "All tests passed" was said before the last one had finished. | `node tests/run.mjs` prints ALL GOOD only when every test has finished. Quote that line. |
| Moving code left a name behind that no longer existed, on a page nobody opened. | `node tools/site/pages.mjs` opens every page and reports errors. |
| The site was blank right after a push, because GitHub was still replacing the files. | `index.html` tries again by itself. `pages.mjs --live` waits until every file has arrived, then opens every page. |
| A new page used style names that another page's styles also use. It looked fine until both were loaded. | A new part of the site gets its own prefix for its style names (`sh-`, `ac-`). `tests/test_shelf.mjs` checks the shelf with the story's styles loaded. |
| A page was wider than a phone, and nobody saw it. | `pages.mjs` looks at every section at 375 wide. |
| Checking old against new by hand, page by page, cost a lot of reading. | `pages.mjs --save before`, change, `pages.mjs --against before`: only the differences are shown. |
| The server's test failed because a test server was still running from earlier. | Stop `test_cloud.mjs --keep` before `tests/run.mjs`. The test now says so itself. |
| Sorting rules guessed from memory misfile things. | Print the whole real list sorted by the rules first, fix what's wrong, and only then draw or build on it. |
| A command with a big file in it is too long for the shell on Windows. | Files over about 25,000 characters: use the Write tool. |
| For the Monster Manual 15 scripts were written that only worked for that one book, and every trait was worded by hand, also where another creature had the same one. | `book.py draft` works for any book, and remembers wording (`tools/books/wording.py`). No scripts for a single book: make the tool better, and add the case to `tests/test_book_sheets.py`. |
| A measurement looked far too good, because the answers were in what it was measured with. | Hide the thing's own answer first, and look at a few results by eye before believing a number. |
| A tool that was only tried on a scan failed on a clean PDF: joined letters, lines run together. | `tests/test_book_sheets.py` uses a clean PDF, `tests/test_books.py` also photos. |
| A test's stand-in program wrote a file into the project folder, because it cut a path at "C:". | Stand-ins in tests write only inside the test's temporary folder; `git status` after a new test. |
| College-scanner PDFs (2026-12-21): headings stuck to the paragraph before, split letters ("C LOAK"), "4th.level", "Abjuratian", stat blocks read from the bottom up, "Armor Class" on the size line. The finders took 74 of ~240 items, 38 of ~360 spells, 24 of ~140 Volo creatures. | `things.unglue()` and `facts.blocks()` mend these in place (same length); measure found/known per book before writing starts; the sheet lists pages with an Armor Class line and known names in headings that nothing was taken from. |
| A regex with a nested repeat (`(?:[A-Z]+ ?){2,}$`) hung on a long line of capitals. | Bounded character classes (`[A-Z ,'-]{3,60}`), never a repeat inside a repeat. |
| "All content" meant creatures, items, spells and feats only; classes, backgrounds and rules chapters were only listed. | `book.py done` waits for `"options": "done"`; everything else goes into a pack (README, "Everything else in a book"). |
| Scans can store pages upside down (Volo's: 105 of 226, Yawning Portal: 51): text came out backwards. | `reader.from_text` and `stats.ability_rows` read positions through `page.rotation_matrix`; count `page.rotation` per book when a new scan comes in. |
| An example in braces in pipeline.md would have crashed the next session start (`str.format`). | The pipeline fills only its own `{words}`; an error in one book holds back that book alone. |
| The sessions' questions were mostly gaps in the tools (old names, invocations read as feats, ships as creatures, known creatures without a page). | Read QUESTIONS.md early in a run and fix the tools while the other books still benefit. |
| `test | tail -1 && git commit` committed a broken file: the pipe hides the test's failure. | Save the output, keep the exit code (`r=$?`), commit only when it is 0. |
| Book sessions changed shared tools (reader.py, stats.py) while others ran; one change broke every read. | pipeline.md: tools are not theirs; report gaps in QUESTIONS.md. Run the book tests after every run. |
| `going()` missed running sessions: a command line holding the prompt spans several lines. | Join each command line onto one line before matching; test it against a live session. |
| A word list for the copy check took in "of" and "the" from spell names, so almost nothing counted as copied for ten hours: 332 copied passages got in. | Keep small words out of any "game wording" list; test the check with a plain prose sentence that must be caught. |
| "Too big" checks guessed the limit (750 KB). | Packs go into D1 in pieces (load_pack.mjs), so the real limit is 2,000,000 bytes a row; a bigger pack is split (make.parts). |
| Time and effort were guessed. | `tools/work/log.py` measures them. Start it before a job and close it after. |

## What a job took before the tools

Measured with `log.py`, the first 14 campaigns: about 370,000 tokens written for each one (writing, checking, and putting back). A quarter was putting back. The 100 templates took about 4,000 each. The first campaign made with `tools/books` is the one to compare with that.
- **Hidden test browsers piled up** (2026-12-22): Edge's launcher starts the real browser and quits, so killing the launcher left
  2,160 headless Edge processes running since the day before, and the test run got slower each time until browser tests failed.
  tools/site/browser.mjs now closes every process using the test's own profile folder; run.mjs stops a late test's whole tree.
  If tests slow down for no reason, count `msedge.exe` processes first.

## Test browsers must always stop (2026-12-23)
Left-behind headless Edge browsers filled 23 GB of memory, more than once: Edge's launcher quits at once, so the real browser
outlives a program that is force-killed (its exit clean-up never runs). Always open test browsers with tools/site/browser.mjs: it
starts tools/site/reaper.mjs, which closes any test browser whose program is gone and then quits. A long-running driver needs a
/quit route and a time limit, and every brief tells its agent to quit. `node tools/site/reaper.mjs --all` closes them all by hand.
