// Je bank tellen met de wealth evaluator van RS3. Puur rekenwerk (geen React).
// De evaluator telt alles op wat verhandelbaar is. Jouw duurste items staan los in holdings; de rest van je bank is één bedrag (other).

// Rijen zoals ze in de game heten (nagekeken op de wiki, dec 2026)
export const ROWS = [['Backpack'], ['Worn equipment'], ['Bank'], ['Grand exchange offers'], ['Grand exchange collection'], ['Follower'], ['Money pouch'], ['Bond pouch'], ['Currency pouch'], ['Keepsake box'], ['Items lent out'], ['Items held by Death'], ['Miscellaneous']].map(([n], i) => ({ i, n, key: n.toLowerCase().replace(/[^a-z]/g, '') }));
export const POUCH = 6;
export const totalOf = (v) => (v || []).reduce((a, x) => a + (Number(x) || 0), 0);

// Letters die op elkaar lijken tellen een beetje mee: OCR leest "Bank" soms als "Banlk"
function dist(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
  return d[b.length];
}
export function rowOf(label) {
  const k = String(label || '').toLowerCase().replace(/[^a-z]/g, '');
  if (k.length < 3) return null;
  if (/^total/.test(k) || dist(k, 'total') <= 1) return 'total';
  let best = null;
  for (const r of ROWS) { const n = dist(k, r.key); if (n <= Math.max(1, Math.floor(r.key.length * 0.25)) && (!best || n < best.n)) best = { n, r }; }
  return best ? best.r.i : null;
}
const FIX = { O: '0', o: '0', D: '0', Q: '0', l: '1', I: '1', i: '1', '|': '1', S: '5', s: '5', B: '8', Z: '2', z: '2', g: '9' };
export function numOf(s) {
  const t = String(s || '').trim().replace(/[OoDQlIi|SsBZzg]/g, (c) => FIX[c]).replace(/[\s.,'’]/g, '');
  return /^\d{1,16}$/.test(t) ? Number(t) : null;
}
// Tekst van de screenshot → bedragen per rij. ok = de som klopt met het totaal dat eronder staat; dan is elk cijfer goed gelezen.
export function readEvaluator(text) {
  const v = ROWS.map(() => null);
  let total = null;
  for (const line of String(text || '').split('\n')) {
    const m = line.trim().match(/^[^A-Za-z]*([A-Za-z][A-Za-z\s:.'-]*?)[\s:.]+([\dOoDQlIi|SsBZzg][\dOoDQlIi|SsBZzg.,'’]*)(?:\s.*)?$/);
    if (!m) continue;
    const r = rowOf(m[1]), n = numOf(m[2]);
    if (r == null || n == null) continue;
    if (r === 'total') total = n; else if (v[r] == null) v[r] = n;
  }
  const found = v.filter((x) => x != null).length, sum = totalOf(v);
  const ok = found >= 3 && total != null && sum === total;
  return { v: ok ? v.map((x) => x ?? 0) : v, total, sum, found, ok };
}

const val = (h, book) => (book?.byId?.[h.id]?.price ?? 0) * h.qty;
export const heldValue = (list, book) => (list || []).reduce((a, h) => a + val(h, book), 0);
// Een telling opslaan: cash uit de money pouch, de rest min de items die je apart hebt staan
export function applyCount(w, v, book, t = Date.now()) {
  const cash = Number(v[POUCH]) || 0, rest = totalOf(v) - cash;
  return { ...w, cash, cashAt: t, other: Math.max(0, Math.round(rest - heldValue(w?.holdings, book))), count: { t, v: v.map((x) => Number(x) || 0) }, counts: [...(w?.counts || []), { t, total: totalOf(v) }].slice(-200) };
}
// Een item apart zetten of terug in de hoop: na een telling verandert je totaal daardoor niet
export function moveItem(w, item, qty, book) {
  const list = [...(w.holdings || [])], i = list.findIndex((h) => h.id === item.id), old = i >= 0 ? list[i].qty : 0, q = Math.max(0, Math.round(qty));
  if (i >= 0) list[i] = { ...list[i], qty: q }; else list.push({ id: item.id, name: item.name, qty: q });
  const d = (book?.byId?.[item.id]?.price ?? 0) * (q - old);
  return { ...w, holdings: list.filter((h) => h.qty > 0), ...(w.count ? { other: Math.max(0, Math.round((w.other || 0) - d)) } : {}) };
}
export const COUNT_OLD = 7 * 864e5;
export const needsCount = (w, t = Date.now()) => !w?.count || t - w.count.t > COUNT_OLD;

// ---------- je duurste items naast de GE ----------
export const EVERY = [1, 2, 3, 6, 12, 24];
export const everyOf = (settings) => (EVERY.includes(settings?.priceHours) ? settings.priceHours : 6);
// Een controle is een moment met de prijs per item. Alleen bij een nieuwe controle, of als er een item bij kwam.
export function checkPrices(w, book, hours, t = Date.now()) {
  const list = w?.holdings || [];
  if (!list.length || !book) return null;
  const px = Object.fromEntries(list.map((h) => [h.id, book.byId?.[h.id]?.price ?? null]).filter(([, p]) => p != null));
  if (!Object.keys(px).length) return null;
  const old = w.checks || [], last = old.at(-1), fresh = Object.keys(px).some((id) => !(id in (last?.px || {})));
  if (last && t - last.t < hours * 36e5 - 30e3 && !fresh) return null;
  const next = last && t - last.t < hours * 36e5 - 30e3 ? [...old.slice(0, -1), { ...last, px: { ...px, ...last.px } }] : [...old, { t, px }];
  // Twee dagen elke controle, daarna één per dag, tot 60 dagen terug
  const keep = next.filter((c, i) => t - c.t < 2 * 864e5 || (t - c.t < 60 * 864e5 && (i === 0 || new Date(c.t).toDateString() !== new Date(next[i - 1].t).toDateString())));
  return { ...w, checks: keep };
}
// Verschil per item met de vorige controle en met ongeveer een dag geleden. now = de prijs van dit moment.
export function moves(w, book, t = Date.now()) {
  const c = w?.checks || [], prev = c.at(-2) || null, day = [...c].reverse().find((x) => t - x.t >= 22 * 36e5) || null;
  const by = {}; let sum = 0, sumDay = 0, up = 0, down = 0;
  for (const h of w?.holdings || []) {
    const now = book?.byId?.[h.id]?.price ?? null, a = c.at(-1)?.px?.[h.id] ?? now, p = prev?.px?.[h.id], d = day?.px?.[h.id];
    if (a == null) continue;
    const step = p != null ? a - p : null, dd = d != null ? a - d : null;
    by[h.id] = { price: a, step, pct: p ? step / p : null, day: dd, dayPct: d ? dd / d : null };
    sum += (step || 0) * h.qty; sumDay += (dd || 0) * h.qty; if (step > 0) up++; else if (step < 0) down++;
  }
  return { by, sum, sumDay, up, down, at: c.at(-1)?.t || null, prev: prev?.t || null, day: day?.t || null };
}
