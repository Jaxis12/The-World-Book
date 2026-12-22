// The campaigns page: the games that are being played, who's in each, and which character plays there.  #/story/campaigns
// Each campaign has its own bubble map, boards and journal. Players only ever hear about the ones they're in.
import { esc } from '../shared/text.js';
import { ask, say, icon } from '../shared/ui.js';
import { store, randomCode, showCode } from '../../worlds/dnd/characters/players.js';
import { cloud } from '../shared/cloud.js';
import { newId } from '../shared/saved.js';
import { templates, dmPack, fromTemplate } from './dm.js';
import { news } from './people.js';
import { printList, printListHtml } from './printlist.js';

const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, nameOf = c => c.name || 'The first campaign';

/** Ticks for the players. Only those with a code that works can be added. */
function people(S, who, all = false) {
  const list = S.players.filter(p => p.code || !('code' in p) || who?.includes(p.id)), off = S.players.length - list.length;
  return `<fieldset class="cp-who"><legend>Players in it</legend>${all ? `<label class="tick"><input type="checkbox" name="everyone" value="1" ${who ? '' : 'checked'}> Everyone with a code, new players too</label>` : ''}<div class="cp-some" ${all && !who ? 'hidden' : ''}>${list.map(p => `<label class="tick"><input type="checkbox" name="pl" value="${p.id}" ${!who || who.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('') || '<p class="hint">Nobody has a code yet. Give players theirs on the <a href="#/players">Players page</a>, then add them here.</p>'}</div>${off ? `<p class="hint">${many(off, 'player')} without a code can’t be added.</p>` : ''}
    <div class="cp-new"><label>Someone new <input name="newname" maxlength="40" placeholder="Name"></label><label>Their code <input name="newcode" maxlength="40" value="${randomCode()}" autocomplete="off"></label><button type="button" class="btn small" data-add>Add them</button></div><p class="cp-said" role="status"></p></fieldset>`;
}
/** The level everyone plays at. */
const levelBox = n => `<label>Campaign level <select name="lv"><option value="0">Not set: everyone picks their own</option>${Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}" ${n === i + 1 ? 'selected' : ''}>Level ${i + 1}</option>`).join('')}</select></label><p class="hint">Characters above this level play at this level. Lower is fine. Raise it when the party levels up.</p>`;
const levelIn = f => Number(f.get('lv')) || null;
/** Opens a pop-up with the players in it, where the DM can also make new ones. Resolves with { f, who, added }, or null. added: the new players, [{ id, name, code }]. */
async function askPeople(S, title, body, more) {
  const added = [];
  const make = async (name, code) => { const { id } = await cloud.savePlayer(0, name, code); S.players = cloud.who()?.players || S.players; const p = { id, name, code: showCode(code.replace(/[\s-]/g, '')) }; added.push(p); return p; };
  const f = await ask(title, body, { ...more, ready: x => {
    wire(x); const box = x.querySelector('.cp-new'), said = x.querySelector('.cp-said'), [name, code] = box.querySelectorAll('input'), b = box.querySelector('button');
    const add = async () => {
      if (!name.value.trim()) { said.textContent = 'Type their name first.'; return name.focus(); } b.disabled = true; said.textContent = 'Adding…';
      try {
        const p = await make(name.value.trim(), code.value), list = x.querySelector('.cp-some'); list.querySelector('.hint')?.remove();
        list.insertAdjacentHTML('beforeend', `<label class="tick"><input type="checkbox" name="pl" value="${p.id}" checked> <span>${esc(p.name)} <small>code ${esc(p.code)}</small></span></label>`); said.textContent = `${p.name} is a player now, with the code ${p.code}.`; name.value = ''; code.value = randomCode();
      } catch (e) { said.textContent = e.status === 0 ? 'No connection, so they couldn’t be added.' : e.message; } b.disabled = false; name.focus();
    };
    b.addEventListener('click', add); box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); add(); } });
  } });
  if (!f) { if (added.length) say(`${added.map(p => p.name).join(', ')} can sign in, but nothing else was changed.`); return null; }
  let who = picked(f); const late = String(f.get('newname') || '').trim();
  if (late) try { const p = await make(late, String(f.get('newcode'))); who?.push(p.id); } catch (e) { say(`${late} couldn’t be added: ${e.message}`); }      // typed, but "Add them" wasn't pressed
  return { f, who, added };
}
/** After making new players for campaign `id`: shows what to send them, and offers to keep them out of the first campaign when that's open to everyone. */
async function welcome(S, added, id) {
  if (!added.length) return; await new Promise(r => setTimeout(r, 400));      // the page is changing, which closes pop-ups
  const first = id && S.camps.find(c => !c.id && !c.who), them = added.length === 1 ? esc(added[0].name) : 'them', link = `${location.origin}${location.pathname.replace(/index\.html$/, '')}#/players`, text = p => `Hi ${p.name}! Your code for our D&D table is ${p.code}\nOpen ${link}\nType the code, press Go, and then press "Make a character".`;
  const f = await ask(added.length === 1 ? `Send this to ${added[0].name}` : 'Send these to your players', `${added.map((p, i) => `<label>${esc(p.name)} <textarea rows="4" readonly data-t="${i}">${esc(text(p))}</textarea></label><p><button type="button" class="btn small" data-copy="${i}">${icon('copy')} Copy</button></p>`).join('')}<p class="hint">You can always find the codes on the <a href="#/players">Players page</a>.</p>
    ${first ? `<label class="tick"><input type="checkbox" name="keep" value="1" checked> Keep ${them} out of ${esc(nameOf(first))}, which is open to everyone with a code</label>` : ''}`, { yes: 'Done', wide: true, ready: x => x.addEventListener('click', async e => {
    const b = e.target.closest('[data-copy]'); if (!b) return; const t = x.querySelector(`[data-t="${b.dataset.copy}"]`); try { await navigator.clipboard.writeText(t.value); b.lastChild.textContent = ' Copied'; } catch { t.select(); }
  }) });
  if (first && f?.get('keep')) { const k = S.book.all('k').find(x => x.owner === 0), fresh = new Set(added.map(p => p.id)); S.book.put({ id: k?.id || 'colours0', kind: 'k', see: 'all', d: { who: S.players.filter(p => !fresh.has(p.id)).map(p => p.id) } }, { undo: false }); }
}
const wire = f => f.addEventListener('change', e => { if (e.target.name === 'everyone') f.querySelector('.cp-some').hidden = e.target.checked; });
const picked = f => (f.get('everyone') ? null : f.getAll('pl').map(Number));

