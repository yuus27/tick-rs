import { prices, useAsync } from './api.js';
import { GAMES } from './games.js';
import { isBond } from './flips.js';
import { priceReliability, realisticSellPrice } from './geprice.js';

const unwrap = (x) => (x && x.data !== undefined ? x.data : x);

// Prijzen opzoeken op naam: { byName(lowercase) → { id, name, price, buy, sell, sellT, icon, limit, vol, rel, realSell } }
// price = midden (voor schattingen), buy = instant buy (wat je betaalt als je meteen koopt),
// sell = instant sell (wat je krijgt als je meteen verkoopt, vóór tax), sellT = wanneer die handel was.
// vol = verhandeld in het laatste uur (null = onbekend), rel = betrouwbaarheid (zie geprice.js),
// realSell = realistische verkoopprijs (laagste van de twee, min tax).
const vol1h = (d) => (d ? (d.volume != null ? Number(d.volume) || 0 : (Number(d.highPriceVolume ?? 0) || 0) + (Number(d.lowPriceVolume ?? 0) || 0)) : 0);
export async function loadPriceBook(game) {
  const [m, l, h] = await Promise.all([prices(game, 'mapping', {}, 6 * 3600e3), prices(game, 'latest', {}, 55e3), prices(game, '1h', {}, 5 * 60e3).catch(() => null)]);
  const mapping = unwrap(m) || [];
  const latest = unwrap(l) || {};
  const hour = unwrap(h) || null;
  const tax = (p) => GAMES[game]?.tax(p, {}) || 0;
  const now = Date.now() / 1000;
  const byName = {};
  const byId = {};
  for (const it of Array.isArray(mapping) ? mapping : []) {
    const p = latest[it.id];
    const price = p?.high != null && p?.low != null ? Math.round((p.high + p.low) / 2) : p?.high ?? p?.low ?? null;
    const toMs = (t) => (t ? (t < 1e12 ? t * 1000 : t) : null);
    const ageS = Math.max(p?.highTime ? now - p.highTime : 1e9, p?.lowTime ? now - p.lowTime : 1e9);
    const vol = hour ? vol1h(hour[it.id]) : null;
    const rel = priceReliability({ instantBuy: p?.high ?? null, instantSell: p?.low ?? null, volumeLastHour: vol, lastTradeMinutesAgo: ageS < 1e8 ? ageS / 60 : null });
    const row = { id: it.id, name: it.name, price, buy: p?.high ?? p?.low ?? null, sell: p?.low != null && p?.high != null ? Math.min(p.low, p.high) : p?.low ?? p?.high ?? null, sellT: toMs(p?.lowTime ?? p?.highTime), buyT: toMs(p?.highTime ?? p?.lowTime), icon: it.icon, limit: it.limit ?? null, highalch: it.highalch ?? null, vol, rel: rel.reliability, relWhy: rel.reasons, realSell: realisticSellPrice(p?.high ?? null, p?.low ?? null, isBond(it) ? undefined : tax) };
    byName[it.name.toLowerCase()] = row;
    byId[it.id] = row;
  }
  byName.coins = { id: 995, name: 'Coins', price: 1, buy: 1, sell: 1, icon: 'Coins_10000.png' };
  return { byName, byId, at: Date.now(), daily: game === 'rs3' };
}

export function usePriceBook(game) {
  return useAsync(() => loadPriceBook(game), [game], { enabled: !!game });
}

// Prijs van een droppend item (ook "(noted)" en varianten met haakjes)
export function priceOf(book, name) {
  if (!book || !name) return null;
  const n = String(name).toLowerCase().replace(/\s*\(noted\)$/, '').trim();
  return book.byName[n] || book.byName[n.replace(/\s*\(.*\)$/, '')] || null;
}

// Wat een item je nu oplevert als je het meteen verkoopt: instant sell min GE-tax
export function sellValue(row, game, settings) {
  if (!row || row.sell == null) return null;
  return row.sell - (isBond(row) ? 0 : GAMES[game]?.tax(row.sell, settings) || 0);
}

// Hoe oud de laatste verkoop is, en of dat te oud is om op te vertrouwen
export const STALE_MS = 6 * 3600e3;
export const isStale = (row, t = Date.now()) => !!row?.sellT && t - row.sellT > STALE_MS;
