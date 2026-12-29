"""One coverage list per World Book: what's in its books, and what became of it.

    python tools/books/coverage.py                 every World Book
    python tools/books/coverage.py cyberpunkred    one of them

Writes personal/books/<id>/COVERAGE.md (private) and changes nothing else. Everything under "## Notes" in that file is yours and stays.
personal/books/<id>/books.json, optional: {"folder": "its folder in D:/World Book Books", "books": {"<book id in the packs>": "<its PDF>"}}.
Without it a PDF belongs to the pack book with the same name (core.pdf, core). It counts; whether the words are right is for a reader to say.
"""
import hashlib, json, re, sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from common import pdf_library, ROOT

BOOKS, DROP = ROOT / 'personal' / 'books', Path('D:/World Book Books')
NOTES = '## Notes\n\nWhat still has to come in, which older versions sit under which newer ones, and what was checked. This part is written by hand and stays.\n'
load = lambda p: json.loads(p.read_text(encoding='utf-8-sig'))
def one_line(s): return re.sub(r'\s+', ' ', str(s)).replace('|', '/').strip()
def plain(s): return re.sub(r'[^a-z0-9]+', '', str(s).lower())


def runs(pages):
    """[3, 4, 5, 9] as [(3, 5), (9, 9)]."""
    out = []
    for p in sorted(set(pages)):
        if out and p == out[-1][1] + 1: out[-1] = (out[-1][0], p)
        else: out.append((p, p))
    return out


def entries(pack):
    """(page, name) of everything in a pack that says its page, at any depth."""
    if isinstance(pack, dict):
        if isinstance(pack.get('page'), int) and not isinstance(pack['page'], bool): yield pack['page'], str(pack.get('name') or pack.get('title') or '')
        for v in pack.values(): yield from entries(v)
    elif isinstance(pack, list):
        for v in pack: yield from entries(v)


def numbering(texts, labels, found):
    """The printed number of every PDF page. Tries the PDF's own page labels and small shifts, and takes what puts most entries on a page that names them."""
    ways = [[int(l) if str(l).isdigit() else None for l in labels]] + [[i + 1 - k for i in range(len(texts))] for k in range(-3, 9)]
    flat = [plain(t) for t in texts]; names = [(p, plain(n)) for p, n in found if len(plain(n)) > 4]
    def score(way):
        at = {}
        for i, p in enumerate(way):
            if p is not None: at.setdefault(p, i)
        return sum(1 for p, n in names if p in at and n in flat[at[p]])
    return max(ways, key=score)


def digest(path): return hashlib.sha1(path.read_bytes()).hexdigest()


def read_pdf(path):
    doc = pdf_library().open(str(path)); return [p.get_text() for p in doc], [p.get_label() for p in doc]


def dropped(folder, have):
    """The books in the owner's folder, and whether a copy is here: compared by content, the copies have other names."""
    at = DROP / folder if folder else None
    if not at or not at.is_dir(): return None
    sizes = {}
    for p in have: sizes.setdefault(p.stat().st_size, []).append(p)
    out = []
    for p in sorted(at.rglob('*.pdf')):
        same = [q for q in sizes.get(p.stat().st_size, []) if digest(q) == digest(p)]; out.append((p.name, same[0] if same else None))
    return out


def dnd(home):
    """D&D keeps a note for every page while a book is read (book.py): those are counted and put together here."""
    rows, detail, known = [], [], {}
    for d in sorted((home / 'books' / 'read').iterdir()):
        if not (d / 'book.json').exists(): continue
        b = load(d / 'book.json'); known[b.get('file')] = b['name']; pages = [str(p['printed']) for p in b.get('pages', []) if p.get('printed')]
        if not (d / 'coverage.json').exists(): rows.append(f"| {b['name']} | {len(pages)} | none | It has no page-by-page notes. |"); continue
        cov = load(d / 'coverage.json'); left = [p for p in pages if p not in cov]
        rows.append(f"| {b['name']} | {len(pages)} | {len(pages) - len(left)} | {'Every page has a note.' if not left else 'No note: ' + ', '.join(left[:40])} |")
        out = [(k, one_line(v)) for k, v in cov.items() if re.search(r'left out|not (?:brought|taken|added|used)|skipp|not in the World Book', str(v), re.I)]
        if out: detail += [f"\n### {b['name']}", *(f'- p. {k}: {v[:300]}' for k, v in out)]
    return known, ['| Book | Numbered pages | With a note | |', '|---|---|---|---|', *rows, '', 'The note for each page is in `books/read/<book>/coverage.json`.', *(['', '## To look at again: the notes say something was skipped', *detail] if detail else [])]


