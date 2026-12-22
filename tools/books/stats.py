# Books of creatures: every stat block becomes a finished creature as far as a script can. It writes what follows from the numbers (attacks, multiattacks, spell lists), uses our
# own earlier words for traits we've had before (wording.py), checks the sums, and leaves one short sheet with only what's new or doesn't add up.
import re
from collections import Counter
from difflib import SequenceMatcher
from common import DM, READ, WORLD, creatures, load, plain, save, slugify
from facts import XP
from wording import ABILITY, DAMAGE, RULE, Memory, copied, mend, numbers, plain_name, shape, shorts, smooth, tail

AB = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA']; FULL = dict(zip([a.lower() for a in ABILITY.split('|')], AB)); KINDS = ['traits', 'actions', 'bonus', 'reactions', 'legendary']
SKILL = dict(acrobatics='DEX', animalhandling='WIS', arcana='INT', athletics='STR', deception='CHA', history='INT', insight='WIS', intimidation='CHA', investigation='INT', medicine='WIS', nature='INT', perception='WIS', performance='CHA', persuasion='CHA', religion='INT', sleightofhand='DEX', stealth='DEX', survival='WIS')
SKILL.update({'animal handling': 'WIS', 'sleight of hand': 'DEX'})      # as the page and the site write them
LABEL = {'speed': r'Speed', 'saves': r'Saving\s*Throws', 'skills': r'Skills', 'vulnerable': r'Damage\s*Vulnerabilit(?:y|ies)', 'resist': r'Damage\s*Resistances?', 'immune': r'Damage\s*Immunit(?:y|ies)', 'condImmune': r'Condition\s*Immunit(?:y|ies)', 'senses': r'Senses', 'languages': r'Languages?', 'cr': r'Cha[l1I]{2}enge'}
FIND = re.compile('|'.join(rf'(?P<{k}>{"" if "s*" in v or k == "cr" else "(?<![a-z] )"}\b{v})' for k, v in LABEL.items()))
ROW = re.compile(r'^\W*(?:(?:STR|DEX|CON|INT|WIS|CHA)\b\W*)+$|^[\s\dlIOS()+\-−–.,]*\([\s\dlIO+\-−–]+\)[\s\dlIOS()+\-−–.,]*$')
HEAD = re.compile(r'(?:^|(?<=[.!?)"] )|(?<=\n))\W{0,3}(LEGENDARY\s+ACT\s?IONS|BONUS\s+ACT\s?IONS|REACT\s?IONS?|ACT\s?IONS|(?<=# )(?:Legendary Actions|Bonus Actions|Reactions|Actions))(?=\W|$)')
NAME = re.compile(r"(?:^|(?<=[.!?)\"'] )|(?<=\n))([A-Za-z][\w'’/-]*(?:,? (?:of|the|and|in|on|to|with|from|for|a|an|or|by|[A-Z0-9][\w'’/-]*)){0,6}(?: ?\([^()]{2,70}\))?)[.] ?(?=[A-Z\"(])")
NOT = re.compile(r'^(?:hit|miss|the|it|if|a|an|each|when|while|at|in|on|as|this|until|once|for|one|and|failure|success|first|second|third|dc|ft|instead|otherwise|again|too)\b(?! (?:sight|eye))', re.I)
mod = lambda n: (n - 10) // 2


def headings(t):
    """[(start, end, section)] of ACTIONS, REACTIONS and so on, also where they were read badly ("ACT IONS", "AcTroNs")."""
    out = [(m.start(1), m.end(1), m[1]) for m in HEAD.finditer(t)]
    for m in re.finditer(r'(?:(?<=[.!?)"] )|(?<=\n)|(?<=# ))((?:[A-Z][A-Za-z]{4,8} |[A-Z]{2,5} )?[A-Z][A-Za-z0-9]{0,8}(?: [A-Za-z0-9]{2,6})?)(?=\s)', t):
        w = re.sub(r'\W', '', m[1]); low = w.lower().translate(str.maketrans('01', 'oi'))
        if sum(c.isupper() or c.isdigit() for c in w) < 3 or any(a <= m.start(1) < z for a, z, _ in out): continue
        for s in ('LEGENDARYACTIONS', 'BONUSACTIONS', 'REACTIONS', 'ACTIONS'):
            if abs(len(low) - len(s)) <= 1 and SequenceMatcher(None, low, s.lower()).ratio() >= .74: out.append((m.start(1), m.end(1), s)); break
    kind = lambda w: 'legendary' if 'LEGEND' in w.upper() else 'bonus' if 'BONUS' in w.upper() else 'reactions' if w.upper().startswith('RE') else 'actions'
    return sorted((a, z, kind(w)) for a, z, w in out)


