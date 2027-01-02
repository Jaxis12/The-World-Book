// The sums of a calendar inside the story. A day is one whole number, so counting on is always simple; a calendar only says what that day is called.
// cal: { kind: 'plain' ("Day 12"), 'earth' (our own calendar, leap years too) or 'own' ({ months: [[name, days]], week: [names] }) }
const MS = 86400000, int = (v, lo, hi, d) => (Number.isFinite(Number(v)) && v !== '' ? Math.max(lo, Math.min(hi, Math.round(Number(v)))) : d), two = n => String(n).padStart(2, '0');
export const EARTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const BLANK = { kind: 'own', months: [['First Month', 30], ['Second Month', 30], ['Third Month', 30]], week: [] };
/** A calendar whatever was saved: never without a month, never with an impossible one. */
export function calOf(c) {
  const kind = ['plain', 'earth', 'own'].includes(c?.kind) ? c.kind : 'plain'; if (kind !== 'own') return { kind, months: [], week: kind === 'earth' ? WEEK : [] };
  const months = (Array.isArray(c.months) ? c.months : []).filter(Array.isArray).map(([n, d]) => [String(n || '').trim().slice(0, 40), int(d, 1, 400, 30)]).filter(m => m[0]).slice(0, 40), week = (Array.isArray(c.week) ? c.week : []).map(w => String(w).trim().slice(0, 30)).filter(Boolean).slice(0, 20);
  return { kind, months: months.length ? months : BLANK.months, week };
}
const length = c => c.months.reduce((a, m) => a + m[1], 0);
/** { y, m (from 0), d (from 1) } of a day, and back. A plain calendar only has d. */
export function dateOf(cal, day) {
  const c = calOf(cal); day = int(day, -4e6, 4e6, 1); if (c.kind === 'plain') return { y: 0, m: 0, d: day };
  if (c.kind === 'earth') { const t = new Date(day * MS); return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() }; }
  const len = length(c), y = Math.floor(day / len); let r = day - y * len, m = 0; while (r >= c.months[m][1]) r -= c.months[m++][1]; return { y, m, d: r + 1 };
}
export function dayOf(cal, { y = 0, m = 0, d = 1 }) {
  const c = calOf(cal); if (c.kind === 'plain') return int(d, -4e6, 4e6, 1); m = int(m, 0, (c.kind === 'earth' ? 12 : c.months.length) - 1, 0); y = int(y, -9000, 9000, 0); d = int(d, 1, daysIn(c, y, m), 1);
  if (c.kind === 'earth') { const t = new Date(0); t.setUTCFullYear(y, m, d); return Math.round(t.getTime() / MS); } return y * length(c) + c.months.slice(0, m).reduce((a, x) => a + x[1], 0) + d - 1;
}
export function daysIn(cal, y, m) { const c = calOf(cal); if (c.kind === 'plain') return 30; if (c.kind === 'own') return c.months[m][1]; const t = new Date(0); t.setUTCFullYear(y, m + 1, 0); return t.getUTCDate(); }
export const monthName = (cal, m) => { const c = calOf(cal); return c.kind === 'earth' ? EARTH[m] : c.months[m]?.[0] || ''; };
/** Which day of the week it is, from 0, or -1 when this calendar has no week. */
export function weekday(cal, day) { const c = calOf(cal), n = c.week.length; if (!n) return -1; return ((day + (c.kind === 'earth' ? 3 : 0)) % n + n) % n; }
/** In words: "Tuesday 4 March 1925", "4 First Month 812", "Day 12". */
export function say(cal, day, { short = false } = {}) { const c = calOf(cal); if (c.kind === 'plain') return `Day ${day}`; const { y, m, d } = dateOf(c, day), w = weekday(c, day), only = c.kind === 'own' && c.months[m][1] === 1; return `${!short && w >= 0 ? `${c.week[w]} ` : ''}${only ? '' : `${d} `}${monthName(c, m)}${short ? '' : ` ${y}`}`; }
/** The month a day is in, as rows to draw: { title, head: the week's names, cells: [day or null] }. A plain calendar goes by thirties. */
export function month(cal, day) {
  const c = calOf(cal), { y, m } = dateOf(c, day), plain = c.kind === 'plain', from = plain ? Math.floor((day - 1) / 30) * 30 + 1 : dayOf(c, { y, m, d: 1 }), n = daysIn(c, y, m), lead = Math.max(0, weekday(c, from)), wide = c.week.length || (plain ? 10 : 10);
  return { title: plain ? `Days ${from} to ${from + 29}` : `${monthName(c, m)} ${y}`, head: c.week, wide, from, to: from + n - 1, cells: [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => from + i)] };
}
/** How far off a day is: "today", "tomorrow", "in 3 days", "2 days ago". */
export const away = (day, now) => { const n = day - now; return !n ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? `in ${n} days` : `${-n} days ago`; };
/** What somebody typed in the box for months ("Deepwinter 30" on every line) as months, and back. */
export const readMonths = t => String(t || '').split(/\n/).map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/^(.*?)[\s,:]+(\d{1,3})$/); return m ? [m[1].trim(), Number(m[2])] : [l, 30]; });
export const writeMonths = l => calOf({ kind: 'own', months: l }).months.map(m => m.join(' ')).join('\n');
/** Today in our own calendar, as a day number. */
export const realToday = (t = new Date()) => dayOf({ kind: 'earth' }, { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() });
/** What "2027-01-08T19:30" says to people. */
export function evening(s) { const t = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s || '') ? new Date(s) : null; return t && !Number.isNaN(t.getTime()) ? `${t.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}, ${two(t.getHours())}:${two(t.getMinutes())}` : ''; }
