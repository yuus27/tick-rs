// Trainen: wat doe je nu, wanneer komt er iets beters, en wat neem je mee? Puur rekenwerk, plus het onthouden van je keuze.
// Het kleine venster en de pagina delen die keuze via de browseropslag.
import { useSyncExternalStore } from 'react';
import { route, rateAt } from './calcplan.js';
import { bring, fine } from './stages.js';
import { methodArt } from './methodart.js';
import { xpFor } from './xp.js';
import { skillMax, curGame } from './games.js';

export const artOf = (skill, m) => { if (!m) return { fig: null, bg: null, page: null }; const a = methodArt(skill, m.base ? { id: m.base } : m); return m.base ? { fig: m.fig || null, bg: m.bg || null, page: m.page || a.page } : a; };
const KEY = 'tick.train';
let cache = null;
const subs = new Set();
const read = () => { if (!cache) { try { cache = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { cache = {}; } } return cache; };
if (typeof window !== 'undefined') window.addEventListener?.('storage', (e) => { if (e.key === KEY) { cache = null; subs.forEach((f) => f()); } });
export function setChoice(acct, skill, id) {
  cache = { ...read(), [`${acct}|${skill}`]: id };
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* dan alleen in dit venster */ }
  subs.forEach((f) => f());
}
export function useChoice(acct, skill) {
  const all = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read);
  return all[`${acct}|${skill}`] || null;
}

// chosen = het id dat je volgt. Is er op jouw level iets beters, dan staat dat in better.
export function trainNow(methods, { skill, level, xp, levels, quests, iron = false, chosen = null }) {
  const cap = skillMax(curGame(), skill), lvl = level || 1, x = xp ?? xpFor(lvl, skill);
  if (!methods?.length) return null;
  const top = lvl >= cap, o = { skill, xp: top ? xpFor(cap - 1, skill) : x, levels, quests, iron };
  const plan = route(methods, { ...o, target: cap }), best = plan.steps[0]?.m || null;
  if (!best) return null;
  const mine = chosen && chosen !== best.id ? fine(skill, methods).find((m) => m.id === chosen && lvl >= m.from) : null;
  const m = mine || best, better = mine ? best : null;
  // Waar je naartoe werkt: het level waarop de volgende methode begint
  const to = better ? lvl : plan.steps[0].to, start = xpFor(Math.max(1, Math.min(m.from, lvl)), skill), end = xpFor(to, skill), rate = rateAt(m, lvl);
  return { m, better, rate, betterRate: better ? rateAt(better, lvl) : null, to, next: better ? null : plan.steps[1]?.m || null, plan, top,
    left: top ? 0 : Math.max(0, end - x), hours: !top && !better && rate ? Math.max(0, end - x) / rate : null, prog: better || top ? 1 : Math.min(1, Math.max(0, (x - start) / Math.max(1, end - start))), bring: bring(skill, lvl, m) };
}