def ability_rows(pdf, pages):
    """The six ability scores of every stat block, as they stand from left to right: {PDF page: [[16, 10, …], …]}. A scan often gives them in another order as text."""
    if not pdf: return {}
    from common import pdf_library
    doc, out = pdf_library().open(pdf), {}
    for n in pages:
        if not 0 < n <= len(doc): continue
        pg = doc[n - 1]; M = pg.rotation_matrix; W = [(*(lambda r: (r.x0, r.y0, r.x1))(type(pg.rect)(w[:4]) * M), w[4]) for w in pg.get_text('words')]; heads = [w for w in W if re.fullmatch(r'\W*(?:STR|DEX|CON|INT|WIS|CHA)\W*', w[3])]; out[n] = []
        for s in (h for h in heads if 'STR' in h[3]):
            cols = sorted((min((h for h in heads if a in h[3] and abs(h[1] - s[1]) < 5 and 0 < h[0] - s[0] < 330), key=lambda h: h[0], default=None) or (0, 0, 0, '') for a in AB[1:]), key=lambda h: h[0])
            if not all(c[3] for c in cols): continue
            at = [(h[0] + h[2]) / 2 for h in (s, *cols)]; gap = (at[5] - at[0]) / 5; got = ['' for _ in AB]
            for x, y, x2, w in sorted(W):
                if 5 < y - s[1] < 17 and at[0] - gap * .55 < x < at[5] + gap * .55: got[min(range(6), key=lambda i: abs(at[i] - (x + x2) / 2))] += w
            v = [re.match(r'\W*(\d{1,2})\W*\(?([+-]?\d*)', smooth(g).replace(' ', '')) for g in got]
            if all(v) and all(int(m[1]) <= 30 for m in v): out[n].append([int(m[1]) for m in v])
    return out


def size_rows(pdf, pages):
    """The line above "Armor Class" of every stat block, with the hit points under it: {PDF page: [(38, "Medium monstrosity, chaotic evil"), …]}."""
    if not pdf: return {}
    from common import pdf_library
    doc, out = pdf_library().open(pdf), {}
    for n in pages:
        if not 0 < n <= len(doc): continue
        L = {}
        for w in doc[n - 1].get_text('words'): L.setdefault((w[5], w[6]), []).append(w)
        L = [(min(w[0] for w in v), min(w[1] for w in v), ' '.join(w[4] for w in v)) for v in L.values()]; out[n] = []
        for x, y, t in L:
            hp = re.match(r'\W*Hit Points\W*(\d+)', smooth(t))
            if hp: out[n] += [(int(hp[1]), u) for a, b, u in sorted(L, key=lambda l: -l[1]) if abs(a - x) < 40 and 12 < y - b < 48 and re.search(rf'\b(?:{TYPES})\b', u, re.I)][:1]
    return out


def body(bk, blocks, k):
    """The text of one stat block: from its Armor Class to the next heading that isn't a part of it."""
    T, b = bk.text, blocks[k]; e = blocks[k + 1]['at'] if k + 1 < len(blocks) else len(T); t = T[b['at']:min(e, b['at'] + 9000)]
    for m in re.finditer(r'^#{1,4} (.+)$', t, re.M):
        if not headings('# ' + m[1] + ' \n') and any(s == 'actions' for _, _, s in headings(t[:m.start()])): return t[:m.start()]
    return t


def fields(t):
    """The lines above the traits, by what they are, and where the traits begin."""
    top = t[:2600]; hits = [(m.start(), m.end(), m.lastgroup) for m in FIND.finditer(top)]; out, end = {}, 0; first = {}
    for a, z, k in hits: first.setdefault(k, (a, z))
    hits = sorted((a, z, k) for k, (a, z) in first.items())
    for i, (a, z, k) in enumerate(hits):
        part = top[z:min(hits[i + 1][0] if i + 1 < len(hits) else z + 60, z + 330)]; lines = part.split('\n'); keep = [lines[0]]
        for l in lines[1:]:
            if ROW.match(l.strip()) or headings(l + ' ') or not l.strip(): break
            keep.append(l)
        out[k] = smooth(' '.join(keep)).strip(' .;:-')
    m = re.search(r'Cha[l1I]{2}enge(?:\s*Rating)?\s*[\dlI/ ]+\([^)]*XP[ .]*\)?(?:[^\S\n]*Proficiency Bonus[^\S\n]*[+−-]?[^\S\n]*\d+)?', top)      # the proficiency bonus after it isn't the start of the first trait
    return out, m.end() if m else (hits[-1][1] if hits else 0)


