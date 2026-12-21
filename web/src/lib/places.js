// Nieuw ontwerp (preview): elk deel van tick. is een plek in Gielinor, met eigen beeld en kleur.
export const PLACES = [
  { key: 'vandaag', label: 'Vandaag', pages: [['', 'Overzicht'], ['goals', 'Doelen'], ['play', 'Nu spelen'], ['path', 'Stappenplan'], ['radar', 'Unlock-radar'], ['progress', 'Voortgang'], ['sessions', 'Sessies'], ['wrapped', 'Wrapped']] },
  { key: 'geld', label: 'Geld', pages: [['ge', 'GE-terminal'], ['market', 'Markt-radar'], ['wealth', 'Vermogen'], ['money', 'Geld verdienen']] },
  { key: 'avontuur', label: 'Avontuur', pages: [['quests', 'Quests'], ['questroute', 'Quest-route', 'rs3'], ['pvm', 'PvM'], ['gear', 'Gear'], ['map', 'Kaart'], ['clues', 'Clues', 'rs3'], ['diaries', { rs3: 'Achievements', osrs: 'Diaries' }], ['wiki', 'Wiki']] },
  { key: 'skills', label: 'Skills', pages: [['skills', 'Alle skills'], ['archaeology', 'Archaeology', 'rs3'], ['invention', 'Invention', 'rs3'], ['tools', 'Calculators']] },
];
const COLORS = {
  rs3: { vandaag: ['#5ff0cf', '#041018'], geld: ['#ffb35c', '#170b09'], avontuur: ['#c9a2ff', '#130a20'], skills: ['#9af0c4', '#0b1726'] },
  osrs: { vandaag: ['#8fe3c8', '#0a1311'], geld: ['#ffc861', '#15110a'], avontuur: ['#ff9382', '#170a0c'], skills: ['#b9dc7a', '#0e150a'] },
};
export const isPreview = (settings) => settings?.ui === 'v3';
export const pagesOf = (place, game) => place.pages.filter(([, , only]) => !only || only === game).map(([k, l]) => [k, typeof l === 'string' ? l : l[game]]);
// Bij welke plek hoort een pagina? Instellingen en onbekende pagina's vallen onder Vandaag.
export const placeOf = (section) => PLACES.find((p) => p.pages.some(([k]) => k === (section || ''))) || PLACES[0];
export const placeColors = (game, key) => { const [accent, ground] = COLORS[game]?.[key] || COLORS.rs3.vandaag; return { accent, ground }; };
export const artUrl = (game, key) => `/api/art/${game}-${key}`;
