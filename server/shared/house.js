// House planner (RS3): wat je op jouw levels bouwt in je player-owned house, wat het kost en waar het staat.
// Levels, materialen en teleports van de RuneScape Wiki, december 2026 (na de huis-update van 13 juli 2026).
// De wiki geeft geen maten van meubels: de vakken op de plattegrond zijn een schatting met speling.
export const PLOT = 48, ROOM_COST = 1000, MAX_LEVEL = 120;
export const GOALS = ['alles', 'pvm', 'skill', 'clue'];
// [naam, x, y] linksboven, elk 8 bij 8, tellend vanaf 1
export const ROOMS = [['aquarium', 13, 9], ['prep', 21, 9], ['store', 29, 9], ['capes', 13, 17], ['refill', 29, 17]];
export const LAYOUTS = ['klein', 'skill'];
// Een kamer per skill: 16 kamers rond een portal in het midden, met de menagerie en de tuin buiten. out = buiten, cat = zoals RS3 de skills indeelt
const Z = (id, x, y, cat, skill = null, w = 8, h = 8, out = false) => ({ id, x, y, w, h, cat, skill, out });
export const ZONES = [
  Z('store', 5, 1, 'hub'), Z('capes', 13, 1, 'hub'), Z('refill', 21, 1, 'hub'), Z('prep', 29, 1, 'hub'), Z('portal', 21, 9, 'hub', null, 8, 10, true), Z('pets', 9, 9, 'out', null, 12, 10, true), Z('garden', 29, 9, 'out', null, 12, 10, true),
  Z('smith', 15, 21, 'art', 'Smithing'), Z('craft', 7, 21, 'art', 'Crafting'), Z('cook', 15, 31, 'art', 'Cooking'), Z('con', 7, 31, 'art', 'Construction'),
  Z('combat', 27, 21, 'com', 'Attack'), Z('magic', 35, 21, 'com', 'Magic'), Z('pray', 27, 31, 'com', 'Prayer'), Z('summ', 35, 31, 'com', 'Summoning'),
  Z('fish', 15, 41, 'gat', 'Fishing'), Z('farm', 7, 41, 'gat', 'Farming'), Z('dung', 27, 41, 'sup', 'Dungeoneering'), Z('slay', 35, 41, 'sup', 'Slayer'),
];
export const DOORS_SKILL = [[24, 8, 'h'], [16, 8, 'h'], [32, 8, 'h'], [12, 4, 'v'], [20, 4, 'v'], [28, 4, 'v'], ...[24, 34, 44].flatMap((y) => [22, 14, 26, 34].map((x) => [x, y, 'v']))];
export const PORTAL_SKILL = [24, 13, 2, 2];
// Zoveel kamers mag je op dit level hebben
export const roomLimit = (l) => (l >= 120 ? 25 : l >= 90 ? 20 : l >= 60 ? 15 : l >= 30 ? 10 : 5);
export const SKILL_ROOMS = ZONES.filter((z) => !z.out).length, SKILL_LEVEL = 90;
export const DOORS = [[20, 20, 'v'], [28, 20, 'v'], [24, 16, 'h'], [16, 16, 'h'], [32, 16, 'h'], [20, 12, 'v'], [28, 12, 'v']];
export const PORTAL = [24, 25, 2, 2];

