// Playing: a campaign ("case" in the data: kind 'a', { g: 'cthulhu', t: 'case' }) belongs to its Keeper, and only they can change it. It keeps
// what the investigators have visited, found and been given, who they met, the journal, and the fight that's on. Players add their own
// notes (t 'note') and rolls (t 'rolls', one item per person); everyone at the table sees both.
import { optionsBox, readOptions, saveOptions } from '../../js/together/options.js';
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { COC, get, find, link, nameOf, chapterName, href, img, brief, md, ticked, setTick } from './data.js';
import { hash } from './web.js';
import { letRun, runners, soon as shareSoon } from './reveal.js';
import { ask, say as tell } from '../../js/shared/ui.js';
import { roll, check } from './dice.js';
import { savedMaps } from '../../js/maps/list.js';
import { together } from './together.js';

export const G = 'cthulhu';
export const me = () => cloud.who()?.me.id ?? 0;
const mineToo = x => x.owner === me() || (x.d.who || []).includes(me()) || cloud.who()?.me.role === 'dm';
export const cases = () => book.all('a').filter(x => x.d?.g === G && x.d.t === 'case' && mineToo(x)).sort((a, b) => (b.changed || 0) - (a.changed || 0));
export const isKeeper = v => !!v && v.owner === me();
/** The campaign the look-up pages mark things in: the last one opened on this device. */
export function current() { let id = ''; try { id = localStorage.getItem('coc.case') || ''; } catch { /* private mode */ } const v = id ? book.get(id) : null; return v?.d?.g === G && v.d.t === 'case' && !v.d.over && mineToo(v) ? v : null; }
export const remember = id => { try { localStorage.setItem('coc.case', id); } catch { /* private mode */ } };
export const clueId = (place, i) => `${place}:${i}`.slice(-40);
const people = v => [...new Set([0, v.owner, ...(v.d.who || [])])];
/** Changes a campaign (its Keeper only). change(d) gets a copy to alter. */
export function edit(id, change) { const v = book.get(id); if (!isKeeper(v)) return; const d = JSON.parse(JSON.stringify(v.d)); change(d); book.put({ id, kind: 'a', see: people({ ...v, d }), d }, { undo: false }); shareSoon(id); }
const line = (d, text) => { d.log = [...(d.log || []), { at: Date.now(), when: d.date || '', text: String(text).slice(0, 2000) }].slice(-400); };
/** Marks a thing in a campaign: seen (places), clues, papers (handouts), met (people). said: a line for the journal, once. */
export function mark(id, list, key, on, said = '') { edit(id, d => { if (on && !ticked(d, list, key) && said) line(d, said); setTick(d, list, key, on ? Date.now() : 0); }); }
/** A roll for everyone in the campaign to see. */
export function say(text, id = '') {
  const v = id ? book.get(id) : current(); if (!v || v.d?.t !== 'case' || !cloud.who() || cloud.who().off) return;
  const k = `cr${v.id}${me()}`.slice(0, 24), was = book.get(k)?.d.rolls || []; book.put({ id: k, kind: 'a', see: people(v), d: { g: G, t: 'rolls', v: v.id, rolls: [...was, { at: Date.now(), text: String(text).slice(0, 240) }].slice(-25) } }, { undo: false }); book.soon?.(150);
}
const rolls = v => book.all('a').filter(x => x.d?.g === G && x.d.t === 'rolls' && x.d.v === v.id).flatMap(x => (x.d.rolls || []).map(r => ({ ...r, who: whoIs(x.owner) }))).sort((a, b) => b.at - a.at).slice(0, 30);
const notes = v => book.all('a').filter(x => x.d?.g === G && x.d.t === 'note' && x.d.v === v.id).sort((a, b) => (b.d.at || 0) - (a.d.at || 0));
/** The investigators in a campaign, from the copy each sheet keeps for it. */
export const party = v => book.all('a').filter(x => x.d?.g === G && x.d.t === 'pc' && x.d.v === v.id && x.d.ch).map(x => ({ ...x.d.ch, owner: x.d.owner }));
export const whoIs = id => { const w = cloud.who(); return id === w?.me.id ? 'You' : id === 0 ? 'DM' : [...(w?.players || []), ...(w?.mates || [])].find(p => p.id === id)?.name || book.names?.[id] || 'Someone'; };
const friends = () => { const w = cloud.who(); return (w?.me.role === 'dm' ? w.players : w?.mates || []).filter(p => (p.games || []).includes(G) && p.id !== me()); };
/** Where the trail goes on: places that a visited place, a found clue or a given handout points to, not visited yet. → [{ to, from: [names] }] */
export function leads(d) {
  const seen = k => ticked(d, 'seen', k), out = new Map(), add = (to, why) => { if (!get('places', to) || seen(to)) return; if (!out.has(to)) out.set(to, new Set()); out.get(to).add(why); };
  for (const p of COC.places) (p.clues || []).forEach((c, i) => { if (ticked(d, 'clues', clueId(p.id, i))) for (const t of c.to || []) add(t, p.name); });
  for (const h of COC.handouts) if (ticked(d, 'papers', h.id)) for (const t of h.to || []) add(t, h.title || h.name);
  return [...out].map(([to, from]) => ({ to, from: [...from] }));
}

