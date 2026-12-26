// The practice battle of the D&D training book's combat part: Maren (you, a fighter) and Oskar (a cleric) against two wolves and a goblin in a barnyard, round by round.
// Only the rules live here, without a page, so the test can play it to every ending. The buttons are in practice.js. Creatures: monsters/creatures.json; rules: rules/lookup.json.
import { die, sum, test } from './practice.js';

const MAX = 12, FRIEND = 10, WOLF = 11, GOBLIN = 7, AC = 16, OSKAR = 18, HIDE = 12;
export const fresh = () => ({ round: 1, hp: MAX, ally: FRIEND, foes: [{ n: 'the grey wolf', hp: WOLF, max: WOLF, wolf: true }, { n: 'the black wolf', hp: WOLF, max: WOLF, wolf: true }, { n: 'the goblin', hp: GOBLIN, max: GOBLIN }], wind: 2, potion: 1, slots: 2, saves: { ok: 0, bad: 0 }, his: { ok: 0, bad: 0 }, dodge: false, prone: false, stood: false, near: false, acted: false, bonus: false, end: '' });
const Cap = t => t[0].toUpperCase() + t.slice(1), roll = (n, d, rnd) => Array.from({ length: n }, () => die(d, rnd)), wolves = s => s.foes.filter(f => f.wolf && f.hp > 0), left = s => s.foes.filter(f => f.hp > 0);
const copy = s => ({ ...s, foes: s.foes.map(f => ({ ...f })), saves: { ...s.saves }, his: { ...s.his } }), throwOf = r => (r.all.length > 1 ? `${r.all.join(' and ')}, so ${r.d}` : String(r.d));