// t = versies van laag naar hoog: n naam, l Construction, m materialen, add = bouwt voort op de vorige versie
// k = soort (kleur op de kaart), g = doelen, at = [x, y, breedte, hoogte] per stuk, req = andere eis
export const FURNITURE = [
  { id: 'nexus', k: 'tp', g: 'alles', at: [[21, 22, 3, 3]], t: [
    { n: 'Portal nexus', l: 74, slots: 5, m: { 'Marble block': 4 } }, { n: 'Greater portal nexus', l: 84, slots: 10, m: { 'Marble block': 8, 'Gold leaf': 2 } },
    { n: 'Master portal nexus', l: 94, slots: 15, m: { 'Magic stone': 2, 'Gold leaf': 2 } }, { n: 'Grandmaster portal nexus', l: 104, slots: 43, m: { 'Magic stone': 5, 'Gold leaf': 5, 'Marble block': 5 } }] },
  { id: 'box', k: 'tp', g: 'alles', at: [[27, 22, 2, 1]], t: [
    { n: 'Basic jewellery box', l: 81, m: { 'Mahogany plank': 3, 'Gold leaf': 1, 'Ring of duelling (8)': 3, 'Games necklace (8)': 3, 'Ring of respawn (new)': 3 } },
    { n: 'Fancy jewellery box', l: 86, add: true, m: { 'Mahogany plank': 2, 'Gold leaf': 2, 'Combat bracelet (4)': 5, 'Enlightened amulet (new)': 5, 'Skills necklace (4)': 5 } },
    { n: 'Ornate jewellery box', l: 91, add: true, m: { 'Mahogany plank': 2, 'Gold leaf': 2, 'Amulet of glory (4)': 7, 'Ring of slaying (8)': 7, 'Ring of Wealth (4)': 7 } }] },
  { id: 'fairy', k: 'tp', g: 'alles', at: [[26, 25, 3, 3]], file: 'Fairy ring (furniture, scenery).png', t: [{ n: 'Fairy ring', l: 85, m: { 'Bittercap mushroom': 10, 'Fairy enchantment': 1 } }] },
  { id: 'tree', k: 'tp', g: 'skill clue', at: [[21, 26, 3, 3]], req: ['Farming', 83], file: 'Spirit tree (furniture, scenery).png', t: [{ n: 'Spirit tree', l: 75, m: { 'Spirit sapling': 1 } }] },
  { id: 'seren', k: 'tp', g: 'skill clue', at: [[26, 29, 2, 2]], quest: "Plague's End", t: [{ n: 'Seren teleport stone', l: 85, m: { 'Corrupted ore': 1000, 'Cleansing crystal': 10, 'Attuned crystal teleport seed': 1 } }] },
  { id: 'stand', k: 'tp', g: 'alles', at: [[13, 17, 2, 2], [13, 19, 2, 2], [13, 21, 2, 2], [13, 23, 2, 2], [16, 23, 2, 2]], t: [{ n: 'Mahogany gilded cape stand', l: 85, m: { 'Mahogany plank': 2, 'Gold leaf': 1 } }] },
  { id: 'altar', k: 'pv', g: 'alles', at: [[29, 17, 3, 2]], plan: true, file: 'Altar of war (furniture, scenery).png', t: [{ n: 'Altar of war', l: 75, m: { 'Stone of binding': 3, 'Magic stone': 2, 'Gold leaf': 2 } }] },
  { id: 'cauldron', k: 'pv', g: 'alles', at: [[35, 17, 2, 2], [35, 19, 2, 2], [35, 21, 2, 2], [35, 23, 2, 2], [33, 23, 2, 2]], t: [
    { n: 'Basic potion cauldron', l: 80, min: 12, m: { 'Bane bar': 5, 'Blood rune': 25, 'Eye of newt': 1 } }, { n: 'Bubbling potion cauldron', l: 95, min: 30, m: { 'Bane bar': 10, 'Gold leaf': 4, 'Blood rune': 50, 'Eye of newt': 1 } },
    { n: 'Arcane potion cauldron', l: 110, min: 60, m: { 'Bane bar': 15, 'Magic stone': 3, 'Soul rune': 25, 'Eye of newt': 1 } }] },
  { id: 'zaros', k: 'pv', g: 'pvm', at: [[23, 9, 4, 2]], plan: true, file: 'Zaros altar (furniture, scenery).png', t: [{ n: 'Zaros altar', l: 105, m: { 'Marble block': 2, 'Gold leaf': 2, 'Magic stone': 3, 'Stone of binding': 3, 'Zarosian insignia': 4, 'Imperial steel': 8 } }] },
  { id: 'dummy', k: 'pv', g: 'pvm', at: [[21, 15, 2, 2]], t: [{ n: 'Combat dummy', l: 30, m: { Plank: 3 } }] },
  { id: 'repair', k: 'pv', g: 'pvm', at: [[27, 9, 2, 2]], t: [{ n: 'Armour repair stand', l: 55, m: { 'Oak plank': 8, 'Limestone brick': 1 } }] },
  { id: 'scope', k: 'sk', g: 'skill', at: [[23, 30, 2, 2]], t: [
    { n: 'Wooden telescope', l: 44, min: 24, m: { 'Oak plank': 2, 'Molten glass': 1 } }, { n: 'Teak telescope', l: 64, min: 9, m: { 'Teak plank': 2, 'Molten glass': 1 } }, { n: 'Mahogany telescope', l: 84, min: 2, m: { 'Mahogany plank': 2, 'Molten glass': 1 } }] },
  { id: 'chest', k: 'op', g: 'clue', at: [[31, 9, 3, 2]], t: [
    { n: 'Oak treasure chest', l: 48, m: { 'Oak plank': 2 } }, { n: 'Teak treasure chest', l: 66, m: { 'Teak plank': 2 } }, { n: 'Mahogany treasure chest', l: 84, m: { 'Mahogany plank': 2 } }, { n: 'Eternal treasure chest', l: 101, m: { 'Eternal plank': 2 } }] },
  { id: 'case', k: 'op', g: 'clue', at: [[35, 9, 2, 1]], t: [{ n: 'Oak armour case', l: 46, m: { 'Oak plank': 3 } }, { n: 'Teak armour case', l: 64, m: { 'Teak plank': 3 } }, { n: 'Mahogany armour case', l: 82, m: { 'Mahogany plank': 3 } }] },
  { id: 'wardrobe', k: 'op', g: 'clue', at: [[35, 11, 2, 1]], t: [
    { n: 'Oak magic wardrobe', l: 42, m: { 'Oak plank': 4 } }, { n: 'Teak magic wardrobe', l: 60, m: { 'Teak plank': 4 } }, { n: 'Mahogany magic wardrobe', l: 78, m: { 'Mahogany plank': 4 } }, { n: 'Marble magic wardrobe', l: 96, m: { 'Marble block': 1 } }] },
  { id: 'dress', k: 'op', g: 'clue', at: [[35, 13, 2, 1]], t: [{ n: 'Oak fancy dress box', l: 44, m: { 'Oak plank': 2 } }, { n: 'Teak fancy dress box', l: 62, m: { 'Teak plank': 2 } }, { n: 'Mahogany fancy dress box', l: 80, m: { 'Mahogany plank': 2 } }] },
  { id: 'book', k: 'op', g: 'clue', at: [[35, 15, 2, 1]], t: [{ n: 'Oak bookcase', l: 29, m: { 'Oak plank': 3 } }] },
  { id: 'capes', k: 'op', g: 'clue', at: [[18, 17, 2, 1]], t: [{ n: 'Oak cape store', l: 54, m: { 'Oak plank': 4 } }, { n: 'Marble cape store', l: 90, m: { 'Marble block': 1 } }] },
  { id: 'bath', k: 'sk', g: 'skill', at: [[13, 9, 3, 3]], file: 'Bathysphere (surface, scenery).png', t: [{ n: 'Bathysphere', l: 63, m: { Fishbowl: 1, 'Bronze bar': 5, Porthole: 5, 'Telescope lenses': 5 } }] },
  { id: 'suit', k: 'sk', g: 'skill clue', at: [[17, 9, 2, 1]], t: [{ n: 'Salvage hunter diving suit', l: 80, m: { 'Bronze bar': 5, Fishbowl: 1, 'Telescope lenses': 1 } }] },
  { id: 'prawn', k: 'sk', g: 'skill', at: [[13, 14, 2, 2]], t: [{ n: 'Boutique prawnbroker', l: 81, m: { 'Mahogany plank': 8, Porthole: 1 } }] },
];
// Alleen in het huis met een kamer per skill. g 'sier' = voor de gezelligheid, telt alleen mee bij Alles
const X = (id, n, l, g, k, m, at, o = {}) => ({ id, k, g, at, only: 'skill', t: [{ n, l, m }], ...o });
const deco = (n) => `${n} (furniture, scenery).png`;
export const EXTRA_FURNITURE = [
  X('toys', 'Oak toy box', 50, 'sier', 'op', { 'Oak plank': 2 }, [[11, 8, 2, 1]]),
  X('misc', 'Miscellania table', 60, 'skill', 'sk', { Plank: 3, 'Steel nails': 3 }, [[29, 7, 3, 2]], { quest: 'Royal Trouble', file: deco('Miscellania table') }), X('ports', 'Ports table', 60, 'skill', 'sk', { Plank: 3, 'Steel nails': 3 }, [[34, 7, 3, 2]], { plan: true, file: deco('Ports table') }),
  { id: 'pets', k: 'bu', g: 'sier', only: 'skill', at: [[10, 11, 4, 4]], t: [{ n: 'Oak pet house', l: 37, max: 5, m: { 'Oak plank': 4 } }, { n: 'Teak pet house', l: 52, max: 10, m: { 'Teak plank': 4 } }, { n: 'Mahogany pet house', l: 67, max: 15, m: { 'Mahogany plank': 4 } }, { n: 'Natural pet house', l: 92, max: 30, m: { 'Mahogany plank': 4, 'Magic stone': 1 } }] },
  X('pond', 'Small fountain', 71, 'sier', 'bu', { 'Marble block': 1 }, [[15, 12, 2, 2]]), X('willow', 'Willow tree', 30, 'sier', 'bu', { 'Bagged willow tree': 1 }, [[18, 9, 3, 3], [10, 16, 2, 2]], { file: deco('Willow tree') }), X('bench', 'Teak bench', 38, 'sier', 'bu', { 'Teak plank': 4 }, [[17, 15, 3, 1]]),
  X('posh', 'Posh fountain', 81, 'sier', 'bu', { 'Marble block': 3 }, [[33, 12, 4, 4]]), X('magictree', 'Magic tree', 75, 'sier', 'bu', { 'Bagged magic tree': 1 }, [[38, 9, 3, 3]], { file: deco('Magic tree') }), X('yew', 'Yew tree', 60, 'sier', 'bu', { 'Bagged yew tree': 1 }, [[29, 9, 3, 3]], { file: deco('Yew tree') }),
  X('roses', 'Roses', 76, 'sier', 'bu', { 'Bagged roses': 1 }, [[30, 14, 2, 2], [33, 17, 2, 2]], { file: deco('Roses') }), X('sun', 'Sunflower', 66, 'sier', 'bu', { 'Bagged sunflower': 1 }, [[34, 9, 2, 2]], { file: deco('Sunflower') }), X('trellis', 'Trellis archway (large)', 65, 'sier', 'bu', { 'Mahogany plank': 8, 'Steel bar': 4 }, [[29, 12, 2, 2]]),
  X('whet', 'Whetstone', 35, 'skill', 'sk', { 'Oak plank': 4, 'Limestone brick': 1 }, [[20, 21, 3, 2]]),
  X('clock', "Clockmaker's bench 4", 42, 'skill', 'sk', { 'Oak plank': 16, 'Molten glass': 6 }, [[7, 21, 3, 2]]), X('easel', 'Shield painting easel', 41, 'skill', 'sk', { 'Oak plank': 4 }, [[12, 21, 2, 2]]), X('plume', 'Helmet pluming stand', 16, 'skill', 'sk', { 'Oak plank': 2 }, [[7, 27, 2, 2]]), X('banner', 'Banner making stand', 66, 'skill', 'sk', { 'Oak plank': 8, 'Bolt of cloth': 2 }, [[10, 27, 2, 2]]),
  X('tools3', 'Tool storage 3', 35, 'skill', 'sk', { 'Oak plank': 3 }, [[13, 28, 1, 1]]), X('tools4', 'Tool storage 4', 44, 'skill', 'sk', { 'Oak plank': 3 }, [[14, 28, 1, 1]]),
  X('range', 'Fancy range', 42, 'skill', 'sk', { 'Steel bar': 8 }, [[15, 31, 3, 2]]), X('sink', 'Sink', 47, 'skill', 'sk', { 'Steel bar': 15 }, [[19, 31, 2, 2]], { file: deco('Sink') }), X('larder', 'Teak larder', 45, 'skill', 'sk', { 'Teak plank': 8, 'Bolt of cloth': 2 }, [[21, 31, 2, 2]]), X('shelves', 'Teak shelves 3', 67, 'skill', 'sk', { 'Teak plank': 3, 'Soft clay': 6 }, [[17, 38, 2, 1]]),
  X('work', 'Reinforced steel framed workbench', 62, 'skill', 'sk', { 'Oak plank': 8, 'Steel bar': 6 }, [[8, 31, 4, 2]]), X('tools1', 'Tool storage 1', 15, 'skill', 'sk', { 'Oak plank': 2 }, [[7, 38, 1, 1]]), X('tools2', 'Tool storage 2', 25, 'skill', 'sk', { 'Oak plank': 2 }, [[9, 38, 1, 1]]), X('tools5', 'Tool storage 5', 55, 'skill', 'sk', { 'Oak plank': 3 }, [[10, 41, 2, 2]]),
  X('eagle', 'Mahogany eagle lectern', 67, 'skill clue', 'sk', { 'Mahogany plank': 2, 'Gold leaf': 1 }, [[36, 21, 2, 2]]), X('demon', 'Mahogany demon lectern', 67, 'skill', 'sk', { 'Mahogany plank': 2, 'Gold leaf': 1 }, [[40, 21, 2, 2]]), X('crystal', 'Crystal of power', 66, 'skill', 'sk', { 'Mahogany plank': 2, 'Unpowered orb': 1, 'Gold leaf': 2 }, [[38, 27, 2, 2]]),
  X('gilded', 'Gilded altar', 75, 'skill', 'sk', { 'Marble block': 2, 'Bolt of cloth': 2, 'Gold leaf': 4 }, [[29, 31, 4, 2]]), X('burner', 'Marble incense burners', 69, 'skill', 'sk', { 'Marble block': 1, 'Steel bar': 1 }, [[28, 31, 1, 1], [33, 31, 1, 1]], { file: 'Marble incense burners (unlit, scenery).png' }),
  X('obelisk', 'Small obelisk', 41, 'pvm skill', 'pv', { 'Marble block': 1, 'Spirit shards': 1000, 'Gold charm': 10, 'Green charm': 10, 'Crimson charm': 10, 'Blue charm': 10 }, [[37, 32, 3, 3]], { file: deco('Small obelisk') }),
  X('marker', 'Ritual marker', 75, 'skill', 'tp', { 'Marble block': 4 }, [[30, 45, 3, 3]], { plan: true, file: deco('Ritual marker') }), X('mount', 'Large wall mount', 65, 'sier', 'op', { 'Mahogany plank': 3 }, [[36, 41, 2, 2], [40, 41, 2, 2]]),
];
// Waar de gewone meubels staan als elke skill een eigen kamer heeft
export const SKILL_AT = {
  nexus: [[21, 12, 3, 3]], box: [[27, 12, 2, 1]], fairy: [[26, 14, 3, 3]], tree: [[21, 15, 3, 3]], seren: [[21, 9, 2, 2]], altar: [[26, 9, 3, 2]], stand: [[13, 1, 2, 2], [16, 1, 2, 2], [19, 1, 2, 2], [13, 7, 2, 2], [19, 7, 2, 2]], cauldron: [[21, 1, 2, 2], [24, 1, 2, 2], [27, 1, 2, 2], [21, 7, 2, 2], [27, 7, 2, 2]],
  zaros: [[31, 1, 4, 2]], dummy: [[30, 22, 3, 2]], repair: [[16, 21, 2, 2]], scope: [[38, 15, 2, 2]], chest: [[7, 1, 3, 2]], case: [[5, 1, 2, 1]], wardrobe: [[11, 1, 2, 1]], dress: [[8, 8, 2, 1]], book: [[5, 8, 2, 1]], capes: [[5, 6, 1, 1]], bath: [[15, 46, 3, 3]], suit: [[19, 47, 2, 2]], prawn: [[21, 41, 2, 2]],
};
export const furnitureOf = (layout) => (layout === 'skill' ? [...FURNITURE.map((f) => ({ ...f, at: SKILL_AT[f.id] })), ...EXTRA_FURNITURE] : FURNITURE);
export const zoneOf = (f) => { const [x, y] = f.at[0]; return ZONES.find((z) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h)?.id; };
export const fileOf = (f, n) => f.file || `${n} (scenery).png`;

