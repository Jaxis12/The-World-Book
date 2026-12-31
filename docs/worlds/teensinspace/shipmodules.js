// What every part of a ship looks like from the inside. A small step is a piece of furniture in a room that's there already; a big one is a room of its own.
// The parts and their steps are the book's. The rooms, the furniture and which step brings what are ours: the book has no floor plans.
const T = (name, kind, w = 1, h = 1, turn) => ({ name, kind, w, h, ...(turn === undefined ? {} : { turn }) });
const console_ = n => T(n, 'ship-console', 2, 1), tank = n => T(n, 'ship-tank'), crate = n => T(n, 'ship-crate'), locker = n => T(n, 'ship-locker'), seat = n => T(n, 'ship-seat'), engine = n => T(n, 'ship-engine', 3, 1), plant = n => T(n, 'nature-bush'), gun = n => T(n, 'ship-turret', 2, 2), craft = n => T(n, 'ship-craft', 3, 3);
/** The rooms parts bring or furnish. need: the ship's sheet asks for it as soon as something stands in it. */
export const ROOMS = {
  engines: ['Engine room', 'ship-grating'], cockpit: ['Cockpit', ''], quarters: ['Crew quarters', ''], mess: ['Mess', ''], airlock: ['Airlock', 'ship-hazard'],
  shields: ['Shield room', 'ship-grating'], turrets: ['Gun turret', ''], lasers: ['Laser battery', 'ship-grating'], torpedoes: ['Torpedo bay', 'ship-grating'], mines: ['Mine bay', 'ship-hazard'], sentient: ['The ship’s mind', 'ship-blue'], cloaking: ['Cloaking core', 'ship-grating'],
  bay: ['Vehicle bay', 'ship-hazard'], 'escape-pods': ['Escape pods', 'ship-hazard'], suits: ['Suit room', ''], armory: ['Armory', ''], holodeck: ['Holodeck', 'ship-blue'], 'medical-bay': ['Medical Bay', 'ship-blue'], greenhouse: ['Greenhouse', ','], cryostasis: ['Cryostasis', 'ship-blue'], 'smuggler-holds': ['Smuggler Holds', 'ship-hold'], teleporters: ['Teleporters', 'ship-grating'], organic: ['The living heart', 'ship-hold'],
};
/** For each part, step by step: which room, and what comes into it. A part with more steps than this goes on with its last one. */
const STEPS = {
  thrusters: [['engines', engine('an engine')], ['engines', engine('a second engine')], ['engines', engine('a third engine')], ['engines', engine('a fourth engine')], ['engines', tank('a fuel tank')], ['engines', tank('a second fuel tank')]],
  shields: [['engines', tank('a shield generator')], ['engines', tank('a second shield generator')], ['engines', tank('a third shield generator')], ['shields', console_('shield controls'), tank('a big generator')], ['shields', tank('another big generator')], ['shields', tank('another big generator')]],
  turrets: [['turrets', gun('a gun'), seat('its seat')], ['turrets', crate('ammunition')], ['turrets', gun('a second gun'), seat('its seat')], ['turrets', crate('more ammunition')], ['turrets', gun('a third gun'), seat('its seat')], ['turrets', locker('a gunner’s locker')]],
  sentient: [['cockpit', console_('the autopilot')], ['sentient', console_('a voice of its own'), tank('its memory')], ['sentient', tank('a much bigger memory'), tank('and another')]],
  engine: [['engines', tank('a cooling tank')]],
  lasers: [['cockpit', console_('the laser controls')], ['engines', tank('a power cell')], ['lasers', console_('aiming controls'), tank('a laser')], ['lasers', tank('a second laser')], ['lasers', tank('a third laser')], ['lasers', tank('a fourth laser')]],
  torpedoes: [['torpedoes', console_('the launcher'), tank('a torpedo tube')], ['torpedoes', tank('a second tube')], ['torpedoes', tank('a third tube'), crate('spare torpedoes')]],
  mines: [['mines', crate('a set of mines')]], 'self-destruct': [['engines', console_('a panel nobody may touch')]], 'enhanced-scanners': [['cockpit', console_('the heat scanner')]], 'remote-control': [['airlock', locker('a locker for the remote')]],
  cloaking: [['engines', tank('a cloaking coil')], ['engines', console_('cloaking controls')], ['cloaking', T('the cloaking core', 'ship-reactor', 2, 2)], ['cloaking', tank('a phase coil'), tank('and another')]],
  rover: [['bay', T('the rover', 'ship-rover', 2, 3), locker('tools')]], 'mining-craft': [['bay', craft('a mining craft')]], 'eva-craft': [['bay', craft('an EVA craft')]],
  'escape-pods': [['escape-pods', T('a pod for two', 'ship-escapepod', 2, 2)]], 'eva-suit': [['airlock', locker('two suits')], ['airlock', locker('two more suits')], ['suits', locker('two more suits')]], 'power-armor': [['suits', locker('a suit of Power Armor')]],
  armory: [['armory', locker('a weapon rack'), locker('another'), console_('a workbench')]], 'food-synth': [['mess', console_('the Food Synth')]], holodeck: [['holodeck', console_('its controls')]], 'nano-tech': [['engines', crate('a tank of tiny robots')]],
  'medical-bay': [['medical-bay', T('a medical bed', 'ship-medbed', 1, 2), T('another bed', 'ship-medbed', 1, 2), locker('medicine')], ['medical-bay', T('a better bed', 'ship-medbed', 1, 2), console_('medical scanners')]],
  greenhouse: [['greenhouse', plant('plants'), plant('more plants'), T('flowers', 'nature-flowers')], ['greenhouse', plant('more plants'), T('flowers', 'nature-flowers')]], cryostasis: [['cryostasis', T('a chamber', 'ship-cryo', 1, 2)]], 'smuggler-holds': [['smuggler-holds', crate('a hidden hold')]],
  teleporters: [['teleporters', console_('teleporter controls'), T('the pad', 'ship-teleporter', 2, 2)], ['teleporters', tank('a booster')]], organic: [['organic', T('something that beats', 'ship-lost-growth', 2, 2), T('more of it', 'ship-lost-growth', 2, 2)]],
};
const FEW = 12, stepOf = (id, n) => { const l = STEPS[id]; return l ? l[Math.min(n, l.length) - 1] : null; };
/** What the next step of a part brings, in words. n: the step it would be. has: the rooms the ship has already. */
export function brings(id, n, has = new Set()) { const s = stepOf(id, n); if (!s) return ''; const [room, ...things] = s, name = ROOMS[room][0], what = things.map(t => t.name).join(' and '); return has.has(room) || room === 'mess' || room === 'airlock' ? `${what}, in ${/^The /.test(name) ? name.toLowerCase() : `the ${name}`}` : `a room of its own: ${name}`; }
/** Rooms that are only for living in, by the size of the ship: the bigger, the longer the list. */
const LIVING = { light: ['quarters', 'mess', 'airlock', 'washroom', 'lounge', 'storage'], medium: ['hold', 'workshop', 'classroom', 'gym', 'lookout', 'guest'], heavy: ['quarters-2', 'captain', 'bighold', 'library', 'cinema', 'pool', 'garden', 'brig', 'galley'] };
const bed = T('a bunk', 'ship-bunk', 1, 2), stool = T('a stool', 'ship-stool'), table = T('a table', 'ship-mess', 3, 2), big = T('cargo', 'ship-cargo', 2, 2), H = (n, k, w = 1, h = 1) => T(n, `house-${k}`, w, h), sofa = H('a sofa', 'sofa', 2, 1), books = H('books', 'books', 2, 1), desk = H('a desk', 'desk', 2, 1), chair = H('a chair', 'chair');
const EXTRA = {
  washroom: ['Washroom', 'house-bathroom', [H('a toilet', 'toilet'), H('a sink', 'sink'), H('a bath', 'bath', 1, 2)]], lounge: ['Lounge', 'house-red', [sofa, sofa, H('a plant', 'plant')]], storage: ['Storage', 'ship-hold', [crate('crates'), crate('crates'), locker('a locker')]],
  hold: ['Cargo hold', 'ship-hold', [big, big, crate('a crate')]], workshop: ['Workshop', 'ship-grating', [console_('a workbench'), crate('spare parts'), locker('tools')]], classroom: ['Classroom', 'house-boards', [desk, chair, desk, chair]], gym: ['Gym', 'ship-tread', [T('a bench', 'city-bench', 2, 1), locker('a locker'), locker('a locker')]], lookout: ['Lookout', 'house-blue', [seat('a seat'), seat('a seat'), H('a plant', 'plant')]], guest: ['Guest cabin', 'house-boards', [H('a big bed', 'bed2', 2, 2), locker('a locker')]],
  'quarters-2': ['More crew quarters', '', [bed, bed, bed, bed, locker('a locker')]], captain: ['Captain’s cabin', 'house-parquet', [H('a big bed', 'bed2', 2, 2), desk, chair]], bighold: ['Big cargo hold', 'ship-hold', [big, big, big, big, crate('a crate')]], library: ['Library', 'house-parquet', [books, books, books, H('an armchair', 'armchair')]], cinema: ['Cinema', 'house-red', [sofa, sofa, sofa, console_('the projector')]], pool: ['Swimming pool', '~', []], garden: ['Garden', ',', [T('a tree', 'nature-pine', 2, 2), plant('a bush'), T('flowers', 'nature-flowers'), T('a bench', 'city-bench', 2, 1)]], brig: ['Brig', 'ship-grating', [bed, H('a toilet', 'toilet')]], galley: ['Galley', 'house-checker', [H('a stove', 'stove'), H('a sink', 'sink'), locker('a cupboard'), table]],
};
/** Furniture to put anywhere, by size as well: [name, thing]. */
const LOOSE = { light: [seat('Seat'), T('Stool', 'ship-stool'), locker('Locker'), crate('Crate'), T('Bunk', 'ship-bunk', 1, 2), H('Plant', 'plant'), console_('Controls')], medium: [H('Sofa', 'sofa', 2, 1), H('Armchair', 'armchair'), H('Desk', 'desk', 2, 1), H('Bookcase', 'books', 2, 1), T('Table', 'ship-mess', 3, 2), T('Vending machine', 'city-vending'), H('Floor lamp', 'floorlamp')], heavy: [T('Big crate', 'ship-cargo', 2, 2), H('Piano', 'piano', 2, 2), H('Big bed', 'bed2', 2, 2), H('Fireplace', 'hearth', 2, 1), T('Tree', 'nature-pine', 2, 2), H('Gramophone', 'gramophone')] };
const upTo = (o, size) => (size === 'light' ? ['light'] : size === 'heavy' ? ['light', 'medium', 'heavy'] : ['light', 'medium']).flatMap(k => o[k]);
export const furniture = size => upTo(LOOSE, size), thingOf = kind => Object.values(LOOSE).flat().find(t => t.kind === kind) || null;
/** The rooms of a new ship that nobody has touched yet. */
export const STARTS = { light: ['quarters', 'mess', 'airlock'], medium: ['quarters', 'mess', 'airlock', 'hold'], heavy: ['quarters', 'mess', 'airlock', 'bighold', 'captain', 'washroom'] };
export const isHall = id => /^corridor-\d+$/.test(id);
/**
 * Every room this ship can have: [{ id, name, floor, things, need, from }]. need: something of the ship's sheet is in it, so it has to be aboard; from: those parts.
 * parts: shipOf().parts. fit: what the crew chose (stuff: furniture added to a room, names).
 */
