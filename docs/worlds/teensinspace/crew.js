// Characters: the list, making one step by step, and the sheet.
import { esc } from '../../js/shared/text.js';
import { ask, say } from '../../js/shared/ui.js';
import { book } from '../../js/shared/saved.js';
import { TS, STATS, DICE, get, md, long, nameOf, pageTag, plural, signed, windowPic } from './data.js';
import { fresh, statOf, traits, traitsOf, hybridSays, syncSpecies, buy, giveBack, sacrifice, restore, costOf, fixCost, tokenUses, START, again } from './rules.js';
import { chars, charOf, canEdit, saveChar, removeChar, campOf, camps, shipOf, act, tellRoll, newId, me, personName, signedIn } from './store.js';
import { rollWindow } from './dice.js';
import { priceText, askSet } from './look.js';
import { fan, filesHtml, openFile, showName, slotsHtml, tropeSays, wireDice, wireNames } from './picks.js';

let runs = 0;      // every maker and sheet has its own number: what an earlier one still listens to never reaches the next one

const line = c => [c.variant && nameOf('variants', c.variant), nameOf('species', c.species), c.variant === 'hybrid' && c.two && `and ${nameOf('species', c.two)}`, nameOf('tropes', c.trope)].filter(Boolean).join(' · ') || 'Not finished';
export const charCard = c => `<li><a href="#/ts/crew/${c.id}"><b>${esc(c.name || 'No name yet')}</b><span>${esc(line(c))}</span><small>${c.made ? `${plural(c.at, 'token')} · ${c.ip} IP` : 'Still being made'}${c.owner !== undefined && c.owner !== me() ? ` · ${esc(personName(c.owner))}` : ''}</small></a></li>`;

export function crewView(id, params, site) {
  if (!id) {
    site.setTitle('Characters'); const all = chars(), mine = all.filter(c => c.owner === me()), rest = all.filter(c => c.owner !== me());
    site.view.innerHTML = `<section class="page ts">${windowPic('crew')}<h1>Characters</h1><p class="lede">You start with ${START.ip} IP and ${START.credits} Credits.</p><p><a class="btn primary" href="#/ts/crew/new">Make a character</a></p>${mine.length ? `<ul class="ts-cards">${mine.map(charCard).join('')}</ul>` : '<p>You have no characters yet.</p>'}${rest.length ? `<h2>Other players’ characters</h2><ul class="ts-cards">${rest.map(charCard).join('')}</ul>` : ''}</section>`; return;
  }
  if (id === 'new') { const c = syncSpecies(fresh({ id: newId(), species: get('species', params?.get?.('species')) ? params.get('species') : '', trope: get('tropes', params?.get?.('trope')) ? params.get('trope') : '' })); return maker(c, site, true); }
  const c = charOf(id); if (!c) { site.setTitle('Character'); site.view.innerHTML = '<section class="page ts"><h1>No such character</h1><p>It may have been deleted, or it isn’t shared with you. <a href="#/ts/crew">All characters</a></p></section>'; return; }
  return !c.made && canEdit(c) ? maker(c, site, false, true) : sheet(c, site);
}

