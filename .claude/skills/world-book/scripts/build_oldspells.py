#!/usr/bin/env python3
"""Build docs/worlds/dnd/spells/oldspells.json: 2014 versions of spells whose rules have changed, for the Old Arcana book.

  python3 build_oldspells.py <clone of github.com/5e-bits/5e-database> <clone of github.com/open5e/open5e-api>

The old text is SRD 5.1 (CC-BY-4.0). What's different now was written for this book: old-spells.txt, one line a spell,
  2014 name|current name|big or small|what's different now
"""
import json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = HERE.parents[4]
TIMES = {'1 action': 'Action', '1 bonus action': 'Bonus Action'}

# The first source mangled these (poor wording, or the higher slots are missing or wrong), so the text comes from Open5e's copy of the same SRD.
DAMAGED = ['Animal Friendship', 'Conjure Animals', 'Dominate Beast', 'Fire Shield', 'Heroism', 'Hold Monster', 'Shatter', 'True Polymorph']
CLASSES = {'Arcane Eye': ['wizard'], 'Create Food and Water': ['cleric', 'paladin'], 'Divination': ['cleric'], 'Meld Into Stone': ['cleric', 'druid']}
TIME = {'Counterspell': 'Reaction, which you take when you see a creature within 60 feet of you casting a spell'}

# Long paragraphs are split before these words, so they're easier to read
SPLIT = {'Dominate Beast': ['While the beast is charmed', 'You can use your action', 'Each time the target'],
         'Magnificent Mansion': ['The place is furnished', 'A staff of 100'],
         'True Polymorph': ['The transformation lasts', 'An unwilling creature', 'The target assumes the hit points', 'The creature is limited', "The target's gear melds", 'The creature is friendly', 'If the spell becomes'],
         'Animate Objects': ['Each target animates', 'It has blindsight', 'When the animated object']}
ABILITY = re.compile(r'\b(strength|dexterity|constitution|intelligence|wisdom|charisma)(?= (?:saving throw|check|score|modifier|save|\())')


def tidy(name, t):
    t = re.sub(r'(?<=\w)\s*--\s*(?=\w)', '—', t).replace('##### ', '')
    t = re.sub(r'^Animated Object Statistics$', '**Animated Object Statistics**', t, flags=re.M)
    t = re.sub(r'^(Fissures|Structures)\. ', r'***\1.*** ', t, flags=re.M)
    t = ABILITY.sub(lambda m: m[0].capitalize(), t)
    for words in SPLIT.get(name, []):
        assert words in t, (name, words)
        t = re.sub(r'\s+' + re.escape(words), '\n' + words, t, count=1)
    return re.sub(r'(?<=\S) {2,}(?=\S)', ' ', re.sub(r'[ ]*\n\s*', '\n', t)).strip()


def when(t):
    t = re.sub(r'^1 reaction,? ?', 'Reaction, ', t).rstrip(', ')
    return TIMES.get(t, t)


def main():
    src = Path(sys.argv[1]) / 'src/2014/en/5e-SRD-Spells.json'
    old = {s['name']: s for s in json.loads(src.read_text(encoding='utf-8'))}
    good = {x['fields']['name']: x['fields'] for x in json.loads((Path(sys.argv[2]) / 'data/v2/wizards-of-the-coast/srd-2014/Spell.json').read_text(encoding='utf-8'))}
    now = {s['n'] for s in json.loads((ROOT / 'docs/worlds/dnd/spells/spells.json').read_text(encoding='utf-8'))}
    out, bad = [], []
    for line in (HERE.parents[1] / 'old-spells.txt').read_text(encoding='utf-8').splitlines():
        if not line.strip() or line.startswith('#'):
            continue
        name, today, size, note = [x.strip() for x in line.split('|')]
        s = old.get(name)
        if not s or today not in now or size not in ('big', 'small') or not note:
            bad.append(line); continue
        if name in DAMAGED:
            s = {**s, 'desc': [re.sub(r'^- (?=Each beast)', '\n', good[name]['desc'], flags=re.M)], 'higher_level': [good[name]['higher_level']]}
        d = dict(n=name, now=today if today != name else None, big=size == 'big' or None, ch=note, book='2014 rules (SRD 5.1)',
                 l=s['level'], c=CLASSES.get(name) or sorted(c['index'] for c in s['classes']), s=s['school']['name'], t=TIME.get(name) or when(s['casting_time']), r=s['range'],
                 comp=', '.join(s['components']), mat=(s.get('material') or '').rstrip('.'), d=re.sub(r'^up to', 'Up to', s['duration'], flags=re.I),
                 conc=s['concentration'] or None, rit=s['ritual'] or None, atk=1 if s.get('attack_type') else None,
                 desc=tidy(name, '\n'.join(s['desc'])), up=tidy('', ' '.join(s.get('higher_level') or [])))
        out.append({k: v for k, v in d.items() if v not in (None, '')})
    if bad:
        sys.exit('These lines don’t fit:\n' + '\n'.join(bad))
    (ROOT / 'docs/worlds/dnd/spells/oldspells.json').write_text('[' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in out) + ']\n', encoding='utf-8', newline='\n')
    print(len(out), 'older versions,', sum(1 for x in out if x.get('big')), 'of them big changes')


main()
