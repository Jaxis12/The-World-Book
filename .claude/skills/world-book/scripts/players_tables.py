"""Hand-kept tables for build_players.py: the class tables and species options from SRD 5.2 (CC-BY-4.0)."""

SKILLS = {'Acrobatics': 'DEX', 'Animal Handling': 'WIS', 'Arcana': 'INT', 'Athletics': 'STR', 'Deception': 'CHA',
          'History': 'INT', 'Insight': 'WIS', 'Intimidation': 'CHA', 'Investigation': 'INT', 'Medicine': 'WIS',
          'Nature': 'INT', 'Perception': 'WIS', 'Performance': 'CHA', 'Persuasion': 'CHA', 'Religion': 'INT',
          'Sleight of Hand': 'DEX', 'Stealth': 'DEX', 'Survival': 'WIS'}

CASTING = {'bard': 'CHA', 'cleric': 'WIS', 'druid': 'WIS', 'paladin': 'CHA', 'ranger': 'WIS', 'sorcerer': 'CHA', 'warlock': 'CHA', 'wizard': 'INT'}

# From "Core <Class> Traits" and "Standard Array by Class". gear: one list per option; a bare number is gold pieces.
CLASSES = {
    'barbarian': dict(
        good='You like charging in first, hitting hard and shrugging off damage.', hard=1, hd=12, primary=['STR'], saves=['STR', 'CON'],
        skills=(2, 'Animal Handling, Athletics, Intimidation, Nature, Perception, Survival'),
        weapons=['simple', 'martial'], armor=['light', 'medium', 'shield'], array=[15, 13, 14, 10, 12, 8],
        gear=[[('Greataxe', 1), ('Handaxe', 4), ("Explorer's Pack", 1), 15], [75]]),
    'bard': dict(
        good='You want to talk, sing and scheme your way through, with a bit of every kind of magic.', hard=3, hd=8, primary=['CHA'], saves=['DEX', 'CHA'],
        skills=(3, '*'), weapons=['simple'], armor=['light'], tools=dict(n=3, kind=['instrument']), array=[8, 14, 12, 13, 10, 15],
        gear=[[('Leather Armor', 1), ('Dagger', 2), ('Musical instrument', 1), ("Entertainer's Pack", 1), 19], [90]]),
    'cleric': dict(
        good='You want to heal and protect the party, and still hold your own in a fight.', hard=2, hd=8, primary=['WIS'], saves=['WIS', 'CHA'],
        skills=(2, 'History, Insight, Medicine, Persuasion, Religion'),
        weapons=['simple'], armor=['light', 'medium', 'shield'], array=[14, 8, 13, 10, 15, 12],
        gear=[[('Chain Shirt', 1), ('Shield', 1), ('Mace', 1), ('Holy Symbol', 1), ("Priest's Pack", 1), 7], [110]]),
    'druid': dict(
        good='You like nature magic, animals, and turning into one.', hard=3, hd=8, primary=['WIS'], saves=['INT', 'WIS'],
        skills=(2, 'Animal Handling, Arcana, Insight, Medicine, Nature, Perception, Religion, Survival'),
        weapons=['simple'], armor=['light', 'shield'], tools=dict(fixed=['Herbalism Kit']), array=[8, 12, 14, 13, 15, 10],
        gear=[[('Leather Armor', 1), ('Shield', 1), ('Sickle', 1), ('Quarterstaff', 1), ("Explorer's Pack", 1), ('Herbalism Kit', 1), 9], [50]]),
    'fighter': dict(
        good='You want to be great with any weapon. One of the easiest to start with.', hard=1, hd=10, primary=['STR', 'DEX'], either=True, saves=['STR', 'CON'],
        skills=(2, 'Acrobatics, Animal Handling, Athletics, History, Insight, Intimidation, Persuasion, Perception, Survival'),
        weapons=['simple', 'martial'], armor=['light', 'medium', 'heavy', 'shield'], array=[15, 14, 13, 8, 10, 12],
        gear=[[('Chain Mail', 1), ('Greatsword', 1), ('Flail', 1), ('Javelin', 8), ("Dungeoneer's Pack", 1), 4],
              [('Studded Leather Armor', 1), ('Scimitar', 1), ('Shortsword', 1), ('Longbow', 1), ('Arrows', 20), ('Quiver', 1), ("Dungeoneer's Pack", 1), 11], [155]]),
    'monk': dict(
        good='You want to be fast and fight with your fists, no armour needed.', hard=2, hd=8, primary=['DEX', 'WIS'], saves=['STR', 'DEX'],
        skills=(2, 'Acrobatics, Athletics, History, Insight, Religion, Stealth'),
        weapons=['simple', 'martial-light'], armor=[], tools=dict(n=1, kind=['artisan', 'instrument']), array=[12, 15, 13, 10, 14, 8],
        gear=[[('Spear', 1), ('Dagger', 5), ('Your chosen tool or instrument', 1), ("Explorer's Pack", 1), 11], [50]]),
    'paladin': dict(
        good='You want heavy armour, a holy oath, big hits and some healing.', hard=2, hd=10, primary=['STR', 'CHA'], saves=['WIS', 'CHA'],
        skills=(2, 'Athletics, Insight, Intimidation, Medicine, Persuasion, Religion'),
        weapons=['simple', 'martial'], armor=['light', 'medium', 'heavy', 'shield'], array=[15, 10, 13, 8, 12, 14],
        gear=[[('Chain Mail', 1), ('Shield', 1), ('Longsword', 1), ('Javelin', 6), ('Holy Symbol', 1), ("Priest's Pack", 1), 9], [150]]),
    'ranger': dict(
        good='You like tracking, the wilderness, and fighting with a bow or two blades.', hard=2, hd=10, primary=['DEX', 'WIS'], saves=['STR', 'DEX'],
        skills=(3, 'Animal Handling, Athletics, Insight, Investigation, Nature, Perception, Stealth, Survival'),
        weapons=['simple', 'martial'], armor=['light', 'medium', 'shield'], array=[12, 15, 13, 8, 14, 10],
        gear=[[('Studded Leather Armor', 1), ('Scimitar', 1), ('Shortsword', 1), ('Longbow', 1), ('Arrows', 20), ('Quiver', 1), ('Sprig of Mistletoe', 1), ("Explorer's Pack", 1), 7], [150]]),
    'rogue': dict(
        good='You like sneaking, picking locks and landing one nasty hit.', hard=1, hd=8, primary=['DEX'], saves=['DEX', 'INT'],
        skills=(4, 'Acrobatics, Athletics, Deception, Insight, Intimidation, Investigation, Perception, Persuasion, Sleight of Hand, Stealth'),
        weapons=['simple', 'martial-finesse-light'], armor=['light'], tools=dict(fixed=["Thieves' Tools"]), array=[12, 15, 13, 14, 10, 8],
        gear=[[('Leather Armor', 1), ('Dagger', 2), ('Shortsword', 1), ('Shortbow', 1), ('Arrows', 20), ('Quiver', 1), ("Thieves' Tools", 1), ("Burglar's Pack", 1), 8], [100]]),
    'sorcerer': dict(
        good='Magic is in your blood: you know fewer spells, but you can bend them.', hard=3, hd=6, primary=['CHA'], saves=['CON', 'CHA'],
        skills=(2, 'Arcana, Deception, Insight, Intimidation, Persuasion, Religion'),
        weapons=['simple'], armor=[], array=[10, 13, 14, 8, 12, 15],
        gear=[[('Spear', 1), ('Dagger', 2), ('Crystal', 1), ("Dungeoneer's Pack", 1), 28], [50]]),
    'warlock': dict(
        good='You made a deal with something powerful and blast things with its magic.', hard=3, hd=8, primary=['CHA'], saves=['WIS', 'CHA'],
        skills=(2, 'Arcana, Deception, History, Intimidation, Investigation, Nature, Religion'),
        weapons=['simple'], armor=['light'], array=[8, 14, 13, 12, 10, 15],
        gear=[[('Leather Armor', 1), ('Sickle', 1), ('Dagger', 2), ('Orb', 1), ('Book', 1), ("Scholar's Pack", 1), 15], [100]]),
    'wizard': dict(
        good='You want the biggest choice of spells and don’t mind being fragile.', hard=3, hd=6, primary=['INT'], saves=['INT', 'WIS'],
        skills=(2, 'Arcana, History, Insight, Investigation, Medicine, Nature, Religion'),
        weapons=['simple'], armor=[], array=[8, 12, 13, 15, 14, 10],
        gear=[[('Dagger', 2), ('Quarterstaff', 1), ('Robe', 1), ('Spellbook', 1), ("Scholar's Pack", 1), 5], [55]]),
}

