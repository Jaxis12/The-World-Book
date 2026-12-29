# Library: creatures, items, rules and shops

Everything people look things up in: lists, stat blocks, rules pages, books, tables, prices and shops.
Also how content gets in: from a book's PDF to a content pack, and expansions that need no code.
All examples here are invented. Never import another game's files: copy them into your own folder and give the styles your own prefix.

## Which one to take

| Need | Entry |
|---|---|
| A long list to search, filter and sort | [Entry list](#entry-list) |
| Many versions or kinds of one creature under one name | [Versions and kinds in one entry](#versions-and-kinds-in-one-entry) |
| Hide books people don't use | [Which books show](#which-books-show) |
| Show a creature, person or ship with its numbers | [Stat blocks](#stat-blocks) |
| Let players see boss stats only when the DM says so | [Spoiler switch](#spoiler-switch) |
| Filters without tagging every entry by hand | [Facts read from text](#facts-read-from-text) |
| A place to wander and read, not only a list | [The library as a place](#the-library-as-a-place) |
| One search over everything, terms as links | [Look up](#look-up) |
| Rules chapters, house rules, unclear rules | [Rules pages and house rules](#rules-pages-and-house-rules) |
| What does this cost, and why | [Prices and money](#prices-and-money) |
| A shop the DM runs, or one players use alone | [Shops and market](#shops-and-market) |
| Give an item to another player's character | [Sending goods and the shared purse](#sending-goods-and-the-shared-purse) |
| Roll on a table and use the result | [Roll and loot tables](#roll-and-loot-tables) |
| Private content, expansions without code | [Content packs and expansions](#content-packs-and-expansions) |
| Open the owner's book at the page | [Page references](#page-references) |
| Cards, tokens, sheets or minis on paper | [Printing](#printing) |
| Turn a PDF into a pack | [From PDF to pack](#from-pdf-to-pack) |

## Entry list

**What it does:** A list of entries with search, filters, sorting and an A-Z bar. Opening an entry and going back returns to the same list.

**Take it when:** there are more than about 20 entries. **Skip it when:** a plain page with headings is enough.

**Where:**
- Full, for creatures: `docs/worlds/dnd/monsters/list.js` (`listView`), data in `docs/worlds/dnd/monsters/load.js` (`load`), sizes in `docs/worlds/dnd/monsters/sizes.js` (`crNum`, `linkTo`), pictures in `docs/worlds/dnd/monsters/thumb.js` (`useArt`, `thumb`).
- Set up by a config object, for items and feats: `docs/worlds/dnd/items/browse.js` (`KIND`, `browseRoute`).
- Spells, reusable inside other pages: `docs/worlds/dnd/spells/spells.js` (`spellsRoute`, `finder`).
- Small, hides cards already on the page: `docs/worlds/astroprisma/ref.js` (`gearView`), `docs/worlds/teensinspace/look.js` (`speciesView`). Second one, Status: being built.
- Middle size, one function for every list: `listPage` inside `docs/worlds/cthulhu/ref.js`. Status: being built.

**How it works:**
- Start with `listPage` for a new game. Take the config-object version when one list has many filters. Take the creature list when you also need versions and kinds.
- A config object holds everything special about a kind of entry. The page code stays the same:
```js
hats: { title: 'Hats', word: 'hat', facts: hatFacts,
  filters: (R, rows) => [['colour', 'Colour', 'Any colour', ['Red', 'Blue'], (f, v) => f.colour === v]],
  sorts: { name: ['A-Z', o => o.n[0]], colour: ['Colour', (o, f) => f.colour] } }
```
- Filter choices come from the entries themselves, so no choice gives an empty list. A filter with one choice or none is left out.
- Every change filters, sorts, draws, and writes the filters into the address with `history.replaceState`. That is why Back works and a filtered list can be shared as a link.
- The A-Z bar shows only when sorted by name. Other sorts get group headings with jump links.
- Long lists: `browse.js` draws 300 rows, then "Show all". The text of an entry is drawn when it is opened. Typing waits 90 ms.
- `browse.js` can also take one of your characters and say per entry: can take now, later, or not, with the reason.
- `listPage` searches all words of an entry, puts name hits first, and shows chapters as headings when nothing is searched.

**To copy it:** `browse.js` leans on item and feat facts, the character rules and `docs/js/shared/`. Replace `KIND`, the facts functions and the character check. `listPage` needs only the entries, a card function and `docs/js/shared/page.js`.

**Watch out:**
- Keep opened drop-downs in a variable of the module, not in the page, or they close when people come back.
- An entry that was renamed must keep its old address. `load` hides the old name from the list but keeps it in `DB.bySlug`, and search also finds old names.
- Creature addresses `#/m/<slug>` are on printed NFC tags. Never change an address you have given out.

**Tests:** `tests/test_browse.mjs`, `tests/test_spells.mjs`.

## Versions and kinds in one entry

**What it does:** The same creature from several books or years is one line with a small drop-down. Several kinds of one thing (every colour and age of one beast) are one category that opens. Nobody is lost and nobody is listed twice.

**Take it when:** entries from several books overlap: always, and for everything, not only creatures (the owner's rule, 2026-12-28: nothing is left out, the older version goes under the newer). **Skip it when:** one book, no variants.

**Where:** `docs/worlds/dnd/monsters/kinds.js` (`kindName`, `apart`, `yearOf`, `everyone`, `families`, `once`, `entries`, `versionName`), `docs/worlds/dnd/monsters/bodies.js` (`BODIES`, `times`, `lend`), `docs/worlds/dnd/monsters/doubles.json`, `docs/worlds/dnd/monsters/books.js` (`bookOf`). Drawn by `docs/worlds/dnd/monsters/list.js`.

**How it works:**

Two different ideas. Keep them apart:
- A **version** is the same creature again: another year, book or form. Shown as "2025", "2014", "Book name · winged form".
- A **category** is several different kinds of one thing. Shown as "Moss Beasts", with each kind inside, and each kind can have versions.

Data on an entry (all optional except the first three):
```js
{ slug: 'moss-beast-elder', name: 'Moss Beast Elder', type: 'plant',
  own: true, book: 'Book of Moss', page: 12,   // from a private pack
  srd: '5.2',                                  // from the free rules: which edition
  twin: 'moss-beast',                          // the newer version of this very creature
  group: 'Moss folk',                          // said by the book
  mini: ['moss-beast'],                        // whose body it uses, best first
  who: true }                                  // a named person: never one of a kind
```
Beside it: `doubles.json` as `{ "old-slug": "newer-slug" }`, for one creature that got another name in a newer edition. `BODIES` as `{ slug: ['lender', ...] }`, for entries without art.

`families(DB, all)` gives each slug a group. It uses three union-finds (a "who is joined with whom" table where `union(a, b)` merges two sets):
1. **kind.** Join everything with the same `kindName`: the name without a year, without ", X Form", lower case, no punctuation, no plural s. A named person is keyed by slug, so two people with one name stay apart. Then join each `twin`, and each pair in `doubles.json`.
2. **group** starts as a copy of kind.
3. **mini.** Join everything that uses the same body (same art, borrowed art, first `mini` or `BODIES` entry, twin). Inside one body, A and B go in one group only if B's name holds all the whole words of A's name. So "Moss Beast" takes in "Moss Beast Elder". An entry that only borrows a body keeps its own line.
4. **The rest.** A private entry with no art and no body joins the longest plain name of one or two words that its own name holds, if the type is the same.
5. **Categories by rule.** An ordered list of `[pattern, label]`. The first match wins, so the more telling patterns come first. Use it for what names alone can't say, like "swarm of ..." or colour + beast + age.
6. **`apart`.** Objects, vehicles and summoned things get groups of their own, whatever they are called.

It returns a Map from slug to group key, with `.kind` (slug to version key) and `.label` (group key to category name).

`entries(DB, rows, of)` turns the rows left after filtering into what is drawn:
```js
{ key, title, kinds: [{ title, list: [newest, older] }], list: [/* all of them */] }
```
- Versions: newest year first. Kinds: the plain one first, then lowest level, then name.
- Title: the category's label, else the shortest name among the kinds. One kind left after filtering keeps its own name.
- `once` drops an exact copy: same name, book, page and main numbers.
- `versionName` says the year or the book, and the form or other name. If two would read the same it adds the campaign or book.
- One version draws as a link. More draw as a button with a hidden list under it.

`lend(DB)` gives an entry without art the approved art of the first body it lists. It scales only in whole pixels (`times`) and marks the entry `lent`. Its own art always wins.

**To copy it:** for names, twins and headings alone, start from `systems/starters/versions.js`. With shared art or many books, take `kinds.js` whole. Replace: the category patterns, the `apart` rule, how a year is found (`yearOf`), and the numbers `once` compares. Drop step 3 and `bodies.js` if your game has no shared art. `kinds.js` also takes a small name helper from `docs/worlds/dnd/combat/fights.js`: copy that function too.

**Watch out:**
- Work out the groups over **all** entries, once. Filter afterwards. Otherwise groups change while people type.
- Shared words are not enough: "fire snake" may be no snake at all. That is why step 3 needs a shared body and step 4 needs the same type.
- Patterns guessed from memory put things in the wrong place. Print the whole real list first, then write them. See `tools/work/LESSONS.md`.
- The same idea exists for characters' races: `docs/worlds/dnd/characters/kins.js`. There the newest book is the entry and older versions are inside it.
- Spells do it more simply: older versions are a separate file, `docs/worlds/dnd/spells/oldspells.json`, with a line on what changed (`oldSpells` in `spells.js`).

**Tests:** `tests/test_kinds.mjs` (nobody lost, nobody twice, no two categories with one name), `tests/test_bodies.mjs`.

## Which books show

**What it does:** People switch books off. Entries from those books leave the lists. A count says how many are hidden, with a link to show them.

**Take it when:** you have three or more books. **Skip it when:** the game always uses everything. The owner's rule for Astroprisma is that every expansion is always on, so the toggles there were taken out.

**Where:** `docs/worlds/dnd/monsters/books.js` (`bookOf`, `off`, `setOff`, `booksIn`, `campaignsIn`, `options`, `fits`, `switches`). Astroprisma: `docs/worlds/astroprisma/expand.js` (`bookOn`, `expansions`).

**How it works:**
- `localStorage` holds the names of books switched **off**. A new book is therefore on by itself.
- `docs/js/shared/prefs.js` (`settle`, `start`) copies the setting to the person's saved things, so it follows them to another device.
- The "where it's from" filter has books (`b:Book of Moss`) and campaigns (`g:Swamp Trip`). Picking a book there shows it even when it is off.
- Look up ignores the switches: a search should find everything.

**To copy it:** take the file. Replace `bookOf` and the storage key. Add the key to `KEYS` in `docs/js/shared/prefs.js` if it should follow the person. That is a shared file.

**Tests:** `tests/test_books.mjs`. How settings follow a person is tested in `tests/test_story.mjs`.

## Stat blocks

**What it does:** Shows a creature, person or ship as the block players know from the book.

**Take it when:** the game has anything with numbers. Pick the D&D version to read, the Cthulhu version to roll from the block, the Astroprisma version when an enemy rolls a die to choose its move.

**Where:**
- D&D: `docs/worlds/dnd/monsters/statblock.js` (`statBlock`, `mod`, `crText`), page around it in `docs/worlds/dnd/monsters/page.js` (`creatureView`), summoned creatures in `docs/worlds/dnd/spells/spellblock.js` (`spellCreature`).
- Astroprisma: `docs/worlds/astroprisma/ref.js` (`foesView`, `statRow`). One block for enemies and ships.
- Cthulhu: `docs/worlds/cthulhu/ref.js` (`statBlock`, `wireDice`, `peopleView`). Status: being built.

**How it works:**
- The entry is plain data. Lists of `{ name, desc }` hold traits and actions. Empty lines are left out, and a missing number says it isn't known:
```js
{ name: 'Moss Beast', size: 'Large', ac: [13], hp: 40, hpRoll: '...', speed: { walk: 30 },
  traits: [{ name: 'Damp', desc: '...' }], actions: [{ name: 'Slap', desc: '...' }] }
```
- Numbers that depend on something else (a spell's level) are kept as text, not as a number.
- The rolling version makes each number a button with a data attribute (check, damage, loss). One listener, `wireDice`, rolls them. Shift or Alt click changes the kind of roll. The result also goes in the campaign's log.
- The move-table version shows moves as rows by die result.
- The D&D page adds previous and next, other versions, the bookmark, the mini, and for the DM where the creature is in the campaigns.

**To copy it:** the functions return HTML from one object, so they copy well. Replace the fields. Escape every text from a pack with `esc`.

**Watch out:** if several books fill in one creature differently, keep them as versions. Don't mix numbers.

**Tests:** none for the drawing itself. Write one with an entry that misses half its fields.

## Spoiler switch

**What it does:** Players can't see bosses. The DM flips one switch and they can, and back again.

**Take it when:** a DM has secrets in the same lists players use. **Skip it when:** the game has no DM, or the owner says everyone may read everything. That is the choice for Cthulhu and Teens in Space (both: Status: being built).

**Where:** `docs/js/story/dm.js` (`bosses`, `spoilerPack`, `spoilersOn`, `setSpoilers`, `dmMonsters`). The switch itself is in `docs/worlds/dnd/monsters/list.js`.

**How it works:**
- Packs whose name starts with `dm-` are given to the DM only. The server does this, not the page.
- On: the DM's page builds a pack of bosses with full numbers, strips the DM's notes from it, and shares it (`cloud.share`). Off: `cloud.unshare`.
- A player's page asks for new packs on list pages and draws again when the answer changes.
- If a boss is corrected while the switch is on, the pack is shared again.

**To copy it:** the pattern is "a second pack that exists only while it's allowed". Write your own function that picks and strips the entries. `dm.js` is D&D code although it is in a shared folder.

**Watch out:** never hide a secret with CSS or a check in the page. If the browser has it, a player can read it.

**Tests:** `tests/test_spoilers.mjs`.

## Facts read from text

**What it does:** Works out what an entry does from its own text (damage kind, target, shape, what it's made of), so filters work with nobody tagging anything.

**Take it when:** you have hundreds of entries in steady wording. **Skip it when:** there are few: put the field in the pack.

**Where:**
- Spells: `docs/worlds/dnd/spells/spellfacts.js` (`facts`, `KINDS`, `DAMAGE`, `CONDITIONS`, `SHAPES`).
- Items and feats: `docs/worlds/dnd/items/itemfacts.js` (`GROUPS`, `RARITY`, `itemFacts`, `featFacts`).
- Lasting bonuses onto the character sheet: `docs/worlds/dnd/items/itemfx.js` (`readFx`, `tidyFx`, `saysFx`, `itemFx`).
- Rewards, costs and choices of a table row: `docs/worlds/astroprisma/effects.js` (`readEffect`, `rowOffers`, `applyEffect`), needs and payments in `docs/worlds/astroprisma/exkit.js` (`needsOf`, `payOptions`, `offersOf`).

**How it works:**
- One function takes an entry and gives a flat object: `{ does: ['damage'], shape: 'cone', saves: ['dexterity'] }`. Results are kept in a WeakMap.
- Patterns do most of the work. A short list by hand fixes the exceptions. A field in the pack always beats the guess.
- For bonuses on a sheet, be strict. Anything with a condition, a time limit or a target stays as text. A missed bonus is better than a wrong one. The bonus counts only while the item is worn.

**To copy it:** copy the shape, not the patterns. They fit one publisher's wording.

**Watch out:** print the result for **every** real entry and read it. For `itemfx.js` that list is kept as a file (`tests/itemfx.txt`), so any change shows up in the test.

**Tests:** `tests/test_spells.mjs`, `tests/test_browse.mjs`, `tests/test_itemfx.mjs`.

## The library as a place

**What it does:** The Grand Library: rooms with shelves of books to open and read page by page, furniture with items on it, a vault, and a locked door for the DM's things. It stands beside the plain lists.

**Take it when:** the lists work and people would enjoy browsing. **Skip it when:** the lists aren't there yet. This one is for fun, not for finding.

**Where:**
- `docs/worlds/dnd/library/library.js` (`libraryRoute`): rooms and addresses.
- `docs/worlds/dnd/library/bookcraft.js` (`cover`, `spine`, `shelf`, `contents`, `readBook`): draws and opens books. The most reusable part.
- `docs/worlds/dnd/library/spellbooks.js` (`spellCases`, `spellPlace`, `openSpellBook`) and `docs/worlds/dnd/library/featbooks.js` (`featBooks`, `featCases`, `featPlace`, `openFeatBook`): which book each entry is in.
- `docs/worlds/dnd/library/racks.js` (`ROOMS`, `RACKS`, `rackOf`, `inVault`) and `docs/worlds/dnd/library/furniture.js` (`furniture`, `DRAWN`): which piece of furniture an item is on, and its picture.
- `docs/worlds/dnd/library/guard.js` (`LINES`, `door`, `guard`): the locked door.
- Styles: `docs/worlds/dnd/library/library.css`, loaded only here.

**How it works:**
- Every entry has exactly one place. Spells go by school and level. Items go by what the thing **is**, not what it does. The vault shows copies of the rarest.
- The librarian's search covers names and places, and links to the spot.
- `readBook` shows two pages on a wide screen and one on a phone. Arrow keys and swipes turn pages. Each page has its own address.
- `?at=` in the address brings people back to the shelf they left.
- The locked door's page for players holds nothing about what is behind it.

**To copy it:** `bookcraft.js` and the styles first. Then write your own "place of an entry" function and rooms. The drawings are SVG made for this site.

**Watch out:** keep one test that every entry has a place and every place a picture. New books bring items no pattern knows.

**Tests:** `tests/test_library.mjs`.

## Look up

**What it does:** One search box over everything: conditions, rules, items, spells, creatures, tables. Words like a condition's name become links wherever they are in a text.

**Take it when:** people need answers in the middle of a session. D&D has it, and Cyberpunk RED has a second one, below. The other games search per page.

**Where:** `docs/worlds/dnd/rules/look.js` (`entries`, `search`, `linkTerms`, `linkTermsIn`, `allEntries`, `openRules`, `lookRoute`), free data in `docs/worlds/dnd/rules/lookup.json`.

**How it works:**
- Every kind of thing is turned into the same small entry. The body is a function, so it is built only when opened:
```js
{ n: 'Soggy', k: 'condition', s: 'Condition', t: 'plain text to search', alt: ['wet'], body: () => '<p>...</p>', href: '' }
```
- Order of results: exact name, name starts with it, a word starts with it, all words are in the name, another name, somewhere in the name, somewhere in the text.
- Kinds are chips with counts. 60 results at a time. A text hit shows the words around it. One hit, or an exact one, opens by itself.
- Who sees what: everyone gets the free rules, signed-in players also the shared packs, the DM also the DM packs. The list is kept in memory and built again when the person or the packs change.
- `linkTerms` links the first mention of a term only. Longest names go first. Headings and existing links are skipped.

**To copy it:** `search` and `linkTerms` are general. Write your own function that turns your pack's lists into entries. If all your content is in one pack object, that is a short loop over the lists.

**The pack-driven one:** `docs/worlds/cyberpunkred/ref.js` (`KIND`, `search`, `factsOf`, `bodyOf`, `versions`, `rollTable`, `ruling`, `cityMap`). One table, `KIND`, says per list what it's called, its filters, its columns and its facts; every list, entry page and search result is made from it. A field nobody foresaw still shows, with its name in words. Start here when all content sits in packs. The first page is a reading order for somebody who has never played. Tests: `tests/test_cpr_ref.mjs`.

**Watch out:** older versions of a rule should fold inside the newest one ("Older version"), or a search gives the same name twice.

**Tests:** `tests/test_tables.mjs` (runs a browser).

## Rules pages and house rules

**What it does:** The rules as chapters to read, with house rules and unclear rules listed plainly.

**Take it when:** always. A new game's first page after the cover.

**Where:**
- `docs/worlds/astroprisma/ref.js` (`rulesView`, `tablesView`, `factionsView`, `roleView`, `originView`).
- `docs/worlds/cthulhu/ref.js` (`rulesView`, `loreView`, `page`). Status: being built.
- `docs/worlds/teensinspace/look.js` (`rulesView`, `partHtml`, `priceText`, `questionsView`), pure numbers in `docs/worlds/teensinspace/rules.js` (`costOf`, `levelNow`, `statOf`). Status: being built.
- D&D has no chapters: its rules and house rules are entries in Look up.

**How it works:**
- A rule is `{ id, name, chapter, page, text }`. The text is a small markdown. `md` in the game's `data.js` draws it, with links like `[[t:moss-finds]]` to other entries.
- Previous and next follow the book's order. A page tag says where it is in the book.
- House rules are a list of their own, so they are never mixed up with the book:
```js
{ id: 'h3', topic: 'Damp', page: 12, book: 'what the book says', rule: 'what we do', why: '...', question: 'only while the owner has not decided' }
```
- An open question shows "waiting for the owner's ruling".
- Keep rules that are sums (costs, level, limits) in a file with no page code, like `docs/worlds/teensinspace/rules.js`. Node can test it without a browser.

**To copy it:** Astroprisma's `rulesView` for a chapter reader. Teens in Space's split of `rules.js` and `look.js` for a clean start.

**Watch out:** say on the page when something is a house rule or a guess. Never show a guess as the book's rule. This is a permanent rule in `AGENTS.md`.

**Tests:** `tests/test_astroprisma.mjs`, `tests/test_teensinspace.mjs`.

## Prices and money

**What it does:** Gives every item a price, says how it was worked out, and does sums with several coins without rounding errors.

**Take it when:** things can be bought or shared.

**Where:**
- Working out a price: `docs/worlds/dnd/items/itemfacts.js` (`worthOf`, `WORTH`).
- Coins of one kind of money: `docs/worlds/dnd/items/coins.js` (`cp`, `cpText`, `coins`, `share`, `readCoins`).
- Several currencies that can't be swapped: `docs/worlds/astroprisma/data.js` (`cost`, `MONEY`).
- A price grid by quality: `docs/worlds/teensinspace/look.js` (`priceText`) and `docs/worlds/teensinspace/rules.js` (`costOf`). Status: being built.

**How it works:**
- `worthOf` goes down a list: the item's own price, "ask the DM", "not for sale", priceless, then the table by rarity plus the base item. The answer says which one it was.
- Coins are added up in the smallest coin, as whole numbers. They turn back into bigger coins only to be shown.
- Several currencies are an object, `{ shells: 50, moss: 2 }`. All of it must be there to pay.

**To copy it:** `coins.js` works with other rates in `RATE`. `cost` is a few lines.

**Watch out:** print the list of items with no price before you call it done.

**Tests:** `tests/test_prices.mjs` (prices), `tests/test_shops.mjs` (coins).

## Shops and market

**What it does:** Two kinds of shop. In D&D the DM stocks a shop and hands things over. In Astroprisma the players open the shop, buy, sell and craft on their own.

**Take it when:** D&D version: there is a DM and a story map. Market version: no DM, or shops follow fixed rules.

**Where:**
- DM's shop: `docs/worlds/dnd/items/shops.js` (`pickHtml`, `editItems`, `sendItem`, `itemsBox`, `itemsClick`, `worth`, `showItem`).
- Market: `docs/worlds/astroprisma/market.js` (`SHOPS`, `STALLS`, `soldAt`, `notSoldWhy`, `sellPrice`, `sellsAt`, `marketView`), styles `docs/worlds/astroprisma/ap-shop.css`.
- Teens in Space has a gear and price page only. Status: being built.

**How it works, DM's shop:**
- A shop is part of a place in the story: `shop: { name, note, open, stock: [{ name, kind, gp, n, hid, out }] }`. No `n` means plenty. `hid` is seen by the DM only.
- "Fill it for me" puts in a set of goods for a kind of shop. Magic shops get a random pick. DM-only and fan-made items are left out.
- Players look. The DM presses send. There is no buy button for players.
- The item's text is copied into the stock only when players can't look it up themselves.

**How it works, market:**
- Shops are pages by kind of gear. Buying works only while the crew is at a trading place that will serve them. Otherwise people can look around.
- When something can't be bought, the page says why in words (`notSoldWhy`).
- The sheet is copied, changed, checked and only then saved. A half-finished sale can't happen. Each sale is written in the journal.
- The person running the voyage saves to it directly. A crewmate's page posts a note that the runner's page carries out.
- The picture wall: a hidden second picture has each item painted in its own number, so a click on the shop picture finds the item.
- Keyboard focus is put back after each redraw.

**To copy it:** the DM's shop needs the story board. The market needs the sheet, the voyage and the journal. In the market, replace every name of a place, group or service: they are written in the code.

**Watch out:**
- `market.js` reads some offers out of the text of the book's rules. If the wording changes, the button is gone. In a new game, put offers in fields.
- "Is this character alive" and stowing goods are written in both `market.js` and `exkit.js`. Make one copy.

**Tests:** `tests/test_shops.mjs`, `tests/test_ap_shop.mjs`.

## Sending goods and the shared purse

**What it does:** Gives an item or money to someone else's character, safely. The party can also have a shared pot.

**Take it when:** more than one person can change things.

**Where:**
- D&D parcels: `docs/worlds/dnd/items/shops.js` (`sendItem`), taken in by `docs/worlds/dnd/characters/bag.js` (`takeIn`, `reveal`, `truth`).
- Shared purse: `docs/worlds/dnd/items/purse.js` (`purseHtml`, `purseClick`).
- Astroprisma gifts: `docs/worlds/astroprisma/exkit.js` (`giftsFor`), taken in by `docs/worlds/astroprisma/crew.js` (`takeGifts`).

**How it works:**
- Rule: only the owner's page changes a character. The sender saves a parcel. The owner's page takes it in, notes its id on the sheet, and the sender's page then clears it.
```js
{ id, kind: 'i', up: '~', see: [ownerId], d: { to: 'character id', name: 'Damp Hat', n: 1, from: 'Hat shop', paid: 5 } }
```
- The noted id stops a parcel from arriving twice, also after a lost connection.
- Unidentified things carry `un` and the truth in `real`. The server takes `real` out of the player's copy until the DM reveals it (`docs/js/shared/savedrules.js`).
- The purse is `{ cp, items, log }` on the party. Add, split, spend, give, sell. Someone who can't afford a thing gives a warning, not a stop.

**To copy it:** take the parcel idea even if your shop is different. `giftsFor` is the smallest version: it compares the sheet before and after and sends the difference.

**Watch out:** a new kind of saved thing, or a new secret field, needs a rule in `docs/js/shared/savedrules.js`. The server uses the same file. It is shared by all games.

**Tests:** `tests/test_shops.mjs`, `tests/test_story.mjs`, `tests/test_ap_expansions.mjs`.

## Roll and loot tables

**What it does:** Shows a table, rolls on it, marks the row, and can carry out what the row says.

**Take it when:** the game has tables. Pick plain tables for reading, rows as data when the result should do something.

**Where:**
- Plain, from markdown: `docs/worlds/dnd/rules/look.js` (`rollTable`). DM's own tables: `docs/js/story/dm.js` (`loadTables`, `dmTables`, `tableLink`).
- Rows as data: `docs/worlds/astroprisma/dice.js` (`roll`, `fits`, `rowFor`, `onTable`), pages in `docs/worlds/astroprisma/ref.js` (`tablesView`, `rowAt`).
- One table leading to the next: `docs/worlds/astroprisma/chain.js` (`rollChain`, `chainHtml`, `rowCard`).
- Tables read by the faces of the dice, not the total: `docs/worlds/astroprisma/faces.js` (`facesRow`, `byFaces`, `facesIn`).
- Rows as simple lists of columns: `docs/worlds/cthulhu/ref.js` (`tablesView`, `rowAt`). Status: being built.

**How it works:**
```js
{ id: 'moss-finds', name: 'Moss finds', dice: 'd6', page: 14, rows: [
  { roll: '1-2', name: 'Nothing', text: '...' },
  { roll: '3-6', name: 'A hat', text: '...', gear: ['damp-hat'], then: ['hat-colour'] }] }
```
- `fits` reads "3", "1-2", "96-00" and "10+". `rollTable` does the same on a drawn table by reading its first column.
- "I rolled N": people at a real table type their own dice.
- `rollChain` follows `then` to other tables, up to a fixed number of steps, so a circle can't hang the page.
- Choices and further rolls in a row are buttons. The result can go to the journal, the quest log or a fight.
- D&D's DM tables are in a DM pack, so players never get them.

**To copy it:** `dice.js` and `faces.js` have no book content and copy as they are. `chain.js` leans on `effects.js`, the gear list and the factions.

**Watch out:** check in your merge script that the rows cover every result of the dice, with no gap and no overlap.

**Tests:** `tests/test_astroprisma.mjs`, `tests/test_tables.mjs` (runs a browser).

## Content packs and expansions

**What it does:** Bought content lives in private packs online, never in this repo. A new book is a new pack: its gear, tables and foes show up everywhere with no code change.

**Take it when:** always, for any game with bought books.

**Where:**
- `docs/worlds/cthulhu/data.js` (`LISTS`, `COC`, `load`, `build`, `get`, `find`, `link`, `md`, `pageTag`). Status: being built.
- `docs/worlds/teensinspace/data.js` (`LISTS`, `TS`, `load`, `build`, `get`, `md`, `pageTag`). Status: being built.
- `docs/worlds/astroprisma/data.js` (`LISTS`, `AP`, `load`, `build`, `get`, `md`, `pageTag`, `bookName`).
- Checking packs people add themselves: `docs/worlds/dnd/characters/packs.js` (`tidyPack`, `checkPack`, `withoutRepeats`, `KINDS`).
- Playing an expansion's own rules: `docs/worlds/astroprisma/expand.js` (`exDo`, `applyAct`, `expandClick`, `trackerHtml`, `floorPlan`) and `docs/worlds/astroprisma/exkit.js` (`rowPlayHtml`, `offersOf`, `give`, `recorder`).

**How it works:**
- A pack is one JSON object with a head and lists:
```js
{ format: 'world-book-pack', game: 'mossgame', book: { id: 'swamp', name: 'Swamp Book', short: 'SB', n: 2 },
  gear: [{ id: 'damp-hat', name: 'Damp Hat', page: 7 }],
  tables: [{ id: 'moss-finds', add: true, rows: [/* more rows for a table in the core book */] }] }
```
- `build(packs)` is pure: packs in, one object out. Core book first, then by `n`. The same id later replaces the earlier one. `add: true` adds rows to a table that exists.
- `load` gets the packs with `cloud.shared()`. If nothing came, it asks once more.
- Every entry gets `src`, the book it came from, for the page tag.
- Free content can be a pack too, with `n: 0`. The bought book's entries replace it.
- Expansion rules in play: a button makes a small operation, `{ k: 'pay', ... }`. All changes of one press are collected and saved together. A crewmate's page sends the operation with its dice, and the runner's page plays it again with the same dice. Rows used up are marked, so nothing pays twice.
- `packs.js` is for packs from people you don't control. It limits every field and tries every class at several levels before saying yes.

**To copy it:** Teens in Space's `data.js` is the smallest. Take it and change `LISTS`. Write a SCHEMA file for your packs in `personal/books/<id>/`, and a merge script that stops at an unknown link. Send with `personal/load_pack.mjs`.

**Watch out:**
- One pack may be 2,000,000 bytes at most. Split pictures over several packs (`part`).
- Ids are forever: saved characters point to them.
- Pack text is untrusted. `md` must escape it.
- Code that knows an expansion's name is a sign that a field is missing in the pack.

**Tests:** `tests/test_astroprisma.mjs`, `tests/test_ap_expansions.mjs`, `tests/test_teensinspace.mjs`, `tests/test_packs.mjs`. All use invented packs, so they run without the private files.

## Page references

**What it does:** Says "Swamp Book, page 12" beside an entry. For the DM it is a button that opens their own PDF at that page.

**Take it when:** always note the page. The button only pays off for long books used at the table.

**Where:** `docs/js/shared/bookpdf.js` (`setBooks`, `bookNamed`, `pdfButton`, `pageLink`). Text only: `pageTag` in each game's `data.js`.

**How it works:**
- `page` in the pack is the number **printed** in the book.
- The PDF is picked once by the DM and stays in that browser (IndexedDB). It is never sent anywhere.
- A DM pack says which printed page is which PDF page, at a few points. The nearest known point gives the rest.
- Players see the text, not the button.

**To copy it:** the file is shared. Call `setBooks` with your books. It is only filled for D&D now.

**Watch out:** open the new tab directly in the click, then load the PDF. Otherwise the browser blocks it as a pop-up. Write pages down while reading the book: finding them later costs much more.

**Tests:** none yet. Write one if you change the page sums.

## Printing

**What it does:** Tokens, cards with backs, filled-in sheets, and 3D-printed minis.

**Where:**
- Cards, tokens and sheets on paper: `docs/worlds/astroprisma/art.js` (`tokensView`, `cardPages`, `backOf`, `tileCaption`, `cardFor`, `cardHtml`).
- Minis: `docs/worlds/dnd/monsters/print.js` (`printView`) with `docs/js/minis/mini.js` (`palette`, `drawFlat`), `docs/js/minis/threemf.js` (`make3MF`, `makeSTLZip`) and `docs/js/minis/themes.js` (`themes`).
- What still has to be printed for a campaign: `docs/js/story/printlist.js` (`printList`, `stillToPrint`, `setPrinted`, `printListHtml`).

**How it works:**
- Paper: pick how many of each, then the browser prints. Everything else has the class `no-print`. Sizes are in millimetres.
- Card backs go on the next page with every row mirrored, for flipping on the long edge.
- Pictures are a list in the pack: `{ id, set, name, of, w, h, pic }`. Fan-made art shows its maker's name.
- The mini page makes the 3D file in the browser and checks that the copies fit on the plate.
- The print list counts the most of each creature needed in one fight, minus what is ticked as printed.

**To copy it:** `cardPages` is a small pure function. The mini files are shared and need only a pixel picture. The print rules are in `.claude/skills/world-book/SKILL.md`: don't change them.

**Tests:** `tests/test_export.mjs`, `tests/test_printlist.mjs`.

## From PDF to pack

**What it does:** Turns one of the owner's books into a checked pack. A script reads, counts and compares. The agent only writes the words.

**Take it when:** a book is added. For D&D follow the steps in `.claude/skills/book-campaign/SKILL.md`.

**Where:** `tools/books/README.md`, `tools/books/book.py`, the list of steps in `tools/books/pipeline.md`, lessons in `tools/work/LESSONS.md`, the log `tools/work/log.py`.

**How it works:**
- The coverage list of a World Book is counted by `python tools/books/coverage.py <id>`; what still has to come in goes under its "Notes".
- Read the PDF to text once, page by page, and list what is on each page. Every page is ticked off, so nothing is skipped quietly.
- The script drafts the entries. The agent writes texts in its own words. Numbers stay exact.
- Each entry has its printed page.
- A second reader checks the draft against the book and writes down what was wrong.
- Then checks (links, prices, missing pages), then the pack is sent.
- The book, the notes and the pack stay in `personal/` and online, never in the repo.

**To copy it:** the tools in `tools/books/` read every pack as D&D, so they don't fit another game. The newer games did this: a SCHEMA file first, the book in parts (one file per chapter), a merge script that checks ids and links, then send. Copy those steps.

**Watch out:** write the SCHEMA before the first chapter. Unclear rules go in the `house` list with a question for the owner, not as a guess.

**Tests:** `tests/test_books.py`, `tests/test_book_sheets.py`, `tests/test_layout_of_books.py`, `tests/test_pipeline.py`.

Ideas that aren't built yet: [ideas.md](ideas.md).

## A market with stalls, and night markets rolled up (Cyberpunk RED)

**What it is:** a walk past stalls, a basket, one till that checks money, reach and what fits in the body, selling back, and night markets that are rolled up, kept and opened for a campaign.
**Take it when:** shopping is part of the fun and not everything is always for sale to everyone.

**Where:**
- `docs/worlds/cyberpunkred/wares.js`: trade as sums, no page
- `docs/worlds/cyberpunkred/market.js` (`counter`, `atTill`, `sellWindow`, `buyer`) with `docs/worlds/cyberpunkred/market.css`
- `docs/worlds/cyberpunkred/night.js`: rolling one up, keeping it, printed ones

**To copy it:** start with `wares.js` and replace the price steps and who may buy what. An order to somebody else is an item with a note back (`onAct('order', ...)`).
**Tests:** `tests/test_cpr_market.mjs`.
