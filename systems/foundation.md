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
| Codes, DM and players, which player may open which game | Sign-in, roles and access | shared |
| Save characters, campaigns, notes, pictures; work without a connection | Saving, offline first | shared |
| Hide things from players for real | Who sees what | shared, plus a copied pattern |
| Several people change one campaign, ship or fight | Two people at once | shared merge, copied pattern |
| Others' changes show up within seconds | Live updates | shared, timer copied |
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
- `docs/worlds/_template/world.js`, `docs/worlds/_template/pages.js`: COPY these to start.
- Worked examples: `docs/worlds/astroprisma/pages.js`, `docs/worlds/dnd/pages.js`, with each world's signpost: `docs/worlds/dnd/world.js` (much open data), `docs/worlds/astroprisma/world.js` (none), `docs/worlds/cthulhu/world.js`, `docs/worlds/teensinspace/world.js`. Status: being built: `docs/worlds/cthulhu/pages.js`, `docs/worlds/teensinspace/pages.js`.

**How it works:**
- A book on the shelf: `{ id: 'mygame', name: 'My Game', cover: '#123', trim: '#fc0', back: 'One line.', about: 'Longer.', at: 'mg', enter: '#/mg', story: '#/mg/campaigns', locked: true, world: () => import(...), coverPic, art }`. `{ dark: true }` is a black book that says nothing.
- `bookOf` picks the book by the first part of the address (`#/mg/...`). No match means D&D.
- `app.js` loads the game's `pages.js` once, calls `open` once, then for each page `prepare`, `sectionOf` and `show`. The menu comes from `nav`.
- `pages.js` must export `nav`, `open`, `prepare`, `show`, `sectionOf`, `campaigns`, `choose`. `PAGES` is a table: address part to function `(parts, params, site)`.
- `campaigns` gives the shelf `[{ id, name, over, chars: ['Ann'] }]`. `choose` remembers which one the shelf's button wants, and `prepare` then sends the person there.
- `prepare` returns false when it moved the person to another address. `show` returns false for a page that doesn't exist.
- `open` adds the game's stylesheet and reads the packs. `document.body.dataset.book` is the game's id, so styles can start with `body[data-book="mygame"]`.
- The game's front page: cover picture, "continue where you left off" and what's in the books. The fullest one is `home` with `continueHtml` in `docs/worlds/astroprisma/pages.js`.

**To copy it:** the template folder, then add your entry in `books.js`. `coverPic` fetches a bought cover out of a private pack, so only people who may open the book see it. `art` is our own drawing for everyone else.
**Watch out:**
- Keep `const PAGES = {` with one page per line, indented two spaces. `tests/test_shelf.mjs` reads it as text, and checks that every link to `#/mg/...` in the code leads to a listed page.
- The word for its campaigns ("campaigns" or "voyages") is in `wordOf` in `books.js`.
- Packs may arrive after the book opened. Try `load` again in `prepare` while there is no content, as all three newer games do.
- On a phone the menu scrolls sideways. Copy the few lines that bring the active section into view (`showActive` in Astroprisma).
- `location.hash` may change while you wait for something. Compare it before drawing.
- Prefix every style name with your two letters. `docs/css/story.css` stays loaded once any page asked for it, and clashes then show.

**Tests:** `tests/test_shelf.mjs`, `tests/test_shelf_campaigns.mjs`, `tests/test_shelf_characters.mjs`, `tests/test_layout.mjs`.

## Private packs and expansions
**What it does:** Bought content lives in the online database, one pack per book, and reaches only people who may open the game. Adding an expansion is sending one more pack. No code changes.
**Take it when:** any content comes from a bought book. **Skip it when:** the content is openly licensed. Then it can be JSON in the world's folder, listed in `DATA` in `world.js`.
**Where:**
- Server, SHARED: `cloud/worker.js` (`GAMES`, `packOk`, `getPack`, `savePack`).
- Browser, SHARED: `docs/js/shared/cloud.js` (`cloud.shared`, `cloud.mine`, `cloud.packsReady`, `cloud.share`, `cloud.unshare`).
- Merging, COPY one: `docs/worlds/astroprisma/data.js` (`load`, `build`, `get`, `LISTS`). Also `docs/worlds/cthulhu/data.js` and `docs/worlds/teensinspace/data.js`, status: being built.
- D&D's own way: `docs/worlds/dnd/characters/packs.js` (`tidyPack`, `tidyMech`, `checkPack`, `withoutRepeats`) and `rulesWith` in `docs/worlds/dnd/characters/players.js`.

