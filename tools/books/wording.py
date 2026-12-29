# A memory of wording. Every trait we once put in our own words is kept beside what the page said. When a book says the same thing again, with other numbers
# or for another creature, our words are used again with the new numbers. So each book leaves less to write. The memory is private (personal/books/dnd/books/wording.json).
import re
from difflib import SequenceMatcher
from common import PDFS, known, load, save

FILE = PDFS / 'wording.json'
DAMAGE = 'acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder'
ABILITY = 'Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma'
SLOT = re.compile(rf'\d+d\d+|\d+/\d+|\d+|\b(?:{DAMAGE})(?= (?:damage|or|and)\b)|\b(?:{ABILITY})\b', re.I)
RULE = re.compile(r'[\d#]|\b(?:advantage|disadvantage|saving|attack|damage|target|spells?|action|can\'t|resistan|immun|magic|teleport|invisible|sees?|speed|breathe|climb|indistinguishable|telepath|flammable|ignite|transforms? into|strikes?\b)', re.I)      # words that make a sentence a rule and not a story
SMALL = set('of the or a an and to in on it is its if as by at for be has can that with from'.split())
JUNK = re.compile(r'[^\w\s.,;:()\'"+/%-]|(?<=\s)[.,\'"](?=\s)')


def mend(t):
    """Words a scan split or ran together: "slash ing", "ofthe". Only where that gives real words and there weren't any."""
    def split(m):
        w = m[0]
        if len(w) < 5 or known(w): return w
        for i in range(1, len(w)):
            a, b = w[:i], w[i:]
            if (a.lower() in SMALL or b.lower() in SMALL) and (a.lower() in SMALL or len(a) > 2) and (b.lower() in SMALL or len(b) > 2) and known(a) and known(b): return f'{a} {b}'
        return w
    t = re.sub(r"[A-Za-z]{5,}(?!')", split, t)
    return re.sub(r"\b([A-Za-z]{2,}) (?=([a-z]{1,12})\b)", lambda m: m[1] if m[2] not in SMALL and (not known(m[1]) or not known(m[2]) or len(m[2]) < 3) and known(m[1] + m[2]) and len(m[1] + m[2]) > 4 else m[0], t)


def smooth(t):
    """What a scan does to numbers, undone: "ll (ld6 + 2)" is "11 (1d6+2)". Headings and scores of the ability table that got into a sentence go too."""
    t = re.sub(r'(?<=[a-z,.] )(?:(?:STR|DEX|CON|INT|WIS|CHA)\b\s*)?\d{1,2} \([+-] ?\d\)\s*|(?<=[a-z,.] )(?:STR|DEX|CON|INT|WIS|CHA)\b\s*', '', t)
    t = t.replace('\u00ad', '-').replace('−', '-').replace('–', '-').replace('—', '-').replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"').replace('**', '').replace('*', '')
    t = re.sub(r'(?<![A-Za-z])[lI!](?=[\dlIdO]*\d|[lI]?\s?d\s?\d|O)', '1', t); t = re.sub(r'(?<=\d)[lI!](?!\w)', '1', t); t = re.sub(r'(?<![A-Za-z\'])(?:ll|II|lI|Il)(?![A-Za-z])', '11', t); t = re.sub(r'\bS(?=d\d)', '5', t)
    t = re.sub(r'\b[lI]f ?(?=the\b|it\b|a\b)', 'If ', t); t = re.sub(r'(?<![\w\'])l (?=0\b)|(?<![\w\'])l(?= [a-z])', '1', t); t = re.sub(r'(?<=\d)[oO]\b', '0', t); t = re.sub(r'(?<=\d)d[lI](?=[0-9oO])', 'd1', t); t = re.sub(r'd1[oO]\b', 'd10', t); t = re.sub(r'\b1 (?=\dd\d)|\b(\d) (?=d\d)', lambda m: m[0].strip(), t)
    t = re.sub(r'(?<=\dd)\s+(?=\d)', '', t); t = re.sub(r'(?<=\dd)([12]) ([0268])\b', r'\1\2', t); t = re.sub(r'\b[lI](?=[f/jJ] ?day)', '1', t); t = re.sub(r'(?<=\d)[fjJ](?=\d*(?:\d|day)\b)', '/', t, flags=re.I); t = re.sub(r'(?<=\d)\s*([+-])\s*(?=\d+\))', r'\1', t); t = re.sub(r'\+\s+(?=\d)', '+', t)
    t = re.sub(r'(\d)\s*(?:ft|feet)\b\s?\.?(?=\s|,|;|\)|$)', r'\1 ft.', t); t = re.sub(r'(\d)-foot\b', r'\1-foot', t); t = JUNK.sub('', t); t = re.sub(r'\s+([,.;:)])', r'\1', t)
    return re.sub(r'\s+', ' ', t).strip()


