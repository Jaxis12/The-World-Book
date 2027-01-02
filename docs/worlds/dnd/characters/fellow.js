// Looking up someone else's character: what they can do on a turn, what they're good at and what they carry. Never their Hit Points.
// Players get the others in their campaign while the DM shows them a party bubble (openChar() and partiesOf() in savedrules.js, others() in cloud/worker.js).
// The DM sees the same trimmed copy here, so they know what the players know.
import { esc } from '../../../js/shared/text.js';
import { ABIL, ABIL_NAME, signed, cap, tidy } from './rules.js';
import { md, shortTime, spellText } from './builder.js';
import { openChar } from '../../../js/shared/savedrules.js';
import { cloud } from '../../../js/shared/cloud.js';
import { store, rulesWith, limitOf, heldTo } from './players.js';
import { linkTermsIn } from '../rules/look.js';
import { slug } from '../spells/spells.js';
import { live } from './live.js';
import { book } from '../../../js/shared/saved.js';

const HOW = ['', 'looks hurt', 'looks badly hurt', 'is down'], boss = () => !cloud.who() || cloud.who().me.role === 'dm';
/** { id, owner, name: the player's, how, ch, pack } from the trimmed copy. */
const entry = (id, data, owner, name, how = 0) => ({ id, owner, name, how, pack: data.pack, ch: tidy(data.character, id) });
const playerOf = o => { const w = cloud.who(); return w ? (w.players.find(p => p.id === o)?.name || (o === w.me.id && w.me.role !== 'dm' ? w.me.name : '')) : ''; };
/** One of the characters kept here or online, the way the others see it. */
export function ownEntry(id, top) {
  const it = cloud.get(id), ch = it ? null : store.get(id); if (!it && !ch) return null;
  const data = it ? it.data : { character: ch }; return entry(id, openChar({ ...data, character: heldTo(data.character, top ?? limitOf(data.character)?.lv) }), it?.owner || 0, playerOf(it?.owner || 0), live.get(id).how);
}
export const theirEntry = x => { try { return entry(x.id, x.data, x.owner, x.name, x.how); } catch { return null; } };
/** Anyone this person may look up, by id. */
export function lookUp(id) {
  const own = ownEntry(id); if (own) return { ...own, mine: true };
  const x = [...cloud.party(), ...cloud.legends()].find(o => o.id === id); return x ? theirEntry(x) : null;
}
/** Everyone in this campaign, for the party bubble. */
export function partyOf(S) {
  const own = S.party().map(x => ({ ...ownEntry(x.ch.id, S.camps.find(c => c.id === S.camp)?.lv || 0), mine: true })); if (S.me === 0) return own;
  return [...own, ...cloud.party().filter(x => x.camps.includes(S.camp || 'main') && !own.some(o => o.id === x.id)).map(theirEntry).filter(Boolean)];
}

