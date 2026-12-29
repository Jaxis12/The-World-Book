// The template list: the pieces on the site (docs/worlds/dnd/blocks/index.json) and the DM's own, made from any bubble with "Make it a template".
// A template is a block of text (blocks.js), so it goes into any campaign and any bubble, as often as you like. The DM's own are in the pack
// dm-my-templates, which only the DM gets. Pieces from published adventures are in dm-templates, also for the DM alone. tests/test_templates.mjs checks the list.
import { esc } from '../shared/text.js';
import { ask, say, icon } from '../shared/ui.js';
import { cloud } from '../shared/cloud.js';
import { dmPack } from './dm.js';
import { TYPES } from '../shared/savedrules.js';
import { md } from '../../worlds/dnd/characters/builder.js';
import { planSvg } from './planmap.js';

export const PACK = 'dm-my-templates', BOOKS = 'dm-templates', SIZES = { one: 'One person or thing', small: 'Small', medium: 'Medium', large: 'Large', huge: 'Huge' };
export const KINDS = { person: 'People', shop: 'Shops', inn: 'Inns and taverns', place: 'Places', town: 'Towns', city: 'Cities', dungeon: 'Dungeons', quest: 'Quests', event: 'Scenes and events', group: 'Groups', extra: 'Flavour and lists' };
export const HOWMUCH = ['', 'Ready in a minute', 'Simple', 'Some reading', 'Detailed', 'A whole evening of reading'], SORTS = { new: 'Newest first', old: 'Oldest first', easy: 'Simplest first', hard: 'Most complex first', small: 'Smallest first', big: 'Biggest first', level: 'Lowest level first', name: 'By name' }, HAS = { fights: 'Combat', shops: 'A shop', maps: 'A map', items: 'Items to find', people: 'People' };
/** Words to find a piece by: the tags and names of its bubbles, the monsters in its fights, what its shops sell and what lies about. */
const about = P => [...new Set(plain([P.bubbles.flatMap(b => [b.name, b.aka, b.tags, b.fights.flatMap(f => [f.name, ...f.foes.map(m => `${m.name || ''} ${m.of || m.use || m.ref || ''}`)]), (b.shop?.stock || []).map(g => g.name)]), P.items.map(i => i.name)].flat(4).join(' ')).split(/[^a-zà-ÿ0-9]+/).filter(w => w.length > 2))].join(' ');
/** What's in a piece, counted from what parse() makes of it. hard: 1 (a glance) to 5, from how much there is to read and to run. */
export function facts(P) {
  const n = P.bubbles.length, fights = P.bubbles.reduce((t, b) => t + b.fights.length, 0), shops = P.bubbles.filter(b => b.shop).length, people = P.bubbles.filter(b => b.type === 'person').length, words = P.bubbles.reduce((t, b) => t + `${b.text} ${b.read} ${b.secret}`.split(/\s+/).length, 0), score = n + fights * 1.5 + P.maps.length * 2 + shops * 2 + P.strings.length * 0.3 + words / 250;
  return { n, size: sizeOf(n), fights, shops, maps: P.maps.length, items: P.items.length, people, words, hard: score <= 3 ? 1 : score <= 10 ? 2 : score <= 26 ? 3 : score <= 60 ? 4 : 5, about: about(P) };
}
const MOST = 850000, cmp = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare, plain = t => String(t || '').toLowerCase().replace(/[’']/g, ''), many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`, id_ = () => Math.random().toString(36).slice(2, 12), sizes = Object.keys(SIZES);
/** How big a piece is, by the number of bubbles in it. */
export const sizeOf = n => (n <= 1 ? 'one' : n <= 5 ? 'small' : n <= 12 ? 'medium' : n <= 30 ? 'large' : 'huge');
const kindOf = b => { const t = plain(`${b.d.name} ${(b.d.tags || []).join(' ')}`); return b.d.type !== 'place' ? { person: 'person', group: 'group', event: 'event', quest: 'quest' }[b.d.type] || 'extra' : b.d.shop ? 'shop' : /\b(inn|tavern|taproom|alehouse)\b/.test(t) ? 'inn' : /\b(city|capital)\b/.test(t) ? 'city' : /\b(town|village|hamlet)\b/.test(t) ? 'town' : /\b(dungeon|crypt|tomb|lair|ruins?|mine|cave|caves)\b/.test(t) ? 'dungeon' : 'place'; };

const lowest = t => Number(/\d+/.exec(t || '')?.[0]) || 0, ORDER = { new: (a, b) => cmp(b.made || '', a.made || ''), old: (a, b) => cmp(a.made || '', b.made || ''), easy: (a, b) => a.hard - b.hard || a.n - b.n, hard: (a, b) => b.hard - a.hard || b.n - a.n, small: (a, b) => a.n - b.n, big: (a, b) => b.n - a.n, level: (a, b) => lowest(a.levels) - lowest(b.levels), name: () => 0 };
/** "3 to 5" fits level 4, "any" fits every level. */
export const fitsLevel = (t, n) => { const [lo, hi = lo] = (String(t || '').match(/\d+/g) || []).map(Number); return !lo || (n >= lo && n <= hi) || (/\+|up/.test(t) && n >= lo); };
/** Those that fit what's being looked for. Every word has to be somewhere in it. at: { q, kind, size, whose, has, level, sort } */
export function found(list, at) {
  const words = plain(at.q).split(/\s+/).filter(Boolean), hay = x => plain(`${x.name} ${x.blurb} ${KINDS[x.group] || ''} ${SIZES[x.size] || ''} ${x.book || ''} ${x.levels || ''} ${x.about || ''}`), first = x => (words.length && words.every(w => plain(x.name).includes(w)) ? 0 : 1);
  return list.filter(x => (!at.kind || x.group === at.kind) && (!at.size || x.size === at.size) && (!at.whose || (at.whose === 'review' ? unseen(x) : at.whose === 'work' ? !!x.said?.note : at.whose === (x.mine ? 'mine' : x.book ? 'book' : 'site'))) && (!at.has || x[at.has] > 0) && (!at.level || fitsLevel(x.levels, Number(at.level))) && words.every(w => hay(x).includes(w))).sort((a, b) => first(a) - first(b) || ORDER[at.sort || 'new'](a, b) || cmp(a.name, b.name));
}
/** What the DM's list becomes with one more in it. One with the same name is replaced, and keeps its place. */
export function withOne(list, t) { const i = list.findIndex(x => plain(x.name) === plain(t.name)); return i < 0 ? [...list, { ...t, id: id_() }] : list.map((x, n) => (n === i ? { ...t, id: x.id } : x)); }

let site = null; const ready = () => (site ||= fetch('worlds/dnd/blocks/index.json').then(r => (r.ok ? r.json() : [])).catch(() => { site = null; return []; }));
export const own = async () => { if (!cloud.mine().some(p => p.id === PACK)) return []; return ((await dmPack(PACK).catch(() => null))?.list || []).map(x => ({ ...x, mine: true })); };
/** Pieces from published adventures, which only the DM gets. */
const books = async () => { if (!cloud.mine().some(p => p.id === BOOKS)) return []; return ((await dmPack(BOOKS).catch(() => null))?.list || []).map(x => ({ ...x, book: x.book || 'A book' })); };
/** What the DM said about templates that were marked for review: { file or id: { ok } or { note } }. Kept in their own pack. */
const verdicts = async () => (cloud.mine().some(p => p.id === PACK) ? (await dmPack(PACK).catch(() => null))?.said || {} : {}), keyOf = x => x.file || x.id;
export async function all() { const [said, ...l] = await Promise.all([verdicts(), own(), books(), ready()]); return l.flat().map(x => (x.review ? { ...x, said: said[keyOf(x)] } : x)); }
/** Still to be looked at by the DM. */
export const unseen = x => !!x.review && !x.said;
export async function textOf(x) { if (x.text) return x.text; const r = await fetch(`worlds/dnd/blocks/${x.file}`); if (!r.ok) throw new Error('That one isn’t there.'); return r.text(); }
/** Changes the DM's own list, starting from what's online now, so another device's templates aren't lost. */
async function save(f, g = s => s) {
  if (!cloud.available()) throw new Error('Templates are kept online, so this needs a connection.'); await cloud.fresh(0); const was = cloud.mine().some(p => p.id === PACK) ? await dmPack(PACK) : null, now = was?.list || [], list = f(now), pack = { format: 'world-book-dm', name: 'My templates', list, said: g(was?.said || {}) };
  if (JSON.stringify(pack).length > MOST) throw new Error('Your template list is full. Delete one you don’t need first.'); await cloud.share(PACK, pack); return now;
}
const undo = was => save(() => was).then(() => say('Put back.'), e => say(e.message));

/** "Make it a template": the bubble and everything in it goes in the list. write: blocks.js, which knows how. */
export async function makeTemplate(S, id, write, parse) {
  const b = S.by.get(id), text = write(S, id, { alone: true }), n = S.below(id).length + 1, list = await own(), group = kindOf(b), blurb = String(b.d.text || '').replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2').replace(/[*#]/g, '').split('\n')[0].slice(0, 160);
  const opt = (o, on) => Object.entries(o).map(([k, v]) => `<option value="${k}" ${k === on ? 'selected' : ''}>${v}</option>`).join('');
  const f = await ask('Make it a template', `<p>${n === 1 ? 'This bubble goes' : `This bubble and the ${n - 1} inside it go`} in your Templates box, with everything on ${n === 1 ? 'its board' : 'their boards'}. Then you can add it to any campaign, as often as you like. Only you have it, and this bubble stays as it is.</p>
    <label>Name <input name="name" required maxlength="80" value="${esc(b.d.name)}"></label><div class="row2"><label>Kind <select name="group">${opt(KINDS, group)}</select></label><label>Levels <input name="levels" maxlength="20" placeholder="any, or 3 to 5"></label></div><label>In a line, what it is <input name="blurb" maxlength="200" value="${esc(blurb)}"></label><p class="hint" data-same></p>`, { yes: 'Make it a template', ready: x => {
    const same = () => { const t = list.find(o => plain(o.name) === plain(x.elements.name.value)); x.querySelector('[data-same]').textContent = t ? `You have a template called ${t.name}. This one takes its place.` : ''; }; x.elements.name.addEventListener('input', same); same(); } });
  if (!f) return null; const t = { name: String(f.get('name')).trim() || b.d.name, group: f.get('group'), levels: String(f.get('levels')).trim(), blurb: String(f.get('blurb')).trim(), ...facts(parse(text)), made: new Date().toISOString(), text };
  try { say('Saving…'); const was = await save(l => withOne(l, t)); say(`${t.name} is in your Templates box.`, 'Undo', () => undo(was)); return t; } catch (e) { say(e.status === 0 ? 'No connection. Try again when you’re online.' : e.message); return null; }
}

const last = { q: '', kind: '', size: '', whose: '', has: '', level: '', sort: 'new' }, day = t => { const d = new Date(t); return t && !isNaN(d) ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };      // what was looked for last stays
/** The list on the page, inside a form. pick(text, x) gets the one that's chosen. */
export function listView(host, pick) {
  let list = [], on = null; const at = last; const opt = (o, none) => `<option value="">${none}</option>${Object.entries(o).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}`;
  host.innerHTML = `<div class="tl-find"><input type="search" data-tl="q" placeholder="Find a template: inn, ghost, level 3…" aria-label="Find a template"><select data-tl="kind" aria-label="Kind">${opt(KINDS, 'Every kind')}</select><select data-tl="size" aria-label="Size">${opt(SIZES, 'Every size')}</select><select data-tl="has" aria-label="What's in it">${opt(HAS, 'With anything in it')}</select><select data-tl="level" aria-label="Level">${opt(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, `Level ${i + 1}`])), 'Every level')}</select><select data-tl="whose" aria-label="Whose">${opt({ mine: 'My own', site: 'Ready-made', book: 'From adventures', review: 'To review', work: 'Needs work' }, 'All templates')}</select><select data-tl="sort" aria-label="Sort">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div><p class="hint tl-n"><span data-n aria-live="polite">Getting the list…</span> <button type="button" class="linklike" data-clear hidden>Clear the filters</button></p><ul class="tl-list"></ul>`;
  for (const x of host.querySelectorAll('[data-tl]')) x.value = at[x.dataset.tl];
  const draw = () => {
    const l = found(list, at); host.querySelector('[data-clear]').hidden = !['q', 'kind', 'size', 'whose', 'has', 'level'].some(k => at[k]); host.querySelector('[data-n]').textContent = l.length === list.length ? `${l.length} templates` : `${l.length} of ${list.length}`; host.querySelector('.tl-list').innerHTML = l.map(x => `<li><button type="button" data-pick="${list.indexOf(x)}"${x === on ? ' class="on"' : ''}><b>${esc(x.name)}</b>${x.mine ? ' <i class="tag">My own</i>' : x.book ? ` <i class="tag" title="From ${esc(x.book)}. Only you can see this one.">${esc(x.book)}</i>` : ''}${unseen(x) ? ' <i class="tag tl-new">To review</i>' : x.said?.note ? ` <i class="tag tl-new" title="${esc(x.said.note)}">Needs work</i>` : ''} <small>${esc([KINDS[x.group], many(x.n, 'bubble'), x.fights && many(x.fights, 'fight'), x.shops && many(x.shops, 'shop'), x.maps && many(x.maps, 'map'), /^\d/.test(x.levels) ? `${/\D/.test(x.levels) ? 'levels' : 'level'} ${x.levels}` : 'any level'].filter(Boolean).join(' · '))}</small><span>${esc(x.blurb)}</span><small><span class="tl-hard" title="${HOWMUCH[x.hard]}">${'●'.repeat(x.hard)}${'○'.repeat(5 - x.hard)}</span> ${HOWMUCH[x.hard]}${day(x.made) ? ` · made ${day(x.made)}` : ''}</small></button>${x.mine ? `<button type="button" class="tl-bin" data-bin="${list.indexOf(x)}" title="Take it out of my list" aria-label="Take ${esc(x.name)} out of my list">${icon('bin')}</button>` : ''}</li>`).join('') || '<li class="hint">Nothing fits. Try fewer words, or another size.</li>';
  };
  const load = () => all().then(l => { list = l; if (on) on = l.find(x => keyOf(x) === keyOf(on)) || null; if (host.isConnected) draw(); });
  host.addEventListener('input', e => { const k = e.target.dataset.tl; if (!k) return; e.stopPropagation(); at[k] = e.target.value; draw(); });
  host.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.tl === 'q') e.preventDefault(); });
  host.addEventListener('click', async e => {
    const d = e.target.closest('button')?.dataset; if (!d) return;
    if ('clear' in d) { Object.assign(at, { q: '', kind: '', size: '', whose: '', has: '', level: '' }); for (const x of host.querySelectorAll('[data-tl]')) x.value = at[x.dataset.tl]; return draw(); }
    if (d.pick) { const x = list[d.pick]; try { pick(await textOf(x), x); on = x; for (const b of host.querySelectorAll('[data-pick]')) b.classList.toggle('on', b.dataset.pick === d.pick); } catch { say('Couldn’t get that one. Check your connection.'); } }
    if (d.bin) { const x = list[d.bin]; try { const was = await save(l => l.filter(o => o.id !== x.id)); await load(); pick('', null); say(`${x.name} is out of your list. Bubbles made from it stay.`, 'Undo', () => undo(was).then(() => host.isConnected && load())); } catch (err) { say(err.message); } }
  });
  load(); cloud.fresh(3000).then(more => more && host.isConnected && load()); return { draw };
}

