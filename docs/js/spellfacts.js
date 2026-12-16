// What a spell does, worked out from its text, so spells can be searched by range, targets, saves, conditions and so on.
// tests/test_spells.mjs checks a sample. A spell can carry `aim` to settle who it hits when the text can't.
const of = (s, who) => who.split(' ').some(c => s.c.includes(c));
/** Magic that isn't a school of its own: which spells count as each kind. The library has a shelf for each. */
export const KINDS = {
  Divine: s => of(s, 'cleric paladin') && (!of(s, 'wizard sorcerer warlock') || /radiant/i.test(s.desc)),
  Primal: s => of(s, 'druid ranger') && !of(s, 'wizard sorcerer warlock cleric paladin'),
  Pact: s => of(s, 'warlock') && !of(s, 'sorcerer cleric druid bard'),
  Bardic: s => of(s, 'bard') && (!of(s, 'wizard sorcerer warlock') || /^(Enthrall|Hideous Laughter|Irresistible Dance|Legend Lore|Magic Mouth|Mass Suggestion|Message|Shatter|Suggestion|Thunderclap)$/.test(s.n)),
  Dunamancy: s => s.book === 'Wildemount',
};
export const DAMAGE = ['acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder'];
export const CONDITIONS = ['blinded', 'charmed', 'deafened', 'frightened', 'grappled', 'incapacitated', 'invisible', 'paralyzed', 'petrified', 'poisoned', 'prone', 'restrained', 'stunned', 'unconscious'];
export const ABILITIES = ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'];
export const SHAPES = ['cone', 'cube', 'cylinder', 'emanation', 'line', 'sphere', 'wall'];
const uniq = a => [...new Set(a)];

