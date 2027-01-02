// Look up: one search over everything in the book (#/look). Creatures, rules, conditions and gear are open to everyone.
// Someone signed in with a code also finds spells and whatever the DM shares: classes, feats, magic items and house rules.
import { data } from '../../../js/shared/world.js';
import { esc } from '../../../js/shared/text.js';
import { FEAT_TYPES, ABIL_NAME, plainSums } from '../characters/rules.js';
import { RULES } from '../characters/packs.js';
import { md, spellText, featText } from '../characters/builder.js';
import { bookRules, signedIn } from '../characters/players.js';
import { slug } from '../spells/spells.js';
import { pageButton } from '../characters/trees.js';
import { pageLink } from '../../../js/shared/bookpdf.js';
import { dmItems, dmTables, loadTables } from '../../../js/story/dm.js';
import { star } from '../characters/choose.js';
import { coins } from '../items/coins.js';
import { itemFacts } from '../items/itemfacts.js';
import { itemArt } from '../items/itemart.js';
import { madeItems, makerOf, numbers, madeMore } from '../items/made.js';
/** "Worth 400 GP": its own price, or what the rules make it worth. */
const worthLine = o => { const f = itemFacts(o); return `<p class="it-worth"><b>Worth</b> ${esc(f.price || coins(f.gp))}${f.how === 'rarity' ? ` <small class="hint">by its rarity, from the rules${o.rarityGuess ? '; the book gives no rarity, so it’s judged by what it does' : ''}</small>` : f.how === 'scroll' ? ' <small class="hint">twice what scribing it costs</small>' : f.how === 'from' ? ` <small class="hint">from ${esc(f.from)}</small>` : ''}</p>`; };

