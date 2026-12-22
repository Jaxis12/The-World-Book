# python tests/test_book_sheets.py   Creature and rule books by script (tools/books: stats, wording, things, sheet), on two made-up books. The first has to be written, the second should then write itself.
import json, os, re, shutil, sys, tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; TMP = Path(tempfile.mkdtemp(prefix='wbsheets')); os.environ['WORLDBOOK_PRIVATE'] = str(TMP); sys.path.insert(0, str(ROOT / 'tools' / 'books')); sys.stdout.reconfigure(encoding='utf8')
try:
    import common; fitz = common.pdf_library()
except SystemExit as e: print('skipped:', e); shutil.rmtree(TMP); sys.exit(0)
import facts, reader, sheet, stats, wording
W, H = 612, 792; bad = []
def ok(what, got, want=True):
    if got != want: bad.append(f'{what}: {got!r}, not {want!r}')
CSS = 'body{font-family:serif;font-size:10pt} h1{font-size:22pt;margin:0 0 6pt} h2{font-size:14pt;margin:8pt 0 2pt} p{margin:0 0 4pt}'
FILL = 'The lamps along the quay burn low and the water keeps its own slow time. Somebody has swept the steps and left the broom standing against the wall, as if the work might start again at any moment. '
def page(doc, n, left, right=()):
    p = doc.new_page(width=W, height=H)
    for i, col in enumerate((left, right)): p.insert_htmlbox(fitz.Rect(50 + i * 266, 60, 296 + i * 266, H - 60), ''.join({'h1': '<h1>%s</h1>', 'h2': '<h2>%s</h2>'}.get(k, '<p>%s</p>') % re.sub(r'\*\*(.*?)\*\*', r'<b>\1</b>', t) for k, t in col) or '<p></p>', css=CSS)
    p.insert_text((W / 2, H - 30), str(n), fontsize=10)
def creature(name, size, ac, hp, speed, ab, more, entries):
    s = lambda v: f'{v} ({(v - 10) // 2:+d})'
    return [('h2', name), ('s', size), ('s', f'Armor Class {ac}'), ('s', f'Hit Points {hp}'), ('s', f'Speed {speed}'), ('s', ' '.join(f'{a} {s(v)}' for a, v in zip(stats.AB, ab))), *[('s', x) for x in more], *[('b', x) for x in entries]]
HUM = 'The {0} hums while it sleeps. Any creature that ends its turn within {1} feet of the {0} must succeed on a DC {2} Wisdom saving throw or forget the last {3} words it spoke.'
KNIGHT = creature('Kelp Knight', 'Medium plant, neutral', '15 (natural armor)', '39 (6d8 + 12)', '30 ft., swim 40 ft.', [16, 12, 14, 9, 13, 8], ['Saving Throws Con +4', 'Skills Perception +3', 'Damage Resistances cold, fire', 'Condition Immunities charmed, poisoned', 'Senses darkvision 60 ft., passive Perception 13', 'Languages Aquan', 'Challenge 2 (450 XP)'],
                  ['**Drowsy Hum.** ' + HUM.format('knight', 10, 12, 6), '**ACTIONS**', '**Multiattack.** The knight makes two attacks: one with its frond and one with its shell.', '**Frond.** <i>Melee Weapon Attack:</i> +5 to hit, reach 10 ft., one target. <i>Hit:</i> 10 (2d6 + 3) slashing damage, and the target is grappled (escape DC 13).',
                   '**Shell.** <i>Melee Weapon Attack:</i> +5 to hit, reach 5 ft., one target. <i>Hit:</i> 7 (1d8 + 3) bludgeoning damage. If the target is a creature, it must succeed on a DC 13 Strength saving throw or be knocked prone.'])
WISP = creature('Quay Wisp', 'Tiny elemental, unaligned', '13', '10 (4d4)', '0 ft., fly 30 ft. (hover)', [4, 16, 10, 6, 12, 7], ['Senses darkvision 60 ft., passive Perception 14', 'Languages -', 'Challenge 1/4 (50 XP)'],      # planted: 11 would be right
                ['**Drowsy Hum.** ' + HUM.format('wisp', 5, 10, 3), '**Lamp Hunger.** Whenever a flame within 15 feet of the wisp goes out, the wisp regains 3 (1d6) hit points and glows blue until dawn.', '**ACTIONS**', '**Spark.** <i>Ranged Spell Attack:</i> +5 to hit, range 30 ft., one creature. <i>Hit:</i> 6 (1d6 + 3) lightning damage.'])
