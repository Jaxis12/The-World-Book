"""How much of Claude's 5-hour usage window is used, as near as can be told from this PC, so book runs leave room for the owner.

The plan's own meter is only in the app, so this works it out: every Claude Code session on this PC writes a transcript
(~/.claude/projects/*/*.jsonl, helpers in <session>/subagents/) with each message's tokens. They're weighted like the
price list (written text costs most, re-reading cached text least), added up for the current window, and compared with
what a whole window holds. That size is learnt: each time the limit is really reached (100%), and whenever Claude in the
app writes down the meter's reading (`pipeline.py meter <percent> [resets at]`). Usage on claude.ai itself isn't seen.
"""
import datetime as dt
import glob
import json
import os
import threading
import time
from pathlib import Path

HERE = Path(os.environ.get('WORLDBOOK_PRIVATE') or Path(__file__).resolve().parents[2] / 'personal' / 'books' / 'dnd') / 'books' / 'pipeline'      # the tests use a folder of their own
READINGS = HERE / 'meter.json'
PROJECTS = Path(os.environ.get('WORLDBOOK_TRANSCRIPTS') or Path.home() / '.claude' / 'projects')
WINDOW = 5 * 3600
KEEP = 12.5        # % of every window left for the owner
START_BELOW = 80   # no new book session from here on: a session can add several % before it ends
DEFAULT_SIZE = 394  # units in a whole window, as measured on 2026-12-22 (7% = 27.6 units, with the doubled limit)
W = {'in': 4, 'w5': 5, 'w1': 8, 'rd': 0.2, 'out': 20}  # per million tokens, as the Opus 5.5 / 5.6 prices weigh them

_lock = threading.Lock()
_seen = {}      # file: (bytes read, {message id: (time, units)})
_last = (0, None)


def cost(u):
    cc = u.get('cache_creation') or {}
    w1, w5 = cc.get('ephemeral_1h_input_tokens'), cc.get('ephemeral_5m_input_tokens')
    if w1 is None and w5 is None: w1, w5 = 0, u.get('cache_creation_input_tokens') or 0
    return ((u.get('input_tokens') or 0) * W['in'] + (w5 or 0) * W['w5'] + (w1 or 0) * W['w1']
            + (u.get('cache_read_input_tokens') or 0) * W['rd'] + (u.get('output_tokens') or 0) * W['out']) / 1e6


def stamp(s):
    try: return dt.datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp()
    except (ValueError, AttributeError): return 0


def messages(since):
    """(time, units) of every message since `since` (seconds), reading only what's new in each transcript."""
    files = glob.glob(str(PROJECTS / '*' / '*.jsonl')) + glob.glob(str(PROJECTS / '*' / '*' / 'subagents' / '**' / '*.jsonl'), recursive=True)
    out = []
    for f in files:
        try:
            if os.path.getmtime(f) < since: continue
            pos, got = _seen.get(f, (0, {}))
            size = os.path.getsize(f)
            if size < pos: pos, got = 0, {}
            if size > pos:
                with open(f, 'rb') as h:
                    h.seek(pos); data = h.read(); end = data.rfind(b'\n') + 1      # only whole lines: a session may be writing one now
                for line in data[:end].splitlines():
                    if b'"assistant"' not in line or b'"usage"' not in line: continue
                    try: o = json.loads(line)
                    except ValueError: continue
                    m = o.get('message') or {}
                    if o.get('type') == 'assistant' and m.get('usage'): got.setdefault(m.get('id') or len(got), (stamp(o.get('timestamp', '')), cost(m['usage'])))      # a message is written once per part: count it once, at its first
                _seen[f] = (pos + end, got)
            out += [v for v in got.values() if v[0] >= since]
        except OSError: continue
    return sorted(out)


def readings():
    try: return json.loads(READINGS.read_text(encoding='utf8'))
    except (OSError, ValueError): return {'readings': []}


def window(now=None, msgs=None):
    """(start, end) of the 5-hour window now: from the meter's reset time if one was written down, else from the
    messages (a window starts with the first message after the last one ended)."""
    now = now or time.time(); R = readings()
    end = stamp(R.get('resets', '')) if R.get('resets') else 0
    while end and end <= now: end += WINDOW      # it has reset since: the next window is the same length
    if end and end - WINDOW <= now: return end - WINDOW, end
    msgs = msgs if msgs is not None else messages(now - 4 * WINDOW)
    start = None
    for t, _ in msgs:
        if start is None or t >= start + WINDOW: start = t
    if start is None or now >= start + WINDOW: return now, now + WINDOW
    return start, start + WINDOW


def size():
    """Units in a whole window: the newest reading taken at 5% or more, else the default."""
    for r in reversed(readings()['readings']):
        if r.get('percent', 0) >= 5 and r.get('units', 0) > 0: return r['units'] * 100 / r['percent']
    return DEFAULT_SIZE


def now():
    """{'used': % of this window, 'units', 'size', 'ends': seconds}. Cached for 30 seconds: several books ask."""
    global _last
    with _lock:
        if _last[1] and time.time() - _last[0] < 30: return _last[1]
        t = time.time(); start, end = window(t)
        units = sum(c for ts, c in messages(start) if ts >= start)
        s = size(); r = {'used': 100 * units / s, 'units': round(units, 1), 'size': round(s), 'ends': end, 'start': start}
        _last = (t, r); return r


def note(percent, resets=None):
    """The meter's real reading (from the app, or 100 when the limit is reached): sets how big a window is."""
    global _last
    _last = (0, None); m = now(); R = readings()
    R['readings'] = (R['readings'] + [{'at': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'), 'percent': percent, 'units': m['units']}])[-50:]
    if resets and len(resets) <= 5 and ':' in resets:      # a clock time like "01:50": the next time the clock shows it
        h, mi = map(int, resets.split(':')); at = dt.datetime.now().replace(hour=h, minute=mi, second=0, microsecond=0)
        resets = (at if at > dt.datetime.now() else at + dt.timedelta(days=1)).isoformat(timespec='minutes')
    if resets: R['resets'] = resets
    HERE.mkdir(parents=True, exist_ok=True); READINGS.write_text(json.dumps(R, indent=1), encoding='utf8')
    _last = (0, None); return now()


def room(start=False):
    """True while book work may go on: below KEEP left over (or, to start a new session, below START_BELOW)."""
    return now()['used'] < (START_BELOW if start else 100 - KEEP)
