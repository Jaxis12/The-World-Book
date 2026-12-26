// The tutorial's practice: this game's own dice, a step at a time, with the reader's rolls. What happens in them (names, numbers, words) comes from the
// private pack; the dice are dice.js. A block of a lesson: { try: 'level', … }, { ask, a: [[answer, right, why]] } or { scene }.
import { esc } from '../../js/shared/text.js';
import { md } from './data.js';
import { check, roll, damage, sanLoss, luckFor, half, fifth, improve, die, LEVELS } from './dice.js';
import { MORE } from './learn-fight.js';

export const btn = (act, label, more = '') => `<button type="button" class="btn small" data-t="${act}" ${more}>${label}</button>`;
export const two = n => String(n % 100).padStart(2, '0'), rolled = n => (n === 100 ? '00 and 0: 100' : `${two(Math.floor(n / 10) * 10)} and ${n % 10}: ${two(n)}`);
export const nums = v => `<b>${v}</b> <small>(half ${half(v)}, fifth ${fifth(v)})</small>`, word = r => LEVELS[r.level];
/** Draws into el, keeping the keyboard where it was: on the first button of what's new. */
export function put(el, html, focus = true) { const had = el.contains(document.activeElement); el.innerHTML = html; if (had && focus) (el.querySelector('.coc-now button:not([disabled]), .coc-now') || el.querySelector('button:not([disabled])'))?.focus({ preventScroll: true }); }
export const press = (el, f) => el.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b && el.contains(b)) f(b.dataset.t, b.dataset.v, b); });

