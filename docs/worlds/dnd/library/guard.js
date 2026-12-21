// Whoever is behind the Dungeon Master's door. Players see the door like any other, but knocking only gets them told off. Nothing about what's inside is here.
import { furniture } from './furniture.js';

/** What the guard shouts. The first two are the owner's own; add as many as you like. */
export const LINES = [
  'Oi… go away!',
  'I’m not lettin’ you in, you ain’t de boss!',
  'Boss said no. Boss always says no.',
  'Nuffin’ to see in ’ere. Definitely no treasure.',
  'What’s de password? …Wrong!',
  'Quit knockin’, I was nappin’!',
  'You again? Shove off!',
  'I got two eyes and dey’re bof on you.',
  'No heroes. Says so on de sign. Dere’s no sign? Well, dere should be.',
  'You can ’ave a peek when you’re de boss. Which is never.',
  'Roll for persuasion. Ha! Still no.',
  'Come back wiv snacks and… no. Still no. But bring de snacks.',
];

export const door = () => `<button type="button" class="gl-piece gl-guard" data-at="locked">${furniture('locked')}<i></i><strong>The Dungeon Master’s door</strong><small>Locked. Something is looking at you.</small><span class="gl-says" role="status"></span></button>`;

/** Makes the door answer. Every line comes round once, in any order, before one is heard again. Gives back knock(). */
export function guard(el) {
  const says = el.querySelector('.gl-says'); let left = [], last = '', t = 0;
  const knock = () => {
    if (!left.length) left = LINES.filter(l => l !== last);
    [last] = left.splice(Math.floor(Math.random() * left.length), 1); says.textContent = last;
    el.classList.remove('gl-cross'); void el.offsetWidth; el.classList.add('gl-cross');      // starts the shake again when they keep knocking
    clearTimeout(t); t = setTimeout(() => { says.textContent = ''; el.classList.remove('gl-cross'); }, 2600 + last.length * 45);
  };
  el.addEventListener('click', knock); return knock;
}
