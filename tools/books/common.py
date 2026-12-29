# What the book tools share: where things are, the shelf of known books, and the names the World Book already has.
import json, os, re, sys, threading, time
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PRIVATE = Path(os.environ.get('WORLDBOOK_PRIVATE') or ROOT / 'personal' / 'books' / 'dnd')      # D&D's own folder, never in the repo; the tests point it somewhere else
SHARED = Path(os.environ.get('WORLDBOOK_PRIVATE') or ROOT / 'personal')      # what every game uses: the backups of the online database, load_pack.mjs
PDFS, READ, LISTS = PRIVATE / 'books', PRIVATE / 'books' / 'read', PRIVATE / 'books' / 'checklists'
CAMPAIGNS, TEMPLATES, DM = PRIVATE / 'campaigns', PRIVATE / 'templates', PRIVATE / 'dm'
WORLD = ROOT / 'docs' / 'worlds' / 'dnd'


def pdf_library():
    try: import pymupdf
    except ImportError:
        sys.path.insert(0, str(ROOT / 'personal' / 'lib'))
        try: import pymupdf
        except ImportError: raise SystemExit('This needs PyMuPDF: python -m pip install pymupdf')
    pymupdf.TOOLS.mupdf_display_errors(False)
    return pymupdf


def load(path, other=None):
    p = Path(path)
    if not p.exists():
        if other is None: raise SystemExit(f'There is no {p}')
        return other
    return json.loads(p.read_text(encoding='utf8'))


def save(path, data, indent=1):
    p = Path(path); p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_name(f'{p.name}.{os.getpid()}.{threading.get_ident()}.tmp')      # whole or not at all: another program may be reading it
    tmp.write_bytes((data if isinstance(data, str) else json.dumps(data, ensure_ascii=False, indent=indent) + '\n').encode('utf8'))
    for i in range(50):
        try: os.replace(tmp, p); return p
        except PermissionError: time.sleep(.1)
    os.replace(tmp, p); return p


class held:
    """One program at a time: `with held(path):`. Waits for the others (a lock older than 10 minutes was left behind and is taken over)."""
    def __init__(s, path): s.f = Path(str(path) + '.lock')
    def __enter__(s):
        while True:
            try: os.close(os.open(s.f, os.O_CREAT | os.O_EXCL | os.O_WRONLY)); return s
            except FileExistsError:
                try:
                    if time.time() - s.f.stat().st_mtime > 600: s.f.unlink()
                except OSError: pass
                time.sleep(.2)
    def __exit__(s, *a):
        try: s.f.unlink()
        except OSError: pass


@lru_cache(None)
def shelf():
    """The known books; a line in personal/books/dnd/books/more-books.json with the same id takes the place of the one in shelf.json."""
    more = load(PDFS / 'more-books.json', []); ids = {b['id'] for b in more}
    return [b for b in load(Path(__file__).with_name('shelf.json'))['books'] if b['id'] not in ids] + more


def book(key):
    """A book by its id, its name, or a part of the name."""
    k = str(key).lower()
    for b in shelf():
        if k in (b['id'], b['name'].lower()): return b
    hit = [b for b in shelf() if re.search(b['match'], k, re.I)]
    if hit: return hit[0]
    raise SystemExit(f'No book called "{key}". Known: {", ".join(b["id"] for b in shelf())}. Add new ones to tools/books/shelf.json (or personal/books/dnd/books/more-books.json).')


def books_in(text): return [b for b in shelf() if re.search(b['match'], str(text or ''), re.I)]


def pdf_of(b):
    """The owner's PDF of a book, or None. A chat upload or a download may call it anything, so the name only has to match."""
    for f in sorted(PDFS.glob('*.pdf')):
        name = re.sub(r'[_\-.]+', ' ', f.stem)
        if re.search(b['match'], name, re.I) or re.sub(r'\W', '', name.lower()) == b['id']: return f
    return None


