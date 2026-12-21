# Lays a book out the way our campaigns are built: every place with who and what is in it, the people, what leads where, and lists of everything.
# Only facts (names, numbers, pages). Story text isn't taken over: that's written in our own words afterwards.
import re
from bisect import bisect_right
from collections import Counter, defaultdict
from common import PRIVATE, WORLD, creatures, load, plain, save

# headings that are a part of a place or a chapter, not a place
PARTS = re.compile(r'^(?:treasure|development|creatures?|tactics|roleplaying\b.*|running\b.*|using\b.*|adjusting\b.*|awarding\b.*|experience\b.*|encounters?|random encounters?.*|general features|features|overview|background|adventure (?:hook|background|summary|overview).*|conclusion|introduction|what.?s next.*|traps?|secret doors?|ceilings?|doors?|light|lighting|actions?|reactions?|bonus actions?|legendary actions?|lair actions?|regional effects?|traits?|index|credits|contents|table of contents|map.*|sidebar.*|quests?|rumou?rs?|npcs?|important npcs?|locations?|keyed locations?|areas? of .*|special events?|character advancement|the story|story|level advancement|variant.*|dm.?s tip.*|additional .*|(?:first|second|third) .*|if the .*|when the .*|how .*|why .*|who .*|what .*)$', re.I)
ALIGN = r'(?:[LNC][GNE]|N|U|[Ll]awful [\w]+|[Nn]eutral(?: good| evil)?|[Cc]haotic \w+|[Uu]naligned|[Aa]ny alignment)'
NAME = r"[A-Z][\w'’-]+(?:\s+(?:of|the|von|van|de|du|d['’]))?(?:\s+[A-Z][\w'’-]+){0,3}"
PERSON = re.compile(r'(?:\*\*)?(' + NAME + r')(?:\*\*)?,?\s*\((' + ALIGN + r')\b[ ,]*([^)]{0,90})\)')
CUE = r"(?:says|asks|wants|knows|offers|believes|tells|told|hopes|fears|explains|claims|hates|loves|lives|promises|refuses|remembers|suspects|agrees|replies|hired|hires|rewards)"
LOOK = [('a trap', r'\btraps?\b|\btripwire|\bpressure plate'), ('a secret door', r'\bsecret (?:door|passage|panel)|\bconcealed door'), ('something locked', r'\blocked\b|\bpadlock'), ('a way down or up', r'\bstairs?\b|\bstaircase|\bladder|\btrapdoor'), ('darkness', r'\b(?:pitch.?)?dark(?:ness)?\b(?!vision)')]


def spots(bk, F):
    """Every place: the numbered ones, and in chapters without numbers the headings. Each with its own piece of the text."""
    T = bk.text; start = {p['printed']: p['at'] for p in bk.pages if p['printed']}; out = []; stat = sorted(b['at'] for b in F['blocks']); names = {plain(b['name']) for b in F['blocks'] if b['name']}
    heads = [(m.start(), len(m[1]), m[2].strip('* ')) for m in re.finditer(r'^(#+) (.+)$', T, re.M)]; numbered = {a['at'] for a in F['areas']}
    for c in F['chapters']:
        a = start.get(c['from'], 0); z = min([s for p, s in start.items() if p > c['to']], default=len(T)); here = [x for x in F['areas'] if x['page'] and a <= x['at'] < z]
        mine = [{'n': x['n'], 'name': x['name'], 'page': x['page'], 'at': x['at']} for x in here]
        if len(here) < 2 and not re.match(r'(?:appendix|introduction|index|credits|contents|table of)', c['title'], re.I):
            for at, lv, t in heads:
                p = plain(t)
                if a <= at < z and at not in numbered and 3 < len(t) < 50 and not PARTS.match(t) and p not in plain(c['title']) and p not in names and not re.search(r'[.!?:]$|\d$', t) and not any(plain(x['name']) == p for x in mine):
                    mine.append({'n': '', 'name': t.title() if t.isupper() else t, 'page': bk.page_at(at)['printed'], 'at': at})
            mine.sort(key=lambda x: x['at'])
        for i, x in enumerate(mine):
            stop = [z, *(m['at'] for m in mine[i + 1:i + 2]), *(s for s in stat[bisect_right(stat, x['at']):][:1]), *(at for at, lv, t in heads if lv == 1 and at > x['at'])]; under = [t for at, lv, t in heads if a <= at < x['at'] and at not in numbered and not PARTS.match(t) and plain(t) not in plain(c['title'])]
            out.append({**x, 'end': min(stop), 'chapter': c['title'], 'under': under[-1] if under else ''})
    return out


