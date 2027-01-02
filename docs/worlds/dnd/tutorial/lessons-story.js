// The training book, part II: building a story. Basic is enough for a first session; advanced covers the other tools. Most of it happens in the made-up example story, which is never saved.
const X = '#/story/example', B = `${X}/b/`, dlg = 'dialog[open] ', yesBtn = `${dlg}.btn.primary`;
const opened = c => { const id = localStorage.getItem('worldbook.campaign.v1'); if (!c.find('dialog[open]') && location.hash === '#/story' && id) { c.keep('camp', id.replace(/"/g, '')); return true; } return false; }, entered = c => { const id = /^#\/story\/b\/(\w+)/.exec(location.hash)?.[1]; if (id) c.keep('bub', id); return !!id; };
/** A fight on the real pages, from an empty campaign to the end. Shared by "Run a fight" here and the combat part. Makes the practice campaign when there is none. */
export const runFight = [
  { skip: c => c.made(), at: '#/story/campaigns', on: '[data-do=new]', real: 'This makes a campaign of your own to practise in. Delete it later on this page, with its “Delete” link.', h: 'Somewhere to practise', t: 'A fight belongs to a place in a campaign, so first we make a small one. Press “New campaign”.' },
  { skip: c => c.made(), on: `${dlg}input[name=name]`, done: 'typed', eg: 'Practice', h: 'Call it something', t: '“Practice” will do. Nobody has to play in it.' },
  { skip: c => c.made(), on: `${dlg}select[name=lv]`, done: 'changed', h: 'A level', t: 'The level its heroes have. Choose 1.', yes: 'Level set.' },
  { skip: c => c.made(), on: yesBtn, done: opened, go: true, h: 'Make it', t: 'Press “Make it”.', yes: 'Your campaign is open.' },
  { skip: c => c.made(), at: '#/story', on: '[data-do=first], [data-do=add]', h: 'A place for the fight', t: 'Press “Add the first bubble” to make a place.' },
  { skip: c => c.made(), on: `${dlg}input[name=name]`, done: 'typed', eg: 'The barnyard', h: 'Name it', t: 'Where does it happen?' },
  { skip: c => c.made(), on: yesBtn, h: 'Make it', t: 'Press “Make it”.' },
  { skip: c => c.made(), on: '.st-map [data-b]', done: entered, go: true, h: 'Open it', t: 'Click your new place on the map.', yes: 'This page is its board.' },
  { at: '#/story/b/{bub}', on: '[data-fight=new]', h: 'Set one up', t: 'This is your practice place, on its own page: its **board**. Under “Combat”, press “Add a fight”.' },
  { on: `${dlg}input[name=q]`, done: 'typed', eg: 'giant rat', h: 'Find a monster', t: 'Search for the giant rat.' },
  { on: `${dlg}[data-add=giant-rat], ${dlg}[data-add]`, h: 'Add it', t: 'Press the giant rat in the list. Once more would make it two.' },
  { on: yesBtn, h: 'Save the fight', t: 'Press “Save the fight”. You can prepare as many as you like before the evening.' },
  { on: '[data-run]', real: 'It starts a fight in your practice campaign. Players in it would see it. You end it a few steps from here.', h: 'Start it', t: 'On the evening itself, open the board and press “Start”.' },
  { on: yesBtn, h: 'Who’s in it', t: 'Tick the characters who take part. Nobody is here now, and that’s fine for practice. Then press the button.' },
  { on: '[data-do=next]', h: 'Begin', t: 'This is the order. Players roll their own **initiative** (a d20 for who goes first), or you type what they rolled. Press “Begin round 1”.', yes: 'Round 1.' },
  { on: '.tr-one, [data-do=open]', done: false, h: 'Somebody gets hurt', t: 'Press a name to change its Hit Points or give it a condition. Type the damage and press the button for all of it, or for half. Players only see how hurt a monster **looks**.' },
  { on: '[data-do=area]', done: false, h: 'Everybody at once', t: 'For a fireball: damage to several at once, and half for those who made their save.' },
  { on: '[data-do=next]', done: false, h: 'Next turn', t: 'Press “Next turn” after every turn. Whoever is down is passed over, and rounds are counted. When a player says they’re done, or wants to do something, you see it here and answer yes or no.' },
  { on: '[data-do=end]', h: 'End it', t: 'Press “End the fight”.' },
  { on: yesBtn, done: 'gone', h: 'What it was worth', t: 'You see how long it took and the XP (experience points). Press “End the fight” once more.', yes: 'It’s over. Everyone breathe.' },
];
export default [
  { id: 's-idea', part: 'basic', name: 'A good adventure in four lines', steps: [
    { h: 'You need less than you think', t: 'This part is for the **DM**, the Dungeon Master: the one who thinks up the story and plays everybody in it except the heroes.\n\nFor a first evening, write four lines:\n\n- **A place** with something odd about it.\n- **A person** who wants help, and why now.\n- **Trouble**: someone who wants the opposite, and what they’ll do if nobody stops them.\n- **A choice** at the end with no perfect answer.\n\nExample: an inn by an old mill. The innkeeper’s brother went in and hasn’t come out. Clever rats have made it their home, and they’re hungry. Drive them out in winter, or find them somewhere to live?' },
    { h: 'Situations, not scripts', t: 'Don’t plan what the players will do. They won’t do it. Plan what’s **there** and what everyone **wants**. Then whatever the players try, you know how the world answers.', w: { k: 'pick', q: 'Which of these is the better note for your next session?', a: [['The party sneaks into the mill, finds the key, then fights the rats.', false, 'If they knock on the front door instead, this page is useless.'], ['The rats sleep by day, fear fire, and would trade the brother for food.', true, 'Now you’re ready for a sneak, a fight, a fire or a deal.'], ['The mill is spooky.', false, 'A good mood, but it gives you nothing to answer with when the players act.']] } },
    { h: 'Start close to home', t: 'Begin with one village, not a continent. Give the players a reason to work together before the first scene. Start with something already happening: a scream, a cart in the river, a letter with their names on it.\n\nHave a secret or two ready. Things players find out for themselves stay with them.' },
    { h: 'How long is an evening?', t: 'A three-hour session usually fits three to five scenes. Mix them: some talking, some exploring, and one good fight. If you have five scenes, know which one you’ll skip.' },
  ], end: 'You have the bones of an adventure. Now you’ll learn to lay one out.' },

  { id: 's-map', part: 'basic', needs: 'in', name: 'The story map', steps: [
    { at: X, on: '.st-map', done: false, h: 'Everything is a bubble', t: 'This is a finished little story, Hollowmere. Every town, person, item and secret is a **bubble**. Bubbles go inside bubbles: the inn is in the town, and the innkeeper is in the inn. Try anything here, because nothing is saved.' },
    { on: '[data-b=inn], [data-b=town]', done: `at:${B}`, go: true, h: 'Open one', t: 'Click a bubble, such as The Gilded Newt. On a small screen that’s inside Hollowmere. A bubble opens its own **board**, with everything about that place.', yes: 'This is its board.' },
    { at: `${B}inn`, on: '.bd-side, .bd-about, .fights', done: false, h: 'What a board has', t: 'On the board you pin notes and pictures. Beside it is what you’ll use at the table:\n\n- **Read aloud**: words you say as the players arrive.\n- **About**: what everyone may know.\n- **Only you see this**: your secrets.\n- **Combat, items, shop**: what’s waiting there.' },
    { at: `${X}/front`, on: '.st-tabs a.on', done: false, h: 'The front board', t: 'The board of the whole campaign. Good for “last time”, house rules, and your plan for next session.' },
    { at: `${X}/journal`, on: '.st-tabs a.on', done: false, h: 'The journal', t: 'Everything written anywhere, in one list you can search. When a player asks “who was that captain again?”, look here.' },
  ], end: 'Map, boards, journal: that’s the whole shape of it.' },

  { id: 's-make', part: 'basic', needs: 'in', name: 'Make a place and write it', steps: [
    { at: X, on: '.st-tools [data-do=add], [data-do=add]', h: 'Add a bubble', t: 'Press “Add a bubble”.', yes: 'A new bubble.' },
    { on: `${dlg}input[name=name]`, done: 'typed', eg: 'The drowned bell', h: 'Name it', t: 'Give it a name that makes people curious.', yes: 'Good name.' },
    { on: `${dlg}select[name=type]`, done: false, h: 'What is it?', t: 'A place, person, group, event, item, quest or piece of lore. It decides the symbol, and where it turns up: people, for example, are gathered on the NPCs page.' },
    { on: yesBtn, h: 'Make it', t: 'Press “Make it”.', yes: 'It’s on the map, still empty. For the writing we go to a place that’s already there.' },
    { at: `${B}mill`, on: '[data-write=text]', h: 'Write what everyone knows', t: 'We leave your new bubble for a moment. This is the old mill, a finished place, so you can see how one looks. Press the word next to **About**. This text is for players, once they may see the bubble.', yes: 'Write anything.' },
    { on: '.t-text textarea, textarea', done: false, h: 'Keep it short', t: 'Three lines you can find quickly beat a page you have to read. Names you write are linked by themselves if there’s a bubble called that.' },
    { on: '[data-write=text]', h: 'Done', t: 'The same word now says “Done”. Press it, and what you wrote is kept.', yes: 'Written.' },
    { on: '[data-write=secret]', done: false, h: 'Only you see this', t: 'What’s really going on goes here. Players never get this text, not even hidden in the page.' },
    { on: '[data-write=read]', done: false, h: 'Read aloud', t: 'Two or three sentences to say as they walk in. What do they see, hear and smell? End on something that invites them to act.' },
  ], end: 'You can make a place, and give it a face and a secret.' },

  { id: 's-fight', part: 'basic', needs: 'in', name: 'Prepare a fight', steps: [
    { h: 'How hard should it be?', t: 'Every monster is worth **XP**, experience points. Heroes earn them, and they also say how strong it is. The rules say how much XP a fight can hold for each character. At level 1 that’s **50** each for an easy fight, **75** for a moderate one and **100** for a hard one.', w: { k: 'sum', q: 'Four level 1 characters, a moderate fight. How much XP of monsters?', answer: 300, why: '4 × 75 = 300. Goblin warriors are worth 50 each, so that’s six of them. But six get a lot of turns: for new players, three or four is plenty.' } },
    { at: `${B}mill`, on: '.fights', done: false, h: 'A fight on a board', t: 'The mill rats are ready. It’s a big one on purpose: nine enemies, 400 XP, far too many for two beginners. The site adds up how many there are, their Hit Points (HP, how much they can take), their XP, and about how long a round lasts.\n\nPress a monster’s name for its **stat block**, the card with all its numbers. **AC**, Armour Class, is what you must roll to hit it.' },
    { on: '[data-fight=new]', h: 'Add your own', t: 'Press “Add a fight”.', yes: 'Here’s the fight builder.' },
    { on: `${dlg}input[name=q]`, done: 'typed', eg: 'goblin', h: 'Find a monster', t: 'Search by name, or by what it is. The lists next to it filter by kind and by challenge rating (CR), which says roughly how dangerous one is.\n\nTwo goblins? “Goblin Warrior” is the one from the 2024 rules, the newest. Take that.', yes: 'There they are.' },
    { on: `${dlg}[data-add=goblin-warrior], ${dlg}[data-add]`, h: 'Add one', t: 'Press a monster to add it. Press again for more. The sums at the top follow along.', yes: 'It’s in.' },
    { on: `${dlg}.fg-now`, done: false, h: 'Watch the time', t: '**A round** says how many minutes one round will take. Eight monsters that each need a turn make for slow evenings. Fewer, more interesting ones are nearly always better.\n\nWith characters in your campaign, the site also says whether it’s easy, moderate or hard.' },
    { on: yesBtn, h: 'Save it', t: 'Press “Save the fight”. It waits on this board until you need it.', yes: 'Saved in the example.' },
    { h: 'More than a brawl', t: 'Give a fight one of these and people remember it:\n\n- A place to use: a balcony, a river, a burning cart.\n- A goal other than killing: hold the door, grab the ledger, get out.\n- A moment they give up. Most creatures would rather live.\n\nHow to play it out, turn by turn, is the part **Handle combat**.' },
  ], end: 'One good fight, ready to go.' },

  { id: 's-see', part: 'basic', needs: 'in', name: 'What your players can see', steps: [
    { at: X, on: 'select[name=as]', done: 'changed', h: 'Look through their eyes', t: 'Everything you make is hidden until you show it. Change this to “Player 1” to see their map.', yes: 'This is all they have. No secrets, no hidden bubbles.' },
    { on: '[data-do=me]', h: 'Back to being the DM', t: 'Press “Back to your own view”.' },
    { at: `${B}cellar`, on: '[data-do=see]', h: 'Show a bubble', t: 'The cellar is hidden. This button says who can see it. Press it.', yes: 'Here you choose.' },
    { on: dlg.trim() + ' input[value=all], ' + dlg.trim() + ' label', h: 'Everyone, someone, nobody', t: 'You can show a bubble to everyone, to some players, or to nobody. One player can know a thing the others don’t, which is a lovely way to start trouble. Choose “Every player”.', yes: 'Now save it.' },
    { on: yesBtn, h: 'Save it', t: 'Press the button to keep it.', yes: 'They can see the cellar now.' },
    { done: false, h: 'When to show things', t: 'Show a place when they hear of it, and a person when they meet them. The map then becomes the story of what they’ve found.' },
  ], end: 'Your secrets are safe, and you know how to spend them.' },

  { id: 's-own', part: 'basic', needs: 'dm', name: 'Your own campaign', steps: [
    { at: '#/story/campaigns', on: '[data-do=new]', real: 'This makes a campaign of your own. You can keep it, or delete it at the end of the advanced part, or on this page with its “Delete” link.', h: 'A new campaign', t: 'Now for real. Press “New campaign”.' },
    { on: `${dlg}input[name=name]`, done: 'typed', eg: 'Practice', h: 'Call it something', t: 'If you only want to try things out, call it “Practice”.' },
    { on: `${dlg}select[name=lv]`, done: 'changed', h: 'Level', t: 'The level sets how far everyone builds their character. Choose level 1.', yes: 'Level set.' },
    { on: `${dlg}input[name=newname]`, done: false, h: 'Your friends', t: 'This is how friends join. Type a name next to “Someone new”, press “Add them”, and send them the code you see.\n\nThey open the site, go to **Players**, type the code and press “Sign in”. Then they make a character, and see what you show them.\n\nFor practice, add nobody.' },
    { on: yesBtn, done: opened, go: true, h: 'Make it', t: 'Press “Make it”.', yes: 'Your campaign is open.' },
    { at: '#/story', on: '[data-do=first], [data-do=add]', h: 'The first bubble', t: 'Start with the place where the story begins.' },
    { on: `${dlg}input[name=name]`, done: 'typed', eg: 'The old barn', h: 'Name the place', t: 'A village, an inn, a barn: small is good.' },
    { on: yesBtn, h: 'Make it', t: 'Press “Make it”.' },
    { on: '.st-map [data-b]', done: entered, go: true, h: 'Open it', t: 'Click your bubble.', yes: 'Your first board.' },
    { on: '[data-write=read]', done: false, h: 'Your first evening', t: 'Fill in this place, one person, one fight and one secret, and you’re ready. That really is enough.' },
  ], end: 'You have a campaign of your own.' },

  { id: 's-run', part: 'basic', name: 'Run your first session', steps: [
    { h: 'Before they arrive', t: '- Read your four lines again.\n- Open the board of the first place, and have “Read aloud” ready.\n- Put your plan on the front board.\n- Check that everyone has a finished character.\n- Talk about what the group does and doesn’t want in the game. Five minutes, and it saves evenings.' },
    { h: 'What a roll is', t: 'When something could go wrong, a player rolls a **d20**, the twenty-sided die, and adds the number on their sheet for what they’re trying. You decide what they must reach: the **DC**, or Difficulty Class. 10 is easy, 15 medium, 20 hard.', w: { k: 'roll', mod: 3, dc: 10, say: 'A player climbs the mill’s wet roof. Athletics **+3**, DC **10**.', yes: 'They’re up, and can look in through the hatch.', no: 'They slide off, and something inside has heard it.' } },
    { h: 'When it comes to a fight', t: 'Open the board of the place and press **Start** next to the fight you prepared. Tick who’s there. Everybody rolls **initiative**, a d20 for who goes first. From then on, press “Next turn” after each turn.\n\nOn a turn somebody moves and does one thing, mostly an attack: a d20 plus a number, against the other’s Armour Class.\n\nHaven’t done this before? Take the part **Handle combat** before your first evening. It has a whole fight to practise.' },
    { h: 'While you play', t: 'Say what they see, then ask: **“What do you do?”** Then listen.\n\nIf you don’t know a rule, decide something fair, write it down, and look it up afterwards. If the players come up with something better than your plan, use theirs, and smile as if you knew.' },
    { h: 'A quick judgement', t: 'A player wants to swing from the lamp and land behind the ogre. Acrobatics is the skill for tumbling and balance.', w: { k: 'pick', q: 'What do you say?', a: [['“There’s no rule for that.”', false, 'The rules cover this: anything uncertain is an ability check.'], ['“Great! Roll Acrobatics, DC 15.”', true, 'It’s uncertain and it’s exciting, so roll. 15 is a medium difficulty.'], ['“Sure, it just works.”', false, 'Fine for easy things. But here failing would be interesting too, so let the dice speak.']] } },
    { h: 'Afterwards', t: 'Write three lines: what happened, who they met, and what they want next. Pin it to the front board as “Last time”. Show the bubbles they found. Then ask everyone what they liked best, and do more of that.' },
  ], end: 'Basic tools finished: you can prepare an evening and lay it out. Before your first game, take “Handle combat” as well, and “Learn the whole game” if the rules are new to you.' },

  { id: 'a-words', part: 'advanced', name: 'A short reminder', steps: [
    { h: 'The words you’ll need', t: '- **DM**: the Dungeon Master, who runs the story. Here, that’s you.\n- **Bubble**: anything in your story, such as a town, a person or an item. They’re on the **map**, and can be inside each other.\n- **Board**: the page of one bubble, where you pin notes and prepare fights.\n- **Front board**: the board of the whole campaign.\n- **Show**: everything is hidden from players until you show it.\n\nAll new to you? Take the basic tools first. It’s about half an hour.' },
    { h: 'The numbers you’ll meet', t: '- **HP**, Hit Points: how much somebody can take.\n- **AC**, Armour Class: what you must roll to hit them.\n- **XP**: experience points, and also how strong a monster is.\n- **CR**, challenge rating: how dangerous a monster is, roughly.\n- **DC**: what a d20 roll must reach to work.\n- **GP**: gold pieces.\n- **Save**, or saving throw: a roll to escape something, such as a trap.' },
    { h: 'Your own campaign', t: 'Most lessons here happen in Hollowmere, a made-up story where nothing is saved. For your own, open **Story, Campaigns** and press “New campaign”: a name, a level, and who plays. The lesson “Run a fight” makes one to practise in, if you don’t have it yet.' },
  ], end: 'Now you speak the language.' },

  { id: 'a-weave', part: 'advanced', needs: 'in', name: 'Weave a longer story', steps: [
    { h: 'A clock that ticks', t: 'In a longer story the villain doesn’t wait. Write down five things that will happen if nobody interferes, in order. After each session, ask how far it got. The world feels alive, and you barely have to plan.' },
    { h: 'Three clues', t: 'For everything the players **must** find out, hide three clues in three different places. They’ll miss one, misread one, and be proud of the third.', w: { k: 'pick', q: 'The party missed the hidden letter that names the mayor. Now what?', a: [['Tell them they missed something.', false, 'Then the game is about guessing your plan.'], ['Let the innkeeper’s ledger point to him too.', true, 'A different way to the same truth. That’s what the other two clues are for.'], ['Stop the story until they search again.', false, 'Nobody enjoys searching a room for the third time.']] } },
    { at: X, on: '[data-do=tie]', done: false, h: 'Strings', t: 'A string ties two bubbles together, with a word on it: “spies for”, “old friends”. A string can be secret too. Look at the map: the strings are the plot.' },
    { on: '[data-s], .st-tie', done: false, h: 'Read the web', t: 'If a bubble has no strings, ask what it’s doing in your story. If one has six, that’s probably your main character.' },
    { at: `${B}eclipse`, on: '[data-do=details]', h: 'Details', t: 'Press “Details”. Here you set the kind, a second name, tags, a colour, a picture, and **when** something happens.' },
    { on: `${dlg}.x`, done: `gone`, h: 'Close it', t: 'Close the window when you’ve had a look.' },
  ], end: 'Clocks, clues and strings: that’s how a campaign holds together.' },

  { id: 'a-board', part: 'advanced', needs: 'in', name: 'Boards like a pro', steps: [
    { at: `${X}/front`, on: '[data-do=note]', done: false, h: 'Sticky notes', t: 'The quickest thing there is. Drag it where you like and give it a colour. A note can be a checklist, and can have tags and a “when”, so it shows up in the journal.' },
    { on: '.bd-bar [data-do=add], [data-do=add]', h: 'Pin something else', t: 'Press it to see everything you can pin.', yes: 'Look at the list.' },
    { on: '.menu, dialog[open]', done: false, h: 'What you can pin', t: 'Pictures, maps, links, music and characters, among others. Pick what helps you **find** things while everyone’s looking at you.' },
    { at: `${X}/front`, on: '[data-do=tidy]', done: false, h: 'Sort', t: 'Puts a messy board in order. If you don’t like the result, press Undo.' },
    { on: '[data-do=col]', done: false, h: 'As a column', t: 'Shows everything under each other. Best on a phone.' },
    { at: X, on: '[data-do=key]', h: 'What the colours mean', t: 'Press “Colour names”.' },
    { on: `${dlg}input`, done: false, h: 'Your own code', t: 'Name your colours: purple for secrets, orange for one faction. The names show under the map, and pressing one lights up everything of that colour.' },
  ], end: 'Your boards will be the envy of every detective.' },

  { id: 'a-parts', part: 'advanced', needs: 'dm', name: 'Templates and building blocks', steps: [
    { at: '#/story/templates', on: '[data-tl=q]', done: 'typed', eg: 'inn', h: 'Ready-made pieces', t: 'Inns, shops, people, dungeons and small quests, made for this site. Search for something you need tonight.', yes: 'Take your pick.' },
    { on: '[data-tl=level], [data-tl=has]', done: false, h: 'Filter them', t: 'By kind, size, level, or what’s in them, such as a fight or a shop.' },
    { on: '[data-pick]', h: 'Look inside one', t: 'Press a template to see everything in it before you use it.', yes: 'That’s what you’d get.' },
    { on: '[data-add]', done: false, h: 'Add it to a campaign', t: 'This puts a copy in the campaign you choose. Change anything you like in the copy. Everything starts hidden from the players.' },
    { at: `${B}inn`, on: '[data-do=template]', done: false, h: 'Make your own', t: 'A bubble you’re proud of can become a template, with everything inside it, to use again in another campaign.' },
    { on: '[data-do=copy]', done: false, h: 'Copy as a block', t: 'Copies a bubble as plain text. You can keep it, send it to another DM, or have a writing assistant make more in the same form. “Add a template” takes such text back in.' },
  ], end: 'Never start from an empty page again.' },

  { id: 'a-loot', part: 'advanced', needs: 'in', name: 'Treasure, shops and handouts', steps: [
    { at: `${B}mill`, on: '[data-items=loot]', h: 'What’s to be found', t: 'Press the link next to **Items here**.' },
    { on: dlg.trim(), done: false, h: 'Pick from the items', t: 'Search gear, weapons and magic items. Say how many there are and where they’re hidden. You can also write in something of your own.' },
    { on: `${dlg}.x`, done: 'gone', h: 'Close it', t: 'Close the window.' },
    { on: '[data-send], [data-reveal]', done: false, h: 'Hand it over', t: 'When the party finds it, show them the item, or use “Send to a player”. It lands in that character’s inventory, so nobody has to type it over.' },
    { on: '[data-items=shop]', done: false, h: 'A shop', t: 'A bubble can be a shop, with goods and prices. Players see what’s for sale once you show them the place.' },
    { h: 'How much magic?', t: 'A character can be **attuned** to three magic items at most, and the strongest ones need it. So be generous with small, strange, useful things, and careful with a permanent +1. A cloak that always smells of rain gets used more than you’d think.' },
  ], end: 'Your players will search every barrel from now on.' },

  { id: 'a-make', part: 'advanced', needs: 'in', name: 'Make an item of your own', steps: [
    { at: '#/items', on: '[data-make]', h: 'Start one', t: 'We’ll make a letter that not everybody can read. Press “Make an item”. Everybody has this button.' },
    { on: `${dlg}.mk-kinds [value=book]`, h: 'What is it?', t: 'Press “Book or letter”. For a magic sword you could also search for a longsword below, and start from a copy of it.' },
    { on: `${dlg}input[name=name]`, done: 'typed', eg: 'Letter with a blue seal', h: 'A name', t: 'Give it a name that nothing else in the book has.' },
    { on: `${dlg}textarea[name=words]`, done: 'typed', eg: 'Meet me where the river forgets its name.', h: 'What it says', t: 'Write a line or two.' },
    { on: `${dlg}select[name=lang]`, done: 'changed', h: 'In which language?', t: 'Everything is in **Common** until you choose something else. Choose Elvish.', yes: 'Now only those who know it can read it.' },
    { on: `${dlg}input[name=sign]`, done: false, h: 'What the others see', t: 'A character who doesn’t know the language only sees that there’s writing, and what you put here. “Flowing letters, like ivy”, for example. The rules don’t say what each language looks like, so that’s up to you.' },
    { h: 'Who can look it up', t: 'What a player makes goes in the **DIY zone**: under Items, and on the DIY floor of the Grand Library. If you run a campaign you choose at the bottom of the form: **secret**, only for your players, or **public**. You can change that later under the item. What’s written on it stays hidden either way.' },
    { on: `${dlg}footer .btn.primary`, done: 'gone', real: 'This saves the letter under Items. Delete it there later with “Delete it”.', h: 'Make it', t: 'Press “Make it”. Or close the window if you don’t want to keep it.', yes: 'That’s a real item now.' },
    { h: 'How a player gets it', t: 'Making something doesn’t put it in your inventory. Open it under Items and press “Ask the DM for it”. The DM finds that in their inbox, and can give it, give it with a change, or say no.' },
    { h: 'How a DM hands it out', t: 'You find it in every search for items: for a shop, for things to be found, and for an inventory. Send it to a player, and the words go along if their character can read them. A weapon you made gets its own attack on the character’s sheet.' },
  ], end: 'The best treasure is the kind nobody else has.' },

  { id: 'a-trade', part: 'advanced', needs: 'in', name: 'Give, trade and ask: the inbox', steps: [
    { at: '#/story/inbox', on: '.inbox', done: false, h: 'Your inbox', t: 'Whatever waits for an answer from you is here, with a number on “Story” in the menu. Only you see it.' },
    { h: 'Give something away', t: 'Open a thing in a character’s inventory and press “Give or trade”. Choose who gets it: somebody in your campaign, or the DM. They can take it or say “No, thanks”, and it stays yours until they take it.' },
    { h: 'Or trade it', t: 'Choose “Trade it” and say what you’d like. They answer with what they give for it, and you agree or you don’t. Nothing moves before you both said yes.', w: { k: 'pick', q: 'You offered your rope for a ruby. They answered with a potato. Who has the rope now?', a: [['You do', true, 'Right. It stays yours until you press “Agree and trade”.'], ['They do', false, 'Not yet: you still have to agree to the potato.'], ['Nobody, it’s on its way', false, 'Nothing travels before you both agree.']] } },
    { h: 'Ask the DM', t: 'Saw something somebody made? Open it under Items and press “Ask the DM for it”, with a line about why. The DM’s answer comes back here.' },
    { h: 'For the DM', t: 'Requests come with the whole item: press “Give it”, “Give it with a change” or “No”. What players give you waits here too, until you send it on, put it in the party’s treasure or clear it away. The **Trade log** button at the top shows who gave or traded what, and when.' },
  ], end: 'Fair trades only. Well, mostly.' },

  { id: 'a-middle', part: 'advanced', needs: 'in', name: 'Group analysis', steps: [
    { at: '#/story/middle', on: '.middle', done: false, h: 'Group analysis', t: 'What somebody puts here, everybody in the campaign can look at and work out together. It stays with whoever put it there.' },
    { on: '.middle [data-note]', done: false, h: 'A note', t: 'This puts up a note. For a thing, open it in your inventory and press “Put it up for group analysis”.' },
    { h: 'Who can read it?', t: 'If there’s writing on it, only those who know the language see the words. They get a button to read it out to everybody. The others can say what they think of it underneath.' },
    { h: 'Nobody can?', t: 'The DM can ask for a check, and then ticks who made it. Those get the words, and whatever else there is to find out. Players see which check it is, never the number to reach.' },
  ], end: 'Somebody at the table always speaks Goblin.' },

  { id: 'a-ours', part: 'advanced', needs: 'in', name: 'Our notes, the guide and tonight', steps: [
    { at: '#/story/together', on: '.tg', done: false, h: 'Our notes', t: 'These pages belong to the whole party. On the **board** everybody can add bubbles: clues, questions, plans. Everybody in the campaign sees them.' },
    { h: 'Mark a place', t: 'On the story map, right-click a bubble (or hold it, on a phone) and press **Mark it for the party**. A small flag shows who marked it and why.' },
    { at: '#/story/together/guide', on: '.tg', skip: () => !document.querySelector('a[href="#/story/together/guide"]'), done: false, h: 'The story guide', t: 'Only whoever runs the campaign sees this: the story, step by step, in order. A ready-made campaign brings its own. For your own story you write it yourself, and “[[” links a name.' },
    { at: '#/story/together/tonight', on: '.tg', skip: () => !document.querySelector('a[href="#/story/together/tonight"]'), done: false, h: 'What I need tonight', t: 'The places, people, fights and maps for what comes next, on one page. Good for a real table as well.' },
    { h: 'Too many pages?', t: 'Whoever runs the campaign chooses what it uses, such as a calendar: when starting one, or later with **What it uses** on the campaign’s card. Switching something off deletes nothing.' },
  ], end: 'The party has a memory now.' },

  { id: 'a-maps', part: 'advanced', needs: 'in', name: 'Maps, pictures and minis', steps: [
    { at: `${B}town`, on: '[data-look]', h: 'A map on a board', t: 'Hollowmere has a map. Press it to open it large.', yes: 'Drag it, and zoom in.' },
    { on: 'dialog.look [data-do=mark], dialog.look .flag', done: false, h: 'Flags', t: 'You can put flags on a map, and tie a flag to a bubble. One press on the inn then opens the inn. Hidden flags are only for you.' },
    { on: 'dialog.look [data-do=x]', done: 'gone', h: 'Close the map', t: 'Close it to go on.' },
    { on: '.nav [data-nav=mapbuilder]', done: false, h: 'Draw one yourself', t: '**Map builder** in the menu, on a computer. Start from a ready-made map or an empty one; “Show me how” in there teaches it. Press “Save to a campaign”, and the map waits under **Saved maps**, a tab of your own campaign’s story. Only its DM sees that tab.' },
    { on: '.st-tabs a[href$="/maps"]', done: false, h: 'Play on a map together', t: 'On a computer, whoever runs a campaign finds **Open the live table** under **Saved maps**: a battle map everybody sees at the same time. Set up a map, place the monsters, then press **Show to players**, and everybody in the campaign gets **Join map**. In a ready-made campaign, each fight in a bubble has its own button, **Set up on the map**. On the table, **World Book** opens your notes in a window over the map: there each fight has a button that reveals its monsters and rolls initiative. The table’s own tour explains the rest.' },
    { at: '#/m/goblin-warrior', on: 'a[href="#/m/goblin-warrior/print"]', done: false, h: 'Minis for the table', t: 'Creatures with art have a page for printing a two-sided pixel standee. A campaign’s page can also list everything its fights need, so you print it all at once.' },
  ], end: 'Now they can see it, too.' },

  { id: 'a-fight', part: 'advanced', needs: 'dm', same: 'f-site', name: 'Run a fight', steps: [
    { h: 'The fight tracker', t: 'It keeps the order, the rounds and everybody’s Hit Points, and shows each player whose turn it is. You still talk, decide and roll. Next you start a small fight and end it again.\n\nWhat to do on a turn, and how to play the enemies, is in the part **Handle combat**.' },
    ...runFight,
  ], end: 'You’ve run a fight from start to end.' },

  { id: 'a-table', part: 'advanced', needs: 'dm', name: 'The party and whole campaigns', steps: [
    { at: '#/story/party', on: '.st-tabs a.on', done: false, h: 'The party page', t: 'Everyone’s Hit Points, Armour Class, passive Perception and saves on one page. With characters in the campaign you also get buttons to damage, heal or rest everyone at once. Keep this open while you play.' },
    { at: '#/story/campaigns', on: '[data-c="{camp}"] [data-do=edit]', done: false, h: 'Settings and players', t: 'Add or remove players, set the level, or let **a player** run this campaign as its DM. If you only want to play in it, you can hide its secrets from yourself.' },
    { on: '[data-c="{camp}"] [data-do=up]', done: false, h: 'Raise the level', t: 'When the party has earned it, raise the campaign’s level here. Everyone can then level up their character. Not there? Then this campaign has no level set yet: do that in its settings.' },
    { on: '[data-ready]', skip: () => !document.querySelector('[data-ready]'), done: false, h: 'Ready-made campaigns', t: 'Whole adventures, set up in one press: places, people, fights and maps. Everything is hidden until you show it, apart from the places everybody knows.' },
    { on: '[data-c="{camp}"] [data-do=cut]', done: false, h: 'Delete the practice campaign', t: 'Done with practising? Press “Delete” here. Characters stay. You can also keep it and grow it into the real thing.' },
  ], end: 'That’s every tool on the DM’s side of the table.' },
];