RULES = [('h2', 'Net of Quiet Water'), ('s', 'Wondrous item, rare (requires attunement by a sailor)'), ('b', 'While you hold this silver net, waves within 60 feet of you lie flat. You can throw it as an action; a creature it lands on must succeed on a DC 15 Dexterity saving throw or be restrained for 1 minute.'),
         ('h2', 'Harbor Lantern'), ('s', '2nd-level evocation (ritual)'), ('s', '**Casting Time:** 1 action'), ('s', '**Range:** 60 feet'), ('s', '**Components:** V, S, M (a drop of lamp oil)'), ('s', '**Duration:** Concentration, up to 10 minutes'), ('b', 'A floating lamp appears at a point you can see. Creatures hostile to you that start their turn within 10 feet of it take 2d6 radiant damage.'), ('b', '**At Higher Levels.** The damage grows by 1d6 for each slot level above 2nd.'),
         ('h2', 'Rope Dancer'), ('s', 'Prerequisite: Dexterity 13 or higher'), ('b', 'You have learned to run along any rigging. You ignore difficult terrain made of ropes and nets, and you have advantage on Acrobatics checks to keep your balance.')]
def pdf(name, pages):
    doc = fitz.open(); page(doc, 1, [('h1', name), ('b', FILL)], [('b', FILL * 2)]); [page(doc, i + 2, l, r) for i, (l, r) in enumerate(pages)]; f = TMP / 'books' / f'{name}.pdf'; doc.save(f); return f