def shorts(name, kind=''):
    """How a text may call this creature, longest first: "adult red dragon", "dragon", "red dragon"."""
    n = re.sub(r"\s*\(.*\)|,.*", '', name).lower().replace('’', "'").strip(); w = n.split(); out = {n, w[-1] if w else '', ' '.join(w[1:]), ' '.join(w[:-1]), re.sub(r's$', '', w[-1]) if w else ''} | {x for x in w if len(x) > 2 and x not in SMALL} | ({kind.lower().split()[0]} if kind else set())
    return sorted((x for x in out if len(x) > 1), key=len, reverse=True)


def tail(t):
    """Without what got stuck to the end: the next creature's name, half a sentence of another column."""
    t = re.split(r'(?<=[.)]) \W*[A-Z][A-Z\'’ -]{4,}(?: (?:Tiny|Small|Medium|Large|Huge|Gargantuan)\b| ?$|(?= [A-Z][a-z]))', t)[0].strip(); i = max(t.rfind('. '), t.rfind('." ')); rest = t[i + 2:]
    return t[:i + 1] if i > 20 and not re.search(r'[.!?)\'":]$', rest) and len(rest.split()) < 9 else t


def called(raw, names):
    """What this text calls the creature, so that our words can do the same."""
    low = raw.lower(); hit = [(low.count(f'the {n}'), len(n), n) for n in names if re.search(rf'\bthe {re.escape(n)}\b', low)]
    return max(hit)[2] if hit else (names[0] if names else 'creature')


def shape(raw, names):
    """The text without what may differ: (words with @ for the creature and # for a number, the numbers)."""
    t = mend(smooth(raw)).replace(' ft.', ' feet').replace('-foot', ' foot')
    if 'orc' in names: t = re.sub(r'\b([Oo])re\b', r'\1rc', t)
    for n in names: t = re.sub(rf"\bthe {re.escape(n)}\b", '@', t, flags=re.I)
    slots = []
    def put(m): slots.append(m[0].lower()); return ' # ' if m[0][0].isdigit() else f' #{"d" if m[0].lower() in DAMAGE.split("|") else "a"} '
    t = SLOT.sub(put, t); return [w for w in (re.sub(r"[^a-z0-9@#']", '', x).strip("'") for x in re.sub(r"[-/]", ' ', t.lower()).split()) if w], slots


def smudge(a, b):
    """Is the difference between these two bits only bad reading? "savmg" for "saving" is; "charmed" for "frightened" isn't."""
    x, y = ''.join(a), ''.join(b)
    if not x or not y: return len(x + y) <= 1 and (x + y) not in ('a', '@')
    if x == y or {x, y} == {'a', 'an'} or x + 's' == y or y + 's' == x: return True
    if '#' in x + y or {'not', 'no'} & {*a, *b}: return False
    return SequenceMatcher(None, x, y).ratio() >= .7 and not (all(known(w) or len(w) < 3 for w in a) and all(known(w) or len(w) < 3 for w in b))


def alike(a, b):
    if a == b: return True
    if abs(len(a) - len(b)) > 4 or a.count('#') != b.count('#'): return False
    return all(op == 'equal' or smudge(a[i:j], b[k:l]) for op, i, j, k, l in SequenceMatcher(None, a, b, autojunk=False).get_opcodes())