def known_items():
    """What we already have written about an item: {plain name: {kind, rarity, attune, d}}."""
    out = {plain(i['n']): {'kind': i['k'].lower(), 'rarity': (i.get('r') or '').lower(), 'attune': bool(re.search(r'requires attunement', i.get('k', '') + i.get('d', '')[:200], re.I) or i.get('a')), 'd': i['d']} for i in load(WORLD / 'rules' / 'lookup.json')['items']}
    out['potion of healing'] = {'kind': 'potion', 'rarity': 'common', 'attune': False, 'd': 'Whoever drinks it regains 2d4 + 2 Hit Points.'}
    for i in load(PRIVATE / 'items-library.pack.json', {}).get('items', []) if (PRIVATE / 'items-library.pack.json').exists() else []: out.setdefault(plain(i['name']), {'kind': i.get('kind') or '', 'rarity': i.get('rarity') or '', 'attune': bool(i.get('attune')), 'd': i.get('d') or ''})
    return out


def people(bk, F, places):
    """Named people. `sure`: the book gives them an alignment in brackets. The others only behave like people in a sentence, so somebody has to look."""
    T = bk.text; C = creatures(); by_len = sorted((k for k in C if len(k) > 2), key=len, reverse=True); own = {plain(b['name']): 'x-' + plain(b['name']).replace(' ', '-') for b in F['blocks'] if b['name'] and not b['ours']}; out = {}
    lone = {plain(x['name']) for x in places} | {plain(c['title']) for c in F['chapters']} | set(C) | set(own) | {plain(i['name']) for i in F['items']}
    for m in PERSON.finditer(T):
        n = re.sub(r"\s+", ' ', m[1]).strip(); d = re.sub(r'\*|\s+', ' ', m[3]).strip(' ,'); d = re.sub(r' +', ' ', d); said = f' {plain(m[3])} '; ref = next((k for k in [*own, *by_len] if f' {k} ' in said), None)
        out.setdefault(plain(n), {'name': n, 'align': m[2], 'who': d, 'stats': C[ref]['name'] if ref in C else ref.title() if ref else '', 'sure': True, 'at': m.start()})
    seen = Counter(); first = {}
    for m in re.finditer(r"(?<![.!?:#*“\"\n] )(?<!^)\b(" + NAME + r")(?=(?:['’]s)?\s+" + CUE + r'\b)', T):
        n = re.sub(r'\s+', ' ', m[1]); k = plain(n)
        if k in lone or len(k) < 3 or n.split()[0] in ('The', 'A', 'An', 'If', 'When', 'She', 'He', 'They', 'It', 'This', 'That', 'Each', 'Any', 'Who', 'What', 'Nobody', 'Everyone', 'Someone', 'DM'): continue
        seen[k] += 1; first.setdefault(k, (n, m.start()))
    for k, (n, at) in first.items():
        whole = len(re.findall(r'\b' + re.escape(n) + r'\b', T))
        if whole < 2 or any(f' {k} ' in f' {q} ' for q in [*out, *(f for f in first if f != k)]): continue
        out[k] = {'name': n, 'align': '', 'who': '', 'stats': '', 'sure': False, 'at': at}
    ends = sorted((x['at'], x['end'], i) for i, x in enumerate(places))
    for o in out.values():
        w = [m.start() for m in re.finditer(r'\b' + re.escape(o['name']) + r'\b', T)]; pg = Counter(bk.page_at(i)['printed'] for i in w); o['pages'] = sorted(p for p in pg if p); o['times'] = len(w)
        # where they are met: the place that describes them, else the one that names them most
        inn = Counter(i for a, z, i in ends for p in w if a <= p < z); desc = next((i for a, z, i in ends if a <= o['at'] < z), None); o['place'] = desc if o['sure'] and desc is not None else inn.most_common(1)[0][0] if inn else None; o['page'] = bk.page_at(o['at'])['printed']
    return sorted(out.values(), key=lambda o: (not o['sure'], o['at']))


def own_items(bk, F):
    """Magic items the book describes itself: a name, and under it "Wondrous item, rare (requires attunement)"."""
    T = bk.text; have = {plain(i['name']) for i in F['items']}; out = []
    for m in re.finditer(r'^[#* ]*(.{3,60}?)[* ]*\n+[*_ ]*((?:Wondrous item|Weapon|Armor|Ring|Rod|Staff|Wand|Potion|Scroll)\b[^,\n]{0,40}), ((?:very )?rare|common|uncommon|legendary|artifact|unique|rarity varies)\b([^\n]{0,60})', T, re.M | re.I):
        n = m[1].strip('#* '); n = n.title() if n.isupper() else n
        if plain(n) in have: continue
        have.add(plain(n)); at = [q.start() for q in re.finditer(r'\b' + re.escape(n) + r'\b', T, re.I)] or [m.start()]
        out.append({'name': n, 'pages': sorted({p for p in (bk.page_at(i)['printed'] for i in at) if p}), 'at': at, 'own': {'kind': m[2].strip().lower(), 'rarity': m[3].lower(), 'attune': 'attunement' in m[4].lower(), 'page': bk.page_at(m.start())['printed']}})
    return out


