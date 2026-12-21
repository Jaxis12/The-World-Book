# From a read book to a campaign or a template: the skeleton, a short brief per chapter, the comparison with the book, and putting it online.
# Nothing here writes story text. That's done by whoever follows the brief, in our own words; this checks that it was done right.
import hashlib, json, re, subprocess, sys, time
from collections import Counter, defaultdict
from common import CAMPAIGNS, DM, PRIVATE, ROOT, TEMPLATES, book, campaign, creatures, items, load, plain, save, slugify
from facts import inside
import reader

TODO = 'TO WRITE'
RULES = '''## Rules (short; the long ones are in personal/campaigns/FORMAT.md)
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


def new_campaign(slug, b, title=None, levels=None):
    """personal/campaigns/<slug>/ with a bubble per chapter and per numbered place, the creatures filled in, and a brief per chapter."""
    d = CAMPAIGNS / slug
    if d.exists(): raise SystemExit(f'{d} is there already')
    bk = reader.Book(b); F = load(bk.dir / 'facts.json'); C = creatures(); used, home, n = set(), [], 0
    chs = [c for c in F['chapters'] if not re.match(r'(?:credits|contents|index|table of)', c['title'], re.I)]
    if not chs: raise SystemExit(f'No chapters found. Write them in {bk.dir / "chapters.json"}: [{{"title": "...", "from": 1, "to": 20}}], then run facts again.')
    save(d / 'meta.json', {'slug': slug, 'name': title or b['name'], 'levels': levels or [1, 1], 'from': b['name'], 'blurb': TODO, 'sources': [f'{b["name"]}, the owner’s own copy'], 'gaps': [], 'book': b['id']})
    for i, c in enumerate(chs):
        cid = ident(re.sub(r'^(?:chapter|part|episode|appendix)\s*\w+\s*[:.\-]?\s*', '', c['title'], flags=re.I) or c['title'], used); B = [{'id': cid, 'up': '', 'type': 'place', 'name': c['title'], 'aka': '', 'when': '', 'tags': [f'chapter {i + 1}'], 'color': '', 'text': TODO, 'read': TODO, 'secret': TODO, 'fights': [], 'page': c['from']}]
        A = inside(F['areas'], c['from'], c['to'])
        for k, a in enumerate(A):
            end = A[k + 1]['page'] if k + 1 < len(A) else c['to']; near = [m for m in fights_on(F, a['page'], a['page'])] if end == a['page'] or k + 1 == len(A) else fights_on(F, a['page'], max(a['page'], end - 1))
            foes = [{q: v for q, v in m.items() if q[0] != '_'} for m in near] if not any(x.get('page') == a['page'] for x in B[1:]) else []
            B.append({'id': ident(a['name'], used), 'up': cid, 'type': 'place', 'name': a['name'], 'aka': '', 'when': '', 'tags': [f'chapter {i + 1}', f'area {a["n"]}'], 'color': '', 'text': TODO, 'read': TODO, 'secret': TODO, 'fights': [{'name': a['name'], 'note': f'{TODO}: which of these are in this room (all that page {a["page"]} names).', 'foes': foes}] if foes else [], 'page': a['page']})
        save(d / f'{i + 1:02d}-{slugify(c["title"])[:40].strip("-")}.json', {'bubbles': B, 'strings': [], 'pins': []}); n += len(B); home.append((c, B))
    mon = []
    for x in F['blocks']:
        if x['ours']: continue
        t = re.match(r'(Tiny|Small|Medium|Large|Huge|Gargantuan)\s+([^,]+),\s*(.*)', x['size'], re.I); q = {'slug': 'x-' + slugify(x['name'] or f'creature {x["page"]}'), 'name': x['name'].title() if x['name'].isupper() else x['name'], 'size': (t[1] if t else 'Medium').title(), 'type': t[2] if t else TODO, 'align': t[3] if t else '', 'ac': int(x['ac'] or 0), 'hp': int(x['hp'] or 0), 'hpf': x['roll'], 'cr': x['cr'], 'traits': [], 'actions': [], 'sure': not x['odd'], 'from': b['name'], 'page': x['page'], 'note': f'{TODO}: speed, senses, traits and actions, page {x["page"]}'}
        if len(x['abil']) == 6: q['abil'] = x['abil']
        mon.append(q)
    save(d / 'monsters.json', {'monsters': mon}); known = {plain(v[0]): v for v in items().values()}
    save(d / 'items.json', {'items': [{'name': i['name'], 'kind': TODO, 'rarity': '', 'attune': False, 'd': TODO, 'where': [], 'how': f'page {", ".join(map(str, i["pages"][:6]))}', 'sure': True, 'page': i['pages'][0]} for i in F['items'] if i['pages']]})
    save(d / 'maps.json', {'maps': []}); briefs(slug, b)
    print(f'{d.relative_to(PRIVATE.parent) if PRIVATE.parent in d.parents else d}: {len(chs)} chapters, {n} bubbles prepared, {len(mon)} new creatures, {len(F["items"])} items. Next: work through briefs/, one chapter at a time.')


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


def copied(ours, book_text, n=9):
    """Passages of ours that are word for word in the book: [(where, words)]. Game wording such as "makes a DC 15 Wisdom saving throw" doesn't count."""
    W = re.findall(r"[a-z0-9']+", book_text.lower().replace('’', "'")); seen = {hash(tuple(W[i:i + n])) for i in range(len(W) - n + 1)}; out = []
    RULE = set('dc saving throw check takes damage half hit points feet foot melee ranged weapon attack reach target turn success failed failure advantage disadvantage strength dexterity constitution intelligence wisdom charisma perception investigation magic level spell attuned rest creature creatures action bonus armor class'.split())
    for where, t in ours:
        w = re.findall(r"[a-z0-9']+", re.sub(r'\*\*|\[\[(?:[^\]|]*\|)?|\]\]', '', str(t or '')).lower().replace('’', "'")); i = 0
        while i <= len(w) - n:
            if hash(tuple(w[i:i + n])) in seen:
                j = i + n
                while j < len(w) and hash(tuple(w[j - n + 1:j + 1])) in seen: j += 1
                if sum(x in RULE or x.isdigit() for x in w[i:j]) < .4 * (j - i): out.append((where, ' '.join(w[i:j])))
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
    all_text = plain(' '.join(str(t or '') for _, t in texts(C)) + ' ' + ' '.join(f'{x["name"]} {x.get("aka") or ""}' for x in C['bubbles'])); have = f' {all_text} '
    R['Places in the book that we don’t name'] = [f'{a["n"]} {a["name"]} (page {a["page"]})' for a in F['areas'] if f' {plain(re.sub("^the ", "", a["name"], flags=re.I))} ' not in have]
    foes = defaultdict(list)
    for x in C['bubbles']:
        for f in x.get('fights') or []:
            for q in f['foes']: foes[plain(re.sub(r' \(.*', '', q.get('name') or names.get(q.get('ref'), q.get('ref', '').replace('x-2014-', '').replace('x-', ''))))].append((x, f, q)); foes[plain(names.get(q.get('ref'), ''))].append((x, f, q))
    met = defaultdict(list); [met[plain(m['name'])].append(m) for m in F['meets'] if m['page']]
    R['Creatures the book has in a place, and we in no fight or text'] = [f'{k}: ' + ', '.join(f'{m["n"] or "?"} on page {m["page"]}' for m in v[:6]) for k, v in sorted(met.items()) if k not in foes and f' {k} ' not in have and f' {k}s ' not in have]
    R['Numbers of foes to compare'] = sorted({f'{x["name"]}, {f["name"]}: we have {q.get("n", 1)} {k}, page {p} says {", ".join(sorted({str(m["n"]) for m in near}))}' for k, v in foes.items() if k in met for x, f, q in v for p in [where.get(x['id'], (0,))[0]] for near in [[m for m in met[k] if abs(m['page'] - p) <= 1 and m['n']]] if near and all(m['n'] != q.get('n', 1) for m in near)})
    R['Foes of ours that the book never names'] = sorted({f'{x["name"]}, {f["name"]}: {k}' for k, v in foes.items() if k and f' {k} ' not in f' {plain_book(bk)} ' and f' {k}s ' not in f' {plain_book(bk)} ' for x, f, q in v})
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
    R['Still to write'] = [f'{x["name"]} ({x["file"]})' for x in C['bubbles'] if TODO in json.dumps({k: v for k, v in x.items() if k != 'file'})] + [f'creature {m["name"]}' for m in C['monsters'] if TODO in json.dumps(m)] + [f'item {i["name"]}' for i in C['items'] if TODO in json.dumps(i)] + (['meta.json'] if TODO in json.dumps(C['meta']) else [])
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


_plain = {}
def plain_book(bk):
    if bk.b['id'] not in _plain: _plain[bk.b['id']] = plain(bk.text)
    return _plain[bk.b['id']]


# ---------------------------------------------------------------- templates
def new_template(name, b, a, z, group='dungeon', levels=''):
    bk = reader.Book(b); F = load(bk.dir / 'facts.json'); C = creatures(); L = [f'=== {name} | {group} | {levels or TODO} | {b["name"]} | {TODO}', f'# {name} ({group})', f'Players: {TODO}', '', f'Read aloud:\n{TODO}', '', f'DM:\n**From:** *{b["name"]}*, pages {a} to {z}.\n{TODO}', '']; A = inside(F['areas'], a, z)
    for k, x in enumerate(A or [{'n': '', 'name': 'Place', 'page': a}]):
        L += [f'## {x["name"]} (place)', f'Players: {TODO}', '', f'Read aloud:\n{TODO}', '', f'DM:\n**Page:** {x["page"]}\n{TODO}', '']; foes = fights_on(F, x['page'], x['page']) if not k or A[k - 1]['page'] != x['page'] else []
        if foes: L += [f'Fight: {x["name"]}', *(f'- {f["n"]} x {f.get("name") or next(c["name"] for c in C.values() if c["slug"] == f["ref"])}' for f in foes), f'Note: {TODO}: which of these are in this room (all that page {x["page"]} names).', '']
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
    for f in sorted(DM.glob('*.json')): out['dm-' + f.stem] = f
    return out


def digest(f): return hashlib.sha256(f.read_bytes()).hexdigest()


def ship(slugs=(), online=False):
    """Check, build, test; with online also back up and send what changed. Stops at the first thing that's wrong, before anything goes up."""
    for s in slugs:
        C = campaign(s); run('node', 'personal/campaigns/check.mjs', s)
        if not (C['dir'] / 'checked.md').exists(): raise SystemExit(f'{s}: nobody checked it yet (checked.md). A second reading comes first.')
        if C['meta'].get('book'):
            n, f = compare(s, book(C['meta']['book']))
            if n['Still to write'] or n['Word for word from the book: rewrite']: raise SystemExit(f'{s}: see {f}')
    run('node', 'personal/build_dm.mjs'); run('node', 'personal/build_templates.mjs'); run('node', 'tests/run.mjs')
    sent = load(DM / '.online' / 'sent.json', {}); now = {k: digest(f) for k, f in packs().items()}; new = [k for k in now if sent.get(k) != now[k]]
    print(f'{len(new)} of {len(now)} packs changed: {", ".join(new) or "none"}')
    if not online or not new: print('Nothing sent.' + (' To send: book.py ship --online' if new else '')); return new
    day = PRIVATE / 'backups' / time.strftime('%Y-%m-%d'); day.mkdir(parents=True, exist_ok=True); f = day / f'before-{time.strftime("%H%M")}.sql'
    run('node', 'node_modules/wrangler/bin/wrangler.js', 'd1', 'export', 'world-book', '--remote', '--output', str(f), quiet=True, cwd=ROOT / 'cloud')
    if not f.exists() or f.stat().st_size < 1_000_000: raise SystemExit(f'The backup {f} looks too small. Nothing was sent.')
    print(f'backup: {f.name}, {f.stat().st_size // 1024} KB')
    for k in new:
        run('node', 'personal/load_pack.mjs', f'dm/{packs()[k].name}', k, quiet=True); sent[k] = now[k]; save(DM / '.online' / 'sent.json', sent); print('sent', k)
    return new
