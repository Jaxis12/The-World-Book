// A Spacefarer's story with a faction: its Favor events are levels, seen one at a time (the next shows once the one before is
// done, the rest stay hidden behind a spoiler button), and its missions (core p.95: members roll d10 per column; success is +1 Favor,
// 3 EXP and the reward). Kept on the sheet as fstory: { <faction>: { done, ending, mission, paid } }.
// A level's reward is read from its event (gain/gear fields, else the numbers and gear its text names) and offered as a "Take the
// reward" box, filled in, so it's one click; a mission also goes into the voyage's quest log while it's open.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { AP, get, md, long, longCell, FACTIONS } from './data.js';
import { list, one, save, addInv, toast } from './crew.js';
import { art, img } from './art.js';

const KEY = 'ap.factionwho', SPOIL = f => `ap.spoil.${f}`;
const mayEdit = c => { const w = cloud.who(); return !!w && !w.off && (c.owner === w.me.id || w.me.role === 'dm'); };
import { die } from './dice.js';
import { latest } from './table.js';
const d10 = () => die(10);      // through dice.js, so dice typed in by the player count
const FWORDS = { warg: /^w\.?a\.?r\.?g\.?$/i, federation: /^(isf|intersolar federation)$/i, medusa: /^medusa( sector)?$/i, corsair: /^corsair( syndicate)?$/i, synth: /^synth( arch)?$/i };
const plain = t => String(t || '').replace(/\[\[[a-z]:([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m, id, l) => l || get('gear', id)?.name || get('enemies', id)?.name || get('ships', id)?.name || get('tables', id)?.name || id.replace(/-/g, ' ')).replace(/[*`]/g, '');
const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
/** What a level's event or a mission's reward gives: { serum, scraps, exp, favor: { f: n }, gear: [{ id, n }] }. Structured fields
 *  (gain, gear, favor) win; otherwise the first Serum, Scraps and EXP numbers in the text, the gear it names and its Favor tags. */
export function rewardOf(e) {
  const out = { serum: 0, scraps: 0, exp: 0, favor: {}, gear: [] }, t = typeof e === 'string' ? e : String(e?.text || '');
  if (e && typeof e === 'object' && (e.gain || e.gear || (e.favor && typeof e.favor === 'object'))) {
    for (const k of ['serum', 'scraps', 'exp']) out[k] = Number(e.gain?.[k]) || 0; for (const id of e.gear || []) { const g = out.gear.find(x => x.id === id); if (g) g.n++; else out.gear.push({ id, n: 1 }); }
    for (const [f, n] of Object.entries(typeof e.favor === 'object' && e.favor ? e.favor : {})) out.favor[f] = Number(n) || 0; return out;
  }
  const txt = plain(t);
  for (const k of ['serum', 'scraps', 'exp']) { const m = new RegExp(`(\\d+)\\s*${k === 'exp' ? 'EXP' : k}\\b`, 'i').exec(txt); if (m) out[k] = Number(m[1]); }
  for (const m of txt.matchAll(/([+-]\d+)\s+(W\.A\.R\.G\.?|WARG|ISF|Intersolar Federation|Medusa(?: Sector)?|Corsair(?: Syndicate)?|Synth(?: Arch)?)/gi)) { const f = Object.keys(FWORDS).find(k => FWORDS[k].test(m[2])); if (f) out.favor[f] = (out.favor[f] || 0) + Number(m[1]); }
  const linked = [...t.matchAll(/\[\[g:([a-z0-9-]+)/g)].map(m => m[1]);
  const named = AP.gear.filter(g => g.name.length > 3).sort((a, b) => b.name.length - a.name.length); let rest = txt;
  for (const g of named) {
    const re = new RegExp(`(?:\\b(\\d+|a|an|one|two|three|four|five)\\s+)?(?<![\\w])${g.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?(?![\\w])`), m = re.exec(rest);
    if (!m && !linked.includes(g.id)) continue; const n = m ? (Number(m[1]) || COUNT[String(m[1] || '').toLowerCase()] || 1) : 1;
    out.gear.push({ id: g.id, n }); if (m) rest = rest.replace(m[0], ' ');
  }
  return out;
}
const hasReward = r => r.serum || r.scraps || r.exp || r.gear.length || Object.keys(r.favor).length;
/** The reward box: numbers to check and a button. key: a level's index, or 'm' for a mission. */
const rewardBox = (r, key, label = 'Take the reward') => `<div class="ap-reward" data-reward="${key}"><h4>${esc(label)}</h4><div class="ap-nums">${['serum', 'scraps', 'exp'].map(k => `<label class="ap-num"><span>${k === 'exp' ? 'EXP' : k[0].toUpperCase() + k.slice(1)}</span><input type="number" data-rw="${k}" value="${r[k] || 0}" min="-9999" max="9999"></label>`).join('')}
  ${Object.entries(r.favor).map(([f, n]) => `<label class="ap-num"><span>${esc(get('factions', f)?.name || f)} Favor</span><input type="number" data-rwf="${f}" value="${n}" min="-20" max="20"></label>`).join('')}</div>
  ${r.gear.length ? `<p>${r.gear.map(x => `<label class="tick"><input type="checkbox" data-rwg="${x.id}" data-n="${x.n}" checked> ${x.n > 1 ? `${x.n} × ` : ''}${esc(get('gear', x.id)?.name || x.id)}</label>`).join(' ')}</p>` : ''}
  <p><button type="button" class="btn primary small" data-take="${key}">${esc(label)}</button> <span class="hint">Check the numbers against the text first: change them if the story went another way.</span></p></div>`;
/** A faction mission as a quest for the voyage's log: { text, mid, f, by }. */
export function missionQuest(f, c, m, cols = []) {
  return { text: `${f.name} mission (${c.name || 'a Spacefarer'}): ${m.cells.map((x, i) => `${cols[i] ? `${cols[i]}: ` : ''}${plain(x)}`).join(' · ')}`.slice(0, 600), mid: m.mid, f: f.id, by: c.id, done: false };
}
/** Puts a mission in (done: marks it done in) the voyage's quest log: straight in for whoever runs the voyage, else as the crew's own quest. */
export function logMission(q, voyageId, done = false) {
  const v = voyageId && book.get(latest(voyageId)); if (!v || v.d?.t !== 'voyage' || !q?.mid) return;
  const see = [...new Set([0, v.owner, ...(v.d.who || [])])];
  if (book.mine(v)) { const qs = v.d.quests || [], i = qs.findIndex(x => x.mid === q.mid); const next = i < 0 ? (done ? qs : [...qs, q]) : qs.map((x, k) => (k === i ? { ...x, done } : x)); if (next !== qs) book.put({ id: v.id, kind: 'a', see, d: { ...v.d, quests: next } }); return; }
  const mine = book.all('a').find(x => x.d.g === 'astroprisma' && x.d.t === 'note' && x.d.k === 'quest' && x.d.mid === q.mid && book.mine(x));
  if (mine) book.put({ id: mine.id, kind: 'a', see, d: { ...mine.d, done } }); else if (!done) book.put({ id: newId(), kind: 'a', see, d: { g: 'astroprisma', t: 'note', v: v.id, k: 'quest', c: v.d.cycle || 0, ...q } });
}
const missionTable = f => get('tables', `${f.id}-missions`) || AP.tables.find(t => t.faction === f.id && /mission/i.test(t.id));

/** Draws the faction's story into el: who it's for, the levels, and the mission. */
export function mountStory(el, f) {
  const events = f.events || [], endings = f.endings || [];
  let party = list(), pick = localStorage.getItem(KEY) || party[0]?.id || '', spoil = sessionStorage.getItem(SPOIL(f.id)) === '1', cheer = null;
  const draw = () => {
    party = list(); const c = party.find(x => x.id === pick) || null, s = c ? (c.fstory?.[f.id] || { done: 0 }) : { done: 0 }, favor = c ? c.favor[f.id] || 0 : 0, edit = c && mayEdit(c);
    const done = Math.min(s.done || 0, events.length), finished = done >= events.length && !!s.ending;
    const level = (e, i) => {
      const isFinal = i === events.length - 1 && endings.length, state = i < done ? 'done' : i === done ? 'next' : 'locked';
      if (state === 'locked' && !spoil) return `<div class="ap-level locked"><span class="ap-lvl">Level ${i + 1}</span><b>???</b><p class="hint">${e.favor ? `At Favor ${esc(String(e.favor))}. ` : ''}Finish the level before to see what happens here.</p></div>`;
      const ready = favor >= (Number(e.favor) || 0);
      const ends = isFinal && (state !== 'locked' || spoil) ? `<div class="ap-ends"><h4>Choose your ending</h4>${endings.map(x => `<div class="ap-move ${s.ending === x.name ? 'chosen' : ''}"><b>${esc(x.name)}</b>${s.ending === x.name ? ' <span class="ap-tick">your ending</span>' : ''}${md(long(x))}${state === 'next' && edit && ready ? `<p><button type="button" class="btn small primary" data-ending="${esc(x.name)}">This is how it ends</button></p>` : ''}</div>`).join('')}</div>` : '';
      const rw = rewardOf(e), unpaid = state === 'done' && edit && hasReward(rw) && !(s.paid || []).includes(i);
      return `<div class="ap-level ${state}"><span class="ap-lvl">Level ${i + 1}${e.favor ? ` · Favor ${esc(String(e.favor))}` : ''}</span><b>${esc(e.name)}</b>${state === 'done' ? ` <span class="ap-tick">done</span>${(s.paid || []).includes(i) ? ' <span class="ap-tick">reward taken</span>' : ''}` : ''}${md(long(e))}${unpaid ? rewardBox(rw, i) : ''}
        ${state === 'next' && !isFinal ? (edit ? (ready ? `<p><button type="button" class="btn primary" data-level="${i}">We did it</button></p>` : `<p class="hint">Unlocks at Favor ${esc(String(e.favor))}: ${esc(c.name || 'this Spacefarer')} has ${favor}.</p>`) : '') : ''}
        ${state === 'next' && isFinal && !ready && c ? `<p class="hint">Unlocks at Favor ${esc(String(e.favor))}: ${esc(c.name || 'this Spacefarer')} has ${favor}.</p>` : ''}${ends}</div>`;
    };
    const t = missionTable(f), member = c && (c.joined === f.id || done >= 1), m = s.mission;
    const mission = !t ? '' : `<div class="ap-panel ap-mission"><h3>Missions</h3>${!c ? '<p class="hint">Pick a Spacefarer above.</p>' : !member ? `<p class="hint">Members only: join ${esc(f.name)} first (Level 1).</p>` : m
      ? `<dl class="ap-cells">${m.cells.map((x, i) => `<dt>${esc(t.cols?.[i] || '')} <small>d10: ${esc(String(m.rolls?.[i] ?? ''))}</small></dt><dd>${md(longCell(t.rows.find(r => r.cells?.[i] === x), i) || x)}</dd>`).join('')}</dl>${c.voyage && book.get(c.voyage) ? '<p class="hint">It’s in the voyage’s quest log too.</p>' : ''}${edit ? '<p><button type="button" class="btn primary" data-mwin>Mission complete</button> <button type="button" class="btn small" data-mdrop>Give it up</button></p>' : ''}`
      : `<p class="hint">${s.missions ? `${s.missions} done so far. ` : ''}Get one at their Headquarters: a d10 for each column. Success is +1 Favor, 3 EXP and the reward.</p>${edit ? '<p><button type="button" class="btn primary" data-mget>Get a mission</button></p>' : ''}`}</div>`;
    el.innerHTML = `<div class="ap-story">
      <div class="ap-panel"><h2>Your story with them</h2>${party.length ? `<p class="ap-add"><label>Spacefarer <select data-who>${party.map(x => `<option value="${esc(x.id)}" ${x.id === pick ? 'selected' : ''}>${esc(x.name || 'Unnamed')}</option>`).join('')}</select></label>${c ? `<span class="ap-favor">Favor <b>${favor}</b></span><span class="hint">${finished ? 'Their story is finished.' : `Level ${Math.min(done + 1, events.length)} of ${events.length}`}</span>` : ''}</p>` : '<p class="hint">Make a Spacefarer to follow their story with this faction.</p>'}
        <p><button type="button" class="btn small" data-spoil aria-pressed="${spoil}">${spoil ? 'Hide spoilers' : 'Reveal spoilers'}</button> <span class="hint">${spoil ? 'Every level is shown.' : 'Later levels stay hidden until you get there.'}</span></p></div>
      ${events.length ? `<div class="ap-levels">${events.map(level).join('')}</div>` : ''}${mission}${pending && c && edit ? rewardBox(pending, 'm', 'Take the mission reward') : ''}</div>${cheer || ''}`;
    cheer = null;
  };
  let pending = null;
  const celebrate = (title, sub, next, label = 'Unlocked', reward = '') => {
    cheer = `<div class="ap-cheer fac-${esc(f.id)}" role="alertdialog" aria-label="${esc(title)}"><div class="ap-cheer-card">${img(art('faction', f.id), 'ap-cheer-badge', '')}<p class="ap-cheer-kicker">${esc(f.name)}</p><h2>${esc(title)}</h2><p>${esc(sub)}</p>
      ${next ? `<div class="ap-cheer-next"><span>${esc(label)}</span><b>${esc(next)}</b></div>` : ''}${reward}<button type="button" class="btn ${reward ? '' : 'primary'}" data-cheerok>${reward ? 'Later' : 'Onward'}</button></div></div>`;
  };
  const change = fn => { const c = one(pick); if (!c || !mayEdit(c)) return; const owner = c.owner; c.fstory = { ...(c.fstory || {}) }; const s = { done: 0, ...(c.fstory[f.id] || {}) }; c.fstory[f.id] = s; fn(c, s); save(c, owner); draw(); };
  el.addEventListener('change', e => { if (e.target.matches('[data-who]')) { pick = e.target.value; localStorage.setItem(KEY, pick); draw(); } });
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
    if (x.spoil !== undefined) { spoil = !spoil; sessionStorage.setItem(SPOIL(f.id), spoil ? '1' : '0'); return draw(); }
    if (x.cheerok !== undefined) return el.querySelector('.ap-cheer')?.remove();
    if (x.take !== undefined) { const box = b.closest('[data-reward]'), val = k => Number(box.querySelector(`[data-rw="${k}"]`)?.value) || 0;
      return change((c, s) => { const got = [];
        for (const k of ['serum', 'scraps', 'exp']) if (val(k)) { c[k] = Math.max(0, (c[k] || 0) + val(k)); got.push(`${val(k) > 0 ? '+' : ''}${val(k)} ${k === 'exp' ? 'EXP' : k[0].toUpperCase() + k.slice(1)}`); }
        for (const inp of box.querySelectorAll('[data-rwf]')) { const n = Number(inp.value) || 0; if (n && FACTIONS.includes(inp.dataset.rwf)) { c.favor = { ...c.favor, [inp.dataset.rwf]: (c.favor[inp.dataset.rwf] || 0) + n }; got.push(`${n > 0 ? '+' : ''}${n} ${get('factions', inp.dataset.rwf)?.name || inp.dataset.rwf} Favor`); } }
        const full = []; for (const inp of box.querySelectorAll('[data-rwg]:checked')) { const g = get('gear', inp.dataset.rwg); if (!g) continue; if (addInv(c, g, Number(inp.dataset.n) || 1)) got.push(g.name); else full.push(g.name); }
        if (x.take === 'm') pending = null; else s.paid = [...new Set([...(s.paid || []), Number(x.take)])];
        el.querySelector('.ap-cheer')?.remove(); cheer = null;
        toast(`${c.name || 'You'}: ${got.join(', ') || 'nothing taken'}.${full.length ? ` No room in the inventory for ${full.join(', ')}.` : ''}`, !!full.length);
        const v = c.voyage && book.get(latest(c.voyage)); if (v && got.length) book.put({ id: newId(), kind: 'a', see: [...new Set([0, v.owner, ...(v.d.who || [])])], d: { g: 'astroprisma', t: 'note', v: v.id, c: v.d.cycle || 0, text: `${c.name || 'A Spacefarer'} took the reward from ${f.name}: ${got.join(', ')}.` } }); }); }
    if (x.level !== undefined) return change((c, s) => { const i = Number(x.level), e = events[i]; s.done = i + 1; if (i === 0 && !c.joined) c.joined = f.id;
      const rw = rewardOf(e); celebrate(e.name, i === 0 ? `${c.name || 'You'} joined ${f.name}${/\.$/.test(f.name) ? '' : '.'}` : 'Level complete.', events[i + 1] ? `Level ${i + 2}: ${events[i + 1].name}` : '', 'Unlocked', hasReward(rw) ? rewardBox(rw, i) : ''); });
    if (x.ending !== undefined) return change((c, s) => { s.done = events.length; s.ending = x.ending; celebrate(x.ending, `${c.name || 'You'} chose how the story with ${f.name} ends`, ''); });
    if (x.mget !== undefined) return change((c, s) => { const t = missionTable(f); const rolls = (t.cols || [0, 0, 0, 0]).map(() => d10()); s.mission = { mid: newId(8), rolls, cells: rolls.map((r, i) => { const row = t.rows.find(y => String(y.roll) === String(r)) || t.rows[r - 1]; return row?.cells?.[i] ?? String(row?.text || '').split(' | ')[i] ?? ''; }) };
      logMission(missionQuest(f, c, s.mission, t.cols), c.voyage); });
    if (x.mdrop !== undefined) return change((c, s) => { if (s.mission) logMission({ mid: s.mission.mid }, c.voyage, true); s.mission = null; });
    if (x.mwin !== undefined) return change((c, s) => {
      const before = c.favor[f.id] || 0, reward = s.mission?.cells?.[3] || ''; c.favor = { ...c.favor, [f.id]: before + 1 }; c.exp = (c.exp || 0) + 3; if (s.mission) logMission({ mid: s.mission.mid }, c.voyage, true); s.mission = null; s.missions = (s.missions || 0) + 1;
      const rw = rewardOf(reward); pending = hasReward(rw) ? rw : null;
      const next = events[Math.min(s.done || 0, events.length - 1)], opened = next && Number(next.favor) === before + 1 && (s.done || 0) < events.length;
      celebrate('Mission complete', `+1 Favor (now ${before + 1}), +3 EXP${reward ? `, and the reward: ${plain(reward)}` : ''}.`, opened ? `Level ${(s.done || 0) + 1}: ${next.name}` : '', 'Now ready', pending ? rewardBox(pending, 'm', 'Take the mission reward') : '');
    });
  });
  draw();
}