// ------------------------------------------------------------------ the fight
/** Who acts first: highest DEX; a gun that's ready counts 50 more. The same DEX stays as the list has it: settle() puts the better fighter first. */
export const order = l => [...l].sort((a, b) => (b.dex + (b.gun ? 50 : 0)) - (a.dex + (a.gun ? 50 : 0)));
const down = x => /dead|dying|out/.test(x.state || '');
/** The fighters with what their sheets say now: an investigator's hit points and state live on the sheet, not in the fight. */
export const fromSheets = (l, pcs) => l.map(x => { const pc = x.pc && pcs.find(c => c.id === x.pc); return pc ? { ...x, hp: pc.hp, max: pc.hpMax, state: pc.state.dead ? 'dead' : pc.state.dying ? 'dying' : pc.state.out ? 'out cold' : pc.state.major ? 'major wound' : '' } : x; });
/** Who has had their turn this round. An older fight that doesn't say: everybody before the one whose turn it is. */
const been = (f, l) => { const all = order(l); return f.done || (f.begun ? all.slice(0, Math.max(0, all.findIndex(x => x.key === f.turn))).map(x => x.key) : []); };
/** The fight goes to the quickest one who's still up and hasn't had a turn this round. begun: somebody has had one, so whoever joins now waits for their place. */
export function advance(f, l = f.list) {
  const all = order(l), up = all.filter(x => !down(x)); f.done = [...been(f, l), f.turn].filter(Boolean); f.begun = true; if (!up.length) return f; const n = up.find(x => !f.done.includes(x.key));
  if (n) { f.turn = n.key; f.done.push(...all.slice(0, all.indexOf(n)).filter(x => down(x) && !f.done.includes(x.key)).map(x => x.key)); } else { f.turn = up[0].key; f.done = []; f.round = (f.round || 1) + 1; } return f;
}
/** After somebody joined, left or readied a gun: until anybody has acted the turn is the quickest one's; later it only moves when the one who had it left. Who readies a gun keeps the turn they still have; who joins ahead of the one acting begins next round. */
export function settle(f, before = f.list) {
  f.list = [...f.list].sort((a, b) => (b.skill || 0) - (a.skill || 0));
  if (f.begun) { const l = order(f.list), at = l.findIndex(x => x.key === f.turn); f.done = [...been(f, before), ...l.slice(0, Math.max(0, at)).filter(x => !before.some(y => y.key === x.key)).map(x => x.key)]; }
  const all = order(f.list), first = all.find(x => !down(x)) || all[0]; if ((f.round || 1) === 1 && !f.begun) f.turn = first?.key || '';
  else if (!all.some(x => x.key === f.turn)) { const after = all.find(x => !down(x) && !f.done?.includes(x.key)); if (after) f.turn = after.key; else { f.turn = first?.key || ''; f.done = []; f.round = (f.round || 1) + 1; } } return f;
}
const num = (v, d = 0) => (Number.isFinite(v) ? v : parseInt(v, 10) || d);
export const fighter = (p, i = 0, pulp = false) => { const m = p.members?.[i % (p.members.length || 1)] || {}, s = { ...p.stats, ...m }, hp = num(pulp && p.pulp?.hp ? p.pulp.hp : s.hp, 10); return { key: newId(6), ref: p.id, name: p.members?.length ? `${p.name} ${m.name || i + 1}` : i ? `${p.name} ${i + 1}` : p.name, dex: num(s.dex, 50), hp, max: hp, foe: true, state: '', skill: Math.max(0, ...(p.combat || []).map(a => num(a.pct))) }; };
export const FOE_STATES = ['major wound', 'out cold', 'dying', 'dead'];
/** Damage to a fighter in the tracker (less than 0 heals). Half their hit points in one blow is a major wound, and it stays one. Hit points alone end neither dying nor death: that's for the Keeper to say. */
export function strike(f, n) {
  const hp = Math.max(0, Math.min(f.max, f.hp - n)), was = f.state || '', major = !!f.major || /major|dying/.test(was) || (n > 0 && n >= f.max / 2); let state = was;
  if (n > f.max) state = 'dead'; else if (/dead|dying/.test(was) || !n) state = was; else if (n < 0) state = was === 'out cold' && hp > 0 ? (major ? 'major wound' : '') : was; else if (hp === 0) state = major ? 'dying' : 'out cold'; else if (major && was !== 'out cold') state = 'major wound';
  return { ...f, hp, state, major };
}
/** The Keeper says how somebody is: after a CON roll, Medicine, or a mistake. */
export const declare = (f, state) => ({ ...f, state, major: /major|dying/.test(state) || (state === 'out cold' && !!f.major) });
// The server sends a campaign whole to everybody in it, so a foe's hit points never go in there: they're in an item of the Keeper's own (t 'foes',
// see 'none'), and the campaign only says how hurt a foe looks.
export const looks = (hp, max) => (hp <= 0 ? 'down' : hp <= max / 2 ? 'badly hurt' : hp < max ? 'hurt' : 'unhurt');
/** A fight split into what everyone gets and the Keeper's numbers: { fight, hp: { key: [now, most] } } */
export function hide(f) { const hp = {}; return { fight: { ...f, list: (f.list || []).map(x => { if (!x.foe) return x; const { hp: now, max, skill = 0, ...rest } = x; hp[x.key] = [now, max, skill]; return { ...rest, look: looks(now, max) }; }) }, hp }; }
/** The two together again, for the Keeper. */
export const unhide = (f, hp = {}) => ({ ...f, list: (f.list || []).map(x => (x.foe && hp[x.key] ? { ...x, hp: hp[x.key][0], max: hp[x.key][1], skill: hp[x.key][2] || 0 } : x)) });
const foesId = id => `cf${id}`.slice(0, 24), numbers = id => book.get(foesId(id))?.d.hp || {};
function fightHtml(v) {
  const f = isKeeper(v) && v.d.fight ? unhide(v.d.fight, numbers(v.id)) : v.d.fight, keep = isKeeper(v), pcs = party(v); if (!f?.on) return keep ? '<p><button type="button" class="btn" data-do="fight">Start a fight</button></p>' : '<p class="hint">No fight going on.</p>';
  const l = fromSheets(order(f.list || []), pcs);
  return `<p><b>Round ${f.round || 1}</b> ${keep ? '<button type="button" class="btn small primary" data-do="next">Next turn</button> <button type="button" class="btn small" data-do="endfight">End the fight</button>' : ''}</p>
    <ol class="coc-fight">${l.map(x => `<li class="${x.key === f.turn ? 'now ' : ''}${x.foe ? 'foe' : 'pc'} ${down(x) ? 'down' : ''}"><b class="dex"><small>DEX</small> ${x.dex + (x.gun ? 50 : 0)}</b><span>${x.ref ? link(x.ref, 'n', x.name) : x.pc ? `<a href="#/coc/investigators/${x.pc}">${esc(x.name)}</a>` : esc(x.name)}${x.state ? ` <em>${esc(x.state)}</em>` : ''}</span><i>${x.hp !== undefined ? `${x.hp} / ${x.max}` : esc(x.look || '')}</i>
      ${keep ? `<span class="acts">${x.pc ? '' : `<input type="text" size="5" data-hit="${x.key}" placeholder="1D6" aria-label="Damage to ${esc(x.name)}"><button type="button" class="btn small" data-strike="${x.key}">Hurt</button><button type="button" class="btn small" data-heal="${x.key}">Heal 1</button><select data-state="${x.key}" aria-label="How ${esc(x.name)} is"><option value="">up</option>${FOE_STATES.map(s => `<option ${s === x.state ? 'selected' : ''}>${s}</option>`).join('')}</select>`}<label><input type="checkbox" data-gun="${x.key}" ${x.gun ? 'checked' : ''}> gun ready</label><button type="button" class="linklike" data-out="${x.key}" aria-label="Take ${esc(x.name)} out">✕</button></span>` : ''}</li>`).join('')}</ol>
    ${keep ? `<p class="coc-add"><input type="text" list="coc-foes" data-foe placeholder="Add someone from the books" aria-label="Who joins the fight"><datalist id="coc-foes">${COC.people.filter(p => p.stats || p.members).map(p => `<option value="${esc(p.name)}">${esc(chapterName(p.chapter))}</option>`).join('')}</datalist><input type="number" min="1" max="20" value="1" data-n aria-label="How many"><button type="button" class="btn" data-do="addfoe">Add</button></p>${pcs.length ? '<p class="hint">Investigators’ hit points are the ones on their sheets.</p>' : ''}` : ''}`;
}