const line = (e, s) => `Level ${e.ch.level} ${[s.sp?.name, s.classLine].filter(Boolean).join(' ')}`.trim();
export const face = (e, DB, thumb, n) => (e.ch.look.mini && DB.art[e.ch.look.mini] ? thumb(e.ch.look.mini, n) : '');
const best = s => s.skills.slice().sort((a, b) => b.v - a.v || a.n.localeCompare(b.n)), hurtChip = e => (HOW[e.how] ? `<span class="fw-how h${e.how}">${cap(HOW[e.how])}</span>` : '');
/** Who's best at each skill. list: [{ ch, s }] */
export function together(list, R) {
  const row = k => { const v = x => x.s.skills.find(o => o.n === k).v, top = Math.max(...list.map(v)); return `<tr><td>${k}</td>${list.map(x => `<td class="${v(x) === top ? 'best' : ''}">${signed(v(x))}</td>`).join('')}</tr>`; };
  return `<div class="scroll"><table><thead><tr><th>Skill</th>${list.map(x => `<th>${esc((x.ch.name || '?').split(' ')[0])}</th>`).join('')}</tr></thead><tbody>${Object.keys(R.data.skills).map(row).join('')}</tbody></table></div><p><b>Languages:</b> ${esc([...new Set(list.flatMap(x => x.s.langs))].sort().join(', '))}</p>`;
}
/** The party on its bubble's board. again: called once the rules are here. */
export function partyBox(S, again) {
  const R = S.rules(again); if (!R) return '<p class="hint">Getting the characters…</p>';
  const all = partyOf(S), list = all.flatMap(e => { try { const s = rulesWith(e.pack).resolve(e.ch); return s.cls ? [{ ...e, s }] : []; } catch { return []; } }), rest = all.length - list.length, dm = boss();
  const card = e => { const me = e.mine && !dm; return `<li class="${me ? 'mine' : ''}">${face(e, S.DB, S.thumb, 48)}<div><h4><a href="#/players/${me ? 'c' : 'with'}/${e.id}">${esc(e.ch.name || 'No name yet')}</a></h4><p>${esc(line(e, e.s))}</p><p class="hint">${me ? 'You' : esc(e.name || 'No player')}${hurtChip(e)}</p><p><b>Best at</b> ${best(e.s).slice(0, 3).map(k => `${esc(k.n)} ${signed(k.v)}`).join(', ')}</p></div></li>`; };
  return `<h3>The party <small>${dm ? 'what your players see of each other: no Hit Points, gold, notes or secret items' : 'press a name to see what they can do'}</small></h3>${S.edit && !S.book.demo ? '<p><a class="btn small" href="#/story/middle">Group analysis</a> <a class="btn small" href="#/story/inbox">Inbox</a></p>' : ''}
    ${list.length ? `<ul>${list.map(card).join('')}</ul><details><summary>What the party can do together</summary>${together(list, R)}</details>` : '<p class="hint">Nobody plays in this campaign yet.</p>'}${rest ? `<p class="hint">${rest} still being made.</p>` : ''}`;
}

// ---------------------------------------------------------------- one character
const WHEN = [['action', 'As an action'], ['bonus', 'As a bonus action'], ['reaction', 'As a reaction, when something happens']];
const TIMES = { action: /\b(magic|attack|utilize|study|influence|search|hide|dash|dodge|help) action\b|\b(as|take|use|takes|uses) an action\b/i, bonus: /\bbonus action\b/i, reaction: /\breaction\b/i };
/** Words that name an action without being one: what a summoned creature does, what's left out, an action taken as a bonus action or reaction. */
const NOT = /except the \w+ action|the only action it takes is the \w+ action|they only use the \w+ action|(take|use) the \w+ action(, or [^.]{0,60})? as a (bonus action|reaction)|(bonus action|focus point)[^.]{0,30} to take the \w+ action|familiar to take the \w+ action|(unless|after) you take an action|move or take an action|creature can take an action|instead of as an action|any time you cast [^.]{0,30} as an action/gi;
const isAt = (k, d) => TIMES[k].test(k === 'action' ? d.replace(NOT, '') : d);
export const SKIP = ['Ability Score Improvement', 'Epic Boon', 'Spellcasting', 'Pact Magic', 'Expertise'], nameOf = f => f.n || f.name;
export { nameOf as plainName, body as sheetBody };
/** When a spell is cast: 'action', 'bonus', 'reaction', or '' for longer. */
export const castAt = t => (/^(1 )?bonus/i.test(t) ? 'bonus' : /^(1 )?reaction/i.test(t) ? 'reaction' : /^(1 )?action/i.test(t) ? 'action' : '');
/** What someone can do, sorted by when they can do it: { action, bonus, reaction }, each [{ n, note, d, spell }]. */
export function turn(R, s) {
  const out = { action: [], bonus: [], reaction: [] }, seen = new Set();
  for (const f of [...s.features, ...s.feats]) {
    const n = nameOf(f), d = String(f.d || ''); if (SKIP.includes(n) || seen.has(n)) continue; seen.add(n);
    const uses = s.resources.find(r => r.n === n), note = [f.src || f.why, uses && (typeof uses.v === 'number' ? `${uses.v} ${uses.v === 1 ? 'use' : 'uses'}` : uses.v)].filter(Boolean).join(', ');
    for (const k of Object.keys(TIMES)) if (isAt(k, d)) out[k].push({ n, d, note });
  }
  for (const x of s.spells) {
    const sp = R.spell.get(x.n), k = sp && castAt(sp.t); if (!k || seen.has(`spell ${x.n}`)) continue; seen.add(`spell ${x.n}`);
    out[k].push({ n: x.n, spell: sp, note: [sp.l ? `level ${sp.l} spell` : 'cantrip', sp.r, sp.conc && 'Concentration'].filter(Boolean).join(', ') });
  }
  return out;
}
const item = x => `<details class="sp"><summary><b>${esc(x.n)}</b> <small>${esc(x.note)}</small></summary><div class="ft-d">${x.spell ? `${spellText(x.spell)}<p><a href="#/spells/${slug(x.n)}">Its page in the spell list</a></p>` : md(x.d)}</div></details>`;
/** What they carry. Things with a text open. */
function carried(s) {
  const plain = s.items.map(i => `${i.q > 1 ? `${i.q} ` : ''}${i.n}`), note = x => [x.on && 'attuned', x.un && 'unidentified', x.r].filter(Boolean).join(', ');
  const told = s.bag.filter(x => x.d), rest = s.bag.filter(x => !x.d).map(x => `${x.q > 1 ? `${x.q} ` : ''}${x.n}${note(x) ? ` (${note(x)})` : ''}`);
  return `${told.map(x => item({ n: `${x.q > 1 ? `${x.q} ` : ''}${x.n}`, d: x.d, note: note(x) })).join('')}<p>${[...rest, ...plain].map(esc).join('; ') || (told.length ? '' : 'Nothing')}</p>`;
}