// Portal nexus: r = runes per keer (× 1.000), l = Magic, q = quest, x = losse unlock. Volgorde = wat het meeste oplevert.
const R = (n, g, l, r, q = null, x = null) => ({ n, g, l, r, q, x });
export const PORTALS = [
  R('God Wars Dungeon', 'pvm', 61, { Fire: 2, Law: 2 }, 'The Mighty Fall'), R('The Heart of Gielinor', 'pvm', 1, { Fire: 2, Law: 2 }), R('Mazcab', 'pvm', 70, { Law: 1, Cosmic: 3, Soul: 1 }, null, 'codex'),
  R('Dareeyak', 'pvm', 78, { Air: 2, Fire: 3, Law: 2 }, 'Desert Treasure'), R('Annakarl', 'pvm', 90, { Law: 2, Blood: 2 }, 'Desert Treasure'),
  R('Trollheim Farm', 'skill', 92, { Water: 10, Law: 3, Astral: 3 }, "My Arm's Big Adventure", 'livid'), R('North Ardougne', 'skill', 76, { Water: 5, Law: 1, Astral: 2 }, 'Lunar Diplomacy', 'livid'), R('South Falador', 'skill', 72, { Air: 2, Law: 1, Astral: 2 }, 'Lunar Diplomacy', 'livid'),
  R('Ourania', 'skill', 71, { Earth: 6, Law: 1, Astral: 2 }, 'Lunar Diplomacy', 'yaga'), R('Marigold Farm', 'skill', 28, { Air: 3, Water: 1, Law: 1 }, 'Wiz Kid'), R('Northern Lost Grove', 'skill', 85, { Nature: 4, Law: 3, Time: 1 }), R('Khazard', 'skill clue', 78, { Water: 4, Law: 2, Astral: 2 }, 'Lunar Diplomacy'),
  R('Barbarian', 'clue', 75, { Fire: 3, Law: 2, Astral: 2 }, 'Lunar Diplomacy'), R('Waterbirth', 'clue', 72, { Water: 1, Law: 1, Astral: 2 }, 'Lunar Diplomacy'), R('Ape Atoll', 'clue', 64, { Water: 2, Fire: 2, Law: 2 }, 'Recipe for Disaster: Freeing King Awowogei'),
  R('South Feldip Hills', 'clue', 10, { Air: 1, Water: 1, Law: 1 }), R('Western Kharazi Jungle', 'clue', 81, { Law: 2, Astral: 3, Time: 1 }, "Legends' Quest"), R('Mountain Camp', 'clue', 83, { Law: 3, Astral: 3, Time: 1 }, 'Lunar Diplomacy'), R('Ice Plateau', 'clue', 89, { Water: 8, Law: 3, Astral: 3 }, 'Lunar Diplomacy'),
];
// Een losse portal kost maar 100 keer de runes in plaats van 1.000 keer. Watchtower is de enige die je niet al gratis hebt.
export const SINGLE = { n: 'Watchtower', frame: { 'Teak plank': 3 }, r: { 'Earth rune': 200, 'Law rune': 200 }, l: 50, magic: 58, q: 'Watchtower' };
// Hier kom je al met een lodestone, of met een jewellery box (box = welke versie, 0 is Basic)
export const FREE = [
  { n: 'Varrock', lode: 'lode_varrock', r: { Air: 3, Fire: 1, Law: 1 } }, { n: 'Falador', lode: 'lode_falador', r: { Air: 3, Water: 1, Law: 1 } }, { n: 'Lumbridge', lode: 'lode_lumbridge', r: { Air: 3, Earth: 1, Law: 1 } }, { n: "Seers' Village", lode: 'lode_seers_village', r: { Air: 5, Law: 1 } },
  { n: 'Taverley', lode: 'lode_taverley', r: { Air: 3, Fire: 1, Law: 1 } }, { n: 'Ardougne', lode: 'lode_ardougne', r: { Water: 2, Law: 2 } }, { n: 'Catherby', lode: 'lode_catherby', r: { Water: 10, Law: 3, Astral: 3 } }, { n: 'Lunar Isle', lode: 'lode_lunar_isle', r: { Earth: 2, Law: 1, Astral: 2 } },
  { n: 'Canifis', lode: 'lode_canifis', r: { Law: 2, Blood: 1 } }, { n: 'Edgeville', lode: 'lode_edgeville', r: { Air: 1, Fire: 1, Law: 2 } }, { n: 'Wendlewick', lode: 'lode_wendlewick', r: { Air: 3, Water: 1, Law: 1 } },
  { n: 'Fishing Guild', box: 1, r: { Water: 8, Law: 3, Astral: 3 } }, { n: 'Grand Exchange', box: 2, r: { Air: 3, Fire: 1, Law: 1 } },
];