/** Makes an empty campaign. */
export async function newCampaign(S) {
  const got = await askPeople(S, 'A new campaign', `<label>Name <input name="name" maxlength="60" required placeholder="The Lanterns of Hollowmere" autofocus></label>${levelBox(0)}${people(S, [])}<p class="hint">It starts with an empty bubble map of its own. Players in it see what you show them there.</p>`, { yes: 'Make it' }), f = got?.f; if (!f || !String(f.get('name')).trim()) return false;
  const id = newId(); S.book.put({ id, kind: 'g', up: '', see: 'none', d: { name: String(f.get('name')).trim(), who: got.who, lv: levelIn(f), made: Date.now() } }); S.setCamp(id); welcome(S, got.added, id); return true;
}
/** Starts a ready-made one. */
export async function readyMade(S, slug, all) {
  const t = all.find(x => x.slug === slug), got = await askPeople(S, t.name, `<p>${esc(t.blurb)}</p><ul class="cp-facts"><li>Levels ${t.levels.join(' to ')}</li><li>${many(t.bubbles, 'bubble')} with ${many(t.fights, 'fight')}, ${many(t.maps, 'map')} and ${many(t.items, 'item')} placed</li><li>${esc(t.from)}</li></ul><label>Call it <input name="name" maxlength="60" required value="${esc(t.name)}"></label>${levelBox(Number(t.levels[0]) || 0)}${people(S, [])}<p class="hint">Everything in it is hidden until you show it. The first board says how to run it, and lists what to check in your own copy.</p>`, { yes: 'Set it up' }), f = got?.f; if (!f) return false;
  say('Setting it up…'); let C; try { C = await dmPack(`dm-camp-${slug}`); } catch { C = null; } if (!C) { say('Couldn’t get that campaign. Check your connection and try again.'); return false; }
  const { id, items } = fromTemplate(C, { name: String(f.get('name')).trim() || t.name, who: got.who || [] }); S.book.put(items, { undo: false }); if (levelIn(f)) S.book.put({ id, d: { lv: levelIn(f) } }, { undo: false }); S.setCamp(id); say(`${t.name} is ready.`); welcome(S, got.added, id); return true;
}