PART = re.compile(r'\b(?:its|his|her|their|the|a|an|of|with|uses?|or|and|this)$', re.I)      # "it can use its Frightful Presence.": a name inside a sentence
def entries(rest, known=()):
    """[(section, name, text)] of what stands under the numbers."""
    rest = '\n'.join(l for l in rest.split('\n') if not ROW.match(l.strip())); rest = re.sub(r'(?<![.!?)])\n(?=([A-Z][^.\n]{3,60})\. ?[A-Z])', lambda m: '.\n' if plain_name(m[1]) in known and not PART.search(m.string[max(0, m.start() - 12):m.start()]) else '\n', re.sub(r'^#+ ', '# ', rest, flags=re.M)); cuts, sec, out = [], 'traits', []
    rest = re.sub(r'(?<=[a-z)]) (?=((?:[A-Z][a-z]+ ){1,3}[A-Z][a-z]+)\. [A-Z])', lambda m: '. ' if plain_name(m[1]) in known and not PART.search(m.string[max(0, m.start() - 12):m.start()]) else ' ', rest); cuts = headings(rest)
    parts, at = [], 0
    for a, z, s in cuts: parts.append((sec, rest[at:a])); at, sec = z, s
    parts.append((sec, rest[at:]))
    for sec, t in parts:
        bold = re.findall(r'\*\*\*?[^*\n]{2,70}?[.]\*\*', t); t = re.sub(r'[^\S\n]+', ' ', re.sub(r'(?<![.!?)])\n', ' ', t)).strip(' #\n')
        R = re.compile(r'\*\*\*?([^*]{2,70}?)[.]\*\*\*?') if bold else NAME; hits = [m for m in R.finditer(t) if bold or (not NOT.match(m[1]) and (m[1][0].isupper() or m[1].count(' ') == 0) and len(m[1]) > 2)]
        for i, m in enumerate(hits):
            x = t[m.end():hits[i + 1].start() if i + 1 < len(hits) else len(t)].strip(); n = smooth(m[1]); n = n[0].upper() + n[1:]
            if not x: continue
            fight = HIT.search(smooth(x))
            if sec == 'traits' and (fight or n.lower() == 'multiattack'): sec = 'actions'      # the heading itself couldn't be read
            if fight: x = x.split('\n')[0]      # after the damage a new paragraph is about something else
            out.append((sec, n, x))
    return out


HIT = re.compile(r'(?P<how>Melee or Ranged|Melee|Ranged) (?P<by>Weapon|Spell) Attack: ?\+?(?P<hit>\d+) to hit, ?(?P<where>(?:(?!Hit:).){3,70}?),? ?(?P<who>(?:one|two|three|all|each|any|up to)\b(?:(?!Hit:)[^.])*?)[.,]? ?Hit: ?(?P<rest>.*)', re.I)
DMG = rf'(?:\d+ \(\d+d\d+(?:[+-]\d+)?\)|\d+) (?:{DAMAGE})(?:(?:,? or|,) (?:{DAMAGE}))* damage'
COND = 'blinded|charmed|deafened|frightened|grappled|incapacitated|paralyzed|petrified|poisoned|prone|restrained|stunned|unconscious'


def attack(t):
    """An attack in our own short form, or None. What comes after the damage is given back if we have no short form for it."""
    m = HIT.search(smooth(t))
    if not m: return None
    r = m['rest']; d = re.match(rf'({DMG}(?:,? (?:plus|and) {DMG})*(?:(?: in melee)?,? or {DMG}[^.,]*)?(?:,? plus {DMG})?)(.*)', r, re.I | re.S)
    if not d: return None
    how = m['how'].capitalize() + (' spell' if m['by'].lower() == 'spell' else ''); who = '' if re.fullmatch(r'one (?:target|creature)', m['who'], re.I) else f', {m["who"].lower()}'
    text = f'{how} attack, +{m["hit"]} to hit, {m["where"].rstrip(".")}{"." if m["where"].endswith("ft") else ""}{who}. {d[1]}.'.replace('ft..', 'ft.').replace('. .', '.'); return text, d[2].strip(' .')


