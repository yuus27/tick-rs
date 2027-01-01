// Een flip loopt in stappen: gepland, kopen, verkopen, klaar. Winst telt pas mee als hij klaar is.
// Een bond is een geval apart: geen GE-tax, maar na het kopen kost het 10% van de guide price om hem weer tradeable te maken.
import { GAMES } from './games.js';

export const BOND = { osrs: 13190, rs3: 29492 };
export const isBond = (x) => !!x && (Object.values(BOND).includes(Number(x.itemId ?? x.id)) || /^(old school )?bond$/i.test(String(x.name || '').trim()));
export const bondFee = (guide) => (guide > 0 ? Math.round(guide * 0.1) : 0);

export const STEPS = [['plan', 'Gepland'], ['buy', 'Kopen'], ['sell', 'Verkopen'], ['done', 'Klaar']];
const KEYS = STEPS.map((x) => x[0]);
// Flips van voor deze stappen hebben geen step: die zijn klaar
export const stepOf = (j) => (KEYS.includes(j?.step) ? j.step : 'done');
export const flipDone = (j) => stepOf(j) === 'done';
// Een stap verder (1) of terug (-1). De datum wordt die van de laatste klik.
export const moveFlip = (j, d, t = Date.now()) => { const i = Math.max(0, Math.min(KEYS.length - 1, KEYS.indexOf(stepOf(j)) + d)); return KEYS[i] === stepOf(j) ? j : { ...j, step: KEYS[i], at: t }; };

// Wat er per stuk van de verkoopprijs af gaat
export const flipTax = (game, j, settings) => (isBond(j) ? 0 : GAMES[game].tax(j.sell || 0, settings) || 0);
export const flipFee = (j) => (isBond(j) && !j.owned ? bondFee(j.guide || j.buy || 0) : 0);
export const flipProfit = (game, j, settings) => ((j.sell || 0) - (j.buy || 0) - flipTax(game, j, settings) - flipFee(j)) * (j.qty || 1);

// Lopende flips: wat je verwacht en hoeveel gp er nu in vastzit
export function openFlips(list, game, settings) {
  const open = (list || []).filter((j) => j.game === game && !flipDone(j)).sort((a, b) => KEYS.indexOf(stepOf(b)) - KEYS.indexOf(stepOf(a)) || (b.at || 0) - (a.at || 0));
  return { open, expect: open.reduce((a, j) => a + flipProfit(game, j, settings), 0), tied: open.filter((j) => stepOf(j) !== 'plan').reduce((a, j) => a + (j.buy || 0) * (j.qty || 1), 0) };
}

// ---------- watchlist in groepen ----------
export const cleanGroup = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 24);
// Alle groepen op volgorde, met wat nergens in zit als laatste
export function grouped(list, groups) {
  const known = new Set(groups || []), out = (groups || []).map((g) => ({ g, items: (list || []).filter((x) => x.g === g) })), rest = (list || []).filter((x) => !x.g || !known.has(x.g));
  return rest.length ? [...out, { g: null, items: rest }] : out;
}