def packs_of(home, gid):
    found = {}
    for p in [*sorted((home / 'pack').glob('*.pack.json')), *sorted((ROOT / 'personal').glob(f'{gid}-*.pack.json'))]:
        d = load(p); b = d.get('book') if isinstance(d, dict) else None
        if isinstance(d, dict) and 'tutorial' in p.name: continue
        if not isinstance(b, dict) or b.get('art') or b.get('id') == 'art': continue
        x = found.setdefault(b['id'], {'name': b.get('name', b['id']), 'own': 'community' in b, 'kinds': Counter(), 'at': set()})
        for k, v in d.items():
            if isinstance(v, list) and k != 'art': x['kinds'][k] += len(v)
        x['at'] |= set(entries({k: v for k, v in d.items() if k != 'art'}))
    return found


def game(home, gid, conf):
    packs, files = packs_of(home, gid), {p.stem: p for p in home.glob('*.pdf')}; named = {k: home / v for k, v in conf.get('books', {}).items()}
    head, detail, used = ['| Book | Pages | Entries | Pages an entry starts on | |', '|---|---|---|---|---|'], [], {}
    for bid, b in packs.items():
        pdf = named.get(bid) or files.get(bid); n = sum(b['kinds'].values()); kinds = ', '.join(f'{v} {k}' for k, v in b['kinds'].most_common())
        if not pdf or not pdf.exists(): head.append(f"| {b['name']} | | {n} | | {'Not a printed book.' if b['own'] else 'No PDF with page numbers here.'} |"); detail += [f"\n### {b['name']}", f'In the World Book: {kinds or "pictures only"}.']; continue
        used[pdf] = b['name']; texts, labels = read_pdf(pdf); way = numbering(texts, labels, b['at']); on = {p for p, _ in b['at']}
        say = {p: one_line(t)[:70] for p, t in zip(way, texts) if p is not None and len(t.strip()) > 200}; bare = [p for p in say if p not in on]; empty = sum(len(t.strip()) <= 200 for t in texts); scan = empty * 2 > len(texts)      # pictures of pages: there's no text to compare with
        head.append(f"| {b['name']} | {len(texts)} | {n} | {'' if scan else len(on & set(way))} | {'Scanned: can’t be counted, compare it by eye.' if scan else f'{len(bare)} pages to check'} |")
        detail += [f"\n### {b['name']}", f'In the World Book: {kinds}.', f'{empty} pages have no text to speak of (pictures, or a scan).' if empty else '',
                   'It names these pages: ' + (', '.join(str(a) if a == z else f'{a} to {z}' for a, z in runs(on)) or 'none') + '.' if scan else
                   'Pages with text where no entry starts. Most go on from the page before; look at the long runs first:' if bare else 'An entry starts on every page with text.',
                   *(() if scan else (f"- p. {a}{f' to {z}' if z > a else ''}: {say[a]}" for a, z in runs(bare)))]
    for p in files.values():
        if p not in used and not any(digest(p) == digest(q) for q in used if q.stat().st_size == p.stat().st_size): head.append(f'| {one_line(p.stem)} | | | | Copied, with no pack of its own. |')
    return {p.name: n for p, n in used.items()}, [*head, '', '## Book by book', *[x for x in detail if x]]


def write(gid):
    home = BOOKS / gid
    if not home.is_dir(): raise SystemExit(f'There is no {home}')
    conf = load(home / 'books.json') if (home / 'books.json').exists() else {}
    names, body = dnd(home) if gid == 'dnd' else game(home, gid, conf); have = list((home / 'books').glob('*.pdf')) if gid == 'dnd' else list(home.glob('*.pdf')); got = dropped(conf.get('folder'), have)
    folder = ['## The owner’s folder', '']
    if got is None: folder.append('No folder on the drive (or the drive isn’t connected).')
    else: folder += [f"- {'**Not in yet:** ' if not q else ''}{one_line(n)}{'' if not q else ': ' + (names[q.name] if q.name in names else 'copied, not itemized')}" for n, q in got]
    out = home / 'COVERAGE.md'; old = out.read_text(encoding='utf-8').replace('\r\n', '\n') if out.exists() else ''; notes = old[old.index('## Notes'):] if '## Notes' in old else NOTES
    out.write_text('\n'.join([f'# Coverage: {gid}', '', 'Counted by `python tools/books/coverage.py`. "To check" means that nothing in the packs names that page, not that something is missing.', '', *folder, '', '## The books', '', *body, '', notes]), encoding='utf-8')
    late = [n for n, q in got or [] if not q]; print(f'{gid}: {out.relative_to(ROOT)}, {len(names)} books in' + (f', {len(late)} not in yet' if late else ''))


if __name__ == '__main__':
    games = sys.argv[1:] or sorted(p.name for p in BOOKS.iterdir() if p.is_dir() and ((p / 'pack').is_dir() or p.name == 'dnd'))
    with ProcessPoolExecutor(min(3, len(games))) as pool: list(pool.map(write, games))
