// How each game's players pick what they do: the ONE place to change that. A themed screen for another World Book gets its own entry here.
// cards: may players of this game swap the buttons for cards in packs (deck.mjs)? Everybody else always has buttons, and never sees a card, a pack or the choice.
// groups: the columns of buttons, in order: [the pack an action belongs to (packOf in deck.mjs), the name above it].
export const SCREENS = {
  dnd: { cards: true, groups: [['attack', 'Attacks'], ['spell', 'Spells'], ['class', 'Features'], ['item', 'Items'], ['basic', 'Basics']] },
  lancer: { cards: false, groups: [['attack', 'Attacks'], ['spell', 'Spells'], ['class', 'Systems'], ['item', 'Items'], ['basic', 'Basics']] },
  // Cyberpunk RED: plain buttons for now (the owner, 2026-12-31: working first, the look later)
  cyberpunkred: { cards: false, groups: [['attack', 'Attacks'], ['aimed', 'Aimed shots'], ['move', 'Special moves'], ['item', 'Reload'], ['class', 'Now'], ['basic', 'Basics']] },
};
const PLAIN = { cards: false, groups: [['attack', 'Attacks'], ['spell', 'Spells'], ['class', 'Features'], ['item', 'Items'], ['basic', 'Basics']] };
export const screenOf = game => (Object.hasOwn(SCREENS, game || '') ? SCREENS[game] : PLAIN);
