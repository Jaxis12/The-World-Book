// The practice for fighting: a whole fight round by round (bout), who goes first (queue), what's left after a hit (wounds), and how many enemies are
// fair (fair). learnplay.js shows them like its own. The people, the place and every explanation come from the lesson; the sums are rules.js.
// bout is played by Bout, which knows nothing about the page, so a test can play it to every ending.
import { esc } from '../../js/shared/text.js';
import { CPR, get, inline, md, plural, rollDice } from './data.js';
import * as R from './rules.js';
import { bar } from './look.js';
import { b, line, live, own, range, told } from './learnplay.js';

const n0 = x => Number(x) || 0, d10 = rnd => 1 + Math.floor(rnd() * 10), rowOf = id => CPR.ranges.find(r => r.id === id);
const HALF = u => u.hp > 0 && u.hp * 2 < u.max, MORTAL = u => u.hp < 1, worse = u => (MORTAL(u) ? -4 : HALF(u) ? -2 : 0);
export const stateOf = u => (MORTAL(u) ? 'Mortally Wounded' : HALF(u) ? 'Seriously Wounded' : u.hp < u.max ? 'Lightly Wounded' : 'Unhurt');

/**
 * One whole fight. o: { you: { name, hp, sp, shoot, dodge, ini, move, ds, aid, face, luck, mag, dmg, rof, row }, friend: { name, shoot, dmg, rof, ini, aid, row },
 *   foes: [{ name, hp, sp, shoot, dodge, ini, move, face, dmg, row, jams, far }], cover: 'the pillar', exit: ['the gate', 20], words: { key: why }, ends: { won, talked, fled, saved, dead } }
 * What's the reader's to do is in can(); do(act, foe) does it; everybody else plays by themselves until it's the reader's Turn again.
 */
export class Bout {
  constructor(o, rnd = Math.random, { sp } = {}) {
    this.o = o; this.rnd = rnd; this.me = { ...o.you, max: o.you.hp, sp: sp ?? o.you.sp, sp0: sp ?? o.you.sp, cover: false, pen: 0, slow: 0, inj: [], hold: false, shaken: '' }; this.pal = { ...o.friend }; this.foes = o.foes.map((f, i) => ({ ...f, id: `f${i}`, max: f.hp, out: '', fear: false, jam: false, round: false }));
    this.luck = o.you.luck; this.mag = o.you.mag; this.round = 0; this.log = []; this.why = ''; this.end = ''; this.open = 0; this.turns = 0; const roll = (id, name, ini) => ({ id, name, ini, total: ini + d10(rnd) }); let q = [roll('me', o.you.name, o.you.ini), roll('pal', o.friend.name, o.friend.ini), ...this.foes.map(f => roll(f.id, f.name, f.ini))];
    for (let same = true; same;) { same = false; for (const x of q) if (q.some(y => y !== x && y.total === x.total)) { x.total = x.ini + d10(rnd); same = true; } } this.queue = q.sort((x, y) => y.total - x.total); this.at = -1; this.say('Initiative. ' + this.queue.map(x => `${x.name} ${x.total}`).join(', '), 'round'); this.next();
  }
  say(text, cls = '') { this.log.push([this.round, text, cls]); }
  up() { return this.foes.filter(f => !f.out); }
  foe(id) { return this.foes.find(f => f.id === id); }
  moves() { return Math.max(1, this.me.move - this.me.slow - (MORTAL(this.me) ? 6 : 0)) * 2; }
  /** Rolls a check: base and a d10 against a number, or against somebody else's roll. */
  roll(base, dv, luck = 0) { return R.check({ base, dv, luck, rnd: this.rnd }); }
  dv(row, far) { return R.rangeDv(rowOf(row), Math.max(1, far)); }