# Species options. spells: character level -> spell that comes with it.
DRAGONS = [('Black', 'Acid'), ('Blue', 'Lightning'), ('Brass', 'Fire'), ('Bronze', 'Lightning'), ('Copper', 'Acid'),
           ('Gold', 'Fire'), ('Green', 'Poison'), ('Red', 'Fire'), ('Silver', 'Cold'), ('White', 'Cold')]
GIANTS = ["Cloud's Jaunt", "Fire's Burn", "Frost's Chill", "Hill's Tumble", "Stone's Endurance", "Storm's Thunder"]
LINEAGES = {
    'dragonborn': ('Draconic ancestor', [(n, dict(resist=d, note=f'Breath Weapon and resistance: {d}.')) for n, d in DRAGONS]),
    'elf': ('Elven lineage', [
        ('Drow', dict(darkvision=120, spells={1: 'Dancing Lights', 3: 'Faerie Fire', 5: 'Darkness'},
                      note='Darkvision 120 feet. Dancing Lights, then Faerie Fire at 3 and Darkness at 5.')),
        ('High Elf', dict(spells={1: 'Prestidigitation', 3: 'Detect Magic', 5: 'Misty Step'},
                          note='Prestidigitation (swap it for another Wizard cantrip after a Long Rest), then Detect Magic at 3 and Misty Step at 5.')),
        ('Wood Elf', dict(speed=35, spells={1: 'Druidcraft', 3: 'Longstrider', 5: 'Pass without Trace'},
                          note='Speed 35 feet. Druidcraft, then Longstrider at 3 and Pass without Trace at 5.'))]),
    'gnome': ('Gnomish lineage', [
        ('Forest Gnome', dict(spells={1: ['Minor Illusion', 'Speak with Animals']},
                              note='Minor Illusion, and Speak with Animals without a slot as many times a day as your Proficiency Bonus.')),
        ('Rock Gnome', dict(spells={1: ['Mending', 'Prestidigitation']},
                            note='Mending and Prestidigitation, and you can build tiny clockwork devices.'))]),
    'goliath': ('Giant ancestry', [(n, {}) for n in GIANTS]),
    'tiefling': ('Fiendish legacy', [
        ('Abyssal', dict(resist='Poison', spells={1: 'Poison Spray', 3: 'Ray of Sickness', 5: 'Hold Person'},
                         note='Poison resistance. Poison Spray, then Ray of Sickness at 3 and Hold Person at 5.')),
        ('Chthonic', dict(resist='Necrotic', spells={1: 'Chill Touch', 3: 'False Life', 5: 'Ray of Enfeeblement'},
                          note='Necrotic resistance. Chill Touch, then False Life at 3 and Ray of Enfeeblement at 5.')),
        ('Infernal', dict(resist='Fire', spells={1: 'Fire Bolt', 3: 'Hellish Rebuke', 5: 'Darkness'},
                          note='Fire resistance. Fire Bolt, then Hellish Rebuke at 3 and Darkness at 5.'))]),
}
SPECIES_GOOD = {
    'dragonborn': 'Breath weapon and dragon looks; wings at level 5.',
    'dwarf': 'Tough: extra Hit Points and hard to poison.',
    'elf': 'Keen senses and a little magic of your own.',
    'gnome': 'Small, clever and hard to charm or trick.',
    'goliath': 'Big, strong and fast, with a giant’s gift.',
    'halfling': 'Small, brave and very lucky.',
    'human': 'Good at anything: an extra skill and an extra feat.',
    'orc': 'Dashes into the fight and refuses to go down.',
    'tiefling': 'Fiendish looks, a resistance and free spells.',
}

