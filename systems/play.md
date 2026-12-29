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
| Several people press buttons on one shared thing | Shared state with one writer (acts) |
| Costs, loot and points end up on the right sheet | Rewards, costs and the sheet |
| A table row that leads to another table, a fight or a gift | Roll tables that do things |
| Countdown clocks and "everyone rolls" | Gauges and group rolls |
| Changes show up within seconds, and "your turn" on any page | Live updates and turn alerts |
| "Last time..." written from what happened | Session write-up |

## Dice text roller

**What it does:** Turns "2d6+3" into a total and the separate dice.
**Take it when:** any game with damage, healing or table dice. **Skip it when:** the game only ever rolls one fixed check.
**Where:**
- `docs/worlds/astroprisma/dice.js` (`roll`, `die`, `fits`, `rowFor`, `onTable`): several terms, minus, tens-and-units dice (d66). Returns `{ total, dice, text }`.
- `docs/worlds/astroprisma/oracle.js` (`parseDice`, `rollDice`): checks what a person typed first, with a limit on dice and sides.
- `docs/worlds/cthulhu/dice.js` (`roll`, `cleanDice`, `isDice`, `damage`): also `max: true`, where every die shows its highest. Status: being built.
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

Cthulhu and Teens in Space: Status: being built.

**How it works:**
- Percentile: one units die, one or more tens dice. A bonus keeps the lowest result, a penalty the highest. Two zeroes read as 100. The difficulty divides the number needed; the level of success still goes by the full skill.
- `luckFor` says how many points would turn a failure into a success, or 0 when they can't.
- Two-sided: `tie` decides who wins a draw: `'fail'` (the roller loses), `'player'`, or `'again'` (roll again).
- Exploding: a die on its highest rolls again. With a target it stops as soon as the target is reached. A die can also count as half, or always as 1.
- How well it went comes out of the pack (bands with `from`, `to` and a text), not out of the code.

**To copy it:** take the one function and `die`. `check`, `challenge` and `rollDice` don't touch the page or saved things. `hit` and `statOf` read the game's data (`TS`).
**Watch out:**
- Say what a tie does in one place. In Astroprisma it's a house rule, and an enemy's roll uses the other value.
- Exploding dice need a stop (`rollDice` has a guard of 200 rounds).
- No game uses a pool that counts successes yet ("roll 6 dice, count the 5s"). The starter `systems/starters/dice.js` has one (`pool`), and all the checks above without any game in them.

**Tests:** `tests/test_teensinspace.mjs`, `tests/test_ap_dock.mjs`. Percentile: `tests/test_cthulhu.mjs`.

## Testable dice and "I roll my own dice"

**What it does:** Every roll goes through one function, so a test can say what the dice show, and a player with real dice can type the numbers in.
**Take it when:** always for the first half. The second half for tables that like real dice.
**Where:**
- `docs/worlds/astroprisma/dice.js` (`die`, `ownDice`, `queueDice`, `diceLeft`, `clearDice`, `randomSince`, `onDice`, `_resetDice`)
- `docs/worlds/astroprisma/fight.js` (`_dice`): fixed dice for the whole fight engine
- `docs/worlds/dnd/combat/tracker.js` (`begin`): takes `rnd` and `now` as options

**How it works:**
- Pure functions take the die as their last option, with a real one as default: `check(50, { rng: n => 4 })`.
- Tests hand in a fixed row: `const seq = a => { let i = 0; return () => a[i++ % a.length]; };`
- Own dice: typed numbers wait in a queue on this device. Each die takes the first number that fits it; one that's too big waits for a bigger die. When none are left the site rolls, and says so.
- `onDice` tells the page when the queue changes.

**To copy it:** decide on day one that nothing calls `Math.random` except your own `die`.
**Watch out:**
- **Two conventions in this repo.** Astroprisma and Cthulhu hand over a die: `n => 1..n`. Teens in Space, `docs/worlds/dnd/combat/rollparse.js` and `docs/worlds/dnd/rules/look.js` hand over `Math.random`: 0 up to 1. Mix them up and you get wrong numbers, not an error. New games: use `n => 1..n`.
- Own dice only work on the device where the roll is made. In a fight run by someone else, the runner's device rolls.
- The time is a kind of randomness too: hand in `now`, as the tracker does.

**Tests:** `tests/test_ap_dock.mjs`, `tests/test_tracker.mjs`

## Roll buttons and the roll window

**What it does:** Press a skill on your sheet: the roll is made with your numbers, and the follow-up choices appear beside the result.
**Where:**
- `docs/worlds/cthulhu/sheet.js`: one click, result on the sheet. Difficulty and bonus dice are switches above the skills. Status: being built.
- `docs/worlds/teensinspace/dice.js` (`rollWindow`, `tray`): a window for rolls with many choices, and loose dice for the GM. Status: being built.
- `docs/worlds/astroprisma/oracle.js`: the check form in the dock, which reads the stat off the sheet.