  // ---------------------------------------------------------------- Turns
  next() {
    if (this.end) return; for (let i = 0; i < 40 && !this.end; i++) {
      this.at++; if (this.at >= this.queue.length || !this.round) { this.at = 0; this.round++; this.say(`Round ${this.round}`, 'round'); if (this.me.hold) { this.me.hold = false; this.say('Nobody came round the corner, and the Round is over, so the Action you held is gone.'); } } const id = this.queue[this.at].id;
      if (id === 'me') { this.begin(); return; } if (id === 'pal') this.friend(); else this.enemy(this.foe(id)); this.over();
    }
  }
  begin() {
    const m = this.me; this.t = { moved: false, acted: false, shots: 0, out: false }; this.turns++;
    if (MORTAL(m)) { const d = d10(this.rnd), sum = d + m.pen, ok = d !== 10 && sum < m.ds; this.say(`Death Save: ${d}${m.pen ? ` and ${m.pen}` : ''}, and it has to stay under ${m.ds}. ${ok ? 'You’re still here.' : 'That’s not enough.'}`, ok ? 'good' : 'bad'); m.pen++; if (!ok) { this.finish('dead'); return; } this.why = 'dying'; }
  }
  /** What the reader can do now: [{ act, foe, words, small }]. */
  can() {
    if (this.end) return []; const m = this.me, t = this.t, l = [], hidden = m.cover && !t.out, up = this.up(), num = f => this.o.you.shoot + worse(m) - (m.shaken === f.id ? 2 : 0), cov = this.o.cover, w = `${num(up[0] || {})}`; const far = f => `${f.name}, ${f.far} m`;
    if (!t.moved) { if (!m.cover) l.push(['cover', '', `Move: get behind ${cov}`, 'If you still want to shoot this Turn, do that first.']); else if (up.some(f => f.round)) l.push(['cover', '', `Move: round to the other side of ${cov}`, 'So it’s between you and them again.']); if (m.cover && !t.acted) l.push(['peek', '', 'Move: step out, and step back when you’ve shot', 'A Move can be split round your Action.']); if (up.some(f => f.far > 6)) l.push(['closer', '', `Move: ${this.moves()} m closer`, 'Nearer is easier to hit, for you and for them.']); if (!t.acted && !t.shots && this.moves() * 2 >= this.o.exit[1]) l.push(['flee', '', `Move and Run: out through ${this.o.exit[0]}`, `${this.o.exit[1]} m, and you can do ${this.moves() * 2}. That’s your whole Turn.`]); }
    if (!t.acted) {
      for (const f of up.filter(x => !hidden || x.round)) { const dv = this.dv(m.row, f.far); l.push(['shoot', f.id, `Shoot at ${far(f)}`, this.mag ? `${num(f)} and a d10 against DV${dv}, ${m.dmg}. ${t.shots ? 'Your second attack.' : `${plural(m.rof, 'attack')} in one Action.`}` : 'Your gun is empty.', !this.mag]); if (!t.shots) l.push(['head', f.id, `Aim at the head of ${far(f)}`, `The whole Action, at −8: ${num(f) - 8} against DV${dv}.`, !this.mag]); }
      if (!t.shots) { for (const f of up) l.push(['face', f.id, `Facedown with ${f.name}`, `${m.face} and a d10 against ${f.face} and a d10.`, m.shaken === f.id]); if (m.cover) l.push(['hold', '', 'Hold your Action', 'Shoot at whoever comes round the corner first.', !this.mag]); if (this.mag < m.mag) l.push(['reload', '', 'Reload', `${this.mag} of ${m.mag} left. It takes the Action.`]); if (m.hp < m.max) l.push(['aid', '', 'Stabilize yourself', `${m.aid + worse(m)} and a d10 against DV${this.aidDv()}.`]); }
    }
    l.push(['end', '', 'End your Turn', t.acted || t.shots ? '' : 'You still have your Action.']); return l.map(([act, foe, words, small, off]) => ({ act, foe, words, small, off: !!off, w }));
  }
  aidDv() { return MORTAL(this.me) ? 15 : HALF(this.me) ? 13 : 10; }
  /** Does one thing of can(). LUCK goes on its first check. */
  do(act, foe = '', luck = 0) {
    if (!this.can().some(x => x.act === act && x.foe === foe && !x.off)) return; const m = this.me, t = this.t, f = this.foe(foe), use = Math.min(luck, this.luck); this.why = '';      // a held Action stays held through a Move
    if (act === 'cover') { t.moved = true; m.cover = true; t.out = false; for (const x of this.foes) x.round = false; this.say(`You get behind ${this.o.cover}.`); this.why = 'cover'; }
    if (act === 'peek') { t.moved = t.out = true; this.say('You step out.'); this.why = 'peek'; }
    if (act === 'closer') { t.moved = true; m.cover = false; for (const x of this.up()) x.far = Math.max(2, x.far - this.moves()); this.say(`You go ${this.moves()} m closer, into the open.`); this.why = 'closer'; }
    if (act === 'flee') { this.say(`You run, and don’t stop before ${this.o.exit[0]} is behind you.`, 'good'); this.finish('fled'); return; }
    if (act === 'hold') { t.acted = true; m.hold = true; this.say('You wait, with your gun up.'); this.why = 'hold'; } if (act === 'reload') { t.acted = true; this.mag = m.mag; this.say('You put in a full magazine.'); this.why = 'reload'; }
    if (act === 'shoot' || act === 'head') { const far = f.far, got = this.hit(f, { aim: act === 'head', luck: use }); this.luck -= use; t.shots++; if (act === 'head' || t.shots >= m.rof) t.acted = true; this.why = act === 'head' ? 'head' : got ? (f.out ? 'down' : t.shots < m.rof ? 'second' : 'hit') : far > 12 ? 'far' : 'miss'; }
    if (act === 'face') { t.acted = true; const mine = this.roll(m.face, null, use), his = this.roll(f.face, null); this.luck -= use; this.say(`Facedown: you ${mine.total}, ${f.name} ${his.total}.`); if (mine.total > his.total) { if (HALF(f) || this.up().length === 1 && f.hp < f.max) { f.out = 'gone'; this.say(`${f.name} looks at you, drops the gun and goes.`, 'good'); this.why = 'faceWon'; if (!this.up().length) { this.finish('talked'); return; } } else { f.fear = true; this.say(`${f.name} stays, but at −2 against you.`, 'good'); this.why = 'faceFear'; } } else if (mine.total < his.total) { m.shaken = f.id; this.say(`You stay, but at −2 against ${f.name} until you’ve beaten them.`, 'bad'); this.why = 'faceLost'; } else { this.say('A tie. Nothing happens.'); this.why = 'faceTie'; } }
    if (act === 'aid') { t.acted = true; const r = this.roll(m.aid + worse(m), this.aidDv(), use); this.luck -= use; this.say(`You see to your own wound: ${r.total} against DV${this.aidDv()}.`, r.ok ? 'good' : 'bad'); if (r.ok && MORTAL(m)) { m.hp = 1; this.finish('saved'); return; } this.why = r.ok ? 'aid' : 'aidLost'; }
    if (act === 'end') { const round = m.cover && this.foes.some(f => f.round && !f.out), seen = !m.cover || round; if (t.out) this.say(`You step back behind ${this.o.cover}.`); t.out = false; if (seen) this.open++; this.why = round ? 'round' : seen ? 'inOpen' : ''; this.next(); return; } this.over();
  }
  over() { if (!this.end && !this.up().length) this.finish('won'); }
  finish(k) { this.end = k; }

