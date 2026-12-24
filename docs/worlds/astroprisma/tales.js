// The story books in a voyage, played as steps with buttons instead of a list of pages: the Cloud IX Casino (placed on the map by its letter,
// the blockade and the door as ways to try, the casino floor with Devil's Dice and Blind Roulette, the side you take and the ending), the
// Sea of Neon (the city on a planet you place: its districts, the Neon Metro, V-Yen, the Job Card and the V-Sec Blacklist, the new leader),
// Vapor Space 3000 (Fairy Song Online's Server Map as a grid you walk, its keys, gates, hearts, events and checkpoint) and 12 Gifts (day by
// day, its tiles put on the map, the Gift deliveries counted, the ending from the count). A step is done by doing it; a game master may skip one.
// Saved on the voyage in d.stories[book] (kept apart per book, so two devices' changes merge). Every name, number and table comes from the packs.
import { esc } from '../../js/shared/text.js';
import { AP, get, md, FACTIONS } from './data.js';
import { hexes, near, ringOf } from './map.js';
import { fieldEffect, effectText, empty } from './effects.js';
import { key, bookTitle, rule, ruleText, ruleNum, ruleLink, tableLink, unlink, opts, whoSel, holds, carries, useUp, facesRow, rowPlayHtml, offersOf, fightWon, ruleBlock, stow } from './exkit.js';
/** A table's note as the story shows it: without the books' bookkeeping "Not rolled:" at its start (it's a step you choose, not a roll). */
const noteOf = x => String(x?.note || '').replace(/^\s*Not rolled:\s*/i, '');

export const TALES = ['12gifts', 'cloud-ix-casino', 'sea-of-neon', 'vapor-space-3000'];
const FW = { warg: /\bW\.?A\.?R\.?G\b/i, federation: /\bI\.?S\.?F\b|Federation/i, medusa: /Medusa/i, corsair: /Corsair/i, synth: /Synth/i };
const factionIn = t => FACTIONS.find(f => FW[f].test(String(t || ''))) || '';
const btn = (o, label, cls = 'small', extra = '') => `<button type="button" class="btn ${cls}" data-ex-tale='${esc(JSON.stringify(o))}' ${extra}>${esc(label)}</button>`;
const free = (v, s, n, hx = v.d.hexes) => { const sy = get('systems', v.d.sys?.[s]?.type); return n > 0 && !hx?.[key(s, n)] && !(sy?.barriers || []).includes(n) && !(sy?.bases || []).includes(n); };
const firstLink = (text, kind) => new RegExp(String.raw`\[\[${kind}:([a-z0-9-]+)`).exec(String(text || ''))?.[1] || '';
/** The steps of a story book that aren't one of these: its opening rule, then its places that aren't rolled, in book order. */
export function storySteps(id) {
  const rules = AP.rules.filter(r => r.src === id).map(r => ({ id: r.id, kind: 'r', title: r.title || r.id }));
  if (id === '12gifts') return rules.filter((r, i) => /day/.test(r.id) || i === 0);
  const first = rules.find(r => r.id === id) || rules[0], places = AP.tables.filter(t => t.src === id && !t.dice && (t.group === 'other' || t.group === 'sidequests')).map(t => ({ id: t.id, kind: 't', title: t.name }));
  return [...(first ? [first] : []), ...places];
}
const here = (v, st) => !!st?.place && (v.d.s || 0) === (st.s || 0) && v.d.at === st.place;
const skipBtn = (o, id, v = null) => (o.runs ? btn({ id, do: 'skip' }, `Skip this step${(v?.d?.mode ?? o.mode) === 'gm' ? ' (game master)' : ''}`, 'small', 'title="Goes on without doing it; the journal says so"') : '');
const awayHint = st => `<p class="hint">Fly to hex ${st.place}${st.s ? ` (system ${st.s + 1})` : ''} to go on.</p>`;
/** Where a row's ways stand: { passed, failed } from what was done with it (a success, a fight won, something used up, a need met). */
function wayState(v, k) {
  const ds = Object.entries(v.d.exdone || {}).filter(([kk]) => kk.startsWith(`${k}:`)).map(([, x]) => x);
  return { passed: ds.some(x => x.ok === true) || fightWon(v, `x:${k}`), failed: ds.some(x => x.ok === false) };
}

