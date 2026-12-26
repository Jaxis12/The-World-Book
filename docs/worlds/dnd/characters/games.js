// More than one game shares the sign-in, the packs and the characters' backup. This keeps D&D's builder to D&D's own, and gives the others back as they were.
/** A pack for D&D. D&D's packs mostly don't say which game they are, because D&D was here first; every other game's say it, in the pack and in its id. */
export const ours = (pack, id = '') => (!pack?.game || pack.game === 'dnd') && !/^game-/.test(id);
/** What to save online again for one character out of a backup, or null if it can't be read. Only D&D's go through D&D's tidy(). */
export function fromBackup(c, tidy) {
  const ch = c?.character; if (!ch || typeof ch !== 'object' || typeof ch.id !== 'string' || !/^[a-z0-9]{1,12}$/.test(ch.id)) return null;
  const { player, ...data } = c; if (c.game && c.game !== 'dnd') return data;
  return { character: tidy(ch, ch.id), ...(c.pack ? { pack: c.pack } : {}) };
}
/** Characters that couldn't be sent, sorted: D&D's own, and other games' (which D&D's list can't show). */
export const sorted = list => ({ dnd: list.filter(d => !d.game || d.game === 'dnd'), others: list.filter(d => d.game && d.game !== 'dnd') });
