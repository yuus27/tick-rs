// Vermogen per account: cash (zelf ingevuld; flips, GE-sync en losse cash-wijzigingen daarna tellen mee) +
// bezittingen tegen wat ze nu opleveren op de GE. Elke dag één stand, zodat we groei kunnen laten zien en uitsplitsen.
import { countedBetween } from './progress.js';
import { flipProfit } from './session.js';
import { sellValue } from './pricebook.js';

const DAY = 864e5;
export const dayKey = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE'); // JJJJ-MM-DD, lokale tijd
const owns = (j, game, owner) => j.game === game && (!j.owner || j.owner === owner);

// "412m", "1,2b", "350k", "12.500.000" → getal
export function parseGp(s) {
  const t = String(s ?? '').trim().toLowerCase().replace(/\s/g, '');
  if (!t) return null;
  const m = t.match(/^([\d.,]+)([kmb])?$/);
  if (!m) return null;
  let num = m[1];
  // Met een eenheid is een komma of punt een decimaalteken; zonder eenheid zijn het duizendtallen
  num = m[2] ? num.replace(',', '.') : num.replace(/[.,]/g, '');
  const v = Number(num) * (m[2] === 'b' ? 1e9 : m[2] === 'm' ? 1e6 : m[2] === 'k' ? 1e3 : 1);
  return Number.isFinite(v) ? Math.round(v) : null;
}

// Flips tellen mee in je cash, behalve als de GE-sync aan staat: die ziet die handel dan al
const flipCounts = (w, j) => !(w?.ge?.on && (j.at || 0) >= (w.ge.since || 0));
// Cash-wijzigingen (GE-sync, handmatig, AI) na je laatste invoer
export const adjSince = (w, from = w?.cashAt || 0) => (w?.adj || []).filter((a) => (a.t || 0) > from);

// Huidige stand van één account. Bezittingen tellen tegen wat je krijgt als je ze nu verkoopt (instant sell min tax).
export function wealthNow(w, journal, game, owner, settings, book) {
  if (!w) return null;
  const cash = w.cash || 0;
  const flips = (journal || []).filter((j) => owns(j, game, owner) && (j.at || 0) > (w.cashAt || 0) && flipCounts(w, j));
  const flipsSince = flips.reduce((a, j) => a + flipProfit(game, j, settings), 0);
  const adj = adjSince(w);
  const adjTotal = adj.reduce((a, x) => a + (x.amt || 0), 0);
  const px = {};
  const q = {};
  let items = 0;
  let unpriced = 0;
  for (const h of w.holdings || []) {
    const p = sellValue(book?.byId?.[h.id], game, settings);
    q[h.id] = h.qty;
    if (p == null) { unpriced++; continue; }
    px[h.id] = p;
    items += p * h.qty;
  }
  const cashNow = cash + flipsSince + adjTotal;
  // De rest van je bank uit de laatste telling (count.js), ook min de GE-tax
  const other = w.other > 0 ? w.other - Math.floor(w.other * (game === 'rs3' ? Number(settings?.rs3TaxPct ?? 2) / 100 : 0.02)) : 0;
  return { cash, flipsSince, flipCount: flips.length, adjTotal, adjCount: adj.length, cashNow, items, other, total: cashNow + items + other, px, q, unpriced };
}

// Stand van vandaag bijwerken (één per dag); geeft null als er niets verandert
export function recordDay(w, now, t = Date.now()) {
  if (!w || !now) return null;
  const d = dayKey(t);
  const hist = Array.isArray(w.hist) ? w.hist : [];
  const last = hist[hist.length - 1];
  const entry = { d, t, cash: now.cashNow, items: now.items, total: now.total, px: now.px, q: now.q };
  if (last && last.d === d && last.total === entry.total && last.cash === entry.cash) return null;
  const next = last && last.d === d ? [...hist.slice(0, -1), entry] : [...hist, entry];
  return { ...w, hist: next.slice(-730) };
}

// De stand van (ongeveer) `days` dagen geleden: de laatste stand die minstens zo oud is, anders de oudste
export function standAt(hist, days, t = Date.now()) {
  if (!hist?.length) return null;
  const cut = t - days * DAY;
  let best = null;
  for (const h of hist) if (h.t <= cut) best = h;
  return best || hist[0];
}