class Memory:
    def rename(s, n):
        """A name that was read badly, as we know it: "Innate Spe lcasting"."""
        p = plain_name(n)
        if p in s.of or len(p) < 7: return n
        if p not in s.near: s.near[p] = next((k for k in s.of if abs(len(k) - len(p)) < 3 and SequenceMatcher(None, k.replace(' ', ''), p.replace(' ', '')).ratio() > (.9 if ' ' in p else .87)), '')
        k = s.near[p]; return re.sub(r'^.*?(?=\s*\(|$)', ' '.join(w.capitalize() if w not in ('of', 'the', 'and', 'in', 'to', 'with') else w for w in k.split()), n, count=1) if k else n
    def __init__(s): s.rows = load(FILE, []); s.index()
    def index(s):
        s.by, s.of, s.near = {}, {}, {}
        for r in s.rows: s.by.setdefault(' '.join(r['raw']), []).append(r); s.of.setdefault(r['name'], []).append(r)
    def save(s):
        """Several sessions may learn at the same time: what the others saved meanwhile is kept."""
        from common import held
        with held(FILE):
            key = lambda r: __import__('json').dumps([r.get('name'), r.get('raw'), r.get('ours'), r.get('src')], ensure_ascii=False)
            have = {key(r) for r in s.rows}; s.rows += [r for r in load(FILE, []) if key(r) not in have]; save(FILE, s.rows, None)

    def learn(s, name, raw, ours, names, src='', free=False):
        """raw: what the page says. ours: our words for it. free: the wording is from the open rules, so it may be the same as the page."""
        words, slots = shape(raw, names); base = plain_name(name); call = called(raw, names); t = smooth(ours)
        for n in names: t = re.sub(rf'\b([Tt]he) {re.escape(n)}\b', r'\1 @', t)
        parts, at, loose = [], 0, False
        for m in SLOT.finditer(t):
            i = [k for k, v in enumerate(slots) if v == m[0].lower()]
            if not i: loose |= m[0][0].isdigit(); continue
            parts += [t[at:m.start()], i]; at = m.end()
        row = {'name': base, 'raw': words, 'slots': slots, 'ours': parts + [t[at:]], 'src': src, **({'fixed': 1} if loose else {}), **({'free': 1} if free else {})}      # fixed: our words have a number of their own, so only for exactly the same numbers
        if row in s.by.get(' '.join(words), []): return False
        s.rows.append(row); s.by.setdefault(' '.join(words), []).append(row); s.of.setdefault(base, []).append(row); return True

    def find(s, name, raw, names, skip=()):
        """Our words for this text, or None. Gives (text, row)."""
        words, slots = shape(raw, names); call = called(raw, names); got = [r for r in s.by.get(' '.join(words), []) if r['src'] not in skip] if words else []
        got = got or [r for r in s.of.get(plain_name(name), []) if r['src'] not in skip and len(r['slots']) == len(slots) and alike(r['raw'], words)]
        got = got or [r for r in s.of.get(plain_name(name), []) if r['src'] not in skip and 6 < len(r['raw']) < len(words) and alike(r['raw'], words[:len(r['raw'])]) and not RULE.search(' '.join(words[len(r['raw']):]))]      # the trait, and then a story that got stuck to it
        slots = slots[:len(got[0]['slots'])] if got else slots; got = [r for r in got if len(r['slots']) == len(slots)]
        for r in sorted(got, key=lambda r: (r['name'] != plain_name(name), r['slots'] != slots)):
            if len(r['slots']) != len(slots) or (r.get('fixed') and r['slots'] != slots): continue
            if any(len({slots[k] for k in p}) != 1 for p in r['ours'] if isinstance(p, list)): continue      # two numbers that were the same then differ now: we can't tell which is meant
            out = ''.join(p if isinstance(p, str) else show(slots[p[0]], r['slots'][p[0]]) for p in r['ours']).replace('@', call); return out, r
        return None


def show(v, was): return v[0].upper() + v[1:] if v in ABILITY.lower().split('|') else v
def plain_name(n): return re.sub(r'\W+', ' ', re.sub(r'\(.*?\)', '', n).lower().replace("'", '').replace('’', '')).strip()


def numbers(t):
    """What has to be the same in our words as on the page: to hit, dice, DCs."""
    t = smooth(t); t = re.sub(r'\s', '', t) if False else t
    return {f'hit {x}' for x in re.findall(r'\+(\d+)\s*to\s*hit', t)} | set(re.findall(r'\b\d+d\d+(?:[+-]\d+)?', t)) | {f'DC {x}' for x in re.findall(r'\bDC\s*(\d+)', t)}


def copied(raw, ours, n=9):
    """The longest run of words taken straight from the page, if it's n or more. Names of rules and numbers can't be said otherwise, so they break a run."""
    a, b = (re.findall(r"[a-z']+", smooth(x).lower()) for x in (raw, ours)); m = SequenceMatcher(None, a, b, autojunk=False).find_longest_match(0, len(a), 0, len(b))
    return ' '.join(a[m.a:m.a + m.size]) if m.size >= n else ''
