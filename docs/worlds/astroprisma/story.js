// A Spacefarer's story with a faction: its Favor events are levels, seen one at a time (the next shows once the one before is
// done, the rest stay hidden behind a spoiler button), and its missions (core p.95: members roll d10 per column; success is +1 Favor,
// 3 EXP and the reward). Kept on the sheet as fstory: { <faction>: { done, ending, mission } }.
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { AP, get, md } from './data.js';
import { list, one, save } from './crew.js';
import { art, img } from './art.js';

const KEY = 'ap.factionwho', SPOIL = f => `ap.spoil.${f}`;
const mayEdit = c => { const w = cloud.who(); return !!w && !w.off && (c.owner === w.me.id || w.me.role === 'dm'); };
const d10 = () => 1 + Math.floor(Math.random() * 10);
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
      if (state === 'locked' && !spoil) return `<div class="ap-level locked"><span class="ap-lvl">Level ${i + 1}</span><b>???</b><p class="hint">${e.favor ? `At Favor ${esc(String(e.favor))}. ` : ''}Finish “${esc(events[i - 1]?.name || 'the level before')}” to see what happens here.</p></div>`;
      const ready = favor >= (Number(e.favor) || 0);
      const ends = isFinal && (state !== 'locked' || spoil) ? `<div class="ap-ends"><h4>Choose your ending</h4>${endings.map(x => `<div class="ap-move ${s.ending === x.name ? 'chosen' : ''}"><b>${esc(x.name)}</b>${s.ending === x.name ? ' <span class="ap-tick">your ending</span>' : ''}${md(x.text)}${state === 'next' && edit && ready ? `<p><button type="button" class="btn small primary" data-ending="${esc(x.name)}">This is how it ends</button></p>` : ''}</div>`).join('')}</div>` : '';
      return `<div class="ap-level ${state}"><span class="ap-lvl">Level ${i + 1}${e.favor ? ` · Favor ${esc(String(e.favor))}` : ''}</span><b>${esc(e.name)}</b>${state === 'done' ? ' <span class="ap-tick">done</span>' : ''}${md(e.text)}
        ${state === 'next' && !isFinal ? (edit ? (ready ? `<p><button type="button" class="btn primary" data-level="${i}">We did it</button></p>` : `<p class="hint">Unlocks at Favor ${esc(String(e.favor))}: ${esc(c.name || 'this Spacefarer')} has ${favor}.</p>`) : '') : ''}
        ${state === 'next' && isFinal && !ready && c ? `<p class="hint">Unlocks at Favor ${esc(String(e.favor))}: ${esc(c.name || 'this Spacefarer')} has ${favor}.</p>` : ''}${ends}</div>`;
    };
    const t = missionTable(f), member = c && (c.joined === f.id || done >= 1), m = s.mission;
    const mission = !t ? '' : `<div class="ap-panel ap-mission"><h3>Missions</h3>${!c ? '<p class="hint">Pick a Spacefarer above.</p>' : !member ? `<p class="hint">Members only: join ${esc(f.name)} first (Level 1).</p>` : m
      ? `<dl class="ap-cells">${m.cells.map((x, i) => `<dt>${esc(t.cols?.[i] || '')} <small>d10: ${esc(String(m.rolls?.[i] ?? ''))}</small></dt><dd>${md(x)}</dd>`).join('')}</dl>${edit ? '<p><button type="button" class="btn primary" data-mwin>Mission complete</button> <button type="button" class="btn small" data-mdrop>Give it up</button></p>' : ''}`
      : `<p class="hint">${s.missions ? `${s.missions} done so far. ` : ''}Get one at their Headquarters: a d10 for each column. Success is +1 Favor, 3 EXP and the reward.</p>${edit ? '<p><button type="button" class="btn primary" data-mget>Get a mission</button></p>' : ''}`}</div>`;
    el.innerHTML = `<div class="ap-story">
      <div class="ap-panel"><h2>Your story with them</h2>${party.length ? `<p class="ap-add"><label>Spacefarer <select data-who>${party.map(x => `<option value="${esc(x.id)}" ${x.id === pick ? 'selected' : ''}>${esc(x.name || 'Unnamed')}</option>`).join('')}</select></label>${c ? `<span class="ap-favor">Favor <b>${favor}</b></span><span class="hint">${finished ? 'Their story is finished.' : `Level ${Math.min(done + 1, events.length)} of ${events.length}`}</span>` : ''}</p>` : '<p class="hint">Make a Spacefarer to follow their story with this faction.</p>'}
        <p><button type="button" class="btn small" data-spoil aria-pressed="${spoil}">${spoil ? 'Hide spoilers' : 'Reveal spoilers'}</button> <span class="hint">${spoil ? 'Every level is shown.' : 'Later levels stay hidden until you get there.'}</span></p></div>
      ${events.length ? `<div class="ap-levels">${events.map(level).join('')}</div>` : ''}${mission}</div>${cheer || ''}`;
    cheer = null;
  };
  const celebrate = (title, sub, next, label = 'Unlocked') => {
    cheer = `<div class="ap-cheer fac-${esc(f.id)}" role="alertdialog" aria-label="${esc(title)}"><div class="ap-cheer-card">${img(art('faction', f.id), 'ap-cheer-badge', '')}<p class="ap-cheer-kicker">${esc(f.name)}</p><h2>${esc(title)}</h2><p>${esc(sub)}</p>
      ${next ? `<div class="ap-cheer-next"><span>${esc(label)}</span><b>${esc(next)}</b></div>` : ''}<button type="button" class="btn primary" data-cheerok>Onward</button></div></div>`;
  };
  const change = fn => { const c = one(pick); if (!c || !mayEdit(c)) return; const owner = c.owner; c.fstory = { ...(c.fstory || {}) }; const s = { done: 0, ...(c.fstory[f.id] || {}) }; c.fstory[f.id] = s; fn(c, s); save(c, owner); draw(); };
  el.addEventListener('change', e => { if (e.target.matches('[data-who]')) { pick = e.target.value; localStorage.setItem(KEY, pick); draw(); } });
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
    if (x.spoil !== undefined) { spoil = !spoil; sessionStorage.setItem(SPOIL(f.id), spoil ? '1' : '0'); return draw(); }
    if (x.cheerok !== undefined) return el.querySelector('.ap-cheer')?.remove();
    if (x.level !== undefined) return change((c, s) => { const i = Number(x.level), e = events[i]; s.done = i + 1; if (i === 0 && !c.joined) c.joined = f.id;
      celebrate(e.name, i === 0 ? `${c.name || 'You'} joined ${f.name}${/\.$/.test(f.name) ? '' : '.'}` : 'Level complete.', events[i + 1] ? `Level ${i + 2}: ${events[i + 1].name}` : ''); });
    if (x.ending !== undefined) return change((c, s) => { s.done = events.length; s.ending = x.ending; celebrate(x.ending, `${c.name || 'You'} chose how the story with ${f.name} ends`, ''); });
    if (x.mget !== undefined) return change((c, s) => { const t = missionTable(f); const rolls = (t.cols || [0, 0, 0, 0]).map(() => d10()); s.mission = { rolls, cells: rolls.map((r, i) => { const row = t.rows.find(y => String(y.roll) === String(r)) || t.rows[r - 1]; return row?.cells?.[i] ?? String(row?.text || '').split(' | ')[i] ?? ''; }) }; });
    if (x.mdrop !== undefined) return change((c, s) => { s.mission = null; });
    if (x.mwin !== undefined) return change((c, s) => {
      const before = c.favor[f.id] || 0, reward = s.mission?.cells?.[3] || ''; c.favor = { ...c.favor, [f.id]: before + 1 }; c.exp = (c.exp || 0) + 3; s.mission = null; s.missions = (s.missions || 0) + 1;
      const next = events[Math.min(s.done || 0, events.length - 1)], opened = next && Number(next.favor) === before + 1 && (s.done || 0) < events.length;
      celebrate('Mission complete', `+1 Favor (now ${before + 1}), +3 EXP${reward ? `, and the reward: ${reward.replace(/\[\[[a-z]:([^\]]+)\]\]/g, (m, id) => get('gear', id)?.name || id)}` : ''}.`, opened ? `Level ${(s.done || 0) + 1}: ${next.name}` : '', 'Now ready');
    });
  });
  draw();
}