export function campsView(S, host, go) {
  let all = null, failed = false; const bubbles = id => [...S.where].filter(([k, w]) => w === id && S.all.get(k)?.kind === 'b').map(([k]) => S.all.get(k)), owner = ch => cloud.get(ch.id)?.owner ?? S.me;
  /** The characters that could play in a campaign: a player's own, or for the DM those of everyone in it. */
  const could = c => store.all().filter(ch => !ch.legend && (S.dm ? owner(ch) > 0 && (!c.who || c.who.includes(owner(ch))) : owner(ch) === S.me)), key = c => c.id || 'main';
  function card(c) {
    const b = bubbles(c.id), fights = b.flatMap(x => x.d.fights || []), in_ = S.party(c.id), here = c.id === S.camp, names = c.who ? c.who.map(id => S.players.find(p => p.id === id)?.name).filter(Boolean) : null, line = ch => `Level ${ch.level}${ch.cls ? ` ${ch.cls[0].toUpperCase()}${ch.cls.slice(1)}` : ''}`;
    return `<article class="card cp${here ? ' here' : ''}${c.over ? ' over' : ''}" data-c="${c.id}"><h2>${esc(nameOf(c))}${c.lv ? ` <small>level ${c.lv}</small>` : ''}${c.over ? ' <small>finished</small>' : ''}</h2>
      ${S.dm ? `<p>${names ? (names.length ? `<b>Players:</b> ${names.map(esc).join(', ')}` : 'No players yet') : 'Everyone with a code'}<br><span class="hint">${many(b.length, 'bubble')}${fights.length ? `, ${many(fights.length, 'fight')}, ${fights.filter(f => f.done).length} over` : ''}</span></p>` : ''}
      ${in_.length ? `<ul class="cp-chars">${in_.map(({ ch, owner: o }) => `<li><a href="#/players/c/${ch.id}">${esc(ch.name || 'No name yet')}</a> <span>${esc(line(ch))}${S.dm ? `, ${esc(S.whose(o))}` : ''}</span></li>`).join('')}</ul>` : `<p class="hint">${S.dm ? 'No characters yet.' : 'None of your characters play here yet.'}</p>`}
      <p class="cp-do"><button type="button" class="btn${here ? '' : ' primary'}" data-do="open">${icon('map')} Open the map</button> <button type="button" class="btn" data-do="notes">${icon('edit')} ${S.dm ? 'My notes' : 'Notes'}</button>${S.dm && fights.length ? ` <button type="button" class="btn" data-do="minis">${icon('list')} Minis to print</button>` : ''}${could(c).length ? ` <button type="button" class="btn" data-do="chars">Choose characters</button>` : ''}${S.dm ? ` <button type="button" class="btn" data-do="edit">Settings and players</button>${c.lv && c.lv < 20 && !c.over ? ` <button type="button" class="btn" data-do="up">Raise to level ${c.lv + 1}</button>` : ''} ${c.id ? `<button type="button" class="linklike" data-do="over">${c.over ? 'Not finished after all' : 'Mark as finished'}</button>` : ''} <button type="button" class="linklike" data-do="cut">Delete</button>` : ''}</p>${S.dm ? `<p class="cp-links"><a href="#/npcs/in/${c.id || 'first'}">${icon('people')} Its characters</a></p>${c.from ? `<p class="np-new" data-new="${c.id}" hidden></p>` : ''}` : ''}</article>`;
  }
  const setLevel = (c, n) => { const k = !c.id && S.book.all('k').find(x => x.owner === 0); S.book.put(c.id ? { id: c.id, d: { lv: n } } : { id: k?.id || 'colours0', kind: 'k', see: 'all', d: { lv: n } }); };
  let draw = () => {
    host.innerHTML = `<div class="cps"><p class="hint">${S.dm ? 'Each campaign has its own bubble map, boards, journal and players. Players only see the ones they’re in.' : 'You play in more than one campaign. Pick the one you want to look at.'}</p><div class="cp-list">${S.camps.filter(c => c.id || S.camps.length === 1 || S.dm || c.name || bubbles('').length).map(card).join('')}</div>
      ${S.dm ? `<p><button type="button" class="btn primary" data-do="new">${icon('plus')} New campaign</button></p><h2>Ready-made campaigns</h2>${all ? (all.length ? `<div class="cp-list">${all.map(t => `<article class="card cp ready"><h3>${esc(t.name)}</h3><p class="hint">Levels ${t.levels.join(' to ')} · ${many(t.bubbles, 'bubble')} · ${many(t.fights, 'fight')} · ${many(t.maps, 'map')}</p><p>${esc(t.blurb)}</p><p><button type="button" class="btn" data-ready="${esc(t.slug)}">Look and set up</button> <button type="button" class="btn" data-print="${esc(t.slug)}">${icon('list')} Minis to print</button></p></article>`).join('')}</div>` : '<p class="hint">There are none yet.</p>') : `<p class="hint">${failed ? 'Couldn’t get the list. Check your connection.' : 'Getting the list…'}</p>`}` : ''}</div>`;
  }
  const plainDraw = draw; draw = () => { plainDraw(); if (S.dm) for (const el of host.querySelectorAll('[data-new]')) { const c = S.camps.find(x => x.id === el.dataset.new); if (c) news(S, c, el, draw); } };
  const ready = () => templates().then(l => { all = l; failed = false; }, () => { failed = !all; }).then(() => host.isConnected && draw());
  draw(); if (S.dm) { ready(); cloud.fresh(3000).then(news_ => news_ && host.isConnected && ready()); }      // first what this browser knows, then what's new
  host.onclick = async e => {
    const b = e.target.closest('button'); if (!b || !host.querySelector('.cps')) return; const d = b.dataset, c = S.camps.find(x => x.id === b.closest('[data-c]')?.dataset.c);
    if (d.ready) { if (await readyMade(S, d.ready, all)) go(''); return; }
    if (d.print) { const t = all.find(x => x.slug === d.print); say('Counting the fights…'); let C; try { C = await dmPack(`dm-camp-${d.print}`); } catch { C = null; } if (!C) { say('Couldn’t get that campaign. Check your connection and try again.'); return; } await ask(`Minis for ${t?.name || C.name}`, printListHtml(t?.name || C.name, printList(C.bubbles, S.DB), S.DB), { yes: '', wide: true }); return; } if (d.do === 'new') { if (await newCampaign(S)) go(''); return; } if (!c) return;
    if (d.do === 'minis') { await ask(`Minis for ${nameOf(c)}`, printListHtml(nameOf(c), printList(bubbles(c.id).map(x => x.d), S.DB), S.DB), { yes: '', wide: true }); return; }
    if (d.do === 'open') { S.setCamp(c.id); go(''); } if (d.do === 'notes') { S.setCamp(c.id); location.hash = '#/mine/notes'; } if (d.do === 'over') S.book.put({ id: c.id, d: { over: !c.over } });
    if (d.do === 'up') { setLevel(c, c.lv + 1); say(`${nameOf(c)} is at level ${c.lv + 1} now. Your players can level up.`, 'Undo', () => S.undo()); }
    if (d.do === 'edit') {
      const got = await askPeople(S, 'Settings and players', `<label>Name <input name="name" maxlength="60" value="${esc(c.name)}" placeholder="${c.id ? '' : 'The Lanterns of Hollowmere'}" autofocus></label>${levelBox(c.lv)}${people(S, c.who, !c.id)}<p class="hint">A player you take out doesn’t see this campaign any more. Nothing they wrote is lost.</p>`, {}), f = got?.f; if (!f) return;
      const name = String(f.get('name')).trim(); if (c.id) S.book.put({ id: c.id, d: { name: name || c.name, who: got.who || [], lv: levelIn(f) } }); else { const k = S.book.all('k').find(x => x.owner === 0); S.book.put({ id: k?.id || 'colours0', kind: 'k', see: 'all', d: { title: name, who: got.who, lv: levelIn(f) } }); }
      welcome(S, got.added, c.id);
    }
    if (d.do === 'chars') {
      const list = could(c), f = await ask(`Who plays in ${nameOf(c)}?`, `${list.map(ch => { const other = ch.camp && ch.camp !== key(c) && S.camps.find(x => key(x) === ch.camp); return `<label class="tick"><input type="checkbox" name="ch" value="${ch.id}" ${ch.camp === key(c) ? 'checked' : ''}> <span>${esc(ch.name || 'No name yet')} <small>level ${ch.level}${S.dm ? `, ${esc(S.whose(owner(ch)))}` : ''}${other ? `, now in ${esc(nameOf(other))}` : ''}</small></span></label>`; }).join('')}<p class="hint">A character plays in one campaign at a time. If you choose nobody, the characters that aren’t in any campaign are used.</p>`); if (!f) return;
      const on = new Set(f.getAll('ch')); for (const ch of list) { const want = on.has(ch.id) ? key(c) : ch.camp === key(c) ? '' : ch.camp || ''; if ((ch.camp || '') !== want) store.put({ ...ch, camp: want }); } draw();
    }
    if (d.do === 'cut') {
      const ids = new Set(bubbles(c.id).map(x => x.id)); for (const [k, w] of S.where) if (w === c.id) ids.add(k); const own = [...ids].filter(k => S.can(S.all.get(k))), ties = [...S.all.values()].filter(t => t.kind === 's' && S.can(t) && (ids.has(t.d.a) || ids.has(t.d.b))).map(t => t.id);
      if (!await ask(`Delete ${nameOf(c)}?`, `<p>This deletes its bubble map with ${many(bubbles(c.id).length, 'bubble')}, and everything you pinned on the boards. Characters stay, and so do your players’ own notes.</p>`, { yes: 'Delete it', danger: true })) return;
      S.book.remove([...own, ...ties, ...(c.id ? [c.id] : [])]); say(`Deleted ${nameOf(c)}.`, 'Undo', () => S.undo());
    }
  };
  return { refresh: draw, busy: () => false, end() { host.onclick = null; } };
}
