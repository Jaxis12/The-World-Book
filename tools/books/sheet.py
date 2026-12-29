# From a read book to finished creatures, items, spells and feats with as little writing as possible. draft() does all a script can and leaves one short sheet; answers() takes the
# written part back, checks it, remembers the wording and drafts again; done() hands it over once nothing is open. Everything stays private (personal/books).
import hashlib, re
from collections import Counter
from common import DM, PDFS, READ, WORLD, load, pdf_of, plain, save, shelf
from facts import gather as facts_of
import reader, stats, things
from wording import Memory, alike, copied, numbers, plain_name, shape, shorts

PLURAL = {'items': 'magic items', 'spells': 'spells', 'feats': 'feats'}; MADE = PDFS / 'made'
key = lambda *x: hashlib.md5('|'.join(x).encode()).hexdigest()[:5]
HOW = '''Write the answers in a text file and give it back: `book.py words {id} <file>`. An answer starts with its id and a colon and may run over several lines. Own words, all numbers as on the page.
To put a creature right: `slug: hp 33; roll 6d8+6; ac 15; speed 30 ft., fly 60 ft.; abilities 1 2 3 4 5 6; size Large; type undead; passive 12; saves Dex +5; skills Stealth +4; languages Common; drop <entry>; move <entry> actions; say <entry> = <own wording, no semicolons>; ok`. "ok": looked at, it is as the book has it.'''


def book_of(b): bk = reader.Book(b); return bk, load(bk.dir / 'facts.json', False) or facts_of(bk)


def missed(bk, C):
    """Pages with an Armor Class line that no stat block the script took starts at: a block it couldn't take out. Pages in added.json's "pages" are done."""
    got = {c.get('at') for c in C}; done_ = set(load(bk.dir / 'added.json', {}).get('pages', []))
    at = [m.start() for m in re.finditer(r'(?im)(?:^|\*\*|\s)(?:[AÂ]rmou?r\s*C[l1I]ass|\bAC)(?:\*\*)?\W{0,3}[\dlIO](?: ?[\dlIO])?\b', bk.text)]
    return sorted({bk.page_at(a)['printed'] for a in at if not any(g is not None and abs(a - g) < 40 for g in got)} - done_ - {None})


def unnamed(bk, C, T):
    """Headings in the book with the name of a creature, spell or magic item we know, where the script took nothing out: [(kind, name, page)].
    A name in added.json ("names") is done, also when it turned out to be only a mention."""
    from common import creatures
    I, S, F = things.have(); K = {plain(c['name']): c for c in creatures().values()}; done_ = {plain(x) for x in load(bk.dir / 'added.json', {}).get('names', [])}
    got = {plain(c['name']) for c in C} | {plain(o['name']) for k in T for o in T[k]} | {plain(o.get('have') or '') for k in T for o in T[k]} | {plain(n) for c in C for n in [c.get('ours') or '']}
    text = things.unglue(bk.text.replace('’', "'")); out, seen = [], set()
    for m in re.finditer(r"(?m)^(?:#+ )?([A-Z0-9][A-Z0-9',:+ .()/-]{3,48})$", text):
        n = things.clean(m[1])
        if len(re.sub(r'[^A-Za-z]', '', n)) < 4: continue
        for kind, D in (('creature', K), ('spell', S), ('magic item', I)):
            o = D.get(plain(n)) or (things.match(n, D) if kind != 'creature' else None)
            if not o: continue
            name = o.get('name') or o.get('n'); p = plain(name)
            if p not in got and p not in done_ and p not in seen and plain(n) not in got: seen.add(p); out.append((kind, name, bk.page_at(m.start())['printed']))
            break
    return out