def lay(bk, F):
    """F['places'] and F['people']: the whole book, sorted into where things are."""
    F['items'] += own_items(bk, F)
    P = spots(bk, F); T = bk.text; num = defaultdict(list); [num[x['n'].upper()].append(i) for i, x in enumerate(P) if x['n']]
    named = [(m.start(3), m.end(3)) for m in PERSON.finditer(T)]      # "(NG human veteran)" is who somebody is, not a foe in the room
    for i, x in enumerate(P):
        a, z = x['at'], x['end']; t = T[a:z]; foes = {}
        for m in F['meets']:
            for at, n in m.get('hits', []):
                if a <= at < z and not any(p <= at < q for p, q in named): foes[m['name']] = max(foes.get(m['name']) or 0, n or 0) or None
        x['foes'] = [{'name': k, 'n': n} for k, n in foes.items()]; x['checks'] = [f'DC {c["dc"]}' + (f' {c["what"]}' if c['what'] else '') for c in F['checks'] if a <= c['at'] < z]; x['checks'] = list(dict.fromkeys(x['checks']))
        x['items'] = [q['name'] for q in F['items'] if any(a <= at < z for at in q['at'])]; x['money'] = [f'{g["n"]:,} {g["coin"]}' for g in F['gold'] if a <= g['at'] < z]; x['look'] = [w for w, r in LOOK if re.search(r, t, re.I)]
        to = []
        for m in re.finditer(r'\bareas?\s+((?:[A-Z]{0,2}\d{1,3}[a-z]?(?:,? (?:and|or|to) |, )?)+)', t):
            for n in re.findall(r'[A-Z]{0,2}\d{1,3}[a-z]?', m[1]):
                near = [j for j in num.get(n.upper(), []) if P[j]['chapter'] == x['chapter'] and j != i]
                if near: to.append(min(near, key=lambda j: abs(j - i)))
        x['to'] = list(dict.fromkeys(to)); x['words'] = len(t.split())
    F['places'] = P; F['people'] = people(bk, F, P); return F


def contents(bk, F):
    """Everything in the book on one sheet: places, people, creatures, items, money, checks."""
    P = F['places']; C = {c['slug']: c for c in creatures().values()}; ours = {plain(c['name']): c for c in C.values()}; blk = {plain(b['name']): b for b in F['blocks']}; sure = [p for p in F['people'] if p['sure']]; maybe = [p for p in F['people'] if not p['sure']]
    met = defaultdict(lambda: [0, set()]); [(met[m['name']].__setitem__(0, met[m['name']][0] + (m['n'] or 1)), met[m['name']][1].add(m['page'])) for m in F['meets']]
    at = defaultdict(list); [at[n].append(x['name']) for x in P for n in x['items']]; pp = lambda s: ', '.join(map(str, sorted(q for q in s if q)[:8])); w = lambda i: f' in {P[i]["name"]}' if i is not None else ''
    L = [f'# Everything in {bk.b["name"]}', '', f'{len(F["chapters"])} chapters, {len(P)} places, {len(sure)} people for sure and {len(maybe)} to look at, {len(met)} kinds of creatures, {len(F["items"])} magic items ({sum("own" in i for i in F["items"])} only in this book)', '', '## Places', '']
    for c in F['chapters']:
        mine = [x for x in P if x['chapter'] == c['title']]; L += [f'### {c["title"]} (pages {c["from"]} to {c["to"]})', ''] + [f'- {x["n"] + " " if x["n"] else ""}{x["name"]} (page {x["page"]})' + ''.join(f'; {k}: {v}' for k, v in (('foes', ', '.join(f'{q["n"] or "?"} {q["name"]}' for q in x['foes'])), ('checks', ', '.join(x['checks'])), ('items', ', '.join(x['items'])), ('money', ', '.join(x['money'])), ('also', ', '.join(x['look'])), ('names', ', '.join(P[j]['name'] for j in x['to']))) if v) for x in mine] + ['']
    L += ['## People', ''] + [f'- {p["name"]} ({", ".join(q for q in (p["align"], p["who"]) if q)}), page {p["page"]}{w(p["place"])}' for p in sure] + (['', 'Maybe people (they do things in a sentence, but the book gives no alignment):', ''] + [f'- {p["name"]}, {p["times"]} times, pages {pp(p["pages"])}{w(p["place"])}' for p in maybe] if maybe else [])
    L += ['', '## Creatures', ''] + [f'- {k}: {n} in all, pages {pp(v)}' + ('' if k in ours or plain(k) in ours else ', only in this book' if plain(k) in blk else ', NOT FOUND') for k, (n, v) in sorted(met.items())]
    L += ['', '## New stat blocks', ''] + [f'- {b["name"] or "?"} (page {b["page"]})' + (f': look at {", ".join(b["odd"])}' if b['odd'] else '') for b in F['blocks'] if not b['ours']]
    L += ['', '## Magic items', ''] + [f'- {i["name"]}{" (only in this book)" if "own" in i else ""}, pages {pp(i["pages"])}' + (f', in {", ".join(at[i["name"]][:5])}' if at[i['name']] else '') for i in F['items']]
    f = save(bk.dir / 'contents.md', '\n'.join(L) + '\n'); return f, {'chapters': len(F['chapters']), 'places': len(P), 'people': len(sure), 'maybe people': len(maybe), 'creatures': len(met), 'new stat blocks': sum(not b['ours'] for b in F['blocks']), 'items': len(F['items'])}
