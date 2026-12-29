# Reads any PDF of a book into plain text, one file per printed page, and says which pages came out badly.
# Pages without text (photos, scans) go through the text recognition of Windows. Everything it writes stays in personal/books/dnd/books/read/<id>/.
import hashlib, json, os, re, shutil, subprocess, tempfile, time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from common import READ, known, load, pdf_library, save

FIX = str.maketrans({'l': '1', 'I': '1', 'i': '1', '|': '1', '!': '1', 'O': '0', 'o': '0', 'Q': '0', 'S': '5', 's': '5', 'B': '8', 'Z': '2', 'z': '2'})
GOOD, POOR = 0.90, 0.78      # share of the words that are real words


# ---------------------------------------------------------------- one page
class Line:
    __slots__ = ('x0', 'y0', 'x1', 'y1', 'text', 'size', 'bold')
    def __init__(s, x0, y0, x1, y1, text, size=0, bold=False): s.x0, s.y0, s.x1, s.y1, s.text, s.size, s.bold = x0, y0, x1, y1, text, size, bold


def from_text(page):
    """The lines of a page that has text: position, size and whether it's bold. Bold words are marked **like this**."""
    out = []; M = page.rotation_matrix; seen = lambda bb: tuple(type(page.rect)(bb) * M)       # where it is as the page is shown: a scan may store a page upside down
    for b in page.get_text('dict', flags=1 | 2)['blocks']:      # keep ligatures and spaces
        for l in b.get('lines', []):
            if abs(l['dir'][0]) < 0.9: continue      # text on its side, such as a chapter name on the edge
            bits, last = [], None
            for s in l['spans']:
                if not s['text'].strip():
                    if bits: bits[-1][1] += ' '
                    continue
                s = {**s, 'bbox': seen(s['bbox'])}; gap = s['bbox'][0] - last if last is not None else 0; bold = bool(s['flags'] & 16) or bool(re.search(r'bold|black|heavy', s['font'], re.I))
                if bits and gap > 2.5 * s['size']: out.append(line_of(bits)); bits = []      # two columns in one line
                bits.append([bold, s['text'], s['bbox'], s['size']]); last = s['bbox'][2]
            if bits: out.append(line_of(bits))
    return out


def line_of(bits):
    size = max(b[3] for b in bits); whole = all(b[0] for b in bits); text = ''
    for bold, t, _, _ in bits: text += t if whole or not bold or not t.strip() else re.sub(r'^(\s*)(.*?)(\s*)$', r'\1**\2**\3', t)
    text = re.sub(r'\*\*(\s*)\*\*', r'\1', text)
    return Line(min(b[2][0] for b in bits), min(b[2][1] for b in bits), max(b[2][2] for b in bits), max(b[2][3] for b in bits), re.sub(r'\s+', ' ', text).strip(), size, whole)