def draft(b, log=print):
    bk, F = book_of(b); M = Memory(); C = stats.draft(bk, F, M, pdf=pdf_of(b)); T = things.gather(bk); fix, words = load(bk.dir / 'fixes.json', {}), load(bk.dir / 'words.json', {}); groups, n = {}, Counter()
    C = [c for c in C if not fix.get(c['slug'], {}).get('skip')]
    for c in C:
        repair(c, fix.get(c['slug'], {}))
        for e in (e for k in stats.KINDS for e in c[k]):
            n[e['via']] += 1
            if e['via'] in ('attack', 'memory', 'free') and numbers(e['raw']) != numbers(e['desc']) and not fix.get(c['slug'], {}).get('ok'): c['look'].append(f'{e["name"]}: other numbers than the page')
            if e['via'] != 'open': continue
            w, s = shape(e['raw'], c['names']); g = next((g for g in groups.get(plain_name(e['name']), []) if len(g['slots']) == len(s) and alike(g['raw'], w)), None)
            if not g: g = {'id': 'w' + key(e['name'], ' '.join(w)), 'name': e['name'], 'text': e['raw'], 'raw': w, 'slots': s, 'names': c['names'], 'half': e['desc'], 'of': []}; groups.setdefault(plain_name(e['name']), []).append(g)
            g['of'].append(f'{c["name"]} ({c["page"]})')
    todo = [g for l in groups.values() for g in l]; new = [(k, o) for k in T for o in T[k] if not o['have']]
    for k, o in new: o['id'] = k[0] + key(o['name']); o['words'] = words.get(o['id'])
    save(bk.dir / 'creatures.json', {'id': b['id'], 'creatures': C, 'words': todo}); save(bk.dir / 'things.json', T); look, wait = [c for c in C if c['look']], [(k, o) for k, o in new if not o['words']]
    bad = [o for k in T for o in T[k] if o.get('look') or o.get('differs')]; L = [f'# {b["name"]}: what is left', '', HOW.replace('{id}', b['id']), '']
    gone, names = missed(bk, C), unnamed(bk, C, T)
    if names: L += [f'## Named in the book but not taken out ({len(names)})', '', 'Each is a heading with the name of something we know, but the script found no entry under it. Look at the page. If the thing itself is there: a creature goes into added.json like the pages above; a spell, item or feat into added.json too, under "spells", "items" or "feats" in the form of one in things.json (with its page; "words": {"d": your own wording}); if it is the same as ours, only its page under "pages_of" ({"spells": {"Fireball": 241}}). Then put its name in "names", also when it was only a mention.'.replace('{id}', b['id']), ''] + [f'- {k} **{n}**, page {p}' for k, n, p in names] + ['']
    if gone: L += [f'## Not found by the script ({len(gone)} pages)', '', 'These pages have an Armor Class line that no creature above starts at: a stat block the scan jumbled, or only a rule about armor. Look at each picture (`book.py picture {id} <page>`). Write every stat block there into personal/books/dnd/books/read/{id}/added.json, {"creatures": [...], "pages": [...]}: one entry per creature in the form of one in creatures.json (the fields slug x-{id}-<name>, name, page, size, type, alignment, ac, hp, hpRoll, speed, abilities, saves, skills, senses, passive, languages, cr, xp, and the lists traits, actions, bonus, reactions, legendary of {"name", "desc"}, all numbers as printed, every wording your own), and put the page in "pages" when it is done, also when there was nothing to add.'.replace('{id}', b['id']), '', ', '.join(map(str, gone)), '']
    if look: L += [f'## Look at these ({len(look)})', ''] + [f'- `{c["slug"]}` {c["name"]}, page {c["page"]}: {"; ".join(c["look"])}' for c in look] + ['']
    if bad: L += [f'## Items, spells and feats to look at ({len(bad)})', ''] + [f'- {o["name"]}, page {o["page"]}: {"; ".join(o.get("look", []) + o.get("differs", []))}' for o in bad] + ['']
    if todo: L += [f'## Words for creatures ({len(todo)})', '']
    for g in sorted(todo, key=lambda g: (-len(g['of']), g['name'])):
        more = f' and {len(g["of"]) - 4} more' if len(g['of']) > 4 else ''; L += [f'{g["id"]}: **{g["name"]}** · {", ".join(g["of"][:4])}{more}{" · the attack itself is written already: only add what follows it" if g["half"] else ""}', f'> {g["text"]}', '']
    for k in T:
        w = [o for q, o in wait if q == k]
        if w: L += [f'## Words for {PLURAL[k]} ({len(w)})', '']
        for o in w: L += [f'{o["id"]}: **{o["name"]}** ({o["page"]})', f'> {o["raw"]}'] + ([f'> Higher levels: {o["up"]}'] if o.get('up') else []) + ['']
    story = [f'{c["name"]}: {", ".join(c["left"])}' for c in C if c['left']]
    if story: L += ['## Left out, as it seems to be story and not a rule', '', *story, '']
    save(bk.dir / 'to-write.md', '\n'.join(L)); total = sum(n.values())
    r = {'creatures': len(C), 'creatures we don’t have': sum(not c['ours'] for c in C), 'traits and attacks': total, 'of them written by script': total - n['open'], 'wordings to write': len(todo), 'creatures to look at': len(look), 'pages to look at': len(gone), 'names to look at': len(names), **{PLURAL[k]: len(T[k]) for k in T}, **{f'new {PLURAL[k]}': sum(q == k for q, _ in new) for k in T}, 'of these to write': len(wait), 'letters to read': sum(len(g['text']) for g in todo) + sum(len(o['raw']) for _, o in wait)}
    if log: [log(f'{v:7}  {k}') for k, v in r.items() if v]; log(f'The sheet: {bk.dir / "to-write.md"}')
    return r