def plain(t): return re.sub(r'[^a-z0-9]+', ' ', str(t or '').lower().replace("'", '').replace('’', '')).strip()


def slugify(t): return plain(t).replace(' ', '-')


@lru_cache(None)
def creatures():
    """Every creature we have: {plain name: {slug, name, ac, hp, cr, book, page}}. The 2014 one wins, for that's what the adventures were written with."""
    out = {}
    def put(c, src):
        ac = c.get('ac'); ac = ac[0] if isinstance(ac, list) and ac else ac; m = re.search(r'\d+', str(ac or ''))
        hp = c.get('hp'); hp = hp.get('average') if isinstance(hp, dict) else hp
        out[plain(re.sub(r' \(2014\)$', '', c['name']))] = {'slug': c['slug'], 'name': c['name'], 'ac': int(m[0]) if m else None, 'hp': hp, 'cr': str(c.get('crLabel') or c.get('cr') or ''), 'abilities': c.get('abilities'), 'book': c.get('book') or src, 'page': c.get('page')}
    site = load(WORLD / 'monsters' / 'creatures.json')['creatures']
    for c in sorted(site, key=lambda c: c.get('srd') == '5.1'): put(c, 'SRD ' + str(c.get('srd')))
    for f in [*sorted(DM.glob('book-*.json')), DM / 'monsters.json']:
        for c in load(f, {}).get('monsters', []): put(c, '')
    return out


@lru_cache(None)
def items():
    """Every item we have: {plain name: (name, book)}."""
    out = {'potion of healing': ('Potion of Healing', 'SRD 5.2')}
    def walk(v):
        if isinstance(v, list): [walk(x) for x in v]
        elif isinstance(v, dict):
            if isinstance(v.get('name'), str) and ('rarity' in v or 'attune' in v): out.setdefault(plain(v['name']), (v['name'], v.get('book') or ''))
            [walk(x) for x in v.values()]
    for i in load(WORLD / 'rules' / 'lookup.json')['items']: out[plain(i['n'])] = (i['n'], 'SRD 5.2')
    for f in ('items-library.pack.json', 'dm/items.json'): walk(load(PRIVATE / f, {}))
    return out


@lru_cache(None)
def words():
    """Words that are real: everything our own texts use. Shows how well a scan was read."""
    out = set()
    for f in [WORLD / 'monsters/creatures.json', WORLD / 'spells/spells.json', WORLD / 'characters/players.json', WORLD / 'rules/lookup.json', *(ROOT / 'docs/worlds/dnd/blocks').glob('*.txt'), *CAMPAIGNS.glob('*/[0-9]*.json')]:
        if f.exists(): out.update(re.findall(r'[a-z]{2,}', f.read_text(encoding='utf8').lower().replace('’', "'")))
    return out


def known(w):
    w = w.lower(); W = words()
    return w in W or any(w.endswith(e) and (w[:-len(e)] in W or w[:-len(e)] + 'e' in W) for e in ('s', 'es', 'ed', 'd', 'ing', 'ly', 'er'))


def campaign(slug):
    """Everything of a campaign: {meta, bubbles (with their file), strings, pins, monsters, items}."""
    d = CAMPAIGNS / slug
    if not (d / 'meta.json').exists(): raise SystemExit(f'There is no campaign {slug}. There are: {", ".join(campaigns())}')
    C = {'slug': slug, 'dir': d, 'meta': load(d / 'meta.json'), 'bubbles': [], 'strings': [], 'pins': []}
    for f in sorted(d.glob('[0-9]*.json')):
        j = load(f)
        for k in ('bubbles', 'strings', 'pins'): C[k] += [{**x, 'file': f.name} for x in j.get(k, [])]
    for k in ('monsters', 'items', 'maps'): C[k] = load(d / f'{k}.json', {}).get(k, [])
    return C


def campaigns(): return sorted(p.parent.name for p in CAMPAIGNS.glob('*/meta.json'))