// h = Herblore om hem zelf te maken, buy = te koop op de GE, min = minuten per dose
export const POTIONS = {
  eo: { n: 'Elder overload salve', d: 6, f: 'Elder overload salve (6).png', h: 107, min: 6 }, so: { n: 'Supreme overload salve', d: 6, f: 'Supreme overload salve (6).png', h: 99, min: 6 }, os: { n: 'Overload salve', d: 6, f: 'Overload salve (6).png', h: 97, min: 6 }, ov: { n: 'Overload', f: 'Overload (4).png', h: 96, min: 6 },
  pr: { n: 'Super prayer renewal potion', d: 6, f: 'Super prayer renewal potion (6).png', buy: true, h: 96, min: 6 }, af: { n: 'Super antifire', f: 'Super antifire (4).png', buy: true, h: 85, min: 6 },
  sum: { n: 'Summoning renewal', f: 'Summoning renewal (4).png', buy: true, h: 88, min: 6 }, agg: { n: 'Aggression potion', f: 'Aggression potion (4).png', buy: true, h: 82, min: 6 }, anti: { n: 'Extreme antisanguine', f: 'Extreme antisanguine (4).png', buy: true, h: 85, min: 12 }, char: { n: 'Charming potion', f: 'Charming potion (4).png', buy: true, h: 102, min: 6 },
  plus: { n: 'Perfect plus potion', d: 6, f: 'Perfect plus potion (6).png', h: 99, min: 240 }, farm: { n: 'Perfect juju farming potion', f: 'Perfect juju farming potion (4).png', buy: true, h: 77, min: 60 }, mine: { n: 'Perfect juju mining potion', f: 'Perfect juju mining potion (4).png', buy: true, h: 80, min: 60 },
  attr: { n: 'Spirit attraction potion', f: 'Spirit attraction potion (4).png', buy: true, h: 116, min: 15 }, inv: { n: 'Extreme invention', f: 'Extreme invention (4).png', h: 95, min: 6 }, harv: { n: 'Harvest potion', f: 'Harvest potion (4).png', buy: true, h: 95, min: 6 }, sta: { n: 'Stamina potion', f: 'Stamina potion (4).png', h: 77, min: 6 },
};
// 'boost' en 'juju' = de beste die je zelf kunt maken, met anders wat je op de GE koopt
export const CAULDRON = 250; // doses per cauldron
// Hoeveel potions je nodig hebt voor zoveel uur. Meer dan vol kan niet.
export function fillFor(k, hours) { const p = POTIONS[k], d = p.d || 4, doses = Math.min(CAULDRON, Math.ceil(hours * 60 / p.min)); return { d, doses, n: Math.ceil(doses / d), full: doses === CAULDRON, ge: `${p.n} (${d})` }; }
// Ornate jewellery box: de sneltoets per plek (volgorde van de wiki), b = vanaf welke box. De vier van de Ring of slaying hebben er geen.
export const KEYS = [
  ...[['1', "Het's Oasis"], ['2', 'Castle Wars'], ['3', 'Warforge Dig Site'], ['4', 'Fist of Guthix'], ['5', 'Troll Invasion'], ['6', 'Barbarian Outpost'], ['7', "Gamers' Grotto"], ['8', 'Agoroth'], ['9', 'Corporeal Beast'], ['0', 'Burgh de Rott'], ['A', 'Tears of Guthix'], ['B', 'Lumbridge Castle'], ['C', 'Falador Castle'], ['D', 'Camelot'], ['E', 'Soul Wars'], ['F', 'Burthorpe bank']].map(([k, n]) => ({ k, n, b: 0 })),
  ...[['G', "Warriors' Guild"], ['H', "Champions' Guild"], ['I', 'Edgeville Monastery'], ['J', 'Ranging Guild'], ['K', 'The Nexus'], ['L', 'Graveyard of Shadows'], ['M', 'Bandit Camp'], ['N', 'Fishing Guild'], ['O', 'Mining Guild'], ['P', 'Crafting Guild'], ['Q', "Cooks' Guild"], ['R', 'Invention Guild'], ['S', 'Farming Guild'], ['T', 'Runecrafting Guild']].map(([k, n]) => ({ k, n, b: 1 })),
  ...[['U', 'Edgeville bank'], ['V', 'Karamja'], ['W', 'Draynor Village'], ['X', 'Al Kharid'], ['Y', 'Miscellania'], ['Z', 'Grand Exchange'], ['', 'Sumona'], ['', 'Slayer Tower'], ['', 'Fremennik Slayer Dungeon'], ['', "Tarn's Lair"]].map(([k, n]) => ({ k, n, b: 2 })),
];
export const GOOD_KEYS = { pvm: ['8', '9', 'L', 'U', 'F', ''], skill: ['1', 'A', 'S', 'T', 'R', 'O', 'N', 'P', 'Q', 'Y'], clue: ['6', 'V', 'J', '0', 'M', 'W', 'Z', '2'] };
const MIX = { alles: ['boost', 'sum', 'agg', 'juju', 'sta', 'attr'], pvm: ['boost', 'sum', 'agg', 'char', 'anti'], skill: ['juju', 'attr', 'inv', 'harv', 'sta', 'agg'], clue: ['sta', 'boost', 'sum', 'juju', 'agg', 'char'] };
export function potionsFor(goal, herblore) {
  const can = (k) => POTIONS[k].buy || herblore == null || herblore >= POTIONS[k].h;
  const salve = ['eo', 'so', 'os'].find(can), list = [];
  for (const k of MIX[goal]) {
    if (k === 'boost') list.push(...(salve ? [salve] : can('ov') ? ['ov', 'pr'] : ['pr', ...(goal === 'pvm' ? ['af'] : [])]));
    else if (k === 'juju') list.push(...(can('plus') ? ['plus'] : goal === 'skill' ? ['farm', 'mine'] : ['farm']));
    else if (can(k)) list.push(k);
  }
  return list.slice(0, 5);
}

