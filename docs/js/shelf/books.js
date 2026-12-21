// The books on the shelf, in order. This is the place that knows which worlds there are.
// A game that isn't made yet is just { dark: true }: a black book that says nothing. When it's made, give it an id, a name, its colours, a picture and its world.
const svg = s => `<svg viewBox="0 0 200 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;

export const BOOKS = [
  {
    id: 'dnd', name: 'Dungeons & Dragons', cover: '#8c1f1b', trim: '#f0b95a', back: 'Heroes, dungeons and dragons.',
    about: 'Heroes, dungeons and dragons: characters, creatures, spells, items, campaigns, fights and printable minis.',
    world: () => import('../../worlds/dnd/pages.js'),
    art: svg('<rect width="200" height="280" fill="#6e1514"/><circle cx="100" cy="112" r="92" fill="#a32a20"/><circle cx="100" cy="112" r="70" fill="#d9632f"/><path d="M0 212 40 158 66 188 104 132 146 190 170 164 200 204V280H0z" fill="#3d0d12"/><path d="M0 240 60 206 120 236 200 214V280H0z" fill="#25070c"/><path d="M100 48 154 79V141L100 172 46 141V79z" fill="#fbe3b0"/><path d="M100 48 154 79 100 88z" fill="#fff4d6"/><path d="M100 48 46 79 100 88z" fill="#f3cd85"/><path d="M100 88 138 144H62z" fill="#fff9ea"/><path d="M100 88 154 79 138 144z" fill="#e9b566"/><path d="M100 88 46 79 62 144z" fill="#f6d797"/><path d="M62 144H138L100 172z" fill="#cf8f45"/><path d="M154 79V141L138 144z" fill="#c07f3a"/><path d="M46 79V141L62 144z" fill="#dba85c"/><path d="M62 144 46 141 100 172z" fill="#b87433"/><path d="M138 144 154 141 100 172z" fill="#9d5d27"/><text x="100" y="135" text-anchor="middle" font-size="27" font-weight="700" fill="#6e1514" font-family="Almendra,serif">20</text>'),
  },
  { dark: true }, { dark: true }, { dark: true }, { dark: true },
];
/** The book a page belongs to. There's one for now; its pages have no name in front, because #/m/<slug> is on printed minis. */
export const bookOf = () => BOOKS[0];
