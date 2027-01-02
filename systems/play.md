# Play: dice, checks, fights and the live table

What happens at the table: rolling, showing rolls, building and running fights, and keeping everyone's screen up to date.
A game may not import another game's files (`docs/worlds/README.md`). Copy what you need into your own `docs/worlds/<id>/`. Only `docs/js/` is shared.
"GM" here means whoever runs the game: a DM, a Keeper, or the captain in a game without a game master.

## Which one to take

| I need | Take |
|---|---|
| Add up dice text like "2d6+3" | Dice text roller |
| A d100 skill check, a roll against an opponent, or dice that explode | Check engines |
| Tests that know what the dice show, or players who roll real dice | Testable dice and "I roll my own dice" |
| Buttons on a sheet that roll with everything filled in | Roll buttons and the roll window |
| Everyone sees each other's rolls | Roll log for the table |
| Yes/no questions, a chat bar, dice on every page | Oracle and dice dock |
| A whole page for playing alone, and tables that lead to the next table | Solo page and table chains |
| Prepared fights with "how hard, how long" | Fight builder with difficulty and time |
| A GM runs a fight, players see "hurt", never numbers | Turn tracker with a GM |
| Players ask, the GM says yes | Player requests the GM approves |
| A small turn list, up in an hour | Small turn tracker |
| No GM, or the site plays the enemies | Automated fight engine |
| Ships that spend a handful of dice on their parts | Ship battle with a pool of dice (in Automated fight engine) |
| A GM fight with weapon modes, cover, ammunition and wearing armor | Cyberpunk RED: a fight as data (in Automated fight engine) |
| Getting hurt without counting health | Harm without hit points |
| Points for failing, spent on a later roll | Points you earn by failing |
| Several people press buttons on one shared thing | Shared state with one writer (acts) |
| Costs, loot and points end up on the right sheet | Rewards, costs and the sheet |
| A table row that leads to another table, a fight or a gift | Roll tables that do things |
| "Who do we run into here, at this hour?" | Random encounters by hour and district |
| A game of chance that costs something to play | Gambling with a stake |
| Countdown clocks and "everyone rolls" | Gauges and group rolls |
| Changes show up within seconds, and "your turn" on any page | Live updates and turn alerts |
| "Last time..." written from what happened | Session write-up |
| One player goes down floor by floor and can't see what's below | A dungeon in first person, floor by floor |
| A GM fight for a grid game with heat, structure and enemies made from parts | Fight board in two items (Lancer) |
| Fleets that close in over range bands | Fleet battle board (Lancer) |
| Yes or no, two words for an idea, and a mission mixed from old ones | Solo page with a diary (Lancer) |

## Dice text roller

**What it does:** Turns "2d6+3" into a total and the separate dice.
**Take it when:** any game with damage, healing or table dice. **Skip it when:** the game only ever rolls one fixed check.
**Where:**
- `docs/worlds/astroprisma/dice.js` (`roll`, `die`, `fits`, `rowFor`, `onTable`): several terms, minus, tens-and-units dice (d66). Returns `{ total, dice, text }`.
- `docs/worlds/astroprisma/oracle.js` (`parseDice`, `rollDice`): checks what a person typed first, with a limit on dice and sides.
- `docs/worlds/cthulhu/dice.js` (`roll`, `cleanDice`, `isDice`, `damage`): also `max: true`, where every die shows its highest.
- `docs/worlds/dnd/characters/live.js` (`roll`): one line, only gives the number.
- `docs/worlds/dnd/combat/rollparse.js` (`count`): "2d4+1", "3" or "three" as an amount, never below 1.

**How it works:**
- Clean the text (lower case, no spaces, real minus sign), split it into signed parts, roll each part, add up.
- Return the dice as well as the total: `{ total: 9, dice: [2, 4], text: '2d6+3: 2 + 4 +3 = 9' }`. The log and the pictures of dice need them.
- `fits` tells if a table row holds a number: "3", "1-2", "96-00", "10+".

**Which version:** the Astroprisma pair is the best start. Take `max` from Cthulhu if a great hit does full damage.
**To copy it:** `docs/worlds/astroprisma/dice.js` has no imports, so it copies as one file. Change the storage names that start with `ap.`.
**Watch out:**
- `roll` skips parts it doesn't understand. Put `parseDice` in front of anything a person types, or anything that comes in from another page (99999d6 would hang it).
- In a range, "00" means 100. The three table readers in this repo each handle that themselves.

**Example tutorial:** (1) Open the bar "Ask the Oracle" at the bottom of a page and choose "Dice". (2) Type `2d6+1` in the box: two dice with
six sides, and 1 more. (3) Press "Roll". (4) Read the answer: the total, and beside it what each die showed. With a 2 and a 4 the total is 7.
(5) Now type something silly, like "bananas", and press "Roll". Nothing is rolled: the site only rolls dice text it can read.

**Tests:** `tests/test_ap_dock.mjs`, `tests/test_rolls.mjs`

## Check engines

**What it does:** Decides whether a roll succeeds, and how well.
**Where:**

| Kind of check | Where | Gives back |
|---|---|---|
| Percentile, with bonus and penalty dice and levels of success | `docs/worlds/cthulhu/dice.js` (`check`, `level`, `luckFor`, `improve`) | `{ n, all, need, level, ok, text }` |
| Two-sided: my die + my stat against their die + their stat | `docs/worlds/astroprisma/dice.js` (`challenge`) and `docs/worlds/astroprisma/oracle.js` (`challengeOf`) | `{ a, b, mine, theirs, win }` |
| Several dice together that explode | `docs/worlds/teensinspace/rules.js` (`rollDice`, `hit`, `statOf`, `extras`) | `{ dice: [{ rolls, sum }], total }` |
| One d20 plus a bonus | `docs/worlds/dnd/characters/live.js` (`d20`) | a number; the caller adds the bonus |
| One d20 against a target, with advantage and natural 20 and 1, in a few lines | `docs/worlds/dnd/tutorial/practice.js` (`test`) | `{ all, d, total, crit, ok }` |
| One d10 plus bonuses and luck, where the top number rolls on | `docs/worlds/cyberpunkred/rules.js` (`check`) | `{ die, extra, crit, total, dv, ok, by }` |

**How it works:**
- Percentile: one units die, one or more tens dice. A bonus keeps the lowest result, a penalty the highest. Two zeroes read as 100. The difficulty divides the number needed; the level of success still goes by the full skill.
- `luckFor` says how many points would turn a failure into a success, or 0 when they can't.
- Two-sided: `tie` decides who wins a draw: `'fail'` (the roller loses), `'player'`, or `'again'` (roll again).
- Exploding: a die on its highest rolls again. With a target it stops as soon as the target is reached. A die can also count as half, or always as 1.
- How well it went comes out of the pack (bands with `from`, `to` and a text), not out of the code.
- d20: `test({ mod: 3, dc: 12, adv: 1, attack: true }, rnd)`. The natural 20 and 1 only decide by themselves for an attack.
- d10: a 10 adds another die, a 1 takes one off, both only once. The total has to beat the target: a tie fails. `dv: null` gives only a total.

**To copy it:** take the one function and `die`. `check`, `challenge` and `rollDice` don't touch the page or saved things. `hit` and `statOf` read the game's data (`TS`).
**Watch out:**
- Say what a tie does in one place. In Astroprisma it's a house rule, and an enemy's roll uses the other value.
- Exploding dice need a stop (`rollDice` has a guard of 200 rounds).
- No game uses a pool that counts successes yet ("roll 6 dice, count the 5s"). The starter `systems/starters/dice.js` has one (`pool`), and the main checks above without any game in them.

**Example tutorial:** (1) Open an investigator's sheet, one with a skill "Climb" at 50. (2) Leave the switches on "Regular" and "Straight". (3) Press
"Climb". The site rolls 1 to 100: 50 or lower is a success, so low is good. (4) Read the result. It says what you rolled, what you needed and how well
it went. (5) Set the switch to "Hard" and press "Climb" again. Now you need 25 or lower: the same skill, half the number.

**Tests:** `tests/test_teensinspace.mjs`, `tests/test_ap_dock.mjs`. Percentile: `tests/test_cthulhu.mjs`.

## Testable dice and "I roll my own dice"

**What it does:** Every roll goes through one function, so a test can say what the dice show, and a player with real dice can type the numbers in.
**Take it when:** always for the first half. The second half for tables that like real dice.
**Where:**
- `docs/worlds/astroprisma/dice.js` (`die`, `ownDice`, `queueDice`, `diceLeft`, `clearDice`, `randomSince`, `onDice`, `_resetDice`)
- `docs/worlds/astroprisma/fight.js` (`_dice`): fixed dice for the whole fight engine
- `docs/worlds/dnd/combat/tracker.js` (`begin`): takes `rnd` and `now` as options
- `docs/worlds/cyberpunkred/fightrules.js` (`play`, `withDice`, `told`): typed dice in a fight

**How it works:**
- Pure functions take the die as their last option, with a real one as default: `check(50, { rng: n => 4 })`.
- Tests hand in a fixed row: `const seq = a => { let i = 0; return () => a[i++ % a.length]; };`
- Own dice: typed numbers wait in a queue on this device. Each die takes the first number that fits it; one that's too big waits for a bigger die. When none are left the site rolls, and says so.
- `onDice` tells the page when the queue changes.
- Another way (Cyberpunk RED): a typed die is turned back into a number from 0 to 1 that gives exactly that die, `(5 - .5) / 10` for a 5 on a d10.
  Typed and rolled dice then go through the same code.

**To copy it:** decide on day one that nothing calls `Math.random` except your own `die`.
**Watch out:**
- **Two conventions in this repo.** Astroprisma and Cthulhu hand over a die: `n => 1..n`. Teens in Space, Cyberpunk RED, `docs/worlds/dnd/combat/rollparse.js` and `docs/worlds/dnd/rules/look.js` hand over `Math.random`: 0 up to 1. Mix them up and you get wrong numbers, not an error. New games: use `n => 1..n`.
- Own dice only work on the device where the roll is made. In a fight run by someone else, the runner's device rolls.
- The time is a kind of randomness too: hand in `now`, as the tracker does.

**Example tutorial:** (1) Take two real six-sided dice. (2) Open the bar "Ask the Oracle", choose "Dice" and tick "I roll my own dice". (3) Throw
your dice. Say they show 5 and 2. (4) Type `5 2` in the box "My dice" and press "Use". (5) Type `2d6` in the roll box and press "Roll". The answer is
7: your own dice, not the site's. (6) Roll once more without typing anything first. Your numbers are used up, so now the site rolls.

**Tests:** `tests/test_ap_dock.mjs`, `tests/test_tracker.mjs`

## Roll buttons and the roll window

**What it does:** Press a skill on your sheet: the roll is made with your numbers, and the follow-up choices appear beside the result.
**Where:**
- `docs/worlds/cthulhu/sheet.js`: one click, result on the sheet. Difficulty and bonus dice are switches above the skills.
- `docs/worlds/teensinspace/dice.js` (`rollWindow`, `tray`): a window for rolls with many choices, and loose dice for the GM
- `docs/worlds/cyberpunkred/dice.js` (`rollWindow`, `tray`): a window that lists every reason for the number, for a check or an attack
- `docs/worlds/astroprisma/oracle.js`: the check form in the dock, which reads the stat off the sheet.