export function modulesOf(parts, { size = '', crew = 4, fit = null } = {}) {
  const out = new Map(), open = id => { if (!out.has(id)) out.set(id, { id, name: ROOMS[id][0], floor: ROOMS[id][1], things: [], need: false, from: [] }); return out.get(id); };
  open('cockpit').need = true; open('engines').need = true;
  const beds = Math.max(2, Math.min(8, crew)); open('quarters').things.push(...Array(beds).fill(bed), locker('a locker'), locker('a locker')); open('mess').things.push(table, stool, stool); open('airlock');
  for (const p of parts) for (let n = 1; n <= Math.min(p.now || 0, FEW); n++) { const s = stepOf(p.id, n); if (!s) continue; const m = open(s[0]); m.things.push(...s.slice(1).map(t => ({ ...t, part: true }))); m.need = true; if (!m.from.includes(p.part?.name || p.id)) m.from.push(p.part?.name || p.id); }
  for (const id of upTo(LIVING, size)) if (EXTRA[id]) out.set(id, { id, name: EXTRA[id][0], floor: EXTRA[id][1], things: [...EXTRA[id][2]], need: false, from: [] });
  // a living room of a bigger ship stays when the ship is made smaller, as long as it's on the plan
  for (const id of Object.keys(fit?.at || {})) if (!out.has(id)) { if (EXTRA[id]) out.set(id, { id, name: EXTRA[id][0], floor: EXTRA[id][1], things: [...EXTRA[id][2]], need: false, from: [] }); else if (isHall(id)) out.set(id, { id, name: 'Corridor', floor: 'ship-tread', things: [], need: false, from: [] }); }
  for (const m of out.values()) { m.plain = m.name; if (fit?.names?.[m.id]) m.name = fit.names[m.id]; m.things.push(...(fit?.stuff?.[m.id] || []).map(thingOf).filter(Boolean)); m.things.sort((a, b) => (b.part ? 1 : 0) - (a.part ? 1 : 0)); } return [...out.values()];
}
const same = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** What the ship's sheet asks for and the plan doesn't have. has: the plan's rooms as "id|name" (savePlan). A room drawn by hand counts by its name. Empty: good to fly. The shape doesn't matter. */
export const missing = (mods, has) => { const ids = new Set(has.map(x => x.split('|')[0])), names = new Set(has.map(x => same(x.slice(x.indexOf('|') + 1)))); return mods.filter(m => m.need && !ids.has(m.id) && !names.has(same(m.name)) && !names.has(same(m.plain))); };
