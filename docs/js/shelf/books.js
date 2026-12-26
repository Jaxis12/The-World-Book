// The books on the shelf, in order. This is the place that knows which worlds there are.
// A game that isn't made yet is just { dark: true }: a black book that says nothing. When it's made, give it an id, a name, its colours, a picture and its world.
const svg = s => `<svg viewBox="0 0 200 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;

export const BOOKS = [
  {
    id: 'dnd', name: 'Dungeons & Dragons', genre: 'Fantasy', manage: '#/story/campaigns', sheets: '#/players', sheet: '#/players/c/', says: c => [`Level ${c.level || 1}`, c.cls], cover: '#8c1f1b', trim: '#f0b95a', back: 'Heroes, dungeons and dragons.',
    about: 'Heroes, dungeons and dragons: characters, creatures, spells, items, campaigns, fights and printable minis.',
    world: () => import('../../worlds/dnd/pages.js'),
    art: svg('<rect width="200" height="280" fill="#6e1514"/><circle cx="100" cy="112" r="92" fill="#a32a20"/><circle cx="100" cy="112" r="70" fill="#d9632f"/><path d="M0 212 40 158 66 188 104 132 146 190 170 164 200 204V280H0z" fill="#3d0d12"/><path d="M0 240 60 206 120 236 200 214V280H0z" fill="#25070c"/><path d="M100 48 154 79V141L100 172 46 141V79z" fill="#fbe3b0"/><path d="M100 48 154 79 100 88z" fill="#fff4d6"/><path d="M100 48 46 79 100 88z" fill="#f3cd85"/><path d="M100 88 138 144H62z" fill="#fff9ea"/><path d="M100 88 154 79 138 144z" fill="#e9b566"/><path d="M100 88 46 79 62 144z" fill="#f6d797"/><path d="M62 144H138L100 172z" fill="#cf8f45"/><path d="M154 79V141L138 144z" fill="#c07f3a"/><path d="M46 79V141L62 144z" fill="#dba85c"/><path d="M62 144 46 141 100 172z" fill="#b87433"/><path d="M138 144 154 141 100 172z" fill="#9d5d27"/><text x="100" y="135" text-anchor="middle" font-size="27" font-weight="700" fill="#6e1514" font-family="Almendra,serif">20</text>'),
  },
  {
    id: 'astroprisma', name: 'Astroprisma', genre: 'Sci-fi', sheets: '#/ap/crew', says: c => [c.origin, c.role], cover: '#1d1240', trim: '#ff4f9a', back: 'Spacefarers, star maps and old tech.', at: 'ap', enter: '#/ap', story: '#/ap/voyages', locked: true,
    about: 'A star system to map, hex by hex: Spacefarers and their ships, voyages with or without a game master, fights in space and aboard, factions to side with. Only for players the DM has opened it for.',
    world: () => import('../../worlds/astroprisma/pages.js'),
    // its cover picture is bought art, so it only shows to those who may open the book (from its private packs); others see `art`
    coverPic: () => import('../../worlds/astroprisma/art.js').then(m => m.coverPic()),
    art: svg('<rect width="200" height="280" fill="#120a2e"/><circle cx="100" cy="118" r="88" fill="#2a1660"/><circle cx="100" cy="118" r="62" fill="#ff4f9a" opacity=".18"/><g fill="none" stroke="#ff4f9a" stroke-width="2"><path d="M100 64l46 26.5v53L100 170l-46-26.5v-53z"/><path d="M100 90l23 13.3v26.4L100 143l-23-13.3v-26.4z" stroke="#5ee0ff"/></g><circle cx="100" cy="117" r="9" fill="#ffd166"/><g fill="#fff"><circle cx="30" cy="40" r="1.6"/><circle cx="170" cy="58" r="1.2"/><circle cx="152" cy="22" r="1.8"/><circle cx="44" cy="214" r="1.3"/><circle cx="176" cy="230" r="1.6"/><circle cx="20" cy="150" r="1"/></g><path d="M0 248h200v32H0z" fill="#ff4f9a"/><text x="100" y="270" text-anchor="middle" font-size="19" font-weight="800" letter-spacing="3" fill="#120a2e" font-family="monospace">ASTROPRISMA</text>'),
  },
  {
    id: 'teensinspace', name: 'Teens in Space', genre: 'Sci-fi', sheets: '#/ts/crew', says: c => [c.species, c.trope], cover: '#14204d', trim: '#ffa24d', back: 'A mostly working ship and a mostly trustworthy crew.', at: 'ts', enter: '#/ts', story: '#/ts/games', locked: true,
    about: 'Young, far from home and in charge of a spaceship: characters made step by step, a ship the crew builds together, exploding dice, and campaigns with a storyboard. Only for players the DM has opened it for.',
    world: () => import('../../worlds/teensinspace/pages.js'),
    coverPic: () => import('../../worlds/teensinspace/data.js').then(m => m.coverPic()),
    art: svg('<rect width="200" height="280" fill="#0e1738"/><g fill="#fff"><circle cx="26" cy="34" r="1.5"/><circle cx="168" cy="26" r="1.8"/><circle cx="184" cy="120" r="1.2"/><circle cx="16" cy="140" r="1.4"/><circle cx="60" cy="18" r="1"/><circle cx="130" cy="44" r="1.2"/></g><circle cx="152" cy="82" r="30" fill="#58e0d0"/><ellipse cx="152" cy="82" rx="48" ry="9" fill="none" stroke="#ffa24d" stroke-width="4" transform="rotate(-18 152 82)"/><path d="M40 196 118 118 146 112 140 140 62 218z" fill="#f2f4ff"/><path d="M118 118 146 112 140 140z" fill="#ffa24d"/><circle cx="108" cy="150" r="11" fill="#26326a"/><circle cx="108" cy="150" r="7" fill="#58e0d0"/><path d="M74 162 46 160 40 196zM96 184 98 212 62 218z" fill="#d8622f"/><path d="M40 196 62 218 26 232z" fill="#ffd166"/><path d="M0 244h200v36H0z" fill="#ffa24d"/><text x="100" y="268" text-anchor="middle" font-size="17" font-weight="800" letter-spacing="1" fill="#0e1738" font-family="sans-serif">TEENS IN SPACE</text>'),
  },
  {
    id: 'cthulhu', name: 'Call of Cthulhu', genre: 'Horror', sheets: '#/coc/investigators', says: c => [c.job], cover: '#12352c', trim: '#d9b160', back: 'Ordinary people and things that should have stayed hidden.', at: 'coc', enter: '#/coc', story: '#/coc/campaigns', locked: true,
    about: 'Mystery and horror in the 1920s: investigators with their sanity at stake, clues that lead from place to place, handouts to pass around, and campaigns a Keeper runs. Only for players the DM has opened it for.',
    world: () => import('../../worlds/cthulhu/pages.js'),
    coverPic: () => import('../../worlds/cthulhu/data.js').then(m => m.coverPic()),
    art: svg('<rect width="200" height="280" fill="#0b211b"/><circle cx="138" cy="66" r="40" fill="#e8d9a0"/><circle cx="126" cy="58" r="7" fill="#cdbb7c"/><circle cx="148" cy="80" r="10" fill="#cdbb7c"/><path d="M0 150 28 128 28 104 40 92 52 104 52 132 78 118 78 88 88 74 98 88 98 128 200 146V280H0z" fill="#071512"/><g fill="#d9b160"><path d="M36 110h8v10h-8zM84 96h8v12h-8z"/></g><path d="M0 196q25-14 50 0t50 0 50 0 50 0V280H0z" fill="#17483c"/><g fill="none" stroke="#2f8a6c" stroke-linecap="round"><path d="M62 244C40 196 84 186 66 150c-6-12-22-6-18 6" stroke-width="11"/><path d="M112 246c-8-54 34-62 18-104-6-14-24-8-20 6" stroke-width="13"/><path d="M160 244c10-34-10-46 6-72 8-12 22-4 16 8" stroke-width="9"/></g><path d="M0 226q25-12 50 0t50 0 50 0 50 0V280H0z" fill="#0f3329"/><path d="M0 244h200v36H0z" fill="#d9b160"/><text x="100" y="268" text-anchor="middle" font-size="16" font-weight="800" letter-spacing="1" fill="#0b211b" font-family="Georgia, serif">CALL OF CTHULHU</text>'),
  },
  {
    id: 'cyberpunkred', name: 'Cyberpunk RED', genre: 'Cyberpunk', sheets: '#/cpr/crew', says: c => [c.handle && c.handle !== c.name ? c.handle : '', c.role], cover: '#1d0f33', trim: '#ff2d78', back: 'Loud streets, bad weather and worse employers.', at: 'cpr', enter: '#/cpr', story: '#/cpr/campaigns', locked: true,
    about: 'Life on the edge in a neon city that never dries: characters with chrome and what it costs them, a city map full of fixers and jobs, netruns floor by floor, markets and fights. Only for players the DM has opened it for.',
    world: () => import('../../worlds/cyberpunkred/pages.js'),
    coverPic: () => import('../../worlds/cyberpunkred/data.js').then(m => m.coverPic()),
    art: svg('<rect width="200" height="280" fill="#0b0714"/><path d="M0 0h200v190H0z" fill="#2a1140"/><circle cx="142" cy="74" r="46" fill="#8c1f55"/><path d="M0 190V92h26V70h30v44h18V56l10-10h24v66h20V84h30v34h16V98h26v92z" fill="#150c2a"/><g fill="#ffc98a"><path d="M10 104h5v6h-5zM34 82h5v6h-5zM44 96h5v6h-5zM88 66h5v6h-5zM98 84h5v6h-5zM134 96h5v6h-5zM182 110h5v6h-5z"/></g><path d="M0 190h200v90H0z" fill="#0a0613"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M52 176v-52a48 48 0 0 1 96 0v52" stroke="#ff2d78" stroke-width="11" opacity=".28"/><path d="M52 176v-52a48 48 0 0 1 96 0v52" stroke="#ff2d78" stroke-width="4"/><path d="M66 176v-24h68v24" stroke="#22e0d8" stroke-width="10" opacity=".28"/><path d="M66 176v-24h68v24M84 152v-14h32v14" stroke="#22e0d8" stroke-width="3.5"/></g><g opacity=".45"><path d="M50 196h4v62h-4zM146 196h4v48h-4z" fill="#ff2d78"/><path d="M65 196h3v36h-3zM132 196h3v44h-3z" fill="#22e0d8"/><path d="M70 206h60v3H70zM78 222h44v2H78z" fill="#ff9d2e"/></g><g stroke="#cbb8ff" stroke-width="1.2" opacity=".5"><path d="M24 20l-4 30M70 8l-4 26M118 22l-5 36M172 12l-4 28M186 130l-4 30M16 142l-4 28M96 196l-3 22M160 206l-4 26M40 226l-4 26M110 244l-3 20"/></g>'),
  },
];
/** The book a page belongs to. D&D's pages have no name in front, because #/m/<slug> is on printed minis; another book's start with its own (#/ap/...). */
export const bookOf = (parts = []) => BOOKS.find(b => b.at && b.at === parts[0]) || BOOKS[0];
/** Pages that belong to the shelf and to no book: the shelf itself, every campaign together (campaigns.js) and somebody's own characters (characters.js). */
export const onShelf = (parts = []) => !parts.length || ['campaigns', 'characters'].includes(parts[0]);
/** What a game calls its campaigns. */
export const wordOf = b => (b.id === 'astroprisma' ? 'voyages' : 'campaigns');
/** Whether whoever is signed in may open a book: the DM opens each one for each player. who: cloud.who(). */
export const mayOpen = (b, who) => !b.locked || (!!who && !who.off && (who.me.role === 'dm' || (who.me.games || []).includes(b.id)));