/** What's on the page about one character. gone: they're in the Hall of Legends, so what they carried comes first. */
function body(R, e, s, gone) {
  const t = turn(R, s), slow = s.spells.filter(x => { const sp = R.spell.get(x.n); return sp && !castAt(sp.t); }), known = [...new Map([...s.feats, ...s.features].map(f => [nameOf(f), f])).values()].filter(f => !SKIP.includes(nameOf(f)));
  const fact = (n, v) => `<div class="stat"><span>${n}</span><b>${v}</b></div>`, slots = [...s.slots.map((n, i) => n && `${n} of level ${i + 1}`), ...(s.pactSlots || []).map((n, i) => n && `${n} pact, level ${i + 1}`)].filter(Boolean), some = (n, l) => (l.length ? `<p><b>${n}:</b> ${esc(l.join(', '))}</p>` : '');
  const gear = `<h2>${gone ? 'What they carried' : 'What they carry'}</h2>${carried(s)}`;
  const attacks = !s.attacks.length ? '' : `<h3>Attacks${s.extraAttack > 1 ? ` <small>${s.extraAttack} each time they take the Attack action</small>` : ''}</h3><div class="scroll"><table class="sh-atk"><thead><tr><th>With</th><th>To hit</th><th>Damage</th><th>Notes</th></tr></thead><tbody>${s.attacks.map(a => `<tr><td>${esc(a.n)}</td><td>${esc(a.hit)}</td><td>${esc(a.dmg)}</td><td>${a.mastery ? `<b title="${esc(a.masteryText)}">${esc(a.mastery)}</b>${a.note ? ', ' : ''}` : ''}${esc(a.note)}</td></tr>`).join('')}</tbody></table></div>`;
  return `${gone ? gear : ''}<div class="fw-facts">${fact('Armour Class', s.ac.value)}${fact('Speed', s.speed)}${fact('Initiative', signed(s.init))}${fact('Passive Perception', s.passive)}${s.castings.length ? fact('Spell save DC', s.castings.map(c => c.dc).join(', ')) + fact('Spell attack', s.castings.map(c => signed(c.atk)).join(', ')) : ''}${s.darkvision ? fact('Darkvision', s.darkvision) : ''}</div>
    <h2>On their turn</h2>${gone ? '' : '<p class="hint">Moving, one action, and one bonus action if they have something for it. One reaction until their next turn.</p>'}
    ${attacks}<div class="fw-turn">${WHEN.map(([k, n]) => `<section><h3>${n}</h3>${t[k].map(item).join('') || '<p class="hint">Nothing special.</p>'}</section>`).join('')}</div>
    ${slots.length ? `<p class="fw-slots"><b>Spell slots after a rest:</b> ${slots.join(', ')}.${gone ? '' : ' What’s left right now is theirs to say.'}</p>` : ''}${slow.length ? `<h3>Spells that take longer</h3>${slow.map(x => { const sp = R.spell.get(x.n); return item({ n: x.n, spell: sp, note: shortTime(sp.t) }); }).join('')}` : ''}
    <h2>What they’re good at</h2><div class="sh-abil fw-abil">${ABIL.map(a => { const v = s.saves.find(x => x.a === a); return `<div class="ab"><span>${ABIL_NAME[a]}</span><b>${signed(s.mods[a])}</b><em>${s.scores[a]}</em><small class="${v.prof ? 'prof' : ''}">Save ${signed(v.v)}</small></div>`; }).join('')}</div>
    <p class="fw-skills">${best(s).map(k => `<span class="${k.prof ? 'prof' : ''}">${esc(k.n)} <b>${signed(k.v)}</b></span>`).join(' ')}</p>${some('Languages', s.langs)}${some('Tools', s.tools)}${some('Resistance', s.resist)}${some('Immunity', s.immune)}
    ${gone ? '' : gear}<h2>Everything they can do</h2>${known.map(f => item({ n: nameOf(f), d: String(f.d || ''), note: f.src || f.why || '' })).join('') || '<p class="hint">Nothing yet.</p>'}`;
}