def rider(r, who='@'):
    """The usual things that come after "and" in an attack, said short. None if it's something else."""
    if not r: return ''
    out = []; r = re.sub(r'^,? ?and ', '', r.strip(' ,')); r = re.sub(r"\(\w+'s choice\)", '(its choice)', r)
    if not RULE.search(r) and re.match(r'[A-Z][a-z]+(?:s| \w+ (?:is|are))? ', r) and len(r) > 60: return ''      # the story after an NPC
    for s in re.split(r'(?<=[a-z0-9)])\. (?=[A-Z])', r):
        s = s.strip(' .'); s = s[0].upper() + s[1:]
        if s == '(its choice)': out.append('It chooses which kind of damage.'); continue
        on, x = '', re.match(r'If the target is (?:(?:a |an )?(\w+ or smaller)(?: creature)?|(?:a |an )([^,]+)), (.+)', s, re.I)
        if x: on = '' if x[2] == 'creature' else f'{x[1]}: ' if x[1] else f'Only a {x[2]}: ' if ' ' in x[2] else f'Only {x[2]}s: '; s = x[3][0].upper() + x[3][1:]
        m = re.fullmatch(rf'(?:It|The target|The creature) must make (?:on )?an? (DC \d+ (?:{ABILITY})) saving throw, taking (\d+ \(\d+d\d+(?:[+-]\d+)?\) (?:{DAMAGE}) damage) on a failed save, or half as much(?: damage)? on a successful one', s, re.I)
        if m: out.append(f'{on}{m[1]} save: {m[2]}, half on a success.'); continue
        if re.fullmatch(r'(?:The|A|The poisoned|The paralyzed) (?:target|creature) can repeat the saving throw (?:at the end of|on) each of its turns, ending the effect on itself on a success', s, re.I): out.append('It can save again at the end of each of its turns.' if 'end of each' in s else 'It can save again on each of its turns.'); continue
        m = re.fullmatch(rf'If the saving throw fails by 5 or more, the target is also ({COND}) while poisoned in this way', s, re.I)
        if m: out.append(f'Failed by 5 or more: also {m[1].lower()} as long as it’s poisoned.'); continue
        if re.fullmatch(r'The target wakes up if it takes damage or if another creature takes an action to shake it awake', s, re.I): out.append('Damage or somebody’s action wakes it.'); continue
        m = re.fullmatch(rf'(?:It|The target|The creature) must succeed on an? (DC \d+ (?:{ABILITY})) saving throw or (?:its|have its) hit point maximum (?:is )?reduced by an amount equal to the (?:(\w+) )?damage taken', s, re.I)
        if m: out.append(f'{on}{m[1]} save, or its hit point maximum drops by that {m[2] + " " if m[2] else ""}damage.'); continue
        if re.fullmatch(r'(?:This|The) reduction lasts until the target finishes a long rest', s, re.I): out.append('A long rest restores it.'); continue
        if re.fullmatch(r'The target dies if this (?:effect|attack) reduces its hit point maximum to 0', s, re.I): out.append('At a maximum of 0 it dies.'); continue
        m = re.fullmatch(rf'(?:It|The target) must succeed on an? (DC \d+ (?:{ABILITY})) (?:saving throw|check) or be pushed up to (\d+ ft\.) away(?: from .{{3,30}}?)?( and knocked prone)?', s, re.I)
        if m: out.append(f'{on}{m[1]} save or pushed up to {m[2]} away{" and prone" if m[3] else ""}.'); continue
        m = re.fullmatch(r'(?:It|The target) is grappled \((escape DC \d+)\)(?: and restrained until (?:the|this) grapple ends)?', s, re.I)
        if m and (on or 'restrained' in s): out.append(f'{on}{"grappled and restrained" if "restrained" in s else "grappled"} ({m[1]}).'); continue
        m = re.fullmatch(r"The .{3,30} has (\w+) (\w+), each of which can grapple (?:only )?one target", s, re.I)
        if m: out.append(f'Each of its {m[1]} {m[2]} can hold one target.'); continue
        m = re.fullmatch(rf'(?:it|the target|the creature) must (?:succeed on|make) a (DC \d+ (?:{ABILITY})) saving throw or (?:be |become )?(?:knocked )?({COND})(?: (?:for|until) ([^.,]+))?', s, re.I)
        if m: out.append(f'{on}{m[1]} save or {m[2].lower()}{(" for " if re.match(r"[0-9]|one", m[3]) else " until ") + m[3] if m[3] else ""}.'); continue
        m = re.fullmatch(r'The target is grappled \((escape DC \d+)\)(?: if it is (?:a )?(\w+) or smaller(?: creature)?)?', s, re.I)
        if m: out.append(f'Grapples it ({m[1]}{f", {m[2]} or smaller" if m[2] else ""}).'); continue
        m = re.fullmatch(r"Until this grapple ends, (?:the (?:target|creature)|it) is restrained(?:, and .{3,40} can't ([a-z]+)(?: another target| .{3,40})?)?", s, re.I)
        if m: out.append('It’s restrained while grappled' + (', and that part is busy meanwhile.' if m[1] else '.')); continue
        return None
    return ' '.join(out)


