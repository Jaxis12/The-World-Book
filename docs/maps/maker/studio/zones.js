// Special areas on a map: what the builder offers and what the live table looks at. `rule` is the fixed word a table goes by. Never change or reuse one: saved maps hold them. FORMAT.md, "Zones".
// The numbers (how much damage, what dim light does) belong to each game, so they're not here.
const Z = (group, name, color, say) => ({ group, name, color, say });
export const RULES = {
  'light-bright': Z('Light', 'Bright light', '#ffe9a0', 'Everybody sees well here.'), 'light-dim': Z('Light', 'Dim light', '#7f7a9c', 'Hard to see well here.'), 'light-dark': Z('Light', 'Darkness', '#05060f', 'Nobody sees here without a light or special eyes.'), 'light-magic-dark': Z('Light', 'Darkness no lamp helps against', '#1c0033', 'Ordinary light doesn’t work here.'),
  slow: Z('Moving', 'Hard to cross', '#a5793b', 'Every space costs double.'), slippery: Z('Moving', 'Slippery', '#9fdcf0', 'You may fall here.'), 'no-entry': Z('Moving', 'Nobody can enter', '#c02f2f', 'It stops everybody.'), wind: Z('Moving', 'Strong wind or current', '#8fc7c0', 'It pushes whoever is in it. Say which way.'),
  hurt: Z('Danger', 'Hurts whoever is in it', '#e0452e', 'Say how much.'), fire: Z('Danger', 'Fire or heat', '#ff7a1f', 'Say how much it hurts.'), cold: Z('Danger', 'Cold', '#6fb7ff', 'Say how much it hurts.'), acid: Z('Danger', 'Acid', '#a8d82a', 'Say how much it hurts.'), poison: Z('Danger', 'Poison or gas', '#58b34a', 'Say what it does.'), electric: Z('Danger', 'Electricity', '#f4e042', 'Say how much it hurts.'), radiation: Z('Danger', 'Radiation', '#c6ff3d', 'Say what it does.'),
  vacuum: Z('Air and gravity', 'No air', '#3b4a8c', 'Nobody can breathe here.'), underwater: Z('Air and gravity', 'Under water', '#2468c8', 'You swim here, and can’t breathe.'), 'no-gravity': Z('Air and gravity', 'No gravity', '#b48cff', 'Everything floats.'), 'low-gravity': Z('Air and gravity', 'Low gravity', '#cdb4ff', 'You jump further and fall softer.'), 'high-gravity': Z('Air and gravity', 'High gravity', '#6a4fb0', 'Everything is heavy.'),
  smoke: Z('Senses and power', 'Smoke or fog', '#a9a9a9', 'You can’t see through it.'), silence: Z('Senses and power', 'Silence', '#8094a8', 'No sound at all.'), 'no-magic': Z('Senses and power', 'No magic', '#d05fc0', 'Magic doesn’t work here.'), 'no-signal': Z('Senses and power', 'No signal', '#4f8f8b', 'No hacking, no radio.'),
  cover: Z('Other', 'Cover', '#c9a56b', 'Things here protect whoever stands in it. Say how much.'),
  safe: Z('Other', 'Safe place', '#5fd08a', 'Nothing bad happens here.'), goal: Z('Other', 'Goal', '#ffd23f', 'Something has to happen here. Say what.'), other: Z('Other', 'Something else', '#d8d8d8', 'Write what it does.'),
};
/** Rules that can hurt: only these can have `harm`. */
export const HARMS = ['hurt', 'fire', 'cold', 'acid', 'poison', 'electric', 'radiation', 'vacuum'], WHEN = { enter: 'When you come in', start: 'At the start of your turn', end: 'At the end of your turn' }, COVERS = { some: 'A little', most: 'A lot', all: 'All of it' }, DICE = /^\d{1,3}(d\d{1,3})?([+-]\d{1,3})?$/;
/** What the drawer filled in about the harm, or nothing. Never makes a number up. */
export function harmOf(m) {
  const h = m.harm; if (!HARMS.includes(m.rule) || !h) return null; const d = String(h.d || '').replace(/\s/g, '').toLowerCase(); if (!DICE.test(d)) return null; const when = Object.keys(WHEN).filter(k => h.when?.includes(k)), a = String(h.a || '').trim(), dc = Number(h.dc);
  return { d, ...(h.type?.trim() ? { type: h.type.trim() } : {}), when: when.length ? when : ['enter'], ...(a && dc > 0 ? { save: { a, dc, half: !!h.half } } : {}) };
}
export const known = r => Object.hasOwn(RULES, r);
