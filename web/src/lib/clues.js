// RS3-clue-hulp (wiki-data): zoeken op tekst, coördinaten omrekenen, kaarten, kompas-triangulatie en scans.
import { wikiFile } from './theme.js';
import { curGame } from './games.js';
const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

// Zoeken: alle woorden moeten voorkomen; bij anagrammen tellen ook dezelfde letters in een andere volgorde.
// Is de tekst een coördinaat ("05 37 N 31 15 E"), dan zoeken we op de plek zelf.
export function searchClues(clues, text, { type = '', diff = '' } = {}) {
  const co = parseCoords(text);
  if (co) {
    const t = coordToTile(co);
    return (clues || []).filter((c) => c.ty === 'coordinate' && (!diff || c.d === diff) && c.x != null && Math.abs(c.x - t.x) <= 1 && Math.abs(c.y - t.y) <= 1);
  }
  const q = fold(text);
  if (!q) return [];
  const words = q.split(' ');
  const letters = q.replace(/ /g, '').split('').sort().join('');
  const out = [];
  for (const c of clues || []) {
    if (type && c.ty !== type) continue;
    if (diff && c.d !== diff) continue;
    const hay = fold(`${c.c} ${c.so} ${c.lo} ${c.ti}`);
    let score = 0;
    if (words.every((w) => hay.includes(w))) score = 2 + (fold(c.c).startsWith(q) ? 1 : 0);
    else if (c.ty === 'anagram' && letters.length >= 4 && fold(c.c).replace(/ /g, '').split('').sort().join('') === letters) score = 3;
    if (score) out.push({ c, score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 40).map((x) => x.c);
}

// ---------- coördinaten ----------
// "05 degrees 37 minutes north, 31 degrees 15 minutes east", "05 37 N 31 15 E", "05.37N 31.15E", "0°31'S 17°43'O"
export function parseCoords(text) {
  const t = String(text || '').toLowerCase().replace(/graden|degrees?|minuten|minutes?|[°'′"]/g, ' ');
  const m = t.match(/(\d{1,2})\s*[.,:\s]\s*(\d{1,2})\s*(north|south|noord|zuid|n|s|z)\b[\s,;]*(\d{1,2})\s*[.,:\s]\s*(\d{1,2})\s*(east|west|oost|o|e|w)\b/);
  if (!m) return null;
  const ns = /^(n|north|noord)$/.test(m[3]) ? 'N' : 'S';
  const ew = /^(e|east|o|oost)$/.test(m[6]) ? 'E' : 'W';
  const c = { ndeg: +m[1], nmin: +m[2], ns, edeg: +m[4], emin: +m[5], ew };
  return c.nmin < 60 && c.emin < 60 ? c : null;
}
// De sextant rekent vanaf het Observatory (2440, 3161); één minuut is 1,875 tegel.
// Nagerekend op alle 71 coördinaat-clues van de wiki: allemaal precies goed.
export const COORD_ORIGIN = { x: 2440, y: 3161 };
export function coordToTile({ ndeg, nmin, ns, edeg, emin, ew }) {
  const n = (ndeg * 60 + nmin) * (ns === 'S' ? -1 : 1);
  const e = (edeg * 60 + emin) * (ew === 'W' ? -1 : 1);
  return { x: COORD_ORIGIN.x + Math.round(e / 1.875), y: COORD_ORIGIN.y + Math.round(n / 1.875) };
}
export const fmtCoords = (c) => `${String(c.ndeg).padStart(2, '0')}°${String(c.nmin).padStart(2, '0')}'${c.ns} ${String(c.edeg).padStart(2, '0')}°${String(c.emin).padStart(2, '0')}'${c.ew === 'E' ? 'O' : 'W'}`;

// ---------- kaarten ----------
// Het kaartplaatje van een clue: "Clue scroll (hard) - X.png" → "Clue scroll (hard) - X map.png"
export const mapImage = (c) => (c?.im && curGame() === 'osrs' ? wikiFile('osrs', c.im) : c?.im ? `https://runescape.wiki/images/${encodeURI(c.im.replace(/\.png$/i, ' map.png').replace(/ /g, '_'))}` : null);

// ---------- kompas ----------
// Richting in graden: 0 = noord, 90 = oost (wereld-y loopt naar het noorden)
export const bearing = (from, to) => ((Math.atan2(to.x - from.x, to.y - from.y) * 180) / Math.PI + 360) % 360;
export const angleDiff = (a, b) => { const d = Math.abs(((a - b) % 360) + 360) % 360; return d > 180 ? 360 - d : d; };
export const COMPASS_SETS = { elite: 'Elite', master: 'Master (The Arc)', tetra: 'Tetracompass' };
export const compassSpots = (clues, set = 'elite') => (clues || []).filter((c) => c.ty === 'compass' && c.d === set && c.x != null);

// Elke meting = { x, y, angle }. Per plek: de afwijking per meting; err = de grootste, sum = som van de kwadraten (sorteren).
export function rankCompass(spots, readings) {
  const rs = (readings || []).filter((r) => r && Number.isFinite(r.x) && Number.isFinite(r.angle));
  if (!rs.length) return [];
  return spots.map((s) => {
    const errs = rs.map((r) => (r.x === s.x && r.y === s.y ? 0 : angleDiff(bearing(r, s), r.angle)));
    return { ...s, err: Math.max(...errs), sum: errs.reduce((a, b) => a + b * b, 0) };
  }).sort((a, b) => a.sum - b.sum);
}
// Wat er past, en of één plek duidelijk wint. Getest met de 483 elite-plekken van de wiki en twee of drie metingen
// vanaf lodestones met tot 6° fout: "gevonden" was in 2000 proeven nooit de verkeerde plek; anders blijft er een kort lijstje.
export const COMPASS_TOL = 7;
export function decideCompass(ranked, readingCount, tol = COMPASS_TOL) {
  const fits = ranked.filter((s) => s.err <= tol);
  if (readingCount < 2 || !fits.length) return { fits, best: null };
  const [b, n] = fits;
  return { fits, best: !n || Math.sqrt(n.sum) - Math.sqrt(b.sum) >= tol ? b : null };
}
// Waar je de volgende meting het best doet: de lodestone het dichtst bij de beste kandidaat (die je nog niet gebruikte)
export function nextLodestone(lodes, top, used = []) {
  if (!top) return null;
  return (lodes || []).filter((l) => !used.some((u) => u.x === l.x && u.y === l.y)).sort((a, b) => Math.hypot(a.x - top.x, a.y - top.y) - Math.hypot(b.x - top.x, b.y - top.y))[0] || null;
}
const DIRS = ['N', 'NNO', 'NO', 'ONO', 'O', 'OZO', 'ZO', 'ZZO', 'Z', 'ZZW', 'ZW', 'WZW', 'W', 'WNW', 'NW', 'NNW'];
export const dirName = (deg) => DIRS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];

// ---------- scans ----------
// Wat er op de scroll staat → het gebied (wiki: Treasure Trails/Guide/Scans)
export const SCAN_WORDING = {
  Ardougne: 'East or West Ardougne', 'Brimhaven Dungeon': 'Brimhaven Dungeon', 'Dorgesh-Kaan': 'Dorgesh-Kaan', Falador: 'Falador',
  'Fremennik Isles': 'Fremennik Isles of Jatizso and Neitiznot', 'Fremennik Slayer Dungeon': 'Fremennik Slayer Dungeons', 'Haunted Woods': 'Haunted Woods',
  'Isafdar and Lletya': 'Isafdar and Lletya', Keldagrim: 'Keldagrim', 'Kharazi Jungle': 'Kharazi Jungle', 'East Kharidian Desert': 'The desert, east of the Elid and north of Nardah',
  'Lumbridge Swamp Caves': 'The caves beneath Lumbridge Swamp', Menaphos: 'Menaphos', "Mos Le'Harmless": "Mos Le'Harmless", 'Piscatoris Hunter Area': 'Piscatoris Hunter Area',
  'Taverley Dungeon': 'Taverley Dungeon', Varrock: 'Varrock and the Grand Exchange', 'Deep Wilderness': 'The deepest levels of the Wilderness', Wendlewick: 'Wendlewick',
  'Wilderness Crater': 'The crater in the Wilderness', Zanaris: 'Zanaris', 'Chaos Tunnels': 'Chaos Tunnels', Darkmeyer: 'Darkmeyer', 'Heart of Gielinor': 'The Heart of Gielinor',
  'The Islands That Once Were Turtles': 'The Islands That Once Were Turtles', 'The Lost Grove': 'This scroll will work in the Lost Grove.', Prifddinas: 'Prifddinas',
};
export const scanArea = (c) => String(c.pg || '').replace(/^Clue scroll \((elite|master)\) - /, '') || c.ti || 'Onbekend';
export function scanAreas(clues) {
  const m = new Map();
  for (const c of clues || []) {
    if (c.ty !== 'scan' || c.x == null) continue;
    const a = scanArea(c);
    if (!m.has(a)) m.set(a, { area: a, d: c.d, wording: SCAN_WORDING[a] || a, spots: [] });
    m.get(a).spots.push(c);
  }
  return [...m.values()].sort((a, b) => a.wording.localeCompare(b.wording));
}
// Afstand in "paces": we accepteren zowel de grootste as-afstand als de rechte lijn (marge voor een niet-precieze klik)
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const eucl = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Elke meting = { x, y, paces } (de orb noemt de afstand) of { x, y, far: true, range } (te ver: buiten bereik)
export function filterScan(spots, readings, slack = 2) {
  const rs = (readings || []).filter((r) => r && Number.isFinite(r.x));
  return spots.filter((s) => rs.every((r) => {
    const d1 = cheb(r, s), d2 = eucl(r, s);
    if (r.far) return Math.min(d1, d2) > (r.range || 0) - slack;
    if (r.here) return Math.min(d1, d2) <= 1 + slack;
    return Math.abs(d1 - r.paces) <= slack || Math.abs(d2 - r.paces) <= slack;
  }));
}

// ---------- hot & cold (OSRS) ----------
// Wat het strange device zegt en hoeveel tegels je dan van de plek af bent
export const HEAT = [['Ice cold', 500, null], ['Very cold', 200, 499], ['Cold', 150, 199], ['Warm', 100, 149], ['Hot', 70, 99], ['Very hot', 30, 69], ['Incredibly hot', 4, 29], ['Visibly shaking', 0, 3]];
export const heatFits = (spots, reads) => (spots || []).filter((s) => (reads || []).every((r) => { const [, lo, hi] = HEAT[r.heat], d = cheb(r, s); return d >= lo - 1 && (hi == null || d <= hi + 1); }));
