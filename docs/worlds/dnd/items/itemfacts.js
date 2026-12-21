// What an item or a feat is and does, worked out from its text, so both can be searched in many ways. tests/test_browse.mjs checks a sample.
import { DAMAGE, CONDITIONS } from '../spells/spellfacts.js';
const uniq = a => [...new Set(a)], low = t => String(t || '').toLowerCase().replace(/[’]/g, "'").replace(/\*\*/g, '');

/** The kinds of item, in the order they're listed. */
export const GROUPS = { weapon: 'Weapons', ammo: 'Ammunition', armour: 'Armour', shield: 'Shields', potion: 'Potions and oils', scroll: 'Scrolls', ring: 'Rings', rod: 'Rods', staff: 'Staffs', wand: 'Wands', wondrous: 'Wondrous items', poison: 'Poisons', bomb: 'Bombs and vials to throw', tool: 'Artisan’s tools', instrument: 'Musical instruments', kit: 'Kits', game: 'Gaming sets', focus: 'Spellcasting focuses', pack: 'Packs', container: 'Bags and containers', clothes: 'Clothes', gear: 'Adventuring gear', book: 'Books, letters and maps', mount: 'Mounts and vehicles', key: 'Keys and quest items', treasure: 'Treasure, gems and trade goods' };
/** One of each, for the label on an item. */
export const ONE = { weapon: 'Weapon', ammo: 'Ammunition', armour: 'Armour', shield: 'Shield', potion: 'Potion', scroll: 'Scroll', ring: 'Ring', rod: 'Rod', staff: 'Staff', wand: 'Wand', wondrous: 'Wondrous item', poison: 'Poison', bomb: 'To throw', tool: 'Tools', instrument: 'Instrument', kit: 'Kit', game: 'Game', focus: 'Focus', pack: 'Pack', container: 'Container', clothes: 'Clothes', gear: 'Gear', book: 'Book or map', mount: 'Mount or vehicle', key: 'Quest item', treasure: 'Treasure' };
export const RARITY = ['Mundane', 'Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact', 'Varies'];
/** What items do, for the menu. */
export const ITEM_DOES = { damage: 'Deals damage', attack: 'Better at hitting', ac: 'Harder to hit (AC)', save: 'Better saves', resist: 'Resistance or immunity', heal: 'Heals', temp: 'Temporary Hit Points', spell: 'Casts a spell', caster: 'Stronger spells', score: 'Raises an ability score', move: 'Speed, climbing or swimming', fly: 'Flying', teleport: 'Teleports', stealth: 'Hiding, invisible or disguised', sense: 'Sees more', skill: 'Better at skills', control: 'Holds or hinders enemies', summon: 'Summons or a helper', store: 'Carries more', light: 'Gives light', talk: 'Talking and languages', travel: 'Travel and camping', climb: 'Ropes, climbing and doors' };
const MARTIAL = 'battleaxe|flail|glaive|greataxe|greatsword|halberd|lance|longsword|maul|morningstar|pike|rapier|scimitar|shortsword|trident|warhammer|war pick|whip|blowgun|hand crossbow|heavy crossbow|longbow|musket|pistol'.split('|'), SIMPLE = 'club|dagger|greatclub|handaxe|javelin|light hammer|mace|quarterstaff|sickle|spear|dart|light crossbow|shortbow|sling'.split('|');
export const BASES = [...MARTIAL, ...SIMPLE].sort();
const swap = t => t.replace(/\bcrossbow, (hand|heavy|light)\b/, '$1 crossbow');
const baseOf = (n, k) => { const t = swap(`${low(n)} ${low(k)}`); return BASES.filter(b => new RegExp(`\\b${b}s?\\b`).test(t)).sort((a, b) => b.length - a.length)[0] || ''; };

