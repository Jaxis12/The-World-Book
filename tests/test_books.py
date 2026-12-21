# python tests/test_books.py   The book tools (tools/books) on a made-up adventure: once as a clean PDF, once as bad photos (a page missing, one upside down, two in one picture). Then a campaign and a template from it, with planted mistakes that must be found.
import json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; TMP = Path(tempfile.mkdtemp(prefix='wbbooks')); os.environ['WORLDBOOK_PRIVATE'] = str(TMP); sys.path.insert(0, str(ROOT / 'tools' / 'books')); sys.stdout.reconfigure(encoding='utf8')
try:
    import common; fitz = common.pdf_library()
except SystemExit as e: print('skipped:', e); shutil.rmtree(TMP); sys.exit(0)
import checklist, facts, make, reader
W, H = 612, 792; bad = []
def ok(what, got, want=True):
    if got != want: bad.append(f'{what}: {got!r}, not {want!r}')
FILL = 'The lamps along the quay burn low and the water keeps its own slow time. Somebody has swept the steps and left the broom standing against the wall, as if the work might start again at any moment. A cold smell of iron and wet rope hangs over everything here. '
INTRO = 'A town by a lake has lost its light. The keeper went down the well a week ago and has not come back. The council will pay forty gold pieces to anyone who finds out why, and more if the lamp burns again before the feast. '
def page(doc, n, blocks, cols=2):
    """blocks: (kind, text). kind: h1 over the page, h2, b (body, **bold** allowed), s (short lines, as in a stat block)."""
    p = doc.new_page(width=W, height=H); y = 60; w = (W - 100 - 20 * (cols - 1)) / cols; html = []; css = 'body{font-family:serif;font-size:10pt} h1{font-size:22pt;margin:0 0 6pt} h2{font-size:14pt;margin:8pt 0 2pt} p{margin:0 0 5pt}'
    import re
    for k, t in blocks:
        if k == 'h1': p.insert_htmlbox(fitz.Rect(50, y, W - 50, y + 34), f'<h1>{t}</h1>', css=css); y += 40
        elif k == 'col': html.append(None)
        else: html.append({'h2': '<h2>%s</h2>', 's': '<p style="margin:0">%s</p>'}.get(k, '<p>%s</p>') % re.sub(r'\*\*(.*?)\*\*', r'<b>\1</b>', t))
    parts = [[]]; [parts.append([]) if x is None else parts[-1].append(x) for x in html]
    for i, h in enumerate(parts): p.insert_htmlbox(fitz.Rect(50 + i * (w + 20), y, 50 + i * (w + 20) + w, H - 60), ''.join(h), css=css)
    if n: p.insert_text((W / 2 if n % 2 else 60, H - 30), str(n), fontsize=10)
STAT = [('h2', 'Lantern Warden'), ('s', 'Medium undead, lawful neutral'), ('s', 'Armor Class 14 (rusty mail)'), ('s', 'Hit Points 39 (6d8 + 12)'), ('s', 'Speed 30 ft.'), ('s', 'STR 16 (+3) DEX 10 (+0) CON 14 (+2) INT 9 (-1) WIS 12 (+1) CHA 8 (-1)'), ('s', 'Senses darkvision 60 ft., passive Perception 11'), ('s', 'Languages Common'), ('s', 'Challenge 2 (450 XP)'), ('b', '**Cold Light.** The warden sheds dim light in a 10-foot radius.')]
P = [(0, [('h1', 'The Lantern Well'), ('b', 'A short adventure made up for a test')], 1),
     (0, [('h1', 'Contents'), ('s', 'Introduction ............ 53'), ('s', 'Chapter 1: The Lake Town ............ 54'), ('s', 'Chapter 2: Down the Well ............ 56'), ('s', 'Appendix A: Creatures ............ 59')], 1),
     (53, [('h1', 'Introduction'), ('b', INTRO + FILL), ('b', FILL), ('col', ''), ('b', FILL * 2)], 2),
     (54, [('h1', 'Chapter 1: The Lake Town'), ('h2', '1. Boat House'), ('b', FILL + 'Two **bandits** sleep under the boats. A successful DC 13 Wisdom (Perception) check hears them.'), ('col', ''), ('b', FILL * 2)], 2),
     (55, [('h2', '2. Net Loft'), ('b', FILL + 'Three **giant rats** gnaw at the ropes. A potion of healing lies in a basket with 25 gp.'), ('col', ''), ('b', FILL * 2)], 2),
     (56, [('h1', 'Chapter 2: Down the Well'), ('h2', '3. Wet Stair'), ('b', FILL + 'The stair is slick: DC 12 Dexterity saving throw or fall.'), ('col', ''), ('b', FILL * 2)], 2),
     (57, [('h2', '4. Hall of Buckets'), ('b', FILL + 'Four **skeletons** stand in a row and turn their heads.'), ('col', ''), ('b', FILL * 2)], 2),
     (58, [('h2', '5. The Last Lamp'), ('b', FILL + 'One **lantern warden** guards the lamp. It holds a Cloak of Protection.'), ('col', ''), ('b', FILL * 2)], 2),
     (59, [('h1', 'Appendix A: Creatures'), *STAT, ('col', ''), ('b', FILL * 2)], 2)]