/** What you can do now: { k, i, n }. Empty when your turn is over. */
export function choices(s) {
  if (s.end) return []; if (!s.hp) return [s.saves.ok >= 3 ? { k: 'wait', n: 'You’re Stable: wait' } : { k: 'save', n: 'Roll a death save' }]; const l = [];
  if (!s.acted) { s.foes.forEach((f, i) => { if (f.hp > 0 && (f.wolf || s.near || !s.stood)) l.push({ k: 'hit', i, n: `Attack ${f.n}${!f.wolf && !s.near && wolves(s).length ? ' (walk away from the wolves)' : ''}` }); }); l.push({ k: 'dodge', n: 'Dodge' }); if (!s.ally && s.his.bad < 3 && s.his.ok < 3) l.push({ k: 'aid', n: 'First aid for Oskar' }); l.push({ k: 'flee', n: 'Get out: Disengage and climb to the hayloft' }); }
  if (!s.bonus) { if (s.wind && s.hp < MAX) l.push({ k: 'wind', n: `Second Wind (Bonus Action, ${s.wind} left)` }); if (s.potion && (s.hp < MAX || (!s.ally && s.his.bad < 3))) l.push({ k: 'potion', n: `Healing potion for ${!s.ally && s.his.bad < 3 ? 'Oskar' : 'yourself'} (Bonus Action)` }); }
  if (s.acted) l.push({ k: 'end', n: 'End your turn' }); return l;
}
/** A blow that lands on you (who 0) or on Oskar (who 1). */
function hurt(s, who, n, said) {
  const had = who ? s.ally : s.hp, max = who ? FRIEND : MAX, now = Math.max(0, had - n); if (who) s.ally = now; else s.hp = now; if (now) return;
  if (n - had >= max) { if (who) s.his.bad = 3; else { s.saves.bad = 3; s.end = 'dead'; } said.push(`That’s ${n - had} more than ${who ? 'he' : 'you'} had left, as much as ${who ? 'his' : 'your'} whole maximum. A blow like that kills at once.`); return; }
  if (who) s.his = { ok: 0, bad: 0 }; else { s.saves = { ok: 0, bad: 0 }; s.prone = true; } said.push(who ? 'Oskar drops to 0 Hit Points. He’s Unconscious, not dead: he rolls death saves until somebody helps.' : 'You drop to 0 Hit Points and fall Unconscious. On your turn you roll a death save.');
}
function bite(s, f, who, said, rnd, why = '') {
  const pack = wolves(s).length > 1, down = !who && s.prone, up = pack || down, less = !who && s.dodge, adv = up && less ? 0 : up ? 1 : less ? -1 : 0, r = test({ mod: 4, dc: who ? OSKAR : AC, attack: true, adv }, rnd), because = [pack && 'the other wolf is beside you both (Pack Tactics)', down && 'you’re Prone', less && 'you Dodge'].filter(Boolean).join(', ');
  let t = `${why}${Cap(f.n)} bites at ${who ? 'Oskar' : 'you'}${because && !who ? `, ${adv ? `with ${adv > 0 ? 'Advantage' : 'Disadvantage'}` : 'with a normal roll, because Advantage and Disadvantage cancel out'}: ${because}` : adv && who ? ' with Advantage (Pack Tactics)' : ''}. It rolls ${throwOf(r)} + 4 = **${r.total}** against AC ${who ? OSKAR : AC}: `;
  if (!r.ok) { said.push(`${t}a miss.`); return; } const d = roll(r.crit ? 2 : 1, 6, rnd), n = sum(d) + 2; said.push(`${t}${r.crit ? 'a critical hit' : 'a hit'} for ${d.join(' + ')} + 2 = **${n}**${who ? (s.ally > n ? ', and it pulls him down. He’ll get up on his turn' : '') : ', and it pulls you down: you’re **Prone**'}.`); if (!who) s.prone = true; hurt(s, who, n, said);
}
const lost = s => !s.hp && !s.ally;
/** Everybody else, up to your next turn: the wolves, Oskar, the goblin. */
function others(s, said, rnd) {
  const aim = () => (s.hp && (!s.ally || rnd() < 0.6) ? 0 : 1), pack = wolves(s);
  if (pack.length === 1 && pack[0].hp <= WOLF / 2) { said.push(`${Cap(pack[0].n)} is alone and badly hurt. It lets go and runs. (The DM decided that. Animals want food, not a last stand.)`); if (s.hp) { const r = test({ mod: 5, dc: HIDE, attack: true, adv: s.prone ? -1 : 0 }, rnd); said.push(`It leaves your reach, so you may use your Reaction for an **Opportunity Attack**: ${throwOf(r)} + 5 = **${r.total}** against AC ${HIDE}. ${r.ok ? 'A hit, and it doesn’t get far.' : 'A miss, and it’s gone.'}`); } pack[0].hp = 0; }
  else if (pack.length) { const who = aim(); for (const f of pack) if (!lost(s) && !s.end) bite(s, f, (who ? s.ally : s.hp) ? who : 1 - who, said, rnd); }
  if (s.end) return; if (lost(s)) { s.end = 'lost'; return; }
  if (!s.ally && s.his.bad < 3 && s.his.ok < 3) { const d = die(20, rnd); if (d === 20) { s.ally = 1; said.push('Oskar’s death save: a natural 20! He’s awake again with 1 Hit Point.'); } else { if (d >= 10) s.his.ok++; else s.his.bad = Math.min(3, s.his.bad + (d === 1 ? 2 : 1)); said.push(`Oskar’s death save: ${d}. ${s.his.bad >= 3 ? 'That’s the third failure. **Oskar is dead.**' : s.his.ok >= 3 ? 'The third success: he’s **Stable**.' : `Successes ${s.his.ok}, failures ${s.his.bad}.`}`); } }
  else if (s.ally) {
    if (s.slots && s.hp <= 4 && s.saves.bad < 3) { const d = roll(2, 4, rnd), n = sum(d) + 3, was = s.hp; s.slots--; s.hp = Math.min(MAX, s.hp + n); s.saves = { ok: 0, bad: 0 }; said.push(`Oskar shouts a prayer: **Healing Word**, a Bonus Action. ${d.join(' + ')} + 3 = **${n}** Hit Points for you${was ? '' : '. You open your eyes. You’re back in the fight, though still lying down'}.`); }
    const f = left(s).sort((a, b) => a.hp - b.hp)[0]; if (f) { const d = die(20, rnd), n = die(8, rnd), ok = d + 2 >= 13; said.push(`Oskar points at ${f.n}: **Sacred Flame**. It rolls a Dexterity save, ${d} + 2 = ${d + 2} against DC 13: ${ok ? 'it jumps aside, no damage' : `too low, **${n}** damage`}.`); if (!ok) { f.hp = Math.max(0, f.hp - n); if (!f.hp) said.push(`${Cap(f.n)} goes down.`); } }
  }
  const g = s.foes[2]; if (g.hp > 0 && !wolves(s).length) { said.push(s.near ? 'Without its wolves the goblin looks at your sword, drops its daggers and puts up its hands.' : 'Without its wolves the goblin looks at you, looks at the road, and drops off the far side of the fence.'); g.hp = 0; }
  else if (g.hp > 0) { const close = s.near && s.hp > 0, who = close ? 0 : aim(), up = close && s.prone, less = !who && (s.dodge || (s.prone && !close)), adv = up && less ? 0 : up ? 1 : less ? -1 : 0, r = test({ mod: 4, dc: who ? OSKAR : AC, attack: true, adv }, rnd), d = roll(r.crit ? 2 : 1, 4, rnd), n = sum(d) + 2; said.push(`The goblin ${close ? 'stabs at you with a dagger' : `throws a dagger at ${who ? 'Oskar' : 'you'} from the fence`}${adv ? ` with ${adv > 0 ? 'Advantage, because you’re Prone and it’s next to you' : 'Disadvantage'}` : ''}: ${throwOf(r)} + 4 = **${r.total}** against AC ${who ? OSKAR : AC}: ${r.ok ? `a hit for **${n}**` : 'a miss'}.`); if (r.ok) hurt(s, who, n, said); }
  if (s.end) return; if (lost(s)) { s.end = 'lost'; return; } if (!left(s).length) { s.end = 'won'; return; }
  Object.assign(s, { round: s.round + 1, dodge: false, acted: false, bonus: false, stood: false }); if (s.hp && s.prone) { s.prone = false; s.stood = true; said.push('Your turn starts. You stand up first, which costs half your Speed.'); }
}
/** Does one of the choices. Gives the new state and what's said about it. */
export function act(was, c, rnd = Math.random) {
  const s = copy(was), said = [];
  if (c.k === 'hit') {
    const f = s.foes[c.i]; s.acted = true;
    if (!f.wolf && !s.near) for (const w of wolves(s)) if (s.hp) bite(s, w, 0, said, rnd, 'You step out of its reach, so it gets an **Opportunity Attack**. '); if (!s.hp) { if (!s.end) others(s, said, rnd); return { s, said }; }
    if (!f.wolf) s.near = true; const r = test({ mod: 5, dc: HIDE, attack: true, adv: s.prone ? -1 : 0 }, rnd); let n = 3, t = `You swing${s.prone ? ' from the ground, with Disadvantage' : ''}: ${throwOf(r)} + 5 = **${r.total}** against AC ${HIDE}. `;
    if (r.ok) { const d = roll(r.crit ? 4 : 2, 6, rnd); n = sum(d) + 3; t += `${r.crit ? 'A natural 20! The dice are rolled twice.' : 'A hit.'} ${d.join(' + ')} + 3 = **${n}** damage.`; } else t += 'A miss, but the greatsword’s Graze mastery still does **3**.'; f.hp = Math.max(0, f.hp - n); said.push(t, f.hp ? `${Cap(f.n)} has taken ${f.max - f.hp}.${f.hp <= f.max / 2 ? ' It’s **Bloodied**: half its Hit Points or fewer.' : ''}` : `${Cap(f.n)} goes down.`); if (!left(s).length) s.end = 'won';
  } else if (c.k === 'dodge') { s.dodge = s.acted = true; said.push('You raise your guard. Until your next turn, attacks against you have **Disadvantage**.'); }
  else if (c.k === 'aid') { s.acted = true; const d = die(20, rnd), ok = d >= 10; if (ok) s.his = { ok: 3, bad: 0 }; said.push(`You kneel by Oskar: Medicine, which you never learned, so + 0: **${d}** against DC 10. ${ok ? 'He’s **Stable**: still at 0, but no more death saves.' : 'Your hands shake. It doesn’t work this time.'}`); }
  else if (c.k === 'wind') { const d = die(10, rnd); s.bonus = true; s.wind--; s.hp = Math.min(MAX, s.hp + d + 1); said.push(`Second Wind: ${d} + 1 = **${d + 1}** Hit Points back. It’s a Bonus Action, so ${s.acted ? 'it fits after your action' : 'you still have your action'}.`); }
  else if (c.k === 'potion') { const d = roll(2, 4, rnd), n = sum(d) + 2, him = !s.ally && s.his.bad < 3; s.bonus = true; s.potion = 0; if (him) { s.ally = Math.min(FRIEND, n); s.his = { ok: 0, bad: 0 }; } else s.hp = Math.min(MAX, s.hp + n); said.push(`${d.join(' + ')} + 2 = **${n}** Hit Points for ${him ? 'Oskar. Any healing brings somebody back from 0, however little' : 'you'}.`); }
  else if (c.k === 'flee') { s.acted = true; s.end = s.ally ? 'away' : 'left'; said.push('You take the **Disengage** action, so nobody gets an Opportunity Attack, and you’re up the ladder. Wolves don’t climb ladders.'); }
  else if (c.k === 'save') {
    const d = die(20, rnd); if (d === 20) { s.hp = 1; s.saves = { ok: 0, bad: 0 }; said.push('A **natural 20**! You’re back with 1 Hit Point, and it’s still your turn.'); Object.assign(s, { prone: false, stood: true }); return { s, said }; }
    if (d >= 10) s.saves.ok = Math.min(3, s.saves.ok + 1); else s.saves.bad = Math.min(3, s.saves.bad + (d === 1 ? 2 : 1)); said.push(`Death save: **${d}**. ${d === 1 ? 'A 1 counts as two failures. ' : ''}Successes ${s.saves.ok}, failures ${s.saves.bad}.`); if (s.saves.bad >= 3) s.end = 'dead'; else others(s, said, rnd); return { s, said };
  } else if (c.k === 'end' || c.k === 'wait') others(s, said, rnd);
  return { s, said };
}
/** A word of advice before you choose. */
export function tip(s) {
  if (!s.hp) return s.saves.ok >= 3 ? 'You’re Stable: no more rolling needed. Press on to see what the others do.' : 'You have only one thing to do now: roll, and hope your friend is quick.'; if (s.acted) return s.bonus ? 'Your action and Bonus Action are used.' : 'Your action is used. A Bonus Action may still be possible.';
  if (!s.ally && s.his.bad < 3 && s.his.ok < 3) return 'Oskar is down. A potion is a Bonus Action, so you could wake him and still attack.'; if (s.hp <= MAX / 2) return 'You’re Bloodied. Heal, Dodge, or finish something: a dead wolf doesn’t bite.'; if (wolves(s).length > 1) return 'While both wolves live, each helps the other bite. Taking one out quickly helps more than hurting both.'; return 'What would help the most right now?';
}
export const ENDINGS = {
  won: 'It’s quiet in the yard. **You won.** What usually comes next: somebody asks who’s hurt, you spend Hit Dice during a Short Rest, and the DM tells you what the goblin had been guarding.',
  away: 'From the hayloft you watch them sniff about and leave with a ham. **You got away**, both of you. That’s a good ending: the story goes on, and next time you bring a better plan.',
  left: 'You’re safe, and Oskar is lying down there. **Running is allowed, but it had a price.** At a real table everybody would now be shouting plans at once. Try it again, and get him up first.',
  lost: 'You’re both down. **You lost this one.** That doesn’t have to be the end: a DM may let you wake up tied to a fence, without your boots. Wolves eat hams first, and goblins love a ransom.',
  dead: '**Maren dies.** It can happen, most of all at level 1. The others may find somebody who can bring her back, or you make a new hero, who walks in next session. Take a breath, and try again.',
};
