"""The book tools. Run from the repo root: python tools/books/book.py <command>

  shelf                              every known book: is its PDF here, was it read, how much waits for it
  read <book> [--pages 1-353]        PDF to text, page by page, then the facts. Says which pages came out badly
  facts <book>                       only the facts again (after correcting a page)
  page <book> <printed page>         the text of a page
  find <book> <words>                where it says that
  picture <book> <page>              the page as a picture, to look at what the text got wrong
  correct <book> <page> <file.txt>   use this text for the page from now on
  lists                              the checklist of every book, written new
  compare <campaign> [--pages]       our campaign beside its book: only the differences. --pages also writes page numbers into the bubbles
  briefs <campaign>                  a short sheet per chapter with all that's needed to correct or write it
  contents <book>                    everything in it on one sheet: places with who and what is there, people, creatures, items
  campaign <slug> <book> [--name "..."] [--levels 1-10]          a new campaign from a read book, laid out: only the words are left
  template <book> <from>-<to> --name "..." [--group dungeon] [--levels "3 to 5"]     a new template from some of its pages
  template-done <slug>               checks a finished template and puts it with the others
  ship [campaign ...] [--online]     check, build and test; --online also backs up and sends only what changed
"""
import re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from common import READ, book, campaign, load, pdf_of, save, shelf


def main(argv):
    if not argv or argv[0] in ('-h', '--help', 'help'): print(__doc__); return
    opt, a, it = {}, [], iter(argv[1:])
    for x in it:
        if x == '--pages' and argv[0] == 'compare' or x == '--online': opt[x[2:]] = True
        elif x.startswith('--'): opt[x[2:]] = next(it, '')
        else: a.append(x)
    cmd = argv[0]; span = lambda t: tuple(map(int, re.findall(r'\d+', t)[:2]))
    if cmd in ('page', 'find', 'picture', 'correct', 'facts', 'read', 'template', 'contents'):
        if not a: raise SystemExit(__doc__)
        b = book(a[0])
    if cmd == 'shelf':
        import checklist
        for n, p, b, pdf, was, tm in checklist.write():
            if n or pdf or was: print(f'{b["id"]:14} {n:4} open  {"PDF here" if pdf else "no PDF  "}  {"read" if was else "    "}  {b["name"]}')
    elif cmd == 'read':
        import facts, reader
        pdf = pdf_of(b)
        if not pdf: raise SystemExit(f'No PDF of {b["name"]} in personal/books')
        reader.read(b, pdf, span(opt['pages']) if opt.get('pages') else None); print((READ / b['id'] / 'report.md').read_text(encoding='utf8')); F = facts.gather(reader.Book(b)); print((READ / b['id'] / 'facts.md').read_text(encoding='utf8').split('\n')[2])
        if not F['chapters']: print(f'No chapters found: write them in {READ / b["id"] / "chapters.json"}')
    elif cmd == 'facts':
        import facts, reader
        facts.gather(reader.Book(b)); print((READ / b['id'] / 'facts.md').read_text(encoding='utf8').split('\n')[2])
    elif cmd == 'contents':
        import layout, reader
        bk = reader.Book(b); F = load(bk.dir / 'facts.json')
        if 'places' not in F: import facts; F = facts.gather(bk)
        f, n = layout.contents(bk, F); print(f); [print(f'{v:5}  {k}') for k, v in n.items()]
    elif cmd == 'page':
        import reader
        bk = reader.Book(b); p = bk.printed(a[1]) if a[1].isdigit() else next((x for x in bk.pages if x['name'] == a[1]), None); print(bk.page_text(p) if p else 'no such page')
    elif cmd == 'find':
        import reader
        bk = reader.Book(b); T = re.sub(r'\s', ' ', bk.text); q = ' '.join(a[1:]); hits = list(re.finditer(re.escape(q).replace(r'\ ', r'\W+'), T, re.I)); print(f'{len(hits)} times')
        for m in hits[:25]: print(f'{bk.label(bk.page_at(m.start())):>5}  …{T[max(0, m.start() - 60):m.end() + 80]}…')
    elif cmd == 'picture':
        import reader
        print(reader.picture(b, pdf_of(b), reader.Book(b), a[1]))
    elif cmd == 'correct':
        import reader
        name = f'p{int(a[1]):03d}' if a[1].isdigit() else a[1]; t = Path(a[2]).read_text(encoding='utf8'); d = READ / b['id']
        if not (d / 'pages' / f'{name}.txt').exists(): raise SystemExit(f'There is no page {name}')
        save(d / 'fixed' / f'{name}.txt', t); save(d / 'pages' / f'{name}.txt', t); I = load(d / 'book.json')
        for p in I['pages']:
            if p['name'] == name: p.update(how='corrected by hand', flag='', score=1.0)
        save(d / 'book.json', I); save(d / 'report.md', reader.report(I)); print('kept. Next: book.py facts ' + b['id'])
    elif cmd == 'lists':
        import checklist
        rows = checklist.write(); print(sum(r[0] for r in rows), 'open questions; see personal/books/checklists/INDEX.md')
    elif cmd in ('compare', 'briefs'):
        import make
        C = campaign(a[0]); b = book(C['meta'].get('book') or next((x['id'] for x in shelf() if x.get('campaign') == a[0]), a[0]))
        if cmd == 'briefs': print(make.briefs(a[0], b), 'briefs in', C['dir'] / 'briefs'); return
        n, f = make.compare(a[0], b, opt.get('pages')); print(f); [print(f'{v:5}  {k}') for k, v in n.items()]
    elif cmd == 'campaign':
        import make
        make.new_campaign(a[0], book(a[1]), opt.get('name'), list(span(opt['levels'])) if opt.get('levels') else None)
    elif cmd == 'template':
        import make
        make.new_template(opt['name'], b, *span(a[1]), opt.get('group', 'dungeon'), opt.get('levels', ''))
    elif cmd == 'template-done':
        import make
        make.template_done(a[0])
    elif cmd == 'ship':
        import make
        make.ship(a, opt.get('online'))
    else: raise SystemExit(f'No command "{cmd}".\n{__doc__}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); main(sys.argv[1:])
