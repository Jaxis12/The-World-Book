"""python tests/test_work.py   The work log adds up made-up records the right way."""
import json, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools' / 'work'))
import log

with tempfile.TemporaryDirectory() as d:
    d = Path(d); sub = d / 's1' / 'subagents'; sub.mkdir(parents=True)
    line = lambda t, i, out, new, again: json.dumps({'type': 'assistant', 'timestamp': f'2026-01-01T{t}Z', 'message': {'id': i, 'usage': {'output_tokens': out, 'input_tokens': 1, 'cache_creation_input_tokens': new - 1, 'cache_read_input_tokens': again}}}) + '\n'
    (d / 's1.jsonl').write_text(line('09:59:00.0', 'before', 999, 999, 999) + line('10:00:00.0', 'a', 5, 10, 100) + line('10:00:05.0', 'a', 50, 10, 100) + 'not json "assistant" "usage"\n' + line('10:05:00.0', 'b', 30, 20, 200) + line('11:05:00.0', 'c', 20, 5, 300) + line('12:00:00.0', 'after', 999, 999, 999), encoding='utf8')
    (sub / 'agent-x.jsonl').write_text(line('10:06:00.0', 'x', 7, 3, 0), encoding='utf8'); (sub / 'agent-x.meta.json').write_text('{"description": "Check part 1"}', encoding='utf8')
    got = log.measure('2026-01-01T10:00', '2026-01-01T12:00', d)
    assert got == {'written': 107, 'read': 38, 'again': 600, 'steps': 4, 'helpers': 1, 'minutes': 6}, got      # an answer written down twice counts once, and the hour's pause doesn't count
    assert log.measure('2026-01-01T10:00', '2026-01-01T12:00', d, '^Check')['written'] == 7
    log.LOG = d / 'work' / 'log.json'; log.home = lambda: d
    log.main(['add', 'A job', '--kind', 'book', '--from', '2026-01-01T10:00', '--to', '2026-01-01T12:00', '--made', '2']); log.main(['slipped', 'a job', 'a wrong number'])
    j = log.load()[0]; assert j['took']['written'] == 107 and j['slips'] == ['a wrong number'], j
    try: log.main(['add', 'Nothing', '--from', '2025-01-01', '--to', '2025-01-02']); raise AssertionError('a job without records was written down')
    except SystemExit: assert len(log.load()) == 1
print('ok')
