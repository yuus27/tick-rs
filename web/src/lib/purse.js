// Money making en Wealth in het nieuwe ontwerp (RS3). Puur rekenwerk.
import { curGame } from './games.js';
const M = 1e6, STEPS = [1, 2.5, 5, 10, 25, 50, 100, 250, 500, 1000, 2147, 5000, 10000, 25000, 50000, 100000].map((x) => x * M);

// Waar werk je naartoe? Je eigen GP-goals eerst, anders ronde bedragen.
export function gpMarks(total, goals = []) {
  const own = goals.filter((g) => g.game === curGame() && g.type === 'gp' && !g.doneAt && g.amount > total).map((g) => g.amount).sort((a, b) => a - b);
  const next = STEPS.filter((s) => s > total * 1.02);
  const first = own[0] ?? next[0];
  if (first == null) return [];
  const second = own[1] ?? next.find((s) => s >= first * 1.9);
  return [{ v: first, own: own.includes(first) }, ...(second ? [{ v: second, own: own.includes(second) }] : [])];
}
export function timeText(h) {
  if (!Number.isFinite(h) || h < 0) return null;
  const m = Math.round(h * 60), H = Math.floor(m / 60), r = m % 60;
  if (m < 60) return `${Math.max(1, m)} ${m <= 1 ? 'minuut' : 'minuten'}`;
  if (H >= 20) return `${H} uur`;
  return `${H} uur${r ? ` en ${r} ${r === 1 ? 'minuut' : 'minuten'}` : ''}`;
}
export const LEVELS = [['all', 'Alles'], ['Low', 'Film erbij'], ['Moderate', 'Half opletten'], ['High', 'Vol erin']];
// Methodes die je nu kunt doen, beste eerst. Bijna-aanbevolen telt mee, maar pas na een ruime marge
export function methodsFor(judged, intensity = 'all') {
  return judged.filter((m) => m.profit > 0 && (m.status === 'ok' || m.status === 'stretch') && (intensity === 'all' || new RegExp(intensity === 'Moderate' ? 'moder|medium' : intensity, 'i').test(m.intensity || ''))).sort((a, b) => b.profit - a.profit);
}
// Eén zin over de laatste week
export function weekLine(g, short) {
  if (!g) return 'Vanaf morgen zie je hier hoeveel er bijkomt.';
  const days = Math.max(1, Math.round(g.span)), when = days >= 6 && days <= 8 ? 'de afgelopen week' : days === 1 ? 'sinds gisteren' : `de afgelopen ${days} dagen`;
  if (Math.abs(g.delta) < 1000) return `Er veranderde ${when} bijna niets.`;
  const why = [[g.flips, 'flips'], [g.ge, 'handel op de GE'], [g.prices, 'prijzen van je items'], [g.rest, 'spelen']].filter(([v]) => Math.sign(v) === Math.sign(g.delta)).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))[0];
  return `Er ${g.delta > 0 ? 'kwam' : 'ging'} ${when} ${short(Math.abs(g.delta))} ${g.delta > 0 ? 'bij' : 'af'}${why ? `, vooral door ${why[1] === 'prijzen van je items' ? 'de prijzen van je items' : why[1]}` : ''}.`;
}
