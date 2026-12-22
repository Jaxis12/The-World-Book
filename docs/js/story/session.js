// "Write up this session" (DM, on the Journal page): what happened since the last write-up, from what the DM did on the site:
// bubbles shown to players, fights finished, the party's treasure, a new level. And what each player wrote in their notes meanwhile,
// sorted by what it's about, so the DM sees what everyone thinks is going on. Nothing is guessed; the DM can change every word.
// The last write-up's moment is kept on the campaign (g.d.snap), or in this browser for the first campaign, which has no g.
import { esc } from '../shared/text.js';
import { ask, say, icon } from '../shared/ui.js';

const KEY = 'worldbook.snap.v1', local = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const camp = S => S.camps.find(c => c.id === S.camp);
/** Where things stood at the last write-up. */
export function lastSnap(S) { return (S.camp ? S.book.get(S.camp)?.d.snap : local()[S.camp || 'main']) || { at: 0, seen: [], done: [], lv: 0, purse: '' }; }
/** Where things stand now. */
export function snapNow(S) {
  const seen = [...S.by.values()].filter(b => S.dmsOwn(b) && b.see !== 'none' && !b.d.party).map(b => b.id), done = [];
  for (const b of S.by.values()) (b.d.fights || []).forEach((f, i) => { if (f.done) done.push(`${b.id}:${i}`); });
  return { at: Date.now(), seen, done, lv: camp(S)?.lv || 0, purse: S.partyBubble()?.d.purse?.log?.[0] || '' };
}
function keep(S, snap) { if (S.camp) S.book.put({ id: S.camp, d: { snap } }); else { const o = local(); o.main = snap; localStorage.setItem(KEY, JSON.stringify(o)); } }
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const short = (t, n = 300) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

/** The write-up: { log: markdown the players may see, notes: markdown of the players' notes for the DM, count }. */
export function writeUp(S, was = lastSnap(S), now = snapNow(S)) {
  const had = new Set(was.seen), shown = now.seen.filter(id => !had.has(id)).map(id => S.by.get(id)), done = new Set(was.done), lines = [];
  const places = shown.filter(b => b.d.type === 'place'), people = shown.filter(b => b.d.type === 'person'), other = shown.filter(b => b.d.type !== 'place' && b.d.type !== 'person');
  if (places.length) lines.push(`Places: ${places.map(b => b.d.name).join(', ')}`);
  if (people.length) lines.push(`People met or heard of: ${people.map(b => b.d.name).join(', ')}`);
  if (other.length) lines.push(`Also learned about: ${other.map(b => b.d.name).join(', ')}`);
  const fights = now.done.filter(k => !done.has(k)).map(k => { const [id, i] = k.split(':'), b = S.by.get(id), f = b?.d.fights?.[i]; return f ? `${f.name || `A fight at ${b.d.name}`}${f.foes?.length ? ` (${f.foes.map(x => `${x.n > 1 ? `${x.n} ` : ''}${x.name || S.DB.bySlug[x.ref]?.name || x.ref}`).join(', ')})` : ''}` : ''; }).filter(Boolean);
  if (fights.length) lines.push(`Fights: ${fights.join('; ')}`);
  const log = S.partyBubble()?.d.purse?.log || [], upto = was.purse ? log.indexOf(was.purse) : log.length, money = (upto < 0 ? log : log.slice(0, upto)).slice().reverse().map(l => l.replace(/^[^:]+:\s*/, ''));
  if (money.length) lines.push(`Treasure: ${money.join('; ')}`);
  if (now.lv && now.lv !== was.lv && was.lv) lines.push(`Level: the party reached level ${now.lv}`);
  // The players' notes since then: what they can see of it is what the DM can, so private notes stay private.
  const theirs = [...S.items.values()].filter(i => i.owner > 0 && (i.kind === 'p' || i.kind === 'b') && (i.changed || 0) > was.at), by = new Map(), about = new Map();
  for (const i of theirs) { const who = S.whose(i.owner), text = short(i.kind === 'b' ? `${i.d.name}: ${i.d.text || ''}` : `${i.d.title ? `${i.d.title}: ` : ''}${i.d.text || (i.d.items || []).map(x => x.t).join(', ')}`); if (!text) continue;
    if (!by.has(who)) by.set(who, []); by.get(who).push(text);
    const on = i.kind === 'p' ? S.by.get(i.up) : S.by.get(i.up), subject = on && on.owner !== i.owner ? on.d.name : ''; if (subject) { if (!about.has(subject)) about.set(subject, []); about.get(subject).push(`${who}: ${text}`); } }
  const notes = by.size ? [`What the players wrote since then (${many(theirs.length, 'note')}; only what they share with you)`, ...(about.size ? ['', 'BY WHAT IT’S ABOUT', ...[...about].sort((a, b) => b[1].length - a[1].length).map(([s, l]) => `${s}\n${l.map(x => `  • ${x}`).join('\n')}`)] : []), '', 'BY PLAYER', ...[...by].map(([w, l]) => `${w} (${l.length})\n${l.map(x => `  • ${x}`).join('\n')}`)].join('\n') : '';
  return { log: lines.join('\n\n'), notes, count: shown.length + fights.length + money.length };
}

/** The dialog: read it, change it, save it on the front board. */
export async function writeSession(S) {
  const was = lastSnap(S), now = snapNow(S), w = writeUp(S, was, now), n = (S.pins.get('') || []).filter(p => p.d.tags?.includes('session') && !/what the players think/.test(p.d.title || '')).length + 1, since = was.at ? new Date(was.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : 'the start';
  const f = await ask(`Session ${n}`, `<p class="hint">Since ${esc(since)}: what you showed the players, the fights that ended, the party’s treasure and level. Change anything before you save.</p>
    <label>Title <input name="title" maxlength="120" value="${esc(`Session ${n}: ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`)}"></label>
    <label>Last time… <textarea name="log" rows="9" maxlength="20000" placeholder="Nothing was shown, fought or found since the last write-up. Write what happened.">${esc(w.log)}</textarea></label>
    <label class="tick"><input type="checkbox" name="show"> Show it to the players (they read it on the front board)</label>
    ${w.notes ? `<details open><summary>${icon('list')} The players’ notes since then: only you see this</summary><div class="hint" style="white-space:pre-wrap;max-height:16rem;overflow:auto">${esc(w.notes)}</div><label class="tick"><input type="checkbox" name="keepnotes" checked> Keep this on the front board too, for you only</label></details>` : '<p class="hint">No player wrote notes you can see since then.</p>'}`, { yes: 'Save it' });
  if (!f) return false; const log = String(f.get('log') || '').trim(), title = String(f.get('title') || '').trim() || `Session ${n}`;
  const id = S.newPin('', 'note', { title, text: log || 'Nothing written.', tags: ['session'], color: 'yellow', w: 340, ...S.freePlace('') }); if (f.get('show')) S.book.put({ id, see: 'all' });
  if (w.notes && f.get('keepnotes')) S.newPin('', 'note', { title: `${title}: what the players think`, text: w.notes, tags: ['session'], color: 'purple', w: 340, ...S.freePlace('') });
  keep(S, now); say(`${title} is on the front board.`, 'Open it', () => { location.hash = `${S.base}/front`; }); return true;
}
