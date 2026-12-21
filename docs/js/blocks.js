// Building blocks: a place, a person, a quest or a whole town as plain text, to paste into a campaign or copy out of one.
// The format is described in docs/blocks/format.txt (for people and for an AI). parse() reads it, write() makes it, and nothing here knows about the page
// except pasteBlock() and copyBlock(). tests/test_blocks.mjs checks it.
import { esc } from './statblock.js';
import { ask, say, icon } from './ui.js';
import { TYPES, COLORS, LOOKS, tidy } from './itemrules.js';
import { fromTemplate } from './dm.js';
import { newId } from './items.js';
import { library, take } from './shops.js';
import { listView } from './templates.js';

const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`, trim = t => t.replace(/^\n+|\s+$/g, ''), plain = t => String(t).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9+]+/g, ' ').trim();
const KIND = { place: 'place', location: 'place', town: 'place', city: 'place', village: 'place', inn: 'place', shop: 'place', dungeon: 'place', room: 'place', temple: 'place', tavern: 'place', lair: 'place', castle: 'place', house: 'place', district: 'place', region: 'place', hamlet: 'place', camp: 'place', ruin: 'place', wilderness: 'place', ship: 'place', person: 'person', npc: 'person', character: 'person', villain: 'person', ally: 'person', group: 'group', faction: 'group', guild: 'group', cult: 'group', event: 'event', scene: 'event', encounter: 'event', festival: 'event', item: 'item', treasure: 'item', quest: 'quest', mission: 'quest', job: 'quest', adventure: 'quest', lore: 'lore', secret: 'lore', rumour: 'lore', rumor: 'lore', history: 'lore' };
const PART = { players: 'text', 'players see': 'text', about: 'text', description: 'text', 'read aloud': 'read', 'read-aloud': 'read', 'boxed text': 'read', dm: 'secret', 'dm only': 'secret', 'only you': 'secret' };
const FACT = { kind: 'kind', type: 'kind', tags: 'tags', 'also called': 'aka', aka: 'aka', when: 'when', colour: 'color', color: 'color' };
/** Fields only the DM should see. Anything else that isn't known also goes to the DM, unless it stands under Players or Read aloud. */
const MINE = /^(at a glance|idea|now|features?|people|things to do|secrets?|truth|the truth|ways? in(?: and out)?|if .+|when they .+|ratings?|who|who rules|law|on arrival|problems?|rumou?rs?|factions?|calendar|highest price|look|wants?|needs?|fears?|knows|hooks?|how to play|voice|trades?|stats|goals?|means|next move|face|base|trust|keeper|guard|errand|buys|house rule|giver(?: and reward)?|rewards?|strong start|stakes|twists?|clues?|obstacles?|endings?|short on time|origin|timeline|clock|checks?|traps?|treasure|rooms?|dangers?|prep|leads to|easier|harder)$/i;
/** Other things on a board: "Pin: monster | Owlbear | what you wrote under it". */
const PIN = { monster: 'creature', npc: 'creature', creature: 'creature', spell: 'spell', character: 'sheet', music: 'music', link: 'link', picture: 'picture', bubble: 'bubble' }, PIN_AS = { creature: 'monster', spell: 'spell', sheet: 'character', music: 'music', link: 'link', picture: 'picture', bubble: 'bubble' }, br = t => String(t || '').replace(/\|/g, '/').trim().replace(/\n/g, ' // ');
const HEAD = /^(#{1,6})\s+(.*?)\s*#*$/, LINE = /^([A-Za-z][A-Za-z’' /-]{0,38}?):(?:\s+(.*)|)$/, BULLET = /^\s*[-*•]\s+(.*)$/;
const GP = { cp: 0.01, sp: 0.1, ep: 0.5, gp: 1, pp: 10 }, price = t => { const m = /([\d.,]+)\s*(cp|sp|ep|gp|pp)?/i.exec(t || ''); return m ? Math.round(Number(m[1].replace(/,/g, '')) * GP[(m[2] || 'gp').toLowerCase()] * 100) / 100 || 0 : 0; };
const box = t => { const m = /(\d+)\s*,\s*(\d+)(?:\s+(\d+)\s*[x×]\s*(\d+))?/.exec(t); return m && { x: Number(m[1]), y: Number(m[2]), w: Number(m[3]) || 1, h: Number(m[4]) || 1 }; };

/** "3 x Goblin Warrior (HP 12, AC 15, CR 1/2)" or "Goblin Warrior x 3". */
function foeOf(t) {
  let n = 1, name = t.trim(), hp = 0, ac = 0, cr = '', as = ''; const p = /\(([^()]*)\)\s*$/.exec(name); if (p && /\b(hp|ac|cr|use)\b/i.test(p[1])) { name = name.slice(0, p.index).trim(); hp = Number(/\bhp\s*:?\s*(\d+)/i.exec(p[1])?.[1]) || 0; ac = Number(/\bac\s*:?\s*(\d+)/i.exec(p[1])?.[1]) || 0; cr = /\bcr\s*:?\s*([\d/]+)/i.exec(p[1])?.[1] || ''; as = /\buse\s+([^,;]+)/i.exec(p[1])?.[1].trim() || ''; }
  const a = /^(\d+)\s*(?:[x×]\s+)?(.+)$/i.exec(name), b = /^(.+?)\s+[x×]\s*(\d+)$/i.exec(name);
  if (a) { n = Number(a[1]); name = a[2].trim(); } else if (b) { n = Number(b[2]); name = b[1].trim(); } return { name, n: Math.max(1, Math.min(500, n)), hp, ac, cr, as };
}

/** Reads text into bubbles: { bubbles, strings, pins, maps, items, notes }. notes: what a person should know before pasting it. */
export function parse(text) {
  const out = { bubbles: [], strings: [], pins: [], maps: [], items: [], notes: [] }, up = []; let b = null, mode = '', at = null, n = 0;
  const start = (level, title) => {
    const m = /^(.*?)\s*[([]([A-Za-z]+)[)\]]$/.exec(title), k = m && KIND[m[2].toLowerCase()], name = (k ? m[1] : title).replace(/\*\*/g, '').trim() || 'No name yet'; while (up.length && up.at(-1).level >= level) up.pop();
    b = { id: `b${++n}`, up: up.at(-1)?.id || '', type: k || 'place', name: name.slice(0, 80), aka: '', when: '', tags: [], color: '', text: '', read: '', secret: '', fights: [], loose: !k }; up.push({ level, id: b.id }); out.bubbles.push(b); mode = ''; at = null;
  };
  const add = (k, t) => { b[k] += (b[k] ? '\n' : '') + t; };
  for (const raw of String(text || '').replace(/\r\n?/g, '\n').replace(/^```\w*$/gm, '').split('\n')) {
    const line = raw.replace(/\s+$/, ''), h = HEAD.exec(line); if (h) { start(h[1].length, h[2]); continue; } if (!b) { if (!line.trim()) continue; start(1, line.trim().slice(0, 80)); continue; }
    const l = LINE.exec(line), key = l?.[1].trim().toLowerCase(), rest = (l?.[2] || '').trim(), li = BULLET.exec(line)?.[1];
    if (l && FACT[key]) { const f = FACT[key]; if (f === 'kind') { const k = KIND[rest.toLowerCase().split(/[\s,]+/)[0]]; if (k) { b.type = k; b.loose = false; } else out.notes.push(`${b.name}: “${rest}” isn’t a kind of bubble, so it’s a ${TYPES[b.type].toLowerCase()}.`); } else if (f === 'tags') b.tags = rest.split(',').map(t => t.trim()).filter(Boolean); else if (f === 'color') b.color = Object.hasOwn(COLORS, rest.toLowerCase().replace('gray', 'grey')) ? rest.toLowerCase().replace('gray', 'grey') : ''; else b[f] = rest; continue; }
    if (l && PART[key]) { mode = PART[key]; at = null; if (rest) add(mode, rest); continue; }
    if (l && key === 'fight') { mode = 'fight'; at = { name: rest || 'A fight', note: '', foes: [] }; b.fights.push(at); continue; }
    if (l && (key === 'items' || key === 'item')) { mode = 'items'; continue; } if (l && key === 'shop') { mode = 'shop'; b.shop = { name: rest, note: '', open: false, stock: [] }; continue; } if (l && (key === 'ties' || key === 'strings')) { mode = 'ties'; continue; }
    if (l && key === 'checklist') { mode = 'list'; at = { up: b.id, t: 'list', title: rest || 'Checklist', items: [] }; out.pins.push(at); continue; }
    if (l && key === 'map') { const [title, size = '', scale = '5 feet', look = 'dungeon'] = rest.split('|').map(t => t.trim()), z = /(\d+)\s*[x×]\s*(\d+)/.exec(size); mode = 'map'; at = { up: b.id, title: title || b.name, w: Number(z?.[1]) || 30, h: Number(z?.[2]) || 20, scale, look: Object.hasOwn(LOOKS, look.toLowerCase()) ? look.toLowerCase() : 'dungeon', areas: [], paths: [], things: [], note: '' }; out.maps.push(at); continue; }
    if (l && key === 'pin') {
      const [kind = '', a = '', c = '', e = '', g = ''] = rest.split('|').map(t => t.trim()), t = PIN[kind.toLowerCase()], text = x => x.replace(/ ?\/\/ ?/g, '\n'); if (!t || !a) { out.notes.push(`${b.name}: “${rest}” isn’t something that can be pinned.`); continue; }
      const z = t === 'picture' && /^(\d+)\s*[x×]\s*(\d+)$/.exec(e), d = { creature: { find: a, text: text(c) }, spell: { ref: a, text: text(c) }, sheet: { char: a, title: c, text: text(e) }, bubble: { find: a, text: text(c) }, music: { title: a, url: c, text: text(e) }, link: { title: a, url: c, text: text(e) }, picture: { title: a, pic: c, pw: Number(z?.[1]) || 4, ph: Number(z?.[2]) || 3, text: text(g), marks: [] } }[t];
      mode = 'pin'; at = { up: b.id, t, ...d }; out.pins.push(at); continue;
    }
    if (l && key === 'note') { if (mode === 'pin' && at.t === 'picture') { at.dm = (at.dm ? `${at.dm}\n` : '') + rest; continue; } if ((mode === 'fight' || mode === 'map') && at) { at.note += (at.note ? '\n' : '') + rest; continue; } if (mode === 'shop') { b.shop.note += (b.shop.note ? '\n' : '') + rest; continue; } mode = 'note'; at = { up: b.id, t: 'note', title: rest, text: '' }; out.pins.push(at); continue; }
    if (l && (MINE.test(key) || (!mode || !['text', 'read', 'secret', 'note'].includes(mode)))) { mode = 'secret'; at = null; add('secret', `**${l[1].trim()}:**${rest ? ` ${rest}` : ''}`); continue; }
    if (li !== undefined && mode === 'fight') { at.foes.push(foeOf(li)); continue; }
    if (li !== undefined && mode === 'items') { const [name, how = '', d = ''] = li.split('|').map(t => t.trim()), m = /^(.*?)\s*\(([^()]*)\)$/.exec(name); if (name) out.items.push({ name: (m?.[1] || name).slice(0, 120), kind: '', rarity: m?.[2] || '', d, how, where: [b.id] }); continue; }
    if (li !== undefined && mode === 'shop') { const [name, gp = '', left = '', what = ''] = li.split('|').map(t => t.trim()); if (name) b.shop.stock.push({ name: name.slice(0, 120), kind: '', rarity: '', gp: price(gp), n: Number(/\d+/.exec(left)?.[0]) || 0, ...(what ? { d: what } : {}) }); continue; }
    if (li !== undefined && mode === 'ties') { const m = /^(.*?)\s*(?:>|→|->)\s*(.+)$/.exec(li), c = /^(.+?):\s*(.*)$/.exec(li); if (m || c) out.strings.push({ a: b.id, to: (m ? m[2] : c[1]).replace(/^\[\[|\]\]$/g, '').trim(), label: (m ? m[1] : c[2]).replace(/-$/, '').trim().slice(0, 60) }); else out.strings.push({ a: b.id, to: li.replace(/^\[\[|\]\]$/g, '').trim(), label: '' }); continue; }
    if (li !== undefined && mode === 'pin' && at.marks) { const [where, name = '', to = '', hid = ''] = li.split('|').map(t => t.trim()), m = /^([\d.]+)%\s*,\s*([\d.]+)%$/.exec(where); if (m) at.marks.push({ x: m[1] / 100, y: m[2] / 100, label: name, find: to, hid: /hidden/i.test(hid) }); continue; }
    if (li !== undefined && mode === 'list') { at.items.push(li.replace(/^\[[ x]?\]\s*/i, '').slice(0, 300)); continue; }
    if (li !== undefined && mode === 'map') {
      const way = /^(\w{1,6})\s*(?:>|→|->)\s*(\w{1,6})(?:\s+([a-z]+))?$/i.exec(li), [first, place, more = ''] = li.split('|').map(t => t.trim()), area = place && /^(\w{1,6})\s+(.*)$/.exec(first), z = box(place || first);
      if (way) at.paths.push({ a: way[1], b: way[2], kind: way[3]?.toLowerCase() || 'open' }); else if (area && z) at.areas.push({ n: area[1], name: area[2], ...z, shape: /round|cave|point/i.exec(place)?.[0].toLowerCase() || /^(round|cave|point)$/i.exec(more)?.[0].toLowerCase() || 'rect', ...(more && !/^(round|cave|point)$/i.test(more) ? { go: more } : {}) }); else if (z) at.things.push({ kind: /^[a-z]+/i.exec(li)?.[0].toLowerCase() || 'table', ...z }); else out.notes.push(`Map of ${at.title}: couldn’t read “${li}”.`); continue;
    }
    if (mode === 'note') { at.text += `${at.text ? '\n' : ''}${line}`; continue; } if (!line.trim() && !['text', 'read', 'secret'].includes(mode)) continue;
    if ((mode === 'fight' || mode === 'map') && at) { at.note += (at.note ? '\n' : '') + line.trim(); continue; } if (mode === 'shop') { b.shop.note += (b.shop.note ? '\n' : '') + line.trim(); continue; }
    if (!['text', 'read', 'secret'].includes(mode)) mode = 'secret';      // nothing says who may see it, so only the DM does
    add(mode, line);
  }
  for (const x of out.bubbles) { for (const k of ['text', 'read', 'secret']) x[k] = trim(x[k]).replace(/\n{3,}/g, '\n\n'); if (x.loose && x.up === '' && out.bubbles.length === 1 && x.fights.length === 0 && /\bquest\b/i.test(x.name)) x.type = 'quest'; delete x.loose; }
  for (const p of out.pins) if (p.t === 'note') p.text = trim(p.text); out.pins = out.pins.filter(p => PIN_AS[p.t] || p.text || p.items?.length);
  // nothing may get lost when it's saved
  for (const x of out.bubbles) { const d = tidy('b', x); for (const [k, what] of [['text', 'the text for players'], ['read', 'the read-aloud text'], ['secret', 'the text for the DM']]) if ((d[k] || '').length < x[k].length) out.notes.push(`${x.name}: ${what} is too long, so the end is cut off.`); }
  return out;
}

