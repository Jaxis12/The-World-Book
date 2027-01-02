#!/usr/bin/env python3
"""Build docs/worlds/dnd/characters/players.json and docs/worlds/dnd/spells/spells.json for the character builder.

Only openly licensed text goes in, because the site is public:
  SRD 5.2 (CC-BY-4.0)         classes, subclasses, species, feats, spells, gear, 4 backgrounds
  Level Up / A5E (CC-BY-4.0)  backgrounds
  Tome of Heroes, Tal'Dorei Campaign Setting, Open5e originals (OGL 1.0a)  subclasses and backgrounds

usage: build_players.py <5e-database clone> <open5e-api clone>
"""
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from players_tables import (ARMOR_KIND, BACKGROUNDS, CASTING, CLASSES, KITS, LINEAGES, OGL_NOTICES, OPEN5E_DIRS,  # noqa: E402
                            SKILLS, SOURCES, SPECIES_GOOD, THIRD)
from wb_common import slugify, world_file  # noqa: E402

MAX = 20
SRD = 'wizards-of-the-coast/srd-2024/'
GEAR_FIX = {'Longbow': 50, 'Hand Crossbow': 75, 'Dart': 0.05}      # same list as GEAR_FIX in docs/worlds/dnd/world.js
# Features the source has no level for, or a misspelt name.
FEATURE_LEVEL = {('monk', 'Deflect Attacks'): 3}
FEATURE_NAME = {'Magic Cunning': 'Magical Cunning', 'Studdied Attacks': 'Studied Attacks', 'Unarmoed Movement': 'Unarmored Movement'}
SUB_LEVEL = {'Dragon Companion': 18}      # 19 in the source, 18 in the SRD
# Numbers in the source's class tables that differ from the official SRD 5.2.1 (every table was compared on 2026-12-21).
TABLE_FIX = {('druid', 'cantrips'): {7: 3, 16: 4}, ('wizard', 'prepared'): {14: 18, 15: 19, 16: 21, 17: 22, 18: 23, 19: 24, 20: 25}}
BOON_PLUS = {'boon-of-irresistible-offense': ['STR', 'DEX'], 'boon-of-spell-recall': ['INT', 'WIS', 'CHA']}
SKIP_FEATURE = re.compile(r'Spell List$|Subclass(es)?$|^Core .* Traits$| Options$')


def load(p):
    return json.loads(Path(p).read_text(encoding='utf-8'))


def clean(t):
    """Tidy text that came out of PDFs: split words, curly quotes, trailing spaces."""
    t = (t or '').replace('\r', '').replace('’', "'").replace('‘', "'").replace('­', '')
    t = re.sub(r'([a-z])- (?!and |or |to )([a-z])', r'\1\2', t)
    t = t.replace('**_', '***').replace('_**', '***').replace('Rouge Level', 'Rogue Level').replace('Shielf of', 'Shield of')
    t = re.sub(r'[ \t]+\n', '\n', t)
    return re.sub(r'\n{3,}', '\n\n', t).strip()


CUT_OFF = {'Telekinesis': (' such as manipulating a simple tool,', ' opening a door or a container, stowing or retrieving an item from an open container, or pouring the contents from a vial.')}


