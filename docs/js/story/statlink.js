import { statsOf, label } from './folk.js';
import { creature } from './blocks.js';

// Which stat blocks are this bubble's own: a person or creature with a lore page and a standee as well. Both pages link to each other.
const plain = t => String(t || '').toLowerCase().replace(/[’']/g, '').replace(/\s*\((2014|2024)\)$/, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** The creatures that are this bubble: a foe in its own fights who carries its name ("Valindra Shadowmantle" as a lich), or a creature named like it. */
export function ownBlocks(d, DB, pins = []) {
  if (!d) return [];
  const names = [d.name, ...String(d.aka || '').split(/[,;/]| or /)].map(plain).filter(n => n.length > 2), mine = n => { const p = plain(n); return p && names.some(x => p === x || p.startsWith(`${x} `) || x.startsWith(`${p} `)); }, out = new Map();
  for (const p of pins) if (p.d?.t === 'creature' && DB.bySlug[p.d.ref]) out.set(p.d.ref, DB.bySlug[p.d.ref].name);      // pinned on its own board
  if (d.type === 'place') return [...out].map(([slug, name]) => ({ slug, name, c: DB.bySlug[slug] }));
  for (const f of d.fights || []) for (const x of f.foes || []) if (x.ref && DB.bySlug[x.ref] && x.name && mine(x.name)) out.set(x.ref, x.name);
  for (const c of DB.list || []) if (!out.has(c.slug) && (names.includes(plain(c.name)) || names.some(x => new RegExp(`^${x} (first|second|third|\\w+) form$`).test(plain(c.name))))) out.set(c.slug, c.name);      // also each form of one ("Auril, first form")
  // "**Stats:** Veteran", "Duergar with 40 hit points", "Polar bear stat block, with brown fur", "Guard as a quick stand-in": the creature it starts from.
  // The campaigns are from 2014 books, so their "Veteran" is the 2014 one when there is one.
  const said = label(d.secret, 'Stats').split(/[,;]| or |\. /).map(x => x.replace(/\(.*?\)|\b(with|as|in|if|without|using|but|stat block|statistics)\b.*$/i, '').replace(/^(an?|the|use|uses) /i, '').trim()).filter(x => x.length > 2 && !/^(none|noncombatant|no stat|not checked)/i.test(x));
  let hit = 0; for (const n of said) { const c = creature(DB, `${n} (2014)`) || creature(DB, n); if (c) { hit++; if (!out.has(c.slug)) out.set(c.slug, c.name); } }
  if (!hit) { const s = statsOf(DB, d.secret); if (s && !out.has(s)) out.set(s, DB.bySlug[s].name); }
  return [...out].map(([slug, name]) => ({ slug, name, c: DB.bySlug[slug] }));
}

/** A box at the top of a bubble's page: its stat block and standee, one click away. thumb: a picture of the mini, if the page has one. */
export function ownBlocksHtml(d, DB, esc, thumb = () => '', pins = []) {
  const l = ownBlocks(d, DB, pins); if (!l.length) return '';
  return `<section class="own-block"><h3>Stat block and standee</h3><div class="own-list">${l.map(o => `<a class="own-card" href="#/m/${o.slug}">${thumb(o.slug)}<span><b>${esc(o.name)}</b><small>${esc([o.c && `${o.c.size} ${o.c.type}`, o.c && `CR ${o.c.crLabel}`, o.c && `AC ${[].concat(o.c.ac).join(', ')}`, o.c && `HP ${o.c.hp}`].filter(Boolean).join(' · '))}</small></span></a>`).join('')}</div></section>`;
}
