# Magic items, spells and feats of a book: each with its page and all that's written in fixed form (rarity, attunement, casting time, range ...). What we have already is only
# compared and gets its page. What's new is drafted; its words come through the same sheet as the creatures' (sheet.py).
import re
from difflib import SequenceMatcher
from common import PRIVATE, WORLD, items, load, plain
from stats import title
from wording import known, mend, smooth, tail

SCHOOL = 'abjuration|conjuration|divination|enchantment|evocation|illusion|necromancy|transmutation'
RARE = 'common|uncommon|rare|very rare|legendary|artifact|unique|rarity varies|rarity by [a-z ]+|unknown rarity'
ITEM = re.compile(rf'^\W*((?:Wondrous item|Weapon|Armor|Potion|Ring|Rod|Staff|Wand|Scroll|Adventuring gear|Ammunition|Instrument|Tattoo)\b[^.\n]*?(?:,|\)|,? ) ?\(?(?:very rare|{RARE})\b(?:(?:,? or|,)? ?(?:\((?:[^()]|\n)*\)|(?:very rare|{RARE})\b))*)', re.I | re.M)
SPELL = re.compile(rf'^\W*(?:[a-z]+\. )?(?:(\d|l)(?:st|nd|rd|th)[ -]level ({SCHOOL})|({SCHOOL}) (cantrip)|Level (\d) ({SCHOOL}))\b ?(\([^)]*\))?', re.I | re.M)
FEAT = re.compile(r'^\W*(?:(Origin|General|Fighting Style|Epic Boon) Feat\b ?(\([^)]*\))?|(Prerequisites?): ?([^\n]+))', re.I | re.M)
VALUE = {'comp': r'[VSM](?:, ?[VSM])*(?:\s*\([^)]*\))?', 'd': r'(?:Concentration,?\s*)?(?:up\s+to\s+)?(?:Instantaneous|Until\s+dispelled(?:\s+or\s+triggered)?|Special|(?:\d+|one|l)\s+(?:rounds?|minutes?|hours?|days?|turns?))'}
LINES = {'t': 'Casting Time', 'r': 'Range', 'comp': 'Components?', 'd': 'Duration'}


KINDS = r'(?:Wondrous item|Weapon|Armor|Potion|Ring|Rod|Staff|Wand|Scroll)\b[^.\n]{0,60}?\b(?:very rare|common|uncommon|rare|legendary|artifact|rarity varies)|(?:\d|l)(?:st|nd|rd|th)[ -]level (?:%s)|(?:%s) cantrip' % (SCHOOL, SCHOOL)


def unglue(T):
    """Scans put a heading at the end of the paragraph before it ("... 2 hours. CLOAK OF PROTECTION"), or its rarity or level line on the same line
    ("CLOAK OF THE MANTA RAY Wondrous item, uncommon"). Each gets its own line. Only spaces become line breaks, so every place in the text stays where it was."""
    T = re.sub(r"(?<=\d(?:st|nd|rd|th))[ .\-/][/lI1|\\]{1,2}[eE][vV][eE][lI1i/|]", lambda m: ('-level' if len(m[0]) == 6 else '-l' + 'level'[1:] + ' ')[:len(m[0])] if len(m[0]) in (6, 7) else m[0], T)   # "5th-leveI", "4th.level", "2nd./evel": same length
    def school(m):
        w = m[0].lower(); s = max(SCHOOL.split('|'), key=lambda s: SequenceMatcher(None, s, w).ratio())
        return s if len(s) == len(w) and w != s and SequenceMatcher(None, s, w).ratio() >= .8 else m[0]
    T = re.sub(r"(?<=level )[A-Za-z]{10,13}\b|\b[A-Za-z]{10,13}(?= cantrip)", school, T)
    T = re.sub(r"([.!?)]) ([A-Z0-9][A-Z0-9',+ -]{3,60})$", lambda m: f'{m[1]}\n{m[2]}' if re.search('[A-Z]{2}', m[2]) else m[0], T, flags=re.M)
    return re.sub(r"^([A-Z0-9][A-Z0-9',+ -]{3,60}) (?=%s)" % KINDS, lambda m: m[1] + '\n' if re.search('[A-Z]{3}', m[1]) else m[0], T, flags=re.M | re.I)