**How it works:**
- One click: `rollFor(name, value)` rolls, keeps it as the last result, ticks the skill for improvement, and tells the table. The result then offers "push", or points to spend.
- Window: a small state object (`mode`, `stat`, ticked bonuses, tokens spent). Any change that affects the dice throws the old roll away. Nothing is saved until "Keep this result", which calls `done({ at, heat, said, mode, ok })` once.
- The sheet saves in `done`, so the window knows nothing about saving.

**Which version:** one click when a roll has at most two or three switches. The window when players pick extra dice, spend tokens after the roll, or attack and defend differ.
**To copy it:** the window needs `ask` from `docs/js/shared/ui.js` and your own stat functions. The modes, tokens and ship dice are that game's own.
**Watch out:**
- Guard "keep" against a double press (`kept`), or the cost is paid twice.
- Paid rerolls: keep what was paid when the roll is thrown away.
- Offer only the bonuses that can apply to this stat (`extras`).

**Tests:** `tests/test_teensinspace.mjs` tests the sums, not the window.

## Roll log for the table

**What it does:** Everyone in the campaign sees the latest rolls, with who made them.
**Where:**
- `docs/worlds/cthulhu/table.js` (`say`): one saved item per person per campaign with their last 25 rolls. Status: being built.
- `docs/worlds/teensinspace/store.js` (`tellRoll`): one saved item per roll; you keep your newest 12. Status: being built.
- `docs/worlds/astroprisma/oracle.js` (`overflow`): one item per question or roll, your newest 150, each public or private.

**How it works:**
- A saved thing of kind `a`: `{ g: 'mygame', t: 'roll', v: '<campaign>', name: 'Ann', said: 'Climb: 34, success', at: 1700000000000 }`.
- `see` lists who gets it: the GM and the players. A private one has `see: 'none'` and never leaves for the others.
- Everyone writes only their own items, so two people rolling at once never clash. The page puts all of them together, sorted by `at`.
- Each person clears away their own old ones.

**Hidden or public:** Astroprisma has a public/private switch per roll, remembered on the device. Cthulhu and Teens in Space show every logged roll. A Teens in Space GM's loose dice (`tray`) aren't logged at all. D&D has no roll log: the site shows only initiative, and the GM's roll tables stay with the GM.
**To copy it:** one item per person is the least to store. One per roll is better if a roll can be deleted, made private or put in the journal.
**Watch out:**
- Hide by not sending (`see`), never by leaving it off the page. What is sent can be read.
- When people join the campaign, `see` of the older items doesn't change by itself (`settle` in `docs/worlds/teensinspace/store.js` does it for that game).
- Rolls are made in the player's own browser. It's a friends' table, not proof against cheating.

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

**Tests:** `tests/test_ap_dock.mjs`

## Solo page and table chains (Cyberpunk RED)

**What it does:** One page for a night without a game master: a yes/no question with odds, words for an open question, morale, a clock made of dice, tables that lead on to the next one (a date, a gun, a headline), and every other list with a roll button. What the dice say is kept as notes on the device.
**Take it when:** a book has rules for playing alone, or many random tables. **Skip it when:** the game has one oracle table: the dock above is enough.
**Where:** `docs/worlds/cyberpunkred/solo.js` (`rollRow`, `rollAcross`, `onward`, `said`, `tick`, `gunNext`, `view`), `docs/worlds/cyberpunkred/solo.css`.

**How it works:**
- Everything is a table in the pack. A row that links to another table (`[[t:some-table]]`) is the way on: `onward(table, row)` gives the next ones, and the page offers "Roll on" and "Roll all the rest".
- `rollAcross` is for tables whose columns are the odds: one roll, read in the column of the chosen odds. `said(row)` leaves out the cells that are only the dice.
- A clock is a number of d6: roll them all, take away every 1, at none it happens (`tick`).
- Answers stay on the page while something else is rolled: keep them in state, because the page redraws itself.

**Watch out:** test that every table with dice covers each roll exactly once. A few books leave gaps or use odds and evens.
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
- The owner chose that the DM's tracker lives inside the story bubble's board. Players have a page of their own.

**Ally or summon:** there's no side to choose. Add it as another creature in the order ("Add to the fight").
**To copy it:** the sums at the top of the file (down to `asked`) hardly need the page. Replace `mods` (the initiative bonus), `CONDITIONS` and the stat block.
**Watch out:**
- Kind `r` belongs to D&D: only the site's DM, or whoever runs that D&D campaign, can write it. Another game saves its fight under kind `a`, and **kind `a` goes out whole**. Put what only the GM may know in a second item with `see: 'none'` (Astroprisma's `gm<id>`), and only words like "hurt" in the shared one.
- A turn left open during a break spoils the clock: one turn counts for 20 minutes at most, and there's a pause.
- A redraw while the GM is typing a number loses it. `trackerView` keeps the typed number and the cursor.
- Allow one running fight per campaign.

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