/** Everything in one bubble, to read before it's added. */
const inside = (b, P) => { const t = s => md(String(s || '').replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '**$2**')), part = (h, s) => (s ? `<h4>${h}</h4>${t(s)}` : ''), row = l => l.map(x => `- ${x}`).join('\n');
  return `${part('Players', b.text)}${part('Read aloud', b.read)}${part('Only you', b.secret)}${b.fights.map(f => part(`Fight: ${esc(f.name)}`, `${row(f.foes.map(m => `${m.n} × ${m.name}${m.as ? ` (${m.as})` : ''}`))}\n\n${f.note}`)).join('')}${b.shop ? part(`Shop: ${esc(b.shop.name || b.name)}`, `${row(b.shop.stock.map(s => `${s.name}, ${s.gp >= 1 ? `${s.gp} gp` : s.gp >= 0.1 ? `${Math.round(s.gp * 10)} sp` : `${Math.round(s.gp * 100)} cp`}`))}\n\n${b.shop.note}`) : ''}${part('Items', row(P.items.filter(i => i.where[0] === b.id).map(i => `**${i.name}**${i.rarity ? ` (${i.rarity})` : ''}, ${i.how}${i.d ? `. ${i.d}` : ''}`)))}${P.maps.filter(m => m.up === b.id).map(m => `<h4>Map: ${esc(m.title)}</h4><div class="tl-map">${planSvg({ ...m, areas: m.areas.map(a => ({ ...a, to: '' })) })}</div>${t(m.note)}`).join('')}${P.pins.filter(p => p.up === b.id && (p.text || p.items)).map(p => part(esc(p.title || 'Note'), p.text || row(p.items.map(i => i.t || i)))).join('')}`; };
