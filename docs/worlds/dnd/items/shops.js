// Items in the story: shops, things to be found, picking from the item library, and sending things to a character's inventory (bag.js takes them in).
import { esc } from '../../../js/shared/text.js';
import { ask, say, icon } from '../../../js/shared/ui.js';
import { store, bookRules } from '../characters/players.js';
import { bagPiece } from '../characters/rules.js';
import { md } from '../characters/builder.js';
import { book, newId } from '../../../js/shared/saved.js';
import { allEntries, openRules, linkTerms } from '../rules/look.js';
import { GROUPS, ONE, RARITY, ITEM_DOES, itemFacts } from './itemfacts.js';
import { itemArt } from './itemart.js';
import { coins, cp } from './coins.js';
import { tables, nameIn, canMake, markOf, madeOne, madeMore, numbers, settle } from './made.js';
export { purseHtml, purseClick } from './purse.js';      // the party's treasure

const cmp = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare, plain = t => String(t || '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}+]+/gu, ' ').trim();
export { coins };
/** What something costs: its own price, or what the rules say a magic item of its rarity is worth. */
export const worth = r => r.f.gp;      // its own price, or what the rules say it's worth (itemFacts)

/** Names campaigns use for things the rules list another way: "+1 shield", "spell scroll: fly". */
const usualName = p => (/^spell scroll |^scroll of (?!prot)/.test(p) ? 'spell scroll' : /^(?=.*\+[123]\b)(?=.*\b(shield|ammunition|arrows?|bolts?|armor|mail|plate|leather)\b)/.test(p) && !/ of /.test(p) ? (/shield/.test(p) ? 'shield +1 +2 or +3' : /ammunition|arrow|bolt/.test(p) ? 'ammunition +1 +2 or +3' : 'armor +1 +2 or +3') : /^\+[123] [a-z ]+$|^[a-z ]+ \+[123]$/.test(p) && !/ of /.test(p) ? 'weapon +1 +2 or +3' : p);
let lib = null;
/** Everything in the item library, for the person looking: { R, O, rows: [{ e, f }], find(name) }. */
export async function library(DB) {
  const [R, O] = await Promise.all([bookRules(() => {}), openRules()]), all = allEntries(R, O, DB); if (lib?.all === all) return lib;
  const rows = all.filter(e => e.k === 'gear' || e.k === 'item').map(e => ({ e, f: itemFacts(e.o) })).sort((a, b) => cmp(a.e.n, b.e.n)), by = new Map(); for (const r of rows) { r.hay = ` ${plain(`${r.e.n} ${r.e.s} ${ONE[r.f.group]} ${r.f.does.map(d => ITEM_DOES[d]).join(' ')} ${r.f.hurts.join(' ')} ${r.f.base} ${r.e.o.book || ''}`)}`; const k = plain(r.e.n); if (!by.has(k)) by.set(k, r); }
  return (lib = { all, R, O, rows, find: n => by.get(plain(n)) || by.get(usualName(plain(n))) || null });
}
/** An entry of the library as something to keep in a shop, a bubble or an inventory. Its text only comes along when players can't look it up. */
const kindOf = r => r.e.o.kind || (r.e.o.w ? 'weapon' : r.e.o.a ? (r.e.o.a.kind === 'shield' ? 'shield' : 'armour') : ONE[r.f.group].toLowerCase());
export const take = r => ({ name: r.e.n, kind: kindOf(r), rarity: r.f.magic ? r.e.o.rarity || '' : '', gp: worth(r), ...(r.e.o.attune ? { attune: r.e.o.attune } : {}), ...(r.e.o.dm || r.e.o.made ? { d: r.e.o.d } : {}), ...(r.e.o.made && markOf(r.e.o.made) ? { m: markOf(r.e.o.made) } : {}) });

/** What an item is and does, in a pop-up. x: { name, kind, rarity, d, how }. */
export async function showItem(DB, x, more = '') {
  const L = await library(DB), r = L.find(x.name), body = r ? r.e.body() : x.d ? `<p class="hint">${esc([x.kind, x.rarity].filter(Boolean).join(', '))}</p>${md(numbers(x.m))}${md(x.d)}${madeMore(x.m)}` : '<p>This one isn’t in the item library.</p>';
  return ask(x.name, `<div class="it-body">${itemArt(r ? r.e.o : { n: x.name, kind: x.kind, rarity: x.rarity }).replace('it-art', 'it-art big')}${body}</div>${more}`, { yes: '', wide: true, ready: f => linkTerms(f.querySelector('.it-body'), L.R, L.O, x.name) });
}

const opts = (l, any) => `<option value="">${any}</option>${l.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}`;
/** The search box and results for choosing items, inside a pop-up form. pickReady() makes it work. */
export const pickHtml = (legend = 'Add items', make = false) => `<fieldset class="fg-find"><legend>${legend}</legend><div class="fg-search"><input type="search" name="q" placeholder="Longsword, healing, fly…" aria-label="Search items" autofocus>
  <select name="kind" aria-label="Kind">${opts(Object.entries(GROUPS), 'Any kind')}</select><select name="rar" aria-label="Rarity">${opts([['magic', 'Any magic item'], ...RARITY.map(r => [r, r === 'Mundane' ? 'Not magic' : r])], 'Any rarity')}</select><select name="does" aria-label="What it does">${opts(Object.entries(ITEM_DOES), 'Does anything')}</select><select name="by" aria-label="Sort">${[['name', 'A to Z'], ['cheap', 'Cheapest first'], ['dear', 'Dearest first']].map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></div>
  <ul class="fg-hits"><li class="hint">Getting the items…</li></ul><button type="button" class="linklike" data-own>Add something that isn’t in the library</button>${make && canMake() ? ' <button type="button" class="btn small" data-make>Make an item</button>' : ''}</fieldset>`;
export async function pickReady(DB, form, add, { camp = null } = {}) {
  const E = form.elements, hits = form.querySelector('.fg-hits'); let L, all = []; try { L = await library(DB); } catch { hits.innerHTML = '<li class="hint">Couldn’t get the items. Check your connection.</li>'; return; }
  const draw = () => {
    const words = plain(E.q.value).split(' ').filter(Boolean), k = E.kind.value, r = E.rar.value, d = E.does.value, by = E.by.value; all = L.rows.filter(x => words.every(w => x.hay.includes(` ${w}`) || x.hay.includes(w)) && (!k || x.f.group === k) && (!r || (r === 'magic' ? x.f.magic : x.f.rarity.includes(r))) && (!d || x.f.does.includes(d)));
    if (by !== 'name') all.sort((a, b) => (by === 'cheap' ? worth(a) - worth(b) : worth(b) - worth(a))); if (words.length) { const t = plain(E.q.value), near = x => { const p = plain(x.e.n); return p === t ? 0 : p.startsWith(t) ? 1 : p.includes(t) ? 2 : 3; }; if (by === 'name') all.sort((a, b) => near(a) - near(b)); }
    hits.innerHTML = all.slice(0, 60).map((x, i) => `<li><button type="button" data-add="${i}">${icon('plus')} ${itemArt(x.e.o)}<b>${esc(x.e.n)}</b> <span>${esc([ONE[x.f.group], x.f.magic && x.e.o.rarity, worth(x) && coins(worth(x)), x.f.attune !== 'no' && 'needs attunement', x.e.o.book].filter(Boolean).join(' · '))}</span></button><button type="button" class="linklike" data-peek="${i}" aria-label="Look at ${esc(x.e.n)}">${icon('eye')}</button></li>`).join('') + (all.length > 60 ? `<li class="hint">And ${all.length - 60} more. Search or filter to see them.</li>` : all.length ? '' : '<li class="hint">Nothing matches.</li>');
  };
  draw(); form.addEventListener('input', e => { if (['q', 'kind', 'rar', 'does', 'by'].includes(e.target.name)) draw(); });
  form.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || !e.target.matches('input')) return; e.preventDefault(); if (e.target.name === 'q') hits.querySelector('[data-add]')?.click(); });
  form.addEventListener('click', e => { const b = e.target.closest('button'), d = b?.dataset; if (!d) return; if (d.add) add(take(all[d.add])); if (d.peek) showItem(DB, { name: all[d.peek].e.n }); if ('own' in d) add({ name: 'Something new', kind: '', rarity: '', gp: 0, own: true });
    if ('make' in d) import('./maker.js').then(M => M.makeItem(DB, { camp })).then(async id => { if (!id) return; L = await library(DB); draw(); const r = L.rows.find(x => x.e.o.made === id); if (r) add(take(r)); }); });
}