def from_ocr(data, scale):
    out = []
    for ws in data['lines']:
        if not ws: continue
        h = sorted(w[3] for w in ws)[len(ws) // 2]; bits = [[ws[0]]]
        for a, b in zip(ws, ws[1:]):
            if b[0] - (a[0] + a[2]) > 1.6 * h: bits.append([])      # a gap that wide is the space between two columns
            bits[-1].append(b)
        for g in bits: out.append(Line(g[0][0] / scale, min(w[1] for w in g) / scale, (g[-1][0] + g[-1][2]) / scale, max(w[1] + w[3] for w in g) / scale, ' '.join(w[4] for w in g), sorted(w[3] for w in g)[len(g) // 2] / scale))
    return out


def order(lines, x0, x1):
    """Reading order: column by column, with a heading or picture text over the whole width in between."""
    if len(lines) < 4: return sorted(lines, key=lambda l: (l.y0, l.x0))
    W = x1 - x0; n = 200; cover = [0] * n
    for l in lines:
        if l.x1 - l.x0 > 0.62 * W: continue
        for i in range(max(0, int((l.x0 - x0) / W * n)), min(n, int((l.x1 - x0) / W * n) + 1)): cover[i] += 1
    low = max(1, 0.03 * len(lines)); gaps = []; i = int(n * .18)
    while i < n * .82:
        if cover[i] <= low:
            j = i
            while j < n * .82 and cover[j] <= low: j += 1
            if j - i >= 2: gaps.append((i + j) / 2 / n * W + x0)
            i = j
        i += 1
    edges = [x0, *gaps, x1]; cols = list(zip(edges, edges[1:]))
    if len(cols) > 1:      # a column with hardly anything in it isn't one
        counts = [sum(1 for l in lines if a <= (l.x0 + l.x1) / 2 < b) for a, b in cols]
        if min(counts) < 0.06 * len(lines): keep = [e for k, e in enumerate(edges[1:-1]) if counts[k] >= .06 * len(lines) and counts[k + 1] >= .06 * len(lines)]; edges = [x0, *keep, x1]; cols = list(zip(edges, edges[1:]))
    def col(l):
        hit = [k for k, (a, b) in enumerate(cols) if min(l.x1, b) - max(l.x0, a) > 0.04 * W]
        return hit[0] if len(hit) == 1 else -1 if hit else 0
    out, band = [], []
    def flush():
        for k in range(len(cols)): out.extend(sorted((l for c, l in band if c == k), key=lambda l: (round(l.y0, 0), l.x0)))
        band.clear()
    for l in sorted(lines, key=lambda l: l.y0):
        c = col(l)
        if c < 0 and len(cols) > 1: flush(); out.append(l)
        else: band.append((c, l))
    flush(); return out


def body0(lines): return Counter(round(l.size * 2) / 2 for l in lines for _ in l.text).most_common(1)[0][0]


def quality(lines):
    w = [x for l in lines for x in re.findall(r"[A-Za-z]{3,}", l.text.replace('**', ''))]
    if len(w) < 12: return len(w), None
    return len(w), round(sum(known(x) for x in w) / len(w), 3)


# ---------------------------------------------------------------- the numbers printed on the pages
def candidates(lines, top, bottom):
    H = bottom - top; out = set()
    for l in lines:
        if not (l.y1 < top + .075 * H or l.y0 > bottom - .09 * H): continue
        t = l.text.replace('**', '').strip()
        for m in (re.match(r'^(\S{1,4})(?=\s|$)', t), re.search(r'(?:^|\s)(\S{1,4})$', t)):
            if not m: continue
            d = m[1].translate(FIX)
            if d.isdigit() and re.search(r'\d', m[1] + ('0' if len(t) <= 4 else '')) and 0 < int(d) < 700: out.add(int(d))
    return out


def number(leaves):
    """Which printed number each page has. A page's own number may be misread, so its neighbours vote; a jump in the count means pages are missing or extra."""
    votes = Counter(i - c for i, l in enumerate(leaves) for c in l['cand']); near = Counter()
    for i, l in enumerate(leaves):
        for c in l['cand']:
            if any(i + d < len(leaves) and i + d >= 0 and c + d in leaves[i + d]['cand'] for d in (-2, -1, 1, 2)): near[i - c] += 1
    states = [o for o, n in near.most_common(12) if n >= 2] or ([votes.most_common(1)[0][0]] if votes and votes.most_common(1)[0][1] > 1 else [])
    if not states: return []
    cost, back = {s: 0 for s in states}, []
    for i, l in enumerate(leaves):
        best = min(cost, key=cost.get); step = {}; now = {}
        for s in states:
            frm = s if cost[s] <= cost[best] + 1.5 else best; step[s] = frm
            now[s] = cost[frm] + (1.5 if frm != s else 0) + (0 if i - s in l['cand'] else .4 if not l['cand'] else 1)
        cost = now; back.append(step)
    s = min(cost, key=cost.get); path = []
    for step in reversed(back): path.append(s); s = step[s]
    path.reverse()
    for i, l in enumerate(leaves): p = i - path[i]; l['printed'] = p if p > 0 else None
    sure = [i for i, l in enumerate(leaves) if l['printed'] in l['cand']]      # nothing says so after the last number that was seen, except for a page or two
    for i, l in enumerate(leaves):
        if sure and i > sure[-1] + 2: l['printed'] = None
    seen = {l['printed'] for l in leaves if l['printed']}; first = next((l['printed'] for l in leaves if l['cand'] and l['printed'] in l['cand']), 1)
    return [p for p in range(first, max(seen, default=0)) if p not in seen]


# ---------------------------------------------------------------- the whole book
def text_of(lines, body):
    """Lines to paragraphs. Headings get #, so chapters and rooms are easy to find."""
    out = []; prev = None
    for l in lines:
        t = l.text; head = body and l.size > 1.22 * body and len(t) < 90 and re.search(r'[A-Za-z]{3}', t)
        if head: out.append(f'\n{"#" if l.size > 1.9 * body else "##" if l.size > 1.45 * body else "###"} {t.replace("**", "")}'); prev = None; continue
        joined = prev is not None and l.y0 - prev.y1 < .9 * max(prev.y1 - prev.y0, 1) and l.y0 > prev.y0 and out and not re.match(r'^(?:[A-Z]?\d{1,3}[a-z]?[.:] [A-Z]|[•*\-] |Armou?r Class|AC \d|Hit Points|HP \d|Speed |Saving Throws|Skills |Senses |Languages |Challenge |CR \d|STR\b)', t)
        if joined and out[-1].endswith('-') and re.match(r'[a-z]', t): out[-1] = out[-1][:-1] + t
        elif joined and (re.match(r'[a-z0-9(]', t) or prev.x1 - prev.x0 > .8 * (l.x1 - l.x0)) and not (l.bold and not prev.bold): out[-1] += ' ' + t
        else: out.append(t)
        prev = l
    return '\n'.join(out).strip() + '\n'


def ocr(doc, jobs, log, keep, dpi=300):
    """jobs: [(key, page, clip or None, turn)]. Gives {key: (data, scale)}. What was recognised once is kept in the folder `keep`."""
    if not jobs: return {}
    fitz = pdf_library(); done, todo, scale = {}, [], {}; keep.mkdir(parents=True, exist_ok=True)
    for k, p, clip, turn in jobs:
        r = clip or doc[p].rect; scale[k] = min(dpi / 72, 4200 / max(r.width, r.height)); f = keep / f'{p + 1}{"" if not clip else "l" if clip.x0 <= doc[p].rect.x0 else "r"}-{turn}-{dpi}.json'
        if f.exists(): done[k] = (json.loads(f.read_text(encoding='utf8')), scale[k])
        else: todo.append((k, p, clip, turn, f))
    if not todo: return done
    if os.name != 'nt': log('  no text recognition on this system: those pages stay as they are'); return done
    n = max(1, min(6, (os.cpu_count() or 4) // 2, (len(todo) + 3) // 4)); tmp = Path(tempfile.mkdtemp(prefix='wbocr'))
    def go(i): return subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', str(Path(__file__).with_name('winocr.ps1')), '-Dir', str(tmp / str(i))], capture_output=True, text=True)
    try:
        with ThreadPoolExecutor(n) as ex:      # one group is recognised while the next is drawn
            runs = []
            for i in range(n):
                (tmp / str(i)).mkdir()
                for k, p, clip, turn, f in todo[i::n]: doc[p].get_pixmap(matrix=fitz.Matrix(scale[k], scale[k]).prerotate(turn), clip=clip, colorspace=fitz.csGRAY).save(tmp / str(i) / f'{k}.png')
                runs.append(ex.submit(go, i))
            for r in runs:
                if r.result().returncode: log('  text recognition: ' + (r.result().stderr.strip().splitlines() or ['failed'])[0][:200])
        for i in range(n):
            for k, p, clip, turn, f in todo[i::n]:
                got = tmp / str(i) / f'{k}.png.json'
                if got.exists(): shutil.copyfile(got, f); done[k] = (json.loads(f.read_text(encoding='utf8')), scale[k])
        return done
    finally: shutil.rmtree(tmp, ignore_errors=True)


def read(b, pdf, only=None, log=print, pictures=False):
    fitz = pdf_library(); t0 = time.time(); doc = fitz.open(pdf); out = READ / b['id']; fixed = out / 'fixed'; stamp = hashlib.sha256(Path(pdf).read_bytes()).hexdigest()[:16]; keep = out / 'recognised' / stamp
    if doc.needs_pass: raise SystemExit(f'{Path(pdf).name} has a password. Save a copy without one first.')
    leaves, want = [], []
    for i in range(len(doc)):
        if only and not (only[0] <= i + 1 <= only[1]): continue
        pg = doc[i]; r = pg.rect; lines = from_text(pg); wide = r.width > 1.2 * r.height
        halves = [(r.x0, r.x0 + r.width / 2), (r.x0 + r.width / 2, r.x1)] if wide else [(r.x0, r.x1)]
        if wide and lines:      # one drawing over the whole width, such as a map, isn't two pages
            mid = r.x0 + r.width / 2; across = sum(l.x0 < mid - 8 < mid + 8 < l.x1 for l in lines)
            if across > .1 * len(lines) or not all(sum(a <= (l.x0 + l.x1) / 2 < z for l in lines) >= 5 for a, z in halves): halves = [(r.x0, r.x1)]
        for k, (a, z) in enumerate(halves):
            mine = [l for l in lines if a <= (l.x0 + l.x1) / 2 < z] if len(halves) > 1 else lines; n, q = quality(mine)
            leaf = {'pdf': i + 1, 'half': 'lr'[k] if len(halves) > 1 else '', 'lines': mine, 'box': (a, r.y0, z, r.y1), 'words': n, 'score': q, 'how': 'text', 'picture': bool(pg.get_images())}; leaves.append(leaf)
            if (pictures and leaf['picture']) or (n < 25 or (q is not None and q < POOR)) and (leaf['picture'] or len(pg.get_drawings()) > 20 or q is not None): want.append(len(leaves) - 1)      # pictures: the scan's own text is poor everywhere, so every page is read from its picture
    log(f'{len(doc)} PDF pages, {len(leaves)} book pages, {len(want)} to read from the picture')
    # a scan with text in it often lacks the headings, for they're drawn: add what only the picture shows
    scans = [k for k, l in enumerate(leaves) if k not in want and l['words'] >= 25 and any(im[2] * im[3] > .35e6 for im in doc[l['pdf'] - 1].get_images())] if sum(l['picture'] for l in leaves) > .8 * len(leaves) else []
    if scans: log(f'{len(scans)} scanned pages: looking for headings the text leaves out')
    for k, (data, z) in ocr(doc, [(k, leaves[k]['pdf'] - 1, fitz.Rect(leaves[k]['box']) if leaves[k]['half'] else None, 0) for k in scans], log, keep, 170).items():
        l = leaves[k]; ox, oy = (l['box'][0], l['box'][1]) if l['half'] else (0, 0); have = l['lines']; mid = sorted(x.y1 - x.y0 for x in have)[len(have) // 2]; new = []
        for x in from_ocr(data, z):
            x.x0 += ox; x.x1 += ox; x.y0 += oy; x.y1 += oy; t = re.sub(r'[^A-Za-z]', '', x.text)
            if len(t) < 3 or len(t) < .6 * len(x.text.replace(' ', '')): continue
            if any(min(x.x1, h.x1) - max(x.x0, h.x0) > .25 * (x.x1 - x.x0) and min(x.y1, h.y1) - max(x.y0, h.y0) > .35 * (x.y1 - x.y0) for h in have): continue
            if x.text.upper() == x.text or x.size > 1.1 * mid: x.size = max(x.size, 1.3 * body0(have)); new.append(x)
        l['lines'] = have + new; l['added'] = len(new)
    split = []
    for turn in (0, 180, 90, 270):      # a page photographed the wrong way round gives nonsense: turn it and try again
        todo = [k for k in want if turn == 0 or (leaves[k]['picture'] and (leaves[k]['words'] < 25 or (leaves[k]['score'] or 0) < POOR))]
        jobs = [(k, leaves[k]['pdf'] - 1, fitz.Rect(leaves[k]['box']) if leaves[k]['half'] else None, turn) for k in todo]
        for k, (data, z) in ocr(doc, jobs, log, keep).items():
            l = leaves[k]; got = from_ocr(data, z); n, q = quality(got)
            if (pictures and turn == 0 and n >= 25) or n * (q or 0) > l['words'] * (l['score'] or 0) * 1.05: l.update(lines=got, words=n, score=q, how='picture' + (f', turned {turn}' if turn else ''), turned=turn)
    for l in leaves:      # a photo of an open book: two pages in one picture
        a, y0, z, y1 = l['box']
        if l['how'].startswith('picture') and not l['half'] and (z - a > 1.2 * (y1 - y0)) != (l.get('turned') in (90, 270)):
            wd = z - a if l.get('turned') not in (90, 270) else y1 - y0; mid = wd / 2; L = [x for x in l['lines'] if x.x1 < mid + .03 * wd]; R = [x for x in l['lines'] if x.x0 > mid - .03 * wd]
            if len(L) >= 5 and len(R) >= 5 and len(L) + len(R) > .92 * len(l['lines']):
                for h, part, box in (('l', L, (0, 0, mid, 0)), ('r', R, (mid, 0, wd, 0))): n, q = quality(part); split.append({**l, 'half': h, 'lines': part, 'words': n, 'score': q, 'box': (box[0], y0, box[2], y1)})
                continue
        split.append(l)
    leaves = split
    for l in leaves:
        ys = [x.y0 for x in l['lines']] + [x.y1 for x in l['lines']]; a, y0, z, y1 = l['box']; turned = l.get('turned') in (90, 270) and not l['half']
        if turned: a, z, y0, y1 = 0, y1 - y0, 0, z - a
        l['cand'] = candidates(l['lines'], y0, y1); l['lines'] = order(l['lines'], a, z); l['printed'] = None
    missing = number(leaves); sizes = Counter()
    for l in leaves:
        for x in l['lines']: sizes[round(x.size * 2) / 2] += len(x.text)
    body = sizes.most_common(1)[0][0] if sizes else 0
    shutil.rmtree(out / 'pages', ignore_errors=True); pages, used = [], set()
    for l in leaves:
        name = f'p{l["printed"]:03d}' if l['printed'] else f'x{l["pdf"]:03d}{l["half"]}'
        while name in used: name += '+'
        used.add(name); y0, y1 = l['box'][1], l['box'][3]
        lines = [x for x in l['lines'] if not (l['printed'] and x.text.replace('**', '').translate(FIX).strip() == str(l['printed']) and (x.y1 < y0 + .075 * (y1 - y0) or x.y0 > y1 - .09 * (y1 - y0)))]
        hbody = Counter(round(x.size) for x in lines for _ in x.text).most_common(1)[0][0] if l['how'] != 'text' and lines else body      # letters in a photo have their own size
        text, how, score = text_of(lines, hbody), l['how'], l['score']
        if (fixed / f'{name}.txt').exists(): text, how, score = (fixed / f'{name}.txt').read_text(encoding='utf8'), 'corrected by hand', 1.0
        n = len(re.findall(r'[A-Za-z]{2,}', text)); flag = 'nothing on it' if n < 12 and not l['picture'] else 'picture only' if n < 12 else 'hard to read' if (score or 0) < POOR else 'a few smudges' if score < GOOD else ''
        save(out / 'pages' / f'{name}.txt', text); pages.append({'name': name, 'printed': l['printed'], 'pdf': l['pdf'], 'half': l['half'], 'how': how, 'words': n, 'score': score, 'flag': flag, 'seen': bool(l['printed'] and l['printed'] in l['cand'])})
    info = {'id': b['id'], 'name': b['name'], 'file': Path(pdf).name, 'stamp': stamp, 'pdf_pages': len(doc), 'body': body, 'toc': [[a, t.strip(), p] for a, t, p in doc.get_toc()], 'missing': missing, 'pages': pages, 'seconds': round(time.time() - t0)}
    save(out / 'book.json', info); save(out / 'report.md', report(info)); return info


def spans(ns):
    out = []
    for n in sorted(ns):
        if out and n == out[-1][1] + 1: out[-1][1] = n
        else: out.append([n, n])
    return ', '.join(str(a) if a == z else f'{a} to {z}' for a, z in out)


def report(I):
    P = I['pages']; num = [p for p in P if p['printed']]; off = Counter(p['pdf'] - p['printed'] for p in num if not p['half']).most_common(1)
    L = [f'# {I["name"]}: how the reading went', '', f'- File: {I["file"]}, {I["pdf_pages"]} PDF pages', f'- Printed pages found: {len(num)}' + (f' ({num[0]["printed"]} to {num[-1]["printed"]}), PDF page = printed page + {off[0][0]}' if num and off else ''), f'- Read from the text in the file: {sum(p["how"] == "text" for p in P)}, from the picture: {sum(p["how"].startswith("picture") for p in P)}, by hand: {sum(p["how"].startswith("corr") for p in P)}']
    if I['missing']: L.append(f'- **Missing from the scan:** printed pages {spans(I["missing"])}')
    for f, say in (('hard to read', 'Hard to read: look at the page itself (`book.py picture`)'), ('a few smudges', 'A few smudges: check numbers and names'), ('picture only', 'Only a picture'), ('nothing on it', 'Nothing on it')):
        hit = [p for p in P if p['flag'] == f]
        if hit: L.append(f'- {say}: ' + ', '.join(p['name'] if not p['printed'] else str(p['printed']) for p in hit))
    return '\n'.join(L) + '\n'


def joined(t):
    """Letters a font joins into one sign (ﬁ, ﬂ, ﬀ, ﬃ, ﬄ) as the letters they are."""
    return re.sub('[\ufb00-\ufb06]', lambda m: ('ff', 'fi', 'fl', 'ffi', 'ffl', 'st', 'st')[ord(m[0]) - 0xfb00], t)


class Book:
    """A book that has been read: pages by printed number, and its whole text with the page of every spot."""
    def __init__(s, b):
        s.b = b; s.dir = READ / b['id']; s.info = load(s.dir / 'book.json'); s.pages = s.info['pages']; s.text = ''; s.at = []
        for p in s.pages: p['at'] = len(s.text); s.at.append(p['at']); s.text += s.page_text(p) + '\n'
    def page_at(s, pos):
        import bisect
        return s.pages[bisect.bisect_right(s.at, pos) - 1]
    def printed(s, n): return next((p for p in s.pages if p['printed'] == int(n)), None)
    def page_text(s, p): return joined((s.dir / 'pages' / f'{p["name"]}.txt').read_text(encoding='utf8'))
    def label(s, p): return str(p['printed']) if p['printed'] else f'PDF {p["pdf"]}'


def picture(b, pdf, bk, page):
    p = bk.printed(page) if str(page).isdigit() else next((x for x in bk.pages if x['name'] == page), None)
    if not p: raise SystemExit(f'No page {page}')
    pg = pdf_library().open(pdf)[p['pdf'] - 1]; f = bk.dir / 'pictures' / f'{p["name"]}.png'; f.parent.mkdir(exist_ok=True); r = pg.rect
    clip = pdf_library().Rect(r.x0 + (r.width / 2 if p['half'] == 'r' else 0), r.y0, r.x1 - (r.width / 2 if p['half'] == 'l' else 0), r.y1) if p['half'] else None
    pg.get_pixmap(dpi=150, clip=clip).save(f); return f