**Tests:** `tests/test_tracker.mjs`, `tests/test_live.mjs`

## Small turn tracker

**What it does:** A list in turn order with health, a wound state, "Next turn", hurt and heal, and adding people from the books.
**Take it when:** a new game needs something that works soon, or fights are short and rare.
**Where:** `docs/worlds/cthulhu/table.js` (`order`, `fighter`, `strike`). Status: being built.

**How it works:**
- Kept in the campaign: `fight: { on: true, round: 1, turn: '<key>', list: [{ key, ref, name, dex: 60, hp: 11, max: 11, foe: true, gun: false, state: '' }] }`.
- No initiative roll: `order` sorts by a stat every time it's drawn, so ticking "gun ready" moves someone up at once.
- Characters' health and state are read from their sheets. The GM only changes the others.
- `strike` gives health and the state in words ("major wound", "out cold", "dying", "dead").
- The damage box takes dice text as well as numbers.

**To copy it:** three small functions, one drawing function and a few click lines. Replace the sort and the wound rules.
**Watch out:**
- Enemy health is left off the players' page, but it **is** in the campaign item that goes to them. If it must be secret, see the tracker with a GM above.
- There's no undo and no "one turn back".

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

**Tests:** `tests/test_ap_fight.mjs` first, then `tests/test_ap_fight3.mjs`, `tests/test_ap_fight4.mjs`, `tests/test_ap_fight5.mjs` and `tests/test_ap_fight6.mjs`. Their opening comments list what went wrong at the table.

### Cyberpunk RED: a fight as data, and vehicles in it

**What it does:** One queue for people, foes, vehicles and things in the NET, one card in front with this Turn, and a garage whose vehicles drive into the fight and keep their dents.
**Where:**
- `docs/worlds/cyberpunkred/fightrules.js` (`play`, `plan`, `unit`, `arms`, `project`, `mayDo`, `vehicle`, `fits`, `motorpool`): everything as sums, no page
- `docs/worlds/cyberpunkred/fight.js` (`fightOf`, `resolve`, `undo`) with `docs/worlds/cyberpunkred/fight.css`; `docs/worlds/cyberpunkred/garage.js` (`view`) with `docs/worlds/cyberpunkred/garage.css`
- `docs/worlds/cyberpunkred/rules.js` (`diff`, `patch`, `flip`): a hit travels to a sheet as a small difference, and Undo is the same one backwards

**How it works:**
- An op is one thing somebody does, with its dice in it. `play(S, op)` gives a changed copy and a log with two texts: all of it for the GM, and what players may read. The same op with other dice is "Change the dice".
- The whole fight is in the GM's own secret item. The shared one gets `project()`: no numbers of foes, nothing of hidden ones, not even that it's their Turn.
- A player's phone rolls its own dice into the op and sends it as an act. Only the GM's page works it out, so the GM has to have the fight open.
- The numbers of a fight come from the pack (`rules/combat-time`, field `fight`), never from the code.

**Tests:** `tests/test_cpr_fight.mjs` (looks through everything a player is sent), `tests/test_cpr_garage.mjs`.

## Shared state with one writer (acts)

**What it does:** A campaign belongs to one person, and only they can save it. Everyone else's button press travels as a small note, which the owner's page puts in.
**Take it when:** players without a GM share a ship, a map or a fight. **Skip it when:** everybody only changes their own sheet.
**Where:**
- `docs/worlds/astroprisma/table.js` (`sendAct`, `actsFor`, `waiting`, `tidyActs`, `holdsVoyage`, `lease`, `crewAdds`): the full version, taken in by `docs/worlds/astroprisma/voyage.js`
- `docs/worlds/teensinspace/store.js` (`act`, `foldActs`, `actsOf`): the small version, for one number and a list. Status: being built.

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

**Tests:** `tests/test_rolls.mjs`, `tests/test_tables.mjs`, `tests/test_ap_voyage.mjs`

## Gauges and group rolls

**What it does:** A row of pips the GM fills ("the guards arrive at 4"), and one roll everybody has to make, where a number of failures sinks the group.
**Take it when:** any game with rising tension, long tasks or chases. It needs no fight rules.
**Where:** `docs/worlds/teensinspace/games.js` (`tableView`). Status: being built.

**How it works:**
- A gauge: `{ t: 'gauge', name: 'The ice cracks', size: 4, n: 1, high: false }`. The GM adds or takes one.
- A group roll is a gauge with `high: true` and a `target`. Each result is an item of its own (`{ t: 'hp', of, by, ok }`), so everyone can roll at once.
- The GM can fill in a result for someone who isn't there.
- The GM decides per gauge whether players see it. A hidden one isn't sent.

