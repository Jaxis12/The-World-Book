// Fights in a bubble: choosing the monsters, and what they add up to. Only the DM sees them. tests/test_fights.mjs checks the sums.
import { options, fits, off } from '../monsters/books.js';
import { esc, statBlock } from '../monsters/statblock.js';
import { ask, icon } from '../../../js/shared/ui.js';
import { everyone, once, yearOf } from '../monsters/kinds.js';

/** Minutes one turn takes at the table. */
export const TURN = { foe: 2, player: 4 };
// The rules' XP for each Challenge Rating, and how much XP makes a fight easy, moderate or hard for one character of each level (SRD 5.2).
const XP = { 0: 10, '1/8': 25, '1/4': 50, '1/2': 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900, 11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000, 16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000, 21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000, 26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000 };
const BUDGET = [[50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100], [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100], [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800], [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000]];
const cmp = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare, count = v => Number(v).toLocaleString('en'), many = (n, one, more = `${one}s`) => `${count(n)} ${n === 1 ? one : more}`;
const acOf = c => parseInt(Array.isArray(c.ac) ? c.ac[0]?.value ?? c.ac[0] : c.ac?.value ?? c.ac, 10) || 0, hpOf = c => c.hp?.average ?? c.hp ?? 0;

/** A creature's name at the table: the year only matters on its page. */
export const called = c => c.name.replace(/ \(2014\)$/, '');
/** One line of a fight with its numbers: its own when it has them, otherwise the creature's. */
export function foe(DB, f) {
  const c = DB.bySlug[f.ref], own = f.name && f.name !== (c && called(c)), cr = f.cr || c?.crLabel || '';
  return { ...f, c, own, name: f.name || (c && called(c)) || f.ref, hp: f.hp || (c ? hpOf(c) : 0), ac: f.ac || (c ? acOf(c) : 0), cr, xp: (f.cr ? XP[f.cr] : c?.xp ?? XP[cr]) || 0 };
}
/** What a fight adds up to: how many monsters, all their Hit Points, and the minutes one round takes. */
export function sums(DB, fight, players) {
  const all = fight.foes.map(f => foe(DB, f)), n = all.reduce((t, f) => t + f.n, 0), who = fight.party || players;
  return { all, n, players: who, hp: all.reduce((t, f) => t + f.n * f.hp, 0), noHp: all.filter(f => !f.hp).map(f => f.name), xp: all.reduce((t, f) => t + f.n * f.xp, 0), minutes: n * TURN.foe + who * TURN.player };
}
/** How hard it is for characters of these levels, by the rules' XP. */
export function hard(xp, levels) {
  if (!levels.length || !xp) return ''; const [low, mid, high] = [0, 1, 2].map(i => levels.reduce((t, l) => t + BUDGET[Math.max(1, Math.min(20, l)) - 1][i], 0));
  return xp <= low ? 'easy' : xp <= mid ? 'moderate' : xp <= high ? 'hard' : 'harder than the rules advise';
}
export const playersOf = S => S.members.length || 4;
/** The levels of the characters who'd be in it: one for each player, the missing ones like the others. */
function levels(S, n) {
  const seen = new Set(), got = S.book.demo ? [] : S.party().filter(x => !seen.has(x.owner) && seen.add(x.owner)).map(x => x.ch.level); if (!got.length) return []; const usual = Math.round(got.reduce((a, b) => a + b, 0) / got.length);
  return Array.from({ length: n }, (_, i) => got[i] ?? usual);
}
const time = m => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
/** The totals in a row of boxes. */
function totals(S, fight) {
  const t = sums(S.DB, fight, playersOf(S)), lv = levels(S, t.players), h = hard(t.xp, lv);
  return `<ul class="fg-sums"><li><b>${count(t.n)}</b>${t.n === 1 ? 'monster' : 'monsters'}</li><li title="${t.noHp.length ? `Without ${esc(t.noHp.join(', '))}: no Hit Points known` : 'All the monsters together'}"><b>${count(t.hp)}${t.noHp.length ? '+' : ''}</b>HP in all</li><li title="${t.n} × ${TURN.foe} minutes and ${many(t.players, 'player')} × ${TURN.player} minutes"><b>${time(t.minutes)}</b>a round</li><li title="By the rules, with ${count(t.xp)} XP${lv.length ? ` for ${lv.length} characters of level ${[...new Set(lv)].join(', ')}` : ''}"><b>${count(t.xp)}</b>XP${h ? `, ${h}` : ''}</li></ul>`;
}
const foeLine = f => `${f.n > 1 ? `${f.n} × ` : ''}${f.c ? `<button type="button" class="linklike" data-stat="${f.c.slug}">${esc(f.name)}</button>` : `<b>${esc(f.name)}</b>`} <span>${[f.own && f.c && `use ${esc(f.c.name)}`, f.cr && `CR ${esc(f.cr)}`, f.ac && `AC ${f.ac}`, f.hp ? `${count(f.hp)} HP${f.n > 1 ? ' each' : ''}` : 'HP not known'].filter(Boolean).join(' · ')}</span>`;