**How it works:**
- A pack: `{ format: 'world-book-pack', game: 'mygame', name: 'Core', book: { id: 'core', name: 'Core', short: 'Core', n: 0 }, part: 1, gear: [{ id: 'lamp', name: 'Lamp', page: 12 }] }`.
- The pack's id decides who gets it: `game-<id>-<book>` for people with that game, `dm-...` for the DM alone (format `world-book-dm`, read through `cloud.mine`), and D&D's full-access names.
- The browser fetches the list of packs, then only the ones whose `changed` differs. They are kept in IndexedDB.
- `load` waits for `packsReady`, takes the packs with its own `game`, asks the server once if there are none, and calls `build`.
- `build` sorts by book number and part, then puts all entries into one object (`AP`, `COC`, `TS`) with lists and an index by id. Every entry gets `src`, the book it came from.
- Same `id` in a later book replaces the earlier entry.

| Version | Pick it for |
|---|---|
| Astroprisma `build` | expansions that also ADD rows to a table (`add: true`), and single things beside the lists (a map, a sheet) |
| Cthulhu `build` | free rules as book 0 that a bought rulebook later takes over; a list whose entries have no id |
| Teens in Space `build` | the shortest version |
| D&D `tidyPack` | packs made by players or loaded from files: every field is cleaned, unknown ones dropped, each class tried out in `checkPack` |

**To copy it:** take a whole `data.js` and change `LISTS`, the object's name and the game id. Add the game to `GAMES` in the worker, or nobody but the DM gets its packs.
**Watch out:**
- The game id has no hyphen: the server reads it from `game-<id>-` up to the next hyphen.
- Whoever is signed in gets the packs of every game they may open, in one list. Take only your own: check `game`, as each `data.js` does and `ours` in `docs/worlds/dnd/characters/games.js` does for D&D.
- Whoever may open a game gets the whole pack, the game master's part too. So a published campaign's hidden parts (secrets, what comes next)
  never go in it (the owner, 2026-12-28). Put them in a pack of their own, `dm-<id>-<campaign>`: only the DM gets those, through `cloud.mine`.
- `cloud.share` takes about 900,000 characters. The private pack loader sends bigger ones in pieces, up to 2,000,000 bytes. There can be 90 packs in all.
- Nothing checks a game's pack on the way in. Skip entries that aren't objects or have no id, as `build` does.

**Tests:** the first half of `tests/test_astroprisma.mjs` and `tests/test_teensinspace.mjs`; `tests/test_packs.mjs` for cleaning odd input; `cloud/test_cloud.mjs` for who gets which pack.

## Book text and page labels
**What it does:** Turns short pack text into safe HTML with bold, lists, headings and tables, links entries to each other, and shows "Core p.12" beside an entry.
**Take it when:** pack entries hold more than a line of text.
**Where:** COPY one:
- `docs/worlds/astroprisma/data.js` (`md`, `brief`, `pageOf`, `pageTag`, `cost`).
- `docs/worlds/cthulhu/data.js` (`md`, `find`, `link`, `href`, `grid`, `plain`, `brief`, `pageTag`, `picOf`, `img`), status: being built.
- `docs/worlds/teensinspace/data.js` (`md`, `span`, `within`, `plural`), status: being built.

**How it works:**
- Links between entries are written `[[g:lamp]]` or `[[g:lamp|the lamp]]`. The letter is the kind of list, `LINK` says which list and which address it goes to.
- Text goes through `esc` before any formatting.
- `brief` cuts text to one line for lists, with the link marks taken out.

**To copy it:** Cthulhu's is the most complete. An unknown link becomes plain text, any kind is tried, and tables scroll sideways on a phone (`grid`). Teens in Space is for text without links or tables. Replace `LINK` and the style names.
**Watch out:** a link to the wrong kind of list is a common pack mistake. Astroprisma and Cthulhu both fall back to the other lists. A pack check script should still report it.
**Tests:** `tests/test_astroprisma.mjs`, `tests/test_teensinspace.mjs`.

