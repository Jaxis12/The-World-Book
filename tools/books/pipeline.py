"""Books in, everything out, with one button.

  python tools/books/pipeline.py go --from "D:\\World Book Books"     copy every new PDF from there, read and draft all of them, then let Claude
                                                                       finish one book after the other, and send each one online when it's done
  python tools/books/pipeline.py show                                 the progress page (it opens by itself on SEND IT)
  python tools/books/pipeline.py status                               where every book stands
  python tools/books/pipeline.py login                                sign Claude Code in once, for the sessions that run without a window
  python tools/books/pipeline.py button "D:\\World Book Books"         puts the SEND IT button and a short note in that folder

It can be stopped at any time (close the window) and started again: it goes on where it was. When Claude's usage limit is reached it waits for
the reset and goes on by itself. It leaves 12.5% of every 5-hour window free for the owner (meter.py): no new session past
80%, running ones stop at 87.5% and go on after the reset. The computer stays awake while it works. Nothing is deleted or moved in the folder the books come from.
Everything about the books stays in personal/ (never uploaded): the state is personal/books/dnd/books/pipeline/.
"""
import ctypes, datetime as dt, glob, hashlib, json, os, re, shutil, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from common import PDFS, READ, ROOT, load, pdf_of, plain, save, shelf
import meter      # how much of the 5-hour window is used (tools/books/meter.py)
def pace(): return os.environ.get('WORLDBOOK_PACE', '1') != '0' and not os.environ.get('WORLDBOOK_CLAUDE')      # off with 0, and with a pretend Claude (the tests)

HERE = PDFS / 'pipeline'; STATE = HERE / 'state.json'; QUESTIONS = HERE / 'QUESTIONS.md'; REPORT = HERE / 'REPORT.md'
ORDER = {'monsters': 0, 'options': 1, 'core': 2, 'adventures': 3, 'campaign': 4}      # monster books first: their wording makes every later book cheaper
TRIES = 3
STAGES = [('waiting', 'Waiting its turn', 0), ('copied', 'Copied', 5), ('read', 'Read', 20), ('drafted', 'Drafted by script', 25), ('writing', 'Claude is finishing it', 25), ('finished', 'Finished, sending', 95), ('online', 'Online', 100), ('held', 'Held back: see the questions', 100)]


