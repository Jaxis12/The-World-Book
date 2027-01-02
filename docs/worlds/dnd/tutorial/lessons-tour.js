// The training book, part V: a walk past every section of the D&D World Book.
const go = (at, on, h, t, more = {}) => ({ at, on, h, t, done: false, ...more }), T = (id, name, steps, end, needs) => ({ id, part: 'tour', name, steps, end, ...(needs ? { needs } : {}) });
export default [
  T('t-front', 'The front of the book', [
    go('#/cover', '.tiles', 'The cover', 'A tile for every section. You land here when you open the book from the shelf.'),
    go('#/cover', '#homeSearch input', 'Search from anywhere', 'Type a monster, rule or condition here. On any page with a search box, the / key puts you in it.'),
    go('#/cover', '.top .nav', 'The menu', 'The sections again, on top of every page. **My book** is your own corner, with bookmarks and notes. Story, My book and the Grand Library appear once you’ve signed in.'),
    go('#/cover', '.dnd-lamp', 'By candlelight', 'The lamp button: dark pages for a dim table. It’s only for this book, on this device.'),
    { at: '#/cover', on: '.to-shelf', done: false, h: 'The shelf', t: 'The little books at the top left bring you back to the shelf. (The words “The World Book” beside them open this cover.) Your other games are there, and all your campaigns and characters from every game in one place.' },
  ], 'You know the front of the book.'),
  T('t-monsters', 'Monsters, NPCs and minis', [
    { at: '#/monsters', on: 'input[name=q], #view input[type=search]', done: 'typed', eg: 'dragon', h: 'Monsters', t: 'Every creature in the free rules, for the DM (the Dungeon Master, who runs the game). Try the search.', yes: 'The list follows as you type.' },
    go('#/monsters', 'select[name=type]', 'Filters', 'By kind (“Any type”), size, or whether it has a mini. **CR** is the challenge rating: how dangerous it is, roughly. Handy when you need “an undead, not too hard”.'),
    go('#/m/goblin-warrior', '.statblock', 'A stat block', 'All you need to play it. From the top: how hard it is to hit (**AC**), how much it can take (**HP**), how fast it is, and then what it does on its turn.'),
    go('#/m/goblin-warrior/print', '#view h1', 'Print a mini', 'A flat pixel figure in two halves for a 3D printer. The page gives you the files and shows the colours.'),
    go('#/npcs', '#view h1', 'NPCs', 'People: guards, mages, nobles. DMs also find the people from their own campaigns here.'),
  ], 'A few hundred creatures, and you can find any of them.'),
  T('t-players', 'Players and characters', [
    go('#/players', 'a[href="#/players/new"]', 'Players', 'All your characters. This is where you make one, open a file, or paste a code that a friend sent you.'),
    go('#/players/heroes', '#view h1', 'Example heroes', 'A finished hero for every class, with their story and all 20 levels. Good to learn from, or to play at once.'),
    go('#/players/content', '#view h1', 'My content', 'Add your own subclass or background, and it appears in the builder.'),
    go('#/players/legends', '#view h1', 'Hall of Legends', 'Heroes who died, or whose adventure is over. They keep their sheet and their story.'),
  ], 'Everything about characters lives here.', 'in'),
  T('t-books', 'Spells, feats, items and the library', [
    { needs: 'in', at: '#/spells', on: '#view input[type=search]', done: 'typed', eg: 'fire', h: 'Spells', t: 'Every spell. Search, or filter by class, level and school.', yes: 'Open one to read it.' },
    go('#/feats', '#view h1', 'Feats', 'What each feat gives, and what you need for it.'),
    go('#/items', '#view h1', 'Items', 'Gear, weapons, armour and magic items, with prices. The picture shows what kind of thing it is, and its colour gives a hint: red heals, green is poison. You can make your own here too.'),
    go('#/library', '#view', 'The Grand Library', 'The same spells and feats, as a place to wander through: shelves of books you can open, and a cellar full of treasure. For when you’re not in a hurry.', { needs: 'in' }),
  ], 'Quick lists for the table, and a library for a rainy day.'),
  T('t-story', 'The story section', [
    go('#/story/example', '.st-tabs', 'Story', 'The heart of a campaign. The tabs are the map, the front board and the journal. This is the made-up example, so press anything.'),
    go('#/story/example', '[data-do=more]', 'More', 'Less common things: saving, help, and the way to your own story.'),
    go('#/story/example/b/inn', '.board, .bd-side, #view h1', 'A board', 'Everything on the map is a **bubble**, and every bubble has a page like this, with notes, pictures, secrets, fights and items.'),
    go('#/story/campaigns', '#view h1', 'Campaigns', 'All your campaigns. DMs make new ones here, pick a ready-made one, and decide who plays.'),
    go('#/story/templates', '[data-tl=q]', 'Templates', 'Ready-made places, people and dungeons to drop into a campaign.', { needs: 'dm' }),
    go('#/story/party', '.st-tabs a.on', 'Party', 'Everybody’s numbers on one page, for the DM.', { needs: 'dm' }),
    { h: 'The fight tracker', t: 'When the DM starts a fight, a **Fight** tab appears, and a bar at the bottom of every page. It keeps the order, the rounds and the Hit Points. To run one yourself, take the part **Handle combat**.' },
  ], 'If you want more than a look, take part II: Build a story.', 'in'),
  T('t-own', 'Your own corner', [
    go('#/mine', '#view h1', 'Bookmarks', 'Press the ribbon on a spell, creature, item or bubble, and it’s kept here.', { needs: 'in' }),
    go('#/mine/notes', '[data-do=new]', 'Notes', 'Your own pages, private unless you share them. Good for “what the innkeeper said”.', { needs: 'in' }),
    go('#/look', '#view input[type=search]', 'Look up', 'Rules, conditions, gear, spells and monsters in one search.'),
    go('#/settings', '#view h1', 'Settings', 'Dark mode, the builder’s hints, the outline colour of minis. DMs can also see the site as a player does.'),
    go('#/settings/themes', '#view h1', 'Themes', 'Colour sets for minis: which filament for light, middle and dark.'),
    go('#/credits', '#view h1', 'Credits', 'Where the rules and the art come from, and their licences.'),
    { h: 'And this book', t: 'You can always come back: press **Tutorial** in the menu or on the cover. Your finished lessons stay ticked, and you can open any single one from the list.' },
  ], 'That’s the whole World Book.'),
];