try:
    (TMP / 'books').mkdir(); doc = fitz.open(); [page(doc, *x) for x in P]; clean = TMP / 'books' / 'The_Lantern-Well (my copy).pdf'; doc.save(clean)
    common.save(TMP / 'books' / 'more-books.json', [{'id': 'lantern', 'name': 'The Lantern Well', 'kind': 'campaign', 'campaign': 'lantern', 'match': 'lantern well'}, {'id': 'photos', 'name': 'The Same in Photos', 'kind': 'campaign', 'match': 'photos'}])
    b = common.book('the lantern well'); ok('the PDF is found by its name', common.pdf_of(b), clean); say = lambda *a: None

    # 1. a clean PDF
    I = reader.read(b, clean, log=say); bk = reader.Book(b); F = facts.gather(bk)
    ok('printed pages', [p['printed'] for p in I['pages']][2:], [53, 54, 55, 56, 57, 58, 59]); ok('nothing is missing', I['missing'], [])
    ok('chapters', [(c['title'], c['from'], c['to']) for c in F['chapters']], [('Introduction', 53, 53), ('Chapter 1: The Lake Town', 54, 55), ('Chapter 2: Down the Well', 56, 58), ('Appendix A: Creatures', 59, 59)])
    ok('numbered places', [(a['n'], a['name'], a['page']) for a in F['areas']], [('1', 'Boat House', 54), ('2', 'Net Loft', 55), ('3', 'Wet Stair', 56), ('4', 'Hall of Buckets', 57), ('5', 'The Last Lamp', 58)])
    ok('who is met', sorted((m['page'], m['n'], m['name']) for m in F['meets']), [(54, 2, 'bandit'), (55, 3, 'giant rat'), (57, 4, 'skeleton'), (58, 1, 'lantern warden')])
    s = F['blocks'][0]; ok('stat block', (len(F['blocks']), s['name'], s['page'], s['ac'], s['hp'], s['abil'], s['cr'], s['odd'], s['ours']), (1, 'Lantern Warden', 59, '14', '39', [16, 10, 14, 9, 12, 8], '2', [], None))
    ok('DCs', [(c['dc'], c['page']) for c in F['checks']], [(13, 54), (12, 56)]); ok('items', [(i['name'], i['pages']) for i in F['items']], [('Cloak of Protection', [58]), ('Potion of Healing', [55])] if F['items'][0]['name'].startswith('C') else [('Potion of Healing', [55]), ('Cloak of Protection', [58])]); ok('money', [(g['n'], g['coin'], g['page']) for g in F['gold']], [(25, 'gp', 55)])
    t = bk.page_text(bk.printed(54)); ok('left column before the right one', 0 < t.find('Two **bandits**') < t.rfind('The lamps along'))

    # 2. a campaign from it
    log = sys.stdout; sys.stdout = open(os.devnull, 'w', encoding='utf8')
    make.new_campaign('lantern', b, levels=[1, 3]); d = TMP / 'campaigns' / 'lantern'; n, f = make.compare('lantern', b); sys.stdout = log
    C = common.campaign('lantern'); ok('a bubble per chapter and place, with its page', [(x['name'], x['page']) for x in C['bubbles']], [('Introduction', 53), ('Chapter 1: The Lake Town', 54), ('Boat House', 54), ('Net Loft', 55), ('Chapter 2: Down the Well', 56), ('Wet Stair', 56), ('Hall of Buckets', 57), ('The Last Lamp', 58), ('Appendix A: Creatures', 59)])
    ok('foes are filled in', [(x['name'], [(q['ref'], q['n']) for q in x['fights'][0]['foes']]) for x in C['bubbles'] if x['fights']], [('Boat House', [('bandit', 2)]), ('Net Loft', [('giant-rat', 3)]), ('Hall of Buckets', [('skeleton', 4)]), ('The Last Lamp', [('x-lantern-warden', 1)])])
    ok('new creature', [(m['slug'], m['ac'], m['hp'], m['page']) for m in C['monsters']], [('x-lantern-warden', 14, 39, 59)]); ok('it says what is left to write', n['Still to write'] >= 11); ok('a brief per chapter', len(list((d / 'briefs').glob('*.md'))), 4)
    ok('the brief is short', max(len(x.read_text(encoding='utf8')) for x in (d / 'briefs').glob('*.md')) < 4000)
    def fill(change=lambda x: None):
        for g in d.glob('[0-9]*.json'):
            j = json.loads(g.read_text(encoding='utf8'))
            for x in j['bubbles']:
                for k in ('text', 'read', 'secret'): x[k] = f'Our own few words about {x["name"]}.' if make.TODO in x[k] else x[k]
                for q in x['fights']: q['note'] = 'They wake up.'
                change(x)
            for q in j['pins']: q['text'] = 'Our own words.' if q.get('text') == make.TODO else q.get('text', '')
            common.save(g, j)
    fill(); m = json.loads((d / 'monsters.json').read_text(encoding='utf8')); q = m['monsters'][0]; ok('its creature comes from the book’s draft', (q['speed'], [x['n'] for x in q['traits'] + q['actions']] != []), ('30 ft.', True)); q['note'] = ''; [x.__setitem__('d', 'Done.') for k in ('traits', 'actions') for x in q[k] if 'TO WRITE' in x['d']]; common.save(d / 'monsters.json', m)
    it = json.loads((d / 'items.json').read_text(encoding='utf8')); [i.update(kind='wondrous item', d='Known.') for i in it['items']]; common.save(d / 'items.json', it); meta = json.loads((d / 'meta.json').read_text(encoding='utf8')); meta['blurb'] = 'A light went out.'; common.save(d / 'meta.json', meta)
    n, f = make.compare('lantern', b); ok('a finished campaign has nothing left', {k: v for k, v in n.items() if v}, {})
    def spoil(x):      # the mistakes that happen: a wrong number, a wrong DC, a copied sentence, somebody the book doesn't have
        if x['name'] == 'Hall of Buckets': x['fights'][0]['foes'][0]['n'] = 6; x['secret'] = 'Not checked against the book yet: how many there are.'
        if x['name'] == 'Wet Stair': x['secret'] = 'DC 17 Dexterity or fall.'
        if x['name'] == 'Net Loft': x['read'] = 'It is late. Somebody has swept the steps and left the broom standing against the wall, as if waiting.'
        if x['name'] == 'Boat House': x['fights'][0]['foes'].append({'ref': 'owlbear', 'n': 1})
        if x['name'] == 'The Last Lamp': x.update(name='The End', secret='', read='', text=''); x['fights'][0].update(name='The End', foes=[{'ref': 'zombie', 'n': 1}])
    fill(spoil); n, f = make.compare('lantern', b); t = f.read_text(encoding='utf8')
    for k, want in (('Numbers of foes to compare', 1), ('DCs of ours that aren’t on the page', 1), ('Word for word from the book: rewrite', 1), ('Foes of ours that the book never names', 2), ('Places in the book that we don’t name', 1), ('Creatures the book has in a place, and we in no fight or text', 1)): ok(k, n[k], want)
    ok('the copied words are shown', 'has swept the steps and left the broom standing against the wall as if' in t); checklist.write(); t = (TMP / 'books/checklists/lantern.md').read_text(encoding='utf8'); ok('the open question is on the list of its book', 'Hall of Buckets: Not checked against the book yet: how many there are.' in t)

    # 3. a template from two of its pages
    sys.stdout = open(os.devnull, 'w', encoding='utf8'); g = make.new_template('Bucket Hall', b, 57, 58, levels='1 to 3'); sys.stdout = log; t = g.read_text(encoding='utf8'); ok('template', all(x in t for x in ('## Hall of Buckets (place)', '- 4 x Skeleton', '- 1 x Lantern warden', 'pages 57 to 58')))
    try: make.template_done(g.stem); bad.append('an unfinished template was let through')
    except SystemExit: pass
    g.write_text(t.replace(make.TODO, 'Ours.'), encoding='utf8'); sys.stdout = open(os.devnull, 'w', encoding='utf8'); make.template_done(g.stem); sys.stdout = log; ok('the finished one is with the others', (TMP / 'templates/bucket-hall.txt').exists())

    # 4. the same book as photos, without page 5: pages 6 and 7 in one picture, page 8 upside down
    if os.name == 'nt':
        pix = lambda i, turn=0: doc[i].get_pixmap(matrix=fitz.Matrix(2, 2).prerotate(turn)); ph = fitz.open()
        for i in (0, 1, 2, 3): p = ph.new_page(width=W, height=H); p.insert_image(p.rect, pixmap=pix(i))
        p = ph.new_page(width=2 * W, height=H); p.insert_image(fitz.Rect(0, 0, W, H), pixmap=pix(5)); p.insert_image(fitz.Rect(W, 0, 2 * W, H), pixmap=pix(6)); flat = p.get_pixmap(matrix=fitz.Matrix(2, 2)); ph.delete_page(4); p = ph.new_page(width=2 * W, height=H); p.insert_image(p.rect, pixmap=flat)
        for i, turn in ((7, 180), (8, 0)): p = ph.new_page(width=W, height=H); p.insert_image(p.rect, pixmap=pix(i, turn))
        q = TMP / 'books' / 'photos.pdf'; ph.save(q); b2 = common.book('photos'); I = reader.read(b2, q, log=say); bk = reader.Book(b2); F = facts.gather(bk)
        ok('photos: printed pages', [p['printed'] for p in I['pages']][2:], [53, 54, 56, 57, 58, 59]); ok('photos: page 5 is missing', I['missing'], [55]); ok('photos: page 8 was turned', I['pages'][-2]['how'], 'picture, turned 180')
        ok('photos: places', [(a['n'], a['name'], a['page']) for a in F['areas']], [('1', 'Boat House', 54), ('3', 'Wet Stair', 56), ('4', 'Hall of Buckets', 57), ('5', 'The Last Lamp', 58)]); s = (F['blocks'] or [{}])[0]; ok('photos: stat block', (s.get('name'), s.get('ac'), s.get('hp'), s.get('cr'), s.get('page')), ('Lantern Warden', '14', '39', '2', 59))
        ok('photos: who is met', {(m['page'], m['n'], m['name']) for m in F['meets']} >= {(54, 2, 'bandit'), (57, 4, 'skeleton')})
finally: shutil.copytree(TMP, os.environ['KEEP'], dirs_exist_ok=True) if os.environ.get('KEEP') else None; shutil.rmtree(TMP, ignore_errors=True)
print('\n'.join('BAD ' + x for x in bad) or 'ok: read, facts, campaign, compare, checklist and template from a made-up book'); sys.exit(bool(bad))
