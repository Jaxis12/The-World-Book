"""python tests/test_layout_of_books.py   A made-up adventure becomes a campaign: places with who and what is in them, people, items, what leads where, and never too much side by side."""
import json, os, shutil, sys, tempfile
from collections import Counter
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; TMP = Path(tempfile.mkdtemp(prefix='wblayout')); os.environ['WORLDBOOK_PRIVATE'] = str(TMP); sys.path.insert(0, str(ROOT / 'tools' / 'books')); sys.stdout.reconfigure(encoding='utf8')
import common, facts, make, reader
bad = []
def ok(what, got, want=True):
    if got != want: bad.append(f'{what}: {got!r}, not {want!r}')

FILL = 'The lamps burn low and nobody has swept here for a week. '
rooms = lambda letter, a, z, first: '\n'.join(f'## {letter}{i}. {first} Room {i}\n{FILL}' + ('Two **skeletons** wait here. ' if i % 3 == 0 else '') for i in range(a, z + 1))
PAGES = {
 5: '# Introduction\nA mill has stopped and the town goes hungry.\n' + FILL,
 6: '# Chapter 1: Millbrook\nMillbrook is a small town.\n## The Copper Kettle\nThis inn is run by **Tilda Marrow** (NG female human **commoner**). Tilda Marrow wants her brother back and pays 40 gp for news. Old Fenwick says little. The boy trusts Old Fenwick, and Old Fenwick knows the mill.\n## Treasure\nNothing here.\n## Mill Road\nThree **wolves** follow the party. A successful DC 12 Wisdom (Perception) check hears them.\n## Mayor’s Hall\nThe door is locked. Mayor Brand Osk (LE male dwarf **spy**) wants the party gone.',
 8: '# Chapter 2: Under the Mill\n## The Cellars\n' + rooms('A', 1, 7, 'Cellar').replace('Cellar Room 2\n', 'Cellar Room 2\nA secret door leads to area A5. Stairs lead down to area B1. '),
 9: '## The Deep Cave\n' + rooms('B', 1, 8, 'Cave').replace('Cave Room 8\n', 'Cave Room 8\nOne **mill wraith** guards a chest with 300 gp, a Cloak of Protection and the Grinding Stone. '),
 10: '# Appendix A: Items and Creatures\n## Grinding Stone\n*Wondrous item, rare (requires attunement)*\nIt turns by itself.\n## Mill Wraith\nMedium undead, neutral evil\nArmor Class 13\nHit Points 45 (6d8 + 18)\nSpeed 0 ft., fly 60 ft.\nSTR 6 (-2) DEX 16 (+3) CON 16 (+3) INT 12 (+1) WIS 14 (+2) CHA 15 (+2)\nSenses darkvision 60 ft., passive Perception 12\nLanguages Common\nChallenge 3 (700 XP)\n**Cold Touch.** It hurts.'}