// ------------------------------------------------------------------ making one, step by step
const STEPS = ['Species', 'Trope', 'Dice', 'Flaw', 'Improvements', 'Questions', 'Name'];
/** on: going on with an unfinished one, at the first step that still asks for something. */
function maker(c, site, isNew = false, on1 = false) {
  const run = ++runs; let step = 0, saved = !isNew, open = c.species || TS.species[0]?.id || ''; site.setTitle('Make a character');
  const keep = () => { if (!saved) { saved = true; history.replaceState(null, '', `#/ts/crew/${c.id}`); } saveChar(c); };
  const says = () => [c.species ? hybridSays(c) || anyLeft(c) : 'Open a file and confirm it to pick a species.', c.trope ? '' : 'Pick a Trope.', '', c.flaw.trim() ? '' : 'Write down a Fatal Flaw.', '', '', c.name.trim() ? '' : 'Give them a name.'];
  if (on1) { const i = says().findIndex(Boolean); step = i < 0 ? STEPS.length - 1 : i; }
  const draw = () => {
    const s = says(), body = [species, trope, order, flaw, improve, questions, name][step], at = [...site.view.querySelectorAll('.ts-make [data-scroll]')].map(e => [e.dataset.scroll, e.scrollTop, e.scrollLeft]);
    site.view.innerHTML = `<section class="page ts ts-make" data-run="${run}"><p class="ts-crumb"><a href="#/ts/crew">Characters</a></p><h1>Make a character</h1><nav class="ts-steps" aria-label="Steps">${STEPS.map((n, i) => `<button type="button" data-step="${i}" ${i === step ? 'aria-current="step"' : ''} class="${s[i] ? '' : 'done'}">${i + 1}. ${n}</button>`).join('')}</nav>
      <div class="${step ? 'ts-panel' : ''}">${body(c, open)}</div><p class="ts-said" role="status">${esc(s[step])}</p><p class="ts-line">${step ? '<button type="button" class="btn" data-step="-">Back</button>' : ''}${step < 6 ? '<button type="button" class="btn primary" data-step="+">Next</button>' : `<button type="button" class="btn primary" data-finish ${s.some(Boolean) ? 'disabled' : ''}>Finish</button>${s.some(Boolean) ? `<span class="hint">Still to do: ${esc(s.filter(Boolean).join(' '))}</span>` : ''}`}${saved ? '<button type="button" class="btn small danger" data-del>Delete</button>' : ''}</p></section>`;
    if (!step) { wireNames(site.view); if (at.length) for (const [k, y, x] of at) { const e = site.view.querySelector(`[data-scroll="${k}"]`); if (e) { e.scrollTop = y; e.scrollLeft = x; } } else showName(site.view); }
    if (step === 2) wireDice(site.view, (a, b) => { const o = [...orderOf(c)], i = o.indexOf(a), j = o.indexOf(b); [o[i], o[j]] = [o[j], o[i]]; c.order = o.join() === get('tropes', c.trope)?.order.join() ? null : o; keep(); const y = scrollY; draw(); scrollTo(0, y); site.view.querySelector('.ts-said').textContent = `${STATS[a]} has the d${DICE[j]} now, ${STATS[b]} the d${DICE[i]}.`; });
  };
  draw(); const root = site.view.firstElementChild.parentElement;
  const on = (type, f) => { const h = e => { if (!root.querySelector(`.ts-make[data-run="${run}"]`)) return root.removeEventListener(type, h); f(e); }; root.addEventListener(type, h); };
  on('click', async e => {
    const b = e.target.closest('button'); if (!b || !b.closest('.ts-make')) return; const d = b.dataset;
    if ('del' in d) { if (await ask(`Delete ${c.name || 'this character'}?`, '<p>This can’t be undone.</p>', { yes: 'Delete', danger: true })) { removeChar(c); location.hash = '#/ts/crew'; } return; }
    if (d.step) { step = d.step === '+' ? step + 1 : d.step === '-' ? step - 1 : Number(d.step); draw(); window.scrollTo(0, 0); return; }
    if (d.view) { open = d.view; return openFile(root, open, fileOpts(c, open)); }
    if (d.species) { if (c.species !== d.species) c.answers = Object.fromEntries(Object.entries(c.answers).filter(([k]) => !k.startsWith('s'))); c.species = d.species; c.any = []; c.off = []; c.sym = null; if (c.two === c.species) c.two = ''; syncSpecies(c); }
    else if (d.trope) { c.trope = d.trope; c.order = null; c.answers = Object.fromEntries(Object.entries(c.answers).filter(([k]) => !k.startsWith('t'))); }
    else if ('tropeorder' in d) c.order = null;
    else if (d.buy) { const x = get('improvements', d.buy), pick = again(x) ? root.querySelector(`[data-pick="${d.buy}"]`).value.trim() : ''; const bad = buy(c, d.buy, pick); if (bad) return say(bad); } else if (d.back) giveBack(c, Number(d.back));
    else if ('finish' in d) { c.made = true; keep(); say(`${c.name} is ready.`); return sheet(charOf(c.id) || { ...c, owner: me() }, site); } else return;
    keep(); const y = scrollY; draw(); scrollTo(0, y); if (d.species) site.view.querySelector('.ts-file').scrollTop = 0;
  });
  on('change', e => {
    const t = e.target, d = t.dataset; if (!t.closest('.ts-make')) return;
    if (d.f) c[d.f] = t.value; else if (d.any) c.any[Number(d.any)] = t.value; else if (d.off) { c.off = t.checked ? c.off.filter(x => x !== d.off) : [...c.off, d.off]; syncSpecies(c); } else if (d.q) c.answers[d.q] = t.value; else if (d.sym) c.sym = t.value ? { stat: t.value } : null; else return;
    if (d.f === 'variant' && t.value !== 'hybrid') { c.two = ''; c.off = []; } if (['variant', 'two'].includes(d.f)) { c.off = []; syncSpecies(c); } keep();
    if (['variant', 'two'].includes(d.f) || d.off || d.any || d.sym) { const y = scrollY; draw(); scrollTo(0, y); } else root.querySelector('.ts-said').textContent = says()[step];
  });
}
const anyLeft = c => { const want = traitsOf(c).filter(t => t.any !== undefined), got = want.map(t => c.any[t.any]); return got.some(x => !x) ? 'Pick the stats your species raises.' : new Set(got).size < got.length ? 'Pick different stats.' : ''; };
const opt = (list, on, none) => `<option value="">${none}</option>${list.map(([v, n]) => `<option value="${v}" ${v === on ? 'selected' : ''}>${esc(n)}</option>`).join('')}`;
/** What still has to be chosen for a confirmed species: it goes on top of its file. */
function choices(c) {
  const s = get('species', c.species), any = traitsOf(c).filter(t => t.any !== undefined), two = get('species', c.two);
  return `<section class="ts-choices"><h3>Your ${esc(s.name)}</h3>${any.map(t => `<p><label>${esc(t.text)} <select data-any="${t.any}">${opt(Object.entries(STATS).filter(([k]) => !t.not.includes(k)), c.any[t.any], 'Pick a stat')}</select></label></p>`).join('')}
    <p><label>Something else as well <select data-f="variant">${opt(TS.variants.map(v => [v.id, v.name]), c.variant, 'No')}</select></label> ${c.variant === 'hybrid' ? `<label>The other half <select data-f="two">${opt(TS.species.filter(x => x.id !== c.species).map(x => [x.id, x.name]), c.two, 'Pick one')}</select></label>` : ''}</p>${c.variant ? md(get('variants', c.variant)?.about) : ''}${bond(c)}
    ${c.variant === 'hybrid' && two ? `<p>Which traits did they get? At least one bonus and one drawback from each.</p><div class="ts-ticks">${[...traits(s), ...traits(two)].map(t => `<label class="tick ${t.good ? 'good' : 'bad'}"><input type="checkbox" data-off="${t.key}" ${c.off.includes(t.key) ? '' : 'checked'}> ${esc(t.text)} <small>${esc(get('species', t.sp).name)}</small></label>`).join('')}</div>` : ''}</section>`;
}
const fileOpts = (c, on) => ({ chosen: c.species, more: on === c.species ? choices(c) : '', confirm: id => (id === c.species ? `<span class="ts-ok">✓ ${esc(nameOf('species', id))} confirmed</span>` : `<button type="button" class="btn primary" data-species="${id}">Confirm ${esc(nameOf('species', id))}</button>`) });
const species = (c, on) => filesHtml(on, fileOpts(c, on));
const trope = c => `<h2>Which Trope?</h2><ul class="ts-tropes">${TS.tropes.map(t => `<li><button type="button" data-trope="${t.id}" aria-pressed="${t.id === c.trope}" aria-label="${esc(tropeSays(t))}"><b>${esc(t.name)}</b>${fan(t)}</button></li>`).join('')}</ul>`;
const orderOf = c => c.order || get('tropes', c.trope)?.order || Object.keys(STATS);
const order = c => `<h2>Your dice</h2><p>Drag a die onto another stat and the two trade places. You can also press one die, then the other.</p>${slotsHtml(c, orderOf(c))}${c.order && c.trope ? '<p><button type="button" class="btn small" data-tropeorder>Back to the Trope’s order</button></p>' : ''}`;
const rule = id => { const r = get('rules', id); return r ? md(long(r)) : ''; };
const flaw = c => `<h2>Fatal Flaw</h2>${rule('flaw')}<p><label>Fatal Flaw <input data-f="flaw" maxlength="300" value="${esc(c.flaw)}"></label></p><p><label>Something they always do or have <input data-f="always" maxlength="300" value="${esc(c.always)}"></label></p>`;
/** The Improvements to buy, with what the next step costs. */
function shop(c) {
  return `<div class="ts-list">${TS.improvements.map(x => { const has = c.imps.filter(y => y.id === x.id), n = x.pick ? 1 : (has[0]?.n || 0) + 1, price = costOf(x, n), full = price === null; return `<article class="ts-imp"><h3>${esc(x.name)} <small>${priceText(x)}</small></h3>${md(x.text)}<p class="ts-line">${x.pick === 'stat' ? `<select data-pick="${x.id}" aria-label="Which stat">${opt(Object.entries(STATS), '', 'Pick a stat')}</select>` : x.pick ? `<input data-pick="${x.id}" maxlength="60" placeholder="What for?" aria-label="What for">` : ''}<button type="button" class="btn small" data-buy="${x.id}" ${full || (!x.pick && price > c.ip) ? 'disabled' : ''}>${full ? 'You have it' : x.pick ? 'Buy' : `Buy for ${price} IP`}</button></p></article>`; }).join('')}</div>`;
}
const impName = x => { const i = get('improvements', x.id); return i?.pick === 'stat' ? `${i.name}: ${STATS[x.pick] || x.pick}` : i?.pick ? `${i.name.replace('…', '')} ${x.pick}` : i?.name || x.id; };
const improve = c => `<h2>Improvements</h2><p class="ts-ip"><b>${c.ip} IP left.</b> Points from the start that you don’t spend are lost. You can also spend them on the crew’s ship, from the campaign’s page.</p>${c.imps.length ? `<ul class="ts-have">${c.imps.map((x, i) => `<li><b>${esc(impName(x))}</b>${x.n > 1 ? ` ×${x.n}` : ''}${x.free ? ' <small>from your species</small>' : ''}${x.n > x.free ? ` <button type="button" class="linklike" data-back="${i}">Give back</button>` : ''}</li>`).join('')}</ul>` : ''}${shop(c)}`;
/** Every question that goes with this character: [key, text]. */
const asked = c => [...(get('tropes', c.trope)?.questions || []).map((t, i) => [`t${i}`, long(get('tropes', c.trope), `questions.${i}`)]), ...(get('species', c.species)?.questions || []).map((q, i) => [`s${i}`, long(get('species', c.species), `questions.${i}.t`), q.who]), ...(get('species', c.two)?.questions || []).map((q, i) => [`h${i}`, long(get('species', c.two), `questions.${i}.t`), q.who]), ...(get('variants', c.variant)?.questions || []).map((q, i) => [`v${i}`, long(get('variants', c.variant), `questions.${i}.t`), q.who]), ...(c.sym ? get('species', 'viscosean')?.questions || [] : []).map((q, i) => [`y${i}`, q.t, q.who])];
/** A Viscosean isn't a character of its own: with the GM's permission it bonds with one, and raises any one stat but the one it can't. */
function bond(c) { const x = get('species', 'viscosean'), no = x?.give?.any?.not || []; return x && c.species && c.species !== x.id ? `<p><label>Bonded with a ${esc(x.name.replace(/s$/, ''))} <select data-sym="1">${opt(Object.entries(STATS).filter(([k]) => !no.includes(k)).map(([k, n]) => [k, `Yes: +1 ${n}`]), c.sym?.stat || '', 'No')}</select></label> <small>Only if your GM agrees.</small></p>${c.sym ? md(`${x.about}\n\n**What it gives:** ${x.bonus}\n\n**What it costs:** ${x.drawback}\n\n${x.note || ''}`) : ''}` : ''; }
const NOTE = { crew: 'the others answer this one', gm: 'the GM answers this one' };
const questions = c => `<h2>Questions</h2><p>Answer what you like. You can come back to these.</p>${asked(c).map(([k, t, who]) => `<p><label>${esc(t)}${NOTE[who] ? ` <small>(${NOTE[who]})</small>` : ''}<textarea data-q="${k}" rows="2" maxlength="3000">${esc(c.answers[k] || '')}</textarea></label></p>`).join('')}`;
const name = c => `<h2>Who are they?</h2>${get('species', c.species)?.names?.length ? `<p class="hint">Names from the book: ${esc(get('species', c.species).names.join(', '))}</p>` : ''}<p><label>Name <input data-f="name" maxlength="80" value="${esc(c.name)}"></label></p><p><label>Pronouns <input data-f="pronouns" maxlength="40" value="${esc(c.pronouns)}"></label></p><p><label>What they look like <textarea data-f="look" rows="3" maxlength="3000">${esc(c.look)}</textarea></label></p>`;

