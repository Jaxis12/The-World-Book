"""Books in, everything out, with one button.

  python tools/books/pipeline.py go --from "D:\\World Book Books"     copy every new PDF from there, read and draft all of them, then let Claude
                                                                       finish one book after the other, and send each one online when it's done
  python tools/books/pipeline.py status                               where every book stands
  python tools/books/pipeline.py login                                sign Claude Code in once, for the sessions that run without a window
  python tools/books/pipeline.py button "D:\\World Book Books"         puts the SEND IT button and a short note in that folder

It can be stopped at any time (close the window) and started again: it goes on where it was. When Claude's usage limit is reached it waits for
the reset and goes on by itself. The computer stays awake while it works. Nothing is deleted or moved in the folder the books come from.
Everything about the books stays in personal/ (never uploaded): the state is personal/books/pipeline/.
"""
import ctypes, datetime as dt, glob, hashlib, json, os, re, shutil, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from common import PDFS, READ, ROOT, load, pdf_of, plain, save, shelf

HERE = PDFS / 'pipeline'; STATE = HERE / 'state.json'; QUESTIONS = HERE / 'QUESTIONS.md'; REPORT = HERE / 'REPORT.md'
ORDER = {'monsters': 0, 'options': 1, 'core': 2, 'adventures': 3, 'campaign': 4}      # monster books first: their wording makes every later book cheaper
TRIES = 3


def say(*a):
    line = ' '.join(str(x) for x in a); print(line, flush=True); HERE.mkdir(parents=True, exist_ok=True)
    with open(HERE / 'pipeline.log', 'a', encoding='utf8') as f: f.write(f'{dt.datetime.now():%Y-%m-%d %H:%M}  {line}\n')


def awake(on=True):
    """Keeps Windows from sleeping while this runs (the screen may still go dark)."""
    if os.name == 'nt': ctypes.windll.kernel32.SetThreadExecutionState(0x80000000 | (0x00000001 if on else 0))


def digest(f):
    h = hashlib.sha256()
    with open(f, 'rb') as x:
        for part in iter(lambda: x.read(1 << 20), b''): h.update(part)
    return h.hexdigest()


# ------------------------------------------------------------------ 1. copy
def copy_in(src, S, log=say):
    """Every PDF in src (and its folders) that isn't here yet. Same content under another name counts as here."""
    PDFS.mkdir(parents=True, exist_ok=True); known = S.setdefault('hashes', {})
    for f in sorted(PDFS.glob('*.pdf')):
        k = f'{f.name}|{f.stat().st_size}'
        if k not in known: known[k] = digest(f)
    have, new = set(known.values()), []
    seen = S.setdefault('seen', {})
    for f in sorted(Path(src).rglob('*.pdf'), key=lambda p: (len(p.parts), str(p).lower())):      # the top folder first
        k = f'{f.resolve()}|{f.stat().st_size}|{int(f.stat().st_mtime)}'; h = seen.get(k) or digest(f); seen[k] = h
        if h in have: continue
        to = PDFS / f.name; n = 2
        while to.exists(): to = PDFS / f'{f.stem} ({n}){f.suffix}'; n += 1
        shutil.copy2(f, to); known[f'{to.name}|{to.stat().st_size}'] = h; have.add(h); new.append(to); log(f'copied {f.name} ({f.stat().st_size // 1_000_000} MB)')
    return new


# ------------------------------------------------------------------ 2. which book is it
def title_of(f):
    """The title as the PDF says it: what its own information says, or the biggest letters on its first pages."""
    import common
    doc = common.pdf_library().open(f); meta = (doc.metadata or {}).get('title') or ''; big = []
    for p in list(doc)[:3]:
        for b in p.get_text('dict')['blocks']:
            for l in b.get('lines', []):
                t = ' '.join(s['text'] for s in l['spans']).strip(); size = max((s['size'] for s in l['spans']), default=0)
                if 3 < len(t) < 80 and re.search('[A-Za-z]{3}', t): big.append((size, t))
    big.sort(reverse=True); top = ' '.join(t for s, t in big[:2] if s >= big[0][0] * .8) if big else ''
    return meta if len(meta) > 3 and not re.search(r'untitled|microsoft|\.(?:docx?|indd|pdf)$', meta, re.I) else top