try:
    b = {'id': 'mill', 'name': 'The Silent Mill', 'kind': 'campaign', 'match': 'silent mill'}; common.save(TMP / 'books' / 'more-books.json', [b]); d = common.READ / 'mill'; P = []
    for i, (n, t) in enumerate(PAGES.items()): common.save(d / 'pages' / f'p{n:03d}.txt', t); P.append({'name': f'p{n:03d}', 'pdf': i + 1, 'half': '', 'printed': n, 'cand': [n], 'how': 'text', 'words': len(t.split()), 'score': 1, 'flag': ''})
    common.save(d / 'book.json', {'pages': P, 'toc': [], 'missing': []})
    bk = reader.Book(b); F = facts.gather(bk); at = {x['name']: x for x in F['places']}
    ok('places without a number come from the headings, and "Treasure" is none', [x['name'] for x in F['places'] if x['chapter'].startswith('Chapter 1')], ['The Copper Kettle', 'Mill Road', 'Mayor’s Hall'])
    ok('foes are in their own room, not the page', [(x['name'], [(q['n'], q['name']) for q in x['foes']]) for x in F['places'] if x['foes'] and x['chapter'].startswith('Chapter 2')], [('Cellar Room 3', [(2, 'skeleton')]), ('Cellar Room 6', [(2, 'skeleton')]), ('Cave Room 3', [(2, 'skeleton')]), ('Cave Room 6', [(2, 'skeleton')]), ('Cave Room 8', [(1, 'mill wraith')])])
    ok('what leads where', [F['places'][j]['name'] for j in at['Cellar Room 2']['to']], ['Cellar Room 5', 'Cave Room 1']); ok('what to look for', at['Cellar Room 2']['look'], ['a secret door', 'a way down or up']); ok('money', at['Cave Room 8']['money'], ['300 gp']); ok('checks', at['Mill Road']['checks'], ['DC 12 Wisdom (Perception) check'])
    ok('people for sure, with where and their stat block', [(p['name'], p['align'], p['stats'], F['places'][p['place']]['name']) for p in F['people'] if p['sure']], [('Tilda Marrow', 'NG', 'Commoner', 'The Copper Kettle'), ('Mayor Brand Osk', 'LE', 'Spy', 'Mayor’s Hall')]); ok('people to look at', [p['name'] for p in F['people'] if not p['sure']], ['Old Fenwick'])
    ok('an item only this book has', [(i['name'], i['own']['rarity'], i['own']['attune']) for i in F['items'] if 'own' in i], [('Grinding Stone', 'rare', True)]); t = (d / 'contents.md').read_text(encoding='utf8'); ok('everything is on one sheet', all(x in t for x in ('A3 Cellar Room 3 (page 8); foes: 2 skeleton', 'Tilda Marrow (NG, female human commoner)', 'mill wraith: 1 in all, pages 9, only in this book', 'Cloak of Protection, pages 9, in Cave Room 8')), True)

    say = sys.stdout; sys.stdout = open(os.devnull, 'w', encoding='utf8'); make.new_campaign('mill', b, levels=[1, 3]); n, _ = make.compare('mill', b); sys.stdout = say
    C = common.campaign('mill'); B = {x['id']: x for x in C['bubbles']}; N = {x['name']: x for x in C['bubbles']}; up = lambda x: B[N[x]['up']]['name'] if N[x]['up'] else ''
    ok('people are where they’re met', (up('Tilda Marrow'), N['Tilda Marrow']['type'], '**Stats:** Commoner' in N['Tilda Marrow']['secret']), ('The Copper Kettle', 'person', True)); ok('a wing is one bubble', (up('Cellar Room 3'), up('Cave Room 8'), up('The Deep Cave')), ('The Cellars', 'The Deep Cave', 'Chapter 2: Under the Mill'))
    ok('empty rooms are a line in the wing', 'Cellar Room 4' not in N and '- A4 Cellar Room 4 (page 8)' in N['The Cellars']['secret']); ok('but not their secret doors', '- A2 Cellar Room 2 (page 8): a secret door, a way down or up; to Cellar Room 5, Cave Room 1' in N['The Cellars']['secret']); ok('facts are filled in', all(x in N['Cave Room 8']['secret'] for x in ('**Treasure:** 300 gp', '**Items:** Cloak of Protection, Grinding Stone')) or N['Cave Room 8']['secret'])
    ok('items know where they are', {i['name']: ([B[w]['name'] for w in i['where']], i['d'] != make.TODO) for i in C['items']}, {'Cloak of Protection': (['Cave Room 8'], True), 'Grinding Stone': (['Cave Room 8'], False)})
    ok('a connection between the wings', [(B[s['a']]['name'], B[s['b']]['name']) for s in C['strings']], [('The Cellars', 'The Deep Cave')]); ok('the front board', [p['title'] for p in C['pins']], ['The story in short', 'How to run it', 'Levels and milestones', 'Session 0', 'Who’s who', 'Chapter 1: Millbrook: checklist', 'Chapter 2: Under the Mill: checklist'])
    ok('the comparison finds nothing but what is to be written', {k for k, v in n.items() if v}, {'Still to write'})

    # a big one: 40 busy rooms without wings, 12 chapters, 20 people in one inn. Nothing gets lost and nothing gets crowded
    big = {i: f'# Chapter {i}: Part {i}\n' + ''.join(f'## Spot {i}-{j} Yard\n{FILL}A DC 1{j} Strength check opens it.\n' for j in 'ab') for i in range(1, 12)}; NAMES = 'Ada Berta Cora Dora Edda Fina Gita Hanna Ilse Jola Karla Lotte Mina Nora Olga Paula Rosa Sina Tina Ulla'.split()
    big[12] = '# Chapter 12: The Long Hall\n' + ''.join(f'## {j}. Hall Number {chr(64 + j) if j < 27 else "Z" + chr(38 + j)}\nTwo **skeletons** stand here.\n' for j in range(1, 41)) + '## 41. Full Inn\n' + ' '.join(f'{x} Stone (N female human **commoner**) sits here.' for x in NAMES)
    d = common.READ / 'big'; b = {**b, 'id': 'big', 'name': 'Big'}; P = []
    for i, (q, t) in enumerate(big.items()): common.save(d / 'pages' / f'p{q:03d}.txt', t); P.append({'name': f'p{q:03d}', 'pdf': i + 1, 'half': '', 'printed': q, 'cand': [q], 'how': 'text', 'words': len(t.split()), 'score': 1, 'flag': ''})
    common.save(d / 'book.json', {'pages': P, 'toc': [], 'missing': []}); facts.gather(reader.Book(b)); sys.stdout = open(os.devnull, 'w', encoding='utf8'); make.new_campaign('big', b); sys.stdout = say; C = common.campaign('big'); B = {x['id']: x for x in C['bubbles']}
    kids = Counter(x['up'] for x in C['bubbles']); ok('at most 9 at the front and 14 in one', (kids[''] <= 9, max(v for k, v in kids.items() if k) <= 14), (True, True)); ok('nothing got lost', (sum(x['type'] == 'person' for x in C['bubbles']), sum(len(x['fights']) for x in C['bubbles'])), (20, 40)); ok('ids are there once', len(B), len(C['bubbles'])); ok('everything hangs somewhere', all(not x['up'] or x['up'] in B for x in C['bubbles']))
    names = {x['name'].lower() for x in C['bubbles']}; import re; ok('every link leads to a bubble', [m for x in C['bubbles'] for m in re.findall(r'\[\[([^\]]+)\]\]', x['secret']) if m.lower() not in names], [])
finally: shutil.copytree(TMP, os.environ['KEEP'], dirs_exist_ok=True) if os.environ.get('KEEP') else None; shutil.rmtree(TMP, ignore_errors=True)
print('\n'.join('BAD ' + x for x in bad) or 'ok: a made-up adventure laid out as a campaign'); sys.exit(bool(bad))