def repair(c, f):
    """What somebody saw on the page and put right."""
    c.update(f.get('set', {}))
    for n in f.get('drop', []):
        for k in stats.KINDS: c[k] = [e for e in c[k] if plain_name(e['name']) != plain_name(n)]
    for n, to in f.get('move', []):
        for k in stats.KINDS:
            for e in [e for e in c[k] if plain_name(e['name']) == plain_name(n) and k != to]: c[k].remove(e); c[to].append(e)
    for n, d in f.get('say', {}).items():      # a script-written entry put right by hand ("say Multiattack = ...")
        for k in stats.KINDS:
            for e in c[k]:
                if plain_name(e['name']) == plain_name(n): e.update(desc=d, via='said')
    if f.get('ok'): c['look'] = []


def order(slug, t, f):
    """"hp 33; drop Bite; ok" into what repair() understands. Gives back what it didn't."""
    odd = []
    for p in (x.strip() for x in t.split(';')):
        k, _, v = p.partition(' '); k = k.lower(); v = v.strip(); S = f.setdefault('set', {}); nums = [int(x) for x in re.findall(r'\d+', v)]
        if not p: continue
        if k == 'ok': f['ok'] = True
        elif k == 'drop' and v: f.setdefault('drop', []).append(v)
        elif k == 'say' and ' = ' in v: n_, _, d_ = v.partition(' = '); f.setdefault('say', {})[n_.strip()] = d_.strip()
        elif k == 'not' and re.match(r'a creature', v): f['skip'] = True      # "slug: not a creature": a ship, a siege engine; write it into the pack's rules instead
        elif k == 'move' and v.split()[-1:] and v.split()[-1] in stats.KINDS: f.setdefault('move', []).append([v.rsplit(' ', 1)[0], v.split()[-1]])
        elif k in ('hp', 'passive', 'xp') and nums: S[k] = nums[0]
        elif k == 'roll' and v: S['hpRoll'] = v.replace(' ', '')
        elif k == 'ac' and v: S['ac'] = [v]
        elif k == 'abilities' and len(nums) == 6: S['abilities'] = nums
        elif k == 'speed' and v: S['speed'] = {(m[1] or 'walk'): m[2] for m in re.finditer(r'(?:(fly|swim|climb|burrow) )?(\d+ ft\.)', v)}
        elif k == 'saves': S['saves'] = {a[:3].upper(): n for a, n in stats.pairs(v).items()}
        elif k == 'skills': S['skills'] = stats.pairs(v)
        elif k in ('size', 'type', 'subtype', 'alignment', 'languages', 'name') and v: S[k] = v
        elif k in ('resist', 'immune', 'vulnerable', 'conditions', 'senses'): S['condImmune' if k == 'conditions' else k] = [x.strip() for x in v.split(',')] if v else []
        else: odd.append(f'{slug}: don’t understand "{p}"')
    return odd


