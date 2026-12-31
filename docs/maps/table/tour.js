// "How this works": a short walk along the screen, for whoever runs the game and for players. It only points and explains; nothing on the table changes.
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), SEEN = 'worldbook.tabletour.v1';
// [what it points at, which tab of the panel, title, text]. A step whose thing isn't on the screen now shows in the middle.
const DM = g => [
  ['#shelf', '', 'Pick a map', 'Boards holds your maps. Pick one and set it up in peace: players see it only when you open it to them, and then they’re asked to join.'],
  ['#map', '', 'The map', 'Drag figures to move them. In a fight the blue area is how far they can go; hold Ctrl to go past it. Drag the ground to look around, and scroll to zoom. Click a door to open it.'],
  ['[data-pane=all]', 'all', 'Everybody', 'The party and all monsters, with their health. Click a name to go there. Monsters you add start hidden, in red. Press Show when the party should see them.'],
  ['[data-pane=pick]', 'pick', 'Chosen', 'Click a figure to change its health, give it a condition, or let an absent player’s character sit out. Click a room to see its traps and change its light.'],
  ['[data-pane=fog]', 'fog', 'Fog & light', 'Fog clears by itself as the party walks. Here you can wipe it away by hand, make a place dark, and check what players see.'],
  ['[data-pane=map]', 'map', 'Map', 'Doors, and special areas such as fire, mud or a trap. Draw one whenever you need it, also in the middle of a fight.'],
  ['#turns', '', 'Running a fight', 'Show the monsters, then press Start a fight. Everybody rolls initiative, and this bar shows whose turn it is. You can end or skip a turn, and Undo takes back the last thing that happened.'],
  ['#hud', '', 'A monster’s turn', 'Click a monster and its attacks appear down here. Pick one, then click its target. Shift-click several monsters to let them act together.' + (g === 'cyberpunkred' ? ' At 0 HP they keep fighting, badly, and roll their own death saves. In the dice box you can take 1 to 4 off a roll for darkness or smoke.' : '')],
  ['#wins', '', 'The World Book, on top', 'Opens the World Book in a window over the table. Drag it where you like, pull its corner to resize it, and put it away with –. It comes back just as you left it.'],
  ['#logs', '', 'The game log', 'Everything that happens is written here. Purple lines are only for you, such as a monster’s rolls.'],
];
const PLAYER = g => [
  ['#map', '', 'The map', 'Drag your figure to move it: the blue area is how far you can go. Drag the ground to look around, and scroll to zoom. Click a door beside you to open it.'],
  ['#view', '', 'Your own view', 'Look at the map flat or in 3D. Focus brings you back to your character, and Easier to see makes the grid and figures stand out. It only changes your screen.'],
  ['#turns', '', 'Whose turn it is', 'In a fight everybody stands here in order. At the right you choose: roll your own dice and type in the result, or let the table roll.'],
  ['#hud', '', 'What you can do', `Your health and what’s left of your turn, with your actions under it.${g === 'dnd' ? ' Prefer cards? Tick Cards, open a pack, and drag a card onto the map.' : ''}${g === 'cyberpunkred' ? ' While you aim, every target shows how far it is and the number to beat. LUCK goes in before you roll.' : ''}`],
  ['#hud', '', 'Plan, then confirm', 'Move and pick actions whenever you like, also before your turn: it’s only a plan, shown as a ghost. When it’s your turn, press Confirm and it happens.'],
  ['[data-pane=pick]', 'pick', 'You', 'Your conditions and numbers. Adjust them here if something changes outside the fight.' + (g === 'cyberpunkred' ? ' If you’re quick enough to dodge bullets, you’re asked each time. Switch the question off and the table picks whatever is likelier.' : '')],
  ['#wins', '', 'Your sheet and notes', 'Open them in a window over the table. Drag it where you like, pull its corner to resize it, and put it away with –.'],
  ['#logs', '', 'The game log', 'What everybody did and rolled. Write to the table at the bottom.'],
];
/** Marks the Help button until somebody has used it once. */
export function offer(b) { try { if (!localStorage.getItem(SEEN)) { b.classList.add('new'); b.textContent = 'New here? Take the tour'; } } catch { /* then it's just the button */ } }
let end = null;
export function tour(boss, { game, tab }) {
  end?.(); const l = (boss ? DM : PLAYER)(game), was = document.activeElement, help = document.getElementById('help'), hole = document.createElement('div'), card = document.createElement('div'); let i = 0; hole.className = 'tourhole'; card.className = 'tourcard'; card.setAttribute('role', 'dialog'); document.body.append(hole, card);
  help.classList.remove('new'); help.textContent = 'How this works'; try { localStorage.setItem(SEEN, '1'); } catch { /* asked again next time */ }
  const place = () => { const e = document.querySelector(l[i][0]), r = e?.getBoundingClientRect(), there = r && r.width > 4 && r.height > 4, c = card.getBoundingClientRect(), W = innerWidth, H = innerHeight, k = 6; if (!there) { Object.assign(hole.style, { left: `${W / 2}px`, top: `${H / 2}px`, width: '0px', height: '0px' }); card.style.left = `${(W - c.width) / 2}px`; card.style.top = `${(H - c.height) / 2}px`; return; }
    Object.assign(hole.style, { left: `${r.left + k}px`, top: `${r.top + k}px`, width: `${r.width - 2 * k}px`, height: `${r.height - 2 * k}px` }); const big = r.width > W * .5 && r.height > H * .4, x = big ? r.left + (r.width - c.width) / 2 : r.right + 14 + c.width < W ? r.right + 14 : r.left - 14 - c.width > 0 ? r.left - 14 - c.width : r.left + 20, y = big ? r.top + (r.height - c.height) / 2 : r.width > W * .5 ? (r.top > H / 2 ? r.top - c.height - 14 : r.bottom + 14) : r.top + 10; card.style.left = `${Math.max(10, Math.min(W - c.width - 10, x))}px`; card.style.top = `${Math.max(10, Math.min(H - c.height - 10, y))}px`; };
  const show = () => { const [, t, h, w] = l[i]; if (t) tab(t); card.setAttribute('aria-label', h); card.innerHTML = `<h2>${esc(h)}</h2><p>${esc(w)}</p><div><small>${i + 1} of ${l.length}</small>${i ? '<button data-to="-1">Back</button>' : '<button data-to="x">Skip</button>'}<button class="go" data-to="1">${i === l.length - 1 ? 'Done' : 'Next'}</button></div>`; place(); card.querySelector('.go').focus(); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); end(); } if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(e.key === 'ArrowRight' ? 1 : -1); } }, go = d => { if (i + d >= l.length) return end(); i = Math.max(0, i + d); return show(); };
  end = () => { hole.remove(); card.remove(); removeEventListener('keydown', key, true); removeEventListener('resize', place); end = null; was?.focus?.({ preventScroll: true }); };
  card.addEventListener('click', e => { const d = e.target.closest('button')?.dataset.to; if (d === 'x') end(); else if (d) go(Number(d)); }); addEventListener('keydown', key, true); addEventListener('resize', place); show();
}
