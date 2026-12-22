// De boss-ladder voor RS3. Volgorde is een inschatting van makkelijk naar zwaar; level, life points en eisen komen van de
// RuneScape Wiki (gecontroleerd in december 2026). Geen eis gevonden = geen `req`: dat betekent niet dat een boss makkelijk is.
//   page: pagina met de droptabel, grp: welke versies tellen mee ('' = voor elke versie), ev: false = opbrengst hangt af van
//   enrage of mechanics en is dus niet eerlijk uit te rekenen, imm: stijlen waar hij immuun voor is, only: enige stijl die werkt,
//   almost: de immuniteit is bijna volledig, split: met deze stijlen heb je een tweede stijl nodig
// Waar je een boss vindt (Bucket:Coordinates en de kaart op de wiki): ingang of plek, en hoe je er komt
const at = (x, y, where, way, extra = {}) => ({ loc: { x, y, plane: 0, mapId: -1, ...extra }, where, ...(way ? { way } : {}) });
const GWD = at(2915, 3741, 'God Wars Dungeon');
const HEART = at(3378, 2881, 'Heart of Gielinor');
const EGWD = at(3332, 3452, 'Elder God Wars Dungeon');
const WATERBIRTH = at(2522, 3740, 'Waterbirth Island', 'Neem vanuit Rellekka de boot naar Waterbirth Island en ga daar de dungeon in');
const NORMAL = ['', 'Normal', 'Normal mode', 'Normal mode,Hard mode'];
const boss = (key, n, lv, lp, x = {}) => ({ key, n, page: n, img: `${n}.png`, lv, lp, grp: NORMAL, ...x });
export const RS3_BOSSES = [
  boss('mole', 'Giant mole', 230, 78000, { ...at(2985, 3384, 'Falador Park', 'Kruip in het westen van Falador Park door de plantenwortels naar beneden') }),
  boss('kbd', 'King Black Dragon', 276, 45000, { grp: ['', 'Members'], ...at(3017, 3849, 'de Wilderness', 'De ingang ligt diep in de Wilderness. Neem niets mee wat je niet kwijt wilt') }),
  boss('kq', 'Kalphite Queen', 333, 40000, { split: ['Melee', 'Ranged', 'Magic'], ...at(3226, 3109, 'de Kalphite Hive', 'Ga in de hive naar de onderste kamer') }),
  boss('rex', 'Dagannoth Rex', 303, 35000, { imm: ['Melee', 'Ranged', 'Necromancy'], ...WATERBIRTH }),
  boss('prime', 'Dagannoth Prime', 303, 35000, { imm: ['Melee', 'Magic', 'Necromancy'], ...WATERBIRTH }),
  boss('supreme', 'Dagannoth Supreme', 303, 35000, { imm: ['Magic', 'Ranged', 'Necromancy'], ...WATERBIRTH }),
  boss('hermod', 'Hermod, the Spirit of War', 732, 200000, { s: 'Hermod', quests: ['The Spirit of War'], only: 'Necromancy', ...at(1037, 1786, 'de Well of Souls, City of Um', 'Ga naar de City of Um en loop daar naar de Well of Souls', { plane: 1, mapId: 742 }) }),
  boss('graardor', 'General Graardor', 624, 40000, { req: { Strength: 70 }, kc: 40, imm: ['Ranged'], almost: 1, ...GWD }),
  boss('zilyana', 'Commander Zilyana', 596, 60000, { req: { Agility: 70 }, kc: 40, noBoost: 1, ...GWD }),
  boss('kree', "Kree'arra", 580, 75000, { req: { Ranged: 70 }, kc: 40, imm: ['Melee'], ...GWD }),
  boss('kril', "K'ril Tsutsaroth", 650, 55000, { req: { Constitution: 70 }, kc: 40, ...GWD }),
  boss('qbd', 'Queen Black Dragon', 900, 100000, { req: { Summoning: 60 }, solo: 1, ...at(2993, 3238, 'de Grotworm Lair', 'Ga helemaal naar de onderste verdieping') }),
  boss('corp', 'Corporeal Beast', 785, 100000, { quests: ["Summer's End"], ...at(3212, 3783, 'de Wilderness', 'De ingang van zijn lair ligt in de Wilderness. Neem niets mee wat je niet kwijt wilt') }),
  boss('osseous', 'Osseous', 888, 350000, { req: { Necromancy: 70, Archaeology: 30 }, quests: ['Osseous Rex'], imm: ['Melee', 'Ranged', 'Magic'], almost: 1, ...at(4027, 4261, 'de Rex Matriarch lair, Anachronia', 'Neem de teleportation device in de spirit grove op Anachronia') }),
  boss('helwyr', 'Helwyr', 1000, 200000, { req: { Magic: 80 }, ...HEART }),
  boss('vindicta', 'Vindicta & Gorvek', 1000, 200000, { s: 'Vindicta', img: 'Vindicta.png', req: { Attack: 80 }, ...HEART }),
  boss('gregorovic', 'Gregorovic', 1000, 200000, { req: { Prayer: 80 }, ...HEART }),
  boss('furies', 'The Twin Furies', null, null, { s: 'Twin Furies', img: 'Nymora, the Vengeful.png', req: { Ranged: 80 }, ...HEART }),
  boss('magister', 'The Magister', 899, 200000, { req: { Slayer: 95 }, need: 'Een key to the Crossing per poging', ...at(3291, 2709, 'de Sophanem Slayer Dungeon') }),
  boss('kk', 'Kalphite King', 2500, 260000, { img: 'Kalphite King (Melee).png', ...at(3235, 2858, 'de Exiled Kalphite Hive') }),
  boss('nex', 'Nex', 1001, 200000, { ...GWD, way: 'Nex zit in de Ancient Prison, achter in de God Wars Dungeon' }),
  boss('araxxor', 'Araxxor', 2500, 100000, { page: 'Araxxi', ev: false, where: 'de Araxyte Hive', way: 'De hive ligt ten zuidoosten van Port Phasmatys. Ga door de westpoort van Port Phasmatys, of neem met 92 Agility de shortcut' }),
  boss('glacor', 'Arch-Glacor', 7000, 65000, { ev: false, ...EGWD }),
  boss('kerapac', 'Kerapac, the bound', 3000, 200000, { s: 'Kerapac', ...EGWD }),
  boss('raksha', 'Raksha, the Shadow Colossus', 6000, 800000, { s: 'Raksha', need: 'Toegang tot Anachronia en een korte quest', where: 'Anachronia' }),
  boss('telos', 'Telos, the Warden', 2000, 400000, { s: 'Telos', req: { Attack: 80, Prayer: 80, Magic: 80, Ranged: 80 }, need: 'Een ancient sigil om de eerste keer binnen te komen', ev: false, ...HEART }),
  boss('vorago', 'Vorago', 10000, 250000, { ...at(2973, 3434, 'de Borehole') }),
  boss('rasial', 'Rasial, the First Necromancer', 8462, 800000, { s: 'Rasial', req: { Necromancy: 95, Archaeology: 86, Dungeoneering: 77, Magic: 66, Prayer: 40 }, quests: ['Alpha vs Omega'], only: 'Necromancy', solo: 1, ...at(863, 1763, "Rasial's Citadel, City of Um", "Ga naar de City of Um en vandaar naar Rasial's Citadel", { plane: 1, mapId: 742 }) }),
  boss('solak', 'Solak, Guardian of the Grove', 7000, 2000000, { s: 'Solak', ...at(1952, 3168, 'de Lost Grove', 'Praat met Merethiel in het midden van de Lost Grove') }),
  boss('zamorak', 'Zamorak, Lord of Chaos', 14000, 300000, { s: 'Zamorak', need: 'De achievement Conqueror of Chaos', ev: false, ...at(1762, 1343, 'de Zamorakian Undercity', null, { mapId: 735 }) }),
  boss('zuk', 'TzKal-Zuk', 14000, 600000, { need: 'Eerst 17 waves in de TzekHaar Front', ev: false, ...EGWD }),
];
