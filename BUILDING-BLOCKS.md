# Building blocks: the reference for new content

How new places, towns, people, quests and adventures get into The World Book. One standard, so everything looks alike, can be
pasted into any campaign, and can be checked by a program.

- **The format itself**, with every field: [`docs/worlds/dnd/blocks/format.txt`](docs/worlds/dnd/blocks/format.txt). It's also on the site, behind "Add a template", with a button
  that copies it for an AI.
- **The Templates box** (Story, Templates) lists everything in `docs/worlds/dnd/blocks/` and what the owner made with "Make it a template".
- **Four finished samples:** a location ([The Unsettled Bill](docs/worlds/dnd/blocks/unsettled-bill.txt)), a quest ([The Orchard That Walked](docs/worlds/dnd/blocks/walking-orchard.txt)),
  a town ([Overhaul](docs/worlds/dnd/blocks/overhaul.txt)) and an NPC list ([Twelve people](docs/worlds/dnd/blocks/twelve-people.txt)). All original.
- **The research** behind it (25 adventures, 29 places and people, with sources) is on the owner's PC in `personal/books/dnd/research/`.

## Two lanes. Choose before you write

| | Original | Companion |
|---|---|---|
| What | Our own names, places, plot, map and words | Notes for running a published book the owner has |
| Where it goes | `docs/worlds/dnd/blocks/`, on the public site | `personal/books/dnd/campaigns/<slug>/` (never committed), then only to the DM who's signed in |
| Real names from books | No | Yes, but every sentence, map and read-aloud text is our own |
| Rules | Part 3 of the format | `personal/books/dnd/campaigns/FORMAT.md`, and `CHECK-BRIEF.md` for checking it |

Other words alone don't make somebody else's story ours. That's why companions stay private, short, and point to the book for the rest.

## From a source to a block, step by step

1. **Collect.** Two or more sources. For each, four lines: goal, structure, tension, twist. No sentences from them.
2. **Break it into blocks.** Which places, people, groups, events, items and secrets are there? One bubble each. Rooms of a dungeon stay together in one bubble with a map.
3. **Choose the lane.** For the original lane, change names, place, culture, motive, order, clues, solution, map and one ending.
4. **Fill in the fields** for each kind (part 2 of the format). What isn't known stays out, or is marked "(not confirmed)". Never guess.
5. **Tie it together.** At least two strings from each important bubble. Each conclusion gets three clues in different places.
6. **Check** with part 4 of the format, then with a program:
   - `node tests/test_blocks.mjs` for blocks on the site: links, creatures, maps, and text for both players and DM.
   - `node personal/books/dnd/campaigns/check.mjs <slug>` for a companion campaign.
7. **Publish.** A block: put its file in `docs/worlds/dnd/blocks/`, list it in `docs/worlds/dnd/blocks/new.json` (`[{file, name, group, levels, blurb}]`), run
   `node .claude/skills/world-book/scripts/blocks_index.mjs`, then `node tests/test_templates.mjs`. A campaign: `node personal/books/dnd/build_dm.mjs`, then upload the packs (see `PROJECT-NOTES.md`).
   A campaign that's already set up offers the corrections by itself, and keeps what the DM changed.

## The template library: what's in it, and what makes one good

Ready-made pieces for any campaign, in `docs/worlds/dnd/blocks/` (16 more, from published adventures, are only in the DM’s own pack). The Templates box sorts and filters them.

| Size | Bubbles | What it is | Good for |
|---|---|---|---|
| One person or thing | 1 | A pedlar, a running joke, a scene on the road, a list to roll on | Two minutes of reading, tonight |
| Small | 2 to 5 | A shop or inn with its people, a haunted cellar, a short quest | One scene to one evening |
| Medium | 6 to 12 | A village, a dungeon with a bubble for each room, a festival | One or two evenings |
| Large | 13 to 30 | A town with districts and sides, a dungeon in several levels | A stretch of a campaign |
| Huge | 31 and up | A city, a mega structure, a dungeon to come back to for years | A whole campaign's home |

