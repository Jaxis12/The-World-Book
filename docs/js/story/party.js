// The party page (#/story/party, only for the DM): everyone in the campaign at once, with what they have left and the numbers a DM asks for all evening.
import { esc } from '../shared/text.js';
import { ABIL, ABIL_NAME, signed } from '../../worlds/dnd/characters/rules.js';
import { ask, say, icon } from '../shared/ui.js';
import { reveal, truth, purseHtml, purseClick } from '../../worlds/dnd/characters/bag.js';
import { together } from '../../worlds/dnd/characters/fellow.js';
import { spot } from '../shared/savedrules.js';
import { newId } from '../shared/saved.js';
import { pingBox, pingClick } from './pings.js';
import { seen, panel, watch, live, hurt, heal, longRest, shortRest, hpNow, maxHp, CONDITIONS } from '../../worlds/dnd/characters/live.js';

const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** The characters in this campaign with their numbers worked out: [{ ch, owner, s }]. Unfinished ones without a class are left out. */
export const crew = (S, R) => S.party().map(x => ({ ...x, s: R.resolve(x.ch) })).filter(x => x.s.cls);

/** One thing that hits or helps several of them: full, half or not at all for each. */
export async function toSeveral(list, kind = 'hurt') {
  const f = await ask(kind === 'hurt' ? 'Damage to several' : 'Heal several', `<label>${kind === 'hurt' ? 'Damage' : 'Hit Points'} <input type="number" name="n" min="1" max="999" required autofocus></label><ul class="pt-each">${list.map((x, i) => `<li><b>${esc(x.ch.name || 'No name yet')}</b> <small>${hpNow(x.s, live.get(x.ch.id))} of ${maxHp(x.s, live.get(x.ch.id))}</small><span>${[['1', 'All'], ['2', 'Half'], ['0', 'None']].map(([v, n]) => `<label class="tick"><input type="radio" name="w${i}" value="${v}" ${v === '1' ? 'checked' : ''}> ${n}</label>`).join('')}</span></li>`).join('')}</ul><p class="hint">Half is for those who made their save. It’s rounded down.</p>`, { yes: kind === 'hurt' ? 'Deal it' : 'Heal' }); if (!f) return;
  const n = Math.round(Number(f.get('n'))) || 0, back = [], said = []; for (const [i, x] of list.entries()) { const w = f.get(`w${i}`), v = w === '2' ? Math.floor(n / 2) : w === '1' ? n : 0; if (v <= 0) continue; const d = live.get(x.ch.id); if (kind !== 'hurt') { back.push(live.put(x.ch.id, seen(x.s, heal(x.s, d, v)))); continue; } const h = hurt(x.s, d, v); back.push(live.put(x.ch.id, seen(x.s, h.d))); if (!hpNow(x.s, h.d) && hpNow(x.s, d)) said.push(`${x.ch.name} is down`); else if (h.save) said.push(`${x.ch.name} needs a Constitution save, DC ${h.save}, for ${d.conc}`); }
  if (back.length) say(said.length ? `${said.join('. ')}.` : `Done for ${many(back.length, 'character')}.`, 'Undo', () => back.forEach(u => u()));
}

