# Foundation: what every world book stands on

The parts below the games: the shelf, pages, private packs, signing in, saving, who sees what, live updates, small screen helpers, files and tests.
Most of it is SHARED code: import it, never copy it. The rest is COPIED: each game has its own version in its own folder.
Folder rules and the steps for a new game are in `docs/worlds/README.md`. Read that first. This chapter says which systems exist and where they bite.

**Shared, import it:** `docs/js/shared/cloud.js`, `docs/js/shared/saved.js`, `docs/js/shared/savedrules.js`, `docs/js/shared/page.js`, `docs/js/shared/text.js`, `docs/js/shared/ui.js`, `docs/js/shared/textlinks.js`, `docs/js/shared/music.js`, `docs/js/shared/bookpdf.js`, `docs/js/shared/zip.js`, `docs/js/shared/view.js`, `tools/site/browser.mjs`.
**In the shared folder, but still D&D's, don't import:** `docs/js/shared/world.js`, `docs/js/shared/mine.js`, `docs/js/shared/marks.js`, `docs/js/shared/prefs.js`.
**Copied, one per game:** `world.js`, `pages.js`, `data.js`, the store file, styles, tests.
**Never import from another game's folder.** `tests/test_layout.mjs` fails on it.

## Which one to take

| Need | Entry | Shared or copied |
|---|---|---|
| Put a new game on the shelf, give it pages and a menu | Shelf, book and pages | shared shelf, copied pages |
| Bought content that isn't in the repo, one pack per book, expansions | Private packs and expansions | shared server, copied merge |
| Show pack text with bold, lists, tables, links and page numbers | Book text and page labels | copied |
| Codes, DM and players, inviting people; a code opens every game | Sign-in, roles and access | shared |
| Save characters, campaigns, notes, pictures; work without a connection | Saving, offline first | shared |
| Take back the last change, or one whole step over many things | Undo and redo | shared, or copied |
| Hide things from players for real | Who sees what | shared, plus a copied pattern |
| Several people change one campaign, ship or fight; a game master changes a player's sheet | Two people at once | shared merge, copied pattern |
| Others' changes show up within seconds | Live updates | shared, timer copied |
| A file of the site doesn't load, or old and new files mix after an update | When a file doesn't arrive | shared, small copied part |
| See the site as one of the players | Player view | shared, nothing to do |
| Settings that follow a person | Settings and themes | D&D only |
| Bookmarks and private notes | Bookmarks and My book | D&D only |
| Names in text become links | Automatic name links | shared |
| Dialogs, menus, toasts, dragging, icons | Screen helpers | shared |
| A button that opens the owner's own PDF at a page | Own-PDF page links | shared, feed is D&D's |
| Music that plays on while turning pages | Music player | shared |
| Download, import, back up, make a zip | Files, backups and zip | mixed |
| A character as one line of text, a QR code | Share codes and QR | copied |
| Check it all works | Tests and page checks | shared tools, copied tests |
| One example of a whole game's base, with feature files that arrive when opened | A game's foundation in seven files (Cyberpunk RED) | copied |
| The same for a game whose copies between players nest deeply | A foundation with sheets sent as text (Lancer) | copied |

## Shelf, book and pages
**What it does:** The first page is a shelf of 3D books. Pressing one opens its cover and lists the person's campaigns. A button goes in. Each book then has its own menu, colours and addresses.
**Take it when:** always. Every game is a book.
**Where:**
- `docs/js/shelf/books.js` (`BOOKS`, `bookOf`, `mayOpen`): SHARED, the one list of games.
- `docs/js/shelf/shelf.js` (`shelfPage`): SHARED, draws the shelf.
- `docs/js/shelf/campaigns.js` (`campaignsPage`, `lastUsed`, `byGenre`): SHARED, every game's campaigns on one page (`#/campaigns`), by the `genre` in `books.js`, last used first. A new game needs nothing more than `genre` and `campaigns()`.
- `docs/js/shelf/characters.js` (`charactersPage`, `ownOf`): SHARED, somebody's own characters from every game (`#/characters`), also the DM's. It reads the characters every game keeps online; a game's line in `books.js` adds `sheets` (the address of its list; a sheet opens at `<sheets>/<id>`) and `says` (what to say about one).
- `docs/js/app.js`: SHARED, reads the address and asks the open book for the page.
- `docs/js/shared/page.js` (`view`, `setTitle`, `copy`, `flash`, `$`) and `docs/js/shared/text.js` (`esc`): SHARED.
- A new book starts from the folder `docs/worlds/_template/`: COPY it. The full example beside it is `docs/worlds/cyberpunkred/pages.js`, `docs/worlds/cyberpunkred/data.js` and `docs/worlds/cyberpunkred/store.js`.
- Other worked examples: `docs/worlds/astroprisma/pages.js`, `docs/worlds/dnd/pages.js`, `docs/worlds/cthulhu/pages.js`, `docs/worlds/teensinspace/pages.js`.
- Each world's signpost: `docs/worlds/dnd/world.js` (much open data), `docs/worlds/astroprisma/world.js` (none), `docs/worlds/cthulhu/world.js`, `docs/worlds/teensinspace/world.js`.

**How it works:**
- A book on the shelf: `{ id: 'mygame', name: 'My Game', genre: 'Fantasy', sheets: '#/mg/heroes', says: c => [c.job], cover: '#123', trim: '#fc0', back: 'One line.', about: 'Longer.', at: 'mg', enter: '#/mg', story: '#/mg/campaigns', locked: true, world: () => import(...), coverPic, art }`. `{ dark: true }` is a black book that says nothing.
- `locked` means: only for people signed in with a code. Every code opens every book. Two more fields for special cases: `sheet`, when one sheet's address isn't
  `<sheets>/<id>`, and `manage`, when campaigns aren't managed at `story`.
- `bookOf` picks the book by the first part of the address (`#/mg/...`). No match means D&D.
- `app.js` loads the game's `pages.js` once, calls `open` once, then for each page `prepare`, `sectionOf` and `show`. The menu comes from `nav`.
- `pages.js` must export `nav`, `open`, `prepare`, `show`, `sectionOf`, `campaigns`, `choose`. `PAGES` is a table: address part to function `(parts, params, site)`.
- `characters` is an optional export, for the shelf's page with somebody's own characters. Without it that page reads the saved characters by itself (`ownOf`).
- "/" puts the cursor in the page's search field, in every book (`docs/js/app.js`). The field has to be an `input` of type `search`.
- `campaigns` gives the shelf `[{ id, name, over, chars: ['Ann'] }]`. `choose` remembers which one the shelf's button wants, and `prepare` then sends the person there.
- `prepare` returns false when it moved the person to another address. `show` returns false for a page that doesn't exist.
- `open` adds the game's stylesheet and reads the packs. `document.body.dataset.book` is the game's id, so styles can start with `body[data-book="mygame"]`.
- The game's front page: cover picture, "continue where you left off" and what's in the books. The fullest one is `home` with `continueHtml` in `docs/worlds/astroprisma/pages.js`.
  Also worth copying: `home` in `docs/worlds/cthulhu/pages.js`, with a "Go on with" button, the number of open leads, your characters, and counts of what's in the packs.