// ------------------------------------------------------------------ pages
const page = (site, title, html, cls = 'coc-file') => { site.setTitle(title); site.view.innerHTML = `<section class="page coc coc-wide ${cls}">${html}</section>`; return site.view.firstElementChild; };
/** The ready-made stories of the books in this World Book, to start a campaign from: a book of many chapters is one, a loose scenario is one. begin: the chapters it can open with. */
export function templates() {
  const count = (k, l) => COC[k].filter(x => l.some(c => c.id === x.chapter)).length, out = [];
  for (const b of COC.books) {
    const all = COC.chapters.filter(c => c.src === b.id && !c.shown); if (!all.length) continue; const whole = all.length > 3;
    for (const l of whole ? [all] : all.map(c => [c])) {
      const begin = l.filter(c => count('places', [c])), first = begin.find(c => !/^(prologue|introduction)/i.test(c.name)) || begin[0] || l[0];
      out.push({ id: whole ? b.id : l[0].id, name: whole ? b.name : l[0].name, book: b.name, whole, text: whole ? b.text || '' : brief(l[0].text, 210), where: whole ? '' : [l[0].where, l[0].when].filter(Boolean).join(', '), art: `bg-${first.id}`, begin: begin.length ? begin : l, first: first.id, chapters: l.length, places: count('places', l), handouts: count('handouts', l), pcs: COC.people.filter(p => p.src === b.id && p.kind === 'investigator' && (whole || p.chapter === l[0].id)).length });
    }
  }
  return out.sort((a, b) => b.whole - a.whole);
}
/** Published stories are secret. The DM opens one for a player, who can then run it; everybody else only gets what their Keeper shows. */
const runsSay = id => { const l = runners(id).map(whoIs); return l.length ? `Open for ${l.join(', ')}` : 'Only you have it'; };
const runsHtml = ready => (cloud.who()?.me.role === 'dm' && ready.some(t => get('chapters', t.first)?.hidden) ? `<section class="coc-panel"><h2>Who may run what</h2><p>The books’ own stories are hidden from players, so nothing is given away. Open one for a player who wants to be its Keeper.</p><ul class="coc-list">${ready.filter(t => get('chapters', t.first)?.hidden).map(t => `<li><button type="button" class="linklike" data-runs="${esc(t.id)}">${esc(t.name)}</button><small>${esc(runsSay(t.id))}</small></li>`).join('')}</ul></section>`
  : cloud.who()?.me.role !== 'dm' && cloud.who() ? '<p class="hint">The books’ own stories are secret. Want to run one? Ask the DM to open it for you.</p>' : '');
