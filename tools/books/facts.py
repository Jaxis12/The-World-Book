# Takes the facts out of a book that has been read: chapters, numbered rooms, stat blocks, who is met where, DCs, items and treasure. Each with its page.
import re
from difflib import SequenceMatcher
from bisect import bisect_right
from collections import Counter
from common import creatures, items, load, plain, save

XP = {'0': (0, 10), '1/8': (25,), '1/4': (50,), '1/2': (100,), '1': (200,), '2': (450,), '3': (700,), '4': (1100,), '5': (1800,), '6': (2300,), '7': (2900,), '8': (3900,), '9': (5000,), '10': (5900,), '11': (7200,), '12': (8400,), '13': (10000,), '14': (11500,), '15': (13000,), '16': (15000,), '17': (18000,), '18': (20000,), '19': (22000,), '20': (25000,), '21': (33000,), '22': (41000,), '23': (50000,), '24': (62000,), '25': (75000,), '26': (90000,), '27': (105000,), '28': (120000,), '29': (135000,), '30': (155000,)}
DIG = str.maketrans({'l': '1', 'I': '1', 'i': '1', '!': '1', 'O': '0', 'o': '0', 'S': '5', 'B': '8', '−': '-', '–': '-', '—': '-', '\u00ad': '-', '\u2011': '-', '~': '-', '·': '-', '•': '-', 'J': '1'})
def num(t): return re.sub(r'(?<=\d)\s+(?=\d)', '', str(t).translate(DIG))
SIZE = re.compile(r'^\W*(Tiny|Small|Medium|Large|Huge|Gargantuan)\b.{3,70},.*', re.I)
COUNT = {'a': 1, 'an': 1, 'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10, 'eleven': 11, 'twelve': 12, 'thirteen': 13, 'fourteen': 14, 'fifteen': 15, 'sixteen': 16, 'twenty': 20, 'a pair of': 2, 'a dozen': 12, 'dozen': 12}
# creature names that are mostly something else in a sentence
COMMON = set('guard scout spy noble commoner knight priest mage thug hawk cat rat dog goat horse pony mule camel frog crab owl raven spider bat wolf bear boar elk deer eagle ape lion tiger shark snake light darkness champion treasure oath spirit shadow ghost'.split())


def blocks(bk):
    """Every stat block, of 2014 (Armor Class, Hit Points) and 2024 (AC, HP). `odd` names what doesn't add up, so only those need a look."""
    T, out = bk.text, []
    # a scan often puts Armor Class on the size line ("Large monstrosity, neutral evil **Armor Class** 14"): it gets a line of its own. A space becomes a line break, so places stay put.
    T = re.sub(r'(?im)^((?:\W{0,4})(?:Tiny|Small|Medium|Large|Huge|Gargantuan)\b[^\n]{3,80}?) (?=(?:\*\*)?[AÂ]rmou?r\s*C[l1I]ass\b)', lambda m: m[1] + '\n', T)
    starts = [m.start() for m in re.finditer(r'^(?:\*\*)?\W{0,3}(?:[AÂ]rmou?r\s*C[l1I]ass|AC)(?:\*\*)?\W*[\dlIO](?: ?[\dlIO])?\b', T, re.M | re.I)]
    for k, s in enumerate(starts):
        e = min(starts[k + 1] if k + 1 < len(starts) else len(T), s + 9000); w = T[s:e].replace('**', '').replace('}', ')'); before = [l.strip().replace('**', '') for l in T[max(0, s - 500):s].split('\n') if l.strip() and not re.fullmatch(r'(?:\W*(?:STR|DEX|CON|INT|WIS|CHA)\W*)+', l.strip())][-5:]
        m = re.search(r'(?:H[il]t\s*Points|\bHP)\W*([\dlIOS ,]+?)\s*\(([^)]*)\)', w[:600]) or re.search(r'(?:H[il]t\s*Points|\bHP)\W*(\d+)()', w[:600])
        back = False
        if not m:       # a scan that reads the block from the bottom up: Hit Points before, the size and name after
            pre = T[max(0, s - 260):s].replace('**', '').replace('}', ')'); hp = list(re.finditer(r'(?:H[il]t\s*Points|\bHP)\W*([\dlIOS ,]+?)\s*\(([^)]*)\)', pre))
            nxt = [l.strip().replace('**', '') for l in T[s:s + 260].split('\n')[1:] if l.strip()]
            head = next((l for l in nxt[:4] if l.startswith('#') and not re.search(r'(?i)chapter|variant|actions|reactions|bestiary', l)), '')
            if not hp or not head: continue      # a rule about armor, not a creature
            m = hp[-1]; back = True; w = T[s:e].replace('**', '').replace('}', ')'); before = [head]
            size = next((l for l in [T[s:s + 200].split('\n')[0].split(')')[-1]] + nxt[:3] if SIZE.search(l)), '')
        r = {'page': bk.page_at(s)['printed'], 'pdf': bk.page_at(s)['pdf'], 'at': s}; r['hp'] = re.sub(r'\D', '', num(m[1])); r['roll'] = num(m[2]).replace(' ', '')
        if not back: size = next((l for l in reversed(before) if SIZE.match(l)), '')
        above = before[:before.index(size)] if size in before and size else before
        name = next((l for l in reversed(above) if l.startswith('#')), above[-1] if above and len(above[-1]) < 45 else ''); r['name'] = re.sub(r'^#+\s*', '', name).strip(' .:'); r['size'] = size.strip('# ')
        m = re.search(r'(?:Class|AC)\W*([\dlIO](?: ?[\dlIO](?=\W))?)\s*(\([^)]*\))?', w); r['ac'] = num(m[1].replace(' ', '')) if m else ''
        ab = re.findall(r'\b([\dlIOS]{1,2})\s{0,2}\(\s?([+\-−–—\u00ad\u2011]?\s?[\dlIOS]{1,2})\)', w[:1600]); r['abil'] = [int(num(a)) for a, b in ab if num(a).isdigit() and int(num(a)) <= 30 and re.fullmatch(r'[+-]?\d+', num(b).replace(' ', '')) and (int(num(a)) - 10) // 2 == int(num(b).replace(' ', ''))]; r['read'] = r['abil']; r['abil'] = r['abil'][:6]
        if len(r['abil']) < 6:      # the 2024 form: STR 16 +3 +5
            new = re.findall(r'\b(?:Str|Dex|Con|Int|Wis|Cha)\W{0,3}(\d{1,2})\s+[+−-]\d', w[:1600], re.I)
            if len(new) == 6: r['abil'] = [int(x) for x in new]
        m = re.search(r'Cha[l1I]{2}enge(?: Rating)?\s*([\dlI]+(?:\s*/\s*\d)?)\s*\(([^)]*?)XP', w, re.I) or re.search(r'\bCR\s*(\d+(?:/\d)?)\s*\((?:XP\s*)?([\d,]+)', w); r['cr'] = num(m[1]).replace(' ', '') if m else ''; r['xp'] = re.sub(r'\D', '', num(m[2])) if m else ''
        odd = []; m = re.fullmatch(r'(\d+)d(\d+)(?:([+-])(\d+))?', r['roll'])
        if not m or int(int(m[1]) * (int(m[2]) + 1) / 2) + int((m[3] or '') + (m[4] or '0')) != int(r['hp'] or 0): odd.append('hit points')
        if len(r['abil']) != 6: odd.append('abilities')
        if r['cr'] not in XP or int(r['xp'] or -1) not in XP[r['cr']]: odd.append('challenge')
        if not r['ac'].isdigit() or not 5 <= int(r['ac']) <= 27: odd.append('armor class')
        if back: odd.append('read from the bottom up')
        r['odd'] = odd; r['ours'] = match_block(r); c = next((c for c in creatures().values() if c['slug'] == r['ours']), None); r['differs'] = compare(r, c) if c else {}
        if c and not r['differs'] and not {'hit points', 'armor class'} & set(odd): r['odd'] = []      # the same as ours in all that could be read
        out.append(r)
    return out


def match_block(r):
    """Which of our creatures this is: by name, or when the name is smudged by its numbers together with a name that's close."""
    C = creatures(); p = plain(r['name']); low = SequenceMatcher(None, '', p.replace(' ', ''))
    if p in C: return C[p]['slug']
    def like(k): low.set_seq1(k.replace(' ', '')); return low.ratio()
    same = {c['slug']: like(k) for k, c in C.items() if r['hp'] and str(c['hp']) == r['hp'] and str(c['ac']) == r['ac'] and (not r['cr'] or c['cr'] == r['cr'])}
    full = [s for s in same if len(r['abil']) == 6 and next(c for c in C.values() if c['slug'] == s)['abilities'] == r['abil']]
    if len(full) == 1: return full[0]
    if same and max(same.values()) >= .6: return max(same, key=same.get)
    near = max(C, key=like) if len(p) > 5 else ''
    return C[near]['slug'] if near and like(near) >= .87 else None


def compare(r, c):
    """What the page says that our creature doesn't: {part: [ours, the book's]}. A number that couldn't be read is left out."""
    out = {}
    if r['hp'] and 'hit points' not in r['odd'] and str(c['hp']) != r['hp']: out['hp'] = [c['hp'], int(r['hp'])]
    if 'armor class' not in r['odd'] and str(c['ac']) != r['ac']: out['ac'] = [c['ac'], int(r['ac'])]
    if 'challenge' not in r['odd'] and c['cr'] not in ('', '?', r['cr']): out['cr'] = [c['cr'], r['cr']]
    if len(r['abil']) == 6 and c['abilities'] and c['abilities'] != r['abil'] and len(Counter(c['abilities']) - Counter(r['read'])) > (1 if len(r['read']) > 6 else 0): out['abilities'] = [c['abilities'], r['abil']]
    return out


def chapters(bk):
    """[{title, from, to}] by printed page. From the PDF's own list, else the contents page, else the biggest headings. chapters.json in the book's folder overrules it."""
    own = load(bk.dir / 'chapters.json', None) if (bk.dir / 'chapters.json').exists() else None
    if own: return own
    last = max((p['printed'] or 0 for p in bk.pages), default=0); by_pdf = {p['pdf']: p['printed'] for p in bk.pages if p['printed']}; got = []
    BIG = re.compile(r'^(?:ch(?:apter|\.)?\s*\d+|appendix|introduction|part\s+\w+|episode\s+\d+|epilogue|afterword|prologue)\b', re.I)
    toc = [(l, t, by_pdf.get(p)) for l, t, p in bk.info['toc'] if by_pdf.get(p)]
    if toc:
        lv = min(l for l, t, _ in toc if BIG.match(t)) if any(BIG.match(t) for _, t, _ in toc) else 1
        got = [(t, p) for l, t, p in toc if l == lv]
        if len(got) > 40: got = [(t, p) for t, p in got if BIG.match(t)]
    if len(got) < 2:
        rows = []
        for p in bk.pages[:14]:
            for l in re.split(r'\n|(?<=\d)\s{2,}', bk.page_text(p)):
                m = re.match(r'^[#* ]*(.{4,70}?)[\s.,·…_*]*\s(\d{1,3})\s*$', l)
                if m and BIG.match(m[1].strip()) and 0 < int(m[2]) <= last: rows.append((re.sub(r'[\s.]+$', '', m[1]).strip(), int(m[2])))
        seen = set(); got = [r for r in rows if not (plain(r[0]) in seen or seen.add(plain(r[0])))]
    if len(got) < 2:
        got = []
        for p in bk.pages:
            for l in re.findall(r'^#{1,2} (.+)$', bk.page_text(p), re.M):
                if BIG.match(l) and p['printed'] and not (got and got[-1][1] == p['printed']): got.append((l.strip(), p['printed']))
    got = sorted(got, key=lambda x: x[1]); ends = [b - 1 if b > a else a for (_, a), (_, b) in zip(got, got[1:])] + [last]
    return [{'title': re.sub(r'\s+', ' ', t).strip(), 'from': a, 'to': z} for (t, a), z in zip(got, ends)]


def areas(bk):
    """Rooms and places with a number, such as "K7. Entry" or "12. Crypt"."""
    out = []; pos = 0
    for l in bk.text.split('\n'):
        t = l.strip('#* '); m = re.match(r'^([A-Z]{0,2}\d{1,3}[A-Za-z]?)\s?[.:]\s+([A-Z][^.:;]{2,55})(?:[.:]|$)', t)
        if m and (l.startswith('#') or t == m[0].strip() or l.startswith('**')) and not re.match(r'(?:st|nd|rd|th)\b', m[2]): out.append({'n': m[1], 'name': re.sub(r'\*', '', m[2]).strip().title() if m[2].isupper() else m[2].replace('*', '').strip(), 'page': bk.page_at(pos)['printed'], 'at': pos})
        pos += len(l) + 1
    return out


def names_re(extra=()):
    names = {}
    for n in [*(c['name'] for c in creatures().values()), *extra]:
        n = re.sub(r' \(.*\)$', '', n).lower().replace('’', "'")
        if len(n) < 3 or not re.match(r"^[a-z' /-]+$", n): continue
        for v in (n, n + 's', n + 'es', re.sub(r'y$', 'ies', n), re.sub(r'(?:f|fe)$', 'ves', n), re.sub(r'man$', 'men', n), re.sub(r'^swarm of', 'swarms of', n)): names.setdefault(v, n)
    return names, re.compile(r'\b(?:(' + '|'.join(sorted(COUNT, key=len, reverse=True)) + r'|\d{1,2})\s+)?((?:[a-z\'-]+\s+){0,2}?)(\*\*)?(' + '|'.join(re.escape(n) for n in sorted(names, key=len, reverse=True)) + r')\b(\*\*)?', re.I)


def meets(bk, chs, found=()):
    """Which creatures the text names, how many, and on which page. Bold is how these books mark a creature that has a stat block; without bold a common word needs a number."""
    names, R = names_re([b['name'] for b in found if b['name']]); out = {}; spots = sorted(b['at'] for b in found); T = bk.text.replace('’', "'")
    lo = chs[0]['from'] if chs else 0; bold_book = len(re.findall(r'\*\*[a-z ]{4,30}\*\*', bk.text)) > 30
    for m in R.finditer(T):
        i = bisect_right(spots, m.start()) - 1
        if i >= 0 and m.start() - spots[i] < 2500: continue      # inside a stat block
        name, bold, said = names[m[4].lower()], bool(m[3] and m[5]), [w for w in [(m[1] or '').lower(), *m[2].lower().split()] if w in COUNT or w.isdigit()]; n = (COUNT.get(said[-1]) or int(said[-1])) if said else None      # the number closest to the name
        if m[1] and re.search(r'\b(?:level|dc|page|area|areas|chapter|feet)\s*$', T[max(0, m.start() - 9):m.start()], re.I): n = None
        plural = m[4].lower() != name
        if not bold and (bold_book or n is None or (n == 1 and name in COMMON) or (n > 1 and not plural)): continue
        p = bk.page_at(m.start())['printed']
        if p is None or p < lo: continue
        k = (p, name); o = out.setdefault(k, {'page': p, 'name': name, 'n': None, 'bold': bold, 'hits': []}); o['hits'].append([m.start(), n]); o['n'] = max(o['n'] or 0, n or 0) or None; o['bold'] |= bold
    return list(out.values())


def checks(bk): return [{'dc': int(m[1]), 'what': re.sub(r'\s+', ' ', m[2] or '').strip(), 'page': bk.page_at(m.start())['printed'], 'at': m.start()} for m in re.finditer(r'\bDC (\d{1,2})\s+((?:Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)(?:\s*\([^)]{3,30}\))?(?: saving throw| check)?)?', bk.text)]


def things(bk):
    """Magic items the text names (those we know), and money."""
    T = bk.text.replace('’', "'"); P = {k: v for k, v in items().items() if len(k) > 6 and (' ' in k or '+' in v[0])}; P |= {re.sub('^potions ', 'potion ', k): (v[0].replace('Potions', 'Potion'), v[1]) for k, v in P.items() if k.startswith('potions ')}; out = {}
    R = re.compile(r'\b(' + '|'.join(re.escape(v[0].replace('’', "'")) for v in sorted(P.values(), key=lambda v: -len(v[0]))) + r')s?\b', re.I)
    for m in R.finditer(T) if P else (): out.setdefault(P[plain(m[1])][0], []).append(m.start())
    gold = [{'n': int(m[1].replace(',', '')), 'coin': m[2], 'page': bk.page_at(m.start())['printed'], 'at': m.start()} for m in re.finditer(r'\b(\d[\d,]{0,7}) (cp|sp|ep|gp|pp)\b', T)]
    return [{'name': n, 'pages': sorted({q for q in (bk.page_at(i)['printed'] for i in p) if q}), 'at': p} for n, p in out.items()], gold


def index(bk):
    """The index at the back: {plain name: page}."""
    out = {}; last = max((p['printed'] or 0 for p in bk.pages), default=0); on = [p for p in bk.pages if (p['printed'] or 0) > .8 * last and re.search(r'\bindex\b', bk.page_text(p)[:400], re.I)]
    for p in bk.pages[bk.pages.index(on[0]):] if on else []:
        for m in re.finditer(r"^[#* ]*([A-Z][A-Za-z'’()/ ,-]{2,45}?)[,.\s]+([0-9][0-9 ]{0,3})(?:\s*[,-].*)?$", bk.page_text(p), re.M):
            n = int(m[2].replace(' ', ''))
            if 0 < n <= last: out.setdefault(plain(m[1]), n)
    return out


def gather(bk):
    B = blocks(bk); ch = chapters(bk); things_, gold = things(bk)
    F = {'id': bk.b['id'], 'chapters': ch, 'areas': areas(bk), 'blocks': B, 'meets': meets(bk, ch, B), 'checks': checks(bk), 'items': things_, 'gold': gold, 'index': index(bk)}
    from layout import contents, lay
    lay(bk, F); contents(bk, F); save(bk.dir / 'facts.json', F); save(bk.dir / 'facts.md', words(bk, F)); return F


def inside(rows, a, z, key='page'): return [r for r in rows if r[key] and a <= r[key] <= z]


def words(bk, F):
    """The facts on one sheet: all there is to know before reading a chapter, without reading the book twice."""
    ours = {c['slug']: c for c in creatures().values()}; bad = [b for b in F['blocks'] if b['odd']]; new = [b for b in F['blocks'] if not b['ours']]
    L = [f'# {bk.b["name"]}: the facts in it', '', f'{len(F["chapters"])} chapters, {len(F["areas"])} numbered places, {len(F["blocks"])} stat blocks ({len(new)} we don’t have, {sum(bool(b["differs"]) for b in F["blocks"])} differ from ours, {len(bad)} hard to read), {len(F["meets"])} times creatures are met, {len(F["checks"])} DCs, {len(F["items"])} known magic items', '']
    for c in F['chapters'] or [{'title': 'The whole book', 'from': 1, 'to': 9999}]:
        a, z = c['from'], c['to']; L += [f'## {c["title"]} (pages {a} to {z})', '']
        A, M = inside(F['areas'], a, z), inside(F['meets'], a, z)
        if A: L.append('- Places: ' + '; '.join(f'{x["n"]} {x["name"]} ({x["page"]})' for x in A))
        if M: L.append('- Met: ' + '; '.join(f'{x["n"] or "?"} {x["name"]} ({x["page"]})' for x in M))
        D = Counter((d['page'], d['dc'], d['what']) for d in inside(F['checks'], a, z))
        if D: L.append('- DCs: ' + '; '.join(f'{dc} {w or "?"} ({p})' + (f' x{n}' if n > 1 else '') for (p, dc, w), n in D.items()))
        I = [(i['name'], [p for p in i['pages'] if a <= p <= z]) for i in F['items']]; I = [x for x in I if x[1]]
        if I: L.append('- Items: ' + '; '.join(f'{n} ({", ".join(map(str, p[:4]))})' for n, p in I))
        B = inside(F['blocks'], a, z)
        if B: L.append('- Stat blocks: ' + '; '.join(f'{b["name"] or "?"} ({b["page"]}' + (', ours: ' + ours[b['ours']]['name'] if b['ours'] and plain(ours[b['ours']]['name']) != plain(b['name']) else '' if b['ours'] else ', NEW') + (', DIFFERS ' + ', '.join(f'{k} ours {v[0]}, book {v[1]}' for k, v in b['differs'].items()) if b['differs'] else '') + (', look: ' + ', '.join(b['odd']) if b['odd'] else '') + ')' for b in B))
        L.append('')
    return '\n'.join(L)
