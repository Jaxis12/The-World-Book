// node .claude/skills/world-book/scripts/blocks_index.mjs   Brings docs/worlds/dnd/blocks/index.json up to date: counts what's in every template (docs/worlds/dnd/blocks/*.txt).
// New ones are marked for the DM to review.
// name, group, levels, blurb and made are written by hand in the list, or in the file new.json next to it, which is added to the list and then taken away.
import fs from 'node:fs';
globalThis.location ??= { hostname: 'x', hash: '' }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} }, setAttribute() {}, append() {}, dataset: {} }), body: { append() {} }, head: { append() {} }, querySelector: () => null, documentElement: { dataset: {} } };
const root = new URL('../../../../docs/', import.meta.url), at = f => new URL(`worlds/dnd/blocks/${f}`, root), { parse } = await import(new URL('js/story/blocks.js', root)), { facts } = await import(new URL('js/story/templates.js', root));
const list = JSON.parse(fs.readFileSync(at('index.json'), 'utf8')), today = new Date().toISOString(), more = fs.existsSync(at('new.json')) ? JSON.parse(fs.readFileSync(at('new.json'), 'utf8')) : [];
for (const x of more) { const i = list.findIndex(o => o.file === x.file); if (i < 0) list.push(x); else list[i] = { ...list[i], ...x }; }
const out = list.map(x => { const { file, name, group, levels, blurb, made, review } = x; return { file, name, group, levels, blurb, made: made || today, ...(review || !made ? { review: true } : {}), ...facts(parse(fs.readFileSync(at(file), 'utf8'))) }; });
fs.writeFileSync(at('index.json'), `[\n${out.map(x => `  ${JSON.stringify(x)}`).join(',\n')}\n]\n`); fs.rmSync(at('new.json'), { force: true }); console.log(`${out.length} templates, ${more.length} new`); process.exit(0);
