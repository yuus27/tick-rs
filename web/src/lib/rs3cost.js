// Rekenwerk voor RS3: wat recepten, uitrusting en ontmantelen kosten, met GE-prijzen uit het prijsboek.
// Puur rekenwerk (geen React), zodat het los te testen is.
import { getJSON } from './api.js';
import { curGame } from './games.js';

export const rs3Data = (name) => getJSON(`/api/rs3/data/${name}`, 6 * 3600e3);
// Dezelfde soort dataset voor de game die openstaat
export const gameData = (name, game = curGame()) => getJSON(`/api/${game}/data/${name}`, 6 * 3600e3);

const norm = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").trim();
// GE-prijs van een item (null = niet op de GE)
export function gePrice(book, name) {
  if (!book || !name) return null;
  if (/^coins$/i.test(name)) return 1;
  const r = book.byName[norm(name)];
  return r?.price ?? null;
}

// Kosten van één keer een recept maken: som van de grondstoffen tegen GE-prijs
export function recipeCost(rec, book) {
  let cost = 0;
  const missing = [];
  for (const [n, q] of rec.m || []) {
    const p = gePrice(book, n);
    if (p == null) missing.push(n);
    else cost += p * q;
  }
  return { cost, missing };
}

// Kosten (of winst, negatief) per XP van een recept: grondstoffen min wat het product opbrengt.
// Het product telt tegen de realistische verkoopprijs (laagste van instant buy en sell, min tax).
// unreliable = de productprijs is onbetrouwbaar (geprice.js): de route slaat zo'n methode over.
// cap = hoeveel producten je in ~8 uur kwijt kunt (volume per uur × 8); fallback = wat het oplevert als je
// ze niet verkocht krijgt (high alch, anders niets).
export const SELL_HOURS = 8;
export function costPerXp(rec, skill, book) {
  const s = (rec.sk || []).find((x) => x[0] === skill);
  if (!s || !(s[2] > 0)) return null;
  const { cost, missing } = recipeCost(rec, book);
  const outP = gePrice(book, rec.o);
  const row = book?.byName?.[norm(rec.o)] || null;
  const oq = rec.oq || 1;
  const sellable = outP != null;
  const unit = sellable ? (row?.realSell ?? outP) : 0;
  const value = unit * oq;
  const alch = row?.highalch ?? null;
  return {
    xp: s[2], level: s[1], cost, value, net: cost - value, perXp: (cost - value) / s[2], missing, sellable,
    unreliable: sellable && row?.rel === 'onbetrouwbaar', relWhy: row?.relWhy || [],
    cap: sellable && row?.vol != null ? row.vol * SELL_HOURS : null,
    fallback: (alch ?? 0) * oq, fallbackHow: alch != null ? 'high alch' : 'niets',
  };
}

// Invention-onderzoek: minder kans op junk (en minder drain van divine charges) per Invention-level
const RESEARCH = [[105, 0.80], [95, 0.83], [91, 0.86], [83, 0.88], [78, 0.91], [69, 0.93], [64, 0.95], [49, 0.97], [34, 0.99]];
export const researchFactor = (inv) => (RESEARCH.find(([l]) => (inv || 1) >= l)?.[1] ?? 1);

// Gebruikskosten per uur (zelfde rekenwijze als Module:UsageCost van de wiki).
// 1.800 charges per uur = gemiddeld gevecht; divine charges hangen af van tier, slot en je Invention-level.
const DIVINE_SLOT = { '2h': 1.5, 'main hand': 1, weapon: 1, torso: 1, body: 1, legs: 1, 'off-hand': 0.5, 'off-hand weapon': 0.5, shield: 0.5, tool: 0.25 };
export const CHARGES_PER_HOUR = 1800;
export function usagePerHour(u, book, { inv = 1 } = {}) {
  if (!u) return null;
  if (u.k === 'DivineCharge') {
    const t = (u.tier || 70) < 70 ? 67 : u.tier;
    const perHour = ((t - 60) / 8) * (DIVINE_SLOT[u.slot] ?? 1) * 3600 * researchFactor(inv);
    const p = gePrice(book, 'Divine charge');
    return p == null ? null : { gp: (perHour * p) / 3000, how: 'divine charges' };
  }
  const costs = (u.m || []).map((m) => {
    let c = 0;
    for (const [n, q, wikiP] of m.i) c += (gePrice(book, n) ?? wikiP ?? 0) * q;
    return { c, h: m.h };
  });
  if (!costs.length) return null;
  if (u.k === 'CombatCharge' && u.ch) return { gp: Math.min(...costs.map((x) => x.c)) * (CHARGES_PER_HOUR / u.ch), how: 'repareren' };
  if (u.k === 'FixedDuration') {
    const per = costs.filter((x) => x.h > 0).map((x) => x.c / x.h);
    return per.length ? { gp: Math.min(...per), how: 'per uur gebruik' } : null;
  }
  return null; // NonStandardDegrade: geen vaste kosten per uur
}

// Ontmantelen: verwachte aantal van een onderdeel per item, met junk-kans bij jouw Invention-level
export function perItem(d, mat, inv) {
  const w = d.w?.[mat];
  if (!w) return 0;
  const junk = Math.min(1, ((d.j || 0) / 100) * researchFactor(inv));
  return ((d.q || 1) * (1 - junk) * (w / 100)) / (d.iq || 1);
}

