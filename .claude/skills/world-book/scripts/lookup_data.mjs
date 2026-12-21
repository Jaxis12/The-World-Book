// node .claude/skills/world-book/scripts/lookup_data.mjs <folder>
// Makes docs/worlds/dnd/rules/lookup.json, the open rules that the Look up page adds to what the site already has.
// <folder>: Conditions, Weapon-Properties, Poisons and Equipment from 5e-database (src/2024/en), and MagicItem.json from
// Open5e (data/v2/wizards-of-the-coast/srd-2024). All SRD 5.2, CC-BY-4.0.
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2], get = n => JSON.parse(fs.readFileSync(path.join(dir, `5e-SRD-${n}.json`), 'utf8'));
const clean = t => String(t || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean).join('\n');

// Rules from the SRD 5.2 glossary and the playing rules, put shortly.
const RULES = `
Advantage and Disadvantage|Roll two d20s. With Advantage use the higher, with Disadvantage the lower.\\nMore than one source changes nothing, and if you have both, they cancel out and you roll one d20.
Heroic Inspiration|Spend it right after rolling any die to reroll that die. You must use the new roll. You can only have one at a time; if you'd get another, you can give it to a player who has none.
Difficulty Class (DC)|The number to reach. Very easy 5, easy 10, medium 15, hard 20, very hard 25, nearly impossible 30.\\n**Spell save DC:** 8 + Proficiency Bonus + spellcasting ability modifier.
Critical Hit|A natural 20 on an attack roll always hits. Roll all of the attack's damage dice twice and add them, then add modifiers once.\\nA natural 1 on an attack roll always misses.
Attack (action)|Make one attack with a weapon or an Unarmed Strike. You can draw or stow one weapon with each attack.\\nIf you have Extra Attack, you can move between the attacks.
Dash (action)|For the rest of the turn you get extra movement equal to your Speed, after any changes to it.
Disengage (action)|Your movement doesn't cause Opportunity Attacks for the rest of the turn.
Dodge (action)|Until the start of your next turn, attack rolls against you have Disadvantage if you can see the attacker, and you have Advantage on Dexterity saves.\\nYou lose this if you're Incapacitated or your Speed is 0.
Help (action)|Do one of these:\\n- **Ability check:** pick a skill or tool you're proficient with and an ally near enough to help. They have Advantage on their next check with it before the start of your next turn.\\n- **Attack:** distract an enemy within 5 feet of you. The next attack roll by an ally against it before the start of your next turn has Advantage.\\n- **First aid:** a DC 10 Wisdom (Medicine) check to make someone at 0 HP Stable.
Hide (action)|Make a DC 15 Dexterity (Stealth) check while Heavily Obscured or behind three-quarters or total cover, and out of every enemy's sight.\\nOn a success you have the Invisible condition while hidden. The total of your check is the DC for a Wisdom (Perception) check to find you.\\n**It ends** when you make a sound louder than a whisper, an enemy finds you, you make an attack roll, or you cast a spell with a Verbal component.
Influence (action)|Try to get a creature to do something. If it's hesitant, make a Charisma check (Deception, Intimidation, Performance or Persuasion) or Wisdom (Animal Handling) check. The usual DC is 15 or the creature's Intelligence score, whichever is higher. If you fail, wait 24 hours before asking the same way again.
Magic (action)|Cast a spell that takes an action, or use a feature or magic item that needs a Magic action. For a spell that takes 1 minute or longer, use this action every turn and keep Concentration.
Ready (action)|Say what you're waiting for and what you'll do. When it happens before the start of your next turn, you can use your Reaction to do it, or let it pass.\\n**A spell:** cast it now, using its slot, and hold it with Concentration. Its casting time must be an action.
Search (action)|Make a Wisdom check: Insight for someone's mood, Medicine for an illness or cause of death, Perception for something hidden, Survival for tracks or food.
Study (action)|Make an Intelligence check to remember or work something out: Arcana, History, Investigation, Nature or Religion.
Utilize (action)|Use an object that needs an action. You can also handle one object for free as part of your move or action.
Bonus Action|You only have one if a feature, spell or rule gives you one, and you can use one per turn.
Reaction|An instant answer to something, on your turn or someone else's. You get one, and it comes back at the start of your turn.
Opportunity Attack|When a creature you can see leaves your reach by moving, you can use your Reaction to make one melee attack against it just before it leaves. Teleporting, being moved by someone else, or Disengaging doesn't cause one.
Unarmed Strike|Pick one against a target within 5 feet:\\n- **Damage:** attack roll with Strength + Proficiency Bonus. Hit: 1 + Strength modifier Bludgeoning damage.\\n- **Grapple:** Strength or Dexterity save (it picks) against DC 8 + your Strength modifier + Proficiency Bonus. Fail: Grappled. You need a free hand, and it can be at most one size larger than you.\\n- **Shove:** the same save. Fail: push it 5 feet away or knock it Prone. It can be at most one size larger than you.
Grappling|Start it with an Unarmed Strike. The target's Speed is 0, and it has Disadvantage on attacks against anyone but you.\\n**Moving it:** you can drag or carry it, but each foot costs 1 extra foot unless it's Tiny or two or more sizes smaller than you.\\n**Escape:** an action for a Strength (Athletics) or Dexterity (Acrobatics) check against your grapple's DC. It also ends if you're Incapacitated or it gets out of reach.
Cover|- **Half cover:** +2 to AC and Dexterity saves. Behind another creature or something that covers at least half.\\n- **Three-quarters cover:** +5 to AC and Dexterity saves.\\n- **Total cover:** can't be targeted directly.\\nOnly the best cover counts.
Concentration|Some spells need it. You can only concentrate on one thing at a time.\\n**It ends** if you start another Concentration spell, are Incapacitated, die, or choose to stop.\\n**Damage:** make a Constitution save, DC 10 or half the damage taken, whichever is higher (at most 30). Fail: it ends.
Death Saving Throws|If you start your turn with 0 HP, roll a d20. 10 or higher is a success, lower is a failure. Three successes: you're Stable. Three failures: you die.\\n- **Natural 1:** two failures.\\n- **Natural 20:** you regain 1 HP.\\n- **Damage at 0 HP:** one failure, or two from a Critical Hit. Damage equal to your HP maximum kills you.\\nYou lose the count when you regain HP or become Stable.
Short Rest|1 hour. You need at least 1 HP to start. Spend any of your Hit Dice: roll each one, add your Constitution modifier, and regain that many HP (at least 1). Some features come back too.\\nRolling Initiative, casting a spell other than a cantrip, or taking damage ends it with no benefit.
Long Rest|At least 8 hours: 6 or more asleep, and no more than 2 of light activity. You need at least 1 HP to start, and must wait 16 hours before the next.\\nYou get back all HP, all spent Hit Dice, any reduced ability scores or HP maximum, and 1 Exhaustion level goes.\\nRolling Initiative, casting a spell other than a cantrip, taking damage or 1 hour of walking interrupts it. You can carry on, but it takes 1 hour longer each time.
Temporary Hit Points|Lost before your real HP. They don't add up: if you'd get more, choose which to keep. Healing doesn't restore them, and they go at the end of a Long Rest.
Resistance, Vulnerability, Immunity|**Resistance:** half damage of that type, rounded down. **Vulnerability:** double. **Immunity:** none.\\nEach counts only once. Order: bonuses and reductions first, then Resistance, then Vulnerability.
Initiative|Everyone makes a Dexterity check when a fight starts, and acts from highest to lowest. If you're surprised, you roll with Disadvantage.
Bloodied|A creature is Bloodied while it has half its Hit Points or fewer.
Difficult Terrain|Every foot moved in it costs 1 extra foot. It doesn't add up if there's more than one reason.
Jumping|**Long Jump:** up to your Strength score in feet with a 10-foot run, half of that standing.\\n**High Jump:** 3 + Strength modifier feet with a 10-foot run, half of that standing.\\nEach foot jumped costs a foot of movement.
Falling|1d6 Bludgeoning damage for every 10 feet, at most 20d6, and you land Prone unless you take no damage. Into water: a Reaction for a DC 15 Strength (Athletics) or Dexterity (Acrobatics) check halves it.
Suffocation|You can hold your breath for 1 + Constitution modifier minutes (at least 30 seconds). Out of breath, you gain 1 Exhaustion level at the end of each of your turns. Those levels go when you can breathe again.
Light and Obscurement|**Dim Light** is Lightly Obscured: Disadvantage on Wisdom (Perception) checks that need sight.\\n**Darkness** is Heavily Obscured: you're Blinded when trying to see something there.\\n**Darkvision:** in its range, Dim Light counts as Bright Light and Darkness as Dim Light, in shades of grey.
Attunement|Some magic items only work once you're attuned. Take a Short Rest concentrating on the item. You can be attuned to three at most, and not to two of the same.\\nIt ends if you're more than 100 feet away for 24 hours, die, or end it with another Short Rest.
Two-Weapon Fighting|When you take the Attack action and attack with a Light weapon, you can make one extra attack as a Bonus Action with a different Light weapon. Don't add your ability modifier to its damage, unless it's negative.
Ritual|A spell with the Ritual tag can be cast without a slot if you have it prepared. It takes 10 minutes longer.
Spell Slots|Casting a levelled spell uses a slot of its level or higher. You can only spend one slot to cast a spell per turn. Cantrips don't need any.
Multiclassing|Each time you gain a level, you can take it in another class. You need 13 or more in the main ability of the new class and of every class you have.\\n- Your Proficiency Bonus comes from your whole level. Features come from your level in each class.\\n- You get only some of a new class's training.\\n- Spell slots come from your levels in all casting classes together: all of the full casters', half (rounded up) of a paladin's and ranger's, a third (rounded down) of an Eldritch Knight's or Arcane Trickster's. Pact Magic slots are separate.\\n- Extra Attack from two classes doesn't add up.
Passive Perception|10 + your Wisdom (Perception) bonus. Advantage adds 5 and Disadvantage takes away 5. The DM uses it when nobody is searching.
Carrying|Up to 15 × your Strength score in pounds, or 30 × to push, drag or lift. Double for each size above Medium, and half for Tiny. Over the carrying limit, your Speed is at most 5 feet.
Mounted Combat|Mounting or getting off costs half your Speed. A trained mount shares your Initiative and can Dash, Disengage or Dodge. If it falls or you're moved against your will, make a DC 10 Dexterity save or land Prone next to it.
Underwater Combat|Without a Swim Speed, melee attacks have Disadvantage unless the weapon deals Piercing damage. Ranged weapon attacks miss past normal range and have Disadvantage within it. Everyone has Resistance to Fire damage.
Knocking Out|When a melee attack would bring a creature to 0 HP, you can leave it at 1 HP and Unconscious instead. It starts a Short Rest and wakes when that ends, when it regains HP, or when someone gives it first aid (DC 10 Medicine).`.trim().split('\n').map(l => { const i = l.indexOf('|'); return { n: l.slice(0, i), d: l.slice(i + 1).replace(/\\n/g, '\n') }; });