  // ---------------------------------------------------------------- shots
  /** The reader's attack on somebody. Gives true when it hit. */
  hit(f, { aim = false, luck = 0, calm = false } = {}) {
    const m = this.me, dv = this.dv(m.row, f.far), r = this.roll(m.shoot + worse(m) + (aim ? -8 : 0) - (m.shaken === f.id ? 2 : 0), dv, luck); this.mag--; this.say(`${calm ? 'You were waiting for this. ' : ''}You shoot at ${f.name}, ${f.far} m: ${r.total} against DV${dv}. ${r.ok ? 'A hit.' : 'Missed.'}`, r.ok ? 'good' : ''); if (r.ok) this.wound(f, m.dmg, aim); return r.ok;
  }
  /** Damage on an enemy, or on the reader (who has pen). */
  wound(u, dice, head = false) {
    const d = R.damage(dice, { rnd: this.rnd }), mine = u === this.me, sp = head ? n0(u.head ?? u.sp) : u.sp, left = Math.max(0, d.total - sp) * (head ? 2 : 1), was = u.hp, down = MORTAL(u); u.hp -= left; if (left) { if (head) u.head = Math.max(0, sp - 1); else u.sp = Math.max(0, sp - 1); } const crit = d.crit || down && left > 0; if (crit) u.hp -= 5;
    this.say(`${d.total} damage, armor ${sp}: ${left ? `${left} get${left === 1 ? 's' : ''} through${head ? ', doubled' : ''}` : 'nothing gets through'}. ${mine ? 'You have' : `${u.name} has`} ${Math.max(0, u.hp)} of ${u.max}.`, mine && (left || crit) ? 'bad' : ''); if (crit) this.injure(u, down, head); if (mine && down && left) u.pen++;
    if (mine && !down && MORTAL(u)) { this.say('You go down. Mortally Wounded.', 'bad'); } if (mine && was * 2 >= u.max && HALF(u)) this.say('You’re under half: Seriously Wounded, −2 on everything.', 'bad'); if (!mine && MORTAL(u) && !u.out) { u.out = 'down'; if (this.me.shaken === u.id) this.me.shaken = ''; this.say(`${u.name} is down.`, 'good'); }
  }
  /** Two sixes: the 2d6 table of the book for the body or, after an aimed shot, the head, and 5 more. Only what slows the legs or makes Death Saves harder is kept, the rest is told. */
  injure(u, down, head = false) {
    const where = head ? 'head' : 'body', rows = get('tables', `critical-injuries-${where}`)?.rows || [], mine = u === this.me; let row = null; for (let i = 0; i < 30 && !row; i++) { const n = 1 + Math.floor(this.rnd() * 6) + 1 + Math.floor(this.rnd() * 6), x = rows.find(q => n0(q[0]) === n); if (x && !(u.inj || []).includes(where + x[0])) row = x; } const name = String(row?.[1] || 'Something breaks').replace(/\[\[[^|\]]*\|([^\]]*)\]\]/g, '$1');
    this.say(`${down ? 'A hit while Mortally Wounded is' : 'Two sixes:'} a Critical Injury. ${name}, and 5 more damage past the armor.`, mine ? 'bad' : 'good'); if (row) (u.inj ||= []).push(where + row[0]); const slow = n0(String(row?.[2] || '').match(/-(\d) to MOVE/)?.[1]); if (mine && slow) { u.slow += slow; this.say(`That’s −${slow} on your MOVE.`, 'bad'); } if (mine && /Death Save Penalty goes up/.test(row?.[2] || '')) { u.pen++; this.say('And every Death Save from now on is 1 harder.', 'bad'); }
  }

  // ---------------------------------------------------------------- the others
  friend() {
    const p = this.pal, m = this.me; if (MORTAL(m)) { const r = this.roll(p.aid, 15); this.say(`${p.name} runs to you and works on the wound: ${r.total} against DV15. ${r.ok ? 'You’re stabilized.' : 'Not yet.'}`, r.ok ? 'good' : 'bad'); if (r.ok) { m.hp = 1; this.finish('saved'); } return; }
    for (let i = 0; i < p.rof; i++) { const f = this.up().sort((x, y) => x.far - y.far)[0]; if (!f) return; const dv = this.dv(p.row, f.far), r = this.roll(p.shoot, dv); this.say(`${p.name} shoots at ${f.name}: ${r.total} against DV${dv}. ${r.ok ? 'A hit.' : 'Missed.'}`); if (r.ok) this.wound(f, p.dmg); }
  }
  enemy(f) {
    if (!f || f.out) return; const m = this.me, alone = this.up().length === 1; if (alone && HALF(f)) { f.out = 'gone'; this.say(`${f.name} is hurt and alone, and wants to live. ${f.name} runs.`, 'good'); this.why ||= 'ran'; return; } if (f.jam) { f.jam = false; this.say(`${f.name} spends the Action clearing the gun.`, 'good'); return; }
    if (m.cover && !f.round) { f.far = Math.max(4, f.far - f.move * 2); f.round = f.far <= 8; if (!f.round) { this.say(`${f.name} can’t see you, and comes closer: ${f.far} m.`); return; } this.say(`${f.name} comes round ${this.o.cover}, ${f.far} m away. Your cover is worth nothing against this one now.`, 'bad'); if (m.hold && this.mag) { m.hold = false; for (let i = 0; i < m.rof && this.mag && !f.out; i++) this.hit(f, { calm: !i }); if (f.out) return; } }
    else if (!m.cover && f.far > 12) f.far = Math.max(6, f.far - f.move * 2);
    const dv = this.dv(f.row, f.far), base = f.shoot + worse(f) - (f.fear ? 2 : 0), dodge = m.dodge + worse(m) + 5.5 > dv && !MORTAL(m), mine = dodge ? this.roll(m.dodge + worse(m), null) : null, r = this.roll(base, mine ? mine.total : dv);
    this.say(`${f.name} shoots, ${f.far} m: ${r.total} against ${mine ? `your dodge, ${mine.total}` : `DV${dv}`}. ${r.ok ? 'It hits.' : 'Missed.'}`, r.ok ? 'bad' : ''); if (f.jams && r.die === 1) { f.jam = true; this.say(`A 1, with a bad gun: it jams.`, 'good'); return; } if (r.ok) this.wound(m, f.dmg);
  }
}