**To copy it:** a few functions inside `tableView`, plus `put` and `items` from `docs/worlds/teensinspace/store.js`.
**Watch out:** remove a gauge's results along with it. Everyone can only delete their own, so the others' pages do theirs later (`tidyUp`).
**Tests:** none for this part yet.

## Live updates and turn alerts

**What it does:** What one person does shows up for the others within seconds. A bar on every page says "your turn".
**Where:**
- `docs/js/shared/saved.js` (`book`): shared, use it as it is
- `docs/worlds/dnd/characters/live.js` (`watch`) and `docs/worlds/dnd/combat/tracker.js`: D&D's fast beat, and the fight bar on other pages
- `docs/js/story/pings.js` (`tells`, `hears`, `pingBox`): who gets that bar. Only the campaign's party, only in that game's own book, never for a deleted or finished campaign or a fight left alone for 12 hours. The DM switches it per campaign on the Party page. Whoever runs the fight only hears of what players ask. Tests: `tests/test_pings.mjs`
- `docs/worlds/teensinspace/games.js` (`live`): the shortest good example. Status: being built.
- `docs/worlds/astroprisma/fight.js` (`turnOf`) and `docs/worlds/astroprisma/voyage.js` (`everywhere`): alerts on every page of the game, drawn by the dock

**How it works:**
- There's no open line to the server: pages ask again every few seconds. `book.fresh(ms)` asks unless it did less than `ms` ago. `book.listen(f)` runs `f` when something changed and returns the way to stop.
- `book.soon(120)` sends now instead of after the usual pause. Use it for anything somebody waits for.
- How often, today: 1.5 seconds in an Astroprisma fight, 3 in D&D's tracker, 4 in a Cthulhu fight, 10 in Teens in Space.
- Starting a fight doesn't move players to it. They get a bar with a button, highlighted on their turn (the owner's choice).
- An alert has a key that changes every turn, so closing it hides only this one.

**To copy it:** `live` from Teens in Space: about five lines.
**Watch out:**
- `book.live` is faster, but only brings what D&D uses (kinds `n` and `r`). A new game saves under kind `a`, so it needs `book.fresh`.
- Never redraw while someone is typing or has a window open. Remember that something is new, and draw afterwards.
- Stop the timer and the listener when the page is gone (`root.isConnected`), and ask nothing while the tab is hidden.
- Ask fast only while a fight is on or an act is waiting.

**Tests:** `tests/test_live.mjs`, `tests/test_ap_table.mjs`. Browser tests always need a stop system.

## Session write-up

**What it does:** One press writes "last time": places and people shown, fights finished, treasure, a new level. The GM changes it and may show it to the players.
**Where:** `docs/js/story/session.js` (`writeSession`, `writeUp`, `snapNow`, `lastSnap`)

**How it works:**
- `snapNow` notes where things stand: `{ at, seen: [ids], done: ['bubble:0'], lv, purse }`. The write-up is the difference with the last one. Nothing is guessed.
- The last one is kept on the campaign (`snap`), or in the browser for the first campaign.
- Below it, for the GM only: what players wrote since then, by subject and by player, only what they share.

**To copy it:** it works on D&D's storyboard. The idea (keep a snapshot, compare, let the GM edit) fits any game: list what your campaign saves and compare that. Games with a journal that writes itself (Astroprisma, Cthulhu) need it less.
**Watch out:** save the new snapshot only when the write-up is saved, or a cancelled one loses a session.
**Tests:** none of its own.

Ideas that aren't built yet: [ideas.md](ideas.md).

## A dungeon in first person, floor by floor (Cyberpunk RED netruns)

**What it is:** a shaft of floors that one player goes down while the game master, or the site, plays what lives there. Drawn on a canvas out of glyphs, without any pictures.
**Take it when:** one character explores something hidden step by step and the rest should not know what's below.

**Where:**
- `docs/worlds/cyberpunkred/netrules.js` (`generate`, `price`, `begin`, `act`, `view`): sums only. `act` gives a changed run, `view` gives what the player may know
- `docs/worlds/cyberpunkred/net.js` (`openRun`, `step`, `takeTolls`) with `docs/worlds/cyberpunkred/net.css`: the pages
- `docs/worlds/cyberpunkred/netscene.js` (`scene`, `portrait`, `drizzle`): only the drawing

**How it works:** the whole run is a secret item; beside it goes a shared one made with `view`. What a run costs the character comes back as numbered tolls, so none counts twice.
**Watch out:** enemies that hunt stand closer to the camera than things that lie there, or nothing looks dangerous on a big screen.
**Tests:** `tests/test_cpr_net.mjs` (it plants a leak and must fail).
