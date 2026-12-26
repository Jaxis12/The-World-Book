// The cover: a tile for every section.
import { signedIn } from '../characters/players.js';
import { hints } from '../characters/builder.js';
import { entries, everyone, families } from '../monsters/kinds.js';
import { BAR, PIXEL_MM, POLE, LAYERS } from '../../../js/minis/mini.js';
import { view, setTitle, $ } from '../../../js/shared/page.js';

let DB, thumb;
export function home(site) {
  ({ DB, thumb } = site);
  setTitle('');
  const me = signedIn(), tile = (to, name, line, wide) => `<a class="tile${wide ? ` ${wide === true ? 'wide' : wide}` : ''}" href="${to}"><strong>${name}</strong><span>${line}</span></a>`;
  const withArt = DB.list.filter(c => !c.own && DB.art[c.slug]).length, of = families(DB), countOf = test => entries(DB, everyone(DB).filter(test), of).reduce((n, e) => n + e.kinds.length, 0);
  view.innerHTML = `<section class="page cover">
    <h1 class="cover-title">The World Book</h1>
    <p class="lede">Every creature's stat block, and a two-sided pixel standee you can print for it.</p>
    <form class="search big" id="homeSearch"><input type="search" name="q" placeholder="Look up a monster, a rule, a condition…" aria-label="Look up" autofocus><button>Look up</button></form>
    <div class="tiles front">
      ${tile('#/monsters', 'Monsters', `${countOf(c => !c.npc)} creatures`)}
      ${tile('#/npcs', 'NPCs', `${countOf(c => c.npc)} people`)}
      ${tile('#/spells', 'Spells', 'by level, class and school')}
      ${tile('#/feats', 'Feats', 'what they give and need')}
      ${tile('#/players', 'Players', me ? 'every character, their sheets, and making new ones' : 'make a character, or sign in with your code', 'wide mid')}
      ${tile('#/items', 'Items', 'gear, weapons and magic items')}
      ${tile('#/mine/notes', 'Notes', me ? 'your own pages' : 'sign in to keep some')}
      ${me ? tile('#/story', 'Story', 'the map, boards and journal') + tile('#/mine', 'Bookmarks', 'what you saved for later') : ''}
      ${tile('#/look', 'Look up', 'rules, conditions, everything', !me)}
      ${tile('#/settings', 'Settings', 'themes, hints and mini sizes', !me)}
      ${tile('#/learn', 'Tutorial', 'learn to make a character, build a story, play the game, and find your way', 'hall')}
      ${me ? tile('#/library', 'The Grand Library', 'spells and feats as books, and a cellar full of treasure', 'hall') : ''}
      ${me ? tile('#/players/legends', 'Hall of Legends', 'the heroes who came before', 'hall') : ''}
    </div>
    <p class="note">${withArt} of ${DB.list.filter(c => !c.own).length} creatures have mini art so far.</p>
    <h2>How the minis print</h2>
    <div class="howto">
      <div class="layers-diagram" aria-hidden="true">${LAYERS.slice().reverse().map(L => `<div class="ly ly-${L.key}" style="--h:${(L.z1 - L.z0) * 14}px"><span>${L.name} ${L.z0}–${L.z1} mm</span></div>`).join('')}</div>
      <ul>
        <li>32 pixels = 1 inch, so every pixel is ${PIXEL_MM.toFixed(2)} mm on every mini.</li>
        <li>Each half prints face up: the outline colour first (2 mm, the whole silhouette plus the pole), then dark, mid and light at 1 mm each. Light stands highest, black detail sits lowest.</li>
        <li>Four filaments, three colour swaps, no overhangs. The front and back halves glue flat-to-flat into a 10 mm standee.</li>
        <li>The mini stands on a ${BAR} mm black bar as wide as the model. The ${POLE.w} × ${POLE.d} × ${POLE.h} mm pole hangs from its dead centre, so every mini's pole lines up.</li>
      </ul>
    </div>
  </section>`;
  $('#homeSearch').addEventListener('submit', e => {
    e.preventDefault();
    location.hash = `#/look?q=${encodeURIComponent(new FormData(e.target).get('q'))}`;
  });
}