/** The damage it deals (sentences about resisting damage don't count), healing, and other things people look for. */
function effects(s) {
  const got = new Set(s.n === 'Chaos Bolt' ? ['acid', 'cold', 'fire', 'force', 'lightning', 'poison', 'psychic', 'thunder'] : []); // its damage type is rolled
  for (const part of s.desc.toLowerCase().split(/[.;:\n]/)) {
    if (/\b(heals? (\d|up to|all|it|you|them|one|that|twice|half)|(regains?|restores?|restoring) [^.]*hit points?)/.test(part) && !/(can.t|cannot|not|doesn.t|don.t) regain/.test(part)) got.add('healing');
    if (/temporary hit points/.test(part)) got.add('temporary');
    if (/\bteleports?\b/.test(part) && !/(can.t|cannot|prevent|stops?|no) [^.]*teleport|teleport[^.]*(fails|isn.t|can.t)/.test(part)) got.add('teleport');
    if (/resist|immun|vulnerab/.test(part) || /^(Protection from Energy|Resistance|Wall of Water)$/.test(s.n)) continue;
    const words = part.match(/[a-z]+|\d[\dd]*/g) || [], named = uniq(words.filter(w => DAMAGE.includes(w)));
    if (named.length > 2) named.forEach(d => got.add(d)); // a list to choose from
    words.forEach((w, i) => {
      if (DAMAGE.includes(w) && words.slice(Math.max(0, i - 7), i).some(x => /^\d*d\d+$/.test(x))) got.add(w);
      if (w === 'damage') for (let j = i - 1; j >= 0 && (DAMAGE.includes(words[j]) || /^(or|and|extra)$/.test(words[j])); j--) if (DAMAGE.includes(words[j])) got.add(words[j]);
    });
  }
  if (/^(Summon|Conjure|Animate|Giant Insect|Create Undead|Create Homunculus|Danse Macabre|Find (Familiar|Steed|Greater)|Infernal Calling|Planar Ally|Phantom Steed|Faithful Hound|Unseen Servant|Tiny Servant|Simulacrum|Awaken)/.test(s.n) && !/^Conjure (Barrage|Volley|Celestial|Minor Elementals|Woodland Beings|Tools|Vermin)/.test(s.n)) got.add('summon');
  if (/\bobeys? you\b|follows your orders|on your side that act|ally with its own|familiars? that/i.test(s.desc)) got.add('summon');
  if (/damage of (one|any) of those types/i.test(s.desc)) DAMAGE.filter(d => new RegExp(`\\b${d}\\b`, 'i').test(s.desc)).forEach(d => got.add(d));
  if (/^(Tree Stride|Transport via Plants|Teleportation Circle|Gate|Arcane Gate|Plane Shift)$/.test(s.n)) got.add('teleport');
  if (s.n === 'Private Sanctum') got.delete('teleport'); // it blocks it
  return [...got];
}
function shapes(s) {
  const t = `${s.r}. ${s.desc}`.toLowerCase(), got = [];
  if (/\bcone\b/.test(t)) got.push('cone'); if (/\bcubes?\b/.test(t)) got.push('cube'); if (/\bcylinder\b/.test(t)) got.push('cylinder');
  if (/\bemanation\b|feet around/.test(t)) got.push('emanation'); if (/(foot|feet)[^.]{0,30}\bline\b|\bline\b[^.]{0,20}\d+ (foot|feet)/.test(t)) got.push('line');
  if (/\bsphere\b/.test(t) || (/-foot[- ]radius/.test(t) && !got.length)) got.push('sphere');
  if (/\bwall\b/.test(s.n.toLowerCase()) || /(create|conjure|raise)s? a[^.]{0,30}\bwall\b/.test(t)) got.push('wall');
  return got;
}
function saves(s) { return ABILITIES.filter(a => new RegExp(`\\b${a}\\b(?:,? (?:or|and) [a-z]+)? (?:saving throw|save)\\b(?!s)`, 'i').test(s.desc)); }
// Spells that name a condition without causing it: they cure it, prevent it, or mention it in passing.
const NOT = { charmed: 'Calm Emotions, Dispel Evil and Good, Power Word Heal', frightened: 'Calm Emotions, Dispel Evil and Good, Power Word Heal', grappled: 'Freedom of Movement', unconscious: 'Astral Projection', incapacitated: 'Contact Other Plane, Dream, Find Steed, Haste, Magic Jar', restrained: 'Freedom of Movement', blinded: 'Mirror Image', prone: 'Demiplane, Meld into Stone, Power Word Heal', poisoned: 'Power Word Heal', stunned: 'Power Word Heal, Wind Walk', paralyzed: 'Freedom of Movement, Power Word Heal', invisible: 'Sickening Radiance, Arcane Eye, Clairvoyance, Forcecage, Instant Summons, Rope Trick, Scrying, Thaumaturgy, Unseen Servant, Wall of Force' };
const ALSO = { restrained: 'Imprisonment', unconscious: 'Imprisonment', invisible: 'Sequester' }, names = (o, c) => (o[c] || '').split(', ');
const WORDS = { blinded: 'blind(ed|s)', charmed: 'charm(ed|s)', deafened: 'deafen(ed|s)', frightened: 'frighten(ed|s)', grappled: 'grapple[ds]', incapacitated: 'incapacitate[ds]', invisible: 'invisible', paralyzed: 'paraly[zs]e[ds]', petrified: 'petrifie[ds]', poisoned: 'poisoned', prone: 'prone', restrained: 'restrain(ed|s)?', stunned: 'stun(ned|s)', unconscious: 'unconscious' };
function conditions(s) {
  const said = s.desc.split(/[.;\n]/).filter(x => !/immun|advantage (on|against)[^.]*(avoid|against)|can.t (be|give|have)|ends? (the|one|any)|remov|cures?|while (you are|you.re|already)|isn.t|see (creatures|invisible|the invisible)|curing|\b(cancels|no longer|no benefit|can.t benefit) |invisibility|against being|doesn.t help|being invisible|drop prone/i.test(x)).join('. ');
  return CONDITIONS.filter(c => names(ALSO, c).includes(s.n) || (new RegExp(`\\b${WORDS[c]}\\b`, 'i').test(said) && !names(NOT, c).includes(s.n)));
}
// Read by hand where the words mislead. Spells from content packs bring their own `aim`.
const AIM = Object.fromEntries(Object.entries({
  self: "Alter Self, Dimension Door, Disguise Self, Dispel Evil and Good, Find Traps, Fire Shield, Meld into Stone, Mirror Image, Shapechange, Time Stop",
  one: "Disintegrate, Flame Blade, Phantasmal Force, Produce Flame, Resilient Sphere, Shining Smite, Starry Wisp, True Strike",
  several: "Compulsion, Divine Word, Heroes' Feast, Mass Cure Wounds, Mass Suggestion, Seeming",
  'one several': "Eldritch Blast, Magic Missile, Scorching Ray",
  area: "Conjure Animals, Conjure Elemental, Control Weather, Forbiddance, Guardian of Faith, Guards and Wards, Hallow, Mirage Arcane, Move Earth, Prismatic Wall, Wall of Force, Wall of Stone",
  other: "Animate Dead, Animate Objects, Antipathy/Sympathy, Arcane Hand, Arcane Lock, Clairvoyance, Continual Flame, Create or Destroy Water, Create Undead, Creation, Demiplane, Druidcraft, Elementalism, Fabricate, Faithful Hound, Find Familiar, Find Steed, Gate, Giant Insect, Goodberry, Identify, Illusory Script, Instant Summons, Knock, Light, Magic Mouth, Magic Weapon, Magnificent Mansion, Major Image, Mending, Minor Illusion, Phantom Steed, Planar Ally, Programmed Illusion, Project Image, Purify Food and Drink, Rope Trick, Silent Image, Simulacrum, Stone Shape, Summon Dragon, Teleportation Circle, Transport via Plants, Wish",
}).flatMap(([k, names]) => names.split(', ').map(n => [n, k.split(' ')])));
/** Who or what it hits: self, one, several, area, or other (objects, places, messages, summoned creatures). */
function aim(s) {
  if (s.aim || AIM[s.n]) return s.aim || AIM[s.n];
  const t = s.desc, r = (s.r || '').toLowerCase(), sh = shapes(s);
  if (/around|cone|line/.test(r)) return 'area';
  if (/(each|every) (creature|target)s?( of your choice)? (in|within|on|under|that)|creatures? (that )?(enters?|in the|in its|in that|inside)|everyone (in|within|inside|else)|(foot|feet)[- ](radius|cone|cube|line|emanation|square)|everything (in|inside)/i.test(t) && (sh.length || /everyone|each creature|every creature/i.test(t))) return 'area';
  if (/up to (\w+|\w+ \w+) (other )?(falling |willing |friendly )?(creatures|targets)|any number of|(two|three|five|six|eight|ten|twelve)( \w+)? (creatures|targets)|creatures you choose|creatures of your choice|one or two|or more creatures|each (dart|ray|beam)/i.test(t)) return 'several';
  if (r.startsWith('self') && !/a creature|the target|one creature/i.test(t)) return sh.length ? 'area' : 'self';
  if (/\b(a|one|another|the|an?) (\w+ )?(willing |living |dead )?(creature|humanoid|beast|target|enemy|ally|person|undead|corpse)\b|\byou touch\b|save\b|spell attack/i.test(t)) return 'one';
  return sh.length ? 'area' : r.startsWith('self') ? 'self' : 'other';
}
const feet = r => { const m = /^([\d,]+)(?: feet| foot| (mile))/i.exec(r) || []; return m[1] ? Number(m[1].replace(/,/g, '')) * (/mile/i.test(r) ? 5280 : 1) : Infinity; };
const reach = s => { const r = s.r || ''; return /^self/i.test(r) ? 'self' : /^touch/i.test(r) ? 'touch' : feet(r) <= 30 ? '30' : feet(r) <= 60 ? '60' : feet(r) <= 120 ? '120' : 'far'; };
const lasts = s => { const d = (s.d || '').toLowerCase(); if (/instant/.test(d)) return 'instant'; if (/dispel|special|permanent/.test(d)) return 'forever'; const n = Number(/\d+/.exec(d)?.[0] || 1), m = n * (/round/.test(d) ? 0.1 : /minute/.test(d) ? 1 : /hour/.test(d) ? 60 : 1440); return m <= 1 ? 'minute' : m <= 10 ? 'ten' : m <= 60 ? 'hour' : 'long'; };
const castTime = s => { const t = (s.t || '').toLowerCase(); return t.startsWith('bonus') ? 'bonus' : t.startsWith('reaction') ? 'reaction' : t.startsWith('action') ? 'action' : 'longer'; };
const parts = s => { const c = (s.comp || '').split(/[^A-Z]+/); return [!c.includes('V') && 'quiet', !c.includes('S') && 'still', !c.includes('M') && 'bare', /\d[\d,]*\+? ?GP/.test(`${s.mat || ''} ${s.desc}`) && c.includes('M') && 'costly'].filter(Boolean); };

const known = new WeakMap();
export function facts(s) {
  if (!known.has(s)) { const sv = saves(s), hit = !!s.atk || (/(ranged|melee) spell attack|your spell attack\b|\(spell attack|make one (melee )?attack/i.test(s.desc.replace(/takes the Attack action to make one melee attack/gi, '')) && !/^Summon /.test(s.n)), who = [aim(s)].flat(); known.set(s, { does: effects(s), aim: who, shape: who.includes('area') ? shapes(s) : [], saves: sv, roll: [...(hit ? ['attack'] : []), ...(sv.length ? ['save', ...sv] : []), ...(!hit && !sv.length ? ['none'] : [])], cond: conditions(s), reach: reach(s), lasts: lasts(s), time: castTime(s), conc: s.conc ? 'yes' : 'no', parts: parts(s) }); }
  return known.get(s);
}