COUNT = 'one|two|three|four|five|six|seven|eight|nine|ten'
def multi(t):
    """Also with a Frightful Presence before it, or a choice between two whole sets."""
    s = smooth(t).strip(' .'); m = re.fullmatch(r'The .{2,40}? can use its ([A-Z][\w ]+)\. (?:It|He|She) then makes (.+)', s)
    if m: x = multi_('The one makes ' + m[2]); return f'{m[1]}, then {x[0].lower()}{x[1:]}' if x else None
    m = re.fullmatch(rf'(The .{{2,40}}?) makes ({COUNT}) ([a-z ]+?) attacks? or ({COUNT}) ([a-z ]+?) attacks?', s, re.I)
    if m: return f'{m[2].capitalize()} {m[3]} attack{"" if m[2] == "one" else "s"} or {m[4]} {m[5]} attack{"" if m[4] == "one" else "s"}.'
    out = []
    for i, x in enumerate(re.split(r'(?<=[a-z])\. (?=[A-Z])', s)):
        m = re.fullmatch(rf'.{{2,60}}? makes ({COUNT}) ([a-z ]*?)attacks?,? (?:either )?with (?:its|his|her|their) ([^.]+)', x) if not i else None; y = multi_(x) if not i else None
        if not i and re.match(r'(?:If|When|While|In|On|As)\b', x): return None
        if y: out.append(y); continue
        if m and not re.search(r'\b(?:if|can|and|when)\b', m[3]): out.append(f'{m[1].capitalize()} {m[2]}attack{"" if m[1] == "one" else "s"} with {re.sub("(?:its|his|her|their) ", "", m[3])}.'); continue
        m = re.fullmatch(r'Alternatively, (?:it|he|she) can (?:use|make) (.+)', x)
        if i and m: out.append(f'Or instead: {m[1]}.'); continue
        m = re.fullmatch(r'(?:It|He|She) can (?:use|make) (?:its |one )?(.+) in place of (.+)', x)
        if i and m: out.append(f'{m[1][0].upper()}{m[1][1:]} can take the place of {m[2]}.'); continue
        if i and re.fullmatch(r"(?:It|He|She) can't make both attacks against the same target", x): out.append('Not both at the same target.'); continue
        return None
    return ' '.join(out)


def multi_(t):
    """A multiattack said short: how many, and with what. None if there's a choice or a condition in it."""
    s = re.sub(r'\([^)]*\)', '', smooth(t)).strip(' .'); m = re.fullmatch(rf".{{2,60}}? makes ({COUNT}) ([a-z' -]*?)attacks?(?:: ?(.+))?", s, re.I)
    if not m or re.match(r'(?:if|when|while|in|on|as)\b', s, re.I) or re.search(r'\b(?:or|if|instead|can|when|as)\b', m[3] or ''): return None
    w = [re.sub(r'\b(?:its|his|her|their|the) ', '', x) for x in re.split(r',? and |, ', m[3] or '')]; w = [re.fullmatch(rf'({COUNT}) (?:with |to )?(.+)', x, re.I) for x in w if x]
    if not all(w): return None
    return f'{m[1].capitalize()} {m[2]}attack{"" if m[1].lower() == "one" else "s"}' + (': ' + ', '.join(f'{x[1].lower()} with {x[2]}' for x in w) if w else '') + '.'


def spellnames():
    out = {}
    for f in ('spells/spells.json', 'spells/oldspells.json'):
        for x in walk(load(WORLD / f, [])): out[plain(x)] = x
    for f in ('official-books.pack.json', 'more-classes.pack.json'): out.update({plain(x): x for x in walk(load(DM.parent / f, {}))})
    return out
def walk(v):
    if isinstance(v, dict): return ([v['n']] if isinstance(v.get('n'), str) and 'l' in v else []) + [x for y in v.values() for x in walk(y)]
    return [x for y in v for x in walk(y)] if isinstance(v, list) else []