try:
    # the small things first
    ok('numbers a scan got wrong', [wording.smooth(t) for t in ('ll (ld6 + 2)', '3 6 (8d8)', '20f60 ft.', 'lfday each', 'S (1d6 + 2)', 'takes 10 (3d6) poison DEX damage', '(escape DC l3)')], ['11 (1d6+2)', '3 6 (8d8)', '20/60 ft.', '1/day each', 'S (1d6+2)', 'takes 10 (3d6) poison damage', '(escape DC 13)'])
    ok('mended words', wording.mend('It takes slash ing damage ofthe blade'), 'It takes slashing damage of the blade')
    ok('another condition is another rule', wording.alike('must save or be charmed for # minute'.split(), 'must save or be frightened for # minute'.split()), False); ok('"not" counts', wording.alike('it can move'.split(), 'it can not move'.split()), False); ok('bad reading does not', wording.alike('makes a saving throw'.split(), 'makes a savmg throw'.split()))
    M = wording.Memory(); M.learn('Ink', 'The squid sprays 20 feet of ink. The squid moves 20 feet.', 'Sprays ink 20 ft. far, then moves 20 ft.', ['squid'])
    ok('same numbers again', M.find('Ink', 'The crab sprays 30 feet of ink. The crab moves 30 feet.', ['crab'])[0], 'Sprays ink 30 ft. far, then moves 30 ft.'); ok('two numbers that were one: not sure, so not filled in', M.find('Ink', 'The crab sprays 30 feet of ink. The crab moves 10 feet.', ['crab']), None)
    ok('copied', bool(wording.copied('The old bell rings by itself whenever a ship is lost at sea', 'Know that the old bell rings by itself whenever a ship is lost'))); ok('not copied', wording.copied('The old bell rings by itself whenever a ship is lost at sea', 'A shipwreck makes the bell ring'), '')
    ok('multiattacks', [stats.multi(t) for t in ('The crab makes two claw attacks.', 'The crab makes three attacks: one with its beak and two with its claws. Alternatively, it can use Hurl Shell twice.', 'If the crab is angry, it makes two attacks.')], ['Two claw attacks.', 'Three attacks: one with beak, two with claws. Or instead: Hurl Shell twice.', None])
    ok('two attacks in one line stay apart', stats.attack('Melee Weapon Attack: +7 to hit, reach 10 ft., one target Hit: 11 (2d6 + 4) bludgeoning damage. Bite. Melee Weapon Attack: +7 to hit, reach 5 ft., one target. Hit: 9 (2d4 + 4) piercing damage.')[0], 'Melee attack, +7 to hit, reach 10 ft. 11 (2d6+4) bludgeoning damage.')
    SP = {stats.plain(x): x for x in ('mending', 'alarm', 'magic missile', 'shield', 'symbol', 'teleport', 'light', 'detect magic', 'misty step', 'counterspell')}
    ok('spell levels at will, and the stars that mark spells', stats.spells('She is a 13th-level spellcaster. Her spellcasting ability is Intelligence (spell save DC 16, +8 to hit with spell attacks). Cantrips (at will): mending, light 1st level (at will): detect magic 2nd level (at will): misty step 3rd level (3 slots): counterspell 4th level (4 slots): alarm,* magic missile, shield* 7th level (1 slot): symbol,* teleport *Abjuration spell of 1st level or higher', SP),
       ('Level 13 caster, Intelligence (save DC 16, +8 to hit).\nCantrips: mending, light\nLevel 1 (at will): detect magic\nLevel 2 (at will): misty step\nLevel 3 (3 slots): counterspell\nLevel 4 (4 slots): alarm*, magic missile, shield*\nLevel 7 (1 slot): symbol*, teleport\n*: Abjuration spell of 1st level or higher', []))

    # the first book: read, drafted, one sheet
    (TMP / 'books').mkdir(exist_ok=True); common.save(TMP / 'books' / 'more-books.json', [{'id': 'harbor', 'name': 'Harbor Beasts', 'kind': 'options', 'match': 'harbor beasts'}, {'id': 'tides', 'name': 'More Harbor Life', 'kind': 'monsters', 'match': 'more harbor life'}])
    pdf('Harbor Beasts', [(KNIGHT, [('b', FILL * 3)]), (WISP, [('b', FILL * 3)]), (RULES, [('b', FILL * 3)])]); pdf('Nobody Knows This One', []); out = []; rows = sheet.intake(out.append); b = common.book('harbor'); d = TMP / 'books' / 'read' / 'harbor'; C = common.load(d / 'creatures.json')['creatures']; T = common.load(d / 'things.json')
    ok('a new book is read and planned', ([r[1]['id'] for r in rows], 'Nobody Knows This One.pdf' in out[-1]), (['harbor'], True)); ok('creatures', [c['name'] for c in C], ['Kelp Knight', 'Quay Wisp']); k, w = C
    ok('all the fields', {f: k[f] for f in ('size', 'type', 'alignment', 'ac', 'hp', 'hpRoll', 'speed', 'abilities', 'saves', 'skills', 'resist', 'condImmune', 'senses', 'passive', 'languages', 'crLabel', 'xp', 'pb', 'page')},
       {'size': 'Medium', 'type': 'plant', 'alignment': 'neutral', 'ac': ['15'], 'hp': 39, 'hpRoll': '6d8+12', 'speed': {'walk': '30 ft.', 'swim': '40 ft.'}, 'abilities': [16, 12, 14, 9, 13, 8], 'saves': {'CON': 4}, 'skills': {'Perception': 3}, 'resist': ['cold', 'fire'], 'condImmune': ['charmed', 'poisoned'], 'senses': ['darkvision 60 ft.'], 'passive': 13, 'languages': 'Aquan', 'crLabel': '2', 'xp': 450, 'pb': 2, 'page': 2})
    ok('the attacks write themselves', [(e['name'], e['desc']) for e in k['actions']], [('Multiattack', 'Two attacks: one with frond, one with shell.'), ('Frond', 'Melee attack, +5 to hit, reach 10 ft. 10 (2d6+3) slashing damage. Grapples it (escape DC 13).'), ('Shell', 'Melee attack, +5 to hit, reach 5 ft. 7 (1d8+3) bludgeoning damage. DC 13 Strength save or prone.')])
    ok('hover, spell attack', (w['speed'], w['actions'][0]['desc']), ({'walk': '0 ft.', 'fly': '30 ft.', 'hover': True}, 'Ranged spell attack, +5 to hit, range 30 ft. 6 (1d6+3) lightning damage.')); ok('the planted mistake is seen, and only that', (k['look'], w['look']), ([], ['passive Perception 14, the sums say 11']))
    ok('item', {f: T['items'][0].get(f) for f in ('name', 'kind', 'rarity', 'attune', 'page', 'have')}, {'name': 'Net of Quiet Water', 'kind': 'wondrous item', 'rarity': 'rare', 'attune': 'by a sailor', 'page': 4, 'have': ''}); s = T['spells'][0]
    ok('spell', {f: s.get(f) for f in ('name', 'l', 's', 't', 'r', 'comp', 'mat', 'd', 'conc', 'rit')}, {'name': 'Harbor Lantern', 'l': 2, 's': 'Evocation', 't': '1 action', 'r': '60 ft.', 'comp': 'V, S, M', 'mat': 'a drop of lamp oil', 'd': 'Up to 10 minutes', 'conc': True, 'rit': True}); ok('feat', [(f['name'], f['need']) for f in T['feats']], [('Rope Dancer', 'Dexterity 13 or higher')])
    S = common.load(d / 'creatures.json')['words']; ok('a trait two creatures share is asked once', sorted((g['name'], len(g['of'])) for g in S), [('Drowsy Hum', 2), ('Lamp Hunger', 1)]); at = {g['name']: g['id'] for g in S} | {o['name']: o['id'] for l in T.values() for o in l}

    # what's written is checked before it's taken
    def answer(t): f = TMP / 'answer.txt'; f.write_text(t, encoding='utf8'); return sheet.answers(b, f.read_text(encoding='utf8'), lambda *a: None)
    no = answer(f'{at["Drowsy Hum"]}: End your turn within 10 ft.: DC 13 Wisdom save or forget the last 6 words you said.\n{at["Lamp Hunger"]}: Whenever a flame within 15 feet of the wisp goes out it heals 1d6 and turns blue until dawn.\nwzzzzz: nothing\n')
    ok('a wrong number, a copied sentence and an unknown id come back', (len(no), 'DC 12' in no[0] and 'DC 13' in no[0], 'word for word' in no[1], 'no such id' in no[2]), (3, True, True, True))
    try: sheet.done(b); ok('done before it is done', True, False)
    except SystemExit as e: ok('it says what is missing', '1 creatures to look at, 2 wordings to write, 3 items' in str(e))
    no = answer(f'''{at["Drowsy Hum"]}: Hums in its sleep. End your turn within 10 ft.: DC 12 Wisdom save or forget the last 6 words you said.
{at["Lamp Hunger"]}: A flame dying within 15 ft. heals it 1d6 (3) and turns it blue until dawn.
{at["Net of Quiet Water"]}: Calms waves in 60 ft. around you.
Action: throw it; DC 15 Dexterity save or restrained for 1 minute.
{at["Harbor Lantern"]}: A lamp hangs where you put it. Enemies starting a turn within 10 ft. take 2d6 radiant damage. Higher levels: +1d6 per level above 2.
{at["Rope Dancer"]}: Rigging doesn't slow you, and you roll Acrobatics for balance with advantage.
{w["slug"]}: passive 11; ok''')
    ok('all taken', no, []); w = common.load(d / 'creatures.json')['creatures'][1]; ok('the second creature has the same words with its own numbers', (w['traits'][0]['desc'], w['passive']), ('Hums in its sleep. End your turn within 5 ft.: DC 10 Wisdom save or forget the last 3 words you said.', 11))
    try: sheet.done(b, lambda *a: None); ok('done with pages not accounted for', True, False)
    except SystemExit as e: ok('it asks where every page went', 'coverage.json' in str(e))
    common.save(d / 'coverage.json', {str(p['printed']): 'creatures and items' for p in common.load(d / 'book.json')['pages'] if p.get('printed')})
    try: sheet.done(b, lambda *a: None); ok('done without the player options and rules', True, False)
    except SystemExit as e: ok('it asks for the player options and rules', 'player options' in str(e))
    common.save(d / 'added.json', {'options': 'done', 'pack': {'subclasses': [{'cls': 'rogue', 'name': 'Rope Walker', 'blurb': 'A made-up one.', 'features': [{'l': 3, 'n': 'Rigging', 'd': 'Own words.'}]}], 'rules': [{'name': 'Tides', 'kind': 'rule', 'd': 'Made up.', 'p': 2}]}, 'tables': [{'n': 'Pier Encounters', 'kind': 'encounter', 'dice': 'd6', 'd': '| d6 | What |\n|---|---|\n| 1-3 | gulls |\n| 4-6 | a crab |', 'page': 2}]})
    P = common.load(sheet.done(b, lambda *a: None))['pack']; ok('they go with the book', ([s['name'] for s in P['subclasses']], [r['name'] for r in P['rules']]), (['Rope Walker'], ['Tides']))
    ok('and the tables, with the book', [(x['n'], x['book']) for x in common.load(sheet.MADE / 'harbor.json')['tables']], [('Pier Encounters', 'Harbor Beasts')])
    B = common.load(sheet.done(b, lambda *a: None)); ok('the finished book', (len(B['monsters']), [i['name'] for i in B['items']], [(x['n'], x['d'], x['desc'][:18], x['up']) for x in B['spells']], [f['name'] for f in B['feats']], 'look' in B['monsters'][0]), (2, ['Net of Quiet Water'], [('Harbor Lantern', 'Up to 10 minutes', 'A lamp hangs where', '+1d6 per level above 2.')], ['Rope Dancer'], False))

    # a campaign's own creatures come from the same draft
    D = TMP / 'campaigns' / 'pier'; common.save(D / 'monsters.json', {'monsters': [{'slug': 'x-kelp-knight', 'name': 'Kelp Knight', 'page': 2, 'ac': 0, 'note': 'TO WRITE: all'}]}); ok('a campaign takes them over', sheet.fill(D, b, 'TO WRITE', None), 0); q = common.load(D / 'monsters.json')['monsters'][0]
    ok('in its own form', (q['ac'], q['hpf'], q['speed'], q['saves'], q['senses'], q['note'], [x['n'] for x in q['actions']], q['traits'][0]['d'][:18]), (15, '6d8+12', '30 ft., swim 40 ft.', 'CON +4', 'darkvision 60 ft., passive Perception 13', '', ['Multiattack', 'Frond', 'Shell'], 'Hums in its sleep.'))

    # the second book has the same trait on another creature, and a creature of the free rules
    CRAB = creature('Bell Crab', 'Large beast, unaligned', '16 (natural armor)', '52 (7d10 + 14)', '20 ft.', [17, 10, 14, 2, 11, 5], ['Senses passive Perception 10', 'Languages -', 'Challenge 3 (700 XP)'], ['**Drowsy Hum.** ' + HUM.format('crab', 20, 14, 9), '**Amphibious.** The crab can breathe air and water.', '**ACTIONS**', '**Claw.** <i>Melee Weapon Attack:</i> +5 to hit, reach 5 ft., one target. <i>Hit:</i> 14 (2d10 + 3) piercing damage.'])
    sheet.learn(None, lambda *a: None); pdf('More Harbor Life', [(CRAB, [('b', FILL * 3)])]); sheet.intake(lambda *a: None); c = common.load(TMP / 'books' / 'read' / 'tides' / 'creatures.json'); ok('the second book writes itself', (c['words'], c['creatures'][0]['look'], c['creatures'][0]['traits'][0]['desc'], c['creatures'][0]['traits'][1]['via']), ([], [], 'Hums in its sleep. End your turn within 20 ft.: DC 14 Wisdom save or forget the last 9 words you said.', 'free'))
    common.save(TMP / 'books' / 'read' / 'tides' / 'added.json', {'options': 'done'})
    common.save(TMP / 'books' / 'read' / 'tides' / 'coverage.json', {str(p['printed']): 'the crab' for p in common.load(TMP / 'books' / 'read' / 'tides' / 'book.json')['pages'] if p.get('printed')})
    common.creatures.cache_clear(); ok('and is done at once', len(common.load(sheet.done(common.book('tides'), lambda *a: None))['monsters']), 1)
finally: shutil.rmtree(TMP, ignore_errors=True)
print('\n'.join(bad) if bad else 'ok: creature and rule books by script'); sys.exit(bool(bad))
