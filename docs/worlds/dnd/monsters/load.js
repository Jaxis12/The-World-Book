// Reads the creatures, their minis and the themes.
import { data } from '../../../js/shared/world.js';
import * as T from '../../../js/minis/themes.js';
import { lend } from './bodies.js';

export async function load() {
  const [cr, art, desc, doubles] = await Promise.all([
    data('creatures'),
    data('art'),
    data('descriptions').catch(() => ({})),
    data('doubles').catch(() => ({})),
    T.loadThemes(),
  ]);
  // Some creatures are in both versions of the rules under two names. Only the newer one is listed; the older page still opens.
  const bySlug = Object.fromEntries(cr.creatures.map(c => [c.slug, c])), was = {};
  for (const [old, now] of Object.entries(doubles)) if (bySlug[old] && bySlug[now]) { (was[now] ||= []).push(bySlug[old].name); if (art[old]) art[now] ||= art[old]; }
  const list = cr.creatures.filter(c => !bySlug[doubles[c.slug]]);
  for (const a of Object.values(art)) if (a.same) { a.same = a.same.filter(s => !doubles[s]); if (!a.same.length) delete a.same; }
  const DB = { list, bySlug, art, desc, doubles, was }; lend(DB); return DB;
}