/** What this table really takes a turn, from every fight that was run on the site (tracker.js). Null until there's enough to go by. */
export function tablePace(S) {
  const c = { foeMs: 0, foeTurns: 0, pcMs: 0, pcTurns: 0 }; let n = 0; for (const b of S.by.values()) for (const f of b.d.fights || []) if (f.real) { n++; for (const k of Object.keys(c)) c[k] += f.real[k]; }
  return c.foeTurns >= 3 && c.pcTurns >= 3 ? { fights: n, foe: c.foeMs / c.foeTurns / 60000, pc: c.pcMs / c.pcTurns / 60000 } : null;
}
const near = m => (m < 10 ? (Math.round(m * 2) / 2).toLocaleString('en') : String(Math.round(m)));
/** The fights part of the page beside a board. */
export function fightsBox(S, b, can) {
  const list = b.d.fights || []; if (!S.dm || !can) return ''; const at = tablePace(S), on = [...S.items.values()].find(i => i.kind === 'r' && i.d.on);
  const took = f => { if (f.real) { const r = f.real, m = r.ms / 60000; return `<p class="hint">It took ${near(Math.max(0.5, m))} min: ${many(r.rounds, 'round')}.</p>`; } if (!at || f.done) return ''; const t = sums(S.DB, f, playersOf(S)); return `<p class="hint">At your table’s own pace a round is about ${near(Math.max(0.5, t.n * at.foe + t.players * at.pc))} min, going by ${many(at.fights, 'fight')} you ran here.</p>`; };
  return `<section class="fights"><h3>Combat <button type="button" class="linklike" data-fight="new">Add a fight</button></h3>${list.map((f, i) => `<div class="fg${f.done ? ' done' : ''}"><h4>${esc(f.name || 'A fight')}${f.done ? ' <small>over</small>' : ''}</h4>${totals(S, f)}${took(f)}<ul class="fg-foes">${sums(S.DB, f, 1).all.map(x => `<li>${foeLine(x)}</li>`).join('') || '<li class="hint">No monsters yet.</li>'}</ul>${f.note ? `<div class="rich" data-note="${i}"></div>` : ''}<p class="fg-do"><span data-onmap="${i}"></span>${on?.d.from === b.id && on.d.at === i ? `<b class="fg-on">${icon('swords')} Going on now</b>` : f.done || S.book.demo ? '' : `<button type="button" class="btn small primary" data-run="${i}">${icon('swords')} Start</button>`} <button type="button" class="btn small" data-fight="${i}">${icon('edit')} Change</button> <label class="tick"><input type="checkbox" data-over="${i}" ${f.done ? 'checked' : ''}> It’s over</label></p></div>`).join('') || '<p class="hint">Nothing here to fight yet. Players never see this.</p>'}</section>`;
}
/** Wires that part up again after it's drawn. */
export function fightsReady(S, side, id) {
  for (const r of side.querySelectorAll('[data-note]')) S.rich(r, S.by.get(id).d.fights[r.dataset.note].note, id);
  const from = S.camps.find(c => c.id === S.camp)?.from, spots = [...side.querySelectorAll('[data-onmap]')]; if (spots.length && !S.book.demo && window.parent !== window) import('../../../js/maps/inside.js').then(({ fightHere }) => fightHere(S, id, spots, from)).catch(() => {}); if (!from || !spots.length || S.book.demo) return;      // a ready-made campaign: its fights stand ready on battle maps
  Promise.all([import('../../../js/maps/campmaps.js'), import('../../../js/maps/play.js')]).then(async ([{ entry, fightsOf }, { tableLink }]) => { const l = await fightsOf(from); for (const el of spots) if (el.isConnected && entry(l, S.by.get(id), Number(el.dataset.onmap))) el.innerHTML = `${tableLink('dnd', S.camp, 'Set up on the map', { fight: `${id}.${el.dataset.onmap}` })} `; }).catch(() => {});
}
/** A stat block, right here. */
export function showStats(S, slug) {
  const c = S.DB.bySlug[slug]; if (!c) return; ask(c.name, `<div class="fg-stat">${statBlock(c)}</div>`, { yes: '', wide: true, more: `<a class="btn" href="#/m/${c.slug}">Open its page</a>` });
}
export function over(S, id, i, done) { const fights = structuredClone(S.by.get(id).d.fights); fights[i].done = done; S.put({ id, d: { fights } }); }