def name_books(S, log=say):
    """Every PDF gets a line on the shelf. One the shelf doesn't know is added with a guessed kind; the guess is checked after it's read."""
    more = load(PDFS / 'more-books.json', []); ids = {b['id'] for b in shelf()}; added = []
    for f in sorted(PDFS.glob('*.pdf')):
        if any(pdf_of(b) == f for b in shelf()): continue
        t = title_of(f); hit = [b for b in shelf() if re.search(b['match'], t, re.I) and not pdf_of(b)]
        if hit:
            b = hit[0]; m = next((x for x in more if x['id'] == b['id']), None)
            if m is None: more.append(m := {**b}); ids.add(b['id'])
            m['match'] = f'{m["match"]}|^{re.escape(re.sub(r"[_.-]+", " ", f.stem))}$'; log(f'{f.name}: {b["name"]}'); continue
        name = re.sub(r'\s+', ' ', t or re.sub(r'[_.-]+', ' ', f.stem)).strip()[:80]; i = (re.sub(r'[^a-z0-9]', '', plain(name))[:14] or 'book'); j = i; n = 2
        while j in ids: j = f'{i}{n}'; n += 1
        more.append({'id': j, 'name': name, 'kind': 'options', 'match': f'^{re.escape(re.sub(r"[_.-]+", " ", f.stem))}$', 'guessed': True}); ids.add(j); added.append(j); log(f'{f.name}: not on the shelf, added as "{name}"')
    save(PDFS / 'more-books.json', more); shelf.cache_clear(); return added


def guess_kind(b):
    """After reading: lots of stat blocks and few rooms is a monster book, numbered rooms an adventure, spells and feats a rule book."""
    F, T = load(READ / b['id'] / 'facts.json', {}), load(READ / b['id'] / 'things.json', {})
    blocks, rooms, rules = len(F.get('blocks', [])), len(F.get('areas', [])), sum(len(T.get(k, [])) for k in ('spells', 'feats'))
    return 'adventures' if rooms >= 12 and rooms > blocks / 3 else 'monsters' if blocks >= 25 and blocks > rules else 'options'


def fix_kind(b, log=say):
    more = load(PDFS / 'more-books.json', []); m = next((x for x in more if x['id'] == b['id']), None)
    if not m or not m.get('guessed'): return
    m['kind'] = guess_kind(b); del m['guessed']; save(PDFS / 'more-books.json', more); shelf.cache_clear()
    ask(f'{b["name"]} wasn’t on the shelf. It was taken for a book of kind "{m["kind"]}" (that decides who sees its items, spells and feats). Change it in personal/books/more-books.json if that’s wrong.'); log(f'{b["name"]}: looks like a book of {m["kind"]}')


def ask(t):
    q = QUESTIONS.read_text(encoding='utf8') if QUESTIONS.exists() else '# For the owner\n\nThings the books asked that only you can decide. Nothing waits for them.\n\n'
    if t not in q: save(QUESTIONS, q + f'- {t}\n')


# ------------------------------------------------------------------ 3. read and draft by script
def prepare(log=say):
    import sheet
    rows = sheet.intake(lambda *a: None)
    for r, b, I, F in rows: fix_kind(b, log)
    return [b for b in shelf() if pdf_of(b) and not b.get('done')]


