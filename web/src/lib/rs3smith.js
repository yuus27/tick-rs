// RS3 Smithing: forging uit bars, met de rekenwijze van de levellingtabellen op de wiki (Pay-to-play Smithing training).
// Per 10 levels raadt de wiki één metaal aan, met het item tot een vaste upgrade (bv. rune +3 vanaf 50). Hoeveel XP
// je per bar krijgt volgt uit die tabellen: de XP van de levelrange gedeeld door de bars die de wiki ervoor noemt.
//   adamant 40–50: 64.109 XP met 380 bars  → ~169 XP per bar
//   rune    50–60: 172.409 XP met 720 bars → ~239 XP per bar
// Puur rekenwerk (geen React), zodat het los te testen is.
import { SELL_HOURS } from './rs3cost.js';

const KINDS = ['full helm', 'platebody', 'platelegs', 'gauntlets', 'armoured boots'];
const set = (metal, up) => KINDS.map((k) => `${metal} ${k}${up ? ` + ${up}` : ''}`);

// verified = de cijfers staan letterlijk op de wiki; false = alleen uit een samenvatting van de pagina (controleren)
export const FORGE_SHEETS = [
  { metal: 'Mithril', from: 30, to: 40, bar: 'Mithril bar', up: 2, bars: 200, xph: 25714, verified: true },
  { metal: 'Adamant', from: 40, to: 50, bar: 'Adamant bar', up: 2, bars: 380, xph: 29143, verified: true },
  { metal: 'Rune', from: 50, to: 60, bar: 'Rune bar', up: 3, bars: 720, xph: 48000, verified: true },
  { metal: 'Orikalkum', from: 60, to: 70, bar: 'Orikalkum bar', up: 3, bars: 1360, xph: 60000, verified: true },
  { metal: 'Necronium', from: 70, to: 80, bar: 'Necronium bar', up: 4, bars: 2560, xph: 111111, verified: true },
  { metal: 'Bane', from: 80, to: 90, bar: 'Bane bar', up: 4, bars: 4880, xph: 138272, verified: false },
  { metal: 'Elder rune', from: 90, to: 100, bar: 'Elder rune bar', up: 5, bars: 7840, xph: 274286, verified: false },
  { metal: 'Primal', from: 100, to: 110, bar: 'Primal bar', up: 5, bars: 17440, xph: 349091, verified: false },
].map((s) => ({ ...s, items: set(s.metal, s.up) }));

// XP per bar volgens de levellingtabel van dat metaal
export const xpPerBar = (sheet, xpFor) => (xpFor(sheet.to) - xpFor(sheet.from)) / sheet.bars;

const norm = (s) => String(s || '').toLowerCase().trim();
const isBar = (n) => /\bbar$/i.test(String(n || '').trim());

// Hoeveel bars en XP een item kost, de hele upgrade-keten mee (base → +1 → … → dit item), uit de recepten van de wiki.
// null als de keten niet compleet in de recepten staat.
export function chainOf(recipes, name, seen = new Set()) {
  if (seen.has(norm(name))) return null;
  seen.add(norm(name));
  const r = (recipes || []).find((x) => norm(x.o) === norm(name) && (x.sk || []).some(([k]) => k === 'Smithing'));
  if (!r) return null;
  const xp = (r.sk.find(([k]) => k === 'Smithing') || [])[2] || 0;
  let bars = 0;
  let prev = null;
  for (const [n, q] of r.m || []) {
    if (isBar(n)) bars += q;
    else prev = n;
  }
  if (!prev) return { bars, xp, level: r.sk.find(([k]) => k === 'Smithing')[1] };
  const p = chainOf(recipes, prev, seen);
  return p ? { bars: bars + p.bars, xp: xp + p.xp, level: r.sk.find(([k]) => k === 'Smithing')[1] } : null;
}

const row = (book, n) => book?.byName?.[norm(n)] || null;

