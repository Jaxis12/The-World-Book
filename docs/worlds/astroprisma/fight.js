// Fights in a voyage, aboard and in space. Kept on the voyage (d.fight), so the whole crew sees them live; whoever runs the voyage runs them.
// Turn order is d10 + Grace (ties: the higher Grace). An enemy's turn is a d10 on its moves; a ship's is its Action Dice.
import { esc } from '../../js/shared/text.js';
import { book } from '../../js/shared/saved.js';
import { AP, get, md } from './data.js';
import { roll, fits } from './dice.js';
import { STATUS } from './crew.js';
import { actionDice } from './starship.js';

const EXP = { easy: 1, medium: 3, hard: 6, boss: 10 };
const d10 = () => roll('d10').total;
const uid = () => Math.random().toString(36).slice(2, 8);
/** A fight against these enemies or ships (ids), with the Spacefarers aboard and the hired crew. */
export function startFight(id, refs, { put, crew = [] }) {
  const v = book.get(id), ship = v.d.ship || {}, list = [], space = refs.some(r => get('ships', r));
  for (const r of refs) { const e = get('enemies', r), s = get('ships', r);
    if (e) list.push({ id: uid(), k: 'foe', ref: e.id, name: e.name, hp: e.hp, max: e.hp, armor: e.armor || 0, gra: e.stats?.gra || 0, init: d10() + (e.stats?.gra || 0), st: {} });
    if (s) list.push({ id: uid(), k: 'ship', ref: s.id, name: s.name, hp: s.hull ?? 20, max: s.hull ?? 20, armor: 0, gra: 0, init: d10(), st: {} }); }
  if (space) list.push({ id: uid(), k: 'myship', name: ship.name || 'Your ship', gra: 0, init: d10(), st: {}, ad: actionDice(ship.modules) || 2 });
  else { for (const c of crew) list.push({ id: uid(), k: 'pc', ref: c.id, name: c.name || 'A Spacefarer', gra: c.stats?.gra || 0, init: d10() + (c.stats?.gra || 0), st: {} });
    (ship.crew || []).forEach((c, i) => { const r = get('roles', c.role); list.push({ id: uid(), k: 'crew', at: i, name: c.name, gra: r?.stats?.gra || 0, init: d10() + (r?.stats?.gra || 0), st: {} }); }); }
  list.sort((a, b) => b.init - a.init || b.gra - a.gra);
  put({ fight: { on: true, space, round: 1, turn: 0, list, log: [`The fight starts${space ? ' in space' : ''}. Turn order: d10 + Grace.`] } });
}
const bar = (x, runs) => `<span class="ap-num"><span>${x.k === 'ship' || x.k === 'myship' ? 'Hull' : 'Health'}</span>${runs ? `<button type="button" data-fhp="${x.id}" data-by="-1" aria-label="−1">−</button>` : ''}<b>${x.hp}/${x.max}</b>${runs ? `<button type="button" data-fhp="${x.id}" data-by="1" aria-label="+1">+</button>` : ''}</span>`;
/** The tracker, for the voyage page. */
export function fightPanel(v, runs) {
  const f = v.d.fight, now = f.list[f.turn], crew = book.all('a').filter(x => x.d.g === 'astroprisma' && x.d.t === 'pc' && x.d.v === v.id).map(x => x.d.ch), ship = v.d.ship || {};
  const row = (x, i) => {
    const e = x.k === 'foe' ? get('enemies', x.ref) : x.k === 'ship' ? get('ships', x.ref) : null, pc = x.k === 'pc' ? crew.find(c => c.id === x.ref) : null, npc = x.k === 'crew' ? ship.crew?.[x.at] : null;
    const life = e ? bar(x, runs) : pc ? `<span>Health ${pc.hp} · Armor ${pc.armor} <small>(on their sheet)</small></span>` : npc ? `<span>Health ${npc.hp ?? 20} <small>(on the crew list)</small></span>` : x.k === 'myship' ? `<span>Hull ${ship.hull ?? 20} · Shields ${ship.shields || 0} <small>(on the starship)</small></span>` : '';
    return `<li class="${i === f.turn ? 'now' : ''} ${x.out ? 'out' : ''} k-${x.k}"><span class="ap-init">${x.init}</span><b>${e ? `<a href="#/ap/${x.k === 'ship' ? 's' : 'e'}/${e.id}">${esc(x.name)}</a>` : esc(x.name)}</b>${e && x.k === 'foe' ? ` <small>Armor ${x.armor}</small>` : ''} ${life}
      ${e ? `<span class="ap-st">${STATUS.map(s => `<label title="${esc(get('statuses', s)?.text || '')}">${esc((get('statuses', s)?.name || s).slice(0, 4))}<input type="number" min="0" max="99" value="${x.st?.[s] || 0}" data-fst="${x.id}.${s}" ${runs ? '' : 'disabled'}></label>`).join('')}</span>` : ''}
      ${runs && e ? `<span class="ap-rollbar"><button type="button" class="btn small" data-fmove="${x.id}">${x.k === 'ship' ? 'Its turn: roll' : 'Its move: d10'}</button><button type="button" class="btn small" data-fout="${x.id}">${x.out ? 'Back in' : 'Down'}</button></span>` : ''}
      ${runs && x.k === 'myship' ? `<span class="ap-rollbar"><label>Action Dice <input type="number" min="1" max="8" value="${x.ad || 2}" data-fad="${x.id}"></label><button type="button" class="btn small" data-fdice="${x.id}">Roll them</button></span>` : ''}</li>`;
  };
  const foes = f.list.filter(x => x.k === 'foe' || x.k === 'ship'), won = foes.length && foes.every(x => x.out || x.hp <= 0), exp = foes.reduce((n, x) => n + (EXP[(get('enemies', x.ref) || get('ships', x.ref))?.diff] || 0), 0);
  return `<div class="ap-panel ap-fight"><h2>${f.space ? 'Space battle' : 'Fight'} <small>round ${f.round}${now ? `, ${esc(now.name)}’s turn` : ''}</small></h2>
    <ol class="ap-order">${f.list.map(row).join('')}</ol>
    ${runs ? `<p class="ap-rollbar"><button type="button" class="btn primary" data-fnext>Next turn</button><select data-fadd aria-label="Add an enemy"><option value="">Add an enemy…</option>${[...AP.enemies, ...AP.ships].map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><button type="button" class="btn" data-fend>${won ? `Won: end the fight (+${exp} EXP)` : 'End the fight'}</button></p>` : ''}
    <p class="hint">Each turn: a Main and a Side action, or two Side actions. Damage minus Armor. ${f.space ? 'Ships spend Action Dice on their modules.' : ''} Win EXP: Easy 1, Medium 3, Hard 6, Boss 10.</p>
    <ol class="ap-flog">${f.log.slice(-8).map(l => `<li>${md(l).replace(/<\/?p>/g, '')}</li>`).join('')}</ol></div>`;
}
/** The tracker's buttons. */
export function fightEvents(root, id, { put }) {
  const edit = g => { const v = book.get(id); if (!v?.d.fight?.on || !book.mine(v)) return; const f = structuredClone(v.d.fight); g(f); f.log = f.log.slice(-60); put({ fight: f }); };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
    if (x.fhp) edit(f => { const it = f.list.find(y => y.id === x.fhp); it.hp = Math.max(0, Math.min(it.max, it.hp + Number(x.by))); if (it.hp === 0) f.log.push(`${it.name} is down.`); });
    if (x.fout) edit(f => { const it = f.list.find(y => y.id === x.fout); it.out = !it.out; });
    if (x.fmove) edit(f => { const it = f.list.find(y => y.id === x.fmove), e2 = get('enemies', it.ref) || get('ships', it.ref), n = d10(), m = (e2?.moves || []).find(mv => fits(mv.roll, n));
      f.log.push(`**${it.name}** rolls ${n}: ${m ? `**${m.name || ''}** ${m.text}` : 'no move for that roll (it does nothing)'}`); });
    if (x.fdice) edit(f => { const it = f.list.find(y => y.id === x.fdice), r = roll(`${it.ad || 2}d6`); f.log.push(`**${it.name}** Action Dice: ${r.dice.join(', ')}.`); });
    if (x.fnext !== undefined) edit(f => { let i = f.turn; for (let k = 0; k < f.list.length; k++) { i = (i + 1) % f.list.length; if (i === 0) { f.round++; for (const y of f.list) for (const s of Object.keys(y.st || {})) y.st[s] = Math.max(0, y.st[s] - 1); f.log.push(`Round ${f.round}.`); } if (!f.list[i].out) break; } f.turn = i; });
    if (x.fend !== undefined) { const v = book.get(id), f = v.d.fight, foes = f.list.filter(y => y.k === 'foe' || y.k === 'ship'), exp = foes.filter(y => y.out || y.hp <= 0).reduce((n, y) => n + (EXP[(get('enemies', y.ref) || get('ships', y.ref))?.diff] || 0), 0);
      put({ fight: { ...f, on: false }, log: [...(v.d.log || []), { c: v.d.cycle || 0, s: v.d.s || 0, h: v.d.at || 0, text: `A fight ended: ${foes.map(y => `${y.name}${y.out || y.hp <= 0 ? ' (beaten)' : ''}`).join(', ')}.${exp ? ` ${exp} EXP to share. Roll the loot for each enemy beaten.` : ''}`, at: Date.now() }] }); }
  });
  root.addEventListener('change', e => {
    const x = e.target.dataset;
    if (x.fst) { const [fid, s] = x.fst.split('.'); edit(f => { const it = f.list.find(y => y.id === fid); it.st = { ...it.st, [s]: Math.max(0, Number(e.target.value) || 0) }; }); }
    if (x.fad) edit(f => { f.list.find(y => y.id === x.fad).ad = Math.max(1, Math.min(8, Number(e.target.value) || 2)); });
    if (x.fadd) { const r = e.target.value; if (!r) return; edit(f => { const en = get('enemies', r), s = get('ships', r), it = en ? { id: uid(), k: 'foe', ref: en.id, name: en.name, hp: en.hp, max: en.hp, armor: en.armor || 0, gra: en.stats?.gra || 0, st: {} } : { id: uid(), k: 'ship', ref: s.id, name: s.name, hp: s.hull ?? 20, max: s.hull ?? 20, armor: 0, gra: 0, st: {} };
      it.init = d10() + it.gra; f.list.push(it); f.log.push(`${it.name} joins the fight (turn order ${it.init}).`); }); }
  });
}
