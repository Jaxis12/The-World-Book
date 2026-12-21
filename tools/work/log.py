"""What each piece of work really took, measured from Claude Code's own records on this computer instead of guessed.

  python tools/work/log.py start "Name of the job" --kind campaign      kinds: book, campaign, template, site, art, other
  python tools/work/log.py done [--made 24] [--found 5] [--slipped 1] [--note "..."]
        made: how many things came out of it. found: mistakes the checks caught. slipped: mistakes that came out later
  python tools/work/log.py slipped "Name of the job" "what was wrong"    a mistake found after it was done
  python tools/work/log.py add "Name" --kind campaign --from 2026-12-21T04:00 --to 2026-12-21T06:00   a job from before (UTC). --helpers "Check .* campaign" counts only those helpers
  python tools/work/log.py report

The log is private (personal/work/log.json), because the names of jobs can be names of campaigns. Mistakes worth a lesson go in tools/work/LESSONS.md, which has no book content.
Numbers: "written" is what Claude wrote, "read" is new text it had to take in. The same text looked at again is counted apart ("again"): it's cheap, but it adds up in a long session.
"""
import argparse, datetime as dt, glob, json, os, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LOG = ROOT / 'personal' / 'work' / 'log.json'
KINDS = ['book', 'campaign', 'template', 'site', 'art', 'other']
now = lambda: dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def home():
    """Where Claude Code keeps the records of this project."""
    return Path(os.environ.get('WB_RECORDS') or Path.home() / '.claude' / 'projects' / ''.join(c if c.isalnum() else '-' for c in str(ROOT)))


def task_of(f):
    try: return json.loads(Path(f[:-6] + '.meta.json').read_text(encoding='utf8')).get('description', '')
    except (OSError, ValueError): return ''


def measure(start, end, folder=None, helpers=None):
    """Adds up every answer between two moments, helpers included. A pause of more than 10 minutes isn't counted as work.
    helpers: only the helpers whose task fits this pattern, and nothing else."""
    seen, times = {}, []
    folder = folder or home()
    for f in ([] if helpers else glob.glob(str(folder / '*.jsonl'))) + glob.glob(str(folder / '*' / 'subagents' / '*.jsonl')):
        if helpers and not re.search(helpers, task_of(f)): continue
        if dt.datetime.fromtimestamp(os.path.getmtime(f), dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ') < start: continue
        with open(f, encoding='utf8', errors='replace') as lines:
            for line in lines:
                if '"assistant"' not in line or '"usage"' not in line: continue
                try: o = json.loads(line)
                except ValueError: continue
                t = o.get('timestamp', '')
                if o.get('type') != 'assistant' or not start <= t < end: continue
                m = o['message']; u = m.get('usage') or {}
                seen[m.get('id')] = (u.get('output_tokens', 0), u.get('input_tokens', 0) + u.get('cache_creation_input_tokens', 0), u.get('cache_read_input_tokens', 0), 'subagents' in f and f)
                times.append(t)
    times = sorted(dt.datetime.fromisoformat(t.replace('Z', '+00:00')) for t in times)
    gaps = [(b - a).total_seconds() for a, b in zip(times, times[1:])]
    return {'written': sum(v[0] for v in seen.values()), 'read': sum(v[1] for v in seen.values()), 'again': sum(v[2] for v in seen.values()),
            'steps': len(seen), 'helpers': len({v[3] for v in seen.values() if v[3]}), 'minutes': round(sum(g for g in gaps if g < 600) / 60)}


def load(): return json.loads(LOG.read_text(encoding='utf8')) if LOG.exists() else []
def save(jobs): LOG.parent.mkdir(parents=True, exist_ok=True); LOG.write_text(json.dumps(jobs, indent=1, ensure_ascii=False), encoding='utf8')
def short(n): return f'{n / 1e6:.1f}M' if n >= 1e6 else f'{n / 1e3:.0f}k' if n >= 1000 else str(round(n))


def report(jobs):
    out = [f"{'job':34} {'kind':9} {'min':>4} {'written':>8} {'read':>7} {'again':>7} {'made':>5} {'each':>6} {'found':>5} {'slipped':>7}"]
    for j in jobs:
        if 'took' not in j: out.append(f"{j['name'][:34]:34} {j['kind']:9} busy since {j['from'][:16]}"); continue
        t = j['took']; made = j.get('made')
        out.append(f"{j['name'][:34]:34} {j['kind']:9} {t['minutes']:>4} {short(t['written']):>8} {short(t['read']):>7} {short(t['again']):>7} {made or '':>5} {short(t['written'] / made) if made else '':>6} {j.get('found', ''):>5} {len(j.get('slips', [])) or j.get('slipped', ''):>7}")
    return '\n'.join(out)


def main(argv=None):
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('do', choices=['start', 'done', 'slipped', 'add', 'report']); a.add_argument('words', nargs='*')
    a.add_argument('--kind', choices=KINDS, default='other'); a.add_argument('--from', dest='start'); a.add_argument('--to', dest='end'); a.add_argument('--note', default=''); a.add_argument('--helpers', help='only the helpers whose task fits this pattern')
    for n in ('made', 'found', 'slipped'): a.add_argument(f'--{n}', type=int)
    o = a.parse_args(argv); jobs = load(); busy = next((j for j in jobs if 'took' not in j), None)
    if o.do == 'start':
        if not o.words: sys.exit('Give the job a name.')
        if busy: sys.exit(f"Still busy with: {busy['name']}. Say done first.")
        jobs.append({'name': o.words[0], 'kind': o.kind, 'from': now()}); save(jobs); print('Started.'); return
    if o.do in ('done', 'add'):
        if o.do == 'add':
            if not (o.words and o.start and o.end): sys.exit('add needs a name, --from and --to.')
            busy = {'name': o.words[0], 'kind': o.kind, 'from': o.start}; jobs.append(busy)
        elif not busy: sys.exit('Nothing was started.')
        busy['to'] = o.end or now(); busy['took'] = measure(busy['from'], busy['to'], helpers=o.helpers)
        if not busy['took']['steps']: sys.exit('No records from that time on this computer, so nothing was written down.')
        busy.update({k: v for k in ('made', 'found', 'slipped', 'note') if (v := getattr(o, k)) not in (None, '')}); save(jobs)
    if o.do == 'slipped':
        j = next((j for j in reversed(jobs) if o.words and o.words[0].lower() in j['name'].lower()), None)
        if not j or len(o.words) < 2: sys.exit('Which job, and what was wrong?')
        j.setdefault('slips', []).append(o.words[1]); save(jobs)
    print(report(jobs))


if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf8')
    main()