**To copy it:** the template folder, then add your entry in `books.js`. `coverPic` fetches a bought cover out of a private pack, so only people signed in with a code see it. `art` is our own drawing for everyone else.
**Watch out:**
- Keep `const PAGES = {` with one page per line, indented two spaces. `tests/test_shelf.mjs` reads it as text, and checks that every link to `#/mg/...` in the code leads to a listed page.
- The word for its campaigns ("campaigns" or "voyages") is in `wordOf` in `books.js`.
- Packs may arrive after the book opened. Try `load` again in `prepare` while there is no content, as all four newer games do.
- On a phone the menu scrolls sideways. Copy the few lines that bring the active section into view (`showActive` in Astroprisma).
- `location.hash` may change while you wait for something. Compare it before drawing.
- Prefix every style name with your two letters. `docs/css/story.css` stays loaded once any page asked for it, and clashes then show.

**Example tutorial:** (1) Open the first page of the site and sign in with your code. (2) Press a book. Its cover opens, and you see your campaigns in it, or
"None yet." (3) Press "Go into the World Book". The menu at the top now belongs to this game, and so do the colours. (4) Open a page with a search field and press
the "/" key: the cursor jumps into the field. (5) Go back to the shelf and open another book. Notice that the menu and the colours are different: each book is a place of its own.
**Tests:** `tests/test_shelf.mjs`, `tests/test_shelf_campaigns.mjs`, `tests/test_shelf_characters.mjs`, `tests/test_layout.mjs`.

## Private packs and expansions
**What it does:** Bought content lives in the online database, one pack per book, and reaches only people signed in with a code. Adding an expansion is sending one more pack. No code changes.
**Take it when:** any content comes from a bought book. **Skip it when:** the content is openly licensed. Then it can be JSON in the world's folder, listed in `DATA` in `world.js`.
**Where:**
- Server, SHARED: `cloud/worker.js` (`GAMES`, `packOk`, `getPack`, `savePack`).
- Browser, SHARED: `docs/js/shared/cloud.js` (`cloud.shared`, `cloud.mine`, `cloud.packsReady`, `cloud.share`, `cloud.unshare`).
- Merging, COPY one: `docs/worlds/astroprisma/data.js` (`load`, `build`, `get`, `LISTS`). Also `docs/worlds/cthulhu/data.js`, `docs/worlds/teensinspace/data.js` and `docs/worlds/cyberpunkred/data.js` (`load`, `more`, `build`, `hidden`).
- D&D's own way: `docs/worlds/dnd/characters/packs.js` (`tidyPack`, `tidyMech`, `checkPack`, `withoutRepeats`) and `rulesWith` in `docs/worlds/dnd/characters/players.js`.

**How it works:**
- A pack: `{ format: 'world-book-pack', game: 'mygame', name: 'Core', book: { id: 'core', name: 'Core', short: 'Core', n: 0 }, part: 1, gear: [{ id: 'lamp', name: 'Lamp', page: 12 }] }`.
- The pack's id decides who gets it. `game-<id>-<book>`, and D&D's `books-private...`, `...-private` and `dm-full-...`: everybody with a code.
  Any other `dm-...`: the DM, and whoever runs that campaign (read through `cloud.mine`).
- A pack whose id starts with `dm-` must have the format `world-book-dm`, every other one `world-book-pack`. The server refuses the wrong one.
- The browser fetches the list of packs, then only the ones whose `changed` differs. They are kept in IndexedDB.
- `load` waits for `packsReady`, takes the packs with its own `game`, asks the server once if there are none, and calls `build`.
- `build` sorts by book number and part, then puts all entries into one object (`AP`, `COC`, `TS`, `CPR`) with lists and an index by id. Every entry gets `src`, the book it came from.
- Same `id` in a later book replaces the earlier entry.
- `more` in the data files of Cthulhu and Cyberpunk RED asks for changed packs, at most once a minute, and says whether the book is different now. `pages.js` then draws the page
  again, but not while a window is open or somebody is in a field.

| Version | Pick it for |
|---|---|
| Astroprisma `build` | expansions that also ADD rows to a table (`add: true`), and single things beside the lists (a map, a sheet) |
| Cthulhu `build` | free rules as book 0 that a bought rulebook later takes over; a list whose entries have no id |
| Teens in Space `build` | the shortest version |
| Cyberpunk RED `build` | many books: two parts of one book about the same thing are joined, and the hidden packs of published campaigns are read along (`hidden`) |
| D&D `tidyPack` | packs made by players or loaded from files: every field is cleaned, unknown ones dropped, each class tried out in `checkPack` |

**To copy it:** take a whole `data.js` and change `LISTS`, the object's name and the game id. Add the game to `GAMES` in the worker, or no player gets its packs.
**Watch out:**
- The game id has no hyphen: the server reads it from `game-<id>-` up to the next hyphen.
- Whoever is signed in gets the packs of every game, in one list. Take only your own: check `game`, as each `data.js` does and `ours` in `docs/worlds/dnd/characters/games.js` does for D&D.
- Everybody with a code gets the whole pack, the game master's part too. So a published campaign's hidden parts (secrets, what comes next)
  never go in it (the owner, 2026-12-28). Put them in a pack of their own, `dm-<id>-<campaign>`: only the DM gets those, and the players the DM lets run
  that campaign, through `cloud.mine`. `letRun` in `docs/worlds/cyberpunkred/store.js` saves who may, and `mayRun` in the worker checks it.
- A number at the end of `dm-<id>-<campaign>-2` is read as the part. So a campaign's own id must not end in a dash and a number.
- `cloud.share` takes about 900,000 characters. The private pack loader sends bigger ones in pieces, up to 2,000,000 bytes. There can be 90 packs in all.
- Nothing checks a game's pack on the way in. Skip entries that aren't objects or have no id, as `build` does.

**Example tutorial:** none of its own: nobody handles a pack on the page, they only see that a book has its content. "Sign-in, roles and access" shows how somebody gets in,
and "Book text and page labels" shows what an entry out of a pack looks like.
**Tests:** the first half of `tests/test_astroprisma.mjs` and `tests/test_teensinspace.mjs`; `tests/test_packs.mjs` for cleaning odd input; `cloud/test_cloud.mjs` for who gets which pack.

## Book text and page labels
**What it does:** Turns short pack text into safe HTML with bold, lists, headings and tables, links entries to each other, and shows "Core p.12" beside an entry.
**Take it when:** pack entries hold more than a line of text.
**Where:** COPY one:
- `docs/worlds/astroprisma/data.js` (`md`, `brief`, `pageOf`, `pageTag`, `cost`).
- `docs/worlds/cthulhu/data.js` (`md`, `find`, `link`, `href`, `grid`, `plain`, `brief`, `pageTag`, `picOf`, `img`).
- `docs/worlds/cyberpunkred/data.js` (`md`, `inline`, `cells`, `find`, `linkTo`, `pageTag`, `picOf`, `img`): like Cthulhu's.
- `docs/worlds/teensinspace/data.js` (`md`, `span`, `within`, `plural`).

**How it works:**
- Links between entries are written `[[g:lamp]]` or `[[g:lamp|the lamp]]`. The letter is the kind of list, `LINK` says which list and which address it goes to.
- Text goes through `esc` before any formatting.
- `brief` cuts text to one line for lists, with the link marks taken out.