# ------------------------------------------------------------------ 4. Claude finishes each book
def claude():
    """Claude Code's own program. The app keeps it in a folder that changes with every update, so the newest one is looked for each time."""
    if os.environ.get('WORLDBOOK_CLAUDE'): return os.environ['WORLDBOOK_CLAUDE'].split('|')
    on = shutil.which('claude'); app = sorted(glob.glob(os.path.expandvars(r'%LOCALAPPDATA%\Claude-Data\*\claude-code\*\*\claude.exe')), key=lambda p: [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', p)])
    if app: return [app[-1]]
    if on: return [on]
    raise SystemExit('Claude Code wasn’t found. Install the Claude app, or Claude Code (https://claude.com/claude-code).')


def until_reset(text, now=None):
    """How long to wait from the words of a usage-limit message: "resets 3am", "resets at 3:30 PM", "try again in 2 hours". None if it isn't one."""
    if not re.search(r'usage limit|limit reached|hit your limit|rate.?limit|resets? (?:at )?\d', text, re.I): return None
    now = now or dt.datetime.now(); m = re.search(r'resets? (?:at )?(\d{1,2})(?::(\d\d))? ?([ap]m)?', text, re.I)
    if m:
        h = int(m[1]) % 12 + (12 if (m[3] or '').lower() == 'pm' else 0) if m[3] else int(m[1]); at = now.replace(hour=h % 24, minute=int(m[2] or 0), second=0, microsecond=0)
        if at <= now: at += dt.timedelta(days=1)
        return (at - now).total_seconds() + 120
    m = re.search(r'in (\d+) ?(hours?|minutes?|h|m)\b', text, re.I)
    if m: return int(m[1]) * (3600 if m[2].lower().startswith('h') else 60) + 120
    return 1800


def prompt(b, k):
    left = sheet_state(b); exists = b.get('campaign') and (ROOT / 'personal' / 'campaigns' / b['campaign'] / 'meta.json').exists()
    return Path(__file__).with_name('pipeline.md').read_text(encoding='utf8').format(id=b['id'], name=b['name'], kind=b['kind'], left=left, session=k + 1, campaign=b.get('campaign') or '', exists='yes' if exists else 'no', status=(HERE / f'{b["id"]}.status').as_posix(), notes=(HERE / f'{b["id"]}.md').as_posix(), questions=QUESTIONS.as_posix())


def sheet_state(b):
    import sheet
    r = sheet.draft(b, None); return f'{r["wordings to write"]} wordings, {r["of these to write"]} items/spells/feats, {r["creatures to look at"]} creatures to look at'


def finished(b):
    f = HERE / f'{b["id"]}.status'; return f.read_text(encoding='utf8').strip().split('\n')[-1] if f.exists() else ''


def write(b, S, log=say, sleep=time.sleep):
    """One session after the other on this book, until it says BOOK DONE. Waits out usage limits. Gives True when done."""
    st = S['books'].setdefault(b['id'], {'sessions': 0, 'fails': 0})
    while st['fails'] < TRIES:
        if finished(b) == 'BOOK DONE': return True
        k = st['sessions']; log(f'{b["name"]}: Claude session {k + 1} ({sheet_state(b)} left)'); run_log = HERE / f'{b["id"]}-{k + 1}.txt'
        cmd = claude() + ['-p', prompt(b, k), '--permission-mode', 'auto', '--name', f'Book: {b["name"]} ({k + 1})']
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding='utf8', errors='replace'); out = (r.stdout or '') + (r.stderr or ''); save(run_log, out)
        wait = until_reset(out) if r.returncode or len(out) < 2000 else None
        if re.search(r'not logged in|please run /login', out, re.I): raise SystemExit('Claude Code isn’t signed in for this. Run "SET UP ONCE" (or: python tools/books/pipeline.py login), then press SEND IT again.')
        if wait:
            back = dt.datetime.now() + dt.timedelta(seconds=wait); log(f'usage limit reached: waiting until {back:%H:%M}, then going on'); save(STATE, S); sleep(wait); continue
        st['sessions'] += 1; save(STATE, S); s = finished(b)
        if s == 'BOOK DONE': return True
        if s == 'MORE NEXT TIME': st['fails'] = 0; continue
        st['fails'] += 1; log(f'{b["name"]}: the session ended without saying how far it got (see {run_log.name})'); save(STATE, S)
    ask(f'{b["name"]}: {TRIES} sessions in a row stopped without finishing. Their output is in personal/books/pipeline/{b["id"]}-*.txt.'); return False


def ship(b, log=say):
    """Checks, tests, backs up and sends what changed. A failing check stops only this book."""
    cmd = os.environ.get('WORLDBOOK_SHIP', '').split('|') if os.environ.get('WORLDBOOK_SHIP') else [sys.executable, 'tools/books/book.py', 'ship', '--online'] + ([b['campaign']] if b.get('campaign') and (ROOT / 'personal' / 'campaigns' / b['campaign'] / 'checked.md').exists() else [])
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding='utf8', errors='replace'); out = (r.stdout + r.stderr).strip()
    if r.returncode: ask(f'{b["name"]} is finished but didn’t go online: {out.splitlines()[-1][:300] if out else "?"}'); log(f'{b["name"]}: NOT sent, a check failed'); return False
    log(f'{b["name"]}: online. {out.splitlines()[-1][:200] if out else ""}'); return True