LEVEL = re.compile(r'(Cantrips? ?\(at will\)|At will|\d+/day(?: each)?|(\d)(?:st|nd|rd|th)[ -]level ?\((\d|at will) ?(?:slots?)?\)|1st-(\d)th level \((\d) (\d)th-level slots\)) ?: ?', re.I)
def spells(t, names):
    """A spell list: the caster in one line, then the lists. Gives (text, names we don't know). "%" keeps a single star (it marks some spells) past smooth()."""
    s = smooth(re.sub(r'(?<!\*)\*(?!\*)', '%', t)); lv = re.search(r'(\d+)(?:st|nd|rd|th)[- ]?level spellcaster', s); ab = re.search(rf'spellcasting ability is ({ABILITY})', s, re.I) or re.search(rf'using ({ABILITY}) as the spellcasting', s, re.I); dc = re.search(r'save DC (\d+)', s); hit = re.search(r'\+(\d+) to hit', s); L = list(LEVEL.finditer(s))
    if not ab or not L: return None
    out, odd, foot = [], [], ''
    for i, m in enumerate(L):
        got = []; part = s[m.end():L[i + 1].start() if i + 1 < len(L) else len(s)].strip(' .')
        f = re.search(r'\s%\s?([A-Z][^%]{5,90})$', part) if i + 1 == len(L) else None      # "*Abjuration spell of 1st level or higher": what the stars mark
        if f: foot, part = f[1].strip(' .'), part[:f.start()]
        for x in re.split(r'[,;] ?', part):
            lead = x.lstrip().startswith('%'); star = '*' if '%' in x.lstrip().lstrip('%') else ''; x = x.replace('%', '').strip(' .'); note = re.search(r'\([^)]*\)', x); p = plain(re.sub(r'\([^)]*\)', '', x).replace('-', '')); n = names.get(p) or names.get(plain(re.sub(r'\([^)]*\)', '', x)))
            if lead and got and not got[-1].endswith('*'): got[-1] += '*'      # "alarm,* mage armor": the star after the comma is alarm's
            if not n and len(p) > 5: q = max(names, key=lambda k: SequenceMatcher(None, k, p).ratio() if abs(len(k) - len(p)) < 3 else 0); n = names[q] if SequenceMatcher(None, q, p).ratio() > .88 else None
            if not n and len(x.split()) > 4:      # something got stuck to the last one
                q = next((names[p] for j in range(5, 0, -1) if (p := plain(' '.join(x.split()[:j]))) in names), None)
                if q: got.append(q.lower()); odd.append(x[:60]); break
            if not n and x: odd.append(x[:60])
            if x: got.append((n or x[:60]).lower() + (f' {note[0]}' if note else '') + star)
        head = 'Cantrips' if 'antrip' in m[1] else m[1].replace('At will', 'At will') if not m[2] else f'Level {m[2]} (at will)' if not m[3].isdigit() else f'Level {m[2]} ({m[3]} slot{"" if m[3] == "1" else "s"})'; out.append(f'{head}: {", ".join(got)}')
    if foot and any('*' in o for o in out): out.append(f'*: {foot}')
    free = ' Needs no material components.' if re.search(r'no material components', s) else ' Needs no components.' if re.search(r'no components', s) else ''
    return f'{f"Level {lv[1]} caster, " if lv else ""}{ab[1].capitalize()}{f" (save DC {dc[1]}" if dc else ""}{f", +{hit[1]} to hit" if hit else ""}{")" if dc else ""}.{free}\n' + '\n'.join(out), odd


TYPES = 'aberration|beast|celestial|construct|dragon|elemental|fey|fiend|giant|humanoid|monstrosity|ooze|plant|undead|swarm of [Tt]iny beasts'
def worn(t):
    """A size line of which the size was read badly: "fi.lledium undead, lawful evil"."""
    for m in re.finditer(rf'^(\W*\S{{3,14}}) ({TYPES}) ?(?:\(([^)\n]*)\))?, ?((?:lawful|neutral|chaotic|unaligned|any)[a-z ]*)', t, re.M):
        s = max(('Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'), key=lambda x: SequenceMatcher(None, x.lower(), m[1].lower()).ratio())
        if SequenceMatcher(None, s.lower(), m[1].lower()).ratio() > .55: return [m[0], s, m[2], m[3], m[4]]
def pairs(t): return {re.sub(r'\s+', ' ', re.sub(r'[^\w ]', '', a)).strip(): int(b.replace(' ', '')) for a, b in re.findall(r'([A-Za-z][A-Za-z ]*?)\W{0,2}([+-] ?\d+)', t or '')}
def split(t): return [re.sub(r'\bft$', 'ft.', x.strip(' .')) for x in re.split(r'[,;] ', t or '') if x.strip(' .-')]
def damages(t):
    t = re.sub(r'\b(?:damage )?from non ?magical (?:weapons|attacks)', 'from nonmagical attacks', t or ''); out = []
    for p in re.split(r'; ?', t): out += [p.strip()] if re.search(r'nonmagical|magic|from', p) else split(re.sub(r',? and ', ', ', p))
    return [x for x in out if x]


