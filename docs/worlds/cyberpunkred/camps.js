// Campaigns: the list and starting one (#/cpr/campaigns), and the table of one campaign (#/cpr/campaigns/<id>): crew, rolls, session notes,
// who plays, another GM, leaving and deleting. The map itself is city.js.
import { optionsBox, readOptions, saveOptions } from '../../js/together/options.js';
import { esc } from '../../js/shared/text.js';
import { ask, calm, say } from '../../js/shared/ui.js';
import { book, newId } from '../../js/shared/saved.js';
import { CPR, G, get, md, plural } from './data.js';
import { campOf, canEdit, change, chars, crewOf, foldActs, guests, isGm, items, me, personName, put, removeCamp, rollsOf, saveChar, settle, share, signedIn, table, tidyUp } from './store.js';
import { callBack, follow, handOver, leave as leaveCamp, mine, nodes, offered, pile, seats, shown, starter, takeOver } from './pins.js';
import { derived } from './rules.js';
import { tray } from './dice.js';
import { empty, page, poster, sheet } from './look.js';
import { savedMaps } from '../../js/maps/list.js';
import { together } from './together.js';

let stop = null;
export function leave() { stop?.(); stop = null; }
const nick = c => c.handle || c.name || 'No name yet', day = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }), val = (f, k) => String(f.get(k) || '').trim();
export async function view(parts, params, site) {
  const at = location.hash; await sheet('city.css'); if (location.hash !== at) return; leave();
  if (!signedIn()) { page(site, { title: 'Campaigns', lede: 'Sign in with your code on the <a href="#/">shelf</a> first.' }); return; }
  if (parts[3] === 'maps' && isGm(campOf(parts[2]))) return maps(campOf(parts[2]), site);
  if (parts[3] === 'together' && campOf(parts[2])) { stop = together(parts[2], parts[4], campOf(parts[2]), site); return; }
  const id = parts[2] || '', root = page(site, { title: 'Campaigns', cls: 'cc', body: '<div></div>' }), box = root; let html = '', stale = false;
  const draw = () => {
    if (follow() && id && !campOf(id)) { const next = mine().find(c => c.d.from === id); if (next) { location.hash = `#/cpr/campaigns/${next.id}`; return; } } seats();
    const camp = id && campOf(id); if (id && !camp) { page(site, { title: 'No such campaign', lede: 'It was deleted, or you aren’t in it.', body: '<p><a class="btn" href="#/cpr/campaigns">Your campaigns</a></p>' }); leave(); return; }
    const now = camp ? tableHtml(camp) : listHtml(); if (now === html) return; html = now; const key = box.contains(document.activeElement) && document.activeElement.dataset.do; box.innerHTML = now; if (key) [...box.querySelectorAll('[data-do]')].find(e => e.dataset.do === key)?.focus({ preventScroll: true }); site.setTitle(camp ? `${camp.d.name}: the table` : 'Campaigns');
  };
  const busy = () => (box.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) || document.querySelector('dialog[open]'), again = () => { if (!root.isConnected) return; if (busy()) { stale = true; return; } stale = false; draw(); }, off = book.listen(why => { if (why === 'there') foldActs(); calm(again); }), clock = setInterval(() => { if (stale) again(); if (document.visibilityState === 'visible') book.fresh?.(9000); }, 10000);
  stop = () => { off(); clearInterval(clock); }; draw(); book.fresh?.(3000);
  root.addEventListener('focusout', () => setTimeout(() => stale && again(), 60));
  root.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) doIt(b.dataset.do.split(':'), id && campOf(id)).then(() => again()); });
  root.addEventListener('change', e => { const t = e.target, camp = id && campOf(id); if ('join' in t.dataset && t.value) { const c = chars().find(x => x.id === t.value); t.blur(); if (c && camp) { saveChar({ ...c, camp: id }); say(`${nick(c)} is in ${camp.d.name}.`); } } if ('mine' in t.dataset && camp) keepMine(camp, t.value); });
}
/** The maps from the map builder, saved to this campaign (js/maps/), for its GM only. */
function maps(camp, site) { const root = page(site, { title: 'Saved maps', cls: 'cc', crumbs: [['Campaigns', '#/cpr/campaigns'], [camp.d.name, `#/cpr/campaigns/${camp.id}`], ['The city', `#/cpr/c/${camp.id}`]], body: '<div data-maps></div>' }); stop = savedMaps(root.querySelector('[data-maps]'), { game: G, camp: camp.id, at: '#/cpr/mapbuilder' }); }
function keepMine(camp, text) { const n = items('note', camp.id).find(x => x.owner === me() && x.d.own); if (n) change(n.id, { text }); else if (text.trim()) put('note', camp, { text, own: true, when: Date.now() }); }