function group(x) {
  const n = low(x.n), k = low(x.kind);
  if (x.poison || /poison/.test(k)) return 'poison';
  if (/\bammunition|^(arrows?|bolts|bullets|needles)\b/.test(n) || /ammunition/.test(k)) return 'ammo';
  if (/^(cannonballs|flares|shells|shot)$/.test(n)) return 'ammo'; if (/^grenades?/.test(n)) return 'bomb'; if (/^barding/.test(n)) return 'armour';
  if (x.w || /^weapon/.test(k) || (x.magic && !k && /(sword|blade|\bbow|crossbow|\baxe|hammer|dagger|spear|mace|firearm|weapon)\b/.test(n))) return 'weapon';
  if (x.a?.kind === 'shield' || /shield/.test(k) || (/^armou?r/.test(k) && /shield/.test(n))) return 'shield';
  if (x.a || /^armou?r/.test(k) || (x.magic && !k && /^armou?r|\barmou?r\b/.test(n))) return 'armour';
  if (/potion|^oil|elixir|philter/.test(k) || /^(potion|oil of|elixir|philter)/.test(n)) return 'potion';
  if (/scroll/.test(k) || /^(spell )?scroll/.test(n)) return 'scroll';
  for (const [g, re] of [['ring', /^ring/], ['rod', /^rod/], ['staff', /^staff/], ['wand', /^wand/], ['wondrous', /^wondrous/], ['book', /book|letter|map|note|journal|handout/], ['key', /key|quest|relic|plot|token|clue/], ['mount', /^mount|vehicle/], ['treasure', /treasure|\bgem\b|jewel|\bart\b|coin|valuable|trade goods/], ['container', /container|bag/], ['bomb', /bomb|explosive/]]) if (re.test(k)) return g;
  if (x.tool) return { artisan: 'tool', instrument: 'instrument', kit: 'kit', game: 'game' }[x.tool] || 'tool';
  if (/instrument/.test(k)) return 'instrument'; if (/\btools?\b/.test(k)) return 'tool'; if (x.has || / pack$/.test(n)) return 'pack';
  if (/^(acid|alchemist's fire|holy water|bomb|dynamite|grenade|gunpowder)\b/.test(n)) return 'bomb';
  if (/^(crystal|orb|rod|staff|wand|yew wand|sprig of mistletoe|amulet|emblem|reliquary|component pouch|totem)\b/.test(n) && !x.magic) return 'focus';
  if (/^(clothes|robe|costume)/.test(n) && !x.magic) return 'clothes';
  if (/^(backpack|barrel|basket|bottle|bucket|chest|flask|jug|pouch|sack|vial|waterskin|quiver|case)/.test(n) && !x.magic) return 'container';
  if (/^(book|map|spellbook|paper|parchment)/.test(n) && !x.magic) return 'book';
  if (/ kit$/.test(n)) return 'kit';
  return x.magic ? 'wondrous' : 'gear';
}
function rarities(r) {
  let t = low(r); if (!t || t === 'none' || t === 'mundane') return []; if (/varies|varied|unknown/.test(t)) return ['Varies'];
  const got = []; for (const [re, n] of [[/very rare/, 'Very Rare'], [/uncommon/, 'Uncommon'], [/common/, 'Common'], [/rare/, 'Rare'], [/legendary/, 'Legendary'], [/artifact/, 'Artifact']]) if (re.test(t)) { got.push(n); t = t.replace(new RegExp(re.source, 'g'), ''); }
  return got.length ? got : ['Varies'];
}

const hinder = CONDITIONS.filter(c => c !== 'invisible').join('|'), seen = new WeakMap();
/** o: a piece of gear or a magic item from any part of the book. */
export function itemFacts(o) {
  if (seen.has(o)) return seen.get(o);
  const n = o.n || o.name, x = { ...o, n }, d = low(o.d), g = group(x), r = rarities(o.rarity), does = new Set(), has = (k, re) => { if (re.test(d)) does.add(k); }, base = g === 'weapon' ? baseOf(n, o.kind) : '';
  const hurts = uniq([...(o.w ? [low(o.w.type)] : []), ...DAMAGE.filter(t => new RegExp(`\\d[^.]{0,30}\\b${t}\\b[^.]{0,20}damage|\\bextra ${t} damage|damage (is|becomes) ${t}`).test(d))]);
  if (hurts.length) does.add('damage'); if (o.a) does.add('ac'); if (g === 'scroll') does.add('spell');
  has('attack', /bonus to (the )?attack|\+[1-3] (to|bonus)[^.]*attack|attack rolls?[^.]*(bonus|\+[1-3])/);
  has('ac', /bonus to (your )?(ac\b|armou?r class)|\+\d (bonus )?(to )?(your )?(ac\b|armou?r class)|your (ac|armou?r class) (is|becomes|equals|can)|critical hit against you|reduce the damage/);
  has('save', /(bonus|advantage|\+\d)[^.]*sav(ing throws|es)|(fail|succeed)[^.]*(saving throw|save)[^.]*(instead|choose)|choose to succeed/); has('resist', /resistance to|immun(e|ity) to|have resistance|have immunity/);
  has('heal', /regain[^.]*hit point|\bheals?\b|restores? [^.]*hit point/); has('temp', /temporary hit points/);
  has('spell', /\bcast\b[^.]*(spell|from (it|the)|without|using|\()|spells? (can be|from it)|expend[^.]*charges?[^.]*cast/); has('caster', /spell attack|spell save dc|spell slot/);
  has('score', /(strength|dexterity|constitution|intelligence|wisdom|charisma) (score )?(is|becomes|increases|changes|goes up)|\+\d (to )?(your )?(strength|dexterity|constitution|intelligence|wisdom|charisma)\b(?! sav)/);
  has('move', /(climb|swim|burrow|walking) speed|speed (is |becomes |increases|doubles|goes)|doubles? your [a-z ]*speed|your speed|\+\d+ (feet|to your speed)|water breathing|breath[a-z]* (underwater|water|normally)|on (the surface of )?(water|walls)|jump|falling|haste|difficult terrain/); has('fly', /\bfly\b|\bflying speed\b|levitat|hover|floats? above/); has('teleport', /\bteleport|dimension door|plane shift|misty step/);
  has('stealth', /invisib|stealth|disguise|change your appearance|hidden from|can't be (seen|detected)|nondetection|divination|gaseous form|illusion|smoke/); has('sense', /darkvision|clairvoyance|x-ray|sense|\bsee into|warns|secret door|blindsight|tremorsense|truesight|see (invisible|through)|detect (magic|evil|thoughts)/);
  has('skill', /advantage on[^.]*(checks?|\b(stealth|perception|persuasion|athletics|acrobatics|arcana)\b)|bonus to[^.]*checks|proficien/); has('control', new RegExp(`\\b(${hinder})\\b[^.]*(condition|until|for)|can't move|speed (is|becomes) 0|web spell|glue|adhesive`));
  has('summon', /summon|conjure|appears? [^.]*(creature|elemental|beast|obeys|friendly)|animates|under your control|obeys/); has('store', /(holds?|hold up to|carry|contains?|store|weighs? [^.]*regardless|extradimensional)[^.]*(pounds|cubic|space|feet)/);
  has('light', /bright light|dim light/); has('talk', /language|telepath|speak with|sending/); has('travel', /teleportation circle|folding boat|\bship\b|\bcamp\b|shelter|don't need (food|to eat)|food and water/);
  if (/^(bedroll|tent|rations|waterskin|blanket|tinderbox|torch|.*saddle)/.test(low(n))) does.add('travel'); if (/^(rope|grappling|ladder|spikes|crowbar|climber|pole|lock|ram|block and)/.test(low(n)) || /opens?\b[^.]*(lock|door)|climb/.test(d)) does.add('climb'); if (g === 'container' || g === 'pack') does.add('store');
  const at = o.attune, who = typeof at === 'string' ? uniq(low(at).match(/artificer|barbarian|bard|blood hunter|cleric|druid|fighter|monk|paladin|ranger|rogue|sorcerer|warlock|wizard|gunslinger|pugilist|warlord|illrigger|beastheart|spellcaster/g) || []) : [], named = `${low(o.kind)} ${low(n)}`;
  const f = {
    group: g, magic: !!(o.magic || r.length), rarity: r.length ? r : [o.magic ? 'Varies' : 'Mundane'], gp: Number(o.gp) || 0, attune: !at ? 'no' : who.length ? 'who' : 'yes', who, does: [...does], hurts,
    base, cat: o.w?.cat || (base ? (MARTIAL.includes(base) ? 'martial' : 'simple') : ''), range: o.w ? (o.w.ranged ? 'ranged' : 'melee') : base ? (/bow|sling|blowgun|dart|musket|pistol/.test(base) ? 'ranged' : 'melee') : '', props: o.w?.props || [], mastery: o.w?.mastery || '',
    armour: o.a?.kind || (g === 'shield' ? 'shield' : g !== 'armour' ? '' : (named.match(/\b(light|medium|heavy)\b/) || [])[0] || (/\b(half plate|scale|breastplate|chain shirt|hide|elven chain)\b/.test(named) ? 'medium' : /\b(plate|splint|ring mail|chain mail)\b/.test(named) ? 'heavy' : /\b(leather|studded|glamoured)\b/.test(named) ? 'light' : '')),
    bonus: (/\+([1-3])/.exec(n) || d.match(/\+([1-3]) bonus/) || d.match(/bonus of \+([1-3])/) || [])[1] || '', charges: /(has|have|regains|with|expend)[^.]*\bcharges?\b/.test(d), cursed: /\bcursed?\b/.test(d) && !/remove curse/.test(d.replace(/(until|unless)[^.]*remove curse/g, '')), once: ['potion', 'scroll', 'poison', 'bomb', 'ammo'].includes(g) || /(is|are) (consumed|destroyed|used up)|can't be used again|becomes nonmagical/.test(d),
  };
  seen.set(o, f); return f;
}

/** What feats give, for the menu. */
export const FEAT_DOES = { score: 'Raises an ability score', skill: 'Skills, tools or languages', armour: 'Armour or weapon training', spell: 'Spells or cantrips', damage: 'More damage', attack: 'More or better attacks', ac: 'Harder to hit', save: 'Better saves', resist: 'Resistance or immunity', hp: 'Hit Points and healing', temp: 'Temporary Hit Points', move: 'Speed, jumping, climbing', fly: 'Flying or teleporting', control: 'Holds or hinders enemies', stealth: 'Hiding or disguise', sense: 'Sees more', init: 'Initiative', ally: 'Helps allies', pet: 'A companion or summons', uses: 'More uses of class features', craft: 'Making things' };
const SKILL = 'athletics|acrobatics|sleight|stealth|arcana|history|investigation|nature|religion|animal|insight|medicine|perception|survival|deception|intimidation|performance|persuasion';
export function featFacts(f) {
  if (seen.has(f)) return seen.get(f);
  const parts = [f, ...(f.stages || []), ...(f.tree || [])], d = low(parts.map(x => x.d).join('\n')), mech = JSON.stringify(parts.map(x => x.mech || [])), does = new Set(), has = (k, re, inMech) => { if (re.test(d) || inMech?.test(mech)) does.add(k); };
  const up = uniq([...(f.plus || []), ...parts.flatMap(x => (x.bump || []).flatMap(b => b.of || []))]); if (up.length || f.slug === 'ability-score-improvement') does.add('score');
  has('skill', new RegExp(`proficien[^.]*(skill|tool|check|language|${SKILL})|(skill|tool|${SKILL})[^.]*(proficien|expertise|advantage)|expertise|learn[^.]*language`), /"(grow|skills|toolPick|expert|langs)"/);
  has('armour', /(training|proficien)[^.]*(armou?r|shield|weapon)|(armou?r|shield|weapon)s?[^.]*(training|proficien)|weapon mastery|mastery propert/, /"(armor|weapons)"/); has('spell', /cantrip|(learn|know|prepared|cast)[^.]*spell|\bcast\b/, /"(spells|cantrips|spellPick)"/);
  has('damage', /(extra|additional|bonus|more|\+)[^.]*damage|damage[^.]*(\+|increase|extra|goes up|maximum|reroll)|\bdeals? [^.]*\d*d\d|reroll[^.]*(damage|die|dice)|weapon's damage/); has('attack', /(extra|another|one more|additional) (melee |weapon |ranged )?attack|advantage on[^.]*attack|bonus action[^.]*attack|to (hit|attack rolls)|critical/);
  has('ac', /\bac\b|disadvantage on[^.]*attack|half cover|parry/); has('save', /(advantage|proficien|bonus|\+|add)[^.]*sav(e|ing)/); has('resist', /resistance (to|against)|immun/, /"resist"/);
  has('hp', /hit points? (maximum|max)|\bhp\b|hit points? (goes|go|increase)|max(imum)? hit points?|regain[^.]*hit points?|\bheals?\b|hit di(e|ce)/); has('temp', /temporary hit points/); has('move', /\bspeed\b|jump|climb|swim|difficult terrain|dash/); has('fly', /\bfly|flying|teleport|hover/);
  has('control', new RegExp(`\\b(${hinder})\\b|push|shove|knock|can't (move|take)|\\bpull`)); has('stealth', /\bhid(e|den|ing)\b|invisib|stealth|disguise/); has('sense', /darkvision|blindsight|tremorsense|truesight|see (in|through)/); has('init', /initiative/); has('ally', /\b(ally|allies|friendly creature)/);
  has('pet', /companion|familiar|summon|\bbeasts? (you|under)|steed|\bmount\b|\bpet\b/); has('uses', /(extra|more|additional|another) (use|uses|die|dice)\b|regain[^.]*(use|rage|ki|focus point|channel|wild shape|inspiration|sorcery point|slot)|one more use/); has('craft', /craft|brew|forge|half the (time|cost)/);
  const cls = uniq([...(f.first || []), ...(f.clsNeed?.list || [])]), slot = ['general', 'rare', 'very-rare', 'legendary', 'evolution', 'skill-tree', 'talent-tree'].includes(f.type), least = Math.max(f.min || 0, f.clsNeed?.lv || 0, f.caster || 0, f.type === 'epic-boon' ? 19 : slot ? 4 : 1);
  const needs = [...(cls.length ? ['class'] : []), ...(f.needs?.length ? ['score'] : []), ...(f.needsCast || f.caster ? ['spells'] : []), ...(f.needsArmor ? ['armour'] : []), ...(f.feats?.length ? ['feat'] : [])];
  const uses = [/\bbonus action\b/.test(d) && 'bonus', /\breaction\b/.test(d) && 'reaction', /\baction\b/.test(d.replace(/bonus action/g, '')) && 'action', /short rest/.test(d) && 'short', /long rest/.test(d) && 'long'].filter(Boolean); if (!uses.some(u => ['bonus', 'reaction', 'action'].includes(u))) uses.push('always');
  const out = { does: [...does], up, cls, least, needs: needs.length ? needs : ['none'], hurts: DAMAGE.filter(t => new RegExp(`\\b${t}\\b`).test(d)), uses }; seen.set(f, out); return out;
}