def joined_name(n):
    """A heading the scan split up: "C Loak of the Bat", "M Ac E of Terror", "Summon I N G". Pieces are joined only into a known word."""
    w = re.sub(r"\b0(?=[A-Za-z])", 'O', n).split(); out = []; i = 0
    while i < len(w):
        for j in range(min(len(w), i + 5), i + 1, -1):
            bits = w[i:j]; word = ''.join(bits)
            if re.fullmatch(r"[A-Za-z']+", word) and known(word.lower()) and any(len(b) == 1 or not known(b.lower()) for b in bits): out.append(word.lower().capitalize() if bits[0][:1].isupper() else word.lower()); i = j; break
        else: out.append(w[i]); i += 1
    return ' '.join(out)


CONNECT = {'of', 'into', 'the', 'and', 'to', 'from', 'with', 'for', 'on', 'in', 'a', 'an'}


def clean(l):
    n = re.sub(r'\*+|^#+ ', '', l).strip(' .')
    n = title(n.lower()) if sum(c.isupper() for c in n) > len(n.replace(' ', '')) / 2 else n
    n = joined_name(n); n = re.sub(r'^(.{4,}?) \1$', r'\1', n, flags=re.I); return title(n.lower()) if n != n.lower() and n == n.upper() else n


def names_over(T, at, D):
    """A heading the scan broke over lines ("MELD / INTO / STONE"): the one of 1, 2 or 3 lines that we know, else lines joined where a small word joins them."""
    lines = [x.strip() for x in T[max(0, at - 160):at].rstrip('\n').split('\n')][::-1]; lines = [x for x in lines if x][:3]
    caps = [x for x in lines if re.fullmatch(r"[#* ]*[A-Z0-9][A-Z0-9',+ -]{0,40}", x)]
    tries = [clean(' '.join(lines[:k][::-1])) for k in range(1, len(caps) + 1) if all(x in caps for x in lines[:k])]
    for n in tries:
        if match(n, D): return n
    n = tries[0] if tries else ''; k = 1
    while k < len(tries) and (lines[k - 1].split()[0].lower() in CONNECT or lines[k].split()[-1].lower() in CONNECT): n = tries[k]; k += 1
    return n


def name_over(T, at):
    """The heading above a line."""
    before = T[max(0, at - 200):at].rstrip('\n').split('\n'); before = [x for x in before if x.strip()] or ['']; l = before[-1].strip() if before else ''
    if not re.sub(r'\W', '', l) and len(before) > 1: before.pop(); l = before[-1].strip()
    if l.startswith('#') and len(before) > 1 and before[-2].startswith('#'): l = f'{before[-2]} {l.lstrip("# ")}'      # a name over two lines
    n = re.sub(r'\*+|^#+ ', '', l).strip(' .')
    if not 2 < len(n) < 70 or re.search(r'[.!?:]$', l): return ''
    n = title(n.lower()) if sum(c.isupper() for c in n) > len(n.replace(' ', '')) / 2 else n
    n = joined_name(n); n = re.sub(r'^(.{4,}?) \1$', r'\1', n, flags=re.I); return title(n.lower()) if n != n.lower() and n == n.upper() else n


def until(T, a, starts, most=6000):
    """The text from a to the next thing or heading."""
    t = T[a:min(min([s for s in starts if s > a], default=len(T)), a + most)]; m = re.search(r'^#{1,3} (?!.*\d$)', t[5:], re.M)
    return t[:m.start() + 5] if m else t


def have():
    """What we have: (items, spells, feats), each {plain name: record}."""
    S, F, I = {}, {}, {}
    def walk(v):
        if isinstance(v, list): [walk(x) for x in v]
        elif isinstance(v, dict):
            if isinstance(v.get('n'), str) and 'l' in v and 's' in v: S.setdefault(plain(v['n']), v)
            elif isinstance(v.get('name'), str) and ('rarity' in v or 'attune' in v): I.setdefault(plain(v['name']), v)
            for k, x in v.items():
                if k == 'feats' and isinstance(x, list): [F.setdefault(plain(f['name']), f) for f in x if isinstance(f, dict) and f.get('name')]
                walk(x)
    for f in ('spells/spells.json', 'spells/oldspells.json', 'characters/players.json'): walk(load(WORLD / f, []))
    for f in sorted(PRIVATE.glob('*.pack.json')) + [PRIVATE / 'dm' / 'items.json']: walk(load(f, {}))
    for i in load(WORLD / 'rules/lookup.json')['items']: I.setdefault(plain(i['n']), {'name': i['n'], 'rarity': i.get('r', ''), 'attune': None})
    for k, (n, _) in items().items(): I.setdefault(k, {'name': n, 'rarity': '', 'attune': None})
    return I, S, F