class Progress:
    """What the progress page shows: personal/books/dnd/books/pipeline/progress.html, which reloads itself every few seconds."""
    def __init__(s, S): s.lock = __import__('threading').RLock(); s.S = S; s.P = S.setdefault('progress', {}); s.now, s.wait, s.t0, s.ways = '', '', time.time(), S.setdefault('worked', 0.0); [o.update(stage='online', part=1.0, detail='') for k, o in s.P.items() if S['books'].get(k, {}).get('online')]      # sent online by hand after a held check
    def book(s, b, stage, part=0.0, detail=''):
        o = s.P.setdefault(b['id'], {}); s.now = b['id'] if stage != 'writing' or s.now not in s.P or s.P[s.now]['stage'] != 'writing' else s.now; o.update(name=b['name'], kind=b.get('kind', ''), stage=stage, part=round(part, 3), detail=detail); s.write()
    def pct(s, o):
        st = {k: v for k, _, v in STAGES}; a = st.get(o['stage'], 0); z = 95 if o['stage'] == 'writing' else a
        return round(a + (z - a) * o.get('part', 0))
    def write(s):
        with s.lock:
            for i in range(10):
                try: return s.write_()
                except PermissionError: time.sleep(0.5)      # the browser is reading the page right now
            say('the progress page could not be saved just now (it is open somewhere); the books go on')
    def write_(s):
        HERE.mkdir(parents=True, exist_ok=True); rows = sorted(s.P.items(), key=lambda kv: (kv[1]['stage'] in ('online', 'held'), ORDER.get(kv[1].get('kind'), 9), kv[1]['name']))
        all_ = [s.pct(o) for _, o in rows]; total = round(sum(all_) / len(all_)) if all_ else 0; done = sum(o['stage'] in ('online', 'held') for _, o in rows); cur = s.P.get(s.now)
        worked = s.ways + (time.time() - s.t0); eta = '' if total < 5 or total == 100 or s.wait else f' · about {fmt(worked / total * (100 - total))} left'
        save(HERE / 'progress.json', {'total': total, 'books': len(rows), 'done': done, 'now': s.now, 'wait': s.wait, 'rows': dict(rows)})
        name = {k: n for k, n, _ in STAGES}; esc = lambda x: str(x).replace('&', '&amp;').replace('<', '&lt;')
        body = ''.join(f'<tr class="{"now" if o["stage"] == "writing" or (k == s.now and o["stage"] not in ("online", "held")) else o["stage"]}"><td>{esc(o["name"])}</td><td class="k">{esc(o.get("kind", ""))}</td><td><div class="bar"><i style="width:{s.pct(o)}%"></i></div></td><td class="n">{s.pct(o)}%</td><td class="st">{name.get(o["stage"], o["stage"])}{" · " + esc(o["detail"]) if o.get("detail") else ""}</td></tr>' for k, o in rows)
        busy = [o for _, o in rows if o['stage'] == 'writing']
        if len(busy) > 1: cur = None
        head = f'Claude is writing {len(busy)} books at the same time: ' + ', '.join(f'<b>{esc(o["name"])}</b>' for o in busy) if len(busy) > 1 else f'<b>{esc(cur["name"])}</b>: {name.get(cur["stage"], "")}{" · " + esc(cur["detail"]) if cur.get("detail") else ""}' if cur and cur['stage'] not in ('online', 'held') else ('All done.' if rows and done == len(rows) else 'Starting…')
        html = f"""<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="4"><title>{total}% · The World Book: books</title>
<style>body{{background:#17130f;color:#eadcc3;font:15px/1.4 Georgia,serif;margin:0;padding:28px 34px}}h1{{font-size:22px;margin:0 0 4px;letter-spacing:.5px}}.sub{{color:#b9a888;margin-bottom:18px}}
.big{{height:22px;background:#2b241c;border:1px solid #5a4a35;border-radius:11px;overflow:hidden;margin:10px 0 6px}}.big i,.bar i{{display:block;height:100%;background:linear-gradient(90deg,#9c6b2f,#e0a84f);transition:width 1s}}
.wait{{background:#3a2a14;border:1px solid #8a6a2a;padding:8px 12px;border-radius:6px;margin:10px 0}}table{{border-collapse:collapse;width:100%;margin-top:14px}}td{{padding:7px 8px;border-bottom:1px solid #2e261d}}
.bar{{height:10px;width:160px;background:#2b241c;border-radius:5px;overflow:hidden}}.n{{width:46px;text-align:right;font-variant-numeric:tabular-nums}}.k{{color:#9d8c70;font-size:13px}}.st{{color:#c9b897;font-size:14px}}
tr.now td{{background:#2a2117}}tr.now td:first-child:before{{content:"▶ ";color:#e0a84f}}tr.online td{{color:#8fae7d}}tr.online .bar i{{background:#6f9a5a}}tr.held td{{color:#d58a6a}}tr.waiting td{{color:#8a7c66}}</style>
<h1>Sending the books to the World Book</h1><div class="sub">{done} of {len(rows)} books finished · {total}%{eta}</div><div class="big"><i style="width:{total}%"></i></div>
<div>{head}</div>{f'<div class="wait">{esc(s.wait)}</div>' if s.wait else ''}<table>{body}</table>
<p class="sub" style="margin-top:22px">This page updates itself. Closing it changes nothing. Questions for you: personal/books/dnd/books/pipeline/QUESTIONS.md</p>"""
        tmp = HERE / 'progress.tmp'; tmp.write_text(html, encoding='utf8'); os.replace(tmp, HERE / 'progress.html')
    def pause(s, until, why=None): s.ways += time.time() - s.t0; s.wait = why or f'Claude’s usage limit is reached. It goes on by itself at {until:%H:%M}.'; s.write()
    def resume(s): s.t0 = time.time(); s.wait = ''; s.write()
    def keep(s): s.S['worked'] = s.ways + (time.time() - s.t0)