/** The creature somebody means by a name: also in the plural, or by its old name. */
export function creature(DB, name) {
  DB.byPlain?.size === DB.list.length || (DB.byPlain = Object.assign(new Map(DB.list.map(c => [plain(c.name), c]))), DB.wasPlain = new Map(Object.entries(DB.was || {}).flatMap(([slug, names]) => names.map(n => [plain(n), DB.bySlug[slug]]))));
  const p = plain(name), get = t => DB.byPlain.get(t) || DB.wasPlain.get(t); return get(p) || get(p.replace(/ves$/, 'f')) || get(p.replace(/ies$/, 'y')) || get(p.replace(/(ch|sh|x|s)es$/, '$1')) || get(p.replace(/men$/, 'man')) || get(p.replace(/s$/, '')) || get(p.replace(/s of /, ' of ')) || null;
}
/** Fits what was read to the book: monsters get their stat blocks, ties their other end. known: names that are in the campaign already → id. */
export function fit(P, DB, known = new Map()) {
  const at = new Map(P.bubbles.flatMap(b => [b.name, ...b.aka.split(',')].filter(t => t.trim()).map(t => [plain(t), b.id]))), notes = [...P.notes], lost = new Set();
  const bubbles = P.bubbles.map(b => ({ ...b, fights: b.fights.map(f => ({ ...f, foes: f.foes.map(({ as, ...x }) => { const c = creature(DB, as || x.name), same = c && !as; if (!c && !x.hp) lost.add(x.name); return { ref: c?.slug || '', name: same ? '' : x.name, n: x.n, hp: x.hp, ac: x.ac, cr: x.cr }; }) })) }));
  if (lost.size) notes.push(`Not in the book, so without Hit Points: ${[...lost].join(', ')}. You can change them in the fight afterwards.`);
  const strings = [], out = []; for (const s of P.strings) { const to = at.get(plain(s.to)); if (to) { if (to !== s.a) strings.push({ a: s.a, b: to, label: s.label }); } else if (known.has(plain(s.to))) out.push({ a: s.a, b: known.get(plain(s.to)), label: s.label }); else notes.push(`${P.bubbles.find(b => b.id === s.a).name} is tied to “${s.to}”, which isn’t here. That string is left out.`); }
  const find = n => (at.has(plain(n)) ? { to: at.get(plain(n)) } : known.has(plain(n)) ? { out: known.get(plain(n)) } : null), pins = [];
  for (const { find: n, marks, ...p } of P.pins) {
    const by = P.bubbles.find(b => b.id === p.up).name; if (p.t === 'creature') { const c = creature(DB, n); if (c) pins.push({ ...p, ref: c.slug }); else notes.push(`${n}, pinned on ${by}, isn’t in the book. That pin is left out.`); continue; }
    if (p.t === 'bubble') { const o = find(n); if (o) pins.push({ ...p, ...o }); else notes.push(`${n}, pinned on ${by}, isn’t here. That pin is left out.`); continue; }
    pins.push(marks ? { ...p, marks: marks.map(({ find: t, ...m }) => ({ ...m, ...(t ? find(t) : {}) })) } : p);
  }
  const maps = P.maps.map(m => ({ ...m, areas: m.areas.map(({ go, ...a }) => { const to = at.get(plain(go || a.name)); return to && to !== m.up ? { ...a, to } : a; }) }));      // a room opens the bubble of the same name
  return { ...P, bubbles, strings, out, pins, maps, notes, gaps: [] };
}
/** Things that are in the item library get their kind, rarity and price from it. L: the library. */
export function stocked(F, L) {
  const full = (x, sale) => { const r = L?.find(x.name); if (!r) return x; const t = take(r); return { ...t, ...x, name: t.name, kind: x.kind || t.kind, rarity: x.rarity || t.rarity, gp: x.gp || (sale ? t.gp : 0), ...(x.d || t.d ? { d: x.d || t.d } : {}) }; };
  return { ...F, items: F.items.map(i => full(i)), bubbles: F.bubbles.map(b => (b.shop ? { ...b, shop: { ...b.shop, stock: b.shop.stock.map(i => full(i, true)) } } : b)) };
}
/** The new items for a campaign. up: the bubble it goes in, or '' for the front. sibs: the bubbles already there. */
export function build(F, camp, up, sibs = []) {
  const { items, ids } = fromTemplate(F, { into: up || camp, inside: !!up, sibs }); for (const s of F.out) items.push({ id: newId(), kind: 's', up: '', see: 'none', d: { a: ids.get(s.a), b: s.b, label: s.label } }); return { items, first: ids.get(F.bubbles[0]?.id) };
}