// Welke cape op welke stand, beste eerst. Je hebt hem met deze skill op 99, met alles op 99 (max) of met deze quest.
export const CAPES = [
  { id: 'slayer', n: 'Slayer cape', f: 'Slayer cape detail.png', skill: 'Slayer' }, { id: 'dung', n: 'Dungeoneering cape', f: 'Dungeoneering cape detail.png', skill: 'Dungeoneering' },
  { id: 'max', n: 'Max cape', f: 'Max cape detail.png', max: true }, { id: 'quest', n: 'Quest cape', f: 'Quest Cape detail.png', all: true }, { id: 'legends', n: 'Cape of legends', f: 'Cape of legends detail.png', quest: "Legends' Quest" },
];
// true = heb je, false = nog niet, null = weet tick. niet
export function capeHave(c, { levels, questOf = () => null, questCape = null }) {
  if (c.quest) return questOf(c.quest) == null ? null : questOf(c.quest) === 'done';
  if (c.all) return questCape;
  if (!levels) return null;
  if (c.skill) return (levels[c.skill] || 1) >= 99;
  const all = Object.entries(levels).filter(([k]) => k !== 'Overall'); return all.length > 20 && all.every(([, l]) => l >= 99);
}

export const inGoal = (g, goal) => goal === 'alles' || g === 'alles' || g.split(' ').includes(goal);
const plus = (a, b, k = 1) => { for (const [n, q] of Object.entries(b)) a[n] = (a[n] || 0) + q * k; return a; };

