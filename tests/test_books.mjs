// node tests/test_books.mjs  -- filtering creatures by book or campaign, and switching books off.
const kept = new Map(); globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) };
const { bookOf, off, setOff, booksIn, campaignsIn, options, fits, switches } = await import('../docs/worlds/dnd/monsters/books.js'); let fail = 0;
const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) { fail++; console.log('FAIL', m, JSON.stringify(a), 'should be', JSON.stringify(b)); } };
const L = [{ slug: 'goblin', srd: '5.2' }, { slug: 'orc', srd: '5.1' }, { slug: 'x-a', own: true, book: 'Book <A>', from: 'Camp' }, { slug: 'x-b', own: true, from: 'Camp' }], uses = { goblin: ['Camp', 'Other'], 'x-a': ['Camp'] };
is(L.map(bookOf), ['Free rules, 2024', 'Free rules, 2014 only', 'Book <A>', 'Camp'], 'the book of each'); is(booksIn(L).map(x => x[0]), ['Free rules, 2014 only', 'Free rules, 2024', 'Book <A>', 'Camp'], 'free rules first');
is(campaignsIn(L, uses), [['Camp', 2], ['Other', 1]], 'campaigns'); is(options(L.slice(0, 1)), '', 'one book: nothing to choose'); is(options(L, uses).includes('Book <A>'), false, 'names are escaped'); is(switches(L.slice(0, 2)), '', 'players get no switches');
is(L.filter(c => fits(c, 'g:Camp', uses)).map(c => c.slug), ['goblin', 'x-a'], 'by campaign'); is(L.filter(c => fits(c, 'b:Book <A>', uses)).length, 1, 'by book');
is(bookOf({ own: true, book: 'Book', twin: 'goblin' }), 'Book: older versions', 'a creature that has a newer version is a group of its own');
setOff(new Set(['Book <A>'])); is([...off()], ['Book <A>'], 'remembered'); is(L.filter(c => fits(c, '')).length, 3, 'off: not in the list'); is(L.filter(c => fits(c, 'b:Book <A>')).length, 1, 'but there when asked for'); is(L.filter(c => fits(c, '', uses, off(), true)).length, 4, 'or when all are asked for');
setOff(new Set()); is(kept.size, 0, 'all on leaves nothing behind'); kept.set('worldbook.books.v1', '{"a":1}'); is(off().size, 0, 'odd saved data is no problem');
console.log(fail ? `${fail} failed` : 'ok: creatures are filtered by book and campaign'); process.exit(fail ? 1 : 0);