async function runsBox(t) {
  const g = friends(), on = runners(t.id), f = await ask(`Who may run ${t.name}?`, g.length ? `<fieldset><legend>Players</legend>${g.map(p => `<label class="tick"><input type="checkbox" name="who" value="${p.id}" ${on.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</fieldset><p class="hint">They get all of it, every secret included. Take a tick away and it closes again; what they already showed their players stays.</p>` : '<p>Nobody else has a code yet.</p>', { yes: 'Save' });
  if (!f || !g.length) return false; letRun(t.id, f.getAll('who').map(Number)); tell('Saved. It opens for them the next time their page asks for news.'); return true;
}
/** A new campaign's data. The scene its first chapter opens with hangs on the wall from the start, so the players have somewhere to go. */
export function caseFrom({ name = '', chapter = '', date = '', pulp = false, who = [] }) {
  const c = get('chapters', chapter), open = /\[\[p:([^|\]]+)/.exec((c?.opening || '').split(/(?<=[.!?])\s+/).filter(x => !/\b(optional|may|might)\b/i.test(x)).join(' '))?.[1], at = open && get('places', open)?.chapter === chapter;
  return { g: G, t: 'case', name: name.trim().slice(0, 80), chapter: c ? chapter : '', date: date.trim().slice(0, 40), pulp, who, seen: {}, clues: {}, papers: {}, met: {}, ...(at ? { shown: { [hash(`pl~${open}`).toString(36)]: 1 } } : {}), log: [], over: false };
}
const some = (n, one, more) => (n ? `${n} ${n === 1 ? one : more}` : '');
export function casesView(site, from = '') {
  const l = cases(), ready = templates(), blank = { id: '', name: 'Your own story', text: 'An empty wall. You hang up the places, people and papers yourself.', begin: [], blank: true };
  const root = page(site, 'Campaigns', `<h1>Campaigns</h1>${l.length ? `<ul class="coc-cards">${l.map(v => `<li><a href="#/coc/c/${v.id}/wall"><b>${esc(v.d.name)}</b><i>${esc([v.d.over ? 'Finished' : chapterName(v.d.chapter), v.d.date].filter(Boolean).join(' · '))}</i><span>${isKeeper(v) ? 'You’re the Keeper' : `Keeper: ${esc(whoIs(v.owner))}`} · ${party(v).map(c => esc(c.name)).join(', ') || 'no investigators yet'}</span></a></li>`).join('')}</ul>` : ''}
    <h2>${l.length ? 'Start another' : 'Pick a story to start'}</h2><p>You’ll be its Keeper: you say where the investigators have been, what they’ve found, and what happens.</p>
    <ul class="coc-ready">${[...ready, blank].map(t => { const p = !t.blank && get('art', t.art); return `<li><button type="button" data-from="${esc(t.id)}" aria-pressed="false">${p ? `<span class="pic" style="background-image:url(${p.pic})"></span>` : ''}<span class="say"><b>${esc(t.name)}</b>${t.where ? `<i>${esc(t.where)}</i>` : ''}<span>${esc(t.text)}</span>${t.blank ? '' : `<small>${[t.whole ? some(t.chapters, 'chapter', 'chapters') : 'One scenario', some(t.places, 'scene', 'scenes'), some(t.handouts, 'handout', 'handouts'), some(t.pcs, 'ready-made investigator', 'ready-made investigators')].filter(Boolean).join(', ')}${t.whole ? '' : `. From the ${esc(t.book)}`}</small>`}</span></button></li>`; }).join('')}</ul>
    <form class="coc-panel" data-new hidden></form>${runsHtml(ready)}`);
  root.addEventListener('click', e => { const b = e.target.closest('[data-runs]'); if (b) runsBox(ready.find(t => t.id === b.dataset.runs)).then(done => { if (done) b.nextElementSibling.textContent = runsSay(b.dataset.runs); }); });
  const form = root.querySelector('[data-new]');
  function pick(id, go = true) {
    const t = ready.find(x => x.id === id) || blank, set = c => { form.elements.date.value = c?.when?.replace(/\s*\([^)]*\)/g, '').slice(0, 40) || ''; }; for (const b of root.querySelectorAll('[data-from]')) b.setAttribute('aria-pressed', b.dataset.from === t.id);
    form.hidden = false; form.innerHTML = `<h2>${esc(t.name)}</h2><p><label>Name of your campaign <input type="text" name="name" required maxlength="80" value="${esc(t.blank ? '' : t.name)}"></label> ${t.begin.length > 1 ? `<label>Open with <select name="chapter">${t.begin.map(c => `<option value="${esc(c.id)}"${c.id === t.first ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>` : `<input type="hidden" name="chapter" value="${esc(t.begin[0]?.id || '')}">`} <label>Date in the story <input type="text" name="date" maxlength="40"></label></p>
      ${friends().length ? `<fieldset><legend>Who’s playing</legend>${friends().map(p => `<label><input type="checkbox" name="who" value="${p.id}"> ${esc(p.name)}</label>`).join(' ')}</fieldset>` : '<p class="hint">Players show up here once they have a code of their own.</p>'}<p><label><input type="checkbox" name="pulp"> A pulp game (Pulp Cthulhu numbers open by themselves)</label></p>${optionsBox(G)}${t.blank ? '' : '<p class="hint">Its scenes, handouts and people are on your wall straight away. Players see only where it begins, then what they find.</p>'}<p><button class="btn primary">Start it</button></p>`;
    set(get('chapters', t.first)); form.elements.chapter.addEventListener('change', e => set(get('chapters', e.target.value))); if (go) { form.scrollIntoView({ block: 'nearest' }); form.elements.name.focus({ preventScroll: true }); }
  }
  root.addEventListener('click', e => { const b = e.target.closest('[data-from]'); if (b) pick(b.dataset.from); }); if (from && ready.some(t => t.id === from)) pick(from, false);
  form.addEventListener('submit', e => {
    e.preventDefault(); const f = new FormData(form), id = newId(), who = f.getAll('who').map(Number);
    book.put({ id, kind: 'a', see: [...new Set([0, me(), ...who])], d: caseFrom({ name: String(f.get('name')), chapter: String(f.get('chapter') || ''), date: String(f.get('date') || ''), pulp: !!f.get('pulp'), who }) }, { undo: false }); saveOptions(G, id, readOptions(G, f)); remember(id); shareSoon(id); location.hash = `#/coc/c/${id}/wall`;
  });
  return root;
}
/** Deletes a campaign with everything of yours in it. */
export const removeCase = id => book.remove([id, ...(book.get(foesId(id)) ? [foesId(id)] : []), ...book.all('a').filter(x => x.d?.g === G && x.d.v === id && x.d.t !== 'pc' && x.d.t !== 'foes' && book.mine(x)).map(x => x.id)], { undo: false });
const day = at => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const TABS = { now: 'Now', board: 'Handouts and clues', folk: 'People met', log: 'Journal', fight: 'Fight', set: 'Settings' };
/** The tabs of a campaign, for the detective board's page: links, because the board has an address of its own. */
export const tabsOf = (v, on) => `<nav class="coc-tabs" aria-label="Campaign pages"><a href="#/coc/c/${v.id}/wall" ${on === 'wall' ? 'aria-current="page"' : ''}>Detective board</a>${Object.entries(TABS).map(([k, n]) => `<a href="#/coc/c/${v.id}?tab=${k}">${n}${k === 'fight' && v.d.fight?.on ? ' ●' : ''}</a>`).join('')}<a href="#/coc/c/${v.id}/together" ${on === 'together' ? 'aria-current="page"' : ''}>Our notes</a>${isKeeper(v) ? `<a href="#/coc/c/${v.id}/maps" ${on === 'maps' ? 'aria-current="page"' : ''}>Saved maps</a>` : ''}</nav>`;
/** The maps from the map builder, saved to this campaign (js/maps/), for its Keeper only. */
let mapsOff = null; export const leaveMaps = () => { mapsOff?.(); mapsOff = null; };
/** The investigators' own pages: journal board, marked places, calendar, story guide, tonight (js/together/). */
export function togetherView(id, tab, site) { const v = book.get(id); if (v?.d.t !== 'case') return caseView(id, site); remember(id); const root = page(site, `${v.d.name}: our notes`, `<h1>${esc(v.d.name)}</h1>${tabsOf(v, 'together')}<div data-together></div>`); mapsOff = together(root.querySelector('[data-together]'), id, tab); }
export function savedView(id, site) { const v = book.get(id); if (!isKeeper(v) || v.d.t !== 'case') return caseView(id, site); remember(id); const root = page(site, `${v.d.name}: saved maps`, `<h1>${esc(v.d.name)}</h1>${tabsOf(v, 'maps')}<div data-maps></div>`); mapsOff = savedMaps(root.querySelector('[data-maps]'), { game: G, camp: id, at: '#/coc/mapbuilder' }); }
export function caseView(id, site, start = 'now') {
  if (!book.get(id)) { const at = location.hash, root = page(site, 'Campaign', '<p class="loading">Looking for that campaign…</p>'), stop = book.listen(() => { if (location.hash !== at) return stop(); if (book.get(id)) { stop(); caseView(id, site, start); } }); book.fresh?.(0); setTimeout(() => { if (location.hash === at && !book.get(id)) { stop(); root.innerHTML = '<h1>That campaign isn’t here</h1><p><a href="#/coc/campaigns">Your campaigns</a></p>'; } }, 6000); return root; }
  remember(id); shareSoon(id); const root = page(site, book.get(id).d.name, ''); let tab = TABS[start] ? start : 'now', was = '';
  const parts = {
    now: v => { const l = leads(v.d), ch = get('chapters', v.d.chapter), pcs = party(v);
      return `<div class="coc-two"><div>${ch ? `<div class="coc-panel"><h2>${link(ch.id, 'p', '') && `<a href="#/coc/story/${ch.id}">${esc(ch.name)}</a>`}</h2><p>${esc([ch.where, ch.when].filter(Boolean).join(' · '))}</p><ul class="coc-rows">${COC.places.filter(p => p.chapter === ch.id).map(p => `<li${ticked(v.d, 'seen', p.id) ? ' class="seen"' : ''}><a href="${href('p', p.id)}"><b>${esc(p.name)}</b></a><small>${ticked(v.d, 'seen', p.id) ? 'visited' : esc(p.kind || '')}</small></li>`).join('')}</ul></div>` : ''}
        <div class="coc-panel"><h2>Open leads</h2>${l.length ? `<ul class="coc-list">${l.map(x => `<li>${link(x.to, 'p')}<small>from ${esc(x.from.join(', '))}</small></li>`).join('')}</ul>` : '<p class="hint">When a clue that points somewhere is ticked as found, or a handout is given, the place shows here until it’s visited.</p>'}</div></div>
      <aside><div class="coc-panel"><h2>Investigators</h2>${pcs.map(c => `<a class="coc-face" href="#/coc/investigators/${c.id}">${img(c.face)}<span><b>${esc(c.name)}</b><i>HP ${c.hp}/${c.hpMax} · Sanity ${c.san} · Luck ${c.luck}</i>${Object.entries({ dying: 'dying', major: 'major wound', temp: 'temporarily insane', indef: 'indefinitely insane', dead: 'dead' }).filter(([k]) => c.state?.[k]).map(([, n]) => `<em>${n}</em>`).join(' ')}</span></a>`).join('') || '<p class="hint">Pick this campaign at the bottom of an investigator’s sheet to bring them in.</p>'}<p><a class="btn small" href="#/coc/investigators">Investigators</a></p></div>
        <div class="coc-panel"><h2>Rolls</h2><form class="coc-add" data-dice><input type="text" name="d" placeholder="50 or 2D6+1" aria-label="A percentage to roll against, or dice"><button class="btn">Roll</button></form><ul class="coc-list coc-rolls">${rolls(v).map(r => `<li><span>${esc(r.text)}</span><small>${esc(r.who)}</small></li>`).join('')}</ul></div></aside></div>`; },
    board: v => { const papers = COC.handouts.filter(h => ticked(v.d, 'papers', h.id)), clues = COC.places.flatMap(p => (p.clues || []).map((c, i) => ({ p, c, k: clueId(p.id, i) }))).filter(x => ticked(v.d, 'clues', x.k));
      return `<h2>Handouts</h2>${papers.length ? `<ul class="coc-cards">${papers.map(h => `<li><a class="coc-paper" href="${href('h', h.id)}">${img(`h-${h.id}`)}<span><b>${esc(h.title || h.name)}</b><i>${esc(h.name)}</i></span></a></li>`).join('')}</ul>` : '<p class="hint">None given yet. The Keeper gives one from its page.</p>'}
        <h2>Clues found</h2>${clues.length ? `<ul class="coc-clues">${clues.map(x => `<li class="on"><div>${md(x.c.text)}<p class="coc-sub">${link(x.p.id, 'p')}${x.c.to?.length ? ` · leads to ${x.c.to.map(t => link(t, 'p')).join(', ')}` : ''}</p></div></li>`).join('')}</ul>` : '<p class="hint">None ticked yet.</p>'}
        <h2>Everyone’s notes</h2><form class="coc-add" data-note><textarea name="t" rows="2" placeholder="A theory, a name to remember" aria-label="A note for everyone"></textarea><button class="btn">Pin it</button></form><ul class="coc-notes">${notes(v).map(n => `<li><p>${esc(n.d.text)}</p><small>${esc(whoIs(n.owner))}, ${day(n.d.at)}${book.mine(n) ? ` <button type="button" class="linklike" data-unpin="${n.id}">Take down</button>` : ''}</small></li>`).join('')}</ul>`; },
    folk: v => { const met = COC.people.filter(p => ticked(v.d, 'met', p.id)), keep = isKeeper(v); return `${keep ? `<p class="coc-add"><input type="text" list="coc-met" data-met placeholder="Who did they meet?" aria-label="Who did they meet"><datalist id="coc-met">${COC.people.filter(p => p.kind !== 'investigator').map(p => `<option value="${esc(p.name)}">${esc(chapterName(p.chapter))}</option>`).join('')}</datalist><button type="button" class="btn" data-do="met">Add</button></p>` : ''}${met.length ? `<ul class="coc-cards">${met.map(p => `<li><div class="coc-person">${img(p.id) || '<i class="noface" aria-hidden="true"></i>'}<span>${link(p.id, 'n')}<i>${esc(p.tag || '')}</i>${keep ? `<select data-fate="${p.id}" aria-label="What became of ${esc(p.name)}">${['', 'friend', 'enemy', 'hurt', 'missing', 'dead'].map(x => `<option${(v.d.fate?.[p.id] || '') === x ? ' selected' : ''}>${x}</option>`).join('')}</select>` : v.d.fate?.[p.id] ? `<small>${esc(v.d.fate[p.id])}</small>` : ''}</span></div></li>`).join('')}</ul>` : '<p class="hint">Nobody yet.</p>'}`; },
    log: v => `${isKeeper(v) ? '<form class="coc-add" data-log><textarea name="t" rows="3" placeholder="What happened" aria-label="What happened"></textarea><button class="btn">Write it down</button></form>' : ''}<ol class="coc-time">${[...(v.d.log || [])].reverse().map(x => `<li><b>${esc(x.when || day(x.at))}</b><div>${md(x.text)}</div></li>`).join('') || '<li class="hint">Nothing written yet.</li>'}</ol>`,
    fight: fightHtml,
    set: v => (isKeeper(v) ? `<div class="coc-panel"><p><label>Name <input type="text" data-set="name" value="${esc(v.d.name)}"></label></p><p><label>Chapter <select data-set="chapter"><option value="">None</option>${COC.chapters.map(c => `<option value="${esc(c.id)}"${c.id === v.d.chapter ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label> <label>Date in the story <input type="text" data-set="date" value="${esc(v.d.date || '')}"></label></p><p><label><input type="checkbox" data-set="pulp" ${v.d.pulp ? 'checked' : ''}> A pulp game</label> <label><input type="checkbox" data-set="over" ${v.d.over ? 'checked' : ''}> Finished</label></p><fieldset><legend>Who’s playing</legend>${friends().map(p => `<label><input type="checkbox" data-who="${p.id}" ${(v.d.who || []).includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join(' ') || '<span class="hint">Nobody else has a code yet.</span>'}</fieldset><p><button type="button" class="btn danger" data-do="remove">Delete this campaign</button></p></div>` : `<p>Keeper: ${esc(whoIs(v.owner))}. Players: ${(v.d.who || []).map(x => esc(whoIs(x))).join(', ')}.</p>`),
  };
  const draw = () => {
    const v = book.get(id); if (!v) { root.innerHTML = '<h1>That campaign was deleted</h1><p><a href="#/coc/campaigns">Your campaigns</a></p>'; return; }
    const html = `<h1>${esc(v.d.name)}</h1><p class="lede">${esc([chapterName(v.d.chapter), v.d.date, isKeeper(v) ? 'you’re the Keeper' : `Keeper: ${whoIs(v.owner)}`].filter(Boolean).join(' · '))}</p>
      <div class="coc-tabs"><a href="#/coc/c/${v.id}/wall">Detective board</a><span role="tablist">${Object.entries(TABS).map(([k, n]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${n}${k === 'fight' && v.d.fight?.on ? ' ●' : ''}</button>`).join('')}</span></div><div role="tabpanel">${parts[tab](v)}</div>`;
    if (html === was) return; const a = document.activeElement; if (was && root.contains(a) && /input|textarea/i.test(a.tagName) && a.value && !/checkbox|radio/.test(a.type)) return; was = html; const y = window.scrollY; root.innerHTML = html; window.scrollTo(0, y);
  };
  const force = () => { was = ''; draw(); }, val = s => root.querySelector(s)?.value.trim() || '', named = n => COC.people.find(p => p.name.toLowerCase() === n.toLowerCase());
  const fight = f => {
    if (!isKeeper(book.get(id))) return; let hp = {};
    edit(id, d => { const c = { ...d, fight: unhide({ on: true, round: 1, turn: '', list: [], ...(d.fight || {}) }, numbers(id)) }; f(c.fight, c); const two = hide(c.fight); hp = c.fight.on ? two.hp : {}; d.fight = c.fight.on ? two.fight : { on: false, list: [] }; });
    book.put({ id: foesId(id), kind: 'a', see: 'none', d: { g: G, t: 'foes', v: id, hp } }, { undo: false }); force(); book.soon?.(150);
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, v = book.get(id);
    if (d.tab) { tab = d.tab; force(); } if (d.unpin) { book.remove(d.unpin, { undo: false }); force(); }
    if (d.strike) { const t = val(`[data-hit="${d.strike}"]`), n = roll(t || '0').total; fight(f => { f.list = f.list.map(x => (x.key === d.strike ? strike(x, n) : x)); }); } if (d.heal) fight(f => { f.list = f.list.map(x => (x.key === d.heal ? strike(x, -1) : x)); }); if (d.out) fight(f => { const before = f.list; f.list = before.filter(x => x.key !== d.out); settle(f, before); });
    if (d.do === 'fight') fight((f, c) => { const l = party(v).filter(p => !p.state.dead).map(p => ({ key: newId(6), pc: p.id, name: p.name, dex: p.chars.dex, hp: p.hp, max: p.hpMax, foe: false, state: '', skill: Math.max(0, ...p.skills.filter(s => /^(fighting|firearms)/i.test(s.name)).map(s => s.v)) })); c.fight = settle({ on: true, round: 1, turn: '', list: l }); });
    if (d.do === 'next') fight(f => advance(f, fromSheets(f.list, party(v))));
    if (d.do === 'endfight') fight(f => { f.on = false; }); if (d.do === 'addfoe') { const p = named(val('[data-foe]')), n = Math.max(1, Math.min(20, Number(val('[data-n]')) || 1)); if (p) fight((f, c) => { const before = f.list, have = before.filter(x => x.ref === p.id).length; f.list = [...before, ...Array.from({ length: n }, (_, i) => fighter(p, have + i, c.pulp))]; settle(f, before); }); }
    if (d.do === 'met') { const p = named(val('[data-met]')); if (p) { mark(id, 'met', p.id, true, `Met ${p.name}`); force(); } }
    if (d.do === 'remove' && confirm(`Delete ${v.d.name}? Its journal, clues and fight go with it. This can’t be undone.`)) { removeCase(id); location.hash = '#/coc/campaigns'; }
  });
  root.addEventListener('change', e => { const t = e.target, d = t.dataset, x = t.type === 'checkbox' ? t.checked : t.value; if (d.set) { edit(id, c => { c[d.set] = typeof x === 'string' ? x.slice(0, 80) : x; }); t.blur(); force(); } if (d.who) edit(id, c => { const n = Number(d.who); c.who = [...new Set([...(c.who || []).filter(y => y !== n), ...(x ? [n] : [])])]; }); if (d.fate) edit(id, c => { c.fate = { ...(c.fate || {}), [d.fate]: x }; }); if (d.gun) fight(f => { const before = f.list; f.list = before.map(y => (y.key === d.gun ? { ...y, gun: x } : y)); settle(f, before); }); if (d.state) fight(f => { f.list = f.list.map(y => (y.key === d.state ? declare(y, x) : y)); }); });
  root.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, t = (f.t || f.d)?.value.trim(); if (!t) return; const v = book.get(id); (f.t || f.d).value = '';
    if ('note' in f.dataset) book.put({ id: newId(), kind: 'a', see: people(v), d: { g: G, t: 'note', v: id, text: t.slice(0, 4000), at: Date.now() } }, { undo: false }); if ('log' in f.dataset) edit(id, d => line(d, t));
    if ('dice' in f.dataset) { if (/^\d{1,3}%?$/.test(t)) { const r = check(parseInt(t, 10)); say(`${parseInt(t, 10)}%: ${r.text}`, id); } else { const r = roll(t); say(`${t.toUpperCase()}: ${r.total}${/\s/.test(r.text) ? ` (${r.text})` : ''}`, id); } } force();
  });
  draw(); const stop = book.listen(() => { if (!root.isConnected) return stop(); draw(); });
  let n = 0; const clock = setInterval(() => { if (!root.isConnected) return clearInterval(clock); n++; if (document.visibilityState !== 'hidden' && (book.get(id)?.d.fight?.on || n % 2 === 0)) book.fresh?.(0); }, 4000);
  return root;
}
export { find, nameOf, brief };