RENAMED_ = {'dancing sword': 'dancing weapon', 'sword of sharpness': 'weapon of sharpness', 'vorpal sword': 'vorpal weapon', 'sword of life stealing': 'weapon of life stealing', "heward's handy haversack": 'handy haversack', "keoghtom's ointment": "restorative ointment (keoghtom's ointment)", 'instrument of the bards': 'instrument of the bards'}     # 2014 names of items the site has under their 2024 name


RENAMED_.update({"bigby's hand": 'arcane hand', "nystul's magic aura": "arcanist's magic aura", "tasha's hideous laughter": 'hideous laughter', "melf's acid arrow": 'acid arrow', "evard's black tentacles": 'black tentacles',
                 "leomund's tiny hut": 'tiny hut', "leomund's secret chest": 'secret chest', "mordenkainen's faithful hound": 'faithful hound', "mordenkainen's magnificent mansion": 'magnificent mansion', "mordenkainen's private sanctum": 'private sanctum',
                 "mordenkainen's sword": 'arcane sword', "otiluke's resilient sphere": 'resilient sphere', "otiluke's freezing sphere": 'freezing sphere', "otto's irresistible dance": 'irresistible dance', "rary's telepathic bond": 'telepathic bond',
                 "tenser's floating disk": 'floating disk', "drawmij's instant summons": 'instant summons', "tasha's caustic brew": 'caustic brew', "tasha's mind whip": 'mind whip', "melf's minute meteors": 'minute meteors'})
RENAMED = {plain(k): plain(v) for k, v in RENAMED_.items()}


def match(n, D):
    p = plain(n); p = RENAMED[p] if p not in D and RENAMED.get(p) in D else p
    if p in D or not p: return D.get(p)
    k = max((k for k in D if k[:1] == p[:1] and abs(len(k) - len(p)) < 3), key=lambda k: SequenceMatcher(None, k, p).ratio(), default='')
    if k and SequenceMatcher(None, k, p).ratio() > .92 and re.findall(r'\d+', k) == re.findall(r'\d+', p): return D[k]
    sq = lambda s: re.sub(r'[^a-z0-9]', '', s.replace('rn', 'm')); q = sq(p)      # a misread letter or lost spaces: "dispel magie", "gustofwind", "spider cumb"
    if len(q) < 7: return None
    k = max((k for k in D if k[:1] == p[:1] and abs(len(sq(k)) - len(q)) <= 2), key=lambda k: SequenceMatcher(None, sq(k), q).ratio(), default='')
    return D[k] if k and SequenceMatcher(None, sq(k), q).ratio() >= .88 and re.findall(r'\d+', k) == re.findall(r'\d+', p) else None


def item(m, n, I):
    h = smooth(m[1].replace('\n', ' ')).strip(' .'); r = re.search(rf'\b((?:{RARE})\b[^()]*)', re.sub(r'\bvery rare\b', 'very rare', h, flags=re.I), re.I); v = re.search(r'\bvery rare\b[^()]*', h, re.I)
    if v and v.start() <= r.start(): r = v
    a = re.search(r'\(requires attunement ?([^)]*)\)?', h, re.I); ours = match(n, I)
    o = {'kind': h[:r.start()].strip(' ,(').lower(), 'rarity': re.sub(r'\s+', ' ', r[0]).strip(' ,').lower(), 'attune': (a[1].strip() or True) if a else False}
    if ours:
        o['differs'] = []; was = str(ours.get('rarity') or '').lower().split(' (')[0]
        if was and was != o['rarity'].split(' (')[0]: o['differs'].append(f'rarity: ours {was}, book {o["rarity"]}')
        if ours.get('attune') is not None and bool(ours['attune']) != bool(o['attune']): o['differs'].append(f'attunement: ours {ours["attune"]}, book {o["attune"]}')
    return o, ours


