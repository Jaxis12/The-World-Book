// Somebody's own characters from every World Book on one page: by genre, then the one used last on top.  #/characters
// Also for the DM, who plays too: only their own here, the players' are in each book. Every game keeps its characters the same way (cloud.items(): data.game, data.character), so a new
// game shows up by itself. Its line in books.js says where its list is (sheets), where a sheet opens (sheet, or else sheets/<id>) and what to say about one (says).
import { esc } from '../shared/text.js';
import { book } from '../shared/saved.js';
import { cloud } from '../shared/cloud.js';
import { BOOKS } from './books.js';
import { listing, mark, ago } from './campaigns.js';

const word = v => { const s = String(v || '').replace(/-/g, ' ').trim(); return s && s[0].toUpperCase() + s.slice(1); };
/** How it ended for one of another game's, if it did. */
const ended = ch => (ch.state === 'dead' || ch.state?.dead ? 'Dead' : ch.state === 'retired' ? 'Retired' : '');
/** One game's, out of everything saved online: only those of `me`. */
export const ownOf = (items, game, me) => items.filter(it => it.data?.game === game && it.data.character && (it.owner ?? me) === me).map(it => ({ ch: it.data.character, last: it.changed || 0, end: ended(it.data.character) }));
/** The name of the campaign a character plays in. all: that game's campaigns. One that changed hands has its old ids in `past`. */
export function campOf(ch, all, items = []) {
  const at = ch.camp || ch.voyage || ch.case; if (!at) return ''; const now = items.find(i => Array.isArray(i.d?.past) && i.d.past.includes(at))?.id; return all.find(c => (c.id || 'main') === at || (now && c.id === now))?.name || '';
}

export function charactersPage() {
  listing({ title: 'Your characters', at: '#/characters', foot: 'Make a character, or see all of a book’s', own: b => b.sheets, thing: () => 'characters', none: 'You have no characters yet. Pick a World Book below to make one.',
    start: again => cloud.fresh(3000).then(diff => diff && again()).catch(() => {}),
    look: async (b, w) => {
      const l = w.characters ? await w.characters() : ownOf(cloud.items(), b.id, cloud.who()?.me.id ?? 0), all = l.length ? await w.campaigns().catch(() => []) : [], items = book.all('a');
      return l.map(({ ch, last, end }) => ({ id: ch.id, name: ch.name || 'No name yet', says: b.says(ch).map(word).filter(Boolean).join(', '), camp: campOf(ch, all, items), last, end, over: !!end }));
    },
    row: c => { const b = BOOKS[c.book]; return `<a href="${b.sheet || `${b.sheets}/`}${esc(c.id)}" ${mark(c)}><b>${esc(c.name)}</b><span>${esc(b.name)}${c.end ? ` · ${c.end}` : ''}</span>${c.says ? `<span>${esc(c.says)}</span>` : ''}${c.camp ? `<span>Plays in ${esc(c.camp)}</span>` : ''}<time>${ago(c.last)}</time></a>`; } });
}
