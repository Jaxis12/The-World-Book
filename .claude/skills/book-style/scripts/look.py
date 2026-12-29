"""What a book looks like: its lettering, its exact colours, its art and all its pages at a glance.

  python .claude/skills/book-style/scripts/look.py <book.pdf> <out folder>      (from the repo root)

The out folder must be private (personal/books/<id>/style/), because it holds pictures from the book. It gets:
  pages-1.jpg, ...   every page small, 40 to a sheet: look at these first
  look.md            letters by how much they're used and how big, colours of the shapes, letters and pictures
  art/pNNN.jpg       every page that is mostly a picture, and pNNN-N.jpg the bigger pictures inside pages
Nothing is changed in the book, and nothing is downloaded.
"""
import colorsys
import io
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / 'tools' / 'books'))
from common import pdf_library  # noqa: E402
from PIL import Image  # noqa: E402

PER, ACROSS, WIDE = 40, 10, 240      # pages on a sheet, in a row, and how wide each is


def hexa(rgb):
    return '#%02x%02x%02x' % tuple(max(0, min(255, round(x))) for x in rgb)


def near(a, b):
    return sum((x - y) ** 2 for x, y in zip(a, b)) < 28 ** 2


def merged(counts, most):
    """The most used colours, with ones that look the same counted together."""
    out = []
    for c, n in counts.most_common(4000):
        for o in out:
            if near(o[0], c):
                o[1] += n
                break
        else:
            out.append([c, n])
    out.sort(key=lambda o: -o[1])
    whole = sum(n for _, n in out) or 1
    return [(hexa(c), 100 * n / whole) for c, n in out[:most]]


def picture(page, wide):
    z = wide / page.rect.width
    m = page.get_pixmap(matrix=pdf_library().Matrix(z, z), alpha=False)
    return Image.frombytes('RGB', (m.width, m.height), m.samples)


def main(pdf, out):
    out = Path(out).resolve()
    if (ROOT in out.parents) and (ROOT / 'personal') not in out.parents:
        sys.exit('The out folder holds pictures from the book, so inside this repo it has to be under personal/.')
    (out / 'art').mkdir(parents=True, exist_ok=True)
    doc = pdf_library().open(pdf)
    letters, sizes, where = Counter(), defaultdict(Counter), defaultdict(set)
    shapes, words, art, vivid, small, full, inside, seen = Counter(), Counter(), Counter(), Counter(), [], [], [], set()
    for n, page in enumerate(doc, 1):
        whole = abs(page.rect.width * page.rect.height)
        im = picture(page, WIDE)
        small.append(im)
        text = 0
        for block in page.get_text('dict', flags=pdf_library().TEXT_PRESERVE_WHITESPACE)['blocks']:
            for line in block.get('lines', []):
                for s in line['spans']:
                    k = len(s['text'].strip())
                    if not k:
                        continue
                    f = s['font'].split('+')[-1]
                    text += k
                    letters[f] += k
                    sizes[f][round(s['size'])] += k
                    where[f].add(n)
                    c = s['color']
                    words[(c >> 16 & 255, c >> 8 & 255, c & 255)] += k
        try:
            for d in page.get_drawings():
                r = d['rect'] & page.rect
                if d.get('fill') and not r.is_empty:
                    shapes[tuple(round(x * 255) for x in d['fill'][:3])] += round(100 * abs(r.width * r.height) / whole)
        except Exception as e:      # a damaged page: the rest still counts
            print(f'page {n}: shapes not read ({e})')
        spots = []
        for i in page.get_image_info(xrefs=True):
            r = pdf_library().Rect(i['bbox']) & page.rect
            part = 0 if r.is_empty else abs(r.width * r.height) / whole
            if part > .05:
                spots.append((part, i['xref'], r))
        if spots:
            px = im.resize((40, 60)).quantize(24).convert('RGB').tobytes()
            for c in zip(px[::3], px[1::3], px[2::3]):
                art[c] += 1
                h, s, v = colorsys.rgb_to_hsv(*(x / 255 for x in c))
                if s > .5 and v > .45:
                    vivid[c] += 1
        if spots and max(p for p, _, _ in spots) > .8 and text < 700:
            picture(page, 1000).save(out / 'art' / f'p{n:03}.jpg', quality=88)
            full.append(n)
        else:
            for k, (part, xref, r) in enumerate(sorted(spots, key=lambda s: -s[0])[:4], 1):
                if part > .8 or xref in seen:      # the same background on every page isn't art
                    continue
                seen.add(xref)
                m = page.get_pixmap(clip=r, dpi=200, alpha=False)
                Image.frombytes('RGB', (m.width, m.height), m.samples).save(out / 'art' / f'p{n:03}-{k}.jpg', quality=88)
                inside.append(f'{n}-{k}')
    for s in range(0, len(small), PER):
        some = small[s:s + PER]
        tall = max(i.height for i in some)
        sheet = Image.new('RGB', (ACROSS * WIDE, -(-len(some) // ACROSS) * tall), '#888')
        for k, im in enumerate(some):
            sheet.paste(im, (k % ACROSS * WIDE, k // ACROSS * tall))
        sheet.save(out / f'pages-{s // PER + 1}.jpg', quality=82)
    o = io.StringIO()
    p = lambda *a: print(*a, file=o)
    p(f'# How {Path(pdf).stem} looks\n\nMeasured by look.py. {len(doc)} pages, {doc[0].rect.width:.0f} x {doc[0].rect.height:.0f} points. The PDF\'s own page numbers.\n')
    p('## Letters\n\nThe book\'s own fonts are bought ones: find an open one with the same character, never use these files.\n')
    p('| Font | Share of the text | Usual sizes | On pages |\n|---|---|---|---|')
    total = sum(letters.values()) or 1
    for f, k in letters.most_common(14):
        p(f'| {f} | {100 * k / total:.1f}% | {", ".join(str(x) for x, _ in sizes[f].most_common(3))} (biggest {max(sizes[f])}) | {len(where[f])} |')
    if not letters:
        p('| none: this is a scan, so look at the pages | | | |')
    for name, c, most in (('Shapes drawn on the pages (exact)', shapes, 12), ('Text (exact)', words, 8), ('Pages with pictures', art, 12), ('The bright colours in the pictures', vivid, 12)):
        p(f'\n## {name}\n')
        p(' '.join(f'{h} {q:.0f}%' for h, q in merged(c, most)) or 'none')
    p(f'\n## Art\n\nWhole pages: {", ".join(map(str, full)) or "none"}\n\nInside pages: {", ".join(inside) or "none"}')
    (out / 'look.md').write_text(o.getvalue(), encoding='utf-8')
    print(o.getvalue())


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