def chapter_text(chapter, spell, lasts):
    """A spell's text and its higher-level part from the SRD chapter, which keeps the paragraphs, headings, lists and tables
    that the first source lost."""
    name = r'\W?'.join(re.split(r'\W', re.escape(spell).replace('\\', '')))
    body = re.search(rf'^#### \**{name}a?\**[ ]*\n(.*?)(?=^####? |\Z)', chapter, re.M | re.S | re.I).group(1)
    first, rest = re.search(r'\*\*Duration:?\*\*:?[ ]*(.*)\n([\s\S]*)', body).groups()
    first = re.sub(r'^Concentration, *', '', first.strip())      # in a few, the text starts on the same line as the duration
    first = first[len(lasts):] if first.lower().startswith(lasts.lower()) else ''
    t = re.sub(r'^>.*\n?', '', first + '\n\n' + rest, flags=re.M)
    t = re.sub(r'^Table: *(.+?)[* ]*$', r'**\1**', t, flags=re.M).replace('**_', '***').replace('_**', '***')
    t = re.sub(r'(?<=[a-z0-9,])[ ]*\n\n(?=[A-Za-z])', ' ', t)             # a paragraph cut in two by the end of a page
    t = re.sub(r'^\*\*\*?([^*\n]+?)\.?\*\*\*?', lambda m: f'***{m[1]}.***' if t[m.end():m.end() + 1] not in ('', '\n') else m[0], t, flags=re.M)
    t = re.sub(r'(?<!\n)\n(?=\*\*\*)', '\n\n', t)                    # each heading gets its own paragraph
    t = re.sub(r'-{4,}', '---', t); t = re.sub(r' {2,}\|', ' |', t)
    t, *up = re.split(r'\*\*\*(?:Using a Higher-?\s?Level Spell Slot|Cantrip Upgrade)\.\*\*\*', t)
    t, up = clean(t), clean(' '.join(up))
    if spell in CUT_OFF:
        last, more = CUT_OFF[spell]
        assert t.endswith(last), spell
        t += more
    return t, up


# Spells that make a creature: its stat block was squashed into one paragraph, so it's read from Open5e's copy of the SRD chapter.
BLOCKS = {'Animate Objects': 'Animated Object', 'Find Steed': 'Otherworldly Steed', 'Giant Insect': 'Giant Insect', 'Summon Dragon': 'Draconic Spirit'}


def block(chapter, name):
    """One creature from the spells chapter: {name, type, ac, hp, speed, abilities, saves, ..., traits, actions, bonus}."""
    body = re.search(rf'^> #### \**{name}\**\s*\n((?:>.*\n)+)', chapter, re.M).group(1)
    out, part = dict(name=name), None
    for l in re.sub(r'^> ?', '', body, flags=re.M).replace(' **CR** ', '\n**CR** ').split('\n'):
        l = l.strip()
        if m := re.match(r'#+ (Traits|Actions|Bonus Actions)$', l):
            part = out.setdefault({'Traits': 'traits', 'Actions': 'actions', 'Bonus Actions': 'bonus'}[m[1]], [])
        elif m := re.match(r'\| (Str|Dex|Con|Int|Wis|Cha) +\| (\d+) +\| [+-]\d+ +\| ([+-]\d+)', l):
            out.setdefault('abilities', []).append(int(m[2])); out.setdefault('saves', {})[m[1].upper()] = int(m[3])
        elif part is not None and l:
            n, d = re.match(r'([^(.]+(?:\([^)]*\))?)\.\s*(.+)', re.sub(r'[*_]', '', l).lstrip('.')).groups()
            part.append(dict(name=n, desc=clean(d)))
        elif m := re.match(r'\*\*(AC|HP|Speed|Resistances|Immunities|Senses|Languages|CR)\*\* (.+)', l):
            out[m[1].lower()] = clean(m[2])
        elif m := re.fullmatch(r'\*([^*]+)\*', l):
            out['type'] = m[1]
    assert len(out['abilities']) == 6 and out['ac'] and out['hp'] and out['cr'] and out['actions'], out
    return out


def norm(s):
    return re.sub(r'[^a-z]', '', s.lower())