def go(src, write_too=True, log=say, sleep=time.sleep):
    S = load(STATE, {'books': {}}); S.setdefault('books', {}); awake(); t0 = time.time()
    try:
        if src:
            if not Path(src).exists(): raise SystemExit(f'There is no folder {src}. Is the drive plugged in?')
            log(f'1. Copying new books from {src}'); new = copy_in(src, S, log); log(f'   {len(new)} new'); save(STATE, S)
        log('2. Which books they are'); name_books(S, log)
        log('3. Reading and drafting every book by script (a few minutes per book)'); todo = prepare(log); save(STATE, S)
        todo.sort(key=lambda b: (ORDER.get(b['kind'], 9), b['name']))
        log(f'   {len(todo)} books to finish: ' + ', '.join(b['name'] for b in todo) + f'. The plan: {PDFS / "NEW-BOOKS.md"}')
        if not write_too: return todo
        for i, b in enumerate(todo):
            st = S['books'].setdefault(b['id'], {'sessions': 0, 'fails': 0})
            if st.get('online'): continue
            log(f'4. Book {i + 1} of {len(todo)}: {b["name"]} ({b["kind"]})'); sub(['python', 'tools/work/log.py', 'start', f'Book: {b["name"]}', '--kind', 'campaign' if b['kind'] in ('adventures', 'campaign') else 'book'])
            ok = write(b, S, log, sleep); sub(['python', 'tools/work/log.py', 'done', '--made', '1' if ok else '0'])
            if ok and ship(b, log): st['online'] = time.strftime('%Y-%m-%d %H:%M')
            save(STATE, S); report(S)
        log(f'All done in {(time.time() - t0) / 3600:.1f} hours. What happened: {REPORT}' + (f'. Questions for you: {QUESTIONS}' if QUESTIONS.exists() else ''))
    finally: awake(False); save(STATE, S)


def sub(cmd):
    if not os.environ.get('WORLDBOOK_SHIP'): subprocess.run([sys.executable if cmd[0] == 'python' else cmd[0], *cmd[1:]], cwd=ROOT, capture_output=True)


def report(S):
    L = ['# The books', '', '| Book | Kind | Sessions | Online |', '|---|---|---|---|']
    for b in sorted((b for b in shelf() if pdf_of(b)), key=lambda b: (ORDER.get(b['kind'], 9), b['name'])):
        st = S['books'].get(b['id'], {}); L.append(f'| {b["name"]} | {b["kind"]} | {st.get("sessions", 0)} | {st.get("online") or ("done before" if b.get("done") else "not yet")} |')
    save(REPORT, '\n'.join(L) + '\n'); return REPORT


def status():
    S = load(STATE, {'books': {}}); print(report(S).read_text(encoding='utf8'))
    if QUESTIONS.exists(): print(QUESTIONS.read_text(encoding='utf8'))


BUTTON = '''@echo off
title The World Book: sending the books
echo Copying the books from this folder to the World Book, reading them, and finishing them one by one.
echo You can close this window at any time. Pressing SEND IT again goes on where it stopped.
echo.
cd /d "{root}"
python tools\\books\\pipeline.py go --from "%~dp0."
echo.
pause
'''
LOGIN = '''@echo off
title The World Book: sign in once
cd /d "{root}"
python tools\\books\\pipeline.py login
pause
'''
NOTE = '''THE WORLD BOOK: BOOKS FOLDER

1. Put your own PDFs in this folder (folders inside it are fine too). Only books you own.
2. The first time only: double-click SET UP ONCE and sign in to Claude in the browser that opens.
3. Double-click SEND IT when you're ready. Nothing happens before that.

It copies the books to the World Book PC (nothing here is moved or deleted), reads them, drafts everything a script can,
and then has Claude finish one book after the other. Each finished book goes online by itself, with a backup first.
When Claude's usage limit is reached it waits for the reset and goes on. Close the window to stop; SEND IT goes on where it was.

What happened: C:\\WorldBook\\personal\\books\\pipeline\\REPORT.md
Questions for you: C:\\WorldBook\\personal\\books\\pipeline\\QUESTIONS.md
'''


def button(folder):
    d = Path(folder); d.mkdir(parents=True, exist_ok=True)
    for n, t in (('SEND IT.bat', BUTTON), ('SET UP ONCE.bat', LOGIN), ('READ ME.txt', NOTE)): (d / n).write_text(t.format(root=ROOT).replace('\n', '\r\n'), encoding='utf8')
    print(f'The button is in {d}')


def login():
    c = claude(); r = subprocess.run(c + ['auth', 'status'], capture_output=True, text=True, encoding='utf8', errors='replace')
    if '"loggedIn": true' in r.stdout: print('Claude Code is signed in already. Press SEND IT.'); return
    print('A browser opens: sign in to your Claude account there.'); subprocess.run(c + ['auth', 'login'])
    r = subprocess.run(c + ['auth', 'status'], capture_output=True, text=True, encoding='utf8', errors='replace'); print('Signed in. Press SEND IT.' if '"loggedIn": true' in r.stdout else 'Not signed in yet: try again.')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); a = sys.argv[1:]
    if not a or a[0] in ('-h', '--help'): print(__doc__)
    elif a[0] == 'go': go(a[a.index('--from') + 1] if '--from' in a else None, '--no-write' not in a)
    elif a[0] == 'status': status()
    elif a[0] == 'login': login()
    elif a[0] == 'button': button(a[1])
    else: print(__doc__)