export const FIGHT = {
  /** The whole fight. o: see Bout, and armors: [[words, sp, why]] to choose from before it starts. */
  bout(el, o) {
    const S = { b: null, use: 0, last: 0, seen: {} }, go = sp => { S.b = new Bout(o, Math.random, { sp: n0(sp) }); S.last = 0; S.use = 0; };
    live(el, S, () => {
      const B = S.b; if (!B) return `${md(o.before || '')}<p><b>What are you wearing?</b></p>${o.armors.map(([w, sp, t]) => `<p>${b(`wear:${sp}`, `${esc(w)} <small>${esc(t)}</small>`, '')}</p>`).join('')}`; const m = B.me, log = B.log.slice(S.last), can = B.can();
      const card = (name, u, more, cls) => `<div class="lt-one ${cls}"><b>${esc(name)}</b>${bar(Math.max(0, u.hp), u.max, { name: 'HP', color: cls === 'us' ? 'cyan' : 'red' })}<small>${more}</small></div>`;
      return `<div class="lt-ones">${card(o.you.name, m, `${stateOf(m)}. SP ${m.sp}. ${m.cover && !B.t.out ? `Behind ${esc(o.cover)}${B.foes.some(f => f.round && !f.out) ? ', but not from everybody' : ''}` : 'In the open'}. ${plural(B.mag, 'bullet')}`, 'us')}${B.foes.map(f => card(f.name, f, f.out === 'gone' ? 'Gone' : f.out ? 'Down' : `${f.far} m away. SP ${f.sp}${f.jam ? '. Gun jammed' : ''}${f.fear ? '. Afraid of you' : ''}`, f.out ? 'out' : 'them')).join('')}</div>
      <ol class="lt-log" aria-live="polite">${log.map(([, t, c]) => `<li class="${c}">${esc(t)}</li>`).join('')}</ol>${B.why && o.words[B.why] ? `<aside class="lt-coach"><b>Why</b>${md(o.words[B.why])}</aside>` : ''}
      ${B.end ? `<div class="cpr-verdict lt-ending" data-end="${B.end}">${md(o.ends[B.end])}</div><ul class="cpr-why">${line('Rounds', B.round)}${line('Turns you ended where they could see you', B.open)}${line('Hit Points left', Math.max(0, m.hp))}</ul><p>${b('again', 'Fight it again', 'primary')}</p>` : `<p><b>Your Turn, Round ${B.round}.</b> ${B.t.moved ? 'Move used' : 'A Move'}, ${B.t.acted ? 'Action used' : B.t.shots ? 'one attack left' : 'an Action'}.</p><div class="lt-go">${can.map(c => `<p>${b(`do:${c.act}:${c.foe}`, `${esc(c.words)}${c.small ? ` <small>${esc(c.small)}</small>` : ''}`, c.act === 'end' && B.t.acted && B.t.moved ? 'primary' : '', c.off ? 'disabled' : '')}</p>`).join('')}</div>${B.luck && !B.t.acted ? range('use', 'LUCK on your next roll:', Math.min(S.use, B.luck), 0, B.luck) : ''}`}`;
    }, { wear: go, do: (act, foe) => { S.last = S.b.log.length; S.b.do(act, foe, S.use); S.use = 0; setTimeout(() => { const l = el.querySelector('.lt-log'); if (l && l.getBoundingClientRect().top < 70) l.scrollIntoView({ block: 'center' }); }, 0); }, again: () => { S.b = null; } });
  },

  /** Initiative: who goes when. { people: [[name, REF]], good } The reader rolls for the first one and puts them in order. */
  queue(el, o) {
    const S = { die: '', l: null, pick: [], says: '' }; const roll = () => { const rnd = told([S.die].filter(Boolean)); let l = o.people.map(([n, ref], i) => { const d = 1 + Math.floor((i ? Math.random() : rnd()) * 10); return { n, ref, d, t: ref + d }; }); for (let same = true; same;) { same = false; for (const x of l) if (l.some(y => y !== x && y.t === x.t)) { x.d = d10(Math.random); x.t = x.ref + x.d; x.re = same = true; } } S.l = l; S.pick = []; S.says = ''; };
    live(el, S, () => (!S.l ? `<ul class="cpr-why">${o.people.map(([n, ref]) => line(esc(n), `REF ${ref}`)).join('')}</ul><p class="cpr-line">${own(S)}${b('roll', 'Everybody rolls', 'primary')}</p>` : `<ul class="cpr-why">${S.l.map(x => line(`${esc(x.n)}: REF ${x.ref} and ${x.d}${x.re ? ', rolled again after a tie' : ''}`, x.t)).join('')}</ul><p><b>${S.pick.length < S.l.length ? `Who goes ${['first', 'second', 'third', 'fourth', 'fifth'][S.pick.length]}?` : 'That’s the queue.'}</b></p><p class="lt-nums">${S.l.map((x, i) => b(`who:${i}`, `${S.pick.includes(i) ? `${S.pick.indexOf(i) + 1}. ` : ''}${esc(x.n)}`, 'small', S.pick.includes(i) ? 'disabled' : '')).join('')}</p>${S.says ? `<p role="status">${S.says}</p>` : ''}${b('again', 'Another fight')}`),
    { roll, who: i => { const left = S.l.map((x, k) => k).filter(k => !S.pick.includes(k)), best = left.reduce((x, y) => (S.l[y].t > S.l[x].t ? y : x)); if (n0(i) !== best) { S.says = `Not yet. ${esc(S.l[best].n)} has ${S.l[best].t}, which is more than ${S.l[n0(i)].t}.`; return; } S.pick.push(n0(i)); S.says = S.pick.length === S.l.length ? inline(o.good || '') : `Yes, ${S.l[n0(i)].t} is the highest that’s left.`; }, again: () => { S.l = null; S.die = ''; } });
  },

  /** What a hit leaves of you. { hp, sp } Every hit comes on top of the last one. */
  wounds(el, o) {
    const S = { hp: o.hp, sp: o.sp, q: null, typed: '', a: null, right: 0, n: 0 }, KIND = [['shot', 'A bullet', 1], ['blade', 'A blade, so only half the armor counts', .5], ['two', 'A bullet, and two of the dice are sixes', 1]]; const ask = () => { const k = KIND[S.n % 3 === 1 ? 1 : S.n % 3 === 2 ? 2 : 0], dmg = S.typed ? n0(S.typed) : k[0] === 'two' ? 12 + rollDice('2d6').total : rollDice('4d6').total, stop = Math.ceil(S.sp * k[2]), left = Math.max(0, dmg - stop), five = k[0] === 'two' ? 5 : 0, end = S.hp - left - five; S.q = { k, dmg, stop, left, five, end, of: [...new Set([end, S.hp - dmg - five, S.hp - left, end - 1, end + 1, end + 3])].slice(0, 4).sort((x, y) => y - x) }; S.a = null; };
    live(el, S, () => { const q = S.q, was = `<p>You have <b>${S.hp}</b> of ${o.hp} Hit Points, and armor <b>SP ${S.sp}</b>. You’re ${stateOf({ hp: S.hp, max: o.hp }).toLowerCase()}.</p>`; if (S.hp < 1) return `<p class="cpr-verdict"><b>Mortally Wounded.</b> From here it’s a Death Save at the start of every Turn. ${S.right} of ${S.n} right.</p>${b('again', 'Start again')}`;
      return !q ? `${was}<p class="cpr-line"><label>Roll 4d6 yourself? Your total <input type="number" min="4" max="24" data-q="typed" value="${esc(S.typed)}" inputmode="numeric"></label>${b('hit', 'Somebody hits you', 'primary')}</p>` : `${was}<p><b>${esc(q.k[1])}: ${q.dmg} damage.</b> How many Hit Points are left?</p><p class="lt-nums">${q.of.map(n => b(`say:${n}`, n, 'small', `aria-pressed="${S.a === n}" ${S.a === null ? '' : 'disabled'}`)).join('')}</p>${S.a === null ? '' : `<ul class="cpr-why" role="status">${line('Damage', q.dmg)}${line(q.k[2] < 1 ? `Armor, half of ${S.sp} rounded up` : 'Armor', `−${Math.min(q.stop, q.dmg)}`)}${line('Gets through', q.left)}${q.five ? line('Critical Injury, past the armor', '+5') : ''}${line('Hit Points', q.end)}</ul><p><b>${S.a === q.end ? 'Right.' : 'Not quite.'}</b> ${q.left ? `The armor drops to SP ${S.sp - 1}.` : 'Nothing got through, so the armor stays as it is.'} You’re now ${stateOf({ hp: q.end, max: o.hp }).toLowerCase()}.</p>${b('on', 'The next hit', 'primary')}`}`; },
    { hit: ask, say: n => { S.a = n0(n); S.n++; if (S.a === S.q.end) S.right++; }, on: () => { const q = S.q; S.hp = q.end; if (q.left) S.sp = Math.max(0, S.sp - 1); S.q = null; S.typed = ''; }, again: () => Object.assign(S, { hp: o.hp, sp: o.sp, q: null, typed: '', a: null, right: 0, n: 0 }) });
  },

  /** How many enemies are fair. { worth: [[name, n]], says: { few, fair, fighters, hard, never } } The first in worth are mooks: with two fighters or more, twice as many of them are still fair. */
  fair(el, o) {
    const S = { crew: 4, pros: 1, on: o.worth.map((x, i) => (i ? 0 : 4)) }; live(el, S, () => { const sum = S.on.reduce((a, n, i) => a + n * o.worth[i][1], 0), pros = Math.min(S.pros, S.crew), few = pros > 1 ? S.on[0] * o.worth[0][1] / 2 : 0, felt = sum - few, k = !sum ? 'none' : sum * 2 <= S.crew ? 'few' : sum <= S.crew ? 'fair' : felt <= S.crew ? 'fighters' : felt <= S.crew * 2 ? 'hard' : 'never'; return `${range('crew', 'People in the crew:', S.crew, 1, 7)}${range('pros', 'Of those, real fighters:', pros, 0, S.crew)}<ul class="cpr-why">${o.worth.map(([n, w], i) => `<li><span>${esc(n)}, counts as ${w}</span><span class="lt-step">${b(`n:${i}:-1`, '−', 'small', `aria-label="One ${esc(n)} less" ${S.on[i] ? '' : 'disabled'}`)}<b>${S.on[i]}</b>${b(`n:${i}:1`, '+', 'small', `aria-label="One ${esc(n)} more"`)}</span></li>`).join('')}${line('Your crew counts as', S.crew)}${line('They count as', sum)}</ul><p role="status">${inline(o.says[k] || '')}</p>`; }, { n: (i, by) => { S.on[n0(i)] = Math.max(0, Math.min(20, S.on[n0(i)] + n0(by))); } });
  },
};
