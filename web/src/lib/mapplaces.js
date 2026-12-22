// De kaart: lenzen, gebiedsnamen, en hoe je ergens komt. Puur rekenwerk, zodat het te testen is.
import { SKILL_SPOTS, spotLabel } from '../../../server/shared/skillspots.js';
import { howToGet, tiles } from './howto.js';

export { SKILL_SPOTS, spotLabel };
export const LENSES = [['you', 'For you'], ['quests', 'Quests'], ['bosses', 'Bosses', 'rs3'], ['skilling', 'Skilling'], ['travel', 'Travel'], ['all', 'Everything']];
export const lensesOf = (game) => LENSES.filter(([, , only]) => !only || only === game);
const NONE = { quest: false, tele: true, bank: false, altar: false, transport: false, skill: false, shop: false, dungeon: false, pins: true, icons: false, mini: false };
// Welke lagen een lens laat zien. 'all' = je eigen keuze uit het paneel.
export const lensLayers = (lens, game) => (lens === 'all' ? null : { ...NONE, ...(lens === 'quests' ? { quest: true } : lens === 'travel' ? { bank: true, transport: true } : lens === 'skilling' && game === 'osrs' ? { skill: true } : {}) });

// Gebiedsnamen, alleen zichtbaar als je ver bent uitgezoomd
export const REGIONS = {
  rs3: [['Tirannwn', 2310, 3230], ['Kandarin', 2580, 3400], ['Fremennik Province', 2690, 3700], ['Asgarnia', 2985, 3285], ['Misthalin', 3190, 3300], ['Wilderness', 3120, 3720], ['Morytania', 3560, 3440], ['Karamja', 2840, 3060], ['Kharidian Desert', 3300, 3000], ['Menaphos', 3180, 2740], ['Anachronia', 3850, 4300]],
  osrs: [['Tirannwn', 2250, 3220], ['Kandarin', 2600, 3400], ['Fremennik Province', 2680, 3690], ['Asgarnia', 2980, 3350], ['Misthalin', 3210, 3290], ['Wilderness', 3110, 3760], ['Morytania', 3560, 3350], ['Karamja', 2850, 3040], ['Kharidian Desert', 3350, 2940], ['Great Kourend', 1650, 3720], ['Varlamore', 1560, 3090]],
};

// Windrichting van a naar b (noord = y omhoog)
export function direction(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (!dx && !dy) return '';
  const names = ['oosten', 'noordoosten', 'noorden', 'noordwesten', 'westen', 'zuidwesten', 'zuiden', 'zuidoosten'];
  return names[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
}

// Eilanden waar je niet heen kunt lopen (RS3): [naam, x0, y0, x1, y1, uitleg]
export const ISLANDS = [
  ['Crandor', 2810, 3225, 2875, 3315, 'Crandor is een eiland. Je komt er voor het eerst tijdens Dragon Slayer'],
  ['Waterbirth Island', 2485, 3700, 2565, 3785, 'Waterbirth Island is een eiland. Neem de boot vanuit Rellekka'],
];
export const islandAt = (p) => { const i = p && !(p.mapId > 0 && p.mapId !== 28) && ISLANDS.find(([, a, b, c, d]) => p.x >= a && p.x <= c && p.y >= b && p.y <= d); return i ? { name: i[0], text: i[5] } : null; };

// Hoe kom je er? { t: beste teleport die je zeker hebt, dist, dir }. null als er niets in de buurt is.
export function wayTo(p, teleports, ctx) {
  if (!p || (p.mapId != null && p.mapId !== -1 && p.mapId !== 28 && p.mapId !== 0)) return null;
  const r = howToGet(p, teleports, ctx);
  const o = r.options.find((x) => x.check.status === 'ok') || null;
  return o ? { t: o.t, dist: o.dist, dir: direction(o.t, p), secs: o.secs, under: o.entrance, island: o.t.kind === 'lodestone' ? islandAt(p) : null } : null;
}

// Plekken voor één grondstof, dichtst bij een teleport eerst; een plek met meer rocks wint bij gelijke afstand
export function spotsNear(spots, teleports, ctx, n = 6) {
  return (spots || []).map(([x, y, count]) => ({ x, y, n: count, way: wayTo({ x, y, plane: 0 }, teleports, ctx) }))
    .sort((a, b) => (a.way ? a.way.dist + (a.way.island ? 1e3 : 0) : 1e6) - Math.min(a.n, 10) * 4 - ((b.way ? b.way.dist + (b.way.island ? 1e3 : 0) : 1e6) - Math.min(b.n, 10) * 4)).slice(0, n);
}

// Wat past bij jouw level: de hoogste grondstof die je al kunt en die ook echt ergens te vinden is
export function bestResource(skill, level, data) {
  const list = (SKILL_SPOTS[skill] || []).filter(([page]) => (data?.[skill]?.[page]?.spots || []).length);
  return [...list].reverse().find(([, l]) => l != null && l <= (level ?? 1)) || list[0] || null;
}

// Naam van een plek: de mijn, opgraving of stad vlakbij, anders de teleport
export function placeName(p, points, way) {
  if (way?.island) return way.island.name;
  let best = null;
  for (const [k, x, y, pl, mid, label] of points || []) {
    if (!label || pl || (mid !== -1 && mid !== 28) || !['rs3_mine', 'rs3_city', 'rs3_guild'].includes(k)) continue;
    const d = tiles({ x, y }, p) + (k === 'rs3_mine' ? 0 : 12);
    if (d <= (k === 'rs3_city' ? 70 : 34) && (!best || d < best.d)) best = { d, label };
  }
  return best ? best.label : way ? `Omgeving ${way.t.name.replace(/ lodestone$/i, '')}` : 'Afgelegen plek';
}
