# Characters: builders, sheets and everything on them

How each game makes a character, shows it, keeps it up to date during play, and lets the table see it.
Every builder of every world book is here as an example, then the systems around them.
Copy files into your own game's folder. Never import from another game's folder.

## The builders side by side

| | D&D | Astroprisma | Cthulhu (being built) | Teens in Space (being built) |
|---|---|---|---|---|
| **Section** | [D&D](#builder-one-page-per-step-dd) | [Astroprisma](#builder-one-short-form-astroprisma) | [Cthulhu](#builder-one-long-page-with-numbered-panels-cthulhu) | [Teens in Space](#builder-steps-with-a-message-each-teens-in-space) |
| **Form** | One page per step, each with its own address | One short form, one button at the end | One long page, five numbered panels | Step tabs on one page |
| **Order** | Class and level, background, species, abilities, skills and features, spells (only if any), equipment, name and details | Name, origin, the origin's own choices, role (some origins only), one skill, whose it is | Characteristics, age, occupation, skills, name and story | Species, archetype, dice, flaw, improvements, questions, name |
| **Choices** | The rules engine lists every choice with its options and why an option is closed | Radio cards and selects; extra choices are read out of the origin's text | Number boxes and two pools of points counting down | Cards and selects; changing an early answer clears what hangs on it |
| **Validation** | Live. A count of open choices per step, a list on the sheet. Never blocks | On submit only, one message | Soft. A name is needed; overspending warns once, a second press saves | Live. One message per step; Finish is closed until all are empty |
| **Random or ready-made** | "Fill in the rest for me" per step; example heroes at any level; ability scores can be rolled | Random name only | Rolled numbers, or a quick fixed set; a person from the book becomes a sheet | None |
| **Live preview** | Line on top: name, level, HP, AC | None, only the gear text under a pick | Derived numbers beside the inputs, skill totals | Dice step shows each die and bonus with the reason; points left |
| **Draft** | Saved at every click, from the first page | Not saved until submit | In memory only, lost when you leave | Saved from the first change, marked as not finished |
| **Getting better** | Level up on the sheet, then the builder opens at the first open choice | No levels. Spend experience on skills on the sheet; implants, faction favor | No levels. Skills used well get a tick; a button rolls improvement for ticked ones | No levels. Spend improvement points in a shop on the sheet |

## Which one to take

| Need | Entry |
|---|---|
| Many choices that depend on each other, with levels | [Builder: one page per step](#builder-one-page-per-step-dd) |
| Three or four picks and you're playing | [Builder: one short form](#builder-one-short-form-astroprisma) |
| Rolled numbers and point pools | [Builder: one long page](#builder-one-long-page-with-numbered-panels-cthulhu) |
| A few steps, free order, draft kept, points to spend | [Builder: steps with a message each](#builder-steps-with-a-message-each-teens-in-space) |
| Starting from nothing | [Planning a builder for a new game](#planning-a-builder-for-a-new-game) |
| Finished numbers from what the player picked | [Rules engine](#rules-engine-apart-from-the-pages) |
| Content that isn't in the public site | [Added content](#added-content-and-checking-it) |
| Where characters are kept, files, share codes | [Saving and sharing](#saving-files-and-share-codes) |
| A sheet to read, play from or print | [The sheet](#the-sheet-on-screen-and-on-paper) |
| HP, uses, conditions, rests | [Live state](#live-state-hp-uses-conditions-rests) |
| Levels or spending points | [Getting better](#getting-better-levels-or-points) |
| Lists with hundreds of options | [Long choice lists](#long-choice-lists) |
| The same race in several books | [Versions and lineages](#versions-and-lineages-from-several-books) |
| Two classes in one character | [Several classes](#several-classes-in-one-character) |
| "Needs X first", skill trees | [Prerequisites and trees](#prerequisites-and-skill-trees) |
| Characters to look at or take | [Example heroes](#example-heroes-with-a-level-slider) |
| Items, coins, sending things | [Inventory, coins and parcels](#inventory-coins-and-parcels) |
| Items that change numbers | [Item effects](#item-effects-on-the-sheet) |
| Others' characters, the DM's overview | [Seeing the party](#seeing-the-party) |
| The dead and the retired | [Hall of legends](#hall-of-legends-and-ended-characters) |
| Everyone plays at the campaign's level | [Level cap](#campaign-level-cap) |
| Pictures, hired helpers | [Portraits and companions](#portraits-and-companions) |

## Builder: one page per step (D&D)
**What it does:** Walks a player through eight steps. They can jump to any step, leave, and come back. Each step says what is still open and offers to fill in the rest.

**Take it when:** choices open other choices, there are levels, or there's a lot to read per step. **Skip it when:** a character is four picks; it needs the rules engine under it.

**Where:**
- `docs/worlds/dnd/characters/builder.js` (`builderPage`, `STEPS`, `hints`, `setHints`)
- `docs/worlds/dnd/characters/rules.js` (`Rules`, `blank`, `tidy`)
- `docs/worlds/dnd/characters/choose.js` (`chooser`, `chooserEvent`)

**How it works:**
- `#/players/new` makes a blank character, saves it at once, gives it the campaign's level and opens the class step.
- Each step has an address: `#/players/c/<id>/<step>`. The back button and links work.
- One click changes the character, saves it, runs `resolve` and redraws. The page keeps no numbers of its own.
- `resolve` gives `choices` (each with a `step`) and `problems` (`{ step, msg }`). The step tabs show a tick or the number of problems.
- Order: class (with level, subclass, more classes), background, species (size, lineage), abilities (standard set, point buy, or rolled with the lowest die dropped; HP average or rolled), skills and features, spells, equipment (kit, shop, "got it free", what's worn), name and details with manual adjustments.
- The spells step only exists if the character has spells.
- "Fill in the rest for me" calls `autofill` for this step. It never changes a pick already made.
- Hints for beginners can be switched off; that's remembered in the browser.
- Changing class clears that class's picks and keeps background, species and other classes. Changing background or species clears only theirs.

**To copy it:** take the page frame (step tabs, "still to do", top line, fill button) and the choice drawing. Replace the drawing of each step and `STEPS`. It leans on the rules engine, the chooser, the character store and D&D's item and spell pages.

**Watch out:**
- Every click redraws, so focus is put back by hand with a `data-f` mark on each control. A new control without it loses the keyboard.
- What is open or filtered is page state, reset when another character opens. Don't save it in the character.
- Manual adjustments (HP, AC and so on) are needed: no engine covers every house rule.

**Tests:** `tests/test_heroes.mjs` draws every step for full and empty characters. `tests/test_rules.mjs` checks the choices.

## Builder: one short form (Astroprisma)
**What it does:** One page: name, origin, role, skill, done. The starting gear goes into the right slots by itself.

**Take it when:** a character is a handful of picks, made in two minutes. **Skip it when:** picks open many other picks, or making one takes long enough to be interrupted.

**Where:** `docs/worlds/astroprisma/crew.js` (`crewView`, `startSheet`, `choicesOf`, `fresh`)

**How it works:**
- Name has a "Roll a name" button that uses the game's own name tables.
- Origins are radio cards with their stats and gear. The first one is already picked.
- `choicesOf` reads extra choices out of the origin's gear and text ("two weapons of your choice", "+1 to two different stats") and draws a select for each.
- The role part only shows for origins that ask for it. A hint names the easy ones for a first character.
- The DM can choose which player it belongs to.
- On submit, one message says what's missing. The button is switched off while saving, so a double tap makes one character.
- `startSheet` takes `{ name, origin, role, skill, picks, boost }` and returns a full sheet. No page code in it, so Node can test it.

**To copy it:** take the form and the split "form, then one pure function that makes the sheet". Replace every pick, the text patterns and the slots.

**Watch out:**
- No draft: leaving the page loses the answers. Fine for four picks, not for more.
- Reading choices out of text breaks when the wording differs. Prefer a field in your data, such as `choose: [{ n: 2, from: 'weapon' }]`.

**Tests:** `tests/test_ap_shop.mjs` (making a sheet), `tests/test_ap_crew.mjs` (the sheet itself)

## Builder: one long page with numbered panels (Cthulhu)
**Status: being built.** It may have changed since this was written.

**What it does:** Everything is on one page, in five numbered panels, so nothing is lost by going back. Numbers are already rolled when it opens.

**Take it when:** the character is mostly numbers: rolled characteristics, derived values, points to spread over a skill list. **Skip it when:** there's much to read per choice; one page gets very long.

**Where:**
- `docs/worlds/cthulhu/sheet.js` (`sheetsView`, `fresh`, `baseOf`, `fromBook`)
- `docs/worlds/cthulhu/dice.js` (`rollChars`, `QUICK`, `derived`, `ageRules`, `pointsOf`)

**How it works:**
- Panel 1: roll all again, take a quick fixed set, or type the numbers. Derived numbers follow at once.
- Panel 2: age. A button applies what that age does to the numbers.
- Panel 3: occupation. It decides the formula for the points and which skills are marked as its own.
- Panel 4: a skill table with "starts at", occupation points, personal points and total. Two pools count down. The occupation's skills come first. A player can add a specialisation of their own.
- Panel 5: name and story.
- Ready-made: `#/coc/investigators/new?from=<id>` turns a person from the book into a sheet with `fromBook`.
- Overspending gives a warning; pressing save again keeps it anyway. The table decides, not the site.

**To copy it:** take the pool counters, the derived line and the "warn once" save. Replace the characteristics, age rules and skill list.

**Watch out:**
- The draft lives in memory only. Leaving the page loses it. If you copy this one, save the draft (see Teens in Space).
- A button that applies age changes the numbers for good. Remember that it was pressed, or it's applied twice.
- Typing in a number box and redrawing the panel fight each other. Put focus and scroll back, or redraw only the totals.

**Tests:** `tests/test_cthulhu.mjs`. The dice file has no page code and takes its random function as an argument, so it is easy to test.

## Builder: steps with a message each (Teens in Space)
**Status: being built.** It may have changed since this was written.

**What it does:** Seven steps, open in any order. The character is saved from the first change and listed as "still being made" until it's finished.

**Take it when:** there are five to eight clear steps without a big rules engine. The best small starting point. **Skip it when:** the character has levels, or picks depend on many others.

**Where:**
- `docs/worlds/teensinspace/crew.js` (`crewView`, `sheet`, `charCard`), with the species files, folding Tropes and dice to drag in `docs/worlds/teensinspace/picks.js`
- `docs/worlds/teensinspace/rules.js` (`fresh`, `traits`, `syncSpecies`, `statOf`, `buy`, `giveBack`)
- `docs/worlds/teensinspace/store.js` (`saveChar`, `charOf`, `canEdit`)

**How it works:**
- One small function returns one message per step. An empty message means the step is done. Tabs and the Finish button both use it.
- The first change saves the character with `made: false` and puts its number in the address. Opening it later opens the maker again. Finish sets `made: true`.
- `?species=` or `?trope=` in the address starts with that pick, so an information page can have a "make one of these" link.
- A mixed species is built by cutting each species into keyed good and bad pieces (`traits`) and picking from both.
- Improvements are bought with points while making. `buy` returns an error text, or an empty text when it worked. `giveBack` undoes it.
- `statOf` returns `{ die, bonus, why }`, so the page can say where a bonus comes from.
- "Change species" on the finished sheet opens the maker again.

**To copy it:** take the message-per-step function, the `made` flag, and `buy`/`giveBack`. Replace the steps, pieces and prices.

**Watch out:**
- When a species gives something the player already bought, the points must come back. `syncSpecies` does that; call it after every change of species.
- One species is still named in the code of `docs/worlds/teensinspace/rules.js`. Put such exceptions in the data instead.

**Tests:** `tests/test_teensinspace.mjs`

## Builder: steps in any order, three methods (Cyberpunk RED)
**What it does:** Nine steps in any order make a character with a quick roll, a roll per STAT or by spending everything by hand. "Fill in the rest" always ends legal. The same drawing of the Role Ability, the body and the shop counter is used by the play sheet.

**Take it when:** one game has several ways of making a character that end in the same sheet. **Skip it when:** there is only one short way.

**Where:**
- `docs/worlds/cyberpunkred/making.js` (`build`, `says`, `fillRest`, `finish`, `rollPath`): the sums, without a page
- `docs/worlds/cyberpunkred/maker.js` (the pages) and `docs/worlds/cyberpunkred/crew.css`
- `docs/worlds/cyberpunkred/bits.js` (`stage`, `counter`, `chrome`, `tell`): a page that redraws and keeps your place, a shop list, a body with its slots, pop-ups that explain
- `docs/worlds/cyberpunkred/role.js` (`panel`, `choose`, `PLAY`) with the sums in `docs/worlds/cyberpunkred/abil.js` (`abilSays`, `fillAbil`, `roleMods`)
- `docs/worlds/cyberpunkred/sheet.js` (the wall of everybody and the play sheet) with `docs/worlds/cyberpunkred/living.js` (`load`, `newMonth`, `raise`, `unraise`, `delta`, `edited`)

**How it works:**
- What was rolled and chosen stays apart in `make`. `build` works the whole sheet out of it again after every change, so changing an early answer leaves nothing behind. `finish` drops `make`.
- `says` gives a list of messages per step, marked when something breaks a rule. The steps, the Finish window and the tests use the same list.
- Every raise is remembered with its price: `unraise` gives the points back, `reraise` puts it in again.
- A GM's change to a player's sheet is sent as a difference (`delta`) and put in on the player's own page (`edited`), so changes made at the same time both count.

**To copy it:** take `stage`, and the split between choices and result. Replace the methods, the Roles and the numbers, which all come from the pack.

**Watch out:** the pages must work while a pack is missing. Test "fill in the rest" for every Role with every method many times; that finds most mistakes.

**Tests:** `tests/test_cpr_crew.mjs`

## Planning a builder for a new game
**Answer these first**, from the game's own rules:
1. What does a player really decide? Write only that down. Everything else is worked out.
2. Which choices open, close or change other choices? None: a form. Some: steps. Many, with levels: a rules engine.
3. What is rolled, what is picked, what is bought with points? May a player type the numbers instead?
4. How long does it take? More than a few minutes means the draft must be saved.
5. How long is the longest list? Over about 20 options needs search and filters.
6. How does a character get better: levels, points, use, or not at all? Can it be undone?
7. What changes during play (health, uses, conditions)? Who changes it: the player, the GM, or both at once?
8. What must be secret from other players?
9. What happens when a character dies or retires?
10. Can the content be public? If not, it comes in private packs and the page must say so when they're missing.
11. Do players need a ready-made character, a random one, or both?
12. Is a printed sheet wanted?

**Start from** `systems/starters/builder.js`: steps and choices as data, messages for what is open, "fill in the rest" and ready-made characters, without any game in it.

**Recommended steps:**
1. Write `rules.js` with no page code: `fresh` (a complete, cleaned sheet from anything), the finished numbers, buying and giving back. Pass the random function in.
2. Write its test: one character worked out by hand from the rules, then many automatic ones.
3. Write one function that says what is still missing per step. Tabs, Finish and the list of characters all use it.
4. Build the steps. Save from the first change with `made: false`.
5. Show the numbers that matter while choosing, with the reason for each.
6. Add "fill in the rest" or a quick set. Then a ready-made character is the same function with some picks fixed.
7. Make the sheet. Then live play on it. Then what the others see.
8. Add getting better. If you can, reuse the builder's own steps for it.
9. Try it on a phone, with the keyboard, as a player, as a GM and as another player.

**What all of them share (or should):**
- One function that cleans whatever comes in (`tidy` or `fresh`), used on load, on import and after every change.
- Bad picks are ignored or shown as a problem. They're never a crash.
- An option that can't be taken says why.
- Changing an early answer clears only what hung on it.
- A page tag beside each choice, so the owner can look it up in their own book.
- Characters are saved with `cloud.put(id, { game: '<id>', character })`. The `game` mark keeps them out of the D&D list.
- The player and the DM can change a character. Others get a copy without secrets.
- Deleting asks first.

**Watch out:** add your game to `GAMES` in `cloud/worker.js` and check how shared items merge in `docs/js/shared/savedrules.js`. A game that isn't named there gets the plain way: a whole field is replaced instead of joined.

## Rules engine apart from the pages
**What it does:** Turns what the player decided into a finished character, and lists the choices they still have to make. The player never sees old numbers.

**Take it when:** always, in some size. **Skip it when:** never; only the size differs.

**Where:**
- `docs/worlds/dnd/characters/rules.js` (`Rules`, `blank`, `tidy`, `plainSums`, `sum`): the big one
- `docs/worlds/teensinspace/rules.js` (`fresh`, `statOf`, `extras`, `buy`): the small one (being built)
- `docs/worlds/cthulhu/dice.js` (`derived`, `check`, `improve`): only sums and dice (being built)
- `docs/worlds/dnd/characters/players.json`: D&D's open data (classes, species, feats, backgrounds, gear)

**How it works (the big one):**
- A character stores decisions only:
```js
{ v: 1, id: 'ab12', name: 'Pim', level: 3, cls: 'baker', subclass: '', background: 'farmhand',
  scores: { method: 'array', base: {}, rolled: [] }, picks: { clsSkills: ['Kneading', 'Haggling'] },
  gear: { cls: 'A', bought: [], found: [] }, details: {}, look: {} }
```
- `resolve(ch)` walks the rules in order. Each rule that needs a pick calls one helper with a key, a step, a label, how many and the options. That both registers the choice and returns what was picked.
- An option is `{ id, name, note, off, good }`. `off` is the reason it's closed; `good` marks a sensible first pick.
- A pick that no longer fits is ignored, not deleted. If it fits again later, it's back.
- `autofill(ch, onlyStep, want)` fills open choices one at a time and runs `resolve` between, because one pick can open or close another. `want` names picks to prefer.
- Content can carry its rules as data, with sums in the text:
```js
{ n: 'Warm Hands', l: 3, d: 'Heal {pb+INT} HP.', mech: { skills: ['Kneading'], res: [['Warm Hands', '{pb}', 'long rest']] } }
```
- `plainSums` turns such a sum into words for pages without a character.

**To copy it:** copy the pattern, not the 778 lines: the helper that registers a choice, `off` as a reason, problems per step, `autofill`. The rest is D&D.

**Watch out:**
- Pick keys are in saved characters. Never rename one. D&D keeps odd old names for that reason.
- Order matters: a skill twice, expertise after skills, spells after feats. Some picks have to be asked late.
- Many core classes are written into the code. Content that came later uses `mech`. Start with data and you won't need both.
- `autofill` needs a limit on its rounds.

**Tests:** `tests/test_rules.mjs` (one class by hand for five levels, then every class at every level leaves nothing open), `tests/test_teensinspace.mjs`

## Added content and checking it
**What it does:** Private or home-made classes, species, feats and heroes join the built-in ones. A player can write their own subclass or background in a form.

**Take it when:** part of the content can't be public, or players add their own. **Skip it when:** all content comes in one pack of one shape; then your game's `data.js` is enough.

**Where:**
- `docs/worlds/dnd/characters/packs.js` (`KINDS`, `RULES`, `slug`, `tidyMech`, `tidyPack`, `checkPack`, `withoutRepeats`)
- `docs/worlds/astroprisma/data.js` (`load`, `get`, `AP`): packs per book, built into lists

**How it works:**
- Everything that comes from a file or another player goes through `tidyPack`: known fields only, lengths and numbers limited.
- `checkPack` fills in a character of each added class at levels 1, 5 and 20 and says what goes wrong.
- `withoutRepeats` drops what is in two packs.
- A character that uses home-made content takes those pieces along, so it opens for someone who hasn't got the pack.

**To copy it:** take the "clean, then try it with a real character" idea. The field list is D&D's.

**Watch out:** pages must work without any pack: say what's missing, don't show an empty list.

**Tests:** `tests/test_packs.mjs`

## Saving, files and share codes
**What it does:** A character is kept in this browser and online for its player. It can be saved to a file, or sent as a code or QR.

**Take it when:** you need more than the plain online save. **Skip it when:** the game is only played signed in; then a few lines on `cloud` do.

**Where:**
- `docs/worlds/dnd/characters/players.js` (`store`, `rulesWith`, `exportCharacter`, `playersRoute`, `gate`, `showCode`)
- `docs/worlds/dnd/characters/share.js` (`encode`, `decode`, `isCode`)
- `docs/worlds/teensinspace/store.js` (`chars`, `saveChar`, `removeChar`): a small version (being built)
- `docs/js/shared/cloud.js` (`cloud`): the shared save under all of them

**How it works:**
- `cloud.put` writes to the browser first and sends a moment later. If the same character was changed on two devices, the other version is kept as a second character.
- Signed out, D&D characters live in this browser only. Signing in offers to bring them along.
- The list leaves out items with a `game` mark, and other games ask for their own mark. The DM sees them grouped by player.
- A share code is a short list, packed and written as text. It's a snapshot: opening it offers compare, replace or keep both.

**To copy it:** start with the small version. Add the file export; it's cheap and people trust it.

**Watch out:**
- A new character without a name (and without `cls`) isn't sent online yet. An unnamed draft of another game stays in this browser until it has a name.
- A share code doesn't carry inventory, coins, campaign or legend.
- When saving, parcels that arrived in the meantime must be kept. D&D's `store` does this.

**Tests:** `tests/test_share.mjs`

## The sheet on screen and on paper
**What it does:** Shows the finished character. In play you press things on it; on paper it's a clean sheet with room to write.

**Take it when:** always; choose the kind. **Skip it when:** the game has a good official paper sheet: Astroprisma has no print version of the sheet page, it points to the paper one.

**Where:**
- `docs/worlds/dnd/characters/sheet.js` (`sheetPage`, `miniPage`): one page for screen and print
- `docs/worlds/astroprisma/crew.js` (`crewView`, `copyOf`): a sheet you change directly
- `docs/worlds/cthulhu/sheet.js` (`sheetsView`): press a skill to roll it (being built)
- `docs/worlds/teensinspace/crew.js` (`sheet`) with `docs/worlds/teensinspace/dice.js` (`rollWindow`): rolls open a window with what might add to it (being built)

**How it works:**
- **D&D:** the sheet is drawn from `resolve`. Changing it means going back to the builder; the live part sits in its own panel. Print options (feature texts, full spells) are remembered.
- **Astroprisma:** the sheet is the character. Buttons change it and save after half a second. Someone who may not change it gets the same page in a switched-off `<fieldset>`.
- **Cthulhu:** difficulty and bonus dice are set once at the top, then any number on the sheet can be pressed. An edit mode opens the fields.
- **Teens in Space:** pressing a stat opens the roll window with ticks for things that only sometimes count.

**To copy it:** for a rules-heavy game take D&D's split (decisions, finished sheet, live panel). For a game where the sheet is changed all evening, take Astroprisma's.

**Watch out:**
- A closed `<details>` doesn't print. D&D opens them on `beforeprint` and closes them on `afterprint`.
- Live numbers are hidden in print; blank lines ("now ____") take their place.
- The print styles of the D&D sheet are in the shared `docs/css/app.css`. Put yours in your own game's CSS.
- Escape every name and note: another player typed them.

**Tests:** `tests/test_heroes.mjs`, `tests/test_ap_crew.mjs`

## Live state: HP, uses, conditions, rests
**What it does:** Keeps what changes during play: damage, spell slots, charges, conditions, rests. Player and DM can both change it.

**Take it when:** two people may change the same character during a fight (D&D's way), or the sheet simply holds its numbers (the others). **Skip it when:** nothing changes during play.

**Where:**
- `docs/worlds/dnd/characters/live.js` (`live`, `supplies`, `hurt`, `heal`, `shortRest`, `longRest`, `panel`, `CONDITIONS`): apart from the character
- `docs/worlds/astroprisma/crew.js` (`fresh`, `useItem`, `useSkill`, `STATUS`): numbers on the sheet
- `docs/worlds/cthulhu/sheet.js` (`hurt`, `loseSanity`): returns the new sheet and what happened in words (being built)

**How it works (D&D):**
- A separate shared item per character stores what is **lost or spent**, not what's left:
```js
{ kind: 'n', d: { dmg: 7, temp: 0, slots: [1, 0], used: { 'Warm Hands': 1 }, conds: ['Poisoned'], hd: 1 } }
```
- So a higher maximum counts at once, and two people's changes add up instead of overwriting each other.
- `supplies` lists everything that can be used up, taken from `resolve`. `comesBack` reads from the note which rest brings it back.
- Every change returns an undo.
- `panel` is one piece used on the sheet, the party page and in a fight.
- In a fight, a player's use becomes a request the DM accepts. Resting is closed during a fight.
- Other players only get a word for how someone is doing, not the number.

**To copy it:** the "store what's spent" idea works in any game. The merge for it is `nowMerge` inside `docs/js/shared/savedrules.js` and only works for kind `n`. Another game uses kind `a` items or its own sheet.

**Watch out:**
- Numbers on the sheet itself are simpler, but if player and DM change it at the same moment you get two versions. Then let one side ask and the other change.
- Read limits and rest types from data, not from a note, if you can choose.
- The page asks for news every few seconds. Do that only while it's visible.

**Tests:** `tests/test_live.mjs`

## Getting better: levels or points
**What it does:** The character grows, and the site asks only for what is new.

**Take it when:** levels: D&D's. Points to spend: Astroprisma's or Teens in Space's. Growth by use: Cthulhu's. **Skip it when:** characters don't change.

**Where:**
- `docs/worlds/dnd/characters/sheet.js` (`sheetPage`): the Level up button
- `docs/worlds/astroprisma/crew.js` (`learnSkill`, `skillCost`, `joinFavor`)
- `docs/worlds/teensinspace/rules.js` (`costOf`, `buy`, `giveBack`, `sacrifice`, `restore`) (being built)
- `docs/worlds/cthulhu/dice.js` (`improve`) (being built)

**How it works:**
- **Levels:** the button adds one to the level and saves. `resolve` now has open choices; the page opens the first step that has one. There is no separate level-up screen to keep up to date.
- **Points on the sheet:** `learnSkill` checks cost, limit and whether it's known, then pays. The page writes a line in the character's history.
- **A shop with steps:** each step of an improvement has its own price. `sacrifice` gives a step up in play and `restore` buys it back for part of the price.
- **By use:** a success ticks the skill, unless bonus dice or luck helped. One button rolls for all ticked skills and clears the ticks.

**To copy it:** if you have a rules engine, do levels its way. Otherwise copy `buy` and `giveBack`: they change the sheet or return the reason why not.

**Watch out:** with several classes, ask which class gets the level. Prices belong in the data.

**Tests:** `tests/test_heroes.mjs` (taken at one level, levelled to another), `tests/test_teensinspace.mjs`, `tests/test_ap_crew.mjs`

## Long choice lists
**What it does:** Puts search, filters, sorting and "only what I can take now" above a long list of options. Bookmarked ones come first.

**Take it when:** a list is longer than about 20. **Skip it when:** all options fit on one screen as cards.

**Where:** `docs/worlds/dnd/characters/choose.js` (`chooser`, `chooserFor`, `chooserEvent`, `canTake`, `star`, `refOf`)

**How it works:**
- One settings block per kind of list: its words, a hint, filters (label, options, test) and sort orders (label, group).
- An item is `{ o, n, off, later, good }`: the option, its name, why it's closed, whether only a level is missing, and whether it's a good start.
- Three views: what I can take now, also what I can take later, and everything with what's missing.
- Filter options without results are left out. Groups have jump links.
- Above 150 results it stops and offers "Show all".
- Only the results are redrawn while typing, after a short pause, so the search box keeps its focus.

**To copy it:** take the file and replace the settings block. It leans on D&D's item, feat and spell facts and on the shared bookmarks in `docs/js/shared/marks.js`. Write your own facts function per kind.

**Watch out:**
- Always say why something can't be taken. A shorter list without a reason looks like a bug.
- Filters are kept in memory per list and must be cleared for another character.
- What is already picked must stay visible, whatever the filter.

**Tests:** `tests/test_browse.mjs` covers the item, feat and spell facts it filters by.

## Versions and lineages from several books
**What it does:** The same race or class from an old and a new book is one entry. The newest is the main one; older versions are inside it. Races are grouped by kind and people.

**Take it when:** several books describe the same thing. **Skip it when:** the game has one book.

**Where:**
- `docs/worlds/dnd/characters/rules.js` (`Rules`): folding, methods `shown` and `olderOf`
- `docs/worlds/dnd/characters/kins.js` (`kins`, `kinOf`, `catOf`, `CATS`, `KIN_CATS`, `KIN_ABOUT`, `KIND_ABOUT`)

**How it works:**
- An older version is known by its name ("Moss Folk (2014)") or by a field `of` that points at the newer one.
- Folded entries are left out of the list but can still be found by id, so a saved character keeps its old version.
- `kins` sorts species into category, people, kind. A pack may give `kin` and `cat` itself.
- Short descriptions in our own words tell what a people is and looks like.
- A choice inside one species is data on it:
```js
{ slug: 'moss-folk', lineage: { label: 'Moss', options: [{ n: 'River', note: 'Swims well', speed: 35 }, { n: 'Stone' }] } }
```

**To copy it:** take the folding and use only the `of` field. Take `kins` if you have more than about 30 species.

**Watch out:** folding by name catches wrong pairs sooner or later. Never fold in the saved data, only in the list.

**Tests:** `tests/test_kins.mjs`

## Several classes in one character
**What it does:** A character has levels in more than one class.

**Take it when:** the game's rules allow it. **Skip it when:** they don't. Teens in Space's mix of two species is a simpler example of combining two things.

**Where:** `docs/worlds/dnd/characters/rules.js` (`fitMulti`, `multiNeeds`, `needsText`, `classLine`)

**How it works:**
- `level` is the whole character's level. `multi` is `[{ cls, level, subclass }]` for the extra classes. The first class has what's left, at least one.
- Each class is one track with its own level. Rules that count class levels use the track's level; the others use the character's.
- Pick keys of extra classes start with the class (`miller:style`). The first class keeps plain keys, so older characters still open.
- What a class asks for (a score of 13) shows as a problem in the class step.

**To copy it:** if there's any chance of this, build tracks from day one, also when there's only one.

**Watch out:** find out per rule whether it counts class level or character level. Extra classes usually give fewer starting skills.

**Tests:** `tests/test_multi.mjs`

## Prerequisites and skill trees
**What it does:** Shows what something needs before you can take it, and draws trees where each step opens the next.

**Take it when:** options need other options. **Skip it when:** only a level or a score is needed; then the `off` text is enough.

**Where:**
- `docs/worlds/dnd/characters/trees.js` (`rows`, `treeChart`, `pageButton`)
- `docs/worlds/dnd/characters/builder.js` (`featNeeds`, `featText`)
- `docs/worlds/astroprisma/crew.js` (`skillsOutside`, `outsideSkill`): skills outside your own role

**How it works:**
- The engine checks what a feat needs as of the level it was taken, not the level now.
- The answer is one of three: can take, later (only a level is missing), or no, with the reason.
- A tree is data on the feat: `tree: [{ n: 'Root', start: true }, { n: 'Branch', from: ['Root'], d: '...' }]`.
- `rows` puts each node as many rows down as it is steps from the start. `treeChart` draws boxes with SVG lines and marks what you have and what's open.
- The page passes a function that turns a box into a button, so the same drawing is used for looking and for picking.

**To copy it:** the tree file is 26 lines with one shared import, `docs/js/shared/bookpdf.js`, for the button that opens the owner's own PDF at the page.

**Watch out:** a node reached from two sides needs one of them, not both. Decide that for your game.

**Tests:** `tests/test_ap_table.mjs` for skills outside a role. The tree drawing has none of its own; `rows` is pure, so write one.

## Example heroes with a level slider
**What it does:** A finished character for each class. Slide the level from 1 to 20 and see what's new. "Play this one" copies it.

**Take it when:** new players don't know what a class feels like. **Skip it when:** there are no levels; then a list of ready-made characters is enough. Cthulhu's `fromBook` shows that.

**Where:**
- `docs/worlds/dnd/characters/heroes.js` (`heroes`, `heroAt`, `gains`, `heroesRoute`)
- `docs/worlds/dnd/characters/heroes.json`
- `docs/worlds/cthulhu/sheet.js` (`fromBook`) (being built)

**How it works:**
- A hero isn't stored per level. It's a wish list, and `autofill` makes the character:
```js
{ cls: 'baker', name: 'Odda Crumb', species: 'moss-folk', background: 'farmhand', boost: ['CON', 'WIS'],
  hook: 'Who they are', how: 'How to play them', turn: 'What a turn looks like', want: { clsSkills: ['Kneading'] } }
```
- `heroAt` goes up level by level and remembers each pick, so a higher level never loses what a lower one had.
- `gains` compares two levels and says in words what's new. The page marks new and better things on the sheet.
- Copying gives it a new number and makes it an ordinary character.

**To copy it:** needs a rules engine with `autofill`. Take the wish list shape and `gains`.

**Watch out:** the comments still give an old path for the data file. The right one is above.

**Tests:** `tests/test_heroes.mjs`: every hero, every level, nothing open, nothing lost.

## Inventory, coins and parcels
**What it does:** A bag per character with search, notes and worth. The DM or a shop sends things; they arrive by themselves. The party has a shared purse to split.

**Take it when:** items matter. Slots: Astroprisma. A long list: D&D. **Skip it when:** gear is a few lines of text.

**Where:**
- `docs/worlds/dnd/characters/bag.js` (`bagPage`, `takeIn`, `reveal`, `truth`)
- `docs/worlds/dnd/items/coins.js` (`cp`, `coins`, `share`, `coinFields`, `readCoins`)
- `docs/worlds/dnd/items/purse.js` (`purseHtml`, `purseClick`)
- `docs/worlds/dnd/items/shops.js` (`sendItem`)
- `docs/worlds/astroprisma/crew.js` (`addInv`, `takeInv`, `takeGifts`, `toCargo`, `invSlots`)

**How it works:**
- **Parcel:** the sender never touches the character. They make a small shared item addressed to it. The receiver's own page puts it in the bag and writes down the parcel's id. The parcel is cleared away afterwards.
- So one character is only changed from one side, and nothing arrives twice.
- An unknown item shows only how it looks. `reveal` puts the truth in its place.
- An item can be private (hidden from the party) or set aside for sale.
- Coins are always counted as whole numbers of the smallest coin and only written out as mixed coins.
- The purse sits on the party's shared item: `{ cp, items, log }`. Splitting it sends parcels. The log keeps the last 100 lines.
- **Slots (Astroprisma):** `addInv` fails when full, putting something in a slot swaps the old one back, and a gift waits until there's room.

**To copy it:** take the parcel idea for anything one person gives another. `docs/worlds/dnd/items/coins.js` is small and pure; change `RATE`. The bag page leans on D&D's item facts.

**Watch out:**
- The ids of parcels already taken must be saved in the same write as the item, or a bad moment gives it twice.
- Shared-item kind `i` is D&D's. Another game uses kind `a` with its own type.
- Never count money in fractions.

**Tests:** `tests/test_shops.mjs`, `tests/test_prices.mjs`, `tests/test_ap_crew.mjs`

## Item effects on the sheet
**What it does:** A worn ring that raises a score is counted in by itself, and the sheet says so.

**Take it when:** items change numbers all the time. **Skip it when:** effects are one-off; then a button that uses the item is enough.

**Where:**
- `docs/worlds/dnd/items/itemfx.js` (`itemFx`, `readFx`, `tidyFx`, `saysFx`, `asks`)
- `docs/worlds/astroprisma/crew.js` (`effectOf`, `usable`, `gearArmor`, `statBonus`, `ruleNum`)

**How it works:**
- `readFx` reads lasting, simple effects out of the item's text. Anything with a time, a condition or a cost stays text.
- A table of exceptions fixes texts that read wrong. A pack can give `fx` itself, and that wins.
- `itemFx` says whether the item counts now (worn, attuned) and what must still be asked.
- The sheet lists what was counted under "From your items, already counted".
- Astroprisma's `useItem` does the effect and removes the item, unless it would do nothing (healing at full health).

**To copy it:** for a new game, put effects in the data: `fx: { plus: { STR: 2 }, ac: 1 }`. Take `tidyFx`, `saysFx` and the "already counted" list. Leave the text reading.

**Watch out:** two of the same item usually don't add up. Show what was counted, or people add it again by hand.

**Tests:** `tests/test_itemfx.mjs` with the list checked by hand, `tests/itemfx.txt`

## Things that come as a set (Cyberpunk RED)

**What it does:** Buying one thing puts a whole set into the character: a package of implants, or a complete new body that replaces the old parts. It goes in at one price, and comes out as one.
**Take it when:** a book sells bundles whose parts all count on the sheet. **Skip it when:** a bundle is only a list of loose gear.
**Where:** `docs/worlds/cyberpunkred/rules.js` (`isBorg`, `uninstall`, `slots`), the choices in `docs/worlds/cyberpunkred/wares.js`.

**How it works:**
- The entry has `includes: [ids]`, an id twice for two of them. Each part becomes a normal line on the sheet with `pkg`, the id of the top one. So every rule that looks at parts works without knowing about sets.
- The printed cost of the whole set counts, not the sum of its parts. The parts cost nothing.
- A whole body first takes out what was there, except what it needs. The shop says so before paying.

**Watch out:** install every set of the real books once, in a script, and check the cost and that no slot is over-full. Printed sets break their own slot rules now and then.
**Tests:** `tests/test_cpr_crew.mjs`.

## Seeing the party
**What it does:** Players see each other's characters without the secrets. The DM sees everyone on one page and can hurt, heal or rest several at once.

**Take it when:** more than one person plays. **Skip it when:** solo games.

**Where:**
- `docs/worlds/dnd/characters/fellow.js` (`partyOf`, `partyBox`, `together`, `fellowPage`, `theirEntry`)
- `docs/js/story/party.js` (`crew`, `toSeveral`, `partyView`): the DM's page. In the shared folder, but it's D&D's
- `docs/js/shared/savedrules.js` (`openChar`, `partiesOf`): what leaves the server
- `docs/worlds/astroprisma/crew.js` (`copyOf`, `save`): a copy for the crew
- `docs/worlds/teensinspace/store.js` (`crewOf`, `saveChar`): the same idea (being built)

**How it works:**
- **D&D:** the server cuts the character before sending it: no HP numbers, money, backstory, notes or private items. It only does so while the DM shows the party.
- The reader's page sorts what someone can do by action, bonus action and reaction.
- `together` is one table of who is good at what.
- `toSeveral` applies one change to all ticked characters, with one Undo.
- **Other games:** saving a character also writes a copy as a shared item, with `see` set to the people of that campaign. Others read the copy.

**To copy it:** a new game takes the copy way; it needs no change on the server. Clean the copy before saving it.

**Watch out:**
- Hiding on the page isn't hiding. What a player may not see must not be in the copy.
- Take the copy away when the character leaves the campaign or is deleted.
- The copy is only as new as the last save by the owner's side.

**Tests:** `tests/test_party.mjs`, `tests/test_ap_crew.mjs`

## Hall of legends and ended characters
**What it does:** A dead or retired character leaves the active list but isn't lost. D&D gives them a page with a eulogy.

**Take it when:** characters can die or stop. **Skip it when:** never quite; at least have a state.

**Where:**
- `docs/worlds/dnd/characters/hall.js` (`legends`, `honour`, `hallRoute`)
- `docs/js/shared/savedrules.js` (`tidyLegend`)
- `docs/worlds/astroprisma/crew.js` (`STATES`, `endLine`, `addHistory`)

**How it works:**
- **D&D:** the character gets `legend: { how: 'fallen', at, when, where, by, words, pic }`. That alone moves it to the hall. Taking it off brings the character back, sheet and all.
- Everyone with a code can visit. Only its player and the DM can change an entry. A hero from before the site can be added without a sheet.
- **Astroprisma:** a state on the sheet: alive, dead or retired. Dead makes the sheet read-only. The DM can undo it. Ending someone takes two presses.

**To copy it:** start with the state. Add the hall if the table likes looking back.

**Watch out:** an ended character must also leave the party, the fights and the "send to" lists.

**Tests:** `tests/test_party.mjs`, `tests/test_ap_crew.mjs`

## Campaign level cap
**What it does:** A player can plan ahead to a high level, but plays at the campaign's level.

**Take it when:** the game has levels and the group levels together. **Skip it when:** everyone spends points at their own pace.

**Where:**
- `docs/js/shared/savedrules.js` (`levelOf`, `atLevel`)
- `docs/worlds/dnd/characters/players.js` (`limitOf`, `playing`, `heldTo`)

**How it works:**
- `atLevel` makes a lowered copy: the last gained levels go first. The saved character isn't changed.
- The sheet, the fights and the party all use the copy. The builder uses the full one.
- `heldTo` fills choices that are open on the copy.
- The server does the same before it shows a character to others.
- A character without a campaign follows the highest level there is.

**To copy it:** a lowered copy at the moment of showing. Never store it.

**Watch out:** don't save from a page that holds the copy, or the planned levels are gone.

**Tests:** `tests/test_party.mjs`

## Portraits and companions
**What it does:** Gives a character a face, and lets a group hire helpers.

**Take it when:** a picture helps the table. Helpers: only if the rules have them. **Skip it when:** art would have to come from someone else.

**Where:**
- `docs/worlds/dnd/characters/sheet.js` (`miniPage`) and `docs/worlds/dnd/characters/rules.js` (`miniText`)
- `docs/worlds/dnd/characters/fellow.js` (`face`)
- `docs/worlds/cthulhu/sheet.js` (`sheetsView`): picks a face from the private pack's pictures (being built)
- `docs/worlds/astroprisma/voyage.js` (`voyageView`) and `docs/worlds/astroprisma/crew.js` (`canRecruit`): hired crew

**How it works:**
- **D&D:** a form asks for body, hair, clothes, pose and colours. `miniText` makes one plain description for drawing a mini. Until then the player picks an existing mini as a stand-in, and that's the portrait.
- **Helpers:** they're on the ship they serve on, not on a character: `crew: [{ id, name, role, hp, hired, pay, at }]`. Pay comes off the sheet of whoever hired them. A limit counts everyone aboard.
- D&D has no companions on the character. Helpers there are creatures or people of the campaign.

**To copy it:** store only the picture's id on the character, never the picture. Put helpers on what the group shares, so they stay when a player leaves.

**Watch out:** descriptions leave weapons out: they garble at mini size.

**Tests:** `tests/test_ap_shop.mjs` (who can be hired)

## Tables read by dice faces
**What it does:** Finds the row of a table that goes by the pattern of the dice (three the same, a pair, a run) instead of the total.

**Take it when:** your game has such tables. **Skip it when:** tables go by total.

**Where:** `docs/worlds/astroprisma/faces.js` (`facesRow`, `byFaces`, `facesIn`)

**How it works:** `byFaces` says whether a table is of this kind, from its rows (`555`, `pair`, `run`). `facesIn` reads the faces someone typed in. `facesRow` gives the row for three dice, or -1 when none fits.

**To copy it:** a small file without imports. It only knows three six-sided dice; change it for others.

**Watch out:** order matters: look for three the same before a pair.

**Tests:** `tests/test_ap_expansions.mjs`

Ideas that aren't built yet: [ideas.md](ideas.md).
