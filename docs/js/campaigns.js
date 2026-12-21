// The campaigns page: the games that are being played, who's in each, and which character plays there.  #/story/campaigns
// Each campaign has its own bubble map, boards and journal. Players only ever hear about the ones they're in.
import { esc } from './statblock.js';
import { ask, say, icon } from './ui.js';
import { store } from './players.js';
import { cloud } from './cloud.js';
import { newId } from './items.js';
import { templates, dmPack, fromTemplate } from './dm.js';
import { news } from './people.js';

const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, nameOf = c => c.name || 'The first campaign';

/** Ticks for the players. Only those with a code that works can be added. */
function people(S, who, all = false) {
  const list = S.players.filter(p => p.code || !('code' in p) || who?.includes(p.id)), off = S.players.length - list.length;
  return `<fieldset class="cp-who"><legend>Players in it</legend>${all ? `<label class="tick"><input type="checkbox" name="everyone" value="1" ${who ? '' : 'checked'}> Everyone with a code, new players too</label>` : ''}<div class="cp-some" ${all && !who ? 'hidden' : ''}>${list.map(p => `<label class="tick"><input type="checkbox" name="pl" value="${p.id}" ${!who || who.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('') || '<p class="hint">Nobody has a code yet. Give players theirs on the <a href="#/players">Players page</a>, then add them here.</p>'}</div>${off ? `<p class="hint">${many(off, 'player')} without a code can’t be added.</p>` : ''}</fieldset>`;
}
const wire = f => f.addEventListener('change', e => { if (e.target.name === 'everyone') f.querySelector('.cp-some').hidden = e.target.checked; });
const picked = f => (f.get('everyone') ? null : f.getAll('pl').map(Number));

/** Makes an empty campaign. */
export async function newCampaign(S) {
  const f = await ask('A new campaign', `<label>Name <input name="name" maxlength="60" required placeholder="The Lanterns of Hollowmere" autofocus></label>${people(S, [])}<p class="hint">It starts with an empty bubble map of its own. Players in it see what you show them there.</p>`, { yes: 'Make it' }); if (!f || !String(f.get('name')).trim()) return false;
  const id = newId(); S.book.put({ id, kind: 'g', up: '', see: 'none', d: { name: String(f.get('name')).trim(), who: picked(f), made: Date.now() } }); S.setCamp(id); return true;
}
/** Starts a ready-made one. */
export async function readyMade(S, slug, all) {
  const t = all.find(x => x.slug === slug), f = await ask(t.name, `<p>${esc(t.blurb)}</p><ul class="cp-facts"><li>Levels ${t.levels.join(' to ')}</li><li>${many(t.bubbles, 'bubble')} with ${many(t.fights, 'fight')}, ${many(t.maps, 'map')} and ${many(t.items, 'item')} placed</li><li>${esc(t.from)}</li></ul><label>Call it <input name="name" maxlength="60" required value="${esc(t.name)}"></label>${people(S, [])}<p class="hint">Everything in it is hidden until you show it. The first board says how to run it, and lists what to check in your own copy.</p>`, { yes: 'Set it up' }); if (!f) return false;
  say('Setting it up…'); let C; try { C = await dmPack(`dm-camp-${slug}`); } catch { C = null; } if (!C) { say('Couldn’t get that campaign. Check your connection and try again.'); return false; }
  const { id, items } = fromTemplate(C, { name: String(f.get('name')).trim() || t.name, who: picked(f) || [] }); S.book.put(items, { undo: false }); S.setCamp(id); say(`${t.name} is ready.`); return true;
}

export function campsView(S, host, go) {
  let all = null, failed = false; const bubbles = id => [...S.where].filter(([k, w]) => w === id && S.all.get(k)?.kind === 'b').map(([k]) => S.all.get(k)), owner = ch => cloud.get(ch.id)?.owner ?? S.me;
  /** The characters that could play in a campaign: a player's own, or for the DM those of everyone in it. */
  const could = c => store.all().filter(ch => !ch.legend && (S.dm ? owner(ch) > 0 && (!c.who || c.who.includes(owner(ch))) : owner(ch) === S.me)), key = c => c.id || 'main';
  function card(c) {
    const b = bubbles(c.id), fights = b.flatMap(x => x.d.fights || []), in_ = S.party(c.id), here = c.id === S.camp, names = c.who ? c.who.map(id => S.players.find(p => p.id === id)?.name).filter(Boolean) : null, line = ch => `Level ${ch.level}${ch.cls ? ` ${ch.cls[0].toUpperCase()}${ch.cls.slice(1)}` : ''}`;
    return `<article class="card cp${here ? ' here' : ''}${c.over ? ' over' : ''}" data-c="${c.id}"><h2>${esc(nameOf(c))}${c.over ? ' <small>finished</small>' : ''}</h2>
      ${S.dm ? `<p>${names ? (names.length ? `<b>Players:</b> ${names.map(esc).join(', ')}` : 'No players yet') : 'Everyone with a code'}<br><span class="hint">${many(b.length, 'bubble')}${fights.length ? `, ${many(fights.length, 'fight')}, ${fights.filter(f => f.done).length} over` : ''}</span></p>` : ''}
      ${in_.length ? `<ul class="cp-chars">${in_.map(({ ch, owner: o }) => `<li><a href="#/players/c/${ch.id}">${esc(ch.name || 'No name yet')}</a> <span>${esc(line(ch))}${S.dm ? `, ${esc(S.whose(o))}` : ''}</span></li>`).join('')}</ul>` : `<p class="hint">${S.dm ? 'No characters yet.' : 'None of your characters play here yet.'}</p>`}
      <p class="cp-do"><button type="button" class="btn${here ? '' : ' primary'}" data-do="open">${icon('map')} Open the map</button> <button type="button" class="btn" data-do="notes">${icon('edit')} ${S.dm ? 'My notes' : 'Notes'}</button>${could(c).length ? ` <button type="button" class="btn" data-do="chars">Choose characters</button>` : ''}${S.dm ? ` <button type="button" class="btn" data-do="edit">Name and players</button> ${c.id ? `<button type="button" class="linklike" data-do="over">${c.over ? 'Not finished after all' : 'Mark as finished'}</button>` : ''} <button type="button" class="linklike" data-do="cut">Delete</button>` : ''}</p>${S.dm ? `<p class="cp-links"><a href="#/npcs/in/${c.id || 'first'}">${icon('people')} Its characters</a></p>${c.from ? `<p class="np-new" data-new="${c.id}" hidden></p>` : ''}` : ''}</article>`;
  }
  let draw = () => {
    host.innerHTML = `<div class="cps"><p class="hint">${S.dm ? 'Each campaign has its own bubble map, boards, journal and players. Players only see the ones they’re in.' : 'You play in more than one campaign. Pick the one you want to look at.'}</p><div class="cp-list">${S.camps.filter(c => c.id || S.camps.length === 1 || S.dm || c.name || bubbles('').length).map(card).join('')}</div>
      ${S.dm ? `<p><button type="button" class="btn primary" data-do="new">${icon('plus')} New campaign</button></p><h2>Ready-made campaigns</h2>${all ? (all.length ? `<div class="cp-list">${all.map(t => `<article class="card cp ready"><h3>${esc(t.name)}</h3><p class="hint">Levels ${t.levels.join(' to ')} · ${many(t.bubbles, 'bubble')} · ${many(t.fights, 'fight')} · ${many(t.maps, 'map')}</p><p>${esc(t.blurb)}</p><p><button type="button" class="btn" data-ready="${esc(t.slug)}">Look and set up</button></p></article>`).join('')}</div>` : '<p class="hint">There are none yet.</p>') : `<p class="hint">${failed ? 'Couldn’t get the list. Check your connection.' : 'Getting the list…'}</p>`}` : ''}</div>`;
  }
  const plainDraw = draw; draw = () => { plainDraw(); if (S.dm) for (const el of host.querySelectorAll('[data-new]')) { const c = S.camps.find(x => x.id === el.dataset.new); if (c) news(S, c, el, draw); } };
  const ready = () => templates().then(l => { all = l; failed = false; }, () => { failed = !all; }).then(() => host.isConnected && draw());
  draw(); if (S.dm) { ready(); cloud.fresh(3000).then(news_ => news_ && host.isConnected && ready()); }      // first what this browser knows, then what's new
  host.onclick = async e => {
    const b = e.target.closest('button'); if (!b || !host.querySelector('.cps')) return; const d = b.dataset, c = S.camps.find(x => x.id === b.closest('[data-c]')?.dataset.c);
    if (d.ready) { if (await readyMade(S, d.ready, all)) go(''); return; } if (d.do === 'new') { if (await newCampaign(S)) go(''); return; } if (!c) return;
    if (d.do === 'open') { S.setCamp(c.id); go(''); } if (d.do === 'notes') { S.setCamp(c.id); location.hash = '#/mine/notes'; } if (d.do === 'over') S.book.put({ id: c.id, d: { over: !c.over } });
    if (d.do === 'edit') {
      const f = await ask('Name and players', `<label>Name <input name="name" maxlength="60" value="${esc(c.name)}" placeholder="${c.id ? '' : 'The Lanterns of Hollowmere'}" autofocus></label>${people(S, c.who, !c.id)}<p class="hint">A player you take out doesn’t see this campaign any more. Nothing they wrote is lost.</p>`, { ready: wire }); if (!f) return;
      const name = String(f.get('name')).trim(); if (c.id) S.book.put({ id: c.id, d: { name: name || c.name, who: picked(f) || [] } }); else { const k = S.book.all('k').find(x => x.owner === 0); S.book.put({ id: k?.id || 'colours0', kind: 'k', see: 'all', d: { title: name, who: picked(f) } }); }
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
