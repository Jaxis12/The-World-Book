// node tests/test_shelf.mjs   The shelf: books that aren't made yet say nothing, old addresses still open, and it works in a browser (when there's one on this computer).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOOKS, bookOf } from '../docs/js/shelf/books.js';
import { browser, serve, found } from '../tools/site/browser.mjs';
const DOCS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs'), read = f => fs.readFileSync(path.join(DOCS, f), 'utf8'); let bad = 0, n = 0;
const ok = (t, what) => { n++; if (!t) { bad++; console.log('FAIL', what); } };

const dark = BOOKS.filter(b => b.dark); ok(BOOKS.length > 1 && !BOOKS[0].dark && !BOOKS[0].locked && BOOKS.every(b => b === BOOKS[0] || b.dark || (b.locked && b.at && b.world)), 'the D&D book is open; another game is locked until the DM opens it, or dark'); ok(BOOKS.every(b => b.dark || (b.genre && b.sheets && b.says)), 'every book has a genre and its characters, for the pages with all campaigns and characters'); ok(dark.every(b => Object.keys(b).join() === 'dark'), 'a dark book has no information at all'); ok(bookOf(['m', 'goblin']) === BOOKS[0], 'a creature’s address belongs to the D&D book'); ok(BOOKS.filter(b => b.at).every(b => bookOf([b.at, 'x']) === b), 'each game’s addresses belong to its own book');
// every link in the site to a section leads to one that exists
const pages = new Set([...read('worlds/dnd/pages.js').split('const PAGES = {')[1].split('\n};')[0].matchAll(/^ {2}(\w+):/gm)].map(m => m[1]).concat(['m', 'themes', '', 'campaigns', 'characters', 'mapbuilder']));      // the shelf's own pages, over all books, and the map builder, which app.js adds to every book
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])); let links = 0;
const keys = f => new Set([...read(f).split('const PAGES = {')[1].split('\n};')[0].matchAll(/^ {2}'?(\w*)'?:/gm)].map(m => m[1]));
const games = Object.fromEntries(BOOKS.filter(b => b.at).map(b => [b.at, keys(`worlds/${b.id}/pages.js`).add('mapbuilder')]));      // a game's own addresses: #/<at>/<page>
for (const f of [path.join(DOCS, 'index.html'), ...walk(path.join(DOCS, 'js')), ...walk(path.join(DOCS, 'worlds'))].filter(f => /\.(js|html)$/.test(f))) for (const [, to, sub] of fs.readFileSync(f, 'utf8').matchAll(/["'`]#\/([a-z]*)(?:\/([a-z]*))?(?=[/?"'`])/g)) {
  links++; if (games[to]) ok(games[to].has(sub || ''), `${path.relative(DOCS, f)} links to #/${to}/${sub}, which isn't a page`); else ok(pages.has(to), `${path.relative(DOCS, f)} links to #/${to}, which isn't a page`);
}
ok(links > 50, 'the links were found');

if (!found()) console.log('No Edge or Chrome here, so the shelf wasn’t opened.');
else {
  const s = await serve(DOCS), b = await browser(), wait = 'const wait = ms => new Promise(r => setTimeout(r, ms)), q = x => document.querySelector(x), until = async f => { for (let i = 0; i < 80 && !f(); i++) await wait(50); return !!f(); };';
  try {
    const t = await b.tab(); await t.size(1200, 900); await t.go(s.url);
    const a = await t.run(`${wait} await until(() => q('.sh-cell')); const d = q('.sh-dark .sh-book'); d?.click(); const text = [...document.querySelectorAll('.sh-dark')].map(x => x.innerText).join('').trim(); return { cells: document.querySelectorAll('.sh-cell').length, text, no: !d || d.parentNode.classList.contains('sh-no'), hash: location.hash, form: !!q('.sh-in'), top: getComputedStyle(q('.top')).display, foot: q('.sh-foot').innerText }`);
    ok(a.cells === BOOKS.length && a.text === '' && a.no && a.hash === '' && a.form && a.top === 'none', `the shelf, and a dark book that doesn't open: ${JSON.stringify(a)}`); ok(!/cyber|cthulhu|astro/i.test(a.foot), 'the other games aren’t named');
    const c = await t.run(`${wait} const c = q('.sh-cell:not(.sh-dark)'), k = c.querySelector('.sh-book'); k.click(); const one = c.classList.contains('sh-open'); await wait(1500); const stays = c.classList.contains('sh-open') && !location.hash; k.click(); const shut = !c.classList.contains('sh-open') && !location.hash; q('[data-do=enter]').click(); await until(() => location.hash === '#/cover'); await until(() => q('.cover')); return { look: one && stays && shut, hash: location.hash, cover: !!q('.cover'), top: getComputedStyle(q('.top')).display }`); ok(c.look, 'pressing the book opens and closes it, and goes nowhere'); ok(c.hash === '#/cover' && c.cover && c.top !== 'none', `opening the book: ${JSON.stringify(c)}`);
    const w = await t.run(`${wait} const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/story.css'; const there = new Promise(r => { l.onload = r; }); location.hash = '#/'; await until(() => q('.sh-books')); const box = () => JSON.stringify([...document.querySelectorAll('.sh-page > *, .sh-cell')].map(x => { const r = x.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); })); await wait(500); const was = box(); document.head.append(l); await there; await wait(100); return [was, box()]`); ok(w[0] === w[1], `the story's styles change the shelf: ${w.join(' then ')}`);
    await t.go(`${s.url}?tag#/m/goblin-warrior`); const m = await t.run(`${wait} await until(() => /Goblin/.test(q('#view').innerText)); return [q('#view h1')?.innerText, !!q('.sh-page'), document.body.className]`); ok(/Goblin/.test(m[0]) && !m[1] && !m[2].includes('at-shelf'), `a mini's tag opens the creature, not the shelf: ${m}`);
    await t.calm(true); await t.go(`${s.url}?calm`); const r = await t.run(`${wait} await until(() => q('.sh-b')); return getComputedStyle(q('.sh-b')).animationName`); ok(r === 'none', 'the book holds still for people who turn motion off');
    await t.size(375, 800); await t.go(`${s.url}?phone`); const p = await t.run(`${wait} await until(() => q('.sh-cell')); return document.documentElement.scrollWidth`); ok(p <= 375, `the shelf is ${p} wide on a phone`);
    ok(!t.wrong.length, `errors: ${t.wrong.join(' | ')}`);
  } finally { await b.stop(); s.stop(); }
}
console.log(bad ? `${bad} of ${n} wrong` : `ok: ${n} checks`); process.exit(bad ? 1 : 0);
