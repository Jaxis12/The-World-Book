You are running on your own, without anybody watching. Nobody answers questions: decide by the rules below.

The job: the campaign "{slug}" of The World Book still has passages that are word for word from the owner's book. The owner's rule is own words, never copied. Rewrite every one of them.

1. Run `python tools/books/book.py compare {slug}` from C:\WorldBook. It writes {file}; its part "Word for word from the book: rewrite" lists each passage and where it is (a bubble's text, read or secret, a fight, an item, a creature's trait).
2. Find each passage in personal/books/dnd/campaigns/{slug}/ (the bubble files, monsters.json, items.json) and rewrite that sentence in your own words: a different build, other words. Keep exactly every name, number, die roll, DC, distance, duration, condition and rule. Don't drop or add anything. Names of places, people and things stay as they are.
   For a creature's trait or action: say the same rule another way ("It can stay under water for 15 minutes without breathing" for "can hold its breath for 15 minutes").
3. Run the compare again. Repeat until that part says 0. A few lines may be false alarms that can't be put another way (a list of names): rewrite the words around them.
4. Then run `node personal/books/dnd/campaigns/check.mjs {slug}` and fix anything it says, until it says OK.

Touch only personal/books/dnd/campaigns/{slug}/. Don't change tools/, other campaigns, the books' files, or anything in docs/. Don't commit, push or send anything online. Don't use tools/work/log.py.
When it's done, write as the last line of personal/books/dnd/books/pipeline/rewrite-{slug}.status: REWRITE DONE (or, if something stopped you, REWRITE STUCK and why).