def fmt(sec): return f'{sec / 3600:.1f} hours' if sec > 5400 else f'{max(1, round(sec / 60))} minutes'


def left_now(b):
    """How much is still to do on a book, counted from what its sessions have written so far. Only reads."""
    d = READ / b['id']; C, T, W = load(d / 'creatures.json', {}), load(d / 'things.json', {}), load(d / 'words.json', {})
    import sheet, reader
    try: gone = len(sheet.missed(reader.Book(b), C.get('creatures', []))) if C else 0
    except (OSError, KeyError, ValueError): gone = 0
    n = gone + len(C.get('words', [])) + sum(bool(c.get('look')) for c in C.get('creatures', [])) + sum(1 for k in T for o in T[k] if o.get('id') and o['id'] not in W)
    A = load(d / 'added.json', {}); cov = load(d / 'coverage.json', {}); pages = [p['printed'] for p in load(d / 'book.json', {}).get('pages', []) if p.get('printed')]
    n += (0 if A.get('options') else 1) + sum(1 for p in pages if not str(cov.get(str(p), '')).strip())      # the rest of the book: player options, rules, tables, and a line per page
    camp = ROOT / 'personal' / 'books' / 'dnd' / 'campaigns' / (b.get('campaign') or '-')
    if b['kind'] in ('adventures', 'campaign') and camp.exists(): n += sum(f.read_text(encoding='utf8').count('TO WRITE') for f in camp.glob('*.json'))
    return n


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
    ask(f'{b["name"]} wasn’t on the shelf. It was taken for a book of kind "{m["kind"]}" (that decides who sees its items, spells and feats). Change it in personal/books/dnd/books/more-books.json if that’s wrong.'); log(f'{b["name"]}: looks like a book of {m["kind"]}')


def ask(t):
    from common import held
    with held(QUESTIONS): ask_(t)


def ask_(t):
    q = QUESTIONS.read_text(encoding='utf8') if QUESTIONS.exists() else '# For the owner\n\nThings the books asked that only you can decide. Nothing waits for them.\n\n'
    if t not in q: save(QUESTIONS, q + f'- {t}\n')


# ------------------------------------------------------------------ 3. read and draft by script
def prepare(P, log=say):
    import facts, reader, sheet
    todo = [b for b in shelf() if pdf_of(b) and not b.get('done') and not P.S['books'].get(b['id'], {}).get('online')]
    for b in todo:
        if b['id'] not in P.P: P.book(b, 'copied')
    for b in todo:
        at = READ / b['id'] / 'book.json'; pdf = pdf_of(b)
        if not at.exists() or at.stat().st_mtime < pdf.stat().st_mtime: P.book(b, 'copied', detail='reading the pages'); reader.read(b, pdf, None, log=lambda *a: None); facts.gather(reader.Book(b))
        if P.P[b['id']]['stage'] in ('copied', 'read', 'waiting'): P.book(b, 'read', detail='drafting'); fix_kind(b, log); shelf.cache_clear(); b = next(x for x in shelf() if x['id'] == b['id']); sheet.draft(b, None); P.book(b, 'drafted', detail=f'{left_now(b)} things left for Claude')
    sheet.intake(lambda *a: None); return [next(x for x in shelf() if x['id'] == b['id']) for b in todo]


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
    left = sheet_state(b); exists = b.get('campaign') and (ROOT / 'personal' / 'books' / 'dnd' / 'campaigns' / b['campaign'] / 'meta.json').exists()
    fill = dict(id=b['id'], name=b['name'], kind=b['kind'], left=left, session=k + 1, campaign=b.get('campaign') or '', exists='yes' if exists else 'no', status=(HERE / f'{b["id"]}.status').as_posix(), notes=(HERE / f'{b["id"]}.md').as_posix(), questions=QUESTIONS.as_posix())
    t = Path(__file__).with_name('pipeline.md').read_text(encoding='utf8')      # only its own {words} are filled in: an example in braces stays as it is
    return re.sub(r'\{(\w+)\}', lambda m: str(fill[m[1]]) if m[1] in fill else m[0], t)


