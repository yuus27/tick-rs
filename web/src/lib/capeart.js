// Plaatje (bestandsnaam op de wiki) bij elke achievement die meetelt voor de completionist cape. Staat er geen, dan krijgt hij het beeld van zijn skill.
const ART = {
  1432: 'Maul of omens detail', 2115: 'Blood nihil', 1782: 'Max Guild', 2765: 'Oneiromancer',
  2139: 'Chompy bird', 446: 'Party Pete\'s Emporium exterior', 1: 'Quest Cape detail', 1078: 'Lumbridge',
  2768: 'Peach detail', 2761: 'Lunar Isle', 2767: 'Ourania', 2810: 'King Arthur',
  2809: 'Scroll of renewal detail', 2175: 'Varrock Museum', 380: 'Har-Aken', 393: 'Stronghold of Player Safety',
  394: 'Vault of War', 299: 'Skaldrun', 2149: 'Thalassus', 2090: 'Queen Black Dragon',
  2142: 'Crashed star (size 4)', 370: 'Big Chinchompa', 277: 'Doric', 2227: 'Zaros',
  2207: 'Seren (shattered)', 409: 'Player-owned port', 2725: 'Yaktwee stick detail', 2849: 'Tuska mask detail',
  413: 'John Strum', 422: 'Reefwalker\'s cape detail', 2123: 'Yu\'biusk Ruins', 1779: 'Grim Reaper (2007)',
  2018: 'Prifddinas', 2039: 'Prifddinas', 2021: 'Lord Amlodd chathead', 2019: 'Spirit tree (Tree Gnome Village)',
  2037: 'Lady Ithell', 2028: 'Lady Meilyr', 2023: 'Rush of Blood', 1784: 'Completionist cape detail',
  2040: 'Lady Trahaearn', 2036: 'Statue of Rhiannon (Tower of Voices, completed)', 1783: 'Master quest cape detail', 2854: 'Morvran',
  2850: 'Morvran', 2022: 'Crystal impling', 2029: 'Holy overload potion (1) detail', 2071: 'Hefin Agility Course',
  2486: 'Prawnbroker chathead', 2191: 'Veliaf Hurtz', 2742: 'Inventor\'s workbench', 1946: 'Waiko',
  1923: 'The Islands That Once Were Turtles', 2541: 'Memorial to Guthix shrine', 1944: 'Waiko', 2855: 'Laniakea',
  2183: 'Broken Home', 2240: 'Agile top detail', 1922: 'Waiko', 1926: 'Bonecrusher detail',
  1929: 'Waiko', 320: 'Mummy champion fight', 1998: 'Menaphos', 1778: 'Grim Reaper (2007)',
  408: 'Player-owned port', 2851: 'Ferocious ring (1) detail', 2566: 'Daemonheim entrance', 322: 'Circus',
  2567: 'Kal\'Ger the Warmonger', 2001: 'Merchant district', 324: 'Champion\'s tackle box detail', 305: 'Otto Godblessed',
  2542: 'Memorial to Guthix shrine', 359: 'Nomad', 259: 'Ali Morrisane', 2487: 'Prawnbroker chathead',
  2826: 'Wizard Finix', 2000: 'Port district', 2569: 'Daemonheim entrance', 1393: 'Rise of the Six dungeon.jpg',
  2853: 'Slayer helmet detail', 2488: 'Statue of Dahmaroc (completed)', 1999: 'Worker district', 2041: 'Statue of Rhiannon (Tower of Voices, completed)',
  2766: 'Mazcab', 1921: 'Waiko', 1935: 'Tetsu body detail', 1933: 'Death Lotus chestplate detail',
  1934: 'Seasinger\'s robe top detail', 430: 'Puzzle box (bridge) detail', 442: 'Treasure Trails Reward Shop', 431: 'Treasure Trails Reward Shop',
  423: 'Lockbox detail', 428: 'Globetrotter jacket detail', 1411: 'Telos, the Warden', 2543: 'Hall of Memories',
  2606: 'Manor Farm', 2591: 'Manor Farm', 2241: 'Anachronia Agility Course', 445: 'Toolbelt interface',
  1679: 'Heart of Gielinor', 1753: 'Goebie', 2871: 'Elder rune platebody detail', 2783: 'Elder rune ore box detail',
  5091: 'Havenhythe', 2876: 'Artisans\' Workshop', 1978: 'Menaphos', 1838: 'Orthen Dig Site - Anachronia base camp',
  1839: 'Anachronia', 1841: 'Orthen Dig Site - Anachronia base camp', 1842: 'Herby Werby', 1843: 'Anachronia',
  1844: 'Anachronia', 2646: 'Ranch Out of Time', 2030: 'Perfect plus potion (1) detail', 2645: 'Ranch Out of Time',
  1744: 'War\'s Retreat', 1743: 'War', 1087: 'Velucia', 2300: 'Ezreal',
  2256: 'Archaeology Guild', 2272: 'Archaeology Campus', 2354: 'Everlight', 2371: 'Infernal Source',
  2386: 'Kharid-et', 2319: 'Stormguard Citadel', 2337: 'Warforge crucible area', 2745: 'Doc',
  1840: 'Totem of Navigation detail', 332: 'Larry (zookeeper)', 334: 'Larry (zookeeper)', 2709: 'Extreme brawler\'s potion (1) detail',
  2403: 'Orthen Dig Site - Anachronia base camp', 2934: 'Plank box detail', 3019: 'Senntisten Dig Site entrance', 3041: 'Arch-Glacor',
  3095: 'Statue of Het (broken)', 3099: 'Dundee', 3109: 'Senntisten Asylum', 3113: 'Prehistoric Potterington',
  3158: 'Greater demon', 3219: 'Sydekix', 3223: 'Wise Old Man', 3259: 'Fort Forinthry',
  3264: 'The Raptor (combat stance)', 3266: 'Het\'s Oasis', 3272: 'Mysterious monolith (powered)', 3267: 'Player-owned port',
  3269: 'Treasure Trails Reward Shop', 3270: 'Dundee', 3268: 'Zaida', 3274: 'Doc',
  3273: 'Granny Potterington chathead', 3271: 'Prifddinas', 3284: 'Fletching workbench', 3285: 'Fort Forinthry',
  3372: 'Kili', 3371: 'Kili', 3376: 'Well of Souls', 3373: 'Um ritual site',
  3375: 'Selene', 3327: 'City of Um', 3403: 'Vorkath', 3404: 'The Raptor (combat stance)',
  3429: 'Moonstone detail', 3434: 'Zorgoth (Dactyl elder)', 3433: 'New Quest- Ancient Awakening (5) update image', 3436: 'New Boss - Rex Matriarch- Osseous (1) update image',
  3446: 'Daemonheim Dig Site', 3517: 'Primal ore box detail', 3519: 'Primal platebody detail', 3611: 'Corrupted slayer helmet detail',
  3613: 'Masterwork bow detail', 3617: 'Eternal magic tree', 3616: 'Wood box detail', 3621: 'Crashed star (size 4)',
  4031: 'Masterwork staff detail', 4032: 'Hungry hood detail', 4038: 'Invention Guild entrance', 4040: 'Starbloom robe top detail',
  4062: 'Sunken Pyramid', 4917: 'Havenhythe', 4929: 'Pikkenflix', 4937: 'Apex hide body detail',
  4939: 'Wendlewick', 4941: 'Raw swordfish detail', 4942: 'Raw shark detail', 4943: 'Raw giant crayfish detail',
  5001: 'Moonrise Dig Site', 4868: 'Exalted colossus', 5094: 'Linbog Village',
};
// Foto van een plek (vult de tegel) of een los figuur of voorwerp
const PHOTO = new Set(['Anachronia', 'Anachronia Agility Course', 'Archaeology Campus', 'Archaeology Guild', 'Artisans\' Workshop', 'Big Chinchompa', 'Broken Home', 'Circus', 'City of Um', 'Daemonheim Dig Site', 'Daemonheim entrance', 'Everlight', 'Fort Forinthry', 'Hall of Memories', 'Havenhythe', 'Heart of Gielinor', 'Hefin Agility Course', 'Herby Werby', 'Het\'s Oasis', 'Infernal Source', 'Invention Guild entrance', 'Kharid-et', 'Linbog Village', 'Lumbridge', 'Lunar Isle', 'Manor Farm', 'Max Guild', 'Mazcab', 'Memorial to Guthix shrine', 'Menaphos', 'Merchant district', 'Moonrise Dig Site', 'Mummy champion fight', 'New Boss - Rex Matriarch- Osseous (1) update image', 'New Quest- Ancient Awakening (5) update image', 'Orthen Dig Site - Anachronia base camp', 'Ourania', 'Party Pete\'s Emporium exterior', 'Player-owned port', 'Port district', 'Prifddinas', 'Ranch Out of Time', 'Rise of the Six dungeon', 'Rush of Blood', 'Senntisten Asylum', 'Senntisten Dig Site entrance', 'Stormguard Citadel', 'Stronghold of Player Safety', 'Sunken Pyramid', 'The Islands That Once Were Turtles', 'Toolbelt interface', 'Treasure Trails Reward Shop', 'Um ritual site', 'Varrock Museum', 'Vault of War', 'Waiko', 'War\'s Retreat', 'Warforge crucible area', 'Wendlewick', 'Worker district', 'Yu\'biusk Ruins']);
export const capeArt = (id) => { const f = ART[id]; return f ? { file: /\.\w{3}$/.test(f) ? f : `${f}.png`, photo: PHOTO.has(f.replace(/\.\w{3}$/, '')) } : null; };

