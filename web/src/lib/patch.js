// Patch-impact (RS3): wat deed een game-update met de prijzen van jouw items? Puur rekenwerk.
const median = (l) => { const s = [...l].sort((a, b) => a - b); const m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mid = (p) => (p.hi != null && p.lo != null ? (p.hi + p.lo) / 2 : p.hi ?? p.lo ?? null);
export const DAY = 864e5;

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