/** The Templates box (#/story/templates): the list, what's in the one you chose, and a button that puts it in a campaign. */
export function boxView(S, host, { parse, paste }) {
  host.innerHTML = `<p class="hint tl-top">Places, people and dungeons to drop into any campaign. To add your own, open a bubble’s board and press “Make it a template”.</p><div class="tl-box"><div class="tl"></div><aside class="card tl-look" aria-live="polite"><p class="hint">Choose one to see what’s in it.</p></aside></div>`; const look = host.querySelector('.tl-look'); let text = '', now = null;
  const list = listView(host.querySelector('.tl'), (t, x) => {
    text = t; if (!x) { look.innerHTML = '<p class="hint">Choose one to see what’s in it.</p>'; return; } const P = parse(t), deep = b => { let n = 0; for (let u = b; u?.up; u = P.bubbles.find(o => o.id === u.up)) n++; return n; };
    look.innerHTML = `<h2>${esc(x.name)}</h2><p>${esc(x.blurb)}</p><p><button type="button" class="btn primary" data-add>${icon('plus')} Add it to a campaign</button></p><h3>What’s in it</h3><div class="tl-read">${P.bubbles.map((b, i) => `<details style="--deep:${deep(b)}" ${i ? '' : 'open'}><summary><b>${esc(b.name)}</b> <small>${esc([TYPES[b.type].toLowerCase(), b.fights.length && many(b.fights.length, 'fight'), b.shop && 'a shop', P.maps.some(m => m.up === b.id) && 'a map', P.items.some(i => i.where[0] === b.id) && 'items'].filter(Boolean).join(', '))}</small></summary>${inside(b, P)}</details>`).join('')}</div>${x.mine ? '<p class="hint">To change it, change the bubble and make it a template again under the same name.</p>' : ''}`; if (x.review) { const said = document.createElement('p'); said.className = 'tl-say'; said.innerHTML = x.said?.note ? `<b>You said:</b> ${esc(x.said.note)} <button type="button" class="btn small" data-say="ok">It’s good now</button>` : x.said ? 'You’ve looked at this one: good.' : '<b>New: have a look.</b> <button type="button" class="btn small" data-say="ok">Looks good</button> <button type="button" class="btn small" data-say="work">Needs work</button>'; look.querySelector('h2').after(said); now = x; } if (innerWidth < 900) look.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  look.addEventListener('click', async e => {
    const say_ = e.target.closest('[data-say]'); if (say_) {
      let v = { ok: true }; if (say_.dataset.say === 'work') { const f = await ask(`${now.name}: what needs work?`, '<label>Say it in your own words <textarea name="note" rows="3" maxlength="500" required></textarea></label>', { yes: 'Save' }); if (!f || !String(f.get('note')).trim()) return; v = { note: String(f.get('note')).trim() }; }
      try { await save(l => l, s => ({ ...s, [keyOf(now)]: v })); now.said = v; list.draw(); say(v.ok ? `${now.name}: good.` : 'Saved. Claude can read it next time.'); look.querySelector('.tl-say').innerHTML = v.ok ? 'You’ve looked at this one: good.' : `<b>You said:</b> ${esc(v.note)}`; } catch (err) { say(err.message); } return;
    }
    if (!e.target.closest('[data-add]')) return; const f = await ask('Where does it go?', `<label>Campaign <select name="camp">${S.camps.map(c => `<option value="${c.id}" ${c.id === S.camp ? 'selected' : ''}>${esc(c.name || 'The first campaign')}</option>`).join('')}</select></label><fieldset><legend>Where</legend><label class="check"><input type="radio" name="at" value="front" checked> On the front of its map</label><label class="check"><input type="radio" name="at" value="in"> Inside a bubble I choose next</label></fieldset>`, { yes: 'Go on' });
    if (!f) return; S.setCamp(f.get('camp')); S.refresh(); let up = ''; if (f.get('at') === 'in') { up = await S.pickBubble('Which bubble does it go in?'); if (!up) return; } paste(S, up, text);
  });
  return { refresh() {}, busy: () => false, end() {} };
}
