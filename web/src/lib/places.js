// Het ontwerp van tick.: elk deel is een plek in Gielinor, met eigen beeld en kleur.
// Standaard voor iedereen; settings.ui === 'v2' is het oude ontwerp (legacy), aan te zetten in Instellingen.
import { SKILL_PLACES, OSRS_SKILL_PLACES } from '../../../server/shared/skillplaces.js';

export { SKILL_PLACES };
export const placesOf = (game) => (game === 'rs3' ? SKILL_PLACES : OSRS_SKILL_PLACES);
export const skillPlace = (game, skill) => placesOf(game)[skill] || null;
export const PLACES = [
  { key: 'vandaag', label: 'Today', pages: [['', 'Overview'], ['ask', 'Ask tick.'], ['goals', 'Goals'], ['play', 'Play now'], ['radar', 'Unlocks'], ['progress', 'Progress'], ['sessions', 'Sessions'], ['wrapped', 'Wrapped']] },
  { key: 'geld', label: 'Money', pages: [['ge', 'GE-terminal'], ['market', 'Market radar'], ['patch', 'Patch impact', 'rs3'], ['wealth', 'Wealth'], ['money', 'Money making']] },
  { key: 'avontuur', label: 'Adventure', pages: [['quests', 'Quests'], ['questroute', 'Quest route'], ['bosses', 'Boss ladder'], ['pvm', 'PvM'], ['gear', 'Gear'], ['bars', 'Action bars', 'rs3'], ['map', 'Map'], ['lodestones', 'Lodestones', 'rs3'], ['clues', 'Clues'], ['combat', 'Combat Achievements', 'osrs'], ['diaries', { rs3: 'Achievements', osrs: 'Diaries' }], ['cape', 'Comp cape', 'rs3'], ['titles', 'Titles', 'rs3'], ['wiki', 'Wiki']] },
  { key: 'skills', label: 'Skills', pages: [['skills', 'All skills'], ['archaeology', 'Archaeology', 'rs3'], ['invention', 'Invention', 'rs3'], ['house', 'House planner', 'rs3'], ['tools', 'Calculators']] },
];
const COLORS = {
  rs3: { vandaag: ['#ffd98a', '#0f150c'], geld: ['#ffb35c', '#170b09'], avontuur: ['#c9a2ff', '#130a20'], skills: ['#9af0c4', '#0b1726'] },
  osrs: { vandaag: ['#8fe3c8', '#0a1311'], geld: ['#ffc861', '#15110a'], avontuur: ['#ff9382', '#170a0c'], skills: ['#b9dc7a', '#0e150a'] },
};
export const isV3 = (settings) => settings?.ui !== 'v2';
export const pagesOf = (place, game) => place.pages.filter(([, , only]) => !only || only === game).map(([k, l]) => [k, typeof l === 'string' ? l : l[game]]);
// Bij welke plek hoort een pagina? Instellingen en onbekende pagina's vallen onder Vandaag.
export const placeOf = (section) => PLACES.find((p) => p.pages.some(([k]) => k === (section || ''))) || PLACES[0];
// skill: alleen op Vandaag; dan horen beeld en kleur bij die skill
const themed = (game, key, skill) => (key === 'vandaag' && skillPlace(game, skill)) || null;
export const placeColors = (game, key, skill) => { const t = themed(game, key, skill); if (t) return { accent: t.accent, ground: t.ground }; const [accent, ground] = COLORS[game]?.[key] || COLORS.rs3.vandaag; return { accent, ground }; };
export const artUrl = (game, key, skill) => (themed(game, key, skill) ? `/api/art/${game}-skill-${skill.toLowerCase()}` : game === 'rs3' && key === 'vandaag' ? '/api/art/rs3-vandaag-start' : `/api/art/${game}-${key}`);
export const figureUrl = (game, skill) => (skillPlace(game, skill)?.fig ? `/api/art/${game}-figuur-${skill.toLowerCase()}` : null);
// 'auto' (volgt je skill) of een vaste skill-plek die je zelf koos
export const fixedPlace = (settings) => (skillPlace(settings?.game === 'osrs' ? 'osrs' : 'rs3', settings?.place) ? settings.place : null);
