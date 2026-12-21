// Who is in a place, with their stats: the row of cards above a bubble's board, and the names and stat blocks the NPC tabs use too.
// tests/test_blocks.mjs checks it. Stats go to the DM only; a player gets the names they can see anyway.
import { esc } from '../shared/text.js';
import { creature } from './blocks.js';
import { foe } from '../../worlds/dnd/combat/fights.js';

/** What stands after a bold label like **Wants:** in the DM's text, up to the next label. */
export const label = (t, k) => { const s = (String(t || '').match(new RegExp(`\\*\\*${k}:?\\*\\*:?[ \\t]*(.*?)(?=\\s*\\*\\*[^*]{2,40}:\\*\\*|\\n|$)`, 'i'))?.[1] || '').replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2').replace(/\*/g, '').trim(); return s && s[0].toUpperCase() + s.slice(1); };
export const cut = (t, n) => (t.length > n ? `${t.slice(0, n).replace(/\s+\S*$/, '')}…` : t);
/** The stat block named under **Stats:**, also one with a comma or brackets in its name. */
export const statsOf = (DB, t) => { const s = label(t, 'Stats').replace(/[.;].*$/, ''), a = s.replace(/ ?\(.*$/, ''); const y = s.match(/^.*?\(2014\)/)?.[0]; return ((y && creature(DB, y)) || creature(DB, s) || creature(DB, s.replace(/ ?\([^(]*$/, '')) || creature(DB, a) || creature(DB, a.split(',')[0]))?.slug; };
/** A person's stat block: one pinned on their own board, one of their own name, or the one in their notes. */
export const statOf = (S, b) => (S.pins.get(b.id) || []).find(p => p.d.t === 'creature' && S.DB.bySlug[p.d.ref])?.d.ref || creature(S.DB, b.d.name)?.slug || statsOf(S.DB, b.d.secret) || '';

/** Who belongs on a bubble's board. here: themselves, and people inside it, also in its groups and events. named: people its text, its pins or its strings speak of. */
export function folkOf(S, id) {
  const b = S.by.get(id), here = [], got = new Set(); if (!b) return { here, named: [] }; const take = x => { if (x?.d.type !== 'person' || got.has(x.id)) return false; got.add(x.id); return true; };
  const walk = (at, deep) => { for (const k of S.kids.get(at) || []) { if (take(k)) here.push(k); else if (k.d.type !== 'place' && deep < 4) walk(k.id, deep + 1); } };
  if (take(b)) here.push(b); walk(id, 0); const named = [], said = S.mentions();
  for (const [to, list] of said) { const x = S.by.get(to); if (x?.d.type === 'person' && list.some(({ it }) => it.id === id || (it.kind === 'p' && it.up === id)) && take(x)) named.push(x); }
  for (const t of S.strings) if (t.d.a === id || t.d.b === id) { const x = S.by.get(t.d.a === id ? t.d.b : t.d.a); if (take(x)) named.push(x); } return { here, named };
}
/** The row above the board. Empty when nobody is there. */
export function folkRow(S, id, colorOf) {
  const { here, named } = folkOf(S, id), all = S.dm && S.edit; if (!here.length && !named.length) return '';
  const card = b => {
    const ref = all ? statOf(S, b) : '', c = ref && S.DB.bySlug[ref], f = c && foe(S.DB, { ref, n: 1 }), what = all && label(b.d.secret, 'Stats'), who = (all && label(b.d.secret, 'Who')) || b.d.text.replace(/[*_#]|\[\[|\]\]/g, '').split('\n')[0];
    return `<li style="--c:${colorOf(b.d)}">${c ? S.thumb(c.slug) : ''}<div><h4>${b.id === id ? esc(b.d.name) : `<a href="${S.href(b.id)}" data-wl="${b.id}">${esc(b.d.name)}</a>`}</h4>${who ? `<p>${esc(cut(who, 90))}</p>` : ''}${f ? `<p class="fk-n" title="${esc(what)}"><b>AC</b> ${f.ac} <b>HP</b> ${f.hp} <b>CR</b> ${esc(f.cr)} <button type="button" class="linklike" data-stat="${c.slug}">${esc(c.name)}</button></p>` : what ? `<p class="fk-n">${esc(cut(what, 80))}</p>` : ''}</div></li>`;
  }, row = (title, list) => (list.length ? `<section><h3>${title}</h3><ul>${list.map(card).join('')}</ul></section>` : ''), self = here[0]?.id === id;
  return row(self ? (here.length > 1 ? 'Stats, and who’s with them' : 'Stats') : 'People here', self && !all ? here.slice(1) : here) + row(here.length ? 'Also named here' : 'People named here', named.slice(0, 12));
}