def answers(b, text, log=print):
    """Takes the written part. Only what has the same numbers as the page and isn't copied goes in; the rest comes back with the reason."""
    d = READ / b['id']; C, T = load(d / 'creatures.json'), load(d / 'things.json'); W = {g['id']: g for g in C['words']}; O = {o['id']: o for k in T for o in T[k] if o.get('id')}; slugs = {c['slug'] for c in C['creatures']}
    M = Memory(); fix, words, no, n = load(d / 'fixes.json', {}), load(d / 'words.json', {}), [], 0
    for m in re.finditer(r'^([a-z][\w-]*): ?(.*?)(?=^[a-z][\w-]*: |\Z)', re.sub(r'^>.*\n?', '', text.replace('\r\n', '\n'), flags=re.M), re.S | re.M):
        i, t = m[1], m[2].strip()
        if i in slugs: no += order(i, t, fix.setdefault(i, {})); n += 1; continue
        g = W.get(i) or O.get(i)
        if not g: no.append(f'{i}: no such id'); continue
        half = g.get('half') or ''; raw = g.get('text') or f'{g["raw"]} {g.get("up") or ""}'; t = f'{half} {t}' if half and not t.startswith(half[:25]) else t; a, z = numbers(raw), numbers(t); same = copied(raw, t[len(half):]); why = []
        if not t[len(half):].strip(): why.append('empty')
        else: why += ([f'not in yours: {", ".join(sorted(a - z))}'] if a - z else []) + ([f'not on the page: {", ".join(sorted(z - a))}'] if z - a else []) + ([f'word for word: "{same}"'] if same else [])
        if why: no.append(f'{i} {g["name"]}: {"; ".join(why)}'); continue
        n += 1
        if i in W: M.learn(g['name'], g['text'], t, g['names'], f'{b["id"]}:{i}')
        else: x = re.split(r'\s*Higher levels: ?', t); words[i] = {'d': x[0].strip(), 'up': x[1].strip() if len(x) > 1 else ''}
    M.save(); save(d / 'fixes.json', fix); save(d / 'words.json', words); log(f'{n} taken{f", {len(no)} not:" if no else ""}'); [log('  ' + x) for x in no]; draft(b, log); return no


def learn(b=None, log=print):
    """The wording of a book that's finished already (ours beside the page's), and of the free rules."""
    M = Memory(); was = len(M.rows); site = load(WORLD / 'monsters/creatures.json')['creatures']; free = {c['slug'] for c in site}
    for c in sorted(site, key=lambda c: c.get('srd') != '5.1'):
        for k in stats.KINDS:
            for e in c[k]: M.learn(e['name'], e['desc'], e['desc'], shorts(c['name'], c['type']), 'rules:' + c['slug'], True)
    if b:
        bk, F = book_of(b); at = {c['slug']: c for c in site + [c for f in sorted(DM.glob('book-*.json')) + [DM / 'monsters.json'] for c in load(f, {}).get('monsters', [])]}
        for c in stats.draft(bk, F, M, pdf=pdf_of(b)):
            for k in stats.KINDS:
                for e in c[k]:
                    h = next((x for x in at.get(c['ours'], {}).get(k) or [] if plain_name(x['name']) == plain_name(e['name'])), None)
                    if h and h['desc'] and e['via'] == 'open' and numbers(e['raw']) == numbers(h['desc']): M.learn(e['name'], e['raw'], h['desc'], c['names'], c['ours'], c['ours'] in free)
    M.save(); log(f'{len(M.rows)} wordings known, {len(M.rows) - was} of them new'); return M


BODY = ['slug', 'name', 'npc', 'size', 'type', 'subtype', 'alignment', 'cr', 'crLabel', 'xp', 'pb', 'ac', 'hp', 'hpRoll', 'speed', 'abilities', 'saves', 'skills', 'vulnerable', 'resist', 'immune', 'condImmune', 'senses', 'passive', 'languages', 'gear']
PACK = ['classes', 'subclasses', 'backgrounds', 'species', 'feats', 'spells', 'items', 'gear', 'rules']      # as in docs/worlds/dnd/characters/packs.js


