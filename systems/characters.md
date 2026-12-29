# Characters: builders, sheets and everything on them

How each game makes a character, shows it, keeps it up to date during play, and lets the table see it.
Every builder of every world book is here as an example, then the systems around them.
Copy files into your own game's folder. Never import from another game's folder.

## The builders side by side

| | D&D | Astroprisma | Cthulhu | Teens in Space | Cyberpunk RED |
|---|---|---|---|---|---|
| **Section** | [D&D](#builder-one-page-per-step-dd) | [Astroprisma](#builder-one-short-form-astroprisma) | [Cthulhu](#builder-one-long-page-with-numbered-panels-cthulhu) | [Teens in Space](#builder-steps-with-a-message-each-teens-in-space) | [Cyberpunk RED](#builder-steps-in-any-order-three-methods-cyberpunk-red) |
| **Form** | One page per step, each with its own address | One short form, one button at the end | One long page, five numbered panels | Step tabs on one page | Nine step tabs on one page, a figure of the character beside them |
| **Order** | Class and level, background, species, abilities, skills and features, spells (only if any), equipment, name and details | Name, origin, the origin's own choices, role, one skill, whose it is | Characteristics, age, occupation, skills, name and story | Species, archetype, dice, flaw, improvements, questions, name | Role, method, life story, STATs, skills, class ability, gear, implants, name; any order |
| **Choices** | The rules engine lists every choice with its options and why an option is closed | Radio cards and selects; extra choices are read out of the origin's text | Number boxes and two pools of points counting down | Files with a Confirm button for species, archetype rows that fold out their dice, dice you drag between stats, selects; changing an early answer clears most of what hangs on it | Picture buttons, plus and minus, selects, a shop counter. Choices are kept apart, and the sheet is made again from them after every change |
| **Validation** | Live. A count of open choices per step, a list on the sheet. Never blocks | On submit only, one message | Soft. A name is needed; overspending warns once, a second press saves | Live. One message per step; Finish is closed until all are empty | Live. A list per step; tabs say done, open or look here. Finish shows what's open and offers to fill it in, or to stop as it is once the basics are there |
| **Random or ready-made** | "Fill in the rest for me" per step; example heroes at any level; ability scores can be rolled | Random name only | Rolled numbers, or a quick fixed set; a person from the book becomes a sheet | None | "Fill in the rest for me" for everything at once, always legal; dice for the life story and the STATs. No ready-made characters |
| **Live preview** | Line on top: name, level, HP, AC | None, only the gear text under a pick | Derived numbers beside the inputs, skill totals | Dice step shows each die and bonus with the reason; points left | Beside the steps: health, the second pool, armor, money |
| **Draft** | Saved at every click, from the first page | Not saved until submit | In memory only, lost when you leave | Saved from the first change, marked as not finished | Saved from the first change with `draft: true`, listed as not finished |
| **Getting better** | Level up on the sheet, then the builder opens at the first open choice | No levels. Spend experience on skills on the sheet; implants, faction favor | No levels. Skills used well get a tick; a button rolls improvement for ticked ones | No levels. Spend improvement points in a shop on the sheet | No levels. Spend points on skills or the class rank, on a tab of the sheet; the last raises can be taken back |

## Which one to take

| Need | Entry |
|---|---|
| Many choices that depend on each other, with levels | [Builder: one page per step](#builder-one-page-per-step-dd) |
| Three or four picks and you're playing | [Builder: one short form](#builder-one-short-form-astroprisma) |
| Rolled numbers and point pools | [Builder: one long page](#builder-one-long-page-with-numbered-panels-cthulhu) |
| A few steps, free order, draft kept, points to spend | [Builder: steps with a message each](#builder-steps-with-a-message-each-teens-in-space) |
| Several ways to make a character that end in one sheet | [Builder: steps in any order](#builder-steps-in-any-order-three-methods-cyberpunk-red) |
| Starting from nothing | [Planning a builder for a new game](#planning-a-builder-for-a-new-game) |
| Finished numbers from what the player picked | [Rules engine](#rules-engine-apart-from-the-pages) |
| Content that isn't in the public site | [Added content](#added-content-and-checking-it) |
| Where characters are kept, files, share codes | [Saving and sharing](#saving-files-and-share-codes) |
| A sheet to read, play from or print | [The sheet](#the-sheet-on-screen-and-on-paper) |
| HP, uses, conditions, rests | [Live state](#live-state-hp-uses-conditions-rests) |
| Spells and abilities that cost something | [Paying for an ability](#paying-for-an-ability) |
| Wounds with a name, armor that wears out | [Named wounds](#named-wounds-and-armor-that-wears-out) |
| At zero you're marked for life, not dead | [Lasting marks](#lasting-marks-instead-of-death) |
| Levels or spending points | [Getting better](#getting-better-levels-or-points) |
| Lists with hundreds of options, or a few long ones to read | [Long choice lists](#long-choice-lists) |
| Questions that make a past | [Question lists](#question-lists-that-build-a-backstory) |
| The same race in several books | [Versions and lineages](#versions-and-lineages-from-several-books) |
| Two classes in one character | [Several classes](#several-classes-in-one-character) |
| Every class has an ability that works its own way | [Class abilities as a panel](#class-abilities-as-a-panel) |
| "Needs X first", skill trees | [Prerequisites and trees](#prerequisites-and-skill-trees) |
| Characters to look at or take | [Example heroes](#example-heroes-with-a-level-slider) |
| Items, coins, sending things | [Inventory, coins and parcels](#inventory-coins-and-parcels) |
| Weight, and a pile to sell | [How much somebody can carry](#how-much-somebody-can-carry) |
| Items that change numbers | [Item effects](#item-effects-on-the-sheet) |
| Weapons that run empty, things you fit on them | [Weapons with magazines](#weapons-with-magazines-and-add-ons) |
| Implants, grafts, modules with room and a price | [Parts built into a body](#parts-built-into-a-body) |
| One purchase that puts in a whole set | [Things that come as a set](#things-that-come-as-a-set-cyberpunk-red) |
| Rent, food and debts | [Monthly upkeep](#monthly-upkeep) |
| Earning money between adventures | [A week of work](#a-week-of-work-between-adventures) |
| Who likes you, and what that opens | [Standing with groups](#standing-with-groups) |
| Others' characters, the DM's overview | [Seeing the party](#seeing-the-party) |
| The dead and the retired | [Hall of legends](#hall-of-legends-and-ended-characters) |
| Everybody dies and the story goes on | [When the whole group dies](#when-the-whole-group-dies) |
| Everyone plays at the campaign's level | [Level cap](#campaign-level-cap) |
| Pictures, hired helpers, contacts | [Portraits and companions](#portraits-and-companions) |
| Helpers who may refuse an order | [A hired team with loyalty](#a-hired-team-with-loyalty) |
| A table that goes by pairs and runs | [Tables read by dice faces](#tables-read-by-dice-faces) |
| A character and the machine they ride, built from parts in slots | [Pilot and mech builder](#pilot-and-mech-builder-lancer) |
| Talents or feats whose bonuses apply by themselves, with a tick for what only the table knows | [Talents that apply themselves](#talents-that-apply-themselves-lancer) |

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

**Example tutorial:** (1) On the Players page, press "Make a character". The first page asks for a class and a level. (2) Pick a class. The line on top now shows
health and armor, and the tabs show what is still open. (3) Press the button that starts with "Next" and answer the background and species pages. (4) Stuck on a
page? Press "Fill in the rest for me". It only fills what you left open. (5) Give Pim a name on the last page and press "Finish and see the sheet". Notice that you
can come back to any step later: everything was saved as you went.

**Tests:** `tests/test_heroes.mjs` draws every step for full and empty characters. `tests/test_rules.mjs` checks the choices.

## Builder: one short form (Astroprisma)
**What it does:** One page: name, origin, role, skill, done. The starting gear goes into the right slots by itself.

**Take it when:** a character is a handful of picks, made in two minutes. **Skip it when:** picks open many other picks, or making one takes long enough to be interrupted.

**Where:** `docs/worlds/astroprisma/crew.js` (`crewView`, `startSheet`, `choicesOf`, `fresh`)

**How it works:**
- Name has a "Roll a name" button that uses the game's own name tables.
- Origins are radio cards with their stats and gear. The first one is already picked.
- `choicesOf` reads extra choices out of the origin's gear and text ("two weapons of your choice", "+1 to two different stats") and draws a select for each.
- The role is always asked, with a hint that names the easy ones for a first character. Roles that belong to a faction aren't in the list.
- The DM can choose which player it belongs to.
- On submit, one message says what's missing. The button is switched off while saving, so a double tap makes one character.
- `startSheet` takes `{ name, origin, role, skill, picks, boost }` and returns a full sheet. No page code in it, so Node can test it.

**To copy it:** take the form and the split "form, then one pure function that makes the sheet". Replace every pick, the text patterns and the slots.

**Watch out:**
- No draft: leaving the page loses the answers. Fine for four picks, not for more.
- Reading choices out of text breaks when the wording differs. Prefer a field in your data, such as `choose: [{ n: 2, from: 'weapon' }]`.

**Example tutorial:** (1) Open the character list and press the button for a new one. The whole form is on one page. (2) Type a name, or press "Roll a name" until
one fits. (3) Press an origin card. If that origin lets you choose something, the question appears right under the cards. (4) Pick a role, then one of its skills.
(5) Press the button at the bottom. If you forgot something, one line says what. If not, your sheet opens with the starting gear in its slots. Do it in one go: the
form isn't saved until you press that button.

**Tests:** `tests/test_ap_shop.mjs` (making a sheet), `tests/test_ap_crew.mjs` (the sheet itself)

## Builder: one long page with numbered panels (Cthulhu)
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
- A button that applies age changes the numbers for good. Remember that it was pressed, or it's applied twice. Here it makes way for "Done: ..." until the numbers
  are rolled again or set to the quick set, also when the age is changed afterwards.
- The ready-made address saves a new sheet every time it is opened. Ask first, or look whether that person is there already.
- `fromBook` reads weapons by their name, so one it doesn't recognise gets a stand-in skill. Put the skill in the data.
- Typing in a number box and redrawing the panel fight each other. Put focus and scroll back, or redraw only the totals.

**Example tutorial:** (1) Open "Make an investigator". Eight numbers are already rolled. (2) Press "Roll all eight" if you want other ones, or type your own. The
line below shows health and the rest change at once. (3) Type an age and press "Apply what this age does". (4) Pick an occupation. In the skill table its skills
move to the top. (5) Put points in the "Occupation" and "Personal" columns and watch the two counters go down. (6) Type a name and press "Save this investigator".
Save before you leave: this page doesn't keep a draft.

**Tests:** `tests/test_cthulhu.mjs`. The dice file has no page code and takes its random function as an argument, so it is easy to test.

## Builder: steps with a message each (Teens in Space)
**What it does:** Seven steps, open in any order. The character is saved from the first change and listed as "still being made" until it's finished.

**Take it when:** there are five to eight clear steps without a big rules engine. The best small starting point. **Skip it when:** the character has levels, or picks depend on many others.

**Where:**
- `docs/worlds/teensinspace/crew.js` (`crewView`, `sheet`, `charCard`)
- `docs/worlds/teensinspace/picks.js` (`slotsHtml`, `wireDice`, `dieIcon`, `fan`, `tropeSays`): folding archetypes and dice to swap; also the species files
- `docs/worlds/teensinspace/rules.js` (`fresh`, `traits`, `syncSpecies`, `statOf`, `buy`, `giveBack`)
- `docs/worlds/teensinspace/store.js` (`saveChar`, `charOf`, `canEdit`)

**How it works:**
- One small function returns one message per step. An empty message means the step is done. Tabs and the Finish button both use it.
- The first change saves the character with `made: false` and puts its number in the address. Opening it later opens the maker again. Finish sets `made: true`.
- `?species=` or `?trope=` in the address starts with that pick, so an information page can have a "make one of these" link.
- An unfinished character opens at the first step that still has a message, not at step 1.
- **A fixed set of dice, handed out by swapping.** Take this when everybody spreads the same values. The character stores one list, `order`: the stats from the
  biggest die to the smallest, such as `['nose', 'arms', 'wits']`. Drag a die onto another stat, or press one and then the other, and the two trade places. So no
  die can be used twice or forgotten, and no check is needed. `null` means the archetype's own order; a button goes back to it.
- `slotsHtml` draws the slots, with what is left of the die after the species' changes. `wireDice(root, swap)` listens and calls `swap(a, b)`.
- In the archetype list only the names show. The dice slide out (`fan`) when you point at one, and `tropeSays` says the same in words for screen readers.
- A mixed species is built by cutting each species into keyed good and bad pieces (`traits`) and picking from both. `hybridSays` says what's wrong with the mix.
  The pieces that are left out are stored (`off`), so a new piece in the data is in until somebody takes it out.
- Improvements are bought with points while making. `buy` returns an error text, or an empty text when it worked. `giveBack` undoes it.
- `statOf` returns `{ die, bonus, why }`, so the page can say where a bonus comes from.
- "Change species" on the finished sheet opens the maker again.

**To copy it:** take the message-per-step function, the `made` flag, and `buy`/`giveBack`. Replace the steps, pieces and prices.

**Watch out:**
- When a species gives something the player already bought, the points must come back. `syncSpecies` does that; call it after every change of species.
- One species is still named in the code of `docs/worlds/teensinspace/rules.js`. Put such exceptions in the data instead.
- Listeners sit on an element that outlives the page, so each drawing gets a number (`data-run`). A listener whose number is gone takes itself off. Without that,
  one press counts twice after coming back.
- Dragging: ignore the click that follows a drag, follow one finger only, put focus back after redrawing, and give the die `touch-action: none`, or the page scrolls.

**Example tutorial:** (1) Press "Make a character". Names are on the left, one file is open beside them. (2) Read a few, then press "Confirm" on the one you like.
(3) Press "Next" and pick an archetype. Its dice slide out beside the name. (4) On the dice step, drag your biggest die onto another stat: the two dice trade
places. (5) Go on to the last step. Under it you read what is still to do, and "Finish" only opens when that line is empty. Notice you can leave at any time; the
character waits in the list as "Still being made".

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
- "Fill in the rest" takes choices one after another until `says` is empty, and never touches what was chosen.
- Changing the Role clears what hung on it: the class ability, the story tables of that Role, its gear choices.
- `finish` in the page's Finish window has two ways out: fill in the rest, or keep it as it is. The second only shows once Role, method, STATs and a name are there.
- A draft is a normal character with `draft: true`, so the list, deleting and moving between devices need nothing extra.
- A GM changes a player's sheet by sending the difference, not the sheet (`delta`, `edited`): see [Two people at once](foundation.md#two-people-at-once).

**To copy it:** take `stage`, and the split between choices and result. Replace the methods, the Roles and the numbers, which all come from the pack.

**Watch out:** the pages must work while a pack is missing. Test "fill in the rest" for every Role with every method many times; that finds most mistakes.

**Example tutorial:** (1) On the Characters page, press "Make a character" and pick a Role from the pictures. (2) Pick one of the three methods; the first is the
quickest. (3) Open any tab you like, in any order. Each tab says whether it's done, still open, or needs a look. (4) Watch the figure at the side: health and money
change with every choice. (5) Had enough? Press "Fill in the rest for me", then "Hit the Street". Notice that nothing you chose yourself was changed.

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
- `docs/worlds/dnd/characters/packs.js` (`tidyMech`): which rules an added class, species or feat may carry
- `docs/worlds/teensinspace/rules.js` (`fresh`, `statOf`, `extras`, `buy`): the small one
- `docs/worlds/cthulhu/dice.js` (`derived`, `check`, `improve`): only sums and dice
- `docs/worlds/dnd/characters/players.json`: D&D's open data (classes, species, feats, backgrounds, gear)

**How it works (the big one):**
- A character stores decisions only:
```js
{ v: 1, id: 'ab12', name: 'Pim', level: 3, cls: 'baker', subclass: '', background: 'farmhand',
  scores: { method: 'array', base: {}, rolled: [] }, picks: { clsSkills: ['Kneading', 'Haggling'] },
  gear: { cls: 0, bg: 'A', bought: [], found: [] }, details: {}, look: {} }
```
- `resolve(ch)` walks the rules in order. Each rule that needs a pick calls one helper with a key, a step, a label, how many and the options. That both registers the choice and returns what was picked.
- An option is `{ id, name, note, off, good }`. `off` is the reason it's closed; `good` marks a sensible first pick.
- A pick that no longer fits is ignored, not deleted. If it fits again later, it's back.
- `autofill(ch, onlyStep, want)` fills open choices one at a time and runs `resolve` between, because one pick can open or close another. `want` names picks to prefer.
- **Rules as data.** A class, subclass, species or feat has its texts, and beside them `mech`: a list of blocks, each with the level it starts at (`l`):
```js
{ features: [{ n: 'Warm Hands', l: 3, d: 'Heal {pb+INT} HP.' }],
  mech: [{ l: 3, have: ['Kneading'], res: [['Warm Hands', 'pb', 'per Long Rest']] },
         { l: 5, speed: 10, pick: [{ key: 'crust', label: 'Your crust', n: 1, opts: [{ n: 'Hard' }, { n: 'Soft' }] }] }] }
```
- A block can give skills, tools, weapons, armor, resistances, saves, health, speed, armor class, things with a number of uses (`res`), spells, attacks, and choices
  (`pick`). `tidyMech` throws out anything else, so the engine only has to know these words.
- A number may be a sum, worked out by `sum`: `pb+INT`, `L*5` (the level), `HL` (half the level), `^CHA` (at least 1), `1:d4|5:d6` (from level 1 a d4, from 5 a d6).
- The same sums work inside a text, there with braces: `{pb+INT}`. Without a character, `plainSums` turns them into words. A sum with an unknown word stays as written.
- Two blocks that give the same resource add up.

**To copy it:** copy the pattern, not the 778 lines: the helper that registers a choice, `off` as a reason, problems per step, `autofill`. The rest is D&D.

**Watch out:**
- Pick keys are in saved characters. Never rename one. D&D keeps odd old names for that reason.
- Order matters: a skill twice, expertise after skills, spells after feats. Some picks have to be asked late.
- Many core classes are written into the code. Content that came later uses `mech`. Start with data and you won't need both.
- `autofill` needs a limit on its rounds.
- Braces belong in texts only. In `mech`, write the bare sum.

**Example tutorial:** none of its own: players only see its results. [Builder: one page per step](#builder-one-page-per-step-dd) shows them, for example the reason
beside a closed option.

**Tests:** `tests/test_rules.mjs` (one class by hand for five levels, then every class at every level leaves nothing open), `tests/test_packs.mjs` (`mech` and sums),
`tests/test_teensinspace.mjs`

## Added content and checking it
**What it does:** Private or home-made classes, species, feats and heroes join the built-in ones. A player can write their own subclass or background in a form.

**Take it when:** part of the content can't be public, or players add their own. **Skip it when:** all content comes in one pack of one shape; then your game's `data.js` is enough.

**Where:**
- `docs/worlds/dnd/characters/packs.js` (`KINDS`, `RULES`, `slug`, `tidyMech`, `tidyPack`, `checkPack`, `withoutRepeats`)
- `docs/worlds/dnd/characters/players.js` (`playersRoute`; the inner `contentPage`): the page "My content", at `#/players/content`
- `docs/worlds/astroprisma/data.js` (`load`, `get`, `AP`): packs per book, built into lists

**How it works:**
- Everything that comes from a file or another player goes through `tidyPack`: known fields only, lengths and numbers limited.
- `checkPack` fills in a character of each added class at levels 1, 5 and 20 and says what goes wrong.
- `withoutRepeats` drops what is in two packs.
- A character that uses home-made content takes those pieces along, so it opens for someone who hasn't got the pack.
- **The page for it:** a form for a subclass, a form for a background, and a button for a pack file. What a form makes goes into a pack called "Made here", through
  the same `tidyPack` as everything else, and is in the builder at once.
- The page lists what is in this browser and what is shared. A DM can share a pack with their players and stop sharing it. A pack with the same name is replaced.
- Home-made ids start with `mine-`, so they can't take the place of a book's.

**To copy it:** take the "clean, then try it with a real character" idea, and one form for the kind of content players make most. The field list is D&D's.

**Watch out:**
- Pages must work without any pack: say what's missing, don't show an empty list.
- Taking a piece away leaves characters that used it with an open choice. Say so before removing.

**Example tutorial:** (1) On the Players page, open "My content". (2) Open the form for a background. Call it "Lamp lighter" and pick two skills for it. (3) Press "Add
background". A message says it's in the builder now. (4) Make a new character and go to the background step: "Lamp lighter" is in the list with the others. (5) Go
back to "My content". Your background stands in a pack called "Made here". Notice that it's only in this browser until it's shared.

**Tests:** `tests/test_packs.mjs`

## Saving, files and share codes
**What it does:** A character is kept in this browser and online for its player. It can be saved to a file, or sent as a code or QR.

**Take it when:** you need more than the plain online save. **Skip it when:** the game is only played signed in; then a few lines on `cloud` do.

**Where:**
- `docs/worlds/dnd/characters/players.js` (`store`, `rulesWith`, `exportCharacter`, `playersRoute`, `gate`, `showCode`)
- `docs/worlds/dnd/characters/share.js` (`encode`, `decode`, `isCode`)
- `docs/worlds/teensinspace/store.js` (`chars`, `saveChar`, `removeChar`): a small version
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

**Example tutorial:** (1) Open a character's sheet and press "Save to a file". The file lands in your downloads. (2) Press "Copy as a link" and send the link to a
friend. (3) They open it and see the character as it is now. (4) Change something on yours. Their link still shows the old one: a link is a photo, not a window.
(5) On the Players page, "Open a file" brings the saved file back. If you still have that character, the site asks which one to keep, or both.

**Tests:** `tests/test_share.mjs`

## The sheet on screen and on paper
**What it does:** Shows the finished character. In play you press things on it; on paper it's a clean sheet with room to write.

**Take it when:** always; choose the kind. **Skip it when:** the game has a good official paper sheet: Astroprisma has no print version of the sheet page, it points to the paper one.

**Where:**
- `docs/worlds/dnd/characters/sheet.js` (`sheetPage`, `miniPage`): one page for screen and print
- `docs/worlds/astroprisma/crew.js` (`crewView`, `copyOf`): a sheet you change directly
- `docs/worlds/cthulhu/sheet.js` (`sheetsView`): press a skill to roll it
- `docs/worlds/teensinspace/crew.js` (`sheet`) with `docs/worlds/teensinspace/dice.js` (`rollWindow`): rolls open a window with what might add to it
- `docs/worlds/cyberpunkred/sheet.js` (`view`): a sheet with tabs, for a game with much on it

**How it works:**
- **D&D:** the sheet is drawn from `resolve`. Changing it means going back to the builder; the live part sits in its own panel. Print options (feature texts, full spells) are remembered.
- **Astroprisma:** the sheet is the character. Buttons change it and save after half a second. Someone who may not change it gets the same page in a switched-off `<fieldset>`.
- **Cthulhu:** difficulty and bonus dice are set once at the top, then any number on the sheet can be pressed. An edit mode opens the fields.
- **Teens in Space:** pressing a stat opens the roll window with ticks for things that only sometimes count.
- **Cyberpunk RED:** tabs for play, skills, class ability, body, gear, money, getting better and story. The numbers that change stay in a column beside every tab, and
  a red strip on top says what is wrong right now (dying, out cold), with the buttons for it. On somebody else's sheet the buttons are gone and the reading stays.

**To copy it:** for a rules-heavy game take D&D's split (decisions, finished sheet, live panel). For a game where the sheet is changed all evening, take Astroprisma's. If that page gets longer than about three screens, use tabs like Cyberpunk RED's.

**Watch out:**
- A closed `<details>` doesn't print. D&D opens them on `beforeprint` and closes them on `afterprint`.
- Live numbers are hidden in print; blank lines ("now ____") take their place.
- The print styles of the D&D sheet are in the shared `docs/css/app.css`. Put yours in your own game's CSS.
- Escape every name and note: another player typed them.

**Example tutorial:** (1) Open your character. The numbers you need most stand at the top. (2) Press a skill or a stat: the site rolls it with the right number.
(In D&D's book, the sheet is for reading, and the panel on it is for damage and rests.) (3) Take some damage with the button or the minus. It's saved by itself; there
is no save button. (4) In D&D, press "Print the sheet". Notice that the paper has blank lines where the screen shows today's health, so you can write there.

**Tests:** `tests/test_heroes.mjs`, `tests/test_ap_crew.mjs`

## Live state: HP, uses, conditions, rests
**What it does:** Keeps what changes during play: damage, spell slots, charges, conditions, rests. Player and DM can both change it.

**Take it when:** two people may change the same character during a fight (D&D's way), or the sheet simply holds its numbers (the others). **Skip it when:** nothing changes during play.

**Where:**
- `docs/worlds/dnd/characters/live.js` (`live`, `supplies`, `maxHp`, `seen`, `hurt`, `heal`, `shortRest`, `longRest`, `dawn`, `troubles`, `tiredText`, `panel`, `CONDITIONS`): apart from the character
- `docs/worlds/astroprisma/crew.js` (`fresh`, `useItem`, `useSkill`, `skillsOutside`, `outsideSkill`, `STATUS`): numbers on the sheet
- `docs/worlds/cthulhu/sheet.js` (`hurt`, `loseSanity`, `STATES`) with `docs/worlds/cthulhu/dice.js` (`sanLoss`): two bars with thresholds

**How it works (D&D):**
- A separate shared item per character stores what is **lost or spent**, not what's left:
```js
{ kind: 'n', d: { dmg: 7, temp: 0, more: 0, slots: { 1: 1 }, used: { 'Warm Hands': 1 }, hd: { 8: 1 }, conds: ['Poisoned'],
  conc: '', ok: 0, bad: 0, tired: 0, chg: {} } }
```
- `slots` counts what is spent per spell level, `hd` per size of recovery die, `more` is a change of the maximum, `chg` spent charges per item.
- So a higher maximum counts at once, and two people's changes add up instead of overwriting each other.
- `supplies` lists everything that can be used up, taken from `resolve`. `comesBack` reads from the note which rest brings it back.
- Every change returns an undo.
- `panel` is one piece used on the sheet, the party page and in a fight.
- In a fight, a player's use becomes a request the DM accepts. Resting is closed during a fight.
- Other players only get a word for how someone is doing, not the number.
- **Around zero:** `hurt` takes temporary health first and gives back `{ d, said, save }`: the new state, what happened in words, and what must be rolled. Damage at 0
  counts as a failed death save, two on a critical hit; a blow that leaves as much over as the whole maximum kills. Any healing clears `ok` and `bad`.
- **One lasting effect at a time:** `conc` holds one name. At 0 health it's cleared. Otherwise damage gives a reminder of the roll to keep it.
- **Tiredness** (`tired`) is a level, not a tick. `tiredText` says what it does now, and a Long Rest takes one level off.
- **Recovery dice:** a Short Rest asks which dice to roll; "Roll one" adds them one by one until you stop.

**How it works (a second bar, Cthulhu):** a track that drops from what you see instead of from blows. Take it for fear, stress, corruption or morale.
- A loss is written for success and failure, such as `1/1D6`. `sanLoss` picks the half by how the roll went; the worst roll loses the most possible.
- There are thresholds of two kinds. One big loss at once gives a reminder of the next roll. The total of today, against a fifth of what the day began with, sets
  a state by itself. So the sheet keeps `day` and `lost`, and "A new day" sets them again.
- The maximum can fall when another number rises. `fresh` works that out on every load.
- `hurt` and `loseSanity` change nothing on the page. They return `{ c, notes }`: a new sheet, and what happened in words. The minus button uses the same function,
  so nobody skips a threshold by pressing slowly.
- States are plain tick boxes, so the table can overrule the site.

**Skills outside a fight (Astroprisma):** `skillsOutside` leaves out skills whose text talks about turns, attacks or damage. The rest are buttons on the group's page.
`useSkill` takes the price, works out simple effects and writes `skillAt: { 'Hum a tune': 4 }`, the turn of the map it was used in, so it works once a turn.

**To copy it:** the "store what's spent" idea works in any game. The merge for it is `nowMerge` inside `docs/js/shared/savedrules.js` and only works for kind `n`. Another game uses kind `a` items or its own sheet.

**Watch out:**
- Numbers on the sheet itself are simpler, but if player and DM change it at the same moment you get two versions. Then let one side ask and the other change.
- Read limits and rest types from data, not from a note, if you can choose.
- The page asks for news every few seconds. Do that only while it's visible.
- With only a maximum per day stored, a second bar can't warn. Store what the day began with as well.

**Example tutorial:** (1) Open a character's sheet and find the panel with the big health number. (2) Type 5 and press "Damage". The number drops and the bar gets
shorter. (3) Choose "Poisoned" in the list of conditions. A chip with that word appears; its cross takes it off again. (4) Type 3 and press "Heal". (5) Press "Long
Rest". Health and everything you used are back. Notice that "Poisoned" is still there: a rest doesn't cure everything, so you take it off yourself.

**Tests:** `tests/test_live.mjs`, `tests/test_cthulhu.mjs` (`loseSanity`), `tests/test_ap_table.mjs` (`useSkill`)

## Paying for an ability
**What it does:** Press Cast or Use, and the page takes the price: a spell slot, one of three uses a day, a charge of a wand. If there are several ways to pay, it asks which.

**Take it when:** abilities have prices or a number of uses. **Skip it when:** everything can be done as often as you like, or there is one pool of points; then a minus button is enough.

**Where:**
- `docs/worlds/dnd/characters/live.js` (`supplies`, `slotsFor`, `castWays`, `castHtml`, `cast`, `spend`, `usable`, `mends`, `mustAsk`, `request`)
- `docs/worlds/dnd/items/itemfx.js` (`itemFx`): the charges of an item
- `docs/worlds/dnd/combat/tracker.js` (inner `useUp`): using up a thing from the bag in a fight

**How it works:**
- `castWays` lists the ways that are possible now: `[{ k: 'free', say: 'Cast it free' }, { k: '3', say: 'Cast, level 3 (2 left)' }]`. One way: it's done at once.
  More: a small menu. None: the button is off, with the reason.
- `slotsFor` gives the slots that are big enough and not empty, smallest first.
- A free use of a spell is counted like any ability, under its own name: `used: { 'Fog Song (free)': 1 }`.
- When something comes back is read from its note. The rests then clear the right ones.
- Charges are per item: `{ id, n, max, back, when }`. A player can also give a home-made thing charges by hand.
- During a fight, a player's press becomes a request: "Waiting for your DM", with a button to take it back. The price is only paid when the DM says yes.
- Using a potion takes it out of the bag and heals in one step, and one Undo puts both back.

**To copy it:** take `castWays`: one function that says what's possible, used by every page with a Cast button. Replace the kinds of price.

**Watch out:**
- Pay and effect belong in one step with one Undo. Two steps get out of line as soon as somebody undoes one.
- Work out the ways again at the moment of pressing. The number on screen may be old.

**Example tutorial:** (1) In a fight, open your own character. Under the spells, each one has a "Cast" button. (2) Press "Cast" beside "Fog Song". If you have more than
one way to pay, a small menu asks which. (3) Choose the lowest level. Your DM gets a request, and you read "Waiting for your DM". (4) Changed your mind? Press "Take it
back". (5) When the DM says yes, one slot is gone. Notice that nothing is spent before that.

**Tests:** `tests/test_live.mjs`, `tests/test_itemfx.mjs`, `tests/test_tracker.mjs`

## Named wounds and armor that wears out
**What it does:** A hit goes through the armor first. What gets through takes health, can leave a wound with a name, and wears the armor down. Wounds stay until somebody treats them.

**Take it when:** the game has critical wounds, armor points that drop, or slow healing. **Skip it when:** a hit is only a number.

**Where:**
- `docs/worlds/cyberpunkred/rules.js` (`soak`, `hurt`, `hurtFoe`, `injuryFor`, `woundOf`, `WOUND`, `layers`, `deathSave`, `stabilize`, `rest`, `treat`, `mend`)
- `docs/worlds/cyberpunkred/living.js` (`therapies`, `traumas`, `therapy`, `shock`, `hospital`, `worst`)

**How it works:**
- One function, `soak`, does the sum for everybody. `hurt` puts it on a character, `hurtFoe` on a foe. So a player and a monster can't follow different rules.
- It gives back every part of the sum: `{ through, took, hp, worn, injury, dsp, state, was, where }`. The page writes the line in the log from that.
- On the sheet: `{ lost: 12, injuries: [{ id: 'w1', ref: 'cracked-shin' }], gone: { body: 1 } }`. Health is stored as what is lost, armor as what is worn off.
- Nothing gets through: the armor doesn't wear. Several layers: the best one counts, all of them wear.
- Damage that isn't an attack (a fall, poison) is marked so: no double for the head, no wound, no wear.
- `WOUND` holds the states (fine, light, serious, dying) with what each does to every roll. The state is worked out from health, never stored.
- A wound has two answers in the data: a quick fix that holds until the next rest, and a treatment that ends it. `fix` marks the first.
- `rest` gives health back per day. `hospital` and `therapy` read their prices and times from a table in the pack.

**To copy it:** take `soak` with its full answer, and the wound line with an id into your own list. Replace the table of wounds, the doubling and the wear.

**Watch out:**
- Let the wound be picked as well as rolled: many tables roll real dice.
- An Undo must bring back health, armor and wound together. Keep the sheet from before the hit.
- A wound that takes a limb should also take what was built into it. Decide that before you have saved characters.

**Example tutorial:** (1) Open your sheet at the play tab and press "Take a hit". (2) Type the damage and where it landed, then confirm. (3) Look at the health bar and
at your armor: the armor took the first part and is now a little weaker. (4) Got a wound? It has a name and says what it does. (5) Press the button for a quick
fix. The wound stays in the list but doesn't bother you until you rest. Mistake? "Undo it" puts everything back at once.

**Tests:** `tests/test_cyberpunkred.mjs`, `tests/test_cpr_crew.mjs` (`therapy`)

## Lasting marks instead of death
**What it does:** At zero, one roll decides. Most results leave a mark for good and bring everybody back to a safe place. Every mark makes the next roll more dangerous.

**Take it when:** a story shouldn't stop at the first lost fight, but losing must cost something. **Skip it when:** characters simply die, or simply wake up.

**Where:**
- `docs/worlds/astroprisma/effects.js` (`scarMarks`, `scarOnSheet`)
- `docs/worlds/astroprisma/crew.js` (`addScar`, `scarRow`, `maxHealth`, `maxHealthFrom`, `endLine`)
- `docs/worlds/astroprisma/voyage.js` (`whoNear`, `canZeroHull`; the inner `scarPanel`, `scarEnds`)

**How it works:**
- The panel shows by itself when a character or the shared ship is at zero. Somebody picks who bears it and rolls: a die plus the marks they already have.
- A high total is death. Anything lower is a row of a table, with a name and a text.
- What the sheet keeps: `{ scars: 2, scarList: [{ n: 3, name: 'Glass ear', c: 7, v: 'v1', at: 0 }] }`: the result, its name, in which turn and which campaign.
- `scarOnSheet` does what can be done at once, such as lowering a stat or losing gear, and says so. `scarMarks` tells other parts of the site what the marks do later,
  for example that a price is one higher. `maxHealthFrom` lists why the maximum is lower.
- Then everything restarts from a middle value, the group is back at the start of the map, and a fight that was going on ends as lost.
- One crash is one roll: while a roll is on its way to the page of whoever runs the game, the panel says so and nobody else can roll.
- A skill can offer a way out for a price; the button is only there for someone who has the skill.
- Dead is a state on the sheet, not a deletion. `endLine` writes when and where it ended.

**To copy it:** take the list on the sheet and the rising risk. Give each row of your table its effects as data; here they are read out of the words.

**Watch out:**
- Close the fight that led to it, or ending it later puts the old damage back.
- Two pages can roll at the same moment. Check for a waiting roll before rolling.

**Example tutorial:** (1) Open a running voyage as somebody with a character aboard. (2) Lower that character's health to 0. A new panel appears and tells you what
to roll. (3) Pick who bears the mark and press the roll button. (4) Read the result: the die, plus one for every older mark. (5) Look at the sheet. The mark has
its own line, and health is halfway up again. Notice that the ship stands at the start of the map: you live, but you lost ground.

**Tests:** `tests/test_ap_crew.mjs`, `tests/test_ap_voyage.mjs`, `tests/test_ap_table.mjs` (`canZeroHull`)

## Getting better: levels or points
**What it does:** The character grows, and the site asks only for what is new.

**Take it when:** levels: D&D's. Points to spend: Astroprisma's or Teens in Space's, or Cyberpunk RED's if a raise should be easy to take back. Growth by use: Cthulhu's. **Skip it when:** characters don't change.

**Where:**
- `docs/worlds/dnd/characters/sheet.js` (`sheetPage`): the Level up button
- `docs/worlds/astroprisma/crew.js` (`learnSkill`, `skillCost`, `joinFavor`)
- `docs/worlds/teensinspace/rules.js` (`costOf`, `again`, `buy`, `giveBack`, `sacrifice`, `restore`)
- `docs/worlds/cthulhu/dice.js` (`improve`)
- `docs/worlds/cyberpunkred/living.js` (`raise`, `unraise`, `reraise`)

**How it works:**
- **Levels:** the button adds one to the level and saves. `resolve` now has open choices; the page opens the first step that has one. There is no separate level-up screen to keep up to date.
- **Points on the sheet:** `learnSkill` checks cost, limit and whether it's known, then pays. The page writes a line in the character's history.
- **A price as data:** `{ id: 'loud-voice', steps: [2, 1], more: 'same' }` costs 2, then 1, then 1 for each further step; with `more: 'rise'` step n costs n. `pick` marks
  something you can take again for another stat or skill. `costOf` gives the price of a step, or `null` when there is none.
- **Raises you can take back:** `raise` pays and remembers `{ skill, to, cost }`, the last 40. `unraise` gives the points back for the last one, `reraise` puts it in
  again. Buttons say what they do: "Take back Baking 4".
- **A shop with steps:** each step of an improvement has its own price. `sacrifice` gives a step up in play and `restore` buys it back for part of the price.
- **By use:** a success ticks the skill, unless bonus dice or luck helped. One button rolls for all ticked skills and clears the ticks.

**To copy it:** if you have a rules engine, do levels its way. Otherwise copy `buy` and `giveBack`: they change the sheet or return the reason why not.

**Watch out:** with several classes, ask which class gets the level. Prices belong in the data. Store what a raise cost: the price may differ by the time it's taken back.

**Example tutorial:** (1) In a game with levels, open the sheet and press "Level up to 4". The builder opens at the first thing you can now choose; choose it and
you're done. (2) In a game with points, look at how many you have, then press the button beside a skill you want to be better at. The points go down and the skill
goes up. (3) Pressed the wrong one? If there's a "Take back" button, it returns the points. (4) In a game where you learn by doing, a tick appears beside a skill
you used well; at the end of the story press "Improve ticked skills".

**Tests:** `tests/test_heroes.mjs` (taken at one level, levelled to another), `tests/test_teensinspace.mjs`, `tests/test_ap_crew.mjs`, `tests/test_cpr_crew.mjs`

## Long choice lists
**What it does:** Puts search, filters, sorting and "only what I can take now" above a long list of options. Bookmarked ones come first.

**Take it when:** a list is longer than about 20. If there are 10 to 60 options with a page of text each, take the second kind below. **Skip it when:** all options fit on one screen as cards.

**Where:**
- `docs/worlds/dnd/characters/choose.js` (`chooser`, `chooserFor`, `chooserEvent`, `canTake`, `star`, `refOf`): search and filters
- `docs/worlds/teensinspace/picks.js` (`filesHtml`, `fileHtml`, `openFile`, `wireNames`, `showName`): files to leaf through
- `docs/worlds/teensinspace/look.js` (`speciesView`) and `docs/worlds/teensinspace/crew.js` (`crewView`): the two pages that use those files

**How it works (files to leaf through):** names on the left, one whole file beside them, Confirm at the top right.
- `filesHtml(on, { chosen, confirm, more, variants, links })` draws all of it. `on` is the open file, `chosen` the confirmed one. The same screen is the reading page in
  the library and the first step of the builder; only `confirm` differs.
- Looking isn't choosing: `data-view` opens a file, `data-species` confirms it. So a player can read ten without changing anything.
- `more` puts the chosen one's own questions on top of its file.
- `openFile` changes only the file, so the list stays where it was. Arrow keys walk through the names, and `showName` brings the open one into sight.

**How it works (search and filters):**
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
- Files: when the page is drawn again, both the list and the file must keep their scroll place (`data-scroll`).

**Example tutorial:** (1) In the character builder, open a step with a long list, such as spells. (2) Type part of a word in the search box; the list gets shorter while
you type. (3) Look at the menu that says "Only what I can take now". Change it to "All of them, and say what's missing". (4) Now closed options show too, each with
the reason. (5) Press "Clear the menu" to start again. Notice that what you already picked never disappears, whatever you filter.

**Tests:** `tests/test_browse.mjs` covers the item, feat and spell facts it filters by. `tests/test_teensinspace.mjs` draws the files.

## Question lists that build a backstory
**What it does:** Everything a player picks brings its own questions, such as "Who taught you to bake?". They're answered while building or later on the sheet. Lists for the whole group have a button that picks one at random.

**Take it when:** players freeze in front of an empty box called "backstory", or the game makes characters by asking. **Skip it when:** one free text field is enough.

**Where:**
- `docs/worlds/teensinspace/crew.js` (`crewView`, `sheet`; the inner `asked` and `questions`)
- `docs/worlds/teensinspace/look.js` (`askSet`, `questionsView`): the group's lists
- `docs/worlds/teensinspace/games.js` (`shipView`): questions about the thing the group shares

**How it works:**
- A pick holds its questions in the data, each with who answers: `{ t: 'Who taught you to bake?', who: 'crew' }`. Without `who` it's the player; otherwise the others at
  the table, or the GM. The form says so in small letters.
- `asked` collects the questions of everything picked: archetype, species, second species, variant.
- Answers are on the character, under a letter for the pick and the place in the list: `answers: { t0: 'My aunt', s1: 'Nobody' }`.
- Questions for a group are a list of their own: `{ id: 'q-oven', set: 'ship', text: 'What does the oven smell of?' }`. `askSet('ship')` gives one set. There are sets for the
  ship, the crew, a jump in time, and two people about each other; the last ones have the random button.
- The answers about the ship are on the ship, by the question's id. Its keeper gets text boxes, the others read.
- Nothing here is needed to finish a character.

**To copy it:** take `asked` and the sets. Replace the questions and who may answer.

**Watch out:**
- Answers that hang on a place in a list move when somebody adds a question in between. Give each question an id, as the group's lists have.
- Clear or keep answers on purpose when a pick changes. Here a new archetype clears its answers and a new species doesn't, so old answers land under new questions.

**Example tutorial:** (1) Make a character and pick an archetype and a species. (2) Go to the step "Questions". Every question there comes from something you picked.
(3) Answer the one you like best, in one line. Skip the rest. (4) Finish, and open "Questions and answers" at the bottom of the sheet: your line is there, and the
empty ones still wait. (5) Under "The others", press "Roll a good question" and ask it aloud. Notice that it's about two of you, so somebody else has to answer too.

**Tests:** none of its own.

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

For how the library shows versions of any entry, see [Versions and kinds in one entry](library.md#versions-and-kinds-in-one-entry).

**Example tutorial:** (1) In the character builder, go to the step "Species". Peoples that belong together stand together, so you see a few groups instead of one long
list. (2) Open a group and pick one. (3) Under it, a question may appear, such as which kind of Moss Folk you are; pick one. (4) In the list of feats, open one that
has "Older version" at the bottom and read how it used to work. Notice that the list itself only shows the newest one.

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
- Shared spell slots: one casting class uses its own table. With more, their levels are added up, each with its weight (full, half, a third), and looked up in the full
  caster's table. A class with slots of another kind keeps them apart.

**To copy it:** if there's any chance of this, build tracks from day one, also when there's only one.

**Watch out:** find out per rule whether it counts class level or character level. Extra classes usually give fewer starting skills.

**Example tutorial:** (1) Open a character of level 2 or higher in the builder, at the step "Class and level". (2) Open "Mix in another class (multiclassing)". Every
class says what it needs. (3) Press the one you want. Your level stays the same: one level moved from your first class to the new one. (4) Press the plus to move
another. (5) Look at the step tabs: the new class brought its own choices. Notice that your first class can't go below one level.

**Tests:** `tests/test_multi.mjs`

## Class abilities as a panel
**What it does:** Each class has one ability that works its own way: points to spread, helpers to hire, drugs to brew. All of them live in the same frame, and the same drawing is used in the builder and on the play sheet.

**Take it when:** every class has a mechanism of its own that needs choices and buttons. **Skip it when:** abilities are texts with a number of uses; then [Paying for an ability](#paying-for-an-ability) is enough.

**Where:**
- `docs/worlds/cyberpunkred/role.js` (`panel`, `CHOOSE`, `choose`, `PLAY`, `readAbility`): what's drawn and what the buttons do
- `docs/worlds/cyberpunkred/abil.js` (`points`, `soloStep`, `soloLeft`, `roleMods`, `roleSkills`, `roleSkill`, `abilSays`, `fillAbil`, `callBackup`): the sums, without a page

**How it works:**
- `panel(ch, id, { play })` draws one class: its rank in words, what's to choose, and with `play` the buttons for at the table. A class without an entry of its own still
  shows its text.
- Choices are one object per class on the character: `abil: { baker: { crust: 2, icing: 1 } }`.
- There are two lists of small functions with names. `CHOOSE` gives back a changed character, so the builder can use it. `PLAY` gets `{ ch, save, roll, say }` and may open
  windows. A button says which one it wants: `data-do="pt:baker:crust:1"`.
- `abilSays` says what's still open per class. The builder's messages and the little "new" mark on the sheet's tab both use it, for example after a rank went up.
- `fillAbil` fills it in for "Fill in the rest".
- `roleMods` gives what the ability adds to a roll, each with the reason: `[{ why: 'Icing', n: 1 }]`. The roll window shows them.
- Rows, prices and limits come from the pack.

**To copy it:** take the frame, the two lists and `abilSays`. Write one drawing per class; start with the class that only has points.

**Watch out:**
- Lowering a part must also drop the picks that hung on it, such as the third recipe when only two are left.
- A roll window can be used twice. Whatever is paid or gained after a roll needs a "done already" mark.
- Somebody can have two classes: draw one panel per class, and never read "the" class.

**Example tutorial:** (1) Open your character and go to the tab with the class ability. (2) Read the line on top: it says how many points are free. (3) Press the plus
beside a part of the ability until no points are left. (4) Press a button under "at the table", for example to make something. A roll window opens with your bonus
already in it. (5) Raise the class by one rank later on, and look at the tab again: a small mark says there's something new to choose.

**Tests:** `tests/test_cpr_crew.mjs`

## Prerequisites and skill trees
**What it does:** Shows what something needs before you can take it, and draws trees where each step opens the next.

**Take it when:** options need other options. **Skip it when:** only a level or a score is needed; then the `off` text is enough.

**Where:**
- `docs/worlds/dnd/characters/trees.js` (`rows`, `treeChart`, `pageButton`)
- `docs/worlds/dnd/characters/builder.js` (`featNeeds`, `featText`)

**How it works:**
- The engine checks what a feat needs as of the level it was taken, not the level now.
- The answer is one of three: can take, later (only a level is missing), or no, with the reason.
- A tree is data on the feat: `tree: [{ n: 'Root', start: true }, { n: 'Branch', from: ['Root'], d: '...' }]`.
- `rows` puts each node as many rows down as it is steps from the start. `treeChart` draws boxes with SVG lines and marks what you have and what's open.
- The page passes a function that turns a box into a button, so the same drawing is used for looking and for picking.

**To copy it:** the tree file is 26 lines with two shared imports: `docs/js/shared/text.js`, and `docs/js/shared/bookpdf.js` for the button that opens the owner's own
PDF at the page.

**Watch out:** a node reached from two sides needs one of them, not both. Decide that for your game.

**Example tutorial:** (1) In the builder, go to the step with feats and open a feat that has a tree. (2) You see boxes with lines between them. The box at the top is
where everybody starts. (3) Take it. It's marked now, and the boxes under it are open. (4) Press a box further down: it doesn't open, because a line above it is
missing. (5) Look at a closed feat in the list. It says what it needs, for example a level or another feat, so you know what to aim for.

**Tests:** the tree drawing has none of its own; `rows` is pure, so write one.

## Example heroes with a level slider
**What it does:** A finished character for each class. Slide the level from 1 to 20 and see what's new. The button "Play Odda at level 3" makes it yours.

**Take it when:** new players don't know what a class feels like. **Skip it when:** there are no levels; then a list of ready-made characters is enough. Cthulhu's `fromBook` shows that.

**Where:**
- `docs/worlds/dnd/characters/heroes.js` (`heroes`, `heroAt`, `gains`, `heroesRoute`)
- `docs/worlds/dnd/characters/heroes.json`
- `docs/worlds/cthulhu/sheet.js` (`fromBook`)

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

**Example tutorial:** (1) On the Players page, press "Pick an example hero" and choose a class. (2) Read who Odda Crumb is and what a turn with her looks like. (3) Press
the plus beside her level. New and better things on the sheet are marked, so you see what one level brings. (4) Like her? Press "Play Odda at level 3". (5) Now she's a
character of yours, with every choice made. Notice that changing yours doesn't change the example.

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
- The DM sees a parcel that hasn't been taken in yet as "on its way", and can take it back until then.
- How the bag is sorted is remembered in the browser, not on the character.
- Coins are always counted as whole numbers of the smallest coin and only written out as mixed coins.
- The purse sits on the party's shared item: `{ cp, items, log }`. Splitting it sends parcels. The log keeps the last 100 lines.
- **Slots (Astroprisma):** `addInv` fails when full, putting something in a slot swaps the old one back, and a gift waits until there's room.

**To copy it:** take the parcel idea for anything one person gives another. `docs/worlds/dnd/items/coins.js` is small and pure; change `RATE`. The bag page leans on D&D's item facts.

**Watch out:**
- The ids of parcels already taken must be saved in the same write as the item, or a bad moment gives it twice.
- Shared-item kind `i` is D&D's. Another game uses kind `a` with its own type.
- Never count money in fractions.

**Example tutorial:** (1) Open your character's inventory and press "Add an item". Pick a lantern; it's in the list. (2) Press "Change the gold" and type what you
have. (3) Now the DM sends you a rope. You do nothing: next time your page is open, the rope is in the bag. (4) On the party's page there's a shared pot. The DM
presses "Split the coins evenly". (5) Everyone's share arrives by itself, and the log says who got what. Notice that nobody ever typed in somebody else's bag.

**Tests:** `tests/test_shops.mjs`, `tests/test_prices.mjs`, `tests/test_ap_crew.mjs`

## How much somebody can carry
**What it does:** Adds up what everything weighs, coins too, and says when it's too much. Things can be set aside for a merchant, with what the pile will probably bring in.

**Take it when:** weight matters in your rules, or players carry home piles of loot. **Skip it when:** the game counts slots; then [Inventory](#inventory-coins-and-parcels) has a version for that.

**Where:**
- `docs/worlds/dnd/characters/bag.js` (`bagPage`): the sums are inside the page
- `docs/worlds/dnd/items/coins.js` (`cp`, `cpText`)
- `docs/worlds/dnd/characters/rules.js` (`tidy`): keeps the list of what's for sale clean

**How it works:**
- One line on top: "Carrying 62 of 150 lb". Above the limit it turns into a warning that says what it means, here a very low speed. Nothing is blocked.
- The limit is the strength score times a number, times a factor for the size of the character.
- Coins count by the piece, whatever they're worth.
- A thing with no known weight counts as nothing, and pointing at the line says how many of those there are. A wrong total that looks exact is worse.
- "Set aside for sale" puts the row's id in a list on the character: `sale: ['r7', 'kit Rope']`. The thing itself doesn't move and still weighs. "Keep it, not for sale"
  takes it off.
- The pile has a line of its own: how many things, what they're worth, and half of that as what a merchant usually pays, rounded in the smallest coin.
- The page only shows it when the item library has loaded, because weights and prices are there.

**To copy it:** put the sum in a function without a page, `carried(ch)` giving `{ weight, limit, unknown }`, so you can test it. Replace the limit and the coins.

**Watch out:** weights belong in the item data as numbers. Things from a start kit need an id too, or they can't be sold.

**Example tutorial:** (1) Open your character's inventory. The line on top says what you carry and how much you can. (2) Add an anvil. The number goes up. (3) Too
heavy? The line now warns you and says how slow you get. (4) Press "Set aside for sale" at the anvil. A line appears with what the pile is worth and about what a
merchant pays. (5) Look at the weight again. Notice that it hasn't changed: you carry it until it's really sold.

**Tests:** none for the weight. `tests/test_shops.mjs` and `tests/test_prices.mjs` cover coins and prices.

## Item effects on the sheet
**What it does:** A worn ring that raises a score is counted in by itself, and the sheet says so.

**Take it when:** items change numbers all the time. **Skip it when:** effects are one-off; then a button that uses the item is enough.

**Where:**
- `docs/worlds/dnd/items/itemfx.js` (`itemFx`, `readFx`, `tidyFx`, `saysFx`, `asks`)
- `docs/worlds/astroprisma/crew.js` (`effectOf`, `usable`, `gearArmor`, `statBonus`, `ruleNum`, `fitsMod`)

**How it works:**
- `readFx` reads lasting, simple effects out of the item's text. Anything with a time, a condition or a cost stays text.
- A table of exceptions fixes texts that read wrong. A pack can give `fx` itself, and that wins.
- `itemFx` says whether the item counts now (worn, attuned) and what must still be asked.
- An effect with a choice in it (`asks`: which type, which score) counts for nothing until somebody has chosen. The bag then says "Would give: ..." and why it doesn't yet.
- How many things are attuned is only a warning. The page never refuses a fourth.
- The sheet lists what was counted under "From your items, already counted".
- Things fitted on other things (Astroprisma): `weapons: [{ id: 'long-hook', mods: ['grip'] }]`. `fitsMod` says whether a part goes on that weapon. Changing the weapon
  keeps the parts that fit the new one and puts the rest back in the bag.
- Astroprisma's `useItem` does the effect and removes the item, unless it would do nothing (healing at full health).

**To copy it:** for a new game, put effects in the data: `fx: { plus: { STR: { by: 2, top: 20 } }, ac: 1 }`, where `top` is as high as the item can bring it. Take `tidyFx`, `saysFx` and the "already counted" list. Leave the text reading.

**Watch out:** two of the same item usually don't add up. Show what was counted, or people add it again by hand.

**Example tutorial:** (1) Put a ring that makes you stronger in your inventory. (2) Open the ring's row. It says what the ring would give, and why it doesn't yet: you
aren't wearing it. (3) Put it on. Now the row says it's on your sheet. (4) Open the sheet. The score is higher, and under "From your items" the ring is named with what
it gave. (5) Take the ring off and look again: the old number is back. Notice that you never typed a number, so don't add it by hand as well.

**Tests:** `tests/test_itemfx.mjs` with the list checked by hand, `tests/itemfx.txt`, `tests/test_ap_shop.mjs` (`fitsMod`)

## Weapons with magazines and add-ons
**What it does:** Every gun knows what's in it. Attacking takes rounds out, reloading takes them from a pile in the bag, and add-ons go on only where they fit.

**Take it when:** running out of shots is part of the tension. **Skip it when:** nobody counts ammunition; then a line of text will do.

**Where:**
- `docs/worlds/cyberpunkred/living.js` (`roundsFor`, `load`, `fire`, `goesOn`, `attach`, `detach`, `wear`)
- `docs/worlds/cyberpunkred/fightrules.js` (`arms`, `plan`): what somebody can attack with, and what one attack uses

**How it works:**
- A gun and a pile of rounds are both lines in the bag:
```js
[{ id: 'g1', list: 'weapons', ref: 'long-pipe', loaded: 5, ammo: 'plain', atts: [{ id: 'a1', ref: 'spyglass' }] },
 { id: 'g2', list: 'ammo', ref: 'plain', for: 'Pebbles', n: 30 }]
```
- `load` fills the gun from one pile. Rounds of another kind that were still in it go back to their own pile first, so nothing is lost and kinds never mix.
- It takes the same kind as before unless you choose another. With too few rounds it loads what there is.
- `fire` takes away what the attack used. Weapons without a magazine, such as bows, take one piece from their pile.
- `goesOn` answers `{ ok, why }`: no slots left, one of these already, not on this sort of weapon. `attach` moves the add-on from the bag to the gun, `detach` back.
- `arms` makes the list of attacks from what's worn, carried and built in, with the add-ons counted. The sheet and the fight use the same list.
- A bought gun is empty. Say so in the shop, or the first shot is a surprise.

**To copy it:** take `load`, `fire` and the two lines in the bag. They need no page. Replace the kinds of round.

**Watch out:**
- Here `goesOn` reads where an add-on fits from a sentence in the pack. A field, such as `fits: { skill: ['pipes'] }`, is safer.
- Undo after an attack must bring the rounds back too.

**Example tutorial:** (1) Buy a gun and a box of rounds that fits it, then open your sheet. The gun shows how many shots are in it: none. (2) Press "Reload". The gun is
full, and the box in your bag holds fewer. (3) Press "Attack" and roll. The number on the gun goes down. (4) Go to your gear and press "Fit something" at the gun. Only
things that fit can be chosen; the others say why not. (5) Load another kind of round. Notice that the old ones went back to your bag.

**Tests:** `tests/test_cpr_crew.mjs`, `tests/test_cpr_fight.mjs`

## Parts built into a body
**What it does:** A character gets implants, grafts, runes or modules. Each part needs room somewhere, may need another part first, and costs points of a second pool besides money. That pool is what's left of the person.

**Take it when:** gear goes into a body, or into other gear, and there's a limit. **Skip it when:** equipment is a plain list, or there are six equal slots.

**Where:**
- `docs/worlds/cyberpunkred/rules.js` (`slots`, `placesFor`, `canInstall`, `install`, `uninstall`, `plug`, `works`, `loseHum`, `gainHum`, `humMost`)
- `docs/worlds/cyberpunkred/bits.js` (`chrome`, `figure`, `empathy`, `PLACES`): the drawing of a body with its parts

**How it works:**
- A part on the sheet: `{ id: 'p7', ref: 'glow-lens', in: 'p3', hl: 4 }`. `in` is the part it sits in, a natural limb, or empty. `hl` is what it took from the pool.
  Everything else (room it takes, what it needs) is in the pack.
- `slots(ch)` works out the groups every time: `{ id, cat, name, has, used, free, pieces }`. How full something is, is never saved.
- `canInstall` gives `{ ok, why, places }`, with the reason in words. `install` gives the changed sheet, the part and the loss, and leaves the sheet it got alone.
- In the builder a part takes its printed amount from the pool. Later the loss is rolled, or typed if you roll real dice.
- Every costly part also lowers the most the pool can ever be (`humMost`). Taking a part out gives nothing back; points are won back in another way, up to that limit.
- `uninstall` takes everything in the part along. Things that belong to nobody's body, such as chips, stay with the owner, unplugged.
- `works` says whether a part does something now: some only work in pairs, some only plugged in.
- The figure is a drawing with places you can press. A place shows what's in it and how much room is left.

**To copy it:** take `slots`, `canInstall` and `install`. Put the room per category in your data; here it's in `docs/worlds/cyberpunkred/rules.js`.

**Watch out:**
- Look for a free place at the moment of building in, not when the list was drawn.
- If a wound can take a limb, decide what happens to the parts in it, and say so before it happens.
- An empty pool has a meaning in the story. Show a clear message, not only a zero.

**Example tutorial:** (1) Open your sheet at the tab about the body. You see a figure and how much room each place has. (2) Press an eye. A list shows what fits there; a
part that doesn't fit says why. (3) Choose one in the shop and roll what it costs you. (4) Look at the second bar: it went down, and its highest value too. (5) Press
"Take out" and look again. The place is free, but the bar stays where it is. Notice that: this choice isn't undone by taking the part out.

**Tests:** `tests/test_cyberpunkred.mjs`, `tests/test_cpr_crew.mjs`

## Things that come as a set (Cyberpunk RED)

**What it does:** Buying one thing puts a whole set into the character: a package of implants, or a complete new body that replaces the old parts. It goes in at one price, and comes out as one.
**Take it when:** a book sells bundles whose parts all count on the sheet. **Skip it when:** a bundle is only a list of loose gear.
**Where:** `docs/worlds/cyberpunkred/rules.js` (`isBorg`, `uninstall`, `slots`), the choices in `docs/worlds/cyberpunkred/wares.js`.

**How it works:**
- The entry has `includes: [ids]`, an id twice for two of them. Each part becomes a normal line on the sheet with `pkg`, the id of the top one. So every rule that looks at parts works without knowing about sets.
- The printed cost of the whole set counts, not the sum of its parts. The parts cost nothing.
- A whole body first takes out what was there, except what it needs. The shop says so before paying.

**Watch out:** install every set of the real books once, in a script, and check the cost and that no slot is over-full. Printed sets break their own slot rules now and then.

**Example tutorial:** (1) Open the shop where you buy parts for your body and find a package. Its page lists what's in it. (2) Buy it. You pay one price, and you're told
what it costs you besides money. (3) Open the tab about your body. Every part of the package is there, at its own place. (4) Take the package out again: all its parts
go at once. Notice that a complete new body replaces what you had, so read the warning before you pay.

**Tests:** `tests/test_cpr_crew.mjs`.

## Monthly upkeep
**What it does:** Once a month, one window lists the rent and the cost of living. What you don't pay stays open, in red, until you do. Debts have their own list.

**Take it when:** money should stay tight, or where people live says something about them. **Skip it when:** nobody counts days, or coins only buy gear.

**Where:**
- `docs/worlds/cyberpunkred/living.js` (`month`, `newMonth`, `settle`)
- `docs/worlds/cyberpunkred/wares.js` (`settleDebt`): the second half of something bought on credit
- `docs/worlds/cyberpunkred/sheet.js` (`view`): the tab with money and home

**How it works:**
- On the sheet: `{ home: 'attic-room', life: 'soup-and-bread', homeOwned: false, due: 'rent', paid: 0, owes: [{ id: 'd1', eb: 250, what: 'A stove' }] }`. Prices are in the pack.
- `month(ch)` says what a month costs now: `{ home, life, rent, food, ownHome, corp }`. A home of your own, or one an employer pays for, costs nothing.
- `newMonth(ch, { rent, food })` pays what's ticked. The rest goes into `due`. With too little money it does nothing and says how much is missing.
- `settle(ch, 'rent')` pays one open thing later.
- What happens if you don't pay is said in words beside the open bill. The site doesn't throw anybody out by itself: that's for the GM.
- The builder already chooses a first home and lifestyle, so nobody begins with an empty page.
- No clock runs this. Somebody presses the button when the month in the story is over.

**To copy it:** take the three functions. For another rhythm (a week, a season) only the words change.

**Watch out:**
- `due` only says that rent is open, not for how many months or how much. Two unpaid months count as one, at today's price. If that matters, store a line per month.
- Write each payment in the character's log, so a question about money can be answered.

**Example tutorial:** (1) Open your sheet at the tab about money and home. It says where you live and what a month costs. (2) Press "Pay the month…". Two lines are
ticked: the room and the food. (3) Take the tick off the room and press "Pay". Only the food is taken from your money. (4) Now a red box says that the rent isn't paid,
and what may happen. (5) Press "Pay it now" and the box is gone. Notice that nothing happens by itself: the site only reminds you.

**Tests:** `tests/test_cpr_crew.mjs`

## A week of work between adventures
**What it does:** A week without a job: one roll on the table of your class says what you did and what it paid. A GM can roll for the whole group and pay everyone with one button.

**Take it when:** characters earn a little between adventures. Goes well with [Monthly upkeep](#monthly-upkeep). **Skip it when:** time off is played out, or a town has its own work; see [Town services and training](library.md#town-services-and-training).

**Where:**
- `docs/worlds/cyberpunkred/rules.js` (`hustle`): one roll
- `docs/worlds/cyberpunkred/gigs.js` (`crewWeek`, `view`): the page, at `#/cpr/gigs/week`
- `docs/worlds/cyberpunkred/pins.js` (`payOut`): puts the money on somebody's sheet

**How it works:**
- One table per class, named after it. Rows go by the die, columns by rank: `['1', 'Baked for a wedding', '100', '200']`. `hustle('baker', 5)` finds the row and the
  column and gives `{ roll, text, eb }`, or nothing when the class has no such table.
- `crewWeek(list)` does it for everyone who is alive and finished, each with their highest class.
- Rolling and paying are two buttons. So a table can laugh about the result first, roll again if the GM allows it, or not pay at all.
- After paying, the button makes way for "Paid", and a new roll opens it again.
- `payOut` saves your own character directly. For somebody else's it sends a change that their page takes in, and the message says so.
- Someone without a character can pick a class and a rank and just roll.

**To copy it:** take `hustle` and the two buttons. It only needs tables of this shape in your pack.

**Watch out:**
- The column is found by the two numbers in its heading ("Rank 1 to 4"). A heading without numbers is never paid.
- "Paid" is only remembered while the page is open. After a reload the same week can be rolled and paid again; put the week on the campaign if that's a problem.

**Example tutorial:** (1) Open the page for a slow week and press the name of the character who works. (2) Press "Roll the week". A slip says what they did and what it
paid. In the table below, the row you rolled is marked. (3) Press the button that pays them, and open their sheet: the money is there, with a line in the log.
(4) Running the game? Press the button that rolls for everybody, read out the list, then pay everyone at once. Notice that nothing is paid until you press it.

**Tests:** `tests/test_cpr_gigs.mjs`, `tests/test_cpr_city.mjs` (`payOut`)

## Standing with groups
**What it does:** Every character has one number per faction, below zero too. It decides who may go in, who shoots at you, who joins you and what is offered.

**Take it when:** the world has a handful of groups that remember what you did. **Skip it when:** there is one patron, or opinions are only words. For treaties and betrayal on top of it, see [Treaties, pacts and betrayal](maps-and-look.md#treaties-pacts-and-betrayal).

**Where:**
- `docs/worlds/astroprisma/crew.js` (`joinFavor`, `roleFavor`, `canRecruit`)
- `docs/worlds/astroprisma/effects.js` (`capFavor`)
- `docs/worlds/astroprisma/campaign.js` (`crewFavor`, `canEnter`, `settleEntry`, `warpDue`, `warpFavor`)
- `docs/worlds/astroprisma/chain.js` (`chainFavor`, `factionTable`)
- `docs/worlds/astroprisma/voyage.js` (`dockWhy`; the inner `bountyBox`, `bountyPrice`)

**How it works:**
- On the sheet: `favor: { harbour: -2, guild: 4 }`. `capFavor` keeps a change between -10 and 10.
- When the group earns or loses standing, everyone aboard gets the same change; those on other pages get it as a gift their page takes in.
- **Whose number counts?** That differs per question, so decide it once and write it down:
  - In danger, the lowest (`crewFavor`): one hated person draws fire on all.
  - For hiring somebody of that group, the highest (`canRecruit`).
  - For going into a town, each their own (`settleEntry`): who isn't welcome stays aboard, and the ship can only not dock when nobody is welcome.
- `factionTable` picks the table for a meeting: friendly at 0 or more, hostile below.
- Fixed steps open things: joining the group, its own helpers, a gift. The sheet shows what's closed and the number it needs.
- There's a way back: below zero, somebody can pay a price per missing point and is at 0 again.

**To copy it:** take the object on the sheet and one function per question that answers `{ ok, why }`. Replace the steps.

**Watch out:**
- A character who joins later has other numbers than the rest. Keep the group's own sum if they should get it too (`favorPatch` in `docs/worlds/astroprisma/banner.js`).
- Someone who is turned away must still be able to pay. Put that button where they're turned away, not only inside the town.

**Example tutorial:** (1) Open your sheet and find the list of groups. Every number starts at 0. (2) On the voyage, take a result that makes the harbour people angry.
Everyone aboard gets the same minus. (3) Fly to one of their towns. The page says who isn't welcome there, and why. (4) Look for the button that pays it off: it
names the price. Press it, and your number is 0 again. (5) Do them favors instead, and watch your sheet: from a certain number on you can join them.

**Tests:** `tests/test_ap_banner.mjs`, `tests/test_ap_expansions.mjs` (`settleEntry`), `tests/test_ap_wire.mjs` (`dockWhy`)

## Seeing the party
**What it does:** Players see each other's characters without the secrets. The DM sees everyone on one page and can hurt, heal or rest several at once.

**Take it when:** more than one person plays. **Skip it when:** solo games.

**Where:**
- `docs/worlds/dnd/characters/fellow.js` (`partyOf`, `partyBox`, `together`, `fellowPage`, `theirEntry`, `turn`, `castAt`, `SKIP`)
- `docs/js/story/party.js` (`crew`, `toSeveral`, `partyView`): the DM's page. In the shared folder, but it's D&D's
- `docs/js/shared/savedrules.js` (`openChar`, `partiesOf`): what leaves the server
- `docs/worlds/astroprisma/crew.js` (`copyOf`, `save`): a copy for the crew
- `docs/worlds/teensinspace/store.js` (`crewOf`, `saveChar`): the same idea
- `docs/worlds/cthulhu/sheet.js` (`save`, `copyId`) with `docs/worlds/cthulhu/table.js` (`party`): the whole sheet as a copy

**How it works:**
- **D&D:** the server cuts the character before sending it: no HP numbers, money, backstory, notes or private items. It only does so while the DM shows the party.
- **"What can I do on my turn?"** `turn` answers it for any character: `{ action: [], bonus: [], reaction: [] }`, each a list of `{ n, note, d, spell }`. An ability goes where
  its text says it's used, so one can be in two lists. A spell goes by its casting time (`castAt`); slower ones get a heading of their own. Under it stands everything
  else. Take it when beginners ask this every round. The words are read with patterns and a list of exceptions; in a new game, put `when: 'action'` in the data.
- `together` is one table of who is good at what.
- `toSeveral` applies one change to all ticked characters, with one Undo.
- **Other games:** saving a character also writes a copy as a shared item, with `see` set to the people of that campaign. Others read the copy.

**To copy it:** a new game takes the copy way; it needs no change on the server. Clean the copy before saving it.

**Watch out:**
- Hiding on the page isn't hiding. What a player may not see must not be in the copy. Cthulhu's `save` copies the whole sheet, backstory and notes too, to everyone in
  the campaign. Don't copy that part if your players keep secrets.
- Take the copy away when the character leaves the campaign or is deleted.
- The copy is only as new as the last save by the owner's side.

**Example tutorial:** (1) As a player, open the party in the story and press the name of a friend's character. (2) Read "On their turn": what they can do as an action,
as a bonus action, and as a reaction. Press one to open its text. (3) Go back and open "What the party can do together". The best at each skill is marked, so you know
who should pick the lock. (4) As the DM, press "Damage to several" and fill in who got hurt. (5) Notice what your friend's page doesn't show: their health in numbers,
their money and their notes.

**Tests:** `tests/test_party.mjs`, `tests/test_heroes.mjs` (`fellow.js`), `tests/test_ap_crew.mjs`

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

**Example tutorial:** (1) Open the sheet of a character whose story is over and press "Hall of Legends…". (2) Say whether they fell or retired, where it was, and write
two lines about them. (3) Go to the Hall of Legends on the Players page. There they are, with your words, and gone from the list of characters in play. (4) Press "Add
someone from before" for a hero from an older game who never had a sheet here. (5) Changed your mind? "Bring them back" does it. Notice that the sheet was never lost.

**Tests:** `tests/test_party.mjs`, `tests/test_ap_crew.mjs`

## When the whole group dies
**What it does:** The last one falls, but the campaign goes on. What the group built loses some levels and passes to a successor: a new character who takes over its name with everyone.

**Take it when:** the group builds something bigger than itself: a guild, a faction, a ship. **Skip it when:** the characters are the story; then use the [Hall of legends](#hall-of-legends-and-ended-characters) and start anew.

**Where:** `docs/worlds/astroprisma/banner.js` (`catchUp`, `joinFavor`, `favKey`, `favorPatch`; the inner `fullDeath`, `syncFavor`, `heirWords`)

**How it works:**
- The group's own thing remembers who was aboard: `crew: ['a1', 'b2']`. When nobody of that list is alive any more, and at least one is dead, `fullDeath` runs.
- It drops three levels, never below 1. The results of the lost levels go, and what those had changed in the group's standing is undone.
- Places and treaties stay.
- A snapshot, `since`, says how much was done at that moment. Only what happens after it counts for climbing again, or the old deeds would give the levels back at once.
- `heir: { c: 14, of: 'Odda', dead: ['Pim'], favor: { guild: 3 }, from: 6 }` waits for the next character. They're made the usual way. On joining they take over the
  group's standing, once.
- Two marks stop a double gift: `favorIds` on the group and `bnFav` on the sheet. So it works whichever page is open first.
- The log tells all of it in words: what was lost, what stays, and what to do now.

**To copy it:** three parts: a list of who was aboard, a rule for what is lost, and a waiting inheritance with a mark that it was taken. For the thing itself, see [Own-faction campaign mode](maps-and-look.md#own-faction-campaign-mode).

**Watch out:**
- A deleted sheet isn't a death, but during a fight it can be a way to dodge one. Here it then counts as dead.
- Retiring everybody must not set it off.
- Old copies of a dead character can look alive. Look at the saved sheet.

**Example tutorial:** (1) Play a campaign in which your group has founded its own faction. (2) When the last character aboard dies, open the campaign's log. It says how
many levels the faction loses, and what stays. (3) Make a new character the usual way and let them join the same campaign. (4) Open their sheet. They already have the
faction's standing with the other groups, because they were its second in command. (5) Look at the map: your places are still yours. Notice that nobody had to start over.

**Tests:** `tests/test_ap_banner.mjs`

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

**Example tutorial:** (1) Your campaign is at level 3. Open your character in the builder and press level 5. A note says you can plan ahead, but play at 3. (2) Make the
choices for levels 4 and 5 already. (3) Open the sheet. It shows level 3, and says how far you've planned. (4) Weeks later the DM raises the campaign to 4. Open the
sheet again: level 4 is there, with what you chose. Notice that you did nothing for it, and that level 5 still waits.

**Tests:** `tests/test_party.mjs`

## Portraits and companions
**What it does:** Gives a character a face, and lets a group hire helpers.

**Take it when:** a picture helps the table. Helpers: only if the rules have them. **Skip it when:** art would have to come from someone else.

**Where:**
- `docs/worlds/dnd/characters/sheet.js` (`miniPage`) and `docs/worlds/dnd/characters/rules.js` (`miniText`)
- `docs/worlds/dnd/characters/fellow.js` (`face`)
- `docs/worlds/cthulhu/sheet.js` (`fromBook`): a ready-made person brings their picture from the private pack; your own ones have none
- `docs/worlds/astroprisma/voyage.js` (`voyageView`; the inner `catchUp`, `upkeepFee`, `rollNpc`) and `docs/worlds/astroprisma/crew.js` (`canRecruit`): hired crew and contacts

**How it works:**
- **D&D:** a form asks for body, hair, clothes, pose and colours. `miniText` makes one plain description for drawing a mini. Until then the player picks an existing mini as a stand-in, and that's the portrait.
- **Helpers:** they're on the ship they serve on, not on a character: `crew: [{ id, name, role, hp, hired, pay, at }]`. Pay comes off the sheet of whoever hired them. A limit counts everyone aboard.
- Each turn on the map, the payer's own page takes the wages from their sheet, also for turns they missed. Who can't be paid leaves, and helpers at 0 health die. The
  log says both.
- `canRecruit` gives `{ ok, why }`: helpers of a faction ask for a certain standing with it, see [Standing with groups](#standing-with-groups).
- **Contacts:** people the group met: `{ name, loc, data, aff }`. `aff` is three boxes that you tick by hand as they get to like you; with three, they can join. A
  contact added by a player is a note until whoever runs the game keeps it.
- **A person at a press:** `rollNpc` rolls trade, mood, looks and wishes on a few tables and shows a card. Keep it as a contact, or roll another.
- D&D has no companions on the character. Helpers there are creatures or people of the campaign.

**To copy it:** store only the picture's id on the character, never the picture. Put helpers on what the group shares, so they stay when a player leaves.

**Watch out:** descriptions leave weapons out: they garble at mini size.

**Example tutorial:** (1) On a voyage, find the list of connections and press "Roll an NPC". A card says who they are, how they feel and what they want. (2) Press "Keep as
a connection" and write where you met them. (3) Each time they get to like you more, tick one of the three boxes. (4) With three ticks a button appears: "Join the
crew". (5) For hired help you pay every turn of the map. Look at your sheet after flying on: the wage is gone from it. Notice that nobody works for nothing: if you
can't pay, they leave.

**Tests:** `tests/test_ap_shop.mjs` (who can be hired)

## A hired team with loyalty
**What it does:** One character has a small team. Each member has a name, health and a loyalty number that goes up and down with how they're treated. Give a risky order, and a die decides whether they do it.

**Take it when:** helpers belong to one character and have a mind of their own. **Skip it when:** helpers serve the whole group for a wage (see [Portraits and companions](#portraits-and-companions)), or always obey.

**Where:**
- `docs/worlds/cyberpunkred/abil.js` (`hire`, `member`, `loyaltySave`)
- `docs/worlds/cyberpunkred/role.js` (`panel`, `PLAY`): the list and its buttons
- `docs/worlds/cyberpunkred/fight.js` (`view`): the team in the window that adds fighters

**How it works:**
- A member on the character: `{ id: 'm1', kind: 'night-watch', row: 4, name: 'Bram', cover: 'cook', loyal: 5, lost: 0 }`. `kind` points at a person in the pack, `row` at one of six
  sets of numbers for that kind, so two watchmen differ. `lost` is missing health.
- `member(m)` works out everything else: health, stats, skills. It gives `null` when the pack hasn't got the kind, so the page can leave it out.
- `hire` rolls the row and the first loyalty. How many somebody may have comes from their rank.
- An order: `loyaltySave` rolls a die that has to stay under the loyalty. The result goes to the table's log, and a window says what it means.
- Loyalty changes by pressing what happened, in two lists from the pack: things that win it, things that cost it. So nobody has to look up a number.
- Losing somebody asks for a price and sends a new one, who starts with a loyalty of 1.
- In a fight, the team stands under the crew and can be ticked in.

**To copy it:** take the small line on the character and `member`. Replace the kinds, the die and the two lists.

**Watch out:**
- Show the loyalty number to the player only if your game does. In some, not knowing is the fun.
- Loyalty above the top may be fine for one evening. Somebody has to press "the session is over" to bring it back.

**Example tutorial:** (1) Open the sheet of a character with a team, at the tab of the class ability. (2) Hire someone from the list and give them a name: Bram. (3) Press
"Give an order". A die is rolled, and a window says whether Bram does it. (4) Press "Loyalty…" and choose what happened, for example that you paid a bonus. His
number goes up. (5) Give an order again. Notice that the higher his loyalty, the more rolls are good enough.

**Tests:** none of its own for the loyalty roll. `loyaltySave` takes its random function as an argument, so it's easy to write one.

## Tables read by dice faces
**What it does:** Finds the row of a table that goes by the pattern of the dice (three the same, a pair, a run) instead of the total.

**Take it when:** your game has such tables. **Skip it when:** tables go by total.

**Where:** `docs/worlds/astroprisma/faces.js` (`facesRow`, `byFaces`, `facesIn`)

**How it works:** `byFaces` says whether a table is of this kind, from its rows (`555`, `pair`, `run`). `facesIn` reads the faces someone typed in. `facesRow` gives the row for three dice, or -1 when none fits.

**To copy it:** a small file without imports. It only knows three six-sided dice; change it for others.

**Watch out:** order matters: look for three the same before a pair.

**Example tutorial:** (1) Open the page of a table whose rows say "pair" or "run" instead of numbers. (2) Press the button that rolls. You see three dice, and the row
that belongs to them is marked. (3) Rolling real dice? Type the three faces, such as 344, and you get the row for a pair. (4) Type 256. Nothing fits, and the page
says so. Notice that the dice aren't added up: 1, 2, 3 is a run, however low it is.

**Tests:** `tests/test_ap_expansions.mjs`

Ideas that aren't built yet: [ideas.md](ideas.md).

## Pilot and mech builder (Lancer)

**What it does:** Eight step tabs for a pilot, a bay with several mechs whose mounts are drawn as slots, level up with one change allowed per level, and a play sheet that rolls and walks through what happens when a mech breaks.
**Take it when:** a character owns a machine with its own numbers, slots and points. **Skip it when:** the vehicle belongs to the group: take Vehicle builder.
**Where:** `docs/worlds/lancer/calc.js` (`mechStats`, `pilotStats`, `canTake`, `problems`, `fill`, `levelUp`), `docs/worlds/lancer/maker.js` (`view`), `docs/worlds/lancer/pilotbay.js` (`bay`), `docs/worlds/lancer/sheet.js` (`view`), `docs/worlds/lancer/pilotplay.js` (`hurt`, `addHeat`, `crisis`, `stabilize`, `fullRepair`), `docs/worlds/lancer/pilotroll.js` (`attackWindow`, `crisisWindow`), `docs/worlds/lancer/pilotbits.js` (`save`, `checkWindow`), `docs/worlds/lancer/pilotbond.js` (`bondHtml`)

**How it works:**
- `calc.js` has no page in it: numbers, what may be taken and why not, in words. The same functions serve the builder, the sheet and the fight board.
- `pilotplay.js` does the procedures: each takes a pilot and gives back the new one and what to say. The windows only ask for dice and save after every step.
- A roll that isn't finished stays on the sheet (`due`), so closing the page in the middle loses nothing.
- "Fill in the rest" always gives something legal. Nothing blocks: what's open is counted on its tab.

**To copy it:** the split in three (sums, procedures, windows) and `due`. Write the sums from your book.
**Watch out:** permanent bonuses are read from the entries' wording. Better: give them a field of their own in the pack from the start.

**Example tutorial:** (1) Open "Your pilot" and press "A new pilot". (2) Press "Make a whole pilot for me". (3) Open the step for the mech and change one weapon. Watch what the numbers beside it do. (4) Open the sheet and press the weapon to roll. (5) Press "Take damage", put in 5, and see the bar.

**Tests:** `tests/test_ln_pilot.mjs`.

## Talents that apply themselves (Lancer)

**What it does:** Works a pilot's talents into their own rolls and numbers. What the sheet knows is ticked already; what only the table knows (is the target prone?) is a tick with the question in plain words.
**Take it when:** abilities give many small conditional bonuses that people forget. **Skip it when:** a character has two or three of them: text is enough.
**Where:** `docs/worlds/lancer/pilottalent.js` (`rows`, `damageOf`, `madeRoll`, `offers`, `use`, `turnStart`, `sceneEnd`, `repaired`), `docs/worlds/lancer/pilottalentui.js` (`tickRows`, `offerRows`, `stateHtml`, `talentHtml`), the sums in `docs/worlds/lancer/calc.js` (`autos`)

**How it works:**
- What each talent does is data on the talent (`auto`, in the private pack): a list of effects per rank. The code only knows kinds: changes a roll, something to use, a die that goes up, a state, a choice, a note.
- A higher rank with the same effect `id` goes over the lower one, naming only what changes.
- Everything used is one flat list on the pilot. "Start your turn", "The scene is over" and the full repair each empty their own part.
- Every bonus says which talent it's from and can be unticked for this roll. Undo puts the counters back too.
- A rule about the whole roll (Lancer halves bonus damage against several targets) is one tick for the roll, not one per talent; the roll marks which part is bonus (`fewer` in `pilotplay.js`).

**To copy it:** write the list of effects first and sort it: always on, on a roll, limited use, only text. Then build only the kinds you found.
**Watch out:** never read effects from the wording: a reworded sentence changes the sums. Never tick what the sheet can't know. Effects on somebody else's character stay words.

**Example tutorial:** (1) Give your pilot a talent. (2) Open an attack: its bonus is ticked, with the talent's name. (3) Untick it and look at the sum. (4) Roll, then press Undo: the use is back. (5) Press "Start your turn": what works once a round is ready again.

**Tests:** `tests/test_ln_pilot.mjs`.
