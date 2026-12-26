// The ship's home computer: the desktop icons on the front page (ap-os.css has the look). The pictures are drawn here, as pixel paths.
const ICON = {
  face: 'M8 2h8v2h2v6h-2v2h-2v2h4v2h2v6H4v-6h2v-2h4v-2H8v-2H6V4h2z', map: 'M2 4h6v2h8V4h6v16h-6v-2H8v2H2z', book: 'M2 4h9v2h2V4h9v16h-9v2h-2v-2H2z',
  dice: 'M3 3h18v18H3zM7 7v3h3V7zM14 14v3h3v-3zM14 7v3h3V7zM7 14v3h3v-3z', gun: 'M2 6h20v6h-8v2h-4v6H4v-8H2z', cart: 'M2 4h4v2h16v8H8v2h12v2H6V8H2zM7 19h3v3H7zM16 19h3v3h-3z',
  help: 'M6 2h12v2h2v8h-2v2h-4v3h-4v-5h4v-2h2V6H8v4H4V4h2zM10 19h4v3h-4z',
  rocket: 'M10 2h4v2h2v4h2v8h2v4h-4v-2H8v2H4v-4h2V8h2V4h2z', skull: 'M6 2h12v2h2v10h-2v2h-2v6h-2v-3h-1v3h-2v-3h-1v3H8v-6H6v-2H4V4h2zM7 8v4h3V8zM14 8v4h3V8z', flag: 'M4 2h2v2h14v10H6v8H4z', disk: 'M2 2h18v2h2v18H2zM7 4v6h9V4zM6 14v6h12v-6z',
};
export const DESK = [['Spacefarers', 'crew', 'face', '#ff5fa8'], ['Voyages', 'voyages', 'map', '#5ce1ff'], ['Rules', 'rules', 'book', '#ffd25a'], ['Roll tables', 'tables', 'dice', '#6dffb0'], ['Gear', 'gear', 'gun', '#ff9a3c'],
  ['Market', 'market', 'cart', '#ff5fa8'], ['Shipyard', 'shipyard', 'rocket', '#5ce1ff'], ['Enemies', 'enemies', 'skull', '#ff8080'], ['Factions', 'factions', 'flag', '#6dffb0'], ['Tokens', 'tokens', 'disk', '#c69bff'], ['Tutorial', 'learn', 'help', '#ffd25a']];
/** The desktop: one icon per section of the book, each a link to it. */
export const deskHtml = () => `<nav class="ap-desk" aria-label="Open a section">${DESK.map(([name, at, k, c]) => `<a href="#/ap/${at}" style="--i:${c}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${ICON[k]}"/></svg><span>${name}</span></a>`).join('')}</nav>`;
