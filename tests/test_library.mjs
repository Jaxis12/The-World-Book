// node tests/test_library.mjs   The Grand Library: every item has a fitting place, every rack has a picture, every feat is in one book, and nobody gets in without a code.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { file } from '../docs/js/shared/world.js';
import { browser, serve, found } from '../tools/site/browser.mjs';
const { ROOMS, RACKS, rackOf, inVault } = await import('../docs/worlds/dnd/library/racks.js'), { DRAWN, furniture } = await import('../docs/worlds/dnd/library/furniture.js'), { itemFacts } = await import('../docs/worlds/dnd/items/itemfacts.js');
const DOCS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs'), read = f => JSON.parse(fs.readFileSync(file(f))), D = read('players'), L = read('lookup'), css = fs.readFileSync(path.join(DOCS, 'worlds/dnd/library/library.css'), 'utf8'); let bad = 0, n = 0;
const ok = (t, what) => { n++; if (!t) { bad++; console.log('FAIL', what); } }, rack = o => rackOf(o, itemFacts(o));

// 1. where things are kept
const all = [...D.gear, ...L.items.map(i => ({ n: i.n, rarity: i.r, attune: i.at, kind: i.k, d: i.d, magic: true })), ...L.poisons.map(p => ({ ...p, poison: true }))], at = new Map(all.map(o => [o.n, rack(o)]));
for (const [id, names] of Object.entries({ swords: ['Longsword', 'Luck Blade'], daggers: ['Dagger', 'Dart'], hammers: ['Mace', 'Battleaxe', 'Dwarven Thrower'], spears: ['Halberd', 'Quarterstaff'], bows: ['Longbow', 'Oathbow'], guns: ['Musket'], light: ['Leather Armor'], medium: ['Breastplate'], heavy: ['Plate Armor'],
  shields: ['Shield', 'Animated Shield'], smith: ['Vorpal Weapon', 'Mithral Armor'], cloaks: ['Cloak of Elvenkind', 'Robe', 'Clothes, Fine'], hats: ['Helm of Telepathy', 'Headband of Intellect'], masks: ['Goggles of Night'], boots: ['Winged Boots'], gloves: ['Belt of Giant Strength', 'Bracers of Defense'], rings: ['Ring of Evasion'],
  necklaces: ['Amulet of Health', 'Necklace of Fireballs'], potions: ['Potion of Speed'], jars: ['Dust of Dryness'], bombs: ['Acid'], pantry: ['Rations'], wands: ['Wand of Web'], staffs: ['Staff of Fire', 'Immovable Rod'], books: ['Tome of Understanding', 'Ink Pen'], scrolls: ['Spell Scroll, Level 1'], orbs: ['Crystal Ball'], lamps: ['Lantern, Hooded'],
  curios: ['Cube of Force'], gear: ['Rope', 'Tent'], bags: ['Bag of Holding', 'Backpack'], tools: ["Smith's Tools"], music: ['Lute', 'Horn of Blasting'], games: ['Dice'], stable: ['Horseshoes of Speed'], carts: ['Carpet of Flying'] })) for (const x of names) { ok(at.has(x), `there's no ${x}`); ok(at.get(x) === id, `${x} is on ${at.get(x)}, not ${id}`); }
for (const [x, r] of at) ok(RACKS.has(r), `${x} has no place (${r})`);
const curios = [...at.values()].filter(x => x === 'curios').length; ok(curios < at.size / 12, `${curios} of ${at.size} things ended up in the cabinet of curiosities`); ok(inVault({ rarity: ['Legendary'] }) && !inVault({ rarity: ['Rare'] }), 'the vault is for the legendary');
// what DMs and books call things that the open rules don't have
for (const [o, id] of [[{ n: 'Silver Key', kind: 'key', magic: true }, 'keys'], [{ n: 'Ruby', kind: 'gem', gp: 5000, plain: true }, 'gems'], [{ n: 'Gold Idol', kind: 'art object' }, 'art'], [{ n: 'Riding Horse', kind: 'mount' }, 'stable'], [{ n: 'Galley', kind: 'vehicle' }, 'carts'], [{ n: 'Barrier Mark Tattoo', kind: 'wondrous item', rarity: 'rare' }, 'tattoos'], [{ n: 'Trebuchet (siege)', kind: 'weapon' }, 'carts']]) ok(rack(o) === id, `${o.n} is on ${rack(o)}, not ${id}`);