ARMOR_KIND = {
    'Padded Armor': 'light', 'Leather Armor': 'light', 'Studded Leather Armor': 'light',
    'Hide Armor': 'medium', 'Chain Shirt': 'medium', 'Scale Mail': 'medium', 'Breastplate': 'medium', 'Half-Plate Armor': 'medium',
    'Ring Mail': 'heavy', 'Chain Mail': 'heavy', 'Splint Armor': 'heavy', 'Plate Armor': 'heavy', 'Shield': 'shield',
}
KITS = ['Disguise Kit', 'Forgery Kit', 'Herbalism Kit', "Navigator's Tools", "Poisoner's Kit", "Thieves' Tools"]

# The four SRD backgrounds. blurbs are our own words.
BACKGROUNDS = [
    dict(slug='acolyte', name='Acolyte', src='srd', abil=['INT', 'WIS', 'CHA'], feat='magic-initiate', featList='cleric',
         skills=['Insight', 'Religion'], tools="Calligrapher's Supplies",
         blurb='You served in a temple, learning its rites and looking after the faithful.',
         gear=dict(items=[["Calligrapher's Supplies", 1], ['Book', 1], ['Holy Symbol', 1], ['Parchment', 10], ['Robe', 1]], gp=8)),
    dict(slug='criminal', name='Criminal', src='srd', abil=['DEX', 'CON', 'INT'], feat='alert',
         skills=['Sleight of Hand', 'Stealth'], tools="Thieves' Tools",
         blurb='You got by in dark alleys, picking pockets and breaking into shops.',
         gear=dict(items=[['Dagger', 2], ["Thieves' Tools", 1], ['Crowbar', 1], ['Pouch', 2], ["Clothes, Traveler's", 1]], gp=16)),
    dict(slug='sage', name='Sage', src='srd', abil=['CON', 'INT', 'WIS'], feat='magic-initiate', featList='wizard',
         skills=['Arcana', 'History'], tools="Calligrapher's Supplies",
         blurb='You spent your early years among books, studying what the world has forgotten.',
         gear=dict(items=[['Quarterstaff', 1], ["Calligrapher's Supplies", 1], ['Book', 1], ['Parchment', 8], ['Robe', 1]], gp=8)),
    dict(slug='soldier', name='Soldier', src='srd', abil=['STR', 'DEX', 'CON'], feat='savage-attacker',
         skills=['Athletics', 'Intimidation'], toolPick=['game'],
         blurb='You trained for war as soon as you were grown, and it never quite left you.',
         gear=dict(items=[['Spear', 1], ['Shortbow', 1], ['Arrows', 20], ['Gaming set', 1], ["Healer's Kit", 1], ['Quiver', 1], ["Clothes, Traveler's", 1]], gp=14)),
]