// ------------------------------------------------------------------ the list
function listHtml() {
  const l = mine(), card = c => { const crew = crewOf(c), here = nodes(c).length; return poster({ title: c.d.name || 'A campaign', href: `#/cpr/c/${c.id}`, color: isGm(c) ? 'pink' : 'cyan', stamp: c.d.over ? 'Finished' : '', body: `<p>${isGm(c) ? 'You run it.' : `${esc(personName(c.owner))} runs it.`} ${crew.length ? esc(crew.map(nick).join(', ')) : 'No crew yet.'}</p><p>${isGm(c) ? `${plural(here, 'pin')} on the map.` : ''}</p>` }) + `<p><a href="#/cpr/campaigns/${c.id}">Crew, rolls and notes</a></p>`; };
  return `<header class="cpr-head"><h1 class="cpr-spray c-pink"><span>Campaigns</span></h1><p class="lede">Whoever starts a campaign is its GM and fills the city. The players see only what the GM shows them.</p><div class="cpr-line"><button type="button" class="btn primary" data-do="new">Start a campaign</button></div></header>
    ${l.filter(offered).map(offerHtml).join('')}${l.length ? `<ul class="cpr-wall cc-camps" style="list-style:none;padding:0">${l.map(c => `<li>${card(c)}</li>`).join('')}</ul>` : empty('You aren’t in a campaign yet. Start one yourself, or ask your GM to invite you.')}`;
}
const offerHtml = c => `<section class="cpr-box c-sodium cc-offer"><h2>${esc(personName(c.owner))} wants you to run ${esc(c.d.name)}</h2><p>You get the whole city with every secret in it, and ${esc(personName(c.owner))} becomes a player. If you still want to play in it yourself, don’t: the secrets are in there.</p><p class="cpr-line"><button type="button" class="btn primary" data-do="take:${c.id}">Run it from now on</button></p></section>`;
const invite = who => { const g = guests(); return g.length ? `<fieldset><legend>Who plays?</legend>${g.map(p => `<label class="tick"><input type="checkbox" name="who" value="${p.id}" ${who.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</fieldset>` : '<p class="hint">There’s nobody to invite yet. Everybody with a player code can be invited: the DM gives those out on the shelf.</p>'; };

/** Makes a campaign. how: 'empty', 'city', or the id of a printed mission. */
export function start(name, who, how) {
  const id = newId(), d = { g: G, t: 'camp', name, who, over: false, made: Date.now() }; book.put({ id, kind: 'a', see: table({ owner: me(), d }), d }, { undo: false });
  const camp = campOf(id), p = pile(camp); if (how === 'city') starter(p); else if (get('missions', how)) p.node('missions', how); p.done(); return id;
}
async function begin() {
  const many = CPR.places.filter(p => p.n).length, f = await ask('Start a campaign', `<label>What’s it called? <input name="name" maxlength="60" required autofocus></label><fieldset><legend>What’s on the map?</legend><label class="tick"><input type="radio" name="how" value="empty" checked> Nothing yet. You pin what you need</label>${many ? `<label class="tick"><input type="radio" name="how" value="city"> The whole city: ${plural(many, 'place')}, with the fixers, gangs, corporations and people of the book</label>` : ''}${CPR.missions.map(m => `<label class="tick"><input type="radio" name="how" value="${esc(m.id)}"> The mission ${esc(m.name)}</label>`).join('')}<p class="hint">A mission comes with its beats, people and places. Players see nothing until you show it.</p></fieldset>${invite([])}${optionsBox(G)}`, { yes: 'Start it', wide: true });
  if (!f || !val(f, 'name')) return; const id = start(val(f, 'name'), f.getAll('who').map(Number), String(f.get('how'))); saveOptions(G, id, readOptions(G, f)); location.hash = `#/cpr/c/${id}`;
}

// ------------------------------------------------------------------ the table of one campaign
function tableHtml(camp) {
  const gm = isGm(camp), crew = crewOf(camp), free = chars().filter(c => c.owner === me() && !c.dead && c.camp !== camp.id), rolls = rollsOf(camp).slice(0, 40), nights = items('session', camp.id).sort((a, b) => b.d.when - a.d.when), own = items('note', camp.id).find(n => n.owner === me() && n.d.own);
  const row = c => { const v = derived(c); return `<tr${c.dead ? ' class="bad"' : ''}><td><a href="#/cpr/crew/${c.id}">${esc(nick(c))}</a></td><td>${esc([get('roles', c.role)?.name, c.roles?.[c.role]].filter(Boolean).join(' '))}</td><td>${c.dead ? 'Dead' : `${v.hp} of ${v.max}`}</td><td>${v.armor?.head?.sp ?? 0} head, ${v.armor?.body?.sp ?? 0} body</td><td>${v.luck} of ${v.luckMax}</td><td>${v.hum} of ${v.humMax}</td><td>${esc(personName(c.owner ?? me()))}</td>${canEdit(c) && c.owner === me() ? `<td><button type="button" class="linklike" data-do="out:${c.id}">Take out</button></td>` : '<td></td>'}</tr>`; };
  return `<nav class="cpr-crumb" aria-label="Where you are"><a href="#/cpr/campaigns">Campaigns</a></nav><header class="cpr-head"><h1 class="cpr-spray c-cyan"><span>${esc(camp.d.name)}</span></h1><p class="lede">${gm ? 'You run it.' : `${esc(personName(camp.owner))} runs it.`} ${(camp.d.who || []).length ? `Players: ${esc(camp.d.who.map(personName).join(', '))}.` : 'Nobody is invited yet.'}${camp.d.over ? ' It’s finished.' : ''}</p><div class="cpr-line"><a class="btn primary" href="#/cpr/c/${camp.id}">Open the city</a><a class="btn" href="#/cpr/c/${camp.id}/list">Everything as a list</a><a class="btn" href="#/cpr/campaigns/${camp.id}/together">Our notes</a>${gm ? '<button type="button" class="btn" data-do="people">Name and players</button>' : ''}</div></header>
    ${offered(camp) ? offerHtml(camp) : ''}${gm && camp.d.heir ? `<p class="cpr-box c-sodium">You offered this campaign to ${esc(personName(camp.d.heir))}. It moves when they say yes. <button type="button" class="linklike" data-do="keep">Keep it after all</button></p>` : ''}
    <section><h2>The crew</h2>${crew.length ? `<div class="cpr-scroll" tabindex="0"><table class="cpr-tab cc-crew"><thead><tr>${['Handle', 'Role', 'HP', 'Armor SP', 'LUCK', 'Humanity', 'Player', ''].map(h => `<th scope="col">${h || '<span class="sr">Change</span>'}</th>`).join('')}</tr></thead><tbody>${crew.map(row).join('')}</tbody></table></div>` : '<p>Nobody has brought a character yet.</p>'}
      <p class="cpr-line">${free.length ? `<label>Bring one of yours <select data-join><option value="">Choose…</option>${free.map(c => `<option value="${c.id}">${esc(nick(c))}</option>`).join('')}</select></label>` : ''}<a class="btn small" href="#/cpr/crew/new?c=${camp.id}">Make a character</a></p></section>
    <div class="cpr-two" style="margin-top:2.4rem"><section class="cpr-box c-pink"><h2>Latest rolls</h2>${rolls.length ? `<ul class="cc-rolls">${rolls.map(r => `<li class="${r.d.sh === 'crew' ? '' : 'hush'}"><b>${esc(r.d.who || 'Someone')}</b> ${esc(r.d.title || '')}: ${esc(r.d.said || '')}${r.d.sh === 'crew' ? '' : ' (only you)'}</li>`).join('')}</ul>` : '<p>Rolls from the sheets in this campaign show up here for everyone.</p>'}<p><button type="button" class="btn small" data-do="dice">Just roll dice</button></p></section>
      <section class="cpr-box c-violet"><h2>Session notes</h2>${gm ? '<p><button type="button" class="btn small" data-do="night">Write up a session</button></p>' : ''}${nights.map(n => `<article class="cc-night"><h3>${esc(n.d.name || day(n.d.when))}</h3>${n.d.name ? `<p class="hint">${esc(day(n.d.when))}</p>` : ''}${md(n.d.text)}${gm ? `<p>${`<button type="button" class="ct-eye${shown(camp, n).open ? ' on' : ''}" data-do="showit:${n.id}">${shown(camp, n).open ? 'Everyone reads it' : 'Only you: show it'}</button>`}<button type="button" class="linklike" data-do="night:${n.id}">Change</button></p>` : ''}</article>`).join('') || (gm ? '' : '<p>The GM hasn’t written one yet.</p>')}</section></div>
    <section style="margin-top:2.4rem"><h2>Your own notes</h2><textarea data-mine rows="6" maxlength="19000" style="width:100%" aria-label="Your own notes. Only you see them.">${esc(own?.d.text || '')}</textarea><p class="hint">Only you see these.</p></section>
    <p class="cpr-line" style="margin-top:2.4rem">${gm ? `<button type="button" class="btn small" data-do="over">${camp.d.over ? 'Open it again' : 'It’s finished'}</button>${(camp.d.who || []).length && !camp.d.heir ? '<button type="button" class="btn small" data-do="hand">Let somebody else run it</button>' : ''}<button type="button" class="btn small danger" data-do="del">Delete the campaign</button>` : '<button type="button" class="btn small danger" data-do="leave">Leave the campaign</button>'}</p>`;
}
async function doIt([verb, a], camp) {
  if (verb === 'new') return begin(); if (verb === 'take') { const old = campOf(a), id = old && takeOver(old); if (id) { say('It’s yours now.'); location.hash = `#/cpr/campaigns/${id}`; } else say('It hasn’t all arrived yet. Try again in a moment.'); return; } if (verb === 'dice') return void tray(); if (!camp) return;
  if (verb === 'people') { const f = await ask('Name and players', `<label>Name <input name="name" maxlength="60" required value="${esc(camp.d.name)}"></label>${invite(camp.d.who || [])}`); if (!f) return; const known = guests().map(p => p.id), who = [...(camp.d.who || []).filter(x => !known.includes(x)), ...f.getAll('who').map(Number)]; change(camp.id, { who, name: val(f, 'name') || camp.d.name }); seats(); settle(campOf(camp.id)); tidyUp(); return; }
  if (verb === 'out') { const c = chars().find(x => x.id === a); if (c) saveChar({ ...c, camp: '' }); return; } if (verb === 'over') return change(camp.id, { over: !camp.d.over }); if (verb === 'keep') return callBack(camp);
  if (verb === 'showit') { const n = book.get(a); return share(camp, a, shown(camp, n).open ? 'none' : 'crew'); }
  if (verb === 'night') { const n = a && book.get(a), f = await ask(n ? 'Change the write-up' : 'What happened this session?', `<label>Heading <input name="name" maxlength="100" value="${esc(n?.d.name || '')}"></label><label>What happened <textarea name="text" rows="10" maxlength="19000" required autofocus>${esc(n?.d.text || '')}</textarea></label>${n ? '' : '<label class="tick"><input type="checkbox" name="show" checked> The players can read it</label>'}`, { wide: true, more: n ? '<button class="btn danger" value="bin" formnovalidate>Delete it</button>' : '' }); if (!f) return; if (f.button === 'bin') { book.remove(n.id, { undo: false }); return; } if (n) change(n.id, { name: val(f, 'name'), text: val(f, 'text') }); else { put('session', camp, { name: val(f, 'name'), text: val(f, 'text'), when: Date.now() }, { sh: f.get('show') ? 'crew' : 'none' }); } return; }
  if (verb === 'hand') { const f = await ask('Let somebody else run it', `<fieldset><legend>Who?</legend>${(camp.d.who || []).map((p, i) => `<label class="tick"><input type="radio" name="p" value="${p}" ${i ? '' : 'checked'}> ${esc(personName(p))}</label>`).join('')}</fieldset><p>They get everything in it, your secrets too. It moves when they say yes, and from then on you’re a player.</p>`, { yes: 'Offer it' }); if (f) { handOver(camp, Number(f.get('p'))); say(`${personName(Number(f.get('p')))} sees the offer on the campaigns page.`); } return; }
  if (verb === 'leave' && await ask(`Leave ${camp.d.name}?`, '<p>Your characters come with you. The GM can invite you again.</p>', { yes: 'Leave', danger: true })) { leaveCamp(camp); location.hash = '#/cpr/campaigns'; return; }
  if (verb === 'del' && await ask(`Delete ${camp.d.name}?`, '<p>The city, the jobs, your secrets and the notes go with it. Characters stay with their players. This can’t be undone.</p>', { yes: 'Delete it', danger: true })) { removeCamp(camp); location.hash = '#/cpr/campaigns'; }
}
