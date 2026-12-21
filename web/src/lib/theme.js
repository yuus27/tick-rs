// Thema = sfeer × basis × accent.
//  sfeer:  "ingame" (RuneScape: steen/goud voor OSRS, staal/gloed voor RS3, echte game-plaatjes en lettertype)
//          of "strak" (minimaal).
//  basis:  nacht (standaard), schemer of dag (licht).
//  accent: automatisch per game, of een vaste kleur.
import { isPreview, placeColors, placeOf } from './places.js';

export const themeOf = (settings) => (settings?.theme === 'strak' || isPreview(settings) ? 'strak' : 'ingame');

export const BASES = [
  { key: 'nacht', label: 'Nacht', hint: 'Diep donker' },
  { key: 'schemer', label: 'Schemer', hint: 'Zachter donker' },
  { key: 'dag', label: 'Dag', hint: 'Licht' },
];
export const baseOf = (settings) => (BASES.some((b) => b.key === settings?.base) ? settings.base : 'nacht');

// c = op donker, d = op licht (genoeg contrast op een witte achtergrond)
export const ACCENTS = {
  goud: { label: 'Goud', c: '#E9B85A', d: '#94650F' },
  staal: { label: 'Staal', c: '#7FCBFF', d: '#1D6AA8' },
  smaragd: { label: 'Smaragd', c: '#5FD3A4', d: '#127A50' },
  robijn: { label: 'Robijn', c: '#F07A68', d: '#B23A28' },
  amethist: { label: 'Amethist', c: '#B9A2FF', d: '#6346C9' },
  zilver: { label: 'Zilver', c: '#C9CED6', d: '#4E5563' },
};
// Automatisch: OSRS goud, RS3 staal (in-game) of de eigen kleur van de game (strak)
export const autoAccent = (game) => (game === 'rs3' ? 'staal' : 'goud');
export const accentOf = (settings) => (ACCENTS[settings?.accent] ? settings.accent : 'auto');

const hexToRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = (h) => { const [r, g, b] = hexToRgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

// De accentkleuren die de app als CSS-variabelen zet
export function themeColors(settings, game, cfg, section, skill) {
  // Nieuw ontwerp (preview): kleur en ondergrond horen bij de plek waar je bent
  if (isPreview(settings)) {
    const c = placeColors(game, placeOf(section).key, skill);
    const [r, g, b] = hexToRgb(c.accent);
    return { theme: 'strak', base: 'nacht', accent: c.accent, soft: `rgba(${r},${g},${b},.15)`, ink: c.ground, ground: c.ground };
  }
  const theme = themeOf(settings);
  const base = baseOf(settings);
  const light = base === 'dag';
  const pick = accentOf(settings);
  let accent;
  if (pick !== 'auto') accent = light ? ACCENTS[pick].d : ACCENTS[pick].c;
  else if (theme === 'ingame') accent = light ? ACCENTS[autoAccent(game)].d : ACCENTS[autoAccent(game)].c;
  else accent = light ? (game === 'rs3' ? ACCENTS.staal.d : ACCENTS.goud.d) : cfg.accent;
  const [r, g, b] = hexToRgb(accent);
  return {
    theme, base,
    accent,
    soft: `rgba(${r},${g},${b},${light ? 0.12 : 0.14})`,
    ink: lum(accent) > 0.35 ? '#15110A' : '#FFFFFF',
  };
}

const WIKI = { osrs: 'https://oldschool.runescape.wiki', rs3: 'https://runescape.wiki' };
export const wikiFile = (game, file) => `${WIKI[game] || WIKI.osrs}/images/${encodeURIComponent(file.replace(/ /g, '_'))}`;

// Muntenstapel zoals in de game: het plaatje groeit mee met het bedrag
const COIN_STEPS = [[10000, 10000], [1000, 1000], [250, 250], [100, 100], [25, 25], [5, 5], [4, 4], [3, 3], [2, 2], [1, 1]];
export function coinsFile(n) {
  const a = Math.abs(Number(n) || 0);
  for (const [min, f] of COIN_STEPS) if (a >= min) return `Coins_${f}.png`;
  return 'Coins_1.png';
}
// In-game kleuren voor bedragen: geel, wit vanaf 100K, groen vanaf 10M
export const gpTone = (n) => {
  const a = Math.abs(Number(n) || 0);
  return a >= 1e7 ? 'm' : a >= 1e5 ? 'k' : 'y';
};

export const skillCapeFile = (game, skill) => `${skill}_cape.png`;
export const questIconFile = (game) => (game === 'rs3' ? 'Quest.png' : 'Quest_point_icon.png');
export const npcFile = () => 'Hans_chathead.png';