// Boss pets waarvan het plaatje anders heet dan "<naam> pet.png"
const PET = { Molly: 'Molly (pet)', 'Prime Hatchling': 'Prime hatchling pet', 'Rex Hatchling': 'Rex hatchling pet', 'Supreme Hatchling': 'Supreme hatchling pet', Ava: 'Ava (pet)', Minister: 'The Minister pet', Vitalis: 'Vitalis (pet)', Bombi: 'Bombi (red) pet', 'Karmini Ghrazi': 'Lady Karmini pet', 'Mega Ducklings': 'Mega ducklings pet', 'Kalphite Grublet (Flying)': 'Kalphite Grublet pet' };
export const petArt = (n) => (/ Bobblehead$/.test(n) ? null : `${PET[n] || `${n} pet`}.png`);

// Wat je krijgt voor alle taken van een gebied, per tier (1 t/m 4)
const REWARD = { Ardougne: 'Ardougne cloak', Karamja: 'Karamja gloves', Varrock: 'Varrock armour', Falador: 'Falador shield', Fremennik: 'Fremennik sea boots', Morytania: 'Morytania legs', Desert: 'Desert amulet', Lumbridge: "Explorer's ring", Wilderness: 'Wilderness sword', Tirannwn: 'Tirannwn quiver' };
export const setReward = (area, tier) => (REWARD[area] ? `${REWARD[area]} ${area === 'Lumbridge' ? tier + 1 : tier}` : null);
