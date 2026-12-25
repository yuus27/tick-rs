// Gebieden met achievements: [naam op de pagina, foto van de wiki, skill waarvan de kleuren passen, pagina voor de kaart]
export const AREA = {
  Lumbridge: ['Lumbridge', 'Lumbridge.png', 'Woodcutting'], Falador: ['Falador', 'Falador.png', 'Construction'], Varrock: ['Varrock', 'Varrock.png', 'Crafting'], Underworld: ['de City of Um', 'City of Um.png', 'Necromancy', 'City of Um'], Karamja: ['Karamja', 'Karamja.png', 'Farming'], Morytania: ['Morytania', 'Port Phasmatys.png', 'Slayer', 'Canifis'],
  Ardougne: ['Ardougne', 'East Ardougne.png', 'Thieving', 'East Ardougne'], "Seers' Village": ["Seers' Village", "Seers' Village.png", 'Fletching'], Fremennik: ['het Fremennik-gebied', 'Fremennik Province.png', 'Fishing', 'Rellekka'], Desert: ['de woestijn', 'Kharidian Desert.png', 'Archaeology', 'Al Kharid'], Daemonheim: ['Daemonheim', 'Daemonheim entrance.png', 'Dungeoneering'], Wilderness: ['de Wilderness', 'Wilderness.png', 'Attack'], Tirannwn: ['Tirannwn', 'Prifddinas.png', 'Magic', 'Prifddinas'], Havenhythe: ['Havenhythe', 'Havenhythe.png', 'Hunter'],
};

// Plaatsen op de kaart: hiermee weet de quest helper bij welke plaats je staat (oppervlakte, ongeveer het midden)
const TOWNS = [
  ['Lumbridge', 3222, 3220], ['Draynor Village', 3095, 3260], ['Varrock', 3212, 3425], ['Grand Exchange', 3165, 3487], ['Edgeville', 3088, 3496], ['Barbarian Village', 3082, 3420], ['Falador', 2965, 3380], ['Port Sarim', 3020, 3240], ['Rimmington', 2955, 3213], ['Taverley', 2895, 3440], ['Burthorpe', 2899, 3544], ['Al Kharid', 3293, 3180],
  ['Catherby', 2808, 3440], ["Seers' Village", 2705, 3483], ['Camelot', 2757, 3490], ['Ardougne', 2650, 3305], ['Yanille', 2570, 3092], ['Witchaven', 2720, 3288], ['Tree Gnome Stronghold', 2450, 3440], ['Tree Gnome Village', 2525, 3165], ['Rellekka', 2650, 3670], ['Karamja', 2760, 3150], ['Brimhaven', 2765, 3170], ['Shilo Village', 2850, 2965], ['Tai Bwo Wannai', 2790, 3065],
  ['Canifis', 3495, 3490], ["Mort'ton", 3490, 3285], ['Port Phasmatys', 3680, 3490], ['Burgh de Rott', 3500, 3210], ['Pollnivneach', 3360, 2970], ['Nardah', 3425, 2905], ['Sophanem', 3300, 2780], ["Wizards' Tower", 3108, 3160], ['Daemonheim', 3450, 3700],
];
// p = { x, y, mapId } → naam van de dichtstbijzijnde plaats, of null als er geen in de buurt is
export function townAt(p, far = 70) {
  if (!p || (p.mapId > 0 && p.mapId !== 28)) return null;
  let best = null;
  for (const [n, x, y] of TOWNS) { const d = Math.max(Math.abs(x - p.x), Math.abs(y - p.y)); if (d <= (n === 'Yanille' ? 125 : far) && (!best || d < best.d)) best = { n, d }; }
  return best?.n || null;
}
