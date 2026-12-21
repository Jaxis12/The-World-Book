# python tests/test_pipeline.py   The SEND IT pipeline (tools/books/pipeline.py) with a made-up drive, made-up books, and a stand-in for Claude that first runs into its usage limit.
import datetime as dt, json, os, shutil, sys, tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; TMP = Path(tempfile.mkdtemp(prefix='wbpipe')); os.environ['WORLDBOOK_PRIVATE'] = str(TMP / 'personal'); sys.path.insert(0, str(ROOT / 'tools' / 'books')); sys.stdout.reconfigure(encoding='utf8')
try:
    import common; fitz = common.pdf_library()
except SystemExit as e: print('skipped:', e); shutil.rmtree(TMP); sys.exit(0)
import pipeline
bad = []
def ok(what, got, want=True):
    if got != want: bad.append(f'{what}: {got!r}, not {want!r}')
def pdf(f, title, lines, meta=''):
    doc = fitz.open(); p = doc.new_page(); p.insert_text((60, 90), title, fontsize=26)
    for i, l in enumerate(lines): p.insert_text((60, 140 + 14 * i), l, fontsize=10)
    doc.set_metadata({'title': meta}); f.parent.mkdir(parents=True, exist_ok=True); doc.save(f)
try:
    n = dt.datetime(2026, 12, 21, 20, 15)
    ok('limit: at 3am', pipeline.until_reset('You have hit your usage limit · resets 3am', n), 6 * 3600 + 45 * 60 + 120); ok('limit: at 9:30 PM', pipeline.until_reset('Usage limit reached. Resets at 9:30 PM', n), 75 * 60 + 120)
    ok('limit: in 2 hours', pipeline.until_reset('Claude usage limit reached, try again in 2 hours', n), 7320); ok('not a limit', pipeline.until_reset('All went well, 3 creatures done', n), None)

    drive = TMP / 'drive' / 'World Book Books'; stat = ['Armor Class 13', 'Hit Points 22 (4d8 + 4)', 'Speed 30 ft.', 'STR 12 (+1) DEX 14 (+2) CON 12 (+1) INT 6 (-2) WIS 10 (+0) CHA 7 (-2)', 'Challenge 1 (200 XP)']
    pdf(drive / 'scan_0001.pdf', "Volo's Guide to Monsters", ['A made-up stand-in.'])                       # known book, found by its title page
    pdf(drive / 'more' / 'copy of scan.pdf', "Volo's Guide to Monsters", ['A made-up stand-in.'])            # the same file twice: copied once
    shutil.copy(drive / 'scan_0001.pdf', drive / 'more' / 'copy of scan.pdf')
    pdf(drive / 'harbor.pdf', 'Harbor Beasts', ['made up'], meta='Harbor Beasts: A Bestiary')                 # not on the shelf
    pipeline.button(drive); ok('the button and its note', sorted(p.name for p in drive.glob('*.*') if p.suffix != '.pdf'), ['READ ME.txt', 'SEND IT.bat', 'SET UP ONCE.bat']); ok('the button runs the pipeline from its own folder', '--from "%~dp0."' in (drive / 'SEND IT.bat').read_text(encoding='utf8'))

    fake = TMP / 'fake_claude.py'; fake.write_text('''import re, sys, pathlib
p = sys.argv[sys.argv.index("-p") + 1]; once = pathlib.Path(sys.argv[0]).with_name("limited")
if not once.exists(): once.write_text("x"); print("You've hit your usage limit · resets 3am"); sys.exit(1)
f = pathlib.Path(re.search(r"one last line in (\\S+?[.]status)", p)[1]); f.parent.mkdir(parents=True, exist_ok=True); f.write_text("MORE NEXT TIME" if "session 1 " in p else "BOOK DONE")
''', encoding='utf8')
    os.environ['WORLDBOOK_CLAUDE'] = f'{sys.executable}|{fake}'; os.environ['WORLDBOOK_SHIP'] = f'{sys.executable}|-c|print("sent")'; slept, said, page = [], [], []
    def nap(s): slept.append(s); page.append(common.load(pipeline.HERE / 'progress.json')['wait'])
    pipeline.go(str(drive), log=said.append, sleep=nap, show=False); common.shelf.cache_clear(); S = common.load(pipeline.STATE)
    ok('copied once each', sorted(p.name for p in (TMP / 'personal' / 'books').glob('*.pdf')), ['harbor.pdf', 'scan_0001.pdf']); ok('drive untouched', len(list(drive.rglob('*.pdf'))), 3)
    ok('the known book is found by its title page', common.pdf_of(common.book('volo')).name, 'scan_0001.pdf'); h = next(b for b in common.shelf() if b['id'].startswith('harborbeasts'))
    ok('the unknown one gets a line on the shelf', (h['name'], h['kind'], 'guessed' in h), ('Harbor Beasts: A Bestiary', 'options', False)); ok('it asks about the guessed kind', 'Harbor Beasts' in pipeline.QUESTIONS.read_text(encoding='utf8'))
    ok('it waited for the limit once', len(slept), 1); ok('sessions until done', {k: v['sessions'] for k, v in S['books'].items()}, {h['id']: 2, 'volo': 2})
    G = common.load(pipeline.HERE / 'progress.json'); ok('the progress page: all done', (G['total'], G['done'], G['books'], '2 of 2 books finished · 100%' in (pipeline.HERE / 'progress.html').read_text(encoding='utf8')), (100, 2, 2, True))
    ok('while waiting it says so', 'goes on by itself at' in page[0])
    ok('both online', all(v.get('online') for v in S['books'].values())); ok('the report', '| Harbor Beasts: A Bestiary |' in pipeline.REPORT.read_text(encoding='utf8'))
    for f in (TMP / 'personal' / 'books' / 'pipeline').glob('*.status'): f.unlink()
    S2 = common.load(pipeline.STATE); S2['books'] = {}; S2['progress'] = {}; common.save(pipeline.STATE, S2); (fake.with_name('limited')).unlink()
    pipeline.go(str(drive), log=said.append, sleep=nap, show=False, parallel=3); S3 = common.load(pipeline.STATE)
    ok('three at a time: both books done again', ({k: v['sessions'] for k, v in S3['books'].items()}, all(v.get('online') for v in S3['books'].values())), ({h['id']: 2, 'volo': 2}, True))
    import wording; M = wording.Memory(); M.rows.append({'name': 'a', 'raw': 'b', 'ours': 'c', 'src': 'x'}); other = wording.Memory(); other.rows.append({'name': 'd', 'raw': 'e', 'ours': 'f', 'src': 'y'}); other.save(); M.save()
    ok('two sessions learning at once keep both', sum(r.get('name') in ('a', 'd') for r in common.load(wording.FILE, [])), 2)
    said.clear(); pipeline.go(str(drive), log=said.append, sleep=nap, show=False); ok('pressed again: nothing new, nothing done twice', (any('copied' in x for x in said), len(slept), {k: v['sessions'] for k, v in common.load(pipeline.STATE)['books'].items()}), (False, 2, {h['id']: 2, 'volo': 2}))
finally: shutil.rmtree(TMP, ignore_errors=True)
print('\n'.join(bad) if bad else 'ok: the SEND IT pipeline'); sys.exit(bool(bad))
