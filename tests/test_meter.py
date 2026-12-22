"""python tests/test_meter.py   The book runs' meter: adds up usage in the 5-hour window from transcripts, learns a window's size, leaves 12.5% free."""
import json, os, sys, tempfile, time, datetime as dt
from pathlib import Path
tmp = Path(tempfile.mkdtemp()); os.environ['WORLDBOOK_TRANSCRIPTS'] = str(tmp / 'projects')
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools' / 'books'))
import meter
meter.READINGS = tmp / 'meter.json'; meter.HERE = tmp
bad = 0
def ok(c, m):
    global bad
    if not c: bad += 1; print('FAIL', m)
def iso(t): return dt.datetime.fromtimestamp(t, dt.timezone.utc).isoformat().replace('+00:00', 'Z')
d = tmp / 'projects' / 'C--x'; d.mkdir(parents=True); f = d / 'a.jsonl'; now = time.time()
def msg(t, out, mid): return json.dumps({'type': 'assistant', 'timestamp': iso(t), 'message': {'id': mid, 'usage': {'output_tokens': out}}}) + '\n'
f.write_text(msg(now - 7 * 3600, 1_000_000, 'old') + msg(now - 3600, 1_000_000, 'm1') + msg(now - 1800, 1_000_000, 'm1') + msg(now - 600, 500_000, 'm2'), encoding='utf8')      # one message written twice counts once
m = meter.now()
ok(abs(m['units'] - 30) < 0.01, f'the window has 1M + 0.5M output tokens = 30 units: {m["units"]}')
ok(abs(m['start'] - (now - 3600)) < 2, 'the window starts with its first message, not the one 7 hours ago')
ok(abs(m['used'] - 100 * 30 / meter.DEFAULT_SIZE) < 0.01 and meter.room(), 'used is a share of the default size, with room left')
meter.note(10); meter._last = (0, None)
ok(abs(meter.size() - 300) < 0.01, f'a reading of 10% at 30 units makes a window 300 units: {meter.size()}')
with open(f, 'a', encoding='utf8') as h: h.write(msg(now - 60, 12_000_000, 'm3'))      # 240 more: 270 of 300 = 90%
meter._last = (0, None); m = meter.now()
ok(m['used'] > 87.5 and not meter.room() and not meter.room(start=True), f'at {m["used"]:.0f}% the books stop: 12.5% is left for the owner')
meter.note(50, iso(now + 1200)); meter._last = (0, None); m = meter.now()
ok(abs(m['ends'] - (now + 1200)) < 2 and abs(meter.size() - 540) < 0.5, 'the reset time written down sets the window, and 270 units at 50% makes it 540')
ok(meter.room(start=True), 'at 50% the books go on')
print('ok: the book runs leave 12.5% of each window' if not bad else f'{bad} failed'); sys.exit(1 if bad else 0)