**What people love most**, from favourite-character threads, shop lists and dungeon contests. We take the pattern, never the piece itself:
- **It comes back.** The best-loved characters turn up again and again, a little changed. Every template says how, under "Again".
- **One trait you can act out in a second.** A sound, a habit, one line. Not a backstory.
- **A stereotype with one thing turned round.** The quiet villain, the shy dungeon, the honest thief.
- **A shop with a rule.** One each, no coins, only at night. Working around the rule is the fun.
- **Something just out of reach** in the window, and something valuable that its owner doesn't understand.
- **A dungeon in one sentence,** with a question in it: who's still cleaning this place?
- **It answers to the players.** It remembers what they did, wears what they paid with, keeps a parcel with their name on it.

**Rules for a template**
1. One top bubble with everything inside. Nothing in it needs a certain campaign, god, country or villain.
2. **Fits** says where it can go. **Again** says how it comes back, later on or in another campaign.
3. Fights stand in the room where they happen, with their level, a way out without fighting, and an easier and a harder version.
4. Everybody has stats, something they want, and a way to play them. Only monsters and items that are in this book: no made-up shop goods or magic items
   (the owner's rule). What a shop sells has to make sense for that shop.
5. Leave one thing open for the DM to fill in: a parcel, a buyer, a name on a list. That's the string to their own campaign.

## Why the good ones work

What well-loved adventures, places and characters have in common, as something to build rather than something to copy.

**Openings**
- Something nobody can ignore happens in the first minute, and it's a little absurd.
- A small job opens into something old: rats, and behind them a wall that sounds hollow.
- A favour for a likeable person who can't pay.

**Engines (what keeps it moving)**
- A slow threat with three to five steps players can see. The DM moves it, not the calendar.
- Two groups in one building who both need the party.
- Rivals who are after the same thing, with a plan of their own.
- A deadline that everyone knows: the vote, the wedding, the tide.
- A place that wakes up in stages the longer you stay.

**Twists that hold up**
- The monster is fleeing from something. The haunting is a cover. The victim did it, for a good reason.
- The helper is the cause, and knows it.
- The answer is rolled by the DM beforehand, and all the clues still fit.

**Places people remember**
- One rule that isn't true anywhere else, told at the door.
- Everyone there does one odd thing together, as if it were normal.
- An unusual price: a book, a promise, a memory.
- A home base with regulars, where things change while the party is away.
- A town with one problem that heroes can visibly fix, and two sides who both have a point.

**People tables adopt**
- Weak, useful and in trouble.
- A shopkeeper who's a friend first.
- Cheerful in a grim place.
- A villain with good manners.
- One habit to act out and one line to say do more than a page of history.

**What DMs complain about, and what to do**

| Trouble | Do this |
|---|---|
| The first fight kills everyone | Make the first one the easiest, and write an easier version of every fight |
| One missed roll stops the story | Three clues in different places, and no locked door without a second way |
| Too much to read aloud | 40 to 80 words, then stop |
| Facts are far from where they're needed | Put them in the bubble where they're used, and link the rest |
| Quests lead nowhere | Two strings out of every quest |
| Too many people at once | One line each first. The rest when the players come back |
| The helper does all the work | Say what they can't or won't do |
| It ends only one way | Write the win, the half win, the defeat, and joining the other side |

## How much is enough

| | Places | People | Groups | Rumours |
|---|---|---|---|---|
| A location | 1, with 3 features | 1 to 3 | 0 to 1 | 3 to 4 |
| A quest for one evening | 2 to 4 | 3 to 5 | 1 to 2 | 3 |
| A village | 5 to 6 | 6 | up to 2 | 4 to 6 |
| A town | 6 to 10 | 6 to 10 | 2 to 3 | 6 to 10 |
| A city | 4 to 7 districts, 3 or 4 each | 5, and 3 per district | 3 to 5 | 10 to 12 |
| A campaign | 40 to 100 | 30 to 100 | 4 to 8 | one table per region |

At most 12 bubbles directly inside one, and show players three or four places at first.