// Groei over een periode, uitgesplitst: flips, prijsverandering van je bezittingen, en de rest
export function growth(w, now, journal, game, owner, settings, days, t = Date.now()) {
  const then = standAt(w?.hist, days, t);
  if (!then || !now || then.d === dayKey(t)) return null;
  const span = Math.max(1, (t - then.t) / DAY);
  const flips = (journal || []).filter((j) => owns(j, game, owner) && (j.at || 0) > then.t && flipCounts(w, j)).reduce((a, j) => a + flipProfit(game, j, settings), 0);
  const ge = (w?.adj || []).filter((a) => a.src === 'ge' && (a.t || 0) > then.t && (a.t || 0) > (w.cashAt || 0)).reduce((a, x) => a + (x.amt || 0), 0);
  let prices = 0;
  for (const [id, qty] of Object.entries(then.q || {})) {
    const p0 = then.px?.[id];
    const p1 = now.px?.[id];
    if (p0 != null && p1 != null) prices += Math.min(qty, now.q?.[id] ?? 0) * (p1 - p0);
  }
  const delta = now.total - then.total;
  // Je bank voor het eerst invullen is geen groei: dat telt apart
  const live = { ...w, hist: [...(w.hist || []).filter((h) => h.d !== dayKey(t)), { d: dayKey(t), t, total: now.total, px: now.px, q: now.q }] }, counted = countedBetween(live, then.t, t), earned = delta - counted;
  return { since: then.t, span, delta, counted, earned, flips, ge, prices, rest: earned - flips - ge - prices, perDay: earned / span, perDayPlayed: (earned - prices) / span };
}

// Groeitempo per dag voor verwachte datums: liefst over de laatste 30 dagen, minstens 2 dagen geschiedenis
export function ratePerDay(w, now, journal, game, owner, settings) {
  const hist = w?.hist || [];
  if (hist.length < 2) return null;
  const g = growth(w, now, journal, game, owner, settings, 30);
  if (!g || g.span < 2) return null;
  return g.perDay;
}

// Flip-statistieken uit het journaal
export function flipStats(journal, game, settings, t = Date.now()) {
  const mine = (journal || []).filter((j) => j.game === game);
  const prof = (j) => flipProfit(game, j, settings);
  const sum = (list) => list.reduce((a, j) => a + prof(j), 0);
  const inDays = (n) => mine.filter((j) => (j.at || 0) > t - n * DAY);
  const byItem = new Map();
  let taxPaid = 0;
  let wins = 0;
  for (const j of mine) {
    const p = prof(j);
    const k = j.name || '?';
    const cur = byItem.get(k) || { name: k, itemId: j.itemId, n: 0, qty: 0, profit: 0 };
    cur.n++; cur.qty += j.qty || 1; cur.profit += p;
    byItem.set(k, cur);
    taxPaid += ((j.sell || 0) - (j.buy || 0)) * (j.qty || 1) - p; // brutomarge min netto winst = betaalde tax
    if (p > 0) wins++;
  }
  const items = [...byItem.values()].sort((a, b) => b.profit - a.profit);
  // Winst per dag, laatste 30 dagen
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = dayKey(t - i * DAY);
    days.push({ d, v: 0, n: 0 });
  }
  const idx = Object.fromEntries(days.map((x, i) => [x.d, i]));
  for (const j of mine) {
    const i = idx[dayKey(j.at || 0)];
    if (i != null) { days[i].v += prof(j); days[i].n++; }
  }
  return {
    count: mine.length,
    total: sum(mine),
    day: sum(inDays(1)),
    week: sum(inDays(7)),
    month: sum(inDays(30)),
    taxPaid,
    winRate: mine.length ? wins / mine.length : null,
    best: items.filter((x) => x.profit > 0).slice(0, 5),
    worst: items.filter((x) => x.profit < 0).slice(-3).reverse(),
    days,
  };
}

// Eén of meer cash-wijzigingen toepassen (dubbele id's tellen niet), met wat er met je bezittingen gebeurt.
// Dezelfde vorm als op de server (server/gesync.js).
export function applyAdj(w, list) {
  const have = new Set((w.adj || []).map((a) => a.id));
  const fresh = (list || []).filter((a) => a && !have.has(a.id));
  if (!fresh.length) return null;
  let holdings = [...(w.holdings || [])];
  for (const a of fresh) {
    if (!a.hold) continue;
    holdings = holdings.map((h) => (h.id === a.itemId ? { ...h, qty: Math.max(0, h.qty + a.hold) } : h)).filter((h) => h.qty > 0);
  }
  return { ...w, holdings, adj: [...(w.adj || []), ...fresh].slice(-500) };
}

// Ongedaan maken: de wijziging weg, en wat er met je bezittingen gebeurde terugdraaien
export function removeAdj(w, ids) {
  const set = new Set(ids);
  const gone = (w.adj || []).filter((a) => set.has(a.id));
  if (!gone.length) return w;
  let holdings = [...(w.holdings || [])];
  for (const a of gone) {
    if (!a.hold) continue;
    const i = holdings.findIndex((h) => h.id === a.itemId);
    if (i >= 0) holdings[i] = { ...holdings[i], qty: holdings[i].qty - a.hold };
    else if (a.hold < 0) holdings.push({ id: a.itemId, name: a.name, qty: -a.hold });
  }
  return { ...w, holdings: holdings.filter((h) => h.qty > 0), adj: (w.adj || []).filter((a) => !set.has(a.id)) };
}