const TRY = {
  /** Which success is it? The reader rolls and names it. */
  level(el, o, done) {
    let r = null, n = 0, right = 0, pick = -1; const diff = o.diff || 1, L = ['Fumble', 'Failure', 'Regular', 'Hard', 'Extreme', 'Critical'];
    const draw = () => put(el, `<p>${esc(o.name)} ${nums(o.v)}</p>${r ? `<p class="coc-d100"><strong>${two(r.n)}</strong> <span>tens and units ${rolled(r.n)}</span></p>` : ''}
      <div class="coc-now" tabindex="-1">${!r ? btn('roll', 'Roll D100') : pick < 0 ? `<p>What is it?</p><p>${L.map((x, i) => btn('pick', x, `data-v="${i}"`)).join(' ')}</p>` : `<p role="status"><b>${pick === r.level ? 'Right.' : `Not quite: it’s ${L[r.level]}.`}</b> ${why(r)}</p><p>${btn('roll', 'Roll again')} <small>${right} of ${n} right</small></p>`}</div>`);
    const why = q => (q.level === 5 ? 'A 01 is always a critical, whatever the skill.' : q.level === 0 ? (q.n === 100 ? '100 is always a fumble.' : `The number needed was under 50, so ${q.n} is a fumble.`) : q.level === 4 ? `${q.n} isn’t over ${fifth(q.skill)}, a fifth of ${q.skill}.` : q.level === 3 ? `${q.n} isn’t over ${half(q.skill)}, half of ${q.skill}, but it is over ${fifth(q.skill)}.` : q.level === 2 ? `${q.n} isn’t over ${q.skill}, but it is over ${half(q.skill)}.` : `${q.n} is over ${q.skill}.`);
    press(el, (a, v) => { if (a === 'roll') { r = check(o.v, { diff }); pick = -1; } if (a === 'pick') { pick = Number(v); n++; if (pick === r.level) right++; done(); } draw(); }); draw();
  },
  /** Bonus and penalty dice: one units die, two tens dice, and the reader takes the right one. */
  tens(el, o, done) {
    let kind = 1, r = null, pick = 0; const tens = n => (n === 100 ? '00' : two(Math.floor(n / 10) * 10));
    const draw = () => { const both = r && r.all[0] !== r.all[1]; put(el, `<p>${esc(o.name)} ${nums(o.v)}</p><p>${btn('kind', 'Bonus die', `data-v="1" aria-pressed="${kind === 1}"`)} ${btn('kind', 'Penalty die', `data-v="-1" aria-pressed="${kind === -1}"`)}</p>
      <div class="coc-now" tabindex="-1">${!r ? btn('roll', 'Roll') : `<p class="coc-d100">Units <strong>${r.n % 10}</strong>, tens <strong>${tens(r.all[0])}</strong> and <strong>${tens(r.all[1])}</strong></p>${pick ? `<p role="status"><b>${pick === r.n ? 'Right.' : `Not this time: you take ${two(r.n)}.`}</b> A ${kind > 0 ? 'bonus' : 'penalty'} die keeps the ${kind > 0 ? 'lower' : 'higher'} result. ${both ? '' : 'Here both dice show the same.'} ${esc(o.name)} ${o.v}: ${word(r)}.</p><p>${btn('roll', 'Roll again')}</p>` : `<p>Which result counts?</p><p>${[...new Set(r.all)].map(x => btn('pick', two(x), `data-v="${x}"`)).join(' ')}</p>`}`}</div>`); };
    press(el, (a, v) => { if (a === 'kind') { kind = Number(v); r = null; pick = 0; } if (a === 'roll') { r = check(o.v, { dice: kind }); pick = 0; } if (a === 'pick') { pick = Number(v); done(); } draw(); }); draw();
  },
  /** A roll that may fail, and what then: leave it, push it, or spend Luck. */
  push(el, o, done) {
    let r = null, luck = o.luck, end = '';
    const draw = () => { const cost = r ? luckFor(r) : 0; put(el, `${md(o.start)}<p>${esc(o.name)} ${nums(o.v)} · Luck <b>${luck}</b></p><div class="coc-now" tabindex="-1">${!r ? btn('roll', `Roll ${esc(o.name)}`) : `<p class="coc-d100"><strong>${two(r.n)}</strong> <span>${word(r)}</span></p>${end ? `<div role="status">${md(end)}</div><p>${btn('new', 'Start over')} ${btn('fail', 'Show me a failure')}</p>` : `${md(o.failed)}<p>${btn('leave', 'Leave it')} ${r.level > 0 ? btn('push', 'Push the roll') : ''} ${cost > 0 && cost <= luck ? btn('luck', `Spend ${cost} Luck`) : ''}</p>${r.level === 0 ? `<p class="hint">${esc(o.fumble)}</p>` : ''}`}`}</div>`); };
    press(el, a => {
      if (a === 'roll' || a === 'fail') { luck = o.luck; end = ''; r = check(o.v); if (a === 'fail') while (r.ok || r.level === 0) r = check(o.v); if (r.ok) { end = o.win; done(); } }
      if (a === 'leave') { end = o.leave; done(); } if (a === 'luck') { luck -= luckFor(r); end = o.bought; done(); } if (a === 'push') { r = check(o.v); end = r.ok ? o.pushed : o.lose; done(); } if (a === 'new') { r = null; end = ''; luck = o.luck; } draw();
    }); draw();
  },
  /** Two rolls against each other, and the reader says who wins. how: 'plain' | 'back' (fight back) | 'dodge'. */
  against(el, o, done) {
    let how = o.hows?.[0]?.[0] || 'plain', a = null, b = null, pick = ''; const foe = () => (how === 'dodge' ? { name: o.foe.name, skill: 'Dodge', v: o.foe.dodge } : o.foe);
    const wins = () => { const x = a.ok ? a.level : 0, y = b.ok ? b.level : 0; if (!x && !y) return 'none'; if (x !== y) return x > y ? 'a' : 'b'; if (how === 'back') return 'a'; if (how === 'dodge') return 'b'; return o.me.v === foe().v ? 'none' : o.me.v > foe().v ? 'a' : 'b'; };
    const draw = () => { const f = foe(), w = a && wins(); put(el, `${o.hows ? `<p>${o.hows.map(([k, n]) => btn('how', esc(n), `data-v="${k}" aria-pressed="${k === how}"`)).join(' ')}</p>` : ''}<p>${esc(o.me.name)}: ${esc(o.me.skill)} ${nums(o.me.v)}<br>${esc(f.name)}: ${esc(f.skill)} ${nums(f.v)}</p>
      <div class="coc-now" tabindex="-1">${!a ? btn('roll', 'Roll for both') : `<p class="coc-d100">${esc(o.me.name)} <strong>${two(a.n)}</strong> <span>${word(a)}</span><br>${esc(f.name)} <strong>${two(b.n)}</strong> <span>${word(b)}</span></p>${pick ? `<p role="status"><b>${pick === w ? 'Right.' : 'Look again.'}</b> ${esc(why(w))}</p><p>${btn('roll', 'Roll again')}</p>` : `<p>Who wins?</p><p>${btn('pick', esc(o.me.name), 'data-v="a"')} ${btn('pick', esc(f.name), 'data-v="b"')} ${btn('pick', 'Nobody', 'data-v="none"')}</p>`}`}</div>`); };
    const why = w => { const f = foe(), same = a.ok && b.ok && a.level === b.level; if (!a.ok && !b.ok) return 'Both failed, so nothing comes of it.'; return same ? `The same level of success. ${how === 'back' ? 'When the other side fights back, a tie goes to the attacker.' : how === 'dodge' ? 'When the other side dodges, a tie goes to the one who dodges.' : w === 'none' ? 'And the same skill: nobody wins.' : 'Then the higher skill wins.'}` : `${w === 'a' ? o.me.name : f.name} has the better success.`; };
    press(el, (x, v) => { if (x === 'how') { how = v; a = b = null; pick = ''; } if (x === 'roll') { a = check(o.me.v); b = check(foe().v); pick = ''; } if (x === 'pick') { pick = v; done(); } draw(); }); draw();
  },
  /** Seeing something: the Sanity roll, the loss, and the INT roll after 5 or more. */
  sanity(el, o, done) {
    let san = o.san, day = o.san, lost = 0, r = null, n = 0, i = null, k = 0; const sight = () => o.sights[k % o.sights.length];
    const draw = () => put(el, `<p>Sanity <b>${san}</b> · INT <b>${o.int}</b> · lost today <b>${lost}</b>, a fifth of the day’s ${day} is <b>${fifth(day)}</b></p>${md(sight().say)}<p>Sanity loss <b>${esc(sight().loss)}</b></p><div class="coc-now" tabindex="-1">${!r ? btn('roll', 'Sanity roll') : `<p class="coc-d100"><strong>${two(r.n)}</strong> <span>${r.ok ? 'Success' : r.level === 0 ? 'Fumble' : 'Failure'} against ${r.skill}</span></p><p role="status">${esc(r.ok ? o.said.ok : r.level === 0 ? o.said.fumble : o.said.fail)} <b>${n} Sanity lost.</b>${lost >= fifth(day) && lost ? ` ${esc(o.said.fifth)}` : ''}</p>${n >= 5 && !i ? `<p>${esc(o.said.five)}</p><p>${btn('int', 'INT roll')}</p>` : `${i ? `<p class="coc-d100"><strong>${two(i.n)}</strong> <span>${word(i)}</span></p><p>${esc(i.ok ? o.said.mad.replace('{n}', die(10)) : o.said.blank)}</p>` : ''}<p>${btn('next', 'The next thing')} ${btn('day', 'Start over')}</p>`}`}</div>`);
    press(el, a => { if (a === 'roll') { r = check(san); n = Math.min(san, sanLoss(sight().loss, r)); san -= n; lost += n; done(); } if (a === 'int') i = check(o.int); if (a === 'next') { k++; r = i = null; n = 0; } if (a === 'day') { san = day = o.san; lost = n = k = 0; r = i = null; } draw(); }); draw();
  },
  /** A few rounds of a fight, with a way out. */
  fight(el, o, done) {
    let me, foe, log, over; const fresh = () => { me = { hp: o.me.hp, major: false }; foe = { hp: o.foe.hp }; log = []; over = ''; }; fresh();
    const hit = (n, max) => (n > max ? 'dead' : n >= max / 2 ? 'major' : ''), say = t => log.push(t);
    const strike = (r, w, db) => { const d = damage(w, { extreme: r.level >= 4 }), x = db ? roll(db, { max: r.level >= 4 }).total : 0; return Math.max(1, d.total + x); };
    const hurtMe = n => { me.hp = Math.max(0, me.hp - n); const k = hit(n, o.me.hp); say(o.say.hurt.replace('{n}', n).replace('{hp}', me.hp)); if (k === 'dead') { over = o.say.dead; return; } if (k === 'major') { me.major = true; say(o.say.major); const c = check(o.me.con); say(`CON ${o.me.con}: ${two(c.n)}, ${word(c).toLowerCase()}.`); if (!c.ok) { over = o.say.out; return; } } if (me.hp === 0) over = me.major ? o.say.dying : o.say.out; };
    const hurtFoe = n => { foe.hp = Math.max(0, foe.hp - n); say(o.say.hit.replace('{n}', n)); if (foe.hp <= 0 || n >= o.foe.hp / 2) over = o.say.won; };
    const foeTurn = how => { const a = check(o.foe.v), b = check(how === 'dodge' ? o.me.dodge : o.me.v), x = a.ok ? a.level : 0, y = b.ok ? b.level : 0; say(`${o.foe.name} attacks: ${two(a.n)}, ${word(a).toLowerCase()}. You ${how === 'dodge' ? 'dodge' : 'fight back'}: ${two(b.n)}, ${word(b).toLowerCase()}.`); if (!x && !y) return say(o.say.miss); if (how === 'dodge' ? x > y : x >= y) return hurtMe(strike({ level: x }, o.foe.dmg, o.foe.db)); if (how === 'back') return hurtFoe(strike({ level: Math.min(3, y) }, o.me.dmg)); say(o.say.dodged); };
    const myTurn = () => { const a = check(o.me.v), b = check(o.foe.v), x = a.ok ? a.level : 0, y = b.ok ? b.level : 0; say(`You attack: ${two(a.n)}, ${word(a).toLowerCase()}. ${o.foe.name} fights back: ${two(b.n)}, ${word(b).toLowerCase()}.`); if (!x && !y) return say(o.say.miss); if (x >= y) return hurtFoe(strike({ level: x }, o.me.dmg)); hurtMe(strike({ level: Math.min(3, y) }, o.foe.dmg, o.foe.db)); };
    let turn = 'foe';
    const draw = () => put(el, `${md(o.start)}<p>You: hit points <b>${me.hp}</b> of ${o.me.hp}, Fighting (Brawl) ${nums(o.me.v)}, Dodge ${nums(o.me.dodge)}<br>${esc(o.foe.name)}: Fighting (Brawl) ${nums(o.foe.v)}, <b>${foe.hp <= 0 ? 'down' : foe.hp <= o.foe.hp / 2 ? 'badly hurt' : foe.hp < o.foe.hp ? 'hurt' : 'unhurt'}</b></p>${log.length ? `<ol class="coc-log" role="log">${log.slice(-7).map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : ''}<div class="coc-now" tabindex="-1">${over ? `<p role="status"><b>${esc(over)}</b></p><p>${btn('new', 'Fight it again')}</p>` : turn === 'foe' ? `<p>${esc(o.say.foe)}</p><p>${btn('dodge', 'Dodge')} ${btn('back', 'Fight back')}</p>` : `<p>${esc(o.say.you)}</p><p>${btn('hit', 'Attack')} ${btn('run', 'Run for it')}</p>`}</div>`);
    press(el, a => { if (a === 'new') { fresh(); turn = 'foe'; } if (a === 'dodge' || a === 'back') { foeTurn(a); turn = 'you'; } if (a === 'hit') { myTurn(); turn = 'foe'; } if (a === 'run') over = o.say.ran; if (over) done(); draw(); }); draw();
  },
  /** A chase: places in a row, one hazard, and who is faster. */
  chase(el, o, done) {
    let s; const fresh = () => { s = { me: 2, foe: 0, mov: o.me.move, fm: o.foe.move, log: [], left: 0, over: '', bonus: 0, began: false }; }; fresh();
    const acts = (a, b) => 1 + Math.max(0, a - Math.min(a, b)), say = t => s.log.push(t), hz = i => o.places[i]?.hazard;
    const speed = (c, m) => { const r = check(c), d = r.level >= 4 ? 1 : r.ok ? 0 : -1; return { m: m + d, t: `CON ${c}: ${two(r.n)}, ${word(r).toLowerCase()}. Move ${m}${d ? (d > 0 ? ' + 1' : ' − 1') : ''} = ${m + d}.` }; };
    const cross = (who, v, dice) => { const h = hz(s[who] + 1); s[who]++; if (!h) return 0; const r = check(v, { dice }); if (r.ok) { say(`${who === 'me' ? 'You' : o.foe.name}, ${h.name}: ${two(r.n)}, over it.`); return 0; } const lost = die(3); say(`${who === 'me' ? 'You' : o.foe.name}, ${h.name}: ${two(r.n)}, ${o.say.trip.replace('{n}', lost)}`); return lost; };
    const foeGo = () => { let n = acts(s.fm, s.mov) - (s.owe || 0); s.owe = 0; if (n < 0) { s.owe = -n; n = 0; } while (n > 0 && s.foe < s.me) { n--; const l = cross('foe', o.foe.skill, 0); if (l > n) { s.owe = l - n; n = 0; } else n -= l; } if (s.foe >= s.me) { s.foe = s.me; s.over = o.say.caught; } };
    const start = () => { s.left = acts(s.mov, s.fm) - (s.lose || 0); s.lose = 0; s.bonus = 0; if (s.left <= 0) { s.lose = -s.left; say(o.say.stuck); foeGo(); if (!s.over) start(); } };
    const after = () => { if (s.me >= o.places.length - 1) { s.over = o.say.away; return; } if (s.left <= 0) { foeGo(); if (!s.over) start(); } };
    const draw = () => put(el, `${md(o.start)}<ol class="coc-track-run">${o.places.map((p, i) => `<li class="${s.began && i === s.me ? 'me ' : ''}${s.began && i === s.foe ? 'foe' : ''}"><b>${esc(p.name)}</b>${p.hazard ? `<small>hazard: ${esc(p.hazard.name)}</small>` : ''}${s.began && i === s.me ? '<i>you</i>' : ''}${s.began && i === s.foe ? `<i>${esc(o.foe.name)}</i>` : ''}</li>`).join('')}</ol>${s.log.length ? `<ol class="coc-log" role="log">${s.log.slice(-6).map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : ''}
      <div class="coc-now" tabindex="-1">${!s.began ? btn('speed', 'Both roll CON for speed') : s.over ? `<p role="status"><b>${esc(s.over)}</b></p><p>${btn('new', 'Run it again')}</p>` : `<p>Your turn: <b>${s.left}</b> ${s.left === 1 ? 'movement action' : 'movement actions'}. Next: ${esc(o.places[s.me + 1].name)}${hz(s.me + 1) ? ` (${esc(hz(s.me + 1).name)}: ${esc(o.me.skillName)} ${o.me.skill})` : ''}</p><p>${btn('go', 'Go on')} ${hz(s.me + 1) && s.left > 1 && s.bonus < 2 ? btn('care', `Take care: a bonus die for 1 action${s.bonus ? ` (${s.bonus} so far)` : ''}`) : ''}</p>`}</div>`);
    press(el, a => {
      if (a === 'new') fresh(); if (a === 'care') { s.bonus++; s.left--; }
      if (a === 'speed') { const x = speed(o.me.con, o.me.move), y = speed(o.foe.con, o.foe.move); s.mov = x.m; s.fm = y.m; s.began = true; say(`You, ${x.t}`); say(`${o.foe.name}, ${y.t}`); if (s.mov > s.fm) s.over = o.say.faster; else start(); }
      if (a === 'go') { s.left--; const lost = cross('me', o.me.skill, s.bonus); s.bonus = 0; if (lost) { if (lost > s.left) s.lose = lost - Math.max(0, s.left); s.left = Math.max(0, s.left - lost); } after(); } if (s.over) done(); draw();
    }); draw();
  },
  /** Experience checks: over the skill, or over 95, is better here. */
  grow(el, o, done) {
    const l = o.skills.map(([name, v]) => ({ name, v, r: null }));
    const draw = () => put(el, `<ul class="coc-grow">${l.map((s, i) => `<li><span>${esc(s.name)} <b>${s.r ? s.r.now : s.v}</b></span>${s.r ? `<span role="status">${two(s.r.n)}: ${s.r.up ? `over ${s.v}${s.v > 95 ? ' or over 95' : ''}, so +${s.r.up}` : `not over ${s.v}, no change`}</span>` : btn('roll', 'Roll D100', `data-v="${i}" aria-label="Roll D100 for ${esc(s.name)}"`)}</li>`).join('')}</ul>${l.every(s => s.r) ? `<p>${btn('again', 'The next adventure')}</p>` : ''}`);
    press(el, (a, v) => { if (a === 'roll') { l[v].r = improve(l[v].v); done(); } if (a === 'again') for (const s of l) { s.v = s.r.now; s.r = null; } draw(); }); draw();
  },
  /** The eight characteristics and Luck, one press each. */
  chars(el, o, done) {
    const l = o.list.map(([name, kind, what]) => ({ name, kind, what, d: null, v: 0 }));
    const draw = () => put(el, `<ul class="coc-grow">${l.map((c, i) => `<li><span><b>${esc(c.name)}</b> ${esc(c.what)}</span>${c.d ? `<span role="status">${c.d.join(' + ')}${c.kind === 'big' ? ' + 6' : ''} = ${c.v / 5}, × 5 = <b>${c.v}</b> <small>(half ${half(c.v)}, fifth ${fifth(c.v)})</small></span>` : btn('roll', c.kind === 'big' ? '(2D6+6) × 5' : '3D6 × 5', `data-v="${i}" aria-label="Roll ${esc(c.name)}"`)}</li>`).join('')}</ul><p>${btn('all', 'Roll them all')}</p>`);
    const one = c => { c.d = Array.from({ length: c.kind === 'big' ? 2 : 3 }, () => die(6)); c.v = (c.d.reduce((a, b) => a + b, 0) + (c.kind === 'big' ? 6 : 0)) * 5; };
    press(el, (a, v) => { if (a === 'roll') one(l[v]); if (a === 'all') l.forEach(one); done(); draw(); }); draw();
  },
  /** A mystery as a chain of things to learn, each with clues: how often do the investigators get to the end? */
  ways(el, o, done) {
    let more = false, last = null, many = null; const play = () => { const out = []; let open = true; for (const f of o.facts) { const l = [...f.clues, ...(more ? f.extra : [])].map(c => { if (!open) return { c, on: null }; const r = c.v ? check(c.v) : null; return { c, r, on: r ? r.ok : true }; }), ok = open && l.some(x => x.on); out.push({ f, l, ok, was: open }); open = ok; } return { out, open }; };
    const draw = () => put(el, `<p><label class="tick"><input type="checkbox" data-more ${more ? 'checked' : ''}> ${esc(o.more)}</label></p><ol class="coc-ways">${(last?.out || o.facts.map(f => ({ f, l: [...f.clues, ...(more ? f.extra : [])].map(c => ({ c, on: null })) }))).map(x => `<li class="${last && x.was ? (x.ok ? 'ok' : 'no') : ''}"><b>${esc(x.f.say)}</b><ul>${x.l.map(q => `<li class="${q.on ? 'on' : q.on === false ? 'off' : ''}">${esc(q.c.say)} <small>${q.c.v ? `${esc(q.c.name)} ${q.c.v}${q.r ? `: ${two(q.r.n)}, ${q.on ? 'found' : 'missed'}` : ''}` : 'no roll: they find it'}</small></li>`).join('')}</ul></li>`).join('')}</ol>${last ? `<p role="status"><b>${esc(last.open ? o.solved : o.stuck)}</b></p>` : ''}${many ? `<p role="status">${many.map(m => `<b>${m.n} of 100</b> tries got to the end ${esc(m.more ? o.with : o.without)}.`).join(' ')}</p>` : ''}<p class="coc-now" tabindex="-1">${btn('play', 'Play it once')} ${btn('many', 'Play it 100 times')}</p>`);
    el.addEventListener('change', e => { if ('more' in e.target.dataset) { more = e.target.checked; last = null; draw(); el.querySelector('[data-more]').focus(); } });
    press(el, a => { if (a === 'play') last = play(); if (a === 'many') { const was = more; many = [false, true].map(m => { more = m; return { more: m, n: Array.from({ length: 100 }, play).filter(x => x.open).length }; }); more = was; last = null; } done(); draw(); }); draw();
  },
};
/** A question with its answers explained. */
function ask(el, o, done) {
  let pick = -1; const draw = () => put(el, `<p><b>${esc(o.ask)}</b></p><div class="coc-now coc-answers" tabindex="-1">${o.a.map(([t, ok], i) => `<button type="button" data-t="pick" data-v="${i}" aria-pressed="${i === pick}" class="${pick === i ? (ok ? 'ok' : 'no') : ''}">${esc(t)}</button>`).join('')}</div>${pick >= 0 ? `<p role="status"><b>${o.a[pick][1] ? 'Yes.' : 'No.'}</b> ${esc(o.a[pick][2])}</p>` : ''}`, false);
  press(el, (a, v) => { pick = Number(v); done(); draw(); el.querySelectorAll('.coc-answers button')[pick].focus({ preventScroll: true }); }); draw();
}
/** An example of play the reader takes part in: { who, san, hp, luck, first, at: { id: { say, keeper, go: [{ say, to } | { say, roll: [name, value, diff, dice], san, win, lose }] } } } */
function scene(el, o, done) {
  let at = o.first, last = null, w; const start = () => { at = o.first; last = null; w = { san: o.san, hp: o.hp, luck: o.luck }; }; start();
  const draw = () => { const n = o.at[at]; put(el, `<p class="coc-meters">${esc(o.who)} · Hit points <b>${w.hp}</b> · Sanity <b>${w.san}</b> · Luck <b>${w.luck}</b></p>${last ? `<p class="coc-d100"><strong>${two(last.r.n)}</strong> <span>${esc(last.name)} ${last.r.need}: ${last.r.ok ? word(last.r) : last.r.level === 0 ? 'Fumble' : 'Failure'}</span>${last.more ? ` <b>${esc(last.more)}</b>` : ''}</p>` : ''}<div class="coc-now" tabindex="-1" role="status">${md(n.say)}${n.keeper ? `<aside class="coc-behind"><b>Behind the screen</b>${md(n.keeper)}</aside>` : ''}</div><p class="coc-go2">${(n.go || []).map((g, i) => btn('go', esc(g.say), `data-v="${i}"`)).join(' ')}${n.go ? '' : btn('new', 'Play it again')}</p>`); if (!n.go) done(); };
  press(el, (a, v) => {
    if (a === 'new') { start(); return draw(); } const g = o.at[at].go[v]; last = null;
    if (g.san) { const r = check(w.san), n = Math.min(w.san, sanLoss(g.san, r)); w.san -= n; last = { r, name: 'Sanity', more: `${n} Sanity lost.` }; at = r.ok ? g.win : g.lose; }
    else if (g.roll) { const [name, v2, diff = 1, dice = 0] = g.roll, r = check(name === 'Luck' ? w.luck : v2, { diff, dice }); last = { r, name }; at = r.ok ? g.win : g.lose; } else at = g.to;
    const h = o.at[at].hurt; if (h) { const n = roll(h).total; w.hp = Math.max(1, w.hp - n); last = last ? { ...last, more: `${n} damage.` } : last; } draw();
  }); draw();
}
export const kinds = () => Object.keys({ ...TRY, ...MORE });
/** Makes a practice block work. done: called once the reader has tried it. */
export function practice(el, o, done = () => {}) { let told = false; const once = () => { if (!told) { told = true; done(); } }; if (o.ask) ask(el, o, once); else if (o.scene) scene(el, o.scene, once); else (TRY[o.try] || MORE[o.try])?.(el, o, once); }