// ------------------------------------------------------------------ the Cloud IX Casino
const CIX = 'cloud-ix-casino', CT = { blockade: 'cloud-ix-blockade', door: 'cloud-ix-entrance', turn: 'cloud-ix-turn-of-events', end: 'cloud-ix-grand-finale', dice: 'devils-dice' };
/** The closest empty Outer Ring tile to the ship (the casino's house rule), or 0. */
export function casinoHex(v, hx = v.d.hexes) {
  const s = v.d.s || 0, seen = new Set([v.d.at || 0]); let ring = [v.d.at || 0];
  while (ring.length) { const hit = ring.filter(n => ringOf(n) === 'outer' && free(v, s, n, hx)).sort((a, b) => a - b)[0]; if (hit) return hit; const next = []; for (const h of ring) for (const m of near(h)) if (!seen.has(m)) { seen.add(m); next.push(m); } ring = next; }
  return 0;
}
const casinoEntry = cyc => ({ name: bookTitle(CIX).slice(0, 40) || 'Casino', kind: 'event', placed: true, story: CIX, cycle: cyc, at: Date.now() });
/** The letter: the story starts and the casino goes on the map (fields for put, or null). hx: the hexes as they are after the move. */
export function casinoLetter(v, hx = v.d.hexes) {
  if (!storySteps(CIX).length || v.d.stories?.[CIX]) return null; const s = v.d.s || 0, n = casinoHex(v, hx), cyc = (v.d.cycle || 0) + 1;
  return { stories: { ...(v.d.stories || {}), [CIX]: { step: 0, c: cyc, s, place: n } }, ...(n ? { hexes: { ...(hx || {}), [key(s, n)]: casinoEntry(cyc) } } : {}), n };
}
/** Is a hex entry the Cloud IX (put there by the story, or marked by hand with its name)? */
export const isCasino = e => !!e && (e.story === CIX || (!!bookTitle(CIX) && /cloud\s*(ix|xi)/i.test(String(e.name || ''))));
/** The casino's floor is open: the crew broke in (or the hex was marked by hand), and it hasn't become a Settlement. */
export const casinoOpen = (v, e) => { const st = v.d.stories?.[CIX]; return isCasino(e) && !(st?.end && st.settle) && (!st || e.story !== CIX || !!st.inside); };
const stakeOf = () => Number(/pay (\d+) Serum/i.exec(get('tables', CT.dice)?.note || '')?.[1]) || 0;
function casinoHtml(v, o) {
  const st = v.d.stories?.[CIX], at = here(v, st), steps = ['The letter', 'The blockade', 'The door', 'The casino floor', 'A turn of events', 'The ending'], i = Math.min(st.step || 0, 5), play = o.play;
  const head = `<p class="ap-steps">${steps.map((t, j) => `<span class="${j < i ? 'ok' : j === i ? 'on' : ''}">${j + 1}. ${esc(t)}</span>`).join(' ')}</p>`;
  if (st.end) return `${head}<p><b>The story is over:</b> ${esc(st.end)}</p>`;
  let body = '';
  if (i === 0) body = `${ruleBlock(CIX, 600)}${st.place ? `<p>The casino is on <b>hex ${st.place}</b>.</p>` : `<p class="warn">There was no empty Outer Ring tile for the casino.</p>${play ? btn({ id: CIX, do: 'place' }, 'Look again for a tile') : ''}`}
    ${play && st.place ? `<p>${btn({ id: CIX, do: 'next' }, 'Head for the casino', 'small primary')}</p>` : ''}`;
  else if (i === 1 || i === 2) {
    const tid = i === 1 ? CT.blockade : CT.door, t = get('tables', tid), way = i === 1 ? st.wayB : st.wayD, k = way !== undefined ? `cix:${i}:${way}` : '', ws = k ? wayState(v, k) : null;
    body = `${t?.note ? `<p>${esc(unlink(noteOf(t)).split(';')[0])}.</p>` : ''}${!at ? awayHint(st) : ''}
      <p class="ap-rollbar" role="group" aria-label="Pick a way">${(t?.rows || []).map((r, j) => btn({ id: CIX, do: 'way', i: j }, r.name || `Way ${j + 1}`, `small ${j === way ? 'on' : ''}`, `${play && at && !(ws?.passed) ? '' : 'disabled'} aria-pressed="${j === way}"`)).join('')}</p>
      ${k ? `<div class="ap-way"><p><b>${esc(t.rows[way]?.name || '')}:</b> ${esc(unlink(t.rows[way]?.text || ''))}</p>${rowPlayHtml(v, k, `t|${tid}|${way}`, { who: o.who, play: play && at, renown: v.d.renown })}
        ${ws.passed ? `<p class="ok">You got through.</p>${play ? btn({ id: CIX, do: 'next' }, i === 1 ? 'On to the docks' : 'Into the casino', 'small primary') : ''}` : ws.failed ? '<p class="warn">That way is closed now: pick another (a fight is always left).</p>' : ''}</div>` : '<p class="hint">Pick how you get past.</p>'}`;
  } else if (i === 3) {
    const amb = firstLink(ruleText(CIX), 'g'), has = amb && holds(o.who, amb), floor = 'cloud-ix-casino-floor', foes = [...new Set([...ruleText(floor).matchAll(/\[\[e:([a-z0-9-]+)/g)].map(m => m[1]))].filter(id => get('enemies', id));
    const rou = st.rou, rr = ruleText('blind-roulette'), rStake = Number(/Pay \*\*(\d+) Serum\*\*/i.exec(rr)?.[1]) || 0;
    body = `${ruleBlock(floor, 420)}${!at ? awayHint(st) : ''}
      <div class="ap-casino"><h4>${esc(get('tables', CT.dice)?.name || 'Dice')} <small>${stakeOf()} Serum a game</small></h4>${play && at ? `<p class="ap-add">${whoSel(o.who, 'who')}${btn({ id: CIX, do: 'dice' }, `Roll 3d6 (${stakeOf()} Serum)`, 'small primary')}</p>` : ''}${st.dice ? `<p class="ap-rolled">${esc(st.dice)}</p>` : ''}
      <h4>${esc(rule('blind-roulette')?.title || 'Roulette')} <small>${rStake} Serum</small></h4>${rou ? `<p>Last roll <b>${rou.last}</b>; winnings <b>${rou.pot}</b> Serum. Higher or lower next?</p>${play && at ? `<p class="ap-rollbar">${btn({ id: CIX, do: 'rou', how: 'hi' }, 'Higher')}${btn({ id: CIX, do: 'rou', how: 'lo' }, 'Lower')}${rou.pot ? btn({ id: CIX, do: 'rou', how: 'stop' }, `Walk away with ${rou.pot} Serum`, 'small primary') : ''}</p>` : ''}` : play && at ? `<p class="ap-add">${whoSel(o.who, 'who')}${btn({ id: CIX, do: 'rou', how: 'start' }, `Play (${rStake} Serum)`)}</p>` : ''}${st.rouSaid ? `<p class="ap-rolled">${esc(st.rouSaid)}</p>` : ''}
      ${foes.length && play && at && !has ? `<h4>Steal it</h4><p class="ap-rollbar">${foes.map(f => (fightWon(v, `cix:steal:${f}`) ? (st.stole ? '' : `${whoSel(o.who, 'who')}${btn({ id: CIX, do: 'stole', f }, `Take the ${get('gear', amb)?.name || 'prize'} from ${get('enemies', f).name}`, 'small primary')}`) : `<button type="button" class="btn small" data-ex-fight='${esc(JSON.stringify({ refs: [f], key: `cix:steal:${f}` }))}' ${v.d.fight?.on ? 'disabled' : ''}>Knock out ${esc(get('enemies', f).name)} (a fight)</button>`)).join('')}</p>` : ''}
      ${at && v.id ? `<p><a class="btn small" href="#/ap/market/gear?v=${v.id}&h=${st.place}">The casino’s shops: catwalk, bar and lounge</a></p>` : ''}</div>
      ${has ? `<p class="ok">${esc(has.name || 'Someone')} has the ${esc(get('gear', amb)?.name || '')}.</p>${play && at ? btn({ id: CIX, do: 'next' }, 'Go backstage', 'small primary') : ''}` : `<p class="hint">Chapter IV starts once someone aboard holds the ${esc(get('gear', amb)?.name || 'prize')}.</p>`}`;
  } else if (i === 4) {
    const t = get('tables', CT.turn), side = st.side, fk = side !== undefined ? `cix:turn:${side}` : '';
    body = `${t?.note ? `<p>${esc(unlink(noteOf(t)).split('. ').slice(0, 3).join('. '))}.</p>` : ''}<p class="ap-rollbar" role="group" aria-label="Choose a side">${(t?.rows || []).map((r, j) => btn({ id: CIX, do: 'side', i: j }, r.name || `Side ${j + 1}`, `small ${j === side ? 'on' : ''}`, `${play && side === undefined ? '' : 'disabled'}`)).join('')}</p>
      ${side !== undefined ? `<p><b>${esc(t.rows[side]?.name || '')}:</b> ${esc(unlink(t.rows[side]?.text || ''))}</p>${fightWon(v, fk) ? `<p class="ok">Won.</p>${play ? btn({ id: CIX, do: 'next' }, 'The Grand Finale', 'small primary') : ''}` : play && !(v.d.fight?.on && !v.d.fight.sim) ? `<button type="button" class="btn small primary" data-ex-fight='${esc(JSON.stringify({ refs: t.rows[side]?.fight || [], key: fk }))}'>Start the fight</button>` : ''}` : ''}`;
  } else {
    const side = st.side ?? 0, turnRow = get('tables', CT.turn)?.rows?.[side], end = get('tables', CT.end)?.rows?.[side];
    body = `${end ? `<p><b>${esc(end.name || '')}:</b> ${esc(unlink(end.text || ''))}</p>` : ''}${turnRow && !offersOf(turnRow).plain.gear.length && !Object.keys(offersOf(turnRow).plain.add).length ? '' : rowPlayHtml(v, `cix:turnloot:${side}`, `t|${CT.turn}|${side}`, { who: o.who, play, noFight: true })}
      ${rowPlayHtml(v, `cix:end:${side}`, `t|${CT.end}|${side}`, { who: o.who, play })}${play ? `<p>${btn({ id: CIX, do: 'end' }, 'Close the story', 'small primary')}</p>` : ''}`;
  }
  return `${head}${body}${i < 5 ? skipBtn(o, CIX, v) : ''}`;
}
function casinoRun(tx, o, st) {
  const d = tx.d, t = n => get('tables', n);
  if (o.do === 'place') { const n = casinoHex(tx.v, tx.hexes()); if (!n) return tx.no('There’s no empty Outer Ring tile left for it.'); tx.place(n, casinoEntry(tx.cyc)); tx.story(CIX, { place: n, s: tx.s }); return tx.say(`${bookTitle(CIX)}: placed on hex ${n}.`); }
  const at = here(tx.v, st);
  if (o.do === 'next') {
    const i = st.step || 0;
    if (i === 0 && !st.place) return tx.no('Place the casino first.');
    if (i === 1 || i === 2) { const way = i === 1 ? st.wayB : st.wayD; if (way === undefined || !wayState(tx.v, `cix:${i}:${way}`).passed) return tx.no('First get past: pick a way and do it.'); }
    if (i === 3) { const amb = firstLink(ruleText(CIX), 'g'); if (amb && !holds(tx.all(), amb)) return tx.no(`Nobody aboard holds the ${get('gear', amb)?.name || 'prize'} yet.`); }
    if (i === 4 && !fightWon(tx.v, `cix:turn:${st.side}`)) return tx.no('Win the fight first.');
    tx.story(CIX, { step: i + 1, ...(i === 2 ? { inside: true } : {}) }); return tx.say(`${bookTitle(CIX)}: ${['', 'past the blockade', 'inside the casino', 'backstage with the prize', 'the Grand Finale'][i + 1] || 'on'}.`);
  }
  if (o.do === 'way') { if (!at) return tx.no(`Fly to hex ${st.place} first.`); const i = st.step, tid = i === 1 ? CT.blockade : CT.door, r = t(tid)?.rows?.[Number(o.i)]; if (!r) return tx.no('There’s no such way.');
    tx.story(CIX, i === 1 ? { wayB: Number(o.i) } : { wayD: Number(o.i) }); return tx.say(`${bookTitle(CIX)}: trying ${r.name}.`); }
  if (o.do === 'dice') {
    if (!at) return tx.no(`Fly to hex ${st.place} first.`); const c = tx.who(o.who), tb = t(CT.dice); if (!c) return tx.no('Pick who plays.'); if (!tb) return tx.no('The game isn’t in your books.');
    const why = tx.charge(c, { serum: stakeOf() }); if (why) return tx.no(why);
    const faces = [tx.rng(6), tx.rng(6), tx.rng(6)], i = facesRow(tb, faces), row = tb.rows[i], e = row ? fieldEffect(row) : empty();
    const got = row && (Object.keys(e.add).length || e.gear.length) ? tx.give(e, tx.who(c.id)) : '', line = `${faces.join(' · ')}: ${row ? `${row.name}${got ? `, ${got}` : `: ${unlink(row.text)}`}` : 'no match, the stake is lost'}`;
    tx.story(CIX, { dice: `${c.name || 'A Spacefarer'}: ${line}` }); return tx.say(`${c.name || 'A Spacefarer'} played ${tb.name} (${stakeOf()} Serum): ${line}.`);
  }
  if (o.do === 'rou') {
    if (!at) return tx.no(`Fly to hex ${st.place} first.`); const rr = ruleText('blind-roulette'), stake = Number(/Pay \*\*(\d+) Serum\*\*/i.exec(rr)?.[1]) || 0, win = Number(/gain \*\*(\d+) Serum\*\*/i.exec(rr)?.[1]) || 0, name = rule('blind-roulette')?.title || 'Roulette';
    if (o.how === 'start') { const c = tx.who(o.who); if (!c) return tx.no('Pick who plays.'); const why = tx.charge(c, { serum: stake }); if (why) return tx.no(why); const last = tx.rng(20);
      tx.story(CIX, { rou: { who: c.id, last, pot: 0 }, rouSaid: `${c.name || 'A Spacefarer'} paid ${stake} Serum: the d20 shows ${last}.` }); return tx.say(`${c.name || 'A Spacefarer'} sat down at ${name} (${stake} Serum): ${last}.`); }
    const rou = st.rou; if (!rou) return tx.no('Start a game first.'); const c = tx.who(rou.who);
    if (o.how === 'stop') { if (c && rou.pot) tx.give({ ...empty(), add: { serum: rou.pot } }, c); tx.story(CIX, { rou: null, rouSaid: `${c?.name || 'They'} walked away with ${rou.pot} Serum.` }); return tx.say(`${c?.name || 'A Spacefarer'} left ${name} with ${rou.pot} Serum.`); }
    let n = tx.rng(20), again = 0; while (n === rou.last && again < 20) { n = tx.rng(20); again++; }      // the rule of evens: the same number is rolled again
    const right = o.how === 'hi' ? n > rou.last : n < rou.last;
    if (!right) { tx.story(CIX, { rou: null, rouSaid: `${n}: wrong. The game is over and the winnings are lost.` }); return tx.say(`${c?.name || 'A Spacefarer'} guessed ${o.how === 'hi' ? 'higher' : 'lower'} at ${name}: ${n}, wrong; the winnings are lost.`); }
    const pot = rou.pot ? rou.pot * 2 : win; tx.story(CIX, { rou: { ...rou, last: n, pot }, rouSaid: `${n}: right! Winnings ${pot} Serum.` }); return tx.say(`${c?.name || 'A Spacefarer'} guessed right at ${name} (${n}): ${pot} Serum so far.`);
  }
  if (o.do === 'stole') { const amb = firstLink(ruleText(CIX), 'g'), c = tx.who(o.who); if (!fightWon(tx.v, `cix:steal:${o.f}`)) return tx.no('Win that fight first.'); if (!c) return tx.no('Pick who takes it.');
    const got = tx.give({ ...empty(), gear: [amb] }, c); tx.story(CIX, { stole: true }); return tx.say(`${c.name || 'A Spacefarer'} took ${got || 'the prize'} from the unconscious guest.`); }
  if (o.do === 'side') { const r = t(CT.turn)?.rows?.[Number(o.i)]; if (!r) return tx.no('There’s no such side.'); if (st.side !== undefined) return tx.no('The side is taken.'); tx.story(CIX, { side: Number(o.i) }); return tx.say(`${bookTitle(CIX)}: ${r.name}.`); }
  if (o.do === 'end') {
    const side = st.side ?? 0, end = t(CT.end)?.rows?.[side]; if ((st.step || 0) < 5) return tx.no('The story isn’t at its ending yet.');
    const f = factionIn(/becomes an? \*\*([^*]+?) Settlement\*\*/i.exec(end?.text || '')?.[1]), patch = { end: end?.name || 'The end', ...(f ? { settle: f } : {}) };
    if (f && st.place) { const k = key(st.s || 0, st.place), was = tx.hexes()[k] || {}; tx.place(st.place, { ...was, name: `${get('factions', f)?.name || f} Settlement`.slice(0, 40), kind: 'settlement', faction: f, placed: true, story: CIX, at: Date.now() }); }
    tx.story(CIX, patch); tx.quest(bookTitle(CIX), true); return tx.say(`${bookTitle(CIX)} is over: ${end?.name || 'the end'}.${f ? ` The casino is now a ${get('factions', f)?.name || f} Settlement.` : ''}`);
  }
  return false;
}

// ------------------------------------------------------------------ the Sea of Neon
const SON = 'sea-of-neon';
const districts = () => [...ruleText(SON).matchAll(/\[\[t:([a-z0-9-]+)/g)].map(m => m[1]).filter((id, i, a) => a.indexOf(id) === i && get('tables', id) && get('tables', id).src === SON && get('tables', id).group !== 'sidequests' && !/leader/.test(id));
const norm = s => String(s || '').toLowerCase().replace(/^the\s+/, '').trim();
/** The Neon Metro's lines, read from its rule: [{ name, stops: [district table ids] }] */
export function metroLines() {
  const t = ruleText('neon-metro'), all = districts().map(id => [id, norm(get('tables', id).name)]);
  return [...t.matchAll(/\*\*([^*]+?Line)\*\*[^:\n]*:\s*([^\n]+)/g)].map(m => ({ name: m[1].trim(), stops: m[2].replace(/\.\s*$/, '').split(/,\s*/).map(x => all.find(([, n]) => n === norm(x) || n.includes(norm(x)) || norm(x).includes(n))?.[0]).filter(Boolean) }));
}
const linesAt = tid => metroLines().filter(l => l.stops.includes(tid));
const tripCost = () => ruleNum('neon-metro', /costs \*\*(\d+) Serum\*\*/i, 0);
const passId = () => firstLink(ruleText('neon-metro'), 'g');
const passTrips = () => ruleNum('neon-metro', /(\d+) trips/i, 0);
/** A district only some may enter ("Galtstone Hills only lets in people holding a VIP Card"): the gear it asks for, or ''. */
const gateOf = tid => { const nm = norm(get('tables', tid)?.name); for (const m of ruleText('neon-metro').matchAll(/([A-Z][\w' -]+?) only lets in people holding an? \[\[g:([a-z0-9-]+)/g)) if (norm(m[1]) === nm || nm.includes(norm(m[1]))) return m[2]; return ''; };
const rate = () => ruleNum('v-yen', /1 V-Yen = \*\*(\d+) Serum\*\*/i, 0);
const hustles = () => AP.tables.find(t => t.src === SON && t.group === 'sidequests') || null;
const leaders = () => AP.tables.find(t => t.src === SON && /leader/.test(t.id)) || null;
const exchangeAt = tid => (get('tables', tid)?.rows || []).some(r => /exchanged/i.test(r.text || ''));
function neonHtml(v, o) {
  const st = v.d.stories[SON], play = o.play, s = v.d.s || 0;
  if (st.end) return `<p><b>The story is over:</b> ${esc(st.end)}</p>`;
  if (!st.place) { const list = hexes().map(h => h.n).filter(n => free(v, s, n));
    return `${ruleBlock(SON, 420)}${play ? `<p class="ap-add"><label>Put the planet on hex <select data-ex-neonhex>${opts(list.map(n => [n, `${n} (${ringOf(n)} ring)`]))}</select></label>${btn({ id: SON, do: 'place' }, 'Put it there', 'small primary')}</p>` : '<p class="hint">Not on the map yet.</p>'}${skipBtn(o, SON, v)}`; }
  if (!here(v, st)) return `<p>The city is on <b>hex ${st.place}</b>${st.district ? `; the crew was last in ${esc(get('tables', st.district)?.name || '')}` : ''}.</p>${awayHint(st)}<p class="hint">V-Yen: ${st.vyen || 0}.</p>`;
  const tid = st.district || districts()[0], t = get('tables', tid), lines = linesAt(tid), hu = hustles(), job = hu ? AP.gear.find(g => (hu.note || '').includes(g.name))?.id : '', canJob = job && holds(o.who, job);
  const showHu = hu && (t?.rows || []).some(r => (r.text || '').includes(`[[t:${hu.id}]]`) || /side.?hustle/i.test(r.name || ''));
  const reach = [...new Set(lines.flatMap(l => l.stops))].filter(x => x !== tid), pass = passId(), lt = leaders();
  return `<p class="ap-neonbar"><b>${esc(t?.name || '')}</b> · V-Yen <b>${st.vyen || 0}</b> · ${st.black ? '<span class="warn">on the V-Sec Blacklist</span>' : 'not on the Blacklist'} ${play ? btn({ id: SON, do: 'black' }, st.black ? 'Off the Blacklist' : 'Put us on the Blacklist') : ''}</p>
    ${t?.note ? `<p class="hint">${esc(unlink(noteOf(t)))}</p>` : ''}
    ${(t?.rows || []).map((r, i) => `<div class="ap-way"><p><b>${esc(r.name || '')}</b> ${esc(unlink(r.text || ''))}</p>${rowPlayHtml(v, `neon:${tid}:${i}`, `t|${tid}|${i}`, { who: o.who, play, buyAt: [r.name] })}</div>`).join('')}
    ${rowPlayHtml(v, `neon:${tid}:shop`, `t|${tid}|0`, { who: o.who, play, buyAt: [t?.name], noFight: true }).match(/<p class="ap-gain ap-buyhere">[\s\S]*<\/p>$/)?.[0] || ''}
    ${showHu ? `<div class="ap-way"><h4>${esc(hu.name)}</h4>${canJob ? hu.rows.map((r, i) => `<p><b>${esc(r.name || '')}</b> ${esc(unlink(r.text || ''))}</p>${rowPlayHtml(v, `neon:hustle:${i}`, `t|${hu.id}|${i}`, { who: o.who, play })}`).join('') : `<p class="hint">You need a ${esc(get('gear', job)?.name || 'card')} to take these jobs.</p>`}</div>` : ''}
    ${exchangeAt(tid) && rate() ? `<p class="ap-add"><b>Exchange</b> 1 V-Yen = ${rate()} Serum ${play ? `${whoSel(o.who, 'who')}${btn({ id: SON, do: 'swap', how: 'buy' }, `Buy 1 V-Yen (${rate()} Serum)`)}${btn({ id: SON, do: 'swap', how: 'sell' }, `Sell 1 V-Yen (+${rate()} Serum)`, 'small', (st.vyen || 0) < 1 ? 'disabled' : '')}` : ''}</p>` : ''}
    <div class="ap-metro"><h4>${esc(rule('neon-metro')?.title || 'Metro')} <small>${lines.map(l => esc(l.name)).join(', ')}</small></h4>${play ? `<p class="ap-add">${whoSel(o.who, 'who')}${reach.map(x => btn({ id: SON, do: 'go', to: x }, `${get('tables', x)?.name}${gateOf(x) ? ` (${get('gear', gateOf(x))?.name || 'a pass'})` : ''}`)).join('')}</p><p class="hint">A trip is ${tripCost()} Serum, or a ride on a ${esc(get('gear', pass)?.name || 'pass')} (${passTrips()} rides).${Object.keys(st.trips || {}).length ? ` Rides left: ${Object.entries(st.trips).map(([id, n]) => `${esc(o.all.find(c => c.id === id)?.name || 'someone')} ${n}`).join(', ')}.` : ''}</p>` : ''}</div>
    ${lt ? `<details class="ap-way"><summary>${esc(lt.name)}</summary><p class="hint">${esc(unlink(noteOf(lt)))}</p>${st.leader === undefined ? `<p class="ap-rollbar">${lt.rows.map((r, i) => btn({ id: SON, do: 'leader', i }, r.name || `Leader ${i + 1}`, 'small', play ? '' : 'disabled')).join('')}</p>` : `<p><b>${esc(lt.rows[st.leader]?.name || '')}:</b> ${esc(unlink(lt.rows[st.leader]?.text || ''))}</p>${rowPlayHtml(v, `neon:leader:${st.leader}`, `t|${lt.id}|${st.leader}`, { who: o.who, play })}${play ? btn({ id: SON, do: 'end' }, 'Close the story', 'small primary') : ''}`}</details>` : ''}`;
}
function neonRun(tx, o, st) {
  if (o.do === 'place') { const n = Number(o.n); if (!free(tx.v, tx.s, n, tx.hexes())) return tx.no('Pick an empty tile.'); tx.place(n, { name: bookTitle(SON).slice(0, 40) || 'City', kind: 'planet', placed: true, story: SON, cycle: tx.cyc, at: Date.now() });
    tx.story(SON, { place: n, s: tx.s, district: districts()[0] || '' }); return tx.say(`${bookTitle(SON)}: the planet is on hex ${n}.`); }
  if (o.do === 'black') { tx.story(SON, { black: !st.black }); return tx.say(st.black ? 'Off the V-Sec Blacklist.' : 'On the V-Sec Blacklist.'); }
  if (!here(tx.v, st)) return tx.no(`Fly to hex ${st.place} first.`);
  if (o.do === 'go') {
    const to = String(o.to || ''), from = st.district || districts()[0], c = tx.who(o.who); if (!get('tables', to)) return tx.no('There’s no such district.'); if (!c) return tx.no('Pick who pays the trip.');
    if (!linesAt(from).some(l => l.stops.includes(to))) return tx.no('No line from here goes there: change at a shared station.');
    const gate = gateOf(to); if (gate && !carries(c, gate)) return tx.no(`${get('tables', to).name} only lets in people with a ${get('gear', gate)?.name || 'pass'}.`);
    const pass = passId(), trips = { ...(st.trips || {}) }; let how;
    if (pass && carries(c, pass)) { const left = (trips[c.id] ?? passTrips()) - 1; trips[c.id] = left; if (left <= 0) { const c2 = useUp(c, pass); if (c2) tx.change(c2); delete trips[c.id]; } how = `a ride on the ${get('gear', pass)?.name || 'pass'}${left > 0 ? ` (${left} left)` : ', its last'}`; }
    else { const why = tx.charge(c, { serum: tripCost() }); if (why) return tx.no(why); how = `${tripCost()} Serum`; }
    tx.story(SON, { district: to, trips }); return tx.say(`${c.name || 'A Spacefarer'} took the metro to ${get('tables', to).name} (${how}).`);
  }
  if (o.do === 'swap') { const c = tx.who(o.who), r = rate(); if (!c) return tx.no('Pick who trades.'); if (!r) return tx.no('The rate isn’t in your books.');
    if (o.how === 'buy') { const why = tx.charge(c, { serum: r }); if (why) return tx.no(why); tx.story(SON, { vyen: (st.vyen || 0) + 1 }); return tx.say(`${c.name || 'A Spacefarer'} bought 1 V-Yen for ${r} Serum.`); }
    if ((st.vyen || 0) < 1) return tx.no('There’s no V-Yen to sell.'); tx.give({ ...empty(), add: { serum: r } }, c); tx.story(SON, { vyen: st.vyen - 1 }); return tx.say(`${c.name || 'A Spacefarer'} sold 1 V-Yen for ${r} Serum.`); }
  if (o.do === 'leader') { const lt = leaders(), r = lt?.rows?.[Number(o.i)]; if (!r) return tx.no('There’s no such leader.'); if (st.leader !== undefined) return tx.no('Only one leader can be installed.'); tx.story(SON, { leader: Number(o.i) }); return tx.say(`${bookTitle(SON)}: ${r.name} leads the Megamall now.`); }
  if (o.do === 'end') { const lt = leaders(), r = lt?.rows?.[st.leader]; if (!r) return tx.no('Choose the new leader first.'); tx.story(SON, { end: r.name }); tx.quest(bookTitle(SON), true); return tx.say(`${bookTitle(SON)} is over: ${r.name}.`); }
  return false;
}

// ------------------------------------------------------------------ Vapor Space 3000: the Server Map
const VAP = 'vapor-space-3000', MAPR = 'server-map', EVT = 'fairy-song-events';
/** The Server Map's layers, read from its rule's drawing: [{ name, rows: [[symbol]] }] */
export function serverMap() {
  const block = /```([\s\S]*?)```/.exec(ruleText(MAPR))?.[1] || '', out = [];
  for (const line of block.split('\n')) { const l = line.trim(); if (!l) continue; const h = /^Layer\s+\d+\s+(.+)$/i.exec(l); if (h) { out.push({ name: h[1].trim(), rows: [] }); continue; } if (out.length) out.at(-1).rows.push(l.split(/\s+/)); }
  return out;
}
const foesOf = () => Object.fromEntries([...ruleText(MAPR).matchAll(/\b([a-zA-Z])\s*=\s*\[\[e:([a-z0-9-]+)/g)].map(m => [m[1], m[2]]));
const KINDV = { S: 'Spawn', T: 'Teleport', K: 'Key', G: 'Gate', W: 'Wall', H: 'Heart', '.': 'Floor', '?': 'Floor', '-': '' };
const pos = (L, r, c) => `${L}:${r}:${c}`;
const spawnOf = (m, L) => { const rows = m[L]?.rows || []; for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) if (rows[r][c] === 'S') return [L, r, c]; return [L, 0, 0]; };
const symAt = (m, L, r, c) => m[L]?.rows?.[r]?.[c] ?? '-';
const reenter = () => ruleNum('fairy-song-online', /pay \*\*(\d+) Energy\*\*/i, 0);
function vaporHtml(v, o) {
  const st = v.d.stories[VAP], m = serverMap(), play = o.play, foes = foesOf();
  if (!m.length) return `<p class="hint">The Server Map isn’t in your books.</p>`;
  if (!st.in) return `${ruleBlock('fairy-song-online', 360)}${play ? `<p class="ap-add">${st.trips ? `${whoSel(o.who, 'who')}${btn({ id: VAP, do: 'enter' }, `Go back in (${reenter()} Energy)`, 'small primary')}` : btn({ id: VAP, do: 'enter' }, 'A virus pulls the crew in', 'small primary')}</p>` : ''}${st.trips ? `<p class="hint">Back in at the last Spawn tile; Digital Hearts ${st.hearts || 0}, keys ${st.keys || 0}.</p>` : ''}`;
  const [L, R, C] = [st.L, st.r, st.c], s0 = symAt(m, L, R, C), p = pos(L, R, C), foe = foes[s0], ev = /^\d$/.test(s0) ? get('tables', EVT)?.rows?.findIndex(x => String(x.roll) === s0) : -1;
  const cell = (sym, r, c) => { const pp = pos(L, r, c), adj = Math.abs(r - R) + Math.abs(c - C) === 1, ok = play && adj && sym !== 'W' && sym !== '-' && !(v.d.fight?.on && !v.d.fight.sim), me = r === R && c === C, name = foes[sym] ? get('enemies', foes[sym])?.name || 'Enemy' : /^\d$/.test(sym) ? `Event ${sym}` : KINDV[sym] || sym;
    const shown = sym === '?' ? '.' : (sym === 'G' && st.open?.[pp]) ? '·' : (sym === 'K' || sym === 'H') && st.got?.[pp] ? '·' : foes[sym] && st.cleared?.[pp] ? '·' : sym;
    return sym === '-' ? '<span class="ap-vt none"></span>' : `<button type="button" class="ap-vt t-${/^\d$/.test(sym) ? 'ev' : foes[sym] ? 'foe' : esc(sym === '.' || sym === '?' ? 'floor' : sym)} ${me ? 'here' : ''}" data-ex-tale='${esc(JSON.stringify({ id: VAP, do: 'go', r, c }))}' ${ok ? '' : 'disabled'} aria-label="${esc(`${name}${me ? ', you are here' : ''}`)}">${esc(shown)}${me ? '<i aria-hidden="true">▲</i>' : ''}</button>`; };
  return `<p class="ap-neonbar"><b>${esc(m[L]?.name || '')}</b> · Digital Hearts <b>${st.hearts || 0}</b> · Dungeon Keys <b>${st.keys || 0}</b></p>
    <div class="ap-vgrid" role="grid" aria-label="${esc(m[L]?.name || 'Layer')}" style="--cols:${Math.max(...(m[L]?.rows || [[]]).map(r => r.length))}">${(m[L]?.rows || []).map((row, r) => `<div class="ap-vrow" role="row">${row.map((sym, c) => cell(sym, r, c)).join('')}</div>`).join('')}</div>
    <p class="hint">Step along the rows and columns (no diagonals). S Spawn, T Teleport, K Key, G Gate, H Heart, W Wall, numbers are events, letters are enemies. ${ruleLink(MAPR, 'The map')}</p>
    ${foe && !st.cleared?.[p] ? (fightWon(v, `vapor:${p}`) ? `<p class="ok">Beaten: the tile is clear.</p>${play ? btn({ id: VAP, do: 'clear' }, 'Mark it cleared') : ''}` : play && !(v.d.fight?.on && !v.d.fight.sim) ? `<p><button type="button" class="btn small primary" data-ex-fight='${esc(JSON.stringify({ refs: [foe], key: `vapor:${p}` }))}'>Fight ${esc(get('enemies', foe)?.name || 'it')}</button></p>` : '') : ''}
    ${ev >= 0 ? `<div class="ap-way"><p><b>${esc(get('tables', EVT).rows[ev].name || '')}</b> ${esc(unlink(get('tables', EVT).rows[ev].text || ''))}</p>${rowPlayHtml(v, `vapor:ev:${s0}`, `t|${EVT}|${ev}`, { who: o.who, play })}</div>` : ''}
    ${s0 === 'S' ? `${AP.gear.some(g => g.cost?.hearts) && play ? `<p class="ap-add"><span class="hint">Neural Hacks:</span> ${whoSel(o.who, 'who')}${AP.gear.filter(g => g.cost?.hearts).map(g => `<button type="button" class="btn small" data-ex-buy="${esc(g.id)}">${esc(g.name)} (${g.cost.hearts} Digital Heart${g.cost.hearts > 1 ? 's' : ''})</button>`).join('')}</p>` : ''}${play ? `<p>${btn({ id: VAP, do: 'leave' }, 'Log out to the ship')}</p>` : ''}` : ''}
    ${s0 === 'T' && play ? `<p>${btn({ id: VAP, do: 'up' }, `Teleport to ${m[L + 1]?.name || 'the next layer'}`, 'small primary', m[L + 1] ? '' : 'disabled')}</p>` : ''}
    ${play ? `<p class="ap-add"><span class="hint">Someone fell?</span> ${whoSel(o.who, 'who')}${btn({ id: VAP, do: 'fell' }, 'Back at the last Spawn (no Abyssal Scar)')}</p>` : ''}`;
}
function vaporRun(tx, o, st) {
  const m = serverMap(); if (!m.length) return tx.no('The Server Map isn’t in your books.');
  if (o.do === 'enter') {
    if (st.in) return tx.no('The crew is in already.'); let paid = '';
    if (st.trips) { const c = tx.who(o.who); if (!c) return tx.no('Pick who pays the Energy.'); const why = tx.charge(c, { energy: reenter() }); if (why) return tx.no(why); paid = ` (${c.name || 'a Spacefarer'}: ${reenter()} Energy)`; }
    const [L, r, c] = st.spawn || spawnOf(m, 0); tx.story(VAP, { in: true, L, r, c, spawn: [L, r, c], trips: (st.trips || 0) + 1 }); return tx.say(`Into Fairy Song Online${paid}: ${m[L].name}, the Spawn tile.`);
  }
  if (!st.in) return tx.no('The crew isn’t in the game.');
  const L = st.L, p = pos(L, st.r, st.c), s0 = symAt(m, L, st.r, st.c);
  if (o.do === 'go') {
    const r = Number(o.r), c = Number(o.c), sym = symAt(m, L, r, c), pp = pos(L, r, c), patch = {}, said = []; if (Math.abs(r - st.r) + Math.abs(c - st.c) !== 1) return tx.no('One step along a row or column.');
    if (sym === 'W' || sym === '-') return tx.no('A wall: no way through.');
    if (sym === 'G' && !st.open?.[pp]) { if (!(st.keys > 0)) return tx.no('A Gate: it needs a Dungeon Key.'); patch.keys = st.keys - 1; patch.open = { ...(st.open || {}), [pp]: true }; said.push('a Dungeon Key opened the Gate'); }
    if (sym === 'K' && !st.got?.[pp]) { patch.keys = (patch.keys ?? st.keys ?? 0) + 1; patch.got = { ...(st.got || {}), [pp]: true }; said.push('found a Dungeon Key'); }
    if (sym === 'H' && !st.got?.[pp]) { const hp = ruleNum(MAPR, /restore (\d+) HP/i, 0), en = ruleNum(MAPR, /(\d+) Energy and gain/i, 0); patch.hearts = (st.hearts || 0) + 1; patch.got = { ...(patch.got || st.got || {}), [pp]: true };
      for (const c2 of tx.all()) tx.give({ ...empty(), add: { ...(hp ? { hp } : {}), ...(en ? { energy: en } : {}) } }, tx.who(c2.id)); said.push(`a Heart: +${hp} Health and +${en} Energy, and a Digital Heart`); }
    if (sym === 'S') { patch.spawn = [L, r, c]; said.push('a Spawn tile (the checkpoint)'); }
    const foe = foesOf()[sym]; if (foe && !st.cleared?.[pp]) said.push(`${get('enemies', foe)?.name || 'an enemy'} is here`);
    if (/^\d$/.test(sym)) said.push(`event ${sym}: ${get('tables', EVT)?.rows?.find(x => String(x.roll) === sym)?.name || ''}`);
    tx.story(VAP, { ...patch, r, c }); return tx.say(`Fairy Song Online: a step${said.length ? `; ${said.join('; ')}` : ''}.`);
  }
  if (o.do === 'clear') { if (!fightWon(tx.v, `vapor:${p}`)) return tx.no('Win the fight first.'); tx.story(VAP, { cleared: { ...(st.cleared || {}), [p]: true } }); return tx.say('Fairy Song Online: the tile is clear.'); }
  if (o.do === 'up') { if (s0 !== 'T' || !m[L + 1]) return tx.no('Only from a Teleport tile.'); const [L2, r, c] = spawnOf(m, L + 1); tx.story(VAP, { L: L2, r, c, spawn: [L2, r, c] }); return tx.say(`Teleported to ${m[L2].name}.`); }
  if (o.do === 'leave') { if (s0 !== 'S') return tx.no('You log out from a Spawn tile.'); tx.story(VAP, { in: false, spawn: [L, st.r, st.c] }); return tx.say('Logged out of Fairy Song Online, back on the ship.'); }
  if (o.do === 'fell') { const c = tx.who(o.who); if (!c) return tx.no('Pick who fell.'); const [L2, r, cc] = st.spawn || spawnOf(m, L); tx.change({ ...c, hp: Math.max(c.hp || 0, 10), energy: Math.max(c.energy || 0, 10) });
    tx.story(VAP, { L: L2, r, c: cc }); return tx.say(`${c.name || 'A Spacefarer'} fell in Fairy Song Online and came back at the last Spawn tile (no Abyssal Scar).`); }
  return false;
}

// ------------------------------------------------------------------ 12 Gifts
const TG = '12gifts', DEL = '12gifts-deliveries', ENDS = '12gifts-endings';
const daysOf = id => { const m = /day[s]?-(\d+)(?:-(\d+))?$/.exec(id); if (!m) return []; const a = Number(m[1]), b = Number(m[2] ?? m[1]); return Array.from({ length: b - a + 1 }, (_, i) => a + i); };
/** The story's own map, read from its rule's table: [{ n, what, days }] */
export function giftTiles() {
  return [...ruleText('12gifts-map').matchAll(/^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|\s*([\d,\s]+?)\s*\|/gm)].map(m => ({ n: Number(m[1]), what: unlink(m[2]), days: m[3].split(/[,\s]+/).filter(Boolean).map(Number) }));
}
const pay12 = () => ruleNum(TG, /\*\*(\d+) Serum per delivery\*\*/i, 0);
function giftsHtml(v, o) {
  const st = v.d.stories[TG], steps = storySteps(TG), i = Math.min(st.step || 0, steps.length - 1), cur = steps[i], dl = get('tables', DEL), g = st.gifts || {}, play = o.play;
  const count = Object.values(g).filter(x => x === 'delivered').length, settled = Object.keys(g).length, tile = Number(/\*\*Tile (\d+)\*\*/i.exec(ruleText(steps[0]?.id))?.[1]) || 0;
  if (st.end) return `<p><b>The story is over:</b> ${esc(st.end)} (${count} delivered).</p>`;
  return `<p>Step ${i + 1} of ${steps.length}: <b>${esc(cur.title)}</b></p>${ruleBlock(cur.id, 700)}
    ${tile && (v.d.cycle || 0) < 1 && v.d.at !== tile && play ? `<p><button type="button" class="btn small" data-ex-tile="${tile}">Put the ship on hex ${tile}</button></p>` : ''}
    ${dl ? `<details class="ap-way" ${settled ? 'open' : ''}><summary>The Gifts: ${count} delivered, ${settled} of ${dl.rows.length} settled</summary><ul class="ap-gifts">${dl.rows.map((r, j) => `<li><b>${esc(r.name || `#${j + 1}`)}</b> <small>${esc(unlink(r.text || '').slice(0, 140))}</small> ${g[j] ? `<span class="hint">${esc(g[j])}</span>` : play ? `${btn({ id: TG, do: 'gift', i: j, how: 'delivered' }, `Delivered (+${pay12()} Serum)`)}${btn({ id: TG, do: 'gift', i: j, how: 'opened' }, 'Opened it')}${btn({ id: TG, do: 'gift', i: j, how: 'lost' }, 'Lost or failed')}` : ''}</li>`).join('')}</ul>${play ? `<p class="ap-add"><span class="hint">Who gets the Serum or what’s inside:</span> ${whoSel(o.who, 'who')}</p>` : ''}</details>` : ''}
    ${play ? `<p class="ap-rollbar">${i < steps.length - 1 ? btn({ id: TG, do: 'next' }, `Done: ${steps[i + 1].title}`, 'small primary') : btn({ id: TG, do: 'end' }, 'Count the deliveries: the ending', 'small primary')}</p>` : ''}`;
}
function giftsRun(tx, o, st) {
  const steps = storySteps(TG), i = st.step || 0;
  if (o.do === 'next') { if (i >= steps.length - 1) return tx.no('This is the last day.'); tx.story(TG, { step: i + 1 }); const placed = placeDay(tx, steps[i + 1].id); tx.questDone(`${bookTitle(TG)}: ${steps[i].title}`); tx.quest(`${bookTitle(TG)}: ${steps[i + 1].title}`); return tx.say(`${bookTitle(TG)}: ${steps[i + 1].title}.${placed ? ` On the map: ${placed}.` : ''}`); }
  if (o.do === 'gift') { const r = get('tables', DEL)?.rows?.[Number(o.i)], c = tx.who(o.who); if (!r) return tx.no('There’s no such Gift.'); if (st.gifts?.[o.i]) return tx.no('That Gift is settled.');
    let got = ''; if (o.how === 'delivered' && pay12()) { if (!c) return tx.no('Pick who gets the Serum.'); got = tx.give({ ...empty(), add: { serum: pay12() } }, c); }
    if (o.how === 'opened') { if (!c) return tx.no('Pick who takes what’s inside.'); const e = fieldEffect(r); got = e.gear.length || Object.keys(e.add).length ? tx.give(e, c) : unlink(r.text); }
    tx.story(TG, { gifts: { ...(st.gifts || {}), [o.i]: o.how === 'delivered' ? 'delivered' : o.how === 'opened' ? 'opened' : 'lost' } }); return tx.say(`${r.name}: ${o.how}${got ? ` (${c?.name || ''}: ${got})` : ''}.`); }
  if (o.do === 'end') { const n = Object.values(st.gifts || {}).filter(x => x === 'delivered').length, t = get('tables', ENDS), r = t?.rows?.find(x => { const s = String(x.roll); const m = /^(\d+)(?:-(\d+))?$/.exec(s); return m && n >= Number(m[1]) && n <= Number(m[2] ?? m[1]); });
    tx.story(TG, { end: r?.name || `${n} delivered` }); tx.quest(bookTitle(TG), true); return tx.say(`${bookTitle(TG)} is over: ${n} Gifts delivered${r ? `, ${r.name}` : ''}.`); }
  return false;
}
/** Puts a day's tiles on the map, where the tile is still empty (a tile already explored gets a note instead). Returns what was placed. */
function placeDay(tx, id) {
  const days = daysOf(id), said = []; if (!days.length) return '';
  for (const x of giftTiles().filter(y => y.days.some(d => days.includes(d)))) {
    const name = x.what.split(/[:(]/)[0].trim().slice(0, 40), sett = /settlement/i.test(x.what), f = factionIn(x.what);
    if (free(tx.v, tx.s, x.n, tx.hexes())) { tx.place(x.n, { name, kind: sett ? 'settlement' : /ambush|raider|hostile/i.test(x.what) ? 'hostile' : 'event', ...(sett && f ? { faction: f } : {}), placed: true, story: TG, cycle: tx.cyc, at: Date.now() }); said.push(`hex ${x.n} ${name}`); }
    else tx.pin(x.n, `${bookTitle(TG)}: ${x.what}`.slice(0, 300));
  }
  return said.join(', ');
}

// ------------------------------------------------------------------ the panel and the clicks
/** One story's box: its steps and buttons once started, else "Start this story". o: { play, runs, who, all } */
export function taleHtml(v, id, o) {
  if (!storySteps(id).length && id !== VAP) return ''; const st = v.d.stories?.[id];
  const inner = !st ? (o.play && id !== CIX ? `<p>${btn({ id, do: 'start' }, 'Start this story', 'small primary')} <span class="hint">It goes in the quest log.</span></p>` : `<p class="hint">${id === CIX ? 'It starts with a letter, the next time the crew enters a Settlement.' : 'Not started.'}</p>`)
    : id === CIX ? casinoHtml(v, o) : id === SON ? neonHtml(v, o) : id === VAP ? vaporHtml(v, o) : giftsHtml(v, o);
  return `<div class="ap-story ap-tale-${esc(id)}"><h3>${esc(bookTitle(id))}</h3>${inner}</div>`;
}
/** A story button (o: { id, do, … }) in a transaction tx (expand.js): true when handled (tx holds the fields, the line or why not). */
export function taleRun(tx, o) {
  const id = String(o.id || ''); if (!TALES.includes(id)) return tx.no('That story isn’t in your books.'); const st = tx.st(id);
  if (o.do === 'start') { if (st) return tx.no('It has started already.'); const first = storySteps(id)[0];
    tx.story(id, { step: 0, c: tx.cyc }); if (id === CIX) { const n = casinoHex(tx.v, tx.hexes()); if (n) { tx.place(n, casinoEntry(tx.cyc)); tx.story(id, { place: n, s: tx.s }); } }
    if (id === TG && first) placeDay(tx, '12gifts-day-0'); tx.quest(`${bookTitle(id)}${first && id === TG ? `: ${first.title}` : ''}`); return tx.say(`Started ${bookTitle(id)}.`); }
  if (!st) return tx.no('Start the story first.');
  if (o.do === 'skip') { if (!tx.runs) return tx.no('Only whoever runs the voyage can skip a step.'); if (st.end) return tx.no('The story is over.');
    if (id === SON && !st.place) { tx.story(id, { end: 'skipped' }); return tx.say(`${bookTitle(id)}: skipped by the game master.`); }
    tx.story(id, { step: (st.step || 0) + 1, ...(id === CIX && (st.step || 0) === 2 ? { inside: true } : {}) }); return tx.say(`${bookTitle(id)}: a step skipped by the game master, without playing it.`); }
  if (st.end) return tx.no('The story is over.');
  return (id === CIX ? casinoRun : id === SON ? neonRun : id === VAP ? vaporRun : giftsRun)(tx, o, st) || tx.no('That button isn’t part of this story.');
}