/** The page. top and gone: for the Hall of Legends, what goes above the sheet. Returns the page's element. */
export function fellowPage({ view, setTitle, DB, thumb }, e, { top = '', back = '<a href="#/story">Story</a>', gone = false } = {}) {
  const R = rulesWith(e.pack), s = R.resolve(e.ch), d = e.ch.details; setTitle(e.ch.name || 'Character');
  const head = gone ? '' : `<header class="sh-head">${face(e, DB, thumb, 96)}<div><h1>${esc(e.ch.name || 'No name yet')}</h1><p>${esc([line(e, s), ...s.tracks.map(t => t.sub?.name)].filter(Boolean).join(', '))}</p><p class="hint">${esc([e.name && `played by ${e.name}`, d.pronouns].filter(Boolean).join(' · '))} ${hurtChip(e)}</p></div></header>`;
  view.innerHTML = `<section class="page players fellow"><nav class="crumbs">${back} › ${esc(e.ch.name || 'No name yet')}</nav>${top}${s.cls ? `<div class="sheet">${head}${d.looks ? `<p class="pre">${esc(d.looks)}</p>` : ''}${body(R, e, s, gone)}</div>` : gone ? '' : '<p class="note">This one is still being made.</p>'}</section>`;
  const root = view.firstElementChild; linkTermsIn([...root.querySelectorAll('.ft-d')], R); return root;
}
/** #/players/with/<id> */
export async function fellowRoute(site, id) {
  const here = location.hash; try { await book.ready(); } catch { /* without it there's just no word about how they look */ }
  let e = lookUp(id); if (!e && await cloud.fresh(0)) e = lookUp(id); if (location.hash !== here) return;
  const bubble = book.all('b').find(b => b.owner === 0 && b.d.party), back = bubble ? `<a href="#/story/b/${bubble.id}">${esc(bubble.d.name || 'The party')}</a>` : '<a href="#/story">Story</a>';
  if (e) return fellowPage(site, e, { back }); site.setTitle('Character not found');
  site.view.innerHTML = '<section class="page"><h1>You can’t see this character</h1><p>You can look up the others in your campaign while your DM shows you the party. Ask them to add a party bubble to the story.</p><p><a class="btn" href="#/story">Go to the story</a></p></section>';
}
