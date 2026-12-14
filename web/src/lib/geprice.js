// Hoe betrouwbaar is een GE-prijs? Puur rekenwerk (geen React), gedeeld door de GE-terminal, de kosten per XP
// en de AI-koppeling (get_ge_prices).
//
// Namen zoals in get_ge_prices: instantBuy = wat je betaalt als je meteen koopt (de "hoge" prijs),
// instantSell = wat je krijgt als je meteen verkoopt (de "lage" prijs).
//
// "onbetrouwbaar" als één van deze geldt:
//   - instantSell > instantBuy (omgekeerde spread: de twee prijzen komen uit verschillende momenten)
//   - minder dan 5 verhandeld in het laatste uur
//   - de laatste handel is meer dan 120 minuten oud
//   - de spread is groter dan 25%
//   - er is maar aan één kant een prijs
// "laag" als hij net daarbinnen valt: minder dan 25 per uur, ouder dan 30 minuten of een spread boven 10%.
export const REL = {
  minVolume: 5, maxAgeMin: 120, maxSpread: 0.25, // onbetrouwbaar
  lowVolume: 25, lowAgeMin: 30, lowSpread: 0.10, // laag
};

export const spreadOf = (buy, sell) => (buy != null && sell != null && sell > 0 ? (buy - sell) / sell : null);

export function priceReliability({ instantBuy, instantSell, volumeLastHour, lastTradeMinutesAgo }, r = REL) {
  const bad = [];
  const low = [];
  const vol = Number(volumeLastHour);
  const age = Number(lastTradeMinutesAgo);
  if (instantBuy == null || instantSell == null) bad.push('maar aan één kant een prijs');
  else if (instantSell > instantBuy) bad.push(`omgekeerde spread (instant sell ${instantSell} > instant buy ${instantBuy})`);
  const sp = spreadOf(instantBuy, instantSell);
  if (sp != null && sp > r.maxSpread) bad.push(`spread ${Math.round(sp * 100)}% (meer dan ${Math.round(r.maxSpread * 100)}%)`);
  else if (sp != null && sp > r.lowSpread) low.push(`spread ${Math.round(sp * 100)}%`);
  if (volumeLastHour == null) low.push('volume onbekend');
  else if (!Number.isFinite(vol) || vol < r.minVolume) bad.push(`volume ${Number.isFinite(vol) ? vol : 0} per uur (minder dan ${r.minVolume})`);
  else if (vol < r.lowVolume) low.push(`maar ${vol} verhandeld per uur`);
  if (Number.isFinite(age) && age > r.maxAgeMin) bad.push(`laatste handel ${Math.round(age)} min geleden (ouder dan ${r.maxAgeMin} min)`);
  else if (Number.isFinite(age) && age > r.lowAgeMin) low.push(`laatste handel ${Math.round(age)} min geleden`);
  if (bad.length) return { reliability: 'onbetrouwbaar', reasons: bad };
  if (low.length) return { reliability: 'laag', reasons: low };
  return { reliability: 'ok', reasons: [] };
}

// Wat je realistisch krijgt als je verkoopt: de laagste van instant buy en instant sell, min de GE-tax
export function realisticSellPrice(instantBuy, instantSell, taxFn = () => 0) {
  const ps = [instantBuy, instantSell].filter((p) => p != null && Number.isFinite(Number(p)));
  if (!ps.length) return null;
  const p = Math.min(...ps.map(Number));
  return Math.max(0, p - (taxFn(p) || 0));
}

export const REL_LABEL = { ok: 'Betrouwbaar', laag: 'Weinig handel', onbetrouwbaar: 'Onbetrouwbaar' };