## Sign-in, roles and access
**What it does:** Everyone signs in on the shelf with a code. The DM has a master code and gives each player a code. A code opens every World Book (the owner, 2026-12-28). The DM says which campaigns they play in, and any player can start their own.
**Take it when:** always. A game never makes its own sign-in.
**Where:** all SHARED:
- `docs/js/shelf/shelf.js` (sign-in form), `docs/js/shelf/access.js` (`access`, the DM's screen).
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
- In a game with a rotating game master, whoever makes the campaign runs it, not the DM. See `isGm` and `guests` in `docs/worlds/teensinspace/store.js` (status: being built).

**To copy it:** nothing. Write a few one-line helpers of your own (`me`, `signedIn`, `isDm`, `personName`), like the top of the Teens in Space store.
**Watch out:**
- Always test `cloud.who() && !cloud.who().off`.
- The player list for invitations differs by role. Join `players` and `mates`, and keep only those whose `games` has yours.
- The "Players and access" screen puts players in D&D campaigns only. Your game needs its own way to invite.
- A page that hides something is a courtesy. Only what the server doesn't send is really hidden.

**Tests:** `cloud/test_cloud.mjs`: add a try of your game, shut and opened.

## Saving, offline first
**What it does:** Everything a person makes shows at once, is kept in the browser, and goes online a moment later. Without a connection it waits and is sent later. It works on every device they sign in on.
**Take it when:** always.
**Where:** SHARED: `docs/js/shared/cloud.js` for characters, `docs/js/shared/saved.js` (`book`, `Book`, `newId`) for everything else, `docs/js/shared/savedrules.js` (`tidy`, `KINDS`). COPY the idea of one store file: `docs/worlds/teensinspace/store.js` is the clearest (status: being built).
**How it works:**
- Characters: `cloud.put(id, { game: 'mygame', character: { id, name: 'Ann' } }, owner)`. Read them with `cloud.items()` and `cloud.get`, and keep only your own `game`.
- Everything else is an item of kind `a`: `book.put({ id: newId(), kind: 'a', see: [0, 3], d: { g: 'mygame', t: 'camp', name: 'Harbour', who: [3] } }, { undo: false })`. `g` is the game, `t` what it is.
- `book.put` merges `d` into what's there, field by field at the top level. `book.get`, `book.all('a')`, `book.remove`, `book.mine`, `book.undo`, `book.redo`.
- `book.soon(120)` sends sooner, for when someone is waiting. `await book.ready()` before the first read.
- The other players don't get someone's character. So a character aboard a campaign has a second, shared copy as an item (`t: 'pc'`). See `saveChar`, `share` and `crewOf` in the Teens in Space store.
- Pictures: `shrink` from `docs/js/shared/ui.js`, then `book.addPicture(blob)` gives an id. Save it in a field called `pic` or `face`. `book.picture(id)` gives an address to show.
- `new Book(3)` is a book that saves nothing, for tests and example campaigns.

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

**Tests:** `tests/test_story.mjs`, `tests/test_teensinspace.mjs` (with `Book`), `cloud/test_cloud.mjs`.

## Who sees what
**What it does:** Hidden things never reach a player's browser. The server sends each person only what they may see.
**Take it when:** there is a game master with secrets, or players with private notes. **Skip it when:** everybody at the table sees everything. Then name the whole table in `see`.
**Where:**
- SHARED: `docs/js/shared/savedrules.js` (`sees`, `seeOf`, `viewFor`, `viewAs`), used by the site and by `cloud/worker.js`.
- COPY the pattern: `docs/worlds/teensinspace/store.js` (`table`, `seeFor`, `put`, `settle`), status: being built.

**How it works:**
- Every item has `see`: `'none'` its owner, `'dm'` the owner and the DM, `'all'` everyone with a code, or a list of people's numbers.
- For another game's items the server filters whole items only. It doesn't look inside `d`. A secret field in a shared item is not secret.
- So split it: the shared part in one item, the secret in a second one with `see: 'none'` that names the first. Teens in Space: item `t: 'b'` and beside it `t: 'gm'` with `of: <its id>`.
- `settle` works out `see` again when someone joins or leaves, or when a thing is shown or hidden. What hangs on a hidden thing stays home too.
- Rich filtering inside an item (bubbles that move out, maps without secret doors, fights without numbers, characters without Hit Points) exists for D&D's own kinds: `viewFor`, `openChar` and `looks` in `savedrules.js`.

**To copy it:** start from `systems/starters/secrets.js` (splitting off secrets, who gets what), then `seeFor` and `settle`, with your own words for who (`crew`, `gm`, a list). Save the wish (`sh`) in the item, so `settle` can work it out again.
**Watch out:**
- `see: 'all'` is everyone with a code, also players who can't open your game. Name people instead.
- The DM (0) sees a list only when 0 is in it. The games add 0 to every table on purpose.
- Taking someone out of `who` isn't enough. Each item has its own `see`.
- Each owner's page can only settle that owner's items.

**Tests:** the storyboard part of `tests/test_teensinspace.mjs`: look for a marker word like `SPY` in all that is sent. Also `tests/test_story.mjs`.

## Two people at once
**What it does:** Two people, or two devices, change the same thing and both changes stay.
**Take it when:** a campaign, ship, map or fight is shared.
**Where:**
- SHARED: `merge` and `deep` in `docs/js/shared/savedrules.js`.
- COPY, everyone sends small notes: `docs/worlds/astroprisma/table.js` (`sendAct`, `actsFor`, `waiting`, `tidyActs`, `holdsVoyage`, `lease`).
- COPY, the same but smaller: `act`, `actsOf` and `foldActs` in `docs/worlds/teensinspace/store.js` (status: being built).

**How it works:**
- Every item has a version number. When the server has a newer one, it sends that back, `merge` joins the two, and the result is sent again.
- `deep` joins field by field all the way down. Lists of things with an `id` join by id. Other lists keep both sides' new entries. A field both changed: this device's.
- Without `deep`, only whole top-level fields are joined. If both changed one, this device's wins, except `text`, `secret`, `note` and `read`, where both texts are kept.
- Only an item's owner can write it. So a crewmate sends a small item of their own ("ship: hull -2") that only the runner sees. The runner's page puts it in and lists its id as done. The sender's page then deletes it.
- Counters that two people change at once are better kept as "how much is lost" and added up, as `nowMerge` does for D&D's live sheets.
- Characters are not joined. When two devices clash, the other version is kept beside it as "(other version)".

| Version | Pick it for |
|---|---|
| Teens in Space acts | one or two shared counters, one keeper |
| Astroprisma acts | a runner who applies many kinds of actions, with several tabs or devices open, and a runner who may drop out (`successors`, `latest`, `AWAY`) |

**To copy it:** add your game to the line in `merge` that uses `deep`. It names games one by one; a game that isn't there gets the simple join. The worker uses the same file, so put the server online before the site.
**Watch out:**
- Two open pages of the runner can apply one note twice. Astroprisma holds a short lease for this. Teens in Space keeps a list of done ids.
- A list without ids drops repeats when joined: two equal log lines become one. Give entries an id or a time.

**Tests:** `tests/test_ap_voyage.mjs`, `tests/test_teensinspace.mjs`, `tests/test_live.mjs`.

## Live updates
**What it does:** What others do appears within seconds, without pressing anything.
**Take it when:** people play at the same time.
**Where:** SHARED: `book.fresh`, `book.live`, `book.listen`, `cloud.fresh` in `docs/js/shared/saved.js` and `docs/js/shared/cloud.js`. Copy a page loop from `docs/worlds/teensinspace/games.js` or `docs/worlds/cthulhu/table.js` (both status: being built), or `docs/worlds/astroprisma/voyage.js`.
**How it works:**
- There is no push. The page asks "anything new since number N?" on a timer, and the usual answer is one short line.
- `book.listen(f)` calls `f` after every change, here or from elsewhere. It returns a function that stops it.
- The number given to `book.fresh(ms)` is how old the last look may be, so many callers don't mean many requests.
- Pace used now: about 10 seconds on a quiet page, 1.5 to 4 seconds in a fight.
- Other tabs of the same browser hear about changes at once.

**To copy it:** a loop that stops itself when its page is gone, does nothing while the tab is hidden, and draws through `calm`.
**Watch out:**
- `book.live` only brings D&D's character states and fights (kinds `n` and `r`). Use `book.fresh` for kind `a`.
- Don't redraw a field someone is typing in. The game pages wait for `focusout`.
- `cloud.fresh` brings characters, packs and rights. It is heavier, so call it less often.
- Always stop the timer and the listener when the page changes, or they pile up.

**Tests:** `tests/test_ap_table.mjs` for who is still there and take-overs.

## Player view
**What it does:** The DM sees the site exactly as one player, or as a new player, in one browser tab. Nothing can be saved there.
**Take it when:** it works for every game by itself.
**Where:** SHARED: `docs/js/shared/view.js` (`viewing`, `enter`, `leave`), `cloud.viewAs` in `docs/js/shared/cloud.js`, `playerView` in `cloud/worker.js`. The switch is on `docs/worlds/dnd/pages/settings.js`.
**How it works:**
- The server answers as it would answer that player, and refuses to save.
- In that tab `localStorage` is replaced by the tab's own storage. A bar at the bottom ends the view.

**To copy it:** nothing, as long as your code asks `cloud.who()` who is there and saves through `cloud` or `book`.
**Watch out:** `view.js` must load before anything else (first import in `docs/js/app.js`). From reading the code, not tried: the packs in IndexedDB are shared with the DM's other tabs, so right after switching the DM's packs may still be there until the first refresh.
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
**Tests:** the part with `settle` in `tests/test_story.mjs`.

## Bookmarks and My book
**What it does:** A ribbon on spells, creatures, feats and more. My book lists what's marked, with folders and notes, and holds private notes with tags, colours and dates.
**Take it when:** a game has long lists players come back to. **Skip it when:** content fits on a few pages.
**Where:** `docs/js/shared/marks.js` (`ribbon`, `markOf`, `marked`, `editMark`, `unmark`), `docs/js/shared/mine.js` (`mineRoute`).
**How it works:**
- A bookmark is an item of kind `m`: `{ t: 'spell', ref: 'warm-hands', name: 'Warm Hands', folder: 'Winter', note: '' }`.
- One click handler for the whole page looks for `data-rib`, so a list only has to print the button.
- A removed bookmark can be put back from the message at the bottom.

**To copy it:** make your own in your folder: the same button and one item a mark, with your `g` and `t`. Both files import D&D code, and the allowed kinds are fixed in `savedrules.js`: any other kind is saved as a spell. The owner wants bookmarks per book, shared by that book's campaigns, never by another game.
**Watch out:** a mark outlives what it points to. My book shows "Not here any more" instead of failing.
**Tests:** none of its own; the filtering of kind `m` is in `tests/test_story.mjs`.

## Automatic name links
**What it does:** Writing a place's or person's name anywhere makes it a link, with a small card when you point at it. `[[A new name]]` offers to make it. Each thing can list where it's mentioned.
**Take it when:** a game has a storyboard, a wiki or notes.
**Where:** SHARED: `docs/js/shared/textlinks.js` (`linkIndex`, `findLinks`, `linkUp`, `mentions`, `previews`, `namesOf`). Used outside D&D in `docs/worlds/teensinspace/story.js` (status: being built).
**How it works:**
- Give `linkIndex` the things this person can see: `[{ id, kind: 'b', d: { name: 'Old Mill', aka: 'the mill, Millhouse', text: '' } }]`. A hidden name is never linked, so it isn't given away.
- `linkUp` works on an element that already has its text, formatted or not.
- The longest name wins. A one-word name needs its capital in the text.

**To copy it:** import it. Links point to D&D's story, so set each `href` again afterwards, as `rich` does in the Teens in Space story.
**Watch out:** the index expects `d.name` and `d.aka` as texts, and `previews` also `d.text`, `d.color` and `d.type`. Put your things in that shape first.
**Tests:** `tests/test_story.mjs`.

## Screen helpers
**What it does:** Pop-up forms, menus, messages with Undo, icons, colour dots, dragging and pinching that work with mouse and fingers.
**Take it when:** always, before writing your own.
**Where:** SHARED: `docs/js/shared/ui.js` (`ask`, `say`, `menu`, `icon`, `btn`, `dots`, `gestures`, `shrink`, `calm`, `trail`, `styles`).
**How it works:**
- `const f = await ask('New camp', '<label>Name <input name="name"></label>')` gives the form's data, or null when closed.
- `say('Removed.', 'Undo', () => book.undo())` shows a message for a few seconds.
- `menu(x, y, [['Copy', f, { icon: 'copy' }], '-', ['Delete', g, { danger: true }]])`.
- `gestures(el, { what, pan, zoom, drag, drop, tap, menu })` is for maps and boards: a finger swipes the view, holding picks something up.
- `calm(draw)` waits with a redraw until the mouse or finger is up, or the click gets lost.

**To copy it:** import it, and call `await styles()` first. The looks are in `docs/css/story.css`, which only loads then.
**Watch out:**
- `docs/css/story.css` also styles D&D's story. Your own names need your prefix.
- `ask` closes when the address changes, and a click beside it closes it only if there is no text field.
- The text you pass as the body of `ask` is HTML: put `esc` around names.
- Astroprisma has its own look and its own messages instead of these.

**Tests:** none of its own. Try pages in a browser (last entry).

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
**Tests:** none found.

## Music player
**What it does:** A small player in the corner that goes on while you turn pages. It knows YouTube, Spotify, SoundCloud, Apple Music and plain sound files.
**Take it when:** campaigns have music.
**Where:** SHARED: `docs/js/shared/music.js` (`play`, `player`). Used by D&D's story and by `docs/worlds/teensinspace/board.js` (status: being built).
**How it works:** `play(url, 'Harbour song')`. Only known players are put in the page. Any other address opens in a new tab.
**To copy it:** import it, call `styles` first for its look, and run saved addresses through `webLink` from `docs/js/shared/savedrules.js`.
**Watch out:** `player` gives null for an address it can't play here.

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
- The DM's "backup of everyone's characters" holds all games' characters, but and `fromBackup` in `docs/worlds/dnd/characters/games.js` puts them back: D&D's are cleaned, another game's go back exactly as they were, with their `game`. Keep it that way: cleaning one game's character with another game's rules destroys it.
- There is no backup button for items of kind `a`. A full copy means exporting the online database.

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

**Tests:** `tests/test_shelf.mjs` uses all of it.

Ideas that aren't built yet: [ideas.md](ideas.md).

## A game's foundation in seven files (Cyberpunk RED)

**What it is:** the newest whole foundation: signpost, pages, packs, saving, rules, dice and look, each a file of its own, so several builders can add features side by side.
**Take it when:** you start a new game and want feature files that arrive when they're first opened.

**Where:**
- `docs/worlds/cyberpunkred/world.js`: the signpost, without data
- `docs/worlds/cyberpunkred/pages.js` (`show`, `prepare`): one line per section; a feature file only has to export `view` and maybe `leave`
- `docs/worlds/cyberpunkred/data.js`: packs merged in book order, links, tables, text
- `docs/worlds/cyberpunkred/store.js` (`put`, `secret`, `share`, `settle`, `act`, `foldActs`, `needed`): who sees what, and notes to somebody else's things
- `docs/worlds/cyberpunkred/dice.js`: the roll window
- `docs/worlds/cyberpunkred/look.js` with `docs/worlds/cyberpunkred/cpr.css`: flat tiles with one cut corner, named colours for night and day (`body.cpr-day`), a colour per kind of thing

**Watch out:**
- A note to somebody's thing can arrive while they have any page open. The file that understands it may not be there yet, and then the note was marked as done and lost. `needed` names the files that are missing and `pages.js` fetches them first.
- So the runner's page rolls for the players from any page of the game, not only from the fight. It still has to be open.

**Tests:** `tests/test_cyberpunkred.mjs`. Two real browsers on the real server code, one for the game master and one for a player, found what stand-in stores didn't: worth copying for any game with a shared table.
