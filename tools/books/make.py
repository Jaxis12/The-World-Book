# From a read book to a campaign or a template: the skeleton, a short brief per chapter, the comparison with the book, and putting it online.
# Nothing here writes story text. That's done by whoever follows the brief, in our own words; this checks that it was done right.
import hashlib, json, re, subprocess, sys, time
from collections import Counter, defaultdict
from common import CAMPAIGNS, DM, PRIVATE, ROOT, SHARED, TEMPLATES, book, campaign, creatures, load, plain, save, slugify
from facts import inside
import reader
from layout import known_items

TODO = 'TO WRITE'
RULES = '''## Rules (short; the long ones are in personal/books/dnd/campaigns/FORMAT.md)
- Only what the book has: nothing invented, fights exactly as printed, no advice on easier or harder. Not clear on the page: look at the picture (`python tools/books/book.py picture {id} <page>`), never guess.
- Our own words, always. Never the book's sentences or its read-aloud text. Numbers, names and facts are right as printed.
- `text` and `name` are safe for players. `secret` holds the rest: **Rooms**, DCs, treasure, what leads where. `read`: 40 to 110 words to say aloud, our own, no spoilers.
- People: **Who:** **Wants:** **Knows:** **How to play:** **Stats:** in that order, only what the book says.
- `page` is the printed page. Keep it on every bubble, monster and item.
- Change the prepared JSON with a small script, don't type it over. Replace every "{todo}".
'''


def pages_of(bk, a, z): return [p for p in bk.pages if p['printed'] and a <= p['printed'] <= z]


def fights_on(F, a, z, have=None):
    C = creatures(); out = []
    for m in inside(F['meets'], a, z):
        c = C.get(plain(m['name'])); out.append({'ref': c['slug'] if c else 'x-' + slugify(m['name']), **({} if c else {'name': m['name'].capitalize()}), 'n': m['n'] or 1, '_page': m['page'], '_sure': m['n'] is not None})
    return out


def ident(name, used):
    base = re.sub(r'[^a-z0-9]', '', re.sub(r'^(the|a|an) ', '', name.lower()))[:16] or 'spot'; base = base if len(base) > 1 else base + 'x'; k, i = base, 2
    while k in used: k = f'{base}{i}'; i += 1
    used.add(k); return k


MOST, FRONT = 14, 9      # bubbles directly in one bubble, and at the front (personal/books/dnd/campaigns/check.mjs)


def bubble(used, name, up, page, kind='place', tags=(), **more):
    return {'id': ident(name, used), 'up': up, 'type': kind, 'name': name[:80], 'aka': '', 'when': '', 'tags': [t[:30] for t in tags], 'color': '', 'text': TODO, 'read': TODO if kind == 'place' else '', 'secret': TODO, 'fights': [], 'page': page, **more}


