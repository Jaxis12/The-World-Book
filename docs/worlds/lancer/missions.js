// Missions: a campaign is a skyline, and the sky burns where the fighting is now. The pages; what a press does is in missionskit.js, the pop-ups are in missionsforms.js.
//   #/ln/missions   your campaigns     #/ln/missions/<camp>   all its missions: played, now, next     #/ln/missions/<camp>/<mission>   one mission, step by step
//   ?step=brief|prep|ground|debrief|down   which step is open      ?beat=<id>   which beat      ?as=crew   the game master looks as the crew does
// setUp(camp, missionEntryId, { node, up }) is for the galaxy too: a published mission with its beats, hidden.
import { esc } from '../../js/shared/text.js';
import { book } from '../../js/shared/saved.js';
import { calm, icon, say } from '../../js/shared/ui.js';
import { LN, brief, fleetThing, get, grid, href, linkTo, md, nameOf, pageTag, picOf, plural } from './data.js';
import { campOf, camps, change, isGm, me, personName, secretOf, share, signedIn } from './store.js';
import { mechOf } from './rules.js';
import { chip, crumb, empty, kv, page, sheet, tabs } from './look.js';
import * as K from './missionskit.js';
import { DO } from './missionsforms.js';

export { setUp } from './missionskit.js';
const STEPS = [['brief', 'Briefing'], ['prep', 'Preparation'], ['ground', 'Boots on the ground'], ['debrief', 'Debrief'], ['down', 'Downtime']];
const KIND = { Briefing: 'A briefing', Beat: 'A scene', Combat: 'A fight', Choice: 'A choice', Downtime: 'Time between missions' };
const at = (camp, m = '', q = {}) => { const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v)).toString(); return `#/ln/missions/${camp.id}${m ? `/${m}` : ''}${s ? `?${s}` : ''}`; };
const read = t => md(String(t || '').replace(/^>\s*$/gm, '')), b = (act, words, id = '', cls = 'small') => `<button type="button" class="btn ${cls}" data-do="${act}"${id ? ` data-id="${esc(id)}"` : ''}>${words}</button>`;
let off = null, here = null, queued = false;

// ------------------------------------------------------------------ the skyline: the same town for the same campaign, drawn from its name
const seed = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 2147483647; return h || 7; };
export function land(name) {
  let r = seed(name), out = ''; const n = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (const [c, base, high, wide] of [['a', 150, 120, 46], ['b', 185, 105, 62], ['c', 235, 95, 80]]) {
    let d = 'M0 420', x = 0; while (x < 1440) { const y = Math.round(base - n() * high), q = Math.round(wide * (.4 + n())); d += `L${x} ${y}`; if (n() > .7) d += `H${Math.round(x + q * .3)}V${y - 34}h${Math.max(3, Math.round(q * .08))}V${y}`; if (n() > .65) d += `L${Math.round(x + q * .5)} ${y}l${Math.round(q * .12)} 26 ${Math.round(q * .2)} -10`; d += `L${x + q} ${y + (n() > .6 ? 22 : 0)}`; x += q; } out += `<path class="${c}" d="${d}V420z"/>`;
  }
  return `<svg class="ms-land" viewBox="0 0 1440 420" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`;
}
/** The row under the skyline. l: [{ name, says, href, on, state, hid, more }] */
const frieze = (l, words) => `<ol class="ms-row" aria-label="${esc(words)}">${l.map(x => `<li class="is-${x.state || 'next'}${x.on ? ' on' : ''}"${x.now ? ' data-fire' : ''}><a href="${esc(x.href)}"${x.on ? ' aria-current="true"' : ''}><b>${esc(x.name)}</b><span>${x.says}</span>${x.hid ? `<span class="ms-hid">${icon('shut')} Hidden</span>` : ''}</a>${x.more || ''}</li>`).join('')}</ol>`;
/** Puts the skyline behind the heading and the fire over what's going on. fire: false = nothing burns, only the last light. */
function horizon(root, name, fire) {
  const sky = root.querySelector('.ln-sky'); sky.innerHTML = land(name); root.querySelector('.ln-head').append(sky); root.classList.toggle('out', !fire);
  const row = root.querySelector('.ms-row'), on = row?.querySelector('[data-fire]') || row?.querySelector('.on'), aim = () => { if (!row?.isConnected) return; const w = root.clientWidth, r = on?.getBoundingClientRect(), x = r ? r.left + r.width / 2 - root.getBoundingClientRect().left : w * .7; root.style.setProperty('--at', `${Math.round(Math.max(8, Math.min(92, w < 801 ? 50 : x / w * 100)))}%`); };
  const pick = row?.querySelector('.on'); if (pick && row.scrollWidth > row.clientWidth) row.scrollLeft = pick.offsetLeft - row.offsetLeft - (row.clientWidth - pick.offsetWidth) / 2; aim(); row?.addEventListener('scroll', aim, { passive: true }); document.fonts?.ready.then(aim);
}

