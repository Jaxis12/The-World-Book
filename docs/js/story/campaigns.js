// The campaigns page: the games that are being played, who's in each, and which character plays there.  #/story/campaigns
// Each campaign has its own bubble map, boards and journal. Players only ever hear about the ones they're in.
import { optionsBox, readOptions, saveOptions } from '../together/options.js';
import { esc } from '../shared/text.js';
import { ask, say, icon } from '../shared/ui.js';
import { store, randomCode, showCode } from '../../worlds/dnd/characters/players.js';
import { cloud } from '../shared/cloud.js';
import { newId } from '../shared/saved.js';
import { templates, dmPack, fromTemplate } from './dm.js';
import { news } from './people.js';
import { showPrintList } from './printlist.js';
import { pingBox, pingClick } from './pings.js';
import { readHtml } from '../together/guide.js';
import { look } from '../together/page.js';

const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, nameOf = c => c.name || 'The first campaign';

/** Ticks for the players. Only those with a code that works can be added. */
function people(S, who, all = false, roles = null) {
  const list = S.players.filter(p => p.code || !('code' in p) || who?.includes(p.id)), off = S.players.length - list.length, dmTick = p => (roles ? ` <label class="tick cp-dm" title="${esc(p.name)} runs this campaign as its DM"><input type="radio" name="dm" value="${p.id}" ${roles.dm === p.id ? 'checked' : ''}> DM</label>` : '');
  return `<fieldset class="cp-who"><legend>Players in it</legend>${all ? `<label class="tick"><input type="checkbox" name="everyone" value="1" ${who ? '' : 'checked'}> Everyone with a code, new players too</label>` : ''}<div class="cp-some" ${all && !who ? 'hidden' : ''}>${list.map(p => `<div class="cp-row"><label class="tick"><input type="checkbox" name="pl" value="${p.id}" ${!who || who.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>${dmTick(p)}</div>`).join('') || '<p class="hint">Nobody has a code yet. Give players theirs on the <a href="#/players">Players page</a>, then add them here.</p>'}</div>${off ? `<p class="hint">${many(off, 'player')} without a code can’t be added.</p>` : ''}
    <div class="cp-new"><label>Someone new <input name="newname" maxlength="40" placeholder="Name"></label><label>Their code <input name="newcode" maxlength="40" value="${randomCode()}" autocomplete="off"></label><button type="button" class="btn small" data-add>Add them</button></div><p class="cp-said" role="status"></p></fieldset>${roles ? `
    <fieldset class="cp-roles"><legend>Who runs it</legend><label class="tick"><input type="radio" name="dm" value="0" ${roles.dm ? '' : 'checked'}> I do</label>
    <p class="hint">Tick <b>DM</b> next to a player and they run this campaign: they see all of it, its secrets and ready-made notes too, and can add, change and delete anything in it, as you can. They see nothing of your other campaigns.</p>
    <label class="tick cp-seat" ${roles.dm ? '' : 'hidden'}><input type="checkbox" name="seat" value="1" ${roles.seat ? 'checked' : ''}> I play in this one: hide its DM notes and secrets from me</label></fieldset>` : ''}`;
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
const wire = f => f.addEventListener('change', e => {
  if (e.target.name === 'everyone') f.querySelector('.cp-some').hidden = e.target.checked;
  if (e.target.name === 'dm') { const seat = f.querySelector('.cp-seat'), n = Number(e.target.value); if (seat) { seat.hidden = !n; if (!n) seat.querySelector('input').checked = false; } const pl = n && f.querySelector(`[name=pl][value="${n}"]`); if (pl) pl.checked = true; }
});
const picked = f => (f.get('everyone') ? null : f.getAll('pl').map(Number));

/** The other players, for a player who names who's in a campaign of their own. They have no codes to give out: that's the DM's. */
const friends = (S, who) => `<fieldset class="cp-who"><legend>Players in it</legend>${S.players.filter(p => p.id !== S.me).map(p => `<label class="tick"><input type="checkbox" name="pl" value="${p.id}" ${who.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('') || '<p class="hint">There are no other players yet. Your DM gives out the codes.</p>'}</fieldset><p class="hint">They see what you show them. Ask each of them to press <b>Choose characters</b> on this campaign: then you see what that character has left, too.</p>`;
/** Makes an empty campaign. A player can make one too, and runs it as its DM. */
export async function newCampaign(S) {
  if (S.me !== 0) {
    const f = await ask('A campaign of your own', `<label>Name <input name="name" maxlength="60" required placeholder="The Lanterns of Hollowmere" autofocus></label>${levelBox(0)}${friends(S, [])}${optionsBox('dnd')}<p class="hint">You run it as its DM. The World Book’s own DM can see it too.</p>`, { yes: 'Make it', wide: true }); if (!f || !String(f.get('name')).trim()) return false;
    const id = newId(); S.book.put({ id, kind: 'g', up: '', see: 'none', d: { name: String(f.get('name')).trim(), who: [S.me, ...f.getAll('pl').map(Number)], lv: levelIn(f), made: Date.now(), dm: S.me, by: S.me } }, { undo: false }); saveOptions('dnd', id, readOptions('dnd', f)); S.setCamp(id); return true;
  }
  const got = await askPeople(S, 'A new campaign', `<label>Name <input name="name" maxlength="60" required placeholder="The Lanterns of Hollowmere" autofocus></label>${levelBox(0)}${people(S, [])}${optionsBox('dnd')}<p class="hint">It starts with an empty bubble map of its own. Players in it see what you show them there.</p>`, { yes: 'Make it', wide: true }), f = got?.f; if (!f || !String(f.get('name')).trim()) return false;
  const id = newId(); S.book.put({ id, kind: 'g', up: '', see: 'none', d: { name: String(f.get('name')).trim(), who: got.who, lv: levelIn(f), made: Date.now() } }); saveOptions('dnd', id, readOptions('dnd', f)); S.setCamp(id); welcome(S, got.added, id); return true;
}
/** Starts a ready-made one. */
export async function readyMade(S, slug, all) {
  const t = all.find(x => x.slug === slug), got = await askPeople(S, t.name, `<p>${esc(t.blurb)}</p><ul class="cp-facts"><li>Levels ${t.levels.join(' to ')}</li><li>${many(t.bubbles, 'bubble')} with ${many(t.fights, 'fight')}, ${many(t.maps, 'map')} and ${many(t.items, 'item')} placed</li><li>${esc(t.from)}</li></ul><label>Call it <input name="name" maxlength="60" required value="${esc(t.name)}"></label>${levelBox(Number(t.levels[0]) || 0)}${people(S, [])}${optionsBox('dnd')}<p class="hint">Everything in it is hidden until you show it, apart from the places the characters would already know: the starting town, the towns nearby and the lands everyone has heard of. Each bubble lists the places it leads to, with a tick to show one on the players’ map. The first board says how to run it, and lists what to check in your own copy.</p>`, { yes: 'Set it up', wide: true }), f = got?.f; if (!f) return false;
  say('Setting it up…'); let C; try { C = await dmPack(`dm-camp-${slug}`); } catch { C = null; } if (!C) { say('Couldn’t get that campaign. Check your connection and try again.'); return false; }
  const { id, items } = fromTemplate(C, { name: String(f.get('name')).trim() || t.name, who: got.who || [] }); S.book.put(items, { undo: false }); if (levelIn(f)) S.book.put({ id, d: { lv: levelIn(f) } }, { undo: false }); saveOptions('dnd', id, readOptions('dnd', f)); S.setCamp(id); say(`${t.name} is ready.`); welcome(S, got.added, id); return true;
}

export function campsView(S, host, go) {
  let all = null, failed = false; const bubbles = id => [...S.where].filter(([k, w]) => w === id && S.all.get(k)?.kind === 'b').map(([k]) => S.all.get(k)), owner = ch => cloud.get(ch.id)?.owner ?? S.me;
  /** The characters that could play in a campaign: a player's own, or for the DM those of everyone in it. */
  const could = c => store.all().filter(ch => !ch.legend && (S.me === 0 ? owner(ch) > 0 && (!c.who || c.who.includes(owner(ch))) : owner(ch) === S.me)), key = c => c.id || 'main';
  const runs = c => (S.me === 0 ? !S.sits?.has(c.id) : !!c.id && S.runs?.has(c.id)), whoRuns = c => c.dm && (S.players.find(p => p.id === c.dm)?.name || 'a player');      // the DM runs all of them but those they sit in; a player the ones they were elected for
  function card(c) {
    const dm = runs(c), b = bubbles(c.id), fights = b.flatMap(x => x.d.fights || []), in_ = S.party(c.id), here = c.id === S.camp, names = c.who ? c.who.map(id => S.players.find(p => p.id === id)?.name).filter(Boolean) : null, line = ch => `Level ${ch.level}${ch.cls ? ` ${ch.cls[0].toUpperCase()}${ch.cls.slice(1)}` : ''}`;
    return `<article class="card cp${here ? ' here' : ''}${c.over ? ' over' : ''}" data-c="${c.id}"><h2>${esc(nameOf(c))}${c.lv ? ` <small>level ${c.lv}</small>` : ''}${c.over ? ' <small>finished</small>' : ''}</h2>
      ${S.me === 0 && c.dm ? `<p class="cp-run">${c.seat ? `${icon('shut')} You play in it. <b>${esc(whoRuns(c))}</b> runs it, and its DM notes are hidden from you.` : `Run by <b>${esc(whoRuns(c))}</b>.`}</p>${c.seat ? pingBox(c.id) : ''}` : ''}${S.me !== 0 && dm ? `<p class="cp-run">You run this campaign as its DM.${cloud.log().filter(x => x.camp === c.id).slice(0, 3).map(x => `<br><small>${esc(new Date(x.at).toLocaleString())}: ${esc(x.what)}</small>`).join('')}</p>` : ''}
      ${dm ? `<p>${S.me !== 0 ? '' : names ? (names.length ? `<b>Players:</b> ${names.map(esc).join(', ')}` : 'No players yet') : 'Everyone with a code'}${S.me !== 0 ? '' : '<br>'}<span class="hint">${many(b.length, 'bubble')}${fights.length ? `, ${many(fights.length, 'fight')}, ${fights.filter(f => f.done).length} over` : ''}</span></p>` : ''}
      ${in_.length ? `<ul class="cp-chars">${in_.map(({ ch, owner: o }) => `<li><a href="#/players/c/${ch.id}">${esc(ch.name || 'No name yet')}</a> <span>${esc(line(ch))}${dm ? `, ${esc(S.whose(o))}` : ''}</span></li>`).join('')}</ul>` : `<p class="hint">${dm ? 'No characters yet.' : 'None of your characters play here yet.'}</p>`}
      <p class="cp-do"><button type="button" class="btn${here ? '' : ' primary'}" data-do="open">${icon('map')} Open the map</button> <button type="button" class="btn" data-do="notes">${icon('edit')} ${dm ? 'My notes' : 'Notes'}</button>${dm && fights.length ? ` <button type="button" class="btn" data-do="minis">${icon('list')} Minis to print</button>` : ''}${could(c).length ? ` <button type="button" class="btn" data-do="chars">Choose characters</button>` : ''}${dm ? ` <button type="button" class="btn" data-do="edit">Settings and players</button> <button type="button" class="btn" data-do="uses">What it uses</button>${c.lv && c.lv < 20 && !c.over ? ` <button type="button" class="btn" data-do="up">Raise to level ${c.lv + 1}</button>` : ''} ${c.id ? `<button type="button" class="linklike" data-do="over">${c.over ? 'Not finished after all' : 'Mark as finished'}</button>` : ''} ${S.me === 0 || c.by === S.me ? '<button type="button" class="linklike" data-do="cut">Delete</button>' : ''}` : ''}</p>${dm && S.me === 0 ? `<p class="cp-links"><a href="#/npcs/in/${c.id || 'first'}">${icon('people')} Its characters</a>${c.from && S.me === 0 ? ` <button type="button" class="linklike" data-do="known">${icon('eye')} Show the places everyone knows</button>` : ''}</p>${c.from ? `<p class="np-new" data-new="${c.id}" hidden></p>` : ''}` : ''}</article>`;
  }
  const setLevel = (c, n) => { const k = !c.id && S.book.all('k').find(x => x.owner === 0); S.book.put(c.id ? { id: c.id, d: { lv: n } } : { id: k?.id || 'colours0', kind: 'k', see: 'all', d: { lv: n } }); };
  let draw = () => {
    host.innerHTML = `<div class="cps"><p class="hint">${S.me === 0 ? 'Each campaign has its own bubble map, boards, journal and players. Players only see the ones they’re in.' : 'The campaigns you play in, and the ones you run. You only see what each one’s DM shows you, and all of your own.'}</p><div class="cp-list">${S.camps.filter(c => c.id || S.camps.length === 1 || S.me === 0 || c.name || bubbles('').length).map(card).join('')}</div>
      <p><button type="button" class="btn primary" data-do="new">${icon('plus')} ${S.me === 0 ? 'New campaign' : 'Start a campaign of your own'}</button></p>${S.me === 0 ? `<h2>Ready-made campaigns</h2>${all ? (all.length ? `<div class="cp-list">${all.map(t => `<article class="card cp ready"><h3>${esc(t.name)}</h3><p class="hint">Levels ${t.levels.join(' to ')} · ${many(t.bubbles, 'bubble')} · ${many(t.fights, 'fight')} · ${many(t.maps, 'map')}</p><p>${esc(t.blurb)}</p><p><button type="button" class="btn" data-ready="${esc(t.slug)}">Look and set up</button> <button type="button" class="btn" data-guide="${esc(t.slug)}">How the story runs</button> <button type="button" class="btn" data-print="${esc(t.slug)}">${icon('list')} Minis to print</button></p></article>`).join('')}</div>` : '<p class="hint">There are none yet.</p>') : `<p class="hint">${failed ? 'Couldn’t get the list. Check your connection.' : 'Getting the list…'}</p>`}` : ''}</div>`;
  }
  const plainDraw = draw; draw = () => { plainDraw(); if (S.me === 0) for (const el of host.querySelectorAll('[data-new]')) { const c = S.camps.find(x => x.id === el.dataset.new); if (c) news(S, c, el, draw); } };
  const ready = () => templates().then(l => { all = l; failed = false; }, () => { failed = !all; }).then(() => host.isConnected && draw());
  draw(); if (S.me === 0) { ready(); cloud.fresh(3000).then(news_ => news_ && host.isConnected && ready()); }      // first what this browser knows, then what's new
  host.onclick = async e => {
    if (pingClick(e)) return; const b = e.target.closest('button'); if (!b || !host.querySelector('.cps')) return; const d = b.dataset, c = S.camps.find(x => x.id === b.closest('[data-c]')?.dataset.c);
    if (d.ready) { if (await readyMade(S, d.ready, all)) go(''); return; }
    if (d.guide) { say('Opening the story…'); let C; try { [C] = await Promise.all([dmPack(`dm-camp-${d.guide}`), look()]); } catch { C = null; } if (!C?.guide) { say(C ? 'This campaign has no story guide yet.' : 'Couldn’t get that campaign. Check your connection and try again.'); return; } await ask(`How the story of ${C.name} runs`, readHtml(C.guide), { yes: 'Close', wide: true }); return; }
    if (d.print) { const t = all.find(x => x.slug === d.print); say('Counting the fights…'); let C; try { C = await dmPack(`dm-camp-${d.print}`); } catch { C = null; } if (!C) { say('Couldn’t get that campaign. Check your connection and try again.'); return; } await showPrintList(ask, t?.name || C.name, C.bubbles, S.DB); return; } if (d.do === 'new') { if (await newCampaign(S)) go(''); return; } if (!c) return;
    if (d.do === 'known') {      // for a campaign started before known places were marked: show them now
      let C; try { C = await dmPack(`dm-camp-${c.from}`); } catch { C = null; } if (!C) return say('Couldn’t get the campaign. Check your connection.');
      const known = new Set(C.bubbles.filter(b => b.known).map(b => b.id)), hid = bubbles(c.id).concat([...S.all.values()].filter(x => x.kind === 'b' && S.where.get(x.id) === c.id)).filter((x, i, a) => a.indexOf(x) === i && x.see === 'none' && known.has(String(x.d.src || '').split(':')[0]));
      if (!hid.length) return say('The places everyone knows are already shown.');
      if (!await ask('Show the places everyone knows?', `<p>Players will see these on their map, with their names and About pages. What’s inside them, and your notes, stay hidden.</p><p>${hid.map(x => esc(x.d.name)).join(', ')}</p>`, { yes: `Show ${hid.length}` })) return;
      S.put(hid.map(x => ({ id: x.id, see: 'all' }))); say(`${hid.length} places are on the players’ map now.`, 'Undo', () => S.undo()); return;
    }
    if (d.do === 'minis') { await showPrintList(ask, nameOf(c), bubbles(c.id).map(x => x.d), S.DB); return; }
    if (d.do === 'uses') { S.setCamp(c.id); location.hash = '#/story/together/uses'; return; }
    if (d.do === 'open') { S.setCamp(c.id); go(''); } if (d.do === 'notes') { S.setCamp(c.id); location.hash = '#/mine/notes'; } if (d.do === 'over') S.book.put({ id: c.id, d: { over: !c.over } });
    if (d.do === 'up') { setLevel(c, c.lv + 1); say(`${nameOf(c)} is at level ${c.lv + 1} now. Your players can level up.`, 'Undo', () => S.undo()); }
    if (d.do === 'edit') {
      if (S.me !== 0 && c.by === S.me) { const f = await ask('Settings and players', `<label>Name <input name="name" maxlength="60" value="${esc(c.name)}" autofocus></label>${levelBox(c.lv)}${friends(S, c.who)}`); if (f) S.book.put({ id: c.id, d: { name: String(f.get('name')).trim() || c.name, who: [S.me, ...f.getAll('pl').map(Number)], lv: levelIn(f) } }); return; }      // one they made themself
      if (S.me !== 0) { const f = await ask('Settings', `<label>Name <input name="name" maxlength="60" value="${esc(c.name)}" autofocus></label>${levelBox(c.lv)}<p class="hint">You run this campaign. The DM who made it chooses its players and who runs it.</p>`); if (f) S.book.put({ id: c.id, d: { name: String(f.get('name')).trim() || c.name, lv: levelIn(f) } }); return; }      // a player who runs it
      const was = { dm: c.dm, seat: c.seat };
      const got = await askPeople(S, 'Settings and players', `<label>Name <input name="name" maxlength="60" value="${esc(c.name)}" placeholder="${c.id ? '' : 'The Lanterns of Hollowmere'}" autofocus></label>${levelBox(c.lv)}${people(S, c.who, !c.id, c.id ? was : null)}<p class="hint">A player you take out doesn’t see this campaign any more. Nothing they wrote is lost.</p>`, {}), f = got?.f; if (!f) return;
      const name = String(f.get('name')).trim(), dmIs = Number(f.get('dm')) || 0, seat = !!(dmIs && f.get('seat')), runner = S.players.find(p => p.id === dmIs)?.name || 'They';
      if (c.id && seat && !was.seat && !await ask('Hide its DM notes from you?', `<p>While you play in <b>${esc(nameOf(c))}</b>, you see it as a player does: none of its secrets, hidden bubbles, fights or ready-made notes. ${esc(runner)} runs it.</p><p class="hint">You can untick this in its Settings and players at any time, and ${esc(runner)} will be told when you do. It keeps honest people honest: as the owner of the World Book you could still find the notes elsewhere.</p>`, { yes: 'Hide them' })) return;
      if (c.id && was.seat && !seat && !await ask('Look at its DM notes again?', `<p>${esc(S.players.find(p => p.id === was.dm)?.name || 'The player who runs it')} will be told that you can see <b>${esc(nameOf(c))}</b>’s secrets again.</p>`, { yes: 'Show them again', danger: true })) return;
      if (c.id) S.book.put({ id: c.id, d: { name: name || c.name, who: [...new Set([...(got.who || []), ...(dmIs ? [dmIs] : [])])], lv: levelIn(f), dm: dmIs, seat } }); else { const k = S.book.all('k').find(x => x.owner === 0); S.book.put({ id: k?.id || 'colours0', kind: 'k', see: 'all', d: { title: name, who: got.who, lv: levelIn(f) } }); }
      welcome(S, got.added, c.id);
    }
    if (d.do === 'chars') {
      const list = could(c), f = await ask(`Who plays in ${nameOf(c)}?`, `${list.map(ch => { const other = ch.camp && ch.camp !== key(c) && S.camps.find(x => key(x) === ch.camp); return `<label class="tick"><input type="checkbox" name="ch" value="${ch.id}" ${ch.camp === key(c) ? 'checked' : ''}> <span>${esc(ch.name || 'No name yet')} <small>level ${ch.level}${S.me === 0 ? `, ${esc(S.whose(owner(ch)))}` : ''}${other ? `, now in ${esc(nameOf(other))}` : ''}</small></span></label>`; }).join('')}<p class="hint">A character plays in one campaign at a time. If you choose nobody, the characters that aren’t in any campaign are used.</p>`); if (!f) return;
      const on = new Set(f.getAll('ch')); for (const ch of list) { const want = on.has(ch.id) ? key(c) : ch.camp === key(c) ? '' : ch.camp || ''; if ((ch.camp || '') !== want) store.put({ ...ch, camp: want }); } draw();
    }
    if (d.do === 'cut') {
      const ids = new Set(bubbles(c.id).map(x => x.id)); for (const [k, w] of S.where) if (w === c.id) ids.add(k); const own = [...ids].filter(k => S.can(S.all.get(k))), ties = [...S.all.values()].filter(t => t.kind === 's' && S.can(t) && (ids.has(t.d.a) || ids.has(t.d.b))).map(t => t.id);
      if (!await ask(`Delete ${nameOf(c)}?`, `<p>This deletes its bubble map with ${many(bubbles(c.id).length, 'bubble')}, and everything you pinned on the boards. Characters stay, and so do your players’ own notes.${S.me === 0 ? '' : ' This can’t be undone.'}</p>`, { yes: 'Delete it', danger: true })) return;
      S.book.remove([...own, ...ties, ...S.book.all('r').filter(r => r.up === c.id && S.can(r)).map(r => r.id), ...(c.id ? [c.id] : [])], { undo: S.me === 0 });      // a fight that was still going on ends with it
      if (S.me === 0) say(`Deleted ${nameOf(c)}.`, 'Undo', () => S.undo()); else say(`Deleted ${nameOf(c)}.`);      // the server doesn't bring back a player's campaign
    }
  };
  return { refresh: draw, busy: () => false, end() { host.onclick = null; } };
}