def done(b, log=print):
    """Nothing open any more: the finished things of the book (personal/books/dnd/books/made/<id>.json); personal/books/dnd/build_dm.mjs puts them in the DM's packs."""
    r = draft(b, None); left = [f'{r[k]} {k}' for k in ('creatures to look at', 'pages to look at', 'names to look at', 'wordings to write') if r.get(k)] + ([f'{r["of these to write"]} items, spells or feats to write'] if r['of these to write'] else [])
    pages = [p['printed'] for p in load(READ / b['id'] / 'book.json', {}).get('pages', []) if p.get('printed')]; cov = load(READ / b['id'] / 'coverage.json', {})
    open_ = [p for p in pages if not str(cov.get(str(p), '')).strip()]
    if open_: left.append(f'{len(open_)} pages without a line in coverage.json saying where their content went (pages {", ".join(map(str, open_[:20]))}{" …" if len(open_) > 20 else ""})')
    if not load(READ / b['id'] / 'added.json', {}).get('options'): left.append('the player options and rules (README, "Everything else in a book"; then "options": "done" in added.json)')
    if left: raise SystemExit(f'{b["name"]} isn’t finished: {", ".join(left)}. See {READ / b["id"] / "to-write.md"}')
    C, T = load(READ / b['id'] / 'creatures.json')['creatures'], load(READ / b['id'] / 'things.json'); A = load(READ / b['id'] / 'added.json', {}); pages = {**{c['ours']: c['page'] for c in C if c['ours'] and not c['differs']}, **A.get('pages_of', {}).get('creatures', {})}
    mons = [{**{k: c[k] for k in BODY}, **{k: [{'name': e['name'], 'desc': e['desc']} for e in c[k]] for k in stats.KINDS}, 'how': '', 'from': b['name'], 'book': b['name'], 'sure': True, 'page': c['page'], **({'ours': c['ours']} if c['ours'] else {})} for c in C if c['ours'] not in pages]
    A = load(READ / b['id'] / 'added.json', {}); [T[k].extend({**o, 'have': ''} for o in A.get(k, [])) for k in ('items', 'spells', 'feats')]
    mons += [{**{k: c.get(k) for k in BODY if k in c}, **{k: [{'name': e['name'], 'desc': e['desc']} for e in c.get(k, [])] for k in stats.KINDS}, 'how': '', 'from': b['name'], 'book': b['name'], 'sure': True, 'page': c.get('page'), **({'group': c['group']} if c.get('group') else {})} for c in load(READ / b['id'] / 'added.json', {}).get('creatures', [])]      # "group": "Objects and vehicles" or "Summons" stays
    clean = lambda o, *k: {**{q: o[q] for q in ('name', 'page', *k) if q in o}, 'book': b['name'], 'd': o['words']['d']}; new = {k: [o for o in T[k] if not o['have']] for k in T}
    made = {'items': [{**clean(o, 'kind', 'rarity', 'attune'), 'sure': True} for o in new['items']], 'feats': [clean(o, 'type', 'need') for o in new['feats']],
            'spells': [{'n': o['name'], **{k: o.get(k) for k in ('l', 'c', 's', 't', 'r', 'comp', 'mat', 'd', 'conc', 'rit', 'page')}, 'desc': o['words']['d'], 'up': o['words']['up'], 'book': b['name']} for o in new['spells']]}
    f = save(MADE / f'{b["id"]}.json', {'id': b['id'], 'name': b['name'], 'kind': b['kind'], 'monsters': mons, 'pages': pages, **made, 'lairs': A.get('lairs', {}), 'pack': {k: A.get('pack', {}).get(k, []) for k in PACK}, 'tables': [{**t, 'book': t.get('book') or b['name']} for t in A.get('tables', []) if t.get('n') and t.get('d')], 'thingPages': {k: {**{o['have']: o['page'] for o in T[k] if o['have']}, **A.get('pages_of', {}).get(k, {})} for k in T}})
    log(f'{len(mons)} creatures to add, {len(pages)} known ones with their page, ' + ', '.join(f'{len(v)} new {k}' for k, v in made.items()) + f'\n{f}'); return f