// ------------------------------------------------------------------ small pieces
const bookSays = (list, id, open = false) => { const x = get(list, id); return x ? `<details class="ms-book"${open ? ' open' : ''}><summary>What the book says about it: ${esc(nameOf(x))}</summary><div class="ln-text">${read(x.text)}<p class="ln-page">${esc(pageTag(x))}</p></div></details>` : ''; };
/** A clock as a circle cut in pieces. */
function dial(c) {
  const n = Math.max(1, c.d.size || 1), f = Math.min(n, c.d.full || 0), p = a => [50 + 46 * Math.sin(a * 2 * Math.PI), 50 - 46 * Math.cos(a * 2 * Math.PI)].map(v => v.toFixed(2)).join(' ');
  if (n === 1 || n > 40) return `<svg class="ms-dial" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle class="f" cx="50" cy="50" r="23" pathLength="100" style="stroke-dasharray:${f / n * 100} 100"/></svg>`;
  return `<svg class="ms-dial" viewBox="0 0 100 100" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<path${i < f ? ' class="on"' : ''} d="M50 50L${p(i / n)}A46 46 0 ${n < 2 ? 1 : 0} 1 ${p((i + 1) / n)}z"/>`).join('')}</svg>`;
}
const clockRow = (c, gm) => `<li>${dial(c)}<div><b>${esc(c.d.name || 'A clock')}</b><span>${c.d.full >= c.d.size ? 'Full: it happens' : `${c.d.full} of ${c.d.size}`}${gm && !K.shown(c) ? ' · hidden' : ''}</span>${gm ? `<div class="ms-btns"><button type="button" class="btn small" data-do="tick" data-id="${c.id}" data-by="-1" aria-label="${esc(c.d.name)}: one less"${c.d.full ? '' : ' disabled'}>−</button><button type="button" class="btn small" data-do="tick" data-id="${c.id}" data-by="1" aria-label="${esc(c.d.name)}: one more"${c.d.full >= c.d.size ? ' disabled' : ''}>+</button>${b(K.shown(c) ? 'hide' : 'show', K.shown(c) ? 'Hide' : 'Show', c.id)}${b('editclock', 'Change', c.id)}</div>` : ''}</div></li>`;
const clocks = (l, gm, mission = '') => (l.length || gm ? `<section class="ms-clocks"><h2>${mission ? 'Clocks of this mission' : 'Clocks of the campaign'}</h2>${l.length ? `<ul>${l.map(c => clockRow(c, gm)).join('')}</ul>` : '<p class="hint">Something is getting closer: a rescue, an attack, a deadline. Cut it in pieces and fill them in as the story moves.</p>'}${gm ? b('addclock', 'New clock', mission) : ''}</section>` : '');
const words = (camp, m, step, title, ask) => { const l = K.wordsOf(camp, m.id, step), names = new Map(K.crewNow(camp).map(c => [c.id, c.callsign || c.name || 'A pilot'])); return `<section><h2>${title}</h2>${l.length ? `<ul class="ms-words">${l.map(w => `<li><b>${esc(names.get(w.d.who) || personName(w.owner))}</b>${w.d.ref ? ` <span>${linkTo('actions', w.d.ref, w.d.what)}</span>` : ''}<div>${read(w.d.text)}</div>${w.owner === me() ? b('dropword', 'Take away', w.id) : ''}</li>`).join('')}</ul>` : ''}${b('word', ask, step)}</section>`; };
const crewRows = (camp, f) => { const l = K.crewNow(camp); return l.length ? `<ul class="ln-rows ms-crew">${l.map(c => `<li><a href="#/ln/pilot/${esc(c.id)}"><b>${esc(c.callsign || c.name || 'No name yet')}</b><span>${f(c)}</span></a></li>`).join('')}</ul>` : '<p class="hint">Nobody has put a pilot in this campaign yet. Each player does that on their own pilot’s page.</p>'; };

// ------------------------------------------------------------------ all your campaigns
function homePage(site) {
  const l = signedIn() ? camps() : [], on = l.filter(c => !c.d.over), past = l.filter(c => c.d.over);
  const band = c => { const ms = K.missionsOf(c).filter(m => isGm(c) || K.shown(m)), m = K.current(ms), i = ms.indexOf(m), done = ms.filter(x => x.d.state === 'done').length, now = m?.d.state === 'now'; return `<li class="${now ? 'burns' : 'quiet'}" style="--at:${ms.length ? Math.round((i + 1) / (ms.length + 1) * 100) : 70}%"><a href="${at(c)}"><span class="ms-strip" aria-hidden="true">${land(c.id)}</span><b>${esc(c.d.name || 'A campaign')}</b><span>${!ms.length ? (isGm(c) ? 'No missions yet. Make the first one.' : 'No mission yet. Your GM will show you the first one.') : now ? `The fighting is in ${esc(m.d.name)}` : m.d.state === 'done' ? `${plural(done, 'mission')} played` : `Next: ${esc(m.d.name)}`}</span></a></li>`; };
  const how = `<div class="ln-cols"><section class="ln-panel"><h2>What a mission is</h2><div class="ln-text"><p>A mission is one job with one aim: get someone out, hold a place, find out what happened. It gives your sessions their shape.</p><ol><li><b>Briefing.</b> You hear what’s going on, decide what you want out of it, and learn what’s at stake.</li><li><b>Preparation.</b> Everyone picks a mech and gear, and the reserves they bring along.</li><li><b>Boots on the ground.</b> You land in the middle of it: scenes, choices and fights, one after another.</li><li><b>Debrief.</b> Whoever made it back goes up a License Level, won or lost.</li><li><b>Downtime.</b> Your pilots live their lives and get ready for the next one.</li></ol></div></section>
    <section class="ln-panel"><h2>How to start</h2><div class="ln-text">${on.length ? '<p>Open a campaign above. If you’re its GM, you make the missions there and show them to your crew one by one.</p>' : '<p>Missions belong to a campaign. Whoever starts one is its game master, the GM, and anybody can.</p><p>Playing in somebody else’s? Then it shows up here as soon as they invite you.</p>'}</div><p><a class="btn primary" href="#/ln/galaxy">${on.length ? 'Your campaigns in the galaxy' : 'Start a campaign'}</a></p></section></div>${bookSays('rules', 'structure-of-play')}`;
  const root = page(site, { title: 'Missions', cls: 'ln-ms ms-home', lede: on.length ? '<p>The sky burns where the fighting is.</p>' : '<p>One job at a time, from the briefing to the way home.</p>', body: `${on.length ? `<ul class="ms-bands">${on.map(band).join('')}</ul>` : ''}${how}${past.length ? `<section><h2>Campaigns that are over</h2><ul class="ln-rows">${past.map(c => `<li><a href="${at(c)}"><b>${esc(c.d.name || 'A campaign')}</b><span>${plural(K.missionsOf(c).filter(m => m.d.state === 'done').length, 'mission')} played</span></a></li>`).join('')}</ul></section>` : ''}` });
  if (!on.length) horizon(root, 'missions', false); else root.classList.add('banded'); return root;
}

// ------------------------------------------------------------------ one campaign
function boardPage(site, camp, q) {
  const own = isGm(camp), gm = own && q.get('as') !== 'crew', all = K.missionsOf(camp), l = gm ? all : all.filter(K.shown), cur = K.current(l), as = q.get('as') === 'crew' && own ? 'crew' : '', series = gm ? K.seriesOf(camp) : K.seriesOf(camp).filter(K.shown), burning = cur?.d.state === 'now';
  const says = m => (m.d.state === 'done' ? 'Played' : m.d.state === 'now' ? 'Going on now' : m === cur ? 'Next' : 'Later');
  const root = page(site, { title: camp.d.name || 'A campaign', cls: 'ln-ms', crumbs: crumb('#/ln/missions', 'All campaigns') + crumb(`#/ln/galaxy/${camp.id}`, 'On the star map'), lede: `<p>${!l.length ? (gm ? 'No missions yet.' : 'Your GM hasn’t shown a mission yet.') : burning ? `The fighting is in ${esc(cur.d.name)}.` : cur.d.state === 'done' ? 'Everything here has been played.' : `Next: ${esc(cur.d.name)}.`}</p>`,
    tools: own ? as ? `<a class="btn" href="${at(camp)}">Back to your own view</a>` : `${b('addmission', 'New mission', '', l.length ? '' : 'primary')}${K.published(camp).length ? b('published', 'Set up a published one', '', '') : ''}${K.helpers(camp).length ? b('roll', 'Roll one up', '', '') : ''}${l.length ? `<a class="btn" href="${at(camp, '', { as: 'crew' })}">Look as the crew</a>` : ''}` : '',
    body: `${l.length ? frieze(l.map(m => ({ name: m.d.name || 'No name yet', says: says(m), href: at(camp, m.id, { as }), on: m === cur, now: m === cur && burning, state: m.d.state, hid: gm && !K.shown(m) })), 'Missions, in order') : ''}
    <div class="ms-under">${cur ? `<section class="ln-text"><h2>${esc(cur.d.name || 'No name yet')}</h2>${cur.d.goal ? `<p><b>The goal:</b> ${esc(brief(cur.d.goal, 240))}</p>` : ''}${cur.d.brief ? `<p>${esc(brief(cur.d.brief, 420))}</p>` : gm ? '<p class="hint">It has no briefing yet.</p>' : ''}<p><a class="btn primary" href="${at(camp, cur.id, { as })}">${cur.d.state === 'now' ? 'Go on with it' : cur.d.state === 'done' ? 'Look back at it' : gm ? 'Get it ready' : 'Read the briefing'}</a></p></section>`
    : gm ? '<section class="ln-text"><h2>The first mission</h2><p>Give it a goal and something at stake. Then add what happens in it, beat by beat. Your crew sees nothing of it until you show it.</p></section>' : ''}
    ${clocks(K.clocksOf(camp).filter(c => gm || K.shown(c)), gm)}</div>
    ${series.length ? `<section><h2>${gm ? 'About the published series' : 'The series'}</h2><ul class="ln-rows ms-crew">${series.map(m => `<li><a href="${at(camp, m.id, { as })}"><b>${esc(m.d.name)}</b><span>${gm ? 'What the book tells you before you start' : 'What it’s about'}</span></a></li>`).join('')}</ul></section>` : ''}
    ${l.some(m => m.d.state === 'done' && m.d.outcome) ? `<section class="ln-text"><h2>How it went so far</h2>${l.filter(m => m.d.state === 'done' && m.d.outcome).map(m => `<h3>${esc(m.d.name)}</h3>${read(m.d.outcome)}`).join('')}</section>` : ''}` });
  horizon(root, camp.id, burning); return root;
}