**How it works:**
- One click: `rollFor(name, value)` rolls, keeps it as the last result, ticks the skill for improvement, and tells the table. The result then offers "push", or points to spend.
- Window: a small state object (`mode`, `stat`, ticked bonuses, tokens spent). Any change that affects the dice throws the old roll away. Nothing is saved until "Keep this result", which calls `done({ at, heat, said, mode, ok })` once.
- The sheet saves in `done`, so the window knows nothing about saving.
- A bonus marked `alone` switches off the others of its kind when it's ticked.
- Window with reasons (Cyberpunk RED): the sheet hands over what always counts (`why`) and what counts only sometimes (`maybe`, ticks for "when it
  fits"). Points are set before the roll. The target may stay open, and then only the total shows. After a hit the same window rolls the damage.
  Every roll is told to the table at once, calls `done(r)`, and can be made again.

**Which version:** one click when a roll has at most two or three switches. The first window when players pick extra dice, spend tokens after the roll,
or attack and defend differ. The one with reasons when gear, wounds and situations all change the number, and people ask "why is it 12?".
**To copy it:** the window needs `ask` from `docs/js/shared/ui.js` and your own stat functions. The modes, tokens and ship dice are that game's own.
**Watch out:**
- Guard "keep" against a double press (`kept`), or the cost is paid twice.
- Paid rerolls: keep what was paid when the roll is thrown away.
- Offer only the bonuses that can apply to this stat (`extras` in `docs/worlds/teensinspace/rules.js`).

**Example tutorial:** (1) Open an investigator's sheet and find "Listen". (2) Choose "Bonus die" above the skills, because it's quiet in the house.
(3) Press "Listen". The result appears on the sheet at once, with both rolls: the lower one counts. (4) If it failed, press "Push the roll" to try
once more. Say first what goes wrong if this fails too. (5) Notice that you typed no numbers: the button took the skill from the sheet. If the
investigator is in a campaign, the others can read the roll there.

**Tests:** `tests/test_teensinspace.mjs` tests the sums, not the window.

## Roll log for the table

**What it does:** Everyone in the campaign sees the latest rolls, with who made them.
**Where:**
- `docs/worlds/cthulhu/table.js` (`say`): one saved item per person per campaign with their last 25 rolls
- `docs/worlds/teensinspace/store.js` (`tellRoll`): one saved item per roll; you keep your newest 12
- `docs/worlds/cyberpunkred/store.js` (`tellRoll`, `rollsOf`): one saved item per roll; you keep your newest 30, and `sh: 'none'` keeps one to yourself
- `docs/worlds/astroprisma/oracle.js` (`overflow`): one item per question or roll, your newest 150, each public or private.

**How it works:**
- A saved thing of kind `a`: `{ g: 'mygame', t: 'roll', v: '<campaign>', name: 'Ann', said: 'Climb: 34, success', at: 1700000000000 }`.
- `see` lists who gets it: the GM and the players. A private one has `see: 'none'` and never leaves for the others.
- Everyone writes only their own items, so two people rolling at once never clash. The page puts all of them together, sorted by `at`.
- Each person clears away their own old ones.
- Which campaign? Cthulhu's `say` takes the one it's given, or else the last one opened on this device. Without any, the roll isn't written down.

**Hidden or public:** Astroprisma has a public/private switch per roll, remembered on the device. Cthulhu and Teens in Space show every logged roll. A Teens in Space GM's loose dice (`tray`) aren't logged at all. D&D has no roll log: the site shows only initiative, and the GM's roll tables stay with the GM.
**To copy it:** one item per person is the least to store. One per roll is better if a roll can be deleted, made private or put in the journal.
**Watch out:**
- Hide by not sending (`see`), never by leaving it off the page. What is sent can be read.
- When people join the campaign, `see` of the older items doesn't change by itself (`settle` in `docs/worlds/teensinspace/store.js` does it for that game).
- Rolls are made in the player's own browser. It's a friends' table, not proof against cheating.

**Example tutorial:** (1) Open your campaign, "The mill on Tern Hill", on one screen. Ask a friend in the same campaign to open it too. (2) Find
"Rolls" on the campaign page. (3) Type `50` and press "Roll": that's a roll of 1 to 100 where you need 50 or lower. (4) Wait a few seconds. Your friend
now sees your name and what you rolled. (5) Let your friend press a skill on their own sheet. That roll joins the same list, so nobody has to ask
"what did you get?".

**Tests:** `tests/test_ap_dock.mjs`

## Oracle and dice dock

**What it does:** A bar at the bottom of every page of the game. Ask a yes/no or open question, roll dice, make a check, and read what the others asked, like a chat.
**Take it when:** solo or GM-less games, or any game that wants dice within reach everywhere. **Skip it when:** rolls only come from sheets.
**Where:** `docs/worlds/astroprisma/oracle.js` (`mountDock`, `openDock`, `closeDock`, `oracleTables`, `wordsOf`, `journalText`, `tapGuard`, `safeColor`, `dockColor`), styles in `docs/worlds/astroprisma/ap-dock.css`

**How it works:**
- The dock sits on `document.body`, outside the page, so turning a page doesn't redraw it. It goes away when the address leaves the game.
- Oracle answers are ordinary tables in the pack (`group: 'oracle'`). A new Oracle is data, not code.
- An answer: `{ k: 'oracle', q: 'Is the door locked?', table, roll, name, steps, color, by, at }`. Dice are `k: 'dice'`, checks `k: 'chal'`.
- Each player picks a colour, and which of their characters asks. An unread number shows on the closed bar.
- "Add to journal" turns an answer into a journal line.
- Without a campaign it works alone: the log stays on the device.
- Other pages open it with `openDock('dice')` or the window event `ap:dock`.

**To copy it:** the file and its styles, the dice file, your own "which campaign am I in" (`currentVoyage` in `docs/worlds/astroprisma/table.js`) and "who may see it". Leave out the cards and the feelings tables.
**Watch out:**
- Give the page room at the bottom (`--apd-h`), or the dock covers the last lines.
- A double tap asks twice: `tapGuard` waits until the first is saved.
- A colour comes from someone else's saved item and goes into the page's style: only let `#rrggbb` through (`safeColor`).
- On a page about one campaign the dock must ask there and nowhere else.
- Redraw the log only when it changed, and keep the scroll place, or reading back is impossible.

**Example tutorial:** (1) Open any page of the game. At the bottom is a bar, "Ask the Oracle". Press it. (2) Stay on "Oracle" and type a question you
can answer with yes or no: "Is the cellar door locked?" (3) Choose "Private" if the others shouldn't read it. (4) Press "Ask". Your question and the
answer stand there like a chat. (5) Go to another page. The bar is still there, with your questions in it, so you never lose your place.

**Tests:** `tests/test_ap_dock.mjs`

## Solo page and table chains (Cyberpunk RED)

**What it does:** One page for a night without a game master: a yes/no question with odds, words for an open question, morale, a clock made of dice, tables that lead on to the next one (a date, a gun, a headline), and every other list with a roll button. What the dice say is kept as notes on the device.
**Take it when:** a book has rules for playing alone, or many random tables. **Skip it when:** the game has one oracle table: the dock above is enough.
**Where:** `docs/worlds/cyberpunkred/solo.js` (`rollRow`, `rollAcross`, `onward`, `said`, `tick`, `gunNext`, `view`), `docs/worlds/cyberpunkred/solo.css`.

**How it works:**
- Everything is a table in the pack. A row that links to another table (`[[t:some-table]]`) is the way on: `onward(table, row)` gives the next ones, and the page offers "Roll on" and "Roll all the rest".
- `rollAcross` is for tables whose rows are the odds: you pick a row ("likely"), the site rolls once, and the column the number lands in is the
  answer. `said(row)` leaves out the cells that are only the dice.
- A clock is a number of d6: roll them all, take away every 1, at none it happens (`tick`).
- Answers stay on the page while something else is rolled: keep them in state, because the page redraws itself.

**Watch out:** test that every table with dice covers each roll exactly once. A few books leave gaps or use odds and evens.

**Example tutorial:** (1) Open "Solo play". Under "A question with yes or no" type "Is the guard asleep?" and pick how likely a yes is. (2) Press
"Ask" and read the answer. (3) Under "A clock" type "The guard's friends come back", put in 4 dice and press "Start it". (4) After each thing you do,
press "Roll the clock". Every die that shows 1 is gone. When none are left, it happens now. (5) Look at "Your notes": your question is written there
with its answer.

**Tests:** `tests/test_cpr_solo.mjs`.

## Fight builder with difficulty and time

**What it does:** The GM prepares a fight: search creatures, say how many, and see total health, how hard it is, and how many minutes a round takes.
**Take it when:** a GM prepares fights. **Skip it when:** fights come out of tables (see Roll tables that do things).
**Where:**
- `docs/worlds/dnd/combat/fights.js` (`editFight`, `fightsBox`, `foe`, `sums`, `hard`, `tablePace`, `showStats`, `TURN`)
- `docs/worlds/astroprisma/fight.js` (`fightPicker`, `scaling`): a small picker, with "make up your own enemy", and an option that scales a running fight to the number of players
- `docs/worlds/astroprisma/voyage.js`: fights the GM planned ahead, kept in the GM's secret item

**How it works:**
- Saved on a story bubble: `fights: [{ name: 'At the mill', note: 'They flee at half', party: 0, done: false, foes: [{ ref: 'mud-rat', name: '', n: 4, hp: 0, ac: 0, cr: '' }] }]`.
- 0 or empty means "use the creature's own number", so a correction in the creature list counts everywhere. Only what the GM changed is saved.
- A foe without `ref` is made up on the spot.
- Time: minutes per enemy and per player turn (`TURN`). Once fights were really run, `tablePace` shows this table's own pace beside it.
- Difficulty: each creature's points against a budget per character level, in words.
- Fights are among the fields that never go to players.

**To copy it:** `sums` and the shape work for any game. Replace `hard` and its two number lists with your game's own rule, or leave difficulty out. The search uses D&D's creature lists.
**Watch out:**
- Enter in the search box adds the first hit. It must not save half a fight.
- Say so when a creature's health isn't known, instead of adding 0 (`noHp`).

**Example tutorial:** (1) Open a place in your campaign, "The old mill", and press "Add a fight". (2) Name it "Rats in the flour". (3) Search for a
creature and press its name. Raise the number to 4. (4) Read the line with the sums: how much health they have together, how many minutes a round
takes, and how hard it is for your party. (5) Add two more and look again: the fight gets longer and harder before anybody has played it. (6) Press
"Save the fight". Players can't see it.

**Tests:** `tests/test_fights.mjs`

## Turn tracker with a GM

**What it does:** Turn order, rounds, health, conditions and a clock. The GM sees numbers. Players see the order, whose turn it is, and "fine, hurt, badly hurt, down".
**Take it when:** a GM runs fights and enemy health is secret. **Skip it when:** nobody knows more than the others, or the site should play the enemies.
**Where:**
- `docs/worlds/dnd/combat/tracker.js` (`begin`, `next`, `back`, `place`, `sorted`, `harm`, `pace`, `hear`, `startFight`, `trackerView`, `runningIn`)
- `docs/js/shared/savedrules.js` (`looks`, `viewFor`): what players are sent

**How it works:**
- The running fight is an item of its own (kind `r`) that only the DM writes, so the prepared fight stays as it was: `{ name, from, on: true, round: 2, turn: 'idb', list: [{ id, t: 'foe', name, as: 'a shadow', hid: false, init: 14, mod: 2, hp: 20, kin: [{ d: 6, c: ['Slowed'] }, { d: 0 }] }] }`.
- A group is one line in the order with several creatures (`kin`). `d` is health *lost*. `apart` gives each its own turn.
- Damage goes to the ones that are picked, with half, heal and temporary health. Every change has an Undo.
- Characters' health is not copied into the fight. It's read from their live sheet, which the player and the DM can both change.
- Initiative: players roll on their own device, and `hear` puts it in. Those who are down, or haven't rolled, are skipped.
- What players get is made on the server's side of the rules: other names (`as`), no numbers, no notes, no hidden creatures. During a hidden creature's turn it looks as if the one before is still busy.
- The clock measures turns. The pace is saved on the prepared fight at the end.
- "End the fight" first shows how many rounds it took, the time per turn, the points for what was beaten and each character's share. A tick marks the
  prepared fight as over.
- The owner chose that the DM's tracker lives inside the story bubble's board. Players have a page of their own.

**Ally or summon:** there's no side to choose. Add it as another creature in the order ("Add to the fight").
**To copy it:** the sums at the top of the file (down to `asked`) hardly need the page. Replace `mods` (the initiative bonus), `CONDITIONS` and the stat block.
**Watch out:**
- Kind `r` belongs to D&D: only the site's DM, or whoever runs that D&D campaign, can write it. Another game saves its fight under kind `a`, and **kind `a` goes out whole**. Put what only the GM may know in a second item with `see: 'none'` (Astroprisma's `gm<id>`), and only words like "hurt" in the shared one.
- A turn left open during a break spoils the clock: one turn counts for 20 minutes at most, and there's a pause.
- A redraw while the GM is typing a number loses it. `trackerView` keeps the typed number and the cursor.
- Allow one running fight per campaign.

