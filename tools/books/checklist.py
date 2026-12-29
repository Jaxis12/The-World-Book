# One list per book of everything that waits for it: open questions in campaigns, creatures, items and templates. Written new each time, so a question that's been settled is gone by itself.
import re
from collections import Counter, defaultdict
from common import DM, LISTS, PRIVATE, READ, TEMPLATES, books_in, campaign, campaigns, creatures, load, pdf_of, save, shelf

MARK = re.compile(r'not checked|not confirmed|stand-in|stands in for|still to be filled in from the book|not known yet|the book has (?:its|his|her|their) own numbers|(?:is|are) from memory', re.I)


def sentences(t):
    """The sentences that hold a mark, without their mark-up."""
    out = []
    for line in str(t or '').split('\n'):
        for s in re.split(r'(?<=[.!?])\s+(?=[A-Z*\[])', line):
            if MARK.search(s): out.append(re.sub(r'\s+', ' ', re.sub(r'\*\*|\[\[(?:[^\]|]*\|)?|\]\]|^\s*[-|]\s*', '', s)).strip(' |')[:260])
    return out


def marks(C):
    """[(file, bubble, where, sentence)] of a campaign."""
    out = []
    for b in C['bubbles']:
        for k in ('text', 'read', 'secret'): out += [(b['file'], b['name'], '', s) for s in sentences(b.get(k))]
        for f in b.get('fights') or []: out += [(b['file'], b['name'], 'fight ' + f['name'], s) for s in sentences(f.get('note'))]
    for p in C['pins']:
        if 'not checked' in (p.get('title') or '').lower(): continue      # the note that sums up the others
        out += [(p['file'], 'pin', p.get('title') or '', s) for s in sentences(p.get('text')) + [x for i in p.get('items') or [] for x in sentences(i if isinstance(i, str) else i.get('t'))]]
    return out


def tasks():
    """{book id: {part: [line, ...]}}"""
    T = {b['id']: defaultdict(list) for b in shelf()}; home = {b['campaign']: b['id'] for b in shelf() if b.get('campaign')}
    for slug in campaigns():
        if slug not in home: continue
        C = campaign(slug); t = T[home[slug]]; f = C['dir'] / 'needs-book.md'; part = 'Most important'
        for l in f.read_text(encoding='utf8').split('\n') if f.exists() else []:
            if l.startswith('## '): part = l[3:].strip()
            elif re.match(r'\s*- \[ \]', l): t['1 To look up, ' + part].append(re.sub(r'^\s*- \[ \]\s*', '', l))
        for file, b, where, s in marks(C): t[f'2 Marked in the text, {re.sub(r"^[0-9]+-|.json$", "", file)}'].append(f'{b}{", " + where if where else ""}: {s}')
        t['3 What the campaign says is missing'] += C['meta'].get('gaps', [])
        t['5 Items that aren’t confirmed'] += [f'{i["name"]}: {i.get("how") or "where it is"}' for i in C['items'] if i.get('sure') is False]
    for c in load(DM / 'monsters.json', {}).get('monsters', []):
        for b in books_in(c.get('book'))[:1]:
            why = [w for w, no in (('no Hit Points', not c.get('hp')), ('no abilities', not c.get('abilities')), ('no actions', not c.get('actions')), ('not confirmed', not c.get('sure'))) if no]
            if why: T[b['id']]['4 Creatures to complete or check'].append(f'{c["name"]}: {", ".join(why)}')
            if not c.get('page'): T[b['id']]['8 No page yet: creatures'].append(c['name'])
    for f in ('items-library.pack.json', 'official-books.pack.json'):
        for kind, rows in load(PRIVATE / f, {}).items():
            if not isinstance(rows, list): continue
            for x in rows:
                if not isinstance(x, dict) or not x.get('name') or not x.get('book'): continue
                for b in books_in(x['book']):
                    if x.get('sure') is False: T[b['id']]['5 Items that aren’t confirmed'].append(x['name'])
                    if not x.get('page'): T[b['id']][f'8 No page yet: {kind}'].append(x['name'])
    for f in sorted(TEMPLATES.glob('*.txt')):
        head, _, body = f.read_text(encoding='utf8').partition('\n'); h = [x.strip() for x in head.replace('=== ', '').split('|')]
        for b in books_in(h[3] if len(h) > 3 else '')[:1]:
            m = sentences(body); T[b['id']]['6 Templates from this book'].append(f'{h[0]} (personal/books/dnd/templates/{f.name})' + (f': {len(m)} open' if m else '')); T[b['id']]['7 Marked in the templates'] += [f'{h[0]}: {s}' for s in m]
    return T


def write(only=None, log=print):
    T = tasks(); rows = []
    for b in shelf():
        t = T[b['id']]; ask = {k: v for k, v in t.items() if k[0] in '123457'}; page = {k: v for k, v in t.items() if k[0] == '8'}; n = sum(map(len, ask.values())); pdf = pdf_of(b); was = (READ / b['id'] / 'book.json').exists()
        if b.get('done'): n = 0
        rows.append((n, sum(map(len, page.values())), b, pdf, was, len(t.get('6 Templates from this book', []))))
        if not t or (only and b['id'] != only): continue
        L = [f'# {b["name"]}: what this book settles', '', f'{n} open questions, {sum(map(len, page.values()))} things without a page number. Made by `python tools/books/book.py lists`: don’t edit it, settle the question where it stands and make the list again.', f'PDF: {pdf.name if pdf else "not in the folder yet"}. Read: {"yes" if was else "no"}.', '']
        for k in sorted(t, key=lambda k: (k[0], [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', k if k[0] != '1' else '')], list(t).index(k))):
            v = list(dict.fromkeys(t[k]))
            if not v: continue
            L += [f'## {k[2:]} ({len(v)})', '']; L += [f'{", ".join(sorted(v))}'] if k[0] == '8' else [f'- [ ] {x}' for x in v]; L.append('')
        save(LISTS / f'{b["id"]}.md', '\n'.join(L))
    rows.sort(key=lambda r: (-r[0], -r[1])); L = ['# What each book would settle', '', 'Most open questions first. Details in the file of each book.', '', '| Book | Open questions | No page yet | Templates | PDF here | Read |', '|---|---|---|---|---|---|']
    L += [f'| [{b["name"]}]({b["id"]}.md) | {"done" if b.get("done") else n} | {p} | {tm or ""} | {"yes" if pdf else ""} | {"yes" if was else ""} |' for n, p, b, pdf, was, tm in rows if n or p or tm or pdf]
    save(LISTS / 'INDEX.md', '\n'.join(L) + '\n'); return rows