// ------------------------------------------------------------------ one mission
const secretBox = (title, html) => (html ? `<section class="ms-only"><h3>${title}</h3><div class="ln-text">${html}</div></section>` : '');
function briefStep(camp, m, gm, s) {
  const has = m.d.brief || m.d.goal || m.d.stakes;
  return `<div class="ms-two"><div class="ln-text">${gm ? `<p class="hint">${K.shown(m) ? 'Your crew reads this.' : 'Your crew will read this once you show the mission. Look it over first.'}</p>` : ''}${has ? '' : gm ? '<p>Nothing written yet. What do they know when it starts?</p>' : '<p>Your GM will tell you what this one is about.</p>'}${read(m.d.brief)}${m.d.goal ? `<h2>The goal</h2>${read(m.d.goal)}` : ''}${m.d.stakes ? `<h2>What’s at stake</h2>${read(m.d.stakes)}` : ''}${m.d.ll !== undefined && m.d.ll !== '' ? `<p class="hint">Made for pilots at LL${esc(m.d.ll)}.</p>` : ''}</div>
    <aside>${gm ? `<div class="ms-btns">${b(K.shown(m) ? 'hide' : 'show', K.shown(m) ? 'Hide it from the crew' : 'Show it to the crew', m.id, K.shown(m) ? 'small' : 'primary')}${b('editmission', 'Write the briefing', m.id)}</div><p class="hint">A briefing settles three things: what’s going on, what the players want to get done, and what happens if they don’t.</p>` : ''}${bookSays('rules', 'stage-one-briefing')}${bookSays('rules', 'stakes')}</aside></div>
    ${gm ? `${secretBox('Only you: the briefing as the book has it', s.briefing && read(s.briefing))}${secretBox('Only you: what’s at stake', s.stakes && read(s.stakes))}${secretBox('Only you: about this mission', [s.follows && !K.madeFrom(camp, s.follows) ? `<p>This one goes on from ${esc(nameOf(get('missions', s.follows)) || 'an earlier series')}.</p>` : '', read(s.text), s.opening ? `<h3>How it opens</h3>${read(s.opening)}` : '', s.ending ? `<h3>How it ends</h3>${read(s.ending)}` : ''].join(''))}${s.from ? `<p class="ln-page">${esc(s.from)}</p>` : ''}` : ''}`;
}
const bring = c => { const mech = mechOf(c), rs = c.reserves.filter(r => !r.used); return `${mech ? `Flies ${esc(mech.name || nameOf(get('frames', mech.frame)) || 'a mech')}` : 'No mech yet'}. ${rs.length ? `Reserves: ${rs.map(r => esc(r.name)).join(', ')}` : 'No reserves'}`; };
function prepStep(camp, m, gm) {
  return `<div class="ms-two"><div><h2>What the crew brings</h2>${crewRows(camp, bring)}${words(camp, m, 'prep', 'Plans', 'Write down a plan')}</div>
    <aside>${gm ? `<div class="ms-btns">${b('reserve', 'Give a reserve', '', 'primary')}</div><p class="hint">Settle the reserves before the mission starts, so that nobody has to argue later about what they have with them.</p>` : '<p>Pick the mech, the armor and the weapons you take along on your own pilot’s page. Reserves come from downtime and from your GM.</p>'}
    <h3>Before you leave</h3><ul class="ms-ask"><li>Who leads, and who watches whose back?</li><li>What do you do when it goes wrong?</li><li>Can you repair and print out there, or is what you carry all you have?</li></ul>${bookSays('rules', 'stage-two-preparation')}${bookSays('rules', 'stage-three-reserves')}${bookSays('rules', 'access-to-printers')}</aside></div>`;
}
/** The foes of a beat, wave by wave, as the entry lists them. */
export function foes(l, fleet = false) {
  if (!l?.length) return ''; const list = fleet ? 'shipnpcs' : 'npcs', name = (k, id) => nameOf(get(k, id)) || String(id).split('--').pop().replace(/-/g, ' '), waves = new Map(); for (const e of l) { const w = e.wave || ''; if (!waves.has(w)) waves.set(w, []); waves.get(w).push(e); }
  const one = e => { const extra = (e.options || []).map(o => name('features', o)), tp = (e.templates || []).map(t => linkTo(fleet ? 'shipnpcs' : 'templates', t)); return `<li>${e.join ? `${esc(e.join)} ` : ''}<b>${esc(e.count || '')}</b> ${e.npc ? linkTo(list, e.npc) : esc(e.kind || e.printed || e.name || 'Somebody')}${e.name && e.npc ? ` (${esc(e.name)})` : ''}${tp.length ? `, ${tp.join(', ')}` : ''}${extra.length ? `<span>${esc(extra.join(', '))}</span>` : ''}${e.if ? `<span>${esc(e.if)}</span>` : ''}</li>`; };
  return [...waves].map(([w, es]) => { const by = [...new Set(es.map(e => e.pcs || 0))].sort((a, z) => a - z); return `${w ? `<h4>${esc(w)}</h4>` : ''}${by.map((n, i) => `${n && by.length > 1 ? `<p class="ms-for">${i ? `With ${n} pilots, also` : `For ${n} pilots`}</p>` : ''}<ul class="ms-foes">${es.filter(e => (e.pcs || 0) === n).map(one).join('')}</ul>`).join('')}`; }).join('');
}
function fightBox(camp, x, s) {
  if (x.d.kind !== 'Combat' && !s.enemies?.length) return ''; const si = s.sitrep && get('sitreps', s.sitrep), there = x.d.fight && book.get(x.d.fight);
  return `<section class="ms-fight"><h3>The fight</h3>${kv([['Sitrep', si ? linkTo('sitreps', s.sitrep) : s.sitrep ? esc(s.sitrep) : ''], ['Rounds', esc(s.rounds || si?.rounds || '')], ['Bonus objective', [s.objectives || []].flat().map(o => (o.name ? esc(o.name) : linkTo('objectives', o))).join(', ')], ['Battlefield', [s.environments || []].flat().map(o => linkTo('environments', o)).join(', ')]])}${foes(s.enemies, s.fleet)}<div class="ms-btns">${s.fleet ? '<a class="btn primary" href="#/ln/fleet">To the fleet battles</a>' : there ? `<a class="btn primary" href="#/ln/fight/${esc(x.d.fight)}">Go on with the fight</a>` : b('fight', 'Start this fight', x.id, 'primary')}${b('foes', 'Change it', x.id)}</div></section>`;
}
function groundStep(camp, m, gm, s0, l, x, as) {
  if (!l.length) return `<div class="ln-text">${gm ? '<p>Nothing happens in it yet. A mission is a row of beats: a scene, a choice, a fight, a moment to rest. Three or four fights are plenty between one full repair and the next.</p>' : '<p>You haven’t landed yet.</p>'}${gm ? b('addbeat', 'Add the first beat', m.id, 'primary') : ''}</div>${bookSays('rules', 'stage-four-boots-on-the-ground')}`;
  const s = (gm && secretOf(x.id)) || {}, to = gm ? K.leads(camp, x.id) : [], from = K.leadsHere(camp, x.id), clock = x.d.clock && book.get(x.d.clock), aloud = gm && !x.d.text ? K.readAloud(s.text) : '', pic = gm && s.ref && picOf(s.ref), link = y => at(camp, y.d.at, { step: 'ground', beat: y.id, as });
  const state = x.d.state === 'done' ? 'Played' : x.d.state === 'now' ? 'You’re here now' : 'Still to come', i = l.indexOf(x);
  return `<div class="ms-two"><div><p class="ms-kind">${KIND[x.d.kind] || 'A scene'}. ${state}.</p><h2 class="ms-big">${esc(x.d.name || 'No name yet')}</h2>
    ${gm ? `<div class="ms-btns">${x.d.state === 'now' ? b('finish', 'This is done', x.id, 'primary') : x.d.state === 'done' ? b('again', 'Not done after all', x.id) : b('start', 'The crew is here now', x.id, 'primary')}${b(K.shown(x) ? 'hide' : 'show', K.shown(x) ? 'Hide it' : 'Show it', x.id)}</div>` : ''}
    ${x.d.text ? `<div class="ln-text">${gm ? `<p class="hint">${K.shown(x) ? 'Your crew reads this:' : 'Your crew will read this:'}</p>` : ''}${read(x.d.text)}</div>` : gm ? '' : '<p>Your GM tells you what happens.</p>'}
    ${pic?.pic ? `<img class="ms-pic" src="${pic.pic}" width="${pic.w}" height="${pic.h}" alt="Picture for ${esc(x.d.name)}">` : ''}${gm ? secretBox('Only you', read(s.text)) : ''}${gm && s.from ? `<p class="ln-page">${s.was && s.was !== x.d.name ? `${esc(s.was)}, ` : ''}${esc(s.from)}</p>` : ''}</div>
    <aside>${gm ? `${aloud ? `<div class="ms-btns">${b('aloud', 'Give the crew the words to read aloud', x.id)}</div>` : ''}${fightBox(camp, x, s)}
    <section><h3>Where it leads</h3>${to.length ? `<ul class="ms-leads">${to.map(({ l: k, it }) => `<li><a href="${link(it)}">${esc(it.d.name || 'No name yet')}</a><span>${K.shown(it) ? 'The crew knows it.' : k.auto ? 'Appears by itself when this is done.' : 'Waits until you show it.'}</span>${K.shown(it) ? '' : b('show', 'Show it now', it.id)}</li>`).join('')}</ul>` : '<p class="hint">Nowhere yet.</p>'}${b('leads', 'Choose where it leads', x.id)}</section>
    ${from.length ? `<section><h3>What leads here</h3><p>${from.map(y => `<a href="${link(y)}">${esc(y.d.name)}</a>`).join(', ')}</p></section>` : ''}${clock ? `<section class="ms-clocks"><ul>${clockRow(clock, true)}</ul></section>` : ''}
    <section><h3>Change it</h3><div class="ms-btns">${b('editbeat', 'Write', x.id)}<button type="button" class="btn small" data-do="move" data-id="${x.id}" data-by="-1"${i ? '' : ' disabled'}>Earlier</button><button type="button" class="btn small" data-do="move" data-id="${x.id}" data-by="1"${i < l.length - 1 ? '' : ' disabled'}>Later</button>${b('drop', 'Delete', x.id)}${b('addbeat', 'Add a beat', m.id)}</div></section>`
    : `${x.d.fight && book.get(x.d.fight) ? `<p><a class="btn primary" href="#/ln/fight/${esc(x.d.fight)}">To the fight</a></p>` : ''}${clock && K.shown(clock) ? `<section class="ms-clocks"><ul>${clockRow(clock, false)}</ul></section>` : ''}`}</aside></div>${x.d.kind === 'Combat' ? '' : bookSays('rules', 'making-skill-checks')}`;
}
function debriefStep(camp, m, gm) {
  const up = m.d.leveled || [], crew = K.crewNow(camp).filter(c => !c.dead), mine = crew.filter(c => c.owner === me() && up.includes(c.id));
  return `<div class="ms-two"><div>${m.d.outcome ? `<div class="ln-text"><h2>How it ended</h2>${read(m.d.outcome)}</div>` : ''}<h2>Level up</h2>${mine.map(c => `<p><b>${esc(c.callsign || c.name || 'Your pilot')} is at LL${c.ll} now.</b> <a class="btn primary" href="#/ln/pilot/${esc(c.id)}/build">Choose what you gained</a></p>`).join('')}
    <p>${up.length ? '' : 'Whoever survives a mission goes up one License Level, won or lost.'}</p>${crew.length ? `<ul class="ms-leads">${crew.map(c => `<li><a href="#/ln/pilot/${esc(c.id)}/build">${esc(c.callsign || c.name || 'No name yet')}</a><span>LL${c.ll}${up.includes(c.id) ? ', up from this mission' : ''}</span></li>`).join('')}</ul>` : '<p class="hint">Nobody has put a pilot in this campaign yet.</p>'}
    ${words(camp, m, 'debrief', 'What you’ll remember', 'Write something down')}</div>
    <aside>${gm ? `<div class="ms-btns">${m.d.state === 'done' ? b('undone', 'It isn’t over after all', m.id) : b('end', 'The mission is over', m.id, 'primary')}${b('outcome', 'Write how it ended', m.id)}</div>${crew.some(c => !up.includes(c.id)) ? `<div class="ms-btns">${b('levelup', 'The crew levels up', m.id, m.d.state === 'done' ? 'primary' : 'small')}</div>` : ''}<h3>Reserves</h3><p>They last as long as the mission. When it’s over, so are they.</p>${crew.some(c => c.reserves.length) ? b('clearreserves', 'Clear everybody’s reserves', m.id) : '<p class="hint">Nobody has any left.</p>'}` : ''}
    <h3>Talk it over</h3><ul class="ms-ask"><li>What went well, and what didn’t?</li><li>Which moment will you tell others about?</li><li>What does your pilot think of it all?</li></ul>${bookSays('rules', 'stage-five-ending-a-mission-and-debrief')}${gm ? bookSays('rules', 'rewards') : ''}</aside></div>`;
}
function downStep(camp, m, gm) {
  const acts = LN.actions.filter(a => a.kind === 'downtime' && (gm || !a.hid) && (!fleetThing(a) || camp.d.fleet));
  return `<div class="ms-two"><div><h2>Until the next one</h2><p class="ln-text">Usually each pilot gets to do one of these, or two when it’s a long wait. Roll it on your own pilot’s page. Besides that, play whatever scenes you like.</p>${acts.length ? `<ul class="ln-rows ms-crew">${acts.map(a => `<li><a href="${href('actions', a.id)}"><b>${esc(a.name)}</b><span>${esc(brief(a.text || a.effect, 150))}</span>${a.hid ? '<em>Only you see this one</em>' : ''}</a></li>`).join('')}</ul>` : ''}</div>
    <aside>${words(camp, m, 'down', 'What everyone did', 'Write what your pilot did')}${gm ? `<h3>For you</h3><div class="ms-btns">${b('reserve', 'Give a reserve')}</div><p class="hint">A good moment to fill in the clocks of the campaign.</p>${clocks(K.clocksOf(camp), true)}` : ''}${bookSays('rules', 'downtime')}${bookSays('rules', 'structured-and-freeform-play')}${bookSays('rules', 'reserves')}</aside></div>`;
}
function missionPage(site, camp, m, q) {
  const own = isGm(camp), as = own && q.get('as') === 'crew' ? 'crew' : '', gm = own && !as, s = (gm && secretOf(m.id)) || {}, node = m.d.node && book.get(m.d.node), back = crumb(at(camp, '', { as }), camp.d.name || 'The campaign') + (node && (gm || K.shown(node)) ? crumb(`#/ln/galaxy/${camp.id}/${node.id}`, `On the map: ${node.d.name || 'its place'}`) : '');
  if (m.d.series) { const parts = K.missionsOf(camp).filter(x => (gm ? secretOf(x.id)?.series === m.id : K.shown(x))); const root = page(site, { title: m.d.name, cls: 'ln-ms', crumbs: back, lede: `<p>${gm ? 'What to know before you run it.' : ''}</p>`, tools: gm ? `${b(K.shown(m) ? 'hide' : 'show', K.shown(m) ? 'Hide it from the crew' : 'Show it to the crew', m.id, '')}${b('drop', 'Delete the series', m.id, '')}` : '', body: `${frieze(parts.map(x => ({ name: x.d.name, says: x.d.state === 'done' ? 'Played' : x.d.state === 'now' ? 'Going on now' : 'To come', href: at(camp, x.id, { as }), state: x.d.state, on: x === K.current(parts), hid: gm && !K.shown(x) })), 'The missions of the series')}<div class="ln-text">${read(m.d.brief)}</div>${gm ? secretBox('Only you', read([s.text, s.opening].filter(Boolean).join('\n\n'))) : ''}` }); horizon(root, m.id, parts.some(x => x.d.state === 'now')); return root; }
  const all = K.beatsOf(camp, m.id), l = gm ? all : all.filter(K.shown), cur = l.find(x => x.d.state === 'now') || l.find(x => x.d.state !== 'done') || l.at(-1), x = l.find(y => y.id === q.get('beat')) || cur, step = STEPS.some(([k]) => k === q.get('step')) ? q.get('step') : q.get('beat') ? 'ground' : m.d.state === 'now' ? 'ground' : m.d.state === 'done' ? 'debrief' : 'brief', burning = m.d.state === 'now';
  const says = y => (y.d.state === 'done' ? 'Played' : y.d.state === 'now' ? (gm || !y.d.text ? KIND[y.d.kind] || 'A scene' : esc(brief(y.d.text, 90))) : KIND[y.d.kind] || 'A scene');
  const fight = y => { if (y.d.state !== 'now' || y.d.kind !== 'Combat') return ''; if (y.d.fight && book.get(y.d.fight)) return `<a class="btn primary small" href="#/ln/fight/${esc(y.d.fight)}">${gm ? 'Go on with the fight' : 'To the fight'}</a>`; return gm && !secretOf(y.id)?.fleet ? b('fight', 'Start this fight', y.id, 'primary small') : ''; };
  const root = page(site, { title: m.d.name || 'No name yet', cls: 'ln-ms', crumbs: back, lede: `<p>${m.d.goal ? esc(brief(m.d.goal, 170)) : burning ? 'The fire is where the fighting is.' : m.d.state === 'done' ? 'This one has been played.' : 'Not started yet.'}</p>`,
    tools: own ? as ? `<a class="btn" href="${at(camp, m.id, { step })}">Back to your own view</a>` : `${m.d.state === 'next' ? b('begin', 'Boots on the ground', m.id, 'primary') : ''}<button type="button" class="btn" data-do="missionmenu" data-id="${m.id}" aria-haspopup="menu">More</button>` : '',
    body: `${l.length ? frieze(l.map(y => ({ name: y.d.name || 'No name yet', says: says(y), href: at(camp, m.id, { step: 'ground', beat: y.id, as }), on: y === x, now: y === cur && burning && y.d.state === 'now', state: y.d.state, hid: gm && !K.shown(y), more: fight(y) })), 'What happens, in order') : ''}
    ${gm && !K.shown(m) ? `<p class="ms-note">Only you see this mission. ${b('show', 'Show it to the crew', m.id)}</p>` : ''}${tabs(STEPS, step, 'step')}
    <div class="ms-step" role="tabpanel">${{ brief: briefStep, prep: prepStep, debrief: debriefStep, down: downStep }[step]?.(camp, m, gm, s) ?? groundStep(camp, m, gm, s, l, x, as)}</div>${step === 'down' ? '' : clocks(K.clocksOf(camp, m.id).filter(c => gm || K.shown(c)), gm, m.id)}` });
  horizon(root, m.id, burning); return root;
}