def spell(m, n, S, raw):
    o = {'l': 0 if m[4] else int((m[1] or m[5]).replace('l', '1')), 's': (m[2] or m[3] or m[6]).capitalize(), 'rit': 'ritual' in (m[7] or '').lower()}; ends = 0
    for q, w in LINES.items():      # each up to the next label, wherever the lines broke
        x = re.search(rf'\b{w}\W*?:?\W+' + (f'({VALUE[q]})' if q in VALUE else rf'(.+?)(?=\W*\b(?:{"|".join(LINES.values())})\b|\n\n|$)'), raw[:900], re.S | re.I)
        if x: o[q] = re.sub(r'\bft$', 'ft.', smooth(x[1].replace('\n', ' ')).strip(' .*')); ends = max(ends, x.end())
    miss = [f'no {w.replace("?", "").lower()}' for q, w in LINES.items() if not o.get(q)]
    if miss: o['look'] = miss
    comp, last = o.get('comp', ''), o.get('d', ''); mat = re.search(r'\((.*)\)', comp); o['mat'] = mat[1] if mat else ''; o['comp'] = re.sub(r' ?\(.*', '', comp)
    o['conc'] = 'concentration' in last.lower(); last = re.sub(r'^Concentration,? ?', '', last, flags=re.I).strip(); o['d'] = last[:1].upper() + last[1:]
    c = re.search(r'\(([A-Z][a-z]+(?:, [A-Z][a-z]+)*)\)', m[7] or ''); o['c'] = [x.lower() for x in c[1].split(', ')] if c and m[5] else []; raw = raw[ends:]; ours = match(n, S)
    up = re.search(r'(?:At Higher Levels|Using a Higher-Level Spell Slot|Cantrip Upgrade)\W+(.*)', raw, re.S | re.I)
    if up: o['up'] = mend(smooth(up[1])); raw = raw[:up.start()]
    if ours: o['differs'] = [f'{w}: ours {ours[q]}, book {o[q]}' for q, w in (('l', 'level'), ('s', 'school')) if ours.get(q) != o[q]]
    return o, ours, raw


def gather(bk):
    """{items, spells, feats}: each with name, page, the fixed fields, raw, have (our name for it) and differs."""
    T = unglue(bk.text.replace('’', "'")); I, S, F = have(); out = {'items': [], 'spells': [], 'feats': []}
    found = [(k, m, name_over(T, m.start())) for k, R in (('items', ITEM), ('spells', SPELL), ('feats', FEAT)) for m in R.finditer(T)]; starts = sorted({max(0, m.start() - len(n) - 6) for _, m, n in found if n})
    for k, m, n in found:
        better = names_over(T, m.start(), {'items': I, 'spells': S, 'feats': F}[k])
        if better and (not n or match(better, {'items': I, 'spells': S, 'feats': F}[k]) or len(better) > len(n)): n = better
        if not n: continue
        if not re.search(r'[A-Za-z]{3}', n) or re.fullmatch(rf'(?i)(?:{RARE}|effect|cold|fire|thunder|whip|\W|\d|[a-z]{{1,3}}\b)+.*\d.*|(?:{RARE})', n): continue
        raw = until(T, m.end(), starts); o = {'name': n, 'page': bk.page_at(m.start())['printed']}
        if k == 'items': more, ours = item(m, n, I)
        elif k == 'spells': more, ours, raw = spell(m, n, S, raw)
        else:
            ours = match(n, F); more = {'type': (m[1] or '').lower(), 'need': smooth(m[4] or re.sub(r'^\(Prerequisite: ?|\)$', '', m[2] or ''))}
            if m[3] and not ours and re.search(r'(?i)\b(?:eldritch )?invocations?\b|\binfusions?\b', T[max(0, m.start() - 4000):m.start()]): continue      # "Prerequisite:" also heads invocations and infusions
            if not ours and not re.search(r'\byou\b', raw[:1500], re.I): continue
        if ours: o['name'] = ours.get('name') or ours.get('n') or n
        o.update(more); o['raw'] = tail(mend(smooth(raw))); o['have'] = (ours or {}).get('name') or (ours or {}).get('n') or ''
        if o['raw'] and not any(plain(x['name']) == plain(n) for x in out[k]): out[k].append(o)
    return out