def fill(d, b, todo, log=print):
    """The new creatures of a campaign (its monsters.json) from the book's draft. What nobody has worded yet keeps "TO WRITE"; run it again after `words`."""
    f = d / 'monsters.json'; J = load(f); draft(b, None); C = load(READ / b['id'] / 'creatures.json')['creatures']; signed = lambda o: ', '.join(f'{k} {v:+d}' for k, v in o.items()); ready = 0
    for m in J['monsters']:
        c = next((c for c in C if c['page'] == m.get('page') and plain_name(c['name']) == plain_name(m['name'])), None)
        if not c or todo not in str(m): continue
        m.update(ac=int(re.search(r'\d+', str(c['ac'][0]) or '0')[0]) if c['ac'][0] else m['ac'], hp=c['hp'], hpf=c['hpRoll'], speed=', '.join(v if k == 'walk' else f'{k} {v}' for k, v in c['speed'].items() if k != 'hover') + (' (hover)' if c['speed'].get('hover') else ''), saves=signed(c['saves']), skills=signed(c['skills']), langs=c['languages'],
                 senses=', '.join(c['senses'] + ([f'passive Perception {c["passive"]}'] if c['passive'] else [])), resist=c['resist'], immune=c['immune'], vulnerable=c['vulnerable'], conditions=c['condImmune'], **({'abil': c['abilities']} if c['abilities'] else {}), **({'size': c['size'], 'type': c['type'] + (f' ({c["subtype"]})' if c['subtype'] else ''), 'align': c['alignment']} if c['type'] else {}))
        for k in stats.KINDS: m[k] = [{'n': e['name'], 'd': e['desc'] if e['via'] != 'open' else f'{todo}: page {c["page"]}'} for e in c[k]]
        m['note'] = f'{todo}: look at page {c["page"]}: {"; ".join(c["look"])}' if c['look'] else ''; m['sure'] = not c['look']; ready += todo not in str(m)
    save(f, J); left = sum(todo in str(m) for m in J['monsters'])
    if log: log(f'{ready} creatures finished now, {left} wait for words: {READ / b["id"] / "to-write.md"}, book.py words {b["id"]} <file>, then book.py fill {d.name}')
    return left


def intake(log=print):
    """Every PDF in personal/books that nobody read yet: read it, take out all that can be taken, and say what each book asks for, the quickest first."""
    rows = []; strange = [f.name for f in sorted(PDFS.glob('*.pdf')) if not any(pdf_of(b) == f for b in shelf())]
    for b in shelf():
        pdf, at = pdf_of(b), READ / b['id'] / 'book.json'
        if not pdf or b.get('done'): continue
        if not at.exists() or at.stat().st_mtime < pdf.stat().st_mtime: log(f'reading {b["name"]} ...'); reader.read(b, pdf, None, log=lambda *a: None); facts_of(reader.Book(b))
        I, F = load(at), load(READ / b['id'] / 'facts.json'); rows.append((draft(b, None), b, I, F))
    rows.sort(key=lambda r: (r[0]['letters to read'], len(r[3].get('areas', [])))); L = ['# The new books', '']
    for r, b, I, F in rows:
        flags = sum(bool(p.get('flag')) for p in I['pages']); fin = (MADE / f'{b["id"]}.json').exists(); say = lambda k: f'{r[k]} {k} ({r["new " + k]} new)'
        L += [f'## {b["name"]}{" (finished)" if fin else ""}', f'{flags} pages that read badly, {len(I["missing"])} missing. {r["creatures"]} creatures ({r["creatures we don’t have"]} new), {say("magic items")}, {say("spells")}, {say("feats")}, {len(F.get("areas", []))} numbered places in {len(F["chapters"])} chapters.',
              f'By script: {r["of them written by script"]} of {r["traits and attacks"]} traits and attacks. Left: {r["wordings to write"]} wordings, {r["of these to write"]} items, spells and feats, {r["creatures to look at"]} creatures to look at.',
              'Next: ' + '; '.join(([f'the bad pages (book.py picture {b["id"]} <page>, then correct)'] if flags else []) + ([f'personal/books/dnd/books/read/{b["id"]}/to-write.md, then book.py words {b["id"]} <file> and book.py done {b["id"]}'] if not fin else []) + (['the campaign itself (skill book-campaign)'] if b['kind'] in ('campaign', 'adventures') else [])) + '.', '']
    if strange: L += ['## Not on the shelf yet', 'Add a line to tools/books/shelf.json (or personal/books/dnd/books/more-books.json) for: ' + ', '.join(strange), '']
    log('\n'.join(L) if rows or strange else 'No new books in personal/books.'); save(PDFS / 'NEW-BOOKS.md', '\n'.join(L)); return rows
