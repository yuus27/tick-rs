// De boss-ladder voor RS3. De tiers (t) komen van de bosslijst op de wiki, de volgorde binnen een tier is een inschatting. Level, life points en eisen komen van de
// RuneScape Wiki (gecontroleerd in december 2026). Geen eis gevonden = geen `req`: dat betekent niet dat een boss makkelijk is.
//   page: pagina met de droptabel, grp: welke versies tellen mee ('' = voor elke versie), ev: false = opbrengst hangt af van
//   enrage of mechanics en is dus niet eerlijk uit te rekenen, imm: stijlen waar hij immuun voor is, only: enige stijl die werkt,
//   al: andere namen in het Adventurer's Log, side: gevaarlijk of alleen met een token (dus nooit 'je volgende'), team: alleen met een groep,
//   skill: skilling boss zonder gevecht,
//   any: één van deze levels is genoeg, part: een quest waar je een deel van gedaan moet hebben,
//   almost: de immuniteit is bijna volledig, split: met deze stijlen heb je een tweede stijl nodig
// Waar je een boss vindt (Bucket:Coordinates en de kaart op de wiki): ingang of plek, en hoe je er komt
const at = (x, y, where, way, extra = {}) => ({ loc: { x, y, plane: 0, mapId: -1, ...extra }, where, ...(way ? { way } : {}) });
const GWD = { part: ['Troll Stronghold'], ...at(2915, 3741, 'God Wars Dungeon') }, BOULDER = { any: { Strength: 60, Agility: 60 } }; // Dad verslaan, en dan de boulder optillen of erlangs kruipen
const HEART = at(3378, 2881, 'Heart of Gielinor');
const EGWD = at(3332, 3452, 'Elder God Wars Dungeon');
const WATERBIRTH = { part: ['The Fremennik Trials'], ...at(2522, 3740, 'Waterbirth Island', 'Neem vanuit Rellekka de boot naar Waterbirth Island en ga daar de dungeon in') };
const NORMAL = ['', 'Normal', 'Normal mode', 'Normal mode,Hard mode', 'Normal mode (Solo)'];
const boss = (key, n, lv, lp, x = {}) => ({ key, n, page: n, img: `${n}.png`, lv, lp, grp: NORMAL, ...x });
// Bosses die bij elkaar horen: elite dungeons en raids
const AMINISHI = { quests: ['Impressing the Locals'], ...at(4080, 1691, 'de Temple of Aminishi', 'Dit is een elite dungeon met drie bosses achter elkaar') };
const DRAGONKIN = at(3368, 3890, 'het Dragonkin Laboratory', 'Dit is een elite dungeon met drie bosses achter elkaar');
const REEF = at(3511, 3693, 'de Shadow Reef', 'Dit is een elite dungeon met drie bosses achter elkaar');
const REBIRTH = { quests: ['Soul Searching'], ...at(1083, 1820, 'de Sanctum of Rebirth, City of Um', 'Drie bosses achter elkaar: Vermyx, Kezalam en Nakatra', { mapId: 742 }) };
const MAZCAB = at(4365, 853, 'Mazcab', 'Deze raid begin je met een team via het Grouping System', { mapId: 682 });
export const BOSS_TIERS = ['Free tier', 'Low tier', 'Mid tier', 'High tier'];
export const RS3_BOSSES = [
  // Free tier
  boss('mole', 'Giant mole', 230, 78000, { t: 0, ...at(2985, 3384, 'Falador Park', 'Kruip in het westen van Falador Park door de plantenwortels naar beneden') }),
  boss('ivar', 'Ivar, King of Bones', 206, 40000, { t: 0, s: 'Ivar', al: ['King of Bones'], quests: ['Visions of Havenhythe'], grp: ['', 'Members'], ...at(4348, 3424, 'Hollow Hill, Havenhythe', 'Ga naar het noordoosten van Havenhythe en klik in Hollow Hill op de stapel botten') }),
  boss('mimic', 'Giant Mimic', 38, 25000, { t: 0, side: 1, ev: false, grp: ['', 'Beginner'], need: 'Een mimic kill token per kill', where: "Alice's Treasure Chamber", way: 'Met een mimic kill token teleporteer je er direct heen' }),
  boss('kbd', 'King Black Dragon', 276, 45000, { t: 0, grp: ['', 'Members'], ...at(3017, 3849, 'de Wilderness', 'De ingang ligt diep in de Wilderness. Neem niets mee wat je niet kwijt wilt') }),
  boss('chaos', 'Chaos Elemental', 305, 17250, { t: 0, side: 1, grp: ['', 'Members'], ...at(3261, 3927, 'de Wilderness', 'Hij zweeft diep in de Wilderness, ten westen van Rogues\' Castle') }),
  // Low tier
  boss('barrows', 'The Barrows Brothers', 150, 12000, { t: 1, quests: ['Priest in Peril'], s: 'Barrows Brothers', img: 'Dharok the Wretched.png', al: ['Barrows', 'Dharok the Wretched', 'Ahrim the Blighted', 'Karil the Tainted', 'Guthan the Infested', 'Torag the Corrupted', 'Verac the Defiled', 'Akrisae the Doomed', 'Linza the Disgraced'], ev: false, ...at(3560, 3295, 'de Barrows, Morytania', 'Graaf op elke heuvel om in de crypt te komen') }),
  boss('kq', 'Kalphite Queen', 333, 40000, { t: 1, split: ['Melee', 'Ranged', 'Magic'], ...at(3226, 3109, 'de Kalphite Hive', 'Ga in de hive naar de onderste kamer') }),
  boss('silver', 'Silverquill, the Dreadhog', 222, 80000, { t: 1, s: 'Silverquill', quests: ['Hearts of Sanguine'], grp: ['', 'Members'], ...at(4354, 3283, 'de Blighted Cave, Havenhythe', 'Klik op de cave ventricle, ten noorden van de ingang van de Blighted Cave') }),
  boss('flesh', 'Flesh-hatcher Mhekarnahz', 368, 125000, { t: 1, s: 'Flesh-hatcher', req: { Dungeoneering: 40 }, ...at(3354, 3757, 'de Wilderness', 'Ga door de mysterious entrance in de Wilderness. Zorg dat PvP uit staat bij Vala in Edgeville') }),
  boss('rex', 'Dagannoth Rex', 303, 35000, { t: 1, imm: ['Melee', 'Ranged', 'Necromancy'], ...WATERBIRTH }),
  boss('prime', 'Dagannoth Prime', 303, 35000, { t: 1, imm: ['Melee', 'Magic', 'Necromancy'], ...WATERBIRTH }),
  boss('supreme', 'Dagannoth Supreme', 303, 35000, { t: 1, imm: ['Magic', 'Ranged', 'Necromancy'], ...WATERBIRTH }),
  boss('hermod', 'Hermod, the Spirit of War', 732, 200000, { t: 1, s: 'Hermod', quests: ['The Spirit of War'], only: 'Necromancy', ...at(863, 1763, 'Rasial\'s Citadel, City of Um', '', { mapId: 742 }) }),
  boss('graardor', 'General Graardor', 624, 40000, { t: 1, req: { Strength: 70 }, kc: 40, imm: ['Ranged'], almost: 1, ...GWD }),
  boss('zilyana', 'Commander Zilyana', 596, 60000, { t: 1, req: { Agility: 70 }, kc: 40, noBoost: 1, ...GWD }),
  boss('kree', "Kree'arra", 580, 75000, { t: 1, req: { Ranged: 70 }, kc: 40, imm: ['Melee'], ...GWD, ...BOULDER }),
  boss('kril', "K'ril Tsutsaroth", 650, 55000, { t: 1, req: { Constitution: 70 }, kc: 40, ...GWD, ...BOULDER }),
  // De unieke drops krijg je alleen met alle vijf mechanics aan
  boss('glacor', 'Arch-Glacor', 7000, 65000, { t: 1, ev: false, grp: [...NORMAL, 'Normal mode (5 mechs.)'], ...EGWD }),
  // Mid tier
  boss('jad', 'TzTok-Jad', 702, 40000, { t: 2, s: 'Jad', solo: 1, ...at(4607, 5130, 'de TzHaar Fight Cave', '', { mapId: 12 }) }),
  boss('qbd', 'Queen Black Dragon', 900, 100000, { t: 2, req: { Summoning: 60 }, solo: 1, ...at(2993, 3238, 'de Grotworm Lair', 'Ga helemaal naar de onderste verdieping') }),
  boss('corp', 'Corporeal Beast', 785, 100000, { t: 2, quests: ["Summer's End"], ...at(3212, 3783, 'de Wilderness', 'De ingang van zijn lair ligt in de Wilderness. Neem niets mee wat je niet kwijt wilt') }),
  boss('rexm', 'Rex Matriarchs', 888, 190000, { t: 2, page: 'Orikalka', img: 'Rathis.png', al: ['Orikalka', 'Pthentraken', 'Rathis'], split: ['Melee', 'Ranged', 'Magic'], imm: ['Necromancy'], almost: 1, need: 'Toegang tot Anachronia', where: 'de Rex Matriarch lair, Anachronia', way: 'Neem de teleportation device in de spirit grove op Anachronia' }),
  boss('osseous', 'Osseous', 888, 350000, { t: 2, req: { Necromancy: 70, Archaeology: 30 }, quests: ['Osseous Rex'], imm: ['Melee', 'Ranged', 'Magic'], almost: 1, ...at(4027, 4261, 'de Rex Matriarch lair, Anachronia', 'Neem de teleportation device in de spirit grove op Anachronia') }),
  boss('legio', 'Legiones', 304, 30000, { t: 2, page: 'Legio Primus', img: 'Legio Primus.png', al: ['Legio Primus', 'Legio Secundus', 'Legio Tertius', 'Legio Quartus', 'Legio Quintus', 'Legio Sextus'], req: { Slayer: 88 }, need: 'Een ascension keystone per kill', ...at(2500, 2887, 'de Monastery of Ascension') }),
  boss('helwyr', 'Helwyr', 1000, 200000, { t: 2, req: { Magic: 80 }, ...HEART }),
  boss('vindicta', 'Vindicta & Gorvek', 1000, 200000, { t: 2, s: 'Vindicta', img: 'Vindicta.png', req: { Attack: 80 }, ...HEART }),
  boss('gregorovic', 'Gregorovic', 1000, 200000, { t: 2, req: { Prayer: 80 }, ...HEART }),
  boss('furies', 'The Twin Furies', null, null, { t: 2, s: 'Twin Furies', img: 'Nymora, the Vengeful.png', req: { Ranged: 80 }, ...HEART }),
  boss('kk', 'Kalphite King', 2500, 260000, { t: 2, img: 'Kalphite King (Melee).png', ...at(3235, 2858, 'de Exiled Kalphite Hive') }),
  boss('nex', 'Nex', 1001, 200000, { t: 2, ...GWD, ...BOULDER, way: 'Nex zit in de Ancient Prison, achter in de God Wars Dungeon' }),
  boss('gate', 'The Gate of Elidinis', 650, null, { t: 2, skill: 1, quests: ['Ode of the Devourer'], where: 'de Underworld' }),
  // High tier
  boss('magister', 'The Magister', 899, 200000, { t: 3, part: ["Icthlarin's Little Helper"], req: { Slayer: 95 }, need: 'Een key to the Crossing per poging', ...at(3291, 2709, 'de Sophanem Slayer Dungeon') }),
  boss('guardian', 'The Sanctum Guardian', 850, 450000, { t: 3, s: 'Sanctum Guardian', ...AMINISHI }),
  boss('masuta', 'Masuta the Ascended', 1000, 550000, { t: 3, s: 'Masuta', ...AMINISHI }),
  boss('seiryu', 'Seiryu the Azure Serpent', 10000, 7500000, { t: 3, s: 'Seiryu', ...AMINISHI }),
  boss('astellarn', 'Astellarn', 1200, 250000, { t: 3, ...DRAGONKIN }),
  boss('verak', 'Verak Lith', 1450, 600000, { t: 3, ...DRAGONKIN }),
  boss('bsd', 'Black stone dragon', 2500, 650000, { t: 3, ...DRAGONKIN }),
  boss('crassian', 'Crassian Leviathan', 1500, 380000, { t: 3, ...REEF }),
  boss('taraket', 'Taraket the Necromancer', 1200, 400000, { t: 3, s: 'Taraket', ...REEF }),
  boss('ambassador', 'The Ambassador', 5500, 1000000, { t: 3, ...REEF }),
  boss('araxxor', 'Araxxor', 2500, 100000, { t: 3, quests: ['Priest in Peril'], page: 'Araxxi', ev: false, where: 'de Araxyte Hive', way: 'De hive ligt ten zuidoosten van Port Phasmatys. Ga door de westpoort van Port Phasmatys, of neem met 92 Agility de shortcut' }),
  boss('kerapac', 'Kerapac, the bound', 3000, 200000, { t: 3, s: 'Kerapac', ...EGWD }),
  boss('raksha', 'Raksha, the Shadow Colossus', 6000, 800000, { t: 3, s: 'Raksha', need: 'Toegang tot Anachronia en een korte quest', where: 'Anachronia' }),
  boss('telos', 'Telos, the Warden', 2000, 400000, { t: 3, s: 'Telos', req: { Attack: 80, Prayer: 80, Magic: 80, Ranged: 80 }, need: 'Een ancient sigil om de eerste keer binnen te komen', ev: false, ...HEART }),
  boss('vermyx', 'Vermyx, Brood Mother', 720, 400000, { t: 3, s: 'Vermyx', ...REBIRTH }),
  boss('kezalam', 'Kezalam, the Wanderer', 1440, 600000, { t: 3, s: 'Kezalam', ...REBIRTH }),
  boss('nakatra', 'Nakatra, Devourer Eternal', 2160, 800000, { t: 3, s: 'Nakatra', ...REBIRTH }),
  boss('haraken', 'Har-Aken', 800, 150000, { t: 3, solo: 1, quests: ['The Elder Kiln'], need: 'Een Fire cape die je hebt ingeleverd', ...at(4743, 5173, 'de Fight Kiln', '', { mapId: 12 }) }),
  boss('rots', 'The Barrows: Rise of the Six', 650, 50000, { t: 3, quests: ['Priest in Peril'], s: 'Rise of the Six', img: 'Ahrim the Blighted (Shadow).png', al: ['Barrows: Rise of the Six'], ev: false, need: 'Een Barrows totem per instance', ...at(3542, 3311, 'de Barrows, Morytania', 'De ingang is de put naast de Barrows') }),
  boss('zemou', 'Zemouregal & Vorkath', 789, 1000000, { t: 3, img: 'Vorkath.png', ev: false, al: ['Zemouregal and Vorkath', 'Vorkath', 'Zemouregal'], quests: ['Battle of Forinthry'], grp: ['', 'Normal mode', 'Normal mode,Hard mode'], ...at(3310, 3564, 'Fort Forinthry', 'Klik op het commemorative statue in de Town Hall') }),
  boss('vorago', 'Vorago', 10000, 250000, { t: 3, ...at(2973, 3434, 'de Borehole') }),
  boss('rasial', 'Rasial, the First Necromancer', 8462, 800000, { t: 3, s: 'Rasial', req: { Necromancy: 95, Archaeology: 86, Dungeoneering: 77, Magic: 66, Prayer: 40 }, quests: ['Alpha vs Omega'], only: 'Necromancy', solo: 1, ...at(863, 1763, "Rasial's Citadel, City of Um", "Ga naar de City of Um en vandaar naar Rasial's Citadel", { plane: 1, mapId: 742 }) }),
  boss('solak', 'Solak, Guardian of the Grove', 7000, 2000000, { t: 3, s: 'Solak', ...at(1952, 3168, 'de Lost Grove', 'Praat met Merethiel in het midden van de Lost Grove') }),
  boss('zamorak', 'Zamorak, Lord of Chaos', 14000, 300000, { t: 3, s: 'Zamorak', need: 'De achievement Conqueror of Chaos', ev: false, ...at(1762, 1343, 'de Zamorakian Undercity', null, { mapId: 735 }) }),
  boss('zuk', 'TzKal-Zuk', 14000, 600000, { t: 3, need: 'Eerst 17 waves in de TzekHaar Front', ev: false, ...EGWD }),
  boss('durzag', 'Beastmaster Durzag', 2000, 1500000, { t: 3, s: 'Durzag', team: 1, ...MAZCAB }),
  boss('yaka', 'Yakamaru', 10000, 1000000, { t: 3, team: 1, need: 'Eerst een keer Beastmaster Durzag verslaan', ...MAZCAB }),
  boss('aod', 'Nex, Angel of Death', 7000, 3000000, { t: 3, s: 'Angel of Death', al: ['Nex: Angel of Death'], ev: false, req: { Agility: 70, Strength: 70, Ranged: 70, Constitution: 70 }, team: 1, ...GWD, way: 'Door de hidden door in de zuidmuur van de lobby bij Nex' }),
  boss('croesus', 'Croesus', 6000, null, { t: 3, skill: 1, ...EGWD }),
  boss('ghrazi', 'The Ghrazi Blood Knights', 4914, null, { t: 3, s: 'Ghrazi Blood Knights', img: 'Lady Karmina Ghrazi.png', al: ['Lady Karmina Ghrazi', 'Lord Vasily Ghrazi'], quests: ['Heralds of Crimson'], where: 'het oosten van Shuruk-Ba, Havenhythe' }),
  boss('amascut', 'Amascut, the Devourer', 9999, 4000000, { t: 3, s: 'Amascut', team: 1, quests: ['Eclipse of the Heart'], ...at(3153, 2726, 'het Golden Palace, Menaphos', 'Klik op de deuren van het Golden Palace') }),
];
