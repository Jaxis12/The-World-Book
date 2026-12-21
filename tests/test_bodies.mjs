// node tests/test_bodies.mjs  -- one body for a whole kind: who lends, how big it gets, and that nobody's own mini is replaced.
import { file } from '../docs/js/shared/world.js';
import fs from 'node:fs';
const { lend, times, BODIES } = await import('../docs/worlds/dnd/monsters/bodies.js'), { buildPlate, make3MF } = await import('../docs/js/minis/threemf.js'), read = f => JSON.parse(fs.readFileSync(file(f.replace('.json', ''))));
let fail = 0; const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) { fail++; console.log('FAIL', m, JSON.stringify(a), 'should be', JSON.stringify(b)); } };
is([times('Medium', 'Large'), times('Medium', 'Huge'), times('Small', 'Medium'), times('Large', 'Huge'), times('Large', 'Medium')], [2, 3, 1, 0, 0], 'only whole steps up');
const real = read('art.json'), all = read('creatures.json').creatures, by = Object.fromEntries(all.map(c => [c.slug, c])), before = JSON.stringify(real);
for (const [to, l] of Object.entries(BODIES)) for (const from of l) is([!!by[to], !!by[from], by[to] && by[from] ? times(by[from].size, by[to].size) > 0 : false], [true, true, true], `${from} for ${to}`);
const own = [{ slug: 'x-big', name: 'Big Bones', size: 'Huge', own: true, mini: ['nothing-here', 'skeleton'] }, { slug: 'x-odd', name: 'Odd', size: 'Huge', own: true, mini: ['ogre'] }, { slug: 'x-none', name: 'None', size: 'Medium', own: true }], DB = { list: [...all, ...own], bySlug: { ...by, ...Object.fromEntries(own.map(c => [c.slug, c])) }, art: { ...real } }; lend(DB);
const s = real.skeleton, b = DB.art['x-big']; is([b.big, b.w, b.h, b.lent, b.front.length, b.front.every(r => r.length === b.w)], [3, s.w * 3, s.h * 3, 'skeleton', s.h * 3, true], 'three times the size'); is(!!b.same || !!b.upscaled, false, 'without the lender’s own notes');
is([!!DB.art['x-odd'], !!DB.art['x-none']], [false, false], 'no half steps, and nothing without a body'); is(JSON.stringify(real), before, 'the real minis are untouched'); is(Object.keys(real).every(k => DB.art[k] === real[k]), true, 'a creature’s own mini comes first');
is(buildPlate(b, 'Big Bones', 1).fits, true, 'fits on the plate'); is((await make3MF(b, 'Big Bones', 1)).bytes.length > 1000, true, 'makes a print file');
console.log(fail ? `${fail} failed` : 'ok: one body for a whole kind'); process.exit(fail ? 1 : 0);
