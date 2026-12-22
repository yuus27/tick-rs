// Patch-impact (RS3): wat deed een game-update met de prijzen van jouw items? Puur rekenwerk.
const median = (l) => { const s = [...l].sort((a, b) => a - b); const m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mid = (p) => (p.hi != null && p.lo != null ? (p.hi + p.lo) / 2 : p.hi ?? p.lo ?? null);
export const DAY = 864e5;
export const PATCH_OWN = 24, PATCH_OTHERS = 18;

// Prijs vóór de update (middelste prijs van de drie dagen ervoor) tegen nu (middelste prijs van de laatste 24 uur).
// Het midden in plaats van één meting, zodat één rare handel het beeld niet bepaalt.
export function priceMove(points, at, now = Date.now()) {
  const l = (points || []).map((p) => ({ t: p.t < 1e12 ? p.t * 1000 : p.t, v: mid(p) })).filter((p) => p.v > 0);
  const before = median(l.filter((p) => p.t < at && p.t >= at - 3 * DAY).map((p) => p.v));
  const after = median(l.filter((p) => p.t >= Math.max(at, now - DAY)).map((p) => p.v));
  if (!before || !after) return null;
  return { before: Math.round(before), after: Math.round(after), pct: after / before - 1 };
}

// Welke items noemt de update-tekst? Alleen hele namen; korte losse woorden ("Coal", "Rope") slaan we over.
export function mentioned(text, items) {
  const t = ` ${String(text || '').toLowerCase().replace(/[’`]/g, "'")} `;
  const word = /[a-z0-9]/;
  const hit = (n) => {
    for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + 1)) if (!word.test(t[i - 1]) && !word.test(t[i + n.length] || ' ')) return true;
    return false;
  };
  return (items || []).filter((it) => { const n = String(it.name || '').toLowerCase(); return (n.length >= 8 || n.includes(' ')) && hit(n); });
}

// Jouw items: eerst je holdings, dan wat op je watchlist staat
export function ownItems(holdings, watch) {
  const m = new Map((holdings || []).map((h) => [h.id, { id: h.id, name: h.name, qty: h.qty }]));
  for (const w of watch || []) if (!m.has(w.id)) m.set(w.id, { id: w.id, name: w.name, qty: 0 });
  return [...m.values()].slice(0, PATCH_OWN);
}
// Van de genoemde items die waarmee gehandeld wordt en die je niet al hebt; de duurste eerst
export const otherItems = (named, own) => (named || []).filter((x) => x.price && !own.some((o) => o.id === x.id)).sort((a, b) => b.price - a.price).slice(0, PATCH_OTHERS);

// Prijsverloop van een lijstje items, een paar tegelijk. series(id, bereik) haalt de prijspunten op.
export async function priceMoves(items, at, series) {
  const range = Date.now() - at > 26 * DAY ? '6m' : '30d';
  const todo = [...items], out = {};
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let it = todo.shift(); it; it = todo.shift()) { try { out[it.id] = priceMove(await series(it.id, range), at); } catch { out[it.id] = null; } }
  }));
  return out;
}