def sheet_state(b):
    import sheet
    r = sheet.draft(b, None); return f'{r["wordings to write"]} wordings, {r["of these to write"]} items/spells/feats, {r["creatures to look at"]} creatures to look at, {r.get("pages to look at", 0)} pages with stat blocks the script missed'


def finished(b):
    f = HERE / f'{b["id"]}.status'; return f.read_text(encoding='utf8').strip().split('\n')[-1] if f.exists() else ''


def write(b, S, log=say, sleep=time.sleep, P=None, keep=None):
    keep = keep or __import__('threading').Lock()
    """One session after the other on this book, until it says BOOK DONE. Waits out usage limits. Gives True when done."""
    st = S['books'].setdefault(b['id'], {'sessions': 0, 'fails': 0}); st.setdefault('total', max(1, left_now(b)))
    def show():
        if not P: return
        n = left_now(b); st['total'] = max(st['total'], n); P.book(b, 'writing', 1 - n / st['total'], f'session {st["sessions"] + 1}, {n} of {st["total"]} things left')
    while st['fails'] < TRIES:
        if finished(b) == 'BOOK DONE': return True
        k = st['sessions']; log(f'{b["name"]}: Claude session {k + 1} ({sheet_state(b)} left)'); run_log = HERE / f'{b["id"]}-{k + 1}.txt'
        cmd = claude() + ['-p', prompt(b, k), '--permission-mode', 'auto', '--name', f'Book: {b["name"]} ({k + 1})']
        other = going(b)
        if other:      # a session started by an earlier run is still on this book: wait for it instead of starting a second one
            log(f'{b["name"]}: a session from before is still writing (process {other}); waiting for it')
            while alive(other): show(); sleep(20)
            st['sessions'] += 1; save(STATE, S); continue
        hold(log, sleep, P, start=True)      # leave the owner their share of this 5-hour window
        show(); r = subprocess.Popen(cmd, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf8', errors='replace'); got = []
        import threading; th = threading.Thread(target=lambda: got.append(r.stdout.read()), daemon=True); th.start(); stopped = False
        while r.poll() is None:
            th.join(20); show()
            if pace() and not stopped and not meter.room():      # the window is nearly used: stop here; what it wrote is kept, the next session goes on from it
                stopped = True; log(f'{b["name"]}: {meter.KEEP:g}% of this 5-hour window is left for you, so this session stops here'); r.terminate()
        th.join(); out = ''.join(got); save(run_log, out); show()
        if stopped: continue
        wait = until_reset(out) if r.returncode or len(out) < 2000 else None
        if re.search(r'not logged in|please run /login', out, re.I): raise SystemExit('Claude Code isn’t signed in for this. Run "SET UP ONCE" (or: python tools/books/pipeline.py login), then press SEND IT again.')
        if wait:
            if pace():
                try: meter.note(100)      # the limit really was reached: now it knows how much a whole window holds
                except Exception: pass
            back = dt.datetime.now() + dt.timedelta(seconds=wait); log(f'usage limit reached: waiting until {back:%H:%M}, then going on'); save(STATE, S); P and P.pause(back); sleep(wait); P and P.resume(); continue
        st['sessions'] += 1; save(STATE, S); s = finished(b)
        if s == 'BOOK DONE': return True
        if s == 'MORE NEXT TIME': st['fails'] = 0; continue
        st['fails'] += 1; log(f'{b["name"]}: the session ended without saying how far it got (see {run_log.name})'); save(STATE, S)
    ask(f'{b["name"]}: {TRIES} sessions in a row stopped without finishing. Their output is in personal/books/dnd/books/pipeline/{b["id"]}-*.txt.'); return False


def hold(log=say, sleep=time.sleep, P=None, start=False):
    """Waits while this 5-hour window has too little left: KEEP % of each window stays free for the owner."""
    if not pace(): return
    told = False
    while not meter.room(start):
        m = meter.now(); back = dt.datetime.fromtimestamp(m['ends'] + 60)
        if not told: log(f'{m["used"]:.0f}% of this 5-hour window is used: book work waits until {back:%H:%M}, so {meter.KEEP:g}% stays free for you'); told = True
        if P: P.pause(back, f'Paused so {meter.KEEP:g}% of Claude’s 5-hour window stays free for you. It goes on by itself at {back:%H:%M}.')
        sleep(max(60, min(600, m['ends'] + 60 - time.time())))
    if told and P: P.resume()


def going(b):
    """The process id of a Claude session already writing this book, or None."""
    if os.name != 'nt' or os.environ.get('WORLDBOOK_CLAUDE'): return None
    q = "Get-CimInstance Win32_Process -Filter \"Name='claude.exe'\" | ForEach-Object { [string]$_.ProcessId + ' ' + ($_.CommandLine -replace '\\s+', ' ') }"      # one line each: the prompt in it has line breaks
    try: out = subprocess.run(['powershell', '-NoProfile', '-Command', q], capture_output=True, text=True, encoding='utf8', errors='replace', timeout=60).stdout
    except (OSError, subprocess.SubprocessError): return None
    for l in out.splitlines():
        pid, _, c = l.strip().partition(' ')
        if f'Book: {b["name"]} (' in c and ' -p ' in c and pid.isdigit(): return int(pid)
    return None


def ship(b, log=say):
    """Checks, tests, backs up and sends what changed. A failing check stops only this book."""
    cmd = os.environ.get('WORLDBOOK_SHIP', '').split('|') if os.environ.get('WORLDBOOK_SHIP') else [sys.executable, 'tools/books/book.py', 'ship', '--online'] + ([b['campaign']] if b.get('campaign') and (ROOT / 'personal' / 'books' / 'dnd' / 'campaigns' / b['campaign'] / 'checked.md').exists() else [])
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding='utf8', errors='replace'); out = (r.stdout + r.stderr).strip()
    if r.returncode: ask(f'{b["name"]} is finished but didn’t go online: {out.splitlines()[-1][:300] if out else "?"}'); log(f'{b["name"]}: NOT sent, a check failed'); return False
    log(f'{b["name"]}: online. {out.splitlines()[-1][:200] if out else ""}'); return True


