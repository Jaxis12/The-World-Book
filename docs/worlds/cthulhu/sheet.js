// Investigators: making one step by step, the ready-made ones, and the sheet to play from. Kept like D&D's characters: the player's own,
// and the DM sees and changes everyone's ({ game: 'cthulhu', character }). A campaign's players see each other's through the copy each
// sheet keeps for its campaign (t 'pc').
import { esc } from '../../js/shared/text.js';
import { cloud } from '../../js/shared/cloud.js';
import { book, newId } from '../../js/shared/saved.js';
import { COC, CHARS, get, brief, href, img, pageTag, link } from './data.js';
import { check, roll, damage, sanLoss, luckFor, half, fifth, LEVELS, derived, rollChars, QUICK, ageRules, improve, pointsOf, die, isDice } from './dice.js';
import { page } from './ref.js';
import { G, cases, say } from './table.js';

const who = () => cloud.who();
export const STATES = { major: 'Major wound', out: 'Unconscious', dying: 'Dying', temp: 'Temporary insanity', indef: 'Indefinite insanity', dead: 'Dead', gone: 'Permanently insane' };
const WORDS = { look: 'Looks', beliefs: 'Ideology and beliefs', people: 'Significant people', places: 'Meaningful places', treasure: 'Treasured possessions', traits: 'Traits', scars: 'Injuries and scars', fears: 'Phobias and manias', tomes: 'Tomes, spells and artifacts', strange: 'Encounters with strange entities', back: 'Backstory' };
const n0 = (v, d = 0) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.round(Number(v)) : d);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** The number a skill starts at for these characteristics: 20, "half DEX", "EDU". */
export function baseOf(s, c) { const b = s?.base; if (typeof b === 'number') return b; const t = String(b ?? '').toLowerCase(), k = t.match(/str|con|siz|dex|int|app|pow|edu/)?.[0]; return k ? (/half|1\/2|\/\s*2|½/.test(t) ? half(c[k] || 0) : /fifth|\/\s*5/.test(t) ? fifth(c[k] || 0) : c[k] || 0) : parseInt(t, 10) || 0; }
/** A skill's specialisations with where they start: { 'Handgun': 20 } from "Handgun 20". */
const kindsOf = s => Object.fromEntries((s.kinds || []).map(k => String(k).match(/^([A-Z][^(]{1,30}?)\s+(\d+)$/)).filter(Boolean).map(m => [m[1], Number(m[2])]));
const special = name => { const m = String(name).match(/^([^(]+?)\s*\((.+)\)$/), s = m && COC.skills.find(x => x.name.toLowerCase() === m[1].toLowerCase()), k = s && Object.entries(kindsOf(s)).find(([n]) => n.toLowerCase() === m[2].toLowerCase()); return k ? { name, base: k[1] } : null; };
/** Everything a new investigator can put points in: fighting and firearms by kind, the rest as one skill to specialise. */
const choices = () => COC.skills.filter(s => !s.rare && !/^cthulhu mythos$/i.test(s.name)).flatMap(s => (s.base === 'varies' && s.kinds ? Object.entries(kindsOf(s)).map(([n, b]) => ({ name: `${s.name} (${n})`, base: b })) : [s]));
const skillNamed = name => { const own = special(name); if (own) return own; const p = String(name).toLowerCase().replace(/\s*\(.*$/, '').trim(); return COC.skills.find(s => s.name.toLowerCase() === String(name).toLowerCase()) || COC.skills.find(s => s.name.toLowerCase().replace(/\s*\(.*$/, '').trim() === p); };
/** A sheet with every field there, whatever was saved. */
export function fresh(c = {}) {
  const ch = Object.fromEntries(Object.keys(CHARS).map(k => [k, clamp(n0(c.chars?.[k], 50), 0, 999)])), age = clamp(n0(c.age, 30), 15, 99), d = derived(ch, age);
  const skills = (Array.isArray(c.skills) ? c.skills : []).filter(s => s && s.name).slice(0, 120).map(s => ({ name: String(s.name).slice(0, 60), v: clamp(n0(s.v), 0, 999), tick: !!s.tick }));
  const mythos = skills.find(s => /^cthulhu mythos$/i.test(s.name))?.v || 0, hpMax = clamp(n0(c.hpMax, d.hp), 1, 999), mpMax = clamp(n0(c.mpMax, d.mp), 0, 999), sanMax = Math.max(0, 99 - mythos);
  return { id: String(c.id || newId(8)).replace(/[^a-z0-9]/g, '').slice(0, 12), name: String(c.name || '').slice(0, 80), player: String(c.player || '').slice(0, 60), job: String(c.job || '').slice(0, 80), age, nation: String(c.nation || '').slice(0, 80), home: String(c.home || '').slice(0, 80), era: String(c.era || '1920s').slice(0, 20), chars: ch, skills,
    hp: clamp(n0(c.hp, hpMax), 0, hpMax), hpMax, mp: clamp(n0(c.mp, mpMax), 0, mpMax), mpMax, san: clamp(n0(c.san, ch.pow), 0, sanMax), sanMax, day: Number.isFinite(c.day) ? clamp(c.day, 0, 99) : clamp(n0(c.san, ch.pow), 0, sanMax), lost: Math.max(0, n0(c.lost)), luck: clamp(n0(c.luck, 50), 0, 99), move: n0(c.move, d.move), db: d.db, build: d.build,
    weapons: (Array.isArray(c.weapons) ? c.weapons : []).slice(0, 20).map(w => ({ name: String(w.name || '').slice(0, 80), skill: String(w.skill || 'Fighting (Brawl)').slice(0, 60), dmg: String(w.dmg || '').slice(0, 40), range: String(w.range || '').slice(0, 40), attacks: String(w.attacks || '1').slice(0, 20), ammo: String(w.ammo || '').slice(0, 20), malf: String(w.malf || '').slice(0, 10), impale: !!w.impale })),
    state: Object.fromEntries(Object.keys(STATES).map(k => [k, !!c.state?.[k]])), words: Object.fromEntries(Object.keys(WORDS).map(k => [k, String(c.words?.[k] || '').slice(0, 6000)])), gear: String(c.gear || '').slice(0, 6000), cash: String(c.cash || '').slice(0, 300), notes: String(c.notes || '').slice(0, 12000),
    case: String(c.case || '').replace(/[^a-z0-9]/g, '').slice(0, 24), pulp: !!c.pulp, face: String(c.face || '').slice(0, 80) };
}
export const list = () => cloud.items().filter(it => it.data?.game === G).map(it => ({ ...fresh(it.data.character), owner: it.owner })).sort((a, b) => a.name.localeCompare(b.name));
export const one = id => { const it = cloud.get(id); return it?.data?.game === G ? { ...fresh(it.data.character), owner: it.owner } : null; };
export const copyId = id => `coc${id}`;
/** Saves a sheet, and the copy its campaign sees. */
export function save(c, owner) {
  const ch = fresh(c), own = owner ?? cloud.get(ch.id)?.owner ?? who()?.me.id; cloud.put(ch.id, { game: G, character: ch }, owner);
  const v = ch.case && book.get(ch.case), was = book.get(copyId(ch.id));
  if (v && (!was || book.mine(was))) book.put({ id: copyId(ch.id), kind: 'a', see: [...new Set([0, v.owner, ...(v.d.who || [])])], d: { g: G, t: 'pc', v: ch.case, owner: own, ch: { ...ch, notes: '' } } }, { undo: false });      // the others see the sheet, never the player's own notes
  else if (was && book.mine(was) && !v) book.remove(copyId(ch.id), { undo: false });
  return ch;
}
/** Deletes a sheet and the copy its campaign had. */
export const removePc = id => { if (book.get(copyId(id)) && book.mine(book.get(copyId(id)))) book.remove(copyId(id), { undo: false }); cloud.remove(id); };
export const skillOf = (c, name) => { const s = c.skills.find(x => x.name.toLowerCase() === String(name).toLowerCase()); return s ? s.v : baseOf(skillNamed(name), c.chars); };
/** Sanity lost, and what it does: 5 or more at once may be temporary insanity, a fifth of the day's Sanity is indefinite, 0 is the end. */
export function loseSanity(c, n) {
  const c2 = fresh({ ...c, san: Math.max(0, c.san - n), lost: c.lost + n }), notes = [];
  if (n > 0 && c2.san === 0) { c2.state.gone = true; notes.push('Sanity 0: permanently insane.'); }
  else { if (n >= 5) notes.push('Lost 5 or more at once: roll INT. If it succeeds, they understand what they saw: temporary insanity.'); if (c2.lost >= Math.max(1, fifth(c.day)) && c2.lost > 0 && !c.state.indef) { c2.state.indef = true; notes.push(`Lost ${c2.lost} today, a fifth or more of ${c.day}: indefinite insanity.`); } }
  return { c: c2, notes };
}
/** Damage taken in one blow: half the most hit points or more is a major wound; more than all of them is death. */
export function hurt(c, n) {
  const c2 = fresh({ ...c, hp: Math.max(0, c.hp - n) }), notes = [];
  if (n > c.hpMax) { c2.state.dead = true; notes.push('More damage at once than their most hit points: dead.'); }
  else { if (n >= c.hpMax / 2 && n > 0) { c2.state.major = true; notes.push('Major wound: they fall, and must make a CON roll or pass out.'); } if (c2.hp === 0) { c2.state.out = true; if (c2.state.major) { c2.state.dying = true; notes.push('0 hit points with a major wound: dying. From the end of the next round, a CON roll every round, or they die, until First Aid. Medicine ends it: then take the ticks off.'); } else notes.push('0 hit points: unconscious.'); } }
  return { c: c2, notes };
}
/** A weapon from the books by its name, or by how the name begins: "Club, small" is the "Club, small (nightstick)". */
export const weaponNamed = (n, l = COC.weapons) => { const k = n.trim().toLowerCase(), is = f => l.find(x => f(x.name.toLowerCase())); return k ? is(x => x === k) || is(x => x.replace(/\s*\(.*$/, '') === k) || is(x => x.startsWith(k)) : undefined; };
/** A ready-made investigator from the book as a sheet. */
export function fromBook(p) {
  const s = p.stats || {}, num = (v, d) => (Number.isFinite(v) ? v : parseInt(v, 10) || d), chars = Object.fromEntries(Object.keys(CHARS).map(k => [k, num(s[k], 50)]));
  const skills = [...(p.skills || []), ...(p.languages || []).map(([n, v]) => [/^language/i.test(n) ? n : `Language (${n})`, v])].filter(x => Number.isFinite(x[1])).map(([name, v]) => ({ name: name.replace(/\*$/, ''), v }));
  if (p.dodge) skills.push({ name: 'Dodge', v: p.dodge }); const weapons = [];
  for (const a of p.combat || []) { const gun = /revolver|pistol|handgun|automatic/i.test(a.name) ? 'Firearms (Handgun)' : /rifle|shotgun/i.test(a.name) ? 'Firearms (Rifle/Shotgun)' : 'Fighting (Brawl)'; const sk = skills.find(x => x.name === gun); if (!sk && Number.isFinite(a.pct)) skills.push({ name: gun, v: a.pct }); if (a.dmg) weapons.push({ name: a.name, skill: gun, dmg: a.dmg.replace(/\s*\+\s*(db|\d+D\d+)$/i, (m, x) => (`+${x}`.toUpperCase() === String(s.db).toUpperCase() ? '' : m)), impale: gun !== 'Fighting (Brawl)' }); }
  return fresh({ name: p.name, age: num(p.age, 30), job: p.job, nation: p.nation, chars, hpMax: num(s.hp), hp: num(s.hp), mpMax: num(s.mp), san: num(s.san, chars.pow), move: num(s.move, 8), luck: Number.isFinite(s.luck) ? s.luck : (die(6) + die(6) + die(6)) * 5, skills, weapons, words: { look: p.look, traits: p.traits, beliefs: p.beliefs, treasure: p.treasure, back: p.back || p.text }, face: p.id });
}

// ------------------------------------------------------------------ pages
export function sheetsView(id, q, site) {
  if (id === 'new') return maker(q, site); if (id) return sheetView(id, site);
  const mine = who()?.me, l = list(), ready = COC.people.filter(p => p.kind === 'investigator');
  return page(site, 'Investigators', `<h1>Investigators</h1><p><a class="btn primary" href="#/coc/investigators/new">Make an investigator</a></p>
    ${l.length ? `<ul class="coc-cards">${l.map(c => `<li><a class="coc-person" href="#/coc/investigators/${c.id}">${img(c.face) || '<i class="noface" aria-hidden="true"></i>'}<span><b>${esc(c.name || 'No name yet')}</b><i>${esc([c.job, c.age].filter(Boolean).join(', '))}</i><small>HP ${c.hp}/${c.hpMax} · Sanity ${c.san} · Luck ${c.luck}${mine?.role === 'dm' && c.owner ? ` · ${esc(who().players.find(p => p.id === c.owner)?.name || '')}` : ''}</small></span></a></li>`).join('')}</ul>` : '<p class="hint">None yet.</p>'}
    ${ready.length ? `<h2 class="coc-group">Ready-made, from the books</h2><ul class="coc-cards">${ready.map(p => `<li><a class="coc-person" href="${href('n', p.id)}">${img(p.id) || '<i class="noface" aria-hidden="true"></i>'}<span><b>${esc(p.name)}</b><i>${esc([p.job, p.age].filter(Boolean).join(', '))}</i><small>${esc(brief(p.nation || '', 40))}</small></span></a></li>`).join('')}</ul>` : ''}`);
}

/** Does an occupation's list of skills have this one? The books write “Art/Craft”, “Own Language” and “Electrical or Mechanical Repair” where the skill list has other names. */
export function jobHas(skills, name) {
  const low = (skills || []).join(' | ').toLowerCase().replace(/\bart\/craft|\bart(?= \()/g, 'art and craft').replace(/own or other language/g, 'language (own) | language (other)').replace(/own language/g, 'language (own)').replace(/other language/g, 'language (other)').replace(/electrical or mechanical repair/g, 'electrical repair | mechanical repair');
  const [, base, kind = ''] = String(name).toLowerCase().match(/^([^(]+?)\s*(?:\((.*)\))?$/) || [, String(name).toLowerCase()]; if (base === 'credit rating') return true; if (/interpersonal/.test(low) && /^(charm|fast talk|intimidate|persuade)$/.test(base)) return true;
  if (base === 'language') return kind === 'own' ? low.includes('language (own)') : /language \(other\)|(^|\| )language( \||$)/.test(low);
  const named = low.split(base).slice(1).map(x => x.match(/^\s*\(([^)]*)/)?.[1] || ''); return named.length > 0 && (!kind || named.some(n => !n || /\b(any|e\.g|two|other|etc|fits)\b/.test(n) || n.split(/,|\/|\bor\b/).some(x => x.trim() && (kind.includes(x.trim()) || x.includes(kind)))));
}
/** Making one: characteristics, age, occupation, skills, story. Everything stays on one page, so nothing is lost going back. */
function maker(q, site) {
  const from = get('people', q.get('from') || ''); if (from) { const made = fromBook(from), had = list().find(c => c.owner === who()?.me.id && c.name === made.name && c.job === made.job), c = had || save(made); if (had) setTimeout(() => toast(`You have ${had.name} already.`), 300); location.replace(`#/coc/investigators/${c.id}`); return; }
  const m = { chars: rollChars(), age: 30, job: '', put: {}, luck: (die(6) + die(6) + die(6)) * 5, extra: [], aged: '' }, jobs = [...COC.occupations].sort((a, b) => a.name.localeCompare(b.name));
  const root = page(site, 'Make an investigator', '<h1>Make an investigator</h1><div data-out></div>', 'coc-file'), out = root.querySelector('[data-out]');
  const job = () => jobs.find(j => j.id === m.job), all = () => [...choices().map(s => ({ name: s.name, base: baseOf(s, m.chars) })), ...m.extra.map(n => ({ name: n, base: baseOf(skillNamed(n), m.chars) }))];
  const pool = () => { const spent = Object.values(m.put).reduce((a, b) => ({ o: a.o + (b.o || 0), p: a.p + (b.p || 0) }), { o: 0, p: 0 }); return { o: job() ? pointsOf(job().points, m.chars) - spent.o : 0, p: m.chars.int * 2 - spent.p }; };
  const inJob = name => { const j = job(); return !!j && jobHas(j.skills, name); };
  const draw = () => {
    const d = derived(m.chars, m.age), a = ageRules(m.age), p = pool(), j = job();
    out.innerHTML = `<div class="coc-panel"><h2>1. Characteristics</h2><p><button type="button" class="btn" data-do="roll">Roll all eight</button> <button type="button" class="btn" data-do="quick">Quick: 40 50 50 50 60 60 70 80</button> <span class="hint">Any number can also be typed. Swap two by typing both.</span></p>
        <div class="coc-chars edit">${Object.entries(CHARS).map(([k, n]) => `<label><small>${n}</small><input type="number" min="1" max="99" data-ch="${k}" value="${m.chars[k]}"><i>${half(m.chars[k])} / ${fifth(m.chars[k])}</i></label>`).join('')}<label><small>Luck</small><input type="number" min="1" max="99" data-luck value="${m.luck}"><i>3D6×5</i></label></div>
        <p class="coc-facts">${[['HP', d.hp], ['MP', d.mp], ['Sanity', d.san], ['Move', d.move], ['Damage bonus', d.db], ['Build', d.build], ['Dodge', d.dodge]].map(([n, v]) => `<span><b>${n}</b> ${v}</span>`).join('')}</p></div>
      <div class="coc-panel"><h2>2. Age</h2><p><label>Age <input type="number" min="15" max="89" data-age value="${m.age}"></label> ${m.aged ? `<b>${esc(m.aged)}</b>` : '<button type="button" class="btn" data-do="age">Apply what this age does</button>'}</p>
        <p class="hint">At ${m.age}: ${[a.eduLess ? `EDU −${a.eduLess}, Luck rolled twice` : `${a.edu} EDU improvement check${a.edu === 1 ? '' : 's'}`, a.take ? `−${a.take} spread over ${a.from.map(x => CHARS[x]).join(', ')}` : '', a.app ? `APP −${a.app}` : ''].filter(Boolean).join('; ')}. An improvement check: D100 over your EDU adds 1D10 to it.${a.take ? ' The button spreads the loss evenly; type the numbers if you want it otherwise.' : ''}</p></div>
      <div class="coc-panel"><h2>3. Occupation</h2><p><select data-job aria-label="Occupation"><option value="">Pick one</option>${jobs.map(x => `<option value="${esc(x.id)}"${x.id === m.job ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></p>
        ${j ? `<p>${esc(j.text || '')} ${pageTag(j)}</p><p><b>Skills:</b> ${esc((j.skills || []).join(', '))}</p>${/\bany\b.*other/i.test((j.skills || []).join(' ')) ? '<p class="hint">“Any other skill” is your own choice: occupation points may go there too, wherever it is in the list.</p>' : ''}<p><b>Credit Rating:</b> ${(j.credit || []).join(' to ')} · <b>Points:</b> ${esc(j.points)}</p>` : '<p class="hint">The occupation decides which skills get the most points.</p>'}</div>
      <div class="coc-panel"><h2>4. Skills</h2><p class="coc-pool"><span class="${p.o < 0 ? 'bad' : ''}"><b>${p.o}</b> occupation points left</span> <span class="${p.p < 0 ? 'bad' : ''}"><b>${p.p}</b> personal interest points left</span></p>
        <p class="coc-add"><input type="text" list="coc-skills" data-new placeholder="Add a specialisation: Science (Biology), Language (Latin)" aria-label="Add a skill"><datalist id="coc-skills">${COC.skills.flatMap(s => (s.rare ? [s.name] : Object.keys(kindsOf(s)).map(n => `${s.name} (${n})`))).map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist><button type="button" class="btn" data-do="add">Add</button></p>
        <div class="coc-scroll"><table class="coc-tab coc-maker"><thead><tr><th scope="col">Skill</th><th scope="col">Starts at</th><th scope="col">Occupation</th><th scope="col">Personal</th><th scope="col">Total</th></tr></thead><tbody>${all().sort((x, y) => inJob(y.name) - inJob(x.name) || x.name.localeCompare(y.name)).map(s => { const u = m.put[s.name] || {}; return `<tr class="${inJob(s.name) ? 'job' : ''}"><th scope="row">${esc(s.name)}</th><td>${s.base}</td><td><input type="number" min="0" max="99" data-put="o" data-s="${esc(s.name)}" value="${u.o || ''}" aria-label="Occupation points in ${esc(s.name)}"></td><td><input type="number" min="0" max="99" data-put="p" data-s="${esc(s.name)}" value="${u.p || ''}" aria-label="Personal points in ${esc(s.name)}"></td><td><b>${s.base + (u.o || 0) + (u.p || 0)}</b></td></tr>`; }).join('')}</tbody></table></div></div>
      <div class="coc-panel"><h2>5. Who they are</h2><p><label>Name <input type="text" data-w="name" value="${esc(m.name || '')}"></label> <label>From <input type="text" data-w="nation" value="${esc(m.nation || '')}"></label></p>${['look', 'beliefs', 'people', 'places', 'treasure', 'traits'].map(k => `<label class="coc-long">${WORDS[k]}<textarea rows="2" data-w="${k}">${esc(m[k] || '')}</textarea></label>`).join('')}
        <p><button type="button" class="btn primary" data-do="done">Save this investigator</button> <span class="coc-warn" role="status"></span></p></div>`;
  };
  const ageing = () => {
    m.young = { chars: { ...m.chars }, luck: m.luck };      // before the years: another age starts from here again
    const a = ageRules(m.age), said = []; m.chars.edu = clamp(m.chars.edu - a.eduLess, 1, 99); if (a.eduLess) said.push(`EDU −${a.eduLess}`);
    for (let i = 0; i < a.edu; i++) { const r = improve(m.chars.edu); m.chars.edu = Math.min(99, r.now); said.push(r.up ? `EDU +${r.up}` : 'the EDU check didn’t raise it'); }
    let t = a.take, i = 0; while (t > 0 && a.from.some(k => m.chars[k] > 5)) { const k = a.from[i++ % a.from.length]; if (m.chars[k] > 5) { m.chars[k] -= 5; t -= 5; } } if (a.take) said.push(`−${a.take} over ${a.from.map(k => CHARS[k]).join(', ')}`);
    m.chars.app = Math.max(1, m.chars.app - a.app); if (a.app) said.push(`APP −${a.app}`); if (a.luck) { m.luck = Math.max(m.luck, (die(6) + die(6) + die(6)) * 5); said.push(`Luck ${m.luck}`); } m.aged = `Done: ${said.join(', ')}`;
  };
  root.addEventListener('change', e => {
    const t = e.target, d = t.dataset, y = window.scrollY; if (d.ch) m.chars[d.ch] = clamp(n0(t.value, m.chars[d.ch]), 1, 99); else if ('luck' in d) m.luck = clamp(n0(t.value, 50), 1, 99); else if ('age' in d) { const now = clamp(n0(t.value, 30), 15, 89); if (m.aged && now !== m.age) { Object.assign(m, { chars: { ...m.young.chars }, luck: m.young.luck, aged: '' }); } m.age = now; } else if ('job' in d) m.job = t.value; else if (d.put) (m.put[d.s] ||= {})[d.put] = clamp(n0(t.value), 0, 99); else if (d.w) { m[d.w] = t.value; return; } else return;
    const key = d.put ? `[data-put="${d.put}"][data-s="${CSS.escape(d.s)}"]` : ''; draw(); window.scrollTo(0, y); if (key) { const rows = [...root.querySelectorAll(`[data-put="${d.put}"]`)], i = rows.findIndex(x => x.dataset.s === d.s); rows[i]?.focus(); }
  });
  root.addEventListener('click', e => {
    const k = e.target.closest('[data-do]')?.dataset.do; if (!k) return;
    if (k === 'roll') { m.chars = rollChars(); m.aged = ''; } if (k === 'quick') { const v = [...QUICK].reverse(), o = ['int', 'edu', 'pow', 'dex', 'con', 'siz', 'app', 'str']; m.chars = Object.fromEntries(o.map((c, i) => [c, v[i]])); m.aged = ''; } if (k === 'age') ageing();
    if (k === 'add') { const v = root.querySelector('[data-new]').value.trim().slice(0, 60); if (v && !all().some(s => s.name.toLowerCase() === v.toLowerCase())) m.extra.push(v); }
    if (k === 'done') {
      const p = pool(), warn = root.querySelector('.coc-warn'); if (!m.name) { warn.textContent = 'Give them a name first.'; return; } if ((p.o < 0 || p.p < 0) && !m.sure) { m.sure = true; warn.textContent = 'More points are spent than there are. Press again to save anyway.'; return; }
      const c = save(fresh({ name: m.name, nation: m.nation, age: m.age, job: job()?.name || '', chars: m.chars, luck: m.luck, skills: all().map(s => ({ name: s.name, v: s.base + (m.put[s.name]?.o || 0) + (m.put[s.name]?.p || 0) })), weapons: [{ name: 'Brawl', skill: 'Fighting (Brawl)', dmg: '1D3' }], words: m }));
      location.hash = `#/coc/investigators/${c.id}`; return;
    }
    const y = window.scrollY; draw(); window.scrollTo(0, y);
  });
  draw(); return root;
}

function sheetView(id, site) {
  let c = one(id); const copy = !c && book.get(copyId(id)); if (!c && copy?.d?.ch) c = { ...fresh(copy.d.ch), owner: copy.d.owner };
  if (!c) return page(site, 'Not found', '<h1>That investigator isn’t here</h1><p><a href="#/coc/investigators">Your investigators</a></p>');
  const can = !copy, st = { dice: 0, diff: 1, edit: false, last: null, note: '' };
  const root = page(site, c.name || 'Investigator', '', 'coc-file coc-sheet');
  const put = (c2, note = '') => { const owner = c.owner; c = { ...save(c2, cloud.get(id) ? undefined : owner), owner }; if (note) st.note = note; draw(); };
  const track = (k, name, now, max) => `<div class="coc-track t-${k}"><small>${name}</small><b>${now}</b>${max !== undefined ? `<i>of ${max}</i>` : ''}${can ? `<span><button type="button" data-step="${k}" data-by="-1" aria-label="${name} down 1">−</button><button type="button" data-step="${k}" data-by="1" aria-label="${name} up 1">+</button></span>` : ''}</div>`;
  const skillBtn = s => `<li${s.tick ? ' class="ticked"' : ''}>${st.edit ? `<input type="text" data-sn="${esc(s.name)}" value="${esc(s.name)}" aria-label="Skill name"><input type="number" data-sv="${esc(s.name)}" value="${s.v}" aria-label="${esc(s.name)}"><button type="button" class="linklike" data-del="${esc(s.name)}" aria-label="Remove ${esc(s.name)}">✕</button>` : `${can ? `<input type="checkbox" data-tick="${esc(s.name)}" ${s.tick ? 'checked' : ''} title="Ticked for improvement" aria-label="${esc(s.name)} ticked for improvement">` : ''}<button type="button" class="coc-skill" data-skill="${esc(s.name)}"><span>${esc(s.name)}</span><b>${s.v}</b><i>${half(s.v)} / ${fifth(s.v)}</i></button>`}</li>`;
  function draw() {
    const v = c.case && book.get(c.case), opts = cases().filter(x => !x.d.over || x.id === c.case), y = window.scrollY, busy = document.activeElement?.dataset?.w;
    if (busy && root.contains(document.activeElement)) return;
    root.innerHTML = `<nav class="coc-crumb"><a href="#/coc/investigators">Investigators</a> › <span>${esc(c.name)}</span></nav><header class="coc-top">${img(c.face, '', 'coc-portrait')}<div><h1>${esc(c.name || 'No name yet')}</h1><p class="lede">${esc([c.job, c.age ? `${c.age} years old` : '', c.nation].filter(Boolean).join(' · '))}</p>${v ? `<p>In <a href="#/coc/c/${v.id}">${esc(v.d.name)}</a></p>` : ''}</div></header>
      <div class="coc-tracks">${track('hp', 'Hit points', c.hp, c.hpMax)}${track('san', 'Sanity', c.san, c.sanMax)}${track('mp', 'Magic points', c.mp, c.mpMax)}${track('luck', 'Luck', c.luck)}<div class="coc-track"><small>Move</small><b>${c.move}</b></div><div class="coc-track"><small>Damage bonus</small><b>${esc(c.db)}</b><i>Build ${c.build}</i></div></div>
      <p class="coc-states">${Object.entries(STATES).map(([k, n]) => (can ? `<label class="${c.state[k] ? 'on' : ''}"><input type="checkbox" data-state="${k}" ${c.state[k] ? 'checked' : ''}> ${n}</label>` : c.state[k] ? `<b>${n}</b>` : '')).join(' ')}</p>
      ${can ? `<div class="coc-rollbar" role="group" aria-label="How to roll"><span class="seg">${[[1, 'Regular'], [2, 'Hard'], [5, 'Extreme']].map(([d, n]) => `<button type="button" data-diff="${d}" aria-pressed="${st.diff === d}">${n}</button>`).join('')}</span><span class="seg">${[[-2, '2 penalty'], [-1, 'Penalty die'], [0, 'Straight'], [1, 'Bonus die'], [2, '2 bonus']].map(([d, n]) => `<button type="button" data-dice="${d}" aria-pressed="${st.dice === d}">${n}</button>`).join('')}</span></div>` : ''}
      <output class="coc-result l${st.last ? (st.last.ok ? st.last.level : st.last.level === 0 ? 0 : 1) : ''}" aria-live="polite">${result()}</output>
      <div class="coc-two"><div>
        <div class="coc-chars">${Object.entries(CHARS).map(([k, n]) => (st.edit ? `<label><small>${n}</small><input type="number" data-ch="${k}" value="${c.chars[k]}"></label>` : `<button type="button" data-skill="${n}"><small>${n}</small><b>${c.chars[k]}</b><i>${half(c.chars[k])} / ${fifth(c.chars[k])}</i></button>`)).join('')}</div>
        ${can ? `<div class="coc-panel coc-quick"><h2>Sanity and harm</h2><p><label>Sanity roll, loss <input type="text" size="8" data-loss value="1/1D6" aria-label="Sanity loss, for success and failure"></label> <button type="button" class="btn" data-do="san">Roll Sanity</button></p><p><label>Damage taken <input type="text" size="8" data-hurt value="1D6" aria-label="Damage, a number or dice"></label> <button type="button" class="btn" data-do="hurt">Take it</button></p><p><button type="button" class="btn" data-do="luck">Luck roll</button> <button type="button" class="btn" data-do="day" title="The day’s Sanity loss starts at 0 again">A new day</button> <button type="button" class="btn" data-do="grow" title="After a scenario: every ticked skill is checked, and Luck too">Improve ticked skills</button></p></div>` : ''}
        <h2>Weapons</h2><ul class="coc-weapons">${c.weapons.map((w, i) => `<li><button type="button" class="coc-roll" data-attack="${i}">${esc(w.name)} <b>${skillOf(c, w.skill)}%</b></button> <button type="button" class="coc-roll dmg" data-hit="${i}">damage <b>${esc(w.dmg)}${/brawl|sword|knife|axe|fighting/i.test(w.skill) && c.db !== '0' ? ` ${esc(c.db)}` : ''}</b></button> <small>${esc([w.range, w.attacks && `${w.attacks} a round`, w.ammo && `${w.ammo} shots`, w.malf && `malfunction ${w.malf}`].filter(Boolean).join(' · '))}</small>${st.edit ? `<button type="button" class="linklike" data-wdel="${i}" aria-label="Remove ${esc(w.name)}">✕</button>` : ''}</li>`).join('') || '<li class="hint">None.</li>'}</ul>
        ${can && COC.weapons.length ? `<p class="coc-add"><input type="text" list="coc-weapons" data-weapon placeholder="Add a weapon" aria-label="Add a weapon"><datalist id="coc-weapons">${COC.weapons.map(w => `<option value="${esc(w.name)}">${esc([w.skill, w.dmg].join(', '))}</option>`).join('')}</datalist><button type="button" class="btn" data-do="weapon">Add</button></p>` : ''}
        ${['gear', 'cash', 'notes'].map(k => words(k, { gear: 'Gear and possessions', cash: 'Cash and assets', notes: 'Notes' }[k], c[k])).join('')}</div>
      <div><h2>Skills ${can ? `<button type="button" class="btn small" data-do="edit">${st.edit ? 'Done' : 'Edit'}</button>` : ''}</h2>${st.edit ? '<p class="coc-add"><input type="text" data-newskill placeholder="Skill to add" aria-label="Skill to add"><button type="button" class="btn" data-do="addskill">Add</button></p>' : ''}<ul class="coc-skilllist">${[...c.skills].sort((a, b) => a.name.localeCompare(b.name)).map(skillBtn).join('')}</ul></div></div>
      <h2>Backstory</h2><div class="coc-words">${Object.entries(WORDS).map(([k, n]) => words(`w.${k}`, n, c.words[k])).join('')}</div>
      ${can ? `<div class="coc-panel"><h2>About this sheet</h2><p><label>Name <input type="text" data-f="name" value="${esc(c.name)}"></label> <label>Occupation <input type="text" data-f="job" value="${esc(c.job)}"></label> <label>Age <input type="number" data-f="age" value="${c.age}"></label> <label>From <input type="text" data-f="nation" value="${esc(c.nation)}"></label></p><p>${['hpMax', 'mpMax', 'move'].map(k => `<label>${{ hpMax: 'Most hit points', mpMax: 'Most magic points', move: 'Move' }[k]} <input type="number" data-f="${k}" value="${c[k]}"></label>`).join(' ')}</p><p><label>Campaign <select data-case><option value="">None</option>${opts.map(x => `<option value="${x.id}"${x.id === c.case ? ' selected' : ''}>${esc(x.d.name)}</option>`).join('')}</select></label></p><p><button type="button" class="btn danger" data-do="remove">Delete this investigator</button></p></div>` : ''}`;
    window.scrollTo(0, y);
  }
  const words = (k, n, t) => (can ? `<label class="coc-long">${n}<textarea rows="${t.length > 160 ? 5 : 2}" data-w="${k}">${esc(t)}</textarea></label>` : t ? `<div class="coc-long"><b>${n}</b><p>${esc(t)}</p></div>` : '');
  function result() {
    const r = st.last; if (!r) return st.note ? `<p>${esc(st.note)}</p>` : '<p class="hint">Press a characteristic, skill or weapon to roll it.</p>';
    const luck = !r.noLuck && can ? luckFor(r) : 0;
    return `<p><b>${esc(r.name)}</b> <strong>${r.n}</strong> <span>${r.ok ? LEVELS[r.level] : r.level === 0 ? 'Fumble' : r.level > 1 ? `${LEVELS[r.level]}, not enough` : 'Failure'}</span> <small>needed ${r.need}${r.dice ? `, rolled ${r.all.join(' and ')}` : ''}</small></p>${!r.ok && !r.noPush && can ? `<p>${r.level !== 0 && !r.pushed && !r.fight ? '<button type="button" class="btn small" data-do="push" title="Say what more you risk. The Keeper decides what a second failure costs.">Push the roll</button>' : ''}${luck > 0 && luck <= c.luck && !r.pushed ? ` <button type="button" class="btn small" data-do="spend" title="Optional rule">Spend ${luck} Luck to succeed</button>` : ''}</p>` : ''}${st.note ? `<p>${esc(st.note)}</p>` : ''}`;
  }
  function rollFor(name, value, more = {}) {
    const r = { ...check(value, { dice: st.dice, diff: st.diff }), name, ...more }; st.last = r; st.note = ''; const s = c.skills.find(x => x.name === name);
    if (r.ok && s && r.dice <= 0 && !/^(credit rating|cthulhu mythos)$/i.test(name)) { s.tick = true; put(c); } else draw(); say(`${c.name}: ${name}, ${r.text}${more.pushed ? ' (pushed)' : ''}`, c.case); return r;
  }
  const value = name => { const k = Object.entries(CHARS).find(([, n]) => n === name)?.[0]; return k ? c.chars[k] : skillOf(c, name); };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (!can && !d.skill && !d.attack && !d.hit) return;
    if (d.diff) { st.diff = Number(d.diff); draw(); } else if (d.dice) { st.dice = Number(d.dice); draw(); }
    else if (d.skill) rollFor(d.skill, value(d.skill));
    else if (d.attack) { const w = c.weapons[d.attack]; rollFor(w.skill, skillOf(c, w.skill), { fight: true, weapon: Number(d.attack) }); }
    else if (d.hit) { const w = c.weapons[d.hit], melee = /fighting/i.test(w.skill), ex = st.last?.weapon === Number(d.hit) && st.last.ok && (w.impale && !melee ? st.last.level >= 4 : st.last.level >= 4), r = damage(isDice(w.dmg) ? w.dmg : '0', { extreme: ex, impale: ex && w.impale }), more = melee && c.db !== '0' ? roll(c.db, { max: ex }) : null, sub = melee && /^-/.test(c.db) ? -Number(c.db.slice(1)) : more?.total || 0, total = Math.max(0, r.total + sub); st.note = `${w.name}: ${total} damage (${r.text}${sub ? `, damage bonus ${sub > 0 ? '+' : ''}${sub}` : ''})`; say(`${c.name}: ${st.note}`, c.case); draw(); }
    else if (d.step) { const by = Number(d.by), k = d.step; if (k === 'san' && by < 0) { const r = loseSanity(c, 1); put(r.c, r.notes.join(' ')); } else put({ ...c, [k]: c[k] + by, ...(k === 'hp' && by > 0 ? { state: { ...c.state, out: !!c.state.dying && !!c.state.out } } : {}) }); }
    else if (d.del) put({ ...c, skills: c.skills.filter(s => s.name !== d.del) }); else if (d.wdel) put({ ...c, weapons: c.weapons.filter((w, i) => i !== Number(d.wdel)) });
    else act(d.do);
  });
  function act(k) {
    if (k === 'edit') { st.edit = !st.edit; draw(); }
    if (k === 'addskill') { const n = root.querySelector('[data-newskill]').value.trim(); if (n && !c.skills.some(s => s.name.toLowerCase() === n.toLowerCase())) put({ ...c, skills: [...c.skills, { name: n, v: baseOf(skillNamed(n), c.chars) }] }); }
    if (k === 'weapon') { const n = root.querySelector('[data-weapon]').value.trim(), w = weaponNamed(n); if (n) put({ ...c, weapons: [...c.weapons, w ? { ...w, malf: String(w.malf || '') } : { name: n, dmg: '1D4' }] }, w ? '' : `“${n}” isn’t in the books, so it does 1D4.`); }
    if (k === 'push' && st.last) rollFor(st.last.name, st.last.skill, { pushed: true });
    if (k === 'spend' && st.last) { const n = luckFor(st.last), r = st.last; st.last = { ...r, n: r.need, ok: true, level: Math.max(2, r.diff === 5 ? 4 : r.diff === 2 ? 3 : 2), noLuck: true }; say(`${c.name}: spends ${n} Luck on ${r.name}`, c.case); put({ ...c, luck: c.luck - n }, `Spent ${n} Luck. No tick for improvement on a roll bought with Luck.`); }
    if (k === 'san') { const t = root.querySelector('[data-loss]').value, r = { ...check(c.san), name: 'Sanity', noPush: true, noLuck: true }; st.last = r; if (!/\d/.test(t)) return; const n = sanLoss(t, r), x = loseSanity(c, n); say(`${c.name}: Sanity, ${r.text}; loses ${n}`, c.case); put(x.c, `Loses ${n} Sanity. ${x.notes.join(' ')}`); }
    if (k === 'hurt') { const t = root.querySelector('[data-hurt]').value, n = isDice(t) ? roll(t).total : 0, x = hurt(c, n); st.last = null; say(`${c.name}: takes ${n} damage`, c.case); put(x.c, `${n} damage. ${x.notes.join(' ')}`); }
    if (k === 'luck') rollFor('Luck', c.luck, { noPush: true, noLuck: true });
    if (k === 'day') put({ ...c, lost: 0, day: c.san }, `A new day: Sanity ${c.san}, nothing lost yet.`);
    if (k === 'grow') { const said = []; let san = 0; const skills = c.skills.map(s => { if (!s.tick) return s; const r = improve(s.v); if (r.up) said.push(`${s.name} +${r.up}`); if (s.v < 90 && r.now >= 90) { const x = roll('2D6').total; san += x; said.push(`mastery: Sanity +${x}`); } return { ...s, v: r.now, tick: false }; }), l = die(100), up = l > c.luck ? roll('1D10').total : 0; st.last = null; put({ ...c, skills, san: c.san + san, luck: Math.min(99, c.luck + up) }, `Improvement: ${said.join(', ') || 'no skill went up'}.${up ? ` Luck +${up}.` : ' Luck stays.'}`); }
    if (k === 'remove' && confirm(`Delete ${c.name || 'this investigator'}? This can’t be undone.`)) { removePc(id); location.hash = '#/coc/investigators'; }
  }
  root.addEventListener('change', e => {
    if (!can) return; const t = e.target, d = t.dataset;
    if (d.w) { const [a, k] = d.w.split('.'); const c2 = k ? { ...c, words: { ...c.words, [k]: t.value } } : { ...c, [a]: t.value }; const owner = c.owner; c = { ...save(c2), owner }; }
    else if (d.tick) put({ ...c, skills: c.skills.map(s => (s.name === d.tick ? { ...s, tick: t.checked } : s)) }); else if (d.state) put({ ...c, state: { ...c.state, [d.state]: t.checked } });
    else if (d.sv) put({ ...c, skills: c.skills.map(s => (s.name === d.sv ? { ...s, v: n0(t.value) } : s)) }); else if (d.sn) put({ ...c, skills: c.skills.map(s => (s.name === d.sn && t.value.trim() ? { ...s, name: t.value.trim() } : s)) });
    else if (d.ch) put({ ...c, chars: { ...c.chars, [d.ch]: n0(t.value, c.chars[d.ch]) } }); else if (d.f) put({ ...c, [d.f]: ['age', 'hpMax', 'mpMax', 'move'].includes(d.f) ? n0(t.value, c[d.f]) : t.value }); else if ('case' in d) put({ ...c, case: t.value });
  });
  draw(); return root;
}
export { WORDS, link };
