"""Makes docs/worlds/dnd/items/itemart.svg: one file with every picture that itemart.js can ask for, each as a <symbol>.

python tools/site/itemart.py <icons.zip>   the whole set, from https://github.com/game-icons/icons (Code, Download ZIP; about 4 MB)

The pictures are by many makers and may be used when they're named (CC BY 3.0): the file names the maker of each, and the credits page names them all."""
import json, pathlib, re, subprocess, sys, zipfile
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = ROOT / 'docs/worlds/dnd/items/itemart.svg'; JS = ROOT / 'docs/worlds/dnd/items/itemart.js'
NAMES = {'lorc': 'Lorc', 'delapouite': 'Delapouite', 'skoll': 'Skoll', 'caro-asercion': 'Caro Asercion', 'viscious-speed': 'Viscious Speed', 'sbed': 'Sbed', 'darkzaitzev': 'DarkZaitzev', 'willdabeast': 'Willdabeast', 'john-colburn': 'John Colburn', 'john-redman': 'John Redman', 'carl-olsen': 'Carl Olsen', 'lord-berandas': 'Lord Berandas', 'heavenly-dog': 'HeavenlyDog', 'various-artists': 'Various artists'}
if len(sys.argv) < 2: sys.exit(__doc__)
want = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"const {{ ALL }} = await import({json.dumps(JS.as_uri())}); console.log(JSON.stringify(ALL.sort()))"], capture_output=True, text=True, check=True).stdout)
z = zipfile.ZipFile(sys.argv[1]); have = {}
for n in z.namelist():
    if n.endswith('.svg'):
        maker, name = n.split('/')[-2:]
        if maker == 'badges': continue      # letters and marks to put on others, not pictures
        old = have.get(name[:-4])
        if not old or (maker in ('lorc', 'delapouite') and old[0] not in ('lorc', 'delapouite')): have[name[:-4]] = (maker, n)
missing = [w for w in want if w not in have]
if missing: sys.exit(f'Not in the set: {", ".join(missing)}')
out, makers = [], {}
for w in want:
    maker, n = have[w]; t = z.read(n).decode('utf-8'); paths = re.findall(r'<path\b[^>]*?\bd="([^"]+)"', t); keep = [p for p in paths if not re.fullmatch(r'M0 0h512v512H0z', p.strip())]
    if not keep or re.search(r'<(script|image|foreignObject|use)\b|\bon\w+=', t): sys.exit(f'{n} is not what was expected')
    assert all(re.fullmatch(r'[MmLlHhVvCcSsQqTtAaZz0-9eE+\-., \n]+', p) for p in keep), n
    makers.setdefault(maker, []).append(w); out.append(f'<symbol id="{w}" viewBox="0 0 512 512">' + ''.join(f'<path d="{p}"/>' for p in keep) + '</symbol>')
who = [(NAMES.get(m, m.replace('-', ' ').title()), l) for m, l in sorted(makers.items(), key=lambda x: -len(x[1]))]
OUT.write_text('<svg xmlns="http://www.w3.org/2000/svg">\n<!-- Icons made by ' + ', '.join(m for m, _ in who) + '. Available on https://game-icons.net, CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Changed: the background is gone, and the World Book colours them.\n' + '\n'.join(f'{m}: {", ".join(l)}' for m, l in who) + ' -->\n' + '\n'.join(out) + '\n</svg>\n', encoding='utf-8', newline='\n')
print(f'{len(want)} pictures, {OUT.stat().st_size / 1024:.0f} KB. Makers: {", ".join(f"{m} ({len(l)})" for m, l in who)}')