// Magic items: one entry for each, not one for every armour or weapon it can be.
const title = t => t.replace(/-/g, ' ').replace(/(^| )[a-z]/g, x => x.toUpperCase()), RANK = ['common', 'uncommon', 'rare', 'very-rare', 'legendary', 'artifact'], groups = new Map();
for (const { fields: x } of JSON.parse(fs.readFileSync(path.join(dir, 'MagicItem.json'), 'utf8'))) {
  const base = x.name.replace(/ \([^()]*\)(?=,|$)/, '').replace(/,? \+[123]\b.*$|^\+[123] /, ''), d = clean(x.desc), k = `${x.category}|${d}`;
  if (!groups.has(k)) groups.set(k, { d, all: [], bases: new Set() }); groups.get(k).all.push(x); groups.get(k).bases.add(base);
}
// "Vicious Mace" and "Vicious Whip" with the same text are one entry, "Vicious Weapon"; "Glaive of Wounding" and the rest are "Weapon of Wounding".
const shared = (list, end) => { const w = list.map(n => (end ? n.split(' ').reverse() : n.split(' '))); let i = 0; while (w.every(x => x[i] !== undefined && x[i] === w[0][i])) i++; const out = w[0].slice(0, i); return (end ? out.reverse() : out).join(' '); };
const nameOf = ({ all, bases }) => {
  if (all.length === 1) return all[0].name; const b = [...bases]; if (b.length === 1) return /\+1/.test(all.map(x => x.name).join()) ? `${b[0]}, +1, +2 or +3` : b[0];
  const what = all[0].category === 'armor' ? 'Armor' : 'Weapon', a = shared(b, false), z = shared(b, true), of = b[0].match(/ of (?:the )?[A-Z].*$/)?.[0];
  return (a ? (/ of$/.test(a) ? `${a} ${z}`.trim() : what === 'Weapon' && /Tongue|Slayer/.test(a) ? a : `${a} ${what}`) : of && z.includes(of.trim()) ? `${what}${of}` : z ? z : `${what}, +1, +2 or +3`).replace(/ of Slaying of/, ' of').replace(/Armor Armor$/, 'Armor');
};
const items = [...groups.values()].sort((a, b) => b.all.length - a.all.length).map(g => {
  const x = g.all[0], r = [...new Set(g.all.map(v => v.rarity))].sort((a, b) => RANK.indexOf(a) - RANK.indexOf(b));
  return { n: nameOf(g), k: title(x.category), r: r.map(v => title(v)).join(', ') || 'Rarity varies', ...(x.requires_attunement ? { at: String(x.attunement_detail || '').replace(/^Requires Attunement /, '') || 1 } : {}), d: g.d };
}).filter((x, i, a) => a.findIndex(y => y.n === x.n) === i).sort((a, b) => a.n.localeCompare(b.n));      // two copies that differ by a comma count once
const shop = Object.fromEntries(get('Equipment').map(x => {
  const uses = (x.utilize || []).map(u => `${u.name}${u.dc ? ` (DC ${u.dc.dc_value})` : ''}`);
  return [x.name, clean([x.description || x.desc, x.ability ? `**Ability:** ${x.ability.name}` : '', uses.length ? `**Use it to:** ${uses.join('; ')}` : '', x.weight ? `**Weight:** ${x.weight} lb` : ''].filter(Boolean).join('\n'))];
}).filter(([, d]) => d));
const out = { conditions: get('Conditions').map(x => ({ n: x.name, d: clean(x.description) })), rules: RULES, properties: get('Weapon-Properties').map(x => ({ n: x.name, d: clean(x.description) })), poisons: get('Poisons').map(x => ({ n: x.name, gp: x.cost, t: x.type, d: clean(x.description) })), items, shop };
fs.writeFileSync(new URL('../../../../docs/worlds/dnd/rules/lookup.json', import.meta.url), JSON.stringify(out));
console.log(Object.entries(out).map(([k, v]) => `${Object.keys(v).length} ${k}`).join(', '));