**To copy it:** Cthulhu's is the most complete. An unknown link becomes plain text, any kind is tried, and tables scroll sideways on a phone (`grid`). Teens in Space is for text without links or tables. Replace `LINK` and the style names.
**Watch out:** a link to the wrong kind of list is a common pack mistake. Astroprisma, Cthulhu and Cyberpunk RED fall back to the other lists. A pack check script should still report it.
**Example tutorial:** (1) Open the look-up pages of a game and choose an entry, say "Storm lamp". (2) In its text, find a word that is a link, such as "lamp oil", and press it:
you're at that entry. (3) Press your browser's back button to return. (4) Look for the small label with a book's name and a page, such as "Core p.12". It says where this is
printed, so you can read more in your own book. A name that isn't a link has no entry here.
**Tests:** `tests/test_astroprisma.mjs`, `tests/test_teensinspace.mjs`.

## Sign-in, roles and access
**What it does:** Everyone signs in on the shelf with a code. The DM has a master code and gives each player a code. A code opens every World Book (the owner, 2026-12-28). The DM says which campaigns they play in, and any player can start their own.
**Take it when:** always. A game never makes its own sign-in.
**Where:** all SHARED:
- `docs/js/shelf/shelf.js` (sign-in form), `docs/js/shelf/access.js` (`access`, the DM's screen).
- `docs/js/story/campaigns.js` (`newCampaign`, and inside it `askPeople` and `welcome`): D&D's window for a new campaign, where the DM can add new people at once.
- `docs/js/shared/cloud.js` (`cloud.who`, `cloud.available`, `cloud.savePlayer`, `cloud.removePlayer`).
- `cloud/worker.js` (`signIn`, `all`, `mates`, `rolesFor`, `packOk`, `savePlayer`), tables in `cloud/schema.sql`.
- D&D's part of it: `docs/worlds/dnd/characters/players.js` (`signIn`, `signOut`, `gate`, `isDM`, `randomCode`, `showCode`). The shelf always asks D&D's book for these.

**How it works:**
- `cloud.who()` gives `{ me: { role, id, name, games }, players, mates, off }`, or null when signed out. The DM is number 0. `off` means the code stopped working.
- `players` is only for the DM, with codes. `mates` is for players: the other players' names and games, so they can invite friends.
- Whether a game opens: `mayOpen` in the browser, and `GAMES` in the Worker: everyone with a code has every game in that list. A new game is added there.
- Everyone with a code also has D&D's books. What nobody but the DM gets: packs whose name starts with `dm-` (not `dm-full-`).
- A player who runs a published campaign gets its hidden pack, and only that one: `rolesFor` for D&D, `mayRun` for the other games.
- Twenty wrong codes in ten minutes from one connection, and the server refuses for a while.
- In a game with a rotating game master, whoever makes the campaign runs it, not the DM. See `isGm` and `guests` in `docs/worlds/teensinspace/store.js`.
- Inviting: "Players and access" adds a player with a random code already filled in. "Copy an invitation" copies a message with the code and the site's address, ready to send.
- While making a D&D campaign the DM can add people in the same window, and then gets a text to copy for each. If the first campaign is open to everyone, it offers to keep them out of it.
- A code has at least 6 letters or digits. Capitals, spaces and dashes don't matter. No two people share one, and it's never the master code. A new code stops the old one once it's saved.
- There can be 60 players. One who still has characters can't be removed. Removing one deletes their other items.

**To copy it:** nothing. Write a few one-line helpers of your own (`me`, `signedIn`, `isDm`, `personName`), like the top of the Teens in Space store.
**Watch out:**
- Always test `cloud.who() && !cloud.who().off`.
- The player list for invitations differs by role. Join `players` and `mates`, and keep only those whose `games` has yours (everybody, once your game is in `GAMES`).
- The "Players and access" screen puts players in D&D campaigns only (`putIn` in `docs/worlds/dnd/pages.js`). Your game needs its own way to invite.
- Only the DM makes codes. A player who starts a campaign can invite only people who already have one.
- A page that hides something is a courtesy. Only what the server doesn't send is really hidden.

**Example tutorial:** (1) As the DM, sign in on the shelf, open the menu "Signed in as the DM" and press "Players and access". (2) Under "New player" type "Ann". A code is already there.
(3) Press "Add player". Ann is in the list now. (4) Press "Copy an invitation" beside her name and paste it in a message to her. (5) Ann opens the address and types her code.
She can open every World Book, but what a campaign keeps hidden stays hidden from her. If she loses the code, press "New code", then "Save".
**Tests:** `cloud/test_cloud.mjs`: codes, players, and who gets a game's packs, with a code and without. The windows have no test.

## Saving, offline first
**What it does:** Everything a person makes shows at once, is kept in the browser, and goes online a moment later. Without a connection it waits and is sent later. It works on every device they sign in on.
**Take it when:** always.
**Where:** SHARED: `docs/js/shared/cloud.js` for characters, `docs/js/shared/saved.js` (`book`, `Book`, `newId`) for everything else, `docs/js/shared/savedrules.js` (`tidy`, `KINDS`). COPY the idea of one store file: `docs/worlds/teensinspace/store.js` is the clearest, `docs/worlds/cyberpunkred/store.js` the fullest.
**How it works:**
- Characters: `cloud.put(id, { game: 'mygame', character: { id, name: 'Ann' } }, owner)`. Read them with `cloud.items()` and `cloud.get`, and keep only your own `game`.
- Everything else is an item of kind `a`: `book.put({ id: newId(), kind: 'a', see: [0, 3], d: { g: 'mygame', t: 'camp', name: 'Harbour', who: [3] } }, { undo: false })`. `g` is the game, `t` what it is.
- `book.put` merges `d` into what's there, field by field at the top level. `book.get`, `book.all('a')`, `book.remove`, `book.mine`, `book.undo`, `book.redo`.
- `book.soon(120)` sends sooner, for when someone is waiting. `await book.ready()` before the first read.
- The other players don't get someone's character. So a character aboard a campaign has a second, shared copy as an item (`t: 'pc'`). See `saveChar`, `share` and `crewOf` in the Teens in Space store.
- Pictures: `shrink` from `docs/js/shared/ui.js`, then `book.addPicture(blob)` gives an id. Save it in a field called `pic` or `face`. `book.picture(id)` gives an address to show.
- `new Book(3)` is a book that saves nothing, for tests and example campaigns.
- What the server refuses for good is marked `stuck`, and isn't sent again until somebody changes it.
- Notes written under another code and never sent are offered as a download when somebody else signs in on that browser.

**To copy it:** start your store with the item helpers `items`, `put` and `seeFor`, then add one function per thing you save. No page code in it, so Node can test it.
**Watch out:**
- Character ids: 1 to 12 lower-case letters and digits. Item ids: 6 to 24. A longer one is refused, so cut ids you build out of others.
- `cloud` doesn't send a character without a `name` or `cls`. A nameless one stays on that device.
- What's saved in kind `a` is cut silently: 600 entries a list, 300 fields an object, 20,000 characters a text, 7 levels deep, field names only from letters, digits, `_`, `:` and `-`. The server refuses an item over 130,000 characters.
- A long campaign grows. Cap every list (`slice(-300)`) and give logs their own items.
- Only the owner can change an item. The DM can delete a shared one but not edit it.
- 60 characters a person, over all games together.
- An unused picture is deleted after a month, and only `pic` and `face` at the top of an item count as used.
- The "Saved online" note is put on the page by D&D's `gate`, so the other games don't show it by themselves. `cloud.listen` keeps one listener, so calling it takes the note away from D&D.

**Example tutorial:** (1) Sign in and make something small, such as a note called "Buy rope". There is no save button: it shows at once. (2) Wait a few seconds and open the
site on your phone, with the same code. The note is there too. (3) Turn off the phone's internet while the page is open, and change the note to "Buy two ropes". It still works.
(4) Turn the internet on again and wait half a minute. (5) Look on the computer: it says "Buy two ropes" there as well.
**Tests:** `tests/test_story.mjs`, `tests/test_teensinspace.mjs` (with `Book`), `cloud/test_cloud.mjs`.

## Undo and redo
**What it does:** One press takes back the last change, and another does it again. That can be one deleted note with everything in it, or one whole action that touched many things.
The change goes to everybody else too.
**Take it when:** people move, edit and delete many things on a board or a map. **Skip it when:** the changes are game events, such as damage or money. Those need a reversal of
their own, see "Two people at once".
**Where:**
- SHARED, one save is one step: `docs/js/shared/saved.js` (`put`, `remove`, `undo`, `redo` of `Book`). Used through the story object in `docs/js/story/storycore.js` (`put`, `undo`, `redo`),
  `docs/worlds/cthulhu/story.js` (`undo`, `redo`) and `docs/worlds/teensinspace/story.js` (`undo`, `redo`).
- COPY, one action is one step: `docs/worlds/cyberpunkred/pins.js` (`Steps`), used in `docs/worlds/cyberpunkred/city.js`.

**How it works, one save is one step:**
- One `book.put(list)` is one step, however many items are in the list. With `{ undo: false }` it isn't a step at all.
- The story's `put(x, once)`: give the same object `once` along during one stretch of typing, and all of it is one step.
- Up to 200 steps, in memory only. Reloading the page or signing in as somebody else empties them.
- Undo is a new save with the old contents, so it follows the same rights and merging as any other change.

**How it works, one action is one step:**
- `steps.do('Moved 4 pins', () => { ... })` compares all your items in the campaign before and after. It keeps `[id, was, now]` for each one that changed. New code needs no undo of its own.
- `steps.go()` takes the last step back, `steps.go(false)` does it again. Both return the words of the step, for a message such as "Taken back: Moved 4 pins".
- Only the fields the step changed are put back. Then `settle` works out again who sees what. 60 steps, in memory only.

| Version | Pick it for |
|---|---|
| `book.undo` | each action is one save, as on a storyboard |
| `Steps` | one button makes or changes several things in several saves, or you want to say what was taken back |

**To copy it:** for the first, nothing: put `{ undo: false }` on everything the page saves by itself. For the second take `Steps` with `flat`, which says which items it compares:
your own in this campaign, without notes to others, rolls and copies of sheets. It leans on `settle` of the same game.
**Watch out:**
- Something of somebody else's that was deleted can't be brought back.
- In a game with items of kind `a`, `book.undo` puts the item back but doesn't work out who sees what hangs on it. Call your `settle` after it, as Cthulhu and Teens in Space do.
- Put back only the changed fields, or somebody's later change to the same item is lost.
- Changes to other people's things aren't in `Steps`: those are notes to their page.

**Example tutorial:** (1) Open a D&D storyboard you may change and make a place called "Old mill". (2) Drag it to the other side. (3) Press Ctrl+Z (Cmd+Z on a Mac): it's back where it was.
(4) Press Ctrl+Y: it moves again. (5) Now delete the mill. A message appears with an "Undo" button. Press it, and the mill is back.
(6) Reload the page and press Ctrl+Z once more: there's nothing to undo. Your things are saved, but the list of steps isn't.
**Tests:** `tests/test_story.mjs`, and `tests/test_cpr_city.mjs` for `Steps`.

## Who sees what
**What it does:** Hidden things never reach a player's browser. The server sends each person only what they may see.
**Take it when:** there is a game master with secrets, or players with private notes. **Skip it when:** everybody at the table sees everything. Then name the whole table in `see`.
**Where:**
- SHARED: `docs/js/shared/savedrules.js` (`sees`, `seeOf`, `viewFor`, `viewAs`), used by the site and by `cloud/worker.js`.
- COPY the pattern: `docs/worlds/teensinspace/store.js` (`table`, `seeFor`, `put`, `settle`), or `docs/worlds/cyberpunkred/store.js` (`table`, `seeFor`, `put`, `secret`, `secretOf`, `share`, `settle`).

**How it works:**
- Every item has `see`: `'none'` its owner, `'dm'` the owner and the DM, `'all'` everyone with a code, or a list of people's numbers.
- For another game's items the server filters whole items only. It doesn't look inside `d`. A secret field in a shared item is not secret.
- So split it: the shared part in one item, the secret in a second one with `see: 'none'` that names the first. Teens in Space: item `t: 'b'` and beside it `t: 'gm'` with `of: <its id>`.
- `settle` works out `see` again when someone joins or leaves, or when a thing is shown or hidden. What hangs on a hidden thing stays home too.
- Rich filtering inside an item (bubbles that move out, maps without secret doors, fights without numbers, characters without Hit Points) exists for D&D's own kinds: `viewFor`, `openChar` and `looks` in `savedrules.js`.

**To copy it:** start from `systems/starters/secrets.js` (splitting off secrets, who gets what), then `seeFor` and `settle`, with your own words for who (`crew`, `gm`, a list). Save the wish (`sh`) in the item, so `settle` can work it out again.
There's no starter for `settle`, nor for the copy of a sheet the table can read: take those from one of the two stores. The starter's `seeFor` gives the site's DM everything shared
with the game master or with named people. Cyberpunk RED's gives it only to the game master or to the people named.
**Watch out:**
- `see: 'all'` is everyone with a code, also players who aren't in this campaign. Name people instead.
- The DM (0) sees a list only when 0 is in it. The games add 0 to every table on purpose.
- Taking someone out of `who` isn't enough. Each item has its own `see`.
- Each owner's page can only settle that owner's items.

**Example tutorial:** (1) As the game master, put a place on your map: "The boathouse". Leave it hidden. (2) Write in its game master's notes: "The key is under the mat."
(3) Look at the campaign as one of your players, or ask a player what they see: no boathouse. (4) Show the boathouse to everyone. (5) Look as the player again.
The boathouse is there now, but your note about the key isn't. It never leaves your own account, so a player can't find it by looking harder either.
**Tests:** the storyboard part of `tests/test_teensinspace.mjs`: look for a marker word like `SPY` in all that is sent. Also `tests/test_story.mjs`.

## Two people at once
**What it does:** Two people, or two devices, change the same thing and both changes stay.
**Take it when:** a campaign, ship, map or fight is shared.
**Where:**
- SHARED: `merge` and `deep` in `docs/js/shared/savedrules.js`.
- COPY, everyone sends small notes: `docs/worlds/astroprisma/table.js` (`sendAct`, `actsFor`, `waiting`, `tidyActs`, `holdsVoyage`, `lease`).
- COPY, the same but smaller: `act`, `actsOf` and `foldActs` in `docs/worlds/teensinspace/store.js`.
- COPY, notes to any kind of thing, also somebody's character: `docs/worlds/cyberpunkred/store.js` (`act`, `onAct`, `foldActs`, `needed`), with the changes worked out in
  `docs/worlds/cyberpunkred/rules.js` (`diff`, `patch`, `flip`) and `docs/worlds/cyberpunkred/living.js` (`delta`, `edited`).

**How it works:**
- Every item has a version number. When the server has a newer one, it sends that back, `merge` joins the two, and the result is sent again.
- `deep` joins field by field all the way down. Lists of things with an `id` join by id. Other lists keep both sides' new entries. A field both changed: this device's.
- Without `deep`, only whole top-level fields are joined. If both changed one, this device's wins, except `text`, `secret`, `note` and `read`, where both texts are kept.
- Only an item's owner can write it. So a crewmate sends a small item of their own ("ship: hull -2") that only the runner sees. The runner's page puts it in and lists its id as done. The sender's page then deletes it.
- Counters that two people change at once are better kept as "how much is lost" and added up, as `nowMerge` does for D&D's live sheets.
- Characters are not joined. When two devices clash, the other version is kept beside it as "(other version)".

**Changing somebody else's sheet by a difference (Cyberpunk RED):** the game master presses "hurt" or "pay" on a player's sheet, and the owner's page adds it to whatever the player did meanwhile.
Take it when others may change a sheet. Skip it when only owners do.
- `diff(before, after)` keeps numbers as steps, other fields as was and is, and lines of a list as added or deleted:
  `{ sum: { lost: 5 }, set: { out: [false, true] }, gear: { g9: { add: { id: 'g9', name: 'Lamp' } } } }`. So a hit of 5 and a heal of 2 at the same moment both count.
- `patch` adds it to the sheet as it is now. `flip` turns it round: that's the undo.
- `delta` and `edited` do the same for everything else on the sheet page, such as name, skills and log.
- `act` saves at once when the thing is yours. Else it saves a note that only the owner and you get. The owner's page puts it in with `foldActs` and keeps the ids of done notes, so none counts twice.
- The game master's own sheet page shows the sheet with the waiting notes already in it.
- Each kind of note has a handler in a feature file, registered with `onAct`. A note whose handler isn't loaded waits. `needed` says which files to fetch first.

| Version | Pick it for |
|---|---|
| Teens in Space acts | one or two shared counters, one keeper |
| Cyberpunk RED acts | a game master who changes players' sheets, and players who act on jobs, fights and other things of the game master's |
| Astroprisma acts | a runner who applies many kinds of actions, with several tabs or devices open, and a runner who may drop out (`successors`, `latest`, `AWAY`) |

**To copy it:** add your game to the line in `merge` that uses `deep`. It names games one by one, and for most of them the kinds of item (`t`); what isn't there gets the simple join.
The worker uses the same file, so put the server online before the site. For `diff` and `patch`, replace the lists of fields (`SUM`, `SET`, `BAGS` in `rules.js`, `FIELDS` in `living.js`).
**Watch out:**
- Two open pages of the runner can apply one note twice. Astroprisma holds a short lease for this. Teens in Space and Cyberpunk RED keep a list of done ids.
- A list without ids drops repeats when joined: two equal log lines become one. Give entries an id or a time.
- A new field on the sheet that isn't in the lists of `diff` or `delta` is dropped without a word when somebody else changes it. Add it there in the same piece of work.
- The server lets only a character's own player and the site's DM save it. A player who is game master always needs the note. `mayTouch` in `systems/starters/campaigns.js` says who may
  change what's left of a character; it doesn't do the sending, and no starter does.

**Example tutorial:** you need two people, or two browsers with two codes. (1) The game master opens the sheet of the player's character "Ann" and takes 5 health away.
(2) At the same time the player spends 10 coins on their own page. (3) Both wait some seconds with their pages open. (4) Look at both screens: Ann has lost 5 health and 10 coins.
Neither change wiped out the other. (5) Close the player's page, take 1 more health away, and open it again: the change was waiting and goes in now.
**Tests:** `tests/test_ap_voyage.mjs`, `tests/test_teensinspace.mjs`, `tests/test_live.mjs`; `tests/test_cpr_crew.mjs` and `tests/test_cpr_fight.mjs` for changes to somebody else's sheet.

## Live updates
**What it does:** What others do appears within seconds, without pressing anything.
**Take it when:** people play at the same time.
**Where:** SHARED: `book.fresh`, `book.live`, `book.listen`, `cloud.fresh` in `docs/js/shared/saved.js` and `docs/js/shared/cloud.js`. Copy a page loop from `docs/worlds/teensinspace/games.js`, `docs/worlds/cthulhu/table.js` or `docs/worlds/astroprisma/voyage.js`, or one loop for the whole book from `docs/worlds/cyberpunkred/pages.js` (`prepare`, `redraw`, `takeIn`).
**How it works:**
- There is no push. The page asks "anything new since number N?" on a timer, and the usual answer is one short line.
- `book.listen(f)` calls `f` after every change, here or from elsewhere. It returns a function that stops it.
- The number given to `book.fresh(ms)` is how old the last look may be, so many callers don't mean many requests.
- Pace used now: about 10 seconds on a quiet page, 1.5 to 4 seconds in a fight. Cyberpunk RED's loop for the whole book slows down to about 45 seconds when no campaign is running.
- Other tabs of the same browser hear about changes at once.

**Changed content:** every book needs `more()` in its `data.js`, called by `prepare()` in its `pages.js`, as in `docs/worlds/_template/`. Without it, somebody who opens a page of the book directly keeps the old content until they visit the shelf (Astroprisma and Teens in Space did until 2027-01-02). `tests/test_new_content.mjs` checks it.

**To copy it:** a loop that stops itself when its page is gone, does nothing while the tab is hidden, and draws through `calm`.
**Watch out:**
- `book.live` only brings D&D's character states and fights (kinds `n` and `r`). Use `book.fresh` for kind `a`.
- Don't redraw a field someone is typing in. The game pages wait for `focusout`.
- `cloud.fresh` brings characters, packs and rights. It is heavier, so call it less often.
- Always stop the timer and the listener when the page changes, or they pile up. A loop for the whole book is started once and checks that the address is still in its book.

**Example tutorial:** none of its own: there's nothing to press, it works by itself on open pages. "Two people at once" shows it with two people.
**Tests:** `tests/test_ap_table.mjs` for who is still there and take-overs.

## When a file doesn't arrive
**What it does:** When one of the site's files doesn't load, the reader sees "A part of the book didn't arrive. Trying again..." and the page fetches everything fresh and reloads by itself.
After three tries there's a "Try again" button.
**Take it when:** always. A new book gets it for whole-book files by itself. A book that loads feature files when they're first opened needs its own small version for those.
**Where:**
- SHARED: `docs/index.html` (`again`), a plain function on the page, called when the first script fails.
- SHARED: `docs/js/app.js`, which calls it when a book's `world()` import fails.
- COPY, for one feature file: `docs/worlds/cyberpunkred/pages.js` (`feature`), inside the file, not exported.

**How it works:**
- The number of tries is in `sessionStorage` as `wb.again`, at most 3. It's cleared 20 seconds after a good start.
- Before reloading, it fetches the site's own files again past the browser's memory (`cache: 'reload'`). A browser keeps files for some minutes, so just after an update
  new and old ones can mix, and that breaks a page as surely as a missing file.
- It waits 2 seconds, and 2 more for each try. The fetching gets at most 12 seconds.
- Cyberpunk RED's version is for one page: a short request (`HEAD`) tells "didn't arrive" from "isn't built yet", the reader gets a plain page that says which, and the rest of the book goes on working.
- `feature` also counts page turns. A file that comes late doesn't draw over the page somebody opened meanwhile.

**To copy it:** nothing for the shared part. With `feature`, replace the list of names (`WHAT`) and the address of the front page.
**Watch out:**
- A book whose `world()` catches its own import error never reaches `again`. Let the error through.
- An error in `open`, after the files arrived, isn't tried again: `app.js` shows "Could not load the book data" with the message.

**Example tutorial:** none of its own: a reader only meets it when something goes wrong, and it then says itself what to press. "Shelf, book and pages" shows the normal way in.
**Tests:** none found.

## Player view
**What it does:** The DM sees the site exactly as one player, or as a new player, in one browser tab. Nothing can be saved there.
**Take it when:** it works for every game by itself.
**Where:** SHARED: `docs/js/shared/view.js` (`viewing`, `enter`, `leave`), `cloud.viewAs` in `docs/js/shared/cloud.js`, `playerView` in `cloud/worker.js`. The switch is on `docs/worlds/dnd/pages/settings.js`.
**How it works:**
- The server answers as it would answer that player, and refuses to save.
- In that tab `localStorage` is replaced by the tab's own storage. A bar at the bottom ends the view.

**To copy it:** nothing, as long as your code asks `cloud.who()` who is there and saves through `cloud` or `book`.
**Watch out:** `view.js` must load before anything else (first import in `docs/js/app.js`). From reading the code, not tried: the packs in IndexedDB are shared with the DM's other tabs, so right after switching the DM's packs may still be there until the first refresh.
**Example tutorial:** (1) As the DM, open Settings in the D&D book and find the card "Player view". (2) Choose a player after "As", or "A new player".
(3) Tick "Show me the site the way my players see it". A bar appears with "Player view" and the name. (4) Open your campaign: hidden places are gone.
(5) Try to change something. You may, but nothing is saved. (6) Press "Back to DM view". Your other tabs were yours the whole time.
**Tests:** `cloud/test_cloud.mjs`.

## Settings and themes
**What it does:** Settings follow a person's code to any device. Someone else's settings on a shared computer are never carried over.
**Take it when:** you want to know how it's done. It is D&D's for now.
**Where:** `docs/js/shared/prefs.js` (`start`, `settle`), `docs/js/minis/themes.js` (mini colours), `docs/worlds/dnd/pages/settings.js`, `docs/worlds/dnd/pages/themes.js` (`themesView`).
**How it works:**
- `KEYS` lists the settings by name. Each lives in `localStorage`. Every few seconds they are compared with a saved item of kind `c`.
- `settle` decides: send, take or keep. On a new device the saved one wins.
- "Themes" are the three filament colours of printed minis, not the look of the site. The themes page makes, copies, saves and loads them as a file.

**To copy it:** `KEYS` is shared code, so ask the owner before adding to it. Without it: device-only things in `localStorage` with your prefix, as Astroprisma's `remember` does with the last voyage. Things that must follow the person: a private item (`see: 'none'`) in your own game.
**Where, the page itself:** `docs/worlds/dnd/pages/home.js` (D&D's front page) and `docs/worlds/dnd/pages/credits.js` (sources and licences: every game with open or fan-made content needs one).
**Watch out:** wrap every `localStorage` call in `try`. It can be turned off.
**Example tutorial:** (1) In the D&D book open Settings, then "Themes". (2) Press "New theme", choose three colours you like, call it "Autumn" and press "Save theme".
It's in the list now. (3) Open the site on another device and sign in with the same code. (4) Open the same page: "Autumn" is there too, perhaps after a few seconds.
(5) Now think of somebody else signing in on your computer with their own code. They get their own settings, not yours.
**Tests:** the part with `settle` in `tests/test_story.mjs`.

## Bookmarks and My book
**What it does:** A ribbon on spells, creatures, feats and more. My book lists what's marked, with folders and notes, and holds private notes with tags, colours and dates.
**Take it when:** a game has long lists players come back to. **Skip it when:** content fits on a few pages.
**Where:** `docs/js/shared/marks.js` (`ribbon`, `markOf`, `marked`, `editMark`, `unmark`), `docs/js/shared/mine.js` (`mineRoute`).
**How it works:**
- A bookmark is an item of kind `m`: `{ t: 'spell', ref: 'warm-hands', name: 'Warm Hands', folder: 'Winter', note: '' }`.
- One click handler for the whole page looks for `data-rib`, so a list only has to print the button.
- A removed bookmark can be put back from the message at the bottom.
- A private note is a pin with `up: '~'`, which means it isn't on any board. It can belong to a campaign, be shared, move to another campaign, or be put on a board.

**To copy it:** make your own in your folder: the same button and one item a mark, with your `g` and `t`. Both files import D&D code, and the allowed kinds are fixed in `savedrules.js`: any other kind is saved as a spell. The owner wants bookmarks per book, shared by that book's campaigns, never by another game.
**Watch out:** a mark outlives what it points to. My book shows "Not here any more" instead of failing.
**Example tutorial:** (1) Sign in, open the D&D book and go to a creature you like. (2) Press the ribbon ("Bookmark this"). It changes colour. (3) Open "My book" in the menu:
the creature is there. (4) Press "Folder and note" beside it, type the folder "Session 5" and a note such as "Lives under the bridge". (5) Set "Group by" to "Folder".
Your bookmark now stands under "Session 5". (6) Under "Notes", press "New note" for a thought of your own. Only you see it until you share it.
**Tests:** none of its own; the filtering of kind `m` is in `tests/test_story.mjs`.

## Automatic name links
**What it does:** Writing a place's or person's name anywhere makes it a link, with a small card when you point at it. `[[A new name]]` offers to make it. Each thing can list where it's mentioned.
**Take it when:** a game has a storyboard, a wiki or notes.
**Where:** SHARED: `docs/js/shared/textlinks.js` (`linkIndex`, `findLinks`, `linkUp`, `mentions`, `previews`, `namesOf`). Used outside D&D in `docs/worlds/teensinspace/story.js` and `docs/worlds/cthulhu/story.js`.
**How it works:**
- Give `linkIndex` the things this person can see: `[{ id, kind: 'b', d: { name: 'Old Mill', aka: 'the mill, Millhouse', text: '' } }]`. A hidden name is never linked, so it isn't given away.
- `linkUp` works on an element that already has its text, formatted or not.
- The longest name wins. A one-word name needs its capital in the text.

**To copy it:** import it. Links point to D&D's story, so set each `href` again afterwards, as `rich` does in the Teens in Space story.
**Watch out:** the index expects `d.name` and `d.aka` as texts, and `previews` also `d.text`, `d.color` and `d.type`. Put your things in that shape first.
**Example tutorial:** (1) On a storyboard, make a place called "Old Mill". (2) Open another place and write in its text: "The road ends at Old Mill." (3) Save it and read it:
"Old Mill" is a link now, though you did nothing special. (4) Point at it with the mouse to see a small card. Press it to go there. (5) Write "[[Mira the baker]]" in a text.
Nobody has that name yet, so pressing it offers to make her. A hidden place never becomes a link for your players.
**Tests:** `tests/test_story.mjs`.

## Screen helpers
**What it does:** Pop-up forms, menus, messages with Undo, icons, colour dots, dragging and pinching that work with mouse and fingers.
**Take it when:** always, before writing your own.
**Where:** SHARED: `docs/js/shared/ui.js` (`ask`, `say`, `menu`, `icon`, `btn`, `dots`, `gestures`, `shrink`, `calm`, `trail`, `styles`).
COPY, on top of those: `docs/worlds/cyberpunkred/bits.js` (`stage`, `tell`, `what`).
**How it works:**
- `const f = await ask('New camp', '<label>Name <input name="name"></label>')` gives the form's data, or null when closed.
- `say('Removed.', 'Undo', () => book.undo())` shows a message for a few seconds.
- `menu(x, y, [['Copy', f, { icon: 'copy' }], '-', ['Delete', g, { danger: true }]])`.
- `gestures(el, { what, pan, zoom, drag, drop, tap, menu })` is for maps and boards: a finger swipes the view, holding picks something up.
- `calm(draw)` waits with a redraw until the mouse or finger is up, or the click gets lost.
- `stage(site, { draw, on })` in Cyberpunk RED draws a whole page again after each change, and keeps the scroll position, the field in use, the cursor and the opened parts.
- `what('gear', 'lamp')` there is a word to press, and `tell` opens the explanation of that entry in a pop-up, so the reader stays on the page.

**To copy it:** import it, and call `await styles()` first. The looks are in `docs/css/story.css`, which only loads then.
**Watch out:**
- `docs/css/story.css` also styles D&D's story. Your own names need your prefix.
- `ask` closes when the address changes, and a click beside it closes it only if there is no text field.
- The text you pass as the body of `ask` is HTML: put `esc` around names.
- Astroprisma has its own look and its own messages instead of these.

**Example tutorial:** (1) Open a storyboard with a few things on it. (2) With a mouse, drag one: it moves at once. (3) On a phone, swipe over the board: the view moves, not the thing.
Now hold your finger on a thing for a moment, then drag: this time you've picked it up. (4) Right-click a thing, or hold it without moving, to open its menu.
(5) Remove something. A message comes up for a few seconds, with "Undo" in it.
**Tests:** none of its own. Try pages in a browser ("Tests and page checks").

## Own-PDF page links
**What it does:** "p. 122" opens the owner's own PDF at that page. The file stays on the device and is never sent.
**Take it when:** entries have page numbers and the owner has the PDF.
**Where:** SHARED: `docs/js/shared/bookpdf.js` (`setBooks`, `bookNamed`, `pageLink`, `pdfButton`). Filled by `dmMonsters` in `docs/js/story/dm.js`.
**How it works:**
- `setBooks([{ id: 'core', name: 'My Game', aka: ['Core'], pages: 300, at: { 12: 14 } }])` says on which PDF page a printed page is. Pages not in the map go by the nearest one that is.
- `pageLink('My Game', 12)` gives a button, or nothing if the book isn't in the list.
- The first press asks for the file, which is kept in IndexedDB. Later presses open a new tab at the page.

**To copy it:** no game besides D&D uses it yet. You would need your own page map in a private pack, and your own call to `setBooks`.
**Watch out:** `setBooks` replaces the whole list, and D&D's pages call it each time they open. So two games overwrite each other: call it when your own book's pages open.
**Example tutorial:** (1) As the DM, open an entry that shows a small book and "p. 122". Players don't get this button. (2) Press it. The first time, the site asks for your own PDF
of that book: choose the file. (3) A line says that it's saved on this device. (4) Press the button again: a new tab opens the PDF at that page. (5) Press the button of another
entry from the same book. It opens at once, without asking. The file never leaves your device, so on your phone you choose it once more.
**Tests:** none found.

## Music player
**What it does:** A small player in the corner that goes on while you turn pages. It knows YouTube, Spotify, SoundCloud, Apple Music and plain sound files.
**Take it when:** campaigns have music.
**Where:** SHARED: `docs/js/shared/music.js` (`play`, `player`). Used by D&D's story, `docs/worlds/teensinspace/board.js` and `docs/worlds/cthulhu/wall.js`.
**How it works:** `play(url, 'Harbour song')`. Only known players are put in the page. Any other address opens in a new tab.
**To copy it:** import it, call `styles` first for its look, and run saved addresses through `webLink` from `docs/js/shared/savedrules.js`.
**Watch out:** `player` gives null for an address it can't play here.
**Example tutorial:** (1) Copy the address of a song or video, for example from YouTube. (2) On a board of your campaign, add a pin of the kind "Music", paste the address and call it
"Harbour song". (3) Press play on the pin. A small player opens in the corner. (4) Go to another page of the book: the music plays on. (5) Make the player smaller with the minus button,
or stop it with the cross. An address the player doesn't know opens in a new tab instead.
**Tests:** none found.

## Files, backups and zip
**What it does:** Save one character to a file, take a whole story with its pictures to another account, back up everyone's characters, or make a zip in the browser.
**Take it when:** people want their own copy, or a game makes files to print.
**Where:**
- One character: `exportCharacter` in `docs/worlds/dnd/characters/players.js`. COPY.
- A story with pictures: `file` and `load` of the `Story` class in `docs/js/story/storycore.js`. COPY.
- Download helper: `download` in `docs/js/minis/themes.js`. Shared, but it comes with the mini themes.
- Zip: `docs/js/shared/zip.js` (`makeZip`, `crc32`). SHARED, no dependencies. Used by `docs/js/minis/threemf.js`.

**How it works:**
- Every file says what it is: `{ format: 'world-book-character', version: 1, character }`. The reader checks `format` first, then cleans everything inside.
- Reading a story gives new ids to things that already exist here, and puts back the links between them.
- `await makeZip([{ name: 'readme.txt', data: 'Hello' }])` gives the bytes.

**To copy it:** the format idea and a strict reader. The version number is what keeps old files opening.
**Watch out:**
- The DM's "backup of everyone's characters" holds all games' characters, and `fromBackup` in `docs/worlds/dnd/characters/games.js` puts them back: D&D's are cleaned, another game's go back exactly as they were, with their `game`. Keep it that way: cleaning one game's character with another game's rules destroys it.
- There is no backup button for items of kind `a`. A full copy means exporting the online database.

**Example tutorial:** (1) Open your list of D&D characters and press "Save to a file" beside "Ann". Your browser downloads a small file. (2) Keep it somewhere safe, or send it to a friend.
(3) On the same page press "Open a file" and choose that file. (4) Look at your characters: the one from the file is there. The site checks and cleans everything in a file first,
so a wrong file gives a message and changes nothing. (5) Make a new file after a big change: the old one still holds the old Ann.
**Tests:** `tests/test_export.mjs` for the zip.

## Share codes and QR
**What it does:** A whole character as one line of text that opens anywhere without an account or server. Printed sheets have a QR code.
**Take it when:** characters are made from picks and numbers. **Skip it when:** they hold long texts or pictures.
**Where:** COPY: `docs/worlds/dnd/characters/share.js` (`encode`, `decode`, `isCode`). The QR code is one fixed picture, `docs/worlds/dnd/characters/players-qr.svg`, that opens the Players page. It isn't made for each character.
**How it works:**
- The character becomes a short list in a fixed order, is squeezed with the browser's own compression, and written as safe text after a mark such as `WB1-`.
- `decode` finds the code inside a pasted link, even with a line break in it, and stops if it unpacks to too much.
- The code is a snapshot. A changed character has a new code.

**To copy it:** keep `toText`, `toBytes` and `pipe`. Replace the field lists. Use your own mark.
**Watch out:** codes that people have must keep opening. For a new shape add a new mark (`WB2-`); never change what an old one means. What `decode` gives still has to be cleaned.
**Example tutorial:** (1) Open the sheet of a D&D character, "Ann", and find the part with the character code. (2) Press "Copy the code" and paste it in a message to a friend. It looks
like one long word that starts with WB1. (3) The friend pastes it on the Players page and sees Ann. (4) Give Ann a new name and look at the code: it's a different one now.
Your friend's Ann hasn't changed, because a code is a picture of one moment. "Copy as a link" does the same with an address to press.
**Tests:** `tests/test_share.mjs`.

## Tests and page checks
**What it does:** One command runs every test. Another opens every page in a hidden browser and reports errors, empty pages and pages wider than a phone.
**Take it when:** always, before saying something works.
**Where:**
- `tests/run.mjs`: SHARED, runs all tests side by side. Add words to run some: `node tests/run.mjs shelf layout`.
- `tests/test_layout.mjs`: every import leads somewhere, no game uses another's files, all JSON is listed. `tests/layout-known.txt` may only get shorter.
- `tools/site/browser.mjs` (`browser`, `serve`, `found`): SHARED, a hidden Edge or Chrome for your own page tests. `tools/site/reaper.mjs` closes left-behind ones.
- `tools/site/pages.mjs`: opens every page, but only D&D's. `--save` and `--against` compare what pages say before and after a change. `--live` checks the real site after a push.
- `cloud/test_cloud.mjs`: the server on this computer with an empty database. `--keep` leaves it running to try the site by hand.

**How it works: a game's test:**
- Copy the top of `tests/test_teensinspace.mjs`: a few lines that pretend to be a browser (`window`, `document`, `location`, `localStorage`), then `await import` of your files.
- Give `build` a tiny made-up pack. Never text or names from a book.
- Dice take their random numbers as an argument, so a test can say what is rolled: `const seq = a => { let k = 0; return () => a[k++ % a.length]; }`.
- Put things in `new Book(3)` and check `see` and what other people would get.
- End with `process.exit(bad ? 1 : 0)`, because shared code leaves timers running.
- For a page test: `serve`, `browser`, `tab`, `go`, `run`, and always `stop` in `finally`. `tests/test_tables.mjs` is the shortest example.

**Watch out:**
- `run.mjs` prints the end of what a failed test said. Run that test by itself for the rest.
- Quote the line `ALL GOOD`, not your impression.
- Two test servers can't share port 8787. Stop the kept one first.
- `node --check` misses mistakes in these files. Use `node --input-type=module --check < file`.
- Read `tools/work/LESSONS.md` before a bigger job.

**Example tutorial:** none of its own: only whoever builds the site uses it, never a reader. Every other section's tutorial is a good list of what to try by hand after the tests.
**Tests:** `tests/test_shelf.mjs` uses all of it.

Ideas that aren't built yet: [ideas.md](ideas.md).

## A game's foundation in seven files (Cyberpunk RED)

**What it is:** the newest whole foundation: signpost, pages, packs, saving, rules, dice and look, each a file of its own, so several builders can add features side by side.
**Take it when:** you start a new game and want feature files that arrive when they're first opened. **Skip it when:** the game has only a few small pages. Then `docs/worlds/_template/` alone is enough to begin with.

**Where:**
- `docs/worlds/cyberpunkred/world.js`: the signpost, without data
- `docs/worlds/cyberpunkred/pages.js` (`show`, `prepare`): one line per section; a feature file only has to export `view` and maybe `leave`
- `docs/worlds/cyberpunkred/data.js`: packs merged in book order, links, tables, text
- `docs/worlds/cyberpunkred/store.js` (`put`, `secret`, `share`, `settle`, `act`, `foldActs`, `needed`): who sees what, and notes to somebody else's things
- `docs/worlds/cyberpunkred/rules.js`: the maths, functions that take a character and give back a new one, with no page code, so Node can test them
- `docs/worlds/cyberpunkred/dice.js`: the roll window
- `docs/worlds/cyberpunkred/look.js` with `docs/worlds/cyberpunkred/cpr.css`: flat tiles with one cut corner, named colours for night and day (`body.cpr-day`), a colour per kind of thing

**Watch out:**
- A note to somebody's thing can arrive while they have any page open. The file that understands it may not be there yet, and then the note was marked as done and lost. `needed` names the files that are missing and `pages.js` fetches them first.
- So the runner's page rolls for the players from any page of the game, not only from the fight. It still has to be open.
- When something new arrives, the page is drawn again, but it waits while a window is open or a field is in use (`redraw` in `pages.js`, not exported). Without that, people lose what they're typing.

**Example tutorial:** none of its own: it's the ground the pages stand on, not something a reader uses. "Shelf, book and pages" shows how a book opens, "Two people at once" how its notes work.

**Tests:** `tests/test_cyberpunkred.mjs`. Two real browsers on the real server code, one for the game master and one for a player, found what stand-in stores didn't: worth copying for any game with a shared table.

## A foundation with sheets sent as text (Lancer)

**What it does:** The base every Lancer page stands on: packs, saving, the look's pieces, the menu, and a front page. Nearly the same seven files as Cyberpunk RED's, with two things more.
**Take it when:** a character holds things in things in things (a pilot has mechs, a mech has mounts, a mount has slots). **Skip it when:** a sheet is flat: take `docs/worlds/_template/`.
**Where:** `docs/worlds/lancer/world.js`, `docs/worlds/lancer/data.js` (`build`, `picOf`, `sourceTag`), `docs/worlds/lancer/store.js` (`crewOf`, `act`, `secret`, `settle`), `docs/worlds/lancer/rules.js` (`fresh`, `diff`, `patch`, `flip`, `opened`), `docs/worlds/lancer/look.js` (`page`, `fig`, `sky`), `docs/worlds/lancer/pages.js` (`nav`, `show`)

**How it works:**
- What lies deeper than eight levels in a shared item arrives as `null` (`docs/js/shared/savedrules.js`), without a word. So the mechs of a shared pilot and a game master's patch travel as JSON text, and `opened` reads them again.
- A page never reads another player's item itself: `crewOf`, `chars` and `charOf` give whole sheets back.
- What's lost or used is saved, never what's left: a higher maximum is then never a wound. `diff` and `patch` add up two people's changes; every new field must be in one of their lists.
- A book that is a game of its own in the same setting (`build` in data.js) goes under the main book in a shared entry, though it's newer.

**To copy it:** start from `docs/worlds/_template/` and take `opened` over if your sheets nest.
**Watch out:** test a shared sheet by reading it back as the second person, not by looking at your own page.

**Example tutorial:** None of its own: players never see it. Its front page is lesson one of the book's tutorial.

**Tests:** `tests/test_ln_pilot.mjs`.