const CRS = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))], crAt = l => CRS.indexOf(String(l));
/** Set up a fight: search the monsters, choose how many, and see what it adds up to. i: which one, or -1 for a new one. */
export async function editFight(S, id, i = -1) {
  const b = S.by.get(id), was = b.d.fights?.[i], f = structuredClone(was || { name: '', note: '', party: 0, done: false, foes: [] }), DB = S.DB, from = options(DB.list, DB.uses), gone = off(), types = [...new Set(DB.list.map(c => c.type.toLowerCase()))].sort(cmp), cap = t => t[0].toUpperCase() + t.slice(1), opt = (l, on = '') => l.map(([v, n]) => `<option value="${esc(v)}" ${v === on ? 'selected' : ''}>${esc(n)}</option>`).join('');
  const got = await ask(was ? 'Change this fight' : `A fight in ${b.d.name}`, `<div class="row2"><label>Name <input name="name" maxlength="80" value="${esc(f.name)}" placeholder="Ambush at the bridge"></label><label>Players in it <input name="party" type="number" min="1" max="30" value="${f.party || playersOf(S)}"></label></div>
    <div class="fg-now" aria-live="polite"></div>
    <div class="fg-list"></div>
    <fieldset class="fg-find"><legend>Add monsters</legend><div class="fg-search"><input type="search" name="q" placeholder="Search by name, or what it is" aria-label="Search monsters" autofocus><select name="type" aria-label="Kind">${opt([['', 'Any kind'], ...types.map(t => [t, cap(t)]), ['npc', 'Only NPCs'], ['mini', 'Has a mini']])}</select><select name="lo" aria-label="Lowest CR">${opt([['', 'CR from'], ...CRS.map(c => [c, `CR ${c}`])])}</select><select name="hi" aria-label="Highest CR">${opt([['', 'CR to'], ...CRS.map(c => [c, `CR ${c}`])])}</select>${from ? `<select name="book" aria-label="Where it’s from">${from}</select>` : ''}<select name="sort" aria-label="Sort">${opt([['name', 'A to Z'], ['up', 'Lowest CR first'], ['down', 'Highest CR first'], ['hp', 'Most HP first']])}</select></div>
      <ul class="fg-hits"></ul><button type="button" class="linklike" data-own>Add one that isn’t in the book</button></fieldset>
    <label>Notes <textarea name="note" rows="4" maxlength="4000" placeholder="Tactics, the ground, when they run away">${esc(f.note)}</textarea></label>`, {
    wide: true, yes: 'Save the fight', more: was ? '<button class="btn danger" value="cut" formnovalidate>Delete</button>' : '',
    ready: form => {
      const $ = s => form.querySelector(s), E = form.elements, now = () => { f.party = Number(E.party.value) === playersOf(S) ? 0 : Math.max(0, Math.min(30, Math.round(Number(E.party.value) || 0))); $('.fg-now').innerHTML = totals(S, f); };
      const list = () => {
        $('.fg-list').innerHTML = f.foes.map((x, n) => { const o = foe(DB, x); return `<div class="fg-row" data-n="${n}"><span class="fg-count"><button type="button" data-less aria-label="One less">${icon('minus')}</button><input type="number" min="1" max="500" value="${x.n}" aria-label="How many"><button type="button" data-more aria-label="One more">${icon('plus')}</button></span><span class="fg-who">${x.ref && !o.own ? `<button type="button" class="linklike" data-stat="${esc(x.ref)}">${esc(o.name)}</button>` : `<input data-name maxlength="80" value="${esc(x.name)}" placeholder="Its name" aria-label="Name">`}<small>${[o.own && o.c && `uses ${esc(o.c.name)}`, o.cr && `CR ${esc(o.cr)}`, o.ac && `AC ${o.ac}`].filter(Boolean).join(' · ')}</small></span><label>HP each <input type="number" data-hp min="0" max="99999" value="${o.hp || ''}"></label><button type="button" data-cut aria-label="Take ${esc(o.name)} out" title="Take it out">${icon('bin')}</button></div>`; }).join(''); now();
      };
      const hits = () => {
        const words = E.q.value.toLowerCase().split(/\s+/).filter(Boolean), t = E.type.value, lo = E.lo.value ? crAt(E.lo.value) : 0, hi = E.hi.value ? crAt(E.hi.value) : 99, by = { name: (x, y) => cmp(x.name, y.name), up: (x, y) => x.cr - y.cr || cmp(x.name, y.name), down: (x, y) => y.cr - x.cr || cmp(x.name, y.name), hp: (x, y) => hpOf(y) - hpOf(x) }[E.sort.value];
        const all = once(everyone(DB).filter(c => { const hay = `${c.name} ${c.size} ${c.type} ${c.subtype || ''} ${c.alignment} ${(DB.was?.[c.slug] || []).join(' ')}`.toLowerCase(), k = crAt(c.crLabel); return words.every(w => hay.includes(w)) && fits(c, E.book?.value || '', DB.uses, gone) && (!t || (t === 'npc' ? c.npc : t === 'mini' ? DB.art[c.slug] : c.type.toLowerCase() === t)) && k >= lo && k <= hi; })).sort(by);
        $('.fg-hits').innerHTML = all.slice(0, 60).map(c => `<li><button type="button" data-add="${c.slug}">${icon('plus')} <b>${esc(called(c))}</b> <span>${yearOf(c) ? `${yearOf(c)} · ` : ''}${esc(`${c.size} ${c.type}`)} · CR ${esc(c.crLabel)} · AC ${acOf(c)} · ${hpOf(c)} HP</span></button><button type="button" class="linklike" data-stat="${c.slug}" aria-label="Look at ${esc(c.name)}">${icon('eye')}</button></li>`).join('') + (all.length > 60 ? `<li class="hint">And ${all.length - 60} more. Search or filter to see them.</li>` : all.length ? '' : '<li class="hint">Nothing matches.</li>');
      };
      list(); hits();
      form.addEventListener('input', e => {
        const x = e.target, r = x.closest('.fg-row'), o = r && f.foes[r.dataset.n]; if (x.name && 'q type lo hi sort book'.split(' ').includes(x.name)) return hits(); if (x.name === 'party') return now(); if (!o) return;
        if ('hp' in x.dataset) { const c = DB.bySlug[o.ref], v = Math.max(0, Math.round(Number(x.value) || 0)); o.hp = c && v === hpOf(c) ? 0 : v; } else if ('name' in x.dataset) o.name = x.value; else o.n = Math.max(1, Math.min(500, Math.round(Number(x.value) || 1))); now();
      });
      form.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || !e.target.matches('input')) return; e.preventDefault(); if (e.target.name === 'q') $('.fg-hits [data-add]')?.click(); });      // Enter adds the first one found, and never saves half a fight
      form.addEventListener('click', e => {
        const x = e.target.closest('button'); if (!x) return; const d = x.dataset, r = x.closest('.fg-row'), n = Number(r?.dataset.n);
        if (d.stat) return showStats(S, d.stat); if (d.add) { const had = f.foes.find(o => o.ref === d.add && !o.name); if (had) had.n++; else f.foes.push({ ref: d.add, name: '', n: 1, hp: 0, ac: 0, cr: '' }); return list(); }
        if ('own' in d) { f.foes.push({ ref: '', name: 'Someone new', n: 1, hp: 0, ac: 0, cr: '' }); list(); const el = [...form.querySelectorAll('[data-name]')].at(-1); el.focus(); el.select(); return; }
        if (!r) return; if ('less' in d) { if (f.foes[n].n > 1) f.foes[n].n--; else return; } if ('more' in d) f.foes[n].n++; if ('cut' in d) f.foes.splice(n, 1); if ('less' in d || 'more' in d || 'cut' in d) list();
      });
    },
  });
  if (!got) return; const fights = structuredClone(S.by.get(id)?.d.fights || []); if (got.button === 'cut') fights.splice(i, 1); else { Object.assign(f, { name: String(got.get('name')).trim(), note: String(got.get('note')).trim() }); f.foes = f.foes.filter(x => x.ref || x.name.trim()); if (was) fights[i] = f; else fights.push(f); }
  S.put({ id, d: { fights } });
}
