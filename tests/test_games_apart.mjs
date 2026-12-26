// node tests/test_games_apart.mjs   Several games share one sign-in: other games' packs stay out of D&D's builder, and a backup gives every game's characters back whole.
import assert from 'node:assert/strict';
import { fromBackup, ours, sorted } from '../docs/worlds/dnd/characters/games.js';
import { tidy } from '../docs/worlds/dnd/characters/rules.js';
assert(ours({ name: 'Old pack' }, 'official-books-private') && ours({ game: 'dnd' }) && ours({ name: 'Mine' }));
assert(!ours({ game: 'mygame', species: [{ name: 'Moss' }] }, 'game-mygame-core') && !ours({ game: 'mygame' }) && !ours({}, 'game-mygame-core'));
const sheet = { id: 'ab12', name: 'Pim', hull: 7, crew: { odd: [1, { deep: true }] } }, other = { player: 'Ann', game: 'mygame', character: sheet, extra: 1 };
assert.deepEqual(fromBackup(other, tidy), { game: 'mygame', character: sheet, extra: 1 }, 'another game’s character comes back exactly as it was, still marked');
const mine = fromBackup({ player: 'Ann', character: { id: 'cd34', name: 'Bo', level: 3 }, pack: { name: 'P' } }, tidy); assert(mine.character.level === 3 && mine.character.scores && mine.pack && !('game' in mine) && !('player' in mine));
for (const no of [null, {}, { character: 5 }, { character: { id: '../x' } }, { game: 'mygame', character: {} }]) assert.equal(fromBackup(no, tidy), null);
assert.deepEqual([sorted([other, { character: {} }]).dnd.length, sorted([other, { character: {} }]).others], [1, [other]]);
console.log('ok: other games’ packs and characters stay their own');