// Alles bij elkaar. have = { id: naam van de versie die er staat }, price = (naam) → GE-prijs of null
export function housePlan({ level = 1, goal = 'alles', levels = null, have = {}, questOf = () => null, questCape = null, lodes = null, price = () => null, planned = {}, layout = 'klein' }) {
  const capes = CAPES.map((c) => ({ ...c, have: capeHave(c, { levels, questOf, questCape }) })), stands = capes.filter((c) => c.have !== false);
  const items = furnitureOf(layout).map((f) => {
    let best = -1; f.t.forEach((t, i) => { if (t.l <= level) best = i; });
    const mine = f.t.findIndex((t) => t.n === have[f.id]), i = Math.max(best, mine), t = i < 0 ? f.t[0] : f.t[i], next = f.t[Math.max(best, mine) + 1] || null;
    const why = best < 0 && mine < 0 ? { skill: 'Construction', level: f.t[0].l } : mine < 0 && f.req && levels && (levels[f.req[0]] || 1) < f.req[1] ? { skill: f.req[0], level: f.req[1] } : mine < 0 && f.quest && questOf(f.quest) != null && questOf(f.quest) !== 'done' ? { quest: f.quest } : mine < 0 && f.id === 'stand' && !stands.length ? { cape: true } : null;
    const q = f.id === 'stand' ? Math.max(1, stands.length) : f.at.length, done = mine >= 0 && mine >= best, mats = {};
    if (!done && !why) for (let k = t.add ? mine + 1 : i; k <= i; k++) plus(mats, Object.fromEntries(Object.entries(f.t[k].m).filter(([n]) => !(planned.mats || {})[`${f.t[k].n}|${n}`])), q);
    return { ...f, zone: layout === 'skill' ? zoneOf(f) : null, at: f.at.slice(0, q), n: t.n, tier: t, l: t.l, i, q, why, next: next && next.l > level ? next : null, done, upgrade: mine >= 0 && !done, was: mine >= 0 ? f.t[mine].n : null, mats, img: fileOf(f, t.n), use: inGoal(f.g, goal) };
  });
  // De jewellery box in drie stappen, met wat je al in je bank hebt
  const boxes = FURNITURE.find((f) => f.id === 'box').t.map((t) => { const mine = FURNITURE.find((f) => f.id === 'box').t.findIndex((x) => x.n === have.box), i = FURNITURE.find((f) => f.id === 'box').t.indexOf(t); return { n: t.n, l: t.l, done: i <= mine, mats: Object.entries(t.m).map(([n, q]) => ({ id: `${t.n}|${n}`, n, q, each: price(n), have: i <= mine || !!(planned.mats || {})[`${t.n}|${n}`] })) }; });
  const by = Object.fromEntries(items.map((x) => [x.id, x])), slots = by.nexus.why ? 0 : by.nexus.tier.slots, box = by.box.why ? -1 : by.box.i;
  const magic = levels?.Magic ?? null, runesOf = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [`${k} rune`, v * 1000]));
  const cost = (m) => Object.entries(m).reduce((a, [n, v]) => a + (price(n) || 0) * v, 0);
  let list = PORTALS.filter((p) => inGoal(p.g, goal)).map((p) => ({ ...p, runes: runesOf(p.r), cost: cost(runesOf(p.r)), why: magic != null && magic < p.l ? { skill: 'Magic', level: p.l } : p.q && questOf(p.q) != null && questOf(p.q) !== 'done' ? { quest: p.q } : null }));
  // Voor alles tegelijk: om en om uit elk doel, zodat een kleine nexus niet vol staat met één soort
  if (goal === 'alles') { const rows = ['pvm', 'skill', 'clue'].map((g) => list.filter((p) => p.g.split(' ')[0] === g)); list = Array.from({ length: Math.max(...rows.map((r) => r.length)) }, (_, k) => rows.map((r) => r[k]).filter(Boolean)).flat(); }
  const open = list.filter((p) => !p.why), portals = open.slice(0, slots), later = [...open.slice(slots), ...list.filter((p) => p.why)];
  const free = FREE.filter((x) => (x.lode ? lodes == null || lodes.includes(x.lode) : box >= x.box)).map((x) => ({ ...x, cost: cost(runesOf(x.r)) }));
  const set = planned.portals || {}, build = items.filter((x) => x.use && !x.why), furniture = build.reduce((a, x) => plus(a, x.mats), {}), runes = portals.filter((p) => !set[p.n]).reduce((a, p) => plus(a, p.runes), {});
  const buy = Object.entries(plus(plus({}, furniture), runes)).map(([n, q]) => ({ n, q, each: price(n), total: price(n) == null ? null : price(n) * q }));
  return {
    items, build, boxes, box, single: { ...SINGLE, cost: Object.entries(SINGLE.r).reduce((a, [n, v]) => a + (price(n) || 0) * v, 0) }, locked: items.filter((x) => x.use && x.why), capes, slots, portals, later, free, saved: free.reduce((a, x) => a + x.cost, 0), potions: by.cauldron.why ? [] : potionsFor(goal, levels ? levels.Herblore ?? 1 : null), sip: by.cauldron.why ? 0 : by.cauldron.tier.min,
    shop: buy.filter((b) => b.total != null).sort((a, b) => b.total - a.total), self: buy.filter((b) => b.total == null), cost: { furniture: cost(furniture), runes: cost(runes), total: cost(furniture) + cost(runes) },
    next: items.filter((x) => x.use).flatMap((x) => (x.why?.skill === 'Construction' ? [{ n: x.n, l: x.why.level, img: x.img, first: true }] : x.next && !x.why ? [{ n: x.next.n, l: x.next.l, img: fileOf(x, x.next.n) }] : [])).sort((a, b) => a.l - b.l),
  };
}