**Example tutorial:** (1) Press "Start" beside your prepared fight "Rats in the flour", tick the characters, and press "Start the fight".
(2) If somebody hasn't rolled for their place in the order, press "Roll for who hasn't". (3) Press "Begin round 1". The first in the list has the turn.
(4) Pick one rat, type 3 and press "Damage". (5) Look on a player's screen: it says how badly the rat is hurt, never its number. (6) Press "Next
turn". If you were too quick, "Back" goes one turn back.

**Tests:** `tests/test_tracker.mjs` (its last part checks that no secret word reaches a player: copy that idea)

## Player requests the GM approves

**What it does:** In a fight a player presses "cast" or "use", or types anything. It waits as a question for the GM: yes, no, or an answer with a note. A yes also takes the slot or the item off the sheet.
**Take it when:** the GM wants the final say (the D&D owner's choice). **Skip it when:** rules are enough to decide: see Automated fight engine.
**Where:** `docs/worlds/dnd/characters/live.js` (`request`, `mustAsk`, `live`), `docs/worlds/dnd/combat/tracker.js` (`asked`)

**How it works:**
- The question sits in the player's own record: `ask: [{ id, k: 'item', n: '<item id>', v: '', say: 'use Smelling salts' }]`. At most 8 wait.
- The GM's page collects them from everyone in the fight, and shows who asks out of turn.
- The answer goes back to the same record: `told: [{ id, ok: true, say, why: 'roll first' }]`, the last 5.
- "End my turn" is a request too: `end: '<fight>:<round>:<who>'`. Because the round is in it, an old one can't end a later turn.
- A yes runs the same code as the player's own button, with a `sure` flag that skips the asking.
- Outside a fight nothing has to be asked.

**To copy it:** the shape of `ask` and `told`, and one function per kind of thing (`k`) that does it. Both sides write this record, so it needs a merge rule like `nowMerge` in `docs/js/shared/savedrules.js`.
**Watch out:**
- Check again at the moment of yes whether it can still be paid.
- Clear `ask`, `told` and `end` when the fight ends.

**Example tutorial:** (1) You're a player in a running fight. Find the box "What do you want to do?" (2) Type "swing from the lamp and kick the big
rat" and press "Ask the DM". Below it stands "Waiting for your DM". (3) On the DM's screen the question appears above the fight, with "Yes", "No" and
"Answer with a note". (4) The DM presses "Yes". You read the answer on your own page. (5) Changed your mind before the answer? Press "Take it back".

**Tests:** `tests/test_tracker.mjs`, `tests/test_live.mjs`

## Small turn tracker

**What it does:** A list in turn order with health, a wound state, "Next turn", hurt and heal, and adding people from the books. The GM sees the
enemies' numbers, players read "hurt" or "badly hurt".
**Take it when:** a new game needs something that works soon, or fights are short and rare. **Skip it when:** you want groups in one line, conditions,
a clock or undo: see Turn tracker with a GM.
**Where:** `docs/worlds/cthulhu/table.js` (`order`, `fromSheets`, `advance`, `settle`, `fighter`, `strike`, `declare`, `looks`, `hide`, `unhide`, `removeCase`)

**How it works:**
- Two saved things. In the campaign, for everybody:
  `fight: { on: true, round: 2, turn: 'k3', begun: true, done: ['k1'], list: [{ key: 'k3', ref: 'mud-rat', name: 'Rat 2', dex: 60, foe: true, gun: false, state: '', look: 'hurt' }] }`.
  In an item of the GM's own with `see: 'none'`: `{ t: 'foes', v: '<campaign>', hp: { k3: [4, 9, 40] } }` (health now, most health, fighting skill).
- `hide` takes the numbers out before saving, `unhide` puts them back on the GM's page. Every change goes through one helper that does both, so no
  button can forget it. `looks` makes the word: unhurt, hurt, badly hurt (half or less), down.
- Characters' health and state come from their sheets (`fromSheets`). The GM only changes the others.
- No initiative roll: `order` sorts by a stat, with a bonus for whoever has a gun ready. At a tie the better fighter goes first.
- The order may change during a round without anybody losing or doubling a turn. `done` holds who has acted. `advance` gives the turn to the next one
  who hasn't and is still up, and starts a new round when nobody is left. `settle` runs after every change of the list. Before anybody has acted, the
  quickest has the turn. Later the turn only moves when its holder is gone, and a newcomer who would have been earlier waits for the next round.
- `strike(f, n)` gives back a changed fighter: one blow of half their health is a major wound, more than all of it kills, and 0 is out cold, or dying
  with a major wound. A negative number heals. `declare` sets the state the GM says, when the story knows better.
- The damage box takes dice text as well as numbers.

**To copy it:** all of these are small and don't touch the page. Replace the stat in `order` and the wound rules in `strike`, and keep `advance`,
`settle`, `hide` and `unhide` as they are. Then one drawing function and a few click lines.
**Watch out:**
- The first version kept enemy health in the campaign item and only left it off the page. Whatever is in that item is sent to players. Don't go back.
- Ending the fight has to empty the secret item, and deleting the campaign has to remove it (`removeCase`).
- There's no undo and no "one turn back". A slip is put right with "Heal 1" or the list of states.

**Example tutorial:** (1) Open your campaign, go to its fight and press "Start a fight". Your players' characters are in the list. (2) Under "Add someone
from the books" choose a person, make it 2 and press "Add". They get numbers after their names. (3) Type `1D6` in the box beside the first one and
press "Hurt": the site rolls and takes it off. (4) Tick "gun ready" for somebody slow. They move up in the order. (5) Press "Next turn". On a player's
screen that enemy is only "hurt", without a number.

**Tests:** `tests/test_cthulhu.mjs`.

## Automated fight engine

**What it does:** The site plays the enemies: it rolls their moves, picks who they aim at, counts armour, shields and conditions, and keeps players to the actions they have. Fights on foot and between ships, with or without a GM.
**Take it when:** solo or GM-less games, or enemies with a fixed list of moves. **Skip it when:** a GM decides what enemies do. It's the biggest file in the area (1,900 lines).
**Where:** `docs/worlds/astroprisma/fight.js`, styles in `docs/worlds/astroprisma/ap-fight.css`. By part:
- Set up: `docs/worlds/astroprisma/fight.js` (`newFight`, `startFight`, `foeRows`, `fightChoices`, `fightContext`, `scaling`, `bannerFight`)
- Reading words: `docs/worlds/astroprisma/fight.js` (`effect`, `amount`, `calc`, `dieFits`, `droneAbilities`)
- Rules: `docs/worlds/astroprisma/fight.js` (`apply`, `fightAct`, `hurt`, `heal`, `enemyMove`, `actionsLeft`, `spaceOnly`, `armorOf`)
- Outcome: `docs/worlds/astroprisma/fight.js` (`units`, `state`, `fightResult`, `endFight`, `realFight`)
- Page: `docs/worlds/astroprisma/fight.js` (`fightPanel`, `fightEvents`, `fightPicker`, `turnOf`, `liveNumbers`, `dodgesWaiting`)

**How it works:**
- The fight is plain data on the campaign: `{ id, on: true, space: false, round, turn: 0, list: [...], pend: [...], bill: [...], log: [...], key }`. `list` holds everyone in turn order: `{ id, k: 'pc' | 'crew' | 'foe' | 'ship' | 'myship', ref, name, hp, max, armor, stats, st: { stun: 2 }, ally: true }`.
- Every button is a small act: `{ do: 'attack', by, tgt, dice: 'd6 + VIG' }`. `fightAct` checks it and `apply` does it on a copy. It gives back a new fight, or null when there's nothing to do. A refusal is written in the fight's log, with why.
- Enemy moves are pack data (`moves: [{ roll: '1-3', name, text }]`). `effect` reads damage, conditions, healing and "next turn" effects out of the text. New enemies need no code.
- What an enemy does first waits under "To apply" (`pend`), so a player can still dodge, or the table can skip it.
- An enemy aims at the next one after it in the turn order.
- Conditions count down at the start of their owner's turn, and end with the fight.
- Action economy: the engine counts main and side actions. The runner may allow one more; the log says so.
- Allies: a creature with `ally: true` fights on the players' side; the GM can switch it. Hired crew are lines without a sheet, run by the runner. Helpers a character deploys are kept on that character's own line.
- Extras worth copying: `wait` (look at who you face before anyone moves), one undo of "Next turn" kept in the fight (`undo`), opponents one at a time (`queue`), a practice fight where nothing is lost (`sim`), and joining late (from the next round).
- An encounter's words can change the fight: more health, no weapons, no escape, who goes first (`fightContext`).
- A trick that can go wrong: a failed one leaves a bad-luck roll waiting in the fight (`mal`), and "Next turn" waits until it's rolled. An item that
  protects can cancel it.
- More players: `scaling(n)` reads from the pack what a fight gains with that many players (health, extra enemies, more moves for a boss). It's off
  until the campaign turns it on (`scale: true`), or whoever runs the fight ticks it in round one.

**Solo or GM:** `mode: 'gm'` on the campaign makes some acts the GM's only (`GM_ONLY`), and enemies' turns are ended by the GM. Without a GM whoever runs the campaign is a player too, with a few extra buttons.
**To copy it:** start with the frame, not the file: the fight's shape, `fightAct` with its checks, `apply` as one switch, `pend`, the log, `state`. Then write your own moves. The text patterns, the ship half, the stats and the numbers are that game's own. It leans on the game's data, chain, crew, effects, starship, art and table files.
**Watch out (all from playtests):**
- Reading rules out of words only works if the pack's texts follow fixed wording. Better for a new game: give a move fields (`dmg`, `st`, `all`) beside its text.
- The same act twice: a page that is behind, or two people pressing at once. Each act carries where its page was (`stampOf`), and the runner refuses an old one.
- Saved keys may only hold letters, digits, `-`, `_` and `:`. A counter saved under a move's name with a space in it vanished at every save.
- Count a win the moment it happens (`result`), not when somebody presses "End the fight".
- "Beaten" and "left the fight" are different: only beaten ones pay out.
- Keep the log short (80 lines here). It's saved again with every click.
- A player who walked away blocks everyone: after 2 minutes others may end that turn.
- Every sender's numbers get clamped, and dice text is checked, before use.

**Example tutorial:** (1) Start a fight against one weak enemy. If it asks, press "Begin the fight". (2) It's your turn: pick who you aim at and press
one of your attacks. The site rolls, takes off armour and writes one line in the log. (3) Press "Next turn". The enemy chooses its own move. What it
wants to do waits under "To apply". (4) Dodge, or let it happen. (5) Read the log: it says why every number is what it is. (6) Pressed too soon? "Back
one turn" puts the turn back.

**Tests:** `tests/test_ap_fight.mjs` first, then `tests/test_ap_fight3.mjs` (more players), `tests/test_ap_fight4.mjs`, `tests/test_ap_fight5.mjs`, `tests/test_ap_fight6.mjs`
and `tests/test_ap_wire.mjs` (tricks that go wrong). Their opening comments list what went wrong at the table.

### Ship battle with a pool of dice

**What it does:** On its turn the ship rolls a handful of dice. Each die is spent on one part of the ship: a gun wants a 4 or more, the thrusters a 1 or
2. The crew decides together what the roll is good for.
**Take it when:** one vehicle is shared by several players, and everyone should have a say in its turn. **Skip it when:** every player has a turn of
their own with a fixed number of actions: use the frame above.
**Where:** `docs/worlds/astroprisma/fight.js` (`isShip`, `diceCount`, `dieFits`, `hurt`, `dodgesWaiting`, `useModule`, `boarded`), the parts themselves in `docs/worlds/astroprisma/starship.js`

**How it works:**
- It's the same fight as above with `space: true`. The ship's line keeps its roll: `dice: [{ v: 5, used: false }, { v: 2, used: true }]`.
- `diceCount` says how many dice and why: `{ n: 4, base, first, full, crit, fight, adj }`. The log prints the reasons, so nobody has to ask.
- A part says which die it takes (`dieFits`). A die that doesn't fit is refused and stays unspent. Some parts work once a turn.
- Each Shield stops one whole hit, whatever its size. Only after that the hull goes down (`hurt`).
- An enemy ship acts one step at a time: its next action is rolled when the last one was applied or skipped, so players can dodge each.
- A ship in critical condition can be boarded: the same fight then goes on, on foot, against its captain.
- Dice that aren't spent are gone at the end of the turn. "Next turn" asks once if some are left.

**To copy it:** the dice line, `diceCount` and one function per part. Give a part fields for its die (`min: 4`, `once: true`) instead of reading them
out of its words, as `dieFits` has to.
**Watch out:**
- Two players may spend the same die at once. A button sends along what the dice looked like, and the owner's page refuses it when they have changed.
- Remember that the ship has rolled, also when it got no dice at all. Or the Roll button comes back.

**Example tutorial:** (1) Your ship "Tin Goose" meets a pirate. On its turn press "Roll 4 Action Dice". (2) Say you get 5, 5, 2 and 1. (3) Look at the
gun: it only takes high dice, so it offers "Spend the 5". Press it. (4) Look at the parts that take low dice, and spend the 2 there. (5) The log says
what each die did. (6) Press "Next turn". The pirate shoots: if you had a Shield, it's gone, but your hull is as good as new.

**Tests:** `tests/test_ap_fight.mjs`, `tests/test_ap_fight4.mjs`, `tests/test_ap_fight5.mjs`, `tests/test_ap_fight6.mjs`

### Cyberpunk RED: a fight as data, and vehicles in it

**What it does:** One queue for people, foes, vehicles and things in the NET, one card in front with this Turn, and a garage whose vehicles drive into the fight and keep their dents. An attack
knows the weapon's modes, the distance, cover, the ammunition and armor that wears down.
**Take it when:** a GM runs the fights, and an attack has many parts that people forget. **Skip it when:** an attack is one roll and some damage (Turn
tracker with a GM), or the site should play the enemies.
**Where:**
- `docs/worlds/cyberpunkred/fightrules.js` (`play`, `plan`, `unit`, `arms`, `covers`, `withDice`, `project`, `publicQueue`, `mayDo`, `vehicle`, `fits`, `motorpool`): everything as sums, no page
- `docs/worlds/cyberpunkred/fight.js` (`fightOf`, `resolve`, `undo`) with `docs/worlds/cyberpunkred/fight.css`; `docs/worlds/cyberpunkred/garage.js` (`view`) with `docs/worlds/cyberpunkred/garage.css`
- `docs/worlds/cyberpunkred/rules.js` (`diff`, `patch`, `flip`): a hit travels to a sheet as a small difference, and Undo is the same one backwards

**How it works:**
- An op is one thing somebody does, with its dice in it. `play(S, op)` gives a changed copy and a log with two texts: all of it for the GM, and what players may read. The same op with other dice is "Change the dice".
- The whole fight is in the GM's own secret item. The shared one gets `project()`: no numbers of foes, nothing of hidden ones, not even that it's
  their Turn: it looks as if the one before is still busy.
- A player's phone rolls its own dice into the op (`withDice`) and sends it as an act. `mayDo` lets a player act only for their own character. The GM's
  device works it out, on any page of this game that's open there. Without one the op waits.
- The numbers of a fight come from the pack (`rules/combat-time`, field `fight`), never from the code.
- Undo keeps the last 25 steps on the GM's device: the fight as it was, and each sheet's difference turned around (`flip`).

**The data:**
- The fight: `F = { round: 2, turn: 'f1', far: { 'f1:f2': 12 }, log: [], list: [...] }`. Round 0 is setting up. A fighter:
  `{ id: 'f2', kind: 'foe', name: 'Dock thug', as: 'somebody in a hood', see: 'state', side: 'foe', init: 14, hp: 20, max: 20, sp: { head: 4, body: 7 }, cover: { name: 'A crate', hp: 10 }, did: {} }`.
  A player's character has only `pc: '<sheet id>'`: its numbers stay on the sheet.
- `unit(S, f)` turns anybody (character, foe, vehicle) into the same shape, with `base(skill)` giving `{ base, name, mods: [{ why, n }], maybe }`. The rest
  of the code never asks what somebody is.
- `arms(S, f)` lists what they can attack with. A weapon with modes gives one line for each: a "Pepper gun" with
  `modes: [{ name: 'Single', dmg: '2d6', mag: 8 }, { name: 'Spray', dmg: '1d6', mag: 8, autofire: 3 }]` becomes the lines `g7` and `g7~1`. A mode is the
  weapon with some fields changed, and it has to name its own damage and shots.
- Ammunition is a list of effects in the pack: `ammo: { hot: { fire: 2 }, sticky: { none: true, dv: 14, prone: true } }`. `plan` lays it over the weapon's own
  effects: `fx = { ...arm.fx, ...ammo[round] }`. A new kind of round needs no code as long as it uses effects that exist.

**An attack, step by step:**
1. The op says who, at whom, with what and how: `{ k: 'strike', from: 'f1', to: ['f2'], arm: 'g7', how: 'aim', at: 'head', far: 12, block: { f2: 'cover' } }`.
   `how` is a single shot, aimed, automatic fire, a shell, a throw, or a special move.
2. `plan(S, op)` reads everything before a die falls: the number to add with every reason, the number to beat and why, whether the target rolls
   against it, the damage dice, the shots it uses, and `warn` ("Only 2 shots left in it"). The window draws this, so people see it before they press.
3. Pay first: the action, the ammunition and luck are spent, and the distance is remembered for this pair.
4. Roll to hit against the number, or against what the target rolls. A tie misses.
5. Roll damage once, for everybody who is hit. Automatic fire multiplies it by how well the shot hit, up to the weapon's limit.
6. For each target (`land`): something in the way first. `covers` lists it, best first: a person held up, a shield, cover, a window. It takes the
   whole hit. What's left over is lost, unless an explosion broke it.
7. Then armor. It takes its number off the damage (melee: half of it, rounded up). What gets through comes off health.
8. If something got through, the armor there wears down by 1, or by more with the right ammunition. Health and armor change in one go.
9. Last the extras: an injury at two sixes, fire, falling over. Ammunition without damage asks for a roll to resist instead.

**To copy it:** start with `unit`, `plan` and one `strike`, in that order, and write a test for each step with fixed dice. `plan` and `strike` must share
one set of numbers, or the window promises something else than what happens. Add modes, cover and ammunition one at a time, as fields.
**Watch out:**
- Today only the GM's attack window asks what is hit, cover or body. A player's own attack goes past the target's cover, until the GM opens "Change the
  dice" and picks it. In a copy, let the target's cover count unless somebody says otherwise.
- Never redraw while a window is open or somebody types.
- Two texts per log line from the start. A public one made afterwards out of the full one always leaks something.
- When a foe is hidden later, old log lines that name it have to go too: they're filtered at sending.

**Example tutorial:** (1) Press "Start a fight", call it "Trouble at the pier" and choose "Just mine, to try things out". (2) Press "Add" and, under
"Your own", make a "Dock thug" with 20 HP and Armor 7. Add a second one. (3) Press "Roll Initiative". (4) On the first one's Turn press "Take cover" and
choose something to hide behind. (5) Press "Next Turn", then attack: choose the target and the distance, and read which number has to be beaten.
(6) At "Hits" choose the cover, and roll.
If it hits, the cover loses health and the thug doesn't.

**Tests:** `tests/test_cpr_fight.mjs` (looks through everything a player is sent), `tests/test_cpr_garage.mjs`.

## Shared state with one writer (acts)

**What it does:** A campaign belongs to one person, and only they can save it. Everyone else's button press travels as a small note, which the owner's page puts in.
**Take it when:** players without a GM share a ship, a map or a fight. **Skip it when:** everybody only changes their own sheet.
**Where:**
- `docs/worlds/astroprisma/table.js` (`sendAct`, `actsFor`, `waiting`, `tidyActs`, `holdsVoyage`, `lease`, `crewAdds`): the full version, taken in by `docs/worlds/astroprisma/voyage.js`
- `docs/worlds/teensinspace/store.js` (`act`, `foldActs`, `actsOf`): the small version, for one number and a list

**How it works:**
- An act: `{ g: 'mygame', t: 'act', v: '<campaign>', op: { op: 'fight', do: 'next' }, by, at }`, with `see` only the owner.
- The owner's page looks for acts, applies them in order, and writes their ids in the campaign (`acts`). The sender's page then deletes its own.
- Only one open page of the owner may do this. It holds a lease of 12 seconds, so two tabs never apply the same act twice.
- The sender sees "sent, waiting" on the button until it's done.
- Handing over: a saved thing can't change owner. The new captain copies the campaign with `from` and `past`, and `latest` leads old links to it. After 20 minutes without the owner anyone may take over.
- "Wait for me" and "Ready" marks per person (`setWait`, `stillReading`), so nobody is hurried on while reading.

**Which version:** in Teens in Space everyone counts the open acts into what they see, so it works while the owner is away. That's only possible when acts simply add up. In Astroprisma nothing moves until the owner's page is open.
**To copy it:** `docs/worlds/astroprisma/table.js` is nearly free of game rules. Change `G`, the type names and the storage names. If the owner uses two devices, your game also needs a line in `merge` in `docs/js/shared/savedrules.js` (one of the few shared files a new game may add to), or a whole field of one device wins.
**Watch out:**
- Never trust an act: look up prices and rewards again from the pack, and limit the numbers.
- Things that people only add (notes, pins, quests) don't need acts. Let each person own theirs and show them together.

**Example tutorial:** (1) Ann owns the campaign "The Tin Goose". Ben is in her crew. Both have it open. (2) Ben presses a button that changes the shared
ship, for example an attack on the ship's turn. (3) For a moment Ben's page says that his press is waiting for the page of whoever runs the voyage.
(4) Ann's page takes it in by itself, and both see the result within seconds. Ann presses nothing. (5) Now Ann closes her page and Ben presses again.
It keeps waiting, and goes through when Ann is back.

**Tests:** `tests/test_ap_table.mjs`, `tests/test_ap_wire.mjs`

## Rewards, costs and the sheet

**What it does:** Damage, spent energy, used-up items, experience and loot end up on the right character's sheet, once.
**Where:**
- `docs/worlds/astroprisma/fight.js` (`fightSync`, `payBill`, `payBillAll`, `expShares`, `inFight`, `endFight`)
- `docs/worlds/astroprisma/effects.js` (`applyEffect`): puts a gain on a sheet, within its limits, and says what didn't fit
- `docs/worlds/dnd/combat/tracker.js`: at the end it adds up points for what was beaten and says so. Sheets are already right, because health was never copied.

**How it works:**
- A sheet can only be saved by its owner (or the site's DM). So a cost is written on the fight as a bill: `bill: [{ id, ch: '<sheet>', cost: { energy: 3 }, item: 'tonic' }]`. The owner's page pays it and marks it paid.
- Costs that wait count as spent, so nobody spends the same points twice.
- Loot: rolled once per beaten enemy. Each part is given to a sheet or the shared hold, with a swap when it's full.
- Experience: split, with the odd points to the first in turn order, or everyone gets all. Only for those who were in the fight.
- "End the fight" first lists what's still open: points not shared, loot not taken.
- Ending writes one journal line about what happened.

**Which version:** if you can, do it like D&D: keep health in the character's own live record and only point to it from the fight. Copying it into the fight and back is where most of Astroprisma's bugs were.
**Watch out:**
- Write down "this bill is paid" **before** saving the sheet. The save can redraw the page and run the same code again.
- Keep that note per fight, and don't drop those of other fights: two campaigns can each have a fight on.
- If the sheet changed during the fight, its own number wins, except for going down.

**Example tutorial:** (1) Win a fight in which your character used some energy and drank a tonic. (2) Look at the fight's panel: "Share the EXP" and
"Roll the loot" are there now. (3) Press both, and say who takes what was found. (4) Press "End the fight". If something is still open, the page tells
you first. (5) Open your character's sheet. The energy and the tonic are gone, the experience and the find are there. You typed none of it, and
pressing again can't pay it twice.

**Tests:** `tests/test_ap_fight4.mjs`, `tests/test_ap_fight5.mjs`, `tests/test_ap_voyage.mjs`

## Roll tables that do things

**What it does:** Roll on a table and the row becomes something: a fight, a reward button, or a roll on the next table.
**Where:**
- `docs/worlds/dnd/combat/rolls.js` (`rollsBox`, `rollsClick`, `tablesFor`) and `docs/worlds/dnd/combat/rollparse.js` (`creaturesIn`, `count`): reads creatures out of plain text
- `docs/worlds/dnd/rules/look.js` (`rollTable`): rolls on a table that's drawn on the page, and marks the row
- `docs/worlds/astroprisma/chain.js` (`rollChain`, `rowHtml`, `chainHtml`, `chainFavor`, `factionTable`): rows that say what to roll next
- `docs/worlds/astroprisma/effects.js` (`rowOffers`, `readEffect`, `applyEffect`): a row as buttons, with its rolls, choices and rewards

**How it works:**
- As data: `{ id: 'attic', name: 'In the attic', dice: 'd6', rows: [{ roll: '1-2', text: 'Dust', then: ['trinkets'] }, { roll: '3-6', name: 'Bats', fight: ['bat'], gain: { coins: 5 } }] }`.
- `rollChain` follows `then`, at most 12 steps and 5 deep, so a loop in the data can't hang the page. `onTable` can skip rows that came up before.
- D&D: "2d4 mud rats and a big bat" becomes a list of creatures with rolled amounts. It tries the longest names first and knows plurals. One press makes a hidden event bubble, inside the place, with the fight in it.
- A place's bubble shows the tables that belong to it. Only the DM gets them.
- Rewards of a row with a fight wait until that fight is won. The fight's `key` ties the two together.

**Which version:** a new game should put `fight`, `gain`, `gear` and `then` in the row as fields, as `docs/worlds/astroprisma/chain.js` does. Read plain text only for tables you can't change.
**To copy it:** `rollparse.js` needs just a list of `{ name, slug }`. `chain.js` needs the dice file, your data and your own drawing of a row.
**Watch out:**
- Say when a roll has no row, instead of taking the nearest.
- A name can be inside another word, or be a vehicle named after creatures: see the cases in the test.
- Every reward needs a key that says it was taken, or two players take it twice.

**Example tutorial:** (1) As the DM, open the place "The old mill" and find its roll tables. Press "Add one" if it has none. (2) Give it rows like
"Nothing but dust" and "1d4 mud rats", using a creature that's in the book. (3) Press the button that rolls. One row is chosen. (4) If it names
creatures, press "Make it a fight". The site has already rolled how many there are. (5) Press "Open it": a hidden bubble inside the mill, with the
fight ready to start. Players see nothing of it yet.

**Tests:** `tests/test_rolls.mjs`, `tests/test_tables.mjs`, `tests/test_ap_voyage.mjs`

## Random encounters by hour and district

**What it does:** The GM picks the time of day and a district, presses "Roll", and gets who turns up, with as many foes as this crew can handle. One more
press starts the fight or hides it on the city map.
**Take it when:** the players roam a city or a wilderness, and danger depends on where and when. **Skip it when:** there's one table for everything:
the section above is enough.
**Where:** `docs/worlds/cyberpunkred/gigs.js` (`leanOf`, `tableFor`, `rollStreet`, `foesOf`, `pinEncounter`) with `docs/worlds/cyberpunkred/gigs.css`; the district on a map: `docs/worlds/cyberpunkred/ref.js` (`cityMap`, `fightLink`)

**How it works:**
- One table per time of day, all in one list in the pack:
  `{ id: 'geese', when: 'evening', from: 31, to: 45, name: 'Angry geese', text: 'They want your lunch.', use: ['goose'], count: { goose: [2, -1, 3] } }`.
- `count` is per player, plus, and at least: four players meet 7 geese, one player 3. Without `count`, `foesOf` reads the number out of the words ("as many
  as there are players"). That's a first guess, so − and + stand beside it.
- The tables run from quiet to rough. The district decides which half is rolled on (`leanOf`): a calm one 1 to 50, a rough one 51 to 100, others all
  of it. In a guarded one nobody turns up by chance.
- "Start the fight" hands the foes to the fight page in its address (`?foes=goose:7`), so the two pages know nothing of each other.
- `pinEncounter` puts it on the campaign's city map as a hidden place, with the text and the foes in the part only the GM gets.

**To copy it:** the rows, `rollStreet` and `foesOf` with a `count` in every row. For a wilderness, let the kind of land choose the half.
**Watch out:**
- Test that every hour covers each number from 1 to 100 exactly once.
- Give the half as a button too. The GM knows better than the map when things are quiet tonight.

**Example tutorial:** (1) As the GM, open "Street encounters". Choose "Evening". (2) Press a district on the map, a rough one. The page says which half of
the table counts there. (3) Set how many players there are, and press "Roll". (4) Read who comes. Too many? Press − beside them. (5) Press "Start the
fight" if it happens now, or "Pin it on a city map" for later. (6) Look at the map as a player: the pin isn't there until you show it.

**Tests:** `tests/test_cpr_gigs.mjs`

## Gambling with a stake

**What it does:** A game of chance inside the story: pay, roll, win or lose, and the money on the sheet is right afterwards.
**Take it when:** a casino, a tavern game or a bet with luck. **Skip it when:** nothing is paid: a roll table does it.
**Where:** `docs/worlds/astroprisma/faces.js` (`facesRow`, `byFaces`, `facesIn`), and both games in `docs/worlds/astroprisma/tales.js` (`taleRun`, `casinoRun`)

**How it works:**
- The stake is taken first, before any die. Who can't pay gets a refusal with the reason, and nothing is rolled.
- Dice by their faces: a table whose rows are named after what three dice show, not after a total:
  `rows: [{ roll: '666', name: 'Jackpot', gain: { coins: 40 } }, { roll: 'pair', name: 'Pair' }, { roll: 'run', name: 'Run' }]`. `facesRow(table, [4, 6, 4])` gives the row,
  or -1: nothing matches, the stake is lost.
- Higher or lower, a game that goes on: `game: { who: '<sheet>', last: 12, pot: 0 }` is saved in the campaign. The first right guess puts the win in the pot,
  each one after it doubles it. A wrong one loses it all. The same number again is rolled anew.
- The pot is only paid out when the player walks away. Until then it's a number in the game, not money.
- The dice a player's page rolled go along with the press, and the owner's page uses the same ones, so both see one result.
- Each result is a line in the journal.

**To copy it:** `faces.js` stands alone. For higher or lower: the saved game and three presses (start, guess, stop).
**Watch out:**
- Write stakes and wins as fields. Here the numbers of the second game are read out of the rule's words, which breaks when somebody rewrites them.
- Work out a guess against the saved `last`, never against a number the page sends.
- Say the chances on the page if your players are young or the money matters.

**Example tutorial:** (1) Your character "Pip" sits down at the higher-or-lower table and presses "Play". The stake leaves the purse at once. (2) A die
shows 6 of 20. (3) Most numbers are above 6, so press "Higher". It's a 15: right, and there's something in the pot. (4) Stop with "Walk away with ...", or
guess again to double it. (5) Notice that the purse hasn't grown yet. Only walking away pays. One wrong guess and the pot is gone.

**Tests:** `tests/test_ap_expansions.mjs` for the dice by faces. None for higher or lower.

## Gauges and group rolls

**What it does:** A row of pips the GM fills ("the guards arrive at 4"), and one roll everybody has to make, where a number of failures sinks the group.
**Take it when:** any game with rising tension, long tasks or chases. It needs no fight rules.
**Where:** `docs/worlds/teensinspace/games.js` (`tableView`)

**How it works:**
- A gauge: `{ t: 'gauge', name: 'The ice cracks', size: 4, n: 1, high: false }`. The GM adds or takes one.
- A group roll is a gauge with `high: true` and a `target`. Each result is an item of its own (`{ t: 'hp', of, by, ok }`), so everyone can roll at once.
- "Roll" on a group roll opens the player's own roll window with the target filled in. The result goes to the gauge and to the roll log.
- The GM can fill in a result for someone who isn't there ("made it" or "failed").
- The GM decides per gauge whether players see it. A hidden one isn't sent.

**To copy it:** a few functions inside `tableView`, plus `put` and `items` from `docs/worlds/teensinspace/store.js`.
**Watch out:** remove a gauge's results along with it. Everyone can only delete their own, so the others' pages do theirs later (`tidyUp`).

**Example tutorial:** (1) As the GM, press "New Pressure Gauge". Say what happens when it's full: "The guards arrive". Leave it at 4 levels, tick
"Players see it" and press "Make it". (2) Each time somebody makes noise, press "Fill one". The players watch the pips fill up. (3) At 4 of 4 the guards
are there. (4) Now press "New High-Pressure Gauge", "Climb out of the shaft", and set the number everyone needs. (5) Each player presses "Roll" beside
their name. When all have rolled, the page says whether it held or went wrong.

**Tests:** none for this part yet.

## Harm without hit points

**What it does:** An attack is compared with a defence. How much it's beaten by gives an injury in words, which is written on the character and stays
until it's treated. Nobody counts health.
**Take it when:** light games, or stories where being hurt should mean something ("a sprained ankle") instead of a number going down. **Skip it when:**
fights take many rounds and people get hit often: then health is easier.
**Where:** `docs/worlds/teensinspace/rules.js` (`hit`, `sacrifice`, `restore`, `fixCost`, `lostNow`, `buy`), `docs/worlds/teensinspace/dice.js` (`rollWindow`, the mode "Defending"), `docs/worlds/teensinspace/crew.js` (`sheet`)

**How it works:**
- Bands in the pack: `wounds: [{ id: 'none', from: null, to: 0 }, { id: 'bruise', from: 1, to: 4, text: 'It stings.' }, { id: 'break', from: 5, to: null, text: 'Something broke.' }]`.
- `hit(attack, defence, { tough: 2, worse: 0, hot: false, softer: 0, sacrificed: false })` gives `{ by, level }`: what the attack won by, and which band
  that is. Being tough lowers it, but never below 1: a hit is a hit.
- `worse` adds to the sum, for somebody who gets hurt easily. `hot` moves the result one band up and `softer` moves it down. In this game both are for
  ships: an engine that's too hot makes it worse, and running hotter on purpose softens a hit.
- Sacrifice: the player gives up something they have ("my jacket takes it"), and the injury becomes the smallest one. The thing is crossed off
  (`sacrifice`) and has to be bought back with points for half its price, rounded up (`restore`, `fixCost`). Until then it can't be improved (`buy`).
- Injuries are a list of texts on the character (`hurt`). Everyone in the campaign reads them under the name.
- The same bands can hold a second text for ships.

**To copy it:** `hit` and the bands. The sacrifice needs a list of things on the sheet that can be lost.
**Watch out:**
- The roll window doesn't cross off what was sacrificed. It tells the player to do that on the sheet, and people forget. Better: do it in `done`.
- Say in the rules when somebody is out of the fight. The bands alone don't.
- Leave no gap between two bands, and test the edges: 0, 1, and one step over each.

**Example tutorial:** (1) A robot swings at your character "Zed" and its roll is 11. Open Zed's sheet and make a roll with the mode "Defending". (2) Fill in
the 11 and roll. You get 7: beaten by 4. (3) Read what a 4 means. It isn't "4 damage" but words, like a bruise that hurts for days. (4) Is it too bad?
Give up something you have. The injury becomes the smallest one, and the thing is broken. (5) Look at the sheet later: the injury is still there. It
doesn't go away by resting a turn.

**Tests:** `tests/test_teensinspace.mjs` (`hit` with every option)

## Points you earn by failing

**What it does:** A failed roll gives a token. Tokens are spent later to lift a roll that just fell short, or on something special.
**Take it when:** failing should be fun, or beginners get unhappy about bad luck. **Skip it when:** the game's dice are meant to be cruel, or players
already have several kinds of points.
**Where:** `docs/worlds/teensinspace/dice.js` (`rollWindow`), `docs/worlds/teensinspace/rules.js` (`tokenUses`, `rollDice`), `docs/worlds/teensinspace/crew.js` (`sheet`)

**How it works:**
- One number on the character: `at`. The campaign page shows it beside each name.
- Roll first, spend after. The window shows the result and "Spend a token: +1" as long as there are tokens. "Take one back" undoes it.
- A failure gives 1. If the character's weak spot was the reason (a tick), it gives 2, except in an attack.
- Nothing is booked until "Keep this result (+1 token, −2 tokens)". Then `done({ at: -1 })` hands the sheet one sum, and the sheet never goes below 0.
- Special uses are data on an ability: `{ name: 'Lucky Sock', at: { n: 2, does: 'ask the baker one true thing' } }`. `tokenUses` lists them for this
  character.
- A paid reroll throws the dice away but not what was paid for it.

**To copy it:** the number, the two buttons in your roll window, and one place that books it (`done`).
**Watch out:**
- Players will roll for nothing to collect tokens. The GM decides when a roll is needed, so say that in the rules.
- Guard "keep" against a double press, or the token comes twice.

**Example tutorial:** (1) Open your character's sheet and roll a stat against 8. (2) You get 5 and fail. Don't touch the tokens. Press "Keep this
result": it says you gain 1 token. (3) Look at the sheet: the number of tokens went up. (4) Later you roll 7 against 8. Press "Spend a token: +1". Now
it's 8, and you made it. (5) Press "Keep this result". Only now the token is gone. So a bad roll early in the evening saves a good one later.

**Tests:** `tests/test_teensinspace.mjs` and `tests/test_ts_learn.mjs`: the sums, not the window

## Live updates and turn alerts

**What it does:** What one person does shows up for the others within seconds. A bar on every page says "your turn".
**Where:**
- `docs/js/shared/saved.js` (`book`): shared, use it as it is
- `docs/worlds/dnd/characters/live.js` (`watch`) and `docs/worlds/dnd/combat/tracker.js`: D&D's fast beat, and the fight bar on other pages
- `docs/js/story/pings.js` (`tells`, `hears`, `pingBox`): who gets that bar. Only the campaign's party, only in that game's own book, never for a deleted or finished campaign or a fight left alone for 12 hours. The DM switches it per campaign on the Party page. Whoever runs the fight only hears of what players ask. Tests: `tests/test_pings.mjs`
- `docs/worlds/teensinspace/games.js` (`live`): the shortest good example
- `docs/worlds/astroprisma/fight.js` (`turnOf`) and `docs/worlds/astroprisma/voyage.js` (`everywhere`): alerts on every page of the game, drawn by the dock

**How it works:**
- There's no open line to the server: pages ask again every few seconds. `book.fresh(ms)` asks unless it did less than `ms` ago. `book.listen(f)` runs `f` when something changed and returns the way to stop.
- `book.soon(120)` sends now instead of after the usual pause. Use it for anything somebody waits for.
- How often, today: 1.5 seconds in an Astroprisma fight, 3 in D&D's tracker, 4 in a Cthulhu fight, 10 in Teens in Space.
- Starting a fight doesn't move players to it. They get a bar with a button, highlighted on their turn (the owner's choice).
- An alert has a key that changes every turn, so closing it hides only this one.
- In a campaign that a player runs, the site's DM gets no fight alerts unless they switch them on or play in it (`hears`).
- While a fight is on, a strip with somebody's health has to show the fight's number, not the sheet's, if the two are only put together at the end
  (`liveFight` in `docs/worlds/astroprisma/voyage.js`).

**To copy it:** `live` from Teens in Space: about five lines.
**Watch out:**
- `book.live` is faster, but only brings what D&D uses (kinds `n` and `r`). A new game saves under kind `a`, so it needs `book.fresh`.
- Never redraw while someone is typing or has a window open. Remember that something is new, and draw afterwards.
- Stop the timer and the listener when the page is gone (`root.isConnected`), and ask nothing while the tab is hidden.
- Ask fast only while a fight is on or an act is waiting.

**Example tutorial:** (1) Two people open the same campaign, each on their own screen. The DM starts a fight. (2) The player is reading about swords
on another page. Within seconds a bar appears there: a fight is going on. The page itself doesn't jump away. (3) The DM presses "Next turn" until it's
the player's turn. The bar now stands out. (4) The player presses the button in the bar and is in the fight. (5) Or they close the bar. It stays away
for this turn, and comes back for the next one.

**Tests:** `tests/test_live.mjs`, `tests/test_ap_table.mjs`. Browser tests always need a stop system.

## The live table: a shared battle map

**What it does:** One page (`docs/maps/table/index.html?game=<id>&camp=<campaign>`), one live room for each campaign. Whoever runs the campaign is the game master there: they set up maps, place and hide
creatures, and open a board to the players, who get "Join map". Players only ever get what their characters can see. D&D, Lancer and Cyberpunk RED have their fight rules in it; the other games have the board, the fog and the minis.

**Which one to take:** this for playing on a map together. [Fight board in two items](#fight-board-in-two-items-lancer) or the [turn tracker](#turn-tracker-with-a-gm) for a fight without one.

| File | What's in it |
|---|---|
| `docs/maps/table/` | The table itself. **Copied** from the owner's private folder (`to_site.mjs` there): never change it here. `rules.js` is the whole board as data and runs on both sides, `fight.js` the turns, `dnd.js`, `lancer.js` and `cyberpunk.js` each game's rules, `cards.js` (with `cprcards.js` for Cyberpunk) turns sheets and stat blocks into numbers, `view3d.js` the 3D view |
| `docs/maps/table/hull.js` (`shell`, `columns`, `lookDown`) and `towers3d.js` (`raise`, `lid`) | big buildings from the outside, with every floor and roof, so that nothing hangs in the air. The server makes the shell (outlines and heights only: no rooms, names or stairs reach the players), the page draws it. Whole for whoever is outside, open for whoever is in it. On an upper floor, ground with a `z` that lies exactly on a floor below is a view of that floor (`lookDown`): the 3D view draws the real street or hall there. City looks get flat roofs, and streets count as outdoors (`STREET` in `rules.js`) |
| `docs/maps/table/portraits.js` (`cyberFaces`, `portraits`, `hueOf`) | painted figures as standees, out of a private pack: Cyberpunk RED's ten roles. For another game: a `faces` in `site.js` that answers `{ pics, of }` |
| `docs/maps/table/things3d.js` (`themed`, `stand`) and `furniture3d.js` (`more`) | a 3D shape for every standing object on the sheet. A new object on the sheet needs one here, or the table's own test fails |
| `docs/maps/table/looks.css` | each World Book's own look on the table: one part per game, switched on by `body[data-look]`. For a new game, copy a part and change the names at the top (colours `--back`, `--card`, `--go`..., lettering `--head`, `--read`, `--sans`). A game without a part gets the plain look. Only colours, lettering and shapes: never where things sit |
| `docs/maps/table/look.css`, `tour.js` (`tour`, `offer`) | how the screen looks and where everything sits, and the short tour behind "How this works" |
| `docs/maps/table/windows.js` (`windows`) and `link.js` (`link`, `theirs`) | windows that float over the table with real pages of the World Book in them, and what such a page may do on the board |
| `docs/js/maps/inside.js` (`fightHere`) | the buttons at a fight in the game master's notes, when the book is in such a window |
| `docs/maps/table/site.js` (`hello`, `dm`, `waiting`, `open`, `picture`, `windows`) | what the site gives the table: the way in, the maps, the party, the creatures |
| `docs/maps/table/books.js` (`ready`, `sheetRules`, `lancerBook`, `cyberBook`, `beasts`) | the books for the numbers, in the game master's browser |
| `docs/js/maps/campmaps.js` (`mapsFor`, `fightsOf`, `fightOf`, `entry`, `placesOf`, `mapsOfPlace`) | the maps of ready-made campaigns, which fight is on which, and which map is for which place |
| `docs/js/maps/placebutton.js` (`placeButtons`) | "Open location" on a place of a ready-made D&D campaign: its own map, or one that fits when it has none |
| `docs/worlds/cyberpunkred/placemaps.js` (`fits`, `fromBook`, `insideButton`, `goIn`) | "Open location" on a place of the city: its own map, just its picture, or a choice of general ones by kind, size and corporation |
| `docs/js/maps/play.js` (`tableUrl`, `tableLink`, `TABLES`) | links to it from a book |
| `cloud/table.js` (`pass`, `enter`) and `cloud/room.js` | the room: a Durable Object. `room.js` is copied too |
| `cloud/worker.js` (`seatAt`, `mapsOk`, `getMaps`) | who sits where, and who may have which map |

**How it works**
- The page asks for a pass (`POST /t/<game>/<campaign>`), good for one minute, one room and one seat, and brings it along as a WebSocket protocol. It's never in an address. The server decides who is the game master.
- The game master's browser works out everybody's numbers and sends them with the board. The room checks every move and every roll, and sends each person their own picture of the board.
- **Another game's fight rules** are one file with the same functions as `cyberpunk.js`, the shortest newer example: `fresh`, `budget`, `pay`, `aim`, `needs`, `use`, `answer`, `react`, `start`, `end`, `bars`, `edit`. The book's numbers come in on the cards, never in that file, because it's public. `openHp` lets players see an enemy's health bar, `initDie` is the die for initiative.
- **After a fight the players' sheets are brought up to date** (D&D, Lancer, Cyberpunk RED). The room keeps for every figure what was last on its sheet (`f.sent`) and owes the difference (`t.due`, `owe` in `fight.js`); the game master's page pays it (`sheets()` in `site.js`) and can turn it around (`unsheet()`). It's always a difference, never a new total, so what the player changed meanwhile stays. The sums are in `sheets.js` (`startDnd`, `afterDnd`, `startMech`, `afterMech`) and `cprcards.js` (`sheetAfter`). A test fight owes nothing. At the start of a fight `sheetsNow()` brings in the sheets as they are.
- For another game: a `snap(now)` in its rules file (what belongs on a sheet, in a fixed order), `char` on the player's card (the sheet's id), `start` on the card (the sheet's numbers now), and one function that adds a difference to a sheet.
- **The whole evening** (`session.js` on the server, `evening.js` on the page, `docs/js/maps/places.js` for the campaign). What belongs to no single map is kept once for the room: things shown (`show`, `body`), free dice (`throw`), checks (`check`, `answer`, one entry in `WAYS` for each game's dice) and connections (`tie`). It also works while no map is open, and in games without fight rules. The rule: nothing goes to a player before the game master presses a button, and what isn't shown isn't sent.
- **Notes beside the map.** A room of a ready-made map names a place (`room.to`), found in the game master's own campaign by `d.src`. They can also connect any room, or a whole map, to a bubble themselves; that choice wins. The notes are read from the bubble each time it changes (`listen`), never copied. For another game: `search` and `note` in `site.js`. D&D, Teens in Space and Call of Cthulhu read bubbles; Cyberpunk RED, which has none, reads the places and scenes of its missions (`fromCyber`). Lancer has neither, on purpose: its table is for combat only (the owner, 2026-12-31).
- **Walking into a place of the city** (Cyberpunk RED). The row `places` beside the maps says which map is a place's own (`exact`) and which general ones fit a kind of place (`general`: use, size, kinds, corps). The address `place=<map>&spot=<place>` sets it up under the place's name, with its notes connected; the board's `src` is place and map together, so the same button leads back to the same board. Only whoever the server gives the maps sees the button. Data: `personal/research/battle-map/city-places.json` (exact) and `maker/city-places.json` (general, the map maker's). A new kind of place needs its word in `USES`; `NEXT` says which kind will do until it has maps. For another game: its own `fits()` with that book's words for places.
- **A place that borrows a map** (D&D). The row `places` of a campaign says which maps a place has. A map lent by another campaign or by the general ones comes without its monsters, traps and notes, under the name of the place and with that place's own notes connected (`walkInto` in `site.js`).
- **To another map.** `carry()` in `rules.js` takes the party along with health, conditions, light and cards. `waysFrom()` in `campmaps.js` suggests where the way leads, from the row `ways` beside `fights`.
- **Rests and finished fights.** `rested()` in `site.js` writes a rest on everybody's sheet and brings the figures up to date. When a fight ends and everybody in it is down, `finished()` ticks it off in the campaign, with a way back.
- Vehicles are figures without turns of their own: `wheels.js` (`seat`, `steer`, `rammed`, `crash`, `chase`). Whoever drives moves the vehicle, and the riders go with it. Cover that breaks is in `wreck.js`.
- Ready-made maps are in the database table `maps`. A campaign's maps go only to whoever may run it, like its pack. Each map says which game it's for (`info.game`), and a table lists only its own. Cyberpunk RED's go only to the owner for now, because one map can serve several missions and a player may run just one of them.

- The panel has a few parts (Everybody, Chosen, Fog & light, Map, Notes), one at a time. God emperor mode puts them side by side on a very wide screen (`body.emperor` in `look.css`).
- In a fight a figure is dragged no further than its movement, with that area shown. The game master too; holding Ctrl lets them move somebody anyway, free of charge.
- The windows show the site itself with `?inside=1`: no footer, no "Join map". A fight in the notes finds the board as `parent.worldbookTable` and reveals exactly its own creatures: in ready-made campaigns by the list of figures in `fights`, in the game master's own by creature and number.

**Copy it into another game**
1. Add the game to `TABLES` (`play.js`) and `TABLE_GAMES` (`cloud/worker.js`), and put `tableLink(game, camp)` where the campaign's maps are. That gives the board, the fog and the minis.
2. For fight rules: a file beside `lancer.mjs` in the table's own folder with the same exports, cards for its characters and creatures in `cards.mjs`, and its party in `party()` in `docs/maps/table/site.js`.
3. The card deck is only for D&D (the owner, 2026-12-30). Its painted frames and deck covers are the pictures in `docs/maps/table/cards/`, put on in the D&D part of `looks.css`. Each other game gets an action screen in its own style; ask the owner first.

**Example tutorial:** (1) Open your campaign's "Saved maps" and press "Open the live table". (2) Pick "Empty field", name it "The mill yard" and make the board.
(3) Add a rat, and see that it's red: only you see it. (4) Press "Show to players". On a player's page "Join map" appears; they press it. (5) Make the rat visible: now they see it too.
(6) Start the fight. The player drags their mini, picks an action and presses "Confirm" when it's their turn.

**Watch out:** changing `cloud/` restarts the rooms, so don't publish while a group is playing. `tests/test_table_online.mjs` plays it through with a real server.

### Playing together on the table

Works in every World Book that uses the live table. Files: `docs/maps/table/party.js` (server), `together.js` (page), `signs.js` (colours, emoji, icons).

- **For everybody:** pointing, measuring, drawing, whispers (the DM reads all of them, and the page says so), emoji, a raised hand, clocks, a music link, and calm mode.
- **Who is talking:** the DM clicks an icon; players get its name and small picture. The DM's list itself is never sent to them.
- **Shops by talking (D&D, Cyberpunk RED):** whoever is talking can have a shop, and players then get "See what they sell" beside the name. The DM gives somebody a shop from the notes or from the speaker strip; it's kept as a connection (`ties`, key `shop|p:<page>`, `shop|n:<place>` or `shop|fig:...`), and `-` means none. Without a choice it's what the campaign says (a bubble's own shop) or the book says (who runs a printed Night Market; a clinic, a gun shop). To give another game this: `shops(key)` and `shop(id)` in the site's `site.js`, and `shopNew(key, kind)` if a new one can be filled by itself. Opening a D&D shop makes its bubble visible to players. In D&D a player presses "Ask to buy" (`askFor` in `trade.js`), and the DM's Inbox sells it (`sell` in `asks.js`): the price, which the DM can change, comes off the gold and the shop's stock goes down. Cyberpunk characters buy by themselves.
- **Adding a person (D&D, Cyberpunk RED):** under "Everybody" the DM types a name from the campaign, or presses "Shopkeepers" for everybody with a shop, and clicks the map. In D&D "New person or shop…" makes somebody new in the campaign, with a shop filled out of the books if wanted; only the DM sees them there until they're shown. The figure remembers who it is (a tie `who|fig:<art>:<name>`), so "Speak as them" uses their own name, picture and shop. To give another game this: `folk(text, sellers)`, and `folkNew(name, kind)` with `folkKinds()` if people can be made, in `site.js`; `folk` and `person` in `docs/js/maps/places.js` do it for any campaign of bubbles.
- **Staying out of fights:** a figure with `aside` isn't counted or put in when a fight starts, unless the DM shift-clicks it or presses "Let them join fights". People added by name and sellers start that way. Only the DM's page knows it.
- **Sellers of the city (Cyberpunk RED):** `docs/worlds/cyberpunkred/keepers.js` and a private list, `personal/research/battle-map/city-keepers.json`, say who sells what and where. `load_maps.mjs` puts it beside the city's maps, and only whoever runs a campaign gets it. Opening a place with "Open the battle map" puts its sellers behind the counters (`standing`). Their shop is the market page with only their goods: `#/cpr/market?only=<goods>&by=<name>`, goods as `drugs` (a whole list), `gear:Tools` (a group) or `gear/skateboard` (one thing). Somebody the books give nothing to sell stands there without a shop.
- **The card somebody is considering** is shown to the others, unless they hide their plan.
- **Dice that roll:** `dice3d.js` only shows what the server rolled. The numbers travel with the log line, so whoever may not read the line gets no dice. A monster's dice go only to the DM.
- **Weather and scenes:** `sky.js` draws rain, snow, mist and more on its own canvas. `roofs.js` (`skies`, `setRoof`, `lidded`) says which spaces have a roof: rain and snow stay out of those, the fog doesn't clear there from afar, and the building from outside follows it. A map may say it (`sky`, `roofed`), the rest is guessed, and the DM changes it per room or with a brush (Fog & light). A scene is a shown picture (`session.js`, kind `scene`) that fills the screen.
- **Flags:** a spot with a few words, kept with the drawings (`ink`, kind `flag`) but not wiped with them. Whoever put it there or the DM takes it away.
- **Words in a language:** a shown text can carry `read`, the players who can read it. The others get only the description (`sign`), and never which language it is. In D&D the page ticks whoever knows the language (`tongues` in `site.js`).
- **Parts switched off** for a campaign (`uses` in `site.js`) have no button in the bar.
- **Loose things:** `loose.js`. They lie on the board, and whoever carries one has it in `holds` on their figure. It goes along to the next board, not yet onto the character sheet.
- **Spots and travel points:** a special area can have `does` (`text`, `wake`, `change`, `board`). Stepping on it puts a line in the DM's "Ready for you" box; nothing happens by itself. `does` is never sent to players.

- **Turn alert:** `alert.js`: a banner, a chime and the tab's title when your turn comes. The bell in the bar switches the sound off.
- **Chance to hit:** `chance.js` counts out every way the dice can fall; what hits is in each game's own rules (`chance()` in `dnd.js`, `lancer.js`, `cyberpunk.js`). The server works it out and sends only the percentage with the reasons, never the armour. D&D also marks who is at half health or less (bloodied).
- **House rule, high ground (D&D, off at first):** `hill()` in `fight.js` gives +2 to hit from 10 ft or more above and -2 from 10 ft or more below, like Baldur's Gate 3. It's one switch for the whole campaign (`rule: 'hill'`, kept by the room like the line of sight fog). The 2024 rules give nothing for height.
- **Going back:** `history.js` keeps the steps of the fight, `again.js` has the slider. Only the DM can use it.
- **Replays:** `film.js` keeps one small picture per step, and only what changed. A fight of nine rounds with eleven figures takes about 60 KB; the last ten fights of a board are kept. Each person gets only what they could see then. The summary at the end is counted from the same steps.
- **Open location, and its battles:** a place opens quiet: nobody who belongs to a battle stands there yet (`calm` in `create()`, `rules.js`). `battles.js` sorts a map's creatures into battles by their group and wave (`battlesOf`), names them after the campaign's own fights (`battles()` in `site.js`), and lists them in the DM's tab "Battles": start one, or get it ready hidden. The list goes to the DM only.
- **A location without a map** opens as its picture over everybody's screen, or its name when there's none (`sceneOf` and `walkIn('picture', place)` in `site.js`). The DM sees the picture first and chooses which one; a DM's floor plan is never offered. An empty field lies behind it for a fight.
- **Sound board:** `sounds.js`, the server's half is `soundrules.js`. Twelve buttons in three rows, as many boards as you like, and each button does several steps in a row: a sound once, a sound that keeps going, silence, the weather, a wait, a line in the log. Thirty sounds are made by the browser itself (`maker`), so they weigh nothing; own files up to 1 MB are kept by the room. Everybody has their own volume and switch. Calm mode halves it.
- **Windows:** `panels.js`: every part of the side panel can be dragged out, moved, made small and put back. It's kept in the browser, apart for the DM and for players.

Mistakes to avoid: every message has a field `n`, the page's own number for it, so never use `n` for anything else. Message names are shared by all files of the table: `react` was taken twice once, and reactions in fights stopped working.

**Two computers as DM:** before a fight is written on the sheets, the page asks the table with `claim`, and only one computer gets it.

**Stairwells in 3D:** `view3d.js` keeps a map `well` of everything that goes down, with its neighbours. The lid on the storeys below and `raise` in `towers3d.js` stay open there.

## A layout for one person's very wide screen

**What it does:** a switch in the game master's own menu on the shelf ("God emperor mode"). On a window of 2400 px or wider it lays out some pages side by side. Everybody else's pages stay as they are.
**Where:** `docs/js/shared/emperor.js` (`emperor`, `setEmperor`, `start`), `docs/css/emperor.css`; the live table reads the same setting. It follows the person's code through `docs/js/shared/prefs.js`.

**To copy it:** every rule starts with `body.emperor`, so a page is added with CSS only. Keep pages for reading narrow: long lines read badly.
**Example tutorial:** (1) On the shelf open the menu "Signed in as the DM" and tick "God emperor mode". (2) Open a bubble on the storyboard: the board stands left, and everything about "The old mill" beside it in three columns.
(3) Make the window narrow: the normal page is back.

**Tests:** `tests/test_emperor.mjs`.

## Session write-up

**What it does:** One press writes "last time": places and people shown, fights finished, treasure, a new level. The GM changes it and may show it to the players.
**Where:** `docs/js/story/session.js` (`writeSession`, `writeUp`, `snapNow`, `lastSnap`)

**How it works:**
- `snapNow` notes where things stand: `{ at, seen: [ids], done: ['bubble:0'], lv, purse }`. The write-up is the difference with the last one. Nothing is guessed.
- The last one is kept on the campaign (`snap`), or in the browser for the first campaign.
- Below it, for the GM only: what players wrote since then, by subject and by player, only what they share.

**To copy it:** it works on D&D's storyboard. The idea (keep a snapshot, compare, let the GM edit) fits any game: list what your campaign saves and compare that. Games with a journal that writes itself (Astroprisma, Cthulhu) need it less.
**Watch out:** save the new snapshot only when the write-up is saved, or a cancelled one loses a session.

**Example tutorial:** (1) Play an evening: show the players a new place, "The old mill", and finish the fight there. (2) As the DM, open the Journal and
start the write-up of the session. (3) Under "Last time…" the mill and the fight are already written. (4) Add what the site can't know: "Mira lied about
the bell." (5) Tick "Show it to the players" and press "Save it". Next time it begins from here, so nothing is told twice.

**Tests:** none of its own.

Ideas that aren't built yet: [ideas.md](ideas.md).

## A dungeon in first person, floor by floor (Cyberpunk RED netruns)

**What it is:** a shaft of floors that one player goes down while the game master, or the site, plays what lives there. Drawn on a canvas out of glyphs, without any pictures.
**Take it when:** one character explores something hidden step by step and the rest should not know what's below.

**Where:**
- `docs/worlds/cyberpunkred/netrules.js` (`generate`, `shape`, `price`, `kitOf`, `begin`, `act`, `view`, `settleTolls`): sums only. `act` gives a changed run, `view` gives what the player may know
- `docs/worlds/cyberpunkred/net.js` (`openRun`, `step`, `takeTolls`) with `docs/worlds/cyberpunkred/net.css`: the pages
- `docs/worlds/cyberpunkred/netscene.js` (`scene`, `portrait`, `drizzle`): only the drawing

**How it works:**
- The dungeon is a tree of floors: `{ name: 'The bakery', floors: [{ id: 'f1', things: [{ k: 'password', dv: 8 }] }, { id: 'f2', up: 'f1', things: [] }] }`. A thing has
  a kind: a locked door, a file, a switch for something in the real building, a monster, another intruder.
- Three ways to get one: `generate` rolls it up from the book's tables, the GM builds it by hand, or a printed one is in the pack. The editor warns
  about an empty floor and a branch that comes too early. `price` says what it would cost to have it built.
- `begin(dungeon, runner)` starts a run. If somebody can't go in, `kitOf` says in words what they lack.
- `act(S, a)` gives `{ S }`, or `{ no: 'why' }`, which is shown to the player. A turn is several quick actions inside, or one of the body outside.
- The whole run is a secret item; beside it goes a shared one made with `view`: floors that were visited, and nothing about the rest. Target numbers
  stay in the GM's part of the log.
- The monsters' turns are played by the site one after another, or by the GM.
- What a run costs the character comes back as numbered tolls, so none counts twice, not even when two devices are open (`settleTolls`).

**To copy it:** the tree, `act` with its `no`, `view` and the tolls. The drawing can come later: a list of floors plays just as well.
**Watch out:**
- Enemies that hunt stand closer to the camera than things that lie there, or nothing looks dangerous on a big screen.
- Some acts are only for the GM (their names start with `gm-`). `step` refuses them from anybody else: hiding the button isn't enough.
- The character can be hurt outside while the run goes on. Read their health again before each step.

**Example tutorial:** (1) As the GM, press "Roll it up and look at it". You see all floors with what's on them. (2) Press "Run it" and choose who goes in.
(3) As the player, press "Jack in". You see one floor, and dark below it. (4) A password blocks the way: press "Break it: Backdoor". The site rolls and
says whether it opened, but not which number you needed. (5) Go down. Something may be waiting there. (6) Press "End Turn" when your actions are used
up: now the others move.

**Tests:** `tests/test_cpr_net.mjs` (it plants a leak and must fail).

## Fight board in two items (Lancer)

**What it does:** The game master builds a fight from enemy classes, templates and the number of players, and runs it: rounds, who has acted, damage, heat, zones on a map. Players watch: their own mech, and enemies in words.
**Take it when:** one person runs the enemies at one table. **Skip it when:** players must act from afar.
**Where:** `docs/worlds/lancer/fight.js` (`newFight`), `docs/worlds/lancer/fightrules.js` (`muster`, `give`, `hurt`, `startTurn`, `endTurn`, `forPlayers`)

**How it works:**
- Two items per fight: a secret one with every foe, and a shared one that only `forPlayers` writes. No other line of code puts anything in the shared one.
- Foes with the same name get their number when they're shown, so "Raider 5" doesn't tell that four are waiting.
- `muster` reads a published list: counts per number of players, waves, templates, and questions where the book leaves a choice.
- Every press goes through one function that keeps the state before it: that's Undo.

**To copy it:** `forPlayers` and the two items fit any game; the sums belong to this one.
**Watch out:** template changes are read out of the entries' wording. Reword an entry and check its sums again.

**Example tutorial:** (1) Open "Fights", choose three players and press "Choose the enemies". (2) Take two different ones. (3) Start. Both are hidden. (4) Show one and ask a player what they see: a name and "unhurt". (5) Give it 5 damage. (6) Press Undo.

**Tests:** `tests/test_ln_fight.mjs`.

## Fleet battle board (Lancer)

**What it does:** Build a fleet with points, then fight on a board of range bands with rounds and phases, small craft, boarding and hidden enemies.
**Take it when:** a book adds battles between large ships as a game of its own.
**Where:** `docs/worlds/lancer/fleet.js` (`view`), `docs/worlds/lancer/fleetrules.js` (`budget`, `problems`, `apply`, `mayDo`, `strike`, `interdiction`)

**How it works:**
- Every change is a small operation that `apply` does. A player's operation travels as a message and is done by whoever runs the battle; `mayDo` says whose ship it may touch.
- `problems` says in words what's wrong with a fleet, and never blocks.
- Losses are kept by name, not in a list, so two presses at once don't undo each other.

**To copy it:** the operations and `mayDo`. The limits and points are the book's: read them from the pack.
**Watch out:** keep it flat: ships with weapons with counters are quickly too deep to arrive.

**Example tutorial:** (1) Open "Fleet battles" and press "Build a fleet". (2) Take one big ship and watch the points. (3) Add small craft until something is said to be too much, and take it off. (4) Start a battle and move one band closer. (5) Fire, and take the enemy's loss off.

**Tests:** `tests/test_ln_fleet.mjs`.

## Solo page with a diary (Lancer)

**What it does:** Ask a question with things that help or hinder, draw two words, see what an enemy does, mix a new mission from the book's hooks. Every answer can go in a diary.
**Take it when:** a small solo book has a few procedures instead of many tables. **Skip it when:** it has dozens of tables: take the solo page and table chains.
**Where:** `docs/worlds/lancer/solo.js` (`view`), `docs/worlds/lancer/solorules.js` (`answerOf`, `prompt`, `mix`, `write`, `undo`)

**How it works:**
- The diary is kept on the device and, if you choose a campaign, in its roll log too. Undo takes it out of both.
- Mixing counts sentences. Where your own wording breaks them differently from the print, the pack says so (`sentences`) and the player picks by hand.

**To copy it:** the diary; the procedures belong to the book.
**Watch out:** what the book leaves open stays open. Say so and point to the rules, invent none.

**Example tutorial:** (1) Open "Solo" and type "Is the gate guarded?" (2) Add one thing that makes a yes likelier. (3) Press "Ask". (4) Draw two words and decide what they mean here. (5) Read your diary.

**Tests:** `tests/test_ln_solo.mjs`.