class Build:
    def __init__(self, srd_dir, open_dir):
        self.b = Path(srd_dir) / 'src/2024/en'
        self.o = Path(open_dir) / 'data/v2'
        self.v1 = Path(open_dir) / 'data/v1'
        self.notes = []

    def srd(self, name):
        return load(self.b / f'5e-SRD-{name}.json')

    # ---------------------------------------------------------------- spells
    def spells(self):
        out = []
        chapter = (self.o.parent / 'raw_sources/srd_5_2/sections/08_b_spellsaz.md').read_text(encoding='utf-8')
        for s in self.srd('Spells'):
            # a few entries have their components stuck on the end of the range
            reach, _, parts = s['range'].partition(' Component: ')
            lasts = re.sub(r'^(Concentration,? )?up to', 'Up to', s['duration'], flags=re.I)
            d = dict(n=s['name'], l=s['level'], c=sorted(c['index'] for c in s['classes']), s=s['school']['name'],
                     t=s['casting_time'], r=reach, comp=parts or ', '.join(s['components']), mat=clean(s.get('material')),
                     d=lasts, conc=s.get('concentration') or s['duration'].startswith('Conc') or None, rit=s.get('ritual') or None,
                     atk=1 if s.get('attack_type') else None, desc=clean(s['description']), up=clean(s.get('higher_level')))
            words = lambda x: sorted(re.findall('[a-z0-9]', re.sub(r'using a higher-level spell slot|cantrip upgrade', '', x.lower())))
            before, (d['desc'], d['up']) = d['desc'] + (d['up'] or ''), chapter_text(chapter, d['n'], lasts)
            if d['n'] in BLOCKS:
                d['block'] = block(chapter, BLOCKS[d['n']])
            d['desc'] = d['desc'].replace('or Fiend which', 'or Fiend—which')
            if words(before) != words(d['desc'] + (d['up'] or '')):
                self.notes.append(f"{d['n']}: the two sources differ by {len(words(d['desc'] + (d['up'] or ''))) - len(words(before))} letters")
            d['mat'] = re.sub(r'^\((?=[^)]*$)', '', d['mat']).replace('such as, ', 'such as ').replace(',,', ',')
            d['mat'] = re.sub(r'(black|worth|which|the|stone|a|\d\+), (?=[a-zG\d])', r'\1 ', d['mat'])      # commas left by line ends
            d['mat'] = re.sub(r'(tools|runes)-(?=such|worth)', r'\1—', d['mat'])
            out.append({k: v for k, v in d.items() if v not in (None, '')})
        self.spell_by_norm = {norm(s['n']): s['n'] for s in out}
        return out

    def spell_name(self, raw):
        raw = re.sub(r'\s*\([^)]*\)\s*$', '', raw).strip(' *_,.')      # "(snakes only)" stays in the feature's own table
        return self.spell_by_norm.get(norm(raw), raw[:1].upper() + raw[1:])

    def spell_table(self, text):
        """A markdown spell table as {'always': {class level: [names]}} (domain and oath spells), or
        {'extra': [[spell level, name]]} (patron lists that add to what you can choose)."""
        always, extra = defaultdict(list), []
        expanded = re.search(r'Spell Level\s*\|', text)
        for row in text.splitlines():
            m = re.match(r'\s*\|?\s*(\d+)(?:st|nd|rd|th)?\s*\|\s*(.+?)\s*\|?\s*$', row)
            if not m:
                continue
            n = int(m.group(1))
            names = [self.spell_name(x) for x in re.split(r'[,|]', m.group(2)) if x.strip(' *_-')]
            if expanded and n <= 9:
                extra += [[n, x] for x in names]
            elif not expanded and n <= MAX:
                always[max(3, n)] += names
        return {k: v for k, v in (('always', dict(always)), ('extra', extra)) if v}

    # ---------------------------------------------------------------- classes
    def classes(self):
        lv, by = defaultdict(list), defaultdict(list)
        for i in load(self.o / SRD / 'ClassFeatureItem.json'):
            lv[i['fields']['parent']].append(i['fields']['level'])
        for x in load(self.o / SRD / 'ClassFeature.json'):
            by[x['fields']['parent'].replace('srd-2024_', '')].append(x)
        self.srd_features, self.srd_levels = by, lv
        table = defaultdict(dict)
        for row in self.srd('Levels'):
            if row['level'] <= MAX and not row.get('subclass'):
                table[row['class']['index']][row['level']] = row
        hit_dice = {x['index']: x['hit_die'] for x in self.srd('Classes')}
        out = []
        for slug, c in CLASSES.items():
            assert hit_dice[slug] == c['hd'], slug
            fs = []
            for x in by[slug]:
                name, desc = x['fields']['name'], x['fields']['desc']
                if desc.strip() == '[Column data]' or SKIP_FEATURE.search(name):
                    continue
                level = FEATURE_LEVEL.get((slug, name)) or min(lv[x['pk']] or [0])
                if not level:
                    self.notes.append(f'{slug}: no level for {name}')
                elif level <= MAX:
                    fs.append(dict(n=FEATURE_NAME.get(name, name), l=level, d=clean(desc)))
            fs.sort(key=lambda f: f['l'])
            levels = []
            for n in range(1, MAX + 1):
                sp = table[slug][n].get('spellcasting') or {}
                row = dict(table[slug][n].get('class_specific') or {})
                if sp:
                    row['slots'] = [sp.get(f'spell_slots_level_{k}') or 0 for k in range(1, 10)]
                    row['cantrips'] = sp.get('cantrips_known') or 0
                    row['prepared'] = sp.get('prepared_spells') or 0
                    row.update({k: v[n] for (c_, k), v in TABLE_FIX.items() if c_ == slug and n in v})
                levels.append(row)
            names = list(SKILLS) if c['skills'][1] == '*' else c['skills'][1].split(', ')
            assert all(s in SKILLS for s in names), slug
            d = dict(slug=slug, name=slug.capitalize(), **{k: c[k] for k in ('good', 'hard', 'hd', 'primary', 'saves', 'weapons', 'armor', 'array')},
                     skills=dict(n=c['skills'][0], of=names), features=fs, levels=levels,
                     gear=[dict(items=[list(i) for i in g if not isinstance(i, int)], gp=g[-1]) for g in c['gear']])
            for k in ('tools', 'either'):
                if c.get(k):
                    d[k] = c[k]
            if slug in CASTING:
                d['casting'] = CASTING[slug]
            out.append(d)
        return out

    def option_list(self, cls, name):
        """Metamagic or Eldritch Invocation options, one per ### heading."""
        desc = next(x['fields']['desc'] for x in self.srd_features[cls] if x['fields']['name'] == name)
        desc = re.sub(r'^ (Subtle Spell)$', r'### \1', desc, flags=re.M)
        out = []
        for part in re.split(r'^### ', desc, flags=re.M)[1:]:
            title, body = part.split('\n', 1)
            o = dict(n=title.strip(' *'), d=clean(re.sub(r'\*Prerequisite: .+?\*', '', body)))
            m = re.search(r'\*Prerequisite: (.+?)\*', body)
            if m:
                level = re.search(r'Level (\d+)\+', m.group(1))
                o['l'] = int(level.group(1)) if level else 1
                pact = re.search(r"([A-Z][\w' ]+?) Invocation", m.group(1))
                if pact:
                    o['needs'] = pact.group(1)
            if o.get('l', 1) <= MAX:
                out.append(o)
        return out

    # ---------------------------------------------------------------- subclasses
    def subclasses(self):
        out = []
        for s in self.srd('Subclasses'):
            fs, later, always = [], [], defaultdict(list)
            key = next(k for k in self.srd_features if slugify(k) in (s['index'], slugify(s['name'])) or s['index'] in slugify(k) or slugify(k).endswith('-' + s['index']))
            for x in self.srd_features[key]:
                level = SUB_LEVEL.get(x['fields']['name']) or min(self.srd_levels[x['pk']] or [3])
                if level <= MAX:
                    fs.append(dict(n=x['fields']['name'], l=level, d=clean(x['fields']['desc'])))
                else:
                    later.append([level, x['fields']['name']])
            for x in self.srd_features[key]:
                if x['fields']['name'].endswith('Spells') and 'Circle' not in x['fields']['name']:   # Circle of the Land picks a land instead
                    always.update(self.spell_table(x['fields']['desc'].replace('Shielf', 'Shield')).get('always', {}))
            if not always and any(x['fields']['name'].endswith('Spells') for x in self.srd_features[key]) and 'land' not in s['index']:
                self.notes.append(f"{s['name']}: no spells found in its table")
            d = dict(slug=s['index'], name=s['name'], cls=s['class']['index'], src='srd', blurb=clean(s.get('summary')), features=sorted(fs, key=lambda f: f['l']), later=sorted(later))
            if always:
                d['spells'] = dict(always=always)
            out.append(d)
        for src in ('toh', 'open5e', 'tdcs'):
            for folder in OPEN5E_DIRS[src]:
                out += self.other_subclasses(src, folder)
        return out

    def other_subclasses(self, src, folder):
        lv, by, out = defaultdict(list), defaultdict(list), []
        for i in load(self.o / folder / 'ClassFeatureItem.json'):
            lv[i['fields']['parent']].append(i['fields']['level'])
        for x in load(self.o / folder / 'ClassFeature.json'):
            by[x['fields']['parent']].append(x)
        compare = re.compile(r'^\W*Compare to the [^\n]*\n*', re.I)
        for c in load(self.o / folder / 'CharacterClass.json'):
            name, cls = c['fields']['name'], c['fields']['subclass_of'].split('_')[1]
            fs, later, sp = [], [], {}
            for x in by[c['pk']]:
                f = x['fields']
                level = min(lv[x['pk']] or [3])
                fname = re.sub(r' \(table\)$|\.$', '', f['name'].replace('Mischeif', 'Mischief').replace('Death Domain', 'Demise Domain').replace('Smuggler-s', "Smuggler's"))
                if level > MAX:
                    later.append([level, fname])
                    continue
                # older books hand out subclass features at 1 and 2; the 2024 rules start subclasses at 3
                fs.append(dict(n=fname, l=max(3, level), d=clean(compare.sub('', f['desc']))))
                if re.search(r'spell|magic', fname, re.I) and '|' in f['desc'] and 'Spells Known' not in f['desc']:
                    sp.update(self.spell_table(f['desc']))
                    if sp.get('always'):
                        fs[-1]['l'] = min([fs[-1]['l'], *sp['always']])      # shown from the first level it gives a spell
            blurb = clean(compare.sub('', c['fields'].get('desc') or ''))
            if not fs:
                fs, later, blurb = self.from_v1(name)
            if not fs:
                self.notes.append(f'{src} {name}: no features in the data, left out')
                continue
            d = dict(slug=f'{src}-{slugify(name)}', name=name, cls=cls, src=src, blurb=blurb, features=sorted(fs, key=lambda f: f['l']), later=sorted(later))
            if not folder.endswith('2024'):
                d['old'] = True
            if sp:
                d['spells'] = sp
            if slugify(name) in THIRD:
                lst, ab, cantrips = THIRD[slugify(name)]
                d['third'] = dict(list=lst, ability=ab, cantrips=cantrips)      # slots and spells known: THIRD in rules.js
            out.append(d)
        return out

    def from_v1(self, name):
        """Open5e's older export, for a subclass whose features are missing from the new one."""
        for x in load(self.v1 / 'toh/Archetype.json'):
            if x['fields']['name'] == name:
                parts, fs, later = re.split(r'^#####\s*', x['fields']['desc'], flags=re.M), [], []
                for p in parts[1:]:
                    title, body = p.split('\n', 1)
                    m = re.search(r'(\d+)(?:st|nd|rd|th) level', body)
                    level = int(m.group(1)) if m else 3
                    if level <= MAX:
                        fs.append(dict(n=title.strip(), l=max(3, level), d=clean(body)))
                    else:
                        later.append([level, title.strip()])
                return fs, later, clean(parts[0])
        return [], [], ''

    # ---------------------------------------------------------------- species, feats, gear
    def species(self):
        traits = defaultdict(dict)
        for x in load(self.o / SRD / 'SpeciesTrait.json'):
            traits[x['fields']['parent'].split('_')[1]][x['fields']['name']] = clean(x['fields']['desc'])
        giant = {t['name'].split(': ')[-1]: clean(t['description']) for t in self.srd('Traits') if t['index'].startswith('giant-ancestry-')}
        out = []
        for s in self.srd('Species'):
            slug, fs = s['index'], traits[s['index']]
            d = dict(slug=slug, name=s['name'], good=SPECIES_GOOD[slug], speed=s['speed'],
                     sizes=['Medium', 'Small'] if slug in ('human', 'tiefling') else ['Small' if 'Small' in fs['Size'] else 'Medium'],
                     darkvision=int(re.search(r'(\d+) feet', fs['Darkvision']).group(1)) if 'Darkvision' in fs else 0,
                     traits=[dict(n=n, d=t, **({'l': 5} if n in ('Draconic Flight', 'Large Form') else {})) for n, t in fs.items() if n not in ('Size', 'Speed', 'Darkvision')])
            if slug in LINEAGES:
                label, opts = LINEAGES[slug]
                d['lineage'] = dict(label=label, options=[dict(n=n, **(dict(note=giant[n]) if slug == 'goliath' else o)) for n, o in opts])
                for o in d['lineage']['options']:
                    if 'spells' in o:
                        o['spells'] = {k: v if isinstance(v, list) else [v] for k, v in o['spells'].items()}
                        assert all(norm(n) in self.spell_by_norm for v in o['spells'].values() for n in v), o
            out.append(d)
        return out

    def feats(self):
        out = []
        for f in self.srd('Feats'):
            if f['type'] not in ('origin', 'general', 'fighting-style', 'epic-boon'):
                continue
            d = dict(slug=f['index'], name=f['name'], type=f['type'], d=clean(f['description']))
            if f['type'] == 'epic-boon':
                names = dict(STR='Strength', DEX='Dexterity', CON='Constitution', INT='Intelligence', WIS='Wisdom', CHA='Charisma')
                d['plus'] = BOON_PLUS.get(f['index'], list(names))
                if f['index'] in BOON_PLUS:      # the source says "of your choice" for all of them
                    d['d'] = d['d'].replace('one ability score of your choice', 'your ' + ', '.join(names[a] for a in d['plus'][:-1]) + ' or ' + names[d['plus'][-1]] + ' score')
                if f['index'] == 'boon-of-spell-recall':
                    d['needsCast'] = True
            out.append(d)
        return out

    def gear(self):
        detail = defaultdict(dict)
        for x in load(self.o / SRD / 'WeaponPropertyAssignment.json'):
            detail[x['fields']['weapon'].split('_')[1]][x['fields']['property'].split('_')[1]] = x['fields'].get('detail') or ''
        weapons = {slugify(x['fields']['name']): x['fields'] for x in load(self.o / SRD / 'Weapon.json')}
        unit = {'cp': .01, 'sp': .1, 'ep': .5, 'gp': 1, 'pp': 10}
        out = []
        for e in self.srd('Equipment'):
            cost, cats = e.get('cost') or {}, {c['index'] for c in e['equipment_categories']}
            d = dict(n=e['name'], gp=round(cost.get('quantity', 0) * unit[cost.get('unit', 'gp').lower()], 2))
            d['gp'] = GEAR_FIX.get(d['n'], d['gp'])      # the downloaded data gets these wrong (2024 rules: Longbow 50 gp, Hand Crossbow 75 gp, Dart 5 cp)
            if 'damage' in e:
                w, dt = weapons[slugify(e['name'])], detail[slugify(e['name'])]
                props = [p['name'] for p in e.get('properties', [])]
                d['w'] = dict(dmg=w['damage_dice'].lower(), type=w['damage_type'].capitalize(), props=props, mastery=e['mastery']['name'],
                              cat='simple' if w['is_simple'] else 'martial')
                if 'Ammunition' in props or e['name'] == 'Dart':
                    d['w']['ranged'] = True
                m = re.search(r'Range (\d+/\d+)', ' '.join(dt.values()))
                if m:
                    d['w']['range'] = m.group(1)
                vers = dt.get('versatile-wp')
                if vers:
                    d['w']['vers'] = vers
            elif 'armor_class' in e:
                a = e['armor_class']
                d['a'] = dict(kind=ARMOR_KIND[e['name']], base=a['base'], dex=(a.get('max_bonus') or 99) if a['dex_bonus'] else 0)
                if e.get('str_minimum'):
                    d['a']['str'] = e['str_minimum']
                if e.get('stealth_disadvantage'):
                    d['a']['noisy'] = True
            if e.get('contents'):
                d['has'] = [[c['item']['name'], c['quantity']] for c in e['contents']]
            kind = next((v for k, v in (('artisans-tools', 'artisan'), ('musical-instruments', 'instrument'), ('gaming-sets', 'game')) if k in cats), None)
            kind = 'kit' if e['name'] in KITS else kind
            if kind:
                d['tool'] = kind
            out.append(d)
        return out

    # ---------------------------------------------------------------- backgrounds
    def backgrounds(self):
        out, seen = [dict(b) for b in BACKGROUNDS], set()
        for src in ('toh', 'open5e', 'tdcs', 'a5e'):
            for folder in OPEN5E_DIRS[src]:
                if not (self.o / folder / 'Background.json').exists():
                    continue
                ben = defaultdict(dict)
                for x in load(self.o / folder / 'BackgroundBenefit.json'):
                    ben[x['fields']['parent']].setdefault(x['fields']['type'], x['fields'])
                for x in load(self.o / folder / 'Background.json'):
                    name, g = x['fields']['name'], ben[x['pk']]
                    skills = (g.get('skill_proficiency') or {}).get('desc')
                    if not skills or (name, skills) in seen:
                        self.notes.append(f'background {src} {name}: left out ({"a repeat" if skills else "no skills, it is an add-on"})')
                        continue
                    seen.add((name, skills))
                    d = dict(slug=f'{src}-{slugify(name)}', name=name, src=src, old=True, blurb=clean(x['fields'].get('desc')), **self.skill_text(name, skills))
                    tools = clean((g.get('tool_proficiency') or {}).get('desc')).rstrip('.')
                    if tools and not re.match(r'No additional|None', tools):
                        d['tools'] = tools
                    eq = clean((g.get('equipment') or {}).get('desc')).rstrip('.')
                    gp = re.search(r'(\d+) ?gp', eq)
                    d['gear'] = dict(text=eq, gp=int(gp.group(1)) if gp else 0)
                    if g.get('feature'):
                        d['feature'] = dict(n=re.sub(r'^Feature:\s*', '', g['feature']['name']), d=clean(g['feature']['desc']))
                    out.append(d)
        for d in out:
            if d['src'] != 'srd' and sum(x['name'].split(' (')[0] == d['name'] for x in out) > 1:
                d['name'] += f" ({SOURCES[d['src']]['name']})"
        return out

    def skill_text(self, name, text):
        """Fixed skills and a choice, from a line like 'Religion, and either Insight or Persuasion.'
        Level Up's Culture and Engineering aren't skills in this game; a fixed Culture becomes a free choice."""
        t = clean(text)
        if t.startswith('Two of your choice'):
            return dict(skills=[], choose=[dict(n=2, of=list(SKILLS))])
        if 'any one skill' in t:
            return dict(skills=[s for s in SKILLS if s in t], choose=[dict(n=1, of=list(SKILLS))])
        m = re.search(r'either|one of your choice from among|your choice of (one between|two from among)|,? and any', t, re.I)
        head, tail = (t[:m.start()], t[m.end():]) if m else (t, '')
        d, pick = dict(skills=[s for s in SKILLS if s in head]), []
        if m:
            pick.append(dict(n=2 if 'two' in m.group(0) else 1, of=[s for s in SKILLS if s in tail]))
        if 'Culture' in head:
            pick.append(dict(n=1, of=list(SKILLS)))
        if pick:
            d['choose'] = pick
        if len(d['skills']) + sum(p['n'] for p in pick) < 2 or any(len(p['of']) <= p['n'] for p in pick):
            self.notes.append(f'background {name}: check skills "{t}" -> {d}')
        return d

    def run(self):
        spells = self.spells()
        data = dict(sources=SOURCES, skills=SKILLS, classes=self.classes())
        data['metamagic'] = self.option_list('sorcerer', 'Metamagic Options')
        data['invocations'] = self.option_list('warlock', 'Eldritch Invocation Options')
        data['subclasses'], data['species'], data['feats'] = self.subclasses(), self.species(), self.feats()
        data['backgrounds'], data['gear'] = self.backgrounds(), self.gear()
        data['languages'] = ['Common Sign Language', 'Draconic', 'Dwarvish', 'Elvish', 'Giant', 'Gnomish', 'Goblin', 'Halfling', 'Orc']
        data['rareLanguages'] = ['Abyssal', 'Celestial', 'Deep Speech', 'Infernal', 'Primordial', 'Sylvan', 'Undercommon']
        data['mastery'] = {m['name']: clean(m['description']) for m in self.srd('Weapon-Mastery-Properties')}
        ogl = clean(next(x for x in load(self.o / 'License.json') if x['pk'] == 'ogl-10a')['fields']['desc'])
        assert 'END OF LICENSE' in ogl
        data['ogl'] = ogl.replace('END OF LICENSE', '\n'.join(OGL_NOTICES) + '\nEND OF LICENSE')   # section 15 lists every source used
        known = {g['n'] for g in data['gear']}
        for x in data['classes'] + [b for b in data['backgrounds'] if b['src'] == 'srd']:
            for g in x['gear'] if isinstance(x['gear'], list) else [x['gear']]:
                odd = [n for n, _ in g['items'] if n not in known]
                if odd:
                    self.notes.append(f"{x['name']}: not in the gear list (fine if it is a choice): {odd}")
        # slips in the open data: two texts of the Circle of the Land one place too far on (SRD 5.2), and spell names in lists that aren't spelled as the spells are
        for sub in data['subclasses']:
            if sub['name'] == 'Circle of the Land':
                f = {x['n']: x for x in sub['features']}
                if f["Nature's Ward"]['d'].startswith('As a Magic action'):
                    f["Nature's Sanctuary"]['d'] = f["Nature's Ward"]['d']
                    f["Nature's Ward"]['d'] = ('You are immune to the Poisoned condition, and you have Resistance to a damage type associated with your current land choice '
                                               'in the Circle Spells feature: Fire for Arid, Cold for Polar, Lightning for Temperate and Poison for Tropical.')
        text = json.dumps(data, ensure_ascii=False)
        for a, b in (('Crown of madness', 'Crown of Madness'), ('Destructive wave', 'Destructive Wave'), ('Branding smite', 'Shining Smite')):
            text = text.replace(json.dumps(a), json.dumps(b))
        data = json.loads(text)
        for name, d in (('players', data), ('spells', spells)):
            p = world_file(name)
            p.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')
            print(f'{p}: {p.stat().st_size // 1024} KB')
        print({k: len(data[k]) for k in ('classes', 'subclasses', 'backgrounds', 'species', 'feats', 'metamagic', 'invocations', 'gear')}, 'spells', len(spells))
        for n in self.notes:
            print('note:', n)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    Build(*sys.argv[1:]).run()
