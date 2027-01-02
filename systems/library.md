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
| Lists, entry pages and search for thirty kinds of things, from one table | [Look-up made from the packs](#look-up-made-from-the-packs) |
| Rules chapters, house rules, unclear rules | [Rules pages and house rules](#rules-pages-and-house-rules) |
| What does this cost, and why | [Prices and money](#prices-and-money) |
| A shop the DM runs, or one players use alone | [Shops and market](#shops-and-market) |
| Stalls, a basket, rare goods to order, haggling, one-night markets | [A market with stalls](#a-market-with-stalls-and-night-markets-rolled-up-cyberpunk-red) |
| Training, a healer, a practice fight in town | [Town services and training](#town-services-and-training) |
| Making things from scrap, smuggling, a licence to sell | [Crafting, taking apart and forbidden goods](#crafting-taking-apart-and-forbidden-goods) |
| Give an item to another player's character | [Sending goods and the shared purse](#sending-goods-and-the-shared-purse) |
| Players make their own items, with writing not everybody can read | [Items people make themselves](#items-people-make-themselves-and-writing-in-a-language) |
| Players give and trade things safely, and only the DM gives made ones | [Giving and trading](#giving-and-trading-without-doubling-anything-and-only-the-dm-gives-made-things) |
| Ask the DM for something and get an answer | [An inbox](#an-inbox-and-asking-the-dm-for-something) |
| Put something up for the whole party to work out | [Group analysis](#group-analysis) |
| Roll on a table and use the result | [Roll and loot tables](#roll-and-loot-tables) |
| Private content, expansions without code | [Content packs and expansions](#content-packs-and-expansions) |
| Open the owner's book at the page | [Page references](#page-references) |
| Cards, tokens, sheets or minis on paper | [Printing](#printing) |
| Turn a PDF into a pack | [From PDF to pack](#from-pdf-to-pack) |
| Twenty kinds of entries, and a page for each without writing twenty pages | [A library that draws any list](#a-library-that-draws-any-list-lancer) |

## Entry list

**What it does:** A list of entries with search, filters, sorting and an A-Z bar. Opening an entry and going back returns to the same list.

**Take it when:** there are more than about 20 entries. **Skip it when:** a plain page with headings is enough.

**Where:**
- Full, for creatures: `docs/worlds/dnd/monsters/list.js` (`listView`), data in `docs/worlds/dnd/monsters/load.js` (`load`), sizes in `docs/worlds/dnd/monsters/sizes.js` (`crNum`, `linkTo`), pictures in `docs/worlds/dnd/monsters/thumb.js` (`useArt`, `thumb`).
- Set up by a config object, for items and feats: `docs/worlds/dnd/items/browse.js` (`KIND`, `browseRoute`).
- Spells, reusable inside other pages: `docs/worlds/dnd/spells/spells.js` (`spellsRoute`, `finder`).
- Small, hides cards already on the page: `docs/worlds/astroprisma/ref.js` (`gearView`), `docs/worlds/teensinspace/look.js` (`tropesView`, `improvementsView`, `shipsView`).
- Middle size, one function for every list: `listPage` inside `docs/worlds/cthulhu/ref.js` (not exported). Wide tables of skills, weapons and gear: `rulesView` there.
- Made from a table of kinds, with a page per entry: [Look-up made from the packs](#look-up-made-from-the-packs).

**How it works:**
- Start with `listPage` for a new game. Take the config-object version when one list has many filters. Take the creature list when you also need versions and kinds.
- A config object holds everything special about a kind of entry. The page code stays the same:
```js
hats: { title: 'Hats', k: ['hat'], hint: 'Red, straw...', word: ['hat', 'hats'], facts: hatFacts, lead: 4,   // k: which kinds of entry; lead: filters always in view
  filters: (R, rows) => [['colour', 'Colour', 'Any colour', [['red', 'Red'], ['blue', 'Blue']], (f, v, o) => f.colour === v]],
  sorts: { colour: ['By colour', (f, o) => [f.colour, f.colour]], name: ['A to Z', (f, o) => [o.n[0], o.n[0]]] },   // gives [order, heading]
  line: (f, o) => [f.colour, o.book], tag: f => f.kind }   // the small line under the name, and the label beside it
```
- Filter choices come from the entries themselves, so no choice gives an empty list. A filter with one choice or none is left out.
- Every change filters, sorts, draws, and writes the filters into the address with `history.replaceState`. That is why Back works and a filtered list can be shared as a link.
- The A-Z bar shows only when sorted by name. Other sorts get group headings with jump links.
- Long lists: `browse.js` draws 300 rows, then "Show all". The text of an entry is drawn when it is opened. Typing waits 90 ms.
- `browse.js` can also take one of your characters and say per entry: can take now, later, or not, with the reason.
- `listPage` searches all words of an entry, puts name hits first, and shows chapters as headings when nothing is searched. It takes one extra filter
  (`more`), so three small lists can be one page with a "which kind" filter: Cthulhu's `loreView` does that.
- The small one: mark each card `data-find="words to search"` and each group of cards `data-group`. One function (`find` in Teens in Space's `look.js`, not exported)
  hides what doesn't match, hides empty groups and says "Nothing matches."
- An entry's page can work things out backwards: who knows this spell and where it's found (`loreView`), or which classes can use it (`casters` in `spells.js`).
  When there's an older version, it says what changed.

**To copy it:** `browse.js` leans on item and feat facts, the character rules and `docs/js/shared/`. Replace `KIND`, the facts functions and the character check.
`listPage` needs the entries, a card function, `page` from the same file, `esc` from `docs/js/shared/text.js`, and the name and chapter helpers of `data.js`.

**Watch out:**
- Keep opened drop-downs in a variable of the module, not in the page, or they close when people come back.
- An entry that was renamed must keep its old address. `load` hides the old name from the list but keeps it in `DB.bySlug`, and search also finds old names.
- Creature addresses `#/m/<slug>` are on printed NFC tags. Never change an address you have given out.

**Example tutorial:** (1) Open the list "Hats" and type "straw" in the search box. The count above the list drops. (2) Clear the box and pick "Red" in the colour filter.
Only red hats are left. (3) Change the sorting to "By colour": the hats now stand under headings. (4) Press one hat to read about it. (5) Go to another page, then press Back
in your browser. Your filter and sorting are still there, because they are in the page's address. You can send that address to a friend, too.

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

**Example tutorial:** (1) In the list of creatures, find a line that says "3 kinds", such as "Moss Beasts". (2) Press it. The kinds open under it: Moss Beast, Moss Beast Elder,
Swamp Moss Beast. (3) Look for a kind with small buttons such as "2025" and "2014". That is one creature in two books. (4) Press the newest year and read its numbers.
(5) Go back: the line is still open. Press the older year and compare. Use the one your game master uses.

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

**Example tutorial:** (1) Open the list of creatures and press "Which books to show". (2) Take the tick away from "Book of Moss". Its creatures leave the list at once.
(3) Read the line with the count: it says how many are in books you switched off. (4) Press "Show them too" to see them just this once. (5) Tick the book again to have it back
for good. It only changes your own lists. A fight that already uses such a creature keeps working, and Look up still finds it.

**Tests:** `tests/test_books.mjs`. How settings follow a person is tested in `tests/test_story.mjs`.

## Stat blocks

**What it does:** Shows a creature, person or ship as the block players know from the book.

**Take it when:** the game has anything with numbers. Pick the D&D version to read, the Cthulhu or Cyberpunk RED version to roll from the block, the Astroprisma version when an enemy rolls a die to choose its move.

**Where:**
- D&D: `docs/worlds/dnd/monsters/statblock.js` (`statBlock`, `mod`, `crText`), page around it in `docs/worlds/dnd/monsters/page.js` (`creatureView`), summoned creatures in `docs/worlds/dnd/spells/spellblock.js` (`spellCreature`).
- Astroprisma: `docs/worlds/astroprisma/ref.js` (`foesView`, `statRow`). One block for enemies and ships.
- Cthulhu: `docs/worlds/cthulhu/ref.js` (`statBlock`, `wireDice`, `peopleView`).
- Cyberpunk RED: `docs/worlds/cyberpunkred/ref.js` (`statBlock`, `fightLink`). Its buttons open the roll window, and a link puts the person in a fight.

**How it works:**
- The entry is plain data. Lists of `{ name, desc }` hold traits and actions. Empty lines are left out, and a missing number says it isn't known:
```js
{ name: 'Moss Beast', size: 'Large', ac: [13], hp: 40, hpRoll: '...', speed: { walk: 30 },
  traits: [{ name: 'Damp', desc: '...' }], actions: [{ name: 'Slap', desc: '...' }] }
```
- Numbers that depend on something else (a spell's level) are kept as text, not as a number.
- The rolling version makes each number a button with a data attribute (check, damage, loss). One listener, `wireDice`, rolls them. Shift or Alt click changes the kind of roll. The result also goes in the campaign's log.
- A group of people can be one entry with `members`: a small table with a row each (Cthulhu). Numbers for a variant of the rules sit in a folded box there.
  It is open by itself when the campaign you have open uses that variant.
- The move-table version shows moves as rows by die result.
- The D&D page adds previous and next, other versions, the bookmark, the mini, and for the DM where the creature is in the campaigns.

**To copy it:** the functions return HTML from one object, so they copy well. Replace the fields. Escape every text from a pack with `esc`.

**Watch out:** if several books fill in one creature differently, keep them as versions. Don't mix numbers.

**Example tutorial:** (1) Open the creature "Moss Beast". The top of the block says how much it can take and how hard it is to hit. (2) Read its actions: "Slap" says what
it rolls and how much it hurts. (3) Where the numbers are buttons, press the one beside "Slap". The dice roll and the result shows on the page. (4) Press the damage
button to see how hard it hit. (5) Read its traits last. "Damp" may change what your best attack does, so look before you strike.

**Tests:** none for the drawing itself. Write one with an entry that misses half its fields.

## Spoiler switch

**What it does:** Players can't see bosses. The DM flips one switch and they can, and back again.

**Take it when:** a DM has secrets in the same lists players use. **Skip it when:** the game has no DM, or the owner says everyone may read everything. That is the choice for Cthulhu and Teens in Space.
Cyberpunk RED hides only its printed missions, per player: see [A campaign any player can run](story.md#a-campaign-any-player-can-run).

**Where:** `docs/js/story/dm.js` (`bosses`, `spoilerPack`, `spoilersOn`, `setSpoilers`, `dmMonsters`). The switch itself is in `docs/worlds/dnd/monsters/list.js`.

**How it works:**
- Packs whose name starts with `dm-` are given to the DM only. The server does this, not the page.
- On: the DM's page builds a pack of bosses with full numbers, strips the DM's notes from it, and shares it (`cloud.share`). Off: `cloud.unshare`.
- A player's page asks for new packs on list pages and draws again when the answer changes.
- If a boss is corrected while the switch is on, the pack is shared again.

**To copy it:** the pattern is "a second pack that exists only while it's allowed". Write your own function that picks and strips the entries. `dm.js` is D&D code although it is in a shared folder.

**Watch out:** never hide a secret with CSS or a check in the page. If the browser has it, a player can read it.

**Example tutorial:** (for the DM) (1) Open the list of monsters. Above the results is a tick, "Spoilers", with a line that says it is off and how many bosses only you see.
(2) Tick it. The line now says your players can read their stat blocks. (3) Let a player open the list on their own phone: "The Moss King" is there, without your notes.
(4) Take the tick away again. The next time their page looks for news, he is gone. Use it after a big fight, when people want to read what beat them.

**Tests:** `tests/test_spoilers.mjs`.

## A little picture for every item

**What it does:** Gives each of thousands of items a fitting picture in a fitting colour, from its name and kind. New and made-up items have one at once; nothing is kept with the item.

**Take it when:** a long list is hard to scan. **Skip it when:** the book has real art for each thing.

**Where:** `docs/worlds/dnd/items/itemart.js` (`artOf`, `itemArt`, and the list `PICK`: picture, words), `docs/worlds/dnd/items/itemart.svg` (only the pictures in use), made by `tools/site/itemart.py`. Used on the Items page, in bags, shops, the library, Look up, and on the cards of the live table (`docs/maps/table/deck.js`).

**How to copy it:** write your own `PICK`, most exact words first. Look at what a thing *is* (the last word before "of") before the rest of its name, or "Horn of Blasting" becomes a blast. Then print the whole list with its pictures and read it: "Sedan Chair" got a beard because of "hair".

**Licence:** the pictures are from game-icons.net (CC BY 3.0). Name the makers on the game's credits page; the test checks it.

**Example tutorial:** (1) Open the Items page. Every item has a small picture: red bottles heal, green ones are poison, and a sword that burns is orange. (2) Open one to see it bigger. (3) Look in your character's inventory: the same picture is there, and on the item's card at the live table.

**Tests:** `tests/test_itemart.mjs`.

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

**Example tutorial:** none of its own: people never see it work, they only use the filters it fills. The tutorial of [Entry list](#entry-list) shows those.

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
- The locked door's page for players holds nothing about what is behind it. The guard says each line once, in any order, before one comes back.

**To copy it:** `bookcraft.js` and the styles first. Then write your own "place of an entry" function and rooms. The drawings are SVG made for this site.

**Watch out:** keep one test that every entry has a place and every place a picture. New books bring items no pattern knows.

**Example tutorial:** (1) Open the Grand Library and scroll. You pass shelves of books, then sink through the floor into the cellar. (2) Press a book on a shelf, open its cover
and press "Turn the page". (3) Go back: you stand at the same shelf. (4) Scroll to the cellar and press a piece of furniture, such as the hat stand. Each tag on it is an item,
so press one to read it. (5) In a hurry? Type "hat" under "Ask the librarian". Every answer says where the thing stands and takes you there.

**Tests:** `tests/test_library.mjs`.

## Look up

**What it does:** One search box over everything: conditions, rules, items, spells, creatures, tables. Words like a condition's name become links wherever they are in a text.

**Take it when:** people need answers in the middle of a session. D&D has it. Cyberpunk RED has a second one, made from its packs:
[Look-up made from the packs](#look-up-made-from-the-packs). The other games search per page.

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

**Which one:** start from the pack-driven one when all content sits in packs. Take this one when things come from many places (free data, packs, the DM's packs),
or when you want terms in any text to become links.

**Watch out:** older versions of a rule should fold inside the newest one ("Older version"), or a search gives the same name twice.

**Example tutorial:** (1) Open "Look up" and type "soggy". The entry with that exact name comes first and opens by itself. (2) Read it. A word that is a link is another entry, so
point at it to see what it means. (3) Type "wet boots": now you get everything with both words, with the text around them. (4) Above the results are buttons for each kind of
thing, with a number. Press "Rules" to see only those. (5) Press it again to see all kinds.

**Tests:** `tests/test_tables.mjs` (runs a browser).

## Look-up made from the packs

**What it does:** Every kind of thing in the books gets a list with filters, a page per entry and a place in one search, without a page written for each kind.
A first page tells somebody who has never played what to read first.

**Take it when:** the packs hold many kinds of entries (Cyberpunk RED has over thirty lists). **Skip it when:** there are one or two lists: take `listPage` from [Entry list](#entry-list).

**Where:** `docs/worlds/cyberpunkred/ref.js` (`KIND`, `view`, `search`, `heads`, `ordered`, `versions`, `newest`, `factsOf`, `proseOf`, `bodyOf`, `filtersOf`, `pickRows`, `ruling`,
`rollTable`, `statBlock`, `spotOf`, `cityMap`, `fightLink`), styles `docs/worlds/cyberpunkred/ref.css`.

**How it works:**
- `KIND` has one row per list. A filter is `[address, label, entry => value or values]`, a column `[heading, entry => html]`:
```js
hats: { t: 'Hats', one: 'hat', color: 'red', say: 'What to wear on your head.', by: x => x.cat, cols: [['Brim', x => esc(x.brim)]], f: [['cat', 'Kind', x => x.cat]] }
```
- `by` gives the headings. With `cols` the list is a table; without, it is rows with one `fact`. A field nobody foresaw still shows on the entry's page, with its name in words.
- Search order: the exact name, names that start with it, words in the name, anywhere in the name, then the text.
- `same: 'straw-hat'` on an entry of a later book makes it a version of that one. They share a page: newest book first, and one with an `era` (another time in the game's world) last.
- A filter shows only when it has two or more values. Filters, sorting and search words are in the address.
- "Also mentioned in" comes from the links in all texts. "Before this" and "After this" follow the order of the books.
- A house ruling is text with "**The book says:**", "**We use:**" and "**Why:**" in it. `ruling` splits it in three, and the entries it links to point back to it.
- Tables roll or take a number you typed. Numbers in stat blocks roll, and people can be put in a fight. Places light up on a small map, goods link to the market.

**To copy it:** `ref.js` with the game's `data.js` (`get`, `find`, `md`, `linkTo`, `rollOn`). Replace `KIND`, the words for fields (`LABEL`), which fields point to which list (`REF`)
and the reading order (`START`, `MORE`). Leave out the map, the market link and the fight link if your game has none.

**Watch out:** text from a pack is escaped before links are made from it. Keep that order. The reading order names ids: one that isn't in the packs is left out quietly.

**Example tutorial:** (1) Open "Look up". Under "Never played? Read this first" are a few short questions. Press one and read the answer. (2) Go back and type "straw hat" in the
search box. (3) Press the entry. The short facts stand at the side, the text in the middle. (4) If it is in two books, the newest book's text comes first, the other below it.
(5) Look at "Also mentioned in" at the bottom: every rule or person that has to do with it. (6) Back on the first page, press a list, such as "Gear", and use its filters.

**Tests:** `tests/test_cpr_ref.mjs`.

## Rules pages and house rules

**What it does:** The rules as chapters to read, with house rules and unclear rules listed plainly.

**Take it when:** always. A new game's first page after the cover.

**Where:**
- `docs/worlds/astroprisma/ref.js` (`rulesView`, `tablesView`, `factionsView`, `roleView`, `originView`).
- `docs/worlds/cthulhu/ref.js` (`rulesView`, `loreView`, `page`).
- `docs/worlds/teensinspace/look.js` (`rulesView`, `partHtml`, `priceText`, `questionsView`), pure numbers in `docs/worlds/teensinspace/rules.js` (`costOf`, `levelNow`, `statOf`). All rules on one page.
- `docs/worlds/cyberpunkred/ref.js` (`KIND`, `ruling`): rules and house rulings are two of its lists.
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
- Draw the tables for difficulty, results and wounds from the same pack lists the dice read (Teens in Space's `rulesView`). Then the page and the dice can't disagree.

**To copy it:** Astroprisma's `rulesView` for a chapter reader. Teens in Space's split of `rules.js` and `look.js` for a clean start.

**Watch out:** say on the page when something is a house rule or a guess. Never show a guess as the book's rule. This is a permanent rule in `AGENTS.md`.

**Example tutorial:** (1) Open "Rules" and pick the first chapter. Read only the rule at the top, "Taking a turn". (2) See the small tag beside its name: the book and the page,
in case you want the full text. (3) Press the link to the next rule, or go back and type "damp" in the search box. (4) Open "House rules". Each one says what the book says and
what we do instead. (5) Read those before your first game, because they win over the book at this table.

**Tests:** `tests/test_astroprisma.mjs`, `tests/test_teensinspace.mjs`.

## Prices and money

**What it does:** Gives every item a price, says how it was worked out, and does sums with several coins without rounding errors.

**Take it when:** things can be bought or shared.

**Where:**
- Working out a price: `docs/worlds/dnd/items/itemfacts.js` (`worthOf`, `WORTH`).
- Coins of one kind of money: `docs/worlds/dnd/items/coins.js` (`cp`, `cpText`, `coins`, `share`, `readCoins`).
- Several currencies that can't be swapped: `docs/worlds/astroprisma/data.js` (`cost`, `MONEY`).
- A price that rises with each step, in points: `docs/worlds/teensinspace/rules.js` (`costOf`), in words by `docs/worlds/teensinspace/look.js` (`priceText`).
- A grid of prices, how good it is by how rare it is: `gearView` inside `docs/worlds/teensinspace/look.js` (not exported, reached with `rulesView('gear', site)`).
- One price in three qualities, or chosen by the buyer: `docs/worlds/cyberpunkred/wares.js` (`priceOf`, `tierOf`, `choices`, `usual`).

**How it works:**
- `worthOf` goes down a list: the item's own price, "ask the DM", "not for sale", priceless, then the table by rarity plus the base item. The answer says which one it was.
- Coins are added up in the smallest coin, as whole numbers. They turn back into bigger coins only to be shown.
- Several currencies are an object, `{ shells: 50, moss: 2 }`. All of it must be there to pay.

**To copy it:** `coins.js` is small. For other rates change `RATE`, and also `cp`, `cpText` and `asFields`: they have 100 and 10 written in. `cost` is a few lines.

**Watch out:** print the list of items with no price before you call it done.

**Example tutorial:** (1) Open the item "Damp Hat" and look for its price. (2) If the book gives none, a small line says where the price comes from, for example "by its rarity".
(3) Open an item with two kinds of money, such as 50 shells and 2 moss. You need all of both to buy it. (4) Compare it with what your character has. (5) If an item says
"ask the DM" or "not for sale", no shop has a fixed price for it, so talk to your game master.

**Tests:** `tests/test_prices.mjs` (prices), `tests/test_shops.mjs` (coins).

## Shops and market

**What it does:** Two kinds of shop. In D&D the DM stocks a shop and hands things over. In Astroprisma the players open the shop, buy, sell and craft on their own.
Cyberpunk RED has a third, [a market with stalls](#a-market-with-stalls-and-night-markets-rolled-up-cyberpunk-red).

**Take it when:** D&D version: there is a DM and a story map. Market version: no DM, or shops follow fixed rules. The one with stalls: price, contacts and haggling matter.

**Where:**
- DM's shop: `docs/worlds/dnd/items/shops.js` (`pickHtml`, `pickReady`, `editItems`, `sendItem`, `itemsBox`, `itemsClick`, `worth`, `showItem`).
- Market: `docs/worlds/astroprisma/market.js` (`SHOPS`, `STALLS`, `soldAt`, `notSoldWhy`, `sellPrice`, `sellsAt`, `marketView`), styles `docs/worlds/astroprisma/ap-shop.css`.
- Teens in Space and Cthulhu have a page of gear and prices only.

**How it works, DM's shop:**
- A shop is part of a place in the story: `shop: { name, note, open, stock: [{ name, kind, gp, n, hid, out }] }`. No `n` means plenty. `hid` is seen by the DM only.
- "Fill it for me" puts in a set of goods for a kind of shop. Magic shops get a random pick. DM-only and fan-made items are left out.
- Players look. The DM presses send. There is no buy button for players.
- The item's text is copied into the stock only when players can't look it up themselves.
- `pickHtml` and `pickReady` are one search box for items that goes in any pop-up form: the shop, things to be found, the bag.
- Sending something unidentified: the form fills in a harmless name from its shape ("An unidentified ring"). A weapon or armour keeps its plain kind, so it still works.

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

**Example tutorial:** (the DM's shop) (1) DM: pick a place on the story map, "The mill", and press "Set one up" beside "Shop". (2) Choose a kind of shop under "Fill it for me",
then save. The goods are there with their prices. (3) Tick that players can see what's for sale. (4) Players: open the mill and tell the DM what you want.
(5) DM: press "Send" beside the hat, tick who gets it and what they pay. It lands in their inventory and the price comes off their money.

**Tests:** `tests/test_shops.mjs`, `tests/test_ap_shop.mjs`.

## Items people make themselves, and writing in a language

**What it does:** Everybody makes their own weapon, potion, letter or anything else, from nothing or from a copy. It then works everywhere a printed one does, and stands in a DIY zone
with its maker's name. Nobody can put a made thing in their own inventory: it comes from the DM (next section).
What's written on something is in a language, and only players whose character can read it are sent the words.

**Take it when:** a game has loot, shops or handouts. **Skip it when:** gear is a few lines of text on a sheet. The language part also works alone, for letters.

**Where:**
- The data and who sees what: `docs/worlds/dnd/items/made.js` (`canMake`, `runsNow`, `saveMade`, `madeItems`, `wordsOn`, `readersOf`, `settle`, `writing`, `madeMore`).
- The form: `docs/worlds/dnd/items/maker.js` (`makeItem`, `copyOf`, `readForm`, `wrongWith`, `makerBar`).
- What goes along into a bag, shop or parcel: `docs/js/shared/savedrules.js` (`madeOf`).
- The DIY floor: `diyOf` in `docs/worlds/dnd/library/racks.js`, its pictures in `docs/worlds/dnd/library/furniture.js`.
- The buttons: `docs/worlds/dnd/items/browse.js` (the Items tab) and `pickHtml` with its second argument in `docs/worlds/dnd/items/shops.js` (loot and shops).

**How it works:**
- Three saved things of kind `a`: `made` (the item), `words` (the text and its language) and `tongue` (a campaign's usual language; without one it's Common).
- `words` is apart so the server can keep it back. Its `see` only names players who can read it. The item itself only carries `wr` (the words' id) and `sign` (what the letters look like).
- `open: true` with `see: 'all'` is the DIY zone. Whoever runs a campaign marks a thing secret or public when they make it, and can switch later; a player's is always public. The DM takes something out with a row of their own, `shut: { ids }`; the server then sends those only to their makers (`shutOut` in `docs/js/shared/savedrules.js`).
- `settle` runs in the maker's browser, and for everybody's things in the DM's, when something is sent and whenever a character changes: who has it, who knows the language, who was let in by hand. It adds readers.
  Changing the language or who was let in starts that list again from nothing.
- `m` on a bag item, a parcel, loot or stock holds the numbers: `{ w: { dmg: '1d8', type: 'Cold', props: [] }, plus: 1, ch: { max: 3, back: 'all', when: 'dawn' } }`. The sheet reads it before the library.
- Players never get the `m` of something in a shop, nor of something unidentified or on somebody else's open sheet.
- The library matches by name, so a made item needs a name nothing else has. The form says so.

**To copy it:** keep the three saved things and `writing`. Replace the form's fields, `copyOf` and the numbers in `madeOf` with the game's own. A new kind of `a` for D&D also has to be let in by `cloud/worker.js`.

**Watch out:**
- Things already handed out are copies: changing the item later doesn't change them. Its words do change, because they stay in one place.
- A player who learns the language gets the words once the maker or the DM has the book open (it looks every 15 seconds). Nothing on the server works this out.
- Somebody who could read it once keeps the words, also after giving the letter away.
- One player with two characters: the server sends the words for either of them, and the page hides them on the one who can't read it.
- An option or button named `yes` inside an `ask()` form gets mixed up with the form's own button. Use another word.

**Example tutorial:** (1) In Items, press "Make an item", then "Book or letter". (2) Call it "Snail's letter" and write "The lettuce is ready". (3) Choose a language that only one hero knows,
and write "Shiny trails" under what others see. (4) Send it to two players. (5) One reads about the lettuce. The other sees shiny trails, and has to ask a friend.

**Tests:** `tests/test_dnd_items_made.mjs`, and in `cloud/test_cloud.mjs` that the server keeps the words back.

## Giving and trading without doubling anything, and only the DM gives made things

**What it does:** Players give things to each other and to the DM, or trade. A gift can be refused, both agree to a trade before anything moves, and nothing is ever doubled or lost, whoever is offline or presses twice.
A thing somebody made only gets into an inventory when the DM gave it.

**Take it when:** characters own things and players may move them without the DM. **Skip it when:** only the DM hands things out: a parcel ("Sending goods and the shared purse") is enough.

**Where:**
- The sums, without page code: `docs/worlds/dnd/items/deals.js` (`takeOut`, `owing`, `lacks`, `onlyGiven`).
- The server: `cloud/exchange.js` (`POST /x`), and `addUp` in `cloud/worker.js`, which checks a character each time it's saved.
- The pop-ups: `docs/worlds/dnd/items/trade.js` (`giveFrom`, `dmTrade`, `answerDeal`, `askFor`). Taking in and out on the page: `takeIn` in `docs/worlds/dnd/characters/bag.js`.

**How it works:**
- A deal is one saved row that only the server writes: `{ st: 'open', a: { c, o, name, things, cp }, b: {...} }`, then `back`, `done` or `no`. A gift (`trade: false`) goes from `open` to `done` when the other one takes it. What's for the DM, or for somebody's own other character, is done at once.
- The trade log (`tradeLog` in `docs/worlds/dnd/items/asks.js`, `#/story/trades`) is for whoever runs the campaign. They're in the deal's `see`. After a month a finished deal becomes a few words (`t: 'past'`), but only once the things have left the giver's inventory.
- `done` and the parcels are written in one go, and only if nothing else was saved since it was checked. Otherwise it's checked again.
- The receiver's character takes a parcel in once (`got`). The giver's takes the things out once (`gave`). The server does that second part too, so an old copy on another device can't bring something back.
- `onlyGiven` compares a character with how it was saved before and with the parcels it was sent. Made things with no right to be there are taken out, the rest is saved, and the page says so.

**To copy it:** keep the deal's states and the two lists. Replace what "a thing in a bag" is (`thingOf`) and where coins are kept.

**Watch out:**
- The site and the server have to go online together: the page calls an address an older server doesn't have.
- The server can't check starting gear or coins somebody gives, because it doesn't know the rules. It only stops made things there.
- A character from a file, or a copy of one, loses its made things. The DM gives them again.
- A player who runs a campaign isn't told when a parcel has arrived.

**Example tutorial:** (1) Give Ana's rope to Ben, and press twice. Ben has one rope. (2) Offer Ben's ruby for a potato. (3) Before anybody agrees, Ben throws the ruby away.
(4) Press "Agree": nothing moves, and both are told why. (5) Ana keeps the potato.

## An inbox, and asking the DM for something

**What it does:** One page with everything that waits for your answer, and the answers to what you asked. A number on the menu says how many.

**Take it when:** people ask each other things while they aren't on the same page. **Skip it when:** it's about the running fight: that has its own requests.

**Where:** `docs/js/story/inbox.js` (`inboxKind`, `inboxTop`, `letters`, `waiting`) knows nothing about the game. `docs/worlds/dnd/items/asks.js` adds D&D's kinds: asked for an item, trades, things given to the DM.
`docs/js/story/morepages.js` (`addPage`) is how a World Book adds a page to the Story without the Story knowing it.

**How it works:**
- A kind gives a `list()` of letters, `{ id, at, wait, title, body, acts: [['yes', 'Give it', true], ['no', 'No']] }`, and an `act(id, key, S)`.
- A request is a saved row of the player's that names only whoever runs the campaign in `see`. The answer is a row of the DM's that names only that player.
- What's given gets its number from the request's (`<id>gv`), so two presses or two devices can't give it twice.
- No extra calls to the server: it reads what the book already fetched.

**To copy it:** keep both files in `docs/js/story/`, and write kinds of your own.

**Watch out:** `list()` runs on every change, so it must be quick and may not fetch anything. Check who wrote an answer: only the DM's counts.

**Example tutorial:** (1) Make a kind `snack` that lists one letter: "Ben asks for a biscuit". (2) Give it "Yes" and "Crumbs only". (3) Open the inbox: the menu says 1. (4) Press "Crumbs only". (5) Ben is told, and the number goes.

## Group analysis

**What it does:** (The code calls it the middle of the table.) Somebody lays a thing or a note where everybody in the campaign can look at it, while it stays theirs. Who knows the language reads it, the others only see that there's writing.

**Take it when:** players compare what they found, or nobody knows who can read something. **Skip it when:** everybody may read everything: a pin on a shared board does it.

**Where:** `docs/worlds/dnd/items/middle.js` (`middleView`, `putDown`, `lying`), and `MIDDLE` in `docs/js/shared/savedrules.js`.

**How it works:**
- Four rows of kind `a`: `mid` (what lies there), `say` (a remark, or the words read out), `chk` (a check the DM asks for) and `dc` (its number, which only the DM has).
- `see: 'all'` on the first three means everybody in `d.camp`, and only from somebody who's in it. The server sees to that, because a player's browser doesn't know who else plays.
- The thing is a copy without its words. `settle` gives the words to whoever plays there and knows the language.
- After a check the DM ticks who made it. They become readers, and may get a line only they see.

**To copy it:** keep the four rows, and add their names to `MIDDLE`, with the game's own id where it says `dnd`.

**Watch out:** once read, always read: taking the thing away doesn't take the words back. A player who runs a campaign can't add readers to words that the site's DM wrote.

**Example tutorial:** (1) Lay "Snail's letter" in the middle. (2) Somebody says "Looks like a map". (3) Ask for an Investigation check against 15. (4) Tick the one who made it. (5) They press "Read it out": the lettuce is ready.

**Tests:** for these three, `tests/test_dnd_items_made.mjs` and the block about dealing in `cloud/test_cloud.mjs`.

## Town services and training

**What it does:** A stall in town for what isn't goods: training with a roll, a practice fight, a healer, paying off a bad name.

**Take it when:** a town should be worth a stop without shopping. **Skip it when:** a game master handles it in words.

**Where:**
- The stall: `docs/worlds/astroprisma/market.js` (`STALLS`, `isSim`), drawn by `servicesStall` and carried out by `service`, both inside `marketView`.
- What it does to later fights: `docs/worlds/astroprisma/fight.js` (`flightBattles`, `flightLeft`, `flightBonus`, `simVig`, `realFight`). On the sheet: `docs/worlds/astroprisma/crew.js` (`simVigs`).

**How it works:**
- A service is a row in the pack: `{ id: 'long-run', name: 'Training: long run', text: '...', cost: { shells: 5 } }`.
- "Once a turn" is a mark on the character's sheet with the turn's number: `svc: { training: 7 }`. The mark is the part of the name before the colon, so all kinds of training share it.
  It counts per character.
- A won training is saved as `'won-long-run': 7`. The next battles use it up. The fight writes `seen-long-run: 7` and what is left in `left-long-run`.
- In a practice fight nobody dies, items aren't used up, and health and energy go back afterwards. A win gives its experience and a bonus for the next real fight against that enemy only.
- A practice fight never holds up the game: a real fight replaces it, and a win still pays out.
- When a service can't be used, its button is off or a line says why. What happened goes in the journal.

**To copy it:** the rows, the marks on the sheet and `flightLeft`. Give each row a field that says what it does (`do: 'train'`). Here the button is chosen from the wording of the book's text.

**Watch out:** several people's pages see the same fight. To know if training was used up, compare the turn it was won (`seen` with `won`). A plain tick can't tell last week's training from today's.

**Example tutorial:** (1) Bring the group to a town and open its market. (2) Press the stall "Services" and pick who is shopping. (3) Find "Training: long run" and press its
roll button. The page shows the dice, what you had to beat and whether it worked. (4) Look at the button again: it is off, because each character can train once a turn.
Pick another character and it works for them. (5) Start the next battle: the start of it says what the training gives you.

**Tests:** `tests/test_ap_fight.mjs` (training used up, forbidden goods lost), `tests/test_ap_fight3.mjs`, `tests/test_ap_fight4.mjs` and `tests/test_ap_fight6.mjs` (practice fights), `tests/test_ap_shop.mjs`.

## Crafting, taking apart and forbidden goods

**What it does:** Players make things from scrap, take things apart again, and sell forbidden goods only where somebody buys them.

**Take it when:** salvage and smuggling are part of the game. **Skip it when:** there is one kind of money and everything is legal.

**Where:** `docs/worlds/astroprisma/market.js` (`SHOPS`, `soldAt`, `notSoldWhy`, `sellsAt`, `sellPrice`, `licence`, `isContraband`, `gearOf`, `isGrenade`),
`docs/worlds/astroprisma/fight.js` (`dropContraband`), and for a town of the players' own `docs/worlds/astroprisma/banner.js` (`rollStock`, `stockRow`, `stockPrice`, `sellWhy`).

**How it works:**
- A shop says what can be made there: `craft: true`, or a test such as `craft: g => g.kind === 'hat'`. Making costs the shop price in scrap; taking apart gives half back, rounded up.
- The first time a character makes a thing, they learn from it: `crafted: ['smoke-pot']` on the sheet, and a little experience.
- `sellPrice` is the item's own sell price, else half its cost. No price means nobody buys it.
- `sellsAt` answers `{ ok, price, extra, why }` for one item, one kind of town and one character.
- A licence is an item in the bag. Its holder can sell another group's goods in its towns, for a little more, except the kinds it names.
- Something typed into a sheet by hand is matched to the book's item by its exact name (`gearOf`), so it has a price too.
- Losing a ship battle loses the forbidden goods, on every sheet and in the hold.
- The players' own town has rolled special stock (`rollStock`). Some of it stays in the back room until its makers are allies.

**To copy it:** `sellPrice`, `sellsAt` and the craft field. Put `soldIn`, `legal: false` and the licence's rules in fields of the item. Here they are read from the book's sentences.

**Watch out:**
- One tap, one purchase: the button is off while the sale is worked out.
- Decide in one place what is forbidden. Here the market and the fight each have their own test (`isContraband`, and `illegal` inside `fight.js`), and they don't match on every wording.

**Example tutorial:** (1) Open the market in a town and pick who is shopping. (2) Find the "Smoke pot". Beside "Buy" is "Craft", with the scrap it costs. (3) Press "Craft".
The pot is in your bag, and you learned a little, because it was your first. (4) Open the stall "Sell". Everything you carry is there, with what this town pays.
(5) Look at something with no "Sell" button: a line says where they do buy it. "Dismantle" turns a thing back into half its scrap.

**Tests:** `tests/test_ap_shop.mjs`, `tests/test_ap_expansions.mjs`, `tests/test_ap_banner.mjs` (special stock).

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
- Treasure is typed one thing per line, and "3 silver spoons" becomes 3 of them. An even split rounds each share up to the smallest coin and says how much more than the pot that is.
- A game master's + and − on somebody else's sheet are gifts too: `add: { hp: -5 }`. The sheet keeps each number inside its limits when it takes them (`takeGifts`), and takes each gift once.

**To copy it:** take the parcel idea even if your shop is different. `giftsFor` is the smallest version: it compares the sheet before and after and sends the difference.

**Watch out:** a new kind of saved thing, or a new secret field, needs a rule in `docs/js/shared/savedrules.js`. The server uses the same file. It is shared by all games.

**Example tutorial:** (for the DM) (1) Open the party's treasure and press "Add coins or things". Type 10 gold, and under things "3 silver spoons" and "Damp hat", each on its own line.
(2) The pot shows the coins, 3 spoons and the hat. (3) Press "Split the coins evenly": you see each share before you say yes. (4) Press "Give to..." beside the hat and pick
a character. (5) Ask that player to open their inventory: the hat is there. "Who took what" keeps the list, so nobody has to remember it.

**Tests:** `tests/test_shops.mjs`, `tests/test_story.mjs`, `tests/test_ap_expansions.mjs`.

## Roll and loot tables

**What it does:** Shows a table, rolls on it, marks the row, and can carry out what the row says.

**Take it when:** the game has tables. Pick plain tables for reading, rows as data when the result should do something.

**Where:**
- Plain, from markdown: `docs/worlds/dnd/rules/look.js` (`rollTable`). DM's own tables: `docs/js/story/dm.js` (`loadTables`, `dmTables`, `tableLink`).
- Rows as data: `docs/worlds/astroprisma/dice.js` (`roll`, `fits`, `rowFor`, `onTable`), pages in `docs/worlds/astroprisma/ref.js` (`tablesView`, `rowAt`).
- One table leading to the next: `docs/worlds/astroprisma/chain.js` (`rollChain`, `chainHtml`, `rowCard`).
- Tables read by the faces of the dice, not the total: `docs/worlds/astroprisma/faces.js` (`facesRow`, `byFaces`, `facesIn`).
- Rows as simple lists of columns: `docs/worlds/cthulhu/ref.js` (`tablesView`, `rowAt`); the result goes in the log of the campaign you have open.
  Cyberpunk RED: `docs/worlds/cyberpunkred/ref.js` (`rollTable`) with `docs/worlds/cyberpunkred/data.js` (`rollOn`, `inSpan`).

**How it works:**
```js
{ id: 'moss-finds', name: 'Moss finds', dice: 'd6', page: 14, rows: [
  { roll: '1-2', name: 'Nothing', text: '...' },
  { roll: '3-6', name: 'A hat', text: '...', gear: ['damp-hat'], then: ['hat-colour'] }] }
```
- `fits` reads "3", "1-2", "96-00" and "10+", and so do Cthulhu's `rowAt` and Cyberpunk RED's `inSpan`. On a d100, 00 is 100.
  D&D's `rollTable` does the same on a drawn table by reading its first column.
- "I rolled" (Astroprisma) or "type what you rolled" (Cyberpunk RED): people at a real table type their own dice.
- `rollChain` follows `then` to other tables, up to a fixed number of steps, so a circle can't hang the page.
- Choices and further rolls in a row are buttons. "Send to" puts the result in the journal or the quest log, or starts the fight it names (`tablesView` in Astroprisma's `ref.js`).
- D&D's DM tables are in a DM pack, so players never get them.

**To copy it:** `dice.js` and `faces.js` have no book content and copy as they are. `chain.js` leans on `effects.js`, the gear list and the factions.

**Watch out:** check in your merge script that the rows cover every result of the dice, with no gap and no overlap.

**Example tutorial:** (1) Open the table "Moss finds" and press the roll button. The row you rolled lights up, and its text stands above the table. (2) Playing with real dice?
Type your number in the box for your own roll instead. (3) Some rows lead to another table. Press "Roll, and the tables it leads to" to get the whole answer at once.
(4) Read what it gives you: "A hat". (5) Use "Send to" to put it in your journal, so you still know tomorrow where the hat came from.

**Tests:** `tests/test_astroprisma.mjs`, `tests/test_tables.mjs` (runs a browser).

## Content packs and expansions

**What it does:** Bought content lives in private packs online, never in this repo. A new book is a new pack: its gear, tables and foes show up everywhere with no code change.

**Take it when:** always, for any game with bought books.

**Where:**
- `docs/worlds/cthulhu/data.js` (`LISTS`, `COC`, `load`, `build`, `get`, `find`, `link`, `md`, `pageTag`).
- `docs/worlds/teensinspace/data.js` (`LISTS`, `TS`, `load`, `build`, `get`, `md`, `pageTag`).
- `docs/worlds/cyberpunkred/data.js` (`LISTS`, `CPR`, `load`, `more`, `build`, `get`, `find`, `named`, `linkTo`, `md`, `pageTag`). It also reads hidden packs a player was given,
  and joins two parts of one book that describe the same thing.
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

**Example tutorial:** none of its own: packs load by themselves once somebody has signed in. What they bring is shown in the tutorials of [Entry list](#entry-list)
and [Rules pages and house rules](#rules-pages-and-house-rules).

**Tests:** `tests/test_astroprisma.mjs`, `tests/test_ap_expansions.mjs`, `tests/test_teensinspace.mjs`, `tests/test_cyberpunkred.mjs`, `tests/test_packs.mjs`. All use invented packs, so they run without the private files.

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

**Example tutorial:** (for the DM, with the book as a PDF on this device) (1) Open an entry from the "Swamp Book" and find the small button with a page number, such as "p. 12".
(2) Press it. The first time, it asks you to choose your PDF of that book. (3) Choose the file. A line says it is saved on this device. It is never sent anywhere.
(4) Press the button again: the book opens in a new tab, at that page. (5) From now on every page button of that book works with one press.

**Tests:** none yet. Write one if you change the page sums.

## Printing

**What it does:** Tokens, cards with backs, filled-in sheets, and 3D-printed minis.

**Take it when:** people play at a real table. **Skip it when:** everybody plays on a screen.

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

**Example tutorial:** (paper tokens) (1) Open "Tokens" and pick a set. (2) Press + under "Mill" and "Moss field" until you have as many as you need, or press "One of each in this set".
(3) Set how wide they should be, in millimetres. Measure your paper map first. (4) Press the print button; it says how many it will print. (5) In the print window choose
100 percent, not "fit to page", or the sizes are wrong. For cards with backs, print on both sides and flip on the long edge.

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

**Example tutorial:** none of its own: only the agents who read the books use it. What comes out of it is shown in the tutorial of [Entry list](#entry-list).

**Tests:** `tests/test_books.py`, `tests/test_book_sheets.py`, `tests/test_layout_of_books.py`, `tests/test_pipeline.py`.

## A market with stalls, and night markets rolled up (Cyberpunk RED)

**What it is:** a walk past stalls, a basket, one till that checks money, reach and what fits in the body, selling back, and night markets that are rolled up, kept and opened for a campaign.

**Take it when:** shopping is part of the fun and not everything is always for sale to everyone. **Skip it when:** a price list with a "Buy" button is enough.

**Where:**
- `docs/worlds/cyberpunkred/wares.js` (`STALLS`, `wares`, `wareOf`, `filter`, `priceOf`, `choices`, `streetReach`, `findDv`, `fits`, `deals`, `haggleBase`, `opponent`, `till`, `settleDebt`,
  `sellable`, `sellOne`, `rollStall`, `rollMarket`, `rollMidnight`, `stockOf`, `boothGoods`): trade as sums, no page
- `docs/worlds/cyberpunkred/market.js` (`view`, `counter`, `atTill`, `sellWindow`, `buyer`, `wallet`, `walletOn`) with `docs/worlds/cyberpunkred/market.css`
- `docs/worlds/cyberpunkred/night.js` (`view`): rolling one up, keeping it, printed ones

**How it works:**
- `till(ch, lines, { most, open, deal, dry })` buys everything or nothing and gives the changed sheet, so it is tested without a page. With `dry` it changes nothing for real:
  the counter uses that to show the sum and what goes wrong.
- Each price belongs to a step, from cheap to very dear. Up to a certain step anybody can buy. The best contact in the crew opens more, and `streetReach` says who that is.
- Out of reach? Roll to find somebody, or say "we know one". In a campaign that makes an `order` only the buyer and the GM see (asked, here, no). The GM answers, and then it can be bought.
- `fits(ch, list, x)` gives `[{ ok, text }]`: "Takes strength 8, they have 6". It advises. Only what can't be put in at all stops the sale.
- Haggling: both sides roll. A win gives a percentage off, one free when you buy enough of the same, or half now and half as a debt on the sheet (`owes`).
- The basket is kept in memory for this visit, one per market. Selling is at a price you can change.
- A one-night market is `{ name, zone, when, note, boss, printed, stalls: [{ id, name, rolls, goods: [{ id, list, ref, price? }] }] }`. It is rolled as a draft, kept, put in a campaign hidden,
  and opened for the crew with one press. The GM can roll a stall again, change a price, and add or take away goods.
- Goods are drawn 48 at a time, the next ones as you scroll.

**To copy it:** start with `wares.js` and replace the stalls, the price steps, the deals and the tables a market is rolled on. It leans on `rules.js` (putting things on the sheet).
An order to somebody else is an item with a note back (`onAct('order', ...)`).

**Watch out:**
- Remember that somebody has haggled, or closing the till gives them a second try.
- `reachAt`, `deals` and `stockOf` read the pack's sentences. In a new game, use fields.
- A printed market is only for looking until the GM opens it, and an opened one is for the crew of that campaign only.
- A draft that isn't kept is gone when the page is loaded again. Say so on the page ("It isn't kept yet").
- On a phone the panel with the thing in your hand has to be a window of its own, with the list behind it switched off.

**Example tutorial:** (1) Open the market and choose who is buying at the top. You see their money and what they can get. (2) Press a stall, then a thing on it, "Straw hat". The panel says
what it costs and whether it suits them. (3) Press "Into the basket", then "To the till". Nothing is paid yet. (4) If somebody in the group can haggle, let them try once.
(5) Press "Pay". The money is gone and the hat is in the bag. (6) Try something dearer: the page says you need a contact, and lets you ask around for one.

**Tests:** `tests/test_cpr_market.mjs`.

Ideas that aren't built yet: [ideas.md](ideas.md).

## A library that draws any list (Lancer)

**What it does:** One search over every book, a list with filters for each kind of entry, and a page for every single one. A field nobody planned for still shows, under its own name.
**Take it when:** a game has many kinds of entries with different fields. **Skip it when:** there are three or four kinds.
**Where:** `docs/worlds/lancer/ref.js` (`view`, `entryPage`), `docs/worlds/lancer/refdraw.js` (`INFO`, `GROUPS`, `body`, `usedBy`, `mentions`), `docs/worlds/lancer/reflist.js` (`listPage`), `docs/worlds/lancer/refroll.js` (`roll`, `canRoll`, `wire`), `docs/worlds/lancer/refpic.js` (`picFor`, `stand`), `docs/worlds/lancer/gear.js` (`framePage`), `docs/worlds/lancer/enemies.js` (`blockPage`)

**How it works:**
- `INFO` has one line per list: its name, how to sort it, the line under a name, its filters. `refdraw.js` holds which fields are short facts and which are long text.
- `listPage` keeps search and filters in the address, so Back works and a list can be sent to somebody.
- `roll` is plain arithmetic for tables with rows, a die per column, several dice, or cards without repeats. The rolled row lights up.
- An enemy's page takes its tier, its template and its options from the address, so a mission links to exactly that enemy.
- `usedBy` and `mentions` make the links back: which license a weapon is on, who names this place.

**To copy it:** write `INFO` and the two field lists for your game, then draw every entry by script and compare what's on the page with the pack.
**Watch out:** two lists can share an id. A picture for one must not turn up at the other: ask with the list's name.

**Example tutorial:** (1) Open "Look up" and type two letters of something you've heard at the table. (2) Open a result. The small line under the name says which book and page it's from. (3) Go back, open a list and set one filter. (4) Open a table and press "Roll". Your row lights up. (5) Roll again if nobody saw that.

**Tests:** `tests/test_ln_ref.mjs`.