def draft(bk, F, memory=None, skip=lambda b: (), pdf=None):
    """Every stat block of the book as a creature: {…the site's own form, look: what doesn't add up, open: what still needs words}."""
    M, S, out, B, seen = memory or Memory(), spellnames(), [], F['blocks'], Counter(); pages = sorted({b['pdf'] + i for b in B for i in (0, 1)}); rows, sizes, ours = ability_rows(pdf, pages), size_rows(pdf, pages), {c['slug']: c['name'] for c in creatures().values()}
    for k, b in enumerate(B):
        t = body(bk, B, k); f, end = fields(t); m = re.match(r'^\W*(Tiny|Small|Medium|Large|Huge|Gargantuan)\W+(?:or \w+ )?(.*?)(?:\(([^)]*)\))?,\s*(.*)$', b['size'] or '', re.I); name = re.sub(r'\s+', ' ', b['name']).strip(); name = title(name) if sum(x.isupper() for x in name) > len(name.replace(' ', '')) / 3 else name; name = re.sub(r' \(2014\)$', '', ours.get(b['ours'], '')) or name
        type_ = (m[2].strip().lower() if m else ''); names = shorts(name, type_); cr = b['cr']; pb = max(2, (max(1, eval_cr(cr)) - 1) // 4 + 2) if cr else None; look = [x for x in b['odd'] if x != 'abilities']; ab = b['abil'] if len(b['abil']) == 6 else None
        saves, skills = {x[:3].upper().replace('LNT', 'INT'): v for x, v in pairs(f.get('saves')).items()}, pairs(f.get('skills'))
        near = next((u + '\n' for p in (b['pdf'], b['pdf'] + 1) for hp, u in sizes.get(p, []) if hp == int(b['hp'] or 0)), '') + bk.text[max(0, b['at'] - 900):b['at']] + '\n' + t[:900]
        if not m: m = re.search(r'^\W*(Tiny|Small|Medium|Large|Huge|Gargantuan)\W+(?:or \w+ )?([a-z][a-z ]+?) ?(?:\(([^)\n]*)\))?,\s*([a-z][a-z() 0-9%-]{3,50})$', near, re.M) or worn(near)
        type_ = m[2].strip().lower() if m else ''; names = shorts(name, type_)
        row = re.search(r'STR\W+(\d+) ?\([^)]*\)\W*DEX\W+(\d+) ?\([^)]*\)\W*CON\W+(\d+) ?\([^)]*\)\W*INT\W+(\d+) ?\([^)]*\)\W*WIS\W+(\d+) ?\([^)]*\)\W*CHA\W+(\d+)', t[:900])      # printed in one row, name and score
        fits = lambda r: sum((Counter(r) & Counter(b['read'])).values()) + 2 * sum(a in AB and v - mod(r[AB.index(a)]) == pb for a, v in saves.items()) + sum(s.lower() in SKILL and v - mod(r[AB.index(SKILL[s.lower()])]) in (pb, 2 * (pb or 0)) for s, v in skills.items())
        best = max(((fits(r), -p, i) for p in (b['pdf'], b['pdf'] + 1) for i, r in enumerate(rows.get(p, []))), default=(0, 0, 0)); need = 3 if b['read'] or saves else 0
        if row: ab = [int(x) for x in row.groups()]
        elif best[0] >= need and rows.get(-best[1]): ab = rows[-best[1]].pop(best[2])
        elif ab and rows: look.append('abilities: the order')
        pas = re.search(r'passive ?Perception ?(\d+)', smooth(f.get('senses', ''))) or re.search(r'passive\s*Perception\s*(\d+)', smooth(t[:1500])); sen = split(re.sub(r',? ?passive Perception.*', '', f.get('senses', ''))); lang = re.split(r' (?:DEX|STR|CON|Languages|[A-Z][a-z]+ [A-Z][a-z]+(?: \([^)]*\))?\. )', ' ' + re.sub(r'\bOre\b', 'Orc', f.get('languages', '')))[0].strip()
        c = {'slug': '', 'name': name, 'page': b['page'], 'at': b['at'], 'npc': False, 'size': m[1].capitalize() if m else '', 'type': type_, 'subtype': m[3] if m else None, 'alignment': smooth(m[4]).lower() if m else '', 'cr': eval_cr(cr, True) if cr else None, 'crLabel': cr or '?', 'xp': int(b['xp'] or 0), 'pb': pb, 'ac': [b['ac']], 'hp': int(b['hp'] or 0), 'hpRoll': b['roll'],
             'speed': {(q[1] or 'walk').lower(): f'{q[2]} ft.' + (f' {q[3]}' if q[3] and 'hover' not in q[3] else '') for q in re.finditer(r'(?:\b(walk|fly|swim|climb|burrow)\W+)?(\d+) ?ft\b\.?(?: ?(\([^)]*\)))?', f.get('speed', ''))}, 'abilities': ab, 'saves': saves, 'skills': skills,
             'vulnerable': damages(f.get('vulnerable')), 'resist': damages(f.get('resist')), 'immune': damages(f.get('immune')), 'condImmune': [x.lower() for x in re.findall(rf'\b(?:{COND}|exhaustion)\b', f.get('condImmune', ''), re.I)], 'senses': sen, 'passive': int(pas[1]) if pas else None, 'languages': lang or '—', 'gear': [], **{x: [] for x in KINDS}, 'open': [], 'left': []}
        if 'hover' in f.get('speed', ''): c['speed']['hover'] = True
        if not m: look.append('size and type')
        if not ab: look.append('abilities')
        if not c['speed'] or not re.match(r'\d+ ft', next((v for v in c['speed'].values() if isinstance(v, str)), '')): look.append('speed')
        if ab and pb:      # everything that follows from the abilities has to
            look += [f'{a} save {v:+d}' for a, v in c['saves'].items() if a not in AB or v - mod(ab[AB.index(a)]) != pb]
            look += [f'{s} {v:+d}' for s, v in c['skills'].items() if s.lower() not in SKILL or v - mod(ab[AB.index(SKILL[s.lower()])]) not in (pb, 2 * pb)]
            want = 10 + c['skills'].get('Perception', mod(ab[4]))
            if c['passive'] != want: look.append(f'passive Perception {c["passive"]}, the sums say {want}')
        E = entries(t[end:], M.of)
        if not any(s == 'actions' for s, _, _ in E): look.append('no actions found')
        for sec, n, raw in E:
            if sec != 'traits' and not RULE.search(raw): c['left'].append(n); continue      # the story after the numbers, not a rule
            raw = tail(re.sub(r'\s+', ' ', raw)) if (sec, n) != ('traits', 'Spellcasting') else raw
            via, text = 'open', ''; a = attack(raw); n = M.rename(n); found = M.find(n, raw, names, skip(b)) if not a else None
            if a:
                r = rider(a[1]); got = '' if r is not None else M.find(n, raw, names, skip(b))
                if r is not None: via, text = 'attack', f'{a[0]} {r}'.strip()
                elif got: via, text = 'free' if got[1].get('free') else 'memory', got[0]
                else: text = a[0]
                h = re.search(r'\+(\d+) to hit', a[0]); z = re.search(r'^.*?(\d+) \((\d+)d(\d+)([+-]\d+)?\)', a[0].split('to hit')[1])
                if ab and pb and h and int(h[1]) - pb not in {mod(x) for x in ab}: look.append(f'{n}: +{h[1]} to hit')
                if z and int(int(z[2]) * (int(z[3]) + 1) / 2) + int(z[4] or 0) != int(z[1]): look.append(f'{n}: {z[1]} isn’t {z[2]}d{z[3]}{z[4] or ""}')
            elif n.lower() == 'multiattack' and multi(raw): via, text = 'multi', multi(raw)
            elif 'spellcasting' in n.lower() and (sp := spells(raw, S)):
                via, text = 'spells', sp[0]
                if sp[1]: look.append(f'{n}: no such spell as {", ".join(sp[1][:4])}')
            elif found: via, text = 'free' if found[1].get('free') else 'memory', found[0]
            if via in ('attack', 'multi') and (re.search(r'\bHit:|\bMelee Weapon|\. \. ', text) or len(text) > 420): look.append(f'{n}: two entries in one?')
            c[sec].append({'name': n, 'desc': text, 'via': via, 'raw': mend(smooth(raw))})
            if via == 'open': c['open'].append([sec, n])
        base = slugify(name); seen[base] += 1; c['slug'] = f'x-{bk.b["id"]}-{base}' + (f'-{seen[base]}' if seen[base] > 1 else ''); c['look'] = look; c['ours'] = b['ours']; c['differs'] = b['differs']; c['names'] = names; out.append(c)
    return out


def title(n): return re.sub(r"\b(Of|The|And|In|To|With|A|An)\b", lambda m: m[0].lower() if m.start() else m[0], re.sub(r"[A-Za-z]+(?:'[A-Za-z]+)?", lambda m: m[0].capitalize(), n))
def eval_cr(cr, exact=False):
    try: v = int(cr.split('/')[0]) / int(cr.split('/')[1]) if '/' in cr else float(cr)
    except (ValueError, ZeroDivisionError): return 0
    return v if exact else int(v)
