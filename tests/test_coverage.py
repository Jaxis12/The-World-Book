"""The coverage list (tools/books/coverage.py): counting, page numbers, and that hand-written notes stay. No book needed."""
import sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent / 'tools' / 'books'))
import coverage as C

assert C.runs([5, 3, 4, 9, 3]) == [(3, 5), (9, 9)] and C.runs([]) == []
pack = {'rules': [{'name': 'Falling down', 'page': 4, 'parts': [{'name': 'Hard ground', 'page': 5}]}, {'name': 'No page'}, {'name': 'Odd', 'page': '7'}, {'name': 'Odd too', 'page': True}]}
assert list(C.entries(pack)) == [(4, 'Falling down'), (5, 'Hard ground')]
texts = ['cover', 'inside', 'Falling down hurts', 'Hard ground hurts more']      # the PDF's third page is printed as page 1
assert C.numbering(texts, ['', '', '', ''], [(1, 'Falling down'), (2, 'Hard ground')]) == [-1, 0, 1, 2]
assert C.numbering(texts, ['A', 'B', '1', '2'], [(1, 'Falling down')]) == [None, None, 1, 2], 'the labels in the PDF come first'
with tempfile.TemporaryDirectory() as t:
    C.ROOT = Path(t); C.BOOKS = C.ROOT / 'personal' / 'books'; C.DROP = C.ROOT / 'drop'; home = C.BOOKS / 'toy'; (home / 'pack').mkdir(parents=True); (C.DROP / 'Toy').mkdir(parents=True)
    (home / 'pack' / 'toy-core.pack.json').write_text('{"book": {"id": "core", "name": "Toy Core"}, "rules": [{"name": "Falling", "page": 1}]}', encoding='utf8'); (home / 'books.json').write_text('{"folder": "Toy"}', encoding='utf8')
    (C.DROP / 'Toy' / 'Second book.pdf').write_bytes(b'x'); C.write('toy'); out = home / 'COVERAGE.md'; s = out.read_text(encoding='utf8'); assert '**Not in yet:** Second book.pdf' in s and '| Toy Core |' in s
    out.write_text(s + '- The index: not needed.\n', encoding='utf8'); C.write('toy'); assert out.read_text(encoding='utf8').count('- The index: not needed.') == 1, 'the notes stay, once'
print('ok: the coverage list')
