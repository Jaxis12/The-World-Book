// The tutorial's practice for fights: a whole fight round by round (battle), and three drills (order, wound, cards). The people, words and
// explanations come from the private pack; the dice are dice.js. fightOf() has no page in it, so a test can play it to every ending.
import { esc } from '../../js/shared/text.js';
import { md } from './data.js';
import { check, roll, damage, half, die, LEVELS } from './dice.js';
import { btn, put, press, two } from './learn-try.js';

const cap = t => t.replace(/(^|[.!?] )(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase()), word = r => LEVELS[r.level], fill = (t, x) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => x[k] ?? m), mix = (a, rng) => { for (let i = a.length - 1; i > 0; i--) { const j = rng(i + 1) - 1; [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** What one blow does: 'dead' (more than all they have), 'major' (half or more), '' (less). */
export const blow = (n, max) => (n > max ? 'dead' : n > 0 && n >= max / 2 ? 'major' : '');

/** The practice fight: { me, pal, foes, say, why, ends }. s.go lists what can be chosen now; choose(key) does it. rng: a die of n sides. */
export function fightOf(o, rng = die) {
  const man = (x, side) => ({ ...x, side, max: x.hp, major: false, floor: false, state: '', used: 0 }), s = { round: 1, me: man(o.me, 'me'), pal: man(o.pal, 'pal'), foes: o.foes.map(f => man(f, 'foe')), log: [], shot: false, why: '', over: '', phase: 'before', go: [], gun: false, shots: o.me.shots, at: null, wait: 0 };
  let line = [], i = -1; const roll100 = (v, x = {}) => check(v, { ...x, rng }), up = x => !x.state, here = () => s.foes.filter(f => (f.from || 1) <= s.round), front = () => here().find(f => up(f) && f === s.at) || here().find(up), say = (k, x = {}) => s.log.push(cap(fill(o.say[k], x))), why = k => { s.why = o.why[k] || ''; }, lv = r => (r.ok ? r.level : 0);
  // A ready gun shoots at DEX + 50. Anything else comes at plain DEX, so with a gun drawn you have an early place, for a shot only, and your usual one.
  const all = () => [s.me, s.pal, ...here()].sort((a, b) => b.dex - a.dex || b.v - a.v), rank = () => { line = all().map(x => ({ x, dex: x.dex })); if (s.gun && s.shots > 0) line = [...line, { x: s.me, dex: s.me.dex + 50, early: true }].sort((a, b) => b.dex - a.dex); };
  // Lying on the floor: whoever hits at you has a bonus die. You get up on your turn, or when you dodge or fight back successfully.
  const rise = x => { if (x.floor) { x.floor = false; say(x === s.me ? 'upMe' : 'up', x); } }, dice = (b, more = 0) => Math.max(-2, Math.min(2, (b.used >= 1 ? 1 : 0) + (b.floor ? 1 : 0) + more)), bonus = d => (d ? o.say[d < 0 ? 'less' : d > 1 ? 'two' : 'one'] : '');
  const end = k => { s.over = k; s.phase = 'over'; };
  const dmg = (x, r, own) => damage(x.dmg, { extreme: own && r.level >= 4, rng }).total + (x.db ? roll(x.db, { max: own && r.level >= 4, rng }).total : 0);
  function hurt(x, n) {
    x.hp = Math.max(0, x.hp - n); const b = blow(n, x.max); say(x === s.me ? 'hurtMe' : 'hurt', { n, name: x.name, hp: x.hp }); if (b === 'dead') { x.state = 'dead'; say(x === s.me ? 'deadMe' : 'dead', x); }
    else { if (b === 'major') { x.major = true; say(x === s.me ? 'majorMe' : 'major', x); if (x.hp > 0) { const r = roll100(x.con); say('con', { name: x.name, con: x.con, n: two(r.n), how: word(r).toLowerCase() }); if (!r.ok) x.state = 'out'; else x.floor = true; } } if (x.hp === 0) x.state = x.major ? 'dying' : 'out'; if (x.state) say(x === s.me ? `${x.state}Me` : x.state, x); if (x.state === 'dying') x.since = s.round; }
    if (x === s.me && x.state) { if (x.state === 'dead') end('dead'); else if (x.state === 'out') end('out'); else { for (const f of s.foes) if (up(f)) f.state = 'gone'; say('leave'); why('dying'); } }
  }
  /** One blow against somebody who dodges or fights back. */
  function clash(a, b, how) {
    const d = dice(b), x = roll100(a.v, { dice: d }), y = roll100(how === 'dodge' ? b.dodge : b.v); b.used++; say('swing', { with: bonus(d), a: a.name, b: b.name, n: two(x.n), how: word(x).toLowerCase(), m: two(y.n), how2: word(y).toLowerCase(), does: how === 'dodge' ? o.say.dodges : o.say.backs });
    const p = lv(x), q = lv(y); if (!p && !q) return say('miss'); if (how === 'dodge' ? p > q : p >= q) { if (p === q) say('tieA', { a: a.name }); return hurt(b, dmg(a, x, true)); } if (how === 'dodge') { if (p === q) say('tieD', { b: b.name }); say('dodged', { b: b.name }); return rise(b); } rise(b); hurt(a, dmg(b, y, false));
  }
  const won = () => !s.over && !here().some(up) && s.me.state === '' && s.pal.state !== 'dying' && end(s.pal.state === 'dead' ? 'wonsad' : 'won');
  function endRound() {
    for (const x of [s.me, s.pal]) if (x.state === 'dying' && s.round > x.since) { const r = roll100(x.con); say('conDying', { name: x.name, con: x.con, n: two(r.n), how: word(r).toLowerCase() }); if (!r.ok) { x.state = 'dead'; if (x === s.me) { say('deadMe'); return end('died'); } say('dead', x); } }
    if (s.me.state === 'dying' && s.pal.state && ++s.wait > 2) { say('ida'); return end('saved'); }
    s.round++; s.shot = false; for (const x of [s.me, s.pal, ...s.foes]) x.used = 0; for (const f of s.foes) if ((f.from || 1) === s.round && up(f)) { if (s.me.state) f.state = 'gone'; else { say('joins', f); why('joins'); } } rank(); i = -1;
  }
  const back = x => [{ k: 'dodge', say: fill(o.say.dodge, s.me) }, { k: 'back', say: fill(o.say.back, x) }];
  function next() {
    won(); if (s.over) return menu(); if (++i >= line.length) { endRound(); won(); if (s.over) return menu(); say('round', { n: s.round }); if (!up(s.me) && !up(s.pal)) { s.phase = 'go'; return menu(); } i = 0; } const { x, early } = line[i]; if (!up(x)) return next();
    if (x === s.me) { if (s.shot || (early && (!front() || !s.gun))) return next(); rise(x); s.phase = early ? 'early' : 'you'; return menu(); }
    if (x === s.pal) rise(x);
    if (x === s.pal) { if (s.me.state === 'dying') { const r = roll100(x.aid); say('palAid', { name: x.name, aid: x.aid, n: two(r.n), how: word(r).toLowerCase() }); if (r.ok) end('saved'); else why('again'); } else { const f = front(); if (!f) return next(); const with2 = dice(f) > 0; clash(x, f, 'back'); x.on = f; why(f.state ? 'foeDown' : with2 ? 'pal' : 'palOne'); } s.phase = 'go'; return menu(); }
    if (x.major || s.foes.some(f => f !== x && /out|dying|dead/.test(f.state))) { x.state = 'gone'; say('flees', x); why('flees'); s.phase = 'go'; return menu(); }
    if (up(s.me)) { s.at = x; s.phase = 'hit'; return menu(); } if (up(s.pal)) { clash(x, s.pal, 'back'); s.phase = 'go'; return menu(); } next();
  }
  function menu() {
    const f = front(); s.go = s.phase === 'before' ? o.before.map(b => ({ k: b.k, say: b.say })) : s.phase === 'hit' ? back(s.at) : s.phase === 'early' ? [{ k: 'shoot', say: fill(o.say.doShoot, f) }, { k: 'wait', say: o.say.doWait }] : s.phase === 'you' ? [f && { k: 'hit', say: fill(o.say.doHit, f) }, f && s.shots > 0 && { k: 'shoot', say: fill(o.say.doShoot, f) }, f && { k: 'trick', say: fill(o.say.doTrick, f) }, s.pal.state === 'dying' && { k: 'aid', say: fill(o.say.doAid, s.pal) }, f && { k: 'run', say: s.pal.state ? fill(o.say.doRunAlone, s.pal) : o.say.doRun }].filter(Boolean) : s.phase === 'go' ? [{ k: 'go', say: o.say.goOn }] : []; return s;
  }
  function choose(k) {
    if (s.over || !s.go.some(g => g.k === k)) return s; s.why = '';
    if (s.phase === 'before') { if (k === 'leave') { why('leave'); end('leave'); return menu(); } if (k === 'talk') { const r = roll100(o.me.talk); say('talk', { n: two(r.n), v: o.me.talk, how: word(r).toLowerCase() }); why(r.ok ? 'talkWin' : 'talkLose'); if (r.ok) { end('talked'); return menu(); } } if (k === 'draw') { s.gun = true; why('draw'); } if (k === 'stand') why('stand'); rank(); say('round', { n: 1 }); s.first = s.why; next(); if (s.first) s.why = s.first; return s; }
    if (k === 'go') { next(); return s; } if (k === 'wait') { next(); if (!s.why) why('wait'); return s; }
    if (s.phase === 'hit') { const a = s.at, was = s.me.used, low = s.me.floor, hp = [s.me.hp, a.hp]; clash(a, s.me, k); if (s.me.state !== 'dying') why(s.me.hp < hp[0] ? 'hurt' : a.hp < hp[1] ? 'paid' : low ? 'floor' : was ? 'outnumbered' : k); }
    else if (k === 'run') { if (s.pal.state && s.pal.state !== 'dead') { why('left'); end('left'); return menu(); } // everybody rolls; the slower of you has to beat the fastest of them
      const f = here().filter(up), pace = x => { const r = roll100(x.con), m = x.move + (r.level >= 4 ? 1 : r.ok ? 0 : -1); say(x === s.me ? 'speed' : 'speeds', { name: x.name, n: two(r.n), m }); return m; }, away = !f.length || Math.min(...[s.me, s.pal].filter(up).map(pace)) > Math.max(...f.map(pace)); why('run'); end(away ? 'ran' : 'chase'); return menu(); }
    else if (k === 'aid') { const r = roll100(o.me.aid); say('aid', { name: s.pal.name, v: o.me.aid, n: two(r.n), how: word(r).toLowerCase() }); if (r.ok) { s.pal.state = 'stable'; say('stable', s.pal); why('aid'); } else why('again'); }
    else if (k === 'shoot') {
      const f = front(), busy = s.pal.on === f && up(s.pal), r = roll100(o.me.gun, { dice: busy ? 0 : 1 }); s.shots--; s.gun = s.shot = true; say(busy ? 'shotMix' : 'shot', { name: f.name, v: o.me.gun, n: two(r.n), all: r.all.map(two).join(' and '), how: word(r).toLowerCase() });
      if (r.level === 0 && busy) { say('friend', s.pal); hurt(s.pal, damage(o.me.gundmg, { rng }).total); why('friend'); } else if (r.level === 0 && r.n < 100) { s.shots = 0; s.gun = false; say('slip'); why('slip'); } else if (r.level === 0) { say('dud'); why('dud'); } else if (r.ok) { hurt(f, damage(o.me.gundmg, { extreme: r.level >= 4, impale: true, rng }).total); why(f.state ? 'foeDown' : busy ? 'shotMix' : 'shot'); } else { say('missed'); why(busy ? 'shotMix' : 'shot'); }
    } else {
      const f = front(), trick = k === 'trick', big = Math.max(0, f.build - o.me.build), d = dice(f, trick ? -big : 0), had = s.me.hp, x = roll100(o.me.v, { dice: d }), y = roll100(f.v), p = lv(x), q = lv(y); f.used++; say(trick ? 'shove' : 'swing', { with: bonus(d), a: s.me.name, b: f.name, n: two(x.n), how: word(x).toLowerCase(), m: two(y.n), how2: word(y).toLowerCase(), does: o.say.backs });
      if (!p && !q) say('miss'); else if (p >= q) { if (p === q) say('tieA', { a: s.me.name }); if (trick) { f.state = 'gone'; say('splash', f); } else hurt(f, dmg(s.me, x, true)); } else hurt(s.me, dmg(f, y, false)); if (s.me.state !== 'dying') why(s.me.hp < had ? 'hurt' : trick ? (big ? 'trick' : 'trickEven') : f.state ? 'foeDown' : 'hit');
    }
    won(); s.phase = s.over ? 'over' : 'go'; return menu();
  }
  menu(); return { s, choose, line: all, early: x => x === s.me && s.gun && s.shots > 0 };
}

export const MORE = {
  /** A whole fight, with a choice every turn and the reason after it. */
  battle(el, o, done) {
    let g = fightOf(o); const how = x => (x.state === 'dead' ? 'dead' : x.state === 'dying' ? 'dying' : x.state === 'stable' ? 'stable' : x.state === 'out' ? 'unconscious' : x.state === 'gone' ? 'out of the fight' : x.side === 'foe' ? (x.hp === x.max ? 'unhurt' : x.hp > x.max / 2 ? 'hurt' : 'badly hurt') : `${x.hp} of ${x.max} hit points${x.major ? ', major wound' : ''}${x.floor ? ', on the floor' : ''}`);
    const draw = () => { const s = g.s, l = s.phase === 'before' ? [] : g.line().filter(x => x.side !== 'foe' || (x.from || 1) <= s.round); put(el, `${s.phase === 'before' ? md(o.start) : `<p><b>Round ${s.round}</b></p><ol class="coc-battle">${l.map(x => `<li class="${x.side}${x.state ? ' down' : ''}"><small>DEX ${x.dex}${g.early(x) ? `, shot ${x.dex + 50}` : ''}</small> <b>${esc(cap(x.name))}</b> <span>${how(x)}</span></li>`).join('')}</ol>`}
      ${s.log.length ? `<ol class="coc-log" role="log">${s.log.slice(-7).map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : ''}${s.why ? `<div class="coc-why" role="status"><b>Why</b>${md(s.why)}</div>` : ''}
      <div class="coc-now" tabindex="-1">${s.over ? `<div role="status">${md(o.ends[s.over])}</div><p>${btn('new', 'Fight it again')}</p>` : `<p><b>${esc(s.phase === 'before' ? o.say.before : s.phase === 'hit' ? cap(fill(o.say.hitYou, s.at)) : s.phase === 'you' ? o.say.you : s.phase === 'early' ? o.say.early : o.say.then)}</b></p><p class="coc-go2">${s.go.map(x => btn('do', esc(x.say), `data-v="${x.k}"`)).join(' ')}</p>`}</div>`); };
    press(el, (a, v) => { if (a === 'new') g = fightOf(o); else g.choose(v); if (g.s.over) done(); draw(); }); draw();
  },
  /** Who acts first? The reader presses them in order. */
  order(el, o, done) {
    let k = 0, got = [], wrong = ''; const num = w => w.dex + (w.gun ? 50 : 0), right = () => [...o.sets[k].who].sort((a, b) => num(b) - num(a) || b.v - a.v);
    const draw = () => { const w = o.sets[k], end = got.length === w.who.length; put(el, `${md(w.say)}<div class="coc-now" tabindex="-1"><p>${end ? 'The order:' : got.length ? 'And then?' : 'Who acts first?'}</p>${end ? '' : `<p class="coc-go2">${w.who.map((x, i) => (got.includes(x) ? '' : btn('pick', `${esc(x.name)}: DEX ${x.dex}, fighting skill ${x.v}${x.gun ? ', a gun ready in the hand' : ''}`, `data-v="${i}"`))).join(' ')}</p>`}${got.length ? `<ol>${got.map(x => `<li><b>${esc(x.name)}</b> (${num(x)}${x.gun ? `: ${x.dex} + 50` : ''})</li>`).join('')}</ol>` : ''}${wrong ? `<p role="status">${esc(wrong)}</p>` : ''}${end ? `<div role="status">${md(w.why)}</div><p>${btn('next', 'Another one')}</p>` : ''}</div>`); };
    press(el, (a, v) => { if (a === 'next') { k = (k + 1) % o.sets.length; got = []; wrong = ''; } if (a === 'pick') { const x = o.sets[k].who[v], y = right()[got.length]; if (x === y) { got.push(x); wrong = ''; if (got.length === o.sets[k].who.length) done(); } else wrong = num(x) === num(y) ? o.same : `Not yet: ${y.name} has ${num(y)}, ${x.name} ${num(x)}.`; } draw(); }); draw();
  },
  /** One blow after another: what state is it? */
  wound(el, o, done) {
    let hp = o.hp, major = false, n = 0, want = '', pick = '', tried = 0, right = 0; const KIND = [['cut', 'It only comes off'], ['major', 'A major wound'], ['out', 'Unconscious, not dying'], ['dying', 'Dying'], ['dead', 'Dead at once']];
    const hit = () => { n = roll(o.blows[die(o.blows.length) - 1]).total; const b = blow(n, o.hp), left = Math.max(0, hp - n); want = b === 'dead' ? 'dead' : left === 0 ? (b === 'major' || major ? 'dying' : 'out') : b === 'major' ? 'major' : 'cut'; pick = ''; };
    const draw = () => put(el, `<p>${esc(o.name)}: <b>${hp}</b> of ${o.hp} hit points${major ? ', with a <b>major wound</b>' : ''}</p><div class="coc-now" tabindex="-1">${!want ? btn('hit', 'Take a blow') : `<p class="coc-d100"><strong>${n}</strong> <span>damage in one blow</span></p>${pick ? `<p role="status"><b>${pick === want ? 'Right.' : `Not this time: ${KIND.find(x => x[0] === want)[1].toLowerCase()}.`}</b> ${esc(fill(o.why[want], { n, hp, max: o.hp, half: half(o.hp + 1) }))}</p><p>${btn('next', /cut|major/.test(want) ? 'The next blow' : 'Start again, healed')} <small>${right} of ${tried} right</small></p>` : `<p>What is it?</p><p>${KIND.map(([k, t]) => btn('pick', t, `data-v="${k}"`)).join(' ')}</p>`}`}</div>`);
    press(el, (a, v) => { if (a === 'hit') hit(); if (a === 'pick') { pick = v; tried++; if (v === want) right++; done(); } if (a === 'next') { if (/cut|major/.test(want)) { hp -= n; major ||= want === 'major'; } else { hp = o.hp; major = false; } hit(); } draw(); }); draw();
  },
  /** Short situations, shuffled, each with explained answers. */
  cards(el, o, done) {
    let l = mix([...o.cards], die), k = 0, pick = -1, right = 0, n = 0;
    const draw = () => { const c = l[k]; put(el, `${md(c.say)}<div class="coc-now coc-answers" tabindex="-1">${c.a.map(([t, ok], i) => `<button type="button" data-t="pick" data-v="${i}" aria-pressed="${i === pick}" class="${pick === i ? (ok ? 'ok' : 'no') : ''}">${esc(t)}</button>`).join('')}</div>${pick >= 0 ? `<p role="status"><b>${c.a[pick][1] ? 'Yes.' : 'No.'}</b> ${esc(c.a[pick][2])}</p><p>${btn('next', 'The next one')} <small>${right} of ${n} right</small></p>` : ''}`); };
    press(el, (a, v) => { if (a === 'pick') { if (pick < 0) { n++; if (l[k].a[v][1]) right++; } pick = Number(v); done(); } if (a === 'next') { pick = -1; if (++k >= l.length) { l = mix([...o.cards], die); k = 0; } } draw(); }); draw();
  },
};