// ------------------------------------------------------------------ the sheet
export function sheet(c, site) {
  const can = canEdit(c), run = ++runs; let camp = campOf(c.camp), ship = camp && shipOf(camp), shopOpen = false, off;
  const save = () => { saveChar(c); draw(); };
  const draw = () => {
    camp = campOf(c.camp); ship = camp && shipOf(camp); site.setTitle(c.name || 'Character'); const uses = tokenUses(c), num = (k, n) => `<span class="ts-count"><small>${n}</small>${can ? `<button type="button" data-less="${k}" aria-label="One ${n} less">−</button>` : ''}<b>${c[k]}</b>${can ? `<button type="button" data-more="${k}" aria-label="One ${n} more">+</button>` : ''}</span>`;
    const area = (k, title, rows = 3) => `<h2>${title}</h2>${can ? `<textarea data-f="${k}" rows="${rows}" maxlength="10000" aria-label="${title}">${esc(c[k])}</textarea>` : md(c[k]) || '<p class="hint">Nothing yet.</p>'}`;
    const rows = (k, title, hint) => `<h2>${title}</h2>${c[k].length ? `<ul class="ts-have">${c[k].map((x, i) => `<li>${esc(x.t)}${can ? ` <button type="button" class="linklike" data-drop="${k}:${i}">Remove</button>` : ''}</li>`).join('')}</ul>` : ''}${can ? `<form class="ts-line" data-add="${k}"><input maxlength="300" placeholder="${hint}" aria-label="${hint}"><button class="btn small">Add</button></form>` : ''}`;
    site.view.innerHTML = `<section class="page ts ts-sheet" data-run="${run}"><p class="ts-crumb">${camp ? `<a href="#/ts/g/${camp.id}">${esc(camp.d.name)}</a>` : '<a href="#/ts/crew">Characters</a>'}</p><header class="ts-head"><h1>${esc(c.name || 'No name yet')}</h1><p>${esc([c.pronouns, line(c)].filter(Boolean).join(' · '))}</p></header>
      <div class="ts-counts">${num('at', 'Adversity Tokens')}${num('ip', 'Improvement Points')}<span class="ts-count"><small>Credits</small>${can ? `<input type="number" min="0" data-n="credits" value="${c.credits}" aria-label="Credits">` : `<b>${c.credits}</b>`}</span></div>
      <div class="ts-stats">${Object.entries(STATS).map(([k, n]) => { const s = statOf(c, k); return `<button type="button" data-roll="${k}" title="${esc(s.why.join(', ') || `Roll ${n}`)}" ${can ? '' : 'disabled'}><small>${n}</small><b>d${s.die || '?'}${s.bonus ? ` ${signed(s.bonus)}` : ''}</b><i style="--n:${6 - DICE.indexOf(s.die)}"></i></button>`; }).join('')}</div>${can ? '<p class="ts-line"><button type="button" class="btn primary" data-act="attack">Attack</button><button type="button" class="btn" data-act="defend">Defend</button><span class="hint">Tap a stat to make a check.</span></p>' : ''}
      <div class="ts-cols"><div class="ts-panel"><h2>Fatal Flaw</h2>${can ? `<input data-f="flaw" maxlength="300" value="${esc(c.flaw)}" aria-label="Fatal Flaw">` : `<p>${esc(c.flaw)}</p>`}${c.always || can ? `<h2>Always</h2>${can ? `<input data-f="always" maxlength="300" value="${esc(c.always)}" aria-label="Always">` : `<p>${esc(c.always)}</p>`}` : ''}
        <h2>From your species</h2><ul>${traitsOf(c).map(t => `<li class="${t.good ? 'good' : 'bad'}">${esc(t.text)}${t.any !== undefined && c.any[t.any] ? `: ${STATS[c.any[t.any]]}` : ''}</li>`).join('')}</ul>${uses.length ? `<h2>What tokens can do</h2><ul>${uses.map(u => `<li><b>${plural(u.n, 'token')}:</b> ${esc(u.does)} <small>${esc(u.name)}</small></li>`).join('')}</ul>` : ''}
        <h2>Improvements</h2>${c.imps.length ? `<ul class="ts-have">${c.imps.map((x, i) => `<li><b><a href="#/ts/improvements/${x.id}">${esc(impName(x))}</a></b>${x.n > 1 ? ` ×${x.n}` : ''}${x.lost ? ` <span class="bad">${x.lost} sacrificed</span>` : ''}${can ? ` ${x.n > x.lost ? `<button type="button" class="linklike" data-lose="${i}">Sacrifice</button>` : ''}${x.lost ? ` <button type="button" class="linklike" data-fix="${i}">Restore for ${fixCost(get('improvements', x.id), x.n - x.lost + 1)} IP</button>` : ''}` : ''}</li>`).join('')}</ul>` : '<p class="hint">None yet.</p>'}${can ? `<p><button type="button" class="btn small" data-shop aria-expanded="${shopOpen}">${shopOpen ? 'Close the list' : 'Buy an Improvement'}</button></p>${shopOpen ? shop(c) : ''}` : ''}</div>
      <div class="ts-panel">${rows('hurt', 'Injuries', 'What happened, and what it does')}${rows('items', 'Gear', 'Something you carry')}${rows('ties', 'The others', 'Someone, and what’s between you')}${can ? `<p class="ts-line"><button type="button" class="linklike" data-ask="good">Roll a good question</button><button type="button" class="linklike" data-ask="bad">Roll a harder one</button></p>` : ''}${area('look', 'Looks')}${area('records', 'Notes', 5)}</div></div>
      <details class="ts-panel"><summary>Questions and answers</summary>${asked(c).map(([k, t]) => `<p><label>${esc(t)}${can ? `<textarea data-q="${k}" rows="2" maxlength="3000">${esc(c.answers[k] || '')}</textarea>` : `</label><br>${esc(c.answers[k] || '…')}<label>`}</label></p>`).join('')}</details>
      ${can ? `<p class="ts-line"><label>Campaign <select data-camp>${opt(camps().filter(x => !x.d.over || x.id === c.camp).map(x => [x.id, x.d.name]), c.camp, 'None')}</select></label><button type="button" class="btn small" data-remake>Change species or Trope</button><button type="button" class="btn small danger" data-del>Delete</button></p>` : '<p class="hint">Only its player can change this sheet.</p>'}</section>`;
  };
  draw(); const root = site.view.querySelector('.ts-sheet').parentElement, here = () => root.querySelector(`.ts-sheet[data-run="${run}"]`);
  const on = (type, f) => { const h = e => { if (!here() || !here().contains(e.target)) { if (!here()) root.removeEventListener(type, h); return; } f(e); }; root.addEventListener(type, h); };
  const roll = start => rollWindow(c, { ship, start, done(r) { c.at = Math.max(0, c.at + r.at); if (r.heat && ship) act(camp, ship, { k: 'heat', n: r.heat }); if (camp && signedIn()) tellRoll(camp, { by: c.id, name: c.name, said: r.said }); save(); } });
  on('click', async e => {
    const b = e.target.closest('button'); if (!b || !can) return; const d = b.dataset;
    if (d.roll) return roll({ stat: d.roll, mode: 'check' }); if (d.act) return roll({ mode: d.act }); if (d.more) { c[d.more]++; return save(); } if (d.less) { c[d.less] = Math.max(0, c[d.less] - 1); return save(); }
    if ('shop' in d) { shopOpen = !shopOpen; return draw(); } if (d.buy) { const x = get('improvements', d.buy), bad = buy(c, d.buy, again(x) ? here().querySelector(`[data-pick="${d.buy}"]`).value.trim() : ''); return bad ? say(bad) : save(); }
    if (d.lose) { sacrifice(c, Number(d.lose)); return save(); } if (d.fix) { const bad = restore(c, Number(d.fix)); return bad ? say(bad) : save(); } if (d.drop) { const [k, i] = d.drop.split(':'); c[k].splice(Number(i), 1); return save(); }
    if (d.ask) { const l = askSet(d.ask); return ask('A question between two of you', `<p>${esc(l[Math.floor(Math.random() * l.length)]?.text || '')}</p>`, { yes: '' }); }
    if ('remake' in d) { c.made = false; saveChar(c); return maker(c, site); }
    if ('del' in d && await ask(`Delete ${c.name || 'this character'}?`, '<p>This can’t be undone.</p>', { yes: 'Delete', danger: true })) { removeChar(c); location.hash = '#/ts/crew'; }
  });
  on('change', e => {
    const t = e.target, d = t.dataset; if (!can) return; if (d.f) c[d.f] = t.value; else if (d.q) c.answers[d.q] = t.value; else if (d.n) c[d.n] = Math.max(0, Math.round(Number(t.value)) || 0); else if ('camp' in d) { if (c.camp !== t.value) { c.camp = t.value; } return save(); } else return; saveChar(c);
  });
  on('submit', e => { e.preventDefault(); const k = e.target.dataset.add, t = e.target.querySelector('input').value.trim(); if (!k || !t) return; c[k].push({ t }); save(); here().querySelector(`[data-add="${k}"] input`)?.focus(); });
  if (c.copy) off = book.listen(() => { if (!here()) return off?.(); const now = charOf(c.id); if (now && JSON.stringify(now) !== JSON.stringify(c)) { c = now; draw(); } });
}
