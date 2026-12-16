// node tests/test_spells.mjs   Every spell sorts into each search option, and a sample sorts the right way.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Rules } from '../docs/js/rules.js';
import { facts, KINDS } from '../docs/js/spellfacts.js';
const spells = JSON.parse(readFileSync(new URL('../docs/data/spells.json', import.meta.url))), by = new Map(spells.map(s => [s.n, s]));
for (const s of spells) { const f = facts(s); for (const k of ['aim', 'roll', 'reach', 'lasts', 'time', 'conc']) assert.ok([f[k]].flat().filter(Boolean).length, `${s.n} has no ${k}`); if (f.shape.length) assert.ok(f.aim.includes('area'), s.n); }
const is = (n, want) => { const f = facts(by.get(n)); for (const [k, v] of Object.entries(want)) assert.deepEqual([f[k]].flat().sort(), [v].flat().sort(), `${n}: ${k}`); };
is('Fireball', { aim: 'area', shape: 'sphere', does: 'fire', roll: ['save', 'dexterity'], reach: 'far', lasts: 'instant', time: 'action', conc: 'no' });
is('Fire Bolt', { aim: 'one', shape: [], roll: 'attack', reach: '120' });
is('Hold Person', { aim: 'one', cond: 'paralyzed', roll: ['save', 'wisdom'], conc: 'yes' });
is('Bless', { aim: 'several', roll: 'none' }); is('Shield', { aim: 'self', time: 'reaction', reach: 'self' });
is('Cure Wounds', { does: 'healing', reach: 'touch', aim: 'one' }); is('Burning Hands', { shape: 'cone', aim: 'area' });
is('Lightning Bolt', { shape: 'line' }); is('Magic Missile', { aim: ['one', 'several'], does: 'force', roll: 'none' });
is('Power Word Heal', { cond: [] }); is('Protection from Energy', { does: [] }); is('Misty Step', { does: 'teleport', time: 'bonus', aim: 'self' });
assert.ok(facts(by.get('Revivify')).parts.includes('costly') && !facts(by.get('Fireball')).parts.includes('costly'));
assert.deepEqual(facts({ n: 'X', desc: 'A 20-foot cone.', r: 'Self', aim: ['one'] }).aim, ['one'], 'a spell can settle its own target');
assert.ok(KINDS.Divine(by.get('Guiding Bolt')) && !KINDS.Divine(by.get('Fireball')) && KINDS.Primal(by.get('Entangle')));
// Old Arcana: every older version has a newer one beside it and says what changed
const old = JSON.parse(readFileSync(new URL('../docs/data/oldspells.json', import.meta.url)));
for (const o of old) { assert.ok(by.has(o.now || o.n), `${o.n}: no newer version`); assert.ok(o.ch && o.desc && o.book && o.c.length && !/TEST/.test(o.ch), `${o.n} is incomplete`); assert.ok(facts(o).aim.length); }
assert.equal(new Set(old.map(o => o.n)).size, old.length);
assert.match(old.find(o => o.n === 'Cure Wounds').desc, /1d8/); assert.match(by.get('Cure Wounds').desc, /2d8/);
for (const [was, now] of [['Branding Smite', 'Shining Smite'], ['Feeblemind', 'Befuddlement']]) assert.equal(old.find(o => o.n === was).now, now);
const withOld = new Rules({ skills: {}, gear: [] }, spells, [{ name: 'p', old: [{ ...old[0], n: 'Long Gone' }] }]);
assert.ok(withOld.old.length === 1 && !withOld.spell.has('Long Gone'), 'an older version can never be picked for a character');
console.log(`ok: ${spells.length} spells sort into every search option, ${old.length} older versions each match a newer one`);