SOURCES = {
    'srd': dict(name='SRD 5.2', license='CC-BY-4.0'),
    'toh': dict(name='Tome of Heroes', license='OGL 1.0a'),
    'tdcs': dict(name="Tal'Dorei Campaign Setting", license='OGL 1.0a'),
    'open5e': dict(name='Open5e', license='OGL 1.0a'),
    'a5e': dict(name='Level Up', license='CC-BY-4.0'),
}
OPEN5E_DIRS = {
    'toh': ['kobold-press/toh'], 'open5e': ['open5e/open5e', 'open5e/open5e-2024'], 'tdcs': ['green-ronin/tdcs'],
    'a5e': ['en-publishing/a5e-ag', 'en-publishing/a5e-ddg', 'en-publishing/a5e-gpg'],
}

# Subclasses that cast like a third of a full caster: spell list, ability, cantrips to choose.
THIRD = {'soulspy': ('cleric', 'WIS', 3), 'underfoot': ('druid', 'WIS', 3), 'arcane-warrior': ('wizard', 'INT', 2), 'eldritch-trickster': ('wizard', 'INT', 2)}

# Section 15 of the Open Game License: one line per OGL source in the data.
OGL_NOTICES = [
    'System Reference Document 5.1 Copyright 2016, Wizards of the Coast, Inc.; Authors Mike Mearls, Jeremy Crawford, Chris Perkins, Rodney Thompson, Peter Lee, James Wyatt, '
    'Robert J. Schwalb, Bruce R. Cordell, Chris Sims, and Steve Townshend, based on original material by E. Gary Gygax and Dave Arneson.',
    'Tome of Heroes. Copyright 2022, Open Design; Authors Kelly Pawlik, Ben Mcfarland, and Briand Suskind.',
    "Critical Role: Tal'Dorei Campaign Setting is Copyright 2017 Green Ronin Publishing, LLC. All rights reserved.",
    'Open5e.com Copyright 2019.',
]