// Boodschappenlijst: het goedkoopste item eerst, tot de GE-limiet, en dan het volgende. rows op volgorde van prijs per onderdeel.
export function buyList(rows, need, max = 5) {
  const list = []; let left = need, cost = 0;
  for (const r of rows) {
    if (left <= 1e-9 || list.length >= max) break;
    const q = Math.min(Math.ceil(left / r.each - 1e-9), r.lim || Infinity);
    if (q < 1) continue;
    list.push({ n: r.n, q, price: r.price }); left -= q * r.each; cost += q * r.price;
  }
  return { list, cost, got: need - Math.max(0, left), short: left > 1e-9 };
}

// Alle methodes voor een skill met hun kosten per XP (negatief = je verdient eraan).
// Alleen recepten waarvan alle grondstoffen op de GE staan; dubbele producten: de goedkoopste variant.
export function methodsFor(recipes, skill, book) {
  const best = new Map();
  for (const r of recipes || []) {
    const c = costPerXp(r, skill, book);
    if (!c || c.missing.length) continue;
    const key = `${r.o}|${c.level}`;
    const cur = best.get(key);
    if (!cur || c.perXp < cur.perXp) best.set(key, { ...c, o: r.o, oq: r.oq || 1, m: r.m, t: r.t || null, f: r.f || '', mem: !!r.mem });
  }
  return [...best.values()].sort((a, b) => a.perXp - b.perXp);
}

// Methodes die echt te trainen zijn: minstens een kwart van de mediane XP per actie van wat je op dat level kunt.
// Zo kiest de route niet "13 miljoen keer een dragonstone vermalen voor 1 XP" omdat de GE-prijs toevallig winst geeft.
// (Tick-data op de wiki is bij batch-recepten vaak 1, dus daar rekenen we niet mee.)
export function usable(list) {
  const xs = list.map((m) => m.xp).sort((a, b) => a - b);
  const med = xs[Math.floor(xs.length / 2)] || 0;
  return list.filter((m) => m.xp >= med * 0.25);
}

// Goedkoopste route van je huidige XP naar een doellevel: per level de goedkoopste methode die je dan kunt doen.
// xpFor(level) geeft de XP voor een level. Opeenvolgende levels met dezelfde methode worden één stap.
// - Methodes met een onbetrouwbare productprijs doen niet mee (ze staan wel in de lijst, met een markering).
// - Moet je meer producten verkopen dan er in ~8 uur verhandeld wordt, dan telt dat product tegen high alch
//   (of niets) en wordt de route opnieuw berekend. Zo komt er nooit "je verdient tientallen miljoenen" uit
//   door één toevallige prijs van een item dat bijna niemand koopt.
const keyOf = (m) => `${m.o}|${m.level}`;
export function devalue(m) {
  const value = m.fallback ?? 0;
  const net = m.cost - value;
  return { ...m, value, net, perXp: net / m.xp, illiquid: true, valueNote: `te weinig volume om alles te verkopen: gewaardeerd tegen ${m.fallbackHow || 'niets'}` };
}
export function cheapestPath(methods, opts) {
  const base = (methods || []).filter((m) => !m.unreliable);
  const excluded = (methods || []).filter((m) => m.unreliable).length;
  const dev = new Set();
  let ms = base;
  let r = null;
  for (let i = 0; i < 25; i++) {
    r = pathOnce(ms, opts);
    const over = r.steps.filter((st) => !st.m.illiquid && st.m.cap != null && st.m.value > (st.m.fallback ?? 0) && st.actions * (st.m.oq || 1) > st.m.cap);
    if (!over.length) break;
    for (const st of over) dev.add(keyOf(st.m));
    ms = base.map((m) => (dev.has(keyOf(m)) ? devalue(m) : m));
  }
  return { ...r, excluded, devalued: [...dev] };
}

function pathOnce(methods, { fromXp, fromLevel, toLevel, xpFor, window = null }) {
  const steps = [];
  let total = 0;
  const memo = new Map();
  // window: alleen methodes van de laatste zoveel levels, zodat je op 99 geen willow bows blijft maken
  const fits = (l) => { const all = methods.filter((x) => x.level <= l), near = window ? all.filter((x) => x.level > l - window) : all; return near.length ? near : all; };
  const bestAt = (l) => {
    if (!memo.has(l)) memo.set(l, usable(fits(l)).sort((a, b) => a.perXp - b.perXp)[0] || null);
    return memo.get(l);
  };
  // XP die je boven een level uitkomt, telt mee voor het volgende: we houden je echte XP bij (cur) en rekenen
  // per aaneengesloten stuk met dezelfde methode één keer af naar boven.
  let cur = fromXp;
  let l = Math.max(1, fromLevel);
  while (l < toLevel) {
    if (xpFor(l + 1) <= cur) { l++; continue; }
    const m = bestAt(l);
    if (!m) return { steps, total, blocked: l };
    let to = l + 1;
    while (to < toLevel && bestAt(to) === m) to++;
    const xp = xpFor(to) - Math.max(cur, xpFor(l));
    const actions = Math.ceil(xp / m.xp);
    const gp = actions * m.net;
    total += gp;
    cur = Math.max(cur, xpFor(l)) + actions * m.xp;
    const last = steps[steps.length - 1];
    if (last && last.m === m) { last.to = to; last.xp += xp; last.actions += actions; last.gp += gp; }
    else steps.push({ m, from: l, to, xp, actions, gp });
    l = to;
  }
  return { steps, total, blocked: null };
}
