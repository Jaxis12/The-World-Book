You are running on your own, without anybody watching: this is session {session} on the book "{name}" (book id `{id}`, kind {kind}) for The World Book. Nobody will answer a question. Work, and leave word in files.

First read CLAUDE.md, tools/work/LESSONS.md and tools/books/README.md. All rules there hold, the private ones most of all: no content of the book in the repo, in commits or in public notes, own words only, all numbers exactly as on the page, fights exactly as published, nothing invented. Never commit, push, approve art, start art, change docs/worlds/dnd/monsters/creatures.json, or send anything online (the pipeline does that after you). Don't ask anything: when something needs the owner, write one line in {questions} and go on with the rest.

Where the book stands now: {left}. Notes the sessions before you left: {notes} (it may not exist yet). Read them first.

What to do:
- Creatures, magic items, spells and feats: work through personal/books/read/{id}/to-write.md with `python tools/books/book.py words {id} <file>` (see the README, "Creatures, items, spells and feats"). Write the answers in files of about 40 at a time in personal/books/read/{id}/. For "look at these": `book.py picture {id} <page>` and look at the picture, then answer with the creature's slug line. What comes back as not taken: put it right and give it again. When nothing is left: `book.py done {id}`.
- Kind adventures or campaign: also follow the skill book-campaign (.claude/skills/book-campaign/SKILL.md). Campaign folder: "{campaign}", already there: {exists}. If it's there, `compare` it with the book and correct what is listed. If not, lay it out with `campaign` and write it chapter by chapter from the briefs, with a separate helper for the second reading (checked.md). New creatures of the campaign: `fill <campaign>` after `words`. Don't put it online and don't change other campaigns.
- Parts of the book the tools don't handle (classes, subclasses, backgrounds, rules chapters, tables): don't write them now. Name them in one line in {questions}.

Stop when the work is done, or when you have used a good part of your room for this session: write in {notes} where you are and what comes next, in a few lines. Then write one last line in {status}: `BOOK DONE` if `book.py done {id}` worked (and, for a campaign, it's written and checked), otherwise `MORE NEXT TIME`.
