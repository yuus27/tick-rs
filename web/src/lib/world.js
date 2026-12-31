// De wereld achter het nieuwe ontwerp: welke plek je ziet, hoe laat het er is en welk seizoen. Puur rekenwerk.
import { bossesOf } from './bosses.js';
import { artUrl, placeColors, placeOf, skillPlace } from './places.js';
import { curGame } from './games.js';
import { BOSS_PLACES } from '../../../server/shared/bossplaces.js';

// Plekken zonder open lucht: daar valt geen sneeuw en verandert het licht nauwelijks
const INSIDE = new Set(['Mining', 'Firemaking', 'Divination', 'Invention']);
// City of Um is een eigen rijk: geen daglicht, wel weer
const REALM = new Set(['Necromancy']);
const FX = { Necromancy: 'mist', Slayer: 'mist', Dungeoneering: 'mist', Smithing: 'ember', Firemaking: 'ember', Cooking: 'ember', Strength: 'ember', Woodcutting: 'leaf', Fletching: 'leaf', Farming: 'leaf', Herblore: 'leaf', Magic: 'spark', Runecrafting: 'spark', Divination: 'spark', Invention: 'spark', Summoning: 'spark', Fishing: 'spray', Sailing: 'spray', Runecraft: 'spark', Hitpoints: 'ember', Prayer: 'light' };

export function skillScene(skill, game = curGame()) {
  const p = skillPlace(game, skill);
  return p ? { key: `skill:${skill}`, img: `/api/art/${game}-skill-${skill.toLowerCase()}`, accent: p.accent, ground: p.ground, name: p.place, fx: FX[skill] || 'dust', sun: INSIDE.has(skill) || REALM.has(skill) ? 0.3 : 1, sky: !INSIDE.has(skill), fig: p.fig ? `/api/art/${game}-figuur-${skill.toLowerCase()}` : null } : null;
}
export function bossScene(key) {
  if (curGame() === 'osrs') { const b = bossesOf('osrs').find((x) => x.key === key); return { key: `boss:${key}`, img: b ? `/api/art/osrs-bossplek-${key}` : '/api/art/osrs-avontuur', ...(b ? { accent: b.place[1], ground: b.place[2] } : placeColors('osrs', 'avontuur')), name: null, fx: b?.place[3] || 'dust', sun: 0.3, sky: false, fig: b ? `/api/art/osrs-boss-${key}` : null }; }
  const p = BOSS_PLACES[key];
  const c = p ? { accent: p[1], ground: p[2] } : placeColors('rs3', 'avontuur');
  return { key: `boss:${key}`, img: p ? `/api/art/rs3-bossplek-${key}` : '/api/art/rs3-avontuur', ...c, name: null, fx: p?.[3] || 'dust', sun: 0.3, sky: false, fig: `/api/art/rs3-boss-${key}` };
}
// Een quest krijgt het plaatje van zijn wikipagina; de kleur blijft die van Adventure
export function questScene(title, img) {
  return img ? { key: `quest:${title}`, img, remote: true, ...placeColors(curGame(), 'avontuur'), name: null, fx: 'dust', sun: 0.3, sky: false, fig: null } : null;
}
export function placeScene(game, place, skill = null) {
  if (place === 'vandaag' && skillPlace(game, skill)) return skillScene(skill, game);
  return { key: `${game}:${place}`, img: artUrl(game, place), ...placeColors(game, place), name: null, fx: 'dust', sun: 1, sky: true, fig: null };
}
// Welke plek hoort bij een pagina? skill = waar je mee bezig bent (of je vaste plek)
export function routeScene({ game, parts = [], skill = null, fixed = null }) {
  const [a, b] = [parts[0] || '', parts[1] ? decodeURIComponent(parts[1]) : null];
  if (!fixed) {
    if (a === 'bosses' && b && b !== 'collection') return bossScene(b);
    if (a === 'skills' && b && skillPlace(game, b)) return skillScene(b, game);
  }
  return placeScene(game, placeOf(a).key, fixed || skill);
}

// ---------- seizoen ----------
export const SEASONS = { kerst: 'Kerst', nieuw: 'Oud en nieuw', winter: 'Winter', lente: 'Lente', zomer: 'Zomer', herfst: 'Herfst', halloween: 'Halloween' };
export function seasonOf(d = new Date()) {
  const v = (d.getMonth() + 1) * 100 + d.getDate();
  return v >= 1227 || v <= 101 ? 'nieuw' : v >= 1206 ? 'kerst' : v < 320 ? 'winter' : v < 621 ? 'lente' : v < 922 ? 'zomer' : v >= 1018 && v <= 1031 ? 'halloween' : 'herfst';
}
export const isDark = (hour) => hour >= 19 || hour < 6;

