// Ghostly ink (RS3 Necromancy): wat het maken kost en oplevert per inkt, per uur en per XP, en hoeveel je kunt maken
// binnen de koop-limiet van de GE. Plus de 4-uurs-timer van die koop-limiet.
// Bron (RuneScape Wiki, december 2026): elke inkt = 20 necroplasm + 1 Vial of water + 1 Ashes, in je backpack,
// 2 ticks per inkt; "up to 2,600 ink to be made per hour" (Money making guide/Making ghostly ink).
// Necroplasm heeft een koop-limiet van 50.000 per 4 uur. Recepten uit de wiki-dataset gaan voor als ze er zijn.
// Puur rekenwerk (geen React), zodat het los te testen is.

export const INKS = [
  { n: 'Regular ghostly ink', plasm: 'Lesser necroplasm', level: 20, xp: 21 },
  { n: 'Greater ghostly ink', plasm: 'Greater necroplasm', level: 60, xp: 44 },
  { n: 'Powerful ghostly ink', plasm: 'Powerful necroplasm', level: 90, xp: 60 },
];
export const PLASM_PER_INK = 20;
export const INKS_PER_HOUR = 2600;
export const LIMIT_MS = 4 * 3600e3;
export const PLASM_LIMIT = 50000;

const norm = (s) => String(s || '').toLowerCase().trim();
const rowOf = (book, n) => book?.byName?.[norm(n)] || null;
// Kopen doe je tegen instant buy (wat je echt betaalt), verkopen tegen de realistische verkoopprijs
const buyPrice = (row) => (row ? row.buy ?? row.price ?? null : null);

// Recept: uit de wiki-dataset als hij er is, anders de vaste waarden hierboven
export function inkRecipe(ink, recipes = []) {
  const r = (recipes || []).find((x) => x.o === ink.n && (x.sk || []).some(([s]) => s === 'Necromancy'));
  if (r) {
    const s = r.sk.find(([x]) => x === 'Necromancy');
    return { m: r.m, level: s[1] || ink.level, xp: s[2] || ink.xp, oq: r.oq || 1, fromWiki: true };
  }
  return { m: [[ink.plasm, PLASM_PER_INK], ['Vial of water', 1], ['Ashes', 1]], level: ink.level, xp: ink.xp, oq: 1, fromWiki: false };
}

// Per inktsoort: kosten, opbrengst, winst per inkt / uur, GP per XP en wat de koop-limiet toelaat.
export function inkCalc(book, { levels = {}, recipes = [], perHour = INKS_PER_HOUR } = {}) {
  const ph = Math.max(1, Number(perHour) || INKS_PER_HOUR);
  return INKS.map((ink) => {
    const rec = inkRecipe(ink, recipes);
    const parts = rec.m.map(([n, q]) => { const row = rowOf(book, n); const p = buyPrice(row); return { n, q, price: p, limit: row?.limit ?? (/necroplasm/i.test(n) ? PLASM_LIMIT : null), rel: row?.rel || null }; });
    const missing = parts.filter((p) => p.price == null).map((p) => p.n);
    const cost = parts.reduce((a, p) => a + (p.price ?? 0) * p.q, 0) / rec.oq;
    const out = rowOf(book, ink.n);
    const sell = out ? out.realSell ?? out.sell ?? out.price ?? null : null;
    const profit = sell != null && !missing.length ? sell - cost : null;
    // Hoeveel inkt kun je per 4 uur maken als je alles koopt? De krapste grondstof bepaalt het.
    const perWindow = Math.min(...parts.filter((p) => p.limit).map((p) => Math.floor(p.limit / (p.q / rec.oq))), Infinity);
    const limitInks = Number.isFinite(perWindow) ? perWindow : null;
    const sellPerHour = out?.vol != null ? out.vol : null;
    return {
      n: ink.n, plasm: ink.plasm, level: rec.level, xp: rec.xp, can: (levels.Necromancy ?? 1) >= rec.level, fromWiki: rec.fromWiki,
      parts, missing, cost, sell, profit, rel: out?.rel || null, relWhy: out?.relWhy || [], inkLimit: out?.limit ?? null,
      perHour: ph, profitPerHour: profit != null ? profit * ph : null, xpPerHour: rec.xp * ph,
      gpPerXp: profit != null ? -profit / rec.xp : null,
      limitInks, limitMinutes: limitInks != null ? (limitInks / ph) * 60 : null,
      profitPerWindow: profit != null && limitInks != null ? profit * limitInks : null,
      sellPerHour,
    };
  });
}

// ---------- koop-limiet: 4 uur vanaf je eerste aankoop ----------
// buys = [{ item, qty, at }]. Per item een venster dat begint bij de eerste aankoop en 4 uur later vrijkomt.
export function limitState(buys, item, limit, now = Date.now()) {
  const list = (buys || []).filter((b) => b.item === item).sort((a, b) => a.at - b.at);
  let start = null;
  let used = 0;
  for (const b of list) {
    if (start == null || b.at >= start + LIMIT_MS) { start = b.at; used = 0; }
    used += Number(b.qty) || 0;
  }
  if (start == null || now >= start + LIMIT_MS) return { used: 0, left: limit ?? null, resetAt: null, active: false };
  return { used, left: limit != null ? Math.max(0, limit - used) : null, resetAt: start + LIMIT_MS, active: true, since: start };
}

// Alle items met een lopend venster (voor de lijst en de meldingen)
export function activeLimits(buys, limits = {}, now = Date.now()) {
  const items = [...new Set((buys || []).map((b) => b.item))];
  return items.map((item) => ({ item, ...limitState(buys, item, limits[item] ?? null, now) })).filter((x) => x.active).sort((a, b) => a.resetAt - b.resetAt);
}

// Vensters die nu voorbij zijn en waarvoor nog geen melding is gestuurd. told = Set van "item@start".
export function dueResets(buys, told = new Set(), now = Date.now()) {
  const out = [];
  const items = [...new Set((buys || []).map((b) => b.item))];
  for (const item of items) {
    const list = (buys || []).filter((b) => b.item === item).sort((a, b) => a.at - b.at);
    let start = null;
    for (const b of list) if (start == null || b.at >= start + LIMIT_MS) { start = b.at; if (start + LIMIT_MS <= now && !told.has(`${item}@${start}`)) out.push({ item, start, resetAt: start + LIMIT_MS }); }
  }
  return out;
}

// Oude aankopen opruimen (ouder dan een dag hoeven we niet te bewaren)
export const pruneBuys = (buys, now = Date.now()) => (buys || []).filter((b) => now - b.at < 24 * 3600e3);