// Plan voor forging van je XP naar een doellevel: per levelrange het metaal van de wiki, hoeveel bars, wat ze kosten,
// welk item je het best maakt (het meest verhandelde), wat dat oplevert en hoe lang het duurt.
export function forgingPlan({ fromXp, fromLevel, toLevel, book, recipes, xpFor }) {
  const segments = [];
  for (const sh of FORGE_SHEETS) {
    if (sh.to <= fromLevel || sh.from >= toLevel) continue;
    const a = Math.max(fromLevel, sh.from);
    const b = Math.min(toLevel, sh.to);
    const xp = Math.max(0, xpFor(b) - Math.max(fromXp ?? 0, xpFor(a)));
    if (!xp) continue;
    const perBar = xpPerBar(sh, xpFor);
    const bars = Math.ceil(xp / perBar);
    const barRow = row(book, sh.bar);
    const barPrice = barRow?.buy ?? barRow?.price ?? null;
    const barCost = barPrice != null ? bars * barPrice : null;
    // Het meest verhandelde item van de set, met een betrouwbare prijs als dat kan
    const cands = sh.items.map((n) => ({ n, r: row(book, n), chain: chainOf(recipes, n) }));
    const ranked = [...cands].sort((x, y) => (y.r?.vol ?? -1) - (x.r?.vol ?? -1));
    const pick = ranked.find((c) => c.r && c.r.rel !== 'onbetrouwbaar') || ranked[0];
    const per = pick?.chain?.bars || null;
    const items = per ? Math.floor(bars / per) : null;
    let unit = null;
    let how = null;
    const warn = [];
    if (items != null && pick?.r) {
      const cap = pick.r.vol != null ? pick.r.vol * SELL_HOURS : null;
      if (pick.r.rel === 'onbetrouwbaar') { unit = pick.r.highalch ?? 0; how = pick.r.highalch != null ? 'high alch' : 'niets'; warn.push(`de GE-prijs van ${pick.n} is onbetrouwbaar (${(pick.r.relWhy || []).join('; ')})`); }
      else if (cap != null && items > cap) { unit = pick.r.highalch ?? 0; how = pick.r.highalch != null ? 'high alch' : 'niets'; warn.push(`${items} stuks is meer dan er in ${SELL_HOURS} uur verhandeld wordt (${Math.round(cap)})`); }
      else { unit = pick.r.realSell ?? pick.r.price ?? 0; how = 'realistische verkoopprijs'; }
    } else if (!per) warn.push(`de upgrade-keten van ${pick?.n || 'dit item'} staat niet compleet in de recepten: opbrengst onbekend`);
    if (pick?.chain?.level > a) warn.push(`${pick.n} kun je pas maken vanaf level ${pick.chain.level}`);
    const proceeds = items != null && unit != null ? items * unit : null;
    if (!sh.verified) warn.push('cijfers van deze levelrange zijn niet letterlijk op de wiki gecontroleerd');
    segments.push({
      metal: sh.metal, from: a, to: b, xp, xpPerBar: Math.round(perBar * 10) / 10, bars, bar: sh.bar, barPrice, barCost,
      product: pick?.n || null, barsPerItem: per, items, unitValue: unit, valueHow: how, proceeds,
      net: barCost != null ? barCost - (proceeds ?? 0) : null, xph: sh.xph, hours: xp / sh.xph, verified: sh.verified, warnings: warn,
    });
  }
  const sum = (k) => segments.reduce((t, s) => t + (s[k] ?? 0), 0);
  const all = (k) => (segments.every((s) => s[k] != null) ? sum(k) : null); // onbekend als één stuk ontbreekt
  const below = fromLevel < 30 ? 'Onder level 30: doe eerst The Knight\'s Sword (12.725 XP, naar level 29) en smeed daarna steel.' : null;
  return { segments, bars: sum('bars'), cost: all('barCost'), proceeds: all('proceeds'), net: all('barCost') != null && all('proceeds') != null ? all('net') : null, hours: sum('hours'), note: below, source: 'RuneScape Wiki: Pay-to-play Smithing training (levellingtabellen), GE-prijzen' };
}