// Kleur over het beeld heen. sky: open lucht krijgt het hele effect, binnen maar een beetje.
const g = (...x) => `linear-gradient(180deg, ${x.join(', ')})`;
const c = (rgb, a) => `rgba(${rgb}, ${a.toFixed(3)})`;
export function seasonTint(season, sky, dark) {
  const k = sky ? 1 : 0.35;
  switch (season) {
    case 'kerst': return g(c('150,190,255', 0.16 * k), 'transparent 45%', c('225,238,255', 0.2 * k));
    case 'nieuw': return g(c('70,50,150', (dark ? 0.22 : 0.1) * k), 'transparent 60%');
    case 'winter': return g(c('150,195,255', 0.24 * k), `${c('170,205,255', 0.08 * k)} 50%`, c('225,238,255', 0.24 * k));
    case 'lente': return g(c('255,170,212', 0.34 * k), 'transparent 55%', c('170,230,130', 0.1 * k));
    case 'zomer': return `radial-gradient(circle at 78% 0%, ${c(dark ? '255,170,90' : '255,226,130', (dark ? 0.16 : 0.55) * k)}, transparent 52%)`;
    case 'herfst': return g(c('255,130,50', 0.2 * k), 'transparent 50%', c('150,70,20', 0.2 * k));
    case 'halloween': return `radial-gradient(circle at 74% 16%, ${c('255,150,50', 0.42)}, transparent 34%), ${g(c('60,10,60', 0.4), c('120,45,0', 0.26))}`;
    default: return 'none';
  }
}
export const SEASON_LOOK = { kerst: 'saturate(.72) brightness(1.05)', winter: 'saturate(.38) brightness(1.14) contrast(1.05)', lente: 'hue-rotate(14deg) saturate(1.22) brightness(1.1)', zomer: 'sepia(.22) saturate(1.5) brightness(1.13)', herfst: 'sepia(.5) hue-rotate(-16deg) saturate(1.55)' };

// ---------- tijd van de dag ----------
// [uur, kleur over het beeld, helderheid, gloed, sterkte van de gloed]
const DAYLIGHT = [[0, [74, 92, 158], 0.7, [30, 56, 130], 0.12], [5, [92, 100, 164], 0.74, [50, 62, 140], 0.13], [7, [255, 190, 165], 0.9, [255, 140, 90], 0.2], [10, [255, 252, 246], 1.22, [255, 240, 210], 0.05], [16, [255, 248, 232], 1.18, [255, 230, 190], 0.05], [19, [255, 170, 115], 0.86, [255, 110, 40], 0.22], [21, [136, 116, 176], 0.76, [120, 64, 140], 0.14], [24, [74, 92, 158], 0.7, [30, 56, 130], 0.12]];
const NEUTRAL = { grade: 'rgb(255,255,255)', glow: 'none', bright: 1 };
export function daylight(hour, sun = 1) {
  if (hour == null) return NEUTRAL;
  let i = 0;
  while (i < DAYLIGHT.length - 2 && hour >= DAYLIGHT[i + 1][0]) i++;
  const [A, B] = [DAYLIGHT[i], DAYLIGHT[i + 1]], u = (hour - A[0]) / (B[0] - A[0]), mix = (a, b) => a + (b - a) * u;
  const grade = A[1].map((v, j) => Math.round(255 + (mix(v, B[1][j]) - 255) * sun));
  const glow = A[3].map((v, j) => Math.round(mix(v, B[3][j])));
  return { grade: `rgb(${grade})`, glow: `linear-gradient(200deg, ${c(String(glow), mix(A[4], B[4]) * sun * 2.2)}, transparent 60%)`, bright: 1 + (mix(A[2], B[2]) - 1) * sun };
}
export const hourOf = (d = new Date()) => d.getHours() + d.getMinutes() / 60;

// Wat iemand in Instellingen koos
export const worldSettings = (s) => ({ motion: s?.motion !== 'rust', seasons: s?.seasons !== false, daylight: s?.daylight !== false });

// ---------- deeltjes ----------
// Welke deeltjes horen er bij deze plek en dit seizoen: [[soort, aantal], …] voor een breed scherm
const COUNT = { mist: 7, light: 28, dust: 26, ember: 40, leaf: 17, spark: 26, spray: 34, torch: 26 };
const WEATHER = { kerst: ['snow', 150], winter: ['snow', 210], lente: ['petal', 42], zomer: ['fly', 26], herfst: ['leaf', 34] };
export function particlesFor(scene, season) {
  const own = [scene.fx, COUNT[scene.fx] || 20], w = scene.sky ? WEATHER[season] : null;
  const out = w ? [w, ...(scene.sun < 1 ? [[own[0], Math.round(own[1] * 0.6)]] : [])] : [own];
  if (season === 'halloween') { out.push(['bat', 9]); if (scene.fx !== 'mist') out.push(['mist', 5]); }
  return out;
}