/** Ways to fill a shop in one go. Magic shops get a different choice every time. */
const usual = r => r.e.k === 'gear' && !r.f.magic && r.e.o.src !== 'mine';      // the plain things from the rules
const FILL = {
  general: ['General store', r => usual(r) && ['gear', 'pack', 'container', 'clothes', 'ammo', 'book'].includes(r.f.group) && !/firearm/i.test(r.e.n), 90, false],
  smith: ['Smith: weapons and armour', r => usual(r) && ['weapon', 'armour', 'shield', 'ammo'].includes(r.f.group) && !/firearm|pistol|musket/i.test(r.e.n), 60, false], tools: ['Tools and instruments', r => usual(r) && ['tool', 'kit', 'instrument', 'game'].includes(r.f.group), 60, false],
  potions: ['Potion seller', r => r.f.group === 'potion' && !['Very Rare', 'Legendary', 'Artifact'].includes(r.f.rarity[0]), 8, true, ['Potion of Healing', 'Antitoxin', 'Holy Water']], scrolls: ['Scrolls, ink and books', r => r.f.group === 'scroll' && !['Very Rare', 'Legendary', 'Artifact'].includes(r.f.rarity[0]), 8, true, ['Ink', 'Ink Pen', 'Paper', 'Parchment', 'Spellbook', 'Case, Map or Scroll']],
  magic: ['Small magic shop: common and uncommon', r => r.f.magic && ['Common', 'Uncommon'].includes(r.f.rarity[0]) && r.f.rarity.length === 1 && !r.f.cursed, 12, true], rare: ['Big magic shop: up to rare', r => r.f.magic && ['Uncommon', 'Rare'].includes(r.f.rarity[0]) && r.f.rarity.length === 1 && !r.f.cursed, 16, true], black: ['Black market: poisons and odd things', r => r.f.group === 'poison' || (r.f.magic && r.f.cursed && !['Legendary', 'Artifact'].includes(r.f.rarity[0])), 12, true],
};
/** The kinds of shop that can be filled by themselves, and the goods of one: for the live table. */
export const shopKinds = () => Object.entries(FILL).map(([k, v]) => [k, v[0]]);
export const goodsFor = async (DB, k) => { if (!Object.hasOwn(FILL, k)) throw new Error('That isn’t a kind of shop.'); return fillFrom(await library(DB), k); };
function fillFrom(L, k) {
  const [, fits, most, some, always = []] = FILL[k], all = L.rows.filter(r => fits(r) && !r.e.o.dm && !r.e.o.fan && !r.e.o.made); if (some) for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return [...always.map(L.find).filter(Boolean), ...all].slice(0, most + always.length).map(r => ({ ...take(r), n: r.f.magic && !r.f.once ? 1 : 0 }));
}