// ------------------------------------------------------------------ presses, and drawing again when something changes
const top = () => { const y = scrollY, read = [...here.site.view.querySelectorAll('details[open] > summary')].map(x => x.textContent); draw(); for (const x of here.site.view.querySelectorAll('details > summary')) if (read.includes(x.textContent)) x.parentNode.open = true; scrollTo(0, y); };
/** Goes to another step or beat of the same page without jumping to the top. */
function turn(h) { history.replaceState(null, '', h); here.q = new URLSearchParams(h.split('?')[1] || ''); const f = document.activeElement?.dataset?.step; top(); if (f) here.site.view.querySelector(`[data-step="${f}"]`)?.focus({ preventScroll: true }); }
async function press(e) {
  const root = e.currentTarget, link = e.target.closest('a'), t = e.target.closest('[data-step], [data-do]'), camp = here.camp && campOf(here.camp);
  if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey && here.m) { const h = link.getAttribute('href') || ''; if (h.startsWith(`#/ln/missions/${here.camp}/${here.m}`) && h.includes('?') && location.hash.startsWith(`#/ln/missions/${here.camp}/${here.m}`)) { e.preventDefault(); turn(h); } return; }
  if (!t || !camp) return; if (t.dataset.step) { const q = new URLSearchParams(here.q); q.set('step', t.dataset.step); turn(at(camp, here.m, Object.fromEntries(q))); return; }
  const f = DO[t.dataset.do]; if (!f) return; const key = `[data-do="${t.dataset.do}"][data-id="${t.dataset.id || ''}"]${t.dataset.by ? `[data-by="${t.dataset.by}"]` : ''}`;
  try { const go = await f({ camp, id: t.dataset.id || '', by: Number(t.dataset.by) || 0, mission: here?.m ? book.get(here.m) : null, el: t, at }); if (go && here) location.hash = go; } catch (x) { console.error(x); say(`That didn’t work: ${x.message}`); }
  if (here && !root.isConnected && document.activeElement === document.body) here.site.view.querySelector(key)?.focus({ preventScroll: true });
}
function draw() {
  if (!here) return; const { site, q } = here, camp = here.camp && campOf(here.camp); let root;
  if (!here.camp) root = homePage(site); else if (!camp) root = page(site, { title: 'Missions', cls: 'ln-ms', body: empty('This campaign isn’t here any more, or it’s not one of yours.', '<p><a class="btn" href="#/ln/missions">All campaigns</a></p>') });
  else if (!here.m) root = boardPage(site, camp, q);
  else { const m = book.get(here.m), ok = m?.d.t === 'mission' && m.d.v === camp.id; root = ok ? missionPage(site, camp, m, q) : page(site, { title: 'Missions', cls: 'ln-ms', body: empty('This mission isn’t on the board. Maybe it was hidden again.', `<p><a class="btn" href="${at(camp)}">All missions</a></p>`) }); }
  root.addEventListener('click', press);
}
/** Not while somebody writes, and never between a press and its click. */
function again() { if (queued) return; queued = true; setTimeout(function go() { if (!here) { queued = false; return; } if (document.querySelector('dialog[open]') || document.activeElement?.closest?.('input, textarea, select')) { setTimeout(go, 600); return; } queued = false; calm(redo); }, 40); }
const redo = () => { if (!here) return; const a = document.activeElement, key = a?.dataset?.do && `[data-do="${a.dataset.do}"][data-id="${a.dataset.id || ''}"]${a.dataset.by ? `[data-by="${a.dataset.by}"]` : ''}`, x = document.querySelector('.ms-row')?.scrollLeft; top(); if (key) here.site.view.querySelector(key)?.focus({ preventScroll: true }); if (x) { const r = document.querySelector('.ms-row'); if (r) r.scrollLeft = x; } };
export async function view(parts, params, site) {
  const mine = (here = { camp: parts[2] || '', m: parts[3] || '', q: params || new URLSearchParams(), site }); await sheet('missions.css'); if (here !== mine) return;
  off?.(); off = book.listen(again); draw(); if (signedIn()) book.fresh(3000);
}
export function leave() { off?.(); off = null; here = null; }
