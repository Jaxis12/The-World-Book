// A character's inventory (#/players/c/<id>/bag), and taking in what the DM sends (shops.js).
// Something sent travels as an item of its own (kind i). The player's side puts it in the character, so two people never change the same character at once.
import { esc } from '../../../js/shared/text.js';
import { ask, say, icon, styles } from '../../../js/shared/ui.js';
import { cloud } from '../../../js/shared/cloud.js';
import { book, newId } from '../../../js/shared/saved.js';
import { store, bookRules, playing } from './players.js';
import { STATES, DAMAGE_TYPES, BELT, asks } from '../items/itemfx.js';
import { linkTerms } from '../rules/look.js';
import { GROUPS, RARITY, itemFacts } from '../items/itemfacts.js';
import { md } from './builder.js';
import { library, pickHtml, pickReady, coins } from '../items/shops.js';
export { purseHtml, purseClick } from '../items/purse.js';      // the party's treasure, for the Party page

const cmp = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare, sent = () => book.all('i').filter(p => p.owner === 0);
/** A piece for the inventory, from something sent or picked. */
const facts = (id, d) => ({ id, n: d.name, q: d.n || 1, ...(d.kind ? { k: d.kind } : {}), ...(d.rarity ? { r: d.rarity } : {}), ...(d.attune ? { at: d.attune } : {}), ...(d.gp ? { gp: d.gp } : {}), ...(d.d ? { d: d.d } : {}), ...(d.from ? { from: d.from } : {}), ...(d.note ? { note: d.note } : {}), ...(d.priv ? { priv: true } : {}) });

/** The same for a parcel: what it really is once the DM has said so, and until then only what it looks like. */
const piece = (id, d) => (d.real && d.known ? facts(id, { ...d.real, n: d.n, from: d.from, note: d.note, priv: d.priv }) : { ...facts(id, d), ...(d.un || d.real ? { un: true } : {}) });
/** The DM says what an unidentified thing is. The player's side puts the real one in its place. id: the parcel, which has the same id as the thing. */
export function reveal(id) { const p = book.get(id); if (!p?.d.real) return; book.put([{ id, d: { known: true } }], { undo: false }); say(`${p.d.name} turns out to be ${p.d.real.name}.`, 'Undo', () => { if (book.get(id)) book.put([{ id, d: { known: false } }], { undo: false }); }); setTimeout(takeIn, 6000); }
/** What an unidentified thing really is, for the DM. */
export const truth = id => { const p = book.get(id); return p?.owner === 0 && p.d.real ? { ...p.d.real, known: p.d.known } : null; };