/** The kinds, in the order they're offered. */
const KIND = { table: 'Roll tables', creature: 'Creatures', spell: 'Spells', condition: 'Conditions', counter: 'Counters', rule: 'Rules', feat: 'Feats', class: 'Classes', subclass: 'Subclasses', feature: 'Class features', option: 'Class options', species: 'Species', background: 'Backgrounds', gear: 'Gear', item: 'Magic items', companion: 'Companions', house: 'House rules' };
/** What can be bookmarked here, and as what. */
const MARK = { spell: 'spell', feat: 'feat', class: 'class', subclass: 'subclass', species: 'species', background: 'background', gear: 'item', item: 'item' };
const PACK_KIND = { condition: 'condition', variant: 'condition', counter: 'counter', companion: 'companion', 'class-rule': 'rule', 'house-rule': 'house', skill: 'rule', rule: 'rule' };
const plain = t => t.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}+]+/gu, ' ').trim();
const flat = t => String(t || '').replace(/[*_#|]/g, ' ').replace(/\s+/g, ' ').trim();

let open_ = null;      // lookup.json: the open rules this page adds
export async function openRules() { return (open_ ||= data('lookup').catch(e => { open_ = null; throw e; })); }

/** Everything that can be found: { n: name, k: kind, s: a line about it, t: its text for searching, alt: other names, body(): the text to show, href }. */
export function entries(R, O, creatures, all = true) {
  const out = [], late = [], FOLD = new Set(['feat', 'subclass', 'species', 'background', 'gear', 'item', 'rule', 'condition']), ok = x => all || x.src !== 'mine', add = (k, n, s, t, body, more = {}) => (FOLD.has(k) && / \(2014\)$/.test(n) ? late : out).push({ k, n, s, t, body, ...more }), from = x => (x.src === 'mine' ? x.book || x.pack || '' : ''), src = x => `${from(x) || pageButton(R, x) ? `<p class="hint">${esc(from(x))} ${pageButton(R, x)}</p>` : ''}`;
  for (const c of creatures) add('creature', c.name, `${c.size} ${c.type}, CR ${c.crLabel}`, '', () => `<p>${esc(c.size)} ${esc(c.type)}, challenge ${esc(String(c.crLabel))}.</p>`, { href: `#/m/${c.slug}`, go: 'Open the stat block' });
  if (all) for (const s of R.spells) add('spell', s.n, `${s.l ? `Level ${s.l}` : 'Cantrip'} ${s.s || ''}`, `${s.desc} ${s.up || ''} ${s.c.join(' ')}`, () => spellText(s), { href: `#/spells/${slug(s.n)}`, go: 'Open its page' });
  for (const t of all ? dmTables() : []) add('table', t.n, [TABLE[t.kind] || 'Table', t.book ? `${t.book}${t.page ? `, page ${t.page}` : ''}` : '', 'only you see it'].filter(Boolean).join(' · '), `${t.d} ${(t.places || []).join(' ')} ${(t.alt || []).join(' ')}`, () => tableBody(t), { alt: t.alt || [] });
  for (const c of O.conditions) add('condition', c.n, '', c.d, () => md(c.d));
  for (const r of O.rules) add('rule', r.n, '', r.d, () => md(r.d));
  for (const [n, d] of Object.entries(R.data.mastery)) add('rule', n, 'Weapon mastery', d, () => md(d));
  for (const p of O.properties) add('rule', p.n, 'Weapon property', p.d, () => md(p.d));
  for (const x of all ? R.notes : []) add(PACK_KIND[x.kind] || 'rule', x.name, [RULES[x.kind], x.cls ? R.cls.get(x.cls)?.name || x.cls : '', x.tag].filter(Boolean).join(' · '), `${x.d} ${x.cls || ''}`, () => `${md(plainSums(x.d))}${src(x)}`, { alt: x.alt });
  for (const f of R.shown(R.feats).filter(ok)) add('feat', f.name, `${FEAT_TYPES[f.type]} feat`, `${f.d} ${(f.stages || f.tree || []).map(x => `${x.n || ''} ${x.d}`).join(' ')} ${[...(f.first || []), ...(f.clsNeed?.list || [])].map(c => R.cls.get(c)?.name || c).join(' ')} ${f.by || ''}`, () => featText(R, f), { alt: (f.tree || []).map(x => x.n), o: f });
  const seen = new Set(), feature = (n, l, d, who, x) => { const id = `${n}|${who}`; if (d && !seen.has(id)) { seen.add(id); add('feature', n, `${who} ${l}`, `${d} ${who}`, () => `${md(plainSums(d))}${src(x)}`); } };
  const options = (x, who) => { for (const b of x.mech || []) for (const p of b.pick || []) for (const o of p.opts) if (o.d && !seen.has(`${o.n}|${p.label}`)) { seen.add(`${o.n}|${p.label}`); add('option', o.n, `${p.label} · ${who}`, `${o.d} ${who}`, () => `${o.l > 1 ? `<p class="hint">From level ${o.l}</p>` : ''}${md(plainSums(o.d))}${src(x)}`); } };
  for (const c of R.classes.filter(ok)) {
    add('class', c.name, `d${c.hd} Hit Dice${c.casting ? `, casts with ${ABIL_NAME[c.casting]}` : ''}`, c.good || '', () => `<p>${esc(c.good || '')}</p><p><b>Main ability:</b> ${c.primary.map(a => ABIL_NAME[a]).join(c.either ? ' or ' : ' and ')}. <b>Saves:</b> ${c.saves.map(a => ABIL_NAME[a]).join(', ')}. <b>Hit Die:</b> d${c.hd}.</p>
      <p><b>Subclasses:</b> ${R.subclassesFor(c.slug).filter(ok).map(x => `<a href="#/look?q=${encodeURIComponent(x.name)}&kind=subclass">${esc(x.name)}</a>`).join(', ')}</p>${c.features.map(f => `<h4>Level ${f.l}: ${esc(f.n)}</h4>${md(plainSums(f.d))}`).join('')}${src(c)}`);
    for (const f of c.features) if (!/^(Ability Score Improvement|Epic Boon|Subclass|.* Subclass)$/.test(f.n)) feature(f.n, f.l, f.d, c.name, c); options(c, c.name);
  }
  for (const o of R.data.metamagic || []) add('option', o.n, 'Metamagic · Sorcerer', o.d, () => md(plainSums(o.d)));
  for (const o of R.data.invocations || []) add('option', o.n, 'Eldritch Invocation · Warlock', o.d, () => `${o.l > 1 ? `<p class="hint">From level ${o.l}</p>` : ''}${md(plainSums(o.d))}`);
  for (const x of R.subclasses.filter(ok)) {
    const c = R.cls.get(x.cls)?.name || x.cls, spells = [...new Set(Object.values(x.spells?.always || {}).flat())];
    add('subclass', x.name, `${c} subclass`, `${x.blurb || ''} ${c}`, () => `${x.blurb ? md(x.blurb) : ''}${x.features.map(f => `<h4>Level ${f.l}: ${esc(f.n)}</h4>${md(plainSums(f.d))}`).join('')}${spells.length ? `<p><b>Always prepared:</b> ${esc(spells.join(', '))}</p>` : ''}${src(x)}`);
    for (const f of x.features) feature(f.n, f.l, f.d, x.name, x); options(x, x.name);
  }
  for (const x of R.species.filter(ok)) add('species', x.name, `Speed ${x.speed}`, x.traits.map(t => `${t.n} ${t.d}`).join(' '), () => `<p>${esc(x.good || '')}</p>${x.traits.map(t => `<h4>${esc(t.n)}</h4>${md(t.d)}`).join('')}${src(x)}`);
  for (const x of R.backgrounds.filter(ok)) add('background', x.name, x.skills.join(', '), x.blurb || '', () => `${md(x.blurb || '')}<p><b>Skills:</b> ${esc(x.skills.join(', '))}${x.tools ? `. <b>Tools:</b> ${esc(x.tools)}` : ''}${x.feat ? `. <b>Feat:</b> ${esc(R.feat.get(x.feat)?.name || '')}` : ''}</p>${x.feature ? `<h4>${esc(x.feature.n)}</h4>${md(x.feature.d)}` : ''}${src(x)}`);
  for (const g of R.gear.filter(ok)) {
    const w = g.w, a = g.a, d = [w ? `**${w.dmg}${w.vers ? ` (${w.vers} in two hands)` : ''} ${w.type}**, ${w.cat} ${w.ranged ? 'ranged' : 'melee'} weapon${w.range ? `, range ${w.range}` : ''}\n${w.props.length ? `**Properties:** ${w.props.join(', ')}\n` : ''}${w.mastery ? `**Mastery:** ${w.mastery}. ${R.data.mastery[w.mastery] || ''}` : ''}` : '', a ? `**${a.kind === 'shield' ? `+${a.base} AC` : `AC ${a.base}${a.kind === 'light' ? ' + Dexterity' : a.dex ? ` + Dexterity (up to ${a.dex})` : ''}`}**, ${a.kind}${a.kind === 'shield' ? '' : ' armour'}${a.str ? `, needs Strength ${a.str}` : ''}` : '', g.has ? `**Holds:** ${g.has.map(([n, q]) => (q > 1 ? `${q} ${n}` : n)).join(', ')}` : '', g.d || O.shop[g.n] || ''].filter(Boolean).join('\n');
    add('gear', g.n, `${coins(g.gp)}${w ? ' · weapon' : a ? ' · armour' : g.tool ? ' · tool' : ''}`, d, () => `<p><b>Costs</b> ${coins(g.gp)}</p>${md(d)}${src(g)}`, { o: g });
  }
  for (const p of O.poisons) add('gear', p.n, `${coins(p.gp)} · poison`, p.d, () => `<p><b>Costs</b> ${coins(p.gp)} · ${esc(p.t)}</p>${md(p.d)}`, { o: { ...p, poison: true } });
  const hid = new Map(all ? dmItems().map(i => [plain(i.name), i.where]) : []);      // where the campaigns hide it, for the DM alone
  const item = (n, r, at, k, d, x) => { x = { ...x, where: x.where || hid.get(plain(n)) || '' }; return add('item', n, [r, k].filter(Boolean).join(' · '), x.where ? `${d} ${x.where}` : d, () => `<p class="hint">${esc([k, r, at ? `needs attunement${typeof at === 'string' ? ` ${at}` : ''}` : ''].filter(Boolean).join(', '))}</p>${worthLine({ ...x, n, rarity: r, kind: k, d })}${x.m ? md(numbers(x.m)) : ''}${md(d)}${x.m ? madeMore(x.m) : ''}${x.where ? `<div class="dm-note"><small>Only you see this</small>${md(x.where)}</div>` : ''}${x.fan ? `<p class="hint">Made by a fan, not official: ask your DM first.${x.topBy ? ` ${esc(x.topBy)}.` : ''}${x.url ? ` <a href="${esc(x.url)}" target="_blank" rel="noopener">See it on D&amp;D Beyond</a>` : ''}</p>` : ''}${x.sure === false && !x.where ? '<p class="hint">Some of this isn’t confirmed, so check it in your own copy.</p>' : ''}${src(x)}`, { o: { n, rarity: r, attune: at, kind: k, d, magic: !!r || !x.plain, book: x.book || '', ...(x.gp ? { gp: x.gp } : {}), ...(x.fan ? { fan: true, top: x.top || 0 } : {}), ...(x.dm ? { dm: true } : {}), ...(x.made ? { made: x.made, own: x.own, maker: x.maker, zone: x.zone, out: x.out, w: x.m?.w, a: x.m?.a, ch: x.m?.ch } : {}) } }); };
  for (const x of O.items) item(x.n, x.r, x.at, x.k, x.d, {}); const have = new Set(O.items.map(x => plain(x.n)));
  for (const x of all ? [...R.items, ...dmItems().map(i => ({ ...i, dm: true, src: 'mine' })), ...madeItems().map(madeEntry)] : []) if (!have.has(plain(x.name)) && have.add(plain(x.name))) item(x.name, x.rarity ? x.rarity[0].toUpperCase() + x.rarity.slice(1) : '', x.attune, x.kind || '', x.d, x);
  // an older version goes inside its newest one: "Older version" at the bottom of the newest one's page. With no newer one it stands on its own
  const at = new Map(out.map(e => [`${e.k}|${plain(e.n)}`, e]));
  const name = o => { const n = o.n.replace(/ \(2014\)$/, ''), w = n.match(/^(.+), (light|hand|heavy)$/i); return o.k !== 'gear' ? [n] : [n, `${n} armor`, w ? `${w[2]} ${w[1]}` : '', n.replace(/^half plate$/i, 'half-plate armor')].filter(Boolean); };      // the 2014 armour and crossbows are named a little differently
  for (const o of late) { const e = name(o).map(n => at.get(`${o.k}|${plain(n)}`)).find(Boolean); if (!e) { out.push(o); continue; } const was = e.body; e.olds = [...(e.olds || []), o]; e.t = `${e.t} ${o.t}`; e.body = () => `${was()}${e.olds.map(x => `<details class="older"><summary>Older version: ${esc(x.n)}</summary>${x.body()}</details>`).join('')}`; e.body.olds = true; }
  for (const e of out) { e.p = plain(e.n); e.a = (e.alt || []).map(plain).join(' | '); e.w = plain(`${e.s} ${e.t}`); }
  return out;
}

/** The best matches first: the whole name, a name that starts with it, a word in it, another name, then the text. */
/** The kinds of the DM's tables. */
const TABLE = { encounter: 'Random encounters', loot: 'Loot and treasure', roll: 'Roll table', trap: 'Traps', weather: 'Weather', name: 'Names', rumor: 'Rumours', other: 'Table' };
const tableBody = t => `<p><button type="button" class="btn roll-table" data-dice="${esc(t.dice || '')}">Roll ${esc(t.dice || 'd20')}</button> <span class="rolled" aria-live="polite"></span> ${pageLink(t.book, t.page)}</p>${md(t.d)}${t.note ? md(t.note) : ''}${t.places?.length ? `<p class="hint">Used at: ${esc(t.places.join(', '))}</p>` : ''}${t.online ? `<p class="hint">Filled in from online sources where the scan couldn’t be read: ${esc(t.online)}. Check it against your book.</p>` : ''}`;
/** Rolls the dice of a table ("d100", "2d6", "1d8+1") and marks the row it lands on: first cells like "7", "2–3", "96–00", "11+". */
export function rollTable(box, dice, rnd = Math.random) {
  const m = /(\d*)\s*d\s*(\d+)(?:\s*([+-])\s*(\d+))?/i.exec(dice || '') || [0, 1, 20]; let n = Number(m[3] === '-' ? -(m[4] || 0) : m[4] || 0);
  for (let i = 0; i < (Number(m[1]) || 1); i++) n += 1 + Math.floor(rnd() * Number(m[2]));
  const big = Number(m[2]) === 100, num = s => { const x = Number(s); return big && /^0+$/.test(s) ? 100 : x; }, rows = [...box.querySelectorAll('tr')].filter(r => r.querySelector('td'));
  const hit = rows.find(r => { const c = r.querySelector('td').textContent.trim().replace(/[–—]/g, '-'), a = /^(\d+)\s*(?:-\s*(\d+)|(\+)|\s*or (more|higher|less|lower))?$/i.exec(c); if (!a) return false; const lo = num(a[1]), hi = a[2] ? num(a[2]) : lo;
    return a[3] || /more|higher/i.test(a[4] || '') ? n >= lo : /less|lower/i.test(a[4] || '') ? n <= lo : n >= lo && n <= (hi < lo ? 100 : hi); });
  for (const r of rows) r.classList.toggle('hit', r === hit); return { n, row: hit ? [...hit.querySelectorAll('td')].slice(1).map(td => td.textContent.trim()).join(' · ') : '' };
}

export function search(list, q, kind = '') {
  const t = plain(q), words = t.split(' ').filter(Boolean), pool = kind ? list.filter(e => e.k === kind) : list;
  if (!words.length) return kind ? pool.slice().sort((a, b) => a.n.localeCompare(b.n)) : [];
  const score = e => {
    if (e.p === t) return 0; if (e.p.startsWith(t)) return 1; if (` ${e.p}`.includes(` ${t}`)) return 2; if (words.every(w => ` ${e.p}`.includes(` ${w}`))) return 3; if (e.a && ` ${e.a}`.includes(` ${t}`)) return 3.5; if (e.p.includes(t)) return 4;
    if (words.every(w => e.p.includes(w) || ` ${e.w}`.includes(` ${w}`))) return words.some(w => e.p.includes(w)) ? 5 : 6; return 9;
  };
  const order = Object.keys(KIND);
  return pool.map(e => [score(e), e]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0] || order.indexOf(a[1].k) - order.indexOf(b[1].k) || a[1].n.length - b[1].n.length || a[1].n.localeCompare(b[1].n)).map(([, e]) => e);
}

// ---- conditions and counters in other text open their own entry
let gloss = null;
const glossary = (R, O) => {
  if (gloss?.R === R) return gloss; const to = new Map(), put = (n, name, d, k) => { if (n.length > 3 && /^[A-Z]/.test(n) && !to.has(n)) to.set(n, { name, d, k }); };
  for (const x of R?.notes || []) if (['condition', 'counter'].includes(PACK_KIND[x.kind])) for (const n of [x.name.replace(/ [([].*$/, ''), ...(x.alt || [])]) if (!/[([]/.test(n) && !O.conditions.some(c => c.n === n)) put(n, x.name, x.d, PACK_KIND[x.kind]);
  for (const c of O.conditions) put(c.n, c.n, c.d, 'condition');
  const names = [...to.keys()].sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return (gloss = { R, to, find: new RegExp(`(?<![\\p{L}])(?:${names.join('|')})(?![\\p{L}])`, 'gu') });
};
/** Turns condition names in an element's text into links, with what they do when you point at them. */
export function linkTerms(el, R, O, self = '') {
  const { to, find } = glossary(R, O), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, n => (n.parentElement.closest('a, button, h1, h2, h3, h4, summary') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)), nodes = [], done = new Set([self]);
  while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const n of nodes) {
    const parts = []; let at = 0;
    for (const m of n.data.matchAll(find)) { const x = to.get(m[0]); if (done.has(x.name)) continue; done.add(x.name); const a = document.createElement('a'); a.className = 'term'; a.href = `#/look?q=${encodeURIComponent(x.name)}&kind=${x.k}`; a.title = flat(x.d).slice(0, 240); a.textContent = m[0]; parts.push(n.data.slice(at, m.index), a); at = m.index + m[0].length; }
    if (parts.length) n.replaceWith(...parts, n.data.slice(at));
  }
}
/** For a page that already shows rules text, like a character sheet. Does nothing if the data can't be loaded. */
export const linkTermsIn = (els, R) => openRules().then(O => els.forEach(el => linkTerms(el, R, O)), () => {});

/** Something somebody here made, as an entry. Without a price or a rarity there's nothing to say what it's worth. */
const madeEntry = i => ({ name: i.name, rarity: i.rarity, attune: i.attune, kind: i.kind, d: i.d, src: 'mine', plain: true, made: i.id, own: i.mine, m: i.m || {}, maker: makerOf(i), zone: i.open && !i.shut, out: i.shut, book: i.open && !i.shut ? 'DIY zone' : i.shut ? 'Taken out of the DIY zone' : i.mine ? 'Made by you, not shown to everybody' : 'Made for your campaign', ...(i.gp ? { gp: i.gp } : i.rarity ? {} : { worth: 'dm', worthWhy: 'what the DM says' }) });

let cache = null;
/** Every entry for the person looking, worked out once. */
export const allEntries = (R, O, DB) => { const all = signedIn(); if (cache?.R !== R || cache.all !== all || cache.of !== DB.list || cache.dm !== dmItems() || cache.tables !== dmTables() || cache.made !== madeItems()) cache = { made: madeItems(), R, all, of: DB.list, dm: dmItems(), tables: dmTables(), list: entries(R, O, DB.list, all) }; return cache.list; };
export async function lookRoute(params, { view, setTitle, DB }) {
  const at = location.hash; setTitle('Look up');
  let R, O; const wait = () => { view.innerHTML = '<p class="loading">Opening the index…</p>'; }; if (!open_) wait();
  try { [R, O] = await Promise.all([bookRules(wait), openRules(), loadTables().catch(() => [])]); } catch (e) { view.innerHTML = `<p class="error">Could not load the rules: ${esc(e.message)}</p>`; return; }
  if (location.hash !== at) return;
  const all = signedIn(), list = allEntries(R, O, DB), kinds = Object.keys(KIND).filter(k => list.some(e => e.k === k)), STEP = 60; let shown = STEP, found = [], kind = kinds.includes(params.get('kind')) ? params.get('kind') : '';
  view.innerHTML = `<section class="page look"><h1>Look up</h1><p class="lede small">Anything in the book: a monster, a condition, a rule, ${all ? 'a spell, a feat, a class feature, ' : ''}a piece of gear.</p>
    <form class="search big" autocomplete="off"><input type="search" name="q" placeholder="Grappled, long rest, owlbear…" aria-label="Look up" autofocus></form>
    <div class="chips kinds" role="group" aria-label="What to look in"></div><p class="count" role="status"></p><div class="results"></div>
    ${all ? '' : '<p class="note">This is the open part of the rules. Players at our table find more after <a href="#/players">signing in</a>.</p>'}</section>`;
  const root = view.firstElementChild, $ = s => root.querySelector(s), q = $('input'); q.value = params.get('q') || '';
  const more = () => { const rows = found.slice(shown - STEP, shown), i0 = shown - STEP; $('.results').insertAdjacentHTML('beforeend', rows.map((e, i) => `<details class="srow" data-i="${i0 + i}"><summary><span class="cname">${e.k === 'item' || e.k === 'gear' ? itemArt({ n: e.n, kind: e.s }) : ''}${esc(e.n)}</span> <span class="slv">${esc(e.k === 'species' ? 'Species' : KIND[e.k].replace(/ies$/, 'y').replace(/(ss)es$/, '$1').replace(/([^s])s$/, '$1'))}</span>${MARK[e.k] ? star(MARK[e.k], e.n) : ''}<span class="cmeta">${esc(e.s)}${e.t && q.value ? snippet(e) : ''}</span></summary></details>`).join('')); $('.more-found')?.remove(); if (found.length > shown) $('.results').insertAdjacentHTML('beforeend', `<button class="btn more-found">Show more</button>`); };
  // For something found by its text, the words around the match.
  const snippet = e => { const w = plain(q.value).split(' ')[0]; if (!w || e.p.includes(w)) return ''; const t = flat(plainSums(e.t)), i = t.toLowerCase().indexOf(w); if (i < 0) return ''; const a = i > 50 ? t.indexOf(' ', i - 50) + 1 : 0, z = t.indexOf(' ', i + 80); return `<br>${a ? '…' : ''}${esc(t.slice(a, z < 0 ? undefined : z))}${z < 0 ? '' : '…'}`; };
  const render = () => {
    const hits = search(list, q.value), some = q.value.trim(); if (some && kind && !hits.some(e => e.k === kind)) kind = '';
    found = some ? (kind ? hits.filter(e => e.k === kind) : hits) : search(list, '', kind); shown = STEP;
    const count = k => (some ? hits : list).filter(e => e.k === k).length, qs = new URLSearchParams(); if (some) qs.set('q', q.value.trim()); if (kind) qs.set('kind', kind);
    history.replaceState(null, '', `#/look${qs.toString() ? `?${qs}` : ''}`);
    $('.kinds').innerHTML = kinds.map(k => [k, count(k)]).filter(([, n]) => n).map(([k, n]) => `<button class="chip${k === kind ? ' on' : ''}" data-kind="${k}" aria-pressed="${k === kind}">${KIND[k]} <small>${n}</small></button>`).join('');
    $('.count').textContent = some || kind ? (found.length ? `${found.length} found` : 'Nothing matches that. Try one word, or part of one.') : 'Type something, or pick a kind to see all of it.';
    $('.results').innerHTML = ''; if (some || kind) more();
    if (found.length && (found.length === 1 || (some && found[0].p === plain(q.value) && found[1]?.p !== found[0].p))) $('.srow').open = true;
  };
  root.addEventListener('toggle', e => {
    const d = e.target; if (!d.matches?.('.srow') || !d.open || d.querySelector('.sbody')) return; const x = found[d.dataset.i];
    d.insertAdjacentHTML('beforeend', `<div class="sbody">${x.body()}${x.href ? `<p><a href="${x.href}">${x.go}</a></p>` : ''}</div>`); linkTerms(d.querySelector('.sbody'), R, O, x.n);
  }, true);
  root.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
    if (b.matches('.roll-table')) { const r = rollTable(b.closest('.sbody'), b.dataset.dice); b.nextElementSibling.textContent = `${r.n}${r.row ? `: ${r.row}` : ''}`; b.closest('.sbody').querySelector('tr.hit')?.scrollIntoView({ block: 'nearest' }); return; } if (b.dataset.kind) { kind = b.dataset.kind === kind ? '' : b.dataset.kind; render(); } if (b.matches('.more-found')) { shown += STEP; more(); } });
  let t = 0; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 90); }); $('form').addEventListener('submit', e => { e.preventDefault(); clearTimeout(t); render(); });
  render();
}