def alive(pid):
    if os.name != 'nt':
        try: os.kill(pid, 0); return True
        except OSError: return False
    k = ctypes.windll.kernel32; h = k.OpenProcess(0x1000, False, pid); code = ctypes.c_ulong()
    if not h: return False
    k.GetExitCodeProcess(h, ctypes.byref(code)); k.CloseHandle(h); return code.value == 259


def one_at_a_time(log=say, sleep=time.sleep):
    """A second press waits for the run that's already going, then goes on itself."""
    lock = HERE / 'running.lock'; HERE.mkdir(parents=True, exist_ok=True); told = False
    while lock.exists():
        try: pid = int(lock.read_text().strip())
        except ValueError: pid = 0
        if not pid or pid == os.getpid() or not alive(pid): break
        if not told: log(f'Another run is still working (process {pid}). This one waits for it and then goes on by itself.'); told = True
        sleep(30)
    lock.write_text(str(os.getpid()))


def go(src, write_too=True, log=say, sleep=time.sleep, show=True, parallel=1):
    one_at_a_time(log, sleep); S = load(STATE, {'books': {}}); S.setdefault('books', {}); awake(); t0 = time.time(); P = Progress(S); P.write()
    if show and os.name == 'nt': os.startfile(HERE / 'progress.html')
    try:
        if src:
            if not Path(src).exists(): raise SystemExit(f'There is no folder {src}. Is the drive plugged in?')
            log(f'1. Copying new books from {src}'); P.now = ''; P.wait = 'Copying the new books from the drive…'; P.write(); new = copy_in(src, S, log); P.wait = ''; log(f'   {len(new)} new'); save(STATE, S)
        log('2. Which books they are'); name_books(S, log)
        log('3. Reading and drafting every book by script (a few minutes per book)'); todo = prepare(P, log); save(STATE, S)
        todo.sort(key=lambda b: (ORDER.get(b['kind'], 9), b['name']))
        log(f'   {len(todo)} books to finish: ' + ', '.join(b['name'] for b in todo) + f'. The plan: {PDFS / "NEW-BOOKS.md"}')
        if not write_too: return todo
        import threading
        from concurrent.futures import ThreadPoolExecutor
        shipping = threading.Lock(); keep = threading.Lock()
        if parallel > 1: sub(['python', 'tools/work/log.py', 'start', f'Books: {len(todo)} at {parallel} at a time', '--kind', 'book'])
        def one(i, b):
            st = S['books'].setdefault(b['id'], {'sessions': 0, 'fails': 0})
            if st.get('online'): return
            log(f'4. Book {i + 1} of {len(todo)}: {b["name"]} ({b["kind"]})')
            if parallel == 1: sub(['python', 'tools/work/log.py', 'start', f'Book: {b["name"]}', '--kind', 'campaign' if b['kind'] in ('adventures', 'campaign') else 'book'])
            try: ok = write(b, S, log, sleep, P, keep)
            except SystemExit: raise
            except Exception as e: ok = False; log(f'{b["name"]}: stopped by an error: {e!r}'); ask(f'{b["name"]}: the pipeline stopped on this book with an error ({e!r}); the other books went on.')
            if parallel == 1: sub(['python', 'tools/work/log.py', 'done', '--made', '1' if ok else '0'])
            with shipping: shipped(b, st, ok)
        def shipped(b, st, ok):
            if ok: P.book(b, 'finished', 1, 'checks, backup, sending')
            if ok and ship(b, log): st['online'] = time.strftime('%Y-%m-%d %H:%M'); P.book(b, 'online')
            if not st.get('online'): P.book(b, 'held')
            P.keep(); save(STATE, S); report(S)
        with ThreadPoolExecutor(parallel) as ex: list(ex.map(lambda a: one(*a), enumerate(todo)))
        if parallel > 1: sub(['python', 'tools/work/log.py', 'done', '--made', str(sum(bool(S['books'].get(b['id'], {}).get('online')) for b in todo))])
        log(f'All done in {(time.time() - t0) / 3600:.1f} hours. What happened: {REPORT}' + (f'. Questions for you: {QUESTIONS}' if QUESTIONS.exists() else ''))
    finally:
        lock = HERE / 'running.lock'
        if lock.exists() and lock.read_text().strip() == str(os.getpid()): lock.unlink()
        awake(False); P.keep(); P.now = ''; P.write(); save(STATE, S)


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

What happened: C:\\WorldBook\\personal\\books\\dnd\\books\\pipeline\\REPORT.md
Questions for you: C:\\WorldBook\\personal\\books\\dnd\\books\\pipeline\\QUESTIONS.md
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
    elif a[0] == 'meter':      # pipeline.py meter [percent [resets at]]: show the meter, or write down the app's real reading
        m = meter.note(float(a[1]), a[2] if len(a) > 2 else None) if len(a) > 1 else meter.now()
        print(f"{m['used']:.1f}% of this window by this PC's count ({m['units']} of about {m['size']} units); it ends at {dt.datetime.fromtimestamp(m['ends']):%H:%M}. Book work stops at {100 - meter.KEEP:g}%.")
    elif a[0] == 'go': go(a[a.index('--from') + 1] if '--from' in a else None, '--no-write' not in a, parallel=int(a[a.index('--parallel') + 1]) if '--parallel' in a else 1)
    elif a[0] == 'status': status()
    elif a[0] == 'show': os.startfile(HERE / 'progress.html')
    elif a[0] == 'login': login()
    elif a[0] == 'button': button(a[1])
    else: print(__doc__)