/** Set up a shop, or the things to be found in a bubble (shop = false): search the library, set prices and how many. */
export async function editItems(S, id, shop = true) {
  const b = S.by.get(id), was = shop ? b.d.shop : null, list = structuredClone((shop ? was?.stock : b.d.loot) || []);
  const got = await ask(shop ? (was ? 'Change this shop' : `A shop in ${b.d.name}`) : `Items in ${b.d.name}`, `${shop ? `<div class="row2"><label>Name <input name="name" maxlength="80" value="${esc(was?.name || '')}" placeholder="${esc(b.d.name)}"></label><label>Fill it for me <select name="fill"><option value="">Choose a kind of shop…</option>${Object.entries(FILL).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label></div>` : ''}
    <div class="fg-list it-list"></div>${pickHtml(shop ? 'Add to the shop' : 'Add items', !S.book.demo)}
    ${shop ? `<label>Notes <textarea name="note" rows="3" maxlength="2000" placeholder="Who runs it, what they whisper about">${esc(was?.note || '')}</textarea></label><label class="tick"><input type="checkbox" name="open" ${was?.open ? 'checked' : ''}> Players who can see this bubble can see what’s for sale</label>` : ''}`, {
    wide: true, yes: shop ? 'Save the shop' : 'Save', more: was ? '<button class="btn danger" value="cut" formnovalidate>Delete the shop</button>' : '',
    ready: form => {
      const box = form.querySelector('.it-list'), draw = () => { box.innerHTML = list.map((x, i) => `<div class="fg-row" data-i="${i}"><span class="fg-who">${x.own ? `<input data-f="name" maxlength="120" value="${esc(x.name)}" aria-label="Name">` : `<button type="button" class="linklike" data-look>${esc(x.name)}</button>`}<small>${esc([x.kind, x.rarity].filter(Boolean).join(', '))}</small></span>${shop ? `<label>GP <input type="number" data-f="gp" min="0" max="9999999" step="any" value="${x.gp || ''}"></label><label title="Empty means there are plenty">Left <input type="number" data-f="n" min="0" max="9999" value="${x.n || ''}" placeholder="many"></label><label class="tick" title="Players don’t see it in the list"><input type="checkbox" data-f="hid" ${x.hid ? 'checked' : ''}> Hidden</label>` : `<label>How many <input type="number" data-f="n" min="1" max="9999" value="${x.n || 1}"></label>`}<button type="button" data-cut aria-label="Take ${esc(x.name)} out" title="Take it out">${icon('bin')}</button></div>`).join('') || `<p class="hint">${shop ? 'Nothing for sale yet. Fill it with one of the lists above, or search below.' : 'Nothing here yet.'}</p>`; };
      const add = x => { const had = !x.own && list.find(o => plain(o.name) === plain(x.name)); if (had) { if (had.n) had.n++; } else list.push({ ...x, n: shop ? (x.n ?? (x.rarity ? 1 : 0)) : 1 }); };
      draw(); pickReady(S.DB, form, x => { add(x); draw(); const el = box.lastElementChild; el?.scrollIntoView({ block: 'nearest' }); if (x.own) { const i = el.querySelector('[data-f=name]'); i.focus(); i.select(); } }, { camp: S.camp || 'main' });
      form.addEventListener('input', e => { const f = e.target.dataset?.f, x = list[e.target.closest('.fg-row')?.dataset.i]; if (!f || !x) return; x[f] = f === 'name' ? e.target.value : f === 'hid' ? e.target.checked : Math.max(0, Number(e.target.value) || 0); });
      form.addEventListener('change', async e => { if (e.target.name !== 'fill' || !e.target.value) return; const k = e.target.value; e.target.value = ''; for (const x of fillFrom(await library(S.DB), k)) if (!list.some(o => plain(o.name) === plain(x.name))) add(x); draw(); });
      form.addEventListener('click', e => { const t = e.target.closest('button'), i = t?.closest('.fg-row')?.dataset.i; if (i === undefined) return; if ('cut' in t.dataset) { list.splice(i, 1); draw(); } if ('look' in t.dataset) showItem(S.DB, list[i]); });
    },
  });
  if (!got) return; const keep = list.filter(x => x.name.trim()).map(({ own, ...x }) => x); if (!shop) return S.put({ id, d: { loot: keep } });
  S.put({ id, d: { shop: got.button === 'cut' ? null : { name: String(got.get('name')).trim(), note: String(got.get('note')).trim(), open: !!got.get('open'), stock: keep } } });
}

const SHAPE = /\b(ring|cloak|boots|gloves|gauntlets|bracers|amulet|necklace|periapt|medallion|brooch|belt|helm|hat|circlet|crown|goggles|eyes|robe|staff|wand|rod|orb|stone|gem|figurine|horn|pipes|bag|cube|lantern|carpet|rug|broom|mirror|deck|tome|manual|book|scroll|potion|oil|dust|rope|chain|shield|armou?r|mail|dagger|mace|hammer|axe|bow|sword|blade|spear|trident|staff|instrument|tattoo|crystal|mask|coin|key)\b/i, AN = w => `${/^[aeiou]/i.test(w) ? 'An' : 'A'} ${w}`;
/** What someone sees who doesn't know the item: "An unidentified ring". */
export const looksLike = x => { const w = (SHAPE.exec(x.kind?.split('(')[1] || '') || SHAPE.exec(x.name) || SHAPE.exec(x.kind || ''))?.[1].toLowerCase() || 'thing', many = /^(boots|gloves|gauntlets|bracers|goggles|eyes|pipes)$/.test(w); return many ? `Unidentified ${w === 'eyes' ? 'lenses' : w}` : AN(`unidentified ${w}`); };
/** Its kind without giving anything away: a sword still works as a sword. */
const plainKind = (x, R) => { const b = bagPiece(R, { n: x.name.replace(/ ?\+\d.*/, ''), k: x.kind }); return b ? `${b.w ? 'weapon' : b.a.kind === 'shield' ? 'shield' : 'armor'} (${b.base.toLowerCase()})` : String(x.kind || '').split(/[(,]/)[0].trim(); };

/** Send something to one or more characters. Resolves with how many went out, or 0. x: { name, kind, rarity, gp, attune, d }. */
export async function sendItem(S, x, { from = '', left = 0, buy = false } = {}) {
  const L = await library(S.DB); if (!x.m) { const r = L.rows.find(o => o.e.o.made && plain(o.e.n) === plain(x.name)); if (r) x = { ...take(r), ...x, d: x.d || r.e.o.d, m: take(r).m }; }      // out of the party's treasure, which only keeps names
  const own = x.m?.id && madeOne(x.m.id), seat = S.me > 0 && S.dm, party = seat ? (tables().find(t => t.camp === (S.camp || 'main'))?.people || []).map(p => ({ owner: p.owner, ch: store.get(p.id) || { id: p.id, name: nameIn(p) } })) : S.party().filter(p => p.owner || S.me === 0), gold = ch => { if (!ch.level) return null;      // a player who runs the campaign doesn't see what the others have
 try { return L.R.resolve(ch).gp; } catch { return null; } };
  if (!party.length) { await ask(`Send ${x.name}`, '<p>Nobody in this campaign has a character yet. Players make theirs on the <a href="#/players">Players page</a>, and you can choose who plays here under <a href="#/story/campaigns">Campaigns</a>.</p>', { yes: '' }); return 0; }
  const f = await ask(`Send ${x.name}`, `<fieldset class="cp-who"><legend>To</legend>${party.map(({ ch, owner }, i) => { const g = gold(ch); return `<label class="tick"><input type="checkbox" name="to" value="${i}" ${party.length === 1 ? 'checked' : ''}> <span><b>${esc(ch.name || 'No name yet')}</b> <small>${esc([ch.level && `level ${ch.level}`, ch.level && S.whose(owner), g !== null && `has ${coins(g)}`].filter(Boolean).join(', '))}</small></span></label>`; }).join('')}</fieldset>
    <div class="row2"><label>How many each <input name="n" type="number" min="1" max="${left || 999}" value="1"></label><label>They pay, in GP each <input name="paid" type="number" min="0" step="any" value="${buy ? x.gp || 0 : 0}"></label></div><label>A word with it <input name="note" maxlength="300" placeholder="The clasp is cold, even by the fire"></label>
    ${x.rarity || x.d || x.m ? `<div class="un"><label class="tick"><input type="checkbox" name="un"> They don’t know what it is yet</label><div hidden><label>What they see it’s called <input name="seen" maxlength="120" value="${esc(own?.seen || looksLike(x))}"></label><label>What it looks like <textarea name="look" rows="3" maxlength="1500" placeholder="A thin silver ring with a worn rune on the inside">${esc(own?.look || '')}</textarea></label>${x.m?.pic ? '<label class="tick"><input type="checkbox" name="pic"> Show them its picture already</label>' : ''}<p class="hint">Its real name and powers stay with you. Tell them from ${seat ? 'your inbox' : 'their inventory or your party page'}, and it changes on their side.</p></div></div>` : ''}
    <label class="tick"><input type="checkbox" name="priv"> Keep it secret from the rest of the party</label><p class="hint">It goes to their inventory, and the price comes off their gold.</p><p class="it-poor" role="status"></p>`, { yes: 'Send it', ready: form => {
    const check = () => { const cost = (Number(form.elements.paid.value) || 0) * (Number(form.elements.n.value) || 1), poor = cost ? [...form.querySelectorAll('[name=to]:checked')].map(o => party[o.value].ch).filter(ch => { const g = gold(ch); return g !== null && g < cost; }) : []; form.querySelector('.it-poor').textContent = poor.length ? `${poor.map(ch => ch.name || 'No name yet').join(' and ')} can’t afford ${coins(cost)}. You can still send it, or change the price.` : ''; };
    form.addEventListener('input', check); check(); form.elements.un?.addEventListener('change', e => { form.querySelector('.un > div').hidden = !e.target.checked; }); form.addEventListener('submit', e => { if (!form.querySelector('[name=to]:checked')) { e.preventDefault(); say('Tick who gets it.'); } });
  } });
  if (!f) return 0; const n = Math.max(1, Math.min(999, Math.round(Number(f.get('n')) || 1))), paid = cp(Math.max(0, Number(f.get('paid')) || 0)) * n / 100, to = f.getAll('to').map(i => party[i]); if (left && n * to.length > left) { say(`There ${left === 1 ? 'is only 1' : `are only ${left}`} left.`); return 0; }
  const un = f.get('un'), real = { name: x.name, kind: x.kind || '', rarity: x.rarity || '', attune: x.attune || false, gp: x.gp || 0, d: x.d || '', ...(x.m ? { m: x.m } : {}) }, seen = String(f.get('seen') || '').trim() || looksLike(x), what = un ? { name: seen, kind: plainKind(x, L.R), rarity: '', attune: false, gp: 0, d: String(f.get('look') || '').trim(), un: true, real, ...(x.m?.wr || f.get('pic') ? { m: { ...(x.m.wr ? { wr: x.m.wr, sign: x.m.sign } : {}), ...(f.get('pic') ? { pic: x.m.pic } : {}) } } : {}) } : real;
  const sent = to.map(({ ch, owner }) => ({ id: newId(), kind: 'i', up: seat ? S.camp : '~', see: owner ? [owner] : 'none', d: { to: ch.id, ...what, n, from, paid, note: String(f.get('note')).trim(), ...(f.get('priv') ? { priv: true } : {}) } })); book.put(sent, { undo: false }); if (x.m?.wr) await settle(L.R);      // whoever knows the language can read it at once
  const pb = S.dm && S.partyBubble?.(); if (pb && !f.get('priv')) { const p = { gp: 0, items: [], log: [], ...pb.d.purse }; S.put({ id: pb.id, d: { purse: { ...p, log: [`${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${to.map(q => q.ch.name || 'No name yet').join(', ')} got ${n > 1 ? `${n} × ` : ''}${un ? seen : x.name}${paid ? ` for ${coins(paid)}` : ''}${from ? ` (${from})` : ''}`, ...p.log].slice(0, 100) } } }); }      // the party's log of who took what
  say(`Sent ${n > 1 ? `${n} × ` : ''}${x.name} to ${to.map(p => p.ch.name || 'No name yet').join(', ')}${un ? `, who see${to.length === 1 ? 's' : ''} “${seen}”` : ''}.`); return n * to.length;
}

/** The items part of the page beside a board: things to find, and the shop. */
export function itemsBox(S, b, can) {
  const loot = can && b.d.loot || [], shop = b.d.shop, dm = can && S.dm, art = x => ({ n: x.name, kind: x.kind, rarity: x.rarity }), line = x => esc([x.kind, x.rarity].filter(Boolean).join(', '));
  const found = loot.length || dm ? `<section class="loot"><h3>Items here${dm ? ' <button type="button" class="linklike" data-items="loot">Add or change</button>' : ''}</h3>${loot.length ? `<ul>${loot.map((x, i) => `<li class="${x.got ? 'done' : ''}"><label class="tick"><input type="checkbox" data-got="${i}" ${x.got ? 'checked' : ''} title="They found it" aria-label="They found ${esc(x.name)}"></label><span>${itemArt(art(x))}<b>${x.n > 1 ? `${x.n} × ` : ''}<button type="button" class="linklike" data-item="loot:${i}">${esc(x.name)}</button></b> <small>${line(x)}</small>${x.how ? `<br>${esc(x.how)}` : ''}${dm ? `<br><button type="button" class="btn small" data-send="loot:${i}">${icon('out')} Send to a player</button>` : ''}</span></li>`).join('')}</ul>` : '<p class="hint">Nothing to find here yet.</p>'}</section>` : '';
  if (!shop) return found + (dm ? '<section class="shop"><h3>Shop <button type="button" class="linklike" data-items="shop">Set one up</button></h3></section>' : '');
  return `${found}<section class="shop"><h3>${esc(shop.name || 'Shop')}${dm ? ' <button type="button" class="linklike" data-items="shop">Change</button>' : ''}</h3>${dm ? `<p class="hint">${shop.open ? 'Players who can see this bubble see what’s for sale.' : 'Only you see it.'}</p>` : ''}${shop.note && dm ? `<p>${esc(shop.note)}</p>` : ''}<ul>${shop.stock.map((x, i) => `<li class="${x.out ? 'done' : ''}"><span>${itemArt(art(x))}<button type="button" class="linklike" data-item="shop:${i}">${esc(x.name)}</button> <small>${[line(x), x.out ? 'sold out' : x.n ? `${x.n} left` : '', x.hid && 'hidden'].filter(Boolean).join(' · ')}</small></span><b>${x.gp ? coins(x.gp) : ''}</b>${dm && !x.out ? `<button type="button" class="btn small" data-send="shop:${i}" title="Send it to a player">${icon('out')} Send</button>` : ''}${!S.dm && !S.book.demo && !x.out ? `<button type="button" class="btn small" data-buy="${i}" title="The DM hears it, and sells it to you">Ask to buy</button>` : ''}</li>`).join('') || '<li class="hint">Nothing for sale.</li>'}</ul></section>`;
}
/** Clicks in that part. True if it was one of them. */
export function itemsClick(S, id, d) {
  const b = S.by.get(id), at = v => { const [k, i] = v.split(':'); return [k, Number(i), (k === 'loot' ? b.d.loot : b.d.shop.stock)[i]]; };
  if (d.items) { editItems(S, id, d.items === 'shop'); return true; }
  if (d.item) { const x = at(d.item)[2]; showItem(S.DB, x, x.how ? `<p class="hint">${esc(x.how)}</p>` : ''); return true; }
  if (d.buy) { const x = b.d.shop?.stock[Number(d.buy)]; if (x) import('./trade.js').then(T => T.askFor(S.DB, { name: x.name, shop: { id, name: b.d.shop.name || b.d.name, x } })); return true; }
  if (!d.send) return false; const [k, i, x] = at(d.send), shop = k === 'shop';
  (async () => {
    const L = await library(S.DB), r = (x.m?.id && L.rows.find(o => o.e.o.made === x.m.id)) || L.find(x.name), made = r?.e.o.made, n = await sendItem(S, { ...(r ? take(r) : {}), ...x, ...(made ? take(r) : {}), d: made ? r.e.o.d : r && !r.e.o.dm ? '' : x.d || r?.e.o.d || '', gp: shop ? x.gp : x.gp || (r ? worth(r) : 0) }, { from: (shop && b.d.shop.name) || b.d.name, left: shop ? x.n : 0, buy: shop }); if (!n) return; const now = S.by.get(id); if (!now) return;
    if (!shop) { const loot = structuredClone(now.d.loot); if (loot[i]) loot[i].got = true; S.put({ id, d: { loot } }); } else if (x.n) { const s = structuredClone(now.d.shop); if (s.stock[i]) { s.stock[i].n = Math.max(0, x.n - n); if (!s.stock[i].n) s.stock[i].out = true; } S.put({ id, d: { shop: s } }); }
  })();
  return true;
}