let busy = false;
/** Puts what was sent into the characters of the person signed in. The DM's side then clears what has arrived. */
export async function takeIn() {
  const who = cloud.who(); if (busy || !who || who.off || !book.loading || !sent().length) return; busy = true;
  try {
    const dm = who.me.role === 'dm', waiting = () => sent().filter(p => { const it = cloud.get(p.d.to); return it && (dm ? !it.owner : true) && !it.data.character.got?.some(g => g[0] === p.id); }), shown = () => sent().filter(p => { const it = cloud.get(p.d.to); return p.d.real && p.d.known && it && (dm ? !it.owner : true) && it.data.character.bag?.some(x => x.id === p.id && x.un); });
    if (waiting().length || shown().length) {
      await cloud.fresh(0); await bookRules(() => {}); const news = [];
      for (const p of waiting()) { const ch = store.get(p.d.to); if (!ch) continue; if (p.d.coins) { ch.coins = Math.round(((ch.coins || 0) + p.d.coins) * 100) / 100; ch.got = [...(ch.got || []), [p.id, 0]]; if (store.put(ch)) news.push(`${ch.name || 'Your character'} got ${coins(p.d.coins)}`); continue; }      // their share of the party's coins
        ch.bag = [...(ch.bag || []), piece(p.id, p.d)]; ch.got = [...(ch.got || []), [p.id, p.d.paid || 0]]; if (store.put(ch)) news.push(`${ch.name || 'Your character'} got ${p.d.n > 1 ? `${p.d.n} × ` : ''}${p.d.name}${p.d.paid ? ` for ${coins(p.d.paid)}` : ''}`); }
      for (const p of shown()) { const ch = store.get(p.d.to), i = ch?.bag?.findIndex(x => x.id === p.id && x.un) ?? -1; if (i < 0) continue; const { n, q, note, use, priv } = ch.bag[i]; ch.bag[i] = { ...piece(p.id, p.d), q, ...(priv ? { priv } : {}), ...(note ? { note } : {}), ...(typeof use === 'boolean' ? { use } : {}) }; if (store.put(ch)) news.push(`${n} turns out to be ${p.d.real.name}`); }
      if (news.length) { if (!dm) say(`${news.slice(0, 3).join('. ')}${news.length > 3 ? `, and ${news.length - 3} more` : ''}.`); window.dispatchEvent(new Event('bag')); }
    }
    if (dm) { const done = sent().filter(p => { const c = cloud.get(p.d.to)?.data.character; return c?.got?.some(g => g[0] === p.id) && !(p.d.real && c.bag?.some(x => x.id === p.id && x.un)); }); if (done.length) { book.remove(done.map(p => p.id), { undo: false }); window.dispatchEvent(new Event('bag')); } }
  } catch { /* the next time */ } finally { busy = false; }
}
book.listen(() => { setTimeout(takeIn, 50); });
if (typeof window !== 'undefined') setInterval(() => { const w = cloud.who(); if (w && !w.off && book.loading && document.visibilityState === 'visible') { book.fresh(40000).then(takeIn); if (w.me.role === 'dm' && sent().length) cloud.fresh(30000).then(takeIn); } }, 20000);