def bundle(kids, most, used, up, tags, what):
    """No more than `most` bubbles side by side: neighbours go together in one that's named after the first and the last."""
    if len(kids) <= most: return kids, []
    size = max(8, -(-len(kids) // most)); new = []
    for k in range(0, len(kids), size):
        part = kids[k:k + size]
        if len(part) == 1: new.append(part[0]); continue
        g = bubble(used, f'{what}{part[0]["name"][:34]} to {part[-1]["name"][:34]}', up, part[0]['page'], 'group' if what else 'place', tags, secret=f'{TODO}\n' * (not what) + '**In here:** ' + ', '.join(f'[[{x["name"]}]]' for x in part)); [x.__setitem__('up', g['id']) for x in part]; new.append(g)
    return new, [g for g in new if g not in kids]


def facts_of(x, link):
    """What the book has in a place, as short lines for the DM. Facts only."""
    L = [('Checks', ', '.join(x['checks'])), ('Treasure', ', '.join(x['money'])), ('Items', ', '.join(x['items'])), ('Look for', ', '.join(x['look'])), ('Leads to', ', '.join(link(j) for j in x['to']))]
    return '\n'.join(f'**{k}:** {v}' for k, v in L if v)


def new_campaign(slug, b, title=None, levels=None):
    """personal/books/dnd/campaigns/<slug>/, laid out from the book: chapters, places with their foes, checks, items and treasure, people where they're met, what leads where, checklists, and a brief per chapter. What needs words says "TO WRITE"."""
    d = CAMPAIGNS / slug
    if d.exists(): raise SystemExit(f'{d} is there already')
    bk = reader.Book(b); F = load(bk.dir / 'facts.json'); C = creatures(); used, n = set(), 0
    if 'places' not in F: raise SystemExit(f'Read before the layout was there. First: book.py facts {b["id"]}')
    chs = [c for c in F['chapters'] if not re.match(r'(?:credits|contents|index|table of)', c['title'], re.I)]; P = F['places']; names = Counter(plain(x['name']) for x in P); taken = {plain(c['title']) for c in chs}; at = {}; full = {}
    if not chs: raise SystemExit(f'No chapters found. Write them in {bk.dir / "chapters.json"}: [{{"title": "...", "from": 1, "to": 20}}], then run facts again.')
    called = [x['name'] if names[plain(x['name'])] == 1 and plain(x['name']) not in taken else f'{x["name"]} ({x["n"] or "page " + str(x["page"])})' for x in P]; whose = defaultdict(list)
    for p in F['people']:
        if p['sure'] and p['place'] is not None: whose[p['place']].append(p)
    def foes_of(x): return [{'ref': c['slug'] if c else 'x-' + slugify(m['name']), **({} if c else {'name': m['name'].capitalize()}), 'n': m['n'] or 1} for m in x['foes'] for c in [C.get(plain(m['name']))]]
    save(d / 'meta.json', {'slug': slug, 'name': title or b['name'], 'levels': levels or [1, 1], 'from': b['name'], 'blurb': TODO, 'sources': [f'{b["name"]}, the owner’s own copy'], 'gaps': [], 'book': b['id']})
    files = []
    for i, c in enumerate(chs):
        tag = f'chapter {i + 1}'; top = bubble(used, c['title'], '', c['from'], 'lore' if re.match(r'(?:appendix|introduction|afterword|foreword)', c['title'], re.I) else 'place', [tag]); B, mine = [top], [k for k, x in enumerate(P) if x['chapter'] == c['title']]
        busy = lambda k: P[k]['foes'] or P[k]['checks'] or P[k]['items'] or P[k]['money'] or whose[k]; big = len(mine) > 12; groups = {}
        if big:      # a wing, level or house in one bubble: by the letter of the numbers, else by the heading they stand under
            for key in (lambda k: re.match(r'[A-Z]*', P[k]['n'])[0], lambda k: P[k]['under']):
                g = defaultdict(list); [g[key(k)].append(k) for k in mine]
                if 1 < len(g) <= MOST: groups = g; break
        for g in groups.values():
            if len(g) < 3: continue
            u = P[g[0]]['under'] or f'Areas {P[g[0]]["n"]} to {P[g[-1]]["n"]}'; h = bubble(used, u if plain(u) not in names and plain(u) not in taken else f'{u} (page {P[g[0]]["page"]})', top['id'], P[g[0]]['page'], tags=[tag]); taken.add(plain(u)); B.append(h); [full.__setitem__(k, h) for k in g]
        rooms = defaultdict(list)
        for k in mine:
            x = P[k]; up = full.get(k, top)
            if big and not busy(k): at[k] = up; rooms[up['id']].append(f'- {x["n"] + " " if x["n"] else ""}{x["name"]} (page {x["page"]})' + (': ' + ', '.join(x['look']) if x['look'] else '') + ('; to ' + ', '.join(P[j]['name'] for j in x['to']) if x['to'] else '')); continue
            foes = foes_of(x); q = bubble(used, called[k], up['id'], x['page'], tags=[tag, *([f'area {x["n"]}'] if x['n'] else [])], fights=[{'name': x['name'], 'note': f'{TODO}: what they do here, and whether it’s a fight at all.', 'foes': foes}] if foes else []); at[k] = q; q['_k'] = k; B.append(q)
        for x in list(B):
            if rooms.get(x['id']): x['secret'] += '\n**Rooms:**\n' + '\n'.join(rooms[x['id']][:40])
        met = [p for p in F['people'] if p['sure'] and (at.get(p['place']) in B if p['place'] is not None else c['from'] <= (p['page'] or 0) <= c['to'])]
        for p in met:
            up = at[p['place']] if p['place'] is not None else top; B.append(bubble(used, p['name'], up['id'], p['page'], 'person', [tag], secret=f'**Who:** {", ".join(q for q in (p["align"], p["who"]) if q)}\n**Wants:** {TODO}\n**Knows:** {TODO}\n**How to play:** {TODO}' + (f'\n**Stats:** {p["stats"]}' if p['stats'] else '')))
        for x in list(B):      # never too many side by side
            kids = [q for q in B if q['up'] == x['id']]; folk = [q for q in kids if q['type'] == 'person']
            if len(kids) > MOST and len(folk) > 2:
                g = bubble(used, f'People: {x["name"]}'[:80], x['id'], x['page'], 'group', [tag], text='The people who can be met here.', secret=', '.join(f'[[{q["name"]}]]' for q in folk)); B.append(g); _, more = bundle(folk, MOST, used, g['id'], [tag], 'People: '); B += more; [q.__setitem__('up', g['id']) for q in folk if q['up'] == x['id']]; kids = [q for q in B if q['up'] == x['id']]
            B += bundle(kids, MOST, used, x['id'], [tag], '')[1]
        foes = Counter(); [foes.update({m['name']: m['n'] or 1}) for k in mine for m in P[k]['foes']]; things = [q for k in mine for q in P[k]['items']]
        todo = [f'Read pages {c["from"]} to {c["to"]}'] + ([f'Have ready: {", ".join(f"{v} {k}" for k, v in foes.most_common(14))}'] if foes else []) + ([f'People to play: {", ".join(p["name"] for p in met[:14])}'] if met else []) + ([f'Items to hand out: {", ".join(dict.fromkeys(things[:14]))}'] if things else [])
        files.append([f'{i + 1:02d}-{slugify(c["title"])[:40].strip("-")}.json', B, [], [{'up': '', 't': 'list', 'title': f'{c["title"]}: checklist'[:80], 'items': [t[:280] for t in todo]}] if top['type'] == 'place' else []])
    show = {k: x for k, x in at.items() if '_k' in x and x['_k'] == k}; lead = lambda j: f'[[{called[j]}]]' if j in show else P[j]['name']; pairs = set()
    for k, x in at.items():
        t = facts_of(P[k], lead) if k in show else ''
        if t: x['secret'] += '\n' + t
        for j in P[k]['to']:
            a, z = x['id'], at[j]['id'] if j in at else x['id']
            if a != z and (z, a) not in pairs and (a, z) not in pairs: pairs.add((a, z)); next(f for f in files if x in f[1])[2].append({'a': a, 'b': z, 'label': 'leads to'})
    tops = [f[1][0] for f in files]; back = [t for t in tops if t['type'] == 'lore']; first = files[0]
    if len(tops) > FRONT and len(back) > 1:
        g = bubble(used, 'Introduction and appendices', '', back[0]['page'], 'lore', text='The front and the back of the book.', secret=', '.join(f'[[{x["name"]}]]' for x in back)); [x.__setitem__('up', g['id']) for x in back]; first[1].append(g); tops = [t for t in tops if t not in back] + [g]
    first[1].extend(bundle(tops, FRONT, used, '', [], '')[1])
    who = [f'- **{p["name"]}:** {", ".join(q for q in (p["align"], p["who"]) if q)} (page {p["page"]})' for p in F['people'] if p['sure']]
    first[3][:0] = [{'up': '', 't': 'note', 'title': t, 'text': x} for t, x in (('The story in short', TODO), ('How to run it', TODO), ('Levels and milestones', TODO), ('Session 0', TODO), ('Who’s who', '\n'.join(who[:45]) or TODO))]
    for f, B, S, N in files: save(d / f, {'bubbles': [{k: v for k, v in x.items() if k[0] != '_'} for x in B], 'strings': S, 'pins': N}); n += len(B)
    mon = []
    for x in F['blocks']:
        if x['ours']: continue
        t = re.match(r'(Tiny|Small|Medium|Large|Huge|Gargantuan)\s+([^,]+),\s*(.*)', x['size'], re.I); q = {'slug': 'x-' + slugify(x['name'] or f'creature {x["page"]}'), 'name': x['name'].title() if x['name'].isupper() else x['name'], 'size': (t[1] if t else 'Medium').title(), 'type': t[2] if t else TODO, 'align': t[3] if t else '', 'ac': int(x['ac'] or 0), 'hp': int(x['hp'] or 0), 'hpf': x['roll'], 'cr': x['cr'], 'traits': [], 'actions': [], 'sure': not x['odd'], 'from': b['name'], 'page': x['page'], 'note': f'{TODO}: speed, senses, traits and actions, page {x["page"]}'}
        if len(x['abil']) == 6: q['abil'] = x['abil']
        mon.append(q)
    save(d / 'monsters.json', {'monsters': mon})
    if mon: import sheet; sheet.fill(d, b, TODO, None)
    K = known_items(); ends = [(c['from'], c['to'], f[1][0]['id']) for c, f in zip(chs, files)]; goods = []
    for i in F['items']:
        if not i['pages']: continue
        k = K.get(plain(i['name'])) or i.get('own') or {}; where = list(dict.fromkeys(at[j]['id'] for j, x in enumerate(P) if j in at and i['name'] in x['items'])) or [z for a, e, z in ends if a <= i['pages'][0] <= e][:1]
        if where: goods.append({'name': i['name'], 'kind': k.get('kind') or TODO, 'rarity': k.get('rarity') or '', 'attune': bool(k.get('attune')), 'd': k.get('d') or TODO, 'where': where, 'how': f'page {", ".join(map(str, i["pages"][:6]))}', 'sure': True, 'page': (i.get('own') or {}).get('page') or i['pages'][0]})
    save(d / 'items.json', {'items': goods}); save(d / 'maps.json', {'maps': []}); briefs(slug, b)
    print(f'{d.relative_to(PRIVATE.parent) if PRIVATE.parent in d.parents else d}: {len(chs)} chapters, {n} bubbles ({sum(x["type"] == "person" for f in files for x in f[1])} people), {sum(len(x["fights"]) for f in files for x in f[1])} fights, {len(pairs)} connections, {len(mon)} new creatures, {len(goods)} items. Next: work through briefs/, one chapter at a time.')


def briefs(slug, b):
    """One sheet per chapter with all that's needed to do it: which pages, which facts, what's open. Whoever writes reads those pages and nothing else."""
    bk = reader.Book(b); F = load(bk.dir / 'facts.json'); C = campaign(slug); d = C['dir'] / 'briefs'; where = place(C, bk, F); sheet = (bk.dir / 'facts.md').read_text(encoding='utf8'); parts = re.split(r'(?m)^(?=## )', sheet)[1:]; made = 0
    from checklist import marks
    M = defaultdict(list)
    for f, name, w, s in marks(C): M[name].append(f'{w + ": " if w else ""}{s}')
    for i, c in enumerate(c for c in F['chapters'] if not re.match(r'(?:credits|contents|index|table of)', c['title'], re.I)):
        P = pages_of(bk, c['from'], c['to']); mine = [x for x in C['bubbles'] if c['from'] <= (x.get('page') or where.get(x['id'], (0,))[0]) <= c['to']]; bad = [p for p in P if p['flag'] in ('hard to read', 'picture only')]
        L = [f'# {C["meta"]["name"]}: {c["title"]} (pages {c["from"]} to {c["to"]}, about {sum(p["words"] for p in P)} words)', '', f'Read: {bk.dir.as_posix()}/pages/p{c["from"]:03d}.txt to p{c["to"]:03d}.txt. Write in {C["dir"].as_posix()}/.']
        if bad: L.append('Look at the picture of page ' + ', '.join(str(p['printed']) for p in bad) + ' if something there matters.')
        L += ['', RULES.format(id=b['id'], todo=TODO), *(p.strip() + '\n' for p in parts if p.startswith(f'## {c["title"]} (pages {c["from"]} to')), f'## Our bubbles for it ({len(mine)})', '']
        L += [f'- {x["name"]} ({x["file"]}, {x["id"]}, page {x.get("page") or where[x["id"]][0]})' + (f': {TODO}' if TODO in json.dumps(x) else '') + ''.join(f'\n  - open: {s}' for s in M.get(x['name'], [])) for x in mine]
        maybe = [p for p in F.get('people', []) if not p['sure'] and c['from'] <= (p['page'] or 0) <= c['to']]; rooms = [a for a in F['areas'] if a['page'] and c['from'] <= a['page'] <= c['to']]
        if maybe: L += ['', '## Maybe people too (make a bubble for those who matter)', ''] + [f'- {p["name"]}, page {p["page"]}, {p["times"]} times' for p in maybe]
        if len(rooms) > 3: L += ['', '## Map', '', f'{len(rooms)} numbered places. Look at the book’s map for which rooms join (`book.py picture {b["id"]} <page>`), and lay out our own in `maps.json`: never its shapes.']
        save(d / f'{i + 1:02d}.md', '\n'.join(L) + '\n'); made += 1
    return made


# ---------------------------------------------------------------- comparing with the book
def place(C, bk, F):
    """On which page each bubble is, as far as its name says so: {id: (page, how)}."""
    A = defaultdict(list); [A[plain(a['name'])].append(a['page']) for a in F['areas'] if a['page']]; heads = defaultdict(list); T = bk.text.replace('’', "'"); low = T.lower(); out = {}
    for m in re.finditer(r'^#+ (.+)$', T, re.M): heads[plain(re.sub(r'^[A-Z]{0,2}\d+[a-z]?[.:]\s*', '', m[1]))].append(bk.page_at(m.start())['printed'])
    first = F['chapters'][0]['from'] if F['chapters'] else 1
    for x in C['bubbles']:
        if x.get('page'): out[x['id']] = (x['page'], 'set'); continue
        for n in [x['name'], *str(x.get('aka') or '').split(',')]:
            p = plain(re.sub(r'^the ', '', n.strip(), flags=re.I))
            if len(p) < 3: continue
            hit = [q for k in (p, 'the ' + p) for q in A.get(k, []) + heads.get(k, []) if q and q >= first]
            if hit: out[x['id']] = (hit[0], 'heading'); break
        else:
            n = x['name'].lower().replace('’', "'"); at = Counter(q for q in (bk.page_at(m.start())['printed'] for m in re.finditer(r'\b' + re.escape(n) + r'\b', low)) if q and q >= first) if len(n) > 3 else {}
            if at: out[x['id']] = (min(q for q, k in at.items() if k == max(at.values())), 'named most')
    return out


SMALL_ = set('of the a an and or to in on at for by with from is it its as be that this'.split())
_SP = []
def SPELLS():
    """Every word of every spell name, and the words of a spell list ("cantrips at will", "3rd level 2 slots")."""
    if not _SP:
        s = set('cantrip cantrips at will level slot slots each day st nd rd th'.split())
        s |= set('one two three four five six seven eight multiattack attack attacks makes rapier dagger daggers shortsword longsword scimitar mace club spear javelin bow shortbow longbow crossbow claw claws bite tentacle tentacles slam hand crossbow handaxe greataxe greatsword warhammer trident whip sling'.split())
        for f in ('docs/worlds/dnd/spells/spells.json', 'docs/worlds/dnd/spells/oldspells.json', 'docs/worlds/dnd/rules/lookup.json'):
            try: D = json.loads((ROOT / f).read_text(encoding='utf8'))
            except (OSError, ValueError): continue
            for o in (D if isinstance(D, list) else D.get('spells') or D.get('items', [])): s |= set(re.findall(r"[a-z0-9']+", str(o.get('n') or o.get('name', '')).lower()))
        _SP.append(s - set('of the a an and or to in on at for by with from is it its as be that this'.split()))
    return _SP[0]


def copied(ours, book_text, n=9):
    """Passages of ours that are word for word in the book: [(where, words)]. Game wording such as "makes a DC 15 Wisdom saving throw" doesn't count."""
    W = re.findall(r"[a-z0-9']+", book_text.lower().replace('’', "'")); seen = {hash(tuple(W[i:i + n])) for i in range(len(W) - n + 1)}; out = []
    RULE = set('dc saving throw check takes damage half hit points feet foot melee ranged weapon attack reach target turn success failed failure advantage disadvantage strength dexterity constitution intelligence wisdom charisma perception investigation magic level spell attuned rest creature creatures action bonus armor class'.split())
    for where, t in ours:
        t = re.sub(r'"([^"\n]{1,140})"|“([^”\n]{1,140})”', lambda m: m[0] if len((m[1] or m[2]).split()) >= 15 else ' ', str(t or ''))      # a short quotation, such as a rhyme the players must say, may stand
        W0 = re.findall(r"[A-Za-z0-9']+", re.sub(r'\*\*|\[\[(?:[^\]|]*\|)?|\]\]', '', t).replace('’', "'")); w = [x.lower() for x in W0]; i = 0
        while i <= len(w) - n:
            if hash(tuple(w[i:i + n])) in seen:
                j = i + n
                while j < len(w) and hash(tuple(w[j - n + 1:j + 1])) in seen: j += 1
                bit = w[i:j]; spells = SPELLS()
                big = [x for x in W0[i:j] if x.lower() not in SMALL_]; names = sum(x[:1].isupper() or x.isdigit() for x in big) >= .6 * max(1, len(big))      # a list of names or titles ("the Peaks of Flame and the Valley of Lost Honor") is facts, not the book's prose
                if not names and sum(x in RULE or x.isdigit() or x in spells for x in bit) < .4 * (j - i): out.append((where, ' '.join(bit)))      # a spell list is game wording too
                i = j
            else: i += 1
    return out


def texts(C):
    for b in C['bubbles']:
        for k in ('text', 'read', 'secret'): yield f'{b["name"]}, {k}', b.get(k)
        for f in b.get('fights') or []: yield f'{b["name"]}, fight {f["name"]}', f.get('note')
    for p in C['pins']: yield f'pin {p.get("title")}', (p.get('text') or '') + ' '.join(i if isinstance(i, str) else i.get('t', '') for i in p.get('items') or [])
    for i in C['items']: yield f'item {i["name"]}', i.get('d')
    for m in C['monsters']:
        for k in ('traits', 'actions', 'bonus', 'reactions', 'legendary'):
            for e in m.get(k) or []: yield f'creature {m["name"]}, {e.get("n")}', e.get('d')


def compare(slug, b, write_pages=False):
    """Our campaign beside its book. Only the differences are listed, so only those need reading."""
    C = campaign(slug); bk = reader.Book(b); F = load(bk.dir / 'facts.json'); where = place(C, bk, F); names = {c['slug']: c['name'] for c in creatures().values()}; R = {}
    all_text = plain(' '.join(str(t or '') for w, t in texts(C) if not re.search('checklist$|Who’s who$|: ready$', w)) + ' ' + ' '.join(f'{x["name"]} {x.get("aka") or ""}' for x in C['bubbles'])); have = f' {all_text} '
    R['Places in the book that we don’t name'] = [f'{a["n"]} {a["name"]} (page {a["page"]})' for a in F['areas'] if f' {plain(re.sub("^the ", "", a["name"], flags=re.I))} ' not in have]
    foes = defaultdict(list)
    for x in C['bubbles']:
        for f in x.get('fights') or []:
            for q in f['foes']: foes[plain(re.sub(r' \(.*', '', q.get('name') or names.get(q.get('ref'), q.get('ref', '').replace('x-2014-', '').replace('x-', ''))))].append((x, f, q)); foes[plain(names.get(q.get('ref'), ''))].append((x, f, q))
    met = defaultdict(list); [met[plain(m['name'])].append(m) for m in F['meets'] if m['page']]
    R['People in the book that we don’t name'] = [f'{p["name"]} (page {p["page"]})' for p in F.get('people', []) if p['sure'] and f' {plain(p["name"])} ' not in have]
    R['Creatures the book has in a place, and we in no fight or text'] = [f'{k}: ' + ', '.join(f'{m["n"] or "?"} on page {m["page"]}' for m in v[:6]) for k, v in sorted(met.items()) if k not in foes and not any(f' {w} ' in have for w in forms(k))]
    R['Numbers of foes to compare'] = sorted({f'{x["name"]}, {f["name"]}: we have {q.get("n", 1)} {k}, page {p} says {", ".join(sorted({str(m["n"]) for m in near}))}' for k, v in foes.items() if k in met for x, f, q in v for p in [where.get(x['id'], (0,))[0]] for near in [[m for m in met[k] if abs(m['page'] - p) <= 1 and m['n']]] if near and all(m['n'] != q.get('n', 1) for m in near)})
    R['Foes of ours that the book never names'] = sorted({f'{x["name"]}, {f["name"]}: {k}' for k, v in foes.items() if k and not any(f' {w} ' in f' {plain_book(bk)} ' for w in forms(k)) for x, f, q in v})
    own = {plain(m['name']): m for m in C['monsters']}; R['Stat blocks'] = []
    for s in F['blocks']:
        m = own.get(plain(s['name'])); d = s['differs'] if not m else {k: [m.get(k), s[k]] for k in ('hp', 'ac', 'cr') if s[k] and str(m.get(k)) != str(s[k])}
        if d: R['Stat blocks'].append(f'{s["name"]} (page {s["page"]}): ' + ', '.join(f'{k} ours {v[0]}, book {v[1]}' for k, v in d.items()))
        elif not m and not s['ours']: R['Stat blocks'].append(f'{s["name"] or "?"} (page {s["page"]}): we don’t have it')
        if s['odd']: R['Stat blocks'].append(f'{s["name"] or "?"} (page {s["page"]}): hard to read ({", ".join(s["odd"])}), look at the picture')
    PT = plain_book(bk); R['Items of ours that the book never names'] = [i['name'] for i in C['items'] if plain(re.sub(r' \(.*', '', i['name'])) not in PT]
    R['Magic items in the book that we don’t have'] = [f'{i["name"]} (page {", ".join(map(str, i["pages"][:4]))})' for i in F['items'] if plain(i['name']) not in {plain(x['name']) for x in C['items']} and f' {plain(i["name"])} ' not in have]
    dcs = defaultdict(set); [dcs[x['page']].add(x['dc']) for x in F['checks'] if x['page']]; R['DCs of ours that aren’t on the page'] = []
    for x in C['bubbles']:
        p = where.get(x['id'], (0,))[0]; near = set().union(*(dcs.get(q, set()) for q in range(p - 1, p + 4))) if p else set()
        odd = sorted({int(n) for n in re.findall(r'\bDC (\d{1,2})', f'{x.get("secret")} {" ".join(f.get("note") or "" for f in x.get("fights") or [])}')} - near)
        if p and odd: R['DCs of ours that aren’t on the page'].append(f'{x["name"]} (page {p}): DC {", ".join(map(str, odd))}')
    R['Word for word from the book: rewrite'] = [f'{w}: “{t}”' for w, t in copied(texts(C), bk.text)]
    R['Still to write'] = [f'{x["name"]} ({x["file"]})' for x in C['bubbles'] if TODO in json.dumps({k: v for k, v in x.items() if k != 'file'})] + [f'creature {m["name"]}' for m in C['monsters'] if TODO in json.dumps(m)] + [f'item {i["name"]}' for i in C['items'] if TODO in json.dumps(i)] + [f'pin {p.get("title")}' for p in C['pins'] if TODO in json.dumps(p)] + (['meta.json'] if TODO in json.dumps(C['meta']) else [])
    R['Bubbles without a page'] = [x['name'] for x in C['bubbles'] if x['id'] not in where]
    n = {k: len(v) for k, v in R.items()}; L = [f'# {C["meta"]["name"]} beside {b["name"]}', '', 'Only what differs. Some lines are false alarms (a smudged scan, another name): look at the page, then change our text or leave it.', ''] + [f'- {k}: {v}' for k, v in n.items()]
    for k, v in R.items():
        if v: L += ['', f'## {k} ({len(v)})', ''] + [f'- [ ] {x}' for x in v]
    f = save(bk.dir / f'compare-{slug}.md', '\n'.join(L) + '\n')
    if write_pages:
        done = 0
        for g in sorted(C['dir'].glob('[0-9]*.json')):
            j = load(g); hit = [x for x in j.get('bubbles', []) if not x.get('page') and x['id'] in where]
            for x in hit: x['page'] = where[x['id']][0]; done += 1
            if hit: save(g, j)
        print(done, 'bubbles have their page now')
    return n, f


def forms(k):
    """A creature's name and its plurals: wolf, wolves."""
    return {k, k + 's', k + 'es', re.sub(r'y$', 'ies', k), re.sub(r'(?:f|fe)$', 'ves', k), re.sub(r'man$', 'men', k), re.sub(r'^swarm of', 'swarms of', k)}


_plain = {}
def plain_book(bk):
    if bk.b['id'] not in _plain: _plain[bk.b['id']] = plain(bk.text)
    return _plain[bk.b['id']]


# ---------------------------------------------------------------- templates
def new_template(name, b, a, z, group='dungeon', levels=''):
    bk = reader.Book(b); F = load(bk.dir / 'facts.json'); C = creatures(); L = [f'=== {name} | {group} | {levels or TODO} | {b["name"]} | {TODO}', f'# {name} ({group})', f'Players: {TODO}', '', f'Read aloud:\n{TODO}', '', f'DM:\n**From:** *{b["name"]}*, pages {a} to {z}.\n{TODO}', '']; A = inside(F['places'] if 'places' in F else F['areas'], a, z)
    for k, x in enumerate(A or [{'n': '', 'name': 'Place', 'page': a}]):
        L += [f'## {x["name"]} (place)', f'Players: {TODO}', '', f'Read aloud:\n{TODO}', '', f'DM:\n**Page:** {x["page"]}\n' + (facts_of(x, lambda j: F['places'][j]['name']) + '\n' if 'to' in x and facts_of(x, lambda j: '') else '') + TODO, '']; foes = [{'ref': c['slug'] if c else 'x-' + slugify(m['name']), 'name': c['name'] if c else m['name'].capitalize(), 'n': m['n'] or 1} for m in x['foes'] for c in [C.get(plain(m['name']))]] if 'foes' in x else fights_on(F, x['page'], x['page']) if not k or A[k - 1]['page'] != x['page'] else []
        if foes: L += [f'Fight: {x["name"]}', *(f'- {f["n"]} x {f.get("name") or next(c["name"] for c in C.values() if c["slug"] == f["ref"])}' for f in foes), f'Note: {TODO}: what they do here, and whether it’s a fight at all.', '']
    f = TEMPLATES / 'drafts' / f'{slugify(name)}.txt'
    if f.exists() or (TEMPLATES / f.name).exists(): raise SystemExit(f'{f.name} is there already')
    save(f, '\n'.join(L)); print(f'{f}: {len(A)} places prepared. Read {bk.dir.as_posix()}/pages/p{a:03d}.txt to p{z:03d}.txt, replace every "{TODO}", then: book.py template-done {f.stem}'); return f


def template_done(slug):
    f = TEMPLATES / 'drafts' / f'{slug}.txt'; t = f.read_text(encoding='utf8'); head = [x.strip() for x in t.split('\n')[0].replace('=== ', '').split('|')]; b = book(head[3]); bad = []
    if TODO in t: bad.append(f'{t.count(TODO)} times "{TODO}" left')
    bad += [f'word for word from the book, rewrite: “{x}”' for _, x in copied([(slug, t)], reader.Book(b).text)]
    if bad: raise SystemExit('Not done yet:\n- ' + '\n- '.join(bad))
    f.rename(TEMPLATES / f.name); print(f'{f.name} is a template now. Next: book.py ship')


# ---------------------------------------------------------------- checking, building, putting online
def run(*a, quiet=False, cwd=ROOT):
    t = time.time(); r = subprocess.run(a, cwd=cwd, capture_output=True, text=True, encoding='utf8', errors='replace'); out = (r.stdout + r.stderr).strip()
    if r.returncode: raise SystemExit(f'STOPPED at {" ".join(map(str, a[:4]))}:\n{out[-3000:]}')
    if not quiet: print(f'ok, {time.time() - t:.0f} s: {" ".join(map(str, a[1:4]))}' + (f': {out.splitlines()[-1][:160]}' if out else ''))
    return out


def packs():
    """Every private pack that goes online: {id: file}."""
    out = {}
    for f in sorted(DM.glob('*.json')): out[('dm-full-' + f.stem[5:]) if f.stem.startswith('book-') and not (DM / f'camp-{f.stem[5:]}.json').exists() else 'dm-' + f.stem] = f      # the rules and monster books (no campaign of their own) also go to players with full access
    if (PRIVATE / 'books.pack.json').exists(): out.update(parts(PRIVATE / 'books.pack.json', 'books-private'))      # spells, feats, items, options and rules of the books, for everyone who is signed in
    if '"filteredByBooks"' in (PRIVATE / 'official-books.pack.json').read_text(encoding='utf8') if (PRIVATE / 'official-books.pack.json').exists() else False: out['official-books-private'] = PRIVATE / 'official-books.pack.json'      # once a book took the place of some of its entries
    return out


def parts(f, id, most=1_500_000, keep=4):
    """A pack bigger than the database takes in one row (2,000,000 bytes) goes up as several packs: id, id-2, id-3. Each is a whole pack with part of every list,
    and the character builder reads them all. A part no longer needed goes up empty, so nothing stays twice."""
    if f.stat().st_size <= most: n = 1
    else: n = -(-f.stat().st_size // most)
    if n == 1 and not any((PRIVATE / '.parts' / f'{id}-{i}.json').exists() for i in range(2, keep + 1)): return {id: f}
    P = json.loads(f.read_text(encoding='utf8')); lists = [k for k, v in P.items() if isinstance(v, list)]; d = PRIVATE / '.parts'; d.mkdir(exist_ok=True); out = {}
    if n > keep: raise SystemExit(f'{f.name} needs {n} parts, more than {keep}')
    for i in range(1, keep + 1):
        part = {k: v for k, v in P.items() if k not in lists}; part['name'] = P.get('name', 'Pack') + ('' if i == 1 else f' ({i})')
        for k in lists: part[k] = P[k][(i - 1) * len(P[k]) // n:i * len(P[k]) // n] if i <= n else []
        g = d / (f'{id}.json' if i == 1 else f'{id}-{i}.json')
        if i > n and not g.exists(): continue
        t = json.dumps(part, ensure_ascii=False, separators=(',', ':'))
        if len(t.encode('utf8')) > 1_900_000: raise SystemExit(f'{g.name} is still too big ({len(t.encode()) // 1024} KB)')
        g.write_text(t, encoding='utf8'); out[id if i == 1 else f'{id}-{i}'] = g
    return out


def digest(f): return hashlib.sha256(f.read_bytes()).hexdigest()


def ship(slugs=(), online=False):
    """Check, build, test; with online also back up and send what changed. Stops at the first thing that's wrong, before anything goes up."""
    for s in slugs:
        C = campaign(s); run('node', 'personal/books/dnd/campaigns/check.mjs', s)
        if not (C['dir'] / 'checked.md').exists(): raise SystemExit(f'{s}: nobody checked it yet (checked.md). A second reading comes first.')
        if C['meta'].get('book'):
            n, f = compare(s, book(C['meta']['book']))
            if n['Still to write'] or n['Word for word from the book: rewrite']: raise SystemExit(f'{s}: see {f}')
    run('node', 'personal/books/dnd/build_dm.mjs'); run('node', 'personal/books/dnd/build_templates.mjs'); run('node', 'tests/run.mjs')
    sent = load(DM / '.online' / 'sent.json', {}); now = {k: digest(f) for k, f in packs().items()}; new = [k for k in now if sent.get(k) != now[k]]
    print(f'{len(new)} of {len(now)} packs changed: {", ".join(new) or "none"}')
    if not online or not new: print('Nothing sent.' + (' To send: book.py ship --online' if new else '')); return new
    day = SHARED / 'backups' / time.strftime('%Y-%m-%d'); day.mkdir(parents=True, exist_ok=True); f = day / f'before-{time.strftime("%H%M")}.sql'
    run('node', 'node_modules/wrangler/bin/wrangler.js', 'd1', 'export', 'world-book', '--remote', '--output', str(f), quiet=True, cwd=ROOT / 'cloud')
    if not f.exists() or f.stat().st_size < 1_000_000: raise SystemExit(f'The backup {f} looks too small. Nothing was sent.')
    print(f'backup: {f.name}, {f.stat().st_size // 1024} KB')
    for k in new:
        run('node', 'personal/load_pack.mjs', packs()[k].relative_to(SHARED).as_posix(), k, quiet=True); sent[k] = now[k]; save(DM / '.online' / 'sent.json', sent); print('sent', k)
    return new
