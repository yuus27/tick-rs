// Betrouwbaarheid van GE-prijzen en de realistische verkoopprijs
import test from 'node:test';
import assert from 'node:assert/strict';
import { priceReliability, realisticSellPrice, spreadOf } from '../web/src/lib/geprice.js';
import { buildItems } from '../web/src/lib/market.js';

const ok = { instantBuy: 1010, instantSell: 1000, volumeLastHour: 400, lastTradeMinutesAgo: 3 };

test('betrouwbaar: recente handel, genoeg volume, normale spread', () => {
  assert.deepEqual(priceReliability(ok), { reliability: 'ok', reasons: [] });
});

test('onbetrouwbaar: elk van de vier regels apart', () => {
  const r1 = priceReliability({ ...ok, instantSell: 1100 });
  assert.equal(r1.reliability, 'onbetrouwbaar');
  assert.match(r1.reasons.join(), /omgekeerde spread/);
  assert.match(priceReliability({ ...ok, volumeLastHour: 4 }).reasons.join(), /volume 4/);
  assert.equal(priceReliability({ ...ok, volumeLastHour: 4 }).reliability, 'onbetrouwbaar');
  assert.equal(priceReliability({ ...ok, lastTradeMinutesAgo: 121 }).reliability, 'onbetrouwbaar');
  assert.equal(priceReliability({ ...ok, lastTradeMinutesAgo: 120 }).reliability, 'laag');
  const r4 = priceReliability({ ...ok, instantBuy: 1300 });
  assert.equal(r4.reliability, 'onbetrouwbaar');
  assert.match(r4.reasons.join(), /spread 30%/);
  assert.equal(priceReliability({ ...ok, instantSell: null }).reliability, 'onbetrouwbaar');
});

test('laag: net binnen de grenzen, of volume onbekend', () => {
  assert.equal(priceReliability({ ...ok, volumeLastHour: 10 }).reliability, 'laag');
  assert.equal(priceReliability({ ...ok, lastTradeMinutesAgo: 45 }).reliability, 'laag');
  assert.equal(priceReliability({ ...ok, instantBuy: 1150 }).reliability, 'laag');
  assert.equal(priceReliability({ ...ok, volumeLastHour: null }).reliability, 'laag');
  assert.equal(spreadOf(1100, 1000), 0.1);
});

test('realistische verkoopprijs: de laagste van de twee, min tax', () => {
  assert.equal(realisticSellPrice(1010, 1000, (p) => Math.floor(p * 0.02)), 980);
  assert.equal(realisticSellPrice(900, 1000, () => 0), 900); // omgekeerde spread: de lage
  assert.equal(realisticSellPrice(null, 500), 500);
  assert.equal(realisticSellPrice(null, null), null);
});

test('GE-items krijgen een betrouwbaarheid en realistische verkoopprijs', () => {
  const now = Math.floor(Date.now() / 1000);
  const mapping = [{ id: 1, name: 'Goed', limit: 100 }, { id: 2, name: 'Omgekeerd', limit: 100 }, { id: 3, name: 'Dood', limit: 100 }];
  const latest = { 1: { high: 1010, highTime: now - 60, low: 1000, lowTime: now - 120 }, 2: { high: 900, highTime: now - 60, low: 1000, lowTime: now - 60 }, 3: { high: 1010, highTime: now - 9000, low: 1000, lowTime: now - 9000 } };
  const hour = { 1: { highPriceVolume: 200, lowPriceVolume: 200 }, 2: { highPriceVolume: 200, lowPriceVolume: 200 }, 3: { highPriceVolume: 1, lowPriceVolume: 0 } };
  const items = Object.fromEntries(buildItems('osrs', mapping, latest, hour, {}).map((i) => [i.name, i]));
  assert.equal(items.Goed.rel, 'ok');
  assert.equal(items.Goed.realSell, 1000 - 20);
  assert.equal(items.Omgekeerd.rel, 'onbetrouwbaar');
  assert.equal(items.Dood.rel, 'onbetrouwbaar');
  assert.ok(items.Dood.relWhy.some((r) => /volume/.test(r)) && items.Dood.relWhy.some((r) => /laatste handel/.test(r)));
});
