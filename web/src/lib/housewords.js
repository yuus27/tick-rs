// De uitleg bij de House planner. Eigen woorden; de feiten komen van de RuneScape Wiki.
import { wikiFile } from './theme.js';

// De renders op de wiki zijn groot; een verkleinde versie is ruim genoeg
export const thumb = (file, w = 200) => { const u = wikiFile('rs3', file), n = u.split('/images/')[1]; return `${u.replace('/images/', '/images/thumb/')}/${w}px-${n}`; };
export const GOAL = { alles: 'Alles', pvm: 'PvM', skill: 'Skilling', clue: 'Clue scrolls' };
export const ROOM = { aquarium: 'Aquarium', prep: 'Voorbereiden', store: 'Opslag', capes: 'Capes', refill: 'Refill' };
export const KIND = { tp: ['#b98bff', 'Teleports'], pv: ['#ff8f6b', 'Refill en PvM'], op: ['#7fb6ff', 'Opslag'], sk: ['#7fe0a8', 'Skilling'], bu: ['#8fc76b', 'Tuin en sfeer'] };
export const LAYOUT = { klein: '5 kamers', skill: 'Een kamer per skill' };
export const CAT = { hub: ['#b98bff', 'Portal en huis'], out: ['#8fc76b', 'Buiten'], art: ['#ffb35c', 'Artisan'], com: ['#ff7d6b', 'Combat'], gat: ['#7fb6ff', 'Gathering'], sup: ['#e6d86a', 'Support'] };
export const ZONE = {
  store: ['Opslag', 'Haalt complete sets, costumes en boeken uit je bank.'], capes: ['Capes', 'Je cape stands, elk met een eigen teleport.'], refill: ['Refill', 'Je vijf cauldrons, recht boven je portal.'], prep: ['Voorbereiden', 'Wissel je spellbook en regel Miscellania en je schepen.'],
  portal: ['Portal', 'Hier kom je aan. Wat je elke trip gebruikt, staat om je heen.'], pets: ['Menagerie', 'Je pets lopen hier vrij rond. Eén pet house is genoeg, want een tweede geeft geen extra plek.'], garden: ['Garden', 'Je tuin, met de telescope op een open plek.'],
  smith: ['Smithing', 'Repareer je gear voordat je vertrekt.'], craft: ['Crafting', 'Clockwork, heraldic armour en je Crafting tools.'], cook: ['Cooking', 'Koken met gratis ingrediënten. Thee geeft je tijdelijk extra Construction levels.'], con: ['Construction', 'Bouw thuis. Plaatsen gaat via de storage in Rimmington.'],
  combat: ['Combat', 'De eerste kamer onder je portal, dus snel even adrenaline opbouwen.'], magic: ['Magic', 'Maak je eigen teleport tablets en enchant tablets.'], pray: ['Prayer', 'Met beide burners aan krijg je 3,5 keer zoveel XP per bone.'], summ: ['Summoning', 'Vult je Summoning. Heb je de Altar of war al, dan is deze kamer extra.'],
  fish: ['Fishing', 'De ingang van je aquarium en blijvende bonussen.'], farm: ['Farming', 'Je tools voor een farm run.'], dung: ['Dungeoneering', 'Direct naar Daemonheim.'], slay: ['Slayer', 'Een trofeeënkamer. Deze is voor de sier.'],
};
export const NOROOM = [['Mining', 'je telescope staat in de tuin'], ['Herblore', 'je cauldrons staan bij Refill'], ['Fletching', 'broken arrows repareer je bij Smithing'], ['Woodcutting'], ['Firemaking'], ['Runecrafting'], ['Hunter'], ['Divination'], ['Archaeology'], ['Agility'], ['Thieving'], ['Invention'], ['Necromancy']];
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
  toys: () => 'Je holiday toys, net als bij Diango.', misc: () => 'Beheer je kingdom zonder erheen te gaan.', ports: () => 'Beheer je Player-owned ports. Het bouwplan komt uit de Ports Reward Shop.',
  pets: (t) => `Plek voor ${t.max} volwassen pets.`, pond: () => 'Water bij de hand.', willow: () => 'Schaduw voor je pets.', bench: () => 'Om naar je pets te kijken.', posh: () => 'Het midden van je tuin.', magictree: () => 'Alleen voor de sier.', yew: () => 'Alleen voor de sier.', roses: () => 'Kleur in je tuin.', sun: () => 'Kleur in je tuin.', trellis: () => 'De ingang vanaf je portal.',
  whet: () => 'Repareert broken arrows, broken staves en rusty swords.', clock: () => 'Maakt clockwork, een watch en een sextant. Je bouwt eerst bench 1 tot en met 3.', easel: () => 'Voor heraldic kiteshields.', plume: () => 'Voor heraldic helmets.', banner: () => 'Voor banners.', tools3: () => 'Gratis needle, glassblowing pipe en apron.', tools4: () => 'Alle moulds, gratis.',
  range: () => 'Je eigen range.', sink: () => 'Water om mee te koken.', larder: () => 'Gratis melk, eieren, flour, potato, garlic, onion en cheese.', shelves: () => 'Kettle, cake tin, bowl en pie dish. Thee geeft je tijdelijk 3 Construction levels.', work: () => 'Alle meubels tot level 120.', tools1: () => 'Gratis saw, hammer, chisel en shears.', tools2: () => 'Gratis bucket, knife, spade en tinderbox.', tools5: () => 'Gratis rake, trowel, spade, seed dibber, watering can en secateurs.',
  eagle: () => 'Maakt teleport tablets.', demon: () => 'Maakt enchant tablets.', crystal: () => 'Wisselt het element van je staves.', gilded: () => 'De sterkste altar voor bones.', burner: () => 'Elke burner geeft 50% extra. Kost 1 Clean marrentill per keer.', obelisk: () => 'Vult je Summoning points.', marker: () => 'Teleport naar Daemonheim. Het bouwplan kost daar 500.000 tokens.', mount: () => 'Hang hier je trophies op. Breng ze eerst langs de taxidermist.',
  prawn: () => 'Koop prawn perks: blijvende bonussen voor Fishing.',
};
// Waar je haalt wat niet op de GE staat
const SHOP = 'Te koop bij de Garden supplier in Falador', CHARM = 'Krijg je van monsters';
export const SOURCE = {
  'Bagged willow tree': SHOP, 'Bagged magic tree': SHOP, 'Bagged yew tree': SHOP, 'Bagged roses': SHOP, 'Bagged sunflower': SHOP, 'Gold charm': CHARM, 'Green charm': CHARM, 'Crimson charm': CHARM, 'Blue charm': CHARM,
  'Fairy enchantment': 'Koop je bij Fairy Fixit in Zanaris', 'Spirit sapling': 'Kweek je zelf van een Spirit seed', 'Ring of slaying (8)': '75 Slayer points per stuk, of zelf maken na de unlock van 300 points',
  'Corrupted ore': 'Mine je in Prifddinas, vanaf Mining 89', 'Cleansing crystal': 'Te koop bij de Hefin monks in Prifddinas', 'Attuned crystal teleport seed': 'Maak je zelf in Prifddinas met Smithing 85 en 4.000 harmonic dust',
};
export const WHERE = {
  'God Wars Dungeon': 'De eerste God Wars Dungeon', 'The Heart of Gielinor': 'God Wars Dungeon 2', Mazcab: 'Liberation of Mazcab raids', Dareeyak: 'De westkant van de Wilderness', Annakarl: 'Demonic Ruins, voor Wilderness Slayer',
  'Trollheim Farm': 'Herb patch op Trollheim', 'North Ardougne': 'Farming patches bij Ardougne', 'South Falador': 'Farming patches bij Falador', Ourania: 'ZMI altar voor Runecrafting', 'Marigold Farm': 'Farming op Havenhythe', 'Northern Lost Grove': 'The Lost Grove', Khazard: 'Port Khazard, dicht bij de haven',
  Barbarian: 'Barbarian Outpost', Waterbirth: 'Waterbirth Island', 'Ape Atoll': 'Bij de tempel van Marim', 'South Feldip Hills': 'Naast de spirit tree', 'Western Kharazi Jungle': 'Diep in Karamja', 'Mountain Camp': 'Ten oosten van Rellekka', 'Ice Plateau': 'Wilderness level 53',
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