// 2. the rooms and their pictures
const ids = ROOMS.flatMap(r => r.has.map(x => x[0])); ok(new Set(ids).size === ids.length, 'no piece of furniture stands in two rooms'); ok([...RACKS.keys()].every(k => DRAWN.includes(k)) && DRAWN.every(k => RACKS.has(k)), 'every rack has a picture, and every picture a rack');
for (const k of DRAWN) ok(!/undefined|NaN/.test(furniture(k)), `the picture of ${k} is broken`); const other = [...css.replace(/url\(.*?\)|\/\*[^]*?\*\//g, '').matchAll(/\.([a-z][\w-]*)/gi)].map(m => m[1]).filter(c => !(/^(gl-|gl$|ft-)/.test(c) || ['btn', 'sigil', 'down', 'l', 'r', 'talent', 'crumbs', 'big', 'hint', 'none', 'common', 'uncommon', 'rare', 'veryrare', 'legendary', 'artifact', 'varies'].includes(c))); ok(!other.length, `library.css has classes that aren’t its own: ${other}`);

// 3. each feat in one book. Then: signed out there's no tab and no way in
if (!found()) console.log('No Edge or Chrome here, so the library wasn’t opened.');
else {
  const s = await serve(DOCS), b = await browser();
  try {
    const t = await b.tab(); await t.go(`${s.url}#/credits`);
    const f = await t.run(`const at = '${s.url}worlds/dnd/', { featBooks, featPlace, trees } = await import(at + 'library/featbooks.js'), { Rules } = await import(at + 'characters/rules.js'), get = async f => (await fetch(at + f)).json(); const P = await get('${path.relative(path.join(DOCS, 'worlds', 'dnd'), fileURLToPath(file('players'))).replace(/\\/g, '/')}'), Z = await get('${path.relative(path.join(DOCS, 'worlds', 'dnd'), fileURLToPath(file('spells'))).replace(/\\/g, '/')}'), R = new Rules(P, Z);
      const { tidyPack } = await import(at + 'characters/packs.js'), { spellPlace, spellCases } = await import(at + 'library/spellbooks.js'), was = R.spells.length;
      const books = featBooks(R), inside = books.flatMap(b => b.feats), place = featPlace(R); return { feats: R.feats.length, inside: inside.length + trees(R).length, once: new Set(inside).size === inside.length, ids: new Set(books.map(b => b.id)).size === books.length, found: R.feats.every(x => /^#\\/library\\/(feat|scroll)-/.test(place(x).href)), boon: books.find(b => b.type === 'epic-boon')?.lv, more: (() => { const N = new Rules(P, Z, [tidyPack({ format: 'world-book-pack', name: 'New', spells: ['Evocation', 'Illusion'].map(s => ({ n: 'New ' + s, l: 9, s, c: ['Wizard'], desc: 'x' })), feats: ['origin', 'general', 'epic-boon', 'talent-tree'].map(type => ({ name: 'New ' + type, type, text: 'x' })) }, P, Z)]), b = featBooks(N), p = featPlace(N), news = N.feats.filter(f => f.name.startsWith('New ')); return [N.spells.length - was, news.length, news.every(f => p(f).href), b.flatMap(x => x.feats).length + trees(N).length === N.feats.length, N.spells.every(s => spellPlace(s).href), spellCases(N, []).length > 1000].join(); })() }`);
    ok(/^2,[34],true,true,true,true$/.test(f.more), `a new book’s spells and feats are on the shelves by themselves: ${f.more}`);
    ok(f.feats > 10 && f.inside === f.feats && f.once && f.ids && f.found && f.boon === 9, `each feat is in one book, and can be found: ${JSON.stringify(f)}`);
    const g = await t.run(`const { door, guard, LINES } = await import('${s.url}worlds/dnd/library/guard.js'); document.querySelector('#view').innerHTML = door(); const el = document.querySelector('.gl-guard'); guard(el); const heard = []; for (let i = 0; i < LINES.length; i++) { el.click(); heard.push(el.querySelector('.gl-says').textContent); } return { all: new Set(heard).size === LINES.length && heard.every(h => LINES.includes(h)), link: !!document.querySelector('#view a'), number: /\\d/.test(el.innerText) }`);
    ok(g.all && !g.link && !g.number, `the guard says each line once, and lets nothing slip: ${JSON.stringify(g)}`);
    const look = a => t.run(`location.hash = '${a}'; for (let i = 0; i < 80; i++) { await new Promise(r => setTimeout(r, 50)); if (document.querySelector('#view .code-in, #view .gl')) break; } return [!!document.querySelector('#view .code-in'), !!document.querySelector('.gl'), document.querySelector('[data-nav=library]').hidden]`);
    await t.go(s.url); for (const a of ['#/library', '#/library/swords', '#/library/feat-epic-boon', '#/library/evocation-3/fireball']) { const got = await look(a); ok(got.join() === 'true,false,true', `${a} signed out: ${got}`); } ok(!t.wrong.length, t.wrong.join(' | '));
  } finally { await b.stop(); s.stop(); }
}
console.log(bad ? `${bad} of ${n} wrong` : `ok: ${n} checks, ${all.length} things on ${ids.length} pieces of furniture`); process.exit(bad ? 1 : 0);