// ---------------------------------------------------------------- the other way round
const coin = gp => (gp >= 1 || !gp ? `${gp} gp` : gp >= 0.1 ? `${Math.round(gp * 10)} sp` : `${Math.round(gp * 100)} cp`), inline = t => String(t || '').replace(/\s*\n\s*/g, ' ').replace(/\|/g, '/');
/** Lines that would be read as something else get a mark that hides nothing: headings become bold. */
const safe = t => String(t || '').split('\n').map(l => l.replace(/^#{1,6}\s+(.*)$/, '**$1**').replace(LINE, (m, k, r) => (FACT[k.toLowerCase()] || PART[k.toLowerCase()] || MINE.test(k) || /^(fight|items?|shop|ties|strings|checklist|map|note|pin)$/i.test(k) ? `**${k}:**${r ? ` ${r}` : ''}` : m))).join('\n');
/** A bubble, and what's inside it, as text. For a player only what they can see comes along, because that's all they have. */
export function write(S, id, { alone = false } = {}) {      // alone: without the strings to things outside it
  const out = [], in_ = new Set([id, ...S.below(id).map(b => b.id)]), name = x => S.by.get(x)?.d.name;
  const one = (b, level) => {
    const d = b.d, put = (k, t) => t && out.push(`${k}: ${t}`); out.push(`${'#'.repeat(Math.min(6, level))} ${d.name}`); put('Kind', TYPES[d.type].toLowerCase()); put('Also called', d.aka); put('Tags', d.tags?.join(', ')); put('When', d.when); put('Colour', d.color); out.push('');
    for (const [k, t] of [['Players', d.text], ['Read aloud', d.read], ['DM', d.secret]]) if (t) out.push(`${k}:`, safe(t), '');
    for (const f of d.fights || []) out.push(`Fight: ${f.name || 'A fight'}`, ...f.foes.map(x => { const c = S.DB.bySlug[x.ref], own = x.name && c && plain(x.name) !== plain(c.name), more = [own && `use ${c.name}`, x.hp && `HP ${x.hp}`, x.ac && `AC ${x.ac}`, x.cr && `CR ${x.cr}`].filter(Boolean).join(', '); return `- ${x.n} x ${x.name || c?.name || 'Something'}${more ? ` (${more})` : ''}`; }), ...(f.note ? [`Note: ${inline(f.note)}`] : []), '');
    if (d.loot?.length) out.push('Items:', ...d.loot.map(x => `- ${x.name}${x.rarity ? ` (${x.rarity})` : ''}${x.how || x.d ? ` | ${inline(x.how)}` : ''}${x.d ? ` | ${inline(x.d)}` : ''}`), '');
    if (d.shop) out.push(`Shop: ${d.shop.name || d.name}`, ...d.shop.stock.map(x => `- ${x.name} | ${coin(x.gp)}${x.n || x.d ? ` | ${x.n || ''}` : ''}${x.d ? ` | ${br(x.d)}` : ''}`), ...(d.shop.note ? [`Note: ${inline(d.shop.note)}`] : []), '');
    const ties = S.strings.filter(t => t.d.a === b.id && name(t.d.b) && (!alone || in_.has(t.d.b))); if (ties.length) out.push('Ties:', ...ties.map(t => `- ${t.d.label ? `${t.d.label} ` : ''}> ${name(t.d.b)}`), '');
    for (const p of S.pins.get(b.id) || []) {
      if (p.d.t === 'list') out.push(`Checklist: ${p.d.title}`, ...p.d.items.map(i => `- ${i.t}`), ''); if (p.d.t === 'note' && p.d.text) out.push(`Note: ${p.d.title}`, safe(p.d.text), '');
      const as = !p.d.plan && PIN_AS[p.d.t]; if (as) {
        const d = p.d, c = S.DB.bySlug[d.ref], row = { creature: c && [c.name, br(d.text)], spell: [d.ref, br(d.text)], sheet: [d.char, br(d.title), br(d.text)], bubble: name(d.to) && (!alone || in_.has(d.to)) && [br(name(d.to)), br(d.text)], music: [br(d.title) || 'Music', d.url, br(d.text)], link: [br(d.title) || 'Link', d.url, br(d.text)], picture: d.pic && [br(d.title) || 'Picture', d.pic, `${d.pw} x ${d.ph}`, br(d.text)] }[d.t];
        if (row) { while (!row.at(-1)) row.pop(); out.push(`Pin: ${as} | ${row.join(' | ')}`, ...(d.marks || []).map(m => `- ${+(m.x * 100).toFixed(2)}%,${+(m.y * 100).toFixed(2)}% | ${br(m.label)} | ${m.to && name(m.to) ? br(name(m.to)) : ''}${m.hid ? ' | hidden' : ''}`), ...(d.dm ? [`Note: ${inline(d.dm)}`] : []), ''); }
      }
      if (p.d.plan) { const m = p.d.plan; out.push(`Map: ${inline(p.d.title)} | ${m.w} x ${m.h} | ${m.scale} | ${m.look}`, ...m.areas.map(a => `- ${a.n} ${inline(a.name)} | ${a.x},${a.y} ${a.w}x${a.h}${a.shape === 'rect' ? '' : ` ${a.shape}`}${a.to && name(a.to) && plain(name(a.to)) !== plain(a.name) ? ` | ${br(name(a.to))}` : ''}`), ...m.paths.map(w => `- ${w.a} > ${w.b} ${w.kind}`), ...m.things.map(t => `- ${t.kind} ${t.x},${t.y} ${t.w}x${t.h}`), ...(p.d.dm ? [`Note: ${inline(p.d.dm)}`] : []), ''); }
    }
    for (const k of S.kids.get(b.id) || []) if (in_.has(k.id)) one(k, level + 1);
  };
  one(S.by.get(id), 1); return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

// ---------------------------------------------------------------- on the page. templates.js has the list
export async function copyBlock(S, id) {
  const deep = S.below(id).length, t = write(S, id); try { await navigator.clipboard.writeText(t); say(`Copied ${S.by.get(id).d.name}${deep ? ` with the ${many(deep, 'bubble')} inside` : ''}. Paste it anywhere with “Add a template”.`); } catch { ask('Copy this text', `<textarea rows="14" readonly>${esc(t)}</textarea>`, { yes: '', wide: true }); }
}
/** Paste text, or pick a ready-made piece, look at what it becomes, and add it. */
export async function pasteBlock(S, up = '', text = '') {
  const known = new Map([...S.by.values()].flatMap(b => [b.d.name, ...b.d.aka.split(',')].filter(t => t.trim()).map(t => [plain(t), b.id]))); let F = null;
  const got = await ask(up ? `Add a template to ${S.by.get(up).d.name}` : 'Add a template', `${text ? '' : '<div class="tl"></div>'}
    <label>${text ? 'The template. You can change it first' : 'Or paste your own'} <textarea name="t" rows="10" spellcheck="false" placeholder="# The Crooked Kettle (place)&#10;Players: A low inn by the harbour that smells of smoked eel.&#10;DM: The cook owes the smugglers money.&#10;&#10;## Marrow Teague (person)&#10;Wants: to be left alone."></textarea></label>
    <p class="hint">Write # for a bubble and ## for one inside it. What you don’t mark for players stays with you. <a href="blocks/format.txt" target="_blank" rel="noopener">The whole format</a>. <button type="button" class="linklike" data-ai>Copy the instructions for an AI</button></p><div class="bl-seen" aria-live="polite"></div>`, { wide: true, yes: 'Add it', ready: form => {
    const t = form.elements.t; if (text) t.value = text; else listView(form.querySelector('.tl'), text => { t.value = text; t.scrollTop = 0; show(); seen.scrollIntoView({ block: 'nearest' }); }); const seen = form.querySelector('.bl-seen'), yes = form.querySelector('[value=yes]');
    const show = () => {
      F = t.value.trim() ? fit(parse(t.value), S.DB, known) : null; yes.disabled = !F?.bubbles.length; if (!F) { seen.innerHTML = ''; return; } const deep = b => { let n = 0; for (let x = b; x?.up; x = F.bubbles.find(o => o.id === x.up)) n++; return n; };
      const twice = F.bubbles.filter(b => known.has(plain(b.name)));
      seen.innerHTML = `<h3>This becomes ${many(F.bubbles.length, 'bubble')}</h3><ul class="bl-tree">${F.bubbles.map(b => `<li style="--deep:${deep(b)}"><b>${esc(b.name)}</b> <small>${[TYPES[b.type].toLowerCase(), b.text && 'text for players', b.read && 'read aloud', b.secret && 'DM text', b.fights.length && many(b.fights.length, 'fight'), F.items.some(i => i.where[0] === b.id) && many(F.items.filter(i => i.where[0] === b.id).length, 'item'), b.shop && 'a shop', F.maps.some(m => m.up === b.id) && 'a map'].filter(Boolean).join(', ')}</small>${b.text ? `<br><small>Players can read: ${esc(b.text.replace(/\s+/g, ' ').slice(0, 160))}${b.text.length > 160 ? '…' : ''}</small>` : ''}</li>`).join('')}</ul>${[...F.notes, ...(twice.length ? [`Already in this campaign, so you’d have two: ${twice.map(b => b.name).join(', ')}.`] : [])].map(n => `<p class="bl-note">${esc(n)}</p>`).join('')}`;
    };
    t.addEventListener('input', show); show(); form.addEventListener('click', async e => {
      const b = e.target.closest('button'), d = b?.dataset; if (!d) return; 
      if ('ai' in d) { try { await navigator.clipboard.writeText(await (await fetch('blocks/format.txt')).text()); say('Copied. Paste it to an AI, together with your own notes about the place, quest or person.'); } catch { say('Couldn’t copy it. Open “The whole format” and copy it from there.'); } }
    });
  } });
  if (!got || !F?.bubbles.length) return null; F = stocked(F, await library(S.DB).catch(() => null)); const { items, first } = build(F, S.camp, up, (S.kids.get(up) || []).map(b => b.d));
  S.book.put(items); S.refresh(); S.page?.refresh(); say(`Added ${F.bubbles[0].name}${F.bubbles.length > 1 ? ` with ${many(F.bubbles.length - 1, 'bubble')} inside` : ''}. Players don’t see it until you show it.`, 'Open it', () => S.go(first)); return first;
}
