// A made-up campaign to click around in, drawn and written for this site. It lives in memory only: nothing is saved or sent.
import { Book } from '../shared/saved.js';

export const PLAYERS = [{ id: 901, name: 'Player 1' }, { id: 902, name: 'Player 2' }];

// The town map, drawn as a picture so it behaves like one you'd upload.
const house = (x, y, w, h, t = 0, c = '#b98a62') => `<g transform="translate(${x} ${y}) rotate(${t})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${c}" stroke="#5b3b22" stroke-width="3"/><path d="M${-w / 2} 0H${w / 2}" stroke="#5b3b22" stroke-width="2"/></g>`;
const tree = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#8aa56a" stroke="#51683a" stroke-width="3"/>`;
const TOWN = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="840" viewBox="0 0 1200 840"><rect width="1200" height="840" fill="#ecdcb4"/>
  <path d="M-20 560C180 500 300 640 470 590s210-190 400-190 220 90 360 40v130c-130 40-230-40-370-40s-230 150-390 200-310-80-490-20z" fill="#a9c6cf" stroke="#5d8391" stroke-width="4"/>
  <path d="M560 860C560 700 590 620 590 500S540 300 560 160 600 40 600-20" fill="none" stroke="#cdb17a" stroke-width="34"/><path d="M-20 330C180 300 380 340 560 320s420-120 660-90" fill="none" stroke="#cdb17a" stroke-width="26"/>
  <path d="M552 470h76v150h-76z" fill="#9c7a52" stroke="#5b3b22" stroke-width="4"/><path d="M552 500h76M552 530h76M552 560h76M552 590h76" stroke="#5b3b22" stroke-width="2"/>
  ${house(430, 250, 120, 84, -4, '#c99255')}${house(300, 250, 74, 56, 6)}${house(210, 400, 70, 58, -8)}${house(330, 410, 84, 60, 3)}${house(440, 410, 60, 60, 0)}${house(690, 200, 92, 66, 8)}${house(820, 170, 70, 54, 4)}${house(700, 330, 130, 80, -10, '#a9744a')}${house(680, 60, 70, 50, 0)}${house(470, 90, 76, 56, 5)}${house(340, 110, 64, 50, -6)}${house(970, 130, 74, 56, -5)}${house(690, 720, 80, 60, 6)}${house(430, 750, 74, 56, -5)}
  ${house(930, 640, 110, 92, 12, '#8f8577')}<g transform="translate(930 640)" stroke="#4d4438" stroke-width="7"><path d="M-82-60 82 60M-60 82 60-82"/></g>
  ${[[90, 120, 34], [150, 90, 26], [120, 180, 30], [1090, 700, 36], [1130, 640, 28], [1060, 760, 26], [80, 740, 34], [150, 780, 26], [1120, 330, 30], [240, 760, 24], [1050, 60, 26]].map(t => tree(...t)).join('')}
  <g transform="translate(1100 110)" fill="none" stroke="#5b3b22" stroke-width="4"><circle r="46"/><path d="M0-62 12 0 0 62-12 0z" fill="#c9a77a"/></g><path d="M22 22h1156v796H22z" fill="none" stroke="#5b3b22" stroke-width="6"/><path d="M34 34h1132v772H34z" fill="none" stroke="#5b3b22" stroke-width="2"/></svg>`;

export async function exampleBook() {
  const B = new Book(0), list = [], p1 = PLAYERS[0].id, p2 = PLAYERS[1].id, map = await B.addPicture(new Blob([TOWN], { type: 'image/svg+xml' }));
  const b = (id, up, type, name, x, y, r, see, text, secret = '', more = {}) => list.push({ id, kind: 'b', up, see, d: { type, name, x, y, r, text, secret, ...more } });
  const p = (id, up, t, see, d) => list.push({ id, kind: 'p', up, see, d: { t, ...d } }), s = (a, c, label, see = 'all', up = '', color = '') => list.push({ id: `tie${list.length}`, kind: 's', up, see, d: { a, b: c, label, color } });
  b('town', '', 'place', 'Hollowmere', -0.45, 0.02, 0.36, 'all', 'A river town of mills and lanterns. Everyone knows everyone.\n\nMost visitors sleep at The Gilded Newt. Nobody goes near the old mill.', 'The mayor is paying the Lantern Order to look away.', { tags: ['chapter 1'], face: '' });
  b('inn', 'town', 'place', 'The Gilded Newt', -0.36, 0.02, 0.36, 'all', 'The only inn in town. Warm fire, thin soup. Marta Quill runs it.', '', { tags: ['safe'] });
  b('marta', 'inn', 'person', 'Marta Quill', -0.3, 0.1, 0.34, 'all', 'The innkeeper. Remembers every face.', 'Keeps a ledger of who met whom. Wants out of the Lantern Order.', { aka: 'Marta, the innkeeper', tags: ['friendly'] });
  b('ledger', 'marta', 'item', 'The locked ledger', 0, 0.12, 0.42, 'none', 'A heavy book with a brass lock.', 'Page 12 names the mayor.', { color: 'purple', tags: ['clue'] });
  b('pagetwelve', 'ledger', 'lore', 'Page 12', 0, 0.15, 0.42, 'none', '', 'Bubbles go as deep as you like. This one is five deep.');
  b('cellar', 'inn', 'place', 'The cellar', 0.42, 0.1, 0.32, 'none', 'Cold, dry, and bigger than it should be.', 'A tunnel behind the barrels leads to the old mill.', { color: 'purple' });
  b('mill', 'town', 'place', 'The old mill', 0.4, 0.28, 0.27, 'all', 'Shut for years. Lights at night, they say.', 'The mill rats answer to Ashkaar.', { tags: ['danger', 'chapter 1'], read: 'The wheel turns, though the stream is low. Someone has nailed the door shut, and the nail heads are on the inside. Behind the boards, small feet run, and stop when you do.', fights: [{ name: 'The mill rats', note: 'They go for lamps first. Half of them run when the big one falls.', foes: [{ ref: 'giant-rat', n: 8 }, { ref: 'giant-rat', name: 'The Miller', n: 1, hp: 21, cr: '1' }] }], loot: [{ name: 'Lamp oil', kind: 'gear', n: 6, how: 'Barrels under the stairs, marked with a lantern' }] });
  b('rats', 'mill', 'group', 'The mill rats', 0, 0.1, 0.4, 'none', '', 'Nine of them, and far too clever.', { tags: ['danger'] });
  b('bren', 'town', 'person', 'Captain Bren', 0.3, -0.38, 0.22, 'all', 'Runs the town guard. Tired, fair, bad at cards. An old friend of Marta Quill.', '', { aka: 'Bren', tags: ['friendly'] });
  b('order', '', 'group', 'The Lantern Order', 0.42, -0.42, 0.2, 'all', 'They light the street lamps of Hollowmere and ask for nothing.', 'They’re keeping something asleep under Cinder Peak.', { color: 'orange' });
  b('peak', '', 'place', 'Cinder Peak', 0.45, 0.4, 0.32, 'none', 'A black mountain that smokes in winter.', 'Nobody has asked about the mountain yet.', { color: 'purple', tags: ['chapter 2'] });
  b('wyrm', 'peak', 'person', 'Ashkaar', 0.28, 0.02, 0.36, 'none', 'The red dragon under the mountain.', 'Wakes at the end of the long eclipse.', { tags: ['danger'] });
  b('fernwick', 'peak', 'place', 'Fernwick', -0.4, 0.15, 0.34, [p1], 'Your home village. Goats, steep steps, and your aunt’s bakery.', 'On the dragon’s side of the mountain. Only Player 1 can see this one.', { tags: ['home'] });
  b('eclipse', '', 'event', 'The long eclipse', 0.02, -0.52, 0.16, 'all', 'Three days without sun, nine weeks from now.', '', { when: 'Week 9' });
  s('town', 'order', 'lights the lamps'); s('marta', 'order', 'spies for', 'none', '', 'purple'); s('bren', 'marta', 'old friends'); s('order', 'eclipse', 'fears'); s('eclipse', 'wyrm', 'wakes', 'none'); s('cellar', 'mill', 'secret tunnel', 'none', '', 'purple');

  p('fnlast', '', 'note', 'all', { title: 'Last time', text: 'The party followed the lights to the old mill and found the door nailed shut **from the inside**. Captain Bren told them to leave it alone.', x: 0, y: 0, w: 270, color: 'yellow', when: 'Session 4' });
  p('fnrules', '', 'note', 'all', { title: 'House rules', text: '- Potions are a Bonus Action\n- A natural 20 on a death save: you get up and say one cool line', x: 310, y: 10, color: 'blue' });
  p('fnplan', '', 'note', 'none', { title: 'Next session', text: '- Marta asks for help with the locked ledger\n- The mill rats steal something small\n- If they climb Cinder Peak: the goats are gone', x: 20, y: 250, w: 270, color: 'pink', when: 'Session 5', tags: ['plan'] });
  p('fnmusic', '', 'music', 'none', { title: 'Put your own table music here', url: 'https://example.com/tavern-music', x: 330, y: 250 });

  p('tnmap', 'town', 'picture', 'all', { title: 'Hollowmere', pic: map, pw: 1200, ph: 840, x: 0, y: 0, w: 460, marks: [{ x: 0.36, y: 0.3, to: 'inn', label: '' }, { x: 0.775, y: 0.76, to: 'mill', label: '' }, { x: 0.585, y: 0.39, to: '', label: 'Guard house' }, { x: 0.28, y: 0.48, to: 'cellar', label: 'Tunnel', hid: true }] });
  p('tnrumour', 'town', 'note', 'all', { title: 'Heard at the market', text: 'Two mill workers left town the week the lights began. Ask Marta Quill, she remembers every face.', x: 500, y: 20, tags: ['clue'], when: 'Session 3' });
  p('tntodo', 'town', 'list', 'all', { title: 'Things to do in town', items: [{ t: 'Meet Captain Bren', done: true }, { t: 'Find out who buys the lamp oil', done: false }, { t: 'Look at the old mill by day', done: false }], x: 505, y: 235, color: 'green' });
  p('tnguard', 'town', 'creature', 'none', { ref: 'guard-captain', text: 'Use this for Captain Bren if it comes to a fight.', x: 780, y: 30 });
  p('tnsecret', 'town', 'note', 'none', { title: 'The mayor', text: 'Pays the Lantern Order every full moon. The proof is on Page 12 of the locked ledger.', x: 785, y: 310, color: 'purple', tags: ['clue', 'secret'] });
  p('tncard', 'town', 'bubble', 'all', { to: 'order', x: 30, y: 460 });
  s('tnrumour', 'tntodo', '', 'all', 'town'); s('tnguard', 'tnsecret', 'takes the mayor’s money', 'none', 'town', 'red');

  p('mlrat', 'mill', 'creature', 'none', { ref: 'giant-rat', x: 0, y: 0, text: 'Nine of them.' }); p('mlnote', 'mill', 'note', 'all', { text: 'The wheel still turns, but nobody has ground flour here in years.', x: 290, y: 10 }); p('mllight', 'mill', 'spell', 'none', { ref: 'dancing-lights', title: 'Dancing Lights', x: 290, y: 190, text: 'What the lights really are.' });
  p('wyblock', 'wyrm', 'creature', 'none', { ref: 'adult-red-dragon', x: 0, y: 0 }); p('wynote', 'wyrm', 'note', 'none', { title: 'How it talks', text: 'Slow. Polite. Calls everyone “little lantern”, after the Lantern Order.', x: 290, y: 0, color: 'red' }); s('wyblock', 'wynote', '', 'none', 'wyrm');
  p('mtnote', 'marta', 'note', 'none', { title: 'Her voice', text: 'Never finishes a sentence if the fire pops.', x: 0, y: 0 }); p('fwnote', 'fernwick', 'note', [p1], { title: 'From your aunt', text: 'The goats won’t go up the north path any more. Come home when you can.', x: 0, y: 0, color: 'orange' });
  list.push({ id: 'colourkey0', kind: 'k', see: 'all', d: { title: 'The Lanterns of Hollowmere', names: { purple: 'Secrets', orange: 'The Lantern Order' } } });
  B.put(list, { undo: false });
  // what the players wrote themselves
  B.map.set('p2theory', { id: 'p2theory', owner: p2, kind: 'p', up: 'mill', see: 'all', rev: 1, changed: Date.now(), d: { t: 'note', title: 'My theory', text: 'It’s smugglers. It’s always smugglers. Captain Bren knows.', x: 20, y: 250, color: 'teal' } });
  B.map.set('p1diary', { id: 'p1diary', owner: p1, kind: 'p', up: 'town', see: 'dm', rev: 1, changed: Date.now(), d: { t: 'note', title: 'For the DM', text: 'I don’t trust the lamps. Can I follow one home?', x: 300, y: 470, color: 'grey' } });
  return B;
}