const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, VIEW = { q: '', kind: '', sort: 'kind' };
export async function bagPage({ R, ch, view, setTitle, DB }) {
  const at = location.hash; let L; try { [L] = await Promise.all([library(DB), styles()]); } catch (e) { view.innerHTML = `<p class="error">Couldn’t load the items: ${esc(e.message)}</p>`; return; } if (location.hash !== at) return; const latest = store.get(ch.id); if (latest) for (const k of ['bag', 'got', 'coins']) if (latest[k] !== undefined) ch[k] = latest[k];      // something may have arrived while the items loaded
  setTitle(`${ch.name || 'Character'}: inventory`); const dm = cloud.who()?.me.role === 'dm', owner = cloud.get(ch.id)?.owner || 0;
  view.innerHTML = `<section class="page players bag"><nav class="crumbs"><a href="#/players">Players</a> › <a href="#/players/c/${ch.id}">${esc(ch.name || 'No name yet')}</a> › Inventory</nav><h1>Inventory</h1><div class="bag-top"></div>
    <p><button type="button" class="btn primary" data-do="add">${icon('plus')} Add an item</button> <button type="button" class="btn" data-do="gold">Change the gold</button> <a class="btn" href="#/players/c/${ch.id}">Character sheet</a></p>
    <form class="filters" autocomplete="off"><input type="search" name="q" placeholder="Search the inventory…" aria-label="Search" value="${esc(VIEW.q)}"><select name="kind" aria-label="Kind"></select><select name="sort" aria-label="Sort">${[['kind', 'By kind'], ['new', 'Newest first'], ['name', 'A to Z'], ['rarity', 'By rarity'], ['worth', 'Most valuable first']].map(([v, n]) => `<option value="${v}" ${VIEW.sort === v ? 'selected' : ''}>${n}</option>`).join('')}</select></form><div class="bag-list"></div></section>`;
  const root = view.firstElementChild, $ = s => root.querySelector(s), form = $('form'), open = new Set(); let rows = [];
  const save = () => { store.put(ch); draw(); }, info = x => L.find(x.n);
  function gather() {
    const s = R.resolve(playing(ch)), kit = new Map(s.items.map(i => [i.n, i.q])), own = (ch.bag || []).map((x, i) => ({ x, i, id: x.id })); for (const { x } of own) kit.delete(null);
    rows = [...own, ...[...kit].map(([n, q]) => ({ kit: true, id: `kit ${n}`, x: { n, q } }))]; for (const r of rows) { const e = info(r.x); r.e = e; r.f = itemFacts(e ? e.e.o : { n: r.x.n, rarity: r.x.r, kind: r.x.k, d: r.x.d, attune: r.x.at, magic: !!r.x.r }); r.gp = r.x.gp || r.f.gp || 0; r.rar = r.f.magic ? r.x.r || e?.e.o.rarity || '' : ''; r.at = !r.x.un && (r.x.at || (e?.e.o.attune ?? false)); r.g = r.kit ? null : R.gives(r.x); r.base = r.g?.base; r.real = dm && r.x.un ? truth(r.x.id) : null; r.pickBase = !r.kit && !r.x.un && ['weapon', 'armour', 'shield'].includes(r.f.group) && r.f.magic && (r.x.base || !r.base); } return s;
  }
  const card = r => { const x = r.x, tags = [r.rar, r.gp && coins(r.gp), r.kit ? 'starting gear or bought' : x.from && `from ${x.from}`].filter(Boolean).join(' · '), wear = r.base && (r.base.a ? ['Wear it', 'Worn'] : ['Hold it', 'In hand']), used = r.base && (x.use ?? !!r.base.w);
    return `<details class="srow bag-row" data-id="${esc(r.id)}" ${open.has(r.id) ? 'open' : ''}><summary><span class="cname">${x.q > 1 ? `${x.q} × ` : ''}${esc(x.n)}</span><span class="slv">${[used && wear[1], x.on && 'Attuned', x.un && 'Unidentified', x.priv && 'Secret'].filter(Boolean).join(', ')}</span><span class="cmeta">${esc(tags)}</span>${r.real ? `<span class="cmeta fx-now">Really: ${esc(r.real.name)}</span>` : r.g?.on && r.g.says.length ? `<span class="cmeta fx-now">${esc(r.g.says.join(' · '))}</span>` : ''}</summary></details>`; };
  const pickOne = (k, now, label, opts) => `<label>${label} <select data-do="${k}"><option value="">Choose…</option>${opts.map(([v, n]) => `<option value="${esc(v)}" ${String(now || '') === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  /** What it does to the sheet, what's still to choose, and its charges. */
  function works(r) {
    const x = r.x, g = r.g, d = x.d || g.text?.d || '', o = []; if (x.un) return r.real ? `<div class="fx"><p><b>Really: ${esc(r.real.name)}</b> <small>${esc([r.real.kind, r.real.rarity].filter(Boolean).join(', '))}</small></p>${r.real.known ? '<p class="hint">Told. It changes for the player when they next open the book.</p>' : `<p><button type="button" class="btn small" data-do="reveal">${icon('eye')} Tell them what it is</button></p>`}</div>` : '<p class="fx">You don’t know yet what this does. Your DM tells you once you find out.</p>';
    const need = r.kit ? '' : asks(x, g.fx, d), kinds = r.f.group === 'weapon' ? i => i.w : r.f.group === 'shield' ? i => i.a?.kind === 'shield' : i => i.a && i.a.kind !== 'shield';
    if (r.pickBase) o.push(pickOne('base', x.base, r.f.group === 'weapon' ? 'Which weapon is it?' : 'Which armour is it?', R.gear.filter(kinds).map(i => [i.n, i.n]))); if (need === 'type') o.push(pickOne('pick', x.pick, 'Against', DAMAGE_TYPES.map(t => [t, t]))); if (need === 'STR') o.push(pickOne('pick', x.pick, 'Which giant’s strength?', BELT)); if (need === 'plus') o.push(pickOne('pick', x.pick, 'How strong?', [['1', '+1'], ['2', '+2'], ['3', '+3']])); if (need === 'state') o.push(pickOne('pick', x.pick || 'Dormant', 'How awake is it?', STATES.map(t => [t, t])));
    const says = g.says.length ? `<p>${g.on ? `<b>${dm ? 'On the sheet' : 'On your sheet'}:</b> ${esc(g.says.join(', '))}.` : `<b>Would give:</b> ${esc(g.says.join(', '))}, ${esc(g.why)}.`}${g.on && r.base ? ' The attack or Armour Class on the sheet has it in it.' : ''}</p>` : '', left = g.charges ? `<p><b>${g.charges.max} charges</b>${g.charges.back ? `, ${g.charges.back === 'all' ? 'all' : g.charges.back} back at ${g.charges.when || 'dawn'}` : ', which don’t come back'}. Count them on the <a href="#/players/c/${ch.id}">character sheet</a>${g.attune && !x.on ? ' once it’s attuned' : ''}. <button type="button" class="linklike" data-do="charges">Change</button></p>` : '';
    return says || left || o.length ? `<div class="fx">${says}${o.length ? `<p class="row">${o.join(' ')}</p>` : ''}${left}</div>` : '';
  }
  function fill(d) {
    const r = rows.find(o => o.id === d.dataset.id), x = r.x, used = r.base && (x.use ?? !!r.base.w), text = x.d ? md(x.d) : r.e ? r.e.e.body() : '<p class="hint">Nothing is written about this one.</p>';
    d.insertAdjacentHTML('beforeend', `<div class="sbody">${r.kit ? '' : works(r)}<div class="it-body">${text}</div>${x.note ? `<p class="pre"><i>${esc(x.note)}</i></p>` : ''}${r.kit ? `<p class="hint">Change starting gear and what you bought in <a href="#/players/c/${ch.id}/gear">the gear step</a>.</p>` : `<p class="bag-do"><span class="fg-count"><button type="button" data-do="less" aria-label="One less">${icon('minus')}</button><b>${x.q}</b><button type="button" data-do="more" aria-label="One more">${icon('plus')}</button></span>${r.base ? `<label class="tick"><input type="checkbox" data-do="use" ${used ? 'checked' : ''}> ${r.base.a ? 'Wearing it' : 'In hand'}</label>` : ''}${!r.base && !x.un && r.g.says.length ? `<label class="tick"><input type="checkbox" data-do="use" ${r.g.fx.study ? (x.use === true ? 'checked' : '') : x.use === false ? '' : 'checked'}> ${r.g.fx.study ? 'Studied it' : 'Worn or in use'}</label>` : ''}${r.at ? `<label class="tick"><input type="checkbox" data-do="on" ${x.on ? 'checked' : ''}> Attuned</label>` : ''}<label class="tick" title="The others in the party can look up what you carry, but not this"><input type="checkbox" data-do="priv" ${x.priv ? 'checked' : ''}> Secret from the party</label><button type="button" class="linklike" data-do="note">${x.note ? 'Change the note' : 'Add a note'}</button>${!r.g.charges && !x.un && !r.base?.a && (x.d || ['wand', 'staff', 'rod'].includes(r.f.group)) ? '<button type="button" class="linklike" data-do="charges">Give it charges</button>' : ''}<button type="button" class="linklike danger" data-do="cut">Take it out</button></p>`}</div>`); linkTerms(d.querySelector('.it-body'), L.R, L.O, x.n);
  }
  function draw() {
    const s = gather(), on = rows.filter(r => r.x.on).length, coming = sent().filter(p => p.d.to === ch.id && !ch.got?.some(g => g[0] === p.id)), kinds = [...new Set(rows.map(r => r.f.group))], K = Object.keys(GROUPS);
    $('.bag-top').innerHTML = `<p class="bag-sum"><b>${coins(s.gp)}</b> <span>${count(rows.reduce((n, r) => n + r.x.q, 0), 'thing')}</span> <span class="${on > 3 ? 'warn' : ''}">${on} of 3 attuned${on > 3 ? ', more than most characters can have' : ''}</span></p>${dm && coming.length ? `<div class="card"><p><b>On its way.</b> ${esc(ch.name || 'They')} gets this when ${esc(cloud.who().players.find(p => p.id === owner)?.name || 'the player')} next opens the book.</p><ul>${coming.map(p => `<li>${p.d.n > 1 ? `${p.d.n} × ` : ''}${esc(p.d.name)} <button type="button" class="linklike" data-back="${p.id}">Take it back</button></li>`).join('')}</ul></div>` : ''}`;
    if (VIEW.kind && !kinds.includes(VIEW.kind)) VIEW.kind = ''; form.kind.innerHTML = `<option value="">Every kind</option>${kinds.sort((a, b) => K.indexOf(a) - K.indexOf(b)).map(k => `<option value="${k}" ${VIEW.kind === k ? 'selected' : ''}>${GROUPS[k]}</option>`).join('')}`;
    const words = VIEW.q.toLowerCase().split(/\s+/).filter(Boolean), list = rows.filter(r => (!VIEW.kind || r.f.group === VIEW.kind) && words.every(w => `${r.x.n} ${r.x.k || ''} ${r.rar} ${r.x.note || ''} ${r.x.from || ''} ${GROUPS[r.f.group]} ${r.x.d || r.e?.e.t || ''}`.toLowerCase().includes(w)));
    const nm = (a, b) => cmp(a.x.n, b.x.n), rank = r => RARITY.indexOf(r.f.rarity[0]); if (VIEW.sort === 'name') list.sort(nm); if (VIEW.sort === 'rarity') list.sort((a, b) => rank(b) - rank(a) || nm(a, b)); if (VIEW.sort === 'worth') list.sort((a, b) => b.gp - a.gp || nm(a, b)); if (VIEW.sort === 'new') list.sort((a, b) => (b.i ?? -1) - (a.i ?? -1));
    if (VIEW.sort === 'kind') { list.sort((a, b) => K.indexOf(a.f.group) - K.indexOf(b.f.group) || nm(a, b)); let g = ''; $('.bag-list').innerHTML = list.map(r => `${r.f.group !== g ? `${g ? '</div>' : ''}<h2>${GROUPS[(g = r.f.group)]}</h2><div class="bag-grid">` : ''}${card(r)}`).join('') + (g ? '</div>' : ''); } else $('.bag-list').innerHTML = `<div class="bag-grid">${list.map(card).join('')}</div>`;
    if (!list.length) $('.bag-list').innerHTML = `<p class="note">${rows.length ? 'Nothing matches that.' : 'Nothing in here yet.'}</p>`; for (const d of root.querySelectorAll('.bag-row[open]')) fill(d);
  }
  root.addEventListener('toggle', e => { const d = e.target; if (!d.matches?.('.bag-row')) return; if (d.open) { open.add(d.dataset.id); if (!d.querySelector('.sbody')) fill(d); } else open.delete(d.dataset.id); }, true);
  form.addEventListener('submit', e => e.preventDefault()); form.addEventListener('input', () => { VIEW.q = form.q.value; VIEW.kind = form.kind.value; VIEW.sort = form.sort.value; draw(); });
  root.addEventListener('change', e => { const k = e.target.dataset.do, r = rows.find(o => o.id === e.target.closest('.bag-row')?.dataset.id); if (!r || r.kit) return; if (k === 'use') r.x.use = e.target.checked; else if (k === 'priv') { if (e.target.checked) r.x.priv = true; else delete r.x.priv; } else if (k === 'on') { if (e.target.checked) r.x.on = true; else delete r.x.on; } else if (k === 'pick' || k === 'base') { if (e.target.value) r.x[k] = e.target.value; else delete r.x[k]; } else return; save(); });
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.back) { book.remove([b.dataset.back], { undo: false }); return draw(); } const k = b.dataset.do, r = rows.find(o => o.id === b.closest('.bag-row')?.dataset.id);
    if (k === 'add') {
      let last = null; const f = await ask('Add an item', `<div class="it-list"><p class="hint">Search for it and press it.</p></div><div class="row2" hidden><label>How many <input name="n" type="number" min="1" max="999" value="1"></label><label>Pay, in GP each <input name="paid" type="number" min="0" step="any" value="0"></label></div><label class="own" hidden>What it’s called <input name="name" maxlength="120"></label><label class="own" hidden>What it is and does <textarea name="d" rows="4" maxlength="3000"></textarea></label>${pickHtml('Find it')}`, { wide: true, yes: 'Add it', ready: form => pickReady(DB, form, x => { last = x; form.querySelector('.it-list').innerHTML = x.own ? '' : `<p><b>${esc(x.name)}</b> <small>${esc([x.kind, x.rarity, x.gp && `worth ${coins(x.gp)}`].filter(Boolean).join(', '))}</small></p>`; form.querySelector('.row2').hidden = false; for (const o of form.querySelectorAll('.own')) o.hidden = !x.own; if (x.own) form.elements.name.focus(); }) });
      if (!f || !last) return; const n = Math.max(1, Math.round(Number(f.get('n')) || 1)), id = newId(), d = { ...last, n, ...(last.own ? { name: String(f.get('name')).trim(), d: String(f.get('d')).trim(), kind: '' } : {}) }; if (!d.name) return; ch.bag = [...(ch.bag || []), piece(id, d)]; const paid = Math.max(0, Number(f.get('paid')) || 0) * n; if (paid) ch.coins = Math.round(((ch.coins || 0) - paid) * 100) / 100; open.clear(); save(); say(`Added ${d.name}.`); return;
    }
    if (k === 'gold') { const now = R.resolve(ch).gp, f = await ask('Change the gold', `<p>There’s ${coins(now)} now.</p><label>Add or take away, in GP <input name="by" type="number" step="any" placeholder="25 or -10" autofocus></label><p class="hint">1 GP is 10 silver or 100 copper, so 5 silver is 0.5.</p>`); const by = Number(f?.get('by')); if (by) { ch.coins = Math.round(((ch.coins || 0) + by) * 100) / 100; save(); } return; }
    if (!r || r.kit) return; const list = ch.bag, i = list.indexOf(r.x);
    if (k === 'reveal') { reveal(r.x.id); return draw(); }
    if (k === 'charges') { const f = await ask(`Charges of ${r.x.n}`, `<label>How many it holds when full <input type="number" name="n" min="0" max="200" value="${r.g.charges?.max || ''}" autofocus></label><p class="hint">0 goes back to what its text says.</p>`); if (!f) return; const n = Math.round(Number(f.get('n'))) || 0; if (n > 0) r.x.ch = Math.min(200, n); else delete r.x.ch; return save(); }
    if (k === 'less') { if (r.x.q > 1) { r.x.q--; return save(); } } if (k === 'more') { r.x.q++; return save(); }
    if (k === 'note') { const f = await ask(r.x.n, `<label>Note <textarea name="note" rows="4" maxlength="1000" autofocus>${esc(r.x.note || '')}</textarea></label>`); if (!f) return; const t = String(f.get('note')).trim(); if (t) r.x.note = t; else delete r.x.note; return save(); }
    if (k === 'cut' || k === 'less') { list.splice(i, 1); save(); say(`${r.x.n} is out.`, 'Undo', () => { list.splice(i, 0, r.x); save(); }); }
  });
  /** Something arrived while the page is open. */
  const came = () => { if (!root.isConnected) return window.removeEventListener('bag', came); const now = store.get(ch.id); if (now) { ch.bag = now.bag; ch.got = now.got; if (now.coins !== undefined) ch.coins = now.coins; draw(); } }; window.addEventListener('bag', came);
  draw(); if (!busy && cloud.who()) book.fresh(5000).then(takeIn);
}
