// De uitleg bij de House planner. Eigen woorden; de feiten komen van de RuneScape Wiki.
import { wikiFile } from './theme.js';

// De renders op de wiki zijn groot; een verkleinde versie is ruim genoeg
export const thumb = (file, w = 200) => { const u = wikiFile('rs3', file), n = u.split('/images/')[1]; return `${u.replace('/images/', '/images/thumb/')}/${w}px-${n}`; };
export const GOAL = { alles: 'Alles', pvm: 'PvM', skill: 'Skilling', clue: 'Clue scrolls' };
export const ROOM = { aquarium: 'Aquarium', prep: 'Voorbereiden', store: 'Opslag', capes: 'Capes', refill: 'Refill' };
export const KIND = { tp: ['#b98bff', 'Teleports'], pv: ['#ff8f6b', 'Refill en PvM'], op: ['#7fb6ff', 'Opslag'], sk: ['#7fe0a8', 'Skilling'] };
export const ABOUT = {
  nexus: (t) => `${t.slots} teleports op één plek. De runes per bestemming komen erbij, zie Je portal nexus.`,
  box: (t) => ({ Basic: 'De teleports van je Ring of duelling, Games necklace en Ring of respawn, zonder charges.', Fancy: 'Doet er Combat bracelet, Enlightened amulet en Skills necklace bij. Je bouwt eerst de Basic.', Ornate: 'Veertig teleports zonder charges. Je bouwt eerst de Basic en de Fancy.' })[t.n.split(' ')[0]],
  fairy: () => 'Alle fairy ring codes vanuit je huis. Voor clues is dit je belangrijkste teleport.',
  tree: () => 'Moet buiten staan, daarom ligt je portal ook buiten. Neem een Watering can mee om hem te bouwen.',
  seren: () => 'Direct naar elke clan in Prifddinas.',
  scope: (t) => `Laat zien waar en wanneer de volgende Shooting Star valt, op ${t.min} minuten nauwkeurig. Hou de kant ervoor vrij van kamers.`,
  cauldron: (t) => `Vijf is het maximum. Elke cauldron houdt 250 doses vast, en je drinkt in één keer ${t.min} minuten aan potion.`,
  altar: () => 'Vult je Prayer en Summoning en reset je cooldowns. Het bouwplan krijg je bij War\'s Wares na 2.500 boss kills.',
  zaros: () => 'Wissel hier je prayer book en je spellbook. Je hebt er eerst een bouwplan voor nodig.',
  dummy: () => 'Bouw adrenaline en stacks op voordat je vertrekt, of oefen je action bar.',
  repair: () => 'Repareert je gear. De prijs daalt met je Smithing level.',
  stand: () => 'Rechtsklik op de cape voor zijn teleports. Zie Welke cape op welke stand.',
  capes: () => 'De capes die je niet gebruikt, uit je bank.',
  chest: (t) => ({ Oak: 'Rewards van easy clues.', Teak: 'Rewards van easy, medium en hard clues.', Mahogany: 'Rewards van easy tot en met elite clues.', Eternal: 'Alle Treasure Trails rewards op één plek.' })[t.n.split(' ')[0]],
  case: (t) => (/^Mahogany/.test(t.n) ? 'Ruimte voor alle 110 armour sets. De duurdere versies zijn alleen mooier.' : 'Haalt complete armour sets uit je bank. Vanaf de Mahogany past alles erin.'),
  wardrobe: () => 'Haalt complete magic armour sets uit je bank.',
  dress: () => 'Haalt complete costumes uit je bank.',
  book: () => 'Je questboeken zonder bankruimte. Een duurdere bookcase doet hetzelfde.',
  bath: () => 'De ingang van je aquarium.',
  suit: () => 'Hiermee open je in het aquarium ook de kist met een elite clue scroll.',
  prawn: () => 'Koop prawn perks: blijvende bonussen voor Fishing.',
};
// Waar je haalt wat niet op de GE staat
export const SOURCE = {
  'Fairy enchantment': 'Koop je bij Fairy Fixit in Zanaris', 'Spirit sapling': 'Kweek je zelf van een Spirit seed', 'Ring of slaying (8)': '75 Slayer points per stuk, of zelf maken na de unlock van 300 points',
  'Corrupted ore': 'Mine je in Prifddinas, vanaf Mining 89', 'Cleansing crystal': 'Te koop bij de Hefin monks in Prifddinas', 'Attuned crystal teleport seed': 'Maak je zelf in Prifddinas met Smithing 85 en 4.000 harmonic dust',
};
export const WHERE = {
  'God Wars Dungeon': 'De eerste God Wars Dungeon', 'The Heart of Gielinor': 'God Wars Dungeon 2', Mazcab: 'Liberation of Mazcab raids', Dareeyak: 'De westkant van de Wilderness', Annakarl: 'Demonic Ruins, voor Wilderness Slayer',
  'Trollheim Farm': 'Herb patch op Trollheim', 'North Ardougne': 'Farming patches bij Ardougne', 'South Falador': 'Farming patches bij Falador', Ourania: 'ZMI altar voor Runecrafting', 'Marigold Farm': 'Farming op Havenhythe', 'Northern Lost Grove': 'The Lost Grove', Khazard: 'Port Khazard, dicht bij de haven',
  Watchtower: 'Ten noorden van Yanille', Barbarian: 'Barbarian Outpost', Waterbirth: 'Waterbirth Island', 'Ape Atoll': 'Bij de tempel van Marim', 'South Feldip Hills': 'Naast de spirit tree', 'Western Kharazi Jungle': 'Diep in Karamja', 'Mountain Camp': 'Ten oosten van Rellekka', 'Ice Plateau': 'Wilderness level 53',
};
export const EXTRA = { codex: 'Je leert de spell met een Mazcab teleport codex', livid: 'Je opent de spell met produce points bij Livid Farm', yaga: 'Vraag Baba Yaga na de quest om deze spell' };
const SALVE = 'Je combat stats hoger, met prayer, antifire en antipoison erbij. Losse prayer renewal of antifire heb je dan niet meer nodig.';
export const SIP = {
  eo: SALVE, so: SALVE, os: SALVE, ov: 'Verhoogt al je combat stats.', pr: 'Vult je prayer punt voor punt aan.', af: 'Dragonfire doet je niets meer.',
  sum: 'Vult je summoning en special move points, zodat je familiar blijft gaan.', agg: 'Monsters om je heen vallen je vanzelf aan. Voor AoE Slayer.', anti: '40% minder damage van sanguine aanvallen.', char: 'Eén extra charm per drop.',
  plus: 'Alle perfect juju effecten in één potion.', farm: 'Kans op Harmony moss als je oogst.', mine: 'Kans op Stone spirits tijdens het minen.', attr: 'Pakt spirits die tijdens het skillen verschijnen vanzelf op.', inv: 'Tot 17 levels extra Invention, voor een grotere kans op zeldzame perks.', harv: 'Mega groente uit je allotments.', sta: 'Je run energy springt elke 3 seconden naar 100%.',
};
export const MIXED = { alles: 'Eén vaste set die voor alles werkt, zodat je niet hoeft te wisselen.', pvm: 'Alles wat je voor een boss of Slayer trip drinkt.', skill: 'Voor lange sessies. Wat uren werkt, vul je bijna nooit bij.', clue: 'Voor clues telt vooral rennen. De rest is voor de gevechten.' };
export const CAPE = {
  slayer: ['Naar elke Slayer Master', 'Slayer 99'], dung: ['Naar alle resource dungeons', 'Dungeoneering 99'], max: ['Naar de Max Guild. Heb je de Completionist cape, zet die dan hier: die gaat ook naar Kandarin Monastery en Manor Farm.', 'Alle skills 99'],
  quest: ['Naar zes questplekken, waaronder Fountain of Heroes en Tears of Guthix', 'Alle quests'], legends: ['Naar de Legends\' Guild', 'Legends\' Quest'],
};
export const SKIP = [
  ['Gilded altar (scenery).png', 'Gilded altar', 'Alleen nuttig als je nog Prayer XP wilt: met twee burners 3,5 keer zoveel per bone.'],
  ['House portal (marble, scenery).png', 'Mooiere house portal', 'Alle portals doen hetzelfde. De houten krijg je gratis.'],
  ['Reinforced steel framed workbench (scenery).png', 'Workbench in huis', 'Je moet toch naar Rimmington om meubels in je storage te zetten.'],
];