/** Whether the players can look each other up, and the button for it. */
function sharing(S) {
  const b = S.partyBubble(), what = 'what everyone can do, without Hit Points, gold, notes or secret items.', text = !b ? `Your players can’t look each other up yet. A party bubble shows them ${what}` : b.see === 'none' ? 'Only you see the party bubble now.' : `${esc(S.who(b).replace(/^Only /, ''))} can look the party up in ${esc(b.d.name)}: ${what}`;
  return `<p class="pt-share"><a class="btn small" href="#/story/middle">Group analysis</a> <a class="btn small" href="#/story/inbox">Inbox</a></p><p class="pt-share">${text} ${b ? `${b.see === 'none' ? `<button type="button" class="btn small" data-share="${b.id}">Show it to them</button> ` : ''}<a class="btn small" href="${S.href(b.id)}">Open the party bubble</a>` : `<button type="button" class="btn small primary" data-share="new">${icon('plus')} Add a party bubble</button>`}</p>`;
}
export function partyView(S, host) {
  let key = '', list = [];
  const fact = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
  function draw() {
    const R = S.rules(() => host.isConnected && draw()); if (!R) { host.innerHTML = '<p class="loading">Getting the characters…</p>'; return; }
    const now = S.camp + sharing(S) + JSON.stringify(S.party().map(x => [x.owner, x.ch])) + JSON.stringify(S.partyBubble()?.d.purse || ''); if (now === key) return; key = now; list = crew(S, R); const rest = S.party().length - list.length;
    if (!list.length) { host.innerHTML = `${pingBox(S.camp)}<div class="card st-start"><h2>Nobody here yet</h2><p>Once your players have made a character, everyone shows up here with their Hit Points, Armour Class and what they have left. ${rest ? `${many(rest, 'character')} still ${rest === 1 ? 'needs' : 'need'} a class.` : ''}</p><p><a class="btn" href="#/players">Players</a> <a class="btn" href="#/story/campaigns">Who plays in this campaign</a></p></div>`; return; }
    host.innerHTML = `<div class="pt">${sharing(S)}${pingBox(S.camp)}<div class="pt-do"><button type="button" class="btn" data-do="hurt">${icon('swords')} Damage to several</button> <button type="button" class="btn" data-do="heal">Heal several</button> <button type="button" class="btn" data-do="cond">Condition for several</button> <button type="button" class="btn" data-do="short">Short Rest for all</button> <button type="button" class="btn" data-do="long">Long Rest for all</button></div>
      <div class="pt-list">${list.map(({ ch, s, owner }, i) => `<article class="card pt-one"><header>${ch.look.mini && S.DB.art[ch.look.mini] ? S.thumb(ch.look.mini, 48) : ''}<div><h2><a href="#/players/c/${ch.id}">${esc(ch.name || 'No name yet')}</a></h2><p>Level ${ch.level} ${esc([s.sp?.name, s.classLine].filter(Boolean).join(' '))} · ${esc(S.whose(owner))}</p></div></header>
        <dl class="pt-facts">${fact('AC', s.ac.value)}${fact('Passive Perception', s.passive)}${fact('Initiative', signed(s.init))}${fact('Speed', s.speed)}${s.castings.length ? fact('Spell DC', s.castings.map(c => c.dc).join(', ')) : ''}${s.darkvision ? fact('Darkvision', s.darkvision) : ''}</dl>
        <p class="pt-saves">Saves ${ABIL.map(a => { const v = s.saves.find(x => x.a === a); return `<span class="${v.prof ? 'prof' : ''}" title="${ABIL_NAME[a]}">${a[0]}${a.slice(1).toLowerCase()} ${signed(v.v)}</span>`; }).join(' ')}</p>${s.bag.filter(x => x.un).map(x => { const t = truth(x.id); return t ? `<p class="pt-un">${esc(x.n)} is really <b>${esc(t.name)}</b>. ${t.known ? 'Told.' : `<button type="button" class="linklike" data-reveal="${x.id}">Tell them</button>`}</p>` : ''; }).join('')}<div data-i="${i}"></div><p class="pt-more"><a href="#/players/c/${ch.id}">Sheet</a> · <a href="#/players/c/${ch.id}/bag">Inventory${s.bag.length ? ` (${s.bag.length})` : ''}</a></p></article>`).join('')}</div>
      ${S.partyBubble() ? purseHtml(S, S.partyBubble(), true) : '<p class="hint">The party’s treasure is kept on the party bubble: make one above to start it.</p>'}
      <details class="card pt-know"><summary>What they can do together</summary>${together(list, R)}${rest ? `<p class="hint">${many(rest, 'character')} without a class ${rest === 1 ? 'is' : 'are'} left out.</p>` : ''}</details></div>`;
    for (const el of host.querySelectorAll('[data-i]')) { const { ch, s } = list[el.dataset.i]; panel(el, { ch, s, small: true }); }
  }
  host.onclick = async e => {
    if (pingClick(e)) return;
    const sh = e.target.closest('[data-share]')?.dataset.share;
    if (sh) {
      if (sh !== 'new') S.share(sh, 'all');
      else { S.put({ id: newId(), kind: 'b', up: '', see: 'all', d: { name: 'The party', type: 'group', party: true, text: 'Everyone in the party and what they can do. Pin a note here to share a plan.', ...spot((S.kids.get('') || []).map(b => b.d), false) } }); say('Your players can look each other up now. It’s on the map and in their Party tab.', 'Undo', () => S.undo()); }
      key = ''; return draw();
    }
    if (await purseClick(S, S.partyBubble(), e, list, () => { key = ''; draw(); })) return;
    const un = e.target.closest('[data-reveal]')?.dataset.reveal; if (un) { reveal(un); key = ''; return draw(); }
    const k = e.target.closest('.pt-do [data-do]')?.dataset.do; if (!k) return; if (k === 'hurt' || k === 'heal') return toSeveral(list, k);
    const all = f => { const back = list.map(x => live.put(x.ch.id, seen(x.s, f(x, live.get(x.ch.id))))); return () => back.forEach(u => u()); };
    if (k === 'cond') { const f = await ask('Condition for several', `<label>Condition <select name="c">${CONDITIONS.map(c => `<option>${c}</option>`).join('')}</select></label>${list.map((x, i) => `<label class="tick"><input type="checkbox" name="who" value="${i}"> ${esc(x.ch.name || 'No name yet')}</label>`).join('')}<label class="tick"><input type="checkbox" name="off"> It’s over: take it away</label>`, { yes: 'Do it' }); if (!f) return; const who = f.getAll('who').map(i => list[i]), c = f.get('c'); for (const x of who) { const d = live.get(x.ch.id); live.put(x.ch.id, { ...d, conds: [...d.conds.filter(y => y !== c), ...(f.get('off') ? [] : [c])] }); } return; }
    if (k === 'short') { if (await ask('Short Rest for all', '<p>What a Short Rest brings back comes back for everyone. Players spend their Hit Dice on their own sheet, with the Short Rest button there.</p>', { yes: 'Rest' })) say('Everyone took a Short Rest.', 'Undo', all((x, d) => shortRest(x.s, d).d)); }
    if (k === 'long') { if (await ask('Long Rest for all', '<p>Everyone gets all Hit Points, Hit Dice, slots and uses back, and one level less Exhaustion. Items that recharge at dawn do that too.</p>', { yes: 'Rest' })) say('Everyone is rested.', 'Undo', all((x, d) => longRest(x.s, d).d)); }
  };
  draw(); watch(host); return { refresh: draw, busy: () => false, end() { host.onclick = null; } };
}
