# The systems guide

What the World Books can already do, so a new one never starts from nothing. It describes **systems**, not content: how the storyboard,
a character builder or a shop works, why it was made that way, and how to put one in another game. The owner asked for it on 2026-12-25 and
wants it to grow with every new system and idea. Where files go and how a game is added is in `docs/worlds/README.md`; this guide says what to build it from.

The owner's rules for making a World Book are in `WORLD-BOOK-RULES.md`. Read them first. The steps from a folder of PDFs to a finished book: the `new-world-book` skill.

## How to use it

1. Find what the game needs in the table below and open **only that section** of the chapter. Don't read whole chapters.
2. Read "Take it when", "To copy it" and "Watch out". If several games have a version, the section says which to take.
3. Something marked **SHARED** (`docs/js/`, `cloud/`) you import. Everything else you **copy into your own game's folder** and change there, with your own
   two letters on every style name and address. Never link to another game's files: `tests/test_layout.mjs` stops it.
4. Read the game's own rules before you choose (the owner's permanent rule in `AGENTS.md`). A system that doesn't fit the game is left out, not bent until it does.
5. Built something new, or better? Write it down here: "Keeping it up to date", below.

## What do you need?

| The game needs | Go to |
|---|---|
| A place on the shelf, pages, private content, saving, access per player | [foundation.md](foundation.md) |
| A character builder: four compared, and a plan for a new one | [characters.md](characters.md#planning-a-builder-for-a-new-game) |
| Sheets, health and uses during play, getting better, inventory, example heroes | [characters.md](characters.md) |
| Campaigns and a storyboard, step by step into another game | [story.md](story.md#carrying-the-storyboard-and-campaign-to-a-third-game) |
| Places the game master reveals, or that a quest line reveals by itself | [story.md](story.md#revealing-the-story-by-hand-and-along-a-quest-line) |
| Any player can start and run a campaign, and invite others | [story.md](story.md#a-campaign-any-player-can-run) |
| Journal, who sees what, templates, ready-made adventures, a case file, voyages | [story.md](story.md) |
| Dice, checks, roll log, fights, turn tracker, solo play | [play.md](play.md) |
| The same creature from several books in one entry | [library.md](library.md#versions-and-kinds-in-one-entry) |
| Lists with filters, stat blocks, look up, rules pages, prices, shops, roll tables, PDF to pack | [library.md](library.md) |
| A map to explore, travel, ships, modes of their own | [maps-and-look.md](maps-and-look.md) |
| A look for the whole book, motion, covers, printing | [maps-and-look.md](maps-and-look.md) |
| What the owner wants later, or said no to | [ideas.md](ideas.md) |

## A starting set by kind of game

| Kind of game | Begin with |
|---|---|
| Heroes with classes and levels, a game master | Builder with one page per step, rules engine, live state, storyboard and campaigns, turn tracker with a GM, stat blocks with versions |
| Light rules, a crew, a game master | Builder with a message per step, storyboard and campaigns, gauges and group rolls, roll log |
| Investigation | Builder on one long page, case file, percentile checks, small turn tracker |
| Exploring, solo or together | Short-form builder, hex map, generated places, voyage, automated fights, oracle |

Every one of them also needs, from [foundation.md](foundation.md): shelf, private packs, saving, who sees what, tests.

## Starters

Small files with no game in them, in `systems/starters/`. Copy one into your game's folder and fill it in. They import nothing and are tested in `tests/test_starters.mjs`.

| File | What it is |
|---|---|
| `systems/starters/builder.js` | Steps and choices as data; what's still open, closed options with a reason, picks that come back, "fill in the rest", ready-made characters, a plain page |
| `systems/starters/campaigns.js` | A campaign any player can start and run: who's its game master, who's at the table, whose characters are in it, what its game master may touch, looking as a player |
| `systems/starters/versions.js` | One entry for a thing that's in several books, kinds under one heading |
| `systems/starters/dice.js` | "2d6+3", one die plus a bonus, mine against theirs, roll under with bonus and penalty dice, counting successes, exploding, roll tables. Fixed dice for tests |
| `systems/starters/quests.js` | A quest line: asked to find somebody, the next place appears by itself; guesses show nothing, twists can be held back, undo |
| `systems/starters/secrets.js` | The game master's secrets in an item of their own, who gets what, a foe's health in words |

The pages and server side of a new game start from `docs/worlds/_template/`. For the storyboard there's no starter: copy the Teens in Space files, as its section says.

## Keeping it up to date

**Every chat may add here without asking** (the owner, 2026-12-28). Read the file again right before you change it, change only your part, and keep what others wrote.

**Part of the job, not a chore for later.** Whoever builds, changes or removes a system updates its section in the same piece of work:

- **A new system** gets a section in the chapter it belongs to, in the shape below, and a line in that chapter's "Which one to take".
- **A new version of a system that's here** (another game's builder, another map) goes in the same section, with when to pick which. A new character builder
  also gets a column in "The builders side by side" and a section of its own.
- **A new idea** of the owner's, or one that came up while building, goes in [ideas.md](ideas.md) with the date and who had it. Built? Take it out there and write the section.
- **A trap you fell into** goes under "Watch out" there. If it's fixed later, take it out.
- "Status: being built" goes once the game is online.
- Copied by a second game? Then ask whether it should be a starter or shared code. Shared code is the owner's decision.

This guide is public: invented examples only, no names, text or numbers out of bought books.

`node tests/test_systems.mjs` fails when the guide names a file or function that's gone, and when a committed code file of the site isn't in any chapter.
It can't tell whether the words are still true: read the section after changing the code.

```
## <System name>
**What it does:** 1-3 sentences, from the user's side.
**Take it when:** ... **Skip it when:** ...
**Where:** `docs/worlds/<id>/<file>.js` (`export`, `export`), one line per game that has a version. Say SHARED if it's imported.
**How it works:** 3-8 bullets: the shape of the data with an invented example, what happens, what's saved where, who sees what.
**To copy it:** what to take, what it leans on, what belongs to that game and must be replaced.
**Watch out:** the traps.
**Example tutorial:** a few basic steps that teach a beginner to use it, with invented content. Whoever copies the system rewrites them for their game.
**Tests:** which to copy.
```

## Chapters checked

| Chapter | Last read against the code |
|---|---|
| All six | 2026-12-25. Cthulhu and Teens in Space were still being built that day. |
| Cyberpunk RED | 2026-12-25, after its first full build: foundation, characters, library, play and story. |
